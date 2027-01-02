"use client";

/**
 * OFFENE BONI (22.12., Stempel `einsatzBoni`): kommende Zahlungen aus Einsatz-Boni und Praemien, die wir zahlen oder bekommen. Zahlen aus
 * `offeneBoniFuer` (dieselbe Rechnung wie die Vorschau bis Saisonende). Ohne offene Boni erscheint nichts.
 */
import type { CSSProperties } from "react";
import type { FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

type Zeile = FinanzSeiteModell["offeneBoni"][number];

const ART: Record<string, string> = { einsatz_bonus: "Einmalbonus", spieltag_bonus: "Je Spieltag", einsatz_praemie: "Einsatzprämie", gehalt_zuschuss: "Gehaltszuschuss", erfolgs_bonus: "Erfolgsbonus" };
const geld = (wert: number) => `${wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} C`;

const SPALTEN: Array<{ id: "spieler" | "art" | "gegen" | "stand" | "saison" | "offen"; titel: string; re?: boolean; tip?: string }> = [
  { id: "spieler", titel: "Spieler" },
  { id: "art", titel: "Art" },
  { id: "gegen", titel: "Wer an wen" },
  { id: "stand", titel: "Stand" },
  { id: "saison", titel: "Diese Saison höchstens", re: true, tip: "Was bis Saisonende noch fällig werden kann, wenn er jeden Spieltag spielt. Unsere Zahlungen stehen so in der Vorschau, was wir bekommen nicht." },
  { id: "offen", titel: "Noch offen", re: true, tip: "Alles, was aus dieser Zusage noch kommen kann." },
];

export function OffeneBoni({ zeilen }: { zeilen: Zeile[] }) {
  const { sortiert, kopf } = useTabellenSortierung(
    zeilen,
    {
      spieler: { wert: (z) => z.spielerName, standard: "auf" },
      art: { wert: (z) => ART[z.vertrag.art] ?? z.vertrag.art, standard: "auf" },
      gegen: { wert: (z) => `${z.rolle} ${z.gegenName}`, standard: "auf" },
      stand: { wert: (z) => z.stand, standard: "auf" },
      saison: { wert: (z) => z.bisSaisonende },
      offen: { wert: (z) => z.offen },
    },
    null,
  );
  if (zeilen.length === 0) return null;
  // Laufen alle Zusagen nur in dieser Saison, sagen beide Betragsspalten dasselbe: dann reicht eine.
  const eine = zeilen.every((z) => Math.abs(z.bisSaisonende - z.offen) < 0.005);
  const spalten = eine ? SPALTEN.filter((s) => s.id !== "saison") : SPALTEN;
  const cols = { "--cols": `minmax(0,1.3fr) minmax(0,0.9fr) minmax(0,1.6fr) minmax(0,1.1fr)${eine ? "" : " minmax(0,1fr)"} minmax(0,0.8fr)` } as CSSProperties;
  const summe = zeilen.filter((z) => z.rolle === "zahlt").reduce((x, z) => x + z.offen, 0);
  return (
    <details className="fin-boni" data-testid="fin-offene-boni">
      <summary className="fin-hinweis">
        <b>Kommende Zahlungen: offene Boni ({zeilen.length}{summe > 0 ? `, wir zahlen höchstens ${geld(summe)}` : ""})</b>
        <span>Fällig nur, wenn der Spieler spielt. Verlässt er den Klub, der zahlt, ist Schluss. Klicken zum Aufklappen.</span>
      </summary>
      <div className="fin-th" style={cols}>
        {spalten.map((s) => {
          const k = kopf(s.id);
          return (
            <button key={s.id} type="button" className={`fin-sk${s.re ? " fin-re" : ""}${k.aktiv ? " is-an" : ""}`} onClick={k.onKlick} aria-sort={k.ariaSort} data-bc-tip={s.tip ?? "Klick sortiert, nochmal klicken dreht die Richtung"}>
              {s.titel}
              {k.pfeil}
            </button>
          );
        })}
      </div>
      {sortiert.map((z) => (
        <div key={z.vertrag.id} className="fin-tz" style={cols} data-testid="fin-offene-boni-zeile">
          <span className="fin-nm">{z.spielerName}</span>
          <span className="fin-qu">{ART[z.vertrag.art] ?? "Bonus"}</span>
          <span className="fin-qu">{z.rolle === "zahlt" ? `wir an ${z.gegenName}` : `${z.gegenName} an uns`}</span>
          <span className="fin-qu">{z.stand}</span>
          {eine ? null : <span className="fin-bt bc-t">{geld(z.bisSaisonende)}</span>}
          <span className="fin-bt bc-t">{geld(z.offen)}</span>
        </div>
      ))}
    </details>
  );
}
