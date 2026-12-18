/**
 * REGEL KI_KREDIT_ANFRAGE (18.12.): KI-Teams fragen beim menschlichen Spieler Kredite an.
 *
 * ANLASS, Chris am 17.12.: „und andere teams koennen ja auch beim spieler kredite anfordern, wenn er ablehnt nehmen sie ihn woanders auf ->
 * natuerlich nur wenn es sich fuer das team lohnt und der spieler das cash dafuer hat“. Doku `docs/design/ki-kredit-anfrage-18-12.md`.
 *
 * WAS „neu“ SCHALTET: braucht ein KI-Team einen Kredit fuer den Kauf (nie den Notfall bei negativer Kasse) und waere ein menschliches Team
 * als Geber guenstiger als jedes andere Angebot UND hat dessen Kasse (ueber dem Liquiditaetspuffer) das Geld, geht eine Anfrage ins Postfach
 * des Menschen (`lib/ai/ki-kredit-anfrage.ts`). Annehmen bucht den Kredit zu den gezeigten Bedingungen; Ablehnen oder Verfall (Abschluss des
 * Spieltags) schickt das KI-Team zum naechstbesten Angebot. Nie wartet ein Spieltag auf die Antwort.
 *
 * ABWEICHUNG: keine. Neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiKreditAnfrage`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_KREDIT_ANFRAGE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKreditAnfrage = "alt" | "neu";

export type KiKreditAnfrageWechsel = RegelWechsel<KiKreditAnfrage>;

export type KiKreditAnfrageStempel = RegelStempel<KiKreditAnfrage>;

export const KI_KREDIT_ANFRAGE_VORGABE: KiKreditAnfrage = "neu";

const kern = definiereRegelStempel<KiKreditAnfrage>({
  feld: "kiKreditAnfrage",
  envName: "OLY_KI_KREDIT_ANFRAGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KREDIT_ANFRAGE_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKreditAnfrageSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiKreditAnfrageStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiKreditAnfrage = kiKreditAnfrageSchalter()): KiKreditAnfrageStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiKreditAnfrage`. Rein und idempotent. */
export function stempleKiKreditAnfrage<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Gilt die Regel in diesem Spielstand? Die Antwort kommt aus dem Stempel im Spielstand, nie aus der Prozessvariable. */
export function kiKreditAnfrageWirktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return kiKreditAnfrageFuer(gameState, matchdayId) === "neu";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiKreditAnfrageFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiKreditAnfrage {
  return kern.fuer(gameState, matchdayId);
}
