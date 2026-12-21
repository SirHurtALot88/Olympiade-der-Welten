"use client";

/**
 * KOPFZEILE DER TEAM-SEITE (29.11.): EINE schmale Zeile unter der Shell-Kopfzeile mit Dachzeile, Reitern und Kennzahlen, ohne
 * zweiten Titel und ohne zweites Wappen (Vorbild: Spieler-Seite `.spm-kopf`, Spielplan `.spl-kopf`). Der Teamname steht in der
 * Dachzeile, das Wappen traegt die Shell. Wird von der Team-Seite UND vom eigenstaendigen Profil (Sprung aus Saisonstand, Spielerliste)
 * benutzt, damit beide denselben Kopf haben.
 * 18.12.: die Reiter sind Kacheln wie im Office (`.off-kachel`-Stil, Klassen `.tsm-kachel`): Symbol, Titel, ein Kurzwert. Sie sitzen in einer
 * eigenen Zeile unter der Kopfzeile; die Kopfzeile behaelt Dachzeile und Kennzahlen.
 */
import type { ReactNode } from "react";
import { BcIcon } from "@/components/foundation/broadcast";
import { PassendText } from "@/components/foundation/PassendText";
import type { BcIconName } from "@/components/foundation/broadcast/BcIcon";
import FoundationSeitenKennzahlen, { type SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";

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
  dach,
  aktiv,
  onReiter,
  kennzahlen,
  merken,
  kurz,
  seitenKacheln,
}: {
  dach: ReactNode;
  aktiv: TeamReiterId;
  onReiter: (id: TeamReiterId) => void;
  kennzahlen?: ReactNode;
  /** Stern der Merkliste; fehlt der Schreibweg, entfaellt er. */
  merken?: { gemerkt: boolean; name: string; onToggle: () => void } | null;
  /** Kurzwerte je Kachel; fehlt ein Eintrag, zeigt die Kachel nur Symbol und Titel. */
  kurz?: Partial<Record<TeamReiterId, TeamKachelKurz>>;
  /**
   * Kennzahlen des Reiters für die zweite Kopfzeile (Chris 21.12.). Sind sie gesetzt, stehen Dachzeile, Stern und Kacheln dort,
   * und die eigene Kopfzeile der Seite entfällt.
   */
  seitenKacheln?: ReadonlyArray<SeitenKachel>;
}) {
  const stern = (klasse: string) =>
    merken ? (
      <button
        type="button"
        className={`${klasse}${merken.gemerkt ? " is-gemerkt" : ""}`}
        aria-pressed={merken.gemerkt}
        aria-label={merken.gemerkt ? `${merken.name} von der Merkliste nehmen` : `${merken.name} merken`}
        title={merken.gemerkt ? "Team von der Merkliste nehmen" : "Team merken"}
        onClick={merken.onToggle}
        data-testid="team-merken"
      >
        {merken.gemerkt ? "★" : "☆"}
      </button>
    ) : null;
  return (
    <>
    {seitenKacheln ? (
      <FoundationSeitenKennzahlen
        testId="team-kennzahlen"
        kacheln={seitenKacheln}
        vorne={
          <>
            <span className="fb-sk-dach" data-testid="team-dachzeile">
              {dach}
            </span>
            {stern("fb-sk-merk")}
          </>
        }
      />
    ) : (
      <header className="tsm-kopf" data-testid="team-kopf">
        <span className="tsm-dach" data-testid="team-dachzeile">
          {dach}
        </span>
        {stern("tsm-merk-team")}
        {kennzahlen}
      </header>
    )}
    <nav className="tsm-reiter" aria-label="Team-Bereiche" data-testid="team-kacheln">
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
    </>
  );
}
