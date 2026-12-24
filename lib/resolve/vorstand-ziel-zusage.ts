/**
 * REGEL VORSTAND_ZIEL_ZUSAGE (24.12., Doku `docs/regeln/vorstand-regler.md`, Rechnung `punkteAmbition` in `lib/finance/vorstand-budget-gespraech.ts`).
 *
 * Anlass, Chris 24.12., wörtlich: „und wieso kann ich kein höheres ziel anbieten wenn er der antreiber ist? dann müsste es ja 110% oder
 * 120% geben?“ Das höhere Saisonziel im Budget-Gespräch hing fest an mehr Geld: stand die Freigabe schon bei 100 %, waren „Ehrgeizig“ und
 * „Angriff“ gesperrt. Neu: Geht nicht (so viel) mehr Geld, lässt sich das höhere Ziel trotzdem anbieten. Die Freigabe bleibt dann, wo die
 * heutigen Bedingungen sie lassen, und das Ziel zählt als Zusage mit dem bekannten Gewicht und der bekannten Folge. Mehr Geld über 100 %
 * bleibt an die Bedingungen von vorher gebunden. Keine neuen Zahlen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.vorstandZielZusage`). Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem
 * nächsten noch nicht gewerteten Spieltag (vor dem ersten Spieltag also sofort), sie fügt nur eine Wahl hinzu und ändert nichts Gebuchtes.
 *
 * SCHALTER `OLY_VORSTAND_ZIEL_ZUSAGE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem nächsten gewerteten Spieltag wieder gesperrt, wenn kein Geld frei werden kann
 *   "alt-sofort" | "aus-sofort"       Notbremse: sofort
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandZielZusage = "alt" | "neu";

export type VorstandZielZusageWechsel = RegelWechsel<VorstandZielZusage>;

export type VorstandZielZusageStempel = RegelStempel<VorstandZielZusage>;

export const VORSTAND_ZIEL_ZUSAGE_VORGABE: VorstandZielZusage = "neu";

const kern = definiereRegelStempel<VorstandZielZusage>({
  feld: "vorstandZielZusage",
  envName: "OLY_VORSTAND_ZIEL_ZUSAGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_ZIEL_ZUSAGE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandZielZusageSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vorstandZielZusageStempelNachLaden(gameState: RegelStempelQuelle, schalter: VorstandZielZusage = vorstandZielZusageSchalter()): VorstandZielZusageStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vorstandZielZusage`. Rein und idempotent. */
export function stempleVorstandZielZusage<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vorstandZielZusageFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VorstandZielZusage {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_VORSTAND_ZIEL_ZUSAGE=alt-sofort` (oder `aus-sofort`): wirkt sofort für jeden Spielstand. */
export function vorstandZielZusageNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_ZIEL_ZUSAGE"] ?? process.env["OLY_VORSTAND_ZIEL_ZUSAGE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Darf das höhere Ziel auch ohne (volles) Mehrgeld angeboten werden? EINE Frage für Rechnung und Anzeige. */
export function vorstandZielZusageAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (vorstandZielZusageNotbremse()) return false;
  return vorstandZielZusageFuer(gameState, matchdayId) === "neu";
}
