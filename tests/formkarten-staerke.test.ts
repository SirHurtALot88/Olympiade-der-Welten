import { describe, expect, it } from "vitest";
import { buildAiFormCardSeasonPlan, type FormCardSeasonPlanSlot } from "@/lib/ai/ai-form-card-season-plan";
import { formkartenZerlegungFuerSpieler } from "@/lib/lineups/formkarten-farbregel";
import { kapitaenArenaAnzeigeFuer, kapitaenArenaZuschlagFuer, rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";
import { farbregelAusRegeln, resolveFormMoralRegeln } from "@/lib/morale/form-moral-regeln";

function spielstand(format: "alt" | "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      formkartenRegel: { seasonId: "season-1", regel: "plusminus" },
      formkartenStaerke: { seasonId: "season-1", wechsel: [{ ab: null, format }] },
    },
  } as never;
}

describe("Formkarten Staerke (16.12.): +4 gibt +4, passende Farbe +8", () => {
  const karte = { wert: 4, farbe: "red" };
  const summe = (regeln: ReturnType<typeof resolveFormMoralRegeln>, disziplinFarbe: string, spielerFarbe: string) =>
    formkartenZerlegungFuerSpieler({ karten: [karte], disziplinFarbe, spielerFarbe, regel: farbregelAusRegeln(regeln) ?? undefined }).summe;

  it("neuer Stempel: +4 fuer alle, +8 bei passender Disziplinfarbe, Traeger +2 dazu", () => {
    const regeln = resolveFormMoralRegeln({}, spielstand("neu"), "md-1");
    expect(regeln.staerke).toBe(true);
    expect(summe(regeln, "green", "yellow")).toBe(4);
    expect(summe(regeln, "red", "yellow")).toBe(8);
    expect(summe(regeln, "green", "red")).toBe(6);
    expect(summe(regeln, "red", "red")).toBe(10);
  });

  it("Rueckweg alt: halber Wert wie seit 18.11.", () => {
    const regeln = resolveFormMoralRegeln({}, spielstand("alt"), "md-1");
    expect(regeln.staerke).toBeUndefined();
    expect(summe(regeln, "green", "yellow")).toBe(2);
    expect(summe(regeln, "red", "yellow")).toBe(4);
  });
});

describe("Formkarten Staerke: Minuskarten ueber die Saison verteilt", () => {
  const slots: FormCardSeasonPlanSlot[] = [];
  for (let tag = 1; tag <= 20; tag += 1) {
    for (const seite of ["d1", "d2"] as const) {
      slots.push({ matchdayIndex: tag, matchdayId: `md-${tag}`, disciplineSide: seite, disciplineId: seite === "d1" ? "klein" : "klein-b", color: "red", playerCount: 2 });
    }
  }
  const karten = Array.from({ length: 14 }, (_, i) => [
    { id: `p${i}`, value: [2, 4, 6, 8][i % 4]!, color: "red" as const },
    { id: `m${i}`, value: -[2, 4, 6, 8][(i + 1) % 4]!, color: "red" as const },
  ]).flat();
  const minusInTagen = (plan: ReturnType<typeof buildAiFormCardSeasonPlan>, bis: number) =>
    [...plan.entryByCardId.values()].filter((e) => e.slot.matchdayIndex <= bis && e.cardId.startsWith("m")).length;

  it("ohne Schalter liegen fast alle Minuskarten in den ersten Tagen, mit Schalter etwa anteilig", () => {
    const alt = buildAiFormCardSeasonPlan({ cards: karten, slots });
    const neu = buildAiFormCardSeasonPlan({ cards: karten, slots, minusVerteilen: true });
    expect(minusInTagen(alt, 7)).toBeGreaterThanOrEqual(12);
    expect(minusInTagen(neu, 7)).toBeLessThanOrEqual(7);
    expect(minusInTagen(neu, 7)).toBeGreaterThanOrEqual(3);
    expect(neu.unplacedCardIds).toEqual([]);
  });

  it("deterministisch: gleiche Eingabe, gleicher Plan", () => {
    const a = buildAiFormCardSeasonPlan({ cards: karten, slots, minusVerteilen: true });
    const b = buildAiFormCardSeasonPlan({ cards: karten, slots, minusVerteilen: true });
    expect([...a.entryByCardId.entries()]).toEqual([...b.entryByCardId.entries()]);
  });
});

describe("Formkarten Staerke: Kapitaen je Disziplin gleich stark", () => {
  const mitKapitaen = (format: "alt" | "neu") =>
    ({
      ...(spielstand(format) as object),
      seasonState: {
        ...(spielstand(format) as { seasonState: object }).seasonState,
        kapitaenRegel: { seasonId: "season-1", regel: "an" },
      },
    }) as never;
  const zuschlag = (format: "alt" | "neu", d: string) => kapitaenArenaZuschlagFuer({ gameState: mitKapitaen(format), isCaptain: true, eignung: 50, disciplineId: d, matchdayId: "md-1" });

  it("neuer Stempel nimmt die Faktoren der Gleich-Tabelle, alter die von 28.11.", () => {
    expect(zuschlag("neu", "basketball")).toBe(kapitaenZuschlag(50, "basketball", true));
    expect(zuschlag("alt", "basketball")).toBe(kapitaenZuschlag(50, "basketball", false));
    expect(zuschlag("neu", "basketball")).toBeLessThan(zuschlag("alt", "basketball"));
    // Zeitfahren bekam bisher zu wenig, bekommt jetzt mehr.
    expect(zuschlag("neu", "time-trial")).toBeGreaterThan(zuschlag("alt", "time-trial"));
  });

  it("sichtbar sind in JEDER Disziplin 30 % der Eignung, der Motor gleicht je Disziplin aus (Chris 18.12.)", () => {
    const g = mitKapitaen("neu");
    for (const d of ["breaking", "hockey", "basketball", "time-trial", "tdm"]) {
      const sichtbar = kapitaenArenaAnzeigeFuer({ gameState: g, isCaptain: true, eignung: 50, disciplineId: d, matchdayId: "md-1" });
      expect(sichtbar).toBe(15);
    }
    // Hockey bucht mehr als 30 %; die Zeile zeigt den gebuchten Wert (Chris 22.12.: ueberall dieselbe Zahl) und nennt die Teilung im Text.
    const gebucht = zuschlag("neu", "hockey");
    const wert = rechneArenaWert({ disciplineId: "hockey", basis: 50, kapitaen: gebucht, kapitaenAnzeige: 15, kapitaenGleich: true, disziplinName: "Hockey" });
    const zeile = wert.schritte.find((s) => s.art === "kapitaen")!;
    expect(zeile.delta).toBe(gebucht);
    const zahl = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    expect(zeile.text).toBe(`15,0 Kapitän + ${zahl(gebucht - 15)} Ausgleich im Hockey`);
    expect(wert.arenaWert).toBe(50 + gebucht);
    // Alter Stempel: Anzeige = Buchung wie bisher.
    expect(kapitaenArenaAnzeigeFuer({ gameState: mitKapitaen("alt"), isCaptain: true, eignung: 50, disciplineId: "hockey", matchdayId: "md-1" })).toBe(zuschlag("alt", "hockey"));
  });
});
