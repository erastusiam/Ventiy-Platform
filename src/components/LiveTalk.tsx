/* The shared conversation view for live rooms and one-to-one chats:
   bubbles, a composer with gentle guard rails, report and block, and crisis help when words suggest risk. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog } from "./Dialog";
import { useStore } from "../lib/store";
import { block, CARE, clean, demoUid, hasLink, MAX_MSG, type Me, type Msg } from "../lib/live";
import { CRISIS, ago } from "../lib/util";

const HUES = ["#f9a505", "#7fe3df", "#ff8a6b", "#b49cf0", "#8fd18a", "#f6a5c0", "#9cc3ff", "#ffd27a"];
export const hue = (uid: string) => HUES[[...uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];

export function useMe(): Me | null {
  const s = useStore();
  // In demo mode every browser tab is its own person, so two tabs can try a chat together.
  if (s.mode === "demo") return { uid: demoUid, pseudo: s.profile.pseudo };
  if (!s.account) return null;
  return { uid: s.account.uid, pseudo: s.profile.pseudo };
}

export function CrisisCard({ compact }: { compact?: boolean }) {
  return (
    <div className={"lv-crisis" + (compact ? " sm" : "")} role="note">
      <b>You matter, and help is a call away.</b>
      <span>
        Emergency <a href="tel:999">999</a> or <a href="tel:112">112</a> · Kenya Red Cross <a href="tel:1199">1199</a> · Befrienders Kenya <a href="tel:+254722178177">+254 722 178 177</a>
      </span>
    </div>
  );
}

/** What everyone in the chat sees when someone shares Ventiy care. */
function CareCard({ from, mine }: { from: string; mine: boolean }) {
  return (
    <div className="lv-care" role="note">
      <b>💛 {mine ? "You" : from} shared Ventiy care</b>
      <p>You matter, and you don't have to carry this alone. Ventiy has trained people who can help, today.</p>
      <div>
        <Link className="btn" to="/heal">
          Talk to a Ventiy counsellor
        </Link>
        <a className="btn ghost" href="tel:1199">
          Call Kenya Red Cross 1199
        </a>
        <a className="btn ghost" href="tel:+254722178177">
          Befrienders Kenya
        </a>
      </div>
      <small>In danger right now? Call 999 or 112.</small>
    </div>
  );
}

/* Simple client-side pacing: no more than one message a second, and eight in any 30 seconds. */
function usePace() {
  const sent = useRef<number[]>([]);
  return () => {
    const now = Date.now();
    sent.current = sent.current.filter((t) => now - t < 30_000);
    const last = sent.current[sent.current.length - 1] || 0;
    if (now - last < 1000 || sent.current.length >= 8) return false;
    sent.current.push(now);
    return true;
  };
}

export function LiveTalk({
  me,
  msgs,
  onSend,
  onReport,
  onBlock,
  closed,
  placeholder = "Say what's on your mind…",
  empty,
  typing,
}: {
  me: Me | null;
  msgs: Msg[];
  onSend: (text: string) => Promise<void> | void;
  onReport?: (m: Msg, reason: string) => Promise<void> | void;
  onBlock?: (m: Msg) => void;
  closed?: string;
  placeholder?: string;
  empty?: string;
  typing?: string;
}) {
  const s = useStore();
  const [text, setText] = useState("");
  const [warn, setWarn] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const pace = usePace();
  const risky = (m: Msg) => m.uid !== me?.uid && !m.sample && m.text !== CARE && Date.now() - m.at < 30 * 60_000 && CRISIS.test(m.text);
  const theirRisk = msgs.some(risky);
  // When someone else's words suggest risk, ask this person to refer them to Ventiy (once per message).
  const prompted = useRef(new Set<string>());
  const [care, setCare] = useState<Msg | null>(null);
  useEffect(() => {
    if (!onReport || care) return;
    const m = [...msgs].reverse().find((x) => risky(x) && !prompted.current.has(x.id));
    if (m) {
      prompted.current.add(m.id);
      setCare(m);
    }
  }, [msgs]); // eslint-disable-line react-hooks/exhaustive-deps
  const refer = async () => {
    const m = care;
    setCare(null);
    if (!m || !me) return;
    try {
      await onSend(CARE);
      await onReport?.(m, "Someone may be at risk");
      s.notify("Thank you. You shared Ventiy care and our team has been alerted.");
    } catch {
      s.notify("Couldn't send. Please share the help lines in your own words.");
    }
  };

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs.length, typing]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = clean(text);
    if (!t || !me) return;
    if (hasLink(t)) return setWarn("Links aren't allowed here, to keep everyone safe from spam and scams.");
    if (/(\+?\d[\d\s-]{8,}\d)/.test(t)) return setWarn("Please don't share phone numbers. Staying anonymous keeps you safe.");
    if (!pace()) return setWarn("Take a breath. You're sending messages very quickly.");
    setWarn("");
    if (CRISIS.test(t)) setCrisis(true);
    setText("");
    try {
      await onSend(t);
    } catch {
      setText(t);
      s.notify("Couldn't send. Check your connection and try again.");
    }
  };

  return (
    <div className="lv-talk">
      {(crisis || theirRisk) && <CrisisCard />}
      <div className="lv-msgs" ref={list} aria-live="polite">
        {msgs.length === 0 && empty && <p className="lv-empty">{empty}</p>}
        {msgs.map((m, i) => {
          const mine = m.uid === me?.uid;
          const run = i > 0 && msgs[i - 1].uid === m.uid && m.at - msgs[i - 1].at < 5 * 60_000;
          return (
            <div key={m.id} className={"lv-b" + (mine ? " mine" : "") + (run ? " run" : "")} style={{ "--h": mine ? "#01878a" : hue(m.uid) } as React.CSSProperties}>
              {!run && (
                <div className="lv-who">
                  <i />
                  <b>{mine ? "You" : m.pseudo}</b>
                  <time>{ago(m.at)}</time>
                  {m.sample && <em>sample</em>}
                </div>
              )}
              {m.text === CARE ? <CareCard from={m.pseudo} mine={mine} /> : <p>{m.text}</p>}
              {!mine && !m.sample && m.text !== CARE && (onReport || onBlock) && (
                <div className="lv-act">
                  <button type="button" aria-label="Options for this message" onClick={() => setMenu(menu === m.id ? null : m.id)}>
                    ···
                  </button>
                  {menu === m.id && (
                    <div className="lv-menu" role="menu">
                      {onReport &&
                        ["Harassment or bullying", "Spam or scam", "Sexual content", "Someone may be at risk"].map((r) => (
                          <button
                            key={r}
                            type="button"
                            role="menuitem"
                            onClick={async () => {
                              setMenu(null);
                              await onReport(m, r);
                              s.notify("Thank you. Our team will review this.");
                            }}
                          >
                            Report: {r}
                          </button>
                        ))}
                      {onBlock && (
                        <button
                          type="button"
                          role="menuitem"
                          className="bad"
                          onClick={() => {
                            setMenu(null);
                            block(m.uid);
                            onBlock(m);
                            s.notify(`${m.pseudo} is blocked. You won't see them again.`);
                          }}
                        >
                          Block {m.pseudo}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {typing && (
          <div className="lv-typing">
            <span />
            <span />
            <span /> {typing}
          </div>
        )}
      </div>
      <Dialog open={!!care} onClose={() => setCare(null)} title={`${care?.pseudo || "Someone"} may be going through something serious`} sub="Their words suggest they could be at risk. You don't have to handle this alone." dark>
        <div className="mb lv-carebox">
          <blockquote>“{care?.text}”</blockquote>
          <p>Refer them to Ventiy: they'll see a care card with a counsellor and free 24-hour help lines, and our team is alerted privately so a trained person can follow up.</p>
          <div className="lv-carebtns">
            <button type="button" className="btn" onClick={refer}>
              Refer them to Ventiy
            </button>
            <button type="button" className="btn quiet" onClick={() => setCare(null)}>
              Not now
            </button>
          </div>
          <small>Keep listening kindly. If they say they're in immediate danger, encourage them to call 999 or 112.</small>
        </div>
      </Dialog>
      {closed ? (
        <p className="lv-closed">{closed}</p>
      ) : (
        <form className="lv-compose" onSubmit={send}>
          <input
            value={text}
            maxLength={MAX_MSG}
            onChange={(e) => setText(e.target.value)}
            placeholder={me ? placeholder : "Connecting…"}
            disabled={!me}
            aria-label="Message"
          />
          <button className="btn" disabled={!me || !text.trim()}>
            Send
          </button>
          {warn && <p className="lv-warn">{warn}</p>}
        </form>
      )}
    </div>
  );
}
