import { describe, expect, it } from "vitest";

import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { bestechungTexte, SAGT_VORHER, type BestechungsTextLage } from "@/lib/ereignisse/bestechung-texte";
import { BESTECHUNG_ABSAETZE, BESTECHUNG_SCHIRIS } from "@/lib/ereignisse/bestechung-texte-daten";
import { ziehEreignisse } from "@/lib/ereignisse/takt";
import { neigungAusBuch } from "@/lib/resolve/bestechung-spieltag";
import { STIMMEN } from "@/lib/text/stimmen";
import { leeresGedaechtnis } from "@/lib/text/textbausteine";
import type { BestechungsEintrag, GameState } from "@/lib/data/olyDataTypes";

const basis: BestechungsTextLage = {
  saat: "s", name: "Nameeins", stimme: "hitzkopf", haltung: "normal", moral: "mittel", erg: "s", wirk: "g", letzte: null,
  schiri: "ottokar", gegner: "Gegnerklub", beim: "beim Football", betrag: "0,8 C", mitspieler: "Namezwei", imSpiel: false,
};

describe("Kabinenbrief: Bausteine", () => {
  it("baut in jeder Lage einen Brief mit genau einem Betrag, vier Saetzen und vier Reaktionen", () => {
    const fehler: string[] = [];
    const schiris = Object.keys(BESTECHUNG_SCHIRIS);
    let i = 0;
    for (const stimme of STIMMEN)
      for (const erg of ["s", "n", "u"] as const)
        for (const wirk of ["g", "v", "a"] as const)
          for (const letzte of [null, 1, 2, 3, 4] as const)
            for (const haltung of ["einsichtig", "normal", "stur"] as const)
              for (const moral of ["gut", "mittel", "schlecht"] as const)
                for (const imSpiel of [false, true]) {
                  const l = { ...basis, saat: `p${i}`, stimme, erg, wirk, letzte, haltung, moral, imSpiel, schiri: schiris[i++ % schiris.length]!, mitspieler: i % 3 ? "Namezwei" : null };
                  const b = bestechungTexte(l, leeresGedaechtnis());
                  const wo = `${stimme} ${erg}${wirk} ${letzte} ${haltung} ${moral} ${imSpiel}`;
                  if (!b) { fehler.push(`kein Brief ${wo}`); continue; }
                  const text = b.absaetze.join("\n");
                  if ((text.match(/0,8 C/g) ?? []).length !== 1) fehler.push(`Betrag ${wo}`);
                  if (/[{}]|undefined/.test(text)) fehler.push(`Platzhalter ${wo}`);
                  if (imSpiel && /vor dem Spiel|vorm Spiel/i.test(text)) fehler.push(`Zeitpunkt ${wo}`);
                  if (b.antworten.some((a) => !a.satz || !a.reaktion)) fehler.push(`Antwort ${wo}`);
                }
    expect(fehler.slice(0, 10)).toEqual([]);
  }, 120_000);

  it("kennzeichnet Absaetze mit „vor dem Spiel“", () => {
    expect(BESTECHUNG_ABSAETZE.filter((b) => SAGT_VORHER.test(b.text)).length).toBeGreaterThan(20);
  });
});

function spielstand(human: boolean, antworten: Array<1 | 2 | 3 | 4> = []): GameState {
  const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] };
  const faelle: BestechungsEintrag[] = [
    ...antworten.map((antwort, i) => ({ seasonId: "season-1", matchdayId: `alt-${i}`, teamId: "A", spielerId: "a1", disziplinId: "football", schiriId: "schiri-ottokar", zeitpunkt: "vorher" as const, preisCent: 80, ausgang: "wirkt" as const, spaeterAufgeflogen: false, antwort, antwortAb: 1 })),
    { seasonId: "season-1", matchdayId: "md-4", teamId: "A", spielerId: "a1", disziplinId: "football", schiriId: "schiri-ottokar", zeitpunkt: "vorher", preisCent: 80, ausgang: "wirkt", spaeterAufgeflogen: false },
  ];
  return {
    season: { id: "season-1", matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-5" },
    teams: [{ teamId: "A", name: "Alpha", cash: 50, humanControlled: human }],
    players: [{ id: "a1", name: "Skel", gender: "m", traitsPositive: [], traitsNegative: ["Cheater", "Feisty"] }],
    rosters: [{ id: "r-a1", teamId: "A", playerId: "a1", salary: 5 }],
    teamIdentities: [{ teamId: "A", manners: 9 }],
    playerMoraleState: [{ playerId: "a1", teamId: "A", morale: 60, contractIntent: "open", reasons: [] }],
    seasonState: { seasonId: "season-1", bestechungsBuch: { faelle }, ereignisse: stempel, teamControlSettings: {} },
  } as unknown as GameState;
}

const zieh = (gs: GameState) => ziehEreignisse(gs, { saveId: "s", spieltag: 5 });
const brief = (gs: GameState) => ereignisEintraege(gs).find((e) => e.katalogNr === "B01")!;
const moral = (gs: GameState) => gs.playerMoraleState![0]!.morale;
const fall = (gs: GameState) => gs.seasonState.bestechungsBuch!.faelle.at(-1)!;

describe("Kabinenbrief: Zustellen und Antworten", () => {
  it("legt dem Manager den Brief mit vier Antworten vor und zahlt aus der Kasse", () => {
    const gs = zieh(spielstand(true));
    const e = brief(gs);
    expect(e.optionen?.map((o) => o.label)).toEqual(["Zahlen und loben", "Zahlen und verbieten", "Nicht zahlen", "Nicht zahlen und bestrafen"]);
    expect(e.standardOptionId).toBe("3");
    expect(e.antwort).toBeFalsy();
    const r = beantworteEreignis(gs, { eintragId: e.id, optionId: "1", von: "mensch", saveId: "s" });
    expect(r.ok).toBe(true);
    expect(r.gameState.teams[0]!.cash).toBeCloseTo(49.2, 2);
    // stur: +8
    expect(moral(r.gameState)).toBe(68);
    expect(fall(r.gameState).antwort).toBe(1);
  });

  it("zweimal nicht bezahlt fuehrt zum Wechselwunsch, nach einem Sieg kostet das Nein mehr", () => {
    const gs = zieh(spielstand(true, [3]));
    const r = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "4", von: "mensch", saveId: "s" });
    expect(r.gameState.seasonState.wechselWuensche).toMatchObject([{ playerId: "a1", teamId: "A", beschwerde: "bestechung" }]);
    expect(r.gameState.teams[0]!.cash).toBeCloseTo(50.8, 2); // Strafe in den Liga-Topf, die Liga ist hier nur dieses Team
    expect(brief(r.gameState).antwort?.wirkung.map((f) => f.art)).toContain("wechselwunsch");
  });

  it("KI-Klubs antworten sofort nach Manieren, ohne Textablage", () => {
    const gs = zieh(spielstand(false));
    expect(brief(gs).antwort?.optionId).toBe("4");
    expect(brief(gs).text).toBeUndefined();
  });

  it("delegierte Manager zahlen nicht", () => {
    const roh = spielstand(true);
    const gs = zieh({ ...roh, seasonState: { ...roh.seasonState, teamControlSettings: { A: { controlMode: "manual", delegation: { bereiche: { ereignisse: "ki" } } } } } } as unknown as GameState);
    expect(brief(gs).antwort?.optionId).toBe("3");
    expect(gs.teams[0]!.cash).toBe(50);
  });

  it("Neigung zaehlt Antworten erst ab dem Spieltag danach", () => {
    const buch = spielstand(true, [1, 1]).seasonState.bestechungsBuch!.faelle;
    expect(neigungAusBuch(buch, "a1", "season-1", 1)).toBe(1);
    expect(neigungAusBuch(buch, "a1", "season-1", 2)).toBeCloseTo(2.25);
  });
});
