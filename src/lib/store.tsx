import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db, firebaseEnabled } from "./firebase";
import { PALS, pseudoGen } from "./constants";
import { SAMPLE_VENTS } from "./samples";
import type { Booking, JournalEntry, Profile, Reply, Vent } from "./types";
import { uid as newId } from "./util";

export interface Account {
  uid: string;
  isAnonymous: boolean;
  email: string | null;
}

interface Store {
  mode: "firebase" | "demo";
  ready: boolean;
  /** True once we know whether someone is signed in and their profile has loaded. */
  authReady: boolean;
  account: Account | null;
  isAdmin: boolean;
  profile: Profile;
  vents: Vent[];
  journal: JournalEntry[];
  bookings: Booking[];
  toast: string;
  notify: (msg: string) => void;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  addPoints: (n: number, why: string) => Promise<void>;
  postVent: (v: Pick<Vent, "c" | "e" | "t" | "b" | "i" | "crisis">) => Promise<boolean>;
  deleteVent: (id: string) => Promise<void>;
  react: (ventId: string, kind: string) => Promise<void>;
  watchReplies: (ventId: string, cb: (r: Reply[]) => void) => () => void;
  addReply: (ventId: string, text: string) => Promise<void>;
  addEntry: (e: Omit<JournalEntry, "id" | "createdAt">) => Promise<boolean>;
  deleteEntry: (id: string) => Promise<void>;
  addBooking: (b: Pick<Booking, "title" | "when" | "note">) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  google: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Claims a Ventiy name so no one else can use it, and saves it as this person's pseudonym. */
  claimName: (name: string) => Promise<void>;
  idToken: () => Promise<string | null>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside DataProvider");
  return s;
};

const blankProfile = (): Profile => ({ pseudo: pseudoGen(), points: 0, theme: "ventiy", auras: [], breaths: 0, reacted: {} });
const LS = "ventiy.demo.v1";
const zero = () => ({ hug: 0, alone: 0, heal: 0, listen: 0 });

interface DemoState {
  profile: Profile;
  vents: Vent[];
  replies: Record<string, Reply[]>;
  journal: JournalEntry[];
  bookings: Booking[];
}
const loadDemo = (): DemoState => {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || "null");
    if (d) return d;
  } catch {
    /* ignore */
  }
  return { profile: blankProfile(), vents: [], replies: {}, journal: [], bookings: [] };
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const notify = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 2800);
  }, []);
  const value = firebaseEnabled ? useFirebaseStore(notify) : useDemoStore(notify);
  const store = useMemo(() => ({ ...value, toast, notify }), [value, toast, notify]);

  // Apply the chosen palette to the whole app.
  useEffect(() => {
    const p = PALS.find((x) => x.k === store.profile.theme && store.profile.points >= x.need) || PALS[0];
    const r = document.documentElement.style;
    r.setProperty("--acc", p.a[0]);
    r.setProperty("--acc2", p.a[1]);
    r.setProperty("--acc3", p.a[2]);
  }, [store.profile.theme, store.profile.points]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

type Base = Omit<Store, "toast" | "notify">;

const pointsToast = (before: number, after: number, n: number, why: string) => {
  const was = PALS.filter((p) => before >= p.need).length;
  const now = PALS.filter((p) => after >= p.need).length;
  return now > was ? `New palette unlocked! +${n} points` : `+${n} colour points · ${why}`;
};

/* ---------------- demo mode: everything stays in this browser ---------------- */
function useDemoStore(notify: (m: string) => void): Base {
  const [s, setS] = useState<DemoState>(loadDemo);
  const listeners = useRef<Record<string, ((r: Reply[]) => void)[]>>({});
  const ref = useRef(s);
  const save = useCallback((next: DemoState) => {
    ref.current = next; // keep reads in the same tick consistent with this write
    setS(next);
    try {
      localStorage.setItem(LS, JSON.stringify(next));
    } catch {
      /* storage full or blocked */
    }
    for (const [id, cbs] of Object.entries(listeners.current)) cbs.forEach((cb) => cb(next.replies[id] || []));
  }, []);
  const me = "demo-user";

  return useMemo<Base>(() => {
    const cur = () => ref.current;
    const updateProfile = async (patch: Partial<Profile>) => save({ ...cur(), profile: { ...cur().profile, ...patch } });
    return {
      mode: "demo",
      ready: true,
      authReady: true,
      account: { uid: me, isAnonymous: true, email: null },
      isAdmin: false,
      profile: s.profile,
      vents: [...s.vents, ...SAMPLE_VENTS].sort((a, b) => b.createdAt - a.createdAt),
      journal: s.journal,
      bookings: s.bookings,
      updateProfile,
      addPoints: async (n, why) => {
        const before = cur().profile.points;
        await updateProfile({ points: before + n });
        notify(pointsToast(before, before + n, n, why));
      },
      postVent: async (v) => {
        save({ ...cur(), vents: [{ ...v, id: newId(), authorId: me, pseudo: cur().profile.pseudo, createdAt: Date.now(), counts: zero(), replyCount: 0 }, ...cur().vents] });
        return true;
      },
      deleteVent: async (id) => save({ ...cur(), vents: cur().vents.filter((v) => v.id !== id) }),
      react: async (ventId, kind) => {
        const c = cur();
        const mine = new Set(c.profile.reacted[ventId] || []);
        const adding = !mine.has(kind);
        adding ? mine.add(kind) : mine.delete(kind);
        const reacted = { ...c.profile.reacted, [ventId]: [...mine] };
        const vents = c.vents.map((v) => (v.id === ventId ? { ...v, counts: { ...v.counts, [kind]: Math.max(0, (v.counts as Record<string, number>)[kind] + (adding ? 1 : -1)) } } : v));
        // Example posts aren't stored, so their counts only live in this session's profile.
        save({ ...c, vents, profile: { ...c.profile, reacted, points: c.profile.points + (adding ? 2 : 0) } });
      },
      watchReplies: (ventId, cb) => {
        (listeners.current[ventId] ||= []).push(cb);
        cb(cur().replies[ventId] || []);
        return () => {
          listeners.current[ventId] = (listeners.current[ventId] || []).filter((x) => x !== cb);
        };
      },
      addReply: async (ventId, text) => {
        const c = cur();
        const r: Reply = { id: newId(), authorId: me, pseudo: c.profile.pseudo, text, createdAt: Date.now() };
        save({ ...c, replies: { ...c.replies, [ventId]: [...(c.replies[ventId] || []), r] }, vents: c.vents.map((v) => (v.id === ventId ? { ...v, replyCount: v.replyCount + 1 } : v)), profile: { ...c.profile, points: c.profile.points + 2 } });
      },
      addEntry: async (e) => {
        save({ ...cur(), journal: [...cur().journal, { ...e, id: newId(), createdAt: Date.now() }] });
        return true;
      },
      deleteEntry: async (id) => save({ ...cur(), journal: cur().journal.filter((j) => j.id !== id) }),
      addBooking: async (b) => {
        save({ ...cur(), bookings: [...cur().bookings, { ...b, id: newId(), uid: me, pseudo: cur().profile.pseudo, createdAt: Date.now(), status: "requested" }] });
        return true;
      },
      signIn: async () => notify("Accounts are switched off in demo mode"),
      signUp: async () => notify("Accounts are switched off in demo mode"),
      google: async () => notify("Accounts are switched off in demo mode"),
      resetPassword: async () => notify("Accounts are switched off in demo mode"),
      signOut: async () => notify("Accounts are switched off in demo mode"),
      claimName: async (name) => save({ ...cur(), profile: { ...cur().profile, pseudo: name.trim(), named: true } }),
      idToken: async () => null,
    };
  }, [s, save, notify]);
}

/* ---------------- Firebase mode: shared community, private journal ---------------- */
function useFirebaseStore(notify: (m: string) => void): Base {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setAdmin] = useState(false);
  const [profile, setProfile] = useState<Profile>(blankProfile);
  const [vents, setVents] = useState<Vent[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [ready, setReady] = useState(false);
  const [authKnown, setAuthKnown] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [rev, setRev] = useState(0); // bumps when a guest links an account (the User object mutates in place)
  const pRef = useRef(profile);
  pRef.current = profile;

  // Coming back from a full-page Google sign-in: say why if it failed.
  useEffect(() => {
    getRedirectResult(auth!).catch((e) => {
      console.error("Google sign-in failed", e);
      const code = (e as { code?: string })?.code || "";
      notify(
        code === "auth/unauthorized-domain"
          ? "This web address isn't allowed to sign in yet (Firebase → Authentication → Settings → Authorized domains)."
          : code === "auth/operation-not-allowed"
            ? "Google sign-in isn't switched on yet (Firebase → Authentication → Sign-in method)."
            : `Google sign-in didn't finish (${code || (e as Error)?.message || "unknown error"}). Please try again.`,
      );
    });
  }, [notify]);

  useEffect(
    () =>
      onAuthStateChanged(auth!, async (u) => {
        if (!u) {
          // Ventiy needs a real account (email or Google). The community only ever sees the chosen name.
          setUser(null);
          setProfile(blankProfile());
          setProfileReady(false);
          setAuthKnown(true);
          return;
        }
        setUser(u);
        setAuthKnown(true);
        const t = await u.getIdTokenResult().catch(() => null);
        setAdmin(t?.claims.admin === true);
      }),
    [notify],
  );

  useEffect(() => {
    const q = query(collection(db!, "vents"), orderBy("createdAt", "desc"), limit(150));
    return onSnapshot(
      q,
      (snap) => {
        setVents(snap.docs.map((d) => ({ ...(d.data() as Omit<Vent, "id">), id: d.id })));
        setReady(true);
      },
      () => setReady(true),
    );
  }, []);

  useEffect(() => {
    if (!user) return;
    const uref = doc(db!, "users", user.uid);
    const offP = onSnapshot(uref, (snap) => {
      if (snap.exists()) {
        setProfile({ ...blankProfile(), ...(snap.data() as Profile) });
        setProfileReady(true);
      } else if (!snap.metadata.fromCache) setDoc(uref, { ...blankProfile(), named: false });
    });
    const offJ = onSnapshot(query(collection(db!, "users", user.uid, "journal"), orderBy("createdAt", "desc")), (snap) =>
      setJournal(snap.docs.map((d) => ({ ...(d.data() as Omit<JournalEntry, "id">), id: d.id }))),
    );
    const offB = onSnapshot(query(collection(db!, "bookings"), where("uid", "==", user.uid)), (snap) =>
      setBookings(snap.docs.map((d) => ({ ...(d.data() as Omit<Booking, "id">), id: d.id })).sort((a, b) => b.createdAt - a.createdAt)),
    );
    return () => {
      offP();
      offJ();
      offB();
    };
  }, [user]);

  return useMemo<Base>(() => {
    const uidOf = () => user?.uid || "";
    const fail = (e: unknown) => {
      notify("Couldn't save: " + ((e as Error)?.message || "try again"));
      return false;
    };
    const updateProfile = async (patch: Partial<Profile>) => {
      if (!user) return;
      await setDoc(doc(db!, "users", user.uid), patch, { merge: true }).catch(fail);
    };
    const authErr = (e: unknown) => {
      const code = (e as { code?: string })?.code || "";
      const map: Record<string, string> = {
        "auth/invalid-credential": "That email and password don't match.",
        "auth/email-already-in-use": "That email already has an account. Sign in instead.",
        "auth/weak-password": "Use at least 6 characters for your password.",
        "auth/invalid-email": "Check the email address.",
        "auth/popup-closed-by-user": "Google sign-in was closed.",
        "auth/cancelled-popup-request": "Google sign-in was closed.",
        "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
        "auth/user-not-found": "No account with that email yet. Create one instead.",
        "auth/wrong-password": "That email and password don't match.",
        "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
        "auth/network-request-failed": "No connection. Check your internet and try again.",
        // Setup problems: shown so the Ventiy team can fix the Firebase project quickly.
        "auth/operation-not-allowed": "This sign-in method isn't switched on yet (Firebase → Authentication → Sign-in method).",
        "auth/configuration-not-found": "Sign-in isn't set up yet (Firebase → Authentication → Get started).",
        "auth/user-cancelled": "Google sign-in was closed.",
        "auth/account-exists-with-different-credential": "That email already has a Ventiy password. Sign in with email and password instead.",
        "auth/unauthorized-domain": "This web address isn't allowed to sign in yet (Firebase → Authentication → Settings → Authorized domains).",
        "auth/invalid-api-key": "The Firebase API key in Vercel is wrong. Check VITE_FIREBASE_API_KEY.",
        "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "The Firebase API key in Vercel is wrong. Check VITE_FIREBASE_API_KEY.",
      };
      if (!map[code]) console.error("Sign-in failed", e);
      const detail = code || (e as Error)?.message || "unknown error";
      throw new Error(map[code] || `Something went wrong (${detail}). Please try again.`);
    };
    return {
      mode: "firebase",
      ready,
      authReady: authKnown && (!user || profileReady),
      account: user ? { uid: user.uid, isAnonymous: user.isAnonymous, email: user.email } : null,
      isAdmin,
      profile,
      vents,
      journal,
      bookings,
      updateProfile,
      addPoints: async (n, why) => {
        const before = pRef.current.points;
        await updateProfile({ points: increment(n) as unknown as number });
        notify(pointsToast(before, before + n, n, why));
      },
      postVent: async (v) => {
        if (!user) return fail(new Error("still connecting"));
        return addDoc(collection(db!, "vents"), { ...v, authorId: user.uid, pseudo: pRef.current.pseudo, createdAt: Date.now(), counts: zero(), replyCount: 0 })
          .then(() => true)
          .catch(fail);
      },
      deleteVent: async (id) => {
        await deleteDoc(doc(db!, "vents", id)).then(() => notify("Vent removed")).catch(fail);
      },
      react: async (ventId, kind) => {
        if (!user) return;
        const mine = new Set(pRef.current.reacted[ventId] || []);
        const adding = !mine.has(kind);
        adding ? mine.add(kind) : mine.delete(kind);
        const b = writeBatch(db!);
        b.update(doc(db!, "vents", ventId), { [`counts.${kind}`]: increment(adding ? 1 : -1) });
        b.set(doc(db!, "users", uidOf()), { reacted: { [ventId]: mine.size ? [...mine] : deleteField() }, points: increment(adding ? 2 : 0) }, { merge: true });
        await b.commit().catch(fail);
      },
      watchReplies: (ventId, cb) =>
        onSnapshot(query(collection(db!, "vents", ventId, "replies"), orderBy("createdAt", "asc"), limit(200)), (snap) =>
          cb(snap.docs.map((d) => ({ ...(d.data() as Omit<Reply, "id">), id: d.id }))),
        ),
      addReply: async (ventId, text) => {
        if (!user) return;
        const b = writeBatch(db!);
        b.set(doc(collection(db!, "vents", ventId, "replies")), { authorId: user.uid, pseudo: pRef.current.pseudo, text, createdAt: Date.now() });
        b.update(doc(db!, "vents", ventId), { replyCount: increment(1) });
        b.set(doc(db!, "users", user.uid), { points: increment(2) }, { merge: true });
        await b.commit().catch(fail);
      },
      addEntry: async (e) => {
        if (!user) return fail(new Error("still connecting"));
        return addDoc(collection(db!, "users", user.uid, "journal"), { ...e, createdAt: Date.now() })
          .then(() => true)
          .catch(fail);
      },
      deleteEntry: async (id) => {
        await deleteDoc(doc(db!, "users", uidOf(), "journal", id)).catch(fail);
      },
      addBooking: async (b) => {
        if (!user) return fail(new Error("still connecting"));
        return addDoc(collection(db!, "bookings"), { ...b, uid: user.uid, pseudo: pRef.current.pseudo, createdAt: Date.now(), status: "requested" })
          .then(() => true)
          .catch(fail);
      },
      // Signing up from a guest session links the account, so posts, journal and points carry over.
      signUp: async (email, password) => {
        const cur = auth!.currentUser;
        try {
          if (cur?.isAnonymous) await linkWithCredential(cur, EmailAuthProvider.credential(email, password));
          else await createUserWithEmailAndPassword(auth!, email, password);
          setRev((r) => r + 1);
        } catch (e) {
          authErr(e);
        }
      },
      signIn: async (email, password) => {
        try {
          await signInWithEmailAndPassword(auth!, email, password);
        } catch (e) {
          authErr(e);
        }
      },
      // Google opens in a pop-up. If the browser can't do pop-ups (in-app browsers, strict privacy
      // settings), we fall back to a full-page Google sign-in that returns to Ventiy.
      google: async () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try {
          await signInWithPopup(auth!, provider);
        } catch (e) {
          const code = (e as { code?: string })?.code || "";
          if (["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(code)) authErr(e);
          if (!code || ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported", "auth/internal-error"].includes(code)) {
            console.warn("Google pop-up failed, switching to full-page sign-in", e);
            await signInWithRedirect(auth!, provider).catch(authErr);
            return;
          }
          authErr(e);
        }
      },
      resetPassword: async (email) => {
        await sendPasswordResetEmail(auth!, email).catch(authErr);
      },
      signOut: async () => {
        await fbSignOut(auth!);
      },
      claimName: async (name) => {
        if (!user) throw new Error("Sign in first.");
        const key = name.trim().toLowerCase().replace(/\s+/g, "-");
        const old = pRef.current.named ? pRef.current.pseudo.trim().toLowerCase().replace(/\s+/g, "-") : "";
        await runTransaction(db!, async (tx) => {
          const ref = doc(db!, "names", key);
          const got = await tx.get(ref);
          if (got.exists() && got.data().uid !== user.uid) throw new Error("That name is taken. Try another.");
          if (old && old !== key) tx.delete(doc(db!, "names", old));
          if (!got.exists()) tx.set(ref, { uid: user.uid });
          tx.set(doc(db!, "users", user.uid), { pseudo: name.trim(), named: true, email: user.email || null }, { merge: true });
        }).catch((e) => {
          throw new Error((e as Error).message?.startsWith("That name") ? (e as Error).message : "Couldn't save your name. Please try again.");
        });
      },
      idToken: async () => (user ? user.getIdToken() : null),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAdmin, profile, vents, journal, bookings, ready, notify, rev, authKnown, profileReady]);
}
