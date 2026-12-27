/**
 * Eigene Passwörter der Mitspieler (`lib/auth/zugaenge.ts`): Chris öffnet die erste Anmeldung mit einem Startpasswort.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DELETE as schliessen, GET as liste, POST as oeffnen } from "@/app/api/auth/erste-anmeldung/route";
import { POST as festlegen } from "@/app/api/auth/festlegen/route";
import { POST as anmelden } from "@/app/api/auth/login/route";
import { AUTH_USERNAMES, authPasswordEnvVarName, verifyCredentials } from "@/lib/auth/config";
import { createSessionCookieValue, SESSION_COOKIE_NAME, verifyFestlegeSchein, verifySession } from "@/lib/auth/session-cookie";

const sitzung = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, wert: string) => sitzung.set(name, wert),
    get: (name: string) => (sitzung.has(name) ? { value: sitzung.get(name)! } : undefined),
  }),
  headers: async () => new Headers(),
}));

const [VERWALTER, A, B] = AUTH_USERNAMES;
const START = "start-wort";
const ALT = "bisher-aus-der-env";
let ordner: string;
let datei: string;
let nummer = 0;

beforeEach(() => {
  ordner = mkdtempSync(path.join(os.tmpdir(), "oly-zugaenge-"));
  datei = path.join(ordner, "zugaenge.json");
  sitzung.clear();
  vi.stubEnv("OLY_AUTH_ENABLED", "1");
  vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
  vi.stubEnv("OLY_ZUGAENGE_PATH", datei);
  for (const name of AUTH_USERNAMES) vi.stubEnv(authPasswordEnvVarName(name), `${ALT}-${name}`);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  rmSync(ordner, { recursive: true, force: true });
});

function anfrage(body: unknown, cookie = "", url = "http://test/api/auth") {
  // Eigene Herkunft je Anfrage, damit die Anmelde-Bremse die Tests nicht koppelt.
  nummer += 1;
  return new Request(url, { method: "POST", headers: { "x-forwarded-for": `203.0.113.${nummer % 250}`, cookie }, body: JSON.stringify(body) });
}

const alsVerwalter = () => sitzung.set(SESSION_COOKIE_NAME, createSessionCookieValue(VERWALTER)!);

async function oeffne(konto: string, startpasswort = START) {
  alsVerwalter();
  const antwort = await oeffnen(anfrage({ konto, startpasswort }));
  sitzung.clear();
  return antwort;
}

async function scheinFuer(username: string, password = START) {
  const antwort = await anmelden(anfrage({ username, password }));
  const cookie = antwort.headers.get("set-cookie") ?? "";
  return { status: antwort.status, json: await antwort.json(), cookie: /oly_festlegen=[^;]+/.exec(cookie)?.[0] ?? "" };
}

async function richteEin(username: string, password: string, email: string) {
  await oeffne(username);
  const { cookie } = await scheinFuer(username);
  return festlegen(anfrage({ password, email }, cookie));
}

describe("Ohne geöffnetes Fenster", () => {
  it("führt das bisherige Passwort nur zum Festlegen, laufende Sitzungen bleiben gültig", async () => {
    const alteSitzung = createSessionCookieValue(A)!;
    const { json, cookie } = await scheinFuer(A, `${ALT}-${A}`);
    expect(json).toEqual({ ok: true, passwortFestlegen: true });
    expect(sitzung.size).toBe(0);
    expect((await scheinFuer(A)).status).toBe(401);
    expect(verifySession(alteSitzung)?.username).toBe(A);

    for (const password of [`${ALT}-${A}`, "kurz"]) {
      expect((await festlegen(anfrage({ password, email: "a@example.org" }, cookie))).status).toBe(400);
    }
    expect((await festlegen(anfrage({ password: "Sehr-Eigen-42", email: "" }, cookie))).status).toBe(400);
    expect(existsSync(datei)).toBe(false);

    expect((await festlegen(anfrage({ password: "Sehr-Eigen-42", email: "a@example.org" }, cookie))).status).toBe(200);
    expect(verifySession(sitzung.get(SESSION_COOKIE_NAME))?.username).toBe(A);
    expect(verifySession(alteSitzung)).toBeNull();
    expect((await scheinFuer(A, `${ALT}-${A}`)).status).toBe(401);
    expect((await festlegen(anfrage({ password: "Ein-anderes-7", email: "x@example.org" }, cookie))).status).toBe(401);
    expect((await scheinFuer(A, "Sehr-Eigen-42")).json).toMatchObject({ ok: true, user: { username: A } });
  });

  it("der Verwalter meldet sich wie bisher an", async () => {
    expect((await scheinFuer(VERWALTER, `${ALT}-${VERWALTER}`)).json).toMatchObject({ ok: true, user: { username: VERWALTER } });
  });
});

describe("Fenster öffnen und schließen", () => {
  it("darf nur der Verwalter, und für dessen eigenes Konto gibt es keins", async () => {
    sitzung.set(SESSION_COOKIE_NAME, createSessionCookieValue(A)!);
    expect((await oeffnen(anfrage({ konto: B, startpasswort: START }))).status).toBe(403);
    expect((await schliessen(anfrage({}, "", `http://test/x?konto=${B}`))).status).toBe(403);
    expect(await (await liste()).json()).toEqual({ sichtbar: false, konten: [] });
    expect((await oeffne(VERWALTER)).status).toBe(400);
    expect((await oeffne(A, "abc")).status).toBe(400);
    expect(existsSync(datei)).toBe(false);
  });

  it("solange offen, gilt das bisherige Passwort weiter; die Sitzung entsteht erst mit dem eigenen", async () => {
    const alteSitzung = createSessionCookieValue(A)!;
    expect((await oeffne(A)).status).toBe(200);
    expect(readFileSync(datei, "utf8")).not.toContain(START);
    expect(verifyCredentials(A, `${ALT}-${A}`)?.username).toBe(A);
    expect(verifyCredentials(A, START)).toBeNull();
    expect(verifySession(alteSitzung)?.username).toBe(A);

    const { json, cookie } = await scheinFuer(A);
    expect(json).toEqual({ ok: true, passwortFestlegen: true });
    expect(sitzung.size).toBe(0);
    expect(verifySession(cookie.split("=")[1])).toBeNull();
    expect((await scheinFuer(B)).status).toBe(401);
  });

  it("geschlossen oder nach 24 Stunden gilt weder Startpasswort noch Schein", async () => {
    await oeffne(A);
    const { cookie } = await scheinFuer(A);
    alsVerwalter();
    expect((await schliessen(anfrage({}, "", `http://test/x?konto=${A}`))).status).toBe(200);
    expect(verifyFestlegeSchein(cookie.split("=")[1])).toBeNull();
    expect((await scheinFuer(A)).status).toBe(401);

    await oeffne(A);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 24 * 60 * 60 * 1000 + 1000 });
    expect((await scheinFuer(A)).status).toBe(401);
  });
});

describe("Fehlversuche und Nutzung", () => {
  const stand = async () => {
    alsVerwalter();
    const json = await (await liste()).json();
    sitzung.clear();
    return json.konten[0];
  };

  it("nach zehn Fehlversuchen aus beliebigen Quellen schließt das Fenster, das bisherige Passwort gilt weiter", async () => {
    await oeffne(A);
    for (let i = 0; i < 9; i += 1) expect((await scheinFuer(A, `falsch-${i}`)).status).toBe(401);
    expect((await stand()).offenBis).toEqual(expect.any(String));
    await scheinFuer(A, "falsch-9");
    expect(await stand()).toMatchObject({ offenBis: null, fehlstoppAm: expect.any(String) });
    expect((await scheinFuer(A)).status).toBe(401);
    expect(verifyCredentials(A, `${ALT}-${A}`)?.username).toBe(A);
    await oeffne(A);
    expect(await stand()).toMatchObject({ offenBis: expect.any(String), fehlstoppAm: null });
  });

  it("der Verwalter sieht, wann das Startpasswort benutzt und wann das eigene gesetzt wurde", async () => {
    await oeffne(A);
    expect(await stand()).toMatchObject({ benutztAm: null, festgelegtAm: null });
    const { cookie } = await scheinFuer(A);
    expect(await stand()).toMatchObject({ benutztAm: expect.any(String), festgelegtAm: null });
    await festlegen(anfrage({ password: "Sehr-Eigen-42", email: "a@example.org" }, cookie));
    expect(await stand()).toMatchObject({ benutztAm: null, festgelegtAm: expect.any(String), offenBis: null });
  });
});

describe("Eigenes Passwort festlegen", () => {
  it("verlangt acht Zeichen, nicht das Startpasswort und eine Mail-Adresse", async () => {
    await oeffne(A, "start-wort-lang");
    const { cookie } = await scheinFuer(A, "start-wort-lang");
    for (const body of [
      { password: "kurz", email: "a@example.org" },
      { password: "start-wort-lang", email: "a@example.org" },
      { password: "langgenug-99", email: "" },
      { password: "langgenug-99", email: "keine-adresse" },
    ]) {
      expect((await festlegen(anfrage(body, cookie))).status).toBe(400);
    }
  });

  it("speichert nur Hashes, schließt das Fenster und beendet alles Alte", async () => {
    const alteSitzung = createSessionCookieValue(A)!;
    await oeffne(A);
    const { cookie } = await scheinFuer(A);
    const antwort = await festlegen(anfrage({ password: "Sehr-Eigen-42", email: " Jemand@Example.org " }, cookie));
    expect(antwort.status).toBe(200);
    expect(JSON.stringify(await antwort.json())).not.toContain("example.org");
    expect(verifySession(sitzung.get(SESSION_COOKIE_NAME))?.username).toBe(A);
    expect(verifySession(alteSitzung)).toBeNull();

    const inhalt = readFileSync(datei, "utf8");
    expect(inhalt).not.toContain("Sehr-Eigen-42");
    expect(JSON.parse(inhalt).konten[A]).toMatchObject({ email: "jemand@example.org", stand: 1 });
    expect(JSON.parse(inhalt).konten[A].fenster).toBeUndefined();

    expect(verifyCredentials(A, "Sehr-Eigen-42")?.username).toBe(A);
    expect(verifyCredentials(A, `${ALT}-${A}`)).toBeNull();
    expect((await scheinFuer(A)).status).toBe(401);
    expect((await festlegen(anfrage({ password: "Ein-anderes-7", email: "x@example.org" }, cookie))).status).toBe(401);
  });

  it("nur der erste von zwei gleichzeitigen Scheinen kommt durch", async () => {
    await oeffne(A);
    const eins = await scheinFuer(A);
    const zwei = await scheinFuer(A);
    expect((await festlegen(anfrage({ password: "Erster-Versuch-1", email: "a@example.org" }, eins.cookie))).status).toBe(200);
    expect((await festlegen(anfrage({ password: "Zweiter-Versuch-2", email: "b@example.org" }, zwei.cookie))).status).toBe(401);
    expect(verifyCredentials(A, "Zweiter-Versuch-2")).toBeNull();
  });

  it("vergessen: neu öffnen, das eigene gilt bis zum neuen weiter, die Liste verrät keine Mail", async () => {
    await richteEin(A, "Sehr-Eigen-42", "a@example.org");
    const alt = sitzung.get(SESSION_COOKIE_NAME)!;
    sitzung.clear();
    await oeffne(A);
    expect(verifyCredentials(A, "Sehr-Eigen-42")?.username).toBe(A);
    expect(verifySession(alt)?.username).toBe(A);
    alsVerwalter();
    const json = await (await liste()).json();
    expect(json.konten[0]).toMatchObject({ konto: A, eigenes: true, offenBis: expect.any(String) });
    expect(JSON.stringify(json)).not.toContain("example.org");
    sitzung.clear();
    const { cookie } = await scheinFuer(A);
    expect((await festlegen(anfrage({ password: "Noch-Neuer-43", email: "a@example.org" }, cookie))).status).toBe(200);
    expect(verifySession(alt)).toBeNull();
    expect(verifyCredentials(A, "Sehr-Eigen-42")).toBeNull();
  });

  it("ein Neustart ändert nichts an der Datei", async () => {
    await richteEin(B, "Ganz-Eigenes-1", "b@example.org");
    const vorher = readFileSync(datei, "utf8");
    vi.resetModules();
    const frisch = await import("@/lib/auth/zugaenge");
    expect(frisch.zugang(B)).toMatchObject({ eigenes: true, stand: 1, fenster: null });
    expect(readFileSync(datei, "utf8")).toBe(vorher);
  });

  it("eine beschädigte Datei sperrt niemanden aus, öffnet nichts und wird nicht überschrieben", async () => {
    writeFileSync(datei, "{kaputt");
    expect((await scheinFuer(A, `${ALT}-${A}`)).json).toMatchObject({ ok: true, user: { username: A } });
    expect((await oeffne(A)).status).toBe(400);
    expect((await scheinFuer(A)).status).toBe(401);
    expect(readFileSync(datei, "utf8")).toBe("{kaputt");
  });
});
