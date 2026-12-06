import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { loadForecast, SZENARIO } from "../forecast/store";
import { buildModel, type Row } from "../forecast/model";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS } from "../forecast/defaults";
import { projectQuarter, projectQuarterMuster, quarterOfDay, quarterRange, type QuarterId, type QuarterTax } from "./quarter";
import { REGELBESTEUERUNG_AB } from "./regime";
import { loadQuarterTax } from "./load";
import { cleanUstRegel, liquiditaetAusModell, zahlplanAb, type UstRegel, type ZahlplanEintrag } from "./zahlung";

const r2 = (n: number) => Math.round(n * 100) / 100;

type Model = ReturnType<typeof buildModel>;

/** Beste Hochrechnung aufs Quartalsende: Monatsmuster des Forecasts, sonst linear nach Tagen; null außerhalb des laufenden Quartals. */
export function hochrechnungFuer(t: QuarterTax, today: string, monthU: number[]): { factor: number; zahllast: number; muster: boolean } | null {
  const m = projectQuarterMuster(t, today, monthU);
  if (m) return { ...m, muster: true };
  const l = projectQuarter(t, today);
  return l ? { ...l, muster: false } : null;
}

/** Umsatz je Monat des Quartals aus den Forecast-Zeilen (für das Monatsmuster). */
export function monatsMuster(rows: Row[] | undefined, id: QuarterId): number[] {
  return rows ? rows.slice((id.q - 1) * 3, id.q * 3).map((r) => r.U) : [];
}

export interface ZahlplanOptionen {
  /** Anzahl Termine (Vorgabe 4). */
  n?: number;
  /** Ab diesem Tag (JJJJ-MM-TT) auflisten; Vorgabe heute. */
  ab?: string;
  /** Stichtag für Ist und Hochrechnung; Vorgabe heute. */
  heute?: string;
  /** Echte Werte nur für Termine, die höchstens so viele Tage nach dem Stichtag fällig sind (spart Laden); sonst alle. */
  istBisTageVorFrist?: number;
}

export interface Zahlplan {
  plan: ZahlplanEintrag[];
  regel: UstRegel;
  /** Forecast-Modell, falls es sich rechnen ließ (Monatsmuster, Wareneinkauf). */
  model: Model | null;
}

/**
 * Die EINE Zahlplan-Rechnung (Steuer-Reiter und Morgenbericht; der Forecast-Reiter rechnet dieselbe Liquidität mit `liquiditaetAusModell`):
 * Zeiträume, die vorbei sind, zeigen die ECHTE Zahllast aus Bestellungen und Belegen (R11), das laufende Quartal die Hochrechnung,
 * nur die Zukunft die Schätzung des Forecasts. Die Herkunft steht in `quelle`.
 */
export async function loadZahlplan(prisma: PrismaClient, now: Date, opt: ZahlplanOptionen = {}): Promise<Zahlplan> {
  const heute = opt.heute ?? dayKey(now.toISOString());
  const fc = await loadForecast(prisma).catch(() => null);
  const regel = fc?.ustRegel ?? cleanUstRegel(null);
  if (!fc) return { plan: [], regel, model: null };
  let model: Model;
  try {
    model = buildModel(fc.euer, fc.settings, fc.adjustments, fc.faktoren, now);
  } catch {
    return { plan: [], regel, model: null };
  }
  const liq = liquiditaetAusModell(model.rows, regel);
  const plan = zahlplanAb(opt.ab ?? heute, liq, regel, opt.n ?? 4);
  const cache = new Map<string, Promise<QuarterTax>>();
  const quartal = (id: QuarterId) => {
    const k = `${id.year}-${id.q}`;
    if (!cache.has(k)) cache.set(k, loadQuarterTax(prisma, id, heute));
    return cache.get(k)!;
  };
  const out: ZahlplanEintrag[] = [];
  for (const p of plan) out.push(await mitIstwert(p, heute, quartal, model, opt.istBisTageVorFrist));
  return { plan: out, regel, model };
}

async function mitIstwert(p: ZahlplanEintrag, heute: string, quartal: (id: QuarterId) => Promise<QuarterTax>, model: Model, istBisTage?: number): Promise<ZahlplanEintrag> {
  if (p.label.includes("Sondervorauszahlung")) return { ...p, quelle: "forecast" };
  if (istBisTage !== undefined && (Date.parse(`${p.due}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 86_400_000 > istBisTage) return { ...p, quelle: "forecast" };
  const q = /^(\d{4})-Q([1-4])$/.exec(p.key);
  if (q) {
    const id = { year: Number(q[1]), q: Number(q[2]) };
    const { from, to } = quarterRange(id);
    if (from < REGELBESTEUERUNG_AB) return { ...p, quelle: "forecast" };
    if (to < heute) return { ...p, betrag: (await quartal(id)).zahllast, quelle: "ist" };
    if (from <= heute) {
      const t = await quartal(id);
      const h = hochrechnungFuer(t, heute, monatsMuster(model.rows[id.year as 2026 | 2027 | 2028], id));
      return h ? { ...p, betrag: h.zahllast, quelle: "hochrechnung" } : { ...p, quelle: "forecast" };
    }
    return { ...p, quelle: "forecast" };
  }
  const m = /^(\d{4})-M(\d{2})$/.exec(p.key);
  if (m) {
    const day = `${m[1]}-${m[2]}-01`;
    const end = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).toISOString().slice(0, 10);
    if (day < REGELBESTEUERUNG_AB || end >= heute) return { ...p, quelle: "forecast" };
    const month = (await quartal(quarterOfDay(day))).months.find((x) => x.month === `${m[1]}-${m[2]}`);
    return month ? { ...p, betrag: r2(month.ust - month.vorsteuer), quelle: "ist" } : { ...p, quelle: "forecast" };
  }
  return { ...p, quelle: "forecast" };
}

/**
 * Voranmeldungs-Turnus und Dauerfristverlängerung speichern. Gleicher Speicherort wie bisher (Forecast-Szenario "Basis", `settings.ustZahlung`),
 * damit Forecast, Steuer-Reiter und Morgenbericht dieselbe Regel lesen. Der Rest des Szenarios bleibt unberührt.
 */
export async function saveUstRegel(prisma: PrismaClient, raw: unknown): Promise<UstRegel> {
  const regel = cleanUstRegel(raw);
  const sz = await prisma.forecastSzenario.findUnique({ where: { name: SZENARIO } });
  let settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  if (sz) {
    try {
      const parsed = JSON.parse(sz.settings) as unknown;
      if (parsed && typeof parsed === "object") settings = parsed as Record<string, unknown>;
    } catch {
      /* kaputtes JSON: mit den Vorgaben neu beginnen */
    }
  }
  settings.ustZahlung = regel;
  await prisma.forecastSzenario.upsert({
    where: { name: SZENARIO },
    create: { name: SZENARIO, settings: JSON.stringify(settings), adjustments: JSON.stringify(DEFAULT_ADJUSTMENTS) },
    update: { settings: JSON.stringify(settings) },
  });
  return regel;
}
