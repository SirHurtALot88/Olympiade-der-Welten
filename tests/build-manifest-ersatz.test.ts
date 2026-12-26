import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { legeManifestAnWennFehlt } from "@/scripts/build-manifest-ersatz";

describe("legeManifestAnWennFehlt", () => {
  let ordner = "";
  beforeEach(async () => {
    ordner = await mkdtemp(path.join(os.tmpdir(), "oly-manifest-"));
  });
  afterEach(async () => {
    await rm(ordner, { recursive: true, force: true });
  });

  it("legt eine fehlende Datei samt Ordner an und lässt nichts Vorläufiges liegen", async () => {
    const datei = path.join(ordner, "server", "pages-manifest.json");
    expect(await legeManifestAnWennFehlt(datei, { "/_app": "a" })).toBe(true);
    expect(JSON.parse(await readFile(datei, "utf8"))).toEqual({ "/_app": "a" });
    expect(await readdir(path.dirname(datei))).toEqual(["pages-manifest.json"]);
  });

  it("überschreibt nie eine Datei, die Next gerade schreibt (leer oder halb)", async () => {
    const datei = path.join(ordner, "pages-manifest.json");
    for (const halb of ["", '{"/_error": "pa']) {
      await writeFile(datei, halb, "utf8");
      expect(await legeManifestAnWennFehlt(datei, { "/_app": "a" })).toBe(false);
      expect(await readFile(datei, "utf8")).toBe(halb);
    }
  });

  it("nimmt die Zweitdatei, wenn es eine gibt, und legt mit requireAlternate sonst nichts an", async () => {
    const datei = path.join(ordner, "a.json");
    const zweit = path.join(ordner, "b.json");
    expect(await legeManifestAnWennFehlt(datei, {}, { alternatePath: zweit, requireAlternate: true })).toBe(false);
    await writeFile(zweit, '{"x":1}', "utf8");
    expect(await legeManifestAnWennFehlt(datei, {}, { alternatePath: zweit, requireAlternate: true })).toBe(true);
    expect(JSON.parse(await readFile(datei, "utf8"))).toEqual({ x: 1 });
  });
});
