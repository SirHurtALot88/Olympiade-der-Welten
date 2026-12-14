/**
 * WAECHTER: Die in `Dockerfile` fest gepinnte Playwright-Version (`npx -y playwright@X install ...`)
 * MUSS der Version in `package-lock.json` entsprechen. Sonst installiert das Image eine andere
 * Chromium-Revision, als `require('playwright')` zur Laufzeit erwartet, und der Start scheitert mit
 * "Executable doesn't exist at /ms-playwright/chromium-<rev>/..." (so geschehen beim
 * Dependabot-Update 1.60 -> 1.66, CI-Job `arena-image-chromium-probe`).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");

describe("Dockerfile-Playwright-Pin", () => {
  it("entspricht der Playwright-Version im Lockfile", () => {
    const dockerfile = readFileSync(path.join(WURZEL, "Dockerfile"), "utf8");
    const treffer = dockerfile.match(/npx -y playwright@(\d+\.\d+\.\d+) install/);
    expect(treffer, "Dockerfile: Zeile `npx -y playwright@X.Y.Z install` nicht gefunden").not.toBeNull();

    const lock = JSON.parse(readFileSync(path.join(WURZEL, "package-lock.json"), "utf8")) as {
      packages: Record<string, { version?: string }>;
    };
    expect(treffer![1]).toBe(lock.packages["node_modules/playwright"]?.version);
    expect(treffer![1]).toBe(lock.packages["node_modules/playwright-core"]?.version);
  });
});
