import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GehaltAusLage } from "@/app/foundation/spielerprofil/GehaltAusLage";
import type { GehaltsLageErgebnis } from "@/lib/contracts/gehalts-lage-spielstand";
import type { GehaltsLueckeStufe } from "@/lib/contracts/gehalts-lage";

function ergebnis(stufe: GehaltsLueckeStufe, luecke: number, mitZeilen = true): GehaltsLageErgebnis {
  return {
    markt: { marktgehalt: 15.6, leiter: 14.2, leistung: 1.1, verlauf: 1, verlaufEntwicklung: 0, verlaufAlter: 0 },
    forderung: {
      forderung: 18.9,
      marktgehalt: 15.6,
      faktor: 1.21,
      zeilen: mitZeilen
        ? [
            { schluessel: "besitzstand", name: "Hängt am alten Gehalt", anteil: 12.5, grund: "„Ich habe 27,0 C verdient.“" },
            { schluessel: "treue", name: "Treue", anteil: -4, grund: "seit 3 Saisons hier, loyal" },
          ]
        : [],
      rahmen: null,
      gegenangebotUebernommen: false,
      stolz: 0.6,
      egoTyp: false,
    },
    marktwert: 62,
    altesGehalt: 15,
    luecke: { luecke, stufe },
    rufAbstand: 0,
    spielzeitRang: 2,
  };
}

describe("Gehalt aus der Lage: Anzeige (G2)", () => {
  it("zeigt ohne Ergebnis nichts (Stempel alt, fremder Spieler)", () => {
    expect(renderToStaticMarkup(<GehaltAusLage lage={null} gehalt={15} />)).toBe("");
  });

  it("zeigt Marktgehalt, Forderung, je Grund eine Zeile mit Vorzeichen und die Lücke als Kästchen", () => {
    const html = renderToStaticMarkup(<GehaltAusLage lage={ergebnis("nachverhandeln", 1.55)} gehalt={12.2} />);
    expect(html).toContain('data-testid="spielerprofil-marktgehalt"');
    expect(html).toContain("15,6 C");
    expect(html).toContain("18,9 C");
    expect(html).toContain("+12,5 %");
    expect(html).toContain("−4 %");
    expect(html).toContain("will nachverhandeln");
    expect(html).toContain("spr-lage-kaestchen is-voll");
    expect(html).toContain("var(--stufe-orange)");
    // Erklärungen nur per Hover (title), kein Fließtext
    expect(html).toContain('title="Marktgehalt 15,6 C → Forderung 18,9 C');
    expect(html).toContain("seit 3 Saisons hier, loyal");
  });

  it("färbt die Stufen: gut bezahlt grün, zufrieden ohne Farbe, unterbezahlt Rahmen, dringend rot", () => {
    const stufe = (s: GehaltsLueckeStufe, x: number) => renderToStaticMarkup(<GehaltAusLage lage={ergebnis(s, x, false)} gehalt={12} />);
    expect(stufe("gutBezahlt", 0.9)).toContain("var(--stufe-gruen)");
    const zufrieden = stufe("zufrieden", 1.05);
    expect(zufrieden).not.toContain("is-voll");
    expect(zufrieden).not.toContain("is-rahmen");
    expect(stufe("unterbezahlt", 1.3)).toContain("spr-lage-kaestchen is-rahmen");
    expect(stufe("dringend", 2.1)).toContain("var(--stufe-rot)");
  });
});
