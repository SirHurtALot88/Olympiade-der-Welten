import { describe, expect, it } from "vitest";
import { findDuplicateGroups } from "./board";
import { hiddenSortimentRows, sortimentCounts, splitSortimentForClient } from "./sortimentSplit";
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

  it("splittet in sichtbare und ausgeblendete Zeilen ohne Verlust", () => {
    const { visible, counts } = splitSortimentForClient(rows);
    const hidden = hiddenSortimentRows(rows);
    expect(visible.map((r) => r.articleId)).toEqual(["a", "b", "c", "d"]);
    expect(hidden.map((r) => r.articleId)).toEqual(["e", "f"]);
    expect(visible.length + hidden.length).toBe(rows.length);
    expect(counts.hidden).toBe(hidden.length);
  });

  it("Doppelte und Aufgaben-Zähler ändern sich ohne die ausgeblendeten Zeilen nicht", () => {
    const { visible } = splitSortimentForClient(rows);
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
