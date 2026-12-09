/* Anonymous voice calls inside a one-to-one chat: audio only, peer to peer (WebRTC).
   The database only carries the handshake; the voices themselves never pass through Ventiy's servers. */
import { useEffect, useRef, useState } from "react";
import { live, type Call, type Me } from "../lib/live";

export const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
// Optional relay (TURN) server for strict mobile networks. Set these in Vercel to enable it.
const TURN = import.meta.env.VITE_TURN_URL as string | undefined;
if (TURN) ICE.push({ urls: TURN.split(","), username: import.meta.env.VITE_TURN_USER as string, credential: import.meta.env.VITE_TURN_PASS as string });

type Phase = "idle" | "calling" | "incoming" | "connecting" | "live" | "ended";
const RING_MS = 45_000;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function VoiceCall({ chatId, me, other, otherName, open, big }: { chatId: string; me: Me | null; other: string; otherName: string; open: boolean; big?: boolean }) {
  const [call, setCall] = useState<Call | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [muted, setMuted] = useState(false);
  const [secs, setSecs] = useState(0);
  const [note, setNote] = useState("");
  const pc = useRef<RTCPeerConnection | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const sid = useRef("");
  const outbox = useRef<string[]>([]);
  const inbox = useRef<RTCIceCandidateInit[]>([]);
  const offIce = useRef<(() => void) | null>(null);
  const t0 = useRef(0);
  const phaseRef = useRef<Phase>("idle");
  phaseRef.current = phase;

  const cleanup = () => {
    offIce.current?.();
    offIce.current = null;
    pc.current?.close();
    pc.current = null;
    mic.current?.getTracks().forEach((t) => t.stop());
    mic.current = null;
    outbox.current = [];
    inbox.current = [];
    setMuted(false);
  };
  useEffect(() => () => cleanup(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const listenIce = (id: string) => {
    offIce.current = live.watchIce(chatId, id, other, async (c) => {
      const cand = JSON.parse(c) as RTCIceCandidateInit;
      if (pc.current?.remoteDescription) await pc.current.addIceCandidate(cand).catch(() => {});
      else inbox.current.push(cand);
    });
  };
  const flushIn = async () => {
    for (const c of inbox.current.splice(0)) await pc.current?.addIceCandidate(c).catch(() => {});
  };

  const makePc = async () => {
    mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
    const p = new RTCPeerConnection({ iceServers: ICE });
    pc.current = p;
    mic.current.getTracks().forEach((t) => p.addTrack(t, mic.current!));
    p.ontrack = (e) => {
      if (audio.current) {
        audio.current.srcObject = e.streams[0];
        audio.current.play().catch(() => {});
      }
    };
    p.onicecandidate = (e) => {
      if (!e.candidate || !me) return;
      const c = JSON.stringify(e.candidate.toJSON());
      if (sid.current) live.sendIce(chatId, sid.current, me, c).catch(() => {});
      else outbox.current.push(c);
    };
    p.onconnectionstatechange = () => {
      if (p.connectionState === "connected" && phaseRef.current !== "live") {
        t0.current = Date.now();
        setSecs(0);
        setPhase("live");
      }
      if (p.connectionState === "failed") {
        setNote("Voice Vent couldn't connect on this network. Keep chatting by text, or try again on Wi-Fi.");
        hang();
      }
    };
    return p;
  };

  const start = async () => {
    if (!me) return;
    setNote("");
    setPhase("calling");
    try {
      sid.current = "";
      const p = await makePc();
      const offer = await p.createOffer();
      await p.setLocalDescription(offer);
      const id = await live.ring(chatId, me, JSON.stringify(offer));
      sid.current = id;
      for (const c of outbox.current.splice(0)) live.sendIce(chatId, id, me, c).catch(() => {});
      listenIce(id);
    } catch {
      setNote("Ventiy needs your microphone for Voice Vent. Allow it in your browser and try again.");
      cleanup();
      setPhase("idle");
    }
  };

  const accept = async () => {
    if (!me || !call?.offer) return;
    setPhase("connecting");
    try {
      sid.current = call.sid;
      const p = await makePc();
      listenIce(call.sid);
      await p.setRemoteDescription(JSON.parse(call.offer));
      await flushIn();
      const ans = await p.createAnswer();
      await p.setLocalDescription(ans);
      await live.answer(chatId, call.sid, JSON.stringify(ans));
    } catch {
      setNote("Ventiy needs your microphone for Voice Vent. Allow it in your browser and try again.");
      hang();
    }
  };

  const hang = () => {
    const id = sid.current || call?.sid;
    if (me && id) live.hangUp(chatId, id, me).catch(() => {});
    cleanup();
    sid.current = "";
    setPhase("ended");
  };

  // Follow the shared call record: incoming rings, answers, and hang-ups from the other side.
  useEffect(
    () =>
      live.watchCall(chatId, async (c) => {
        setCall(c);
        if (!c || !me) return;
        const fresh = Date.now() - c.at < RING_MS;
        if (c.status === "ringing" && c.from !== me.uid && fresh && (phaseRef.current === "idle" || phaseRef.current === "ended")) setPhase("incoming");
        if (c.sid === sid.current && c.from === me.uid && c.answer && pc.current && !pc.current.remoteDescription) {
          setPhase("connecting");
          await pc.current.setRemoteDescription(JSON.parse(c.answer)).catch(() => {});
          await flushIn();
        }
        if (c.status === "ended" && (c.sid === sid.current || phaseRef.current === "incoming")) {
          if (c.endedBy && c.endedBy !== me.uid) setNote(phaseRef.current === "live" ? `${otherName} ended the Voice Vent.` : "The Voice Vent was cancelled.");
          cleanup();
          sid.current = "";
          setPhase("ended");
        }
      }),
    [chatId, me?.uid], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Ringing gives up after 45 seconds; a live call shows its length.
  useEffect(() => {
    if (phase === "calling") {
      const t = window.setTimeout(() => {
        setNote(`${otherName} didn't join. You can keep chatting by text.`);
        hang();
      }, RING_MS);
      return () => window.clearTimeout(t);
    }
    if (phase === "live") {
      const t = window.setInterval(() => setSecs(Math.floor((Date.now() - t0.current) / 1000)), 1000);
      return () => window.clearInterval(t);
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open && phase !== "idle" && phase !== "ended") hang();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMute = () => {
    const on = !muted;
    mic.current?.getAudioTracks().forEach((t) => (t.enabled = !on));
    setMuted(on);
  };

  if (!open && phase !== "live") return <audio ref={audio} autoPlay />;
  return (
    <div className={"vc vc-" + phase + (big ? " big" : "")} role="region" aria-label="Voice Vent">
      <audio ref={audio} autoPlay />
      <div className="vc-orb" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="vc-text">
        {phase === "idle" && (
          <>
            <b>{big ? `Voice Vent with ${otherName}` : "Prefer to talk it out?"}</b>
            <small>Talk inside Ventiy over the internet. Voice only, no camera, no phone numbers.</small>
          </>
        )}
        {phase === "calling" && (
          <>
            <b>Inviting {otherName} to a Voice Vent…</b>
            <small>Waiting for them to pick up.</small>
          </>
        )}
        {phase === "incoming" && (
          <>
            <b>{otherName} wants to Voice Vent</b>
            <small>Voice only. You can decline and keep texting.</small>
          </>
        )}
        {phase === "connecting" && (
          <>
            <b>Connecting…</b>
            <small>Hold on a moment.</small>
          </>
        )}
        {phase === "live" && (
          <>
            <b>Voice Vent with {otherName}</b>
            <small aria-live="off">{clock(secs)}</small>
          </>
        )}
        {phase === "ended" && (
          <>
            <b>Voice Vent ended</b>
            <small>{note || "You can start another any time."}</small>
          </>
        )}
        {phase !== "ended" && note && <small className="vc-note">{note}</small>}
      </div>
      <div className="vc-btns">
        {(phase === "idle" || phase === "ended") && open && (
          <button type="button" className="vc-go" onClick={start} disabled={!me}>
            🎙 {phase === "ended" ? "Start again" : "Start Voice Vent"}
          </button>
        )}
        {phase === "incoming" && (
          <>
            <button type="button" className="vc-go" onClick={accept}>
              Accept
            </button>
            <button type="button" className="vc-stop" onClick={hang}>
              Decline
            </button>
          </>
        )}
        {phase === "live" && (
          <button type="button" className="vc-mute" aria-pressed={muted} onClick={toggleMute}>
            {muted ? "Unmute" : "Mute"}
          </button>
        )}
        {(phase === "calling" || phase === "connecting" || phase === "live") && (
          <button type="button" className="vc-stop" onClick={hang}>
            {phase === "calling" ? "Cancel" : "Hang up"}
          </button>
        )}
      </div>
    </div>
  );
}
