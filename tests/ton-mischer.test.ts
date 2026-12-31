import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Mischpult der Arena (arena-engine/61-01): Kanal-Erkennung und Schutz vor Uebersteuern, ohne Engine.
const quelle = readFileSync(path.join(process.cwd(), "arena-engine/61-01-kern-boden-kulisse-ton.js"), "utf8");
const block = quelle.slice(quelle.indexOf("// <mischer>"), quelle.indexOf("// </mischer>"));
const rein = new Function(`${block}\nreturn { TON_KANAL_STANDARD, TON_DUCK, tonKanalVon, tonStapel };`)();

describe("Ton-Mischpult", () => {
  it("trennt Publikum und Umgebung von den Effekten", () => {
    for (const d of ["jubel_kurz.mp3", "raunen.mp3", "applaus.mp3", "publikum_jubel.mp3", "hoellenschlund_wind.mp3"])
      expect(rein.tonKanalVon(d)).toBe("publikum");
    for (const d of ["kontakt_wucht.mp3", "pfiff_kurz.mp3", "horn.mp3", "ballaufprall.mp3"]) expect(rein.tonKanalVon(d)).toBe("effekte");
  });

  it("macht viele Klaenge zugleich leiser und laesst den siebten weg", () => {
    expect(rein.tonStapel(0)).toBe(1);
    expect(rein.tonStapel(2)).toBe(1);
    expect(rein.tonStapel(5)).toBeLessThan(rein.tonStapel(3));
    expect(rein.tonStapel(6)).toBe(0);
  });

  it("stellt den Kommentar ueber Effekte und Publikum", () => {
    const s = rein.TON_KANAL_STANDARD;
    expect(s.kommentar).toBeGreaterThan(s.effekte);
    expect(s.effekte).toBeGreaterThan(s.publikum);
    expect(rein.TON_DUCK).toBeLessThan(1);
  });
});
