/**
 * REGEL ARENA_SPREIZUNG (24.12., Scheibe 7 des Gesamtpakets Wirtschaft, Doku `docs/regeln/arena-start-spreizung.md`): Stadion und Start-Fanbasis
 * liegen zum Start weiter auseinander. "neu" waehlt die Spalte `weit` der Start-Tabelle (`data/source/team-arena-start.json`) und den Massstab 2,5
 * (`ARENA_MASSSTAB_WEIT` in `lib/arena/arena-modell.ts`), den der Arena-Stand beim Anlegen mitbekommt; "alt" ist die Tabelle vom 18.12. im Massstab 1.
 * Ohne Start-Tabelle (`OLY_ARENA_START=alt`) wird die Formel im selben Massstab gerechnet.
 *
 * ANLASS, Chris am 24.12.: groessere Unterschiede bei Arenagroesse und Fanbasis zum Start.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" stempelt `neu` (mit `ursprung`); Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie
 * von `alt` auf `neu`. Ein schon gespeicherter Arena-Stand aendert sich nie. Rueckweg `OLY_ARENA_SPREIZUNG=alt`.
 * Abfrage nur `arenaSpreizungFuer(gameState)`. Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ArenaSpreizung = "alt" | "neu";

export type ArenaSpreizungWechsel = RegelWechsel<ArenaSpreizung>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type ArenaSpreizungStempel = RegelStempel<ArenaSpreizung> & { ursprung?: "neu" };

export const ARENA_SPREIZUNG_VORGABE: ArenaSpreizung = "neu";

const kern = definiereRegelStempel<ArenaSpreizung>({
  feld: "arenaSpreizung",
  envName: "OLY_ARENA_SPREIZUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ARENA_SPREIZUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const arenaSpreizungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { arenaSpreizung?: ArenaSpreizungStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istSpreizungSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.arenaSpreizung?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): ArenaSpreizung => (istSpreizungSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function arenaSpreizungStempelNachLaden(gameState: Quelle, schalter?: ArenaSpreizung): ArenaSpreizungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<ArenaSpreizung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = gameState.seasonState.arenaSpreizung;
  const neu: ArenaSpreizungStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, arenaSpreizung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.arenaSpreizung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleArenaSpreizung<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, arenaSpreizungStempelNachLaden(gameState as Quelle), istSpreizungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleArenaSpreizungNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.arenaSpreizung) && !istSpreizungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function arenaSpreizungFuer(gameState: Quelle, matchdayId?: string | null): ArenaSpreizung {
  const stempel = gameState?.seasonState?.arenaSpreizung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
