import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { berechneDisplayErgebnis, type DisplayArtikel, type DisplayErgebnis, type DisplayKauf, type Zuordnung } from "./displayErgebnis";
import { KOSTEN_STANDARD, type Kosten } from "./setAuswertung";
import { kuerzel } from "./setAuswertungLoad";

const KAUF = "displayKauf:";
const ZUORD = "displayZuordnung:";

export async function ladeKaeufe(prisma: PrismaClient): Promise<DisplayKauf[]> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: KAUF } } });
  const out: DisplayKauf[] = [];
  for (const r of rows) {
    try { out.push({ ...(JSON.parse(r.value) as DisplayKauf), id: r.key.slice(KAUF.length) }); } catch { /* kaputter Eintrag zählt nicht */ }
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}
export async function speichereKauf(prisma: PrismaClient, k: Omit<DisplayKauf, "id"> & { id?: string }): Promise<string> {
  const id = k.id ?? randomUUID();
  const { id: _weg, ...rest } = k;
  void _weg;
  const value = JSON.stringify(rest);
  await prisma.appSetting.upsert({ where: { key: KAUF + id }, create: { key: KAUF + id, value }, update: { value } });
  return id;
}
export async function ladeZuordnung(prisma: PrismaClient): Promise<Record<string, Zuordnung>> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: ZUORD } } });
  const out: Record<string, Zuordnung> = {};
  for (const r of rows) if (r.value === "display" || r.value === "privat") out[r.key.slice(ZUORD.length)] = r.value;
  return out;
}
/** `null` nimmt die Handzuordnung zurück (Eintrag leer; es wird nichts gelöscht, der Wert „-“ zählt als keine). */
export async function speichereZuordnung(prisma: PrismaClient, articleId: string, z: Zuordnung | null) {
  const value = z ?? "-";
  await prisma.appSetting.upsert({ where: { key: ZUORD + articleId }, create: { key: ZUORD + articleId, value }, update: { value } });
}

export async function loadDisplayErgebnis(prisma: PrismaClient): Promise<{ ergebnis: DisplayErgebnis; kaeufe: DisplayKauf[] }> {
  const [kaeufe, zuordnung, cs, arts, sales, entwuerfe] = await Promise.all([
    ladeKaeufe(prisma),
    ladeZuordnung(prisma),
    prisma.costSettings.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } }),
    prisma.article.findMany({ where: { isCard: true, setCode: { not: null } }, select: { id: true, setCode: true, ebayItemId: true, nameRaw: true, createdAt: true, currentEk: true, stock: true, ebayPrice: true, currentVk: true } }),
    prisma.sale.findMany({ select: { articleId: true, soldAt: true, qty: true, unitPrice: true } }),
    prisma.einstellEntwurf.findMany({ where: { status: { not: "verworfen" }, hinweise: { contains: "privater Sammlung" } }, select: { code: true, ebayItemId: true, verknuepfArtikelId: true } }),
  ]);
  const privItem = new Set(entwuerfe.map((e) => e.ebayItemId).filter((x): x is string => !!x));
  const privArt = new Set(entwuerfe.map((e) => e.verknuepfArtikelId).filter((x): x is string => !!x));
  const privCode = new Set(entwuerfe.map((e) => e.code.toUpperCase()));
  const kosten: Kosten = cs
    ? { provision: cs.ebayCommissionRate * (1 + cs.ebayCommissionVat), fix: cs.ebayCommissionFixed * (1 + cs.ebayCommissionVat), anzeigen: cs.adFeeRateSingle, porto: cs.shippingDomesticLow, ust: 0.19 }
    : KOSTEN_STANDARD;
  const artikel: DisplayArtikel[] = arts.map((a) => ({ id: a.id, set: kuerzel(a.setCode), name: a.nameRaw, angelegtMs: a.createdAt.getTime(), ek: a.currentEk, privatVermerk: privArt.has(a.id) || (a.ebayItemId && privItem.has(a.ebayItemId)) ? ("fest" as const) : a.setCode && privCode.has(a.setCode.toUpperCase()) ? ("code" as const) : undefined, stock: a.stock, preis: a.ebayPrice ?? a.currentVk ?? null }));
  const verk = sales.map((s) => ({ articleId: s.articleId, soldAt: s.soldAt.getTime(), qty: s.qty, unitPrice: s.unitPrice }));
  return { ergebnis: berechneDisplayErgebnis(kaeufe, artikel, verk, zuordnung, kosten), kaeufe };
}
