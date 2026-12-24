/**
 * REGEL SPONSOR-TREUE UND LIGA-2-SOCKEL (24.12., Chris: "finde treue wird zu wenig belohnt und denkst du 10,7 sponsor fuer 2. liga passt? aber dann 13 bonus fuer erreichen des ziels?").
 *
 * Mit `neu`:
 *   - Treuebonus hoeher (`SPONSOR_TREUE_NEU`) und er zaehlt die Saisons mit der Marke ueber Verlaengerungen hinweg (bisher begann jeder neue Vertrag wieder bei Jahr 1).
 *   - Liga 2: Ziel-Hoechstbetrag kleiner (`SPONSOR_LIGA2.zielMax`), der Plan-Wert der Kuerzung (50 %) kommt fest in den Sockel (`sockelPlus` am Angebot). Erwartung je Klub gleich.
 * Beides steht am Angebot bzw. Vertrag (`SponsorSterneProfil.treueUeberSaisons` / `sockelPlus`), laufende Vertraege behalten ihre Zahlen.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleSponsorTreueNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_SPONSOR_TREUE=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`. Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.sponsorTreue`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorTreue = "alt" | "neu";

export type SponsorTreueWechsel = RegelWechsel<SponsorTreue>;

/** `ursprung: "neu"` = das Spiel wurde als Sponsor-Treue-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SponsorTreueStempel = RegelStempel<SponsorTreue> & { ursprung?: "neu" };

export const SPONSOR_TREUE_VORGABE: SponsorTreue = "neu";

const kern = definiereRegelStempel<SponsorTreue>({
  feld: "sponsorTreue",
  envName: "OLY_SPONSOR_TREUE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_TREUE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorTreueSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorTreue?: SponsorTreueStempel | null } | null };

/** Wurde dieses Spiel als Sponsor-Treue-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSponsorTreueSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorTreue?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sponsor-Treue-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorTreue {
  return istSponsorTreueSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorTreueStempelNachLaden(gameState: Quelle, schalter?: SponsorTreue): SponsorTreueStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorTreue> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorTreueStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorTreue;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorTreue: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorTreue`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorTreue<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorTreueStempelNachLaden(gameState as Quelle), istSponsorTreueSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorTreueNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorTreue) && !istSponsorTreueSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorTreueFuer(gameState: Quelle, matchdayId?: string | null): SponsorTreue {
  const stempel = gameState?.seasonState?.sponsorTreue;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_TREUE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorTreueNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_TREUE"] ?? process.env["OLY_SPONSOR_TREUE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten Treue und Liga-2-Sockel der neuen Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function sponsorTreueAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sponsorTreueNotbremse()) return false;
  return sponsorTreueFuer(gameState, matchdayId) === "neu";
}
