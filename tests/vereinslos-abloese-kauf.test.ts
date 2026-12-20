import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abloeseFuerKauf, forderungAnzeige } from "@/app/foundation/transfermarkt-modern/tm-team";
import { deckeleVerkaufAnMarkt } from "@/lib/market/markt-preis-gleich";
import { abloesefreiEinstand, vereinslosAbloeseFrei, vereinslosKaufpreis } from "@/lib/market/vereinslos-kaufpreis";
import { stempleVereinslosAbloese } from "@/lib/resolve/vereinslos-abloese";

/**
 * VEREINSLOS_ABLOESE (20.12.): wer keinen Verein hat, kostet ausserhalb des Drafts keine Abloese (nur Handgeld); im Draft der Marktwert.
 * Reine Rechnung der EINEN Stelle `lib/market/vereinslos-kaufpreis.ts` und ihrer Anzeige (`tm-team.ts`); der Kaufweg steht in tests/transfermarkt-local-service.test.ts.
 */
const ENV = ["OLY_VEREINSLOS_ABLOESE", "NEXT_PUBLIC_OLY_VEREINSLOS_ABLOESE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saisonId = "season-1") {
  return stempleVereinslosAbloese({
    scenarioMeta: { gameMode: "battle" },
    season: { id: saisonId, matchdayIds: ["md-1"] },
    seasonState: { seasonId: saisonId, matchdayResults: [] },
  } as never) as never;
}

describe("vereinslos-abloese: Kaufpreis und Anzeige", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("neu: Vereinslose kosten 0, der Marktwert bleibt Referenz", () => {
    const gs = spielstand();
    expect(vereinslosAbloeseFrei(gs)).toBe(true);
    expect(vereinslosKaufpreis(gs, 40)).toBe(0);
    expect(vereinslosKaufpreis(gs, null)).toBeNull();
  });

  it("Draft bleibt beim Marktwert: Festkonditionen und Saison-1-Draft-Quellen", () => {
    const gs = spielstand();
    expect(vereinslosKaufpreis(gs, 40, { draftFestkonditionen: true })).toBe(40);
    expect(vereinslosKaufpreis(gs, 40, { transferSource: "season1_autoprep_topup" })).toBe(40);
    expect(vereinslosKaufpreis(gs, 40, { transferSource: "ai_roster_fill" })).toBe(40);
    expect(vereinslosKaufpreis(gs, 40, { transferSource: "manual_transfermarkt_buy" })).toBe(0);
    // Dieselbe Quelle in einer spaeteren Saison ist kein Draft mehr.
    expect(vereinslosKaufpreis(spielstand("season-2"), 40, { transferSource: "ai_roster_fill" })).toBe(0);
  });

  it("Rückweg alt: Marktwert wie bisher", () => {
    process.env.OLY_VEREINSLOS_ABLOESE = "alt";
    const gs = spielstand();
    expect(vereinslosAbloeseFrei(gs)).toBe(false);
    expect(vereinslosKaufpreis(gs, 40)).toBe(40);
  });

  it("Anzeige: Vereinslose „ablösefrei“ mit Handgeld, Gelistete weiter Richtpreis, ohne Feld der Marktwert", () => {
    const handgeldRichtwert = { betrag: 3, hover: "Handgeld: 20 %." };
    const frei = { marketValue: 40, transferliste: null, handgeldRichtwert, kaufpreis: 0 };
    expect(abloeseFuerKauf(frei)).toBe(0);
    const a = forderungAnzeige(frei);
    expect(a).toMatchObject({ betrag: 0, text: "ablösefrei", sortWert: 0, handgeld: 3, gesamt: 3 });

    const draft = { marketValue: 40, transferliste: null, handgeldRichtwert: null, kaufpreis: 40 };
    expect(forderungAnzeige(draft)).toMatchObject({ betrag: 40, gesamt: 40 });

    const altesFeld = { marketValue: 40, transferliste: null, handgeldRichtwert: null };
    expect(abloeseFuerKauf(altesFeld)).toBe(40);

    const gelistet = { marketValue: 40, kaufpreis: 0, handgeldRichtwert: null, transferliste: { schnaeppchen: 1, richtpreis: 48, marktwert: 40, teamName: "Alpha", hover: "x" } as never };
    expect(abloeseFuerKauf(gelistet)).toBe(40);
    expect(forderungAnzeige(gelistet)).toMatchObject({ betrag: 48 });
  });

  describe("Arbitrage: ablösefrei holen und an den Markt verkaufen bringt keinen Gewinn", () => {
    const spieler = { id: "p1", marketValue: 20, displayMarketValue: 20 } as never;
    const roh = { saleFactor: 1, salePrice: 20, baseMarketValue: 20 };
    const eintrag = (extra: object = {}) => ({ playerId: "p1", teamId: "A-A", purchasePrice: 0, handgeld: { betrag: 2, proJahr: 2, laufzeit: 1 }, joinedSeasonId: "season-1", ...extra }) as never;

    it("Verkauf an den Markt höchstens Einstand (Ablöse 0 plus Handgeld)", () => {
      const gs = spielstand();
      expect(abloesefreiEinstand(gs, eintrag())).toBe(2);
      const r = deckeleVerkaufAnMarkt(gs, roh, spieler, null, eintrag());
      expect(r.salePrice).toBe(2);
      expect(r.saleFactor).toBe(0.1);
      // Ohne Handgeld (Rotation) bringt der Verkauf höchstens 0.
      expect(deckeleVerkaufAnMarkt(gs, roh, spieler, null, eintrag({ handgeld: null })).salePrice).toBe(0);
    });

    it("greift auch ohne den Deckel marktPreisGleich und findet den Eintrag im Spielstand", () => {
      const gs = { ...(spielstand() as object), rosters: [eintrag()] } as never;
      expect(deckeleVerkaufAnMarkt(gs, roh, spieler).salePrice).toBe(2);
    });

    it("keine Begrenzung: gekaufte mit Ablöse, Draft-Picks, Zugänge früherer Saisons, Rückweg alt", () => {
      const gs = spielstand();
      expect(deckeleVerkaufAnMarkt(gs, roh, spieler, null, eintrag({ purchasePrice: 20 }))).toBe(roh);
      expect(deckeleVerkaufAnMarkt(gs, roh, spieler, null, eintrag({ draftPickS1: true }))).toBe(roh);
      expect(deckeleVerkaufAnMarkt(spielstand("season-2"), roh, spieler, null, eintrag())).toBe(roh);
      process.env.OLY_VEREINSLOS_ABLOESE = "alt";
      expect(deckeleVerkaufAnMarkt(spielstand(), roh, spieler, null, eintrag())).toBe(roh);
    });
  });
});
