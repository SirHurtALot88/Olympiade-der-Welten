import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_USERNAMES, verifyCredentials } from "@/lib/auth/config";
import { pruefMethodeErlaubt, pruefTokenGueltig } from "@/lib/auth/pruefer";
import { proxy } from "@/proxy";
import { NextRequest } from "next/server";

afterEach(() => vi.unstubAllEnvs());

const TOKEN = "a".repeat(40);

describe("Pruefer-Zugang (nur Lesen, Bearer-Token)", () => {
  it("ist aus ohne Variable und bei zu kurzem Token", () => {
    expect(pruefTokenGueltig(`Bearer ${TOKEN}`, {} as NodeJS.ProcessEnv)).toBe(false);
    expect(pruefTokenGueltig("Bearer kurz", { OLY_PRUEFER_TOKEN: "kurz" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });

  it("nimmt nur genau den Token an", () => {
    const env = ({ OLY_PRUEFER_TOKEN: TOKEN } as unknown as NodeJS.ProcessEnv);
    expect(pruefTokenGueltig(`Bearer ${TOKEN}`, env)).toBe(true);
    expect(pruefTokenGueltig(`bearer ${TOKEN}`, env)).toBe(true);
    expect(pruefTokenGueltig(`Bearer ${TOKEN}x`, env)).toBe(false);
    expect(pruefTokenGueltig(TOKEN, env)).toBe(false);
    expect(pruefTokenGueltig(null, env)).toBe(false);
  });

  it("ist kein Passwort-Konto im Login", () => {
    vi.stubEnv("OLY_PRUEFER_TOKEN", TOKEN);
    expect(AUTH_USERNAMES as readonly string[]).not.toContain("pruefer");
    expect(verifyCredentials("pruefer", TOKEN)).toBeNull();
  });

  it("erlaubt nur Lese-Methoden", () => {
    expect(["GET", "HEAD", "OPTIONS"].every(pruefMethodeErlaubt)).toBe(true);
    expect(["POST", "PUT", "PATCH", "DELETE"].some(pruefMethodeErlaubt)).toBe(false);
  });

  it("proxy: Pruefer liest die API, schreiben wird abgelehnt, ohne Token 401", async () => {
    vi.stubEnv("OLY_AUTH_ENABLED", "1");
    vi.stubEnv("OLY_AUTH_SECRET", "test-secret");
    vi.stubEnv("OLY_PRUEFER_TOKEN", TOKEN);
    const mit = { authorization: `Bearer ${TOKEN}` };
    const lesen = proxy(new NextRequest("http://x/api/singleplayer-state", { headers: mit }));
    expect(lesen.status).toBe(200);
    for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
      const res = proxy(new NextRequest("http://x/api/singleplayer-state", { method, headers: mit }));
      expect(res.status).toBe(403);
    }
    expect(proxy(new NextRequest("http://x/api/singleplayer-state")).status).toBe(401);
    expect(proxy(new NextRequest("http://x/api/singleplayer-state", { headers: { authorization: "Bearer falsch" } })).status).toBe(401);
  });
});
