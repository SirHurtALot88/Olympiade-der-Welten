/**
 * KI-GEBAEUDE ALS LUXUS (Chris 22.12., Stempel `geldVerteilung`, Doku `docs/regeln/geld-verteilung.md`): erst der Kader, dann bauen.
 *
 * EINE Rechnung fuer jeden Weg, auf dem die KI (oder ein Mensch mit delegiertem Bereich „Gebaeude“) neue Stufen baut: Baufreigabe, Ueberschuss, Reha, Arena und Saisonplan.
 * Wartung, Unterhalt und Abriss bleiben unberuehrt. Kein Deckel: je mehr Geld liegt, desto mehr darf gebaut werden; der Unterhalt bremst von selbst.
 *
 *   Baugeld = Kasse − Puffer − Kaderreserve − Verlaengerungsreserve (nie unter 0)
 *   Puffer              = groesster Wert aus Ruecklage nach Finanzwert, `pufferMin` und `pufferGehaltAnteil` x Gehaltssumme
 *   Kaderreserve        = fehlende Plaetze bis zum Zielkader x Durchschnittsgehalt (unter dem Mindestkader wird gar nicht gebaut)
 *   Verlaengerungsreserve = `verlaengerungAnteil` x Gehaelter der Vertraege, die am Saisonende auslaufen
 *   Mit Kaufzielen auf der Merkliste nur die Haelfte (geplante Kaeufe gehen vor).
 */
import { kiBauKreditGrenze } from "@/lib/ai/ki-kredit-sperre";
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { freiesGeldNachRuecklage } from "@/lib/arena/arena-ki-bewertung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kaderVorGebaeudeReserve } from "@/lib/market/klub-haltung";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";

export type KiBauKasse = {
  kasse: number;
  ruecklage: number;
  gehaelter: number;
  kader: number;
  mindestKader: number;
  zielKader: number;
  auslaufendeGehaelter: number;
  kaufziele: boolean;
};

/** Reine Rechnung (fuer Tests und Messung). */
export function kiBaugeld(i: KiBauKasse): number {
  const r = GELD_VERTEILUNG.bau;
  if (i.kader < i.mindestKader) return 0;
  const puffer = Math.max(i.ruecklage, r.pufferMin, r.pufferGehaltAnteil * i.gehaelter);
  const kaderReserve = i.kader > 0 ? Math.max(0, i.zielKader - i.kader) * (i.gehaelter / i.kader) : 0;
  const frei = i.kasse - puffer - kaderReserve - r.verlaengerungAnteil * i.auslaufendeGehaelter;
  return Math.max(0, i.kaufziele ? frei / 2 : frei);
}

/** Das Baugeld eines Teams heute; `null` = beide Regeln aus (dann gilt nichts Zusaetzliches). */
export function kiBaugeldFuerTeam(gameState: GameState, teamId: string): number | null {
  // SAISON_KREDIT (22.12., `lib/ai/ki-kredit-sperre.ts`): Kreditgeld ist kein Baugeld, mit offenem Saison-Kredit wird nicht gebaut.
  const kreditGrenze = kiBauKreditGrenze(gameState, teamId);
  if (!geldVerteilungAktivFuer(gameState)) return kreditGrenze;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const gehaelter = kader.reduce((s, r) => s + (r.salary ?? 0), 0);
  const mindestKader = Math.max(GELD_VERTEILUNG.bau.mindestKader, team.rosterMinTarget ?? 0);
  const luxus = kiBaugeld({
    kasse: team.cash ?? 0,
    ruecklage: Math.max(0, (team.cash ?? 0) - freiesGeldNachRuecklage(gameState, teamId)),
    gehaelter,
    kader: kader.length,
    mindestKader,
    zielKader: Math.max(mindestKader, team.rosterOptTarget ?? mindestKader),
    auslaufendeGehaelter: kader.filter((r) => r.contractLength <= 1).reduce((s, r) => s + (r.salary ?? 0), 0),
    kaufziele: kiMerklisteFuerTeam(gameState, teamId).length > 0,
  });
  // KLUB_HALTUNG: erst der Kader (Chris 01.01.), dann bauen.
  const nachKader = Math.max(0, luxus - kaderVorGebaeudeReserve(gameState, teamId));
  return kreditGrenze == null ? nachKader : Math.min(nachKader, kreditGrenze);
}

/** Darf die KI jetzt eine Stufe fuer `kosten` bauen? Ohne die Regel immer. */
export function kiBauBezahlbar(gameState: GameState, teamId: string, kosten: number): boolean {
  const geld = kiBaugeldFuerTeam(gameState, teamId);
  return geld == null || kosten <= geld + 1e-9;
}
