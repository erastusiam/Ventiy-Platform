import { useEffect, useRef, useState } from "react";
import { type Clip as ClipT, sized, srcSet } from "../lib/media";

/* A short, muted, looping video that only downloads and plays while it is on screen.
   The still photo shows first, stays if the video can't load, and is all that shows
   for people who prefer reduced motion. */
export function Clip({ c, sizes, className }: { c: ClipT; sizes: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [ok, setOk] = useState(false);
  const [i, setI] = useState(0);
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduce || !box.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        const v = vid.current;
        if (!v) return;
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(box.current);
    return () => io.disconnect();
  }, [reduce]);

  const p = c.poster;
  return (
    <div className={"clip " + (ok ? "playing " : "") + (className || "")} ref={box}>
      <img src={sized(p.src, 1200)} srcSet={srcSet(p.src)} sizes={sizes} alt={p.alt} loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
      {near && i < c.src.length && (
        <video
          key={i}
          ref={vid}
          src={c.src[i]}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden="true"
          onPlaying={() => setOk(true)}
          onError={() => setI(i + 1)}
        />
      )}
    </div>
  );
}
