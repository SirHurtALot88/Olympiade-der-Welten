import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Chris 07.12.: Klassen bei Spielern immer in Klassenfarbe (Formkarten). Ein Helfer: app/foundation/KlassenFarbTag.tsx.
const SEITEN: Record<string, RegExp[]> = {
  "ausruestung/AusruestenAnsicht.tsx": [/\{spieler\.className\}/, /\{z\.klasse\}/],
  "form-bilanz/FormBilanzModern.tsx": [/\{s\.className\}/],
  "team-modern/TeamModern.tsx": [/<small>\{s\.row\.player\.className\}/],
  "team-modern/TeamVertraege.tsx": [/\{z\.className\}/],
  "team-modern/TeamTransfers.tsx": [/\{z\.klasse\}/],
  "spieler-modern/SpielerModern.tsx": [/<small>\{z\.klasse\}/],
  "training-modern/PlanR2.tsx": [/\{z\.klasse\}/, /\{zeile\.klasse\}/, /\{p\.className\}/],
  "training-compact/TrainingCompactNewLook.tsx": [/\{row\.player\.className\}\s*\n/],
  "marketing/MarketingModern.tsx": [/\{z\.className\} ·/],
  "marketing/AushaengeschildAnsicht.tsx": [/\{p\?\.className\}/, /<b>\{spieler\?\.className\}/, /\{vorlieben\.klasse\}/],
  "office/OfficePraemienTab.tsx": [/\{z\.className\}/],
  "season-v2/SeasonStandingsNewLook.tsx": [/>\{eintrag\.className\}</],
  "transfermarkt-lab/TransfermarktLabClient.tsx": [/\{item\.className\}/],
  "PlayerGeneratorPanelNewLook.tsx": [/\{(currentDraft|candidate|draft)\.generated\.className\} ·/, /classSuggestion\.className\} ·/],
  "home-v2/ManagerOfficeClient.tsx": [/\$\{entry\.className\}/],
};

describe("Klassenfarben (Chris 07.12.)", () => {
  for (const [datei, verboten] of Object.entries(SEITEN)) {
    it(`${datei}: Klasse läuft über KlassenFarbTag`, () => {
      const roh = readFileSync(`app/foundation/${datei}`, "utf8");
      const q = roh.replace(/className=\{[^}]*\}/g, "className=X");
      expect(roh).toContain("<KlassenFarbTag");
      for (const muster of verboten) expect(q).not.toMatch(muster);
    });
  }
});
