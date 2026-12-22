/**
 * REGEL NORMALPREIS (22.12., Doku `docs/regeln/normal-preis.md`).
 *
 * Chris, 22.12.: „normal müssten andere den MW zahlen, deswegen ist es ja der Marktwert“ und „ein auslaufender Vertrag muss den Preis deutlicher drücken“.
 * Zwischen Klubs ist der „Verkaufswert heute“ der laufende Marktwert mal Vertragslage (ab zwei Saisons Rest voll, Beginn letztes Jahr 75 %, Saisonmitte 50 %); die KI zahlt im letzten
 * Vertragsjahr kaum mehr, und wichtige Spieler haben einen Aufschlag auf den Marktwert. Wirkung: `lib/market/abloese-modell.ts`, `angebot-preis.ts`, `lib/ai/kaeufer-gebot.ts`, Ausland.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `mehrWechsel`). Rueckweg `OLY_NORMALPREIS=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `normalPreisAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type NormalPreis = "alt" | "neu";

export type NormalPreisWechsel = RegelWechsel<NormalPreis>;

/** `ursprung: "neu"` = das Spiel wurde als Normalpreis-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type NormalPreisStempel = RegelStempel<NormalPreis> & { ursprung?: "neu" };

export const NORMAL_PREIS_VORGABE: NormalPreis = "neu";

const kern = definiereRegelStempel<NormalPreis>({
  feld: "normalPreis",
  envName: "OLY_NORMALPREIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: NORMAL_PREIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const normalPreisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { normalPreis?: NormalPreisStempel | null } | null };

/** Wurde dieses Spiel als Normalpreis-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istNormalPreisSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.normalPreis?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Normalpreis-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): NormalPreis {
  return istNormalPreisSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function normalPreisStempelNachLaden(gameState: Quelle, schalter?: NormalPreis): NormalPreisStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<NormalPreis> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: NormalPreisStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).normalPreis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, normalPreis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.normalPreis`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleNormalPreis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, normalPreisStempelNachLaden(gameState as Quelle), istNormalPreisSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleNormalPreisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.normalPreis) && !istNormalPreisSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function normalPreisFuer(gameState: Quelle, matchdayId?: string | null): NormalPreis {
  const stempel = gameState?.seasonState?.normalPreis;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_NORMALPREIS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function normalPreisNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_NORMALPREIS"] ?? process.env["OLY_NORMALPREIS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function normalPreisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || normalPreisNotbremse()) return false;
  return normalPreisFuer(gameState, matchdayId) === "neu";
}

