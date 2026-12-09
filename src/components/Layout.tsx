import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useTheme } from "../lib/theme";
import { useStore } from "../lib/store";
import { initials } from "../lib/util";
import { Gate } from "./Gate";
import { HelpDialog } from "./HelpDialog";
import { LivePulse } from "./LivePulse";
import { useMe } from "./LiveTalk";
import { live } from "../lib/live";
import { ReleaseDialog } from "./ReleaseDialog";
import { Soundscape } from "./Soundscape";

const NAV = [
  ["/", "Home"],
  ["/vent", "Venting"],
  ["/live", "Talk live"],
  ["/insights", "AI insights"],
  ["/heal", "Therapy and heal"],
  ["/journal", "Mood journal"],
] as const;

export function Layout() {
  const s = useStore();
  const [theme, toggleTheme] = useTheme();
  const [help, setHelp] = useState(false);
  const [rel, setRel] = useState(false);
  const loc = useLocation();
  const me = useMe();
  // Count this visitor as online for the live pulse, wherever they are on the site.
  useEffect(() => (me ? live.online(me) : undefined), [me?.uid, me?.pseudo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!loc.hash) window.scrollTo(0, 0);
  }, [loc.pathname, loc.hash]);
  return (
    <>
      <div className="crisis">
        <span>Ventiy is a peer support space, not an emergency service.</span>
        <LivePulse />
        <button type="button" onClick={() => setHelp(true)}>
          Crisis helplines and resources
        </button>
      </div>
      {s.mode === "demo" && <div className="banner">Demo mode: data stays in this browser until Firebase is connected.</div>}
      <header className="top">
        <div className="bar">
          <Link className="brand" to="/" viewTransition>
            <img src="/mark.png" alt="" />
            ventiy
          </Link>
          <nav className="tabs" aria-label="Main">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/"} viewTransition>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="tools">
            <button className="theme-sw" type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}>
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <Soundscape />
            <button className="btn hot" type="button" onClick={() => setRel(true)}>
              ✦ <span>Release a thought</span>
            </button>
            <Link className="me" to="/sanctuary" title="Your sanctuary" viewTransition>
              {initials(s.profile.pseudo)}
            </Link>
          </div>
        </div>
      </header>
      <Gate>
        <Outlet context={{ openRelease: () => setRel(true) }} />
      </Gate>
      <footer>
        <div className="wrap">
          <span>
            <b style={{ font: "700 18px Quicksand,sans-serif", color: "#fff" }}>ventiy</b> · Vent, release, heal
          </span>
          <span>
            <a href="https://www.ventiysolutions.org">www.ventiysolutions.org</a> · <a href="mailto:info@ventiysolutions.org">info@ventiysolutions.org</a> · WhatsApp 0702 208 093
          </span>
          <span>
            <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · © {new Date().getFullYear()} Ventiy Solutions
          </span>
        </div>
      </footer>
      <HelpDialog open={help} onClose={() => setHelp(false)} />
      <ReleaseDialog open={rel} onClose={() => setRel(false)} />
      <div className={"toast" + (s.toast ? " on" : "")} role="status">
        {s.toast}
      </div>
    </>
  );
}
