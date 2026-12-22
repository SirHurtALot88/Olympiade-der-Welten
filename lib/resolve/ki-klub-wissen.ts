/**
 * REGEL KI_KLUB_WISSEN (22.12., Doku `docs/regeln/ki-klub-wissen.md`).
 *
 * Chris 22.12.: „KI darf nur das sehen was ei nspieler auch sehen darf -> somit ist scouting der wichtige faktor um gute angebote zu machen sonst koennen dei auch mal ins klo greifen und zu viel fuer
 * einen mittelmass spieler bezahlen“.
 *
 *   "neu"  unsere KI-Klubs rechnen ihre Gebote mit ihrer Schaetzung des Marktwerts (dieselbe Spanne wie der Mensch), den Wunschpreis kennen sie erst voll gescoutet oder nach der Gegenforderung
 *   "alt"  wie vorher (echter Marktwert und echter Richtpreis)
 *
 * Wirkt nur zusammen mit `marktwertNebel` (ohne Spanne gibt es nichts zu schaetzen). NUR NEUE SPIELE; Rueckweg `OLY_KI_KLUB_WISSEN=alt`
 * (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiKlubWissenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKlubWissen = "alt" | "neu";

export type KiKlubWissenWechsel = RegelWechsel<KiKlubWissen>;

/** `ursprung: "neu"` = das Spiel wurde als Klub-Wissen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiKlubWissenStempel = RegelStempel<KiKlubWissen> & { ursprung?: "neu" };

export const KI_KLUB_WISSEN_VORGABE: KiKlubWissen = "neu";

const kern = definiereRegelStempel<KiKlubWissen>({
  feld: "kiKlubWissen",
  envName: "OLY_KI_KLUB_WISSEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KLUB_WISSEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKlubWissenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiKlubWissen?: KiKlubWissenStempel | null } | null };

/** Wurde dieses Spiel als Klub-Wissen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiKlubWissenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiKlubWissen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Klub-Wissen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiKlubWissen {
  return istKiKlubWissenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiKlubWissenStempelNachLaden(gameState: Quelle, schalter?: KiKlubWissen): KiKlubWissenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiKlubWissen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiKlubWissenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiKlubWissen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiKlubWissen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiKlubWissen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiKlubWissen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiKlubWissenStempelNachLaden(gameState as Quelle), istKiKlubWissenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiKlubWissenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiKlubWissen) && !istKiKlubWissenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiKlubWissenFuer(gameState: Quelle, matchdayId?: string | null): KiKlubWissen {
  const stempel = gameState?.seasonState?.kiKlubWissen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_KLUB_WISSEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiKlubWissenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_KLUB_WISSEN"] ?? process.env["OLY_KI_KLUB_WISSEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Rechnen die KI-Klubs mit ihrem Wissen statt mit den echten Werten? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiKlubWissenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiKlubWissenNotbremse()) return false;
  return kiKlubWissenFuer(gameState, matchdayId) === "neu";
}
