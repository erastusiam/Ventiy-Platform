import { useState } from "react";
import { Band } from "../components/Band";
import { Dot, EmotionPicker } from "../components/Emotions";
import { EC, TPL } from "../lib/constants";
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
    <section>
      <Band>
        <h1>
          Mood journal and <span className="hl3">guided reflection</span>
        </h1>
        <p className="lead">Choose a framework, from gratitude to CBT grounding, and turn raw feelings into clear, kind self-understanding. Your journal is private to you.</p>
      </Band>
      <main className="wrap">
        <div className="stats3">
          <div className="card stat">
            <span className="small muted">Mindful streak</span>
            <b>
              {streak} {streak === 1 ? "day" : "days"}
            </b>
          </div>
          <div className="card stat">
            <span className="small muted">Reflections</span>
            <b>{s.journal.length}</b>
          </div>
          <div className="card stat">
            <span className="small muted">Templates</span>
            <b>{TPL.length} frameworks</b>
          </div>
        </div>
        <div className="sec card" style={{ display: "grid", gap: 12 }}>
          <h2 style={{ fontSize: 22 }}>Choose a template</h2>
          <div className="tpls">
            {TPL.map((t) => (
              <button key={t.k} className="tpl" type="button" aria-pressed={k === t.k} onClick={() => pick(t.k)}>
                <small>{t.cat}</small>
                <b>{t.n}</b>
                <span>{t.d}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="sec grid2">
          <form className="card" onSubmit={save} style={{ display: "grid", gap: 14 }}>
            <div>
              <h2 style={{ fontSize: 22 }}>{T.n}</h2>
              <p className="small muted">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
            </div>
            <div>
              <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Core emotion</p>
              <EmotionPicker value={emo} onChange={setEmo} />
            </div>
            <label className="f">
              Intensity: {int} of 5
              <input type="range" min={1} max={5} value={int} onChange={(e) => setInt(+e.target.value)} style={{ padding: 0, accentColor: "var(--acc)" }} />
            </label>
            {T.q.map((q, i) => (
              <label className="f" key={q}>
                {i + 1}. {q}
                <textarea style={{ minHeight: 76 }} maxLength={1500} value={ans[i] || ""} onChange={(e) => setAns((a) => Object.assign([...a], { [i]: e.target.value }))} />
              </label>
            ))}
            <label className="f">
              Tags (comma separated)
              <input placeholder="work, family, sleep" value={tags} onChange={(e) => setTags(e.target.value)} />
            </label>
            <button className="btn" type="submit">
              Save entry (+25 points)
            </button>
          </form>
          <div className="card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ fontSize: 22 }}>Your emotional timeline</h2>
              <button className="btn quiet sm" type="button" onClick={copy}>
                Copy journal
              </button>
            </div>
            <div className="chips">
              {["All", ...used].map((f) => (
                <button key={f} className="chip" type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
            <div className="list">
              {list.length ? (
                list.map((j) => (
                  <article key={j.id} className="card entry" style={{ ["--c" as string]: EC[j.e] || "#01878a", padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill">
                        <Dot c={EC[j.e]} />
                        {j.e} · {j.i}/5
                      </span>
                      <span className="small muted">{ago(j.createdAt)}</span>
                    </div>
                    <b>{j.n}</b>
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
                    {j.tags && <p className="small muted">{j.tags}</p>}
                    <button className="react" type="button" style={{ justifySelf: "start" }} onClick={() => s.deleteEntry(j.id)}>
                      Delete
                    </button>
                  </article>
                ))
              ) : (
                <p className="muted">Your saved reflections will appear here, newest first.</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </section>
  );
}
