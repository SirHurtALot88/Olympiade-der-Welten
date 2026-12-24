/**
 * REGEL GEHALTS-NACHLASS (24.12.; Doku `docs/regeln/gehalts-nachlass.md`, Rechnung `lib/contracts/gehalts-nachlass.ts`).
 *
 * Chris 24.12.: „die abschläge für passende gehälter sind zu gering, in der realität ist da mehr drin da hole ich beim FM mehr raus wenn n spieler
 * bock hat zu mir zu kommen“. `neu`: wer zum Klub passt (Fit, Ruf, Stammplatz), gibt beim Gehalt bis zu 25 % nach (Mensch wie KI).
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleGehaltsNachlassNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort
 * und schalten NIE von `alt` auf `neu`. Nachtraeglich vor Spieltag 1: `scripts/regel-einschalten.ts`.
 * Rueckweg `OLY_GEHALTS_NACHLASS=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.gehaltsNachlass`); jede Rechenstelle fragt `gehaltsNachlassAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GehaltsNachlass = "alt" | "neu";

export type GehaltsNachlassWechsel = RegelWechsel<GehaltsNachlass>;

/** `ursprung: "neu"` = das Spiel wurde als Gehaltsnachlass-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type GehaltsNachlassStempel = RegelStempel<GehaltsNachlass> & { ursprung?: "neu" };

export const GEHALTS_NACHLASS_VORGABE: GehaltsNachlass = "neu";

const kern = definiereRegelStempel<GehaltsNachlass>({
  feld: "gehaltsNachlass",
  envName: "OLY_GEHALTS_NACHLASS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALTS_NACHLASS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltsNachlassSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { gehaltsNachlass?: GehaltsNachlassStempel | null } | null };

/** Wurde dieses Spiel als Gehaltsnachlass-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istGehaltsNachlassSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.gehaltsNachlass?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Gehaltsnachlass-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): GehaltsNachlass {
  return istGehaltsNachlassSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function gehaltsNachlassStempelNachLaden(gameState: Quelle, schalter?: GehaltsNachlass): GehaltsNachlassStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GehaltsNachlass> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GehaltsNachlassStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).gehaltsNachlass;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gehaltsNachlass: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.gehaltsNachlass`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGehaltsNachlass<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gehaltsNachlassStempelNachLaden(gameState as Quelle), istGehaltsNachlassSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGehaltsNachlassNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.gehaltsNachlass) && !istGehaltsNachlassSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function gehaltsNachlassFuer(gameState: Quelle, matchdayId?: string | null): GehaltsNachlass {
  const stempel = gameState?.seasonState?.gehaltsNachlass;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GEHALTS_NACHLASS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gehaltsNachlassNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEHALTS_NACHLASS"] ?? process.env["OLY_GEHALTS_NACHLASS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt ein Spieler, der zum Klub will, beim Gehalt nach? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function gehaltsNachlassAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gehaltsNachlassNotbremse()) return false;
  return gehaltsNachlassFuer(gameState, matchdayId) === "neu";
}
