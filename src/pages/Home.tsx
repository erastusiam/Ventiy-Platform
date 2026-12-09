import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { TEAM } from "../lib/constants";
import { initials } from "../lib/util";
import { Clip } from "../components/Clip";
import { CLIPS, type Clip as ClipT, HERO_VIDEO, PHOTOS, sized } from "../lib/media";
import "./home.css";

/* The homepage is one night turning into morning: the sky colour follows your scroll,
   heavy words rise like lanterns over the hero film, photos drift in with parallax,
   a pinned phone walks through vent, release and heal, and the page ends on a sunrise. */

const LANTERNS = ["I can't sleep", "Nobody sees me", "Too much pressure", "I miss her", "I'm tired of pretending", "What if I fail", "I feel stuck", "I just need a break", "Am I enough?", "Everyone expects so much"];
const WHISPERS = ["I haven't slept a full night in three months", "Everyone thinks I've made it", "I eat lunch alone and pretend to text", "First week without a panic attack", "My family needs me to be strong", "Some mornings I still reach to call her", "Today I said no, and it felt okay"];
const WHEEL: [string, string, string][] = [["Hopeful", "#f9a505", "Light is coming back in."], ["Grounded", "#01878a", "Steady, here, enough."], ["Grateful", "#d9822b", "Noticing what is good."], ["Frustrated", "#e64424", "Something matters to you."], ["Anxious", "#7b5ea7", "Your body is trying to protect you."], ["Overwhelmed", "#2d5b9a", "Too much, all at once."], ["Heavy", "#4b5d79", "Sadness asking to be seen."], ["Isolated", "#6b7f99", "Wanting to be known."]];
const SCENES: [ClipT, string, string][] = [
  [CLIPS.night, "2 a.m., wide awake", "When the house is quiet and your mind isn't, the circles are still awake too."],
  [CLIPS.journal, "Words on paper", "Six guided journal templates help you untangle a hard day, privately."],
  [CLIPS.friends, "The circle around you", "Peers who understand, and a therapist when you're ready. Healing is easier together."],
];
const LIGHT: [number, number[]][] = [[0, [255, 241, 226]], [0.25, [255, 226, 204]], [0.45, [255, 212, 196]], [0.6, [255, 228, 178]], [0.75, [255, 240, 205]], [0.88, [222, 245, 236]], [1, [255, 247, 236]]];

// Dark mode: a warm evening, from plum through ember to a deep teal night.
const DARK: [number, number[]][] = [[0, [36, 20, 28]], [0.3, [52, 24, 36]], [0.5, [70, 30, 34]], [0.65, [60, 34, 26]], [0.8, [24, 48, 48]], [1, [27, 18, 22]]];
const skyAt = (p: number) => {
  const STOPS = document.documentElement.dataset.theme === "dark" ? DARK : LIGHT;
  for (let i = 1; i < STOPS.length; i++) {
    const [a, ca] = STOPS[i - 1];
    const [b, cb] = STOPS[i];
    if (p <= b) return ca.map((v, k) => Math.round(v + (cb[k] - v) * ((p - a) / (b - a))));
  }
  return STOPS[STOPS.length - 1][1];
};

const CREDITS = [...Object.values(CLIPS), ...Object.values(PHOTOS)].filter((p, i, a) => a.findIndex((q) => q.by === p.by) === i);

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function arc(i: number, n: number) {
  const R = 230, r0 = 120, c = 240;
  const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n + 0.02, a1 = a0 + (2 * Math.PI) / n - 0.04;
  const p = (r: number, a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(R, a0)}A${R} ${R} 0 0 1 ${p(R, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
}

export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  const feelRef = useRef<HTMLElement>(null);
  const [emo, setEmo] = useState(0);
  const [picked, setPicked] = useState(false);
  const [screen, setScreen] = useState(0);
  const [breath, setBreath] = useState(["Breathe in for 4", "In"]);
  const reduce = useMemo(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 110 }, () => ({ x: r() * 1000, y: r() * 640, s: r() * 1.5 + 0.3, o: r() * 0.6 + 0.25, d: 3 + r() * 5 }));
  }, []);
  const lanterns = useMemo(() => {
    const r = rng(11);
    return LANTERNS.map((w, i) => ({ w, left: 4 + r() * 58, dur: 16 + r() * 10, delay: i * 2.3 }));
  }, []);

  // Scroll: sky colour, phone screen, parallax, feeling tint.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const steps = Array.from(el.querySelectorAll<HTMLElement>(".c-step"));
    const pars = Array.from(el.querySelectorAll<HTMLElement>("[data-par]"));
    let raf = 0;
    const paint = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const c = skyAt(max > 0 ? Math.min(1, scrollY / max) : 0);
      const lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
      el.style.setProperty("--sky", `rgb(${c.join(",")})`);
      el.style.setProperty("--ink", lum > 0.55 ? "#0b2243" : "#fff1e4");
      el.style.setProperty("--soft", lum > 0.55 ? "#5a4450" : "#e8cfc4");
      let act = 0;
      steps.forEach((s, i) => {
        if (s.getBoundingClientRect().top < innerHeight * 0.6) act = i;
      });
      setScreen(act);
      if (!reduce)
        pars.forEach((p) => {
          const b = p.parentElement!.getBoundingClientRect();
          if (b.bottom < -200 || b.top > innerHeight + 200) return;
          const k = Number(p.dataset.par) || 0.12;
          p.style.transform = `translate3d(0,${((b.top + b.height / 2 - innerHeight / 2) * -k).toFixed(1)}px,0) scale(1.18)`;
        });
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    paint();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    addEventListener("ventiy-theme", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
      removeEventListener("ventiy-theme", on);
      cancelAnimationFrame(raf);
    };
  }, [reduce]);

  // Reveal on scroll.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.classList.add("js");
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    el.querySelectorAll(".rv").forEach((n) => io.observe(n));
    const t = setTimeout(() => el.querySelectorAll(".c-hero .rv").forEach((n) => n.classList.add("in")), 80);
    return () => {
      io.disconnect();
      clearTimeout(t);
    };
  }, []);

  // Breathing orb labels, in step with the 19 s CSS animation (4 in, 7 hold, 8 out).
  useEffect(() => {
    if (reduce) {
      setBreath(["Breathe in for 4, hold for 7, out for 8", "Breathe"]);
      return;
    }
    const t0 = performance.now();
    const id = setInterval(() => {
      const t = ((performance.now() - t0) / 1000) % 19;
      const next = t < 4 ? ["Breathe in for 4", "In"] : t < 11 ? ["Hold for 7", "Hold"] : ["Breathe out for 8", "Out"];
      setBreath((b) => (b[0] === next[0] ? b : next));
    }, 250);
    return () => clearInterval(id);
  }, [reduce]);

  const pick = (i: number) => {
    setEmo(i);
    setPicked(true);
  };
  const e = WHEEL[emo];

  return (
    <div className="cine" ref={root}>
      {/* Hero: a film of friends at sunset under a night veil, with heavy words rising away */}
      <header className="c-hero">
        <div className="c-film" aria-hidden="true">
          {reduce ? (
            <img src={sized(PHOTOS.nairobi.src, 1800)} alt="" />
          ) : (
            <video autoPlay muted loop playsInline preload="metadata" poster={sized(PHOTOS.nairobi.src, 1600)}>
              <source src={HERO_VIDEO.src} type="video/mp4" />
            </video>
          )}
        </div>
        <div className="c-veil" aria-hidden="true" />
        <svg className="c-stars" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {stars.map((s, i) => (
            <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.s.toFixed(2)} fill="#fff" opacity={s.o.toFixed(2)} style={{ animationDuration: `${s.d.toFixed(1)}s` }} />
          ))}
        </svg>
        {!reduce && (
          <div className="c-lanterns" aria-hidden="true">
            {lanterns.map((l) => (
              <span key={l.w} className="c-lan" style={{ left: `${l.left.toFixed(1)}%`, animationDuration: `${l.dur.toFixed(1)}s`, animationDelay: `${l.delay}s` }}>
                {l.w}
              </span>
            ))}
          </div>
        )}
        <div className="cw">
          <p className="c-kicker rv">Together · Grow · Impact</p>
          <h1 className="rv">Some feelings are too heavy to carry alone.</h1>
          <p className="c-lead rv d1">Ventiy is a safe, anonymous place to say what you really feel, let it go, and slowly feel lighter. Peers who understand, gentle AI insight, and real therapists when you need more.</p>
          <div className="c-acts rv d2">
            <Link viewTransition className="c-btn hot" to="/vent">
              Start venting anonymously
            </Link>
            <a className="c-btn line" href="#how">
              See how it works
            </a>
          </div>
          <div className="c-cue rv d3">
            <i />
            Scroll, and let the day get lighter
          </div>
        </div>
      </header>

      <section className="c-whispers" aria-label="Things people carry">
        <div className="c-track">
          {[...WHISPERS, ...WHISPERS].map((w, i) => (
            <span key={i} aria-hidden={i >= WHISPERS.length}>
              “{w}”
            </span>
          ))}
        </div>
        <p className="c-note">Sample words, written to show the kind of things people share.</p>
      </section>

      {/* Scrollytelling: the phone stays pinned while the three steps scroll past */}
      <section className="c-story" id="how">
        <div className="cw">
          <div className="c-steps">
            <article className="c-step rv">
              <span className="k">Vent</span>
              <h2>Say it, without anyone knowing it's you.</h2>
              <p>Post under a gentle pseudonym in moderated circles: stress, grief, family, campus life, late-night thoughts. No names, no judgment, no trolls.</p>
              <ul>
                <li>Anonymous by design</li>
                <li>Topic circles that get it</li>
                <li>Hugs and replies from real peers</li>
              </ul>
            </article>
            <article className="c-step rv">
              <span className="k">Release</span>
              <h2>Watch heavy words turn to light.</h2>
              <p>Ventiy reads the feeling in your words and reflects it back kindly, names thinking traps, and offers one small step. Or burn a thought away; it's never saved.</p>
              <ul>
                <li>AI reflections, not diagnoses</li>
                <li>Every emotion has a colour</li>
                <li>Release a thought, then it's gone</li>
              </ul>
            </article>
            <article className="c-step rv">
              <span className="k">Heal</span>
              <h2>Grow, one morning at a time.</h2>
              <p>Journal with guided templates, breathe through a hard moment, watch your good days add up, and book a licensed therapist or an affordable group session.</p>
              <ul>
                <li>Six guided journal templates</li>
                <li>Group sessions from KES 800</li>
                <li>Breathing exercises, any time</li>
              </ul>
            </article>
          </div>
          <div className="c-pin" aria-hidden="true">
            <div className="c-phone">
              <div className="c-notch" />
              <div className="c-scr">
                <div className={"c-screen" + (screen === 0 ? " on" : "")}>
                  <h4>Stress circle</h4>
                  <span className="c-chip">128 people here now</span>
                  <div className="c-bub" style={{ background: "#2d5b9a", color: "#fff" }}>
                    <b>Quiet Acacia</b>
                    <br />
                    Deadlines everywhere and I can't switch my brain off. I just needed to say it somewhere.
                  </div>
                  <div className="c-row">
                    <span className="c-chip">Warm hug 42</span>
                    <span className="c-chip">You're not alone 67</span>
                    <span className="c-chip">Listening 51</span>
                  </div>
                  <div className="c-bub" style={{ background: "#eef3f8" }}>
                    <b>Midnight River</b>
                    <br />
                    Same here. You're not the only one awake.
                  </div>
                </div>
                <div className={"c-screen" + (screen === 1 ? " on" : "")}>
                  <h4>Ventiy noticed</h4>
                  <div className="c-aura" />
                  <span className="c-chip">Anxious · intensity 4 of 5</span>
                  <div className="c-bub" style={{ background: "#fff4e6" }}>
                    <b style={{ color: "#c8371a" }}>Catastrophising</b>
                    <br />
                    "I'll lose everything." Try: one hard week doesn't decide my whole future.
                  </div>
                  <div className="c-bub" style={{ background: "#e3f6f5" }}>
                    <b style={{ color: "#01787a" }}>Body reset</b>
                    <br />
                    In for 4, hold for 7, out for 8.
                  </div>
                </div>
                <div className={"c-screen" + (screen === 2 ? " on" : "")}>
                  <h4>Your week</h4>
                  <div className="c-pal">
                    <i style={{ background: "#0f8b8d" }} />
                    <i style={{ background: "#f26a21" }} />
                    <i style={{ background: "#f5b52e" }} />
                    <i style={{ background: "#4b5563" }} />
                  </div>
                  <span className="c-chip">4 good days this week</span>
                  <div className="c-bub" style={{ background: "#eef3f8" }}>
                    <b>Gratitude journal</b>
                    <br />
                    Three small moments of joy today: sunrise walk, chai with Mum, a friend's message.
                  </div>
                  <div className="c-bub" style={{ background: "#01878a", color: "#fff" }}>
                    <b>Group session · Tuesday</b>
                    <br />
                    Overcoming burnout · KES 850
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-bleed parallax: home */}
      <section className="c-band" aria-label="Made in Nairobi">
        <div className="c-par" data-par="0.14">
          <Clip c={CLIPS.nairobi} sizes="100vw" />
        </div>
        <div className="c-band-veil" />
        <div className="cw">
          <h2 className="rv">Built in Nairobi, for young people across Africa.</h2>
          <p className="rv d1">Care that understands matatus, exam season, family duty and the pressure to stay strong. In English and Swahili, at prices that make sense here.</p>
        </div>
      </section>

      <section className="c-feel" id="feel" ref={feelRef} style={{ backgroundColor: picked ? e[1] + "44" : undefined }}>
        <div className="cw">
          <div>
            <h2 className="rv">Every feeling has a colour.</h2>
            <p className="c-p rv d1">Naming a feeling softens it. In Ventiy you check in with colour instead of clinical words, and see how your days are really going. Tap a feeling.</p>
            <div className="c-emobtns rv d2">
              {WHEEL.map((w, i) => (
                <button key={w[0]} type="button" aria-pressed={i === emo} onClick={() => pick(i)}>
                  {w[0]}
                </button>
              ))}
            </div>
          </div>
          <div className="c-wheel rv">
            <svg viewBox="0 0 480 480" aria-hidden="true">
              {WHEEL.map((w, i) => (
                <path key={w[0]} d={arc(i, WHEEL.length)} fill={w[1]} className={i === emo ? "on" : ""} onClick={() => pick(i)} />
              ))}
            </svg>
            <div className="c-mid">
              <div>
                <b>{e[0]}</b>
                <span>{e[2]}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="c-scenes">
        <div className="cw">
          <header>
            <h2 className="rv">Made for the moments no one sees.</h2>
            <p className="rv d1">The 2 a.m. scroll. The matatu ride home with a tight chest. The family table where you smile anyway. Ventiy is there for those moments, in your pocket.</p>
          </header>
          <div className="c-rail">
            {SCENES.map(([p, t, s], i) => (
              <figure key={t} className={`c-scene rv d${i}`}>
                <div className="c-par" data-par="0.08">
                  <Clip c={p} sizes="(max-width: 900px) 92vw, 32vw" />
                </div>
                <figcaption>
                  <b>{t}</b>
                  <span>{s}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="c-care" id="care">
        <div className="cw">
          <div>
            <h2 className="rv">When you're ready for more, care is close.</h2>
            <p className="c-p rv d1">Ventiy bridges the gap between letting it out and getting support. Licensed, culturally aware professionals, at prices that make sense here.</p>
            <div className="c-offers">
              <Link viewTransition to="/heal" className="c-offer rv d1" style={{ ["--c" as string]: "#01878a" }}>
                <i>1</i>
                <div>
                  <b>Small group sessions</b>
                  <span>8 to 12 people, led by a licensed professional, for far less than a solo session.</span>
                </div>
              </Link>
              <Link viewTransition to="/heal" className="c-offer rv d2" style={{ ["--c" as string]: "#e64424" }}>
                <i>2</i>
                <div>
                  <b>One-on-one therapy</b>
                  <span>Private virtual sessions in English and Swahili.</span>
                </div>
              </Link>
              <Link viewTransition to="/journal" className="c-offer rv d3" style={{ ["--c" as string]: "#7b5ea7" }}>
                <i>3</i>
                <div>
                  <b>Guided tools, any time</b>
                  <span>Breathing, CBT worry checks, gratitude and sleep journals.</span>
                </div>
              </Link>
            </div>
          </div>
          <div className="c-carepic rv">
            <div className="c-photo">
              <div className="c-par" data-par="0.08">
                <Clip c={CLIPS.therapy} sizes="(max-width: 900px) 92vw, 44vw" />
              </div>
            </div>
            <div className="c-breathe">
              <div className="c-orb">{breath[1]}</div>
              <p role="status">{breath[0]}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="c-team" id="team">
        <div className="cw">
          <h2 className="rv">The people holding the circle.</h2>
          <p className="c-p rv d1">Technologists, a designer, a data analyst and a practising psychologist, building care that feels local.</p>
          <div className="c-tg">
            {TEAM.map((t, i) => (
              <div className={`c-mem rv d${i % 4}`} key={t[0]}>
                <div className="c-av" style={{ ["--c" as string]: t[2] }}>
                  {initials(t[0])}
                </div>
                <b>{t[0]}</b>
                <span>{t[1]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The page ends at sunrise */}
      <section className="c-cta" id="join">
        <div className="c-par" data-par="0.16">
          <Clip c={CLIPS.sunrise} sizes="100vw" />
        </div>
        <div className="c-cta-veil" />
        <div className="cw">
          <h2 className="rv">It's morning somewhere in you.</h2>
          <p className="rv d1">Join the first Ventiy circles. Anonymous, free to start, and built for young people across Africa.</p>
          <div className="c-acts rv d2">
            <Link viewTransition className="c-btn hot" to="/vent">
              Start venting anonymously
            </Link>
            <Link viewTransition className="c-btn light" to="/heal">
              Find a therapist
            </Link>
          </div>
        </div>
      </section>

      <p className="c-credits">
        Videos from Pexels and fallback photos from Unsplash, by{" "}
        <a href={HERO_VIDEO.link} target="_blank" rel="noreferrer">
          {HERO_VIDEO.by}
        </a>
        {", "}
        {CREDITS.map((p, i, a) => (
          <span key={p.link}>
            <a href={p.link} target="_blank" rel="noreferrer">
              {p.by}
            </a>
            {i < a.length - 1 ? ", " : "."}
          </span>
        ))}{" "}
        People shown are models, not Ventiy users.
      </p>
    </div>
  );
}
