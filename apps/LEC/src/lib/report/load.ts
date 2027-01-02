import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { loadPriceMoves } from "../market/priceAlert";
import { quarterOfDay } from "../tax/quarter";
import { loadSteuerartStand } from "../tax/orderTax";
import { loadOffeneZugaenge } from "../tax/lotsSync";
import { loadAbschluesse, monatName } from "../tax/monatsabschluss";
import { taxReminders, FRIST_VORLAUF_TAGE, type TaxReminder } from "../tax/reminders";
import type { ZahlplanEintrag } from "../tax/zahlung";
import { loadZahlplan } from "../tax/zahlplan";
import { loadFiled, loadQuarterTax } from "../tax/load";
import { anzeigenText, ladeAnzeigenLage } from "../ads/anzeigenMeldung";
import { ladeTrashZeile } from "../ads/trashRegel";
import { buildMorningReport, catchUpDays, type EinkaufStand, type MorningInput, type MorningReport, type MorningState, type RennerArticle, EMPTY_STATE, RENNER_MIN_STUECK, RENNER_MAX_BESTAND } from "./morning";
import { loadRechnungsStand, rechnungOffen } from "../rechnung/pruefung";
import { loadRadar } from "../reorder/load";
import { monatsVerkaeufe } from "./marktZeilen";
import { loadTestsForReport } from "../experiments/testsStore";
import { isEbayConnected, loadAdsSync } from "../ebay/adsSync";
import { parseReview } from "../ads/weeksLoad";
import { loadRegelwerk, regelwerkZusammenfassung } from "../ads/regelwerkLoad";
import { anzeigenSetzenZusammenfassung, ladeAnzeigenSetzenStand } from "../ads/anzeigenAutomatik";
import { isoWeek } from "../ads/weeks";
import { vergleichZeile } from "../ads/vergleichLoad";
import { loadMorningCalendar, loadMorningDone, loadMorningSettings, loadMorningState } from "./store";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Renner-Kandidaten: aktive, sichtbare Artikel mit Bestand höchstens 1 und genug Verkäufen in 365 Tagen (aus `Sale`). */
export async function loadRennerArticles(prisma: PrismaClient, now: Date): Promise<RennerArticle[]> {
  const since = new Date(now.getTime() - 365 * 86_400_000);
  const sold = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: since } }, _sum: { qty: true }, _max: { soldAt: true } });
  const ids = sold.filter((s) => (s._sum.qty ?? 0) >= RENNER_MIN_STUECK).map((s) => s.articleId);
  if (ids.length === 0) return [];
  const arts = await prisma.article.findMany({
    where: { id: { in: ids }, active: true, hidden: false, stock: { lte: RENNER_MAX_BESTAND } },
    select: { id: true, nameRaw: true, setCode: true, active: true, hidden: true, stock: true, reorderSnoozeUntil: true, reorderedAt: true },
  });
  const by = new Map(sold.map((s) => [s.articleId, s]));
  // Verkäufe je Monat (12 Balken auf der Renner-Karte der Seite „Heute“).
  const sales = await prisma.sale.findMany({ where: { articleId: { in: arts.map((a) => a.id) }, soldAt: { gte: since } }, select: { articleId: true, soldAt: true, qty: true } });
  const salesBy = new Map<string, { soldAt: Date; qty: number }[]>();
  for (const x of sales) salesBy.set(x.articleId, [...(salesBy.get(x.articleId) ?? []), { soldAt: x.soldAt, qty: x.qty }]);
  return arts.map((a) => {
    const s = by.get(a.id);
    return {
      id: a.id,
      name: a.nameRaw.replace(/^Yu-Gi-Oh!\s*/i, "").replace(/\s+/g, " ").trim(),
      active: a.active,
      hidden: a.hidden,
      stock: a.stock,
      setCode: a.setCode,
      monate: monatsVerkaeufe(salesBy.get(a.id) ?? [], now),
      units365: s?._sum.qty ?? 0,
      lastSoldAt: s?._max.soldAt ? dayKey(s._max.soldAt.toISOString()) : null,
      snoozeUntil: a.reorderSnoozeUntil ? a.reorderSnoozeUntil.toISOString() : null,
      reorderedAt: a.reorderedAt ? a.reorderedAt.toISOString() : null,
    };
  });
}

/** Erinnerungen zur Umsatzsteuer für die Tage `days` (seit dem letzten Lauf): Rücklage am Monatsersten, Fristen 14 und 3 Tage vorher. */
export async function loadTaxReminders(prisma: PrismaClient, days: string[], now: Date): Promise<TaxReminder[]> {
  const relevant = days.filter((d) => d >= "2026-12-01");
  if (relevant.length === 0) return [];
  const today = relevant[relevant.length - 1];
  const filed = await loadFiled(prisma);
  // Rücklage = echte Zahllast des Vormonats (Umsatzsteuer minus Vorsteuer aus den Quartalszahlen), nur wenn ein Monatserster dabei ist.
  const monthZahllast: Record<string, { zahllast: number; gross: number }> = {};
  for (const d of relevant.filter((x) => x.slice(8, 10) === "01")) {
    const idx = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 2;
    const key = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
    const month = (await loadQuarterTax(prisma, quarterOfDay(`${key}-01`), today)).months.find((x) => x.month === key);
    if (month) monthZahllast[key] = { zahllast: r2(month.ust - month.vorsteuer), gross: month.gross };
  }
  // Zahlplan: dieselbe Funktion wie auf der Steuerseite (echte Zahllast, sobald der Zeitraum vorbei ist).
  const { plan } = await loadZahlplan(prisma, now, { ab: relevant[0], heute: today, n: 8, istBisTageVorFrist: Math.max(...FRIST_VORLAUF_TAGE) }).catch(() => ({ plan: [] as ZahlplanEintrag[] }));
  return relevant.flatMap((d) => taxReminders(d, { monthZahllast, plan, filed }));
}

export interface LoadOptions {
  /** Merker („schon gemeldet“) beachten? Der Versand ja, die Live-Ansicht „Heute zu tun“ nein. */
  useState: boolean;
  /** Fenster für Marktwert-Angebote in Stunden. Großzügig: je Artikel gibt es ohnehin nur die Zeile des letzten Marktlaufs, Doppelmeldungen verhindert die 7-Tage-Sperre. */
  marketSinceHours?: number;
}

/** Eine Quelle laden; scheitert sie, bleibt der Rest des Berichts stehen und die Quelle wird als Hinweis genannt. */
async function safe<T>(name: string, fehler: string[], p: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await p();
  } catch (err) {
    console.error(`[morgenbericht] ${name}:`, err);
    fehler.push(name);
    return fallback;
  }
}

export async function loadMorningInput(prisma: PrismaClient, now: Date, opts: LoadOptions): Promise<{ input: MorningInput; today: string; state: MorningState }> {
  const today = dayKey(now.toISOString());
  const fehler: string[] = [];
  const [settings, state, calendar, done] = await Promise.all([
    safe("Einstellungen", fehler, () => loadMorningSettings(prisma), { hour: 8, marketAlertsInReport: true }),
    safe("Merker", fehler, () => loadMorningState(prisma), { ...EMPTY_STATE, rennerShown: {}, offen: {} }),
    safe("Termine", fehler, () => loadMorningCalendar(prisma), []),
    safe("Häkchen", fehler, () => loadMorningDone(prisma, today), {}),
  ]);
  // Versand: alle Tage seit dem letzten Lauf (nichts geht verloren, wenn ein Bericht ausfiel); Ansicht: nur heute.
  const days = opts.useState ? catchUpDays(state.lastRunDay, today) : [today];
  const [articles, tax, reportAt, tests, priceMoves, autoAds, adsWoche, einkauf, steuerart, zugaenge, rechnungen, abschluss] = await Promise.all([
    safe("Renner", fehler, () => loadRennerArticles(prisma, now), [] as RennerArticle[]),
    safe("Steuer", fehler, () => loadTaxReminders(prisma, days, now), [] as TaxReminder[]),
    safe("Kampagnenbericht", fehler, () => prisma.article.aggregate({ _max: { trafficAt: true } }).then((r) => r._max.trafficAt), null),
    safe("Tests", fehler, () => loadTestsForReport(prisma), []),
    settings.marketAlertsInReport ? safe("Marktwerte", fehler, () => loadPriceMoves(prisma, now, opts.marketSinceHours ?? 7 * 24, !opts.useState), []) : Promise.resolve([]),
    // Automatischer Abruf der Anzeigenzahlen (P8b)
    safe("eBay-Abruf", fehler, async () => {
      const adsSync = await loadAdsSync(prisma);
      return { connected: await isEbayConnected(prisma, now), attempted: !!adsSync.lastAttemptAt, error: adsSync.lastError };
    }, null),
    // Wochenauswertung der Anzeigen (Wochen-Tracking): die zuletzt abgerufene Woche
    safe("Anzeigen-Woche", fehler, async () => {
      const w = await prisma.adWeek.findFirst({ orderBy: { weekStart: "desc" }, select: { weekStart: true, fetchedAt: true, review: true } });
      if (!w) return null;
      const weekStart = dayKey(w.weekStart.toISOString());
      // Dazu das Regelwerk „Traffic gegen Ersparnis“: Runde, laufende Bewertungen, Bilanz.
      const regel = await loadRegelwerk(prisma, now).then(regelwerkZusammenfassung).catch(() => [] as string[]);
      const setzen = await ladeAnzeigenSetzenStand(prisma).then(anzeigenSetzenZusammenfassung).catch(() => [] as string[]);
      const vergleich = await vergleichZeile(prisma).catch(() => null);
      return { weekStart, kw: isoWeek(weekStart), readyDay: dayKey(w.fetchedAt.toISOString()), bullets: [...parseReview(w.review), ...(vergleich ? [vergleich] : []), ...regel, ...setzen] };
    }, null),
    // Einkauf-Radar: nur leere Renner
    safe("Einkauf", fehler, async () => {
      const r = await loadRadar(prisma, now);
      const stand: EinkaufStand | null = r.kennzahlen.leer > 0 ? { rennerLeer: r.kennzahlen.leer, entgehtWoche: r.kennzahlen.entgehtWoche } : null;
      return { stand, ids: r.jetzt.map((z) => z.id) };
    }, null as { stand: EinkaufStand | null; ids: string[] } | null),
    safe("Steuerart", fehler, () => loadSteuerartStand(prisma), null),
    safe("Wareneingang", fehler, () => loadOffeneZugaenge(prisma), null),
    safe("Rechnungsabgleich", fehler, async () => {
      const r = await loadRechnungsStand(prisma);
      return rechnungOffen(r) > 0 ? r : null;
    }, null),
    safe("Monatsabschluss", fehler, async () => (await loadAbschluesse(prisma, today)).filter((a) => !a.zu).map((a) => ({ month: a.month, label: monatName(a.month), offen: a.offen, gesamt: a.punkte.length, bis: a.bis })), []),
  ]);
  // Anzeigen-Zeile: Satzänderungen seit dem Beginn des ersten gemeldeten Tages (Nachholtage eingeschlossen), Einblendungen der letzten vollen Wochen.
  const seitTag = new Date(now.getTime() - days.length * 86_400_000);
  const anzeigenBasis = await safe("Anzeigen-Lage", fehler, () => ladeAnzeigenLage(prisma, seitTag, now).then(anzeigenText), null);
  // Trash-Regel (Chris 02.01.2027): eine Zeile, wenn nachts Preise auf 3,99 € gesenkt wurden.
  const trashZ = await safe("Trash-Regel", fehler, () => ladeTrashZeile(prisma, seitTag), null);
  const anzeigen = [anzeigenBasis, trashZ].filter(Boolean).join(" · ") || null;
  const use: MorningState = opts.useState ? state : { ...EMPTY_STATE, rennerShown: {}, lastRunDay: state.lastRunDay, offen: state.offen };
  return {
    today,
    state,
    input: { anzeigen, articles, priceMoves, tax, calendar, reportAt: reportAt ? reportAt.toISOString().slice(0, 10) : null, autoAds, adsWoche, state: use, tests, einkauf: einkauf?.stand ?? null, einkaufArtikelIds: einkauf?.ids ?? [], days, done, now: now.toISOString(), fehler, steuerart, zugaenge, abschluss, rechnungen },
  };
}

/** „Heute zu tun“ für die Seite: dieselbe Rechnung wie der Bericht, aber ohne „schon gemeldet“; Abgehaktes fehlt. */
export async function liveMorningReport(prisma: PrismaClient, now: Date = new Date()): Promise<MorningReport> {
  const { input, today } = await loadMorningInput(prisma, now, { useState: false });
  return buildMorningReport(input, today);
}
