import { describe, expect, it } from "vitest";
import { abgleich, besitzAusAntwort } from "./bibliothek";

describe("Bibliotheken abgleichen", () => {
  it("liest GetOwnedGames, leer heißt privat", () => {
    expect(besitzAusAntwort("1", { response: { game_count: 2, games: [{ appid: 10 }, { appid: 20 }] } })).toEqual({ id: "1", status: "ok", appids: [10, 20] });
    expect(besitzAusAntwort("1", { response: {} }).status).toBe("privat-oder-leer");
    expect(besitzAusAntwort("1", null).status).toBe("privat-oder-leer");
  });
  it("trennt beide, nur A, nur B", () => {
    expect(abgleich([1, 2, 3], [3, 4])).toEqual({ beide: [3], nurA: [1, 2], nurB: [4] });
  });
});
