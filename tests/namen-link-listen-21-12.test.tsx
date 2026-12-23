import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

import { NamenLink } from "@/components/foundation/broadcast";

const quelle = (pfad: string) => readFileSync(pfad, "utf8");

describe("Namen-Link in den Hauptlisten (Chris 21.12.)", () => {
  it("NamenLink: Knopf oder Span mit Rolle link", () => {
    const knopf = renderToStaticMarkup(<NamenLink onOpen={() => undefined}>Amber</NamenLink>);
    expect(knopf).toContain("<button");
    expect(knopf).toContain("bc-name");
    const span = renderToStaticMarkup(<NamenLink als="span" onOpen={() => undefined}>Amber</NamenLink>);
    expect(span).toContain('role="link"');
    expect(span).toContain('tabindex="0"');
    expect(span).not.toContain("<button");
  });

  it("jede Hauptliste setzt den NamenLink ein", () => {
    const dateien = [
      "app/foundation/team-modern/TeamModern.tsx",
      "app/foundation/team-modern/TeamDepthChart.tsx",
      "app/foundation/team-modern/TeamEinsaetze.tsx",
      "app/foundation/team-modern/TeamVertraege.tsx",
      "app/foundation/team-modern/TeamTransfers.tsx",
      "app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx",
      "app/foundation/season-v2/SeasonStandingsModern.tsx",
      "app/foundation/transfermarkt-modern/TransfermarktModern.tsx",
      "app/foundation/transfermarkt-modern/KaderAnsichten.tsx",
      "app/foundation/scouting-modern/ScoutingModern.tsx",
      "app/foundation/scouting-auftraege/ScoutAuftraegeSeite.tsx",
      "app/foundation/inbox-v2/PostfachModern.tsx",
      "app/foundation/spielplan-modern/SpielplanSpiel.tsx",
      "app/foundation/spielplan-modern/SpielplanLage.tsx",
    ];
    for (const d of dateien) expect(quelle(d), d).toContain("<NamenLink");
  });

  it("Saisonstand: Teamnamen öffnen das Teamprofil", () => {
    const q = quelle("app/foundation/season-v2/saisonstand/Tabelle.tsx");
    expect(q).toContain("ctx.onOpenTeam(team.id)");
    expect(q).toContain('testId="ssm-team-name"');
  });

  it("Zeilenklick wählt nur: kein Zeilenklick öffnet mehr das Profil", () => {
    expect(quelle("app/foundation/team-modern/TeamModern.tsx")).not.toMatch(/onClick=\{\(\) => void props\.openPlayerDrawerById\(player\.id, entry\.id\)\}/);
    expect(quelle("app/foundation/team-modern/TeamVertraege.tsx")).not.toContain("onClick={() => onOpenSpieler(z)}");
    expect(quelle("app/foundation/team-modern/TeamTransfers.tsx")).not.toContain("onClick={() => onOpenSpieler(z.playerId)}");
    const markt = quelle("app/foundation/transfermarkt-modern/TransfermarktModern.tsx");
    expect(markt).not.toContain("klickAuswahlOderProfil");
    expect(quelle("app/foundation/transfermarkt-modern/KaderAnsichten.tsx")).not.toContain("klickAuswahlOderProfil");
  });

  it("Zeilen-Wahl-Baustein und CSS sind da, der Name bricht in Spielplan-Tabellen um", () => {
    expect(quelle("components/foundation/broadcast/ZeilenWahl.ts")).toContain("is-gewaehlt");
    const css = quelle("components/foundation/broadcast/broadcast.css");
    expect(css).toContain(".bc-zeile-wahl.is-gewaehlt");
    expect(css).toMatch(/\.bc-name \{[^}]*white-space: inherit/);
  });
});
