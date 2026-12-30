import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// Gemeinsame Klangkulisse (arena-engine/61-50): Tabellen und Auswahl aus dem <rein>-Block, ohne Engine.
const quelle = readFileSync(path.join(process.cwd(), "arena-engine", "61-50-kern-klang.js"), "utf8");
const block = quelle.slice(quelle.indexOf("// <rein>"), quelle.indexOf("// </rein>"));
const rein = new Function(`${block}\nreturn {KL_ORT,KL_LUFS,KL_DATEIEN,KL_REAKTION,klPegel,klOrtPegel,klReaktion,klDarf,KL_SYNTH,KL_ORT_LEISER};`)() as any;
const da = (datei: string) => existsSync(path.join(process.cwd(), "public/sound/grundstock", datei));

const DISZIPLINEN = [
  "basketball", "football", "hockey", "gewichtheben", "showcase", "eiskunstlauf", "breaking", "wettessen",
  "speed-schach", "i-spy", "tennis", "fechten", "spurt", "time-trial", "climbing", "staffel", "takeshis-castle",
  "tdm", "mini-dm", "battlefield",
];

describe("Gemeinsame Klangkulisse", () => {
  it("jede Disziplin hat eine Umgebung, ausser den zwei mit eigener", () => {
    for (const d of DISZIPLINEN) {
      if (d === "basketball" || d === "time-trial") expect(rein.KL_ORT[d], d).toBeUndefined();
      else expect(da(rein.KL_ORT[d].datei), d).toBe(true);
    }
  });

  it("alle Dateien liegen im Grundstock und haben einen Messwert, wo der Pegel berechnet wird", () => {
    for (const o of Object.values(rein.KL_ORT) as any[]) expect(rein.KL_LUFS[o.datei]).toBeLessThan(0);
    for (const r of Object.values(rein.KL_REAKTION) as any[]) {
      expect(da(r.datei)).toBe(true);
      expect(rein.KL_LUFS[r.datei]).toBeLessThan(0);
    }
    for (const e of Object.values(rein.KL_DATEIEN) as any[])
      for (const z of Object.values(e) as any[]) expect(da(z.datei), z.datei).toBe(true);
  });

  it("Umgebung bleibt leise, schwillt an und bleibt unter den Reaktionen", () => {
    for (const o of Object.values(rein.KL_ORT) as any[]) {
      expect(rein.klOrtPegel(o, 0)).toBeLessThanOrEqual(0.2);
      expect(rein.klOrtPegel(o, 1)).toBeGreaterThan(rein.klOrtPegel(o, 0));
      expect(o.ziel - rein.KL_ORT_LEISER + 5).toBeLessThan(rein.KL_REAKTION.raunen.ziel);
    }
  });

  it("Reaktionen: Jubel beim Tor, Raunen beim Sturz, nichts doppelt", () => {
    expect(rein.klReaktion("hockey", "tor").name).toBe("jubel");
    expect(rein.klReaktion("takeshis-castle", "sturz").name).toBe("raunen");
    expect(rein.klReaktion("tdm", "mehrfachkill").name).toBe("grossjubel");
    expect(rein.klReaktion("basketball", "korb")).toBeNull();
    expect(rein.klReaktion("time-trial", "sturz")).toBeNull();
    expect(rein.klReaktion("staffel", "rempler")).toBeNull();
  });

  it("kein Dauerfeuer: je Ton ein Mindestabstand, Synth auf Aufnahme-Niveau", () => {
    let n = 0;
    for (let t = 0; t < 40; t += 0.016) if (rein.klDarf("wettessen", "gong", t)) n++;
    expect(n).toBeLessThanOrEqual(45);
    expect(rein.klDarf("wettessen", "biss", 40)).toBe(true);
    expect(rein.KL_SYNTH).toBeLessThanOrEqual(0.25);
  });
});
