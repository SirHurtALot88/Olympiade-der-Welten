/**
 * SENSATION UND ABSTURZ (26.12., Gesamtkonzept Etappe 1, Pakete P9 und P11). Die EINE Antwort auf die Frage, ob ein
 * Disziplin-Auftritt außergewöhnlich war: Platz gegen Rang nach Werten. Der Arenabote (P9) berichtet darüber, die Truhen
 * für Heldentaten (P11) belohnen es; wer beides braucht, fragt hier und rechnet nichts Eigenes.
 *
 * Gelesen werden nur gebuchte Zahlen eines Spieltags:
 *   - Rang nach Werten: Platz des Spielers, wenn man das Starterfeld der Disziplin nach dem gebuchten Grundwert
 *     (`baseValue`, ohne Form, Karten, Zurufe) ordnet. 1 = stärkster auf dem Papier.
 *   - Platz: `rankInDiscipline`, wie ihn Spieltagswertung, Profil und Medaillen zeigen.
 * Das Starterfeld sind alle Einsätze dieser Disziplin an diesem Spieltag, über alle Ligen.
 * Wer sich an diesem Spieltag verletzt hat, ist kein Absturz: der Grund ist dann bekannt.
 *
 * NEBEL: `rangNachWert` verrät die Stärke fremder Spieler. Wer ihn anzeigt, nennt nur eine grobe Stufe
 * (`papierStufe`), nie die Zahl (`docs/regeln/wertung-spieler.md`, Erklär-Satz).
 *
 * Rein: kein Stempel, nichts wird gespeichert oder gebucht. Ob eine Regel darauf aufbaut, entscheidet der Aufrufer.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

/** Schwellen als Anteil am Starterfeld, damit sie in kleinen und großen Disziplinen dasselbe bedeuten. */
export const SENSATION_GRENZEN = {
  /** Unter so vielen Startern sagt ein Platz nichts. */
  feldMindestens: 20,
  /** Sensation: im vorderen Zehntel gelandet … */
  sensationPlatz: 0.1,
  /** … und mindestens das halbe Feld besser als auf dem Papier. */
  sensationSprung: 0.5,
  /** Absturz: auf dem Papier unter den besten fünf Prozent … */
  absturzRang: 0.05,
  /** … und in den hinteren vierzig Prozent gelandet. */
  absturzPlatz: 0.6,
} as const;

export type Abweichung = {
  art: "sensation" | "absturz";
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
  playerId: string;
  teamId: string;
  /** Gebuchter Platz im Starterfeld, 1 = bester. */
  platz: number;
  /** Rang nach Werten im Starterfeld, 1 = stärkster auf dem Papier. Nie als Zahl anzeigen. */
  rangNachWert: number;
  /** Starter der Disziplin an diesem Spieltag. */
  feld: number;
  /** (Rang nach Werten − Platz) / Feld: positiv = besser als erwartet. Je weiter von 0, desto größer das Ereignis. */
  sprung: number;
};

/** Wo jemand auf dem Papier stand, als Stufe ohne Zahl. */
export function papierStufe(rangNachWert: number, feld: number): "spitze" | "vorn" | "mitte" | "hinten" | "ende" | "letzte" {
  const anteil = rangNachWert / Math.max(1, feld);
  if (anteil <= 0.05) return "spitze";
  if (anteil <= 0.25) return "vorn";
  if (anteil <= 0.5) return "mitte";
  if (anteil <= 0.75) return "hinten";
  // "letzte" ist das Gegenstück zu "spitze": die wirklich letzten fünf Prozent.
  return anteil <= 0.95 ? "ende" : "letzte";
}

/** Ein gewerteter Auftritt mit seinem Rang nach Werten im Starterfeld der Disziplin. */
export type Auftritt = Omit<Abweichung, "art"> & { disciplineSide: "d1" | "d2" };

/** Alle Auftritte eines gewerteten Spieltags (ohne Schwellen); NEBEL wie oben: `rangNachWert` nie fremd als Zahl zeigen. */
export function auftritteAm(gameState: GameState, matchdayId: string, seasonId: string = gameState.season.id): Auftritt[] {
  const ergebnisIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  if (!ergebnisIds.size) return [];

  const jeDisziplin = new Map<string, NonNullable<GameState["seasonState"]["playerDisciplinePerformances"]>>();
  for (const p of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(p.matchdayResultId)) continue;
    const liste = jeDisziplin.get(p.disciplineId) ?? [];
    liste.push(p);
    jeDisziplin.set(p.disciplineId, liste);
  }

  const aus: Auftritt[] = [];
  for (const [disciplineId, starter] of jeDisziplin) {
    const feld = starter.length;
    const werte = starter.map((p) => p.baseValue).sort((a, b) => b - a);
    for (const p of starter) {
      const platz = p.rankInDiscipline;
      if (!(platz >= 1) || !Number.isFinite(p.baseValue)) continue;
      // Gleiche Werte teilen sich den besseren Rang.
      const rangNachWert = werte.indexOf(p.baseValue) + 1;
      const sprung = (rangNachWert - platz) / feld;
      aus.push({ seasonId, matchdayId, disciplineId, disciplineSide: p.disciplineSide, playerId: p.playerId, teamId: p.teamId, platz, rangNachWert, feld, sprung });
    }
  }
  return aus;
}

/** Sensationen und Abstürze eines gewerteten Spieltags, das größte Ereignis jeweils zuerst. */
export function abweichungenAm(gameState: GameState, matchdayId: string, seasonId: string = gameState.season.id): Abweichung[] {
  const verletzt = new Set(
    (gameState.seasonState.injuryEvents ?? []).filter((e) => e.seasonId === seasonId && e.matchdayId === matchdayId && e.result === "injured").map((e) => e.playerId),
  );
  const aus: Abweichung[] = [];
  const g = SENSATION_GRENZEN;
  for (const auftritt of auftritteAm(gameState, matchdayId, seasonId)) {
    const { disciplineSide, ...p } = auftritt;
    void disciplineSide;
    const { platz, rangNachWert, feld, sprung } = p;
    if (feld < g.feldMindestens) continue;
    const art =
      platz <= feld * g.sensationPlatz && sprung >= g.sensationSprung
        ? "sensation"
        : rangNachWert <= feld * g.absturzRang && platz >= feld * g.absturzPlatz && !verletzt.has(p.playerId)
          ? "absturz"
          : null;
    if (art) aus.push({ art, ...p });
  }
  return aus.sort((a, b) => Math.abs(b.sprung) - Math.abs(a.sprung) || a.platz - b.platz || a.playerId.localeCompare(b.playerId));
}

export const sensationenAm = (gameState: GameState, matchdayId: string, seasonId?: string) =>
  abweichungenAm(gameState, matchdayId, seasonId).filter((a) => a.art === "sensation");

export const abstuerzeAm = (gameState: GameState, matchdayId: string, seasonId?: string) =>
  abweichungenAm(gameState, matchdayId, seasonId).filter((a) => a.art === "absturz");
