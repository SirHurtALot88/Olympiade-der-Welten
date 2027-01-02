import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

/**
 * WÄCHTER „Spieler und Teams sind anklickbar“ (Chris, 02.01.: „wieso keine links zum profil?“). Steht ein Spieler- oder Teamname
 * als eigener Elementinhalt da (`>{x.name}<`), gehört `SpielerLink`/`TeamLink` (oder `NamenLink`) darum. BESTAND zählt je Datei die
 * bewusst oder noch nicht verlinkten Stellen: eigene Überschriften, laufende Arena (Teamseite verließe sie), SVG, Altansichten und
 * Seiten, die gerade ein anderer Umbau hat (Home, Postfach, Finanzen, Nach-dem-Spieltag). Die Zahlen dürfen nur sinken.
 */
const NAME = /(?:>\s*)\{[\w?.!]*?(?:spielerName|playerName|teamName|\b(?:player|spieler|team|klub)\??\.name)\}\s*</;
const LINK = /(?:(?:Spieler|Team)(?:Bild)?Link|NamenLink)/;

const BESTAND: Record<string, number> = {
  "app/foundation/battle-arena/ArenaVorraum.tsx": 4,
  "app/foundation/battle-arena/FoundationBattleArenaHost.tsx": 3,
  "app/foundation/bestenliste/Rekorde.tsx": 1,
  "app/foundation/cockpit-v2/FoundationCockpitHost.tsx": 1,
  "app/foundation/cockpit-v2/FoundationCockpitPanel.tsx": 8,
  "app/foundation/contract-offer/ContractOfferClient.tsx": 1,
  "app/foundation/discipline-stage/DisciplineStageArena.tsx": 1,
  "app/foundation/discipline-stage/DisciplineStageHoverPreview.tsx": 1,
  "app/foundation/einstellungen-modern/EinstellungenModern.tsx": 1,
  "app/foundation/finances/FinanzenModern.tsx": 1,
  "app/foundation/finances/OffeneBoni.tsx": 1,
  "app/foundation/home-v2/ManagerOfficeClient.tsx": 1,
  "app/foundation/inbox-v2/PostfachModern.tsx": 1,
  "app/foundation/klub-akte/KlubAkteSeite.tsx": 1,
  "app/foundation/legacy-lineup-lab/FormMoralBausteine.tsx": 1,
  "app/foundation/legacy-lineup-lab/LineupAiPreviewPanel.tsx": 1,
  "app/foundation/legacy-lineup-lab/LineupNewLook.tsx": 1,
  "app/foundation/legacy-resolve-lab/LegacyResolveLabClient.tsx": 3,
  "app/foundation/nach-dem-spieltag/DieBesten.tsx": 1,
  "app/foundation/nach-dem-spieltag/NachDemSpieltag.tsx": 2,
  "app/foundation/nach-dem-spieltag/Tageswertung.tsx": 1,
  "app/foundation/prize-v2/FoundationPrizeV2NewLook.tsx": 1,
  "app/foundation/saisonende-feier/SaisonendeFeier.tsx": 1,
  "app/foundation/scouting-modern/ScoutingModern.tsx": 1,
  "app/foundation/season-preview-v2/SeasonPreviewNewLook.tsx": 1,
  "app/foundation/season-v2/SeasonStandingsNewLook.tsx": 5,
  "app/foundation/season-v2/saisonstand/SpielTip.tsx": 1,
  "app/foundation/season-v2/saisonstand/Verlauf.tsx": 1,
  "app/foundation/shell/FoundationSidebar.tsx": 1,
  "app/foundation/team-modern/TeamProfil.tsx": 2,
  "app/foundation/team-profile/TeamProfileNewLook.tsx": 5,
  "app/foundation/team-ueberblick/TeamUeberblick.tsx": 1,
  "app/foundation/teams-v2/FoundationTeamsDetailPanel.tsx": 4,
  "app/foundation/teams-v2/FoundationTeamsNewLook.tsx": 4,
  "app/foundation/training-compact/TrainingCompactNewLook.tsx": 1,
  "app/foundation/weltkarte/WeltkarteKlubs.tsx": 1,
  "app/foundation/weltkarte/WeltkarteSeite.tsx": 1,
  "components/foundation/awards/TeamMedaillen.tsx": 1,
  "components/foundation/team-portrait-card/FoundationTeamPortraitCard.tsx": 1,
};

function dateien(wurzel: string): string[] {
  return readdirSync(wurzel, { withFileTypes: true }).flatMap((e) => {
    const pfad = join(wurzel, e.name);
    return e.isDirectory() ? dateien(pfad) : e.name.endsWith(".tsx") ? [pfad] : [];
  });
}

describe("Wächter: Spieler- und Teamnamen sind Links", () => {
  it("keine neue Stelle ohne Link", () => {
    const zuViel = ["app/foundation", "components/foundation"].flatMap(dateien).flatMap((datei) => {
      const treffer = readFileSync(datei, "utf8")
        .split("\n")
        .map((zeile, i) => ({ zeile: zeile.trim(), nr: i + 1 }))
        .filter(({ zeile }) => NAME.test(zeile) && !LINK.test(zeile));
      const schluessel = datei.replaceAll("\\", "/");
      return treffer.length > (BESTAND[schluessel] ?? 0) ? treffer.map((t) => `${schluessel}:${t.nr} ${t.zeile}`) : [];
    });
    expect(zuViel, "Name ohne Link: <SpielerLink id={…}> bzw. <TeamLink id={…}> aus components/foundation/broadcast darum legen").toEqual([]);
  });

  it("SpielerLink/TeamLink: Link mit Kennung, ohne Kennung nur der Inhalt", () => {
    expect(renderToStaticMarkup(<SpielerLink id="p1">Amber</SpielerLink>)).toContain("<button");
    expect(renderToStaticMarkup(<TeamLink id="t1" als="span">Mortal Sin</TeamLink>)).toContain('role="link"');
    expect(renderToStaticMarkup(<SpielerLink id={null}>frei</SpielerLink>)).toBe("frei");
  });
});
