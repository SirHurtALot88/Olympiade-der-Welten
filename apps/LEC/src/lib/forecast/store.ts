import type { PrismaClient } from "@prisma/client";
import { cleanUstRegel, type UstRegel } from "../tax/zahlung";
import { loadEbayPromo } from "../orders/ebayPromo";
import type { EbayPromo } from "../orders/rating";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS, MID_FALL, NOV_VORLAEUFIG, SEED_EUER, SEED_KORREKTUREN, SEED_VERSION, SETTING_KORREKTUREN } from "./defaults";

const TELEFON = DEFAULT_ADJUSTMENTS.find((a) => a.tag === "telefon")!;
import { ergaenzeEuer, euerAusTabelle, SCHALTER_KEY } from "./ausVerkaeufe";
import { ladeVerkaufTabelle } from "../verkaeufe/speicher";
import { mitAutoWerten } from "../verkaeufe/auto";
import { ladeAutoDaten } from "../verkaeufe/autoLauf";
import { FACTOR_MAX, FACTOR_MIN, POSTEN, berlinYmd, flatFactors, type Adjustment, type BudgetYear, type EuerMonat, type Factors, type Settings } from "./model";

export const SZENARIO = "Basis";

/**
 * Aktionsmonate 2027 aus dem Aktionsende in den Einstellungen (Bestellungen), damit der Forecast nicht mit einem eigenen Wert danebenliegt
 * (Review F2). null = kein Enddatum bekannt (dann gilt der Regler im Forecast), 0 = Aktion aus oder vor 2027 beendet.
 */
/**
 * Läuft die eBay-Aktion im Dezember 2026? Nur wenn sie in den Einstellungen an ist und nicht schon vorher endet (Review F8).
 * Ohne Enddatum gilt sie als laufend.
 */
export function aktionImDezember2026(promo: EbayPromo | null): boolean {
  if (promo === null) return false;
  if (!promo.until) return true;
  return promo.until >= "2026-12";
}

export function aktionMonate2027(promo: EbayPromo | null): number | null {
  if (promo === null) return 0;
  if (!promo.until) return null;
  const [y, m] = promo.until.split("-").map(Number);
  if (y < 2027) return 0;
  if (y > 2027) return 12;
  return m;
}

export interface ForecastData {
  euer: (EuerMonat & { notiz: string | null })[];
  settings: Settings;
  adjustments: Adjustment[];
  budget: BudgetYear | null;
  /** Aktionsmonate 2027 aus den Einstellungen (Aktionsende), null = Regler gilt. */
  aktionMAusEinstellung: number | null;
  /** Gewichtung der Monate 2027 und 2028 (1 = unverändert). */
  faktoren: Factors;
  /** Wann die Umsatzsteuer gezahlt wird (vierteljährlich oder monatlich, Dauerfristverlängerung). */
  ustRegel: UstRegel;
}

/** Spielt fehlende EÜR-Monate aus den Startdaten ein. Vorhandene Monate (auch von Hand geänderte) bleiben unangetastet. */
const seedLaeuft = new WeakMap<PrismaClient, Promise<void>>();
export function seedEuer(prisma: PrismaClient): Promise<void> {
  // Gleichzeitige Aufrufe (Übersicht lädt Forecast und Monatsplan zugleich) teilen sich EINEN Lauf: zwei createMany gleichzeitig
  // scheiterten an der Eindeutigkeit (jahr, monat) und zeigten die Fehlerseite.
  const laeuft = seedLaeuft.get(prisma);
  if (laeuft) return laeuft;
  const p = seedEuerEinmal(prisma).finally(() => seedLaeuft.delete(prisma));
  seedLaeuft.set(prisma, p);
  return p;
}

async function seedEuerEinmal(prisma: PrismaClient): Promise<void> {
  const have = await prisma.euerMonat.findMany({ select: { jahr: true, monat: true } });
  const key = new Set(have.map((h) => `${h.jahr}-${h.monat}`));
  const fresh = SEED_EUER.filter((e) => !key.has(`${e.jahr}-${e.monat}`));
  if (fresh.length) await prisma.euerMonat.createMany({ data: fresh }).catch(async (e: { code?: string }) => {
    // Ein anderer Prozess war schneller (Eindeutigkeit jahr+monat): dann ist der Monat da, nichts zu tun.
    if (e?.code !== "P2002") throw e;
  });
  await korrigiereNovember(prisma);
  await stelleMidFallEin(prisma);
  await wendeSeedKorrekturenAn(prisma);
}

const SEED_VERSION_KEY = "forecast.seedVersion";

/**
 * Spielt Korrekturen der Startdaten in eine vorhandene Datenbank ein (Review F6), einmalig je Version. Ein Wert wird nur ersetzt, wenn er noch
 * exakt dem alten Seed-Wert entspricht; von Hand geänderte Monate und Stellschrauben bleiben unberührt. Die Version wird danach gemerkt, auch wenn
 * nichts zu ändern war.
 */
export async function wendeSeedKorrekturenAn(prisma: PrismaClient): Promise<void> {
  const row = await prisma.appSetting.findUnique({ where: { key: SEED_VERSION_KEY } });
  const have = row ? Number(row.value) : 1;
  if (Number.isFinite(have) && have >= SEED_VERSION) return;
  const gleich = (a: number, list: number[]) => list.some((x) => Math.abs(a - x) < 0.005);
  for (const k of SEED_KORREKTUREN.filter((x) => x.version > have)) {
    const cur = await prisma.euerMonat.findFirst({ where: { jahr: k.jahr, monat: k.monat } });
    if (cur && gleich(cur[k.feld], k.alt)) await prisma.euerMonat.update({ where: { id: cur.id }, data: { [k.feld]: k.neu } });
  }
  const todo = SETTING_KORREKTUREN.filter((x) => x.version > have);
  if (todo.length) {
    const sz = await prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } });
    const raw = parse<Record<string, unknown> | null>(sz?.settings, null);
    if (sz && raw) {
      let geaendert = false;
      for (const k of todo) {
        const v = raw[k.key];
        if (typeof v === "number" && gleich(v, k.alt)) {
          raw[k.key] = k.neu;
          geaendert = true;
        }
      }
      if (geaendert) await prisma.forecastSzenario.update({ where: { name: SZENARIO }, data: { settings: JSON.stringify(raw) } });
    }
  }
  await prisma.appSetting.upsert({ where: { key: SEED_VERSION_KEY }, create: { key: SEED_VERSION_KEY, value: String(SEED_VERSION) }, update: { value: String(SEED_VERSION) } });
}

/**
 * Einmalig: ein noch unveränderter vorläufiger November 2026 bekommt die echten Zahlen aus Lexoffice. Die nachgebuchten Rechnungen sind darin
 * schon enthalten, deshalb wird die Dezember-Anpassung "Nachbuchung" im gespeicherten Szenario ausgeschaltet und die Telefon-Anpassung ergänzt. Danach greift die Bedingung nicht mehr.
 */
export async function korrigiereNovember(prisma: PrismaClient): Promise<void> {
  const nov = SEED_EUER.find((e) => e.jahr === 2026 && e.monat === 10);
  if (!nov) return;
  const cur = await prisma.euerMonat.findFirst({ where: { jahr: 2026, monat: 10 } });
  if (!cur || cur.status !== "vorlaeufig" || cur.umsatz !== NOV_VORLAEUFIG.umsatz || cur.gebuehren !== NOV_VORLAEUFIG.gebuehren) return;
  await prisma.euerMonat.update({ where: { id: cur.id }, data: { umsatz: nov.umsatz, gebuehren: nov.gebuehren } });
  const sz = await prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } });
  const adj = cleanAdjustments(parse<unknown>(sz?.adjustments, null));
  if (sz && adj) {
    // Gleichzeitig einmalig: Telefon ab April 2027 günstiger (Chris, 02.12.), falls noch nicht im gespeicherten Szenario.
    const neu = adj.map((a) => (a.tag === "nach" && a.on ? { ...a, on: false } : a));
    if (!neu.some((a) => a.tag === "telefon")) neu.push({ ...TELEFON });
    await prisma.forecastSzenario.update({ where: { name: SZENARIO }, data: { adjustments: JSON.stringify(neu) } });
  }
}

function parse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Stellschrauben aus der Datenbank, fehlende oder ungültige Werte fallen auf die Vorgaben zurück. */
export function cleanSettings(raw: unknown): Settings {
  const out = { ...DEFAULT_SETTINGS } as Record<string, number>;
  if (raw && typeof raw === "object") for (const k of Object.keys(DEFAULT_SETTINGS)) if (isNum((raw as Record<string, unknown>)[k])) out[k] = (raw as Record<string, number>)[k];
  return out as unknown as Settings;
}

export function cleanAdjustments(raw: unknown): Adjustment[] | null {
  if (!Array.isArray(raw) || raw.length > 200) return null;
  const out: Adjustment[] = [];
  for (const a of raw as Record<string, unknown>[]) {
    if (!a || typeof a !== "object") return null;
    const month = (v: unknown) => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
    if (typeof a.on !== "boolean" || !POSTEN.includes(a.t as never) || (a.mode !== "abs" && a.mode !== "pct") || !isNum(a.v) || !month(a.from) || !month(a.to)) return null;
    out.push({ on: a.on, t: a.t as Adjustment["t"], mode: a.mode, v: a.v, from: a.from as string, to: a.to as string, note: typeof a.note === "string" ? a.note.slice(0, 200) : "", ...(typeof a.tag === "string" && a.tag.length <= 20 ? { tag: a.tag } : {}) });
  }
  return out;
}

/** Monatsfaktoren prüfen: je Jahr genau zwölf Zahlen im erlaubten Bereich, sonst null (ungültig). */
export function cleanFactors(raw: unknown): Factors | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ok = (a: unknown): a is number[] => Array.isArray(a) && a.length === 12 && a.every((x) => isNum(x) && x >= FACTOR_MIN && x <= FACTOR_MAX);
  if (!ok(r["2027"]) || !ok(r["2028"])) return null;
  return { 2027: r["2027"].map((x) => Math.round(x * 1000) / 1000), 2028: r["2028"].map((x) => Math.round(x * 1000) / 1000) };
}

/** Schalter „Forecast rechnet mit eBay Verkäufe“ (Standard aus, Chris 02.01.2027). */
export async function forecastAusVerkaeufeAn(prisma: PrismaClient): Promise<boolean> {
  return (await prisma.appSetting.findUnique({ where: { key: SCHALTER_KEY } }))?.value === "1";
}

export async function loadForecast(prisma: PrismaClient, opts: { ausVerkaeufe?: boolean } = {}): Promise<ForecastData> {
  await seedEuer(prisma);
  const [euer, sz] = await Promise.all([prisma.euerMonat.findMany({ orderBy: [{ jahr: "asc" }, { monat: "asc" }] }), prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } })]);
  const settingsRaw = parse<Record<string, unknown> | null>(sz?.settings, null);
  const promo = await loadEbayPromo(prisma);
  const aktionMAusEinstellung = aktionMonate2027(promo);
  const settings = cleanSettings(parse<unknown>(sz?.settings, null));
  if (aktionMAusEinstellung !== null) settings.aktionM = aktionMAusEinstellung;
  settings.aktionDez26 = aktionImDezember2026(promo) ? 1 : 0;
  let euerListe = euer.map((e) => ({ jahr: e.jahr, monat: e.monat, umsatz: e.umsatz, wareneinkauf: e.wareneinkauf, gebuehren: e.gebuehren, betriebskosten: e.betriebskosten, status: e.status, notiz: e.notiz }));
  if (opts.ausVerkaeufe ?? (await forecastAusVerkaeufeAn(prisma))) {
    const roh = await ladeVerkaufTabelle(prisma);
    if (roh) {
      const heute = berlinYmd(new Date());
      const tag = `${heute.y}-${String(heute.m + 1).padStart(2, "0")}-${String(heute.d).padStart(2, "0")}`;
      euerListe = ergaenzeEuer(euerListe, euerAusTabelle(mitAutoWerten(roh, await ladeAutoDaten(prisma)).tabelle, tag));
    }
  }
  return {
    aktionMAusEinstellung,
    faktoren: cleanFactors(settingsRaw?.faktoren) ?? flatFactors(),
    ustRegel: cleanUstRegel(settingsRaw?.ustZahlung),
    euer: euerListe,
    settings,
    adjustments: cleanAdjustments(parse<unknown>(sz?.adjustments, null)) ?? DEFAULT_ADJUSTMENTS,
    budget: parse<BudgetYear | null>(sz?.budget, null),
  };
}

/**
 * Einmalig: stellt den Mid-Fall ein (Chris, 02.12.), aber nur, solange das gespeicherte Szenario noch die alten 2027er Quoten trägt
 * (Wareneinkauf 36 %, Gebühren 34 %). Von Hand angepasste Quoten bleiben unberührt; Monatsfaktoren und der Rest des Szenarios bleiben erhalten.
 */
export async function stelleMidFallEin(prisma: PrismaClient): Promise<void> {
  const sz = await prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } });
  const raw = parse<Record<string, unknown> | null>(sz?.settings, null);
  if (!sz || !raw || raw.qWE27 !== 36 || raw.qZ27 !== 34) return;
  await prisma.forecastSzenario.update({ where: { name: SZENARIO }, data: { settings: JSON.stringify({ ...raw, ...MID_FALL }) } });
}

/** Zahlungsregel der Umsatzsteuer aus dem Forecast-Szenario (Steuer-Reiter und Forecast lesen dieselbe Regel). */
export async function loadUstRegel(prisma: PrismaClient): Promise<UstRegel> {
  const sz = await prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } });
  return cleanUstRegel(parse<Record<string, unknown> | null>(sz?.settings, null)?.ustZahlung);
}
