import { describe, expect, it } from "vitest";
import {
  SCHIRI_POOL,
  SCHIRI_ZEITSTRAFE_S_VORGABE,
  bewerteInteraktion,
  foulNeigung,
  neuerSchiriZustand,
  schiriNaheGrenzeM,
  schiriSpielerDarfSpielen,
  schiriWahrnehmung,
  schiriWurf,
  waehleSchiri,
  type SchiriCharakter,
  type SchiriEreignis,
} from "@/lib/resolve/schiri-kern";

const streng = SCHIRI_POOL.find((s) => s.typ === "streng")!;
const blind = SCHIRI_POOL.find((s) => s.typ === "blind")!;
const bestechlich = SCHIRI_POOL.find((s) => s.typ === "bestechlich")!;
const sehend: SchiriCharakter = { ...streng, id: "test-adler", name: "Adler", sehschaerfe: 1, schwellenVerschiebung: 0 };

function ereignis(teil: Partial<SchiriEreignis> = {}): SchiriEreignis {
  return {
    art: "tackle",
    disziplinId: "tdm",
    zeitS: 12,
    aktor: { id: "a", name: "Aki" },
    ziel: { id: "z", name: "Zora" },
    abstandM: 1.2,
    inRechnung: true,
    imBild: true,
    haerte: 0.45,
    schiriAbstandM: 4,
    ...teil,
  };
}

describe("schiri-kern: Naehe und echte Interaktion", () => {
  it("Naehegrenze: Zeitfahren 1,4 m, sonst 2,0 m", () => {
    expect(schiriNaheGrenzeM("zeitfahren")).toBe(1.4);
    expect(schiriNaheGrenzeM("zeitfahren-rundfahrt")).toBe(1.4);
    expect(schiriNaheGrenzeM("tdm")).toBe(2.0);
  });

  it("zu weit weg, nicht in Rechnung oder nicht im Bild: keine Interaktion, kein Foul, aber protokolliert", () => {
    const fern = bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ disziplinId: "zeitfahren", abstandM: 1.5 }));
    expect(fern.entscheidung).toBe("keine-interaktion");
    expect(fern.foul).toBe(false);
    expect(fern.anzeige).toBeNull();
    expect(fern.protokoll).toMatchObject({ aktorId: "a", zielId: "z", abstandM: 1.5, grund: "keine-naehe" });
    expect(fern.zustand.protokoll).toHaveLength(1);
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ inRechnung: false })).protokoll.grund).toBe("nicht-in-rechnung");
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ imBild: false })).protokoll.grund).toBe("nicht-im-bild");
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ abstandM: Number.NaN })).entscheidung).toBe("keine-interaktion");
  });

  it("genau an der Grenze zaehlt noch als Naehe", () => {
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ disziplinId: "zeitfahren", abstandM: 1.4 })).entscheidung).not.toBe("keine-interaktion");
  });
});

describe("schiri-kern: Foul-Neigung", () => {
  it("Persoenlichkeit: Draufgaenger hoeher als Bollwerk", () => {
    expect(foulNeigung({ id: "x", persoenlichkeit: "draufgaenger" })).toBeGreaterThan(foulNeigung({ id: "x", persoenlichkeit: "bollwerk" }));
  });

  it("Rivale erhoeht leicht, Freund senkt leicht, Disziplin wirkt", () => {
    const basis = foulNeigung({ id: "x" }, 0);
    expect(foulNeigung({ id: "x" }, -100)).toBeCloseTo(basis + 0.08, 6);
    expect(foulNeigung({ id: "x" }, 100)).toBeCloseTo(basis - 0.03, 6);
    expect(foulNeigung({ id: "x", disziplin: 0 })).toBeGreaterThan(foulNeigung({ id: "x", disziplin: 100 }));
  });

  it("Die Neigung bleibt leicht (unter 0,25 aufwaerts)", () => {
    expect(foulNeigung({ id: "x", persoenlichkeit: "draufgaenger", disziplin: 0 }, -100)).toBeLessThan(0.25);
  });

  it("Rivalitaet kippt eine Grenzaktion von sauber auf Verwarnung", () => {
    const e = ereignis({ haerte: 0.26, aktor: { id: "a", persoenlichkeit: "schleicher" } });
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), e).entscheidung).toBe("sauber");
    expect(bewerteInteraktion(sehend, neuerSchiriZustand(), { ...e, beziehung: -100 }).entscheidung).toBe("verwarnung");
  });
});

describe("schiri-kern: Wahrnehmung und Charaktere", () => {
  it("Abstand und Sicht senken die Wahrnehmung, Blinde sehen weniger", () => {
    const nah = schiriWahrnehmung(sehend, { schiriAbstandM: 3, sicht: 1 });
    expect(nah).toBe(1);
    expect(schiriWahrnehmung(sehend, { schiriAbstandM: 30, sicht: 1 })).toBeLessThan(nah);
    expect(schiriWahrnehmung(sehend, { schiriAbstandM: 3, sicht: 0.4 })).toBeCloseTo(0.4, 6);
    expect(schiriWahrnehmung(blind, { schiriAbstandM: 3, sicht: 1 })).toBeLessThan(schiriWahrnehmung(streng, { schiriAbstandM: 3, sicht: 1 }));
  });

  it("Bestechung wirkt nur bei bestechlichen Schiris", () => {
    const e = { schiriAbstandM: 3, sicht: 1, bestechung: 1 };
    expect(schiriWahrnehmung(bestechlich, e)).toBeLessThan(schiriWahrnehmung(bestechlich, { ...e, bestechung: 0 }) * 0.3);
    const unbestechlich = SCHIRI_POOL.find((s) => s.bestechlichkeit === 0 && s.typ === "streng")!;
    expect(schiriWahrnehmung(unbestechlich, e)).toBe(schiriWahrnehmung(unbestechlich, { ...e, bestechung: 0 }));
  });

  it("Ein blinder Schiri uebersieht ein Foul oft, ein strenger fast nie; uebersehen bleibt ein Foul", () => {
    let blindUebersehen = 0;
    let strengUebersehen = 0;
    const n = 200;
    for (let i = 0; i < n; i++) {
      const e = ereignis({ zeitS: i, haerte: 0.7, schiriAbstandM: 20 });
      const b = bewerteInteraktion(blind, neuerSchiriZustand(), e, 7);
      const s = bewerteInteraktion(streng, neuerSchiriZustand(), e, 7);
      if (b.entscheidung === "nicht-gesehen") {
        blindUebersehen++;
        expect(b.foul).toBe(true);
        expect(b.anzeige?.art).toBe("schiri-uebersehen");
        expect(b.vomPlatz).toBe(false);
      }
      if (s.entscheidung === "nicht-gesehen") strengUebersehen++;
    }
    expect(blindUebersehen).toBeGreaterThan(strengUebersehen + n * 0.2);
  });

  it("Einsatzliste: deterministisch, deckt mehrere Typen ab, Pool-Ersatz moeglich", () => {
    const a = waehleSchiri({ saat: 1, disziplinId: "tdm", spieltagId: "md-1" });
    expect(waehleSchiri({ saat: 1, disziplinId: "tdm", spieltagId: "md-1" })).toBe(a);
    const typen = new Set<string>();
    for (let i = 0; i < 80; i++) typen.add(waehleSchiri({ saat: i, disziplinId: "tdm", spieltagId: `md-${i}` }).typ);
    expect(typen.size).toBeGreaterThanOrEqual(3);
    expect(waehleSchiri({ saat: 1, disziplinId: "tdm", pool: [blind] })).toBe(blind);
  });

  it("Zufall ist deterministisch und liegt in [0,1)", () => {
    expect(schiriWurf(3, "x")).toBe(schiriWurf(3, "x"));
    expect(schiriWurf(3, "x")).not.toBe(schiriWurf(3, "y"));
    for (let i = 0; i < 100; i++) {
      const w = schiriWurf(i, "k");
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThan(1);
    }
  });
});

describe("schiri-kern: Strafen, Eskalation, kein Punktabzug", () => {
  it("Leichte Aktion ist sauber, mittlere Verwarnung, harte Zeitstrafe, brutale Platzverweis", () => {
    const z = neuerSchiriZustand();
    expect(bewerteInteraktion(sehend, z, ereignis({ haerte: 0.1 })).entscheidung).toBe("sauber");
    expect(bewerteInteraktion(sehend, z, ereignis({ haerte: 0.4 })).entscheidung).toBe("verwarnung");
    const zeit = bewerteInteraktion(sehend, z, ereignis({ haerte: 0.62 }));
    expect(zeit.entscheidung).toBe("zeitstrafe");
    expect(zeit.zeitstrafeS).toBe(SCHIRI_ZEITSTRAFE_S_VORGABE);
    expect(bewerteInteraktion(sehend, z, ereignis({ haerte: 0.62, zeitstrafeS: 10 })).zeitstrafeS).toBe(10);
    const rot = bewerteInteraktion(sehend, z, ereignis({ haerte: 0.9 }));
    expect(rot.entscheidung).toBe("platzverweis");
    expect(rot.vomPlatz).toBe(true);
    expect(schiriSpielerDarfSpielen(rot.zustand, "a")).toBe(false);
    expect(schiriSpielerDarfSpielen(rot.zustand, "z")).toBe(true);
  });

  it("Wiederholung eskaliert: zweite Verwarnung wird Zeitstrafe, zweite Zeitstrafe Platzverweis", () => {
    let z = neuerSchiriZustand();
    const e = ereignis({ haerte: 0.4 });
    const r1 = bewerteInteraktion(sehend, z, e);
    z = r1.zustand;
    expect(r1.entscheidung).toBe("verwarnung");
    const r2 = bewerteInteraktion(sehend, z, { ...e, zeitS: 20 });
    z = r2.zustand;
    expect(r2.entscheidung).toBe("zeitstrafe");
    const r3 = bewerteInteraktion(sehend, z, { ...e, zeitS: 40, haerte: 0.62 });
    expect(r3.entscheidung).toBe("platzverweis");
    expect(z.stand.a).toEqual({ verwarnungen: 1, zeitstrafen: 1, platzverweis: false });
    expect(r3.zustand.stand.a?.platzverweis).toBe(true);
  });

  it("Strenger pfeift frueher als ein ausgewogener bei gleicher Aktion", () => {
    const e = ereignis({ haerte: 0.26 });
    const ausgewogen = SCHIRI_POOL.find((s) => s.typ === "ausgewogen")!;
    expect(bewerteInteraktion({ ...ausgewogen, sehschaerfe: 1 }, neuerSchiriZustand(), e).entscheidung).toBe("sauber");
    expect(bewerteInteraktion({ ...streng, sehschaerfe: 1 }, neuerSchiriZustand(), e).entscheidung).toBe("verwarnung");
  });

  it("Kein Punktabzug, nie, in keinem Urteil", () => {
    for (const haerte of [0, 0.3, 0.5, 0.7, 0.95]) {
      expect(bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ haerte })).punktabzug).toBe(0);
    }
  });

  it("Der Zustand wird nie veraendert (rein), das Protokoll waechst je Aufruf um einen Eintrag", () => {
    const z = neuerSchiriZustand();
    const r = bewerteInteraktion(sehend, z, ereignis());
    expect(z.protokoll).toHaveLength(0);
    expect(Object.keys(z.stand)).toHaveLength(0);
    expect(r.zustand.protokoll).toEqual([r.protokoll]);
    expect(r.protokoll).toMatchObject({ aktorId: "a", zielId: "z", abstandM: 1.2, schiriId: "test-adler" });
  });

  it("Anzeige: Akteur und Ziel gemeinsam im Bild, Kamera haelt drauf, deutscher Text mit Namen", () => {
    const r = bewerteInteraktion(sehend, neuerSchiriZustand(), ereignis({ haerte: 0.62 }));
    expect(r.anzeige).toMatchObject({ art: "schiri-pfiff", symbol: "zeit", kameraZeigt: ["a", "z"], zeitstrafeS: 30 });
    expect(r.anzeige!.kameraHaltS).toBeGreaterThan(0);
    expect(r.anzeige!.text).toContain("Aki");
  });

  it("Gleiches Ereignis, gleiche Saat: gleiches Urteil", () => {
    const e = ereignis({ haerte: 0.7, schiriAbstandM: 25 });
    expect(bewerteInteraktion(blind, neuerSchiriZustand(), e, 11)).toEqual(bewerteInteraktion(blind, neuerSchiriZustand(), e, 11));
  });
});
