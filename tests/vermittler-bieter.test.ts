/**
 * Vermittler mit echten Bietern (Paket KM4, Stempel `vermittlerBieter`): Auktion, Mindestpreis, Anzeige = Angebot, alte Aufträge unberührt.
 */
import { describe, expect, it, vi } from "vitest";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { bucheVermittler } from "@/lib/market/spielervermittler";
import { erneuereVermittlerAngebote, sucheVermittlerAngebote } from "@/lib/market/spielervermittler-markt";
import { antworteAlsVerkaeufer } from "@/lib/market/angebot-vorgang";
import { vermittlerAblehnungSatz } from "@/lib/market/vermittler-ablehnung";
import { legeVermittlerAngebote } from "@/lib/market/vermittler-angebot";
import { vermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { BIETER_SCHRITT, bieterAuktion, vorsichtFaktor, mindestVorschlag } from "@/lib/market/vermittler-bieter";
import { chanceWort } from "@/lib/market/vermittler-chance-wort";
import { keinerSatz } from "@/app/foundation/transfermarkt-modern/VermittlerBieterWege";

/** Wenn an, sagt jeder KI-Klub als Klub nein (wie im Prüflauf vom 30.12.). */
const klub = vi.hoisted(() => ({ sagtNein: false }));
vi.mock("@/lib/wechsel/zwei-ja-spielstand", async (original) => {
  const echt = await original<typeof import("@/lib/wechsel/zwei-ja-spielstand")>();
  return {
    ...echt,
    zweiJaFuerKauf: (...args: Parameters<typeof echt.zweiJaFuerKauf>) =>
      klub.sagtNein ? { sperren: [echt.ZWEI_JA_KLUB_NEIN], hinweise: [], anzeige: null as never } : echt.zweiJaFuerKauf(...args),
  };
});

describe("bieterAuktion", () => {
  const gebote = (...g: number[]) => g.map((grenze, i) => ({ teamId: `t${i}`, grenze }));

  it("einer allein zahlt den Sollpreis, mindestens den Mindestpreis, nie mehr als seine Grenze", () => {
    expect(bieterAuktion(gebote(20), 10, 14)[0]!.preis).toBe(14);
    expect(bieterAuktion(gebote(20), 16, 14)[0]!.preis).toBe(16);
    expect(bieterAuktion(gebote(13), 10, 14)[0]!.preis).toBe(13);
  });

  it("mehrere überbieten sich, bis der Vorletzte aussteigt, auch über den Sollpreis", () => {
    const a = bieterAuktion(gebote(36, 45, 41.5), 33, 31);
    expect(a.map((b) => b.teamId)).toEqual(["t1", "t2", "t0"]);
    expect(a[0]!.preis).toBe(41.5 + BIETER_SCHRITT);
    expect(a[1]!.preis).toBe(41.5);
    expect(a[2]!.preis).toBe(36);
  });

  it("gleiche Grenzen: der Sieger zahlt nie mehr als seine Grenze", () => {
    expect(bieterAuktion(gebote(20, 20), 10, 12)[0]!.preis).toBe(20);
  });

  it("wer den Mindestpreis nicht erreicht, ist nicht dabei", () => {
    expect(bieterAuktion(gebote(20, 30), 25, 24).map((b) => b.teamId)).toEqual(["t1"]);
    expect(bieterAuktion(gebote(20), 25, 24)).toEqual([]);
  });

  it("Vorschlag und Chance in Worten", () => {
    expect(mindestVorschlag(30.74)).toBe(24.5);
    const stand = { basis: 0.6, ernste: 1, verkaufswert: 30 };
    expect(chanceWort({ ...stand, mindestPreis: 30 })).toBe("sehr gut");
    expect(chanceWort({ ...stand, mindestPreis: 45 })).toBe("schwach");
  });
});

/** Ein Mensch, zwei reiche KI-Klubs, Fenster zu (Spieltag 3). */
function spielstand(bieterStempel: boolean, kasseKi: number | null = null) {
  const basis = createFreshSeasonOneGameState();
  const [ich, erster, zweiter] = basis.teams.filter((t) => istKiTeam(basis, t.teamId)).map((t) => t.teamId) as [string, string, string];
  const nachWert = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => a.marketValue - b.marketValue || (a.id < b.id ? -1 : 1));
  const platz = (teamId: string) => (p: (typeof nachWert)[number]) => ({ id: `r-${p.id}`, teamId, playerId: p.id, salary: 1, upkeep: 0, contractLength: 3, purchasePrice: p.marketValue, currentValue: p.marketValue });
  const star = nachWert[60]!;
  const rosters = [...nachWert.slice(0, 7).map(platz(erster)), ...nachWert.slice(11, 18).map(platz(zweiter)), ...nachWert.slice(48, 61).map(platz(ich))] as unknown as GameState["rosters"];
  const neu = { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }] };
  const gs = {
    ...basis,
    gamePhase: "season_active",
    rosters,
    teams: basis.teams.map((t) => ({ ...t, cash: t.teamId === ich ? 20 : (kasseKi ?? star.marketValue * 10), humanControlled: t.teamId === ich })),
    season: { ...basis.season, currentMatchday: 3 },
    matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds[2]!, status: "planning" },
    seasonState: {
      ...basis.seasonState,
      matchdayResults: [0, 1].map((i) => ({ seasonId: basis.season.id, matchdayId: basis.season.matchdayIds[i]! })),
      verhandlungRegel: neu,
      transferMitte: neu,
      transferWechsel: neu,
      transferImmer: neu,
      angebotVorgang: neu,
      spielervermittler: neu,
      vermittlerAngebot: neu,
      ...(bieterStempel ? { interesseStufen: { ...neu, ursprung: "neu" }, vermittlerBieter: { ...neu, ursprung: "neu" } } : {}),
      angebote: [],
      verkaufVormerkungen: [],
    },
  } as unknown as GameState;
  return { gs, ich, star, activePlayerId: `r-${star.id}` };
}

function schicken(s: ReturnType<typeof spielstand>, mindestPreis?: number) {
  const gebucht = bucheVermittler(s.gs, { teamId: s.ich, activePlayerId: s.activePlayerId, quelle: "mensch", mindestPreis });
  if (!gebucht.ok) throw new Error(gebucht.grund);
  return legeVermittlerAngebote(sucheVermittlerAngebote(gebucht.gameState));
}

describe("Vermittler mit Bietern im Spielstand", () => {
  it("Angebot im Postfach und Anzeige nennen denselben Betrag; Kasse und Kader bleiben bis zur Zusage", () => {
    const s = spielstand(true);
    const vorher = vermittlerBieterAnsicht(s.gs, s.ich, s.activePlayerId)!;
    expect(vorher.ergebnis).toBeNull();
    const gs = schicken(s, 1);
    const e = vermittlerBieterAnsicht(gs, s.ich, s.activePlayerId)!.ergebnis!;
    expect(e.art).toBe("bieter");
    if (e.art !== "bieter") return;
    const angebot = gs.seasonState.angebote![0]!;
    expect(e.bieter[0]!.preis).toBe(angebot.betrag);
    expect(e.netto).toBeCloseTo(angebot.betrag - e.gebuehr, 2);
    expect(gs.teams).toBe(s.gs.teams);
    expect(gs.rosters).toBe(s.gs.rosters);
  });

  it("ohne Geld bei den Klubs: Niemand beißt an, mit Zählung, kein Angebot", () => {
    const s = spielstand(true, 0);
    const gs = schicken(s);
    expect(gs.seasonState.angebote ?? []).toHaveLength(0);
    const e = vermittlerBieterAnsicht(gs, s.ich, s.activePlayerId)!.ergebnis!;
    expect(e.art).toBe("keiner");
    if (e.art === "keiner") {
      expect(e.gefragt).toBeGreaterThan(0);
      expect(e.ohneGeld + e.ohneBedarf + e.zuTeuer).toBeGreaterThan(0);
    }
  });

  it("ein unerreichbarer Mindestpreis findet keinen", () => {
    const s = spielstand(true);
    expect(schicken(s, s.star.marketValue * 20).seasonState.angebote ?? []).toHaveLength(0);
  });

  it("ohne Stempel: kein Mindestpreis am Auftrag, keine neue Anzeige", () => {
    const s = spielstand(false);
    const gs = schicken(s, 5);
    expect(gs.seasonState.verkaufVormerkungen![0]!.vermittler!.mindestPreis).toBeUndefined();
    expect(vermittlerBieterAnsicht(gs, s.ich, s.activePlayerId)).toBeNull();
  });
});

describe("es spricht sich herum", () => {
  it("der erste Versuch zählt voll, danach je 10 % weniger, höchstens 30 %", () => {
    expect([0, 1, 2, 3, 4, 9].map((n) => Math.round(vorsichtFaktor(n) * 10) / 10)).toEqual([1, 1, 0.9, 0.8, 0.7, 0.7]);
  });
});

describe("nur wer kaufen kann, ist Käufer (30.12.)", () => {
  /** Füllt einen Klub bis zum Maximum mit fremden Spielern auf. */
  const vollerKader = (gs: GameState, teamId: string): GameState => {
    const belegt = new Set(gs.rosters.map((r) => r.playerId));
    const vorlage = gs.rosters.find((r) => r.teamId === teamId)!;
    const zusatz = gs.players.filter((p) => !belegt.has(p.id)).slice(0, 20).map((p) => ({ ...vorlage, id: `r-${p.id}`, playerId: p.id }));
    return { ...gs, rosters: [...gs.rosters, ...zusatz] };
  };

  it("füllt sich der Kader des Bieters nachträglich, ist er weg und der nächste rückt nach", () => {
    const s = spielstand(true);
    const mit = schicken(s, 5);
    const offen = () => (stand: GameState) => (stand.seasonState.angebote ?? []).find((a) => a.vermittler && a.status === "offen");
    const erstes = offen()(mit)!;
    expect(erstes).toBeTruthy();
    const voll = vollerKader(mit, erstes.kaeuferTeamId);
    const antwort = antworteAlsVerkaeufer(voll, s.ich, erstes.id, { art: "annehmen" });
    expect(antwort).toEqual({ ok: false, grund: "kaeufer_kein_platz" });
    const neu = erneuereVermittlerAngebote(voll);
    const zweites = offen()(neu)!;
    expect(zweites.kaeuferTeamId).not.toBe(erstes.kaeuferTeamId);
    expect(antworteAlsVerkaeufer(neu, s.ich, zweites.id, { art: "annehmen" }).ok).toBe(true);
    const ansicht = vermittlerBieterAnsicht(neu, s.ich, s.activePlayerId)!;
    const namen = ansicht.ergebnis?.art === "bieter" ? ansicht.ergebnis.bieter.map((b) => b.teamId) : [];
    expect(namen).not.toContain(erstes.kaeuferTeamId);
  });

  it("alle Klubs sagen als Klub nein: kein Gebot, und der Text nennt das statt nur den Preis", () => {
    klub.sagtNein = true;
    try {
      const s = spielstand(true);
      const mit = schicken(s, 5);
      expect(mit.seasonState.angebote ?? []).toHaveLength(0);
      expect(mit.seasonState.verkaufVormerkungen![0]!.vermittler!.angebote).toEqual([]);
      const e = vermittlerBieterAnsicht(mit, s.ich, s.activePlayerId)!.ergebnis!;
      if (e.art !== "keiner") throw new Error("Bieter trotz Nein");
      expect(e.klubNein).toBeGreaterThan(0);
      expect(keinerSatz(e, "Leroy")).toContain("Leroy aber nicht in der Mannschaft");
    } finally {
      klub.sagtNein = false;
    }
  });

  it("ohne Fall bleibt der Stand derselbe", () => {
    const mit = schicken(spielstand(true), 5);
    expect(erneuereVermittlerAngebote(mit)).toBe(mit);
  });

  it("jeder Ablehnungsgrund hat einen deutschen Satz", () => {
    for (const grund of ["kaeufer_kein_platz", "kaeufer_kein_geld", "nicht_mehr_offen", "angebot_unbekannt", "nicht_dein_angebot", "regel_aus", "unverkaeuflich", "kaeufer_kader_voll", "irgendwas_neues"]) {
      for (const ausland of [false, true]) {
        const satz = vermittlerAblehnungSatz(grund, ausland);
        expect(satz).not.toContain("_");
        expect(satz.length).toBeGreaterThan(10);
      }
    }
  });
});
