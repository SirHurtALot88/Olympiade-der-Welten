import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ATTRIBUT_SKALA_ATTRIBUTE,
  ATTRIBUT_SKALA_ZIELE,
  knotenAbbildung,
  knotenSteigung,
  messeKnoten,
  mittelAttribute,
  mittlereSteigung,
  profilGlaettung,
  streckeProfil,
  streckeSpielerWerte,
  type Attribute,
} from "@/lib/alter/attribut-streckung";
import { streckeNeuesSpiel } from "@/lib/alter/attribut-skala-neues-spiel";
import {
  attributSkalaAktivFuer,
  attributSkalaFaktorFuer,
  attributSkalaFuer,
  attributSkalaSchalter,
  gesamtwertAufAlteSkala,
  gesamtwertAufNeueSkala,
  stempleAttributSkala,
  stempleAttributSkalaNeuesSpiel,
} from "@/lib/resolve/attribut-skala";
import { ENTWICKLUNGS_PARAMETER_NEU8, skaliereParameter } from "@/lib/training/entwicklung-neu";
import { stempleStaerkeAnker, staerkeAufSkala, staerkeAnkerFuer } from "@/lib/resolve/staerke-anker";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const ENV = ["OLY_ATTRIBUT_SKALA", "NEXT_PUBLIC_OLY_ATTRIBUT_SKALA"] as const;
const gemerkt: Record<string, string | undefined> = {};

/** Kleiner deterministischer Zufall. */
function zufall(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function welt(n = 400): GameState {
  const rnd = zufall(7);
  const players: Player[] = [];
  const potential: GameState["playerPotential"] = [];
  for (let i = 0; i < n; i += 1) {
    const grund = 50.5 + (rnd() + rnd() + rnd() + rnd() - 2) * 13.5; // Schnitt grob normal um 50, Streuung 8, wie im echten Spiel
    const stats = {} as Record<string, number>;
    const decke = {} as Record<string, number>;
    for (const a of ATTRIBUT_SKALA_ATTRIBUTE) {
      stats[a] = Math.round(Math.min(99, Math.max(1, grund + (rnd() - 0.5) * 44)));
      decke[a] = Math.min(99, stats[a]! + Math.round(rnd() * 25));
    }
    players.push({
      id: `p${i}`,
      name: `Spieler ${i}`,
      rating: 50,
      coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
      preferredDisciplineIds: [],
      attributeSheetStats: stats,
    } as unknown as Player);
    potential.push({ playerId: `p${i}`, hiddenPotentialScore: 60, hiddenAttributeCeiling: decke } as never);
  }
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1" },
    players,
    playerPotential: potential,
  } as unknown as GameState;
}

describe("attribut-skala: Mathematik", () => {
  it("Abbildung ist monoton, trifft die Knoten und laeuft jenseits der Raender weiter", () => {
    const alt = [15, 32, 40, 45, 51, 56, 60, 67, 75];
    const neu = [...ATTRIBUT_SKALA_ZIELE];
    alt.forEach((x, i) => expect(knotenAbbildung(alt, neu, x)).toBeCloseTo(neu[i]!, 9));
    expect(knotenAbbildung(alt, neu, 80)).toBeGreaterThan(96);
    expect(knotenAbbildung(alt, neu, 10)).toBeLessThan(4);
    let letzter = -Infinity;
    for (let x = 10; x <= 80; x += 0.5) {
      const y = knotenAbbildung(alt, neu, x);
      expect(y).toBeGreaterThan(letzter);
      letzter = y;
    }
    expect(knotenSteigung(alt, neu, 53)).toBeGreaterThan(1.4);
    expect(mittlereSteigung({ mittelAlt: alt, mittelNeu: neu })).toBeGreaterThan(1.6);
  });

  it("Glaettung: Mitte 0,85, Raender kleiner, nie unter 0,3", () => {
    expect(profilGlaettung(50)).toBeCloseTo(0.85, 9);
    expect(profilGlaettung(75)).toBeCloseTo(0.85, 9);
    expect(profilGlaettung(96)).toBeLessThan(0.85);
    expect(profilGlaettung(1000)).toBe(0.3);
  });

  it("Profil trifft den Ziel-Schnitt auch an den Raendern (Klemmen 1 bis 99)", () => {
    const zackig: Attribute = {};
    ATTRIBUT_SKALA_ATTRIBUTE.forEach((a, i) => (zackig[a] = i % 2 === 0 ? 85 : 20));
    for (const ziel of [4, 20, 51, 82, 96]) {
      const aus = streckeProfil(zackig, ziel);
      expect(Math.abs((mittelAttribute(aus) as number) - ziel)).toBeLessThan(0.1);
      for (const a of ATTRIBUT_SKALA_ATTRIBUTE) {
        expect(aus[a]).toBeGreaterThanOrEqual(1);
        expect(aus[a]).toBeLessThanOrEqual(99);
      }
    }
  });

  it("Obergrenze nie unter dem Wert", () => {
    const werte: Attribute = {};
    const decken: Attribute = {};
    ATTRIBUT_SKALA_ATTRIBUTE.forEach((a, i) => {
      werte[a] = 40 + i;
      decken[a] = 40 + i + (i % 3) * 5;
    });
    const k = { mittelAlt: [15, 32, 40, 45, 51, 56, 60, 67, 75], mittelNeu: [...ATTRIBUT_SKALA_ZIELE] };
    const e = streckeSpielerWerte(werte, decken, k)!;
    for (const a of ATTRIBUT_SKALA_ATTRIBUTE) expect(e.decken![a]!).toBeGreaterThanOrEqual(e.werte[a]!);
    expect(mittelAttribute(e.decken)!).toBeGreaterThan(mittelAttribute(e.werte)!);
  });

  it("zu wenige Spieler: keine Knoten", () => {
    expect(messeKnoten([1, 2, 3])).toBeNull();
  });
});

describe("attribut-skala: Stempel, Neues Spiel, Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
    // Seit 22.12. ist der Standard `alt`; die folgenden Faelle pruefen die Streckung.
    process.env.OLY_ATTRIBUT_SKALA = "gestreckt";
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = alt (echte Attribute, seit 22.12.), gestreckt/neu = gestreckt", () => {
    delete process.env.OLY_ATTRIBUT_SKALA;
    expect(attributSkalaSchalter()).toBe("alt");
    for (const wort of ["alt", "aus"]) {
      process.env.OLY_ATTRIBUT_SKALA = wort;
      expect(attributSkalaSchalter()).toBe("alt");
    }
    for (const wort of ["gestreckt", "neu"]) {
      process.env.OLY_ATTRIBUT_SKALA = wort;
      expect(attributSkalaSchalter()).toBe("gestreckt");
    }
  });

  it("ohne Schalter: neues Spiel behaelt die Werte, kein Anker, Faktor 1", () => {
    delete process.env.OLY_ATTRIBUT_SKALA;
    const roh = welt();
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(roh));
    expect(attributSkalaFuer(gs)).toBe("alt");
    expect(attributSkalaAktivFuer(gs)).toBe(false);
    expect(attributSkalaFaktorFuer(gs)).toBe(1);
    expect(gs.players).toBe(roh.players);
    expect(gs.playerPotential).toBe(roh.playerPotential);
  });

  it("neues Spiel: Stempel gestreckt, Anker, Schnitt gestreckt, rangtreu, Obergrenzen mit", () => {
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(welt()));
    expect(attributSkalaFuer(gs)).toBe("gestreckt");
    expect(gs.seasonState?.attributSkala?.ursprung).toBe("gestreckt");
    expect(attributSkalaAktivFuer(gs)).toBe(true);
    expect(attributSkalaFaktorFuer(gs)).toBeGreaterThan(1.5);
    const vorher = welt();
    const alt = vorher.players.map((p) => mittelAttribute(p.attributeSheetStats as never)!);
    const neu = gs.players.map((p) => mittelAttribute(p.attributeSheetStats as never)!);
    expect(Math.min(...neu)).toBeLessThan(8);
    expect(Math.max(...neu)).toBeGreaterThan(90);
    // Rangtreue: gleiche Reihenfolge der Schnitte
    const ordnung = (xs: number[]) => xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i);
    const oa = ordnung(alt);
    const on = ordnung(neu);
    let abweichungen = 0;
    for (let i = 0; i < oa.length; i += 1) if (oa[i] !== on[i] && Math.abs(alt[oa[i]!]! - alt[on[i]!]!) > 0.02) abweichungen += 1;
    expect(abweichungen).toBe(0);
    // Obergrenzen: nie unter dem Wert
    for (const r of gs.playerPotential ?? []) {
      const s = gs.players.find((p) => p.id === r.playerId)!.attributeSheetStats as never as Attribute;
      for (const a of ATTRIBUT_SKALA_ATTRIBUTE) expect(r.hiddenAttributeCeiling![a]!).toBeGreaterThanOrEqual(s[a]!);
    }
    // Potenzial bleibt auf der alten Skala
    expect(gs.playerPotential![0]!.hiddenPotentialScore).toBe(60);
    // Idempotent
    expect(streckeNeuesSpiel(gs)).toBe(gs);
    // Eignung neu gerechnet
    expect(Object.keys(gs.players[0]!.disciplineRatings ?? {}).length).toBeGreaterThan(0);
  });

  it("Rueckweg: Schalter alt = neues Spiel bleibt ungestreckt, keine Aenderung der Werte", () => {
    process.env.OLY_ATTRIBUT_SKALA = "alt";
    const roh = welt();
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(roh));
    expect(attributSkalaFuer(gs)).toBe("alt");
    expect(gs).toBe(streckeNeuesSpiel(gs));
    expect(gs.players).toBe(roh.players);
    expect(attributSkalaFaktorFuer(gs)).toBe(1);
  });

  it("ein gestreckt angelegtes Spiel bleibt gestreckt, auch wenn der Server spaeter alt sagt; ein altes Spiel wird nie gestreckt", () => {
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(welt()));
    process.env.OLY_ATTRIBUT_SKALA = "alt";
    const geladen = stempleAttributSkala(gs);
    expect(attributSkalaFuer(geladen)).toBe("gestreckt");
    expect(attributSkalaAktivFuer(geladen)).toBe(true);
    // Auch mit Schalter `gestreckt` wird ein Spiel ohne Ursprungsmarke nie nachtraeglich gestreckt.
    process.env.OLY_ATTRIBUT_SKALA = "gestreckt";
    const altesSpiel = stempleAttributSkala(welt());
    expect(attributSkalaFuer(altesSpiel)).toBe("alt");
    expect(attributSkalaAktivFuer(streckeNeuesSpiel(altesSpiel))).toBe(false);
  });

  it("Gesamtwert alt <-> neu ist umkehrbar; ohne Stempel unveraendert", () => {
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(welt()));
    for (const g of [20, 45, 58, 70, 80]) {
      expect(gesamtwertAufAlteSkala(gs, gesamtwertAufNeueSkala(gs, g))).toBeCloseTo(g, 6);
    }
    expect(gesamtwertAufAlteSkala(welt(), 61)).toBe(61);
    expect(gesamtwertAufNeueSkala(null, 61)).toBe(61);
  });

  it("Entwicklungs-Parameter wachsen mit dem Faktor, Gewichte nicht; Faktor 1 gibt dieselben Zahlen", () => {
    const p = ENTWICKLUNGS_PARAMETER_NEU8;
    const s = skaliereParameter(p, 1.7);
    expect(s.trainingsSkala).toBeCloseTo(p.trainingsSkala * 1.7, 9);
    expect(s.leistungsSkala).toBeCloseTo(p.leistungsSkala * 1.7, 9);
    expect(s.negativSaisonGrenze).toBeCloseTo(p.negativSaisonGrenze * 1.7, 9);
    expect(s.gewichtTraining).toBe(p.gewichtTraining);
    expect(s.gamma).toBe(p.gamma);
    expect(skaliereParameter(p, 1.7)).toBe(s);
  });

  it("Staerke-Anker: im gestreckten Spiel Identitaet, sonst gestreckte Anzeige", () => {
    const gs = streckeNeuesSpiel(stempleAttributSkalaNeuesSpiel(welt()));
    const mitAnker = stempleStaerkeAnker(gs);
    const anker = staerkeAnkerFuer(mitAnker)!;
    for (const roh of [4, 30, 51, 70, 96]) expect(staerkeAufSkala(roh, anker)).toBeCloseTo(roh, 6);
    const altesSpiel = stempleStaerkeAnker(welt());
    const altAnker = staerkeAnkerFuer(altesSpiel)!;
    expect(staerkeAufSkala(altAnker.median, altAnker)).toBeCloseTo(60, 6);
  });
});
