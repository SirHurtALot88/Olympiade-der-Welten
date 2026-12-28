/**
 * Transfertest 28.12., Runde 2: eine Quelle für den Kartenpreis, Postfach springt zur Meldung, freie Plätze zählen Zusagen mit.
 */
import { describe, expect, it, vi } from "vitest";

const karte = vi.hoisted(() => ({ preis: null as number | null }));
vi.mock("@/lib/market/karten-preis", () => ({ kartenPreis: () => karte.preis }));
vi.mock("@/lib/market/ausland-direktkauf", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  sichtFuerSpieler: (gs: unknown) => gs,
}));
vi.mock("@/lib/marktwert/marktwert-sicht", () => ({ marktwertAnzeigeFuerTeam: () => ({ von: 14, bis: 30, exakt: false }) }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 20 }));
vi.mock("@/lib/scouting/scout-auftraege", () => ({ scoutFundWissensStufe: () => 0 }));
vi.mock("@/lib/scouting/scouting-reveal-state", () => ({ getEffectiveRevealConfidence: () => 0 }));

import { kaderPlatzText } from "@/app/foundation/transfermarkt-modern/GeldFreigabeTafel";
import { merkeAbschlussWunsch, postfachWunsch, vergissPostfachWunsch } from "@/lib/foundation/postfach-wunsch";
import { verschleiereWunsch } from "@/lib/market/richtpreis-nebel";

const stand = { players: [{ id: "p1" }], rosters: [{ playerId: "p1", teamId: "K1" }], seasonState: {} } as never;
const wunsch = { ok: true as const, richtpreis: 10.5, wunsch: { betrag: 10.5, sofort: 10.5, raten: 0 }, lage: "normal" as never, satz: 0.1, geduld: 3, sperreRest: 0 };

describe("Angebotsfenster und „Zu haben“ nennen denselben Preis", () => {
  it("ausgeschrieben: der Kartenpreis, ohne Nebelspanne", () => {
    karte.preis = 8.9;
    const r = verschleiereWunsch(stand, "T1", "p1", wunsch);
    expect(r).toMatchObject({ ok: true, richtpreis: 8.9, wunsch: { betrag: 8.9, sofort: 8.9 } });
    expect(r.ok && r.richtpreisSpanne).toBeFalsy();
  });

  it("nicht ausgeschrieben: weiter die Spanne", () => {
    karte.preis = null;
    const r = verschleiereWunsch(stand, "T1", "p1", wunsch);
    expect(r.ok && r.richtpreisSpanne).toBeTruthy();
  });
});

describe("„Im Postfach bestätigen“", () => {
  it("merkt sich die Kennung der Meldung „hat zugestimmt“", () => {
    merkeAbschlussWunsch({ saveId: "s", teamId: "M-M", art: "angebot", id: "a1" });
    expect(postfachWunsch()).toBe("abschluss_bestaetigung:s:M-M:angebot:a1");
    vergissPostfachWunsch();
    expect(postfachWunsch()).toBeNull();
  });
});

describe("freie Kaderplätze neben dem Geld", () => {
  it("Zusagen zählen mit, damit es zu „Kader voll“ passt", () => {
    expect(kaderPlatzText(1, 15, 16)).toBe(" · mit Zusagen 16, 0 Plätze frei");
    expect(kaderPlatzText(1, 15, 15)).toBe(" · 1 Platz frei");
    expect(kaderPlatzText(3, 13, undefined)).toBe(" · 3 Plätze frei");
    expect(kaderPlatzText(null, 13, 13)).toBe("");
  });
});
