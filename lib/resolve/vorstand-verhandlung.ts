/**
 * REGEL VORSTAND_VERHANDLUNG (13.12.): Balance des Vorstandsgespraechs.
 *
 * ANLASS, Chris am 13.12.: „wenn vertrauen x2 quasi immer zustimmt kann man sich sehr leicht noch mehr ressourcen holen, der basiswert
 * ist also quasi zu hoch“; „ki muss auch nachverhandeln koennen -> oder die punkte fuer die bitten muessen ggf. hoeher ausfallen je nach
 * forderung oder je nach typ des GMs, manche geben vllt eher den lieblingsspieler auf andere evtl schneller mehr gehaltsbudget“.
 * Freigabe des Vorschlags am 13.12. („Ja, so bauen“). Bau und Zahlen `docs/design/vorstand-verhandlung-13-12.md`.
 *
 * WAS „neu“ SCHALTET (nur `lib/finance/vorstand-gespraech.ts`, gilt nur zusammen mit der Regel `vorstandGespraechRegel` = „neu“):
 *   - das Vertrauen zaehlt x1,25 statt x2;
 *   - jede Bitte hat je Vorstands-Typ (Antreiber, Kaufmann, Kassenwart) einen eigenen Preis;
 *   - der Vorstand macht bis zu zwei Gegenvorschlaege: eine Zusage nach seinem Geschmack und einen kleineren Betrag.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vorstandVerhandlung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem naechsten Saisonwechsel (`neuErstAbSaisonwechsel`), ausser es ist noch kein
 * Spieltag der Saison gebucht. Getroffene Vereinbarungen bleiben, wie sie sind.
 *
 * SCHALTER `OLY_VORSTAND_VERHANDLUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten Saisonwechsel wieder die alte Rechnung (bit-gleich)
 *   "alt-sofort"                      NOTBREMSE: sofort und fuer jeden Spielstand die alte Rechnung (ohne Stempel)
 * Jeder Rechenweg fragt `vorstandVerhandlungNeuFuer(gameState)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandVerhandlung = "alt" | "neu";

export type VorstandVerhandlungWechsel = RegelWechsel<VorstandVerhandlung>;

export type VorstandVerhandlungStempel = RegelStempel<VorstandVerhandlung>;

export const VORSTAND_VERHANDLUNG_VORGABE: VorstandVerhandlung = "neu";

const kern = definiereRegelStempel<VorstandVerhandlung>({
  feld: "vorstandVerhandlung",
  envName: "OLY_VORSTAND_VERHANDLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_VERHANDLUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandVerhandlungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vorstandVerhandlungStempelNachLaden(gameState: RegelStempelQuelle, schalter: VorstandVerhandlung = vorstandVerhandlungSchalter()): VorstandVerhandlungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vorstandVerhandlung`. Rein und idempotent. */
export function stempleVorstandVerhandlung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vorstandVerhandlungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VorstandVerhandlung {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_VORSTAND_VERHANDLUNG=alt-sofort` (die einzige Stelle, die den Prozess fragt; kein Normalbetrieb). */
export function vorstandVerhandlungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_VERHANDLUNG"] ?? process.env["OLY_VORSTAND_VERHANDLUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt die neue Verhandlung? EINE Frage fuer Berechnung, Wirkung und Anzeige. Sie gilt nur zusammen mit dem neuen Gespraech. */
export function vorstandVerhandlungNeuFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (vorstandVerhandlungNotbremse()) return false;
  return vorstandVerhandlungFuer(gameState, matchdayId) === "neu";
}
