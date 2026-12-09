import { CRISIS } from "./util";
import type { Emotion } from "./constants";

export interface Analysis {
  emotion: Emotion;
  intensity: number;
  summary: string;
  patterns: { name: string; quote: string; reframe: string }[];
  body: string;
  next: "journal" | "breathe" | "therapy" | "vent";
  crisis: boolean;
  offline?: boolean;
}

const RULES: [Emotion, RegExp][] = [
  ["Anxious", /(anxious|panic|scared|worr|nervous|fear|terrif)/],
  ["Frustrated", /(angry|annoy|frustrat|tired of|unfair|hate)/],
  ["Isolated", /(alone|lonely|invisible|isolat|no one)/],
  ["Heavy", /(sad|depress|grief|cry|empty|heavy|passed|lost)/],
  ["Overwhelmed", /(overwhelm|too much|exhaust|burn|no break|deadline|can't cope)/],
  ["Grateful", /(grateful|thank|apprecia)/],
  ["Hopeful", /(hope|better|proud|lighter|finally|smil)/],
];
export const guessEmotion = (t: string): Emotion => {
  const s = t.toLowerCase();
  for (const [e, r] of RULES) if (r.test(s)) return e;
  return "Grounded";
};

export const fallbackInsight = (e: string) =>
  ({
    Anxious: "Anxiety often peaks before it eases. Try breathing in for 4, holding for 7 and out for 8.",
    Frustrated: "Your frustration makes sense. Naming what you need is the first step to protecting it.",
    Isolated: "Feeling unseen is painful and common. You are seen here, and others in this circle understand.",
    Heavy: "This sounds heavy. Be gentle with yourself today; small steps count.",
    Overwhelmed: "You are carrying a lot. It's okay to set some of it down, one thing at a time.",
    Grateful: "Noticing what is good helps it last. Thank you for sharing this light.",
    Hopeful: "There is real hope in your words. Hold on to what helped you get here.",
    Grounded: "Thank you for sharing. Putting feelings into words is already an act of care.",
  })[e] || "Thank you for sharing. Putting feelings into words is already an act of care.";

async function call<T>(body: object, token: string | null): Promise<T | null> {
  try {
    const r = await fetch("/api/insight", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body),
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export async function ventReflection(title: string, text: string, emotion: string, token: string | null) {
  const r = await call<{ insight: string; crisis: boolean }>({ mode: "vent", title, text }, token);
  const crisis = CRISIS.test(title + " " + text) || !!r?.crisis;
  return { insight: r?.insight?.slice(0, 300) || fallbackInsight(emotion), crisis };
}

export async function analyse(text: string, token: string | null): Promise<Analysis> {
  const r = await call<Analysis>({ mode: "analyze", text }, token);
  if (r && r.emotion) return { ...r, next: (r.next as string) === "colours" ? "journal" : r.next, crisis: r.crisis || CRISIS.test(text) };
  // Offline estimate when the AI service isn't configured or reachable.
  const emotion = guessEmotion(text);
  const trap = text.match(/[^.]*\b(always|never|everyone|no one|can't)\b[^.]*/i);
  return {
    offline: true,
    emotion,
    intensity: Math.min(5, 2 + Math.round(text.length / 220)),
    summary: fallbackInsight(emotion),
    patterns: trap
      ? [{ name: "All-or-nothing thinking", quote: trap[0].trim().slice(0, 120), reframe: "Some of this is true some of the time, not all of the time. I can look for the exceptions." }]
      : [],
    body: "Breathe in for 4, hold for 7, breathe out slowly for 8. Repeat four times with your feet flat on the floor.",
    next: emotion === "Anxious" || emotion === "Overwhelmed" ? "breathe" : "journal",
    crisis: CRISIS.test(text),
  };
}

/** The AI listener, used in live chat when no person is free. Falls back to gentle canned replies offline. */
const ECHO = [
  "I'm here, and I'm listening. Tell me more about what's been going on?",
  "That sounds really heavy to carry. What part of it is weighing on you most right now?",
  "Thank you for telling me. It makes sense that you'd feel this way.",
  "You don't have to have it all figured out tonight. What would feel like a little relief right now?",
  "I hear you. Has anything helped, even a little, when it's felt like this before?",
];
export async function listenerReply(history: { who: "me" | "ai"; text: string }[], token: string | null) {
  const r = await call<{ reply: string; crisis: boolean }>({ mode: "listen", history }, token);
  const last = history[history.length - 1]?.text || "";
  if (r?.reply) return { reply: r.reply, crisis: r.crisis || CRISIS.test(last) };
  const n = history.filter((h) => h.who === "ai").length;
  return { reply: ECHO[n % ECHO.length], crisis: CRISIS.test(last) };
}
