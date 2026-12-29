import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/auth/login/route";
import { bekanntesGeraet, erzeugeAnmeldeBremse, herkunftAus, neuesGeraetCookie } from "@/lib/auth/anmelde-bremse";

vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => {} }) }));

const fremd = { konto: "chris", herkunft: "203.0.113.7", geraet: null };

describe("Anmelde-Bremse", () => {
  it("laesst fuenf Fehlversuche frei und verlaengert die Pause danach bis fuenf Minuten", () => {
    const bremse = erzeugeAnmeldeBremse();
    let jetzt = 1_000_000;
    const pausen: number[] = [];
    for (let i = 0; i < 14; i += 1) {
      const warten = bremse.wartezeitSekunden(fremd, jetzt);
      pausen.push(warten);
      jetzt += warten * 1000;
      bremse.fehlversuch(fremd, jetzt);
    }
    expect(pausen.slice(0, 10)).toEqual([0, 0, 0, 0, 0, 5, 10, 20, 40, 80]);
    expect(Math.max(...pausen)).toBe(300);
    // Keine dauerhafte Sperre: nach einer Stunde Ruhe ist alles vergessen.
    expect(bremse.wartezeitSekunden(fremd, jetzt + 60 * 60_000)).toBe(0);
  });

  it("trennt Herkuenfte und bremst den Besitzer auf seinem Geraet nie mit", () => {
    const bremse = erzeugeAnmeldeBremse();
    for (let i = 0; i < 200; i += 1) bremse.fehlversuch({ ...fremd, herkunft: `198.51.100.${i % 20}` }, 1000 + i);
    expect(bremse.wartezeitSekunden({ konto: "franky", herkunft: "192.0.2.1", geraet: null }, 1300)).toBe(0);
    expect(bremse.wartezeitSekunden({ ...fremd, herkunft: "192.0.2.1" }, 1300)).toBeGreaterThan(0);
    // Neues Geraet waehrend eines verteilten Angriffs wartet hoechstens eine Minute.
    expect(bremse.wartezeitSekunden({ ...fremd, herkunft: "192.0.2.1" }, 1300)).toBeLessThanOrEqual(60);
    expect(bremse.wartezeitSekunden({ ...fremd, herkunft: "198.51.100.3", geraet: "handy" }, 1300)).toBe(0);
  });

  it("zaehlt je Herkunft auch ueber verschiedene Konten", () => {
    const bremse = erzeugeAnmeldeBremse();
    for (let i = 0; i < 15; i += 1) bremse.fehlversuch({ ...fremd, konto: ["chris", "franky", "ramona", "unbekannt"][i % 4] }, 1000);
    expect(bremse.wartezeitSekunden({ ...fremd, konto: "ramona" }, 1000)).toBeGreaterThan(0);
  });

  it("nimmt die Herkunft vom eigenen Proxy und fasst IPv6 je Netz zusammen", () => {
    const kopf = (wert: string) => new Headers({ "x-forwarded-for": wert });
    expect(herkunftAus(kopf("10.0.0.1, 203.0.113.7"))).toBe("203.0.113.7");
    expect(herkunftAus(kopf("::ffff:203.0.113.7"))).toBe("203.0.113.7");
    expect(herkunftAus(kopf("2001:db8:1:2::aaaa"))).toBe(herkunftAus(kopf("2001:0db8:0001:0002:ffff:1:2:3")));
    expect(herkunftAus(new Headers())).toBe("unbekannt");
  });

  it("erkennt nur ein echt signiertes Geraete-Cookie fuer genau dieses Konto", () => {
    const wert = neuesGeraetCookie("chris", "geheim");
    const kopf = `a=1; oly_geraet_chris=${wert}`;
    expect(bekanntesGeraet(kopf, "chris", "geheim")).toBe(wert.split(".")[0]);
    expect(bekanntesGeraet(kopf, "chris", "anderes")).toBeNull();
    expect(bekanntesGeraet(`oly_geraet_franky=${wert}`, "franky", "geheim")).toBeNull();
    expect(bekanntesGeraet("oly_geraet_chris=erfunden.x", "chris", "geheim")).toBeNull();
  });
});

// Mit dem Verwalter-Konto: die anderen bekommen ohne eigenes Passwort keine Sitzung (tests/auth-eigenes-passwort.test.ts).
describe("POST /api/auth/login mit Bremse", () => {
  beforeEach(() => {
    vi.stubEnv("OLY_AUTH_ENABLED", "1");
    vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
    vi.stubEnv("OLY_USER_CHRIS_PASSWORD", "richtig-fuer-test");
    vi.stubEnv("NODE_ENV", "production");
  });
  afterEach(() => vi.unstubAllEnvs());

  const anfrage = (password: string, herkunft: string, cookie?: string) =>
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "x-forwarded-for": herkunft, ...(cookie ? { cookie } : {}) },
      body: JSON.stringify({ username: "chris", password }),
    });

  it("antwortet nach fuenf Fehlversuchen mit 429, das bekannte Geraet kommt trotzdem durch", async () => {
    const erstes = await POST(anfrage("richtig-fuer-test", "203.0.113.50"));
    expect(erstes.status).toBe(200);
    const cookie = /oly_geraet_chris=[^;]+/.exec(erstes.headers.get("set-cookie") ?? "")?.[0];
    expect(cookie).toBeTruthy();

    for (let i = 0; i < 5; i += 1) expect((await POST(anfrage("falsch", "203.0.113.50"))).status).toBe(401);
    const gebremst = await POST(anfrage("richtig-fuer-test", "203.0.113.50"));
    expect(gebremst.status).toBe(429);
    expect(Number(gebremst.headers.get("retry-after"))).toBeGreaterThan(0);

    expect((await POST(anfrage("richtig-fuer-test", "203.0.113.50", cookie))).status).toBe(200);
  });
});
