import type { PrismaClient } from "@prisma/client";
import { holeNichtVerkaufsgebuehrenGanz, holeTransaktionen, mitSignaturVarianten } from "../ebay/finances";
import { ladeOderErzeugeSchluessel } from "../ebay/signatur";
import { getAccessToken } from "../ebay/oauth";
import { berlinDayAndHour } from "../dailyRun";
import { autoMonate, rechneAutoMonat, type AutoDaten } from "./auto";

const KEY = "ebayVerkaeufeAuto";

export async function ladeAutoDaten(prisma: PrismaClient): Promise<AutoDaten> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    const v = JSON.parse(row.value) as AutoDaten;
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

const tagMinus = (tag: string, n: number) => new Date(Date.UTC(Number(tag.slice(0, 4)), Number(tag.slice(5, 7)) - 1, Number(tag.slice(8, 10)) - n)).toISOString().slice(0, 10);
const tagPlus1 = (tag: string) => tagMinus(tag, -1);

/**
 * Holt Umsatz und Kosten des laufenden Monats bis gestern (in den ersten 7 Tagen auch noch einmal den Vormonat) von eBay und legt sie als automatische Werte ab.
 * Schreibt nie in die Tabelle selbst; ein von Hand gesetzter Wert hat immer Vorrang (siehe `mitAutoWerten`).
 */
export async function autoLauf(prisma: PrismaClient, jetzt: Date = new Date()): Promise<{ monate: { monat: string; b: number; c: number; standBis: string }[] }> {
  const heute = berlinDayAndHour(jetzt).day;
  const plan = autoMonate(heute);
  if (plan.length === 0) return { monate: [] };
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  const daten = await ladeAutoDaten(prisma);
  const ergebnis: { monat: string; b: number; c: number; standBis: string }[] = [];
  for (const { monat, letzterTag } of plan) {
    const von = `${monat}-01`;
    // Buchungen bis heute einschließlich (Sammelgebühren und Nachbuchungen um den Monatswechsel), gezählt wird nur bis `letzterTag`.
    const bis = tagPlus1(heute);
    // Die Sammelgebühr „Sonstige Gebühren“ des Vormonats-Zeitraums steht kurz vor dem Monatsanfang; für den Tagessatz reicht die Buchung davor.
    const gebVon = tagMinus(von, 40);
    const [trans, geb] = await Promise.all([
      mitSignaturVarianten((v) => holeTransaktionen(token, von, bis, fetch, signer, v)),
      mitSignaturVarianten((v) => holeNichtVerkaufsgebuehrenGanz(token, gebVon, bis, fetch, signer, v)),
    ]);
    const a = rechneAutoMonat(monat, letzterTag, trans.wert, geb.wert, jetzt.toISOString());
    daten[monat] = a;
    ergebnis.push({ monat, b: a.b, c: a.c, standBis: a.standBis });
  }
  const value = JSON.stringify(daten);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return { monate: ergebnis };
}
