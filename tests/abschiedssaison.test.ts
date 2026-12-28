import { describe, expect, it } from "vitest";

import { ABSCHIED_TEIL, KARRIERE_ALTER_VERDECKT, ansageBekannt, ansageChancen, zieheAnsage } from "@/lib/alter/abschiedssaison-kern";
import { entscheideKarriereEnden, istLetzteSaison } from "@/lib/alter/karriere-ende";
import { meldeAbschiedNachWechsel, meldeKarriereEntscheidungen } from "@/lib/alter/karriere-vorzeichen";
import { nachfolgerGesuchtFuer } from "@/lib/alter/karriere-vorzeichen-lesen";
import type { GameState, KarriereAnsage, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { nebelKasseFuerBrowser } from "@/lib/finance/nebel-kasse-filter";
import { rehydrateGameStateAfterCompactPut } from "@/lib/persistence/foundation-initial-compact-state";
import { abbauBremseFuer } from "@/lib/resolve/abbau-bremse";
import { gebremstesSaisonMinusWelt } from "@/lib/training/saison-zuwachs-deckel";
import { baueAusgabe } from "@/lib/zeitung/ausgabe";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, ruesteMenschenTeileNach } from "@/lib/resolve/menschen-regel";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const TEAMS = ["mensch", "delegiert", "ki"];
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

/** Je Team: "alt" (35, macht noch lange weiter), "faellig" (36, Karriereende-Alter erreicht), "jung" (25). */
const ALTER = { alt: 35, faellig: 36, jung: 25 } as const;
const ENDE = { alt: 40, faellig: 36, jung: 34 } as const;
type Art = keyof typeof ALTER;
const ARTEN = Object.keys(ALTER) as Art[];

function spielstand(teile: string[] = ["karriere", "abschiedssaison"], ende: Record<Art, number> = ENDE): GameState {
  const spieler = TEAMS.flatMap((t) =>
    ARTEN.map((art) => ({
      id: `${t}-${art}`,
      name: `${t} ${art}`,
      rating: art === "jung" ? 70 : 60,
      className: "Krieger",
      traitsPositive: [],
      traitsNegative: [],
      coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
      attributeSheetStats: {},
    })),
  );
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[1] },
    gamePhase: "season_active",
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId !== "ki" })),
    players: spieler,
    rosters: spieler.map((p) => ({ id: `r-${p.id}`, teamId: p.id.split("-")[0], playerId: p.id, contractLength: 2, salary: 1 })),
    playerLifecycle: spieler.map((p) => {
      const art = p.id.split("-")[1] as Art;
      return { playerId: p.id, alterBasis: ALTER[art], basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 30, abbauTempo: 0.04, karriereEnde: ende[art], leben: 1 } as PlayerLifecycleRecord;
    }),
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.split("-")[0], morale: 60 })),
    disciplines: [],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { ...stempel, teile },
      ereignisse: stempel,
      karriereEnde: stempel,
      alterRegel: stempel,
      scoutAuftragRegel: stempel,
      teamControlSettings: {
        mensch: { controlMode: "manual", ownerId: "user_local" },
        delegiert: { controlMode: "manual", ownerId: "ramona_local", delegation: { stufe: "halbautomatik" } },
        ki: { controlMode: "ai" },
      },
      matchdayResults: TAGE.slice(0, 1).map((matchdayId) => ({ id: matchdayId, seasonId: "season-1", matchdayId })),
      disciplineResults: [],
      lineupDrafts: [],
    },
  } as unknown as GameState;
}


const bisSpieltag = (gs: GameState, n: number): GameState => ({
  ...gs,
  seasonState: { ...gs.seasonState, matchdayResults: TAGE.slice(0, n).map((matchdayId) => ({ id: matchdayId, seasonId: "season-1", matchdayId })) as never },
});

/** Zur Saisonmitte, mit festen Ansagen je Spieler (sonst alle mit Karriereende). */
function entschieden(ansagen: Record<string, KarriereAnsage | "weiter">, teile?: string[]): GameState {
  const gs = entscheideKarriereEnden("s", bisSpieltag(spielstand(teile), 10));
  const buch = gs.seasonState.karriereBuch!;
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      karriereBuch: {
        ...buch,
        entscheidungen: buch.entscheidungen.map((e) => {
          const a = ansagen[e.playerId] ?? "weiter";
          return a === "weiter"
            ? { ...e, ende: false, ansage: undefined, ansageAb: undefined }
            : { ...e, ende: true, ansage: a, ansageAb: a === "oeffentlich" ? 12 : undefined };
        }),
      },
    },
  };
}

const ALLE = { "mensch-faellig": "still", "delegiert-faellig": "klub", "ki-faellig": "oeffentlich" } as const;
const imBrowser = (gs: GameState) => nebelKasseFuerBrowser(gs, "user_local", "user_local");
const bekannteImBrowser = (gs: GameState) => imBrowser(gs).seasonState.karriereBuch!.entscheidungen.map((e) => e.playerId).sort();

describe("Abschiedssaison: wer es sagt", () => {
  it("steht in den Teilen und in der Nachruest-Liste", () => {
    expect(MENSCHEN_TEILE).toContain(ABSCHIED_TEIL);
    expect(MENSCHEN_NACHRUESTBAR).toContain(ABSCHIED_TEIL);
    const alt = spielstand(["karriere"]);
    const naechste = {
      ...alt,
      season: { ...alt.season, id: "season-2" },
      seasonState: { ...alt.seasonState, seasonId: "season-2", menschenRegel: { ...alt.seasonState.menschenRegel!, nachruesten: true } },
    } as GameState;
    expect(ruesteMenschenTeileNach(naechste).neu).toContain(ABSCHIED_TEIL);
  });

  it("Rampensau und Treue Seele kuendigen eher an, Stille sagen es eher nur dem Klub, niemand ist sicher", () => {
    expect(ansageChancen(90, 90).oeffentlich).toBeGreaterThan(ansageChancen(20, 50).oeffentlich);
    expect(ansageChancen(20, 20).still).toBeGreaterThan(ansageChancen(80, 80).still);
    for (const [ram, loy] of [[0, 0], [100, 100]] as const) {
      const c = ansageChancen(ram, loy);
      expect(c.oeffentlich + c.still).toBeLessThan(1);
    }
    const basis = { ram: 50, loy: 50, zugTag: 0.99, spieltag: 10, spieltage: 20 };
    expect(zieheAnsage({ ...basis, hatKlub: true, zug: 0 })).toEqual({ ansage: "oeffentlich", ansageAb: 14 });
    expect(zieheAnsage({ ...basis, hatKlub: true, zug: 0.5 })).toEqual({ ansage: "klub" });
    expect(zieheAnsage({ ...basis, hatKlub: false, zug: 0.5 })).toEqual({ ansage: "still" });
    expect(zieheAnsage({ ...basis, hatKlub: true, zug: 0.99 })).toEqual({ ansage: "still" });
  });

  it("aendert an der Entscheidung selbst nichts und setzt ohne den Teil keine Ansage", () => {
    const mit = entscheideKarriereEnden("s", bisSpieltag(spielstand(), 10)).seasonState.karriereBuch!.entscheidungen;
    const ohne = entscheideKarriereEnden("s", bisSpieltag(spielstand(["karriere"]), 10)).seasonState.karriereBuch!.entscheidungen;
    expect(mit.map((e) => [e.playerId, e.ende])).toEqual(ohne.map((e) => [e.playerId, e.ende]));
    expect(ohne.some((e) => e.ansage)).toBe(false);
    expect(mit.filter((e) => e.ende).every((e) => e.ansage)).toBe(true);
  });
});

describe("Abschiedssaison: vor der Ansage verraet nichts das Karriereende", () => {
  it("Regeln: still bleibt unbekannt, klub weiss nur der eigene Klub, oeffentlich erst ab der Ansage", () => {
    const gs = entschieden(ALLE);
    expect(istLetzteSaison(gs, "mensch-faellig", "mensch")).toBe(false);
    expect(istLetzteSaison(gs, "delegiert-faellig")).toBe(false);
    expect(istLetzteSaison(gs, "delegiert-faellig", "delegiert")).toBe(true);
    expect(istLetzteSaison(gs, "ki-faellig")).toBe(false);
    expect(istLetzteSaison(bisSpieltag(gs, 12), "ki-faellig")).toBe(true);
    expect([...nachfolgerGesuchtFuer(gs, "mensch")]).toEqual([]);
  });

  it("Browser: kein Karriereende-Alter, keine unbekannten Entscheidungen, keine Meldung fremder Klubs", () => {
    const gs = meldeKarriereEntscheidungen(entschieden(ALLE));
    const browser = imBrowser(gs);
    expect(browser.playerLifecycle!.every((l) => l.karriereEnde === KARRIERE_ALTER_VERDECKT)).toBe(true);
    expect(bekannteImBrowser(gs)).toEqual([]);
    expect(bekannteImBrowser(bisSpieltag(gs, 12))).toEqual(["ki-faellig"]);
    const roh = JSON.stringify(browser);
    expect(roh).not.toMatch(/"karriereEnde":(36|40|34)\b/);
    expect(roh).not.toContain('"ansage":"still"');
    expect(roh).not.toContain("delegiert faellig vor dem Karriereende");
    expect(ereignisEintraege(browser).some((e) => e.id.endsWith(":mitte") && e.teamId === "delegiert")).toBe(false);
    // Der eigene Klub liest nur "will dazu nichts sagen", nie das Karriereende des Stillen.
    const eigene = ereignisEintraege(browser).find((e) => e.id.endsWith(":mitte") && e.teamId === "mensch");
    expect(JSON.stringify(eigene ?? {})).not.toContain("vor dem Karriereende");
  });

  it("Browser: nach dem Saisonende ist alles bekannt", () => {
    const gs = entschieden(ALLE);
    const fertig = { ...gs, seasonState: { ...gs.seasonState, karriereBuch: { ...gs.seasonState.karriereBuch!, ausgefuehrt: true } } };
    expect(bekannteImBrowser(fertig)).toContain("mensch-faellig");
    expect(ansageBekannt(fertig, fertig.seasonState.karriereBuch!.entscheidungen.find((e) => e.playerId === "mensch-faellig")!)).toBe(true);
  });

  it("Speichern aus dem Browser ueberschreibt Buch, Lebenslauf und Meldungen nicht", () => {
    const gs = meldeKarriereEntscheidungen(entschieden(ALLE));
    const zurueck = rehydrateGameStateAfterCompactPut(gs, structuredClone(imBrowser(gs)));
    expect(zurueck.seasonState.karriereBuch).toEqual(gs.seasonState.karriereBuch);
    expect(zurueck.playerLifecycle).toEqual(gs.playerLifecycle);
    expect(ereignisEintraege(zurueck).map((e) => e.id).sort()).toEqual(ereignisEintraege(gs).map((e) => e.id).sort());
  });

  it("ohne den Teil geht alles raus wie bisher", () => {
    const gs = entschieden(ALLE, ["karriere"]);
    expect(imBrowser(gs).playerLifecycle).toEqual(gs.playerLifecycle);
    expect(istLetzteSaison(gs, "mensch-faellig")).toBe(true);
  });
});

/** Der Spieler wechselt nach der Ansage den Klub. */
const wechselt = (gs: GameState, playerId: string, teamId: string): GameState => ({
  ...gs,
  rosters: gs.rosters.map((r) => (r.playerId === playerId ? { ...r, teamId } : r)),
});

describe("Abschiedssaison: nach einem Wechsel zaehlt der Klub von heute", () => {
  it("nur dem Klub gesagt: der neue weiss es, der alte nicht mehr", () => {
    const gs = wechselt(entschieden({ "ki-faellig": "klub" }), "ki-faellig", "mensch");
    expect(istLetzteSaison(gs, "ki-faellig", "mensch")).toBe(true);
    expect(istLetzteSaison(gs, "ki-faellig", "ki")).toBe(false);
    expect([...nachfolgerGesuchtFuer(gs, "mensch")]).toEqual(["ki-faellig"]);
    expect(bekannteImBrowser(gs)).toEqual(["ki-faellig"]);
  });

  it("der neue Klub bekommt genau eine Nachricht, wer wortlos geht keine", () => {
    const gs = wechselt(entschieden({ "ki-faellig": "klub", "delegiert-faellig": "still" }), "ki-faellig", "mensch");
    const nachher = meldeAbschiedNachWechsel(wechselt(gs, "delegiert-faellig", "mensch"));
    const meldungen = ereignisEintraege(nachher).filter((e) => e.teamId === "mensch" && e.titel.startsWith("Karriereende:"));
    expect(meldungen.map((e) => e.spielerId)).toEqual(["ki-faellig"]);
    expect(meldeAbschiedNachWechsel(nachher)).toBe(nachher);
    // Fremden Klubs zeigt der Browser die Nachricht nicht.
    expect(ereignisEintraege(nebelKasseFuerBrowser(nachher, "ramona_local", "user_local")).some((e) => e.id === meldungen[0]!.id)).toBe(false);
  });

  it("Zeitung: die Ansage nennt den neuen Klub und verspricht bei Verletzten keine grossen Auftritte", () => {
    for (let i = 0; i < 12; i += 1) {
      const gs = wechselt(bisSpieltag(entschieden({ "ki-faellig": "oeffentlich" }), 12), "ki-faellig", "mensch");
      const verletzt = {
        ...gs,
        seasonState: { ...gs.seasonState, playerAvailabilityState: [{ teamId: "mensch", playerId: "ki-faellig", injuryStatus: "injured" }] as never },
      };
      const mitPlan = { ...verletzt, seasonState: { ...verletzt.seasonState, schedule: [] } };
      const meldung = baueAusgabe(mitPlan, { saveId: `z-${i}`, nr: 12 }).meldungen.find((m) => m.z === "Z25");
      expect(meldung?.klubs).toEqual(["mensch"]);
      expect(JSON.stringify(meldung)).not.toMatch(/noch alles geben|starken Auftritten/);
    }
  });
});

describe("Abschiedssaison: Abbau in Spielen mit der alten Bremse", () => {
  const mitAlterBremse = (teile?: string[]) => {
    const gs = spielstand(teile);
    return { ...gs, seasonState: { ...gs.seasonState, abbauBremse: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } } } as GameState;
  };

  it("mit dem Teil gilt fuer alle die Bremse neuer Spiele, ohne ihn bleibt die alte", () => {
    expect(abbauBremseFuer(mitAlterBremse(["karriere"]))).toBe("alt");
    expect(abbauBremseFuer(mitAlterBremse())).toBe("neu");
    expect(gebremstesSaisonMinusWelt(mitAlterBremse(["karriere"]), 110)).toBe(110);
    expect(gebremstesSaisonMinusWelt(mitAlterBremse(), 110)).toBeLessThan(61);
  });
});
