import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// TDM T4-Rest (20.12.): Name und Rollenzeile (HEILER) einer Figur wandern beim Entzerren als ein Block, Schilder haben eine dunkle Plakette, weit verschobene Schilder einen Faden.
// Reine Anzeige (Zeichnung), kein Wertungsweg. Wortlauttest auf Quelle und zusammengesetzte Engine.
const quelle = readFileSync(path.resolve("arena-engine/70-01-ui-effekte-zeit-livestand.js"), "utf8");
const engine = readFileSync(path.resolve("public/mockups/battle-mode.engine.js"), "utf8");

describe("TDM Schilder im Gedraenge (T4-Rest)", () => {
  for (const [name, text] of [["Quelle", quelle], ["Engine", engine]] as const) {
    it(`${name}: Name und Rollenzeile bilden einen Block`, () => {
      expect(text).toContain("grp:u,zeile:zeile||0");
      expect(text).toContain("const bloecke=new Map();");
      expect(text).toContain("const rechte=(k)=>b.map(l=>");
    });
    it(`${name}: Plakette und Faden`, () => {
      expect(text).toContain("ctx.roundRect(l.x-pw,l.y-ph,pw*2,ph*2,3)");
      expect(text).toContain("if(wahl[0]!==0||wahl[1]>=20)l.faden=true;");
    });
  }
  it("die Rollenzeile wird mit Zeile 1 vorgemerkt", () => {
    expect(quelle).toContain('u.heiler?css("--ok"):"#a9b6c6",8.5,1)');
  });
});
