/**
 * REGEL KAUF_BEDARF (22.12., Doku `docs/regeln/kauf-bedarf.md`).
 *
 * Chris 22.12.: 16 bis 17 Kaeufe unserer Spieler durch das Ausland sind zu wenig; die KI (auch unsere) soll gezielt die Besten in POW, SPE, MEN und SOC holen.
 *
 *   "neu"  Auslandsklubs kaufen zusaetzlich nach Bedarf (Spezialist, Talent, Nachfolger fuer alternde Stars), ohne feste Zahl; unsere KI-Klubs gewichten Spezialisten hoeher
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_KAUF_BEDARF=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaufBedarfAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufBedarf = "alt" | "neu";

export type KaufBedarfWechsel = RegelWechsel<KaufBedarf>;

/** `ursprung: "neu"` = das Spiel wurde als Bedarfskauf-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaufBedarfStempel = RegelStempel<KaufBedarf> & { ursprung?: "neu" };

export const KAUF_BEDARF_VORGABE: KaufBedarf = "neu";

const kern = definiereRegelStempel<KaufBedarf>({
  feld: "kaufBedarf",
  envName: "OLY_KAUF_BEDARF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_BEDARF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufBedarfSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaufBedarf?: KaufBedarfStempel | null } | null };

/** Wurde dieses Spiel als Bedarfskauf-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaufBedarfSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaufBedarf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Bedarfskauf-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaufBedarf {
  return istKaufBedarfSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaufBedarfStempelNachLaden(gameState: Quelle, schalter?: KaufBedarf): KaufBedarfStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaufBedarf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaufBedarfStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaufBedarf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaufBedarf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaufBedarf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaufBedarf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaufBedarfStempelNachLaden(gameState as Quelle), istKaufBedarfSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaufBedarfNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaufBedarf) && !istKaufBedarfSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaufBedarfFuer(gameState: Quelle, matchdayId?: string | null): KaufBedarf {
  const stempel = gameState?.seasonState?.kaufBedarf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KAUF_BEDARF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaufBedarfNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KAUF_BEDARF"] ?? process.env["OLY_KAUF_BEDARF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaufBedarfAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaufBedarfNotbremse()) return false;
  return kaufBedarfFuer(gameState, matchdayId) === "neu";
}
