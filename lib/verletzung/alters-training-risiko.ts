/**
 * HARTES TRAINING IM ALTER IST EIN WAGNIS (Chris, 28.12., Stempel `altersRisiko`, Doku `docs/regeln/alter-nach-volk.md`).
 *
 * Gegenstueck zum Gegenhalten (`wachstums-formel.ts`): hart faengt mehr Altersabbau auf, hebt aber ab etwa 33 die Verletzungsgefahr. Wer verletzt
 * ist, trainiert nicht und haelt nichts auf. Die Schwelle wandert mit dem Volk (`volk-alterung.ts`): ein Elf ist mit 33 noch nicht alt.
 * Reine Rechnung plus eine Abfrage fuer Wurf, Anzeige und KI (gezeigt = gebucht).
 */
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { zieheAusdauerDiagnose, zieheDiagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import { wurfZahl } from "@/lib/verletzung/verletzungs-wurf";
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

/**
 * EIGENE TRAININGSVERLETZUNG (29.12.): trifft auch die Bank, sonst waere Hart dort geschenkt. Nur bei Hart ab der Schwelle, je Spieltag,
 * unabhaengig von Einsaetzen. Ueberwiegend leicht (1 Spieltag), sonst mittel (2 bis 3); nie schwer, also nie ein Karriereende.
 * Rund 0,24 Faelle je Saison mit 33, 0,36 mit 36 (20 Spieltage).
 */
export const TRAININGS_VERLETZUNG = { sockel: 0.012, jeJahr: 0.002, leichtAnteil: 0.8 } as const;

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

/** Chance (0 bis 1) je Spieltag auf eine Trainingsverletzung; `alter` ist das Alter nach Volk. */
export function trainingsVerletzungsRisiko(alter: number | null | undefined, modus: Modus | null | undefined): number {
  if (modus !== "hart" || typeof alter !== "number" || !Number.isFinite(alter)) return 0;
  const jahre = alter - ALTERS_TRAINING_RISIKO.abAlter;
  return jahre < 0 ? 0 : TRAININGS_VERLETZUNG.sockel + TRAININGS_VERLETZUNG.jeJahr * jahre;
}

export function trainingsVerletzungsRisikoFuer(gameState: Quelle, player: Pick<Player, "id" | "trainingMode">, modus?: Modus | null, matchdayId?: string | null): number {
  if (altersRisikoFuer(gameState as never, matchdayId) !== "neu") return 0;
  const alter = alterVonSpieler(gameState, player.id);
  if (alter == null) return 0;
  return trainingsVerletzungsRisiko(alter - volkWerteFuer(gameState, player.id).start, modus ?? player.trainingMode);
}

export type TrainingsVerletzung = { wurf: number; schwere: "leicht" | "mittel"; dauer: number; diagnose: string };

/** Rein und deterministisch: gleiche Saat, gleiches Ergebnis (Wiederholung einer Buchung). */
export function wuerfleTrainingsVerletzung(saat: string, risiko: number): TrainingsVerletzung | null {
  const s = `${saat}:training_verletzung_v1`;
  const wurf = wurfZahl(s, "eintritt");
  if (wurf >= risiko) return null;
  const schwere = wurfZahl(s, "schwere") < TRAININGS_VERLETZUNG.leichtAnteil ? "leicht" : "mittel";
  const dauer = schwere === "leicht" ? 1 : 2 + Math.floor(wurfZahl(s, "dauer") * 2);
  const diagnose = schwere === "leicht" ? zieheAusdauerDiagnose(null, wurfZahl(s, "diagnose")).name : zieheDiagnose({ art: "muskelriss", schwere, dauer, disziplinId: null }, wurfZahl(s, "diagnose")).name;
  return { wurf, schwere, dauer, diagnose };
}

/** Der Satz bei der Trainingswahl; `null`, wenn hartes Training fuer diesen Spieler nichts Zusaetzliches riskiert. */
export function altersHartHinweis(gameState: Quelle, player: Pick<Player, "id" | "trainingMode">): string | null {
  const faktor = altersTrainingFaktorFuer(gameState, player, "hart");
  if (faktor <= 1) return null;
  const training = Math.round(trainingsVerletzungsRisikoFuer(gameState, player, "hart") * 1000) / 10;
  return `Im Alter ein Wagnis: Hart hebt die Verletzungsgefahr im Spiel um ${Math.round((faktor - 1) * 100)} %. Auch im Training kann etwas passieren (${String(training).replace(".", ",")} % je Spieltag).`;
}

/** Dasselbe fuer Auslandsspieler: ihre Trainingshaerte ist dieselbe Auslosung wie beim Gegenhalten (`welt-entwicklung-rechnung.ts`). */
export function auslandsTrainingsFaktorFuer(gameState: Quelle, playerId: string, matchdayId?: string | null): number {
  const modus = gegenhaltenModusAusland(altersZufall(playerId, gameState.season.id, "welt-training"));
  return altersTrainingFaktorFuer(gameState, { id: playerId, trainingMode: modus }, modus, matchdayId);
}

/** Dasselbe fuer die Trainingsverletzung der Auslandsspieler. */
export function auslandsTrainingsVerletzungsRisikoFuer(gameState: Quelle, playerId: string, matchdayId?: string | null): number {
  const modus = gegenhaltenModusAusland(altersZufall(playerId, gameState.season.id, "welt-training"));
  return trainingsVerletzungsRisikoFuer(gameState, { id: playerId, trainingMode: modus }, modus, matchdayId);
}
