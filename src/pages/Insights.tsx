import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { analyse, type Analysis } from "../lib/ai";
import { EC, SCEN } from "../lib/constants";
import { useStore } from "../lib/store";

const LINKS: Record<Analysis["next"], [string, string]> = {
  journal: ["/journal", "Open the mood journal"],
  breathe: ["/heal", "Do a 4-7-8 breathing round"],
  therapy: ["/heal", "Browse therapists and groups"],
  vent: ["/vent", "Share it in a circle"],
  colours: ["/colours", "Log today's aura"],
};

export default function Insights() {
  const s = useStore();
  const [sc, setSc] = useState(0);
  const [text, setText] = useState(SCEN[0][2]);
  const [res, setRes] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const resRef = useRef<HTMLDivElement>(null);

  const go = async () => {
    const t = text.trim();
    if (t.length < 15) return s.notify("Write a little more so Ventiy can understand");
    setBusy(true);
    setRes(await analyse(t, await s.idToken()));
    setBusy(false);
    if (window.innerWidth < 860) resRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  const col = res ? EC[res.emotion] || "#01878a" : "";
  const link = res ? LINKS[res.next] || LINKS.journal : LINKS.journal;

  return (
    <section className="place place-lake">
      <Band place="lake" kicker="The Still Lake">
        <h1>Write it on the water. <span className="hl1">See it clearly.</span></h1>
        <p className="lead">Let your thoughts settle like a lake at night. Ventiy's AI reflects them back: the feeling underneath, any thinking traps, a kinder way to see it, and one small step.</p>
      </Band>
      <main className="wrap">
        <div className="grid2">
          <div className="card" style={{ display: "grid", gap: 14 }}>
            <p style={{ fontWeight: 700 }}>Start from a real-life example, or write your own</p>
            <div className="scen">
              {SCEN.map((x, i) => (
                <button key={x[1]} type="button" aria-pressed={i === sc} onClick={() => (setSc(i), setText(x[2]))}>
                  <small>{x[0]}</small>
                  {x[1]}
                </button>
              ))}
            </div>
            <label className="f">
              What is going on?
              <textarea maxLength={2000} style={{ minHeight: 170 }} value={text} onChange={(e) => (setText(e.target.value), setSc(-1))} />
            </label>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <span className="small muted">Private: this text is not posted or saved.</span>
              <button className="btn" type="button" onClick={go} disabled={busy}>
                {busy ? "Reflecting…" : "Analyse how I feel"}
              </button>
            </div>
          </div>
          <div className="card res" ref={resRef} aria-live="polite" key={res ? res.summary : "empty"} style={{ ["--c" as string]: col || "#4fd0cf" }}>
            {!res ? (
              <>
                <h2 style={{ fontSize: 22 }}>Your reflection appears here</h2>
                <p className="muted">Pick an example or write your own, then press Analyse. You'll see the main emotion and its intensity, any thinking traps, a kinder reframe, a body reset and a next step inside Ventiy.</p>
                <div className="gauge">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <i key={i} />
                  ))}
                </div>
              </>
            ) : (
              <>
                {res.crisis && (
                  <div className="help">
                    <b>You matter, and help is available now.</b>
                    <p>Kenya Red Cross 1199 · Befrienders Kenya +254 722 178 177 · Emergency 999 or 112</p>
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="av" style={{ ["--c" as string]: col, width: 48, height: 48 }} />
                  <div>
                    <p className="small muted">Main emotion</p>
                    <h2 style={{ fontSize: 26 }}>{res.emotion}</h2>
                  </div>
                </div>
                <div>
                  <p className="small muted" style={{ marginBottom: 6 }}>
                    Intensity {res.intensity} of 5
                  </p>
                  <div className="gauge">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <i key={i} style={i <= res.intensity ? { background: col } : undefined} />
                    ))}
                  </div>
                </div>
                <p style={{ fontSize: 17 }}>{res.summary}</p>
                {res.patterns.length ? (
                  <div style={{ display: "grid", gap: 12 }}>
                    <h3>Thinking patterns noticed</h3>
                    {res.patterns.map((p, i) => (
                      <div className="pat" key={i}>
                        <b>{p.name}</b>
                        {p.quote && <q>{p.quote}</q>}
                        <span>Try instead: {p.reframe}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No strong thinking traps noticed. Your view sounds balanced.</p>
                )}
                <div className="ins">
                  <b>Body reset</b>
                  {res.body}
                </div>
                <Link className="btn" to={link[0]}>
                  {link[1]}
                </Link>
                <p className="small muted">
                  {res.offline ? "Quick on-device estimate (AI was unavailable). " : ""}Ventiy's AI offers reflections, not a diagnosis.
                </p>
              </>
            )}
          </div>
        </div>
      </main>
    </section>
  );
}
