/**
 * MARKTWERT-PROGNOSE (21.12., Klauseln S7, Doku `docs/regeln/verhandlung-klauseln.md`): was ein Spieler in `saisons` Saisons nach dem Markt wert sein duerfte.
 * Dieselben Bausteine wie der Marktwert selbst (Wachstum und Abbau nach Alter, Karriereende, Zukunftsfaktor, Luft zum Potenzial, `marktwert-kern.ts`), nur um Saisons weitergeschoben.
 * Rein und ohne Wuerfel; der Verkaeufer-KI dient sie, den Weiterverkaufsanteil zu bewerten (Talent: Wert steigt, Veteran: Wert faellt). Verdeckt: der Client sieht sie nie (Potenzial).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { MW_ZAHLEN, marktLueckeFuer, marktTempoFuer, stufe, zukunftsFaktorFuer } from "@/lib/marktwert/marktwert-kern";
import { leistungswertFuer, lwKurveVon, marktwertFuer, marktwertZerlegungFuer, mwZahlenFuer, potenzialKarte, saisonAnteil, staerkeVon } from "@/lib/marktwert/marktwert-spielstand";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { altersZufall } from "@/lib/training/entwicklung-alter";

/*
 * UNSICHERES POTENZIAL (29.12.): das ist die Wertprognose je Spieler auch fuer Geldplaene. Sie kennt nur die SCHAETZUNG
 * (`hiddenPotentialScore`), nie den wahren Wert, und rechnet mit derselben Wachstumstabelle wie der Marktwert.
 */
type Quelle = Pick<GameState, "players" | "season" | "seasonState" | "playerPotential" | "rosters"> & Partial<GameState>;

/** Erwarteter Marktwert nach `saisons` Saisons (0 = heute). Ohne Alter oder Staerke: der heutige Wert. Immer endlich und >= 0. */
export function marktwertPrognoseFuer(gameState: Quelle, spieler: Player | null | undefined, saisons: number): number {
  if (!spieler) return 0;
  const heute = marktwertFuer(gameState as never, spieler);
  if (!(saisons > 0)) return heute;
  const staerke = staerkeVon(spieler);
  const alterBasis = alterVonSpieler(gameState as never, spieler.id);
  const lw = leistungswertFuer(spieler);
  if (staerke == null || alterBasis == null || lw <= 0) return heute;
  const z = marktwertZerlegungFuer(gameState as never, spieler);
  const pot = potenzialKarte(gameState as never).get(spieler.id);
  // Potenzial steht auf der alten Skala, die Staerke wird dorthin zurueckgerechnet (wie im Marktwert).
  let rest = pot == null ? 0 : Math.max(0, pot - gesamtwertAufAlteSkala(gameState as never, staerke));
  const Z = mwZahlenFuer(gameState as never);
  const hype01 = altersZufall(spieler.id, "mw", "hype");
  let alter = alterBasis + saisonAnteil(gameState as never);
  const tempo = marktTempoFuer({ zuwachs: null, marktLuecke: z.luecke, alter });
  let rating = staerke;
  let lebt = 1;
  for (let t = 0; t < saisons; t += 1) {
    const plus = Math.min(1, stufe(Z.wachs, alter) * tempo) * rest;
    rating += plus - stufe(MW_ZAHLEN.abbau, alter);
    rest -= plus;
    lebt *= 1 - stufe(MW_ZAHLEN.ende, alter);
    alter += 1;
  }
  const lwVon = lwKurveVon(gameState as never);
  const luecke = marktLueckeFuer({ alter, wahreLuecke: rest, hype01 }, Z);
  const zukunft = zukunftsFaktorFuer({ alter, rating, marktLuecke: luecke, tempo, lwVon }, Z);
  const wert = lwVon(Math.max(1, rating)) * zukunft * z.leistung * z.ruf * lebt;
  return Number.isFinite(wert) ? Math.max(0, wert) : heute;
}
