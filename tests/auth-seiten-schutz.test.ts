/**
 * Seiten nur mit Anmeldung: `proxy.ts` leitet vor dem Rechnen um, die Spielseite prüft zusätzlich selbst.
 */
import { readdirSync } from "node:fs";
import path from "node:path";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { seiteBrauchtAnmeldung } from "@/lib/auth/seiten-schutz";
import { createSessionCookieValue, SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";
import { proxy } from "@/proxy";

const sitzung = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (sitzung.has(name) ? { value: sitzung.get(name)! } : undefined) }),
  headers: async () => new Headers(),
}));
const laden = vi.fn(() => "{}");
vi.mock("@/lib/persistence/foundation-state-read", () => ({ loadFoundationInitialPersistenceStateJson: laden }));
vi.mock("@/app/foundation/FoundationPageClient", () => ({ default: () => null }));

beforeEach(() => {
  sitzung.clear();
  laden.mockClear();
  vi.stubEnv("OLY_AUTH_ENABLED", "1");
  vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
  vi.stubEnv("OLY_USER_CHRIS_PASSWORD", "test-chris");
});
afterEach(() => vi.unstubAllEnvs());

const aufruf = (pfad: string, cookie?: string) =>
  proxy(new NextRequest(`http://test${pfad}`, cookie ? { headers: { cookie: `${SESSION_COOKIE_NAME}=${cookie}` } } : undefined));

function seitenDateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return eintrag.name === "api" ? [] : seitenDateien(voll);
    return /^(page\.tsx|route\.ts)$/.test(eintrag.name) ? [voll] : [];
  });
}

describe("Seiten nur mit Anmeldung", () => {
  it("jede Seite unter app/ ist geschützt, die Login-Seite ausgenommen", () => {
    // /kartenschmiede und /kartenschmiede/spieler sind Routen mit eigener Prüfung (kartenZugriff).
    const frei = new Set(["/login", "/kartenschmiede", "/kartenschmiede/spieler"]);
    const app = path.resolve(__dirname, "../app");
    const adressen = seitenDateien(app).map((datei) => "/" + path.relative(app, path.dirname(datei)).replace(/\[[^\]]+\]/g, "x"));
    expect(adressen.length).toBeGreaterThan(5);
    for (const adresse of adressen) expect([adresse, seiteBrauchtAnmeldung(adresse)]).toEqual([adresse, !frei.has(adresse)]);
  });

  it.each(["/", "/foundation", "/Foundation/", "//foundation", "/foundation.rsc", "/foundation.segments/a.segment.rsc", "/index.rsc", "/room/ABCD", "/mockups/x/daten.js", "/%6Dockups/x/daten.js"])(
    "ohne Sitzung wird %s zur Anmeldung geschickt, ohne Inhalt",
    (pfad) => {
      const antwort = aufruf(pfad);
      expect(antwort.status).toBe(307);
      expect(new URL(antwort.headers.get("location")!).pathname.replace(/\/$/, "")).toBe("/login");
    },
  );

  it("der Einladungslink merkt sich den Raum", () => {
    expect(new URL(aufruf("/room/ABCD").headers.get("location")!).searchParams.get("weiter")).toBe("/room/ABCD");
  });

  it("mit Sitzung, für Bilder und ohne Anmeldepflicht bleibt alles erreichbar", () => {
    expect(aufruf("/foundation", createSessionCookieValue("chris")!).headers.get("location")).toBeNull();
    for (const frei of ["/login", "/werkstatt-bilder/a.png", "/sprites/a.png", "/manifest.webmanifest"]) {
      expect([frei, aufruf(frei).headers.get("location")]).toEqual([frei, null]);
    }
    vi.stubEnv("OLY_AUTH_ENABLED", "");
    expect(aufruf("/foundation").headers.get("location")).toBeNull();
  });

  it("die Spielseite lädt ohne Sitzung nichts, auch wenn die Umleitung davor umgangen wird", async () => {
    vi.stubEnv("OLY_SEITE_STAND", "eingebettet");
    const { default: FoundationPage } = await import("@/app/foundation/page");
    await expect(FoundationPage({})).rejects.toThrow("NEXT_REDIRECT");
    expect(laden).not.toHaveBeenCalled();
    sitzung.set(SESSION_COOKIE_NAME, createSessionCookieValue("chris")!);
    await FoundationPage({});
    expect(laden).toHaveBeenCalledTimes(1);
  });
});
