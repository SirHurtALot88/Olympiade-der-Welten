import { describe, expect, it, vi } from "vitest";

import type { GameState, SponsorOffer } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";
import { stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { baueSterneAngebote, verschiedeneZiele, zielSchluessel } from "@/lib/sponsors/sponsor-sterne-angebote";

vi.setConfig({ testTimeout: 240_000 });

function grundspiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  const g = stempleSponsorVertragsformNeuesSpiel(
    stempleGeldRestNeuesSpiel(
      stempleSponsorTreueNeuesSpiel(
        stempleSponsorOhneRangNeuesSpiel(
          stempleGeldVerteilungNeuesSpiel(
            stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))),
          ),
        ),
      ),
    ),
  );
  return stempleGeldRestStandVorab(g);
}

const schluessel = (offers: SponsorOffer[]) =>
  offers.flatMap((o) => (o.sponsorSterne!.zielTyp ? [zielSchluessel(o.sponsorSterne!.zielTyp, o.sponsorSterne!.hausfarbe)] : []));

const ohneZiel = (o: SponsorOffer) => ({ ...o, components: o.components.filter((c) => c.componentId !== "sterne-ziel"), sponsorSterne: { ...o.sponsorSterne!, zielTyp: null } });

describe("Sponsorziele: drei Angebote, drei verschiedene Ziele", () => {
  it("ueber viele Saisons und alle Teams; Marke und Betraege bleiben, nur Doppel bekommen ein anderes Ziel", () => {
    const ohne = grundspiel();
    const mit = stempleSaisonKalenderNeuesSpiel(ohne);
    let doppelVorher = 0;
    for (let n = 1; n <= 40; n += 1) {
      const a = { ...ohne, season: { ...ohne.season, id: `season-${n}` } };
      const b = { ...mit, season: { ...mit.season, id: `season-${n}` } };
      for (const t of ohne.teams) {
        const alt = baueSterneAngebote(a, t.teamId);
        const neu = baueSterneAngebote(b, t.teamId);
        const k = schluessel(neu);
        expect(new Set(k).size, `${n} ${t.teamId}: ${k.join(", ")}`).toBe(k.length);
        expect(neu.map(ohneZiel)).toEqual(alt.map(ohneZiel));
        if (new Set(schluessel(alt)).size < schluessel(alt).length) doppelVorher += 1;
        else expect(neu).toEqual(alt);
      }
    }
    expect(doppelVorher).toBeGreaterThan(0);
  });

  it("dreimal dieselbe Messgroesse: zwei bekommen eine andere, gleiche Farbe zaehlt als gleich", () => {
    const drei = ["oben", "eigen", "sicher"].map((slot) => ({ slot, zielTyp: "farbplatz" as const, hausfarbe: "pow" as const, termine: 1 }));
    const tausch = verschiedeneZiele(drei, true, "x");
    expect(tausch.has("oben")).toBe(false);
    expect(new Set([...tausch.values(), "farbplatz"]).size).toBe(3);
  });
});
