// TDM-Effekte (16.12.): die Streifentabelle TDM_VFX im Modul 82-02 muss zu public/sprites/arena/vfx/info.json passen
// (Bilderzahl, Breite, Hoehe, Takt, Schleife), und jede Waffe/jedes Element, die der Motor waehlt, muss einen Streifen haben.
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const modul = readFileSync("arena-engine/82-02-tdm-best-of-3-verdrahtung.js", "utf8");
const info = JSON.parse(readFileSync("public/sprites/arena/vfx/info.json", "utf8")) as Record<string, { n: number; w: number; h: number; fps: number; loop: boolean }>;
const zeile = modul.match(/const TDM_VFX=(\{[^;]*\});/);

describe("TDM_VFX", () => {
  it("steht im Modul und ist lesbar", () => {
    expect(zeile).not.toBeNull();
  });
  const tab = zeile ? (JSON.parse(zeile[1]) as Record<string, number[]>) : {};
  it("deckt alle Streifen aus info.json ab und stimmt in Bilderzahl, Groesse, Takt, Schleife ueberein", () => {
    expect(Object.keys(tab).sort()).toEqual(Object.keys(info).sort());
    for (const [name, d] of Object.entries(info)) {
      expect(tab[name].slice(0, 3), name).toEqual([d.n, d.w, d.h]);
      expect(tab[name][5], name).toBe(d.fps);
      expect(tab[name][6], name).toBe(d.loop ? 1 : 0);
      expect(existsSync(`public/sprites/arena/vfx/${name}.png`), name).toBe(true);
    }
  });
  it("hat fuer jedes Element ein Geschoss und einen Einschlag", () => {
    for (const el of ["feuer", "eis", "blitz", "gift", "schatten", "licht", "arkan", "natur"]) {
      expect(tab["fx_" + el + "_geschoss"], el).toBeTruthy();
      expect(tab["fx_" + el + "_einschlag"], el).toBeTruthy();
    }
    for (const n of ["fx_bolzen", "fx_kugel", "fx_kanonenkugel", "fx_aufprall"]) expect(tab[n], n).toBeTruthy();
  });
});
