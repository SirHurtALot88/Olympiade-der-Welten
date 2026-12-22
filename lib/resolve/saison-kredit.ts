/**
 * REGEL SAISON_KREDIT (22.12.; Doku `docs/regeln/saison-kredit.md`, Chris 22.12.: „eine negative Kasse darf nicht ignoriert werden … ich will nicht dass jeden
 * Spieltag geschaut wird oh wieder -0,3 ich nehme einen neuen Kredit. Kredite immer nur in 1m Schritten!“).
 *
 *   "neu"  droht laut Prognose bis Saisonende ein Minus, nimmt ein KI-Team EINEN Kredit, der den tiefsten Stand samt Luft deckt; Kredite nur in ganzen C;
 *          Rahmen, Schuldendienst-Grenze und Sparauflage sperren einen Kredit für die Zahlungsfähigkeit nicht (dafür teurer). Menschen werden gewarnt.
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleSaisonKreditNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort.
 * Rückweg `OLY_SAISON_KREDIT=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `saisonKreditAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SaisonKredit = "alt" | "neu";

export type SaisonKreditWechsel = RegelWechsel<SaisonKredit>;

/** `ursprung: "neu"` = das Spiel wurde mit Saison-Kredit angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SaisonKreditStempel = RegelStempel<SaisonKredit> & { ursprung?: "neu" };

export const SAISON_KREDIT_VORGABE: SaisonKredit = "neu";

const kern = definiereRegelStempel<SaisonKredit>({
  feld: "saisonKredit",
  envName: "OLY_SAISON_KREDIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SAISON_KREDIT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const saisonKreditSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { saisonKredit?: SaisonKreditStempel | null } | null };

function istSaisonKreditSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.saisonKredit?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Saison-Kredit angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SaisonKredit {
  return istSaisonKreditSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function saisonKreditStempelNachLaden(gameState: Quelle, schalter?: SaisonKredit): SaisonKreditStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SaisonKredit> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SaisonKreditStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).saisonKredit;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, saisonKredit: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.saisonKredit`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSaisonKredit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, saisonKreditStempelNachLaden(gameState as Quelle), istSaisonKreditSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSaisonKreditNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.saisonKredit) && !istSaisonKreditSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function saisonKreditFuer(gameState: Quelle, matchdayId?: string | null): SaisonKredit {
  const stempel = gameState?.seasonState?.saisonKredit;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SAISON_KREDIT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function saisonKreditNotbremse(): boolean {
  const roh = (process.env["OLY_SAISON_KREDIT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Saison-Kredit? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function saisonKreditAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || saisonKreditNotbremse()) return false;
  return saisonKreditFuer(gameState, matchdayId) === "neu";
}

