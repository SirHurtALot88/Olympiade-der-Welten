import { describe, expect, it } from "vitest";

import { impactImSpieltag } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { verteilePpNachTagesanker } from "@/lib/resolve/pp-tagesanker";
import { baueTagesPpKurve, ppAusTagesKurve } from "@/lib/resolve/pp-tages-kurve";

/** Ein Spieltag: 40 Feldspieler und 20 Torwarte, die Torwarte auf eigener Skala. */
const eintraege = [
  ...Array.from({ length: 40 }, (_, i) => ({ playerId: `f${i}`, wert: 3 + ((i * 17) % 40) * 1.7, torwart: false })),
  ...Array.from({ length: 20 }, (_, i) => ({ playerId: `t${i}`, wert: 50 + ((i * 7) % 20) * 2.3, torwart: true })),
];
const u = new Map(eintraege.map((e) => [e.playerId, e.torwart ? (e.wert - 45) / 10 : e.wert / 14] as const));
const gebucht = verteilePpNachTagesanker(u, { verteilung: true });
const kurve = baueTagesPpKurve(eintraege, gebucht);

describe("PP-Tageskurve der laufenden Anzeige", () => {
  it("steht beim Abpfiff genau auf der Buchung, Torwarte auf ihrer eigenen Kurve", () => {
    for (const e of eintraege) {
      const pp = (w: number) => ppAusTagesKurve(kurve, w, e.torwart);
      const amEnde = impactImSpieltag({ hochgerechnet: e.wert, erwartetRoh: 20, erwartung: 1.4, fortschritt: 1, ppAusTag: pp });
      expect(amEnde).toBeCloseTo(gebucht.get(e.playerId)!, 6);
    }
  });

  it("verraet nicht, wer am Ende wo steht: vertauschte Ergebnisse geben dieselbe Kurve und dieselbe laufende Zahl", () => {
    const [a, b] = [eintraege[0]!, eintraege[1]!];
    const getauscht = eintraege.map((e) => (e === a ? { ...e, wert: b.wert } : e === b ? { ...e, wert: a.wert } : e));
    const ppGetauscht = new Map(gebucht).set(a.playerId, gebucht.get(b.playerId)!).set(b.playerId, gebucht.get(a.playerId)!);
    expect(baueTagesPpKurve(getauscht, ppGetauscht)).toEqual(kurve);
    expect(JSON.stringify(kurve)).not.toContain(a.playerId);
  });

  it("wenige Stufen (Climbing) reichen: gezaehlt werden Einsaetze", () => {
    const stufen = Array.from({ length: 40 }, (_, i) => ({ playerId: `c${i}`, wert: 1 + (i % 4) }));
    const pp = new Map(stufen.map((e) => [e.playerId, e.wert * 1.1] as const));
    expect(ppAusTagesKurve(baueTagesPpKurve(stufen, pp), 3, false)).toBeCloseTo(3.3, 6);
  });

  it("beim Anpfiff steht die Erwartung, ein duennes Feld nimmt den bisherigen Weg", () => {
    const pp = (w: number) => ppAusTagesKurve(kurve, w, false);
    expect(impactImSpieltag({ hochgerechnet: 30, erwartetRoh: 30, erwartung: 1.7, fortschritt: 0, ppAusTag: pp })).toBeCloseTo(1.7, 6);
    const duenn = baueTagesPpKurve(eintraege.slice(0, 5), gebucht);
    expect(ppAusTagesKurve(duenn, 10, false)).toBeNull();
    expect(ppAusTagesKurve(null, 10, false)).toBeNull();
  });
});
