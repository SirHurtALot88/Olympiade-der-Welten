import fs from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const lies = (datei: string) => fs.readFile(path.join(root, datei), "utf8");

describe("foundation league leaders ui contract", () => {
  it("haengt die Bestenliste in die Ansicht und in die Historie ein", async () => {
    const [shell, scope, host, historie, seite, helpers] = await Promise.all([
      lies("app/foundation/FoundationShellRouterBody.tsx"),
      lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx"),
      lies("app/foundation/league-leaders-v2/FoundationLeagueLeadersHost.tsx"),
      lies("app/foundation/league-leaders-v2/FoundationRecordsLegendsHost.tsx"),
      lies("app/foundation/bestenliste/BestenlisteSeite.tsx"),
      lies("lib/foundation/tabs/foundation-page-module-helpers.tsx"),
    ]);

    expect(shell).toContain("<FoundationLeagueLeadersHost");
    expect(shell).toContain("<FoundationRecordsLegendsHost");
    expect(scope).toContain("buildLeagueLeaderBoards");
    expect(scope).toContain("foundationLeagueLeadersHostProps");
    expect(host).toContain("<BestenlisteSeite");
    expect(historie).toContain('einstieg="historie"');
    for (const reiter of ["spieler", "teams", "entwicklung", "awards", "rekorde"]) {
      expect(seite).toContain(`data-testid="bl-reiter-${reiter}"`);
    }
    expect(helpers).toContain('return "discipline-ranks";');
  });
});
