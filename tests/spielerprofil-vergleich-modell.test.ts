/**
 * VERGLEICH-REITER (Neubau 23.12.): Beitrag zur Startreihe, Führung mit Spannen, Kosten je Punkt, Kaderwirkung, Eckwert und Reiter.
 * Reine Anzeige, die Wertung bleibt unberührt.
 */
import { describe, expect, it } from "vitest";

import { NETZ_GRUPPEN, eckWert } from "@/lib/foundation/disziplin-netz-modell";
import { PLAYER_PROFILE_TABS, sichtbareProfilReiter } from "@/lib/foundation/player-profile-service";
import {
  andereAbsteigend,
  beitragIn,
  bereichAusText,
  besterIndex,
  fuehrung,
  genau,
  kaderStaerke,
  kaderWirkung,
  kostenJePunkt,
  startet,
  summeVon,
  urteil,
  type KaderWert,
} from "@/lib/foundation/spielerprofil-vergleich-modell";

const kader: KaderWert[] = [
  { playerId: "a", wert: 70 },
  { playerId: "b", wert: 60 },
  { playerId: "c", wert: 50 },
];

describe("Vergleich: Beitrag zur Startreihe", () => {
  it("eigener Spieler: seine Eignung minus die des Ersten, der sonst nachrückt", () => {
    const b = beitragIn(genau(70), andereAbsteigend(kader, "a"), 2);
    expect(b).toMatchObject({ von: 20, bis: 20, grenze: 50, grenzSpielerId: "c" });
  });
  it("fremder Spieler: seine Eignung minus die des Verdrängten, auf der Bank 0", () => {
    expect(beitragIn(genau(65), andereAbsteigend(kader, "x"), 2)).toMatchObject({ von: 5, grenzSpielerId: "b" });
    const bank = beitragIn(genau(55), andereAbsteigend(kader, "x"), 2)!;
    expect(bank.bis).toBe(0);
    expect(startet(bank)).toBe("nein");
  });
  it("Spannen gehen durch: erst der obere Rand reicht, dann „vielleicht“; Unbekanntes bleibt unbekannt", () => {
    const b = beitragIn({ von: 55, bis: 68 }, andereAbsteigend(kader, "x"), 2)!;
    expect(b).toMatchObject({ von: 0, bis: 8 });
    expect(startet(b)).toBe("vielleicht");
    expect(beitragIn(null, kader, 2)).toBeNull();
  });
  it("Plätze, die sonst leer blieben, zählen mit dem Fehlplatz-Wert der Kaderstärke", () => {
    expect(beitragIn(genau(50), andereAbsteigend(kader, "x"), 5)).toMatchObject({ von: 30, grenzSpielerId: null });
  });
});

describe("Vergleich: Führung und Urteil", () => {
  it("sicher nur ohne Überlappung, sonst „wohl“ oder gleichauf", () => {
    expect(fuehrung([genau(10), genau(9)])).toEqual({ art: "sicher", index: 0, vorsprung: 1 });
    expect(fuehrung([genau(9), { von: 5, bis: 17 }])).toEqual({ art: "wohl", index: 1 });
    expect(fuehrung([genau(22), genau(22.3)])).toEqual({ art: "gleich" });
    expect(fuehrung([genau(1), null])).toEqual({ art: "unbekannt" });
  });
  it("bester Wert einer Zeile nur, wenn er sicher vorn ist", () => {
    expect(besterIndex([genau(3.3), genau(6)], "tief", 1)).toBe(0);
    expect(besterIndex([genau(6), { von: 5.5, bis: 7 }], "tief", 1)).toBeNull();
    expect(besterIndex([genau(6), null], "hoch")).toBeNull();
  });
  it("Summe zählt gerundete Zeilen, Unbekanntes zählt als offen", () => {
    expect(summeVon([genau(1.4), { von: 2, bis: 5 }, null])).toEqual({ summe: { von: 3, bis: 6 }, offen: 1 });
  });
  it("Kosten je Punkt Beitrag: Gehalt plus ein Drittel der Ablöse; bei möglichem Beitrag 0 nach oben offen", () => {
    expect(kostenJePunkt(genau(6), genau(0), genau(89))!.von).toBeCloseTo(0.067, 3);
    expect(kostenJePunkt(genau(6.2), genau(24.5), genau(86))!.bis).toBeCloseTo(0.167, 3);
    expect(kostenJePunkt(genau(5), genau(0), { von: 0, bis: 10 })).toEqual({ von: 0.5, bis: null });
    expect(kostenJePunkt(genau(5), genau(0), genau(0))).toBeNull();
  });
  it("Urteil nennt, wer am meisten hilft und wer am günstigsten ist", () => {
    expect(urteil([genau(89), genau(32)], [{ von: 0.07, bis: 0.07 }, { von: 0.1, bis: 0.1 }])).toEqual({ meiste: { index: 0, sicher: true }, guenstigste: 0 });
    expect(urteil([{ von: 46, bis: 130 }, genau(97)], [{ von: 0.14, bis: 0.19 }, { von: 0.12, bis: 0.12 }])).toEqual({ meiste: { index: 1, sicher: false }, guenstigste: 1 });
    expect(urteil([genau(0), genau(0)], [null, null])).toEqual({ meiste: null, guenstigste: null });
  });
});

describe("Vergleich: Wirkung im Kader", () => {
  const lagen = [
    { id: "d1", plaetze: 2, kader },
    { id: "d2", plaetze: 1, kader },
  ];
  it("ohne eigenen Spieler sinkt die Kaderstärke, genannt wird der Nachrücker", () => {
    const w = kaderWirkung(lagen, "a", true, () => genau(70))!;
    expect(w.heute).toBeCloseTo(kaderStaerke([[70, 60, 50], [70, 60, 50]])!, 6);
    expect(w.delta.von).toBeLessThan(0);
    expect(w.andere).toEqual([
      { playerId: "c", anzahl: 1 },
      { playerId: "b", anzahl: 1 },
    ]);
  });
  it("mit fremdem Spieler steigt sie, als Spanne, genannt wird der Verdrängte", () => {
    const w = kaderWirkung(lagen, "x", false, () => ({ von: 65, bis: 80 }))!;
    expect(w.delta.bis).toBeGreaterThan(w.delta.von);
    expect(w.andere.map((a) => a.playerId).sort()).toEqual(["a", "b"]);
  });
  it("liest Nebel-Bereiche aus dem Text", () => {
    expect(bereichAusText("61–75")).toEqual({ von: 61, bis: 75 });
    expect(bereichAusText("A+")).toBeNull();
  });
});

describe("Vergleich: Eckwert je Seite und Reiter", () => {
  const kampf = NETZ_GRUPPEN[0]!;
  it("exakt der Schnitt, im Nebel aus den Untergrenzen, bei fehlender Disziplin leer", () => {
    const werte: Record<string, number> = { tdm: 40, "mini-dm": 47, hockey: 32 };
    expect(eckWert(kampf, (id) => werte[id], 0)).toBeCloseTo(39.67, 1);
    expect(eckWert(kampf, (id) => werte[id], 10)).toBe((40 + 40 + 30) / 3);
    expect(eckWert(kampf, (id) => (id === "tdm" ? undefined : werte[id]), 0)).toBeNull();
  });

  it("der Reiter „Vergleich“ steht in der Leiste, auch ohne Beziehungen", () => {
    expect(PLAYER_PROFILE_TABS.some((t) => t.id === "compare" && t.label === "Vergleich")).toBe(true);
    expect(sichtbareProfilReiter(false).some((t) => t.id === "compare")).toBe(true);
    expect(sichtbareProfilReiter(true, true).some((t) => t.id === "compare")).toBe(true);
  });
});
