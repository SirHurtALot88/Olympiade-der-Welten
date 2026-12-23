/**
 * TASK #164 — CI-INVARIANTENTEST (Plan `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md`
 * Abschnitt 6.1/7, PR 0): ein SCHMALER Strukturtest für Battle-Saves, der NUR Strukturregeln prüft,
 * keine Balance-Schwellen — er darf nie wegen Spielbalance rot werden. Läuft im normalen CI
 * (`.github/workflows/ci.yml` Job `full-test-suite` über `npm test`), NICHT im abgeschalteten
 * Nightly-Job (`.github/workflows/ci-nightly.yml` Job `full-season-playthrough`, nur
 * `workflow_dispatch`, s. Kommentar dort).
 *
 * Fährt den echten Wizard-Pfad (`applyNewGameSetup`) + Liga-Draft + zwei Spieltage über den echten
 * Auto-Run (`runLocalMatchdayAutoRun`) — denselben Pfad wie `scripts/e2e-battle-pps-duell.ts` und
 * `scripts/multi-season-smoke.ts --game-mode=battle` (dieser Test ist ihre CI-gebundene, schlanke
 * Variante, lokal gegenprobiert gegen `scripts/e2e-battle-pps-duell.ts 2`). Anders als
 * `tests/battle-mode-pps-duell.test.ts` (konstruierte `LegacyLineupLoadedContext`-Objekte, prüft
 * die Formel) geht dieser Test über den VOLLEN Schreibweg — echte SQLite, `persistence.getSaveById`
 * nach dem Schreiben, nicht das In-Memory-Rückgabeobjekt.
 *
 * GEPRÜFT WIRD NUR, WAS DER PLAN IN ABSCHNITT 6.1/6.2 ALS STRUKTURREGEL NENNT:
 *  - `matchdayIds.length === 20` (die konfigurierte Saisonlänge für Battle Mode)
 *  - 160 Fixtures je Liga im generierten Spielplan (320 insgesamt, 2 Ligen) — steht schon nach
 *    `applyNewGameSetup`, kein Spieltag muss dafür gespielt werden
 *  - jede gebuchte Disziplin-Zeile: `teamPoints ∈ {0,1,2}`
 *  - KEINE Zeile mit `resolutionSource: "pps"` (Rangtabellen-Pfad) in einem Battle-Save, egal ob
 *    arena-aufgelöst oder nicht — das ist die eine Invariante, die K1 (Arena nie am Auto-Run) NICHT
 *    verletzt: die PPS-Duell-Brücke bucht immer 0/1/2, nie die Rangtabelle
 *  - je Fixture: Punkte-Summe genau 2 (3 bei Drei-Punkte-Sieg), Verhältnis-Summe genau 0
 *  - Verhältnis-Summe je Liga in der Tabelle = 0
 *
 * BEWUSST NICHT GEPRÜFT (vor PR 3): ob eine Disziplin über die Arena oder die Brücke lief — dafür
 * gibt es `tests/battle-mode-arena-ausfall-sichtbar.test.ts` (PR 1).
 *
 * PR 3 (K1 — Plan Abschnitt 6.2 #1, Opus-Auflage "Task #164 erweitern"): seit der Arena-Vorlauf-
 * Anbindung laeuft dieser Test mit `arenaModus: "inline"` (ECHTES Chromium, kein Mock) durch den
 * Auto-Run, GENAUSO wie die Skripte in Plan Abschnitt 1.1. Zusaetzliche Invariante, die K1
 * tatsaechlich schliesst statt nur sichtbar zu machen: jede gebuchte Zeile einer Disziplin aus
 * `ARENA_RESOLVED_DISCIPLINE_IDS` traegt ENTWEDER `resolutionSource: "arena"` ODER ein
 * `arenaAusfall` — NIE weder/noch (das waere wieder die stille K1-Luecke von vorher). Das muss nach
 * dem Umbau ueberwiegend mit `"arena"` gruen zeigen, nicht mehr nur mit `nicht_ausgefuehrt`.
 */
import { describe, expect, it } from "vitest";

import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import type { ArenaAusfall } from "@/lib/resolve/legacy-matchday-resolve-types";
import type { DisciplineResultRecord } from "@/lib/data/olyDataTypes";
import { chromiumVerfuegbar } from "@/tests/helpers/chromium-verfuegbar";

/**
 * CI-FIX (25.10., dedizierte Root-Cause-Untersuchung der Mini-DM-CI-Flakiness, s. ausfuehrliche
 * Begruendung in `tests/battle-mode-arena-ausfall-sichtbar.test.ts`): dieser Test faehrt wie jener
 * ECHTES Chromium (`arenaModus: "inline"`) und hatte denselben fehlenden
 * `describe.skipIf(!CHROMIUM_VERFUEGBAR)`-Guard (etabliertes Muster aus
 * `arena-vorlauf-parity.test.ts`, 18.10.). Dieser Test selbst prueft keine "Gegenprobe" gegen
 * Nicht-ARENA_RESOLVED-Zeilen und war deshalb NICHT nachweislich von derselben Assertion
 * betroffen -- er lief ohne Chromium bisher tolerant durch (jeder Ausfall wird als
 * `grund:"chromium_start"` gefangen und von `wederNoch` akzeptiert). Der Guard wird trotzdem
 * ergaenzt, damit dieser Test in `full-test-suite`/`persistenz-suiten` (beide bewusst ohne
 * Chromium) nicht mehr unnoetig den vollen, langsamen Chromium-Pfad versucht, sondern -- wie
 * `arena-vorlauf-parity.test.ts` -- konsistent uebersprungen wird, und in `arena-chromium-tests`
 * (OLY_ARENA_CHROMIUM_PFLICHT=1) weiterhin echt mit Chromium laeuft.
 */
const CHROMIUM_VERFUEGBAR = chromiumVerfuegbar();
const CHROMIUM_PFLICHT = process.env.OLY_ARENA_CHROMIUM_PFLICHT === "1";
const UEBERSPRINGEN = !CHROMIUM_VERFUEGBAR && !CHROMIUM_PFLICHT;

// Zwei Spieltage reichen für die Strukturprüfung (die 20/160/160-Zahlen stehen ohnehin schon nach
// dem Setup, s.o.) und halten die CI-Laufzeit niedrig — lokal gegen 2 und 3 Spieltage gemessen,
// beide ~2:50–3:05 min (die AI-Draft-Zuteilung für 32 Teams dominiert, nicht die Spieltagszahl).
// PR 3: mit echtem Arena-Vorlauf (`arenaModus: "inline"`) kommt je Spieltag bis zu zweimal
// `runBattleModeArenaMatchday()` dazu (gemessen 10-18s je Disziplin lokal, Plan Abschnitt 2.6) —
// der Timeout unten ist deshalb grosszuegiger als die reine Vorher-Zahl.
const SPIELTAGE = 2;
// OPUS-REVIEW PR #1290 (CI-Rotfall Run 39162748229, "expected 0 to be greater than 0" in Zeile
// "arenaDisziplinenZeilen.length"): der Disziplin-Spielplan haengt an der ZUFAELLIGEN saveId
// (`new-game-<Date.now()>-<zufall>`, Saat in `buildSeasonSeededDisciplineSchedule()`). Nachgerechnet
// ueber 3000 zufaellige saveIds: in 0,83 % aller frischen Battle-Saves steht an Spieltag 1 UND 2
// KEINE einzige Disziplin aus `ARENA_RESOLVED_DISCIPLINE_IDS` (an Spieltag 1 allein in 11 %). Dann
// gibt es per Konstruktion keine Arena-Zeile, egal ob die Arena laeuft -- die K1-Pruefung unten war
// damit ein Zufallstreffer, keine Aussage ueber den Code. Deshalb: mindestens SPIELTAGE spielen und
// danach so lange weiter, bis ein arena-aufgeloester Slot gespielt wurde (hoechstens
// MAX_SPIELTAGE; dass sechs Spieltage am Stueck keine Arena-Disziplin tragen, kommt bei 13 von 20
// arena-aufgeloesten Disziplinen praktisch nicht vor -- und waere dann ein echter Spielplan-Befund).
const MAX_SPIELTAGE = 6;

function frischerDienst() {
  process.env.OLY_APP_SQLITE_PATH = `/tmp/oly-battle-invarianten-${Math.random().toString(36).slice(2)}.sqlite`;
  return createPersistenceService();
}

describe.skipIf(UEBERSPRINGEN)(
  "Task #164 · Battle-Save-Invarianten über den echten Wizard-/Auto-Run-Pfad",
  () => {
  if (CHROMIUM_PFLICHT && !CHROMIUM_VERFUEGBAR) {
    it("OLY_ARENA_CHROMIUM_PFLICHT=1, aber kein Chromium gefunden -- Install-Schritt dieses Jobs pruefen", () => {
      throw new Error(
        "Dieser CI-Job setzt OLY_ARENA_CHROMIUM_PFLICHT=1 (Chromium MUSS installiert sein), aber " +
          "chromiumVerfuegbar() fand keines. Vermutlich ist der \"npx playwright install chromium\"-" +
          "Schritt dieses Jobs fehlgeschlagen oder wurde entfernt.",
      );
    });
    return;
  }
  it(
    "20 Spieltage, 160 Fixtures je Liga, teamPoints ∈ {0,1,2}, nie rank_to_points, Verhältnis-Summe 0",
    async () => {
      const persistence = frischerDienst();
      persistence.bootstrapSingleplayerSave();
      const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
      const preview = previewNewGameSetup(input);
      expect(preview.blockers).toEqual([]);
      const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
      const saveId = angelegt.save.saveId;

      // STRUKTUR SOFORT NACH DEM ANLEGEN — der ganze Spielplan steht schon beim Setup
      // (lib/season/season-fixture-schedule.ts), kein Spieltag muss dafür gespielt werden.
      const frisch = persistence.getSaveById(saveId)!;
      expect(isBattleModeSave(frisch.gameState)).toBe(true);
      expect(frisch.gameState.season.matchdayIds.length).toBe(20);
      const schedule = (frisch.gameState.seasonState.schedule ?? []) as Array<{ leagueTier?: string | null }>;
      const fixturesProLiga = new Map<string, number>();
      for (const fixture of schedule) {
        const tier = fixture.leagueTier ?? "unbekannt";
        fixturesProLiga.set(tier, (fixturesProLiga.get(tier) ?? 0) + 1);
      }
      expect(fixturesProLiga.get("liga1")).toBe(160);
      expect(fixturesProLiga.get("liga2")).toBe(160);

      // Liga-Draft (AI befüllt alle 32 Kader) — derselbe Weg wie
      // app/api/new-game/route.ts (kickoffLeagueSetupDraft), hier synchron für den Test.
      const draft = await fuehreLigaSetupDraftAus({
        persistence,
        saveId,
        seasonId: frisch.gameState.season.id,
        callerWritableTeamIds: null,
        excludeTeamIds: [],
        logPrefix: "[test-164]",
      });
      expect(draft.status).toBe("ready");
      const nachDraft = persistence.getSaveById(saveId)!;
      expect(nachDraft.gameState.rosters.length).toBeGreaterThan(0);
      persistence.saveSingleplayerState(
        saveId,
        applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
      );

      const spielplan = (persistence.getSaveById(saveId)!.gameState.seasonState.disciplineSchedule ?? []) as Array<{
        matchdayId: string;
        discipline1?: { disciplineId?: string | null } | null;
        discipline2?: { disciplineId?: string | null } | null;
      }>;
      const arenaSlotsAn = (matchdayId: string) => {
        const eintrag = spielplan.find((zeile) => zeile.matchdayId === matchdayId);
        return [eintrag?.discipline1?.disciplineId, eintrag?.discipline2?.disciplineId].filter(
          (id): id is string => typeof id === "string" && ARENA_RESOLVED_DISCIPLINE_IDS.has(id),
        );
      };
      const gespielteArenaSlots: string[] = [];
      const gespielteSpieltage: string[] = [];

      for (let index = 0; index < MAX_SPIELTAGE; index += 1) {
        if (index >= SPIELTAGE && gespielteArenaSlots.length > 0) break;
        const aktuell = persistence.getSaveById(saveId)!;
        const seasonId = aktuell.gameState.season.id;
        const matchdayId = aktuell.gameState.matchdayState.matchdayId;
        gespielteSpieltage.push(matchdayId);
        gespielteArenaSlots.push(...arenaSlotsAn(matchdayId).map((id) => `${matchdayId}:${id}`));
        const lauf = await runLocalMatchdayAutoRun(
          {
            saveId,
            seasonId,
            matchdayId,
            source: "sqlite",
            execute: true,
            dryRun: false,
            confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
            options: {
              includeWarningLineups: true,
              overwriteExistingLineups: true,
              stopOnTie: false,
              advanceAfterCashApply: false,
              // PR 3 (K1): explizit statt den Service-Default zu vertrauen — Skripte/Tests warten
              // synchron auf den echten Arena-Vorlauf (Plan Abschnitt 1.1/2.4).
              arenaModus: "inline",
            },
          },
          persistence,
        );
        expect(lauf.ok, `Auto-Run Spieltag ${index + 1} (${matchdayId}): ${lauf.blockingReasons.join(" | ")}`).toBe(true);

        const adv = await executeMatchdayAdvance(
          { saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
          persistence,
        );
        expect(adv.ok && adv.applied, `Spieltagswechsel nach ${matchdayId}: ${adv.blockingReasons?.join(" | ") ?? ""}`).toBe(true);
      }

      const ende = persistence.getSaveById(saveId)!;
      const zeilen = ende.gameState.seasonState.disciplineResults ?? [];
      expect(zeilen.length).toBeGreaterThan(0);

      // KEINE Zeile mit teamPoints außerhalb {0,1,2,3} (3 = Drei-Punkte-Regel, 5er/6er-Disziplin).
      const verletztTeamPoints = zeilen.filter((zeile) => !([0, 1, 2, 3] as const).includes(zeile.teamPoints as 0 | 1 | 2 | 3));
      expect(verletztTeamPoints, JSON.stringify(verletztTeamPoints.slice(0, 3))).toHaveLength(0);

      // KEINE Zeile mit resolutionSource "pps" (Rangtabellen-Pfad) in einem Battle-Save.
      const rangpfadZeilen = zeilen.filter((zeile) => zeile.resolutionSource === "pps");
      expect(rangpfadZeilen, JSON.stringify(rangpfadZeilen.slice(0, 3))).toHaveLength(0);
      // ... und kein pointSource, der mit "rank_to_points" beginnt (derselbe Rangpfad, andere Spur).
      const rankToPointsZeilen = zeilen.filter((zeile) => (zeile.pointSource ?? "").startsWith("rank_to_points"));
      expect(rankToPointsZeilen, JSON.stringify(rankToPointsZeilen.slice(0, 3))).toHaveLength(0);

      // Je Fixture: Punkte-Summe genau 2 (Drei-Punkte-Regel: 3 bei 3:0 in 5er/6er-Disziplin), Verhältnis-Summe genau 0.
      const proFixture = new Map<string, DisciplineResultRecord[]>();
      for (const zeile of zeilen) {
        const schluessel = `${zeile.matchdayResultId}|${zeile.disciplineId}`;
        proFixture.set(schluessel, [...(proFixture.get(schluessel) ?? []), zeile]);
      }
      let gepruefteFixtures = 0;
      let fixtureFehler = 0;
      for (const gruppe of proFixture.values()) {
        const byTeam = new Map(gruppe.map((zeile) => [zeile.teamId, zeile] as const));
        for (const zeile of gruppe) {
          if (!zeile.opponentTeamId || zeile.teamId > zeile.opponentTeamId) continue;
          const gegner = byTeam.get(zeile.opponentTeamId);
          if (!gegner) continue;
          gepruefteFixtures += 1;
          const punkteSumme = (zeile.teamPoints ?? 0) + (gegner.teamPoints ?? 0);
          const verhaeltnisSumme = (zeile.verhaeltnis ?? 0) + (gegner.verhaeltnis ?? 0);
          const dreiPunkteSieg = punkteSumme === 3 && Math.max(zeile.teamPoints ?? 0, gegner.teamPoints ?? 0) === 3;
          if ((punkteSumme !== 2 && !dreiPunkteSieg) || verhaeltnisSumme !== 0) fixtureFehler += 1;
        }
      }
      expect(gepruefteFixtures).toBeGreaterThan(0);
      expect(fixtureFehler).toBe(0);

      // Verhältnis-Summe je Liga in der Tabelle = 0.
      const standings = ende.gameState.seasonState.standings ?? {};
      const leagueByTeamId = ende.gameState.seasonState.leagueByTeamId ?? {};
      const summeJeLiga = new Map<string, number>();
      for (const [teamId, zeile] of Object.entries(standings)) {
        const tier = leagueByTeamId[teamId] ?? "unbekannt";
        summeJeLiga.set(tier, (summeJeLiga.get(tier) ?? 0) + (zeile.verhaeltnis ?? 0));
      }
      expect(summeJeLiga.get("liga1")).toBe(0);
      expect(summeJeLiga.get("liga2")).toBe(0);

      // PR 3 (K1 — Plan Abschnitt 6.2 #1): keine Zeile einer arena-aufgelösten Disziplin bleibt
      // weder/noch — entweder lief die Arena (`resolutionSource: "arena"`), oder ein Ausfall ist
      // erklärt (`arenaAusfall`). Ein `nicht_ausgefuehrt` wäre vor PR 3 der einzige Fall gewesen;
      // nach dem Umbau zeigt dieser Test überwiegend `"arena"`.
      const arenaDisziplinenZeilen = zeilen.filter((zeile) => ARENA_RESOLVED_DISCIPLINE_IDS.has(zeile.disciplineId));
      expect(gespielteArenaSlots.length, `kein arena-aufgeloester Slot in ${gespielteSpieltage.join(", ")} (saveId ${saveId})`).toBeGreaterThan(0);
      expect(arenaDisziplinenZeilen.length, `gespielte Arena-Slots: ${gespielteArenaSlots.join(", ")}`).toBeGreaterThan(0);
      // BAHN-POD (02.11.): Takeshi's Castle/Staffel sind arena-aufgeloest UND Pod-Disziplinen -- an
      // Pod-Tagen lief die Arena als Vier-Team-Rennen (`resolutionSource: "mini_dm_pod"` mit
      // `miniDmPod.quelle === "bahn"`). Das zaehlt hier wie `"arena"`: der Motor lief, gebucht ist sein Ergebnis.
      const istArenaGelaufen = (zeile: DisciplineResultRecord) =>
        zeile.resolutionSource === "arena" || (zeile.resolutionSource === "mini_dm_pod" && zeile.miniDmPod?.quelle === "bahn");
      const wederNoch = arenaDisziplinenZeilen.filter(
        (zeile) => !istArenaGelaufen(zeile) && !(zeile.arenaAusfall as ArenaAusfall | null | undefined),
      );
      expect(wederNoch, JSON.stringify(wederNoch.slice(0, 3))).toHaveLength(0);
      const arenaZeilen = arenaDisziplinenZeilen.filter(istArenaGelaufen);
      const ausfallZeilen = arenaDisziplinenZeilen.filter((zeile) => zeile.arenaAusfall);
      // Nur selbst gemessene Zahlen (CLAUDE.md): dieser Lauf hat {arenaZeilen.length} von
      // {arenaDisziplinenZeilen.length} arena-aufgelösten Zeilen über die Arena gebucht.
      console.log(
        `[test-164-pr3] arena=${arenaZeilen.length} ausfall=${ausfallZeilen.length} gesamt=${arenaDisziplinenZeilen.length}` +
          (ausfallZeilen.length > 0
            ? ` gruende=${[...new Set(ausfallZeilen.map((z) => (z.arenaAusfall as ArenaAusfall).grund))].join(",")}`
            : ""),
      );
      // KEIN `nicht_ausgefuehrt` mehr unter echtem Chromium -- das waere wieder die K1-Luecke.
      const nichtAusgefuehrt = ausfallZeilen.filter((z) => (z.arenaAusfall as ArenaAusfall).grund === "nicht_ausgefuehrt");
      expect(nichtAusgefuehrt, JSON.stringify(nichtAusgefuehrt.slice(0, 3))).toHaveLength(0);
    },
    // PR 3: bis zu zwei Arena-Disziplinen je Spieltag (WEG B), je 10-18s gemessen lokal (Plan
    // Abschnitt 2.6) -- plus die bestehenden ~3 min AI-Draft-Zuteilung.
    // 23.12.: auf 700 s angehoben, in der CI zweimal knapp ueber 420 s (437 s, 438 s); lokal 300 s.
    700_000,
  );
  },
);
