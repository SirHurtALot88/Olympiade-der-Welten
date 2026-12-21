/**
 * REGEL SPONSOR OHNE RANG-PRAEMIEN (21.12., Chris: "Das nach Raengen ist doch eigentlich nicht mehr aktuell, das macht doch jetzt das TV-Ding. Sponsoren haben einen Sockelbetrag und
 * einige Sonderziele, die man erreichen kann, plus das Farb-Partner-Ding"). Der Tabellenplatz wird ueber das Ligageld (TV-Gelder) bezahlt; im Sponsorvertrag gibt es keine Platzgeld-
 * und keine Praemien-Marken mehr.
 *
 * Mit `neu`: jeder Vertrag ist ein SOCKEL-Vertrag (Vertragsart `fest`, jeder Rang zahlt gleich). Das bisherige Rang-Geld wandert zur Haelfte in den Sockel (er ist jetzt sicher) und zur Haelfte
 * in die Sonderziele (hoeherer Ziel-Hoechstbetrag, `SPONSOR_OHNE_RANG` in `lib/sponsors/sponsor-sterne-modell.ts`); der Topf bleibt gleich gross, die Ziel-Reserve (Plan 50 %) kommt
 * wie bisher vorab aus dem Topf. Farb-Partner, Treue und Sponsorentermine bleiben unveraendert. Gilt nur zusammen mit dem Ligageld (sonst zahlt niemand den Tabellenplatz).
 *
 * NUR NEUE SPIELE (wie Ligageld und eigene Sponsoren): nur der Weg "neues Spiel" (`stempleSponsorOhneRangNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den
 * Wert fort und schalten NIE von `alt` auf `neu`. Laufende Vertraege behalten ihre Art. Rueckweg `OLY_SPONSOR_OHNE_RANG=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.sponsorOhneRang`); jede Rechenstelle fragt `sponsorOhneRangGilt(gameState)` (`lib/sponsors/sponsor-ohne-rang.ts`), nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorOhneRang = "alt" | "neu";

export type SponsorOhneRangWechsel = RegelWechsel<SponsorOhneRang>;

/** `ursprung: "neu"` = das Spiel wurde als Sponsor-ohne-Rang-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SponsorOhneRangStempel = RegelStempel<SponsorOhneRang> & { ursprung?: "neu" };

export const SPONSOR_OHNE_RANG_VORGABE: SponsorOhneRang = "neu";

const kern = definiereRegelStempel<SponsorOhneRang>({
  feld: "sponsorOhneRang",
  envName: "OLY_SPONSOR_OHNE_RANG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_OHNE_RANG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorOhneRangSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorOhneRang?: SponsorOhneRangStempel | null } | null };

/** Wurde dieses Spiel als Sponsor-ohne-Rang-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSponsorOhneRangSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorOhneRang?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sponsor-ohne-Rang-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorOhneRang {
  return istSponsorOhneRangSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorOhneRangStempelNachLaden(gameState: Quelle, schalter?: SponsorOhneRang): SponsorOhneRangStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorOhneRang> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorOhneRangStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorOhneRang;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorOhneRang: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorOhneRang`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorOhneRang<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorOhneRangStempelNachLaden(gameState as Quelle), istSponsorOhneRangSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorOhneRangNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorOhneRang) && !istSponsorOhneRangSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorOhneRangFuer(gameState: Quelle, matchdayId?: string | null): SponsorOhneRang {
  const stempel = gameState?.seasonState?.sponsorOhneRang;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_OHNE_RANG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorOhneRangNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_OHNE_RANG"] ?? process.env["OLY_SPONSOR_OHNE_RANG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Sponsor-Vertrag ohne Rang-Praemien (Stempel allein, ohne Ligageld-Pruefung; Rechenstellen fragen `sponsorOhneRangGilt`)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function sponsorOhneRangAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sponsorOhneRangNotbremse()) return false;
  return sponsorOhneRangFuer(gameState, matchdayId) === "neu";
}
