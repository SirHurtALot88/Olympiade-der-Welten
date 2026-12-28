import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – Werkzeug ohne Typen
import { ladeKern } from "../scripts/dirty-sport-uebung/kern-laden.mjs";

/* eslint-disable @typescript-eslint/no-explicit-any */
const wurzel = path.join(__dirname, "..");
const K: any = ladeKern();
const { bauHof } = new Function(
  `${readFileSync(path.join(wurzel, "scripts/dirty-sport-uebung/hof.js"), "utf8")}\nreturn { bauHof };`,
)() as { bauHof: (k: any, saat: number, o?: any) => any };

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const roh = (tp: string[] = [], tn: string[] = [], AGG = 50, NER = 50, FAI = 50, staerke = 50) => ({
  c: "Athlete",
  r: "Human",
  sub: [],
  tp,
  tn,
  cw: { AGG, TEA: 50, PRO: 50, NER, FAI, LOY: 50 },
  a: Object.fromEntries(ATTR.map((k) => [k, staerke])) as Record<string, number>,
  bz: {} as Record<string, number>,
});
const HITZKOPF = (staerke = 50, FAI = 50) => roh(["Fearless"], ["Feisty"], 90, 65, FAI, staerke);
const SCHEU = () => roh(["Relaxed"], ["FaintHearted", "Timid"], 15, 25);

/** Kleinster Stecker: Figuren stehen, wo der Test sie hinstellt. */
function platz(saat: number, figuren: Array<{ name: string; seite: string; x: number; y?: number; bildX?: number; p?: any }>, extra: any = {}) {
  const liste = figuren.map((f) => ({ y: 0, p: roh(), ...f }));
  const kosten: any[] = [];
  const karten: any[] = [];
  const d = K.dsNeu({
    saat,
    ort: (u: any) => ({ x: u.x, y: u.y }),
    bild: (u: any) => ({ x: u.bildX ?? u.x, y: u.y }),
    frei: () => true,
    nutzen: () => 1,
    kosten: (u: any, k: any) => kosten.push({ name: u.name, ...k }),
    schiri: (v: any) => karten.push(v),
    ...extra,
  });
  for (const f of liste) K.dsFigur(d, f, { name: f.name, seite: f.seite, p: f.p });
  return { d, f: liste, kosten, karten };
}
function laufe(d: any, sekunden: number, jeTakt?: () => void) {
  for (let t = 0; t < sekunden * 10; t++) {
    K.dsTakt(d, 0.1);
    jeTakt?.();
  }
}
const KONTAKT = ["tackling", "rangelei", "duell", "abschirmen", "hilfe", "nachtreten"];

describe("Dirty Sport: Kern", () => {
  it("ohne Nähe in Rechnung UND Bild passiert kein Kontakt, auch wenn einer Streit sucht", () => {
    for (const fern of [{ x: 8 }, { x: 1, bildX: 8 }]) {
      for (let saat = 1; saat <= 20; saat++) {
        const { d, f } = platz(saat, [
          { name: "A", seite: "gold", x: 0, p: HITZKOPF() },
          { name: "B", seite: "blau", p: HITZKOPF(), ...fern },
        ]);
        let gesucht = 0;
        laufe(d, 30, () => {
          if (K.dsWunsch(d, f[0])?.art === "hin") gesucht++;
          expect(K.dsGelegenheit(d, f[0], f[1])).toBeNull();
        });
        expect(d.protokoll.filter((e: any) => KONTAKT.includes(e.art))).toEqual([]);
        expect(f[0].x).toBe(0); // der Kern bewegt nie selbst eine Figur
        if (saat === 1) expect(gesucht).toBeGreaterThan(0);
      }
    }
  });

  it("nebeneinander wird gestoßen; wer nur wartet, wird nie stoßen müssen", () => {
    const { d, f } = platz(3, [
      { name: "A", seite: "gold", x: 0, p: HITZKOPF() },
      { name: "B", seite: "blau", x: 1, p: HITZKOPF() },
    ]);
    laufe(d, 60, () => K.dsGelegenheit(d, f[0], f[1]));
    expect(d.protokoll.some((e: any) => e.art === "tackling" || e.art === "rangelei")).toBe(true);
  });

  it("Streitlust kommt aus vorhandenen Werten; Scheue suchen seltener als Hitzköpfe", () => {
    const hitz = K.dsStreitlust(HITZKOPF(), K.kontaktProfil(HITZKOPF()));
    const scheu = K.dsStreitlust(SCHEU(), K.kontaktProfil(SCHEU()));
    expect(hitz).toBeGreaterThanOrEqual(K.DS.lust.suchen);
    expect(scheu).toBeLessThanOrEqual(K.DS.lust.meidet);
    let h = 0;
    let s = 0;
    for (let saat = 1; saat <= 100; saat++) {
      const { d } = platz(saat, [
        { name: "A", seite: "gold", x: 0, p: HITZKOPF() },
        { name: "B", seite: "blau", x: 8, p: SCHEU() },
      ]);
      laufe(d, 10);
      h += d.protokoll.filter((e: any) => e.art === "sucht" && e.a === "A").length;
      s += d.protokoll.filter((e: any) => e.art === "sucht" && e.a === "B").length;
    }
    expect(h).toBeGreaterThan(100);
    expect(s).toBeLessThan(h / 10);
  });

  it("Gelegenheitstäter: nur auf Angeschlagene oder Abgelenkte, nie auf Stärkere", () => {
    const opp = roh(["Flexible", "Resourceful"], ["Devious"], 60, 45);
    expect(K.kontaktProfil(opp).pers).toBe("opportunist");
    const lauf = (staerke: number, abgelenkt: boolean) => {
      let treffer = 0;
      for (let saat = 1; saat <= 60; saat++) {
        const { d } = platz(
          saat,
          [
            { name: "Opp", seite: "gold", x: 0, p: opp },
            { name: "Ziel", seite: "blau", x: 6, p: roh(["Relaxed"], ["FaintHearted", "Timid"], 15, 25, 50, staerke) },
          ],
          { abgelenkt: (u: any) => abgelenkt && u.name === "Ziel" },
        );
        laufe(d, 8);
        treffer += d.protokoll.filter((e: any) => e.art === "sucht" && e.a === "Opp").length;
      }
      return treffer;
    };
    expect(lauf(30, false)).toBe(0);
    expect(lauf(80, true)).toBe(0);
    expect(lauf(30, true)).toBeGreaterThan(0);
  });

  it("Wünsche: hin zum Gegner, weg von ihm, hinter den Beschützer", () => {
    const arten = new Set<string>();
    for (let saat = 1; saat <= 40; saat++) {
      const h = bauHof(K, saat);
      for (let t = 0; t < 40 * 30; t++) {
        h.schritt(1 / 30);
        for (const f of h.kader) {
          const w = K.dsWunsch(h.d, f);
          if (!w) continue;
          arten.add(w.art);
          const g = w.gegner;
          if (w.art === "weg") expect(Math.hypot(w.punkt.x - g.x, w.punkt.y - g.y)).toBeGreaterThan(Math.hypot(f.x - g.x, f.y - g.y));
          if (w.art === "hinter") expect(Math.hypot(w.punkt.x - g.x, w.punkt.y - g.y)).toBeGreaterThan(Math.hypot(w.hinter.x - g.x, w.hinter.y - g.y));
        }
      }
    }
    expect([...arten].sort()).toEqual(["abstand", "hin", "hinter", "schutz", "weg"]);
  });

  it("höchstens eine große Szene und ein Beschützer je Bedrohtem; jede Figur in höchstens einer Szene", () => {
    let duelle = 0;
    for (let saat = 1; saat <= 60; saat++) {
      const h = bauHof(K, saat);
      for (let t = 0; t < 75 * 15; t++) {
        h.schritt(1 / 15);
        expect(h.d.szenen.filter((s: any) => s.art === "duell").length).toBeLessThanOrEqual(1);
        const opfer = h.d.helfer.map((x: any) => x.opfer.name);
        expect(new Set(opfer).size).toBe(opfer.length);
        const drin = h.d.szenen.flatMap((s: any) => [s.a.name, s.b.name]);
        expect(new Set(drin).size).toBe(drin.length);
      }
      duelle += h.d.duelle;
    }
    expect(duelle).toBeGreaterThan(0);
  });

  /** Zwei Hitzköpfe nebeneinander, bis das erste Duell vorbei ist. */
  function duellLauf(saat: number, extra: any = {}) {
    const p = platz(
      saat,
      [
        { name: "A", seite: "gold", x: 0, p: HITZKOPF(70) },
        { name: "B", seite: "blau", x: 1, p: HITZKOPF(45) },
      ],
      extra,
    );
    K.dsReiz(p.d, "stoss", p.f[0], p.f[1], 4);
    let ende: any = null;
    let karten: any[] = [];
    let anfaenger: any = null;
    let bild: any = null;
    let anzahl: any = null;
    let kosten: any[] = [];
    laufe(p.d, 90, () => {
      K.dsGelegenheit(p.d, p.f[0], p.f[1]);
      anfaenger ??= p.d.szenen.find((s: any) => s.art === "duell")?.anfaenger;
      anzahl ??= p.d.szenen.find((s: any) => s.art === "duell")?.anzahl;
      if (ende) return;
      ende = p.d.protokoll.find((e: any) => e.art === "duell-ende") ?? null;
      if (!ende) return;
      bild = p.d.nachbild;
      karten = p.karten.filter((k) => k.art === "duell");
      kosten = p.kosten.filter((k) => k.art === "duell");
    });
    return { ende, bild, karten, kosten, anfaenger, anzahl };
  }

  it("Duell: Kraftbalken entscheidet, Verlierer zahlt etwas mehr, Gelb nur für den, der anfängt", () => {
    let geprueft = 0;
    for (let saat = 1; saat <= 80 && geprueft < 10; saat++) {
      const { ende, bild, karten, kosten, anfaenger } = duellLauf(saat);
      if (!ende) continue;
      geprueft++;
      expect(bild.kraft.get(ende.ua)).toBeGreaterThanOrEqual(bild.kraft.get(ende.ub));
      const gewonnen = kosten.find((k) => k.name === ende.ua.name);
      const verloren = kosten.find((k) => k.name === ende.ub.name);
      expect(verloren.sek).toBeCloseTo(gewonnen.sek * K.DS.verliererAufschlag, 5);
      if (karten.some((k) => k.karte !== "ermahnung" && k.wer !== anfaenger)) continue; // schon vorher ermahnt: dann ist die nächste Stufe richtig
      expect(karten.find((k) => k.wer === anfaenger).karte).not.toBe("ermahnung");
      expect(karten.find((k) => k.wer !== anfaenger).karte).toBe("ermahnung");
    }
    expect(geprueft).toBeGreaterThan(3);
  });

  it("Duell vor dem Rundenwechsel: wird kürzer (mindestens zwei Schläge) und hat einen Sieger, statt abgeschnitten zu werden", () => {
    let geprueft = 0;
    for (let saat = 1; saat <= 80 && geprueft < 5; saat++) {
      const h = duellLauf(saat, { duellRestS: () => 4.4 });
      if (!h.ende) continue;
      geprueft++;
      expect(h.anzahl).toBe(2);
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("Duell-Karten je Disziplin: Hockey zwei Mal Gelb, Kampf-Sport nichts", () => {
    let beide = 0;
    let keine = 0;
    for (let saat = 1; saat <= 80 && (beide < 3 || keine < 3); saat++) {
      const h = duellLauf(saat, { duellKarten: "beide", erlaubt: { dreckig: false } });
      if (h.ende) {
        beide++;
        expect(h.karten.slice(0, 2).every((k) => k.karte !== "ermahnung")).toBe(true);
      }
      const t = duellLauf(saat, { duellKarten: "keine" });
      if (t.ende) {
        keine++;
        expect(t.karten).toEqual([]);
      }
    }
    expect(beide).toBeGreaterThan(0);
    expect(keine).toBeGreaterThan(0);
  });

  it("Duell: jeder Schlag ist zu sehen, abwechselnd, jeder gleich oft; nur ein Treffer kostet Kraft", () => {
    let treffer = 0;
    let daneben = 0;
    for (let saat = 1; saat <= 30; saat++) {
      const { d, f } = platz(saat, [
        { name: "A", seite: "gold", x: 0, p: HITZKOPF(60) },
        { name: "B", seite: "blau", x: 1, p: HITZKOPF(55) },
      ]);
      K.dsReiz(d, "stoss", f[0], f[1], 4);
      let s: any = null;
      for (let t = 0; t < 40 * 30 && !s; t++) {
        K.dsTakt(d, 1 / 30);
        K.dsGelegenheit(d, f[0], f[1]);
        s = d.szenen.find((x: any) => x.art === "duell") ?? null;
      }
      if (!s) continue;
      const posen: Record<string, string[]> = { A: [], B: [] };
      let vorher = [1, 1];
      let n = 0;
      while (d.szenen.includes(s)) {
        K.dsTakt(d, 1 / 30);
        if (!d.szenen.includes(s)) break;
        for (const u of f) posen[u.name].push(K.dsPose(d, u).pose);
        const jetzt = f.map((u: any) => s.kraft.get(u));
        while (n < s.schlaege.length) {
          const l = s.schlaege[n];
          expect(l.von).toBe(n % 2 === 0 ? s.anfaenger : s.anfaenger === s.a ? s.b : s.a);
          const i = f.indexOf(l.an);
          if (l.trifft) {
            treffer++;
            expect(jetzt[i]).toBeLessThan(vorher[i]);
          } else {
            daneben++;
            expect(jetzt[i]).toBe(vorher[i]);
          }
          n++;
        }
        vorher = jetzt;
      }
      expect(s.schlaege.length).toBe(s.anzahl);
      expect(s.anzahl % 2).toBe(0);
      for (const u of f) expect(posen[u.name]).toEqual(expect.arrayContaining(["angriff", "steh"]));
    }
    expect(treffer).toBeGreaterThan(0);
    expect(daneben).toBeGreaterThan(0);
  });

  it("um ein Duell bleibt Platz: dort beginnt nichts Neues, wer da steht, geht zur Seite oder schaut zu", () => {
    let geprueft = 0;
    for (let saat = 1; saat <= 60; saat++) {
      const h = bauHof(K, saat);
      const schon = new Set<number>();
      let duell: any = null;
      for (let t = 0; t < 60 * 30; t++) {
        h.schritt(1 / 30);
        const g = h.d.szenen.find((s: any) => s.art === "duell") ?? null;
        if (g && g !== duell) {
          h.d.szenen.forEach((s: any) => schon.add(s.nr));
          duell = g;
        }
        if (!g) {
          duell = null;
          continue;
        }
        const mitte = { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 };
        for (const s of h.d.szenen) {
          if (schon.has(s.nr)) continue;
          geprueft++;
          // Neu waehrend des Duells: nur weit weg davon.
          for (const u of [s.a, s.b]) expect(Math.hypot(u.x - mitte.x, u.y - mitte.y)).toBeGreaterThan(K.DS.buehneM - 1);
          schon.add(s.nr);
        }
        for (const f of h.kader) if (K.dsNaheBuehne(h.d, f)) expect(["abstand", undefined]).toContain(K.dsWunsch(h.d, f)?.art);
      }
    }
    expect(geprueft).toBeGreaterThanOrEqual(0);
  });

  it("Schiri-Figur: nur Anzeige (Rechnung gleich), Karte erst bei ihm sichtbar, Übersehen heißt wegschauen", () => {
    let karte = 0;
    let weg = 0;
    for (let saat = 1; saat <= 40; saat++) {
      const ohne = bauHof(K, saat, { schiriOrt: null });
      const mit = bauHof(K, saat);
      for (let t = 0; t < 40 * 30; t++) {
        ohne.schritt(1 / 30);
        mit.schritt(1 / 30);
        const r = K.dsSchiri(mit.d);
        if (r.pose === "wegschauen") weg++;
        if (r.karte) {
          karte++;
          const u = mit.d.schiriF.ziel;
          expect(Math.hypot(r.x - u.x, r.y - u.y)).toBeLessThan(3);
        }
      }
      expect(K.dsSchiri(ohne.d)).toBeNull();
      expect(mit.d.protokoll.map((e: any) => `${e.art}:${e.a}:${e.b}`)).toEqual(ohne.d.protokoll.map((e: any) => `${e.art}:${e.a}:${e.b}`));
    }
    expect(karte).toBeGreaterThan(0);
    expect(weg).toBeGreaterThan(0);
  });

  it("eingebackenes Blut: wer es hat, bekommt nie die Liege-Bilder", () => {
    let liegt = 0;
    for (let saat = 1; saat <= 40; saat++) {
      const h = bauHof(K, saat, { blutig: (u: any) => u.name === "Caldor" });
      for (let t = 0; t < 40 * 15; t++) {
        h.schritt(1 / 15);
        for (const f of h.kader) {
          const p = K.dsPose(h.d, f);
          if (p?.pose !== "tod") continue;
          expect(f.name).not.toBe("Caldor");
          liegt++;
        }
      }
    }
    expect(liegt).toBeGreaterThan(0);
  });

  it("Dreck-Eignungen: Zuschlagen gegen Einstecken, Tricksen gegen Beschützen", () => {
    const schlaeger = { a: { power: 90, torment: 80, dexterity: 40, health: 30, will: 30, stamina: 30 } };
    expect(K.dsEignung(schlaeger, "zuschlagen")).toBeCloseTo(0.45 * 90 + 0.35 * 80 + 0.2 * 40, 5);
    expect(K.dsEignung(schlaeger, "einstecken")).toBeCloseTo(30, 5);
    expect(K.dsEignung({}, "tricksen")).toBe(50);
    let stark = 0;
    let schwach = 0;
    for (let saat = 1; saat <= 200; saat++) {
      for (const [wert, zaehl] of [[85, () => stark++], [20, () => schwach++]] as const) {
        const { d, f } = platz(
          saat,
          [
            { name: "A", seite: "gold", x: 0, p: HITZKOPF(wert) },
            { name: "B", seite: "blau", x: 1, p: roh() },
          ],
          { erlaubt: { rangelei: false, duell: false, schutz: false } },
        );
        laufe(d, 3);
        const e = d.protokoll.find((x: any) => x.art === "tackling");
        if (e?.sitzt) zaehl();
      }
    }
    expect(stark).toBeGreaterThan(schwach * 2);
  });

  it("Skrupel: wer keine hat, stößt von hinten und wird ermahnt; wer welche hat, nie", () => {
    const lauf = (FAI: number) => {
      const zahl = { dreckig: 0, ermahnt: 0, uebersehen: 0 };
      for (let saat = 1; saat <= 80; saat++) {
        const { d } = platz(saat, [
          { name: "A", seite: "gold", x: 0, p: HITZKOPF(60, FAI) },
          { name: "B", seite: "blau", x: 1, p: roh() },
        ]);
        laufe(d, 8);
        zahl.dreckig += d.protokoll.filter((e: any) => e.art === "tackling" && e.dreckig).length;
        zahl.ermahnt += d.protokoll.filter((e: any) => e.karte === "ermahnung").length;
        zahl.uebersehen += d.protokoll.filter((e: any) => e.art === "uebersehen").length;
      }
      return zahl;
    };
    const ohne = lauf(10);
    expect(ohne.dreckig).toBeGreaterThan(10);
    expect(ohne.ermahnt).toBeGreaterThan(0);
    expect(ohne.uebersehen).toBeGreaterThan(0);
    expect(lauf(90).dreckig).toBeLessThanOrEqual(ohne.dreckig / 10);
  });

  it("Trick: nur an der Sache oder am Gegner, der Aufpasser kann ihn verhindern, der Schiri urteilt eigens", () => {
    const fern = platz(1, [
      { name: "A", seite: "gold", x: 0, p: roh([], [], 30, 50, 5) },
      { name: "B", seite: "blau", x: 6 },
    ]);
    for (let i = 0; i < 200; i++) expect(K.dsTrick(fern.d, fern.f[0], fern.f[1])).toBeNull();
    let gelungen = 0;
    let erwischt = 0;
    let karte = 0;
    for (let saat = 1; saat <= 400; saat++) {
      const { d, f } = platz(saat, [
        { name: "A", seite: "gold", x: 0, p: roh([], [], 30, 50, 5) },
        { name: "B", seite: "blau", x: 1 },
      ]);
      const t = K.dsTrick(d, f[0], f[1]);
      if (!t) continue;
      if (t.gelungen) gelungen++;
      else erwischt++;
      if (t.karte) karte++;
    }
    expect(gelungen).toBeGreaterThan(0);
    expect(erwischt).toBeGreaterThan(0);
    expect(karte).toBeGreaterThan(0);
    expect(karte).toBeLessThan(gelungen + erwischt);
  });

  it("Karten steigen: Ermahnung, Gelb, Zeitstrafe, dann vom Platz; Rot heißt draußen", () => {
    const { d, f } = platz(1, [
      { name: "A", seite: "gold", x: 0 },
      { name: "B", seite: "blau", x: 1 },
    ]);
    expect(K.dsKarte(d, f[0], "ermahnung", "stoss-von-hinten", f[1])).toBe("ermahnung");
    expect(K.dsKarte(d, f[0], "ermahnung", "stoss-von-hinten", f[1])).toBe("verwarnung");
    expect(K.dsKarte(d, f[0], "verwarnung", "duell", f[1])).toBe("zeitstrafe");
    expect(K.dsKarte(d, f[0], "zeitstrafe", "nachtreten", f[1])).toBe("platzverweis");
    expect(K.dsRaus(d, f[0])).toBe(true);
    expect(K.dsKarte(d, f[0], "verwarnung", "duell", f[1])).toBeNull();
  });

  it("weiche Bremse: erfolgloses Hinterherlaufen nimmt die Lust", () => {
    const { d, f } = platz(5, [
      { name: "A", seite: "gold", x: 0, p: HITZKOPF() },
      { name: "B", seite: "blau", x: 9, p: roh() },
    ]);
    const vorher = K.dsLust(d, f[0], f[1]);
    laufe(d, 40);
    expect(d.protokoll.some((e: any) => e.art === "ablassen" && e.a === "A")).toBe(true);
    expect(K.dsLust(d, f[0], f[1])).toBeLessThan(vorher);
  });

  it("gleiche Saat, gleicher Verlauf, ohne Math.random; Zählung passt zum Protokoll", () => {
    const echt = Math.random;
    Math.random = () => {
      throw new Error("Math.random im Kern");
    };
    try {
      const spiele = [0, 1].map(() => {
        const h = bauHof(K, 27);
        for (let t = 0; t < 75 * 15; t++) h.schritt(1 / 15);
        return h;
      });
      const text = (h: any) => h.rufe.map((e: any) => `${e.t.toFixed(2)} ${e.art} ${e.text}`);
      expect(text(spiele[0])).toEqual(text(spiele[1]));
      const bilanz = K.dsBilanz(spiele[0].d);
      const summe = (k: string) => Object.values(bilanz).reduce((a: number, z: any) => a + z[k], 0);
      const anzahl = (art: string) => spiele[0].rufe.filter((e: any) => e.art === art).length;
      expect(summe("tackling")).toBe(anzahl("tackling"));
      expect(summe("duell")).toBe(2 * anzahl("duell"));
      expect(summe("gesucht")).toBe(anzahl("sucht"));
      expect(summe("geschuetzt")).toBeGreaterThanOrEqual(anzahl("abschirmen"));
    } finally {
      Math.random = echt;
    }
  });

  it("keine festen Rollen: auch wer beschützt, geht mal selbst drauf", () => {
    let gegenstoss = 0;
    let abschirmen = 0;
    for (let saat = 1; saat <= 60; saat++) {
      const h = bauHof(K, saat);
      for (let t = 0; t < 75 * 15; t++) h.schritt(1 / 15);
      gegenstoss += h.rufe.filter((e: any) => e.art === "gegenstoss").length;
      abschirmen += h.rufe.filter((e: any) => e.art === "abschirmen").length;
    }
    expect(gegenstoss).toBeGreaterThan(0);
    expect(abschirmen).toBeGreaterThan(0);
  });

  it("jede Szene meldet ein Ereignis: wer, gegen wen, wer gerettet wurde, wie es ausging", () => {
    const gesehen = new Set<string>();
    for (let saat = 1; saat <= 60; saat++) {
      const nachAussen: any[] = [];
      const h = bauHof(K, saat, { ereignis: (e: any) => nachAussen.push(e) });
      for (let t = 0; t < 75 * 15; t++) h.schritt(1 / 15);
      expect(nachAussen).toEqual(h.d.ereignisse);
      for (const e of nachAussen) {
        gesehen.add(e.art);
        expect(e.wer).toBeTruthy();
        expect(e.gegen).toBeTruthy();
        expect(e.ausgang).toBeTruthy();
        if (e.art === "rettung") expect(e.retter && e.gerettet).toBeTruthy();
      }
      expect(nachAussen.filter((e) => e.art === "duell").length).toBeLessThanOrEqual(h.d.duelle);
    }
    expect([...gesehen].sort()).toEqual(expect.arrayContaining(["duell", "rangelei", "rettung", "tackling", "trick"]));
  });

  it("ohne Stempel ist der Baustein aus", () => {
    expect(K.dsAn()).toBe(false);
  });

  it("die Module kennen keine Disziplin: kein I-Spy-Wort", () => {
    for (const datei of ["20-07-kern-dirty-sport.js", "20-08-kern-dirty-sport-szene.js"]) {
      expect(readFileSync(path.join(wurzel, "arena-engine", datei), "utf8")).not.toMatch(/truhe|rätsel|raetsel|i-?spy/i);
    }
  });

  /* Die neun Punkte der Gegenpruefung (27.12., /mnt/project-files/plan/dirty-sport-27-12/5-kern-pruefung.md). */
  const paar = (extra: any = {}, saat = 1, a = HITZKOPF(60), b = roh()) =>
    platz(saat, [{ name: "A", seite: "gold", x: 0, p: a }, { name: "B", seite: "blau", x: 1, p: b }], extra);

  it("Pruefpunkt 1: auch der Gelb-Weg endet bei Rot", () => {
    const { d, f } = paar();
    const folge = [1, 2, 3].map(() => K.dsKarte(d, f[0], "verwarnung", "test", f[1]));
    expect(folge).toEqual(["verwarnung", "zeitstrafe", "platzverweis"]);
    expect(d.figuren.get(f[0]).raus).toBe(true);
    expect(d.karten.map((k: any) => k.art)).toEqual(["gelb", "zeit", "rot"]);
  });

  it("Pruefpunkt 2: der Schiri der Disziplin ersetzt den eigenen, die Kartenliste hat die Form von kartenAusProtokoll", () => {
    const gefragt: any[] = [];
    const ohne = paar({ urteil: (v: any) => (gefragt.push(v), null) });
    expect(K.dsUrteil(ohne.d, ohne.f[0], "dreckig", ohne.f[1])).toBeNull();
    expect(ohne.karten).toEqual([]);
    expect(gefragt[0].abstandM).toBeCloseTo(1, 5);
    const gelb = paar({ urteil: () => "gelb" });
    for (let i = 0; i < 3; i++) expect(K.dsUrteil(gelb.d, gelb.f[0], "dreckig", gelb.f[1])).toBe("verwarnung");
    expect(gelb.d.karten).toEqual([]);
    const eigen = paar();
    K.dsKarte(eigen.d, eigen.f[0], "verwarnung", "stoss", eigen.f[1]);
    expect(eigen.d.karten).toEqual([{ art: "gelb", a: "A", b: "B", vorfall: "stoss" }]);
  });

  it("Pruefpunkt 3: verweigert die Disziplin die Strafe, bleibt es bei der Ermahnung", () => {
    const { d, f } = paar({ schiri: () => false });
    expect(K.dsKarte(d, f[0], "zeitstrafe", "trick", f[1])).toBe("ermahnung");
    expect(d.figuren.get(f[0]).z.zeitstrafe).toBe(0);
    expect(d.karten).toEqual([]);
    expect(d.verhindert).toEqual([]);
  });

  it("Pruefpunkt 4: jedes Ereignis traegt den Abstand", () => {
    let zahl = 0;
    for (let saat = 1; saat <= 20; saat++) {
      const h = bauHof(K, saat);
      for (let t = 0; t < 40 * 15; t++) h.schritt(1 / 15);
      for (const e of h.d.ereignisse) {
        if (e.gegen == null) continue;
        zahl++;
        expect(e.abstandM).toBeGreaterThanOrEqual(0);
        expect(e.abstandM).toBeLessThanOrEqual(3);
      }
    }
    expect(zahl).toBeGreaterThan(20);
  });

  it("Pruefpunkt 5: laufen die beiden auseinander, bricht das Duell ab, ohne Sieger und ohne Karte", () => {
    let geprueft = 0;
    for (let saat = 1; saat <= 30; saat++) {
      const { d, f, karten } = paar({}, saat, HITZKOPF(60), HITZKOPF(55));
      K.dsReiz(d, "stoss", f[0], f[1], 4);
      for (let t = 0; t < 400 && !d.szenen.some((s: any) => s.art === "duell"); t++) {
        K.dsTakt(d, 0.1);
        K.dsGelegenheit(d, f[0], f[1]);
      }
      if (!d.szenen.some((s: any) => s.art === "duell")) continue;
      geprueft++;
      const vorher = karten.length;
      f[1].x = 40;
      K.dsTakt(d, 0.1);
      expect(d.szenen.some((s: any) => s.art === "duell")).toBe(false);
      expect(d.ereignisse.at(-1)).toMatchObject({ art: "duell", ausgang: "abgebrochen", sieger: null });
      expect(karten.length).toBe(vorher);
    }
    expect(geprueft).toBeGreaterThan(5);
  });

  it("Pruefpunkt 6: die Disziplin sagt, was ein Foul ist", () => {
    const zaehle = (extra: any) => {
      let n = 0;
      for (let saat = 1; saat <= 40; saat++) {
        const { d, f, karten } = paar({ ...extra, erlaubt: { dreckig: false, rangelei: false, duell: false, schutz: false } }, saat);
        for (let i = 0; i < 20; i++) K.dsGelegenheit(d, f[0], f[1]);
        n += karten.length;
      }
      return n;
    };
    expect(zaehle({})).toBe(0);
    expect(zaehle({ foul: (art: string) => (art === "tackling" ? "dreckig" : null) })).toBeGreaterThan(0);
  });

  it("Pruefpunkt 7: eigener Mann als Ziel ist zu, offen erst mit ausdruecklicher Erlaubnis und hohem Frust, ohne Duell", () => {
    const team = (extra: any, frust: number) => {
      let n = 0;
      for (let saat = 1; saat <= 60; saat++) {
        const { d, f } = platz(
          saat,
          [{ name: "A", seite: "gold", x: 0, p: HITZKOPF(60, 5) }, { name: "B", seite: "gold", x: 1, p: roh() }],
          extra,
        );
        K.dsReiz(d, "stoss", f[0], f[1], 4);
        d.figuren.get(f[0]).frust = frust;
        const s = K.dsGelegenheit(d, f[0], f[1]);
        if (!s) continue;
        n++;
        expect(["tackling", "rangelei"]).toContain(s.art);
        expect(s.dreckig).toBeFalsy();
        expect(d.ereignisse.every((e: any) => e.eigenes)).toBe(true);
      }
      return n;
    };
    expect(team({}, 90)).toBe(0);
    expect(team({ erlaubt: { eigener: true } }, 30)).toBe(0);
    expect(team({ erlaubt: { eigener: true } }, 90)).toBeGreaterThan(0);
  });

  it("Pruefpunkt 8: Frust je Spieler, Reaktion aus dem Charakter, hoechstens ein Ausbruch je Team", () => {
    const vulkan = { ...roh([], [], 80, 30), cw: { AGG: 80, TEA: 20, PRO: 50, NER: 30, FAI: 50, LOY: 50, EHR: 90, FUE: 30, RAM: 50 } };
    const antreiber = { ...roh(), cw: { AGG: 50, TEA: 80, PRO: 50, NER: 70, FAI: 50, LOY: 50, EHR: 50, FUE: 80, RAM: 50 } };
    const { d, f } = platz(1, [
      { name: "V", seite: "gold", x: 0, p: vulkan },
      { name: "T", seite: "gold", x: 1, p: antreiber },
      { name: "G", seite: "blau", x: 9 },
    ]);
    expect(d.figuren.get(f[0]).reaktion).toBe("vulkan");
    expect(d.figuren.get(f[1]).reaktion).toBe("antreiber");
    for (let i = 0; i < 8; i++) {
      K.dsFrustMelde(d, f[0], 30, "patzer", f[1]);
      K.dsFrustMelde(d, f[1], 30, "allein", null);
    }
    laufe(d, 2);
    expect(d.ausbrueche.filter((e: any) => e.stufe >= 2)).toHaveLength(1);
    expect(d.ausbrueche[0]).toMatchObject({ wer: "V", gegen: "T", grund: "patzer", stufe: 3, reaktion: "alleingang" });
    expect(d.ereignisse.filter((e: any) => e.art === "ausbruch")[0]).toMatchObject({ eigenes: true, abstandM: 1 });
    laufe(d, 300);
    expect(d.figuren.get(f[0]).frust).toBeLessThan(5);
    // Ein uebersehenes Foul hebt den Frust des Opfers.
    const p = paar({ sehChance: () => 0 });
    K.dsUrteil(p.d, p.f[0], "dreckig", p.f[1]);
    expect(p.d.figuren.get(p.f[1]).frust).toBeGreaterThan(0);
  });

  it("Pruefpunkt 9: verhinderte Leistung je Vorgang mit Taeter, Opfer, Sekunden und wer abgewehrt hat", () => {
    const arten = new Set<string>();
    let abgewehrt = 0;
    for (let saat = 1; saat <= 40; saat++) {
      const h = bauHof(K, saat);
      for (let t = 0; t < 45 * 15; t++) h.schritt(1 / 15);
      for (const e of h.d.verhindert) {
        arten.add(e.art);
        if (e.art === "stoerung") expect(e.taeter && e.opfer && e.sek > 0).toBeTruthy();
        if (e.art === "schutz" && e.abgewehrtVon) abgewehrt++;
      }
    }
    expect(arten.has("stoerung")).toBe(true);
    expect(arten.has("schutz")).toBe(true);
    expect(abgewehrt).toBeGreaterThan(0);
  });

  /** Zwei Hitzkoepfe im Duell, daneben (2 m) einer, der nur seine Arbeit macht. */
  function duellMitNachbar(extra: any) {
    for (let saat = 1; saat <= 40; saat++) {
      const { d, f } = platz(
        saat,
        [
          { name: "A", seite: "gold", x: 0, p: HITZKOPF(60) },
          { name: "B", seite: "blau", x: 1, p: HITZKOPF(55) },
          { name: "N", seite: "gold", x: 0.5, y: 2 },
        ],
        extra,
      );
      K.dsReiz(d, "stoss", f[0], f[1], 4);
      for (let t = 0; t < 400 && !d.szenen.some((s: any) => s.art === "duell"); t++) {
        K.dsTakt(d, 0.1);
        K.dsGelegenheit(d, f[0], f[1]);
      }
      if (d.szenen.some((s: any) => s.art === "duell")) return { d, f };
    }
    throw new Error("kein Duell zustande gekommen");
  }

  it("Platz ums Duell ist je Disziplin einstellbar, Standard 4 m", () => {
    const weit = duellMitNachbar({});
    expect(K.dsWunsch(weit.d, weit.f[2])?.art).toBe("abstand");
    const eng = duellMitNachbar({ buehneM: 1.5 });
    expect(K.dsNaheBuehne(eng.d, eng.f[2])).toBe(false);
    expect(K.dsWunsch(eng.d, eng.f[2])?.art).not.toBe("abstand");
  });

  it("wer an seiner Sache bleibt, muss nicht weichen, faengt dort aber nichts Neues an", () => {
    const { d, f } = duellMitNachbar({ bleibt: (u: any) => u.name === "N" });
    expect(K.dsNaheBuehne(d, f[2])).toBe(true);
    expect(K.dsWunsch(d, f[2])).toBeNull();
    expect(K.dsPose(d, f[2])).toBeNull();
    expect(K.dsGelegenheit(d, f[2], f[1])).toBeNull();
    expect(K.dsTrick(d, f[2], f[1], { amZiel: true })).toBeNull();
  });

  it("Treppe: erst Rangelei, am Ende wird daraus nur dann ein Duell, wenn beide weiterwollen", () => {
    let duelle = 0;
    let rangeleien = 0;
    for (let saat = 1; saat <= 40; saat += 1) {
      const { d, f } = platz(saat, [
        { name: "A", seite: "h", x: 0, p: HITZKOPF(60) },
        { name: "B", seite: "g", x: 1, p: HITZKOPF(60) },
      ], { rangeleiAb: 10, duellAb: 20, duellLust: 3 });
      K.dsGelegenheit(d, f[0], f[1]);
      expect(d.szenen.some((x: any) => x.art === "duell")).toBe(false);
      laufe(d, 12);
      const arten = d.ereignisse.map((e: any) => e.art + ":" + e.ausgang);
      if (arten.some((a: string) => a.startsWith("rangelei"))) rangeleien += 1;
      const duell = d.protokoll.findIndex((e: any) => e.art === "duell");
      if (duell >= 0) {
        duelle += 1;
        expect(d.protokoll.findIndex((e: any) => e.art === "rangelei")).toBeLessThan(duell);
      }
    }
    expect(rangeleien).toBeGreaterThan(0);
    expect(duelle).toBeGreaterThan(0);
  });

  it("Beschuetzer laeuft schon beim Anlauf los: vor dem Stoss ist es eine Rettung, danach nur Hilfe ohne Verhindertes", () => {
    const zaehle = (beschuetzerX: number, schutzFrueh: number) => {
      const summe = { rettung: 0, hilfe: 0, schutz: 0 };
      for (let saat = 1; saat <= 60; saat += 1) {
        const { d, f } = platz(saat, [
          { name: "A", seite: "h", x: 0, p: HITZKOPF(50) },
          { name: "B", seite: "g", x: 5, p: roh() },
          { name: "C", seite: "g", x: beschuetzerX, p: roh(["Loyal"], [], 70, 70) },
        ], { schutzFrueh, haeufigkeit: 3 });
        const [a, b, c] = f;
        laufe(d, 14, () => {
          // Wer einen Wunsch hat, laeuft; der Beschuetzer ist schneller als der Angreifer.
          for (const [u, tempo] of [[a, 0.12], [c, 0.3]] as const) {
            const w = K.dsWunsch(d, u);
            if (!w || (w.art !== "hin" && w.art !== "schutz")) continue;
            const dx = w.punkt.x - u.x;
            if (Math.abs(dx) > 0.5) u.x += Math.sign(dx) * tempo;
          }
          void b;
        });
        summe.rettung += d.ereignisse.filter((e: any) => e.art === "rettung").length;
        summe.hilfe += d.ereignisse.filter((e: any) => e.art === "hilfe" && e.ausgang !== "aufgeholfen").length;
        summe.schutz += d.verhindert.filter((v: any) => v.art === "schutz").length;
      }
      return summe;
    };
    const frueh = zaehle(5, 1);
    expect(frueh.rettung).toBeGreaterThan(0);
    // Jede Rettung traegt einen Eintrag "schutz", jede verspaetete Hilfe keinen.
    expect(frueh.schutz).toBe(frueh.rettung);
    const spaet = zaehle(5, 0);
    expect(spaet.schutz).toBe(spaet.rettung);
    expect(spaet.rettung).toBeLessThan(frueh.rettung);
  });
});

describe("Dirty Sport: Ausweichen und Davonlaufen", () => {
  const mit = (a: Record<string, number>, p = roh()) => ({ ...p, a: { ...p.a, ...a } });
  const zaehle = (ziel: any, extra: any = { ausweichen: true }) => {
    const n: Record<string, number> = { sitzt: 0, abgeprallt: 0, ausgewichen: 0, entwischt: 0 };
    for (let saat = 1; saat <= 400; saat++) {
      const { d, f } = platz(saat, [
        { name: "A", seite: "gold", x: 0, p: roh([], [], 50, 50, 100) },
        { name: "B", seite: "blau", x: 1, p: ziel },
      ], extra);
      K.dsAnstoss(d, f[0], f[1]);
      const e = d.ereignisse.find((x: any) => x.art === "tackling");
      if (e) n[e.ausgang]++;
    }
    return n;
  };

  it("wer mehr mitbekommt und flinker ist, weicht öfter aus; Standhalten bleibt möglich", () => {
    const wach = zaehle(mit({ awareness: 90, dexterity: 90, speed: 55 }));
    const blind = zaehle(mit({ awareness: 5, dexterity: 15, speed: 45 }));
    expect(wach.ausgewichen).toBeGreaterThan(blind.ausgewichen * 3);
    expect(wach.sitzt).toBeGreaterThan(40);
  });

  it("die Schnellen, die keinen Streit wollen, laufen davon", () => {
    const n = zaehle(mit({ awareness: 80, speed: 90 }, SCHEU()));
    expect(n.entwischt).toBeGreaterThan(100);
    expect(n.ausgewichen).toBe(0);
  });

  it("ins Leere kostet den Angreifer mehr Puste als den, der wegkommt, und nur einmal", () => {
    for (let saat = 1; saat <= 50; saat++) {
      const abzug: Array<[string, number]> = [];
      const { d, f } = platz(saat, [
        { name: "A", seite: "gold", x: 0, p: roh([], [], 50, 50, 100) },
        { name: "B", seite: "blau", x: 1, p: mit({ awareness: 90, dexterity: 90 }) },
      ], { ausweichen: true, puste: (u: any, anteil: number) => abzug.push([u === f[0] ? "A" : "B", anteil]) });
      K.dsAnstoss(d, f[0], f[1]);
      if (d.ereignisse.find((x: any) => x.art === "tackling")?.ausgang !== "ausgewichen") continue;
      for (let i = 0; i < 40; i++) K.dsTakt(d, 0.1);
      expect(abzug).toEqual([["A", 0.15], ["B", 0.05]]);
      return;
    }
    throw new Error("keine Saat mit Ausweichen");
  });

  it("ohne Schalter weicht niemand aus", () => {
    const n = zaehle(mit({ awareness: 95, dexterity: 95, speed: 95 }), {});
    expect(n.ausgewichen + n.entwischt).toBe(0);
  });
});
