"use client";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import "@/app/foundation/season-v2/season-standings-new-look.css";

import BudgetedMediaImage from "@/components/foundation/BudgetedMediaImage";
import PlayerStarFrame from "@/components/foundation/player-portrait-card/PlayerStarFrame";
import { podPunkteText } from "@/lib/standings/pod-punkte";
import { buildGuvBreakdown } from "@/lib/finance/guv-breakdown";
import { sponsorOhneTvGeld, tvGeldAusPosten, tvGeldVonZeile } from "@/lib/finance/season-end-guv";
import {
  buildGehaltHover,
  buildGebaeudeHover,
  buildMarktwertHover,
  buildSponsorHover,
  buildTeamHover,
  buildTransferHover,
  type SaisonstandPostenZeile,
  type SaisonstandHoverListe,
} from "@/lib/foundation/saisonstand-team-hover";
import { getPlayerStarTier } from "@/lib/foundation/player-star-tier";
import { RivalTag } from "@/components/foundation/RivalTag";
import {
  NlBarChart,
  NlCard,
  NlCountUpValue,
  NlDeltaChip,
  NlEmptyState,
  NlMedalBadge,
  NlProgressBar,
  NlRadar,
  NlRankingDrawer,
  NlSkeleton,
  NlSparkline,
  NlSubTabs,
  StatChip,
  StatChipRow,
  formatNlNumber,
  formatNlMoney,
  formatNlSignedNumber,
  nlToneClass,
  type NlBarChartBar,
  type NlRankingDrawerRow,
  type NlTone,
} from "@/components/foundation/new-look";
import { VeloPendingRanking } from "@/components/foundation/velo-ui";
import {
  getSeasonV2TeamTagStyle,
  type SeasonStandingsV2ClientProps,
  type SeasonV2StandingsRow,
} from "@/app/foundation/season-v2/SeasonStandingsV2Client";
import type { SeasonStandingsTopPlayerEntry } from "@/lib/foundation/season-standings-top-players";
import type { SeasonFormCardBonusEntry } from "@/lib/foundation/season-form-card-bonus";
import { buildValueRanks as buildTeamValueRanks } from "@/lib/season/season-value-ranks";
import { BILANZ_KOPF, beschreibeBilanz, formatiereBilanz } from "@/lib/standings/standings-bilanz";
import {
  resolveSeasonDisciplineAreaTotal,
  SEASON_DISCIPLINE_AREA_GROUPS,
  SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER,
  SEASON_DISCIPLINE_LABELS,
  type SeasonDisciplineAreaId,
  type SeasonDisciplineKey,
} from "@/lib/season/season-discipline-area-groups";
import {
  DUELL_DISCIPLINES_PER_MATCHDAY,
  DUELL_MAX_POINTS_PER_MATCHDAY,
  MAX_PLAYERS_PER_MATCHDAY,
  MAX_POINTS_PER_MATCHDAY,
  POINTS_PER_PARTICIPATING_PLAYER,
} from "@/lib/season/title-race";
import { resolveLigaWertungKopfzeile } from "@/lib/foundation/liga-wertung-kopfzeile";
import {
  resolveMiniDmPodPlatzLabel,
  resolveSpielquelleLabel,
  type SpieltagsMiniDmPod,
  type SpieltagsPaarung,
} from "@/lib/foundation/season-matchday-fixtures-overview";
import type { LeagueTier } from "@/lib/season/league-split";
import { formatLeagueTierLabel, formatLeagueTierShortLabel, toLeagueSpanningPosition } from "@/lib/season/league-history";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";

/**
 * "Neuer Look" Saisonstand — Liga-Board (flag-gated, additiv).
 *
 * Wird nur gerendert, wenn der Runtime-Flag (`useNewLook`) aktiv ist —
 * `SeasonStandingsV2Client` fällt ohne Flag unverändert auf das bestehende
 * Layout zurück. Konsumiert exakt dieselben Props/Daten wie der alte Client.
 *
 * Bewusst weggelassen, weil es dafür keine echten Daten gibt:
 * - keine Auf-/Abstiegszonen (kein Zonen-Konzept im Datenmodell).
 *
 * Meisterschaftskampf (Chris' Wunsch, `lib/season/title-race.ts`): NUR am letzten Spieltag,
 * solange er noch läuft — der Host rechnet das Zeitfenster fertig vor und reicht das Ergebnis
 * über `titleRace` durch (`null` = kein Fenster, auch im Archiv). Diese Komponente bekommt nur
 * das fertige Ergebnis, kein `gameState`.
 *
 * Rang-Movement pro Spieltag (Wave D · D4): `row.fieldRaceRankDelta` trägt
 * jetzt die Δ-Rang-Bewegung gegenüber dem LETZTEN Spieltag aus dem bereits
 * gebauten Feld-Rennen-Ledger (`build-field-race-ledger.ts`,
 * `rankDeltaVsPrev`). Das ist die eigentliche "wer bewegt sich"-Kennzahl des
 * Feldrennens — der Board-Zeilen-Chip liest dieses Feld (▲ Plätze gut / ▼ ab /
 * — am ersten Spieltag).
 *
 * Die Rang-Spalte der Daten-Tabelle liest jetzt dieselbe Größe
 * (`renderRankMovementChip`). Vorher hing sie allein an `row.rankDiff`, der
 * saisonübergreifenden Bewegung — die wird aber erst beim Saisonabschluss
 * geschrieben und stand deshalb die ganze laufende Saison über auf 0/leer.
 * `rankDiff` bleibt als Rückfallebene erhalten (eigener Tooltip), damit die
 * beiden Größen unterscheidbar bleiben.
 */

export type NlStandingsMode = "board" | "daten" | "vereine" | "spieltage";

/**
 * Reihenfolge = Angebotsreihenfolge: „Daten" ist der Standard-Einstieg, „Board"
 * die erste Alternative daneben. Welche Ansicht zuletzt aktiv war, merkt sich
 * die App pro Team (s. `readStoredStandingsMode`) — so behält jeder Manager
 * seine eigene Präferenz, ohne dass der Standard für neue Spieler kippt.
 *
 * EXPORTIERT, damit die Zusicherung „der Saisonstand öffnet in der Datenansicht,
 * es gibt ein Board, es gibt KEINE Karten-Ansicht" über WERTE prüfbar ist statt
 * über eine Zeichenkette im Quelltext. Die alte Prüfung suchte nach dem Wortlaut
 * `SEASON_V2_DEFAULT_MODE … "table"` und zerbrach an der reinen Umbenennung, ohne
 * je etwas über die Ansicht selbst gesagt zu haben (vgl. tests/
 * season-standings-v2-ui-contract.test.ts).
 */
export const NL_STANDINGS_MODE_ITEMS: Array<{ id: NlStandingsMode; label: string }> = [
  { id: "daten", label: "Daten" },
  { id: "board", label: "Board" },
  { id: "vereine", label: "Vereine" },
];

export const NL_STANDINGS_DEFAULT_MODE: NlStandingsMode = "daten";

/**
 * Task #159 Punkt 2: der 4. Modus "Spieltage" kommt NUR dazu, wenn der Save ihn trägt
 * (Battle-Save mit echtem Fixture-Plan, `spieltage.verfuegbar`) — `NL_STANDINGS_MODE_ITEMS`
 * selbst bleibt deshalb unverändert (die Vertragsprüfung in
 * tests/season-standings-v2-ui-contract.test.ts gilt weiter 1:1), diese Funktion hängt den
 * vierten Reiter nur bedingt an.
 */
export function buildStandingsModeItems(spieltageVerfuegbar: boolean): Array<{ id: NlStandingsMode; label: string }> {
  return spieltageVerfuegbar ? [...NL_STANDINGS_MODE_ITEMS, { id: "spieltage", label: "Spieltage" }] : NL_STANDINGS_MODE_ITEMS;
}

/**
 * Chris, wörtlich (Spieltage-Screenshot): „hier kannst du links liga 1 und rechts liga 2
 * matchups machen" — teilt Paarungen UND Mini-DM-Pods EINES Spieltags nach Liga auf, dieselbe
 * Drei-Spalten-Form wie `renderDatenTable()` (Liga 1 / Liga 2 / „Ohne Liga-Zuordnung"), nur hier
 * für Paarungen/Pods statt Tabellenzeilen. Ein Eintrag ohne Liga-Zuordnung darf nicht lautlos
 * verschwinden — eigene dritte Spalte statt stillschweigend ausgefiltert, nach demselben Prinzip
 * wie die `unassignedRows`-Spalte der Daten-Tabelle.
 *
 * EXPORTIERT für einen direkten Unit-Test: die Komponente startet in dieser Test-Suite immer im
 * SSR-Default-Modus "Daten" (kein jsdom/`act` hier, s. `tests/season-spieltage-performance-
 * contract.test.ts`) — ein `renderToString`-Smoke kann den "Spieltage"-Modus selbst also nicht
 * erreichen, die reine Aufteilungsfunktion schon.
 */
export function splitSpieltagItemsByLeague<T extends { leagueTier: LeagueTier | null }>(
  items: T[],
): { liga1: T[]; liga2: T[]; unassigned: T[] } {
  const liga1: T[] = [];
  const liga2: T[] = [];
  const unassigned: T[] = [];
  for (const item of items) {
    if (item.leagueTier === "liga1") {
      liga1.push(item);
    } else if (item.leagueTier === "liga2") {
      liga2.push(item);
    } else {
      unassigned.push(item);
    }
  }
  return { liga1, liga2, unassigned };
}

/**
 * Chris, wörtlich (Spieltage-Screenshot): „Bitte hier das eigene team hervorheben und das von
 * franky bzw alle menschlich gesteuerten" — zwei eigene Fälle, nicht eine gemeinsame
 * Hervorhebung. `row.isSelected` markiert das eigene (Scope-)Team (dieselbe Zusage wie in der
 * Daten-Tabelle), `row.isFrankyTeam` Frankys Team (s. `SeasonV2StandingsRow` in
 * `SeasonStandingsV2Client.tsx`). Präzedenz "self" > "franky", falls je beide zutreffen sollten
 * (kommt praktisch nie vor — Chris steuert nicht zugleich Frankys Team).
 */
export function resolveSpieltagTeamHighlight(
  row: { isSelected?: boolean | null; isFrankyTeam?: boolean | null } | null | undefined,
): "self" | "franky" | null {
  if (!row) {
    return null;
  }
  if (row.isSelected) {
    return "self";
  }
  if (row.isFrankyTeam) {
    return "franky";
  }
  return null;
}

/**
 * Merkzettel für die zuletzt genutzte Saisonstand-Ansicht. Der Schlüssel hängt
 * am eigenen Team, damit bei mehreren menschlichen Managern auf demselben
 * Rechner (Solo-4 / Online) nicht einer die Präferenz des anderen überschreibt.
 */
function getStandingsModeStorageKey(teamId: string | null | undefined): string {
  const scope = teamId != null && teamId.trim() !== "" ? teamId.trim() : "default";
  return `oly.season-standings.mode:${scope}`;
}

function isStandingsMode(value: unknown): value is NlStandingsMode {
  return value === "board" || value === "daten" || value === "vereine" || value === "spieltage";
}

function readStoredStandingsMode(teamId: string | null | undefined): NlStandingsMode | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getStandingsModeStorageKey(teamId));
    return isStandingsMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredStandingsMode(teamId: string | null | undefined, mode: NlStandingsMode): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(getStandingsModeStorageKey(teamId), mode);
  } catch {
    // Private-Mode / vollem Storage: Präferenz ist Komfort, kein Muss.
  }
}

/** Board-Sortierung: nach Rang oder nach einem der vier Bereiche. */
type NlBoardSortKey = "rank" | SeasonDisciplineAreaId;

const NL_BOARD_SORT_ITEMS: Array<{ id: NlBoardSortKey; label: string }> = [
  { id: "rank", label: "Rang" },
  ...SEASON_DISCIPLINE_AREA_GROUPS.map((group) => ({ id: group.id, label: group.label })),
];

/** Spalten der Daten-Tabelle, die per Klick sortierbar sind. */
type NlTableSortKey =
  | "rank"
  | "team"
  | "points"
  | "verhaeltnis"
  | "bonus"
  | SeasonDisciplineAreaId
  | "formCards"
  | "formCardsLeft"
  | "mw"
  | "cash"
  | "injuries"
  | "tv"
  | "sponsor"
  | "salary"
  | "buildingCost"
  | "transfers"
  | "guv";

/** " is-pos"/" is-neg"-Suffix für Geldwerte, die positiv oder negativ sein können. */
function nlMoneySignClass(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value === 0) return "";
  return value > 0 ? " is-pos" : " is-neg";
}


function getTableSortValue(
  row: SeasonV2StandingsRow,
  key: NlTableSortKey,
  formCardTotalByTeamId?: Map<string, number> | null,
  formCardLeftByTeamId?: Map<string, number> | null,
): number | string {
  switch (key) {
    case "rank":
      return row.rank != null && Number.isFinite(row.rank) ? row.rank : Number.POSITIVE_INFINITY;
    case "team":
      return row.teamName;
    case "points":
      return row.points != null && Number.isFinite(row.points) ? row.points : Number.NEGATIVE_INFINITY;
    case "verhaeltnis":
      return row.verhaeltnis != null && Number.isFinite(row.verhaeltnis) ? row.verhaeltnis : Number.NEGATIVE_INFINITY;
    case "bonus": {
      const bonus = row.disciplineValues.bonuspunkte;
      return bonus != null && Number.isFinite(bonus) ? bonus : Number.NEGATIVE_INFINITY;
    }
    case "formCards": {
      // Teams ohne Formkarten sortieren ans Ende der Absteigend-Sicht (kein stiller
      // 0-Wert, der einen leeren Tank vortäuschen würde, den es gar nicht gibt).
      const total = formCardTotalByTeamId?.get(row.teamId);
      return total != null && Number.isFinite(total) ? total : Number.NEGATIVE_INFINITY;
    }
    case "formCardsLeft": {
      const left = formCardLeftByTeamId?.get(row.teamId);
      return left != null && Number.isFinite(left) ? left : Number.NEGATIVE_INFINITY;
    }
    case "mw":
      return row.marketValueTotal != null && Number.isFinite(row.marketValueTotal)
        ? row.marketValueTotal
        : Number.NEGATIVE_INFINITY;
    case "injuries":
      // Ohne Zahl ans ENDE sortieren, nicht als 0 an die Spitze: „keine Angabe" ist nicht
      // dasselbe wie „keine Verletzung".
      return row.injuries != null && Number.isFinite(row.injuries) ? row.injuries : Number.NEGATIVE_INFINITY;
    case "cash":
      return row.cash != null && Number.isFinite(row.cash) ? row.cash : Number.NEGATIVE_INFINITY;
    case "tv":
      return tvGeldVonZeile(row) ?? Number.NEGATIVE_INFINITY;
    case "sponsor": {
      const ohneTv = sponsorOhneTvGeld(row.sponsorTotal, tvGeldVonZeile(row));
      return ohneTv != null ? ohneTv : Number.NEGATIVE_INFINITY;
    }
    case "salary":
      return row.salaryTotal != null && Number.isFinite(row.salaryTotal) ? row.salaryTotal : Number.NEGATIVE_INFINITY;
    case "buildingCost":
      return row.buildingCost != null && Number.isFinite(row.buildingCost) ? row.buildingCost : Number.NEGATIVE_INFINITY;
    case "transfers":
      return row.transferNet != null && Number.isFinite(row.transferNet) ? row.transferNet : Number.NEGATIVE_INFINITY;
    case "guv":
      return row.guv != null && Number.isFinite(row.guv) ? row.guv : Number.NEGATIVE_INFINITY;
    default: {
      const value = getAreaValue(row, key);
      return value != null && Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
    }
  }
}

/** Zeilentypen für den "Vereine"-Modus — von den Client-Props abgeleitet (#T-098),
 * damit hier keine zweite Typdefinition entsteht. */
type SeasonV2GmRow = SeasonStandingsV2ClientProps["gmRows"][number];
type SeasonV2ArchiveRow = SeasonStandingsV2ClientProps["archiveRows"][number];
type SeasonV2DisciplineLeaderRow = SeasonStandingsV2ClientProps["disciplineLeaders"][number];

function formatArchivedAt(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("de-DE");
}

/**
 * Tooltip für eine Top-Spieler-Kachel (Daten-Modus + Board-Streifen). Chris'
 * Regel „bei 0 wird erklärt, nicht versteckt": das „—" bei PPs ist vor
 * Spieltag 1 der Normalfall (noch keine Punkte vergeben), nicht `null` als
 * Datenfehler — der Tooltip sagt das, statt den Strich unkommentiert stehen
 * zu lassen.
 */
function buildTopPlayerTitle(player: { name: string; pps: number | null }): string {
  return player.pps == null ? `${player.name} öffnen — PPs füllen sich ab Spieltag 1` : `${player.name} öffnen`;
}

/**
 * Rang-Bänder der Bereichsspalten im Saisonstand: Top 3 grün, 4–6 gelb, 7–10 rot,
 * ab 11 keine Hinterlegung. Bewusst absolute Ränge statt Perzentilen — so sieht man
 * auf einen Blick, wer in einer Achse wirklich vorne bzw. hinten dran ist, unabhängig
 * davon wie eng die Liga beieinander liegt. Die Schriftfarbe bleibt die Achsenfarbe.
 */
function getAreaRankBandClass(rank: number | undefined): string {
  if (!rank || !Number.isFinite(rank)) {
    return "";
  }
  if (rank <= 3) {
    return "nl-rankband-good";
  }
  if (rank <= 6) {
    return "nl-rankband-warn";
  }
  if (rank <= 10) {
    return "nl-rankband-risk";
  }
  return "";
}

/**
 * Modernisierung Saisonstand (Chris: "wie bei NBA oder in der Bundesliga ... dass wir die
 * Tabelle mal hübsch bekommen"): Rang-Chip-Zusatzklasse für die Top-3-Medaillenfarbe —
 * dieselben Tokens wie Podium/NlMedalBadge, nicht neu erfunden. Gilt sowohl für die
 * Rang-Spalte der Daten-Tabelle als auch für den Rang-Chip der Spieltage-Paarungszeile
 * (`renderSpieltagTeamRank`) — eine Quelle für "wie sieht ein Tabellenplatz aus", in beiden
 * Ansichten gleich.
 */
function nlRankTierClass(rank: number | null | undefined): string {
  if (rank == null || !Number.isFinite(rank)) {
    return "";
  }
  if (rank === 1) return " is-rank-1";
  if (rank === 2) return " is-rank-2";
  if (rank === 3) return " is-rank-3";
  return "";
}

/**
 * Liga-Rang je Team für eine Kennzahl, immer über ALLE Zeilen (nicht über die
 * gerade sichtbare Sortierung) — größter Wert = #1.
 *
 * Bei Gleichstand bekommt die ganze Gruppe den SCHLECHTESTEN Rang (1,3,3,4 …)
 * statt des besten. Grund: zu Saisonbeginn stehen ganze Spalten auf 0; mit
 * "bester Rang für alle" würde eine komplett unbespielte Spalte lauter #1
 * ausweisen, obwohl niemand etwas geholt hat.
 */
/**
 * Duenne Huelle um `buildValueRanks` aus `lib/season/season-value-ranks` — die Rechnung selbst
 * liegt dort, weil die Sponsoren-Ziele denselben Rang lesen muessen wie diese Tabelle. Liefe die
 * Zielpruefung auf einer eigenen Rechnung, koennte sie einem Spieler eine Zielmarke verweigern,
 * die seine eigene Tabelle bestaetigt.
 */
function buildValueRanks(
  rows: SeasonV2StandingsRow[],
  getValue: (row: SeasonV2StandingsRow) => number | null | undefined,
): Map<string, number> {
  return buildTeamValueRanks(rows, (row) => row.teamId, getValue);
}

/**
 * „#3" hinter einer PP-Zahl — der Liga-Rang, den dieser Wert bedeutet.
 *
 * GEMELDET VON CHRIS: „5 PPs geholt was rang 3 entspricht — finde das ist eine Info, die überall
 * sein sollte, wo man PPs sieht."
 *
 * Bewusst dieselbe Klasse (`nl-standings-rank-suffix`, inkl. Gold für #1) wie der Rang hinter
 * Marktwert und Gehältern eine Tabelle weiter — dort steht schon exakt dieselbe Aussage in
 * derselben Form. Zwei Schreibweisen für „Rang hinter einem Wert" wären eine Sprache zu viel.
 *
 * Kein Rang OHNE Punkte: bei 0 (oder fehlendem Wert) stünden reihum alle auf demselben Rang, und
 * ein „#28" neben einer 0 liest sich wie eine Wertung, wo schlicht nichts passiert ist.
 */
function renderLeagueRankSuffix(
  rank: number | undefined,
  label: string,
  value: number | null | undefined,
) {
  if (rank == null || !Number.isFinite(rank) || value == null || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return (
    <span
      className={`nl-standings-rank-suffix nl-tnum${rank === 1 ? " is-top" : ""}`}
      title={`${label}: Liga-Rang ${rank} nach geholten PPs`}
    >
      #{rank}
    </span>
  );
}

/**
 * DER BONUS STAND ZWEIMAL IN DERSELBEN ZEILE.
 *
 * `disciplineValues.bonuspunkte` ist der Mutator-Aufschlag der Saison
 * (`season-points-ledger.ts`: `teamSummary.mutatorPpsBonus`). Derselbe Aufschlag steckt aber
 * bereits in JEDER Disziplin-Spalte: der Ledger bucht je Spieler-Zeile
 * `points = Anteil + mutatorPpsBonus` (`resolveAwardedPlayerPoints`) und summiert genau
 * dieses `points` nach `pointsByDiscipline` — und daraus baut `mergeSeasonDisciplineValues`
 * die 20 Disziplin-Spalten und die vier Bereichs-Spalten.
 *
 * Am Live-Abbild vom 11.08. nachgerechnet, beide aktiven Staende, alle 32 Teams:
 * `Σ Disziplin-Spalten − Punkte-Spalte == Bonus-Spalte`, 32 von 32, Abweichung 0,0.
 * Beispiel aus dem aktiven Save `new-game-1786465783606-0kalpx` (Saison 1, Spieltag 2):
 * Pirate Crew — Punkte 20,5 · Bonus 0,3 · Σ Disziplinen 20,8. Betroffen 25 von 32 Teams
 * (0,3–1,2); am Messkoerper `new-game-1785823388048-1hf25q` (Saison 2, Spieltag 10) 32 von 32
 * mit bis zu 6,3 (B-B).
 *
 * Die Tabelle widersprach sich damit selbst: "Punkte + Bonus" ergibt die Disziplin-Summe und
 * ist richtig — "Σ Disziplinen + Bonus" zaehlt den Aufschlag ein zweites Mal.
 *
 * Die BUCHUNG ist nachgemessen korrekt und bleibt unangetastet (0 von 32 Abweichung ueber
 * zehn Spieltage). Geaendert ist allein die Beschriftung: "dav. Bonus" ist die uebliche
 * Schreibweise fuer einen Posten, der in der Summe daneben schon enthalten ist — sie
 * verbietet das Addieren, ohne eine Zahl anzufassen.
 */
const BONUS_DAVON_TITLE =
  "Mutator-Aufschlag der Saison. DAVON-Posten: er steckt bereits in den Disziplin- und " +
  "Bereichs-Spalten dieser Zeile und darf nicht noch einmal addiert werden. " +
  "Es gilt: Punkte + Bonus = Summe der Disziplin-Spalten.";

function getAreaValue(row: SeasonV2StandingsRow, areaId: SeasonDisciplineAreaId): number | null {
  const ledgerValue = areaId === "pow" ? row.pow : areaId === "spe" ? row.spe : areaId === "men" ? row.men : row.soc;
  return resolveSeasonDisciplineAreaTotal(row.disciplineValues, areaId, ledgerValue);
}

/**
 * S5/S4 (Audit Spieltag): `row.points` ist vor dem ersten gewerteten Spieltag
 * `null` (bewusst — "noch keine Wertung") und die Tabelle zeigt dafür „—".
 * `getAreaValue` (POW/SPE/MEN/SOC) liefert in genau derselben Situation aber
 * eine echte `0`, weil die Bereichs-Summe leerer Disziplinwerte technisch 0
 * ist — die Spalte zeigte also für alle 32 Teams farbige Nullen, während die
 * Punkte-Spalte daneben ehrlich „—" sagte. Zwei Antworten auf dieselbe Frage
 * ("gibt es diese Saison schon eine Wertung?"). `row.points` bleibt die EINE
 * Quelle für "diese Zeile hat noch keine Saison-Wertung" — bei `null` zeigen
 * auch die Achsen-Spalten „—" statt einer erfundenen Null.
 */
function formatSeasonAreaValue(row: SeasonV2StandingsRow, value: number | null, digits: number): string {
  if (row.points == null) {
    return "—";
  }
  return formatNlNumber(value, digits);
}

function getBarPercent(value: number | null | undefined, max: number): number {
  if (value == null || !Number.isFinite(value) || value <= 0 || max <= 0) {
    return 0;
  }
  return Math.max(3, Math.min(100, (value / max) * 100));
}

function compareBoardRows(left: SeasonV2StandingsRow, right: SeasonV2StandingsRow): number {
  const leftRank = left.rank != null && Number.isFinite(left.rank) ? left.rank : Number.POSITIVE_INFINITY;
  const rightRank = right.rank != null && Number.isFinite(right.rank) ? right.rank : Number.POSITIVE_INFINITY;
  if (leftRank !== rightRank) {
    return leftRank - rightRank;
  }
  const pointsDelta = (right.points ?? Number.NEGATIVE_INFINITY) - (left.points ?? Number.NEGATIVE_INFINITY);
  if (pointsDelta !== 0) {
    return pointsDelta;
  }
  return left.teamName.localeCompare(right.teamName, "de-DE");
}

type StandingsTopPlayersHoverProps = {
  panelId: string;
  /** Spaltenname fürs Panel ("POW", "GEW", …). */
  columnLabel: string;
  teamName: string;
  entries: SeasonStandingsTopPlayerEntry[] | null | undefined;
  /** Der eigentliche Zellenwert — bleibt unverändert gerendert. */
  children: ReactNode;
  /**
   * Wrapper-Element. Standard `span` (sitzt inline um den Zellwert). Mit `"li"`
   * wird die GANZE Listenzeile zur Hoverfläche — so genutzt bei den Disziplinen
   * im Aufklapp-Detail, wo man über Name/Balken/Wert gleichermaßen hovern
   * können soll und nicht nur über die schmale Zahl.
   */
  as?: "span" | "li";
  className?: string;
  /** Überschrift des Panels — "Top 3" (Achsen) bzw. "Teilnehmer" (Disziplinen). */
  headline?: string;
  title?: string;
};

/**
 * Hover-/Fokus-Panel "Top-3-Spieler des Teams in dieser Spalte" — dasselbe
 * Hover-Portal-Vokabular wie `TeamsKpiHoverPortal` in `FoundationTeamsNewLook`
 * (`.nl-teams-rank-portal`/`.nl-teams-rank-preview`, Sichtbarkeit über das
 * `hidden`-Attribut aus React-State statt CSS-`:hover`), damit kein zweites
 * Popover-System entsteht und die bestehenden globals.css-Regeln greifen.
 * Ohne Einträge (z. B. vor dem ersten gewerteten Spieltag oder in einer
 * Archiv-Saison, wo Live-Werte gelogen wären) wird NUR der Wert gerendert —
 * kein leerer Dialog im Accessibility-Tree, keine erfundene Rangfolge.
 */
function StandingsTopPlayersHover({
  panelId,
  columnLabel,
  teamName,
  entries,
  children,
  as = "span",
  className,
  headline = "Top 3",
  title,
}: StandingsTopPlayersHoverProps) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const Wrapper = as;

  if (!entries || entries.length === 0) {
    // Ohne Einträge kein Panel — der Wrapper bleibt trotzdem stehen, sobald er
    // (wie bei der Disziplin-Zeile) das tragende Layout-Element ist. Der reine
    // Tooltip bleibt erhalten, damit die Zeile nicht stumm wird.
    return as === "span" && !className ? (
      <>{children}</>
    ) : (
      <Wrapper className={className} title={title}>
        {children}
      </Wrapper>
    );
  }

  function cancelClose() {
    if (closeTimer.current != null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function openNow() {
    cancelClose();
    setOpen(true);
  }

  function closeSoon() {
    cancelClose();
    // kleine Verzögerung, damit der Zeiger die Lücke zum Panel überbrücken kann
    closeTimer.current = setTimeout(() => setOpen(false), 90);
  }

  return (
    <Wrapper
      className={className ? `${className} nl-teams-rank-portal` : "nl-teams-rank-portal"}
      title={title}
      onMouseEnter={openNow}
      onMouseLeave={closeSoon}
      onFocus={openNow}
      onBlur={() => {
        cancelClose();
        setOpen(false);
      }}
    >
      {children}
      <div
        id={panelId}
        role="dialog"
        aria-label={`${headline} ${teamName} — ${columnLabel}`}
        className="nl-teams-rank-preview"
        hidden={!open}
      >
        <span className="nl-teams-rank-preview-title">
          {headline} · {columnLabel} — {teamName}
        </span>
        <ol className="nl-teams-rank-preview-list">
          {entries.map((entry, index) => (
            <li key={entry.playerId} className="nl-teams-rank-preview-row">
              <span className="nl-teams-rank-preview-rank nl-tnum">#{index + 1}</span>
              <span className="nl-teams-rank-preview-team">{entry.playerName}</span>
              <span className="nl-teams-rank-preview-points nl-tnum">{formatNlNumber(entry.value, 1)} PPs</span>
            </li>
          ))}
        </ol>
      </div>
    </Wrapper>
  );
}

/**
 * DIE DREI KADER-HOVERS IM SAISONSTAND — Teamname, Marktwert, Gehälter.
 *
 * GEWÜNSCHT VON CHRIS am 23.08.2026: „Können wir bitte diese Hovers auch im Saisonstand einbauen
 * […] weil in der Teamansicht, wenn ich jetzt in 'nem anderen Team drin bin, haben wir solche
 * Hovers ja schon etabliert."
 *
 * DASSELBE PORTAL-VOKABULAR wie `StandingsTopPlayersHover` darüber (`.nl-teams-rank-portal` /
 * `.nl-teams-rank-preview`, Sichtbarkeit über `hidden` aus dem React-State). Ein drittes
 * Popover-System hätte niemand gewollt — die Regeln in `globals.css` greifen so unverändert.
 *
 * Der Inhalt kommt als `panel` herein, weil die drei Hovers verschieden aussehen, sich aber gleich
 * VERHALTEN sollen: gleiche Verzögerung beim Schließen, gleiche Tastatur-Bedienung, gleicher
 * Accessibility-Baum. Ohne Inhalt wird gar kein Dialog gerendert — kein leerer Knoten.
 */
function StandingsKaderHover({
  panelId,
  ariaLabel,
  panel,
  children,
  className,
}: {
  panelId: string;
  ariaLabel: string;
  panel: ReactNode | null;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!panel) {
    return <>{children}</>;
  }

  function cancelClose() {
    if (closeTimer.current != null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  return (
    <span
      className={`nl-teams-rank-portal${className ? ` ${className}` : ""}`}
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={() => {
        cancelClose();
        // Kleine Verzoegerung, damit der Zeiger die Luecke zum Panel ueberbruecken kann.
        closeTimer.current = setTimeout(() => setOpen(false), 90);
      }}
      onFocus={() => {
        cancelClose();
        setOpen(true);
      }}
      onBlur={() => {
        cancelClose();
        setOpen(false);
      }}
    >
      {children}
      <div id={panelId} role="dialog" aria-label={ariaLabel} className="nl-teams-rank-preview" hidden={!open}>
        {panel}
      </div>
    </span>
  );
}

/** Eine Wert-Liste (MW oder Gehalt) als Panel-Inhalt. */
function renderKaderListePanel(input: {
  titel: string;
  teamName: string;
  liste: SaisonstandHoverListe;
  einheit?: string;
  mitVertrag?: boolean;
}): ReactNode {
  const { titel, teamName, liste, mitVertrag } = input;
  return (
    <>
      <span className="nl-teams-rank-preview-title">
        {titel} — {teamName} · {formatNlMoney(liste.summe)}
      </span>
      <ol className="nl-teams-rank-preview-list">
        {liste.zeilen.map((zeile: SaisonstandHoverListe["zeilen"][number]) => (
          <li key={zeile.playerId} className="nl-teams-rank-preview-row">
            <span className="nl-teams-rank-preview-team">
              {zeile.name}
              {mitVertrag && zeile.contractShape ? (
                <span className="nl-standings-hover-shape">{CONTRACT_SHAPE_SHORT[zeile.contractShape] ?? "STD"}</span>
              ) : null}
              {mitVertrag && zeile.vertragBis != null ? (
                <VertragsEnde saison={zeile.vertragBis} className="nl-standings-hover-years" />
              ) : null}
            </span>
            <span className="nl-teams-rank-preview-points nl-tnum">
              {formatNlMoney(zeile.wert)}
              <span className="nl-standings-hover-share">{Math.round(zeile.anteil * 100)} %</span>
            </span>
          </li>
        ))}
      </ol>
      {liste.weitere > 0 ? (
        <span className="nl-standings-hover-rest">
          + {liste.weitere} weitere · {formatNlMoney(liste.weitereSumme)}
        </span>
      ) : null}
      {liste.ohneWert > 0 ? (
        <span className="nl-standings-hover-rest">
          {liste.ohneWert} ohne Angabe — nicht mitgezählt.
        </span>
      ) : null}
    </>
  );
}

/** Kurzform der Vertragsform, wie im Team-Profil. */
const CONTRACT_SHAPE_SHORT: Record<string, string> = {
  front_loaded: "FL",
  back_loaded: "BL",
  standard: "STD",
};

export default function SeasonStandingsNewLook({
  selectedSeasonId,
  selectedSeasonLabel,
  sourceLabel,
  sourceBadgeLabel,
  isArchived,
  isSeasonEnded = false,
  seasonOptions,
  selectedTeamSummary,
  leaderTeam,
  momentumTeam,
  pressureTeam,
  standingsRows,
  topPlayers,
  gmRows,
  archiveRows,
  disciplineLeaders,
  rivalTeamIds,
  titleRace,
  teamTopPlayersByColumn,
  teamFormCardBonusByTeamId,
  areaVerhaeltnisByTeamId,
  teamBilanzByTeamId,
  teamStrengthRankByTeamId,
  onChangeSeason,
  onOpenTeam,
  onOpenPlayer,
  onOpenRanks,
  onOpenPrize,
  isLoading = false,
  spieltage,
  currentMatchdayId = null,
}: SeasonStandingsV2ClientProps) {
  const isRivalTeam = (teamId: string) => rivalTeamIds?.has(teamId) ?? false;
  /**
   * Zeilen-Hervorhebung NUR, wenn der Titel noch offen ist. Ist die Meisterschaft rechnerisch
   * entschieden (`contenderIds.size <= 1` — nur noch der Führende selbst „im Rennen"), läse eine
   * einzelne golden leuchtende Zeile absurd; dafür gibt es stattdessen die Kopfzeilen-Notiz mit
   * dem anderen Text (`renderTitleRaceNote`).
   */
  const isTitleContender = (teamId: string) =>
    titleRace != null && titleRace.leaderId != null && titleRace.contenderIds.size > 1 && titleRace.contenderIds.has(teamId);
  // Start bewusst deterministisch mit dem Standard (SSR/Client identisch, keine
  // Hydration-Warnung); die gespeicherte Präferenz zieht direkt nach dem Mount nach.
  const [mode, setMode] = useState<NlStandingsMode>(NL_STANDINGS_DEFAULT_MODE);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [boardSort, setBoardSort] = useState<NlBoardSortKey>("rank");
  const [tableSort, setTableSort] = useState<{ key: NlTableSortKey; dir: "asc" | "desc" }>({
    key: "rank",
    dir: "asc",
  });
  // T-101: "Zu meinem Team springen" — scrollt die `.is-selected`-Zeile im
  // Board/in der Tabelle in den sichtbaren Bereich. Root-Ref statt globalem
  // `document.querySelector`, damit nur innerhalb dieser Komponente gesucht wird.
  const rootRef = useRef<HTMLDivElement | null>(null);
  // T-085: Fokus-Ziel für die Pfeiltasten-Navigation der Sortier-Radiogroup.
  const sortBarButtonRefs = useRef<Partial<Record<NlBoardSortKey, HTMLButtonElement | null>>>({});
  // "Neuer Look" (#37, flag-gated, additiv): KPI-Ranking-Drawer statt voller
  // Navigation beim Klick auf Punkte-/MW-Chips — Zeilen kommen aus `boardRows`,
  // das hier schon existiert, es wird nichts neu berechnet.
  const [rankingDrawerMetric, setRankingDrawerMetric] = useState<"points" | "mw" | null>(null);
  const [rankingDrawerHighlightId, setRankingDrawerHighlightId] = useState<string | null>(null);

  // Präferenz-Scope: das eigene Team. Wechselt der Manager (Solo-4/Online) das
  // Team, zieht dessen eigene zuletzt genutzte Ansicht nach.
  const modeScopeTeamId = selectedTeamSummary?.teamId ?? null;

  useEffect(() => {
    const stored = readStoredStandingsMode(modeScopeTeamId);
    setMode(stored ?? NL_STANDINGS_DEFAULT_MODE);
  }, [modeScopeTeamId]);

  // Task #159 Punkt 2 ("Spieltage"-Modus): nur bei Battle-Saves mit echtem Fixture-Plan
  // angeboten; Manager-Saves (`spieltage` fehlt/`verfuegbar: false`) bleiben unberührt — kein
  // vierter Reiter, bit-identisches Verhalten zu vorher.
  const spieltageVerfuegbar = spieltage?.verfuegbar ?? false;
  const standingsModeItems = useMemo(() => buildStandingsModeItems(spieltageVerfuegbar), [spieltageVerfuegbar]);
  // Gespeicherte Präferenz könnte "spieltage" sein, obwohl der aktuelle Save das gar nicht
  // anbietet (z. B. Teamwechsel zu einem Manager-Save) — dann ehrlich auf den Standard zurück,
  // statt eine leere Ansicht zu zeigen.
  const effectiveMode: NlStandingsMode = mode === "spieltage" && !spieltageVerfuegbar ? NL_STANDINGS_DEFAULT_MODE : mode;

  const [spieltagMatchdayId, setSpieltagMatchdayId] = useState<string | null>(null);

  // Default = letzter gespielter/aktueller Spieltag (vom Host vorgerechnet). Zieht nach, wenn
  // der Save wechselt oder noch keine Auswahl getroffen wurde — überschreibt aber NICHT, sobald
  // der Spieler selbst schon navigiert hat (Referenz bleibt stabil, solange derselbe Save aktiv ist).
  useEffect(() => {
    if (!spieltage?.verfuegbar) {
      setSpieltagMatchdayId(null);
      return;
    }
    setSpieltagMatchdayId((current) =>
      current != null && spieltage.matchdayOptions.some((option) => option.id === current)
        ? current
        : spieltage.defaultMatchdayId,
    );
  }, [spieltage]);

  const handleModeChange = useCallback(
    (next: NlStandingsMode) => {
      setMode(next);
      writeStoredStandingsMode(modeScopeTeamId, next);
    },
    [modeScopeTeamId],
  );

  const boardRows = useMemo(() => [...standingsRows].sort(compareBoardRows), [standingsRows]);

  /**
   * Task #159 (Saisonstand-UI, 2×16 Bundesliga-Stil): `true`, sobald IRGENDEINE Zeile einer
   * Liga zugeordnet ist (`leagueTier` gesetzt, siehe `isLeagueSplitActive`/`getLeagueOf` in
   * `lib/season/league-split.ts` — hier bewusst ohne eigenen Import, die Information kommt
   * schon fertig in den Zeilen an). Legacy-32er-Saves (jeder heutige Manager-Save, jeder
   * Battle-Save vor dem Liga-Split) liefern durchgehend `leagueTier: null` und bleiben damit
   * exakt beim bisherigen Verhalten — eine einzige Tabelle, unveraendert.
   */
  const hasLeagueSplit = useMemo(() => boardRows.some((row) => row.leagueTier != null), [boardRows]);

  /**
   * Task #159 ("Tabelle wie in der Bundesliga MIT Punkteverhältnis", Chris): `true`, sobald
   * IRGENDEINE Zeile ein `verhaeltnis` trägt. Das Feld ist nur in Battle-Saves gesetzt
   * (`StandingRecord.verhaeltnis`, seit PR #1266) — jeder Manager-Save liefert durchgehend
   * `null` und zeigt die neue "Verh."-Spalte dann gar nicht erst (bit-identisches Markup zu
   * vorher).
   */
  const hasVerhaeltnis = useMemo(() => boardRows.some((row) => row.verhaeltnis != null), [boardRows]);
  // TV-Gelder (Ligageld) als eigene Spalte, nur wenn die GuV den Posten fuehrt; "Sponsoren" zeigt dann den Rest (Summe bleibt gleich).
  const hatTvGeld = useMemo(() => boardRows.some((row) => tvGeldVonZeile(row) != null), [boardRows]);

  /**
   * Chris (02.11.): „Alle sind 1v1 Duelle zwischen den teams" — Sieg/Unentschieden/Niederlage je
   * Team (`summiereSaisonBilanz`). Nur Battle-Saves liefern eine Karte; im Manager Mode und in einer
   * Archiv-Saison ist sie `null`, und weder Spalte noch Chip erscheinen (Markup unveraendert).
   */
  const hasBilanz = teamBilanzByTeamId != null && teamBilanzByTeamId.size > 0;
  function renderBilanzWert(teamId: string) {
    const bilanz = teamBilanzByTeamId?.get(teamId) ?? null;
    if (!bilanz) return { text: "—", title: "Noch kein Duell gewertet" };
    return { text: formatiereBilanz(bilanz), title: beschreibeBilanz(bilanz) };
  }

  // Task #159 Punkt 2: Team-Name/-Logo für die Spieltage-Paarungszeilen — keine neuen Daten,
  // dieselben Zeilen, die Board/Daten/Vereine schon zeigen.
  const standingsRowByTeamId = useMemo(() => new Map(boardRows.map((row) => [row.teamId, row] as const)), [boardRows]);

  // PERFORMANCE-AUFLAGE (Opus-Review zu PR #1276, 17.10.): `getUebersicht` baut die teure volle
  // Paarungs-Uebersicht lazy, NUR für diesen einen Spieltag — `spieltage` bekommt vom Host nur
  // bei echter `gameState`-Aenderung eine neue Referenz, dieses Memo entspricht also effektiv
  // `[gameState, spieltagMatchdayId]`, ohne dass diese Komponente selbst `gameState` braucht.
  const activeSpieltagUebersicht = useMemo(() => {
    if (!spieltage?.verfuegbar || spieltagMatchdayId == null) {
      return null;
    }
    return spieltage.getUebersicht(spieltagMatchdayId);
  }, [spieltage, spieltagMatchdayId]);

  /**
   * Chris, Spieltage-Screenshot, wörtlich: „hier kannst du links liga 1 und rechts liga 2
   * matchups machen" — bei aktivem Liga-Split stehen ab jetzt BEIDE Ligen gleichzeitig (eigene
   * Spalte je Liga in `renderSpieltageMode`), kein Umschalter mehr zwischen ihnen. Ohne Split
   * (Legacy-32er) landet alles in `unassigned` und die Ansicht bleibt eine einzige Liste wie
   * vorher.
   */
  const spieltagPaarungenByLeague = useMemo(
    () => splitSpieltagItemsByLeague(activeSpieltagUebersicht?.paarungen ?? []),
    [activeSpieltagUebersicht],
  );
  const spieltagPodsByLeague = useMemo(
    () => splitSpieltagItemsByLeague(activeSpieltagUebersicht?.miniDmPods ?? []),
    [activeSpieltagUebersicht],
  );

  /**
   * Durchklick-Test (G2): Gibt es in dieser Saison schon IRGENDEINE Wertung?
   * Vor Spieltag 1 ist `row.points` überall `null` — die Ränge 1–32 sind dann
   * der ENDSTAND DER VORSAISON (deckungsgleich mit der Ewigen Tabelle), also
   * die Startplätze der neuen Saison. Das ist eine legitime Reihenfolge, sie
   * muss nur gesagt werden (die Arena macht es vor: „die Reihenfolge sind die
   * Startplätze aus dem Endstand der Vorsaison"). Was dagegen NICHT geht:
   * Gold/Silber/Bronze für 0 Punkte — Medaillen-Optik gibt es erst, wenn
   * mindestens ein Team eine echte Saison-Wertung trägt.
   */
  const hasSeasonScoring = useMemo(
    () => boardRows.some((row) => row.points != null && Number.isFinite(row.points)),
    [boardRows],
  );

  const displayBoardRows = useMemo(() => {
    if (boardSort === "rank") {
      return boardRows;
    }
    return [...boardRows].sort((left, right) => {
      const leftValue = getAreaValue(left, boardSort);
      const rightValue = getAreaValue(right, boardSort);
      const delta =
        (rightValue != null && Number.isFinite(rightValue) ? rightValue : Number.NEGATIVE_INFINITY) -
        (leftValue != null && Number.isFinite(leftValue) ? leftValue : Number.NEGATIVE_INFINITY);
      if (delta !== 0) {
        return delta;
      }
      return left.teamName.localeCompare(right.teamName, "de-DE");
    });
  }, [boardRows, boardSort]);

  /**
   * Formkarten-Tank je Team: was die Saison an positivem Nennwert hergibt, und was davon
   * noch ungespielt ist. Muss VOR `sortedTableRows` stehen — die Sortierung nach beiden
   * Formkarten-Spalten liest diese Karten bereits im Render.
   *
   * Chris: „in der formkarten spalte soll generell immer die summe stehen die AM ANFANG der
   * saison den teams zur verfuegung stand ... dann weiss man wie viel luft noch im tank ist".
   * Vorher stand hier `entry.total`, die Summe der GESPIELTEN Nennwerte — eine Zahl, die
   * bauartbedingt fast immer ≤ 0 ist (die Karten kommen als gespiegeltes Paar +x/−x, und die
   * negativen wirft man zuerst ab, weil ungespielte negative Karten am Saisonende Punkte
   * kosten). Am Live-Save galt das fuer alle 32 Teams.
   */
  const formCardTotalByTeamId = useMemo(() => {
    const totals = new Map<string, number>();
    if (!teamFormCardBonusByTeamId) {
      return totals;
    }
    for (const [teamId, entry] of teamFormCardBonusByTeamId) {
      totals.set(teamId, entry.poolPositive);
    }
    return totals;
  }, [teamFormCardBonusByTeamId]);

  const formCardLeftByTeamId = useMemo(() => {
    const left = new Map<string, number>();
    if (!teamFormCardBonusByTeamId) {
      return left;
    }
    for (const [teamId, entry] of teamFormCardBonusByTeamId) {
      left.set(teamId, entry.remainingPositive);
    }
    return left;
  }, [teamFormCardBonusByTeamId]);

  const sortedTableRows = useMemo(() => {
    const direction = tableSort.dir === "asc" ? 1 : -1;
    return [...boardRows].sort((left, right) => {
      const leftValue = getTableSortValue(left, tableSort.key, formCardTotalByTeamId, formCardLeftByTeamId);
      const rightValue = getTableSortValue(right, tableSort.key, formCardTotalByTeamId, formCardLeftByTeamId);
      let result =
        typeof leftValue === "string" || typeof rightValue === "string"
          ? String(leftValue).localeCompare(String(rightValue), "de-DE")
          : leftValue - rightValue;
      if (result === 0) {
        result = (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY);
      }
      return result * direction;
    });
  }, [boardRows, tableSort]);

  // B3: Das Podium folgt exakt den ANGEZEIGTEN Punkten (nicht dem gespeicherten
  // `rank`, falls beide in den Rohdaten auseinanderlaufen). Reihenfolge, Medaille,
  // "Spitze" und Rückstands-Label stützen sich damit auf dieselbe Kennzahl — der
  // Platz 1 ist garantiert das Team mit den meisten Punkten. Gleichstände lösen
  // wir über den Standings-Rang und dann den Teamnamen auf.
  const podiumRows = useMemo(
    () =>
      [...boardRows]
        .filter((row) => row.points != null && Number.isFinite(row.points))
        .sort((left, right) => {
          const pointsDelta = (right.points as number) - (left.points as number);
          if (pointsDelta !== 0) {
            return pointsDelta;
          }
          const leftRank = left.rank != null && Number.isFinite(left.rank) ? left.rank : Number.POSITIVE_INFINITY;
          const rightRank = right.rank != null && Number.isFinite(right.rank) ? right.rank : Number.POSITIVE_INFINITY;
          if (leftRank !== rightRank) {
            return leftRank - rightRank;
          }
          return left.teamName.localeCompare(right.teamName, "de-DE");
        })
        .slice(0, 3),
    [boardRows],
  );

  const topPlayersStrip = useMemo(() => topPlayers.slice(0, 10), [topPlayers]);

  /**
   * „Top-Spieler der Saison" mit zehn Zeilen voller „—" ist keine Rangliste,
   * sondern eine Behauptung. Stehen ALLE Kandidaten ohne PPs da (vor dem
   * ersten gewerteten Spieltag), rendert stattdessen das geteilte
   * Leerzustand-Primitive `VeloPendingRanking` — dasselbe, das Arena, Ranks,
   * Ergebnisseite und Leaders für exakt diese Situation benutzen.
   */
  const topPlayersPending = useMemo(
    () => topPlayersStrip.length > 0 && topPlayersStrip.every((player) => player.pps == null),
    [topPlayersStrip],
  );

  const leaderPoints = useMemo(
    () =>
      boardRows.reduce(
        (max, row) => (row.points != null && Number.isFinite(row.points) && row.points > max ? row.points : max),
        0,
      ),
    [boardRows],
  );

  const areaMaxById = useMemo(() => {
    const result: Record<SeasonDisciplineAreaId, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
    for (const group of SEASON_DISCIPLINE_AREA_GROUPS) {
      for (const row of boardRows) {
        const value = getAreaValue(row, group.id);
        if (value != null && Number.isFinite(value) && value > result[group.id]) {
          result[group.id] = value;
        }
      }
    }
    return result;
  }, [boardRows]);

  const areaRadarMax = useMemo(() => Math.max(1, ...Object.values(areaMaxById)), [areaMaxById]);

  const disciplineMaxByKey = useMemo(() => {
    const result = new Map<SeasonDisciplineKey, number>();
    for (const group of SEASON_DISCIPLINE_AREA_GROUPS) {
      for (const key of group.keys) {
        let max = 0;
        for (const row of boardRows) {
          const value = row.disciplineValues[key];
          if (value != null && Number.isFinite(value) && value > max) {
            max = value;
          }
        }
        result.set(key, max);
      }
    }
    return result;
  }, [boardRows]);

  /** Rückstand des eigenen Teams auf den Spitzenreiter (Punkte). */
  const ownGapToLeader = useMemo(() => {
    if (!selectedTeamSummary || selectedTeamSummary.points == null || !Number.isFinite(selectedTeamSummary.points)) {
      return null;
    }
    return leaderPoints - selectedTeamSummary.points;
  }, [selectedTeamSummary, leaderPoints]);
  const ownGapToLeaderLabel =
    ownGapToLeader == null ? "—" : ownGapToLeader <= 0 ? "Spitze" : formatNlNumber(ownGapToLeader, 1);

  // BUGFIX (Durchklick, „Saisonstand-Kacheln zählen durch negative Zwischenwerte hoch"):
  // die drei „Dein Team"-Chips liefen vorher über `useCountUp`. Beim Seitenaufbau stand
  // dadurch sekundenlang „Rang #−2" / „MW −15,7 Mio" auf dem Schirm (rAF-Zeitstempel vor
  // dem Animationsstart → negativer Fortschritt; unter Last fror genau dieser Frame ein —
  // Klammer inzwischen in `useCountUp` selbst). Ein Rang ist außerdem eine Ordnungszahl:
  // jeder Zwischenstand („#0", „#11" auf dem Weg zu „#23") ist ein Zustand, den es nicht
  // gibt. Gleiches Vorgehen wie Markt-Audit F1 auf der Finanzen-Seite („Geldzahlen stehen
  // ab dem ersten Frame fest"): keine Zähler-Animation auf Rang/Punkten/Marktwert.
  const animatedOwnRank = selectedTeamSummary?.rank ?? null;
  const animatedOwnPoints = selectedTeamSummary?.points ?? null;
  const animatedOwnMarketValue = selectedTeamSummary?.marketValueTotal ?? null;

  /**
   * Daten-Modus-Balkenchart: folgt standardmäßig `points`, schwenkt aber
   * auf die Bereichspunkte (POW/SPE/MEN/SOC) um, sobald über die
   * Tabellen-Sortierung eine dieser Spalten aktiv ist ("Chart folgt Sort").
   */
  const datenChartMetric = useMemo(() => {
    const activeArea = SEASON_DISCIPLINE_AREA_GROUPS.find((group) => group.id === tableSort.key);
    if (!activeArea) {
      return null;
    }
    return { areaId: activeArea.id, label: activeArea.label, tone: activeArea.id as NlTone };
  }, [tableSort.key]);

  const datenChartBars = useMemo<NlBarChartBar[]>(
    () =>
      sortedTableRows.map((row) => {
        const isPodium = row.rank != null && row.rank >= 1 && row.rank <= 3;
        const value = datenChartMetric ? getAreaValue(row, datenChartMetric.areaId) : row.points;
        const tone: NlTone = row.isSelected ? "accent" : datenChartMetric ? datenChartMetric.tone : isPodium ? "good" : "neutral";
        return { label: row.teamCode, value: value ?? 0, tone };
      }),
    [sortedTableRows, datenChartMetric],
  );

  const datenChartAriaLabel = datenChartMetric
    ? `Bereichspunkte ${datenChartMetric.label} je Team, folgt der aktiven Tabellensortierung (dein Team hervorgehoben)`
    : "Punkte je Team, in der Reihenfolge der Tabelle darunter (dein Team hervorgehoben)";

  /**
   * Trägt das Balkenchart überhaupt eine Aussage? Vor dem ersten gewerteten Spieltag steht
   * jedes Team bei 0 — dann bleibt vom Chart nur eine Reihe Nullen über den Teamkürzeln
   * übrig, die eine volle Bildschirmhöhe kostet, ohne etwas zu zeigen. In dem Fall wird es
   * ausgeblendet; sobald irgendein Team einen Wert hat, erscheint es wieder.
   */
  const datenChartHasData = useMemo(
    () => datenChartBars.some((bar) => Number.isFinite(bar.value) && bar.value !== 0),
    [datenChartBars],
  );

  /**
   * Fable-Audit 14.11. #8, nachgemessen statt nur aus dem Dokument übernommen: Live geprüft
   * (`npm run dev` am Save-Abbild) zeigen vor Spieltag 1 NICHT acht Spalten gleichzeitig "—"
   * oder "0" — Formkarten/Rest tragen bereits den real zugeteilten Kartenpool (unabhängig vom
   * Spieltag), Verl. zeigt eine echte, gezählte 0 (noch keine Verletzung). Ehrlich leer sind
   * nur „dav. Bonus" und die vier Achsen-Spalten (POW/SPE/MEN/SOC) — `row.points == null` ist
   * dafür bereits das kanonische Signal (s. `formatSeasonAreaValue`). Fünf Spalten × 16 Zeilen
   * sind trotzdem genug "—", um denselben Hinweis wie die Ewige Tabelle zu rechtfertigen: EIN
   * Satz vor der Tabelle statt der Platzhalter einzeln zu erklären — keine Spalte entfernt,
   * keine Sortierbarkeit angefasst.
   */
  const seasonStandingsPlaceholdersActive = useMemo(
    () => standingsRows.length > 0 && standingsRows.every((row) => row.points == null),
    [standingsRows],
  );

  /**
   * Liga-Rang je Bereichsspalte (POW/SPE/MEN/SOC) für die Einfärbung der Tabellenzellen.
   * Gerankt wird immer gegen ALLE Teams der Tabelle, nicht gegen die gerade sichtbare
   * Sortierung — die Farbe eines Wertes darf sich nicht ändern, nur weil anders sortiert
   * wird.
   *
   * Bei Gleichstand bekommt die ganze Gruppe den SCHLECHTESTEN Rang der Gruppe (1,3,3,4 …).
   * Grund: zu Saisonbeginn stehen ganze Achsen noch auf 0. Mit dem üblichen "bester Rang für
   * alle" (1,2,2,4) würde eine komplett unbespielte Spalte grün leuchten, obwohl niemand
   * etwas geholt hat. Mit dem schlechtesten Rang rutscht so eine Gruppe automatisch aus den
   * Bändern heraus und die Spalte bleibt neutral.
   */
  const areaRanksByTeam = useMemo(() => {
    const ranks = {} as Record<SeasonDisciplineAreaId, Map<string, number>>;
    for (const group of SEASON_DISCIPLINE_AREA_GROUPS) {
      ranks[group.id] = buildValueRanks(standingsRows, (row) => getAreaValue(row, group.id));
    }
    return ranks;
  }, [standingsRows]);

  /**
   * Liga-Rang je EINZELNER Disziplin — für das Aufklapp-Panel „Disziplinen nach Bereich".
   *
   * GEMELDET VON CHRIS: „Können wir wenn wir die Punkte ausklappen, neben den geholten Punkten in
   * den Diszis auch den Rank schreiben? Also zb MIN (2) 5 #3 — also 5 PPs geholt was rang 3
   * entspricht. Finde das ist eine Info, die überall sein sollte, wo man PPs sieht."
   *
   * Dieselbe Rechnung wie bei den Bereichsspalten (`buildValueRanks`, gegen ALLE Teams der Tabelle,
   * nicht gegen die aktive Sortierung) — nur eine Ebene tiefer. Auch der Gleichstand wird gleich
   * behandelt: die ganze Gruppe bekommt den SCHLECHTESTEN Rang. Zu Saisonbeginn stehen ganze
   * Disziplinen auf 0; mit „bester Rang für alle" stünde dort bei jedem Team #1, obwohl niemand
   * etwas geholt hat.
   */
  const disciplineRanksByTeam = useMemo(() => {
    const ranks = new Map<SeasonDisciplineKey, Map<string, number>>();
    for (const group of SEASON_DISCIPLINE_AREA_GROUPS) {
      for (const key of group.keys) {
        ranks.set(key, buildValueRanks(standingsRows, (row) => row.disciplineValues[key]));
      }
    }
    return ranks;
  }, [standingsRows]);

  /**
   * Liga-Rang für Marktwert und Gehaltssumme — als kompaktes „#N" direkt hinter
   * dem Geldwert in DERSELBEN Spalte. Beide Male absteigend gerankt: der höchste
   * Marktwert ist #1, ebenso die höchste Gehaltssumme (teuerster Kader). Gerankt
   * wird gegen alle Teams, nicht gegen die aktive Sortierung — der Rang darf sich
   * nicht ändern, nur weil die Tabelle anders sortiert wird.
   */
  const marketValueRanks = useMemo(() => buildValueRanks(standingsRows, (row) => row.marketValueTotal), [standingsRows]);
  const salaryRanks = useMemo(() => buildValueRanks(standingsRows, (row) => row.salaryTotal), [standingsRows]);

  function toggleExpanded(teamId: string) {
    setExpandedTeamId((current) => (current === teamId ? null : teamId));
  }

  /**
   * T-101 "Zu meinem Team springen": scrollt die aktuell sichtbare
   * `.is-selected`-Zeile (Board-Zeile ODER Tabellenzeile, je nach Modus) in
   * den sichtbaren Bereich. Kein neuer State — reine DOM-Navigation, respektiert
   * `prefers-reduced-motion` (kein Smooth-Scroll bei reduzierter Bewegung).
   */
  function scrollToOwnTeam() {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    const target = root.querySelector<HTMLElement>(".is-selected");
    if (!target) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
  }

  /**
   * Rangliste für den KPI-Ranking-Drawer (#37): "points" folgt derselben
   * Reihenfolge wie das Board (`boardRows`, bereits nach Rang sortiert),
   * "mw" sortiert dieselben Zeilen nach Marktwert neu. Keine neue
   * Datenquelle — nur eine andere Ansicht auf `boardRows`.
   */
  const rankingDrawerRows = useMemo<NlRankingDrawerRow[]>(() => {
    if (rankingDrawerMetric === "points") {
      return boardRows.map((row) => ({
        id: row.teamId,
        rank: row.rank ?? 0,
        name: row.teamName,
        sub: row.teamCode,
        value: row.points,
        tone: "accent",
        isOwn: row.isSelected,
      }));
    }
    if (rankingDrawerMetric === "mw") {
      return [...boardRows]
        .sort(
          (left, right) =>
            (right.marketValueTotal ?? Number.NEGATIVE_INFINITY) - (left.marketValueTotal ?? Number.NEGATIVE_INFINITY),
        )
        .map((row, index) => ({
          id: row.teamId,
          rank: index + 1,
          name: row.teamName,
          sub: row.teamCode,
          value: row.marketValueTotal,
          tone: "neutral",
          isOwn: row.isSelected,
        }));
    }
    return [];
  }, [rankingDrawerMetric, boardRows]);

  function openRankingDrawer(metric: "points" | "mw", highlightTeamId: string) {
    setRankingDrawerMetric(metric);
    setRankingDrawerHighlightId(highlightTeamId);
  }

  function closeRankingDrawer() {
    setRankingDrawerMetric(null);
    setRankingDrawerHighlightId(null);
  }

  function toggleTableSort(key: NlTableSortKey) {
    setTableSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "rank" || key === "team" ? "asc" : "desc" },
    );
  }

  function tableSortArrow(key: NlTableSortKey) {
    if (tableSort.key !== key) {
      return "↕";
    }
    return tableSort.dir === "asc" ? "↑" : "↓";
  }

  function renderTableSortHeader(key: NlTableSortKey, label: string, title?: string) {
    return (
      <button
        type="button"
        className={`nl-standings-sort-th${tableSort.key === key ? " is-active" : ""}`}
        onClick={() => toggleTableSort(key)}
        aria-label={`Nach ${label} sortieren`}
        title={title}
      >
        <span>{label}</span>
        <b aria-hidden="true">{tableSortArrow(key)}</b>
      </button>
    );
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLDivElement>, teamId: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleExpanded(teamId);
    }
  }

  /**
   * Rang-Movement-Chip (Board-Zeile, Wave D · D4): Δ Gesamtrang gegenüber dem
   * LETZTEN Spieltag aus dem Feld-Rennen-Ledger (`fieldRaceRankDelta`). Das ist
   * die eigentliche Pro-Spieltag-Bewegung des Feldrennens (▲ Plätze gut / ▼ ab).
   * Am ersten Spieltag (kein Vorwert) bewusst "—" statt eines erfundenen Deltas.
   */
  function renderMomentumChip(row: SeasonV2StandingsRow) {
    const delta = row.fieldRaceRankDelta;
    const hasDelta = delta != null && Number.isFinite(delta);
    return (
      <span
        className="nl-standings-momentum-chip"
        title="Rang-Movement: Δ Gesamtrang gegenüber dem letzten Spieltag"
      >
        <span className="nl-standings-momentum-chip-label">Spieltag</span>
        {hasDelta ? (
          <NlDeltaChip
            value={delta as number}
            format={(n) => (n === 0 ? "±0" : `${n > 0 ? "+" : ""}${formatNlNumber(n, 0)}`)}
            title="Rang-Bewegung gegenüber dem letzten Spieltag"
            className="nl-standings-momentum-delta"
          />
        ) : (
          <span className="nl-standings-momentum-delta is-flat nl-tnum" title="Erster Spieltag — noch keine Bewegung">
            —
          </span>
        )}
      </span>
    );
  }

  /**
   * Rang-Bewegung in der Rang-Spalte der Daten-Tabelle.
   *
   * Vorher hing hier ausschliesslich `row.rankDiff` — und das ist die Bewegung
   * seit SAISONSTART. Die wird erst beim Saisonabschluss geschrieben
   * (`cash-prize-apply-service`), in der laufenden Saison steht sie auf 0 bzw.
   * fehlt. Ergebnis: die Spalte blieb ueber die komplette Saison leer, obwohl
   * genau hier "wer hat sich seit dem letzten Spieltag bewegt?" hingehoert.
   *
   * Jetzt fuehrt das Spieltags-Delta aus dem Feld-Rennen-Ledger
   * (`fieldRaceRankDelta`, dieselbe Quelle wie der Board-Chip). Nur wenn es das
   * nicht gibt (erster Spieltag, Archiv-Snapshot) faellt die Zelle auf die
   * Saisonstart-Bewegung zurueck — mit eigenem Tooltip, damit die beiden
   * Groessen nie verwechselt werden.
   */
  function renderRankMovementChip(row: SeasonV2StandingsRow) {
    const matchdayDelta = row.fieldRaceRankDelta;
    if (matchdayDelta != null && Number.isFinite(matchdayDelta)) {
      return (
        <NlDeltaChip
          value={matchdayDelta}
          format={(n) => (n === 0 ? "±0" : `${n > 0 ? "+" : ""}${formatNlNumber(n, 0)}`)}
          title="Rang-Bewegung gegenüber dem letzten Spieltag"
        />
      );
    }
    if (row.rankDiff != null && Number.isFinite(row.rankDiff) && row.rankDiff !== 0) {
      return (
        <NlDeltaChip
          value={row.rankDiff}
          format={(n) => `${n > 0 ? "+" : ""}${formatNlNumber(n, 0)}`}
          title="Rang-Bewegung seit Saisonstart"
        />
      );
    }
    return null;
  }

  function renderAreaMiniBars(row: SeasonV2StandingsRow) {
    return (
      <div className="nl-standings-areas" role="group" aria-label={`Bereichspunkte ${row.teamName}`}>
        {SEASON_DISCIPLINE_AREA_GROUPS.map((group) => {
          const value = getAreaValue(row, group.id);
          // S5/S4: dieselbe „—" statt farbiger Null wie in der Daten-Tabelle —
          // eine Quelle (row.points), zwei Ansichten.
          const displayValue = formatSeasonAreaValue(row, value, 0);
          const areaTitle =
            row.points == null
              ? `${group.label}: noch keine Wertung — füllt sich ab Spieltag 1`
              : `${group.label}: ${formatNlNumber(value, 1)} Bereichspunkte`;
          return (
            <span
              key={group.id}
              className={`nl-standings-area ${nlToneClass(group.id)}`}
              title={areaTitle}
              aria-label={areaTitle}
            >
              <span className="nl-standings-area-label">{group.label}</span>
              <NlProgressBar
                className="nl-standings-area-bar"
                value={getBarPercent(value, areaMaxById[group.id])}
                max={100}
                tone={group.id}
                showValue={false}
              />
              {/* Hover auf den Bereichswert: Top-3-Spieler des Teams nach PPs in genau dieser Achse. */}
              <StandingsTopPlayersHover
                panelId={`nl-standings-top3-board-${row.teamId}-${group.id}`}
                columnLabel={group.label}
                teamName={row.teamName}
                entries={teamTopPlayersByColumn?.get(row.teamId)?.[group.id]}
              >
                <span className="nl-standings-area-value nl-tnum">{displayValue}</span>
              </StandingsTopPlayersHover>
            </span>
          );
        })}
      </div>
    );
  }

  /**
   * Disziplinen nach Bereich gruppiert (POW/SPE/MEN/SOC), je Disziplin
   * Name + Punkte aus `row.disciplineValues` mit dünnem Balken relativ zu
   * `disciplineMaxByKey`. Geteilt zwischen Board-Expand und Daten-Tabelle.
   */
  /**
   * Disziplin-Reihenfolge der Aufklapp-Gruppen: KANONISCH (TDM · Mini DM ·
   * Gewichtheben · …), nicht nach Kadergroesse. `SEASON_DISCIPLINE_AREA_GROUPS`
   * sortiert nach Spielerzahl — das war eine Anforderung an die RANG-Tabelle und
   * ist ueber den gemeinsamen Export hier mitgelaufen, wo man die uebliche
   * Reihenfolge erwartet.
   */
  const standardOrderKeysByArea = useMemo(
    () => new Map(SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((group) => [group.id, group.keys])),
    [],
  );

  function renderDisciplineGroups(row: SeasonV2StandingsRow) {
    return (
      <div className="nl-standings-groups">
        {SEASON_DISCIPLINE_AREA_GROUPS.map((group) => {
          const areaValue = getAreaValue(row, group.id);
          return (
            <div key={group.id} className={`nl-standings-group ${nlToneClass(group.id)}`}>
              <div className="nl-standings-group-head">
                <span className="nl-standings-group-label">{group.label}</span>
                {/* Rang des Bereichs — dieselbe Auskunft wie eine Zeile tiefer je Disziplin. */}
                <span className="nl-standings-group-total nl-tnum">
                  {formatSeasonAreaValue(row, areaValue, 1)}
                  {renderLeagueRankSuffix(areaRanksByTeam[group.id]?.get(row.teamId), group.label, areaValue)}
                </span>
              </div>
              <ul className="nl-standings-disc-list">
                {standardOrderKeysByArea.get(group.id)?.map((key) => {
                  const value = row.disciplineValues[key];
                  const participants = teamTopPlayersByColumn?.get(row.teamId)?.[key];
                  // Teilnehmerzahl dieses TEAMS in dieser Disziplin über die Saison.
                  // Quelle ist der Saison-Ledger (wer hier PPs geholt hat) — dieselbe
                  // Liste, die der Hover zeigt, nur als Zahl davor.
                  const participantCount = participants?.length ?? 0;
                  return (
                    /* Hover auf die GANZE Disziplin-Zeile (Kürzel · Balken · Wert):
                       zeigt die Spieler, die in dieser Disziplin für das Team PPs
                       geholt haben, mit ihren PPs. Ohne Teilnehmer bleibt es beim
                       reinen Tooltip — kein leeres Panel. */
                    <StandingsTopPlayersHover
                      key={key}
                      as="li"
                      className="nl-standings-disc"
                      panelId={`nl-standings-players-disc-${row.teamId}-${key}`}
                      columnLabel={SEASON_DISCIPLINE_LABELS[key]}
                      teamName={row.teamName}
                      headline="Teilnehmer"
                      entries={participants}
                      title={
                        participantCount > 0
                          ? `${SEASON_DISCIPLINE_LABELS[key]}: ${formatNlNumber(value, 1)} — ${participantCount} Spieler dieses Teams waren diese Saison hier im Einsatz (Hover zeigt sie)`
                          : `${SEASON_DISCIPLINE_LABELS[key]}: ${formatNlNumber(value, 1)} — noch kein Einsatz dieses Teams`
                      }
                    >
                      <span className="nl-standings-disc-label">
                        {SEASON_DISCIPLINE_LABELS[key]}
                        {/* Teilnehmerzahl direkt am Kürzel: beantwortet „auf wie vielen
                            Schultern steht dieser Wert?" ohne Hover. */}
                        <small className="nl-standings-disc-count nl-tnum">({participantCount})</small>
                      </span>
                      <NlProgressBar
                        className="nl-standings-disc-bar"
                        value={getBarPercent(value, disciplineMaxByKey.get(key) ?? 0)}
                        max={100}
                        tone={group.id}
                        showValue={false}
                      />
                      <span className="nl-standings-disc-value nl-tnum">
                        {formatNlNumber(value, 1)}
                        {renderLeagueRankSuffix(
                          disciplineRanksByTeam.get(key)?.get(row.teamId),
                          SEASON_DISCIPLINE_LABELS[key],
                          value,
                        )}
                      </span>
                    </StandingsTopPlayersHover>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    );
  }

  function renderExpandedDetails(row: SeasonV2StandingsRow) {
    const history = row.historicalPointsBySeason ?? [];
    // Liga je archivierter Saison mitfuehren (Chris, 02.11.): bei Liga-Split ist `rank` liga-lokal,
    // „#1" allein sagt nicht, ob Liga 1 oder Liga 2. Die Linie laeuft ueber die ligauebergreifende
    // Position, sonst saehe ein Abstieg (#14 L1 → #2 L2) wie ein Sprung nach oben aus.
    const historyRankEntries = history
      .filter((entry) => entry.rank != null && Number.isFinite(entry.rank))
      .map((entry) => ({ rank: entry.rank as number, leagueTier: entry.leagueTier ?? null }));
    const historyRanks = historyRankEntries.map((entry) => entry.rank);
    const historyPoints = history
      .filter((entry) => entry.points != null && Number.isFinite(entry.points))
      .map((entry) => entry.points as number);
    const bonusValue = row.disciplineValues.bonuspunkte;
    const radarAxes = SEASON_DISCIPLINE_AREA_GROUPS.map((group) => ({
      key: group.id,
      value: getAreaValue(row, group.id) ?? 0,
    }));

    return (
      <div className="nl-standings-expand" id={`nl-standings-details-${row.teamId}`}>
        <div className="nl-standings-expand-head">
          <span className="nl-standings-expand-title">Disziplinen nach Bereich</span>
          <div className="nl-standings-expand-meta">
            {bonusValue != null && Number.isFinite(bonusValue) ? (
              <StatChip label="dav. Bonus" value={formatNlNumber(bonusValue, 1)} tone="accent" title={BONUS_DAVON_TITLE} />
            ) : null}
            <StatChip
              label="Team"
              value="Profil"
              tone="neutral"
              onClick={() => onOpenTeam(row.teamId)}
              title={`${row.teamName} öffnen`}
            />
          </div>
        </div>
        <div className="nl-standings-expand-body">
        <div className="nl-standings-radar-wrap">
          <span className="nl-standings-radar-label">Stärkeprofil (POW · SPE · MEN · SOC)</span>
          <NlRadar
            axes={radarAxes}
            max={areaRadarMax}
            showValues
            aria-label={`Stärkeprofil ${row.teamName}: ${radarAxes
              .map((axis) => `${axis.key.toUpperCase()} ${formatNlNumber(axis.value, 0)}`)
              .join(", ")}`}
            className="nl-standings-radar"
          />
        </div>
        {renderDisciplineGroups(row)}
        </div>
        {historyRanks.length >= 2 ? (
          <div className="nl-standings-history">
            <span className="nl-standings-history-label">
              Rang über {historyRanks.length} archivierte Saisons (oben = besser)
            </span>
            <NlSparkline
              points={historyRankEntries.map((entry) => -(toLeagueSpanningPosition(entry.rank, entry.leagueTier) ?? entry.rank))}
              tone="accent"
              aria-label={`Rang-Verlauf von ${row.teamName} über ${historyRanks.length} Saisons`}
              className="nl-standings-history-spark"
            />
            <span className="nl-standings-history-values nl-tnum">
              {historyRankEntries
                .map((entry) => {
                  const ligaKurz = formatLeagueTierShortLabel(entry.leagueTier);
                  return ligaKurz ? `#${entry.rank} ${ligaKurz}` : `#${entry.rank}`;
                })
                .join(" · ")}
            </span>
          </div>
        ) : null}
        {historyPoints.length >= 2 ? (
          <div className="nl-standings-history">
            <span className="nl-standings-history-label">
              Punkte über {historyPoints.length} archivierte Saisons
            </span>
            <NlSparkline
              points={historyPoints}
              tone="good"
              aria-label={`Punkte-Verlauf von ${row.teamName} über ${historyPoints.length} Saisons`}
              className="nl-standings-history-spark"
            />
            <span className="nl-standings-history-values nl-tnum">
              {historyPoints.map((points) => formatNlNumber(points, 0)).join(" · ")}
            </span>
          </div>
        ) : null}
      </div>
    );
  }

  function renderBoardRow(row: SeasonV2StandingsRow, revealIndex: number) {
    const isExpanded = expandedTeamId === row.teamId;
    // G2: Medaillen und Podium-Glow nur, wenn es überhaupt eine Saison-Wertung
    // gibt. Vor Spieltag 1 ist Rang 1–3 nur der Startplatz aus der Vorsaison —
    // Gold für 0 Punkte wäre eine erfundene Auszeichnung.
    const isPodium = hasSeasonScoring && row.rank != null && row.rank >= 1 && row.rank <= 3;
    const medalKind = !hasSeasonScoring
      ? null
      : row.rank === 1 ? "gold" : row.rank === 2 ? "silver" : row.rank === 3 ? "bronze" : null;

    return (
      <li
        key={row.teamId}
        className={`nl-standings-row nl-reveal${row.isSelected ? " is-selected" : ""}${isRivalTeam(row.teamId) ? " is-rival" : ""}${isPodium ? " is-podium" : ""}${isExpanded ? " is-expanded" : ""}${isTitleContender(row.teamId) ? " is-title-contender" : ""}`}
        style={{ ...getSeasonV2TeamTagStyle(row.teamCode), "--nl-reveal-i": Math.min(revealIndex, 14) } as CSSProperties}
      >
        <div
          className="nl-standings-rowmain"
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          aria-controls={`nl-standings-details-${row.teamId}`}
          onClick={() => toggleExpanded(row.teamId)}
          onKeyDown={(event) => handleRowKeyDown(event, row.teamId)}
        >
          <span className="nl-standings-rank">
            {medalKind ? (
              // S5/S6 (Audit Spieltag): NlMedalBadge zeigt ohne `count` nur den
              // reinen Farbpunkt — Gold/Silber/Bronze sind ohne Zahl nicht sicher
              // zu unterscheiden (und für Farbfehlsichtige gar nicht). `count` wäre
              // hier semantisch falsch (das ist "Anzahl Medaillen", nicht der
              // Rang) — die Rangzahl steht deshalb als eigenes Element daneben,
              // exakt dieselbe Klasse wie bei Rang 4 aufwärts.
              <>
                <NlMedalBadge kind={medalKind} title={`Rang ${row.rank}`} />
                <span className="nl-standings-ranknum nl-tnum">{row.rank}</span>
              </>
            ) : (
              <span className="nl-standings-ranknum nl-tnum">{row.rank ?? "—"}</span>
            )}
            {row.rankDiff != null && Number.isFinite(row.rankDiff) ? (
              <NlDeltaChip
                value={row.rankDiff}
                format={(n) => `${n > 0 ? "+" : ""}${formatNlNumber(n, 0)}`}
                title="Rang-Bewegung seit Saisonstart"
                className="nl-standings-rankdiff"
              />
            ) : null}
          </span>

          <button
            type="button"
            className="nl-standings-team"
            onClick={(event) => {
              event.stopPropagation();
              onOpenTeam(row.teamId);
            }}
            title={`${row.teamName} öffnen`}
          >
            <BudgetedMediaImage
              src={row.logoUrl}
              alt={`${row.teamName} Logo`}
              className="nl-standings-crest"
              width={32}
              height={32}
              loading="lazy"
              fallback={<span className="nl-standings-crest nl-standings-crest-fallback">{row.logoInitials}</span>}
            />
            <span className="nl-standings-team-copy">
              <span className="nl-standings-teamname">
                {row.teamName}
                {isRivalTeam(row.teamId) ? <RivalTag /> : null}
                {isTitleContender(row.teamId) ? (
                  <span className="nl-standings-titlerace-tag" title="Kann den Titel am letzten Spieltag noch holen">
                    Titelchance
                  </span>
                ) : null}
              </span>
              <span className="nl-standings-teamcode">{row.teamCode}</span>
            </span>
          </button>

          <span className="nl-standings-points">
            <span className="nl-standings-points-value nl-tnum">{formatNlNumber(row.points, 1)}</span>
            <NlProgressBar
              value={row.points ?? 0}
              max={leaderPoints > 0 ? leaderPoints : 1}
              tone="accent"
              showValue={false}
              className="nl-standings-points-bar"
              title={`Punkte relativ zum Spitzenreiter (${formatNlNumber(leaderPoints, 1)})`}
            />
          </span>

          {renderAreaMiniBars(row)}

          <StatChipRow className="nl-standings-chips" aria-label={`Kennzahlen ${row.teamName}`}>
            <StatChip
              label="Punkte"
              value={formatNlNumber(row.points, 1)}
              tone="accent"
              onClick={() => openRankingDrawer("points", row.teamId)}
              title={`Punkte-Rangliste — ${row.teamName}`}
            />
            {hasBilanz ? (
              <StatChip
                label={BILANZ_KOPF}
                value={renderBilanzWert(row.teamId).text}
                title={renderBilanzWert(row.teamId).title}
                className="nl-standings-bilanz-chip"
              />
            ) : null}
            <StatChip
              label="MW"
              value={formatNlMoney(row.marketValueTotal)}
              onClick={() => openRankingDrawer("mw", row.teamId)}
              title={`Marktwert-Rangliste — ${row.teamName}`}
            />
            {renderMomentumChip(row)}
          </StatChipRow>

          <span className="nl-standings-caret" aria-hidden="true">
            {isExpanded ? "▾" : "▸"}
          </span>
        </div>
        {isExpanded ? renderExpandedDetails(row) : null}
      </li>
    );
  }

  /**
   * Balkenchart über der Daten-Tabelle: `points` je Team, schwenkt bei
   * aktiver POW/SPE/MEN/SOC-Spaltensortierung auf die Bereichspunkte
   * dieser Spalte um (`datenChartMetric`/`datenChartBars`, s.o.).
   */
  function renderDatenChart() {
    // Ohne Werte kein Chart — sonst steht nur eine Nullen-Reihe über den Teamkürzeln.
    if (!datenChartHasData) {
      return null;
    }
    return (
      <div className="nl-standings-daten-chart-scroll">
        <NlBarChart
          bars={datenChartBars}
          format={(value) => formatNlNumber(value, 1)}
          aria-label={datenChartAriaLabel}
          className="nl-standings-daten-chart"
        />
      </div>
    );
  }

  /**
   * Top-10-Spieler direkt neben dem Balkenchart: der Chart deckt nur die linke
   * Hälfte der Zeile ab, rechts blieb bisher eine große leere Fläche. Gleiche
   * Kacheln wie im Board (`.nl-standings-player`), hier aber als Raster —
   * bei genug Breite zwei Reihen à fünf Spieler statt eines Scroll-Streifens.
   */
  function renderDatenTopPlayers() {
    if (topPlayersStrip.length === 0) {
      return null;
    }
    if (topPlayersPending) {
      return renderTopPlayersPendingCard();
    }
    return (
      <div className="nl-standings-daten-players">
        <p className="nl-standings-daten-players-eyebrow">Top-Spieler der Saison</p>
        <ol className="nl-standings-daten-players-grid" aria-label="Top-Spieler der Saison">
          {topPlayersStrip.map((player, index) => (
            <li key={player.playerId} className="nl-reveal" style={{ "--nl-reveal-i": index } as CSSProperties}>
              <button
                type="button"
                className="nl-standings-player"
                onClick={() => onOpenPlayer(player.playerId)}
                title={buildTopPlayerTitle(player)}
              >
                <span className="nl-standings-player-rank nl-tnum">#{player.rank}</span>
                {/* `player.rank` ist der ligaweite PPs-Rang dieser Liste (sortiert
                    nach PPs) — für den Star-Rahmen zählt aber ausschliesslich der
                    OVR-Rang (`player.ovrRank`, separat durchgereicht), NICHT dieser
                    Listen-Rang. Siehe `lib/foundation/player-star-tier.ts`. */}
                <PlayerStarFrame tier={getPlayerStarTier(player.ovrRank)} shape="circle" size="sm">
                  <BudgetedMediaImage
                    src={player.portraitUrl}
                    alt={`${player.name} Portrait`}
                    className="nl-standings-player-portrait"
                    width={30}
                    height={30}
                    loading="lazy"
                    fallback={
                      <span className="nl-standings-player-portrait nl-standings-player-portrait-fallback" aria-hidden="true">
                        {player.portraitInitials}
                      </span>
                    }
                  />
                </PlayerStarFrame>
                <span className="nl-standings-player-copy">
                  <span className="nl-standings-player-name">{player.name}</span>
                  <span className="nl-standings-player-team">{player.teamCode ?? player.teamName ?? "—"}</span>
                </span>
                <span className="nl-standings-player-pps nl-tnum">{formatNlNumber(player.pps, 1)}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  function renderDatenMode() {
    return (
      <>
        {seasonStandingsPlaceholdersActive ? (
          <NlEmptyState
            title="Noch keine Saison-Wertung"
            message="„dav. Bonus“ und die vier Achsen-Spalten (POW/SPE/MEN/SOC) zeigen deshalb „—“ in jeder Zeile — sie füllen sich, sobald Spieltag 1 gewertet ist. Formkarten/Rest (Kartenpool) und Verl. (Verletzungen) sind unabhängig davon schon jetzt echt, ebenso Rang/Team/Punkte/MW/Cash."
            data-testid="nl-standings-placeholder-banner"
          />
        ) : null}
        {/* S5/S3 (Audit Spieltag): `.nl-standings-daten-chartrow` reserviert per
            CSS zwei Spalten (Chart minmax(300px,0.58fr) + Spieler-Raster 1fr) —
            fehlt der Chart (vor Spieltag 1 gibt es noch keine Punkte,
            `datenChartHasData` false), bleibt die Chart-Spalte leer, ABER das
            Grid reserviert ihre ~300px trotzdem. Das Spieler-Raster bekam dadurch
            nur noch ~400px für fünf feste Spalten (gemessen: 76px/Spalte) — zu
            wenig für Name+Team, die Kopie-Spalte kollabierte auf 0px. Ergebnis:
            zehn Kacheln mit nur Rang + Initialen-Kreis + rotem „—", kein Name,
            kein Wert lesbar — genau der „kryptische" Befund. Ohne Chart bekommt
            die Zeile jetzt eine einzige volle Spalte (`.is-chart-empty`). */}
        <div className={`nl-standings-daten-chartrow${datenChartHasData ? "" : " is-chart-empty"}`}>
          {renderDatenChart()}
          {renderDatenTopPlayers()}
        </div>
        {renderDatenTable()}
      </>
    );
  }

  /**
   * Task #159: EINE Tabelle für eine gegebene Zeilenmenge — byte-identisches Markup zu vorher,
   * nur auf eine `rows`-Liste statt fest auf `sortedTableRows` umgestellt, damit dieselbe
   * Funktion sowohl die Legacy-32er-Tabelle als auch je eine 16er-Tabelle pro Liga bauen kann.
   */
  function renderDatenTableForRows(rows: SeasonV2StandingsRow[]) {
    return (
      <div className="nl-standings-table-shell">
        <table className="nl-standings-table is-compact nl-tnum">
          <thead>
            <tr>
              <th className="nl-standings-th-caret" aria-hidden="true" />
              <th className="nl-standings-th-rank">{renderTableSortHeader("rank", "Rang")}</th>
              <th className="nl-standings-th-team">{renderTableSortHeader("team", "Team")}</th>
              <th>{renderTableSortHeader("points", "Punkte")}</th>
              {hasVerhaeltnis ? (
                <th className="nl-standings-th-verhaeltnis">
                  {renderTableSortHeader(
                    "verhaeltnis",
                    "Verh.",
                    "Punkteverhältnis — Saisonsumme der ±D-Werte aller Battle-Duelle, Tiebreaker nach Punkten",
                  )}
                </th>
              ) : null}
              {hasBilanz ? (
                <th
                  className="nl-standings-th-bilanz"
                  title="Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots) – Siege mit 2 Punkten – Unentschieden – Niederlagen je Disziplin-Duell (3 oder 2 / 1 / 0 Punkte). Vierer-Pods zählen nicht mit, ihre Plätze stehen im Hover."
                >
                  {BILANZ_KOPF}
                </th>
              ) : null}
              <th className="nl-standings-th-bonus">{renderTableSortHeader("bonus", "dav. Bonus", BONUS_DAVON_TITLE)}</th>
              <th className="nl-standings-th-formcards">{renderTableSortHeader("formCards", "Formkarten")}</th>
              <th className="nl-standings-th-formcards">{renderTableSortHeader("formCardsLeft", "Rest")}</th>
              {/* Ticket #34 (Chris): „im Saisonstand eine Spalte einfügen mit der Anzahl an
                  Verletzungen!" — die Rohdaten lagen laengst vor (`injuryEvents`), es fehlte nur
                  die Spalte. */}
              <th className="nl-standings-th-formcards">
                {renderTableSortHeader("injuries", "Verl.", "Verletzungen dieser Saison")}
              </th>
              {SEASON_DISCIPLINE_AREA_GROUPS.map((group) => (
                <th key={group.id} className={`nl-standings-th-areacol ${nlToneClass(group.id)}`}>
                  {renderTableSortHeader(group.id, group.label)}
                </th>
              ))}
              <th className="nl-standings-th-mw">{renderTableSortHeader("mw", "MW")}</th>
              <th className="nl-standings-th-fin">{renderTableSortHeader("cash", "Cash")}</th>
              {hatTvGeld ? (
                <th className="nl-standings-th-fin">{renderTableSortHeader("tv", "TV-Gelder", "Ligageld: Sockel (gleich für alle Klubs der Liga) plus Platzgeld, entweder als Preisgeld am Saisonende oder als Leistung nach der Fünfjahreswertung je Spieltag")}</th>
              ) : null}
              <th className="nl-standings-th-fin">{renderTableSortHeader("sponsor", "Sponsoren")}</th>
              <th className="nl-standings-th-fin">{renderTableSortHeader("salary", "Gehälter")}</th>
              <th className="nl-standings-th-fin">{renderTableSortHeader("buildingCost", "Gebäude")}</th>
              <th className="nl-standings-th-fin">{renderTableSortHeader("transfers", "Transfers")}</th>
              <th className="nl-standings-th-fin">{renderTableSortHeader("guv", "GuV")}</th>
            </tr>
          </thead>
          <tbody>{rows.map((row) => renderTableRow(row))}</tbody>
        </table>
      </div>
    );
  }

  /**
   * Task #159 (Saisonstand-UI, Bundesliga-Stil): BEI AKTIVEM LIGA-SPLIT zwei getrennte
   * 16-Team-Tabellen statt einer gemeinsamen 32er-Tabelle — genau wie bei echten
   * zweigleisigen Liga-Apps. `rank` ist seit PR #1271 je Zeile schon der LIGA-LOKALE Rang
   * 1..16 (`saisonstand-punkte-nachbuchung.ts`/`standings-preview-engine.ts`); ohne diese
   * Trennung stünden zwei Teams mit Rang 1 (je ein Liga-1- und ein Liga-2-Spitzenreiter)
   * nebeneinander in EINER Liste, ohne dass die Doppelung erklärt wäre.
   *
   * OHNE AKTIVEN SPLIT (Legacy-32er, `hasLeagueSplit === false`, jeder heutige Save) bleibt es
   * bei genau EINER Tabelle, bit-identisch zum bisherigen `renderDatenTable()`.
   *
   * Bewusst NICHT angefasst: Auf-/Abstiegszonen farblich markieren — das ist Task #158, dessen
   * Mechanik (und Chris' Finanzentscheidung #161 dazu) heute noch gar nicht existiert. Ebenso
   * bewusst NICHT gesplittet: „Board“- und „Vereine“-Modus (separate Ansichten, nicht die
   * „Daten“-Tabelle, um die es hier geht) — eigenständige Folgearbeit, falls gewünscht.
   */
  function renderDatenTable() {
    if (!hasLeagueSplit) {
      return renderDatenTableForRows(sortedTableRows);
    }

    const liga1Rows = sortedTableRows.filter((row) => row.leagueTier === "liga1");
    const liga2Rows = sortedTableRows.filter((row) => row.leagueTier === "liga2");
    // Ein Team ohne Zuordnung (Opus-Review-Fund PR #1271: z. B. ein frisch aufgestiegenes Team
    // ohne `leagueByTeamId`-Eintrag) darf nicht lautlos verschwinden — eigene dritte Tabelle
    // statt stillschweigend ausgefiltert.
    const unassignedRows = sortedTableRows.filter((row) => row.leagueTier == null);

    return (
      <div className="nl-standings-liga-split">
        <NlCard
          className="nl-standings-liga-card"
          eyebrow="Saisonstand"
          title="Liga 1"
          data-testid="nl-standings-liga1-card"
          actions={<span className="nl-standings-liga-count nl-tnum">{liga1Rows.length} Teams</span>}
        >
          {renderDatenTableForRows(liga1Rows)}
        </NlCard>
        <NlCard
          className="nl-standings-liga-card"
          eyebrow="Saisonstand"
          title="Liga 2"
          data-testid="nl-standings-liga2-card"
          actions={<span className="nl-standings-liga-count nl-tnum">{liga2Rows.length} Teams</span>}
        >
          {renderDatenTableForRows(liga2Rows)}
        </NlCard>
        {unassignedRows.length > 0 ? (
          <NlCard
            className="nl-standings-liga-card"
            eyebrow="Saisonstand"
            title="Ohne Liga-Zuordnung"
            data-testid="nl-standings-liga-unassigned-card"
          >
            {renderDatenTableForRows(unassignedRows)}
          </NlCard>
        ) : null}
      </div>
    );
  }

  /**
   * Kompakter Liga-Rang direkt hinter einem Geldwert, in DERSELBEN Spalte
   * (kein eigener Tabellenplatz). Ohne Rang (kein Wert vorhanden) bleibt die
   * Zelle unverändert — lieber nichts als ein erfundenes "#—".
   */
  function renderRankSuffix(rank: number | undefined, metricLabel: string, teamName: string) {
    if (rank == null || !Number.isFinite(rank)) {
      return null;
    }
    return (
      <span
        className={`nl-standings-rank-suffix nl-tnum${rank === 1 ? " is-top" : ""}`}
        title={`${metricLabel}: Rang ${rank} von ${standingsRows.length} — ${teamName}`}
      >
        #{rank}
      </span>
    );
  }

  /**
   * Der gemeinsame Erklaertext beider Formkarten-Spalten. Bewusst EIN Text: die zwei Zahlen
   * gehoeren zusammen (voller Tank / davon noch drin), und wer die eine antippt, will meist
   * die andere gleich mitlesen.
   */
  function buildFormCardTitle(row: SeasonV2StandingsRow, entry: SeasonFormCardBonusEntry) {
    const teile = [
      `${row.teamName}: Formkarten-Tank ${formatNlNumber(entry.poolPositive, 0)}`,
      `davon noch ungespielt ${formatNlNumber(entry.remainingPositive, 0)}`,
      `gespielt ${entry.cards} von ${entry.poolCards} Karten`,
    ];
    if (entry.remainingNegative < 0) {
      // Ungespielte negative Karten kosten am Saisonende Punkte
      // (`applyFormCardPenaltyWithRerank`) — das gehoert sichtbar an die Zahl.
      teile.push(`offene Minuskarten ${formatNlNumber(entry.remainingNegative, 0)} (kosten am Saisonende Punkte)`);
    }
    return teile.join(" · ");
  }

  /**
   * Spalte „Formkarten": der volle Tank der Saison — die Summe der POSITIVEN Nennwerte aller
   * Karten des Teams, gespielt wie ungespielt.
   *
   * Vorher stand hier die Summe der bereits gespielten Nennwerte. Die war als Kennzahl
   * unbrauchbar: Karten kommen je Spieler als gespiegeltes Paar (+x und −x), und die negativen
   * wirft man zuerst ab, weil ungespielte Minuskarten am Saisonende Punkte kosten. Die Summe
   * lag deshalb bei allen 32 Teams des Live-Saves bei ≤ 0 und sagte nur, wie viel Negatives
   * schon abgeraeumt war — nicht, wie stark ein Team in Form gehen konnte.
   *
   * Teams ganz ohne Karten zeigen „—" statt einer 0: kein Tank ≠ leerer Tank.
   */
  function renderFormCardCell(row: SeasonV2StandingsRow) {
    const entry = teamFormCardBonusByTeamId?.get(row.teamId) ?? null;
    if (!entry || entry.poolCards === 0) {
      return (
        <td className="nl-standings-td-formcards" title={`Keine Formkarten in dieser Saison — ${row.teamName}`}>
          —
        </td>
      );
    }
    return (
      <td className="nl-standings-td-formcards" title={buildFormCardTitle(row, entry)}>
        {formatNlNumber(entry.poolPositive, 0)}
      </td>
    );
  }

  /**
   * Spalte „Rest": wie viel vom Tank noch ungespielt ist — „wie viel Luft noch drin ist".
   * Ein leerer Tank zeigt bewusst „0" und nicht „—": das Team HAT Karten gehabt und sie
   * ausgegeben, das ist eine Aussage. „—" bleibt den Teams ohne Karten vorbehalten.
   */
  function renderFormCardLeftCell(row: SeasonV2StandingsRow) {
    const entry = teamFormCardBonusByTeamId?.get(row.teamId) ?? null;
    if (!entry || entry.poolCards === 0) {
      return (
        <td className="nl-standings-td-formcards" title={`Keine Formkarten in dieser Saison — ${row.teamName}`}>
          —
        </td>
      );
    }
    /**
     * DIE FARBE STAND AUF DEM KOPF. Bisher: mehr als der halbe Tank uebrig → GRUEN, Tank leer →
     * ROT. Damit lobte die Spalte genau den Zustand, der Punkte kostet.
     *
     * CHRIS' REGEL, woertlich: „positive übrig haben bedeutet dass man nicht die gute Form die man
     * hatte eingesetzt hat und kostet ein Team sehr viele Punkte!" Eine ungespielte Pluskarte
     * verfaellt am Saisonende (`unused_positive_formcards_expire`) — sie ist kein Guthaben,
     * sondern ein Verlust, der noch nicht gebucht ist.
     *
     * Jetzt: leerer Tank = Ziel erreicht (gruen), Rest = neutral. Bewusst KEIN Rot fuer den Rest:
     * diese Ansicht kennt den Spieltag nicht, und mitten in der Saison ist ein voller Tank voellig
     * in Ordnung. Was ohne Zeitangabe ehrlich gesagt werden kann, ist nur: leer ist gut.
     */
    const tank = entry.remainingPositive <= 0 ? " is-pos" : "";
    return (
      <td className={`nl-standings-td-formcards${tank}`} title={buildFormCardTitle(row, entry)}>
        {formatNlNumber(entry.remainingPositive, 0)}
      </td>
    );
  }

  /**
   * Spalte „Verl." — Ticket #34 (Chris): „im Saisonstand eine Spalte einfügen mit der Anzahl an
   * Verletzungen!"
   *
   * `null` heisst „nicht gezaehlt" und zeigt „—"; eine echte 0 zeigt 0. Der Unterschied ist keine
   * Feinheit: „keine Verletzung" ist die beste Zeile der Spalte, „nicht gezaehlt" ist ein Ausfall.
   */
  function renderInjuryCell(row: SeasonV2StandingsRow) {
    if (row.injuries == null || !Number.isFinite(row.injuries)) {
      return (
        <td className="nl-standings-td-formcards" title={`Verletzungen nicht gezählt — ${row.teamName}`}>
          —
        </td>
      );
    }
    return (
      <td
        className={`nl-standings-td-formcards${row.injuries === 0 ? " is-pos" : ""}`}
        title={`${row.teamName}: ${row.injuries} Verletzung${row.injuries === 1 ? "" : "en"} in dieser Saison`}
      >
        {formatNlNumber(row.injuries, 0)}
      </td>
    );
  }

  function renderTableRow(row: SeasonV2StandingsRow) {
    const isExpanded = expandedTeamId === row.teamId;
    return (
      <Fragment key={row.teamId}>
        <tr
          className={`nl-standings-table-row${row.isSelected ? " is-selected" : ""}${isRivalTeam(row.teamId) ? " is-rival" : ""}${isExpanded ? " is-expanded" : ""}${isTitleContender(row.teamId) ? " is-title-contender" : ""}`}
          onClick={() => toggleExpanded(row.teamId)}
        >
          <td className="nl-standings-td-caret">
            <button
              type="button"
              className="nl-standings-table-caret"
              aria-expanded={isExpanded}
              aria-controls={`nl-standings-tdetails-${row.teamId}`}
              aria-label={isExpanded ? `Disziplinen von ${row.teamName} einklappen` : `Disziplinen von ${row.teamName} ausklappen`}
              onClick={(event) => {
                event.stopPropagation();
                toggleExpanded(row.teamId);
              }}
            >
              <span aria-hidden="true">{isExpanded ? "▾" : "▸"}</span>
            </button>
          </td>
          <td className="nl-standings-td-rank">
            <span className={`nl-standings-rank-chip nl-tnum${nlRankTierClass(row.rank)}`}>{row.rank ?? "—"}</span>
            {renderRankMovementChip(row)}
          </td>
          <td className="nl-standings-td-team">
            {/* Chris, 23.08.: „dass ich, wenn ich mit der Maus über den Teamnamen gehe, dass ich dann
                so eine kleine Miniansicht bekomme, kompakt aus den Spielern". Der Klick bleibt, was
                er war — das Hover legt sich nur darüber. */}
            <StandingsKaderHover
              panelId={`nl-standings-team-${row.teamId}`}
              ariaLabel={`Kurzübersicht ${row.teamName}`}
              className="nl-standings-team-portal"
              panel={row.hoverKader && row.hoverKader.length > 0 ? renderTeamMiniPanel(row) : null}
            >
            <button
              type="button"
              className="nl-standings-table-teamlink"
              onClick={(event) => {
                event.stopPropagation();
                onOpenTeam(row.teamId);
              }}
            >
              {/* Chris' Screenshot (Bug-Report): das native `title`-Tooltip saß hier bisher
                  zusaetzlich zum `StandingsKaderHover`-Panel auf demselben Hover-Ziel und
                  beide feuerten gleichzeitig — das sah wie ein kaputtes, überlappendes
                  Tooltip aus. `StandingsKaderHover` trägt per `ariaLabel`
                  (`Kurzübersicht ${row.teamName}`) bereits ein `aria-label` auf dem
                  Dialog-Panel, also war hier nichts an Barrierefreiheit zu ersetzen. */}
              <span className="nl-standings-teamname">
                {row.teamName}
                {isRivalTeam(row.teamId) ? <RivalTag /> : null}
                {isTitleContender(row.teamId) ? (
                  <span className="nl-standings-titlerace-tag" title="Kann den Titel am letzten Spieltag noch holen">
                    Titelchance
                  </span>
                ) : null}
              </span>
              <span className="nl-standings-teamcode">{row.teamCode}</span>
            </button>
            </StandingsKaderHover>
          </td>
          <td className="nl-standings-td-points">
            <span className="nl-standings-points-chip nl-tnum">{formatNlNumber(row.points, 1)}</span>
          </td>
          {hasVerhaeltnis ? (
            <td
              className={`nl-standings-td-verhaeltnis nl-tnum${nlMoneySignClass(row.verhaeltnis)}`}
              title="Punkteverhältnis — Saisonsumme der ±D-Werte aller Battle-Duelle"
            >
              {formatNlSignedNumber(row.verhaeltnis, 0)}
            </td>
          ) : null}
          {hasBilanz ? (
            <td className="nl-standings-td-bilanz nl-tnum" title={renderBilanzWert(row.teamId).title}>
              {renderBilanzWert(row.teamId).text}
            </td>
          ) : null}
          <td className="nl-standings-td-bonus">{formatNlNumber(row.disciplineValues.bonuspunkte, 1)}</td>
          {renderFormCardCell(row)}
          {renderFormCardLeftCell(row)}
          {renderInjuryCell(row)}
          {SEASON_DISCIPLINE_AREA_GROUPS.map((group) => {
            const areaValue = getAreaValue(row, group.id);
            // Liga-Rang der Bereichsspalte: Top 3 grün, 4–6 gelb, 7–10 rot, Rest neutral.
            // Nur eine Hinterlegung — die Zahl behält ihre Achsenfarbe (POW rot, SPE grün …).
            // S5/S4: ohne Saison-Wertung (row.points null) ist JEDES Team auf dem
            // schlechtesten gemeinsamen Rang (buildValueRanks-Kommentar) — keine
            // Hinterlegung ohne echten Unterschied.
            const bandClass = row.points == null ? "" : getAreaRankBandClass(areaRanksByTeam[group.id]?.get(row.teamId));
            // Auftrag Chris (19.10.) Punkt 5: Punkteverhältnis DIESER Achse in Klammern neben der
            // Hauptpunktzahl — nur bei Battle-Saves mit mindestens einer gewerteten Zeile dieser
            // Achse (`summiereSaisonVerhaeltnisProBereich`), sonst keine Klammer (kein erfundenes "(0)").
            const areaVerhaeltnis = areaVerhaeltnisByTeamId?.get(row.teamId)?.[group.id] ?? null;
            return (
              <td
                key={group.id}
                className={`nl-standings-td-areacol ${nlToneClass(group.id)}${bandClass ? ` ${bandClass}` : ""}`}
              >
                {/* Hover auf die Bereichsspalte: Top-3-Spieler des Teams nach PPs in dieser Achse. */}
                <StandingsTopPlayersHover
                  panelId={`nl-standings-top3-table-${row.teamId}-${group.id}`}
                  columnLabel={group.label}
                  teamName={row.teamName}
                  entries={teamTopPlayersByColumn?.get(row.teamId)?.[group.id]}
                >
                  {formatSeasonAreaValue(row, areaValue, 1)}
                  {areaVerhaeltnis != null && row.points != null ? (
                    <span
                      className="nl-standings-area-verhaeltnis"
                      title={`Punkteverhältnis ${group.label}: Saisonsumme der ±D-Werte aller Battle-Duelle dieser Achse`}
                    >
                      ({formatNlSignedNumber(areaVerhaeltnis, 0)})
                    </span>
                  ) : null}
                </StandingsTopPlayersHover>
              </td>
            );
          })}
          <td className="nl-standings-td-mw">
            {/* Chris, 23.08.: „wenn ich … über den Marktwert von dem jeweiligen Team gehe, dass ich
                dann die Spieler dahinter sehe … immer absteigend sortiert". */}
            <StandingsKaderHover
              panelId={`nl-standings-mw-${row.teamId}`}
              ariaLabel={`Marktwerte ${row.teamName}`}
              panel={
                row.hoverKader && row.hoverKader.length > 0
                  ? renderKaderListePanel({
                      titel: "Marktwerte",
                      teamName: row.teamName,
                      liste: buildMarktwertHover(row.hoverKader),
                    })
                  : null
              }
            >
              {formatNlMoney(row.marketValueTotal)}
            </StandingsKaderHover>
            {renderRankSuffix(marketValueRanks.get(row.teamId), "Marktwert", row.teamName)}
          </td>
          {/* NEGATIVES CASH ROT — gemeldet von Chris: „bitte den aktuellen Cash stand auch rot
              markieren wenn der negativ sein sollte!". Bewusst NUR die negative Seite: ein
              positives Konto ist der Normalfall und braucht keine Auszeichnung, sonst leuchtet
              die halbe Spalte gruen und die eine echte Warnung geht darin unter. Die Klasse
              `is-neg` gibt es hier laengst, die Cash-Spalte hat sie nur nie benutzt. */}
          <td className={`nl-standings-td-fin${(row.cash ?? 0) < 0 ? " is-neg" : ""}`}>
            {/* Wo kam das Geld her, wo ging es hin — dieselben Posten wie die GuV-Spalte, andere
                Frage. Seit der GuV-Vereinheitlichung ist das ohne zweite Rechnung zu haben. */}
            <StandingsKaderHover
              panelId={`nl-standings-cash-${row.teamId}`}
              ariaLabel={`Cash-Bewegungen ${row.teamName}`}
              panel={(() => {
                const posten = row.guvPosten ?? null;
                if (!posten || posten.length === 0) return null;
                return renderPostenPanel("Cash-Bewegungen", row.teamName, [
                  { label: "Cash heute", wert: row.cash ?? null },
                  ...posten
                    .filter((eintrag) => eintrag.counted && Math.abs(eintrag.amount) > 0.005)
                    .map((eintrag) => ({ label: eintrag.label, wert: eintrag.amount, notiz: eintrag.note ?? null })),
                  { label: "≈ Saisonende", wert: row.cash != null && row.guv != null ? Number((row.cash + row.guv).toFixed(2)) : null, istSumme: true },
                ]);
              })()}
            >
              {formatNlMoney(row.cash)}
            </StandingsKaderHover>
          </td>
          {hatTvGeld ? (
            <td className={`nl-standings-td-fin${tvGeldVonZeile(row) ? " is-pos" : ""}`} data-testid="nl-standings-tv-geld">
              {/* Ligageld als eigener Posten (Sockel + Preisgeld nach Platz); dieselbe Zahl wie der GuV-Posten „TV-Gelder“. */}
              <StandingsKaderHover
                panelId={`nl-standings-tv-${row.teamId}`}
                ariaLabel={`TV-Gelder ${row.teamName}`}
                panel={(() => {
                  const tv = tvGeldVonZeile(row);
                  return tv != null ? renderPostenPanel("TV-Gelder", row.teamName, [{ label: "TV-Gelder (Ligageld)", wert: tv, notiz: tvGeldAusPosten(row.guvPosten)?.note ?? "Sockel plus Platzgeld", istSumme: true }]) : null;
                })()}
              >
                {formatNlMoney(tvGeldVonZeile(row))}
              </StandingsKaderHover>
            </td>
          ) : null}
          <td className={`nl-standings-td-fin${sponsorOhneTvGeld(row.sponsorTotal, tvGeldVonZeile(row)) ? " is-pos" : ""}`}>
            {/* Basis + Rangbonus + Saisonanteil — die drei Teile stehen im Datensatz laengst
                getrennt, gezeigt wurde nur die Summe. */}
            <StandingsKaderHover
              panelId={`nl-standings-sponsor-${row.teamId}`}
              ariaLabel={`Sponsoren ${row.teamName}`}
              panel={(() => {
                const zeilen = buildSponsorHover({
                  sponsorBasis: row.sponsorBasis,
                  sponsorRank: row.sponsorRank,
                  sponsorSeason: row.sponsorSeason,
                  sponsorTotal: row.sponsorTotal,
                  // Mit TV-Gelder-Spalte: Basis/Rangbonus/Saisonanteil bleiben die Summe, die Gesamt-Zeile zeigt die Teile getrennt.
                  tvGeld: tvGeldVonZeile(row),
                });
                return zeilen ? renderPostenPanel("Sponsoren", row.teamName, zeilen) : null;
              })()}
            >
              {formatNlMoney(sponsorOhneTvGeld(row.sponsorTotal, tvGeldVonZeile(row)))}
            </StandingsKaderHover>
          </td>
          <td className="nl-standings-td-fin">
            {/* „beim Gehalt dasselbe, dass ich dann die Gehälter sehe" — plus Vertragsform und
                Restlaufzeit, weil beides erklärt, warum eine Zahl so hoch ist. */}
            <StandingsKaderHover
              panelId={`nl-standings-gehalt-${row.teamId}`}
              ariaLabel={`Gehälter ${row.teamName}`}
              panel={
                row.hoverKader && row.hoverKader.length > 0
                  ? renderKaderListePanel({
                      titel: "Gehälter",
                      teamName: row.teamName,
                      liste: buildGehaltHover(row.hoverKader),
                      mitVertrag: true,
                    })
                  : null
              }
            >
              {formatNlMoney(row.salaryTotal)}
            </StandingsKaderHover>
            {renderRankSuffix(salaryRanks.get(row.teamId), "Gehaltssumme", row.teamName)}
          </td>
          <td className="nl-standings-td-fin">
            {/* Welche Anlage kostet wie viel — dieselbe Rechnung wie die Spalte, nur aufgeschluesselt. */}
            <StandingsKaderHover
              panelId={`nl-standings-gebaeude-${row.teamId}`}
              ariaLabel={`Gebäude-Unterhalt ${row.teamName}`}
              panel={(() => {
                const zeilen = buildGebaeudeHover(row.buildingUpkeep ?? []);
                if (zeilen.length === 0) return null;
                return renderPostenPanel(
                  "Gebäude-Unterhalt",
                  row.teamName,
                  zeilen.map((zeile) => ({
                    label: zeile.label,
                    wert: -zeile.upkeep,
                    notiz: `Stufe ${zeile.level}`,
                  })),
                );
              })()}
            >
              {formatNlMoney(row.buildingCost)}
            </StandingsKaderHover>
          </td>
          <td className={`nl-standings-td-fin${nlMoneySignClass(row.transferNet)}`}>
            {/* Verkaeufe und Kaeufe getrennt — genau die Zerlegung, die Chris bei `ls9jfg` vermisst
                hat („so wären dann ein paar Teams positiv und ein paar negativ"). */}
            <StandingsKaderHover
              panelId={`nl-standings-transfers-${row.teamId}`}
              ariaLabel={`Transfers ${row.teamName}`}
              panel={(() => {
                const zeilen = buildTransferHover({
                  transferSellCount: row.transferSellCount,
                  transferSellTotal: row.transferSellTotal,
                  transferBuyCount: row.transferBuyCount,
                  transferBuyTotal: row.transferBuyTotal,
                  transferNet: row.transferNet,
                });
                return zeilen ? renderPostenPanel("Transfers", row.teamName, zeilen) : null;
              })()}
            >
              {formatNlMoney(row.transferNet)}
            </StandingsKaderHover>
          </td>
          <td
            className={`nl-standings-td-fin${nlMoneySignClass(row.guv)}`}
            // Chris: „am besten ein Hover auf dem GuV-Posten, der noch mal aufzeigt, wie die Zahl
            // sich zusammensetzt". Die Herleitung liegt in lib/finance/guv-breakdown.ts, damit
            // Saisonstand und Finanzen-Reiter dieselbe Erklaerung zeigen. Der Apron steht darin
            // als Hochrechnung beim aktuellen Rang — gerechnet in `apron-projection.ts` und je
            // Zeile mitgeliefert, weil Topf und Ausschuettung an der ganzen Liga haengen.
            title={
              buildGuvBreakdown({
                // Die Posten der EINEN GuV kommen fertig aus dem Feed — jeder davon, auch die mit 0.
                posten: row.guvPosten ?? null,
                sponsorTotal: row.sponsorTotal,
                salaryTotal: row.salaryTotal,
                guv: row.guv,
                transferNet: row.transferNet,
                apron: row.apronProjection ?? null,
              }).hoverText
            }
          >
            {formatNlMoney(row.guv)}
          </td>
        </tr>
        {isExpanded ? (
          <tr className="nl-standings-table-detailrow">
            <td className="nl-standings-table-detailcell" colSpan={21} id={`nl-standings-tdetails-${row.teamId}`}>
              <span className="nl-standings-table-detailtitle">Disziplinen nach Bereich</span>
              {renderDisciplineGroups(row)}
            </td>
          </tr>
        ) : null}
      </Fragment>
    );
  }

  /**
   * DIE MINIANSICHT HINTER DEM TEAMNAMEN — Kader, Ø OVR, die drei wertvollsten Spieler, die Zahlen
   * der Zeile in einem Blick. Bewusst KEIN zweiter Tabellenauszug: was in der Zeile daneben schon
   * steht (Punkte, Rang), steht hier nur, weil man beim Hovern nicht mehr auf die Zeile schaut.
   */
  /**
   * EINE POSTENLISTE ALS PANEL — Sponsoren, Transfers, Cash teilen sich diese Darstellung.
   * Leere Werte bleiben leer („—"); die Ergebniszeile wird abgesetzt.
   */
  function renderPostenPanel(titel: string, teamName: string, zeilen: SaisonstandPostenZeile[]): ReactNode {
    return (
      <>
        <span className="nl-teams-rank-preview-title">
          {titel} — {teamName}
        </span>
        <div className="nl-standings-hover-posten">
          {zeilen.map((zeile) => (
            <div
              key={zeile.label}
              className={`nl-standings-hover-postenrow${zeile.istSumme ? " is-result" : ""}`}
            >
              <span>
                {zeile.label}
                {zeile.notiz ? <span className="nl-standings-hover-years">{zeile.notiz}</span> : null}
              </span>
              <span
                className={`nl-tnum${
                  zeile.wert != null && zeile.wert < 0 ? " is-neg" : zeile.wert != null && zeile.wert > 0 ? " is-pos" : ""
                }`}
              >
                {formatNlMoney(zeile.wert)}
              </span>
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderTeamMiniPanel(row: SeasonV2StandingsRow): ReactNode {
    const hover = buildTeamHover(row.hoverKader ?? []);
    return (
      <>
        <span className="nl-teams-rank-preview-title">
          {row.teamName} · {row.teamCode}
          {row.rank != null ? ` · #${row.rank}` : ""}
        </span>
        <span className="nl-standings-hover-meta">
          Kader {hover.kaderGroesse}
          {hover.ovrSchnitt != null ? ` · Ø OVR ${formatNlNumber(hover.ovrSchnitt, 1)}` : ""}
          {hover.auslaufend > 0 ? ` · ${hover.auslaufend} auslaufend` : ""}
        </span>
        <ol className="nl-teams-rank-preview-list">
          {hover.top.map((eintrag, index) => (
            <li key={eintrag.playerId} className="nl-teams-rank-preview-row">
              <span className="nl-teams-rank-preview-rank nl-tnum">#{index + 1}</span>
              <span className="nl-teams-rank-preview-team">
                {eintrag.name}
                {eintrag.className ? <span className="nl-standings-hover-shape"><KlassenFarbTag className={eintrag.className} mitAchse={false} /></span> : null}
              </span>
              <span className="nl-teams-rank-preview-points nl-tnum">{formatNlMoney(eintrag.marketValue)}</span>
            </li>
          ))}
        </ol>
        <span className="nl-standings-hover-meta">
          Cash {formatNlMoney(row.cash)} · MW {formatNlMoney(row.marketValueTotal)} · Gehalt{" "}
          {formatNlMoney(row.salaryTotal)}
          {row.guv != null ? ` · GuV ${formatNlMoney(row.guv)}` : ""}
        </span>
      </>
    );
  }

  function renderPodium() {
    if (podiumRows.length === 0) {
      return null;
    }
    // Spitzenreiter = Team mit den meisten Punkten (erste Zeile, s.o.). Alle
    // Rückstände beziehen sich auf genau diesen Wert, damit Platz 1 immer "Spitze"
    // (Abstand 0) zeigt und kein tiefer platziertes Team fälschlich führt.
    const podiumLeaderPoints = podiumRows[0].points;
    return (
      <ol className="nl-standings-podium" aria-label="Podium — Top 3 nach Punkten">
        {podiumRows.map((row, index) => {
          const medalKind = index === 0 ? "gold" : index === 1 ? "silver" : "bronze";
          const gap =
            row.points != null && Number.isFinite(row.points) && podiumLeaderPoints != null
              ? row.points - podiumLeaderPoints
              : null;
          return (
            <li
              key={row.teamId}
              className={`nl-standings-podium-card is-${medalKind} nl-reveal`}
              style={{ ...getSeasonV2TeamTagStyle(row.teamCode), "--nl-reveal-i": index } as CSSProperties}
            >
              <button
                type="button"
                className="nl-standings-podium-btn"
                onClick={() => onOpenTeam(row.teamId)}
                title={`${row.teamName} öffnen`}
              >
                <span className="nl-standings-podium-medal">
                  <NlMedalBadge kind={medalKind} title={`Platz ${index + 1} nach Punkten`} />
                  {/* S5/S6: derselbe Farbpunkt-ohne-Zahl-Befund wie in der Liste
                      darunter — Platz 1/2/3 stehen explizit, nicht nur als Farbe. */}
                  <span className="nl-standings-podium-ranknum nl-tnum">#{index + 1}</span>
                </span>
                <span className="nl-standings-podium-copy">
                  <span className="nl-standings-podium-name">{row.teamName}</span>
                  <span className="nl-standings-podium-points nl-tnum">
                    <NlCountUpValue value={row.points} format={(value) => formatNlNumber(value, 1)} /> Pkt
                  </span>
                </span>
                <span className="nl-standings-podium-gap nl-tnum">
                  {gap == null || gap >= 0
                    ? index === 0
                      ? "Spitze"
                      : "Gleichauf"
                    : `${formatNlNumber(gap, 1)} zum 1.`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  /**
   * Leerzustand für „Top-Spieler der Saison": alle Kandidaten stehen bei „—"
   * (keine PPs vor dem ersten gewerteten Spieltag) — statt zehn leerer Zeilen
   * mit #1–#10 das geteilte `VeloPendingRanking` (wie Arena/Ranks/Leaders).
   */
  function renderTopPlayersPendingCard() {
    return (
      <VeloPendingRanking
        className="nl-standings-players-pending"
        eyebrow="Spieler-Highlights"
        title="Top-Spieler — noch zu vergeben"
        note="Die Top-Spieler der Saison entstehen aus PPs gespielter Wettbewerbe — die erste Wertung gibt es an Spieltag 1. Bis dahin steht hier bewusst keine Reihenfolge."
        slots={[
          { key: "gold", ring: "1.", label: "Noch zu vergeben" },
          { key: "silver", ring: "2.", label: "Noch zu vergeben" },
          { key: "bronze", ring: "3.", label: "Noch zu vergeben" },
        ]}
        meta={`${formatNlNumber(standingsRows.length, 0)} Teams gemeldet · alle Spieler starten bei 0 PPs`}
        data-testid="nl-standings-top-players-pending"
      />
    );
  }

  function renderTopPlayersStrip() {
    if (topPlayersStrip.length === 0) {
      return null;
    }
    if (topPlayersPending) {
      return renderTopPlayersPendingCard();
    }
    return (
      <NlCard className="nl-standings-players-card" eyebrow="Spieler-Highlights" title="Top-Spieler der Saison">
        <ol className="nl-standings-players" aria-label="Top-Spieler der Saison">
          {topPlayersStrip.map((player, index) => (
            <li key={player.playerId} className="nl-reveal" style={{ "--nl-reveal-i": index } as CSSProperties}>
              <button
                type="button"
                className="nl-standings-player"
                onClick={() => onOpenPlayer(player.playerId)}
                title={buildTopPlayerTitle(player)}
              >
                <span className="nl-standings-player-rank nl-tnum">#{player.rank}</span>
                {/* `player.rank` ist der ligaweite PPs-Rang dieser Liste (sortiert
                    nach PPs) — für den Star-Rahmen zählt aber ausschliesslich der
                    OVR-Rang (`player.ovrRank`, separat durchgereicht), NICHT dieser
                    Listen-Rang. Siehe `lib/foundation/player-star-tier.ts`. */}
                <PlayerStarFrame tier={getPlayerStarTier(player.ovrRank)} shape="circle" size="sm">
                  <BudgetedMediaImage
                    src={player.portraitUrl}
                    alt={`${player.name} Portrait`}
                    className="nl-standings-player-portrait"
                    width={30}
                    height={30}
                    loading="lazy"
                    fallback={
                      <span className="nl-standings-player-portrait nl-standings-player-portrait-fallback" aria-hidden="true">
                        {player.portraitInitials}
                      </span>
                    }
                  />
                </PlayerStarFrame>
                <span className="nl-standings-player-copy">
                  <span className="nl-standings-player-name">{player.name}</span>
                  <span className="nl-standings-player-team">{player.teamCode ?? player.teamName ?? "—"}</span>
                </span>
                <span className="nl-standings-player-pps nl-tnum">{formatNlNumber(player.pps, 1)}</span>
              </button>
            </li>
          ))}
        </ol>
      </NlCard>
    );
  }

  /**
   * Kopfzeile über der Tabelle für den Meisterschaftskampf am letzten Spieltag
   * (Chris' Wunsch, `lib/season/title-race.ts`). `titleRace` ist nur in diesem einen
   * Zeitfenster gesetzt — außerhalb (und im Archiv) rendert diese Funktion `null`,
   * genau wie die Preseason-Note nie außerhalb ihres eigenen Fensters erscheint.
   * Beide Notizen können nie gleichzeitig auftauchen (vor Spieltag 1 läuft nie
   * gleichzeitig schon der letzte Spieltag).
   *
   * `leaderId == null` (keine gewertete Mannschaft im übergebenen Stand) wird wie
   * "kein Fenster" behandelt — ohne Führenden gibt es nichts zu zeigen.
   */
  function renderTitleRaceNote() {
    if (!titleRace || titleRace.leaderId == null) {
      return null;
    }

    const leaderRow = boardRows.find((row) => row.teamId === titleRace.leaderId) ?? null;
    const contenderCount = titleRace.contenderIds.size;

    // Titel rechnerisch entschieden (nur noch der Führende selbst "im Rennen"): eine einzelne
    // "Titelchance"-Zeile läse sich absurd — hier gibt es nur die Kopfzeile, mit anderem Text,
    // und KEINE Zeilen-Hervorhebung (siehe `isTitleContender`).
    if (contenderCount <= 1) {
      return (
        <p className="nl-standings-titlerace-note" data-testid="nl-standings-titlerace-note">
          Letzter Spieltag — die Meisterschaft ist entschieden: {leaderRow?.teamName ?? "Der Spitzenreiter"} ist
          rechnerisch nicht mehr einzuholen.
        </p>
      );
    }

    const contenderRows = boardRows
      .filter((row) => titleRace.contenderIds.has(row.teamId))
      .map((row) => ({ row, gap: titleRace.gapByTeamId.get(row.teamId) ?? 0 }))
      .sort((left, right) => left.gap - right.gap);

    // Die Konstanten hinter der Obergrenze (Spieleranzahl × Punkte je Spieler) sind bewusst KEINE
    // eigenen Zahlen im sichtbaren Text — nur die fertige Obergrenze selbst steht in der
    // Kopfzeile. Die Herleitung ("12 Spieler × 3,3") steht NUR im Tooltip der Chips als
    // Begründung, sonst würde die Zeile mit Zwischenwerten überladen.
    const maxPointsLabel = formatNlNumber(titleRace.maxPointsPerMatchday, titleRace.maxPointsPerMatchday % 1 === 0 ? 0 : 1);
    const maxPointsTooltip =
      titleRace.maxPointsPerMatchday === MAX_POINTS_PER_MATCHDAY
        ? `maximal ${maxPointsLabel} Punkte sind am letzten Spieltag noch zu holen (${formatNlNumber(MAX_PLAYERS_PER_MATCHDAY, 0)} Spieler × ${formatNlNumber(POINTS_PER_PARTICIPATING_PLAYER, 1)})`
        : `maximal ${maxPointsLabel} Punkte sind am letzten Spieltag noch zu holen (${formatNlNumber(DUELL_DISCIPLINES_PER_MATCHDAY, 0)} Duelle × je ${formatNlNumber(DUELL_MAX_POINTS_PER_MATCHDAY / DUELL_DISCIPLINES_PER_MATCHDAY, 0)} Punkte)`;

    return (
      <>
        <p className="nl-standings-titlerace-note" data-testid="nl-standings-titlerace-note">
          Letzter Spieltag — Meisterschaftskampf: {contenderCount} Teams können noch Meister werden (maximal{" "}
          {maxPointsLabel} Punkte sind noch zu holen).
        </p>
        <StatChipRow className="nl-standings-titlerace-chips" aria-label="Teams im Meisterschaftskampf">
          {contenderRows.map(({ row, gap }) => (
            <StatChip
              key={row.teamId}
              label={row.teamCode}
              value={gap <= 0 ? "Spitze" : `−${formatNlNumber(gap, 1)}`}
              tone={gap <= 0 ? "good" : "accent"}
              onClick={() => onOpenTeam(row.teamId)}
              title={`${row.teamName} — ${maxPointsTooltip}`}
            />
          ))}
        </StatChipRow>
      </>
    );
  }

  /**
   * T-098: "Im Fokus"-Chips für Spitzenreiter/Momentum/Druck-Team — dieselben
   * Zeilen, die `useSeasonV2PanelModel` schon berechnet (`leaderTeam`,
   * `momentumTeam`, `pressureTeam`), bislang aber nirgends im "Neuer Look"
   * gerendert wurden.
   */
  function renderVereineHighlights() {
    const items: Array<{ key: string; label: string; row: SeasonV2StandingsRow | null; tone: NlTone }> = [
      { key: "leader", label: "Spitzenreiter", row: leaderTeam, tone: "good" },
      { key: "momentum", label: "Bestes Momentum", row: momentumTeam, tone: "accent" },
      { key: "pressure", label: "Unter Druck", row: pressureTeam, tone: "risk" },
    ];
    const visible = items.filter(
      (item): item is { key: string; label: string; row: SeasonV2StandingsRow; tone: NlTone } => item.row != null,
    );
    if (visible.length === 0) {
      return null;
    }
    return (
      <StatChipRow label="Im Fokus" className="nl-standings-vereine-focus" aria-label="Teams im Fokus dieser Saison">
        {visible.map((item) => (
          <StatChip
            key={item.key}
            label={item.label}
            value={item.row.teamCode}
            sub={item.row.teamName}
            tone={item.tone}
            onClick={() => onOpenTeam(item.row.teamId)}
            title={`${item.row.teamName} öffnen`}
          />
        ))}
      </StatChipRow>
    );
  }

  /**
   * T-098: GM-Büro — ein Team-Steckbrief je Verein (Name, GM, Board-Vertrauen)
   * statt der bisherigen Roh-Tabellen-Optik. Reicht dieselbe
   * `nl-standings-player`-Pillen-Optik wie der Top-Spieler-Streifen weiter,
   * damit keine neuen CSS-Regeln nötig sind.
   */
  function renderGmSection() {
    if (gmRows.length === 0) {
      return (
        <NlCard className="nl-standings-players-card" eyebrow="Verwaltungsrat" title="GM-Büro je Verein">
          <NlEmptyState
            title="Kein GM-Büro besetzt"
            message="Für diese Saison sind noch keine General Manager hinterlegt."
          />
        </NlCard>
      );
    }
    return (
      <NlCard className="nl-standings-players-card" eyebrow="Verwaltungsrat" title="GM-Büro je Verein">
        <ol className="nl-standings-players nl-standings-gm-list nl-standings-gm-grid" aria-label="General Manager je Verein">
          {gmRows.map((row: SeasonV2GmRow, index: number) => {
            const confidenceLabel =
              row.boardConfidenceValue != null && Number.isFinite(row.boardConfidenceValue)
                ? `${formatNlNumber(row.boardConfidenceValue, 1)}/10`
                : "—";
            return (
              <li key={row.teamId} className="nl-reveal" style={{ "--nl-reveal-i": Math.min(index, 14) } as CSSProperties}>
                <button
                  type="button"
                  className="nl-standings-player"
                  onClick={() => onOpenTeam(row.teamId)}
                  title={`${row.teamName} öffnen`}
                >
                  <BudgetedMediaImage
                    src={row.logoUrl}
                    alt={`${row.teamName} Logo`}
                    className="nl-standings-player-portrait"
                    width={30}
                    height={30}
                    loading="lazy"
                    fallback={
                      <span className="nl-standings-player-portrait nl-standings-player-portrait-fallback" aria-hidden="true">
                        {row.logoInitials}
                      </span>
                    }
                  />
                  <span className="nl-standings-player-copy">
                    <span className="nl-standings-player-name">{row.gmName ?? "Kein GM berufen"}</span>
                    <span className="nl-standings-player-team">
                      {row.teamCode}
                      {row.gmTitle ? ` · ${row.gmTitle}` : ""}
                    </span>
                  </span>
                  <span className="nl-standings-player-pps nl-tnum" title="Board-Vertrauen (0–10)">
                    {confidenceLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </NlCard>
    );
  }

  /**
   * T-098: Disziplin-Rekordhalter (`disciplineLeaders`) — führt zum
   * bestehenden `onOpenPlayer`-Handler, keine neue Navigation nötig.
   */
  function renderDisciplineLeadersSection() {
    if (disciplineLeaders.length === 0) {
      return (
        <NlCard className="nl-standings-players-card" eyebrow="Rekorde" title="Disziplin-Rekordhalter">
          <NlEmptyState
            title="Noch keine Rekordhalter"
            message="Noch keine Disziplin-Rekorde in dieser Saison."
          />
        </NlCard>
      );
    }
    return (
      <NlCard className="nl-standings-players-card" eyebrow="Rekorde" title="Disziplin-Rekordhalter">
        <ol className="nl-standings-players nl-standings-discleader-list" aria-label="Disziplin-Rekordhalter der Saison">
          {disciplineLeaders.map((leader: SeasonV2DisciplineLeaderRow, index: number) => (
            <li key={leader.disciplineId} className="nl-reveal" style={{ "--nl-reveal-i": index } as CSSProperties}>
              <button
                type="button"
                className="nl-standings-player"
                onClick={() => onOpenPlayer(leader.playerId)}
                title={`${leader.playerName} öffnen`}
              >
                <span className="nl-standings-player-portrait nl-standings-player-portrait-fallback" aria-hidden="true">
                  {leader.teamCode ?? "—"}
                </span>
                <span className="nl-standings-player-copy">
                  <span className="nl-standings-player-name">{leader.playerName}</span>
                  <span className="nl-standings-player-team">
                    {leader.disciplineName} · {leader.appearances}×
                  </span>
                </span>
                <span className="nl-standings-player-pps nl-tnum">
                  {leader.totalContribution != null ? formatNlNumber(leader.totalContribution, 1) : "—"}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </NlCard>
    );
  }

  /**
   * T-098: Saison-Archiv — Klick springt über den bereits vorhandenen
   * `onChangeSeason`-Handler direkt in die archivierte Saison (keine neue
   * Navigation, nur eine weitere Ansicht auf `seasonOptions`/`onChangeSeason`).
   */
  function renderArchiveSection() {
    if (archiveRows.length === 0) {
      return (
        <NlCard className="nl-standings-players-card" eyebrow="Historie" title="Archivierte Saisons">
          <NlEmptyState title="Kein Saison-Archiv" message="Kein Saison-Archiv vorhanden." />
        </NlCard>
      );
    }
    return (
      <NlCard className="nl-standings-players-card" eyebrow="Historie" title="Archivierte Saisons">
        <ol className="nl-standings-players nl-standings-archive-list" aria-label="Archivierte Saisons">
          {archiveRows.map((row: SeasonV2ArchiveRow, index: number) => {
            const archivedLabel = formatArchivedAt(row.archivedAt);
            return (
              <li key={row.seasonId} className="nl-reveal" style={{ "--nl-reveal-i": index } as CSSProperties}>
                <button
                  type="button"
                  className="nl-standings-player"
                  onClick={() => onChangeSeason(row.seasonId)}
                  title={`${row.seasonName} öffnen`}
                >
                  <span className="nl-standings-player-portrait nl-standings-player-portrait-fallback" aria-hidden="true">
                    {row.seasonName.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="nl-standings-player-copy">
                    <span className="nl-standings-player-name">{row.seasonName}</span>
                    <span className="nl-standings-player-team">
                      {archivedLabel ? `Archiviert ${archivedLabel}` : "Archiviert"} · {row.teamCount} Teams
                    </span>
                  </span>
                  <span className="nl-standings-player-pps nl-tnum" title="Spieler in dieser Saison">
                    {formatNlNumber(row.playerCount, 0)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </NlCard>
    );
  }

  /**
   * Saisonstand-Auftrag Chris (19.10.) Punkt 1: Spieltag + Disziplinen stehen EINMAL in einer
   * Kopfzeile ("Spieltag 6 · Breaking, Gewichtheben"), nicht mehr auf jeder Paarungszeile
   * wiederholt — jede Paarung AM SELBEN Spieltag spielt dieselben ein bis zwei Disziplinen
   * (`scheduleEntry.discipline1/discipline2` ist pro Spieltag fest, s.
   * `buildSpieltagsUebersicht`), die Wiederholung je Zeile war reine Redundanz. Quelle: die
   * Disziplinliste der ERSTEN Paarung dieses Spieltags (ungefiltert nach Liga — die Disziplinen
   * sind ligaübergreifend identisch).
   */
  function renderSpieltageHeadline(activeOption: { label: string } | null) {
    const disziplinen = activeSpieltagUebersicht?.paarungen[0]?.disziplinen ?? [];
    if (disziplinen.length === 0) {
      return null;
    }
    return (
      <div className="nl-standings-spieltage-headline" data-testid="nl-standings-spieltage-headline">
        <span className="nl-standings-spieltage-headline-matchday">{activeOption?.label ?? "Spieltag"}</span>
        <span className="nl-standings-spieltage-headline-sep" aria-hidden="true">
          ·
        </span>
        <span className="nl-standings-spieltage-headline-disz">
          {disziplinen.map((disziplin, index) => (
            <Fragment key={disziplin.disciplineId}>
              {index > 0 ? ", " : ""}
              {disziplin.disciplineName}
              {disziplin.occurrenceInSeason != null ? ` (${disziplin.occurrenceInSeason}. Durchgang)` : ""}
            </Fragment>
          ))}
        </span>
      </div>
    );
  }

  /**
   * Task #159 Punkt 2 — der Spieltage-Modus: Navigation durch die Spieltage der laufenden
   * Saison, Liga-1/Liga-2-Umschalter, eine kompakte Paarungs-LISTE (Auftrag Chris, 19.10. Punkt 2:
   * "kompakt die Matchups untereinander", kein Kachelraster mehr) mit Ergebnis je Disziplin,
   * Quellen-Hinweis (Arena/PPS-Duell/Ausfall, jetzt als Tooltip statt eigener Zeile) und
   * Rückspiel-Hinweis ("Hinspiel: Spieltag 4").
   *
   * NUR bei Battle-Saves mit echtem Fixture-Plan erreichbar (`spieltageVerfuegbar`) — der Reiter
   * existiert sonst gar nicht (`standingsModeItems`), diese Funktion läuft dann nie.
   */
  function renderSpieltageMode() {
    if (!spieltage?.verfuegbar) {
      return null;
    }
    const activeOption = spieltage.matchdayOptions.find((option) => option.id === spieltagMatchdayId) ?? null;
    const activeIndex = activeOption?.index ?? 0;
    const canGoPrev = activeIndex > 0;
    const canGoNext = activeIndex < spieltage.matchdayOptions.length - 1;
    const goToIndex = (index: number) => {
      const target = spieltage.matchdayOptions[index];
      if (target) {
        setSpieltagMatchdayId(target.id);
      }
    };

    const teamLabel = (teamId: string) => standingsRowByTeamId.get(teamId)?.teamName ?? teamId;
    const isViewingCurrentMatchday = currentMatchdayId != null && activeOption?.id === currentMatchdayId;
    const currentMatchdayOption =
      currentMatchdayId != null
        ? spieltage.matchdayOptions.find((option) => option.id === currentMatchdayId) ?? null
        : null;

    return (
      <div className="nl-standings-spieltage">
        <div className="nl-standings-spieltage-nav">
          <button
            type="button"
            className="nl-standings-spieltage-navbtn"
            onClick={() => goToIndex(activeIndex - 1)}
            disabled={!canGoPrev}
            aria-label="Vorheriger Spieltag"
          >
            ‹
          </button>
          <label className="nl-standings-spieltage-select">
            <span>Spieltag</span>
            <select
              value={spieltagMatchdayId ?? ""}
              onChange={(event) => setSpieltagMatchdayId(event.target.value)}
            >
              {spieltage.matchdayOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                  {/* Auftrag (Chris): der eigene Spieltag soll klar als "aktuell"/"nächster" markiert
                      sein — dieselbe matchdayId, mit der der Spielplan-Reiter seine "läuft"-Karte
                      markiert (s. FoundationDiszisNewLook.tsx), nicht neu erfunden. */}
                  {option.id === currentMatchdayId ? " · läuft" : option.gespielt ? "" : " (ausstehend)"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="nl-standings-spieltage-navbtn"
            onClick={() => goToIndex(activeIndex + 1)}
            disabled={!canGoNext}
            aria-label="Nächster Spieltag"
          >
            ›
          </button>
          {!isViewingCurrentMatchday && currentMatchdayOption ? (
            <button
              type="button"
              className="nl-standings-spieltage-jumpcurrent"
              onClick={() => goToIndex(currentMatchdayOption.index)}
              data-testid="nl-standings-spieltage-jumpcurrent"
              title={`Zu ${currentMatchdayOption.label} springen — der laufende Spieltag`}
            >
              Aktueller Spieltag
            </button>
          ) : null}
        </div>

        {renderSpieltageHeadline(activeOption)}

        {/* Chris, wörtlich (Spieltage-Screenshot): „hier kannst du links liga 1 und rechts liga
            2 matchups machen" — bei aktivem Split stehen beide Ligen jetzt GLEICHZEITIG
            nebeneinander (vorher: ein Umschalter "Beide Ligen"/"Liga 1"/"Liga 2", der immer nur
            EINE Liste zeigte). Ohne Split (Legacy-32er) bleibt es bei der einen Liste wie vorher —
            `splitSpieltagItemsByLeague` legt dort alles in `unassigned` ab. */}
        {hasLeagueSplit ? (
          <div className="nl-standings-spieltage-liga-split" data-testid="nl-standings-spieltage-liga-split">
            <NlCard
              className="nl-standings-spieltage-liga-card"
              eyebrow="Spieltage"
              title="Liga 1"
              data-testid="nl-standings-spieltage-liga1-card"
            >
              {renderSpieltageColumn(spieltagPodsByLeague.liga1, spieltagPaarungenByLeague.liga1, teamLabel, isViewingCurrentMatchday)}
            </NlCard>
            <NlCard
              className="nl-standings-spieltage-liga-card"
              eyebrow="Spieltage"
              title="Liga 2"
              data-testid="nl-standings-spieltage-liga2-card"
            >
              {renderSpieltageColumn(spieltagPodsByLeague.liga2, spieltagPaarungenByLeague.liga2, teamLabel, isViewingCurrentMatchday)}
            </NlCard>
            {spieltagPodsByLeague.unassigned.length > 0 || spieltagPaarungenByLeague.unassigned.length > 0 ? (
              <NlCard
                className="nl-standings-spieltage-liga-card"
                eyebrow="Spieltage"
                title="Ohne Liga-Zuordnung"
                data-testid="nl-standings-spieltage-liga-unassigned-card"
              >
                {renderSpieltageColumn(spieltagPodsByLeague.unassigned, spieltagPaarungenByLeague.unassigned, teamLabel, isViewingCurrentMatchday)}
              </NlCard>
            ) : null}
          </div>
        ) : (
          renderSpieltageColumn(spieltagPodsByLeague.unassigned, spieltagPaarungenByLeague.unassigned, teamLabel, isViewingCurrentMatchday)
        )}
      </div>
    );
  }

  /** Pods + Paarungsliste EINER Spalte (Liga 1 / Liga 2 / ohne Zuordnung / Legacy-Einzelliste). */
  function renderSpieltageColumn(
    pods: SpieltagsMiniDmPod[],
    paarungen: SpieltagsPaarung[],
    teamLabel: (teamId: string) => string,
    isViewingCurrentMatchday: boolean,
  ) {
    return (
      <>
        {pods.length > 0 ? (
          <ol className="nl-standings-spieltage-pods" data-testid="nl-standings-spieltage-pods">
            {pods.map((pod, index) =>
              // Gruppenbuchstabe JE DISZIPLIN (seit 01.11. kann ein Spieltag zwei Pod-Disziplinen
              // tragen) -- sonst hiesse Battlefields erste Gruppe "Gruppe E".
              renderMiniDmPodGruppe(pod, pods.slice(0, index).filter((p) => p.disciplineId === pod.disciplineId).length, teamLabel),
            )}
          </ol>
        ) : null}
        {paarungen.length === 0 ? (
          <NlCard className="nl-standings-empty-card">
            <p className="nl-standings-empty-text">Für diesen Spieltag liegen keine Paarungen vor.</p>
          </NlCard>
        ) : (
          <ul className="nl-standings-spieltage-list" data-testid="nl-standings-spieltage-grid">
            {paarungen.map((paarung) => renderSpieltagPaarungRow(paarung, teamLabel, isViewingCurrentMatchday))}
          </ul>
        )}
      </>
    );
  }

  /** "liga1"/"liga2" → "Liga 1"/"Liga 2", für Rang-Tooltips in der Paarungszeile. */
  function spieltagLigaLabel(leagueTier: LeagueTier | null | undefined): string | null {
    return formatLeagueTierLabel(leagueTier);
  }

  /**
   * Chris, wörtlich (Spieltage-Screenshot): „Bitte hier das eigene team hervorheben und das von
   * franky bzw alle menschlich gesteuerten" — der kleine Text-Chip neben dem Teamnamen, analog zu
   * `RivalTag`/`.nl-standings-titlerace-tag`: Hervorhebung allein (Kante/Hintergrund) sagt nicht,
   * WARUM die Zeile leuchtet, der Chip schon.
   */
  function renderSpieltagOwnerTag(highlight: ReturnType<typeof resolveSpieltagTeamHighlight>) {
    if (highlight === "self") {
      return (
        <span className="nl-standings-spieltage-owner-tag is-own" title="Dein Team">
          Du
        </span>
      );
    }
    if (highlight === "franky") {
      return (
        <span className="nl-standings-spieltage-owner-tag is-franky" title="Frankys Team">
          Franky
        </span>
      );
    }
    return null;
  }

  /**
   * Tabellenplatz EINES Teams, so wie `renderRankSuffix` ihn in der Daten-Tabelle zeigt — hier
   * direkt neben dem Teamnamen der Paarungszeile. `standingsRowByTeamId` ist der aktuelle
   * Saisonstand (liga-lokaler Rang seit PR #1271, s. `renderDatenTable`-Kommentar oben); bei einer
   * noch nicht gespielten Begegnung IST das exakt der Stand vor diesem Spiel — kein späterer
   * Spieltag kann ihn bis dahin noch verändert haben (Auftrag Chris, wörtlich: „die aktuelle
   * platzierung der teams vor dem match"). Deckt damit denselben Fall ab, den früher ein
   * zusätzlicher, separater "Tabellenplatz vor diesem Spiel"-Block zeigte — der entfiel als reine
   * Dopplung (Auftrag Chris, 19.10.: "mehr will man ja gar nicht wissen" als Team/Ergebnis/Rang).
   */
  function renderSpieltagTeamRank(teamId: string) {
    const row = standingsRowByTeamId.get(teamId);
    if (row?.rank == null || !Number.isFinite(row.rank)) {
      return null;
    }
    const ligaLabel = spieltagLigaLabel(row.leagueTier);
    return (
      <span
        className={`nl-standings-spieltage-card-rank nl-standings-rank-chip nl-tnum${nlRankTierClass(row.rank)}`}
        title={`Tabellenplatz${ligaLabel ? ` (${ligaLabel})` : ""}: Rang ${row.rank}`}
      >
        #{row.rank}
      </span>
    );
  }

  /**
   * Saisonstand-Auftrag Chris (19.10.) Punkt 6: Stärke-Rang ("Staffel-Rang") NEBEN dem
   * Tabellenrang — Chris' Beispiel wörtlich: „Black Panthers sind in der Staffel Platz 4,
   * aktueller Tabellenrang ist aber 16", analog zu „Bayern gegen Schalke".
   *
   * PRÄZISIERUNG (Review-Fund, Spieltage-Review 19.10. Abend): Chris' Beispiel nennt
   * AUSDRÜCKLICH die Staffel, nicht einen über alle zwanzig Disziplinen gemittelten
   * Gesamtwert — wörtlich weiter: „jetzt steht da Stärke Nummer 1 und Stärke Nummer 2 [...]
   * dabei müsste ja jeder von den beiden eine Stärke haben, für Staffel UND eine Stärke für
   * Wettessen." Ein Chip pro Disziplin DIESES Spieltags statt eines kombinierten Gesamtrangs —
   * `teamStrengthRankByTeamId` trägt seit diesem Fix `row.disciplineRanks` (disciplineId -> Rang,
   * `team-discipline-rank-engine.ts` berechnet das ohnehin schon pro Disziplin, dieselbe Zahl wie
   * die "Ranks"-Ansicht), nicht mehr nur `row.totalRank`. Optional — ohne den Prop (z. B. ältere
   * Host-Version) bleibt die Zeile unverändert, nur ohne diese Rang-Chips.
   */
  function renderSpieltagForecastRank(teamId: string, disziplinen: SpieltagsPaarung["disziplinen"]) {
    const ranks = teamStrengthRankByTeamId?.get(teamId);
    if (!ranks) {
      return null;
    }
    return disziplinen.map((disziplin) => {
      const rank = ranks[disziplin.disciplineId];
      // `team-discipline-rank-engine.ts` setzt `?? 0` für ein Team ohne Rang in dieser Disziplin —
      // ein „#0"-Chip wäre eine erfundene Zahl, deshalb wie „kein Rang" behandeln.
      if (rank == null || !Number.isFinite(rank) || rank <= 0) {
        return null;
      }
      const kuerzel =
        SEASON_DISCIPLINE_LABELS[disziplin.disciplineId as SeasonDisciplineKey] ??
        disziplin.disciplineName.slice(0, 3).toUpperCase();
      return (
        <span
          key={disziplin.disciplineId}
          className="nl-standings-spieltage-forecast-rank nl-tnum"
          title={`Stärke-Rang ${disziplin.disciplineName}: reine Kaderstärke dieser Saison, unabhängig vom bisherigen Tabellenverlauf`}
        >
          {kuerzel} #{rank}
        </span>
      );
    });
  }

  /**
   * Saisonstand-Auftrag Chris (19.10.) Punkt 3: das ECHTE, disziplinspezifische Ergebnis statt des
   * Team-Punkte-Schemas (2/1/0, bisher immer als "2:0"/"1:1"/"0:2" dargestellt — für jeden Sieg
   * identisch). `disziplin.seiten` trägt NUR BEI `resolutionSource === "arena"` ein echtes natives
   * Ergebnis (direkt aus der Arena-Simulation, `ArenaFixtureResult.seiten`, z. B. gewonnene
   * Gewichtheben-Zweikämpfe oder 1:0 im Staffel-Zieleinlauf) — bei `"pps_duell"` bleibt es bewusst `null` (Review-Fund 19.10. Abend:
   * das wäre dort der rohe, aufsummierte PPS-Score beider Seiten, NIE als Sport-Ergebnis gedacht und
   * je nach Disziplin/Kadergröße beliebig groß, s. Kommentar im Builder
   * `season-matchday-fixtures-overview.ts`; Chris sah dadurch z. B. ein unmögliches "273:297" bei
   * einem auf 6 Minuten begrenzten Basketball-Spiel). Für `"pps_duell"`-Disziplinen (Basketball,
   * Hockey, Battlefield, TDM, Mini-DM, I-Spy, Football) zeigt die Zeile deshalb weiterhin das ehrliche
   * 2/1/0-Teampunkte-Schema. Rückfall auf dasselbe Schema auch für den (an einem echten Battle-Duell
   * nicht erwarteten) Fall, dass `seiten` ausnahmsweise fehlt.
   */
  /**
   * EINE SEITE DES ECHTEN ERGEBNISSES (Opus-Review PR #1295, Punkt 1 "Komma statt Punkt"): KEIN
   * Tausenderpunkt — ein Spielstand ist eine Zählung, kein Geldbetrag, und „4.745:4.287"
   * (Wettessen) las sich als Dezimalzahl. UND eine Nachkommastelle, wo die Arena halbe/zehntel
   * Punkte liefert: Speed-Schach zählt Remis als 0,5 (vorher „2,5:1,5" auf ganze Zahlen gerundet
   * zu „3:2" — eine Partie, die es so nicht gab), Takeshi's Castle Burgpunkte mit einer Stelle.
   * Ganze Zahlen bleiben ganz („5:1", „1:0").
   */
  function formatSpieltagSeite(value: number): string {
    if (!Number.isFinite(value)) return "—";
    return new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1, useGrouping: false }).format(value);
  }

  /**
   * NIVEAU+MARGE 0-10-NORMIERUNG (Teil B, 19.10.): ERSETZT sowohl den rohen `seiten`/
   * `punkteHeim:punkteGast`-Zweig ALS AUCH die separate farbige ±D-Zahl, die bisher daneben stand.
   * `disziplin.ergebnisNormiert` ist IMMER 0..10 (egal ob Arena oder PPS-Duell-Brücke, egal wie groß
   * der rohe Seitenwert dieser Disziplin ist — löst damit auch das "273:297"-Problem, das `seiten`
   * für `"pps_duell"` bewusst unbeantwortet ließ) UND traegt die Differenz (W−V = Punkteverhältnis
   * dieses Duells) schon im Ergebnis selbst — eine zweite, separate Zahl daneben wäre dieselbe
   * Information zweimal ("die Zahl daneben kann beim Ergebnis weg", Chris 19.10.). Fehlt die
   * normierte Zahl (keine Referenz gezogen, kein Duell), faellt die Zeile auf den bisherigen,
   * disziplinabhaengigen Rohwert zurueck.
   */
  function renderSpieltagDisziplinErgebnis(disziplin: SpieltagsPaarung["disziplinen"][number], paarung: SpieltagsPaarung) {
    const kuerzel =
      SEASON_DISCIPLINE_LABELS[disziplin.disciplineId as SeasonDisciplineKey] ??
      disziplin.disciplineName.slice(0, 3).toUpperCase();
    const quelle = resolveSpielquelleLabel(disziplin);
    // MINI-DM-POD-RESOLVE (19.10.), UI-FIX (20.10.): KEIN "Heim:Gast"-Duell -- Heim- und Gastteam
    // koennen in verschiedenen Pods stehen (s. `SpieltagsDuellDisziplin.miniDmPodIdHeim`). Die
    // echte Gruppe steht als eigener Block ueber der Paarungsliste (`renderMiniDmPodGruppe`); diese
    // Zelle zeigt deshalb nicht mehr `punkteHeim:punkteGast` (sah wie ein taeuschendes 2-Team-
    // Ergebnis aus, obwohl die beiden Teams oft gar nicht gegeneinander antraten), sondern die
    // eigene POD-PLATZIERUNG je Team ("1./3." = Heim wurde 1. in seinem Pod, Gast 3. in seinem,
    // `resolveMiniDmPodPlatzLabel()`).
    if (disziplin.resolutionSource === "mini_dm_pod") {
      const ergebnisText = resolveMiniDmPodPlatzLabel(
        disziplin,
        activeSpieltagUebersicht?.miniDmPods ?? [],
        paarung.homeTeamId,
        paarung.awayTeamId,
      );
      return (
        <span
          key={disziplin.disciplineId}
          className="nl-standings-spieltage-disziplin-ergebnis"
          title={[
            disziplin.disciplineName,
            "4-Team-Pod-Platzierung (1.–4.) je Team — s. Gruppe oberhalb der Paarungsliste, kein Zwei-Team-Duell",
          ].join(" — ")}
        >
          <span className="nl-standings-spieltage-disziplin-kuerzel">{kuerzel}</span>
          <span className="nl-standings-spieltage-ergebnis nl-tnum">{ergebnisText}</span>
        </span>
      );
    }
    const ergebnisText = !disziplin.gespielt
      ? "—"
      : disziplin.ergebnisNormiert
      ? `${disziplin.ergebnisNormiert[0]}:${disziplin.ergebnisNormiert[1]}`
      : disziplin.seiten
      ? `${formatSpieltagSeite(disziplin.seiten[0])}:${formatSpieltagSeite(disziplin.seiten[1])}`
      : `${disziplin.punkteHeim}:${disziplin.punkteGast}`;
    const titleParts = [disziplin.disciplineName];
    if (quelle) titleParts.push(quelle);
    if (disziplin.gespielt && disziplin.ergebnisNormiert) {
      titleParts.push("Ergebnis 0–10 normiert — der Abstand ist das Punkteverhältnis dieses Duells, keine zusätzlichen Punkte");
    }
    return (
      <span key={disziplin.disciplineId} className="nl-standings-spieltage-disziplin-ergebnis" title={titleParts.join(" — ")}>
        <span className="nl-standings-spieltage-disziplin-kuerzel">{kuerzel}</span>
        <span className="nl-standings-spieltage-ergebnis nl-tnum">{ergebnisText}</span>
        {renderSpieltagKulisseBadge(disziplin.kulisse)}
      </span>
    );
  }

  /**
   * KULISSEN-FUNDAMENT (Baustein 1, 15.11.): die VOR dem Spieltag feststehende Kulisse, reine
   * Anzeige -- s. `lib/battle/arena-kulisse-anzeige.ts`. Nur der Name, bewusst OHNE
   * Attribut-Chips oder Tendenz-Pfeile (das ist ein späterer, hier nicht beauftragter Schritt,
   * s. `docs/design/arenen-mechaniken-konzept-konsolidiert-15-11.md` Abschnitt 5.1).
   */
  function renderSpieltagKulisseBadge(kulisse: { id: string; label: string } | null) {
    if (!kulisse) return null;
    return (
      <span className="nl-standings-spieltage-disziplin-kulisse" title={`Kulisse: ${kulisse.label}`}>
        {kulisse.label}
      </span>
    );
  }

  /**
   * MINI-DM-POD-RESOLVE (19.10., Chris: "3 -> umbauen dass die 4er teams da drin sind!!!"): die
   * echte Vierergruppe, als das was sie ist — vier Teams mit ihren vier Werten, 2-1-0-0 nach
   * Platz, NICHT als 2-Team-Duell in eine Paarungszeile gezwängt. Eine je Pod, über ALLE Paarungen
   * des Spieltags hinweg (ein Pod verschmilzt zwei normale Fixtures, s. Kommentar an
   * `SpieltagsDuellDisziplin.miniDmPodIdHeim`).
   */
  function renderMiniDmPodGruppe(pod: SpieltagsMiniDmPod, index: number, teamLabel: (teamId: string) => string) {
    const gruppenLabel = `Gruppe ${String.fromCharCode(65 + index)}`;
    return (
      <li key={pod.podId} className="nl-card nl-standings-spieltage-pod" data-testid="nl-standings-spieltage-pod">
        <div className="nl-standings-spieltage-pod-head">
          <span className="nl-standings-spieltage-pod-label">{gruppenLabel}</span>
          <span className="nl-standings-spieltage-pod-disziplin">{pod.disciplineName} · 4-Team-Pod ({podPunkteText(pod.siegPunkte)})</span>
        </div>
        <ol className="nl-standings-spieltage-pod-mitglieder">
          {pod.mitglieder.map((mitglied) => {
            // Chris, Spieltage-Screenshot: „das eigene team hervorheben und das von franky bzw
            // alle menschlich gesteuerten" — gilt auch für die Mini-DM-Pod-Mitglieder, nicht nur
            // für die 2-Team-Paarungen weiter unten.
            const highlight = resolveSpieltagTeamHighlight(standingsRowByTeamId.get(mitglied.teamId));
            return (
              <li
                key={mitglied.teamId}
                className={`nl-standings-spieltage-pod-mitglied${highlight ? ` is-${highlight === "self" ? "selected" : "franky-team"}` : ""}`}
                style={getSeasonV2TeamTagStyle(standingsRowByTeamId.get(mitglied.teamId)?.teamCode) as CSSProperties}
              >
                <span className="nl-standings-spieltage-pod-platz">{mitglied.platz ?? "–"}</span>
                <span className="nl-standings-spieltage-pod-team">
                  {teamLabel(mitglied.teamId)}
                  {renderSpieltagOwnerTag(highlight)}
                </span>
                <span className="nl-standings-spieltage-pod-wert nl-tnum">
                  {mitglied.wert != null ? mitglied.wert : "–"}
                </span>
                <span className="nl-standings-spieltage-pod-punkte nl-tnum" title={`Liga-Punkte (${podPunkteText(pod.siegPunkte)} nach Platz)`}>
                  {mitglied.teamPoints != null ? `${mitglied.teamPoints} Pkt` : ""}
                </span>
              </li>
            );
          })}
        </ol>
      </li>
    );
  }

  /**
   * Eine Paarungszeile der kompakten Spieltage-Liste (Auftrag Chris, 19.10. Punkt 2 — Liste statt
   * Kachelraster). `teilnehmer` wird für die Kopfzeile durchlaufen (statt fest
   * `homeTeamId`/`awayTeamId` zu adressieren) — Mini-DM-Vorbereitung: ein künftiges
   * 4-Team-Pod-Format bekäme hier einfach vier Einträge, ohne diese Funktion umzubauen, auch
   * wenn die Ergebnis-Spalten selbst (Heim/Gast) erst mit dem Builder mitwachsen müssten.
   */
  function renderSpieltagPaarungRow(
    paarung: SpieltagsPaarung,
    teamLabel: (teamId: string) => string,
    isCurrentMatchday: boolean,
  ) {
    return (
      <li
        key={paarung.fixtureId}
        className={`nl-card nl-standings-spieltage-row${isCurrentMatchday ? " is-current" : ""}`}
        data-testid="nl-standings-spieltage-row"
      >
        <div className="nl-standings-spieltage-row-teams">
          {paarung.teilnehmer.map((teilnehmer, index) => {
            // Chris, wörtlich (Spieltage-Screenshot): „Bitte hier das eigene team hervorheben
            // und das von franky bzw alle menschlich gesteuerten".
            const highlight = resolveSpieltagTeamHighlight(standingsRowByTeamId.get(teilnehmer.teamId));
            return (
              <Fragment key={teilnehmer.teamId}>
                {index > 0 ? <span className="nl-standings-spieltage-card-vs">–</span> : null}
                <span
                  className={`nl-standings-spieltage-card-team is-${teilnehmer.rolle}${highlight ? ` is-${highlight === "self" ? "selected" : "franky-team"}` : ""}`}
                  style={getSeasonV2TeamTagStyle(standingsRowByTeamId.get(teilnehmer.teamId)?.teamCode) as CSSProperties}
                >
                  <span className="nl-standings-spieltage-card-team-dot" aria-hidden="true" />
                  {teamLabel(teilnehmer.teamId)}
                  {renderSpieltagOwnerTag(highlight)}
                  {renderSpieltagTeamRank(teilnehmer.teamId)}
                  {renderSpieltagForecastRank(teilnehmer.teamId, paarung.disziplinen)}
                </span>
              </Fragment>
            );
          })}
          {isCurrentMatchday ? (
            <span className="nl-standings-spieltage-card-current-tag">
              <span className="nl-standings-spieltage-live-dot" aria-hidden="true" />
              Läuft
            </span>
          ) : null}
        </div>
        {paarung.istRueckspiel ? (
          <p className="nl-standings-spieltage-rueckspiel">
            Rückspiel gegen {teamLabel(paarung.awayTeamId)}
            {paarung.hinspielMatchdayLabel ? ` — Hinspiel: ${paarung.hinspielMatchdayLabel}` : ""}
          </p>
        ) : null}
        <div className="nl-standings-spieltage-row-ergebnisse">
          {paarung.disziplinen.map((disziplin) => renderSpieltagDisziplinErgebnis(disziplin, paarung))}
        </div>
      </li>
    );
  }

  function renderVereineMode() {
    // T-098: Alle vier Vereine-Blöcke rendern immer — GM-Büro, Disziplin-
    // Rekordhalter und Archiv zeigen bei fehlenden Daten einen eigenen
    // `NlEmptyState` (Header + Hinweis) statt still zu verschwinden.
    return (
      <>
        {renderVereineHighlights()}
        {renderGmSection()}
        {renderDisciplineLeadersSection()}
        {renderArchiveSection()}
      </>
    );
  }

  /**
   * T-085: die Sortier-Leiste ist eine exklusive Auswahl (genau ein aktiver
   * Sort-Key), also `role="radiogroup"` mit `role="radio"`-Items statt
   * `aria-pressed`-Buttons ohne Tastatur-Navigation. Pfeil-/Home-/End-Tasten
   * bewegen Auswahl UND Fokus gemeinsam (Roving-Tabindex-Muster).
   */
  function handleBoardSortKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = NL_BOARD_SORT_ITEMS.findIndex((item) => item.id === boardSort);
    if (currentIndex === -1) {
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % NL_BOARD_SORT_ITEMS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + NL_BOARD_SORT_ITEMS.length) % NL_BOARD_SORT_ITEMS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = NL_BOARD_SORT_ITEMS.length - 1;
    }
    if (nextIndex == null) {
      return;
    }
    event.preventDefault();
    const nextItem = NL_BOARD_SORT_ITEMS[nextIndex];
    setBoardSort(nextItem.id);
    sortBarButtonRefs.current[nextItem.id]?.focus();
  }

  function renderBoardSortBar() {
    return (
      <div
        className="nl-standings-sortbar"
        role="radiogroup"
        aria-label="Board sortieren"
        onKeyDown={handleBoardSortKeyDown}
      >
        <span className="nl-standings-sortbar-label">Sortieren</span>
        {NL_BOARD_SORT_ITEMS.map((item) => {
          const isActive = boardSort === item.id;
          return (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                sortBarButtonRefs.current[item.id] = el;
              }}
              className={`nl-standings-sortchip ${nlToneClass(item.id === "rank" ? "accent" : item.id)}${
                isActive ? " is-active" : ""
              }`}
              onClick={() => setBoardSort(item.id)}
              role="radio"
              aria-checked={isActive}
              tabIndex={isActive ? 0 : -1}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="nl-standings" data-testid="nl-season-standings" data-new-look="true" ref={rootRef}>
      <NlCard
        className="nl-standings-header-card"
        eyebrow={
          /* Durchklick-Test (G5): „SPIELSTAND: AKTIV · LIVE · AKTIVE SEASON ·
             LOKALE RESULTS" war eine halbenglische Status-Flag-Reihe als erste
             Zeile der Seite. Der Spieler bekommt Klartext; die technische
             Quelle bleibt als Tooltip erreichbar. */
          <span title={`${sourceBadgeLabel} · ${sourceLabel}`}>
            {resolveLigaWertungKopfzeile({ istArchiv: isArchived, istAbgeschlossen: isSeasonEnded })}
          </span>
        }
        title={`Saisonstand — ${selectedSeasonLabel}`}
        actions={
          <>
            {onOpenRanks || onOpenPrize ? (
              <StatChipRow className="nl-standings-quicklinks" aria-label="Weitere Übersichten">
                {onOpenRanks ? (
                  <StatChip label="Ränge" value="Öffnen" onClick={onOpenRanks} title="Zur Rangliste wechseln" />
                ) : null}
                {onOpenPrize ? (
                  <StatChip label="Sponsoren" value="Öffnen" onClick={onOpenPrize} title="Sponsoren-Übersicht öffnen" />
                ) : null}
              </StatChipRow>
            ) : null}
            <label className="nl-standings-season-select">
              <span>Saison</span>
              <select value={selectedSeasonId} onChange={(event) => onChangeSeason(event.target.value)}>
                {seasonOptions.map((option) => (
                  <option key={option.seasonId} value={option.seasonId}>
                    {option.seasonName} {option.status === "active" ? "(aktiv)" : "(Archiv)"}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      >
        <div className="nl-standings-header-row">
          <NlSubTabs
            items={standingsModeItems}
            activeId={effectiveMode}
            onSelect={(id) => handleModeChange(id as NlStandingsMode)}
            aria-label="Saisonstand Ansicht"
            className="nl-standings-subtabs"
          />
          {/* S5/S2 (Audit Spieltag): „Dein Team" stand hier UND nochmal 80px
              darunter als eigene Kachel-Zeile (`renderDatenKpis`, nur im
              Daten-Modus) — dieselben Zahlen (Rang/Punkte/MW), doppelte
              Fläche. Eine Zeile, ein Ort: die einzige echte Zusatzgröße aus
              der zweiten Zeile ("Rückstand auf #1") zieht hierher, der Rest
              entfällt. */}
          {selectedTeamSummary ? (
            <StatChipRow label="Dein Team" className="nl-standings-own-chips" aria-label="Dein Team im Saisonstand">
              <StatChip
                label="Rang"
                value={
                  selectedTeamSummary.rank != null
                    ? `#${formatNlNumber(animatedOwnRank ?? selectedTeamSummary.rank, 0)}`
                    : "—"
                }
                tone="accent"
                onClick={() => openRankingDrawer("points", selectedTeamSummary.teamId)}
                title="Punkte-Rangliste"
              />
              <StatChip
                label="Punkte"
                value={formatNlNumber(animatedOwnPoints ?? selectedTeamSummary.points, 1)}
                onClick={() => openRankingDrawer("points", selectedTeamSummary.teamId)}
                title="Punkte-Rangliste"
              />
              <StatChip
                label="Rückstand auf #1"
                value={ownGapToLeaderLabel}
                tone={ownGapToLeader != null && ownGapToLeader <= 0 ? "good" : "neutral"}
                title="Punkte-Rückstand auf den aktuellen Spitzenreiter"
              />
              <StatChip
                label="MW"
                value={formatNlMoney(animatedOwnMarketValue ?? selectedTeamSummary.marketValueTotal)}
                onClick={() => openRankingDrawer("mw", selectedTeamSummary.teamId)}
                title="Marktwert-Rangliste"
              />
              {effectiveMode !== "vereine" && effectiveMode !== "spieltage" ? (
                <StatChip
                  label="Team"
                  value="Springen"
                  onClick={scrollToOwnTeam}
                  title="Zu deinem Team im Board springen"
                />
              ) : null}
            </StatChipRow>
          ) : null}
        </div>
        {/* G2 „beschriften statt löschen": vor der ersten Wertung ist die
            Reihenfolge der Tabelle der Endstand der Vorsaison (= Startplätze).
            Das steht hier EINMAL, sichtbar in allen drei Ansichten — dieselbe
            Erklärung, die die Arena für ihr Umfeld bereits mitliefert. */}
        {!hasSeasonScoring && !isArchived && boardRows.length > 0 ? (
          <p className="nl-standings-preseason-note" data-testid="nl-standings-preseason-note">
            Noch kein Spieltag gewertet — die Reihenfolge ist der Endstand der Vorsaison
            (deine Startplätze). Punkte, Achsenwerte und Medaillen füllen sich ab Spieltag 1.
          </p>
        ) : null}
        {/* Meisterschaftskampf-Kopfzeile: kann nie gleichzeitig mit der Preseason-Note oben
            erscheinen (die eine braucht "noch keine Wertung", die andere "letzter Spieltag,
            noch nicht durchgespielt" — beide Fenster schließen sich gegenseitig aus). */}
        {renderTitleRaceNote()}
      </NlCard>

      {isLoading && boardRows.length === 0 ? (
        <div className="nl-standings-skeleton" role="status" aria-busy="true">
          <span className="sr-only">Tabellendaten werden geladen …</span>
          {Array.from({ length: 6 }, (_, index) => (
            <NlSkeleton key={`nl-standings-skeleton-${index}`} variant="block" height={54} />
          ))}
        </div>
      ) : boardRows.length === 0 ? (
        <NlCard className="nl-standings-empty-card">
          <p className="nl-standings-empty-text">Für diese Saison liegen noch keine Tabellendaten vor.</p>
        </NlCard>
      ) : effectiveMode === "board" ? (
        <>
          {renderPodium()}
          {renderTopPlayersStrip()}
          {renderBoardSortBar()}
          <ol className="nl-standings-board" aria-label="Liga-Board">
            {displayBoardRows.map((row, index) => renderBoardRow(row, index))}
          </ol>
        </>
      ) : effectiveMode === "vereine" ? (
        renderVereineMode()
      ) : effectiveMode === "spieltage" ? (
        renderSpieltageMode()
      ) : (
        renderDatenMode()
      )}

      <NlRankingDrawer
        open={rankingDrawerMetric != null}
        onClose={closeRankingDrawer}
        metricLabel={rankingDrawerMetric === "mw" ? "MW" : "Punkte"}
        metricKey={rankingDrawerMetric ?? undefined}
        subtitle={`Saisonstand — ${selectedSeasonLabel}`}
        rows={rankingDrawerRows}
        highlightId={rankingDrawerHighlightId}
        onSelectRow={(row) => onOpenTeam(row.id)}
      />
    </div>
  );
}

