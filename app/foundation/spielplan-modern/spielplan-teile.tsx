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
  /** Höchstens erreichbare Punkte je Spieltag (Index 0 = Spieltag 1), aus der Punkte-Regel des Spielstands. */
  maxJeSpieltag: number[];
  setSt: (nr: number) => void;
  setBlick: (teamId: string) => void;
  setD: (disziplinId: string | null) => void;
  ansicht: SpAnsicht;
  setAnsicht: (a: SpAnsicht) => void;
  onOpenTeam?: (teamId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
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

/** Art der Gruppe einer Pod-Disziplin (20.12.): `vier` = Vierergruppe, `alle` = grosse Staffel (die ganze Liga startet gemeinsam), sonst `null` (Duell). */
export type PodArt = "vier" | "alle" | null;

export function podArt(slot: Partial<Pick<SpSlot, "pod" | "podGroesse">>): PodArt {
  if (!slot.pod) return null;
  return (slot.podGroesse ?? 4) > 4 ? "alle" : "vier";
}

/** Text der Gruppen-Marke: „4ER“ bzw. „ALLE“. */
export const podKurz = (art: PodArt) => (art === "alle" ? "ALLE" : art === "vier" ? "4ER" : "");

/** Satz fuer den Hover: was die Gruppe fuer diese Disziplin bedeutet. */
export function podErklaerung(slot: Partial<Pick<SpSlot, "pod" | "podGroesse" | "name">>): string {
  const art = podArt(slot);
  if (art === "alle") return `${slot.name ?? "Diese Disziplin"}: alle ${slot.podGroesse} Teams der Liga starten gemeinsam, keine Paarung. Es zählt der Platz im ganzen Feld.`;
  if (art === "vier") return `${slot.name ?? "Diese Disziplin"}: Vierergruppe, vier Teams gleichzeitig, Platz 1 bis 4 (2-1-0-0 Punkte). Die Paarung gibt nur das Heimrecht.`;
  return "";
}

/** Name eines Spieltags ganz ohne Duell (beide Disziplinen Pod) in der Wegliste. */
export function nurGruppenName(slots: ReadonlyArray<Partial<Pick<SpSlot, "pod" | "podGroesse">>>): string {
  return slots.some((s) => podArt(s) === "alle") ? "Gruppe + alle" : "4er-Gruppen";
}

/** Kleines Zeichen der Gruppe: vier Punkte im Quadrat (Vierergruppe) bzw. ein Ring aus vielen Punkten (alle Teams). */
export function PodZeichen({ art }: { art: Exclude<PodArt, null> }) {
  return art === "alle" ? (
    <svg className="spl-podz" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      {Array.from({ length: 8 }).map((_, i) => (
        <circle key={i} cx={6 + 4.2 * Math.cos((i * Math.PI) / 4)} cy={6 + 4.2 * Math.sin((i * Math.PI) / 4)} r="1.15" />
      ))}
    </svg>
  ) : (
    <svg className="spl-podz" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <circle cx="3.2" cy="3.2" r="1.8" />
      <circle cx="8.8" cy="3.2" r="1.8" />
      <circle cx="3.2" cy="8.8" r="1.8" />
      <circle cx="8.8" cy="8.8" r="1.8" />
    </svg>
  );
}

/** Marke einer Pod-Disziplin (Zeichen und „4ER“ / „ALLE“), ueberall gleich: Weg, Andere Spiele, Lage, Kalender. */
export function PodMarke({ slot, kompakt, tipp }: { slot: Partial<Pick<SpSlot, "pod" | "podGroesse" | "name">>; kompakt?: boolean; tipp?: string }) {
  const art = podArt(slot);
  if (!art) return null;
  return (
    <span className={`spl-pm ${art}${kompakt ? " k" : ""}`} data-bc-tip={tipp ?? podErklaerung(slot)} tabIndex={0}>
      <PodZeichen art={art} />
      {kompakt ? null : podKurz(art)}
    </span>
  );
}

/** Kleine Disziplin-Marke in Achsenfarbe (mit Kuerzel). */
/** Hover-Zusatz für Disziplinen mit 5 oder 6 Plätzen: der Sieg bringt 3 Punkte (bzw. erst ab der nächsten Saison, solange die Regel nicht gilt). */
export function grosseDisziplinHinweis(slot: { spieler?: number | null; siegPunkte?: number }): string {
  if (!istGrosseDisziplin(slot.spieler)) return "";
  return slot.siegPunkte === 3 ? " · 5 oder 6 Plätze: Sieg = 3 Punkte" : " · 5 oder 6 Plätze: 3 Punkte für den Sieg ab der nächsten Saison";
}

export function DiszMarke({ slot, extra, zusatz, erg, tipp, kompakt }: { slot: Pick<SpSlot, "disziplinId" | "name" | "achse" | "pod" | "modus" | "modusMarke"> & Partial<Pick<SpSlot, "formatMarke" | "formatVariante" | "spieler" | "siegPunkte" | "podGroesse">>; extra?: string; zusatz?: string; erg?: number | null; tipp?: string; kompakt?: boolean }) {
  // FORMAT JE SPIEL (29.11.): eine Variante traegt die Gold-Kante (`fv`), der Titel nennt die Marke („Hockey · Shootout“).
  // `erg`: Punkte dieses Einsatzes in einer gewerteten Zeile, die Marke traegt dann den Ausgang (e2 gruen, e1 gelb, e0 rot).
  const art = podArt(slot);
  const titel = `${slot.formatMarke ?? slot.name}${art === "alle" ? ` · alle ${slot.podGroesse} Teams` : slot.pod ? " · Vierergruppe" : slot.modusMarke ? ` · ${slot.modusMarke}` : ""}${grosseDisziplinHinweis(slot)}`;
  return (
    <span
      className={`spl-dt a-${slot.achse}${slot.pod ? ` pod ${art}` : ""}${slot.formatVariante ? " fv" : ""}${istGrosseDisziplin(slot.spieler) ? " gross" : ""}${erg != null ? ` e${Math.min(2, erg)}` : ""}`}
      {...(tipp ? { "data-bc-tip": tipp, tabIndex: 0 } : { title: titel })}
    >
      <DisziplinIkon disciplineId={slot.disziplinId} label={slot.name} size="1.15em" rand="0.2em" />
      {kuerzelVon(slot.disziplinId, slot.name)}
      {zusatz ? <small>{zusatz}</small> : null}
      {extra ? <small>{extra}</small> : null}
      {art ? <PodMarke slot={slot} kompakt={kompakt} /> : null}
    </span>
  );
}

/** Wertungsmodus als Marke: genau "Team-Score" oder "Solo-Duelle"; Vierergruppen tragen "Vierergruppe". */
/** Hover-Text als kurze Zeilen statt Fließtext (M6): je Satz eine Zeile; `.spl` zeigt `\n` als Umbruch. */
export function tippZeilen(text: string): string {
  // Verhältnisse wie „2 : 2“ bleiben zusammen („2:2“); umbrochen wird nur zwischen ganzen Sätzen.
  return text.replace(/(\d) : (\d)/g, "$1:$2").replace(/\.?; +je /g, ".\nJe ").replace(/([^\s]\.) +(?=[A-ZÄÖÜ0-9])/g, "$1\n");
}

export function ModusMarke({ slot, kurz }: { slot: Pick<SpSlot, "pod" | "modus" | "modusMarke" | "modusTipp"> & Partial<Pick<SpSlot, "podGroesse" | "name">>; kurz?: boolean }) {
  if (slot.pod) {
    const art = podArt(slot);
    return (
      <span className={`spl-tag pod ${art}`} data-bc-tip={podErklaerung(slot)} tabIndex={0}>
        <PodZeichen art={art ?? "vier"} />
        {art === "alle" ? (kurz ? "alle" : `Alle ${slot.podGroesse} Teams`) : kurz ? "4er" : "Vierergruppe · 4 Teams"}
      </span>
    );
  }
  if (!slot.modusMarke) return <span className="spl-tag">Duell</span>;
  return (
    <span className={`spl-tag modus m-${slot.modus}`} data-bc-tip={slot.modusTipp ? tippZeilen(slot.modusTipp) : undefined}>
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
