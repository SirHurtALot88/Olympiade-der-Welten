/**
 * REGEL ANGEBOTS_TISCH (26.12., Doku `docs/regeln/angebots-tisch.md`): der Verhandlungstisch für Angebote zwischen Klubs.
 *
 * Chris 26.12.: „zwischen zusage und absage fehlt verhandeln! nicht einfach was anderes fordern -> echte verhandlung“. Runden, Geduld, letztes Angebot, Platzen, Handschlag;
 * Nachfragen, Druck, zwei Bieter, Tauschspieler und Gehaltszuschuss. Baut auf `verhandlungSpielraum` auf.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleAngebotsTischNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rückweg `OLY_ANGEBOTS_TISCH=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AngebotsTisch = "alt" | "neu";

export type AngebotsTischWechsel = RegelWechsel<AngebotsTisch>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungstisch-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AngebotsTischStempel = RegelStempel<AngebotsTisch> & { ursprung?: "neu" };

export const ANGEBOTS_TISCH_VORGABE: AngebotsTisch = "neu";

const kern = definiereRegelStempel<AngebotsTisch>({
  feld: "angebotsTisch",
  envName: "OLY_ANGEBOTS_TISCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ANGEBOTS_TISCH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const angebotsTischSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { angebotsTisch?: AngebotsTischStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungstisch-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAngebotsTischSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.angebotsTisch?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungstisch-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AngebotsTisch {
  return istAngebotsTischSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function angebotsTischStempelNachLaden(gameState: Quelle, schalter?: AngebotsTisch): AngebotsTischStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AngebotsTisch> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AngebotsTischStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).angebotsTisch;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, angebotsTisch: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.angebotsTisch`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAngebotsTisch<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, angebotsTischStempelNachLaden(gameState as Quelle), istAngebotsTischSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAngebotsTischNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.angebotsTisch) && !istAngebotsTischSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function angebotsTischFuer(gameState: Quelle, matchdayId?: string | null): AngebotsTisch {
  const stempel = gameState?.seasonState?.angebotsTisch;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ANGEBOTS_TISCH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function angebotsTischNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ANGEBOTS_TISCH"] ?? process.env["OLY_ANGEBOTS_TISCH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es den Verhandlungstisch für Angebote? EINE Frage für alle Rechenstellen; ohne Spielstand und bei Notbremse nie. */
export function angebotsTischAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || angebotsTischNotbremse()) return false;
  return angebotsTischFuer(gameState, matchdayId) === "neu";
}
