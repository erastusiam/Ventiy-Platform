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
export interface ChatMeta { id: string; members: string[]; pseudos: Record<string, string>; topic: string; open: boolean; endedBy?: string }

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
  enterRoom(room: string, me: Me): () => void;
  watchRoom(room: string, cb: (m: Msg[]) => void): () => void;
  sendRoom(room: string, me: Me, text: string): Promise<void>;
  findMatch(me: Me, topic: string, want: Want, onMatch: (chatId: string) => void): () => void;
  watchChat(id: string, cb: (meta: ChatMeta | null, m: Msg[]) => void): () => void;
  sendChat(id: string, me: Me, text: string): Promise<void>;
  endChat(id: string, me: Me): Promise<void>;
  report(where: string, msg: Msg, me: Me, reason: string): Promise<void>;
}

/* ---------------- Firebase: real time for everyone ---------------- */
function firebaseLive(): Live {
  const d = db!;
  return {
    watchPresence(cb) {
      const q = query(collection(d, "presence"), where("seen", ">", Timestamp.fromMillis(Date.now() - FRESH)));
      return onSnapshot(q, (snap) => cb(snap.docs.map((x) => ({ uid: x.id, pseudo: x.data().pseudo, room: x.data().room })).filter((p) => !blocked().includes(p.uid))));
    },
    enterRoom(room, me) {
      const ref = doc(d, "presence", me.uid);
      const beat = () => setDoc(ref, { room, pseudo: me.pseudo, seen: serverTimestamp() }).catch(() => {});
      beat();
      const t = window.setInterval(beat, 40_000);
      return () => {
        window.clearInterval(t);
        deleteDoc(ref).catch(() => {});
      };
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
    findMatch(me, topic, want, onMatch) {
      const mine = doc(d, "queue", me.uid);
      let done = false;
      const finish = (id: string) => {
        if (done) return;
        done = true;
        onMatch(id);
      };
      setDoc(mine, { uid: me.uid, pseudo: me.pseudo, topic, want, status: "waiting", at: serverTimestamp() });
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
          .map((x) => x.data() as { uid: string; pseudo: string; topic: string; want: Want; at?: Timestamp })
          .filter((c) => c.uid !== me.uid && !block.includes(c.uid) && fits(want, c.want) && fits(c.want, want) && topicFits(topic, c.topic))
          .filter((c) => Date.now() - ms(c.at) < 10 * 60_000);
        for (const c of cands) {
          const chatRef = doc(collection(d, "chats"));
          try {
            await runTransaction(d, async (tx) => {
              const theirs = doc(d, "queue", c.uid);
              const [a, b] = [await tx.get(mine), await tx.get(theirs)];
              if (a.data()?.status !== "waiting" || b.data()?.status !== "waiting") throw new Error("taken");
              tx.set(chatRef, {
                members: [me.uid, c.uid],
                pseudos: { [me.uid]: me.pseudo, [c.uid]: c.pseudo },
                topic: topic === "Anything" ? c.topic : topic,
                open: true,
                at: serverTimestamp(),
              });
              tx.update(theirs, { status: "matched", chatId: chatRef.id });
              tx.update(mine, { status: "matched", chatId: chatRef.id });
            });
            finish(chatRef.id);
            return;
          } catch {
            /* someone else got them first; try the next */
          }
        }
      };
      tryMatch();
      const t = window.setInterval(tryMatch, 5000);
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
        meta = v ? { id, members: v.members, pseudos: v.pseudos, topic: v.topic, open: v.open, endedBy: v.endedBy } : null;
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
};

function demoLive(): Live {
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ventiy-live") : null;
  const subs = new Set<(e: { t: string; [k: string]: unknown }) => void>();
  const people = new Map<string, Person & { seen: number }>();
  bc?.addEventListener("message", (e) => subs.forEach((f) => f(e.data)));
  // Another tab's localStorage write can land after its broadcast, so also re-read when storage changes.
  window.addEventListener("storage", (e) => {
    const k = e.key || "";
    const m = k.match(/^ventiy\.live\.(room|chat|chatmsg)\.(.+)$/);
    if (!m) return;
    const ev = m[1] === "room" ? { t: "room", room: m[2] } : { t: "chat", id: m[2] };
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
  subs.add((e) => {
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
    enterRoom(room, me) {
      const beat = () => emit({ t: "here", uid: me.uid, pseudo: me.pseudo, room });
      const onPing = (e: { t: string }) => e.t === "ping" && beat();
      subs.add(onPing);
      beat();
      const t = window.setInterval(beat, 20_000);
      return () => {
        window.clearInterval(t);
        subs.delete(onPing);
        emit({ t: "gone", uid: me.uid });
      };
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
    findMatch(me, topic, want, onMatch) {
      let done = false;
      const ticket = { uid: me.uid, pseudo: me.pseudo, topic, want };
      const h = (e: { t: string; [k: string]: unknown }) => {
        if (done) return;
        if (e.t === "seek" && e.uid !== me.uid) {
          const o = e as unknown as typeof ticket;
          if (fits(want, o.want) && fits(o.want, want) && topicFits(topic, o.topic) && !blocked().includes(o.uid)) {
            const id = "chat-" + newId();
            write("chat." + id, { id, members: [me.uid, o.uid], pseudos: { [me.uid]: me.pseudo, [o.uid]: o.pseudo }, topic: topic === "Anything" ? o.topic : topic, open: true });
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
  };
}

export const live: Live = firebaseEnabled ? firebaseLive() : demoLive();
