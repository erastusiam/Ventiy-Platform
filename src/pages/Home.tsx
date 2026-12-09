import { useState } from "react";
import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { Dot } from "../components/Emotions";
import { EC, HOME, TEAM } from "../lib/constants";
import { initials } from "../lib/util";

const PILLARS = [
  ["/vent", "Anonymous venting circles", "Post under a pseudonym in moderated topic circles, and send hugs to people who get it.", "var(--orange)"],
  ["/insights", "AI emotional insights", "Name what you feel, spot thinking traps and get a kinder way to see it.", "var(--teal)"],
  ["/colours", "Colour journey", "Paint a daily aura, earn colour points and unlock palettes that re-theme the app.", "var(--yellow)"],
  ["/heal", "Therapy and heal", "Affordable group sessions, one-on-one therapists and a guided breathing tool.", "#2d5b9a"],
  ["/journal", "Mood journal", "Six guided templates, from gratitude to CBT worry checks, private to you.", "#7b5ea7"],
  ["/sanctuary", "Your sanctuary", "Your pseudonym, your progress and how your privacy is protected.", "#0b2243"],
];

export default function Home() {
  const [i, setI] = useState(0);
  const h = HOME[i];
  return (
    <section>
      <Band className="hero">
        <div>
          <div className="tag">
            <span className="hl1">Together</span>
            <span className="hl2">Grow</span>
            <span className="hl3">Impact</span>
          </div>
          <h1>Vent, release, heal.</h1>
          <p className="lead">A safe, anonymous space to say what you really feel, without judgment. Share in moderated circles, understand your moods with gentle AI insights, and reach a therapist when you need more.</p>
          <div className="acts">
            <Link className="btn hot" to="/vent">
              Start venting anonymously
            </Link>
            <Link className="btn ghost" to="/insights">
              Try AI insights
            </Link>
          </div>
          <p style={{ margin: "26px 0 10px", fontWeight: 700 }}>How are you feeling right now?</p>
          <div className="chips">
            {HOME.map((x, j) => (
              <button key={x[0]} className="chip" type="button" style={{ ["--c" as string]: EC[x[0]] }} aria-pressed={j === i} onClick={() => setI(j)}>
                <Dot c={EC[x[0]]} />
                {x[0]}
              </button>
            ))}
          </div>
        </div>
        <div className="preview" aria-label="App preview">
          <div className="in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <b style={{ font: "700 18px Quicksand,sans-serif" }}>Stress circle</b>
              <span className="small" style={{ color: "#5b6b82" }}>
                Anonymous
              </span>
            </div>
            <div className="pv-post" style={{ ["--pv" as string]: EC[h[0]] }}>
              <b style={{ fontSize: 13, opacity: 0.9 }}>Quiet Acacia</b>
              <p style={{ fontSize: 15 }}>{h[1]}</p>
            </div>
            <div className="pv-ai">
              <b>Ventiy noticed</b>
              {h[2]}
            </div>
          </div>
        </div>
      </Band>
      <main className="wrap">
        <div className="pillars">
          {PILLARS.map((p) => (
            <Link key={p[0]} className="card pillar" to={p[0]} style={{ ["--c" as string]: p[3] }}>
              <h3>{p[1]}</h3>
              <p className="muted">{p[2]}</p>
              <span style={{ fontWeight: 700, color: "var(--accink)" }}>Open →</span>
            </Link>
          ))}
        </div>
        <div className="sec card">
          <h2>How Ventiy works</h2>
          <div className="steps">
            <div className="step" style={{ ["--c" as string]: "var(--orange)" }}>
              <b>Vent</b>
              <p className="muted">Write what is on your mind in a moderated, anonymous circle, or release it privately so it is never stored.</p>
            </div>
            <div className="step" style={{ ["--c" as string]: "#c98200" }}>
              <b>Release</b>
              <p className="muted">Ventiy reads the mood in your words, turns it into colour, and offers a reflection for the moment you are in.</p>
            </div>
            <div className="step" style={{ ["--c" as string]: "var(--teal)" }}>
              <b>Heal</b>
              <p className="muted">Grow with peers who understand, journal with guided templates, breathe, or book a licensed therapist.</p>
            </div>
          </div>
        </div>
        <div className="sec">
          <h2>The people behind Ventiy</h2>
          <p className="muted">Technologists, a designer, a data analyst and a practising psychologist, building care that feels local.</p>
          <div className="team">
            {TEAM.map((t) => (
              <div className="card mem" key={t[0]}>
                <div className="av" style={{ ["--c" as string]: t[2] }}>
                  {initials(t[0])}
                </div>
                <div>
                  <b>{t[0]}</b>
                  <p className="small muted">{t[1]}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </section>
  );
}
