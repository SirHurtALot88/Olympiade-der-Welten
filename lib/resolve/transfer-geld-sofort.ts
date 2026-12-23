/**
 * REGEL TRANSFER_GELD_SOFORT (22.12.; Doku `docs/regeln/transfer-geld-sofort.md`).
 *
 * Chris 22.12., wörtlich: „die Spieler wechseln ja erst zum Transferfenster das Team. Aber sobald der Deal durch ist, fließt auf jeden Fall schon das erste Geld.“
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_TRANSFER_GELD_SOFORT=alt` ab dem naechsten gewerteten Spieltag (keine neuen Vorab-Zahlungen; schon gezahlte werden beim Wechsel verrechnet),
 * Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.transferGeldSofort`); Rechenstellen fragen `transferGeldSofortAktivFuer`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferGeldSofort = "alt" | "neu";

export type TransferGeldSofortWechsel = RegelWechsel<TransferGeldSofort>;

/** `ursprung: "neu"` = das Spiel wurde als Geld-sofort-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type TransferGeldSofortStempel = RegelStempel<TransferGeldSofort> & { ursprung?: "neu" };

export const TRANSFER_GELD_SOFORT_VORGABE: TransferGeldSofort = "neu";

const kern = definiereRegelStempel<TransferGeldSofort>({
  feld: "transferGeldSofort",
  envName: "OLY_TRANSFER_GELD_SOFORT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFER_GELD_SOFORT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferGeldSofortSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { transferGeldSofort?: TransferGeldSofortStempel | null } | null };

/** Wurde dieses Spiel als Geld-sofort-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istGeldSofortSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.transferGeldSofort?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Geld-sofort-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TransferGeldSofort {
  return istGeldSofortSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function transferGeldSofortStempelNachLaden(gameState: Quelle, schalter?: TransferGeldSofort): TransferGeldSofortStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TransferGeldSofort> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TransferGeldSofortStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).transferGeldSofort;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, transferGeldSofort: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.transferGeldSofort`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTransferGeldSofort<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, transferGeldSofortStempelNachLaden(gameState as Quelle), istGeldSofortSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTransferGeldSofortNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.transferGeldSofort) && !istGeldSofortSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function transferGeldSofortFuer(gameState: Quelle, matchdayId?: string | null): TransferGeldSofort {
  const stempel = gameState?.seasonState?.transferGeldSofort;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TRANSFER_GELD_SOFORT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function transferGeldSofortNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TRANSFER_GELD_SOFORT"] ?? process.env["OLY_TRANSFER_GELD_SOFORT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Fliesst das Geld mit der endgueltigen Bestaetigung (statt erst im Fenster)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function transferGeldSofortAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || transferGeldSofortNotbremse()) return false;
  return transferGeldSofortFuer(gameState, matchdayId) === "neu";
}
