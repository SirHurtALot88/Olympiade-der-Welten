import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// Treffer-Klang nach Waffe und Ruestung (arena-engine/61-51): Tabellen und Auswahl aus dem <rein>-Block, ohne Engine.
const quelle = readFileSync(path.join(process.cwd(), "arena-engine", "61-51-kern-treffer-klang.js"), "utf8");
const block = quelle.slice(quelle.indexOf("// <rein>"), quelle.indexOf("// </rein>"));
const rein = new Function(`${block}\nreturn {TK_SATZ,TK_RUESTUNG,TK_WAFFE,TK_GERAET,tkAngriffTeile,tkEinschlagTeile,tkGeraetTeile};`)() as any;
const ordner = path.join(process.cwd(), "public/sound/treffer");
const dateien = readdirSync(ordner).filter((n) => n.endsWith(".mp3"));
const kampfrollen = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kampfrollen.json"), "utf8"));
const saetze = (teile: { satz: string }[]) => teile.map((t) => t.satz);

describe("Treffer-Klang", () => {
  it("jede Datei der Tabellen ist da, mit CC0-Quelle", () => {
    const soll = Object.entries(rein.TK_SATZ).flatMap(([s, n]) => Array.from({ length: n as number }, (_, i) => `${s}_${i + 1}.mp3`));
    expect([...soll].sort()).toEqual([...dateien].sort());
    const q = JSON.parse(readFileSync(path.join(ordner, "quellen.json"), "utf8"));
    for (const n of dateien) {
      expect(q[n]?.lizenz, n).toBe("CC0");
      expect(q[n]?.quellen.length, n).toBeGreaterThan(0);
    }
  });

  it("jede Waffe der Kampfrollen und jede Ruestungsstufe hat einen Klang", () => {
    for (const w of kampfrollen.waffen) {
      expect(rein.TK_WAFFE[w], w).toBeTruthy();
      for (let stufe = 0; stufe < kampfrollen.ruestungen.length; stufe++)
        for (const s of saetze([...rein.tkAngriffTeile(w), ...rein.tkEinschlagTeile(w, stufe)])) expect(rein.TK_SATZ[s], s).toBeGreaterThan(0);
    }
  });

  it("die Ruestung des Getroffenen bestimmt den Grundklang", () => {
    expect([0, 1, 2, 3].map((r) => saetze(rein.tkEinschlagTeile("faeuste", r))[0])).toEqual(["haut", "leder", "kette", "platte"]);
  });

  it("Pfeil, Schuss und Klinge klingen verschieden; das Bild entscheidet ueber Geschoss oder Hieb", () => {
    expect(saetze(rein.tkAngriffTeile("bogen", true))).toEqual(["bogen"]);
    expect(saetze(rein.tkAngriffTeile("schusswaffe", true))).toEqual(["schuss"]);
    expect(saetze(rein.tkAngriffTeile("schwert", false))).toEqual(["schwung"]);
    expect(saetze(rein.tkEinschlagTeile("bogen", 3, true))).toEqual(["platte", "pfeil_ein"]);
    expect(saetze(rein.tkAngriffTeile("schwert", true))).toEqual(["zauber"]);
    expect(saetze(rein.tkAngriffTeile("stab", false))).toEqual(["schwung"]);
  });

  it("jedes Element zaubert anders, arkan bleibt der allgemeine Zauber, Klingen bleiben Klingen", () => {
    for (const el of new Set<string>([...kampfrollen.elemente, "natur"])) {
      const s = [...saetze(rein.tkAngriffTeile("zauber", true, el)), ...saetze(rein.tkEinschlagTeile("zauber", 0, true, el))];
      expect(s).toContain(el === "arkan" ? "zauber" : `zauber_${el}`);
      for (const x of s) expect(rein.TK_SATZ[x], x).toBeGreaterThan(0);
    }
    expect(saetze(rein.tkAngriffTeile("schwert", false, "feuer"))).toEqual(["schwung"]);
  });

  it("jedes Foltergeraet hat einen Klang", () => {
    const bank = readFileSync(path.join(process.cwd(), "arena-engine", "40-01-breaking-folterbank.js"), "utf8");
    const namen = [...bank.matchAll(/\{name:"([^"]+)", familie:/g)].map((m) => m[1]);
    expect(namen.length).toBe(10);
    for (const n of namen) expect(rein.TK_GERAET[n], n).toBeTruthy();
  });
});
