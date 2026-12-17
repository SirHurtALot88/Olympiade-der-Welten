"use client";

/**
 * Gemeinsame Bausteine der Spielplan-Seite (29.11.): Kontext, Wappen, Disziplin-Kuerzel, Marken, Zahlenformat.
 * Reine Darstellung; gerechnet wird in `lib/foundation/spielplan-modell.ts`.
 */
import { istGrosseDisziplin } from "@/lib/resolve/drei-punkte";
import type { CSSProperties } from "react";

import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import type { SpAchse, SpielplanModell, SpSlot, SpTeam } from "@/lib/foundation/spielplan-modell";
import { SP_ACHSE_KURZ } from "@/lib/foundation/spielplan-modell";

export type SpAnsicht = "saison" | "kalender" | "disziplinen";

export type SpKontext = {
  modell: SpielplanModell;
  /** Team des Betrachters (`activeManagerTeamId`), `null` ohne Manager. */
  ownTeamId: string | null;
  liga: 1 | 2;
  /** Team, dessen Weg gezeigt wird (Standard das eigene). */
  blickId: string;
  /** Gewaehlter Spieltag (1-basiert). */
  st: number;
  /** Disziplin-Filter (Id) oder `null`. */
  dFilter: string | null;
  setSt: (nr: number) => void;
  setBlick: (teamId: string) => void;
  setD: (disziplinId: string | null) => void;
  ansicht: SpAnsicht;
  setAnsicht: (a: SpAnsicht) => void;
  onOpenTeam?: (teamId: string) => void;
  onNavigate?: (ziel: "lineup" | "matchdayArena" | "seasonV2") => void;
};

/** Dreibuchstaben-Kuerzel der Disziplinen (wie im Mockup). */
export const DISZ_KUERZEL: Record<string, string> = {
  tdm: "TDM",
  "mini-dm": "MDM",
  battlefield: "BF",
  gewichtheben: "GEW",
  climbing: "CLI",
  staffel: "STA",
  "time-trial": "TT",
  spurt: "SPU",
  tennis: "TEN",
  hockey: "HOC",
  showcase: "SHO",
  "speed-schach": "SCH",
  "takeshis-castle": "TAK",
  breaking: "BRK",
  wettessen: "WET",
  basketball: "BAS",
  football: "FOO",
  eiskunstlauf: "EIS",
  fechten: "FEC",
  "i-spy": "SPY",
};

export function kuerzelVon(id: string, name?: string): string {
  return DISZ_KUERZEL[id] ?? (name ?? id).replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
}

/** Zahl mit deutschem Komma. */
export function deZahl(n: number, nk = 1): string {
  return (Math.round(n * 10 ** nk) / 10 ** nk).toFixed(nk).replace(".", ",");
}

export function Wappen({ team, klasse }: { team: Pick<SpTeam, "logoSrc" | "initials" | "name"> | undefined; klasse?: string }) {
  if (!team) return <span className={`spl-wap ${klasse ?? ""}`} />;
  return team.logoSrc ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`spl-wap ${klasse ?? ""}`} src={team.logoSrc} alt="" loading="lazy" />
  ) : (
    <span className={`spl-wap ph ${klasse ?? ""}`}>{team.initials}</span>
  );
}

/** Kleine Disziplin-Marke in Achsenfarbe (mit Kuerzel). */
/** Hover-Zusatz für Disziplinen mit 5 oder 6 Plätzen: der Sieg bringt 3 Punkte (bzw. erst ab der nächsten Saison, solange die Regel nicht gilt). */
export function grosseDisziplinHinweis(slot: { spieler?: number | null; siegPunkte?: number }): string {
  if (!istGrosseDisziplin(slot.spieler)) return "";
  return slot.siegPunkte === 3 ? " · 5 oder 6 Plätze: Sieg = 3 Punkte" : " · 5 oder 6 Plätze: 3 Punkte für den Sieg ab der nächsten Saison";
}

export function DiszMarke({ slot, extra, zusatz, erg, tipp }: { slot: Pick<SpSlot, "disziplinId" | "name" | "achse" | "pod" | "modus" | "modusMarke"> & Partial<Pick<SpSlot, "formatMarke" | "formatVariante" | "spieler" | "siegPunkte">>; extra?: string; zusatz?: string; erg?: number | null; tipp?: string }) {
  // FORMAT JE SPIEL (29.11.): eine Variante traegt die Gold-Kante (`fv`), der Titel nennt die Marke („Hockey · Shootout“).
  // `erg`: Punkte dieses Einsatzes in einer gewerteten Zeile, die Marke traegt dann den Ausgang (e2 gruen, e1 gelb, e0 rot).
  const titel = `${slot.formatMarke ?? slot.name}${slot.pod ? " · Vierergruppe" : slot.modusMarke ? ` · ${slot.modusMarke}` : ""}${grosseDisziplinHinweis(slot)}`;
  return (
    <span
      className={`spl-dt a-${slot.achse}${slot.pod ? " pod" : ""}${slot.formatVariante ? " fv" : ""}${istGrosseDisziplin(slot.spieler) ? " gross" : ""}${erg != null ? ` e${Math.min(2, erg)}` : ""}`}
      {...(tipp ? { "data-bc-tip": tipp, tabIndex: 0 } : { title: titel })}
    >
      <DisziplinIkon disciplineId={slot.disziplinId} label={slot.name} size="1.15em" rand="0.2em" />
      {kuerzelVon(slot.disziplinId, slot.name)}
      {zusatz ? <small>{zusatz}</small> : null}
      {extra ? <small>{extra}</small> : null}
    </span>
  );
}

/** Wertungsmodus als Marke: genau "Team-Score" oder "Solo-Duelle"; Vierergruppen tragen "Vierergruppe". */
export function ModusMarke({ slot, kurz }: { slot: Pick<SpSlot, "pod" | "modus" | "modusMarke" | "modusTipp">; kurz?: boolean }) {
  if (slot.pod) {
    return (
      <span className="spl-tag go" data-bc-tip="Vierergruppe: vier Teams, Platz 1 bis 4 (2-1-0-0 Punkte)">
        {kurz ? "4er" : "Vierergruppe"}
      </span>
    );
  }
  if (!slot.modusMarke) return <span className="spl-tag">Duell</span>;
  return (
    <span className={`spl-tag modus m-${slot.modus}`} data-bc-tip={slot.modusTipp ?? undefined}>
      {kurz ? (slot.modus === "team" ? "T" : "S") : slot.modusMarke}
    </span>
  );
}

export function DiszIcon({ id, name }: { id: string; name: string }) {
  const src = getDisciplineIconSrc(id, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="spl-dic" src={src} alt="" /> : <span className="spl-dic" />;
}

export const achseStil = (achse: SpAchse): CSSProperties => ({ "--ac": `var(--spl-${achse})` }) as CSSProperties;

export const ACHSE_TEXT = SP_ACHSE_KURZ;

/** Platz-Text einer Vierergruppe, z. B. "2. Platz". */
export const platzText = (platz: number | null | undefined) => (platz != null ? `${platz}. Platz` : "–");

const ICO = {
  haus: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  ticket: <path d="M4 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h16v-2a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6H4zM14 6v12" />,
  rueck: <path d="M4 12a8 8 0 1 1 3 6.2M4 19v-5h5" />,
} as const;

/** Zwei kleine Zeichen, die das Broadcast-Fundament nicht kennt: Haus (Heimrecht) und Ticket. */
export function Ico({ name }: { name: keyof typeof ICO }) {
  return (
    <svg className="bc-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICO[name]}
    </svg>
  );
}
