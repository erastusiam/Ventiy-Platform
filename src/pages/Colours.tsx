import { useState } from "react";
import { Band } from "../components/Band";
import { EC, EMO, PALS } from "../lib/constants";
import { useStore } from "../lib/store";
import { today } from "../lib/util";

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
      <main className="wrap sk-main">
        {/* the aura studio: a living orb painted from two feelings */}
        <div className="sk-studio">
          <div className="sk-orbwrap">
            <div className="sk-aura" style={{ ["--a" as string]: EC[a1], ["--b" as string]: EC[a2] }} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="sk-in">
              <span>{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
              <p>“{intent.trim() || "Breathing through today"}”</p>
              <small>
                {a1}, with {a2.toLowerCase()} underneath
              </small>
            </div>
          </div>
          <div className="sk-tune">
            <label className="sk-intent">
              <span>Today I'm…</span>
              <input maxLength={70} value={intent} onChange={(e) => setIntent(e.target.value)} />
            </label>
            <Orbs label="Mostly, I feel" value={a1} onChange={setA1} />
            <Orbs label="And underneath, a little" value={a2} onChange={setA2} />
            <button className="sk-save" type="button" onClick={save} style={{ ["--a" as string]: EC[a1], ["--b" as string]: EC[a2] }}>
              {doneToday ? "Repaint today's aura" : "Paint it into my sky  ·  +10"}
            </button>
          </div>
        </div>

        {/* every check-in becomes a strip of sky */}
        <section className="sk-history">
          <header>
            <h2>Your sky so far</h2>
            <p>Each strip is a day you checked in. Over weeks, you watch your own sunrise form.</p>
          </header>
          <div className="sk-strips">
            {s.profile.auras.length
              ? s.profile.auras.slice(-30).map((l, i) => (
                  <i key={l.d} title={`${l.d}: ${l.a}, ${l.b}${l.t ? " · " + l.t : ""}`} style={{ background: `linear-gradient(180deg,${EC[l.b] || "#2d5b9a"},${EC[l.a] || "#f9a505"})`, animationDelay: `${i * 40}ms` }} />
                ))
              : Array.from({ length: 14 }, (_, i) => <i key={i} className="ghost" style={{ animationDelay: `${i * 40}ms` }} />)}
          </div>
          {!s.profile.auras.length && <p className="sk-hint">Your first strip appears when you paint today's aura.</p>}
        </section>

        {/* palettes are skies you unlock */}
        <section className="sk-pals">
          <header>
            <h2>Skies to unlock</h2>
            <p>
              <b>{pts}</b> colour points · {unlocked} of {PALS.length} skies open. Earn points by venting (+15), journaling (+25), checking in (+10), breathing (+10) and supporting others (+2).
            </p>
          </header>
          <div className="sk-cards">
            {PALS.map((p, i) => {
              const lock = pts < p.need;
              const on = s.profile.theme === p.k;
              const pct = Math.min(100, (pts / p.need) * 100);
              return (
                <button
                  key={p.k}
                  type="button"
                  className={"sk-card" + (lock ? " lock" : "") + (on ? " on" : "")}
                  disabled={lock}
                  onClick={() => s.updateProfile({ theme: p.k }).then(() => s.notify(p.n + " applied"))}
                  style={{ background: `linear-gradient(180deg, ${p.c[4]} 0%, ${p.c[1]} 38%, ${p.c[2]} 62%, ${p.c[3]} 100%)`, animationDelay: `${i * 80}ms` }}
                >
                  <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0 40 C40 20 70 36 100 28 S160 14 200 30 V60 H0Z" fill={p.c[0]} opacity=".85" />
                    <path d="M0 50 C50 38 90 54 140 44 S190 40 200 46 V60 H0Z" fill="rgba(0,0,0,.35)" />
                  </svg>
                  <span className="sk-state">{on ? "Your sky now" : lock ? `${p.need - pts} points to go` : "Tap to apply"}</span>
                  <b>{p.n}</b>
                  <small>{p.d}</small>
                  {lock && (
                    <span className="sk-lock" style={{ ["--p" as string]: `${pct}%` }} aria-label={`${Math.round(pct)}% of the way`}>
                      <i>🔒</i>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </section>
  );
}

function Orbs({ label, value, onChange }: { label: string; value: string; onChange: (e: string) => void }) {
  return (
    <div className="sk-orbs" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div>
        {EMO.map(([e, c]) => (
          <button key={e} type="button" role="radio" aria-checked={value === e} onClick={() => onChange(e)} style={{ ["--c" as string]: c }} title={e}>
            <i />
            <small>{e}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
