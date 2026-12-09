import type { ReactNode } from "react";

export function Band({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={"band " + (className || "")}>
      <img className="ring" src="/mark.png" alt="" />
      <div className="wrap">{children}</div>
    </div>
  );
}
