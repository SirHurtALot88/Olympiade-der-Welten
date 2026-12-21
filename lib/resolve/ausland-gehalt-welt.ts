/**
 * REGEL AUSLAND GEHALT = WELTPREIS (21.12.; Doku `docs/regeln/schatten-welt.md`, Kasten „Weltpreis“; Konzept `transferwelt/freie-stars-21-12/konzept-freie-stars-fassung-2.md`, Scheibe S2).
 *
 * Chris 21.12.: Das Gehalt ist ueberall gleich. Bisher kostete ein Spieler im Ausland `0,22 x MW x Geldkraft` (Aurelien 1,9, Vesperia 0,65), die Einnahmen wuchsen im selben Verhaeltnis:
 * Geld machte die Auslandsklubs nicht staerker, das war eine Rechenkruecke. Mit `neu` zahlt jeder Klub den Weltpreis (Aurelien +5 %, Solmara +3 %, Brumeval und Vesperia +0 %), und die reichen
 * Laender sind staerker, weil sie sich mehr Stars leisten und im Wettbieten um einen Star (ab `GUT_MW`, mindestens zwei Bieter) einen Spielraum ueber dem Weltpreis haben
 * (Aurelien +30 %, Solmara +20 %, Brumeval +8 %, Vesperia +4 %; nur bei starker Passung voll, sonst die Haelfte). Der Gewinner zahlt nur so viel mehr, wie er braucht, um den zweiten zu schlagen.
 *
 * NUR NEUE SPIELE (wie Ligageld und eigene Sponsoren): nur der Weg "neues Spiel" (`stempleAuslandGehaltWeltNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den
 * Wert fort und schalten NIE von `alt` auf `neu`. Rueckweg `OLY_AUSLAND_GEHALT_WELT=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.auslandGehaltWelt`); jede Rechenstelle fragt `auslandGehaltWeltAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandGehaltWelt = "alt" | "neu";

export type AuslandGehaltWeltWechsel = RegelWechsel<AuslandGehaltWelt>;

/** `ursprung: "neu"` = das Spiel wurde als Weltpreis-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandGehaltWeltStempel = RegelStempel<AuslandGehaltWelt> & { ursprung?: "neu" };

export const AUSLAND_GEHALT_WELT_VORGABE: AuslandGehaltWelt = "neu";

const kern = definiereRegelStempel<AuslandGehaltWelt>({
  feld: "auslandGehaltWelt",
  envName: "OLY_AUSLAND_GEHALT_WELT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_GEHALT_WELT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandGehaltWeltSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandGehaltWelt?: AuslandGehaltWeltStempel | null } | null };

/** Wurde dieses Spiel als Weltpreis-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandGehaltWeltSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandGehaltWelt?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Weltpreis-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandGehaltWelt {
  return istAuslandGehaltWeltSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandGehaltWeltStempelNachLaden(gameState: Quelle, schalter?: AuslandGehaltWelt): AuslandGehaltWeltStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandGehaltWelt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandGehaltWeltStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandGehaltWelt;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandGehaltWelt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandGehaltWelt`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandGehaltWelt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandGehaltWeltStempelNachLaden(gameState as Quelle), istAuslandGehaltWeltSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandGehaltWeltNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandGehaltWelt) && !istAuslandGehaltWeltSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandGehaltWeltFuer(gameState: Quelle, matchdayId?: string | null): AuslandGehaltWelt {
  const stempel = gameState?.seasonState?.auslandGehaltWelt;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_GEHALT_WELT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandGehaltWeltNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_GEHALT_WELT"] ?? process.env["OLY_AUSLAND_GEHALT_WELT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Weltpreis im Ausland? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandGehaltWeltAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandGehaltWeltNotbremse()) return false;
  return auslandGehaltWeltFuer(gameState, matchdayId) === "neu";
}
