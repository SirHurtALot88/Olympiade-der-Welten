import { describe, expect, it } from "vitest";

import { beschwerdeTexte, type BeschwerdeLetzte, type BeschwerdeTextLage } from "@/lib/ereignisse/beschwerde-texte";
import { BESCHWERDE_ABSAETZE, BESCHWERDE_REAKTIONEN, BESCHWERDE_SAETZE, BESCHWERDE_TITEL } from "@/lib/ereignisse/beschwerde-texte-daten";
import { freundTexte } from "@/lib/ereignisse/freund-texte";
import { FREUND_ABSAETZE, FREUND_REAKTIONEN, FREUND_SAETZE, FREUND_TITEL } from "@/lib/ereignisse/freund-texte-daten";
import { halbserieTexte } from "@/lib/ereignisse/halbserie-texte";
import { HALBSERIE_ABSAETZE, HALBSERIE_TITEL } from "@/lib/ereignisse/halbserie-texte-daten";
import { kurzmeldung } from "@/lib/text/kurzmeldung";
import { KURZMELDUNGEN } from "@/lib/text/kurzmeldungen-daten";
import { AKTIONS_TEXTE } from "@/lib/marketing/aktions-texte-daten";
import { aktionsText } from "@/lib/marketing/aktions-texte";
import { fuelleText, leeresGedaechtnis, mitGelesen, waehleText } from "@/lib/text/textbausteine";
import { STIMMEN } from "@/lib/text/stimmen";

const ZUG: Record<string, string> = { hitzkopf: "Feisty", rechner: "Cool", soeldner: "Mercenary", treuer: "Loyal", stiller: "Timid", star: "Diva" };
const spieler = (name: string, zug: string) => ({ id: name, name, gender: "f", traitsPositive: [zug], traitsNegative: [] }) as unknown as BeschwerdeTextLage["player"];

describe("Textbausteine", () => {
  it("nimmt Ungelesenes zuerst und bleibt bei gleicher Lage gleich", () => {
    const pool = [{ id: "a" }, { id: "b" }, { id: "c" }];
    let g = leeresGedaechtnis();
    const gesehen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const k = waehleText(pool, g, "x")!;
      expect(waehleText(pool, g, "x")!.id).toBe(k.id);
      gesehen.push(k.id);
      g = mitGelesen(g, [k.id]);
    }
    expect(new Set(gesehen).size).toBe(3);
    expect(waehleText(pool, g, "x")!.id).toBe(gesehen[0]);
  });

  it("verwirft einen Baustein, dem ein Wert fehlt", () => {
    expect(fuelleText("Hallo {name}", {})).toBeNull();
    expect(fuelleText("Hallo {name}", { name: "Kat" })).toBe("Hallo Kat");
  });

  it("jede Lage des Gespraechs ergibt Szene, Rede, Titel, Saetze und Reaktionen", () => {
    const letzten: (BeschwerdeLetzte | null)[] = [null, "gehalt", "versprechen", "gebrochen", "nein", "lassen"];
    for (const stimme of STIMMEN)
      for (const grund of ["einsaetze", "gehalt"] as const)
        for (const stark of [true, false])
          for (const einsaetze of [0, 3])
            for (const moral of [20, 50, 80])
              for (const letzte of letzten) {
                const t = beschwerdeTexte(
                  { saat: `${stimme}${grund}${moral}${letzte}`, player: spieler("Kat", ZUG[stimme]!), vergleich: spieler("Olaf", "Cool"), grund, stark, moral, letzte, rang: 2, vergleichRang: 7, einsaetze, vergleichEinsaetze: 9, gehalt: 2, vergleichGehalt: 3.5 },
                  leeresGedaechtnis(),
                );
                expect(t.absaetze).toHaveLength(2);
                expect(t.titel).toContain("Kat");
                expect(t.absaetze.join(" ")).not.toMatch(/[{}]|undefined|\b0-mal/);
                expect(t.absaetze[1]!.length).toBeLessThan(330);
                for (const a of ["gehalt", "tisch", "einsaetze", "rolle", "gebaeude", "vertrag", "nein", "lassen"] as const) expect(t.satz(a)).toBeTruthy();
                for (const a of ["gehalt", "einig", "geplatzt", "versprechen", "nein", "lassen"] as const) expect(t.reaktion(a)?.text).toBeTruthy();
              }
  });

  it("jede Marketing-Aktion hat mehrere Fassungen ohne offene Platzhalter", () => {
    for (const aktion of ["gesicht", "familientag", "sponsorenabend", "schulen", "trikot", "derbyfest"] as const) {
      let g = leeresGedaechtnis();
      const gesehen = new Set<string>();
      for (let i = 0; i < 6; i++) {
        const t = aktionsText(aktion, { team: "Silver Soldiers", name: "Kat", gegner: "Last Ride" }, g, "s")!;
        expect(t.text).not.toMatch(/[{}]/);
        gesehen.add(t.id);
        g = mitGelesen(g, [t.id]);
      }
      expect(gesehen.size).toBe(6);
    }
  });

  it("jede Lage der Halbserie ergibt Titel und Absaetze ohne Loecher", () => {
    for (const halbserie of [1, 2] as const)
      for (const rang of [null, 2, 10, 19])
        for (const eigene of [[], ["Kat"], ["Kat", "Olaf"]])
          for (const eigen of [true, false])
            for (const helfer of [null, { name: "Nyx", klub: "Royal Court" }]) {
              let g = leeresGedaechtnis();
              for (let i = 0; i < 4; i++) {
                const t = halbserieTexte(
                  { saat: `${halbserie}${rang}${i}`, halbserie, rang, liste: ["Vorro (Last Ride)", "Rilo (Cold Steel)"], beste: { spieler: "Vorro", klub: "Last Ride", punkte: "41,5", eigen }, helfer, eigene },
                  g,
                );
                expect(t.absaetze).toHaveLength(helfer ? 5 : 4);
                expect(`${t.titel} ${t.absaetze.join(" ")}`).not.toMatch(/[{}~]|undefined/);
                g = mitGelesen(g, t.ids);
              }
            }
  });

  it("jede Lage von Hol meinen Freund ergibt Szene, Rede, Saetze und Reaktionen", () => {
    for (const stimme of STIMMEN)
      for (const weg of ["frei", "liste", "auslauf", "ausland"] as const)
        for (const bund of [true, false])
          for (let i = 0; i < 3; i++) {
            const t = freundTexte(
              { saat: `${stimme}${weg}${bund}${i}`, player: spieler("Kat", ZUG[stimme]!), freund: spieler("Olaf", "Cool"), weg, klub: weg === "frei" ? null : "Last Ride", bund },
              leeresGedaechtnis(),
            );
            expect(t.absaetze).toHaveLength(2);
            expect(t.absaetze[1]).toContain("Olaf");
            expect(`${t.titel} ${t.absaetze.join(" ")}`).not.toMatch(/[{}~]|undefined|Stärke|Potenzial/);
            expect(t.absaetze[1]!.length).toBeLessThan(360);
            for (const a of ["merken", "zusagen", "ablehnen"] as const) {
              expect(t.satz(a)).not.toMatch(/[{}]/);
              expect(t.reaktion(a)?.text).toBeTruthy();
              expect(t.reaktion(a)!.text).not.toMatch(/[{}]/);
            }
          }
  });

  it("jede Kurzmeldung hat mehrere Fassungen, und jede nennt nur bekannte Werte", () => {
    const werte: Record<string, string> = Object.fromEntries(
      ["Gebaeude", "Klub", "bei", "wie", "gebaeude", "alt", "neu", "name", "aktuell", "abloese", "gehalt", "klub", "stufe", "seit", "grund", "jetzt", "vorher", "wortVorher", "wortJetzt", "was", "wissen", "bis", "mit", "spieltag"].map((k) => [k, `<${k}>`]),
    );
    for (const [art, vorrat] of Object.entries(KURZMELDUNGEN)) {
      expect(new Set(vorrat).size, art).toBe(vorrat.length);
      expect(vorrat.length, art).toBeGreaterThanOrEqual(5);
      const gesehen = new Set<string>();
      for (let i = 0; i < 80; i++) gesehen.add(kurzmeldung(art as keyof typeof KURZMELDUNGEN, `k${i}`, werte));
      expect(gesehen.size, art).toBe(vorrat.length);
      for (const text of gesehen) expect(text, art).not.toMatch(/[{}]/);
    }
  });

  it("jede Kennung ist einmalig", () => {
    const ids = [...BESCHWERDE_ABSAETZE, ...BESCHWERDE_REAKTIONEN, ...BESCHWERDE_SAETZE, ...BESCHWERDE_TITEL, ...AKTIONS_TEXTE, ...HALBSERIE_ABSAETZE, ...HALBSERIE_TITEL, ...FREUND_ABSAETZE, ...FREUND_SAETZE, ...FREUND_REAKTIONEN, ...FREUND_TITEL].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
