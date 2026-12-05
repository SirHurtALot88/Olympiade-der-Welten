import type { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import {
  clearAccessTokenCache,
  getCachedAccessToken,
  loadEbayCredentials,
  saveRefreshToken,
  setCachedAccessToken,
  type EbayCredentials,
} from "./credentials";

/** eBay-Anmeldung (OAuth, Authorization Code Grant), Produktionsumgebung. */

export const EBAY_AUTH_URL = "https://auth.ebay.com/oauth2/authorize";
export const EBAY_TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";

/**
 * Berechtigungen, die LEC anfordert. Gelesen wird zuerst; die Schreibrechte (Marketing, Inventory)
 * werden mit angefordert, aber erst nach zwei Wochen Lesen ohne Abweichung benutzt.
 */
export const EBAY_SCOPES = [
  "https://api.ebay.com/oauth/api_scope", // Grundrecht (Trading-Aufrufe wie GetMyeBaySelling)
  "https://api.ebay.com/oauth/api_scope/sell.marketing", // Anzeigenberichte, Anzeigensatz, Aktionen (T3, T6 bis T9)
  "https://api.ebay.com/oauth/api_scope/sell.analytics.readonly", // Traffic je Angebot (T2)
  "https://api.ebay.com/oauth/api_scope/sell.finances", // Gebuehren je Bestellung, Auszahlungen (T4)
  "https://api.ebay.com/oauth/api_scope/sell.inventory", // nur Recommendation und Preis (T5, T10), nie Bestand
  "https://api.ebay.com/oauth/api_scope/sell.account.readonly", // Konto- und Programmdaten, lesend
  "https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly", // Bestellungen lesen (Notweg nach Billbee-Abschaltung)
  "https://api.ebay.com/oauth/api_scope/commerce.notification.subscription", // Meldungen wie ItemRevised abonnieren (T10)
] as const;

export class EbayError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;

/** Anmelde-Adresse. `redirect_uri` ist bei eBay der RuName, keine Adresse. */
export function buildAuthUrl(ruName: string, appId: string, state: string): string {
  const p = new URLSearchParams({
    client_id: appId,
    response_type: "code",
    redirect_uri: ruName,
    scope: EBAY_SCOPES.join(" "),
    state,
  });
  return `${EBAY_AUTH_URL}?${p.toString()}`;
}

export function newState(): string {
  return randomBytes(24).toString("hex");
}

// ---- state gegen CSRF: kurzlebig in AppSetting ----
const STATE_KEY = "ebay.oauthState";
export const STATE_TTL_MS = 15 * 60_000;

export async function rememberState(prisma: PrismaClient, state: string, now: Date = new Date()): Promise<void> {
  const value = JSON.stringify({ state, at: now.toISOString() });
  await prisma.appSetting.upsert({ where: { key: STATE_KEY }, create: { key: STATE_KEY, value }, update: { value } });
}

/** Prueft und verbraucht den state (einmalig, hoechstens 15 Minuten alt). */
export async function consumeState(prisma: PrismaClient, state: string | null, now: Date = new Date()): Promise<boolean> {
  const row = await prisma.appSetting.findUnique({ where: { key: STATE_KEY } });
  await prisma.appSetting.deleteMany({ where: { key: STATE_KEY } });
  if (!row || !state) return false;
  try {
    const s = JSON.parse(row.value) as { state: string; at: string };
    return s.state === state && now.getTime() - new Date(s.at).getTime() <= STATE_TTL_MS;
  } catch {
    return false;
  }
}

// ---- Token ----
function basicAuth(c: Pick<EbayCredentials, "appId" | "certId">): string {
  return `Basic ${Buffer.from(`${c.appId}:${c.certId}`).toString("base64")}`;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
  error?: string;
  error_description?: string;
}

/** Deutsche Meldung zu einer Fehlantwort des Token-Endpunkts. */
export function tokenErrorMessage(status: number, body: { error?: string; error_description?: string } | null): string {
  const e = body?.error;
  const d = body?.error_description ? ` (${body.error_description})` : "";
  if (e === "invalid_client" || status === 401)
    return `eBay lehnt App-ID oder Cert-ID ab (${status}). Prüfe, ob die Produktions-Schlüssel (nicht Sandbox) vollständig und ohne Leerzeichen eingetragen sind${d}.`;
  if (e === "invalid_grant")
    return `eBay lehnt den Anmeldecode oder das gespeicherte Token ab. Der Code gilt nur wenige Minuten und nur einmal; das Token ist eventuell abgelaufen oder widerrufen. Bitte neu mit eBay verbinden${d}.`;
  if (e === "invalid_scope") return `eBay lehnt eine der angeforderten Berechtigungen ab. Ist das Entwicklerkonto für Produktion freigeschaltet${d}?`;
  if (status === 400) return `eBay hat die Anfrage abgelehnt (400)${d}. Prüfe den RuName.`;
  if (status >= 500) return `eBay ist gerade nicht erreichbar (${status}). Später noch einmal versuchen.`;
  return `eBay antwortet mit Fehler ${status}${d}.`;
}

async function postToken(creds: EbayCredentials, form: Record<string, string>, fetchFn: FetchFn): Promise<TokenResponse> {
  let res: Response;
  try {
    res = await fetchFn(EBAY_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: basicAuth(creds) },
      body: new URLSearchParams(form).toString(),
    });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
  }
  let body: TokenResponse | null = null;
  try {
    body = (await res.json()) as TokenResponse;
  } catch {
    body = null;
  }
  if (!res.ok || !body?.access_token) throw new EbayError(tokenErrorMessage(res.status, body), res.status);
  return body;
}

/** Code aus der Anmeldung gegen Access- und Refresh-Token tauschen und das Refresh-Token speichern. */
export async function exchangeCode(prisma: PrismaClient, code: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<void> {
  const creds = await loadEbayCredentials(prisma);
  if (!creds) throw new EbayError("App-ID, Cert-ID und RuName sind noch nicht gespeichert.");
  const t = await postToken(creds, { grant_type: "authorization_code", code, redirect_uri: creds.ruName }, fetchFn);
  if (!t.refresh_token) throw new EbayError("eBay hat kein Refresh-Token geliefert. Bitte neu verbinden.");
  // eBay nennt etwa 47 Mio. Sekunden (rund 18 Monate); fehlt die Angabe, rechnen wir vorsichtig mit 17 Monaten.
  const refreshSeconds = t.refresh_token_expires_in ?? 17 * 30 * 86400;
  await saveRefreshToken(prisma, t.refresh_token, new Date(now.getTime() + refreshSeconds * 1000));
  setCachedAccessToken(t.access_token!, t.expires_in ?? 7200, now.getTime());
}

/** Gueltiges Access-Token: aus dem Speicher oder per Refresh-Token neu geholt (2 Stunden gueltig). */
export async function getAccessToken(prisma: PrismaClient, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<string> {
  const cached = getCachedAccessToken(now.getTime());
  if (cached) return cached;
  const creds = await loadEbayCredentials(prisma);
  if (!creds) throw new EbayError("eBay ist noch nicht eingerichtet (App-ID, Cert-ID, RuName).");
  if (!creds.refreshToken) throw new EbayError("Noch nicht mit eBay verbunden. Erst „Mit eBay verbinden“ drücken.");
  if (creds.refreshExpiresAt && new Date(creds.refreshExpiresAt).getTime() <= now.getTime())
    throw new EbayError("Die eBay-Anmeldung ist abgelaufen. Bitte neu mit eBay verbinden.");
  let t: TokenResponse;
  try {
    t = await postToken(creds, { grant_type: "refresh_token", refresh_token: creds.refreshToken, scope: EBAY_SCOPES.join(" ") }, fetchFn);
  } catch (e) {
    clearAccessTokenCache();
    throw e;
  }
  setCachedAccessToken(t.access_token!, t.expires_in ?? 7200, now.getTime());
  return t.access_token!;
}
