import { describe, expect, it } from "vitest";

import type { Lage } from "@/lib/zeitung/baustein";
import { zitatVon } from "@/lib/zeitung/bausteine-sport";
import type { Spieler } from "@/lib/zeitung/lage";
import { klartext, klubSatz, spielerSatz } from "@/lib/zeitung/sprache";

/**
 * Absturz (23.12.): die Zeitung baut jede fruehere Ausgabe mit nach. Wer damals zitiert wurde und heute ohne Klub ist
 * (entlassen, ins Ausland verkauft), riss die ganze Seite mit.
 */
describe("Arenabote: Zitat nach einem Wechsel", () => {
  const lage = (auftritte: Array<{ spielerId: string; klubId: string }>) =>
    ({
      nr: 1,
      saison: { tage: [{ nr: 1, auftritte }], klubs: new Map([["w", { id: "w", ...klubSatz("w", "Well Done") }]]), andere: new Map() },
      vorher8: { texte: [], geruechte: [] },
      w: (_: string, fassungen: string[]) => fassungen[0]!,
    }) as unknown as Lage;
  const ohneKlub = { ...spielerSatz("p", "Maw", "m"), id: "p", name: "Maw", klubId: "", klasse: "Tank", roh: { traitsPositive: [], traitsNegative: [] } } as unknown as Spieler;

  it("nennt den Klub, fuer den er damals angetreten ist", () => {
    expect(klartext(zitatVon(lage([{ spielerId: "p", klubId: "w" }]), ohneKlub).von)).toBe("Maw, Tank, Well Done");
  });

  it("laesst den Klub weg, wenn es keinen gibt", () => {
    expect(klartext(zitatVon(lage([]), ohneKlub).von)).toBe("Maw, Tank");
  });
});
