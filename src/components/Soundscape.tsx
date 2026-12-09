import { useEffect, useRef, useState } from "react";

const SOUNDS = [
  ["fire", "Fireside crackle"],
  ["rain", "Tropical rain"],
  ["ocean", "Indian Ocean waves"],
  ["wind", "Highland wind"],
  ["off", "Silence"],
] as const;
type Kind = (typeof SOUNDS)[number][0];

// Ambient sound generated in the browser with the Web Audio API, so there are no audio files to host.
export function Soundscape() {
  const [cur, setCur] = useState<Kind>("off");
  const [open, setOpen] = useState(false);
  const ac = useRef<AudioContext | null>(null);
  const nodes = useRef<AudioNode[]>([]);

  const stop = () => {
    nodes.current.forEach((n) => {
      try {
        if ("stop" in n) (n as AudioScheduledSourceNode).stop();
        n.disconnect();
      } catch {
        /* already stopped */
      }
    });
    nodes.current = [];
  };
  useEffect(() => stop, []);

  const play = (k: Kind) => {
    stop();
    setCur(k);
    setOpen(false);
    if (k === "off") return;
    const ctx = (ac.current ||= new AudioContext());
    ctx.resume();
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    let pop = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (k === "rain") d[i] = w;
      else if (k === "fire") {
        // low rumble plus sparse, quickly fading pops
        last = (last + 0.02 * w) / 1.02;
        pop = Math.random() < 0.00035 ? (Math.random() * 0.8 + 0.4) * (Math.random() < 0.5 ? -1 : 1) : pop * 0.985;
        d[i] = last * 2.2 + pop * w;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(k === "rain" ? 0.18 : k === "fire" ? 0.3 : 0.35, ctx.currentTime + 1.5);
    src.connect(f).connect(g).connect(ctx.destination);
    if (k === "fire") {
      f.type = "lowpass";
      f.frequency.value = 3200;
    } else if (k === "rain") {
      f.type = "bandpass";
      f.frequency.value = 1800;
      f.Q.value = 0.5;
    } else {
      f.type = "lowpass";
      f.frequency.value = k === "ocean" ? 700 : 450;
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = k === "ocean" ? 0.11 : 0.05;
      lg.gain.value = k === "ocean" ? 0.25 : 250;
      lfo.connect(lg).connect(k === "ocean" ? g.gain : f.frequency);
      lfo.start();
      nodes.current.push(lfo);
    }
    src.start();
    nodes.current.push(src, g);
  };

  const label = SOUNDS.find((s) => s[0] === cur)![1];
  return (
    <div className="snd">
      <button type="button" aria-pressed={cur !== "off"} aria-expanded={open} onClick={() => setOpen(!open)}>
        ♪ <span>{cur === "off" ? "Soundscape" : label}</span>
      </button>
      <div className={"sndmenu" + (open ? " open" : "")}>
        {SOUNDS.map((s) => (
          <button key={s[0]} type="button" aria-pressed={cur === s[0]} onClick={() => play(s[0])}>
            {s[1]}
          </button>
        ))}
      </div>
    </div>
  );
}
