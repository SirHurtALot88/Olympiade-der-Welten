import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reine Anzeige (arena-engine/64-11): Schwaeche-Stufen und Spruchwahl, direkt aus dem Modul ausgefuehrt.
const quelle = readFileSync(path.resolve(__dirname, "../arena-engine/64-11-zeitfahren-schwaeche.js"), "utf8");
const teil = (von: string, bis: string) => quelle.slice(quelle.indexOf(von), quelle.indexOf(bis));
const M = new Function(
  teil("const ZF_SW=", "const zfSwRn=") + "return { zfSwStufeVon, zfSwSpruch, ZF_SW_SPRUCH, ZF_SW_TON };",
)() as {
  zfSwStufeVon: (rf: number, leer: boolean, alt?: number) => number;
  zfSwSpruch: (art: string, pers: string, zahl: number, zuletzt: string[]) => string;
  ZF_SW_SPRUCH: Record<string, Record<string, string[]>>;
  ZF_SW_TON: Record<string, string>;
};

describe("Zeitfahren: Schwaeche an der Figur", () => {
  it("stuft nach Kraft ab: frisch, muede, am Ende, eingebrochen", () => {
    expect(M.zfSwStufeVon(0.8, false)).toBe(0);
    expect(M.zfSwStufeVon(0.3, false)).toBe(1);
    expect(M.zfSwStufeVon(0.1, false)).toBe(2);
    expect(M.zfSwStufeVon(0.6, true)).toBe(3);
  });
  it("flackert nicht an der Schwelle", () => {
    expect(M.zfSwStufeVon(0.47, false, 1)).toBe(1);
    expect(M.zfSwStufeVon(0.47, false, 0)).toBe(0);
    expect(M.zfSwStufeVon(0.17, false, 2)).toBe(2);
    expect(M.zfSwStufeVon(0.6, false, 2)).toBe(0);
  });
});

describe("Zeitfahren: Rufe", () => {
  it("bietet je Lage und Ton 4 bis 6 Zeilen und kennt jede Persoenlichkeit", () => {
    for (const art of Object.keys(M.ZF_SW_SPRUCH))
      for (const ton of ["hart", "treu", "still"]) {
        const n = M.ZF_SW_SPRUCH[art][ton].length;
        expect(n).toBeGreaterThanOrEqual(4);
        expect(n).toBeLessThanOrEqual(6);
      }
    for (const p of ["draufgaenger", "duellant", "schleicher", "beschuetzer", "bollwerk", "opportunist"]) expect(M.ZF_SW_TON[p]).toBeTruthy();
  });
  it("waehlt deterministisch und wiederholt die letzten Zeilen nicht", () => {
    expect(M.zfSwSpruch("rivale", "duellant", 0.42, [])).toBe(M.zfSwSpruch("rivale", "duellant", 0.42, []));
    const zuletzt: string[] = [];
    for (let i = 0; i < 4; i++) {
      const s = M.zfSwSpruch("rivale", "duellant", 0.42, zuletzt);
      expect(zuletzt).not.toContain(s);
      zuletzt.push(s);
    }
  });
});

// Die Einbruch-Szene: selten, nie im Ziel, je Etappe frisch.
const E = new Function(
  teil("const ZF_SW=", "const zfSwRn=") +
    "let LAEUFER=[];" +
    teil("const zfSwRn=", "const zfSwStufe=") +
    teil("// EINBRUCH-SZENE", "// Ein Ruf:") +
    "return { rennen: zfSwRennen, neueEtappe: () => { LAEUFER=[]; }, merken: zfSwEinbruchMerken, erlaubt: zfSwEinbruchErlaubt, laeuft: zfSwEinbruchLaeuft };",
)() as {
  rennen: () => { einbruch: { id: number; t: string; bis: number } | null; gemeldet: Set<number> };
  neueEtappe: () => void;
  merken: (R: unknown, u: Laeufer, rang: number, jetzt: number, dauer: number, wahl: number) => boolean;
  erlaubt: (rang: number, pos: number, anzahl: number) => boolean;
  laeuft: (e: unknown, u: Laeufer | undefined, jetzt: number, aus: boolean) => boolean;
};
type Laeufer = { id: number; n: string; pos: number; fertig: number | null };
const l = (id: number, pos = 0.5): Laeufer => ({ id, n: "L" + id, pos, fertig: null });

describe("Zeitfahren: Einbruch-Szene", () => {
  it("kommt je Laeufer und Etappe hoechstens einmal", () => {
    E.neueEtappe();
    const R = E.rennen();
    expect(E.merken(R, l(1), 0, 10, 3, 0)).toBe(true);
    expect(E.merken(R, l(1), 0, 20, 3, 0)).toBe(false);
  });
  it("hoechstens vier Szenen je Etappe, spaet nur noch die Spitze, nie ab 92 Prozent", () => {
    E.neueEtappe();
    const R = E.rennen();
    let n = 0;
    for (let i = 0; i < 10; i++) if (E.merken(R, l(i), 0, i * 10, 3, 0)) n++;
    expect(n).toBe(4);
    expect(E.erlaubt(5, 0.5, 0)).toBe(true);
    expect(E.erlaubt(5, 0.5, 2)).toBe(false);
    expect(E.erlaubt(0, 0.93, 0)).toBe(false);
    expect(E.erlaubt(-1, 0.5, 0)).toBe(false);
  });
  it("laeuft nur etwa die Dauer lang, nicht im Ziel und nicht nach dem Rennende", () => {
    E.neueEtappe();
    const R = E.rennen();
    const u = l(3);
    E.merken(R, u, 1, 10, 3, 0);
    expect(E.laeuft(R.einbruch, u, 12, false)).toBe(true);
    expect(E.laeuft(R.einbruch, u, 13.1, false)).toBe(false);
    expect(E.laeuft(R.einbruch, u, 12, true)).toBe(false);
    expect(E.laeuft(R.einbruch, { ...u, fertig: 40 }, 12, false)).toBe(false);
    expect(E.laeuft(R.einbruch, { ...u, pos: 0.95 }, 12, false)).toBe(false);
  });
  it("wechselt im Wortlaut und ist in der neuen Etappe zurueckgesetzt", () => {
    E.neueEtappe();
    const R = E.rennen();
    const saetze: string[] = [];
    for (let i = 0; i < 3; i++) {
      E.merken(R, l(i), 0, i * 10, 3, 0);
      saetze.push(R.einbruch!.t.replace("L" + i, ""));
    }
    expect(new Set(saetze).size).toBe(3);
    E.neueEtappe();
    const neu = E.rennen();
    expect(neu.einbruch).toBeNull();
    expect(neu.gemeldet.size).toBe(0);
    expect(E.merken(neu, l(0), 0, 0, 3, 0)).toBe(true);
  });
});

describe("Zeitfahren: keine Einblendung mit \"undefined\"", () => {
  // chaNamenZahl ist eine 32-Bit-Pruefsumme und darf negativ sein: "-7 % 3" ergibt -1, also kein Satz.
  it("Einbruch-Zeile ist bei jeder Namenszahl ein ganzer Satz", () => {
    for (let wahl = -50; wahl <= 50; wahl++) {
      E.neueEtappe();
      const R = E.rennen() as unknown as { einbruch: { t: string } | null; gemeldet: Set<number> };
      R.einbruch = null;
      R.gemeldet.clear();
      E.merken(R as never, { id: 1, n: "Tollim KS", pos: 0.5 } as never, 0, 10, 5, wahl);
      const t = (R.einbruch as { t: string } | null)?.t;
      expect(t).toBeDefined();
      expect(t).not.toContain("undefined");
    }
  });
});
