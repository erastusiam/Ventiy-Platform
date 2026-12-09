import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { VentCard } from "../components/VentCard";
import { ventReflection } from "../lib/ai";
import { StartCircle } from "../components/StartCircle";
import { allCircles, TOP, useCircles } from "../lib/circles";
import { EC, EMO } from "../lib/constants";
import { useStore } from "../lib/store";

const SEAT = ["#f9a505", "#7b5ea7", "#4b5d79", "#e64424", "#d9822b", "#01878a", "#6b7f99", "#2fa36b", "#2d5b9a"];

const total = (c: Record<string, number> | undefined) => Object.values(c || {}).reduce((a, b) => a + b, 0);

export default function VentPage() {
  const s = useStore();
  const [circle, setCircle] = useState("All");
  const [emo, setEmo] = useState("All");
  const [sort, setSort] = useState("new");
  const [q, setQ] = useState("");
  const [vc, setVc] = useState("Stress and anxiety");
  const [allSeats, setAllSeats] = useState(false);
  const [ve, setVe] = useState("Overwhelmed");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [making, setMaking] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const { circles: made } = useCircles();

  // Every circle, the busiest first. A circle's colour and maker come with it when someone made it.
  const seats = useMemo(() => {
    const n: Record<string, number> = {};
    for (const v of s.vents) n[v.c] = (n[v.c] || 0) + 1;
    const circles = allCircles(made).map((m) => ({ name: m.name, c: m.c, by: m.starter ? "" : m.byPseudo, at: m.at, starter: m.starter }));
    // Older vents may sit in circles that no longer exist; keep them findable.
    const known = new Set(circles.map((x) => x.name));
    const older = Object.keys(n)
      .filter((name) => !known.has(name))
      .map((name, i) => ({ name, c: SEAT[(i + 1) % SEAT.length], by: "", at: 0, starter: true }));
    const all = [...circles, ...older].map((x) => ({ ...x, n: n[x.name] || 0 }));
    all.sort((a, b) => b.n - a.n || Number(a.starter) - Number(b.starter) || b.at - a.at);
    const top = all.filter((x) => x.n > 0).slice(0, 3).map((x) => x.name);
    return all.map((x) => ({ ...x, hot: top.indexOf(x.name) }));
  }, [s.vents, made]);
  const shownSeats = allSeats ? seats : seats.slice(0, TOP);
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
      setOpen(false);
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
          <button className="btn hot" type="button" onClick={() => (setOpen(true), formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }))}>
            Share a vent anonymously
          </button>
          <button className="btn ghost" type="button" onClick={() => setMaking(true)}>
            + Start a circle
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
      <main className="wrap fs-main">
        {/* the seats around the fire: one per circle, the busiest first */}
        <nav className="fs-seats" aria-label="Circles">
          <button type="button" className="fs-seat" aria-pressed={circle === "All"} onClick={() => setCircle("All")} style={{ ["--c" as string]: SEAT[0] }}>
            <i>✦</i>
            <span>Every circle</span>
            <small>{s.vents.length}</small>
          </button>
          {shownSeats.map((x, i) => (
            <button
              key={x.name}
              type="button"
              className={"fs-seat" + (x.hot >= 0 ? " hot" : "") + (x.by ? " made" : "")}
              aria-pressed={circle === x.name}
              onClick={() => setCircle(x.name)}
              title={x.by ? `Started by ${x.by}` : undefined}
              style={{ ["--c" as string]: x.c, animationDelay: `${(i + 1) * 60}ms` }}
            >
              {x.hot >= 0 && <em className="fs-hot">{x.hot === 0 ? "Most active" : "Popular"}</em>}
              <i>{x.name[0].toUpperCase()}</i>
              <span>{x.name}</span>
              <small>{x.n}</small>
            </button>
          ))}
          {seats.length > TOP && (
            <button type="button" className="fs-seat fs-more" onClick={() => setAllSeats(!allSeats)} style={{ ["--c" as string]: "#7b5ea7" }}>
              <i>{allSeats ? "−" : "+" + (seats.length - TOP)}</i>
              <span>{allSeats ? "Show fewer" : "More circles"}</span>
            </button>
          )}
          <button type="button" className="fs-seat fs-new" onClick={() => setMaking(true)} style={{ ["--c" as string]: "#f9a505" }}>
            <i>+</i>
            <span>Start a circle</span>
          </button>
        </nav>
        <StartCircle
          open={making}
          onClose={() => setMaking(false)}
          onMade={(m) => {
            setMaking(false);
            setCircle(m.name);
            setVc(m.name);
            s.notify(`"${m.name}" is lit. It has a live room in Talk live too.`);
          }}
        />

        {/* the composer: a glowing line you speak into, which opens up when you start */}
        <form className={"fs-compose" + (open ? " open" : "")} ref={formRef} onSubmit={post} style={{ ["--c" as string]: EC[ve] }}>
          {!open ? (
            <button type="button" className="fs-speak" onClick={() => setOpen(true)}>
              <span className="fs-flame" aria-hidden="true" />
              <span>What's on your heart, {s.profile.pseudo}?</span>
              <b>Speak into the fire</b>
            </button>
          ) : (
            <>
              <div className="fs-orbs" role="radiogroup" aria-label="How does it feel?">
                {EMO.map(([e, c]) => (
                  <button key={e} type="button" role="radio" aria-checked={ve === e} className="fs-orb" style={{ ["--c" as string]: c }} onClick={() => setVe(e)}>
                    <i />
                    <span>{e}</span>
                  </button>
                ))}
              </div>
              <input className="fs-title" maxLength={90} placeholder="Say it in a line…" aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
              <textarea className="fs-body" maxLength={1200} placeholder="Let the rest of it out. No one here knows your name." aria-label="What is on your mind?" value={body} onChange={(e) => setBody(e.target.value)} />
              <div className="fs-row">
                <label className="fs-circle">
                  into
                  <select value={vc} onChange={(e) => setVc(e.target.value)} aria-label="Circle">
                    {seats.map((x) => (
                      <option key={x.name}>{x.name}</option>
                    ))}
                  </select>
                </label>
                <span className="fs-as">
                  as <b>{s.profile.pseudo}</b> · <Link to="/sanctuary">change</Link>
                </span>
                <button type="button" className="fs-cancel" onClick={() => setOpen(false)}>
                  Not now
                </button>
                <button className="fs-post" type="submit" disabled={busy}>
                  {busy ? "Listening…" : "Release it to the circle"}
                </button>
              </div>
              <p className="fs-err" aria-live="polite">
                {err}
              </p>
              <p className="fs-note">Ventiy adds a short, kind reflection to your post. Posts that mention self-harm show crisis resources.</p>
            </>
          )}
        </form>

        <div className="fs-tools">
          <label className="fs-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Search the circle" aria-label="Search vents" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="fs-dots" role="group" aria-label="Filter by emotion">
            <button type="button" aria-pressed={emo === "All"} onClick={() => setEmo("All")} className="fs-dot all" title="All emotions">
              all
            </button>
            {EMO.map(([e, c]) => (
              <button key={e} type="button" aria-pressed={emo === e} onClick={() => setEmo(emo === e ? "All" : e)} className="fs-dot" style={{ ["--c" as string]: c }} title={e} aria-label={e} />
            ))}
          </div>
          <div className="fs-sort" role="group" aria-label="Sort">
            <button type="button" aria-pressed={sort === "new"} onClick={() => setSort("new")}>
              Newest
            </button>
            <button type="button" aria-pressed={sort === "hug"} onClick={() => setSort("hug")}>
              Most held
            </button>
          </div>
        </div>
        <p className="fs-count">
          {list.length} {list.length === 1 ? "voice" : "voices"} by the fire{circle !== "All" ? " in " + circle : ""}
          {emo !== "All" ? ", feeling " + emo.toLowerCase() : ""}
        </p>

        <div className="fs-feed" ref={feedRef}>
          {!s.ready ? <p className="fs-empty">Gathering the circle…</p> : list.length ? list.map((v, i) => <VentCard key={v.id} v={v} i={i} />) : <p className="fs-empty">It's quiet here. Be the first to speak.</p>}
        </div>
      </main>
    </section>
  );
}
