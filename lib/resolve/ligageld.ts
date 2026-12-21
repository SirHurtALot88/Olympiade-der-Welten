/**
 * REGEL LIGAGELD (20.12., Gehaltskonzept Schritt 1 und 1b, Doku `docs/regeln/ligageld.md`, Konzept `transferwelt/gehalt-ligageld-fable-20-12.md` 15.4 bis 15.9).
 *
 * Anlass, Chris 20.12.: Das Geld einer Liga soll an der Weltwirtschaft und am Kontinent haengen, nicht an den Gehaeltern; die Gehaelter stellen sich dann darauf ein. Der
 * Sponsor-Topf bekommt dafuer einen Partner, das Ligageld (unser TV-Geld): Sockel 50 % gleich fuer alle Klubs der Liga, der Rest als Preisgeld am Saisonende nach dem in dieser
 * Saison erreichten Platz (Platz 1 = 3 x Platz 20), Liga 2 bekommt die Haelfte von Liga 1 ("mach 2:1"), kein Fallschirm, keine Aufsteiger-Hilfe ("wie in echt halt, da gibts ja
 * auch keine Extrahilfe, soll fair bleiben"), keine harten Deckel. Dazu die Linien der Luxusabgabe: 1,15 und 1,35 vom Median (Schritt 1b). Rechnung `lib/sponsors/ligageld-modell.ts`.
 *
 * NUR NEUE SPIELE (Chris 20.12.: "ich will das mal ingame testen"): Mit den heutigen Kadern und Startbudgets schrumpft Liga 2 unter dem neuen Geld auf rund 10,7 Spieler
 * (Konzept 15.9, Lehre 4). Deshalb stempelt NUR der Weg "neues Spiel" (`stempleLigageldNeuesSpiel`) den Wert `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert der
 * Vorsaison fort (`stempleLigageld`) und schalten NIE von `alt` auf `neu`. Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`. Der Rueckweg `OLY_LIGAGELD=alt`
 * schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck; `neu` danach holt es zurueck (Gebuchtes behaelt seinen Wert).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.ligageld`); die Funktion `ligageldFuer(gameState)` ist die einzige
 * Abfrage (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LIGAGELD` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: wie "alt" (Ligageld und Linien wirken nur ueber den Stempel, gebuchte Spieltage behalten ihren Wert)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Ligageld = "alt" | "neu";

export type LigageldWechsel = RegelWechsel<Ligageld>;

/** `ursprung: "neu"` = das Spiel wurde als Ligageld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LigageldStempel = RegelStempel<Ligageld> & { ursprung?: "neu" };

export const LIGAGELD_VORGABE: Ligageld = "neu";

/** Linien der Luxusabgabe (Schritt 1b): Median x 1,15 und Median x 1,35 (heute 1,00 und 1,15). */
export const APRON_LINE_1_MEDIAN_FACTOR_LIGAGELD = 1.15;
export const APRON_LINE_2_MEDIAN_FACTOR_LIGAGELD = 1.35;

const kern = definiereRegelStempel<Ligageld>({
  feld: "ligageld",
  envName: "OLY_LIGAGELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LIGAGELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ligageldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ligageld?: LigageldStempel | null } | null };

/** Wurde dieses Spiel als Ligageld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLigageldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ligageld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ligageld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Ligageld {
  return istLigageldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function ligageldStempelNachLaden(gameState: Quelle, schalter?: Ligageld): LigageldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Ligageld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LigageldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ligageld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ligageld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.ligageld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLigageld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, ligageldStempelNachLaden(gameState as Quelle), istLigageldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLigageldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.ligageld) && !istLigageldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function ligageldFuer(gameState: Quelle, matchdayId?: string | null): Ligageld {
  const stempel = gameState?.seasonState?.ligageld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
