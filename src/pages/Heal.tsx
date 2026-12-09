import { useRef, useState } from "react";
import { Band } from "../components/Band";
import { Dialog } from "../components/Dialog";
import { COHORTS, CUR, PROS } from "../lib/constants";
import { useStore } from "../lib/store";
import { ago, initials } from "../lib/util";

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
      <main className="wrap">
        <div className="card" style={{ display: "grid", gap: 12 }}>
          <div className="seg">
            {[
              ["all", "All formats"],
              ["group", "Group sessions"],
              ["solo", "One-on-one"],
            ].map(([k, l]) => (
              <button key={k} className="chip" type="button" aria-pressed={fmt === k} onClick={() => setFmt(k)}>
                {l}
              </button>
            ))}
          </div>
          <div className="filters" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)" }}>
            <input type="search" placeholder="Search by topic, approach (CBT, mindfulness) or name" aria-label="Search therapy" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="seg" aria-label="Currency">
              {Object.keys(CUR).map((c) => (
                <button key={c} className="chip" type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <p className="small muted">Therapist onboarding is in progress, so listings other than Joy Mwende are placeholders. Converted prices are approximate.</p>
        </div>
        {fmt !== "solo" && (
          <div className="sec">
            <h2>Group sessions</h2>
            <p className="muted">Small groups of 8 to 12, led by a licensed professional. Save up to 80% compared with a solo session.</p>
            <div className="cohorts" style={{ marginTop: 16 }}>
              {COHORTS.filter(match).map((c) => {
                const mine = requested(c.t);
                const taken = c.taken + (mine ? 1 : 0);
                return (
                  <div className="card co" key={c.t}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill">{c.when}</span>
                      <span className="pill" style={{ background: "color-mix(in srgb,var(--teal) 16%,var(--card))" }}>
                        Save {Math.round((1 - c.kes / c.solo) * 100)}%
                      </span>
                    </div>
                    <h3>{c.t}</h3>
                    <p className="fw">{c.fw}</p>
                    <p className="muted small">{c.d}</p>
                    <p className="small">
                      <b>{c.who}</b> · {c.role} · {c.m} min
                    </p>
                    <div>
                      <div className="cap">
                        <span>
                          {taken} of {c.cap} seats
                        </span>
                        <span style={{ color: "var(--orange)" }}>{c.cap - taken} left</span>
                      </div>
                      <div className="meter">
                        <i style={{ width: (taken / c.cap) * 100 + "%" }} />
                      </div>
                    </div>
                    <div className="price">
                      <div>
                        <s>Solo {money(c.solo)}</s>
                        <br />
                        <b>{money(c.kes)}</b> <span className="small muted">per person</span>
                      </div>
                      <button className="btn sm" type="button" disabled={mine} onClick={() => setBook({ t: c.t, kes: c.kes, group: true })}>
                        {mine ? "Requested" : "Join group"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {fmt !== "group" && (
          <div className="sec">
            <h2>One-on-one specialists</h2>
            <p className="muted">Private 50 minute virtual sessions.</p>
            <div className="cohorts" style={{ marginTop: 16 }}>
              {PROS.filter(match).map((p) => {
                const mine = requested(p.t);
                return (
                  <div className="card co" key={p.t}>
                    <div className="mem">
                      <div className="av" style={{ ["--c" as string]: p.t === "Joy Mwende" ? "#7b5ea7" : "#4b5d79" }}>
                        {initials(p.t)}
                      </div>
                      <div>
                        <h3>{p.t}</h3>
                        <p className="fw">{p.fw}</p>
                      </div>
                    </div>
                    <p className="small muted">{p.role}</p>
                    <p className="muted small">{p.d}</p>
                    <div className="price">
                      <div>
                        <span className="small muted">50 min session</span>
                        <br />
                        <b>{money(p.kes)}</b>
                      </div>
                      <button className="btn sm" type="button" disabled={mine} onClick={() => setBook({ t: p.t, kes: p.kes, group: false })}>
                        {mine ? "Requested" : "Request a session"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="sec grid2">
          <div className="card breath">
            <h2>Breathe: 4-7-8</h2>
            <div className="orb" style={{ transform: `scale(${scale.s})`, transitionDuration: scale.ms + "ms" }}>
              {phase}
            </div>
            <p className="muted small">{breathTxt}</p>
            <button className="btn" type="button" onClick={breathe} disabled={phase !== "Ready" && phase !== "Well done"}>
              Start breathing
            </button>
          </div>
          <div className="card" style={{ display: "grid", gap: 10 }}>
            <h2>Your booking requests</h2>
            <div className="list">
              {s.bookings.length ? (
                s.bookings.map((b) => (
                  <div className="card" style={{ padding: 14 }} key={b.id}>
                    <b>{b.title}</b>
                    <p className="small muted">
                      {b.when} · requested {ago(b.createdAt)} · {b.status === "requested" ? "awaiting confirmation" : b.status}
                    </p>
                  </div>
                ))
              ) : (
                <p className="muted">No requests yet. Choose a group or specialist above.</p>
              )}
            </div>
          </div>
        </div>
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
