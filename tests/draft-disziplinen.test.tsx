import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DraftDisziplinen } from "@/app/foundation/draft-modern/DraftDisziplinen";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";

/** Chris, 02.01.: beim gewählten Spieler alle 20 Disziplinen mit Wirkung und Stammplätzen; ohne Kader kein „alles Stammplatz“. */
const wert = (v: number) => ({ text: String(v), exakt: true, schaetzung: v, von: v, bis: v });
const zeile = (id: string, v: number) => ({ item: { playerId: id, name: id }, sicht: { playerId: id, disziplinen: Object.fromEntries(officialDisciplineWeightOrder.map((d) => [d, wert(v)])) } });

function html(kaderGroesse: number, staerke = 60) {
  const z = zeile("neu", staerke);
  const eigene = Array.from({ length: kaderGroesse }, (_, i) => 70 - i * 10);
  const k = {
    meinKader: eigene.map((_, i) => ({ playerId: `e${i}` })),
    zeilen: [z],
    disziplinInfo: Object.fromEntries(officialDisciplineWeightOrder.map((d) => [d, { kategorie: "power", plaetze: 3 }])),
    vorbereitung: { teamId: "t", werte: Object.fromEntries(officialDisciplineWeightOrder.map((d) => [d, eigene])), staerken: {} },
    stufenSchwellen: {},
  };
  return renderToStaticMarkup(createElement(DraftDisziplinen, { k: k as never, z: z as never }));
}

describe("Draft: 20 Disziplinen beim gewählten Spieler", () => {
  it("zeigt alle zwanzig", () => {
    expect(html(0).match(/class="dzr-z"/g)).toHaveLength(20);
  });

  it("schon am Anfang steht der Vergleich mit dem eigenen Kader: dein Bester und die Lücke", () => {
    const h = html(1); // Eigene 70 für 3 Startplätze, er hat 60.
    expect(h).toContain("dein Bester hat 70");
    expect(h).toContain("Füllt eine Lücke in 20 von 20");
    expect(h).not.toContain("freien Spieler");
    expect(h).not.toContain("%");
  });

  it("eine Lücke zählt und leuchtet nur, wenn er sie brauchbar füllt", () => {
    expect(html(1, 60)).toContain('class="dd-stamm"');
    const schwach = html(1, 10);
    expect(schwach).toContain("Füllt keine Lücke brauchbar");
    expect(schwach).not.toContain('class="dd-stamm"');
  });

  it("mit Kader: Platz bei dir gegen die Startplätze", () => {
    // Eigene 70, 60, 50 → er (60) liegt auf Platz 2 von 3 Startplätzen.
    const h = html(3);
    expect(h).toContain("Stammplatz in 20 von 20");
    expect(h).toContain("wäre bei dir Platz 2. von 3 Startplätzen");
    expect(h).toContain("Besser als dein Bester in 0");
  });
});
