import { useRef, useState } from "react";
import { Band } from "../components/Band";
import { Dialog } from "../components/Dialog";
import { COHORTS, CUR, PROS } from "../lib/constants";
import { useStore } from "../lib/store";
import { ago, initials } from "../lib/util";

const HUES: [string, string][] = [["#01878a", "#f9a505"], ["#7b5ea7", "#e64424"], ["#2d5b9a", "#4fd0cf"], ["#d9822b", "#f9a505"], ["#e64424", "#7b5ea7"]];

export default function Heal() {
  const s = useStore();
  const [fmt, setFmt] = useState("all");
  const [cur, setCur] = useState("KES");
  const [q, setQ] = useState("");
  const [book, setBook] = useState<{ t: string; kes: number; group: boolean } | null>(null);
  const [when, setWhen] = useState("Weekday evening");
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<string>("Ready");
  const [breathTxt, setBreathTxt] = useState("Breathe in for 4, hold for 7, out for 8. Four rounds take about a minute.");
  const [scale, setScale] = useState({ s: 0.6, ms: 4000 });
  const breathing = useRef(false);

  const money = (kes: number) => {
    const [rate, code] = CUR[cur];
    return code + " " + Math.round(kes * rate).toLocaleString();
  };
  const match = (x: { t: string; fw: string; d: string; tags: string; who?: string }) => !q || (x.t + " " + x.fw + " " + x.d + " " + x.tags + " " + (x.who || "")).toLowerCase().includes(q.toLowerCase());
  const requested = (t: string) => s.bookings.some((b) => b.title === t && b.status !== "cancelled");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    const ok = await s.addBooking({ title: book.t, when, note: note.trim().slice(0, 600) });
    setBook(null);
    setNote("");
    if (ok) s.notify("Request sent. The Ventiy team will confirm.");
  };

  const breathe = async () => {
    if (breathing.current) return;
    breathing.current = true;
    const step = (label: string, sc: number, ms: number) =>
      new Promise((r) => {
        setPhase(label);
        setScale({ s: sc, ms });
        window.setTimeout(r, ms);
      });
    for (let i = 1; i <= 4; i++) {
      setBreathTxt(`Round ${i} of 4`);
      await step("Breathe in", 1, 4000);
      await step("Hold", 1, 7000);
      await step("Breathe out", 0.6, 8000);
    }
    setPhase("Well done");
    setBreathTxt("Notice how your body feels now.");
    breathing.current = false;
    await s.updateProfile({ breaths: s.profile.breaths + 1 });
    await s.addPoints(10, "breathing done");
  };

  return (
    <section className="place place-clearing">
      <Band place="clearing" kicker="The Clearing">
        <h1>Step into the <span className="hl3">morning light.</span></h1>
        <p className="lead">When you're ready for more, care is close. Book a licensed therapist one-on-one, join a small group at a fraction of the cost, or just breathe with us now.</p>
        <div className="stats">
          <span>
            <b>{COHORTS.length}</b> group sessions
          </span>
          <span>
            <b>{PROS.length}</b> specialists
          </span>
          <span>
            <b>{s.profile.breaths}</b> breathing rounds done
          </span>
        </div>
      </Band>
      {/* a minute of breath, before anything else */}
      <div className="cl-breathe">
        <div className="cl-orb-wrap" aria-hidden="true">
          <span className="cl-halo h1" style={{ transform: `scale(${scale.s * 1.35})`, transitionDuration: scale.ms + "ms" }} />
          <span className="cl-halo h2" style={{ transform: `scale(${scale.s * 1.7})`, transitionDuration: scale.ms + "ms" }} />
          <div className="cl-orb" style={{ transform: `scale(${scale.s})`, transitionDuration: scale.ms + "ms" }} />
        </div>
        <div className="cl-btext">
          <p className="cl-k">Before you choose anything</p>
          <h2 aria-live="polite">{phase === "Ready" ? "Take one minute with us." : phase}</h2>
          <p>{breathTxt}</p>
          <button className="cl-start" type="button" onClick={breathe} disabled={phase !== "Ready" && phase !== "Well done"}>
            {phase === "Well done" ? "Breathe again" : "Start 4-7-8 breathing"}
          </button>
        </div>
      </div>

      <main className="wrap cl-main">
        <div className="cl-bar">
          <div className="cl-seg" role="group" aria-label="Format">
            {[
              ["all", "Everything"],
              ["group", "Small groups"],
              ["solo", "One-on-one"],
            ].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={fmt === k} onClick={() => setFmt(k)}>
                {l}
              </button>
            ))}
          </div>
          <label className="cl-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Burnout, grief, CBT, Swahili…" aria-label="Search therapy" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="cl-seg cur" role="group" aria-label="Currency">
            {Object.keys(CUR).map((c) => (
              <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <p className="cl-fine">Therapist onboarding is in progress, so listings other than Joy Mwende are placeholders. Converted prices are approximate.</p>

        {fmt !== "solo" && (
          <section className="cl-sec">
            <header>
              <h2>Small circles, led by professionals.</h2>
              <p>8 to 12 people who get it, one licensed guide, and a fraction of the price of a solo session.</p>
            </header>
            <div className="cl-cohorts">
              {COHORTS.filter(match).map((c, i) => {
                const mine = requested(c.t);
                const taken = c.taken + (mine ? 1 : 0);
                const [day, time] = c.when.split(", ");
                return (
                  <article className="cl-co" key={c.t} style={{ ["--h" as string]: HUES[i % HUES.length][0], ["--h2" as string]: HUES[i % HUES.length][1], animationDelay: `${i * 90}ms` }}>
                    <div className="cl-light" aria-hidden="true">
                      <i />
                      <span className="cl-save">
                        save
                        <b>{Math.round((1 - c.kes / c.solo) * 100)}%</b>
                      </span>
                    </div>
                    <div className="cl-cobody">
                      <p className="cl-when">
                        {day} <span>{time}</span>
                      </p>
                      <h3>{c.t}</h3>
                      <p className="cl-fw">{c.fw}</p>
                      <p className="cl-d">{c.d}</p>
                      <p className="cl-who">
                        with <b>{c.who}</b> · {c.m} min
                      </p>
                      <div className="cl-seats" aria-label={`${c.cap - taken} of ${c.cap} seats left`}>
                        {Array.from({ length: c.cap }, (_, k) => (
                          <i key={k} className={k < taken ? "on" : ""} />
                        ))}
                        <span>{c.cap - taken} seats left</span>
                      </div>
                      <div className="cl-price">
                        <div>
                          <b>{money(c.kes)}</b>
                          <s>{money(c.solo)} solo</s>
                        </div>
                        <button type="button" disabled={mine} onClick={() => setBook({ t: c.t, kes: c.kes, group: true })}>
                          {mine ? "Requested ✓" : "Save my seat"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {fmt !== "group" && (
          <section className="cl-sec">
            <header>
              <h2>Or someone just for you.</h2>
              <p>Private 50 minute virtual sessions with licensed, culturally aware specialists.</p>
            </header>
            <div className="cl-pros">
              {PROS.filter(match).map((p, i) => {
                const mine = requested(p.t);
                return (
                  <article className="cl-pro" key={p.t} style={{ ["--h" as string]: HUES[(i + 2) % HUES.length][0], ["--h2" as string]: HUES[(i + 2) % HUES.length][1], animationDelay: `${i * 90}ms` }}>
                    <div className="cl-face">{initials(p.t)}</div>
                    <h3>{p.t}</h3>
                    <p className="cl-fw">{p.fw}</p>
                    <p className="cl-role">{p.role}</p>
                    <p className="cl-d">{p.d}</p>
                    <p className="cl-p1">{money(p.kes)}</p>
                    <button type="button" disabled={mine} onClick={() => setBook({ t: p.t, kes: p.kes, group: false })}>
                      {mine ? "Requested ✓" : "Request a session"}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section className="cl-sec cl-reqs">
          <header>
            <h2>Your requests</h2>
          </header>
          {s.bookings.length ? (
            <ol>
              {s.bookings.map((b) => (
                <li key={b.id}>
                  <b>{b.title}</b>
                  <span>
                    {b.when} · requested {ago(b.createdAt)} · {b.status === "requested" ? "awaiting confirmation" : b.status}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="cl-none">No requests yet. When you save a seat or request a specialist, it appears here and the Ventiy team confirms it with you.</p>
          )}
        </section>
      </main>
      <Dialog open={!!book} onClose={() => setBook(null)} title={book?.group ? "Join this group" : "Request a session"} sub={book ? book.t + " · " + money(book.kes) : ""}>
        <form className="mb" onSubmit={submit}>
          <label className="f">
            Preferred time
            <select value={when} onChange={(e) => setWhen(e.target.value)}>
              <option>Weekday morning</option>
              <option>Weekday evening</option>
              <option>Weekend</option>
              <option>As soon as possible</option>
            </select>
          </label>
          <label className="f">
            Anything the therapist should know? (optional)
            <textarea maxLength={600} style={{ minHeight: 80 }} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn" type="submit">
            Send request
          </button>
          <p className="small muted">Payments are not live yet. The Ventiy team follows up to confirm.</p>
        </form>
      </Dialog>
    </section>
  );
}
