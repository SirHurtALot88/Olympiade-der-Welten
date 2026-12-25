/**
 * SPIELERPROFIL, STARTSEITE (Scheibe P1, 20.12.): die reine Datenseite der neuen Überblick-Tafeln.
 * Vorlage: `public/mockups/spielerprofil-start-19-12.html`, Doku `docs/design/spielerprofil-start-19-12.md` (Abschnitt 4 und 7).
 *
 * Nur Anzeige: nichts hier schreibt in den Spielstand oder verändert eine Wertung. Fehlt eine Quelle, kommt `null` und die Tafel blendet aus.
 * React-frei, damit die Rechnung ohne Rendern prüfbar ist (`tests/spielerprofil-start-modell.test.ts`).
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { baueSaisonFortschritt } from "@/lib/training/training-heatmap";

/* ------------------------------------------------------------------ Vergleichsfeld „Absolut“ */

export type AbsolutFelder = {
  /** Gesamtwert (OVR) aller Spieler im Spiel. */
  ovr: number[];
  /** Disziplinwert aller Spieler im Spiel, je Disziplin. */
  disziplinen: Map<string, number[]>;
};

function eignungVon(player: Player, disziplinId: string): number | null {
  const wert = player.currentDisciplineValues?.[disziplinId] ?? player.disciplineRatings?.[disziplinId];
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/**
 * Vergleichsfeld für die Skala „Absolut“ (Farbkonzept): ALLE Spieler im Spiel, nicht nur die besten sechs je Kader.
 * Wird nur gerechnet, wenn der Betrachter die Skala wirklich ansieht (Aufrufer hält es in `useMemo`).
 */
export function baueAbsolutFelder(
  gameState: GameState,
  disziplinIds: readonly string[],
  ovrVon: (playerId: string) => number | null | undefined,
): AbsolutFelder {
  const disziplinen = new Map<string, number[]>(disziplinIds.map((id) => [id, [] as number[]] as const));
  const ovr: number[] = [];
  for (const player of gameState.players) {
    const gesamt = ovrVon(player.id);
    if (typeof gesamt === "number" && Number.isFinite(gesamt)) ovr.push(gesamt);
    for (const id of disziplinIds) {
      const wert = eignungVon(player, id);
      if (wert != null) disziplinen.get(id)!.push(wert);
    }
  }
  return { ovr, disziplinen };
}

/** Mitte (Median) eines Vergleichsfelds, `null` bei leerem Feld. Der Strich in der Säule. */
export function medianWert(feld: ReadonlyArray<number | null | undefined>): number | null {
  const werte = feld.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (werte.length === 0) return null;
  const mitte = Math.floor(werte.length / 2);
  return werte.length % 2 === 1 ? werte[mitte]! : (werte[mitte - 1]! + werte[mitte]!) / 2;
}

/* ------------------------------------------------------------------ Platz im Kader nach Gesamtwert */

/** Platz im Kader des Spielers nach Gesamtwert (1 = bester), `null` ohne Team oder ohne Wert. */
export function kaderPlatzNachOvr(
  gameState: GameState,
  teamId: string | null,
  playerId: string,
  ovrVon: (playerId: string) => number | null | undefined,
): { platz: number; von: number } | null {
  if (!teamId) return null;
  const ids = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId);
  const eigen = ovrVon(playerId);
  if (typeof eigen !== "number" || !Number.isFinite(eigen) || ids.length === 0) return null;
  const besser = ids.filter((id) => id !== playerId && (ovrVon(id) ?? -Infinity) > eigen).length;
  return { platz: besser + 1, von: ids.length };
}

/* ------------------------------------------------------------------ Entwicklung seit Saisonstart */

export type EntwicklungAttribut = {
  attribut: PlayerGeneratorAttributeName;
  start: number | null;
  jetzt: number;
  delta: number;
};

export type EntwicklungStart = {
  /** Summe der Veränderung aller zwölf Attribute seit Saisonstart (jetzt minus Start, wo gespeichert; sonst gebucht). */
  summe: number;
  /** Aufteilung der gebuchten Spieltage: Training, Leistung in den Spielen, Abbau (Abbau als positive Zahl, wirkt negativ). */
  training: number;
  leistung: number;
  abbau: number;
  /** Leistungs-Anteil je gebuchtem Spieltag (dieselben Zeilen, deren Summe `leistung` ist). */
  leistungTage: Array<{ matchdayId: string; punkte: number }>;
  /** Zahl der gebuchten Spieltage. */
  tage: number;
  /** Veränderung je Attribut (für die Pfeile in der Attribut-Tafel). */
  jeAttribut: Map<PlayerGeneratorAttributeName, EntwicklungAttribut>;
  /** Die drei am meisten bewegten Attribute (Betrag, mindestens 0,05). */
  bewegt: EntwicklungAttribut[];
};

const BEWEGUNG_SCHWELLE = 0.05;

/**
 * Wie sehr sich ein Spieler seit Saisonstart verbessert hat (Chris, 19.12.: „wie sehr sich jemand verbessert, nicht was er trainiert“).
 * Quelle: `seasonTrainingAccumulator` über `baueSaisonFortschritt` (Rechenstelle des Trainings), Aufteilung aus dem gebuchten Verlauf.
 * `null` ohne Attribute oder ohne Verlauf dieser Saison.
 */
export function baueEntwicklungStart(gameState: GameState, playerId: string): EntwicklungStart | null {
  const fortschritt = baueSaisonFortschritt(gameState, playerId);
  if (!fortschritt) return null;
  const player = gameState.players.find((eintrag) => eintrag.id === playerId);
  const akku = player?.seasonTrainingAccumulator;
  const verlauf = akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []).filter((e) => e.s === "t" && !e.o) : [];
  const summiere = (teil: Record<string, number> | undefined) => Object.values(teil ?? {}).reduce((s, w) => s + (Number.isFinite(w) ? w : 0), 0);
  let training = 0;
  let leistung = 0;
  let abbau = 0;
  const leistungTage: EntwicklungStart["leistungTage"] = [];
  for (const e of verlauf) {
    training += summiere(e.z as Record<string, number> | undefined);
    const punkte = summiere(e.p as Record<string, number> | undefined);
    leistung += punkte;
    leistungTage.push({ matchdayId: e.m, punkte });
    abbau += summiere(e.a as Record<string, number> | undefined);
  }
  const jeAttribut = new Map<PlayerGeneratorAttributeName, EntwicklungAttribut>(
    fortschritt.attribute.map((a) => [a.attribute, { attribut: a.attribute, start: a.start, jetzt: a.jetzt, delta: a.delta }] as const),
  );
  const bewegt = [...jeAttribut.values()]
    .filter((a) => Math.abs(a.delta) >= BEWEGUNG_SCHWELLE)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 3);
  return {
    summe: fortschritt.nettoSumme,
    training: Number(training.toFixed(2)),
    leistung: Number(leistung.toFixed(2)),
    abbau: Number(abbau.toFixed(2)),
    leistungTage,
    tage: verlauf.length,
    jeAttribut,
    bewegt,
  };
}
