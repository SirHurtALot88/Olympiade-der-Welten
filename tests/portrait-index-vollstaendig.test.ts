import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import index from "@/data/generated/portrait-files.json";

/** 23.12.: ein Bild lag in public/portraits, fehlte im Verzeichnis, und der Spieler bekam dauerhaft 404. */
describe("Porträt-Verzeichnis", () => {
  it("nennt jede Bilddatei aus public/portraits (sonst: npm run portraits:index)", () => {
    const dateien = readdirSync(path.join(process.cwd(), "public", "portraits")).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
    const bekannt = new Set(index as string[]);
    expect(dateien.filter((f) => !bekannt.has(f))).toEqual([]);
  });
});
