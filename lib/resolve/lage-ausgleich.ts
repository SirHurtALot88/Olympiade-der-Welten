/**
 * REGEL LAGE_AUSGLEICH (29.12., Doku `docs/regeln/forderung-aufschlag.md`, "Summe unserer Klubs"; Rechnung `lib/contracts/leistungs-gehalt.ts`).
 *
 * Chris 29.12.: "Wieso sind die normalen Verhandlungen so viel teurer als der Startdraft?" Die persoenliche Lage hob die Forderungen unserer 40 Klubs
 * nach Saison 1 im Schnitt um rund 8 %, weil ihr Ausgleich die ganze Welt samt Ausland rechnet und den Zuschlag am Vertragsende weglaesst.
 * `neu`: unsere Klubs bekommen einen eigenen Ausgleich, mit dem ihre Forderungssumme gleich bleibt. Das Ausland bleibt unveraendert.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.lageAusgleich`);
 * gebuchte Spieltage behalten ihren Wert. NUR NEUE SPIELE: laufende Spiele bleiben unveraendert (`nur-neue-spiele.ts`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LAGE_AUSGLEICH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LageAusgleich = "alt" | "neu";

export type LageAusgleichWechsel = RegelWechsel<LageAusgleich>;

export type LageAusgleichStempel = RegelStempel<LageAusgleich>;

export const LAGE_AUSGLEICH_VORGABE: LageAusgleich = "neu";

const kern = definiereRegelStempel<LageAusgleich>({
  feld: "lageAusgleich",
  envName: "OLY_LAGE_AUSGLEICH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LAGE_AUSGLEICH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lageAusgleichSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function lageAusgleichStempelNachLaden(gameState: RegelStempelQuelle, schalter: LageAusgleich = lageAusgleichSchalter()): LageAusgleichStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben, ein laufendes bleibt unveraendert. */
export function stempleLageAusgleich<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "lageAusgleich", kern.stemple);
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleLageAusgleichNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "lageAusgleich", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function lageAusgleichFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): LageAusgleich {
  return istNeuesSpielMit(gameState, "lageAusgleich") ? kern.fuer(gameState, matchdayId) : "alt";
}

/** NOTBREMSE `OLY_LAGE_AUSGLEICH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
function notbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LAGE_AUSGLEICH"] ?? process.env["OLY_LAGE_AUSGLEICH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt fuer unsere Klubs der eigene Ausgleich? Ohne Spielstand und bei Notbremse nein. */
export function lageAusgleichAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || notbremse()) return false;
  return lageAusgleichFuer(gameState, matchdayId) === "neu";
}
