"use client";

/**
 * „Die Saison läuft“ (27.12., Saison-Mockup Ansicht 7): ist seit dem letzten Besuch eine Woche vergangen, läuft der Kalender
 * sichtbar bis heute. Reine Anzeige, jederzeit überspringbar (Knopf, Leertaste, Enter, Esc).
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { KalenderWochen } from "@/app/foundation/start-kalender/KalenderWochen";
import type { StartKalenderModell } from "@/lib/foundation/start-kalender/modell";

export function SaisonLauf({ modell, von, onEnde }: { modell: StartKalenderModell; von: number; onEnde: () => void }) {
  const ziel = modell.aktuellNr;
  const [nr, setNr] = useState(Math.min(von, ziel));

  useEffect(() => {
    const takt = Math.max(230, Math.min(420, 3600 / Math.max(1, ziel - von)));
    const uhr = window.setTimeout(() => (nr < ziel ? setNr(nr + 1) : onEnde()), nr < ziel ? takt : 900);
    return () => window.clearTimeout(uhr);
  }, [nr, ziel, von, onEnde]);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onEnde();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onEnde]);

  // Unterwegs zeigt der Kalender den Stand der Zwischenwoche, am Ende den echten.
  const zellen = modell.zellen.map((z) => ({
    ...z,
    stand: z.nr < nr ? ("vorbei" as const) : z.nr === nr ? ("jetzt" as const) : ("kommt" as const),
    punkte: z.nr < nr ? z.punkte : null,
    hinweis: z.nr > nr && z.hinweis,
  }));
  const zelle = zellen.find((z) => z.nr === nr);

  // An den Seitenkörper gehängt: die Einblendung deckt auch Kopfzeile und Seitenleiste ab.
  return createPortal(
    <div className="skal skal-lauf" role="dialog" aria-label="Die Saison läuft" data-testid="saison-lauf">
      <h2>Die Saison läuft</h2>
      <KalenderWochen zellen={zellen} />
      <p>{zelle ? [zelle.titel, ...zelle.auskunft.slice(0, 1)].join(": ") : ""}</p>
      <button type="button" className="skal-knopf" onClick={onEnde}>
        Überspringen
      </button>
    </div>,
    document.body,
  );
}
