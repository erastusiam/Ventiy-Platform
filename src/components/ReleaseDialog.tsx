import { useState } from "react";
import { Dialog } from "./Dialog";

const MODES = [
  ["fire", "Fire burn", "Burned away. It no longer holds you."],
  ["ocean", "Ocean wash", "Washed out to sea. Breathe."],
  ["stardust", "Stardust", "Scattered into stardust. You are lighter."],
] as const;

// Nothing typed here is saved or sent anywhere.
export function ReleaseDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("fire");
  const [text, setText] = useState("");
  const [anim, setAnim] = useState("");
  const [msg, setMsg] = useState("");
  const close = () => {
    setText("");
    setMsg("");
    setAnim("");
    onClose();
  };
  const go = () => {
    if (!text.trim()) return setMsg("Type what you want to let go of first.");
    setMsg("");
    setAnim(mode);
    window.setTimeout(() => {
      setText("");
      setAnim("");
      setMsg(MODES.find((m) => m[0] === mode)![2]);
    }, 2500);
  };
  return (
    <Dialog open={open} onClose={close} dark title="Release a thought" sub="Type anything weighing on you. It is never saved or sent anywhere. When you release it, it is gone.">
      <div className="mb">
        <div className="modes">
          {MODES.map((m) => (
            <button key={m[0]} type="button" aria-pressed={mode === m[0]} onClick={() => setMode(m[0])}>
              {m[1]}
            </button>
          ))}
        </div>
        <textarea className={"release-txt " + anim} readOnly={!!anim} value={text} onChange={(e) => setText(e.target.value)} placeholder="What hurt, frustration or heavy words are you ready to let go of?" aria-label="Thought to release" />
        <p style={{ minHeight: "1.4em", color: "#f9d27a", fontWeight: 700, textAlign: "center" }} aria-live="polite">
          {msg}
        </p>
        <button className="btn hot" type="button" onClick={go} disabled={!!anim}>
          Let go
        </button>
      </div>
    </Dialog>
  );
}
