/**
 * REGEL KAEUFER_EINSTIEG (22.12., Doku `docs/regeln/kaeufer-einstieg.md`).
 *
 * PM-Auftrag, 22.12.: die KI-Kaeufer zahlen fuer Ergaenzungsspieler bis zum 1,7-fachen des Richtpreises, das ist zu viel. Ein Klub soll etwa zum Richtpreis einsteigen und nur in der
 * Verhandlung nach oben gehen, je nachdem wie dringend er den Spieler braucht; keine feste Obergrenze, eine weiche Bremse; bei Stars und bei Konkurrenz bleiben die hohen Preise.
 *
 * Wirkung: `lib/ai/kaeufer-einstieg.ts` (auf die fertigen Gebote in `kaeufer-gebot.ts`).
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `mehrWechsel`). Rueckweg `OLY_KAEUFER_EINSTIEG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `kaeuferEinstiegAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaeuferEinstieg = "alt" | "neu";

export type KaeuferEinstiegWechsel = RegelWechsel<KaeuferEinstieg>;

/** `ursprung: "neu"` = das Spiel wurde als Wichtigkeits-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaeuferEinstiegStempel = RegelStempel<KaeuferEinstieg> & { ursprung?: "neu" };

export const KAEUFER_EINSTIEG_VORGABE: KaeuferEinstieg = "neu";

const kern = definiereRegelStempel<KaeuferEinstieg>({
  feld: "kaeuferEinstieg",
  envName: "OLY_KAEUFER_EINSTIEG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAEUFER_EINSTIEG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaeuferEinstiegSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaeuferEinstieg?: KaeuferEinstiegStempel | null } | null };

/** Wurde dieses Spiel als Wichtigkeits-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaeuferEinstiegSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaeuferEinstieg?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Wichtigkeits-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaeuferEinstieg {
  return istKaeuferEinstiegSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaeuferEinstiegStempelNachLaden(gameState: Quelle, schalter?: KaeuferEinstieg): KaeuferEinstiegStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaeuferEinstieg> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaeuferEinstiegStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaeuferEinstieg;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaeuferEinstieg: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaeuferEinstieg`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaeuferEinstieg<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaeuferEinstiegStempelNachLaden(gameState as Quelle), istKaeuferEinstiegSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaeuferEinstiegNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaeuferEinstieg) && !istKaeuferEinstiegSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaeuferEinstiegFuer(gameState: Quelle, matchdayId?: string | null): KaeuferEinstieg {
  const stempel = gameState?.seasonState?.kaeuferEinstieg;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KAEUFER_EINSTIEG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaeuferEinstiegNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KAEUFER_EINSTIEG"] ?? process.env["OLY_KAEUFER_EINSTIEG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaeuferEinstiegAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaeuferEinstiegNotbremse()) return false;
  return kaeuferEinstiegFuer(gameState, matchdayId) === "neu";
}

