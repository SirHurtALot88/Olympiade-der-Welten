import type { PrismaClient } from "@prisma/client";

/**
 * Satz je Artikel in Billbee (ab 01.01.2027: Display-Karten 19 %, private Karten 0 % mit § 25a-Satz auf der Rechnung, Chris 31.12.2026).
 * Die Billbee-API kann den USt.-Index des Artikels nicht setzen, Chris stellt ihn von Hand um. LEC meldet, wo der Satz nicht mehr zum Topf passt:
 * verkauft wird zuerst Topf 19 (lots.ts teileZu), der Soll-Satz ist also 19, solange ein 19er Stück da ist, sonst 0 (nur § 25a).
 *
 * Der Stand in Billbee steht als JSON in AppSetting `steuer.billbeeSatz` (Artikel-ID → 19 | 0), von Chris per „Umgestellt“ bestätigt.
 * Ohne Eintrag gilt der Stand der Umstellung um 0:01: 19, wenn der Artikel am Stichtag ein 19er Los hatte, sonst 0.
 */
export type Satz = 19 | 0;

export interface LosKurz {
  topf: string;
  rest: number;
  herkunft: string;
}

const KEY = "steuer.billbeeSatz";

/** Satz, den Billbee seit der Umstellung hat, aus den Stichtag-Losen des Artikels. */
export function satzBeiUmstellung(lose: readonly LosKurz[]): Satz {
  return lose.some((l) => l.herkunft === "stichtag" && l.topf === "19") ? 19 : 0;
}

/** Satz, den der Artikel jetzt braucht; null = kein Bestand, nichts zu melden. */
export function sollSatz(lose: readonly LosKurz[]): Satz | null {
  const da = lose.filter((l) => l.rest > 0);
  if (da.length === 0) return null;
  return da.some((l) => l.topf !== "25a") ? 19 : 0;
}

export interface SatzAbweichung {
  articleId: string;
  name: string;
  setCode: string | null;
  inBillbee: Satz;
  soll: Satz;
  stueck19: number;
  stueck25a: number;
}

export async function loadBillbeeSatzMap(prisma: PrismaClient): Promise<Record<string, Satz>> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    return JSON.parse(row.value) as Record<string, Satz>;
  } catch {
    return {};
  }
}

/** Artikel mit Bestand, deren Satz in Billbee nicht zum aktuellen Topf passt. */
export async function loadSatzAbweichungen(prisma: PrismaClient): Promise<SatzAbweichung[]> {
  const [lots, map] = await Promise.all([
    prisma.stockLot.findMany({ select: { articleId: true, topf: true, rest: true, herkunft: true, article: { select: { nameRaw: true, setCode: true, active: true } } } }),
    loadBillbeeSatzMap(prisma),
  ]);
  const byArt = new Map<string, typeof lots>();
  for (const l of lots) byArt.set(l.articleId, [...(byArt.get(l.articleId) ?? []), l]);
  const out: SatzAbweichung[] = [];
  for (const [articleId, ls] of byArt) {
    if (!ls[0].article.active) continue;
    const soll = sollSatz(ls);
    if (soll === null) continue;
    const inBillbee = map[articleId] ?? satzBeiUmstellung(ls);
    if (inBillbee === soll) continue;
    const sum = (t: boolean) => ls.filter((l) => (l.topf === "25a") === t).reduce((s, l) => s + Math.max(0, l.rest), 0);
    out.push({ articleId, name: ls[0].article.nameRaw, setCode: ls[0].article.setCode, inBillbee, soll, stueck19: sum(false), stueck25a: sum(true) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Chris hat die Artikel in Billbee umgestellt: der Stand dort ist jetzt der Soll-Satz. */
export async function bestaetigeSatz(prisma: PrismaClient, articleIds: readonly string[]): Promise<number> {
  const abw = await loadSatzAbweichungen(prisma);
  const map = await loadBillbeeSatzMap(prisma);
  let n = 0;
  for (const a of abw) {
    if (!articleIds.includes(a.articleId)) continue;
    map[a.articleId] = a.soll;
    n++;
  }
  const value = JSON.stringify(map);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return n;
}
