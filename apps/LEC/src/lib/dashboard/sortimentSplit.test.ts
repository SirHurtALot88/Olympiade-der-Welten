import { describe, expect, it } from "vitest";
import { findDuplicateGroups } from "./board";
import { hiddenSortimentRows, ruhendeSortimentRows, sortimentCounts, splitSortimentForClient } from "./sortimentSplit";
import { taskCounts } from "./tasks";
import type { SortimentRow } from "./viewModel";

function row(id: string, o: Partial<SortimentRow> = {}): SortimentRow {
  return { articleId: id, nameRaw: `Karte ${id}`, setCode: null, stock: 0, active: true, hidden: false, ...o } as unknown as SortimentRow;
}

const rows: SortimentRow[] = [
  row("a", { stock: 3, setCode: "TST-DE001", nameRaw: "Yu-Gi-Oh! TST-DE001 Alpha Ultra Rare", ebayListed: true }),
  row("b", { stock: 1, setCode: "TST-DE001", nameRaw: "Yu-Gi-Oh! TST-DE001 Alpha Ultra Rare NM" }),
  row("c", { active: false, articleClass: "ladenhueter" } as Partial<SortimentRow>),
  row("d", { ebayActive: false }),
  // ausgeblendet: bei eBay beendet, mit Maßnahme, Doppelter von a/b (darf nicht mitzählen)
  row("e", { hidden: true, ebayEndedAt: "2026-11-01T00:00:00.000Z", lifecycle: { x: 1 } as never, setCode: "TST-DE001", nameRaw: "Yu-Gi-Oh! TST-DE001 Alpha Ultra Rare", ebayActive: true, stock: 2 }),
  row("f", { hidden: true, active: false, articleClass: "ladenhueter" } as Partial<SortimentRow>),
];

describe("Sortiment-Zähler serverseitig (U2)", () => {
  it("zählt wie die alte Browser-Rechnung über alle Zeilen", () => {
    const shown = rows.filter((r) => !r.hidden);
    const c = sortimentCounts(rows);
    expect(c.total).toBe(shown.length);
    expect(c.active).toBe(shown.filter((r) => r.active && r.ebayActive !== false).length);
    expect(c.discontinued).toBe(shown.filter((r) => !r.active).length);
    expect(c.ladenhueter).toBe(shown.filter((r) => r.articleClass === "ladenhueter").length);
    expect(c.hidden).toBe(2);
    expect(c.ended).toBe(rows.filter((r) => !!r.ebayEndedAt && r.active).length);
    expect(c.ended).toBe(1);
    expect(c.life).toBe(1);
    expect(c.shopSynced).toBe(true);
    expect(c.campaignSynced).toBe(true); // nur über die ausgeblendete Zeile e
    expect(c.stockKnown).toBe(true);
  });

  it("splittet in sichtbare, ruhende (ausgelaufen ohne Bestand) und ausgeblendete Zeilen ohne Verlust", () => {
    const { visible, counts, ruhend, dupGroups, tasks } = splitSortimentForClient(rows);
    const hidden = hiddenSortimentRows(rows);
    const ruhende = ruhendeSortimentRows(rows);
    expect(visible.map((r) => r.articleId)).toEqual(["a", "b", "d"]);
    expect(ruhende.map((r) => r.articleId)).toEqual(["c"]);
    expect(hidden.map((r) => r.articleId)).toEqual(["e", "f"]);
    expect(visible.length + ruhende.length + hidden.length).toBe(rows.length);
    expect(ruhend).toBe(1);
    expect(counts.hidden).toBe(hidden.length);
    // Doppelte und Aufgaben-Zähler vom Server: über alle nicht ausgeblendeten Zeilen, wie vorher im Browser
    const shown = rows.filter((r) => !r.hidden);
    const dupAll = findDuplicateGroups(shown);
    expect(dupGroups).toEqual(Object.fromEntries(dupAll));
    expect(tasks).toEqual(taskCounts(shown, new Set(dupAll.keys())));
  });

  it("ausgelaufen MIT Bestand, markiert oder mit Maßnahme bleibt sichtbar", () => {
    const r = [row("g", { active: false, stock: 2 }), row("h", { active: false, delistMarkedAt: new Date(Date.now() - 86_400_000).toISOString() } as Partial<SortimentRow>), row("i", { active: false, lifecycle: { x: 1 } as never })];
    expect(splitSortimentForClient(r).visible.map((x) => x.articleId)).toEqual(["g", "h", "i"]);
  });

  it("Doppelte und Aufgaben-Zähler ändern sich ohne die ausgeblendeten Zeilen nicht", () => {
    const visible = rows.filter((r) => !r.hidden);
    const dupAll = findDuplicateGroups(rows);
    const dupVisible = findDuplicateGroups(visible);
    expect([...dupVisible]).toEqual([...dupAll]);
    expect(dupAll.has("a") && dupAll.has("b")).toBe(true);
    expect(dupAll.has("e")).toBe(false);
    expect(taskCounts(visible, new Set(dupVisible.keys()))).toEqual(taskCounts(rows, new Set(dupAll.keys())));
  });

  it("leere Liste: alles 0/false", () => {
    expect(sortimentCounts([])).toEqual({ total: 0, active: 0, discontinued: 0, ladenhueter: 0, hidden: 0, ended: 0, life: 0, shopSynced: false, campaignSynced: false, stockKnown: false });
  });
});

describe("Auslisten vorgemerkt: nach 30 Tagen aus der Übersicht, aber nicht aus den Zählern", () => {
  const vor = (tage: number) => new Date(Date.now() - tage * 86_400_000).toISOString();
  const liste: SortimentRow[] = [
    row("neu", { stock: 2, delistMarkedAt: vor(3) }),
    row("alt", { stock: 2, delistMarkedAt: vor(31) }),
    row("normal", { stock: 1 }),
  ];
  it("neu vorgemerkt bleibt sichtbar, alt vorgemerkt kommt nur über das Nachladen", () => {
    const s = splitSortimentForClient(liste);
    expect(s.visible.map((r) => r.articleId).sort()).toEqual(["neu", "normal"]);
    expect(ruhendeSortimentRows(liste).map((r) => r.articleId)).toEqual(["alt"]);
    expect(s.ruhend).toBe(1);
  });
  it("Zähler und Aufgaben-Zahl enthalten auch die ausgeblendeten Vorgemerkten", () => {
    const s = splitSortimentForClient(liste);
    expect(s.counts.total).toBe(3);
    expect(s.tasks.markiert).toBe(2);
  });
  it("nichts wird als hidden markiert", () => {
    expect(hiddenSortimentRows(liste)).toEqual([]);
  });
});
