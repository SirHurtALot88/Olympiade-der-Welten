/**
 * REGEL ABGABE_AUFLOESUNG (21.12., Doku `docs/regeln/abgabe-aufloesung.md`, Kern `lib/market/abgabe-aufloesung.ts`).
 *
 * Anlass, Chris 21.12.: Wer einen Spieler ohne Kaeufer loswerden will, bekommt kein Geld vom freien Markt. Er loest den Vertrag auf und zahlt die Haelfte des Restgehalts als Abfindung
 * (`ABFINDUNG_FAKTOR` 0,5, Rest mindestens ein halbes Jahr, dieselbe Zahl wie beim Ausland-Pool); sonst bleibt der Spieler im Kader. Der Verkauf an einen anderen Klub (Angebot, Spielervermittler,
 * Auslandsangebot, Preis aus dem Gebot) bleibt wie er ist. Wer das Upgrade am freien Markt (guenstige Freie ab MW 20 bis 25 nach dem Draft) trotzdem will, bezahlt die Abfindung aus dem Gewinn.
 *
 *   "neu"  Abgabe an den freien Markt (ohne Kaeufer) = Aufloesung: Erloes 0, Abfindung 0,5 x Restgehalt ab Kasse an niemanden (eine Senke); die KI rechnet die Abfindung in ihre Abwaegung ein
 *   "alt"  Abgabe an den freien Markt bringt weiter den (gedeckelten) Marktwert-Erloes (Stempel `marktPreisGleich`)
 *
 * NUR NEUE SPIELE (Messregel: Wirkung auf Kassen und Kaderumschlag ist nur im Rechenmodell geschaetzt): nur der Weg „neues Spiel“ (`stempleAbgabeAufloesungNeuesSpiel`) stempelt `neu`; Laden,
 * Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_ABGABE_AUFLOESUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`
 * (sofort fuer jeden Spielstand). Abfrage nur `abgabeAufloesungAktivFuer(gameState)`, nie `process.env` in einem Rechenweg. Gezeigt = gebucht: Vorschau und Buchung lesen dieselbe Funktion.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbgabeAufloesung = "alt" | "neu";

export type AbgabeAufloesungWechsel = RegelWechsel<AbgabeAufloesung>;

/** `ursprung: "neu"` = das Spiel wurde als Abgabe-Aufloesung-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AbgabeAufloesungStempel = RegelStempel<AbgabeAufloesung> & { ursprung?: "neu" };

export const ABGABE_AUFLOESUNG_VORGABE: AbgabeAufloesung = "neu";

const kern = definiereRegelStempel<AbgabeAufloesung>({
  feld: "abgabeAufloesung",
  envName: "OLY_ABGABE_AUFLOESUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABGABE_AUFLOESUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abgabeAufloesungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { abgabeAufloesung?: AbgabeAufloesungStempel | null } | null };

/** Wurde dieses Spiel als Abgabe-Aufloesung-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAbgabeAufloesungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.abgabeAufloesung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Abgabe-Aufloesung-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AbgabeAufloesung {
  return istAbgabeAufloesungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function abgabeAufloesungStempelNachLaden(gameState: Quelle, schalter?: AbgabeAufloesung): AbgabeAufloesungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AbgabeAufloesung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AbgabeAufloesungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).abgabeAufloesung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, abgabeAufloesung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.abgabeAufloesung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAbgabeAufloesung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, abgabeAufloesungStempelNachLaden(gameState as Quelle), istAbgabeAufloesungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAbgabeAufloesungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.abgabeAufloesung) && !istAbgabeAufloesungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function abgabeAufloesungFuer(gameState: Quelle, matchdayId?: string | null): AbgabeAufloesung {
  const stempel = gameState?.seasonState?.abgabeAufloesung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ABGABE_AUFLOESUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function abgabeAufloesungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ABGABE_AUFLOESUNG"] ?? process.env["OLY_ABGABE_AUFLOESUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Abgabe-Aufloesung? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function abgabeAufloesungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || abgabeAufloesungNotbremse()) return false;
  return abgabeAufloesungFuer(gameState, matchdayId) === "neu";
}
