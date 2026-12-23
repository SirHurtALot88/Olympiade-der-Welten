/**
 * TRANSFER-BILANZ: die Ansichten rendern aus dem gebuchten Datensatz (Office-Reiter, Karte auf „Nach dem Spieltag“), ohne Datensatz
 * zeigt der Reiter „Noch keine Bilanz“, und fremde Teams verraten nur ihren Rang (Chris 07.12., Punkt 5).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OfficeTransferBilanzTab } from "@/app/foundation/office/OfficeTransferBilanzTab";
import TransferBilanzKarte from "@/app/foundation/nach-dem-spieltag/TransferBilanzKarte";
import { bucheTransferBilanzNachSpieltag } from "@/lib/board/transfer-bilanz";
import type { GameState } from "@/lib/data/olyDataTypes";

import { baueTransferBilanzSpielstand } from "./helpers/transfer-bilanz-spielstand";

function gebucht() {
  const { gs, tage, team, teams } = baueTransferBilanzSpielstand();
  const mensch = { ...gs, teams: gs.teams.map((t) => (t.teamId === team.teamId ? { ...t, humanControlled: true } : t)) } as GameState;
  return { gs: bucheTransferBilanzNachSpieltag(mensch, tage[9]!, "t"), tage, team, teams };
}

describe("Transfer-Bilanz: Ansicht", () => {
  it("der Reiter zeigt Vorstand, Tabelle der Neuzugaenge, Gewichte und die Wirkung aufs Vertrauen", () => {
    const { gs, team } = gebucht();
    const html = renderToStaticMarkup(<OfficeTransferBilanzTab gameState={gs} teamId={team.teamId} />);
    expect(html).toContain("tb-tabelle");
    expect(html).toContain("So urteilt der Vorstand");
    expect(html).toContain("Wirkung aufs Vertrauen");
    expect(html).toContain("Erwartung gegen Ergebnis");
    // vier Neuzugaenge, vier Zeilen
    expect((html.match(/data-testid="tb-zeile"/g) ?? []).length).toBe(4);
    // Stufen-Woerter stehen als Stempel, keine Notenstufe neben einer Zahl
    expect(html).toMatch(/class="st u[0-5]/);
  });

  it("ohne Datensatz: der laufende Stand mit allen Neuzugaengen und dem Weg zum Urteil", () => {
    const { gs, team } = baueTransferBilanzSpielstand();
    const html = renderToStaticMarkup(<OfficeTransferBilanzTab gameState={gs} teamId={team.teamId} />);
    expect(html).toContain("office-bilanz-laufend");
    expect(html).toContain("Urteil des Vorstands");
    expect((html.match(/data-testid="office-bilanz-zeile"/g) ?? []).length).toBe(4);
  });

  it("fremde Teams: nur der Rang der Transferphase, keine Namen fremder Neuzugaenge", () => {
    const { gs, team, teams } = gebucht();
    // Zweites Team hat auch einen Neuzugang, damit es einen Rang bekommt.
    const fremd = gs.rosters.find((r) => r.teamId === teams[1]!.teamId)!;
    const name = gs.players.find((p) => p.id === fremd.playerId)!.name;
    const html = renderToStaticMarkup(<OfficeTransferBilanzTab gameState={gs} teamId={team.teamId} />);
    expect(html).not.toContain(name);
  });

  it("die Karte erscheint nur an Spieltag 10 und 20 und nur mit Datensatz", () => {
    const { gs, tage, team } = gebucht();
    const an = renderToStaticMarkup(<TransferBilanzKarte gameState={gs} teamId={team.teamId} matchdayId={tage[9]!} />);
    expect(an).toContain("nds-transfer-bilanz");
    expect(an).toContain("Transfer-Bilanz zur Halbzeit");
    expect(renderToStaticMarkup(<TransferBilanzKarte gameState={gs} teamId={team.teamId} matchdayId={tage[4]!} />)).toBe("");
    expect(renderToStaticMarkup(<TransferBilanzKarte gameState={gs} teamId={team.teamId} matchdayId={tage[19]!} />)).toBe("");
  });
});
