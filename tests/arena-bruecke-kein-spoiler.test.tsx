/**
 * KEIN SPOILER VOR „DISZIPLIN WERTEN“ (Chris, 16.12., Prüf-Durchgang b2).
 *
 * Disziplinen über die PPS-Duell-Brücke (Staffel, Fechten, Wettessen, Football, Basketball, I Spy) hatten das gebuchte Ergebnis
 * („0 : 10“, Platz, PP je Spieler) schon vor dem Klick auf „Disziplin werten“ im Bild. Diese Datei prüft das Markup der Brücken-Ansicht:
 * vor dem Werten steht nur Aufstellung und Paarung, nach dem Werten stehen die Zahlen da.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ArenaBrueckeAnsicht from "@/app/foundation/battle-arena/ArenaBrueckeAnsicht";
import type { DisciplineTeamResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

function zeile(teamId: string, extra: Record<string, unknown>, pp: [number, number]): DisciplineTeamResolvePreview {
  return {
    teamId,
    teamName: teamId,
    disciplineId: "fechten",
    disciplineSide: "d1",
    teamPoints: 10,
    ergebnisNormiert: [10, 0],
    duellSeiten: [274.6, 332],
    entries: [
      { playerId: `${teamId}-a`, playerName: `Alpha ${teamId}`, slotIndex: 0, pointsAwarded: pp[0], isCaptain: false },
      { playerId: `${teamId}-b`, playerName: `Beta ${teamId}`, slotIndex: 1, pointsAwarded: pp[1], isCaptain: false },
    ],
    ...extra,
  } as unknown as DisciplineTeamResolvePreview;
}

const namen = (id: string) => `Team ${id}`;
const ERGEBNIS = "Niederlage gegen Team G 274,6 : 332 → 0 : 10";

function duell(gewertet: boolean) {
  return renderToStaticMarkup(
    <ArenaBrueckeAnsicht
      disciplineId="fechten"
      disziplinName="Fechten"
      zeilen={[zeile("H", { opponentTeamId: "G" }, [41.7, 33.2]), zeile("G", { opponentTeamId: "H" }, [55.5, 48.1])]}
      eigenesTeamId="H"
      teamName={namen}
      ergebnisText={ERGEBNIS}
      gewertet={gewertet}
      nummerText="Disziplin 2 von 2"
    />,
  );
}

function vierer(gewertet: boolean) {
  const pod = (platz: number) => ({ miniDmPod: { teamIds: ["A", "B", "C", "D"], platz } });
  return renderToStaticMarkup(
    <ArenaBrueckeAnsicht
      disciplineId="staffel"
      disziplinName="Staffel"
      zeilen={[
        zeile("A", pod(4), [11.1, 12.2]),
        zeile("B", pod(1), [66.6, 77.7]),
        zeile("C", pod(3), [22.2, 23.3]),
        zeile("D", pod(2), [44.4, 45.5]),
      ]}
      eigenesTeamId="A"
      teamName={namen}
      ergebnisText="Platz 4 von 4 → 0 · 0 Pkt."
      gewertet={gewertet}
      nummerText={null}
    />,
  );
}

describe("Brücken-Ansicht zeigt das Ergebnis erst nach dem Werten", () => {
  it("Duell vor dem Werten: kein Ergebnistext, keine Zahlen, keine PP", () => {
    const html = duell(false);
    expect(html).toContain('data-gewertet="0"');
    expect(html).not.toContain("arena-bruecke-ergebnis");
    expect(html).not.toContain(ERGEBNIS);
    expect(html).not.toMatch(/274|332|41,7|33,2|55,5|48,1/);
    expect(html).not.toContain("Gewertet");
    // Aufstellung und Paarung bleiben sichtbar.
    expect(html).toContain("Alpha H");
    expect(html).toContain("Team G");
  });

  it("Duell nach dem Werten: Ergebnis, Spielstand und PP stehen da", () => {
    const html = duell(true);
    expect(html).toContain('data-gewertet="1"');
    expect(html).toContain("arena-bruecke-ergebnis");
    expect(html).toContain("0 : 10");
    expect(html).toMatch(/41,7/);
  });

  it("Vierer-Feld vor dem Werten: keine Platzierung, keine Reihenfolge nach Platz, keine PP", () => {
    const html = vierer(false);
    expect(html).not.toMatch(/Platz \d/);
    expect(html).not.toContain("arena-bruecke-ergebnis");
    expect(html).not.toMatch(/66,6|77,7|44,4|11,1/);
    // Reihenfolge: eigenes Team zuerst, danach die Paarung (nicht B vor D nach dem Platz).
    const pos = (id: string) => html.indexOf(`data-team-id="${id}"`);
    expect(pos("A")).toBeGreaterThan(-1);
    expect(pos("A")).toBeLessThan(pos("B"));
    expect(pos("B")).toBeLessThan(pos("C"));
    expect(pos("C")).toBeLessThan(pos("D"));
  });

  it("Vierer-Feld nach dem Werten: Reihenfolge nach Platz und Platzangabe", () => {
    const html = vierer(true);
    expect(html).toContain("Platz 1");
    const pos = (id: string) => html.indexOf(`data-team-id="${id}"`);
    expect(pos("B")).toBeLessThan(pos("D"));
    expect(pos("D")).toBeLessThan(pos("C"));
    expect(pos("C")).toBeLessThan(pos("A"));
  });
});
