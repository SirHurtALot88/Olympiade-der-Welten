import { describe, expect, it } from "vitest";

import { ohneLageDoppelung, STEHT_AUF_LAGE_DOPPELT, type StehtAufDemSpiel } from "@/lib/season/saisonstand-modern-logik";

/**
 * UI-Runde 1 (18.12.): Abstand zur Linie steht einmal („3 Pkt vor Platz 4“ im Kopf), nicht noch einmal als „Polster auf Platz 4“ in
 * „Was auf dem Spiel steht“. Titel-Abstand und Restspieltage sind andere Aussagen und bleiben.
 */
describe("Abstand nur einmal (UI-Runde 1)", () => {
  const liste: StehtAufDemSpiel[] = [
    { id: "titel", label: "Zum Titel", wert: "−3 Pkt", ton: "leise" },
    { id: "polster", label: "Polster auf Platz 4", wert: "+3 Pkt", ton: "gut" },
    { id: "abstieg", label: "Zur Abstiegszone", wert: "+5 Pkt", ton: "gut" },
    { id: "aufstieg", label: "Zum Aufstieg", wert: "−2 Pkt", ton: "leise" },
    { id: "rettung", label: "Zur Rettung", wert: "−1 Pkt", ton: "warn" },
    { id: "rest", label: "Noch 11 Spieltage", wert: "bis 44 Pkt", ton: "leise" },
  ];

  it("streicht genau die Posten, die der Lagesatz schon sagt", () => {
    expect(ohneLageDoppelung(liste).map((x) => x.id)).toEqual(["titel", "rest"]);
    expect([...STEHT_AUF_LAGE_DOPPELT].sort()).toEqual(["abstieg", "aufstieg", "polster", "rettung"]);
  });
});
