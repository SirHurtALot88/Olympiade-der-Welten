/**
 * REGEL SCHEIN-ZIEL BEIM SPONSOR (22.12., Sichtung Fund S4; PM-Entscheid aus Chris' Regel "Sponsor ohne Rang-Praemien"). Jeder Sterne-Vertrag traegt eine Komponente
 * "Leistung nach Endrang" mit Zielwert 1 und 0 C. Der Vorstand spiegelte sie als Ziel "Top 1" und wertete sie: Platz 1 +0,35 Vertrauen, ab Platz 4 -0,35, auch bei KI-Teams.
 *
 * Mit `neu` zaehlt dieses Platzhalter-Ziel NIRGENDS: es wird nicht als Vorstandsziel angelegt, wirkt also weder auf Vertrauen und Druck noch auf KI-Entscheidungen, Warnungen
 * oder die Abrechnung. Die Vertragskomponente selbst bleibt (Geldrechnung unveraendert, 0 C). Frage: `sponsorScheinZielAktivFuer`; Filter: `lib/sponsors/sponsor-platzhalter-ziel.ts`.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleSponsorScheinZielNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt`
 * auf `neu`. Bewusst ein eigener Stempel (nicht `sponsorOhneRang`), damit schon laufende neue Spiele sich nicht mitten in der Saison aendern.
 * Rueckweg `OLY_SPONSOR_SCHEIN_ZIEL=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.sponsorScheinZiel`), nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorScheinZiel = "alt" | "neu";

export type SponsorScheinZielWechsel = RegelWechsel<SponsorScheinZiel>;

/** `ursprung: "neu"` = das Spiel wurde als Sponsor-Schein-Ziel-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SponsorScheinZielStempel = RegelStempel<SponsorScheinZiel> & { ursprung?: "neu" };

export const SPONSOR_SCHEIN_ZIEL_VORGABE: SponsorScheinZiel = "neu";

const kern = definiereRegelStempel<SponsorScheinZiel>({
  feld: "sponsorScheinZiel",
  envName: "OLY_SPONSOR_SCHEIN_ZIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_SCHEIN_ZIEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorScheinZielSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorScheinZiel?: SponsorScheinZielStempel | null } | null };

/** Wurde dieses Spiel als Sponsor-Schein-Ziel-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSponsorScheinZielSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sponsorScheinZiel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sponsor-Schein-Ziel-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SponsorScheinZiel {
  return istSponsorScheinZielSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sponsorScheinZielStempelNachLaden(gameState: Quelle, schalter?: SponsorScheinZiel): SponsorScheinZielStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SponsorScheinZiel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SponsorScheinZielStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sponsorScheinZiel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorScheinZiel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sponsorScheinZiel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSponsorScheinZiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sponsorScheinZielStempelNachLaden(gameState as Quelle), istSponsorScheinZielSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSponsorScheinZielNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sponsorScheinZiel) && !istSponsorScheinZielSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sponsorScheinZielFuer(gameState: Quelle, matchdayId?: string | null): SponsorScheinZiel {
  const stempel = gameState?.seasonState?.sponsorScheinZiel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPONSOR_SCHEIN_ZIEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sponsorScheinZielNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_SCHEIN_ZIEL"] ?? process.env["OLY_SPONSOR_SCHEIN_ZIEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Ist das Platzhalter-Ziel in diesem Spielstand abgeschaltet? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function sponsorScheinZielAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sponsorScheinZielNotbremse()) return false;
  return sponsorScheinZielFuer(gameState, matchdayId) === "neu";
}
