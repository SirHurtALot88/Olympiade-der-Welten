/**
 * REGEL SPONSOR-VERTRAGSFORM (24.12., Bauanleitung `sponsoren-24-12.md`, Doku `docs/regeln/sponsor-vertragsform.md`).
 *
 * Chris, 24.12.: die drei Angebote lagen bei „10,6, 10,7, 10,7 … alle relativ kompakt“; „ja das sponsor ding klingt besser! und dann etwas größere unterschiede je nach 1-5 sterne
 * noch damit es sich auswirkt also nicht 10,7 vs 10,6“. Mit `neu`:
 *   - Sterne skalieren den Sponsorwert des Klubs (0,60 bis 1,50) und das Ziel (je Stern eine Stufe leichter oder schwerer).
 *   - Jedes Angebot hat eine Form: Sicher, Ausgewogen oder Risiko (fester Betrag und „Bonus bis zu“).
 *   - Geld ab der halben Strecke zum Ziel, anteilig, nie ein Abzug.
 * Rechnung: `lib/sponsors/sponsor-vertragsform-modell.ts`. Alles steht am Angebot bzw. Vertrag (`SponsorSterneProfil.form`), laufende Vertraege behalten ihre Zahlen.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleSponsorVertragsformNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE
 * von `alt` auf `neu`. Rueckweg `OLY_SPONSOR_VERTRAGSFORM=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`. Gezeigt = gebucht: die Regel steht IM SPIELSTAND
 * (`seasonState.sponsorVertragsform`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorVertragsform = "alt" | "neu";

export type SponsorVertragsformWechsel = RegelWechsel<SponsorVertragsform>;

/** `ursprung: "neu"` = das Spiel wurde als Vertragsform-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SponsorVertragsformStempel = RegelStempel<SponsorVertragsform> & { ursprung?: "neu" };

export const SPONSOR_VERTRAGSFORM_VORGABE: SponsorVertragsform = "neu";

const kern = definiereRegelStempel<SponsorVertragsform>({
  feld: "sponsorVertragsform",
  envName: "OLY_SPONSOR_VERTRAGSFORM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_VERTRAGSFORM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorVertragsformSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorVertragsform?: SponsorVertragsformStempel | null } | null };

function istVertragsformSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorVertragsform?.ursprung === "neu";
}

/** Ein Spiel, das nie als Vertragsform-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorVertragsform {
  return istVertragsformSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorVertragsformStempelNachLaden(gameState: Quelle, schalter?: SponsorVertragsform): SponsorVertragsformStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorVertragsform> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorVertragsformStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorVertragsform;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorVertragsform: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorVertragsform`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorVertragsform<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorVertragsformStempelNachLaden(gameState as Quelle), istVertragsformSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorVertragsformNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorVertragsform) && !istVertragsformSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorVertragsformFuer(gameState: Quelle, matchdayId?: string | null): SponsorVertragsform {
  const stempel = gameState?.seasonState?.sponsorVertragsform;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_VERTRAGSFORM=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorVertragsformNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_VERTRAGSFORM"] ?? process.env["OLY_SPONSOR_VERTRAGSFORM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Vertragsformen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function sponsorVertragsformAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sponsorVertragsformNotbremse()) return false;
  return sponsorVertragsformFuer(gameState, matchdayId) === "neu";
}
