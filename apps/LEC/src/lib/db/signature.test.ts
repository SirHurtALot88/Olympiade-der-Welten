import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dbSignature } from "./signature";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "lec-sig-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("dbSignature", () => {
  it("ändert sich bei jeder Schreibaktion, auch ohne Größenänderung", () => {
    const f = path.join(dir, "x.sqlite");
    writeFileSync(f, "aaaa");
    const a = dbSignature(f);
    expect(dbSignature(f)).toBe(a);
    utimesSync(f, new Date(), new Date(Date.now() + 5000));
    expect(dbSignature(f)).not.toBe(a);
    writeFileSync(f, "bbbbbb");
    expect(dbSignature(f)).not.toBe(a);
  });

  it("berücksichtigt auch die WAL-Datei", () => {
    const f = path.join(dir, "y.sqlite");
    writeFileSync(f, "aaaa");
    const a = dbSignature(f);
    writeFileSync(`${f}-wal`, "w");
    expect(dbSignature(f)).not.toBe(a);
  });

  it("fehlt die Datei, bleibt das Kennzeichen gültig", () => {
    expect(() => dbSignature(path.join(dir, "gibt-es-nicht.sqlite"))).not.toThrow();
  });
});
