"use client";

/**
 * LIGA-VERGLEICH (Chris 07.12.): je Disziplin die eigene Kaderstärke, der Rang und ein Streifen mit ALLEN Teams der Liga
 * (stärkstes links, das eigene Team golden). Gleiche Quelle wie die Kaderstärke-Kachel (`lib/market/liga-vergleich.ts`), Rang 1 ist
 * immer das stärkste Team. Köpfe sortieren (zweiter Klick dreht). Fremde Teams nur als Teamstärke (siehe Quelle), kein Spielerwert.
 * Genutzt im Transfermarkt (Kachel Kaderstärke) und auf der Draft-Seite (Liga & Ränge).
 */
import { useMemo, useState } from "react";

import { ACHSEN_FARBE_HEX, achseDerDisziplin } from "@/lib/market/disziplin-reihenfolge";
import { stufeAusAnteil, stufenKlasse } from "@/lib/foundation/stufen-farbe";
import { sortiereLigaVergleich, type LigaVergleichSortierung, type LigaVergleichZeile } from "@/lib/market/liga-vergleich";
import "./liga-vergleich.css";

const de = (n: number, nk = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk });

export function LigaVergleichTafel({
  zeilen,
  disziplinNamen,
  teamName,
  aktiveDisziplin,
  onDisziplin,
  standardSortierung = "matrix",
}: {
  zeilen: readonly LigaVergleichZeile[];
  disziplinNamen: Record<string, string>;
  teamName: (teamId: string) => string;
  aktiveDisziplin?: string | null;
  onDisziplin?: (disziplinId: string) => void;
  standardSortierung?: LigaVergleichSortierung;
}) {
  const [sort, setSort] = useState<{ nach: LigaVergleichSortierung; um: boolean }>({ nach: standardSortierung, um: false });
  const sortiert = useMemo(() => sortiereLigaVergleich(zeilen, sort.nach, disziplinNamen, sort.um), [zeilen, sort, disziplinNamen]);
  const kopf = (nach: LigaVergleichSortierung, text: string, titel: string) => (
    <button
      type="button"
      className={sort.nach === nach ? "an" : ""}
      title={titel}
      aria-sort={sort.nach === nach ? (sort.um ? "descending" : "ascending") : "none"}
      onClick={() => setSort((s) => ({ nach, um: s.nach === nach ? !s.um : false }))}
      data-testid={`liga-vergleich-sort-${nach}`}
    >
      {text}{sort.nach === nach ? (sort.um ? " ▼" : " ▲") : ""}
    </button>
  );
  return (
    <div className="lgv" data-testid="liga-vergleich">
      <div className="lgv-z kopf">
        {kopf("name", "Disziplin", "Nach Name sortieren")}
        {kopf("meine", "Stärke", "Meine Stärke = Ø der besten 6 · höher ist besser")}
        {kopf("rang", "Rang", "Rang in der Liga · 1 = stärkstes Team")}
        <span title="Alle Teams der Liga, stärkstes links · goldene Zelle = ich">Liga</span>
        {kopf("abstand", "Spitze", "Abstand zum stärksten Team · kleiner ist besser")}
      </div>
      {sortiert.map((z) => {
        const spanne = Math.max(1, z.beste - Math.min(...z.teams.map((t) => t.staerke)));
        const tiefste = Math.min(...z.teams.map((t) => t.staerke));
        return (
          <button
            type="button"
            key={z.disziplinId}
            className={`lgv-z ${stufenKlasse(stufeAusAnteil(Math.max(0, z.rang - 1) / Math.max(1, z.ligaGroesse)))}${aktiveDisziplin === z.disziplinId ? " an" : ""}`}
            style={achseDerDisziplin(z.disziplinId) ? { ["--achse" as string]: ACHSEN_FARBE_HEX[achseDerDisziplin(z.disziplinId)!] } : undefined}
            onClick={() => onDisziplin?.(z.disziplinId)}
            title={`${disziplinNamen[z.disziplinId] ?? z.disziplinId}: Rang ${z.rang} von ${z.ligaGroesse} · Stärke ${de(z.meine)} · Liga-Ø ${de(z.schnitt)} · Spitze ${de(z.beste)}${z.besteTeamId ? ` (${teamName(z.besteTeamId)})` : ""}`}
            data-testid="liga-vergleich-zeile"
            data-disziplin={z.disziplinId}
          >
            <span className="n">{disziplinNamen[z.disziplinId] ?? z.disziplinId}</span>
            <span className="w t">{de(z.meine)}</span>
            <span className="r t">{z.rang}.</span>
            <span className="streifen" style={{ gridTemplateColumns: `repeat(${Math.max(1, z.teams.length)}, 1fr)` }} aria-hidden>
              {z.teams.map((t, i) => (
                <i
                  key={t.teamId}
                  className={t.ich ? "ich" : ""}
                  style={t.ich ? undefined : { opacity: 0.28 + 0.62 * ((t.staerke - tiefste) / spanne) }}
                  title={`${i + 1}. ${teamName(t.teamId)} · ${de(t.staerke)}`}
                />
              ))}
            </span>
            <span className={`ab t${z.abstand < 0.05 ? " spitze" : ""}`}>{z.abstand < 0.05 ? "Spitze" : `−${de(z.abstand)}`}</span>
          </button>
        );
      })}
    </div>
  );
}
