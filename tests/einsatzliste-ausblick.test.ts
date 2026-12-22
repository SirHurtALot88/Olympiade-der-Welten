import { describe, expect, it } from "vitest";

import { baueErschoepfungsAusblick, erschoepfungNachPause, type SlotBelastungsVorschau } from "@/lib/lineups/einsatzliste-belastung";
import type { LegacyBelastungsBasisRef } from "@/lib/lineups/legacy-lineup-types";

const vorschau = { last: 20, aktiveErholung: 4, fatigueNachher: 62 } as SlotBelastungsVorschau;
const basis: LegacyBelastungsBasisRef = {
  traitMultiplikator: 1,
  einsatzMultiplikator: { conserve: 0.75, normal: 1, push: 1.4 },
  aktiveErholung: 4,
  altGrundlast: 12,
  bankErholung: 30,
  trainingsSchicht: 2,
  trainingsZuwachs: 1,
};

describe("Erschöpfungs-Vorschau der nächsten Spieltage", () => {
  it("rechnet weiterspielen und pausieren, der Trainingsanteil bleibt stehen", () => {
    const zeilen = baueErschoepfungsAusblick({ vorschau, basis, spieltag: 4, spieltageGesamt: 20 });
    expect(zeilen.map((z) => [z.spieltag, z.spielt.fatigue, z.pausiert.fatigue])).toEqual([
      // nach heute 60 Match + 2 Training; spielt: +20 −4, pausiert: −30; je Spieltag +1 Training
      [5, 60 + 16 + 3, 30 + 3],
      [6, 60 + 32 + 4, 0 + 4],
    ]);
    expect(zeilen[0].spielt.risikoProzent).toBeGreaterThan(0);
  });

  it("endet mit der Saison und zählt die Pause als spielfreien Spieltag", () => {
    expect(baueErschoepfungsAusblick({ vorschau, basis, spieltag: 20, spieltageGesamt: 20 })).toEqual([]);
    const mitPause = baueErschoepfungsAusblick({ vorschau, basis, spieltag: 10, spieltageGesamt: 20, pauseNachSpieltag: 10, anzahl: 1 });
    expect(mitPause[0].spielt.fatigue).toBe(60 - 30 + 16 + 3);
  });

  it("Bank: volle Erholung, der Trainingsanteil bleibt und wächst", () => {
    expect(erschoepfungNachPause(46, basis)).toBe(46 - 2 - 30 + 2 + 1);
    expect(erschoepfungNachPause(10, basis)).toBe(3);
    expect(erschoepfungNachPause(46, { ...basis, bankErholung: undefined })).toBeNull();
  });

  it("zeigt ohne Erholungswert nichts, statt zu raten", () => {
    expect(baueErschoepfungsAusblick({ vorschau, basis: { ...basis, bankErholung: undefined }, spieltag: 4, spieltageGesamt: 20 })).toEqual([]);
  });
});
