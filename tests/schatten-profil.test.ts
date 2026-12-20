import { describe, expect, it } from "vitest";
import {
  MOTIVE,
  PASSUNG_MAX,
  PASSUNG_MIN,
  SAEULEN,
  SAEULEN_SUMME,
  gesinnungsCodeVon,
  merkmaleVon,
  motivVon,
  passungPosten,
  passungVon,
  schattenProfil,
  schattenSaeulen,
  type SpielerMerkmale,
} from "@/lib/schatten/schatten-profil";
import { erzeugeSchattenWelt, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const stammVon = (id: string) => SCHATTEN_STAMM.find((s) => s.id === id)!;
const spieler = (teil: Partial<SpielerMerkmale>): SpielerMerkmale => ({ rasse: "human", klasse: "tank", unter: [], eigen: [], gesinnung: "n-n", achse: null, ...teil });

describe("Schatten-Handschrift: Saeulen", () => {
  it("Schwerpunkt 9, verwandte Saeule 5, die uebrigen je 3, Summe 20", () => {
    expect(schattenSaeulen("POW")).toEqual({ pow: 9, spe: 5, men: 3, soc: 3 });
    expect(schattenSaeulen("SPE")).toEqual({ pow: 5, spe: 9, men: 3, soc: 3 });
    expect(schattenSaeulen("MEN")).toEqual({ pow: 3, spe: 3, men: 9, soc: 5 });
    expect(schattenSaeulen("SOC")).toEqual({ pow: 3, spe: 3, men: 5, soc: 9 });
  });

  it("jeder der 160 Klubs hat Saeulen mit Summe 20 und seine Hauptsaeule ist sein Schwerpunkt", () => {
    for (const stamm of SCHATTEN_STAMM) {
      const profil = schattenProfil(stamm);
      expect(SAEULEN.reduce((a, s) => a + profil.saeulen[s], 0)).toBe(SAEULEN_SUMME);
      const haupt = SAEULEN.reduce((a, b) => (profil.saeulen[b] > profil.saeulen[a] ? b : a));
      expect(haupt).toBe(stamm.schwerpunkt.toLowerCase());
    }
  });
});

describe("Schatten-Handschrift: Profil", () => {
  it("jeder Klub hat ein bekanntes Motiv, einen Satz und Gern-/Meiden-Listen", () => {
    for (const stamm of SCHATTEN_STAMM) {
      const motiv = motivVon(stamm.id);
      expect(motiv, stamm.id).not.toBeNull();
      expect(MOTIVE[motiv!]).toBeDefined();
      const profil = schattenProfil(stamm);
      expect(profil.wille.length).toBeGreaterThan(40);
      expect(profil.gern.rassen.length + profil.gern.unter.length + profil.gern.eigen.length).toBeGreaterThan(5);
      expect(profil.meiden.unter.length + profil.meiden.eigen.length).toBeGreaterThan(1);
    }
  });

  it("die Saetze unterscheiden sich nach Ruf und Motiv (nicht 160 mal derselbe)", () => {
    const saetze = new Set(SCHATTEN_STAMM.map((s) => schattenProfil(s).wille));
    expect(saetze.size).toBeGreaterThan(60);
  });

  it("jede Rasse hat mindestens vier Klubs, die sie gern nehmen (keine Rasse ohne Heimat)", () => {
    const rassen = ["Human", "Demon", "Construct", "Elf", "Animal", "Divine", "Alien", "Orc", "Aqua", "Dwarf", "Lizard", "Dragon", "Tauren", "Plant", "Mutant", "Voidborn", "Goblin", "Gnom", "Fish"];
    for (const rasse of rassen) {
      const n = SCHATTEN_STAMM.filter((s) => schattenProfil(s).gern.rassen.map((r) => r.toLowerCase()).includes(rasse.toLowerCase())).length;
      expect(n, rasse).toBeGreaterThanOrEqual(4);
    }
  });

  it("Beispiele aus der Story: Ritter-Klub mag Mut, Hafenklub mag Seeleute", () => {
    const ritter = schattenProfil(stammVon("AUR-1-07")); // Sterling Sentinels, Wachmannschaft
    expect(passungVon(ritter, spieler({ unter: ["knight"], eigen: ["fearless", "disciplined"], klasse: "tank", achse: "pow" }))).toBeGreaterThan(0.8);
    expect(passungVon(ritter, spieler({ unter: ["trickster"], eigen: ["timid", "cheater"], klasse: "bard", achse: "soc" }))).toBeLessThan(-0.5);
    const hafen = schattenProfil(stammVon("VES-1-01")); // Salty Skippers
    expect(passungVon(hafen, spieler({ rasse: "aqua", unter: ["pirate"], eigen: ["fearless"], achse: "spe" }))).toBeGreaterThan(0.8);
  });
});

describe("Schatten-Handschrift: Passung ist weich", () => {
  it("bleibt zwischen Minimum und Maximum, auch bei lauter Treffern oder lauter Fehlgriffen", () => {
    for (const stamm of SCHATTEN_STAMM) {
      const profil = schattenProfil(stamm);
      const traum = spieler({ rasse: profil.gern.rassen[0]!.toLowerCase(), klasse: profil.gern.klassen[0]!.toLowerCase(), unter: profil.gern.unter.map((x) => x.toLowerCase()), eigen: profil.gern.eigen.map((x) => x.toLowerCase()), achse: "pow" });
      const albtraum = spieler({ rasse: (profil.meiden.rassen[0] ?? "x").toLowerCase(), klasse: (profil.meiden.klassen[0] ?? "x").toLowerCase(), unter: profil.meiden.unter.map((x) => x.toLowerCase()), eigen: profil.meiden.eigen.map((x) => x.toLowerCase()) });
      const a = passungVon(profil, traum);
      const b = passungVon(profil, albtraum);
      expect(a).toBeLessThanOrEqual(PASSUNG_MAX);
      expect(b).toBeGreaterThanOrEqual(PASSUNG_MIN);
    }
  });

  it("liest Gesinnung mit Mustern und Spielerdaten wie im Bestand", () => {
    expect(gesinnungsCodeVon("C-B")).toBe("c-b");
    expect(gesinnungsCodeVon("Neutral")).toBe("n-n");
    expect(gesinnungsCodeVon("N")).toBe("n-n");
    const adel = schattenProfil(stammVon("AUR-1-04"));
    expect(passungPosten(adel, spieler({ gesinnung: "r-g" })).posten.some((p) => p.quelle.startsWith("Gesinnung"))).toBe(true);
    const m = merkmaleVon({ race: "Elf", className: "Mage", subclasses: ["Strategist"], traitsPositive: ["Cool"], traitsNegative: ["lazy"], alignment: "R-G", coreStats: { pow: 10, spe: 20, men: 90, soc: 30 } } as never);
    expect(m).toMatchObject({ rasse: "elf", klasse: "mage", unter: ["strategist"], eigen: ["cool", "lazy"], gesinnung: "r-g", achse: "men" });
  });
});

describe("Schatten-Handschrift: Einkauf", () => {
  function pool(n = 1200): SpielerMw[] {
    const r = zufall(11);
    return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
  }
  /** Jeder zweite Spieler ist ein Ritter-Typ, die anderen Tricksern. */
  const typ = (id: string) => (Number(id.slice(1)) % 2 === 0 ? "ritter" : "trickser");
  const fn = (teamId: string, id: string) => (teamId === "AUR-1-07" ? (typ(id) === "ritter" ? 1.2 : -1.5) : 0);

  it("ohne Passung oder mit Passung 0 rechnet der Kern wie vorher (gleiche Welt)", () => {
    const a = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "z" });
    const b = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "z", passung: () => 0 });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it("die Erstverteilung bevorzugt Passendes, schliesst aber nichts aus", () => {
    const ohne = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "z" });
    const mit = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "z", passung: fn });
    const anteil = (w: typeof ohne) => {
      const t = w.teams.find((x) => x.id === "AUR-1-07")!;
      return t.spieler.filter((v) => typ(v.p) === "ritter").length / Math.max(1, t.spieler.length);
    };
    expect(anteil(mit)).toBeGreaterThan(anteil(ohne));
    // Ein Klub ohne Handschrift-Signal bleibt gefuellt, alle Spieler sind noch einmal vergeben oder frei.
    const ids = mit.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    const summe = (w: typeof ohne) => w.teams.reduce((a, t) => a + t.spieler.length, 0);
    expect(summe(mit)).toBeGreaterThan(summe(ohne) * 0.95);
  });

  it("der Jahresabschluss bleibt mit Passung vollstaendig und ohne Passung bit-gleich", () => {
    const start = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "z", passung: fn });
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const vergeben = new Set(start.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    const frei = pool().filter((s) => !vergeben.has(s.id));
    const lauf = (passung?: typeof fn) =>
      schattenJahresabschluss({ welt: start, stamm: SCHATTEN_STAMM, mwVon: (id) => mw.get(id), freiePool: frei, besetzt: new Set(), unserBestes6: 300, faktor: 1, saison: 2, seed: "z", passung });
    expect(JSON.stringify(lauf())).toBe(JSON.stringify(lauf(undefined)));
    const mit = lauf(fn).welt;
    const ids = mit.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    expect(mit.teams.filter((t) => t.kasse < 0)).toHaveLength(0);
  });
});
