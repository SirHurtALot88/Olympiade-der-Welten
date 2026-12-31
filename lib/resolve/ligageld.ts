/**
 * REGEL LIGAGELD (20.12., Gehaltskonzept Schritt 1 und 1b, Doku `docs/regeln/ligageld.md`, Konzept `transferwelt/gehalt-ligageld-fable-20-12.md` 15.4 bis 15.9).
 *
 * Anlass, Chris 20.12.: Das Geld einer Liga soll an der Weltwirtschaft und am Kontinent haengen, nicht an den Gehaeltern; die Gehaelter stellen sich dann darauf ein. Der
 * Sponsor-Topf bekommt dafuer einen Partner, das Ligageld (unser TV-Geld): Sockel 50 % gleich fuer alle Klubs der Liga, der Rest als Preisgeld am Saisonende nach dem in dieser
 * Saison erreichten Platz (Platz 1 = 3 x Platz 20), Liga 2 bekommt die Haelfte von Liga 1 ("mach 2:1"), kein Fallschirm, keine Aufsteiger-Hilfe ("wie in echt halt, da gibts ja
 * auch keine Extrahilfe, soll fair bleiben"), keine harten Deckel. Dazu die Linien der Luxusabgabe: 1,15 und 1,42 vom Median (Schritt 1b). Rechnung `lib/sponsors/ligageld-modell.ts`.
 *
 * NUR NEUE SPIELE (Chris 20.12.: "ich will das mal ingame testen"): Mit den heutigen Kadern und Startbudgets schrumpft Liga 2 unter dem neuen Geld auf rund 10,7 Spieler
 * (Konzept 15.9, Lehre 4). Deshalb stempelt NUR der Weg "neues Spiel" (`stempleLigageldNeuesSpiel`) den Wert `wertung` bzw. `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert der
 * Vorsaison fort (`stempleLigageld`) und schalten NIE von `alt` auf `wertung`/`neu`. Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`. Der Rueckweg `OLY_LIGAGELD=alt`
 * schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck; der Standard danach holt es zurueck (Gebuchtes behaelt seinen Wert).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.ligageld`); die Funktion `ligageldFuer(gameState)` ist die einzige
 * Abfrage (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * VIER WERTE (Chris 21.12.: „dann macht das doch genauso wie in der Bundesliga und nicht wie in der Premier League“):
 *   `laufend` (Standard fuer neue Spiele, Chris 21.12. abends: „S1 nach Ergebnis von S1 und S2 dann nach S2+S1, also die aktuelle plus die vier letzten“) wie `wertung`, aber die
 *             LAUFENDE Saison zaehlt mit Gewicht 5 mit (aktuelle Tabelle je Spieltag), danach vier Vorjahre 4:3:2:1. Vor dem ersten Spieltag zaehlen nur die Vorjahre; in Saison 1
 *             ohne Tabelle Ligamitte. Planung (Vorstand, Kredit, KI) liest nur die Vorjahre.
 *   `wertung` BUNDESLIGA PUR (#2809): Sockel 50 % gleich, die andere Haelfte nach der Fuenfjahreswertung ueber beide Ligen (5:4:3:2:1, Liga-2-Platz zaehlt
 *             Groesse der Liga 1 plus Platz), alles je Spieltag zu 1/N, KEIN Preisgeld am Saisonende, keine Sonderregel fuer Auf- und Absteiger. Nur abgeschlossene Saisons, erste Saison: alle Ligamitte.
 *   `neu`     Preisgeld am Saisonende fuer den in dieser Saison erreichten Platz (die Fassung von #2788); bleibt als Rueckweg und fuer Spiele, die als `neu` angelegt wurden.
 *   `alt`     der alte Sponsor-Topf ohne Ligageld.
 * Ein als `neu` angelegtes Spiel (Marke `ursprung: "neu"`) schaltet NIE auf `wertung`/`laufend`, ein als `wertung` angelegtes NIE auf `laufend`; `laufend` darf per Schalter auf `wertung`,
 * `neu` oder `alt` zurueck.
 *
 * SCHALTER `OLY_LIGAGELD` (Server):
 *   nicht gesetzt | "laufend" | "an" | alles Unbekannte   neues Spiel bekommt `laufend` (Standard)
 *   "wertung" | "vorjahre"                                 Rueckweg auf die Wertung nur mit Vorjahren (neue Spiele starten `wertung`; ein laufendes `laufend`-Spiel wechselt ab dem naechsten gewerteten Spieltag)
 *   "neu" | "preisgeld"                                    Rueckweg auf das Preisgeld am Saisonende (neue Spiele starten `neu`; ein laufendes `wertung`/`laufend`-Spiel wechselt ab dem naechsten gewerteten Spieltag)
 *   "alt" | "aus" | "0" | "false"                          Rueckweg: neue Spiele starten `alt`, ein laufendes Ligageld-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                            Notbremse: wie "alt" (Ligageld und Linien wirken nur ueber den Stempel, gebuchte Spieltage behalten ihren Wert)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Ligageld = "alt" | "neu" | "wertung" | "laufend";

export type LigageldWechsel = RegelWechsel<Ligageld>;

/**
 * `ursprung` = das Spiel wurde als Ligageld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet): `"neu"` = Preisgeld-Spiel (#2788),
 * `"wertung"` = Bundesliga-Spiel (nur Vorjahre, #2809), `"laufend"` = Bundesliga-Spiel mit laufender Saison in der Wertung (21.12.). Spiele ohne Marke bleiben `alt`.
 */
export type LigageldUrsprung = "neu" | "wertung" | "laufend";
export type LigageldStempel = RegelStempel<Ligageld> & { ursprung?: LigageldUrsprung };

export const LIGAGELD_VORGABE: Ligageld = "laufend";

/** Wirkt das Ligageld (egal in welcher Fassung)? Eine Stelle fuer alle `=== "neu"`-Abfragen von frueher (Linien der Luxusabgabe, Schutzgrenze, Bagatellgrenze). */
export function ligageldGilt(wert: Ligageld): boolean {
  return wert !== "alt";
}

/** Linien der Luxusabgabe (Schritt 1b): Median x 1,15 und x 1,42 (Chris 31.12.: 2nd Apron etwas höher, vorher 1,35); ohne Ligageld 1,00 und 1,15. */
export const APRON_LINE_1_MEDIAN_FACTOR_LIGAGELD = 1.15;
export const APRON_LINE_2_MEDIAN_FACTOR_LIGAGELD = 1.42;

const kern = definiereRegelStempel<Ligageld>({
  feld: "ligageld",
  envName: "OLY_LIGAGELD",
  altWert: "alt",
  neuWert: "laufend",
  vorgabe: LIGAGELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

const PREISGELD_WOERTER = new Set(["neu", "preisgeld"]);
const WERTUNG_WOERTER = new Set(["wertung", "vorjahre"]);

/** Ein Schalterwort in einen Wert (`null` = leer). Der Kern kennt nur zwei Werte; das Preisgeld-Wort wird hier vor seiner Lesart abgefangen. */
function leseSchalter(wert: string | undefined): Ligageld | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (PREISGELD_WOERTER.has(w)) return "neu";
  if (WERTUNG_WOERTER.has(w)) return "wertung";
  return kern.leseSchalter(w);
}

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt (Browser-Variante zuerst, dann Server). */
export function ligageldSchalter(): Ligageld {
  return leseSchalter(process.env.NEXT_PUBLIC_OLY_LIGAGELD) ?? leseSchalter(process.env.OLY_LIGAGELD) ?? LIGAGELD_VORGABE;
}

type Quelle = RegelStempelQuelle & { seasonState?: { ligageld?: LigageldStempel | null } | null };

/** Die Marke, mit der dieses Spiel angelegt wurde (`null` = nie ein Ligageld-Spiel). Sie wandert mit jedem Stempel in die naechste Saison. */
function ursprungVon(gameState: Quelle): LigageldUrsprung | null {
  const u = gameState?.seasonState?.ligageld?.ursprung;
  return u === "neu" || u === "wertung" || u === "laufend" ? u : null;
}

/**
 * Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ligageld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. Ein Preisgeld-Spiel
 * (Marke `neu`) bleibt beim Preisgeld und schaltet nie auf `wertung` (Chris: die Regel gilt nur fuer neue Spiele).
 */
function wirksamerSchalter(gameState: Quelle): Ligageld {
  const ursprung = ursprungVon(gameState);
  if (!ursprung) return "alt";
  const sw = ligageldSchalter();
  // Der Standard (`laufend`) gilt nur fuer Spiele, die als `laufend` angelegt wurden: ein Preisgeld- oder Vorjahre-Spiel bleibt bei seiner Fassung (nur neue Spiele).
  if (sw === "laufend") return ursprung;
  // `wertung` (Rueckweg von `laufend`): ein Preisgeld-Spiel bleibt beim Preisgeld, alle anderen zaehlen nur die Vorjahre.
  if (sw === "wertung") return ursprung === "neu" ? "neu" : "wertung";
  return sw;
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function ligageldStempelNachLaden(gameState: Quelle, schalter?: Ligageld): LigageldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Ligageld> | null, ursprung: LigageldUrsprung | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LigageldStempel = ursprung ? { ...stempel, ursprung } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ligageld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ligageld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.ligageld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLigageld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, ligageldStempelNachLaden(gameState as Quelle), ursprungVon(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLigageldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.ligageld) && !ursprungVon(gameState as Quelle);
  const marke = ursprungVon(gameState as Quelle);
  const sw: Ligageld = schonAlt ? "alt" : marke ? wirksamerSchalter(gameState as Quelle) : ligageldSchalter();
  const ursprung: LigageldUrsprung | null = schonAlt ? null : marke ?? (sw === "alt" ? null : sw);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, sw), ursprung);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function ligageldFuer(gameState: Quelle, matchdayId?: string | null): Ligageld {
  const stempel = gameState?.seasonState?.ligageld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
