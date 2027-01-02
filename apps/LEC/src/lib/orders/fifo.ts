import type { PrismaClient } from "@prisma/client";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

/**
 * Echter Einkaufspreis je Verkauf nach FIFO (Chris, 20.12.2026): Chris stellt beim Einkauf erst den neuen EK in Billbee ein und erhöht dann die Menge.
 * Der Bestandsabgleich bucht den Zuwachs als Einkauf zum NEUEN EK (`Purchase`). Jeder Verkauf verbraucht die ältesten Stücke zuerst; mehrere Stücke
 * aus verschiedenen Zugängen in einer Position ergeben den Durchschnitt. So zeigt die Bestellung den EK, mit dem das Stück wirklich eingekauft wurde,
 * nicht den letzten Wert des Artikels.
 *
 * Rein rechnend, ohne Datenbank. Bestand vor dem ersten erfassten Einkauf zählt als Anfangslos zum EK, der davor galt.
 */
export interface FifoZugang {
  date: Date;
  qty: number;
  unitEk: number;
  /** Schätz-EK aus „Gerade nachbestellt“, noch nicht von Billbee bestätigt. */
  geschaetzt?: boolean;
}
export interface FifoVerkauf {
  key: string;
  soldAt: Date;
  qty: number;
}
export interface FifoErgebnis {
  /** Durchschnitts-EK je Stück des Verkaufs (gewichtet über die verbrauchten Lose). */
  ek: number;
  /** Stücke, die aus Losen kamen (der Rest fiel auf den letzten bekannten EK zurück). */
  ausLosen: number;
  /** Mindestens ein verbrauchtes Stück stammt aus einem Zugang mit Schätz-EK. */
  geschaetzt?: boolean;
}

export function fifoEkJeVerkauf(input: { anfang: { qty: number; ek: number } | null; zugaenge: readonly FifoZugang[]; verkaeufe: readonly FifoVerkauf[] }): Map<string, FifoErgebnis> {
  type Event = { t: number; art: "zu" | "ver"; zu?: FifoZugang; ver?: FifoVerkauf };
  const events: Event[] = [
    ...input.zugaenge.filter((z) => z.qty > 0 && z.unitEk > 0).map((z): Event => ({ t: z.date.getTime(), art: "zu", zu: z })),
    ...input.verkaeufe.filter((v) => v.qty > 0).map((v): Event => ({ t: v.soldAt.getTime(), art: "ver", ver: v })),
  ];
  // Gleicher Zeitpunkt: erst der Zugang (ein Zugang wird erst nach dem Verkauf erkannt, der Verkauf darf ihn nicht verfehlen).
  events.sort((a, b) => a.t - b.t || (a.art === b.art ? 0 : a.art === "zu" ? -1 : 1));
  const lose: { rest: number; ek: number; geschaetzt?: boolean }[] = [];
  if (input.anfang && input.anfang.qty > 0 && input.anfang.ek > 0) lose.push({ rest: input.anfang.qty, ek: input.anfang.ek });
  let letzterEk = input.anfang?.ek ?? input.zugaenge.find((z) => z.unitEk > 0)?.unitEk ?? 0;
  const roh = new Map<string, { summe: number; qty: number; ausLosen: number; geschaetzt: boolean }>();
  for (const e of events) {
    if (e.zu) {
      lose.push({ rest: e.zu.qty, ek: e.zu.unitEk, geschaetzt: e.zu.geschaetzt });
      continue;
    }
    const v = e.ver as FifoVerkauf;
    let offen = v.qty;
    let summe = 0;
    let ausLosen = 0;
    let geschaetzt = false;
    while (offen > 0 && lose.length > 0) {
      const l = lose[0];
      const nimm = Math.min(offen, l.rest);
      summe += nimm * l.ek;
      ausLosen += nimm;
      if (l.geschaetzt) geschaetzt = true;
      l.rest -= nimm;
      offen -= nimm;
      letzterEk = l.ek;
      if (l.rest <= 1e-9) lose.shift();
    }
    if (offen > 0) summe += offen * letzterEk;
    const alt = roh.get(v.key) ?? { summe: 0, qty: 0, ausLosen: 0, geschaetzt: false };
    roh.set(v.key, { summe: alt.summe + summe, qty: alt.qty + v.qty, ausLosen: alt.ausLosen + ausLosen, geschaetzt: alt.geschaetzt || geschaetzt });
  }
  const out = new Map<string, FifoErgebnis>();
  for (const [k, r] of roh) if (r.qty > 0 && r.summe > 0) out.set(k, { ek: Math.round((r.summe / r.qty) * 10000) / 10000, ausLosen: r.ausLosen, ...(r.geschaetzt ? { geschaetzt: true } : {}) });
  return out;
}

export const fifoKey = (ref: string, articleId: string): string => `${ref}\u0001${articleId}`;

/**
 * FIFO-EK je Bestellposition (Schlüssel `fifoKey(ref, articleId)`), für alle Artikel mit erfassten Einkäufen. Artikel ohne Einkauf bleiben draußen:
 * dort gilt weiter der festgeschriebene EK. Anfangslos = Bestand vor dem ersten Einkauf (heutiger Bestand + alle Verkäufe − alle Einkäufe), zum EK,
 * der vor der ersten EK-Änderung galt (sonst zum ersten Einkauf-EK).
 */
export async function loadFifoEk(prisma: PrismaClient): Promise<Map<string, FifoErgebnis>> {
  const purchases = await prisma.purchase.findMany({ where: NUR_BESTAETIGT, orderBy: { date: "asc" }, select: { articleId: true, date: true, qty: true, unitEk: true, source: true } });
  const byArticle = new Map<string, FifoZugang[]>();
  for (const p of purchases) {
    const l = byArticle.get(p.articleId) ?? [];
    l.push({ date: p.date, qty: p.qty, unitEk: p.unitEk, geschaetzt: p.source === "Schätzung" });
    byArticle.set(p.articleId, l);
  }
  const ids = [...byArticle.keys()];
  const out = new Map<string, FifoErgebnis>();
  if (ids.length === 0) return out;
  for (let i = 0; i < ids.length; i += 400) {
    const chunk = ids.slice(i, i + 400);
    const [sales, articles, changes] = await Promise.all([
      prisma.sale.findMany({ where: { articleId: { in: chunk } }, orderBy: { soldAt: "asc" }, select: { articleId: true, soldAt: true, qty: true, orderRef: true } }),
      prisma.article.findMany({ where: { id: { in: chunk } }, select: { id: true, stock: true } }),
      prisma.ekChange.findMany({ where: { articleId: { in: chunk } }, orderBy: { at: "asc" }, select: { articleId: true, before: true } }),
    ]);
    const stock = new Map(articles.map((a) => [a.id, a.stock]));
    const firstBefore = new Map<string, number>();
    for (const c of changes) if (!firstBefore.has(c.articleId) && c.before > 0) firstBefore.set(c.articleId, c.before);
    const salesBy = new Map<string, typeof sales>();
    for (const s of sales) {
      const l = salesBy.get(s.articleId) ?? [];
      l.push(s);
      salesBy.set(s.articleId, l);
    }
    for (const id of chunk) {
      const zug = byArticle.get(id) ?? [];
      const verk = salesBy.get(id) ?? [];
      const verkauft = verk.reduce((s, v) => s + v.qty, 0);
      const gekauft = zug.reduce((s, z) => s + z.qty, 0);
      const anfangQty = Math.max(0, Math.round((stock.get(id) ?? 0) + verkauft - gekauft));
      const anfangEk = firstBefore.get(id) ?? zug[0]?.unitEk ?? 0;
      const res = fifoEkJeVerkauf({
        anfang: anfangQty > 0 && anfangEk > 0 ? { qty: anfangQty, ek: anfangEk } : null,
        zugaenge: zug,
        verkaeufe: verk.filter((v) => v.orderRef).map((v) => ({ key: fifoKey(v.orderRef as string, id), soldAt: v.soldAt, qty: v.qty })),
      });
      for (const [k, v] of res) out.set(k, v);
    }
  }
  return out;
}
