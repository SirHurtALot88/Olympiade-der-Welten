/**
 * REGEL HANDGELD_REGEL (19.12., Scheibe H1, Doku `docs/regeln/handgeld.md`, Konzept `gesamtkonzept.md` Abschnitt 6 und 18).
 *
 * Chris 18.12.: Handgeld bei Unterschrift (einmalig, sofort faellig aus der Kasse, nach Marktklasse 0/20/40/60 % des Jahresgehalts) und eine
 * Wunschlaufzeit je Spielerstaerke (Rechnung `lib/contracts/handgeld.ts`). Frage 20: das Handgeld wird UEBER DIE VERTRAGSLAUFZEIT verteilt
 * zur Apron-Basis gezaehlt, damit niemand Gehalt in Handgeld verschiebt. UNTERSTEMPEL unter `verhandlungRegel`: wirkt nur, wenn der
 * Oberschalter `verhandlungNeuFuer` wahr ist UND dieser Stempel "neu" ist.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.handgeldRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_HANDGELD` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0"   alt (Standard, heutiges Verhalten: kein Handgeld)
 *   "neu" | "an"                          Handgeld und Wunschlaufzeit je Staerke (nur zusammen mit `OLY_VERHANDLUNG=neu`)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type HandgeldRegel = "alt" | "neu";

export type HandgeldRegelWechsel = RegelWechsel<HandgeldRegel>;

export type HandgeldRegelStempel = RegelStempel<HandgeldRegel>;

export const HANDGELD_REGEL_VORGABE: HandgeldRegel = "alt";

const kern = definiereRegelStempel<HandgeldRegel>({
  feld: "handgeldRegel",
  envName: "OLY_HANDGELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HANDGELD_REGEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const handgeldRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function handgeldRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: HandgeldRegel = handgeldRegelSchalter()): HandgeldRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.handgeldRegel`. Rein und idempotent. */
export function stempleHandgeldRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function handgeldRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): HandgeldRegel {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Gilt die Regel? EINE Frage fuer alle Rechenstellen. UNTERSTEMPEL (V0-Regel): wirkt nur, wenn der Oberschalter
 * `verhandlungNeuFuer` wahr UND dieser Stempel "neu" ist; ohne Spielstand (null) immer aus.
 */
export function handgeldAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || !verhandlungNeuFuer(gameState, matchdayId)) return false;
  return handgeldRegelFuer(gameState, matchdayId) === "neu";
}
