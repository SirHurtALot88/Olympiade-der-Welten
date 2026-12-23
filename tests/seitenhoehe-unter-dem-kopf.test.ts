/**
 * WÄCHTER (22.12., flacher Kopf): Seiten mit fester Höhe nehmen die GEMESSENE Höhe unter dem Kopf (`--fb-seiten-h`, rahmen.css).
 * Eigene Abzüge wie `calc(100dvh - 152px - 5.7 * var(--fb-u))` passen nach der nächsten Kopf-Änderung nicht mehr (Seitenscroll
 * oder leerer Streifen unten).
 */
import { promises as fs } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const lies = (rel: string) => fs.readFile(path.join(process.cwd(), rel), "utf8");

async function cssDateien(ordner: string): Promise<string[]> {
  const eintraege = await fs.readdir(path.join(process.cwd(), ordner), { withFileTypes: true });
  const out: string[] = [];
  for (const e of eintraege) {
    const rel = `${ordner}/${e.name}`;
    if (e.isDirectory()) out.push(...(await cssDateien(rel)));
    else if (e.name.endsWith(".css")) out.push(rel);
  }
  return out;
}

describe("Seitenhöhe unter dem gemessenen Kopf", () => {
  it("der Rahmen misst den Kopf samt Balken darüber und reicht ihn als Variable weiter", async () => {
    expect(await lies("app/foundation/shell/FoundationShell.tsx")).toContain('setProperty("--fb-kopf-h"');
    expect(await lies("components/foundation/broadcast/rahmen.css")).toContain("--fb-seiten-h: calc(100dvh - var(--fb-kopf-h");
  });

  it("keine Seite rechnet ihre Höhe allein aus Fensterhöhe minus festen Kopfmaßen", async () => {
    const eigene: string[] = [];
    for (const datei of await cssDateien("app/foundation")) {
      const css = await lies(datei);
      for (const treffer of css.matchAll(/(?<![-\w])height\s*:\s*max\([^;{}]*calc\(\s*100d?vh\s*-[^;{}]*/g)) {
        if (!treffer[0].includes("--fb-seiten-h")) eigene.push(`${datei}: ${treffer[0].slice(0, 90)}`);
      }
    }
    expect(eigene).toEqual([]);
  });
});
