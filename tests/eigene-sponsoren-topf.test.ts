import { describe, expect, it } from "vitest";

import { berechneTopf, type SponsorLiga, type TopfEingabe, type TopfTeamEingabe } from "@/lib/sponsors/sponsor-topf-modell";

/** 32 Teams, zwei Ligen zu 16 (wie das Mehrsaisons-Spiel vom 21.12.). `kosten` ist der Hebel: so streuen die Gehaelter am Stichtag. */
function liga(nr: SponsorLiga, kosten: number): TopfTeamEingabe[] {
  return Array.from({ length: 16 }, (_, i) => ({
    teamId: `L${nr}-${i + 1}`,
    liga: nr,
    erwartungsrang: i + 1,
    beliebtheit: 3 + ((i * 7) % 10) / 2,
    passungRoh: 1,
    treue: 0,
    kosten: kosten - i * 0.5,
    planEinnahmen: 9 + (i % 4),
    kaderwert: nr === 1 ? 260 - i * 3 : 200 - i * 3,
  }));
}

function eingabe(kosten: number, extra: Partial<TopfEingabe> = {}): TopfEingabe {
  return { teams: [...liga(1, kosten), ...liga(2, kosten)], faktor: 1 / 3, saison1: true, kaderErsatz: 1, betriebsteilVorjahr: null, uebertrag: 0, ...extra };
}

const summeGrund = (e: ReturnType<typeof berechneTopf>, l: SponsorLiga) => Object.entries(e.teams).filter(([id]) => id.startsWith(`L${l}-`)).reduce((s, [, t]) => s + t.grundbetrag, 0);

describe("eigene Sponsoren: fester Topf statt Kosten am Stichtag", () => {
  it("ohne festen Topf folgt der Topf den Gehaeltern am Stichtag (Befund 21.12.: Kader von zehn mit 34 C Kosten gegen 98 C nach den Kaeufen)", () => {
    const klein = berechneTopf(eingabe(34, { ohneBremse: true, kaderErsatz: 0 }));
    const gross = berechneTopf(eingabe(98, { ohneBremse: true, kaderErsatz: 0 }));
    expect(gross.topf).toBeGreaterThan(klein.topf * 2.5);
    expect(klein.hauptTopf).toBeLessThan(gross.hauptTopf / 3);
  });

  it("mit festem Topf ist die Summe unabhaengig von Kosten, Kader-Ersatz, Bremse, Uebertrag und Liga-Wert-Korrektur", () => {
    const fest = 18 * 32 * 1;
    const a = berechneTopf(eingabe(34, { festerTopf: fest }));
    const b = berechneTopf(eingabe(98, { festerTopf: fest, uebertrag: 40, wertKorrektur: 25, betriebsteilVorjahr: 100 }));
    expect(a.topf).toBe(fest);
    expect(b.topf).toBe(fest);
    expect(a.kaderErsatz).toBe(0);
    expect(b.uebertrag).toBe(0);
    expect(b.wertKorrektur).toBe(0);
    expect(a.hauptTopf).toBeCloseTo(b.hauptTopf, 6);
    expect(a.hauptTopf).toBeGreaterThan(fest * 0.9);
  });

  it("die Grundbetraege beider Ligen ergeben die Summe des Hauptsponsor-Topfs, Liga 1 bekommt mehr als Liga 2", () => {
    const e = berechneTopf(eingabe(34, { festerTopf: 18 * 32 }));
    const summe = summeGrund(e, 1) + summeGrund(e, 2);
    expect(summe).toBeCloseTo(e.hauptTopf, 0);
    expect(summeGrund(e, 1)).toBeGreaterThan(summeGrund(e, 2));
    for (const t of Object.values(e.teams)) expect(t.grundbetrag).toBeGreaterThan(10);
  });

  it("der Faktor skaliert den festen Topf nicht von selbst (er ist schon eingerechnet), nur Steigung und Farb-Toepfe folgen ihm", () => {
    const a = berechneTopf(eingabe(34, { festerTopf: 576, faktor: 1 / 3 }));
    const b = berechneTopf(eingabe(34, { festerTopf: 576, faktor: 2 / 3 }));
    expect(a.topf).toBe(b.topf);
    expect(b.farbTopf[0]).toBeGreaterThan(a.farbTopf[0]);
  });
});
