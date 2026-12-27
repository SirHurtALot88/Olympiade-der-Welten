import { createHmac, timingSafeEqual } from "node:crypto";

import { getAuthUserConfig, getSessionSecret, isAuthEnabled, type AuthUserConfig, type AuthUsername } from "@/lib/auth/config";
import { MIT_BISHERIGEM_PASSWORT, mussEigenesFestlegen, zugang } from "@/lib/auth/zugaenge";

/**
 * Reine Cookie-/Signatur-Logik ohne next/headers-Abhaengigkeit. WICHTIG: diese
 * Datei darf NICHT `next/headers` importieren - sie wird auch vom
 * socket.io-Handshake in lib/socket/server.ts genutzt, der ueber server.ts
 * (custom Node server) VOR der Next.js-App-Initialisierung geladen wird.
 * Ein next/headers-Import an dieser Stelle wirft zur Modul-Ladezeit
 * "Invariant: AsyncLocalStorage accessed in runtime where it is not available",
 * weil Next.js' interner AsyncLocalStorage-Kontext dann noch nicht bereitsteht.
 */

export const SESSION_COOKIE_NAME = "oly_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 Tage

type SessionPayload = {
  username: AuthUsername;
  iat: number;
  exp: number;
  /** Stand des Zugangs, nur bei eigenem Passwort (lib/auth/zugaenge.ts). */
  v?: number;
};

export const FESTLEGEN_COOKIE_NAME = "oly_festlegen";
export const FESTLEGEN_TTL_MS = 15 * 60 * 1000;

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function sign(payloadBase64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadBase64).digest("base64url");
}

/**
 * Baut den Cookie-Wert "payload.signature". Gibt null zurueck, wenn kein Secret
 * verfuegbar ist (z. B. Produktion ohne OLY_AUTH_SECRET) - fail closed.
 */
export function createSessionCookieValue(username: AuthUsername): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const now = Date.now();
  const payload: SessionPayload = { username, iat: now, exp: now + SESSION_TTL_MS };
  const eigener = zugang(username);
  if (eigener.eigenes) payload.v = eigener.stand;
  const payloadBase64 = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(payloadBase64, secret);
  return `${payloadBase64}.${signature}`;
}

/**
 * Prueft eine Session (Signatur + Ablauf) und gibt den Benutzer zurueck, oder null.
 */
export function verifySession(cookieValue: string | null | undefined): AuthUserConfig | null {
  if (!cookieValue) {
    return null;
  }

  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const separatorIndex = cookieValue.lastIndexOf(".");
  if (separatorIndex <= 0) {
    return null;
  }

  const payloadBase64 = cookieValue.slice(0, separatorIndex);
  const signature = cookieValue.slice(separatorIndex + 1);
  const expectedSignature = sign(payloadBase64, secret);

  const signatureBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  if (signatureBuffer.length !== expectedBuffer.length || !timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  let payload: SessionPayload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadBase64)) as SessionPayload;
  } catch {
    return null;
  }

  if (!payload || typeof payload.exp !== "number" || Date.now() > payload.exp) {
    return null;
  }

  const user = getAuthUserConfig(payload.username);
  if (user) {
    // Sitzungen von vor dem (neuen) eigenen Passwort enden hier.
    const eigener = zugang(user.username);
    if (eigener.eigenes && payload.v !== eigener.stand) return null;
  }
  return user;
}

/**
 * Kurzlebiger Schein nach der Anmeldung mit Start- oder bisherigem Passwort: erlaubt nur, das eigene Passwort festzulegen. Er ist keine
 * Sitzung (eigener Cookie-Name, eigene Signatur) und gilt nur, solange genau dieses Fenster offen ist bzw. noch kein
 * eigenes Passwort besteht.
 */
export function createFestlegeSchein(username: AuthUsername, nr: string): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payloadBase64 = base64UrlEncode(JSON.stringify({ username, nr, exp: Date.now() + FESTLEGEN_TTL_MS }));
  return `${payloadBase64}.${sign(`festlegen:${payloadBase64}`, secret)}`;
}

export function verifyFestlegeSchein(wert: string | null | undefined): { user: AuthUserConfig; nr: string } | null {
  const secret = getSessionSecret();
  const [payloadBase64, signatur] = wert?.split(".") ?? [];
  if (!secret || !payloadBase64 || !signatur) return null;
  const erwartet = Buffer.from(sign(`festlegen:${payloadBase64}`, secret), "utf8");
  const bekommen = Buffer.from(signatur, "utf8");
  if (erwartet.length !== bekommen.length || !timingSafeEqual(erwartet, bekommen)) return null;
  const payload = JSON.parse(base64UrlDecode(payloadBase64)) as { username?: string; nr?: string; exp?: number };
  if (typeof payload.exp !== "number" || Date.now() > payload.exp || typeof payload.nr !== "string") return null;
  const user = getAuthUserConfig(payload.username);
  if (!user) return null;
  const gilt = payload.nr === MIT_BISHERIGEM_PASSWORT ? mussEigenesFestlegen(user.username) : zugang(user.username).fenster?.nr === payload.nr;
  return gilt ? { user, nr: payload.nr } : null;
}

export function extractSessionCookieFromHeader(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }
    const name = part.slice(0, separatorIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(separatorIndex + 1).trim());
    }
  }

  return null;
}

/**
 * Wie getSessionUser() in lib/auth/session.ts, aber fuer Kontexte ohne
 * next/headers (z. B. den socket.io-Handshake). Gibt bei deaktiviertem Login
 * (isAuthEnabled() === false) immer null zurueck, damit sich der Auth-OFF-Pfad
 * nicht aendert.
 */
export function getSessionUserFromCookieHeader(cookieHeader: string | null | undefined): AuthUserConfig | null {
  if (!isAuthEnabled()) {
    return null;
  }

  return verifySession(extractSessionCookieFromHeader(cookieHeader));
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}
