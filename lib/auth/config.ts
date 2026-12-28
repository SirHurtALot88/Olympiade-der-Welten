import { timingSafeEqual } from "node:crypto";

import { kontoMitEigenemPasswort, pruefeEigenesPasswort, verwerfeErsetztes, zugang } from "@/lib/auth/zugaenge";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";

/**
 * Phase-1-Login: feste Benutzer (Chris, Franky und seit 18.11. Ramona). Kein Benutzerregister,
 * keine Registrierung - nur die Personen, die dieses Spiel gemeinsam spielen.
 *
 * EIN WEITERER BENUTZER = EIN EINTRAG in `AUTH_USERS` (plus `OLY_USER_<NAME>_PASSWORD` in
 * deploy/hetzner/docker-compose.yml, .env.example und README). Benutzerliste, Login-Auswahl und
 * Passwort-Variable leiten sich daraus ab — es gibt keine zweite Stelle mit "zwei Benutzern".
 *
 * WICHTIG: Solange OLY_AUTH_ENABLED nicht gesetzt ist, greift keiner dieser Werte -
 * die App verhaelt sich exakt wie vorher (siehe isAuthEnabled()).
 */
export const AUTH_USERNAMES = ["chris", "franky", "ramona"] as const;

export type AuthUsername = (typeof AUTH_USERNAMES)[number];

export type AuthUserConfig = {
  username: AuthUsername;
  /** Anzeigename fuer die deutsche UI. */
  displayName: string;
  /** Stabile Owner-ID fuer das Team-Control-System (siehe lib/foundation/team-control-settings.ts). */
  ownerId: string;
};

export const AUTH_USERS: Record<AuthUsername, AuthUserConfig> = {
  chris: {
    username: "chris",
    displayName: "Chris",
    ownerId: DEFAULT_ACTIVE_OWNER_ID,
  },
  franky: {
    username: "franky",
    displayName: "Franky",
    ownerId: FRANKY_OWNER_ID,
  },
  // Chris, 18.11.: „Eigener Login für Ramona, mit denselben Rechten wie Franky“. Eigener Besitzer,
  // ihre Teams laufen standardmaessig in der Halbautomatik (lib/foundation/team-delegation.ts).
  ramona: {
    username: "ramona",
    displayName: "Ramona",
    ownerId: RAMONA_OWNER_ID,
  },
};

function isKnownUsername(value: string): value is AuthUsername {
  return (AUTH_USERNAMES as readonly string[]).includes(value);
}

/** Name der Passwort-Variable je Benutzer: `OLY_USER_<NAME>_PASSWORD`. */
export function authPasswordEnvVarName(username: AuthUsername): string {
  return `OLY_USER_${username.toUpperCase()}_PASSWORD`;
}

export function getAuthUserConfig(username: string | null | undefined): AuthUserConfig | null {
  if (!username) {
    return null;
  }
  const normalized = username.trim().toLowerCase();
  return isKnownUsername(normalized) ? AUTH_USERS[normalized] : null;
}

function isProduction() {
  return process.env.NODE_ENV === "production";
}

/**
 * Phase-1-Login ist standardmaessig AUS. Nur wenn OLY_AUTH_ENABLED="1" gesetzt ist,
 * wird die Login-Pflicht, die Route-Absicherung und die Identitaets-Verdrahtung aktiv.
 * Bei jedem anderen Wert (oder fehlender Variable) bleibt die App exakt wie vorher.
 */
export function isAuthEnabled(): boolean {
  return process.env.OLY_AUTH_ENABLED === "1";
}

const DEV_FALLBACK_SESSION_SECRET = "oly-dev-only-session-secret-do-not-use-in-production";

function getConfiguredPassword(username: AuthUsername): string | null {
  const configured = process.env[authPasswordEnvVarName(username)];
  if (configured && configured.length > 0) {
    return configured;
  }

  if (!isProduction()) {
    // Nur ausserhalb der Produktion: das Passwort ist der Benutzername (wie bisher fuer Chris/Franky).
    return username;
  }

  // Fail closed: in production, without a configured password there is no login.
  return null;
}

/**
 * Liefert das Session-Secret. In Produktion ist OLY_AUTH_SECRET zwingend gesetzt -
 * fehlt es, schlaegt jede Session-Erstellung/-Pruefung fehl (fail closed), statt
 * ein Default-Secret zu verwenden.
 */
export function getSessionSecret(): string | null {
  const configured = process.env.OLY_AUTH_SECRET;
  if (configured && configured.length > 0) {
    return configured;
  }

  if (!isProduction()) {
    return DEV_FALLBACK_SESSION_SECRET;
  }

  return null;
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, "utf8");
  const bufferB = Buffer.from(b, "utf8");
  if (bufferA.length !== bufferB.length) {
    // Still run a comparison of equal-length buffers so failure timing does not
    // trivially leak the expected password length.
    timingSafeEqual(bufferA, bufferA);
    return false;
  }
  return timingSafeEqual(bufferA, bufferB);
}

/**
 * Prueft Benutzername + Passwort gegen die konfigurierten Werte. Nutzt einen
 * zeitkonstanten Vergleich, damit die Antwortzeit das Passwort nicht verraet.
 * Gibt bei fehlender Konfiguration in Produktion immer false zurueck (fail closed).
 * Alle ausser Chris kommen nur mit ihrem eigenen Passwort hinein (lib/auth/zugaenge.ts), nie mit dem aus der Konfiguration
 * und nie mit einem Startpasswort. Chris nimmt das aus der Konfiguration nur, solange er kein eigenes gesetzt hat.
 */
export function verifyCredentials(username: string, password: string): AuthUserConfig | null {
  const user = getAuthUserConfig(username);
  if (!user) {
    return null;
  }

  const eigener = zugang(user.username);
  if (eigener.gestoert) return null;
  if (eigener.eigenes || kontoMitEigenemPasswort(user.username)) {
    return pruefeEigenesPasswort(user.username, password ?? "") ? user : null;
  }

  if (!istKonfiguriertesPasswort(user.username, password)) return null;
  verwerfeErsetztes(user.username);
  return user;
}

/** Das Passwort aus der Konfiguration. Gilt nur noch für Chris ohne eigenes; sonst dient es dazu, es als neues abzulehnen. */
export function istKonfiguriertesPasswort(username: AuthUsername, password: string): boolean {
  const expectedPassword = getConfiguredPassword(username);
  return Boolean(expectedPassword) && constantTimeStringEqual(password ?? "", expectedPassword!);
}
