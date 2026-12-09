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
    setTimeout(() => resRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };
  const col = res ? EC[res.emotion] || "#01878a" : "";
  const link = res ? LINKS[res.next] || LINKS.journal : LINKS.journal;

  return (
    <section className="place place-lake">
      <Band place="lake" kicker="The Still Lake">
        <h1>Write it on the water. <span className="hl1">See it clearly.</span></h1>
        <p className="lead">Let your thoughts settle like a lake at night. Ventiy's AI reflects them back: the feeling underneath, any thinking traps, a kinder way to see it, and one small step.</p>
      </Band>
      <main className="wrap lk-main">
        <div className="lk-stones" role="group" aria-label="Start from a real-life example">
          <span>Start from a real moment:</span>
          {SCEN.map((x, i) => (
            <button key={x[1]} type="button" aria-pressed={i === sc} onClick={() => (setSc(i), setText(x[2]))} style={{ ["--d" as string]: `${i * 70}ms` }}>
              {x[1]}
            </button>
          ))}
        </div>

        <div className={"lk-surface" + (busy ? " busy" : "")}>
          <label htmlFor="lk-text" className="lk-ask">
            What's stirring beneath the surface?
          </label>
          <textarea id="lk-text" className="lk-text" maxLength={2000} value={text} onChange={(e) => (setText(e.target.value), setSc(-1))} placeholder="Write it the way you'd say it to a friend…" />
          <div className="lk-line" aria-hidden="true" />
          <div className="lk-go">
            <span>Private. Nothing you write here is posted or saved.</span>
            <button type="button" onClick={go} disabled={busy} className="lk-settle">
              <i aria-hidden="true" />
              {busy ? "Letting it settle…" : "Let it settle"}
            </button>
          </div>
          {busy && (
            <div className="lk-rings" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>

        <div className="lk-reflection" ref={resRef} aria-live="polite" key={res ? res.summary : "empty"} style={{ ["--c" as string]: col || "#7fe3df" }}>
          {!res ? (
            <p className="lk-wait">Your reflection will rise here: the feeling underneath, how strong it is, any thinking traps, a kinder way to see it, and one small next step.</p>
          ) : (
            <>
              {res.crisis && (
                <div className="help">
                  <b>You matter, and help is available now.</b>
                  <p>Kenya Red Cross 1199 · Befrienders Kenya +254 722 178 177 · Emergency 999 or 112</p>
                </div>
              )}
              <p className="lk-k">Underneath, it sounds like</p>
              <div className="lk-word">
                <h2>{res.emotion}</h2>
                <h2 className="lk-mirror" aria-hidden="true">
                  {res.emotion}
                </h2>
              </div>
              <div className="lk-intensity" aria-label={`Intensity ${res.intensity} of 5`}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <i key={i} className={i <= res.intensity ? "on" : ""} style={{ ["--i" as string]: i }} />
                ))}
                <span>intensity {res.intensity} of 5</span>
              </div>
              <p className="lk-summary">{res.summary}</p>
              {res.patterns.length ? (
                <div className="lk-pats">
                  {res.patterns.map((p, i) => (
                    <div className="lk-pat" key={i} style={{ animationDelay: `${0.5 + i * 0.2}s` }}>
                      <b>{p.name}</b>
                      {p.quote && <s>“{p.quote}”</s>}
                      <span>{p.reframe}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lk-calm">No strong thinking traps noticed. Your view sounds balanced.</p>
              )}
              <div className="lk-body">
                <i aria-hidden="true" />
                <div>
                  <b>For your body, right now</b>
                  {res.body}
                </div>
              </div>
              <Link className="lk-next" to={link[0]} viewTransition>
                {link[1]} →
              </Link>
              <p className="lk-fine">
                {res.offline ? "Quick on-device estimate (AI was unavailable). " : ""}Ventiy's AI offers reflections, not a diagnosis.
              </p>
            </>
          )}
        </div>
      </main>
    </section>
  );
}
