import { useState } from "react";
import { Band } from "../components/Band";
import { Dot, EmotionPicker } from "../components/Emotions";
import { EC, PALS } from "../lib/constants";
import { useStore } from "../lib/store";
import { today } from "../lib/util";

const auraBg = (a: string, b: string) =>
  `radial-gradient(circle at 25% 30%,${EC[a]} 0,transparent 60%),radial-gradient(circle at 80% 75%,${EC[b]} 0,transparent 62%),linear-gradient(135deg,#0b2243,${EC[b]})`;

export default function Colours() {
  const s = useStore();
  const [a1, setA1] = useState("Hopeful");
  const [a2, setA2] = useState("Grounded");
  const [intent, setIntent] = useState("Finding steady ground amidst change");
  const pts = s.profile.points;
  // The header sky is painted from your own recent check-ins, newest at the horizon.
  const skyColors = s.profile.auras.slice(-8).flatMap((l) => [EC[l.a] || "#2d5b9a", EC[l.b] || "#7b5ea7"]);
  const unlocked = PALS.filter((p) => pts >= p.need).length;
  const next = PALS.find((p) => p.need > pts);
  const doneToday = s.profile.auras.some((l) => l.d === today());

  const save = async () => {
    const d = today();
    const auras = [...s.profile.auras.filter((l) => l.d !== d), { d, a: a1, b: a2, t: intent.trim().slice(0, 70) }].slice(-120);
    await s.updateProfile({ auras });
    if (doneToday) s.notify("Today's aura updated");
    else await s.addPoints(10, "aura saved");
  };

  return (
    <section className="place place-sky">
      <Band place="sky" kicker="Your Sky" colors={skyColors}>
        <h1>Your sky, painted by <span className="hl3">how you feel.</span></h1>
        <p className="lead">Every emotion has its own colour. Check in each day to paint your aura, earn colour points across Ventiy, and unlock palettes inspired by African landscapes that re-theme the whole app.</p>
        <div className="stats">
          <span>
            <b>{pts}</b> colour points
          </span>
          <span>
            <b>{s.profile.auras.length}</b> check-ins
          </span>
          <span>{next ? <><b>{next.need - pts}</b> points to {next.n}</> : <b>Every palette unlocked</b>}</span>
        </div>
      </Band>
      <main className="wrap">
        <div className="grid2">
          <div className="card" style={{ display: "grid", gap: 14 }}>
            <h2 style={{ fontSize: 22 }}>Today's aura</h2>
            <div className="aura" style={{ ["--aura" as string]: auraBg(a1, a2) }}>
              <span className="t">Ventiy aura card</span>
              <span className="d">{new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
              <div>
                <p className="q">“{intent.trim() || "Breathing through today"}”</p>
                <p className="small" style={{ opacity: 0.9, marginTop: 6 }}>
                  {a1} with {a2.toLowerCase()} underneath
                </p>
              </div>
              <div className="b">
                <span>
                  <Dot c={EC[a1]} size={14} /> <Dot c={EC[a2]} size={14} />
                </span>
                <span>Vent · Release · Heal</span>
              </div>
            </div>
            <button className="btn" type="button" onClick={save}>
              {doneToday ? "Update today's aura" : "Save today's aura (+10 points)"}
            </button>
            <div>
              <p className="small muted" style={{ marginBottom: 6 }}>
                Your last check-ins
              </p>
              <div className="logs">
                {s.profile.auras.length ? (
                  s.profile.auras.slice(-14).map((l) => <i key={l.d} title={`${l.d}: ${l.a}, ${l.b}`} style={{ background: `linear-gradient(135deg,${EC[l.a] || "#999"},${EC[l.b] || "#999"})` }} />)
                ) : (
                  <span className="small muted">No check-ins yet. Save your first aura.</span>
                )}
              </div>
            </div>
          </div>
          <div className="card" style={{ display: "grid", gap: 14 }}>
            <h2 style={{ fontSize: 22 }}>Tune your emotional spectrum</h2>
            <label className="f">
              Daily intention
              <input maxLength={70} value={intent} onChange={(e) => setIntent(e.target.value)} />
            </label>
            <div>
              <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Main feeling</p>
              <EmotionPicker value={a1} onChange={setA1} />
            </div>
            <div>
              <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Underneath it</p>
              <EmotionPicker value={a2} onChange={setA2} />
            </div>
          </div>
        </div>
        <div className="sec card" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
            <div>
              <h2>Palettes and themes</h2>
              <p className="muted">Earn points by venting (+15), journaling (+25), checking in (+10), breathing (+10) and supporting others (+2).</p>
            </div>
            <span className="pill">
              {unlocked} of {PALS.length} palettes unlocked
            </span>
          </div>
          <div className="pals">
            {PALS.map((p) => {
              const lock = pts < p.need;
              const on = s.profile.theme === p.k;
              return (
                <div key={p.k} className={"card pal" + (lock ? " lock" : "") + (on ? " on" : "")}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <b>{p.n}</b>
                    <span className="pill">{lock ? "Locked" : on ? "Active" : "Unlocked"}</span>
                  </div>
                  <p className="small muted">{p.d}</p>
                  <div className="strip">
                    {p.c.map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </div>
                  {lock ? (
                    <>
                      <div className="meter">
                        <i style={{ width: Math.min(100, (pts / p.need) * 100) + "%" }} />
                      </div>
                      <p className="small muted">
                        {pts} of {p.need} points
                      </p>
                    </>
                  ) : (
                    <button className={"btn sm" + (on ? "" : " quiet")} type="button" onClick={() => s.updateProfile({ theme: p.k }).then(() => s.notify("Theme applied"))}>
                      {on ? "Current theme" : "Apply theme"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </section>
  );
}
