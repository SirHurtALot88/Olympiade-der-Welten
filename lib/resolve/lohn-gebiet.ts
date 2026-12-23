/**
 * REGEL LOHN_GEBIET (21.12., Doku `docs/regeln/lohn-klassen.md` Abschnitt „Lohn je Gebiet“, Zahlen `LOHN_GEBIET` in `lib/contracts/gehaltskurve.ts`, Rechenmodell `/mnt/project-files/gehalt-analyse/lohnregler-gebiet-21-12.md`).
 *
 * Anlass, Chris 21.12.: der Lohn-Hoehe-Regler laeuft je Gebiet (Olympiade, Aurelien, Solmara, Brumeval, Vesperia) mit eigenem Kaderziel (reiche Liga 1 16 bis 17, Liga 2 14 bis 15, bei uns um 14,
 * Brumeval 12 bis 13, Vesperia Liga 2 13); das Lohnniveau reicher Gebiete liegt etwa 20 % hoeher (nicht 1:1 mit dem Geld); der Gehaltsboden der Schwachen sinkt von 0,65 auf 0,40, die Stars bleiben.
 * Mit dem einen Welt-Regler (Stand #2845) verhungerten im Modell die Kader der reichen Liga 1 (von 17 auf 13 bis 14) und Vesperia 2 hatte 51 % der Klubs unter 12.
 *
 * NUR NEUE SPIELE und nur zusammen mit `lohnKlassen` (wie `lohnUnten`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten
 * nie von `alt` auf `neu`. Rueckweg `OLY_LOHN_GEBIET=alt` (ab dem naechsten gewerteten Spieltag; Regler zurueck auf den einen der Welt, Boden 0,65), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 * Abfrage nur `lohnGebietAktivFuer(gameState)` bzw. `lohnGebietWirktFuer` (mit Lohnklassen), nie `process.env` in einem Rechenweg.
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LohnGebiet = "alt" | "neu";

export type LohnGebietWechsel = RegelWechsel<LohnGebiet>;

/** `ursprung: "neu"` = das Spiel wurde als Lohn-Gebiet-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LohnGebietStempel = RegelStempel<LohnGebiet> & { ursprung?: "neu" };

export const LOHN_GEBIET_VORGABE: LohnGebiet = "neu";

const kern = definiereRegelStempel<LohnGebiet>({
  feld: "lohnGebiet",
  envName: "OLY_LOHN_GEBIET",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LOHN_GEBIET_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lohnGebietSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { lohnGebiet?: LohnGebietStempel | null } | null };

/** Wurde dieses Spiel als Lohn-Gebiet-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLohnGebietSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.lohnGebiet?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Lohn-Gebiet-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LohnGebiet {
  return istLohnGebietSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function lohnGebietStempelNachLaden(gameState: Quelle, schalter?: LohnGebiet): LohnGebietStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LohnGebiet> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LohnGebietStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).lohnGebiet;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, lohnGebiet: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.lohnGebiet`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLohnGebiet<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, lohnGebietStempelNachLaden(gameState as Quelle), istLohnGebietSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLohnGebietNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.lohnGebiet) && !istLohnGebietSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function lohnGebietFuer(gameState: Quelle, matchdayId?: string | null): LohnGebiet {
  const stempel = gameState?.seasonState?.lohnGebiet;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LOHN_GEBIET=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function lohnGebietNotbremse(): boolean {
  return schalterGemerkt("lohnGebietNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_LOHN_GEBIET"] ?? process.env["OLY_LOHN_GEBIET"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gelten die Lohn-Gebiet? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function lohnGebietAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || lohnGebietNotbremse()) return false;
  return lohnGebietFuer(gameState, matchdayId) === "neu";
}
