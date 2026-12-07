import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { budgetWartetText, fehlerText } from "@/app/foundation/draft-modern/draft-format";

describe("Draft-Hinweis vor der Budget-Unterschrift (07.12.)", () => {
  it("zeigt keinen rohen Fehlercode, sondern den Weg zum Budget", () => {
    expect(fehlerText("budget_vereinbarung_fehlt")).not.toContain("budget_vereinbarung_fehlt");
    expect(fehlerText("budget_vereinbarung_fehlt")).toContain("Budget");
  });
  it("nennt, auf wen der Draft wartet", () => {
    expect(budgetWartetText(["F-K", "R-M"])).toContain("F-K, R-M");
    expect(budgetWartetText([])).toBe(fehlerText("budget_vereinbarung_fehlt"));
  });
  it("öffnet bei fehlender eigener Unterschrift den Draft-Bereich mit dem Budget-Tor", () => {
    const quelle = readFileSync(join(process.cwd(), "app/foundation/draft-modern/DraftHinweis.tsx"), "utf8");
    expect(quelle).toMatch(/budget_vereinbarung_fehlt[\s\S]{0,400}wartet\.includes\(teamId\)[\s\S]{0,80}onOeffnen\(\)/);
  });
});
