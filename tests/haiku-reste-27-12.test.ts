import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MeinKaderListe } from "@/app/foundation/shared/MeinKaderPanel";
import { ersterEigenerPickText, MASKOTTCHEN_ERKLAERUNG } from "@/app/foundation/draft-modern/draft-format";
import { apronWarnungText, type ApronWarnung } from "@/lib/market/apron-warnung";

/** Testrunde 27.12. (B1, B7, B9): kurze Wächter für Wortlaute, die vorher in die Irre führten. */
describe("Testrunde 27.12.", () => {
  it("B1: Stamm- und Entwicklungsplätze getrennt, nie 17 von 16", () => {
    const html = renderToStaticMarkup(
      createElement(MeinKaderListe, { disziplinName: "Hockey", eigene: [], kandidat: null, kader: 17, pflicht: 12, wunsch: 16, max: 16, entwicklungsPlaetze: 2, onProfil: () => undefined }),
    );
    expect(html).toContain("16 von 16 Stamm · 1 von 2 Entwicklung (bis 23)");
    expect(html).toContain("max. 18");
  });

  it("B7: erster Pick ohne Kürzel und ohne zweite Zahl, Klubname ausgeschrieben", () => {
    expect(ersterEigenerPickText({ anzeigeVersatz: 1, mein: { naechsterZug: { runde: 1, platz: 37 }, picksBisZug: 36 } })).toBe("Dein erster Pick ist Pick 38 in Runde 1");
    expect(MASKOTTCHEN_ERKLAERUNG).not.toContain("P-S");
  });

  it("B9: der Apron-Satz sagt, was zählt und dass die Kosten von diesem Kauf kommen", () => {
    const w = { linie: 1, ueberschritten: false, schonDarueber: true, summe: 103, handgeldProJahr: 1.9, mitFestenWechseln: false, gedeckelt: false, ueber: 12.4, kosten: 1.8, ausgleichWeg: 0, ruht: false, vorlaeufig: false } as ApronWarnung;
    const { satz } = apronWarnungText(w);
    expect(satz).toContain("Für den Apron zählen dann 103,0 C: die vereinbarten Gehälter plus Handgeld je Vertragsjahr (davon 1,9 C Handgeld aus diesem Kauf)");
    expect(satz).toContain("Dieser Kauf kostet dich dadurch etwa 1,8 C Cash zusätzlich je Saison.");
  });
});
