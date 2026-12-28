import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { speichereEintrag } from "@/lib/kartenschmiede/karten-store";
import { bedarfJeMap, bereinigeMini, listeSammlung, sammlungFoto } from "@/lib/kartenschmiede/sammlung";

let ordner = "";
beforeEach(() => { ordner = fs.mkdtempSync(path.join(os.tmpdir(), "sammlung-")); process.env.KARTENSCHMIEDE_DIR = ordner; });
afterEach(() => { delete process.env.KARTENSCHMIEDE_DIR; fs.rmSync(ordner, { recursive: true, force: true }); });

const rest = { hatFoto: false, stand: "", quelle: "server" as const };

describe("Sammlung", () => {
  it("bereinigt unsinnige Eingaben zu Standardwerten", () => {
    const m = bereinigeMini({ name: "  ", status: "kaputt", rolle: 5, anzahl: -3, maps: [2, 2, "x", 99, 1] }, "abc", rest);
    expect(m).toMatchObject({ name: "Ohne Namen", status: "unbemalt", rolle: "offen", anzahl: 1, maps: [1, 2] });
  });

  it("liest den Startbestand aus dem Repo", () => {
    const liste = listeSammlung("test");
    expect(liste.length).toBeGreaterThan(5);
    expect(liste.every(m => m.quelle === "repo" && m.status === "unbemalt")).toBe(true);
  });

  it("Server-Eintrag gewinnt je Id, Foto kommt aus dem Eintrag", () => {
    speichereEintrag("test", "sammlung", "wyvern-box", { name: "Wyvern", status: "bemalt", maps: [3] }, "data:image/jpeg;base64,/9j/AAAA");
    const w = listeSammlung("test").find(m => m.id === "wyvern-box");
    expect(w).toMatchObject({ status: "bemalt", quelle: "server", hatFoto: true, maps: [3] });
    expect(sammlungFoto("test", "wyvern-box")?.typ).toBe("image/jpeg");
  });

  it("Server-Eintrag ohne eigenes Foto behält das Repo-Foto (falls vorhanden) und liefert sonst keines", () => {
    speichereEintrag("test", "sammlung", "wyvern-box", { name: "Wyvern", status: "grundiert" }, null);
    expect(sammlungFoto("test", "wyvern-box")).toBeNull();
  });

  it("merkt sich unveränderte Einträge und sieht Änderungen sofort", () => {
    speichereEintrag("test", "sammlung", "eigene-figur", { name: "Wyvern", status: "grundiert" }, null);
    const a = listeSammlung("test").find(m => m.id === "eigene-figur");
    expect(listeSammlung("test").find(m => m.id === "eigene-figur")).toBe(a);
    speichereEintrag("test", "sammlung", "eigene-figur", { name: "Wyvern", status: "bemalt" }, null);
    expect(listeSammlung("test").find(m => m.id === "eigene-figur")?.status).toBe("bemalt");
  });

  it("lehnt unsaubere Ids ab", () => { expect(sammlungFoto("test", "../etc/passwd")).toBeNull(); });

  it("zählt Figuren je Map", () => {
    const m = (id: string, status: "bemalt" | "unbemalt", anzahl: number) => bereinigeMini({ name: id, status, anzahl, maps: [1, 2] }, id, rest);
    const b = bedarfJeMap([m("a", "bemalt", 2), m("b", "unbemalt", 3)]);
    expect(b[0]).toEqual({ map: 1, zugeordnet: 5, bemalt: 2, grundiert: 0, offen: 3 });
  });
});
