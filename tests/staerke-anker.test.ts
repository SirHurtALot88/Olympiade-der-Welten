import { describe, expect, it } from "vitest";

import { messeStaerkeAnker, stempleStaerkeAnker, staerkeAnkerFuer, mittelDerZwoelfAttribute } from "@/lib/resolve/staerke-anker";

const ATTR = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"];
const spieler = (id: string, wert: number) => ({ id, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])) });
const welt = (werte: number[]) =>
  ({
    players: werte.map((w, i) => spieler(`p${i}`, w)),
    season: { id: "s1" },
    seasonState: {},
  }) as never;

describe("Stärke-Anker", () => {
  it("misst Median und Besten über die Mittel der zwölf Attribute (ohne Größe)", () => {
    const p = { id: "x", attributeSheetStats: { ...Object.fromEntries(ATTR.map((a) => [a, 40])), height: 190, heightIsEstimate: true } };
    expect(mittelDerZwoelfAttribute(p as never)).toBe(40);
    const a = messeStaerkeAnker(welt([30, 40, 50, 60, 90]));
    expect(a).toMatchObject({ median: 50, best: 90, anzahl: 5, gemessenIn: "s1" });
    expect(messeStaerkeAnker(welt([30, 40, 50, 60]))!.median).toBe(45);
  });

  it("ohne Spreizung oder ohne Spieler gibt es keinen Anker", () => {
    expect(messeStaerkeAnker(welt([50, 50, 50]))).toBeNull();
    expect(messeStaerkeAnker(welt([50]))).toBeNull();
  });

  it("stempelt einmal und rührt einen vorhandenen Anker nicht an", () => {
    const gs = welt([30, 40, 50, 60, 90]);
    const gestempelt = stempleStaerkeAnker(gs) as { seasonState: { staerkeAnker: { median: number } } };
    expect(gestempelt.seasonState.staerkeAnker.median).toBe(50);
    // später entwickeln sich die Spieler weiter; der gespeicherte Anker bleibt
    const spaeter = { ...gestempelt, players: welt([60, 70, 80, 90, 99]).players };
    expect(stempleStaerkeAnker(spaeter as never)).toBe(spaeter);
    expect(staerkeAnkerFuer(spaeter as never)!.median).toBe(50);
  });

  it("ohne gespeicherten Anker misst die Anzeige im Speicher, ohne zu schreiben", () => {
    const gs = welt([30, 40, 50, 60, 90]) as { seasonState: Record<string, unknown> };
    expect(staerkeAnkerFuer(gs as never)!.best).toBe(90);
    expect(gs.seasonState.staerkeAnker).toBeUndefined();
  });
});
