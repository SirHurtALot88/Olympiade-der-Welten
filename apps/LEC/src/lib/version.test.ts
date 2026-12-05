import { describe, expect, it } from "vitest";
import { getVersion, shortCommit, validIso } from "./version";

describe("version", () => {
  it("kürzt einen Commit auf 7 Zeichen und lehnt Unsinn ab", () => {
    expect(shortCommit("628f035b2e382abe5fda1c5a61b5e90011984100")).toBe("628f035");
    expect(shortCommit("  ABCDEF1 ")).toBe("abcdef1");
    expect(shortCommit("")).toBeNull();
    expect(shortCommit("nicht-ein-commit")).toBeNull();
    expect(shortCommit(undefined)).toBeNull();
  });
  it("liest nur gültige Zeitangaben", () => {
    expect(validIso("2026-12-02T09:30:00Z")).toBe("2026-12-02T09:30:00.000Z");
    expect(validIso("gestern")).toBeNull();
  });
  it("Start des Servers = jetzt minus Laufzeit", () => {
    const v = getVersion(Date.parse("2026-12-02T10:00:00Z"), 600);
    expect(v.startedAt).toBe("2026-12-02T09:50:00.000Z");
  });
});
