import { describe, expect, it } from "vitest";

import {
  SCHLUESSELSPIELE_JE_SAISON,
  STARKE_KARTE_AB,
  istKonkurrent,
  planeKartenStufen,
  planeSchluesselKarten,
  pluskartenAnteilBis,
  schaetzeEndplaetze,
  type KartenLage,
  type KartenLageSpiel,
} from "@/lib/ai/ai-form-card-key-games";
import type { FormCardColor } from "@/lib/data/olyDataTypes";

const TEAMS = Array.from({ length: 20 }, (_, i) => `T${String(i + 1).padStart(2, "0")}`);
const FARBEN: FormCardColor[] = ["red", "green", "blue", "yellow"];
const rangWieListe = () => Object.fromEntries(TEAMS.map((id, i) => [id, i + 1]));

function spiele(ich: string): KartenLageSpiel[] {
  const gegner = TEAMS.filter((id) => id !== ich);
  return Array.from({ length: 20 }, (_, i) => ({
    matchdayIndex: i + 1,
    matchdayId: `matchday-${i + 1}`,
    gegnerIds: [gegner[i % gegner.length]!],
    seiten: (["d1", "d2"] as const).map((side, s) => ({
      side,
      disciplineId: `disc-${i}-${side}`,
      color: FARBEN[(i + s) % 4]!,
      playerCount: s === 0 ? 6 : 2,
      eigenRang: 9,
      gegnerRang: ((i * 7 + s * 5) % 20) + 1,
    })),
  }));
}

function lage(teil: Partial<KartenLage> = {}): KartenLage {
  const teamId = teil.teamId ?? "T09";
  return {
    seed: "test|season-1",
    teamId,
    ligaTeamIds: TEAMS,
    spieltag: 1,
    spieltageGesamt: 20,
    punkte: {},
    staerkeRang: rangWieListe(),
    marktwertRang: rangWieListe(),
    zielRang: rangWieListe(),
    grenzen: [2, 4],
    rivalen: new Set(["T05"]),
    charakter: "ruhig",
    spiele: spiele(teamId),
    ...teil,
  };
}

const karten = Array.from({ length: 12 }, (_, i) => [
  { id: `plus-${String(i).padStart(2, "0")}`, value: [8, 6, 4, 2][i % 4]!, color: FARBEN[i % 4]!, isUsed: false },
  { id: `minus-${String(i).padStart(2, "0")}`, value: -[8, 6, 4, 2][i % 4]!, color: FARBEN[(i + 1) % 4]!, isUsed: false },
]).flat();

/** Eine Saison: jeden Spieltag neu planen und nur den heutigen Plan ausfuehren. */
function spieleSaison(l: KartenLage) {
  const hand = karten.map((c) => ({ ...c }));
  const gelegt: Array<{ md: number; side: "d1" | "d2"; id: string }> = [];
  for (let md = 1; md <= 20; md += 1) {
    const offenMinus = hand.filter((c) => !c.isUsed && c.value < 0).length;
    const plan = planeSchluesselKarten({
      seed: l.seed,
      cards: hand,
      spieltage: planeKartenStufen({ ...l, spieltag: md }),
      spieltag: md,
      spieltageGesamt: 20,
      charakter: l.charakter,
      pflichtMinusHeute: Math.min(2, Math.max(0, offenMinus - Math.max(0, 20 - md - 1) * 2)),
    });
    for (const side of ["d1", "d2"] as const) {
      for (const id of [plan.heute[side].primary, plan.heute[side].secondary]) {
        if (!id) continue;
        const karte = hand.find((c) => c.id === id)!;
        expect(karte.isUsed).toBe(false);
        karte.isUsed = true;
        gelegt.push({ md, side, id });
      }
    }
  }
  return { hand, gelegt };
}

describe("KI-Formkarten nach Schluesselspielen", () => {
  it("nimmt einen schwachen Tabellennachbarn am Saisonanfang nicht als Konkurrenten, spaet aber schon", () => {
    // Chris: als Aufsteiger-Favorit an Spieltag 3 neben Armageddon Aftermath ist das noch kein Schluesselspiel.
    const punkte = Object.fromEntries(TEAMS.map((id, i) => [id, 40 - i * 2]));
    punkte["T19"] = punkte["T03"]!;
    const frueh = lage({ teamId: "T03", spieltag: 3, punkte });
    expect(istKonkurrent(frueh, schaetzeEndplaetze(frueh), "T19")).toBe(false);
    const spaet = lage({ teamId: "T03", spieltag: 18, punkte });
    expect(istKonkurrent(spaet, schaetzeEndplaetze(spaet), "T19")).toBe(true);
  });

  it("vergibt hoechstens vier Schluesselspiele je Saison", () => {
    const punkte = Object.fromEntries(TEAMS.map((id) => [id, 20]));
    for (const spieltag of [1, 10, 18]) {
      const stufen = planeKartenStufen(lage({ spieltag, punkte }));
      expect(stufen.filter((s) => s.stufe === "schluessel").length).toBeLessThanOrEqual(SCHLUESSELSPIELE_JE_SAISON);
    }
  });

  it("legt ueber die Saison alle Karten, Minuskarten nie in die passende Farbe", () => {
    const l = lage();
    const { hand, gelegt } = spieleSaison(l);
    expect(hand.filter((c) => !c.isUsed)).toEqual([]);
    for (const zug of gelegt) {
      const karte = hand.find((c) => c.id === zug.id)!;
      const seite = l.spiele[zug.md - 1]!.seiten.find((s) => s.side === zug.side)!;
      if (karte.value < 0) expect(karte.color).not.toBe(seite.color);
    }
  });

  it("spart die starken Karten fuer offene Duelle", () => {
    const l = lage();
    const { hand, gelegt } = spieleSaison(l);
    const stark = gelegt.filter((z) => hand.find((c) => c.id === z.id)!.value >= STARKE_KARTE_AB);
    const offen = stark.filter((z) => planeKartenStufen({ ...l, spieltag: z.md })[z.md - 1]!.seiten.find((s) => s.side === z.side)!.aussicht === "offen");
    expect(offen.length / stark.length).toBeGreaterThan(0.8);
  });

  it("ist bei gleicher Eingabe gleich und verteilt die Pluskarten etwa nach Dritteln", () => {
    expect(spieleSaison(lage()).gelegt).toEqual(spieleSaison(lage()).gelegt);
    expect(pluskartenAnteilBis(20, 20, "ruhig")).toBeCloseTo(1);
    expect(pluskartenAnteilBis(10, 20, "draufgaenger")).toBeGreaterThan(pluskartenAnteilBis(10, 20, "taktiker"));
  });
});
