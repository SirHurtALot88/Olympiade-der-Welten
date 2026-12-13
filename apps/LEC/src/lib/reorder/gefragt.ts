/**
 * Einkauf-Radar, Block „Gefragt und fehlt“ (Chris, 13.12.2026): die beliebtesten Karten, die nicht vorrätig sind und die es in einer
 * Seltenheit mit Cardmarket-TREND zwischen 1 und 10 € gibt. Reine Rechnung ohne Datenbank und ohne Netz (clientsicher);
 * Laden der Daten in `gefragtLoad.ts`, nächtlicher Abruf in `gefragtSync.ts`.
 *
 * Regeln (wörtlich von Chris):
 *  - Preis = Cardmarket-Trend je Druck, keine eigene Einkaufsformel.
 *  - Je Seltenheit eine Zeile „Seltenheit: Preis“, keine Preisspanne; kommt die Seltenheit in mehreren Sets vor, die günstigste mit Set-Code.
 *  - Nur Drucke mit Trend 1,00 bis 10,00 €. Eine Karte erscheint nur, wenn mindestens ein Druck in der Spanne liegt.
 *  - „Fehlt“: kein aktiver Artikel derselben Karte mit Bestand. Ist die Karte in IRGENDEINER Seltenheit vorrätig, wird sie ausgeblendet.
 *    Mehrdeutiges wird als „unsicher“ gekennzeichnet statt geraten.
 */
import { toEnglishSetCode } from "../images/ygoprodeck";
import { nameKey, nameSimilarity } from "../market/names";
import { rarityKey } from "../market/rarity";
import { kartenName } from "./radar";

export const GEFRAGT_REGELN = {
  /** Cardmarket-Trend von … */
  trendMin: 1,
  /** … bis (jeweils einschließlich). */
  trendMax: 10,
  /** Länge der Liste. */
  top: 50,
  /** Unscharfer Namensvergleich („unsicher“) erst ab so vielen Zeichen des Namensschlüssels, sonst trifft „Dark Magician“ jede Girl-Karte. */
  unsicherMinZeichen: 8,
  /** „Meinten Sie“ bei nicht gefundenen Namen ab dieser Ähnlichkeit (nie automatisch übernommen). */
  vorschlagAb: 0.8,
} as const;

/** Ein Druck mit Cardmarket-Trend (nur solche, die der Abruf in der Spanne gefunden hat). */
export interface GefragtDruck {
  /** Englischer Set-Code laut YGOPRODeck, z. B. „RA01-EN008“. */
  setCode: string;
  /** Seltenheit laut YGOPRODeck, z. B. „Super Rare“. */
  rarity: string;
  trend: number;
}

export interface GefragtKarte {
  ygoId: number;
  nameEn: string;
  nameDe: string | null;
  views: number;
  viewsWeek: number;
  /** Alle englischen Set-Codes der Karte (auch außerhalb der Spanne), zum Bestandsabgleich. */
  codes: string[];
  drucke: GefragtDruck[];
}

/** Eine Seltenheit mit ihrem günstigsten Druck in der Spanne. */
export interface Seltenheit {
  rarity: string;
  trend: number;
  setCode: string;
}

export const imTrendBereich = (trend: number | null | undefined): trend is number =>
  typeof trend === "number" && Number.isFinite(trend) && trend >= GEFRAGT_REGELN.trendMin && trend <= GEFRAGT_REGELN.trendMax;

/** Je Seltenheit der günstigste Druck in der Spanne 1 bis 10 €; aufsteigend nach Preis. Keine Spanne, nur ein Preis je Seltenheit. */
export function seltenheiten(drucke: GefragtDruck[]): Seltenheit[] {
  const beste = new Map<string, Seltenheit>();
  for (const d of drucke) {
    if (!imTrendBereich(d.trend)) continue;
    const k = rarityKey(d.rarity);
    const cur = beste.get(k);
    if (!cur || d.trend < cur.trend || (d.trend === cur.trend && d.setCode < cur.setCode)) beste.set(k, { rarity: d.rarity, trend: d.trend, setCode: d.setCode });
  }
  return [...beste.values()].sort((a, b) => a.trend - b.trend || a.rarity.localeCompare(b.rarity, "en"));
}

/** Anzeigename: deutsch, sonst englisch. */
export const anzeigeName = (k: Pick<GefragtKarte, "nameDe" | "nameEn">): string => k.nameDe ?? k.nameEn;

// ---------------------------------------------------------------------------------------------------------------------------------
// Bestand
// ---------------------------------------------------------------------------------------------------------------------------------

/** Ein aktiver Artikel mit Bestand > 0 (die Filterung auf aktiv/Bestand macht der Lader). */
export interface VorratArtikel {
  setCode: string | null;
  nameRaw: string;
  codeNameEn: string | null;
  codeNameDe: string | null;
}

export interface Vorrat {
  /** Englische Set-Codes (RA01-DE066 -> RA01-EN066) der Artikel mit Bestand. */
  codes: Set<string>;
  /** Namensschlüssel (deutsch, englisch, aus dem Titel) der Artikel mit Bestand. */
  namen: Set<string>;
  /** Titel-Schlüssel der Artikel OHNE bekannten Code: nur sie können eine Karte „vielleicht“ sein. */
  unscharf: string[];
}

export function baueVorrat(artikel: VorratArtikel[]): Vorrat {
  const codes = new Set<string>();
  const namen = new Set<string>();
  const unscharf: string[] = [];
  for (const a of artikel) {
    if (a.setCode) codes.add(toEnglishSetCode(a.setCode));
    const titel = nameKey(kartenName(a.nameRaw));
    for (const n of [a.codeNameEn, a.codeNameDe]) if (n) namen.add(nameKey(n));
    if (titel) namen.add(titel);
    // Ist der Code einer Karte zugeordnet (codeNameEn gesetzt), ist der Artikel identifiziert; nur ohne Zuordnung bleibt er unscharf.
    if (!a.codeNameEn && titel.length >= GEFRAGT_REGELN.unsicherMinZeichen) unscharf.push(titel);
  }
  return { codes, namen, unscharf };
}

export type VorratStatus = "da" | "fehlt" | "unsicher";

/** Namensschlüssel einer Karte (deutsch und englisch). */
const kartenSchluessel = (k: Pick<GefragtKarte, "nameDe" | "nameEn">): string[] => [k.nameEn, k.nameDe].filter((n): n is string => !!n).map(nameKey).filter(Boolean);

/**
 * „da“: ein Artikel mit Bestand trägt einen Set-Code der Karte oder genau ihren Namen (in jeder Seltenheit/jedem Set).
 * „unsicher“: kein sicherer Treffer, aber ein Artikel ohne zugeordneten Code enthält den Kartennamen (oder umgekehrt).
 * „fehlt“: sonst.
 */
export function vorratStatus(karte: Pick<GefragtKarte, "nameDe" | "nameEn" | "codes">, vorrat: Vorrat): VorratStatus {
  if (karte.codes.some((c) => vorrat.codes.has(c.toUpperCase()))) return "da";
  const schluessel = kartenSchluessel(karte);
  if (schluessel.some((s) => vorrat.namen.has(s))) return "da";
  const min = GEFRAGT_REGELN.unsicherMinZeichen;
  for (const s of schluessel) {
    if (s.length < min) continue;
    if (vorrat.unscharf.some((t) => t.includes(s) || s.includes(t))) return "unsicher";
  }
  return "fehlt";
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Liste „Gefragt und fehlt“
// ---------------------------------------------------------------------------------------------------------------------------------

export interface GefragtZeile {
  ygoId: number;
  name: string;
  /** Englischer Name, wenn der deutsche Name angezeigt wird (zum Wiederfinden). */
  nameEn: string;
  views: number;
  viewsWeek: number;
  seltenheiten: Seltenheit[];
  status: "fehlt" | "unsicher";
  /** Cardmarket-Link zum günstigsten Druck (setzt der Lader). */
  kaufUrl: string | null;
}

/** Beliebtheitsreihenfolge: Aufrufe absteigend, dann Name. */
export const nachBeliebtheit = (a: Pick<GefragtKarte, "views" | "nameEn">, b: Pick<GefragtKarte, "views" | "nameEn">) => b.views - a.views || a.nameEn.localeCompare(b.nameEn, "en");

/** Top-Liste: Karten mit mindestens einem Druck in der Spanne, nicht vorrätig (unsichere bleiben, gekennzeichnet), nach Beliebtheit. */
export function gefragtFehlt(karten: GefragtKarte[], vorrat: Vorrat, top: number = GEFRAGT_REGELN.top): GefragtZeile[] {
  const out: GefragtZeile[] = [];
  for (const k of [...karten].sort(nachBeliebtheit)) {
    if (out.length >= top) break;
    const s = seltenheiten(k.drucke);
    if (s.length === 0) continue;
    const st = vorratStatus(k, vorrat);
    if (st === "da") continue;
    out.push({ ygoId: k.ygoId, name: anzeigeName(k), nameEn: k.nameEn, views: k.views, viewsWeek: k.viewsWeek, seltenheiten: s, status: st, kaufUrl: null });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Zweite Quelle: eingefügte Namensliste
// ---------------------------------------------------------------------------------------------------------------------------------

export interface NamenZeile {
  /** Die Zeile, wie eingefügt. */
  eingabe: string;
  ygoId: number;
  name: string;
  nameEn: string;
  views: number;
  /** Leer = kein Druck zwischen 1 und 10 €. */
  seltenheiten: Seltenheit[];
  /** da = vorrätig, fehlt, unsicher. */
  status: VorratStatus;
  kaufUrl: string | null;
}

export interface NichtGefunden {
  eingabe: string;
  /** Ähnlichster bekannter Name (nur Hinweis, nie automatisch übernommen). */
  vorschlag: string | null;
}

export interface NamenErgebnis {
  zeilen: NamenZeile[];
  nichtGefunden: NichtGefunden[];
}

/** Zeile säubern: Rang („12.“, „12)“), Menge („2x“, „2 x“) und Randzeichen weg. */
export function saubereZeile(z: string): string {
  return z
    .replace(/^\s*\d{1,3}\s*[.)]\s+/, "")
    .replace(/^\s*\d{1,2}\s*x\s+/i, "")
    .replace(/^[\s\-–•*"„“]+|[\s"“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function baueNamenIndex(karten: Pick<GefragtKarte, "ygoId" | "nameDe" | "nameEn">[]): Map<string, number> {
  const idx = new Map<string, number>();
  karten.forEach((k, i) => {
    for (const s of kartenSchluessel(k)) if (!idx.has(s)) idx.set(s, i);
  });
  return idx;
}

/**
 * Wertet eine eingefügte Namensliste (eine Karte je Zeile, deutsch oder englisch) in der eingefügten Reihenfolge aus:
 * Seltenheiten 1 bis 10 € mit Trend, vorrätig ja/nein, ohne Beliebtheitsfilter. Nicht gefundene Namen kommen getrennt zurück.
 */
export function auswertenNamen(text: string, karten: GefragtKarte[], vorrat: Vorrat, index: Map<string, number> = baueNamenIndex(karten)): NamenErgebnis {
  const zeilen: NamenZeile[] = [];
  const nichtGefunden: NichtGefunden[] = [];
  const gesehen = new Set<number>();
  for (const roh of text.split(/\r?\n/)) {
    const eingabe = saubereZeile(roh);
    if (!eingabe) continue;
    const key = nameKey(eingabe);
    const i = key ? index.get(key) : undefined;
    if (i === undefined) {
      let bester: { s: number; name: string } | null = null;
      if (key.length >= 4) {
        for (const [k, j] of index) {
          if (Math.abs(k.length - key.length) > 4) continue;
          const s = nameSimilarity(key, k);
          if (s >= GEFRAGT_REGELN.vorschlagAb && (!bester || s > bester.s)) bester = { s, name: anzeigeName(karten[j]) };
        }
      }
      nichtGefunden.push({ eingabe, vorschlag: bester?.name ?? null });
      continue;
    }
    const k = karten[i];
    if (gesehen.has(k.ygoId)) continue;
    gesehen.add(k.ygoId);
    zeilen.push({ eingabe, ygoId: k.ygoId, name: anzeigeName(k), nameEn: k.nameEn, views: k.views, seltenheiten: seltenheiten(k.drucke), status: vorratStatus(k, vorrat), kaufUrl: null });
  }
  return { zeilen, nichtGefunden };
}

/** Regeltext für die Seite, aus `GEFRAGT_REGELN` erzeugt. */
export function gefragtRegelText(): string {
  const R = GEFRAGT_REGELN;
  const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
  return `Beliebteste Karten laut YGOPRODeck (Aufrufe gesamt), die du nicht vorrätig hast und die es in einer Seltenheit mit Cardmarket-Trend von ${eur(R.trendMin)} bis ${eur(R.trendMax)} gibt. Je Seltenheit steht der günstigste Druck; teurere und billigere Drucke bleiben unsichtbar. Hast du die Karte in irgendeiner Seltenheit auf Lager, fehlt sie hier.`;
}
