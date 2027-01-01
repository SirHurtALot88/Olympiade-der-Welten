import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import TvGelderAnsicht from "@/app/foundation/sponsors-v2/TvGelderAnsicht";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { tvGeldDerSaison } from "@/lib/sponsors/tv-geld";
import { baueTvGelderSeite } from "@/lib/sponsors/tv-gelder-seite";

vi.setConfig({ testTimeout: 240_000 });

describe("TV-Gelder vor dem ersten Spieltag", () => {
  const basis = structuredClone(createSingleplayerGameState());
  basis.scenarioMeta = { ...(basis.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  basis.seasonState.leagueByTeamId = Object.fromEntries(basis.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  const gs: GameState = stempleLigageldNeuesSpiel(
    stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(basis))),
  );
  const id = gs.teams[0]!.teamId;

  it("Saison 1 ohne Spieltag: nur der Sockel ist sicher, die Leistung ist eine Spanne", () => {
    const seite = baueTvGelderSeite(gs, id)!;
    expect(seite.offen).toBe(true);
    const html = renderToStaticMarkup(createElement(TvGelderAnsicht, { s: seite }));
    expect(html).toContain("Noch keine Tabelle");
    expect(html).not.toContain("Stand: Tabelle von heute");
    expect(html).toContain(" bis ");
    const tv = tvGeldDerSaison(gs, id, true)!;
    expect(tv.spanne).toEqual({ min: seite.team.min, max: seite.team.max });
    expect(tv.spanne!.min).toBeCloseTo(tv.sockel, 1);
  });

  it("nach dem ersten Spieltag: wieder der Stand der Tabelle, keine Spanne", () => {
    const gespielt = {
      ...gs,
      seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: gs.seasonState.seasonId, matchdayId: gs.season.matchdayIds[0]! }] },
    } as unknown as GameState;
    const seite = baueTvGelderSeite(gespielt, id)!;
    expect(seite.offen).toBe(false);
    expect(seite.ohneTabelle).toBe(false);
    expect(renderToStaticMarkup(createElement(TvGelderAnsicht, { s: seite }))).toContain("Stand: Tabelle von heute");
    expect(tvGeldDerSaison(gespielt, id, true)!.spanne).toBeNull();
  });
});
