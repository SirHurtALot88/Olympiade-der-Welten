/**
 * WAS MAN UEBER DIE ENTWICKLUNG EINES EIGENEN SPIELERS WEISS (Chris, 22.12.: "ich wuerde die Zukunft ungefaehr zeigen ... ist das denn wirklich ein Late Bloomer,
 * ist das ein Early Bird ... das soll jetzt nicht sein, was direkt bekannt ist, aber ueber die Jahre ... und dann kann sich die Kurve auch von Zeit zu Zeit sogar
 * aendern").
 *
 * REINE ANZEIGE, das Wachstum selbst bleibt unveraendert. Gemessen wird das Wissen an den Saisons im eigenen Kader plus den Trainingswochen der laufenden Saison.
 * Am Anfang folgt die gezeigte Zukunft dem normalen Verlauf und ist breit, mit jeder Saison wird sie schmaler und rueckt zum echten Verlauf. Die wahren Werte
 * (Verlaufstyp, Abbaustart) verlassen diese Datei nie ungemischt, solange man sie noch nicht kennt.
 *
 * Client- und serversicher, ohne Zufallsquelle: dieselbe Saison zeigt immer dasselbe Band.
 */
import type { GameState, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { alterVonSpieler, hash, lebenslaufFuerSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { WACHSTUMS_FORMEL, alterFaktor } from "@/lib/training/wachstums-formel";

type Verlauf = PlayerLifecycleRecord["verlauf"];

/** Nach so vielen Saisons im Kader ist das Bild so klar, wie es wird. */
export const WISSEN_VOLL_SAISONS = 3;
/** Darunter "noch unklar", ab `WISSEN_BEKANNT_SAISONS` steht das Wort fest, dazwischen "vermutlich ...". */
export const WISSEN_VERMUTLICH_SAISONS = 1;
export const WISSEN_BEKANNT_SAISONS = 2.5;
/** Abbaustart, den man ohne Wissen annimmt (Mittel der Regel-Spieler). */
export const ABBAU_NORMAL = 33;

export type WissensStufe = "unklar" | "vermutlich" | "bekannt";

export type AlterWissen = {
  /** Saisons im Kader, die laufende anteilig nach Trainingswochen. */
  saisons: number;
  ganzeSaisons: number;
  trainingswochen: number;
  /** 0 = nichts bekannt, 1 = so klar wie moeglich. */
  klarheit: number;
  stufe: WissensStufe;
};

const saisonNummer = (id: string | null | undefined): number | null => {
  const treffer = /(\d+)\s*$/.exec(id ?? "");
  return treffer ? Number(treffer[1]) : null;
};

type Stand = Pick<GameState, "season" | "players" | "rosters" | "transferHistory">;

/** Wissen des Teams, in dem der Spieler heute steht. */
export function alterWissenFuer(gameState: Stand, playerId: string): AlterWissen {
  const jetzt = saisonNummer(gameState.season?.id) ?? 1;
  const teamId = gameState.rosters?.find((r) => r.playerId === playerId)?.teamId ?? null;
  // Seit wann: die letzte Saison, in der er zu diesem Team wechselte; ohne Eintrag war er von Beginn an da.
  let seit = 1;
  for (const t of gameState.transferHistory ?? []) {
    if (t.playerId !== playerId || !teamId || t.toTeamId !== teamId || t.fromTeamId === teamId) continue;
    const n = saisonNummer(t.seasonId);
    if (n != null && n > seit) seit = n;
  }
  const ganzeSaisons = Math.max(0, jetzt - seit);
  const akku = gameState.players?.find((p) => p.id === playerId)?.seasonTrainingAccumulator;
  const trainingswochen = akku && akku.seasonId === gameState.season?.id ? (akku.verlauf ?? []).filter((e) => e.s === "t" && !e.o).length : 0;
  const tage = Math.max(1, gameState.season?.matchdayIds?.length ?? 20);
  const saisons = ganzeSaisons + Math.min(1, trainingswochen / tage);
  return {
    saisons,
    ganzeSaisons,
    trainingswochen,
    klarheit: Math.max(0, Math.min(1, saisons / WISSEN_VOLL_SAISONS)),
    stufe: saisons < WISSEN_VERMUTLICH_SAISONS ? "unklar" : saisons < WISSEN_BEKANNT_SAISONS ? "vermutlich" : "bekannt",
  };
}

/**
 * Wann der Abbau etwa beginnt: ein Band aus ganzen Jahren. Ohne Wissen um `ABBAU_NORMAL`, mit Wissen schmaler und naeher am wahren Start. Liegt der Abbau schon
 * hinter dem Spieler (das sieht man an den Werten), ist `laeuft` gesetzt.
 */
export function abbauBand(input: { playerId: string; saisonId: string; alter: number; abbauStart: number; klarheit: number; volkStart?: number }): { laeuft: boolean; von: number; bis: number; mitte: number } {
  const { alter, abbauStart, klarheit: k } = input;
  if (alter >= abbauStart) return { laeuft: true, von: abbauStart, bis: abbauStart, mitte: abbauStart };
  // Kleine Unschaerfe je Saison, damit die Mitte nie der wahre Wert sein muss und sich das Bild von Zeit zu Zeit bewegt.
  const wackeln = (hash(`${input.playerId}|${input.saisonId}|abbau`) % 3) - 1;
  // Das Volk ist bekannt: ohne Wissen schaetzt man um seine Verschiebung herum.
  const normal = ABBAU_NORMAL + (input.volkStart ?? 0);
  const mitte = Math.round(normal + k * (abbauStart - normal)) + wackeln;
  const halb = Math.max(1, Math.round(4 - 3 * k));
  const von = Math.max(alter + 1, mitte - halb);
  return { laeuft: false, von, bis: Math.max(von + 1, mitte + halb), mitte: Math.max(von, mitte) };
}

/** Lernfaktor eines kommenden Alters als Band (ohne Lerntempo): ohne Wissen der normale Verlauf, mit Wissen naeher am eigenen. */
export function lernBand(verlauf: Verlauf, alter: number, klarheit: number): { mitte: number; unten: number; oben: number } {
  const normal = alterFaktor(alter, "regel", "normal");
  const eigen = alterFaktor(alter, verlauf, "normal");
  const mitte = normal + klarheit * (eigen - normal);
  const streu = 0.45 * (1 - klarheit) + 0.08;
  return { mitte, unten: Math.max(0, mitte * (1 - streu)), oben: mitte * (1 + streu) };
}

/** Hoechster Lernfaktor der Regel, als Vergleich fuer „bestes Lernalter". */
export const LERN_SPITZE = Math.max(...WACHSTUMS_FORMEL.alter.regel.map(([, f]) => f));

/** Kurz, woher das Wissen kommt (Hover). */
export function wissenHerkunft(w: AlterWissen): string {
  const teile = [w.ganzeSaisons > 0 ? `${w.ganzeSaisons} Saison${w.ganzeSaisons === 1 ? "" : "s"} in deinem Kader` : null, `${w.trainingswochen} Trainingswoche${w.trainingswochen === 1 ? "" : "n"} in dieser Saison`].filter(Boolean);
  return `Weiß man aus ${teile.join(" und ")}. Mit jeder Saison wird das Bild klarer.`;
}

/** Alles zur Zukunft eines Spielers in einem Stueck (Anzeige). `null` ohne Lebenslauf. */
export function alterZukunftFuer(gameState: GameState, playerId: string) {
  const lauf = lebenslaufFuerSpieler(gameState, playerId);
  const alter = alterVonSpieler(gameState, playerId);
  if (!lauf || alter == null) return null;
  const wissen = alterWissenFuer(gameState, playerId);
  return { alter, wissen, verlauf: lauf.verlauf as Verlauf, abbau: abbauBand({ playerId, saisonId: gameState.season.id, alter, abbauStart: lauf.abbauStart, klarheit: wissen.klarheit, volkStart: volkWerteFuer(gameState, playerId).start }) };
}
