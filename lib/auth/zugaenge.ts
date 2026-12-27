import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { AuthUsername } from "@/lib/auth/config";

/**
 * EIGENE PASSWÖRTER (Chris, 27.12.): „Mach 1234 erstmal sie soll es ja selbst festlegen“, „Bei franky ebenso für den nächsten
 * login“, „Und beide müssen sich mit Mail registrieren für recovery“.
 *
 * Franky und Ramona melden sich einmal mit dem Startpasswort (`OLY_STARTPASSWORT`) an und müssen dann ein eigenes Passwort samt
 * Mail-Adresse festlegen; vorher gibt es keine Sitzung. Danach gilt weder das Startpasswort noch das alte Passwort aus der
 * `.env`. Chris meldet sich wie bisher an.
 *
 * Ablage: `zugaenge.json` neben der SQLite-Datei (Volume `oly-data`), wie `pruefer-tokens.json` bewusst NICHT im Spielstand:
 * Spiegel (`live-save`) und Zurückspielen dürfen Zugänge weder verbreiten noch löschen. Gespeichert wird nur der scrypt-Hash,
 * nie der Klartext. Es gibt keinen Umstell-Schritt beim Start: „noch kein eigenes Passwort“ heißt Startpasswort, ein Neustart
 * schreibt nichts und kann deshalb nie ein selbst gewähltes Passwort zurücksetzen. Ist die Datei beschädigt, kommt für diese
 * beiden niemand hinein (statt wieder mit dem Startpasswort).
 *
 * Rückweg: `OLY_STARTPASSWORT=aus` (oder leer ohne compose) → alles wie vorher, Passwörter aus der `.env`.
 */
export const KONTEN_MIT_EIGENEM_PASSWORT = ["franky", "ramona"] as const satisfies readonly AuthUsername[];

export const PASSWORT_MIN_LAENGE = 8;
const PASSWORT_MAX_LAENGE = 200;
const MAIL_MAX_LAENGE = 254;
const DATEI_NAME = "zugaenge.json";
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

type Konto = { hash?: string; email?: string; stand: number; geaendertAm: string };
type Konten = Partial<Record<AuthUsername, Konto>>;

/** `stand` steigt bei jedem Festlegen und Zurücksetzen; Sitzungen mit älterem Stand gelten nicht mehr. */
export type ZugangStand = { art: "eigenes" | "start" | "gestoert"; stand: number };

export function startPasswort(env: NodeJS.ProcessEnv = process.env): string | null {
  const wert = env.OLY_STARTPASSWORT?.trim();
  return wert && wert !== "aus" ? wert : null;
}

export function brauchtEigenesPasswort(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): boolean {
  return startPasswort(env) != null && (KONTEN_MIT_EIGENEM_PASSWORT as readonly string[]).includes(username);
}

export function zugangsDatei(env: NodeJS.ProcessEnv = process.env): string {
  if (env.OLY_ZUGAENGE_PATH) return env.OLY_ZUGAENGE_PATH;
  if (env.OLY_APP_SQLITE_PATH) return path.join(path.dirname(env.OLY_APP_SQLITE_PATH), DATEI_NAME);
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence", DATEI_NAME);
}

/** `null`: Datei vorhanden, aber nicht lesbar oder kaputt. Fehlt sie, ist noch niemand eingerichtet. */
function lies(env: NodeJS.ProcessEnv): Konten | null {
  let roh: string;
  try {
    roh = fs.readFileSync(zugangsDatei(env), "utf8");
  } catch (fehler) {
    return (fehler as NodeJS.ErrnoException).code === "ENOENT" ? {} : null;
  }
  try {
    const konten = (JSON.parse(roh) as { konten?: unknown }).konten;
    return konten && typeof konten === "object" && !Array.isArray(konten) ? (konten as Konten) : null;
  } catch {
    return null;
  }
}

function schreibe(konten: Konten, env: NodeJS.ProcessEnv) {
  const datei = zugangsDatei(env);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const temp = `${datei}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify({ konten }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, datei);
}

export function zugangStand(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): ZugangStand {
  const konten = lies(env);
  if (!konten) return { art: "gestoert", stand: 0 };
  const konto = konten[username];
  return { art: konto?.hash ? "eigenes" : "start", stand: konto?.stand ?? 0 };
}

function gleich(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

function hashe(passwort: string): string {
  const salz = randomBytes(16);
  const hash = scryptSync(passwort.normalize("NFC"), salz, 32, SCRYPT);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salz.toString("base64url"), hash.toString("base64url")].join("$");
}

export function pruefeEigenesPasswort(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const [art, N, r, p, salz, hash] = lies(env)?.[username]?.hash?.split("$") ?? [];
  if (art !== "scrypt" || !salz || !hash) return false;
  const erwartet = Buffer.from(hash, "base64url");
  const bekommen = scryptSync(passwort.normalize("NFC"), Buffer.from(salz, "base64url"), erwartet.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return gleich(erwartet, bekommen);
}

/** `true`: dieses Konto wartet noch auf sein eigenes Passwort und das Startpasswort stimmt. */
export function istStartAnmeldung(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const start = startPasswort(env);
  if (!start || !brauchtEigenesPasswort(username, env) || zugangStand(username, env).art !== "start") return false;
  return gleich(Buffer.from(passwort, "utf8"), Buffer.from(start, "utf8"));
}

export function neuesPasswortFehler(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): string | null {
  if (passwort.length < PASSWORT_MIN_LAENGE) return `Das Passwort braucht mindestens ${PASSWORT_MIN_LAENGE} Zeichen.`;
  if (passwort.length > PASSWORT_MAX_LAENGE) return "Das Passwort ist zu lang.";
  const klein = passwort.trim().toLowerCase();
  if (klein === username || klein === startPasswort(env)?.toLowerCase()) return "Bitte wähle ein anderes Passwort.";
  return null;
}

export function mailFehler(email: string): string | null {
  const wert = email.trim();
  return wert.length <= MAIL_MAX_LAENGE && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(wert) ? null : "Bitte gib eine gültige Mail-Adresse an.";
}

/**
 * Speichert Passwort und Mail. `erwarteterStand` macht den Schritt einmalig: hat inzwischen jemand anders festgelegt oder
 * Chris zurückgesetzt, passiert nichts. Prüfen und Schreiben laufen ohne `await`, also ohne Lücke dazwischen.
 */
export function legeZugangFest(
  username: AuthUsername,
  passwort: string,
  email: string,
  erwarteterStand: number,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const hash = hashe(passwort);
  const konten = lies(env);
  if (!konten) return false;
  const konto = konten[username];
  if (konto?.hash || (konto?.stand ?? 0) !== erwarteterStand) return false;
  schreibe(
    { ...konten, [username]: { hash, email: email.trim().toLowerCase(), stand: erwarteterStand + 1, geaendertAm: new Date().toISOString() } },
    env,
  );
  return true;
}

/** Zurück aufs Startpasswort (Chris' Knopf). Die Mail-Adresse bleibt, alle Sitzungen dieses Kontos enden. */
export function setzeZugangZurueck(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): boolean {
  const konten = lies(env);
  if (!konten || !brauchtEigenesPasswort(username, env)) return false;
  const konto = konten[username];
  schreibe(
    { ...konten, [username]: { email: konto?.email, stand: (konto?.stand ?? 0) + 1, geaendertAm: new Date().toISOString() } },
    env,
  );
  return true;
}
