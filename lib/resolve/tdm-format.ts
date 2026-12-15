/**
 * TDM-FORMAT (13.12., Schritt P7 der TDM-Benchmark, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P7, konzept-tdm-benchmark Abschnitt 3/5/7).
 *
 * Chris am 13.12.: TDM behaelt den Respawn (die Aussage vom 21.11. „keine Respawns, EIN Kampf bis zum Ende“ gilt nicht mehr). Das Hauptformat ist
 * „Respawn“: 4:00 Spielzeit, wer faellt kommt nach 5 s am eigenen Tor zurueck (danach 1,5 s Schutz), in den letzten 30 Sekunden ohne Rueckkehr;
 * Teamwertung = Ausschaltungen; bei Gleichstand entscheidet die naechste Ausschaltung, nach 30 s ohne Entscheidung der hoehere Team-Impact.
 * Das heutige Best of 3 bleibt als Format „serie“ (Rueckweg). „Last Team Standing“ ist hoechstens eine spaetere Variante (nicht gebaut).
 *
 * DAS FORMAT STEHT IM SPIELSTAND (`seasonState.tdmFormat`, Wechselliste der laufenden Saison; Regel-Stempel-Muster): neues Spiel ab Saison 1,
 * laufender Spielstand erst ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihr Format. Die Mechanik liegt auf dem gemeinsamen Kern
 * (lib/resolve/regel-stempel-kern.ts). Die Registry `FORMAT_VARIANTEN.tdm` (lib/resolve/format-varianten.ts) fuehrt beide Formate; TDM zieht NICHT
 * je Spiel (`freigegeben: false`), sondern liest dieses Modul (Hauptformat Respawn, Chris 13.12.). `formatVarianteFuer(gameState, "tdm", md)` gibt
 * deshalb „respawn“ oder „serie“ aus DIESEM Stempel (Haken `stempelFormat` der Registry).
 *
 * "alt" = „serie“ = das heutige Best of 3 (bzw. EIN Gefecht, wenn die Dauer-Regel nicht „neu2“ ist), Zeichen fuer Zeichen wie vor P7
 * (Schutzsumme TDM-SERIE-ALT im Fingerabdruck). "neu" = „respawn“.
 *
 * UMSCHLAG: nur der Rueckweg reist mit (`formatByDisciplineId.tdmFormat = "serie"`); ohne Feld rechnet der Motor „respawn“ (und nur mit der neuen
 * Kampf-Regel `kampf: "neu"`: das Respawn-Gefecht braucht Orte). Der Eingabe-Hash des Vorlaufs traegt das Format (P1 liess ihn bewusst aus, weil nichts
 * gewertet wurde; hier aendert das Format das Ergebnis).
 *
 * SCHALTER `OLY_TDM_FORMAT` (Server):
 *   nicht gesetzt | "neu" | "an" | "respawn"   neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false" | "serie"    ab dem naechsten gewerteten Spieltag wieder das Best of 3
 *   "alt-sofort" | "aus-sofort"                wie "alt" (Notbremsen-Wort; der Stempel regiert ohnehin erst ab dem naechsten gewerteten Spieltag)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmFormat = "alt" | "neu";

export type TdmFormatWechsel = RegelWechsel<TdmFormat>;

export type TdmFormatStempel = RegelStempel<TdmFormat>;

/** Die Format-Kennungen der Registry (`FORMAT_VARIANTEN.tdm`): „respawn“ ist die neue Regel, „serie“ das heutige Best of 3. */
export type TdmFormatId = "respawn" | "serie";

export const TDM_FORMAT_VORGABE: TdmFormat = "neu";

const kern = definiereRegelStempel<TdmFormat>({
  feld: "tdmFormat",
  envName: "OLY_TDM_FORMAT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_FORMAT_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen- und Format-Woerter duerfen nie als "neu" gelesen werden.
  zusatzAltWoerter: ["aus-sofort", "alt-sofort", "serie"],
  // In jedem Spielmodus stempeln (wie arena-kern): Umschlag und Eingabe-Hash lesen die Regel in jedem Modus.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmFormatSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tdmFormatStempelNachLaden(gameState: RegelStempelQuelle, schalter: TdmFormat = tdmFormatSchalter()): TdmFormatStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tdmFormat`. Rein und idempotent. */
export function stempleTdmFormat<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tdmFormatFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmFormat {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt das Respawn-Format fuer diesen Spieltag? (EINE Frage fuer Host, Runner, Anzeige und Motor.) */
export function tdmFormatAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return tdmFormatFuer(gameState, matchdayId) === "neu";
}

/**
 * Das Format dieses Spiels als Registry-Kennung. Das Respawn-Gefecht braucht die neue Kampf-Regel (Orte, lib/resolve/kampf-regel.ts); gilt die alte,
 * rechnet der Motor das Best of 3 bzw. das Einzelgefecht wie vorher: „serie“.
 */
export function tdmFormatIdFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmFormatId {
  return tdmFormatAktivFuer(gameState, matchdayId) && kampfRegelFuer(gameState, matchdayId) === "neu" ? "respawn" : "serie";
}

/** Umschlag-Teil fuer den Motor: nur der Rueckweg „serie“ reist mit, sonst nichts (der Motor rechnet ohne Feld „respawn“). */
export function tdmFormatUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { tdmFormat?: "serie" } {
  return tdmFormatAktivFuer(gameState, matchdayId) ? {} : { tdmFormat: "serie" };
}
