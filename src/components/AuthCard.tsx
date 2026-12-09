import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../lib/store";

export function AuthCard() {
  const s = useStore();
  const [tab, setTab] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>, done: string) => {
    setErr("");
    setBusy(true);
    try {
      await fn();
      s.notify(done);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || pw.length < 6) return setErr("Enter your email and a password of at least 6 characters.");
    run(() => (tab === "up" ? s.signUp(email, pw) : s.signIn(email, pw)), tab === "up" ? "Account created. Now choose your Ventiy name." : "Welcome back");
  };
  return (
    <form className="card auth" onSubmit={submit} style={{ display: "grid", gap: 14 }}>
      <div className="tabs2">
        <button type="button" aria-pressed={tab === "up"} onClick={() => setTab("up")}>
          Create account
        </button>
        <button type="button" aria-pressed={tab === "in"} onClick={() => setTab("in")}>
          Sign in
        </button>
      </div>
      <p className="small muted">{tab === "up" ? "Your email stays private with Ventiy. Next you'll choose the name the community sees." : "Welcome back. Sign in with the email or Google account you used before."}</p>
      <button className="btn quiet" type="button" disabled={busy} onClick={() => run(s.google, "Signed in with Google")}>
        Continue with Google
      </button>
      <div className="or">or with email</div>
      <label className="f">
        Email address
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
      </label>
      <label className="f">
        Password
        <input type="password" autoComplete={tab === "up" ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} />
      </label>
      {err && (
        <p className="small" style={{ color: "var(--orange)", fontWeight: 700 }} role="alert">
          {err}
        </p>
      )}
      <button className="btn" type="submit" disabled={busy}>
        {tab === "up" ? "Create my account" : "Sign in"}
      </button>
      <p className="small" style={{ opacity: 0.75, margin: 0 }}>
        By continuing you agree to our <Link to="/terms">terms</Link> and <Link to="/privacy">privacy policy</Link>.
      </p>
      {tab === "in" && (
        <button className="btn quiet sm" type="button" disabled={busy || !email.includes("@")} onClick={() => run(() => s.resetPassword(email), "Password reset email sent")}>
          Forgot password?
        </button>
      )}
    </form>
  );
}

