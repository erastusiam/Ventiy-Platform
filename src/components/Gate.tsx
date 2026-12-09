/* Ventiy asks everyone to sign in (email or Google) so the team can keep the community safe,
   then to choose the name the community sees. Real identities stay private with Ventiy. */
import { useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { pseudoGen } from "../lib/constants";
import { useStore } from "../lib/store";
import { AuthCard } from "./AuthCard";
import { Band } from "./Band";

const OPEN = ["/", "/privacy", "/terms"]; // pages anyone can see without signing in

export function Gate({ children }: { children: ReactNode }) {
  const s = useStore();
  const loc = useLocation();
  if (s.mode === "demo" || OPEN.includes(loc.pathname)) return <>{children}</>;
  if (!s.authReady)
    return (
      <section className="place place-gathering gate">
        <main className="wrap gate-wait">
          <span className="gate-dot" /> Opening Ventiy…
        </main>
      </section>
    );
  if (!s.account) return <Join />;
  if (!s.profile.named) return <ChooseName />;
  return <>{children}</>;
}

function Join() {
  return (
    <section className="place place-gathering gate">
      <Band place="gathering" kicker="Welcome to Ventiy">
        <h1>Come in. You'll be known only by the name you choose.</h1>
        <p className="lead">Sign in once with your email or Google. Your real identity stays private with the Ventiy team and helps us keep this space safe. Everyone else only ever sees your Ventiy name.</p>
      </Band>
      <main className="wrap gate-main">
        <AuthCard />
        <ol className="gate-steps">
          <li>
            <b>Sign in</b> with email or Google. Never shown to anyone.
          </li>
          <li>
            <b>Choose your Ventiy name</b>, like "Quiet Acacia". That's who you are here.
          </li>
          <li>
            <b>Vent, join rooms, link up.</b> If someone breaks the rules, our team can act, so it stays safe for everyone.
          </li>
        </ol>
      </main>
    </section>
  );
}

/** Words from the person's email or Google name, so we can warn if their Ventiy name gives them away. */
function realWords(email: string | null | undefined) {
  const local = (email || "").split("@")[0].toLowerCase();
  return local.split(/[^a-z]+/).filter((w) => w.length >= 3);
}

function ChooseName() {
  const s = useStore();
  const ideas = useMemo(() => Array.from(new Set(Array.from({ length: 10 }, pseudoGen))).slice(0, 6), []);
  const [name, setName] = useState(s.profile.pseudo && !ideas.includes(s.profile.pseudo) ? s.profile.pseudo : ideas[0]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const words = realWords(s.account?.email);

  const check = (n: string) => {
    const t = n.trim().replace(/\s+/g, " ");
    if (t.length < 3 || t.length > 24) return "Use 3 to 24 letters.";
    if (!/^[A-Za-z][A-Za-z ]*[A-Za-z]$/.test(t)) return "Use letters and spaces only, so no numbers or contact details slip in.";
    const low = t.toLowerCase();
    if (words.some((w) => low.includes(w))) return "That looks like part of your real name or email. Pick something that keeps you anonymous.";
    return "";
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = name.trim().replace(/\s+/g, " ");
    const bad = check(t);
    if (bad) return setErr(bad);
    setBusy(true);
    setErr("");
    try {
      await s.claimName(t);
      s.notify(`Welcome, ${t}.`);
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  };

  return (
    <section className="place place-gathering gate">
      <Band place="gathering" kicker="One last step">
        <h1>What should we call you here?</h1>
        <p className="lead">This is the only name anyone in Ventiy will see. Pick one that doesn't reveal who you are. You can change it later in your Sanctuary.</p>
      </Band>
      <main className="wrap gate-main">
        <form className="gate-name" onSubmit={save}>
          <label htmlFor="vname">Your Ventiy name</label>
          <input id="vname" value={name} maxLength={24} autoComplete="off" onChange={(e) => (setName(e.target.value), setErr(""))} />
          <div className="gate-ideas" aria-label="Suggestions">
            {ideas.map((i) => (
              <button key={i} type="button" className="chip" aria-pressed={name === i} onClick={() => (setName(i), setErr(""))}>
                {i}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => setName(pseudoGen())}>
              ↻ More ideas
            </button>
          </div>
          {err && (
            <p className="gate-err" role="alert">
              {err}
            </p>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Saving…" : `Enter as ${name.trim() || "…"}`}
          </button>
          <button type="button" className="btn quiet" onClick={() => s.signOut()}>
            Sign out
          </button>
        </form>
      </main>
    </section>
  );
}
