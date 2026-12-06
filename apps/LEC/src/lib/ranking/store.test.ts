import { describe, expect, it } from "vitest";
import { deepMerge, getDoc, isCollectionPath, isDocPath, listCollection, setDoc, updateDoc, type JsonObject } from "./store";

/** Minimaler In-Memory-Ersatz fuer prisma.rankingDoc (nur die genutzten Aufrufe). */
function fakeDb() {
  const rows = new Map<string, { path: string; data: string; updatedAt: Date }>();
  const rankingDoc = {
    findUnique: async ({ where }: { where: { path: string } }) => rows.get(where.path) ?? null,
    findMany: async ({ where }: { where: { path: { startsWith: string } } }) =>
      [...rows.values()].filter((r) => r.path.startsWith(where.path.startsWith)).sort((a, b) => a.path.localeCompare(b.path)),
    upsert: async ({ where, create, update }: { where: { path: string }; create: { path: string; data: string }; update: { data: string } }) => {
      const cur = rows.get(where.path);
      rows.set(where.path, { path: where.path, data: cur ? update.data : create.data, updatedAt: new Date() });
    },
    update: async ({ where, data }: { where: { path: string }; data: { data: string } }) => {
      rows.set(where.path, { path: where.path, data: data.data, updatedAt: new Date() });
    },
    deleteMany: async ({ where }: { where: { path: string } }) => {
      rows.delete(where.path);
    },
  };
  return { rankingDoc } as never;
}

describe("Game-Ranking-Speicher", () => {
  it("unterscheidet Dokument- und Sammlungspfade", () => {
    expect(isDocPath("spiele/coe")).toBe(true);
    expect(isCollectionPath("spiele")).toBe(true);
    expect(isDocPath("spiele")).toBe(false);
    expect(isDocPath("spiele/../x")).toBe(false);
    expect(isDocPath("spiele/a b")).toBe(false);
  });

  it("mischt Objekte rekursiv und ersetzt Listen", () => {
    const base: JsonObject = { chris: { f: 18, g: 17 }, tags: ["a", "b"], name: "X" };
    const out = deepMerge(base, { chris: { f: 19 }, tags: ["c"] });
    expect(out).toEqual({ chris: { f: 19, g: 17 }, tags: ["c"], name: "X" });
  });

  it("speichert, mischt und listet Dokumente", async () => {
    const db = fakeDb();
    await setDoc(db, "spiele/a", { name: "A", chris: { f: 10, g: 12 } });
    await setDoc(db, "spiele/b", { name: "B", chris: { f: 15 } });
    await setDoc(db, "spiele/b/notizen/n1", { text: "tiefer" });
    await updateDoc(db, "spiele/a", { chris: { f: 11 } });
    expect((await getDoc(db, "spiele/a"))?.data).toEqual({ name: "A", chris: { f: 11, g: 12 } });
    const docs = await listCollection(db, "spiele");
    expect(docs.map((d) => d.id)).toEqual(["a", "b"]);
  });

  it("sortiert eine Liste nach einem Feld", async () => {
    const db = fakeDb();
    await setDoc(db, "log/l1", { ts: 1 });
    await setDoc(db, "log/l2", { ts: 3 });
    await setDoc(db, "log/l3", { ts: 2 });
    const docs = await listCollection(db, "log", { orderBy: "ts", dir: "desc", limit: 2 });
    expect(docs.map((d) => d.id)).toEqual(["l2", "l3"]);
  });

  it("lehnt Änderungen an fehlenden Dokumenten ab", async () => {
    const db = fakeDb();
    await expect(updateDoc(db, "spiele/nix", { a: 1 })).rejects.toThrow("existiert nicht");
  });
});
