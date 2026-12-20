import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/foundation/team-strategy-profiles", () => ({
  getTeamStrategyProfile: (_gs: unknown, teamId: string) =>
    teamId === "D-L" ? { preferredRaces: ["human"], avoidedRaces: ["elf", "orc"] } : null,
}));

import {
  baueStoryKontext,
  EINSETZBAR_MIN,
  fuellerMalus,
  storyAktiv,
  storyDelta,
  storyPosten,
  storyVerstoss,
  AUSSCHLUSS_WERT,
  gesinnungPasst,
  gesinnungsCode,
  TEAM_STORY,
} from "@/lib/ai/organic-squad/draft-story";

const LORE_ALT = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
const LORE_NEU = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] };
/** Alte Regel (Stempel `kiDraftLore` alt): die Erwartungen dieser Datei gelten für den Stand vor dem 20.12. */
const TAB_ALT = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
const TAB_NEU = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] };
const gs = (n = 0) => ({ seasonState: { n, seasonId: "season-1", kiDraftLore: LORE_ALT, kiDraftTabelle: TAB_ALT }, season: { id: "season-1" } }) as never;
const gsLore = (n = 0) => ({ seasonState: { n, seasonId: "season-1", kiDraftLore: LORE_NEU, kiDraftTabelle: TAB_ALT }, season: { id: "season-1" } }) as never;
/** Neue Regel (Stempel `kiDraftTabelle` neu, 20.12.): Lore neu plus die nachgeschärften Tabellen der schweren Teams. */
const gsTab = (n = 0) => ({ seasonState: { n, seasonId: "season-1", kiDraftLore: LORE_NEU, kiDraftTabelle: TAB_NEU }, season: { id: "season-1" } }) as never;

function spieler(teil: Record<string, unknown>) {
  return {
    id: "p",
    name: "P",
    race: "Human",
    className: "Tank",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    disciplineRatings: { tdm: 70, hockey: 60 },
    ...teil,
  } as never;
}

describe("ki-draft-story: Signale", () => {
  it("ängstlicher Frontkämpfer wird bei den Vikings abgewertet, ein Wikinger aufgewertet", () => {
    const k = baueStoryKontext(gs(1), "V-V");
    const sarah = spieler({ traitsNegative: ["FaintHearted", "Obsessive"], subclasses: ["Viking"] });
    const bjorn = spieler({ subclasses: ["Viking"], traitsPositive: ["Fearless"] });
    expect(storyVerstoss(k, sarah).verstoss).toBe(true);
    expect(storyVerstoss(k, bjorn).verstoss).toBe(false);
    expect(storyDelta(k, bjorn)).toBeGreaterThan(storyDelta(k, sarah));
    expect(storyDelta(k, bjorn)).toBeGreaterThan(0);
  });

  it("Größe: Riesen-Team meidet Größe 1, mag Größe 9", () => {
    const k = baueStoryKontext(gs(2), "T-G");
    const klein = spieler({ race: "Animal", attributeSheetStats: { height: 1 } });
    const gross = spieler({ race: "Dragon", attributeSheetStats: { height: 9 } });
    expect(storyDelta(k, klein)).toBeLessThan(0);
    expect(storyDelta(k, gross)).toBeGreaterThan(0);
  });

  it("Teams ohne Rassenliste tragen Merkmals-Regeln (Terrible Teachers: Meuterer raus)", () => {
    for (const id of ["P-S", "T-T", "U-A", "C-C", "V-W", "B-P", "Z-H"]) {
      const r = TEAM_STORY[id]!;
      expect(r.gernEigen?.length ?? 0).toBeGreaterThan(0);
      expect(r.meidenEigen?.length ?? 0).toBeGreaterThan(0);
      expect(r.gernRassen?.length ?? 0).toBeLessThanOrEqual(1);
    }
    const k = baueStoryKontext(gs(3), "T-T");
    const zedd = spieler({ traitsNegative: ["Renegade", "Scandalous", "ColdBlooded"], traitsPositive: ["Ambitious"] });
    expect(storyVerstoss(k, zedd).gruende.join(" ")).toContain("renegade");
    expect(storyDelta(k, zedd)).toBeLessThan(-0.5);
  });

  it("Strategieprofil: Listen werden gelesen (Dire Legion: Elf ist Meiden, Mensch gern)", () => {
    const k = baueStoryKontext(gs(4), "D-L");
    expect(storyDelta(k, spieler({ race: "Elf" }))).toBeLessThan(0);
    expect(storyDelta(k, spieler({ race: "Human" }))).toBeGreaterThan(0);
  });

  it("elite Teams meiden flache Spitze", () => {
    const k = baueStoryKontext(gs(5), "B-P");
    const flach = spieler({ disciplineRatings: { tdm: 46, hockey: 44 } });
    const spitze = spieler({ disciplineRatings: { tdm: 90, hockey: 70 } });
    expect(storyDelta(k, flach)).toBeLessThan(storyDelta(k, spitze));
  });

  it("Füller ohne einsetzbare Disziplin wird bei JEDEM Team abgewertet", () => {
    const fueller = spieler({ disciplineRatings: { tdm: 22, hockey: 18 } });
    const ok = spieler({ disciplineRatings: { tdm: EINSETZBAR_MIN + 3 } });
    expect(fuellerMalus(fueller)).toBeLessThan(-2);
    expect(fuellerMalus(ok)).toBe(0);
    const ohneTabelle = baueStoryKontext(gs(6), "XX");
    expect(storyDelta(ohneTabelle, fueller)).toBeLessThan(-2);
    expect(storyDelta(ohneTabelle, ok)).toBe(0);
  });

  it("Bildbeschreibung ist optional: ohne Datei kein Signal, mit Text Gern und Meiden", () => {
    const k = baueStoryKontext(gs(7), "S-S");
    const sp = spieler({ id: "x1" });
    expect(storyDelta(k, sp, null)).toBe(0);
    const optik = new Map([["x1", "ein steingolem mit moos und ranken"]]);
    expect(storyDelta(k, sp, optik)).toBeLessThan(0);
    const optikGern = new Map([["x1", "ein glänzender stahl-roboter"]]);
    expect(storyDelta(k, sp, optikGern)).toBeGreaterThan(0);
    // Spieler fehlt in der Datei: wie ohne.
    expect(storyDelta(k, spieler({ id: "x2" }), optik)).toBe(0);
  });

  it("Zusatz ist gedeckelt", () => {
    const k = baueStoryKontext(gs(8), "G-G");
    const boese = spieler({
      subclasses: ["Fallen Angel", "Prime Evil", "Undead", "Succubus", "Vampire"],
      traitsNegative: ["Cruel", "Cheater", "Scandalous", "Vindictive"],
      disciplineRatings: { tdm: 10 },
    });
    expect(storyPosten(k, boese).summe).toBe(-2.5);
  });
});

describe("ki-draft-story: die acht neuen Teams (40-Teams-Format)", () => {
  const NEUE = ["L-D", "C-K", "C-D", "L-B", "H-T", "P-I", "W-D", "S-E"];

  it("jedes neue Team hat Typ-Regeln (gern und meiden) und einen Grund", () => {
    for (const id of NEUE) {
      const r = TEAM_STORY[id]!;
      expect(r, id).toBeDefined();
      expect(r.grund?.length ?? 0, id).toBeGreaterThan(20);
      expect(r.gernUnter?.length ?? 0, id).toBeGreaterThan(0);
      expect(r.meidenUnter?.length ?? 0, id).toBeGreaterThan(0);
      // Ein Typ ist nie zugleich gern und meiden.
      const gern = new Set((r.gernUnter ?? []).map((x) => x.toLowerCase()));
      for (const m of r.meidenUnter ?? []) expect(gern.has(m.toLowerCase()), `${id}: ${m}`).toBe(false);
    }
  });

  it("Loaded Dice: Trickser steigt, Ritter fällt; Catch of the Day: Späher steigt, Jäger fällt", () => {
    const ld = baueStoryKontext(gs(10), "L-D");
    expect(storyDelta(ld, spieler({ subclasses: ["Trickster"] }))).toBeGreaterThan(storyDelta(ld, spieler({ subclasses: ["Knight"] })));
    expect(storyDelta(ld, spieler({ subclasses: ["Knight"] }))).toBeLessThan(0);
    const cd = baueStoryKontext(gs(11), "C-D");
    expect(storyDelta(cd, spieler({ subclasses: ["Scout"] }))).toBeGreaterThan(0);
    expect(storyDelta(cd, spieler({ subclasses: ["Hunter"] }))).toBeLessThan(0);
  });
});

describe("ki-draft-story: Stempel gilt nur im Draft", () => {
  const ENV = "OLY_KI_DRAFT_STORY";
  let alt: string | undefined;
  beforeEach(() => {
    alt = process.env[ENV];
    delete process.env[ENV];
  });
  afterEach(() => {
    if (alt === undefined) delete process.env[ENV];
    else process.env[ENV] = alt;
  });
  const stand = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", kiDraftStory: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } } } as never;
  const standAlt = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", kiDraftStory: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } } } as never;

  it("neu im Draft an, ohne Saat (Merkliste, Chefscout) aus, mit Rückweg alt aus", () => {
    expect(storyAktiv(stand, "save:V-V")).toBe(true);
    expect(storyAktiv(stand, null)).toBe(false);
    expect(storyAktiv(standAlt, "save:V-V")).toBe(false);
  });
});

describe("ki-draft-story: Death Peaches und Project Suicide (19.12.)", () => {
  it("Gesinnungs-Code und Muster", () => {
    expect(gesinnungsCode("C-B")).toBe("c-b");
    expect(gesinnungsCode("Neutral")).toBe("n-n");
    expect(gesinnungsCode(undefined)).toBe("n-n");
    expect(gesinnungPasst("c-b", new Set(["*-b"]))).toBe(true);
    expect(gesinnungPasst("r-g", new Set(["*-b", "r-*"]))).toBe(true);
    expect(gesinnungPasst("n-g", new Set(["*-b", "r-*"]))).toBe(false);
    expect(gesinnungPasst("n-g", new Set())).toBe(false);
  });

  it("Peaches: Heilerin und Fürsorgliche sind ausgeschlossen, Sukkubus mit böser Gesinnung vorn", () => {
    const k = baueStoryKontext(gs(10), "D-P");
    const heilerin = spieler({ race: "Elf", className: "Mage", subclasses: ["Mage", "Healer"], traitsPositive: ["Sexy"], alignment: "C-B" });
    const fuersorge = spieler({ race: "Demon", className: "Rogue", subclasses: ["Assassin"], traitsPositive: ["Caring"], alignment: "C-B" });
    const gutmensch = spieler({ race: "Elf", className: "Mage", subclasses: ["Mage"], traitsNegative: ["FaintHearted"], alignment: "N-G" });
    const bitch = spieler({ race: "Demon", className: "Rogue", subclasses: ["Succubus"], traitsPositive: ["Sexy"], traitsNegative: ["Manipulative"], alignment: "C-B" });
    expect(storyVerstoss(k, heilerin).gruende.join(" ")).toContain("healer");
    expect(storyDelta(k, heilerin)).toBe(AUSSCHLUSS_WERT);
    expect(storyDelta(k, fuersorge)).toBe(AUSSCHLUSS_WERT);
    // gute Gesinnung allein schliesst nicht aus, kostet aber viel
    expect(storyDelta(k, gutmensch)).toBeLessThan(-1.5);
    expect(storyDelta(k, gutmensch)).toBeGreaterThan(AUSSCHLUSS_WERT);
    expect(storyDelta(k, bitch)).toBeGreaterThan(1.2);
    expect(storyDelta(k, bitch)).toBeLessThanOrEqual(1.8);
  });

  it("Suicide: Königin mit rechtschaffen guter Gesinnung ist ausgeschlossen, verbissener Untoter vorn", () => {
    const k = baueStoryKontext(gs(11), "P-S");
    const koenigin = spieler({ className: "Bard", subclasses: ["Wayfarer", "Lord"], traitsPositive: ["Eloquent"], alignment: "R-G" });
    const liebling = spieler({ className: "Tank", subclasses: ["Guardian"], traitsPositive: ["FanFavorite"], alignment: "N-N" });
    const grinder = spieler({ className: "Tank", subclasses: ["Undead", "Destroyer"], traitsNegative: ["Obsessive", "Paranoid"], alignment: "N-B" });
    expect(storyDelta(k, koenigin)).toBe(AUSSCHLUSS_WERT);
    expect(storyDelta(k, liebling)).toBe(AUSSCHLUSS_WERT);
    expect(storyDelta(k, grinder)).toBeGreaterThan(1);
  });

  it("Gewichte stehen in den Daten: Peaches und Suicide haben schwerere Meiden-Abzüge als der Standard, kein Faktor", () => {
    for (const id of ["D-P", "P-S"]) {
      const r = TEAM_STORY[id]!;
      expect(r.gewichte?.meidenUnter).toBeLessThan(-0.5);
      expect(r.gewichte?.meidenEigen).toBeLessThan(-0.5);
      expect(r.deckelMax).toBe(1.8);
      expect((r as Record<string, unknown>).staerke).toBeUndefined();
    }
    const voll = spieler({ race: "Demon", subclasses: ["Succubus", "Vampire", "Assassin"], traitsPositive: ["Sexy"], traitsNegative: ["Manipulative", "Devious"], alignment: "C-B" });
    expect(storyDelta(baueStoryKontext(gs(12), "D-P"), voll)).toBe(1.8);
    const v = baueStoryKontext(gs(13), "V-V");
    expect(v.deckelMax).toBe(1.2);
    expect(v.w.meidenUnter).toBe(-0.5);
  });
});

describe("ki-draft-story: Lore (Stempel kiDraftLore, 20.12.)", () => {
  it("alt = Standardgewichte, neu = Gern doppelt, Meiden nachgezogen, weiterer Deckel", () => {
    const alt = baueStoryKontext(gs(20), "V-V");
    const neu = baueStoryKontext(gsLore(21), "V-V");
    expect(alt.w.gernEigen).toBe(0.25);
    expect(alt.deckelMax).toBe(1.2);
    expect(neu.w.gernEigen).toBe(0.6);
    expect(neu.w.meidenEigen).toBe(-0.75);
    expect(neu.deckelMax).toBe(2.4);
    expect(neu.deckelMin).toBe(-3.5);
  });

  it("Team-Gewichte schlagen die Lore-Zahlen (Peaches behalten ihr eigenes Gewicht)", () => {
    expect(baueStoryKontext(gsLore(22), "D-P").w.gernUnter).toBe(0.35);
  });

  it("Look: Waffenarten werden aus der Beschreibung gelesen", async () => {
    const { waffenArten } = await import("@/lib/ai/organic-squad/draft-story");
    expect([...waffenArten([{ art: "Katana" }, { art: "zwei Dolche" }, { art: "Sturmgewehr" }])].sort()).toEqual(["dolch", "klinge", "schuss"]);
    expect([...waffenArten([{ art: "Zauberstab" }, { art: "Kriegshammer" }, { art: "Rundschild" }])].sort()).toEqual(["magie", "schild", "wucht"]);
    expect(waffenArten([]).size).toBe(0);
    expect(waffenArten(undefined).size).toBe(0);
  });

  it("Look-Regeln gibt es nur mit Lore neu", () => {
    expect(baueStoryKontext(gs(23), "C-S").look.gernWaffe.size).toBe(0);
    expect(baueStoryKontext(gsLore(24), "C-S").look.gernWaffe.has("klinge")).toBe(true);
    expect(baueStoryKontext(gsLore(25), "D-P").deckelMax).toBe(3.4);
    expect(baueStoryKontext(gsLore(26), "V-D").look.meidenGeschlecht.has("maennlich")).toBe(true);
  });
});

describe("ki-draft-story: Tabellen-Nachschärfung (Stempel kiDraftTabelle, 20.12.)", () => {
  const succubus = (teil: Record<string, unknown> = {}) => spieler({ race: "Demon", subclasses: ["Succubus"], traitsPositive: ["Sexy", "Manipulative"], ...teil });

  it("alt = bit-gleich: keine Faktoren, keine Zusätze, keine Engel-Ausnahme", () => {
    const k = baueStoryKontext(gsLore(40), "D-P");
    expect(k.faktor.size).toBe(0);
    expect(k.engelAusnahme).toBe(false);
    expect(k.meidenRassen.has("plant")).toBe(false);
    expect(k.w.gernUnter).toBe(0.35);
    expect(baueStoryKontext(gsLore(41), "H-T").ausschluss.unter.size).toBe(0);
  });

  it("neu: Peaches bevorzugen Succubus vor Spielerin ohne Gern-Treffer, Pflanze und Elfe stehen unten", () => {
    const k = baueStoryKontext(gsTab(42), "D-P");
    const succ = storyDelta(k, succubus());
    const pflanze = spieler({ race: "Plant", subclasses: ["Warlord"], traitsPositive: ["Cool"] });
    const elfe = spieler({ race: "Elf", subclasses: ["Druid"], traitsPositive: ["Cool"] });
    const ohne = spieler({ race: "Human", subclasses: ["Wayfarer"] });
    expect(succ).toBeGreaterThan(storyDelta(k, ohne));
    expect(storyDelta(k, pflanze)).toBeLessThan(storyDelta(k, ohne));
    expect(storyDelta(k, elfe)).toBeLessThan(storyDelta(k, ohne));
  });

  it("neu: zaghafte Dämonin zählt nur leicht ab (Timid/FaintHearted halbe Stärke), bleibt vor der Spielerin ohne Gern-Treffer", () => {
    const alt = baueStoryKontext(gsLore(43), "D-P");
    const neu = baueStoryKontext(gsTab(44), "D-P");
    const zaghaft = succubus({ traitsNegative: ["FaintHearted"], traitsPositive: [] });
    const ohne = spieler({ race: "Human", subclasses: ["Wayfarer"] });
    const abzugAlt = storyPosten(alt, zaghaft).posten.find((p) => p.quelle.startsWith("Eigenschaft"))!.wert;
    const abzugNeu = storyPosten(neu, zaghaft).posten.find((p) => p.quelle.startsWith("Eigenschaft"))!.wert;
    expect(abzugAlt).toBeCloseTo(-0.9, 5);
    expect(abzugNeu).toBeCloseTo(-0.45, 5);
    expect(storyDelta(neu, zaghaft)).toBeGreaterThan(storyDelta(neu, ohne));
  });

  it("neu: Tyriana-Fall, Bild „dunkler Engel“ bei Dämonin/Succubus ist kein Meiden-Treffer (nur mit Stempel), ein echter Engel schon", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const { ladeSpielerLook, leereLookCache } = await import("@/lib/ai/organic-squad/draft-story");
    const datei = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "look-")), "spieler-optik.json");
    fs.writeFileSync(
      datei,
      JSON.stringify({
        tyriana: { wesen: "engel", geschlecht: "weiblich", waffen: [] },
        seraph: { wesen: "engel", geschlecht: "weiblich", waffen: [] },
      }),
    );
    leereLookCache();
    ladeSpielerLook(datei); // füllt den Zwischenspeicher, den `storyPosten` liest
    try {
      const tyriana = spieler({ id: "tyriana", race: "Demon", subclasses: ["Succubus"] });
      const seraph = spieler({ id: "seraph", race: "Human", subclasses: ["Wayfarer"] });
      const hatMeidenWesen = (kontextGs: never, sp: never) => storyPosten(baueStoryKontext(kontextGs, "D-P"), sp).posten.some((p) => p.quelle === "Wesen engel");
      expect(hatMeidenWesen(gsLore(45), tyriana)).toBe(true); // alt: wie vorher bestraft
      expect(hatMeidenWesen(gsTab(46), tyriana)).toBe(false); // neu: Dämonin/Succubus ist kein Engel
      expect(hatMeidenWesen(gsTab(47), seraph)).toBe(true); // ein echter Engel bleibt Meiden
    } finally {
      leereLookCache();
    }
  });

  it("neu: Cold Steel zieht Swashbuckler/Warrior vor Knight und Cleric, weiche Ritter fallen zurück", () => {
    const k = baueStoryKontext(gsTab(46), "C-S");
    const duellant = spieler({ subclasses: ["Swashbuckler"], traitsPositive: ["Disciplined"] });
    const ritter = spieler({ subclasses: ["Knight"], traitsPositive: ["Fair"] });
    const priesterRitter = spieler({ subclasses: ["Knight", "Cleric"], traitsNegative: ["Timid", "Altruistic"] });
    expect(storyDelta(k, duellant)).toBeGreaterThan(storyDelta(k, ritter));
    expect(storyDelta(k, ritter)).toBeGreaterThan(storyDelta(k, priesterRitter));
    expect(k.meidenEigen.has("timid") && k.meidenEigen.has("altruistic")).toBe(true);
  });

  it("neu: Silver Soldiers ziehen Bot vor Konstrukt-Rasse", () => {
    const k = baueStoryKontext(gsTab(47), "S-S");
    const bot = spieler({ race: "Human", subclasses: ["Bot"] });
    const puppe = spieler({ race: "Construct", subclasses: ["Wayfarer"] });
    expect(storyDelta(k, bot)).toBeGreaterThan(storyDelta(k, puppe));
  });

  it("neu: Suicide mag FiredUp/Renegade/Feisty, Hostile Takeover schließt Druid, Cleric, Guardian, Vigilante, God, Angel und Rasse Animal aus", () => {
    const ps = baueStoryKontext(gsTab(48), "P-S");
    expect(storyDelta(ps, spieler({ traitsPositive: ["FiredUp"] }))).toBeGreaterThan(storyDelta(ps, spieler({})));
    const ht = baueStoryKontext(gsTab(49), "H-T");
    for (const u of ["Druid", "Cleric", "Guardian", "Vigilante", "God", "Angel"]) expect(storyDelta(ht, spieler({ subclasses: [u] }))).toBe(AUSSCHLUSS_WERT);
    expect(storyDelta(ht, spieler({ race: "Animal" }))).toBe(AUSSCHLUSS_WERT);
    expect(storyDelta(ht, spieler({ race: "Alien", subclasses: ["Destroyer"] }))).toBeGreaterThan(0);
  });
});
