/**
 * DAS HERZ SPRICHT MIT (28.12., Konzept „Lebendige Welt“, Schritt 8, Doku `docs/regeln/herz.md`).
 *
 * Chris 28.12.: Heimkehr zum Karriereende mit Verzicht bis 25 %, der alte Klub darf Nein sagen. Verbleibende Karrierejahre nie verraten.
 *
 * KEINE zweite Rechnung: die Heimkehr ist eine Tatsache für „Zwei Ja“ (`zwei-ja-spielstand.ts`), der Verzicht ein Boden des
 * Gehaltsnachlasses (`gehalts-nachlass-spielstand.ts`, der größere der beiden zählt, nie die Summe). Gespeichert wird nur die Marke
 * `heimkehr` an der Buchung (einmal je Karriere). Teil `herz` der Spur Menschen, Rückweg `OLY_MENSCHEN_AUS=herz`.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { klubBuchVon, klubWert } from "@/lib/klub/klub-buch";
import { vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const HERZ_TEIL = "herz";

export const HERZ = {
  /** Heimkehr ab diesem Alter und mit so vielen gebuchten Saisons beim Klub. */
  alterAb: 31,
  saisonsAb: 4,
  /**
   * Nötige Bindung HEUTE fürs Kommen: nach dem Abschied bleibt nur die Hälfte fest, der Rest verblasst, 60 heißt also „ging als
   * Herzensklub“. Fürs Bleiben (er sammelt noch) gilt die volle Stufe „Herzensklub“.
   */
  bindungAb: 60,
  bleibenAb: 70,
  /** Verzicht beim Gehalt: an der Schwelle `min`, bei Bindung 100 `max`. Ein Söldner gibt nur den Anteil `soeldner` davon. */
  verzicht: { min: 0.15, max: 0.25, soeldner: 0.4 },
  /** Die Treue Seele bleibt billiger: so viel mindestens bei der Verlängerung. */
  treueBleiben: 0.08,
} as const;

export function herzAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, HERZ_TEIL);
}

/** Der Klub mit der höchsten Bindung unter denen mit genug Saisons; `null`, wenn keiner die Schwelle erreicht. */
export function herzensklubVon(gameState: GameState, playerId: string): { teamId: string; bindung: number; saisons: number } | null {
  let beste: { teamId: string; bindung: number; saisons: number } | null = null;
  for (const [teamId, paar] of Object.entries(klubBuchVon(gameState)?.paare[playerId] ?? {})) {
    if (paar.s < HERZ.saisonsAb) continue;
    const bindung = klubWert(paar);
    if (bindung >= HERZ.bindungAb && (!beste || bindung > beste.bindung)) beste = { teamId, bindung, saisons: paar.s };
  }
  return beste;
}

export function hatteHeimkehr(gameState: GameState, playerId: string): boolean {
  return (gameState.transferHistory ?? []).some((e) => e.playerId === playerId && e.heimkehr === true);
}

/** Alt genug und `teamId` ist sein Herzensklub (gilt fürs Bleiben wie fürs Kommen). */
function herzensklubImAlter(gameState: GameState, playerId: string, teamId: string) {
  if ((alterVonSpieler(gameState, playerId) ?? 0) < HERZ.alterAb) return null;
  const klub = herzensklubVon(gameState, playerId);
  return klub?.teamId === teamId ? klub : null;
}

/** Wäre ein Wechsel zu `teamId` eine Heimkehr? Er ist heute nicht dort und war noch nie heimgekehrt. */
export function heimkehrFuer(gameState: GameState, playerId: string, teamId: string) {
  if (!herzAktiv(gameState)) return null;
  const klub = herzensklubImAlter(gameState, playerId, teamId);
  if (!klub || gameState.rosters.some((r) => r.playerId === playerId && r.teamId === teamId)) return null;
  return hatteHeimkehr(gameState, playerId) ? null : klub;
}

/** Für „Zwei Ja“: zieht ihn das Herz zu diesem Klub (Heimkehr, oder er ist dort und will dort bleiben)? `null` = Regel aus. */
export function herzZiehtZu(gameState: GameState, playerId: string, teamId: string, verlaengerung: boolean): boolean | null {
  if (!herzAktiv(gameState)) return null;
  return Boolean(verlaengerung ? (herzensklubImAlter(gameState, playerId, teamId)?.bindung ?? 0) >= HERZ.bleibenAb : heimkehrFuer(gameState, playerId, teamId));
}

export type HerzVerzicht = { anteil: number; grund: string };

/** Wie viel er DIESEM Klub aus Verbundenheit nachgibt; `null` ohne Regel oder ohne Anlass. */
export function herzVerzicht(gameState: GameState, player: Player, teamId: string, verlaengerung: boolean): HerzVerzicht | null {
  if (!herzAktiv(gameState)) return null;
  const typ = vertragsCharakterVon(player);
  const heim = verlaengerung ? null : heimkehrFuer(gameState, player.id, teamId);
  if (heim) {
    const v = HERZ.verzicht;
    const anteil = (v.min + ((heim.bindung - HERZ.bindungAb) / (100 - HERZ.bindungAb)) * (v.max - v.min)) * (typ === "soeldner" ? v.soeldner : 1);
    return { anteil: Math.round(anteil * 1000) / 1000, grund: "will noch einmal für seinen Klub auflaufen" };
  }
  return verlaengerung && typ === "treu" ? { anteil: HERZ.treueBleiben, grund: "ist eine treue Seele" } : null;
}

/** An jede Buchung eines Zugangs: die Marke „Heimkehr“, sonst nichts. `vorher` = Spielstand VOR dem Wechsel. */
export function heimkehrMarke(vorher: GameState, playerId: string, teamId: string): { heimkehr?: true } {
  return heimkehrFuer(vorher, playerId, teamId) ? { heimkehr: true } : {};
}
