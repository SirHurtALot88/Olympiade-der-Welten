"use client";

/**
 * REITER DER TEAM-SEITE (29.11.), als Kachelleiste (18.12.). Wird von der Team-Seite UND vom eigenstaendigen Profil (Sprung aus
 * Saisonstand, Spielerliste) benutzt. Dachzeile, Merken-Stern und Kennzahlen stehen seit 22.12. in der zweiten Kopfzeile des
 * Regiebands (`FoundationSeitenKennzahlen`), nicht mehr in einer eigenen Zeile der Seite.
 */
import type { ReactNode } from "react";
import { BcIcon } from "@/components/foundation/broadcast";
import { PassendText } from "@/components/foundation/PassendText";
import type { BcIconName } from "@/components/foundation/broadcast/BcIcon";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";

export type TeamReiterId = "roster" | "depth" | "einsaetze" | "contracts" | "transfer" | "profile" | "kapitaen" | "liga";

export const TEAM_REITER: ReadonlyArray<{ id: TeamReiterId; text: string; symbol: BcIconName }> = [
  { id: "roster", text: "Kader", symbol: "team" },
  { id: "depth", text: "Depth Chart", symbol: "liste" },
  { id: "einsaetze", text: "Einsätze", symbol: "karte" },
  { id: "contracts", text: "Verträge", symbol: "bank" },
  { id: "transfer", text: "Transfers", symbol: "blitz" },
  { id: "profile", text: "Profil", symbol: "info" },
  { id: "kapitaen", text: "Kapitän", symbol: "krone" },
  { id: "liga", text: "Alle Teams", symbol: "arena" },
];

/** Kurzwert einer Kachel: grosse Zahl oder Wort plus eine kleine Zeile darunter. */
export type TeamKachelKurz = { wert: ReactNode; note?: ReactNode };

export default function TeamKopf({
  aktiv,
  onReiter,
  kurz,
}: {
  aktiv: TeamReiterId;
  onReiter: (id: TeamReiterId) => void;
  /** Kurzwerte je Kachel; fehlt ein Eintrag, zeigt die Kachel nur Symbol und Titel. Was oben schon steht, gehört nicht hinein. */
  kurz?: Partial<Record<TeamReiterId, TeamKachelKurz>>;
}) {
  return (
    <nav className="tsm-reiter" aria-label="Team-Bereiche" data-testid="team-kacheln" {...tastenReiter()}>
      {TEAM_REITER.map((r) => {
        const k = kurz?.[r.id];
        return (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={aktiv === r.id}
            className={`tsm-kachel${aktiv === r.id ? " is-an" : ""}`}
            onClick={() => onReiter(r.id)}
            title={k ? `${r.text}: ${k.wert}${k.note ? ` ${k.note}` : ""}` : undefined}
            data-testid={`team-reiter-${r.id}`}
          >
            <span className="tsm-kachel__ic">
              <BcIcon name={r.symbol} />
            </span>
            <span className="tsm-kachel__ti">{r.text}</span>
            {k ? (
              <span className="tsm-kachel__wert">
                {typeof k.wert === "string" && k.wert.length > 8 ? <PassendText as="strong" className="bc-t" mindest={0.6}>{k.wert}</PassendText> : <strong className="bc-t">{k.wert}</strong>}
                {k.note ? <span>{k.note}</span> : null}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}

/** Dachzeile samt Merken-Stern für die linke Spalte der zweiten Kopfzeile. */
export function TeamDach({
  dach,
  merken,
}: {
  dach: ReactNode;
  /** Stern der Merkliste; fehlt der Schreibweg, entfaellt er. */
  merken?: { gemerkt: boolean; name: string; onToggle: () => void } | null;
}) {
  return (
    <>
      <span className="fb-sk-dach" data-testid="team-dachzeile">
        {dach}
      </span>
      {merken ? (
        <button
          type="button"
          className={`fb-sk-merk${merken.gemerkt ? " is-gemerkt" : ""}`}
          aria-pressed={merken.gemerkt}
          aria-label={merken.gemerkt ? `${merken.name} von der Merkliste nehmen` : `${merken.name} merken`}
          title={merken.gemerkt ? "Team von der Merkliste nehmen" : "Team merken"}
          onClick={merken.onToggle}
          data-testid="team-merken"
        >
          {merken.gemerkt ? "★" : "☆"}
        </button>
      ) : null}
    </>
  );
}
