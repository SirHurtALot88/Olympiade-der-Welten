import { describe, expect, it } from "vitest";
import { festeReihenfolge, type FesterStand } from "./MarktListe";
import type { MarktZeile } from "@/lib/report/marktZeilen";

const z = (id: string, vk = 1) => ({ articleId: id, vk }) as unknown as MarktZeile;

describe("Marktwert bewegt: Zeilen verschieben sich nicht", () => {
  it("Karte fällt aus den Daten: bleibt an ihrem Platz, neue Werte werden übernommen, neue Karten ans Ende", () => {
    let st: FesterStand | null = null;
    let r = festeReihenfolge(st, [z("a"), z("b"), z("c")], "k1");
    st = r.stand;
    // b gecheckt und nach dem Neuladen nicht mehr in den Daten, c hat einen neuen VK, d ist neu und wäre vorne einsortiert.
    r = festeReihenfolge(st, [z("d"), z("a"), z("c", 5)], "k1");
    expect(r.zeilen.map((x) => x.articleId)).toEqual(["a", "b", "c", "d"]);
    expect(r.zeilen[2].vk).toBe(5);
    // Filter oder Sortierung gewechselt: frisch sortiert, b ist weg.
    r = festeReihenfolge(r.stand, [z("d"), z("a"), z("c")], "k2");
    expect(r.zeilen.map((x) => x.articleId)).toEqual(["d", "a", "c"]);
  });
});
