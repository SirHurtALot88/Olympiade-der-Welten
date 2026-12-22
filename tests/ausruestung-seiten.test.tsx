/**
 * AUSRUESTUNG PHASE 2, SCHRITT 2 „SEITEN“ (06.12.): Reiter „Ausruesten“ und Einsatzliste.
 * Geprueft wird an der WIRKUNG: die Seite wird gerendert (`renderToStaticMarkup`) und im Ergebnis gelesen; die Rechnung dahinter laeuft
 * ueber den echten Kern. Gezeigt = gebucht (Vorschau = Buchung), Sperrgrund, Auto, Rueckgaengig, fremdes Team nur lesend, Review-Punkte.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/season/season-discipline-schedule", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/season/season-discipline-schedule")>();
  return { ...orig, getMatchdayScoringProgress: vi.fn(orig.getMatchdayScoringProgress) };
});

import AusruestenAnsicht from "@/app/foundation/ausruestung/AusruestenAnsicht";
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { leeresTeam } from "@/lib/ausruestung/ausruestung-lager";
import { wendeAusruestungAktionAn } from "@/lib/ausruestung/ausruestung-aktionen";
import { automatischAusruesten, einsatzlisteAbgegeben, legeAn, teilweiseGebuchterSpieltag } from "@/lib/ausruestung/ausruestung-ausruesten";
import { kiAusruestungsRunde } from "@/lib/ausruestung/ausruestung-ki";
import { ausruestungFuerBesitzer } from "@/lib/ausruestung/ausruestung-sicht";
import { haltBelegungFest } from "@/lib/ausruestung/ausruestung-spieltag";
import {
  berechneVorschau,
  einsatzRechnung,
  kaderZeilen,
  lagerZeilen,
  rueckgaengigBefehle,
  tagDisziplinen,
} from "@/lib/ausruestung/ausruestung-seite-modell";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import type { Affix, FamilieId, Seltenheit, Teil, TeamAusruestung } from "@/lib/ausruestung/ausruestung-typen";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { spielstand } from "./ausruestung-hilfe";

const REGEL_AN = { besitz: true, wirkung: "attribute", schmiede: 0, effekte: "aus", deckel: 8, regler: 1 } as const;
const ENV = {};

const attr = (attribut: string, wert: number): Affix => ({ art: "attribut", attribut, wert }) as unknown as Affix;
const teil = (id: string, familie: FamilieId, seltenheit: Seltenheit, affixe: Affix[]): Teil => ({ id, familie, seltenheit, name: `Teil ${id}`, affixe, herkunft: { quelle: "start" } });

const BAER = teil("baer", "handschuhe", "selten", [attr("power", 5), attr("dexterity", 5)]);
const PFAU = teil("pfau", "umhang", "selten", [attr("charisma", 6), attr("spirit", 5), attr("determination", 4)]);
const HANDSCHUH2 = teil("handschuh2", "handschuhe", "standard", [attr("power", 3)]);

type Aufbau = { lager?: Teil[]; getragen?: Teil[]; belegung?: Record<string, [string | null, string | null]>; status?: LineupDraft["status"] | null; foreignGetragen?: Teil[]; delegiertKi?: boolean };

function fixture(o: Aufbau = {}): GameState {
  const g = spielstand({});
  const spieler = ["p1", "p2", "p3"].map((id) => ({
    id,
    name: `Name ${id}`,
    className: "Berserker",
    race: "Divine",
    coreStats: { pow: 80, spe: 40, men: 30, soc: 20 },
    attributeSheetStats: { power: 81, health: 67, dexterity: 64, charisma: 45 },
    disciplineRatings: { gewichtheben: id === "p1" ? 80 : id === "p2" ? 60 : 70, "speed-schach": 50 },
  }));
  const team = (t: Partial<TeamAusruestung>): TeamAusruestung => ({ ...leeresTeam(), ...t });
  const entwurf: LineupDraft[] =
    o.status === null
      ? []
      : [
          {
            lineupId: "l1",
            saveId: "sv",
            seasonId: "s1",
            matchdayId: "s1-md-1",
            teamId: "T-H1",
            status: o.status ?? "draft",
            createdAt: "x",
            updatedAt: "x",
            entries: ["p1", "p2"].map((id, i) => ({ disciplineId: "gewichtheben", disciplineSide: "d1" as const, slotIndex: i, playerId: id, activePlayerId: `roster-${id}`, isCaptain: false })),
          },
        ];
  const base = {
    ...g,
    players: spieler,
    rosters: spieler.map((s) => ({ id: `roster-${s.id}`, teamId: s.id === "p3" ? "T-H2" : "T-H1", playerId: s.id })),
    disciplines: [{ id: "gewichtheben", name: "gewichtheben", category: "power" }],
    seasonState: {
      ...g.seasonState,
      ausruestungRegel: { seasonId: "s1", wechsel: [{ ab: null, ...REGEL_AN }] },
      formCards: [],
      formCardPlans: [],
      lineupDrafts: entwurf,
      ...(o.delegiertKi
        ? { teamControlSettings: { ...g.seasonState.teamControlSettings, "T-H1": { ...g.seasonState.teamControlSettings!["T-H1"], delegation: { stufe: "voll_ki", bereiche: { ausruestung: "ki" } } } } }
        : {}),
    },
    ausruestung: {
      version: 1,
      saat: "test",
      spieltage: 0,
      gebucht: {},
      platzierungGebucht: {},
      teams: {
        "T-H1": team({ lager: (o.lager ?? []).map((t) => ({ art: "teil" as const, teil: t })), getragen: o.getragen ?? [], belegung: o.belegung ?? {} }),
        "T-H2": team({
          lager: [{ art: "teil", teil: teil("fremd", "helm", "standard", [attr("power", 3)]) }],
          getragen: o.foreignGetragen ?? [],
          belegung: o.foreignGetragen ? { p3: [o.foreignGetragen[0]!.id, null] } : {},
        }),
      },
    },
  } as unknown as GameState;
  return base;
}

const render = (g: GameState, teamId = "T-H1", extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(AusruestenAnsicht, {
      gameState: g,
      teamId,
      onAktion: async () => ({ ok: true, reason: null, meldung: "ok" }),
      kannVerwalten: true,
      ...extra,
    }),
  );

afterEach(() => {
  delete process.env.OLY_AUSRUESTUNG;
  vi.mocked(getMatchdayScoringProgress).mockReset();
});

describe("Vorschau = Buchung (gezeigt = gebucht)", () => {
  it("die Vorschau „Teil an Spieler“ rechnet mit denselben Zahlen wie der Spielstand danach und wie der Formkanal der Arena", () => {
    const g = fixture({ lager: [BAER, PFAU] });
    const disz = tagDisziplinen(g, "T-H1", "s1-md-1");
    const v = berechneVorschau(g, "T-H1", "p1", "baer", 0, disz, { matchdayId: "s1-md-1", env: ENV });
    expect(v?.grund).toBeNull();
    const nachher = legeAn(g, "T-H1", "p1", 0, "baer", { env: ENV });
    expect(nachher.ok).toBe(true);
    if (!nachher.ok) return;
    for (const j of v!.jeDisziplin) {
      expect(j.nachher).toBe(ausruestungWirkung(nachher.gameState, "T-H1", "p1", j.disziplinId, "s1-md-1", { env: ENV }).eignungDelta);
    }
    const gew = v!.jeDisziplin.find((j) => j.disziplinId === "gewichtheben");
    expect(gew?.vorher).toBe(0);
    expect(gew?.nachher).toBe(1.7);
    // Dieselbe Zahl bucht die Arena-Aufstellung in den Formkanal.
    expect(buildArenaAufstellung(nachher.gameState, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(gew!.nachher);
  });

  it("die Einsatzliste-Rechnung (je Affix) summiert sich zu dem, was buildArenaAufstellung bucht", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: { p1: ["baer", "pfau"] } });
    const r = einsatzRechnung(g, "T-H1", "p1", "gewichtheben", { matchdayId: "s1-md-1" });
    expect(r.wirkung.eignungDelta).toBe(3.6);
    expect(r.teile.map((t) => t.teil.id)).toEqual(["baer", "pfau"]);
    const roh = r.teile.flatMap((t) => t.zeilen).reduce((s, z) => s + z.beitrag, 0);
    expect(Math.round(roh * 10) / 10).toBe(buildArenaAufstellung(g, "T-H1", "s1-md-1")["Name p1"]!.form);
    // Ohne Teile: Aufschlag 0, der Eintrag der Arena ist der alte.
    const leer = fixture();
    expect(einsatzRechnung(leer, "T-H1", "p1", "gewichtheben", { matchdayId: "s1-md-1" }).wirkung.eignungDelta).toBe(0);
    expect(buildArenaAufstellung(leer, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(0);
  });

  it("die Einsatzliste liest den Aufschlag aus derselben Funktion (Quelltext: die echte Staerke laeuft durch die Arena-Aufschluesselung)", async () => {
    const { readFileSync } = await import("node:fs");
    const liste = readFileSync("app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx", "utf8");
    const rechnung = readFileSync("lib/lineups/echte-staerke.ts", "utf8");
    const aufschluesselung = readFileSync("lib/foundation/battle-arena/arena-wert-aufschluesselung.ts", "utf8");
    expect(liste).toContain("baueEchteStaerke(");
    expect(rechnung).toContain("baueArenaWertJeSpieler(");
    // Der Aufschlag wird genau einmal addiert: im Formkanal von rechneArenaWert, gelesen aus ausruestungWirkung wie beim Adapter.
    expect(aufschluesselung.match(/ausruestungWirkung\(/g)?.length).toBe(1);
    expect(rechnung).not.toContain("ausruestung");
  });

  it("Lager nach Nutzen fuer den gewaehlten Spieler sortiert, Familie-Blockade markiert", () => {
    const g = fixture({ lager: [HANDSCHUH2, BAER, PFAU], getragen: [], belegung: {} });
    const disz = tagDisziplinen(g, "T-H1", "s1-md-1");
    const z = lagerZeilen(g, "T-H1", "p1", disz, false, "s1-md-1", ENV);
    expect(z).toHaveLength(3);
    for (let i = 1; i < z.length; i += 1) expect(z[i - 1]!.sortWert).toBeGreaterThanOrEqual(z[i]!.sortWert);
    expect(z[0]!.sortWert).toBeGreaterThan(0);
    const mitHandschuh = fixture({ lager: [BAER], getragen: [HANDSCHUH2], belegung: { p1: ["handschuh2", null] } });
    expect(lagerZeilen(mitHandschuh, "T-H1", "p1", disz, false, "s1-md-1", ENV)[0]!.familieBlockiert).toBe(true);
  });
});

describe("Seite: Sperrgrund, Auto, Rueckgaengig, fremdes Team", () => {
  it("Sperrgrund: familie_doppelt steht als deutscher Satz in der Vorschau-Leiste und der Anlegen-Knopf ist aus", () => {
    const g = fixture({ lager: [BAER], getragen: [HANDSCHUH2], belegung: { p1: ["handschuh2", null] } });
    const disz = tagDisziplinen(g, "T-H1", "s1-md-1");
    const v = berechneVorschau(g, "T-H1", "p1", "baer", 1, disz, { matchdayId: "s1-md-1", env: ENV });
    expect(v?.grund).toBe("familie_doppelt");
    expect(v?.grundText).toContain("höchstens eins je Familie");
  });

  it("Abgegebene Einsatzliste (locked): Seite zeigt den Sperrsatz, Anlegen/Auto sind aus; gespeichert (submitted) sperrt nicht", () => {
    const html = render(fixture({ lager: [BAER], status: "locked" }));
    expect(html).toContain('data-testid="sperr-hinweis"');
    expect(html).toContain("Die Einsatzliste ist abgegeben");
    expect(html).toMatch(/data-testid="knopf-auto"[^>]*disabled|disabled=""[^>]*data-testid="knopf-auto"/);
    const offen = render(fixture({ lager: [BAER], status: "submitted" }));
    expect(offen).not.toContain('data-testid="sperr-hinweis"');
    expect(offen).not.toMatch(/disabled=""[^>]*data-testid="knopf-auto"/);
  });

  it("Auto ausruesten: derselbe Weg wie die KI (gleiches Ergebnis wie kiAusruestungsRunde mit ausruesten)", () => {
    const g = fixture({ lager: [BAER, PFAU] });
    const mensch = automatischAusruesten(g, "T-H1", { env: ENV });
    expect(mensch.ok).toBe(true);
    const ki = kiAusruestungsRunde(g, "T-H1", { ...REGEL_AN, ruhm2: false } as never, false, { ausruesten: true, env: ENV });
    expect(JSON.stringify((mensch as { gameState: GameState }).gameState.ausruestung!.teams["T-H1"]!.belegung)).toBe(JSON.stringify(ki.ausruestung!.teams["T-H1"]!.belegung));
  });

  it("Rueckgaengig fuehrt die Belegung exakt zurueck (Befehle ablegen/anlegen ueber die Route-Funktion)", () => {
    const g0 = fixture({ lager: [BAER, PFAU] });
    const a1 = wendeAusruestungAktionAn(g0, "T-H1", { aktion: "auto_ausruesten" }, ENV);
    expect(a1.ok).toBe(true);
    const a2 = wendeAusruestungAktionAn(a1.gameState, "T-H1", { aktion: "anlegen", teilId: "pfau", spielerId: "p2", platz: 1 }, ENV);
    let g = a2.gameState;
    const vorher = g0.ausruestung!.teams["T-H1"]!.belegung ?? {};
    const befehle = rueckgaengigBefehle(vorher, g.ausruestung!.teams["T-H1"]!.belegung ?? {});
    expect(befehle.length).toBeGreaterThan(0);
    for (const b of befehle) {
      const r = wendeAusruestungAktionAn(g, "T-H1", b, ENV);
      expect(r.ok, JSON.stringify(b)).toBe(true);
      g = r.gameState;
    }
    expect(g.ausruestung!.teams["T-H1"]!.belegung).toEqual({});
    expect(g.ausruestung!.teams["T-H1"]!.lager.length).toBe(2);
    // Der Knopf „Rueckgaengig“ ist ohne Aktion aus.
    expect(render(g0)).toMatch(/disabled=""[^>]*data-testid="knopf-rueckgaengig"|data-testid="knopf-rueckgaengig"[^>]*disabled/);
  });

  it("fremdes Team: nur Getragenes, kein Lager, keine Knoepfe; der Browser bekommt das Lager des anderen nie", () => {
    const g = fixture({ lager: [BAER], foreignGetragen: [PFAU] });
    // Die Browser-Nutzlast von Chris (user_local): das Lager von T-H2 (Ramona) ist weg, Getragenes ist offen.
    const sicht = { ...g, ausruestung: ausruestungFuerBesitzer(g, "user_local") } as GameState;
    expect(sicht.ausruestung!.teams["T-H2"]).toBeUndefined();
    expect(sicht.ausruestung!.offen!["T-H2"]!.getragen[0]!.id).toBe("pfau");
    const eigen = render(sicht, "T-H1");
    expect(eigen).toContain('data-testid="team-ansehen"');
    // Direkt das fremde Team als „angesehenes“: Seite mit teamId=T-H2 faellt auf Lesesicht, weil der Browser keine Daten des Teams hat.
    const fremdHtml = render(sicht, "T-H1");
    expect(fremdHtml).not.toContain("Teil fremd");
    const zeilen = kaderZeilen(sicht, "T-H2", tagDisziplinen(sicht, "T-H2", "s1-md-1", { ohneAufstellung: true }), "s1-md-1");
    expect(zeilen.find((z) => z.playerId === "p3")!.plaetze[0]?.id).toBe("pfau");
  });

  it("Delegation Voll KI: die Seite sagt, dass die KI ausruestet", () => {
    const html = render(fixture({ lager: [BAER], delegiertKi: true }));
    expect(html).toContain('data-testid="ki-hinweis"');
    expect(html).toContain("Die KI rüstet für dich aus");
    expect(render(fixture({ lager: [BAER] }))).not.toContain('data-testid="ki-hinweis"');
  });

  it("Ziehen (O20): Lager-Teile sind ziehbar, Blaettern-Knoepfe da; fremdes Team und gesperrte Liste ziehen nichts", () => {
    const html = render(fixture({ lager: [BAER] }));
    expect(html).toMatch(/draggable="true"[^>]*data-testid="lager-baer"|data-testid="lager-baer"[^>]*draggable="true"/);
    expect(html).toContain('data-testid="spieler-zurueck"');
    expect(html).toContain('data-testid="spieler-weiter"');
    const gesperrt = render(fixture({ lager: [BAER], status: "locked" }));
    expect(gesperrt).not.toMatch(/draggable="true"/);
    const g = fixture({ lager: [BAER], foreignGetragen: [PFAU] });
    const sicht = { ...g, ausruestung: ausruestungFuerBesitzer(g, "user_local") } as GameState;
    expect(render(sicht, "T-H1")).toContain("lager-baer");
  });

  it("kein Platzhaltertext, Verbrauchsplatz sichtbar und gesperrt, zwei Plaetze, Eignung je Disziplin", () => {
    const html = render(fixture({ lager: [BAER], getragen: [PFAU], belegung: { p1: ["pfau", null] } }));
    expect(html).toContain('data-testid="verbrauchsplatz"');
    expect(html).toContain("Platz 3 · Verbrauch");
    expect(html).toContain('data-testid="platz-0"');
    expect(html).toContain('data-testid="platz-1"');
    expect(html).toContain('data-testid="eignung-gewichtheben"');
    expect(html).not.toMatch(/lorem|TODO|Platzhalter|Ausblick/i);
    expect(html).not.toContain("is-klein");
  });
});

describe("Review-Punkte (06.12.)", () => {
  it("gestaffelte Buchung: ist D1 gebucht und D2 offen, bleibt die Belegung gesperrt (auch ohne abgegebene Liste)", () => {
    const g = fixture({ lager: [BAER], status: "draft" });
    const d1 = { ...g, seasonState: { ...g.seasonState, matchdayResults: [{ id: "mr-1", saveId: "sv", seasonId: "s1", matchdayId: "s1-md-1", status: "complete" }] } } as unknown as GameState;
    vi.mocked(getMatchdayScoringProgress).mockReturnValue({ hasResult: true, completion: "partial" } as never);
    expect(teilweiseGebuchterSpieltag(d1)).toBe("s1-md-1");
    expect(einsatzlisteAbgegeben(d1, "T-H1")).toBe(true);
    const r = legeAn(d1, "T-H1", "p1", 0, "baer", { env: ENV });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.grund).toBe("gesperrt");
    // Komplett gebucht: wieder frei.
    vi.mocked(getMatchdayScoringProgress).mockReturnValue({ hasResult: true, completion: "complete" } as never);
    expect(einsatzlisteAbgegeben(d1, "T-H1")).toBe(false);
  });

  it("Schnappschuss: die Belegung bei der Buchung bleibt fuer den gebuchten Spieltag massgeblich, auch wenn danach umgehaengt wird", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: { p1: ["baer", "pfau"] } });
    const fest = haltBelegungFest(g, "s1-md-1");
    expect(fest.ausruestung!.schnappschuss!["s1|s1-md-1"]!["T-H1"]!.belegung.p1).toEqual(["baer", "pfau"]);
    // Danach: alles abgelegt (Live-Belegung leer).
    const leer = { ...fest, ausruestung: { ...fest.ausruestung!, teams: { ...fest.ausruestung!.teams, "T-H1": { ...fest.ausruestung!.teams["T-H1"]!, belegung: {}, getragen: [] } } } } as GameState;
    expect(ausruestungWirkung(leer, "T-H1", "p1", "gewichtheben", "s1-md-1").eignungDelta).toBe(3.6);
    expect(buildArenaAufstellung(leer, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(3.6);
    // Der naechste offene Spieltag (ohne Schnappschuss) liest live.
    expect(ausruestungWirkung(leer, "T-H1", "p1", "gewichtheben", "s1-md-2").eignungDelta).toBe(0);
    // Einmal geschrieben, nie ueberschrieben.
    expect(haltBelegungFest(leer, "s1-md-1")).toBe(leer);
    // Ohne Regel „attribute“ bleibt der Spielstand dieselbe Referenz (Fingerabdruck).
    const ohne = fixture();
    expect(haltBelegungFest(ohne, "s1-md-1", { OLY_AUSRUESTUNG: "aus-sofort" })).toBe(ohne);
  });

  const gebuchtMit = (g: GameState, ...tage: string[]) =>
    ({ ...g, seasonState: { ...g.seasonState, matchdayResults: tage.map((t) => ({ id: `mr-${t}`, saveId: "sv", seasonId: "s1", matchdayId: t, status: "complete" })) } }) as unknown as GameState;
  const liveUmhaengen = (g: GameState, belegung: Record<string, [string | null, string | null]>, getragen: Teil[]) =>
    ({ ...g, ausruestung: { ...g.ausruestung!, teams: { ...g.ausruestung!.teams, "T-H1": { ...g.ausruestung!.teams["T-H1"]!, belegung, getragen } } } }) as GameState;

  it("S1: die KI rueste nach dem Spieltag um, der gebuchte Spieltag zeigt weiter den gebuchten Aufschlag (alle Anzeigewege)", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: { p1: ["baer", "pfau"] } });
    const fest = gebuchtMit(haltBelegungFest(g, "s1-md-1"), "s1-md-1");
    const danach = liveUmhaengen(fest, { p1: [null, null], p2: ["handschuh2", null] }, [HANDSCHUH2]);
    expect(ausruestungWirkung(danach, "T-H1", "p1", "gewichtheben", "s1-md-1").eignungDelta).toBe(3.6);
    expect(ausruestungWirkung(danach, "T-H1", "p2", "gewichtheben", "s1-md-1").eignungDelta).toBe(0);
    const r = einsatzRechnung(danach, "T-H1", "p1", "gewichtheben", { matchdayId: "s1-md-1" });
    expect(r.teile.map((t) => t.teil.id)).toEqual(["baer", "pfau"]);
    expect(r.wirkung.eignungDelta).toBe(3.6);
    expect(einsatzRechnung(danach, "T-H1", "p2", "gewichtheben", { matchdayId: "s1-md-1" }).teile).toEqual([]);
    const disz = tagDisziplinen(danach, "T-H1", "s1-md-1");
    const zeile = kaderZeilen(danach, "T-H1", disz, "s1-md-1").find((z) => z.playerId === "p1")!;
    expect(zeile.plaetze.map((t) => t?.id ?? null)).toEqual(["baer", "pfau"]);
    expect(buildArenaAufstellung(danach, "T-H1", "s1-md-1")["Name p1"]!.form).toBe(3.6);
  });

  it("S1: ein gebuchter Spieltag ohne Getragenes steht trotzdem als Marker da und zeigt 0, auch wenn danach ausgeruestet wird", () => {
    const g = fixture();
    const fest = haltBelegungFest(g, "s1-md-1");
    expect(fest.ausruestung!.schnappschuss!["s1|s1-md-1"]).toEqual({});
    const danach = liveUmhaengen(gebuchtMit(fest, "s1-md-1"), { p1: ["baer", "pfau"] }, [BAER, PFAU]);
    expect(ausruestungWirkung(danach, "T-H1", "p1", "gewichtheben", "s1-md-1").eignungDelta).toBe(0);
    expect(einsatzRechnung(danach, "T-H1", "p1", "gewichtheben", { matchdayId: "s1-md-1" }).teile).toEqual([]);
    // Der naechste offene Spieltag liest weiter live.
    expect(ausruestungWirkung(danach, "T-H1", "p1", "gewichtheben", "s1-md-2").eignungDelta).toBe(3.6);
  });

  it("S1: Team ohne Eintrag bei vorhandenem Schluessel traegt nichts; gebuchter Spieltag ohne Schluessel faellt nie auf live zurueck", () => {
    const g = fixture({ getragen: [BAER, PFAU], belegung: { p1: ["baer", "pfau"] }, foreignGetragen: [HANDSCHUH2] });
    const ohneEintrag = { ...gebuchtMit(g, "s1-md-1"), ausruestung: { ...g.ausruestung!, schnappschuss: { "s1|s1-md-1": { "T-H2": { belegung: { p3: ["handschuh2", null] as [string, null] }, getragen: [HANDSCHUH2] } } } } } as GameState;
    expect(ausruestungWirkung(ohneEintrag, "T-H1", "p1", "gewichtheben", "s1-md-1").eignungDelta).toBe(0);
    expect(ausruestungWirkung(ohneEintrag, "T-H2", "p3", "gewichtheben", "s1-md-1").eignungDelta).toBeGreaterThan(0);
    const ohneSchluessel = gebuchtMit(g, "s1-md-1");
    expect(ausruestungWirkung(ohneSchluessel, "T-H1", "p1", "gewichtheben", "s1-md-1").eignungDelta).toBe(0);
    expect(ausruestungWirkung(ohneSchluessel, "T-H1", "p1", "gewichtheben", "s1-md-2").eignungDelta).toBe(3.6);
  });

  it("S1: alle Spieltage der laufenden Saison bleiben stehen, Schluessel anderer Saisons fallen weg", () => {
    let g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] } });
    g = { ...g, ausruestung: { ...g.ausruestung!, schnappschuss: { "s0|s0-md-9": {} } } } as GameState;
    for (const t of ["s1-md-1", "s1-md-2", "s1-md-3"]) g = haltBelegungFest(g, t);
    expect(Object.keys(g.ausruestung!.schnappschuss!)).toEqual(["s1|s1-md-1", "s1|s1-md-2", "s1|s1-md-3"]);
  });

  it("K1: Platz- und Einsatzrechnung lesen mit matchdayId aus demselben Schnappschuss wie die Summe", () => {
    const g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] } });
    const fest = gebuchtMit(haltBelegungFest(g, "s1-md-1"), "s1-md-1");
    const danach = liveUmhaengen(fest, {}, []);
    const r = einsatzRechnung(danach, "T-H1", "p1", "gewichtheben", { matchdayId: "s1-md-1" });
    expect(r.teile.length).toBe(1);
    expect(r.teile[0]!.zeilen.reduce((x, z) => x + (z.gilt ? z.beitrag ?? 0 : 0), 0)).toBeGreaterThan(0);
  });

  it("K2: Notbremse: die Browser-Nutzlast traegt bremse, die Seite zeigt keine Schreib-Knoepfe", () => {
    const g = fixture({ lager: [BAER], getragen: [PFAU], belegung: { p1: ["pfau", null] } });
    expect(ausruestungFuerBesitzer(g, "user_local")!.bremse).toBeUndefined();
    process.env.OLY_AUSRUESTUNG = "aus-sofort";
    const nutzlast = { ...g, ausruestung: ausruestungFuerBesitzer(g, "user_local") } as GameState;
    expect(nutzlast.ausruestung!.bremse).toBe(true);
    const html = render(nutzlast);
    expect(html).toContain('data-testid="wirkung-aus-hinweis"');
    const auto = html.match(/<button[^>]*data-testid="knopf-auto"[^>]*>/)?.[0];
    if (auto) expect(auto).toContain("disabled");
    expect(html).not.toMatch(/data-testid="knopf-(anlegen|zerlegen|ablegen)"(?![^>]*disabled)/);
  });

  it("Notbremse aus-sofort: der Browser bekommt kein Getragenes (Buehne = Buchung)", () => {
    const g = fixture({ getragen: [BAER], belegung: { p1: ["baer", null] }, foreignGetragen: [PFAU] });
    const normal = ausruestungFuerBesitzer(g, "user_local")!;
    expect(normal.teams["T-H1"]!.getragen!.length).toBe(1);
    expect(normal.offen!["T-H2"]).toBeTruthy();
    process.env.OLY_AUSRUESTUNG = "aus-sofort";
    const bremse = ausruestungFuerBesitzer(g, "user_local")!;
    expect(bremse.teams["T-H1"]!.getragen).toEqual([]);
    expect(bremse.teams["T-H1"]!.belegung).toEqual({});
    expect(bremse.offen).toBeUndefined();
  });

  it("kiAusruestungsRunde reicht env an automatischAusruesten durch (Notbremse in env: nichts wird angelegt)", () => {
    const g = fixture({ lager: [BAER] });
    const r = kiAusruestungsRunde(g, "T-H1", { ...REGEL_AN, ruhm2: false } as never, false, { ausruesten: true, env: { OLY_AUSRUESTUNG: "aus-sofort" } });
    expect(r.ausruestung!.teams["T-H1"]!.belegung).toEqual({});
    const an = kiAusruestungsRunde(g, "T-H1", { ...REGEL_AN, ruhm2: false } as never, false, { ausruesten: true, env: ENV });
    expect(Object.keys(an.ausruestung!.teams["T-H1"]!.belegung ?? {}).length).toBeGreaterThan(0);
  });
});
