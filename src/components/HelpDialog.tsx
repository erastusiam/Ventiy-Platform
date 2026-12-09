import { Dialog } from "./Dialog";

export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lines: [string, string][] = [
    ["Emergency (Kenya)", "999 or 112"],
    ["Kenya Red Cross, free 24 hour line", "1199"],
    ["Befrienders Kenya, emotional support", "+254 722 178 177"],
  ];
  return (
    <Dialog open={open} onClose={onClose} title="You don't have to face this alone" sub="If you or someone else is in immediate danger, call now.">
      <div className="mb">
        {lines.map(([k, v]) => (
          <a key={k} className="card" href={"tel:" + v.split(" or ")[0].replace(/\s/g, "")} style={{ textDecoration: "none" }}>
            <b>{k}</b>
            <p style={{ font: "700 24px Quicksand,sans-serif" }}>{v}</p>
          </a>
        ))}
        <p className="small muted">
          Outside Kenya, find a free line near you at <a href="https://findahelpline.com">findahelpline.com</a>.
        </p>
      </div>
    </Dialog>
  );
}
