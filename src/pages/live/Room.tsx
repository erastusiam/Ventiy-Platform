import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Circle } from "../../components/Circle";
import { hue, LiveTalk, useMe } from "../../components/LiveTalk";
import { countVisit, useCircles } from "../../lib/circles";
import { live, ROOMS, type Msg, type Person } from "../../lib/live";

export default function Room() {
  const { id = "" } = useParams();
  const { circles, loaded } = useCircles();
  const fixed = ROOMS.find((r) => r.id === id);
  const madeRoom = circles.find((c) => c.id === id);
  const room = fixed || (madeRoom ? { id: madeRoom.id, name: madeRoom.name, blurb: madeRoom.blurb, c: madeRoom.c } : undefined);
  const roomId = room?.id;
  const me = useMe();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [, bump] = useState(0);

  useEffect(
    () => (roomId ? live.watchRoom(roomId, setMsgs) : undefined),
    [roomId],
  );
  useEffect(() => {
    if (roomId && me) countVisit(roomId);
  }, [roomId, !!me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => live.watchPresence((p) => setPeople(p.filter((x) => x.room === id))),
    [id],
  );
  useEffect(
    () => (roomId && me ? live.enterRoom(roomId, me) : undefined),
    [roomId, me?.uid, me?.pseudo],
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
          <p className="pl-kicker">Live room</p>
          <h1>{room.name}</h1>
          <p className="lead">{room.blurb}</p>
        </div>
      </div>
      <main className="wrap lv-roomgrid">
        <div className="lv-roommain">
          <Circle room={room.id} roomName={room.name} me={me} />
          <LiveTalk
            me={me}
            msgs={msgs}
            onSend={(t) => live.sendRoom(room.id, me!, t)}
            onReport={(m, r) => live.report("room:" + room.id, m, me!, r)}
            onBlock={() => bump((n) => n + 1)}
            placeholder={`Say something to the ${room.name.toLowerCase()} room…`}
            empty="It's quiet in here. Say hello, someone may be reading."
          />
        </div>
        <aside className="lv-side">
          <h3>
            Here now <span>{here.length}</span>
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
        </aside>
      </main>
    </section>
  );
}
