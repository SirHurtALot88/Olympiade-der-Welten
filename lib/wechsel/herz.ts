/**
 * DAS HERZ SPRICHT MIT (28.12., Konzept „Lebendige Welt“, Schritt 8, Doku `docs/regeln/herz.md`).
 *
 * Chris 28.12.: Heimkehr zum Karriereende mit Verzicht bis 25 %, der alte Klub darf Nein sagen. Verbleibende Karrierejahre nie verraten.
 *
 * KEINE zweite Rechnung: die Heimkehr ist eine Tatsache für „Zwei Ja“ (`zwei-ja-spielstand.ts`), der Verzicht ein Boden des
 * Gehaltsnachlasses (`gehalts-nachlass-spielstand.ts`, der größere der beiden zählt, nie die Summe). Gespeichert wird nur die Marke
 * `heimkehr` an der Buchung (einmal je Karriere). Teil `herz` der Spur Menschen, Rückweg `OLY_MENSCHEN_AUS=herz`.
 */
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { loyalHarmonieAbzug } from "@/lib/contracts/loyal-harmonie-abzug";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { saisonNummer } from "@/lib/foundation/transfer-window-zuordnung";
import { klubBuchVon, klubWert } from "@/lib/klub/klub-buch";
import { vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";
import { wechselwunschAktiv } from "@/lib/morale/moral-verhalten";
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
  /** Die Treue Seele bleibt billiger: so viel mindestens bei der Verlängerung, Loyal- und Harmonie-Abzüge der Vorschau zählen mit. */
  treueBleiben: 0.08,
  /** Nachfolger: Nachlass beim Klub, bei dem der Vorgaenger zuletzt war (Vorschlag, ungemessen). */
  vaterKlub: 0.05,
} as const;

export function herzAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, HERZ_TEIL);
}

/** Erste Saison des laufenden Lebens: nach einer Wiedergeburt zählt nur, was seitdem war (sonst 0). */
function lebensBeginn(gameState: GameState, playerId: string): number {
  const lauf = lebenslaufFuerSpieler(gameState, playerId);
  return lauf && lauf.leben > 1 ? lauf.basisSaison : 0;
}

/** Der Klub mit der höchsten Bindung unter denen mit genug Saisons; `null`, wenn keiner die Schwelle erreicht. */
export function herzensklubVon(gameState: GameState, playerId: string): { teamId: string; bindung: number; saisons: number } | null {
  let beste: { teamId: string; bindung: number; saisons: number } | null = null;
  const beginn = lebensBeginn(gameState, playerId);
  for (const [teamId, paar] of Object.entries(klubBuchVon(gameState)?.paare[playerId] ?? {})) {
    if (paar.s < HERZ.saisonsAb || (beginn > 0 && (paar.von ?? 0) < beginn)) continue;
    const bindung = klubWert(paar);
    if (bindung >= HERZ.bindungAb && (!beste || bindung > beste.bindung)) beste = { teamId, bindung, saisons: paar.s };
  }
  return beste;
}

export function hatteHeimkehr(gameState: GameState, playerId: string): boolean {
  const beginn = lebensBeginn(gameState, playerId);
  return (gameState.transferHistory ?? []).some((e) => e.playerId === playerId && e.heimkehr === true && (saisonNummer(e.seasonId) ?? beginn) >= beginn);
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
  const treu = verlaengerung && typ === "treu" ? treueVerzicht(gameState, player, teamId) : null;
  return treu ?? vaterKlubVerzicht(player, teamId);
}

/** NACHFOLGER: beim Klub, bei dem der Vorgaenger zuletzt war, gibt er ein wenig nach. */
function vaterKlubVerzicht(player: Player, teamId: string): HerzVerzicht | null {
  const n = player.nachfolge;
  return n && n.vaterTeamId === teamId ? { anteil: HERZ.vaterKlub, grund: `spielt gern dort, wo ${n.vorgaengerName} zu Hause war` } : null;
}

/** Die Treue Seele: nur bei positiver Bindung und ohne Wechselwunsch, und nur was die Vorschau nicht schon gibt. */
function treueVerzicht(gameState: GameState, player: Player, teamId: string): HerzVerzicht | null {
  if (klubWert(klubBuchVon(gameState)?.paare[player.id]?.[teamId]) <= 0) return null;
  const absicht = (gameState.playerMoraleState ?? []).find((m) => m.playerId === player.id && m.teamId === teamId)?.contractIntent;
  if (absicht === "considering_exit" || absicht === "refuses_extension" || wechselwunschAktiv(gameState, player.id, teamId)) return null;
  const loyal = [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].some((t) => t.trim().toLowerCase() === "loyal");
  const anteil = HERZ.treueBleiben - loyalHarmonieAbzug(loyal, gameState.teamIdentities?.find((i) => i.teamId === teamId));
  return anteil > 0.0005 ? { anteil: Math.round(anteil * 1000) / 1000, grund: "ist eine treue Seele" } : null;
}

/** An jede Buchung eines Zugangs: die Marke „Heimkehr“, sonst nichts. `vorher` = Spielstand VOR dem Wechsel. */
export function heimkehrMarke(vorher: GameState, playerId: string, teamId: string): { heimkehr?: true } {
  return heimkehrFuer(vorher, playerId, teamId) ? { heimkehr: true } : {};
}
