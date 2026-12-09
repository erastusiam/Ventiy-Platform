import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { VentCard } from "../components/VentCard";
import { pseudoGen } from "../lib/constants";
import { useStore } from "../lib/store";
import { AuthCard } from "../components/AuthCard";

export default function Sanctuary() {
  const s = useStore();
  const mine = s.vents.filter((v) => v.authorId === s.account?.uid);
  const support = Object.values(s.profile.reacted).reduce((n, a) => n + a.length, 0);
  const guest = s.mode === "demo" || !!s.account?.isAnonymous;
  return (
    <section className="place place-sanctuary">
      <Band place="sanctuary" kicker="Your Sanctuary">
        <h1>Your own corner of <span className="hl3">the morning sky.</span></h1>
        <p className="lead">
          {guest ? "You're browsing as an anonymous guest. Create an account to keep your journal, points and vents safe across devices." : `Signed in as ${s.account?.email}. Your email is never shown to the community.`}
        </p>
      </Band>
      <main className="wrap">
        <div className="grid2">
          <div className="card" style={{ display: "grid", gap: 14 }}>
            <h2 style={{ fontSize: 22 }}>Your anonymous identity</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div className="av" style={{ ["--c" as string]: "var(--acc)" }}>
                {s.profile.pseudo[0]}
              </div>
              <div>
                <b style={{ fontSize: 20 }}>{s.profile.pseudo}</b>
                <p className="small muted">Shown on your vents and replies. Your real name never is.</p>
              </div>
            </div>
            <button className="btn quiet" type="button" onClick={() => { const p = pseudoGen(); s.claimName(p).then(() => s.notify("You are now " + p), (e) => s.notify((e as Error).message)); }}>
              Shuffle pseudonym
            </button>
            <div className="stats3">
              <div className="stat">
                <span className="small muted">Points</span>
                <b>{s.profile.points}</b>
              </div>
              <div className="stat">
                <span className="small muted">Vents</span>
                <b>{mine.length}</b>
              </div>
              <div className="stat">
                <span className="small muted">Support sent</span>
                <b>{support}</b>
              </div>
            </div>
            {!guest && (
              <button className="btn ghost sm" type="button" onClick={() => s.signOut()}>
                Sign out
              </button>
            )}
          </div>
          {guest && s.mode === "firebase" ? (
            <AuthCard />
          ) : (
            <div className="card" style={{ display: "grid", gap: 12 }}>
              <h2 style={{ fontSize: 22 }}>How your privacy works</h2>
              <ul className="muted" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8 }}>
                <li><b>Zero public identity:</b> vents and replies only carry your pseudonym.</li>
                <li><b>Private journal:</b> journal entries and mood check-ins are visible only to you.</li>
                <li><b>Released thoughts are never stored:</b> they exist only on your screen until you let go.</li>
                <li><b>Moderated:</b> the Ventiy team can remove posts that break community guidelines.</li>
              </ul>
              {s.mode === "demo" && <p className="small muted">Demo mode: your data is kept in this browser only.</p>}
            </div>
          )}
        </div>
        <div className="sec card" style={{ display: "grid", gap: 12 }}>
          <h2 style={{ fontSize: 22 }}>Your vents</h2>
          <div className="list">
            {mine.length ? mine.map((v) => <VentCard key={v.id} v={v} />) : <p className="muted">You haven't shared a vent yet. <Link to="/vent">Visit the circles</Link>.</p>}
          </div>
        </div>
      </main>
    </section>
  );
}
