import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandsAngebotHover, auslandsAngebotHoverDaten, auslandsAngeboteFuerTeam, auslandsAngebotTexte } from "@/lib/schatten/auslands-lesen";
import { beantworteAuslandsAngebot, verfalleAuslandsAngebote } from "@/lib/schatten/auslands-angebote";
import { auslandsMoralZeilen, gehaltsAbstand, lockungsFolge, verweigerungsFolge } from "@/lib/schatten/auslands-moral";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";

const ENV = "OLY_AUSLANDS_ANGEBOTE";
let gemerkt: string | undefined;
beforeEach(() => {
  gemerkt = process.env[ENV];
  delete process.env[ENV];
});
afterEach(() => {
  if (gemerkt === undefined) delete process.env[ENV];
  else process.env[ENV] = gemerkt;
});

function angebot(teil: Partial<AuslandsAngebotRecord> = {}): AuslandsAngebotRecord {
  return {
    id: "a1",
    seasonId: "season-1",
    teamId: "T1",
    activePlayerId: "ap1",
    playerId: "p1",
    kaeuferId: "AUR-1-01",
    kontinent: "AUR",
    kaeuferName: "Testklub",
    kontinentName: "Aurelien",
    betrag: 30,
    vk: 24,
    restgehalt: 4,
    mw: 20,
    gehaltDort: 9,
    gehaltJetzt: 4,
    vertragsEnde: 3,
    status: "offen",
    erstelltSpieltag: 3,
    ...teil,
  } as AuslandsAngebotRecord;
}

/** Spielstand mit zwei gebuchten Spieltagen und Stempel „neu“ (Stempel ab Saisonbeginn). */
function spielstand(liste: AuslandsAngebotRecord[], gebucht = 3) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: Array.from({ length: 10 }, (_, i) => `md-${i + 1}`) },
    players: [{ id: "p1", name: "Tyrael" }],
    seasonState: {
      seasonId: "season-1",
      auslandsAngebote: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      auslandsAngebotListe: liste,
      matchdayResults: Array.from({ length: gebucht }, (_, i) => ({ seasonId: "season-1", matchdayId: `md-${i + 1}`, status: "preview_applied" })),
    },
  } as never as Parameters<typeof beantworteAuslandsAngebot>[0];
}

describe("Auslandsangebote: Antwort und Frist", () => {
  it("Ablehnen: Status abgelehnt, entschieden vom Menschen am gebuchten Spieltag", () => {
    const r = beantworteAuslandsAngebot(spielstand([angebot()]), "a1", "ablehnen", "T1");
    expect(r.ok).toBe(true);
    expect(r.angebot).toMatchObject({ status: "abgelehnt", entscheidung: "mensch", entschiedenSpieltag: 3 });
    expect(r.gameState.seasonState.auslandsAngebotListe?.[0]?.status).toBe("abgelehnt");
  });

  it("nur der Besitzer des Teams antwortet, und nur einmal", () => {
    const gs = spielstand([angebot()]);
    expect(beantworteAuslandsAngebot(gs, "a1", "ablehnen", "T2")).toMatchObject({ ok: false, reason: "nicht_dein_team" });
    const einmal = beantworteAuslandsAngebot(gs, "a1", "ablehnen", "T1");
    expect(beantworteAuslandsAngebot(einmal.gameState, "a1", "ablehnen", "T1")).toMatchObject({ ok: false, reason: "schon_beantwortet" });
    expect(beantworteAuslandsAngebot(gs, "gibt-es-nicht", "ablehnen", "T1")).toMatchObject({ ok: false, reason: "angebot_nicht_gefunden" });
  });

  it("Frist: ein Angebot aus der Vorsaison verfaellt, ein angenommenes entfaellt; ohne Faelliges bleibt der Stand derselbe", () => {
    const gs = spielstand([angebot({ seasonId: "season-0", id: "alt1" }), angebot({ seasonId: "season-0", id: "alt2", status: "angenommen" })]);
    const neu = verfalleAuslandsAngebote({ ...gs, season: { id: "season-0", matchdayIds: [] } } as never);
    // Saison passt, aber ohne Fenster (kein Mittel-Spieltag) ist die Frist vorbei.
    expect(neu.seasonState.auslandsAngebotListe?.map((a) => a.status)).toEqual(["verfallen", "entfallen"]);
    expect(verfalleAuslandsAngebote(neu)).toBe(neu);
  });
});

describe("Auslandsangebote: Moral", () => {
  const spieler = { id: "p1", name: "Tyrael", traitsPositive: [], traitsNegative: [] } as never;

  it("kein Gehaltsabstand, keine Folgen", () => {
    expect(gehaltsAbstand(4.5, 4)).toBe(0);
    expect(lockungsFolge({ gehaltDort: 4.5, gehaltJetzt: 4 }, 1)).toBe(0);
    expect(verweigerungsFolge({ gehaltDort: 4.5, gehaltJetzt: 4 }, 1, 0)).toBe(0);
  });

  it("grosser Abstand: Folge steigt mit dem Abstand und wird bei jeder Wiederholung groesser", () => {
    const mittel = verweigerungsFolge({ gehaltDort: 6, gehaltJetzt: 4 }, 1, 0);
    const gross = verweigerungsFolge({ gehaltDort: 12, gehaltJetzt: 4 }, 1, 0);
    expect(gross).toBeGreaterThan(mittel);
    expect(verweigerungsFolge({ gehaltDort: 12, gehaltJetzt: 4 }, 1, 1)).toBeGreaterThan(gross);
  });

  it("offenes Angebot lockt, abgelehntes kostet und baut sich ueber sechs gebuchte Spieltage ab", () => {
    const offen = auslandsMoralZeilen(spielstand([angebot()]), spieler, "T1");
    expect(offen.map((z) => z.reasonId)).toEqual(["auslandsangebot_lockung"]);
    expect(offen[0]!.valueDelta).toBeLessThan(0);
    const frisch = auslandsMoralZeilen(spielstand([angebot({ status: "abgelehnt", entschiedenSpieltag: 3 })], 3), spieler, "T1");
    const spaeter = auslandsMoralZeilen(spielstand([angebot({ status: "abgelehnt", entschiedenSpieltag: 3 })], 6), spieler, "T1");
    const weg = auslandsMoralZeilen(spielstand([angebot({ status: "abgelehnt", entschiedenSpieltag: 3 })], 9), spieler, "T1");
    expect(frisch[0]!.valueDelta).toBeLessThan(spaeter[0]!.valueDelta);
    expect(spaeter[0]!.valueDelta).toBeLessThan(0);
    expect(weg).toEqual([]);
  });

  it("anderes Team, angenommen oder Rueckweg alt: keine Moral-Zeile", () => {
    expect(auslandsMoralZeilen(spielstand([angebot()]), spieler, "T2")).toEqual([]);
    expect(auslandsMoralZeilen(spielstand([angebot({ status: "angenommen" })]), spieler, "T1")).toEqual([]);
    const alt = spielstand([angebot()]);
    (alt.seasonState as { auslandsAngebote: unknown }).auslandsAngebote = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(auslandsMoralZeilen(alt, spieler, "T1")).toEqual([]);
  });
});

describe("Auslandsangebote: Anzeige", () => {
  it("Texte und Hover nennen Betrag und Verkaufswert, aber keine Folgen für die Moral; Angebote je Team gefiltert", () => {
    const gs = spielstand([angebot(), angebot({ id: "a2", teamId: "T2" })]);
    expect(auslandsAngeboteFuerTeam(gs, "T1")).toHaveLength(1);
    const daten = auslandsAngebotHoverDaten(gs, angebot());
    expect(daten.spieler).toBe("Tyrael");
    const hover = auslandsAngebotHover(daten);
    expect(hover.angebot).toContain("30,0 C");
    expect(hover.angebot).toContain("Aufschlag");
    // Chris 23.12.: was daraus folgt, steht erst nach der Wahl (`inbox-antwort.ts`).
    expect(`${hover.ablehnen} ${hover.gehalt}`).not.toContain("Moral");
    const text = auslandsAngebotTexte("Tyrael", angebot({ status: "vollzogen", erloes: 26 }));
    expect(text.text).toContain("gewechselt");
    expect(auslandsAngebotTexte("Tyrael", angebot({ status: "entfallen", grund: "kaeufer_kasse" })).text).toContain("nicht mehr leisten");
  });
});
