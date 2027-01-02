"use client";

import { useEffect, useRef } from "react";

import { getSeitenWeiter, setSeitenWeiter } from "@/lib/foundation/seiten-weiter-store";

/** Rendert nichts: meldet den nächsten Schritt dieser Seite an den einen Knopf oben rechts. */
export default function SeitenWeiter({
  label,
  title,
  gesperrt = false,
  busy = false,
  ziel,
  onClick,
}: {
  label: string;
  title?: string;
  gesperrt?: boolean;
  busy?: boolean;
  ziel?: string;
  onClick: () => void;
}) {
  const klick = useRef(onClick);
  useEffect(() => {
    klick.current = onClick;
  });
  useEffect(() => {
    const eintrag = {
      // Der Knopf schreibt „Weiter“ selbst davor.
      label: label.replace(/^Weiter:?\s+/, ""),
      title: title ?? label,
      statusClass: gesperrt ? "is-blocked" : "is-ready",
      gesperrt,
      busy,
      ziel,
      onClick: () => {
        if (!gesperrt && !busy) klick.current();
      },
    };
    setSeitenWeiter(eintrag);
    return () => {
      if (getSeitenWeiter() === eintrag) setSeitenWeiter(null);
    };
  }, [label, title, gesperrt, busy, ziel]);
  return null;
}
