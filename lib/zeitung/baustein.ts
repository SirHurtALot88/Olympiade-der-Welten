/** Gemeinsames Handwerkszeug der Bausteine: Kandidat, Fassungswahl, Duelle, Serien. */
import type { Klub, Paarung, Rangzeile, Saison, Spieler, Tag } from "@/lib/zeitung/lage";
import { streu } from "@/lib/zeitung/sprache";
import type { Inhalt, Platz } from "@/lib/zeitung/typen";

/** Ein Baustein, der an diesem Spieltag etwas zu melden hat. */
export type Kandidat = {
  z: string;
  rubrik: string;
  plaetze: Platz[];
  /** Wichtigkeit: Gewicht des Bausteins, Aussergewoehnlichkeit, Naehe zum Leser. */
  punkte: number;
  /** Ueber wen die Meldung handelt (fuer "hoechstens zweimal je Ausgabe"). */
  klubs: string[];
  spieler: string[];
  baue: (platz: Platz) => Inhalt;
};

export type Lage = {
  saison: Saison;
  tag: Tag;
  nr: number;
  /** Tabelle der eigenen Liga nach diesem Spieltag bzw. davor. */
  tabelle: Rangzeile[];
  vorher: Rangzeile[] | null;
  /** Fassung dieses Spieltags: aufeinanderfolgende Ausgaben nehmen nie dieselbe. */
  w: <T>(z: string, fassungen: readonly T[]) => T;
};

export function fassungsWahl(saveId: string, saisonNr: number, nr: number) {
  return <T,>(z: string, fassungen: readonly T[]): T => fassungen[(streu(`${saveId}:${saisonNr}:${z}`) + nr) % fassungen.length]!;
}

/** Naehe zum Leser: die Klubs der Menschen zaehlen mehr. */
export function naehe(lage: Lage, ...klubIds: string[]): number {
  return klubIds.some((id) => lage.saison.klubs.get(id)?.mensch) ? 25 : 0;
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
