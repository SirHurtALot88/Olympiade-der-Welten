/**
 * Einkauf-Radar (Chris, 05.12.2026): statt eines Warenkorbs für jede knappe Karte zeigt LEC, welche RENNER leer sind (jetzt nachbestellen),
 * welche bald leer werden und welche ausgelaufen sind (nicht mehr nachbestellen). Dazu die Übersicht der Top-Renner mit Lagerstatus.
 * Reine Rechnung ohne Datenbank; Laden in `load.ts`. Alle Grenzen stehen in `RADAR_REGELN`; der Regeltext der Seite wird daraus erzeugt.
 */
import { cleanTitle } from "../dashboard/board";
import type { HoechstEk } from "../pricing/hoechstEk";
import { verkaufstempoMonat } from "../dashboard/pace";
import { bestellMengeFuer, REORDER_RULES } from "../dashboard/reorder";

const TAG = 86_400_000;
/** Mittlere Monatslänge in Tagen (für Stück je Monat). */
const MONAT_TAGE = 30.4375;

export const RADAR_REGELN = {
  /** Renner: mindestens so viele Stück in 365 Tagen (Chris, 06.12.2026: 6 statt 4) … */
  rennerMinStueck: 6,
  /** … verteilt auf mindestens so viele verschiedene Kalendermonate (ein Großeinkauf zählt nicht). */
  rennerMinMonate: 3,
  /** Fenster für Stückzahl und Tempo. */
  jahrTage: 365,
  /** Bald leer: Reichweite unter so vielen Wochen (Lieferzeit plus Puffer). */
  baldLeerWochen: 6,
  /** Reichweite unter so vielen Tagen zeigt die Liste rot, sonst gelb bis zur Grenze. */
  baldLeerRotTage: 14,
  /** Ausgelaufen: früher mindestens so viele Stück … */
  ausgelaufenFruehMinStueck: 4,
  /** … in den 365 Tagen vor dem Beobachtungsfenster … */
  ausgelaufenFruehTage: 365,
  /** … im Beobachtungsfenster (Tage) kein Verkauf, obwohl … */
  ausgelaufenTage: 120,
  /** … an mindestens so vielen dieser Tage Bestand da war. */
  ausgelaufenMinBestandTage: 60,
  /** Jetzt nachbestellen / bald leer nur, wenn mindestens so viel Gewinn je Woche entgeht (Chris, 06.12.2026); darunter Gelegenheit. Gilt nur bei bekanntem Gewinn. */
  minEntgehtWoche: 0.5,
  /** Gelegenheit: nicht Renner, mit mindestens einem Verkauf im Jahr, leer oder knapp. */
  gelegenheitMinStueck: 1,
  /** Kein Nachkauf, wenn der letzte Verkauf länger her ist (Chris 31.12.2026: Karten, die ein halbes Jahr nicht liefen, sind Abverkauf, die kauft er nicht nach; Renner, die nur ausverkauft waren, bleiben). */
  keinNachkaufNachTagen: 180,
  /** Länge der Renner-Liste (Top nach Gewinn im letzten Jahr). */
  rennerListe: 25,
  /** Andere Version vorrätig: „entgeht je Woche“ zählt für die Sortierung nur mit diesem Faktor. */
  andereVersionFaktor: 0.5,
  /** Monate im Verlauf. */
  verlaufMonate: 12,
  /** Bestellmenge ohne Soll-Bestand: so viele Monate Tempo sollen danach im Lager sein (dieselbe Zahl wie `REORDER_RULES.orderCoverMonths`). */
  mengeMonate: REORDER_RULES.orderCoverMonths,
} as const;

export interface RadarVerkauf {
  soldAt: Date;
  qty: number;
}

export interface RadarArtikel {
  id: string;
  /** Name wie in Billbee (mit „Yu-Gi-Oh!“-Vorsatz). */
  nameRaw: string;
  setCode: string | null;
  stock: number;
  active: boolean;
  hidden: boolean;
  /** Gewinn je Stück (DB II wie im Sortiment); null = unbekannt (sperrt nicht), ≤ 0 = nie vorgeschlagen. */
  unitProfit: number | null;
  /** Letzter EK je Stück; null = unbekannt. */
  ek: number | null;
  /** Einzelverkäufe der letzten ~24 Monate. */
  verkaeufe: RadarVerkauf[];
  /** Tage mit Bestand in den letzten 365 bzw. 120 Tagen (siehe `bestandTage`). */
  bestandTage365: number;
  bestandTage120: number;
  /** Tage, seit denen der Bestand 0 ist (`leerSeitTagen`); null = nicht leer oder unbekannt. */
  leerSeitTage: number | null;
  reorderedAt: Date | null;
  reorderedQty: number | null;
  snoozeUntil: Date | null;
  discontinuedAt: Date | null;
  desiredStock: number | null;
  minStock: number | null;
  cardmarketUrl: string | null;
  /** Höchstens zahlen je Steuertopf (aus dem Marktwert); null = kein Marktwert. */
  hoechst?: HoechstEk | null;
}

export interface AndereVersion {
  setCode: string;
  stock: number;
}

export interface RadarZeile {
  id: string;
  name: string;
  /** Untertitel: Setcode, Packhinweis. */
  setCode: string | null;
  pack: number;
  verlauf: number[];
  /** Stück in 90 / 365 Tagen. */
  stueck90: number;
  stueck365: number;
  unitProfit: number | null;
  stock: number;
  /** Stück je Monat, nur über die Tage mit Bestand gerechnet. */
  tempoMonat: number;
  /** Reichweite in Tagen; null bei leer. */
  reichweiteTage: number | null;
  /** Gewinn, der je Woche entgeht (Tempo/Woche × Gewinn je Stück); ehrlich, auch bei anderer Version vorrätig. */
  entgehtWoche: number;
  /** Wert für die Sortierung: bei anderer Version vorrätig halbiert. */
  entgehtSortWert: number;
  leerSeitTage: number | null;
  menge: number;
  andereVersionen: AndereVersion[];
  cardmarketUrl: string | null;
  hoechst: HoechstEk | null;
}

export interface AusgelaufenZeile {
  id: string;
  name: string;
  setCode: string | null;
  pack: number;
  verlauf: number[];
  frueher: number;
  stock: number;
  letzterVerkaufTage: number | null;
  cardmarketUrl: string | null;
}

export interface GelegenheitZeile {
  id: string;
  name: string;
  setCode: string | null;
  pack: number;
  verlauf: number[];
  stueck365: number;
  stock: number;
  unitProfit: number | null;
  cardmarketUrl: string | null;
  hoechst: HoechstEk | null;
}

export type RennerTon = "crit" | "warn" | "good" | "mute";

export interface RennerListeZeile {
  rang: number;
  id: string;
  name: string;
  gewinnJahr: number | null;
  stock: number;
  statusText: string;
  ton: RennerTon;
  /** Sortierwert des Lagerstatus (Tage Reichweite; leer = -1, bestellt = Mitte). */
  statusSort: number;
}

export interface Radar {
  jetzt: RadarZeile[];
  bald: RadarZeile[];
  ausgelaufen: AusgelaufenZeile[];
  gelegenheit: GelegenheitZeile[];
  rennerListe: RennerListeZeile[];
  kennzahlen: {
    leer: number;
    entgehtWoche: number;
    baldLeer: number;
    ausgelaufen: number;
    rennerVorraetig: number;
    rennerGesamt: number;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Kartenname ohne „Yu-Gi-Oh!“-Vorsatz, Pack-Vorsatz („3x“), Setcode, Seltenheit und Zustand (wie auf dem Board). */
export const kartenName = (nameRaw: string): string => cleanTitle(nameRaw.replace(/[\s,]+(?:DE|EN)\s*$/i, "")).name;

/** Tage, seit denen der Bestand 0 ist: letzter Wechsel auf 0 aus den Bestandsbewegungen, sonst ab dem letzten Verkauf. */
export function leerSeitTagen(stock: number, moves: { at: Date | string; before: number; after: number }[], lastSoldAt: Date | string | null | undefined, now: Date): number | null {
  if (stock > 0) return null;
  const zuNull = moves.filter((m) => m.after <= 0 && m.before > 0).map((m) => new Date(m.at).getTime());
  const seit = zuNull.length ? Math.max(...zuNull) : lastSoldAt ? new Date(lastSoldAt).getTime() : null;
  if (seit === null || Number.isNaN(seit)) return null;
  return Math.max(0, Math.floor((now.getTime() - seit) / TAG));
}

/**
 * Tage MIT Bestand in den letzten `fensterTage` Tagen. Die Leer-Zeiten werden aus den Bestandsbewegungen rekonstruiert (Wechsel auf 0 und zurück).
 * Gibt es keine Bewegungen: ist der Bestand heute 0, gilt der Artikel ab dem letzten Verkauf als leer (ohne Verkauf: das ganze Fenster), sonst als durchgehend vorrätig.
 * Ein Bestand von 0 ohne erkennbaren Beginn (nur Bewegungen davor) wird ab dem letzten Verkauf als leer angenommen.
 */
export function bestandTage(
  stock: number,
  moves: { at: Date | string; before: number; after: number }[],
  lastSoldAt: Date | string | null | undefined,
  now: Date,
  fensterTage: number,
  /** Verkaufszeitpunkte: ein Verkauf beweist Bestand. Eine „leere“ Strecke aus den Bewegungen, in der verkauft wurde, gilt erst ab dem letzten Verkauf darin als leer (Bewegungen lückenhaft, z. B. vor Beginn der Erfassung). */
  verkaeufe: { soldAt: Date | string }[] = []
): number {
  const ende = now.getTime();
  const start = ende - fensterTage * TAG;
  const letzter = lastSoldAt ? new Date(lastSoldAt).getTime() : null;
  const leerBis = (von: number) => Math.max(0, ende - Math.max(start, von));
  const verkaufZeiten = verkaeufe.map((v) => new Date(v.soldAt).getTime()).filter((t) => !Number.isNaN(t));
  /** Beginn der leeren Zeit: frühestens nach dem letzten Verkauf in (von, bis]. */
  const leerAb = (von: number, bis: number) => verkaufZeiten.reduce((m, t) => (t > m && t <= bis ? t : m), von);
  const sorted = moves.map((m) => ({ at: new Date(m.at).getTime(), before: m.before, after: m.after })).filter((m) => !Number.isNaN(m.at) && m.at <= ende).sort((a, b) => a.at - b.at);
  if (sorted.length === 0) {
    if (stock > 0) return fensterTage;
    return Math.max(0, fensterTage - leerBis(letzter !== null && !Number.isNaN(letzter) ? letzter : start) / TAG);
  }
  // Anfangszustand am Fensterbeginn: Bestand nach der letzten Bewegung davor, sonst der Bestand vor der ersten Bewegung im Fenster.
  const davor = sorted.filter((m) => m.at < start);
  let leerSeit: number | null = (davor.length ? davor[davor.length - 1].after : sorted[0].before) <= 0 ? start : null;
  let leerMs = 0;
  for (const m of sorted.filter((x) => x.at >= start)) {
    if (m.after <= 0 && m.before > 0 && leerSeit === null) leerSeit = m.at;
    else if (m.after > 0 && m.before <= 0 && leerSeit !== null) {
      leerMs += Math.max(0, m.at - leerAb(leerSeit, m.at));
      leerSeit = null;
    }
  }
  if (stock <= 0) {
    // Heute leer: offene Leer-Zeit bis jetzt; fehlt der Beginn (Bewegungen widersprechen dem Bestand), gilt der letzte Verkauf als Beginn.
    const von = leerSeit ?? (letzter !== null && !Number.isNaN(letzter) ? Math.max(start, letzter) : start);
    leerMs += Math.max(0, ende - leerAb(von, ende));
  } else if (leerSeit !== null) {
    // Heute Bestand, aber offene Leer-Zeit in den Bewegungen: Bewegungen unvollständig, die offene Zeit zählt nicht.
    leerSeit = null;
  }
  return Math.max(0, Math.min(fensterTage, fensterTage - leerMs / TAG));
}

const monatsSchluessel = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

/** Stück je Kalendermonat der letzten `monate` Monate, ältester zuerst, aktueller Monat zuletzt. */
export function verlaufMonate(verkaeufe: RadarVerkauf[], now: Date, monate: number = RADAR_REGELN.verlaufMonate): number[] {
  const aktuell = monatsSchluessel(now);
  const out = new Array<number>(monate).fill(0);
  for (const v of verkaeufe) {
    const i = monate - 1 - (aktuell - monatsSchluessel(v.soldAt));
    if (i >= 0 && i < monate) out[i] += v.qty;
  }
  return out;
}

const summe = (v: RadarVerkauf[], von: number, bis: number) => v.filter((x) => x.soldAt.getTime() > von && x.soldAt.getTime() <= bis).reduce((s, x) => s + x.qty, 0);

/** Bestellmenge: Soll-Bestand minus Bestand, sonst Tempo × 3 Monate (mindestens Mindestbestand + 1) minus Bestand; mindestens 1 (wie `qtyFor` der Nachbestell-Regel). */
export function bestellMenge(a: Pick<RadarArtikel, "stock" | "desiredStock" | "minStock">, tempoMonat: number): number {
  return bestellMengeFuer(a, tempoMonat);
}

/** „ca. 10 Tage“ bzw. „ca. 4 Wochen“. */
export function reichweiteText(tage: number): string {
  if (tage < 14) return `ca. ${Math.max(1, Math.round(tage))} ${Math.round(tage) === 1 ? "Tag" : "Tage"}`;
  return `ca. ${Math.round(tage / 7)} Wochen`;
}

export function baueRadar(artikel: RadarArtikel[], now: Date): Radar {
  const R = RADAR_REGELN;
  const nowMs = now.getTime();
  const jahrVon = nowMs - R.jahrTage * TAG;
  const fensterVon = nowMs - R.ausgelaufenTage * TAG;
  const fruehVon = fensterVon - R.ausgelaufenFruehTage * TAG;
  const baldTage = R.baldLeerWochen * 7;

  // Andere Versionen: Bestand je Kartenname über alle aktiven, sichtbaren Artikel.
  const proName = new Map<string, { id: string; setCode: string | null; stock: number }[]>();
  for (const a of artikel) {
    if (!a.active || a.hidden || a.stock <= 0) continue;
    const n = kartenName(a.nameRaw).toLowerCase();
    if (!n) continue;
    proName.set(n, [...(proName.get(n) ?? []), { id: a.id, setCode: a.setCode, stock: a.stock }]);
  }

  const jetzt: RadarZeile[] = [];
  const bald: RadarZeile[] = [];
  const ausgelaufen: AusgelaufenZeile[] = [];
  const gelegenheit: GelegenheitZeile[] = [];
  const renner: { z: Pick<RadarZeile, "id" | "stock" | "tempoMonat" | "reichweiteTage"> & { name: string }; gewinn: number | null; bestellt: boolean }[] = [];

  for (const a of artikel) {
    if (!a.active || a.hidden) continue;
    if (a.unitProfit !== null && a.unitProfit <= 0) continue;
    const letzterVerkauf = a.verkaeufe.reduce((m, v) => Math.max(m, v.soldAt.getTime()), 0);
    // Abgehakt („Ausgelaufen“) und seitdem nicht mehr verkauft: in keiner Gruppe.
    if (a.discontinuedAt && !(letzterVerkauf > a.discontinuedAt.getTime())) continue;

    const jahr = a.verkaeufe.filter((v) => v.soldAt.getTime() > jahrVon && v.soldAt.getTime() <= nowMs);
    const stueck365 = jahr.reduce((s, v) => s + v.qty, 0);
    const monate = new Set(jahr.map((v) => monatsSchluessel(v.soldAt))).size;
    const istRenner = stueck365 >= R.rennerMinStueck && monate >= R.rennerMinMonate;
    const frueher = summe(a.verkaeufe, fruehVon, fensterVon);
    const letzte120 = summe(a.verkaeufe, fensterVon, nowMs);
    const istAusgelaufen = frueher >= R.ausgelaufenFruehMinStueck && letzte120 === 0 && a.bestandTage120 >= R.ausgelaufenMinBestandTage;
    const keinNachkauf = letzterVerkauf > 0 && nowMs - letzterVerkauf > R.keinNachkaufNachTagen * TAG;
    const name = kartenName(a.nameRaw);
    const pack = cleanTitle(a.nameRaw).pack;
    const verlauf = verlaufMonate(a.verkaeufe, now);

    if (istAusgelaufen) {
      ausgelaufen.push({ id: a.id, name, setCode: a.setCode, pack, verlauf, frueher, stock: a.stock, letzterVerkaufTage: letzterVerkauf > 0 ? Math.max(0, Math.floor((nowMs - letzterVerkauf) / TAG)) : null, cardmarketUrl: a.cardmarketUrl });
      continue;
    }

    // Dieselbe Rechnung wie die Artikelseite (verkaufstempoMonat), damit „bald leer“ und „reicht X Monate“ übereinstimmen.
    const tempoMonat = verkaufstempoMonat(a.verkaeufe, a.bestandTage365, now, { spanDays: R.jahrTage });
    const leer = a.stock <= 0;
    const reichweiteTage = leer || tempoMonat <= 0 ? null : (a.stock / tempoMonat) * MONAT_TAGE;
    const gesnoozed = a.snoozeUntil !== null && a.snoozeUntil.getTime() > nowMs;
    const bestellt = a.reorderedAt !== null;

    if (istRenner) {
      renner.push({ z: { id: a.id, name, stock: a.stock, tempoMonat, reichweiteTage }, gewinn: a.unitProfit !== null ? r2(stueck365 * a.unitProfit) : null, bestellt });
      if (bestellt || gesnoozed) continue;
      const entgehtWoche = r2((tempoMonat / MONAT_TAGE) * 7 * (a.unitProfit ?? 0));
      const andere = (proName.get(name.toLowerCase()) ?? []).filter((o) => o.id !== a.id).map((o) => ({ setCode: o.setCode ?? "ohne Set", stock: o.stock }));
      const zeile: RadarZeile = {
        id: a.id,
        name,
        setCode: a.setCode,
        pack,
        verlauf,
        stueck90: Math.round(summe(a.verkaeufe, nowMs - 90 * TAG, nowMs)),
        stueck365: Math.round(stueck365),
        unitProfit: a.unitProfit,
        stock: a.stock,
        tempoMonat: r2(tempoMonat),
        reichweiteTage: reichweiteTage === null ? null : Math.round(reichweiteTage),
        entgehtWoche,
        entgehtSortWert: andere.length ? r2(entgehtWoche * R.andereVersionFaktor) : entgehtWoche,
        leerSeitTage: a.leerSeitTage,
        menge: bestellMenge(a, tempoMonat),
        andereVersionen: andere,
        cardmarketUrl: a.cardmarketUrl,
        hoechst: a.hoechst ?? null,
      };
      const knapp = leer || (reichweiteTage !== null && reichweiteTage < baldTage);
      // Zu wenig Gewinn je Woche (bei bekanntem Gewinn): kein Pflicht-Nachkauf, sondern Gelegenheit.
      if (a.unitProfit !== null && entgehtWoche < R.minEntgehtWoche) {
        if (knapp) gelegenheit.push({ id: a.id, name, setCode: a.setCode, pack, verlauf, stueck365: Math.round(stueck365), stock: a.stock, unitProfit: a.unitProfit, cardmarketUrl: a.cardmarketUrl, hoechst: a.hoechst ?? null });
        continue;
      }
      if (leer) jetzt.push(zeile);
      else if (knapp) bald.push(zeile);
      continue;
    }

    // Gelegenheit: nicht Renner, mindestens ein Verkauf im Jahr, leer oder knapp; nicht bestellt, nicht zurückgestellt.
    if (stueck365 >= R.gelegenheitMinStueck && !bestellt && !gesnoozed && !keinNachkauf && (leer || (reichweiteTage !== null && reichweiteTage < baldTage))) {
      gelegenheit.push({ id: a.id, name, setCode: a.setCode, pack, verlauf, stueck365: Math.round(stueck365), stock: a.stock, unitProfit: a.unitProfit, cardmarketUrl: a.cardmarketUrl, hoechst: a.hoechst ?? null });
    }
  }

  jetzt.sort((x, y) => y.entgehtSortWert - x.entgehtSortWert || x.name.localeCompare(y.name, "de"));
  bald.sort((x, y) => (x.reichweiteTage ?? Infinity) - (y.reichweiteTage ?? Infinity) || x.name.localeCompare(y.name, "de"));
  ausgelaufen.sort((x, y) => y.frueher - x.frueher || x.name.localeCompare(y.name, "de"));
  gelegenheit.sort((x, y) => y.stueck365 - x.stueck365 || x.name.localeCompare(y.name, "de"));

  const rennerListe: RennerListeZeile[] = [...renner]
    .sort((x, y) => (y.gewinn ?? -1) - (x.gewinn ?? -1) || x.z.name.localeCompare(y.z.name, "de"))
    .slice(0, R.rennerListe)
    .map((r, i) => {
      const { stock, reichweiteTage } = r.z;
      let statusText: string;
      let ton: RennerTon;
      let statusSort: number;
      if (r.bestellt) {
        statusText = "bestellt";
        ton = "mute";
        statusSort = Number.MAX_SAFE_INTEGER;
      } else if (stock <= 0) {
        statusText = "leer";
        ton = "crit";
        statusSort = -1;
      } else if (reichweiteTage !== null && reichweiteTage < baldTage) {
        statusText = reichweiteTage < 14 ? `${Math.max(1, Math.round(reichweiteTage))} ${Math.round(reichweiteTage) === 1 ? "Tag" : "Tage"}` : `${Math.round(reichweiteTage / 7)} Wo.`;
        ton = reichweiteTage < R.baldLeerRotTage ? "crit" : "warn";
        statusSort = reichweiteTage;
      } else {
        statusText = `${Math.round(stock)} St.`;
        ton = "good";
        statusSort = reichweiteTage ?? Number.MAX_SAFE_INTEGER - 1;
      }
      return { rang: i + 1, id: r.z.id, name: r.z.name, gewinnJahr: r.gewinn, stock, statusText, ton, statusSort };
    });

  const rennerVorraetig = renner.filter((r) => r.z.stock > 0 && (r.z.reichweiteTage === null || r.z.reichweiteTage >= baldTage)).length;
  return {
    jetzt,
    bald,
    ausgelaufen,
    gelegenheit,
    rennerListe,
    kennzahlen: {
      leer: jetzt.length,
      entgehtWoche: r2(jetzt.reduce((s, z) => s + z.entgehtWoche, 0)),
      baldLeer: bald.length,
      ausgelaufen: ausgelaufen.length,
      rennerVorraetig,
      rennerGesamt: renner.length,
    },
  };
}

/** Text „Andere Version vorrätig: Set Y, 2 Stück.“ */
export function andereVersionText(v: AndereVersion[]): string | null {
  if (v.length === 0) return null;
  return `Andere Version vorrätig: ${v.map((x) => `${x.setCode}, ${Math.round(x.stock)} Stück`).join(" und ")}.`;
}

/** Die Regeln der Seite „So wird sortiert“ als Text, aus `RADAR_REGELN` erzeugt: Text und Rechnung laufen nicht auseinander. */
export function radarRegelTexte(): { titel: string; text: string }[] {
  const R = RADAR_REGELN;
  return [
    { titel: "Renner", text: `mindestens ${R.rennerMinStueck} Verkäufe im Jahr, verteilt auf mindestens ${R.rennerMinMonate} Monate. Ein einzelner Großeinkauf zählt also nicht.` },
    { titel: "Mindestgewinn", text: `Jetzt nachbestellen und Bald leer nur, wenn dir mindestens ${R.minEntgehtWoche.toFixed(2).replace(".", ",")} € Gewinn je Woche entgehen; darunter steht der Renner bei den Gelegenheitsverkäufen.` },
    { titel: "Ausverkauft", text: "Gemessen wird das Tempo der Zeit, in der die Karte da war (höchstens doppelt so hoch wie über das ganze Jahr). Leere Tage machen einen Renner nicht zum Ladenhüter." },
    { titel: "Bald leer", text: `Bestand reicht beim jetzigen Tempo keine ${R.baldLeerWochen} Wochen mehr (Lieferzeit plus Puffer).` },
    { titel: "Ausgelaufen", text: `früher mindestens ${R.ausgelaufenFruehMinStueck} Verkäufe, seit ${R.ausgelaufenTage} Tagen keiner, obwohl an mindestens ${R.ausgelaufenMinBestandTage} dieser Tage Bestand da war.` },
    { titel: "Andere Version vorrätig", text: "(gleicher Kartenname, anderes Set oder andere Seltenheit) senkt die Dringlichkeit: der Gewinn, der entgeht, zählt für die Reihenfolge nur zur Hälfte." },
    { titel: "Gelegenheit", text: `nicht Renner (oder unter dem Mindestgewinn), aber im Jahr verkauft und gerade leer oder knapp: eingeklappt, kein Nachkauf nötig.` },
    { titel: "Nie vorgeschlagen", text: "Karten ohne Gewinn beim heutigen Preis, ausgeblendete und inaktive Karten, „gerade nachbestellte“ und zurückgestellte (nur in der Renner-Liste), abgehakte ohne neuen Verkauf, und Gelegenheiten, deren letzter Verkauf länger als " + R.keinNachkaufNachTagen + " Tage her ist (Abverkauf, wird nicht nachgekauft)." },
  ];
}
