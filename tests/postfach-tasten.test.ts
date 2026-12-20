/**
 * POSTFACH MIT TASTEN (Chris, 20.12.): geprüft wird die Entscheidung zu einer Taste, nicht der Quelltext.
 * Die Leertaste gehört dem Spieltag-Takt und wird nie belegt; in Feldern und unter Dialogen bleibt alles still.
 */
import { describe, expect, it } from "vitest";

import { entscheidePostfachTaste } from "@/lib/foundation/postfach-tasten";

const ids = ["a", "b", "c"];

describe("Postfach-Tasten", () => {
  it("↓/J gehen zur nächsten, ↑/K zur vorigen Meldung, am Rand bleibt die Auswahl stehen", () => {
    expect(entscheidePostfachTaste({ key: "ArrowDown" }, ids, "a")).toEqual({ art: "auswahl", id: "b" });
    expect(entscheidePostfachTaste({ key: "j" }, ids, "b")).toEqual({ art: "auswahl", id: "c" });
    expect(entscheidePostfachTaste({ key: "ArrowUp" }, ids, "c")).toEqual({ art: "auswahl", id: "b" });
    expect(entscheidePostfachTaste({ key: "K", shiftKey: true }, ids, "b")).toBeNull();
    expect(entscheidePostfachTaste({ key: "k" }, ids, "b")).toEqual({ art: "auswahl", id: "a" });
    expect(entscheidePostfachTaste({ key: "ArrowUp" }, ids, "a")).toEqual({ art: "auswahl", id: "a" });
    expect(entscheidePostfachTaste({ key: "ArrowDown" }, ids, "c")).toEqual({ art: "auswahl", id: "c" });
  });

  it("ohne Auswahl: ↓ die erste, ↑ die letzte; ohne Meldungen nichts", () => {
    expect(entscheidePostfachTaste({ key: "ArrowDown" }, ids, null)).toEqual({ art: "auswahl", id: "a" });
    expect(entscheidePostfachTaste({ key: "ArrowUp" }, ids, null)).toEqual({ art: "auswahl", id: "c" });
    expect(entscheidePostfachTaste({ key: "ArrowDown" }, [], null)).toBeNull();
  });

  it("Enter öffnet das Ziel der gewählten Meldung, nie auf einem Knopf oder Link", () => {
    expect(entscheidePostfachTaste({ key: "Enter" }, ids, "a")).toEqual({ art: "oeffne" });
    expect(entscheidePostfachTaste({ key: "Enter", targetIstKnopf: true }, ids, "a")).toBeNull();
    expect(entscheidePostfachTaste({ key: "Enter", targetTag: "A" }, ids, "a")).toBeNull();
    expect(entscheidePostfachTaste({ key: "Enter" }, ids, null)).toBeNull();
    expect(entscheidePostfachTaste({ key: "Enter", repeat: true }, ids, "a")).toBeNull();
  });

  it("U schaltet gelesen/ungelesen der gewählten Meldung", () => {
    expect(entscheidePostfachTaste({ key: "u" }, ids, "a")).toEqual({ art: "ungelesen" });
    expect(entscheidePostfachTaste({ key: "u" }, ids, null)).toBeNull();
  });

  it("Leertaste, Entf und Backspace bleiben unbelegt", () => {
    for (const key of [" ", "Delete", "Backspace", "Escape"]) expect(entscheidePostfachTaste({ key }, ids, "a")).toBeNull();
  });

  it("in Feldern, mit Strg/Alt/Meta und unter einem Dialog bleibt alles still", () => {
    for (const ziel of [{ targetTag: "INPUT" }, { targetTag: "textarea" }, { targetTag: "SELECT" }, { targetEditierbar: true }]) {
      expect(entscheidePostfachTaste({ key: "ArrowDown", ...ziel }, ids, "a")).toBeNull();
      expect(entscheidePostfachTaste({ key: "j", ...ziel }, ids, "a")).toBeNull();
      expect(entscheidePostfachTaste({ key: "u", ...ziel }, ids, "a")).toBeNull();
    }
    expect(entscheidePostfachTaste({ key: "ArrowDown", ctrlKey: true }, ids, "a")).toBeNull();
    expect(entscheidePostfachTaste({ key: "j", metaKey: true }, ids, "a")).toBeNull();
    expect(entscheidePostfachTaste({ key: "u", altKey: true }, ids, "a")).toBeNull();
    expect(entscheidePostfachTaste({ key: "ArrowDown", dialogOffen: true }, ids, "a")).toBeNull();
  });
});
