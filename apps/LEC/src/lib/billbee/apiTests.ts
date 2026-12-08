import type { PrismaClient } from "@prisma/client";
import { BillbeeError, type BillbeeClient } from "./client";

/**
 * Prüfläufe für schreibende Billbee-Aufrufe (Chris 08.12.2026: „Sind die Tests automatisch abspielbar mit klaren Ergebnissen?“).
 *
 * B1 liest nur: welche Artikelfelder Billbee per PATCH ändern lässt, und den Testartikel (SKU `LEC-TEST`).
 * B2 schreibt nur am Testartikel: USt-Index (0 % / 19 %), deaktiviert, Bestand. Danach wird der Anfangsstand wiederhergestellt.
 * B2 bricht ab, wenn der Testartikel mit einem Shop (eBay o. a.) verbunden ist; an echte Artikel geht er nie.
 * Zweck: Grundlage für die Umschaltliste § 25a (USt-Index je Artikel) und das Deaktivieren beendeter eBay-Angebote.
 */

export const TEST_SKU = "LEC-TEST";
/** Schreibweisen der Test-SKU, die gesucht werden (Billbee sucht die SKU womöglich mit Groß-/Kleinschreibung). */
export const TEST_SKU_VARIANTS = [TEST_SKU, "LEC-Test", "lec-test", "Lec-Test"] as const;
const KEY = "billbee.apitests";

export interface ApiTestStep {
  name: string;
  /** true = bestanden, false = fehlgeschlagen, null = nur Hinweis. */
  ok: boolean | null;
  detail: string;
}

export type ApiTestId = "B1" | "B2" | "B3";

export interface ApiTestRun {
  id: ApiTestId;
  at: string;
  ok: boolean;
  steps: ApiTestStep[];
}

export type ApiTestResults = Partial<Record<ApiTestId, ApiTestRun>>;

type Json = Record<string, unknown>;

interface TestArticle {
  id: number;
  sku: string;
  title: string;
  vatIndex: number | null;
  deactivated: boolean | null;
  stock: number | null;
  shops: string[];
  /** Wie der Artikel gefunden wurde (nur zur Anzeige). */
  foundBy?: "SKU" | "Suche";
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Liste der änderbaren Felder; Billbee liefert sie je nach Version als Array oder als Objekt (in `Data` oder direkt). */
export function patchableFieldNames(raw: unknown): string[] | null {
  const data = raw && typeof raw === "object" && "Data" in (raw as Json) ? (raw as Json).Data : raw;
  if (Array.isArray(data)) return data.map((x) => (typeof x === "string" ? x : String((x as Json)?.Name ?? (x as Json)?.Field ?? JSON.stringify(x))));
  if (data && typeof data === "object") {
    const vals = Object.values(data as Json);
    return vals.every((v) => typeof v === "string") && vals.length ? (vals as string[]) : Object.keys(data as Json);
  }
  return null;
}

/** Shops, mit denen ein Artikel verbunden ist (Billbee `Sources`); eine reine Billbee-/Handquelle zählt nicht. */
export function shopsOf(p: Json): string[] {
  const sources = Array.isArray(p.Sources) ? (p.Sources as Json[]) : [];
  const out: string[] = [];
  for (const s of sources) {
    const name = String(s.Source ?? s.ApiAccountName ?? "").trim();
    const account = String(s.ApiAccountName ?? s.ApiAccountId ?? "").trim();
    if (!name && !account) continue;
    if (/^(billbee|manuell|manual)$/i.test(name) && !account) continue;
    out.push(name || account);
  }
  return out;
}

function toArticle(p: Json): TestArticle {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const titles = Array.isArray(p.Title) ? (p.Title as Json[]) : [];
  return {
    id: Number(p.Id),
    sku: String(p.SKU ?? ""),
    title: String(titles[0]?.Text ?? p.Title ?? ""),
    vatIndex: num(p.VatIndex),
    deactivated: typeof p.IsDeactivated === "boolean" ? p.IsDeactivated : null,
    stock: num(p.StockCurrent),
    shops: shopsOf(p),
  };
}

async function getProduct(client: BillbeeClient, id: string, lookupBy: "sku" | "id"): Promise<Json | null> {
  try {
    const res = await client.get<Json>(`/products/${encodeURIComponent(id)}`, { lookupBy });
    const data = (res?.Data ?? null) as Json | null;
    return data && data.Id != null ? data : null;
  } catch (e) {
    if (e instanceof BillbeeError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

const isTestName = (v: unknown) => /^lec[\s_-]?test$/i.test(String(v ?? "").trim());

/**
 * Testartikel: zuerst per SKU (alle Schreibweisen aus `TEST_SKU_VARIANTS`), dann ueber die Billbee-Suche nach Name oder SKU
 * „LEC-Test“ (B1 am 08.12.2026 fand ihn per SKU nicht). Mit `billbeeId` direkt per ID. `null`, wenn es ihn nicht gibt.
 */
export async function loadTestArticle(client: BillbeeClient, billbeeId?: number): Promise<TestArticle | null> {
  if (billbeeId != null) {
    const d = await getProduct(client, String(billbeeId), "id");
    return d ? toArticle(d) : null;
  }
  for (const candidate of TEST_SKU_VARIANTS) {
    const d = await getProduct(client, candidate, "sku");
    if (d) return { ...toArticle(d), sku: String(d.SKU ?? candidate), foundBy: "SKU" };
  }
  let hits: Json[] = [];
  try {
    const res = await client.send<Json>("POST", "/search", { Type: ["product"], Term: "LEC-Test" });
    const data = (res?.Data ?? {}) as Json;
    hits = Array.isArray(data.Products) ? (data.Products as Json[]) : [];
  } catch (e) {
    if (!(e instanceof BillbeeError && e.status === 404)) throw e;
  }
  const hit = hits.find((h) => isTestName(h.SKU) || isTestName(h.ShortText));
  if (!hit || hit.Id == null) return null;
  const d = await getProduct(client, String(hit.Id), "id");
  return d ? { ...toArticle(d), foundBy: "Suche" } : null;
}

const describe = (a: TestArticle) =>
  `${a.title ? `„${a.title}“, ` : ""}SKU ${a.sku || "(leer)"}${a.foundBy === "Suche" ? " (über die Suche gefunden)" : ""}, Billbee-ID ${a.id}, USt-Index ${a.vatIndex ?? "?"}, ${a.deactivated ? "deaktiviert" : "aktiv"}, Bestand ${a.stock ?? "?"}${a.shops.length ? `, verbunden mit: ${a.shops.join(", ")}` : ", mit keinem Shop verbunden"}`;

/** B1: nur lesen. */
export async function runB1(client: BillbeeClient, now: Date = new Date()): Promise<ApiTestRun> {
  const steps: ApiTestStep[] = [];
  let fields: string[] | null = null;
  try {
    fields = patchableFieldNames(await client.get<unknown>("/products/PatchableFields"));
    steps.push({ name: "Liste der änderbaren Artikelfelder", ok: fields !== null, detail: fields ? fields.join(", ") : "Antwort von Billbee nicht lesbar" });
  } catch (e) {
    steps.push({ name: "Liste der änderbaren Artikelfelder", ok: false, detail: msg(e) });
  }
  if (fields) {
    const has = (f: string) => fields!.some((x) => x.toLowerCase() === f.toLowerCase());
    // Kein Fehler, sondern ein Befund (08.12.2026: Billbee erlaubt beides nicht per API); daher ℹ️ statt ❌.
    steps.push({
      name: "USt-Index (VatIndex) per API änderbar",
      ok: has("VatIndex") ? true : null,
      detail: has("VatIndex") ? "ja: Umschalten 0 % / 19 % je Artikel möglich" : "nein: Billbee lässt ihn per API nicht ändern. Weg: Billbee-Artikelimport (CSV aus LEC) oder von Hand.",
    });
    steps.push({
      name: "„deaktiviert“ (IsDeactivated) per API änderbar",
      ok: has("IsDeactivated") ? true : null,
      detail: has("IsDeactivated") ? "ja" : "nein: Billbee lässt es per API nicht ändern. Weg: Billbee-Artikelimport oder von Hand.",
    });
  }
  // Bestellungen: welche Felder Billbee per PATCH aendern laesst (nur lesen). Weg fuer § 25a je Verkauf statt je Artikel (Chris 08.12.).
  try {
    const orderFields = patchableFieldNames(await client.get<unknown>("/orders/PatchableFields"));
    steps.push({ name: "Liste der änderbaren Bestellfelder", ok: orderFields !== null, detail: orderFields ? orderFields.join(", ") : "Antwort von Billbee nicht lesbar" });
    if (orderFields) {
      const vat = orderFields.some((x) => /^(vatmode|taxrate1|taxrate2|orderitems|taxindex)$/i.test(x));
      steps.push({
        name: "Steuer je Bestellung per API änderbar",
        ok: null,
        detail: vat ? "ja: LEC kann bei jedem Verkauf aus dem Topf § 25a die Bestellung umstellen" : "nein: Weg über Bestell-Tag „25a“ von LEC plus Billbee-Regel",
      });
    }
  } catch (e) {
    steps.push({ name: "Liste der änderbaren Bestellfelder", ok: false, detail: msg(e) });
  }
  try {
    const a = await loadTestArticle(client);
    if (!a)
      steps.push({ name: `Testartikel ${TEST_SKU}`, ok: null, detail: `nicht gefunden (weder per SKU noch per Suche): in Billbee beim Artikel ins Feld „SKU“ LEC-TEST eintragen (ohne Shop-Verbindung, Bestand 5), dann B1 noch einmal` });
    else if (a.shops.length) steps.push({ name: `Testartikel ${TEST_SKU}`, ok: false, detail: `${describe(a)}. B2 läuft nur ohne Shop-Verbindung.` });
    else steps.push({ name: `Testartikel ${TEST_SKU}`, ok: true, detail: describe(a) });
  } catch (e) {
    steps.push({ name: `Testartikel ${TEST_SKU}`, ok: false, detail: msg(e) });
  }
  return { id: "B1", at: now.toISOString(), ok: steps.every((s) => s.ok !== false), steps };
}

/** Bestand absolut setzen; per SKU, ohne SKU per Billbee-ID. Nie an die Shops senden (Testartikel hat ohnehin keinen). */
const stockBody = (a: TestArticle, qty: number, reason: string): Json => ({ ...(a.sku ? { Sku: a.sku } : { BillbeeId: a.id }), NewQuantity: qty, Reason: reason, ForceSendStockToShops: false });

/** B2: schreibt nur am Testartikel und stellt den Anfangsstand wieder her. */
export async function runB2(client: BillbeeClient, now: Date = new Date()): Promise<ApiTestRun> {
  const steps: ApiTestStep[] = [];
  const done = (): ApiTestRun => ({ id: "B2", at: now.toISOString(), ok: steps.length > 0 && steps.every((s) => s.ok !== false), steps });

  let start: TestArticle | null;
  try {
    start = await loadTestArticle(client);
  } catch (e) {
    steps.push({ name: "Testartikel lesen", ok: false, detail: msg(e) });
    return done();
  }
  if (!start) {
    steps.push({ name: "Testartikel lesen", ok: false, detail: `kein Artikel mit SKU ${TEST_SKU_VARIANTS.join(" / ")} in Billbee` });
    return done();
  }
  if (start.shops.length) {
    steps.push({ name: "Sicherheitsprüfung", ok: false, detail: `Testartikel ist mit ${start.shops.join(", ")} verbunden; B2 schreibt nur an einem Artikel ohne Shop. Nichts geändert.` });
    return done();
  }
  steps.push({ name: "Anfangsstand", ok: true, detail: describe(start) });
  const id = start.id;
  let fields: string[] = [];
  try {
    fields = patchableFieldNames(await client.get<unknown>("/products/PatchableFields")) ?? [];
  } catch {
    /* leer: dann werden die PATCH-Schritte uebersprungen */
  }
  const can = (f: string) => fields.some((x) => x.toLowerCase() === f.toLowerCase());
  const read = async () => {
    const a = await loadTestArticle(client, id);
    if (!a) throw new Error("Testartikel nach dem Schreiben nicht mehr lesbar");
    return a;
  };
  const patch = (fields: Json) => client.send<Json>("PATCH", `/products/${id}`, fields);

  // 1. USt-Index: auf 0 (keine Umsatzsteuer) und auf 1 (voller Satz), jeweils zurücklesen. Nur, wenn Billbee das Feld per PATCH erlaubt.
  if (!can("VatIndex")) steps.push({ name: "USt-Index umschalten", ok: null, detail: "übersprungen: Billbee lässt den USt-Index per API nicht ändern" });
  else for (const v of [0, 1]) {
    try {
      await patch({ VatIndex: v });
      const a = await read();
      steps.push({ name: `USt-Index auf ${v} setzen`, ok: a.vatIndex === v, detail: `gelesen: ${a.vatIndex ?? "?"}` });
    } catch (e) {
      steps.push({ name: `USt-Index auf ${v} setzen`, ok: false, detail: msg(e) });
    }
  }
  // 2. Deaktivieren und wieder aktivieren (nur, wenn erlaubt).
  if (!can("IsDeactivated")) steps.push({ name: "deaktivieren", ok: null, detail: "übersprungen: Billbee lässt „deaktiviert“ per API nicht ändern" });
  else for (const v of [true, false]) {
    const label = v ? "deaktivieren" : "wieder aktivieren";
    try {
      await patch({ IsDeactivated: v });
      const a = await read();
      steps.push({ name: label, ok: a.deactivated === v, detail: `gelesen: ${a.deactivated === null ? "?" : a.deactivated ? "deaktiviert" : "aktiv"}` });
    } catch (e) {
      steps.push({ name: label, ok: false, detail: msg(e) });
    }
  }
  // 3. Bestand um 2 senken (absoluter Wert per SKU).
  const target = Math.max(0, (start.stock ?? 0) - 2);
  try {
    await client.send<Json>("POST", "/products/updatestock", stockBody(start, target, "LEC Prüflauf B2"));
    const a = await read();
    steps.push({ name: `Bestand auf ${target} setzen`, ok: a.stock === target, detail: `gelesen: ${a.stock ?? "?"}` });
  } catch (e) {
    steps.push({ name: `Bestand auf ${target} setzen`, ok: false, detail: msg(e) });
  }
  // 4. Anfangsstand wiederherstellen und prüfen.
  try {
    const back: Json = {};
    if (start.vatIndex !== null && can("VatIndex")) back.VatIndex = start.vatIndex;
    if (start.deactivated !== null && can("IsDeactivated")) back.IsDeactivated = start.deactivated;
    if (Object.keys(back).length) await patch(back);
    if (start.stock !== null) await client.send<Json>("POST", "/products/updatestock", stockBody(start, start.stock, "LEC Prüflauf B2 zurück"));
    const a = await read();
    const same = a.vatIndex === start.vatIndex && a.deactivated === start.deactivated && a.stock === start.stock;
    steps.push({ name: "Anfangsstand wiederhergestellt", ok: same, detail: describe(a) });
  } catch (e) {
    steps.push({ name: "Anfangsstand wiederhergestellt", ok: false, detail: `${msg(e)}. Bitte den Testartikel in Billbee prüfen.` });
  }
  return done();
}

const countOf = (vals: unknown[]) => {
  const m = new Map<string, number>();
  for (const v of vals) m.set(String(v ?? "leer"), (m.get(String(v ?? "leer")) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join(", ") || "keine";
};

/**
 * B3: nur lesen. Woher nimmt Billbee die Steuer einer Bestellung (Chris 08.12.2026: „zieht Billbee den Steuersatz aus eBay?“)?
 * Liest die Bestellungen der letzten `days` Tage, zählt Steuermodus und Steuer-Index je Position und vergleicht für
 * einige Positionen den Index mit dem USt-Index des Billbee-Artikels. Gleich = Billbee nimmt den Artikel; verschieden = woanders her.
 */
export async function runB3(client: BillbeeClient, now: Date = new Date(), days = 30, sampleSize = 12): Promise<ApiTestRun> {
  const steps: ApiTestStep[] = [];
  const done = (): ApiTestRun => ({ id: "B3", at: now.toISOString(), ok: steps.length > 0 && steps.every((s) => s.ok !== false), steps });
  let orders: Json[];
  try {
    orders = await client.getAll<Json>("/orders", { minOrderDate: new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10), maxOrderDate: new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10) }, 250, 4);
  } catch (e) {
    steps.push({ name: "Bestellungen lesen", ok: false, detail: msg(e) });
    return done();
  }
  const items = orders.flatMap((o) => (Array.isArray(o.OrderItems) ? (o.OrderItems as Json[]) : []).map((it) => ({ o, it })));
  steps.push({ name: "Bestellungen gelesen", ok: orders.length > 0 ? true : null, detail: `${orders.length} Bestellungen der letzten ${days} Tage mit ${items.length} Positionen` });
  if (!orders.length) return done();
  steps.push({ name: "Steuermodus der Bestellungen (VatMode)", ok: null, detail: countOf(orders.map((o) => o.VatMode)) });
  steps.push({ name: "Steuersatz voll / ermäßigt (TaxRate1 / TaxRate2)", ok: null, detail: countOf(orders.map((o) => `${o.TaxRate1 ?? "?"} / ${o.TaxRate2 ?? "?"}`)) });
  steps.push({ name: "Steuer-Index je Position (0 = keine, 1 = voll, 2 = ermäßigt)", ok: null, detail: countOf(items.map(({ it }) => it.TaxIndex)) });
  const withTax = items.filter(({ it }) => Number(it.TaxAmount) > 0).length;
  steps.push({ name: "Positionen mit ausgewiesener Steuer (TaxAmount > 0)", ok: null, detail: `${withTax} von ${items.length}` });

  // Stichprobe: Position gegen Billbee-Artikel.
  const seen = new Set<string>();
  const sample: { title: string; pos: number | null; art: number | null; shop: string }[] = [];
  for (const { o, it } of items) {
    if (sample.length >= sampleSize) break;
    const prod = (it.Product && typeof it.Product === "object" ? it.Product : {}) as Json;
    const bid = prod.BillbeeId ?? null;
    if (bid == null || seen.has(String(bid))) continue;
    seen.add(String(bid));
    try {
      const a = await loadTestArticle(client, Number(bid));
      if (!a) continue;
      const pos = typeof it.TaxIndex === "number" ? it.TaxIndex : it.TaxIndex != null ? Number(it.TaxIndex) : null;
      sample.push({ title: String(prod.Title ?? a.title).slice(0, 60), pos, art: a.vatIndex, shop: String(o.ApiAccountName ?? (o.Seller as Json | undefined)?.Platform ?? "") });
    } catch (e) {
      steps.push({ name: "Billbee-Artikel lesen", ok: false, detail: msg(e) });
      break;
    }
  }
  if (!sample.length) {
    steps.push({ name: "Position gegen Billbee-Artikel", ok: null, detail: "keine Position mit verknüpftem Billbee-Artikel gefunden" });
    return done();
  }
  const same = sample.filter((x) => x.pos === x.art).length;
  const diff = sample.filter((x) => x.pos !== x.art);
  steps.push({
    name: "Position gegen Billbee-Artikel",
    ok: null,
    detail: `${same} von ${sample.length} gleich${diff.length ? `; verschieden: ${diff.slice(0, 5).map((x) => `${x.title} (Position ${x.pos ?? "?"}, Artikel ${x.art ?? "?"})`).join("; ")}` : ""}`,
  });
  steps.push({
    name: "Befund",
    ok: null,
    detail:
      same === sample.length
        ? "Die Steuer jeder Position entspricht dem USt-Index des Billbee-Artikels. Ob Billbee ihn vom Artikel nimmt oder eBay zufällig dasselbe liefert, klärt erst ein Artikel, bei dem sich beide unterscheiden."
        : "Die Steuer der Positionen kommt nicht (nur) vom Billbee-Artikel, sondern vom Marktplatz bzw. der Shop-Einstellung.",
  });
  return done();
}

export async function loadApiTestResults(prisma: PrismaClient): Promise<ApiTestResults> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    return JSON.parse(row.value) as ApiTestResults;
  } catch {
    return {};
  }
}

export async function saveApiTestRun(prisma: PrismaClient, run: ApiTestRun): Promise<ApiTestResults> {
  const all = { ...(await loadApiTestResults(prisma)), [run.id]: run };
  const value = JSON.stringify(all);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return all;
}
