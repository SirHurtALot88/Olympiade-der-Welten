/**
 * ABSCHIEDSSAISON (28.12., Lebendige Welt Schritt 10b, Teil `abschiedssaison` des Stempels `menschenRegel`; Regel docs/regeln/karriere-ende.md).
 *
 * Die Entscheidung faellt wie bisher zur Saisonmitte, aber nicht jeder sagt es. Jedes Karriereende traegt eine `ansage`:
 *   "oeffentlich"  er sagt es seinem Klub und kuendigt es ab Spieltag `ansageAb` selbst an (Rampensau und Treue Seele eher)
 *   "klub"         er sagt es nur dem eigenen Klub (die Stillen)
 *   "still"        er geht wortlos: niemand erfaehrt es vor dem Saisonende
 * Vor der Ansage darf NICHTS das Karriereende verraten: weder eine Regel noch ein Text noch die Daten an den Browser
 * (`abschiedssaison-sicht.ts`). Mit dem Saisonende (`ausgefuehrt`) ist alles Geschichte und fuer alle sichtbar.
 *
 * Ohne den Teil (oder ohne `ansage` am Eintrag) gilt wie frueher alles als bekannt. Client- und serversicher.
 */
import type { GameState, KarriereAnsage, KarriereEndeEntscheidung } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const ABSCHIED_TEIL = "abschiedssaison";

/** Platzhalter fuer das verdeckte Karriereende-Alter: nie erreicht, verraet nichts. */
export const KARRIERE_ALTER_VERDECKT = 99;

/** Regler. Chancen aus Rampensau (RAM) und Loyalitaet (LOY), Vorschlaege. Nie 0 oder 1: auch ein Stiller ueberrascht manchmal. */
export const ABSCHIED_ZAHLEN = {
  oeffentlich: { basis: 0.35, ram: 0.006, loy: 0.004, min: 0.05, max: 0.85 },
  still: { basis: 0.2, ram: 0.003, loy: 0.003, min: 0.05, max: 0.5 },
  /** Oeffentliche Ansagen verteilen sich ueber so viele Spieltage ab der Entscheidung. */
  ansageFenster: 5,
  /** Anteil der "macht weiter"-Faelle mit Vorzeichen, die ebenfalls schweigen: sonst verriete das Schweigen das Karriereende. */
  schweigtTrotzdem: 0.2,
} as const;

const klemme = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);

export function ansageChancen(ram: number, loy: number): { oeffentlich: number; still: number } {
  const o = ABSCHIED_ZAHLEN.oeffentlich;
  const s = ABSCHIED_ZAHLEN.still;
  return {
    oeffentlich: klemme(o.basis + (ram - 50) * o.ram + (loy - 50) * o.loy, o.min, o.max),
    still: klemme(s.basis - (ram - 50) * s.ram - (loy - 50) * s.loy, s.min, s.max),
  };
}

/** Zieht die Ansage aus zwei Zufallszahlen in [0,1). Ohne Klub gibt es niemanden, dem man es nur intern sagt. */
export function zieheAnsage(input: { ram: number; loy: number; hatKlub: boolean; zug: number; zugTag: number; spieltag: number; spieltage: number }): { ansage: KarriereAnsage; ansageAb?: number } {
  const chancen = ansageChancen(input.ram, input.loy);
  if (input.zug < chancen.oeffentlich) {
    const ab = input.spieltag + Math.floor(input.zugTag * ABSCHIED_ZAHLEN.ansageFenster);
    return { ansage: "oeffentlich", ansageAb: Math.max(input.spieltag, Math.min(ab, input.spieltage - 1)) };
  }
  if (input.zug >= 1 - chancen.still || !input.hatKlub) return { ansage: "still" };
  return { ansage: "klub" };
}

type Stand = Pick<GameState, "season" | "seasonState"> & { rosters?: GameState["rosters"] };

/**
 * Der Klub, bei dem der Spieler HEUTE steht (er kann nach der Ansage gewechselt sein); `null` = bei keinem Klub der Liga. Nach dem
 * Saisonende ist der Kadereintrag weg, dann zaehlt das Vertragsende-Ereignis.
 */
export function klubHeute(gameState: Stand, e: KarriereEndeEntscheidung): string | null {
  if (!gameState.rosters) return e.teamId;
  const eintrag = gameState.rosters.find((r) => r.playerId === e.playerId);
  if (eintrag) return eintrag.teamId;
  if (!gameState.seasonState.karriereBuch?.ausgefuehrt) return null;
  const ende = (gameState.seasonState.contractEvents ?? []).find(
    (c) => c.decisionReason === "karriere_ende" && c.playerId === e.playerId && c.seasonId === gameState.season.id,
  );
  return ende?.teamId ?? null;
}

function gebuchteSpieltage(gameState: Stand): number {
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId));
  return ids.size;
}

/**
 * Weiss man von diesem Karriereende? Ohne `teamId` fragt die Oeffentlichkeit, mit `teamId` dieser Klub (wer es nur
 * seinem Klub sagt, sagt es dem, bei dem er heute steht). Nur fuer Eintraege mit
 * `ende` sinnvoll.
 */
export function ansageBekannt(gameState: Stand, e: KarriereEndeEntscheidung, teamId?: string | null): boolean {
  if (!e.ansage || !menschenTeilAktiv(gameState, ABSCHIED_TEIL)) return true;
  if (gameState.seasonState.karriereBuch?.ausgefuehrt) return true;
  if (e.ansage === "still") return false;
  if (teamId && teamId === klubHeute(gameState, e)) return true;
  return e.ansage === "oeffentlich" && gebuchteSpieltage(gameState) >= (e.ansageAb ?? 0);
}
