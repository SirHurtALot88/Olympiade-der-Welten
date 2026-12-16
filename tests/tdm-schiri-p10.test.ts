import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { SCHIRI_POOL_TDM, bewerteInteraktion, neuerSchiriZustand, waehleSchiri, type SchiriEreignis } from "@/lib/resolve/schiri-kern";

/**
 * SCHIRI IM TDM (P10, 15.12., docs/design/schiri-tdm-15-12.md): der Arena-Motor (`arena-engine/82-05`) fuehrt dieselben Urteile wie der Kern
 * `lib/resolve/schiri-kern.ts`, und die Strafen wirken ohne Punktabzug: Zeitstrafe = Pause mit Rueckkehr, Platzverweis = nie zurueck.
 * Umbau 15.12. (Chris): normale Rempler, Bloecke und Treffer werden NIE gepfiffen; gepfiffen wird nur Dreck, den die KI bewusst waehlt
 * (Spawn-Camping, Heiler von hinten, Gegner in die Falle stossen), nur bei echter Naehe. Ohne Schalter (`tdmSchiri`) bleibt das Gefecht das alte.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; art?: string; abstand?: number; strafe?: number; sx?: number; sy?: number; x?: number; y?: number; von?: number };
type Takt = { t: number; k: Array<{ x: number; y: number; raus: boolean }>; ereignisse: Ereignis[]; s?: { x: number; y: number; ex: number; ey: number } };
type Gefecht = {
  takte: Takt[];
  kaempfer: Array<{ idx: number; side: number; wert: number }>;
  start: { s?: { x: number; y: number } };
  schiri?: {
    id: string; name: string; figur: string;
    protokoll: Array<{ entscheidung: string; abstandM: number; grund: string | null; art: string }>;
    pfiffe: Array<{ typ: string; text: string | null; art: string }>;
    frei: Array<{ art: string; text: string }>;
    dreck: Array<{ t: number; art: string; wer: number; ziel: number; wagt: boolean; nutzen: number; risiko: number; score: number }>;
  };
};
type Arena = {
  tdmSchiri: (v: unknown) => unknown;
  tdmSchiriKern: (idx: number, ereignisse: unknown[], saat: number) => { schiri: Record<string, unknown>; urteile: Array<Record<string, unknown>>; waehle: number };
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefecht: Gefecht };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const SPIELE: Array<[number, number]> = [[1, 1], [4, 7], [0, 22], [3, 42], [2, 99]];
// Dreck ist selten (rund ein Fall je Spiel): fuer Aussagen ueber Haeufigkeit und Strafen mehr Gefechte.
const VIELE: Array<[number, number]> = Array.from({ length: 24 }, (_, i) => [i % 5, 100 + i * 7] as [number, number]);
const DRECK = ["camp", "heiler", "falle"];
const spiel = (A: Arena, f: number, saat: number) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;

// Die Texte des Ports haben Umlaute, der Kern schreibt ue/ae/oe: Vergleich ohne diesen Unterschied.
const ascii = (t: string) => t.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue");

describe("TDM Schiri (P10)", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Der Motor fuehrt dieselben Urteile wie der Kern (beide Schiris, viele Ereignisse)", () => {
    const arten = ["rempler", "treffer", "block", "camp", "heiler", "falle"];
    const persoenlichkeiten = ["draufgaenger", "opportunist", "duellant", "schleicher", "beschuetzer", "bollwerk"] as const;
    for (const [idx, figur] of SCHIRI_POOL_TDM.entries()) {
      const ereignisse: SchiriEreignis[] = [];
      for (let i = 0; i < 80; i += 1) {
        ereignisse.push({
          art: arten[i % arten.length]!,
          disziplinId: "tdm",
          zeitS: 2.5 * (1 + i),
          aktor: { id: String(i % 7), name: `A${i % 7}`, persoenlichkeit: persoenlichkeiten[i % 6]!, disziplin: 10 + ((i * 17) % 80) },
          ziel: { id: String((i + 3) % 7), name: `Z${(i + 3) % 7}` },
          abstandM: (i % 5) * 0.55,
          inRechnung: i % 11 !== 0,
          imBild: true,
          haerte: 0.1 + ((i * 37) % 70) / 100,
          beziehung: ((i * 13) % 200) - 100,
          schiriAbstandM: 2 + (i % 9) * 4,
          sicht: 0.4 + ((i * 7) % 60) / 100,
          zeitstrafeS: 15,
        });
      }
      const saat = 31 + idx;
      const kern: Array<Record<string, unknown>> = [];
      let z = neuerSchiriZustand();
      for (const e of ereignisse) {
        const r = bewerteInteraktion(figur, z, e, saat);
        z = r.zustand;
        kern.push({ entscheidung: r.entscheidung, foul: r.foul, zeitstrafeS: r.zeitstrafeS, vomPlatz: r.vomPlatz, symbol: r.anzeige?.symbol ?? null, text: r.anzeige?.art === "schiri-pfiff" ? r.anzeige.text : null });
      }
      const motor = A.tdmSchiriKern(idx, ereignisse, saat);
      expect(motor.schiri).toMatchObject({ id: figur.id, name: figur.name, typ: figur.typ, sehschaerfe: figur.sehschaerfe, schwellenVerschiebung: figur.schwellenVerschiebung, bestechlichkeit: figur.bestechlichkeit, figur: figur.figur });
      const aus = motor.urteile.map((u) => ({ entscheidung: u.entscheidung, foul: u.foul, zeitstrafeS: u.zeitstrafeS, vomPlatz: u.vomPlatz, symbol: u.symbol ?? null, text: u.text ? ascii(String(u.text)) : null }));
      expect(aus).toEqual(kern.map((k) => ({ ...k, text: k.text ? ascii(String(k.text)) : null })));
      expect(new Set(kern.map((k) => k.entscheidung)).size).toBeGreaterThan(3);
    }
    // Wer pfeift: dieselbe Wahl aus der Saat (Pool der Standfiguren)
    for (const saat of [1, 7, 22, 42, 99]) expect(A.tdmSchiriKern(0, [], saat).waehle).toBe(SCHIRI_POOL_TDM.indexOf(waehleSchiri({ saat, disziplinId: "tdm", spieltagId: "", pool: SCHIRI_POOL_TDM })));
  });

  it("Ohne Schalter rechnet das Gefecht wie vorher: kein Schiri, keine Foul-Ereignisse, kein Feld am Takt", () => {
    A.tdmSchiri(null);
    for (const [f, saat] of SPIELE) {
      const g = spiel(A, f, saat);
      expect(g.schiri).toBeUndefined();
      expect(g.takte.every((t) => t.s === undefined && t.ereignisse.every((e) => !e.typ.startsWith("foul")))).toBe(true);
    }
    A.tdmSchiri("aus");
    const aus = JSON.stringify(spiel(A, 1, 1).takte);
    A.tdmSchiri(null);
    expect(JSON.stringify(spiel(A, 1, 1).takte)).toBe(aus);
  });

  it("Normaler Kampf wird nie gepfiffen: kein Rempler, Block oder Treffer im Protokoll oder als Ereignis", () => {
    A.tdmSchiri("an");
    try {
      let kontakte = 0;
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        expect(g.schiri).toBeTruthy();
        for (const t of g.takte) for (const e of t.ereignisse) {
          if (e.typ === "rempler" || e.typ === "treffer" || e.typ === "daneben") kontakte += 1;
          if (e.typ.startsWith("foul")) expect(DRECK).toContain(e.art);
        }
        for (const p of g.schiri!.protokoll) expect(DRECK).toContain(p.art);
        for (const p of g.schiri!.pfiffe) expect(DRECK).toContain(p.art);
      }
      expect(kontakte).toBeGreaterThan(500);   // es wurde viel gekaempft, und trotzdem kein Pfiff dafuer
    } finally {
      A.tdmSchiri(null);
    }
  });

  it("Mit Schiri: ein Pfiff nur fuer Dreck bei echter Naehe (hoechstens 2,0 m), und er ist deterministisch", () => {
    A.tdmSchiri("an");
    try {
      let pfiffe = 0;
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        expect(g.start.s).toBeTruthy();
        for (const t of g.takte) {
          expect(t.s).toBeTruthy();
          for (const e of t.ereignisse) {
            if (!e.typ.startsWith("foul")) continue;
            pfiffe += 1;
            const a = t.k[e.wer!]!, z = t.k[e.ziel!]!;
            // Takt-Ende: Rundung der Ablage; beim Stoss in die Falle steht das Opfer danach bis zu 1 m weiter weg
            expect(Math.hypot(a.x - z.x, a.y - z.y) / 44).toBeLessThanOrEqual(2.0 + (e.art === "falle" ? 1.0 : 0) + 0.3);
            expect(e.abstand!).toBeLessThanOrEqual(2.0);   // die Naehe beim Urteil
            expect(DRECK).toContain(e.art);
            if (e.typ !== "foul-frei") for (const k of t.k) expect(Math.hypot(k.x - e.sx!, k.y - e.sy!)).toBeGreaterThan(40);   // der Schiri steht neben der Szene, nicht auf einer Figur
          }
        }
        for (const p of g.schiri!.protokoll) if (p.abstandM > 2.0) expect(p.entscheidung).toBe("keine-interaktion");
        if (f < 3) expect(JSON.stringify(spiel(A, f, saat).takte)).toBe(JSON.stringify(g.takte));   // dieselbe Saat, dasselbe Gefecht
      }
      expect(pfiffe).toBeGreaterThan(5);
    } finally {
      A.tdmSchiri(null);
    }
  });

  it("Die KI entscheidet bewusst: Nutzen gegen Risiko steht im Protokoll, sie verzichtet oft, ein blinder Schiri senkt das Risiko", () => {
    A.tdmSchiri("an");
    try {
      const je: Record<string, { risiko: number; n: number }> = {};
      let gewagt = 0, verzichtet = 0;
      const arten = new Set<string>();
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        for (const d of g.schiri!.dreck) {
          expect(DRECK).toContain(d.art);
          expect(Number.isFinite(d.nutzen) && Number.isFinite(d.risiko) && Number.isFinite(d.score)).toBe(true);
          if (d.wagt) { gewagt += 1; arten.add(d.art); } else verzichtet += 1;
          const j = (je[g.schiri!.name] ??= { risiko: 0, n: 0 }); j.risiko += d.risiko; j.n += 1;
        }
        // jeder gewagte Dreck ist ein Ereignis `dreck` mit Taeter und Opfer
        const gewagtJe = g.schiri!.dreck.filter((d) => d.wagt).length;
        const ereignisse = g.takte.reduce((s, t) => s + t.ereignisse.filter((e) => e.typ === "dreck").length, 0);
        expect(ereignisse).toBe(gewagtJe);
        // jedes Foul ist entweder ein Pfiff oder ein Hinweis „nicht gesehen“ (Schiri gesehen oder uebersehen)
        const foule = g.takte.reduce((s, t) => s + t.ereignisse.filter((e) => e.typ.startsWith("foul")).length, 0);
        expect(foule).toBe(g.schiri!.pfiffe.length + g.schiri!.frei.length);
        expect(g.schiri!.frei.length + g.schiri!.pfiffe.length).toBeLessThanOrEqual(gewagtJe);
      }
      expect(gewagt).toBeGreaterThan(5);
      expect(verzichtet).toBeGreaterThan(5);   // sie wagt nicht jede Gelegenheit
      expect(arten.size).toBeGreaterThanOrEqual(2);
      const okto = je["Okto Binde"], brando = je["Brando Bizeps"];
      expect(okto && brando).toBeTruthy();
      expect(okto!.risiko / okto!.n).toBeLessThan(brando!.risiko / brando!.n);   // der blinde Schiri sieht weniger: kleineres Risiko, mehr Dreck
    } finally {
      A.tdmSchiri(null);
    }
  });

  it("Stoss in die Falle: der Gestossene steht danach in der Ellipse, springt nicht darueber, der Schaden geht auf das Konto des Stoessers", () => {
    A.tdmSchiri("an");
    try {
      let stoesse = 0;
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        g.takte.forEach((t) => {
          for (const e of t.ereignisse) {
            if (e.typ !== "dreck" || e.art !== "falle") continue;
            stoesse += 1;
            expect(t.ereignisse.some((x) => x.typ === "falle-an")).toBe(true);   // nur im Ausloese-Takt
            expect(t.ereignisse.some((x) => x.typ === "falle-aus" && x.wer === e.ziel)).toBe(false);   // der Gestossene springt nicht
            const treffer = t.ereignisse.find((x) => x.typ === "falle" && x.ziel === e.ziel);
            if (treffer) {
              expect(treffer.von).toBe(e.wer);
              const k = t.k[e.ziel!]!;
              expect(((k.x - 620) / 84) ** 2 + ((k.y - 244) / 52) ** 2).toBeLessThanOrEqual(1.05);
            }
          }
        });
      }
      expect(stoesse).toBeGreaterThan(5);
    } finally {
      A.tdmSchiri(null);
    }
  });

  it("Uebersehener Dreck: nur der Hinweis „nicht gesehen“, keine Karte, keine Strafe", () => {
    A.tdmSchiri("an");
    try {
      let frei = 0;
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        const freiEreignisse = g.takte.flatMap((t) => t.ereignisse.filter((e) => e.typ === "foul-frei"));
        expect(freiEreignisse.length).toBe(g.schiri!.frei.length);
        for (const e of freiEreignisse) { expect(e.strafe).toBeUndefined(); expect(DRECK).toContain(e.art); }
        for (const x of g.schiri!.frei) expect(x.text).toContain("hat nichts gesehen");
        frei += freiEreignisse.length;
      }
      expect(frei).toBeGreaterThan(0);
    } finally {
      A.tdmSchiri(null);
    }
  });

  it("Zeitstrafe: raus ohne K.o., Rueckkehr am Tor nach der Strafe; Platzverweis: nie zurueck; kein negativer Wert (kein Punktabzug)", () => {
    A.tdmSchiri("an");
    try {
      let zeit = 0, gelb = 0;
      for (const [f, saat] of VIELE) {
        const g = spiel(A, f, saat);
        const kos = new Set<string>();
        g.takte.forEach((t, ti) => t.ereignisse.forEach((e) => { if (e.typ === "ko") kos.add(`${ti + 1}:${e.ziel}`); }));
        g.takte.forEach((t, ti) => {
          for (const e of t.ereignisse) {
            if (e.typ === "foul-gelb") gelb += 1;
            if (e.typ === "foul-zeit") {
              zeit += 1;
              expect(e.strafe).toBeGreaterThanOrEqual(1);
              const faellt = kos.has(`${ti + 1}:${e.wer}`);
              if (!faellt) {
                const folgt = g.takte.slice(ti + 1);
                const raus = folgt[0]?.k[e.wer!]?.raus;
                if (folgt.length) expect(raus).toBe(true);
              }
            }
            if (e.typ === "foul-rot") for (const spaeter of g.takte.slice(ti + 1)) for (const x of spaeter.ereignisse) if (x.typ === "rueckkehr") expect(x.wer).not.toBe(e.wer);
          }
        });
        for (const k of g.kaempfer) expect(k.wert).toBeGreaterThanOrEqual(0);
      }
      expect(zeit).toBeGreaterThan(0);
      expect(gelb).toBeGreaterThan(0);   // die Verwarnung ist die Regelstrafe, Zeit und Rot kommen erst bei Falle oder Wiederholung
    } finally {
      A.tdmSchiri(null);
    }
  });
});
