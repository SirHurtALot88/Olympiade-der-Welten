import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { fehlerText, meldungFaellig, protokolliere } from "./lauf";

interface Zeile { name: string; startedAt: Date; dauerMs: number; ok: boolean; ergebnis: string | null; fehler: string | null }

/** Kleine Attrappe der Tabelle Hintergrundlauf. */
function fakePrisma() {
  const rows: Zeile[] = [];
  const prisma = {
    hintergrundlauf: {
      create: async ({ data }: { data: Zeile }) => void rows.push(data),
      deleteMany: async () => ({ count: 0 }),
      findMany: async ({ where, take }: { where: { name: string }; take: number }) =>
        rows.filter((r) => r.name === where.name).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, take).map((r) => ({ ok: r.ok })),
    },
    pushSubscription: { findMany: async () => [{ id: "1", endpoint: "e", p256dh: "p", auth: "a" }], deleteMany: async () => ({}) },
  } as unknown as PrismaClient;
  return { prisma, rows };
}

describe("meldungFaellig", () => {
  it("meldet genau beim zweiten Fehler in Folge", () => {
    expect(meldungFaellig([{ ok: false }])).toBe(false);
    expect(meldungFaellig([{ ok: false }, { ok: false }])).toBe(true);
    expect(meldungFaellig([{ ok: false }, { ok: false }, { ok: true }])).toBe(true);
    expect(meldungFaellig([{ ok: false }, { ok: false }, { ok: false }])).toBe(false);
    expect(meldungFaellig([{ ok: true }, { ok: false }])).toBe(false);
  });
});

describe("fehlerText", () => {
  it("kürzt lange Texte und glättet Zeilenumbrüche", () => {
    expect(fehlerText(new Error("a\n  b"))).toBe("a b");
    expect(fehlerText("x".repeat(2000)).length).toBeLessThan(700);
  });
});

describe("protokolliere", () => {
  it("trägt Erfolg mit Ergebnis ein und gibt das Ergebnis zurück", async () => {
    const { prisma, rows } = fakePrisma();
    expect(await protokolliere(prisma, "t", async () => 5, { ergebnis: (n) => `${n} Stück` })).toBe(5);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "t", ok: true, ergebnis: "5 Stück", fehler: null });
  });
  it("lässt Takte ohne Arbeit aus, trägt aber Fehler immer ein", async () => {
    const { prisma, rows } = fakePrisma();
    await protokolliere(prisma, "t", async () => null, { nichtsGetan: (r) => r === null });
    expect(rows).toHaveLength(0);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await protokolliere(prisma, "t", async () => { throw new Error("kaputt"); }, { nichtsGetan: () => true, send: async () => undefined });
    spy.mockRestore();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ok: false, fehler: "kaputt" });
  });
  it("wirft nie und meldet beim zweiten Fehler in Folge genau einmal", async () => {
    const { prisma, rows } = fakePrisma();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const send = vi.fn(async () => undefined);
    let t = 0;
    const jetzt = () => new Date(Date.UTC(2026, 11, 18, 10, 0, t++));
    const kaputt = async () => { throw new Error("HTTP 403"); };
    expect(await protokolliere(prisma, "ebay", kaputt, { send, jetzt })).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    await protokolliere(prisma, "ebay", kaputt, { send, jetzt });
    expect(send).toHaveBeenCalledTimes(1);
    await protokolliere(prisma, "ebay", kaputt, { send, jetzt });
    expect(send).toHaveBeenCalledTimes(1);
    await protokolliere(prisma, "ebay", async () => 1, { send, jetzt });
    await protokolliere(prisma, "ebay", kaputt, { send, jetzt });
    await protokolliere(prisma, "ebay", kaputt, { send, jetzt });
    expect(send).toHaveBeenCalledTimes(2);
    spy.mockRestore();
    expect(rows.every((r) => r.dauerMs >= 0)).toBe(true);
  });
});

import { uebersichtAus, type LaufJson } from "./lesen";

describe("uebersichtAus", () => {
  const z = (name: string, min: number, ok: boolean): LaufJson => ({ id: `${name}${min}`, name, startedAt: new Date(Date.UTC(2026, 11, 18, 10, min)).toISOString(), dauerMs: 1, ok, ergebnis: null, fehler: ok ? null : "x" });
  it("zählt Fehler in Folge seit dem letzten Erfolg und sortiert Kaputtes nach oben", () => {
    const u = uebersichtAus([z("a", 1, true), z("a", 2, false), z("a", 3, false), z("b", 1, true), z("b", 2, true)]);
    expect(u.map((x) => x.name)).toEqual(["a", "b"]);
    expect(u[0]).toMatchObject({ fehlerInFolge: 2, fehler: 2, laeufe: 3, letzterOk: false });
    expect(u[0].letzterErfolg).toBe(new Date(Date.UTC(2026, 11, 18, 10, 1)).toISOString());
    expect(u[1]).toMatchObject({ fehlerInFolge: 0, letzterOk: true });
  });
});
