import type { PrismaClient } from "@prisma/client";
import { OHNE_EK_WHERE } from "./lotsSync";
import { loadEinkaufAbgleich } from "./einkaufAbgleichLoad";
import { startOfBerlinDay } from "../orders/days";

/**
 * Monatsabschluss als Checkliste (Review 13.12.2026, Punkt 4.3): am 1. bis 5. des Folgemonats die Punkte abhaken; ein Monat ist erst „zu“,
 * wenn alles erledigt ist. Ein Punkt prüft LEC selbst (alle Wareneingänge des Monats mit bestätigtem Topf), die übrigen hakt Chris ab.
 * Die Rücklage auf ein eigenes Konto ist Chris' Sache; LEC erinnert nur daran (Betrag im Morgenbericht am Monatsersten).
 */

export const ABSCHLUSS_KEY = "steuer.monatsabschluss";
/** Erster Monat mit Checkliste: Dezember 2026 (letzter Kleinunternehmer-Monat, Abschluss im Januar). */
export const ERSTER_MONAT = "2026-12";
/** Bis zu diesem Tag des Folgemonats ist der Abschluss vorgesehen; danach gilt er als überfällig. */
export const ABSCHLUSS_BIS_TAG = 5;

export interface AbschlussPunkt {
  key: string;
  label: string;
  hilfe: string;
  /** Prüft LEC selbst (kein Häkchen von Hand). */
  auto?: boolean;
}

export const ABSCHLUSS_PUNKTE: AbschlussPunkt[] = [
  { key: "zugaenge", label: "Wareneingänge mit Einkaufspreis", hilfe: "Jeder § 25a-Eingang des Monats hat einen EK (sonst wird die ganze Einnahme Differenz). Den Topf setzt LEC selbst. Prüft LEC selbst.", auto: true },
  { key: "billbee", label: "Billbee-Abgleich", hilfe: "Bestellungen und Umsatz des Monats in Billbee und LEC stimmen überein, Stornos sind raus." },
  { key: "auszahlung", label: "eBay-Auszahlungen gegen Umsatz", hilfe: "Summe der eBay-Auszahlungen des Monats gegen den Umsatz in LEC; Abweichung erklärt (Gebühren, Zahlungen über den Monatswechsel)." },
  { key: "gebuehren", label: "eBay-Gebührenrechnung als Beleg", hilfe: "Monatsrechnung von eBay als Beleg erfasst; prüfen, ob dort deutsche Umsatzsteuer ausgewiesen ist (nur dann Vorsteuer)." },
  { key: "haendler", label: "Händlerrechnungen zugeordnet", hilfe: "Jede Händler- und Display-Rechnung des Monats liegt vor und steht als Beleg im Steuer-Reiter." },
  { key: "ruecklage", label: "Rücklage überwiesen", hilfe: "Betrag aus dem Morgenbericht am Monatsersten auf dein Rücklagekonto (das Konto führst du selbst)." },
  { key: "lexoffice", label: "Summen mit Lexoffice verglichen", hilfe: "Umsatz, Vorsteuer und Wareneinkauf des Monats in Lexoffice gegen LEC; Abweichungen geklärt." },
];

/** Gespeicherte Häkchen: Monat (JJJJ-MM) → Punkt → Tag des Abhakens (JJJJ-MM-TT). */
export type AbschlussHaken = Record<string, Record<string, string>>;

export interface AbschlussStatusPunkt extends AbschlussPunkt {
  erledigt: boolean;
  /** Tag des Abhakens (von Hand) bzw. null. */
  am: string | null;
  /** Nur Auto-Punkt: Zahl der offenen Zugänge. */
  offen?: number;
  /** Hinweis von LEC zu einem von Hand abgehakten Punkt (z. B. mögliche fehlende Rechnung mit offenem Betrag). */
  hinweis?: string;
}

export interface AbschlussStatus {
  month: string;
  punkte: AbschlussStatusPunkt[];
  offen: number;
  zu: boolean;
  /** Letzter vorgesehener Tag (5. des Folgemonats). */
  bis: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function naechsterMonat(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
}

export function vorMonat(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const monatName = (month: string): string => `${MONATE[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** Monate, deren Abschluss ansteht oder fällig war: ab ERSTER_MONAT bis zum Vormonat von heute. */
export function abschlussMonate(today: string): string[] {
  const last = vorMonat(today.slice(0, 7));
  const out: string[] = [];
  for (let m = ERSTER_MONAT; m <= last; m = naechsterMonat(m)) out.push(m);
  return out;
}

/** Status eines Monats aus den Häkchen und der Zahl offener Zugänge des Monats. */
export function abschlussStatus(month: string, haken: AbschlussHaken, offeneZugaenge: number): AbschlussStatus {
  const h = haken[month] ?? {};
  const punkte = ABSCHLUSS_PUNKTE.map((p): AbschlussStatusPunkt => (p.auto ? { ...p, erledigt: offeneZugaenge === 0, am: null, offen: offeneZugaenge } : { ...p, erledigt: !!h[p.key], am: h[p.key] ?? null }));
  const offen = punkte.filter((p) => !p.erledigt).length;
  return { month, punkte, offen, zu: offen === 0, bis: `${naechsterMonat(month)}-${pad(ABSCHLUSS_BIS_TAG)}` };
}

export function cleanHaken(raw: unknown): AbschlussHaken {
  const out: AbschlussHaken = {};
  if (!raw || typeof raw !== "object") return out;
  const keys = new Set(ABSCHLUSS_PUNKTE.filter((p) => !p.auto).map((p) => p.key));
  for (const [month, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}$/.test(month) || !v || typeof v !== "object") continue;
    const m: Record<string, string> = {};
    for (const [k, d] of Object.entries(v as Record<string, unknown>)) if (keys.has(k) && typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) m[k] = d;
    out[month] = m;
  }
  return out;
}

export async function loadHaken(prisma: PrismaClient): Promise<AbschlussHaken> {
  const row = await prisma.appSetting.findUnique({ where: { key: ABSCHLUSS_KEY } });
  if (!row) return {};
  try {
    return cleanHaken(JSON.parse(row.value));
  } catch {
    return {};
  }
}

/** Einen Punkt abhaken oder zurücknehmen. Auto-Punkte und unbekannte Punkte werden abgelehnt (false). */
export async function setzeHaken(prisma: PrismaClient, month: string, key: string, erledigt: boolean, today: string): Promise<boolean> {
  const p = ABSCHLUSS_PUNKTE.find((x) => x.key === key);
  if (!p || p.auto || !/^\d{4}-\d{2}$/.test(month)) return false;
  const haken = await loadHaken(prisma);
  const m = { ...(haken[month] ?? {}) };
  if (erledigt) m[key] = today;
  else delete m[key];
  haken[month] = m;
  const value = JSON.stringify(haken);
  await prisma.appSetting.upsert({ where: { key: ABSCHLUSS_KEY }, create: { key: ABSCHLUSS_KEY, value }, update: { value } });
  return true;
}

/** Hinweis am Punkt „Händlerrechnungen zugeordnet“: der Wareneinkauf der EÜR liegt über den gebuchten Eingängen in LEC. */
export function rechnungsHinweis(fehlt: number | null, euerFehlt: boolean): string | null {
  if (euerFehlt) return "Der Wareneinkauf der EÜR ist für diesen Monat noch nicht eingetragen, der Abgleich mit den Rechnungen ist erst danach möglich.";
  if (fehlt === null || fehlt <= 0) return null;
  return `Laut EÜR wurde rund ${fehlt.toLocaleString("de-DE", { style: "currency", currency: "EUR" })} mehr eingekauft, als LEC gebucht hat (ohne den normalen Einkaufsversand). Möglicher Grund: Eine Display- oder Händlerrechnung fehlt noch als Beleg.`;
}

/** Offene Zugänge (§ 25a ohne EK) mit Datum im Monat. */
async function offeneZugaengeImMonat(prisma: PrismaClient, month: string): Promise<number> {
  return prisma.stockLot.count({ where: { ...OHNE_EK_WHERE, am: { gte: startOfBerlinDay(`${month}-01`), lt: startOfBerlinDay(`${naechsterMonat(month)}-01`) } } });
}

/** Status aller anstehenden Monate (ab Dezember 2026 bis zum Vormonat), neuester zuerst. */
export async function loadAbschluesse(prisma: PrismaClient, today: string): Promise<AbschlussStatus[]> {
  const monate = abschlussMonate(today);
  if (monate.length === 0) return [];
  const haken = await loadHaken(prisma);
  const offen = await Promise.all(monate.map((m) => offeneZugaengeImMonat(prisma, m)));
  const abgleiche = new Map<number, Awaited<ReturnType<typeof loadEinkaufAbgleich>>>();
  for (const y of new Set(monate.map((m) => Number(m.slice(0, 4))))) abgleiche.set(y, await loadEinkaufAbgleich(prisma, y));
  const statusP = monate
    .map(async (m, i) => {
      const st = abschlussStatus(m, haken, offen[i]);
      const am = abgleiche.get(Number(m.slice(0, 4)))?.monate.find((x) => x.month === m);
      const ohneRechnung = await prisma.taxVoucher.findMany({ where: { rechnungFehlt: true, day: { startsWith: m } }, select: { amount: true, supplier: true, kind: true } });
      const belege = ohneRechnung.length > 0 ? `${ohneRechnung.length} ${ohneRechnung.length === 1 ? "Beleg" : "Belege"} (Display/Händler) ohne Rechnung, zusammen ${ohneRechnung.reduce((s, v) => s + v.amount, 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}: erst mit „Rechnung liegt vor“ bei den Belegen zählt die Vorsteuer.` : null;
      const hinweis = [belege, rechnungsHinweis(am?.rechnungFehlt ?? null, am?.euer === null)].filter(Boolean).join(" ") || null;
      if (hinweis) st.punkte = st.punkte.map((p) => (p.key === "haendler" ? { ...p, hinweis, erledigt: p.erledigt && ohneRechnung.length === 0 } : p));
      // Ein Monat mit Display-/Händlerkauf ohne Rechnung ist nicht zu, auch wenn der Punkt von Hand abgehakt war.
      st.offen = st.punkte.filter((p) => !p.erledigt).length;
      st.zu = st.offen === 0;
      return st;
    });
  return (await Promise.all(statusP)).reverse();
}
