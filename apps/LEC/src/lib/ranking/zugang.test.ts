import { describe, expect, it } from "vitest";
import { koopStartAnwenden, koopStartEintrag, fcPruefungAnwenden, fcPruefungEintrag, abendEintrag, abendeAnwenden, chatWissenAnwenden, chatWissenEintrag, claudePatch, exportSpiel, neuerToken, tokenGleich } from "./zugang";

describe("Game-Ranking: Claude-Link", () => {
  it("lässt über den Link nur Claude-Felder durch", () => {
    const p = claudePatch({
      id: "bg3",
      chris: { f: 1 },
      finished: 0,
      kommentar: "weg",
      feedback: "weg",
      archiv: true,
      report: { fazit: "neu" },
      claude: { p: { wert: 18, warum: "x" } },
    });
    expect(p).toEqual({
      report: { fazit: "neu" },
      claude: { p: { wert: 18, warum: "x" } },
      ent: { p: null },
      scoutWunsch: false,
    });
    expect(claudePatch({ chris: { f: 20 } })).toBeNull();
    expect(claudePatch({ steam: { appid: 1 } })).toEqual({ steam: { appid: 1 } });
  });

  it("setzt Entscheidungen nur zurück, wo sich Claudes Wert ändert", () => {
    const aktuell = { claude: { p: { wert: 18, warum: "kurz" }, w: { wert: 15, warum: "kurz" } } };
    const p = claudePatch({ claude: { p: { wert: 18, warum: "ausführlich" }, w: { wert: 16, warum: "neu" } } }, aktuell);
    expect(p?.ent).toEqual({ w: null });
    const nurText = claudePatch({ claude: { p: { wert: 18, warum: "länger" } } }, aktuell);
    expect(nurText?.ent).toBeUndefined();
    expect(claudePatch({ chatNotizen: [{ text: "x" }] })).toEqual({ chatNotizen: [{ text: "x" }] });
  });

  it("vergleicht Schlüssel sicher", () => {
    const t = neuerToken();
    expect(t).toHaveLength(48);
    expect(tokenGleich(t, t)).toBe(true);
    expect(tokenGleich(t, t.slice(0, -1) + (t.endsWith("a") ? "b" : "a"))).toBe(false);
    expect(tokenGleich(t, "")).toBe(false);
    expect(tokenGleich("kurz", "kurz")).toBe(false);
    expect(tokenGleich(undefined, t)).toBe(false);
  });

  it("exportiert Spiele ohne Interna", () => {
    const e = exportSpiel({
      id: "coe",
      path: "spiele/coe",
      updatedAt: "",
      data: { name: "CoE", genre: "rpg", chris: { f: 20 }, finished: 5, claude: { p: { wert: 19 } }, archiv: null, steam: { appid: 1, positiv: 9, negativ: 1, bild: "x" } },
    });
    expect(e).toMatchObject({ id: "coe", name: "CoE", chris: { f: 20 }, finished: 5, hatVorschlag: true, archiv: false, scoutWunsch: false });
    expect(e.steam).toEqual({ appid: 1, positiv: 9, negativ: 1, stand: null });
  });
});

describe("Game-Ranking: Chat-Wissen", () => {
  const e = { id: "Control Resonant", art: "spiel", wer: "chris", urteil: "stoert", text: "Kampf wird erst spät gut.", tags: ["Einstieg zäh"], name: "Control Resonant" };

  it("normalisiert Einträge und verwirft unvollständige", () => {
    expect(chatWissenEintrag(e)).toMatchObject({ id: "control-resonant", art: "spiel", wer: "chris", urteil: "stoert" });
    expect(chatWissenEintrag({ ...e, wer: "franky" })).toBeNull();
    expect(chatWissenEintrag({ ...e, text: " " })).toBeNull();
    expect(chatWissenEintrag("x")).toBeNull();
  });

  it("legt an, ersetzt gleiche ids und entfernt", () => {
    const a = chatWissenAnwenden(null, { upsert: [e] });
    expect(a?.eintraege).toHaveLength(1);
    const b = chatWissenAnwenden(a, { upsert: [{ ...e, text: "neu" }, { ...e, id: "x2", art: "geschmack", wer: "ramona", urteil: "mag", text: "t" }] });
    expect(b?.eintraege.map((x) => x.text)).toEqual(["neu", "t"]);
    expect(chatWissenAnwenden(b, { entfernen: ["x2"] })?.eintraege).toHaveLength(1);
    expect(chatWissenAnwenden(b, { entfernen: ["gibt-es-nicht"] })).toBeNull();
    expect(chatWissenAnwenden(b, {})).toBeNull();
  });

  it("begrenzt den Bestand", () => {
    const viele = Array.from({ length: 501 }, (_, i) => ({ ...e, id: `e${i}` }));
    expect(chatWissenAnwenden(null, { upsert: viele })).toBeNull();
  });
});

describe("Spieleabende", () => {
  it("prüft Einträge und setzt Standardwerte", () => {
    expect(abendEintrag({ id: "Toxic 1", spiel: "Toxic Commando" })).toMatchObject({ id: "toxic-1", fuer: "ramona", status: "geplant", urteil: "offen", vorbereitung: [] });
    expect(abendEintrag({ id: "x" })).toBeNull();
    const e = abendEintrag({ id: "a", spiel: "S", fuer: "franky", status: "gespielt", urteil: "top", datum: "2026-12-25", dauerMin: 30, vorbereitung: [{ text: "Figur wählen", erledigt: true }, { text: "" }] });
    expect(e).toMatchObject({ fuer: "franky", urteil: "top", datum: "2026-12-25", dauerMin: 30, vorbereitung: [{ text: "Figur wählen", erledigt: true }] });
  });
  it("wendet upsert und entfernen an", () => {
    expect(abendeAnwenden({ upsert: [{ id: "a", spiel: "S" }, { nope: 1 }], entfernen: ["b", 5] })).toMatchObject({ upsert: [{ id: "a" }], entfernen: ["b"] });
    expect(abendeAnwenden({})).toBeNull();
  });
});

describe("Forecast-Prüfung", () => {
  it("klemmt den Wert und verwirft ohne appid", () => {
    expect(fcPruefungEintrag({ appid: 5, delta: -99, punkte: [{ k: "zaeh", urteil: "minus", warum: "x" }, { urteil: "plus" }] })).toMatchObject({ appid: 5, delta: -20, punkte: [{ k: "zaeh", urteil: "minus" }] });
    expect(fcPruefungEintrag({ appid: 5, delta: 50 })).toMatchObject({ delta: 10 });
    expect(fcPruefungEintrag({ delta: 1 })).toBeNull();
    expect(fcPruefungAnwenden({ upsert: [{ appid: 1, delta: 2 }, { nope: 1 }] })?.upsert).toHaveLength(1);
    expect(fcPruefungAnwenden({})).toBeNull();
  });
});

describe("Koop-Startpaket", () => {
  it("braucht appid und Figur oder Vorbereitung und klemmt Minuten", () => {
    expect(koopStartEintrag({ appid: 9, figur: "Slasher", minuten: 999 })).toMatchObject({ appid: 9, figur: "Slasher", minuten: 240 });
    expect(koopStartEintrag({ appid: 9 })).toBeNull();
    expect(koopStartEintrag({ figur: "x" })).toBeNull();
    expect(koopStartAnwenden({ upsert: [{ appid: 1, vorbereitung: "Tutorial" }, {}] })?.upsert).toHaveLength(1);
  });
});

describe("Koop-Startpaket Zeiten", () => {
  it("übernimmt Tutorial- und Koop-Minuten, unbekannt bleibt null", () => {
    expect(koopStartEintrag({ appid: 3, tutorialMin: 20, koopAbMin: 90, koopAbText: "nach Mission 1.2" })).toMatchObject({ tutorialMin: 20, koopAbMin: 90, koopAbText: "nach Mission 1.2" });
    expect(koopStartEintrag({ appid: 3, figur: "x" })).toMatchObject({ tutorialMin: null, koopAbMin: null });
  });
});
