import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error reines .mjs ohne Typen
import { lokaleUmgebung, schalterAusCompose } from "../scripts/lokal/server-schalter.mjs";

const compose = path.join(process.cwd(), "deploy/hetzner/docker-compose.yml");

describe("lokal spielen: dieselben Schalter wie auf dem Server", () => {
  const schalter = schalterAusCompose(readFileSync(compose, "utf8")) as Record<string, string>;

  it("übernimmt die Server-Standardwerte aus der compose-Datei", () => {
    expect(schalter.OLY_LIGA_FORMAT).toBe("40");
    expect(schalter.OLY_ZEITFAHREN_RUNDFAHRT).toBe("rundfahrt");
    expect(schalter.OLY_KI_DRAFT_CLAUDE).toBe("alt");
    expect(schalter.TZ).toBe("Europe/Berlin");
    expect(Object.values(schalter).filter((w) => w.includes("${"))).toEqual([]);
  });

  it("nimmt weder Zugangsdaten noch Server-Pfade mit", () => {
    expect(Object.keys(schalter).filter((n) => /PASSWORD|SECRET|TOKEN|API_KEY|OLY_AUTH|SQLITE|DROPBOX/.test(n))).toEqual([]);
  });

  it("schreibt nichts zurück auf Server oder GitHub", () => {
    const env = lokaleUmgebung({
      composePfad: compose,
      spielstand: "kopie.sqlite",
      port: 3311,
      basis: { ANTHROPIC_API_KEY: "x", OLY_AUTH_ENABLED: "1" },
    }) as Record<string, string | undefined>;
    expect(env).toMatchObject({ OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0", OLY_BUG_REPORT_GIT: "0", OLY_APP_SQLITE_PATH: "kopie.sqlite" });
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.OLY_AUTH_ENABLED).toBeUndefined();
  });
});
