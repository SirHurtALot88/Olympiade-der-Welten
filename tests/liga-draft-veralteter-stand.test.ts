import { describe, expect, it } from "vitest";

import { browserStandHinterDraft } from "@/lib/draft/liga-draft-veralteter-stand";

const stand = (aktualisiertAm: string | null, kader = 0, status = "laeuft") =>
  ({
    season: { id: "s1" },
    seasonState: aktualisiertAm ? { ligaDraft: { saisonId: "s1", status, aktualisiertAm } } : {},
    rosters: Array.from({ length: kader }, () => ({})),
  }) as never;

describe("Speichern mit altem Draft-Stand", () => {
  it("lehnt einen Browser ab, der hinter dem Draft ist", () => {
    expect(browserStandHinterDraft(stand("2026-12-30T10:00:00Z"), stand("2026-12-30T10:00:05Z"))).toBe(true);
    expect(browserStandHinterDraft(stand(null), stand("2026-12-30T10:00:05Z"))).toBe(true);
    expect(browserStandHinterDraft(stand("2026-12-30T10:00:05Z", 0), stand("2026-12-30T10:00:05Z", 1))).toBe(true);
  });
  it("lässt aktuelle Stände und Spiele ohne Draft durch", () => {
    expect(browserStandHinterDraft(stand("2026-12-30T10:00:05Z", 1), stand("2026-12-30T10:00:05Z", 1))).toBe(false);
    expect(browserStandHinterDraft(stand(null), stand(null, 3))).toBe(false);
    expect(browserStandHinterDraft(stand("2026-12-30T10:00:05Z", 11, "fertig"), stand("2026-12-30T10:00:05Z", 12, "fertig"))).toBe(false);
  });
});
