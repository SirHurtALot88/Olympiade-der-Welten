import type { PrismaClient } from "@prisma/client";
import { normalizeArticleName } from "../parsing/name";

/**
 * Topf aus „Karten einstellen“ (Chris 27./28.12.2026): Karten aus der Sammlung laufen auf 19 %, auch wenn Billbee das neue Angebot erst
 * später kennt (manueller Import aus eBay oder erst mit der ersten Bestellung, auch nach dem 01.01.2027) und auch wenn der Artikel in LEC
 * zufällig auf einem alten Eintrag mit gleichem Namen landet (dessen Verkäufe ergäben sonst § 25a).
 *
 * Zugeordnet wird ein LEC-Artikel einem eingestellten Entwurf über die eBay-Nummer oder den gleichen Namen wie der Angebotstitel.
 * Steuersatz „19“ → Topf 19 (wie die Vormerkung „mit USt gekauft“), „keine“ → § 25a (wie „privat gekauft“, z. B. Dreireich-Riss).
 * Nur lesen; die Vormerkungen von Hand bleiben getrennt gespeichert.
 */
export async function loadEntwurfTopf(prisma: PrismaClient): Promise<{ topf19: Set<string>; topf25a: Set<string> }> {
  const entw = await prisma.einstellEntwurf.findMany({ where: { status: "gesendet", ebayItemId: { not: null } }, select: { ebayItemId: true, titel: true, steuersatz: true } });
  const topf19 = new Set<string>();
  const topf25a = new Set<string>();
  if (entw.length === 0) return { topf19, topf25a };
  const items = entw.map((e) => e.ebayItemId as string);
  const namen = entw.map((e) => normalizeArticleName(e.titel).normalized);
  const arts = await prisma.article.findMany({ where: { OR: [{ ebayItemId: { in: items } }, { nameNormalized: { in: namen } }] }, select: { id: true, ebayItemId: true, nameNormalized: true } });
  for (const e of entw) {
    const name = normalizeArticleName(e.titel).normalized;
    const ziel = e.steuersatz === "keine" ? topf25a : topf19;
    for (const a of arts) if (a.ebayItemId === e.ebayItemId || a.nameNormalized === name) ziel.add(a.id);
  }
  return { topf19, topf25a };
}

/** Vormerkungen von Hand plus Topf aus „Karten einstellen“. Von Hand gesetzt hat Vorrang. */
export function mitEntwurfTopf(privat: Set<string>, ust: Set<string>, e: { topf19: Set<string>; topf25a: Set<string> }): { privat: Set<string>; ust: Set<string> } {
  const p = new Set(privat);
  const u = new Set(ust);
  for (const id of e.topf19) if (!p.has(id)) u.add(id);
  for (const id of e.topf25a) if (!u.has(id) && !ust.has(id)) p.add(id);
  return { privat: p, ust: u };
}
