/**
 * SCOUTING-AUFTRÄGE PR 3 und 4 (13.12.): Chefscout, KI-Aufträge, Auto-Wunschliste, Fund-Meldung, Gerüchte in den Liga-News, Bereiche „Bedarf“
 * und „Rolle“. Geprüft wird die Wirkung auf den Spielstand: wer bekommt wann welchen Auftrag, was passiert beim Überschreiben, was bleibt im
 * Nebel, und dass Mehrspieler (zwei Menschen, ein KI-Team) sich nie in die Quere kommen.
 */
import { describe, expect, it } from "vitest";

import type { GameInboxItem, GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";
import { advanceScoutIntelTick } from "@/lib/scouting/facility-scout-pipeline-service";
import {
  beendeScoutAuftrag,
  fuehreScoutAuftraegeAus,
  legeScoutAuftragAn,
  loeseScoutBereichAuf,
  scoutAuftragStand,
  scoutSuchfeldGroesse,
  setzeScoutAutoWunschliste,
  setzeScoutChefscout,
} from "@/lib/scouting/scout-auftraege";
import {
  SCOUT_AUTO_WUNSCH_MAX,
  SCOUT_GERUCHT_PAUSE,
  SCOUT_GERUECHTE_JE_SPIELTAG,
  berechneScoutBedarf,
  chefscoutAktiv,
  fuehreScoutAuftraegeMitChefscout,
} from "@/lib/scouting/scout-chefscout";
import { scoutGeruchtText } from "@/lib/scouting/scout-geruechte-text";
import { scoutRolleVon, spielerHatScoutRolle } from "@/lib/scouting/scout-rollen";

const MATCHDAYS = Array.from({ length: 12 }, (_, i) => `season-2-matchday-${i + 1}`);

function team(teamId: string, name: string, humanControlled: boolean, cash = 200): Team {
  return { teamId, shortCode: teamId, name, budget: 325, cash, identityId: teamId, humanControlled, rosterLimit: 12, logoPath: null } as Team;
}

function spieler(id: string, pow: number, d1: number, d2: number, extra: Partial<Player> = {}): Player {
  return {
    id,
    name: `Spieler ${id}`,
    rating: 50,
    marketValue: 10 + (Number(id.replace(/\D/g, "")) % 7),
    salaryDemand: 2 + (Number(id.replace(/\D/g, "")) % 3),
    className: "Hero",
    race: "Human",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: { "d-1": d1, "d-2": d2 },
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    ...extra,
  } as Player;
}

function steuerung(teamId: string, modus: "manual" | "ai", ownerId: string, label: string, delegation?: unknown) {
  return {
    teamId, controlMode: modus, ownerId, ownerSlot: "user" as const, displayLabel: label,
    aiLineupPreviewEnabled: false, aiLineupApplyEnabled: false, aiLineupAutoApplyEnabled: false,
    aiTransferPreviewEnabled: false, aiTransferAutoApplyEnabled: false, aiSellPreviewEnabled: false, aiSellAutoApplyEnabled: false,
    ...(delegation ? { delegation } : {}),
  };
}

type Optionen = { regel?: boolean; teamFreie?: number; matchdayIndex?: number };

/**
 * Zwei Menschen (M-M Chris, B-B Franky) und ein KI-Team K-K. M-M hat d-1 stark und d-2 gar nicht (Lücke d-2), K-K hat beides schwach,
 * dazu 30 freie Spieler mit unterschiedlicher Stärke in beiden Disziplinen.
 */
function spielstand(optionen: Optionen = {}): GameState {
  const players: Player[] = [];
  const rosters: Array<{ id: string; teamId: string; playerId: string; contractLength: number; salary: number }> = [];
  const kader = (teamId: string, kuerzel: string, pow: number, d1: number, d2: number) => {
    for (let i = 0; i < 8; i += 1) {
      players.push(spieler(`${kuerzel}${i}`, pow, d1, d2));
      rosters.push({ id: `r-${kuerzel}${i}`, teamId, playerId: `${kuerzel}${i}`, contractLength: 2, salary: 2 });
    }
  };
  kader("M-M", "m", 80, 85, 20);
  kader("B-B", "b", 70, 40, 80);
  kader("K-K", "k", 30, 20, 25);
  for (let i = 0; i < (optionen.teamFreie ?? 30); i += 1) players.push(spieler(`f${i}`, 40 + (i % 5) * 8, 30 + ((i * 7) % 60), 30 + ((i * 11) % 60)));
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", name: "Season 2", year: 2028, currentMatchday: optionen.matchdayIndex ?? 1, matchdayIds: MATCHDAYS },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      teamControlSettings: {
        "M-M": steuerung("M-M", "manual", "user_local", "Chris"),
        "B-B": steuerung("B-B", "manual", "franky_remote_placeholder", "Franky"),
        "K-K": steuerung("K-K", "ai", "ai", "KI"),
      },
      teamFacilities: { "M-M": { facilities: { scouting_office: { level: 2, enabled: true } } } },
      ...(optionen.regel === false ? {} : { scoutAuftragRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } }),
    },
    matchdayState: { matchdayId: MATCHDAYS[0], status: "open", resolvedFixtureIds: [] },
    teams: [team("M-M", "Mayhem Mavericks", true), team("B-B", "Blazing Beasts", true), team("K-K", "Kalte Kraken", false, 400)],
    players,
    rosters,
    disciplines: [
      { id: "d-1", name: "Eishockey", category: "power", weight: 1 },
      { id: "d-2", name: "Fechten", category: "speed", weight: 1 },
    ],
    transferHistory: [],
    transferListings: [],
    contracts: [],
    teamIdentities: [],
    logs: [],
  } as unknown as GameState;
}

const JETZT = "2026-12-13T12:00:00.000Z";
const tag = (gs: GameState, nr: number) => fuehreScoutAuftraegeMitChefscout(gs, { matchdayId: MATCHDAYS[nr - 1], jetzt: JETZT });

function inboxFuer(state: GameState, teamId: string, ownerId: string): GameInboxItem[] {
  return buildGameInboxItems({ saveId: "save-1", gameState: state, activeTeamId: teamId, activeOwnerId: ownerId, hostMode: false, createdAt: JETZT });
}

describe("Chefscout: Bedarf und freie Plätze", () => {
  it("füllt freie Plätze nach Bedarf, für Menschen als Chefscout und für das KI-Team als KI, mit denselben Plätzen", () => {
    const nach = tag(spielstand(), 1);
    const chris = scoutAuftragStand(nach, "M-M");
    expect(chris.auftraege).toHaveLength(2);
    expect(chris.auftraege.every((a) => a.quelle === "chefscout" && a.bereich.art === "bedarf")).toBe(true);
    const ki = scoutAuftragStand(nach, "K-K");
    expect(ki.auftraege).toHaveLength(1);
    expect(ki.auftraege[0]!.quelle).toBe("ki");
    expect(scoutAuftragStand(nach, "B-B").auftraege).toHaveLength(1);
  });

  it("der Bedarf nennt die größte Lücke zuerst: Chris hat d-2 gar nicht abgedeckt, Franky d-1", () => {
    const nach = tag(spielstand(), 1);
    const chris = scoutAuftragStand(nach, "M-M");
    expect(chris.bedarf?.disziplinen[0]).toMatchObject({ disziplinId: "d-2", stufe: "solide", abgedeckt: 0 });
    expect(scoutAuftragStand(nach, "B-B").bedarf?.disziplinen[0]?.disziplinId).toBe("d-1");
    // Der k-te Bedarfs-Auftrag nimmt die k-te Lücke.
    const bereiche = chris.auftraege.map((a) => loeseScoutBereichAuf(chris, a));
    expect(bereiche[0]).toMatchObject({ art: "disziplin", disziplinId: "d-2" });
    expect(bereiche[1]).toMatchObject({ art: "disziplin", disziplinId: chris.bedarf!.disziplinen[1]!.disziplinId });
  });

  it("die Filter folgen dem Geld und den eigenen Gehältern, nur für automatische Aufträge", () => {
    const nach = tag(spielstand(), 1);
    const stand = scoutAuftragStand(nach, "M-M");
    // Eigene Gehälter sind die der Verträge, nicht die Grundforderung aus dem Spielerblatt (eine Gehaltsrechnung, 22.12.).
    const teuerster = Math.max(...nach.rosters.filter((r) => r.teamId === "M-M").map((r) => r.salary));
    expect(stand.bedarf!.gehaltBis).toBe(teuerster);
    expect(stand.bedarf!.marktwertBis).toBeGreaterThan(0);
    expect(stand.bedarf!.marktwertBis).toBeLessThanOrEqual(200);
    expect(stand.auftraege[0]!.filter).toMatchObject({ marktwertBis: stand.bedarf!.marktwertBis, gehaltBis: teuerster, auchAndereTeams: false });
  });

  it("mit abgeschaltetem Chefscout bleibt der Mensch ohne Auftrag; delegierte Käufe schalten ihn wieder an", () => {
    let gs = setzeScoutChefscout(spielstand(), "B-B", false);
    expect(chefscoutAktiv(gs, "B-B")).toBe(false);
    expect(scoutAuftragStand(tag(gs, 1), "B-B").auftraege).toHaveLength(0);
    gs = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        teamControlSettings: { ...gs.seasonState.teamControlSettings, "B-B": steuerung("B-B", "manual", "franky_remote_placeholder", "Franky", { stufe: "voll", bereiche: { transfers: "ki" } }) },
      } as GameState["seasonState"],
    };
    expect(chefscoutAktiv(gs, "B-B")).toBe(true);
    expect(scoutAuftragStand(tag(gs, 1), "B-B").auftraege).toHaveLength(1);
  });

  it("ohne Stempel (oder mit Rückweg) ändert sich nichts", () => {
    const gs = spielstand({ regel: false });
    expect(tag(gs, 1)).toBe(gs);
  });

  it("ist je Spieltag idempotent: zweimal derselbe Spieltag ändert nichts mehr (keine zweite Gebühr, kein zweiter Wunschlisten-Eintrag)", () => {
    const einmal = tag(spielstand(), 1);
    expect(tag(einmal, 1)).toEqual(einmal);
  });
});

describe("Chefscout: Mensch überschreibt, danach übernimmt die Automatik wieder", () => {
  it("ein Auftrag des Menschen verdrängt den jüngsten des Chefscouts, nach dessen Ende füllt der Chefscout nach", () => {
    let gs = tag(spielstand(), 1);
    expect(scoutAuftragStand(gs, "M-M").auftraege).toHaveLength(2);
    const eigener = legeScoutAuftragAn(gs, "M-M", { bereich: { art: "klasse", className: "Hero" } }, JETZT);
    if (!eigener.ok) throw new Error(eigener.fehler);
    expect(eigener.verdraengt).toBeDefined();
    gs = eigener.gameState;
    const stand = scoutAuftragStand(gs, "M-M");
    expect(stand.auftraege.map((a) => a.quelle)).toEqual(["chefscout", "mensch"]);
    // Der Chefscout fasst den Auftrag des Menschen nie an, auch nicht am nächsten Spieltag.
    gs = tag(gs, 2);
    expect(scoutAuftragStand(gs, "M-M").auftraege.map((a) => a.quelle)).toEqual(["chefscout", "mensch"]);
    // Endet der Auftrag des Menschen, übernimmt der Chefscout den freien Platz wieder.
    const ende = beendeScoutAuftrag(gs, "M-M", eigener.auftragId);
    if (!ende.ok) throw new Error(ende.fehler);
    gs = tag(ende.gameState, 3);
    expect(scoutAuftragStand(gs, "M-M").auftraege.map((a) => a.quelle)).toEqual(["chefscout", "chefscout"]);
  });

  it("der Auftrag des Menschen ist der gratis, der Chefscout zahlt (Mensch zuerst)", () => {
    let gs = tag(spielstand(), 1);
    const kasse0 = gs.teams.find((t) => t.teamId === "M-M")!.cash;
    const eigener = legeScoutAuftragAn(gs, "M-M", { bereich: { art: "klasse", className: "Hero" } }, JETZT);
    if (!eigener.ok) throw new Error(eigener.fehler);
    gs = tag(eigener.gameState, 2);
    // Office Stufe 2: 0,16 C je Spieltag für den einen bezahlten Auftrag; gebucht wird auf 0,1 gerundet, der Rest läuft weiter.
    expect(gs.teams.find((t) => t.teamId === "M-M")!.cash).toBeLessThan(kasse0);
    expect(scoutAuftragStand(gs, "M-M").gebuehren.at(-1)).toMatchObject({ auftraege: 1 });
  });
});

describe("Chefscout: der Bedarf wandert ruhig", () => {
  it("eine Lücke behält ihren Platz, solange sie unter den besten vier liegt (Hysterese)", () => {
    const gs = tag(spielstand(), 1);
    const stand = scoutAuftragStand(gs, "M-M");
    const vorher = stand.bedarf!;
    const wieder = berechneScoutBedarf(gs, "M-M", "season-2:neu", vorher)!;
    expect(wieder.disziplinen.map((d) => d.disziplinId)).toEqual(vorher.disziplinen.map((d) => d.disziplinId));
  });

  it("verschiebt sich der Bedarf eines Auftrags wirklich, fängt dessen Fundliste neu an und das Wissen bleibt geparkt", () => {
    let gs = tag(spielstand(), 1);
    gs = tag(gs, 2);
    const auftrag = scoutAuftragStand(gs, "M-M").auftraege[0]!;
    expect(auftrag.funde.length + auftrag.knappDaneben.length).toBeGreaterThan(0);
    // Chris bekommt die Lücke d-2 gestopft und d-1 wird zur größten (alle d-2-Werte hoch, d-1 niedrig).
    const spielerNeu = gs.players.map((p) => (gs.rosters.some((r) => r.teamId === "M-M" && r.playerId === p.id) ? { ...p, disciplineRatings: { "d-1": 20, "d-2": 90 } } : p));
    gs = { ...gs, players: spielerNeu };
    const stand0 = scoutAuftragStand(gs, "M-M");
    const gewandert = { ...stand0, bedarf: { ...stand0.bedarf!, disziplinen: [{ disziplinId: "d-1", stufe: "solide" as const, abgedeckt: 0 }, ...stand0.bedarf!.disziplinen.filter((d) => d.disziplinId !== "d-1")] } };
    const gs2 = { ...gs, seasonState: { ...gs.seasonState, scoutAuftraegeByTeamId: { ...gs.seasonState.scoutAuftraegeByTeamId, "M-M": gewandert } } };
    const lauf = fuehreScoutAuftraegeAus(gs2, { matchdayId: MATCHDAYS[2], teamIds: ["M-M"], jetzt: JETZT });
    const neu = scoutAuftragStand(lauf, "M-M").auftraege[0]!;
    expect(neu.aufgeloest).toBe("disziplin:d-1:solide");
    // Die Fundliste ist die des neuen Ziels: höchstens die Sichtungen dieses einen Spieltags.
    expect(neu.gesichtet.length).toBeLessThanOrEqual(2);
  });
});

describe("Bereich „Rolle“", () => {
  it("kennt die Kampfrolle aus der Datei des Motors, sonst das alte Raten (Heiler-Tag = Heiler, sonst Nahkampf)", () => {
    expect(scoutRolleVon({ name: "A'Kalya", subclasses: [] })).toBe("magie");
    expect(scoutRolleVon({ name: "Niemand Bekanntes", subclasses: ["Cleric"] })).toBe("heiler");
    expect(scoutRolleVon({ name: "Niemand Bekanntes", subclasses: [] })).toBe("nahkampf");
  });

  it("wer „Heiler“ sucht, bekommt auch Mischrollen, die heilen (Tag heilt, Bild sagt Kampfart)", () => {
    expect(spielerHatScoutRolle({ name: "A'Kalya", subclasses: ["Cleric"] }, "heiler")).toBe(true);
    expect(spielerHatScoutRolle({ name: "A'Kalya", subclasses: ["Cleric"] }, "magie")).toBe(true);
    expect(spielerHatScoutRolle({ name: "A'Kalya", subclasses: [] }, "heiler")).toBe(false);
  });

  it("ein Auftrag nach Rolle sucht nur dort, und die Vorschau zählt öffentlich", () => {
    const gs0 = spielstand();
    const gs = { ...gs0, players: gs0.players.map((p, i) => (p.id.startsWith("f") && i % 4 === 0 ? { ...p, subclasses: ["Healer"] } : p)) };
    const groesse = scoutSuchfeldGroesse(gs, "M-M", { bereich: { art: "rolle", rolle: "heiler" }, filter: { auchAndereTeams: false } });
    expect(groesse).toBeGreaterThan(0);
    expect(groesse).toBeLessThan(30);
    const r = legeScoutAuftragAn(gs, "M-M", { bereich: { art: "rolle", rolle: "heiler" } }, JETZT);
    if (!r.ok) throw new Error(r.fehler);
    const lauf = fuehreScoutAuftraegeAus(r.gameState, { matchdayId: MATCHDAYS[0], jetzt: JETZT });
    const stand = scoutAuftragStand(lauf, "M-M");
    for (const id of stand.auftraege[0]!.gesichtet) expect(spielerHatScoutRolle(lauf.players.find((p) => p.id === id)!, "heiler")).toBe(true);
    expect(legeScoutAuftragAn(gs, "M-M", { bereich: { art: "rolle", rolle: "zauberer" as never } }, JETZT)).toEqual({ ok: false, fehler: "ungueltiger_bereich" });
  });

  it("die Vorschau eines Bedarfs-Auftrags nimmt die nächste freie Lücke und bleibt leer, solange es keinen Bedarf gibt", () => {
    const gs = spielstand();
    expect(scoutSuchfeldGroesse(gs, "M-M", { bereich: { art: "bedarf" } })).toBe(0);
    expect(scoutSuchfeldGroesse(tag(gs, 1), "M-M", { bereich: { art: "bedarf" } })).toBeGreaterThanOrEqual(0);
  });
});

describe("Auto-Wunschliste", () => {
  it("der beste neue Fund kommt ans Ende der Wunschliste eines Menschen, nie auf die der KI", () => {
    const nach = tag(spielstand(), 1);
    const liste = nach.seasonState.transferWishlist ?? [];
    const chris = liste.filter((e) => e.teamId === "M-M");
    expect(chris.length).toBeGreaterThan(0);
    expect(chris.every((e) => e.autoScout)).toBe(true);
    expect(chris.length).toBeLessThanOrEqual(2);
    expect(liste.filter((e) => e.teamId === "K-K")).toHaveLength(0);
    // Dieselben Spieler sind im Wissen des Teams (Kurzbericht) und auf der Wunschliste.
    const ids = new Set(chris.map((e) => e.playerId));
    expect(ids.size).toBe(chris.length);
  });

  it("der Schalter schaltet sie ab, und es gibt höchstens SCOUT_AUTO_WUNSCH_MAX Einträge", () => {
    const aus = tag(setzeScoutAutoWunschliste(spielstand(), "M-M", false), 1);
    expect((aus.seasonState.transferWishlist ?? []).filter((e) => e.teamId === "M-M")).toHaveLength(0);
    let gs = spielstand({ teamFreie: 60 });
    for (let nr = 1; nr <= 12; nr += 1) gs = tag(gs, nr);
    expect((gs.seasonState.transferWishlist ?? []).filter((e) => e.teamId === "M-M" && e.autoScout).length).toBeLessThanOrEqual(SCOUT_AUTO_WUNSCH_MAX);
  });

  it("ein Spieler, der schon auf der Wunschliste steht, kommt nicht doppelt", () => {
    let gs = spielstand({ teamFreie: 60 });
    for (let nr = 1; nr <= 6; nr += 1) gs = tag(gs, nr);
    const ids = (gs.seasonState.transferWishlist ?? []).filter((e) => e.teamId === "M-M").map((e) => e.playerId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("Fund-Meldung im Postfach", () => {
  it("eine Meldung je Spieltag mit allen neuen Funden, nur für Menschen, ohne verdeckte Werte", () => {
    const nach = tag(spielstand(), 1);
    const chris = inboxFuer(nach, "M-M", "user_local").filter((i) => i.source === "scout_funde");
    expect(chris).toHaveLength(1);
    expect(chris[0]!.title).toMatch(/Scouting: (ein neuer Fund|\d+ neue Funde)/);
    expect(chris[0]!.targetView).toBe("scoutingCenterV2");
    expect(chris[0]!.description).not.toMatch(/\d+\s*[–-]\s*\d+/);
    // Das KI-Team bekommt kein Postfach, ein anderer Mensch nur seine eigene Meldung.
    expect(inboxFuer(nach, "K-K", "ai").filter((i) => i.source === "scout_funde")).toHaveLength(0);
    const franky = inboxFuer(nach, "B-B", "franky_remote_placeholder").filter((i) => i.source === "scout_funde");
    expect(franky.every((i) => i.itemId.endsWith(":B-B"))).toBe(true);
  });
});

describe("Gerüchte in den Liga-News", () => {
  it("höchstens zwei Teams je Spieltag, nur der Bereich, nie Filter oder Funde", () => {
    const nach = tag(spielstand(), 1);
    const geruechte = nach.seasonState.scoutGeruechte ?? [];
    expect(geruechte.length).toBeGreaterThan(0);
    expect(geruechte.length).toBeLessThanOrEqual(SCOUT_GERUECHTE_JE_SPIELTAG);
    for (const g of geruechte) {
      expect(Object.keys(g).sort()).toEqual(["art", "id", "schluessel", "seasonId", "teamId", "wert"]);
      const text = scoutGeruchtText(nach, g)!;
      expect(text.text).not.toMatch(/Marktwert|Gehalt|Fund|Spieler \w+\d/);
    }
  });

  it("jedes Team hat danach Pause, und die Wahl ist deterministisch", () => {
    let a = spielstand();
    let b = spielstand();
    for (let nr = 1; nr <= SCOUT_GERUCHT_PAUSE + 2; nr += 1) {
      a = tag(a, nr);
      b = tag(b, nr);
    }
    expect(a.seasonState.scoutGeruechte).toEqual(b.seasonState.scoutGeruechte);
    const je = new Map<string, number[]>();
    for (const g of a.seasonState.scoutGeruechte ?? []) je.set(g.teamId, [...(je.get(g.teamId) ?? []), MATCHDAYS.indexOf(g.schluessel.split(":").slice(1).join(":")) + 1]);
    for (const nummern of je.values()) for (let i = 1; i < nummern.length; i += 1) expect(nummern[i]! - nummern[i - 1]!).toBeGreaterThanOrEqual(SCOUT_GERUCHT_PAUSE);
  });

  it("erscheinen als Liga-News für alle Menschen, nie als Meldung über das eigene Team", () => {
    const nach = tag(spielstand(), 1);
    const gerueche = nach.seasonState.scoutGeruechte ?? [];
    for (const [teamId, owner] of [["M-M", "user_local"], ["B-B", "franky_remote_placeholder"]] as const) {
      const items = inboxFuer(nach, teamId, owner).filter((i) => i.source === "scout_geruecht");
      expect(items.every((i) => i.category === "news")).toBe(true);
      expect(items.length).toBe(gerueche.filter((g) => g.teamId !== teamId).length);
      for (const i of items) expect(i.title).not.toContain(nach.teams.find((t) => t.teamId === teamId)!.name);
    }
  });
});

describe("Anbindung an den Spieltagsabschluss", () => {
  it("der Spieltagsabschluss lässt Chefscout und KI-Aufträge laufen, auch ohne Office und für das KI-Team; der Scouting-Dienst selbst nicht", () => {
    const roh = advanceScoutIntelTick({ gameState: spielstand(), phase: "matchday", matchdayId: MATCHDAYS[0] });
    expect(scoutAuftragStand(roh, "K-K").auftraege).toHaveLength(0);
    const nach = tag(roh, 1);
    expect(scoutAuftragStand(nach, "K-K").auftraege).toHaveLength(1);
    expect(scoutAuftragStand(nach, "K-K").auftraege[0]!.gesichtet.length).toBeGreaterThan(0);
    // Das KI-Team sieht nur Bereiche: sein Wissen wächst wie beim Menschen um den Kurzbericht, nicht auf Stufe 5.
    const records = nach.seasonState.scoutIntelByTeamId?.["K-K"] ?? [];
    expect(records.length).toBeGreaterThan(0);
    expect(records.every((r) => r.certainty <= 50)).toBe(true);
  });

  it("eine Störung in der Bedarfsrechnung hält den Spieltag nie auf", () => {
    const kaputt = { ...spielstand(), disciplines: undefined } as unknown as GameState;
    expect(() => tag(kaputt, 1)).not.toThrow();
  });
});
