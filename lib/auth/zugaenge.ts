import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { AuthUsername } from "@/lib/auth/config";

/**
 * EIGENE PASSWÖRTER DER MITSPIELER (Chris, 27.12.): sie sollen ihr Passwort selbst festlegen und dabei eine Mail-Adresse angeben.
 *
 * PFLICHT (27.12.): Das Repo ist öffentlich, und ein früher vergebenes Passwort kann dadurch bekannt sein. Deshalb reicht für
 * alle außer Chris das Passwort aus der `.env` NICHT mehr, weder zum Anmelden noch zum Registrieren, und Sitzungen ohne
 * eigenes Passwort gelten nicht. Der einzige Weg hinein: Chris öffnet in den Einstellungen die Anmeldung der Person und tippt
 * dabei selbst ein neues Startpasswort ein (im Code und in der Konfiguration steht keins). Das Fenster gilt `FENSTER_STUNDEN`
 * und schließt, sobald die Person ihr eigenes Passwort samt Mail gesetzt hat. Passwort vergessen: Chris öffnet erneut.
 *
 * Ablage: `zugaenge.json` neben der SQLite-Datei (Volume `oly-data`), wie `pruefer-tokens.json` bewusst NICHT im Spielstand:
 * Spiegel (`live-save`) und Zurückspielen dürfen Zugänge weder verbreiten noch löschen. Gespeichert sind nur scrypt-Hashes,
 * nie Klartext. Ein Neustart schreibt nichts. Ist die Datei beschädigt, kommt niemand hinein (auch Chris nicht: ob er ein
 * eigenes Passwort hat, ist dann unbekannt, und das alte aus der `.env` darf nicht still wieder gelten), und es wird nichts
 * darüber geschrieben.
 *
 * MEIN PASSWORT ÄNDERN (27.12.): Jede angemeldete Person ändert ihr Passwort selbst (`aenderePasswort`). Chris startet mit
 * dem aus der `.env` (`OLY_USER_CHRIS_PASSWORD`); hat er ein eigenes, gilt das aus der `.env` nicht mehr. Daneben liegt ein
 * Hash des damaligen `.env`-Werts (`vorgabe`). Rückweg für den Serverbesitzer: in der `.env` ein ANDERES Passwort eintragen
 * und neu starten; dann gilt wieder das aus der `.env`, und alle Sitzungen von vorher enden.
 */
export const FENSTER_STUNDEN = 24;
/** Nach so vielen Fehlversuchen für das Konto schließt ein offenes Fenster, egal von wo sie kommen. */
export const FEHLVERSUCHE_JE_FENSTER = 10;
export const PASSWORT_MIN_LAENGE = 8;
export const STARTPASSWORT_MIN_LAENGE = 4;
const PASSWORT_MAX_LAENGE = 200;
const MAIL_MAX_LAENGE = 254;
const DATEI_NAME = "zugaenge.json";
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

type Fenster = { nr: string; hash: string; bis: string; fehler: number };
type Konto = {
  hash?: string;
  email?: string;
  /** Nur Chris: Hash des `.env`-Passworts, das beim Festlegen des eigenen galt. */
  vorgabe?: string;
  stand: number;
  geaendertAm: string;
  /** Letzte Anmeldung mit dem Startpasswort, ohne dass schon ein eigenes gespeichert wurde. */
  benutztAm?: string;
  /** Das Fenster wurde wegen zu vieler Fehlversuche geschlossen. */
  fehlstoppAm?: string;
  fenster?: Fenster;
};
type Konten = Partial<Record<AuthUsername, Konto>>;

export type Zugang = {
  /** Es gilt ein selbst gewähltes Passwort; ohne eines kommt außer Chris niemand hinein. */
  eigenes: boolean;
  /** Steigt bei jedem Festlegen; Sitzungen mit älterem Stand gelten nicht mehr. */
  stand: number;
  /** Offene erste Anmeldung, `null` wenn zu oder abgelaufen. */
  fenster: { nr: string; bis: string } | null;
  festgelegtAm: string | null;
  benutztAm: string | null;
  fehlstoppAm: string | null;
  gestoert: boolean;
};

/** Chris verwaltet die Zugänge und startet mit dem Passwort aus der `.env`; alle anderen brauchen ein eigenes. */
export function kontoMitEigenemPasswort(username: AuthUsername): boolean {
  return username !== "chris";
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

function offen(fenster: Fenster | undefined, jetzt = Date.now()): Fenster | null {
  return fenster && Date.parse(fenster.bis) > jetzt ? fenster : null;
}

export function zugang(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): Zugang {
  const konten = lies(env);
  const konto = konten?.[username];
  const fenster = kontoMitEigenemPasswort(username) ? offen(konto?.fenster) : null;
  const eigenes = Boolean(konto?.hash) && !(!kontoMitEigenemPasswort(username) && vorgabeGeaendert(username, konto, env));
  return {
    eigenes,
    stand: konto?.stand ?? 0,
    fenster: fenster ? { nr: fenster.nr, bis: fenster.bis } : null,
    festgelegtAm: eigenes ? konto!.geaendertAm : null,
    benutztAm: konto?.benutztAm ?? null,
    fehlstoppAm: konto?.fehlstoppAm ?? null,
    gestoert: !konten,
  };
}

const vorgabeWert = (username: AuthUsername, env: NodeJS.ProcessEnv) => env[`OLY_USER_${username.toUpperCase()}_PASSWORD`];

/**
 * Woran eine Sitzung hängt: am gerade geltenden Passwort (Hash des eigenen, sonst der Wert aus der `.env`). Nur als Eingabe
 * für die HMAC im Cookie (lib/auth/session-cookie.ts), nie ausgeben. `null`: keine Sitzung möglich. Damit endet jede Sitzung
 * mit jedem Passwortwechsel, auch über die `.env` oder wenn die Zugangsdatei fehlt.
 */
export function sitzungsMerkmal(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): string | null {
  const stand = zugang(username, env);
  if (stand.gestoert) return null;
  if (stand.eigenes) return lies(env)?.[username]?.hash ?? null;
  return kontoMitEigenemPasswort(username) ? null : `env:${vorgabeWert(username, env) ?? ""}`;
}

/**
 * Nach einer Anmeldung mit dem neuen `.env`-Passwort (Rückweg): das ersetzte eigene Passwort wird gelöscht, damit es auch
 * dann nicht wiederkommt, wenn in der `.env` später wieder der frühere Wert steht.
 */
export function verwerfeErsetztes(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): void {
  if (kontoMitEigenemPasswort(username)) return;
  const konten = lies(env);
  const konto = konten?.[username];
  if (!konten || !konto?.hash || zugang(username, env).eigenes) return;
  const { hash: _weg, vorgabe: _auch, ...rest } = konto;
  schreibe({ ...konten, [username]: { ...rest, stand: konto.stand + 1 } }, env);
}

/** Ergebnis je (Wert, Hash) merken: `zugang` läuft bei jeder Anfrage, scrypt soll dabei nur einmal rechnen. */
const vorgabeGemerkt = new Map<string, boolean>();

/** `true`: In der `.env` steht inzwischen ein anderes Passwort als beim Festlegen des eigenen (Rückweg). */
function vorgabeGeaendert(username: AuthUsername, konto: Konto | undefined, env: NodeJS.ProcessEnv): boolean {
  const wert = vorgabeWert(username, env);
  if (!konto?.hash || !wert) return false;
  const schluessel = `${konto.vorgabe ?? ""}\n${wert}`;
  let gleich = vorgabeGemerkt.get(schluessel);
  if (gleich === undefined) vorgabeGemerkt.set(schluessel, (gleich = passt(wert, konto.vorgabe)));
  return !gleich;
}

function hashe(passwort: string): string {
  const salz = randomBytes(16);
  const hash = scryptSync(passwort.normalize("NFC"), salz, 32, SCRYPT);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salz.toString("base64url"), hash.toString("base64url")].join("$");
}

function passt(passwort: string, gespeichert: string | undefined): boolean {
  const [art, N, r, p, salz, hash] = gespeichert?.split("$") ?? [];
  if (art !== "scrypt" || !salz || !hash) return false;
  const erwartet = Buffer.from(hash, "base64url");
  const bekommen = scryptSync(passwort.normalize("NFC"), Buffer.from(salz, "base64url"), erwartet.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return erwartet.length === bekommen.length && timingSafeEqual(erwartet, bekommen);
}

export function pruefeEigenesPasswort(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return zugang(username, env).eigenes && passt(passwort, lies(env)?.[username]?.hash);
}

/** `true`: die erste Anmeldung ist offen und das von Chris gesetzte Startpasswort stimmt. */
export function pruefeStartPasswort(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!kontoMitEigenemPasswort(username)) return false;
  const fenster = offen(lies(env)?.[username]?.fenster);
  return fenster ? passt(passwort, fenster.hash) : false;
}

export function startPasswortFehler(passwort: string): string | null {
  if (passwort.length < STARTPASSWORT_MIN_LAENGE) return `Das Startpasswort braucht mindestens ${STARTPASSWORT_MIN_LAENGE} Zeichen.`;
  return passwort.length > PASSWORT_MAX_LAENGE ? "Das Startpasswort ist zu lang." : null;
}

export function neuesPasswortFehler(username: AuthUsername, passwort: string, env: NodeJS.ProcessEnv = process.env): string | null {
  if (passwort.length < PASSWORT_MIN_LAENGE) return `Das Passwort braucht mindestens ${PASSWORT_MIN_LAENGE} Zeichen.`;
  if (passwort.length > PASSWORT_MAX_LAENGE) return "Das Passwort ist zu lang.";
  if (passwort.trim().toLowerCase() === username || pruefeStartPasswort(username, passwort, env)) return "Bitte wähle ein anderes Passwort.";
  return null;
}

export function mailFehler(email: string): string | null {
  const wert = email.trim();
  return wert.length <= MAIL_MAX_LAENGE && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(wert) ? null : "Bitte gib eine gültige Mail-Adresse an.";
}

/** Chris öffnet die erste Anmeldung. Ein schon gesetztes eigenes Passwort bleibt gültig, bis das neue gespeichert ist. */
export function oeffneFenster(username: AuthUsername, startPasswort: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const konten = lies(env);
  if (!konten || !kontoMitEigenemPasswort(username)) return false;
  const jetzt = Date.now();
  const fenster: Fenster = {
    nr: randomBytes(12).toString("base64url"),
    hash: hashe(startPasswort),
    bis: new Date(jetzt + FENSTER_STUNDEN * 60 * 60 * 1000).toISOString(),
    fehler: 0,
  };
  const konto = konten[username] ?? { stand: 0, geaendertAm: new Date(jetzt).toISOString() };
  const { benutztAm: _benutzt, fehlstoppAm: _stopp, ...rest } = konto;
  schreibe({ ...konten, [username]: { ...rest, fenster } }, env);
  return true;
}

/** Hält fest, dass das Startpasswort gerade benutzt wurde, damit Chris die Uhrzeit sieht. */
export function merkeStartAnmeldung(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): void {
  const konten = lies(env);
  const konto = konten?.[username];
  if (!konten || !konto || !offen(konto.fenster)) return;
  schreibe({ ...konten, [username]: { ...konto, benutztAm: new Date().toISOString() } }, env);
}

/**
 * Zählt einen Fehlversuch für das Konto, solange sein Fenster offen ist. Beim `FEHLVERSUCHE_JE_FENSTER`ten schließt es.
 * Das bremst zusätzlich zur Anmelde-Bremse und gilt über alle Herkünfte und über einen Neustart hinweg.
 */
export function zaehleFehlversuch(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): void {
  const konten = lies(env);
  const konto = konten?.[username];
  const fenster = offen(konto?.fenster);
  if (!konten || !konto || !fenster) return;
  const fehler = fenster.fehler + 1;
  const { fenster: _weg, ...rest } = konto;
  const neu = fehler >= FEHLVERSUCHE_JE_FENSTER ? { ...rest, fehlstoppAm: new Date().toISOString() } : { ...konto, fenster: { ...fenster, fehler } };
  schreibe({ ...konten, [username]: neu }, env);
}

export function schliesseFenster(username: AuthUsername, env: NodeJS.ProcessEnv = process.env): boolean {
  const konten = lies(env);
  const konto = konten?.[username];
  if (!konten || !konto) return Boolean(konten);
  const { fenster: _weg, ...rest } = konto;
  schreibe({ ...konten, [username]: rest }, env);
  return true;
}

/**
 * Speichert Passwort und Mail und schließt das Fenster. Gilt nur, solange genau das Fenster `nr` offen ist; dadurch kommt
 * nur der erste durch. Prüfen und Schreiben laufen ohne `await`, also ohne Lücke dazwischen.
 */
export function legeZugangFest(username: AuthUsername, passwort: string, email: string, nr: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const hash = hashe(passwort);
  const konten = lies(env);
  const konto = konten?.[username];
  if (!konten || !konto || offen(konto.fenster)?.nr !== nr) return false;
  schreibe(
    { ...konten, [username]: { hash, email: email.trim().toLowerCase(), stand: konto.stand + 1, geaendertAm: new Date().toISOString() } },
    env,
  );
  return true;
}

/**
 * „Mein Passwort ändern“. Das alte Passwort prüft der Aufrufer (`verifyCredentials`) unmittelbar davor ohne `await`.
 * Danach gilt nur noch das neue; der Stand steigt, also enden alle Sitzungen dieser Person. Eine Mail bleibt stehen,
 * eine offene erste Anmeldung schließt.
 */
export function aenderePasswort(username: AuthUsername, neues: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const hash = hashe(neues);
  const wert = kontoMitEigenemPasswort(username) ? undefined : vorgabeWert(username, env);
  const konten = lies(env);
  if (!konten) return false;
  // Ist die Variable gerade leer, bleibt der gemerkte Wert stehen.
  const vorgabe = wert ? hashe(wert) : konten[username]?.vorgabe;
  const stand = konten[username]?.stand ?? 0;
  const email = konten[username]?.email;
  schreibe(
    { ...konten, [username]: { hash, ...(email ? { email } : {}), ...(vorgabe ? { vorgabe } : {}), stand: stand + 1, geaendertAm: new Date().toISOString() } },
    env,
  );
  return true;
}
