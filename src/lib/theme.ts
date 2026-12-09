/* Light or dark. Light is the default; the choice is remembered in this browser. */
import { useEffect, useState } from "react";

export type Theme = "light" | "dark";
const KEY = "ventiy.theme";
export const currentTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function useTheme(): [Theme, () => void] {
  const [t, setT] = useState<Theme>(currentTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#1b1216" : "#fff7ee");
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event("ventiy-theme"));
  }, [t]);
  return [t, () => setT((x) => (x === "dark" ? "light" : "dark"))];
}
