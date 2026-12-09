/* Short-lived TURN relay credentials for voice (Voice Vent and Circles).
   Many mobile networks block direct peer-to-peer audio; a TURN relay carries it instead.
   Uses Cloudflare Realtime TURN: set CF_TURN_KEY_ID and CF_TURN_KEY_API_TOKEN in Vercel.
   Without them this returns no servers and the app falls back to STUN only. */
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function adminReady(): boolean {
  if (getApps().length) return true;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return false;
  initializeApp({ credential: cert(JSON.parse(raw)) });
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const id = process.env.CF_TURN_KEY_ID;
  const secret = process.env.CF_TURN_KEY_API_TOKEN;
  if (!id || !secret) return res.status(200).json({ iceServers: [] });
  // Only signed-in Ventiy members get relay credentials, when a service account is configured.
  if (adminReady()) {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    try {
      await getAuth().verifyIdToken(token);
    } catch {
      return res.status(401).json({ error: "Sign in to use voice" });
    }
  }
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 6 * 3600 }),
    });
    if (!r.ok) return res.status(200).json({ iceServers: [] });
    const j = (await r.json()) as { iceServers?: RTCIceServerLike | RTCIceServerLike[] };
    const list = Array.isArray(j.iceServers) ? j.iceServers : j.iceServers ? [j.iceServers] : [];
    // Browsers time out on port 53 TURN urls, so leave those out.
    const clean = list.map((s) => ({ ...s, urls: (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => !/:53(\?|$)/.test(u)) }));
    return res.status(200).json({ iceServers: clean });
  } catch {
    return res.status(200).json({ iceServers: [] });
  }
}
interface RTCIceServerLike { urls: string | string[]; username?: string; credential?: string }
