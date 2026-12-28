/**
 * VERKAUFSWEGE (Stempel `verkaufsWege`, Doku `docs/regeln/spielervermittler.md`): Chance, Wurf, Preise und Gebuehr. Rein.
 *
 * Gezeigt = gebucht: die Chance, die das Verkaufsfenster zeigt, ist genau die, gegen die gewuerfelt wird. Je Spieler, Weg und Abschnitt
 * (vor bzw. nach der Saisonmitte) gibt es EINEN festen Wurf; er aendert sich nicht durch Neuladen oder neues Beauftragen.
 *   - Vermittler: fragt sofort alle, das meiste kommt gleich; der Rest kann sich bis zum Fenster noch melden.
 *   - Liste: derselbe Gedanke, aber gleichmaessiger ueber die Spieltage bis zum Fenster verteilt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gebuchteSpieltage } from "@/lib/facilities/facility-bauzeit";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";

export type VerkaufsWeg = "vermittler" | "liste";

/** Der Vermittler bekommt bei Erfolg diesen Anteil (Chris 22.12.: 6 bis 10 %). */
export const VERMITTLER_GEBUEHR = 0.08;
/** Angebote ueber den Vermittler streuen um die Schaetzung, je als Anteil am Verkaufswert. */
export const VERMITTLER_VW_MIN = 0.89;
export const VERMITTLER_VW_SCHAETZUNG = 0.94;
export const VERMITTLER_VW_MAX = 0.99;
/** Angebote auf die Transferliste: 90 bis 100 % des Verkaufswerts, bei einem gefragten Spieler bis 110 %. */
export const LISTE_VW_MIN = 0.9;
export const LISTE_VW_MAX = 1;
export const LISTE_VW_MAX_GEFRAGT = 1.1;
/** „Gefragt“ (Liste bis 110 %) ist nur ein Star: unter den teuersten 10 % der Liga und von mindestens so vielen Klubs als Stammspieler gewollt. */
export const GEFRAGT_AB_STAMM = 2;
export const GEFRAGT_MW_ANTEIL = 0.1;

export type VerkaufsNachfrage = {
  /** Klubs unserer Ligen mit Bedarf und Geld. */
  liga: number;
  /** Auslandsklubs, bei denen er unter die besten sechs kaeme. */
  auslandStamm: number;
  /** Auslandsklubs, die ihn fuer die Breite nehmen wuerden. */
  auslandBreite: number;
};

export type VerkaufsChance = { vermittler: number; liste: number; gefragt: boolean };

const runde2 = (wert: number) => Math.round(wert * 100) / 100;

/**
 * Chance bis zum naechsten Fenster, dass sich ein Kaeufer findet. Nachfrage = Klubs, die ihn wirklich nehmen koennten (Breite zaehlt wenig);
 * hohes Alter und ein Gehalt, das im Verhaeltnis zum Verkaufswert teuer ist, druecken sie.
 */
export function verkaufsChanceAus(input: { nachfrage: VerkaufsNachfrage; alter: number | null; gehalt: number; verkaufswert: number; star: boolean }): VerkaufsChance {
  const { liga, auslandStamm, auslandBreite } = input.nachfrage;
  const gefragt = input.star && liga + auslandStamm >= GEFRAGT_AB_STAMM;
  if (liga + auslandStamm + auslandBreite <= 0) return { vermittler: 0, liste: 0, gefragt: false };
  const altersBremse = 0.9 ** Math.max(0, (input.alter ?? 26) - 30);
  const gehaltsAnteil = input.gehalt / Math.max(0.1, input.verkaufswert);
  const gehaltsBremse = 1 / (1 + 4 * Math.max(0, gehaltsAnteil - 0.35));
  const staerke = (liga + auslandStamm + 0.1 * auslandBreite) * altersBremse * gehaltsBremse;
  const roh = 1 - Math.exp(-staerke / 11);
  const vermittler = Math.min(0.95, Math.max(0.05, roh));
  return { vermittler: runde2(vermittler), liste: runde2(vermittler * (0.5 + 0.17 * vermittler ** 3)), gefragt };
}

/** Abschnitt der Saison bis zum naechsten Verkaufsfenster: Nummer, gebuchte Spieltage darin, Laenge. */
export function verkaufsAbschnitt(gameState: GameState): { nummer: 0 | 1; gebucht: number; laenge: number } {
  const gesamt = gameState.season.matchdayIds?.length ?? 0;
  const mitte = mittelSpieltagNummer(gameState) ?? gesamt;
  const gebucht = gebuchteSpieltage(gameState);
  if (gebucht <= mitte) return { nummer: 0, gebucht, laenge: Math.max(1, mitte) };
  return { nummer: 1, gebucht: gebucht - mitte, laenge: Math.max(1, gesamt - mitte) };
}

/** In welchem Abschnitt ein Spieltag (Zahl der gebuchten Spieltage) liegt. */
export function abschnittVonSpieltag(gameState: GameState, gebucht: number): 0 | 1 {
  return gebucht <= (mittelSpieltagNummer(gameState) ?? gameState.season.matchdayIds?.length ?? 0) ? 0 : 1;
}

/** Streuwert in [0, 1) aus einem Text (FNV-1a mit Nachmischen). Eigene kleine Fassung, damit dieses Modul auch im Browser leicht bleibt. */
function streuwert(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Fester Wurf in [0, 1) je Spiel, Saison, Abschnitt, Spieler und Zweck. */
export function verkaufsWurf(gameState: GameState, playerId: string, zweck: string): number {
  const saat = (gameState.seasonState.verkaufsWege as { saat?: number } | null | undefined)?.saat ?? 0;
  return streuwert(`verkauf:${saat}:${gameState.season.id}:${verkaufsAbschnitt(gameState).nummer}:${playerId}:${zweck}`);
}

/** Anteil der Vermittler-Chance, den er schon beim ersten Fragen ausschoepft. */
export const VERMITTLER_SOFORT_ANTEIL = 0.7;

/** Hat der Vermittler bis jetzt einen Kaeufer? Ueber den ganzen Abschnitt genau `chance.vermittler`. */
export function vermittlerFindet(gameState: GameState, playerId: string, chance: VerkaufsChance): boolean {
  const { gebucht, laenge } = verkaufsAbschnitt(gameState);
  const anteil = VERMITTLER_SOFORT_ANTEIL + (1 - VERMITTLER_SOFORT_ANTEIL) * Math.min(1, gebucht / laenge);
  return verkaufsWurf(gameState, playerId, "vermittler") < chance.vermittler * anteil;
}

/** Hat sich bis zu diesem Spieltag ein Interessent auf die Transferliste gemeldet? Ueber den ganzen Abschnitt genau `chance.liste`. */
export function listeFindet(gameState: GameState, playerId: string, chance: VerkaufsChance): boolean {
  const { gebucht, laenge } = verkaufsAbschnitt(gameState);
  const anteil = Math.min(1, Math.max(1, gebucht) / laenge);
  return verkaufsWurf(gameState, playerId, "liste") < 1 - (1 - chance.liste) ** anteil;
}

/** Die Saat eines neuen Spiels: EINMAL beim Anlegen gewuerfelt und im Stempel abgelegt, spaeter nie neu gezogen. */
export function neueVerkaufsSaat(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

/** Gebuehr des Vermittlers auf den Verkaufspreis. */
export function vermittlerGebuehrAuf(preis: number): number {
  return runde2(Math.max(0, preis) * VERMITTLER_GEBUEHR);
}
