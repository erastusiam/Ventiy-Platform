/* A live pulse of the community: people online, rooms with someone in them, and people open to chat.
   Shown in the top bar on every page and in the Gathering's hero. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { live, type Person, type Ticket } from "../lib/live";
import { useMe } from "./LiveTalk";

export function usePulse() {
  const me = useMe();
  const [people, setPeople] = useState<Person[]>([]);
  const [queue, setQueue] = useState<Ticket[]>([]);
  useEffect(() => live.watchPresence(setPeople), []);
  useEffect(() => live.watchQueue(setQueue), []);
  return useMemo(() => {
    const uids = new Set(people.map((p) => p.uid));
    if (me) uids.add(me.uid);
    // Every topic room with someone in it, people-made circles included.
    const rooms = new Set(people.filter((p) => !["lobby", "linkup", "site"].includes(p.room)).map((p) => p.room));
    return { online: uids.size, rooms: rooms.size, open: queue.filter((t) => t.uid !== me?.uid).length, people, queue };
  }, [people, queue, me?.uid]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A number that rolls to its new value, so changes catch the eye. */
export function Roll({ n }: { n: number }) {
  const [v, setV] = useState(n);
  const from = useRef(n);
  useEffect(() => {
    const a = from.current;
    if (a === n) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 600);
      setV(Math.round(a + (n - a) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = n;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <b className="roll">{v}</b>;
}

export function LivePulse() {
  const p = usePulse();
  return (
    <Link to="/live" className="pulse" viewTransition title="See who's here on Talk live">
      <i />
      <Roll n={p.online} /> online
      <span>
        · <Roll n={p.rooms} /> {p.rooms === 1 ? "room" : "rooms"} live
      </span>
      {p.open > 0 && (
        <span>
          · <Roll n={p.open} /> open to chat
        </span>
      )}
    </Link>
  );
}
