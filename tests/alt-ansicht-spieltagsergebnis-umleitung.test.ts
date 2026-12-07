/**
 * Die Alt-Ansicht „Spieltagsergebnis“ (`matchdayResult`) ist entfernt (07.12.); „Nach dem Spieltag“ ist die einzige Seite.
 * Alte Links (`?view=matchdayResult`), gespeicherte Ansichten und Inbox-Ziele müssen dort landen, nicht auf Home.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { FOUNDATION_VIEW_IDS, istAlterSpieltagsergebnisLink, normalizeFoundationViewParam } from "@/lib/foundation/foundation-view-routing";
import { foundationViews, normalizeInboxTargetView } from "@/lib/foundation/tabs/foundation-page-module-helpers";
import { resolveInboxTargetViewLabel } from "@/lib/foundation/inbox-target-labels";

describe("matchdayResult → nachDemSpieltag", () => {
  it("die Ansicht gibt es nicht mehr", () => {
    expect(FOUNDATION_VIEW_IDS as readonly string[]).not.toContain("matchdayResult");
    expect(foundationViews.map((v) => v.id as string)).not.toContain("matchdayResult");
  });

  it.each(["matchdayResult", "matchday-result", "spieltagsergebnis"])("`?view=%s` landet auf Nach dem Spieltag", (alt) => {
    expect(istAlterSpieltagsergebnisLink(alt)).toBe(true);
    expect(normalizeFoundationViewParam(alt)).toBe("nachDemSpieltag");
  });

  it("die neue Seite bleibt über ihre eigenen Namen erreichbar", () => {
    expect(normalizeFoundationViewParam("nachDemSpieltag")).toBe("nachDemSpieltag");
    expect(normalizeFoundationViewParam("nach-dem-spieltag")).toBe("nachDemSpieltag");
  });

  it("ein altes Inbox-Ziel fällt nicht auf Home zurück und trägt den Namen der neuen Seite", () => {
    expect(normalizeInboxTargetView("matchdayResult")).toBe("nachDemSpieltag");
    expect(resolveInboxTargetViewLabel("matchdayResult")).toBe("Nach dem Spieltag");
  });

  it("die Seite hat keinen Knopf mehr zur Alt-Ansicht und der Router hängt sie nicht mehr ein", () => {
    const seite = readFileSync(join(process.cwd(), "app/foundation/nach-dem-spieltag/NachDemSpieltag.tsx"), "utf8");
    expect(seite).not.toContain("matchdayResult");
    const router = readFileSync(join(process.cwd(), "app/foundation/FoundationShellRouterBody.tsx"), "utf8");
    expect(router).not.toContain("FoundationShellRouterMatchdayResult");
  });
});
