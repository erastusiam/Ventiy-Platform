import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CrisisCard, LiveTalk, useMe } from "../../components/LiveTalk";
import { VoiceCall } from "../../components/VoiceCall";
import { listenerReply } from "../../lib/ai";
import { useStore } from "../../lib/store";
import { block, live, type ChatMeta, type Msg } from "../../lib/live";
import { uid as newId } from "../../lib/util";

/** One-to-one chat with a matched person, or with the AI listener when id is "ai". */
export default function Chat() {
  const { id = "" } = useParams();
  return id === "ai" ? <AiChat /> : <PeerChat id={id} />;
}

function Shell({ title, sub, children, onEnd, ended }: { title: string; sub: string; children: React.ReactNode; onEnd?: () => void; ended?: boolean }) {
  return (
    <section className="place place-gathering lv-room lv-chat">
      <div className="lv-roomtop">
        <div className="wrap">
          <Link to="/live" viewTransition className="lv-back">
            ← The Gathering
          </Link>
          <p className="pl-kicker">One to one</p>
          <h1>{title}</h1>
          <p className="lead">{sub}</p>
          {onEnd && !ended && (
            <button type="button" className="btn quiet lv-end" onClick={onEnd}>
              End chat
            </button>
          )}
        </div>
      </div>
      <main className="wrap lv-chatwrap">{children}</main>
    </section>
  );
}

function PeerChat({ id }: { id: string }) {
  const me = useMe();
  const nav = useNavigate();
  const [meta, setMeta] = useState<ChatMeta | null | undefined>(undefined);
  const [msgs, setMsgs] = useState<Msg[]>([]);

  useEffect(
    () =>
      live.watchChat(id, (m, list) => {
        setMeta(m);
        setMsgs(list);
      }),
    [id],
  );

  if (meta === undefined) return <Shell title="Connecting…" sub="Opening your chat." children={null} />;
  if (!meta || (me && !meta.members.includes(me.uid)))
    return (
      <Shell title="This chat isn't available" sub="It may have ended, or it belongs to someone else.">
        <Link className="btn" to="/live#linkup">
          Find someone new
        </Link>
      </Shell>
    );

  const other = meta.members.find((u) => u !== me?.uid) || "";
  const name = meta.pseudos[other] || "Someone";
  const ended = !meta.open;
  const end = async () => {
    if (me) await live.endChat(id, me);
  };

  return (
    <Shell title={`You and ${name}`} sub={`${meta.via === "voice" ? "Voice call · " : ""}Talking about ${meta.topic === "Anything" ? "whatever's on your mind" : meta.topic.toLowerCase()}. Be gentle with each other.`} onEnd={end} ended={ended}>
      <VoiceCall chatId={id} me={me} other={other} otherName={name} open={!ended} big={meta.via === "voice"} />
      <LiveTalk
        me={me}
        msgs={msgs}
        onSend={(t) => live.sendChat(id, me!, t)}
        onReport={(m, r) => live.report("chat:" + id, m, me!, r)}
        onBlock={async () => {
          await end();
          nav("/live#linkup");
        }}
        empty={`You're connected with ${name}. Say hi, there's no wrong way to start.`}
        placeholder={`Message ${name}…`}
        closed={ended ? (meta.endedBy === me?.uid ? "You ended this chat. Thank you for showing up." : `${name} ended the chat. Thank you for being here.`) : undefined}
      />
      {ended && (
        <div className="lv-after">
          <Link className="btn" to="/live#linkup">
            Link up again
          </Link>
          <Link className="btn ghost" to="/journal">
            Write it down in your notebook
          </Link>
          {other && (
            <button type="button" className="btn quiet" onClick={() => (block(other), nav("/live"))}>
              Don't match me with {name} again
            </button>
          )}
        </div>
      )}
    </Shell>
  );
}

function AiChat() {
  const s = useStore();
  const me = useMe();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [risk, setRisk] = useState(false);
  const AI = { uid: "ventiy-ai", pseudo: "Ventiy AI listener" };

  const send = async (t: string) => {
    if (!me) return;
    const mine: Msg = { id: newId(), uid: me.uid, pseudo: me.pseudo, text: t, at: Date.now() };
    const next = [...msgs, mine];
    setMsgs(next);
    setBusy(true);
    const r = await listenerReply(
      next.map((m) => ({ who: m.uid === AI.uid ? "ai" : "me", text: m.text })),
      await s.idToken(),
    );
    setBusy(false);
    if (r.crisis) setRisk(true);
    setMsgs((l) => [...l, { id: newId(), ...AI, text: r.reply, at: Date.now() }]);
  };

  return (
    <Shell title="The AI listener" sub="This is an AI, not a person. It's here to listen while no one is free, and it can make mistakes. Nothing here is saved.">
      {risk && <CrisisCard />}
      <LiveTalk me={me} msgs={msgs} onSend={send} typing={busy ? "listening" : undefined} empty="What's on your mind? Start wherever you like." placeholder="Type to the AI listener…" />
      <div className="lv-after">
        <Link className="btn ghost" to="/live#linkup">
          Try finding a person again
        </Link>
      </div>
    </Shell>
  );
}
