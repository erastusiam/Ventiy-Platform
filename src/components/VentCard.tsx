import { useEffect, useState } from "react";
import { EC, REACTS } from "../lib/constants";
import { useStore } from "../lib/store";
import type { Reply, Vent } from "../lib/types";
import { ago } from "../lib/util";
import { Dot } from "./Emotions";

export function VentCard({ v }: { v: Vent }) {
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

  return (
    <article className="card vent" style={{ ["--c" as string]: col }}>
      <div className="vhead">
        <div className="av" style={{ ["--c" as string]: col }}>
          {(v.pseudo || "?")[0]}
        </div>
        <div className="who">
          <b>{v.pseudo}</b>
          <span className="small muted">
            {v.c} · {ago(v.createdAt)}
          </span>
        </div>
        {v.sample && <span className="sample">Example</span>}
        <span className="pill">
          <Dot c={col} />
          {v.e}
        </span>
      </div>
      <h3>{v.t}</h3>
      <p>{v.b}</p>
      {v.i && (
        <div className="ins">
          <b>Ventiy reflection</b>
          {v.i}
        </div>
      )}
      {v.crisis && (
        <div className="help">
          <b>You matter.</b> If you're thinking about harming yourself, please reach out now: Kenya Red Cross 1199, Befrienders Kenya +254 722 178 177, or 999.
        </div>
      )}
      <div className="reacts">
        {REACTS.map(([k, label]) => (
          <button key={k} className="react" type="button" aria-pressed={mine.includes(k)} onClick={() => react(k)} disabled={v.sample && s.mode === "firebase"}>
            {label} <small>{(v.counts?.[k] || 0) + (v.sample && s.mode === "demo" && mine.includes(k) ? 1 : 0)}</small>
          </button>
        ))}
        {!v.sample && (
          <button className="react" type="button" style={{ marginLeft: "auto" }} onClick={() => setOpen(!open)}>
            {v.replyCount || 0} {v.replyCount === 1 ? "voice" : "voices"}
          </button>
        )}
        {(isMine || (s.isAdmin && !v.sample)) && (
          <button className="react" type="button" onClick={() => s.deleteVent(v.id)}>
            {isMine ? "Delete" : "Remove (moderator)"}
          </button>
        )}
      </div>
      {open && (
        <div className="replies">
          {replies.length ? (
            replies.map((r) => (
              <div className="reply" key={r.id}>
                <b>{r.pseudo}</b> <span className="small muted">{ago(r.createdAt)}</span>
                <p>{r.text}</p>
              </div>
            ))
          ) : (
            <p className="small muted">No replies yet. Be the first to offer support.</p>
          )}
          <form className="rform" onSubmit={send}>
            <input maxLength={400} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Reply with kindness, as " + s.profile.pseudo} aria-label="Reply" />
            <button className="btn sm" type="submit">
              Send
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
