import { describe, expect, it } from "vitest";
import { ORDNER } from "../market/kartenart";
import { sortiereNachOrdner } from "./ordnerSort";

describe("sortiereNachOrdner", () => {
  it("ordnet Positionen nach Chris' Ordnern und Seltenheit", () => {
    const items = [
      { title: "Falle", ordner: ORDNER.zf, rarity: "Ultra Rare" },
      { title: "Common", ordner: ORDNER.monster, rarity: "Common" },
      { title: "Ultra", ordner: ORDNER.monster, rarity: "Ultra Rare" },
      { title: "Unbekannt", ordner: null, rarity: null },
      { title: "Secret", ordner: ORDNER.secretMonster, rarity: "Secret Rare" },
      { title: "Collector", ordner: ORDNER.hoch, rarity: "Collector's Rare" },
      { title: "Starlight", ordner: ORDNER.hoch, rarity: "Starlight Rare" },
      { title: "Ultimate", ordner: ORDNER.hoch, rarity: "Ultimate Rare" },
      { title: "Platinum", ordner: ORDNER.hoch, rarity: "Platinum Secret Rare" },
      { title: "Pack", ordner: ORDNER.monster, rarity: "Ultra Rare", pack: true },
      { title: "Synchro", ordner: ORDNER.farbig, rarity: "Super Rare" },
    ];
    expect(sortiereNachOrdner(items).map((i) => i.title)).toEqual(["Starlight", "Platinum", "Ultimate", "Collector", "Secret", "Synchro", "Ultra", "Common", "Falle", "Unbekannt", "Pack"]);
  });

  it("Ordner 3: Gold MGED/MAGO, dann Synchro, Xyz, Fusion, Link, Pendel", () => {
    const f = ORDNER.farbig;
    const items = [
      { title: "Pendel", ordner: f, rarity: "Ultra Rare", kartenart: "Pendel" },
      { title: "Link", ordner: f, rarity: "Ultra Rare", kartenart: "Link" },
      { title: "Fusion", ordner: f, rarity: "Ultra Rare", kartenart: "Fusion" },
      { title: "Xyz", ordner: f, rarity: "Ultra Rare", kartenart: "Xyz" },
      { title: "Synchro", ordner: f, rarity: "Ultra Rare", kartenart: "Synchro" },
      { title: "Yu-Gi-Oh! MGED-DE001 Drache Gold Rare NM", ordner: f, rarity: "Gold Rare", kartenart: "Effekt" },
    ];
    expect(sortiereNachOrdner(items).map((i) => i.title.slice(0, 5))).toEqual(["Yu-Gi", "Synch", "Xyz", "Fusio", "Link", "Pende"]);
  });
});
