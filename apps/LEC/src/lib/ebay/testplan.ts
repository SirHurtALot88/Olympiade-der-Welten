import type { PrismaClient } from "@prisma/client";

/**
 * Testliste T1 bis T10 fuer die eBay-Schnittstelle (Plan: UMSETZUNG_VERBESSERUNGEN_05_12.md, P8).
 * Status und Notiz setzt Chris von Hand; sie liegen in AppSetting "ebay.tests".
 */

export interface EbayTestDef {
  id: string;
  name: string;
  success: string;
  abort: string;
  /** Schreibt der Test bei eBay? (erst nach zwei Wochen Lesen ohne Abweichung) */
  writes: boolean;
}

export const EBAY_TESTS: EbayTestDef[] = [
  { id: "T1", name: "Anmelden, eigene Angebote lesen (GetMyeBaySelling)", success: "Artikelnummern decken sich mit den LEC-Artikeln", abort: "–", writes: false },
  { id: "T2", name: "Traffic je Angebot (Analytics), automatisch, sobald verbunden", success: "Zahlen gleich dem Seller Hub (±5 %)", abort: "Limit 100 Abrufe am Tag reicht nicht", writes: false },
  { id: "T3", name: "Anzeigenbericht alle 14 Tage (Marketing, Berichte), automatisch, sobald verbunden", success: "gleich dem CSV vom Monatsende", abort: "–", writes: false },
  { id: "T4", name: "Gebühren je Bestellung (Finances)", success: "Summe gleich der eBay-Monatsrechnung ohne Steuer", abort: "Digitale Signatur scheitert", writes: false },
  { id: "T5", name: "Vorgeschlagener Anzeigensatz (Recommendation)", success: "Wert je Angebot vorhanden", abort: "–", writes: false },
  { id: "T6", name: "Anzeigensatz an 5 Angeboten ändern, nach 24 h zurück", success: "Satz im Seller Hub sichtbar, Billbee ändert nichts", abort: "Billbee oder eBay setzt zurück", writes: true },
  { id: "T7", name: "Preisnachlass-Aktion an 3 Ladenhütern", success: "Aktion läuft, Streichpreis korrekt", abort: "Billbee-Angebote nicht aktionsfähig", writes: true },
  { id: "T8", name: "Mengenrabatt an einer Gruppe", success: "Artikel je Bestellung steigen", abort: "–", writes: true },
  { id: "T9", name: "Angebot an Beobachter an 3 Angeboten", success: "Angebot geht raus", abort: "Billbee-Angebote nicht zulässig", writes: true },
  { id: "T10", name: "Preis an 5 Angeboten ändern, Meldung ItemRevised beobachten", success: "Preis bleibt, Billbee schreibt nicht zurück", abort: "Billbee überschreibt (dann nie automatisch)", writes: true },
];

export const TEST_STATES = ["offen", "bestanden", "abgebrochen"] as const;
export type TestState = (typeof TEST_STATES)[number];

export interface TestEntry {
  state: TestState;
  note: string;
  /** ISO-Zeitpunkt der letzten Aenderung. */
  at: string | null;
}

export type TestStatusMap = Record<string, TestEntry>;

const KEY = "ebay.tests";
const NOTE_MAX = 500;

const BLANK: TestEntry = { state: "offen", note: "", at: null };

/** Fuellt fehlende Tests mit „offen“ auf und verwirft Unbekanntes; tolerant gegen kaputte Daten. */
export function normalizeStatus(raw: unknown): TestStatusMap {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: TestStatusMap = {};
  for (const t of EBAY_TESTS) {
    const e = src[t.id] as Partial<TestEntry> | undefined;
    const state = e && (TEST_STATES as readonly string[]).includes(e.state as string) ? (e.state as TestState) : "offen";
    out[t.id] = { ...BLANK, state, note: typeof e?.note === "string" ? e.note.slice(0, NOTE_MAX) : "", at: typeof e?.at === "string" ? e.at : null };
  }
  return out;
}

export async function loadTestStatus(prisma: PrismaClient): Promise<TestStatusMap> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return normalizeStatus(null);
  try {
    return normalizeStatus(JSON.parse(row.value));
  } catch {
    return normalizeStatus(null);
  }
}

/** Setzt Status und Notiz eines Tests. Gibt null zurueck, wenn die Test-Nummer oder der Status unbekannt ist. */
export async function saveTestEntry(
  prisma: PrismaClient,
  id: string,
  state: string,
  note: string,
  now: Date = new Date()
): Promise<TestStatusMap | null> {
  if (!EBAY_TESTS.some((t) => t.id === id) || !(TEST_STATES as readonly string[]).includes(state)) return null;
  const all = await loadTestStatus(prisma);
  all[id] = { state: state as TestState, note: note.slice(0, NOTE_MAX), at: now.toISOString() };
  const value = JSON.stringify(all);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return all;
}
