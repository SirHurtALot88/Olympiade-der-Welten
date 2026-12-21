/**
 * REGEL VK_WEG (21.12., Doku `docs/regeln/vk-weg.md`, Kern `lib/market/transfermarkt-sale-factor.ts`).
 *
 * Anlass, Chris 21.12.: „Der VK faellt weg. Wir haben ja jetzt auch nicht mehr das mit den Brackets. Ein Spieler mit hoeherem VK als Marktwert darf es gar nicht mehr geben, der Marktwert entwickelt
 * sich ja jetzt aus anderen Faktoren.“ Der Verkaufswert (VK = Marktwert x Verkaufsfaktor aus Preis-Bracket und Leistungsrang, bis 1,65) ist im neuen Marktwert-Modell ueberfluessig.
 *
 *   "neu"  Verkaufsfaktor immer 1 (kein Bracket-Rang, kein Auf- oder Abschlag), der Preis eines Verkaufs liegt nie ueber dem Marktwert; VK-Spalten, -Kacheln und -Knoepfe entfallen in der Anzeige.
 *          Wo ein Preis gebraucht wird, steht der Marktwert bzw. die Ablöse-Forderung.
 *   "alt"  Verkaufsfaktor aus Bracket und Rang wie bisher (Rueckweg)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleVkWegNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VK_WEG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort fuer jeden Spielstand). Abfrage nur `vkWegAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 * Gezeigt = gebucht: Anzeige und Rechnung lesen dieselbe Funktion.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VkWeg = "alt" | "neu";

export type VkWegWechsel = RegelWechsel<VkWeg>;

/** `ursprung: "neu"` = das Spiel wurde als VK-Weg-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VkWegStempel = RegelStempel<VkWeg> & { ursprung?: "neu" };

export const VK_WEG_VORGABE: VkWeg = "neu";

/** Anzeige (Chris 21.12., PM): der VK steht in KEINEM Spielstand mehr in der Oberfläche, auch nicht in laufenden. Nur die Preis-Rechnung hängt am Stempel. */
export const VK_ANZEIGE_WEG = true;

const kern = definiereRegelStempel<VkWeg>({
  feld: "vkWeg",
  envName: "OLY_VK_WEG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VK_WEG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vkWegSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vkWeg?: VkWegStempel | null } | null };

/** Wurde dieses Spiel als VK-Weg-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVkWegSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vkWeg?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als VK-Weg-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VkWeg {
  return istVkWegSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vkWegStempelNachLaden(gameState: Quelle, schalter?: VkWeg): VkWegStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VkWeg> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VkWegStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vkWeg;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vkWeg: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vkWeg`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVkWeg<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vkWegStempelNachLaden(gameState as Quelle), istVkWegSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVkWegNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vkWeg) && !istVkWegSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vkWegFuer(gameState: Quelle, matchdayId?: string | null): VkWeg {
  const stempel = gameState?.seasonState?.vkWeg;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VK_WEG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vkWegNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VK_WEG"] ?? process.env["OLY_VK_WEG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die VK-Weg? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vkWegAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vkWegNotbremse()) return false;
  return vkWegFuer(gameState, matchdayId) === "neu";
}
