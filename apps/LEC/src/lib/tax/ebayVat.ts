import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "../ebay/oauth";
import { buildReviseVatRequest, checkAck } from "../ebay/vatTest";
import { TRADING_URL, tradingHeaders } from "../ebay/trading";
import { loadStichtagStand } from "./lotsDb";

/**
 * Steuer am eBay-Angebot ab 01.01.2027 (Konzept, Abschnitt 4, Punkt 5): 19 %, solange der Artikel Ware im Topf 19 hat, sonst 0 % (Feld leer
 * gilt bei § 25a; S2 hat am 08.12.2026 gezeigt, dass ReviseItem 19 und 0 setzt). Nur geänderte Angebote werden geschrieben, höchstens
 * `max` je Lauf; der zuletzt gesetzte Wert je Angebot steht in `steuer.ebayvat.stand`. Nie Bestand oder Preis.
 */

const STAND_KEY = "steuer.ebayvat.stand";
const AUTO_KEY = "steuer.ebayvat.auto";
const FEHLER_KEY = "steuer.ebayvat.fehler";

type FetchFn = typeof fetch;

async function readJson<T>(prisma: PrismaClient, key: string, fallback: T): Promise<T> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}
async function writeJson(prisma: PrismaClient, key: string, v: unknown): Promise<void> {
  const value = JSON.stringify(v);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function ebayVatAuto(prisma: PrismaClient): Promise<boolean> {
  return (await prisma.appSetting.findUnique({ where: { key: AUTO_KEY } }))?.value !== "aus";
}
export async function setEbayVatAuto(prisma: PrismaClient, on: boolean): Promise<void> {
  await prisma.appSetting.upsert({ where: { key: AUTO_KEY }, create: { key: AUTO_KEY, value: on ? "an" : "aus" }, update: { value: on ? "an" : "aus" } });
}

/** Soll-Steuer je eBay-Angebot aus den Losen: Topf-19-Rest > 0 → 19, sonst 0. Nur gelistete Artikel mit eBay-Nummer. */
export async function sollEbayVat(prisma: PrismaClient): Promise<Map<string, number>> {
  const arts = await prisma.article.findMany({ where: { ebayItemId: { not: null }, ebayEndedAt: null }, select: { ebayItemId: true, stockLots: { where: { topf: "19", rest: { gt: 0 } }, select: { id: true }, take: 1 } } });
  const soll = new Map(arts.map((a) => [a.ebayItemId as string, a.stockLots.length > 0 ? 19 : 0]));
  // Über „Karten einstellen“ eingestellte Angebote: der vorgemerkte Topf des Entwurfs hat Vorrang (Chris 27.12.: Karten aus der Sammlung 19 %).
  // 19 % aus dem Entwurf gilt auch dann, wenn das Angebot an einem Artikel ohne Topf-19-Rest hängt (z. B. alter Eintrag mit § 25a-Losen);
  // „keine“ (§ 25a, z. B. Dreireich-Riss) gilt, solange der Artikel keinen Topf-19-Rest hat.
  const entw = await prisma.einstellEntwurf.findMany({ where: { status: "gesendet", ebayItemId: { not: null } }, select: { ebayItemId: true, steuersatz: true } });
  for (const e of entw) {
    const item = e.ebayItemId as string;
    if (e.steuersatz !== "keine") soll.set(item, 19);
    else if (!soll.has(item)) soll.set(item, 0);
  }
  return soll;
}

export interface EbayVatRun {
  skipped?: string;
  geschrieben: number;
  fehler: number;
  offen: number;
}

export async function syncEbayVat(prisma: PrismaClient, fetchFn: FetchFn = fetch, now: Date = new Date(), max = 100): Promise<EbayVatRun> {
  const empty = { geschrieben: 0, fehler: 0, offen: 0 };
  if (!(await loadStichtagStand(prisma))) return { ...empty, skipped: "Stichtag noch nicht festgeschrieben" };
  if (!(await ebayVatAuto(prisma))) return { ...empty, skipped: "Notschalter: LEC setzt die Steuer am eBay-Angebot nicht" };
  const soll = await sollEbayVat(prisma);
  const stand = await readJson<Record<string, number>>(prisma, STAND_KEY, {});
  // Ohne Eintrag gilt 0: bis 31.12.2026 (Kleinunternehmer) trägt kein Angebot eine Steuer.
  const todo = [...soll].filter(([item, p]) => (stand[item] ?? 0) !== p);
  if (todo.length === 0) return empty;
  let token: string;
  try {
    token = await getAccessToken(prisma, fetchFn, now);
  } catch (e) {
    return { ...empty, offen: todo.length, skipped: `eBay nicht verbunden: ${e instanceof Error ? e.message : String(e)}` };
  }
  const fehlerListe = await readJson<{ itemId: string; at: string; text: string }[]>(prisma, FEHLER_KEY, []);
  let geschrieben = 0;
  let fehler = 0;
  for (const [item, p] of todo.slice(0, max)) {
    try {
      const res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, "ReviseItem"), body: buildReviseVatRequest(item, p) });
      checkAck(await res.text());
      stand[item] = p;
      geschrieben++;
    } catch (e) {
      fehler++;
      fehlerListe.unshift({ itemId: item, at: now.toISOString(), text: (e instanceof Error ? e.message : String(e)).slice(0, 200) });
    }
  }
  await writeJson(prisma, STAND_KEY, stand);
  if (fehler > 0) await writeJson(prisma, FEHLER_KEY, fehlerListe.slice(0, 20));
  return { geschrieben, fehler, offen: Math.max(0, todo.length - geschrieben - fehler) };
}

/** Für die Steuerseite: wie viele Angebote stehen auf 19 %, wie viele müssen noch geschrieben werden, letzte Fehler. */
export async function loadEbayVatStand(prisma: PrismaClient): Promise<{ auf19: number; offen: number; fehler: { itemId: string; at: string; text: string }[]; auto: boolean }> {
  const [soll, stand, fehler, auto] = await Promise.all([sollEbayVat(prisma), readJson<Record<string, number>>(prisma, STAND_KEY, {}), readJson<{ itemId: string; at: string; text: string }[]>(prisma, FEHLER_KEY, []), ebayVatAuto(prisma)]);
  return { auf19: Object.values(stand).filter((p) => p === 19).length, offen: [...soll].filter(([i, p]) => (stand[i] ?? 0) !== p).length, fehler: fehler.slice(0, 5), auto };
}
