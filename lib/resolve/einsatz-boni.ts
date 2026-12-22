/**
 * REGEL EINSATZ_BONI (22.12.; Doku `docs/regeln/einsatz-boni.md`, baut auf `verhandlungKlauseln`).
 *
 * Chris 22.12.: „hier müsste man einstellen ab wie vielen einsätzen? 5 10 15 20 25 30?“ und „Bonus pro Spieltag fehlt über 5 10 15 bis 30 auch mit X pro spieltag“.
 * Neben dem einmaligen Bonus ab X Einsaetzen gibt es einen Bonus je Spieltag mit Einsatz (hoechstens 5 bis 30 Spieltage); der Verkaeufer wertet eine hoehere
 * Schwelle strikt weniger (unsicherer und spaeter).
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleEinsatzBoniNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_EINSATZ_BONI=alt` ab dem naechsten gewerteten Spieltag (kein neuer Bonus je Spieltag, bestehende Vertraege werden weiter gebucht), Notbremse `alt-sofort`.
 * Gebucht werden die Vertraege ueber `bucheKlauseln` (Notbremse dort: `OLY_VERHANDLUNG_KLAUSELN=alt-sofort`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.einsatzBoni`); jede Rechenstelle fragt `einsatzBoniAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type EinsatzBoni = "alt" | "neu";

export type EinsatzBoniWechsel = RegelWechsel<EinsatzBoni>;

/** `ursprung: "neu"` = das Spiel wurde als Einsatz-Boni-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type EinsatzBoniStempel = RegelStempel<EinsatzBoni> & { ursprung?: "neu" };

export const EINSATZ_BONI_VORGABE: EinsatzBoni = "neu";

const kern = definiereRegelStempel<EinsatzBoni>({
  feld: "einsatzBoni",
  envName: "OLY_EINSATZ_BONI",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EINSATZ_BONI_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const einsatzBoniSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { einsatzBoni?: EinsatzBoniStempel | null } | null };

/** Wurde dieses Spiel als Einsatz-Boni-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istEinsatzBoniSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.einsatzBoni?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Einsatz-Boni-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): EinsatzBoni {
  return istEinsatzBoniSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function einsatzBoniStempelNachLaden(gameState: Quelle, schalter?: EinsatzBoni): EinsatzBoniStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<EinsatzBoni> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EinsatzBoniStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).einsatzBoni;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, einsatzBoni: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.einsatzBoni`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleEinsatzBoni<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, einsatzBoniStempelNachLaden(gameState as Quelle), istEinsatzBoniSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleEinsatzBoniNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.einsatzBoni) && !istEinsatzBoniSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function einsatzBoniFuer(gameState: Quelle, matchdayId?: string | null): EinsatzBoni {
  const stempel = gameState?.seasonState?.einsatzBoni;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_EINSATZ_BONI=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function einsatzBoniNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_EINSATZ_BONI"] ?? process.env["OLY_EINSATZ_BONI"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Einsatz-Boni (Bonus je Spieltag, neue Bewertung der Schwelle)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function einsatzBoniAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || einsatzBoniNotbremse()) return false;
  return einsatzBoniFuer(gameState, matchdayId) === "neu";
}
