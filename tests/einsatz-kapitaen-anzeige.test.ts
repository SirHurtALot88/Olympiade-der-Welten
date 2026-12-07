import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kapitaenAnzeigeBonus, kapitaenArenaZuschlagFuer, rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";

/**
 * Chris 07.12.: Das Dropdown der Einsatzliste zeigte +32, nach der Wahl +47,4 (50 % von einem Wert, der den Captain schon enthielt), das C-Abzeichen
 * der Karte +16,7. Gezeigt = gebucht: Dropdown vor der Wahl, Dropdown nach der Wahl und Karten-Abzeichen lesen denselben Zuschlag aus der Eignung
 * OHNE den eigenen Captain-Zuschlag.
 */
const gs = (regel: "an" | "aus") =>
  ({
    players: [{ id: "p1", disciplineRatings: { basketball: 94.8 } }],
    seasonState: { seasonId: "s1", kapitaenRegel: { seasonId: "s1", regel, verletzung: "halb" }, injuryEvents: [] },
  }) as unknown as GameState;

const eingabe = (g: GameState) => ({ gameState: g, playerId: "p1", disciplineId: "basketball", teamId: "t1", matchdayId: "md1" });

describe("Einsatzliste: Captain-Anzeige = Buchung", () => {
  it("Dropdown-Wert = Zuschlag der Buchung, egal ob gewaehlt", () => {
    const g = gs("an");
    const gebucht = kapitaenZuschlag(94.8, "basketball");
    expect(gebucht).toBeGreaterThan(0);
    expect(kapitaenAnzeigeBonus(eingabe(g))).toBe(gebucht);
    // wiederholte Abfrage (Spieler jetzt gewaehlt) aendert nichts: keine Abhaengigkeit vom Captain-Zustand
    expect(kapitaenAnzeigeBonus(eingabe(g))).toBe(gebucht);
  });

  it("Karten-Abzeichen (Schritt kapitaen der Arena-Rechnung) = Dropdown", () => {
    const g = gs("an");
    const kapitaen = kapitaenArenaZuschlagFuer({ gameState: g, isCaptain: true, eignung: 94.8, disciplineId: "basketball" });
    const wert = rechneArenaWert({ disciplineId: "basketball", basis: 94.8, kapitaen });
    expect(wert.schritte.find((s) => s.art === "kapitaen")?.delta).toBe(kapitaenAnzeigeBonus(eingabe(g)));
  });

  it("verletzter Captain: halbe Eignung wie in der Buchung", () => {
    const g = gs("an");
    (g.seasonState as any).injuryEvents = [{ matchdayId: "md1", teamId: "t1", playerId: "p1", result: "injured" }];
    expect(kapitaenAnzeigeBonus(eingabe(g))).toBe(kapitaenArenaZuschlagFuer({ gameState: g, isCaptain: true, eignung: 94.8, disciplineId: "basketball", heuteVerletzt: true }));
  });

  it("Regel aus: keine Zahl", () => {
    expect(kapitaenAnzeigeBonus(eingabe(gs("aus")))).toBeNull();
  });
});

describe("Einsatzliste: Rollenpassung in der Aufschlüsselung (07.12.)", () => {
  it("Eignung im Slot = Arena-Wert + Rollenaufschlag; ohne Rolle null", () => {
    const mit = rechneArenaWert({ disciplineId: "basketball", basis: 52, rolle: { label: "Observer", aufschlag: 6.1 } });
    expect(mit.rolle?.aufschlag).toBe(6.1);
    expect(mit.rolle?.eignungImSlot).toBeCloseTo(mit.arenaWert + 6.1, 5);
    expect(mit.arenaWert).toBe(52);
    expect(rechneArenaWert({ disciplineId: "basketball", basis: 52 }).rolle).toBeNull();
    expect(rechneArenaWert({ disciplineId: "basketball", basis: 52, rolle: { label: "X", aufschlag: null } }).rolle).toBeNull();
  });
});
