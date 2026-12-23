/**
 * REGEL MARKTWERT_NEBEL (21.12., Doku `docs/regeln/marktwert.md` Abschnitt „Wunderkinder verschleiern“, Zahlen `MW_ZAHLEN.bekanntheit` und `lib/marktwert/marktwert-anzeige.ts`).
 *
 * Anlass, Chris 21.12.: Ein 18-Jaehriger mit sehr hohem Potenzial und 55 Mio. Marktwert faellt jedem sofort auf, ohne dass man ihn scoutet. Zwei Dinge verschleiern ihn:
 *   1. Der Zukunftsaufschlag haengt an der BEKANNTHEIT (Einsaetze, gezeigte Leistung, Ruf): ohne Einsaetze fast x1,0, ueber etwa 1 bis 2 Saisons waechst er auf den vollen Wert.
 *   2. FREMDE Spieler zeigen den Marktwert wieder als SPANNE je Scouting-Stufe (±20/10/7/4 %, der wahre Wert nie in der Mitte, sehr junge Ungescoutete breiter); eigene Spieler exakt.
 * Der echte Marktwert (Abloese, Draft, Kaufpreise) bleibt intern und genau; nur Anzeige und Bekanntheit sind verschleiert. Gehalt, Lohnklasse und Leistungswert merken nichts.
 *
 * NUR NEUE SPIELE (wie `marktwertAufschlag`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_MARKTWERT_NEBEL=alt` (ab dem naechsten gewerteten Spieltag; die Spanne in der Anzeige folgt sofort dem Stempel), Notbremse `alt-sofort` (sofort fuer jeden Spielstand). Abfrage nur
 * `marktwertNebelAktivFuer(gameState)`, nie `process.env` in einem Rechenweg. Ohne Marktwert-Modell (`marktwertModell` alt) gibt es keinen Marktwert und damit keinen Nebel.
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarktwertNebel = "alt" | "neu";

export type MarktwertNebelWechsel = RegelWechsel<MarktwertNebel>;

/** `ursprung: "neu"` = das Spiel wurde als Marktwert-Nebel-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type MarktwertNebelStempel = RegelStempel<MarktwertNebel> & { ursprung?: "neu" };

export const MARKTWERT_NEBEL_VORGABE: MarktwertNebel = "neu";

const kern = definiereRegelStempel<MarktwertNebel>({
  feld: "marktwertNebel",
  envName: "OLY_MARKTWERT_NEBEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKTWERT_NEBEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marktwertNebelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { marktwertNebel?: MarktwertNebelStempel | null } | null };

/** Wurde dieses Spiel als Marktwert-Nebel-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istMarktwertNebelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.marktwertNebel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Marktwert-Nebel-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MarktwertNebel {
  return istMarktwertNebelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function marktwertNebelStempelNachLaden(gameState: Quelle, schalter?: MarktwertNebel): MarktwertNebelStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MarktwertNebel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MarktwertNebelStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).marktwertNebel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertNebel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.marktwertNebel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMarktwertNebel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, marktwertNebelStempelNachLaden(gameState as Quelle), istMarktwertNebelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMarktwertNebelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.marktwertNebel) && !istMarktwertNebelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function marktwertNebelFuer(gameState: Quelle, matchdayId?: string | null): MarktwertNebel {
  const stempel = gameState?.seasonState?.marktwertNebel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_MARKTWERT_NEBEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function marktwertNebelNotbremse(): boolean {
  return schalterGemerkt("marktwertNebelNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_MARKTWERT_NEBEL"] ?? process.env["OLY_MARKTWERT_NEBEL"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gilt der Marktwert-Nebel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function marktwertNebelAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || marktwertNebelNotbremse()) return false;
  return marktwertNebelFuer(gameState, matchdayId) === "neu";
}
