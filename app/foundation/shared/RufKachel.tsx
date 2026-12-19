"use client";

import type { VereinsRuf } from "@/lib/market/vereinsruf";
import { rufWort } from "@/lib/market/vereinsruf";

import { HoverKarte, type HoverZeile } from "./HoverKarte";

const de1 = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 1 });

/**
 * KACHEL „VEREINSRUF“ in der Kennzahlenleiste der Team-Seite (Scheibe R1a, nur Anzeige). Gross der Ruf 0 bis 100, klein Rang und Stufenwort;
 * die fuenf Teile (Liga, Platz, Titel, Kaderstaerke, Sponsor-Ruf) stehen im Hover. Sitzt als direktes Kind von `.tsm-kpis` und traegt damit
 * deren Kachel-Form. Nichts im Spiel liest diese Zahl.
 */
export default function RufKachel({ ruf }: { ruf: VereinsRuf }) {
  const zeilen: HoverZeile[] = ruf.teile.map((t) => ({
    name: t.label,
    wert: `${de1(t.wert)} von ${t.max}`,
    balken: { wert: t.wert, max: t.max },
    grund: t.grund,
  }));
  return (
    <HoverKarte
      as="div"
      testId="team-ruf"
      kopf={`Vereinsruf ${ruf.wert} von 100`}
      zeilen={zeilen}
      fuss="Nur Anzeige: wirkt noch auf keine Zusage. Hat nichts mit dem Ruhm der Truhen zu tun."
    >
      <small>Vereinsruf</small>
      <strong className="bc-t">{ruf.wert}</strong>
      <span className="bc-t">
        {rufWort(ruf.wert)} · Rang {ruf.rang}./{ruf.teamAnzahl}
      </span>
    </HoverKarte>
  );
}
