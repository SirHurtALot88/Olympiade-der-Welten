/**
 * ZEITFAHREN-KONTAKT-NAEHE (20.12., Doku docs/design/zeitfahren-kontakt-naehe-20-12.md, docs/regeln/sicht-waechter.md).
 *
 * Chris-Regel 13.12. (Bibel, CLAUDE.md „Bild = Wertung, Kontakte nur bei echter Naehe“): Tackle, Sturz, Hilfe, Anschieben gibt es nur, wenn beide Figuren in der RECHNUNG
 * UND im BILD direkt beieinander sind (hoechstens eine Koerperlaenge, 2 m). #2225 setzte die Grenze auf 1,4 m Laengsabstand, geeicht auf die 164-m-Karte des Hoellenschlunds.
 *
 * BEFUND (Feld-Etappen der Rundfahrt, Sicht-Waechter rot): (1) die Grenze rechnete mit 164 m statt der echten Etappenlaenge (130 bis 290 m): 1,4 m wurden bis 2,5 m echt;
 * (2) sie kannte keinen Seitenabstand, in der Feld-Etappe stehen sechs Spuren nebeneinander (Boden bis 4,6 m); (3) der Getroffene sprang beim Treffer von seiner Feld-Spur zur
 * Mittellinie, die Hilfe sprang ihn auf einen Schlag ueber die Wegkante; (4) zwei Kontakte an verschiedenen Orten gleichzeitig: die Kamera zeigt nur einen.
 *
 * WAS DIE REGEL TUT (nur Rundfahrt): Laengsabstand in Metern der echten Strecke; Fuss-Abstand auf dem Boden hoechstens 2 m und im Bild hoechstens 1,5 Einheiten (Hang);
 * ein zweiter Kontakt eines anderen Paares, das nicht im selben Bild steht (mehr als 4 m Fuss-Mitte), beginnt erst nach dem Halt des ersten; Spur des Getroffenen
 * beginnt in seiner Feld-Spur und der Fortschritt springt nach der Hilfe nicht. Dazu (nur Anzeige, ohne Stempel) die Blickrichtung in der Feld-Etappe aus der eigenen Spur.
 * Das ist WERTUNGSWIRKSAM (weniger, nahere Kontakte), darum Stempel mit Rueckweg und Fingerabdruck-Hinweis in docs/design/zeitfahren-kontakt-naehe-20-12.md.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenKontaktNaehe`, Wechselliste), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel;
 * die Lade-Migration holt alte Staende nach. Sie wirkt NUR zusammen mit der Zeitfahren-Rundfahrt: ohne Rundfahrt-Satz bleibt der Kader-Umschlag byte-gleich.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`). Code-Vorgabe ALT, Server-Standard in compose `neu`.
 *
 * SCHALTER `OLY_ZEITFAHREN_KONTAKT_NAEHE` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   wie vorher (Code-Vorgabe)
 *   "neu" | "an"                                     neue Saisons mit echter Naehe (ab dem naechsten Saisonwechsel)
 *   "aus-sofort"                                     NOTBREMSE: jeder Rechenweg rechnet sofort wie vorher (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";

export type ZeitfahrenKontaktNaehe = "alt" | "neu";

export type ZeitfahrenKontaktNaeheWechsel = RegelWechsel<ZeitfahrenKontaktNaehe>;

export type ZeitfahrenKontaktNaeheStempel = RegelStempel<ZeitfahrenKontaktNaehe>;

export const ZEITFAHREN_KONTAKT_NAEHE_VORGABE: ZeitfahrenKontaktNaehe = "alt";

const kern = definiereRegelStempel<ZeitfahrenKontaktNaehe>({
  feld: "zeitfahrenKontaktNaehe",
  envName: "OLY_ZEITFAHREN_KONTAKT_NAEHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZEITFAHREN_KONTAKT_NAEHE_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenKontaktNaeheSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zeitfahrenKontaktNaeheStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZeitfahrenKontaktNaehe = zeitfahrenKontaktNaeheSchalter()): ZeitfahrenKontaktNaeheStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zeitfahrenKontaktNaehe`. Rein und idempotent. */
export function stempleZeitfahrenKontaktNaehe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE `OLY_ZEITFAHREN_KONTAKT_NAEHE=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `zeitfahrenEtappenProfilNotbremse`). */
export function zeitfahrenKontaktNaeheNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_KONTAKT_NAEHE"] ?? process.env["OLY_ZEITFAHREN_KONTAKT_NAEHE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenKontaktNaeheFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenKontaktNaehe {
  if (zeitfahrenKontaktNaeheNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/** Der Umschlag-Teil: `{ zeitfahrenKontaktNaehe: "neu" }` nur wenn der Stempel an ist UND der Spieltag eine Rundfahrt ist; jeder andere Umschlag bleibt byte-gleich. Der Motor liest das Feld in 61-12 (`zfKnFlag`). */
export function zeitfahrenKontaktNaeheUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { zeitfahrenKontaktNaehe?: "neu" } {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return {};
  return zeitfahrenKontaktNaeheFuer(gameState, matchdayId) === "neu" ? { zeitfahrenKontaktNaehe: "neu" } : {};
}
