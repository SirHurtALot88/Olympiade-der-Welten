import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  ARENA_BAHN_DISCIPLINE_IDS,
  ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS,
  ARENA_BUEHNE_DUELL_DISCIPLINE_IDS,
  ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS,
  ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS,
  bereiteFixturesVor,
  ermittleChromiumLaunchOptions,
  runArenaFixtures,
  runBahnPodFixtures,
  runBattlefieldPodFixtures,
  runMiniDmFfaPodFixtures,
  type ArenaFixtureInput,
  type ArenaFixtureResult,
  type BahnPodFixtureInput,
  type BahnPodFixtureResult,
  type BattlefieldPodFixtureInput,
  type BattlefieldPodFixtureResult,
  type MiniDmFfaPodFixtureInput,
  type MiniDmFfaPodFixtureResult,
  waehleArenaChassis,
} from "@/lib/battle/arena-headless-runner";
import { ARENA_KULISSEN_PROFILE, waehleKulisseFuerFixture } from "@/lib/battle/arena-kulisse";
import { ladeMotorSkripte, simuliereDuelle } from "@/lib/battle/arena-node-motor.mjs";
import {
  pruefeRohesDuellErgebnis,
  pruefeRohesMiniDmErgebnis,
  runArenaFixturesNode,
  runBahnPodFixturesNode,
  runBattlefieldPodFixturesNode,
  runMiniDmFfaPodFixturesNode,
} from "@/lib/battle/arena-node-runner";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { climbingFormatFuer } from "@/lib/resolve/climbing-format";
import { wertungsModusUmschlag } from "@/lib/resolve/wertungs-modus";
import { buildArenaMatchSeed, seedZuZahl } from "@/lib/battle/arena-seed";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { rollMatchdayMutatorTraitsForSide } from "@/lib/lineups/legacy-lineup-modifiers";
import {
  computeArenaTeamPointsFromFixtureResults,
  computeIndividualBoxscorePpsFromFixtureResults,
  findLeagueFixturesForMatchday,
} from "@/lib/resolve/battle-mode-arena-team-points";
import { invalidateLocalTransfermarktCachesForSave } from "@/lib/market/transfermarkt-local-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildBattleModeLeagueSplitSave } from "@/tests/helpers/build-battle-mode-league-split-save";
import { chromiumVerfuegbar } from "@/tests/helpers/chromium-verfuegbar";

/**
 * PARITAET NODE-RUNNER <-> CHROMIUM-RUNNER (Quick-Sim, 27.10.).
 *
 * Der Quick-Sim-Knopf bucht Arena-Ergebnisse aus `runArenaFixturesNode()` statt aus
 * `runArenaFixtures()` (Chromium). Diese Datei stellt sicher, dass beide fuer die WERTUNG
 * dasselbe liefern — an echten Kaderpaaren eines 32-Team-Battle-Saves, mit echten Saaten
 * (`buildArenaMatchSeed`, wie der Vorlauf) und echten Spieltags-Mutatoren
 * (`rollMatchdayMutatorTraitsForSide`), fuer jede Disziplin mit Arena-Einstieg.
 *
 * ABDECKUNG (Rebase 11.11., main-Stand nach PR #1372/#1376/#1387): alle gewerteten Zweier-Duell-
 * Disziplinen (`ARENA_RESOLVED_DISCIPLINE_IDS`, SEIT PR #1387 inklusive TDM ueber das Kampf-
 * Chassis, `window.__arena.spieleTdmGefecht()`), dazu Football und Hockey (Feldspiel-Chassis,
 * heute ueber die PPS-Bruecke gewertet, aber derselbe Motor-Einstieg wie Basketball). NICHT
 * abgedeckt: I-Spy (bewusst nicht in `ARENA_BUEHNE_DUELL_DISCIPLINE_IDS`).
 *
 * POD-CHASSIS (eigene Beschreibung unten, separat von den Zweier-Duellen): Mini-DM (`miniDmFfaEvent()`),
 * seit dem Rebase zusaetzlich Bahn-Pod (Staffel/Takeshi's Castle, `spieleBahnPod()`,
 * `runBahnPodFixturesNode()`) und Battlefield-Pod (Gefecht je Ort, `spieleBattlefieldPod()`,
 * `runBattlefieldPodFixturesNode()`) -- beide Node-Runner-Funktionen gab es im urspruenglichen
 * PR (27.10.) noch nicht, sie kamen erst mit den main-Commits vom 02.11. dazu und wurden in
 * diesem Rebase nachgezogen (`lib/battle/arena-node-runner.ts`, `arena-node-motor.mjs`,
 * `arena-node-worker.mjs`).
 *
 * WAS EXAKT GLEICH SEIN MUSS: Teams, `seiten` (der Duell-Ausgang -> Teampunkte), `gesamtKg`
 * (Gewichtheben-Tiebreak), `momente`, Reihenfolge/Namen/Spieler-IDs/Seiten/Torwart-Kennung der
 * Boxscore, und die daraus abgeleiteten TEAMPUNKTE (`computeArenaTeamPointsFromFixtureResults`).
 *
 * WAS TOLERIERT WIRD, UND WARUM: der einzelne Boxscore-`wert` (Fliesskomma-Leistungswert eines
 * Spielers) und die daraus abgeleiteten individuellen PPs — relative Abweichung bis
 * `WERT_TOLERANZ_RELATIV` (1e-9). Erwartet ist inzwischen BITGLEICHHEIT: die einzige gemessene
 * Ursache fuer Abweichungen waren `Math.sin`/`Math.cos`/`Math.pow`, die Node 22 (fdlibm) und
 * Chromium 141 (glibc) im letzten Bit verschieden runden — im Basketball wuchs so ein Bit ueber
 * die Positionsrechnung bis in die 3. Nachkommastelle eines Boxscore-Werts. Seit
 * `arena-node-chromium-mathe.mjs` die Chromium-Algorithmen im Motor-Kontext nachbildet, sind
 * sin/cos bitgleich; bei pow bleibt ein Rest auf FMA-Rechnern (glibc waehlt dort eine
 * FMA-Variante, die in ~0,06 % zufaelliger Argumente im letzten Bit anders rundet, s. dortiger
 * Kopf). Der Motor nutzt pow mit nicht-ganzzahligem Exponenten nur fuer Wahrscheinlichkeiten,
 * nicht fuer Positionen; die Toleranz ist das Netz fuer genau diesen Rest. Duell-Ausgang und
 * Teampunkte werden in jedem Fall EXAKT verglichen.
 */

const WERT_TOLERANZ_RELATIV = 1e-9;
/** Duelle je Disziplin und Liga-Stufe (zwei Stufen) — per ENV fuer eine breitere Stichprobe. */
const FIXTURES_JE_STUFE = Math.max(1, Number(process.env.OLY_PARITAET_FIXTURES_JE_STUFE) || 2);

const DUELL_DISZIPLINEN = [
  ...new Set([
    ...ARENA_RESOLVED_DISCIPLINE_IDS,
    "football",
    "hockey",
  ]),
].sort();

const CHROMIUM_VERFUEGBAR = chromiumVerfuegbar();

type Kontext = {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
};

let kontext: Kontext | null = null;

function fixturesFuer(disziplin: string, jeStufe = FIXTURES_JE_STUFE): ArenaFixtureInput[] {
  const { gameState, saveId, seasonId, matchdayId } = kontext!;
  return (["liga1", "liga2"] as const).flatMap((tier) =>
    findLeagueFixturesForMatchday(gameState, tier, matchdayId)
      .slice(0, jeStufe)
      .map((f) => ({
        homeTeamId: f.homeTeamId,
        awayTeamId: f.awayTeamId,
        seed: buildArenaMatchSeed({ saveId, seasonId, matchdayId, disciplineId: disziplin, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId }),
      })),
  );
}

/**
 * ALLE 16 Duelle des Spieltags, fuer GEGENPROBEN, die einen Unterschied verlangen (anderes Format, andere Kulisse). Zwei bis
 * vier Duelle reichen dafuer nicht (23.12., rot in PR #3177): Spieltagsplan und Kader sind je Lauf neu, und steht Climbing mit
 * 2 Plaetzen auf Spieltag 1 (Solo-Duelle), enden etwa die Haelfte der Duelle in Canyon und Standard mit denselben Plaetzen --
 * bei zwei Duellen also rund jeder vierte solche Lauf "gleich", ohne dass etwas kaputt waere. Bei 16 Duellen ist das praktisch
 * ausgeschlossen.
 */
function alleFixturesFuer(disziplin: string): ArenaFixtureInput[] {
  const alle = fixturesFuer(disziplin, Number.POSITIVE_INFINITY);
  expect(alle.length, `${disziplin}: alle Duelle beider Ligen`).toBe(16);
  return alle;
}

function mutatorenFuer(disziplin: string): string[] {
  const { saveId, seasonId, matchdayId } = kontext!;
  return rollMatchdayMutatorTraitsForSide({ saveId, seasonId, matchdayId, disciplineSide: "d1", disciplineId: disziplin }).filter(Boolean);
}

function wertGleich(a: number, b: number): boolean {
  if (a === b) return true;
  return Math.abs(a - b) <= WERT_TOLERANZ_RELATIV * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Vergleicht zwei Ergebnislisten fuer die Wertung; liefert die Anzahl nur-toleriert-gleicher Werte. */
function vergleicheDuelle(disziplin: string, chromium: ArenaFixtureResult[], node: ArenaFixtureResult[]): number {
  expect(node.length, `${disziplin}: Anzahl Ergebnisse`).toBe(chromium.length);
  let toleriert = 0;
  chromium.forEach((c, i) => {
    const n = node[i]!;
    const wo = `${disziplin} #${i} (${c.homeTeamId} vs. ${c.awayTeamId})`;
    expect([n.homeTeamId, n.awayTeamId], `${wo}: Teams`).toEqual([c.homeTeamId, c.awayTeamId]);
    expect(n.seiten, `${wo}: seiten`).toEqual(c.seiten);
    expect(n.gesamtKg, `${wo}: gesamtKg`).toEqual(c.gesamtKg);
    expect(n.momente, `${wo}: momente`).toEqual(c.momente);
    expect(
      n.boxscore.map(({ name, playerId, side, torwart }) => ({ name, playerId, side, torwart })),
      `${wo}: Boxscore-Zuordnung`,
    ).toEqual(c.boxscore.map(({ name, playerId, side, torwart }) => ({ name, playerId, side, torwart })));
    c.boxscore.forEach((eintrag, j) => {
      const wert = n.boxscore[j]!.wert;
      expect(wertGleich(eintrag.wert, wert), `${wo}: Boxscore-Wert ${eintrag.name} ${eintrag.wert} vs. ${wert}`).toBe(true);
      if (eintrag.wert !== wert) toleriert += 1;
    });
  });

  // Abgeleitete Wertung: Teampunkte exakt, individuelle PPs mit derselben Toleranz.
  const saaten = new Map(fixturesFuer(disziplin).map((f) => [`${f.homeTeamId}::${f.awayTeamId}`, String(f.seed)]));
  expect([...computeArenaTeamPointsFromFixtureResults(node, saaten)], `${disziplin}: Teampunkte`).toEqual([
    ...computeArenaTeamPointsFromFixtureResults(chromium, saaten),
  ]);
  const ppsC = computeIndividualBoxscorePpsFromFixtureResults(chromium, null, disziplin);
  const ppsN = computeIndividualBoxscorePpsFromFixtureResults(node, null, disziplin);
  expect([...ppsN.keys()].sort(), `${disziplin}: PP-Spieler`).toEqual([...ppsC.keys()].sort());
  for (const [spieler, pp] of ppsC) {
    expect(wertGleich(pp, ppsN.get(spieler)!), `${disziplin}: individuelle PPs ${spieler}`).toBe(true);
  }
  return toleriert;
}

function vergleicheMiniDm(chromium: Array<MiniDmFfaPodFixtureResult | null>, node: Array<MiniDmFfaPodFixtureResult | null>) {
  expect(node.length).toBe(chromium.length);
  chromium.forEach((c, i) => {
    const n = node[i];
    if (c === null) {
      expect(n).toBeNull();
      return;
    }
    expect(n).not.toBeNull();
    expect(
      n!.teams.map(({ teamId, eventPlatz, ligaPunkte, rundenPunkteSumme }) => ({ teamId, eventPlatz, ligaPunkte, rundenPunkteSumme })),
      `Pod ${c.podId}: Teams`,
    ).toEqual(c.teams.map(({ teamId, eventPlatz, ligaPunkte, rundenPunkteSumme }) => ({ teamId, eventPlatz, ligaPunkte, rundenPunkteSumme })));
    c.teams.forEach((t, j) => expect(wertGleich(t.beitragSumme, n!.teams[j]!.beitragSumme)).toBe(true));
    expect(
      n!.boxscore.map(({ slotId, name, playerId, teamId, rundenPlatz, rundenPunkte }) => ({ slotId, name, playerId, teamId, rundenPlatz, rundenPunkte })),
      `Pod ${c.podId}: Boxscore`,
    ).toEqual(c.boxscore.map(({ slotId, name, playerId, teamId, rundenPlatz, rundenPunkte }) => ({ slotId, name, playerId, teamId, rundenPlatz, rundenPunkte })));
    c.boxscore.forEach((b, j) => expect(wertGleich(b.beitrag, n!.boxscore[j]!.beitrag)).toBe(true));
  });
}

function miniDmPods(): MiniDmFfaPodFixtureInput[] {
  const { gameState, saveId, matchdayId } = kontext!;
  const teamIds = [...new Set(findLeagueFixturesForMatchday(gameState, "liga1", matchdayId).flatMap((f) => [f.homeTeamId, f.awayTeamId]))];
  return [0, 4].map((start) => ({
    podId: `pod-${start / 4}`,
    teamIds: teamIds.slice(start, start + 4) as [string, string, string, string],
    seed: `${saveId}:${matchdayId}:mini-dm:${start}`,
  }));
}

/** Wie `miniDmPods()`, fuer die Bahn-/Battlefield-Vier-Team-Pods (dieselbe Team-Gruppierung). */
function vierTeamPods(disziplin: string): BahnPodFixtureInput[] & BattlefieldPodFixtureInput[] {
  const { gameState, saveId, matchdayId } = kontext!;
  const teamIds = [...new Set(findLeagueFixturesForMatchday(gameState, "liga1", matchdayId).flatMap((f) => [f.homeTeamId, f.awayTeamId]))];
  return [0, 4].map((start) => ({
    podId: `pod-${disziplin}-${start / 4}`,
    teamIds: teamIds.slice(start, start + 4) as [string, string, string, string],
    seed: `${saveId}:${matchdayId}:${disziplin}:${start}`,
  })) as BahnPodFixtureInput[] & BattlefieldPodFixtureInput[];
}

function vergleicheBahnPod(chromium: Array<BahnPodFixtureResult | null>, node: Array<BahnPodFixtureResult | null>) {
  expect(node.length).toBe(chromium.length);
  chromium.forEach((c, i) => {
    const n = node[i];
    if (c === null) {
      expect(n).toBeNull();
      return;
    }
    expect(n).not.toBeNull();
    expect(
      n!.teams.map(({ teamId, podSide, eventPlatz, ligaPunkte }) => ({ teamId, podSide, eventPlatz, ligaPunkte })),
      `Bahn-Pod ${c.podId}: Teams`,
    ).toEqual(c.teams.map(({ teamId, podSide, eventPlatz, ligaPunkte }) => ({ teamId, podSide, eventPlatz, ligaPunkte })));
    c.teams.forEach((t, j) => {
      expect(wertGleich(t.wert ?? 0, n!.teams[j]!.wert ?? 0), `Bahn-Pod ${c.podId}: Team ${j} wert`).toBe(true);
      expect(wertGleich(t.zielzeit ?? 0, n!.teams[j]!.zielzeit ?? 0), `Bahn-Pod ${c.podId}: Team ${j} zielzeit`).toBe(true);
    });
    expect(
      n!.boxscore.map(({ name, playerId, teamId, podSide }) => ({ name, playerId, teamId, podSide })),
      `Bahn-Pod ${c.podId}: Boxscore-Zuordnung`,
    ).toEqual(c.boxscore.map(({ name, playerId, teamId, podSide }) => ({ name, playerId, teamId, podSide })));
    c.boxscore.forEach((b, j) => expect(wertGleich(b.wert, n!.boxscore[j]!.wert), `Bahn-Pod ${c.podId}: Boxscore-Wert ${b.name}`).toBe(true));
  });
}

function vergleicheBattlefieldPod(chromium: Array<BattlefieldPodFixtureResult | null>, node: Array<BattlefieldPodFixtureResult | null>) {
  expect(node.length).toBe(chromium.length);
  chromium.forEach((c, i) => {
    const n = node[i];
    if (c === null) {
      expect(n).toBeNull();
      return;
    }
    expect(n).not.toBeNull();
    expect(n!.ende, `Battlefield-Pod ${c.podId}: ende`).toBe(c.ende);
    expect(
      n!.teams.map(({ teamId, podSide, eventPlatz, punkte, lebend }) => ({ teamId, podSide, eventPlatz, punkte, lebend })),
      `Battlefield-Pod ${c.podId}: Teams`,
    ).toEqual(c.teams.map(({ teamId, podSide, eventPlatz, punkte, lebend }) => ({ teamId, podSide, eventPlatz, punkte, lebend })));
    c.teams.forEach((t, j) => expect(wertGleich(t.wertung, n!.teams[j]!.wertung), `Battlefield-Pod ${c.podId}: Team ${j} wertung`).toBe(true));
    expect(
      n!.boxscore.map(({ name, playerId, teamId, podSide, slotId, ko, down }) => ({ name, playerId, teamId, podSide, slotId, ko, down })),
      `Battlefield-Pod ${c.podId}: Boxscore-Zuordnung`,
    ).toEqual(c.boxscore.map(({ name, playerId, teamId, podSide, slotId, ko, down }) => ({ name, playerId, teamId, podSide, slotId, ko, down })));
    c.boxscore.forEach((b, j) => {
      expect(wertGleich(b.eig, n!.boxscore[j]!.eig), `Battlefield-Pod ${c.podId}: Boxscore ${b.name} eig`).toBe(true);
      expect(wertGleich(b.anteil, n!.boxscore[j]!.anteil), `Battlefield-Pod ${c.podId}: Boxscore ${b.name} anteil`).toBe(true);
      expect(wertGleich(b.wertung, n!.boxscore[j]!.wertung), `Battlefield-Pod ${c.podId}: Boxscore ${b.name} wertung`).toBe(true);
    });
  });
}

beforeAll(async () => {
  const built = await buildBattleModeLeagueSplitSave({
    sqlitePath: path.join(os.tmpdir(), `oly-arena-node-paritaet-${randomUUID()}.sqlite`),
    logPrefix: "[arena-node-paritaet]",
  });
  const matchdayId = built.persistence.getSaveById(built.saveId)!.gameState.matchdayState.matchdayId;
  applyAiLegacyLineupBatchLocally(
    { saveId: built.saveId, seasonId: built.seasonId, matchdayId, dryRun: false, includeWarningTeams: true, overwriteExisting: true },
    built.persistence,
  );
  kontext = {
    gameState: built.persistence.getSaveById(built.saveId)!.gameState,
    saveId: built.saveId,
    seasonId: built.seasonId,
    matchdayId,
  };
}, 600_000);

afterAll(() => {
  if (kontext) invalidateLocalTransfermarktCachesForSave(kontext.saveId);
});

/** Spielstand ohne Mauersturm-Stempel: so klettern laufende Spiele, dort gelten Canyon/standard. */
const ohneMauersturm = (gameState: GameState): GameState => ({ ...gameState, seasonState: { ...gameState.seasonState, climbingMauersturm: undefined } });

describe("arena-node-runner · ohne Chromium", () => {
  it("liefert fuer jedes Chassis ein vollstaendiges, deterministisches ArenaFixtureResult", async () => {
    const jeChassis = [
      [...ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS][0]!,
      [...ARENA_BUEHNE_DUELL_DISCIPLINE_IDS][0]!,
      [...ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS][0]!,
      [...ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS][0]!,
      [...ARENA_BAHN_DISCIPLINE_IDS][0]!,
      "basketball",
    ];
    for (const disziplin of jeChassis) {
      const fixtures = fixturesFuer(disziplin).slice(0, 1);
      const a = await runArenaFixturesNode(kontext!.gameState, fixtures, disziplin, { mutatoren: mutatorenFuer(disziplin) });
      const b = await runArenaFixturesNode(kontext!.gameState, fixtures, disziplin, { mutatoren: mutatorenFuer(disziplin) });
      expect(a, `${disziplin}: zwei Laeufe identisch`).toEqual(b);
      expect(a).toHaveLength(1);
      expect(a[0]!.homeTeamId).toBe(fixtures[0]!.homeTeamId);
      expect(a[0]!.boxscore.length, `${disziplin}: Boxscore`).toBeGreaterThan(0);
      expect(a[0]!.boxscore.every((e) => e.playerId !== null), `${disziplin}: jede Boxscore-Zeile einem Spieler zugeordnet`).toBe(true);
    }
  }, 600_000);

  it("ein zu knappes Zeitbudget beendet den Worker hart und wirft", async () => {
    const fixtures = fixturesFuer("basketball").slice(0, 1);
    await expect(runArenaFixturesNode(kontext!.gameState, fixtures, "basketball", { nodeTimeoutMs: 1 })).rejects.toThrow(/Timeout/);
  }, 120_000);

  // KULISSE (Task #169, 16.11.): der Node-Runner muss die GEBUCHTE Kulisse (`waehleKulisseFuerFixture`)
  // an den Motor reichen, wie der Chromium-Runner. Fehlt sie (`disziplin` nicht an
  // `bereiteFixturesVor()` oder `kulisseByDisciplineId` nicht im Auftrag/Worker/Motor), waehlt der
  // Motor per eigenem Hash eine andere Oberflaeche -- bei Tennis mit Wirkung auf die Wertung. Der
  // Chromium-Paritaetstest unten faengt das nur MIT Browser; dieser hier laeuft ohne.
  it("tennis: der Node-Runner spielt auf der gebuchten Kulisse", async () => {
    const disziplin = "tennis";
    const varianten = ARENA_KULISSEN_PROFILE[disziplin]!.varianten.map((v) => v.id);
    expect(varianten.length, "Tennis braucht mindestens zwei Kulissen").toBeGreaterThan(1);
    const { gameState } = kontext!;
    const fixtures = alleFixturesFuer(disziplin);
    const mutatoren = mutatorenFuer(disziplin);

    const node = await runArenaFixturesNode(gameState, fixtures, disziplin, { mutatoren });

    // Referenz: derselbe Motor direkt, einmal mit der gebuchten, einmal mit einer bewusst anderen Kulisse.
    // Der Umschlag (u. a. `matrixStand`, seit max30 auch Tennis) reist wie beim Node-Runner mit, sonst rechnet die Referenz mit der alten Matrix.
    const vorbereitet = bereiteFixturesVor(gameState, fixtures, undefined, disziplin);
    const gebucht = fixtures.map((f) =>
      waehleKulisseFuerFixture({
        disziplin,
        saat: seedZuZahl(f.seed),
        homeTeamId: f.homeTeamId,
        awayTeamId: f.awayTeamId,
        matchdayId: f.matchdayId ?? gameState.matchdayState?.matchdayId ?? "",
      })!.id,
    );
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    const motorLauf = (kulissen: string[]) =>
      simuliereDuelle(skripte, {
        disziplin,
        chassis: waehleArenaChassis(disziplin),
        mutatoren,
        fixtures: vorbereitet.map(({ heim, gast, aufstellung, seed, formatByDisciplineId }, i) => ({
          heim,
          gast,
          aufstellung,
          seed,
          formatByDisciplineId,
          kulisseByDisciplineId: { [disziplin]: kulissen[i]! },
        })),
      }) as Promise<Array<{ seiten: [number, number]; boxscore: Array<{ wert: number }> } | null>>;
    const mitGebucht = await motorLauf(gebucht);
    const mitAnderer = await motorLauf(gebucht.map((id) => varianten[(varianten.indexOf(id) + 1) % varianten.length]!));

    const kern = (r: { seiten: [number, number]; boxscore: Array<{ wert: number }> } | null) =>
      r ? { seiten: [...r.seiten], werte: r.boxscore.map((e) => e.wert) } : null;
    expect(node.map(kern), "Node-Runner == Motor mit gebuchter Kulisse").toEqual(mitGebucht.map(kern));
    expect(
      mitAnderer.some((r, i) => JSON.stringify(kern(r)) !== JSON.stringify(kern(mitGebucht[i]!))),
      "eine andere Kulisse muss mindestens ein Duell veraendern -- sonst kommt kulisseByDisciplineId in simuliereDuelle()/ladeMotorInstanz() nicht beim Motor an",
    ).toBe(true);
  }, 300_000);

  // CLIMBING-FORMAT (Canyon live, 18.11., lib/resolve/climbing-format.ts): der Node-Runner reicht das Format des
  // Spieltags (`formatByDisciplineId.climbing` aus dem Saison-Stempel) an den Motor -- Canyon fuer einen neuen
  // Spieltag, "standard" fuer einen im alten Format gestempelten. Faellt das Feld irgendwo zwischen
  // bereiteFixturesVor(), Auftrag, Worker und ladeMotorInstanz() weg, spielt der Motor seine Vorgabe (Canyon) und
  // der Standard-Teil hier wird rot.
  it("climbing: der Node-Runner spielt im Format des Spieltags (Canyon live, Rueckweg standard)", async () => {
    const disziplin = "climbing";
    const { matchdayId } = kontext!;
    // Seit 31.12. traegt ein neues Spiel den Mauersturm-Stempel, der Canyon/standard ueberdeckt: hier ohne ihn pruefen.
    const gameState = ohneMauersturm(kontext!.gameState);
    const fixtures = alleFixturesFuer(disziplin);
    const mutatoren = mutatorenFuer(disziplin);
    expect(climbingFormatFuer(gameState, matchdayId), "neuer Spieltag nach dem Laden").toBe("canyon");
    const gestempeltStandard = {
      ...gameState,
      seasonState: { ...gameState.seasonState, climbingFormat: { seasonId: gameState.seasonState.seasonId, wechsel: [{ ab: null, format: "standard" as const }] } },
    } as GameState;
    expect(climbingFormatFuer(gestempeltStandard, matchdayId)).toBe("standard");

    const vorbereitet = bereiteFixturesVor(gameState, fixtures, undefined, disziplin);
    // WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts): ein neues Spiel waehlt je Saison Team-Score/Solo-Duelle; weicht
    // Climbing vom heutigen Modus ab, reist `wertungsModus` mit im Umschlag. Der Motorlauf unten traegt denselben Umschlag.
    const modus = wertungsModusUmschlag(gameState, [disziplin]);
    expect(vorbereitet.map((f) => f.formatByDisciplineId)).toMatchObject(
      fixtures.map(() => ({ climbing: "canyon", climbingRoute: "lang", ...(modus ? { wertungsModus: modus } : {}) })),
    );
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    const motorLauf = (format: "canyon" | "standard") =>
      simuliereDuelle(skripte, {
        disziplin,
        chassis: waehleArenaChassis(disziplin),
        mutatoren,
        // Der uebrige Umschlag des Spieltags (u. a. `dirtySport`, seit Climbing angeschlossen ist) bleibt, wie ihn der Node-Runner reicht.
        fixtures: vorbereitet.map(({ heim, gast, aufstellung, seed, kulisseByDisciplineId, formatByDisciplineId }) => ({
          heim, gast, aufstellung, seed, kulisseByDisciplineId, formatByDisciplineId: { ...formatByDisciplineId, climbing: format, climbingRoute: "lang", ...(modus ? { wertungsModus: modus } : {}) },
        })),
      }) as Promise<Array<{ seiten: [number, number]; boxscore: Array<{ wert: number }> } | null>>;
    const kern = (r: { seiten: [number, number]; boxscore: Array<{ wert: number }> } | null) =>
      r ? { seiten: [...r.seiten], werte: r.boxscore.map((e) => e.wert) } : null;
    const canyon = (await motorLauf("canyon")).map(kern);
    const standard = (await motorLauf("standard")).map(kern);
    expect(JSON.stringify(canyon), "Canyon und Standard muessen sich unterscheiden").not.toBe(JSON.stringify(standard));

    const nodeCanyon = await runArenaFixturesNode(gameState, fixtures, disziplin, { mutatoren });
    const nodeStandard = await runArenaFixturesNode(gestempeltStandard, fixtures, disziplin, { mutatoren });
    expect(nodeCanyon.map(kern), "Node-Runner == Motor im Format Canyon").toEqual(canyon);
    expect(nodeStandard.map(kern), "Node-Runner == Motor im Format standard").toEqual(standard);
  }, 300_000);

  it("die Formpruefung lehnt jedes Ergebnis ab, das die Wertung nicht lesen koennte", () => {
    const gut = { disziplin: "tennis", seiten: [2, 1], boxscore: [{ name: "A", wert: 1.5 }] };
    expect(pruefeRohesDuellErgebnis(gut, "t")).toBe(gut);
    expect(pruefeRohesDuellErgebnis(null, "t")).toBeNull();
    for (const kaputt of [
      "text",
      { ...gut, seiten: [1] },
      { ...gut, seiten: [1, Number.NaN] },
      { ...gut, boxscore: "x" },
      { ...gut, boxscore: [{ name: "A" }] },
      { ...gut, boxscore: [{ name: "A", wert: Number.NaN }] },
      { ...gut, gesamtKg: [1] },
      { ...gut, momente: [{ typ: "erfunden", seite: 0, spieler: null }] },
    ]) {
      expect(() => pruefeRohesDuellErgebnis(kaputt, "t"), JSON.stringify(kaputt)).toThrow(/unerwartetes Ergebnisformat/);
    }
    expect(() => pruefeRohesMiniDmErgebnis({ runden: [], teams: [{ side: 0 }] }, "m")).toThrow(/Mini-DM-Ergebnisformat/);
  });
});

describe.skipIf(!CHROMIUM_VERFUEGBAR)("arena-node-runner · Paritaet zu Chromium (Wertung)", () => {
  it.each(DUELL_DISZIPLINEN)(
    "%s: Node und Chromium werten identisch",
    async (disziplin) => {
      const fixtures = fixturesFuer(disziplin);
      const mutatoren = mutatorenFuer(disziplin);
      const chromium = await runArenaFixtures(kontext!.gameState, fixtures, disziplin, { mutatoren });
      // Grosszuegiges Zeitbudget: diese Datei prueft GLEICHHEIT, nicht Tempo -- eine ausgelastete
      // CI-Maschine soll den Paritaetsbeleg nicht an der Produktions-Zeitgrenze scheitern lassen.
      const node = await runArenaFixturesNode(kontext!.gameState, fixtures, disziplin, { mutatoren, nodeTimeoutMs: 540_000 });
      const toleriert = vergleicheDuelle(disziplin, chromium, node);
      if (toleriert > 0) {
        console.info(`[arena-node-paritaet] ${disziplin}: ${toleriert} Boxscore-Wert(e) nur innerhalb der Toleranz gleich.`);
      }
    },
    600_000,
  );

  // FESTER FALL (29.12.): dieses TDM-Duell ging im Browser 3:38 aus und in Node 3:36 -- neuere Chromium-Versionen runden
  // atan2/exp/log im letzten Bit anders als Node. Seither rechnet die Engine mit eigenen Fassungen (Modul 00-04).
  it("tdm, fester Fall D-P vs. S-C: Browser und Node kommen auf dasselbe Gefecht", async () => {
    const { mutatoren, fixture } = JSON.parse(readFileSync(path.resolve(process.cwd(), "tests/fixtures/arena-tdm-paritaet-fall.json"), "utf8"));
    const mockups = path.resolve(process.cwd(), "public", "mockups");
    const [node] = await simuliereDuelle(ladeMotorSkripte(mockups), { disziplin: "tdm", chassis: "kampf", mutatoren, fixtures: [fixture] });

    const { chromium } = await import("playwright");
    const browser = await chromium.launch(ermittleChromiumLaunchOptions());
    try {
      const page = await browser.newPage();
      await page.addInitScript((kader) => {
        (window as unknown as { __olyArenaKader: unknown }).__olyArenaKader = kader;
      }, { ...fixture, mutatoren });
      await page.goto(pathToFileURL(path.join(mockups, "battle-mode.html")).href);
      await page.waitForFunction(() => "__arena" in window, undefined, { timeout: 60_000 });
      const imBrowser = await page.evaluate(
        (saat) => (window as unknown as { __arena: { spieleTdmGefechtMitBeziehungen: (d: string, s: number) => unknown } }).__arena.spieleTdmGefechtMitBeziehungen("tdm", saat),
        fixture.seed,
      );
      expect(node).toEqual(imBrowser);
    } finally {
      await browser.close();
    }
  }, 300_000);

  // CLIMBING IM ALTEN FORMAT (Rueckweg OLY_CLIMBING_FORMAT=standard, Canyon live 18.11.): auch ein Spieltag, der im
  // Format "standard" gestempelt ist, wertet in beiden Runnern gleich -- das Format reist in beiden Umschlaegen.
  // (Das Live-Format Canyon deckt "climbing" in der Liste oben ab.)
  it("climbing im Format standard: Node und Chromium werten identisch", async () => {
    const disziplin = "climbing";
    const gameState = ohneMauersturm(kontext!.gameState);
    const gestempelt = {
      ...gameState,
      seasonState: { ...gameState.seasonState, climbingFormat: { seasonId: gameState.seasonState.seasonId, wechsel: [{ ab: null, format: "standard" as const }] } },
    } as GameState;
    const fixtures = fixturesFuer(disziplin);
    const mutatoren = mutatorenFuer(disziplin);
    const chromium = await runArenaFixtures(gestempelt, fixtures, disziplin, { mutatoren });
    const node = await runArenaFixturesNode(gestempelt, fixtures, disziplin, { mutatoren, nodeTimeoutMs: 540_000 });
    vergleicheDuelle(disziplin, chromium, node);
    const alle = alleFixturesFuer(disziplin);
    const [canyon, standard] = await Promise.all(
      [gameState, gestempelt].map(async (stand) =>
        (await runArenaFixturesNode(stand, alle, disziplin, { mutatoren, nodeTimeoutMs: 540_000 })).map((r) =>
          r.seiten.concat(r.boxscore.map((b) => b.wert)),
        ),
      ),
    );
    expect(JSON.stringify(canyon)).not.toBe(JSON.stringify(standard));
  }, 600_000);

  it("mini-dm: Node und Chromium werten die Pods identisch", async () => {
    const pods = miniDmPods();
    const mutatoren = mutatorenFuer("mini-dm");
    const chromium = await runMiniDmFfaPodFixtures(kontext!.gameState, pods, { mutatoren, k: 4 });
    const node = await runMiniDmFfaPodFixturesNode(kontext!.gameState, pods, { mutatoren, k: 4, nodeTimeoutMs: 540_000 });
    expect(chromium.some((pod) => pod !== null)).toBe(true);
    vergleicheMiniDm(chromium, node);
  }, 600_000);

  // BAHN-POD/BATTLEFIELD-POD (Rebase 11.11.): main hat diese beiden Vier-Team-Pod-Chassis erst
  // nach der PR-Basis bekommen (02.11.) -- `runBahnPodFixturesNode()`/`runBattlefieldPodFixturesNode()`
  // sind deshalb neu in diesem Rebase (s. Kopfkommentar). Beide laufen, GENAU wie Mini-DM, ueber
  // GENAU dasselbe Motor-Skript (`battle-mode.engine.js` im `node:vm`-Kontext mit der Chromium-
  // Mathe-Nachbildung) -- keine eigene Mathe-Nachbildung noetig, nur die Worker-Verdrahtung.
  it.each(["staffel", "takeshis-castle"])("%s-pod: Node und Chromium werten identisch", async (disziplin) => {
    const pods = vierTeamPods(disziplin);
    const mutatoren = mutatorenFuer(disziplin);
    const chromium = await runBahnPodFixtures(kontext!.gameState, disziplin, pods, { mutatoren, k: 4 });
    const node = await runBahnPodFixturesNode(kontext!.gameState, disziplin, pods, { mutatoren, k: 4, nodeTimeoutMs: 540_000 });
    expect(chromium.some((pod) => pod !== null)).toBe(true);
    vergleicheBahnPod(chromium, node);
  }, 600_000);

  it("battlefield-pod: Node und Chromium werten identisch", async () => {
    const pods = vierTeamPods("battlefield");
    const mutatoren = mutatorenFuer("battlefield");
    const chromium = await runBattlefieldPodFixtures(kontext!.gameState, pods, { mutatoren, k: 4 });
    const node = await runBattlefieldPodFixturesNode(kontext!.gameState, pods, { mutatoren, k: 4, nodeTimeoutMs: 540_000 });
    expect(chromium.some((pod) => pod !== null)).toBe(true);
    vergleicheBattlefieldPod(chromium, node);
  }, 600_000);
});
