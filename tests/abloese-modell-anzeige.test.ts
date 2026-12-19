/**
 * P1a: Der Richtpreis der Ablöse ist reine Anzeige. Er erscheint nur bei eingeschaltetem Oberschalter UND eigenem Stempel,
 * ist für ein Standard-Spiel unsichtbar und ändert weder Marktwert noch Verkaufswert.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { abgabedruckImKader, abloeseAnzeige, abloeseAnzeigeAktiv, abloeseFuer } from "@/lib/market/abloese-modell";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import { stempleAbloeseModell } from "@/lib/resolve/abloese-modell";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_ABLOESE_MODELL", "NEXT_PUBLIC_OLY_ABLOESE_MODELL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return stempleAbloeseModell(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState())));
}

describe("Richtpreis Ablöse: Anzeige-Schalter und Rechnung am Spielstand", () => {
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

  it("Rueckweg (Oberschalter alt): nichts sichtbar", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = spielstand();
    const eintrag = gs.rosters[0];
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    expect(abloeseAnzeigeAktiv(gs)).toBe(false);
    expect(abloeseFuer(gs, spieler, eintrag)).toBeNull();
    expect(abloeseAnzeige(abloeseFuer(gs, spieler, eintrag))).toBeNull();
  });

  it("Oberschalter neu, eigener Stempel neu: Richtpreis da, Notbremse und Rückweg schalten ihn aus", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = spielstand();
    const eintrag = gs.rosters[0];
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    expect(abloeseAnzeigeAktiv(gs)).toBe(true);
    const e = abloeseFuer(gs, spieler, eintrag);
    expect(e).not.toBeNull();
    expect(e!.marktwert).toBeGreaterThan(0);
    expect(e!.richtpreis).toBeGreaterThanOrEqual(0);
    expect(e!.faktoren.nachfrage).toBe(1);
    expect(e!.faktoren.wechselwunsch).toBe(1);
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(abloeseFuer(gs, spieler, eintrag)).toBeNull();
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_ABLOESE_MODELL = "alt";
    expect(abloeseFuer(stempleAbloeseModell(structuredClone(createSingleplayerGameState())), spieler, eintrag)).toBeNull();
  });

  it("nur Anzeige: der Verkaufswert bleibt, mit und ohne Richtpreis, derselbe", () => {
    const gs = spielstand();
    const eintrag = gs.rosters[0];
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    const vorher = buildExpectedSellValueForRosterEntry(gs, spieler, eintrag)?.grossSalePrice;
    process.env.OLY_VERHANDLUNG = "neu";
    abloeseFuer(gs, spieler, eintrag);
    expect(buildExpectedSellValueForRosterEntry(gs, spieler, eintrag)?.grossSalePrice).toBe(vorher);
  });

  it("mit ohneStempel rechnet die Funktion für Werkzeuge auch bei ausgeschalteter Anzeige", () => {
    const gs = spielstand();
    const eintrag = gs.rosters[0];
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    expect(abloeseFuer(gs, spieler, eintrag, { ohneStempel: true })).not.toBeNull();
  });

  it("P1b: Abgabedruck nur fuer Ueberzaehlige des eigenen Kaders, die besten 6 nie", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = spielstand();
    const teamId = gs.rosters[0].teamId;
    const kader = gs.rosters.filter((e) => e.teamId === teamId);
    const nachStaerke = [...kader].sort((a, b) => {
      const pa = gs.players.find((p) => p.id === a.playerId)!;
      const pb = gs.players.find((p) => p.id === b.playerId)!;
      return pb.rating - pa.rating || pb.marketValue - pa.marketValue || a.playerId.localeCompare(b.playerId);
    });
    const druck = nachStaerke.map((e) => abgabedruckImKader(gs, gs.players.find((p) => p.id === e.playerId)!, e));
    for (let i = 0; i < Math.min(6, druck.length); i += 1) expect(druck[i]).toBe(0);
    for (let i = 1; i < druck.length; i += 1) expect(druck[i]).toBeGreaterThanOrEqual(druck[i - 1]);
    // ein Kader ueber dem Wunschkader bekommt Druck am unteren Ende
    const gross = structuredClone(gs);
    const ident = gross.teamIdentities.find((i) => i.teamId === teamId);
    if (ident) ident.playerOpt = 7;
    const letzter = nachStaerke[nachStaerke.length - 1]!;
    if (kader.length > 7) expect(abgabedruckImKader(gross, gross.players.find((p) => p.id === letzter.playerId)!, letzter)).toBeGreaterThan(0);
  });

  it("P1b: der Richtpreis zeigt Bracket und Abgabedruck im Hover", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = spielstand();
    const eintrag = gs.rosters[0];
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    const a = abloeseAnzeige(abloeseFuer(gs, spieler, eintrag));
    expect(a?.hover).toContain("Abgabedruck");
    expect(a?.faktoren.abgabedruck).toBeLessThanOrEqual(1);
  });
});
