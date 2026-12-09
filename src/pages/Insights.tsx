import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Band } from "../components/Band";
import { analyse, type Analysis } from "../lib/ai";
import { EC } from "../lib/constants";
import { useStore } from "../lib/store";

const LINKS: Record<Analysis["next"], [string, string]> = {
  journal: ["/journal", "Write it in your journal"],
  breathe: ["/heal", "Take a 1-minute breath"],
  therapy: ["/heal", "Talk to a therapist"],
  vent: ["/vent", "Share it with a circle"],
};

// Quick starts: short, real moments people can tap instead of typing.
const QUICK: [string, string, string][] = [
  ["😩", "Work stress", "I'm exhausted. My boss keeps adding work and I can't say no."],
  ["📚", "Exams", "Exams are next week and I feel like I'll fail everything."],
  ["💸", "Money & family", "Every payday my money goes to everyone else and I'm left with nothing."],
  ["💔", "Heartbreak", "They stopped replying and I keep checking my phone all day."],
  ["🌧️", "Missing someone", "It's been a year since I lost my mum and I still reach for my phone to call her."],
  ["🌱", "A small win", "Today I finally told a friend I wasn't okay, and it felt lighter."],
];

export default function Insights() {
  const s = useStore();
  const [text, setText] = useState("");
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
  const col = res ? EC[res.emotion] || "#01878a" : "#f9a505";
  const link = res ? LINKS[res.next] || LINKS.journal : LINKS.journal;
  const trap = res?.patterns[0];

  return (
    <section className="place place-lake">
      <Band place="lake" kicker="AI insights">
        <h1>
          Messy thoughts in. <span className="hl1">Clarity out.</span>
        </h1>
        <p className="lead">Type what's on your mind. In seconds, Ventiy names the feeling and gives you one thing that helps.</p>
      </Band>
      <main className="wrap ui-main">
        <div className={"ui-box" + (busy ? " busy" : "")}>
          <div className="ui-quick" role="group" aria-label="Quick starts">
            {QUICK.map(([e, label, t]) => (
              <button key={label} type="button" aria-pressed={text === t} onClick={() => setText(t)}>
                <span aria-hidden="true">{e}</span> {label}
              </button>
            ))}
          </div>
          <label htmlFor="ui-text" className="sr-only">
            What's on your mind?
          </label>
          <textarea id="ui-text" className="ui-text" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say it like you'd text a friend…" />
          <div className="ui-go">
            <span>🔒 Private. Never posted or saved.</span>
            <button type="button" onClick={go} disabled={busy}>
              {busy ? "Untangling…" : "✨ Untangle it"}
            </button>
          </div>
        </div>

        <div className="ui-out" ref={resRef} aria-live="polite" key={res ? res.summary : "empty"} style={{ ["--c" as string]: col }}>
          {res && (
            <>
              {res.crisis && (
                <div className="help">
                  <b>You matter, and help is available now.</b>
                  <p>Kenya Red Cross 1199 · Befrienders Kenya +254 722 178 177 · Emergency 999 or 112</p>
                </div>
              )}
              <div className="ui-feel">
                <div className="ui-sun" aria-hidden="true" />
                <div>
                  <p className="ui-k">You're feeling</p>
                  <h2>{res.emotion}</h2>
                  <div className="ui-dots" aria-label={`Intensity ${res.intensity} of 5`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <i key={i} className={i <= res.intensity ? "on" : ""} />
                    ))}
                  </div>
                </div>
                <p className="ui-sum">{res.summary}</p>
              </div>
              <div className="ui-petals">
                <div className="ui-petal p1">
                  <b>🧠 {trap ? trap.name : "Your thinking"}</b>
                  <p>{trap ? trap.reframe : "Sounds balanced. Be proud of that."}</p>
                </div>
                <div className="ui-petal p2">
                  <b>🌬️ Right now</b>
                  <p>{res.body}</p>
                </div>
                <div className="ui-petal p3">
                  <b>👣 Next step</b>
                  <Link to={link[0]} viewTransition>
                    {link[1]} →
                  </Link>
                </div>
              </div>
              <p className="ui-fine">{res.offline ? "Quick on-device estimate. " : ""}A reflection, not a diagnosis.</p>
            </>
          )}
        </div>
      </main>
    </section>
  );
}
