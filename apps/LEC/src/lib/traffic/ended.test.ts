import { describe, expect, it } from "vitest";
import { detectEnded, type EndedArticle } from "./ended";

const end = new Date("2026-11-29T12:00:00Z");
const art = (id: string, item: string | null, extra: Partial<EndedArticle> = {}): EndedArticle => ({ id, ebayItemId: item, createdAt: new Date("2026-06-01T00:00:00Z"), ebayEndedAt: null, ...extra });
const ids = (n: number, from = 1000): string[] => Array.from({ length: n }, (_, i) => String(from + i));

describe("detectEnded", () => {
  const report = new Set(ids(150));
  it("erkennt Artikel mit Nummer, die im Bericht fehlen", () => {
    const articles = [...ids(150).map((i) => art("a" + i, i)), art("weg", "999999"), art("ohne", null)];
    const r = detectEnded(report, articles, end);
    expect(r.ended).toEqual(["weg"]);
    expect(r.skipped).toBeNull();
  });
  it("legt neue Artikel nach Berichtsende nicht still", () => {
    const articles = [...ids(150).map((i) => art("a" + i, i)), art("neu", "888888", { createdAt: new Date("2026-11-29T20:00:00Z") })];
    expect(detectEnded(report, articles, end).ended).toEqual([]);
  });
  it("meldet wieder gelistete Artikel", () => {
    const articles = [...ids(150).map((i) => art("a" + i, i)), art("zurueck", "1001", { ebayEndedAt: new Date("2026-11-10T00:00:00Z") })];
    const r = detectEnded(report, articles, end);
    expect(r.relisted).toContain("zurueck");
  });
  it("bereits markierte Artikel werden nicht erneut gemeldet", () => {
    const articles = [...ids(150).map((i) => art("a" + i, i)), art("schon", "777777", { ebayEndedAt: new Date("2026-11-01T00:00:00Z") })];
    expect(detectEnded(report, articles, end).ended).toEqual([]);
  });
  it("ein zu kleiner Bericht erkennt nichts", () => {
    const small = new Set(ids(20));
    const r = detectEnded(small, ids(150).map((i) => art("a" + i, i)), end);
    expect(r.ended).toEqual([]);
    expect(r.skipped).toContain("zu klein");
  });
  it("ein Bericht, der kaum LEC-Artikel trifft, erkennt nichts", () => {
    const other = new Set(ids(200, 50000));
    const r = detectEnded(other, ids(150).map((i) => art("a" + i, i)), end);
    expect(r.ended).toEqual([]);
    expect(r.skipped).not.toBeNull();
  });
});
