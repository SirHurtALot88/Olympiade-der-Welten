/**
 * ALTER UND LEBENSLAUF (ALTER_REGEL, 19.12., Konzept /mnt/project-files/alter/konzept.md Abschnitte 3 und 4, Scheibe A0).
 *
 * Jeder Spieler bekommt ein Alter (sichtbar) und einen verdeckten Lebenslauf: Entwicklungstyp, Verlaufstyp, Abbaustart, Abbautempo und
 * Karriereende. A0 liest davon nur das Alter; die Wirkung kommt mit A2 bis A5 und haengt am selben Stempel (`lib/resolve/alter-regel.ts`).
 *
 * DAS ALTER STEHT ALS BASIS, NICHT ALS ZAHL: `alterBasis` in der Saison `basisSaison`; `lebenslaufAlter` rechnet es fuer die laufende Saison aus.
 * Damit steigt es mit jeder neuen Saison genau um 1, ohne dass irgendein Saisonwechsel-Pfad es fortschreiben muss (und ohne Doppelzaehlung
 * bei einem zweiten Aufruf desselben Wechsels).
 *
 * ERZEUGUNG IST DETERMINISTISCH (Spielstand-Kennung + Spieler-ID, nie Math.random) und reine Rechnung: Wer das Spiel neu laedt, bekommt
 * dieselben Werte; eine Lade-Migration holt fehlende Eintraege nach, ohne vorhandene anzufassen.
 *
 * STARTALTER (Konzept Abschnitt 3): nach „Reife“ (aktuelle Staerke geteilt durch Potenzial, mit Streuung) sortiert; wer weit unter seinem
 * Potenzial liegt, ist jung. Verteilung 18 bis 23 etwa 34 %, 24 bis 29 etwa 35 %, 30 bis 33 etwa 21 %, ab 34 etwa 10 %. Die heutigen Stars
 * (Gesamtwert 65 oder mehr) bekommen 24 bis 31, damit nicht alle gleichzeitig aufhoeren.
 *
 * Client- und serversicher (keine Server-Importe).
 */
import type { GameState, Player, PlayerLifecycleRecord, PlayerPotentialRecord } from "@/lib/data/olyDataTypes";
import { mitVolk, volkWerte, type VolkWerte } from "@/lib/alter/volk-alterung";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { volkAlterungFuer } from "@/lib/resolve/volk-alterung";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";

type Entwicklung = PlayerLifecycleRecord["entwicklung"];
type Verlauf = PlayerLifecycleRecord["verlauf"];

/** Entwicklungstypen mit Anteil (Chris' Verteilung 10/20/40/20/10, die obersten 10 % als 3 % Wunderkind und 7 % Blitz). */
export const ENTWICKLUNGS_TYPEN: ReadonlyArray<{ typ: Entwicklung; anteil: number }> = [
  { typ: "wunder", anteil: 0.03 },
  { typ: "blitz", anteil: 0.07 },
  { typ: "schnell", anteil: 0.2 },
  { typ: "normal", anteil: 0.4 },
  { typ: "langsam", anteil: 0.2 },
  { typ: "stockend", anteil: 0.1 },
];

/**
 * Verlaufstypen: 70 % Regel, 30 % Ausnahme. Verschiebungen in Jahren; `tempo` ist der Faktor auf das Abbautempo;
 * `karriereZusatz` verlaengert die Karriere (Dauerlaeufer).
 */
export const VERLAUFS_TYPEN: ReadonlyArray<{ typ: Verlauf; anteil: number; abbauVerschiebung: number; tempo: number; karriereZusatz: number }> = [
  { typ: "regel", anteil: 0.7, abbauVerschiebung: 0, tempo: 1, karriereZusatz: 0 },
  { typ: "fruehbluether", anteil: 0.08, abbauVerschiebung: -6, tempo: 1.3, karriereZusatz: 0 },
  { typ: "fruehabbau", anteil: 0.07, abbauVerschiebung: -5, tempo: 1.5, karriereZusatz: 0 },
  { typ: "spaetzuender", anteil: 0.07, abbauVerschiebung: 2, tempo: 0.9, karriereZusatz: 0 },
  { typ: "dauerlaeufer", anteil: 0.08, abbauVerschiebung: 5, tempo: 0.5, karriereZusatz: 2 },
];

/** Abbaustart der Regel (Alter, Gewicht). */
export const ABBAU_START_GEWICHTE: ReadonlyArray<readonly [number, number]> = [
  [30, 8],
  [31, 14],
  [32, 20],
  [33, 20],
  [34, 16],
  [35, 12],
  [36, 10],
];

/** Abbautempo je Saison als Anteil des Gesamtwerts: langsam 30 %, normal 50 %, schnell 20 % der Faelle. */
export const ABBAU_TEMPI: ReadonlyArray<readonly [number, number]> = [
  [0.025, 0.3],
  [0.045, 0.5],
  [0.08, 0.2],
];

/** Altersbaender des Startalters (Anteil, von, bis) fuer Spieler unterhalb der Stern-Schwelle. */
const STARTALTER_BAENDER: ReadonlyArray<readonly [number, number, number]> = [
  [0.34, 18, 23],
  [0.35, 24, 29],
  [0.21, 30, 33],
  [0.1, 34, 38],
];

/** Ab diesem Gesamtwert gilt ein Spieler als Stern und bekommt ein Startalter von 24 bis 31. */
export const STERN_SCHWELLE = 65;
const STERN_ALTER_VON = 24;
const STERN_ALTER_BIS = 31;
export const KARRIERE_HOECHSTENS = 40;
const ABBAU_FRUEHESTENS = 26;
const ABBAU_SPAETESTENS = 38;
const SPIELBARES_MINDESTALTER = 18;

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Kleiner deterministischer Zufallsstrom (mulberry32). */
export function strom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ziehe<T>(rnd: () => number, liste: ReadonlyArray<{ anteil: number } & T>): T {
  let x = rnd();
  for (const eintrag of liste) {
    x -= eintrag.anteil;
    if (x <= 0) return eintrag;
  }
  return liste[liste.length - 1]!;
}

function ziehGewichtet(rnd: () => number, liste: ReadonlyArray<readonly [number, number]>): number {
  const summe = liste.reduce((s, e) => s + e[1], 0);
  let x = rnd() * summe;
  for (const [wert, gewicht] of liste) {
    x -= gewicht;
    if (x <= 0) return wert;
  }
  return liste[liste.length - 1]![0];
}

const runde = (wert: number, stellen: number) => Math.round(wert * 10 ** stellen) / 10 ** stellen;

/**
 * Der verdeckte Verlauf EINES Lebens (Entwicklungstyp, Verlaufstyp, Abbaustart, Karriereende, Tempo) aus dem Zufallsstrom. Dieselbe Ziehung nutzt die Wiedergeburt
 * (`lib/alter/karriere-ende.ts`) fuer das neue Leben; die Reihenfolge der Zuege darf sich nie aendern (stabile Spielstaende).
 */
export function ziehVerdeckterVerlauf(rnd: () => number): { entwicklung: Entwicklung; verlauf: Verlauf; abbauStart: number; karriereRoh: number; tempo: number } {
  const entwicklung = ziehe(rnd, ENTWICKLUNGS_TYPEN).typ;
  const verlaufDef = ziehe(rnd, VERLAUFS_TYPEN);
  const abbauStart = Math.min(ABBAU_SPAETESTENS, Math.max(ABBAU_FRUEHESTENS, ziehGewichtet(rnd, ABBAU_START_GEWICHTE) + verlaufDef.abbauVerschiebung));
  const karriereRoh = abbauStart + 1 + Math.floor(rnd() * 4) + verlaufDef.karriereZusatz;
  const tempo = runde(ziehGewichtet(rnd, ABBAU_TEMPI) * verlaufDef.tempo, 4);
  return { entwicklung, verlauf: verlaufDef.typ, abbauStart, karriereRoh, tempo };
}

type Ausgangswert = { playerId: string; rating: number; potenzial: number | null };

/**
 * Lebenslauf fuer eine Gruppe von Spielern (Alter und Verlauf). Rein und deterministisch.
 * `saisonNummer` ist die Basissaison der neuen Eintraege.
 */
export function erzeugeLebenslaeufe(input: { saveId: string; saisonNummer: number; spieler: ReadonlyArray<Ausgangswert> }): PlayerLifecycleRecord[] {
  const spieler = [...input.spieler].sort((a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
  const rnd = strom(hash(`${input.saveId}:alter-v1:${input.saisonNummer}:${spieler.length}`));

  // Verdeckter Verlauf je Spieler (Reihenfolge fest, damit der Zufallsstrom stabil bleibt).
  const verdeckt = spieler.map(() => ziehVerdeckterVerlauf(rnd));

  // Startalter: Sterne eigenes Fenster, alle anderen nach Reife auf die Altersverteilung verteilt.
  const alter = new Array<number>(spieler.length).fill(0);
  const normale: Array<{ i: number; reife: number }> = [];
  spieler.forEach((s, i) => {
    if (s.rating >= STERN_SCHWELLE) {
      alter[i] = STERN_ALTER_VON + Math.floor(rnd() * (STERN_ALTER_BIS - STERN_ALTER_VON + 1));
      return;
    }
    const potenzial = s.potenzial != null && s.potenzial > 0 ? s.potenzial : s.rating + 20;
    normale.push({ i, reife: Math.min(1, s.rating / potenzial) + (rnd() - 0.5) * 0.3 });
  });
  normale.sort((a, b) => a.reife - b.reife || a.i - b.i);
  const altersListe: number[] = [];
  for (const [anteil, von, bis] of STARTALTER_BAENDER) {
    const anzahl = Math.round(anteil * normale.length);
    for (let k = 0; k < anzahl; k += 1) altersListe.push(von + Math.floor(rnd() * (bis - von + 1)));
  }
  while (altersListe.length < normale.length) altersListe.push(26);
  altersListe.length = normale.length;
  altersListe.sort((a, b) => a - b);
  normale.forEach((eintrag, k) => {
    alter[eintrag.i] = altersListe[k]!;
  });

  return spieler.map((s, i) => {
    const v = verdeckt[i]!;
    const jetzt = Math.max(SPIELBARES_MINDESTALTER, alter[i]!);
    // Karriereende liegt nach dem Abbaustart, hoechstens 40, und immer noch vor dem Spieler (kein Spieler startet am Karriereende).
    let karriereEnde = Math.min(KARRIERE_HOECHSTENS, v.karriereRoh);
    if (karriereEnde <= jetzt) karriereEnde = Math.min(KARRIERE_HOECHSTENS, jetzt + 1 + Math.floor(rnd() * 3));
    return {
      playerId: s.playerId,
      alterBasis: jetzt,
      basisSaison: input.saisonNummer,
      entwicklung: v.entwicklung,
      verlauf: v.verlauf,
      abbauStart: v.abbauStart,
      abbauTempo: v.tempo,
      karriereEnde,
      leben: 1,
    };
  });
}

/** Ausgangswerte fuer die Erzeugung aus dem Spielstand (Staerke aus `rating`, Potenzial aus `playerPotential`). */
function ausgangswerte(players: ReadonlyArray<Player>, potential: ReadonlyArray<PlayerPotentialRecord> | undefined): Ausgangswert[] {
  const potenzialVon = new Map<string, number>();
  for (const eintrag of potential ?? []) {
    if (typeof eintrag.hiddenPotentialScore === "number") potenzialVon.set(eintrag.playerId, eintrag.hiddenPotentialScore);
  }
  return players.map((p) => ({ playerId: p.id, rating: p.rating, potenzial: potenzialVon.get(p.id) ?? null }));
}

/**
 * LADE-MIGRATION und neues Spiel: gilt die Alters-Regel, bekommt jeder Spieler ohne Lebenslauf einen. Vorhandene Eintraege bleiben
 * unangetastet; ohne Regel (oder ohne Aenderung) kommt DIESELBE Referenz zurueck. Rein und idempotent.
 */
export function ergaenzeLebenslaeufe<T extends Pick<GameState, "players" | "season" | "seasonState"> & { playerPotential?: GameState["playerPotential"]; playerLifecycle?: GameState["playerLifecycle"]; scenarioMeta?: { gameMode?: string | null } | null }>(
  saveId: string,
  gameState: T,
): T {
  if (!gameState?.players?.length || !gameState.seasonState) return gameState;
  if (alterRegelFuer(gameState as never) !== "neu") return gameState;
  const vorhanden = new Set((gameState.playerLifecycle ?? []).map((e) => e.playerId));
  const fehlend = gameState.players.filter((p) => !vorhanden.has(p.id));
  if (fehlend.length === 0) return gameState;
  const saison = getCurrentSeasonNumber(gameState as unknown as GameState) ?? 1;
  const neue = erzeugeLebenslaeufe({ saveId, saisonNummer: saison, spieler: ausgangswerte(fehlend, gameState.playerPotential) });
  return { ...gameState, playerLifecycle: [...(gameState.playerLifecycle ?? []), ...neue] };
}

/**
 * Regelphase nach Alter (Chris, 18.12.: 18-23 Wachstum, 24-29 Hochphase, ab etwa 30 Abbau). Nur ein Wort für die Anzeige;
 * der einzelne Spieler kann abweichen (versteckter Verlaufstyp), darum sagt die Anzeige „Regel“.
 */
export function altersPhase(alter: number): "Wachstum" | "Hochphase" | "Abbau" {
  if (alter < 24) return "Wachstum";
  if (alter < 30) return "Hochphase";
  return "Abbau";
}

/** Alter eines Eintrags in der Saison mit der laufenden Nummer `saisonNummer` (nie unter dem Basisalter). */
export function lebenslaufAlter(eintrag: Pick<PlayerLifecycleRecord, "alterBasis" | "basisSaison">, saisonNummer: number): number {
  return eintrag.alterBasis + Math.max(0, saisonNummer - eintrag.basisSaison);
}

const indexCache = new WeakMap<object, Map<string, PlayerLifecycleRecord>>();

function indexVon(liste: ReadonlyArray<PlayerLifecycleRecord>): Map<string, PlayerLifecycleRecord> {
  let index = indexCache.get(liste);
  if (!index) {
    index = new Map(liste.map((e) => [e.playerId, e]));
    indexCache.set(liste, index);
  }
  return index;
}

type LebenslaufQuelle = Pick<GameState, "season" | "seasonState"> & {
  playerLifecycle?: GameState["playerLifecycle"];
  players?: GameState["players"];
  scenarioMeta?: { gameMode?: string | null } | null;
};

const volkCache = new WeakMap<object, Map<string, string>>();

/** Volk eines Spielers, nur wenn die Volks-Alterung gilt. */
function wirksamesVolk(gameState: LebenslaufQuelle, playerId: string): string | null {
  const players = gameState.players;
  if (!players || volkAlterungFuer(gameState as never) !== "neu") return null;
  let index = volkCache.get(players);
  if (!index) {
    index = new Map(players.map((p) => [p.id, p.race ?? ""]));
    volkCache.set(players, index);
  }
  return index.get(playerId) ?? null;
}

/** Die Volks-Werte, mit denen dieser Spieler altert (ohne Regel: keine Verschiebung). */
export function volkWerteFuer(gameState: LebenslaufQuelle, playerId: string): VolkWerte {
  return volkWerte(wirksamesVolk(gameState, playerId));
}

/**
 * Der Lebenslauf-Eintrag eines Spielers, WIE ER WIRKT (mit Volk, `volk-alterung.ts`); `null`, wenn die Regel nicht gilt oder er keinen hat.
 * Nie zurueck in den Spielstand schreiben: gespeichert bleibt der gewuerfelte Eintrag.
 */
export function lebenslaufFuerSpieler(gameState: LebenslaufQuelle, playerId: string): PlayerLifecycleRecord | null {
  const liste = gameState?.playerLifecycle;
  if (!liste || liste.length === 0) return null;
  if (alterRegelFuer(gameState as never) !== "neu") return null;
  const eintrag = indexVon(liste).get(playerId);
  if (!eintrag) return null;
  return mitVolk(eintrag, wirksamesVolk(gameState, playerId));
}

/**
 * Das SICHTBARE Alter eines Spielers in der laufenden Saison. `null` = es gibt keins (Regel aus, kein Lebenslauf, Spielstand-Ausschnitt ohne
 * Lebenslauf). Anzeige und alles Spaetere (Abbau, Karriereende, Ablöse) fragen diese eine Funktion.
 */
export function alterVonSpieler(
  gameState: Pick<GameState, "season" | "seasonState"> & { playerLifecycle?: GameState["playerLifecycle"]; scenarioMeta?: { gameMode?: string | null } | null },
  playerId: string,
): number | null {
  const eintrag = lebenslaufFuerSpieler(gameState, playerId);
  if (!eintrag) return null;
  const saison = getCurrentSeasonNumber(gameState as unknown as GameState);
  return saison == null ? eintrag.alterBasis : lebenslaufAlter(eintrag, saison);
}
