/**
 * REGEL GEBAEUDE_WERTE (24.12., Gesamtpaket Wirtschaft und Gebäude, Scheibe 4; Doku `docs/regeln/gebaeude-werte.md`).
 *
 * Anlass, Chris 24.12.: „Spezialgebäude sollen je betroffenem Spieler mehr bringen als das allgemeine Trainingszentrum“; Befund: der Spezialtrakt brachte dem ganzen Kader
 * 0,6 bis 2,8 Punkte je Saison, die Akademie traf jeden Spieler mit Wertung unter 45 (78 %) ohne Blick auf das Alter.
 *
 *   "neu"  Akademie wirkt auf Spieler bis 23 Jahre (ohne Alter im Spielstand: wie bisher F/E/D), Spezialtrakt deutlich stärker für passende Trainingsziele
 *   "alt"  die Katalogwerte
 *
 * Unter demselben Stempel kommen später die Werte der Geldgebäude dazu (Scheibe 3).
 *
 * WANN ES GILT (Gezeigt = gebucht: die Regel steht IM SPIELSTAND, `seasonState.gebaeudeWerte`):
 *  - neues Spiel: ab Saison 1;
 *  - laufender Spielstand: erst ab dem nächsten Saisonwechsel. Anders als beim gemeinsamen Kern wird auch ein Stand ohne gewerteten Spieltag nie mitten in der Saison
 *    von `alt` auf `neu` geschaltet (ein Stand ohne jeden Stempel bekommt `alt` für seine laufende Saison).
 *  - Rückweg `OLY_GEBAEUDE_WERTE=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort` / `aus-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GebaeudeWerte = "alt" | "neu";

export type GebaeudeWerteWechsel = RegelWechsel<GebaeudeWerte>;

export type GebaeudeWerteStempel = RegelStempel<GebaeudeWerte>;

export const GEBAEUDE_WERTE_VORGABE: GebaeudeWerte = "neu";

const kern = definiereRegelStempel<GebaeudeWerte>({
  feld: "gebaeudeWerte",
  envName: "OLY_GEBAEUDE_WERTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEBAEUDE_WERTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gebaeudeWerteSchalter = kern.schalter;

type Zustand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const saisonIdVon = (gs: RegelStempelQuelle): string | null => gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;

const stempelVon = (gs: RegelStempelQuelle): GebaeudeWerteStempel | null =>
  (gs?.seasonState as { gebaeudeWerte?: GebaeudeWerteStempel | null } | null | undefined)?.gebaeudeWerte ?? null;

const abSaisonbeginn = (seasonId: string, format: GebaeudeWerte): GebaeudeWerteStempel => ({ seasonId, wechsel: [{ ab: null, format }] });

/** Stempel nach dem Laden, Saisonwechsel oder Spieltag (rein); `null` ohne bekannte Saison. */
export function gebaeudeWerteStempelNachLaden(gameState: RegelStempelQuelle, schalter: GebaeudeWerte = gebaeudeWerteSchalter()): GebaeudeWerteStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = stempelVon(gameState);
  // Laufender Spielstand von vor der Regel: die laufende Saison bleibt alt.
  if (!vorhanden) return abSaisonbeginn(seasonId, "alt");
  // Saisonwechsel (der Stempel gehört der Vorsaison): die neue Saison bekommt, was der Schalter verlangt.
  if (vorhanden.seasonId !== seasonId) return abSaisonbeginn(seasonId, schalter);
  // Innerhalb der Saison nie von alt auf neu; nur der Rückweg wirkt (ab dem nächsten gewerteten Spieltag).
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1];
  return schalter === "neu" && letzter?.format === "alt" ? vorhanden : kern.stempelNachLaden(gameState, schalter);
}

function schreibe<T extends Zustand>(gameState: T, stempel: GebaeudeWerteStempel | null): T {
  if (!stempel) return gameState;
  const alt = stempelVon(gameState as RegelStempelQuelle);
  if (alt && JSON.stringify(alt) === JSON.stringify(stempel)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gebaeudeWerte: stempel } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.gebaeudeWerte`. Rein und idempotent. */
export function stempleGebaeudeWerte<T extends Zustand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gebaeudeWerteStempelNachLaden(gameState as RegelStempelQuelle));
}

/** NEUES SPIEL (ab Saison 1): stempelt mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGebaeudeWerteNeuesSpiel<T extends Zustand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = saisonIdVon(gameState as RegelStempelQuelle);
  return seasonId ? schreibe(gameState, abSaisonbeginn(seasonId, gebaeudeWerteSchalter())) : gameState;
}

/** Die Regel eines Spieltags. Ohne Stempel der laufenden Saison: nach dem Saisonwechsel der Schalter, ohne jeden Stempel `alt`. */
export function gebaeudeWerteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GebaeudeWerte {
  const stempel = stempelVon(gameState);
  if (stempel && stempel.seasonId === saisonIdVon(gameState) && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return stempel ? gebaeudeWerteSchalter() : "alt";
}

/** NOTBREMSE `OLY_GEBAEUDE_WERTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gebaeudeWerteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEBAEUDE_WERTE"] ?? process.env["OLY_GEBAEUDE_WERTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function gebaeudeWerteAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gebaeudeWerteNotbremse()) return false;
  return gebaeudeWerteFuer(gameState, matchdayId) === "neu";
}

/**
 * ZAHLEN (24.12.), weiche Werte, geeicht auf Attributpunkte je betroffenem Spieler und Saison (`scripts/eiche-trainingsgebaeude.ts`, Median am Abbild S-C):
 * Soll: Akademie 1/2/3/4/5, Spezialtrakt 2,0/3,2/4,5/5,7/7,0. Zum Vergleich misst das unveränderte Trainingszentrum dort 0,6/1,2/1,8/2,3/2,8.
 */
export const GEBAEUDE_WERTE = {
  /** Akademie: Trainingsaufschlag in Prozent auf Stufe 1 bis 5. */
  akademiePct: [20, 40, 60, 80, 100] as readonly number[],
  /** Akademie: bis zu diesem Alter (einschließlich). */
  akademieAlterBis: 23,
  /** Spezialtrakt: Trainingsaufschlag in Prozent für passende Trainingsziele, Stufe 1 bis 5 (ersetzt den Routenbonus von 8 %). */
  spezialtraktPct: [45, 80, 115, 150, 190] as readonly number[],
  /**
   * STAPELBREMSE (weich, kein Deckel): wirken mehrere Trainingsgebäude auf denselben Spieler, zählt das stärkste ganz und jedes weitere nur mit diesem Anteil.
   * Ein Gebäude allein bringt damit genau seine Zahl, der Liga-Korridor „alle voll ausgebaut“ bleibt trotzdem eng.
   */
  stapelAnteil: 0.2,
} as const;

function stufenWert(liste: readonly number[], stufe: number): number {
  const i = Math.max(0, Math.min(5, Math.round(stufe))) - 1;
  return i < 0 ? 0 : (liste[i] ?? 0);
}

/** Gemeinsamer Trainingsaufschlag mehrerer Gebäude in Prozent (`stapelAnteil`); ein einzelner Wert kommt unverändert zurück. */
export function gebaeudeStapelPct(pcts: readonly number[]): number {
  const summe = pcts.reduce((a, b) => a + Math.max(0, b), 0);
  const staerkstes = Math.max(0, ...pcts);
  return staerkstes + GEBAEUDE_WERTE.stapelAnteil * (summe - staerkstes);
}

/** Akademie-Aufschlag der Stufe in Prozent (vor Zustand). */
export function akademiePctFuerStufe(stufe: number): number {
  return stufenWert(GEBAEUDE_WERTE.akademiePct, stufe);
}

/** Spezialtrakt-Aufschlag der Stufe in Prozent (vor Zustand). */
export function spezialtraktPctFuerStufe(stufe: number): number {
  return stufenWert(GEBAEUDE_WERTE.spezialtraktPct, stufe);
}
