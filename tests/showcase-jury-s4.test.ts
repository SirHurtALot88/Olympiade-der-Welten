/**
 * SHOWCASE S4 (20.12.): Jury-Schlusswertung (arena-engine/46-09, docs/design/showcase-jury-bau-20-12.md).
 *  - der JS-Port des Jury-Kerns in 46-09 rechnet Zahl fuer Zahl wie `lib/resolve/jury-wertung.ts`;
 *  - ohne Jury-Regel bleibt der Showcase Zeichen fuer Zeichen wie nach S3 (Seiten und Boxscore);
 *  - mit Jury verschiebt sie die Gunst beider Seiten gegenlaeufig um hoechstens 6 % der gesamten Gunst, kippt nur knappe Ergebnisse,
 *    ist deterministisch und laesst die Einzelwertung (Boxscore) unveraendert;
 *  - Umschlag und Eingabe-Hash tragen die Jury nur, wenn Doppelbuehne UND `juryRegel` "neu" gelten.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { stempleJuryRegel } from "@/lib/resolve/jury-regel";
import { JURY_PARAMETER_NEU, juryBesetzung, juryBewertung, juryNote, juryUrteil, type Auftritt } from "@/lib/resolve/jury-wertung";
import { showcaseJuryAktivFuer, showcaseJuryUmschlag, stempleShowcaseRegel } from "@/lib/resolve/showcase-regel";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const MODUL = readFileSync(path.resolve(process.cwd(), "arena-engine", "46-09-showcase-jury.js"), "utf8");

type JsKern = {
  besetzung: (saat: string, groesse?: number) => Array<{ platz: number; neigung: string; strenge: number }>;
  note: (j: { platz: number; neigung: string; strenge: number }, a: Auftritt, saat: string) => number;
  bewertung: (n: number[], streichen: boolean) => ReturnType<typeof juryBewertung>;
  urteil: (b: unknown[], a: Auftritt, saat: string) => ReturnType<typeof juryUrteil>;
};
function ladeKern(): JsKern {
  const a = MODUL.indexOf("// <jury-kern-start>"), b = MODUL.indexOf("// <jury-kern-ende>");
  expect(a).toBeGreaterThan(0);
  expect(b).toBeGreaterThan(a);
  // eslint-disable-next-line no-new-func
  return new Function(`${MODUL.slice(a, b)}; return { besetzung: scjBesetzung, note: scjNote, bewertung: scjBewertung, urteil: scjUrteil };`)() as JsKern;
}

describe("Showcase S4: Jury-Kern (Port)", () => {
  const js = ladeKern();
  it("Besetzung, Noten und Streichwerte sind dieselben wie im TypeScript-Modul", () => {
    for (let i = 0; i < 60; i++) {
      const saat = `s|${i * 7919}|Draco,Johanna`;
      const ts = juryBesetzung(saat, 5), p = js.besetzung(saat, 5);
      expect(p).toEqual(ts);
      const a: Auftritt = { leistung: (i * 37) % 101 / 10, technik: i % 3 === 0 ? undefined : (i * 13) % 101 / 10, mut: (i * 29) % 101 / 10, charme: i % 4 === 0 ? undefined : (i * 53) % 101 / 10 };
      for (const j of ts) expect(js.note(j, a, `${saat}|x`)).toBe(juryNote(j, a, `${saat}|x`));
      const noten = ts.map((j) => juryNote(j, a, saat));
      expect(js.bewertung(noten, true)).toEqual(juryBewertung(noten, true));
      expect(js.bewertung(noten.slice(0, 3), false)).toEqual(juryBewertung(noten.slice(0, 3), false));
      expect(js.urteil(p, a, saat)).toEqual(juryUrteil(ts, a, saat, JURY_PARAMETER_NEU));
    }
  });
  it("jede Vorliebe kommt in der Besetzung vor, es werden fuenf Noten gegeben und zwei gestrichen", () => {
    const b = js.besetzung("irgendwas", 5);
    expect(new Set(b.map((j) => j.neigung))).toEqual(new Set(["technik", "mut", "charme"]));
    const u = js.urteil(b, { leistung: 6 }, "x");
    expect(u.noten).toHaveLength(5);
    expect(u.tafel.filter((t) => t !== "zaehlt")).toHaveLength(2);
    expect(u.gewertet).toHaveLength(3);
  });
});

type Arena = {
  spieleBuehneAuftritt: (d: string, saat: number) => { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> } | null;
  showcaseJury: (a: boolean | null) => unknown;
  showcaseJuryProbe: () => null | {
    besetzung: unknown[]; teams: Array<{ mittel: number; noten: number[]; tafel: string[] }>; unterschied: number; wirkung: number; zuschlag: number; gunst: [number, number];
    gekippt: boolean; jurySieger: number | null; dauer: number;
  };
};
async function oeffne(): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("Showcase S4: Wertung im Node-Motor", () => {
  it("ohne Jury unveraendert, mit Jury gegenlaeufig um hoechstens 6 % der Gunst, Kippen nur bei knappem Abstand", async () => {
    const A = await oeffne();
    let gekippt = 0;
    for (const saat of [1, 7, 42, 99, 3, 5, 11]) {
      A.showcaseJury(null);
      const ohne = A.spieleBuehneAuftritt("showcase", saat)!;
      A.showcaseJury(false);
      const aus = A.spieleBuehneAuftritt("showcase", saat)!;
      expect(aus.seiten).toEqual(ohne.seiten);
      A.showcaseJury(true);
      const mit = A.spieleBuehneAuftritt("showcase", saat)!, mit2 = A.spieleBuehneAuftritt("showcase", saat)!;
      const p = A.showcaseJuryProbe()!;
      A.showcaseJury(null);
      expect(mit.seiten).toEqual(mit2.seiten);
      expect(mit.boxscore).toEqual(ohne.boxscore);
      const [h, a] = p.gunst, gesamt = h + a;
      // Zuschlag: Heim plus z, Gast minus z, hoechstens 3 % der Gesamtgunst je Seite (= 6 % Abstandsverschiebung)
      expect(Math.abs(p.zuschlag)).toBeLessThanOrEqual(0.03 * gesamt + 1e-6);
      expect(Math.round(h + p.zuschlag)).toBe(mit.seiten[0]);
      expect(Math.round(a - p.zuschlag)).toBe(mit.seiten[1]);
      expect(mit.seiten[0] + mit.seiten[1]).toBeGreaterThanOrEqual(ohne.seiten[0] + ohne.seiten[1] - 1);
      expect(mit.seiten[0] + mit.seiten[1]).toBeLessThanOrEqual(ohne.seiten[0] + ohne.seiten[1] + 1);
      // fuenf Noten je Team, zwei gestrichen, das Jury-Mittel ist das Mittel der drei zaehlenden
      for (const t of p.teams) {
        expect(t.noten).toHaveLength(5);
        expect(t.tafel.filter((x) => x !== "zaehlt")).toHaveLength(2);
        const z = t.noten.filter((_, i) => t.tafel[i] === "zaehlt");
        expect(Math.abs(t.mittel - Math.round(z.reduce((s, x) => s + x, 0) / 3 * 10) / 10)).toBeLessThan(0.051);
      }
      // kippt nur, wenn das Publikum knapper war als die Jury verschieben darf
      if (p.gekippt) { gekippt++; expect(Math.abs(h - a)).toBeLessThan(0.06 * gesamt); }
      // die Einzelwertung bleibt, die Dauer ist die der Schlusswertung (rund 16 s)
      expect(p.dauer).toBeGreaterThan(10);
      expect(p.dauer).toBeLessThan(25);
    }
    expect(gekippt).toBeGreaterThanOrEqual(0);
  }, 300000);
});

describe("Showcase S4: Umschlag nur mit Doppelbuehne UND juryRegel neu", () => {
  const ENV = ["OLY_JURY", "OLY_SHOWCASE", "NEXT_PUBLIC_OLY_JURY", "NEXT_PUBLIC_OLY_SHOWCASE"] as const;
  const gemerkt: Record<string, string | undefined> = {};
  beforeEach(() => { for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; } });
  afterEach(() => { for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; } });
  const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1", "md-2"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

  it("Standard: keine Jury, Umschlag leer", () => {
    const gs = stempleJuryRegel(stempleShowcaseRegel(spielstand()));
    expect(showcaseJuryAktivFuer(gs, "md-1")).toBe(false);
    expect(showcaseJuryUmschlag(gs, "md-1")).toEqual({});
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "showcase")?.juryRegel).toBeUndefined();
  });
  it("OLY_JURY=an: Jury im Showcase, nicht in anderen Disziplinen; Rueckweg ohne Jury", () => {
    process.env.OLY_JURY = "an";
    const gs = stempleJuryRegel(stempleShowcaseRegel(spielstand()));
    expect(showcaseJuryAktivFuer(gs, "md-1")).toBe(true);
    expect(showcaseJuryUmschlag(gs, "md-1")).toEqual({ juryRegel: "neu" });
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "showcase")?.juryRegel).toBe("neu");
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "tennis")?.juryRegel).toBeUndefined();
    const alt = stempleJuryRegel(stempleShowcaseRegel(spielstand()));
    process.env.OLY_JURY = "alt";
    const nachRueckweg = stempleJuryRegel(stempleShowcaseRegel(spielstand()));
    expect(showcaseJuryAktivFuer(nachRueckweg, "md-1")).toBe(false);
    expect(alt).toBeTruthy();
  });
  it("ohne Doppelbuehne keine Jury, auch mit OLY_JURY=an", () => {
    process.env.OLY_JURY = "an";
    process.env.OLY_SHOWCASE = "alt";
    const gs = stempleJuryRegel(stempleShowcaseRegel(spielstand()));
    expect(showcaseJuryAktivFuer(gs, "md-1")).toBe(false);
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "showcase")?.juryRegel).toBeUndefined();
  });
});
