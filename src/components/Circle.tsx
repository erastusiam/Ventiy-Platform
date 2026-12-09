/* The Circle: group voice inside a topic room, like a huddle. Everyone who joins hears everyone else.
   Audio goes directly between people (a small WebRTC mesh, up to 8); the database only carries the handshakes. */
import { useEffect, useRef, useState } from "react";
import { CIRCLE_MAX, live, type CircleMember, type Me, type Pair } from "../lib/live";
import { useStore } from "../lib/store";
import { hue } from "./LiveTalk";
import { ICE } from "./VoiceCall";

interface Peer { pc: RTCPeerConnection; offs: (() => void)[]; el?: HTMLAudioElement; uid: string }

export function Circle({ room, roomName, me }: { room: string; roomName: string; me: Me | null }) {
  const s = useStore();
  const [members, setMembers] = useState<CircleMember[]>([]);
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speaking, setSpeaking] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const sess = useRef("");
  const mic = useRef<MediaStream | null>(null);
  const leaveFn = useRef<(() => void) | null>(null);
  const peers = useRef(new Map<string, Peer>());
  const box = useRef<HTMLDivElement>(null);
  const meters = useRef(new Map<string, AnalyserNode>());
  const ctx = useRef<AudioContext | null>(null);

  useEffect(() => live.watchCircle(room, setMembers), [room]);

  const meter = (uid: string, stream: MediaStream) => {
    try {
      ctx.current ??= new AudioContext();
      const src = ctx.current.createMediaStreamSource(stream);
      const an = ctx.current.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      meters.current.set(uid, an);
    } catch {
      /* speaking glow is optional */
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
    p.offs.forEach((f) => f());
    p.pc.close();
    p.el?.remove();
    meters.current.delete(p.uid);
    peers.current.delete(key);
  };

  const connect = (m: CircleMember) => {
    if (!me || !mic.current) return;
    const key = m.uid + "~" + m.sess;
    const iAmA = me.uid < m.uid;
    const pid = iAmA ? `${me.uid}~${sess.current}~${m.uid}~${m.sess}` : `${m.uid}~${m.sess}~${me.uid}~${sess.current}`;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const peer: Peer = { pc, offs: [], uid: m.uid };
    peers.current.set(key, peer);
    mic.current.getTracks().forEach((t) => pc.addTrack(t, mic.current!));
    pc.ontrack = (e) => {
      if (peer.el) return;
      const el = document.createElement("audio");
      el.autoplay = true;
      el.srcObject = e.streams[0];
      box.current?.appendChild(el);
      el.play().catch(() => {});
      peer.el = el;
      meter(m.uid, e.streams[0]);
    };
    pc.onconnectionstatechange = () => peer.el?.setAttribute("data-state", pc.connectionState);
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
    peer.offs.push(
      live.watchPair(room, pid, async (p: Pair | null) => {
        if (!p || pc.signalingState === "closed") return;
        if (iAmA && p.answer && !pc.remoteDescription) {
          await pc.setRemoteDescription(JSON.parse(p.answer)).catch(() => {});
          flush();
        }
        if (!iAmA && p.offer && !pc.remoteDescription) {
          await pc.setRemoteDescription(JSON.parse(p.offer)).catch(() => {});
          flush();
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await live.answerPair(room, pid, JSON.stringify(ans)).catch(() => {});
        }
      }),
    );
    if (iAmA)
      (async () => {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await live.offerPair(room, pid, me.uid, m.uid, JSON.stringify(offer)).catch(() => {});
      })();
  };

  // Keep one connection per person in the Circle; drop people who left.
  useEffect(() => {
    if (!joined || !me) return;
    const want = new Map(members.filter((m) => m.uid !== me.uid).map((m) => [m.uid + "~" + m.sess, m]));
    for (const key of [...peers.current.keys()]) if (!want.has(key)) drop(key);
    for (const [key, m] of want) if (!peers.current.has(key)) connect(m);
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
    setSpeaking(new Set());
  };
  useEffect(() => () => leave(), [room]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async () => {
    if (!me || busy) return;
    if (members.filter((m) => m.uid !== me.uid).length >= CIRCLE_MAX) return s.notify(`The Circle is full (${CIRCLE_MAX} people). Try again in a little while.`);
    setBusy(true);
    try {
      mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      sess.current = Math.random().toString(36).slice(2, 10);
      meter(me.uid, mic.current);
      leaveFn.current = live.joinCircle(room, me, sess.current);
      setJoined(true);
    } catch {
      s.notify("Ventiy needs your microphone to join the Circle. Allow it in your browser and try again.");
    }
    setBusy(false);
  };

  const toggleMute = () => {
    const on = !muted;
    mic.current?.getAudioTracks().forEach((t) => (t.enabled = !on));
    setMuted(on);
    if (me) live.setCircleMuted(room, me, on).catch(() => {});
  };

  const seats = joined && me && !members.some((m) => m.uid === me.uid) ? [...members, { uid: me.uid, pseudo: me.pseudo, sess: sess.current, muted, seen: Date.now() }] : members;
  const n = seats.length;

  return (
    <section className={"cc" + (joined ? " in" : "")} aria-label={`Circle for ${roomName}`}>
      <div ref={box} hidden />
      <div className="cc-ring" aria-hidden={n === 0}>
        <span className="cc-fire" />
        {seats.map((m, i) => {
          const a = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
          return (
            <span
              key={m.uid}
              className={"cc-seat" + (speaking.has(m.uid) ? " talk" : "") + (m.muted ? " mute" : "")}
              style={{ "--h": m.uid === me?.uid ? "#7fe3df" : hue(m.uid), left: `${50 + Math.cos(a) * 38}%`, top: `${50 + Math.sin(a) * 38}%` } as React.CSSProperties}
              title={m.uid === me?.uid ? `${m.pseudo} (you)` : m.pseudo}
            >
              {m.pseudo
                .split(" ")
                .map((w) => w[0])
                .join("")}
              {m.muted && <i>🔇</i>}
            </span>
          );
        })}
      </div>
      <div className="cc-text">
        <p className="pl-kicker">Circle</p>
        <h3>{joined ? "You're in the Circle" : n ? `${n} ${n === 1 ? "person is" : "people are"} talking in the Circle` : "Start a Circle"}</h3>
        <p>
          {joined
            ? "Everyone here can hear you. Speak when you're ready, or just listen. Mute any time."
            : "Talk out loud with others in this room, inside Ventiy over the internet. Voice only: no camera, no phone numbers."}
        </p>
        <div className="cc-btns">
          {!joined ? (
            <button type="button" className="vc-go" onClick={join} disabled={!me || busy}>
              {busy ? "Joining…" : n ? "◯ Join the Circle" : "◯ Start a Circle"}
            </button>
          ) : (
            <>
              <button type="button" className="vc-mute" aria-pressed={muted} onClick={toggleMute}>
                {muted ? "Unmute" : "Mute"}
              </button>
              <button type="button" className="vc-stop" onClick={leave}>
                Leave Circle
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
