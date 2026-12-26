/**
 * Sponsorentermin rechtzeitig (26.12., Spur Menschen M11a): letzte Gelegenheit, KI-Entscheidung im Postfach, Karte; nur mit dem Teil
 * "sponsortermin" der `menschenRegel` (neue Spiele), sonst wie bisher.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { dreiKartenFuer } from "@/lib/foundation/drei-karten";
import { buildSponsorTerminMeldungen } from "@/lib/foundation/inbox-sponsor-termin";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { entscheideTermin, erzeugeTermine, sponsorTermine } from "@/lib/sponsors/sponsor-topf-termine";

const SPIELTAGE = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

function stand(opts: { spieltag: number; regel?: boolean }): GameState {
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "s1", matchdayIds: SPIELTAGE, currentMatchday: opts.spieltag },
    matchdayState: { matchdayId: `md-${opts.spieltag}`, status: "planning" },
    teams: [{ teamId: "A-A", name: "A", humanControlled: true, cash: 50 }],
    players: [{ id: "p1", name: "Camille", rating: 50 }],
    rosters: [{ teamId: "A-A", playerId: "p1" }],
    seasonState: {
      seasonId: "s1",
      matchdayResults: [],
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local" } },
      sponsorRegel: {
        seasonId: "s1",
        version: "sterne",
        termine: [{ id: "termin:s1:A-A:3", seasonId: "s1", teamId: "A-A", nachSpieltag: 3, status: "offen", spielerId: "p1", betrag: 1.5 }],
      },
    },
  } as unknown as GameState;
  return opts.regel === false ? roh : stempleMenschenRegelNeuesSpiel(roh);
}

const meldungen = (gs: GameState) => buildSponsorTerminMeldungen({ saveId: "save", gameState: gs, teamId: "A-A", teamName: "A", createdAt: "2026-12-26T00:00:00Z" });

/** Der Abschluss von Spieltag `index`, wie er den Stand weiterschiebt. */
const abschluss = (gs: GameState, index: number) =>
  erzeugeTermine({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: SPIELTAGE[index]! } }, index);

describe("Sponsorentermin im Postfach", () => {
  it("offen steht er bei den Entscheidungen; vor dem letzten Abschluss kommt er neu als letzte Gelegenheit", () => {
    const [erst] = meldungen(stand({ spieltag: 4 }));
    expect(erst).toMatchObject({ severity: "warning", title: "Sponsorentermin", itemId: "sponsor_termin:save:termin:s1:A-A:3" });
    const gs = abschluss(stand({ spieltag: 4 }), 4);
    expect(sponsorTermine(gs)[0]!.status).toBe("offen");
    const [letzte] = meldungen(gs);
    expect(letzte).toMatchObject({ title: "Sponsorentermin: letzte Gelegenheit", itemId: "sponsor_termin:save:termin:s1:A-A:3:letzte" });
    expect(letzte!.description).toContain("beim nächsten Spieltagsabschluss");
    expect(letzte!.description).toContain("Camille hat dafür");
  });

  it("ohne Antwort entscheidet die KI und sagt es im Postfach", () => {
    const gs = abschluss(abschluss(stand({ spieltag: 4 }), 4), 5);
    expect(sponsorTermine(gs)[0]).toMatchObject({ entschiedenVon: "ki", ohneAntwort: true });
    const [meldung] = meldungen(gs);
    expect(meldung).toMatchObject({ source: "sponsor_topf_termin_ki", severity: "info", title: "Sponsorentermin: Die KI hat entschieden" });
    expect(meldung!.description).toContain("Termin nach Spieltag 3 kam keine Antwort. Die KI hat");
  });

  it("wer selbst antwortet oder an die KI gibt, bekommt keinen Hinweis", () => {
    for (const antwort of ["zusagen", "absagen", "ki"] as const) {
      const r = entscheideTermin(stand({ spieltag: 4 }), "termin:s1:A-A:3", antwort, "mensch");
      expect(r.error).toBeUndefined();
      expect(meldungen(r.gameState)).toEqual([]);
    }
  });

  it("alter Spielstand ohne den Teil: Meldung wie bisher, nach dem Verfall still", () => {
    const alt = stand({ spieltag: 5, regel: false });
    expect(meldungen(alt)).toMatchObject([{ severity: "info", title: "Sponsorentermin", itemId: "sponsor_termin:save:termin:s1:A-A:3" }]);
    expect(meldungen(alt)[0]!.description).toContain("ein benannter Spieler");
    const danach = abschluss(alt, 5);
    expect(sponsorTermine(danach)[0]!.status).not.toBe("offen");
    expect(sponsorTermine(danach)[0]!.ohneAntwort).toBeUndefined();
    expect(meldungen(danach)).toEqual([]);
  });

  it("Karte: ein Anliegen, das zur letzten Gelegenheit vorgeht", () => {
    const karten = (gs: GameState) => dreiKartenFuer({ gameState: stempleSaisonKalenderNeuesSpiel(gs), teamId: "A-A", items: meldungen(gs) })!.karten;
    const offen = karten(stand({ spieltag: 4 }));
    expect(offen).toMatchObject([{ bereich: "verein", schluessel: "sponsor_termin:termin:s1:A-A:3", verfaelltJetzt: false }]);
    expect(karten(stand({ spieltag: 5 }))).toMatchObject([{ schluessel: "sponsor_termin:termin:s1:A-A:3", verfaelltJetzt: true }]);
  });
});
