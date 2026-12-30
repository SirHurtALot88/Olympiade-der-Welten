import { describe, expect, it } from "vitest";

import {
  zfMeldungsSatz,
  zfRangliste,
  zfUmschalterNoetig,
  type HudZfEinblender,
  type HudZfEintrag,
  type HudZfRundfahrt,
  type HudZfStand,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

/** ZEITFAHREN, EINE RANGLISTE (29.12.): Reihenfolge und die eine Zahl je Fahrer, als reine Funktion. */
const eintrag = (n: string, o: Partial<HudZfEintrag> = {}): HudZfEintrag => ({
  id: n.charCodeAt(0),
  nr: 1,
  n,
  seite: 0,
  art: "faehrt",
  platz: null,
  schaetzung: true,
  zeit: null,
  zumErsten: null,
  zumVorder: null,
  vorder: null,
  punkte: 0,
  pos: 0,
  startIn: null,
  mp: [],
  fokus: false,
  ...o,
});
const stand = (reihe: HudZfEintrag[], o: Partial<HudZfStand> = {}): HudZfStand => ({ reihe, seiten: [0, 0], alleFertig: false, mp: [], mpBest: [], zielBest: null, ...o });
const rundfahrt = (etappe: number, modus: "solo" | "team" = "team"): HudZfRundfahrt => ({ etappe, von: 3, modus, satz: [], offen: false, sieger: [], tafel: null });
const kurz = (z: ReturnType<typeof zfRangliste>) => z.map((r) => `${r.eintrag.n} ${r.platz ?? "–"} ${r.wert.text}`);

describe("Zeitfahren-Rangliste", () => {
  it("vor dem ersten Messpunkt ohne Gruppen: nach Lage auf der Strecke, kein erfundener Platz oder Abstand", () => {
    const z = zfRangliste(stand([eintrag("A", { pos: 0.1 }), eintrag("B", { pos: 0.3 }), eintrag("C", { art: "wartet", startIn: 12 })]), { ansicht: "etappe" });
    expect(kurz(z)).toEqual(["B – –", "A – –", "C – Start 0:12,0"]);
  });

  it("Feld-Etappe ohne Zeit: Lage auf der Straße, Abstand aus den Gruppenlücken, Kraft aus der Gruppe", () => {
    const m = (n: string, kraft: number) => ({ id: n.charCodeAt(0), n, seite: 0, fuehrt: false, aus: false, angriff: false, kraft });
    const feld = [
      { name: "Spitze" as const, n: 1, ab: 0, abM: 0, mitglieder: [m("B", 80)] },
      { name: "Feld" as const, n: 1, ab: 2.1, abM: 9, mitglieder: [m("A", 5)] },
      { name: "Abgehängt" as const, n: 1, ab: 1.4, abM: 7, mitglieder: [m("C", 50)] },
    ];
    const z = zfRangliste(stand([eintrag("A", { pos: 0.2 }), eintrag("B", { pos: 0.3 }), eintrag("C", { pos: 0.1 })], { feld }), { ansicht: "etappe" });
    expect(kurz(z)).toEqual(["B 1 führt", "A 2 +2,1 s", "C 3 +3,5 s"]);
    expect(z.map((r) => r.kraft)).toEqual([80, 5, 50]);
    expect(z.map((r) => r.zustand)).toEqual([null, "am Ende", null]);
  });

  it("mit Zeiten: Führender „führt“ bzw. Zeit im Ziel, sonst Abstand; Hochrechnung markiert; raus steht unten", () => {
    const reihe = [eintrag("A", { art: "ziel", zeit: 27.1 }), eintrag("B", { zeit: 29.2 }), eintrag("C", { pos: 0.1 }), eintrag("D", { art: "raus" })];
    const z = zfRangliste(stand(reihe), { ansicht: "etappe", verletzt: new Set(["0|B"]) });
    expect(kurz(z)).toEqual(["A 1 0:27,1", "B 2 +2,1 s", "C – –", "D – –"]);
    expect(z[1]!.wert.hochrechnung).toBe(true);
    expect(z.map((r) => r.zustand)).toEqual([null, "verletzt", null, "raus"]);
  });

  it("ab Etappe 2: „Etappe“ ordnet nach der Etappenzeit, „Gesamt“ nach der Gesamtzeit", () => {
    const reihe = [eintrag("A", { zeit: 60, etappen: [25, 35, null] }), eintrag("B", { zeit: 62, etappen: [31, 31, null] })];
    const zf = stand(reihe, { rundfahrt: rundfahrt(2) });
    expect(kurz(zfRangliste(zf, { ansicht: "etappe" }))).toEqual(["B 1 führt", "A 2 +4,0 s"]);
    expect(kurz(zfRangliste(zf, { ansicht: "gesamt" }))).toEqual(["A 1 führt", "B 2 +2,0 s"]);
  });

  it("neue Etappe ohne Messung: „Gesamt“ nimmt die gelaufenen Etappen", () => {
    const reihe = [eintrag("A", { etappen: [31, null, null], pos: 0.2 }), eintrag("B", { etappen: [25, null, null], pos: 0.1 })];
    expect(kurz(zfRangliste(stand(reihe, { rundfahrt: rundfahrt(2) }), { ansicht: "gesamt" }))).toEqual(["B 1 führt", "A 2 +6,0 s"]);
  });

  it("Solo-Wertung: „Gesamt“ ordnet nach Punkten", () => {
    const reihe = [eintrag("A", { zeit: 20, rfPunkte: 9 }), eintrag("B", { zeit: 25, rfPunkte: 14 })];
    expect(kurz(zfRangliste(stand(reihe, { rundfahrt: rundfahrt(2, "solo") }), { ansicht: "gesamt" }))).toEqual(["B 1 führt", "A 2 −5 P"]);
  });

  it("Umschalter nur in der Solo-Wertung oder ab Etappe 2", () => {
    expect(zfUmschalterNoetig(null)).toBe(false);
    expect(zfUmschalterNoetig(rundfahrt(1))).toBe(false);
    expect(zfUmschalterNoetig(rundfahrt(1, "solo"))).toBe(true);
    expect(zfUmschalterNoetig(rundfahrt(2))).toBe(true);
  });
});

describe("Zeitfahren-Meldung als ein Satz", () => {
  const e = (art: HudZfEinblender["art"], kopf: string, zeilen: Array<[string, string]> = [], titel = "T"): HudZfEinblender => ({ id: "x", art, seite: 0, n: "Venanli", kopf, titel, zeilen });
  it("kurze Klartextsätze", () => {
    expect(zfMeldungsSatz(e("angriff", "Mitgegangen"))).toBe("Venanli bleibt dran");
    expect(zfMeldungsSatz(e("best", "Neue Bestzeit", [["Zeit", "0:27,1"]]))).toBe("Bestzeit: Venanli, 0:27,1");
    expect(zfMeldungsSatz(e("zz", "Messpunkt 1", [["Zeit", "0:10,0"], ["Platz am Messpunkt", "3."]]))).toBe("Venanli am Messpunkt 1 auf Platz 3");
    expect(zfMeldungsSatz(e("knapp", "Knapp", [["Abstand auf Sterling", "+0,3 s"]]))).toBe("Venanli nur 0,3 s hinter Sterling");
    expect(zfMeldungsSatz(e("freund", "Freunde", [], "A zieht B hoch"))).toBe("A zieht B hoch");
  });
});
