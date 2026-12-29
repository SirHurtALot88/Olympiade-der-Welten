import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { filmeZusammen, istGesehen } from "./filme";
import { filmAusClaude, note } from "./filmeEigen";

afterEach(() => vi.unstubAllGlobals());

function fakePrisma() {
  const rows = new Map<string, string>();
  return {
    rows,
    rankingDoc: {
      findUnique: async ({ where }: { where: { path: string } }) => (rows.has(where.path) ? { path: where.path, data: rows.get(where.path)!, updatedAt: new Date() } : null),
      upsert: async ({ where, create }: { where: { path: string }; create: { data: string } }) => void rows.set(where.path, create.data),
    },
  } as unknown as PrismaClient & { rows: Map<string, string> };
}

describe("note", () => {
  it("nur ganze Zahlen 1 bis 10 oder null", () => {
    expect([note(8), note("7"), note(null), note(0), note(11), note(7.5), note("x"), note(undefined)]).toEqual([8, 7, null, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("filmeZusammen", () => {
  const basis = [{ id: "tt1", t: "A", y: 2020, typ: "f" as const, g: [], r: 8, ri: 7, v: 1, d: "", min: 90 }, { id: "tt2", t: "B", y: 2021, typ: "f" as const, g: [], r: null, ri: 7, v: 1, d: "", min: 90, w: 1 }];
  it("Abweichungen gelten, Ramonas Note zählt als gesehen, Watchlist lässt sich abwählen", () => {
    const l = filmeZusammen(basis, [{ id: "tt1", ramona: 6 }, { id: "tt2", w: 0 }, { id: "tt3", t: "Neu", chris: 9, w: 0 }, { id: "tt9", chris: 5 }]);
    expect(l.find((f) => f.id === "tt1")).toMatchObject({ r: 8, ra: 6 });
    expect(l.find((f) => f.id === "tt2")?.w).toBeUndefined();
    expect(l.find((f) => f.id === "tt3")).toMatchObject({ t: "Neu", r: 9 });
    expect(l.some((f) => f.id === "tt9")).toBe(false);
    expect(istGesehen(l.find((f) => f.id === "tt2")!)).toBe(false);
    expect(istGesehen({ r: null, ra: 4 })).toBe(true);
  });
  it("Gesehen-Datum: nur Jahr (Sammel-Nachtrag) wird durch ein echtes Datum ersetzt, ein echtes bleibt, dgx gewinnt", () => {
    const b = [{ ...basis[0], dg: "2019" }, { ...basis[1], r: 5, dg: "2025-03-02" }];
    const l = filmeZusammen(b, [{ id: "tt1", dg: "2026-12-28" }, { id: "tt2", dg: "2026-12-28" }]);
    expect(l.find((f) => f.id === "tt1")?.dg).toBe("2026-12-28");
    expect(l.find((f) => f.id === "tt2")?.dg).toBe("2025-03-02");
    expect(filmeZusammen(b, [{ id: "tt2", dgx: "2025-04-01" }]).find((f) => f.id === "tt2")?.dg).toBe("2025-04-01");
  });
  it("Note löschen (null) macht den Titel wieder offen", () => {
    expect(filmeZusammen(basis, [{ id: "tt1", chris: null }]).find((f) => f.id === "tt1")?.r).toBeNull();
  });
});

describe("filmAusClaude", () => {
  it("schreibt Noten für bekannte Nummern, getrennt für Chris und Ramona", async () => {
    const p = fakePrisma();
    const r = await filmAusClaude(p, { id: "tt1", chris: 8, ramona: 6 }, new Set(["tt1"]));
    expect(r.ok).toBe(true);
    expect(JSON.parse(p.rows.get("filme-eigen/tt1")!)).toMatchObject({ chris: 8, ramona: 6 });
  });
  it("lehnt falsche Noten, unbekannte Nummern und leere Einträge ab", async () => {
    const p = fakePrisma();
    expect(await filmAusClaude(p, { id: "tt1", chris: 11 }, new Set(["tt1"]))).toMatchObject({ ok: false });
    expect(await filmAusClaude(p, { id: "tt5", chris: 5 }, new Set(["tt1"]))).toMatchObject({ ok: false });
    expect(await filmAusClaude(p, { id: "tt1" }, new Set(["tt1"]))).toMatchObject({ ok: false });
    expect(p.rows.size).toBe(0);
  });
});
