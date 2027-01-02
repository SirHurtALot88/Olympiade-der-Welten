/** Der PC holt fehlende Werkstatt-Porträts, und nur Namen, die das Spiel kennt (02.01.). */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bildInhalt, bilderListe, holeBilder } from "@/lib/pc-abgleich/bilder";

const alt = process.env.OLY_WERKSTATT_STAND;
const ordner = (wurzel: string) => path.join(wurzel, "freigeschaltet");
let server: string;
let pc: string;
const als = (wurzel: string) => (process.env.OLY_WERKSTATT_STAND = path.join(wurzel, "pruefung.json"));

beforeEach(() => {
  server = fs.mkdtempSync(path.join(os.tmpdir(), "bilder-server-"));
  pc = fs.mkdtempSync(path.join(os.tmpdir(), "bilder-pc-"));
  fs.mkdirSync(ordner(server));
  fs.writeFileSync(path.join(ordner(server), "player-1-otto.jpg"), "otto");
  fs.writeFileSync(path.join(ordner(server), "fremd.txt"), "nein");
});
afterEach(() => {
  if (alt === undefined) delete process.env.OLY_WERKSTATT_STAND;
  else process.env.OLY_WERKSTATT_STAND = alt;
  for (const w of [server, pc]) fs.rmSync(w, { recursive: true, force: true });
});

describe("pc-abgleich bilder", () => {
  it("gibt nur Figurenbilder heraus", () => {
    als(server);
    expect(bilderListe()).toEqual([{ name: "player-1-otto.jpg", groesse: 4 }]);
    expect(bildInhalt("fremd.txt")).toBeNull();
    expect(bildInhalt("../pruefung.json")).toBeNull();
  });

  it("holt Fehlendes einmal und schreibt nichts mit fremdem Namen", async () => {
    als(pc);
    const geholt: string[] = [];
    const zugang = {
      rufe: async (aktion: string) => {
        geholt.push(aktion);
        return aktion === "bilder"
          ? Response.json({ bilder: [{ name: "player-1-otto.jpg", groesse: 4 }, { name: "../boese.jpg", groesse: 4 }] })
          : new Response("otto");
      },
    };
    expect(await holeBilder(zugang)).toBe(1);
    expect(fs.readdirSync(ordner(pc))).toEqual(["player-1-otto.jpg"]);
    expect(await holeBilder(zugang)).toBe(0);
    expect(geholt).toEqual(["bilder", "bild?datei=player-1-otto.jpg", "bilder"]);
  });
});
