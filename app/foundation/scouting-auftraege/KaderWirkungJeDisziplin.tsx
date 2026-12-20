"use client";

/**
 * SCOUTING-AUFTRÄGE: der gesichtete Spieler in deinem Kader, Disziplin für Disziplin (Chris, 18.12.).
 * Gleiche Aussage wie im Transfermarkt („Wirkung auf deinen Kader“): Platz in deinem Kader und Ligarang deines Teams vor und nach dem Zugang.
 * NEBEL: solange der Scout den Wert nur als Bereich kennt, steht auch der Rang als Spanne („3.–4.“); nie ein „~Rang“. Reine Anzeige.
 */
import { useMemo } from "react";

import { rangText } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { ScoutKaderWirkungZeile } from "@/lib/scouting/scout-kaderwirkung";

export default function KaderWirkungJeDisziplin({ zeilen }: { zeilen: readonly ScoutKaderWirkungZeile[] }) {
  const sortiert = useMemo(
    () => [...zeilen].sort((a, b) => b.gewinn - a.gewinn || a.kaderBest - b.kaderBest || a.name.localeCompare(b.name, "de")),
    [zeilen],
  );
  if (sortiert.length === 0) return null;
  return (
    <div className="sau-kw" data-testid="sau-kaderwirkung">
      <div className="sau-kw-kopf">
        <span>Disziplin</span>
        <span title="Platz, den er in deinem Kader dieser Disziplin hätte (die besten sechs zählen)">Kader</span>
        <span title="Ligarang deines Teams in dieser Disziplin: heute, dann mit dem Spieler">Liga-Rang</span>
      </div>
      <div className="sau-kw-liste">
        {sortiert.map((z) => (
          <div key={z.disziplinId} className={`sau-kw-z${z.gewinn > 0 ? " hebt" : ""}`} data-testid="sau-kw-zeile" data-disziplin={z.disziplinId}>
            <b title={z.bereich.exakt ? `${z.name}: Eignung ${z.bereich.von}` : `${z.name}: Eignung ${z.bereich.von}–${z.bereich.bis} (Bereich)`}>{z.name}</b>
            <span className={`bc-t${z.zaehlt ? " zaehlt" : ""}`}>{rangText(z.kaderBest, z.kaderSchlecht)}</span>
            <span className="bc-t">
              {z.liga.vorher}.{" "}
              {z.gewinn > 0 || z.liga.nachherSchlecht !== z.liga.vorher ? <>→ <i className={z.gewinn > 0 ? "auf" : ""}>{rangText(z.liga.nachherBest, z.liga.nachherSchlecht)}</i></> : <em>± 0</em>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
