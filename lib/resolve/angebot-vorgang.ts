/**
 * REGEL ANGEBOT_VORGANG (20.12.): Teams bieten einander Geld fuer Spieler MIT Vertrag (Chris 19.12.: „KI kann auch immer Angebote machen und erhalten und
 * annehmen ... GENAU wie der Spieler“, ausgefuehrt wird erst im Fenster, kein Sofort, kein Abschlag). Doku `docs/regeln/angebote.md`, Mechanik
 * `lib/market/angebot-vorgang.ts`.
 *   - "neu": ein Team legt ein Angebot an (Profil), der Betrag ist im Budget reserviert; die Verkaeufer-KI antwortet im Spieltagsabschluss (Annahme,
 *     Gegenforderung, Absage), ein Mensch im Postfach; angenommene Wechsel laufen im offenen Fenster. Wirkt nur mit `verhandlungRegel` neu UND `transferImmer` aktiv.
 *   - "alt": wie vor dem Stempel (es gibt keine Angebote an andere Teams; vorhandene Vorgaenge der Saison bleiben stehen, laufen aber nicht mehr).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.angebotVorgang`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ANGEBOT_VORGANG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AngebotVorgang = "alt" | "neu";

export type AngebotVorgangWechsel = RegelWechsel<AngebotVorgang>;

export type AngebotVorgangStempel = RegelStempel<AngebotVorgang>;

export const ANGEBOT_VORGANG_VORGABE: AngebotVorgang = "neu";

const kern = definiereRegelStempel<AngebotVorgang>({
  feld: "angebotVorgang",
  envName: "OLY_ANGEBOT_VORGANG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ANGEBOT_VORGANG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const angebotVorgangSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function angebotVorgangStempelNachLaden(gameState: RegelStempelQuelle, schalter: AngebotVorgang = angebotVorgangSchalter()): AngebotVorgangStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.angebotVorgang`. Rein und idempotent. */
export function stempleAngebotVorgang<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function angebotVorgangFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AngebotVorgang {
  return kern.fuer(gameState, matchdayId);
}

/** Abschlüsse, die ein offenes Angebot liegen bleibt (auch im Browser gebraucht). */
export const ANGEBOT_FRIST_ABSCHLUESSE = 2;
