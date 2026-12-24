import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { speicherStand } from "./stand";

describe("speicherStand", () => {
  it("nennt Datenbank, Tabellen und Bilder, ohne etwas zu ändern", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "lec-speicher-"));
    const db = path.join(dir, "lec.sqlite");
    execSync("npx prisma db push --skip-generate", { env: { ...process.env, DATABASE_URL: `file:${db}` }, stdio: "ignore" });
    const bilder = path.join(dir, "images");
    mkdirSync(path.join(bilder, "a"), { recursive: true });
    writeFileSync(path.join(bilder, "a", "x.jpg"), Buffer.alloc(2048));
    const prisma = new PrismaClient({ datasourceUrl: `file:${db}` });
    try {
      await prisma.appSetting.create({ data: { key: "k", value: "v" } });
      const s = await speicherStand(prisma, { sqlitePath: db, imageDir: bilder });
      expect(s.datenbank.seiten).toBeGreaterThan(0);
      expect(s.bilder.dateien).toBe(1);
      expect(s.prozess.rssMb).toBeGreaterThan(0);
      const app = s.tabellen.find((t) => t.name === "AppSetting");
      expect(app?.zeilen).toBe(1);
    } finally {
      await prisma.$disconnect();
    }
  }, 60_000);
});

describe("walKuerzen", () => {
  it("übernimmt das Journal in die Datenbank und lässt alle Daten stehen", async () => {
    const { aktiviereWal, walKuerzen } = await import("../db/client");
    const dir = mkdtempSync(path.join(tmpdir(), "lec-wal-"));
    const db = path.join(dir, "lec.sqlite");
    execSync("npx prisma db push --skip-generate", { env: { ...process.env, DATABASE_URL: `file:${db}` }, stdio: "ignore" });
    const prisma = new PrismaClient({ datasourceUrl: `file:${db}` });
    try {
      await aktiviereWal(prisma);
      for (let i = 0; i < 50; i++) await prisma.appSetting.create({ data: { key: `k${i}`, value: "x".repeat(500) } });
      const r = await walKuerzen(prisma);
      expect(r.busy).toBe(0);
      expect(await prisma.appSetting.count()).toBe(50);
      const { statSync } = await import("node:fs");
      expect(statSync(`${db}-wal`).size).toBe(0);
    } finally {
      await prisma.$disconnect();
    }
  }, 60_000);
});
