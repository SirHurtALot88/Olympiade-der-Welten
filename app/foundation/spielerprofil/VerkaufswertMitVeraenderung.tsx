import { formatMwVkDifferenz, resolveMwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";
import { geld } from "./bausteine";

/**
 * Verkaufswert der Vertrag-Karte mit der Veränderung zum Marktwert in Klammern, grün/rot (Chris, 16.12.).
 * Dieselbe Rechenstelle wie die Klammer in der Spielerliste: `resolveMwVkAnzeige` (Verkaufswert minus Marktwert).
 * Beide Zahlen stehen auf der Karte ohnehin, die Differenz verrät also nichts Neues (auch unter dem Scouting-Nebel).
 */
export function VerkaufswertMitVeraenderung({ verkaufswert, marktwert }: { verkaufswert: number | null; marktwert: number | null }) {
  const differenz = resolveMwVkAnzeige({ marketValue: marktwert, vkBrutto: verkaufswert, vkSichtbar: true }).differenz;
  const d = formatMwVkDifferenz(differenz);
  const farbe = d.delta == null ? undefined : differenz! > 0 ? "var(--bc-gut)" : "var(--bc-warn)";
  return (
    <>
      {geld(verkaufswert, 1)}{" "}
      <small style={{ color: farbe, fontWeight: 600 }}>{d.delta ?? (differenz != null ? "(±0,0)" : "")}</small>
    </>
  );
}
