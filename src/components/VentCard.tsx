import { useEffect, useState } from "react";
import { EC, REACTS } from "../lib/constants";
import { useStore } from "../lib/store";
import type { Reply, Vent } from "../lib/types";
import { ago } from "../lib/util";

const GLYPH: Record<string, string> = { hug: "♡", alone: "◎", heal: "✦", listen: "◉" };

export function VentCard({ v, i = 0 }: { v: Vent; i?: number }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [text, setText] = useState("");
  const mine = s.profile.reacted[v.id] || [];
  const isMine = v.authorId === s.account?.uid;
  const col = EC[v.e] || "#01878a";

  useEffect(() => (open && !v.sample ? s.watchReplies(v.id, setReplies) : undefined), [open, v.id, v.sample, s.watchReplies]);

  const react = async (kind: string) => {
    const adding = !mine.includes(kind);
    await s.react(v.id, kind);
    if (adding) s.notify("+2 colour points · support sent");
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    await s.addReply(v.id, t.slice(0, 400));
    s.notify("+2 colour points · support sent");
  };

  const total = Object.values(v.counts || {}).reduce((a, b) => a + b, 0);
  return (
    <article className="note" style={{ ["--c" as string]: col, ["--r" as string]: `${i % 2 ? 0.7 : -0.7}deg`, ["--warm" as string]: Math.min(1, total / 40).toFixed(2), animationDelay: `${Math.min(i, 8) * 70}ms` }}>
      <header className="note-feel">
        <i className="note-spark" aria-hidden="true" />
        <b>{v.e}</b>
        <span>
          {v.c} · {ago(v.createdAt)}
        </span>
        {v.sample && <em>example</em>}
      </header>
      <h3>{v.t}</h3>
      <p className="note-body">{v.b}</p>
      {v.i && (
        <blockquote className="note-ref">
          <span>✦ Ventiy noticed</span>
          {v.i}
        </blockquote>
      )}
      {v.crisis && (
        <div className="help">
          <b>You matter.</b> If you're thinking about harming yourself, please reach out now: Kenya Red Cross 1199, Befrienders Kenya +254 722 178 177, or 999.
        </div>
      )}
      <div className="note-foot">
        <span className="note-who">
          <i style={{ ["--c" as string]: col }}>{(v.pseudo || "?")[0]}</i>
          {v.pseudo}
        </span>
        <div className="note-reacts">
          {REACTS.map(([k, label]) => (
            <button key={k} className="nr" type="button" aria-pressed={mine.includes(k)} onClick={() => react(k)} disabled={v.sample && s.mode === "firebase"} title={label}>
              <span aria-hidden="true">{GLYPH[k]}</span>
              {label}
              <small>{(v.counts?.[k] || 0) + (v.sample && s.mode === "demo" && mine.includes(k) ? 1 : 0)}</small>
            </button>
          ))}
          {!v.sample && (
            <button className="nr" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
              <span aria-hidden="true">❝</span>
              {v.replyCount || 0} {v.replyCount === 1 ? "voice" : "voices"}
            </button>
          )}
          {(isMine || (s.isAdmin && !v.sample)) && (
            <button className="nr quiet" type="button" onClick={() => s.deleteVent(v.id)}>
              {isMine ? "Delete" : "Remove (moderator)"}
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="note-replies">
          {replies.length ? (
            replies.map((r) => (
              <div className="note-reply" key={r.id}>
                <b>{r.pseudo}</b> <span>{ago(r.createdAt)}</span>
                <p>{r.text}</p>
              </div>
            ))
          ) : (
            <p className="note-quiet">No replies yet. Be the first to offer warmth.</p>
          )}
          <form className="note-rform" onSubmit={send}>
            <input maxLength={400} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Reply with kindness, as " + s.profile.pseudo} aria-label="Reply" />
            <button type="submit">Send</button>
          </form>
        </div>
      )}
    </article>
  );
}
