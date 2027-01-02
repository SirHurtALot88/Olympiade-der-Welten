import type { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { verkaufTabelleEinkauf } from "../verkaeufe/speicher";

/**
 * Chris' eigene Verkaufs-Tabelle (Dropbox, „Yu Gi Oh Verkäufe.xlsx“, Blatt „eBay Verkäufe“): je Monat eine Zeile („2026-12“), in Spalte
 * „EK Cardmarket“ (Q) trägt er den echten Wareneinkauf ein (Chris, 03.12.2026). LEC liest daraus den Einkauf des laufenden Monats statt
 * Bestandszugänge zu schätzen. Der Link steht in den Einstellungen (AppSetting), nie im Repo.
 */
const KEY = "purchaseSheet";
const SHEET = "eBay Verkäufe";
const COLUMN_RE = /^(EK|Einkauf)\s*Card\s?market/i;
/** Spalte Q, falls die Überschrift sich ändert (Chris, 20.12.2026: „Einkauf Card Market“ in Spalte Q). */
const FALLBACK_COLUMN = 17;
const CACHE_MS = 30 * 60_000;

export async function loadPurchaseSheetUrl(prisma: PrismaClient): Promise<string | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as { url?: unknown };
    return typeof v.url === "string" && v.url ? v.url : null;
  } catch {
    return null;
  }
}

/** Nur öffentliche Dropbox-Links; dl=1 erzwingt den Download der Datei statt der Vorschau-Seite. */
export function normalizeDropboxUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !/(^|\.)dropbox\.com$|(^|\.)dropboxusercontent\.com$/.test(u.hostname)) return null;
  const keep = new URL(`${u.origin}${u.pathname}`);
  const rlkey = u.searchParams.get("rlkey");
  if (rlkey) keep.searchParams.set("rlkey", rlkey);
  keep.searchParams.set("dl", "1");
  return keep.toString();
}

export async function savePurchaseSheetUrl(prisma: PrismaClient, url: string | null): Promise<void> {
  const value = JSON.stringify({ url });
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  cache = null;
}

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    const o = v as { result?: unknown; richText?: { text: string }[] };
    if (o.result !== undefined) return o.result;
    if (o.richText) return o.richText.map((r) => r.text).join("");
  }
  return v;
}

function monthOf(v: unknown): string | null {
  if (v instanceof Date) return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, "0")}`;
  if (typeof v === "string" && /^\d{4}-\d{2}/.test(v.trim())) return v.trim().slice(0, 7);
  return null;
}

/** Monat ("JJJJ-MM") → Einkauf laut Spalte „EK Cardmarket“. */
export async function parsePurchaseSheet(buf: ArrayBuffer): Promise<Map<string, number>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet(SHEET);
  const out = new Map<string, number>();
  if (!ws) return out;
  let headRow = -1;
  let col = -1;
  for (let r = 1; r <= Math.min(20, ws.rowCount) && col < 0; r++) {
    ws.getRow(r).eachCell((c, n) => {
      if (col < 0 && COLUMN_RE.test(String(cellValue(c.value) ?? "").trim())) {
        col = n;
        headRow = r;
      }
    });
  }
  if (col < 0) {
    col = FALLBACK_COLUMN;
    headRow = 1;
  }
  for (let r = headRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const m = monthOf(cellValue(row.getCell(1).value));
    const v = cellValue(row.getCell(col).value);
    if (m && typeof v === "number" && Number.isFinite(v)) out.set(m, v);
  }
  return out;
}

let cache: { at: number; url: string; data: Map<string, number> } | null = null;
/** Letzter gelesener Stand in der Datenbank: nach einem Neustart (jedes Deploy) zeigt die Seite sofort den bekannten Wert, statt auf Dropbox zu warten. */
const STAND_KEY = "purchaseSheetStand";
let standGeladen = false;

async function ladeGespeichertenStand(prisma: PrismaClient, url: string): Promise<void> {
  if (standGeladen || cache) return;
  standGeladen = true;
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: STAND_KEY } });
    if (!row) return;
    const v = JSON.parse(row.value) as { url?: unknown; at?: unknown; data?: unknown };
    if (v.url !== url || typeof v.at !== "number" || !v.data || typeof v.data !== "object") return;
    const data = new Map<string, number>();
    for (const [m, n] of Object.entries(v.data as Record<string, unknown>)) if (typeof n === "number" && Number.isFinite(n)) data.set(m, n);
    if (!cache) cache = { at: v.at, url, data };
  } catch {
    // ohne gespeicherten Stand eben frisch laden
  }
}

async function speichereStand(prisma: PrismaClient, c: { at: number; url: string; data: Map<string, number> }): Promise<void> {
  const value = JSON.stringify({ url: c.url, at: c.at, data: Object.fromEntries(c.data) });
  try {
    await prisma.appSetting.upsert({ where: { key: STAND_KEY }, create: { key: STAND_KEY, value }, update: { value } });
  } catch {
    // Speichern ist nur ein Vorrat für den nächsten Neustart
  }
}
/** Laufender Abruf (je Link nur einer gleichzeitig) und Zeitpunkt des letzten Fehlschlags (dann 5 Minuten Pause). */
let letzteSumme: { url: string; summe: string } | null = null;
let validator: { url: string; etag: string | null; lastModified: string | null } | null = null;
let loading: { url: string; p: Promise<void> } | null = null;
let failedAt: { url: string; at: number } | null = null;
const FETCH_TIMEOUT_MS = 20_000;
const RETRY_MS = 5 * 60_000;

function refresh(prisma: PrismaClient, url: string, fetchFn: typeof fetch): Promise<void> {
  if (loading && loading.url === url) return loading.p;
  const p = (async () => {
    try {
      /* Arbeitsspeicher (Chris 28.12.2026): das Einlesen der xlsx mit ExcelJS ist die Speicherspitze. Hat sich die Datei laut Dropbox
         (ETag oder Last-Modified) nicht geändert, gilt der bekannte Stand weiter und es wird nichts eingelesen. */
      const v = validator && validator.url === url && cache && cache.url === url ? validator : null;
      const headers: Record<string, string> = {};
      if (v?.etag) headers["If-None-Match"] = v.etag;
      else if (v?.lastModified) headers["If-Modified-Since"] = v.lastModified;
      const res = await fetchFn(url, { redirect: "follow", headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (res.status === 304 && cache && cache.url === url) {
        cache = { ...cache, at: Date.now() };
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const etag = res.headers?.get?.("etag") ?? null;
        const lastModified = res.headers?.get?.("last-modified") ?? null;
        const buf = await res.arrayBuffer();
        /* Rückfall ohne ETag: Prüfsumme der geladenen Datei. Gleiche Datei wie beim letzten erfolgreichen Einlesen = nichts einlesen.
           Die Prüfsumme wird erst nach erfolgreichem Einlesen gemerkt, ein gescheiterter Lauf gilt also nie als „unverändert“. */
        const summe = createHash("sha256").update(Buffer.from(buf)).digest("hex");
        if (cache && cache.url === url && letzteSumme && letzteSumme.url === url && letzteSumme.summe === summe) {
          cache = { ...cache, at: Date.now() };
        } else {
          const data = await parsePurchaseSheet(buf);
          cache = { at: Date.now(), url, data };
          letzteSumme = { url, summe };
        }
        validator = etag || lastModified ? { url, etag, lastModified } : null;
      }
      failedAt = null;
      await speichereStand(prisma, cache);
    } catch {
      failedAt = { url, at: Date.now() };
    } finally {
      loading = null;
    }
  })();
  loading = { url, p };
  return p;
}

/**
 * Einkauf des Monats laut Tabelle; null ohne Link, bei Fehler oder fehlender Zeile. Lädt höchstens alle 30 Minuten neu, nach einem Fehler erst nach
 * 5 Minuten wieder. `waitMs`: so lange wartet eine Seite höchstens auf den Abruf (Dropbox kann hängen, die Seite nicht); bis dahin gilt der letzte
 * bekannte Wert, der Abruf läuft im Hintergrund weiter.
 */
export async function sheetPurchaseForMonth(prisma: PrismaClient, month: string, fetchFn: typeof fetch = fetch, waitMs?: number): Promise<number | null> {
  // Seit 02.01.2027 liegt die Tabelle „eBay Verkäufe“ in LEC selbst (Reiter unter Finanzen); ist sie übernommen, gilt sie statt der Excel-Datei.
  const lokal = await verkaufTabelleEinkauf(prisma, month).catch(() => ({ vorhanden: false, q: null as number | null }));
  if (lokal.vorhanden) return lokal.q;
  const url = await loadPurchaseSheetUrl(prisma);
  if (!url) return null;
  await ladeGespeichertenStand(prisma, url);
  const fresh = cache && cache.url === url && Date.now() - cache.at <= CACHE_MS;
  const pause = failedAt && failedAt.url === url && Date.now() - failedAt.at < RETRY_MS;
  if (!fresh && !pause) {
    const p = refresh(prisma, url, fetchFn);
    if (waitMs === undefined) await p;
    else await Promise.race([p, new Promise((r) => setTimeout(r, waitMs))]);
  }
  return cache && cache.url === url ? (cache.data.get(month) ?? null) : null;
}

/**
 * „Jetzt prüfen“: Tabelle sofort neu laden (ohne die 30-Minuten-Pause), dann den Monatswert lesen. `linked` false = kein Link gespeichert,
 * `purchase` null = Zeile oder Wert fehlt bzw. Datei nicht lesbar.
 */
export async function refreshPurchaseSheetNow(prisma: PrismaClient, month: string, fetchFn: typeof fetch = fetch): Promise<{ linked: boolean; purchase: number | null }> {
  const lokal = await verkaufTabelleEinkauf(prisma, month).catch(() => ({ vorhanden: false, q: null as number | null }));
  if (lokal.vorhanden) return { linked: true, purchase: lokal.q };
  const url = await loadPurchaseSheetUrl(prisma);
  if (!url) return { linked: false, purchase: null };
  failedAt = null;
  await refresh(prisma, url, fetchFn);
  return { linked: true, purchase: cache && cache.url === url ? (cache.data.get(month) ?? null) : null };
}

/** Hintergrund (Serverstart und alle 30 Minuten): Tabelle laden, damit keine Seite auf Dropbox warten muss. */
export async function warmPurchaseSheet(prisma: PrismaClient, fetchFn: typeof fetch = fetch): Promise<void> {
  if ((await verkaufTabelleEinkauf(prisma, "0000-00").catch(() => ({ vorhanden: false }))).vorhanden) return;
  const url = await loadPurchaseSheetUrl(prisma);
  if (!url) return;
  await ladeGespeichertenStand(prisma, url);
  if (cache && cache.url === url && Date.now() - cache.at <= CACHE_MS) return;
  await refresh(prisma, url, fetchFn);
}

/** Nur für Tests: Zwischenspeicher leeren. */
export function resetPurchaseSheetCache(): void {
  cache = null;
  validator = null;
  letzteSumme = null;
  standGeladen = false;
  loading = null;
  failedAt = null;
}
