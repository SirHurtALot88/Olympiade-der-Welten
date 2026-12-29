/**
 * HARTES TRAINING IM ALTER IST EIN WAGNIS (Chris, 28.12., Stempel `altersRisiko`, Doku `docs/regeln/alter-nach-volk.md`).
 *
 * Gegenstueck zum Gegenhalten (`wachstums-formel.ts`): hart faengt mehr Altersabbau auf, hebt aber ab etwa 33 die Verletzungsgefahr. Wer verletzt
 * ist, trainiert nicht und haelt nichts auf. Die Schwelle wandert mit dem Volk (`volk-alterung.ts`): ein Elf ist mit 33 noch nicht alt.
 * Reine Rechnung plus eine Abfrage fuer Wurf, Anzeige und KI (gezeigt = gebucht).
 */
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { altersRisikoFuer } from "@/lib/resolve/alters-risiko";
import { altersZufall } from "@/lib/training/entwicklung-alter";
import { gegenhaltenModusAusland } from "@/lib/training/wachstums-formel";

export const ALTERS_TRAINING_RISIKO = {
  abAlter: 33,
  /** Hart: +33 % ab der Schwelle, je weiteres Jahr 7 Punkte mehr (kein Deckel). */
  hart: { sockel: 0.33, jeJahr: 0.07 },
  /** Mittel: kaum (2 % je Jahr ab der Schwelle). Leicht: nichts. */
  mittel: { sockel: 0.02, jeJahr: 0.02 },
} as const;

type Modus = "leicht" | "mittel" | "hart";

/** Faktor auf die Verletzungsgefahr; `alter` ist das Alter nach Volk (Alter minus Verschiebung). */
export function altersTrainingFaktor(alter: number | null | undefined, modus: Modus | null | undefined): number {
  const m = modus ?? "mittel";
  if (typeof alter !== "number" || !Number.isFinite(alter) || m === "leicht") return 1;
  const jahre = alter - ALTERS_TRAINING_RISIKO.abAlter;
  if (jahre < 0) return 1;
  const k = ALTERS_TRAINING_RISIKO[m];
  return 1 + k.sockel + k.jeJahr * jahre;
}

type Quelle = Pick<GameState, "season" | "seasonState" | "players"> & { playerLifecycle?: GameState["playerLifecycle"]; scenarioMeta?: { gameMode?: string | null } | null };

/** Faktor eines Spielers an diesem Spieltag bei dieser Trainingshaerte (ohne Angabe: seine eingestellte). 1 ohne Regel oder ohne Alter. */
export function altersTrainingFaktorFuer(gameState: Quelle, player: Pick<Player, "id" | "trainingMode">, modus?: Modus | null, matchdayId?: string | null): number {
  if (altersRisikoFuer(gameState as never, matchdayId) !== "neu") return 1;
  const alter = alterVonSpieler(gameState, player.id);
  if (alter == null) return 1;
  return altersTrainingFaktor(alter - volkWerteFuer(gameState, player.id).start, modus ?? player.trainingMode);
}

/** Der Satz bei der Trainingswahl; `null`, wenn hartes Training fuer diesen Spieler nichts Zusaetzliches riskiert. */
export function altersHartHinweis(gameState: Quelle, player: Pick<Player, "id" | "trainingMode">): string | null {
  const faktor = altersTrainingFaktorFuer(gameState, player, "hart");
  if (faktor <= 1) return null;
  return `Im Alter ein Wagnis: Hart hebt die Verletzungsgefahr um ${Math.round((faktor - 1) * 100)} %.`;
}

/** Dasselbe fuer Auslandsspieler: ihre Trainingshaerte ist dieselbe Auslosung wie beim Gegenhalten (`welt-entwicklung-rechnung.ts`). */
export function auslandsTrainingsFaktorFuer(gameState: Quelle, playerId: string, matchdayId?: string | null): number {
  const modus = gegenhaltenModusAusland(altersZufall(playerId, gameState.season.id, "welt-training"));
  return altersTrainingFaktorFuer(gameState, { id: playerId, trainingMode: modus }, modus, matchdayId);
}
