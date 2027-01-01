/** Gemeinsames Handwerkszeug der Bausteine: Kandidat, Fassungswahl, Duelle, Serien. */
import { mitGelesen, waehleText, type TextGedaechtnis } from "@/lib/text/textbausteine";
import type { Klub, Paarung, Rangzeile, Saison, Spieler, Tag } from "@/lib/zeitung/lage";
import { klartext, streu } from "@/lib/zeitung/sprache";
import type { AusgabeArt, Inhalt, Meldung, Platz, Text } from "@/lib/zeitung/typen";

/** Ein Baustein, der an diesem Spieltag etwas zu melden hat. */
export type Kandidat = {
  z: string;
  rubrik: string;
  plaetze: Platz[];
  /** Wichtigkeit: Gewicht des Bausteins und Aussergewoehnlichkeit. Wem ein Klub gehoert, zaehlt nicht (eine Zeitung fuer alle). */
  punkte: number;
  /** Ueber wen die Meldung handelt (fuer "hoechstens zweimal je Ausgabe"). */
  klubs: string[];
  spieler: string[];
  baue: (platz: Platz) => Inhalt;
  /** Neue Auswahl (Spiele mit Saisonkalender): ein Ereignis wird nie als Wiederholung abgewertet. */
  ereignis?: boolean;
  /** Neue Auswahl: in diesem Fall zu klein, um gemeldet zu werden. */
  beiwerk?: boolean;
  /** Muss gedruckt werden, wenn auf seinen Plaetzen etwas frei ist: ein Brief hat es versprochen. */
  pflicht?: boolean;
  /** Steht mindestens in der Mitte, auch wenn andere dort mehr Punkte haben (das Warum eines klaren Duells). */
  sicher?: boolean;
};

export type Lage = {
  saison: Saison;
  tag: Tag;
  nr: number;
  /** Tabelle der eigenen Liga nach diesem Spieltag bzw. davor. */
  tabelle: Rangzeile[];
  vorher: Rangzeile[] | null;
  /** Fassung dieses Spieltags: was in den letzten acht Ausgaben stand, kommt nicht wieder, solange es noch Neues gibt. */
  w: <T>(z: string, fassungen: readonly T[]) => T;
  vorher8: Vorgeschichte;
  /** Wiederholschutz ueber die Saisons hinweg (`lib/text/textbausteine.ts`, Bereich "zeitung"). */
  gedaechtnis: TextGedaechtnis;
  /** Sonderausgabe zur Halbzeit bzw. nach dem letzten Spieltag (siehe `ausgabeArt`). */
  art: AusgabeArt;
  /** Zaehler der Ausweich-Versuche gegen doppelte Wendungen auf einer Seite (`ausgabe.ts`). */
  versuch?: { n: number };
};

/** Was in den acht Ausgaben davor stand (aelteste zuerst). */
export type Vorgeschichte = {
  /** Der Klartext jeder Ausgabe. */
  texte: string[];
  /** Wen die Geruechtekueche je Ausgabe genannt hat: der interessierte Klub und der Spieler. */
  geruechte: Array<Array<{ klubId: string; spielerId: string }>>;
  /** Alle frueheren Ausgaben der Saison, wie gedruckt (nicht nur acht): daraus schreibt die Zeitung Fortsetzungen. */
  ausgaben: Array<{ nr: number; meldungen: Meldung[] }>;
};

export function alsKlartext(v: unknown): string {
  return typeof v === "string" ? v : Array.isArray(v) ? klartext(v as Text) : "";
}

export function fassungsWahl(saveId: string, saisonNr: number, nr: number, frueher: readonly string[], zitiert = new Set<string>(), versuch = { n: 0 }) {
  return <T,>(z: string, fassungen: readonly T[]): T => {
    const start = streu(`${saveId}:${saisonNr}:${z}`) + nr + versuch.n;
    const reihe = fassungen.map((_, i) => fassungen[(start + i) % fassungen.length]!);
    // Wie lange her: die juengste Ausgabe mit dieser Fassung; -1 = in acht Ausgaben nicht gesehen.
    const zuletzt = (v: T) => {
      const t = alsKlartext(v);
      if (z === "zitat" && zitiert.has(t)) return frueher.length; // nie zweimal dasselbe Zitat in einer Ausgabe
      return t ? frueher.reduce((j, ausgabe, i) => (ausgabe.includes(t) ? i : j), -1) : -1;
    };
    const wahl = reihe.reduce((beste, v) => (zuletzt(v) < zuletzt(beste) ? v : beste), reihe[0]!);
    if (z === "zitat") zitiert.add(alsKlartext(wahl));
    return wahl;
  };
}

/**
 * Kurven, bei denen gerade etwas los ist (Spruchband, Leserbrief): Spitze, Schluss und der groesste Sprung nach oben und unten.
 * In fester Zufallsfolge je Ausgabe.
 */
export function kurven(lage: Lage, z: string): Rangzeile[] {
  const sprung = lage.tabelle.map((x) => ({ x, d: rangSprung(lage, x) })).sort((a, b) => b.d - a.d);
  const wahl = [lage.tabelle[0], lage.tabelle[lage.tabelle.length - 1], sprung[0]?.d ? sprung[0].x : null, sprung[sprung.length - 1]?.d ? sprung[sprung.length - 1]!.x : null];
  const liste = [...new Set(wahl.filter((x) => x != null))];
  const start = liste.length ? streu(`${lage.saison.saveId}:${z}:${lage.nr}`) % liste.length : 0;
  return [...liste.slice(start), ...liste.slice(0, start)];
}

/** Um wie viele Plaetze ein Klub an diesem Spieltag geklettert (+) oder gefallen (-) ist. */
export function rangSprung(lage: Pick<Lage, "vorher">, x: Rangzeile): number {
  const vor = lage.vorher?.find((v) => v.klub.id === x.klub.id)?.rang;
  return vor == null ? 0 : vor - x.rang;
}

export function klub(lage: Lage, id: string): Klub {
  return (lage.saison.klubs.get(id) ?? lage.saison.andere.get(id))!;
}

export function zeile(lage: Lage, klubId: string): Rangzeile | null {
  return lage.tabelle.find((z) => z.klub.id === klubId) ?? null;
}

/** Sieger zuerst; bei Gleichstand bleibt die Reihenfolge. */
export function sortiert(p: Paarung): { w: string; l: string; pw: number; pl: number; gleich: boolean } {
  const dreh = p.punkteB > p.punkteA;
  return { w: dreh ? p.b : p.a, l: dreh ? p.a : p.b, pw: Math.max(p.punkteA, p.punkteB), pl: Math.min(p.punkteA, p.punkteB), gleich: p.punkteA === p.punkteB };
}

export type Ausgang = "s" | "u" | "n";

/** Spieltagsduelle eines Klubs (Tagespunkte gegen die Tagespunkte des Gegners laut Spielplan), aeltestes zuerst. */
export function verlauf(saison: Saison, klubId: string, bis: number): Array<{ nr: number; ausgang: Ausgang; gegnerId: string; eigen: number; gegner: number }> {
  const aus: Array<{ nr: number; ausgang: Ausgang; gegnerId: string; eigen: number; gegner: number }> = [];
  for (const tag of saison.tage) {
    if (tag.nr > bis) break;
    const f = saison.gameState.seasonState.schedule.find((x) => x.matchdayId === tag.matchdayId && (x.homeTeamId === klubId || x.awayTeamId === klubId));
    if (!f) continue;
    const gegnerId = f.homeTeamId === klubId ? f.awayTeamId : f.homeTeamId;
    const eigen = tag.punkte.get(klubId) ?? 0;
    const gegner = tag.punkte.get(gegnerId) ?? 0;
    aus.push({ nr: tag.nr, ausgang: eigen > gegner ? "s" : eigen < gegner ? "n" : "u", gegnerId, eigen, gegner });
  }
  return aus;
}

/** Laenge der laufenden Folge am Ende der Liste, die `passt` erfuellt. */
export function folge(liste: Array<{ ausgang: Ausgang }>, passt: (a: Ausgang) => boolean): number {
  let n = 0;
  for (let i = liste.length - 1; i >= 0 && passt(liste[i]!.ausgang); i -= 1) n += 1;
  return n;
}

export function naechsterGegner(lage: Lage, klubId: string): Klub | null {
  const matchdayId = lage.saison.gameState.season.matchdayIds[lage.nr];
  const f = lage.saison.gameState.seasonState.schedule.find((x) => x.matchdayId === matchdayId && (x.homeTeamId === klubId || x.awayTeamId === klubId));
  if (!f) return null;
  return lage.saison.klubs.get(f.homeTeamId === klubId ? f.awayTeamId : f.homeTeamId) ?? null;
}

/** Summe je Spieler an einem Spieltag bzw. in der Saison bis `bis`. */
export function summeJeSpieler(lage: Lage, nurTag: boolean): Array<{ spieler: Spieler; klubId: string; pp: number; disziplinen: string[] }> {
  const aus = new Map<string, { spieler: Spieler; klubId: string; pp: number; disziplinen: string[] }>();
  for (const tag of lage.saison.tage) {
    if (nurTag ? tag.nr !== lage.nr : tag.nr > lage.nr) continue;
    for (const a of tag.auftritte) {
      const spieler = lage.saison.spieler(a.spielerId);
      if (!spieler) continue;
      const e = aus.get(a.spielerId) ?? { spieler, klubId: a.klubId, pp: 0, disziplinen: [] };
      e.pp += a.pp;
      e.klubId = a.klubId;
      if (!e.disziplinen.includes(a.disziplinId)) e.disziplinen.push(a.disziplinId);
      aus.set(a.spielerId, e);
    }
  }
  return [...aus.values()].sort((x, y) => y.pp - x.pp || x.spieler.name.localeCompare(y.spieler.name, "de"));
}

/**
 * Eine Fassung aus einem grossen Vorrat: Ungelesenes zuerst, dann das am laengsten nicht Gedruckte, auch ueber die Saison hinaus.
 * Die `id` gehoert in `Inhalt.textIds`, sonst merkt sich die Zeitung nichts. Vorraete nur hinten verlaengern (die Nummer zaehlt).
 */
export function frisch<T>(lage: Pick<Lage, "gedaechtnis" | "saison" | "nr" | "versuch">, schluessel: string, fassungen: readonly T[]): { id: string; wert: T } {
  const kandidaten = fassungen.map((wert, i) => ({ id: `${schluessel}#${i}`, wert }));
  const saat = `${lage.saison.saveId}:${lage.saison.nummer}:${lage.nr}:${schluessel}`;
  // Ausweichen: die ersten `versuch` Wahlen ueberspringen, solange noch etwas anderes da ist.
  let offen = kandidaten;
  for (let n = lage.versuch?.n ?? 0; n > 0 && offen.length > 1; n -= 1) {
    const weg = waehleText(offen, lage.gedaechtnis, saat)!;
    offen = offen.filter((k) => k !== weg);
  }
  return waehleText(offen, lage.gedaechtnis, saat)!;
}

export { mitGelesen };
