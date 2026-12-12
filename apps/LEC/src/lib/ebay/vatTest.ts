import type { PrismaClient } from "@prisma/client";
import type { ApiTestStep } from "../billbee/apiTests";
import { loadTestArticle } from "../billbee/apiTests";
import { BillbeeClient } from "../billbee/client";
import { loadBillbeeConfig } from "../billbee/credentials";
import { EbayError, getAccessToken } from "./oauth";
import { TRADING_URL, tradingErrorMessage, tradingHeaders } from "./trading";

/**
 * Steuer-Prüfläufe an einem einzelnen eBay-Angebot (Chris 08.12.2026: „Nimm den Artikel aus dem Screenshot und teste alles daran,
 * kann man Steuer anpassen“). Hintergrund: ab 01.01.2027 werden neue Angebote mit 19 % eingestellt, Altware bleibt ohne Steuerausweis.
 *
 * S1 liest nur: Umsatzsteuer-Status des eBay-Kontos, Steuer am Angebot, Steuer am verknüpften Billbee-Artikel.
 * S2 schreibt nur an genau dem angegebenen Angebot: Steuer auf 19 %, zurücklesen, sofort zurück auf den Anfangswert, zurücklesen.
 * Der Bestand wird nie angefasst.
 */

export type VatTestId = "S1" | "S2";
export interface VatTestRun {
  id: VatTestId;
  itemId: string;
  at: string;
  ok: boolean;
  steps: ApiTestStep[];
}
export type VatTestResults = Partial<Record<VatTestId, VatTestRun>>;

const KEY = "ebay.vattests";
type FetchFn = typeof fetch;

function xmlUnescape(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? xmlUnescape(m[1].trim()) : null;
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const isItemId = (s: string) => /^\d{9,15}$/.test(s);

export interface ItemVat {
  title: string;
  quantity: number | null;
  sold: number | null;
  sku: string | null;
  /** Steuersatz am Angebot; null = keiner hinterlegt. */
  vatPercent: number | null;
  businessSeller: boolean | null;
}

/** Fehler und Warnungen einer Trading-Antwort; wirft bei Ack Failure. Gibt Warnungen zurück. */
export function checkAck(xml: string): string[] {
  const ack = tag(xml, "Ack");
  const errors = [...xml.matchAll(/<Errors>([\s\S]*?)<\/Errors>/g)].map((m) => ({
    code: tag(m[1], "ErrorCode"),
    text: tag(m[1], "LongMessage") ?? tag(m[1], "ShortMessage") ?? "",
    severity: tag(m[1], "SeverityCode"),
  }));
  if (ack !== "Success" && ack !== "Warning") {
    const e = errors.find((x) => x.severity !== "Warning") ?? errors[0];
    throw new EbayError(tradingErrorMessage(e?.code ?? null, e?.text || "unbekannte Antwort"));
  }
  return errors.filter((x) => x.severity === "Warning").map((x) => `${x.code ?? "?"}: ${x.text}`);
}

export function parseItemVat(xml: string): ItemVat {
  checkAck(xml);
  const item = tag(xml, "Item") ?? "";
  const vat = tag(item, "VATDetails");
  const pct = vat ? tag(vat, "VATPercent") : null;
  const bs = vat ? tag(vat, "BusinessSeller") : null;
  const num = (v: string | null) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  return {
    title: tag(item, "Title") ?? "",
    quantity: num(tag(item, "Quantity")),
    sold: num(tag(tag(item, "SellingStatus") ?? "", "QuantitySold")),
    sku: tag(item, "SKU"),
    vatPercent: num(pct),
    businessSeller: bs == null ? null : bs === "true",
  };
}

export const buildGetItemRequest = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${itemId}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
</GetItemRequest>`;

export const buildGetUserRequest = () => `<?xml version="1.0" encoding="utf-8"?>
<GetUserRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <DetailLevel>ReturnAll</DetailLevel>
</GetUserRequest>`;

/** Nur die Steuer am Angebot ändern (keine anderen Felder, nie der Bestand). */
export const buildReviseVatRequest = (itemId: string, percent: number) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <Item>
    <ItemID>${itemId}</ItemID>
    <VATDetails>
      <VATPercent>${percent}</VATPercent>
    </VATDetails>
  </Item>
</ReviseItemRequest>`;

async function call(token: string, callName: string, body: string, fetchFn: FetchFn): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, callName), body });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${msg(e)}`);
  }
  const text = await res.text();
  if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet mit Fehler ${res.status}.`, res.status);
  return text;
}

const vatLabel = (p: number | null) => (p == null ? "keine Steuer hinterlegt" : `${p} %`);
const describeItem = (v: ItemVat) =>
  `„${v.title}“, Steuer am Angebot: ${vatLabel(v.vatPercent)}${v.businessSeller != null ? `, gewerblicher Verkäufer: ${v.businessSeller ? "ja" : "nein"}` : ""}, verfügbar ${v.quantity ?? "?"}, verkauft ${v.sold ?? "?"}`;

type Json = Record<string, unknown>;

/** Billbee-Artikel zu einem eBay-Angebot direkt in Billbee: Suche nach dem Titel, Treffer mit der eBay-Nummer in `Sources`, sonst gleicher Titel. */
export async function findBillbeeByListing(client: BillbeeClient, itemId: string, title: string): Promise<{ id: number; how: string } | null> {
  if (!title) return null;
  // Erst über den Set-Code im Titel suchen (die Billbee-Suche findet den langen Titel nicht zuverlässig, S1 am 08.12.2026), dann über den Titel.
  const code = /\b[A-Z0-9]{2,5}-[A-Z]{2}\d{2,3}\b/.exec(title)?.[0];
  const seen = new Set<string>();
  const hits: Json[] = [];
  for (const term of [code, title].filter((t): t is string => !!t)) {
    const res = await client.send<Json>("POST", "/search", { Type: ["product"], Term: term });
    const found = Array.isArray((res?.Data as Json | undefined)?.Products) ? ((res!.Data as Json).Products as Json[]) : [];
    for (const h of found) if (h.Id != null && !seen.has(String(h.Id))) {
      seen.add(String(h.Id));
      hits.push(h);
    }
    if (hits.length > 0) break;
  }
  hits.splice(15);
  let sameTitle: number | null = null;
  for (const h of hits) {
    if (h.Id == null) continue;
    const body = await client.get<Json>(`/products/${encodeURIComponent(String(h.Id))}`, { lookupBy: "id" });
    const p = (body?.Data ?? {}) as Json;
    const sources = Array.isArray(p.Sources) ? (p.Sources as Json[]) : [];
    if (sources.some((src) => String(src.SourceId ?? "").trim() === itemId)) return { id: Number(h.Id), how: "über die eBay-Nummer" };
    const titles = Array.isArray(p.Title) ? (p.Title as Json[]).map((t) => String(t.Text ?? "")) : [String(h.ShortText ?? "")];
    if (sameTitle == null && titles.some((t) => t.trim().toLowerCase() === title.trim().toLowerCase())) sameTitle = Number(h.Id);
  }
  return sameTitle != null ? { id: sameTitle, how: "über den gleichen Titel" } : null;
}

/** USt-Index des Billbee-Artikels zu diesem Angebot (Hinweis, nie Fehler): erst die Verknüpfung in LEC, sonst die Suche in Billbee. */
async function billbeeStep(prisma: PrismaClient, itemId: string, title: string, name: string): Promise<ApiTestStep> {
  try {
    const { config } = await loadBillbeeConfig(prisma);
    if (!config) return { name, ok: null, detail: "Billbee ist in LEC nicht eingerichtet" };
    const client = new BillbeeClient(config, { maxRetries: 1 });
    const art = await prisma.article.findFirst({ where: { ebayItemId: itemId }, select: { billbeeId: true } });
    const found = art?.billbeeId ? { id: Number(art.billbeeId), how: "über die Verknüpfung in LEC" } : await findBillbeeByListing(client, itemId, title);
    if (!found) return { name, ok: null, detail: "weder in LEC verknüpft noch in Billbee über Nummer oder Titel gefunden" };
    const a = await loadTestArticle(client, found.id);
    if (!a) return { name, ok: null, detail: `Billbee-Artikel ${found.id} nicht lesbar` };
    return { name, ok: null, detail: `Billbee-Artikel ${a.id} (${found.how}${art?.billbeeId ? "" : "; in LEC nicht verknüpft"}): USt-Index ${a.vatIndex ?? "?"} (0 = keine Steuer, 1 = voller Satz)` };
  } catch (e) {
    return { name, ok: null, detail: `nicht lesbar: ${msg(e)}` };
  }
}

/** S1: nur lesen. */
export async function runS1(prisma: PrismaClient, itemId: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<VatTestRun> {
  const steps: ApiTestStep[] = [];
  const done = (): VatTestRun => ({ id: "S1", itemId, at: now.toISOString(), ok: steps.length > 0 && steps.every((s) => s.ok !== false), steps });
  let token: string;
  try {
    token = await getAccessToken(prisma, fetchFn, now);
  } catch (e) {
    steps.push({ name: "Anmeldung bei eBay", ok: false, detail: msg(e) });
    return done();
  }
  try {
    const xml = await call(token, "GetUser", buildGetUserRequest(), fetchFn);
    checkAck(xml);
    const user = tag(xml, "User") ?? "";
    const seller = tag(user, "SellerInfo") ?? "";
    steps.push({
      name: "eBay-Konto: Umsatzsteuer",
      ok: null,
      detail: `VATStatus ${tag(user, "VATStatus") ?? "nicht angegeben"}, Kontotyp ${tag(seller, "SellerBusinessType") ?? "nicht angegeben"}${tag(user, "VATID") ? ", USt-IdNr hinterlegt" : ""}`,
    });
  } catch (e) {
    steps.push({ name: "eBay-Konto: Umsatzsteuer", ok: null, detail: `nicht lesbar: ${msg(e)}` });
  }
  let title = "";
  try {
    const v = parseItemVat(await call(token, "GetItem", buildGetItemRequest(itemId), fetchFn));
    title = v.title;
    steps.push({ name: `Angebot ${itemId}`, ok: true, detail: describeItem(v) });
  } catch (e) {
    steps.push({ name: `Angebot ${itemId}`, ok: false, detail: msg(e) });
  }
  steps.push(await billbeeStep(prisma, itemId, title, "Billbee-Artikel zu diesem Angebot"));
  return done();
}

/** S2: Steuer am Angebot auf 19 % und sofort zurück. Schreibt nur an `itemId`, nie den Bestand. */
export async function runS2(prisma: PrismaClient, itemId: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<VatTestRun> {
  const steps: ApiTestStep[] = [];
  const done = (): VatTestRun => ({ id: "S2", itemId, at: now.toISOString(), ok: steps.length > 0 && steps.every((s) => s.ok !== false), steps });
  let token: string;
  let start: ItemVat;
  try {
    token = await getAccessToken(prisma, fetchFn, now);
    start = parseItemVat(await call(token, "GetItem", buildGetItemRequest(itemId), fetchFn));
  } catch (e) {
    steps.push({ name: "Anfangsstand lesen", ok: false, detail: msg(e) });
    return done();
  }
  steps.push({ name: "Anfangsstand", ok: true, detail: describeItem(start) });
  const read = async () => parseItemVat(await call(token, "GetItem", buildGetItemRequest(itemId), fetchFn));
  const revise = async (p: number) => checkAck(await call(token, "ReviseItem", buildReviseVatRequest(itemId, p), fetchFn));

  let changed = false;
  try {
    const warn = await revise(19);
    changed = true;
    const a = await read();
    steps.push({ name: "Steuer auf 19 % setzen", ok: a.vatPercent === 19, detail: `gelesen: ${vatLabel(a.vatPercent)}${warn.length ? `; Hinweise von eBay: ${warn.join(" | ")}` : ""}` });
  } catch (e) {
    steps.push({ name: "Steuer auf 19 % setzen", ok: false, detail: msg(e) });
  }
  steps.push(await billbeeStep(prisma, itemId, start.title, "Billbee-Artikel direkt danach"));
  if (changed) {
    const back = start.vatPercent ?? 0;
    try {
      const warn = await revise(back);
      const a = await read();
      const ok = (a.vatPercent ?? 0) === back && a.quantity === start.quantity;
      steps.push({
        name: "Anfangsstand wiederhergestellt",
        ok,
        detail: `${describeItem(a)}${warn.length ? `; Hinweise von eBay: ${warn.join(" | ")}` : ""}${ok ? "" : ". Bitte das Angebot bei eBay prüfen."}`,
      });
    } catch (e) {
      steps.push({ name: "Anfangsstand wiederhergestellt", ok: false, detail: `${msg(e)}. Bitte die Steuer am Angebot bei eBay von Hand zurückstellen.` });
    }
  }
  return done();
}

export async function loadVatTestResults(prisma: PrismaClient): Promise<VatTestResults> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    return JSON.parse(row.value) as VatTestResults;
  } catch {
    return {};
  }
}

export async function saveVatTestRun(prisma: PrismaClient, run: VatTestRun): Promise<VatTestResults> {
  const all = { ...(await loadVatTestResults(prisma)), [run.id]: run };
  const value = JSON.stringify(all);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return all;
}
