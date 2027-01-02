"use client";

/**
 * REITER DER TEAM-SEITE (29.11.), als Kachelleiste (18.12.). Wird von der Team-Seite UND vom eigenstaendigen Profil (Sprung aus
 * Saisonstand, Spielerliste) benutzt. Dachzeile, Merken-Stern und Kennzahlen stehen seit 22.12. in der zweiten Kopfzeile des
 * Regiebands (`FoundationSeitenKennzahlen`), nicht mehr in einer eigenen Zeile der Seite.
 */
import type { ReactNode } from "react";
import { BcIcon, BcReiter, BcReiterZeile } from "@/components/foundation/broadcast";
import type { BcIconName } from "@/components/foundation/broadcast/BcIcon";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";

export type TeamReiterId = "roster" | "depth" | "einsaetze" | "contracts" | "transfer" | "profile" | "kapitaen" | "liga";

export const TEAM_REITER: ReadonlyArray<{ id: TeamReiterId; text: string; symbol: BcIconName }> = [
  { id: "roster", text: "Kader", symbol: "team" },
  { id: "depth", text: "Plätze", symbol: "liste" },
  { id: "einsaetze", text: "Einsätze", symbol: "karte" },
  { id: "contracts", text: "Verträge", symbol: "bank" },
  { id: "transfer", text: "Transfers", symbol: "blitz" },
  { id: "profile", text: "Profil", symbol: "info" },
  { id: "kapitaen", text: "Kabine", symbol: "krone" },
  { id: "liga", text: "Alle Teams", symbol: "arena" },
];

/**
 * Skizze 02.01.: groß stehen nur Kader, Plätze, Einsätze, Verträge, Kabine. Transfers, Profil und Alle Teams haben keinen eigenen
 * Menüpunkt, darum bleiben sie als kleine Nebenreiter erreichbar.
 */
const NEBEN_REITER: ReadonlySet<TeamReiterId> = new Set(["transfer", "profile", "liga"]);
const HAUPT_ORDNUNG: readonly TeamReiterId[] = ["roster", "depth", "einsaetze", "contracts", "kapitaen"];

/** Kurzwert einer Kachel: grosse Zahl oder Wort plus eine kleine Zeile darunter. */
export type TeamKachelKurz = { wert: ReactNode; note?: ReactNode };

export default function TeamKopf({
  aktiv,
  onReiter,
  kurz,
  wappen,
  teamName,
  slotRef,
  merken,
  aktion,
}: {
  aktiv: TeamReiterId;
  onReiter: (id: TeamReiterId) => void;
  /** Kurzwerte je Reiter; fehlt ein Eintrag, zeigt der Reiter nur Symbol und Titel. */
  kurz?: Partial<Record<TeamReiterId, TeamKachelKurz>>;
  wappen?: string | null;
  teamName?: string;
  /** Platz hinter den Reitern für Zahlen ohne eigenen Reiter (die Seite füllt ihn per Portal). */
  slotRef?: (element: HTMLDivElement | null) => void;
  /** Stern der Merkliste neben dem Wappen. */
  merken?: ReactNode;
  /** Bedienung der Seite am rechten Rand der Zeile (Ansichtsschalter). */
  aktion?: ReactNode;
}) {
  return (
    <div className="tsm-reiterzeile" data-testid="team-kacheln" {...tastenReiter()}>
      {merken ? <div className="tsm-reiterzeile__merk">{merken}</div> : null}
      <BcReiterZeile wappen={wappen} wappenAlt={teamName}>
        {HAUPT_ORDNUNG.map((id) => TEAM_REITER.find((r) => r.id === id)!).map((r) => {
          const k = kurz?.[r.id];
          return (
            <BcReiter
              key={r.id}
              testId={`team-reiter-${r.id}`}
              aktiv={aktiv === r.id}
              onClick={() => onReiter(r.id)}
              titel={r.text}
              symbol={<BcIcon name={r.symbol} />}
              wert={k?.wert}
              wertNote={k?.note}
              titelAttr={k ? `${r.text}: ${typeof k.wert === "string" || typeof k.wert === "number" ? k.wert : ""}${typeof k.note === "string" ? ` ${k.note}` : ""}` : r.text}
            />
          );
        })}
        <div className="tsm-reiterzeile__slot" ref={slotRef} />
      </BcReiterZeile>
      <div className="tsm-mehr">
        {TEAM_REITER.filter((r) => NEBEN_REITER.has(r.id)).map((r) => (
          <button key={r.id} type="button" role="tab" aria-selected={aktiv === r.id} onClick={() => onReiter(r.id)} data-testid={`team-reiter-${r.id}`}>
            {r.text}
          </button>
        ))}
      </div>
      {aktion ? <div className="tsm-aktion">{aktion}</div> : null}
    </div>
  );
}

/** Merken-Stern neben dem Wappen. */
export function TeamMerken({ gemerkt, name, onToggle }: { gemerkt: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`fb-sk-merk${gemerkt ? " is-gemerkt" : ""}`}
      aria-pressed={gemerkt}
      aria-label={gemerkt ? `${name} von der Merkliste nehmen` : `${name} merken`}
      title={gemerkt ? "Team von der Merkliste nehmen" : "Team merken"}
      onClick={onToggle}
      data-testid="team-merken"
    >
      {gemerkt ? "★" : "☆"}
    </button>
  );
}
