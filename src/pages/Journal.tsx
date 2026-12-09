import { useState } from "react";
import { Band } from "../components/Band";
import { EC, EMO, TPL } from "../lib/constants";
import { useStore } from "../lib/store";
import { ago, today } from "../lib/util";

export default function Journal() {
  const s = useStore();
  const [k, setK] = useState(TPL[0].k);
  const T = TPL.find((t) => t.k === k)!;
  const [emo, setEmo] = useState<string>(T.e);
  const [int, setInt] = useState(3);
  const [ans, setAns] = useState<string[]>([]);
  const [tags, setTags] = useState("");
  const [filter, setFilter] = useState("All");

  const pick = (key: string) => {
    const t = TPL.find((x) => x.k === key)!;
    setK(key);
    setEmo(t.e);
    setAns([]);
  };

  const days = new Set([...s.journal.map((j) => j.d), ...s.profile.auras.map((a) => a.d)]);
  let streak = 0;
  for (const d = new Date(); days.has(today(d)); d.setDate(d.getDate() - 1)) streak++;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = T.q.map((q, i) => [q, (ans[i] || "").trim().slice(0, 1500)] as [string, string]);
    if (!a.some((x) => x[1])) return s.notify("Write at least one answer");
    const ok = await s.addEntry({ n: T.n, e: emo, i: int, a, tags: tags.trim().slice(0, 120), d: today() });
    if (ok) {
      setAns([]);
      setTags("");
      await s.addPoints(25, "reflection saved");
    }
  };

  const used = [...new Set(s.journal.map((j) => j.n))];
  const list = s.journal.filter((j) => filter === "All" || j.n === filter).sort((a, b) => b.createdAt - a.createdAt);
  const copy = async () => {
    const txt = [...s.journal]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((j) => `${j.d} · ${j.n} · ${j.e} ${j.i}/5\n` + j.a.filter((x) => x[1]).map((x) => `${x[0]}: ${x[1]}`).join("\n"))
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(txt || "No entries yet");
      s.notify("Journal copied");
    } catch {
      s.notify("Copy isn't allowed here");
    }
  };

  return (
    <section className="place place-notebook">
      <Band place="notebook" kicker="The Notebook">
        <h1>A page that is only yours.</h1>
        <p className="lead">Pick a prompt, pour it out, and watch a messy day become a little clearer. Your notebook is private, always.</p>
      </Band>
      <main className="wrap nb-main">
        <p className="nb-margin">
          <span>
            ✎ {streak} {streak === 1 ? "day" : "days"} in a row
          </span>
          <span>
            {s.journal.length} {s.journal.length === 1 ? "page" : "pages"} kept
          </span>
          <span>{TPL.length} ways to begin</span>
        </p>

        {/* bookmark tabs: one per template */}
        <div className="nb-tabs" role="tablist" aria-label="Choose a template">
          {TPL.map((t, i) => (
            <button key={t.k} role="tab" aria-selected={k === t.k} type="button" onClick={() => pick(t.k)} style={{ ["--c" as string]: EC[t.e], ["--r" as string]: `${(i % 3) - 1}deg` }}>
              <small>{t.cat}</small>
              {t.n}
            </button>
          ))}
        </div>

        {/* the open notebook */}
        <form className="nb-book" onSubmit={save} key={k}>
          <div className="nb-page left">
            <span className="nb-date">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
            <h2>{T.n}</h2>
            <p className="nb-desc">{T.d}</p>
            <div className="nb-feel">
              <span>Today feels…</span>
              <div>
                {EMO.map(([e, c]) => (
                  <button key={e} type="button" aria-pressed={emo === e} onClick={() => setEmo(e)} style={{ ["--c" as string]: c }}>
                    <i />
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="nb-int" role="radiogroup" aria-label="Intensity">
              <span>How strongly?</span>
              <div>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={int === n} className={n <= int ? "on" : ""} onClick={() => setInt(n)} style={{ ["--c" as string]: EC[emo] }}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="nb-spine" aria-hidden="true" />
          <div className="nb-page right">
            {T.q.map((q, i) => (
              <label className="nb-q" key={q}>
                <span>
                  {i + 1}. {q}
                </span>
                <textarea maxLength={1500} rows={3} value={ans[i] || ""} onChange={(e) => setAns((a) => Object.assign([...a], { [i]: e.target.value }))} />
              </label>
            ))}
            <label className="nb-tags">
              <span>tags:</span>
              <input placeholder="work, family, sleep" value={tags} onChange={(e) => setTags(e.target.value)} />
            </label>
            <button className="nb-keep" type="submit">
              Keep this page <small>+25</small>
            </button>
          </div>
        </form>

        {/* past pages, scattered like notes */}
        <section className="nb-past">
          <header>
            <h2>Past pages</h2>
            <div className="nb-filter">
              {["All", ...used].map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f === "All" ? "Everything" : f}
                </button>
              ))}
              <button type="button" className="nb-copy" onClick={copy}>
                Copy my journal
              </button>
            </div>
          </header>
          <div className="nb-notes">
            {list.length ? (
              list.map((j, i) => (
                <article key={j.id} className="entry nb-note" style={{ ["--c" as string]: EC[j.e] || "#01878a", ["--r" as string]: `${[-1.6, 1.2, -0.6, 1.8][i % 4]}deg`, animationDelay: `${Math.min(i, 8) * 60}ms` }}>
                  <span className="nb-tape" aria-hidden="true" />
                  <header>
                    <b>{j.n}</b>
                    <span>
                      {j.e} · {j.i}/5 · {ago(j.createdAt)}
                    </span>
                  </header>
                  <dl>
                    {j.a
                      .filter((x) => x[1])
                      .map((x) => (
                        <div key={x[0]}>
                          <dt>{x[0]}</dt>
                          <dd>{x[1]}</dd>
                        </div>
                      ))}
                  </dl>
                  {j.tags && <p className="nb-ntags">#{j.tags.split(",").map((t) => t.trim()).filter(Boolean).join("  #")}</p>}
                  <button type="button" className="nb-del" onClick={() => s.deleteEntry(j.id)}>
                    tear out
                  </button>
                </article>
              ))
            ) : (
              <p className="nb-empty">Your kept pages will gather here, newest first.</p>
            )}
          </div>
        </section>
      </main>
    </section>
  );
}
