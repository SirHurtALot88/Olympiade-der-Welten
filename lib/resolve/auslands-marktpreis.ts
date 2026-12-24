/**
 * REGEL AUSLANDS_MARKTPREIS (24.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Ausland zahlt höchstens den Marktwert“).
 *
 * Chris 24.12.: „Zahlt Ausland immer so viel? Für alle? Das wäre zu stark“.
 *   "neu"  ein Angebot aus dem Ausland ist hoechstens der Marktwert, bei echter Kaderluecke des Kaeufers hoechstens 20 % mehr (Vertragslage wirkt weiter)
 *   "alt"  Aufschlaege wie bisher (Spanne, Untergrenze 1,1, GM-Mut, Nachlegen)
 *
 * NUR NEUE SPIELE ab Saison 1; Laden, Saisonwechsel und Spieltag fuehren den Wert fort.
 * Rueckweg `OLY_AUSLANDS_MARKTPREIS=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandsMarktpreisAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandsMarktpreis = "alt" | "neu";

export type AuslandsMarktpreisWechsel = RegelWechsel<AuslandsMarktpreis>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandsMarktpreisStempel = RegelStempel<AuslandsMarktpreis> & { ursprung?: "neu" };

export const AUSLANDS_MARKTPREIS_VORGABE: AuslandsMarktpreis = "neu";

const kern = definiereRegelStempel<AuslandsMarktpreis>({
  feld: "auslandsMarktpreis",
  envName: "OLY_AUSLANDS_MARKTPREIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLANDS_MARKTPREIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandsMarktpreisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandsMarktpreis?: AuslandsMarktpreisStempel | null } | null };

/** Wurde dieses Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandsMarktpreisSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandsMarktpreis?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandsMarktpreis {
  return istAuslandsMarktpreisSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandsMarktpreisStempelNachLaden(gameState: Quelle, schalter?: AuslandsMarktpreis): AuslandsMarktpreisStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandsMarktpreis> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandsMarktpreisStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandsMarktpreis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsMarktpreis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandsMarktpreis`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandsMarktpreis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandsMarktpreisStempelNachLaden(gameState as Quelle), istAuslandsMarktpreisSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandsMarktpreisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandsMarktpreis) && !istAuslandsMarktpreisSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandsMarktpreisFuer(gameState: Quelle, matchdayId?: string | null): AuslandsMarktpreis {
  const stempel = gameState?.seasonState?.auslandsMarktpreis;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLANDS_MARKTPREIS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandsMarktpreisNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLANDS_MARKTPREIS"] ?? process.env["OLY_AUSLANDS_MARKTPREIS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Ist das Auslandsangebot auf den Marktwert begrenzt? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandsMarktpreisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandsMarktpreisNotbremse()) return false;
  return auslandsMarktpreisFuer(gameState, matchdayId) === "neu";
}
