/**
 * REGEL MARKTWERT-MODELL (21.12., Marktwert-Rework Fassung 2, Doku `docs/regeln/marktwert.md`, Konzept `transferwelt/marktwert-rework-fable-20-12.md` Abschnitte 6, 15, 16).
 *
 * Anlass, Chris 20./21.12.: Der Marktwert soll wie im Football Manager aus Staerke, Alter, Potenzial, gezeigter Leistung und Ruf entstehen ("Staerke am wichtigsten, dann Potenzial,
 * dann Ruf"). Zwei Zahlen statt einer: der LEISTUNGSWERT (`player.marketValue`, unveraendert, unsichtbar, Quelle fuer Gehalt, Lohnklasse und Kaderstaerke) und der MARKTWERT (neu,
 * `lib/marktwert/marktwert-spielstand.ts`: Leistungswert x Zukunft x Leistung x Ruf, der Markt schaut 3 Saisons voraus). Preise (Draft, Abloese, Kaeufe, Verkauf, Ausland, Handgeld,
 * Kreditlinie, Kaderwert) lesen den Marktwert, das Gehalt liest weiter den Leistungswert. Der Weltfaktor wirkt nicht auf den Marktwert (Chris 20.12.).
 *
 * NUR NEUE SPIELE (Chris 20.12./21.12.: "alles gilt zuerst nur fuer neue Spiele"): wie beim Ligageld stempelt NUR der Weg "neues Spiel" (`stempleMarktwertModellNeuesSpiel`) den Wert `neu`;
 * Laden, Saisonwechsel und Spieltag fuehren den Wert der Vorsaison fort (`stempleMarktwertModell`) und schalten NIE von `alt` auf `neu`. Ein laufender Spielstand ohne Stempel bleibt
 * fuer immer `alt` (dann liefert `marktwertFuer` den Leistungswert, alles rechnet wie heute). Der Rueckweg `OLY_MARKTWERT=alt` schaltet ein neues Spiel ab dem naechsten gewerteten
 * Spieltag zurueck.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.marktwertModell`); die Funktion `marktwertModellFuer(gameState)` ist die einzige
 * Abfrage (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_MARKTWERT` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: wirkt sofort fuer jeden Spielstand (`marktwertFuer` liefert den Leistungswert, das Buch bleibt stehen)
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarktwertModell = "alt" | "neu";

export type MarktwertModellWechsel = RegelWechsel<MarktwertModell>;

/** `ursprung: "neu"` = das Spiel wurde als Marktwert-Modell-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type MarktwertModellStempel = RegelStempel<MarktwertModell> & { ursprung?: "neu" };

export const MARKTWERT_VORGABE: MarktwertModell = "neu";

const kern = definiereRegelStempel<MarktwertModell>({
  feld: "marktwertModell",
  envName: "OLY_MARKTWERT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKTWERT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marktwertModellSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { marktwertModell?: MarktwertModellStempel | null } | null };

/** Wurde dieses Spiel als Marktwert-Modell-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istMarktwertModellSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.marktwertModell?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Marktwert-Modell-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MarktwertModell {
  return istMarktwertModellSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function marktwertModellStempelNachLaden(gameState: Quelle, schalter?: MarktwertModell): MarktwertModellStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MarktwertModell> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MarktwertModellStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).marktwertModell;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertModell: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.marktwertModell`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMarktwertModell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, marktwertModellStempelNachLaden(gameState as Quelle), istMarktwertModellSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMarktwertModellNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.marktwertModell) && !istMarktwertModellSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function marktwertModellFuer(gameState: Quelle, matchdayId?: string | null): MarktwertModell {
  const stempel = gameState?.seasonState?.marktwertModell;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_MARKTWERT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function marktwertModellNotbremse(): boolean {
  return schalterGemerkt("marktwertModellNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_MARKTWERT"] ?? process.env["OLY_MARKTWERT"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gelten die Marktwert-Modell? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function marktwertModellAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || marktwertModellNotbremse()) return false;
  return marktwertModellFuer(gameState, matchdayId) === "neu";
}
