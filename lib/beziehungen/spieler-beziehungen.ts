/**
 * SPIELER-BEZIEHUNGEN, DATENKERN (15.12., Scheibe B1 von 8; Konzept `docs/design/beziehungen-15-12.md`, PR #2329).
 *
 * Eine Beziehung je Spielerpaar, GERICHTET (A sieht B anders als B den A), Wert -100 bis +100, bestehend aus einem LAUFENDEN Anteil (verblasst jede Saison)
 * und einer NARBE (bleibt, hoechstens +-40; nur grosse Gegenereignisse bauen sie ab, 5 je Ereignis). Wert = laufend + Narbe.
 * Hoechstens 8 Eintraege je Spieler; wer schon zusammen gespielt hat (`gemeinsam`, Zusammenwachsen M3), zaehlt nicht dazu. Gespeichert wird in `seasonState.spielerBeziehungen` (eine Wahrheit je Welt, nicht je Manager).
 *
 * NICHT zu verwechseln mit `playerRelationshipEvents` (Spieler <-> Verein) und mit der Team-Matrix (`lib/rivalries/team-rivalries.ts`, -5 bis +5).
 *
 * B1 IST WERTUNGSNEUTRAL: alles hier ist reine Datenhaltung ohne Wirkung auf Entscheidungen, Moral oder Wertung. Die Funktionen sind rein (geben immer einen
 * neuen Stand zurueck). Buchen und Lesen im Spiel fragt vorher `spielerBeziehungenRegelAktivFuer(...)` (lib/resolve/spieler-beziehungen-regel.ts).
 * Der Stand ist reines JSON (Zahlen und Zeichenketten), geht also ungeaendert durch Speichern und Laden.
 *
 * STUFEN (Wert): Erzfeind <= -60, Rivale -59..-30, Reibung -29..-10, Fremd -9..+9, Bekannter +10..+29, Freund +30..+59, Bund >= +60.
 * FARBEN: Bund in unserem hellen Blau (#4da3ff, `sf-blau`, Chris 15.12.: "nicht gelb"), Freund gruen, Bekannter hellgruen, Reibung orange, Rivale rot, Erzfeind dunkelrot.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import startbeziehungenQuelle from "@/data/source/spieler-startbeziehungen.json";
import { spielerBeziehungenRegelAktivFuer, stempleSpielerBeziehungenRegel } from "@/lib/resolve/spieler-beziehungen-regel";

export const BEZIEHUNG_WERT_MAX = 100;
export const BEZIEHUNG_NARBE_MAX = 40;
/** Hoechstens so viele Beziehungen je Spieler (gerichtet, ausgehend). */
export const BEZIEHUNG_MAX_JE_SPIELER = 8;
/** Narbe, die ein grosses Gegenereignis abbaut. */
export const BEZIEHUNG_NARBE_ABBAU = 5;
/** Verblassen des laufenden Anteils zum Saisonwechsel; ohne Begegnung in der Saison staerker. */
export const BEZIEHUNG_VERBLASSEN = 0.85;
export const BEZIEHUNG_VERBLASSEN_OHNE_BEGEGNUNG = 0.7;
/** Unter diesem Betrag (und ohne Narbe) wird beim Verblassen nichts mehr gespeichert. */
export const BEZIEHUNG_SPEICHER_SCHWELLE = 10;
/** Start einer Bund-Beziehung aus der Story (Geschwister): laufend und Narbe. */
export const BEZIEHUNG_BUND_START = { laufend: 25, narbe: 40 } as const;

export type BeziehungsStufe = "erzfeind" | "rivale" | "reibung" | "fremd" | "bekannter" | "freund" | "bund";

/** Hellblau des Bunds = `sf-blau` (app/globals.css). */
export const BEZIEHUNG_STUFE_FARBE: Record<BeziehungsStufe, string> = {
  erzfeind: "#8f1d1d",
  rivale: "#e5484d",
  reibung: "#f5a524",
  fremd: "#8a94a6",
  bekannter: "#8fd694",
  freund: "#3fb950",
  bund: "#4da3ff",
};

export const BEZIEHUNG_STUFE_NAME: Record<BeziehungsStufe, string> = {
  erzfeind: "Erzfeind",
  rivale: "Rivale",
  reibung: "Reibung",
  fremd: "Fremd",
  bekannter: "Bekannter",
  freund: "Freund",
  bund: "Bund",
};

/** Ein Eintrag: was A von B haelt. `begegnet` = in dieser Saison gab es ein Ereignis (steuert das Verblassen). */
/** `seit` (Saison des ersten gemeinsamen Einsatzes) und `gemeinsam` (Zahl gemeinsamer Einsaetze) schreibt nur das Zusammenwachsen (`zusammenwachsen.ts`). */
/** `gemeldet` = schon bekannte Stufen des Paars (Kabinen-Briefe M6 b), nur am Eintrag der kleineren Kennung; jede wird nur einmal erzaehlt. */
/** Woher man sich kennt: gemeinsame Saisons beim selben Klub (nur aus echten Daten, `bekannte.ts`). */
export type Zusammen = { klubId: string; klubName: string; saisons: number };
export type SpielerBeziehungEintrag = { laufend: number; narbe: number; begegnet?: boolean; seit?: string; gemeinsam?: number; gemeldet?: PaarStufe[]; familie?: boolean; zusammen?: Zusammen };
export type PaarStufe = "freund" | "bund" | "rivale";

/** Der Stand in `seasonState.spielerBeziehungen`: `von[a][b]` ist die Sicht von A auf B. */
export type SpielerBeziehungenStand = {
  version: 1;
  von: Record<string, Record<string, SpielerBeziehungEintrag>>;
  /** B2: Schluessel "spieltag:disziplin" der schon gebuchten Arena-Ereignisse dieser Saison (verhindert doppeltes Buchen beim Wiederholen/Ersetzen eines Spieltags). Verblassen leert die Liste. */
  gebucht?: string[];
};

export function leereSpielerBeziehungen(): SpielerBeziehungenStand {
  return { version: 1, von: {} };
}

const rund = (n: number) => Math.round(n * 100) / 100;
const klemme = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Wert eines Eintrags (laufend + Narbe), auf -100..+100 begrenzt. */
export function beziehungsWert(eintrag: Pick<SpielerBeziehungEintrag, "laufend" | "narbe"> | null | undefined): number {
  if (!eintrag) return 0;
  return rund(klemme(eintrag.laufend + eintrag.narbe, -BEZIEHUNG_WERT_MAX, BEZIEHUNG_WERT_MAX));
}

export function stufeFuerWert(wert: number): BeziehungsStufe {
  if (wert <= -60) return "erzfeind";
  if (wert <= -30) return "rivale";
  if (wert <= -10) return "reibung";
  if (wert < 10) return "fremd";
  if (wert < 30) return "bekannter";
  if (wert < 60) return "freund";
  return "bund";
}

/** Der Stand eines Spielstands (oder null, wenn es keinen gibt). */
export function spielerBeziehungenVon(gameState: { seasonState?: { spielerBeziehungen?: SpielerBeziehungenStand | null } | null } | null | undefined): SpielerBeziehungenStand | null {
  return gameState?.seasonState?.spielerBeziehungen ?? null;
}

type StandOderNichts = SpielerBeziehungenStand | null | undefined;

export function eintragVon(stand: StandOderNichts, a: string, b: string): SpielerBeziehungEintrag | null {
  return stand?.von?.[a]?.[b] ?? null;
}

/** Was A von B haelt: Wert -100..+100 (0 ohne Eintrag). Gerichtet. */
export function beziehungFuer(stand: StandOderNichts, a: string, b: string): number {
  return beziehungsWert(eintragVon(stand, a, b));
}

export function stufeVon(stand: StandOderNichts, a: string, b: string): BeziehungsStufe {
  return stufeFuerWert(beziehungFuer(stand, a, b));
}

/** Was beide voneinander halten: die schlechtere der zwei Sichten. */
export function paarWert(stand: StandOderNichts, a: string, b: string): number {
  return Math.min(beziehungFuer(stand, a, b), beziehungFuer(stand, b, a));
}

/** Die Stufen, die ein Paar gerade erreicht hat (Freunde und Bund von beiden Seiten, Rivalen schon, wenn eine Seite so denkt). */
export function paarStufen(stand: StandOderNichts, a: string, b: string): PaarStufe[] {
  const wert = paarWert(stand, a, b);
  return [...(wert >= 30 ? (["freund"] as const) : []), ...(wert >= 60 ? (["bund"] as const) : []), ...(wert <= -30 ? (["rivale"] as const) : [])];
}

/** Der Eintrag, an dem das Paar seine gemeldeten Stufen und gemeinsamen Einsaetze fuehrt. */
export function paarEintrag(stand: StandOderNichts, a: string, b: string): SpielerBeziehungEintrag | null {
  return a < b ? eintragVon(stand, a, b) : eintragVon(stand, b, a);
}

/** Merkt Stufen als bekannt; ohne Eintrag passiert nichts. */
export function mitPaarGemeldet(stand: SpielerBeziehungenStand, a: string, b: string, stufen: readonly PaarStufe[]): SpielerBeziehungenStand {
  const [x, y] = a < b ? [a, b] : [b, a];
  const alt = eintragVon(stand, x, y);
  if (!alt || stufen.every((s) => alt.gemeldet?.includes(s))) return stand;
  return mitZeile(stand, x, { ...stand.von[x], [y]: { ...alt, gemeldet: [...new Set([...(alt.gemeldet ?? []), ...stufen])] } });
}

/** Alle Beziehungen eines Spielers (ausgehend), stark zuerst. */
export function beziehungenVon(stand: StandOderNichts, spielerId: string): Array<{ zu: string; wert: number; stufe: BeziehungsStufe; narbe: number }> {
  const zeile = stand?.von?.[spielerId] ?? {};
  return Object.entries(zeile)
    .map(([zu, e]) => {
      const wert = beziehungsWert(e);
      return { zu, wert, stufe: stufeFuerWert(wert), narbe: e.narbe };
    })
    .sort((x, y) => Math.abs(y.wert) - Math.abs(x.wert) || x.zu.localeCompare(y.zu));
}

function mitZeile(stand: SpielerBeziehungenStand, a: string, zeile: Record<string, SpielerBeziehungEintrag>): SpielerBeziehungenStand {
  const von = { ...stand.von };
  if (Object.keys(zeile).length === 0) delete von[a];
  else von[a] = zeile;
  return { ...stand, von };
}

/**
 * Haelt die Zeile bei hoechstens 8 Eintraegen: die schwaechste Beziehung OHNE Narbe fliegt raus (gibt es keine, die schwaechste ueberhaupt).
 * Mitspieler (`gemeinsam`) zaehlen nicht mit und fliegen nie raus: ein Kader hat mehr als 8 Spieler, sonst finge jeder Neunte jedes Mal bei null an.
 */
function kuerzeZeile(zeile: Record<string, SpielerBeziehungEintrag>): Record<string, SpielerBeziehungEintrag> {
  const neu = { ...zeile };
  for (;;) {
    const eintraege = Object.entries(neu).filter(([, e]) => !e.gemeinsam && !e.familie);
    if (eintraege.length <= BEZIEHUNG_MAX_JE_SPIELER) break;
    const ohneNarbe = eintraege.filter(([, e]) => e.narbe === 0);
    const pool = ohneNarbe.length > 0 ? ohneNarbe : eintraege;
    pool.sort(([ka, ea], [kb, eb]) => Math.abs(beziehungsWert(ea)) - Math.abs(beziehungsWert(eb)) || ka.localeCompare(kb));
    delete neu[pool[0][0]];
  }
  return neu;
}

export type BeziehungBuchung = {
  /** Aenderung des laufenden Anteils (verblasst). */
  laufend?: number;
  /** Aenderung der Narbe (bleibt; Betrag hoechstens 40). */
  narbe?: number;
  /** Markiert die Saison als "begegnet" (kein starkes Verblassen). Standard: ja. */
  begegnet?: boolean;
  /** Gemeinsame Einsaetze (Zusammenwachsen): werden auf `gemeinsam` gezaehlt. */
  einsaetze?: number;
  /** Saison dieser Buchung; wird nur gemerkt, wenn es noch keine gibt. */
  seit?: string;
  /** Ersetzt „woher man sich kennt“. */
  zusammen?: Zusammen;
};

/** Was ein Eintrag ueber Buchungen und Saisons hinweg behaelt (ohne die Felder: nichts). */
function ueberJahre(e: SpielerBeziehungEintrag): Pick<SpielerBeziehungEintrag, "seit" | "gemeinsam" | "gemeldet" | "familie" | "zusammen"> {
  return { ...(e.zusammen ? { zusammen: e.zusammen } : {}), ...(e.familie ? { familie: true } : {}), ...(e.seit ? { seit: e.seit } : {}), ...(e.gemeinsam ? { gemeinsam: e.gemeinsam } : {}), ...(e.gemeldet?.length ? { gemeldet: e.gemeldet } : {}) };
}

/** Bucht eine Aenderung auf die Sicht von `von` auf `zu` (gerichtet). Rein; ein Spieler hat nie eine Beziehung zu sich selbst. */
export function bucheBeziehung(stand: StandOderNichts, von: string, zu: string, buchung: BeziehungBuchung): SpielerBeziehungenStand {
  const basis = stand ?? leereSpielerBeziehungen();
  if (von === zu) return basis;
  const alt: SpielerBeziehungEintrag = eintragVon(basis, von, zu) ?? { laufend: 0, narbe: 0 };
  const narbe = rund(klemme(alt.narbe + (buchung.narbe ?? 0), -BEZIEHUNG_NARBE_MAX, BEZIEHUNG_NARBE_MAX));
  // Der Wert bleibt in -100..+100: der laufende Anteil darf nur so weit, wie neben der Narbe Platz ist.
  const laufend = rund(klemme(alt.laufend + (buchung.laufend ?? 0), -BEZIEHUNG_WERT_MAX - narbe, BEZIEHUNG_WERT_MAX - narbe));
  const gemeinsam = (alt.gemeinsam ?? 0) + (buchung.einsaetze ?? 0);
  const eintrag: SpielerBeziehungEintrag = { ...ueberJahre({ ...alt, seit: alt.seit ?? buchung.seit, gemeinsam, zusammen: buchung.zusammen ?? alt.zusammen }), laufend, narbe };
  if (buchung.begegnet !== false) eintrag.begegnet = true;
  else if (alt.begegnet) eintrag.begegnet = true;
  const zeile = kuerzeZeile({ ...(basis.von[von] ?? {}), [zu]: eintrag });
  return mitZeile(basis, von, zeile);
}

/** Bucht beide Richtungen eines Ereignisses (z. B. Opfer -4, Taeter -1). */
export function bucheBeziehungPaar(
  stand: StandOderNichts,
  a: string,
  b: string,
  vonA: BeziehungBuchung,
  vonB: BeziehungBuchung,
): SpielerBeziehungenStand {
  return bucheBeziehung(bucheBeziehung(stand, a, b, vonA), b, a, vonB);
}

/**
 * Baut die Narbe von A auf B ab (Gegenereignis: Rettung, gemeinsamer Titel, Zweierakt nach Verrat): `menge` (Standard 5) in Richtung 0, nie darueber hinaus.
 * Zeit allein baut sie nie ab. Wirkt nur auf eine bestehende Narbe.
 */
export function narbeAbbauen(stand: StandOderNichts, a: string, b: string, menge: number = BEZIEHUNG_NARBE_ABBAU): SpielerBeziehungenStand {
  const basis = stand ?? leereSpielerBeziehungen();
  const alt = eintragVon(basis, a, b);
  if (!alt || alt.narbe === 0) return basis;
  const abbau = Math.min(Math.abs(alt.narbe), Math.max(0, menge));
  const narbe = rund(alt.narbe > 0 ? alt.narbe - abbau : alt.narbe + abbau);
  return mitZeile(basis, a, { ...basis.von[a], [b]: { ...alt, narbe } });
}

/**
 * VERBLASSEN zum Saisonwechsel: der laufende Anteil mal 0,85, ohne Begegnung in der Saison mal 0,7; die Narbe bleibt unveraendert.
 * Danach wird alles unter Schwelle 10 ohne Narbe nicht mehr gespeichert, und `begegnet` startet neu. Gibt es nichts, kommt `null` zurueck (kein Feld im Spielstand).
 * `behalte` nimmt Paare von der Schwelle aus (Zusammenwachsen: Mitspieler im selben Kader, sonst wird aus ihnen nie mehr).
 */
export function verblasseSpielerBeziehungen(stand: StandOderNichts, behalte?: (a: string, b: string) => boolean): SpielerBeziehungenStand | null {
  if (!stand) return null;
  const von: SpielerBeziehungenStand["von"] = {};
  for (const [a, zeile] of Object.entries(stand.von)) {
    const neueZeile: Record<string, SpielerBeziehungEintrag> = {};
    for (const [b, e] of Object.entries(zeile)) {
      const faktor = e.begegnet ? BEZIEHUNG_VERBLASSEN : BEZIEHUNG_VERBLASSEN_OHNE_BEGEGNUNG;
      // Familie (2.1., Teil `familie`): was verbindet, schwindet nicht; Zoff kann verheilen.
      const laufend = e.familie && e.laufend > 0 ? e.laufend : rund(e.laufend * faktor);
      const eintrag: SpielerBeziehungEintrag = { ...ueberJahre(e), laufend, narbe: e.narbe };
      if (e.narbe === 0 && Math.abs(beziehungsWert(eintrag)) < BEZIEHUNG_SPEICHER_SCHWELLE && !behalte?.(a, b)) continue;
      neueZeile[b] = eintrag;
    }
    if (Object.keys(neueZeile).length > 0) von[a] = neueZeile;
  }
  return { version: 1, von };
}

export type StartBeziehungQuelle = { a: string; b: string; stufe: "bund"; anlass?: string };

/** Die Story-Paare aus `data/source/spieler-startbeziehungen.json`. */
export function startBeziehungPaare(): StartBeziehungQuelle[] {
  return ((startbeziehungenQuelle as { paare?: StartBeziehungQuelle[] }).paare ?? []).filter((p) => p.a && p.b && p.stufe === "bund");
}

/** Start: alles bei null, ausser den Story-Paaren (beide Spieler muessen im Spiel vorkommen, wenn `spielerIds` gegeben ist). Beide Richtungen als Bund. */
export function startSpielerBeziehungen(spielerIds?: ReadonlySet<string> | null, paare: StartBeziehungQuelle[] = startBeziehungPaare()): SpielerBeziehungenStand {
  let stand = leereSpielerBeziehungen();
  for (const p of paare) {
    if (spielerIds && (!spielerIds.has(p.a) || !spielerIds.has(p.b))) continue;
    stand = bucheBeziehungPaar(stand, p.a, p.b, { ...BEZIEHUNG_BUND_START, begegnet: false }, { ...BEZIEHUNG_BUND_START, begegnet: false });
  }
  return stand;
}

/**
 * NEUES SPIEL, LADE-MIGRATION und SAISONWECHSEL-KETTE: stempelt die Regel und legt, wenn die Regel gilt und es noch keinen Stand gibt, den Startstand an.
 * Rein und idempotent; ein vorhandener Stand wird nie ueberschrieben. Bei "alt" (Server-Standard) aendert sich am Spielstand nichts ausser dem Regel-Stempel.
 */
export function stempleSpielerBeziehungen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null; players?: Array<{ id: string }> }>(gameState: T): T {
  const gestempelt = stempleSpielerBeziehungenRegel(gameState);
  if (gestempelt.seasonState?.spielerBeziehungen) return gestempelt;
  if (!spielerBeziehungenRegelAktivFuer(gestempelt)) return gestempelt;
  const ids = gestempelt.players ? new Set(gestempelt.players.map((p) => p.id)) : null;
  return { ...gestempelt, seasonState: { ...gestempelt.seasonState, spielerBeziehungen: startSpielerBeziehungen(ids) } };
}
