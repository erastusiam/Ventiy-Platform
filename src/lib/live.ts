/* Live venting: topic rooms anyone can join, and private one-to-one chats between two people.
   With Firebase configured everything is real time through Firestore. Without it (demo mode),
   messages sync between tabs of the same browser so the experience can still be tried. */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, firebaseEnabled } from "./firebase";
import { uid as newId } from "./util";

export interface Room { id: string; name: string; blurb: string; c: string }
export const ROOMS: Room[] = [
  { id: "stress", name: "Stress and anxiety", blurb: "Racing thoughts, tight chests, too much at once.", c: "#7b5ea7" },
  { id: "campus", name: "Campus and exams", blurb: "Lectures, results, fees and the pressure to keep up.", c: "#2d5b9a" },
  { id: "hustle", name: "Hustle and career", blurb: "Jobs, side hustles, bosses and the money worry.", c: "#d9822b" },
  { id: "family", name: "Family and home", blurb: "Expectations, duty, black tax and finding your own voice.", c: "#e64424" },
  { id: "heart", name: "Love and heartbreak", blurb: "Situationships, breakups, and the feelings in between.", c: "#e0527a" },
  { id: "grief", name: "Grief and loss", blurb: "Missing someone, and the silence around it.", c: "#4b5d79" },
  { id: "lonely", name: "Loneliness and belonging", blurb: "New city, new school, or just feeling unseen.", c: "#6b7f99" },
  { id: "night", name: "Night owls", blurb: "Can't sleep? The 2 a.m. room is always open.", c: "#0f8b8d" },
  { id: "low", name: "Low days", blurb: "When everything feels heavy, grey or far away.", c: "#8a6fb0" },
  { id: "wins", name: "Healing and small wins", blurb: "Good days, tiny victories and how far you've come.", c: "#f9a505" },
];

export const TOPICS = ["Anything", ...ROOMS.map((r) => r.name)];
export type Want = "vent" | "listen" | "talk";
export const WANTS: [Want, string, string][] = [
  ["vent", "I need to vent", "Someone will listen. You talk, they hold space."],
  ["listen", "I can listen", "Be there for someone who needs to let it out."],
  ["talk", "I just want to talk", "A two-way chat with someone who gets it."],
];
// Who can be matched with whom: a venter needs a listener (or a talker); talkers pair with talkers.
const fits = (a: Want, b: Want) => (a === "vent" ? b === "listen" || b === "talk" : a === "listen" ? b === "vent" : b === "talk" || b === "vent");
const topicFits = (a: string, b: string) => a === b || a === "Anything" || b === "Anything";

export interface Me { uid: string; pseudo: string }
export interface Msg { id: string; uid: string; pseudo: string; text: string; at: number; sample?: boolean }
export interface Person { uid: string; pseudo: string; room: string }
/** Someone waiting in Link up, shown on the "open to chat" board. */
/** How two people want to connect: typing, or talking out loud. */
export type Via = "text" | "voice";
export interface Ticket { uid: string; pseudo: string; topic: string; want: Want; via?: Via; at: number }
/** What I should be when I connect to someone: a venter needs a listener, and so on. */
export const answer = (w: Want): Want => (w === "vent" ? "listen" : w === "listen" ? "vent" : "talk");
export const goodFor = (mine: Want, myTopic: string, t: Ticket, via: Via = "text") =>
  fits(mine, t.want) && fits(t.want, mine) && topicFits(myTopic, t.topic) && (t.via || "text") === via;
const TICKET_FRESH = 3 * 60_000; // a waiting ticket refreshes every minute; older ones are from closed tabs

export interface ChatMeta { id: string; members: string[]; pseudos: Record<string, string>; topic: string; open: boolean; endedBy?: string; via?: Via }

/** A voice call inside a one-to-one chat. Signalling for WebRTC goes through the database; audio goes peer to peer. */
export interface Call { sid: string; from: string; status: "ringing" | "live" | "ended"; offer?: string; answer?: string; endedBy?: string; at: number }
/** Someone sitting in a room's Circle (group voice). sess changes on every join, so connections restart cleanly. */
/** What people can change about their seat: mute, a raised hand (the time it went up, 0 when down) and an avatar. */
export interface CirclePatch { muted?: boolean; hand?: number; av?: string }
export interface CircleMember { uid: string; pseudo: string; sess: string; muted: boolean; seen: number; hand?: number; av?: string }
/** The WebRTC handshake between two people in a Circle. a is always the smaller uid and makes the offer. */
export interface Pair { a: string; b: string; offer?: string; answer?: string }
export const CIRCLE_MAX = 8;
const CIRCLE_FRESH = 60_000;
export const CARE = "\u2063ventiy-care"; // a message that renders as a Ventiy care card

export const MAX_MSG = 500;
const FRESH = 90_000; // presence counts if seen in the last 90 seconds
const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : typeof t === "number" ? t : Date.now());

/* Block list stays on this device: blocked people's messages are hidden and they are never matched with you. */
const BLK = "ventiy.blocked.v1";
export const blocked = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(BLK) || "[]");
  } catch {
    return [];
  }
};
export const block = (uid: string) => localStorage.setItem(BLK, JSON.stringify([...new Set([...blocked(), uid])]));

/** Light hygiene before anything is sent: trim, cap length, no links (a common spam and scam vector). */
export const clean = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, MAX_MSG);
export const hasLink = (t: string) => /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co|ke|io|ly|me)\b)/i.test(t);

export interface Live {
  watchPresence(cb: (people: Person[]) => void): () => void;
  /** Counts this visitor as online anywhere on the site. Call once, from the layout. */
  online(me: Me): () => void;
  /** Marks which live room this visitor is in; leaving goes back to "site". */
  enterRoom(room: string, me: Me): () => void;
  watchQueue(cb: (t: Ticket[]) => void): () => void;
  connectTo(me: Me, t: Ticket): Promise<string>;
  watchRoom(room: string, cb: (m: Msg[]) => void): () => void;
  sendRoom(room: string, me: Me, text: string): Promise<void>;
  findMatch(me: Me, topic: string, want: Want, onMatch: (chatId: string) => void, via?: Via): () => void;
  watchChat(id: string, cb: (meta: ChatMeta | null, m: Msg[]) => void): () => void;
  sendChat(id: string, me: Me, text: string): Promise<void>;
  endChat(id: string, me: Me): Promise<void>;
  report(where: string, msg: Msg, me: Me, reason: string): Promise<void>;
  watchCall(chatId: string, cb: (c: Call | null) => void): () => void;
  ring(chatId: string, me: Me, offer: string): Promise<string>;
  answer(chatId: string, sid: string, answer: string): Promise<void>;
  hangUp(chatId: string, sid: string, me: Me): Promise<void>;
  sendIce(chatId: string, sid: string, me: Me, cand: string): Promise<void>;
  watchIce(chatId: string, sid: string, from: string, cb: (cand: string) => void): () => void;
  watchCircle(room: string, cb: (m: CircleMember[]) => void): () => void;
  joinCircle(room: string, me: Me, sess: string, av?: string): () => void;
  setCircle(room: string, me: Me, patch: CirclePatch): Promise<void>;
  watchPair(room: string, pid: string, cb: (p: Pair | null) => void): () => void;
  offerPair(room: string, pid: string, a: string, b: string, offer: string): Promise<void>;
  answerPair(room: string, pid: string, answer: string): Promise<void>;
  sendPairIce(room: string, pid: string, me: Me, cand: string): Promise<void>;
  watchPairIce(room: string, pid: string, from: string, cb: (cand: string) => void): () => void;
}

/* ---------------- Firebase: real time for everyone ---------------- */
function firebaseLive(): Live {
  const d = db!;
  let fbMe: Me | null = null;
  let fbRoom = "site";
  const fbBeat = () => {
    if (fbMe) setDoc(doc(d, "presence", fbMe.uid), { room: fbRoom, pseudo: fbMe.pseudo, seen: serverTimestamp() }).catch(() => {});
  };
  /** Opens a chat with someone waiting, flipping both tickets in one transaction. Null if they were taken. */
  const pair = async (me: Me, uid: string, pseudo: string, topic: string, via: Via = "text"): Promise<string | null> => {
    const chatRef = doc(collection(d, "chats"));
    const mine = doc(d, "queue", me.uid);
    try {
      await runTransaction(d, async (tx) => {
        const theirs = doc(d, "queue", uid);
        const [a, b] = [await tx.get(mine), await tx.get(theirs)];
        if (a.data()?.status !== "waiting" || b.data()?.status !== "waiting") throw new Error("taken");
        tx.set(chatRef, { members: [me.uid, uid], pseudos: { [me.uid]: me.pseudo, [uid]: pseudo }, topic, via, open: true, at: serverTimestamp() });
        tx.update(theirs, { status: "matched", chatId: chatRef.id });
        tx.update(mine, { status: "matched", chatId: chatRef.id });
      });
      return chatRef.id;
    } catch {
      return null;
    }
  };
  return {
    watchPresence(cb) {
      const q = query(collection(d, "presence"), where("seen", ">", Timestamp.fromMillis(Date.now() - FRESH)));
      return onSnapshot(q, (snap) => cb(snap.docs.map((x) => ({ uid: x.id, pseudo: x.data().pseudo, room: x.data().room })).filter((p) => !blocked().includes(p.uid))));
    },
    online(me) {
      fbMe = me;
      const beat = () => fbBeat();
      beat();
      const t = window.setInterval(beat, 40_000);
      const bye = () => deleteDoc(doc(d, "presence", me.uid)).catch(() => {});
      window.addEventListener("pagehide", bye);
      return () => {
        window.clearInterval(t);
        window.removeEventListener("pagehide", bye);
        bye();
      };
    },
    enterRoom(room, me) {
      fbMe = me;
      fbRoom = room;
      fbBeat();
      return () => {
        fbRoom = "site";
        fbBeat();
      };
    },
    watchQueue(cb) {
      const q = query(collection(d, "queue"), where("status", "==", "waiting"), limit(60));
      return onSnapshot(
        q,
        (snap) =>
          cb(
            snap.docs
              .map((x) => ({ ...(x.data() as Omit<Ticket, "at">), at: ms(x.data().at) }))
              .filter((t) => Date.now() - t.at < TICKET_FRESH && !blocked().includes(t.uid))
              .sort((a, b) => a.at - b.at),
          ),
        () => cb([]),
      );
    },
    async connectTo(me, t) {
      const mine = doc(d, "queue", me.uid);
      await setDoc(mine, { uid: me.uid, pseudo: me.pseudo, topic: t.topic, want: answer(t.want), via: t.via || "text", status: "waiting", at: serverTimestamp() });
      const id = await pair(me, t.uid, t.pseudo, t.topic, t.via || "text");
      if (!id) {
        deleteDoc(mine).catch(() => {});
        throw new Error("taken");
      }
      return id;
    },
    watchRoom(room, cb) {
      const q = query(collection(d, "rooms", room, "messages"), orderBy("at", "desc"), limit(120));
      return onSnapshot(q, (snap) =>
        cb(
          snap.docs
            .map((x) => ({ id: x.id, uid: x.data().uid, pseudo: x.data().pseudo, text: x.data().text, at: ms(x.data().at) }))
            .filter((m) => !blocked().includes(m.uid))
            .reverse(),
        ),
      );
    },
    async sendRoom(room, me, text) {
      await addDoc(collection(d, "rooms", room, "messages"), { uid: me.uid, pseudo: me.pseudo, text: clean(text), at: serverTimestamp() });
    },
    findMatch(me, topic, want, onMatch, via = "text") {
      const mine = doc(d, "queue", me.uid);
      let done = false;
      const finish = (id: string) => {
        if (done) return;
        done = true;
        onMatch(id);
      };
      setDoc(mine, { uid: me.uid, pseudo: me.pseudo, topic, want, via, status: "waiting", at: serverTimestamp() });
      // Someone else may match us: watch our own ticket.
      const unsub = onSnapshot(mine, (s) => {
        const v = s.data();
        if (v?.status === "matched" && v.chatId) finish(v.chatId);
      });
      // Or we match someone already waiting. Retry every few seconds while we wait.
      const tryMatch = async () => {
        if (done) return;
        const snap = await getDocs(query(collection(d, "queue"), where("status", "==", "waiting"), limit(40)));
        const block = blocked();
        const cands = snap.docs
          .map((x) => x.data() as { uid: string; pseudo: string; topic: string; want: Want; via?: Via; at?: Timestamp })
          .filter((c) => c.uid !== me.uid && !block.includes(c.uid) && fits(want, c.want) && fits(c.want, want) && topicFits(topic, c.topic) && (c.via || "text") === via)
          .filter((c) => Date.now() - ms(c.at) < 10 * 60_000);
        for (const c of cands) {
          const id = await pair(me, c.uid, c.pseudo, topic === "Anything" ? c.topic : topic, via);
          if (id) return finish(id);
        }
      };
      tryMatch();
      let n = 0;
      // Look again every 5 seconds, and refresh our ticket every minute so we stay on the board.
      const t = window.setInterval(() => {
        if (++n % 12 === 0 && !done) updateDoc(mine, { at: serverTimestamp() }).catch(() => {});
        tryMatch();
      }, 5000);
      return () => {
        window.clearInterval(t);
        unsub();
        if (!done) deleteDoc(mine).catch(() => {});
      };
    },
    watchChat(id, cb) {
      let meta: ChatMeta | null = null;
      let msgs: Msg[] = [];
      const u1 = onSnapshot(doc(d, "chats", id), (s) => {
        const v = s.data();
        meta = v ? { id, members: v.members, pseudos: v.pseudos, topic: v.topic, open: v.open, endedBy: v.endedBy, via: v.via } : null;
        cb(meta, msgs);
      }, () => cb(null, []));
      const u2 = onSnapshot(query(collection(d, "chats", id, "messages"), orderBy("at", "asc"), limit(300)), (snap) => {
        msgs = snap.docs.map((x) => ({ id: x.id, uid: x.data().uid, pseudo: x.data().pseudo, text: x.data().text, at: ms(x.data().at) }));
        cb(meta, msgs);
      }, () => {});
      return () => (u1(), u2());
    },
    async sendChat(id, me, text) {
      await addDoc(collection(d, "chats", id, "messages"), { uid: me.uid, pseudo: me.pseudo, text: clean(text), at: serverTimestamp() });
    },
    async endChat(id, me) {
      await updateDoc(doc(d, "chats", id), { open: false, endedBy: me.uid });
      deleteDoc(doc(d, "queue", me.uid)).catch(() => {});
    },
    watchCall(chatId, cb) {
      const q = query(collection(d, "chats", chatId, "calls"), orderBy("at", "desc"), limit(1));
      return onSnapshot(
        q,
        (snap) => {
          const x = snap.docs[0];
          cb(x ? ({ ...(x.data() as Omit<Call, "sid" | "at">), sid: x.id, at: ms(x.data().at) } as Call) : null);
        },
        () => cb(null),
      );
    },
    async ring(chatId, me, offer) {
      const ref = await addDoc(collection(d, "chats", chatId, "calls"), { from: me.uid, status: "ringing", offer, at: serverTimestamp() });
      return ref.id;
    },
    async answer(chatId, sid, ans) {
      await updateDoc(doc(d, "chats", chatId, "calls", sid), { answer: ans, status: "live" });
    },
    async hangUp(chatId, sid, me) {
      await updateDoc(doc(d, "chats", chatId, "calls", sid), { status: "ended", endedBy: me.uid }).catch(() => {});
    },
    async sendIce(chatId, sid, me, cand) {
      await addDoc(collection(d, "chats", chatId, "calls", sid, "ice"), { from: me.uid, c: cand, at: serverTimestamp() });
    },
    watchIce(chatId, sid, from, cb) {
      const q = query(collection(d, "chats", chatId, "calls", sid, "ice"), where("from", "==", from));
      return onSnapshot(q, (snap) => snap.docChanges().forEach((ch) => ch.type === "added" && cb(ch.doc.data().c)), () => {});
    },
    watchCircle(room, cb) {
      return onSnapshot(
        collection(d, "rooms", room, "circle"),
        (snap) => cb(snap.docs.map((x) => ({ ...(x.data() as Omit<CircleMember, "uid" | "seen">), uid: x.id, seen: ms(x.data().seen) })).filter((m) => Date.now() - m.seen < CIRCLE_FRESH && !blocked().includes(m.uid))),
        () => cb([]),
      );
    },
    joinCircle(room, me, sess, av) {
      const ref = doc(d, "rooms", room, "circle", me.uid);
      const beat = (first?: boolean) => setDoc(ref, { pseudo: me.pseudo, sess, seen: serverTimestamp(), ...(first ? { muted: false, hand: 0, av: av || "" } : {}) }, { merge: true }).catch(() => {});
      beat(true);
      const t = window.setInterval(() => beat(), 20_000);
      const bye = () => deleteDoc(ref).catch(() => {});
      window.addEventListener("pagehide", bye);
      return () => {
        window.clearInterval(t);
        window.removeEventListener("pagehide", bye);
        bye();
      };
    },
    async setCircle(room, me, patch) {
      await updateDoc(doc(d, "rooms", room, "circle", me.uid), { ...patch, seen: serverTimestamp() }).catch(() => {});
    },
    watchPair(room, pid, cb) {
      return onSnapshot(doc(d, "rooms", room, "pairs", pid), (x) => cb(x.exists() ? (x.data() as Pair) : null), () => cb(null));
    },
    async offerPair(room, pid, a, b, offer) {
      await setDoc(doc(d, "rooms", room, "pairs", pid), { a, b, offer, at: serverTimestamp() });
    },
    async answerPair(room, pid, ans) {
      await updateDoc(doc(d, "rooms", room, "pairs", pid), { answer: ans });
    },
    async sendPairIce(room, pid, me, cand) {
      await addDoc(collection(d, "rooms", room, "pairs", pid, "ice"), { from: me.uid, c: cand });
    },
    watchPairIce(room, pid, from, cb) {
      const q = query(collection(d, "rooms", room, "pairs", pid, "ice"), where("from", "==", from));
      return onSnapshot(q, (snap) => snap.docChanges().forEach((ch) => ch.type === "added" && cb(ch.doc.data().c)), () => {});
    },
    async report(where, msg, me, reason) {
      await addDoc(collection(d, "reports"), { where, msgId: msg.id, about: msg.uid, text: msg.text.slice(0, 500), reason: reason.slice(0, 200), by: me.uid, at: serverTimestamp() });
    },
  };
}

/* ---------------- Demo: syncs between tabs of this browser ---------------- */
const tabId = (() => {
  try {
    let t = sessionStorage.getItem("ventiy.tab");
    if (!t) sessionStorage.setItem("ventiy.tab", (t = "tab-" + newId()));
    return t;
  } catch {
    return "tab-" + newId();
  }
})();
export const demoUid = tabId;

const SEED: Record<string, [string, string][]> = {
  stress: [["Quiet Acacia", "Anyone else feel like their chest is tight for no reason today?"], ["Midnight River", "Yes. I did the 4-7-8 breathing from the Heal page and it helped a little."], ["Gentle Baobab", "Same here. Deadlines everywhere. Just glad this room exists."]],
  campus: [["Sunlit Heron", "Results come out Friday and I can't eat."], ["Steady Jacaranda", "Whatever the result is, it isn't the whole story of you. Rooting for you."]],
  hustle: [["Calm Kestrel", "Third month of my side hustle barely breaking even. Tired."], ["Brave Marula", "Respect for still going. What's one small win from this week?"]],
  family: [["Soft Savanna", "Every payday my phone rings with requests. I love them, but I'm drowning."], ["Kind Tamarind", "Black tax is real. You're allowed to keep something for yourself."]],
  heart: [["Warm Ember", "We were never official but it still hurts like a breakup."], ["Silver Weaver", "It was real to you, so the hurt is real. Be gentle with yourself."]],
  grief: [["Misty Dune", "Some mornings I still reach for my phone to call her."], ["Golden Ibis", "Sending you a warm hug. Grief is love with nowhere to go."]],
  lonely: [["Quiet Sunbird", "New city, new job, no friends yet. Evenings are the hardest."], ["Open Acacia", "Evenings are hard for me too. Glad you said something here."]],
  night: [["Night Kingfisher", "2 a.m. and wide awake again."], ["Moonlit Impala", "Same. Want to just keep each other company for a bit?"]],
  low: [["Still Heron", "Couldn't get out of bed until noon today."], ["Gentle Baobab", "You got up, and you came here. That counts. I'm glad you're here."]],
  wins: [["Sunlit Sparrow", "First week without a panic attack!"], ["Amber Acacia", "That's huge. Proud of you, honestly."]],
};

function demoLive(): Live {
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ventiy-live") : null;
  const subs = new Set<(e: { t: string; [k: string]: unknown }) => void>();
  const people = new Map<string, Person & { seen: number }>();
  bc?.addEventListener("message", (e) => subs.forEach((f) => f(e.data)));
  // Another tab's localStorage write can land after its broadcast, so also re-read when storage changes.
  window.addEventListener("storage", (e) => {
    const k = e.key || "";
    const pice = k.match(/^ventiy\.live\.pice\.([^.]+)\.(.+)$/);
    if (pice) return subs.forEach((f) => f({ t: "pice", pid: pice[1], from: pice[2] }));
    const circ = k.match(/^ventiy\.live\.circle\.(.+)$/);
    if (circ) return subs.forEach((f) => f({ t: "circle", room: circ[1] }));
    const pr = k.match(/^ventiy\.live\.pair\.(.+)$/);
    if (pr) return subs.forEach((f) => f({ t: "pair", pid: pr[1] }));
    const ice = k.match(/^ventiy\.live\.ice\.([^.]+)\.(.+)$/);
    if (ice) return subs.forEach((f) => f({ t: "ice", sid: ice[1], from: ice[2] }));
    const m = k.match(/^ventiy\.live\.(room|chat|chatmsg|call)\.(.+)$/);
    if (!m) return;
    const ev = m[1] === "room" ? { t: "room", room: m[2] } : { t: m[1] === "call" ? "call" : "chat", id: m[2] };
    subs.forEach((f) => f(ev));
  });
  const emit = (e: { t: string; [k: string]: unknown }) => {
    bc?.postMessage(e);
    subs.forEach((f) => f(e));
  };
  const key = (k: string) => "ventiy.live." + k;
  const read = <T,>(k: string, d: T): T => {
    try {
      return JSON.parse(localStorage.getItem(key(k)) || "null") ?? d;
    } catch {
      return d;
    }
  };
  const write = (k: string, v: unknown) => {
    try {
      localStorage.setItem(key(k), JSON.stringify(v));
    } catch {
      /* full */
    }
  };
  const roomMsgs = (room: string): Msg[] => {
    const now = Date.now();
    const seed = (SEED[room] || []).map(([p, t], i, a) => ({ id: room + "-s" + i, uid: "sample-" + i, pseudo: p, text: t, at: now - (a.length - i) * 7 * 60_000, sample: true }));
    return [...seed, ...read<Msg[]>("room." + room, [])].filter((m) => !blocked().includes(m.uid));
  };
  const tickets = new Map<string, Ticket & { seen: number }>();
  let demoMe: Me | null = null;
  let demoRoom = "site";
  const demoBeat = () => demoMe && emit({ t: "here", uid: demoMe.uid, pseudo: demoMe.pseudo, room: demoRoom });
  subs.add((e) => {
    if (e.t === "seek") tickets.set(e.uid as string, { uid: e.uid as string, pseudo: e.pseudo as string, topic: e.topic as string, want: e.want as Want, via: (e.via as Via) || "text", at: (e.since as number) || Date.now(), seen: Date.now() });
    if (e.t === "unseek") tickets.delete(e.uid as string);
    if (e.t === "matched") (tickets.delete(e.a as string), tickets.delete(e.b as string));
    if (e.t === "ping") demoBeat();
    if (e.t === "here") people.set(e.uid as string, { uid: e.uid as string, pseudo: e.pseudo as string, room: e.room as string, seen: Date.now() });
    if (e.t === "gone") people.delete(e.uid as string);
  });

  return {
    watchPresence(cb) {
      const f = () => cb([...people.values()].filter((p) => Date.now() - p.seen < FRESH));
      const h = (e: { t: string }) => (e.t === "here" || e.t === "gone") && f();
      subs.add(h);
      emit({ t: "ping" });
      f();
      return () => subs.delete(h);
    },
    online(me) {
      demoMe = me;
      demoBeat();
      const t = window.setInterval(demoBeat, 20_000);
      const bye = () => emit({ t: "gone", uid: me.uid });
      window.addEventListener("pagehide", bye);
      return () => {
        window.clearInterval(t);
        window.removeEventListener("pagehide", bye);
        bye();
      };
    },
    enterRoom(room, me) {
      demoMe = me;
      demoRoom = room;
      demoBeat();
      return () => {
        demoRoom = "site";
        demoBeat();
      };
    },
    watchQueue(cb) {
      const f = () => cb([...tickets.values()].filter((t) => Date.now() - t.seen < 12_000 && !blocked().includes(t.uid)).sort((a, b) => a.at - b.at));
      const h = (e: { t: string }) => ["seek", "unseek", "matched"].includes(e.t) && f();
      subs.add(h);
      emit({ t: "ping" });
      f();
      const t = window.setInterval(f, 4000);
      return () => (subs.delete(h), window.clearInterval(t));
    },
    async connectTo(me, t) {
      if (!tickets.has(t.uid)) throw new Error("taken");
      const id = "chat-" + newId();
      write("chat." + id, { id, members: [me.uid, t.uid], pseudos: { [me.uid]: me.pseudo, [t.uid]: t.pseudo }, topic: t.topic, via: t.via || "text", open: true });
      emit({ t: "matched", chatId: id, a: me.uid, b: t.uid });
      return id;
    },
    watchRoom(room, cb) {
      const h = (e: { t: string; room?: unknown }) => e.t === "room" && e.room === room && cb(roomMsgs(room));
      subs.add(h);
      cb(roomMsgs(room));
      return () => subs.delete(h);
    },
    async sendRoom(room, me, text) {
      const list = read<Msg[]>("room." + room, []);
      write("room." + room, [...list, { id: newId(), uid: me.uid, pseudo: me.pseudo, text: clean(text), at: Date.now() }].slice(-200));
      emit({ t: "room", room });
    },
    findMatch(me, topic, want, onMatch, via = "text") {
      let done = false;
      const ticket = { uid: me.uid, pseudo: me.pseudo, topic, want, via, since: Date.now() };
      const h = (e: { t: string; [k: string]: unknown }) => {
        if (done) return;
        if (e.t === "ping") emit({ t: "seek", ...ticket }); // a tab that just opened wants to see the board
        if (e.t === "seek" && e.uid !== me.uid) {
          const o = e as unknown as typeof ticket;
          if (fits(want, o.want) && fits(o.want, want) && topicFits(topic, o.topic) && (o.via || "text") === via && !blocked().includes(o.uid)) {
            const id = "chat-" + newId();
            write("chat." + id, { id, members: [me.uid, o.uid], pseudos: { [me.uid]: me.pseudo, [o.uid]: o.pseudo }, topic: topic === "Anything" ? o.topic : topic, via, open: true });
            done = true;
            emit({ t: "matched", chatId: id, a: me.uid, b: o.uid });
            onMatch(id);
          }
        }
        if (e.t === "matched" && (e.a === me.uid || e.b === me.uid)) {
          done = true;
          onMatch(e.chatId as string);
        }
      };
      subs.add(h);
      emit({ t: "seek", ...ticket });
      const t = window.setInterval(() => !done && emit({ t: "seek", ...ticket }), 4000);
      return () => {
        window.clearInterval(t);
        subs.delete(h);
        if (!done) emit({ t: "unseek", uid: me.uid });
      };
    },
    watchChat(id, cb) {
      const f = () => cb(read<ChatMeta | null>("chat." + id, null), read<Msg[]>("chatmsg." + id, []));
      const h = (e: { t: string; id?: unknown }) => e.t === "chat" && e.id === id && f();
      subs.add(h);
      f();
      return () => subs.delete(h);
    },
    async sendChat(id, me, text) {
      write("chatmsg." + id, [...read<Msg[]>("chatmsg." + id, []), { id: newId(), uid: me.uid, pseudo: me.pseudo, text: clean(text), at: Date.now() }]);
      emit({ t: "chat", id });
    },
    async endChat(id, me) {
      const m = read<ChatMeta | null>("chat." + id, null);
      if (m) write("chat." + id, { ...m, open: false, endedBy: me.uid });
      emit({ t: "chat", id });
    },
    async report() {
      /* in demo mode reports stay local */
    },
    watchCall(chatId, cb) {
      const f = () => cb(read<Call | null>("call." + chatId, null));
      const h = (e: { t: string; id?: unknown }) => e.t === "call" && e.id === chatId && f();
      subs.add(h);
      f();
      return () => subs.delete(h);
    },
    async ring(chatId, me, offer) {
      const sid = "call-" + newId();
      write("call." + chatId, { sid, from: me.uid, status: "ringing", offer, at: Date.now() });
      emit({ t: "call", id: chatId });
      return sid;
    },
    async answer(chatId, sid, ans) {
      const c = read<Call | null>("call." + chatId, null);
      if (c?.sid === sid) write("call." + chatId, { ...c, answer: ans, status: "live" });
      emit({ t: "call", id: chatId });
    },
    async hangUp(chatId, sid, me) {
      const c = read<Call | null>("call." + chatId, null);
      if (c?.sid === sid) write("call." + chatId, { ...c, status: "ended", endedBy: me.uid });
      emit({ t: "call", id: chatId });
    },
    async sendIce(chatId, sid, me, cand) {
      const k = `ice.${sid}.${me.uid}`;
      write(k, [...read<string[]>(k, []), cand]);
      emit({ t: "ice", id: chatId, sid, from: me.uid });
    },
    watchIce(chatId, sid, from, cb) {
      // Candidates may be sent before we start listening, so keep them and replay what we haven't seen.
      const k = `ice.${sid}.${from}`;
      let seen = 0;
      const f = () => {
        const list = read<string[]>(k, []);
        list.slice(seen).forEach(cb);
        seen = list.length;
      };
      const h = (e: { t: string; [k: string]: unknown }) => e.t === "ice" && e.sid === sid && e.from === from && f();
      subs.add(h);
      f();
      return () => subs.delete(h);
    },
    watchCircle(room, cb) {
      const f = () => cb(Object.values(read<Record<string, CircleMember>>("circle." + room, {})).filter((m) => Date.now() - m.seen < CIRCLE_FRESH && !blocked().includes(m.uid)));
      const h = (e: { t: string; room?: unknown }) => e.t === "circle" && e.room === room && f();
      subs.add(h);
      f();
      const t = window.setInterval(f, 10_000);
      return () => (subs.delete(h), window.clearInterval(t));
    },
    joinCircle(room, me, sess, av) {
      const put = (patch: Partial<CircleMember> | null) => {
        const all = read<Record<string, CircleMember>>("circle." + room, {});
        if (patch) all[me.uid] = Object.assign({ uid: me.uid, pseudo: me.pseudo, sess, muted: false }, all[me.uid], patch, { seen: Date.now() });
        else delete all[me.uid];
        write("circle." + room, all);
        emit({ t: "circle", room });
      };
      put({ sess, muted: false, hand: 0, av: av || "" });
      const t = window.setInterval(() => put({}), 20_000);
      const bye = () => put(null);
      window.addEventListener("pagehide", bye);
      return () => {
        window.clearInterval(t);
        window.removeEventListener("pagehide", bye);
        bye();
      };
    },
    async setCircle(room, me, patch) {
      const all = read<Record<string, CircleMember>>("circle." + room, {});
      if (all[me.uid]) all[me.uid] = { ...all[me.uid], ...patch, seen: Date.now() };
      write("circle." + room, all);
      emit({ t: "circle", room });
    },
    watchPair(_room, pid, cb) {
      const f = () => cb(read<Pair | null>("pair." + pid, null));
      const h = (e: { t: string; pid?: unknown }) => e.t === "pair" && e.pid === pid && f();
      subs.add(h);
      f();
      return () => subs.delete(h);
    },
    async offerPair(_room, pid, a, b, offer) {
      write("pair." + pid, { a, b, offer });
      emit({ t: "pair", pid });
    },
    async answerPair(_room, pid, ans) {
      const p = read<Pair | null>("pair." + pid, null);
      if (p) write("pair." + pid, { ...p, answer: ans });
      emit({ t: "pair", pid });
    },
    async sendPairIce(_room, pid, me, cand) {
      const k = `pice.${pid}.${me.uid}`;
      write(k, [...read<string[]>(k, []), cand]);
      emit({ t: "pice", pid, from: me.uid });
    },
    watchPairIce(_room, pid, from, cb) {
      const k = `pice.${pid}.${from}`;
      let seen = 0;
      const f = () => {
        const list = read<string[]>(k, []);
        list.slice(seen).forEach(cb);
        seen = list.length;
      };
      const h = (e: { t: string; [k: string]: unknown }) => e.t === "pice" && e.pid === pid && e.from === from && f();
      subs.add(h);
      f();
      return () => subs.delete(h);
    },
  };
}

export const live: Live = firebaseEnabled ? firebaseLive() : demoLive();
