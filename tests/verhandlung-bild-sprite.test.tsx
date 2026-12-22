/**
 * BILD UND SPRITE IN JEDER VERHANDLUNG (Chris 29.11.: „bei den Verhandlungen der Spieler immer das BILD UND den Sprite zeigen, also
 * auch auf dem TM: Kauf, Verkauf, Verlängerung“). Waechter:
 *  1. der Baustein rendert Porträt UND Figur; ohne Figur bzw. Bild steht ein ruhiger Platzhalter, nie ein Fehlertext;
 *  2. der Verhandlungstisch (Kauf UND Verlängerung) zeigt beides im Kopf;
 *  3. jedes Verkaufsfenster (Verkaufsfenster der Shell, Verkaufs-Einschätzung, Verkauf im Kader) bindet den Baustein ein;
 *  4. kein Fenster hängt wieder an einem „Figur ODER Bild“.
 * Doku: docs/design/verhandlung-bild-sprite-29-11.md.
 */
import fs from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import VerkaufsTisch from "@/app/foundation/transfermarkt-modern/VerkaufsTisch";
import type { GameState } from "@/lib/data/olyDataTypes";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";
import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import VerhandlungsTisch, { type TischProps } from "@/app/foundation/transfermarkt-modern/VerhandlungsTisch";
import figuren from "@/data/generated/figuren-sprites.json";
import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";

export function verkaufsZustand(spielerId: string, vermittler: "neu" | "alt" = "alt"): GameState {
  return {
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 1, matchdayIds: ["md-1"], totalMatchdays: 20 },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "open" },
    teams: [makeTeam({ teamId: "team-1", shortCode: "T1", name: "Test United", cash: 50, budget: 100 })],
    teamIdentities: [makeTeamIdentity({ teamId: "team-1" })],
    teamStrategyProfiles: [],
    players: [makePlayer({ id: spielerId, name: "Test Spieler", salaryDemand: 10 })],
    rosters: [makeRosterEntry({ id: "r1", teamId: "team-1", playerId: spielerId, salary: 9.6 })],
    disciplines: [],
    transferHistory: [],
    playerProgressionEvents: [],
    seasonState: { seasonId: "season-2", spielervermittler: { seasonId: "season-2", wechsel: [{ ab: null, format: vermittler }] }, boardConfidence: {}, loans: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], formCards: [], facilityEvents: [], teamFacilities: {} },
  } as unknown as GameState;
}

function verkauf(spielerId: string, vermittler: "neu" | "alt" = "alt"): string {
  return renderToStaticMarkup(
    <VerkaufsTisch
      subject={{ activePlayerId: "r1", playerId: spielerId, playerName: "Test Spieler", className: "POW", race: "Mensch", portraitUrl: "/p.png" }}
      preview={{ canSell: true, blockingReasons: [], warnings: [], player: null, team: null, activePlayer: { id: "r1", playerId: spielerId, status: "active", contractLength: 1, salary: 9.6, purchasePrice: null, currentValue: null, joinedSeasonId: "season-1" }, cashBefore: 50, cashAfter: 80, rosterBefore: 9, rosterAfter: 8, teamSalaryBefore: 50, teamSalaryAfter: 40, marketValueReference: 34.8, saleFactor: 1.01, salePrice: 35, buyoutCost: 4.3, netProceeds: 30.7, profit: 1, salaryReduction: 9.6, projectedReadinessAfterSell: null, coaching: null }}
      busy={false}
      error={null}
      gameState={verkaufsZustand(spielerId, vermittler)}
      teamId="team-1"
      readOnly={false}
      riskAcknowledged={false}
      onRiskAcknowledgedChange={() => {}}
      onSchliessen={() => {}}
      onVerkaufen={() => {}}
    />,
  );
}

const lies = (datei: string) => fs.readFileSync(path.join(process.cwd(), datei), "utf8");

const MIT_FIGUR = Object.keys((figuren as { figuren?: object }).figuren ?? figuren).find((id) => getFigurSpriteForPlayer(id) != null) ?? "";
const OHNE_FIGUR = "spieler-ohne-figur-test";

function tisch(modus: "kauf" | "verl", playerId: string, bildUrl: string | null): string {
  const props: TischProps = {
    modus,
    saveId: "s",
    seasonId: "season-1",
    teamId: "t1",
    teamName: "Team Eins",
    source: "sqlite",
    controlMode: null,
    roomContext: null,
    playerId,
    name: "Test Spieler",
    klasse: "POW",
    rasse: "Mensch",
    bildUrl,
    kulisseUrl: null,
    disziplinName: "Hockey",
    eignungText: null,
    wirkungen: [],
    disziplinNamen: {},
    cash: 100,
    teamGehalt: 10,
    kader: 8,
    kaderMin: 8,
    gesperrtGrund: null,
    onSchliessen: () => {},
    onAbgeschlossen: () => {},
  };
  return renderToStaticMarkup(<VerhandlungsTisch {...props} />);
}

describe("Bild und Sprite in der Verhandlung", () => {
  it("es gibt eine Figur zum Testen", () => {
    expect(MIT_FIGUR).not.toBe("");
    expect(getFigurSpriteForPlayer(OHNE_FIGUR)).toBeNull();
  });

  it("Baustein: Porträt und Figur zusammen", () => {
    const html = renderToStaticMarkup(<SpielerBildUndFigur playerId={MIT_FIGUR} name="Anna" portraitUrl="/p.png" />);
    expect(html).toContain('data-testid="spieler-bild"');
    expect(html).toContain('data-testid="player-pixel-sprite"');
    expect(html).not.toContain("spieler-figur-leer");
  });

  it("Baustein: ohne Figur ruhiger Platzhalter, ohne Bild Initialen", () => {
    const html = renderToStaticMarkup(<SpielerBildUndFigur playerId={OHNE_FIGUR} name="Anna Beispiel" portraitUrl={null} />);
    expect(html).toContain('data-testid="spieler-figur-leer"');
    expect(html).toContain('data-testid="spieler-bild-leer"');
    expect(html).not.toMatch(/Fehler|error|undefined/i);
  });

  for (const modus of ["kauf", "verl"] as const) {
    it(`Verhandlungstisch ${modus}: Porträt und Figur im Kopf`, () => {
      const html = tisch(modus, MIT_FIGUR, "/p.png");
      expect(html).toContain('data-testid="spieler-bild"');
      expect(html).toContain('data-testid="player-pixel-sprite"');
    });
    it(`Verhandlungstisch ${modus}: Spieler ohne Figur zeigt Bild und Platzhalter`, () => {
      const html = tisch(modus, OHNE_FIGUR, "/p.png");
      expect(html).toContain('data-testid="spieler-bild"');
      expect(html).toContain('data-testid="spieler-figur-leer"');
    });
  }

  for (const [titel, id] of [["mit Figur", MIT_FIGUR], ["ohne Figur", OHNE_FIGUR]] as const) {
    it(`Verkaufsfenster ${titel}: Fenster mit Bild, Figur(-Platzhalter), Einheit C und Vorstands-Zeile`, () => {
      const html = verkauf(id);
      expect(html).toContain('data-testid="tm-verkaufs-tisch"');
      expect(html).toContain('data-testid="spieler-bild"');
      expect(html).toContain(id === MIT_FIGUR ? 'data-testid="player-pixel-sprite"' : 'data-testid="spieler-figur-leer"');
      expect(html).toContain("Restgehalt zahlt der Verkäufer");
      expect(html).toContain("Davon ausgebbar");
      expect(html).toContain("Gehalt frei, zu 100 % in den Gehaltstopf");
      expect(html).toContain("35,0 C");
      expect(html).not.toMatch(/Mio|Faktor [0-9,]+×|Aufstellung ungültig/);
    });

    it(`Verkaufsfenster ${titel} mit Spielervermittler: Bild und nur die zwei Wege, kein Sofortverkauf`, () => {
      const html = verkauf(id, "neu");
      expect(html).toContain('data-testid="spieler-bild"');
      expect(html).toContain(id === MIT_FIGUR ? 'data-testid="player-pixel-sprite"' : 'data-testid="spieler-figur-leer"');
      expect(html).toContain('data-testid="tm-weg-selbst"');
      expect(html).toContain("Gehalt frei, zu 100 % in den Gehaltstopf");
      expect(html).not.toContain('data-testid="tm-verkaufen"');
      expect(html).not.toContain("Restgehalt zahlt der Verkäufer");
      expect(html).not.toMatch(/Mio|Faktor [0-9,]+×|Aufstellung ungültig/);
    });
  }

  it("Verhandlungstisch: Chancen mit Überschrift und Beschriftung", () => {
    const html = tisch("kauf", MIT_FIGUR, "/p.png");
    expect(html).toContain("Verhandlungschancen");
    for (const wort of ["Zusage", "Nachforderung", "Absage"]) expect(html).toContain(wort);
  });

  it("Verkaufsfenster, Verkaufs-Einschätzung und Kader-Verkauf binden den Baustein ein", () => {
    for (const datei of [
      // Seit 07.12. steht die Bühne mit Porträt UND Figur einmal in `verkaufs-kontext.tsx`; Verkaufsfenster und Einschätzung binden sie ein.
      "app/foundation/transfermarkt-modern/verkaufs-kontext.tsx",
      "app/foundation/transfermarkt-modern/KaderAnsichten.tsx",
      "app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx",
    ]) {
      expect(lies(datei), datei).toContain("<SpielerBildUndFigur");
    }
  });

  it("kein Fenster entscheidet wieder „Figur ODER Bild“", () => {
    expect(lies("app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx")).not.toMatch(/figurUrl \?/);
    expect(lies("app/foundation/transfermarkt-modern/VerlaengerungsTischHost.tsx")).not.toContain("figurUrl");
  });
});

/** Befunde der Sichtprüfung in der echten App (29.11., Doku Abschnitt „Sichtprüfung“). */
describe("Sichtprüfung 29.11.: Funde aus der echten App", () => {
  it("Kaderränge, wenn er geht: rechnet ohne den Spieler gegen die Liga", async () => {
    const { kaderraengeWennErGeht } = await import("@/lib/market/abgang-kaderraenge");
    const gs = verkaufsZustand("p-a");
    const raenge = kaderraengeWennErGeht(gs, "team-1", "p-a");
    expect(raenge.length).toBe(20);
    for (const w of raenge) expect(w.nachherBest).toBeGreaterThanOrEqual(1);
    expect(kaderraengeWennErGeht(gs, "", "p-a")).toEqual([]);
  });

  it("Verlängerung und Verkaufsfenster zeigen „Kaderränge, wenn er geht“ (Mockup), das Verkaufsfenster ohne doppelte Kaderzeilen", () => {
    expect(lies("app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx")).toContain('data-testid="tisch-raenge-abgang"');
    expect(lies("app/foundation/transfermarkt-modern/VerlaengerungsTischHost.tsx")).toContain("kaderraengeWennErGeht(");
    expect(lies("app/foundation/transfermarkt-modern/TransfermarktModern.tsx")).toContain("raengeWennErGeht={");
    const verkauf = lies("app/foundation/transfermarkt-modern/VerkaufsTisch.tsx");
    expect(verkauf).toContain("<VerkaufsSpielerSpalte");
    expect(lies("app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx")).toContain("<VerkaufsSpielerSpalte");
    expect(verkauf).toContain("<KaderraengeWennErGeht");
    expect(lies("app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx")).toContain("<KaderraengeWennErGeht");
    expect(lies("app/foundation/transfermarkt-modern/verkaufs-kontext.tsx")).toContain('testId="tm-verkauf-raenge"');
    expect(verkauf).not.toContain("<h4>Was er dem Kader bedeutet</h4>");
  });

  it("Verkaufs-Einschätzung: die Shell bekommt ihren Zustand und zeigt sie auch auf der Team-Seite, Beträge in C", () => {
    const scope = lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");
    const bodyProps = scope.slice(scope.indexOf("const foundationShellRouterBodyProps = {"));
    expect(bodyProps).toContain("marketSellPeekSubject,");
    expect(bodyProps).toContain("marketSellPeekPreview,");
    expect(lies("app/foundation/FoundationShellRouterBody.tsx")).not.toContain('activeView !== "teams" && props.marketSellPeekSubject');
    const drawer = lies("app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx");
    expect(drawer).toContain("betragC(");
    expect(drawer).not.toContain("formatTransfermarktCurrency(");
  });

  it("Team-Seite: Verkaufen und Verlängern folgen dem Phasen-Riegel des Servers", () => {
    const team = lies("app/foundation/team-modern/TeamModern.tsx");
    expect(team).toContain('evaluateGamePhaseAction(gameState, "sell_players")');
    expect(team).toContain('evaluateGamePhaseAction(gameState, "renew_contract")');
  });
});
