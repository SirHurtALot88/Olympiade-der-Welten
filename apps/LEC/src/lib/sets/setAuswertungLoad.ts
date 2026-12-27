import type { PrismaClient } from "@prisma/client";
import { ladeQuoteBasis } from "@/lib/dashboard/verkaufsquoteLoad";
import { ordneZu } from "@/lib/dashboard/verkaufsquote";
import { ladeDisplayPreise } from "./displayPreise";
import { berechneSets, KOSTEN_STANDARD, type Kosten, type SetEingabeArtikel, type SetEinstellung, type SetZeile } from "./setAuswertung";

const KEY = "setAuswertung:";
export const kuerzel = (code: string | null) => (code ?? "").split("-")[0];

export async function ladeEinstellungen(prisma: PrismaClient): Promise<Record<string, SetEinstellung>> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: KEY } } });
  const out: Record<string, SetEinstellung> = {};
  for (const r of rows) {
    try { out[r.key.slice(KEY.length)] = JSON.parse(r.value) as SetEinstellung; } catch { /* kaputter Eintrag zählt nicht */ }
  }
  return out;
}
export async function speichereEinstellung(prisma: PrismaClient, set: string, e: SetEinstellung) {
  const value = JSON.stringify(e);
  await prisma.appSetting.upsert({ where: { key: KEY + set }, create: { key: KEY + set, value }, update: { value } });
}

export async function loadSetAuswertung(prisma: PrismaClient, now: Date = new Date()): Promise<{ zeilen: SetZeile[]; kosten: Kosten }> {
  const [basis, einstellungen, cs, codes, sales, eks, cmp] = await Promise.all([
    ladeQuoteBasis(prisma),
    ladeEinstellungen(prisma),
    prisma.costSettings.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } }),
    prisma.article.findMany({ where: { isCard: true, setCode: { not: null } }, select: { id: true, setCode: true } }),
    prisma.sale.findMany({ select: { articleId: true, soldAt: true, qty: true, unitPrice: true } }),
    prisma.article.findMany({ where: { isCard: true, setCode: { not: null } }, select: { id: true, currentEk: true } }),
    ladeDisplayPreise(prisma, now.getTime()),
  ]);
  const ekVon = new Map(eks.map((e) => [e.id, e.currentEk]));
  const kosten: Kosten = cs
    ? { provision: cs.ebayCommissionRate * (1 + cs.ebayCommissionVat), fix: cs.ebayCommissionFixed * (1 + cs.ebayCommissionVat), anzeigen: cs.adFeeRateSingle, porto: cs.shippingDomesticLow, ust: 0.19 }
    : KOSTEN_STANDARD;
  const setVon = new Map(codes.map((c) => [c.id, kuerzel(c.setCode)]));
  const startVon = new Map(ordneZu(basis.eingabe, basis.kurve).verlaeufe.map((v) => [v.id, v.startMs]));
  const arts: SetEingabeArtikel[] = [];
  for (const a of basis.articles) {
    const set = setVon.get(a.id);
    if (!set) continue;
    arts.push({ id: a.id, set, name: a.nameRaw, stock: a.stock, ek: ekVon.get(a.id) ?? null, preis: a.ebayPrice ?? a.currentVk ?? null, eingestellt: a.ebayPrice !== null && a.ebayPrice !== undefined, startMs: startVon.get(a.id) ?? null });
  }
  const verk = sales.filter((s) => setVon.has(s.articleId)).map((s) => ({ articleId: s.articleId, soldAt: s.soldAt.getTime(), qty: s.qty, unitPrice: s.unitPrice }));
  return { zeilen: berechneSets(arts, verk, einstellungen, now.getTime(), kosten, 5, cmp?.trend ?? {}), kosten };
}
