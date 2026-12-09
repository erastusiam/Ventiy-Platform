/* Circles that people make themselves. A circle made by someone is both a topic on the Fireside
   (people can vent into it) and a live room in the Gathering (with its own chat and voice Circle).
   We also count visits to each live room, so the most frequented rooms can be shown first.
   With Firebase configured everything is shared through Firestore; in demo mode it stays in this browser. */
import { collection, deleteDoc, doc, increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db, firebaseEnabled } from "./firebase";
import { ROOMS, type Me } from "./live";

/** How people meet in a circle: typing, talking out loud, or both. */
export type CircleMode = "both" | "chat" | "voice";
export const MODES: [CircleMode, string, string][] = [
  ["both", "💬🎙 Chat and voice", "Type, or join the voice Circle. People choose."],
  ["chat", "💬 Chat only", "Typing only. Gentle for people who aren't ready to speak."],
  ["voice", "🎙 Voice only", "A voice huddle. Everyone talks out loud."],
];
export const MODE_TAG: Record<CircleMode, string> = { both: "💬🎙 Chat + voice", chat: "💬 Chat", voice: "🎙 Voice" };
export interface MadeCircle { id: string; name: string; blurb: string; c: string; by: string; byPseudo: string; at: number; max?: number; mode?: CircleMode }
/** A circle as both pages show it: people-made, or one of Ventiy's starters. */
export interface AnyCircle { id: string; name: string; blurb: string; c: string; by: string; byPseudo: string; at: number; max: number; mode: CircleMode; starter: boolean }
/** Ventiy's starter circles, so the site isn't empty at launch. They rank alongside people's circles. */
export const STARTER_IDS = ["stress", "campus", "hustle", "family", "heart", "grief", "lonely", "night", "low", "wins"];
export const STARTERS: AnyCircle[] = ROOMS.filter((r) => STARTER_IDS.includes(r.id)).map((r) => ({ ...r, by: "", byPseudo: "Ventiy", at: 0, max: 30, mode: "both" as CircleMode, starter: true }));
export const DEFAULT_MAX = 12;
export const MAX_RANGE: [number, number] = [2, 50];
/** How many circles show before "Show all". */
export const TOP = 15;
export const allCircles = (made: MadeCircle[]): AnyCircle[] => [...STARTERS, ...made.map((m) => ({ ...m, max: m.max || DEFAULT_MAX, mode: m.mode && m.mode in MODE_TAG ? m.mode : "both", starter: false }))];
export const CIRCLE_HUES = ["#01878a", "#7b5ea7", "#e64424", "#f9a505", "#2d5b9a", "#d9822b", "#e0527a", "#2fa36b"];
/** How many circles one person may start. */
export const MAX_MINE = 3;
const FIXED_ROOM_IDS = ["stress", "campus", "hustle", "family", "heart", "grief", "lonely", "night", "low", "wins", "lobby", "linkup", "site"];

/** The id for a made circle: "u-" plus the name in lower case with dashes, so two circles can't share a name. */
export const circleId = (name: string) =>
  "u-" +
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

// Words a circle name may not hold. The moderation team can also remove any circle.
const BAD = /\b(fuck|shit|bitch|nigg|fag|whore|slut|kill|suicide|porn|sex|nude|cunt|dick|pussy|bastard|idiot|stupid|malaya|mavi|kuma|msenge)\w*/i;
/** Returns a message saying what's wrong with a circle name or line, or "" when it's fine. */
export function checkCircle(name: string, blurb: string, taken: string[]): string {
  const n = name.trim();
  if (n.length < 3 || n.length > 32) return "Give the circle a name of 3 to 32 characters.";
  if (!/^[A-Za-z0-9][A-Za-z0-9 ,'&-]*$/.test(n)) return "Use letters, numbers, spaces, commas, dashes or & in the name.";
  if (circleId(n).length < 5) return "Give the circle a name with a few more letters.";
  if (BAD.test(n) || BAD.test(blurb)) return "That wording isn't allowed. Try a gentler name.";
  if (/(https?:\/\/|www\.|@|\d{6,})/i.test(n + " " + blurb)) return "Leave out links, handles and numbers.";
  if (blurb.trim().length > 90) return "Keep the line under 90 characters.";
  if (taken.some((t) => t.toLowerCase() === n.toLowerCase() || circleId(t) === circleId(n))) return "A circle with that name already exists. Join it instead.";
  return "";
}

/* ---------- the shared store: one subscription for the whole app ---------- */
type State = { circles: MadeCircle[]; visits: Record<string, number>; loaded: boolean };
let state: State = { circles: [], visits: {}, loaded: false };
const subs = new Set<(s: State) => void>();
let started = false;
const LS = "ventiy.circles.v1";
const LSV = "ventiy.roomvisits.v1";
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f(state));
};
const readLS = <T,>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) || "null") ?? d;
  } catch {
    return d;
  }
};
const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : typeof v === "number" ? v : Date.now());

function start() {
  if (started) return;
  started = true;
  if (firebaseEnabled && db) {
    onSnapshot(
      query(collection(db, "circles"), orderBy("at", "desc"), limit(200)),
      (snap) => set({ loaded: true, circles: snap.docs.map((d) => ({ ...(d.data() as Omit<MadeCircle, "id" | "at">), id: d.id, at: ms(d.data().at) })) }),
      () => set({ loaded: true, circles: [] }),
    );
    onSnapshot(
      query(collection(db, "roomStats"), limit(300)),
      (snap) => set({ visits: Object.fromEntries(snap.docs.map((d) => [d.id, Number(d.data().visits) || 0])) }),
      () => set({ visits: {} }),
    );
  } else {
    const load = () => set({ loaded: true, circles: readLS<MadeCircle[]>(LS, []), visits: readLS<Record<string, number>>(LSV, {}) });
    load();
    window.addEventListener("storage", (e) => (e.key === LS || e.key === LSV) && load());
  }
}

/** Every circle people have made, newest first, plus how often each live room has been visited. */
export function useCircles(): State {
  const [s, setS] = useState(state);
  useEffect(() => {
    start();
    subs.add(setS);
    setS(state);
    return () => void subs.delete(setS);
  }, []);
  return s;
}

/** Start a new circle. Throws an Error with a friendly message if it can't. */
export async function createCircle(me: Me, name: string, blurb: string, c: string, max = DEFAULT_MAX, mode: CircleMode = "both"): Promise<MadeCircle> {
  const n = name.trim().replace(/\s+/g, " ");
  const b = blurb.trim().replace(/\s+/g, " ");
  const id = circleId(n);
  const made: MadeCircle = { id, name: n, blurb: b || "A circle started by " + me.pseudo + ".", c, by: me.uid, byPseudo: me.pseudo, at: Date.now(), max, mode };
  if (FIXED_ROOM_IDS.includes(id)) throw new Error("That name is taken.");
  if (firebaseEnabled && db) {
    const d = db;
    await runTransaction(d, async (tx) => {
      const ref = doc(d, "circles", id);
      if ((await tx.get(ref)).exists()) throw new Error("A circle with that name already exists. Join it instead.");
      tx.set(ref, { name: made.name, blurb: made.blurb, c, by: me.uid, byPseudo: me.pseudo, max, mode, at: serverTimestamp() });
    });
  } else {
    const all = readLS<MadeCircle[]>(LS, []);
    if (all.some((x) => x.id === id)) throw new Error("A circle with that name already exists. Join it instead.");
    localStorage.setItem(LS, JSON.stringify([made, ...all]));
    set({ circles: [made, ...all] });
  }
  return made;
}

/** Close a circle. Only the person who started it, or the Ventiy team, may do this. */
export async function closeCircle(id: string) {
  if (firebaseEnabled && db) await deleteDoc(doc(db, "circles", id));
  else {
    const all = readLS<MadeCircle[]>(LS, []).filter((x) => x.id !== id);
    localStorage.setItem(LS, JSON.stringify(all));
    set({ circles: all });
  }
}

/** Count one visit to a live room, at most once per room per browser session. */
export function countVisit(room: string) {
  const k = "ventiy.visited." + room;
  try {
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
  } catch {
    /* private mode: count anyway */
  }
  if (firebaseEnabled && db) {
    setDoc(doc(db, "roomStats", room), { visits: increment(1), last: serverTimestamp() }, { merge: true }).catch(() => undefined);
  } else {
    const v = readLS<Record<string, number>>(LSV, {});
    v[room] = (v[room] || 0) + 1;
    localStorage.setItem(LSV, JSON.stringify(v));
    set({ visits: v });
  }
}
