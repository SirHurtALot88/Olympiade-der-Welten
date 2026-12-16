import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BEZIEHUNG_MAX_JE_SPIELER,
  BEZIEHUNG_STUFE_FARBE,
  beziehungFuer,
  beziehungenVon,
  bucheBeziehung,
  bucheBeziehungPaar,
  eintragVon,
  leereSpielerBeziehungen,
  narbeAbbauen,
  startSpielerBeziehungen,
  stempleSpielerBeziehungen,
  stufeFuerWert,
  stufeVon,
  verblasseSpielerBeziehungen,
} from "@/lib/beziehungen/spieler-beziehungen";

const KITI = "player-1537-kiti";
const KATI = "player-1544-kati";
const ENV = ["OLY_SPIELER_BEZIEHUNGEN", "NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("spieler-beziehungen: Datenkern", () => {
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

  it("Stufen und Farben: Bund ist unser helles Blau, nicht gelb", () => {
    expect(stufeFuerWert(-61)).toBe("erzfeind");
    expect(stufeFuerWert(-60)).toBe("erzfeind");
    expect(stufeFuerWert(-59)).toBe("rivale");
    expect(stufeFuerWert(-30)).toBe("rivale");
    expect(stufeFuerWert(-29)).toBe("reibung");
    expect(stufeFuerWert(-10)).toBe("reibung");
    expect(stufeFuerWert(-9)).toBe("fremd");
    expect(stufeFuerWert(9)).toBe("fremd");
    expect(stufeFuerWert(10)).toBe("bekannter");
    expect(stufeFuerWert(30)).toBe("freund");
    expect(stufeFuerWert(59)).toBe("freund");
    expect(stufeFuerWert(60)).toBe("bund");
    expect(BEZIEHUNG_STUFE_FARBE.bund).toBe("#4da3ff");
  });

  it("ohne Eintrag: Wert 0, Stufe fremd; Lesen ohne Stand wirft nicht", () => {
    expect(beziehungFuer(null, "a", "b")).toBe(0);
    expect(stufeVon(undefined, "a", "b")).toBe("fremd");
    expect(beziehungFuer(leereSpielerBeziehungen(), "a", "b")).toBe(0);
  });

  it("gerichtet: A sieht B anders als B den A; nie eine Beziehung zu sich selbst", () => {
    const s = bucheBeziehungPaar(null, "opfer", "taeter", { laufend: -20 }, { laufend: -5 });
    expect(beziehungFuer(s, "opfer", "taeter")).toBe(-20);
    expect(beziehungFuer(s, "taeter", "opfer")).toBe(-5);
    expect(bucheBeziehung(s, "opfer", "opfer", { laufend: 50 })).toBe(s);
  });

  it("Wert bleibt in -100..+100, Narbe in -40..+40", () => {
    let s = bucheBeziehung(null, "a", "b", { laufend: 300, narbe: 90 });
    expect(eintragVon(s, "a", "b")?.narbe).toBe(40);
    expect(beziehungFuer(s, "a", "b")).toBe(100);
    s = bucheBeziehung(null, "a", "b", { laufend: -300, narbe: -90 });
    expect(beziehungFuer(s, "a", "b")).toBe(-100);
    expect(eintragVon(s, "a", "b")?.narbe).toBe(-40);
  });

  it("Max 8 je Spieler: die schwaechste Beziehung ohne Narbe fliegt raus, Narben bleiben", () => {
    let s = bucheBeziehung(null, "a", "narbe", { laufend: 0, narbe: -5 });
    for (let i = 1; i <= 8; i += 1) s = bucheBeziehung(s, "a", `s${i}`, { laufend: i * 10 });
    expect(Object.keys(s.von.a)).toHaveLength(BEZIEHUNG_MAX_JE_SPIELER);
    // schwaechste ohne Narbe war s1 (10), die Narbe-Beziehung (Wert -5) bleibt trotz kleinem Betrag
    expect(eintragVon(s, "a", "s1")).toBeNull();
    expect(eintragVon(s, "a", "narbe")).not.toBeNull();
    expect(beziehungenVon(s, "a")[0].zu).toBe("s8");
  });

  it("Narbe: Verblassen laesst sie stehen, nur grosse Gegenereignisse bauen je 5 ab, nie ueber 0", () => {
    let s = bucheBeziehung(null, "verratener", "verraeter", { laufend: -30, narbe: -30 });
    expect(stufeVon(s, "verratener", "verraeter")).toBe("erzfeind");
    for (let saison = 0; saison < 6; saison += 1) s = verblasseSpielerBeziehungen(s)!;
    // laufender Anteil ist fast weg, die Narbe -30 bleibt: wird nie wieder ein Fremder
    expect(eintragVon(s, "verratener", "verraeter")?.narbe).toBe(-30);
    expect(stufeVon(s, "verratener", "verraeter")).toBe("rivale");
    for (let i = 0; i < 5; i += 1) s = narbeAbbauen(s, "verratener", "verraeter");
    expect(eintragVon(s, "verratener", "verraeter")?.narbe).toBe(-5);
    s = narbeAbbauen(s, "verratener", "verraeter");
    expect(eintragVon(s, "verratener", "verraeter")?.narbe).toBe(0);
    s = narbeAbbauen(s, "verratener", "verraeter");
    expect(eintragVon(s, "verratener", "verraeter")?.narbe).toBe(0);
  });

  it("Verblassen: x0,85 mit Begegnung, x0,7 ohne; kleine Reste ohne Narbe fallen weg; begegnet startet neu", () => {
    let s = bucheBeziehung(null, "a", "b", { laufend: 40 });
    s = bucheBeziehung(s, "a", "c", { laufend: 40, begegnet: false });
    const v = verblasseSpielerBeziehungen(s)!;
    expect(eintragVon(v, "a", "b")?.laufend).toBe(34);
    expect(eintragVon(v, "a", "c")?.laufend).toBe(28);
    expect(eintragVon(v, "a", "b")?.begegnet).toBeUndefined();
    const klein = verblasseSpielerBeziehungen(bucheBeziehung(null, "a", "b", { laufend: 11 }))!;
    expect(eintragVon(klein, "a", "b")).toBeNull();
    expect(klein.von).toEqual({});
    expect(verblasseSpielerBeziehungen(null)).toBeNull();
  });

  it("Verblassen ist rein: der alte Stand bleibt unveraendert", () => {
    const s = bucheBeziehung(null, "a", "b", { laufend: 40 });
    const kopie = JSON.stringify(s);
    verblasseSpielerBeziehungen(s);
    narbeAbbauen(s, "a", "b");
    expect(JSON.stringify(s)).toBe(kopie);
  });

  it("Start: alles null ausser Kiti und Kati, die starten als Bund (beide Richtungen)", () => {
    const s = startSpielerBeziehungen();
    expect(Object.keys(s.von).sort()).toEqual([KATI, KITI].sort());
    expect(stufeVon(s, KITI, KATI)).toBe("bund");
    expect(stufeVon(s, KATI, KITI)).toBe("bund");
    expect(beziehungFuer(s, KITI, KATI)).toBe(65);
    expect(beziehungFuer(s, KITI, "irgendwer")).toBe(0);
    // Narbe 40: die Geschwister-Bindung bleibt nach vielen Saisonwechseln ein Bund
    let spaeter = s;
    for (let i = 0; i < 10; i += 1) spaeter = verblasseSpielerBeziehungen(spaeter)!;
    expect(stufeVon(spaeter, KITI, KATI)).toBe("freund");
    expect(beziehungFuer(spaeter, KITI, KATI)).toBeGreaterThanOrEqual(40);
  });

  it("Start: ein Paar nur, wenn beide Spieler im Spiel sind", () => {
    expect(startSpielerBeziehungen(new Set([KITI])).von).toEqual({});
    expect(Object.keys(startSpielerBeziehungen(new Set([KITI, KATI])).von)).toHaveLength(2);
  });

  it("Speichern/Laden: der Stand geht unveraendert durch JSON", () => {
    let s = startSpielerBeziehungen();
    s = bucheBeziehungPaar(s, "x", "y", { laufend: -12.5, narbe: -10 }, { laufend: -3 });
    const geladen = JSON.parse(JSON.stringify(s));
    expect(geladen).toEqual(s);
    expect(beziehungFuer(geladen, "x", "y")).toBe(-22.5);
    expect(verblasseSpielerBeziehungen(geladen)).toEqual(verblasseSpielerBeziehungen(s));
  });

  describe("Stempel und Startstand im Spielstand", () => {
    const spiel = () =>
      ({
        scenarioMeta: { gameMode: "battle" },
        season: { id: "season-1", matchdayIds: ["md-1"] },
        players: [{ id: KITI }, { id: KATI }, { id: "p-3" }],
        seasonState: { seasonId: "season-1", matchdayResults: [] },
      }) as never;

    it("Regel an: Startstand wird einmal angelegt, danach idempotent und nie ueberschrieben", () => {
      const gs = stempleSpielerBeziehungen(spiel()) as ReturnType<typeof spiel> & { seasonState: { spielerBeziehungen?: unknown } };
      expect(stufeVon(gs.seasonState.spielerBeziehungen as never, KITI, KATI)).toBe("bund");
      expect(stempleSpielerBeziehungen(gs)).toBe(gs);
      const mitEigenem = { ...gs, seasonState: { ...gs.seasonState, spielerBeziehungen: bucheBeziehung(null, "p-3", KITI, { laufend: 20 }) } } as never;
      expect(stempleSpielerBeziehungen(mitEigenem)).toBe(mitEigenem);
    });

    it("Regel aus (Server-Standard): kein Stand im Spielstand, Rueckweg und Notbremse", () => {
      process.env.OLY_SPIELER_BEZIEHUNGEN = "alt";
      const gs = stempleSpielerBeziehungen(spiel()) as { seasonState: { spielerBeziehungen?: unknown } };
      expect(gs.seasonState.spielerBeziehungen).toBeUndefined();
      process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
      expect((stempleSpielerBeziehungen(spiel()) as { seasonState: { spielerBeziehungen?: unknown } }).seasonState.spielerBeziehungen).toBeUndefined();
    });

    it("Spieler, die nicht im Spiel sind, bekommen keine Startbeziehung", () => {
      const ohne = { ...(spiel() as object), players: [{ id: "p-3" }] } as never;
      const gs = stempleSpielerBeziehungen(ohne) as { seasonState: { spielerBeziehungen?: { von: object } } };
      expect(gs.seasonState.spielerBeziehungen?.von).toEqual({});
    });
  });
});
