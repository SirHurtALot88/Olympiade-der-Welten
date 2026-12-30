import { afterEach, describe, expect, it } from "vitest";

import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { baueArenaWertJeSpieler } from "@/lib/foundation/battle-arena/arena-wert-aufschluesselung";
import { kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";
import { officialDisciplineWeightMatrix } from "@/lib/player-generator/official-discipline-weights";
import { ausruestungFuerBesitzer } from "@/lib/ausruestung/ausruestung-sicht";
import { leeresTeam, leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { wendeAusruestungAktionAn } from "@/lib/ausruestung/ausruestung-aktionen";
import { automatischAusruesten, einsatzlisteAbgegeben, legeAb, legeAn, raeumeAusruestungAuf, teileVon } from "@/lib/ausruestung/ausruestung-ausruesten";
import { kiAusruestungsRunde } from "@/lib/ausruestung/ausruestung-ki";
import { ausruestungRegelFuer, ausruestungRegelStempelNachLaden, regelAusSchalter } from "@/lib/ausruestung/ausruestung-regel";
import { ausruestungWirkung, rundeEine, wirkungAusTeilen } from "@/lib/ausruestung/ausruestung-wirkung";
import type { Affix, FamilieId, Seltenheit, Teil, TeamAusruestung } from "@/lib/ausruestung/ausruestung-typen";
import { IDS, mitSpieltag, spielstand } from "./ausruestung-hilfe";

/**
 * AUSRUESTUNG PHASE 2, KERN (06.12.): die Wirkung als EINE Funktion (`ausruestungWirkung`), ihr Eingang in die Buchung (Formkanal der
 * Arena-Aufstellung), Belegung (zwei Plaetze, eins je Familie), Sperre ab Abgabe, Verkauf/Vertragsende, Mehrspieler, Stempel.
 */
const REGEL_AN = { besitz: true, wirkung: "attribute", schmiede: 0, effekte: "aus", deckel: 8, regler: 1 } as const;
const REGEL_ENV = {};

const attr = (attribut: Affix extends infer A ? (A extends { attribut: infer T } ? T : never) : never, wert: number, extra: Record<string, unknown> = {}): Affix => ({ art: "attribut", attribut, wert, ...extra }) as Affix;
const teil = (id: string, familie: FamilieId, seltenheit: Seltenheit, affixe: Affix[]): Teil => ({ id, familie, seltenheit, name: `Teil ${id}`, affixe, herkunft: { quelle: "start" } });

const BAER = teil("baer", "handschuhe", "selten", [attr("power", 5), attr("dexterity", 5)]);
const PFAU = teil("pfau", "umhang", "selten", [attr("charisma", 6), attr("spirit", 5), attr("determination", 4)]);
const HANDSCHUH2 = teil("handschuh2", "handschuhe", "standard", [attr("power", 3)]);
const KRISTALL = teil("kristall", "amulett", "legendaer", [attr("power", 8), attr("health", 8), attr("charisma", 8), attr("determination", 8)]);
const KRISTALL2 = teil("kristall2", "helm", "legendaer", [attr("power", 8), attr("health", 8), attr("charisma", 8), attr("determination", 8)]);

type Aufbau = {
  gebucht?: string[];
  lager?: Teil[];
  getragen?: Teil[];
  belegung?: Record<string, [string | null, string | null]>;
  regel?: Record<string, unknown>;
  entwurfStatus?: LineupDraft["status"] | null;
  captain?: string | null;
};

/** Zwei Menschen-Teams, T-H1 mit p1/p2, T-H2 mit p3; ein Entwurf fuer Spieltag 1 mit Gewichtheben (p1, p2). */
function fixture(o: Aufbau = {}): GameState {
  const g = spielstand({ gebucht: o.gebucht });
  const spieler = ["p1", "p2", "p3"].map((id) => ({
    id,
    name: `Name ${id}`,
    className: undefined,
    disciplineRatings: { gewichtheben: id === "p1" ? 80 : id === "p2" ? 60 : 70, "speed-schach": 50 },
  }));
  const team = (t: Partial<TeamAusruestung>): TeamAusruestung => ({ ...leeresTeam(), ...t });
  const entwurf: LineupDraft[] =
    o.entwurfStatus === null
      ? []
      : [
          {
            lineupId: "l1",
            saveId: "sv",
            seasonId: "s1",
            matchdayId: "s1-md-1",
            teamId: "T-H1",
            status: o.entwurfStatus ?? "draft",
            createdAt: "x",
            updatedAt: "x",
            entries: ["p1", "p2"].map((id, i) => ({
              disciplineId: "gewichtheben",
              disciplineSide: "d1" as const,
              slotIndex: i,
              playerId: id,
              activePlayerId: `roster-${id}`,
              isCaptain: id === o.captain,
            })),
          },
        ];
  const stempel = { seasonId: "s1", wechsel: [{ ab: null, ...REGEL_AN, ...(o.regel ?? {}) }] };
  return {
    ...g,
    players: spieler,
    rosters: spieler.map((s) => ({ id: `roster-${s.id}`, teamId: s.id === "p3" ? "T-H2" : "T-H1", playerId: s.id })),
    disciplines: [{ id: "gewichtheben", name: "gewichtheben", category: "power" }],
    seasonState: {
      ...g.seasonState,
      ausruestungRegel: stempel,
      formCards: [],
      formCardPlans: [],
      lineupDrafts: entwurf,
    },
    ausruestung: {
      version: 1,
      saat: "test",
      spieltage: 0,
      gebucht: {},
      platzierungGebucht: {},
      teams: {
        "T-H1": team({
          lager: (o.lager ?? []).map((t) => ({ art: "teil" as const, teil: t })),
          getragen: o.getragen ?? [],
          belegung: o.belegung ?? {},
        }),
        "T-H2": team({ lager: [{ art: "teil", teil: teil("fremd", "helm", "standard", [attr("power", 3)]) }] }),
      },
    },
  } as unknown as GameState;
}

afterEach(() => {
  delete process.env.OLY_AUSRUESTUNG;
});

describe("Wirkung: Formel", () => {
  it("Bauplan-Beispiel Amarie/Gewichtheben: Baer 5x28% + 5x6% = 1,7; Pfau 6x23% + 4x12% = 1,9; zusammen 3,6", () => {
    const w1 = wirkungAusTeilen([BAER], "gewichtheben", REGEL_AN, false, "alt");
    expect(w1.eignungDelta).toBe(1.7);
    const w2 = wirkungAusTeilen([PFAU], "gewichtheben", REGEL_AN, false, "alt");
    expect(w2.eignungDelta).toBe(1.9);
    const beide = wirkungAusTeilen([BAER, PFAU], "gewichtheben", REGEL_AN, false, "alt");
    expect(beide.eignungDelta).toBe(3.6);
    // Eine Rundung am Ende (roh 3,56), nicht je Affix.
    expect(beide.schritte.roh).toBeCloseTo(3.56, 9);
    expect(beide.schritte.gerundet).toBe(3.6);
  });

  it("Zerlegung je Affix: Punkte x Gewicht, Spalte gilt/gilt nicht; die Summe der Beitraege ergibt den Aufschlag", () => {
    const w = wirkungAusTeilen([BAER, PFAU], "gewichtheben", REGEL_AN, false, "alt");
    const m = officialDisciplineWeightMatrix.gewichtheben;
    const power = w.zeilen.find((z) => z.attribut === "power")!;
    expect(power).toMatchObject({ punkte: 5, gewicht: m.power, gilt: true });
    expect(power.beitrag).toBeCloseTo(1.4, 9);
    // Spirit kennt Gewichtheben nicht: Gewicht 0, Beitrag 0 (die Anzeige zeigt es blass).
    expect(w.zeilen.find((z) => z.attribut === "spirit")).toMatchObject({ gewicht: 0, beitrag: 0 });
    expect(rundeEine(w.zeilen.reduce((s, z) => s + z.beitrag, 0))).toBe(w.eignungDelta);
  });

  it("Rundung auf eine Nachkommastelle (0,35 -> 0,4), Abzug zaehlt voll mit", () => {
    expect(rundeEine(0.35)).toBe(0.4);
    expect(wirkungAusTeilen([teil("x", "robe", "standard", [attr("will", 5)])], "gewichtheben", REGEL_AN, false, "alt").eignungDelta).toBe(0.4);
    const zweischneidig = teil("z", "helm", "selten", [attr("power", 6, { malus: { attribut: "health", wert: -4 } })]);
    // 6 x 28% - 4 x 16% = 1,68 - 0,64 = 1,04 -> 1,0
    expect(wirkungAusTeilen([zweischneidig], "gewichtheben", REGEL_AN, false, "alt").eignungDelta).toBe(1.0);
  });

  it("Deckel +8,0: zwei perfekt passende legendaere Teile werden gedeckelt, gedeckelt=true", () => {
    const w = wirkungAusTeilen([KRISTALL, KRISTALL2], "gewichtheben", REGEL_AN, false, "alt");
    expect(w.schritte.gerundet).toBeGreaterThan(8);
    expect(w.eignungDelta).toBe(8);
    expect(w.gedeckelt).toBe(true);
    // Unter dem Deckel greift er nie.
    expect(wirkungAusTeilen([BAER], "gewichtheben", REGEL_AN, false, "alt").gedeckelt).toBe(false);
  });

  it("Regler (Start 1,0) skaliert den Aufschlag nach dem Deckel", () => {
    expect(wirkungAusTeilen([BAER, PFAU], "gewichtheben", { deckel: 8, regler: 0.5 }, false, "alt").eignungDelta).toBe(1.8);
    expect(wirkungAusTeilen([KRISTALL, KRISTALL2], "gewichtheben", { deckel: 8, regler: 0.5 }, false, "alt").eignungDelta).toBe(4);
    expect(wirkungAusTeilen([BAER, PFAU], "gewichtheben", { deckel: 8, regler: 0 }, false, "alt").eignungDelta).toBe(0);
  });

  it("Verletzung: in der Verletzungs-Disziplin zaehlt die Ausruestung zur Haelfte", () => {
    const voll = wirkungAusTeilen([BAER, PFAU], "gewichtheben", REGEL_AN, false, "alt");
    const halb = wirkungAusTeilen([BAER, PFAU], "gewichtheben", REGEL_AN, true, "alt");
    expect(halb.eignungDelta).toBe(voll.eignungDelta / 2);
    expect(halb.verletzt).toBe(true);
  });

  it("eingeschraenkte Affixe gelten nur in ihrer Farbe bzw. Disziplin und sagen, warum nicht", () => {
    const eng = teil("e", "schuhe", "selten", [attr("speed", 6, { nur: { farbe: "spe" } }), attr("power", 6, { nur: { disziplin: "gewichtheben" } })]);
    const heben = wirkungAusTeilen([eng], "gewichtheben", REGEL_AN, false, "alt");
    expect(heben.zeilen.find((z) => z.attribut === "speed")).toMatchObject({ gilt: false, beitrag: 0 });
    expect(heben.zeilen.find((z) => z.attribut === "speed")!.grund).toMatch(/SPE/);
    expect(heben.zeilen.find((z) => z.attribut === "power")!.gilt).toBe(true);
    const tdm = wirkungAusTeilen([eng], "tdm", REGEL_AN, false, "alt");
    expect(tdm.zeilen.find((z) => z.attribut === "power")!.gilt).toBe(false);
  });
});

describe("Wirkung: Spielstand, Stempel", () => {
  const belegt = { p1: [BAER.id, PFAU.id] as [string, string] };

  it("liest die Belegung des Teams; nur Spieler im Kader des Teams tragen etwas", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    expect(ausruestungWirkung(g, "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(3.6);
    expect(ausruestungWirkung(g, "T-H1", "p2", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
    // p1 gehoert nicht zu T-H2: Team B bekommt nichts aus der Belegung von Team A.
    expect(ausruestungWirkung(g, "T-H2", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
  });

  it("Regel besitz/aus, Manager-Modus und Notbremse: Aufschlag 0", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    expect(ausruestungWirkung(fixture({ getragen: [BAER, PFAU], belegung: belegt, regel: { wirkung: "keine" } }), "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
    expect(ausruestungWirkung(fixture({ getragen: [BAER, PFAU], belegung: belegt, regel: { besitz: false } }), "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
    expect(ausruestungWirkung(g, "T-H1", "p1", "gewichtheben", "s1-md-1", { env: { OLY_AUSRUESTUNG: "aus-sofort" } }).eignungDelta).toBe(0);
    const manager = { ...g, scenarioMeta: { ...g.scenarioMeta, gameMode: "manager" } } as GameState;
    expect(ausruestungWirkung(manager, "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
  });

  it("Stempel: laufendes Spiel ab dem naechsten offenen Spieltag, gebuchte Spieltage behalten ihre Regel", () => {
    // Stand wie nach dem Einspielen: Spieltag 1 ist gebucht, bisher nur Besitz.
    const vorher = { ...fixture({ gebucht: ["s1-md-1"] }) } as GameState;
    const stempel = { seasonId: "s1", wechsel: [{ ab: null, ...regelAusSchalter("besitz", {}) }] };
    const alt = { ...vorher, seasonState: { ...vorher.seasonState, ausruestungRegel: stempel } } as GameState;
    const neu = ausruestungRegelStempelNachLaden(alt as never, "attribute", {});
    expect(neu!.wechsel).toHaveLength(2);
    expect(neu!.wechsel[1]).toMatchObject({ ab: "s1-md-2", wirkung: "attribute", deckel: 8, regler: 0.35 });
    const g = { ...alt, seasonState: { ...alt.seasonState, ausruestungRegel: neu } } as GameState;
    expect(ausruestungRegelFuer(g, "s1-md-1", REGEL_ENV).wirkung).toBe("keine");
    expect(ausruestungRegelFuer(g, "s1-md-2", REGEL_ENV).wirkung).toBe("attribute");
    expect(ausruestungRegelFuer(g, "s1-md-4", REGEL_ENV).wirkung).toBe("attribute");
  });

  it("neues Spiel (keine Spieltage gebucht): ab Saison 1 mit Deckel 8 und Regler 1,0; Rueckweg =besitz und =aus", () => {
    const g = fixture();
    const s = ausruestungRegelStempelNachLaden({ ...g, seasonState: { ...g.seasonState, ausruestungRegel: null } } as never, "attribute", {});
    expect(s!.wechsel).toEqual([{ ab: null, besitz: true, wirkung: "attribute", schmiede: 0, effekte: "aus", deckel: 8, regler: 0.35 }]);
    expect(regelAusSchalter("besitz", {}).wirkung).toBe("keine");
    expect(regelAusSchalter("aus", {})).toMatchObject({ besitz: false, wirkung: "keine" });
  });
});

describe("Buchung: der Aufschlag geht in den Formkanal der Arena-Aufstellung (gezeigt = gebucht)", () => {
  const belegt = { p1: [BAER.id, PFAU.id] as [string, string] };

  it("ohne Teile ist der Eintrag exakt der alte (Fingerabdruck-Schutz)", () => {
    const a = buildArenaAufstellung(fixture(), "T-H1", "s1-md-1");
    expect(a["Name p1"]!.form).toBe(0);
    expect(a["Name p2"]!.form).toBe(0);
  });

  it("mit Teilen: Form = Aufschlag; Anzeige-Zerlegung summiert sich zum gebuchten Wert", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    const a = buildArenaAufstellung(g, "T-H1", "s1-md-1");
    const w = ausruestungWirkung(g, "T-H1", "p1", "gewichtheben", "s1-md-1");
    expect(a["Name p1"]!.form).toBe(3.6);
    expect(a["Name p1"]!.form).toBe(w.eignungDelta);
    expect(rundeEine(w.zeilen.reduce((s, z) => s + z.beitrag, 0))).toBe(a["Name p1"]!.form);
    expect(a["Name p2"]!.form).toBe(0);
  });

  it("Captain verdoppelt die Ausruestung nicht: Form = Captain-Zuschlag aus der Eignung + flacher Aufschlag", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt, captain: "p1" });
    const mitKapitaen = { ...g, seasonState: { ...g.seasonState, kapitaenRegel: { seasonId: "s1", regel: "an" } } } as unknown as GameState;
    const a = buildArenaAufstellung(mitKapitaen, "T-H1", "s1-md-1");
    expect(a["Name p1"]!.form).toBeCloseTo(kapitaenZuschlag(80, "gewichtheben", true) + 3.6, 9);
    const ohneTeile = buildArenaAufstellung({ ...mitKapitaen, ausruestung: undefined } as unknown as GameState, "T-H1", "s1-md-1");
    expect(a["Name p1"]!.form - ohneTeile["Name p1"]!.form).toBeCloseTo(3.6, 9);
  });

  it("verletzt in dieser Disziplin: halbe Ausruestung im Formkanal", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    const stand = { heuteVerletzt: new Set(["T-H1::p1"]), gesperrt: new Set<string>() } as never;
    const a = buildArenaAufstellung(g, "T-H1", "s1-md-1", stand);
    expect(a["Name p1"]!.form).toBe(1.8);
  });

  it("die Arena-Aufschluesselung zeigt die Ausruestung als eigenen Schritt, ohne die Formkarte zu verfaelschen", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    const aufschluesselung = baueArenaWertJeSpieler({ gameState: g, teamId: "T-H1", matchdayId: "s1-md-1", disciplineId: "gewichtheben" } as never);
    const p1 = aufschluesselung.get("p1")!;
    expect(p1.schritte.find((s) => s.art === "ausruestung")!.delta).toBe(3.6);
    expect(p1.schritte.find((s) => s.art === "formkarte")!.delta).toBe(0);
    expect(p1.formkanal).toBe(3.6);
  });

  it("Stempel: vor dem Startspieltag und bei Notbremse 0; ab dem Startspieltag der Aufschlag", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: belegt });
    const ab2 = {
      ...g,
      seasonState: { ...g.seasonState, ausruestungRegel: { seasonId: "s1", wechsel: [{ ab: null, ...regelAusSchalter("besitz", {}) }, { ab: "s1-md-2", ...regelAusSchalter("attribute", {}) }] } },
    } as GameState;
    expect(buildArenaAufstellung(ab2, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(0);
    process.env.OLY_AUSRUESTUNG = "aus-sofort";
    expect(buildArenaAufstellung(g, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(0);
  });
});

describe("Belegung: zwei Plaetze, hoechstens ein Teil je Familie, Tausch, Umhaengen", () => {
  it("anlegen aus dem Lager: das Teil wechselt vom Lager in die Belegung und belegt keinen Lagerplatz mehr", () => {
    const g = fixture({ lager: [BAER, PFAU] });
    const r = legeAn(g, "T-H1", "p1", 0, "baer", { env: REGEL_ENV });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = leseTeam(r.gameState, "T-H1");
    expect(t.lager).toHaveLength(1);
    expect(t.getragen!.map((x) => x.id)).toEqual(["baer"]);
    expect(t.belegung).toEqual({ p1: ["baer", null] });
  });

  it("zwei Plaetze: zwei verschiedene Familien gehen, ein drittes Teil tauscht den Platz und das alte geht ins Lager", () => {
    let g = fixture({ lager: [BAER, PFAU, teil("helm1", "helm", "standard", [attr("health", 3)])] });
    for (const [id, platz] of [["baer", 0], ["pfau", 1]] as const) {
      const r = legeAn(g, "T-H1", "p1", platz, id, { env: REGEL_ENV });
      expect(r.ok).toBe(true);
      if (r.ok) g = r.gameState;
    }
    const tausch = legeAn(g, "T-H1", "p1", 0, "helm1", { env: REGEL_ENV });
    expect(tausch.ok).toBe(true);
    if (!tausch.ok) return;
    const t = leseTeam(tausch.gameState, "T-H1");
    expect(t.belegung!.p1).toEqual(["helm1", "pfau"]);
    expect(t.lager.map((p) => (p.art === "teil" ? p.teil.id : ""))).toEqual(["baer"]);
    expect(teileVon(t, "p1").map((x) => x?.id)).toEqual(["helm1", "pfau"]);
  });

  it("hoechstens ein Teil je Familie: ein zweites Handschuh-Teil wird abgelehnt", () => {
    const g = fixture({ lager: [BAER, HANDSCHUH2, PFAU] });
    const a = legeAn(g, "T-H1", "p1", 0, "baer", { env: REGEL_ENV });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const b = legeAn(a.gameState, "T-H1", "p1", 1, "handschuh2", { env: REGEL_ENV });
    expect(b.ok).toBe(false);
    if (!b.ok) expect(b.grund).toBe("familie_doppelt");
    // An einen anderen Spieler darf dasselbe Teil.
    const c = legeAn(a.gameState, "T-H1", "p2", 0, "handschuh2", { env: REGEL_ENV });
    expect(c.ok).toBe(true);
  });

  it("ein Teil, ein Traeger: Umhaengen nimmt es dem ersten ab", () => {
    const g = fixture({ lager: [BAER] });
    const a = legeAn(g, "T-H1", "p1", 0, "baer", { env: REGEL_ENV });
    if (!a.ok) throw new Error("anlegen");
    const b = legeAn(a.gameState, "T-H1", "p2", 1, "baer", { env: REGEL_ENV });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    const t = leseTeam(b.gameState, "T-H1");
    expect(t.belegung).toEqual({ p2: [null, "baer"] });
    expect(t.getragen).toHaveLength(1);
  });

  it("ablegen: zurueck ins Lager; bei vollem Lager lager_voll", () => {
    const g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] } });
    const r = legeAb(g, "T-H1", "p1", 0, { env: REGEL_ENV });
    expect(r.ok).toBe(true);
    if (r.ok) expect(leseTeam(r.gameState, "T-H1").lager).toHaveLength(1);
    const voll = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] }, lager: Array.from({ length: 16 }, (_, i) => teil(`x${i}`, "robe", "standard", [attr("will", 2)])) });
    const v = legeAb(voll, "T-H1", "p1", 0, { env: REGEL_ENV });
    expect(v.ok).toBe(false);
  });

  it("Sperre ab ABGABE (Status locked): Anlegen, Ablegen, Zerlegen, Auto sind gesperrt; Entwurf und blosses Speichern (submitted) sperren nicht", () => {
    const offen = fixture({ lager: [BAER], entwurfStatus: "draft" });
    expect(einsatzlisteAbgegeben(offen, "T-H1")).toBe(false);
    expect(legeAn(offen, "T-H1", "p1", 0, "baer", { env: REGEL_ENV }).ok).toBe(true);
    // Review 06.12.: jedes Speichern der Einsatzliste schreibt `submitted`; erst „Abgeben“ (locked) sperrt.
    const gespeichert = fixture({ lager: [BAER], entwurfStatus: "submitted" });
    expect(einsatzlisteAbgegeben(gespeichert, "T-H1")).toBe(false);
    expect(legeAn(gespeichert, "T-H1", "p1", 0, "baer", { env: REGEL_ENV }).ok).toBe(true);
    for (const status of ["locked", "resolved"] as const) {
      const g = fixture({ lager: [BAER], getragen: [PFAU], belegung: { p1: ["pfau", null] }, entwurfStatus: status });
      expect(einsatzlisteAbgegeben(g, "T-H1")).toBe(true);
      const an = legeAn(g, "T-H1", "p2", 0, "baer", { env: REGEL_ENV });
      expect(an.ok).toBe(false);
      if (!an.ok) expect(an.grund).toBe("gesperrt");
      expect(legeAb(g, "T-H1", "p1", 0, { env: REGEL_ENV }).ok).toBe(false);
      expect(automatischAusruesten(g, "T-H1", { env: REGEL_ENV }).ok).toBe(false);
      const z = wendeAusruestungAktionAn(g, "T-H1", { aktion: "zerlegen", teilId: "pfau" }, REGEL_ENV);
      expect(z.ok).toBe(false);
      expect(z.reason).toBe("gesperrt");
    }
    // Das andere Team ist nicht betroffen (die Abgabe gilt je Team).
    const g = fixture({ entwurfStatus: "locked" });
    expect(einsatzlisteAbgegeben(g, "T-H2")).toBe(false);
  });

  it("Ablegen und Zerlegen haengen nur am Besitz: nach dem Rueckweg „besitz“ klebt nichts fest", () => {
    const g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] }, regel: { wirkung: "keine" } });
    expect(legeAn(g, "T-H1", "p2", 0, "baer", { env: REGEL_ENV }).ok).toBe(false);
    const ab = legeAb(g, "T-H1", "p1", 0, { env: REGEL_ENV });
    expect(ab.ok).toBe(true);
    const z = wendeAusruestungAktionAn(g, "T-H1", { aktion: "zerlegen", teilId: "baer" }, REGEL_ENV);
    expect(z.ok).toBe(true);
    // Besitz aus: auch das nicht.
    const aus = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] }, regel: { besitz: false, wirkung: "keine" } });
    expect(legeAb(aus, "T-H1", "p1", 0, { env: REGEL_ENV }).ok).toBe(false);
  });

  it("Regel besitz/aus: Ausruesten nicht aktiv", () => {
    const g = fixture({ lager: [BAER], regel: { wirkung: "keine" } });
    const r = legeAn(g, "T-H1", "p1", 0, "baer", { env: REGEL_ENV });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.grund).toBe("wirkung_aus");
  });

  it("zerlegen eines getragenen Teils ueber die Aktion: Teile-Zaehler steigt, Belegung leer", () => {
    const g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] } });
    const r = wendeAusruestungAktionAn(g, "T-H1", { aktion: "zerlegen", teilId: "baer" }, REGEL_ENV);
    expect(r.ok).toBe(true);
    const t = leseTeam(r.gameState, "T-H1");
    expect(t.teile).toBe(2);
    expect(t.belegung).toEqual({});
    expect(t.getragen).toEqual([]);
  });
});

describe("Mehrspieler: Team A rüstet nie Team B aus", () => {
  it("fremder Spieler und fremdes Teil werden abgelehnt", () => {
    const g = fixture({ lager: [BAER] });
    // p3 steht bei T-H2.
    const a = legeAn(g, "T-H1", "p3", 0, "baer", { env: REGEL_ENV });
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.grund).toBe("spieler_nicht_im_kader");
    // Das Teil "fremd" liegt im Lager von T-H2.
    const b = legeAn(g, "T-H1", "p1", 0, "fremd", { env: REGEL_ENV });
    expect(b.ok).toBe(false);
    if (!b.ok) expect(b.grund).toBe("teil_unbekannt");
    // Und umgekehrt bleibt das Lager von T-H1 fuer T-H2 unsichtbar.
    const c = legeAn(g, "T-H2", "p3", 0, "baer", { env: REGEL_ENV });
    expect(c.ok).toBe(false);
  });

  it("Sicht: fremdes Lager bleibt verdeckt, Getragenes ist offen; der Server rechnet aus dem vollen Stand", () => {
    const g = fixture({ lager: [BAER], getragen: [PFAU], belegung: { p1: ["pfau", null] } });
    const fuerRamona = ausruestungFuerBesitzer(g, "ramona_local")!;
    expect(fuerRamona.teams["T-H1"]).toBeUndefined();
    expect(fuerRamona.teams["T-H2"]).toBeDefined();
    expect(fuerRamona.offen!["T-H1"]!.getragen.map((x) => x.id)).toEqual(["pfau"]);
    expect(JSON.stringify(fuerRamona)).not.toContain('"baer"');
    // Der Browser von Ramona kann die Wirkung des fremden Teams aus dem offenen Teil lesen.
    const browser = { ...g, ausruestung: fuerRamona } as GameState;
    expect(ausruestungWirkung(browser, "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(wirkungAusTeilen([PFAU], "gewichtheben", REGEL_AN, false, "alt").eignungDelta);
  });
});

describe("Verkauf und Vertragsende (Entscheidung 5): keine Bindung", () => {
  const belegt = { p1: [BAER.id, PFAU.id] as [string, string] };
  const ohneP1 = (g: GameState) => ({ ...g, rosters: g.rosters.filter((r) => r.playerId !== "p1") }) as GameState;

  it("Teile eines Gegangenen liegen wieder im Lager des abgebenden Teams", () => {
    const g = ohneP1(fixture({ getragen: [BAER, PFAU], belegung: belegt }));
    // Schon vor dem Aufraeumen traegt der Gegangene nichts mehr (die Wirkung prueft den Kader).
    expect(ausruestungWirkung(g, "T-H1", "p1", "gewichtheben", "s1-md-1", { env: REGEL_ENV }).eignungDelta).toBe(0);
    const neu = raeumeAusruestungAuf(g);
    const t = leseTeam(neu, "T-H1");
    expect(t.lager.map((p) => (p.art === "teil" ? p.teil.id : "")).sort()).toEqual(["baer", "pfau"]);
    expect(t.getragen).toEqual([]);
    expect(t.belegung).toEqual({});
    expect(raeumeAusruestungAuf(neu)).toBe(neu);
  });

  it("bei vollem Lager wird das Teil zerlegt (Teile-Zaehler, Meldung im Verlauf)", () => {
    const voll = Array.from({ length: 15 }, (_, i) => teil(`x${i}`, "robe", "standard", [attr("will", 2)]));
    const g = ohneP1(fixture({ getragen: [BAER, PFAU], belegung: belegt, lager: voll }));
    const t = leseTeam(raeumeAusruestungAuf(g), "T-H1");
    expect(t.lager).toHaveLength(16);
    // Selten zerlegt zu 2 Teilen: das zweite Teil passt nicht mehr ins Lager.
    expect(t.teile).toBe(2);
    expect(t.verlauf.some((v) => /zerlegt/.test(v.text))).toBe(true);
  });

  it("ohne Ausruestung im Spielstand bleibt es dieselbe Referenz", () => {
    const g = { ...fixture(), ausruestung: undefined } as GameState;
    expect(raeumeAusruestungAuf(g)).toBe(g);
  });
});

describe("Automatisch ausruesten (Knopf, KI, Halbautomatik: dieselbe Funktion)", () => {
  it("legt das Teil an den Aufgestellten, bei dem es am meisten bringt, ohne gesetzte Plaetze anzufassen", () => {
    // p1 und p2 sind in Gewichtheben aufgestellt; p3 (anderes Team) nicht. Der Baer bringt in Gewichtheben 1,7 an beiden.
    const g = fixture({ lager: [BAER, PFAU, KRISTALL], getragen: [HANDSCHUH2], belegung: { p2: ["handschuh2", null] } });
    const r = automatischAusruesten(g, "T-H1", { env: REGEL_ENV });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = leseTeam(r.gameState, "T-H1");
    // Der gesetzte Handschuh von p2 bleibt, alle drei Teile aus dem Lager sind angelegt (Plaetze 4 frei minus 1).
    expect(t.belegung!.p2![0]).toBe("handschuh2");
    expect(t.lager.filter((p) => p.art === "teil")).toHaveLength(0);
    // Hoechstens ein Teil je Familie am Spieler, nie mehr als zwei Teile.
    for (const pid of ["p1", "p2"]) expect(teileVon(t, pid).filter(Boolean).length).toBeLessThanOrEqual(2);
    // Der Baer (gleiche Familie wie der gesetzte Handschuh) liegt bei p1, nicht bei p2.
    expect(t.belegung!.p1).toContain("baer");
    expect(t.belegung!.p2).not.toContain("baer");
  });

  it("nichts zu tun, wenn kein Teil etwas bringt oder keine Plaetze frei sind", () => {
    const g = fixture({ lager: [] });
    const r = automatischAusruesten(g, "T-H1", { env: REGEL_ENV });
    expect(r.ok).toBe(false);
  });

  it("KI-Runde: nach einem vollstaendig gebuchten Spieltag rüstet die KI mit derselben Funktion aus; mitten im Spieltag nicht", () => {
    const g = fixture({ lager: [BAER, PFAU] });
    const aus = kiAusruestungsRunde(g, "T-H1", REGEL_AN, false, { ausruesten: false });
    expect(leseTeam(aus, "T-H1").belegung ?? {}).toEqual({});
    const an = kiAusruestungsRunde(g, "T-H1", REGEL_AN, false, { ausruesten: true });
    expect(Object.keys(leseTeam(an, "T-H1").belegung ?? {}).length).toBeGreaterThan(0);
  });

  it("Aktion 'auto_ausruesten' laeuft ueber denselben Weg wie die KI", () => {
    const g = fixture({ lager: [BAER, PFAU] });
    const r = wendeAusruestungAktionAn(g, "T-H1", { aktion: "auto_ausruesten" }, REGEL_ENV);
    expect(r.ok).toBe(true);
    const ki = automatischAusruesten(g, "T-H1", { env: REGEL_ENV });
    expect(ki.ok && JSON.stringify(leseTeam(ki.gameState, "T-H1").belegung)).toBe(JSON.stringify(leseTeam(r.gameState, "T-H1").belegung));
  });
});

describe("Spieltag mit Ergebnissen: IDS und Hilfe bleiben benutzbar", () => {
  it("die Hilfsfunktionen des Phase-1a-Gerueats laufen weiter", () => {
    expect(IDS).toHaveLength(4);
    expect(mitSpieltag(fixture(), "s1-md-1", { "T-H1": [1, 1] }).seasonState.matchdayResults).toHaveLength(1);
  });
});
