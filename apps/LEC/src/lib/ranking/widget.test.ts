import { describe, expect, it } from "vitest";
import { angeboteAus, ausblendenPatch, datumBlock, datumTexte, dealsAus, erschienenAus, istAusgeblendet, preisZahl, releasesAus, vorAbstand } from "./widget";
import type { ForecastSpiel } from "./forecast";

const JETZT = new Date("2026-12-06T10:00:00Z");
const sek = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

function spiel(p: Partial<ForecastSpiel> & { appid: number }): ForecastSpiel {
  return {
    name: `Spiel ${p.appid}`, release: null, genauigkeit: "date_full", kommend: true, earlyAccess: false, positiv: 0, negativ: 0,
    preis: null, rabatt: 0, bild: null, tags: [], kurz: "", koop: null, quellen: ["wunsch"], erwachsen: false, wunschPrio: null, wunschSeit: null,
    ...p,
  } as ForecastSpiel;
}

describe("Game-Ranking-Widget", () => {
  it("liest Preise und Ausblendungen", () => {
    expect(preisZahl("29,99€")).toBe(29.99);
    expect(preisZahl("1.299,00 €")).toBe(1299);
    expect(preisZahl(null)).toBeNull();
    const ausg = { "r:1": "2026-12-13T10:00:00Z", "d:2": "2026-12-01T00:00:00Z", "r:3": null };
    expect(istAusgeblendet(ausg, "r:1", JETZT)).toBe(true);
    expect(istAusgeblendet(ausg, "d:2", JETZT)).toBe(false);
    expect(istAusgeblendet(ausg, "r:3", JETZT)).toBe(false);
  });

  it("schreibt Datum und Abstand in Berliner Zeit", () => {
    expect(datumTexte(sek("2026-12-08T08:00:00Z"), "date_full", JETZT)).toEqual({ datum: "Di, 08.12.", abstand: "in 2 Tagen", tage: 2 });
    expect(datumTexte(sek("2026-12-06T23:30:00Z"), "date_full", JETZT).abstand).toBe("morgen");
    expect(datumTexte(sek("2027-01-28T08:00:00Z"), "date_full", JETZT).datum).toBe("Do, 28.01.2027");
    expect(datumTexte(sek("2027-01-28T08:00:00Z"), "date_month", JETZT)).toMatchObject({ datum: "Januar 2027", abstand: "" });
    expect(datumBlock({ datum: "Di, 08.12.", abstand: "" })).toEqual({ oben: "08.12", unten: "Di" });
    expect(datumBlock({ datum: "Januar 2027", abstand: "" })).toEqual({ oben: "Jan", unten: "2027" });
  });

  it("zeigt nur kommende Wishlist-Releases mit Datum, ohne Abgelehntes und Ausgeblendetes", () => {
    const l = [
      spiel({ appid: 1, release: sek("2026-12-20T08:00:00Z") }),
      spiel({ appid: 2, release: sek("2026-12-08T08:00:00Z"), koop: "online" }),
      spiel({ appid: 3, release: sek("2026-12-09T08:00:00Z"), quellen: ["kommend"] }),
      spiel({ appid: 4, release: sek("2026-12-10T08:00:00Z"), genauigkeit: "date_quarter" }),
      spiel({ appid: 5, release: sek("2026-12-11T08:00:00Z") }),
      spiel({ appid: 6, release: sek("2026-12-12T08:00:00Z") }),
    ];
    const r = releasesAus(l, { "r:6": "2026-12-13T00:00:00Z" }, new Set([5]), JETZT, 8);
    expect(r.map((x) => x.appid)).toEqual([2, 1]);
    expect(r[0]).toMatchObject({ koop: true, abstand: "in 2 Tagen" });
  });

  it("zeigt zuletzt erschienene Wishlist-Spiele, neueste zuerst", () => {
    const l = [
      spiel({ appid: 1, kommend: false, release: sek("2026-12-01T08:00:00Z") }),
      spiel({ appid: 2, kommend: false, release: sek("2026-12-05T08:00:00Z") }),
      spiel({ appid: 3, kommend: false, release: sek("2026-12-04T08:00:00Z"), quellen: ["neu"] }),
      spiel({ appid: 4, kommend: false, release: sek("2026-12-03T08:00:00Z") }),
      spiel({ appid: 5, kommend: true, release: sek("2026-12-20T08:00:00Z") }),
    ];
    const r = erschienenAus(l, { "r:4": "2026-12-13T00:00:00Z" }, new Set(), JETZT, 8);
    expect(r.map((x) => x.appid)).toEqual([2, 1]);
    expect(r[0].abstand).toBe("gestern");
    expect(vorAbstand(-5)).toBe("vor 5 Tagen");
    expect(vorAbstand(-21)).toBe("vor 3 Wochen");
  });

  it("zeigt Deals ab 40 % Ersparnis, beste zuerst", () => {
    const d = (appid: number, ersparnis: number) => ({ appid, name: "x", bild: null, key: 5, steam: 10, ersparnis, haendler: "Loaded", link: null });
    const cache = { stand: "x", deals: [d(1, 0.5), d(2, 0.88), d(3, 0.3), d(4, 0.7)] };
    expect(dealsAus(cache, { "d:4": "2026-12-10T00:00:00Z" }, JETZT, 8).map((x) => x.appid)).toEqual([2, 1]);
    expect(dealsAus(null, null, JETZT, 8)).toEqual([]);
  });

  it("nimmt fürs Widget nur Wishlist-Keys, die Seite bekommt auch Hype-Angebote", () => {
    const d = (appid: number, quelle: string, key: number | null) => ({ appid, name: "x", bild: null, key, steam: 10, ersparnis: key ? 1 - key / 10 : 0, haendler: "Loaded", link: null, quelle, rabatt: 0.5 });
    const cache = { stand: "x", deals: [d(1, "wunsch", 5), d(2, "hype", 2), d(3, "wunsch", null), d(4, "hype", 4), d(5, "wunsch", 3)] };
    expect(dealsAus(cache, null, JETZT, 8).map((x) => x.appid)).toEqual([5, 1]);
    expect(dealsAus(cache, null, JETZT, 8)[0]).not.toHaveProperty("quelle");
    const seite = angeboteAus(cache, { "d:1": "2026-12-10T00:00:00Z" }, new Set([5]), new Set([4]), JETZT);
    expect(seite.map((x) => x.appid)).toEqual([2, 3]);
    expect(angeboteAus({ deals: [{ appid: 9, ersparnis: 0.5 }] }, null, new Set(), new Set(), JETZT)).toEqual([]);
  });

  it("baut Ausblende-Einträge nur für gültige Schlüssel", () => {
    expect(ausblendenPatch("r:123", "Tropico 7", undefined, false, JETZT)).toEqual({ ausgeblendet: { "r:123": "2026-12-13T10:00:00.000Z" }, namen: { "r:123": "Tropico 7" } });
    expect(ausblendenPatch("d:5", "", 99, false, JETZT)?.ausgeblendet["d:5"]).toBe("2027-01-05T10:00:00.000Z");
    expect(ausblendenPatch("d:5", null, 7, true, JETZT)).toEqual({ ausgeblendet: { "d:5": null }, namen: {} });
    expect(ausblendenPatch("chris.f", "x", 7, false, JETZT)).toBeNull();
    expect(ausblendenPatch("r:1/../x", "x", 7, false, JETZT)).toBeNull();
  });
});
