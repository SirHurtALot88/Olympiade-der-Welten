/**
 * REGEL SPONSOR_MIX (29.12., Doku `docs/regeln/geld-rest.md`, Abschnitt "Sponsorengeld: Sockel, Marketing, Ziele").
 *
 * Chris 29.12.: "sponsoren sollen sich besser verteilen und merh auf marketing score zb achten, nicht nur bonusziele bzw acuh ziele die schwächere teams erfüllen können, sonst
 * streckst du die schere ja noch mehr"
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Rueckweg `OLY_SPONSOR_MIX=alt`, Notbremse `alt-sofort`. Abfrage nur `sponsorMixAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorMix = "alt" | "neu";

export type SponsorMixWechsel = RegelWechsel<SponsorMix>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type SponsorMixStempel = RegelStempel<SponsorMix> & { ursprung?: "neu" };

export const SPONSOR_MIX_VORGABE: SponsorMix = "neu";

/** DIE STELLSCHRAUBEN DIESER REGEL. Anteile am Sponsorengeld eines Durchschnittsklubs; der Sockel ist der Rest (rund 60 %). */
export const SPONSOR_MIX = {
  /** Anteil, der am Marketing-Wert haengt. */
  marketingAnteil: 0.3, // @stellschraube sponsor.marketinganteil
  /** Anteil, der (im Schnitt, bei der Form "Ausgewogen") an das Sponsorziel gebunden ist. Sicher die Haelfte, Risiko das Anderthalbfache. */
  zielAnteil: 0.1, // @stellschraube sponsor.zielanteil
  zielForm: { sicher: 0.5, ausgewogen: 1, risiko: 1.5 },
  /** So viel vom bisherigen Sternunterschied bleibt im Geld (die Sterne haengen am Ruf und damit am Erfolg). */
  sternGewicht: 0.2, // @stellschraube sponsor.sterngewicht
  /** Dasselbe unter der Regel `sponsorSterneGewicht` (30.12., nur neue Spiele): die Sterne zaehlen wieder mehr. */
  sternGewichtNeu: 0.55, // @stellschraube sponsor.sterngewichtneu
} as const;

const kern = definiereRegelStempel<SponsorMix>({
  feld: "sponsorMix",
  envName: "OLY_SPONSOR_MIX",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_MIX_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorMixSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorMix?: SponsorMixStempel | null } | null };

/** Wurde dieses Spiel als Sponsor-Mix-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSponsorMixSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorMix?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sponsor-Mix-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorMix {
  return istSponsorMixSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorMixStempelNachLaden(gameState: Quelle, schalter?: SponsorMix): SponsorMixStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorMix> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorMixStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorMix;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorMix: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorMix`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorMix<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorMixStempelNachLaden(gameState as Quelle), istSponsorMixSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorMixNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorMix) && !istSponsorMixSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorMixFuer(gameState: Quelle, matchdayId?: string | null): SponsorMix {
  const stempel = gameState?.seasonState?.sponsorMix;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_MIX=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorMixNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_MIX"] ?? process.env["OLY_SPONSOR_MIX"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function sponsorMixAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sponsorMixNotbremse()) return false;
  return sponsorMixFuer(gameState, matchdayId) === "neu";
}
