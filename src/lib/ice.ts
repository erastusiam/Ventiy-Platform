/* ICE servers for voice: free STUN always, plus TURN relay credentials from /api/turn when Ventiy has them.
   Credentials last 6 hours; we fetch once and reuse them for 5. */
import { auth } from "./firebase";

const STUN: RTCIceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
const TURN = import.meta.env.VITE_TURN_URL as string | undefined;
const fixed: RTCIceServer[] = TURN ? [{ urls: TURN.split(","), username: import.meta.env.VITE_TURN_USER as string, credential: import.meta.env.VITE_TURN_PASS as string }] : [];
let cache: { at: number; servers: RTCIceServer[] } | null = null;

export async function getIce(): Promise<RTCIceServer[]> {
  if (cache && Date.now() - cache.at < 5 * 3600_000) return cache.servers;
  let relay: RTCIceServer[] = [];
  try {
    const token = await auth?.currentUser?.getIdToken().catch(() => null);
    const ctl = new AbortController();
    const t = window.setTimeout(() => ctl.abort(), 4000);
    const r = await fetch("/api/turn", { headers: token ? { Authorization: "Bearer " + token } : {}, signal: ctl.signal });
    window.clearTimeout(t);
    if (r.ok) relay = ((await r.json()) as { iceServers?: RTCIceServer[] }).iceServers || [];
  } catch {
    /* no relay: direct connections only */
  }
  const servers = [...STUN, ...fixed, ...relay];
  if (relay.length) cache = { at: Date.now(), servers };
  return servers;
}
