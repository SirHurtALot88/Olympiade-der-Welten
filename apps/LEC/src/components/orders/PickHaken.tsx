"use client";

import { useEffect, useState } from "react";

/**
 * Abhak-Kästchen der Pickliste: merkt sich den Haken je Zeitraum und Karte im Browser (localStorage), damit man am Handy beim Holen aus den Ordnern
 * abhaken kann und nach einem Neuladen nichts verliert. Es ändert keine Daten in LEC.
 */
export function PickHaken({ id }: { id: string }) {
  const key = `lec.pick.${id}`;
  const [an, setAn] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- gespeicherter Zustand ist erst im Browser bekannt
      setAn(window.localStorage.getItem(key) === "1");
    } catch {
      /* ohne Speicher: Haken gelten bis zum Neuladen */
    }
  }, [key]);
  const toggle = () =>
    setAn((v) => {
      const n = !v;
      try {
        if (n) window.localStorage.setItem(key, "1");
        else window.localStorage.removeItem(key);
      } catch {
        /* nicht speicherbar */
      }
      return n;
    });
  return (
    <button type="button" className={`bst-num bst-haken${an ? " an" : ""}`} aria-pressed={an} aria-label={an ? "Als geholt markiert, antippen zum Entfernen" : "Als geholt markieren"} onClick={toggle}>
      {an ? "☑" : "☐"}
    </button>
  );
}
