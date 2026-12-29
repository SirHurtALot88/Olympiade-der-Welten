import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

import { FunktionsZaehler, FUNKTIONEN } from "../scripts/saisonlauf-funktionen";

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
