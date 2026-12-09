import { useMemo, type ReactNode } from "react";
import { CLIPS } from "../lib/media";
import { Clip } from "./Clip";

/* Every page is a place on the journey from a heavy night to a lighter morning.
   Band draws that place behind the page title. */
export type Place = "fireside" | "lake" | "sky" | "notebook" | "clearing" | "sanctuary" | "gathering";

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function Stars({ n, seed, h = 600 }: { n: number; seed: number; h?: number }) {
  const st = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, () => ({ x: r() * 1000, y: r() * h, s: r() * 1.4 + 0.3, o: r() * 0.6 + 0.3, d: 3 + r() * 5 }));
  }, [n, seed, h]);
  return (
    <svg className="pl-stars" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {st.map((s, i) => (
        <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.s.toFixed(2)} fill="#fff" opacity={s.o.toFixed(2)} style={{ animationDuration: `${s.d.toFixed(1)}s` }} />
      ))}
    </svg>
  );
}

const CIRCLE = ["#01878a", "#e64424", "#f9a505", "#2d5b9a", "#7b5ea7", "#d9822b"];

function Fireside() {
  const embers = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 22 }, () => ({ x: -40 + r() * 80, d: 3 + r() * 4, delay: r() * 6, s: 2 + r() * 3, drift: -30 + r() * 60 }));
  }, []);
  return (
    <>
      <Stars n={90} seed={3} h={560} />
      <div className="pl-fire" aria-hidden="true">
        <div className="pl-glow" />
        {/* the circle of people from the Ventiy mark, sitting around the fire */}
        <svg className="pl-ring" viewBox="-200 -90 400 180">
          {CIRCLE.map((c, i) => {
            const a = Math.PI + (i * Math.PI) / (CIRCLE.length - 1);
            const x = Math.cos(a) * 160, y = Math.sin(a) * -34 + 40;
            return (
              <g key={c} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={0.95}>
                <circle cx="0" cy="-34" r="11" fill={c} />
                <path d="M-16 6 C-18 -14 -12 -24 0 -24 C12 -24 18 -14 16 6Z" fill={c} />
              </g>
            );
          })}
        </svg>
        <svg className="pl-flames" viewBox="-60 -120 120 140">
          <path className="f1" d="M0 10 C-34 4 -40 -30 -18 -58 C-14 -36 -4 -40 -6 -66 C10 -50 22 -76 18 -104 C44 -76 46 -30 30 -6 C24 6 12 10 0 10Z" fill="#e64424" />
          <path className="f2" d="M0 10 C-22 6 -26 -20 -10 -40 C-6 -24 4 -28 2 -50 C18 -34 26 -16 18 0 C14 8 8 10 0 10Z" fill="#f9a505" />
          <path className="f3" d="M0 10 C-10 8 -12 -6 -4 -18 C0 -10 6 -12 6 -24 C14 -12 14 2 8 8 C6 10 2 10 0 10Z" fill="#fff3cf" />
          <rect x="-40" y="6" width="80" height="10" rx="5" fill="#5a3422" transform="rotate(-10)" />
          <rect x="-40" y="6" width="80" height="10" rx="5" fill="#4a2a1b" transform="rotate(12)" />
        </svg>
        {embers.map((e, i) => (
          <i key={i} className="pl-ember" style={{ left: `calc(50% + ${e.x.toFixed(0)}px)`, width: e.s, height: e.s, animationDuration: `${e.d.toFixed(1)}s`, animationDelay: `${e.delay.toFixed(1)}s`, ["--dx" as string]: `${e.drift.toFixed(0)}px` }} />
        ))}
      </div>
    </>
  );
}

function Lake() {
  return (
    <>
      <Stars n={70} seed={9} h={520} />
      <div className="art-lake" aria-hidden="true">
        <div className="pl-moon" />
        <div className="pl-water">
          <div className="pl-reflect">
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${(i * 0.37).toFixed(2)}s`, width: `${90 - i * 7}%` }} />
            ))}
          </div>
          {[0, 1, 2].map((i) => (
            <span key={i} className="pl-ripple" style={{ animationDelay: `${i * 2.2}s` }} />
          ))}
        </div>
      </div>
    </>
  );
}

function Sky({ colors }: { colors: string[] }) {
  const cs = colors.length ? colors : ["#0b2243", "#2d5b9a", "#7b5ea7", "#e64424", "#f9a505"];
  return (
    <div className="art-sky" aria-hidden="true">
      <div className="pl-paint" style={{ background: `linear-gradient(180deg, ${cs.join(", ")})` }} />
      <div className="pl-cloud c1" />
      <div className="pl-cloud c2" />
      <div className="pl-cloud c3" />
      <svg className="pl-hills" viewBox="0 0 1440 200" preserveAspectRatio="none">
        <path d="M0 140 C200 90 380 130 560 110 S900 70 1100 120 S1340 100 1440 110 V200 H0Z" fill="rgba(7,26,51,.55)" />
        <path d="M0 170 C260 140 420 180 700 155 S1180 140 1440 165 V200 H0Z" fill="rgba(7,26,51,.8)" />
        <g fill="rgba(7,26,51,.85)">
          <path d="M1120 165 l5 -50 l5 50z" />
          <ellipse cx="1125" cy="116" rx="40" ry="9" />
        </g>
      </svg>
    </div>
  );
}

function Notebook() {
  return (
    <div className="pl-paper" aria-hidden="true">
      <span className="pl-tape" />
      <span className="pl-ring-stain" />
      <svg className="pl-sprig" viewBox="0 0 120 160">
        <path d="M60 155 C58 110 62 60 70 10" stroke="#01878a" strokeWidth="3" fill="none" />
        {[30, 55, 80, 105, 130].map((y, i) => (
          <ellipse key={y} cx={i % 2 ? 78 : 50} cy={y} rx="16" ry="7" fill="#01878a" opacity=".55" transform={`rotate(${i % 2 ? -30 : 30} ${i % 2 ? 78 : 50} ${y})`} />
        ))}
      </svg>
    </div>
  );
}

function Clearing() {
  return (
    <div className="art-clearing" aria-hidden="true">
      <Clip c={CLIPS.group} sizes="100vw" />
      <div className="pl-rays" />
    </div>
  );
}

function Sanctuary() {
  return (
    <>
      <Stars n={140} seed={21} h={900} />
      <svg className="pl-const" viewBox="0 0 400 200" aria-hidden="true">
        <polyline points="20,150 80,110 140,130 200,70 260,90 320,40 380,60" fill="none" stroke="rgba(249,165,5,.5)" strokeWidth="1.5" />
        {[[20, 150], [80, 110], [140, 130], [200, 70], [260, 90], [320, 40], [380, 60]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" fill="#f9d27a" />
        ))}
      </svg>
    </>
  );
}

/* The Gathering: strings of festoon lights over a night square, where people meet to talk. */
const BULBS = ["#f9a505", "#e64424", "#7fe3df", "#ffd27a", "#f6a5c0", "#b49cf0"];
function Gathering() {
  const strands = useMemo(() => {
    const r = rng(11);
    return [
      { y0: 60, y1: 140, sag: 170 },
      { y0: 150, y1: 40, sag: 150 },
      { y0: 230, y1: 260, sag: 120 },
    ].map((s) => {
      const pts = Array.from({ length: 19 }, (_, i) => {
        const t = i / 18;
        const x = t * 1000;
        const y = s.y0 + (s.y1 - s.y0) * t + Math.sin(Math.PI * t) * s.sag;
        return { x, y, c: BULBS[Math.floor(r() * BULBS.length)], d: r() * 4 };
      });
      return { d: "M" + pts.map((p) => `${p.x.toFixed(0)} ${p.y.toFixed(0)}`).join(" L"), pts };
    });
  }, []);
  return (
    <>
      <Stars n={70} seed={21} h={520} />
      <svg className="pl-lights" viewBox="0 0 1000 520" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {strands.map((s, k) => (
          <g key={k}>
            <path d={s.d} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="1.2" />
            {s.pts.slice(1, -1).map((p, i) => (
              <g key={i} transform={`translate(${p.x.toFixed(0)} ${(p.y + 6).toFixed(0)})`}>
                <circle r="16" fill={p.c} opacity=".18" className="halo" style={{ animationDelay: `-${p.d.toFixed(2)}s` }} />
                <circle r="4.5" fill={p.c} className="bulb" style={{ animationDelay: `-${p.d.toFixed(2)}s` }} />
              </g>
            ))}
          </g>
        ))}
      </svg>
      <div className="pl-square" aria-hidden="true" />
    </>
  );
}

export function Band({ children, className, place, kicker, colors = [] }: { children: ReactNode; className?: string; place?: Place; kicker?: string; colors?: string[] }) {
  return (
    <div className={"band " + (place ? "pl pl-" + place + " " : "") + (className || "")}>
      {place === "fireside" && <Fireside />}
      {place === "lake" && <Lake />}
      {place === "sky" && <Sky colors={colors} />}
      {place === "notebook" && <Notebook />}
      {place === "clearing" && <Clearing />}
      {place === "sanctuary" && <Sanctuary />}
      {place === "gathering" && <Gathering />}
      {!place && <img className="ring" src="/mark.png" alt="" />}
      <div className="wrap">
        {kicker && <p className="pl-kicker">{kicker}</p>}
        {children}
      </div>
    </div>
  );
}
