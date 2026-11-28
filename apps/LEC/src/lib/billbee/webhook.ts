import { randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { BillbeeNotConfigured } from "./sync";

/**
 * Billbee-Webhook fuer neue Bestellungen. Die Adresse traegt ein langes Zufalls-Token im Pfad; wer es nicht kennt, bekommt 404.
 * Die Signatur-Pruefung von Billbee ist nicht oeffentlich beschrieben, darum steht die Sicherheit auf dem Token (nur ueber https).
 * Der Inhalt der Meldung wird nicht ausgewertet: sie loest nur den kompakten Bestellabruf aus.
 */

const KEY = "billbeeWebhook";
const PATH_PREFIX = "/api/billbee/webhook/";

export interface WebhookState {
  token: string;
  webhookId: string | null;
  uri: string | null;
  filters: string[];
  registeredAt: string | null;
}

export async function getWebhookState(prisma: PrismaClient): Promise<WebhookState | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as Partial<WebhookState>;
    if (typeof v.token !== "string" || v.token.length < 32) return null;
    return { token: v.token, webhookId: v.webhookId ?? null, uri: v.uri ?? null, filters: Array.isArray(v.filters) ? v.filters : [], registeredAt: v.registeredAt ?? null };
  } catch {
    return null;
  }
}

async function saveState(prisma: PrismaClient, state: WebhookState): Promise<void> {
  const value = JSON.stringify(state);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Stimmt das Token aus der Adresse mit dem gespeicherten ueberein? (zeitkonstant) */
export async function verifyWebhookToken(prisma: PrismaClient, token: string): Promise<boolean> {
  const state = await getWebhookState(prisma);
  if (!state) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(state.token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Oeffentliche Adresse der Seite: LEC_PUBLIC_URL, sonst aus den Header des Proxys (Host und Protokoll). */
export function publicBaseUrl(headers: { get(name: string): string | null }, env: Record<string, string | undefined> = process.env): string | null {
  const fixed = env.LEC_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (fixed && /^https:\/\//.test(fixed)) return fixed;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!host) return null;
  const proto = headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? "https";
  if (proto !== "https") return null;
  return `${proto}://${host.split(",")[0].trim()}`;
}

type Json = Record<string, unknown>;

function asList(body: unknown): Json[] {
  if (Array.isArray(body)) return body as Json[];
  if (body && typeof body === "object" && Array.isArray((body as Json).Data)) return (body as Json).Data as Json[];
  return [];
}

/** Alle Filter-Namen aus der Antwort von GET /webhooks/filters (Struktur ist nicht dokumentiert: alle Textwerte und Schluessel einsammeln). */
export function collectFilterNames(body: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, depth: number) => {
    if (depth > 4 || v === null || v === undefined) return;
    if (typeof v === "string") out.add(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (typeof v === "object") {
      for (const [k, x] of Object.entries(v as Json)) {
        out.add(k);
        walk(x, depth + 1);
      }
    }
  };
  walk(body, 0);
  return [...out];
}

/** Der Filter fuer "neue Bestellung": erster Name mit "order" und "creat", sonst der erwartete Standardname. */
export function pickOrderCreatedFilter(names: string[]): string {
  return names.find((n) => /order/i.test(n) && /creat/i.test(n)) ?? "order.created";
}

export interface RegisterResult {
  uri: string;
  webhookId: string | null;
  filter: string;
  removedOld: number;
}

/**
 * Meldet die Webhook-Adresse bei Billbee an (und entfernt vorher unsere alten Eintraege mit derselben Adresse-Vorsilbe).
 * Billbee ruft die Adresse beim Anlegen einmal zur Pruefung auf (GET mit ?echo=...); der Empfaenger antwortet darauf.
 */
export async function registerBillbeeWebhook(
  prisma: PrismaClient,
  baseUrl: string,
  opts: { config?: BillbeeConfig | null; fetchFn?: typeof fetch; minGapMs?: number; sleep?: (ms: number) => Promise<void> } = {}
): Promise<RegisterResult> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });

  const existing = await getWebhookState(prisma);
  const token = existing?.token ?? randomBytes(32).toString("hex");
  const uri = `${baseUrl.replace(/\/$/, "")}${PATH_PREFIX}${token}`;

  // Alte Eintraege von uns (gleiche Adresse-Vorsilbe) entfernen, damit keine doppelten Meldungen entstehen.
  let removedOld = 0;
  const listed = asList(await client.get<unknown>("/webhooks").catch(() => []));
  for (const w of listed) {
    const wUri = typeof w.WebHookUri === "string" ? w.WebHookUri : "";
    const id = w.Id !== undefined && w.Id !== null ? String(w.Id) : null;
    if (id && wUri.includes(PATH_PREFIX)) {
      await client.send("DELETE", `/webhooks/${encodeURIComponent(id)}`);
      removedOld++;
    }
  }

  const filters = await client.get<unknown>("/webhooks/filters").catch(() => null);
  const filter = pickOrderCreatedFilter(collectFilterNames(filters));

  // Zuerst das Token speichern: der Echo-Aufruf von Billbee kommt waehrend des Anlegens an und wird gegen das Token geprueft.
  await saveState(prisma, { token, webhookId: null, uri, filters: [filter], registeredAt: null });
  const created = await client.send<Json>("POST", "/webhooks", {
    WebHookUri: uri,
    Secret: randomBytes(24).toString("hex"),
    Filters: [filter],
    Description: "LEC: neue Bestellung",
    IsPaused: false,
  });
  const webhookId = created && created.Id !== undefined && created.Id !== null ? String(created.Id) : null;
  await saveState(prisma, { token, webhookId, uri, filters: [filter], registeredAt: new Date().toISOString() });
  return { uri, webhookId, filter, removedOld };
}
