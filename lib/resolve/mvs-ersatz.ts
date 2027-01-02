/**
 * REGEL MVS_ERSATZ (02.01., Chris: „Ich denke beim MVS eigentlich hauptsächlich an die Brackets und die Angebote und das ist ja jetzt
 * überholt. ... Von mir aus kann er weg.“; Doku `docs/regeln/wertung-spieler.md`, Abschnitt „MVS“).
 *
 * `neu`: Geld und KI-Entscheidungen lesen die Spielerpunkte (PP) statt des MVS (`player-rating-contract`, Felder `mvs`/`mvsRank`
 * werden dann aus den PP gefüllt); Fans und Sponsor-Ziele (Held der Marktwert-Klasse) lesen die Medaillenpunkte, bei Gleichstand PP.
 * `alt`: alles rechnet wie bisher mit dem MVS. ANGEZEIGT wird der MVS in keinem Spiel mehr, unabhängig von dieser Regel.
 *
 * NUR NEUE SPIELE (Muster `mvs-skala`): nur der Weg „neues Spiel“ stempelt `neu`. Rückweg `OLY_MVS_ERSATZ=alt` (ab dem nächsten
 * gewerteten Spieltag). Laden und Saisonwechsel führen den Stempel über `stempleMvsSkala` fort (gleiche Ketten); das neue Spiel stempelt in seinen Ketten selbst.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";

export type MvsErsatz = "alt" | "neu";

export type MvsErsatzStempel = RegelStempel<MvsErsatz> & { ursprung?: "neu" };

/**
 * Bringt Saison-PP auf die Größenordnung, auf die die Formeln geeicht sind, die einen BETRAG lesen (`mvsBetrag`: Erfahrung,
 * Kapitän, KI-Zuschläge). Rang-Formeln brauchen ihn nicht. Gemessen am 02.01. am Server-Abbild (MVS-Betrag / PP: 0,67 und 0,73).
 */
export const PP_BETRAG_FAKTOR = 0.7;

const kern = definiereRegelStempel<MvsErsatz>({
  feld: "mvsErsatz",
  envName: "OLY_MVS_ERSATZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
});

type Quelle = RegelStempelQuelle & { seasonState?: { mvsErsatz?: MvsErsatzStempel | null } | null };

function istErsatzSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.mvsErsatz?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, schalter: MvsErsatz): T {
  const stempel = kern.stempelNachLaden(gameState as Quelle, schalter);
  if (!stempel) return gameState;
  const neu: MvsErsatzStempel = { ...stempel, ursprung: "neu" };
  const vorher = (gameState.seasonState as unknown as Record<string, unknown>).mvsErsatz;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, mvsErsatz: neu } };
}

/** Laden, Saisonwechsel, Spieltag: führt den Wert fort. Ein Spiel ohne Ursprung `neu` bleibt unberührt. */
export function stempleMvsErsatz<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || !istErsatzSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.schalter());
}

/** NEUES SPIEL (einziger Weg nach `neu`). */
export function stempleMvsErsatzNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, "neu");
}

/** Die Regel eines Spieltags; ohne Stempel `alt`. */
export function mvsErsatzFuer(gameState: Quelle, matchdayId?: string | null): MvsErsatz {
  if (!istErsatzSpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.mvsErsatz;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}
