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
import { buildMorningReport, catchUpDays, type EinkaufStand, type MorningInput, type MorningReport, type MorningState, type RennerArticle, EMPTY_STATE, DEFAULT_SETTINGS, RENNER_MIN_STUECK, RENNER_MAX_BESTAND } from "./morning";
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
import { wachstumEintraege, WACHSTUM_REGELN, type KursEingabe, type BremseEingabe, type SetEingabe, type SchnellEingabe } from "./wachstum";
import { ladeHochrechnung } from "../forecast/hochrechnungLoad";
import { hochrechnung } from "../forecast/wasWaere";
import { saisonIndex } from "../forecast/hochrechnung";
import { loadForecast } from "../forecast/store";
import { buildModel, totals, type Year } from "../forecast/model";
import { SET_KALENDER_2027 } from "../forecast/setKalender";
import { loadSetAuswertung } from "../sets/setAuswertungLoad";
import type { Radar } from "../reorder/radar";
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
    safe("Einstellungen", fehler, () => loadMorningSettings(prisma), { ...DEFAULT_SETTINGS }),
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
      return { stand, ids: r.jetzt.map((z) => z.id), radar: r };
    }, null as { stand: EinkaufStand | null; ids: string[]; radar: Radar } | null),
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
  // Wachstums-Hinweise (Chris 02.01.2027): nur laden, was eingeschaltet ist; der Kurs nur an seinen Prüftagen.
  const hw = settings.hinweise;
  const kursTag = days.some((d) => WACHSTUM_REGELN.kursTage.includes(Number(d.slice(8, 10))));
  const kurs: KursEingabe | null = hw.an.monatskurs && kursTag
    ? await safe("Hochrechnung", fehler, async () => {
        const d = await ladeHochrechnung(prisma, now);
        if (!d) return null;
        const h = hochrechnung(d, 0);
        const saison = saisonIndex(d.monate)[Number(d.heuteMonat.slice(5, 7)) - 1] ?? 1;
        return { monat: d.heuteMonat, mitte: h.ende.mitte, tief: h.ende.tief, hoch: h.ende.hoch, istBisHeute: d.istBisHeute, saison };
      }, null)
    : null;
  // Set-Auswertung liest alle Verkäufe: nur im Versand, nicht bei jedem Aufruf der Seite „Heute“ (Ladezeit).
  const sets: SetEingabe[] = hw.an.setLaeuft && opts.useState
    ? await safe("Set-Auswertung", fehler, async () => (await loadSetAuswertung(prisma, now)).zeilen.map((z) => ({ set: z.set, tageOnline: z.tageOnline, artikel: z.artikel, umsatz: z.umsatz, umsatz4: z.fenster[4]?.umsatz ?? 0, voll4: z.fenster[4]?.voll ?? false, tageBisBezahlt: z.tageBisBezahlt, einsatz: z.einsatz })), [] as SetEingabe[])
    : [];
  // Forecast (nur lesen): Umsatzziel des Jahres für den Kurs, erwarteter Jahresgewinn und Einkaufsquote für die Bremse.
  const jahr = Number(today.slice(0, 4));
  const brauchtForecast = hw.an.bremse || (kurs !== null && hw.jahresZiel === null);
  const fc = brauchtForecast
    ? await safe("Forecast", fehler, async () => {
        const f = await loadForecast(prisma);
        const rows = buildModel(f.euer, f.settings, f.adjustments, f.faktoren, now).rows[jahr as Year] ?? null;
        const ziele: Record<number, number> = { 2026: f.settings.ziel26, 2027: f.settings.ziel27, 2028: f.settings.ziel28 };
        return { rows, ziel: ziele[jahr] ?? null };
      }, null)
    : null;
  const bremse: BremseEingabe | null = hw.an.bremse && fc?.rows
    ? { jahr, gewinnErwartet: totals(fc.rows).En, istMonate: fc.rows.filter((r) => r.ist && !r.laufend).slice(-3).map((r) => ({ monat: `${r.y}-${String(r.m + 1).padStart(2, "0")}`, U: r.U, WE: r.WE })) }
    : null;
  const schnell: SchnellEingabe[] = (einkauf?.radar.jetzt ?? []).map((z) => ({ id: z.id, name: z.name, setCode: z.setCode, stock: z.stock, tempoMonat: z.tempoMonat, stueck90: z.stueck90, unitProfit: z.unitProfit, menge: z.menge }));
  const wachstum = wachstumEintraege({ settings: hw, jahresZielForecast: fc?.ziel ?? null, bremse, kurs, sets, schnell, termine: SET_KALENDER_2027.filter((t) => t.datum).map((t) => ({ id: t.id, name: t.name, datum: t.datum!, art: t.art, status: t.status })), shown: opts.useState ? (state.hinweisShown ?? {}) : {}, days }, today);
  const use: MorningState = opts.useState ? state : { ...EMPTY_STATE, rennerShown: {}, lastRunDay: state.lastRunDay, offen: state.offen };
  return {
    today,
    state,
    input: { anzeigen, articles, priceMoves, tax, calendar, reportAt: reportAt ? reportAt.toISOString().slice(0, 10) : null, autoAds, adsWoche, state: use, tests, einkauf: einkauf?.stand ?? null, einkaufArtikelIds: einkauf?.ids ?? [], days, done, now: now.toISOString(), fehler, steuerart, zugaenge, abschluss, rechnungen, wachstum },
  };
}

/** „Heute zu tun“ für die Seite: dieselbe Rechnung wie der Bericht, aber ohne „schon gemeldet“; Abgehaktes fehlt. */
export async function liveMorningReport(prisma: PrismaClient, now: Date = new Date()): Promise<MorningReport> {
  const { input, today } = await loadMorningInput(prisma, now, { useState: false });
  return buildMorningReport(input, today);
}
