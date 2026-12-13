/**
 * REGEL VORSTAND_GESPRAECH_REGEL (13.12.): der Umbau des Vorstandsgespraechs (Office, Reiter „Gespraech“).
 *
 * ANLASS, Chris am 07.12.: „hier muss ein tausch auch moeglich sein und ggf. andere ziele zur auswahl oder man muss noch was
 * anbieten koennen“, „lieblingsspieler verlaengern? dafuer muss klar sein wer der lieblingsspieler vom vorstand ist!“. Freigabe des
 * Prototyps am 13.12.: „ok passt fuer mich dann bitte so einbauen“. Konzept `docs/design/vorstand-ziel-tausch-07-12.md`,
 * Mockup `public/mockups/vorstand-gespraech-13-12.html`, Bau `docs/design/vorstand-gespraech-bau-13-12.md`.
 *
 * WAS „neu“ SCHALTET (alles in `lib/finance/vorstand-gespraech.ts` und `lib/board/ziel-tausch-angebote.ts`):
 *   - Ziel tauschen mit drei Ersatzangeboten (andere Latte, anderer Bereich) und Preis je Angebot, nie mehr „kein Ersatz“;
 *   - zwei neue Gegenleistungen: „Zusatzziel uebernehmen“ und „Zweites Gespraech abgeben“;
 *   - „Gehaltsbudget einfrieren“ ist weich: Umschichten bleibt moeglich und kostet 0,3 Vertrauen (keine harte Sperre);
 *   - ein Gespraech ist erst mit einer Vereinbarung oder dem Zurueckziehen eines Gegenvorschlags verbraucht;
 *   - der Gegenvorschlag nennt die kleinste passende Gegenleistung;
 *   - vor dem ersten Spieltag ist der Lieblingsspieler des Vorstands der Spieler mit dem hoechsten Marktwert.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vorstandGespraechRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel: ab Saison 1. Laufender Spielstand: erst ab dem naechsten Saisonwechsel
 * (`neuErstAbSaisonwechsel`), ausser es ist noch kein Spieltag der Saison gebucht. Schon getroffene Vereinbarungen
 * (`vorstandGespraeche[team].zusagen`) bleiben, wie sie sind.
 *
 * SCHALTER `OLY_VORSTAND_GESPRAECH` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder das alte Gespraech (bit-gleich)
 *   "alt-sofort"                      NOTBREMSE: sofort und fuer jeden Spielstand das alte Gespraech (ohne Stempel)
 * Jeder Rechenweg fragt `vorstandGespraechNeuFuer(gameState)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandGespraechRegel = "alt" | "neu";

export type VorstandGespraechRegelWechsel = RegelWechsel<VorstandGespraechRegel>;

export type VorstandGespraechRegelStempel = RegelStempel<VorstandGespraechRegel>;

export const VORSTAND_GESPRAECH_REGEL_VORGABE: VorstandGespraechRegel = "neu";

const kern = definiereRegelStempel<VorstandGespraechRegel>({
  feld: "vorstandGespraechRegel",
  envName: "OLY_VORSTAND_GESPRAECH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_GESPRAECH_REGEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandGespraechRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vorstandGespraechRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: VorstandGespraechRegel = vorstandGespraechRegelSchalter()): VorstandGespraechRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vorstandGespraechRegel`. Rein und idempotent. */
export function stempleVorstandGespraechRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vorstandGespraechRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VorstandGespraechRegel {
  return kern.fuer(gameState, matchdayId);
}

/**
 * NOTBREMSE `OLY_VORSTAND_GESPRAECH=alt-sofort` (wie `OLY_TRANSFER_BILANZ=aus-sofort`: die einzige Stelle, die den Prozess fragt,
 * Kommentar der Vorlage: Notbremse, kein Normalbetrieb). Wirkt sofort fuer jeden Spielstand; Vereinbarungen bleiben gespeichert.
 */
export function vorstandGespraechNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH"] ?? process.env["OLY_VORSTAND_GESPRAECH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt fuer dieses Team-Gespraech die neue Regel? EINE Frage fuer Berechnung, Wirkung und Anzeige. */
export function vorstandGespraechNeuFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (vorstandGespraechNotbremse()) return false;
  return vorstandGespraechRegelFuer(gameState, matchdayId) === "neu";
}
