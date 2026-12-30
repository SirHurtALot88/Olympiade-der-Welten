/**
 * REGEL SPONSOR_STERNE_GEWICHT (30.12., Doku `docs/regeln/sponsor-vertragsform.md`, Abschnitt "Sterne zaehlen wieder mehr").
 *
 * Chris 30.12.: die Sponsor-Sterne sollen „definitiv“ wieder mehr zaehlen. Unter `sponsorMix` bleibt statt `SPONSOR_MIX.sternGewicht` (0,2) der Anteil
 * `SPONSOR_MIX.sternGewichtNeu` (0,55) des Sternunterschieds. Wirkt nur zusammen mit `sponsorMix`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Rueckweg `OLY_SPONSOR_STERNE_GEWICHT=alt`, Notbremse `alt-sofort`. Rechenstellen fragen `sponsorSternGewichtFuer(gameState)`
 * bzw. lesen das am Angebot festgehaltene `sternGewicht`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { SPONSOR_MIX } from "@/lib/resolve/sponsor-mix";

export type SponsorSterneGewicht = "alt" | "neu";

export type SponsorSterneGewichtWechsel = RegelWechsel<SponsorSterneGewicht>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type SponsorSterneGewichtStempel = RegelStempel<SponsorSterneGewicht> & { ursprung?: "neu" };

export const SPONSOR_STERNE_GEWICHT_VORGABE: SponsorSterneGewicht = "neu";

const kern = definiereRegelStempel<SponsorSterneGewicht>({
  feld: "sponsorSterneGewicht",
  envName: "OLY_SPONSOR_STERNE_GEWICHT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_STERNE_GEWICHT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorSterneGewichtSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorSterneGewicht?: SponsorSterneGewichtStempel | null } | null };

/** Wurde dieses Spiel als Sternegewicht-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSponsorSterneGewichtSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorSterneGewicht?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sternegewicht-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorSterneGewicht {
  return istSponsorSterneGewichtSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorSterneGewichtStempelNachLaden(gameState: Quelle, schalter?: SponsorSterneGewicht): SponsorSterneGewichtStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorSterneGewicht> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorSterneGewichtStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorSterneGewicht;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorSterneGewicht: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorSterneGewicht`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorSterneGewicht<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorSterneGewichtStempelNachLaden(gameState as Quelle), istSponsorSterneGewichtSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorSterneGewichtNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorSterneGewicht) && !istSponsorSterneGewichtSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer alle Rechenstellen). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorSterneGewichtFuer(gameState: Quelle, matchdayId?: string | null): SponsorSterneGewicht {
  const stempel = gameState?.seasonState?.sponsorSterneGewicht;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_STERNE_GEWICHT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorSterneGewichtNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_STERNE_GEWICHT"] ?? process.env["OLY_SPONSOR_STERNE_GEWICHT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** DIE EINE QUELLE fuer das Gewicht des Sternunterschieds unter `sponsorMix`; ohne Spielstand und bei Notbremse das alte. */
export function sponsorSternGewichtFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): number {
  if (!gameState || sponsorSterneGewichtNotbremse()) return SPONSOR_MIX.sternGewicht;
  return sponsorSterneGewichtFuer(gameState, matchdayId) === "neu" ? SPONSOR_MIX.sternGewichtNeu : SPONSOR_MIX.sternGewicht;
}
