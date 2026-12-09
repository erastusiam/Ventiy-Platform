import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Circle } from "../../components/Circle";
import { hue, LiveTalk, useMe } from "../../components/LiveTalk";
import { allCircles, closeCircle, MODE_TAG, countVisit, useCircles } from "../../lib/circles";
import { useStore } from "../../lib/store";
import { live, ROOMS, type Msg, type Person } from "../../lib/live";

export default function Room() {
  const { id = "" } = useParams();
  const { circles, loaded } = useCircles();
  const legacy = ROOMS.find((r) => r.id === id);
  const room = allCircles(circles).find((c) => c.id === id) || (legacy ? { ...legacy, by: "", byPseudo: "Ventiy", at: 0, max: 30, mode: "both" as const, starter: true } : undefined);
  const roomId = room?.id;
  const me = useMe();
  const s = useStore();
  const nav = useNavigate();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [seen, setSeen] = useState(false);
  const [admit, setAdmit] = useState<boolean | null>(null);
  const [closing, setClosing] = useState(0); // 0 idle, 1 asking, 2 closing
  const [, bump] = useState(0);
  const others = people.filter((p) => p.uid !== me?.uid);
  const mine = !!room && !!me && !room.starter && room.by === me.uid;
  // Decide once, when we first see who's here, whether there's space for me.
  useEffect(() => {
    if (room && seen && admit === null) setAdmit(mine || others.length < room.max);
  }, [room, seen, admit, mine, others.length]);

  useEffect(
    () => (roomId ? live.watchRoom(roomId, setMsgs) : undefined),
    [roomId],
  );
  useEffect(() => {
    if (roomId && me) countVisit(roomId);
  }, [roomId, !!me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () =>
      live.watchPresence((p) => {
        setPeople(p.filter((x) => x.room === id));
        setSeen(true);
      }),
    [id],
  );
  useEffect(
    () => (roomId && me && admit ? live.enterRoom(roomId, me) : undefined),
    [roomId, me?.uid, me?.pseudo, admit],
  ); // eslint-disable-line react-hooks/exhaustive-deps

  if (!room)
    return (
      <section className="place place-gathering">
        <main className="wrap lv-main" style={{ paddingTop: 140 }}>
          <h1>{loaded ? "That room doesn't exist, or it was closed." : "Finding the room…"}</h1>
          <Link className="btn" to="/live">
            Back to the Gathering
          </Link>
        </main>
      </section>
    );

  if (admit === false)
    return (
      <section className="place place-gathering" style={{ "--c": room.c } as React.CSSProperties}>
        <main className="wrap lv-main lv-full" style={{ paddingTop: 140 }}>
          <p className="pl-kicker">{room.name}</p>
          <h1>This circle is full right now.</h1>
          <p className="lead">
            It holds up to {room.max} people and {others.length} are here. Someone may leave soon, or you can find another circle.
          </p>
          <div className="lv-hero-cta">
            <button className="btn" type="button" onClick={() => setAdmit(null)}>
              Try again
            </button>
            <Link className="btn ghost" to="/live" viewTransition>
              See other circles
            </Link>
          </div>
        </main>
      </section>
    );

  const close = async () => {
    if (closing === 0) return setClosing(1);
    setClosing(2);
    try {
      await closeCircle(room.id);
      s.notify(`"${room.name}" is closed. Thank you for holding space.`);
      nav("/live", { viewTransition: true });
    } catch {
      s.notify("Couldn't close the circle just now. Please try again.");
      setClosing(0);
    }
  };

  const here = [
    ...new Map(
      [...people, ...(me ? [{ ...me, room: id }] : [])].map((p) => [p.uid, p]),
    ).values(),
  ];

  return (
    <section
      className="place place-gathering lv-room"
      style={{ "--c": room.c } as React.CSSProperties}
    >
      <div className="lv-roomtop">
        <div className="wrap">
          <Link to="/live" viewTransition className="lv-back">
            ← All rooms
          </Link>
          <p className="pl-kicker">{room.starter ? "A Ventiy circle" : `Circle started by ${room.byPseudo}`}</p>
          <h1>{room.name}</h1>
          <p className="lead">{room.blurb}</p>
          <p className="lv-cap">
            <b>{here.length}</b> of {room.max} here · {MODE_TAG[room.mode]}
          </p>
        </div>
      </div>
      <main className="wrap lv-roomgrid">
        <div className="lv-roommain">
          {room.mode !== "chat" && <Circle room={room.id} roomName={room.name} me={me} />}
          {room.mode === "voice" ? (
            <p className="lv-modenote">This is a voice-only circle. Join the Circle above to talk. If voice won't connect on your network, try Wi-Fi, or find a chat circle.</p>
          ) : (
          <LiveTalk
            me={me}
            msgs={msgs}
            onSend={(t) => live.sendRoom(room.id, me!, t)}
            onReport={(m, r) => live.report("room:" + room.id, m, me!, r)}
            onBlock={() => bump((n) => n + 1)}
            placeholder={`Say something to the ${room.name.toLowerCase()} room…`}
            empty="It's quiet in here. Say hello, someone may be reading."
          />
          )}
        </div>
        <aside className="lv-side">
          <h3>
            Here now <span>{here.length} / {room.max}</span>
          </h3>
          <ul className="lv-people">
            {here.slice(0, 30).map((p) => (
              <li
                key={p.uid}
                style={
                  {
                    "--h": p.uid === me?.uid ? "#01878a" : hue(p.uid),
                  } as React.CSSProperties
                }
              >
                <i />
                {p.uid === me?.uid ? `${p.pseudo} (you)` : p.pseudo}
              </li>
            ))}
          </ul>
          <h3>Room rules</h3>
          <ul className="lv-rules">
            <li>Listen first. Advice only if someone asks.</li>
            <li>No names, numbers, links or locations.</li>
            <li>No judging, no fixing, no preaching.</li>
            <li>Report anything that feels off. Tap ··· on a message.</li>
          </ul>
          <Link className="btn ghost" to="/live#linkup" viewTransition>
            Want one to one? Link up
          </Link>
          {mine && (
            <div className="lv-owner">
              <h3>Your circle</h3>
              <p>{closing === 1 ? "Close it for everyone? Messages stay hidden and it leaves both pages." : "You started this circle. You can close it any time."}</p>
              <div>
                <button className="btn hot" type="button" onClick={close} disabled={closing === 2}>
                  {closing === 0 ? "Close this circle" : closing === 1 ? "Yes, close it" : "Closing…"}
                </button>
                {closing === 1 && (
                  <button className="btn quiet" type="button" onClick={() => setClosing(0)}>
                    Keep it open
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>
      </main>
    </section>
  );
}
