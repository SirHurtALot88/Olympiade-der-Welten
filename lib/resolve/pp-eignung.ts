/**
 * PP PASSEND ZUR EIGNUNG (01.01., docs/regeln/wertung-spieler.md). Chris: „es waere gut wenn die PPs aller teilnehmer sich ungefaehr gleich bei
 * allen diszis verteilt -> klar geht nicht immer aber auch hier waeren 0,75 schon sinnvoll als ziel“.
 *
 * Befund (Langlauf-Saison 11): Die PP folgen der Rangfolge im Arena-Motor, und die haengt je Disziplin sehr verschieden an den Spielerwerten
 * (Climbing 0,29, Football 0,42, Spurt 0,49, Gewichtheben 0,82). Mit der Regel werden die PP EINES Spieltags je Disziplin neu ZUGEORDNET:
 * Reihenfolge = Mischung aus dem Platz nach Arena-PP und dem Platz nach der Wertung des Spielers (Eignung, Form, Karten, Kapitaen), Anteil je
 * Disziplin. Vergeben werden genau dieselben PP-Werte wie vorher: Verteilung, Summe, Teamergebnis, Tabelle und Geld bleiben gleich, und es
 * laeuft kein Motor anders (Fingerabdruck unberuehrt). Platz und Medaillen folgen wie bisher den gebuchten PP.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.ppEignung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_PP_EIGNUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PpEignung = "alt" | "neu";

export type PpEignungWechsel = RegelWechsel<PpEignung>;

export type PpEignungStempel = RegelStempel<PpEignung>;

export const PP_EIGNUNG_VORGABE: PpEignung = "neu";

const kern = definiereRegelStempel<PpEignung>({
  feld: "ppEignung",
  envName: "OLY_PP_EIGNUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PP_EIGNUNG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ppEignungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function ppEignungStempelNachLaden(gameState: RegelStempelQuelle, schalter: PpEignung = ppEignungSchalter()): PpEignungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.ppEignung`. Rein und idempotent. */
export function stemplePpEignung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function ppEignungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PpEignung {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Anteil der Spieler-Wertung an der PP-Reihenfolge, je Disziplin (0 = nur Arena, fehlt = 0). Nie ueber 0,75: das Spiel selbst zaehlt immer mit.
 * Abgeleitet aus Saison 11 (kleinster Anteil, mit dem der Zusammenhang Eignung zu PP je Einsatz rund 0,72 erreicht; Climbing und Football
 * bleiben beim Deckel bei rund 0,69).
 * @stellschraube Anteil der Wertung an der PP-Reihenfolge je Disziplin.
 */
export const PP_EIGNUNG_ANTEIL: Readonly<Record<string, number>> = {
  climbing: 0.75,
  football: 0.75,
  fechten: 0.65,
  "takeshis-castle": 0.55,
  staffel: 0.55,
  spurt: 0.5,
  tennis: 0.4,
  battlefield: 0.35,
  "i-spy": 0.35,
  eiskunstlauf: 0.3,
  "time-trial": 0.25,
  showcase: 0.25,
  "mini-dm": 0.2,
  hockey: 0.15,
  breaking: 0.15,
  wettessen: 0.15,
  basketball: 0.1,
  tdm: 0.1,
};

/** Je Eintrag der Platz im Feld (0 = kleinster Wert); gleiche Werte teilen sich den gemittelten Platz. */
function plaetze(werte: readonly number[]): number[] {
  const reihe = werte.map((wert, i) => ({ wert, i })).sort((a, b) => a.wert - b.wert);
  const platz = new Array<number>(werte.length);
  for (let von = 0, bis = 0; von < reihe.length; von = bis) {
    while (bis < reihe.length && reihe[bis]!.wert === reihe[von]!.wert) bis += 1;
    for (let k = von; k < bis; k += 1) platz[reihe[k]!.i] = (von + bis - 1) / 2;
  }
  return platz;
}

/**
 * Ordnet die PP EINER Disziplin an EINEM Spieltag neu zu (alle Eingesetzten beider Ligen). `wertungJeSpieler` = Wertung vor der Simulation.
 * Nur Spieler mit beidem nehmen teil; alle anderen behalten ihre PP. Die Menge der vergebenen PP-Werte bleibt exakt gleich.
 * Rein und deterministisch (Gleichstand: besserer Arena-Platz, dann Spieler-Kennung).
 */
export function ordnePpNachEignung(
  ppJeSpieler: ReadonlyMap<string, number>,
  wertungJeSpieler: ReadonlyMap<string, number>,
  disciplineId: string,
): ReadonlyMap<string, number> {
  const anteil = PP_EIGNUNG_ANTEIL[disciplineId] ?? 0;
  if (anteil <= 0) return ppJeSpieler;
  const ids = [...ppJeSpieler.keys()].filter((id) => Number.isFinite(wertungJeSpieler.get(id)));
  const arena = plaetze(ids.map((id) => ppJeSpieler.get(id)!));
  const wertung = plaetze(ids.map((id) => wertungJeSpieler.get(id)!));
  const reihe = ids
    .map((id, i) => ({ id, schluessel: (1 - anteil) * arena[i]! + anteil * wertung[i]!, arena: arena[i]! }))
    .sort((a, b) => a.schluessel - b.schluessel || a.arena - b.arena || a.id.localeCompare(b.id));
  const werte = ids.map((id) => ppJeSpieler.get(id)!).sort((a, b) => a - b);
  const ergebnis = new Map(ppJeSpieler);
  reihe.forEach((eintrag, i) => ergebnis.set(eintrag.id, werte[i]!));
  return ergebnis;
}
