/**
 * REGEL KI_KLUB_PFLEGE (29.12., Doku `docs/regeln/ki-klub-pflege.md`).
 *
 * KI-Klubs halten Kapitaen und Vize besetzt, trainieren waehrend der Saison nach dem heutigen Stand (nicht nach dem Saisonstart), und
 * Ausbildungsklubs halten ihre Talente, holen Fuehrungsfiguren und zahlen fuer alte Mitlaeufer keinen Aufschlag.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_KLUB_PFLEGE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiKlubPflegeAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKlubPflege = "alt" | "neu";

export type KiKlubPflegeWechsel = RegelWechsel<KiKlubPflege>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiKlubPflegeStempel = RegelStempel<KiKlubPflege> & { ursprung?: "neu" };

export const KI_KLUB_PFLEGE_VORGABE: KiKlubPflege = "neu";

const kern = definiereRegelStempel<KiKlubPflege>({
  feld: "kiKlubPflege",
  envName: "OLY_KI_KLUB_PFLEGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KLUB_PFLEGE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKlubPflegeSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiKlubPflege?: KiKlubPflegeStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiKlubPflegeSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiKlubPflege?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiKlubPflege {
  return istKiKlubPflegeSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiKlubPflegeStempelNachLaden(gameState: Quelle, schalter?: KiKlubPflege): KiKlubPflegeStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiKlubPflege> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiKlubPflegeStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiKlubPflege;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiKlubPflege: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiKlubPflege`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiKlubPflege<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiKlubPflegeStempelNachLaden(gameState as Quelle), istKiKlubPflegeSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiKlubPflegeNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiKlubPflege) && !istKiKlubPflegeSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiKlubPflegeFuer(gameState: Quelle, matchdayId?: string | null): KiKlubPflege {
  const stempel = gameState?.seasonState?.kiKlubPflege;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_KLUB_PFLEGE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiKlubPflegeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_KLUB_PFLEGE"] ?? process.env["OLY_KI_KLUB_PFLEGE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiKlubPflegeAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiKlubPflegeNotbremse()) return false;
  return kiKlubPflegeFuer(gameState, matchdayId) === "neu";
}
