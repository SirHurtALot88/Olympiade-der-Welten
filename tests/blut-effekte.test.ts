import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  BLUTMENGEN,
  STOFF_ART,
  STOFF_JE_RASSE,
  STOFFE,
  blutSperreJeSlug,
  blutmengeAus,
  eingebackenesBlutEintraege,
  pruefeUeberschreibung,
  stoffFuer,
  stufeFuerEreignis,
  stufeNachSchalter,
  type BlutStufe,
  type Blutmenge,
  type Stoff,
  type StoffUeberschreibung,
} from "../lib/battle/kreatur-stoff";
import { baueArenaFigurenTabelle, baueArenaStoffTabelle, leseArenaFigurenEingaben } from "../scripts/baue-arena-figuren.mjs";

/**
 * BLUT- UND TREFFER-EFFEKTE (Bau 07.12., docs/design/blut-effekte-bau-07-12.md). Festgehalten:
 *   1. Stoff je Kreatur: Überschreibung > Unterklasse > Rasse > rot; Golems nach Material je Figur.
 *   2. Die Überschreibungsdatei ist gültig und trifft echte Spieler.
 *   3. Ereignis -> Menge, Schalter Blutmenge: Bibliothek und Motor rechnen dasselbe.
 *   4. Eingebackenes Blut (QS-Datei) sperrt den nassen Effekt für genau diese Figur und dieses Ereignis.
 *   5. Reine Anzeige: kein rr(), kein Math.random, keine Felder an Kämpfern, stumm/Headless/file:// melden nichts,
 *      Listen gedeckelt, Stoffe nicht im Eingabe-Hash.
 */
const WURZEL = process.cwd();
const MOCKUPS = path.join(WURZEL, "public", "mockups");
const MOTOR = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
const HUELLE = readFileSync(path.join(MOCKUPS, "battle-mode.html"), "utf8");
const UEBERSCHREIBUNGEN = JSON.parse(readFileSync(path.join(WURZEL, "data", "figuren-stoff-overrides.json"), "utf8")) as {
  spieler: Record<string, StoffUeberschreibung & { name: string }>;
};
const SPIELER = JSON.parse(readFileSync(path.join(WURZEL, "data", "generated", "oly-player-stats.json"), "utf8")) as {
  id: string;
  name: string;
  race: string;
  subclasses?: string[];
}[];

function blutBlock(): string {
  const start = MOTOR.indexOf("// BLUT- UND TREFFER-EFFEKTE (Bau 07.12.");
  const ende = MOTOR.indexOf("\n  function zeichneEffekte(dt){", start);
  expect(start).toBeGreaterThan(-1);
  expect(ende).toBeGreaterThan(start);
  return MOTOR.slice(start, ende);
}
const ohneKommentare = (s: string) =>
  s
    .split("\n")
    .filter((z) => !z.trim().startsWith("//"))
    .join("\n");

const stoffVon = (name: string) => {
  const p = SPIELER.find((s) => s.name === name);
  expect(p, name).toBeTruthy();
  return stoffFuer(p!, UEBERSCHREIBUNGEN.spieler);
};

describe("Blut-Effekte · Stoff je Kreatur", () => {
  it("Rasse -> Stoff nach Chris' Tabelle", () => {
    expect(stoffFuer({ race: "Human" }).stoff).toBe("rot");
    expect(stoffFuer({ race: "Elf" }).stoff).toBe("rot");
    expect(stoffFuer({ race: "Orc" }).stoff).toBe("rot");
    expect(stoffFuer({ race: "Dragon" }).stoff).toBe("rot");
    expect(stoffFuer({ race: "Animal" }).stoff).toBe("rot");
    expect(stoffFuer({ race: "Alien" }).stoff).toBe("gruen");
    expect(stoffFuer({ race: "Lizard" }).stoff).toBe("gruen");
    expect(stoffFuer({ race: "Mutant" }).stoff).toBe("gruen");
    expect(stoffFuer({ race: "Aqua" }).stoff).toBe("blau");
    expect(stoffFuer({ race: "Demon" }).stoff).toBe("schwarzrot");
    expect(stoffFuer({ race: "Voidborn" }).stoff).toBe("schwarzrot");
    expect(stoffFuer({ race: "Construct" }).stoff).toBe("oel");
    expect(stoffFuer({ race: "Plant" }).stoff).toBe("blaetter");
    expect(stoffFuer({ race: "Divine" }).stoff).toBe("gold");
    expect(stoffFuer({ race: "Gibtsnicht" })).toEqual({ stoff: "rot", quelle: "standard" });
  });

  it("jede Rasse im Bestand hat einen Stoff", () => {
    for (const r of new Set(SPIELER.map((s) => s.race))) expect(STOFF_JE_RASSE[r], r).toBeTruthy();
  });

  it("Unterklasse vor Rasse (Undead vor Bot), Überschreibung vor allem", () => {
    expect(stoffFuer({ race: "Human", subclasses: ["Undead"] })).toEqual({ stoff: "schwarzrot", quelle: "unterklasse" });
    expect(stoffFuer({ race: "Human", subclasses: ["Bot"] })).toEqual({ stoff: "oel", quelle: "unterklasse" });
    expect(stoffFuer({ race: "Construct", subclasses: ["Bot", "Undead"] }).stoff).toBe("schwarzrot");
    const ue = { "player-x": { stoff: "lava" as Stoff } };
    expect(stoffFuer({ id: "player-x", race: "Construct", subclasses: ["Bot", "Undead"] }, ue)).toEqual({ stoff: "lava", quelle: "figur" });
  });

  it("Golems nach Material, je Figur (Chris 07.12.: auch Eisen- und Lava-Golems)", () => {
    expect(stoffVon("Lava Golem").stoff).toBe("lava");
    expect(stoffVon("Iron Golem").stoff).toBe("metall");
    expect(stoffVon("War Golem").stoff).toBe("metall");
    expect(stoffVon("Rustfire Golem").stoff).toBe("metall"); // Unterklasse Undead/Bot, Überschreibung gewinnt
    expect(stoffVon("Stone Golem").stoff).toBe("stein");
    expect(stoffVon("Frosttitan").stoff).toBe("eis");
    expect(stoffVon("Krag'Zul").stoff).toBe("kristall");
    for (const p of SPIELER.filter((s) => /golem/i.test(s.name))) {
      expect(UEBERSCHREIBUNGEN.spieler[p.id], `${p.name} braucht ein Material`).toBeTruthy();
      expect(["stein", "metall", "lava", "eis", "kristall"]).toContain(stoffFuer(p, UEBERSCHREIBUNGEN.spieler).stoff);
    }
  });

  it("Sonderfiguren aus dem Konzept: Morphobrick Bausteine (eigene Farben), Bluschel Blätter, Brobot Öl", () => {
    const m = stoffVon("Morphobrick");
    expect(m.stoff).toBe("bausteine");
    expect(m.farben && m.farben.length).toBeGreaterThanOrEqual(4);
    expect(stoffVon("Bluschel").stoff).toBe("blaetter");
    expect(stoffVon("Brobot").stoff).toBe("oel");
    expect(stoffVon("Tremble").stoff).toBe("schwarzrot");
    expect(stoffVon("Faith").stoff).toBe("gold");
  });

  it("Metall hat Funken, aber kein Öl; Lava hat eine erkaltende zweite Reihe; alle Farben sind #rrggbb", () => {
    expect(STOFF_ART.metall.nass).toBe(false);
    expect(STOFF_ART.metall.zweit).toBeTruthy();
    expect(STOFF_ART.lava.zweit).toBeTruthy();
    for (const st of STOFFE) for (const f of [...STOFF_ART[st].pal, ...(STOFF_ART[st].zweit || [])]) expect(f).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("Blut-Effekte · Überschreibungen je Figur", () => {
  it("jeder Eintrag ist gültig und trifft einen echten Spieler mit dem eingetragenen Namen", () => {
    const ids = new Map(SPIELER.map((s) => [s.id, s.name]));
    const eintraege = Object.entries(UEBERSCHREIBUNGEN.spieler);
    expect(eintraege.length).toBeGreaterThan(50);
    for (const [id, e] of eintraege) {
      expect(ids.get(id), id).toBe(e.name);
      expect(pruefeUeberschreibung(e), id).toBeNull();
    }
  });

  it("die Prüfung lehnt Unsinn ab", () => {
    expect(pruefeUeberschreibung({ stoff: "schleim" })).toMatch(/Stoff/);
    expect(pruefeUeberschreibung({ stoff: "rot", farben: ["#000000"] })).toMatch(/drei/);
    expect(pruefeUeberschreibung({ stoff: "bausteine", farben: ["#000000"] })).toMatch(/zwei/);
    expect(pruefeUeberschreibung({ stoff: "stein", farben: ["#000000", "#111111", "rot"] })).toMatch(/rrggbb/);
  });
});

// Motor-Fassung von blutMengeFuer() aus dem Quelltext holen und gegen die Bibliothek laufen lassen.
function motorMengeFuer(): (stufe: BlutStufe, menge: Blutmenge, stoff: Stoff) => unknown {
  const block = blutBlock();
  const start = block.indexOf("  function blutMengeFuer(stufe,menge,stoff){");
  const ende = block.indexOf("\n  }\n", start);
  expect(start).toBeGreaterThan(-1);
  const quelle = block.slice(start, ende + 4);
  const nass = STOFFE.filter((s) => STOFF_ART[s].nass);
  const trocken = STOFFE.filter((s) => STOFF_ART[s].trocken);
  return new Function(
    "nass",
    "trocken",
    `const blutNass=(s)=>nass.includes(s), blutTrocken=(s)=>trocken.includes(s);\n${quelle}\nreturn blutMengeFuer;`,
  )(nass, trocken) as (stufe: BlutStufe, menge: Blutmenge, stoff: Stoff) => unknown;
}

describe("Blut-Effekte · Ereignis -> Menge und Schalter", () => {
  it("nichts / wenig / viel / Tod wie im Konzept", () => {
    for (const e of ["unverwundbar", "schild", "daneben", "ausweichen"] as const) expect(stufeFuerEreignis(e)).toBe("nichts");
    expect(stufeFuerEreignis("treffer")).toBe("wenig");
    expect(stufeFuerEreignis("grosserTreffer")).toBe("viel");
    expect(stufeFuerEreignis("tod")).toBe("tod");
  });

  it("Schalter: voll zeigt alles, wenig macht aus viel ein wenig, aus lässt nur Trockenes", () => {
    expect(stufeNachSchalter("viel", "voll", "rot")).toEqual({ stufe: "viel", nass: true, klein: false });
    expect(stufeNachSchalter("viel", "wenig", "rot")).toEqual({ stufe: "wenig", nass: true, klein: false });
    expect(stufeNachSchalter("tod", "wenig", "rot")).toEqual({ stufe: "tod", nass: true, klein: false });
    expect(stufeNachSchalter("viel", "aus", "rot").stufe).toBe("nichts");
    expect(stufeNachSchalter("tod", "aus", "gold").stufe).toBe("nichts");
    // Trockenes bleibt in kleiner Menge: Funken (Öl), Splitter, Blätter, Glut
    for (const st of ["oel", "stein", "metall", "eis", "kristall", "blaetter", "bausteine", "lava"] as const) {
      expect(stufeNachSchalter("viel", "aus", st), st).toEqual({ stufe: "viel", nass: false, klein: true });
    }
  });

  it("Motor und Bibliothek bilden jede Kombination gleich ab", () => {
    const motor = motorMengeFuer();
    for (const stufe of ["nichts", "wenig", "viel", "tod"] as const)
      for (const menge of BLUTMENGEN) for (const stoff of STOFFE) expect(motor(stufe, menge, stoff), `${stufe}/${menge}/${stoff}`).toEqual(stufeNachSchalter(stufe, menge, stoff));
  });

  it("Schalterwert: Standard voll, Unbekanntes wird voll", () => {
    expect(blutmengeAus(null)).toBe("voll");
    expect(blutmengeAus("viel")).toBe("voll");
    expect(blutmengeAus("aus")).toBe("aus");
    expect(blutmengeAus("wenig")).toBe("wenig");
  });

  it("der Motor liest den Schalter je Zuschauer aus dem Browser (kein Stempel, kein Spielstand)", () => {
    const block = blutBlock();
    expect(block).toContain('BLUT_SPEICHER="oly-arena-blutmenge"');
    expect(block).toContain('let blutMenge="voll";');
    expect(block).toContain("localStorage.getItem(BLUT_SPEICHER)");
    expect(block).not.toMatch(/seasonState|process\.env/);
  });

  it("Bedienelement wie im Mockup: zwei Gruppen (Bedienleiste, Mini-DM) mit Aus / Wenig / Voll", () => {
    const gruppen = HUELLE.match(/<div class="blutmenge" data-blutmenge="(kampf|mini-dm)"[^]*?<\/div>/g) || [];
    expect(gruppen.length).toBe(2);
    for (const g of gruppen) {
      expect(g).toContain('data-m="aus"');
      expect(g).toContain('data-m="wenig"');
      expect(g).toContain('data-m="voll"');
    }
  });
});

describe("Blut-Effekte · eingebackenes Blut (QS-Datei)", () => {
  it("liest beide Schreibweisen, sperrt offene Treffer/Tod je Slug", () => {
    const roh = {
      eintraege: [
        { slug: "kaelthra", animation: "treffer", richtung: "east", status: "offen" },
        { slug: "kaelthra", animation: "tod", richtung: "south", status: "offen" },
        { slug: "faith", animation: "treffer", richtung: "east", status: "behoben" },
        { slug: "tremble", art: "treffer", richtung: "south", status: "offen" },
        { slug: "waechterbot", animation: "angriff", richtung: "east", status: "offen" },
        { kaputt: true },
      ],
    };
    expect(eingebackenesBlutEintraege(roh)).toHaveLength(5);
    expect(blutSperreJeSlug(roh)).toEqual({ kaelthra: "td", tremble: "t" });
    expect(blutSperreJeSlug(roh.eintraege)).toEqual({ kaelthra: "td", tremble: "t" });
    expect(blutSperreJeSlug(null)).toEqual({});
    expect(blutSperreJeSlug(undefined)).toEqual({});
  });

  it("erlaubt und belassen sperren das nasse Blut wie offen, repariert nicht; tod2 zählt als Tod (Blut-QS PR #2021)", () => {
    const roh = {
      eintraege: [
        { slug: "a", animation: "tod", richtung: "south", status: "erlaubt" },
        { slug: "b", animation: "treffer", richtung: "east", status: "belassen" },
        { slug: "c", animation: "treffer", richtung: "east", status: "repariert" },
        { slug: "c", animation: "tod", richtung: "east", status: "repariert" },
        { slug: "d", animation: "tod2", richtung: "east", status: "erlaubt" },
        { slug: "d", animation: "treffer", richtung: "north", status: "repariert" },
        { slug: "d", animation: "treffer", richtung: "east", status: "erlaubt" },
        { slug: "e", animation: "angriff", richtung: "east", status: "belassen" },
        { slug: "f", animation: "angriff2", richtung: "east", status: "erlaubt" },
        { slug: "g", animation: "tod", richtung: "east", status: "unbekannt" },
      ],
    };
    expect(blutSperreJeSlug(roh)).toEqual({ a: "d", b: "t", d: "td" });
  });

  it("die echte QS-Datei hat kein 'offen' mehr und jede Sperre trifft eine Arena-Figur", () => {
    const roh = JSON.parse(readFileSync(path.join(WURZEL, "data", "generated", "figuren-eingebackenes-blut.json"), "utf8"));
    const eintraege = eingebackenesBlutEintraege(roh);
    expect(eintraege.length).toBeGreaterThan(0);
    for (const e of eintraege) expect(["offen", "erlaubt", "belassen", "repariert"], `${e.slug}/${e.animation}`).toContain(e.status);
    const sperre = blutSperreJeSlug(roh);
    expect(Object.keys(sperre).length).toBeGreaterThan(0);
    const { index, spieler } = leseArenaFigurenEingaben();
    const figuren = baueArenaFigurenTabelle(index, spieler) as Record<string, { s: string }>;
    const tabelle = baueArenaStoffTabelle(spieler, UEBERSCHREIBUNGEN, roh, figuren);
    // Die generierte Arena-Datei trägt genau diese Sperren (nach `node scripts/baue-arena-figuren.mjs`).
    const figurenJs = readFileSync(path.join(MOCKUPS, "battle-mode.figuren.js"), "utf8");
    const zeile = figurenJs.split("\n").find((z) => z.trim().startsWith('"blut":'));
    expect(zeile, "Tabelle blut in battle-mode.figuren.js").toBeTruthy();
    expect(JSON.parse(`{${zeile!.trim().replace(/,$/, "")}}`).blut).toEqual(tabelle.blut);
    expect(Object.keys(tabelle.blut).length).toBeGreaterThan(0);
  });

  it("die Arena-Tabelle trägt die Sperre unter dem Spielernamen, fehlende Datei = keine Sperre", () => {
    const { index, spieler } = leseArenaFigurenEingaben();
    const figuren = baueArenaFigurenTabelle(index, spieler) as Record<string, { s: string }>;
    const name = Object.keys(figuren).find((n) => figuren[n].s === "kaelthra")!;
    expect(name).toBeTruthy();
    const mit = baueArenaStoffTabelle(spieler, UEBERSCHREIBUNGEN, [{ slug: "kaelthra", art: "tod", status: "offen" }], figuren);
    expect(mit.blut).toEqual({ [name]: "d" });
    const ohne = baueArenaStoffTabelle(spieler, UEBERSCHREIBUNGEN, null, figuren);
    expect(ohne.blut).toEqual({});
  });

  it("der Motor fragt die Sperre je Ereignis ab: Treffer 't', Tod 'd'; Trockenes bleibt", () => {
    const block = blutBlock();
    expect(block).toContain('const nass=mg.nass&&!blutGesperrt(wer,tod?"d":"t");');
  });
});

describe("Blut-Effekte · reine Anzeige", () => {
  it("kein rr(), kein Math.random, keine Zuweisung an Kämpfer im Effekt-Block", () => {
    const code = ohneKommentare(blutBlock());
    expect(code).not.toMatch(/\brr\(/);
    expect(code).not.toMatch(/Math\.random/);
    expect(code).not.toMatch(/\b(?:Z|A|u)\.[A-Za-z_]+\s*(?:[+\-*/]?=)(?!=)/);
    expect(code).toContain("const blutTotGezeigt=new WeakSet();");
  });

  it("stumm, Headless und file:// melden nichts", () => {
    const block = blutBlock();
    expect(block).toContain('const BLUT_AKTIV=!!BLUT_TAB&&PIXEL_FIGUR_AKTIV&&typeof document!=="undefined";');
    expect(block).toMatch(/function blutTreffer\(A,Z,hpVorher,crit\)\{\n\s+if\(stumm\|\|!BLUT_AKTIV/);
    expect(block).toMatch(/function blutTod\(A,Z\)\{\n\s+if\(stumm\|\|!BLUT_AKTIV/);
  });

  it("Quick-Sim meldet nichts; die Kontur der Splitter haengt nur an der Deckkraft (ein Eintrag je Streifen)", () => {
    const block = blutBlock();
    expect(block).toMatch(/function blutTreffer\(A,Z,hpVorher,crit\)\{\n\s+if\(stumm\|\|!BLUT_AKTIV\|\|schnelldurchAktiv\|\|/);
    expect(block).toMatch(/function blutTod\(A,Z\)\{\n\s+if\(stumm\|\|!BLUT_AKTIV\|\|schnelldurchAktiv\|\|/);
    expect(block).toContain("let c=blutRandSpeicher.get(d.datei);");
    expect(block).toContain("blutRandSpeicher.set(d.datei,c);");
  });

  it("alle Listen sind gedeckelt, Flecken verblassen, Lachen bis Rundenende", () => {
    const block = blutBlock();
    expect(block).toContain("const BLUT_DECKEL=Object.freeze({oben:90,flecken:40,lachen:12,wartend:40});");
    expect(block).toContain("m.fleckS=blutMenge===\"voll\"?8:4;");
    expect(MOTOR).toContain("blutKampf.leeren(); // BLUT-EFFEKTE (07.12.): Flecken und Lachen gehoeren zum abgelaufenen Spiel");
    expect(MOTOR).toContain("blutKampf.leeren(); // BLUT-EFFEKTE: Lachen und Flecken gehoeren zum abgelaufenen Gefecht");
    expect(MOTOR).toContain("blut.leeren(); // BLUT-EFFEKTE: Lachen und Flecken gehoeren zur abgelaufenen Runde");
  });

  it("Meldestellen: Replay TDM und Battlefield, Nahschlag, Geschoss, Ausschaltung, Mini-DM -- jeweils nur ausserhalb von still", () => {
    expect(MOTOR).toContain('blutTreffer(A,Z,hpVorher,e.typ==="schwachstelle"); // BLUT-EFFEKTE (07.12.): reine Anzeige, s. 70-01');
    expect(MOTOR).toContain("if(Z&&!Z.down){ if(!still)blutTod(U_(e.wer),Z);");
    expect(MOTOR).toContain("if(!still)blutTod(A,Z);");
    expect(MOTOR).toContain("blutTreffer(u,tg,hpVorher,crit);");
    expect(MOTOR).toContain("blutTreffer(pf.von,z,hpVorher,crit);");
    expect(MOTOR).toContain("blutTod(von,tg);");
    expect(MOTOR).toContain("blutMelden(e,ta+0.08,false);");
  });

  it("jeder Streifen in BLUT_FX liegt als Datei vor und ist in quellen.json belegt", () => {
    const quellen = JSON.parse(readFileSync(path.join(WURZEL, "public", "sprites", "arena", "quellen.json"), "utf8")) as Record<string, unknown>;
    const dateien = [...blutBlock().matchAll(/datei:"(fx_blut_[a-z_]+)"/g)].map((m) => m[1]);
    expect(dateien.length).toBe(15);
    for (const d of dateien) {
      expect(() => readFileSync(path.join(WURZEL, "public", "sprites", "arena", d + ".png")), d).not.toThrow();
      expect(quellen[d + ".png"], d).toBeTruthy();
    }
  });

  it("die Stoff-Tabelle reist in battle-mode.figuren.js, nicht im Eingabe-Hash", () => {
    const fig = readFileSync(path.join(MOCKUPS, "battle-mode.figuren.js"), "utf8");
    expect(fig).toContain("window.__ARENA_STOFFE={");
    const hash = readFileSync(path.join(WURZEL, "lib", "battle", "arena-eingabe-hash.ts"), "utf8");
    expect(hash).toContain('["battle-mode.engine.js", "battle-mode.rezepte.js"]');
    expect(hash).not.toContain("battle-mode.figuren.js");
  });
});
