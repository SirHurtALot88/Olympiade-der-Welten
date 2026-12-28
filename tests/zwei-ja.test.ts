import { leereSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { verbucheNoGo, wortDesKlubs, ZWEI_JA_NOGO_REIBUNG } from "@/lib/wechsel/zwei-ja-spielstand";
import { describe, expect, it } from "vitest";
import {
  entscheideKnapp,
  kartenScore,
  klubUrteil,
  spielerUrteil,
  type KlubFakten,
  type SpielerFakten,
} from "@/lib/wechsel/zwei-ja";

const wesen = { AGG: 50, PRO: 50, EHR: 50, NER: 50, FAI: 50, LOY: 50, TEA: 50, RAM: 50, FUE: 50 };

const spieler = (teil: Partial<SpielerFakten> = {}): SpielerFakten => ({
  modus: "wechsel",
  wesen,
  alter: 27,
  gehaltNeu: 10,
  gehaltMarkt: 10,
  gehaltJetzt: 8,
  rangNeu: 3,
  rangJetzt: 5,
  ansehenNeu: 0.6,
  ansehenJetzt: 0.55,
  niveau: 0.6,
  ...teil,
});

const klub = (teil: Partial<KlubFakten> = {}): KlubFakten => ({
  bedarf: 2,
  preisAnteil: 0.25,
  alter: 24,
  laufzeit: 3,
  harmonie: 5,
  manieren: 5,
  wesen,
  freunde: 0,
  rivalen: 0,
  frueher: null,
  karten: null,
  luecke: false,
  ...teil,
});

describe("Zwei Ja: Spieler", () => {
  it("sagt zu einem fairen Angebot mit Einsätzen ja und nennt Gründe", () => {
    const u = spielerUrteil(spieler());
    expect(u.antwort).toBe("ja");
    expect(u.staerkste.length).toBeGreaterThan(0);
    expect(u.satz.startsWith("Ja.")).toBe(true);
  });

  it("Topstar sagt dem Abstiegsklub der 2. Liga fast immer ab, auch bei gutem Geld", () => {
    const u = spielerUrteil(spieler({ niveau: 0.98, ansehenNeu: 0.05, ansehenJetzt: 0.9, ligaNeu: "liga2", gehaltNeu: 14, rangNeu: 1 }));
    expect(u.antwort).toBe("nein");
    expect(u.staerkste[0]!.id).toBe("ansehen");
    expect(u.satz).toContain("2. Liga");
  });

  it("derselbe Klub stört einen normalen Spieler nicht", () => {
    const u = spielerUrteil(spieler({ niveau: 0.35, ansehenNeu: 0.05, ansehenJetzt: 0.2, ligaNeu: "liga2" }));
    expect(u.antwort).not.toBe("nein");
  });

  it("Heimkehr zum Karriereende kippt das Nein", () => {
    const u = spielerUrteil(spieler({ niveau: 0.95, ansehenNeu: 0.1, ansehenJetzt: 0.7, heimatklub: true, karriereende: true, bindungNeu: 60 }));
    expect(u.antwort).not.toBe("nein");
  });

  it("ein Star darf bei der Verlängerung trotz fairem Geld nein sagen", () => {
    const u = spielerUrteil(
      spieler({ modus: "bleiben", niveau: 0.95, ansehenNeu: 0.15, ligaNeu: "liga2", moral: 30, rangNeu: 1, gehaltNeu: 10.2 }),
    );
    expect(u.antwort).toBe("nein");
  });

  it("wer lange ohne Klub ist, wird nachgiebiger", () => {
    const basis = spieler({ gehaltNeu: 7, gehaltJetzt: null, rangNeu: 9, rangJetzt: null, ansehenNeu: 0.2, niveau: 0.6 });
    const kurz = spielerUrteil({ ...basis, ohneKlubSeit: 0 });
    const lang = spielerUrteil({ ...basis, ohneKlubSeit: 10 });
    expect(lang.waage).toBeGreaterThan(kurz.waage + 2);
    expect(lang.antwort).not.toBe("nein");
  });

  it("Charakter verschiebt die Gewichte", () => {
    const fakten = spieler({ modus: "bleiben", gehaltNeu: 12, gehaltMarkt: 10, bindungNeu: 50, bindungJetzt: null });
    const treu = spielerUrteil({ ...fakten, wesen: { ...wesen, LOY: 90 } });
    const soeldner = spielerUrteil({ ...fakten, wesen: { ...wesen, LOY: 15 } });
    const bindung = (u: ReturnType<typeof spielerUrteil>) => u.gruende.find((g) => g.id === "bindung")!.gewicht;
    expect(bindung(treu)).toBeGreaterThan(bindung(soeldner));
  });

  it("fehlende Daten erzeugen keinen Grund (Ausland)", () => {
    const u = spielerUrteil({ modus: "wechsel", wesen, alter: 25, gehaltNeu: 10, gehaltMarkt: 10 });
    expect(u.gruende.map((g) => g.id)).not.toContain("freunde");
    expect(u.gruende.map((g) => g.id)).not.toContain("ansehen");
  });
});

describe("Zwei Ja: Klub", () => {
  it("nimmt einen passenden, bezahlbaren Spieler", () => {
    expect(klubUrteil(klub()).antwort).toBe("ja");
  });

  it("No-Go: Klub mit Manieren meidet Kartensammler, rauer Klub nicht", () => {
    const karten = kartenScore([{ alterSaisons: 0, gelb: 3, zeit: 2, rot: 2 }]);
    const fein = klubUrteil(klub({ karten, manieren: 9, bedarf: 1, preisAnteil: 0.4 }));
    const rau = klubUrteil(klub({ karten, manieren: 2, bedarf: 1, preisAnteil: 0.4 }));
    expect(fein.noGo).toBe(true);
    expect(fein.antwort).toBe("nein");
    expect(rau.noGo).toBe(false);
    expect(rau.antwort).not.toBe("nein");
  });

  it("alte Karten verblassen", () => {
    const frisch = kartenScore([{ alterSaisons: 0, gelb: 0, zeit: 0, rot: 3 }]);
    const alt = kartenScore([{ alterSaisons: 3, gelb: 0, zeit: 0, rot: 3 }]);
    expect(alt).toBeLessThan(frisch / 3);
  });

  it("mit Kaderlücke sagt der Klub nie nein (Markt friert nicht ein)", () => {
    const u = klubUrteil(klub({ bedarf: -3, preisAnteil: 1, karten: 9, manieren: 10, luecke: true }));
    expect(u.antwort).not.toBe("nein");
  });
});

describe("Zwei Ja: knapp", () => {
  it("ist je Paar und Saison stabil und trifft manchmal Ja, manchmal Nein", () => {
    const u = spielerUrteil(spieler({ gehaltNeu: 9, gehaltJetzt: null, rangNeu: 7, rangJetzt: null, ansehenNeu: 0.5, niveau: 0.55 }));
    expect(u.antwort).toBe("knapp");
    const ergebnisse = Array.from({ length: 200 }, (_, i) => entscheideKnapp(u, `p${i}|k|s1`));
    expect(ergebnisse.filter(Boolean).length).toBeGreaterThan(20);
    expect(ergebnisse.filter((x) => !x).length).toBeGreaterThan(20);
    expect(entscheideKnapp(u, "a|b|s1")).toBe(entscheideKnapp(u, "a|b|s1"));
  });
});

describe("No-Go: Kosten in der Kabine", () => {
  it("bucht Reibung mit jedem Mitspieler des Zielklubs, ohne Stand passiert nichts", () => {
    const rosters = [
      { teamId: "A", playerId: "neu" },
      { teamId: "A", playerId: "alt" },
      { teamId: "B", playerId: "fremd" },
    ];
    const mit = verbucheNoGo({ rosters, seasonState: { spielerBeziehungen: leereSpielerBeziehungen() } } as never, "neu", "A") as never as {
      seasonState: { spielerBeziehungen: { von: Record<string, Record<string, { laufend: number }>> } };
    };
    expect(mit.seasonState.spielerBeziehungen.von.neu?.alt?.laufend).toBe(ZWEI_JA_NOGO_REIBUNG);
    expect(mit.seasonState.spielerBeziehungen.von.alt?.neu?.laufend).toBe(ZWEI_JA_NOGO_REIBUNG);
    expect(mit.seasonState.spielerBeziehungen.von.neu?.fremd).toBeUndefined();
    const ohne = { rosters, seasonState: {} } as never;
    expect(verbucheNoGo(ohne, "neu", "A")).toBe(ohne);
  });
});

describe("Wort des Managers", () => {
  it("gebrochen zählt gegen den Klub, gehalten dafür, nichts bleibt leer", () => {
    const stand = (status: string[], abgang?: string) =>
      ({
        season: { id: "season-3" },
        seasonState: { ereignisBuch: { eintraege: status.map((x, i) => ({ id: `e${i}`, teamId: "A", zusage: { status: x } })) } },
        transferHistory: abgang ? [{ fromTeamId: "A", abgang }] : [],
      }) as never;
    expect(wortDesKlubs(stand([]), "A")).toBeNull();
    expect(wortDesKlubs(stand(["gehalten"]), "A")).toBe(1);
    expect(wortDesKlubs(stand(["gehalten", "gebrochen"]), "A")).toBeNull();
    expect(wortDesKlubs(stand(["gebrochen", "gebrochen", "gebrochen"]), "A")).toBe(-1.5);
    expect(wortDesKlubs(stand([], "wort"), "A")).toBe(-1);
    expect(wortDesKlubs(stand(["gebrochen"]), "B")).toBeNull();
    // Verblasst: voriges Jahr halb, davor gar nicht mehr.
    const alt = (seasonId: string) => ({ season: { id: "season-3" }, seasonState: {}, transferHistory: [{ fromTeamId: "A", abgang: "wort", seasonId }] }) as never;
    expect(wortDesKlubs(alt("season-2"), "A")).toBe(-0.5);
    expect(wortDesKlubs(alt("season-1"), "A")).toBeNull();
  });
});

describe("Neues Spiel", () => {
  it("bekommt den Teil zwei-ja in den Stempel, sonst liefe die Regel nie", () => {
    expect(MENSCHEN_TEILE).toContain("zwei-ja");
  });
});
