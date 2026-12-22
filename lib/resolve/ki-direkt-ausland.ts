/**
 * REGEL KI_DIREKT_AUSLAND (22.12., Doku `docs/regeln/ausland-direktkauf.md`, Abschnitt „KI-Klubs“).
 *
 * Chris 22.12.: „Direkter Kauf ist super wichtig, sowohl unter den Clubs bei uns oder mit den Clubs im Ausland. Der Transfermarkt ist niemals dazwischen bei Verhandlungen.“
 *
 *   "neu"  unsere KI-Klubs bieten ueber den Angebots-Vorgang direkt beim Auslandsklub; kein abgebender KI-Klub (auch im Ausland) faellt unter den Mindestkader;
 *          verkauft ein Mensch selbst unter den Mindestkader, bleibt es erlaubt und er wird gewarnt
 *   "alt"  wie vorher
 *
 * Wirkt nur zusammen mit `auslandDirektkauf` (ohne diesen Weg gibt es keinen Kauf beim Auslandsklub). NUR NEUE SPIELE; Rueckweg `OLY_KI_DIREKT_AUSLAND=alt`
 * (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiDirektAuslandAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDirektAusland = "alt" | "neu";

export type KiDirektAuslandWechsel = RegelWechsel<KiDirektAusland>;

/** `ursprung: "neu"` = das Spiel wurde als Direktkauf-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiDirektAuslandStempel = RegelStempel<KiDirektAusland> & { ursprung?: "neu" };

export const KI_DIREKT_AUSLAND_VORGABE: KiDirektAusland = "neu";

const kern = definiereRegelStempel<KiDirektAusland>({
  feld: "kiDirektAusland",
  envName: "OLY_KI_DIREKT_AUSLAND",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DIREKT_AUSLAND_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDirektAuslandSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiDirektAusland?: KiDirektAuslandStempel | null } | null };

/** Wurde dieses Spiel als Direktkauf-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiDirektAuslandSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiDirektAusland?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Direktkauf-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiDirektAusland {
  return istKiDirektAuslandSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiDirektAuslandStempelNachLaden(gameState: Quelle, schalter?: KiDirektAusland): KiDirektAuslandStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiDirektAusland> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiDirektAuslandStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiDirektAusland;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiDirektAusland: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiDirektAusland`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiDirektAusland<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiDirektAuslandStempelNachLaden(gameState as Quelle), istKiDirektAuslandSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiDirektAuslandNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiDirektAusland) && !istKiDirektAuslandSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiDirektAuslandFuer(gameState: Quelle, matchdayId?: string | null): KiDirektAusland {
  const stempel = gameState?.seasonState?.kiDirektAusland;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_DIREKT_AUSLAND=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiDirektAuslandNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_DIREKT_AUSLAND"] ?? process.env["OLY_KI_DIREKT_AUSLAND"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Regeln fuer KI-Klubs im Direkthandel mit dem Ausland? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiDirektAuslandAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiDirektAuslandNotbremse()) return false;
  return kiDirektAuslandFuer(gameState, matchdayId) === "neu";
}
