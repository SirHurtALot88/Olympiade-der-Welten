"use client";

import type { LeagueMovementPlayoffRecord, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import type { PlayoffArenaZugang } from "@/app/foundation/season-v2/SaisonstandPlayoff";
import type { CSSProperties } from "react";

import type { FormkartenStrafe } from "@/lib/season/form-card-penalty-service";
import SeasonStandingsNewLook from "@/app/foundation/season-v2/SeasonStandingsNewLook";
import SeasonStandingsModern from "@/app/foundation/season-v2/SeasonStandingsModern";
import { setzeSaisonstandLook, useSaisonstandLook } from "@/lib/season/saisonstand-look";
import type { SaisonVerlauf } from "@/lib/season/saisonstand-modern-logik";
import type { MatchwinnerEintrag } from "@/lib/season/saisonstand-matchwinner";
import type { GuvApronProjectionInput } from "@/lib/finance/guv-breakdown";
import type { SeasonStandingsTopPlayersByTeam } from "@/lib/foundation/season-standings-top-players";
import type { SeasonFormCardBonusByTeamId } from "@/lib/foundation/season-form-card-bonus";
import type { SeasonDisciplineAreaId, SeasonDisciplineKey } from "@/lib/season/season-discipline-area-groups";
import type { LeagueTier } from "@/lib/season/league-split";
import type { TitleRaceResult } from "@/lib/season/title-race";
import type { SaisonBilanz } from "@/lib/standings/standings-bilanz";
import type { SpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";

/**
 * Task #159 Punkt 2 ("Spieltage"-Modus): Daten für den Host (`use-foundation-shell-router-
 * body-scope.tsx`). `verfuegbar: false` (Manager-Save oder kein Fixture-Plan) heißt: der Modus
 * wird gar nicht erst angeboten.
 *
 * PERFORMANCE-AUFLAGE (Opus-Review zu PR #1276, 17.10.): `matchdayOptions`/`defaultMatchdayId`
 * kommen aus einem BILLIGEN Index (ein Durchlauf über `disciplineResults`, kein Builder-Aufruf).
 * Die TEURE volle Paarungs-Übersicht (`buildSpieltagsUebersicht`, u. a. die Rückspiel-Suche über
 * den ganzen Spielplan) wird NICHT für alle Spieltage vorgebaut — `getUebersicht` ist eine LAZY
 * Funktion, die sie erst auf Abruf für GENAU EINEN Spieltag baut. Davor baute der Host sie für
 * ALLE 20 Spieltage bei JEDER `gameState`-Änderung, auch wenn der Saisonstand gar nicht offen
 * war (Speichern, Polling-Reload, Koop-Benachrichtigung — bis zu 1280 Ergebniszeilen umsonst).
 */
export type SeasonV2SpieltageBundle = {
  verfuegbar: boolean;
  matchdayOptions: Array<{ id: string; index: number; label: string; gespielt: boolean }>;
  defaultMatchdayId: string | null;
  /** Saisonpause (Belastungsregel v2): liegt nach diesem Spieltag; `gebucht`, sobald die Erholung gebucht ist. */
  pause?: { nachSpieltag: number; gebucht: boolean } | null;
  getUebersicht: (matchdayId: string) => SpieltagsUebersicht | null;
};

type SeasonV2DisciplineKey = SeasonDisciplineKey | "bonuspunkte";

type SeasonV2Option = {
  seasonId: string;
  seasonName: string;
  status: string;
  archivedAt: string | null;
};

type SeasonV2TeamSummary = {
  teamId: string;
  teamName: string;
  teamCode: string;
  rank: number | null;
  points: number | null;
  pps: number | null;
  cash: number | null;
  salaryTotal: number | null;
  guv: number | null;
  sponsorTotal: number | null;
  marketValueTotal: number | null;
};

import type {
  SaisonstandGebaeudeZeile,
  SaisonstandHoverSpieler,
} from "@/lib/foundation/saisonstand-team-hover";

export type SeasonV2StandingsRow = {
  teamId: string;
  teamName: string;
  teamCode: string;
  gmName: string | null;
  gmTitle: string | null;
  gmArchetype: string | null;
  logoUrl: string | null;
  logoInitials: string;
  rank: number | null;
  rankDiff: number | null;
  /**
   * Task #159 (Saisonstand-UI, 2×16): Liga-Zugehörigkeit dieses Teams, `null` im
   * Legacy-32er-Modus oder solange `seasonState.leagueByTeamId` fehlt (siehe
   * `isLeagueSplitActive`/`getLeagueOf` in `lib/season/league-split.ts`). `rank` bleibt dabei der
   * LIGA-LOKALE Rang 1..16 (seit PR #1271, `saisonstand-punkte-nachbuchung.ts` bzw.
   * `standings-preview-engine.ts`), nicht mehr 1..32 — dieses Feld sagt der Tabelle nur noch,
   * WELCHE der beiden Tabellen eine Zeile zeigen soll.
   */
  leagueTier?: LeagueTier | null;
  /**
   * Wave D · D4 Rang-Movement: Δ Gesamtrang gegenüber dem letzten Spieltag
   * (Feld-Rennen-Ledger, `rankDeltaVsPrev`). >0 = Plätze gutgemacht (▲),
   * <0 = abgerutscht (▼), `null` am ersten Spieltag. Additiv/optional — der
   * bestehende Render liest dieses Feld nur im "Neuer Look"-Board.
   */
  fieldRaceRankDelta?: number | null;
  points: number | null;
  /**
   * Task #159: PUNKTEVERHAELTNIS (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md) —
   * Saisonsumme der ±D-Werte aller gebuchten Battle-Duelle, Tiebreaker nach `points`. `null`
   * außerhalb von Battle-Saves (Manager Mode, jeder Save vor PR #1266) — die Spalte "Verh."
   * erscheint dann in der Daten-Tabelle gar nicht erst.
   */
  verhaeltnis?: number | null;
  /**
   * SEITENSTAND DER SAISON (19.12.): Summe der eigenen und der gegnerischen Ergebnisse aller gebuchten Disziplinen
   * („11:10“), `erzielt - kassiert = verhaeltnis`. `null`, wenn ein Spieltag ohne gespeicherte Seitenstaende dabei ist.
   */
  erzielt?: number | null;
  kassiert?: number | null;
  pps: number | null;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  cash: number | null;
  /** Kasse nach Nebel-Stufe (Slice `baueFinanzVergleich`): die neue Tabelle zeigt und sortiert nur diese, nie `cash`. */
  kasse?: import("@/lib/finance/finanz-vergleich").GeldSicht | null;
  salaryTotal: number | null;
  /** Posten der EINEN GuV — vollständig, auch die mit 0. Speist den GuV-Hover. */
  guvPosten?: import("@/lib/finance/season-end-guv").SeasonGuvPosten[] | null;
  tvGeldCash?: number | null;
  /** Gebäude-Unterhalt p.a. (Summe der Season-Upkeeps gebauter Anlagen). */
  buildingCost: number | null;
  /**
   * Verletzungen dieser Saison — GEMELDET VON CHRIS (Ticket #34): „im Saisonstand eine Spalte
   * einfügen mit der Anzahl an Verletzungen!"
   *
   * Gezaehlt von `countTeamSeasonInjuries`, also derselben Stelle, aus der auch die Teamhistorie
   * liest. Die Funktion fuehrt zwei Quellen zusammen (`seasonState.injuryEvents` und
   * `player.injuryHistory`) und entdoppelt ueber `eventId` — beide fuer sich waeren unvollstaendig,
   * beide zusammen ohne Entdopplung zu hoch.
   */
  injuries?: number | null;
  guv: number | null;
  sponsorTotal: number | null;
  /** Transferbilanz der Saison = Verkäufe − Käufe (S1 nur Käufe → großes Minus). */
  transferNet: number | null;
  /**
   * Apron beim AKTUELLEN Rang hochgerechnet — Grundlage der Apron-Zeile im GuV-Hover.
   * Bewusst je Zeile durchgereicht statt im Render berechnet: Topf und Ausschüttung hängen an
   * ALLEN 32 Teams, das lässt sich nicht pro Zeile nachziehen (siehe `apron-projection.ts`).
   */
  apronProjection?: GuvApronProjectionInput | null;
  marketValueTotal: number | null;
  /**
   * Der kompakte Kader dieses Teams — Grundlage der drei Hovers auf Teamname, MW und Gehalt.
   * Gewünscht von Chris am 23.08.: „dass ich dann die Spieler dahinter sehe […] immer absteigend
   * sortiert". Bewusst je Zeile durchgereicht statt in der Ansicht aus dem `gameState` gezogen: die
   * Tabelle bekommt „das fertige Ergebnis, kein gameState" (siehe Kopfkommentar des New-Look-Renders),
   * und der Aufbau kostet EINMAL beim Zeilenbau statt bei jeder Mausbewegung.
   */
  hoverKader?: SaisonstandHoverSpieler[] | null;
  /**
   * Die TEILE der vier Zahlenspalten — Grundlage der Hovers auf Sponsoren, Transfers und Gebäude
   * (Chris, 23.08.: „1-4 auf jeden fall direkt umsetzen"). Sie liegen im Saisonstand-Datensatz
   * längst getrennt vor; gezeigt wurde bisher nur die jeweilige Summe.
   */
  sponsorBasis?: number | null;
  sponsorRank?: number | null;
  sponsorSeason?: number | null;
  transferBuyCount?: number | null;
  transferSellCount?: number | null;
  transferBuyTotal?: number | null;
  transferSellTotal?: number | null;
  /** Gebaute Anlagen mit Stufe und Saison-Unterhalt. */
  buildingUpkeep?: SaisonstandGebaeudeZeile[] | null;
  disciplineValues: Record<SeasonV2DisciplineKey, number | null>;
  rosterCount: number;
  avgContractLength: number | null;
  isSelected: boolean;
  /**
   * Chris, wörtlich (Spieltage-Screenshot): „Bitte hier das eigene team hervorheben und das von
   * franky bzw alle menschlich gesteuerten". `isSelected` markiert bereits das eigene Team (per
   * Scope-`teamId`) — dieses Feld markiert zusätzlich ein Team, das Franky manuell steuert
   * (`isFrankyOwnedTeamSettings`, `lib/foundation/team-control-settings.ts`), damit die
   * Spieltage-Paarungszeilen beide Fälle getrennt hervorheben können. Optional/additiv: fehlt der
   * Host das Feld (ältere Version), bleibt die Zeile ohne Franky-Hervorhebung, aber unverändert
   * lauffähig.
   */
  isFrankyTeam?: boolean;
  /**
   * Saisonübergreifende Snapshot-Historie (Rang/Punkte pro archivierter
   * Saison) — optional durchgereicht für den "Neuer Look"-Saisonstand.
   * Der bestehende Render liest dieses Feld nicht.
   */
  historicalPointsBySeason?: Array<{
    seasonId: string;
    seasonName: string;
    points: number | null;
    rank: number | null;
    /** Liga in dieser Saison (`liga<N>`), `null` ohne Liga-Trennung — s. `team-management-overview`. */
    leagueTier?: string | null;
  }>;
};

type SeasonV2TopPlayerRow = {
  playerId: string;
  name: string;
  teamId: string | null;
  teamCode: string | null;
  teamName: string | null;
  className: string | null;
  portraitUrl: string | null;
  portraitInitials: string;
  rank: number;
  pps: number | null;
  ovr: number | null;
  /** Ligaweiter OVR-Rang — Grundlage des Star-Tier-Rahmens (siehe `player-star-tier.ts`), NICHT `rank` (der PPs-Rang dieser Liste). */
  ovrRank: number | null;
  mvs: number | null;
  ppPow: number | null;
  ppSpe: number | null;
  ppMen: number | null;
  ppSoc: number | null;
};

type SeasonV2ArchiveRow = {
  seasonId: string;
  seasonName: string;
  archivedAt: string | null;
  teamCount: number;
  playerCount: number;
};

type SeasonV2DisciplineLeader = {
  disciplineId: string;
  disciplineName: string;
  playerId: string;
  playerName: string;
  /** Team des Besten; die Ansicht filtert damit nach Liga. */
  teamId?: string | null;
  teamCode: string | null;
  appearances: number;
  totalContribution: number | null;
};

type SeasonV2GmHistoryRow = {
  seasonId: string;
  seasonName: string;
  gmId: string;
  gmName: string;
  gmTitle: string;
  source: string;
  boardConfidenceValue: number | null;
  boardPressure: number | null;
  previousGmId?: string | null;
  dismissalReason?: string | null;
};

type SeasonV2GmRow = {
  teamId: string;
  teamName: string;
  teamCode: string;
  logoUrl: string | null;
  logoInitials: string;
  gmId: string | null;
  gmName: string | null;
  gmTitle: string | null;
  gmArchetype: string | null;
  description: string | null;
  marketDoctrine: string | null;
  lineupDoctrine: string | null;
  facilityPriorities: string[];
  preferredTraits: string[];
  influencePct: number | null;
  source: string | null;
  assignedSeasonId: string | null;
  boardConfidenceValue: number | null;
  boardPressure: number | null;
  previousGmId?: string | null;
  dismissalReason?: string | null;
  history: SeasonV2GmHistoryRow[];
};

export type SeasonStandingsV2ClientProps = {
  selectedSeasonId: string;
  selectedSeasonLabel: string;
  sourceLabel: string;
  sourceBadgeLabel: string;
  isArchived: boolean;
  /**
   * Die Saison des Spielstands ist durch — alle Spieltage gewertet. Getrennt von `isArchived`,
   * weil das zwei verschiedene Aussagen sind: „eine alte Saison wird betrachtet" gegen „die
   * aktuelle Saison ist zu Ende". Vorher gab es nur `isArchived`, und der zweite Fall fiel
   * deshalb in den Zweig „Saison läuft" (Befund B5).
   */
  isSeasonEnded?: boolean;
  /** Regel `aufstiegPlayoff` = "neu": der Saisonstand markiert die Playoff-Plätze (2 fest, 2 Playoff je Liga). */
  aufstiegPlayoff?: boolean;
  /** Die gespielten Playoff-Duelle der gezeigten Saison (`playoffErgebnisFuer`); `null`/fehlt = noch keine. */
  playoffDuelle?: LeagueMovementPlayoffRecord[] | null;
  /** Die Playoff-Duelle der laufenden Saison mit ihren Arena-Spielen. */
  playoffSerie?: PlayoffArenaDuell[] | null;
  /** Zugang zum Rechnen und Zeigen der Playoff-Spiele. */
  playoffArena?: PlayoffArenaZugang | null;
  /** Volle Disziplinnamen zu den Duellen (Katalog-ID zu Name). */
  playoffDisziplinNamen?: Record<string, string>;
  seasonOptions: SeasonV2Option[];
  selectedTeamSummary: SeasonV2TeamSummary | null;
  leaderTeam: SeasonV2StandingsRow | null;
  momentumTeam: SeasonV2StandingsRow | null;
  pressureTeam: SeasonV2StandingsRow | null;
  topPlayer: SeasonV2TopPlayerRow | null;
  standingsRows: SeasonV2StandingsRow[];
  topPlayers: SeasonV2TopPlayerRow[];
  playerRows: SeasonV2TopPlayerRow[];
  gmRows: SeasonV2GmRow[];
  archiveRows: SeasonV2ArchiveRow[];
  disciplineLeaders: SeasonV2DisciplineLeader[];
  /** Team-IDs der Rivalen des aktiven Teams (additive Hervorhebung, optional/graceful). */
  rivalTeamIds?: ReadonlySet<string>;
  /**
   * Meisterschaftskampf am letzten Spieltag (`lib/season/title-race.ts`), fertig gerechnet
   * vom Host — diese Komponente bekommt nur das Ergebnis, kein `gameState`. `null`/`undefined`
   * heißt: kein Zeitfenster (nicht der letzte Spieltag, der ist schon durchgespielt, oder es
   * wird eine archivierte Saison betrachtet) — dann zeigt die UI nichts an.
   */
  titleRace?: TitleRaceResult | null;
  /**
   * Top-3-Spieler je Team und Spalte (POW/SPE/MEN/SOC + 20 Disziplinen) fürs
   * Hover-Panel im Saisonstand — im Host EINMAL memoisiert. Optional/`null`
   * (z. B. Archiv-Saison: Live-Werte wären dort gelogen) → kein Hover-Panel.
   */
  teamTopPlayersByColumn?: SeasonStandingsTopPlayersByTeam | null;
  /**
   * Summe der gespielten Formkarten-Nennwerte je Team (+8 zählt 8, −4 zählt −4) —
   * speist die Saisonstand-Spalte „Formkarten". Optional/`null`, wenn für die
   * gewählte Saison keine Aufstellungen mehr vorliegen (dann zeigt die Spalte „—").
   */
  teamFormCardBonusByTeamId?: SeasonFormCardBonusByTeamId | null;
  /** Gebuchter Formkarten-Abzug je Team; leer, solange die Saison nicht bestraft ist. */
  teamFormCardStrafeByTeamId?: ReadonlyMap<string, FormkartenStrafe> | null;
  /**
   * Saisonstand-Auftrag Chris (19.10.) Punkt 5: Punkteverhältnis je Achse (POW/SPE/MEN/SOC),
   * Saisonsumme der ±D-Werte NUR der Disziplinen dieser Achse (`summiereSaisonVerhaeltnisProBereich`,
   * dieselbe Rohgröße wie `SeasonV2StandingsRow.verhaeltnis`, nur je Bereich statt nur je Team
   * summiert). Optional/`null` außerhalb von Battle-Saves bzw. in einer Archiv-Saison — die
   * Klammer-Zahl neben der Achsen-Punktzahl erscheint dann gar nicht erst.
   */
  areaVerhaeltnisByTeamId?: Map<string, Record<SeasonDisciplineAreaId, number | null>> | null;
  /**
   * Chris (02.11.): Sieg/Unentschieden/Niederlage je Team aus den gebuchten Duell-Zeilen
   * (`summiereSaisonBilanz`, 2/1/0 je Disziplin-Duell; Vierer-Pods getrennt nach Platz).
   * Optional/`null` im Manager Mode und in einer Archiv-Saison — dann gibt es keine Bilanz-Spalte.
   */
  teamBilanzByTeamId?: Map<string, SaisonBilanz> | null;
  /**
   * Saisonstand-Auftrag Chris (19.10.) Punkt 6: Stärke-Rang je Team UND DISZIPLIN ("Staffel-Rang",
   * reine Kaderstärke unabhängig vom bisherigen Saisonverlauf — `buildTeamDisciplineRankRowsFromGameState`,
   * dieselbe Rechnung wie die "Ranks"-Ansicht). `disciplineId -> Rang` statt eines einzelnen
   * Gesamtrangs (Review-Fund 19.10. Abend: Chris wollte ausdrücklich EINEN Rang je Disziplin des
   * Spieltags — „für Staffel UND eine Stärke für Wettessen", nicht einen über 20 Disziplinen
   * gemittelten Wert). Zeigt im Spieltage-Modus NEBEN dem aktuellen Tabellenrang, wer laut Kader in
   * GENAU DIESER Disziplin favorisiert ist. Optional/`null` — ohne diesen Prop bleibt der
   * Spieltage-Modus unverändert (nur Tabellenrang).
   */
  teamStrengthRankByTeamId?: Map<string, Record<string, number>> | null;
  /** Katalog-IDs der Disziplinen in der Reihenfolge des Saison-Spielplans (Teamkarte); ohne Angabe bleibt die Standardordnung. */
  spielplanDisziplinen?: string[] | null;
  /**
   * Die Werte hinter den Stärke-Rängen: Summe der besten sechs Disziplin-Eignungen des Kaders je
   * Team und Disziplin (`row.scorePack.disciplines` derselben Rechnung). Nur die moderne Ansicht
   * liest sie, für den Kaderstärke-Balken im Showdown (Anteil A/(A+B)).
   */
  teamStrengthValueByTeamId?: Map<string, Record<string, number>> | null;
  onChangeSeason: (seasonId: string) => void;
  onOpenTeam: (teamId: string) => void;
  onOpenPlayer: (playerId: string) => void;
  viewMode?: SeasonV2ViewMode;
  onViewModeChange?: (mode: SeasonV2ViewMode) => void;
  onOpenRanks?: (() => void) | null;
  onOpenPrize?: (() => void) | null;
  /** Sprung aus dem Saisonstand in die Bestenliste. */
  onOpenBestenliste?: () => void;
  /** Spielstand fuer die Auslandsligen (Welt-Auswahl, nur Anzeige): ohne ihn gibt es keine Auswahl. */
  weltQuelle?: import("@/lib/data/olyDataTypes").GameState | null;
  /** Für „Erwartet“: Spielstand-Schlüssel und Betrachter-Team wie im Spielplan, damit die Prognose dort und hier gleich ist. */
  saveId?: string | null;
  ownTeamId?: string | null;
  isLoading?: boolean;
  /** Task #159 Punkt 2: Daten für den 4. Modus "Spieltage". `null`/fehlend ⇒ Modus bleibt verborgen. */
  spieltage?: SeasonV2SpieltageBundle | null;
  /**
   * Spielplan/Ergebnisse-Auftrag (Chris, wörtlich: "wo man die ergebnisse sieht und die aktuelle
   * platzierung der teams vor dem match"): die Spieltag-ID, die GERADE läuft
   * (`gameState.matchdayState.matchdayId`) — derselbe Wert, mit dem der Spielplan-Reiter
   * (`FoundationDiszisNewLook`) seine "läuft"-Markierung setzt. Nur für die Beschriftung im
   * Spieltage-Modus (welcher Eintrag "läuft" statt nur "ausstehend" ist); `null`/fehlend ⇒ keine
   * Markierung, der Modus funktioniert unverändert.
   */
  currentMatchdayId?: string | null;
  /**
   * NUR die moderne Ansicht (18.11.): Zeitreihe je Team aus dem Feld-Rennen-Ledger (Tagespunkte,
   * kumulative Punkte je Spieltag) — Grundlage von Form-Kästchen und Saisonverlauf. `null`/fehlend
   * (Archiv-Saison, ältere Host-Version) ⇒ beides fehlt, der Rest der Seite bleibt unverändert.
   */
  verlauf?: SaisonVerlauf | null;
  /** NUR die moderne Ansicht: Bestenliste „Matchwinner" (`saisonstand-matchwinner.ts`), mit Portrait-URL. */
  matchwinner?: Array<MatchwinnerEintrag & { portraitUrl: string | null }> | null;
};

const seasonV2TeamTagColorMap: Record<string, { bg: string; border: string; text: string; glow: string }> = {
  "A-A": { bg: "rgba(125, 44, 48, 0.74)", border: "rgba(236, 92, 89, 0.82)", text: "#ffe0dc", glow: "rgba(236, 92, 89, 0.28)" },
  "B-B": { bg: "rgba(117, 65, 29, 0.76)", border: "rgba(245, 139, 57, 0.82)", text: "#ffe4ca", glow: "rgba(245, 139, 57, 0.25)" },
  "B-P": { bg: "rgba(44, 42, 62, 0.78)", border: "rgba(143, 130, 201, 0.8)", text: "#ebe7ff", glow: "rgba(143, 130, 201, 0.24)" },
  "C-C": { bg: "rgba(117, 90, 37, 0.76)", border: "rgba(247, 205, 91, 0.84)", text: "#fff1c8", glow: "rgba(247, 205, 91, 0.26)" },
  "C-S": { bg: "rgba(55, 78, 92, 0.76)", border: "rgba(159, 205, 225, 0.76)", text: "#e6f7ff", glow: "rgba(159, 205, 225, 0.22)" },
  "D-L": { bg: "rgba(63, 44, 79, 0.76)", border: "rgba(179, 116, 220, 0.8)", text: "#f1ddff", glow: "rgba(179, 116, 220, 0.24)" },
  "D-P": { bg: "rgba(111, 68, 89, 0.76)", border: "rgba(245, 154, 189, 0.78)", text: "#ffe1ee", glow: "rgba(245, 154, 189, 0.23)" },
  "G-G": { bg: "rgba(116, 86, 31, 0.78)", border: "rgba(250, 194, 70, 0.86)", text: "#fff0bd", glow: "rgba(250, 194, 70, 0.27)" },
  "H-R": { bg: "rgba(105, 34, 34, 0.78)", border: "rgba(241, 76, 68, 0.86)", text: "#ffe0dd", glow: "rgba(241, 76, 68, 0.27)" },
  "L-K": { bg: "rgba(51, 62, 78, 0.78)", border: "rgba(142, 169, 207, 0.76)", text: "#e8f0ff", glow: "rgba(142, 169, 207, 0.22)" },
  "L-R": { bg: "rgba(62, 55, 51, 0.78)", border: "rgba(185, 162, 139, 0.72)", text: "#f4e6d8", glow: "rgba(185, 162, 139, 0.2)" },
  "M-M": { bg: "rgba(101, 60, 35, 0.78)", border: "rgba(238, 145, 75, 0.84)", text: "#ffe5cf", glow: "rgba(238, 145, 75, 0.25)" },
  "M-S": { bg: "rgba(78, 40, 72, 0.78)", border: "rgba(210, 104, 183, 0.78)", text: "#ffdff7", glow: "rgba(210, 104, 183, 0.22)" },
  "N-N": { bg: "rgba(64, 54, 82, 0.78)", border: "rgba(176, 148, 227, 0.8)", text: "#eee5ff", glow: "rgba(176, 148, 227, 0.23)" },
  "N-W": { bg: "rgba(45, 84, 54, 0.78)", border: "rgba(121, 202, 131, 0.78)", text: "#def8df", glow: "rgba(121, 202, 131, 0.24)" },
  "P-C": { bg: "rgba(51, 75, 93, 0.78)", border: "rgba(101, 185, 225, 0.76)", text: "#dff5ff", glow: "rgba(101, 185, 225, 0.22)" },
  "P-S": { bg: "rgba(70, 52, 108, 0.78)", border: "rgba(169, 133, 255, 0.86)", text: "#eee5ff", glow: "rgba(169, 133, 255, 0.27)" },
  "R-C": { bg: "rgba(92, 45, 81, 0.78)", border: "rgba(231, 128, 203, 0.78)", text: "#ffe2f8", glow: "rgba(231, 128, 203, 0.24)" },
  "R-L": { bg: "rgba(40, 85, 61, 0.78)", border: "rgba(109, 215, 143, 0.82)", text: "#d9ffe5", glow: "rgba(109, 215, 143, 0.25)" },
  "R-R": { bg: "rgba(34, 87, 98, 0.78)", border: "rgba(83, 205, 225, 0.78)", text: "#d8fbff", glow: "rgba(83, 205, 225, 0.23)" },
  "S-C": { bg: "rgba(98, 46, 38, 0.78)", border: "rgba(236, 104, 83, 0.82)", text: "#ffe1dc", glow: "rgba(236, 104, 83, 0.25)" },
  "S-S": { bg: "rgba(75, 84, 96, 0.78)", border: "rgba(190, 205, 224, 0.78)", text: "#edf5ff", glow: "rgba(190, 205, 224, 0.22)" },
  "T-C": { bg: "rgba(62, 91, 74, 0.78)", border: "rgba(151, 217, 174, 0.76)", text: "#e2ffea", glow: "rgba(151, 217, 174, 0.22)" },
  "T-G": { bg: "rgba(70, 75, 80, 0.78)", border: "rgba(175, 185, 194, 0.76)", text: "#f0f4f8", glow: "rgba(175, 185, 194, 0.22)" },
  "T-T": { bg: "rgba(94, 61, 39, 0.78)", border: "rgba(226, 163, 90, 0.8)", text: "#ffe7ca", glow: "rgba(226, 163, 90, 0.23)" },
  "U-A": { bg: "rgba(44, 75, 91, 0.78)", border: "rgba(112, 185, 223, 0.76)", text: "#e2f6ff", glow: "rgba(112, 185, 223, 0.22)" },
  "V-D": { bg: "rgba(91, 45, 77, 0.78)", border: "rgba(229, 116, 193, 0.78)", text: "#ffe2f5", glow: "rgba(229, 116, 193, 0.22)" },
  "V-V": { bg: "rgba(76, 68, 100, 0.78)", border: "rgba(180, 160, 238, 0.78)", text: "#eee7ff", glow: "rgba(180, 160, 238, 0.23)" },
  "V-W": { bg: "rgba(75, 53, 90, 0.78)", border: "rgba(190, 137, 225, 0.78)", text: "#f5e1ff", glow: "rgba(190, 137, 225, 0.22)" },
  "W-L": { bg: "rgba(64, 73, 77, 0.78)", border: "rgba(165, 190, 198, 0.76)", text: "#e9f6f9", glow: "rgba(165, 190, 198, 0.2)" },
  "W-W": { bg: "rgba(42, 72, 111, 0.78)", border: "rgba(104, 168, 244, 0.84)", text: "#ddecff", glow: "rgba(104, 168, 244, 0.25)" },
  "Z-H": { bg: "rgba(50, 77, 116, 0.78)", border: "rgba(92, 164, 245, 0.84)", text: "#e0efff", glow: "rgba(92, 164, 245, 0.25)" },
};

function hashSeasonV2TeamColorSeed(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function getSeasonV2TeamTagStyle(teamCode: string | null | undefined): CSSProperties | undefined {
  const code = String(teamCode ?? "").trim().toUpperCase();
  if (!code) return undefined;
  const mapped = seasonV2TeamTagColorMap[code];
  if (mapped) {
    return {
      "--team-tag-bg": mapped.bg,
      "--team-tag-border": mapped.border,
      "--team-tag-text": mapped.text,
      "--team-tag-glow": mapped.glow,
    } as CSSProperties;
  }
  const hue = hashSeasonV2TeamColorSeed(code) % 360;
  return {
    "--team-tag-bg": `hsla(${hue}, 38%, 30%, 0.78)`,
    "--team-tag-border": `hsla(${hue}, 72%, 68%, 0.78)`,
    "--team-tag-text": `hsl(${hue}, 80%, 92%)`,
    "--team-tag-glow": `hsla(${hue}, 72%, 60%, 0.22)`,
  } as CSSProperties;
}

type SeasonV2ViewMode = "table" | "gms";

export default function SeasonStandingsV2Client(props: SeasonStandingsV2ClientProps) {
  const [look] = useSaisonstandLook();
  if (look === "klassisch") {
    return (
      <>
        <div className="saisonstand-look-schalter" data-testid="saisonstand-look-schalter">
          <button type="button" className="saisonstand-look-schalter__knopf" onClick={() => setzeSaisonstandLook("modern")}>
            Zur modernen Ansicht
          </button>
        </div>
        <SeasonStandingsNewLook {...props} />
      </>
    );
  }
  return <SeasonStandingsModern {...props} />;
}
