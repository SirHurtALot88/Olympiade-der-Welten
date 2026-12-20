import { describe, expect, it } from "vitest";

import { bewerte, monitorZeile, type Ereignisse, type TeamStand } from "../scripts/markt-monitor/kern";
import { zeilenAusWelt } from "../scripts/markt-monitor/modell";
import { fuehreLaufAus, ladeRohdaten, STANDARD } from "../scripts/wirtschafts-modell/kern";

const leer: Ereignisse = { wechselGesamt: 120, zwischenTeams: 40, freieKaeufe: 30, vermittlerVerkaeufe: null, verlaengerungen: 20, ausgelaufen: 10 };
const team = (i: number, extra: Partial<TeamStand> = {}): TeamStand => ({ team: `T${i}`, liga: i % 2 ? 1 : 2, kader: 14, kasse: 50, notkredit: false, gehalt: 40, einnahmen: 48, kaufAusgaben: 20, ...extra });

describe("Markt-Monitor (Werkzeug, keine Spielwirkung)", () => {
  it("gesunder Markt: alles grün, Verlängerungsquote und Gehalt÷Einnahmen stimmen", () => {
    const t = Array.from({ length: 40 }, (_, i) => team(i));
    const z = monitorZeile(2, "alle", t, leer);
    const u = bewerte(z, monitorZeile(1, "alle", t, leer));
    expect(Object.values(u).map((x) => x.ampel)).toEqual(Object.values(u).map(() => "gruen"));
    expect(z.verlaengerungsQuote).toBeCloseTo(0.67, 2);
    expect(z.gehaltZuEinnahmen).toBeCloseTo(0.83, 2);
  });

  it("Horten: großer Kader und viel Kasse ohne Käufe werden gezählt, Ausgeber nicht", () => {
    const t = [
      ...Array.from({ length: 36 }, (_, i) => team(i)),
      team(36, { kader: 17 }),
      team(37, { kasse: 400, kaufAusgaben: 0 }),
      team(38, { kasse: 400, kaufAusgaben: 200 }),
      team(39),
    ];
    const z = monitorZeile(2, "alle", t, leer);
    expect(z.hortenKader).toBe(1);
    expect(z.hortenKasse).toBe(1);
    expect(z.hortenTeams).toEqual(["T36", "T37"]);
    expect(bewerte(z, null).Horten!.ampel).toBe("gruen");
  });

  it("sinkender Kader und sinkende Kasse werden rot, fehlende Zahlen grau", () => {
    const vorher = monitorZeile(1, "alle", Array.from({ length: 40 }, (_, i) => team(i)), leer);
    const jetzt = monitorZeile(2, "alle", Array.from({ length: 40 }, (_, i) => team(i, { kader: 12, kasse: 30, gehalt: null, einnahmen: null })), { ...leer, wechselGesamt: null });
    const u = bewerte(jetzt, vorher);
    expect(u.Kaderentwicklung!.ampel).toBe("rot");
    expect(u.Kasse!.ampel).toBe("rot");
    expect(u.Handel!.ampel).toBe("grau");
    expect(u["Gehalt÷Einnahmen"]!.ampel).toBe("grau");
  });

  it("Ligen werden getrennt gerechnet", () => {
    const t = Array.from({ length: 40 }, (_, i) => team(i, { kader: i % 2 ? 13 : 15 }));
    expect(monitorZeile(1, 1, t, leer).kaderMittel).toBe(13);
    expect(monitorZeile(1, 2, t, leer).kaderMittel).toBe(15);
    expect(monitorZeile(1, "alle", t, leer).teams).toBe(40);
  });

  it("am Modell: je Saison eine Zeile für alle und beide Ligen, Wechsel nicht negativ", () => {
    const w = fuehreLaufAus({ ...STANDARD, saisons: 2, seed: 5 }, ladeRohdaten());
    const z = zeilenAusWelt(w);
    expect(z).toHaveLength(6);
    expect(z.filter((x) => x.liga === "alle").every((x) => x.teams === 40 && (x.wechselGesamt ?? 0) >= 0)).toBe(true);
    const ligen = z.filter((x) => x.saison === 1 && x.liga !== "alle");
    expect(ligen.reduce((a, x) => a + x.teams, 0)).toBe(40);
    expect(ligen.reduce((a, x) => a + (x.wechselGesamt ?? 0), 0)).toBe(z.find((x) => x.saison === 1 && x.liga === "alle")!.wechselGesamt);
  });
});
