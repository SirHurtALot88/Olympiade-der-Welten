import { describe, expect, it } from "vitest";
import { baueSicherung } from "./sicherung";

describe("baueSicherung", () => {
  it("uebernimmt Dokumente und markiert defekte Zeilen", () => {
    const t = new Date("2026-12-18T10:00:00Z");
    const s = baueSicherung(
      [
        { path: "spiele/a", data: '{"name":"A"}', updatedAt: t },
        { path: "spiele/b", data: "{kaputt", updatedAt: t },
      ],
      t
    );
    expect(s.format).toBe("game-ranking-sicherung-1");
    expect(s.anzahl).toBe(2);
    expect(s.docs[0].data).toEqual({ name: "A" });
    expect(s.docs[1].fehler).toBeTruthy();
    expect(s.erstelltAm).toBe("2026-12-18T10:00:00.000Z");
  });
});

import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { tagesSicherung } from "./sicherung";

describe("tagesSicherung", () => {
  const db = { rankingDoc: { findMany: async () => [{ path: "spiele/a", data: '{"x":1}', updatedAt: new Date("2026-12-18T00:00:00Z") }] } } as never;
  it("schreibt einmal pro Tag und behält 14 Dateien", async () => {
    const dir = await mkdtemp(join(tmpdir(), "grs-"));
    for (let t = 1; t <= 16; t++) await writeFile(join(dir, `game-ranking-2026-11-${String(t).padStart(2, "0")}.json.gz`), "x");
    const name = await tagesSicherung(db, new Date("2026-12-18T03:00:00Z"), dir);
    expect(name).toBe("game-ranking-2026-12-18.json.gz");
    expect(await tagesSicherung(db, new Date("2026-12-18T04:00:00Z"), dir)).toBeNull();
    const dateien = await readdir(dir);
    expect(dateien.length).toBe(14);
    expect(JSON.parse(gunzipSync(await readFile(join(dir, name!))).toString()).anzahl).toBe(1);
  });
});
