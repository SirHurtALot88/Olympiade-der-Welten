import { describe, expect, it } from "vitest";
import { ORDNER } from "../market/kartenart";
import { bauePickliste, imZeitraum, parseTag } from "./pickliste";
import type { OrderView } from "./view";

const item = (articleId: string, title: string, qty: number, ordner: string, rarity = "Ultra Rare", pack = false) => ({ articleId, title, qty, ordner, rarity, pack, hasImage: false, imageVersion: "" });
const order = (id: string, placedAt: string, items: ReturnType<typeof item>[]) => ({ id, ref: `R-${id}`, placedAt, items }) as unknown as OrderView;

describe("Pickliste über mehrere Bestellungen", () => {
  const a = order("a", "2026-12-25T10:00:00Z", [item("x", "Karte X", 1, ORDNER.monster), item("z", "Falle Z", 1, ORDNER.zf)]);
  const b = order("b", "2026-12-26T09:00:00Z", [item("x", "Karte X", 2, ORDNER.monster), item("s", "Secret S", 1, ORDNER.secretMonster, "Secret Rare")]);

  it("zählt gleiche Karten zusammen und merkt sich die Bestellungen", () => {
    const l = bauePickliste([b, a]);
    const x = l.find((z) => z.articleId === "x")!;
    expect(x.qty).toBe(3);
    expect(x.von.map((v) => [v.ref, v.qty])).toEqual([["R-a", 1], ["R-b", 2]]);
  });

  it("nutzt die Ordner-Reihenfolge der Bestellseite", () => {
    expect(bauePickliste([a, b]).map((z) => z.articleId)).toEqual(["s", "x", "z"]);
  });

  it("3er-Packs bleiben getrennt und zuletzt", () => {
    const p = order("p", "2026-12-26T09:00:00Z", [item("x", "Karte X", 1, ORDNER.monster, "Ultra Rare", true)]);
    const l = bauePickliste([a, p]);
    expect(l.at(-1)!.pack).toBe(true);
    expect(l.filter((z) => z.articleId === "x")).toHaveLength(2);
  });

  it("filtert den Zeitraum nach Berliner Tagen, beide Enden inklusive", () => {
    expect(imZeitraum([a, b], "2026-12-26", "2026-12-26").map((o) => o.id)).toEqual(["b"]);
    expect(imZeitraum([a, b], "2026-12-25", "2026-12-26")).toHaveLength(2);
  });

  it("parseTag lehnt Unsinn ab", () => {
    expect(parseTag("2026-12-26")).toBe("2026-12-26");
    expect(parseTag("morgen")).toBeNull();
    expect(parseTag(undefined)).toBeNull();
  });
});
