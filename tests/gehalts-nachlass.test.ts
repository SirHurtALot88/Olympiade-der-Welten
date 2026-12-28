/** GEHALTSNACHLASS (Chris 24.12.): wer zum Klub will, gibt beim Gehalt nach, höchstens 25 %, Gierige weniger (`docs/regeln/gehalts-nachlass.md`). */
import { describe, expect, it } from "vitest";
import { GEHALTS_NACHLASS, gehaltsNachlass, gehaltsNachlassTitel, type GehaltsNachlassEingabe } from "@/lib/contracts/gehalts-nachlass";
import { buildContractNegotiationPreview } from "@/lib/market/contract-negotiation-preview";
import { makePlayer, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const basis: GehaltsNachlassEingabe = {
  teamFit: 30,
  spielerStaerke: 90,
  mitspielerStaerken: [50, 55, 60, 62, 64, 66, 68, 70, 72, 74],
  ruf: 80,
  traits: [],
};

describe("gehaltsNachlass (Rechnung)", () => {
  it("passt alles: genau die Obergrenze 25 %, nie mehr", () => {
    expect(gehaltsNachlass(basis).anteil).toBe(GEHALTS_NACHLASS.MAX);
    expect(gehaltsNachlass({ ...basis, teamFit: 99, ruf: 100, traits: ["Loyal"] }).anteil).toBe(GEHALTS_NACHLASS.MAX);
    expect(gehaltsNachlass(basis).stufe).toBe("unbedingt");
  });

  it("guter Fit ohne Sonderstellung: rund 10 bis 15 %", () => {
    const n = gehaltsNachlass({ ...basis, teamFit: 16, spielerStaerke: 66, ruf: 65 });
    expect(n.anteil).toBeGreaterThanOrEqual(0.1);
    expect(n.anteil).toBeLessThanOrEqual(0.15);
    expect(n.stufe).toBe("gern");
  });

  it("negativer Fit, angefressen oder nichts passt: kein Nachlass", () => {
    expect(gehaltsNachlass({ ...basis, teamFit: -1 }).anteil).toBe(0);
    expect(gehaltsNachlass({ ...basis, angefressen: true }).anteil).toBe(0);
    expect(gehaltsNachlass({ teamFit: 3, spielerStaerke: 40, mitspielerStaerken: basis.mitspielerStaerken, ruf: 40, traits: [] })).toMatchObject({ anteil: 0, stufe: "nichts" });
  });

  it("Gierige geben weniger nach, Treue mehr", () => {
    const halb = { ...basis, teamFit: 15, spielerStaerke: 66, ruf: 65 };
    const normal = gehaltsNachlass(halb).anteil;
    const soeldner = gehaltsNachlass({ ...halb, traits: ["Mercenary"] });
    expect(soeldner.anteil).toBeCloseTo(normal * GEHALTS_NACHLASS.GIER.mercenary!, 3);
    expect(soeldner.gruende.map((g) => g.text).join(" ")).toContain("Söldner");
    expect(gehaltsNachlass({ ...halb, traits: ["Diva", "Mercenary"] }).anteil).toBe(soeldner.anteil);
    expect(gehaltsNachlass({ ...halb, traits: ["Loyal"] }).anteil).toBeGreaterThan(normal);
  });

  it("im leeren Kader ist niemand „Stammspieler“", () => {
    expect(gehaltsNachlass({ ...basis, mitspielerStaerken: [] }).gruende.map((g) => g.key)).not.toContain("stammplatz");
    const wenige = gehaltsNachlass({ ...basis, mitspielerStaerken: [50, 55], teamFit: 0, ruf: 0 }).anteil;
    expect(wenige).toBeCloseTo((GEHALTS_NACHLASS.STAMM_MAX * 2) / GEHALTS_NACHLASS.STAMM_KADER_VOLL, 3);
  });

  it("Überschrift je Stufe und bei Verlängerung", () => {
    expect(gehaltsNachlassTitel(gehaltsNachlass(basis), false)).toBe("Will unbedingt zu uns");
    expect(gehaltsNachlassTitel(gehaltsNachlass(basis), true)).toBe("Will unbedingt bleiben");
  });
});

describe("Gehaltsnachlass in der Verhandlung", () => {
  const spieler = makePlayer({ id: "p-nachlass", ovr: 80 });
  const eingabe = {
    saveId: "s",
    seasonId: "season-1",
    teamId: "T1",
    team: makeTeam({ teamId: "T1" }),
    teamIdentity: makeTeamIdentity({ teamId: "T1" }),
    teamStrategyProfile: null,
    player: spieler,
    rosterPlayers: Array.from({ length: 10 }, (_, i) => makePlayer({ id: `m${i}`, ovr: 50 + i })),
    contractLength: 2,
    contractShape: "balanced" as const,
    offeredSalary: null,
    seasonLabelBase: "Saison 1",
  };
  const ruf = { ruf: 80, alsForderung: false, verlaengerung: false };

  it("ohne Regel rechnet die Vorschau unverändert", () => {
    const ohne = buildContractNegotiationPreview(eingabe);
    const aus = buildContractNegotiationPreview({ ...eingabe, gehaltsNachlass: null });
    expect(aus.acceptThresholdSalary).toBe(ohne.acceptThresholdSalary);
    expect(aus.gehaltsNachlass).toBeNull();
  });

  it("Mensch: Forderung bleibt, aber er sagt früher zu, nie unter 75 %", () => {
    const ohne = buildContractNegotiationPreview(eingabe);
    const mit = buildContractNegotiationPreview({ ...eingabe, gehaltsNachlass: ruf });
    expect(mit.expectedSalary).toBe(ohne.expectedSalary);
    expect(mit.gehaltsNachlass?.gruende.join(" ")).toContain("Stammspieler");
    const forderung = mit.expectedSalary!;
    expect(mit.acceptThresholdSalary!).toBeLessThan(ohne.acceptThresholdSalary!);
    expect(mit.acceptThresholdSalary!).toBeGreaterThanOrEqual(Math.round(forderung * 75) / 100 - 0.01);
    const zusage = buildContractNegotiationPreview({ ...eingabe, gehaltsNachlass: ruf, offeredSalary: mit.acceptThresholdSalary });
    expect(zusage.verdict).toBe("accept");
    expect(mit.rejectThresholdSalary!).toBeLessThan(mit.moneyThresholdSalary!);
  });

  it("KI-Abschluss: die Forderung selbst sinkt um den Nachlass", () => {
    const ohne = buildContractNegotiationPreview(eingabe);
    const ki = buildContractNegotiationPreview({ ...eingabe, gehaltsNachlass: { ...ruf, alsForderung: true } });
    expect(ki.expectedSalary!).toBeLessThan(ohne.expectedSalary!);
    expect(ki.expectedSalary!).toBeGreaterThanOrEqual(ohne.expectedSalary! * 0.75 - 0.01);
    expect(ki.offeredSalary).toBe(ki.expectedSalary);
    expect(ki.demandBreakdown.some((z) => z.key === "gehalts_nachlass")).toBe(true);
  });

  it("KI-Abschluss: ein Star ueber 2 Saisons bekommt keinen Nachlass auf die Forderung, bis 2 Saisons schon", () => {
    const star = { mindest: 1, wunsch: 4, hoechst: 5, festigkeit: 0.5, haltung: "offen" as never, star: true };
    const ki = { ...ruf, alsForderung: true };
    for (const contractLength of [2, 3, 4]) {
      const ohne = buildContractNegotiationPreview({ ...eingabe, contractLength, laufzeitFenster: star });
      const mit = buildContractNegotiationPreview({ ...eingabe, contractLength, laufzeitFenster: star, gehaltsNachlass: ki });
      if (contractLength <= 2) expect(mit.expectedSalary!).toBeLessThan(ohne.expectedSalary!);
      else expect(mit.expectedSalary).toBe(ohne.expectedSalary);
    }
  });

  it("die Schmerzgrenze bleibt der Boden", () => {
    const ohne = buildContractNegotiationPreview(eingabe);
    const gehalt = ohne.expectedSalary! * 0.95;
    const mit = buildContractNegotiationPreview({ ...eingabe, gehaltsNachlass: ruf, schmerzgrenze: { gehalt, anteil: 0.95 } });
    expect(mit.acceptThresholdSalary!).toBeGreaterThanOrEqual(gehalt - 0.01);
  });
});
