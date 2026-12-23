/** Abschluss-Bestätigung (Chris 22.12.): „X hat zugestimmt“, Akzeptieren oder Abbrechen; Verfall am Fensterende. */
import { describe, expect, it } from "vitest";

import { buildAbschlussMeldungen } from "@/lib/foundation/inbox-abschluss";
import { istOffeneAusfallPflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import {
  angebotVomKaeuferBestaetigt,
  angebotWartetAufBestaetigung,
  bestaetigeAbschluss,
  brecheAbschlussAb,
  offeneBestaetigungenFuer,
  ohneUnbestaetigteVorvertraege,
  verfalleUnbestaetigte,
} from "@/lib/market/abschluss-bestaetigung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

type Opt = { aktuell?: number; alt?: boolean; angebot?: Record<string, unknown>; mensch?: string[]; vormerkungen?: unknown[]; vorvertraege?: unknown[] };

function spielstand(opt: Opt = {}) {
  const aktuell = opt.aktuell ?? 4;
  const mensch = new Set(opt.mensch ?? ["M1"]);
  const team = (teamId: string) => ({ teamId, name: `Team ${teamId}`, cash: 100, humanControlled: mensch.has(teamId) });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      ...(opt.alt ? {} : { abschlussBestaetigung: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } }),
      angebote: [
        { id: "a1", seasonId: "season-2", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r1", betrag: 12, status: "angenommen", reserviert: 12, ...opt.angebot },
      ],
      kaufVormerkungen: opt.vormerkungen ?? [],
      vorvertraege: opt.vorvertraege ?? [],
    },
    rosters: [{ id: "r1", playerId: "p1", teamId: "V1", contractLength: 3 }],
    teams: [team("M1"), team("V1"), team("K1")],
    players: [{ id: "p1", name: "Anna" }],
    disciplines: [],
    logs: [],
  } as never;
}

const liste = (gs: never) => (gs as unknown as { seasonState: { angebote: Array<Record<string, unknown>>; kaufVormerkungen: unknown[] } }).seasonState;

describe("wer bestaetigen muss", () => {
  it("der Kaeufer immer, der Verkaeufer nur nach angenommener Gegenforderung; KI bestaetigt selbst", () => {
    const gs = spielstand({ mensch: ["M1", "V1"] });
    expect(offeneBestaetigungenFuer(gs, "M1").map((e) => e.rolle)).toEqual(["kaeufer"]);
    expect(offeneBestaetigungenFuer(gs, "V1")).toEqual([]);
    const gegen = spielstand({ mensch: ["M1", "V1"], angebot: { gegenAngenommen: true } });
    expect(offeneBestaetigungenFuer(gegen, "V1").map((e) => e.rolle)).toEqual(["verkaeufer"]);
    const ki = spielstand({ angebot: { kaeuferTeamId: "K1" } });
    expect(offeneBestaetigungenFuer(ki, "K1")).toEqual([]);
  });

  it("ohne Stempel (laufender Spielstand) gibt es keine Bestaetigung", () => {
    expect(offeneBestaetigungenFuer(spielstand({ alt: true }), "M1")).toEqual([]);
  });
});

describe("Akzeptieren und Abbrechen", () => {
  it("Akzeptieren macht das Angebot fest", () => {
    const r = bestaetigeAbschluss(spielstand(), "M1", "angebot", "a1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const a = liste(r.gameState as never).angebote[0] as never;
    expect(angebotWartetAufBestaetigung(r.gameState, a)).toBe(false);
    expect(angebotVomKaeuferBestaetigt(r.gameState, a)).toBe(true);
    expect(bestaetigeAbschluss(r.gameState, "M1", "angebot", "a1").ok).toBe(false);
  });

  it("Abbrechen gibt das Geld frei, kostet nichts", () => {
    const r = brecheAbschlussAb(spielstand(), "M1", "angebot", "a1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(liste(r.gameState as never).angebote[0]).toMatchObject({ status: "zurueckgenommen", reserviert: 0 });
    expect((r.gameState as unknown as { teams: Array<{ cash: number }> }).teams[0]!.cash).toBe(100);
  });

  it("Zusage an einen Vertragslosen: Abbrechen entfernt sie", () => {
    const eintrag = { id: "v1", teamId: "M1", seasonId: "season-2", playerId: "p1", zusage: { abloese: 0 }, bestaetigung: "offen" };
    const r = brecheAbschlussAb(spielstand({ vormerkungen: [eintrag], angebot: { status: "offen" } }), "M1", "zusage", "v1");
    expect(r.ok).toBe(true);
    if (r.ok) expect(liste(r.gameState as never).kaufVormerkungen).toEqual([]);
  });
});

describe("Verfall", () => {
  it("am Fensterende (nach Spieltag 1 bzw. nach der Mitte) verfaellt, was offen ist, sonst nicht", () => {
    const gs = spielstand({ aktuell: 5 });
    expect(verfalleUnbestaetigte(gs)).toBe(gs);
    for (const aktuell of [2, 12]) {
      const nach = verfalleUnbestaetigte(spielstand({ aktuell }));
      expect(liste(nach as never).angebote[0]).toMatchObject({ status: "verfallen", reserviert: 0 });
    }
  });

  it("ein unbestaetigter Vorvertrag gilt am Saisonende nicht", () => {
    const vorvertrag = { id: "vv1", seasonId: "season-2", zielTeamId: "M1", vonTeamId: "V1", playerId: "p1", status: "zugesagt", bestaetigungOffen: true };
    const nach = ohneUnbestaetigteVorvertraege(spielstand({ vorvertraege: [vorvertrag] }));
    expect((nach as unknown as { seasonState: { vorvertraege: Array<{ status: string }> } }).seasonState.vorvertraege[0]!.status).toBe("gescheitert");
  });
});

describe("Postfach", () => {
  it("ungelesen rote Pflicht-Meldung, gelesen gelb", () => {
    const eingabe = { saveId: "s", team: { teamId: "M1", name: "Team M1" } as never, controlMode: "manual", createdAt: "2026-01-01" };
    const [meldung] = buildAbschlussMeldungen({ ...eingabe, gameState: spielstand() });
    expect(meldung).toMatchObject({ title: "Anna hat zugestimmt", severity: "critical", status: "open" });
    expect(istOffeneAusfallPflicht(meldung!)).toBe(true);
    expect(buildAbschlussMeldungen({ ...eingabe, gameState: spielstand({ alt: true }) })).toEqual([]);
  });
});
