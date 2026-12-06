import { describe, expect, it } from "vitest";
import { claudePatch, exportSpiel, neuerToken, tokenGleich } from "./zugang";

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
