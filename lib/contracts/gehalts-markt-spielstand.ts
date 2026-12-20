/**
 * GEHALTSMARKT, Anbindung an den Spielstand (Scheibe 1, 20.12., Doku `docs/regeln/gehalts-markt.md`). Rechenkern: `gehalts-markt.ts`.
 *
 * Zwei Stellen, beide nur mit aktivem Stempel `gehaltsMarkt` (Oberschalter `OLY_VERHANDLUNG=neu`), sonst Faktor 1 und Spielstand unverändert:
 *  1. `marktForderungsFaktorFuer`: der Faktor, den die KI-Planer beim Kauf auf die Gehaltsforderung legen (`kaufForderungsFaktorFuer`): Wesen, Reiz des Klubs,
 *     Schwung (nicht im Spielstand, bis Marktwert-Vorsaison gemerkt wird: 0) und für Vertragslose der Faktor aus dem Lern-Buch.
 *  2. `aktualisiereMarktForderung`: am Ende der Fenster (Saisonmitte, Saisonwechsel) senkt jeder Vertragslose seinen Faktor weich zur besten wirklichen
 *     Zahlungsbereitschaft der KI-Klubs (Regel 3). Menschen-Teams zählen nicht mit; für sie bleibt die Verhandlung wie heute.
 *
 * Platzhalter, ehrlich ausgewiesen: Ruf eines Klubs = Kaderstärke-Perzentil (wie `gehalts-lage-spielstand.ts`, bis die Ruf-Skala R1b steht); Gehaltsraum eines Klubs
 * = Apron-Decke der KI minus hochgerechnete Apron-Basis; Bedarf = 1 mit Kader unter 12, sonst 0,5; Kasse über Rücklage grob als Kasse ÷ Gehaltssumme.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getProjectedTeamApronSalaryBase, resolveTeamApronSalaryCeiling } from "@/lib/ai/ai-cash-salary-target-service";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { gehaltsPersoenlichkeitVon, spielerRangPerzentil, teamStaerkePerzentil } from "@/lib/contracts/gehalts-lage-spielstand";
import {
  forderungMarktFuer,
  freiStartAufschlagFuer,
  geldSinnVon,
  klubPrestigeFuer,
  lerneAmMarkt,
  zahlungsbereitschaftFuer,
} from "@/lib/contracts/gehalts-markt";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { liga40Zeile } from "@/lib/season/liga-format";
import { gehaltsMarktAktivFuer } from "@/lib/resolve/gehalts-markt";

type Zustand = Pick<GameState, "players" | "rosters" | "teams" | "season" | "seasonState" | "scenarioMeta">;

/** Prestige eines Teams 0 bis 1: Kaderstärke-Perzentil (Platzhalter für den Ruf), eine zweite Liga zählt zu 60 %. */
export function teamPrestigeFuer(gameState: Zustand, teamId: string): number {
  return klubPrestigeFuer(teamStaerkePerzentil(gameState, teamId), 1, liga40Zeile(teamId)?.liga === "liga2");
}

export function marktwertVon(player: Player): number | null {
  const m = resolvePlayerEconomyContract({ player }).marketValue;
  return typeof m === "number" && Number.isFinite(m) && m > 0 ? m : null;
}

export function istVertragslos(gameState: Zustand, playerId: string): boolean {
  return !(gameState.rosters ?? []).some((r) => r.playerId === playerId);
}

/** Standzeit-Faktor aus dem Lern-Buch; ein Vertragsloser ohne Eintrag startet bei `1 + Startaufschlag`, ein Spieler unter Vertrag bei 1. */
export function standFaktorFuer(gameState: Zustand, player: Player, marktwert: number): number {
  if (!istVertragslos(gameState, player.id)) return 1;
  const gemerkt = gameState.seasonState.marktForderung?.stand?.[player.id];
  if (typeof gemerkt === "number" && Number.isFinite(gemerkt) && gemerkt > 0) return gemerkt;
  return 1 + freiStartAufschlagFuer(marktwert, geldSinnVon(gehaltsPersoenlichkeitVon(player)));
}

/**
 * REGEL 1 für die KI-Käufe: der Faktor auf die Basis-Gehaltsforderung (1 = unverändert). `1`, solange der Stempel alt ist oder der Spieler keinen Marktwert hat.
 * Enthält Wesen, Reiz des Käufers, Standzeit; die Gehaltskurve (L1) legt der Aufrufer (`kaufForderungsFaktorFuer`) selbst dazu.
 */
export function marktForderungsFaktorFuer(gameState: Zustand | null | undefined, player: Player | null | undefined, teamId: string | null | undefined): number {
  if (!gameState || !player || !teamId || !gehaltsMarktAktivFuer(gameState)) return 1;
  const marktwert = marktwertVon(player);
  if (marktwert == null) return 1;
  const geldSinn = geldSinnVon(gehaltsPersoenlichkeitVon(player));
  return forderungMarktFuer({
    grundgehalt: 1,
    geldSinn,
    anspruch01: spielerRangPerzentil(gameState, marktwert),
    prestige01: teamPrestigeFuer(gameState, teamId),
    standFaktor: standFaktorFuer(gameState, player, marktwert),
  }).forderung;
}

/** Ist nach diesem Spieltag ein Fenster zu Ende (Saisonmitte, letzter Spieltag)? Dieselbe Regel wie bei den Käufer-Geboten. */
export function marktForderungFensterNach(spieltagNr: number, anzahlSpieltage: number): boolean {
  if (anzahlSpieltage < 4) return spieltagNr === anzahlSpieltage;
  return spieltagNr === Math.floor(anzahlSpieltage / 2) || spieltagNr === anzahlSpieltage;
}

export type KlubLage = { teamId: string; raumRelativ: (basisGehalt: number) => number; bedarf: number; kasse01: number };

/** Lage eines Klubs fuer die Zahlungsbereitschaft (Gehaltsraum, Bedarf, Kasse); `null` ohne Platz im Kader oder ohne freien Gehaltsraum. Fuer KI- und Menschen-Teams gleich. */
export function klubLageVon(gameState: GameState, teamId: string): KlubLage | null {
  const team = (gameState.teams ?? []).find((t) => t.teamId === teamId);
  if (!team) return null;
  const kader = (gameState.rosters ?? []).filter((r) => r.teamId === team.teamId).length;
  if (kader >= 16) return null;
  const raum = resolveTeamApronSalaryCeiling(gameState, team.teamId) - getProjectedTeamApronSalaryBase(gameState, team.teamId);
  if (!(raum > 0)) return null;
  const gehaltsSumme = Math.max(1, (gameState.rosters ?? []).filter((r) => r.teamId === team.teamId).reduce((s, r) => s + (r.negotiatedAnnualSalary ?? r.salary ?? 0), 0));
  const cash = typeof team.cash === "number" && Number.isFinite(team.cash) ? team.cash : 0;
  return {
    teamId: team.teamId,
    raumRelativ: (basis) => raum / Math.max(1e-6, basis),
    bedarf: kader < 12 ? 1 : 0.5,
    kasse01: Math.min(1, Math.max(0, (cash / gehaltsSumme - 0.5) / 1)),
  };
}

function klubLagen(gameState: GameState): KlubLage[] {
  const lagen: KlubLage[] = [];
  for (const team of gameState.teams ?? []) {
    // Gleiche Pruefung wie `istKiTeam` (lib/ai/ki-merkliste.ts), ohne dessen schwere Importkette (Datenbank) ins Browser-Buendel zu ziehen.
    if ((getTeamControlSettings(gameState, team.teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) !== "ai") continue;
    const lage = klubLageVon(gameState, team.teamId);
    if (lage) lagen.push(lage);
  }
  return lagen;
}

/**
 * REGEL 3 im Spielstand: am Fensterende senkt jeder Vertragslose seinen Faktor weich zur besten wirklichen Zahlungsbereitschaft aller KI-Klubs mit Platz,
 * nie unter die Untergrenze. Ohne aktiven Stempel dieselbe Referenz. Eine Störung hält den Abschluss nie auf (der Aufrufer fängt sie).
 */
export function aktualisiereMarktForderung(gameState: GameState): GameState {
  if (!gehaltsMarktAktivFuer(gameState)) return gameState;
  const lagen = klubLagen(gameState);
  const alt = gameState.seasonState.marktForderung?.stand ?? {};
  const neu: Record<string, number> = {};
  for (const player of gameState.players ?? []) {
    if (!istVertragslos(gameState, player.id)) continue;
    const marktwert = marktwertVon(player);
    if (marktwert == null) continue;
    const stand = standFaktorFuer(gameState, player, marktwert);
    const basis = Math.max(1e-6, (resolvePlayerEconomyContract({ player }).expectedSalary ?? 0) * gehaltskurveFaktorFuer(gameState, player));
    const geldSinn = geldSinnVon(gehaltsPersoenlichkeitVon(player));
    const anspruch = spielerRangPerzentil(gameState, marktwert);
    let beste = 0;
    for (const lage of lagen) {
      const raum = lage.raumRelativ(basis);
      const grenze = zahlungsbereitschaftFuer({ leistungsGehalt: 1, bedarf01: lage.bedarf, kasse01: lage.kasse01, raum });
      const f1 = forderungMarktFuer({ grundgehalt: 1, geldSinn, anspruch01: anspruch, prestige01: teamPrestigeFuer(gameState, lage.teamId), standFaktor: 1 }).forderung;
      if (f1 > 0) beste = Math.max(beste, grenze / f1);
    }
    neu[player.id] = Math.round(lerneAmMarkt(stand, beste > 0 ? beste : null) * 10000) / 10000;
  }
  void alt;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      marktForderung: { seasonId: gameState.season.id, fenster: (gameState.seasonState.marktForderung?.fenster ?? 0) + 1, stand: neu },
    },
  };
}
