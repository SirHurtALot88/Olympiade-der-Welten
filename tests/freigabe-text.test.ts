import { describe, expect, it } from "vitest";

import { freigabeRueckfrage } from "@/lib/contracts/freigabe-text";

describe("Rückfrage vor dem Freigeben", () => {
  const basis = { name: "Colonys Sting", er: "Er", sein: "sein" } as const;

  it("sagt ablösefrei nur, wenn wirklich nichts gebucht wird", () => {
    expect(freigabeRueckfrage({ ...basis, betrag: 0, geldKreislaufNeu: true })).toContain("ablösefrei");
  });

  it("nennt beim ersten Draft-Vertrag Betrag und Grund", () => {
    const text = freigabeRueckfrage({ ...basis, betrag: 8.41, geldKreislaufNeu: true });
    expect(text).toContain("8,41 C Ablöse");
    expect(text).toContain("erster Vertrag aus dem Draft");
  });

  it("nennt nach der alten Regel nur den Betrag", () => {
    const text = freigabeRueckfrage({ ...basis, betrag: 12, geldKreislaufNeu: false });
    expect(text).toContain("12 C Ablöse");
    expect(text).not.toContain("Draft");
  });
});
