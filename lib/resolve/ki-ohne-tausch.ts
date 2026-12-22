/**
 * REGEL KI_OHNE_TAUSCH (22.12., Doku `docs/regeln/ki-angebote.md`).
 *
 * Chris 22.12.: „TAUSCHEN kann keiner, also es wird nicht spieler a mit spieler b getauscht. Aber Verkauf von KI an Mensch und umgekehrt geht, die Teams sollen alle 200 untereinander handeln!"
 *
 *   "neu"  kein gekoppelter Abgang mehr (`lib/ai/ki-tausch.ts`). Braucht ein KI-Klub fuer einen Kauf Platz im Gehaltsrahmen oder im Kader, verkauft er vorher normal an einen dritten
 *          Klub gegen Abloese (`lib/ai/ki-verkauf-vor-kauf.ts`), findet sich keiner, kauft er nicht
 *   "alt"  wie vorher: KI-Tausch Spieler gegen Spieler
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel" (`stempleKiOhneTauschNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_TAUSCH=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `kiOhneTauschAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiOhneTausch = "alt" | "neu";

export type KiOhneTauschWechsel = RegelWechsel<KiOhneTausch>;

/** `ursprung: "neu"` = das Spiel wurde ohne Tausch angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiOhneTauschStempel = RegelStempel<KiOhneTausch> & { ursprung?: "neu" };

export const KI_OHNE_TAUSCH_VORGABE: KiOhneTausch = "neu";

const kern = definiereRegelStempel<KiOhneTausch>({
  feld: "kiOhneTausch",
  envName: "OLY_KI_TAUSCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_OHNE_TAUSCH_VORGABE,
});

/** Ohne Tausch gibt kein KI-Klub einen Spieler ab, wenn er dadurch unter so viele Spieler faellt. */
export const OHNE_TAUSCH_MINDESTKADER = 12;

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiOhneTauschSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiOhneTausch?: KiOhneTauschStempel | null } | null };

function istOhneTauschSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiOhneTausch?.ursprung === "neu";
}

/** Ein Spiel, das nie ohne Tausch angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiOhneTausch {
  return istOhneTauschSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiOhneTauschStempelNachLaden(gameState: Quelle, schalter?: KiOhneTausch): KiOhneTauschStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiOhneTausch> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiOhneTauschStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiOhneTausch;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiOhneTausch: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiOhneTausch<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiOhneTauschStempelNachLaden(gameState as Quelle), istOhneTauschSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiOhneTauschNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiOhneTausch) && !istOhneTauschSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiOhneTauschFuer(gameState: Quelle, matchdayId?: string | null): KiOhneTausch {
  const stempel = gameState?.seasonState?.kiOhneTausch;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Regel „kein Tausch" in diesem Spielstand? */
export function kiOhneTauschAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && kiOhneTauschFuer(gameState as Quelle, matchdayId) === "neu";
}
