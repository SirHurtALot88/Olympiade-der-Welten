/**
 * REGEL KI_WECHSEL_LAUF (19.12.): die KI-Teams kaufen und verkaufen beim Oeffnen des Transferfensters zum Saisonwechsel mit.
 *
 * Anlass (PM-Wunsch 19.12., Gesamtkonzept `transferwelt/gesamtkonzept.md`): Seit dem Stempel `transferWechsel` koennen Menschen schon
 * im Fenster zwischen Saisonende und Saisonstart kaufen; die KI kaufte weiter erst im Saisonstart-Fenster der neuen Saison. Damit
 * Menschen keinen Vorsprung haben, laeuft die KI-Kauf- und Verkaufsrunde beim Oeffnen des Fensters im Hintergrund (Doku
 * `docs/regeln/transfer-wechsel.md`, Abschnitt KI-Lauf). Wirkt nur zusammen mit `transferWechsel` = "neu".
 *
 *   - "neu": Datensatz `<saison>@wechsel`, Verkaufs-, Kauf- und Nachrunde nach dem Schritt `season_end_management`; die vier Sperrstellen
 *     der Saisonende-Kette (Preseason-Dienst, Marktplan-Vorschau, Marktplan-Apply, Fenstersitzung) lassen den Lauf durch.
 *   - "alt": unveraendert, die KI kauft erst im Saisonstart-Fenster der neuen Saison.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiWechselLauf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_WECHSEL_LAUF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiWechselLauf = "alt" | "neu";

export type KiWechselLaufWechsel = RegelWechsel<KiWechselLauf>;

export type KiWechselLaufStempel = RegelStempel<KiWechselLauf>;

export const KI_WECHSEL_LAUF_VORGABE: KiWechselLauf = "neu";

const kern = definiereRegelStempel<KiWechselLauf>({
  feld: "kiWechselLauf",
  envName: "OLY_KI_WECHSEL_LAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_WECHSEL_LAUF_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiWechselLaufSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiWechselLaufStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiWechselLauf = kiWechselLaufSchalter()): KiWechselLaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiWechselLauf`. Rein und idempotent. */
export function stempleKiWechselLauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiWechselLaufFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiWechselLauf {
  return kern.fuer(gameState, matchdayId);
}
