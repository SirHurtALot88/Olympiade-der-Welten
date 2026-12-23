/**
 * Stolperstellen vor dem Draft (Bugsuche 23.12.): Sprungziel der Sponsorenseiten, Rundenzahl nach dem Draft-Ende und die
 * Erklärung zum Maskottchen-Pick.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { gespielteRunden, MASKOTTCHEN_ERKLAERUNG } from "@/app/foundation/draft-modern/draft-format";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

describe("Sponsorenseite: das Sprungziel sponsor-choice existiert", () => {
  // Der Weg „Sponsor wählen“ springt auf `#sponsor-choice`; die beiden heutigen Seiten trugen die id nicht.
  it.each(["app/foundation/sponsors-v2/SponsorenSterne.tsx", "app/foundation/sponsors-v2/SponsorenModern.tsx"])("%s", (pfad) => {
    expect(lies(pfad)).toContain('id="sponsor-choice"');
  });
});

describe("Draft: Rundenzahl nach dem Ende", () => {
  it("nennt die höchste Runde mit einem Pick, Auslassungen zählen nicht", () => {
    expect(
      gespielteRunden([
        { art: "pick", runde: 1 },
        { art: "pick", runde: 16 },
        { art: "ausgelassen", runde: 18 },
      ]),
    ).toBe(16);
    expect(gespielteRunden([])).toBe(0);
  });

  it("erklärt Nula mit Namen und Klub", () => {
    expect(MASKOTTCHEN_ERKLAERUNG).toContain("Nula");
    expect(MASKOTTCHEN_ERKLAERUNG).toContain("Project Suicide");
  });
});
