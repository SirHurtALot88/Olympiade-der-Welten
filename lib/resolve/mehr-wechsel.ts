/**
 * REGEL MEHR_WECHSEL (22.12., Doku `docs/regeln/mehr-wechsel.md`).
 *
 * Chris, 22.12.: „Was wir auf jeden Fall machen müssen, ist noch mehr Wechsel forcieren. Weil wir ja gesagt haben, wir haben 200 Teams. So um die 600 oder was Wechsel müssen es ja schon sein.“ und
 * „eigentlich müsste der Großteil davon dann zwischen den Teams stattfinden.“
 *
 * Wirkung (nur KI-Klubs und Ausland; Menschen-Teams fasst die Regel nie an): mehr Gebote je Fenster mit Nachrücken aufs nächstbeste Ziel, Angebote über Marktwert bei viel freiem Geld,
 * reiche volle Klubs lösen einen schwachen Spieler (erst an einen Klub, sonst gegen Abfindung) gekoppelt an den Kauf, und im Ausland kaufen alle Klubs mit Geld statt nur jeder achte.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `gehaltPuffer`). Rueckweg `OLY_MEHR_WECHSEL=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `mehrWechselAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MehrWechsel = "alt" | "neu";

export type MehrWechselWechsel = RegelWechsel<MehrWechsel>;

/** `ursprung: "neu"` = das Spiel wurde als Mehr-Wechsel-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type MehrWechselStempel = RegelStempel<MehrWechsel> & { ursprung?: "neu" };

export const MEHR_WECHSEL_VORGABE: MehrWechsel = "neu";

const kern = definiereRegelStempel<MehrWechsel>({
  feld: "mehrWechsel",
  envName: "OLY_MEHR_WECHSEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MEHR_WECHSEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const mehrWechselSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { mehrWechsel?: MehrWechselStempel | null } | null };

/** Wurde dieses Spiel als Mehr-Wechsel-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istMehrWechselSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.mehrWechsel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Mehr-Wechsel-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MehrWechsel {
  return istMehrWechselSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function mehrWechselStempelNachLaden(gameState: Quelle, schalter?: MehrWechsel): MehrWechselStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MehrWechsel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MehrWechselStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).mehrWechsel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, mehrWechsel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.mehrWechsel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMehrWechsel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, mehrWechselStempelNachLaden(gameState as Quelle), istMehrWechselSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMehrWechselNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.mehrWechsel) && !istMehrWechselSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function mehrWechselFuer(gameState: Quelle, matchdayId?: string | null): MehrWechsel {
  const stempel = gameState?.seasonState?.mehrWechsel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_MEHR_WECHSEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function mehrWechselNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MEHR_WECHSEL"] ?? process.env["OLY_MEHR_WECHSEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function mehrWechselAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || mehrWechselNotbremse()) return false;
  return mehrWechselFuer(gameState, matchdayId) === "neu";
}

