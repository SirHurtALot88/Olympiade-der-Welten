import { describe, expect, it } from "vitest";
import { baueSicherung } from "./sicherung";

describe("baueSicherung", () => {
  it("uebernimmt Dokumente und markiert defekte Zeilen", () => {
    const t = new Date("2026-12-18T10:00:00Z");
    const s = baueSicherung(
      [
        { path: "spiele/a", data: '{"name":"A"}', updatedAt: t },
        { path: "spiele/b", data: "{kaputt", updatedAt: t },
      ],
      t
    );
    expect(s.format).toBe("game-ranking-sicherung-1");
    expect(s.anzahl).toBe(2);
    expect(s.docs[0].data).toEqual({ name: "A" });
    expect(s.docs[1].fehler).toBeTruthy();
    expect(s.erstelltAm).toBe("2026-12-18T10:00:00.000Z");
  });
});
