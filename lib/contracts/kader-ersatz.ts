/**
 * KI ERSETZT ABGÄNGE RECHTZEITIG (Stempel `kaderErsatz`, Chris 29.12., Doku `docs/regeln/kader-ersatz.md`).
 * Vier kleine Urteile, je an genau einer Stelle gerufen: früh absichern, Alte verkaufen statt verlängern, lieber verkaufen als auslaufen lassen, und der
 * Vorstand als Notbremse (Sparkurs nach einem Wertsturz). Die Rechnung „wer kann gehen“ ist `kaderAusblick`. Rein und nur lesend bis auf das Wertbuch.
 */
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { eigeneKasse } from "@/lib/contracts/gehaltsmasse";
import { altersStufe, KADER_AUSBLICK } from "@/lib/contracts/kader-ausblick";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";

export const KADER_ERSATZ_ZAHLEN = {
  /** Bis zu diesem Kaderrang sichert der Klub den Vertrag früh, wenn er in der nächsten Saison ausläuft. `@stellschraube` */
  absichernBisRang: 9,
  /** Bis zu diesem Kaderrang gilt ein Alter als „Star“, den der Klub bei sicherem Ersatzgeld verkauft statt verlängert. `@stellschraube` */
  alterStarBisRang: 6,
  /** Höchstens so viele Angebote „verkaufen statt verlängern“ und Vermittler-Verkäufe je Klub und Saison, damit der Markt nicht geflutet wird. `@stellschraube` */
  verkaeufeJeKlub: 2,
  /** Wertsturz, ab dem der Vorstand bremst (Kader plus Kasse minus Schulden, gegenüber der Vorsaison). `@stellschraube` */
  notbremseSturz: 0.2,
  /** Kader, unter den ein Notverkauf nur mit bezahlbarem Vertragslosen führt. `@stellschraube` */
  notverkaufKader: 12,
  /** Mindestpreis eines Notverkaufs, Anteil am Verkaufswert (`vermittlerVerkaufswert`). `@stellschraube` */
  notverkaufMindestpreis: 0.75,
  /** Gehaltsbudget im Sparkurs. `@stellschraube` */
  sparkursGehalt: 0.9,
} as const;

const istKiTeam = (gameState: GameState, teamId: string) => {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  return !!team && (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
};

const marktwert = (gameState: GameState, playerId: string) => marktwertFuer(gameState, gameState.players.find((p) => p.id === playerId));

/**
 * Reicht die eigene Kasse (ohne geliehenes Geld) plus ein Erlös für einen Ersatz dieses Spielers? `eingeplant` sind andere Abgänge, deren Ersatz schon
 * aus demselben Geld bezahlt werden muss.
 */
export function ersatzGeldSicher(gameState: GameState, teamId: string, playerId: string, erloes = 0, eingeplant: readonly string[] = []): boolean {
  const bedarf = [playerId, ...eingeplant].reduce((summe, id) => summe + marktwert(gameState, id) * KADER_AUSBLICK.ERSATZ_ANTEIL, 0);
  return eigeneKasse(gameState, teamId) + erloes >= bedarf;
}

const stufe = (gameState: GameState, playerId: string) => altersStufe(alterVonSpieler(gameState, playerId), volkWerteFuer(gameState, playerId).start);

/** KI-Klub mit offenen Schulden oder ohne eigene Kasse: er verkauft auslaufende Nicht-Verlängerte auch ohne gesichertes Ersatzgeld. */
export function inVerkaufsNot(gameState: GameState, teamId: string): boolean {
  if (!kaderErsatzAktivFuer(gameState) || !istKiTeam(gameState, teamId)) return false;
  const schulden = (gameState.seasonState.loans ?? []).some((l) => l.borrowerTeamId === teamId && (l.status === "active" || l.status === "defaulted") && l.principalOutstanding > 0);
  return schulden || eigeneKasse(gameState, teamId) <= 0;
}

/**
 * Darf der Vermittler diesen KI-Spieler auch ins Ausland anbieten (sonst nur Menschen)? Nur verschuldete Klubs (offene Kredite oder Kasse darunter), nur
 * letztes Vertragsjahr und nur nach gescheiterter Verlängerung (Merker der Saisonmitte); einen der besten sechs nie, wenn der Klub ihn bloß abgeben will.
 * Unsere Ligen kommen immer zuerst dran, das Ausland ist die Reserve (`bieterMitGrenzen`).
 */
export function kiNotAusland(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!inVerkaufsNot(gameState, teamId)) return false;
  const verschuldet = eigeneKasse(gameState, teamId) < 0 || (gameState.seasonState.loans ?? []).some((l) => l.borrowerTeamId === teamId && (l.status === "active" || l.status === "defaulted") && l.principalOutstanding > 0);
  if (!verschuldet || gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)?.contractLength !== 1) return false;
  const merker = abgabeMerker(gameState).find((e) => e.teamId === teamId && e.playerId === playerId);
  if (!merker || merker.grund === "ergaenzung" || merker.grund === "kader_ersatz") return false;
  return !(merker.grund === "klub_plan" && merker.rang <= KADER_ERSATZ_ZAHLEN.alterStarBisRang);
}

/** Soll der KI-Klub ihn lieber anbieten als verlängern? Alter Star mit sicherem Ersatzgeld, oder im Sparkurs jeder Ältere außerhalb des Kerns. */
export function verkaufStattVerlaengern(gameState: GameState, teamId: string, playerId: string, rang: number): boolean {
  if (!kaderErsatzAktivFuer(gameState) || !istKiTeam(gameState, teamId)) return false;
  const andere = abgabeMerker(gameState).filter((e) => e.teamId === teamId && e.playerId !== playerId);
  if (andere.filter((e) => e.grund === "kader_ersatz").length >= KADER_ERSATZ_ZAHLEN.verkaeufeJeKlub) return false;
  const alter = stufe(gameState, playerId);
  if (rang <= KADER_ERSATZ_ZAHLEN.alterStarBisRang) {
    const eingeplant = andere.filter((e) => e.rang <= KADER_AUSBLICK.ERSATZ_BIS_RANG).map((e) => e.playerId);
    return alter === "hoch" && ersatzGeldSicher(gameState, teamId, playerId, 0, eingeplant);
  }
  return kaderSparkurs(gameState, teamId) && alter !== "niedrig";
}

// ---------------------------------------------------------------- Vorstand als Notbremse

/** Kader plus Kasse minus offene Schulden. */
export function klubWert(gameState: GameState, teamId: string): number {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + marktwertFuer(gameState, spieler.get(r.playerId)), 0);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const schulden = (gameState.seasonState.loans ?? [])
    .filter((l) => l.borrowerTeamId === teamId && (l.status === "active" || l.status === "defaulted"))
    .reduce((s, l) => s + l.principalOutstanding, 0);
  return Math.round((kader + kasse - schulden) * 100) / 100;
}

/**
 * Einmal je Saison (erster Lauf der Saison): Wert jedes KI-Klubs festhalten und mit der Vorsaison vergleichen. Idempotent; ohne Regel oder wenn die
 * Saison schon steht, dieselbe Referenz.
 */
export function fuehreKaderWertBuch<T extends GameState>(gameState: T): T {
  if (!gameState?.seasonState || !kaderErsatzAktivFuer(gameState)) return gameState;
  const bisher = gameState.seasonState.kaderWertBuch;
  if (bisher?.seasonId === gameState.season.id) return gameState;
  const werte: Record<string, number> = {};
  const sparkurs: string[] = [];
  for (const team of gameState.teams) {
    if (!istKiTeam(gameState, team.teamId)) continue;
    const wert = klubWert(gameState, team.teamId);
    werte[team.teamId] = wert;
    const vorher = bisher?.werte[team.teamId];
    if (vorher != null && vorher > 0 && wert < vorher * (1 - KADER_ERSATZ_ZAHLEN.notbremseSturz)) sparkurs.push(team.teamId);
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderWertBuch: { seasonId: gameState.season.id, werte, sparkurs } } };
}

/** Sparkurs und Umbau in dieser Saison? Nur KI-Klubs; Menschen haben nur den Hinweis (Kader-Ausblick). */
export function kaderSparkurs(gameState: GameState, teamId: string): boolean {
  const buch = gameState.seasonState?.kaderWertBuch;
  return !!buch && buch.seasonId === gameState.season.id && buch.sparkurs.includes(teamId) && kaderErsatzAktivFuer(gameState);
}
