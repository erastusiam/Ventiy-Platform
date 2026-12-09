import { EMO } from "../lib/constants";

export function EmotionPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <div className="emos">
      {EMO.map(([e, c]) => (
        <button key={e} className="emo" type="button" style={{ ["--c" as string]: c }} aria-pressed={e === value} onClick={() => onChange(e)}>
          <i />
          {e}
        </button>
      ))}
    </div>
  );
}

export function Dot({ c, size }: { c: string; size?: number }) {
  return <span className="dot" style={{ ["--c" as string]: c, ...(size ? { width: size, height: size, display: "inline-block" } : {}) }} />;
}
