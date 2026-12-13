"use client";

/**
 * KOPFZEILE DER TEAM-SEITE (29.11.): EINE schmale Zeile unter der Shell-Kopfzeile mit Dachzeile, Reitern und Kennzahlen, ohne
 * zweiten Titel und ohne zweites Wappen (Vorbild: Spieler-Seite `.spm-kopf`, Spielplan `.spl-kopf`). Der Teamname steht in der
 * Dachzeile, das Wappen traegt die Shell. Wird von der Team-Seite UND vom eigenstaendigen Profil (Sprung aus Saisonstand, Spielerliste)
 * benutzt, damit beide denselben Kopf haben.
 */
import type { ReactNode } from "react";

export type TeamReiterId = "roster" | "depth" | "contracts" | "transfer" | "profile" | "kapitaen" | "liga";

export const TEAM_REITER: ReadonlyArray<{ id: TeamReiterId; text: string }> = [
  { id: "roster", text: "Kader" },
  { id: "depth", text: "Depth Chart" },
  { id: "contracts", text: "Verträge" },
  { id: "transfer", text: "Transfers" },
  { id: "profile", text: "Profil" },
  { id: "kapitaen", text: "Kapitän" },
  { id: "liga", text: "Alle Teams" },
];

export default function TeamKopf({
  dach,
  aktiv,
  onReiter,
  kennzahlen,
  merken,
}: {
  dach: ReactNode;
  aktiv: TeamReiterId;
  onReiter: (id: TeamReiterId) => void;
  kennzahlen?: ReactNode;
  /** Stern der Merkliste; fehlt der Schreibweg, entfaellt er. */
  merken?: { gemerkt: boolean; name: string; onToggle: () => void } | null;
}) {
  return (
    <header className="tsm-kopf" data-testid="team-kopf">
      <span className="tsm-dach" data-testid="team-dachzeile">
        {dach}
      </span>
      {merken ? (
        <button
          type="button"
          className={`tsm-merk-team${merken.gemerkt ? " is-gemerkt" : ""}`}
          aria-pressed={merken.gemerkt}
          aria-label={merken.gemerkt ? `${merken.name} von der Merkliste nehmen` : `${merken.name} merken`}
          title={merken.gemerkt ? "Team von der Merkliste nehmen" : "Team merken"}
          onClick={merken.onToggle}
          data-testid="team-merken"
        >
          {merken.gemerkt ? "★" : "☆"}
        </button>
      ) : null}
      <nav className="tsm-reiter" aria-label="Team-Bereiche">
        {TEAM_REITER.map((r) => (
          <button key={r.id} type="button" role="tab" aria-selected={aktiv === r.id} className={aktiv === r.id ? "is-an" : undefined} onClick={() => onReiter(r.id)} data-testid={`team-reiter-${r.id}`}>
            {r.text}
          </button>
        ))}
      </nav>
      {kennzahlen}
    </header>
  );
}
