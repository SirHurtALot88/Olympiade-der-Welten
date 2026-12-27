import { createHash, createPrivateKey, sign, type KeyObject } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { decryptJson, encryptJson, MissingSecretError } from "@/lib/billbee/credentials";
import { loadEbayCredentials } from "./credentials";
import { EBAY_TOKEN_URL, EbayError } from "./oauth";

/**
 * eBay verlangt fuer die Finances-API bei EU/UK-Verkaeufern signierte Anfragen (RFC 9421, Ed25519).
 * Schluesselpaar ueber die Key-Management-API (POST /developer/key_management/v1/signing_key), der private
 * Schluessel liegt verschluesselt in `IntegrationSecret` (Schluessel "ebay.signing"), nie im Repo, in Logs
 * oder in einer Lese-Route. Nur die Finanz-Abrufe werden signiert; Preise, Anzeigen und Abgleich bleiben unberuehrt.
 */

const SIGN_KEY = "ebay.signing";
const KEY_MGMT_URL = "https://apiz.ebay.com/developer/key_management/v1/signing_key";
const APP_SCOPE = "https://api.ebay.com/oauth/api_scope";

type FetchFn = typeof fetch;

export interface SignierSchluessel {
  signingKeyId: string;
  /** Oeffentlicher Schluessel als JWE, Wert des Headers x-ebay-signature-key. */
  jwe: string;
  /** Privater Schluessel als PEM oder base64 (PKCS#8). */
  privateKey: string;
}

/** Liest den privaten Schluessel: PEM, sonst base64-kodiertes DER (PKCS#8). */
export function ladePrivatenSchluessel(text: string): KeyObject {
  const t = text.trim();
  if (t.startsWith("-----BEGIN")) return createPrivateKey(t);
  return createPrivateKey({ key: Buffer.from(t, "base64"), format: "der", type: "pkcs8" });
}

/** Baut die drei Signatur-Header fuer eine Anfrage (RFC 9421, Komponenten wie in der eBay-Doku). */
/**
 * Varianten für Abfragen mit Query (eBay-Fehler 215122 bei der ersten Fassung):
 * - pfadUndQuery: @path = Pfad, Query als eigene Komponente @query (Standard)
 * - pfadMitQuery: @path = Pfad plus Query, ohne @query
 * - ohneQuery: Query nicht signiert, nur Pfad (wie in eBays Beispielen)
 */
export type SignierVariante = "pfadUndQuery" | "pfadMitQuery" | "ohneQuery";

export function signiereAnfrage(
  schluessel: SignierSchluessel,
  opts: { method: string; url: string; created?: number; body?: string; variante?: SignierVariante }
): Record<string, string> {
  const u = new URL(opts.url);
  const created = opts.created ?? Math.floor(Date.now() / 1000);
  const mitDigest = opts.body !== undefined && opts.body.length > 0;
  const variante = opts.variante ?? "pfadUndQuery";
  const mitQuery = u.search.length > 1 && variante === "pfadUndQuery";
  const komponenten = [...(mitDigest ? ["content-digest"] : []), "x-ebay-signature-key", "@method", "@path", ...(mitQuery ? ["@query"] : []), "@authority"];
  const liste = `(${komponenten.map((k) => `"${k}"`).join(" ")});created=${created}`;
  const zeilen: string[] = [];
  const headers: Record<string, string> = { "x-ebay-signature-key": schluessel.jwe };
  if (mitDigest) {
    const digest = createHash("sha256").update(opts.body!, "utf8").digest("base64");
    headers["Content-Digest"] = `sha-256=:${digest}:`;
    zeilen.push(`"content-digest": sha-256=:${digest}:`);
  }
  zeilen.push(`"x-ebay-signature-key": ${schluessel.jwe}`);
  zeilen.push(`"@method": ${opts.method.toUpperCase()}`);
  zeilen.push(`"@path": ${variante === "pfadMitQuery" ? u.pathname + u.search : u.pathname}`);
  if (mitQuery) zeilen.push(`"@query": ${u.search}`);
  zeilen.push(`"@authority": ${u.host}`);
  zeilen.push(`"@signature-params": ${liste}`);
  const base = Buffer.from(zeilen.join("\n"), "utf8");
  const sig = sign(null, base, ladePrivatenSchluessel(schluessel.privateKey)).toString("base64");
  headers["Signature-Input"] = `sig1=${liste}`;
  headers["Signature"] = `sig1=:${sig}:`;
  return headers;
}

/** Erzeugt ein neues Schluesselpaar bei eBay (App-Token, Scope api_scope). */
export async function erzeugeSchluessel(prisma: PrismaClient, fetchFn: FetchFn = fetch): Promise<SignierSchluessel> {
  const creds = await loadEbayCredentials(prisma);
  if (!creds) throw new EbayError("eBay ist noch nicht eingerichtet (App-ID, Cert-ID, RuName).");
  const basic = Buffer.from(`${creds.appId}:${creds.certId}`).toString("base64");
  const tokenRes = await fetchFn(EBAY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: APP_SCOPE }).toString(),
  });
  const tok = (await tokenRes.json().catch(() => null)) as { access_token?: string } | null;
  if (!tokenRes.ok || !tok?.access_token) throw new EbayError(`eBay-App-Token: HTTP ${tokenRes.status}`);
  const res = await fetchFn(KEY_MGMT_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ signingKeyCipher: "ED25519" }),
  });
  const body = (await res.json().catch(() => null)) as { signingKeyId?: string; jwe?: string; privateKey?: string } | null;
  if (!res.ok || !body?.signingKeyId || !body.jwe || !body.privateKey) throw new EbayError(`eBay-Signaturschluessel: HTTP ${res.status}`);
  return { signingKeyId: body.signingKeyId, jwe: body.jwe, privateKey: body.privateKey };
}

/** Liest den gespeicherten Schluessel; fehlt er, wird einer erzeugt und verschluesselt abgelegt. */
export async function ladeOderErzeugeSchluessel(prisma: PrismaClient, secret: string | undefined = process.env.LEC_AUTH_SECRET, fetchFn: FetchFn = fetch): Promise<SignierSchluessel> {
  if (!secret) throw new MissingSecretError();
  const row = await prisma.integrationSecret.findUnique({ where: { key: SIGN_KEY } });
  if (row) {
    const s = decryptJson<SignierSchluessel>(row.value, secret);
    if (s?.jwe && s.privateKey && s.signingKeyId) return s;
  }
  const neu = await erzeugeSchluessel(prisma, fetchFn);
  const value = encryptJson(neu, secret);
  await prisma.integrationSecret.upsert({ where: { key: SIGN_KEY }, create: { key: SIGN_KEY, value }, update: { value } });
  return neu;
}
