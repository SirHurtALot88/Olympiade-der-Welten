import type { PrismaClient } from "@prisma/client";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { normalizeArticleName } from "../parsing/name";
import { mapProduct, titleOf, type MasterProduct } from "./map";
import { pickBestMasters } from "./masters";
import { BillbeeNotConfigured } from "./sync";
import { applyStockChange } from "../orders/persist";
import { nachbuchenOhneEk } from "./purchases";
import { artikelMitOffenerEbayBestellung, wirksamerBillbeeStand } from "../orders/ebayOffen";

export interface StockCorrection {
  name: string;
  before: number;
  after: number;
}

export interface StockReconcileReport {
  /** Artikel in LEC, die mit dem Billbee-Stamm verglichen wurden. */
  checked: number;
  /** Artikel, deren Bestand von Billbee abwich (bei dryRun: abweichen würde). */
  corrected: number;
  /** Davon: LEC zeigte mehr als Billbee (Verkauf nicht abgezogen). */
  tooHigh: number;
  tooLow: number;
  /** Aktive LEC-Artikel ohne Billbee-Zeile: bleiben unverändert (nichts wird gelöscht oder ausgelistet). */
  notInBillbee: number;
  /** Artikel, deren Einkaufspreis von Billbee abwich (EK wird mit dem Bestand zusammen übernommen). */
  ekCorrected: number;
  /** Einkäufe, die mit dem neuen EK nachbewertet wurden (EK kam kurz nach dem Bestand). */
  purchasesRevalued: number;
  /** Inaktive LEC-Artikel ohne Billbee-Zeile, die noch Bestand führten (Artikel in Billbee umgewandelt/ersetzt): Bestand auf 0, Artikel und Verkäufe bleiben (bei dryRun: würde). */
  verwaistAufNull: number;
  /** Von der ersten Fassung fälschlich genullte, in Billbee nur deaktivierte Artikel: alter Bestand zurück. */
  wiederhergestellt: number;
  dryRun: boolean;
  items: StockCorrection[];
  startedAt: string;
  finishedAt: string;
}

/**
 * Bestandsabgleich: Billbee ist die Wahrheit. Liest den ganzen Artikelstamm (wenige Abrufe) und setzt den Bestand JEDES Artikels in LEC auf den
 * Billbee-Stand, nicht nur den der zuletzt bestellten (Chris 14.12.2026: nach Verkäufen stand in LEC noch 1 oder 2, in Billbee/eBay 0).
 * Nur der Bestand wird angefasst: nichts wird gelöscht, deaktiviert oder ausgelistet; Preise, Stamm und Steuer bleiben unberührt.
 * Zuwächse laufen wie beim kompakten Abruf über `applyStockChange` (Einkaufserkennung, Bewegungsprotokoll).
 */
export async function reconcileStockFromBillbee(
  prisma: PrismaClient,
  opts: { config?: BillbeeConfig | null; fetchFn?: typeof fetch; minGapMs?: number; sleep?: (ms: number) => Promise<void>; now?: Date; dryRun?: boolean } = {}
): Promise<StockReconcileReport> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const startedAt = new Date().toISOString();
  const now = opts.now ?? new Date();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });
  const raw = await client.getAll<Record<string, unknown>>("/products", {}, 250, 400);
  const masters = pickBestMasters(raw.map(mapProduct).filter((m): m is MasterProduct => m !== null));
  // Ein leerer oder fast leerer Stamm darf nie den ganzen Bestand auf 0 setzen.
  if (masters.length === 0) throw new Error("Billbee lieferte keinen Artikel: der Bestand bleibt unveraendert.");
  const byName = new Map(masters.map((m) => [m.row.nameNormalized, m]));
  const articles = await prisma.article.findMany({ where: { active: true }, select: { id: true, nameNormalized: true, nameRaw: true, stock: true, currentEk: true } });
  const items: StockCorrection[] = [];
  let checked = 0;
  let tooHigh = 0;
  let tooLow = 0;
  let notInBillbee = 0;
  let ekCorrected = 0;
  let purchasesRevalued = 0;
  // eBay-Bestellungen, die Billbee noch nicht gebucht hat: ihr schon abgezogener Bestand wird nicht wieder angehoben.
  const offen = opts.dryRun ? new Set<string>() : await artikelMitOffenerEbayBestellung(prisma, now);
  for (const a of articles) {
    const m = byName.get(a.nameNormalized);
    if (!m) {
      notInBillbee++;
      continue;
    }
    checked++;
    let after = opts.dryRun ? m.row.stock : wirksamerBillbeeStand(a.id, m.row.stock, a.stock, now);
    if (offen.has(a.id) && after > a.stock) after = a.stock;
    // EK und Bestand kommen aus derselben Billbee-Zeile: ein Zugang wird mit dem NEUEN EK bewertet (Chris 14.12.2026), nie erst mit dem alten.
    const newEk = m.row.currentEk !== null && m.row.currentEk > 0 ? m.row.currentEk : null;
    const ekDiffers = newEk !== null && (a.currentEk === null || Math.abs(a.currentEk - newEk) > 0.004);
    if (ekDiffers) {
      ekCorrected++;
      if (!opts.dryRun) {
        if (a.currentEk !== null) await prisma.ekChange.create({ data: { articleId: a.id, before: a.currentEk, after: newEk as number } });
        await prisma.article.update({ where: { id: a.id }, data: { currentEk: newEk } });
        // Erster EK nach einem Zugang ohne EK (Menge kam einen Lauf früher): Zugang mit diesem EK nachbuchen (Chris 29.12.2026).
        if (a.currentEk === null) purchasesRevalued += (await nachbuchenOhneEk(prisma, a.id, newEk as number, now)) > 0 ? 1 : 0;
        // Keine Nachbewertung früherer Zugänge (Chris 24.12.2026): erst EK, dann Menge; der neue EK gilt für den nächsten Zugang.
      }
    }
    if (after === a.stock) continue;
    if (after < a.stock) tooHigh++;
    else tooLow++;
    items.push({ name: a.nameRaw, before: a.stock, after });
    if (!opts.dryRun) await applyStockChange(prisma, a.id, a.stock, after, true, { ek: newEk ?? a.currentEk, now, ekChanged: ekDiffers });
  }
  // Verwaiste Artikel (Chris 02.01.2027, Öffnung der Geistertore MP24-DE019): wurde ein Billbee-Artikel umgewandelt (Einzel → 3er-Pack), gilt der alte
  // Name nicht mehr, deactivateMissing schaltet ihn ab, aber sein Bestand blieb stehen und zählte doppelt. Billbee ist die Wahrheit: ohne Billbee-Zeile
  // kein Bestand. Nur der Bestand geht auf 0; nichts wird gelöscht, Verkäufe, Umsätze und Steuer bleiben.
  let verwaistAufNull = 0;
  // Schutz: nur bei vollständigem Stamm (mindestens 90 % so viele Billbee-Zeilen, wie LEC Artikel mit billbeeId kennt) und nur für Artikel, die in
  // Billbee WIRKLICH fehlen (weder Titel noch Id in den rohen Zeilen, auch nicht als deaktivierter Artikel).
  const mitBillbeeId = await prisma.article.count({ where: { billbeeId: { not: null } } });
  const stammVollstaendig = raw.length >= Math.floor(mitBillbeeId * 0.9);
  const rohNamen = new Set<string>();
  const rohIds = new Set<string>();
  for (const p of raw) {
    const t = titleOf(p.Title ?? p.Name);
    if (t) rohNamen.add(normalizeArticleName(t).normalized);
    if (p.Id !== undefined && p.Id !== null) rohIds.add(String(p.Id));
  }
  // Rücknahme (02.01.2027): die erste Fassung las Listen-Titel falsch und nullte auch in Billbee nur DEAKTIVIERTE Artikel. Sie stehen im Protokoll;
  // steht ihr Name in den rohen Billbee-Zeilen und der Bestand noch auf 0, kommt der alte Bestand zurück. Das Protokoll wird danach als erledigt markiert.
  let wiederhergestellt = 0;
  if (!opts.dryRun && stammVollstaendig) {
    const logs = await prisma.appSetting.findMany({ where: { key: { startsWith: "verwaist-bestand-" } } });
    for (const log of logs) {
      let list: { id: string; name: string; before: number }[] = [];
      try {
        list = JSON.parse(log.value);
      } catch {
        continue;
      }
      for (const e of list) {
        const art = await prisma.article.findUnique({ where: { id: e.id }, select: { id: true, nameNormalized: true, stock: true, currentEk: true, billbeeId: true } });
        if (!art || art.stock !== 0) continue;
        if (!rohNamen.has(art.nameNormalized) && !(art.billbeeId && rohIds.has(art.billbeeId))) continue;
        await applyStockChange(prisma, art.id, 0, e.before, true);
        wiederhergestellt++;
      }
      await prisma.appSetting.delete({ where: { key: log.key } });
      await prisma.appSetting.create({ data: { key: log.key.replace("verwaist-bestand-", "verwaist-geprueft-"), value: log.value } });
    }
  }
  const verwaist = stammVollstaendig ? await prisma.article.findMany({ where: { active: false, stock: { gt: 0 } }, select: { id: true, nameNormalized: true, nameRaw: true, stock: true, currentEk: true, billbeeId: true } }) : [];
  const protokoll: { id: string; name: string; before: number }[] = [];
  for (const a of verwaist) {
    if (byName.has(a.nameNormalized) || rohNamen.has(a.nameNormalized) || (a.billbeeId && rohIds.has(a.billbeeId))) continue;
    verwaistAufNull++;
    items.push({ name: a.nameRaw, before: a.stock, after: 0 });
    protokoll.push({ id: a.id, name: a.nameRaw, before: a.stock });
    if (!opts.dryRun) await applyStockChange(prisma, a.id, a.stock, 0, true, { ek: a.currentEk, now });
  }
  // Alter Bestand je Artikel zum Zurücknehmen (zusätzlich zur Bestandsbewegung).
  if (!opts.dryRun && protokoll.length > 0) await prisma.appSetting.create({ data: { key: `verwaist-bestand-${now.toISOString()}`, value: JSON.stringify(protokoll) } });
  return { checked, corrected: items.length, tooHigh, tooLow, notInBillbee, verwaistAufNull, wiederhergestellt, ekCorrected, purchasesRevalued, dryRun: !!opts.dryRun, items, startedAt, finishedAt: new Date().toISOString() };
}
