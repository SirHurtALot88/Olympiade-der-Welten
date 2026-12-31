/**
 * Seite „Heute“ (Mockup heute-v2-09-12): reine Rechnung für die Marktliste, die Renner-Karten und die Kacheln.
 * Keine Datenbank, keine Server-Imports: läuft im Browser (Filter, Sortierung) und in Tests.
 */
import type { StepAction } from "../pricing/priceStep";
import type { MwTag } from "../market/history";
import type { MorningEntry } from "./morning";

/** Welche Einträge die schmale Pflicht-Leiste zeigt (die übrigen Arten haben eigene Blöcke oder stehen unter „Weitere Hinweise“). */
export const PFLICHT_ARTEN: MorningEntry["kind"][] = ["steuer", "kalender", "test", "einkauf"];

export interface MarktZeile {
  articleId: string;
  name: string;
  setCode: string | null;
  rarity: string | null;
  stock: number;
  /** MW alt (der zuletzt getrackte Stand vor dem neuen) und MW neu, je Artikel. */
  vorher: number;
  nachher: number;
  diffEur: number;
  /** Änderung als Bruch (0,31 = +31 %). */
  pct: number;
  /** Trend gegen Ø 30 Tage als Bruch, null ohne Ø 30. */
  trend: number | null;
  gemeldet: boolean;
  /** ≥ 80 %: erst prüfen, kein VK-Vorschlag. */
  pruefen: boolean;
  /** Aktueller VK (eBay bzw. Billbee), null = kein Angebot. */
  vk: number | null;
  /** Neuer VK: die Empfehlung auf x,99 (Chris 09.12.2026: „kann ruhig mehr als 1 € Diff haben“), null = nichts zu ändern. */
  vorschlag: number | null;
  /** Cardmarket-Link zur Karte (Suche nach Set-Code, Sprache der Karte), null ohne einzelne Karte. */
  /** Letzter EK als Vergleichswert neben MW alt → neu (Chris 09.12.), null ohne EK. */
  ek: number | null;
  /** Berliner Tag des Stands „MW alt“ (Beginn des Fensters bzw. Tag des Abhakens); nur in der gesammelten Liste. */
  seit?: string;
  cm: string | null;
  /** Begründung zu Vorschlag bzw. „kein Vorschlag“. */
  grund: string;
  renner: boolean;
  /** Bildkennung für `/api/article-image/<id>?v=…`, null ohne Bild. */
  bild: string | null;
  /** Kurve des Marktwerts (ein Wert je Tag), leer ohne Verlauf. */
  kurve: number[];
  /** Abgehakt (7 Tage Ruhe). */
  erledigt: boolean;
  /**
   * Zeile aus der Preisprüfung statt aus einer Marktwert-Bewegung (Chris 29.12.2026): der VK liegt weit von der VK-Formel entfernt.
   * Dann sind `vorher` und `nachher` der Marktwert von heute, `diffEur` ist 0 und `pct` die Abweichung des VK von der Empfehlung (VK/Empfehlung − 1).
   */
  abweichung?: Abweichung;
  /** Wie lange die Karte liegt (Chris 31.12.2026); null/fehlt ohne verlässliche Angabe. */
  liegt?: Liegezeit | null;
  /** Nur bei Senk-Vorschlägen: warum die Empfehlung unter dem VK liegt (Ladenhüter-Abschlag oder Zielspanne). */
  senkGrund?: string | null;
  /** Tage seit dem letzten Verkauf (bzw. seit dem Einstellen, wenn nie verkauft); nur bei Abweichungszeilen. */
  ohneVerkaufTage?: number | null;
}

export interface Liegezeit {
  tage: number;
  /** Nie verkauft: dann zählen die Tage seit dem Einstellen. */
  nie: boolean;
}

/** „412 Tage ohne Verkauf · über 1 Jahr“; bei nie verkauften Karten die Tage seit dem Einstellen (eBay-Neueinstellung 2025: das Angebotsalter kann zu kurz sein). */
export function liegezeitText(l: Liegezeit): string {
  const jahre = Math.floor(l.tage / 365);
  const lang = jahre >= 1 ? ` · über ${jahre} ${jahre === 1 ? "Jahr" : "Jahre"}` : "";
  const t = `${l.tage} ${l.tage === 1 ? "Tag" : "Tage"}`;
  if (l.nie) return `nie verkauft, seit ${l.tage === 1 ? "1 Tag" : `${l.tage} Tagen`} eingestellt${lang}`;
  return l.tage === 0 ? "heute zuletzt verkauft" : `${t} ohne Verkauf${lang}`;
}

/** Warum gesenkt werden soll (Chris 31.12.2026); `abschlag` = Ladenhüter-Abschlag der Zielspanne (0..0,3). */
export function senkGrundText(abschlag: number): string {
  return abschlag > 0 ? `Ladenhüter-Abschlag −${Math.round(abschlag * 100)} % eingerechnet` : "VK über der Zielspanne zum Marktwert";
}

export type Abweichung = "zu_guenstig" | "zu_teuer";

/** Schwellen der Preisprüfung (Chris 29.12.2026: „zu weit entfernt von der VK-Formel“). Kein harter Deckel, nur ab wann die Liste die Karte zeigt. */
export const ABWEICHUNG = {
  /** Mindestabstand VK ↔ Empfehlung in Euro; darunter lohnt sich kein Eingriff. */
  minEuro: 2,
  /** Zu günstig: Empfehlung mindestens so viel höher als der VK (0,25 = 25 %). */
  guenstigAb: 0.25,
  /** Zu teuer: VK mindestens so viel höher als die Empfehlung. */
  teuerAb: 0.25,
  /** Zu teuer zählt nur, wenn die Karte so viele Tage nicht verkauft wurde. */
  teuerOhneVerkaufTage: 90,
} as const;

export type AbweichungsUrteil = { art: Abweichung; abstandPct: number } | null;

/** Das Urteil der Preisprüfung aus VK, Empfehlung, Preis-Schritt und Tagen ohne Verkauf (reine Rechnung, getestet). */
export function abweichungsUrteil(i: { price: number; recommended: number | null; action: StepAction; ohneVerkaufTage: number | null }): AbweichungsUrteil {
  const { price, recommended } = i;
  if (recommended == null || !(recommended > 0) || !(price > 0)) return null;
  const gap = recommended - price;
  if (Math.abs(gap) < ABWEICHUNG.minEuro) return null;
  if (gap > 0 && i.action === "+1" && recommended / price - 1 >= ABWEICHUNG.guenstigAb) return { art: "zu_guenstig", abstandPct: price / recommended - 1 };
  if (gap < 0 && i.action === "-1" && price / recommended - 1 >= ABWEICHUNG.teuerAb && (i.ohneVerkaufTage ?? 0) >= ABWEICHUNG.teuerOhneVerkaufTage) return { art: "zu_teuer", abstandPct: price / recommended - 1 };
  return null;
}

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** Begründung zur Preisrunde in der Form des Mockups („+1 € · Empfehlung 8,49 €“, „halten: Abstand unter 1 €“). */
/** Höchste Preisstufe x,99, die nicht über der Empfehlung liegt (8,49 → 7,99; 27,99 bleibt; 6,10 → 5,99). */
export const naechsteStufe = (v: number): number => Math.max(0.99, Math.floor(v + 0.011) - 0.01);

/**
 * Vorschlag direkt auf die Empfehlung (Chris 09.12.2026) statt eines 1-€-Schritts. Die Richtung kommt aus dem Preis-Schritt (+1 = anheben,
 * −1 = senken; „halten“ = kein Vorschlag, dort stecken auch Ladenhüter-Sperre und Mindestpreis). Landet die Stufe auf dem jetzigen Preis oder
 * in der Gegenrichtung, gilt der 1-€-Schritt.
 */
export function vorschlagZurEmpfehlung(price: number, recommended: number | null, action: StepAction, schritt: number): number | null {
  if (action !== "+1" && action !== "-1") return null;
  const ziel = recommended != null && recommended > 0 ? naechsteStufe(recommended) : schritt;
  const ok = action === "+1" ? ziel > price + 0.005 : ziel < price - 0.005;
  return Math.round((ok ? ziel : schritt) * 100) / 100;
}

/** Begründung der Abweichungszeile. */
export function abweichungsGrund(art: Abweichung, abstandPct: number, recommended: number, ohneVerkaufTage: number | null): string {
  const p = Math.round(Math.abs(abstandPct) * 100);
  return art === "zu_guenstig"
    ? `zu günstig: ${p} % unter der Empfehlung ${eur(recommended)}`
    : `überteuert: ${p} % über der Empfehlung ${eur(recommended)}${ohneVerkaufTage != null ? `, ${ohneVerkaufTage} Tage ohne Verkauf` : ""}`;
}

export function vkGrund(i: { price: number | null; recommended: number | null; action: StepAction | null; reason: string; stock: number; neu?: number | null }): string {
  if (i.price == null) return i.stock <= 0 ? "kein Angebot" : "kein VK bekannt";
  if (i.action === "+1" || i.action === "-1") {
    const d = i.neu != null ? Math.round(i.neu - i.price) : i.action === "+1" ? 1 : -1;
    return `${d > 0 ? "+" : "−"}${Math.abs(d)} €${i.recommended != null ? ` · Empfehlung ${eur(i.recommended)}` : ""}`;
  }
  if (/Ladenhüter/.test(i.reason)) return "Anheben gesperrt (Ladenhüter)";
  if (/nahe am Preis/.test(i.reason)) return "halten: Abstand unter 1 €";
  if (/Mindestpreis/.test(i.reason)) return "halten: am Mindestpreis";
  if (/Keine Empfehlung/.test(i.reason)) return "keine Empfehlung (Marktwert oder EK fehlt)";
  return "VK passt";
}

/** `guenstig` und `teuer` zeigen nur die Karten der Preisprüfung (Abweichung von der VK-Formel), keine Marktwert-Bewegungen. */
export type Richtung = "alle" | "hoch" | "runter" | "guenstig" | "teuer";
export type SortKey = "name" | "stock" | "neu" | "eur" | "vk";
export interface MarktFilter {
  richtung: Richtung;
  nurBestand: boolean;
  nurVorschlag: boolean;
}
export interface MarktSort {
  key: SortKey;
  /** Absteigend (größte zuerst); bei „name“ heißt das A bis Z (erster Klick). */
  ab: boolean;
}

export const START_FILTER: MarktFilter = { richtung: "alle", nurBestand: true, nurVorschlag: false };
export const START_SORT: MarktSort = { key: "eur", ab: true };

function sortWert(z: MarktZeile, key: SortKey): string | number {
  switch (key) {
    case "name": return z.name;
    case "stock": return z.stock;
    case "neu": return z.nachher;
    case "eur": return z.abweichung ? Math.abs(z.pct) : Math.abs(z.diffEur);
    case "vk": return z.vorschlag != null && z.vk != null ? Math.abs(z.vorschlag - z.vk) + 100 : (z.vk ?? 0);
  }
}

/** Filter und Sortierung der linken Liste. „Erst prüfen“ steht immer getrennt am Ende und fließt nicht in die Reihenfolge der übrigen ein. */
export function filterSortiere(zeilen: MarktZeile[], filter: MarktFilter, sort: MarktSort): { ok: MarktZeile[]; pruefen: MarktZeile[] } {
  const mwRichtung = (z: MarktZeile) => filter.richtung === "alle" || (filter.richtung === "hoch" && z.diffEur > 0) || (filter.richtung === "runter" && z.diffEur <= 0);
  const passt = zeilen.filter((z) => mwRichtung(z) && (!filter.nurBestand || z.stock > 0) && (!filter.nurVorschlag || z.vorschlag != null));
  const cmp = (x: MarktZeile, y: MarktZeile): number => {
    const a = sortWert(x, sort.key);
    const b = sortWert(y, sort.key);
    const r = typeof a === "string" || typeof b === "string" ? String(a).localeCompare(String(b), "de") : a - b;
    // Zahlen: „ab“ = größte zuerst; Name: „ab“ = A bis Z.
    return (sort.key === "name" ? r : -r) * (sort.ab ? 1 : -1) || Math.abs(y.diffEur) - Math.abs(x.diffEur) || x.name.localeCompare(y.name, "de");
  };
  return { ok: passt.filter((z) => !z.pruefen).sort(cmp), pruefen: passt.filter((z) => z.pruefen).sort(cmp) };
}

/** Verkäufe je Monat: 12 Werte, ältester zuerst, der letzte ist der laufende Monat (UTC-Monate genügen für die Balken). */
export function monatsVerkaeufe(sales: { soldAt: Date; qty: number }[], now: Date): number[] {
  const out = new Array<number>(12).fill(0);
  const cur = now.getUTCFullYear() * 12 + now.getUTCMonth();
  for (const s of sales) {
    const back = cur - (s.soldAt.getUTCFullYear() * 12 + s.soldAt.getUTCMonth());
    if (back >= 0 && back < 12) out[11 - back] += s.qty;
  }
  return out;
}

export const tageZwischen = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export interface RennerKarte {
  id: string;
  name: string;
  setCode: string | null;
  rarity: string | null;
  stock: number;
  units365: number;
  lastSoldAt: string | null;
  /** Leer seit so vielen Tagen (Tag des letzten Verkaufs), null bei Bestand > 0 oder ohne Verkauf. */
  leerSeitTage: number | null;
  mw: number | null;
  ek: number | null;
  vk: number | null;
  monate: number[];
  bild: string | null;
  /** Cardmarket-Link zur Karte (Sprache der Karte, ab NM), null ohne Sortiment-Zeile. */
  cm: string | null;
  /** Hat der Renner heute eine MW-Bewegung: Text und Richtung. */
  hinweis: { text: string; richtung: "up" | "down"; diff: number } | null;
}

/** Hinweis „MW 14 T +0,90 €: Nachkauf wird teurer“ für einen Renner mit Bewegung. */
export function rennerHinweis(z: Pick<MarktZeile, "diffEur" | "vorschlag"> | undefined): RennerKarte["hinweis"] {
  if (!z) return null;
  const up = z.diffEur > 0;
  const betrag = `${up ? "+" : "−"}${eur(Math.abs(z.diffEur))}`;
  const rest = up ? "Nachkauf wird teurer" : "Nachkauf ist günstiger geworden";
  return { text: `MW 14 T ${betrag}: ${rest}${z.vorschlag != null ? ", steht links mit VK-Vorschlag" : ""}`, richtung: up ? "up" : "down", diff: z.diffEur };
}

export interface Lage {
  rennerLeer: number;
  rennerKnapp: number;
  bewegt: number;
  hoch: number;
  runter: number;
  pruefen: number;
  vorschlaege: number;
  anheben: number;
  senken: number;
  /** Summe der offenen Rücklage-Einträge (€), null ohne Betrag. */
  ruecklage: number | null;
  /** Unterzeile der Steuer-Kachel, z. B. „Voranmeldung fällig morgen“. */
  steuerText: string;
  aenderungen14: number;
}

export function berechneLage(i: { heute: MarktZeile[]; renner: Pick<RennerKarte, "stock">[]; tage: Pick<MwTag, "aenderungen">[]; entries: MorningEntry[]; today: string }): Lage {
  const vor = i.heute.filter((z) => z.vorschlag != null);
  const rl = i.entries.filter((e) => e.key.startsWith("steuer:ruecklage:"));
  const fristen = i.entries.filter((e) => e.key.startsWith("steuer:frist:") && e.due);
  const f = fristen.length ? fristen.reduce((a, b) => (a.due! <= b.due! ? a : b)) : null;
  const tage = f ? tageZwischen(i.today, f.due!) : 0;
  return {
    rennerLeer: i.renner.filter((r) => r.stock <= 0).length,
    rennerKnapp: i.renner.filter((r) => r.stock > 0).length,
    bewegt: i.heute.length,
    hoch: i.heute.filter((z) => z.diffEur > 0).length,
    runter: i.heute.filter((z) => z.diffEur < 0).length,
    pruefen: i.heute.filter((z) => z.pruefen).length,
    vorschlaege: vor.length,
    anheben: vor.filter((z) => z.vorschlag! > (z.vk ?? 0)).length,
    senken: vor.filter((z) => z.vorschlag! < (z.vk ?? 0)).length,
    ruecklage: rl.some((e) => e.amount !== undefined) ? rl.reduce((a, e) => a + (e.amount ?? 0), 0) : null,
    steuerText: f ? `Voranmeldung ${tage <= 0 ? "heute fällig" : tage === 1 ? "fällig morgen" : `in ${tage} Tagen`}` : rl.length ? "Rücklage fällig" : "nichts offen",
    aenderungen14: i.tage.reduce((a, t) => a + t.aenderungen.length, 0),
  };
}

export interface TagKachel {
  day: string;
  hoch: number;
  runter: number;
  gemeldet: number;
}

const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Die letzten `n` Tage bis `today` (älteste zuerst), Tage ohne Änderung mit Nullen. */
export function tageLeiste(tage: Pick<MwTag, "day" | "hoch" | "runter" | "aenderungen">[], today: string, n = 14): TagKachel[] {
  const by = new Map(tage.map((t) => [t.day, t]));
  return Array.from({ length: n }, (_, i) => {
    const day = addDay(today, i - (n - 1));
    const t = by.get(day);
    return { day, hoch: t?.hoch ?? 0, runter: t?.runter ?? 0, gemeldet: t?.aenderungen.filter((a) => a.gemeldet).length ?? 0 };
  });
}
