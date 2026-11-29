/**
 * FORM-REGEL JE SAISON (28.11., docs/design/form-last-kadergroesse-28-11.md Teil A).
 *
 * Chris am 27.11.: „ich habe das gefühl dass in meinem team die form größtenteils einfach schlecht war, dass ich dagegen nichts tun
 * kann". Die Zerlegung am Live-Abbild (Saison 1, 376 Spieler) fand zwei Fehler in der Fortschreibung (`advancePlayerFormState`,
 * lib/morale/form-moral-modifikator.ts):
 *
 *   1. REGRESSION ZUR MITTE. Das Residuum war „Leistungs-Perzentil minus Erwartungs-Perzentil". Weil beide Perzentile in 0..1
 *      liegen und das Ergebnis eines Spiels nie ganz der Eignung folgt, liegt die Leistung eines Starken im Mittel UNTER seinem
 *      Erwartungs-Perzentil, die eines Schwachen darueber -- ohne dass einer besser oder schlechter als ueblich gespielt haette.
 *      Gemessen: Form-Ziel im obersten Erwartungs-Fuenftel 41, im untersten 62. Gute Spieler bekamen systematisch schlechte Form.
 *      v2 vergleicht die Leistung mit der Leistung, die bei dieser Erwartung UEBLICH ist (Regressionsgerade je Disziplin und
 *      Spieltag) und zentriert den Abstand auf der Form-Skala unter Nachbarn gleicher Erwartung (`korrigierteAbstaende`,
 *      `buildMatchdayLeistungDetails(..., { regressionsKorrektur: true })`): Form-Ziel in jedem Erwartungs-Fuenftel 49 bis 51.
 *   2. VERLETZUNG JE SPIELTAG. Der Abzug von 10 Punkten galt an JEDEM Spieltag mit Status ungleich "healthy" -- also am
 *      Verletzungs-Spieltag, am gesperrten Spieltag UND am folgenden "recovering"-Spieltag, an dem der Spieler wieder spielt. Eine
 *      Verletzung von einem Spieltag kostete so rund 30 Formpunkte (von 50 auf etwa 20, Anzeige ▼▼). v2 zieht den Abzug einmal je
 *      Verletzung ab; gesperrte Folgetage laufen wie Ruhetage (Zug zur Mitte), "recovering" zaehlt nicht als verletzt.
 *
 * Die Regel haengt an der SAISON (Muster `trainings-vorlieben.ts`): der Stempel steht im Spielstand (`seasonState.formRegel`) und wird
 * beim Anlegen eines Spiels und beim Saisonwechsel gesetzt. Ein laufender Spielstand ohne Stempel rechnet die Saison mit "v1" zu Ende
 * (Lade-Migration), ab dem naechsten Saisonwechsel gilt der Schalter. Gebuchte Form wird nie umgebucht.
 *
 *   "v2"  Regressions-Korrektur und Verletzungsabzug einmal je Verletzung (Standard fuer neue Saisons)
 *   "v1"  wie bis 28.11.
 *
 * SCHALTER `OLY_FORM_REGEL` (nur Server, kein NEXT_PUBLIC; die Fortschreibung laeuft nur auf dem Server):
 *   nicht gesetzt | "an" | "v2"   neue Saisons bekommen "v2"
 *   "aus" | "alt" | "v1"           Rueckweg: neue Saisons bekommen "v1"; gestempelte Saisons rechnen weiter wie gestempelt
 *   "aus-sofort"                   Notbremse: rechnet ab dem naechsten Spieltag wieder "v1", auch mitten in der Saison
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type FormRegelVersion = "v1" | "v2";

export type FormRegelStempel = { seasonId: string; regel: FormRegelVersion };

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "alt" || w === "v1" || w === "0" || w === "false" || w === "nein" || w === "off") return "aus";
  return "an";
}

/** Nur Server-Variable. */
export function formRegelSchalter(): Schalter {
  return (typeof process !== "undefined" && process.env ? leseSchalter(process.env.OLY_FORM_REGEL) : null) ?? "an";
}

export type FormRegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId"> & { formRegel?: FormRegelStempel | null }) | null;
      season?: { id?: string } | null;
    }
  | null
  | undefined;

/** Der Stempel fuer eine NEU beginnende Saison, aus dem Schalter. */
export function formRegelFuerNeueSaison(seasonId: string): FormRegelStempel {
  return { seasonId, regel: formRegelSchalter() === "an" ? "v2" : "v1" };
}

/** Setzt den Stempel beim ANLEGEN eines Spiels. Idempotent: ein Stempel derselben Saison bleibt. */
export function stempleFormRegelBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId) return gameState;
  if (gameState.seasonState?.formRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, formRegel: formRegelFuerNeueSaison(seasonId) } };
}

/**
 * LADE-MIGRATION: ein Spielstand ohne gueltigen Stempel der laufenden Saison bekommt "v1" -- die Saison rechnet zu Ende wie gespielt,
 * ab dem naechsten Saisonwechsel gilt der Schalter. Rein und idempotent.
 */
export function stempleFormRegelNachLaden<T extends NonNullable<FormRegelQuelle> & Pick<GameState, "seasonState">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.formRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, formRegel: { seasonId, regel: "v1" as const } } };
}

/** Die Form-Regel DIESER Saison. Notbremse, fehlender oder fremder Stempel: "v1". */
export function formRegelFuer(gameState: FormRegelQuelle): FormRegelVersion {
  if (formRegelSchalter() === "aus-sofort") return "v1";
  const stempel = gameState?.seasonState?.formRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  if (!stempel || !seasonId || stempel.seasonId !== seasonId) return "v1";
  return stempel.regel;
}
