import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Band } from "../../components/Band";
import { Roll, usePulse } from "../../components/LivePulse";
import { hue, useMe } from "../../components/LiveTalk";
import { StartCircle } from "../../components/StartCircle";
import { allCircles, MODE_TAG, TOP, useCircles } from "../../lib/circles";
import { goodFor, live, WANTS, type Ticket, type Via, type Want } from "../../lib/live";
import { useStore } from "../../lib/store";

const THEY: Record<Want, [string, string]> = {
  vent: ["needs to vent", "Listen to them"],
  listen: ["can listen", "Vent to them"],
  talk: ["wants to talk", "Talk with them"],
};
const mins = (t: number) => {
  const m = Math.floor((Date.now() - t) / 60_000);
  return m < 1 ? "just now" : m + " min";
};

const LOOKING: Record<Want, string> = {
  vent: "Looking for someone who can listen",
  listen: "Looking for someone who needs to be heard",
  talk: "Looking for someone to talk with",
};

export default function Lobby() {
  const me = useMe();
  const nav = useNavigate();
  const s = useStore();
  const pulse = usePulse();
  const people = pulse.people;
  const [joining, setJoining] = useState("");
  const [want, setWant] = useState<Want>("vent");
  const [topic, setTopic] = useState("Anything");
  const [via, setVia] = useState<Via>("text");
  const [seeking, setSeeking] = useState(0); // time we started looking, 0 when not
  const [now, setNow] = useState(Date.now());
  const [making, setMaking] = useState(false);
  const { circles: made, visits } = useCircles();

  const loc = useLocation();
  useEffect(() => {
    if (!loc.hash) return;
    const t = window.setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(t);
  }, [loc.hash]);
  useEffect(() => (me ? live.enterRoom(seeking ? "linkup" : "lobby", me) : undefined), [me?.uid, me?.pseudo, seeking]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!seeking || !me) return;
    const stop = live.findMatch(me, topic, want, (id) => nav("/live/chat/" + id, { viewTransition: true }), via);
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stop();
      window.clearInterval(t);
    };
  }, [seeking]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of people) c[p.room] = (c[p.room] || 0) + 1;
    return c;
  }, [people]);
  // Every circle, Ventiy's starters and people's own, busiest right now first, then the most visited.
  const [showAll, setShowAll] = useState(false);
  const lanterns = useMemo(() => {
    const all = allCircles(made).map((r) => ({ ...r, n: count[r.id] || 0, v: visits[r.id] || 0 }));
    all.sort((a, b) => b.n - a.n || b.v - a.v || Number(a.starter) - Number(b.starter) || b.at - a.at);
    const top = all.filter((r) => r.n > 0 || r.v > 0).slice(0, 3).map((r) => r.id);
    return all.map((r) => ({ ...r, hot: top.indexOf(r.id) }));
  }, [made, visits, count]);
  const shown = showAll ? lanterns : lanterns.slice(0, TOP);
  const topics = useMemo(() => ["Anything", ...lanterns.map((r) => r.name)], [lanterns]);
  // Everyone waiting except me, best matches for what I picked first.
  const board = useMemo(() => {
    const others = pulse.queue.filter((t) => t.uid !== me?.uid);
    return others.map((t) => ({ t, good: goodFor(want, topic, t, via) })).sort((a, b) => Number(b.good) - Number(a.good));
  }, [pulse.queue, me?.uid, want, topic, via]);
  const connect = async (t: Ticket) => {
    if (!me || joining) return;
    setJoining(t.uid);
    setSeeking(0);
    try {
      const id = await live.connectTo(me, t);
      nav("/live/chat/" + id, { viewTransition: true });
    } catch {
      s.notify(`${t.pseudo} just connected with someone else. Try another person.`);
    } finally {
      setJoining("");
    }
  };
  const waited = seeking ? Math.floor((now - seeking) / 1000) : 0;

  return (
    <section className="place place-gathering">
      <Band place="gathering" kicker="The Gathering">
        <h1>Someone is awake with you.</h1>
        <p className="lead">Join a room on what's weighing on you, or link up one to one with a stranger who gets it. Anonymous, live, and kind by design.</p>
        <div className="lv-hero-cta">
          <a className="btn" href="#rooms">
            Join a room
          </a>
          <a className="btn ghost" href="#linkup">
            Link up with someone
          </a>
        </div>
        <dl className="lv-stats" aria-live="polite">
          <div>
            <dt>online now</dt>
            <dd>
              <i /> <Roll n={pulse.online} />
            </dd>
          </div>
          <div>
            <dt>rooms live</dt>
            <dd>
              <Roll n={pulse.rooms} />
            </dd>
          </div>
          <div>
            <dt>open to chat</dt>
            <dd>
              <Roll n={pulse.open} />
            </dd>
          </div>
        </dl>
      </Band>

      <StartCircle
        open={making}
        onClose={() => setMaking(false)}
        onMade={(m) => {
          setMaking(false);
          nav("/live/room/" + m.id, { viewTransition: true });
        }}
      />
      <main className="wrap lv-main">
        <section id="rooms" className="lv-sec">
          <header className="lv-head">
            <p className="pl-kicker">Rooms</p>
            <h2>Pull up a seat by a lantern.</h2>
            <p>Each room is a topic. Step in, read along, and say something when you're ready. No one sees your name. The busiest circles glow first. Anyone can start one, and choose how many people it holds.</p>
            <button type="button" className="btn ghost lv-newbtn" onClick={() => setMaking(true)}>
              + Start a circle
            </button>
          </header>
          <ul className="lv-lanterns">
            {shown.map((r, i) => {
              const n = r.n;
              const full = n >= r.max;
              return (
                <li key={r.id} className={(r.hot >= 0 ? "hot" : "") + (full ? " full" : "")} style={{ "--c": r.c, "--i": i } as React.CSSProperties}>
                  <Link to={"/live/room/" + r.id} viewTransition className="lv-lantern">
                    <span className="lv-cord" aria-hidden="true" />
                    {r.hot >= 0 && <span className="lv-hot">{n > 0 && r.hot === 0 ? "Busiest now" : r.hot === 0 ? "Most visited" : "Popular"}</span>}
                    <span className="lv-glass">
                      <b>{r.name}</b>
                      <small>{r.blurb}</small>
                      <small className="lv-by">{r.starter ? "A Ventiy circle" : `Started by ${r.byPseudo}`}</small>
                      <small className={"lv-mode m-" + r.mode}>{MODE_TAG[r.mode]}</small>
                      <em>
                        {full ? (
                          <>Full · {n} of {r.max}</>
                        ) : n > 0 ? (
                          <>
                            <i className="lv-dots">{Array.from({ length: Math.min(n, 5) }, (_, k) => <i key={k} />)}</i>
                            {n} of {r.max} here
                          </>
                        ) : (
                          <>Be the first in · up to {r.max}</>
                        )}
                      </em>
                    </span>
                  </Link>
                </li>
              );
            })}
            <li className="lv-newlantern" style={{ "--c": "#f9a505", "--i": shown.length } as React.CSSProperties}>
              <button type="button" className="lv-lantern" onClick={() => setMaking(true)}>
                <span className="lv-cord" aria-hidden="true" />
                <span className="lv-glass">
                  <b>+ Light a new lantern</b>
                  <small>Start a circle for something no room covers yet. It shows on the Fireside too.</small>
                </span>
              </button>
            </li>
          </ul>
          {lanterns.length > TOP && (
            <p className="lv-more">
              <button type="button" className="btn ghost" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Show only the top " + TOP : `Show all ${lanterns.length} circles`}
              </button>
            </p>
          )}
        </section>

        <section id="linkup" className="lv-sec lv-link">
          <header className="lv-head">
            <p className="pl-kicker">Link up</p>
            <h2>One stranger. One conversation.</h2>
            <p>Pick someone who's open to chat right now, or tell us what you need and we'll pair you automatically. Either of you can end the chat at any time.</p>
          </header>

          <div className="lv-board">
            <h3>
              Open to chat now <span>{board.length}</span>
            </h3>
            {board.length === 0 ? (
              <p className="lv-board-empty">No one is waiting this minute. Press Find someone below and you'll be first on the board, so the next person can connect with you.</p>
            ) : (
              <ul>
                {board.slice(0, 12).map(({ t, good }) => (
                  <li key={t.uid} className={good ? "good" : ""} style={{ "--h": hue(t.uid) } as React.CSSProperties}>
                    <i className="lv-av">{t.pseudo.split(" ").map((w) => w[0]).join("")}</i>
                    <div>
                      <b>{t.pseudo}</b>
                      <small>
                        {t.via === "voice" ? "🎙 Voice Vent" : "💬 chat"} · {THEY[t.want][0]} · {t.topic === "Anything" ? "any topic" : t.topic} · {mins(t.at)}
                      </small>
                      {good && <em>Good match for you</em>}
                    </div>
                    <button type="button" className="btn" disabled={!me || !!joining} onClick={() => connect(t)}>
                      {joining === t.uid ? "Connecting…" : THEY[t.want][1]}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!seeking ? (
            <form
              className="lv-pick"
              onSubmit={(e) => {
                e.preventDefault();
                setNow(Date.now());
                setSeeking(Date.now());
              }}
            >
              <fieldset className="lv-wants">
                <legend>Right now…</legend>
                {WANTS.map(([w, label, sub]) => (
                  <label key={w} className={"lv-want" + (want === w ? " on" : "")}>
                    <input type="radio" name="want" value={w} checked={want === w} onChange={() => setWant(w)} />
                    <b>{label}</b>
                    <small>{sub}</small>
                  </label>
                ))}
              </fieldset>
              <fieldset className="lv-wants lv-via">
                <legend>How do you want to connect?</legend>
                {(
                  [
                    ["text", "💬 Text chat", "Type at your own pace. Nobody hears your voice."],
                    ["voice", "🎙 Voice Vent", "Talk it out inside Ventiy. Voice only: no camera, no phone number."],
                  ] as [Via, string, string][]
                ).map(([v, label, sub]) => (
                  <label key={v} className={"lv-want" + (via === v ? " on" : "")}>
                    <input type="radio" name="via" value={v} checked={via === v} onChange={() => setVia(v)} />
                    <b>{label}</b>
                    <small>{sub}</small>
                  </label>
                ))}
              </fieldset>
              <fieldset className="lv-topics">
                <legend>About</legend>
                {topics.map((t) => (
                  <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(t)}>
                    {t}
                  </button>
                ))}
              </fieldset>
              <div className="lv-go">
                <button className="btn" disabled={!me}>
                  {me ? "Find someone" : "Connecting…"}
                </button>
                <small>Be kind. No names, numbers or links. You can report or block anyone.</small>
              </div>
            </form>
          ) : (
            <div className="lv-seek" role="status">
              <div className="lv-orbs" aria-hidden="true">
                <span className="a" />
                <span className="b" />
                <span className="ring" />
              </div>
              <h3>
                {LOOKING[want]}
                {via === "voice" ? " for a Voice Vent" : ""}…
              </h3>
              <p>
                {topic === "Anything" ? "Any topic" : topic} · {waited}s
              </p>
              {waited >= 20 && (
                <div className="lv-ai-offer">
                  <p>No one's free just this second. You can keep waiting, or talk to the Ventiy AI listener while you wait. It's an AI, not a person, and it's here to listen.</p>
                  <Link className="btn ghost" to="/live/chat/ai" viewTransition>
                    Talk to the AI listener
                  </Link>
                </div>
              )}
              <button type="button" className="btn quiet" onClick={() => setSeeking(0)}>
                Stop looking
              </button>
            </div>
          )}
        </section>

        <aside className="lv-promise">
          <h3>How we keep it safe</h3>
          <ol>
            <li>
              <b>Anonymous.</b> You get a gentle nickname. Never share your real name, number or location.
            </li>
            <li>
              <b>Kind by default.</b> No links or numbers in chat, and anyone can be reported or blocked in one tap.
            </li>
            <li>
              <b>Never alone in a crisis.</b> If words suggest someone is at risk, help lines appear right in the chat.
            </li>
            <li>
              <b>Peers, not professionals.</b> For therapy, visit <Link to="/heal">the Clearing</Link>.
            </li>
          </ol>
        </aside>
      </main>
    </section>
  );
}
