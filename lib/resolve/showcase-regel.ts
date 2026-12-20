/**
 * SHOWCASE-REGEL "DOPPELBUEHNE" (18.12., Scheibe S2; Konzept `docs/design/showcase-varianten-15-12.md` Variante A, Bau `docs/design/showcase-doppelbuehne-bau-18-12.md`).
 *
 * Chris 15.12. (Entscheidung Variante A) und 17.12.: Die Talentshow wird die Doppelbuehne. Je Runde steht von jedem Team EIN Act gleichzeitig auf der Buehne (die zwei
 * Auftrittsplaetze der isometrischen Buehne). Sechs Runden zu rund 40 s bei vollem Kader (k=6), rund vier Minuten, keine Zeitlupe. Die Publikum-Gunst ist ein Balken wie beim
 * Tauziehen: wer mehr Blicke hat, zieht ihn zu sich; die Gunst ueber alle Runden ist die Publikum-Stimme und damit in dieser Scheibe das Endergebnis der Talentshow
 * (die Jury-Schlusswertung kommt mit S4, Sabotage und Requisiten mit S3, Casting mit S5). Die uebrigen Mitglieder eines Teams sind je Runde Ensemble (sie umkreisen den Act und
 * verstaerken ihn) oder Helfer; die Rolle ist nur eine Tendenz nach Attributen (Spirit zieht zum Ensemble), nie eine feste Quote. Jeder Slot hat eine sichtbare Aufgabe.
 *
 * WAS SICH RECHNET (alles im Motor, `arena-engine/46-01`): die Durchgaenge jedes Spielers (Rezept, rr()-Zuege, Punkte) und damit die Einzelwertung/PP je Spieler bleiben
 * Zeichen fuer Zeichen wie vorher -- die Matrix (gesperrt) wirkt unveraendert ueber das bestehende Rezept (Charisma 27 ueber GRUNDLAGE/PUBLIKUM, Spirit 16 ueber
 * GRUNDLAGE/NERVEN/AUSDAUER, ...). NEU ist nur das Mannschaftsergebnis: die Gunst eines Durchgangs ist der Durchgangswert des Acts, im Ensemble-Zuschlag hoechstens +-8 % je
 * Runde (kleiner Faktor aus der Ensemble-Staerke der Mitspieler: NERVEN und AUSDAUER, beides Spirit-lastige Kanaele des Rezepts), die Summe ueber alle Runden ist die Stimme.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.showcaseRegel`, Wechselliste der laufenden Saison; Regel-Stempel-Muster): neues Spiel ab Saison 1, ein
 * laufender Spielstand erst ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre Regel. Die Mechanik liegt auf dem gemeinsamen Kern (regel-stempel-kern.ts).
 * Der Motor liest sie aus dem Kader-Umschlag (`formatByDisciplineId.showcaseRegel`): nur der Rueckweg "alt" reist mit; ohne Feld rechnet er die Doppelbuehne. Der Eingabe-Hash
 * des Vorlaufs traegt die Regel fuer Showcase (die Regel aendert das Ergebnis).
 *
 * SCHALTER `OLY_SHOWCASE` (Server; im Code leer = neue Regel, die compose-Datei setzt auf dem Server den Standard bis zur Freischaltung durch Chris auf "alt", Muster TDM/Planke):
 *   nicht gesetzt | "neu" | "an"                       Doppelbuehne (neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel)
 *   "alt" | "aus" | "0" | "false"                      die alte Talentshow (Acts nacheinander), ab dem naechsten gewerteten Spieltag bzw. fuer neue Spiele
 *   "alt-sofort" | "aus-sofort"                        Notbremse: jeder Rechenweg rechnet sofort die alte Talentshow, auch fuer gestempelte Spiele
 * (Nicht zu verwechseln mit `OLY_SHOWCASE_FORMAT`, der Blockregel "mehr Inhalt" in lib/resolve/buehne-inhalt.ts.)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { juryRegelFuer } from "@/lib/resolve/jury-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ShowcaseRegel = "alt" | "neu";

export type ShowcaseRegelWechsel = RegelWechsel<ShowcaseRegel>;

export type ShowcaseRegelStempel = RegelStempel<ShowcaseRegel>;

export const SHOWCASE_REGEL_VORGABE: ShowcaseRegel = "neu";

const kern = definiereRegelStempel<ShowcaseRegel>({
  feld: "showcaseRegel",
  envName: "OLY_SHOWCASE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SHOWCASE_REGEL_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen-Woerter duerfen nie als "neu" gelesen werden.
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  // In jedem Spielmodus stempeln (wie arena-kern/tdm-format): Umschlag und Eingabe-Hash lesen die Regel in jedem Modus.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const showcaseRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function showcaseRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: ShowcaseRegel = showcaseRegelSchalter()): ShowcaseRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.showcaseRegel`. Rein und idempotent. */
export function stempleShowcaseRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf die alte Talentshow, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_SHOWCASE ?? process.env.OLY_SHOWCASE ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner, Eingabe-Hash und Motor). */
export function showcaseRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ShowcaseRegel {
  return notbremse() ? "alt" : kern.fuer(gameState, matchdayId);
}

/** Gilt die Doppelbuehne an diesem Spieltag? */
export function showcaseDoppelbuehneAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return showcaseRegelFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur der Rueckweg reist mit (`formatByDisciplineId.showcaseRegel = "alt"`); ohne Feld rechnet der Motor die Doppelbuehne. */
export function showcaseRegelUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { showcaseRegel?: "alt" } {
  return showcaseDoppelbuehneAktivFuer(gameState, matchdayId) ? {} : { showcaseRegel: "alt" };
}

/**
 * JURY-SCHLUSSWERTUNG (S4, 20.12., `arena-engine/46-09-showcase-jury.js`, Doku `docs/design/showcase-jury-bau-20-12.md`): fuenf Juroren werten am Ende jedes Team einmal, beste und schlechteste Note fallen weg, die Jury
 * kann das Publikum-Ergebnis nur bei knappem Abstand kippen. Sie haengt an ZWEI bestehenden Stempeln, es gibt keinen dritten: die Doppelbuehne (`showcaseRegel` "neu") UND `juryRegel` "neu" (Schalter `OLY_JURY=an`,
 * Standard aus, Rueckweg wieder leer). Ohne eines von beiden endet der Showcase wie nach S3 mit der Publikum-Gunst.
 */
export function showcaseJuryAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return showcaseDoppelbuehneAktivFuer(gameState, matchdayId) && juryRegelFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.juryRegel = "neu"`); ohne Feld wertet der Motor ohne Jury (Umschlag und Hash bleiben byte-gleich). */
export function showcaseJuryUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { juryRegel?: "neu" } {
  return showcaseJuryAktivFuer(gameState, matchdayId) ? { juryRegel: "neu" } : {};
}
