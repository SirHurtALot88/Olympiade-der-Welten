/**
 * STAFFEL-FORMAT „GROSS“ (18.12., Anschluss A der Grossen Staffel, docs/design/staffel-gross-bau-18-12.md Abschnitt „Anschluss A“).
 *
 * Chris (15.12., Variante D der Staffel-Varianten): an einem Staffel-Termin laeuft EIN Rennen je Liga mit ALLEN Teams der Liga statt vier
 * Vierergruppen. Punkte nach Chris' Leiter (4,5 / 4 / 3,5 / 3,5 / ... / 0,5 / 0,5, `lib/standings/punkte-format.ts`), Bilanzspalte 3P-2P-U-N
 * nach Vierteln. Die Leiter gilt NUR fuer Ligen mit 16 oder 20 Teams (`STAFFEL_GROSS_GROESSEN`, 20er-Leiter Chris 18.12.); hat eine Liga eine andere Teamzahl,
 * gilt fuer SIE unveraendert das alte Vierergruppen-Verfahren, auch bei eingeschaltetem Stempel (`staffelGrossFuerPool`).
 *
 * STANDARD AUS: ohne Umgebungsvariable bleibt alles Bestehende bit-identisch. Eingeschaltet wird mit `OLY_STAFFEL_FORMAT=gross` (Server).
 *
 * DIE REGEL STEHT IM SPIELSTAND (`seasonState.staffelFormat`, Wechselliste der laufenden Saison; Regel-Stempel-Muster): neues Spiel ab Saison 1,
 * laufender Spielstand erst ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre Regel (ein gebuchter Gross-Pod bleibt zusaetzlich
 * ueber `getBookedPods` erhalten). Jeder Rechenweg fragt `staffelFormatFuer(gameState, matchdayId)` bzw. `staffelGrossAktivFuer`, nie `process.env`.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * KEIN UMSCHLAG-FELD NOETIG: das Format reist ueber die GROESSE DES POD (`getPodsForMatchday`: 16 statt 4 Team-IDs) in Buchung, Eingabe-Hash und
 * Arena-Daten; der Motor (`spieleBahnPod`, 84-01) nimmt bei „staffel“ mit mehr als vier Kadern den Gross-Motor (84-02). Die Entscheidung faellt
 * damit an EINER Stelle (Spielplan), und Anzeige und Buchung lesen dieselben Pods (gezeigt = gebucht).
 *
 * SCHALTER `OLY_STAFFEL_FORMAT` (Server, compose + deploy/hetzner/.env):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   altes Verfahren (Standard): Vierergruppen
 *   "gross" (alles andere)                          ein Rennen je Liga mit 16 Teams
 *   "alt-sofort" | "aus-sofort"                     wie "alt" (Notbremsen-Wort; der Stempel regiert ab dem naechsten gewerteten Spieltag, gebuchte bleiben)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istStaffelGrossGroesse } from "@/lib/standings/punkte-format";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StaffelFormat = "alt" | "gross";

export type StaffelFormatWechsel = RegelWechsel<StaffelFormat>;

export type StaffelFormatStempel = RegelStempel<StaffelFormat>;

/** Standard AUS (Chris/Auftrag 18.12.): ohne Schalter Vierergruppen wie bisher. */
export const STAFFEL_FORMAT_VORGABE: StaffelFormat = "alt";

const kern = definiereRegelStempel<StaffelFormat>({
  feld: "staffelFormat",
  envName: "OLY_STAFFEL_FORMAT",
  altWert: "alt",
  neuWert: "gross",
  vorgabe: STAFFEL_FORMAT_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  // In jedem Spielmodus stempeln (Fehler O8): Spielplan, Buchung und Anzeige lesen die Regel in jedem Modus gleich.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const staffelFormatSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function staffelFormatStempelNachLaden(gameState: RegelStempelQuelle, schalter: StaffelFormat = staffelFormatSchalter()): StaffelFormatStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.staffelFormat`. Rein und idempotent. */
export function stempleStaffelFormat<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Spielplan, Buchung, Host und Runner). */
export function staffelFormatFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): StaffelFormat {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt das Gross-Format (ein Rennen je Liga) laut Stempel an diesem Spieltag? Noch nicht die Frage nach der Teamzahl der Liga. */
export function staffelGrossAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return staffelFormatFuer(gameState, matchdayId) === "gross";
}

/**
 * Laeuft DIESE Liga (dieser Pool) an diesem Spieltag als ein Rennen? Stempel „gross“ UND genau 16 Teams: nur dafuer gibt es Leiter und Viertel-Bilanz.
 * Jede andere Teamzahl bleibt beim alten Vierergruppen-Verfahren (die 20er-Leiter entscheidet Chris, nichts wird erfunden).
 */
export function staffelGrossFuerPool(gameState: RegelStempelQuelle, matchdayId: string | null | undefined, teamAnzahl: number): boolean {
  return istStaffelGrossGroesse(teamAnzahl) && staffelGrossAktivFuer(gameState, matchdayId);
}
