/**
 * REGEL VORSTAND_BAUFREIGABE (13.12.): Kassensturz des Vorstands und Bauen zwischen den Spieltagen.
 *
 * ANLASS, Chris am 13.12.: „wenn ein team gut wirtschaftet ueber die season und der forecast auch gut aussieht kann der vorstand auch cash
 * freigeben fuer gebaeude etc.“ Konzept `docs/design/vorstand-baufreigabe-konzept-13-12.md` (PR #2209), Antworten am 13.12. 21:56:
 * Menschen duerfen auch zwischen den Spieltagen bauen; Hoehe erstmal Vorstands-Quote vom Erwirtschafteten; jedes Team im Plus bekommt etwas,
 * anteilig; der Kassensturz gilt im laufenden Spielstand schon ab dem naechsten Termin.
 *
 * WAS „neu“ SCHALTET (PR 1; die zwei neuen Bitten im Vorstandsgespraech folgen in PR 2):
 *   - KASSENSTURZ nach jedem vollen Saisonviertel (bei 20 Spieltagen nach Spieltag 5, 10, 15): wer im Plus gewirtschaftet hat, bei gesunder
 *     Kasse und tragendem Ausblick, bekommt Quote x min(Erwirtschaftet, Spielraum) als BAUFREIGABE (`lib/finance/vorstand-baufreigabe-kassensturz.ts`).
 *     Die Freigabe gilt NUR fuer Gebaeude und Arena, steht im Spielstand (`seasonState.vorstandBudget[team].baufreigabe`) und wird nie zurueckgenommen.
 *   - BAUEN IN DER SAISON: Ausbau und Neubau sind auch zwischen den Spieltagen erlaubt (`facility_build` in `game-phase-action-policy.ts`);
 *     Wartung und Rueckbau bleiben im Management-Fenster.
 *   - Gebaeude zahlen zuerst aus der Baufreigabe, dann aus dem Investitionstopf; ein Bau aus der Baufreigabe drueckt die Kasse nie unter den Sicherheitsboden.
 *
 * ABWEICHUNG VOM ueblichen STEMPEL-MUSTER (Chris 13.12., Antwort 4): ein LAUFENDER Spielstand bekommt die Regel NICHT erst ab dem naechsten
 * Saisonwechsel, sondern ab dem naechsten gewerteten Spieltag (Kern-Standard, `neuErstAbSaisonwechsel` bleibt aus). Der naechste Kassensturz
 * nach dem Einschalten greift also noch in der laufenden Saison; ein schon vergangener Termin wird nie nachgeholt. Grund: die Regel gibt nur
 * und nimmt nichts. Neues Spiel: ab Saison 1.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vorstandBaufreigabe`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts). Jeder Rechenweg fragt `baufreigabeWirktFuer(gameState)`.
 *
 * SCHALTER `OLY_VORSTAND_BAUFREIGABE` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      Kassensturz und Bauen in der Saison (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag kein neuer Kassensturz, Bauen nur im Management-Fenster; schon
 *                                     freigegebene Baufreigabe bleibt nutzbar
 *   "aus-sofort"                      NOTBREMSE: sofort fuer jeden Spielstand keine Baufreigabe mehr (auch keine schon gebuchte), Bauen nur im Fenster
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandBaufreigabe = "alt" | "neu";

export type VorstandBaufreigabeWechsel = RegelWechsel<VorstandBaufreigabe>;

export type VorstandBaufreigabeStempel = RegelStempel<VorstandBaufreigabe>;

export const VORSTAND_BAUFREIGABE_VORGABE: VorstandBaufreigabe = "neu";

const kern = definiereRegelStempel<VorstandBaufreigabe>({
  feld: "vorstandBaufreigabe",
  envName: "OLY_VORSTAND_BAUFREIGABE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_BAUFREIGABE_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandBaufreigabeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vorstandBaufreigabeStempelNachLaden(gameState: RegelStempelQuelle, schalter: VorstandBaufreigabe = vorstandBaufreigabeSchalter()): VorstandBaufreigabeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vorstandBaufreigabe`. Rein und idempotent. */
export function stempleVorstandBaufreigabe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vorstandBaufreigabeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VorstandBaufreigabe {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_VORSTAND_BAUFREIGABE=aus-sofort` (wie `OLY_BAUZEIT=aus-sofort` die einzige Stelle, die den Prozess fragt). */
export function vorstandBaufreigabeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_BAUFREIGABE"] ?? process.env["OLY_VORSTAND_BAUFREIGABE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Gilt die Regel fuer diesen Spielstand (Kassensturz und Bauen in der Saison)? Stempel „neu“ und keine Notbremse. Die Antwort kommt aus dem Spielstand. */
export function baufreigabeWirktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (vorstandBaufreigabeNotbremse()) return false;
  return vorstandBaufreigabeFuer(gameState, matchdayId) === "neu";
}
