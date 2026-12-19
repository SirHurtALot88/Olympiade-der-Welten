/**
 * REGEL ALTER_REGEL (19.12., Konzept /mnt/project-files/alter/konzept.md, Scheibe A0). ANLASS, Chris am 18.12.: Spieler sollen ein Alter haben
 * (Wachstum 18 bis 23, Hochphase 24 bis 29, Abbau ab etwa 30, Karriereende bis 40, Ausnahmen in beide Richtungen, Wiedergeburt mit 18). Das
 * ersetzt den Bibel-Satz „Kein Alter“ (Chris' bewusste Entscheidung vom 18.12.).
 *
 *   "neu"  jeder Spieler hat ein Alter und einen verdeckten Lebenslauf (`gameState.playerLifecycle`, `lib/alter/lebenslauf.ts`); Profil und Listen zeigen es
 *   "alt"  kein Alter, nichts angezeigt (die Daten bleiben liegen)
 *
 * Scheibe A0 aendert KEINE Wertung: nur Daten und Anzeige. Die Wirkung (Entwicklung neu6, Abbau, Klassenwechsel, Karriereende, Ablöse) haengt
 * sich in A2 bis A5 an denselben Stempel bzw. an `entwicklungsRegel`. Weil das Alter nur angezeigt wird, gilt die Regel auch im laufenden
 * Spielstand ab dem naechsten Spieltag (kein `neuErstAbSaisonwechsel`); der Wechsel am Saisonwechsel selbst ist von selbst richtig (Alter =
 * Basis + Saisonen seit der Basis). Rueckweg `OLY_ALTER=aus`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.alterRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ALTER` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AlterRegel = "alt" | "neu";

export type AlterRegelWechsel = RegelWechsel<AlterRegel>;

export type AlterRegelStempel = RegelStempel<AlterRegel>;

export const ALTER_REGEL_VORGABE: AlterRegel = "neu";

const kern = definiereRegelStempel<AlterRegel>({
  feld: "alterRegel",
  envName: "OLY_ALTER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ALTER_REGEL_VORGABE,
  // Nur Battle-Spielstaende (wie alle neuen Regeln seit dem Battle-Umbau); ein Manager-Spielstand bekommt den Stempel "gilt nicht" und kein Alter.
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const alterRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function alterRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: AlterRegel = alterRegelSchalter()): AlterRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.alterRegel`. Rein und idempotent. */
export function stempleAlterRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function alterRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AlterRegel {
  return kern.fuer(gameState, matchdayId);
}
