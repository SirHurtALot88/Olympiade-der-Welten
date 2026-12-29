import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

import { FunktionsZaehler, FUNKTIONEN, kennzahlen, saisonStart } from "../scripts/saisonlauf-funktionen";

const stand = (seasonState: Record<string, unknown>, transferHistory: unknown[] = []) =>
  ({ season: { id: "season-2" }, seasonState, transferHistory, players: [], rosters: [], teams: [] }) as unknown as GameState;

const zahl = (liste: Array<{ name: string; n: number }>, name: string) => liste.find((z) => z.name === name)?.n;

describe("Zaehlerliste des Saisonlaufs", () => {
  it("fuehrt jede feste Funktion, auch die mit 0, und zaehlt Eintraege nur einmal", () => {
    const zaehler = new FunktionsZaehler();
    const g = stand({ kiNachfassen: [{ id: "a" }] });
    zaehler.sammle(g);
    zaehler.sammle(g);
    const { zaehler: liste } = zaehler.schliesseSaison({});
    expect(zahl(liste, "KI legt nach (nach Absage)")).toBe(1);
    for (const f of FUNKTIONEN) expect(zahl(liste, f.name)).toBeDefined();
    expect(zahl(liste, "Vorvertraege")).toBe(0);
  });

  it("zaehlt nicht, was vor dem Lauf schon da war, und in der naechsten Saison nur Neues", () => {
    const zaehler = new FunktionsZaehler(stand({ kiNachfassen: [{ id: "alt" }] }));
    zaehler.sammle(stand({ kiNachfassen: [{ id: "alt" }, { id: "neu" }] }));
    expect(zahl(zaehler.schliesseSaison({}).zaehler, "KI legt nach (nach Absage)")).toBe(1);
    zaehler.sammle(stand({ kiNachfassen: [{ id: "neu" }] }));
    expect(zahl(zaehler.schliesseSaison({}).zaehler, "KI legt nach (nach Absage)")).toBe(0);
  });
});

describe("Kennzahlen: starke Spieler zwischen unseren Ligen und dem Ausland", () => {
  const spieler = (id: string) => ({ id, attributeSheetStats: {}, rating: 1, className: "Tank" });
  const welt = (unsere: string[], ausland: string[]) =>
    ({
      season: { id: "season-1" }, seasonState: {}, transferHistory: [], teams: [], players: ["a", "b", "c"].map(spieler),
      rosters: unsere.map((playerId) => ({ playerId, teamId: "t" })),
      schattenWelt: { teams: [{ id: "k", spieler: ausland.map((p) => ({ p })) }] },
    }) as unknown as GameState;

  it("zaehlt beide Richtungen und das Netto gegen den Vergleichsstand", () => {
    const start = saisonStart(welt(["a"], ["b", "c"]));
    const k = kennzahlen({
      g: welt(["b", "c"], ["a"]), saison: 1, seasonId: "season-1", start, gehaltZuEinnahmen: {},
      kohorten: { jung_unsere: [], jung_ausland: [], alt_unsere: [], alt_ausland: [] },
      ausland: { spielerMitEinsatz: 0, einsaetze: 0, playerPunkte: 0, bisSpieltag: 0 },
      helfer: { ligaVon: () => null, festeEinnahmen: () => 0, alter: () => null, marktwert: () => 0 },
    });
    expect(k.starke).toEqual({ zuUns: 2, insAusland: 1, netto: 1, beiUns: 2 });
  });
});
