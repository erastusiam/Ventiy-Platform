import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { EmotionPicker } from "../components/Emotions";
import { VentCard } from "../components/VentCard";
import { ventReflection } from "../lib/ai";
import { CIRCLES, EMO } from "../lib/constants";
import { useStore } from "../lib/store";

const total = (c: Record<string, number> | undefined) => Object.values(c || {}).reduce((a, b) => a + b, 0);

export default function VentPage() {
  const s = useStore();
  const [circle, setCircle] = useState("All");
  const [emo, setEmo] = useState("All");
  const [sort, setSort] = useState("new");
  const [q, setQ] = useState("");
  const [vc, setVc] = useState(CIRCLES[0]);
  const [ve, setVe] = useState("Overwhelmed");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const list = useMemo(() => {
    let vs = s.vents;
    if (circle !== "All") vs = vs.filter((v) => v.c === circle);
    if (emo !== "All") vs = vs.filter((v) => v.e === emo);
    const ql = q.toLowerCase();
    if (ql) vs = vs.filter((v) => (v.t + " " + v.b + " " + v.pseudo).toLowerCase().includes(ql));
    return [...vs].sort(sort === "hug" ? (a, b) => total(b.counts) - total(a.counts) : (a, b) => b.createdAt - a.createdAt);
  }, [s.vents, circle, emo, q, sort]);
  const support = s.vents.reduce((n, v) => n + total(v.counts) + (v.replyCount || 0), 0);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    const b = body.trim();
    if (!t || !b) return setErr("Add a title and a few words about how you feel.");
    setErr("");
    setBusy(true);
    const r = await ventReflection(t, b, ve, await s.idToken());
    const ok = await s.postVent({ c: vc, e: ve, t: t.slice(0, 90), b: b.slice(0, 1200), i: r.insight, crisis: r.crisis });
    setBusy(false);
    if (ok) {
      setTitle("");
      setBody("");
      setCircle("All");
      await s.addPoints(15, "vent shared");
      feedRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="place place-fireside">
      <Band place="fireside" kicker="The Fireside">
        <h1>Pull up a seat. <span className="hl3">Say what's heavy.</span></h1>
        <p className="lead">Around this fire no one knows your name, only how you feel. Share in a moderated circle, send warmth to someone who gets it, and let the circle hold a little of what you carry.</p>
        <div className="acts">
          <button className="btn hot" type="button" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth" })}>
            Share a vent anonymously
          </button>
        </div>
        <div className="stats">
          <span>
            <b>{s.vents.length}</b> vents shared
          </span>
          <span>
            <b>{support}</b> moments of support
          </span>
          <span>
            <b>100%</b> pseudonymous
          </span>
        </div>
      </Band>
      <main className="wrap">
        <div className="grid2 feedgrid">
          <div className="feedtools">
            <div className="chips">
              {["All", ...CIRCLES].map((c) => (
                <button key={c} className="chip" type="button" aria-pressed={circle === c} onClick={() => setCircle(c)}>
                  {c === "All" ? "All circles" : c}
                </button>
              ))}
            </div>
            <div className="filters">
              <input type="search" placeholder="Search vents by words or pseudonym" aria-label="Search vents" value={q} onChange={(e) => setQ(e.target.value)} />
              <select aria-label="Filter by emotion" value={emo} onChange={(e) => setEmo(e.target.value)}>
                <option value="All">All emotions</option>
                {EMO.map(([e]) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="new">Most recent</option>
                <option value="hug">Most supported</option>
              </select>
            </div>
            <p className="small muted">
              {list.length} {list.length === 1 ? "vent" : "vents"}
              {circle !== "All" ? " in " + circle : ""}
            </p>
            <div className="list" ref={feedRef}>
              {!s.ready ? <div className="card empty">Loading the circles…</div> : list.length ? list.map((v) => <VentCard key={v.id} v={v} />) : <div className="card empty">No vents here yet. Share the first one.</div>}
            </div>
          </div>
          <form className="card" ref={formRef} onSubmit={post} style={{ position: "sticky", top: 130, display: "grid", gap: 12 }}>
            <h2 style={{ fontSize: 24 }}>Share a vent</h2>
            <p className="small muted">
              Posting as <b>{s.profile.pseudo}</b>. <Link to="/sanctuary">Change</Link>
            </p>
            <label className="f">
              Circle
              <select value={vc} onChange={(e) => setVc(e.target.value)}>
                {CIRCLES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <div>
              <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>How does it feel?</p>
              <EmotionPicker value={ve} onChange={setVe} />
            </div>
            <label className="f">
              Title
              <input maxLength={90} placeholder="Say it in a line" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="f">
              What is on your mind?
              <textarea maxLength={1200} placeholder="This is a judgment-free space." value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <p className="small" style={{ color: "var(--orange)", fontWeight: 700 }} aria-live="polite">
              {err}
            </p>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "Adding a reflection…" : "Post anonymously"}
            </button>
            <p className="small muted">Ventiy adds a short AI reflection to your post. Posts that mention self-harm show crisis resources.</p>
          </form>
        </div>
      </main>
    </section>
  );
}
