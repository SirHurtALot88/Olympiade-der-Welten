import type { PrismaClient } from "@prisma/client";

/** Set-Kürzel -> Produktname des Displays bei Cardmarket (Kategorie „Yugioh Display“, deutsche/EU-Ausgabe). */
export const DISPLAY_PRODUKT: Record<string, string> = {
  ALIN: "Alliance Insight Booster Box",
  BLMM: "Battles of Legend: Monster Mayhem Booster Box",
  JUSH: "Justice Hunters Booster Box",
  DOOD: "Doom of Dimensions Booster Box",
  PHRE: "Phantom Revenge Booster Box",
  BPRO: "Burst Protocol Booster Box",
  MZMU: "Maze of Muertos Booster Box",
  BLZD: "Blazing Dominion Booster Box",
  RA05: "Rarity Collection 5 Booster Box",
  BLGG: "Battles of Legend: Glorious Gallery Booster Box",
  CORI: "Chaos Origins Booster Box",
  BETB: "Beyond the Brave Booster Box",
  MAMS: "Magnificent Maestros Booster Box",
  GLVI: "Glorious Victors Booster Box",
  IMPH: "Immortal Phoenix Booster Box",
};
const PRODUKTE_URL = "https://downloads.s3.cardmarket.com/productCatalog/productList/products_nonsingles_3.json";
const PREISE_URL = "https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json";
const KEY = "setDisplayPreise";
const MAX_ALTER_MS = 24 * 3_600_000;

export interface DisplayPreise {
  at: number;
  /** Kürzel -> Preis-Trend je Display (EUR) */
  trend: Record<string, number>;
}

export function wahleDisplayPreise(
  produkte: { idProduct: number; name: string; categoryName: string }[],
  preise: { idProduct: number; trend: number | null }[],
): Record<string, number> {
  const idVon = new Map(produkte.filter((p) => p.categoryName === "Yugioh Display").map((p) => [p.name, p.idProduct]));
  const trendVon = new Map(preise.map((p) => [p.idProduct, p.trend]));
  const out: Record<string, number> = {};
  for (const [set, name] of Object.entries(DISPLAY_PRODUKT)) {
    const id = idVon.get(name);
    const t = id !== undefined ? trendVon.get(id) : null;
    if (typeof t === "number" && t > 0) out[set] = t;
  }
  return out;
}

let laeuft = false;
async function aktualisieren(prisma: PrismaClient) {
  if (laeuft) return;
  laeuft = true;
  try {
    const [p, g] = await Promise.all([fetch(PRODUKTE_URL), fetch(PREISE_URL)]);
    if (!p.ok || !g.ok) return;
    const produkte = ((await p.json()) as { products: { idProduct: number; name: string; categoryName: string }[] }).products;
    const preise = ((await g.json()) as { priceGuides: { idProduct: number; trend: number | null }[] }).priceGuides;
    const wert: DisplayPreise = { at: Date.now(), trend: wahleDisplayPreise(produkte, preise) };
    const value = JSON.stringify(wert);
    await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  } catch {
    /* ohne Cardmarket bleibt der alte Stand */
  } finally {
    laeuft = false;
  }
}

/** Letzter gespeicherter Stand; ist er älter als 24 Stunden, startet im Hintergrund eine Aktualisierung (die große Preisliste blockiert die Seite nicht). */
export async function ladeDisplayPreise(prisma: PrismaClient, now = Date.now()): Promise<DisplayPreise | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  let d: DisplayPreise | null = null;
  try { d = row ? (JSON.parse(row.value) as DisplayPreise) : null; } catch { d = null; }
  if (!d || now - d.at > MAX_ALTER_MS) void aktualisieren(prisma);
  return d;
}
