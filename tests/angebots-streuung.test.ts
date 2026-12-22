/**
 * ANGEBOTS_STREUUNG (22.12., Stempel `angebotsStreuung`): Menge je Spieltag, Auswahl der Klubs, Versuchsliste, Stempel und Rueckweg.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STREUUNG, streuMenge } from "@/lib/ai/angebots-streuung";
import { merkeAngebotVersuche } from "@/lib/market/angebot-versuche";
import { angebotsStreuungAktivFuer, stempleAngebotsStreuung, stempleAngebotsStreuungNeuesSpiel } from "@/lib/resolve/angebots-streuung";

const ENV = ["OLY_ANGEBOTS_STREUUNG", "NEXT_PUBLIC_OLY_ANGEBOTS_STREUUNG"] as const;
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

function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return { scenarioMeta: { gameMode: "battle" }, season: { id, matchdayIds: [`${id}-matchday-1`] }, seasonState: { seasonId: id, matchdayResults: [], ...rest } } as never;
}

describe("Menge je Spieltag", () => {
  it("vor den Fenstern schauen sich mehr Klubs um", () => {
    expect(streuMenge(3, 10, 20)).toBe(STREUUNG.klubsJeSpieltag);
    for (const nr of [8, 9, 10, 18, 19, 20]) expect(streuMenge(nr, 10, 20)).toBe(STREUUNG.klubsVorFenster);
    expect(streuMenge(11, 10, 20)).toBe(STREUUNG.klubsJeSpieltag);
  });
});

describe("angebotsStreuung: Stempel und Versuchsliste", () => {
  const angebot = (status: string, extra: Record<string, unknown> = {}) => ({ id: "a1", seasonId: "season-1", gestelltAm: "season-1-matchday-1", status, ...extra }) as never;

  it("nur neue Spiele, Notbremse alt-sofort", () => {
    const neu = stempleAngebotsStreuungNeuesSpiel(spielstand());
    expect(angebotsStreuungAktivFuer(neu)).toBe(true);
    expect(angebotsStreuungAktivFuer(stempleAngebotsStreuung(spielstand(3)))).toBe(false);
    process.env.OLY_ANGEBOTS_STREUUNG = "alt-sofort";
    expect(angebotsStreuungAktivFuer(neu)).toBe(false);
  });

  it("haelt Spieltag und den letzten Ausgang jedes Versuchs fest, ohne Regel nichts", () => {
    const ohne = spielstand();
    expect(merkeAngebotVersuche(ohne, [angebot("offen")])).toBe(ohne);
    const eins = merkeAngebotVersuche(stempleAngebotsStreuungNeuesSpiel(spielstand()), [angebot("offen")]);
    const zwei = merkeAngebotVersuche(eins, [angebot("abgelehnt", { grund: "zu_niedrig" })]);
    expect((zwei as { seasonState: { angebotVersuche: { liste: unknown[] } } }).seasonState.angebotVersuche.liste).toEqual([
      { id: "a1", spieltag: "season-1-matchday-1", ausgang: "abgelehnt", grund: "zu_niedrig" },
    ]);
    expect(merkeAngebotVersuche(zwei, [angebot("abgelehnt", { grund: "zu_niedrig" })])).toBe(zwei);
  });
});
