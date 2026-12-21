/**
 * REGEL KI-KAEUFER (S6, 21.12.; Doku `docs/regeln/ki-kaeufer.md`, baut auf `verhandlungSpielraum`).
 *
 * Chris 21.12.: Verhandlungen wie im Football Manager, auch wenn die KI kauft. KI-Klubs legen aus ihren Gebote-Listen (`seasonState.kiGebote`) echte Angebote an KI- und menschliche Verkaeufer, eroeffnen unter ihrer
 * Zahlungsbereitschaft, verhandeln in hoechstens zwei eigenen Runden nach, waehlen Sofortgeld oder Raten nach der Vorliebe des Verkaeufers und koennen scheitern (zu teuer). Wo es passt, bieten sie einen Weiterverkaufsanteil
 * (S7) statt mehr Bargeld und ziehen die Ausstiegsklausel eines Spielers (S8).
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleKiKaeuferNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_KI_KAEUFER=alt` ab dem naechsten gewerteten Spieltag (keine neuen KI-Angebote, die KI antwortet nicht mehr auf Gegenforderungen, wie vorher), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.kiKaeufer`); jede Rechenstelle fragt `kiKaeuferAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKaeufer = "alt" | "neu";

export type KiKaeuferWechsel = RegelWechsel<KiKaeufer>;

/** `ursprung: "neu"` = das Spiel wurde als KI-Kaeufer-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiKaeuferStempel = RegelStempel<KiKaeufer> & { ursprung?: "neu" };

export const KI_KAEUFER_VORGABE: KiKaeufer = "neu";

const kern = definiereRegelStempel<KiKaeufer>({
  feld: "kiKaeufer",
  envName: "OLY_KI_KAEUFER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KAEUFER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKaeuferSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiKaeufer?: KiKaeuferStempel | null } | null };

/** Wurde dieses Spiel als KI-Kaeufer-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiKaeuferSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiKaeufer?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als KI-Kaeufer-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiKaeufer {
  return istKiKaeuferSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiKaeuferStempelNachLaden(gameState: Quelle, schalter?: KiKaeufer): KiKaeuferStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiKaeufer> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiKaeuferStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiKaeufer;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiKaeufer: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiKaeufer`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiKaeufer<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiKaeuferStempelNachLaden(gameState as Quelle), istKiKaeuferSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiKaeuferNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiKaeufer) && !istKiKaeuferSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiKaeuferFuer(gameState: Quelle, matchdayId?: string | null): KiKaeufer {
  const stempel = gameState?.seasonState?.kiKaeufer;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_KAEUFER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiKaeuferNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_KAEUFER"] ?? process.env["OLY_KI_KAEUFER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es Klauseln im Angebot und im Spielergespraech (Weiterverkaufsanteil, Einsatz-Bonus, Ausstiegsklausel, Einsatzpraemie)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiKaeuferAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiKaeuferNotbremse()) return false;
  return kiKaeuferFuer(gameState, matchdayId) === "neu";
}
