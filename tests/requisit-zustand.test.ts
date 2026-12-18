import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { motorTextOhneHashAus } from "@/lib/battle/arena-eingabe-hash";

/**
 * B5 BEWEGTE REQUISITE (18.12., arena-engine/11-04-requisit-zustand.js): reines Zustandsmodell und Effekt-Auswahl, nur Anzeige.
 * Das Modul steht in der Engine zwischen `<hash-aus>`-Zeilen, hat keine Abhaengigkeit vom Rest der Engine und laeuft hier allein.
 */
type Req = { id: string; art: string; zustand: string };
type Stand = { zustand: string; ziel: string | null; uebergang: string | null; phase: number; stellung: number; bildName: string | null; effekt: string | null };
type Modul = {
  requisitNeu: (o: { id: string; art: string; zustand?: string; x: number; y: number; variante?: number }) => Req | null;
  requisitSchalte: (r: Req, z: string, jetzt: number) => boolean;
  requisitPhase: (r: Req, jetzt: number) => Stand;
  requisitEffekt: (art: string, uebergang: string, opt?: { boden?: string; fest?: boolean }) => string | null;
  requisitEffektLauf: (r: Req, jetzt: number) => { name: string; bild: string | null; t: number; teilchen: { dx: number; dy: number; s: number }[] } | null;
  requisitProbeMauer: (t0?: number) => { dt: number; zustand: string; ziel: string | null; phase: number; bildName: string | null; effekt: string | null }[];
  REQUISIT_ARTEN: Record<string, unknown>;
};

const wurzel = process.cwd();
const quelleModul = readFileSync(path.join(wurzel, "arena-engine/11-04-requisit-zustand.js"), "utf8");
function lade(text: string): Modul {
  const ctx = vm.createContext({});
  const namen = "requisitNeu,requisitSchalte,requisitPhase,requisitEffekt,requisitEffektLauf,requisitProbeMauer,REQUISIT_ARTEN";
  return vm.runInContext(`(function(){\n${text}\nreturn {${namen}};\n})()`, ctx) as Modul;
}
const M = lade(quelleModul);
const neu = (art: string, extra: Record<string, unknown> = {}) => M.requisitNeu({ id: "t-" + art, art, x: 1, y: 2, ...extra }) as Req;

describe("Requisit-Zustand (B5)", () => {
  it("steht in der Gesamtdatei und zaehlt nicht zum Motor-Hash", () => {
    const motor = readFileSync(path.join(wurzel, "public/mockups/battle-mode.engine.js"), "utf8");
    expect(motor).toContain("function requisitSchalte(");
    expect(motorTextOhneHashAus(motor)).not.toContain("function requisitSchalte(");
  });

  it("ist rein: kein Spiel-RNG, keine Uhr, kein Zugriff auf Spielerobjekte", () => {
    const ohneKommentar = quelleModul.replace(/^\s*\/\/.*$/gm, "");
    expect(ohneKommentar).not.toMatch(/\brr\(|Math\.random|Date\.now|Date\(|performance\.now|jetztMs|window|document/);
  });

  it("kennt alle sieben Arten, unbekannte Art ergibt null", () => {
    expect(Object.keys(M.REQUISIT_ARTEN).sort()).toEqual(["fallgitter", "hebel", "kurbel", "pappwand", "pechfass", "tor", "wippe"]);
    expect(M.requisitNeu({ id: "x", art: "ufo", x: 0, y: 0 })).toBeNull();
    expect(neu("fallgitter").zustand).toBe("offen");
    expect(neu("tor").zustand).toBe("zu");
    expect(neu("tor", { zustand: "kaputt" }).zustand).toBe("kaputt");
  });

  it("Uebergang laeuft ueber die Dauer, Phase 0..1 steigt monoton, danach Ruhe mit Phase 1", () => {
    const r = neu("tor");
    expect(M.requisitSchalte(r, "offen", 1000)).toBe(true);
    let letzte = -1;
    for (let t = 1000; t <= 1900; t += 50) {
      const s = M.requisitPhase(r, t);
      expect(s.phase).toBeGreaterThanOrEqual(letzte);
      expect(s.phase).toBeGreaterThanOrEqual(0);
      expect(s.phase).toBeLessThanOrEqual(1);
      letzte = s.phase;
    }
    expect(M.requisitPhase(r, 1000).phase).toBe(0);
    expect(M.requisitPhase(r, 1450).uebergang).toBe("zu>offen");
    const ende = M.requisitPhase(r, 1900);
    expect(ende).toMatchObject({ zustand: "offen", ziel: null, uebergang: null, phase: 1, stellung: 1 });
  });

  it("nimmt keine unbekannten, doppelten oder gleichzeitigen Uebergaenge an, nur Zerstoerung unterbricht", () => {
    const r = neu("hebel");
    expect(M.requisitSchalte(r, "zu", 0)).toBe(false);
    expect(M.requisitSchalte(r, "gibtsnicht", 0)).toBe(false);
    expect(M.requisitSchalte(r, "offen", 0)).toBe(true);
    expect(M.requisitSchalte(r, "offen", 10)).toBe(false);
    expect(M.requisitSchalte(r, "zu", 10)).toBe(false);
    expect(M.requisitSchalte(r, "kaputt", 100)).toBe(true);
    expect(M.requisitPhase(r, 100).ziel).toBe("kaputt");
    expect(M.requisitPhase(r, 5000).zustand).toBe("kaputt");
    expect(M.requisitSchalte(r, "zu", 6000)).toBe(false);
    expect(M.requisitSchalte(neu("pappwand"), "offen", 0)).toBe(false);
  });

  it("Stellung mischt zwischen den Zustaenden (Fallgitter: offen -> zu faellt von 1 auf 0)", () => {
    const r = neu("fallgitter");
    M.requisitSchalte(r, "zu", 0);
    expect(M.requisitPhase(r, 0).stellung).toBe(1);
    const mitte = M.requisitPhase(r, 225).stellung;
    expect(mitte).toBeGreaterThan(0.5);
    expect(mitte).toBeLessThan(1);
    expect(M.requisitPhase(r, 450).stellung).toBe(0);
  });

  it("Effekt-Auswahl: je Uebergang ein Baustein aus der festen Liste, Boden und Material ändern ihn", () => {
    const erlaubt = ["laermring", "funken", "flamme", "staub", "eissplitter", "konfetti"];
    for (const art of Object.keys(M.REQUISIT_ARTEN)) {
      for (const u of ["zu>offen", "offen>zu", "zu>kaputt", "offen>kaputt"]) {
        const e = M.requisitEffekt(art, u);
        if (e !== null) expect(erlaubt).toContain(e);
      }
    }
    expect(M.requisitEffekt("pappwand", "zu>kaputt")).toBe("konfetti");
    expect(M.requisitEffekt("pechfass", "zu>offen")).toBe("flamme");
    expect(M.requisitEffekt("tor", "zu>offen")).toBe("staub");
    expect(M.requisitEffekt("tor", "zu>offen", { boden: "eis" })).toBe("eissplitter");
    expect(M.requisitEffekt("hebel", "zu>offen", { fest: false })).toBeNull();
    expect(M.requisitEffekt("kurbel", "zu>offen")).toBeNull();
    expect(M.requisitEffekt("tor", "kaputt>zu")).toBeNull();
  });

  it("Streuung ist deterministisch aus Id und Zeit: gleiche Eingabe, gleiche Teilchen", () => {
    const lauf = (id: string, t0: number) => {
      const r = M.requisitNeu({ id, art: "pappwand", x: 0, y: 0 }) as Req;
      M.requisitSchalte(r, "kaputt", t0);
      return M.requisitEffektLauf(r, t0 + 100);
    };
    expect(lauf("a", 500)).toEqual(lauf("a", 500));
    expect(lauf("a", 500)?.teilchen).not.toEqual(lauf("b", 500)?.teilchen);
    expect(lauf("a", 500)?.teilchen).not.toEqual(lauf("a", 900)?.teilchen);
    expect(lauf("a", 500)?.name).toBe("konfetti");
    expect(lauf("a", 500)?.bild).toBe("arena/fx_konfetti");
  });

  it("Probe Mauer: Pappwand heil, waehrend 380 ms Riss mit Konfetti, danach Truemmer", () => {
    const reihe = M.requisitProbeMauer(0);
    const bei = (dt: number, nr = 0) => reihe.filter((z) => z.dt === dt)[nr];
    expect(bei(0)).toMatchObject({ zustand: "zu", ziel: null, phase: 1, bildName: "arena/tdm/hindernis/pappwand_1_heil", effekt: null });
    expect(bei(999).bildName).toBe("arena/tdm/hindernis/pappwand_1_heil");
    expect(bei(1000)).toMatchObject({ zustand: "zu", ziel: "kaputt", phase: 0, bildName: "arena/tdm/hindernis/pappwand_1_riss", effekt: "konfetti" });
    expect(bei(1190)).toMatchObject({ ziel: "kaputt", bildName: "arena/tdm/hindernis/pappwand_1_riss" });
    expect(bei(1379).ziel).toBe("kaputt");
    expect(bei(1380)).toMatchObject({ zustand: "kaputt", ziel: null, phase: 1, bildName: "arena/tdm/hindernis/pappwand_1_truemmer" });
    expect(bei(2200).effekt).toBeNull();
    expect(M.requisitProbeMauer(0)).toEqual(M.requisitProbeMauer(0));
  });
});
