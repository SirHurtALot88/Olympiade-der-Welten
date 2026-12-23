/**
 * REGEL SPANNEN_SAAT (23.12., Doku `docs/regeln/scouting-rest-duell.md` Abschnitt 3).
 *
 * Anlass, Chris 23.12.: „wenn ich einmal ein Spiel starte und bei denselben Personen steht immer 40 bis 60 … irgendwann weiß ich ja, was die haben …
 * es muss schon eine gewisse Variation drin bleiben, damit man auch diese Hit-or-Miss-Sachen hat.“ Die Lage jeder Spanne hing nur an Team-Id und
 * Spieler-Id, jedes neue Spiel zeigte also dieselben Spannen.
 *
 * `neu`: beim Anlegen des Spiels entsteht EINE Saat (`seasonState.spannenSaat.saat`, aus der saveId), sie bleibt über alle Saisons und wird überall
 * eingemischt, wo die Lage einer Spanne oder Schätzung entsteht (`mitSpannenSaat`). Ohne Stempel (alte Spiele, Rückweg) bleibt der Schlüssel
 * unverändert, die Spannen sind dann bitgleich wie vorher. Reine Verteilung der Lage: Breiten und Gleichverteilung ändern sich nicht.
 * Die Saat geht mit dem Spielstand an den Browser, weil er dieselben Spannen rechnet. Er kann damit nicht mehr zurückrechnen als vorher
 * (vorher stand die Lage ganz ohne Saat im Programm).
 *
 * NUR NEUE SPIELE (Muster `verkaufsWege`): nur der Weg „neues Spiel“ stempelt `neu` und setzt die Saat; Laden, Saisonwechsel und Spieltag führen
 * beides fort und schalten nie von `alt` auf `neu`. Rückweg `OLY_SPANNEN_SAAT=alt` (ab dem nächsten gewerteten Spieltag; der Browser liest den Stempel mit).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpannenSaat = "alt" | "neu";

export type SpannenSaatWechsel = RegelWechsel<SpannenSaat>;

/** `ursprung: "neu"` = das Spiel wurde mit Saat angelegt; `saat` = die eine Zufallszahl dieses Spiels. */
export type SpannenSaatStempel = RegelStempel<SpannenSaat> & { ursprung?: "neu"; saat?: number };

export const SPANNEN_SAAT_VORGABE: SpannenSaat = "neu";

const kern = definiereRegelStempel<SpannenSaat>({
  feld: "spannenSaat",
  envName: "OLY_SPANNEN_SAAT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPANNEN_SAAT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spannenSaatSchalter = kern.schalter;

/** Die Saat aus dem Spiel-Schluessel (saveId, je neuem Spiel eigene Zufallsanteile). Kein Zufall in `lib/resolve/**` (Regel `oly/determinismus`). */
export function spannenSaatAusSchluessel(spielSchluessel: string): number {
  let h = 2166136261;
  for (let i = 0; i < spielSchluessel.length; i += 1) {
    h ^= spielSchluessel.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1_000_000_000;
}

type Quelle = RegelStempelQuelle & { seasonState?: { spannenSaat?: SpannenSaatStempel | null } | null };

/** Wurde dieses Spiel mit Saat angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSaatSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.spannenSaat?.ursprung === "neu";
}

/** Ein Spiel, das nie mit Saat angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SpannenSaat {
  return istSaatSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function spannenSaatStempelNachLaden(gameState: Quelle, schalter?: SpannenSaat): SpannenSaatStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SpannenSaat> | null, ursprungNeu: boolean, spielSchluessel?: string | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).spannenSaat as SpannenSaatStempel | null | undefined;
  const saat = alt?.saat ?? (ursprungNeu && spielSchluessel ? spannenSaatAusSchluessel(spielSchluessel) : null);
  const neu: SpannenSaatStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(saat != null ? { saat } : {}) };
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, spannenSaat: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.spannenSaat`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSpannenSaat<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, spannenSaatStempelNachLaden(gameState as Quelle), istSaatSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 und leitet die Saat aus `spielSchluessel` (saveId) ab. Idempotent (eine Saat bleibt). */
export function stempleSpannenSaatNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T, spielSchluessel?: string | null): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.spannenSaat) && !istSaatSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu", spielSchluessel);
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function spannenSaatFuer(gameState: Quelle, matchdayId?: string | null): SpannenSaat {
  const stempel = gameState?.seasonState?.spannenSaat;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Die Saat dieses Spiels; `null` = keine (altes Spiel, Rueckweg). */
export function spielSpannenSaat(gameState: Quelle | null | undefined): number | null {
  const saat = gameState?.seasonState?.spannenSaat?.saat;
  if (saat == null || spannenSaatFuer(gameState as Quelle) !== "neu") return null;
  return saat;
}

/**
 * DIE EINE Stelle, die die Saat in einen Lage-Schluessel mischt (Team-Id, Spieler-Id, ...). Ohne Saat bleibt der Schluessel unveraendert.
 * Server und Browser lesen dieselbe Zahl aus dem Spielstand und rechnen deshalb dieselbe Spanne.
 */
export function mitSpannenSaat(gameState: Pick<GameState, "seasonState"> | Quelle | null | undefined, schluessel: string): string {
  const saat = spielSpannenSaat(gameState as Quelle | null | undefined);
  return saat == null ? schluessel : `${saat}~${schluessel}`;
}
