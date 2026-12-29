/**
 * LAUFZEIT-PLAN AM SPIELSTAND: liest Rang, Alter und die schon belegten Endsaisons eines Kaders (Stempel `laufzeitPlan`, Rechnung `lib/contracts/laufzeit-plan.ts`).
 * `null` heisst: keine Regel, oder der Klub wird von einem Menschen gefuehrt.
 */
import { getTransferControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { LAUFZEIT_PLAN, laufzeitBand, waehleStaffelLaufzeit, type LaufzeitBand, type LaufzeitPlanSpieler, type WertStaffel } from "@/lib/contracts/laufzeit-plan";
import { istInSaisonModus } from "@/lib/contracts/verlaengerung-in-saison";
import { potenzialAbstand, vertragsPlanAktiv, vertragswertSpieler } from "@/lib/contracts/vertragswert-spielstand";
import { alterVerlaufFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";
import { laufzeitPlanAktivFuer } from "@/lib/resolve/laufzeit-plan";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";
import { vertragsMitteAktivFuer } from "@/lib/resolve/vertrags-mitte";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export type KiLaufzeitPlan = { band: LaufzeitBand; enden: ReadonlyMap<number, number> };

function istKiKlub(gameState: GameState, teamId: string): boolean {
  const modus = getTransferControlSettings(gameState, teamId)?.controlMode;
  return modus != null ? modus === "ai" : !gameState.teams.find((t) => t.teamId === teamId)?.humanControlled;
}

/** Klares Potenzial (echtes Talent): dieselbe Messung fuer unsere Klubs, Kaeufe und das Ausland. */
export const hatKlaresPotenzial = (gameState: GameState, player: Player) => (potenzialAbstand(gameState, player) ?? 0) >= LAUFZEIT_PLAN.TALENT_POTENZIAL_AB;

const marktwert = (player: Player | null | undefined) => player?.marketValue ?? player?.displayMarketValue ?? 0;

/** Rang (1 = hoechster Marktwert) je Spieler unter den genannten Spielern. */
function raenge(spieler: ReadonlyArray<{ id: string; wert: number }>): Map<string, number> {
  return new Map([...spieler].sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1)).map((s, i) => [s.id, i + 1]));
}

/**
 * Verbleibende Saisons eines bestehenden Vertrags auf der Skala eines neuen (1 = endet mit der naechsten Saisonwende, die der neue Vertrag auch erlebt).
 * Am Saisonende, bevor die Vertraege gealtert sind, zaehlt das laufende Jahr nicht mehr mit.
 */
function restAufSkala(entry: Pick<RosterEntry, "contractLength">, gameState: GameState, schonGealtert: boolean): number {
  const k = Math.round(entry.contractLength ?? 0);
  return !schonGealtert && isSeasonEndPhase(gameState.gamePhase) ? k - 1 : k;
}

function mitSaison(enden: Map<number, number>, offset: number) {
  if (offset >= 1) enden.set(offset, (enden.get(offset) ?? 0) + 1);
}

function mitWert(jeEnde: Map<number, number>, offset: number, wert: number) {
  if (offset >= 1) jeEnde.set(offset, (jeEnde.get(offset) ?? 0) + wert);
}

/** Kauf oder Vereinsloser: ein neuer Spieler kommt zum Kader. */
export function kiLaufzeitPlanFuerKauf(
  gameState: GameState,
  teamId: string,
  player: Player,
  erwartung: LaufzeitPlanSpieler["erwartung"] = null,
): KiLaufzeitPlan | null {
  if (!laufzeitPlanAktivFuer(gameState) || !istKiKlub(gameState, teamId)) return null;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters.filter((r) => r.teamId === teamId && r.playerId !== player.id);
  const schonGealtert = kader.some((r) => (r.contractLength ?? 0) <= 0);
  const enden = new Map<number, number>();
  const jeEnde = new Map<number, number>();
  for (const entry of kader) {
    mitSaison(enden, restAufSkala(entry, gameState, schonGealtert));
    mitWert(jeEnde, restAufSkala(entry, gameState, schonGealtert), marktwert(spieler.get(entry.playerId)));
  }
  const gesamt = marktwert(player) + kader.reduce((s, r) => s + marktwert(spieler.get(r.playerId)), 0);
  const rang = raenge([{ id: player.id, wert: marktwert(player) }, ...kader.map((r) => ({ id: r.playerId, wert: marktwert(spieler.get(r.playerId)) }))]).get(player.id)!;
  const band = laufzeitBand({ alter: alterVonSpieler(gameState, player.id), rang, erwartung, klaresPotenzial: hatKlaresPotenzial(gameState, player), laesstNach: alterVerlaufFuer(gameState, player)?.laesstNach });
  return { band: kaderErsatzAktivFuer(gameState) ? { ...band, wert: { jeEnde, spieler: marktwert(player), gesamt } } : band, enden };
}

const planJeStand = new WeakMap<GameState, Map<string, Map<string, KiLaufzeitPlan>>>();

/**
 * VERLAENGERUNG-PLAN (Stempel `verlaengerungPlan`): wer waehrend der Saison verlaengert, unterschreibt „laufende Saison plus“. Die Spanne meint die Saisons DANACH,
 * darum eine Saison mehr (hoechstens 5). Sonst waere ein 4-Jahres-Vertrag mitten in der Saison nur drei kommende Saisons und ein Alter ab 34 gar nicht verlaengerbar.
 */
function bandFuerZeitpunkt(gameState: GameState, band: LaufzeitBand): LaufzeitBand {
  const mitte = vertragsMitteAktivFuer(gameState);
  if ((!verlaengerungPlanAktivFuer(gameState) && !mitte) || !istInSaisonModus(gameState)) return band;
  const plus = (n: number) => Math.min(5, n + 1);
  // VERTRAGS_MITTE (Chris 23.12.): Ergaenzung und Unsichere bleiben austauschbar, eine bis zwei kommende Saisons.
  if (mitte && (band.rolle === "ergaenzung" || band.rolle === "unsicher")) return { ...band, min: 2, ziel: 2, max: 3 };
  // Nur die Alten bekommen mitten in der Saison bloss eine kommende Saison; alle anderen mindestens zwei, sonst laufen am naechsten Saisonende wieder zu viele aus.
  const min = band.rolle === "alt" ? plus(band.min) : Math.max(3, plus(band.min));
  return { ...band, min, ziel: Math.max(min, plus(band.ziel)), max: Math.max(min, plus(band.max)) };
}

/**
 * VERTRAGS_MITTE: liegt die ganze Spanne ueber dem, was der Klub gerade unterschreiben kann (Kasse eng: hoechstens 3), staffelt er zwischen der hoechsten erlaubten
 * Laufzeit und einer Saison weniger. Sonst bekaemen alle dieselbe Laenge und liefen im selben Jahr aus. Die Wichtigen sind zuerst dran und bekommen die lange.
 */
export function bandInReichweite(gameState: GameState, band: LaufzeitBand, erlaubt: readonly number[]): LaufzeitBand {
  if (!vertragsMitteAktivFuer(gameState) || !istInSaisonModus(gameState) || erlaubt.length === 0) return band;
  const hoechste = Math.max(...erlaubt);
  if (hoechste >= band.min) return band;
  return { ...band, min: Math.max(1, hoechste - 1), ziel: hoechste, max: hoechste };
}

/**
 * Verlaengerung: die auslaufenden Vertraege eines Klubs werden in der Reihenfolge ihres Rangs verteilt, jeder sieht die schon vergebenen Endsaisons.
 * Dieselbe Funktion fuer die Verlaengerung in der Saison, den Saisonwechsel und das Transferfenster.
 */
export function kiLaufzeitPlanFuerVerlaengerung(gameState: GameState, teamId: string, playerId: string): KiLaufzeitPlan | null {
  if (!laufzeitPlanAktivFuer(gameState) || !istKiKlub(gameState, teamId)) return null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const ziel = kader.find((r) => r.playerId === playerId);
  if (!ziel) return null;
  // Schon gealtert (Laufzeit 0 = ausgelaufen) oder noch nicht (Laufzeit 1 = laeuft mit dieser Saison aus).
  const schonGealtert = (ziel.contractLength ?? 0) <= 0;
  const schwelle = schonGealtert ? 0 : 1;
  const schluessel = `${teamId}:${schwelle}`;
  let jeKlub = planJeStand.get(gameState);
  if (!jeKlub) planJeStand.set(gameState, (jeKlub = new Map()));
  let plan = jeKlub.get(schluessel);
  if (!plan) {
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    const rang = raenge(kader.map((r) => ({ id: r.playerId, wert: marktwert(spieler.get(r.playerId)) })));
    const enden = new Map<number, number>();
    const jeEnde = new Map<number, number>();
    const ersatz = kaderErsatzAktivFuer(gameState);
    const gesamt = kader.reduce((s, r) => s + marktwert(spieler.get(r.playerId)), 0);
    const laufend = kader.filter((r) => (r.contractLength ?? 0) <= schwelle);
    for (const entry of kader) {
      if ((entry.contractLength ?? 0) > schwelle) {
        mitSaison(enden, restAufSkala(entry, gameState, schonGealtert));
        mitWert(jeEnde, restAufSkala(entry, gameState, schonGealtert), marktwert(spieler.get(entry.playerId)));
      }
    }
    const mitErwartung = vertragsPlanAktiv(gameState);
    plan = new Map();
    for (const entry of [...laufend].sort((a, b) => rang.get(a.playerId)! - rang.get(b.playerId)!)) {
      const player = spieler.get(entry.playerId);
      const band = bandFuerZeitpunkt(gameState, laufzeitBand({
        alter: alterVonSpieler(gameState, entry.playerId),
        rang: rang.get(entry.playerId)!,
        klaresPotenzial: player ? hatKlaresPotenzial(gameState, player) : false,
        laesstNach: alterVerlaufFuer(gameState, player)?.laesstNach,
        erwartung: player && mitErwartung ? vertragswertSpieler(gameState, teamId, player, { bekannt: true }).erwartung.stufe : null,
      }));
      const mitStaffel = ersatz ? { ...band, wert: { jeEnde: new Map(jeEnde), spieler: marktwert(player), gesamt } } : band;
      plan.set(entry.playerId, { band: mitStaffel, enden: new Map(enden) });
      const gewaehlt = waehleStaffelLaufzeit(mitStaffel, enden);
      mitSaison(enden, gewaehlt);
      mitWert(jeEnde, gewaehlt, marktwert(player));
    }
    jeKlub.set(schluessel, plan);
  }
  return plan.get(playerId) ?? null;
}
