"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import "./christmas.css";

const ChristmasContext = createContext(false);
export const useChristmas = () => useContext(ChristmasContext);

export function ChristmasSeason({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const update = () => {
      const today = new Date();
      const year = today.getFullYear();
      const month = today.getMonth();
      setActive((year === 2026 && month === 11) || (year === 2027 && month === 0 && today.getDate() <= 6));
    };
    update();
    const timer = window.setInterval(update, 60_000);
    const onVisibility = () => { if (!document.hidden) update(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);
  useEffect(() => {
    if (!active || window.location.pathname === "/amigo-secreto") return;
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]'));
    const originals = links.map((link) => ({ link, href: link.getAttribute("href") }));
    links.forEach((link) => link.setAttribute("href", "/icons/icon-navidad.png"));
    return () => originals.forEach(({ link, href }) => {
      if (href === null) link.removeAttribute("href");
      else link.setAttribute("href", href);
    });
  }, [active]);
  return <ChristmasContext.Provider value={active}>{children}</ChristmasContext.Provider>;
}

export function ChristmasLights({ className = "" }: { className?: string }) {
  const active = useChristmas();
  if (!active) return null;
  return (
    <div className={`christmas-lights ${className}`} aria-hidden="true">
      <svg viewBox="0 0 900 22" preserveAspectRatio="none" focusable="false">
        <path d="M0 3 Q225 25 450 5 Q675 25 900 3" />
        {[75, 180, 295, 405, 510, 620, 725, 835].map((x, i) =>
          <circle key={x} cx={x} cy={[9, 13, 13, 9, 9, 13, 13, 9][i]} r="3" className={i % 2 ? "christmas-bulb christmas-bulb-red" : "christmas-bulb"} />
        )}
      </svg>
    </div>
  );
}
