/**
 * LAUFZEIT ALS FORDERUNG (Chris 28.11.): „ne ich will mindestens 2 seasons oder raus … dann muss man schon einiges mehr bieten oder ihn
 * zum aktuellen VK gehen lassen“. Prueft die reine Regel (Fenster, Aufschlag, Absage), die Verhandlung (Forderung und Verdikt), dass die
 * KI dieselbe Funktion nutzt (Vertragswert-Gehalt, Kaufempfehlung) und den Stempel samt Rueckweg.
 * Doku: docs/design/verhandlungsfenster-laufzeit-28-11.md.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  annehmbareLaufzeiten,
  bewerteLaufzeit,
  LAUFZEIT_FORDERUNG,
  laufzeitFenster,
  laufzeitFestigkeit,
  laufzeitForderungsFaktor,
  naechsteAnnehmbareLaufzeit,
} from "@/lib/contracts/laufzeit-forderung";
import { angebotsGehaltFuer } from "@/lib/contracts/vertragswert-spielstand";
import type { Player } from "@/lib/data/olyDataTypes";
import { buildContractNegotiationPreview, buildPlayerContractPreference, recommendContractOfferForPlayer } from "@/lib/market/contract-negotiation-preview";
import { wirtschaftsRegel, wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";
import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { makePlayer, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const LANG = { idealLength: 4, preferredMinLength: 3, preferredMaxLength: 5 };
const MITTEL = { idealLength: 2, preferredMinLength: 2, preferredMaxLength: 4 };
const KURZ = { idealLength: 1, preferredMinLength: 1, preferredMaxLength: 2 };

describe("Fenster aus Wunschprofil und Festigkeit", () => {
  it("normal: das Wunschprofil", () => {
    expect(laufzeitFenster(LANG, 0.5)).toMatchObject({ wunsch: 4, mindest: 3, hoechst: 5, haltung: "normal" });
  });
  it("flexibel (schwacher Spieler): eine Saison weiter", () => {
    expect(laufzeitFenster(LANG, 0.1)).toMatchObject({ mindest: 2, hoechst: 5, haltung: "flexibel" });
    expect(laufzeitFenster(MITTEL, 0.1)).toMatchObject({ mindest: 1, hoechst: 5 });
  });
  it("fest (wertvoll und gut): hoechstens eine Saison um den Wunsch", () => {
    expect(laufzeitFenster(LANG, 0.9)).toMatchObject({ wunsch: 4, mindest: 3, hoechst: 5, haltung: "fest" });
    expect(laufzeitFenster({ idealLength: 5, preferredMinLength: 3, preferredMaxLength: 5 }, 0.9)).toMatchObject({ mindest: 4, hoechst: 5 });
    expect(laufzeitFenster(MITTEL, 0.9)).toMatchObject({ mindest: 2, hoechst: 3 });
  });
  it("Festigkeit: hoher Marktwert und gute Leistung bestehen eher auf ihrer Laenge", () => {
    const star = laufzeitFestigkeit({ mwPerzentil: 0.95, leistungsFaktor: 1.4 });
    const mitte = laufzeitFestigkeit({ mwPerzentil: 0.5, leistungsFaktor: 1 });
    const bank = laufzeitFestigkeit({ mwPerzentil: 0.1, leistungsFaktor: 0.8 });
    expect(star).toBeGreaterThanOrEqual(LAUFZEIT_FORDERUNG.FEST_AB);
    expect(mitte).toBeGreaterThanOrEqual(LAUFZEIT_FORDERUNG.FLEXIBEL_UNTER);
    expect(mitte).toBeLessThan(LAUFZEIT_FORDERUNG.FEST_AB);
    expect(bank).toBeLessThan(LAUFZEIT_FORDERUNG.FLEXIBEL_UNTER);
  });
});

describe("Aufschlag und Absage", () => {
  it("im Fenster: kein Aufschlag (der Rabatt nach Wunschlaufzeit bleibt allein)", () => {
    const f = laufzeitFenster(LANG, 0.5);
    for (const l of [3, 4, 5]) expect(bewerteLaufzeit(f, l)).toMatchObject({ aufschlagPct: 0, abgelehnt: false });
  });
  it("eine Saison unter der Mindestlaufzeit: +15 % bis +25 % je nach Festigkeit", () => {
    expect(bewerteLaufzeit(laufzeitFenster(LANG, 0.4), 2).aufschlagPct).toBeCloseTo(0.15 + 0.1 * 0.4, 4);
    expect(bewerteLaufzeit(laufzeitFenster(LANG, 0), 1).aufschlagPct).toBeCloseTo(0.15, 4); // flexibel: Mindest 2, also 1 = eine darunter
    expect(bewerteLaufzeit(laufzeitFenster(LANG, 1), 2).aufschlagPct).toBeCloseTo(0.25, 4);
  });
  it("mehr als eine Saison darunter: Absage („mindestens X Saisons oder ich gehe“)", () => {
    const f = laufzeitFenster(LANG, 0.5);
    expect(bewerteLaufzeit(f, 1)).toMatchObject({ abgelehnt: true, unter: 2 });
    expect(annehmbareLaufzeiten(f)).toEqual([2, 3, 4, 5]);
    expect(naechsteAnnehmbareLaufzeit(f, 1)).toBe(2);
  });
  it("Ueberlaenge kostet weniger: +4 % bis +8 % je Saison, keine Absage", () => {
    const f = laufzeitFenster(KURZ, 0.5);
    const b = bewerteLaufzeit(f, 4);
    expect(b.abgelehnt).toBe(false);
    expect(b.ueber).toBe(2);
    expect(b.aufschlagPct).toBeCloseTo(2 * (0.04 + 0.04 * 0.5), 4);
    expect(b.aufschlagPct).toBeLessThan(bewerteLaufzeit(laufzeitFenster(LANG, 0.5), 2).aufschlagPct);
  });
  it("ohne Fenster (Regel aus): Faktor 1, alle Laufzeiten", () => {
    expect(laufzeitForderungsFaktor(null, 1)).toBe(1);
    expect(annehmbareLaufzeiten(null)).toEqual([1, 2, 3, 4, 5]);
  });
});

function langSpieler(): Player {
  return makePlayer({ id: "p-lang", name: "Lang", salaryDemand: 8, displaySalary: 8, marketValue: 30, displayMarketValue: 30, traitsPositive: ["Loyal", "Disciplined"], traitsNegative: [] });
}

function vorschau(player: Player, laufzeit: number, mitFenster: boolean, angebot: number | null = null) {
  const pref = buildPlayerContractPreference(player, null)!;
  return buildContractNegotiationPreview({
    saveId: "lz",
    seasonId: "season-2",
    team: makeTeam({ teamId: "A-A", cash: 300, rosterLimit: 14 }),
    teamIdentity: makeTeamIdentity({ teamId: "A-A" }),
    teamStrategyProfile: null,
    player,
    rosterPlayers: [],
    contractLength: laufzeit,
    contractShape: pref.shapePreference,
    offeredSalary: angebot,
    laufzeitFenster: mitFenster ? laufzeitFenster(pref, 0.5) : null,
    seasonLabelBase: "Season 2",
  });
}

describe("Verhandlung: Forderung und Verdikt", () => {
  it("der lange Spieler hat ein langes Fenster", () => {
    const pref = buildPlayerContractPreference(langSpieler(), null)!;
    expect(pref.lengthPreference).toBe("long");
    expect(pref.preferredMinLength).toBe(3);
  });
  it("eine Saison unter seiner Mindestlaufzeit hebt die Forderung um genau den Aufschlag", () => {
    const ohne = vorschau(langSpieler(), 2, false);
    const mit = vorschau(langSpieler(), 2, true);
    const b = mit.laufzeitForderung!;
    expect(b.unter).toBe(1);
    expect(mit.expectedSalary! / ohne.expectedSalary!).toBeCloseTo(1 + b.aufschlagPct, 2);
    expect(mit.demandBreakdown.some((e) => e.key === "laufzeit_forderung")).toBe(true);
    expect(mit.warnings).toContain("laufzeit_unter_mindest_aufschlag");
  });
  it("im Fenster unveraendert (Rabatt nach Wunschlaufzeit unberuehrt)", () => {
    expect(vorschau(langSpieler(), 4, true).expectedSalary).toBe(vorschau(langSpieler(), 4, false).expectedSalary);
  });
  it("zwei Saisons darunter: Absage — auch mit doppeltem Geld", () => {
    const mit = vorschau(langSpieler(), 1, true);
    const doppelt = vorschau(langSpieler(), 1, true, (mit.expectedSalary ?? 0) * 2);
    for (const p of [mit, doppelt]) {
      expect(p.verdict).toBe("reject_not_about_money");
      expect(p.acceptChance).toBe(0);
      expect(p.warnings).toContain("laufzeit_unter_mindestlaufzeit");
      expect(p.counterConditions?.contractLength).toBeGreaterThanOrEqual(3);
    }
    // Ohne Regel waere es verhandelbar gewesen.
    expect(vorschau(langSpieler(), 1, false, (mit.expectedSalary ?? 0) * 2).verdict).not.toBe("reject_not_about_money");
  });
  it("jeder neue Hinweis-Code ist uebersetzt", () => {
    for (const code of ["laufzeit_unter_mindestlaufzeit", "laufzeit_unter_mindest_aufschlag", "laufzeit_ueber_hoechst_aufschlag"]) {
      expect(formatNegotiationSignalLabel(code)).not.toContain("noch ohne Übersetzung");
    }
  });
});

describe("KI gleich Mensch: dieselbe Forderungsfunktion", () => {
  it("das Gehalt, mit dem der Vertragswert W rechnet, traegt denselben Aufschlag wie die Verhandlung", () => {
    const player = langSpieler();
    const fenster = laufzeitFenster(buildPlayerContractPreference(player, null)!, 0.5);
    const ohne = angebotsGehaltFuer({ player, basisGehalt: 10 });
    const mit = angebotsGehaltFuer({ player, basisGehalt: 10, laufzeitFenster: fenster });
    for (const l of [1, 2, 3, 4, 5]) {
      expect(mit(l, "balanced") / ohne(l, "balanced")).toBeCloseTo(laufzeitForderungsFaktor(fenster, l), 6);
    }
    const verhandlung = vorschau(player, 2, true).expectedSalary! / vorschau(player, 2, false).expectedSalary!;
    expect(mit(2, "balanced") / ohne(2, "balanced")).toBeCloseTo(verhandlung, 2);
  });
  it("die KI-Kaufempfehlung bietet nie eine Laufzeit an, die er ablehnt (auch in Saison 1)", () => {
    const player = langSpieler();
    const fenster = laufzeitFenster(buildPlayerContractPreference(player, null)!, 0.9);
    for (const isFirstSeason of [true, false]) {
      for (const teamCash of [5, 50, 500]) {
        const r = recommendContractOfferForPlayer({ player, teamCash, marketValue: 30, isFirstSeason, laufzeitFenster: fenster });
        expect(bewerteLaufzeit(fenster, r.contractLength).abgelehnt).toBe(false);
      }
    }
  });
});

describe("Stempel und Rueckweg", () => {
  afterEach(() => vi.unstubAllEnvs());
  const gs = (laufzeitForderung?: "alt" | "neu") => ({
    season: { id: "season-2" },
    seasonState: { seasonId: "season-2", wirtschaftsRegeln: { seasonId: "season-2", quote: "neu", anker: "neu", kernschutz: "neu", ...(laufzeitForderung ? { laufzeitForderung } : {}) } },
  });
  it("neue Saison: an; OLY_LAUFZEIT_FORDERUNG=aus: alt", () => {
    expect(wirtschaftsRegelnFuerNeueSaison("season-2").laufzeitForderung).toBe("neu");
    vi.stubEnv("OLY_LAUFZEIT_FORDERUNG", "aus");
    expect(wirtschaftsRegelnFuerNeueSaison("season-2").laufzeitForderung).toBe("alt");
  });
  it("Altstempel ohne Feld = alt (laufender Spielstand erst ab dem naechsten Saisonwechsel)", () => {
    expect(wirtschaftsRegel(gs() as never, "laufzeitForderung")).toBe("alt");
    expect(wirtschaftsRegel(gs("neu") as never, "laufzeitForderung")).toBe("neu");
  });
  it("Notbremse aus-sofort schaltet auch gestempelte Saisons ab", () => {
    vi.stubEnv("OLY_LAUFZEIT_FORDERUNG", "aus-sofort");
    expect(wirtschaftsRegel(gs("neu") as never, "laufzeitForderung")).toBe("alt");
  });
});
