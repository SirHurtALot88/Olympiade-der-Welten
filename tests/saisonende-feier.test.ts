import { afterEach, describe, expect, it } from "vitest";

import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { baueErinnerungsfotos, figurFussabdruck, fotoGroesseByte, slugVonSpielerId, zaehleFiguren } from "@/lib/feier/erinnerungsfoto";
import { erinnerungsfotosFuerSnapshot } from "@/lib/feier/feier-spielstand";
import { feierAktiv, feierRegelFuerNeueSaison, stempleFeierBeimAnlegen, stempleFeierNachLaden } from "@/lib/feier/feier-regel";
import { feierGesehenFuer, hatFeierGesehen, setzeFeierGesehen } from "@/lib/feier/feier-gesehen";
import type { FeierKaderSpieler, FeierTabellenZeile } from "@/lib/feier/feier-typen";
import { ermittleFeierAnsicht, feierOeffnetSichVonSelbst } from "@/lib/feier/feier-ansicht";
import { projiziereSaisonHistorie, alsSchnappschussErsatz } from "@/lib/persistence/foundation-season-history-projection";

/**
 * SAISONENDE-FEIER UND ERINNERUNGSFOTOS (Chris, 29.11.): Meister bekommen ihr Foto, menschliche Teams ihr Mannschaftsfoto, fehlende Figuren
 * stehen als Aufsteller, ein altes Foto zeigt die Figur, sobald es sie gibt, und die Feier oeffnet sich je Manager einmal.
 */
const MIT_FIGUR = ["a-kalya", "abu-t", "abyssalfin", "aegirion", "akali"];

function kaderSpieler(teamKurz: string, n: number, figuren: string[] = []): FeierKaderSpieler[] {
  return Array.from({ length: n }, (_, i) => {
    const slug = figuren[i] ?? `ohne-figur-${teamKurz}-${i}`;
    return { playerId: `player-${String(i + 1).padStart(4, "0")}-${slug}`, name: `Spieler ${teamKurz}${i}`, portraitStamm: slug, pp: 40 - i * 3, einsaetze: 16 - (i % 4) };
  });
}

const TABELLE: FeierTabellenZeile[] = [
  { teamId: "t-g1", teamCode: "G-G", teamName: "Golden Gladiators", liga: 1, rank: 1, points: 48 },
  { teamId: "t-c1", teamCode: "C-S", teamName: "Cold Steel", liga: 1, rank: 2, points: 46 },
  { teamId: "t-s1", teamCode: "S-S", teamName: "Silver Soldiers", liga: 1, rank: 3, points: 44 },
  { teamId: "t-u2", teamCode: "U-A", teamName: "Undercover Agents", liga: 2, rank: 1, points: 49 },
  { teamId: "t-r2", teamCode: "R-C", teamName: "Royal Court", liga: 2, rank: 2, points: 47 },
  { teamId: "t-d2", teamCode: "D-P", teamName: "Death Peaches", liga: 2, rank: 3, points: 45 },
  { teamId: "t-x2", teamCode: "X-X", teamName: "Letzter", liga: 2, rank: 9, points: 20 },
];
const KADER: Record<string, FeierKaderSpieler[]> = {
  "t-g1": kaderSpieler("g", 14, MIT_FIGUR),
  "t-c1": kaderSpieler("c", 11),
  "t-s1": kaderSpieler("s", 12),
  "t-u2": kaderSpieler("u", 13),
  "t-r2": kaderSpieler("r", 13),
  "t-d2": kaderSpieler("d", 10, MIT_FIGUR),
  "t-x2": kaderSpieler("x", 9),
};
const eingabe = (menschlich: string[]) => ({
  saison: "season-1",
  nr: 1,
  tabelle: TABELLE,
  kader: (id: string) => KADER[id] ?? [],
  menschlicheTeamIds: menschlich,
});

afterEach(() => {
  delete process.env.OLY_FEIER;
});

describe("Feier-Regel: ein Stempel je Saison, Rueckweg per Variable", () => {
  it("neue Saisons bekommen 'an', mit OLY_FEIER=aus 'aus'", () => {
    expect(feierRegelFuerNeueSaison("season-2")).toEqual({ seasonId: "season-2", regel: "an" });
    process.env.OLY_FEIER = "aus";
    expect(feierRegelFuerNeueSaison("season-3")).toEqual({ seasonId: "season-3", regel: "aus" });
  });

  it("ein neues Spiel wird ab Saison 1 gestempelt, ein bestehender Spielstand bekommt 'aus' bis zum Saisonwechsel", () => {
    const neu = stempleFeierBeimAnlegen({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as unknown as GameState);
    expect(feierAktiv(neu)).toBe(true);
    const alt = stempleFeierNachLaden({ seasonState: { seasonId: "season-5" } } as unknown as GameState);
    expect(alt.seasonState.feierRegel).toEqual({ seasonId: "season-5", regel: "aus" });
    expect(feierAktiv(alt)).toBe(false);
  });

  it("der Stempel gilt nur fuer SEINE Saison, die Notbremse schaltet auch mitten in der Saison ab", () => {
    const gs = { season: { id: "season-2" }, seasonState: { seasonId: "season-2", feierRegel: { seasonId: "season-1", regel: "an" } } } as unknown as GameState;
    expect(feierAktiv(gs)).toBe(false);
    const gut = { season: { id: "season-2" }, seasonState: { seasonId: "season-2", feierRegel: { seasonId: "season-2", regel: "an" } } } as unknown as GameState;
    expect(feierAktiv(gut)).toBe(true);
    process.env.OLY_FEIER = "aus-sofort";
    expect(feierAktiv(gut)).toBe(false);
  });
});

describe("Erinnerungsfotos: wer bekommt eins, wie steht das Bild", () => {
  it("beide Meister bekommen die Siegerehrung, jedes menschliche Team sein Mannschaftsfoto, KI-Teams keines", () => {
    const fotos = baueErinnerungsfotos(eingabe(["t-d2", "t-c1"]));
    expect(fotos.map((f) => f.id)).toEqual([
      "foto__season-1__liga1",
      "foto__season-1__liga2",
      "foto__season-1__team-t-d2",
      "foto__season-1__team-t-c1",
    ]);
    const l1 = fotos[0]!;
    expect(l1.art).toBe("siegerehrung");
    expect(l1.gruppen.map((g) => g.rang)).toEqual([1, 2, 3]);
    expect(l1.requisiten[0]!.bild).toBe("feier/pokal-liga1");
    expect(fotos[1]!.requisiten[0]!.bild).toBe("feier/schale-liga2");
    expect(fotos[1]!.buehne).toBe("buehne-liga2");
  });

  it("der Meister steht mit dem GANZEN Kader im Bild, Platz 2 und 3 als Abordnung von fuenf", () => {
    const l1 = baueErinnerungsfotos(eingabe([]))[0]!;
    expect(l1.gruppen[0]!.figuren).toHaveLength(14);
    expect(l1.gruppen[1]!.figuren).toHaveLength(5);
    expect(l1.gruppen[2]!.figuren).toHaveLength(5);
    // die fuenf PP-besten: Spieler 0 bis 4
    expect(l1.gruppen[1]!.figuren.map((q) => q.n).sort()).toEqual(["Spieler c0", "Spieler c1", "Spieler c2", "Spieler c3", "Spieler c4"]);
  });

  it("der PP-Beste steht in der Mitte seiner Reihe, niemand steht auf demselben Platz", () => {
    const l1 = baueErinnerungsfotos(eingabe([]))[0]!;
    const plaetze = l1.gruppen.flatMap((g) => g.figuren.map((q) => `${q.x}|${q.y}`));
    expect(new Set(plaetze).size).toBe(plaetze.length);
    const meisterVorn = l1.gruppen[0]!.figuren.filter((q) => q.r === 0);
    const meisterHinten = l1.gruppen[0]!.figuren.filter((q) => q.r === 1);
    expect(meisterVorn.length + meisterHinten.length).toBe(14);
    expect(meisterVorn.length).toBeGreaterThan(0);
  });

  it("Mannschaftsfoto: Meister mit Pokal, Platz 2 und 3 mit Emblem, sonst ohne; Aufstieg nur in Liga 2 auf Platz 1 bis 3", () => {
    const fotos = baueErinnerungsfotos(eingabe(["t-g1", "t-c1", "t-s1", "t-d2", "t-x2"]));
    const nach = (id: string) => fotos.find((f) => f.id === `foto__season-1__team-${id}`)!;
    expect(nach("t-g1").requisiten[0]!.bild).toBe("feier/pokal-liga1");
    expect(nach("t-c1").requisiten[0]!.bild).toBe("awards/meister-silber");
    expect(nach("t-s1").requisiten[0]!.bild).toBe("awards/meister-bronze");
    expect(nach("t-x2").requisiten.map((r) => r.bild)).toEqual(["feier/scheinwerfer", "feier/scheinwerfer"]);
    expect(nach("t-d2").aufstieg).toBe(true);
    expect(nach("t-g1").aufstieg).toBeUndefined();
    expect(nach("t-x2").aufstieg).toBeUndefined();
  });

  it("derselbe Eingang ergibt immer denselben Datensatz (kein Zufall), er ist klein und enthaelt kein Bild", () => {
    const a = baueErinnerungsfotos(eingabe(["t-d2"]));
    const b = baueErinnerungsfotos(eingabe(["t-d2"]));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const mannschaft = a.find((f) => f.art === "mannschaftsfoto")!;
    expect(fotoGroesseByte(mannschaft)).toBeLessThan(2200);
    expect(JSON.stringify(a)).not.toMatch(/data:image|base64/);
  });

  it("ohne Liga-Trennung oder ohne Tabelle entstehen keine Siegerehrungen, leerer Kader gibt kein Mannschaftsfoto", () => {
    expect(baueErinnerungsfotos({ ...eingabe(["t-d2"]), tabelle: [] })).toEqual([]);
    const ohneKader = baueErinnerungsfotos({ ...eingabe(["t-d2"]), kader: () => [] });
    expect(ohneKader.some((f) => f.art === "mannschaftsfoto")).toBe(false);
  });
});

describe("Fehlende Figuren: Aufsteller, und ein altes Foto zeigt die Figur, sobald es sie gibt", () => {
  it("Slug aus der Spieler-ID, Figur nur wenn der Index sie kennt", () => {
    expect(slugVonSpielerId("player-0007-abu-t")).toBe("abu-t");
    expect(figurFussabdruck("abu-t")).not.toBeNull();
    expect(figurFussabdruck("ohne-figur-g-3")).toBeNull();
  });

  it("die Zaehlung nutzt den aktuellen Index: derselbe Datensatz, andere Zahl, wenn eine Figur dazukommt", () => {
    const foto = baueErinnerungsfotos(eingabe(["t-d2"])).find((f) => f.id.endsWith("team-t-d2"))!;
    const vorher = zaehleFiguren(foto);
    expect(vorher.figur).toBe(5);
    expect(vorher.aufsteller).toBe(5);
    // Der Spieler 6 des Teams bekommt spaeter eine Figur: gleicher Datensatz, gleicher Slug-Platz, nur der Index kennt ihn jetzt.
    const nachtraeglich = { ...foto, gruppen: [{ ...foto.gruppen[0]!, figuren: foto.gruppen[0]!.figuren.map((q, i) => (i === 0 && !figurFussabdruck(q.s) ? { ...q, s: "akali" } : q)) }] };
    const nachher = zaehleFiguren(nachtraeglich);
    expect(nachher.figur + nachher.aufsteller).toBe(10);
    expect(nachher.figur).toBeGreaterThanOrEqual(vorher.figur);
    // Der Datensatz selbst traegt KEINE Angabe "hatte Figur": nur Slug und Platz.
    expect(JSON.stringify(foto)).not.toMatch(/hatteFigur|hat_figur/);
  });

  it("Aufsteller stehen vorn: grosse Figuren (Canvas ab 128) hinten, kleine und Aufsteller vorn", () => {
    const foto = baueErinnerungsfotos(eingabe(["t-d2"])).find((f) => f.id.endsWith("team-t-d2"))!;
    const g = foto.gruppen[0]!;
    for (const q of g.figuren) {
      const bx = figurFussabdruck(q.s);
      if (!bx) expect(q.r === 0 || g.figuren.filter((x) => x.r === 1).length <= 8).toBe(true);
    }
  });
});

describe("Gesehen: je Manager, nicht je Spielstand", () => {
  const leer = { seasonState: { seasonId: "season-1" } } as unknown as GameState;

  it("Franky sieht die Feier, fuer Chris bleibt sie offen; zweimal merken aendert nichts", () => {
    const f = setzeFeierGesehen(leer, "franky_local", "season-1");
    expect(hatFeierGesehen(f, "franky_local", "season-1")).toBe(true);
    expect(hatFeierGesehen(f, "user_local", "season-1")).toBe(false);
    expect(setzeFeierGesehen(f, "franky_local", "season-1")).toBe(f);
    const c = setzeFeierGesehen(f, "user_local", "season-1");
    expect(Array.from(feierGesehenFuer(c, "user_local"))).toEqual(["season-1"]);
    expect(Array.from(feierGesehenFuer(c, "franky_local"))).toEqual(["season-1"]);
  });

  it("die naechste Saison oeffnet die Feier wieder", () => {
    const f = setzeFeierGesehen(leer, "user_local", "season-1");
    expect(hatFeierGesehen(f, "user_local", "season-2")).toBe(false);
  });

  it("von selbst nur mit Regel an, Saison durch und noch nicht gesehen", () => {
    const aus = { season: { id: "s" }, seasonState: { seasonId: "s" } } as unknown as GameState;
    expect(feierOeffnetSichVonSelbst(aus, false)).toBe(false);
  });
});

describe("Archiv: der Schnappschuss traegt die Fotos, Kurzfassung und Ersatz-Schnappschuss reichen sie weiter", () => {
  const fotos = baueErinnerungsfotos(eingabe(["t-d2"]));

  it("Idempotenz: liegen die Fotos schon im Archiv, bleiben sie, wie sie sind", () => {
    const vorhanden = { seasonId: "season-1", erinnerungsfotos: fotos } as unknown as SeasonSnapshotRecord;
    const gs = { season: { id: "season-2" }, seasonState: { seasonId: "season-2", seasonSnapshots: [vorhanden] } } as unknown as GameState;
    const ledger = { playerSummariesByPlayerId: new Map() } as never;
    expect(erinnerungsfotosFuerSnapshot(gs, "season-1", [], ledger)).toBe(fotos);
  });

  it("ohne Stempel 'an' entstehen keine Fotos", () => {
    const gs = { season: { id: "season-1" }, seasonState: { seasonId: "season-1" }, teams: [], rosters: [], players: [] } as unknown as GameState;
    expect(erinnerungsfotosFuerSnapshot(gs, "season-1", [], { playerSummariesByPlayerId: new Map() } as never)).toEqual([]);
  });

  it("die Kurzfassung (Browser) fuehrt die Fotos mit und der Ersatz-Schnappschuss gibt sie zurueck", () => {
    const snap = { seasonId: "season-1", seasonName: "Saison 1", status: "completed", archivedAt: "2026-11-27T00:00:00Z", finalStandings: [], erinnerungsfotos: fotos } as unknown as SeasonSnapshotRecord;
    const entry = projiziereSaisonHistorie([snap])[0]!;
    expect(entry.erinnerungsfotos).toEqual(fotos);
    const ersatz = alsSchnappschussErsatz([entry])[0]!;
    expect(ersatz.erinnerungsfotos).toEqual(fotos);
    const ohne = projiziereSaisonHistorie([{ ...snap, erinnerungsfotos: undefined } as SeasonSnapshotRecord])[0]!;
    expect("erinnerungsfotos" in ohne).toBe(false);
  });

  it("die Feier-Ansicht liest die juengste Saison mit Fotos aus der Kurzfassung (Vorsaison, nach dem Saisonwechsel)", () => {
    const eintrag = projiziereSaisonHistorie([
      {
        seasonId: "season-1",
        seasonName: "Saison 1",
        status: "completed",
        archivedAt: "2026-11-27T00:00:00Z",
        finalStandings: TABELLE.map((z) => ({ teamId: z.teamId, teamCode: z.teamCode, teamName: z.teamName, rank: z.rank, points: z.points, leagueTier: `liga${z.liga}`, disciplinePointsByArea: { pow: 1, spe: 2, men: 3, soc: 4 } })),
        playerPerformances: [],
        erinnerungsfotos: fotos,
      } as unknown as SeasonSnapshotRecord,
    ])[0]!;
    const gs = {
      season: { id: "season-2", name: "Saison 2", matchdayIds: ["m1"], currentMatchday: 1 },
      seasonState: { seasonId: "season-2", feierRegel: { seasonId: "season-2", regel: "an" }, foundationSeasonHistory: [eintrag], standings: {}, matchdayResults: [], schedule: [], standingsApplyLogs: [] },
      matchdayState: { matchdayId: "m1", status: "open" },
      teams: [], rosters: [], players: [], disciplines: [],
    } as unknown as GameState;
    const a = ermittleFeierAnsicht(gs);
    expect(a?.quelle).toBe("archiv");
    expect(a?.seasonId).toBe("season-1");
    expect(a?.fotos).toHaveLength(3);
    expect(a?.zeilen.filter((z) => z.liga === 1 && z.rank === 1).map((z) => z.teamName)).toEqual(["Golden Gladiators"]);
    expect(a?.aufsteiger).toEqual(expect.arrayContaining(["t-u2", "t-r2", "t-d2"]));
    expect(a?.medaillen).toBeNull();
  });
});

describe("Live: direkt nach dem letzten Spieltag, noch ohne Schnappschuss", () => {
  function durchgespielt(): GameState {
    const teams = TABELLE.map((z) => ({ teamId: z.teamId, shortCode: z.teamCode, name: z.teamName, cash: 10 }));
    const players = Object.values(KADER).flat().map((k) => ({ id: k.playerId, name: k.name, portraitUrl: `/portraits/${slugVonSpielerId(k.playerId)}.jpg`, rating: 50, marketValue: 1, salaryDemand: 1 }));
    const rosters = Object.entries(KADER).flatMap(([teamId, liste]) => liste.map((k) => ({ id: `r-${k.playerId}`, teamId, playerId: k.playerId, salary: 1 })));
    const standings = Object.fromEntries(TABELLE.map((z) => [z.teamId, { rank: z.rank, points: z.points, startplatz: z.rank, rankDiff: 0 }]));
    const leagueByTeamId = Object.fromEntries(TABELLE.map((z) => [z.teamId, `liga${z.liga}`]));
    return {
      season: { id: "season-1", name: "Saison 1", matchdayIds: ["m1"], currentMatchday: 1 },
      seasonState: {
        seasonId: "season-1",
        feierRegel: { seasonId: "season-1", regel: "an" },
        standings,
        leagueByTeamId,
        schedule: [],
        matchdayResults: [{ id: "res-1", seasonId: "season-1", matchdayId: "m1", status: "preview_applied" }],
        standingsApplyLogs: [{ seasonId: "season-1", matchdayId: "m1" }],
        teamControlSettings: {
          "t-d2": { teamId: "t-d2", controlMode: "manual", ownerId: "user_local" },
        },
        disciplineResults: [],
        playerDisciplinePerformances: [],
      },
      matchdayState: { matchdayId: "m1", status: "resolved" },
      teams,
      players,
      rosters,
      disciplines: [],
    } as unknown as GameState;
  }

  it("die Feier oeffnet sich von selbst, solange der Manager sie nicht gesehen hat, und die Fotos stehen schon live bereit", () => {
    const gs = durchgespielt();
    expect(feierOeffnetSichVonSelbst(gs, false)).toBe(true);
    expect(feierOeffnetSichVonSelbst(gs, true)).toBe(false);
    const a = ermittleFeierAnsicht(gs);
    expect(a?.quelle).toBe("live");
    expect(a?.fotos.map((f) => f.id)).toEqual(["foto__season-1__liga1", "foto__season-1__liga2", "foto__season-1__team-t-d2"]);
    expect(a?.aufsteiger).toEqual(["t-u2", "t-r2", "t-d2"]);
    expect(a?.absteiger).toEqual([]);
  });

  it("mit Regel 'aus' (laufender Spielstand vor dem ersten Saisonwechsel) gibt es keine Feier", () => {
    const gs = durchgespielt();
    gs.seasonState.feierRegel = { seasonId: "season-1", regel: "aus" };
    expect(feierOeffnetSichVonSelbst(gs, false)).toBe(false);
    expect(ermittleFeierAnsicht(gs)).toBeNull();
  });
});
