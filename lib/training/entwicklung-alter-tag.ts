/**
 * ENTWICKLUNG NEU6, JE SPIELTAG (Scheibe A2): bindet die Zahlen aus `entwicklung-alter.ts` an Spielstand und Spieler.
 *
 * Gilt nur beim Stempel `entwicklungsRegel = "neu6"` oder `"neu7"` UND wenn der Spieler einen Lebenslauf hat (Stempel `alterRegel`); sonst liefert jede Funktion `null`
 * bzw. nichts, und alles rechnet wie "neu5". Alle Zahlen einer Saison haengen am Stand ZU SAISONBEGINN (`seasonTrainingAccumulator.startAttribute`), nicht am
 * laufenden Stand: der Saison-Betrag ist fuer jeden Spieltag derselbe, gebucht, Vorschau und Prognose rechnen damit dasselbe.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { entwicklungAlterNeu6Fuer, entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import {
  ALTERSABBAU_BODEN,
  altersAbbauSaisonNetto,
  altersAbbauStreuung,
  altersZufall,
  DECKEL_NACH_ALTER,
  entfaltungSaisonNetto,
  gesamtwertAusAttributen,
  verteileAltersAbbau,
  verteileEntfaltung,
} from "@/lib/training/entwicklung-alter";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { resolveSeasonTotalMatchdaysForProgression } from "@/lib/training/organic-season-progression";

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type AlterSaison = {
  alter: number;
  /** Entfaltung der Saison in Netto-Punkten (>= 0, nach Alters-Deckel). */
  entfaltung: number;
  /** Altersabbau der Saison in Netto-Punkten (>= 0, bis Boden -35). */
  abbau: number;
  /** Saison-Deckel dieses Spielers (40 / 30 / 20 nach Alter). */
  deckel: number;
  /** Steht der Spieler im Abbau (Abbaustart erreicht, Karriereende nicht ueberschritten)? */
  imAbbau: boolean;
  /** Stand zu Saisonbeginn (Basis der Rechnung). */
  start: Attribute;
};

function startStand(gameState: GameState, player: Player): Attribute | null {
  const stats = player.attributeSheetStats;
  const akku = player.seasonTrainingAccumulator;
  const start = akku && akku.seasonId === gameState.season.id ? akku.startAttribute : undefined;
  const quelle = (start ?? stats) as Attribute | undefined | null;
  if (!quelle) return null;
  const aus: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const w = (quelle as Record<string, unknown>)[a] ?? (stats as Record<string, unknown> | undefined)?.[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    aus[a] = w;
  }
  return aus;
}

/** Die Alters-Zahlen der Saison fuer einen Spieler; `null`, wenn "neu6" nicht gilt, der Lebenslauf fehlt oder der Attributbogen unvollstaendig ist. */
export function alterSaisonFuer(gameState: GameState, player: Player): AlterSaison | null {
  if (!entwicklungAlterNeu6Fuer(gameState)) return null;
  const lb = lebenslaufFuerSpieler(gameState, player.id);
  const alter = alterVonSpieler(gameState, player.id);
  const start = startStand(gameState, player);
  if (!lb || alter == null || !start) {
    return null;
  }
  const record = resolvePlayerPotentialRecordForProgression({ gameState, player });
  const gesamtwert = gesamtwertAusAttributen(start);
  const potenzial = typeof record?.hiddenPotentialScore === "number" ? record.hiddenPotentialScore : gesamtwert;
  const stufe = entwicklungAlterStufeFuer(gameState) ?? "neu6";
  const entfaltung = entfaltungSaisonNetto({ alter, entwicklung: lb.entwicklung, verlauf: lb.verlauf, luecke: Math.max(0, potenzial - gesamtwert), potenzial, stufe });
  const abbau = altersAbbauSaisonNetto({
    alter,
    abbauStart: lb.abbauStart,
    karriereEnde: lb.karriereEnde,
    tempo: lb.abbauTempo,
    gesamtwert,
    streuung: altersAbbauStreuung(altersZufall(player.id, gameState.season.id, "abbau")),
  });
  const ergebnis: AlterSaison = {
    alter,
    entfaltung,
    abbau,
    deckel: DECKEL_NACH_ALTER(alter, stufe),
    imAbbau: alter >= lb.abbauStart && alter <= lb.karriereEnde,
    start,
  };
  return ergebnis;
}

/** Saison-Deckel nach Alter (40 / 30 / 20) aus dem Lebenslauf allein (ohne Attribute); `null`, wenn "neu6" nicht gilt oder der Lebenslauf fehlt. */
export function deckelNachAlterFuer(gameState: GameState, playerId: string): number | null {
  if (!entwicklungAlterNeu6Fuer(gameState)) return null;
  const alter = alterVonSpieler(gameState, playerId);
  return alter == null ? null : DECKEL_NACH_ALTER(alter, entwicklungAlterStufeFuer(gameState) ?? "neu6");
}

/** Boden des Saison-Minus fuer Spieler im Abbau (-35); sonst `null` (dann gilt die weiche Bremse von "neu5"). */
export function abbauBodenFuerSpieler(gameState: GameState, player: Player): number | null {
  const s = alterSaisonFuer(gameState, player);
  return s?.imAbbau ? ALTERSABBAU_BODEN : null;
}

/**
 * Entfaltung EINES Spieltags je Attribut (>= 0): Saison-Betrag / Spieltage, mal `modusFaktor` (Training: Hart > Mittel > Leicht), nach Luft zur Obergrenze verteilt.
 * `jetzt` = aktueller Stand, `deckel` = Obergrenze je Attribut, `schonZugewachsen` = Trainingszuwachs des Tages (nimmt Luft weg).
 */
export function entfaltungTag(input: { gameState: GameState; player: Player; modusFaktor: number; jetzt: Attribute; deckel: Attribute; schonZugewachsen?: Attribute }): Attribute {
  const s = alterSaisonFuer(input.gameState, input.player);
  if (!s || s.entfaltung <= 0) return {};
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(input.gameState));
  const wert: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) wert[a] = (input.jetzt[a] ?? 0) + (input.schonZugewachsen?.[a] ?? 0);
  return verteileEntfaltung((s.entfaltung / tage) * input.modusFaktor, wert, input.deckel);
}

/** Altersabbau EINES Spieltags je Attribut (>= 0): Saison-Betrag / Spieltage, nach Koerper-Gewicht verteilt (Basis: aktueller Stand). */
export function altersAbbauTag(input: { gameState: GameState; player: Player; jetzt: Attribute }): Attribute {
  const s = alterSaisonFuer(input.gameState, input.player);
  if (!s || s.abbau <= 0) return {};
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(input.gameState));
  return verteileAltersAbbau(s.abbau / tage, input.jetzt);
}
