/**
 * REGEL PLATZ_LEISTUNG (22.12., Doku `docs/regeln/wertung-spieler.md`, Abschnitt „Platz und Medaillen“): der Platz eines
 * Spielers in der Disziplin (`rankInDiscipline`, daraus Medaillen, Top 10, MVP) folgt den gebuchten Player Points, nicht mehr
 * der Wertung VOR der Simulation (`finalPlayerScore`).
 *
 * Anlass (22.12., gefunden beim Bau der Leistungsseite, PM-Entscheidung): in Arena-Disziplinen wich der Platz in den meisten
 * Zeilen von dem ab, was wirklich geholt und gebucht wurde.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `gehaltPuffer`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`. Gebuchte Spieltage werden nicht umgerechnet.
 * Rückweg `OLY_PLATZ_LEISTUNG=alt` (ab dem nächsten gewerteten Spieltag).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolveAwardedPlayerPoints } from "@/lib/foundation/player-points-total";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PlatzLeistung = "alt" | "neu";

export type PlatzLeistungWechsel = RegelWechsel<PlatzLeistung>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type PlatzLeistungStempel = RegelStempel<PlatzLeistung> & { ursprung?: "neu" };

export const PLATZ_LEISTUNG_VORGABE: PlatzLeistung = "neu";

const kern = definiereRegelStempel<PlatzLeistung>({
  feld: "platzLeistung",
  envName: "OLY_PLATZ_LEISTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PLATZ_LEISTUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const platzLeistungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { platzLeistung?: PlatzLeistungStempel | null } | null };

function istPlatzLeistungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.platzLeistung?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): PlatzLeistung {
  return istPlatzLeistungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function platzLeistungStempelNachLaden(gameState: Quelle, schalter?: PlatzLeistung): PlatzLeistungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<PlatzLeistung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: PlatzLeistungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).platzLeistung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, platzLeistung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stemplePlatzLeistung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, platzLeistungStempelNachLaden(gameState as Quelle), istPlatzLeistungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stemplePlatzLeistungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.platzLeistung) && !istPlatzLeistungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function platzLeistungFuer(gameState: Quelle, matchdayId?: string | null): PlatzLeistung {
  const stempel = gameState?.seasonState?.platzLeistung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

export type PlatzZeile = {
  playerId: string;
  pointsAwarded?: number | null;
  mutatorPpsBonus?: number | null;
  finalPlayerScore: number;
};

/**
 * Die Reihenfolge einer Disziplin nach dem, was gebucht wird (Anteil plus Mutator, dieselbe Zahl wie im Ledger). Jeder Platz
 * wird genau einmal vergeben, damit die Zahl der Medaillen und Top-10-Plätze gleich bleibt. Bei gleichen PP entscheidet
 * 1. der ungerundete Arena-Wert vor Tagesanker (`vorAnker`, falls vorhanden), 2. die Wertung vor der Simulation,
 * 3. die Spieler-Kennung (nur damit die Rechnung wiederholbar ist).
 */
export function ordneNachGebuchterLeistung<T extends PlatzZeile>(zeilen: readonly T[], vorAnker?: ReadonlyMap<string, number> | null): T[] {
  const gebucht = (z: T) => resolveAwardedPlayerPoints({ pointsAwarded: z.pointsAwarded, mutatorPpsBonus: z.mutatorPpsBonus }) ?? 0;
  const fein = (z: T) => vorAnker?.get(z.playerId) ?? 0;
  return [...zeilen].sort(
    (a, b) =>
      gebucht(b) - gebucht(a) ||
      fein(b) - fein(a) ||
      b.finalPlayerScore - a.finalPlayerScore ||
      (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0),
  );
}
