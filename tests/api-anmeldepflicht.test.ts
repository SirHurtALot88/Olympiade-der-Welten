/**
 * API-ANMELDEPFLICHT (Stabilitaets-Durchlauf 07.12., docs/design/stabilitaet-07-12.md, Befund S1): mit `OLY_AUTH_ENABLED=1`
 * beantwortet keine `/api/`-Route eine Anfrage ohne gueltige Sitzung (live lieferte `GET /api/singleplayer-state` vorher den
 * ganzen Spielstand ohne Anmeldung). Frei: `/api/auth/...` und `/api/health`. Ohne Login-Pflicht (lokal, Tests) bleibt alles offen.
 */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createSessionCookieValue, SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";
import { apiBrauchtAnmeldung, proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

const anfrage = (pfad: string, cookie?: string | null, methode = "GET") =>
  new NextRequest(`http://localhost:3000${pfad}`, { method: methode, headers: cookie ? { cookie: `${SESSION_COOKIE_NAME}=${cookie}` } : {} });

describe("API-Anmeldepflicht im proxy", () => {
  it("greift nur mit OLY_AUTH_ENABLED=1 und nur auf /api/, ohne auth und health", () => {
    const an = { OLY_AUTH_ENABLED: "1" } as NodeJS.ProcessEnv;
    expect(apiBrauchtAnmeldung("/api/singleplayer-state", an)).toBe(true);
    expect(apiBrauchtAnmeldung("/api/transfermarkt/buy", an)).toBe(true);
    expect(apiBrauchtAnmeldung("/API/Singleplayer-State/", an)).toBe(true);
    expect(apiBrauchtAnmeldung("/api/auth/login", an)).toBe(false);
    expect(apiBrauchtAnmeldung("/api/auth/session", an)).toBe(false);
    expect(apiBrauchtAnmeldung("/api/health", an)).toBe(false);
    expect(apiBrauchtAnmeldung("/api/healthx", an)).toBe(true);
    expect(apiBrauchtAnmeldung("/foundation", an)).toBe(false);
    expect(apiBrauchtAnmeldung("/apix", an)).toBe(false);
    // Spiegel der In-Game-Meldungen (bug-reports-mirror.yml) liest ohne Sitzung; Melden (POST) braucht sie.
    expect(apiBrauchtAnmeldung("/api/bug-report", an, "GET")).toBe(false);
    expect(apiBrauchtAnmeldung("/api/bug-report", an, "POST")).toBe(true);
    expect(apiBrauchtAnmeldung("/api/singleplayer-state", {} as NodeJS.ProcessEnv)).toBe(false);
    expect(apiBrauchtAnmeldung("/api/singleplayer-state", { OLY_AUTH_ENABLED: "1", OLY_API_LOGIN: "aus" } as NodeJS.ProcessEnv)).toBe(false);
  });

  it("weist Anfragen ohne oder mit gefaelschter Sitzung mit 401 ab und laesst gueltige durch", async () => {
    vi.stubEnv("OLY_AUTH_ENABLED", "1");
    vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis-api-anmeldepflicht");
    const ohne = proxy(anfrage("/api/singleplayer-state"));
    expect(ohne.status).toBe(401);
    expect(await ohne.json()).toMatchObject({ error: "nicht_angemeldet" });
    expect(proxy(anfrage("/api/singleplayer-state", null, "PUT")).status).toBe(401);
    expect(proxy(anfrage("/api/singleplayer-state", "abc.def")).status).toBe(401);

    const gueltig = createSessionCookieValue("chris");
    expect(gueltig).toBeTruthy();
    const mit = proxy(anfrage("/api/singleplayer-state", gueltig));
    expect(mit.status).toBe(200);
    expect(mit.headers.get("x-middleware-next")).toBe("1");

    expect(proxy(anfrage("/api/health")).headers.get("x-middleware-next")).toBe("1");
    expect(proxy(anfrage("/api/auth/login", null, "POST")).headers.get("x-middleware-next")).toBe("1");
  });

  it("laesst ohne Login-Pflicht alles durch und leitet /Foundation weiter wie bisher", () => {
    vi.stubEnv("OLY_AUTH_ENABLED", "");
    expect(proxy(anfrage("/api/singleplayer-state")).headers.get("x-middleware-next")).toBe("1");
    const umleitung = proxy(anfrage("/Foundation"));
    expect(umleitung.status).toBe(307);
    expect(umleitung.headers.get("location")).toBe("http://localhost:3000/foundation");
  });
});
