/* "Start a circle": a small form, shared by the Fireside and the Gathering.
   A new circle becomes a topic people can vent into and a live room with its own chat and voice Circle. */
import { useState } from "react";
import { checkCircle, CIRCLE_HUES, createCircle, DEFAULT_MAX, MAX_MINE, MAX_RANGE, MODES, MODE_TAG, useCircles, type CircleMode, type MadeCircle } from "../lib/circles";
import { CIRCLES } from "../lib/constants";
import { ROOMS } from "../lib/live";
import { Dialog } from "./Dialog";
import { useMe } from "./LiveTalk";

export function StartCircle({ open, onClose, onMade }: { open: boolean; onClose: () => void; onMade: (c: MadeCircle) => void }) {
  const me = useMe();
  const { circles } = useCircles();
  const [name, setName] = useState("");
  const [blurb, setBlurb] = useState("");
  const [c, setC] = useState(CIRCLE_HUES[0]);
  const [max, setMax] = useState(DEFAULT_MAX);
  const [mode, setMode] = useState<CircleMode>("both");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = me ? circles.filter((x) => x.by === me.uid).length : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return setErr("Sign in first to start a circle.");
    if (mine >= MAX_MINE) return setErr(`You've started ${MAX_MINE} circles already. Keep those warm first.`);
    const bad = checkCircle(name, blurb, [...CIRCLES, ...ROOMS.map((r) => r.name), ...circles.map((x) => x.name)]);
    if (bad) return setErr(bad);
    setErr("");
    setBusy(true);
    try {
      const made = await createCircle(me, name, blurb, c, max, mode);
      setName("");
      setBlurb("");
      onMade(made);
    } catch (x) {
      setErr(x instanceof Error && x.message && !/permission|insufficient/i.test(x.message) ? x.message : "Couldn't start the circle just now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Start a circle" sub="Name a feeling or a season of life. Others can vent into it, and it gets its own live room.">
      <form className="sc-form" onSubmit={submit} style={{ "--c": c } as React.CSSProperties}>
        <div className="sc-preview" aria-hidden="true">
          <span className="sc-glow" />
          <b>{name.trim() || "Your circle"}</b>
          <small>{blurb.trim() || "One line on who it's for."}</small>
          <em>{MODE_TAG[mode]} · up to {max} people</em>
        </div>
        <label>
          Name
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="New mums, Job hunting, Long distance…" autoFocus />
        </label>
        <label>
          <span>
            Who it's for <span className="sc-opt">(optional)</span>
          </span>
          <input value={blurb} maxLength={90} onChange={(e) => setBlurb(e.target.value)} placeholder="For anyone navigating their first year of parenthood." />
        </label>
        <fieldset className="sc-mode">
          <legend>How will people meet?</legend>
          {MODES.map(([m, label, hint]) => (
            <label key={m} className={mode === m ? "on" : ""}>
              <input type="radio" name="sc-mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
              <b>{label}</b>
              <small>{hint}</small>
            </label>
          ))}
        </fieldset>
        <label className="sc-max">
          <span>
            How many people at a time? <b>{max}</b>
          </span>
          <input type="range" min={MAX_RANGE[0]} max={MAX_RANGE[1]} value={max} onChange={(e) => setMax(Number(e.target.value))} />
          <small>Everyone sees this before they join. Small circles feel closer; voice works best with 8 or fewer.</small>
        </label>
        <fieldset className="sc-hues">
          <legend>Colour of its light</legend>
          {CIRCLE_HUES.map((h) => (
            <button key={h} type="button" aria-label={"Colour " + h} aria-pressed={c === h} style={{ "--h": h } as React.CSSProperties} onClick={() => setC(h)} />
          ))}
        </fieldset>
        <p className="sc-note">You can close your circle any time from its room. Circles follow Ventiy's kindness rules, and the team can close one that breaks them.</p>
        <p className="sc-err" aria-live="polite">
          {err}
        </p>
        <div className="sc-acts">
          <button type="button" className="btn ghost" onClick={onClose}>
            Not now
          </button>
          <button className="btn hot" type="submit" disabled={busy}>
            {busy ? "Lighting it…" : "Light the circle"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
