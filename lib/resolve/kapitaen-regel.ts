/**
 * KAPITAEN-REGEL DER ARENA JE SAISON (28.11., docs/design/kapitaen-arena-28-11.md; Muster `lib/medaillen/medaillen-regel.ts`).
 *
 * Bis 28.11. kannte der Arena-Motor den Captain nicht: das C der Einsatzliste wirkte nur im Legacy-Pfad (Beitrag x 1,5), alle
 * arena-gebuchten Ergebnisse ignorierten ihn. Die Regel haengt an der SAISON und steht IM SPIELSTAND (`seasonState.kapitaenRegel`),
 * gesetzt beim Anlegen eines Spiels und beim Saisonwechsel; ein Neustart schaltet nie mitten in der Saison um (gezeigt = gebucht).
 *
 *   "an"    der Captain wirkt in der Arena (Zuschlag im Formkanal, `kapitaenZuschlag`)
 *   "aus"   alte Regel: Captain ohne Arena-Wirkung
 *
 * BESTEHENDE SAVES: ohne Stempel gilt "aus"; die Lade-Migration schreibt fuer die laufende Saison "aus" fest, ab dem naechsten
 * Saisonwechsel gilt der Schalter.
 *
 * SCHALTER `OLY_KAPITAEN_ARENA` (nur Server, compose + .env, kein NEXT_PUBLIC):
 *   nicht gesetzt | "an"   neue Saisons bekommen "an" (Standard)
 *   "aus"                  Rueckweg: neue Saisons bekommen "aus"
 *   "aus-sofort"           Notbremse: Wirkung auch mitten in der Saison aus
 *
 * Jeder Rechenweg fragt `kapitaenArenaAktiv(gameState)`, nie die Variable.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import faktorenJson from "@/data/generated/kapitaen-arena-faktoren.json";
import faktorenGleichJson from "@/data/generated/kapitaen-arena-faktoren-gleich.json";
import { formkartenStaerkeFuer } from "@/lib/resolve/formkarten-staerke";

/**
 * `verletzung` (29.11., docs/design/verletzung-transparenz-28-11.md): "halb" = ein Captain, der sich AN diesem Spieltag verletzt, bekommt den
 * Zuschlag nur aus seiner HALBEN Eignung (INJURY_PERFORMANCE_MULTIPLIER, wie die Legacy-Wertung: Captain x 1,5 auf den verletzten Beitrag).
 * Fehlt das Feld (Stempel "an" aus der Zeit vor dem 29.11.), gilt fuer diese Saison der alte Zuschlag aus der vollen Eignung.
 */
export type KapitaenRegelStempel = { seasonId: string; regel: "an" | "aus"; verletzung?: "halb"; faktoren?: "fein" };

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "aus";
  return "an";
}

export function kapitaenSchalter(): Schalter {
  return leseSchalter(process.env.OLY_KAPITAEN_ARENA) ?? "an";
}

export type KapitaenQuelle =
  | { season?: { id?: string } | null; seasonState?: (Pick<SeasonState, "seasonId"> & { kapitaenRegel?: KapitaenRegelStempel | null }) | null }
  | null
  | undefined;

/** `faktoren: "fein"` (28.12.) vererbt sich von Saison zu Saison; gesetzt wird es nur beim Anlegen eines neuen Spiels. */
export function kapitaenRegelFuerNeueSaison(seasonId: string, vorher?: KapitaenRegelStempel | null): KapitaenRegelStempel {
  const fein = vorher?.faktoren ? { faktoren: vorher.faktoren } : {};
  return kapitaenSchalter() === "an" ? { seasonId, regel: "an", verletzung: "halb", ...fein } : { seasonId, regel: "aus", ...fein };
}

export function stempleKapitaenBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !gameState.seasonState) return gameState;
  if (gameState.seasonState.kapitaenRegel?.seasonId === seasonId) return gameState;
  const fein = leseSchalter(process.env.OLY_KAPITAEN_FAKTOREN) === "aus" ? undefined : ({ seasonId, regel: "an", faktoren: "fein" } as const);
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaenRegel: kapitaenRegelFuerNeueSaison(seasonId, fein) } };
}

export function stempleKapitaenNachLaden<T extends { seasonState?: SeasonState | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.kapitaenRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaenRegel: { seasonId, regel: "aus" as const } } };
}

/** Wirkt der Captain in der Arena dieser Saison? Gueltiger Stempel "an" und keine Notbremse. Ohne Spielstand: nein. */
export function kapitaenArenaAktiv(gameState: KapitaenQuelle): boolean {
  if (kapitaenSchalter() === "aus-sofort") return false;
  const stempel = gameState?.seasonState?.kapitaenRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  return Boolean(stempel && seasonId && stempel.seasonId === seasonId && stempel.regel === "an");
}

/**
 * Gilt in dieser Saison die halbe Eignung fuer einen heute verletzten Captain (Stempel-Feld `verletzung: "halb"`)? Nur mit aktiver Regel.
 */
export function kapitaenVerletzungHalbiert(gameState: KapitaenQuelle): boolean {
  return kapitaenArenaAktiv(gameState) && gameState?.seasonState?.kapitaenRegel?.verletzung === "halb";
}

/**
 * Captain-Zuschlag der Arena in Eignungspunkten: Faktor x Disziplin-Eignung, im Formkanal des Aufstellungseintrags. Der Faktor ist je Disziplin
 * am Motor kalibriert (`data/generated/kapitaen-arena-faktoren.json`, scripts/miss-kapitaen-arena.mjs, docs/design/kapitaen-arena-28-11.md):
 * der Beitrag des Captains soll etwa das 1,5-fache betragen wie ohne Captain (Legacy: `captainMultiplier` 1,5), nicht mehr. Disziplinen, in denen
 * der Motor frueh saettigt, bleiben beim Standardfaktor und erreichen dann weniger als 1,5 (nie mehr).
 */
export const KAPITAEN_ARENA_FAKTOR = faktorenJson.standard;

/**
 * GLEICH STARK (16.12., Stempel `formkartenStaerke` "neu"; Chris: „wenn der captain 30% mehr eignung bekommt, wieso hat er dann 40 im TDM und
 * nur 13 im Zeitfahren? Beides müsste ebenso bei +30% sein“): je Disziplin ein eigener Faktor, so dass der Beitrag des Captains überall
 * etwa +30 % beträgt (`kapitaen-arena-faktoren-gleich.json`, grob geschätzt, Nachmessung offen). Ohne den Stempel gilt die Kalibrierung von 28.11. (×1,5).
 */
export function kapitaenGleichFuer(gameState: unknown, matchdayId?: string | null): boolean {
  return formkartenStaerkeFuer(gameState as Parameters<typeof formkartenStaerkeFuer>[0], matchdayId) === "neu";
}

/**
 * NACHGEMESSEN (28.12., Chris: „in der Anzeige stehen 30% und auf dem Feld kommen 30% an“): Stempel-Feld `faktoren: "fein"`, nur neue Spiele.
 * Rückweg `OLY_KAPITAEN_FAKTOREN=alt` (nur Server, compose + .env): dann gelten wieder die Werte vom 16.12.
 */
export function kapitaenFeinFuer(gameState: KapitaenQuelle): boolean {
  return leseSchalter(process.env.OLY_KAPITAEN_FAKTOREN) !== "aus" && gameState?.seasonState?.kapitaenRegel?.faktoren === "fein";
}

export function kapitaenArenaFaktor(disciplineId?: string | null, gleich = false, fein = false): number {
  const json = gleich ? faktorenGleichJson : faktorenJson;
  const neu = gleich && fein && disciplineId ? (faktorenGleichJson.jeDisziplinFein as Record<string, number>)[disciplineId] : undefined;
  if (typeof neu === "number") return neu;
  const je = disciplineId ? (json.jeDisziplin as Record<string, number>)[disciplineId] : undefined;
  return typeof je === "number" ? je : json.standard;
}

export function kapitaenZuschlag(eignung: number | null | undefined, disciplineId?: string | null, gleich = false, fein = false): number {
  return typeof eignung === "number" && Number.isFinite(eignung) && eignung > 0 ? Math.round(eignung * kapitaenArenaFaktor(disciplineId, gleich, fein) * 10) / 10 : 0;
}

/**
 * SICHTBARER Captain-Bonus (Chris 18.12.: „sichtbar sollen immer die 30 % sein, was du im Hintergrund machst, damit es als 30 % wirkt, ist egal“;
 * wiederholt 28.12.). Mit dem Stempel `formkartenStaerke` "neu" steht in JEDER Disziplin und an JEDER Stelle dasselbe: +30 % Stärke.
 * Der Rechenwert je Disziplin (`kapitaen-arena-faktoren-gleich.json`, `kapitaenZuschlag`) bleibt allein im Motor und erscheint nirgends
 * in der Oberfläche (Wächter `tests/einsatz-kapitaen-anzeige.test.ts`).
 */
export const KAPITAEN_ANZEIGE_FAKTOR = 0.3;
export const KAPITAEN_ANZEIGE_TEXT = `+${Math.round(KAPITAEN_ANZEIGE_FAKTOR * 100)} %`;

/** Der eine Text zum Kapitäns-Bonus; `null`, wenn er in diesem Spielstand nicht als fester Anteil wirkt (Regel aus oder alte Kalibrierung). */
export function kapitaenBonusText(gameState: KapitaenQuelle, matchdayId?: string | null): string | null {
  return kapitaenArenaAktiv(gameState) && kapitaenGleichFuer(gameState, matchdayId) ? KAPITAEN_ANZEIGE_TEXT : null;
}

export function kapitaenAnzeigeZuschlag(eignung: number | null | undefined, disciplineId?: string | null, gleich = false): number {
  if (!gleich) return kapitaenZuschlag(eignung, disciplineId, gleich);
  return typeof eignung === "number" && Number.isFinite(eignung) && eignung > 0 ? Math.round(eignung * KAPITAEN_ANZEIGE_FAKTOR * 10) / 10 : 0;
}
