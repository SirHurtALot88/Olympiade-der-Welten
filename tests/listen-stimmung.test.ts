/**
 * Stimmung durch die Transferliste (22.12.): Reaktion je Rolle, Nachwirken, kein Stimmung-Sammeln, Unruhe, Rueckweg.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { bucheListenStimmung, listenReaktion, listenVorschau } from "@/lib/market/listen-reaktion";
import { nimmVonTransferliste, setzeAufTransferliste } from "@/lib/market/transferliste";
import { listenStimmungZeilen, unruheFuer } from "@/lib/morale/listen-stimmung";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { stempleListenStimmung } from "@/lib/resolve/listen-stimmung";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERHANDLUNG", "OLY_TRANSFERLISTE", "OLY_LISTEN_STIMMUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(): GameState {
  return stempleListenStimmung(stempleTransferlisteRegel(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState()))));
}

/** Das Team mit dem groessten Kader. */
function grossesTeam(gs: GameState): string {
  const n = new Map<string, number>();
  for (const r of gs.rosters) n.set(r.teamId, (n.get(r.teamId) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

const kader = (gs: GameState, teamId: string) => gs.rosters.filter((r) => r.teamId === teamId);

function liste(gs: GameState, teamId: string, playerId: string): GameState {
  const platz = kader(gs, teamId).find((r) => r.playerId === playerId)!;
  const ergebnis = setzeAufTransferliste(gs, { teamId, activePlayerId: platz.id, quelle: "mensch" });
  if (!ergebnis.ok) throw new Error(ergebnis.grund);
  return bucheListenStimmung(gs, ergebnis.gameState);
}

function runter(gs: GameState, teamId: string, playerId: string): GameState {
  const platz = kader(gs, teamId).find((r) => r.playerId === playerId)!;
  return bucheListenStimmung(gs, nimmVonTransferliste(gs, teamId, platz.id));
}

/** So viele Spieltage als gewertet eintragen. */
function gebucht(gs: GameState, anzahl: number): GameState {
  const ergebnisse = gs.season.matchdayIds.slice(0, anzahl).map((matchdayId) => ({ id: `r-${matchdayId}`, seasonId: gs.season.id, matchdayId, status: "preview_applied" }));
  return { ...gs, seasonState: { ...gs.seasonState, matchdayResults: ergebnisse as unknown as GameState["seasonState"]["matchdayResults"] } };
}

function einer(gs: GameState, teamId: string, art: "gekraenkt" | "erfreut") {
  const treffer = kader(gs, teamId).find((r) => listenReaktion(gs, teamId, r.playerId)?.art === art);
  if (!treffer) throw new Error(`kein Spieler mit Reaktion ${art}`);
  return treffer.playerId;
}

const zeile = (gs: GameState, teamId: string, playerId: string) => listenStimmungZeilen(gs, playerId, teamId).find((z) => z.reasonId === "transferliste_reaktion")?.valueDelta ?? 0;

describe("Transferliste: wie der Spieler es aufnimmt", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
    process.env.OLY_VERHANDLUNG = "neu";
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Stammkräfte sind gekränkt, die Ergänzung freut sich; die Vorschau ist das Gebuchte", () => {
    const gs = spielstand();
    const teamId = grossesTeam(gs);
    for (const art of ["gekraenkt", "erfreut"] as const) {
      const playerId = einer(gs, teamId, art);
      const vorschau = listenVorschau(gs, teamId, playerId)!;
      const danach = liste(gs, teamId, playerId);
      expect(vorschau.art).toBe(art);
      expect(zeile(danach, teamId, playerId)).toBe(vorschau.punkte);
      expect(Math.sign(vorschau.punkte)).toBe(art === "gekraenkt" ? -1 : 1);
      const moral = assessPlayerMorale({ gameState: danach, playerId, teamId })!;
      expect(moral.reasons.some((g) => g.reasonId === "transferliste_reaktion")).toBe(true);
    }
  });

  it("Wer will weg (Moral unter 40), freut sich auch als Stammkraft", () => {
    let gs = spielstand();
    const teamId = grossesTeam(gs);
    const playerId = einer(gs, teamId, "gekraenkt");
    gs = { ...gs, playerMoraleState: [{ playerId, teamId, morale: 20 }] as unknown as GameState["playerMoraleState"] };
    expect(listenReaktion(gs, teamId, playerId)).toMatchObject({ art: "erfreut", warum: "will ohnehin weg" });
  });

  it("Kränkung sitzt nach dem Herunternehmen noch und klingt ab", () => {
    let gs = spielstand();
    const teamId = grossesTeam(gs);
    const playerId = einer(gs, teamId, "gekraenkt");
    gs = liste(gs, teamId, playerId);
    const voll = zeile(gs, teamId, playerId);
    gs = runter(gs, teamId, playerId);
    expect(zeile(gs, teamId, playerId)).toBe(voll);
    const spaeter = zeile(gebucht(gs, 3), teamId, playerId);
    expect(spaeter).toBeLessThan(0);
    expect(spaeter).toBeGreaterThan(voll);
    expect(zeile(gebucht(gs, 5), teamId, playerId)).toBe(0);
  });

  it("Freude lässt sich nicht sammeln: sie verblasst, ist beim Herunternehmen weg und wird nicht aufgefrischt", () => {
    let gs = spielstand();
    const teamId = grossesTeam(gs);
    const playerId = einer(gs, teamId, "erfreut");
    gs = liste(gs, teamId, playerId);
    const voll = zeile(gs, teamId, playerId);
    const spaeter = gebucht(gs, 3);
    expect(zeile(spaeter, teamId, playerId)).toBeGreaterThan(0);
    expect(zeile(spaeter, teamId, playerId)).toBeLessThan(voll);
    const herunter = runter(spaeter, teamId, playerId);
    expect(zeile(herunter, teamId, playerId)).toBe(0);
    const erneut = liste(herunter, teamId, playerId);
    expect(zeile(erneut, teamId, playerId)).toBe(zeile(spaeter, teamId, playerId));
  });

  it("Viele Gelistete verunsichern die übrigen, weich und ohne Grenze", () => {
    expect(unruheFuer(3, 12)).toBe(0);
    expect(unruheFuer(6, 12)).toBe(2);
    expect(unruheFuer(12, 12)).toBe(6);
    let gs = spielstand();
    const teamId = grossesTeam(gs);
    const alle = kader(gs, teamId).map((r) => r.playerId);
    const [ruhig, ...rest] = alle;
    for (const playerId of rest) gs = liste(gs, teamId, playerId);
    const unruhe = listenStimmungZeilen(gs, ruhig!, teamId).find((z) => z.reasonId === "transferliste_unruhe")!;
    expect(unruhe.valueDelta).toBe(-unruheFuer(rest.length, alle.length));
    expect(listenStimmungZeilen(gs, rest[0]!, teamId).some((z) => z.reasonId === "transferliste_unruhe")).toBe(false);
  });

  it("Rückweg OLY_LISTEN_STIMMUNG=alt: keine Reaktion, nichts gemerkt", () => {
    process.env.OLY_LISTEN_STIMMUNG = "alt";
    let gs = spielstand();
    const teamId = grossesTeam(gs);
    const playerId = kader(gs, teamId)[0]!.playerId;
    expect(listenVorschau(gs, teamId, playerId)).toBeNull();
    gs = liste(gs, teamId, playerId);
    expect(gs.seasonState.listenStimmungen).toBeUndefined();
    expect(listenStimmungZeilen(gs, playerId, teamId)).toEqual([]);
  });
});
