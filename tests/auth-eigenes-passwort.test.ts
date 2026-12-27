/**
 * Eigene Passwörter für Franky und Ramona (Chris, 27.12., `lib/auth/zugaenge.ts`).
 */
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as festlegen } from "@/app/api/auth/festlegen/route";
import { POST as anmelden } from "@/app/api/auth/login/route";
import { GET as liste, POST as zuruecksetzen } from "@/app/api/auth/zuruecksetzen/route";
import { verifyCredentials } from "@/lib/auth/config";
import { createSessionCookieValue, SESSION_COOKIE_NAME, verifyFestlegeSchein, verifySession } from "@/lib/auth/session-cookie";

const sitzung = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, wert: string) => sitzung.set(name, wert),
    get: (name: string) => (sitzung.has(name) ? { value: sitzung.get(name)! } : undefined),
  }),
  headers: async () => new Headers(),
}));

let ordner: string;
let datei: string;
let nummer = 0;

beforeEach(() => {
  ordner = mkdtempSync(path.join(os.tmpdir(), "oly-zugaenge-"));
  datei = path.join(ordner, "zugaenge.json");
  sitzung.clear();
  vi.stubEnv("OLY_AUTH_ENABLED", "1");
  vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
  vi.stubEnv("OLY_STARTPASSWORT", "1234");
  vi.stubEnv("OLY_ZUGAENGE_PATH", datei);
  vi.stubEnv("OLY_USER_CHRIS_PASSWORD", "chris-wie-bisher");
  vi.stubEnv("OLY_USER_FRANKY_PASSWORD", "franky-altes-passwort");
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(ordner, { recursive: true, force: true });
});

function anfrage(body: unknown, cookie = "") {
  // Eigene Herkunft je Anfrage, damit die Anmelde-Bremse die Tests nicht koppelt.
  nummer += 1;
  return new Request("http://test/api/auth", { method: "POST", headers: { "x-forwarded-for": `203.0.113.${nummer}`, cookie }, body: JSON.stringify(body) });
}

async function scheinFuer(username: string, password = "1234") {
  const antwort = await anmelden(anfrage({ username, password }));
  const cookie = antwort.headers.get("set-cookie") ?? "";
  return { antwort, json: await antwort.json(), cookie: /oly_festlegen=[^;]+/.exec(cookie)?.[0] ?? "" };
}

async function richteEin(username: string, password: string, email: string) {
  const { cookie } = await scheinFuer(username);
  return festlegen(anfrage({ password, email }, cookie));
}

describe("Anmeldung mit Startpasswort", () => {
  it("gibt noch keine Sitzung, nur den Schein zum Festlegen", async () => {
    const { json, cookie } = await scheinFuer("franky");
    expect(json).toEqual({ ok: true, passwortFestlegen: true });
    expect(cookie).not.toBe("");
    expect(sitzung.size).toBe(0);
    // Der Schein taugt nicht als Sitzung, und ohne eigenes Passwort lässt sich keine erzeugen.
    expect(verifySession(cookie.split("=")[1])).toBeNull();
    expect(createSessionCookieValue("franky")).toBeNull();
  });

  it("das alte Passwort aus der .env gilt nicht mehr, Chris bleibt wie bisher", async () => {
    expect((await anmelden(anfrage({ username: "franky", password: "franky-altes-passwort" }))).status).toBe(401);
    expect(verifyCredentials("franky", "franky-altes-passwort")).toBeNull();
    expect(verifyCredentials("franky", "1234")).toBeNull();
    const chris = await anmelden(anfrage({ username: "chris", password: "chris-wie-bisher" }));
    expect(chris.status).toBe(200);
    expect(verifySession(sitzung.get(SESSION_COOKIE_NAME))?.username).toBe("chris");
    expect((await anmelden(anfrage({ username: "chris", password: "1234" }))).status).toBe(401);
  });

  it("alte Sitzungen von Franky und Ramona enden mit der Umstellung", () => {
    vi.stubEnv("OLY_STARTPASSWORT", "aus");
    const alt = createSessionCookieValue("franky")!;
    const chris = createSessionCookieValue("chris")!;
    vi.stubEnv("OLY_STARTPASSWORT", "1234");
    expect(verifySession(alt)).toBeNull();
    expect(verifySession(chris)?.username).toBe("chris");
  });

  it("OLY_STARTPASSWORT=aus stellt den alten Zustand her", () => {
    vi.stubEnv("OLY_STARTPASSWORT", "aus");
    expect(verifyCredentials("franky", "franky-altes-passwort")?.username).toBe("franky");
  });
});

describe("Eigenes Passwort festlegen", () => {
  it("verlangt acht Zeichen, nicht das Startpasswort und eine Mail-Adresse", async () => {
    const { cookie } = await scheinFuer("ramona");
    for (const body of [
      { password: "kurz", email: "r@example.org" },
      { password: "1234", email: "r@example.org" },
      { password: "langgenug-99", email: "" },
      { password: "langgenug-99", email: "keine-adresse" },
    ]) {
      expect((await festlegen(anfrage(body, cookie))).status).toBe(400);
    }
    expect(existsSync(datei)).toBe(false);
  });

  it("speichert nur den Hash, meldet an und entwertet Startpasswort und Schein", async () => {
    const { cookie } = await scheinFuer("franky");
    const antwort = await festlegen(anfrage({ password: "Sehr-Eigen-42", email: " Franky@Example.org " }, cookie));
    expect(antwort.status).toBe(200);
    expect(JSON.stringify(await antwort.json())).not.toContain("example.org");
    expect(verifySession(sitzung.get(SESSION_COOKIE_NAME))?.username).toBe("franky");

    const inhalt = readFileSync(datei, "utf8");
    expect(inhalt).not.toContain("Sehr-Eigen-42");
    expect(JSON.parse(inhalt).konten.franky).toMatchObject({ email: "franky@example.org", stand: 1 });
    expect(JSON.parse(inhalt).konten.franky.hash).toMatch(/^scrypt\$/);

    expect((await anmelden(anfrage({ username: "franky", password: "1234" }))).status).toBe(401);
    expect((await anmelden(anfrage({ username: "franky", password: "Sehr-Eigen-42" }))).status).toBe(200);
    expect(verifyFestlegeSchein(cookie.split("=")[1])).toBeNull();
    expect((await festlegen(anfrage({ password: "Ein-anderes-7", email: "x@example.org" }, cookie))).status).toBe(401);
    expect(verifyCredentials("franky", "Sehr-Eigen-42")?.username).toBe("franky");
  });

  it("nur der erste von zwei gleichzeitigen Scheinen kommt durch", async () => {
    const a = await scheinFuer("franky");
    const b = await scheinFuer("franky");
    expect((await festlegen(anfrage({ password: "Erster-Versuch-1", email: "a@example.org" }, a.cookie))).status).toBe(200);
    expect((await festlegen(anfrage({ password: "Zweiter-Versuch-2", email: "b@example.org" }, b.cookie))).status).toBe(401);
    expect(verifyCredentials("franky", "Zweiter-Versuch-2")).toBeNull();
  });

  it("ein Neustart setzt nichts zurück: die Datei bleibt, das Startpasswort bleibt ungültig", async () => {
    await richteEin("ramona", "Ramonas-Eigenes-1", "r@example.org");
    const vorher = readFileSync(datei, "utf8");
    vi.resetModules();
    const frisch = await import("@/lib/auth/zugaenge");
    expect(frisch.zugangStand("ramona")).toEqual({ art: "eigenes", stand: 1 });
    expect(frisch.istStartAnmeldung("ramona", "1234")).toBe(false);
    expect(readFileSync(datei, "utf8")).toBe(vorher);
  });

  it("eine beschädigte Datei öffnet nicht wieder mit dem Startpasswort", async () => {
    writeFileSync(datei, "{kaputt");
    expect((await anmelden(anfrage({ username: "franky", password: "1234" }))).status).toBe(503);
    expect(createSessionCookieValue("franky")).toBeNull();
    expect(readFileSync(datei, "utf8")).toBe("{kaputt");
  });
});

describe("Zurücksetzen durch Chris", () => {
  const als = (username: "chris" | "ramona") => sitzung.set(SESSION_COOKIE_NAME, createSessionCookieValue(username)!);

  it("nur Chris darf, die Liste verrät keine Mail-Adresse", async () => {
    await richteEin("franky", "Sehr-Eigen-42", "f@example.org");
    await richteEin("ramona", "Ramonas-Eigenes-1", "r@example.org");
    als("ramona");
    expect((await zuruecksetzen(anfrage({ konto: "franky" }))).status).toBe(403);
    expect(await (await liste()).json()).toEqual({ sichtbar: false, konten: [] });
    als("chris");
    const json = await (await liste()).json();
    expect(json.konten.map((k: { konto: string; stand: string }) => [k.konto, k.stand])).toEqual([["franky", "eigenes"], ["ramona", "eigenes"]]);
    expect(JSON.stringify(json)).not.toContain("example.org");
    expect((await zuruecksetzen(anfrage({ konto: "chris" }))).status).toBe(400);
  });

  it("danach gilt wieder das Startpasswort und alte Sitzungen enden", async () => {
    await richteEin("franky", "Sehr-Eigen-42", "f@example.org");
    const alt = sitzung.get(SESSION_COOKIE_NAME)!;
    als("chris");
    expect((await zuruecksetzen(anfrage({ konto: "franky" }))).status).toBe(200);
    expect(verifySession(alt)).toBeNull();
    expect(verifyCredentials("franky", "Sehr-Eigen-42")).toBeNull();
    expect((await scheinFuer("franky")).json.passwortFestlegen).toBe(true);
    await richteEin("franky", "Noch-Neuer-43", "f@example.org");
    expect(verifySession(alt)).toBeNull();
    expect(verifyCredentials("franky", "Noch-Neuer-43")?.username).toBe("franky");
  });
});
