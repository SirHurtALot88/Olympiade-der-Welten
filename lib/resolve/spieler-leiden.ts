/**
 * REGEL SPIELER_LEIDEN (23.12., Langzeit-Leiden, Regeldatei `docs/regeln/spieler-leiden.md`, Konzept `/mnt/project-files/spieler-leiden/konzept-21-12.md`).
 *
 * Anlass, Chris 23.12.: „chronische Leiden gehören ja auch mit dazu ... so chronische Leiden und Depressionen aus anderen Sachen ... daher ist es cool, wenn die so einen Trigger haben
 * und nur in sehr seltenen Fällen einfach so auftreten. Aber ich würde sie schon gerne auch in-game mit drin haben, wenn ich jetzt spiele.“
 *
 *   "neu"  Leiden entstehen aus Ereignissen (selten ohne Anlass), schwächen Attribute, Training und Moral und heilen (mit Reha-Zentrum besser)
 *   "alt"  keine Leiden (bis 23.12.); ein Wechsel auf "alt" nimmt am nächsten gewerteten Spieltag alle Abzüge zurück
 *
 * NUR NEUE SPIELE (Marke `ursprung: "neu"`, Muster Verletzungsfolgen): ein laufender Spielstand ohne Stempel bleibt `alt`.
 * SCHALTER `OLY_SPIELER_LEIDEN` (Server): leer | "neu" | "an" = neues Spiel bekommt `neu`; "alt" | "aus" = Rückweg ab dem nächsten gewerteten Spieltag; "alt-sofort" | "aus-sofort" = Notbremse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpielerLeiden = "alt" | "neu";

export type SpielerLeidenWechsel = RegelWechsel<SpielerLeiden>;

/** `ursprung: "neu"` = das Spiel wurde mit Leiden angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SpielerLeidenStempel = RegelStempel<SpielerLeiden> & { ursprung?: "neu" };

export const SPIELER_LEIDEN_VORGABE: SpielerLeiden = "neu";

const kern = definiereRegelStempel<SpielerLeiden>({
  feld: "spielerLeiden",
  envName: "OLY_SPIELER_LEIDEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPIELER_LEIDEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spielerLeidenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { spielerLeiden?: SpielerLeidenStempel | null } | null };

/** Wurde dieses Spiel mit Leiden angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSpielerLeidenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.spielerLeiden?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Leiden angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SpielerLeiden {
  return istSpielerLeidenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function spielerLeidenStempelNachLaden(gameState: Quelle, schalter?: SpielerLeiden): SpielerLeidenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SpielerLeiden> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SpielerLeidenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).spielerLeiden;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, spielerLeiden: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.spielerLeiden`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSpielerLeiden<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, spielerLeidenStempelNachLaden(gameState as Quelle), istSpielerLeidenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleSpielerLeidenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleSpielerLeiden(gameState);
  const schonAlt = Boolean(gameState.seasonState.spielerLeiden) && !istSpielerLeidenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function spielerLeidenFuer(gameState: Quelle, matchdayId?: string | null): SpielerLeiden {
  const stempel = gameState?.seasonState?.spielerLeiden;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SPIELER_LEIDEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function spielerLeidenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPIELER_LEIDEN"] ?? process.env["OLY_SPIELER_LEIDEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Leiden? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function spielerLeidenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || spielerLeidenNotbremse()) return false;
  return spielerLeidenFuer(gameState, matchdayId) === "neu";
}
