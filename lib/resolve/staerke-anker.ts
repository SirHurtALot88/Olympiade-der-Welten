/**
 * STÄRKE-ANKER (Chris, 20.12., gestreckt 21.12.): der Maßstab der Anzeige „Stärke“ im Spielerprofil. Reine Anzeige, keine Wertung.
 *
 * Stärke = Mittel der zwölf Attribute, gemessen an allen Spielern der Welt. Weil kein Spieler in allen Attributen 100 hat, käme das rohe
 * Mittel (Welt: Mitte 51, p10 40, p90 60, Bester 75) sonst nie in die Nähe von 100.
 *
 * Fassung „gestreckt“ (21.12., Anker mit `knoten`): rangtreue, stückweise lineare Streckung nach oben UND unten. Die Mitte bleibt bei 60, die
 * breite Mitte wird etwa doppelt so steil (p25 → 50, p75 → 70, p10 → 40, p90 → 80), die Ränder laufen flacher aus (Schwächster → 6,
 * Bester → 98). Oberhalb des Besten geht es linear auf 100 beim echten Schnitt 78 (absolute Grenze, 22.12.), mehr zeigt niemand. Rang und Abstand der Spieler untereinander bleiben, nur die Skala
 * ist anders; Attribute, Training, Eignung und Marktwert merken nichts davon. `OLY_STAERKE_SKALA=alt` stempelt wieder die alte, lineare
 * Fassung (Mitte 60, Bester 100, ohne Knoten).
 *
 * Der Anker wird EINMAL gemessen (neues Spiel bzw. beim ersten Laden eines alten Spielstands) und steht dann im Spielstand
 * (`seasonState.staerkeAnker`); er wandert nicht mit jeder Saison mit, sonst wären Stärken über die Jahre nicht vergleichbar.
 * Ein Spielstand ohne Anker wird für die Anzeige im Speicher gemessen (gleiches Ergebnis wie beim Stempeln), ohne zu schreiben.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { attributSkalaAktivFuer } from "@/lib/resolve/attribut-skala";

export const STAERKE_ANKER_MITTE = 60;
export const STAERKE_ANKER_BESTER = 100;
/** ABSOLUTE GRENZE (Chris, 22.12.: „78 ist im AVG die absolute grenze“): dieser echte Schnitt ist in der Anzeige 100, mehr zeigt niemand. */
export const STAERKE_GRENZE_SCHNITT = 78;
export const STAERKE_ANZEIGE_MAX = 100;

/** Stellen der Welt (Anteil der Spieler darunter), an denen die Knoten gemessen werden: Schwächster, p1, p10, p25, Mitte, p75, p90, p99, Bester. */
export const STAERKE_KNOTEN_ANTEILE = [0, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 1] as const;
/** Stärke, die der Spieler an der jeweiligen Stelle bekommt (gleiche Reihenfolge wie `STAERKE_KNOTEN_ANTEILE`). */
export const STAERKE_KNOTEN_ZIELE = [6, 24, 40, 50, 60, 70, 80, 90, 98] as const;

export type StaerkeAnker = NonNullable<NonNullable<GameState["seasonState"]>["staerkeAnker"]>;

const ATTRIBUTE = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"] as const;

/** Mittel der zwölf Attribute (ohne Größe); `null`, wenn ein Wert fehlt. */
export function mittelDerZwoelfAttribute(player: Pick<Player, "attributeSheetStats">): number | null {
  const stats = player.attributeSheetStats as Partial<Record<(typeof ATTRIBUTE)[number], number>> | undefined;
  if (!stats) return null;
  let summe = 0;
  for (const attribut of ATTRIBUTE) {
    const w = stats[attribut];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    summe += w;
  }
  return summe / ATTRIBUTE.length;
}

/** Wert an einem Anteil der sortierten Liste (linear zwischen Nachbarn). */
function anteilWert(sortiert: readonly number[], anteil: number): number {
  const pos = anteil * (sortiert.length - 1);
  const unten = Math.floor(pos);
  const oben = Math.min(sortiert.length - 1, unten + 1);
  return sortiert[unten]! + (sortiert[oben]! - sortiert[unten]!) * (pos - unten);
}

/** Schalter der Anzeige: `OLY_STAERKE_SKALA=alt` bleibt bei der linearen Fassung (nur beim Stempeln und Messen gelesen, nie in der Rechnung). */
function streckungAn(): boolean {
  return process.env.OLY_STAERKE_SKALA !== "alt";
}

/** Misst den Anker an allen Spielern; `null` ohne Spreizung (weniger als zwei Spieler oder alle gleich). Rein. */
export function messeStaerkeAnker(gameState: Pick<GameState, "players" | "season">, optionen: { streckung?: boolean } = {}): StaerkeAnker | null {
  const mittel: number[] = [];
  for (const player of gameState.players ?? []) {
    const m = mittelDerZwoelfAttribute(player);
    if (m != null) mittel.push(m);
  }
  if (mittel.length < 2) return null;
  mittel.sort((a, b) => a - b);
  const mitte = mittel.length / 2;
  const median = Number.isInteger(mitte) ? (mittel[mitte - 1]! + mittel[mitte]!) / 2 : mittel[Math.floor(mitte)]!;
  const best = mittel[mittel.length - 1]!;
  if (!(best > median)) return null;
  const anker: StaerkeAnker = { gemessenIn: gameState.season?.id ?? null, median, best, anzahl: mittel.length };
  if (attributSkalaAktivFuer(gameState as never)) {
    // ATTRIBUT-SKALA (21.12.): die Attribute selbst sind schon gestreckt (Ziele wie die Knoten unten), die Anzeige darf nicht ein zweites Mal strecken: Identitaet.
    anker.knoten = [...STAERKE_KNOTEN_ZIELE];
  } else if (optionen.streckung ?? streckungAn()) {
    const knoten = STAERKE_KNOTEN_ANTEILE.map((a) => anteilWert(mittel, a));
    if (knotenGueltig(knoten)) anker.knoten = knoten;
  }
  return anker;
}

/** Knoten müssen streng wachsen (sonst wäre die Streckung nicht rangtreu); die Mitte muss der Median sein. */
function knotenGueltig(knoten: readonly number[] | undefined | null): knoten is number[] {
  if (!knoten || knoten.length !== STAERKE_KNOTEN_ZIELE.length) return false;
  for (let i = 0; i < knoten.length; i++) {
    if (!Number.isFinite(knoten[i])) return false;
    if (i > 0 && !(knoten[i]! > knoten[i - 1]!)) return false;
  }
  return true;
}

/**
 * LADE-MIGRATION und NEUES SPIEL: legt den Anker einmal ab; ein vorhandener bleibt unverändert. Rein und idempotent.
 * Einzige Ausnahme (21.12.): ein Anker der alten, linearen Fassung (ohne `knoten`) wird einmal neu gemessen, damit auch laufende Spielstände
 * die gestreckte Skala bekommen (reine Anzeige); mit `OLY_STAERKE_SKALA=alt` bleibt er, wie er ist.
 */
export function stempleStaerkeAnker<T extends Pick<GameState, "players" | "season" | "seasonState">>(gameState: T): T {
  if (!gameState.seasonState) return gameState;
  const vorhanden = gameState.seasonState.staerkeAnker;
  if (vorhanden && (vorhanden.knoten || !streckungAn())) return gameState;
  const anker = messeStaerkeAnker(gameState);
  if (vorhanden && !anker?.knoten) return gameState;
  if (!anker) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, staerkeAnker: anker } };
}

const SPEICHER = new WeakMap<object, StaerkeAnker | null>();

/** Der Anker der Anzeige: der gespeicherte, sonst einmal im Speicher gemessen. `null` ohne Spreizung. */
export function staerkeAnkerFuer(gameState: Pick<GameState, "players" | "season" | "seasonState">): StaerkeAnker | null {
  const gespeichert = gameState.seasonState?.staerkeAnker;
  if (gespeichert) return gespeichert;
  if (SPEICHER.has(gameState)) return SPEICHER.get(gameState) ?? null;
  const gemessen = messeStaerkeAnker(gameState);
  SPEICHER.set(gameState, gemessen);
  return gemessen;
}

/**
 * Rohmittel auf die Skala der Stärke. Mit Knoten (gestreckte Fassung): stückweise linear durch die Knoten, unterhalb des Schwächsten mit der
 * Steigung des Randstücks weiter. Oberhalb des Besten linear auf 100 beim Schnitt `STAERKE_GRENZE_SCHNITT`. Ohne Knoten (alte Fassung):
 * Mitte 60, Bester 100, linear. Nach oben immer bei 100 zu Ende (22.12.).
 */
export function staerkeAufSkala(roh: number, anker: Pick<StaerkeAnker, "median" | "best"> & { knoten?: readonly number[] | null }): number {
  return Math.min(STAERKE_ANZEIGE_MAX, ungekappt(roh, anker));
}

function ungekappt(roh: number, anker: Pick<StaerkeAnker, "median" | "best"> & { knoten?: readonly number[] | null }): number {
  const knoten = anker.knoten;
  if (knotenGueltig(knoten)) {
    const z = STAERKE_KNOTEN_ZIELE;
    const n = knoten.length;
    const bester = knoten[n - 1]!;
    if (roh > bester && bester < STAERKE_GRENZE_SCHNITT) {
      return z[n - 1]! + ((roh - bester) * (STAERKE_ANZEIGE_MAX - z[n - 1]!)) / (STAERKE_GRENZE_SCHNITT - bester);
    }
    // Stück suchen: i ist das untere Ende; außerhalb zählt das Randstück
    let i = 0;
    if (roh >= bester) i = n - 2;
    else if (roh > knoten[0]!) while (i < n - 2 && roh >= knoten[i + 1]!) i++;
    return z[i]! + ((roh - knoten[i]!) * (z[i + 1]! - z[i]!)) / (knoten[i + 1]! - knoten[i]!);
  }
  return STAERKE_ANKER_MITTE + ((roh - anker.median) * (STAERKE_ANKER_BESTER - STAERKE_ANKER_MITTE)) / (anker.best - anker.median);
}
