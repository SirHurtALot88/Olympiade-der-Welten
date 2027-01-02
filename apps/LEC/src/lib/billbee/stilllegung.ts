import type { PrismaClient } from "@prisma/client";
import { BillbeeClient } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { applyStockChange } from "../orders/persist";
import { artikelMitOffenerEbayBestellung } from "../orders/ebayOffen";
import { ladeAbgleichStand } from "../ebay/angeboteAbgleich";

/**
 * Stilllegung beendeter Angebote (Chris 02.01.2027: „Alle Artikel, die bei eBay nicht mehr drin sind, aber hier noch Bestand haben, auf 0“,
 * Ja zur täglichen Regel): Ist das eBay-Angebot eines Artikels seit mindestens einem Tag beendet, setzt LEC den Billbee-Bestand auf 0 und
 * danach den LEC-Bestand. Der alte Bestand steht im Protokoll (AppSetting `stilllegung-<Zeit>`), nichts wird gelöscht oder deaktiviert.
 *
 * Ausgenommen (nie anfassen): Artikel mit einem anderen laufenden Angebot (Billbee-Quellen), mit offener eBay-Bestellung, mit Bestandszugang
 * nach dem Ende (Nachkauf, wird neu eingestellt), mit offenem Einstell-Entwurf, der Testartikel. Bei auffällig vielen Treffern hält die Regel
 * an und meldet (`stilllegung-stopp-<Zeit>`). Der allererste Lauf schafft nur wenige Artikel (Probe). Notbremse: `LEC_STILLLEGUNG=aus`.
 */
export const STILLLEGUNG_MIN_TAGE = 1;
export const STILLLEGUNG_MAX_TREFFER = 450;
export const STILLLEGUNG_PROBE = 5;
export const STILLLEGUNG_PREFIX = "stilllegung-";

export interface StilllegungClient {
  get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T>;
  send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T | null>;
}

export interface StilllegungEintrag {
  id: string;
  billbeeId: string;
  name: string;
  before: number;
  ok: boolean;
  hinweis?: string;
}

export interface StilllegungErgebnis {
  aktiv: boolean;
  kandidaten: number;
  verarbeitet: number;
  uebersprungen: { id: string; name: string; grund: string }[];
  gestoppt: boolean;
  probe: boolean;
  eintraege: StilllegungEintrag[];
}

type Json = Record<string, unknown>;

/** Alle eBay-Angebotsnummern aus den Quellen eines Billbee-Artikels (Antwort von GET /products/{id}, mit oder ohne Data-Hülle). */
export function ebayNummernAusArtikel(antwort: unknown): string[] {
  const p = (antwort && typeof antwort === "object" && "Data" in (antwort as Json) ? (antwort as Json).Data : antwort) as Json | null;
  const sources = p && Array.isArray(p.Sources) ? (p.Sources as Json[]) : [];
  const ids: string[] = [];
  for (const s of sources) {
    const label = `${s?.Source ?? ""} ${s?.ApiAccountName ?? ""}`;
    const id = String(s?.SourceId ?? s?.ExternalId ?? "").trim();
    if (/ebay/i.test(label) && /^\d{9,14}$/.test(id)) ids.push(id);
  }
  return ids;
}

export async function stilllegeBeendete(
  prisma: PrismaClient,
  opts: { client?: StilllegungClient | null; now?: Date; dryRun?: boolean; env?: Record<string, string | undefined> } = {}
): Promise<StilllegungErgebnis> {
  const now = opts.now ?? new Date();
  const leer: StilllegungErgebnis = { aktiv: false, kandidaten: 0, verarbeitet: 0, uebersprungen: [], gestoppt: false, probe: false, eintraege: [] };
  if ((opts.env ?? process.env).LEC_STILLLEGUNG === "aus") return leer;
  let client = opts.client ?? null;
  if (!client) {
    const { config } = await loadBillbeeConfig(prisma);
    if (!config) return leer;
    client = new BillbeeClient(config);
  }

  const grenze = new Date(now.getTime() - STILLLEGUNG_MIN_TAGE * 86_400_000);
  const kand = await prisma.article.findMany({
    where: { active: true, stock: { gt: 0 }, ebayActive: false, ebayEndedAt: { not: null, lte: grenze }, billbeeId: { not: null }, NOT: { nameRaw: { startsWith: "LEC-Test" } } },
    select: { id: true, nameRaw: true, stock: true, currentEk: true, billbeeId: true, ebayEndedAt: true },
    orderBy: { nameRaw: "asc" },
  });
  const res: StilllegungErgebnis = { ...leer, aktiv: true, kandidaten: kand.length };
  if (kand.length === 0) return res;

  if (kand.length > STILLLEGUNG_MAX_TREFFER) {
    res.gestoppt = true;
    if (!opts.dryRun) await prisma.appSetting.create({ data: { key: `${STILLLEGUNG_PREFIX}stopp-${now.toISOString()}`, value: JSON.stringify({ kandidaten: kand.length, grenze: STILLLEGUNG_MAX_TREFFER }) } });
    return res;
  }

  // Ausnahmen: laufende Angebote, offene Bestellungen, offene Entwürfe.
  const laufend = new Set<string>();
  for (const a of await prisma.article.findMany({ where: { ebayActive: true, ebayItemId: { not: null } }, select: { ebayItemId: true } })) if (a.ebayItemId) laufend.add(a.ebayItemId);
  for (const o of (await ladeAbgleichStand(prisma)).ohneArtikel) laufend.add(o.itemId);
  const offeneBestellung = await artikelMitOffenerEbayBestellung(prisma, now);
  const entwurf = new Set(
    (await prisma.einstellEntwurf.findMany({ where: { NOT: { status: "gesendet" }, verknuepfArtikelId: { not: null } }, select: { verknuepfArtikelId: true } })).map((e) => e.verknuepfArtikelId as string)
  );

  const erste = (await prisma.appSetting.findFirst({ where: { key: { startsWith: STILLLEGUNG_PREFIX }, NOT: { key: { startsWith: `${STILLLEGUNG_PREFIX}stopp-` } } } })) === null;
  const limit = erste ? STILLLEGUNG_PROBE : Infinity;
  res.probe = erste;

  const todo: typeof kand = [];
  for (const a of kand) {
    const skip = (grund: string) => res.uebersprungen.push({ id: a.id, name: a.nameRaw, grund });
    if (offeneBestellung.has(a.id)) {
      skip("offene eBay-Bestellung");
      continue;
    }
    if (entwurf.has(a.id)) {
      skip("Einstell-Entwurf offen");
      continue;
    }
    const zugang = await prisma.stockMovement.findFirst({ where: { articleId: a.id, at: { gte: a.ebayEndedAt as Date } }, select: { before: true, after: true } });
    if (zugang && zugang.after > zugang.before) {
      skip("Bestandszugang nach dem Ende");
      continue;
    }
    try {
      const nummern = ebayNummernAusArtikel(await client.get<unknown>(`/products/${a.billbeeId}`));
      if (nummern.some((n) => laufend.has(n))) {
        skip("anderes eBay-Angebot läuft");
        continue;
      }
    } catch (e) {
      skip(`Billbee-Artikel nicht lesbar: ${e instanceof Error ? e.message.slice(0, 80) : "Fehler"}`);
      continue;
    }
    todo.push(a);
    if (todo.length >= limit) break;
  }

  for (const a of todo) {
    const e: StilllegungEintrag = { id: a.id, billbeeId: String(a.billbeeId), name: a.nameRaw, before: a.stock, ok: false };
    if (opts.dryRun) {
      res.eintraege.push({ ...e, hinweis: "Probelauf" });
      continue;
    }
    try {
      const r = await client.send<{ Data?: { CurrentStock?: number } }>("POST", "/products/updatestock", { BillbeeId: Number(a.billbeeId), NewQuantity: 0, Reason: "LEC: eBay-Angebot beendet" });
      const nun = r?.Data?.CurrentStock;
      if (nun !== undefined && nun !== 0) {
        e.hinweis = `Billbee meldet Bestand ${nun}`;
      } else {
        await applyStockChange(prisma, a.id, a.stock, 0, true, { ek: a.currentEk, now });
        e.ok = true;
      }
    } catch (err) {
      e.hinweis = err instanceof Error ? err.message.slice(0, 120) : "Fehler";
    }
    res.eintraege.push(e);
  }
  res.verarbeitet = res.eintraege.filter((x) => x.ok).length;
  if (!opts.dryRun && res.eintraege.length > 0) {
    await prisma.appSetting.create({ data: { key: `${STILLLEGUNG_PREFIX}${now.toISOString()}`, value: JSON.stringify({ probe: res.probe, eintraege: res.eintraege, uebersprungen: res.uebersprungen.length }) } });
  }
  return res;
}
