/**
 * KAEUFER_EINSTIEG (22.12., Stempel `kaeuferEinstieg`): weiche Bremse ueber dem Richtpreis, Einstieg nah am Richtpreis, Stars unveraendert, Stempel und Rueckweg.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EINSTIEG, einstiegsGebot, weicheBremse } from "@/lib/ai/kaeufer-einstieg";
import { kaeuferEinstiegAktivFuer, stempleKaeuferEinstieg, stempleKaeuferEinstiegNeuesSpiel } from "@/lib/resolve/kaeufer-einstieg";

const ENV = ["OLY_KAEUFER_EINSTIEG", "NEXT_PUBLIC_OLY_KAEUFER_EINSTIEG"] as const;
const gemerkt: Record<string, string | undefined> = {};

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

const gebot = (extra: Record<string, unknown> = {}) =>
  ({ teamId: "K1", playerId: "p1", besitzerTeamId: "V1", betrag: 24, richtpreis: 10, marktwert: 20, zahlungsbereitschaft: 30, ueberWert: true, ...extra }) as never;

describe("weiche Bremse", () => {
  it("laesst kleine Aufschlaege fast ganz, daempft grosse staerker und deckelt nie fest", () => {
    expect(weicheBremse(10, 10, 0.3)).toBe(10);
    expect(weicheBremse(10.5, 10, 0.3)).toBeGreaterThan(10.45);
    const hoch = weicheBremse(20, 10, 0.3);
    expect(hoch).toBeLessThan(15);
    expect(weicheBremse(40, 10, 0.3)).toBeGreaterThan(hoch);
  });
});

describe("Einstieg", () => {
  it("oeffnet nah am Richtpreis statt klar ueber Marktwert; wer ihn dringend braucht, geht weiter mit", () => {
    const sonst = einstiegsGebot(gebot(), { rang: 5, stufe: 3, wissensgrad: 1 });
    const dringend = einstiegsGebot(gebot(), { rang: 0, stufe: 3, wissensgrad: 1 });
    expect(sonst.ueberWert).toBeUndefined();
    expect(sonst.betrag).toBeLessThan(14); // statt 24
    expect(sonst.betrag).toBeGreaterThanOrEqual(10);
    expect(dringend.zahlungsbereitschaft).toBeGreaterThan(sonst.zahlungsbereitschaft);
  });

  it("Stars bleiben teuer", () => {
    expect(einstiegsGebot(gebot(), { rang: 5, stufe: EINSTIEG.starStufe, wissensgrad: 1 })).toEqual(gebot());
  });
});

describe("kaeuferEinstieg: Stempel", () => {
  function spielstand(saison = 1) {
    const id = `season-${saison}`;
    return { scenarioMeta: { gameMode: "battle" }, season: { id, matchdayIds: [`${id}-matchday-1`] }, seasonState: { seasonId: id, matchdayResults: [] } } as never;
  }

  it("nur neue Spiele, Notbremse alt-sofort", () => {
    const neu = stempleKaeuferEinstiegNeuesSpiel(spielstand());
    expect(kaeuferEinstiegAktivFuer(neu)).toBe(true);
    expect(kaeuferEinstiegAktivFuer(stempleKaeuferEinstieg(spielstand(3)))).toBe(false);
    process.env.OLY_KAEUFER_EINSTIEG = "alt-sofort";
    expect(kaeuferEinstiegAktivFuer(neu)).toBe(false);
  });
});
