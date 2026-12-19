/**
 * REGEL ABLOESE_MODELL (19.12., Scheibe P1a, Doku `docs/regeln/abloese-modell.md`, Konzept `gesamtkonzept.md` Abschnitt 8 und 8a).
 *
 * Chris 18.12.: Der Marktwert bleibt eine Rechenstelle; die Dynamik steckt im Preis. Die Ablöse („Richtpreis“) ist
 * MW × Nachfrage × Vertrag × Bracket-Faktor × Wechselwunsch (`lib/market/abloese-modell.ts`, `abloeseFuer`).
 * P1a ist NUR ANZEIGE: Kauf, Verkauf, Wertung und KI rechnen unverändert; „neu“ heißt hier nur „der Richtpreis wird gezeigt“.
 * Er wird zusätzlich nur gezeigt, wenn der Oberschalter `verhandlungNeuFuer` wahr ist (Unterstempel-Regel aus V0).
 * Scharf (P1b, nach W0-Freigabe) bekommt einen eigenen Wert dieses Stempels.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.abloeseModell`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ABLOESE_MODELL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbloeseModell = "alt" | "neu";

export type AbloeseModellWechsel = RegelWechsel<AbloeseModell>;

export type AbloeseModellStempel = RegelStempel<AbloeseModell>;

export const ABLOESE_MODELL_VORGABE: AbloeseModell = "neu";

const kern = definiereRegelStempel<AbloeseModell>({
  feld: "abloeseModell",
  envName: "OLY_ABLOESE_MODELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABLOESE_MODELL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abloeseModellSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function abloeseModellStempelNachLaden(gameState: RegelStempelQuelle, schalter: AbloeseModell = abloeseModellSchalter()): AbloeseModellStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.abloeseModell`. Rein und idempotent. */
export function stempleAbloeseModell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function abloeseModellFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AbloeseModell {
  return kern.fuer(gameState, matchdayId);
}
