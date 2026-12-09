import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Band } from "../../components/Band";
import { useMe } from "../../components/LiveTalk";
import { live, ROOMS, TOPICS, WANTS, type Person, type Want } from "../../lib/live";

const LOOKING: Record<Want, string> = {
  vent: "Looking for someone who can listen",
  listen: "Looking for someone who needs to be heard",
  talk: "Looking for someone to talk with",
};

export default function Lobby() {
  const me = useMe();
  const nav = useNavigate();
  const [people, setPeople] = useState<Person[]>([]);
  const [want, setWant] = useState<Want>("vent");
  const [topic, setTopic] = useState("Anything");
  const [seeking, setSeeking] = useState(0); // time we started looking, 0 when not
  const [now, setNow] = useState(Date.now());

  const loc = useLocation();
  useEffect(() => live.watchPresence(setPeople), []);
  useEffect(() => {
    if (!loc.hash) return;
    const t = window.setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(t);
  }, [loc.hash]);
  useEffect(() => (me ? live.enterRoom(seeking ? "linkup" : "lobby", me) : undefined), [me?.uid, me?.pseudo, seeking]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!seeking || !me) return;
    const stop = live.findMatch(me, topic, want, (id) => nav("/live/chat/" + id, { viewTransition: true }));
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
  const online = new Set(people.map((p) => p.uid).concat(me ? [me.uid] : [])).size;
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
          <span className="lv-online">
            <i /> {online} {online === 1 ? "person" : "people"} online now
          </span>
        </div>
      </Band>

      <main className="wrap lv-main">
        <section id="rooms" className="lv-sec">
          <header className="lv-head">
            <p className="pl-kicker">Rooms</p>
            <h2>Pull up a seat by a lantern.</h2>
            <p>Each room is a topic. Step in, read along, and say something when you're ready. No one sees your name.</p>
          </header>
          <ul className="lv-lanterns">
            {ROOMS.map((r, i) => {
              const n = count[r.id] || 0;
              return (
                <li key={r.id} style={{ "--c": r.c, "--i": i } as React.CSSProperties}>
                  <Link to={"/live/room/" + r.id} viewTransition className="lv-lantern">
                    <span className="lv-cord" aria-hidden="true" />
                    <span className="lv-glass">
                      <b>{r.name}</b>
                      <small>{r.blurb}</small>
                      <em>
                        {n > 0 ? (
                          <>
                            <i className="lv-dots">{Array.from({ length: Math.min(n, 5) }, (_, k) => <i key={k} />)}</i>
                            {n} here now
                          </>
                        ) : (
                          "Be the first in"
                        )}
                      </em>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="linkup" className="lv-sec lv-link">
          <header className="lv-head">
            <p className="pl-kicker">Link up</p>
            <h2>One stranger. One conversation.</h2>
            <p>Tell us what you need and we'll pair you with someone online who can meet you there. Either of you can end the chat at any time.</p>
          </header>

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
              <fieldset className="lv-topics">
                <legend>About</legend>
                {TOPICS.map((t) => (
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
              <h3>{LOOKING[want]}…</h3>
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
