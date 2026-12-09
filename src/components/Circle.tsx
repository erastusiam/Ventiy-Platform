/* The Circle: group voice inside a topic room, like a huddle. Everyone who joins hears everyone else.
   Audio goes directly between people (a small WebRTC mesh, up to 8), through a TURN relay when a network
   blocks direct audio. The database only carries the handshakes and each person's seat:
   their avatar, whether they're muted, and whether their hand is up. */
import { useEffect, useRef, useState } from "react";
import { AVATARS, avatarOf, myAvatar, saveAvatar } from "../lib/avatars";
import { getIce } from "../lib/ice";
import { CIRCLE_MAX, live, type CircleMember, type CirclePatch, type Me, type Pair } from "../lib/live";
import { useStore } from "../lib/store";
import { hue } from "./LiveTalk";

interface Peer { pc: RTCPeerConnection; offs: (() => void)[]; el?: HTMLAudioElement; uid: string; closed?: boolean }
type Link = "connecting" | "connected" | "failed";

export function Circle({ room, roomName, me }: { room: string; roomName: string; me: Me | null }) {
  const s = useStore();
  const [members, setMembers] = useState<CircleMember[]>([]);
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hand, setHand] = useState(0);
  const [av, setAv] = useState(() => (me ? myAvatar(me.uid) : AVATARS[0]));
  const [picking, setPicking] = useState(false);
  const [speaking, setSpeaking] = useState<Set<string>>(new Set());
  const [links, setLinks] = useState<Record<string, Link>>({});
  const [needTap, setNeedTap] = useState(false);
  const [busy, setBusy] = useState(false);
  const sess = useRef("");
  const mic = useRef<MediaStream | null>(null);
  const leaveFn = useRef<(() => void) | null>(null);
  const peers = useRef(new Map<string, Peer>());
  const box = useRef<HTMLDivElement>(null);
  const meters = useRef(new Map<string, AnalyserNode>());
  const ctx = useRef<AudioContext | null>(null);
  const hands = useRef(new Map<string, number>());

  useEffect(() => {
    if (me) setAv(myAvatar(me.uid));
  }, [me?.uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => live.watchCircle(room, setMembers), [room]);

  // A gentle note when someone raises their hand while you're in the Circle.
  useEffect(() => {
    if (!joined || !me) return;
    for (const m of members) {
      const was = hands.current.get(m.uid) || 0;
      if (m.uid !== me.uid && m.hand && m.hand !== was) s.notify(`✋ ${m.pseudo} raised a hand`);
    }
    hands.current = new Map(members.map((m) => [m.uid, m.hand || 0]));
  }, [members, joined]); // eslint-disable-line react-hooks/exhaustive-deps

  const setLink = (uid: string, l: Link | null) =>
    setLinks((prev) => {
      if (l === null) {
        const { [uid]: _gone, ...rest } = prev;
        return rest;
      }
      return prev[uid] === l ? prev : { ...prev, [uid]: l };
    });

  const meter = (uid: string, stream: MediaStream) => {
    try {
      ctx.current ??= new AudioContext();
      if (ctx.current.state === "suspended") ctx.current.resume().catch(() => {});
      const src = ctx.current.createMediaStreamSource(stream);
      const an = ctx.current.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      meters.current.set(uid, an);
    } catch {
      /* the speaking glow is optional */
    }
  };
  // Who is speaking right now: a soft glow around their seat.
  useEffect(() => {
    if (!joined) return;
    const buf = new Uint8Array(512);
    const t = window.setInterval(() => {
      const on = new Set<string>();
      meters.current.forEach((an, uid) => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += (v - 128) ** 2;
        if (Math.sqrt(sum / buf.length) > 6) on.add(uid);
      });
      if (muted && me) on.delete(me.uid);
      setSpeaking((prev) => (prev.size === on.size && [...on].every((u) => prev.has(u)) ? prev : on));
    }, 200);
    return () => window.clearInterval(t);
  }, [joined, muted, me?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const drop = (key: string) => {
    const p = peers.current.get(key);
    if (!p) return;
    p.closed = true;
    p.offs.forEach((f) => f());
    p.pc.close();
    p.el?.remove();
    meters.current.delete(p.uid);
    peers.current.delete(key);
    setLink(p.uid, null);
  };

  const play = (el: HTMLAudioElement) =>
    el.play().then(
      () => undefined,
      () => setNeedTap(true),
    );

  const connect = async (m: CircleMember) => {
    if (!me || !mic.current) return;
    const key = m.uid + "~" + m.sess;
    const iAmA = me.uid < m.uid;
    const pid = iAmA ? `${me.uid}~${sess.current}~${m.uid}~${m.sess}` : `${m.uid}~${m.sess}~${me.uid}~${sess.current}`;
    // Reserve the seat first so a second members update doesn't start a twin connection.
    const peer: Peer = { pc: null as unknown as RTCPeerConnection, offs: [], uid: m.uid };
    peers.current.set(key, peer);
    setLink(m.uid, "connecting");
    const iceServers = await getIce();
    if (peer.closed || !mic.current) return;
    const pc = new RTCPeerConnection({ iceServers });
    peer.pc = pc;
    mic.current.getTracks().forEach((t) => pc.addTrack(t, mic.current!));
    pc.ontrack = (e) => {
      if (peer.el) return;
      const el = document.createElement("audio");
      el.autoplay = true;
      el.setAttribute("playsinline", "");
      el.srcObject = e.streams[0];
      box.current?.appendChild(el);
      play(el);
      peer.el = el;
      meter(m.uid, e.streams[0]);
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected") setLink(m.uid, "connected");
      else if (st === "failed") setLink(m.uid, "failed");
      else if (st === "connecting" || st === "new") setLink(m.uid, "connecting");
    };
    pc.onicecandidate = (e) => e.candidate && live.sendPairIce(room, pid, me, JSON.stringify(e.candidate.toJSON())).catch(() => {});
    const inbox: RTCIceCandidateInit[] = [];
    peer.offs.push(
      live.watchPairIce(room, pid, m.uid, (c) => {
        const cand = JSON.parse(c);
        if (pc.remoteDescription) pc.addIceCandidate(cand).catch(() => {});
        else inbox.push(cand);
      }),
    );
    const flush = () => inbox.splice(0).forEach((c) => pc.addIceCandidate(c).catch(() => {}));
    let answering = false;
    peer.offs.push(
      live.watchPair(room, pid, async (p: Pair | null) => {
        if (!p || pc.signalingState === "closed") return;
        if (iAmA && p.answer && !pc.remoteDescription && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(JSON.parse(p.answer)).catch(() => {});
          flush();
        }
        if (!iAmA && p.offer && !pc.remoteDescription && !answering) {
          answering = true;
          await pc.setRemoteDescription(JSON.parse(p.offer)).catch(() => {});
          flush();
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await live.answerPair(room, pid, JSON.stringify(ans)).catch(() => {});
        }
      }),
    );
    if (iAmA) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await live.offerPair(room, pid, me.uid, m.uid, JSON.stringify(offer)).catch(() => {});
    }
  };

  // Keep one connection per person in the Circle; drop people who left.
  useEffect(() => {
    if (!joined || !me) return;
    const want = new Map(members.filter((m) => m.uid !== me.uid).map((m) => [m.uid + "~" + m.sess, m]));
    for (const key of [...peers.current.keys()]) if (!want.has(key)) drop(key);
    for (const [key, m] of want) if (!peers.current.has(key)) connect(m).catch(() => setLink(m.uid, "failed"));
  }, [members, joined]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    for (const key of [...peers.current.keys()]) drop(key);
    mic.current?.getTracks().forEach((t) => t.stop());
    mic.current = null;
    leaveFn.current?.();
    leaveFn.current = null;
    meters.current.clear();
    ctx.current?.close().catch(() => {});
    ctx.current = null;
    setJoined(false);
    setMuted(false);
    setHand(0);
    setNeedTap(false);
    setPicking(false);
    setSpeaking(new Set());
    setLinks({});
  };
  useEffect(() => () => leave(), [room]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async () => {
    if (!me || busy) return;
    if (members.filter((m) => m.uid !== me.uid).length >= CIRCLE_MAX) return s.notify(`The Circle is full (${CIRCLE_MAX} people). Try again in a little while.`);
    setBusy(true);
    try {
      // Start the AudioContext inside the tap, so phones let it play.
      ctx.current ??= new AudioContext();
      ctx.current.resume().catch(() => {});
      getIce(); // warm the relay credentials while the mic prompt is open
      mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      sess.current = Math.random().toString(36).slice(2, 10);
      meter(me.uid, mic.current);
      leaveFn.current = live.joinCircle(room, me, sess.current, av);
      setJoined(true);
    } catch {
      s.notify("Ventiy needs your microphone to join the Circle. Allow it in your browser and try again.");
    }
    setBusy(false);
  };

  const update = (patch: CirclePatch) => me && live.setCircle(room, me, patch).catch(() => {});
  const toggleMute = () => {
    const on = !muted;
    mic.current?.getAudioTracks().forEach((t) => (t.enabled = !on));
    setMuted(on);
    update({ muted: on });
  };
  const toggleHand = () => {
    const h = hand ? 0 : Date.now();
    setHand(h);
    update({ hand: h });
  };
  const chooseAv = (a: string) => {
    setAv(a);
    saveAvatar(a);
    setPicking(false);
    if (joined) update({ av: a });
  };
  const unlock = () => {
    ctx.current?.resume().catch(() => {});
    peers.current.forEach((p) => p.el?.play().catch(() => {}));
    setNeedTap(false);
  };

  const mine: CircleMember | null = joined && me ? { uid: me.uid, pseudo: me.pseudo, sess: sess.current, muted, hand, av, seen: Date.now() } : null;
  const seats = mine ? [mine, ...members.filter((m) => m.uid !== me!.uid)] : members;
  const n = seats.length;
  const handsUp = seats.filter((m) => m.hand).sort((a, b) => (a.hand || 0) - (b.hand || 0));
  const roster = [...handsUp, ...seats.filter((m) => !m.hand)];
  const status = (m: CircleMember) => {
    const isMe = m.uid === me?.uid;
    const link = isMe ? "connected" : links[m.uid];
    if (joined && !isMe && link === "failed") return ["Can't reach", "bad"];
    if (joined && !isMe && link !== "connected") return ["Connecting…", "wait"];
    if (speaking.has(m.uid) && !m.muted) return ["Speaking", "talk"];
    if (m.muted) return ["Muted", "mute"];
    return ["Listening", ""];
  };

  return (
    <section className={"cc" + (joined ? " in" : "")} aria-label={`Circle for ${roomName}`}>
      <div ref={box} hidden />
      <div className="cc-top">
        <div className="cc-ring" aria-hidden={n === 0}>
          <span className="cc-fire" />
          {seats.map((m, i) => {
            const a = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
            const isMe = m.uid === me?.uid;
            const [, cls] = status(m);
            return (
              <span
                key={m.uid}
                className={"cc-seat " + cls + (m.muted ? " mute" : "") + (isMe ? " me" : "")}
                style={{ "--h": hue(m.uid), left: `${50 + Math.cos(a) * 38}%`, top: `${50 + Math.sin(a) * 38}%` } as React.CSSProperties}
                title={isMe ? `${m.pseudo} (you)` : m.pseudo}
              >
                <span className="cc-av">{avatarOf(m.uid, m.av)}</span>
                {m.hand ? <i className="cc-hand-b">✋</i> : null}
                {m.muted ? <i className="cc-mute-b">🔇</i> : null}
                <small>{isMe ? "You" : m.pseudo.split(" ")[0]}</small>
              </span>
            );
          })}
        </div>
        <div className="cc-text">
          <p className="pl-kicker">Circle · voice</p>
          <h3>{joined ? "You're in the Circle" : n ? `${n} ${n === 1 ? "person is" : "people are"} in the Circle` : "Start a Circle"}</h3>
          <p>
            {joined
              ? "Everyone here can hear you. Speak when you're ready, or just listen. Raise your hand if you'd like a turn."
              : "Talk out loud with others in this room, inside Ventiy. Voice only: no camera, no phone numbers."}
          </p>
          {needTap && (
            <button type="button" className="cc-tap" onClick={unlock}>
              🔈 Tap to hear everyone
            </button>
          )}
          <div className="cc-btns">
            {!joined ? (
              <>
                <button type="button" className="vc-go" onClick={join} disabled={!me || busy}>
                  {busy ? "Joining…" : n ? "◯ Join the Circle" : "◯ Start a Circle"}
                </button>
                <button type="button" className="cc-avbtn" aria-expanded={picking} onClick={() => setPicking((v) => !v)} title="Choose your avatar">
                  <span>{av}</span> Your avatar
                </button>
              </>
            ) : (
              <>
                <button type="button" className={"vc-mute" + (muted ? " on" : "")} aria-pressed={muted} onClick={toggleMute}>
                  {muted ? "🔇 Unmute" : "🎙 Mute"}
                </button>
                <button type="button" className={"cc-hand" + (hand ? " on" : "")} aria-pressed={!!hand} onClick={toggleHand}>
                  {hand ? "✋ Lower hand" : "✋ Raise hand"}
                </button>
                <button type="button" className="cc-avbtn" aria-expanded={picking} onClick={() => setPicking((v) => !v)} title="Change your avatar">
                  <span>{av}</span>
                </button>
                <button type="button" className="vc-stop" onClick={leave}>
                  Leave
                </button>
              </>
            )}
          </div>
          {picking && (
            <div className="cc-pick" role="listbox" aria-label="Choose your avatar">
              {AVATARS.map((a) => (
                <button key={a} type="button" role="option" aria-selected={a === av} onClick={() => chooseAv(a)}>
                  {a}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {n > 0 && (
        <ul className="cc-roster" aria-label="Who's in the Circle">
          {roster.map((m) => {
            const isMe = m.uid === me?.uid;
            const [label, cls] = status(m);
            return (
              <li key={m.uid} className={cls} style={{ "--h": hue(m.uid) } as React.CSSProperties}>
                <span className="cc-av">{avatarOf(m.uid, m.av)}</span>
                <b>
                  {m.pseudo}
                  {isMe ? " (you)" : ""}
                </b>
                {m.hand ? <em className="cc-up">✋ Hand up</em> : null}
                <span className={"cc-st " + cls}>
                  {cls === "talk" ? "🔊 " : cls === "mute" ? "🔇 " : ""}
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {joined && Object.values(links).includes("failed") && (
        <p className="cc-warn">Some voices can't get through on this network. Try Wi-Fi, or ask them to rejoin the Circle.</p>
      )}
    </section>
  );
}
