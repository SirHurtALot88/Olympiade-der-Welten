import { createHmac, timingSafeEqual } from "node:crypto";

import { getAuthUserConfig, getSessionSecret, isAuthEnabled, type AuthUserConfig, type AuthUsername } from "@/lib/auth/config";
import { sitzungsMerkmal, zugang } from "@/lib/auth/zugaenge";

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
  /** Bindet die Sitzung an das geltende Passwort (`sitzungsMerkmal`, lib/auth/zugaenge.ts). */
  k: string;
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
function bindung(username: AuthUsername, secret: string): string | null {
  const merkmal = sitzungsMerkmal(username);
  return merkmal === null ? null : sign(`zugang:${username}:${merkmal}`, secret);
}

export function createSessionCookieValue(username: AuthUsername): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const now = Date.now();
  // Ohne geltendes Passwort entsteht ein Cookie, das `verifySession` nie annimmt.
  const payload: SessionPayload = { username, iat: now, exp: now + SESSION_TTL_MS, k: bindung(username, secret) ?? "" };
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
  // Außer Chris gilt ohne eigenes Passwort keine Sitzung; jeder Passwortwechsel beendet die Sitzungen von vorher.
  if (user && payload.k !== (bindung(user.username, secret) ?? null)) return null;
  return user;
}

/**
 * Kurzlebiger Schein nach der Anmeldung mit dem Startpasswort: erlaubt nur, das eigene Passwort festzulegen. Er ist keine
 * Sitzung (eigener Cookie-Name, eigene Signatur) und gilt nur, solange genau dieses Fenster offen ist.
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
  return user && zugang(user.username).fenster?.nr === payload.nr ? { user, nr: payload.nr } : null;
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
      try {
        return decodeURIComponent(part.slice(separatorIndex + 1).trim());
      } catch {
        return null;
      }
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
