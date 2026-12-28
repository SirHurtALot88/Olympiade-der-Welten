import { describe, expect, it } from "vitest";

import { LEISTUNGS_GEHALT, leistungsGehaltFaktorFuer, leistungsZuschlag, type LeistungsGehaltBuch } from "@/lib/contracts/leistungs-gehalt";
import { leistungsGruppe } from "@/lib/contracts/leistungs-gehalt-spielstand";
import { leistungsGehaltAktivFuer, stempleLeistungsGehalt, stempleLeistungsGehaltNeuesSpiel } from "@/lib/resolve/leistungs-gehalt";
import { vertragsCharakterText, vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";

const stand = (extra: Record<string, unknown> = {}) => ({ season: { id: "season-2" }, seasonState: { seasonId: "season-2", ...extra } }) as never;
const buch: LeistungsGehaltBuch = { saison: "season-1", rest: 0.85, gruppen: [{ n: 100, ids: ["a", "b"] }] };

describe("Leistungs-Gehalt", () => {
  it("gibt den besten 30 % mehr und laeuft bis zum Viertel auf null", () => {
    expect(leistungsZuschlag(0, 100)).toBeCloseTo(LEISTUNGS_GEHALT.max);
    expect(leistungsZuschlag(14, 100)).toBeCloseTo(0.15);
    expect(leistungsZuschlag(25, 100)).toBe(0);
    expect(leistungsZuschlag(99, 100)).toBe(0);
  });

  it("haelt nur das obere Viertel nach Punkten fest, ohne Punkte zaehlt niemand", () => {
    const punkte = new Map(Array.from({ length: 8 }, (_, i) => [`s${i}`, i] as const));
    expect(leistungsGruppe(punkte)).toEqual({ n: 7, ids: ["s7", "s6"] });
    expect(leistungsGruppe(new Map([["x", 0]]))).toBeNull();
  });

  it("gilt nur in neu angelegten Spielen", () => {
    const neu = stempleLeistungsGehaltNeuesSpiel(stand());
    expect(leistungsGehaltAktivFuer(neu)).toBe(true);
    const laufend = stempleLeistungsGehalt(stand());
    expect(leistungsGehaltAktivFuer(laufend)).toBe(false);
  });

  it("rechnet Aufschlag fuer die Liste, den Ausgleich fuer alle anderen, ohne Regel nichts", () => {
    const neu = stempleLeistungsGehaltNeuesSpiel(stand({ leistungsGehalt: buch }));
    expect(leistungsGehaltFaktorFuer(neu, "a")).toBeCloseTo(1.3);
    expect(leistungsGehaltFaktorFuer(neu, "unbekannt")).toBe(0.85);
    expect(leistungsGehaltFaktorFuer(stempleLeistungsGehalt(stand({ leistungsGehalt: buch })), "a")).toBe(1);
  });
});

describe("Vertrags-Charakter", () => {
  it("gibt dem Profi kein Etikett", () => {
    expect(vertragsCharakterText("profi")).toBeNull();
    expect(vertragsCharakterText("soeldner", true)?.wort).toBe("Söldnerin");
  });

  it("errechnet sich nur aus den vorhandenen Werten", () => {
    expect(["treu", "soeldner", "titeljaeger", "weltenbummler", "profi"]).toContain(vertragsCharakterVon({ traitsPositive: ["Loyal"], traitsNegative: [] } as never));
  });
});
