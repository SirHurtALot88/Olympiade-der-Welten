/**
 * TUTORIAL: WELCHER SCHRITT IST JETZT DRAN? Reine Funktionen ohne React und ohne DOM, damit Oberflaeche und Tests dieselbe Rechnung benutzen.
 *
 * Die Tour LIEST nur (Ansicht, Ziel auf der Seite, Spielstand) und schreibt nichts in den Ablauf. Sie ersetzt den Taktgeber nicht: ein Kapitel
 * wird faellig, sobald seine Seite offen ist. Ein Schritt ist geeignet, wenn sein Ziel da ist, er zur Ansicht passt, sein Bereich nicht an die
 * KI abgegeben ist und die Pflicht nicht laut Spielstand schon erledigt ist. Ein Ziel, das fehlt, wird nie angezeigt (kein leerer Rahmen).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import {
  getTeamMatchdayLineupDraft,
  isTeamMatchdayLineupOperationallyReady,
  isTeamMatchdayLineupSubmitted,
} from "@/lib/foundation/matchday-lineup-readiness";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import {
  KAPITEL,
  SEITEN_TOUREN,
  schritteDerSeitenTour,
  type ErledigtPruefung,
  type Kapitel,
  type SeitenTour,
  type TourSchritt,
} from "@/lib/tutorial/touren";

/** Alte Ansichts-Namen, die dieselbe Seite zeigen wie ihr V2-Gegenstueck (neue Spiele oeffnen `view=home`, nicht `homeV2`). */
const ANSICHT_ALIAS: Record<string, string> = { home: "homeV2", season: "seasonV2", market: "marketV2" };
export function ansichtKanonisch(view: string): string {
  return ANSICHT_ALIAS[view] ?? view;
}

export type TutorialUmfeld = {
  activeView: string;
  /** Steht das Ziel (Auswahl) sichtbar auf der Seite? */
  zielDa: (auswahl: string) => boolean;
  gameState: GameState;
  teamId: string | null;
};

/** Pflicht laut Spielstand erledigt? Dieselben Helfer wie der Taktgeber, keine eigene Rechnung. */
export function istErledigtLautSpielstand(pruefung: ErledigtPruefung | undefined, gameState: GameState, teamId: string | null): boolean {
  if (!pruefung || !teamId) return false;
  switch (pruefung) {
    case "budget":
      return lesBudgetVereinbarung(gameState, teamId) != null;
    case "einsatz-bereit":
      return isTeamMatchdayLineupOperationallyReady(gameState, teamId);
    case "einsatz-abgegeben":
      return isTeamMatchdayLineupSubmitted(getTeamMatchdayLineupDraft(gameState, teamId));
    case "sponsor":
      return getTeamSponsorContract(gameState, teamId) != null;
  }
}

export function istSchrittDelegiert(schritt: TourSchritt, gameState: GameState, teamId: string | null): boolean {
  if (!schritt.bereich || !teamId) return false;
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return isBereichDelegiert(settings, schritt.bereich);
}

/** Dauerhaft nicht zu zeigen (KI-Bereich oder Pflicht schon erledigt): zaehlt fuer den Kapitelabschluss als „durch“. */
export function istSchrittEntfallen(schritt: TourSchritt, u: Pick<TutorialUmfeld, "gameState" | "teamId">): boolean {
  return (
    ohneKalenderSchritt(schritt, u.gameState) || istSchrittDelegiert(schritt, u.gameState, u.teamId) || istErledigtLautSpielstand(schritt.erledigt, u.gameState, u.teamId)
  );
}

/** Kalender-Schritte gibt es in Spielen ohne Saisonkalender nicht. */
export function ohneKalenderSchritt(schritt: TourSchritt, gameState: GameState): boolean {
  return schritt.nurKalender === true && !kalenderFuer(gameState);
}

export function istSchrittGeeignet(schritt: TourSchritt, u: TutorialUmfeld): boolean {
  if (schritt.ansichten && !schritt.ansichten.includes(ansichtKanonisch(u.activeView))) return false;
  if (istSchrittEntfallen(schritt, u)) return false;
  return u.zielDa(schritt.ziel);
}

export function naechsterGeeigneterSchritt(schritte: readonly TourSchritt[], gezeigt: ReadonlySet<string>, u: TutorialUmfeld): TourSchritt | null {
  return schritte.find((s) => !gezeigt.has(s.id) && istSchrittGeeignet(s, u)) ?? null;
}

/** Ist jeder Schritt des Kapitels gezeigt oder entfallen? Dann ist das Kapitel durch. */
export function istKapitelDurch(kapitel: Kapitel, gezeigt: ReadonlySet<string>, u: Pick<TutorialUmfeld, "gameState" | "teamId">): boolean {
  return kapitel.schritte.every((s) => gezeigt.has(s.id) || istSchrittEntfallen(s, u));
}

/**
 * Hat der Manager ein begonnenes Kapitel liegen lassen? Nur dann, wenn alle offenen Schritte zur verlassenen Seite gehoeren.
 * Schritte einer anderen Seite warten auf ihren Besuch, auch wenn deren Ziele beim Seitenwechsel noch nicht stehen.
 */
export function istKapitelVerlassen(
  kapitel: Kapitel,
  gezeigt: ReadonlySet<string>,
  startAnsicht: string,
  u: TutorialUmfeld,
): boolean {
  const start = ansichtKanonisch(startAnsicht);
  const jetzt = ansichtKanonisch(u.activeView);
  if (start === jetzt) return false;
  if (!kapitel.schritte.some((s) => gezeigt.has(s.id))) return false;
  return kapitel.schritte
    .filter((s) => !gezeigt.has(s.id) && !istSchrittEntfallen(s, u))
    .every((s) => (s.ansichten ? s.ansichten.includes(start) && !s.ansichten.includes(jetzt) : !u.zielDa(s.ziel)));
}

export type ErsteSaisonWahl = { kapitel: Kapitel; schritt: TourSchritt };

/** Das Kapitel, das jetzt dran ist: das erste offene mit einem geeigneten Schritt. Das „?“-Kapitel kommt erst, wenn alle anderen durch sind. */
export function waehleErsteSaisonSchritt(kapitelFertig: ReadonlySet<string>, gezeigt: ReadonlySet<string>, u: TutorialUmfeld): ErsteSaisonWahl | null {
  const offen = KAPITEL.filter((k) => !kapitelFertig.has(k.id));
  const normale = offen.filter((k) => !k.zuletzt);
  for (const kapitel of normale) {
    const schritt = naechsterGeeigneterSchritt(kapitel.schritte, gezeigt, u);
    if (schritt) return { kapitel, schritt };
  }
  const alleAnderenDurch = KAPITEL.filter((k) => !k.zuletzt).every((k) => kapitelFertig.has(k.id));
  if (alleAnderenDurch) {
    for (const kapitel of offen.filter((k) => k.zuletzt)) {
      const schritt = naechsterGeeigneterSchritt(kapitel.schritte, gezeigt, u);
      if (schritt) return { kapitel, schritt };
    }
  }
  return null;
}

/** Fuer den Bereich dieses Managers: wie viele Schritte hat die Erste-Saison-Tour (delegierte Bereiche fallen weg)? */
export function zaehleErsteSaisonSchritte(gameState: GameState, teamId: string | null): { schritte: number; kapitel: number } {
  let schritte = 0;
  let kapitel = 0;
  for (const k of KAPITEL.filter((x) => !x.zuletzt)) {
    const n = k.schritte.filter((s) => !ohneKalenderSchritt(s, gameState) && !istSchrittDelegiert(s, gameState, teamId)).length;
    if (n > 0) kapitel += 1;
    schritte += n;
  }
  return { schritte, kapitel };
}

/** Die Seiten-Tour dieser Ansicht (die erste, deren Anker auf der Seite steht). */
export function findeSeitenTour(u: Pick<TutorialUmfeld, "activeView" | "zielDa">): SeitenTour | null {
  const treffer = SEITEN_TOUREN.filter((tour) => (tour.ansichten.length === 0 || tour.ansichten.includes(ansichtKanonisch(u.activeView))) && u.zielDa(tour.anker));
  // Der engere Anker gewinnt (Office vor Uebersicht, Budget-Gespraech vor Startseite): die Liste steht vom Speziellen zum Allgemeinen.
  return treffer.length > 0 ? treffer[treffer.length - 1]! : null;
}

/** Hat die Erste-Saison-Tour diese Seite schon vollstaendig gezeigt? (Alle Schritte stammen aus durchgemachten Kapiteln.) */
export function istSeitenTourDurchKapitelAbgedeckt(tour: SeitenTour, kapitelFertig: ReadonlySet<string>): boolean {
  const schritte = schritteDerSeitenTour(tour);
  if (schritte.length === 0) return false;
  return schritte.every((s) => {
    const kapitel = KAPITEL.find((k) => k.schritte.some((x) => x.id === s.id));
    return kapitel != null && kapitelFertig.has(kapitel.id);
  });
}

/** Die Seiten-Touren, deren Seiten es in diesem Spielstand gibt (mit oder ohne Saisonkalender). */
export function seitenTourenFuer(gameState: GameState): readonly SeitenTour[] {
  const hat = kalenderFuer(gameState) != null;
  return SEITEN_TOUREN.filter((tour) => tour.kalender == null || (tour.kalender === "nur") === hat);
}

/** Zahl der Seiten-Touren, die dieser Manager noch nicht gesehen hat (Marke am „?“). */
export function zaehleUngeseheneTouren(gesehen: readonly string[], kapitelFertig: ReadonlySet<string>, gameState: GameState): number {
  return seitenTourenFuer(gameState).filter((t) => !gesehen.includes(t.id) && !istSeitenTourDurchKapitelAbgedeckt(t, kapitelFertig)).length;
}
