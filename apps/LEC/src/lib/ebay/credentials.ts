import type { PrismaClient } from "@prisma/client";
import { decryptJson, encryptJson, MissingSecretError } from "@/lib/billbee/credentials";

/**
 * eBay-Zugang (Produktion): App-ID (client_id), Cert-ID (client_secret), RuName und, nach der
 * Anmeldung im Browser, das Refresh-Token. Alles liegt verschluesselt in `IntegrationSecret`
 * (Schluessel "ebay", AES-256-GCM wie bei Billbee). Der Browser bekommt nie die Werte, nur
 * "gesetzt" und die letzten vier Zeichen.
 */

const KEY = "ebay";

export interface EbayCredentials {
  appId: string;
  certId: string;
  ruName: string;
  refreshToken?: string;
  /** ISO-Zeitpunkt, bis wann das Refresh-Token gilt (eBay: etwa 18 Monate). */
  refreshExpiresAt?: string;
}

export interface MaskedValue {
  set: boolean;
  last4: string | null;
}

export interface EbayStatus {
  /** schluessel_da = Schluessel gespeichert, noch nicht im Browser angemeldet. */
  state: "nicht_eingerichtet" | "schluessel_da" | "verbunden" | "abgelaufen";
  appId: MaskedValue;
  certId: MaskedValue;
  ruName: MaskedValue;
  refreshExpiresAt: string | null;
}

export function mask(value: string | undefined | null): MaskedValue {
  const v = (value ?? "").trim();
  return v ? { set: true, last4: v.slice(-4) } : { set: false, last4: null };
}

export async function loadEbayCredentials(
  prisma: PrismaClient,
  secret: string | undefined = process.env.LEC_AUTH_SECRET
): Promise<EbayCredentials | null> {
  if (!secret) return null;
  const row = await prisma.integrationSecret.findUnique({ where: { key: KEY } });
  if (!row) return null;
  const c = decryptJson<EbayCredentials>(row.value, secret);
  if (!c?.appId || !c.certId || !c.ruName) return null;
  return c;
}

async function write(prisma: PrismaClient, creds: EbayCredentials, secret: string | undefined): Promise<void> {
  if (!secret) throw new MissingSecretError();
  const value = encryptJson(creds, secret);
  await prisma.integrationSecret.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/**
 * Schluessel speichern. Aendern sich App-ID oder Cert-ID, ist das alte Refresh-Token wertlos
 * und faellt weg; bei gleichen Schluesseln bleibt die Anmeldung erhalten.
 */
export async function saveEbayKeys(
  prisma: PrismaClient,
  keys: { appId: string; certId: string; ruName: string },
  secret: string | undefined = process.env.LEC_AUTH_SECRET
): Promise<void> {
  const old = await loadEbayCredentials(prisma, secret);
  const same = old && old.appId === keys.appId && old.certId === keys.certId && old.refreshToken;
  await write(prisma, { ...keys, ...(same ? { refreshToken: old.refreshToken, refreshExpiresAt: old.refreshExpiresAt } : {}) }, secret);
  clearAccessTokenCache();
}

export async function saveRefreshToken(
  prisma: PrismaClient,
  refreshToken: string,
  refreshExpiresAt: Date,
  secret: string | undefined = process.env.LEC_AUTH_SECRET
): Promise<void> {
  const old = await loadEbayCredentials(prisma, secret);
  if (!old) throw new Error("Erst App-ID, Cert-ID und RuName speichern.");
  await write(prisma, { ...old, refreshToken, refreshExpiresAt: refreshExpiresAt.toISOString() }, secret);
}

export async function deleteEbayCredentials(prisma: PrismaClient): Promise<void> {
  await prisma.integrationSecret.deleteMany({ where: { key: KEY } });
  clearAccessTokenCache();
}

export function statusOf(c: EbayCredentials | null, now: Date = new Date()): EbayStatus {
  if (!c) return { state: "nicht_eingerichtet", appId: mask(null), certId: mask(null), ruName: mask(null), refreshExpiresAt: null };
  let state: EbayStatus["state"] = "schluessel_da";
  if (c.refreshToken) {
    const exp = c.refreshExpiresAt ? new Date(c.refreshExpiresAt) : null;
    state = exp && exp.getTime() <= now.getTime() ? "abgelaufen" : "verbunden";
  }
  return { state, appId: mask(c.appId), certId: mask(c.certId), ruName: mask(c.ruName), refreshExpiresAt: c.refreshExpiresAt ?? null };
}

// Access-Token (gilt 2 Stunden) nur im Speicher, nie in der Datenbank.
let cache: { token: string; expiresAt: number } | null = null;

/** Gibt das Token nur zurueck, solange mindestens eine Minute Restlaufzeit bleibt. */
export function getCachedAccessToken(now: number = Date.now()): string | null {
  return cache && cache.expiresAt - 60_000 > now ? cache.token : null;
}
export function setCachedAccessToken(token: string, expiresInSeconds: number, now: number = Date.now()): void {
  cache = { token, expiresAt: now + expiresInSeconds * 1000 };
}
export function clearAccessTokenCache(): void {
  cache = null;
}
