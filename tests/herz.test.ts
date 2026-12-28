import { describe, expect, it, vi } from "vitest";

import { meldeHeimkehrWuensche } from "@/lib/ereignisse/heimkehr-bericht";
import { gehaltsNachlassVon } from "@/lib/contracts/gehalts-nachlass-spielstand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { heimkehrIstNeu } from "@/lib/zeitung/bausteine-ereignisse";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { HERZ, heimkehrFuer, heimkehrMarke, herzVerzicht, herzZiehtZu, herzensklubVon } from "@/lib/wechsel/herz";
import { spielerUrteil, type SpielerFakten } from "@/lib/wechsel/zwei-ja";

// Das Alter kommt aus dem Lebenslauf; hier zählt nur die Zahl am Testspieler.
vi.mock("@/lib/alter/lebenslauf", () => ({
  alterVonSpieler: (gs: GameState, id: string) => (gs.players.find((p) => p.id === id) as { age?: number } | undefined)?.age ?? null,
  lebenslaufFuerSpieler: (gs: GameState, id: string) => (gs.players.find((p) => p.id === id) as { lauf?: unknown } | undefined)?.lauf ?? null,
}));

const paar = (b: number, s: number) => ({ f: b / 2, b: b / 2, s, von: 1, weg: 5, log: [] });

function stand(o: { alter?: number; paare?: Record<string, ReturnType<typeof paar>>; teile?: string[]; history?: unknown[]; rosters?: unknown[] } = {}): GameState {
  return {
    season: { id: "season-7", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-7",
      menschenRegel: { seasonId: "season-7", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: o.teile ?? ["herz"] },
      klubBuch: { version: 1, paare: { p1: o.paare ?? { A: paar(80, 5), B: paar(90, 2) } }, saisons: [], abschiede: [], moral: {} },
    },
    players: [{ id: "p1", name: "Alt Held", age: o.alter ?? 32, traitsPositive: [], traitsNegative: [] }],
    teams: [{ teamId: "A", name: "A", humanControlled: true }],
    rosters: o.rosters ?? [],
    transferHistory: o.history ?? [],
  } as unknown as GameState;
}
const spieler = (gs: GameState) => gs.players[0] as Player;

// Der Vertrags-Charakter wird aus vielen Werten gerechnet; hier setzt ihn der Testspieler direkt.
vi.mock("@/lib/persoenlichkeit/vertrags-charakter", () => ({ vertragsCharakterVon: (p: { typ?: string }) => p.typ ?? "profi" }));

describe("Herz: Teil und Heimkehr", () => {
  it("der Teilname steht bei den gebauten und in der Nachrüst-Liste", () => {
    expect(MENSCHEN_TEILE).toContain("herz");
    expect(MENSCHEN_NACHRUESTBAR).toContain("herz");
  });

  it("Herzensklub braucht genug Saisons, auch wenn anderswo die Bindung höher ist", () => {
    expect(herzensklubVon(stand(), "p1")?.teamId).toBe("A");
    expect(herzensklubVon(stand({ paare: { A: paar(HERZ.bindungAb - 1, 6) } }), "p1")).toBeNull();
    expect(herzensklubVon(stand({ paare: { A: paar(90, HERZ.saisonsAb - 1) } }), "p1")).toBeNull();
  });

  it("Heimkehr erst ab 31, nur zum Herzensklub, nur von außen und nur einmal", () => {
    expect(heimkehrFuer(stand(), "p1", "A")).toBeTruthy();
    expect(heimkehrFuer(stand(), "p1", "B")).toBeNull();
    expect(heimkehrFuer(stand({ alter: 30 }), "p1", "A")).toBeNull();
    expect(heimkehrFuer(stand({ rosters: [{ playerId: "p1", teamId: "A" }] }), "p1", "A")).toBeNull();
    expect(heimkehrFuer(stand({ history: [{ playerId: "p1", heimkehr: true }] }), "p1", "A")).toBeNull();
    expect(heimkehrFuer(stand({ teile: [] }), "p1", "A")).toBeNull();
    expect(heimkehrMarke(stand(), "p1", "A")).toEqual({ heimkehr: true });
    expect(heimkehrMarke(stand(), "p1", "B")).toEqual({});
  });

  it("der Verzicht liegt zwischen 15 und 25 %", () => {
    const gs = stand({ paare: { A: paar(100, 5) } });
    expect(herzVerzicht(gs, spieler(gs), "A", false)?.anteil).toBeLessThanOrEqual(0.25);
    const knapp = stand({ paare: { A: paar(HERZ.bindungAb, 5) } });
    expect(herzVerzicht(knapp, spieler(knapp), "A", false)!.anteil).toBeLessThan(herzVerzicht(gs, spieler(gs), "A", false)!.anteil);
    expect(herzVerzicht(gs, spieler(gs), "B", false)).toBeNull();
  });

  it("Passung und Herz doppeln sich nicht: es zählt der größere Nachlass", () => {
    const gs = stand();
    const herz = { anteil: 0.2, grund: "Herz" };
    const kontext = { ruf: null, alsForderung: false, verlaengerung: false, herz: () => herz };
    const n = gehaltsNachlassVon(kontext, spieler(gs), { teamFit: 0, rosterPlayers: [] });
    expect(n.anteil).toBe(0.2);
    const stark = gehaltsNachlassVon({ ...kontext, ruf: 100, erwarteterKader: Array(10).fill(1) }, { ...spieler(gs), ovr: 90 }, { teamFit: 30, rosterPlayers: [] });
    expect(stark.anteil).toBe(0.25);
    expect(gehaltsNachlassVon(kontext, spieler(gs), { teamFit: 0, rosterPlayers: [], angefressen: true }).anteil).toBe(0);
  });

  it("Bleiben beim Herzensklub zieht, wegziehen ohne Regel gibt null", () => {
    const gs = stand({ rosters: [{ playerId: "p1", teamId: "A" }] });
    expect(herzZiehtZu(gs, "p1", "A", true)).toBe(true);
    expect(herzZiehtZu(stand({ teile: [] }), "p1", "A", true)).toBeNull();
  });
});

describe("Herz in Zwei Ja", () => {
  const wesen = { AGG: 50, PRO: 50, EHR: 50, NER: 50, FAI: 50, LOY: 50, TEA: 50, RAM: 50, FUE: 50 };
  const f = (o: Partial<SpielerFakten>): SpielerFakten => ({ modus: "wechsel", wesen, alter: 33, gehaltNeu: 7.5, gehaltMarkt: 10, gehaltJetzt: 10, ...o });

  it("Heimkehr: Heimat ist Grund, der Verzicht kein Gegengrund, kein Wort zu Karrierejahren", () => {
    const u = spielerUrteil(f({ herz: true, niveau: 0.95, ansehenNeu: 0.1 }));
    expect(u.gruende.find((g) => g.id === "heimat")?.satz).not.toMatch(/Karriere|Jahr|Ende/);
    expect(u.gruende.some((g) => g.id === "geld" && g.balken < 0)).toBe(false);
    expect(u.antwort).not.toBe("nein");
  });

  it("mit Regel zählt Heimatklub plus Alter allein nicht mehr als Heimkehr", () => {
    const u = spielerUrteil(f({ herz: false, heimatklub: true, karriereende: true }));
    expect(u.gruende.some((g) => g.id === "heimat")).toBe(false);
  });

  it("ein Weltenbummler will nach mehreren Saisons weiter", () => {
    const u = spielerUrteil(f({ modus: "bleiben", gehaltNeu: 10, weltenbummler: true, saisonsAmOrt: 3 }));
    expect(u.gruende.find((g) => g.id === "neues")?.balken).toBeLessThanOrEqual(-2);
  });
});

describe("Heimkehr im Postfach", () => {
  it("meldet dem Menschen-Klub den freien Heimkehrer einmal je Saison", () => {
    const erst = meldeHeimkehrWuensche(stand(), 2, () => true);
    const eintraege = erst.seasonState.ereignisBuch!.eintraege;
    expect(eintraege).toHaveLength(1);
    expect(eintraege[0]!.teamId).toBe("A");
    expect(eintraege[0]!.text!.join(" ")).not.toMatch(/Karriere|letzte/);
    expect(meldeHeimkehrWuensche(erst, 2, () => true)).toBe(erst);
  });

  it("KI-Klubs bekommen nichts", () => {
    const gs = stand();
    expect(meldeHeimkehrWuensche(gs, 2, () => false)).toBe(gs);
  });
});

describe("Nachbesserungen aus der Prüfung", () => {
  const imAusland = (bisSaison: number) => ({ ...stand(), schattenWelt: { teams: [{ id: "FC Fern", spieler: [{ p: "p1", g: 1, e: bisSaison }] }] } }) as unknown as GameState;

  it("wer im Ausland unter Vertrag steht, ist nicht ohne Klub", () => {
    const lang = imAusland(9);
    expect(meldeHeimkehrWuensche(lang, 2, () => true)).toBe(lang);
    const text = meldeHeimkehrWuensche(imAusland(7), 2, () => true).seasonState.ereignisBuch!.eintraege[0]!.text!.join(" ");
    expect(text).toContain("Vertrag bei FC Fern läuft aus");
    expect(text).not.toContain("ohne Klub");
  });

  it("die Treue Seele gibt nur mit Bindung und ohne Wechselwunsch nach, Loyal und Harmonie zählen mit", () => {
    const treu = (extra: Record<string, unknown> = {}, traits: string[] = []) => {
      const gs = { ...stand({ rosters: [{ playerId: "p1", teamId: "A" }] }), ...extra } as unknown as GameState;
      const p = { ...spieler(gs), traitsPositive: traits, typ: "treu" } as unknown as Player;
      return herzVerzicht(gs, p, "A", true)?.anteil ?? null;
    };
    expect(treu()).toBe(HERZ.treueBleiben);
    expect(treu({ playerMoraleState: [{ playerId: "p1", teamId: "A", contractIntent: "considering_exit" }] })).toBeNull();
    const kalt = stand({ paare: { A: { ...paar(0, 5), b: -60 } } });
    expect(herzVerzicht(kalt, { ...spieler(kalt), typ: "treu" } as unknown as Player, "A", true)).toBeNull();
    expect(treu({ teamIdentities: [{ teamId: "A", harmony: 7, cooperation: 5 }] }, ["loyal"])).toBe(0.03);
    expect(treu({ teamIdentities: [{ teamId: "A", harmony: 9, cooperation: 9 }] }, ["loyal"])).toBeNull();
  });

  it("nach der Wiedergeburt zählen weder alte Bindung noch alte Heimkehr", () => {
    const leben2 = (gs: GameState) => ({ ...gs, players: [{ ...gs.players[0], lauf: { leben: 2, basisSaison: 3 } }] }) as unknown as GameState;
    expect(herzensklubVon(leben2(stand()), "p1")).toBeNull();
    const neu = leben2(stand({ paare: { A: { ...paar(80, 5), von: 3 } }, history: [{ playerId: "p1", heimkehr: true, seasonId: "season-2" }] }));
    expect(heimkehrFuer(neu, "p1", "A")).toBeTruthy();
  });

  it("Heimkehr am Saisonende steht in der ersten Ausgabe der neuen Saison", () => {
    const gs = stand();
    const ende = { seasonId: "season-6", matchdayId: "md-2" } as never;
    expect(heimkehrIstNeu(gs, ende, 1)).toBe(true);
    expect(heimkehrIstNeu(gs, ende, 2)).toBe(false);
    expect(heimkehrIstNeu(gs, { seasonId: "season-5", matchdayId: "md-2" } as never, 1)).toBe(false);
    expect(heimkehrIstNeu(gs, { seasonId: "season-7", matchdayId: "md-2" } as never, 2)).toBe(true);
  });
});
