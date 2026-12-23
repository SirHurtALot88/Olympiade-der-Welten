/**
 * REGEL LOHNKLASSEN (20.12., Gehaltskonzept Schritt 4, Doku `docs/regeln/lohn-klassen.md`, Konzept `transferwelt/gehalt-ligageld-fable-20-12.md` Abschnitt 4 und 15.4 bis 15.9).
 *
 * Anlass, Chris 20.12. ("versuch das mal zu balancen ... ich will das mal ingame testen"): die feste Gehaltskurve (Stempel `gehaltskurve`) wird beweglich. Alle Spieler der Welt
 * bilden nach Marktwert vier Leistungsklassen; jede hat ein Lohnniveau, das sich je Saison hoechstens 4 % bewegt (Angebot und Nachfrage der Arbeitgeber), dazu eine weiche Bremse
 * von 4 % zurueck zur Mitte. Startwerte sind die heutige Gehaltskurve. Keine zweite Kurve: die Rechenstelle bleibt `gehaltskurveFaktorFuer` in `lib/contracts/gehaltskurve.ts`.
 * Gleich fuer alle 200 Klubs (die 40 im Spielstand und die 160 im Ausland), keine harten Deckel (Grundsatz Chris 20.12.).
 *
 * NUR NEUE SPIELE (Chris 20.12.: "ich will das mal ingame testen"): wie beim Ligageld stempelt NUR der Weg "neues Spiel" (`stempleLohnKlassenNeuesSpiel`) den Wert `neu`; Laden, Saisonwechsel
 * und Spieltag fuehren den Wert der Vorsaison fort (`stempleLohnKlassen`) und schalten NIE von `alt` auf `neu`. Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`
 * (Startkasse und Kader passen nur zum neuen Geld, Konzept 15.9 Lehre 4). Der Rueckweg `OLY_LOHN_KLASSEN=alt` schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.lohnKlassen`); die Funktion `lohnKlassenFuer(gameState)` ist die einzige
 * Abfrage (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LOHN_KLASSEN` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: wirkt sofort fuer jeden Spielstand (Faktor 1 ueber die alte Kurve, das Buch der Niveaus bleibt stehen)
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LohnKlassen = "alt" | "neu";

export type LohnKlassenWechsel = RegelWechsel<LohnKlassen>;

/** `ursprung: "neu"` = das Spiel wurde als Lohnklassen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LohnKlassenStempel = RegelStempel<LohnKlassen> & { ursprung?: "neu" };

export const LOHN_KLASSEN_VORGABE: LohnKlassen = "neu";

const kern = definiereRegelStempel<LohnKlassen>({
  feld: "lohnKlassen",
  envName: "OLY_LOHN_KLASSEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LOHN_KLASSEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lohnKlassenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { lohnKlassen?: LohnKlassenStempel | null } | null };

/** Wurde dieses Spiel als Lohnklassen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLohnKlassenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.lohnKlassen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Lohnklassen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LohnKlassen {
  return istLohnKlassenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function lohnKlassenStempelNachLaden(gameState: Quelle, schalter?: LohnKlassen): LohnKlassenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LohnKlassen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LohnKlassenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).lohnKlassen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, lohnKlassen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.lohnKlassen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLohnKlassen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, lohnKlassenStempelNachLaden(gameState as Quelle), istLohnKlassenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLohnKlassenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.lohnKlassen) && !istLohnKlassenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function lohnKlassenFuer(gameState: Quelle, matchdayId?: string | null): LohnKlassen {
  const stempel = gameState?.seasonState?.lohnKlassen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LOHN_KLASSEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function lohnKlassenNotbremse(): boolean {
  return schalterGemerkt("lohnKlassenNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_LOHN_KLASSEN"] ?? process.env["OLY_LOHN_KLASSEN"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gelten die Lohnklassen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function lohnKlassenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || lohnKlassenNotbremse()) return false;
  return lohnKlassenFuer(gameState, matchdayId) === "neu";
}
