/**
 * TL1: Transferliste. Menschen listen ohne Grenze und mit freiwilligem Wunschpreis, KI-Teams hoechstens 3. Die Regel gilt nur bei
 * Oberschalter `OLY_VERHANDLUNG=neu` UND eigenem Stempel; die KI traegt im Spieltagsabschluss ein; Schnaeppchen = Richtpreis ÷ Marktwert.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import {
  TRANSFERLISTE_MAX,
  alleTransferlisten,
  gueltigerWunschpreis,
  istGelistet,
  kiListenKandidaten,
  listenEintragFuer,
  kiTransferlisteAbschluss,
  nimmVonTransferliste,
  setzeAufTransferliste,
  setzeWunschpreis,
  steuertKiTeam,
  transferlisteAktiv,
  transferlisteFuer,
} from "@/lib/market/transferliste";
import { ausgeschriebenerPreis, eigeneTransferliste, gelisteteMarktSpieler } from "@/lib/market/transferliste-markt";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_TRANSFERLISTE", "NEXT_PUBLIC_OLY_TRANSFERLISTE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(): GameState {
  return stempleTransferlisteRegel(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState())));
}

function teamsMitKader(gs: GameState, anzahl = 2) {
  const nachTeam = new Map<string, number>();
  for (const r of gs.rosters) nachTeam.set(r.teamId, (nachTeam.get(r.teamId) ?? 0) + 1);
  return [...nachTeam.entries()].filter(([, n]) => n >= 4).slice(0, anzahl).map(([id]) => id);
}

/** Ein Team mit Kader, das ein Mensch selbst steuert (der Teststand hat keines mit Kader). */
function mitMenschTeam(gs: GameState): { gs: GameState; teamId: string } {
  const [teamId] = teamsMitKader(gs, 1);
  const bisher = gs.seasonState.teamControlSettings ?? {};
  return { teamId, gs: { ...gs, seasonState: { ...gs.seasonState, teamControlSettings: { ...bisher, [teamId]: { ...bisher[teamId], teamId, controlMode: "manual" } } } } as GameState };
}

describe("Transferliste: Regel, Liste, Mehrspieler", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Rueckweg (Oberschalter alt): nichts geht, nichts ist sichtbar", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = spielstand();
    const [teamId] = teamsMitKader(gs, 1);
    const kader = gs.rosters.find((r) => r.teamId === teamId)!;
    expect(transferlisteAktiv(gs)).toBe(false);
    expect(setzeAufTransferliste(gs, { teamId, activePlayerId: kader.id, quelle: "mensch" })).toEqual({ ok: false, grund: "regel_aus" });
    expect(gelisteteMarktSpieler(gs, "irgendwer")).toEqual([]);
    expect(kiTransferlisteAbschluss(gs)).toBe(gs);
  });

  it("Oberschalter neu: Menschen listen ohne Grenze, doppelt abgelehnt, herunternehmen", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let { gs, teamId } = mitMenschTeam(spielstand());
    const eigene = gs.rosters.filter((r) => r.teamId === teamId);
    expect(transferlisteAktiv(gs)).toBe(true);
    expect(eigene.length).toBeGreaterThan(TRANSFERLISTE_MAX);
    for (const r of eigene) {
      const ergebnis = setzeAufTransferliste(gs, { teamId, activePlayerId: r.id, quelle: "mensch" });
      expect(ergebnis.ok).toBe(true);
      if (ergebnis.ok) gs = ergebnis.gameState;
    }
    expect(transferlisteFuer(gs, teamId)).toHaveLength(eigene.length);
    expect(eigeneTransferliste(gs, teamId).max).toBeNull();
    expect(setzeAufTransferliste(gs, { teamId, activePlayerId: eigene[0].id, quelle: "mensch" })).toEqual({ ok: false, grund: "schon_gelistet" });
    gs = nimmVonTransferliste(gs, teamId, eigene[0].id);
    expect(istGelistet(gs, teamId, eigene[0].id)).toBe(false);
    expect(nimmVonTransferliste(gs, teamId, eigene[0].id)).toBe(gs);
  });

  it("KI-Teams bleiben bei höchstens 3", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let gs = spielstand();
    const teamId = teamsMitKader(gs, 32).find((id) => steuertKiTeam(gs, id))!;
    const eigene = gs.rosters.filter((r) => r.teamId === teamId);
    for (const r of eigene.slice(0, TRANSFERLISTE_MAX)) {
      const ergebnis = setzeAufTransferliste(gs, { teamId, activePlayerId: r.id, quelle: "ki" });
      if (ergebnis.ok) gs = ergebnis.gameState;
    }
    expect(setzeAufTransferliste(gs, { teamId, activePlayerId: eigene[TRANSFERLISTE_MAX].id, quelle: "ki" })).toEqual({ ok: false, grund: "liste_voll" });
  });

  it("Wunschpreis: gerundet gespeichert, änderbar, „Preis offen“ möglich; er ist der ausgeschriebene Preis", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let { gs, teamId } = mitMenschTeam(spielstand());
    const r = gs.rosters.find((x) => x.teamId === teamId)!;
    const e = setzeAufTransferliste(gs, { teamId, activePlayerId: r.id, quelle: "mensch", wunschpreis: 12.34 });
    if (!e.ok) throw new Error(e.grund);
    gs = e.gameState;
    expect(listenEintragFuer(gs, teamId, r.playerId)?.wunschpreis).toBe(12.3);
    expect(ausgeschriebenerPreis(gs, teamId, r.playerId)).toBe(12.3);
    expect(eigeneTransferliste(gs, teamId).eintraege[0]?.wunschpreis).toBe(12.3);
    const offen = setzeWunschpreis(gs, teamId, r.id, 0);
    expect(listenEintragFuer(offen, teamId, r.playerId)?.wunschpreis).toBeNull();
    expect(ausgeschriebenerPreis(offen, teamId, r.playerId)).toBeGreaterThan(0);
    expect(setzeWunschpreis(gs, teamId, "gibt-es-nicht", 5)).toBe(gs);
    expect(gueltigerWunschpreis("12")).toBeNull();
  });

  it("je Team getrennt: fremde Spieler und fremde Listen sind unberührt", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let gs = spielstand();
    const [a, b] = teamsMitKader(gs, 2);
    const ra = gs.rosters.find((r) => r.teamId === a)!;
    const rb = gs.rosters.find((r) => r.teamId === b)!;
    expect(setzeAufTransferliste(gs, { teamId: a, activePlayerId: rb.id, quelle: "mensch" })).toEqual({ ok: false, grund: "spieler_nicht_im_team" });
    const e = setzeAufTransferliste(gs, { teamId: a, activePlayerId: ra.id, quelle: "mensch" });
    if (e.ok) gs = e.gameState;
    expect(transferlisteFuer(gs, a)).toHaveLength(1);
    expect(transferlisteFuer(gs, b)).toHaveLength(0);
    // Die eigene Liste steht nicht im Markt; aus der Sicht von b steht der Spieler von a dort.
    expect(gelisteteMarktSpieler(gs, a)).toHaveLength(0);
    const imMarkt = gelisteteMarktSpieler(gs, b);
    expect(imMarkt).toHaveLength(1);
    expect(imMarkt[0].info.teamId).toBe(a);
    expect(eigeneTransferliste(gs, a).eintraege.map((x) => x.activePlayerId)).toEqual([ra.id]);
  });

  it("ein verkaufter Spieler zählt nicht mehr (Eintrag wird still ungültig)", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let gs = spielstand();
    const [teamId] = teamsMitKader(gs, 1);
    const r = gs.rosters.find((x) => x.teamId === teamId)!;
    const e = setzeAufTransferliste(gs, { teamId, activePlayerId: r.id, quelle: "mensch" });
    if (e.ok) gs = e.gameState;
    gs = { ...gs, rosters: gs.rosters.filter((x) => x.id !== r.id) };
    expect(alleTransferlisten(gs)).toHaveLength(0);
  });

  it("Schnäppchen = Richtpreis ÷ Marktwert, mit Hover samt Team und Faktoren", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    let gs = spielstand();
    const [a, b] = teamsMitKader(gs, 2);
    const ra = gs.rosters.find((r) => r.teamId === a)!;
    const e = setzeAufTransferliste(gs, { teamId: a, activePlayerId: ra.id, quelle: "mensch" });
    if (e.ok) gs = e.gameState;
    const [zeile] = gelisteteMarktSpieler(gs, b);
    expect(zeile.info.marktwert).toBeGreaterThan(0);
    if (zeile.info.schnaeppchen != null) expect(zeile.info.schnaeppchen).toBeCloseTo(zeile.info.richtpreis / zeile.info.marktwert, 2);
    expect(zeile.info.hover).toContain("Transferliste");
    expect(zeile.info.hover).toContain("Verkaufswert heute");
  });
});

describe("Transferliste: KI trägt Überzählige ein (Spieltagsabschluss)", () => {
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

  it("nur KI-Teams, höchstens 3 je Team, nie unter den Mindestkader, nie aus dem Kern", () => {
    const gs = spielstand();
    const nachher = kiTransferlisteAbschluss(gs);
    for (const team of gs.teams) {
      const liste = transferlisteFuer(nachher, team.teamId);
      expect(liste.length).toBeLessThanOrEqual(TRANSFERLISTE_MAX);
      if (!steuertKiTeam(gs, team.teamId)) {
        expect(liste).toHaveLength(0);
        continue;
      }
      const kandidaten = kiListenKandidaten(gs, team.teamId);
      expect(liste.map((e) => e.activePlayerId).sort()).toEqual(kandidaten.map((k) => k.activePlayerId).sort());
      for (const e of liste) expect(e.quelle).toBe("ki");
    }
  });

  it("ist deterministisch und idempotent; Einträge von Menschen bleiben stehen", () => {
    const gs = spielstand();
    const einmal = kiTransferlisteAbschluss(gs);
    expect(kiTransferlisteAbschluss(einmal)).toBe(einmal);
    expect(alleTransferlisten(kiTransferlisteAbschluss(gs))).toEqual(alleTransferlisten(einmal));
    const menschTeam = gs.teams.find((t) => !steuertKiTeam(gs, t.teamId));
    if (menschTeam) {
      const r = gs.rosters.find((x) => x.teamId === menschTeam.teamId)!;
      const e = setzeAufTransferliste(einmal, { teamId: menschTeam.teamId, activePlayerId: r.id, quelle: "mensch" });
      if (e.ok) expect(transferlisteFuer(kiTransferlisteAbschluss(e.gameState), menschTeam.teamId).map((x) => x.id)).toContain(`transferliste-${menschTeam.teamId}-${r.id}`);
    }
  });
});
