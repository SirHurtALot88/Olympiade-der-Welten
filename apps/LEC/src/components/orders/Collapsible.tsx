"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Auf- und zuklappbarer Block, der sich den Zustand im Browser merkt (localStorage, je `storageKey`).
 * Ohne gespeicherten Wert gilt `defaultOpen`, am Handy (unter 768 px) bei `zuAmHandy` zugeklappt, damit die Liste ohne langes Scrollen oben steht;
 * fehlt localStorage (privates Fenster), klappt es trotzdem.
 */
export function Collapsible({ storageKey, title, defaultOpen = true, zuAmHandy = false, children }: { storageKey: string; title: ReactNode; defaultOpen?: boolean; zuAmHandy?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(storageKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- gespeicherter Zustand ist erst im Browser bekannt
      if (v === "0" || v === "1") setOpen(v === "1");
      else if (zuAmHandy && window.matchMedia("(max-width: 767px)").matches) setOpen(false);
    } catch {
      /* ohne Speicher gilt die Vorgabe */
    }
  }, [storageKey, zuAmHandy]);
  const toggle = () => {
    setOpen((o) => {
      const n = !o;
      try {
        window.localStorage.setItem(storageKey, n ? "1" : "0");
      } catch {
        /* nicht speicherbar, Zustand gilt bis zum Neuladen */
      }
      return n;
    });
  };
  return (
    <section className="bst-collapsible">
      <button type="button" className="bst-collapse-head" aria-expanded={open} onClick={toggle}>
        <span className="bst-collapse-arrow" aria-hidden="true">{open ? "▾" : "▸"}</span>
        {title}
      </button>
      {open && <div className="bst-collapse-body">{children}</div>}
    </section>
  );
}
