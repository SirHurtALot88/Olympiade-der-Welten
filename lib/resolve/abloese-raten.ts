/**
 * REGEL ABLOESE-RATEN (21.12.; Doku `docs/regeln/abloese-raten.md`, Konzept `transferwelt/fm-bausteine-20-12.md`, Entscheid Chris 20.12.: Ablöse in höchstens 3 Raten).
 *
 * Chris 21.12.: Es muss nicht die ganze Ablöse ins Budget passen, sondern nur der Teil, der in DIESE Saison fällt. Wer 60 Ablöse mit 30 sofort und drei Raten zu 10 vereinbart
 * und zum Saisonstart kauft, belegt 30 + 10 (die Rate zur Saisonmitte); die übrigen Raten fallen zur Saisonmitte der Folgesaisons an und belegen dort das Transferbudget.
 * Angezeigt wird, was in dieser Saison vom Topf abgeht.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleAbloeseRatenNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_ABLOESE_RATEN=alt` ab dem naechsten gewerteten Spieltag (neue Angebote ohne Raten; laufende Raten werden zu Ende bezahlt), Notbremse `alt-sofort` (keine neuen Raten).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.abloeseRaten`); jede Rechenstelle fragt `abloeseRatenAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbloeseRaten = "alt" | "neu";

export type AbloeseRatenWechsel = RegelWechsel<AbloeseRaten>;

/** `ursprung: "neu"` = das Spiel wurde als Abloese-Raten-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AbloeseRatenStempel = RegelStempel<AbloeseRaten> & { ursprung?: "neu" };

export const ABLOESE_RATEN_VORGABE: AbloeseRaten = "neu";

const kern = definiereRegelStempel<AbloeseRaten>({
  feld: "abloeseRaten",
  envName: "OLY_ABLOESE_RATEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABLOESE_RATEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abloeseRatenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { abloeseRaten?: AbloeseRatenStempel | null } | null };

/** Wurde dieses Spiel als Abloese-Raten-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAbloeseRatenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.abloeseRaten?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Abloese-Raten-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AbloeseRaten {
  return istAbloeseRatenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function abloeseRatenStempelNachLaden(gameState: Quelle, schalter?: AbloeseRaten): AbloeseRatenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AbloeseRaten> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AbloeseRatenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).abloeseRaten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, abloeseRaten: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.abloeseRaten`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAbloeseRaten<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, abloeseRatenStempelNachLaden(gameState as Quelle), istAbloeseRatenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAbloeseRatenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.abloeseRaten) && !istAbloeseRatenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function abloeseRatenFuer(gameState: Quelle, matchdayId?: string | null): AbloeseRaten {
  const stempel = gameState?.seasonState?.abloeseRaten;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ABLOESE_RATEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function abloeseRatenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ABLOESE_RATEN"] ?? process.env["OLY_ABLOESE_RATEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten Ablöse-Raten (Angebot mit Anzahlung und bis zu drei Raten)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function abloeseRatenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || abloeseRatenNotbremse()) return false;
  return abloeseRatenFuer(gameState, matchdayId) === "neu";
}
