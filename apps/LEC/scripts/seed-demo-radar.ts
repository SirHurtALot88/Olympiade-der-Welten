/**
 * Ergaenzt die Demo-DB (seed-demo.ts) um Einzelverkaeufe, Bestandsbewegungen und "Gefragt"-Karten, damit Einkauf-Radar,
 * Renner und "Gefragt und fehlt" realistisch gefuellt sind (Ladezeit-Messung). Nur Demodaten, nie gegen echte DB.
 *   LEC_SQLITE_PATH=/tmp/x.db npx tsx scripts/seed-demo-radar.ts
 */
import { prisma } from "../src/lib/db/client";

let t = 4242;
const rnd = () => ((t = (t * 1664525 + 1013904223) >>> 0) / 4294967296);
const TAG = 86400000;

(async () => {
  const jetzt = Date.now();
  const arts = await prisma.article.findMany({ where: { active: true, isCard: true }, include: { saleWindows: true } });
  const sales: { articleId: string; soldAt: Date; qty: number; unitPrice: number; source: string }[] = [];
  const moves: { articleId: string; at: Date; before: number; after: number }[] = [];
  for (const a of arts) {
    const w = (k: string) => a.saleWindows.filter((s) => s.window === k).sort((x, y) => +y.snapshotDate - +x.snapshotDate)[0]?.qty ?? 0;
    const q365 = w("365"), q90 = w("90"), q30 = w("30");
    const verteile = (n: number, von: number, bis: number) => {
      for (let i = 0; i < n; i++) sales.push({ articleId: a.id, soldAt: new Date(jetzt - (von + rnd() * (bis - von)) * TAG), qty: 1, unitPrice: a.currentVk ?? 5, source: "demo" });
    };
    verteile(q30, 0, 30);
    verteile(Math.max(0, q90 - q30), 30, 90);
    verteile(Math.max(0, q365 - q90), 90, 365);
    if (a.stock <= 1 && q30 > 0) {
      moves.push({ articleId: a.id, at: new Date(jetzt - 20 * TAG), before: 6, after: 6 });
      moves.push({ articleId: a.id, at: new Date(jetzt - 3 * TAG), before: 3, after: a.stock });
    }
  }
  for (let i = 0; i < sales.length; i += 5000) await prisma.sale.createMany({ data: sales.slice(i, i + 5000) });
  for (let i = 0; i < moves.length; i += 5000) await prisma.stockMovement.createMany({ data: moves.slice(i, i + 5000) });
  const codes = arts.map((a) => (a.setCode ?? "").replace("-DE", "-EN")).filter(Boolean);
  const karten = Array.from({ length: 4000 }, (_, i) => {
    const code = i % 3 === 0 && codes[i % codes.length] ? codes[i % codes.length] : `ZZZ${i % 40}-EN${String(i).padStart(3, "0")}`;
    return { ygoId: 100000 + i, nameEn: `Demo Card ${i}`, nameDe: `Demokarte ${i}`, views: 100000 - i * 20, viewsWeek: 500 - (i % 400), codes: JSON.stringify([code]), drucke: JSON.stringify([{ setCode: code, rarity: "Super Rare", trend: 1 + (i % 90) / 10 }]), updatedAt: new Date() };
  });
  for (let i = 0; i < karten.length; i += 500) await prisma.gefragtKarte.createMany({ data: karten.slice(i, i + 500) });
  console.log({ artikel: arts.length, verkaeufe: sales.length, bewegungen: moves.length, gefragt: karten.length });
})();
