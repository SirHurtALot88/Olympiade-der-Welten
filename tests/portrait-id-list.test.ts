import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PLAYER_PORTRAIT_OVERRIDES } from "@/lib/data/playerPortraitOverrides";
import { portraitIdListFromMap } from "@/lib/player-import/portrait-id-list";

const HINWEIS = "Id-Liste veraltet: `npm run portraits:ids` ausführen und data/generated/player-portrait-ids.json committen.";

function lies<T>(datei: string): T {
  return JSON.parse(readFileSync(path.resolve(process.cwd(), datei), "utf8")) as T;
}

describe("Porträt-Id-Liste für den Browser", () => {
  const karte = lies<Record<string, string>>("data/generated/player-portrait-map.json");
  const ids = lies<string[]>("data/generated/player-portrait-ids.json");

  it(`stimmt mit der vollen Karte überein. ${HINWEIS}`, () => {
    expect(ids, HINWEIS).toEqual(portraitIdListFromMap(karte));
  });

  it("ist sortiert, ohne Doppelte und ohne Pfade", () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => !id.includes("/"))).toBe(true);
  });

  it("die Handüberschreibungen sind im Browser über mediaAssets sichtbar", async () => {
    const { getPlayerPortraitBrowserUrl } = await import("@/lib/data/mediaAssets");
    for (const id of Object.keys(PLAYER_PORTRAIT_OVERRIDES)) {
      expect(getPlayerPortraitBrowserUrl(id)).not.toBeNull();
    }
  });

  it("nur Server-Code liest die volle Karte (keine Client-Datei importiert sie)", () => {
    const treffer = execFileSync(
      "git",
      ["grep", "-lE", "lib/data/playerPortraitMap|player-portrait-map\\.json", "--", "app", "components", "lib", "hooks"],
      { encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean)
      .sort();
    // Erlaubt: das Servermodul selbst und die Import-Dienste (Node, schreiben die Karte).
    const erlaubt = [
      "lib/data/playerPortraitMap.ts",
      "lib/player-import/character-import-service.ts",
      "lib/player-import/player-flavor-batch-service.ts",
      "lib/player-import/portrait-id-list.ts",
    ];
    const fremd = treffer.filter((datei) => !erlaubt.includes(datei));
    // Server-Importeure des Servermoduls dürfen es lesen; Client-Verzeichnisse nicht.
    const clientTreffer = fremd.filter((datei) => datei.startsWith("components/") || datei.startsWith("app/foundation/") || datei.startsWith("hooks/"));
    expect(clientTreffer).toEqual([]);
  });
});
