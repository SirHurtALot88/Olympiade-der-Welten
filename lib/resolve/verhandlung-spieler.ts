/**
 * REGEL VERHANDLUNG-SPIELER (S5, 21.12.; Doku `docs/regeln/verhandlung-spieler.md`, baut auf `verhandlungSpielraum`).
 *
 * Chris 21.12.: Verhandlungen muessen sich nach Football Manager anfuehlen. Nach der Einigung der Klubs verhandelt der Spieler selbst (Gehalt, Laufzeit, Kaderrolle wie im FM:
 * Star, Schluesselspieler, Stammspieler, Rotation, Ersatz, Reserve). Das Rollen-Versprechen wird gespeichert; die Abweichung zwischen echten Einsaetzen und Versprechen wirkt auf Moral und Wechselwunsch.
 * Er darf selten auch nach der Klub-Einigung nein sagen; ein Scheitern gibt die Klub-Einigung (das reservierte Geld) frei.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVerhandlungSpielerNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_VERHANDLUNG_SPIELER=alt` ab dem naechsten gewerteten Spieltag (kein Spielergespraech, Kauf mit Standard-Konditionen, Versprechen wirken nicht mehr), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verhandlungSpieler`); jede Rechenstelle fragt `verhandlungSpielerAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungSpieler = "alt" | "neu";

export type VerhandlungSpielerWechsel = RegelWechsel<VerhandlungSpieler>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungs-Spieler-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungSpielerStempel = RegelStempel<VerhandlungSpieler> & { ursprung?: "neu" };

export const VERHANDLUNG_SPIELER_VORGABE: VerhandlungSpieler = "neu";

const kern = definiereRegelStempel<VerhandlungSpieler>({
  feld: "verhandlungSpieler",
  envName: "OLY_VERHANDLUNG_SPIELER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_SPIELER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungSpielerSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungSpieler?: VerhandlungSpielerStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungs-Spieler-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerhandlungSpielerSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungSpieler?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungs-Spieler-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerhandlungSpieler {
  return istVerhandlungSpielerSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungSpielerStempelNachLaden(gameState: Quelle, schalter?: VerhandlungSpieler): VerhandlungSpielerStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerhandlungSpieler> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungSpielerStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungSpieler;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungSpieler: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungSpieler`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungSpieler<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungSpielerStempelNachLaden(gameState as Quelle), istVerhandlungSpielerSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungSpielerNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungSpieler) && !istVerhandlungSpielerSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungSpielerFuer(gameState: Quelle, matchdayId?: string | null): VerhandlungSpieler {
  const stempel = gameState?.seasonState?.verhandlungSpieler;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNG_SPIELER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungSpielerNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG_SPIELER"] ?? process.env["OLY_VERHANDLUNG_SPIELER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Redet der Spieler nach der Klub-Einigung selbst mit (Gespraech, Kaderrolle, Versprechen)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verhandlungSpielerAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungSpielerNotbremse()) return false;
  return verhandlungSpielerFuer(gameState, matchdayId) === "neu";
}
