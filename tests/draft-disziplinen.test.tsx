import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DraftDisziplinen } from "@/app/foundation/draft-modern/DraftDisziplinen";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";

/** Chris, 02.01.: beim gewählten Spieler alle 20 Disziplinen mit Wirkung und Stammplätzen; ohne Kader kein „alles Stammplatz“. */
const wert = (v: number) => ({ text: String(v), exakt: true, schaetzung: v, von: v, bis: v });
const zeile = (id: string, v: number) => ({ item: { playerId: id, name: id }, sicht: { playerId: id, disziplinen: Object.fromEntries(officialDisciplineWeightOrder.map((d) => [d, wert(v)])) } });

function html(kaderGroesse: number) {
  const z = zeile("neu", 60);
  const eigene = Array.from({ length: kaderGroesse }, (_, i) => 70 - i * 10);
  const k = {
    meinKader: eigene.map((_, i) => ({ playerId: `e${i}` })),
    zeilen: [z, zeile("b", 80), zeile("c", 40), zeile("d", 20)],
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

  it("ohne genug Kader steht der Abstand zu den freien Spielern da, kein Stammplatz", () => {
    const h = html(1);
    expect(h).toContain("unter den freien Spielern");
    // Von den vier freien Spielern (80, 60, 40, 20) ist er besser als zwei.
    expect(h).toContain("50 %");
    expect(h).not.toContain("Stammplatz in");
  });

  it("mit Kader: Platz bei dir gegen die Startplätze", () => {
    // Eigene 70, 60, 50 → er (60) liegt auf Platz 2 von 3 Startplätzen.
    const h = html(3);
    expect(h).toContain("Stammplatz in 20 von 20");
    expect(h).toContain("Platz 2. in deinem Kader, 3 Stammplätze");
  });
});
