/**
 * Lastdaten fuer Geschwindigkeitsmessungen (29.12.2026): vergroessert die Demo-DB auf echte Groessenordnung
 * (Standard 3.900 Artikel, davon 1.700 aktiv, ein Jahr Bestellungen mit ~6.000 Bestellungen, 60 Tage Marktwerte,
 * Hintergrundlauf-Protokoll). Synthetisch, KEINE echten Geschaeftsdaten. Danach `next build && next start` messen.
 *
 *   export LEC_SQLITE_PATH=/tmp/lec/gross.db
 *   npm run db:push && npx tsx scripts/seed-demo.ts && npx tsx scripts/seed-gross.ts [Artikel=3900] [aktiv=1700] [Bestellungen=6000]
 *
 * Laeuft NACH seed-demo.ts und ergaenzt nur; Zeiten sind relativ zu heute (die App rechnet mit der echten Uhr).
 * Messen mit scripts/mess-heute.mjs.
 */
import { PrismaClient } from "@prisma/client";
import path from "node:path";
import { loadDotEnv } from "./_env";

loadDotEnv();

const ZIEL = Number(process.argv[2] || 3900);
const AKTIV = Number(process.argv[3] || 1700);
const BESTELLUNGEN = Number(process.argv[4] || 6000);
const TAG = 86_400_000;

function rng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(29122026);
const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
const between = (a: number, b: number) => a + rand() * (b - a);
const r2 = (n: number) => Math.round(n * 100) / 100;
const chunks = <T,>(a: T[], n = 400): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, (i + 1) * n));

const PRE = ["Nebel", "Sturm", "Schatten", "Kristall", "Drachen", "Eisen", "Licht", "Flammen", "Donner", "Abgrund", "Himmels", "Ruinen", "Blitz", "Wüsten", "Mond", "Sonnen"];
const NOUN = ["ritter", "kaiser", "wächter", "magier", "golem", "phönix", "hydra", "sphinx", "seher", "jäger", "falke", "titan", "krieger", "dieb"];
const SUF = ["", " der Tiefe", " des Nordens", " – Erwacht", " Ultima", " von Arkadia", " des Zwielichts", " Alpha", " Omega"];
const SETS = ["RA02", "DUNE", "AGOV", "PHNI", "LEDE", "MZMI", "RA03", "SUDA", "INFO", "VASM", "TAMA", "BLMR", "DUAD", "RA05", "CORI", "MAMS", "MAMO", "LDS1", "SDCS", "BODE"];
const RAR = ["Common NM", "Rare NM", "Super Rare NM", "Ultra Rare NM 1st", "Secret Rare NM", "Quarter Century NM"];

async function main() {
  const sqlitePath = path.resolve(process.env.LEC_SQLITE_PATH || path.join(process.cwd(), "data", "lec.sqlite"));
  const prisma = new PrismaClient({ datasourceUrl: `file:${sqlitePath}` });
  const jetzt = Date.now();
  const bestand = await prisma.article.count();
  const aktivBestand = await prisma.article.count({ where: { active: true } });
  console.log(`Last-Demodaten -> ${sqlitePath} (vorher ${bestand} Artikel, ${aktivBestand} aktiv)`);

  // Artikel
  const neu: { id: string; aktiv: boolean; vk: number; ek: number | null; pack: number; name: string }[] = [];
  const belegt = new Set((await prisma.article.findMany({ select: { nameNormalized: true } })).map((a) => a.nameNormalized));
  let aktivNeu = Math.max(0, AKTIV - aktivBestand);
  const mehr = Math.max(0, ZIEL - bestand);
  const rows = [];
  for (let i = 0; rows.length < mehr; i++) {
    const code = `${pick(SETS)}-DE${String(Math.floor(rand() * 150) + 1).padStart(3, "0")}`;
    const pack = rand() < 0.1 ? 3 : 1;
    const nm = `${pick(PRE)}${pick(NOUN)}${pick(SUF)}`;
    const raw = `${pack > 1 ? `${pack}x ` : ""}Yu-Gi-Oh! ${code} ${nm} ${pick(RAR)}`;
    const norm = raw.toLowerCase();
    if (belegt.has(norm)) continue;
    belegt.add(norm);
    const aktiv = aktivNeu > 0 && rand() < AKTIV / ZIEL + 0.05;
    if (aktiv) aktivNeu--;
    const vk = r2(Math.max(0.99, pack > 1 ? between(6, 18) : between(0.99, 20)));
    const ek = rand() < 0.5 ? null : r2(Math.max(0.1, vk * between(0.3, 0.6)));
    const id = `gross${String(i).padStart(6, "0")}`;
    rows.push({ id, nameNormalized: norm, nameRaw: raw, setCode: code, packQty: pack, active: aktiv, stock: aktiv ? Math.floor(between(0, 12)) : 0, currentVk: aktiv ? vk : null, currentEk: aktiv ? ek : null, isCard: true });
    neu.push({ id, aktiv, vk, ek, pack, name: raw });
  }
  for (const c of chunks(rows)) await prisma.article.createMany({ data: c });
  console.log(`Artikel neu: ${rows.length}`);

  // Alle Artikel (alt + neu) fuer Verkaeufe
  const alle = await prisma.article.findMany({ select: { id: true, nameRaw: true, active: true, currentVk: true, currentEk: true, packQty: true } });

  // Verkaeufe (Sale) und Bestellungen ueber 365 Tage; Renner bekommen viele, Ladenhueter keine
  const gewicht: number[] = alle.map(() => (rand() < 0.12 ? 8 : rand() < 0.5 ? 2 : rand() < 0.75 ? 0 : 0.5));
  const summe = gewicht.reduce((s, g) => s + g, 0);
  const waehle = () => {
    let x = rand() * summe;
    for (let i = 0; i < alle.length; i++) {
      x -= gewicht[i];
      if (x <= 0) return alle[i];
    }
    return alle[0];
  };
  const bestellungen: { id: string; ref: string; placedAt: Date; shippedAt: Date; state: number; country: string | null; shippingPaid: number }[] = [];
  const positionen: { orderId: string; articleId: string; title: string; qty: number; unitPrice: number; ekAtSale: number | null }[] = [];
  const sales: { articleId: string; soldAt: Date; qty: number; unitPrice: number; orderRef: string; source: string }[] = [];
  for (let i = 0; i < BESTELLUNGEN; i++) {
    // Mehr Verkaeufe in den letzten Wochen (Wachstum), dazu Tagesschwankung
    const alter = Math.floor(Math.pow(rand(), 1.4) * 365);
    const placedAt = new Date(jetzt - alter * TAG - Math.floor(rand() * TAG));
    const ref = `D-${100000 + i}`;
    bestellungen.push({ id: `gb${String(i).padStart(6, "0")}`, ref, placedAt, shippedAt: new Date(placedAt.getTime() + TAG), state: 3, country: rand() < 0.06 ? "AT" : null, shippingPaid: 0 });
    const n = rand() < 0.55 ? 1 : rand() < 0.7 ? 2 : Math.floor(between(3, 7));
    for (let k = 0; k < n; k++) {
      const a = waehle();
      const preis = a.currentVk ?? r2(between(1, 15));
      const qty = rand() < 0.9 ? 1 : 2;
      positionen.push({ orderId: `gb${String(i).padStart(6, "0")}`, articleId: a.id, title: a.nameRaw, qty, unitPrice: preis, ekAtSale: a.currentEk });
      sales.push({ articleId: a.id, soldAt: placedAt, qty, unitPrice: preis, orderRef: ref, source: "billbee-api" });
    }
  }
  for (const c of chunks(bestellungen)) await prisma.shopOrder.createMany({ data: c });
  for (const c of chunks(positionen)) await prisma.shopOrderItem.createMany({ data: c });
  for (const c of chunks(sales)) await prisma.sale.createMany({ data: c });
  console.log(`Bestellungen: ${bestellungen.length}, Positionen: ${positionen.length}, Verkaeufe: ${sales.length}`);

  // Fenster-Snapshots fuer die neuen Artikel (Sortiment/Heute lesen SaleWindow) aus den Verkaeufen
  const je = new Map<string, { t: number; qty: number; rev: number }[]>();
  for (const s of sales) (je.get(s.articleId) ?? je.set(s.articleId, []).get(s.articleId)!).push({ t: s.soldAt.getTime(), qty: s.qty, rev: s.qty * s.unitPrice });
  const fenster: { days: number | null; name: string }[] = [{ days: 30, name: "30" }, { days: 90, name: "90" }, { days: 365, name: "365" }, { days: null, name: "all" }];
  const swRows = [];
  const bekannt = new Set((await prisma.saleWindow.findMany({ select: { articleId: true }, distinct: ["articleId"] })).map((x) => x.articleId));
  for (const a of alle) {
    if (bekannt.has(a.id)) continue;
    const ev = je.get(a.id) ?? [];
    for (const f of fenster) {
      const von = f.days === null ? new Date(Date.UTC(2020, 8, 1)) : new Date(jetzt - f.days * TAG);
      const sel = ev.filter((e) => f.days === null || e.t >= von.getTime());
      const qty = sel.reduce((s, e) => s + e.qty, 0);
      if (qty === 0) continue;
      const rev = r2(sel.reduce((s, e) => s + e.rev, 0));
      const ek = r2(qty * (a.currentEk ?? 0));
      swRows.push({ articleId: a.id, window: f.name, windowFrom: von, windowTo: new Date(jetzt), qty, revenue: rev, ek, margeBillbee: r2(rev - ek), dbI: r2(rev - ek), dbII: r2((rev - ek) * 0.8), avgPrice: r2(rev / qty) });
    }
  }
  for (const c of chunks(swRows)) await prisma.saleWindow.createMany({ data: c });
  console.log(`Fenster-Snapshots neu: ${swRows.length}`);

  // Marktwerte (aktuell + 60 Tage Verlauf mit einigen Spruengen)
  const aktive = alle.filter((a) => a.active);
  const mp = [];
  const hist = [];
  for (const a of aktive) {
    if (rand() > 0.75) continue;
    const trend = r2(Math.max(0.05, (((a.currentVk ?? 5) / Math.max(1, a.packQty) - 0.99) / 3) * between(0.5, 2.2)));
    mp.push({ articleId: a.id, source: "cardmarket-priceguide", priceFrom: r2(trend * 0.8), priceTrend: trend, priceAvg30: trend, priceAvg7: trend, available: Math.floor(between(3, 400)), fetchedAt: new Date(jetzt - Math.floor(between(0, 2)) * TAG), matchQuality: "eindeutig" });
    let p = trend * between(0.8, 1.2);
    for (let d = 60; d >= 0; d--) {
      if (rand() < 0.05) p *= between(0.6, 1.5);
      hist.push({ articleId: a.id, at: new Date(jetzt - d * TAG), priceTrend: r2(p), priceFrom: r2(p * 0.8), priceAvg30: r2(p), priceAvg7: r2(p) });
    }
  }
  for (const c of chunks(mp)) await prisma.marketPrice.createMany({ data: c });
  for (const c of chunks(hist, 800)) await prisma.marketPriceHistory.createMany({ data: c });
  console.log(`Marktwerte: ${mp.length}, Verlauf: ${hist.length}`);

  // Einkaeufe, Bestandsbewegungen, Protokoll
  const ekArt = aktive.filter((a) => a.currentEk);
  const pu = Array.from({ length: 1500 }, () => {
    const a = pick(ekArt);
    return { articleId: a.id, date: new Date(jetzt - Math.floor(between(0, 365)) * TAG), qty: Math.floor(between(1, 5)), unitEk: a.currentEk ?? 1, buyShipping: 0, source: "Cardmarket" };
  });
  for (const c of chunks(pu)) await prisma.purchase.createMany({ data: c });
  const sm = Array.from({ length: 8000 }, () => ({ articleId: pick(aktive).id, at: new Date(jetzt - Math.floor(between(0, 90)) * TAG), before: Math.floor(between(0, 8)), after: Math.floor(between(0, 8)) }));
  for (const c of chunks(sm, 800)) await prisma.stockMovement.createMany({ data: c });
  const laeufe = ["billbee-abruf", "marktwerte", "ebay-abgleich", "anzeigen", "backup", "morgenbericht"];
  const hl = Array.from({ length: 1500 }, (_, i) => ({ name: pick(laeufe), startedAt: new Date(jetzt - i * 28 * 60_000), dauerMs: Math.floor(between(200, 90_000)), ok: rand() > 0.03, ergebnis: "ok", fehler: null as string | null }));
  for (const c of chunks(hl)) await prisma.hintergrundlauf.createMany({ data: c });
  console.log(`Einkaeufe ${pu.length}, Bestandsbewegungen ${sm.length}, Protokollzeilen ${hl.length}`);
  console.log(`Fertig: ${await prisma.article.count()} Artikel, ${await prisma.article.count({ where: { active: true } })} aktiv.`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
