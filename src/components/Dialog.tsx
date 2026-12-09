import { useEffect, useRef, type ReactNode } from "react";

export function Dialog({ open, onClose, title, sub, dark, children }: { open: boolean; onClose: () => void; title: string; sub?: string; dark?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={dark ? "rel" : ""} onClose={onClose}>
      <div className="mh" style={dark ? { background: "#0b1a30" } : undefined}>
        <h2>{title}</h2>
        {sub && <p style={{ color: "#c9d6e8", marginTop: 6 }}>{sub}</p>}
        <button className="x" type="button" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
