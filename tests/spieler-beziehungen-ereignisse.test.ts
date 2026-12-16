import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BEGEGNUNGS_TABELLE,
  begegnungenAusZeitfahrenProtokoll,
  istEchteNaehe,
  leseBegegnungen,
  naeheGrenzeM,
  type Begegnung,
} from "@/lib/beziehungen/begegnungen";
import { bucheBegegnungen, bucheBeziehungenNachSpieltag, matrixGewicht, type MatrixLeser } from "@/lib/beziehungen/ereignis-buchung";
import {
  BEZIEHUNG_BUND_START,
  beziehungFuer,
  bucheBeziehung,
  eintragVon,
  stempleSpielerBeziehungen,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";
import { stempleSpielerBeziehungenRegel } from "@/lib/resolve/spieler-beziehungen-regel";

const ENV = ["OLY_SPIELER_BEZIEHUNGEN", "NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};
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

const keineMatrix: MatrixLeser = () => 0;
const rempler = (abstandM: number | null | undefined, extra: Partial<Begegnung> = {}): Begegnung => ({ art: "rempler", akteurId: "A", zielId: "B", abstandM, ...extra });
const buche = (b: Begegnung[], disziplinId = "time-trial", matrix: MatrixLeser = keineMatrix, stand?: SpielerBeziehungenStand | null) => bucheBegegnungen(stand, b, { disziplinId, matrix });

describe("Begegnungen: Tabelle aus Abschnitt 4 des Konzepts", () => {
  it("Opfer und Taeter bekommen die Werte der Tabelle, gerichtet", () => {
    const { stand, bericht } = buche([rempler(1.0)]);
    expect(beziehungFuer(stand, "B", "A")).toBe(-4); // das Opfer traegt mehr nach
    expect(beziehungFuer(stand, "A", "B")).toBe(-1);
    expect(bericht.gebucht).toBe(2);
  });

  it("Sturz, Hilfe, Rettung und Verrat tragen ihre Zahlen und Narben", () => {
    expect(beziehungFuer(buche([{ ...rempler(1), art: "sturz" }]).stand, "B", "A")).toBe(-6);
    const hilfe = buche([{ ...rempler(1), art: "hilfe" }]).stand;
    expect(beziehungFuer(hilfe, "B", "A")).toBe(4);
    expect(beziehungFuer(hilfe, "A", "B")).toBe(2);
    const rettung = buche([{ ...rempler(1), art: "rettung" }]).stand;
    expect(eintragVon(rettung, "B", "A")).toMatchObject({ laufend: 10, narbe: 5 });
    const verrat = buche([{ ...rempler(1), art: "verrat" }], "battlefield").stand;
    expect(eintragVon(verrat, "B", "A")).toMatchObject({ laufend: -30, narbe: -30 });
    expect(beziehungFuer(verrat, "B", "A")).toBe(-60); // Erzfeind
    expect(eintragVon(verrat, "A", "B")).toMatchObject({ laufend: -10, narbe: 0 });
  });

  it("jede Art der Tabelle hat Ziel und Akteur; nur Verrat, Verletzungsfoul und Rettung sind gross", () => {
    for (const [art, regel] of Object.entries(BEGEGNUNGS_TABELLE)) {
      expect(regel.ziel).toBeDefined();
      expect(regel.akteur).toBeDefined();
      expect(regel.gross).toBe(["verrat", "foul-verletzung", "rettung"].includes(art));
    }
  });
});

describe("Begegnungen: nur bei echter Naehe", () => {
  it("Zeitfahren: hoechstens 1,4 m, sonst 2,0 m", () => {
    expect(naeheGrenzeM("time-trial")).toBe(1.4);
    expect(naeheGrenzeM("hockey")).toBe(2.0);
    expect(istEchteNaehe({ abstandM: 1.4 }, "time-trial")).toBe(true);
    expect(istEchteNaehe({ abstandM: 1.41 }, "time-trial")).toBe(false);
    expect(istEchteNaehe({ abstandM: 1.8 }, "hockey")).toBe(true);
    expect(istEchteNaehe({ abstandM: 2.1 }, "hockey")).toBe(false);
  });

  it("zu weit auseinander: nichts wird gebucht", () => {
    const { stand, bericht } = buche([rempler(1.9)]);
    expect(beziehungFuer(stand, "B", "A")).toBe(0);
    expect(bericht).toMatchObject({ gebucht: 0, zuWeit: 1 });
  });

  it("ohne Abstandsangabe: nicht belegt, also nichts gebucht", () => {
    for (const abstand of [null, undefined, Number.NaN, -1]) {
      const { stand } = buche([rempler(abstand as number | null | undefined)]);
      expect(beziehungFuer(stand, "B", "A")).toBe(0);
    }
    expect(buche([rempler(null)]).bericht.ohneAbstand).toBe(1);
  });

  it("dasselbe Ereignis bei 1,6 m zaehlt im Hockey, aber nicht im Zeitfahren", () => {
    expect(beziehungFuer(buche([rempler(1.6)], "hockey").stand, "B", "A")).toBe(-4);
    expect(beziehungFuer(buche([rempler(1.6)], "time-trial").stand, "B", "A")).toBe(0);
  });

  it("ein Spieler hat nie eine Beziehung zu sich selbst", () => {
    expect(buche([rempler(0.5, { zielId: "A" })]).bericht.gebucht).toBe(0);
  });
});

describe("Begegnungen: Gewicht aus der Team-Matrix", () => {
  it("Gewicht x(1 + 0,1 * |m|) nur in Richtung des Vorzeichens", () => {
    expect(matrixGewicht(-5, -4)).toBe(1.5);
    expect(matrixGewicht(5, 4)).toBe(1.5);
    expect(matrixGewicht(-5, 4)).toBe(1); // Hilfe unter Derby-Teams: kein Zuschlag
    expect(matrixGewicht(5, -4)).toBe(1);
    expect(matrixGewicht(0, -4)).toBe(1);
  });

  it("Derby (-5): der Aerger des Opfers zaehlt x1,5, die Matrix ist gerichtet", () => {
    // Opfer B (Team TB) sieht Taeter A (Team TA): Matrix TB -> TA = -5. Taeter A sieht Opfer B: Matrix TA -> TB = 0.
    const matrix: MatrixLeser = (von, zu) => (von === "TB" && zu === "TA" ? -5 : 0);
    const { stand } = buche([rempler(1, { akteurTeamId: "TA", zielTeamId: "TB" })], "time-trial", matrix);
    expect(beziehungFuer(stand, "B", "A")).toBe(-6); // -4 x 1,5
    expect(beziehungFuer(stand, "A", "B")).toBe(-1); // x1
  });

  it("Freundesteams (+5): Hilfe zaehlt x1,5; im selben Team oder ohne Team x1", () => {
    const matrix: MatrixLeser = () => 5;
    const hilfe = (extra: Partial<Begegnung>): Begegnung => ({ art: "hilfe", akteurId: "A", zielId: "B", abstandM: 1, ...extra });
    expect(beziehungFuer(buche([hilfe({ akteurTeamId: "TA", zielTeamId: "TB" })], "time-trial", matrix).stand, "B", "A")).toBe(6);
    expect(beziehungFuer(buche([hilfe({ akteurTeamId: "TA", zielTeamId: "TA" })], "time-trial", matrix).stand, "B", "A")).toBe(4);
    expect(beziehungFuer(buche([hilfe({})], "time-trial", matrix).stand, "B", "A")).toBe(4);
  });

  it("Derby-Teams und Hilfe: kein Zuschlag", () => {
    const matrix: MatrixLeser = () => -5;
    const { stand } = buche([{ art: "hilfe", akteurId: "A", zielId: "B", abstandM: 1, akteurTeamId: "TA", zielTeamId: "TB" }], "time-trial", matrix);
    expect(beziehungFuer(stand, "B", "A")).toBe(4);
  });
});

describe("Begegnungen: Tagesdeckel und grosse Ereignisse", () => {
  it("gewoehnliche Ereignisse zaehlen je gerichtetem Paar hoechstens +-12 am Spieltag", () => {
    const viele = Array.from({ length: 6 }, () => rempler(1));
    const { stand, bericht } = buche(viele);
    expect(beziehungFuer(stand, "B", "A")).toBe(-12); // sechsmal -4 waeren -24
    expect(beziehungFuer(stand, "A", "B")).toBe(-6); // sechsmal -1
    expect(bericht.gedeckelt).toBeGreaterThan(0);
  });

  it("der Deckel kuerzt die letzte Buchung auf den Rest", () => {
    const { stand } = buche([rempler(1), rempler(1), { ...rempler(1), art: "sturz" }]); // -4, -4, -6 -> -12 ist voll nach drei
    expect(beziehungFuer(stand, "B", "A")).toBe(-12);
    const vier = buche([rempler(1), rempler(1), rempler(1), { ...rempler(1), art: "sturz" }]).stand; // -4,-4,-4 = -12, der Sturz bleibt draussen
    expect(beziehungFuer(vier, "B", "A")).toBe(-12);
  });

  it("grosse Ereignisse zaehlen voll, aber hoechstens eines je gerichtetem Paar", () => {
    const { stand, bericht } = buche([{ ...rempler(1), art: "verrat" }, { ...rempler(1), art: "verrat" }], "battlefield");
    expect(eintragVon(stand, "B", "A")).toMatchObject({ laufend: -30, narbe: -30 });
    expect(bericht.grossDoppelt).toBe(2); // je Richtung das zweite
  });

  it("ein grosses Ereignis wird vom Tagesdeckel der gewoehnlichen nicht beschnitten", () => {
    const { stand } = buche([rempler(1), rempler(1), rempler(1), { ...rempler(1), art: "foul-verletzung" }]);
    expect(eintragVon(stand, "B", "A")).toMatchObject({ laufend: -32, narbe: -10 }); // -12 gewoehnlich, -20 gross
  });
});

describe("Begegnungen: Narbe bauen grosse Gegenereignisse ab", () => {
  it("Rettung: der Gerettete baut eine alte negative Narbe um 5 ab (Narbe +5), der Retter ebenso", () => {
    let alt = bucheBeziehung(null, "B", "A", { laufend: -30, narbe: -30 });
    alt = bucheBeziehung(alt, "A", "B", { laufend: -10, narbe: -20 });
    const { stand } = buche([{ ...rempler(1), art: "rettung" }], "time-trial", keineMatrix, alt);
    expect(eintragVon(stand, "B", "A")?.narbe).toBe(-25); // -30 + 5
    expect(eintragVon(stand, "A", "B")?.narbe).toBe(-15); // Retter: -20 + 5 Abbau
  });

  it("Zweierakt baut in beiden Richtungen ab, aber nie eine positive Narbe (Geschwister-Bund bleibt)", () => {
    let alt = bucheBeziehung(null, "A", "B", { laufend: 0, narbe: -30 });
    alt = bucheBeziehung(alt, "B", "A", { laufend: BEZIEHUNG_BUND_START.laufend, narbe: BEZIEHUNG_BUND_START.narbe });
    const { stand } = buche([{ ...rempler(1), art: "zweierakt" }], "time-trial", keineMatrix, alt);
    expect(eintragVon(stand, "A", "B")?.narbe).toBe(-25);
    expect(eintragVon(stand, "B", "A")?.narbe).toBe(BEZIEHUNG_BUND_START.narbe);
  });

  it("ohne alte Narbe passiert beim Zweierakt nichts Besonderes", () => {
    const { stand } = buche([{ ...rempler(1), art: "zweierakt" }]);
    expect(eintragVon(stand, "A", "B")).toMatchObject({ laufend: 3, narbe: 0 });
  });
});

describe("Zeitfahren-Protokoll -> Begegnungen", () => {
  const namen = new Map([
    ["Anna", { playerId: "p-anna", teamId: "T1" }],
    ["Bert", { playerId: "p-bert", teamId: "T2" }],
  ]);
  const aufloesen = (n: string) => namen.get(n) ?? null;

  it("raus = Rempler, sturz = Sturz, anschieben/hilfe = Hilfe; Platz, Tuer und Abprall sind keine Ereignisse", () => {
    const roh = [
      { art: "raus", a: "Anna", b: "Bert", abstandM: 1.2 },
      { art: "sturz", a: "Anna", b: "Bert", abstandM: 1.3 },
      { art: "anschieben", a: "Anna", b: "Bert", abstandM: 0.8 },
      { art: "hilfe", a: "Bert", b: "Anna", abstandM: 1.0 },
      { art: "platz", a: "Anna", b: "Bert", abstandM: 1.0 },
      { art: "tuer", a: "Anna", b: "Bert", abstandM: 1.0 },
      { art: "abprall", a: "Anna", b: "Bert", abstandM: 1.0 },
    ];
    const b = begegnungenAusZeitfahrenProtokoll(roh, aufloesen);
    expect(b.map((x) => x.art)).toEqual(["rempler", "sturz", "hilfe", "hilfe"]);
    expect(b[0]).toMatchObject({ akteurId: "p-anna", zielId: "p-bert", akteurTeamId: "T1", zielTeamId: "T2", abstandM: 1.2 });
  });

  it("nicht eindeutige oder unbekannte Namen: die Begegnung faellt weg (nie raten)", () => {
    expect(begegnungenAusZeitfahrenProtokoll([{ art: "raus", a: "Anna", b: "Unbekannt", abstandM: 1 }], aufloesen)).toEqual([]);
    expect(begegnungenAusZeitfahrenProtokoll("kaputt", aufloesen)).toEqual([]);
    expect(begegnungenAusZeitfahrenProtokoll([null, { art: 5 }], aufloesen)).toEqual([]);
  });

  it("leseBegegnungen verwirft Unbrauchbares", () => {
    const gut = rempler(1);
    expect(leseBegegnungen([gut, { art: "gibtsnicht", akteurId: "a", zielId: "b" }, null, { art: "rempler", akteurId: 1 }])).toEqual([
      { ...gut, akteurTeamId: null, zielTeamId: null },
    ]);
  });
});

function spielstand(gewertet: string[] = []) {
  return stempleSpielerBeziehungenRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
    players: [{ id: "A" }, { id: "B" }],
  } as never) as ReturnType<typeof stempleSpielerBeziehungen> & { players: Array<{ id: string }> };
}

const vorschau = (begegnungen: Begegnung[], disciplineSide: "d1" | "d2" = "d1", disciplineId = "time-trial") => ({
  disciplinePreviews: [{ disciplineId, disciplineSide, begegnungen }],
});

describe("Spieltag buchen (Apply-Kette)", () => {
  it("bucht in seasonState.spielerBeziehungen und merkt sich Spieltag und Disziplin", () => {
    const gs = spielstand();
    const neu = bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1)]), "md-1", ["d1"], keineMatrix);
    expect(beziehungFuer(neu.seasonState.spielerBeziehungen as SpielerBeziehungenStand, "B", "A")).toBe(-4);
    expect(neu.seasonState.spielerBeziehungen?.gebucht).toEqual(["md-1:time-trial"]);
  });

  it("idempotent: derselbe Spieltag (Wiederholen, Ersetzen) bucht nichts doppelt", () => {
    const gs = spielstand();
    const einmal = bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1)]), "md-1", ["d1"], keineMatrix);
    const zweimal = bucheBeziehungenNachSpieltag(einmal, vorschau([rempler(1)]), "md-1", ["d1"], keineMatrix);
    expect(zweimal).toBe(einmal);
    // ein anderer Spieltag zaehlt wieder
    const anderer = bucheBeziehungenNachSpieltag(einmal, vorschau([rempler(1)]), "md-2", ["d1"], keineMatrix);
    expect(beziehungFuer(anderer.seasonState.spielerBeziehungen as SpielerBeziehungenStand, "B", "A")).toBe(-8);
  });

  it("nur die neu geschriebenen Seiten zaehlen (gestaffelte Buchung d1, dann d2)", () => {
    const gs = spielstand();
    const nurD2 = bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1)], "d1"), "md-1", ["d2"], keineMatrix);
    expect(nurD2).toBe(gs);
  });

  it("ohne Begegnungen bleibt der Spielstand dieselbe Referenz", () => {
    const gs = spielstand();
    expect(bucheBeziehungenNachSpieltag(gs, vorschau([]), "md-1", ["d1"], keineMatrix)).toBe(gs);
    expect(bucheBeziehungenNachSpieltag(gs, { disciplinePreviews: [{ disciplineId: "time-trial", disciplineSide: "d1" }] }, "md-1", ["d1"], keineMatrix)).toBe(gs);
  });

  it("Regel aus (Schalter alt oder Notbremse): nichts wird gebucht, dieselbe Referenz", () => {
    const gs = spielstand();
    process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
    expect(bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1)]), "md-1", ["d1"], keineMatrix)).toBe(gs);
  });

  it("laufende Saison eines bestehenden Spielstands bleibt aus (Regel gilt erst ab dem Saisonwechsel)", () => {
    const gs = spielstand(["md-1"]);
    expect(bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1)]), "md-3", ["d1"], keineMatrix)).toBe(gs);
  });

  it("zu weite Begegnungen im Spieltag buchen nichts, merken sich den Spieltag aber trotzdem", () => {
    const gs = spielstand();
    const neu = bucheBeziehungenNachSpieltag(gs, vorschau([rempler(1.9)]), "md-1", ["d1"], keineMatrix);
    expect(beziehungFuer(neu.seasonState.spielerBeziehungen as SpielerBeziehungenStand, "B", "A")).toBe(0);
  });
});
