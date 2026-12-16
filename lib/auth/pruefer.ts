import { createHash, timingSafeEqual } from "node:crypto";

import type { AuthUserConfig } from "@/lib/auth/config";
import { agentTokenGueltig } from "@/lib/auth/pruefer-tokens";

/**
 * PRUEFER-ZUGANG (16.12., Chris): Agenten sollen Bilder direkt von der Live-Seite machen, ohne die App selbst zu bauen.
 *
 * Der Pruefer ist KEIN Benutzer mit Passwort und kein Konto im Login. Er ist ein Bearer-Token: der Server liest `OLY_PRUEFER_TOKEN`
 * (deploy/hetzner/.env, durchgereicht in docker-compose.yml); eine Anfrage mit `Authorization: Bearer <genau dieser Token>` gilt als
 * Pruefer-Sitzung. Den Token haengt der Agent-Proxy der Cloud-Umgebung als Netzwerk-Secret selbst an jede Anfrage an die Live-Seite,
 * der Agent sieht ihn nie. Ohne gesetzte Variable (oder bei weniger als 32 Zeichen) ist der Pruefer AUS (fail closed).
 *
 * Rechte: nur Lesen. `proxy.ts` lehnt jede API-Anfrage ausser GET/HEAD/OPTIONS fuer den Pruefer ab; zusaetzlich ist er kein Besitzer
 * eines Teams und kein Manager (`PRUEFER_OWNER_ID` besitzt nichts), `resolveAuthoritativeWriteOwnerId` liefert fuer ihn diese Kennung.
 * Gelesen wird mit Chris' Sicht (`DEFAULT_ACTIVE_OWNER_ID`), damit Sichtpruefungen am aktuellen Spielstand wie bei Chris aussehen.
 * Ein Passwort-Login als „pruefer“ gibt es nicht (`AUTH_USERNAMES` kennt ihn nicht). Cookie-Sitzung einer echten Person hat Vorrang.
 */
export const PRUEFER_OWNER_ID = "pruefer_nur_lesen";
export const PRUEFER_TOKEN_MIN_LAENGE = 32;

/** Sitzungsbenutzer des Pruefers; bewusst kein `AuthUserConfig`, damit er nie in Passwort-Login oder Cookie-Erzeugung landet. */
export type PrueferUser = Omit<AuthUserConfig, "username"> & { username: "pruefer" };

export const PRUEFER_USER: PrueferUser = {
  username: "pruefer",
  displayName: "Prüfer",
  ownerId: PRUEFER_OWNER_ID,
};

const LESE_METHODEN = new Set(["GET", "HEAD", "OPTIONS"]);

function hash(wert: string): Buffer {
  return createHash("sha256").update(wert, "utf8").digest();
}

/**
 * Zeitkonstanter Vergleich (ueber SHA-256, damit auch die Laenge nichts verraet). Zwei Wege, beide nur Lesen:
 * (1) `OLY_PRUEFER_TOKEN` aus der .env, (2) in den Einstellungen erzeugte `olyagent_…`-Tokens (`lib/auth/pruefer-tokens.ts`, nur Hash gespeichert).
 * Bearer-Schluesselwort ohne Beachtung der Gross-/Kleinschreibung, Leerzeichen und Zeilenumbrueche am Rand des Tokens werden abgeschnitten.
 */
export function pruefTokenGueltig(authorization: string | null | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!authorization) return false;
  const treffer = /^\s*Bearer\s+(\S+)\s*$/i.exec(authorization);
  if (!treffer) return false;
  const vorgelegt = treffer[1];
  const erwartet = env.OLY_PRUEFER_TOKEN?.trim();
  if (erwartet && erwartet.length >= PRUEFER_TOKEN_MIN_LAENGE && timingSafeEqual(hash(vorgelegt), hash(erwartet))) return true;
  return agentTokenGueltig(vorgelegt, env);
}

export function pruefMethodeErlaubt(method: string): boolean {
  return LESE_METHODEN.has(method.toUpperCase());
}

export function istPruefer(user: { username: string } | null | undefined): user is PrueferUser {
  return user?.username === "pruefer";
}
