/**
 * REGEL KARRIERE_ENDE (21.12., Konzept `/mnt/project-files/alter/konzept.md` Abschnitt 8, Saisonende-Uebersicht `/mnt/project-files/abnahme/saisonende-uebersicht-21-12/bericht.md`, Scheibe A4).
 *
 * Anlass, Chris 21.12.: Spieler sollen ihr Karriereende erreichen und als neues Leben (gleicher Name, „Leben 2“) mit 18 zurueckkommen. Der Charakter entscheidet am Spieltag 10, ob er
 * noch ein Jahr dranhaengt; es gibt kein festes Hoechstalter, nur eine mit jedem Zusatzjahr sinkende Chance (Grundsatz keine Hardcaps). Das Wort ist ueberall „Karriereende“, nicht
 * „aufhoeren“ oder „Ruecktritt“. Die Logik steht in `lib/alter/karriere-ende.ts`, dieser Stempel schaltet sie.
 *
 *   "neu"  Entscheidung am Spieltag 10, Karriereende zum Saisonende (Vertrag endet ohne Zahlung), Wiedergeburt mit 18 zum Saisonwechsel (nur mit `alterRegel` = "neu")
 *   "alt"  kein Karriereende: Spieler bleiben, wie sie sind (die Daten bleiben liegen)
 *
 * NUR NEUE SPIELE (Messregel: die Zahl der Karriereenden je Saison ist noch nicht im Rechenmodell geprueft): wie bei den Lohnklassen stempelt NUR der Weg „neues Spiel“
 * (`stempleKarriereEndeNeuesSpiel`) den Wert `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert der Vorsaison fort (`stempleKarriereEnde`) und schalten NIE von `alt` auf `neu`.
 * Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`. Der Rueckweg `OLY_KARRIERE_ENDE=alt` schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.karriereEnde`); `karriereEndeFuer(gameState)` ist die einzige Abfrage
 * (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KARRIERE_ENDE` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: keine Entscheidung, kein Karriereende, keine Wiedergeburt mehr (schon gebuchte Wiedergeburten bleiben)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KarriereEnde = "alt" | "neu";

export type KarriereEndeWechsel = RegelWechsel<KarriereEnde>;

/** `ursprung: "neu"` = das Spiel wurde mit Karriereenden angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KarriereEndeStempel = RegelStempel<KarriereEnde> & { ursprung?: "neu" };

export const KARRIERE_ENDE_VORGABE: KarriereEnde = "neu";

const kern = definiereRegelStempel<KarriereEnde>({
  feld: "karriereEnde",
  envName: "OLY_KARRIERE_ENDE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KARRIERE_ENDE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const karriereEndeSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { karriereEnde?: KarriereEndeStempel | null } | null };

/** Wurde dieses Spiel mit Karriereenden angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKarriereEndeSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.karriereEnde?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Karriereenden angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KarriereEnde {
  return istKarriereEndeSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function karriereEndeStempelNachLaden(gameState: Quelle, schalter?: KarriereEnde): KarriereEndeStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KarriereEnde> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KarriereEndeStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).karriereEnde;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, karriereEnde: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.karriereEnde`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKarriereEnde<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, karriereEndeStempelNachLaden(gameState as Quelle), istKarriereEndeSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleKarriereEndeNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleKarriereEnde(gameState);
  const schonAlt = Boolean(gameState.seasonState.karriereEnde) && !istKarriereEndeSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function karriereEndeFuer(gameState: Quelle, matchdayId?: string | null): KarriereEnde {
  const stempel = gameState?.seasonState?.karriereEnde;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KARRIERE_ENDE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function karriereEndeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KARRIERE_ENDE"] ?? process.env["OLY_KARRIERE_ENDE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt das Karriereende? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function karriereEndeAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || karriereEndeNotbremse()) return false;
  return karriereEndeFuer(gameState, matchdayId) === "neu";
}
