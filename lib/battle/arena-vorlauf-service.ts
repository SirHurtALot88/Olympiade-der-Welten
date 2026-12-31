import type { ArenaVorlaufDisziplinEintrag, ArenaVorlaufRecord, ArenaVorlaufStatus, GameState } from "@/lib/data/olyDataTypes";
import { loadAllLocalLegacyLineupContexts } from "@/lib/lineups/legacy-lineup-local-service";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { resolveMatchdayMutatorTraitsForDiscipline } from "@/lib/lineups/legacy-lineup-modifiers";
import type { PpTagesKurve } from "@/lib/resolve/pp-tages-kurve";
import {
  ARENA_RESOLVED_DISCIPLINE_IDS,
  runBattleModeArenaMatchday,
  type ArenaTeamPointsOverride,
} from "@/lib/resolve/battle-mode-arena-team-points";
import type { ArenaAusfall, ArenaAusfallGrund } from "@/lib/resolve/legacy-matchday-resolve-types";
import type {
  runArenaFixtures,
  RunArenaFixturesOptions,
  runBahnPodFixtures,
  RunBahnPodFixturesOptions,
  runBattlefieldPodFixtures,
  RunBattlefieldPodFixturesOptions,
  runMiniDmFfaPodFixtures,
  RunMiniDmFfaPodFixturesOptions,
} from "@/lib/battle/arena-headless-runner";
import {
  runArenaFixturesNode,
  runBahnPodFixturesNode,
  runBattlefieldPodFixturesNode,
  runMiniDmFfaPodFixturesNode,
} from "@/lib/battle/arena-node-runner";
import {
  berechneArenaEingabeHash,
  berechneBahnPodEingabeHash,
  berechneBattlefieldPodEingabeHash,
  berechneMiniDmFfaEingabeHash,
} from "@/lib/battle/arena-eingabe-hash";
import {
  BAHN_POD_VORLAUF_AKTIV,
  BATTLEFIELD_POD_VORLAUF_AKTIV,
  MINI_DM_FFA_VORLAUF_AKTIV,
  TDM_GEFECHT_VORLAUF_AKTIV,
} from "@/lib/battle/arena-resolved-disciplines";
import { runBahnPodMatchday } from "@/lib/resolve/bahn-pod-matchday";
import { istRechenVorratAktiv, vorratStand } from "@/lib/battle/arena-rechen-vorrat";
import { istAbgabeFest } from "@/lib/lineups/matchday-lineup-lock";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { istBahnPodDisziplin, type BahnPodRohdaten } from "@/lib/resolve/bahn-pod-resolve";
import { getPodsForMatchday, resolvePodPlayerCountForMatchday } from "@/lib/season/mini-dm-pod-schedule";

import { BATTLEFIELD_DISCIPLINE_ID, getSeasonDisciplineSchedule, MINI_DM_DISCIPLINE_ID, TDM_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";
import { runBattlefieldPodMatchday } from "@/lib/resolve/battlefield-pod-matchday";
import {
  runMiniDmFfaMatchday,
  resolveMiniDmFfaPlayerCountForMatchday,
} from "@/lib/resolve/mini-dm-ffa-matchday";
import type { BattlefieldPodRohdaten, MiniDmFfaPodRohdaten } from "@/lib/resolve/mini-dm-pod-resolve";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { requireLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import type { PersistenceService } from "@/lib/persistence/types";
import {
  beginArenaVorlauf,
  buildMatchdayResolveSignature,
  ensureMatchdayResolveSnapshot,
  finishArenaVorlauf,
  readArenaVorlaufRecord,
  writeMatchdayResolveSnapshot,
  type MatchdayResolveScope,
  baueArenaVorschauPayload,
} from "@/lib/foundation/matchday-resolve-snapshot";
import type { LegacyMatchdayResolvePreviewPayload } from "@/lib/foundation/legacy-matchday-resolve-preview-service";
import type { LegacyResolvePreviewOptions } from "@/lib/lineups/legacy-lineup-types";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { mitChromiumSemaphor } from "@/lib/battle/arena-chromium-semaphor";
import type { SupportWerte } from "@/lib/resolve/arena-support";
import type { Begegnung } from "@/lib/beziehungen/begegnungen";
import type { Karte } from "@/lib/resolve/schiri-karten";
import { einsatzJeSpieler, einsatzPpFuer, type EinsatzAktion } from "@/lib/resolve/einsatz-pp";
import type { ArenaVorfall } from "@/lib/verletzung/verletzungs-moment";

/**
 * ECHTER ROLLBACK-MECHANISMUS (OPUS-REVIEW, PR 5, Pflicht-Fix 8): `MINI_DM_FFA_VORLAUF_AKTIV`
 * (arena-resolved-disciplines.ts) ist eine reine Code-Konstante -- ein Abschalten braucht Commit +
 * CI + Deploy + Docker-Build, nicht "eine Zeile, kein Deploy-Wettlauf", wie der Kommentar dort es
 * behauptet. DIESE Datei ist bewusst der Ort fuer die Umgebungsvariable (nicht
 * arena-resolved-disciplines.ts): jene Datei ist client-importierbar (`FoundationBattleArenaHost.tsx`,
 * s. ihr eigener Kopfkommentar) und darf deshalb kein `process.env` lesen -- `arena-vorlauf-service.ts`
 * laeuft dagegen ausschliesslich serverseitig.
 *
 * `OLY_MINI_DM_FFA_VORLAUF=aus` auf dem Server (`deploy/hetzner/.env`, s. `.env.example` dort)
 * schaltet den Mini-DM-FFA-Vorlauf ab. **KORRIGIERT nach der zweiten Opus-Review-Runde (24.10.):**
 * ein blosser Container-NEUSTART reicht NICHT -- `docker-compose.yml` reicht die Variable per
 * `${OLY_MINI_DM_FFA_VORLAUF:-}`-Interpolation durch, und diese Interpolation liest Compose nur
 * beim ERSTELLEN/NEU-ERSTELLEN des Containers (`docker compose up -d`), nicht bei einem blossen
 * `docker restart` auf dem bereits laufenden Container (der behaelt die beim letzten `up`
 * eingefrorene Umgebung, `.env` wird dabei nicht neu gelesen). Auf dem Server also: Eintrag in
 * `deploy/hetzner/.env` setzen, dann `docker compose up -d` im Repo-Verzeichnis -- genau derselbe
 * Mechanismus wie beim Geschwister-Notschalter `OLY_ARENA_TIER_PARALLEL` (PR #1290,
 * battle-mode-arena-team-points.ts). Jeder andere Wert (inkl. fehlend/leer) laesst
 * `MINI_DM_FFA_VORLAUF_AKTIV` unveraendert wirken (Code-Konstante bleibt die Grundeinstellung).
 *
 * WICHTIG, UND DAS GEHOERT IN JEDE ROLLBACK-ENTSCHEIDUNG: das Abschalten wirkt nur VORWAERTS, auf
 * Spieltage, deren Vorlauf NACH dem `docker compose up -d` beginnt. Ein Mini-DM-Spieltag, dessen
 * Snapshot VOR dem Abschalten bereits mit `quelle: "ffa"` fertiggestellt wurde, bucht beim
 * Season-Finish WEITERHIN mit diesem bereits berechneten FFA-Ergebnis -- `kickoffArenaMatchdayApply`
 * liest den fertigen Snapshot, nicht den aktuellen Wert dieses Schalters. Das ist erwartbar
 * (derselbe Snapshot-vorher, buchen-nachher-Grundsatz wie bei jeder anderen Arena-Disziplin), aber
 * ausdruecklich festgehalten, damit niemand nach einem Abschalten einen bereits "ffa"-gebuchten
 * Spieltag als Bug meldet.
 */
/**
 * BAHN-POD-NOTSCHALTER (02.11.), dieselbe Bauart wie `OLY_MINI_DM_FFA_VORLAUF` direkt darunter:
 * `OLY_BAHN_POD_VORLAUF=aus` in `deploy/hetzner/.env`, dann `docker compose up -d`. Wirkt nur
 * vorwaerts (bereits fertige Snapshots buchen weiter mit ihrem Rennen). Abgeschaltet werden die Pods
 * von Takeshi's Castle/Staffel ueber den PPS-Pod gewertet, s. `BAHN_POD_VORLAUF_AKTIV`.
 */
function istBahnPodVorlaufAktiv(): boolean {
  const raw = typeof process !== "undefined" ? process.env?.OLY_BAHN_POD_VORLAUF?.trim().toLowerCase() : undefined;
  if (raw === "aus") {
    return false;
  }
  return BAHN_POD_VORLAUF_AKTIV;
}

function istMiniDmFfaVorlaufAktiv(): boolean {
  // Trim + Kleinschreibung, angeglichen an `resolveArenaTierParallelEnabled()`
  // (battle-mode-arena-team-points.ts) -- derselbe Normalisierungs-Stil fuer denselben "Server-
  // Notschalter"-Zweck.
  const raw = typeof process !== "undefined" ? process.env?.OLY_MINI_DM_FFA_VORLAUF?.trim().toLowerCase() : undefined;
  if (raw === "aus") {
    return false;
  }
  return MINI_DM_FFA_VORLAUF_AKTIV;
}

/**
 * BATTLEFIELD-POD (02.11. abends): derselbe Server-Notschalter wie oben, eigene Variable
 * `OLY_BATTLEFIELD_POD_VORLAUF=aus` (in `deploy/hetzner/.env`, danach `docker compose up -d`, s. die
 * Anmerkung oben zum blossen Neustart). Schaltet nur das Gefecht je Ort ab; der Battlefield-Pod bucht
 * dann wieder ueber den PPS-Pod. Wirkt wie bei Mini-DM nur vorwaerts.
 */
function istBattlefieldPodVorlaufAktiv(): boolean {
  const raw = typeof process !== "undefined" ? process.env?.OLY_BATTLEFIELD_POD_VORLAUF?.trim().toLowerCase() : undefined;
  if (raw === "aus") {
    return false;
  }
  return BATTLEFIELD_POD_VORLAUF_AKTIV;
}

/**
 * TDM-GEFECHT (TDM-Gefecht-Verdrahtung 11.11.): derselbe Server-Notschalter-Typ wie die drei
 * oben, eigene Variable `OLY_TDM_GEFECHT_VORLAUF=aus` (in `deploy/hetzner/.env`, danach
 * `docker compose up -d`, s. die Anmerkung oben zum blossen Neustart). ANDERS ALS Mini-DM/
 * Battlefield/Bahn-Pod schaltet dieser Schalter keinen eigenen Zweig in `fuehreVorlaufAus()`
 * ab, sondern nimmt "tdm" aus `kandidaten` heraus (s. `determineArenaDisciplineContexts()`
 * unten) -- TDM ist ein normales Zweier-Duell und steht deshalb selbst in
 * `ARENA_RESOLVED_DISCIPLINE_IDS`; ohne diese zusaetzliche Pruefung wuerde der generische Weg B
 * (Zeile "if (d1 && ARENA_RESOLVED_DISCIPLINE_IDS.has(d1))") TDM auch bei `aus` weiter aufnehmen.
 * `false` laesst den Spieltag auf die PPS-Duell-Bruecke zurueckfallen (keine Mitgliedschaft in
 * `arenaDisciplineIds` fuer diesen einen Aufruf).
 */
function istTdmGefechtVorlaufAktiv(): boolean {
  const raw = typeof process !== "undefined" ? process.env?.OLY_TDM_GEFECHT_VORLAUF?.trim().toLowerCase() : undefined;
  if (raw === "aus") {
    return false;
  }
  return TDM_GEFECHT_VORLAUF_AKTIV;
}

/**
 * ARENA-VORLAUF (PR 3, K1 — `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md`
 * Abschnitt 2, insb. 2.2/2.6/2.7/5.2). DER EINE ORT, an dem ein Battle-Spieltag die Arena
 * tatsaechlich anwirft — Auto-Run (`matchday-auto-run-service.ts`), Kickoff
 * (`arena-matchday-resolve-service.ts`, ab PR 3 nur noch ein Mantel darum) und die
 * Lineup-/Arena-Base-Routen rufen alle hierher, statt je eine eigene Arena-Startlogik zu halten.
 *
 * GRUNDSATZ (Plan 2.1): der Vorlauf rechnet, SOBALD das Feld eines Spieltags steht — am Snapshot,
 * nicht beim Buchen. Die Buehne zeigt danach Arena-Zeilen, der Auto-Run bucht genau diesen
 * Snapshot. Im Buchungspfad startet dadurch kein Chromium mehr (`resolveMatchdayPreviewToBook()`
 * liest nur noch, s. `matchday-resolve-snapshot.ts`).
 */

/**
 * `"quick-sim"` (27.10.): NUR der "⏩ Quick-Sim"-Knopf der Buehne -- wartet auf einen Node-Vorlauf
 * (`beschleunigeArenaVorlaufPerQuickSim()`), nie auf Chromium; scheitert Node, verhaelt er sich wie
 * `"hintergrund"`.
 */
export type ArenaModus = "hintergrund" | "inline" | "aus" | "quick-sim";

export type ArenaVorlaufKickoffErgebnis = {
  /** `false`: Manager Mode oder keine arena-aufgeloeste Disziplin an D1/D2 — der Aufrufer bucht wie bisher. */
  applicable: boolean;
  status: ArenaVorlaufStatus | null;
  record: ArenaVorlaufRecord | null;
};

/**
 * Timeout-Budget (Opus-Auflage, Plan Abschnitt 9 Punkt 1): per ENV konfigurierbar, Standard an der
 * `scripts/messe-arena-spieltag.ts`-Messung orientiert (Median 12,7s lokal, 4 Kerne — der hier
 * gewartete Teil ist NICHT die ganze Simulation, s. `arena-headless-runner.ts`s
 * `wartenAufMotor()`: er deckt nur das Laden/Neueinhaengen des Motors je Fixture ab, nicht das
 * synchrone `spieleFeldspiel()`/... selbst, das danach ohne eigenes Timeout rechnet). 20s Standard
 * x spaetestens auf dem CX23 (Faktor 1,5-2 laut Plan-Hochrechnung, dort noch nicht live gemessen)
 * ist knapp mehr als das geforderte 3x des lokalen Medians (12,7s) -- deshalb per ENV erhoehbar,
 * OHNE einen Deploy abzuwarten, bis die echte CX23-Zahl aus Abschnitt 6.3 vorliegt.
 */
export function resolveArenaSeitenTimeoutMs(): number {
  const raw = process.env.OLY_ARENA_SEITEN_TIMEOUT_MS;
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20_000;
}

/**
 * WELCHE arena-aufgeloesten Disziplinen (0, 1 oder 2, WEG B) an diesem Spieltag D1/D2 sind.
 * Verschoben aus `arena-matchday-resolve-service.ts` (dort bis PR 3 eine private Funktion) —
 * EINE Implementierung, jetzt von Vorlauf UND Kickoff-Mantel genutzt, statt einer zweiten Kopie.
 */
export function determineArenaDisciplineContexts(
  contextResults: ReturnType<typeof loadAllLocalLegacyLineupContexts>,
): {
  contexts: LegacyLineupLoadedContext[];
  arenaDisciplineIds: string[];
  mutatorTraitsByDisciplineId: Map<string, string[]>;
  /**
   * MINI-DM-FFA (PR 5 des 6-PR-Opus-Plans 21.10.): `true`, wenn Mini-DM an diesem Spieltag an D1
   * ODER D2 steht UND `MINI_DM_FFA_VORLAUF_AKTIV` an ist. ABSICHTLICH NICHT Teil von `kandidaten`/
   * `arenaDisciplineIds` -- Mini-DM hat keinen Eintrag in `ARENA_RESOLVED_DISCIPLINE_IDS` (eigener
   * Pod-Resolve-Pfad, kein Zweier-Duell-Chassis, s. Kommentar an `MINI_DM_FFA_VORLAUF_AKTIV`,
   * arena-resolved-disciplines.ts) und wuerde im generischen `runBattleModeArenaMatchday()`-Loop
   * (`fuehreVorlaufAus()` unten) falsch dispatcht. `false`, solange `MINI_DM_FFA_VORLAUF_AKTIV` aus
   * ist -- der Rollback-Schalter wirkt dadurch schon hier, nicht erst im Vorlauf selbst.
   */
  miniDmPresent: boolean;
  /**
   * BATTLEFIELD-POD (02.11. abends): `true`, wenn Battlefield an D1 ODER D2 steht UND
   * `BATTLEFIELD_POD_VORLAUF_AKTIV` an ist — dieselbe Rolle wie `miniDmPresent`, eigener Zweig in
   * `fuehreVorlaufAus()` (kein Eintrag in `ARENA_RESOLVED_DISCIPLINE_IDS`).
   */
  battlefieldPresent: boolean;
} {
  const contexts = contextResults.flatMap((result) => (result.ok ? [result.context] : []));
  const kandidaten = new Set<string>();
  let miniDmPresent = false;
  let battlefieldPresent = false;
  // TDM-GEFECHT (s. istTdmGefechtVorlaufAktiv() oben): "tdm" ist Mitglied von
  // `ARENA_RESOLVED_DISCIPLINE_IDS` (normales Zweier-Duell, kein eigener Pod-Zweig wie Mini-DM/
  // Battlefield), der Notschalter muss die generische Mitgliedschaftspruefung deshalb HIER
  // zusaetzlich einschraenken statt (wie bei den Pod-Disziplinen) einen separaten Zweig zu gaten.
  const tdmGefechtAktiv = istTdmGefechtVorlaufAktiv();
  for (const context of contexts) {
    const d1 = context.contextMeta.d1DisciplineId;
    const d2 = context.contextMeta.d2DisciplineId;
    if (d1 && ARENA_RESOLVED_DISCIPLINE_IDS.has(d1) && (d1 !== TDM_DISCIPLINE_ID || tdmGefechtAktiv)) kandidaten.add(d1);
    if (d2 && ARENA_RESOLVED_DISCIPLINE_IDS.has(d2) && (d2 !== TDM_DISCIPLINE_ID || tdmGefechtAktiv)) kandidaten.add(d2);
    if (istMiniDmFfaVorlaufAktiv() && (d1 === MINI_DM_DISCIPLINE_ID || d2 === MINI_DM_DISCIPLINE_ID)) {
      miniDmPresent = true;
    }
    if (istBattlefieldPodVorlaufAktiv() && (d1 === BATTLEFIELD_DISCIPLINE_ID || d2 === BATTLEFIELD_DISCIPLINE_ID)) {
      battlefieldPresent = true;
    }
  }
  const mutatorTraitsByDisciplineId = new Map<string, string[]>();
  const basis = contexts[0];
  if (basis) {
    for (const disciplineId of kandidaten) {
      mutatorTraitsByDisciplineId.set(
        disciplineId,
        resolveMatchdayMutatorTraitsForDiscipline({
          saveId: basis.saveId,
          seasonId: basis.seasonId,
          matchdayId: basis.matchdayId,
          d1DisciplineId: basis.contextMeta.d1DisciplineId,
          d2DisciplineId: basis.contextMeta.d2DisciplineId,
          disciplineId,
        }) ?? [],
      );
    }
    if (miniDmPresent) {
      mutatorTraitsByDisciplineId.set(
        MINI_DM_DISCIPLINE_ID,
        resolveMatchdayMutatorTraitsForDiscipline({
          saveId: basis.saveId,
          seasonId: basis.seasonId,
          matchdayId: basis.matchdayId,
          d1DisciplineId: basis.contextMeta.d1DisciplineId,
          d2DisciplineId: basis.contextMeta.d2DisciplineId,
          disciplineId: MINI_DM_DISCIPLINE_ID,
        }) ?? [],
      );
    }
    if (battlefieldPresent) {
      mutatorTraitsByDisciplineId.set(
        BATTLEFIELD_DISCIPLINE_ID,
        resolveMatchdayMutatorTraitsForDiscipline({
          saveId: basis.saveId,
          seasonId: basis.seasonId,
          matchdayId: basis.matchdayId,
          d1DisciplineId: basis.contextMeta.d1DisciplineId,
          d2DisciplineId: basis.contextMeta.d2DisciplineId,
          disciplineId: BATTLEFIELD_DISCIPLINE_ID,
        }) ?? [],
      );
    }
  }
  return { contexts, arenaDisciplineIds: [...kandidaten], mutatorTraitsByDisciplineId, miniDmPresent, battlefieldPresent };
}

/**
 * BAHN-POD (02.11.): Takeshi's Castle/Staffel an einem Spieltag MIT Pods laufen nicht als Zweier-Duell
 * (`arenaDisciplineIds`), sondern als Vier-Team-Rennen (`bahnPodDisciplineIds`) -- das Duell wuerde
 * ohnehin vom Pod ueberstimmt (Pod-Vorrang in der Resolve-Engine) und kostete nur einen Chromium-Lauf.
 * Mit abgeschaltetem Notschalter faellt die Disziplin aus beiden Listen (PPS-Pod in der Engine).
 * Ohne Pods (Liga nicht durch 4 teilbar) bleibt sie beim Duell. Exportiert fuer Tests.
 */
export function teileBahnPodDisziplinenAb(
  gameState: GameState,
  scope: MatchdayResolveScope,
  arenaDisciplineIds: readonly string[],
  bahnPodVorlaufAktiv: boolean = istBahnPodVorlaufAktiv(),
): { arenaDisciplineIds: string[]; bahnPodDisciplineIds: string[] } {
  const duell: string[] = [];
  const pod: string[] = [];
  for (const disciplineId of arenaDisciplineIds) {
    let hatPods = false;
    if (istBahnPodDisziplin(disciplineId)) {
      try {
        hatPods = getPodsForMatchday(gameState, scope.matchdayId, disciplineId, { saveId: scope.saveId }).length > 0;
      } catch {
        hatPods = false;
      }
    }
    if (!hatPods) duell.push(disciplineId);
    else if (bahnPodVorlaufAktiv) pod.push(disciplineId);
  }
  return { arenaDisciplineIds: duell, bahnPodDisciplineIds: pod };
}

function ermittleAnwendbarkeit(persistence: PersistenceService, scope: MatchdayResolveScope) {
  const { save } = requireLocalPersistedSave(persistence, scope.saveId);
  if (!isBattleModeSave(save.gameState)) {
    return { applicable: false as const, gameState: save.gameState };
  }
  // Welche Disziplinen dran sind, haengt nur am Spieltag: EIN Team reicht, alle zu laden kostete bei jeder Abgabe messbar Zeit (28.12.).
  let contextResults: ReturnType<typeof loadAllLocalLegacyLineupContexts> = [];
  for (const team of save.gameState.teams) {
    contextResults = loadAllLocalLegacyLineupContexts({ ...scope, teamIds: [team.teamId] }, persistence);
    if (contextResults.some((result) => result.ok)) break;
  }
  const ermittelt = determineArenaDisciplineContexts(contextResults);
  const { mutatorTraitsByDisciplineId, miniDmPresent, battlefieldPresent } = ermittelt;
  const { arenaDisciplineIds, bahnPodDisciplineIds } = teileBahnPodDisziplinenAb(save.gameState, scope, ermittelt.arenaDisciplineIds);
  // MINI-DM-FFA (PR 5): ein Spieltag mit Mini-DM an D1/D2, aber OHNE jede andere arena-aufgeloeste
  // Disziplin, ist jetzt EBENFALLS anwendbar -- vorher (`arenaDisciplineIds.length === 0`) haette der
  // Vorlauf fuer einen solchen Spieltag nie angefangen, und `fuehreVorlaufAus()` haette den
  // Mini-DM-Zweig deshalb nie erreicht. Dasselbe gilt seit 02.11. fuer einen Bahn-Pod- und einen
  // Battlefield-Pod-Spieltag.
  if (arenaDisciplineIds.length === 0 && !miniDmPresent && bahnPodDisciplineIds.length === 0 && !battlefieldPresent) {
    return { applicable: false as const, gameState: save.gameState };
  }
  return {
    applicable: true as const,
    gameState: save.gameState,
    arenaDisciplineIds,
    bahnPodDisciplineIds,
    mutatorTraitsByDisciplineId,
    miniDmPresent,
    battlefieldPresent,
  };
}

/** Grob kategorisiert eine Fehlermeldung/Warnung in einen `ArenaAusfallGrund` (Plan Abschnitt 3.1). */
function leiteGrundAusText(text: string): ArenaAusfallGrund {
  const t = text.toLowerCase();
  if (t.includes("timeout") || t.includes("nicht rechtzeitig bereit")) return "timeout";
  if (t.includes("executable doesn't exist") || t.includes("failed to launch") || t.includes("econnrefused") || t.includes("enoent")) {
    return "chromium_start";
  }
  if (t.includes("closed") || t.includes("crash") || t.includes("disconnected") || t.includes("target")) return "absturz";
  return "absturz";
}

/**
 * Leitet aus den Warnungen von `runBattleModeArenaMatchday()` ab, ob (und warum) diese Disziplin
 * ganz oder teilweise ausgefallen ist. `null`, wenn kein Team ohne Arena-Ergebnis blieb.
 */
function ableiteArenaAusfall(warnings: string[], versuch: number): ArenaAusfall | null {
  if (warnings.length === 0) return null;
  const ligaFehlschlag = warnings.find((w) => w.startsWith("arena_matchday_league_failed:"));
  if (ligaFehlschlag) {
    const [, tier, ...rest] = ligaFehlschlag.split(":");
    const meldung = rest.join(":");
    return {
      grund: leiteGrundAusText(meldung),
      detail: meldung.slice(0, 200) || null,
      leagueTier: tier ?? null,
      zeitpunkt: new Date().toISOString(),
      versuch,
    };
  }
  const fehlendesErgebnis = warnings.find((w) => w.startsWith("arena_matchday_missing_result:"));
  if (fehlendesErgebnis) {
    const [, tier] = fehlendesErgebnis.split(":");
    return {
      grund: "ergebnis_unvollstaendig",
      detail: warnings.filter((w) => w.startsWith("arena_matchday_missing_result:")).join(", ").slice(0, 200),
      leagueTier: tier ?? null,
      zeitpunkt: new Date().toISOString(),
      versuch,
    };
  }
  return null;
}

type FuehreVorlaufAusInput = {
  persistence: PersistenceService;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  signature: string;
  arenaDisciplineIds: string[];
  mutatorTraitsByDisciplineId: Map<string, string[]>;
  versuch: number;
  startedAt: string;
  runArenaFixturesImpl?: typeof runArenaFixtures;
  runArenaFixturesOptions?: RunArenaFixturesOptions;
  /** MINI-DM-FFA (PR 5), s. `determineArenaDisciplineContexts()`. */
  miniDmPresent: boolean;
  runMiniDmFfaPodFixturesImpl?: typeof runMiniDmFfaPodFixtures;
  runMiniDmFfaPodFixturesOptions?: Omit<RunMiniDmFfaPodFixturesOptions, "k" | "mutatoren">;
  /** BATTLEFIELD-POD (02.11. abends), s. `determineArenaDisciplineContexts()`. */
  battlefieldPresent?: boolean;
  runBattlefieldPodFixturesImpl?: typeof runBattlefieldPodFixtures;
  runBattlefieldPodFixturesOptions?: Omit<RunBattlefieldPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  /** BAHN-POD (02.11.), s. `teileBahnPodDisziplinenAb()`. */
  bahnPodDisciplineIds: string[];
  runBahnPodFixturesImpl?: typeof runBahnPodFixtures;
  runBahnPodFixturesOptions?: Omit<RunBahnPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  /**
   * QUICK-SIM (27.10., s. `beschleunigeArenaVorlaufPerQuickSim()`): der Lauf rechnet mit einem
   * Node-Runner statt Chromium. Dann (a) KEIN Chromium-Semaphor -- der Lauf startet keinen Browser
   * und soll nicht hinter einem laufenden Chromium-Vorlauf warten, den er ja gerade ueberholen
   * will; (b) KEINE automatische Wiederholung -- der Rueckfall ist der Chromium-Pfad, nicht ein
   * zweiter Node-Versuch; (c) ein Ausfall wird NICHT als `"failed"` geschrieben, sondern als
   * `ArenaQuickSimNodeFehlschlag` geworfen, damit der Aufrufer sauber auf Chromium zurueckfaellt,
   * statt einen endgueltigen Ausfall zu persistieren, den Chromium vielleicht gar nicht haette.
   *
   * GILT AUCH FUER BATTLEFIELD-POD/BAHN-POD (Rebase 11.11.): `runBattlefieldPodFixturesImpl`/
   * `runBahnPodFixturesImpl` bekommen im Quick-Sim-Pfad ebenfalls Node-Implementierungen
   * (`beschleunigeArenaVorlaufPerQuickSim()`), nicht nur `runArenaFixturesImpl`/
   * `runMiniDmFfaPodFixturesImpl` -- derselbe Rueckfall-Mechanismus deckt alle vier Runner.
   */
  quickSim?: boolean;
};

/** Ein Quick-Sim-Lauf (Node) hat nicht fuer jede Disziplin ein Arena-Ergebnis geliefert. */
export class ArenaQuickSimNodeFehlschlag extends Error {
  constructor(public readonly ausfaelle: Record<string, ArenaAusfall>) {
    super(
      `arena-vorlauf (quick-sim): Node-Lauf ohne vollstaendiges Ergebnis -- ${Object.entries(ausfaelle)
        .map(([disziplin, ausfall]) => `${disziplin}: ${ausfall.grund}${ausfall.detail ? ` (${ausfall.detail})` : ""}`)
        .join("; ")}`,
    );
    this.name = "ArenaQuickSimNodeFehlschlag";
  }
}

/** Fuehrt `fn` direkt aus -- die Quick-Sim-Entsprechung zu `mitChromiumSemaphor()`, s. `quickSim`. */
async function ohneSemaphor<T>(fn: () => Promise<T>): Promise<T> {
  return fn();
}

/**
 * OPUS-REVIEW B1 (kritisch), NACHTRAG 18.10. (Design-Fix "Wiederholung gehoert in den Vorlauf
 * selbst"): GENAU EINE automatische Wiederholung je Disziplin (Plan Abschnitt 3.4) -- Versuch 1
 * scheitert, Versuch 2 (die automatische Wiederholung) darf SOFORT, noch INNERHALB desselben
 * `fuehreVorlaufAus()`-Laufs anlaufen. Scheitert AUCH die, ist diese Disziplin (und damit die
 * ganze Signatur) ENDGUELTIG `"failed"`, bevor ueberhaupt etwas geschrieben wird -- kein
 * dritter automatischer Versuch mehr, egal wie oft `kickoffArenaVorlauf()`/
 * `stelleArenaVorlaufSicher()` DANACH noch gerufen werden (Buehne pollt, Lineup-Routen,
 * Auto-Run): `duerfeNeuenVersuchStarten()` sieht ab dem Schreiben nur noch ein bereits
 * endgueltiges `"failed"`. OHNE diese Schranke startete jeder Aufruf bei kaputtem/fehlendem
 * Chromium einen neuen Versuch -- CPU-Sturm, UND der Auto-Run sah nie etwas anderes als
 * "in_progress"/"arena_vorlauf_laeuft" und buchte NIE, selbst die PPS-Duell-Bruecke nicht. Das war
 * schlimmer als die K1-Luecke selbst (die legte nur die Arena lahm, nicht den ganzen Spieltag).
 */
const MAX_AUTOMATISCHE_VERSUCHE = 2;

/**
 * NUR DIESE drei Gruende sind technische/Infrastruktur-Flackern, das ein sofortiger zweiter
 * Versuch plausibel beheben kann (kaputter Start, zu langsam, abgestuerzt). `ergebnis_unvollstaendig`
 * (ein Team ohne Duell-Ergebnis trotz erfolgreichem Lauf) ist dagegen ein DATENPROBLEM -- dieselbe
 * Eingabe wuerde beim Wiederholen deterministisch wieder dasselbe fehlende Ergebnis liefern, eine
 * Wiederholung waere verschwendete Zeit (und ein zweiter, unnoetiger Chromium-Lauf).
 */
const RETRYBARE_AUSFALL_GRUENDE: ReadonlySet<ArenaAusfallGrund> = new Set(["absturz", "timeout", "chromium_start"]);

/**
 * FORTSCHRITT EINES LAUFENDEN VORLAUFS (18.11., Chris' Live-Befund "lange Wartezeit nach Einsatzliste
 * abgeben, bis die Arena erscheint"). Die Buehne pollte bisher nur `in_progress` und sagte nichts
 * darueber, WAS gerade rechnet. Jetzt merkt sich der Prozess je Spieltag, welche Disziplinen der
 * Vorlauf rechnet und welche schon fertig sind -- die Disziplinen laufen in `fuehreVorlaufAus()`
 * nacheinander, ein Eintrag in `disziplinen` heisst "fertig". Rein im Speicher dieses Prozesses (der
 * Vorlauf laeuft im selben Next-Server wie die Status-Route), nie persistiert, nach dem Lauf geloescht.
 * Aendert an Rechnung, Datensatz und Buchung nichts.
 */
export type ArenaVorlaufFortschritt = { geplant: string[]; fertig: string[]; laufendSeitMs: number };
type LaufenderVorlauf = {
  geplant: string[];
  disziplinen: Record<string, ArenaVorlaufDisziplinEintrag>;
  start: number;
  signature: string;
  /** Rechen-Ergebnisse der schon fertigen Disziplinen; `null`, solange noch keine fertig ist. */
  teilOptionen: (() => LegacyResolvePreviewOptions) | null;
  /** Schon gebaute Teil-Vorschau, gueltig fuer genau diese fertigen Disziplinen. */
  teil: { fuer: string; vorschau: ArenaTeilVorschau } | null;
};
const vorlaufFortschritte = new Map<string, LaufenderVorlauf>();
const fortschrittSchluessel = (scope: MatchdayResolveScope) => `${scope.saveId}\u0000${scope.seasonId}\u0000${scope.matchdayId}`;

export function leseArenaVorlaufFortschritt(scope: MatchdayResolveScope): ArenaVorlaufFortschritt | null {
  const eintrag = vorlaufFortschritte.get(fortschrittSchluessel(scope));
  if (!eintrag) return null;
  const fertig = eintrag.geplant.filter((d) => d in eintrag.disziplinen);
  return { geplant: [...eintrag.geplant], fertig, laufendSeitMs: Date.now() - eintrag.start };
}

export type ArenaTeilVorschau = { fertig: string[]; payload: LegacyMatchdayResolvePreviewPayload };

/**
 * DISZIPLIN 1 STARTET, WAEHREND DISZIPLIN 2 NOCH RECHNET (Chris, 25.12.: „diszi 2 müsste eigentlich noch gar nicht laden und könnte während
 * diszi 1 laden“). Die Vorschau aus den schon fertigen Disziplinen dieses Laufs, gebaut mit derselben Funktion wie der fertige Datensatz:
 * ihre Zeilen sind dieselben, die spaeter gebucht werden. Die noch rechnende Disziplin steht darin wie vor dem Vorlauf.
 *
 * Nur zum Anzeigen und nur im Speicher: Datensatz, Status und Buchung warten weiter auf den ganzen Lauf. `null`, solange nichts fertig ist
 * oder die Aufstellungen sich seit dem Start geaendert haben.
 */
export function leseArenaTeilVorschau(
  scope: MatchdayResolveScope,
  persistence: PersistenceService = createPersistenceService(),
): ArenaTeilVorschau | null {
  const lauf = vorlaufFortschritte.get(fortschrittSchluessel(scope));
  if (!lauf?.teilOptionen) return null;
  const fertig = lauf.geplant.filter((d) => lauf.disziplinen[d]?.status === "arena");
  if (fertig.length === 0) return null;
  const fuer = fertig.join("|");
  if (lauf.teil?.fuer === fuer) return lauf.teil.vorschau;
  const payload = baueArenaVorschauPayload(scope, { signature: lauf.signature, resolveOptions: lauf.teilOptionen() }, persistence);
  if (!payload) return null;
  const vorschau: ArenaTeilVorschau = { fertig, payload };
  lauf.teil = { fuer, vorschau };
  return vorschau;
}

async function fuehreVorlaufAus(input: FuehreVorlaufAusInput): Promise<ArenaVorlaufRecord | null> {
  const scope: MatchdayResolveScope = { saveId: input.saveId, seasonId: input.seasonId, matchdayId: input.matchdayId };
  const disziplinen: Record<string, ArenaVorlaufDisziplinEintrag> = {};
  const schluessel = fortschrittSchluessel(scope);
  const fortschritt: LaufenderVorlauf = {
    geplant: [
      ...input.arenaDisciplineIds,
      ...(input.miniDmPresent ? [MINI_DM_DISCIPLINE_ID] : []),
      ...(input.battlefieldPresent ? [BATTLEFIELD_DISCIPLINE_ID] : []),
      ...input.bahnPodDisciplineIds,
    ],
    disziplinen,
    start: Date.now(),
    signature: input.signature,
    teilOptionen: null,
    teil: null,
  };
  vorlaufFortschritte.set(schluessel, fortschritt);
  try {
    return await fuehreVorlaufAusOhneFortschritt(input, scope, disziplinen, fortschritt);
  } finally {
    if (vorlaufFortschritte.get(schluessel) === fortschritt) vorlaufFortschritte.delete(schluessel);
  }
}

async function fuehreVorlaufAusOhneFortschritt(
  input: FuehreVorlaufAusInput,
  scope: MatchdayResolveScope,
  disziplinen: Record<string, ArenaVorlaufDisziplinEintrag>,
  fortschritt: LaufenderVorlauf,
): Promise<ArenaVorlaufRecord | null> {
  const current = input.persistence.getSaveById(input.saveId);
  if (!current) {
    console.error(`[arena-vorlauf] Save ${input.saveId} nicht mehr gefunden.`);
    return null;
  }

  const arenaTeamPointsByDisciplineId = new Map<string, Map<string, ArenaTeamPointsOverride>>();
  const arenaIndividualBoxscorePpsByDisciplineId = new Map<string, Map<string, number>>();
  // PP-TAGESANKER: C2-PP vor dem Anker, nur fuer E1 (lib/resolve/ergebnis-skala-anwenden.ts).
  const arenaIndividualBoxscorePpsVorAnkerByDisciplineId = new Map<string, Map<string, number>>();
  const arenaPpTagesKurveByDisciplineId = new Map<string, PpTagesKurve>();
  // SUPPORT (Teamhilfe, 13.12.): Hilfen je Spieler, reine Statistik fuer die Leistungszeile (lib/resolve/arena-support.ts).
  const arenaSupportByDisciplineId = new Map<string, Map<string, SupportWerte>>();
  // BEZIEHUNGEN (B2, 15.12.): Koerperkontakte je Disziplin (Zeitfahren), reine Nachlese; gebucht wird erst beim Buchen des Spieltags (lib/beziehungen/ereignis-buchung.ts).
  const arenaBegegnungenByDisciplineId = new Map<string, Begegnung[]>();
  // KARTEN (16.12.): Karten der Schiedsrichter je Disziplin (Zeitfahren, TDM), reine Nachlese; gebucht erst beim Buchen des Spieltags (lib/resolve/schiri-karten.ts).
  const arenaKartenByDisciplineId = new Map<string, Karte[]>();
  // EINSATZ-PP (lib/resolve/einsatz-pp.ts): gelungene harte Aktionen je Disziplin und Spieler; gebucht erst beim Buchen.
  const arenaEinsatzByDisciplineId = new Map<string, Map<string, number>>();
  // VERLETZUNG ALS MOMENT (23.12.): wer sich in der Arena durch wen verletzt hat; gebucht erst mit dem Spieltag (lib/fatigue).
  const arenaVerletzungenByDisciplineId = new Map<string, ArenaVorfall[]>();
  const arenaAusfallByDisciplineId = new Map<string, ArenaAusfall>();
  // MINI-DM-FFA (PR 5), s. Kommentar weiter unten an der eigentlichen Verwendung.
  const miniDmFfaPodRohdatenByDisciplineId = new Map<string, Map<string, MiniDmFfaPodRohdaten>>();
  // BATTLEFIELD-POD (02.11. abends), s. den eigenen Zweig weiter unten.
  let battlefieldPodRohdatenByPodId: Map<string, BattlefieldPodRohdaten> | null = null;
  // BAHN-POD (02.11.), s. Zweig weiter unten.
  const bahnPodRohdatenByDisciplineId = new Map<string, Map<string, BahnPodRohdaten>>();
  let gesamtStatus: "ready" | "failed" = "ready";
  // QUICK-SIM (27.10.): s. `FuehreVorlaufAusInput.quickSim`.
  const semaphor = input.quickSim ? ohneSemaphor : mitChromiumSemaphor;
  const maxVersuche = input.quickSim ? 1 : MAX_AUTOMATISCHE_VERSUCHE;

  // Jede Disziplin ist ein eigener Schritt; gerechnet wird weiter unten in der Reihenfolge des Spieltags (Disziplin 1 zuerst).
  const schritte: { disziplinId: string; rechne: () => Promise<void> }[] = [];

  // SEQUENZIELL, NICHT PARALLEL (Plan 2.7/4.4) — D1 und D2 derselben Signatur laufen eins nach dem
  // anderen, und der globale Semaphor serialisiert zusaetzlich gegen JEDEN anderen Vorlauf im
  // Prozess (anderer Save, anderer Spieltag). Das gilt UNVERAENDERT nur fuer die DISZIPLINEN
  // selbst (D1 vs. D2) -- seit dem Latenz-Fix 18.10. laufen innerhalb EINER Disziplin (hier, unter
  // demselben gehaltenen Semaphor-Griff) ihre ZWEI Liga-Stufen gleichzeitig, nicht mehr
  // nacheinander (s. `runBattleModeArenaMatchday()`s Dateikopf-Kommentar in
  // `battle-mode-arena-team-points.ts`). D1/D2 bewusst weiter seriell gehalten: zwei Disziplinen
  // gleichzeitig waeren zusaetzlich zu den zwei parallelen Liga-Stufen bis zu VIER gleichzeitige
  // Chromium-Prozesse (~4 GB RSS, gemessen ~1 GB je Prozess lokal) -- auf dem CX23 (4 GB RAM) ein
  // reales OOM-Risiko, das die ZWEI-Browser-Parallelitaet (gemessen ~2 GB) nicht hat.
  // STARTLAUF (28.12.): an Spieltagen mit Vierergruppe bleibt der Node-Rechner beim alten Weg. Ohne das TDM-Gefecht rechnet er frueher fertig,
  // und genau dann stand das Arena-Bild dort 4 s spaeter (gemessen: die Abfrage traf schon den ganzen Spieltag und baute ihn erst auf).
  const startlaufRechnen = input.miniDmPresent || input.battlefieldPresent || input.bahnPodDisciplineIds.length > 0;

  for (const disziplinId of input.arenaDisciplineIds) schritte.push({ disziplinId, rechne: async () => {
    const gesamtStart = Date.now();
    // OPUS-REVIEW (Nachtrag 18.10., Design-Fix): die automatische Wiederholung bei einem
    // RETRYBAREN technischen Ausfall (`absturz`/`timeout`/`chromium_start` -- NICHT
    // `ergebnis_unvollstaendig`, das ist ein Datenproblem, kein Chromium-Flackern, und wuerde beim
    // Wiederholen deterministisch genauso wieder scheitern) passiert jetzt HIER, SOFORT, noch
    // UNTER DEMSELBEN Semaphor-Griff -- nicht mehr erst beim naechsten, externen Aufruf
    // (Buchung/Buehnen-Poll/Lineup-Speichern). Vorher persistierte ein erster Fehlschlag sofort
    // als `"failed"`, und irgendein SPAeTERER Aufrufer loeste den zweiten Versuch aus -- das liess
    // den Zustand fuer den Spieler flackern ("ausgefallen" -> kurz danach wieder "laeuft") UND
    // machte "failed" zweideutig (endgueltig ODER "gleich kommt noch ein Versuch", je nachdem WER
    // als naechstes fragt). Jetzt wird NUR NOCH das ENDGUELTIGE Ergebnis geschrieben -- "failed"
    // ist ab dem Schreiben immer terminal, kein Leser muss das Zwei-Zustaende-Raetsel mehr loesen.
    await semaphor(async () => {
      let erfolg: { overridesByTeamId: Map<string, ArenaTeamPointsOverride>; individualBoxscorePpsByPlayerId: Map<string, number>; individualBoxscorePpsVorAnkerByPlayerId?: Map<string, number>; ppTagesKurve?: PpTagesKurve; supportByPlayerId?: Map<string, SupportWerte>; begegnungen?: Begegnung[]; karten?: Karte[]; verletzungen?: ArenaVorfall[]; einsatz?: EinsatzAktion[] } | null = null;
      let letzterAusfall: ArenaAusfall | null = null;
      let versucheIntern = 0;
      for (let lokalerVersuch = 1; lokalerVersuch <= maxVersuche; lokalerVersuch += 1) {
        versucheIntern = lokalerVersuch;
        try {
          const { overridesByTeamId, individualBoxscorePpsByPlayerId, individualBoxscorePpsVorAnkerByPlayerId, ppTagesKurve, supportByPlayerId, begegnungen, karten, verletzungen, einsatz, warnings } = await runBattleModeArenaMatchday({
            gameState: current.gameState,
            saveId: input.saveId,
            seasonId: input.seasonId,
            matchdayId: input.matchdayId,
            disciplineId: disziplinId,
            runArenaFixturesImpl: input.runArenaFixturesImpl,
            matchdayMutatorTraits: input.mutatorTraitsByDisciplineId.get(disziplinId),
            // OPUS-REVIEW PR #1290: die automatische Wiederholung faehrt die Liga-Stufen SERIELL (ein
            // Browser zur Zeit). War Versuch 1 mit zwei gleichzeitigen Browsern zu schwer fuer den
            // Server (Absturz/Timeout unter Speicher- oder CPU-Druck), wuerde ein zweiter paralleler
            // Versuch genau daran wieder scheitern -- seriell ist der bewaehrte Pfad von vor dem
            // Latenz-Fix. Versuch 1 entscheidet `entscheideArenaTierParallel()` (ENV + RAM-Guard).
            tierParallel: lokalerVersuch === 1 ? undefined : false,
            // JEDER Versuch bekommt dasselbe volle Gesamt-Budget (Opus: "demselben Gesamt-Budget
            // je Versuch") -- keine Aufteilung eines gemeinsamen Budgets ueber beide Versuche.
            runArenaFixturesOptions: {
              seitenTimeoutMs: resolveArenaSeitenTimeoutMs(),
              startlaufRechnen,
              ...input.runArenaFixturesOptions,
            },
          });
          const ausfall = ableiteArenaAusfall(warnings, lokalerVersuch);
          if (!ausfall) {
            erfolg = { overridesByTeamId, individualBoxscorePpsByPlayerId, individualBoxscorePpsVorAnkerByPlayerId, ppTagesKurve, supportByPlayerId, begegnungen, karten, verletzungen, einsatz };
            letzterAusfall = null;
            break;
          }
          letzterAusfall = ausfall;
          if (!RETRYBARE_AUSFALL_GRUENDE.has(ausfall.grund) || lokalerVersuch >= maxVersuche) break;
          console.warn(
            `[arena-vorlauf] ${disziplinId} an ${input.matchdayId} (${input.saveId}) Versuch ${lokalerVersuch} ausgefallen (${ausfall.grund}) -- sofortige Wiederholung, noch nicht persistiert.`,
          );
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          const ausfall: ArenaAusfall = {
            grund: leiteGrundAusText(detail),
            detail: detail.slice(0, 200),
            zeitpunkt: new Date().toISOString(),
            versuch: lokalerVersuch,
          };
          letzterAusfall = ausfall;
          if (!RETRYBARE_AUSFALL_GRUENDE.has(ausfall.grund) || lokalerVersuch >= maxVersuche) {
            console.error(
              `[arena-vorlauf] ${disziplinId} an ${input.matchdayId} (${input.saveId}) ${input.quickSim ? "im Quick-Sim-Lauf (Node) ausgefallen, Chromium uebernimmt" : "endgueltig ausgefallen"}: ${detail}`,
            );
            break;
          }
          console.warn(
            `[arena-vorlauf] ${disziplinId} an ${input.matchdayId} (${input.saveId}) Versuch ${lokalerVersuch} ausgefallen (${ausfall.grund}: ${detail}) -- sofortige Wiederholung, noch nicht persistiert.`,
          );
        }
      }

      if (erfolg) {
        arenaTeamPointsByDisciplineId.set(disziplinId, erfolg.overridesByTeamId);
        arenaIndividualBoxscorePpsByDisciplineId.set(disziplinId, erfolg.individualBoxscorePpsByPlayerId);
        if (erfolg.individualBoxscorePpsVorAnkerByPlayerId) arenaIndividualBoxscorePpsVorAnkerByDisciplineId.set(disziplinId, erfolg.individualBoxscorePpsVorAnkerByPlayerId);
        if (erfolg.ppTagesKurve) arenaPpTagesKurveByDisciplineId.set(disziplinId, erfolg.ppTagesKurve);
        if (erfolg.supportByPlayerId) arenaSupportByDisciplineId.set(disziplinId, erfolg.supportByPlayerId);
        if (erfolg.begegnungen && erfolg.begegnungen.length > 0) arenaBegegnungenByDisciplineId.set(disziplinId, erfolg.begegnungen);
        // Karten aus dem harten Spiel nur mit der Regel `einsatzPp`; die uebrigen Schiri-Karten immer.
        const karten = (erfolg.karten ?? []).filter((karte) => !karte.hart || einsatzPpFuer(current.gameState, input.matchdayId) === "neu");
        if (karten.length > 0) arenaKartenByDisciplineId.set(disziplinId, karten);
        if (erfolg.einsatz && erfolg.einsatz.length > 0) arenaEinsatzByDisciplineId.set(disziplinId, einsatzJeSpieler([erfolg.einsatz]));
        if (erfolg.verletzungen && erfolg.verletzungen.length > 0) arenaVerletzungenByDisciplineId.set(disziplinId, erfolg.verletzungen);
        const eingabeHash = mitRechenMerker(() => berechneArenaEingabeHash({
          gameState: current.gameState,
          saveId: input.saveId,
          seasonId: input.seasonId,
          matchdayId: input.matchdayId,
          disciplineId: disziplinId,
          mutatoren: input.mutatorTraitsByDisciplineId.get(disziplinId) ?? [],
        }));
        disziplinen[disziplinId] = { status: "arena", dauerMs: Date.now() - gesamtStart, eingabeHash, versucheIntern };
      } else {
        arenaAusfallByDisciplineId.set(disziplinId, letzterAusfall!);
        gesamtStatus = "failed";
        disziplinen[disziplinId] = { status: "ausgefallen", ausfall: letzterAusfall!, dauerMs: Date.now() - gesamtStart, versucheIntern };
      }
    });
  } });

  // MINI-DM-FFA (PR 5 des 6-PR-Opus-Plans 21.10., "Vorlauf-Verdrahtung"). EIGENER Zweig statt eines
  // weiteren Eintrags in `input.arenaDisciplineIds` oben -- Mini-DM ist absichtlich NICHT in
  // `ARENA_RESOLVED_DISCIPLINE_IDS` (eigener Pod-Resolve-Pfad, vier Teams statt eines Zweier-Duells,
  // s. `MINI_DM_FFA_VORLAUF_AKTIV`-Kommentar, arena-resolved-disciplines.ts) und darf deshalb NIE den
  // generischen `runBattleModeArenaMatchday()`-Dispatch oben durchlaufen (der erwartet Fixtures).
  // GLEICHE Semaphor-/Wiederholungs-Disziplin wie oben (derselbe Chromium-Druck), aber ein eigener,
  // kleinerer Retry-Block, weil `runMiniDmFfaMatchday()` eine andere Rueckgabeform hat.
  //
  // FALLBACK (Opus-Plan Punkt 5, "PPS-Duell-Bruecke bleibt der Rueckfall"): ein Ausfall HIER setzt
  // `gesamtStatus = "failed"`, GENAU wie ein Ausfall im Loop oben -- das klingt dramatischer, als es
  // ist: `matchday-auto-run-service.ts` bucht einen `"failed"`-Vorlauf trotzdem (nur als `"warning"`
  // statt `"ready"`, s. dortiger `vorlaufErgebnis.status === "failed" ? "warning" : "ready"`), und
  // OHNE einen Eintrag in `miniDmFfaPodRohdatenByDisciplineId` faellt `berechneMiniDmPodOverrides()`
  // (PR 4, mini-dm-pod-resolve.ts) fuer JEDEN Mini-DM-Pod automatisch auf den unveraenderten
  // PPS-Pod-Pfad zurueck -- kein Spieltag bleibt wegen eines Mini-DM-FFA-Ausfalls ungebucht.
  if (input.miniDmPresent) schritte.push({ disziplinId: MINI_DM_DISCIPLINE_ID, rechne: async () => {
    const gesamtStart = Date.now();
    await semaphor(async () => {
      let erfolg: Awaited<ReturnType<typeof runMiniDmFfaMatchday>> | null = null;
      let letzterAusfall: ArenaAusfall | null = null;
      let versucheIntern = 0;
      for (let lokalerVersuch = 1; lokalerVersuch <= maxVersuche; lokalerVersuch += 1) {
        versucheIntern = lokalerVersuch;
        try {
          const ergebnis = await runMiniDmFfaMatchday({
            gameState: current.gameState,
            saveId: input.saveId,
            seasonId: input.seasonId,
            matchdayId: input.matchdayId,
            mutatorTraits: input.mutatorTraitsByDisciplineId.get(MINI_DM_DISCIPLINE_ID),
            runMiniDmFfaPodFixturesImpl: input.runMiniDmFfaPodFixturesImpl,
            runMiniDmFfaPodFixturesOptions: {
              seitenTimeoutMs: resolveArenaSeitenTimeoutMs(),
              startlaufRechnen,
              ...input.runMiniDmFfaPodFixturesOptions,
            },
          });
          // `null`: kein Mini-DM-Pod (mehr) an diesem Spieltag ODER kein gueltiges k -- ein
          // DATENPROBLEM (derselbe Zustand liefert beim Wiederholen deterministisch wieder `null`),
          // kein Infrastruktur-Flackern. `rohdatenByPodId.size === 0` bei NICHT-leeren Pods ist
          // derselbe Fall wie `arena_matchday_missing_result` oben (jeder Pod ohne einsatzfaehigen
          // Kader) -- ebenfalls kein Retry.
          if (!ergebnis || ergebnis.rohdatenByPodId.size === 0) {
            letzterAusfall = {
              grund: "ergebnis_unvollstaendig",
              detail: ergebnis ? ergebnis.warnings.join(", ").slice(0, 200) || null : "kein Mini-DM-Pod oder ungueltiges k an diesem Spieltag",
              zeitpunkt: new Date().toISOString(),
              versuch: lokalerVersuch,
            };
            break;
          }
          erfolg = ergebnis;
          letzterAusfall = null;
          break;
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          const ausfall: ArenaAusfall = {
            grund: leiteGrundAusText(detail),
            detail: detail.slice(0, 200),
            zeitpunkt: new Date().toISOString(),
            versuch: lokalerVersuch,
          };
          letzterAusfall = ausfall;
          if (!RETRYBARE_AUSFALL_GRUENDE.has(ausfall.grund) || lokalerVersuch >= maxVersuche) {
            console.error(
              `[arena-vorlauf] mini-dm-ffa an ${input.matchdayId} (${input.saveId}) ${input.quickSim ? "im Quick-Sim-Lauf (Node) ausgefallen, Chromium uebernimmt" : "endgueltig ausgefallen"}: ${detail}`,
            );
            break;
          }
          console.warn(
            `[arena-vorlauf] mini-dm-ffa an ${input.matchdayId} (${input.saveId}) Versuch ${lokalerVersuch} ausgefallen (${ausfall.grund}: ${detail}) -- sofortige Wiederholung, noch nicht persistiert.`,
          );
        }
      }

      if (erfolg) {
        miniDmFfaPodRohdatenByDisciplineId.set(MINI_DM_DISCIPLINE_ID, erfolg.rohdatenByPodId);
        if (erfolg.begegnungen && erfolg.begegnungen.length > 0) arenaBegegnungenByDisciplineId.set(MINI_DM_DISCIPLINE_ID, erfolg.begegnungen);
        if (erfolg.verletzungen && erfolg.verletzungen.length > 0) arenaVerletzungenByDisciplineId.set(MINI_DM_DISCIPLINE_ID, erfolg.verletzungen);
        if (erfolg.playerPpsByPlayerId.size > 0) {
          arenaIndividualBoxscorePpsByDisciplineId.set(MINI_DM_DISCIPLINE_ID, erfolg.playerPpsByPlayerId);
          if (erfolg.playerPpsVorAnkerByPlayerId) arenaIndividualBoxscorePpsVorAnkerByDisciplineId.set(MINI_DM_DISCIPLINE_ID, erfolg.playerPpsVorAnkerByPlayerId);
        }
        const eingabeHash = berechneMiniDmFfaEingabeHash({
          gameState: current.gameState,
          saveId: input.saveId,
          seasonId: input.seasonId,
          matchdayId: input.matchdayId,
          playerCount: resolveMiniDmFfaPlayerCountForMatchday(current.gameState, input.matchdayId, { saveId: input.saveId }),
          mutatoren: input.mutatorTraitsByDisciplineId.get(MINI_DM_DISCIPLINE_ID) ?? [],
        });
        // OPUS-REVIEW, Pflicht-Fix 4: ein GESAMTERFOLG (mindestens ein Pod lieferte ein gueltiges
        // Ergebnis) hat trotzdem Teilwarnungen, wenn EINZELNE Pods wegen eines unvollstaendigen
        // Boxscores verworfen wurden (`pruefeMotorErgebnisVollstaendigkeit()`,
        // mini-dm-ffa-matchday.ts) -- die fielen vorher komplett unter den Tisch: nicht geloggt,
        // nicht persistiert, der betroffene Pod faellt nur still auf den PPS-Pfad zurueck.
        // Jetzt BEIDES: console.error (sofort sichtbar in den Server-Logs) UND persistiert in
        // `ArenaVorlaufDisziplinEintrag.teilwarnungen` (spaeter abfragbar, nicht nur ein Log-Zeitpunkt).
        if (erfolg.warnings.length > 0) {
          console.error(
            `[arena-vorlauf] mini-dm-ffa an ${input.matchdayId} (${input.saveId}) Gesamterfolg mit ${erfolg.warnings.length} Teilwarnung(en): ${erfolg.warnings.join(", ")}`,
          );
        }
        disziplinen[MINI_DM_DISCIPLINE_ID] = {
          status: "arena",
          dauerMs: Date.now() - gesamtStart,
          eingabeHash,
          versucheIntern,
          ...(erfolg.warnings.length > 0 ? { teilwarnungen: erfolg.warnings } : {}),
        };
      } else {
        arenaAusfallByDisciplineId.set(MINI_DM_DISCIPLINE_ID, letzterAusfall!);
        gesamtStatus = "failed";
        disziplinen[MINI_DM_DISCIPLINE_ID] = { status: "ausgefallen", ausfall: letzterAusfall!, dauerMs: Date.now() - gesamtStart, versucheIntern };
      }
    });
  } });

  // BAHN-POD (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 6): je
  // Takeshi's-Castle-/Staffel-Disziplin mit Pods an diesem Spieltag EIN Batch ueber alle Pods
  // (`runBahnPodMatchday`), unter demselben Semaphor und mit derselben Wiederholungs-Disziplin wie
  // die Zweige oben. Erfolg: Rohdaten fuer `berechneBahnPodOverrides()` (Engine bucht das Rennen) und
  // die Boxscore-Spieler-PP ueber denselben Kanal wie ein Arena-Duell
  // (`arenaIndividualBoxscorePpsByDisciplineId`). Ausfall: `arenaAusfall` fuer die Disziplin, die Pods
  // werden als PPS-Pod gebucht -- kein Spieltag bleibt ungebucht.
  //
  // QUICK-SIM (Rebase 11.11.): `semaphor`/`maxVersuche` statt der frueher hier hartkodierten
  // `mitChromiumSemaphor`/`MAX_AUTOMATISCHE_VERSUCHE` -- genau dieselbe quickSim-Weiche wie beim
  // generischen Arena-Zweig oben, jetzt, wo `input.runBahnPodFixturesImpl` im Quick-Sim-Lauf auf
  // `runBahnPodFixturesNode()` zeigt (s. `beschleunigeArenaVorlaufPerQuickSim()`).
  for (const disziplinId of input.bahnPodDisciplineIds) schritte.push({ disziplinId, rechne: async () => {
    const gesamtStart = Date.now();
    await semaphor(async () => {
      let erfolg: Awaited<ReturnType<typeof runBahnPodMatchday>> | null = null;
      let letzterAusfall: ArenaAusfall | null = null;
      let versucheIntern = 0;
      for (let lokalerVersuch = 1; lokalerVersuch <= maxVersuche; lokalerVersuch += 1) {
        versucheIntern = lokalerVersuch;
        try {
          const ergebnis = await runBahnPodMatchday({
            gameState: current.gameState,
            saveId: input.saveId,
            seasonId: input.seasonId,
            matchdayId: input.matchdayId,
            disciplineId: disziplinId,
            mutatorTraits: input.mutatorTraitsByDisciplineId.get(disziplinId),
            runBahnPodFixturesImpl: input.runBahnPodFixturesImpl,
            runBahnPodFixturesOptions: {
              seitenTimeoutMs: resolveArenaSeitenTimeoutMs(),
              startlaufRechnen,
              ...input.runBahnPodFixturesOptions,
            },
          });
          // `null`/kein einziger gueltiger Pod: Datenproblem, kein Flackern -- keine Wiederholung.
          if (!ergebnis || ergebnis.rohdatenByPodId.size === 0) {
            letzterAusfall = {
              grund: "ergebnis_unvollstaendig",
              detail: ergebnis ? ergebnis.warnings.join(", ").slice(0, 200) || null : "kein Bahn-Pod an diesem Spieltag",
              zeitpunkt: new Date().toISOString(),
              versuch: lokalerVersuch,
            };
            break;
          }
          erfolg = ergebnis;
          letzterAusfall = null;
          break;
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          const ausfall: ArenaAusfall = {
            grund: leiteGrundAusText(detail),
            detail: detail.slice(0, 200),
            zeitpunkt: new Date().toISOString(),
            versuch: lokalerVersuch,
          };
          letzterAusfall = ausfall;
          if (!RETRYBARE_AUSFALL_GRUENDE.has(ausfall.grund) || lokalerVersuch >= maxVersuche) {
            console.error(
              `[arena-vorlauf] ${disziplinId}-pod an ${input.matchdayId} (${input.saveId}) ${input.quickSim ? "im Quick-Sim-Lauf (Node) ausgefallen, Chromium uebernimmt" : "endgueltig ausgefallen"}: ${detail}`,
            );
            break;
          }
          console.warn(
            `[arena-vorlauf] ${disziplinId}-pod an ${input.matchdayId} (${input.saveId}) Versuch ${lokalerVersuch} ausgefallen (${ausfall.grund}: ${detail}) -- sofortige Wiederholung, noch nicht persistiert.`,
          );
        }
      }

      if (erfolg) {
        bahnPodRohdatenByDisciplineId.set(disziplinId, erfolg.rohdatenByPodId);
        if (erfolg.begegnungen && erfolg.begegnungen.length > 0) arenaBegegnungenByDisciplineId.set(disziplinId, erfolg.begegnungen);
        if (erfolg.verletzungen && erfolg.verletzungen.length > 0) arenaVerletzungenByDisciplineId.set(disziplinId, erfolg.verletzungen);
        if (erfolg.einsatz && erfolg.einsatz.length > 0) arenaEinsatzByDisciplineId.set(disziplinId, einsatzJeSpieler([erfolg.einsatz]));
        const podKartenListe = (erfolg.karten ?? []).filter((karte) => !karte.hart || einsatzPpFuer(current.gameState, input.matchdayId) === "neu");
        if (podKartenListe.length > 0) arenaKartenByDisciplineId.set(disziplinId, podKartenListe);
        if (erfolg.playerPpsByPlayerId.size > 0) {
          arenaIndividualBoxscorePpsByDisciplineId.set(disziplinId, erfolg.playerPpsByPlayerId);
          if (erfolg.playerPpsVorAnkerByPlayerId) arenaIndividualBoxscorePpsVorAnkerByDisciplineId.set(disziplinId, erfolg.playerPpsVorAnkerByPlayerId);
        }
        const eingabeHash = mitRechenMerker(() => berechneBahnPodEingabeHash({
          gameState: current.gameState,
          saveId: input.saveId,
          seasonId: input.seasonId,
          matchdayId: input.matchdayId,
          disciplineId: disziplinId,
          playerCount: erfolg.playerCount,
          mutatoren: input.mutatorTraitsByDisciplineId.get(disziplinId) ?? [],
        }));
        if (erfolg.warnings.length > 0) {
          console.error(
            `[arena-vorlauf] ${disziplinId}-pod an ${input.matchdayId} (${input.saveId}) Gesamterfolg mit ${erfolg.warnings.length} Teilwarnung(en): ${erfolg.warnings.join(", ")}`,
          );
        }
        disziplinen[disziplinId] = {
          status: "arena",
          format: "bahn_pod",
          dauerMs: Date.now() - gesamtStart,
          eingabeHash,
          versucheIntern,
          ...(erfolg.warnings.length > 0 ? { teilwarnungen: erfolg.warnings } : {}),
        };
      } else {
        arenaAusfallByDisciplineId.set(disziplinId, letzterAusfall!);
        gesamtStatus = "failed";
        disziplinen[disziplinId] = {
          status: "ausgefallen",
          format: "bahn_pod",
          ausfall: letzterAusfall!,
          dauerMs: Date.now() - gesamtStart,
          versucheIntern,
        };
      }
    });
  } });

  // BATTLEFIELD-POD (02.11. abends, docs/design/battlefield-pod-ffa-02-11.md Abschnitt 7): das
  // GEFECHT JE ORT fuer alle Battlefield-Pods des Spieltags. Dieselbe Bauart wie der Mini-DM-Zweig
  // direkt darueber (Semaphor, eine sofortige Wiederholung bei Infrastruktur-Ausfall, Rueckfall auf
  // den PPS-Pod ohne Rohdaten). Die Arena spielt dasselbe Gefecht danach ab (gleiche Saat, k,
  // Aufstellung, Mutatoren, s. FoundationBattleArenaHost.tsx) — gezeigt = gebucht.
  //
  // QUICK-SIM (Rebase 11.11.): dieselbe `semaphor`/`maxVersuche`-Weiche wie beim Bahn-Pod-Zweig
  // oben, jetzt, wo `input.runBattlefieldPodFixturesImpl` im Quick-Sim-Lauf auf
  // `runBattlefieldPodFixturesNode()` zeigt.
  if (input.battlefieldPresent) schritte.push({ disziplinId: BATTLEFIELD_DISCIPLINE_ID, rechne: async () => {
    const gesamtStart = Date.now();
    await semaphor(async () => {
      let erfolg: Awaited<ReturnType<typeof runBattlefieldPodMatchday>> | null = null;
      let letzterAusfall: ArenaAusfall | null = null;
      let versucheIntern = 0;
      for (let lokalerVersuch = 1; lokalerVersuch <= maxVersuche; lokalerVersuch += 1) {
        versucheIntern = lokalerVersuch;
        try {
          const ergebnis = await runBattlefieldPodMatchday({
            gameState: current.gameState,
            saveId: input.saveId,
            seasonId: input.seasonId,
            matchdayId: input.matchdayId,
            mutatorTraits: input.mutatorTraitsByDisciplineId.get(BATTLEFIELD_DISCIPLINE_ID),
            runBattlefieldPodFixturesImpl: input.runBattlefieldPodFixturesImpl,
            runBattlefieldPodFixturesOptions: {
              seitenTimeoutMs: resolveArenaSeitenTimeoutMs(),
              startlaufRechnen,
              ...input.runBattlefieldPodFixturesOptions,
            },
          });
          if (!ergebnis || ergebnis.rohdatenByPodId.size === 0) {
            letzterAusfall = {
              grund: "ergebnis_unvollstaendig",
              detail: ergebnis ? ergebnis.warnings.join(", ").slice(0, 200) || null : "kein Battlefield-Pod oder ungueltiges k an diesem Spieltag",
              zeitpunkt: new Date().toISOString(),
              versuch: lokalerVersuch,
            };
            break;
          }
          erfolg = ergebnis;
          letzterAusfall = null;
          break;
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          const ausfall: ArenaAusfall = {
            grund: leiteGrundAusText(detail),
            detail: detail.slice(0, 200),
            zeitpunkt: new Date().toISOString(),
            versuch: lokalerVersuch,
          };
          letzterAusfall = ausfall;
          if (!RETRYBARE_AUSFALL_GRUENDE.has(ausfall.grund) || lokalerVersuch >= maxVersuche) {
            console.error(
              `[arena-vorlauf] battlefield-pod an ${input.matchdayId} (${input.saveId}) ${input.quickSim ? "im Quick-Sim-Lauf (Node) ausgefallen, Chromium uebernimmt" : "endgueltig ausgefallen"}: ${detail}`,
            );
            break;
          }
          console.warn(
            `[arena-vorlauf] battlefield-pod an ${input.matchdayId} (${input.saveId}) Versuch ${lokalerVersuch} ausgefallen (${ausfall.grund}: ${detail}) -- sofortige Wiederholung, noch nicht persistiert.`,
          );
        }
      }

      if (erfolg) {
        battlefieldPodRohdatenByPodId = erfolg.rohdatenByPodId;
        if (erfolg.playerPpsByPlayerId.size > 0) {
          arenaIndividualBoxscorePpsByDisciplineId.set(BATTLEFIELD_DISCIPLINE_ID, erfolg.playerPpsByPlayerId);
          if (erfolg.playerPpsVorAnkerByPlayerId) arenaIndividualBoxscorePpsVorAnkerByDisciplineId.set(BATTLEFIELD_DISCIPLINE_ID, erfolg.playerPpsVorAnkerByPlayerId);
        }
        const eingabeHash = berechneBattlefieldPodEingabeHash({
          gameState: current.gameState,
          saveId: input.saveId,
          seasonId: input.seasonId,
          matchdayId: input.matchdayId,
          playerCount: resolvePodPlayerCountForMatchday(current.gameState, input.matchdayId, BATTLEFIELD_DISCIPLINE_ID, { saveId: input.saveId }),
          mutatoren: input.mutatorTraitsByDisciplineId.get(BATTLEFIELD_DISCIPLINE_ID) ?? [],
        });
        if (erfolg.warnings.length > 0) {
          console.error(
            `[arena-vorlauf] battlefield-pod an ${input.matchdayId} (${input.saveId}) Gesamterfolg mit ${erfolg.warnings.length} Teilwarnung(en): ${erfolg.warnings.join(", ")}`,
          );
        }
        disziplinen[BATTLEFIELD_DISCIPLINE_ID] = {
          status: "arena",
          dauerMs: Date.now() - gesamtStart,
          eingabeHash,
          versucheIntern,
          ...(erfolg.warnings.length > 0 ? { teilwarnungen: erfolg.warnings } : {}),
        };
      } else {
        arenaAusfallByDisciplineId.set(BATTLEFIELD_DISCIPLINE_ID, letzterAusfall!);
        gesamtStatus = "failed";
        disziplinen[BATTLEFIELD_DISCIPLINE_ID] = { status: "ausgefallen", ausfall: letzterAusfall!, dauerMs: Date.now() - gesamtStart, versucheIntern };
      }
    });
  } });

  const vorschauOptionen = (): LegacyResolvePreviewOptions => ({
    arenaTeamPointsByDisciplineId,
    arenaIndividualBoxscorePpsByDisciplineId,
    ...(arenaIndividualBoxscorePpsVorAnkerByDisciplineId.size > 0 ? { arenaIndividualBoxscorePpsVorAnkerByDisciplineId } : {}),
    ...(arenaPpTagesKurveByDisciplineId.size > 0 ? { arenaPpTagesKurveByDisciplineId } : {}),
    ...(arenaSupportByDisciplineId.size > 0 ? { arenaSupportByDisciplineId } : {}),
    ...(arenaBegegnungenByDisciplineId.size > 0 ? { arenaBegegnungenByDisciplineId } : {}),
    ...(arenaKartenByDisciplineId.size > 0 ? { arenaKartenByDisciplineId } : {}),
    ...(arenaEinsatzByDisciplineId.size > 0 ? { arenaEinsatzByDisciplineId } : {}),
    ...(arenaVerletzungenByDisciplineId.size > 0 ? { arenaVerletzungenByDisciplineId } : {}),
    arenaAusfallByDisciplineId,
    ...(miniDmFfaPodRohdatenByDisciplineId.size > 0 ? { miniDmFfaPodRohdatenByDisciplineId } : {}),
    ...(battlefieldPodRohdatenByPodId ? { battlefieldPodRohdatenByPodId } : {}),
    ...(bahnPodRohdatenByDisciplineId.size > 0 ? { bahnPodRohdatenByDisciplineId } : {}),
  });

  // DISZIPLIN 1 ZUERST (Chris, 25.12.): sie wird gleich gezeigt, Disziplin 2 rechnet danach weiter (`leseArenaTeilVorschau`). Vorher kamen
  // Duelle immer vor Vierergruppen, auch wenn die Gruppe als Disziplin 1 dran war. Jede Disziplin haengt nur an ihrer eigenen Saat.
  const disziplin1 = getSeasonDisciplineSchedule(current.gameState, { saveId: input.saveId }).find((e) => e.matchdayId === input.matchdayId)?.discipline1?.disciplineId ?? null;
  schritte.sort((a, b) => Number(b.disziplinId === disziplin1) - Number(a.disziplinId === disziplin1));
  fortschritt.geplant = schritte.map((schritt) => schritt.disziplinId);
  for (const schritt of schritte) {
    await schritt.rechne();
    fortschritt.teilOptionen = vorschauOptionen;
  }

  // `as`: TypeScript verfolgt die Zuweisungen in den `semaphor()`-Callbacks oben nicht und haelt
  // `gesamtStatus` hier faelschlich fuer immer `"ready"`.
  if (input.quickSim && (gesamtStatus as "ready" | "failed") === "failed") {
    // Nichts schreiben -- der Aufrufer faellt auf den Chromium-Pfad zurueck (s. `quickSim`).
    throw new ArenaQuickSimNodeFehlschlag(Object.fromEntries(arenaAusfallByDisciplineId));
  }

  const { record } = finishArenaVorlauf(
    scope,
    {
      signature: input.signature,
      status: gesamtStatus,
      versuch: input.versuch,
      startedAt: input.startedAt,
      disziplinen,
      resolveOptionsForPreview: vorschauOptionen(),
    },
    input.persistence,
  );
  return record;
}

/**
 * VORRECHNEN BEIM AUFSTELLEN (31.12., `arena-rechen-vorrat.ts`): alle Partien des Spieltags, an denen kein Mensch mit offener Aufstellung
 * beteiligt ist, Disziplin 1 zuerst. Schreibt nichts in den Spielstand, meldet nichts; ein Fehler kostet nur den Vorsprung. Mini-DM bleibt aus.
 */
export async function rechneArenaImVoraus(
  scope: MatchdayResolveScope,
  persistence: PersistenceService = createPersistenceService(),
  /** `imSpeicher`: nur das Vorrechnen beim Bestätigen (`arena-abgabe-vorrechnen.ts`), dessen Stand nirgends gespeichert wird. */
  optionen: { imSpeicher?: boolean; zuerstTeamIds?: ReadonlySet<string> } = {},
): Promise<void> {
  if (!istRechenVorratAktiv() || !istHintergrundNodeAktiv() || (istNurImSpeicher() && !optionen.imSpeicher)) return;
  const stand = vorratStand();
  const anwendbarkeit = ermittleAnwendbarkeit(persistence, scope);
  if (!anwendbarkeit.applicable || anwendbarkeit.miniDmPresent) return;
  const { gameState, mutatorTraitsByDisciplineId } = anwendbarkeit;
  const record = readArenaVorlaufRecord(gameState, scope);
  if (record?.status === "in_progress") return;

  const menschen = getManualControlTeamIds(gameState);
  const abgegeben = new Set(
    (gameState.seasonState.lineupDrafts ?? [])
      .filter((draft) => draft.matchdayId === scope.matchdayId && draft.seasonId === scope.seasonId && istAbgabeFest(draft))
      .map((draft) => draft.teamId),
  );
  const nurVorrechnen = { stand, ohneTeamIds: new Set([...menschen].filter((teamId) => !abgegeben.has(teamId))), zuerstTeamIds: optionen.zuerstTeamIds };
  const startlaufRechnen = anwendbarkeit.battlefieldPresent || anwendbarkeit.bahnPodDisciplineIds.length > 0;
  const gemeinsam = { gameState, saveId: scope.saveId, seasonId: scope.seasonId, matchdayId: scope.matchdayId };

  const schritte = [
    ...anwendbarkeit.arenaDisciplineIds.map((disziplinId) => ({
      disziplinId,
      rechne: () =>
        runBattleModeArenaMatchday({
          ...gemeinsam,
          disciplineId: disziplinId,
          matchdayMutatorTraits: mutatorTraitsByDisciplineId.get(disziplinId),
          tierParallel: false,
          runArenaFixturesImpl: (gs, fixtures, disziplin, options) => runArenaFixturesNode(gs, fixtures, disziplin, { ...options, nurVorrechnen }),
          runArenaFixturesOptions: { seitenTimeoutMs: resolveArenaSeitenTimeoutMs(), startlaufRechnen },
        }),
    })),
    ...anwendbarkeit.bahnPodDisciplineIds.map((disziplinId) => ({
      disziplinId,
      rechne: () =>
        runBahnPodMatchday({
          ...gemeinsam,
          disciplineId: disziplinId,
          mutatorTraits: mutatorTraitsByDisciplineId.get(disziplinId),
          runBahnPodFixturesImpl: (gs, disciplineId, pods, options) => runBahnPodFixturesNode(gs, disciplineId, pods, { ...options, nurVorrechnen }),
          runBahnPodFixturesOptions: { seitenTimeoutMs: resolveArenaSeitenTimeoutMs(), startlaufRechnen },
        }),
    })),
    ...(anwendbarkeit.battlefieldPresent
      ? [
          {
            disziplinId: BATTLEFIELD_DISCIPLINE_ID,
            rechne: () =>
              runBattlefieldPodMatchday({
                ...gemeinsam,
                mutatorTraits: mutatorTraitsByDisciplineId.get(BATTLEFIELD_DISCIPLINE_ID),
                runBattlefieldPodFixturesImpl: (gs, pods, options) => runBattlefieldPodFixturesNode(gs, pods, { ...options, nurVorrechnen }),
                runBattlefieldPodFixturesOptions: { seitenTimeoutMs: resolveArenaSeitenTimeoutMs(), startlaufRechnen },
              }),
          },
        ]
      : []),
  ];
  const disziplin1 = getSeasonDisciplineSchedule(gameState, { saveId: scope.saveId }).find((e) => e.matchdayId === scope.matchdayId)?.discipline1?.disciplineId ?? null;
  schritte.sort((a, b) => Number(b.disziplinId === disziplin1) - Number(a.disziplinId === disziplin1));
  for (const schritt of schritte) {
    // Sobald jemand auf eine Rechnung wartet, ist Schluss.
    if (vorratStand() !== stand) return;
    try {
      await schritt.rechne();
    } catch (error) {
      console.warn(`[arena-vorlauf] Vorrechnen ${schritt.disziplinId} an ${scope.matchdayId} abgebrochen:`, error instanceof Error ? error.message : error);
    }
  }
}

/** Schluessel fuer die In-Prozess-Entdopplung (Plan 2.7): ein Lauf je Spieltag+Signatur. */
function laufSchluessel(scope: MatchdayResolveScope, signature: string) {
  return `${scope.saveId}|${scope.seasonId}|${scope.matchdayId}|${signature}`;
}

/**
 * Entscheidet, ob ein NEUER Versuch anlaufen darf. `vorhandenerRecord` ist `null` bei der allerersten
 * Anfrage zu dieser Signatur (immer ja). Bei `"in_progress"` nie (ein Lauf laeuft schon -- der
 * Aufrufer haengt sich stattdessen an `laufendeVorlaeufe`/liest den Record).
 *
 * OPUS-REVIEW (Nachtrag 18.10., Design-Fix): `"ready"` UND `"failed"` sind jetzt BEIDE OHNE
 * AUSNAHME terminal (ausser `erzwingeNeuenVersuch`) -- die automatische Wiederholung bei
 * `absturz`/`timeout`/`chromium_start` passiert seit diesem Fix INNERHALB von
 * `fuehreVorlaufAus()`, BEVOR irgendetwas geschrieben wird (s. `RETRYBARE_AUSFALL_GRUENDE`/
 * `MAX_AUTOMATISCHE_VERSUCHE` dort). Ein persistiertes `"failed"` hat diese Wiederholung also
 * bereits hinter sich -- ein weiterer automatischer Versuch hier wuerde nur den vorher behobenen
 * K1-CPU-Sturm (jeder Aufruf startet einen neuen Versuch, nie wird gebucht) wieder einfuehren.
 * VORHER liess genau diese Zeile (`vorhandenerRecord.versuch < MAX_AUTOMATISCHE_VERSUCHE`) ein
 * bereits als `"failed"` persistiertes Ergebnis durch EINEN SPAeTEREN, externen Aufruf (Buchung,
 * Buehnen-Poll, Lineup-Speichern) erneut anlaufen -- das liess den Zustand fuer den Spieler
 * flackern (kurz "ausgefallen", dann wieder "laeuft") und machte `"failed"` zweideutig.
 */
function duerfeNeuenVersuchStarten(
  vorhandenerRecord: ArenaVorlaufRecord | null,
  signature: string,
  erzwingeNeuenVersuch: boolean,
): boolean {
  if (!vorhandenerRecord || vorhandenerRecord.signature !== signature) return true;
  // "in_progress" nie uebersteuerbar -- ein zweiter Lauf zur selben Signatur waere eine Rennbedingung.
  if (vorhandenerRecord.status === "in_progress") return false;
  // OPUS-REVIEW B3: `erzwingeNeuenVersuch` uebersteuert auch ein "ready" -- der Aufrufer
  // (`resolveMatchdayPreviewToBook()`s arenaEingabeDivergenz-Signal) hat festgestellt, dass der
  // ALS "ready" gespeicherte Vorlauf trotzdem nicht mehr zu den echten Arena-Eingaben passt (ein
  // feinerer Fingerabdruck als die Signatur selbst, s. `arena-eingabe-hash.ts`) -- ein "ready" ist
  // in diesem Fall KEIN Grund mehr, nichts zu tun.
  if (erzwingeNeuenVersuch) return true;
  // "ready" UND "failed" sind sonst beide terminal.
  return false;
}

const laufendeVorlaeufe = new Map<string, Promise<ArenaVorlaufRecord | null>>();
/**
 * HINTERGRUND MIT NODE (23.12.): solange der Hintergrund-Vorlauf in `laufendeVorlaeufe` noch in seiner Node-Stufe ist, steht hier die Zusage
 * auf genau diese Stufe. Ein Quick-Sim wartet dann auf sie, statt dieselbe Rechnung ein zweites Mal daneben zu starten.
 */
const laufendeNodeStufen = new Map<string, Promise<ArenaVorlaufRecord | null>>();

/** `OLY_ARENA_VORLAUF_RUNNER=chromium` (Server) stellt den Hintergrund-Vorlauf auf den reinen Chromium-Weg zurueck. */
export function istHintergrundNodeAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_ARENA_VORLAUF_RUNNER?.trim().toLowerCase() !== "chromium";
}

function starteOderTeileVorlauf(input: {
  persistence: PersistenceService;
  scope: MatchdayResolveScope;
  signature: string;
  arenaDisciplineIds: string[];
  mutatorTraitsByDisciplineId: Map<string, string[]>;
  versuch: number;
  runArenaFixturesImpl?: typeof runArenaFixtures;
  runArenaFixturesOptions?: RunArenaFixturesOptions;
  miniDmPresent: boolean;
  runMiniDmFfaPodFixturesImpl?: typeof runMiniDmFfaPodFixtures;
  runMiniDmFfaPodFixturesOptions?: Omit<RunMiniDmFfaPodFixturesOptions, "k" | "mutatoren">;
  battlefieldPresent?: boolean;
  runBattlefieldPodFixturesImpl?: typeof runBattlefieldPodFixtures;
  runBattlefieldPodFixturesOptions?: Omit<RunBattlefieldPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  bahnPodDisciplineIds: string[];
  runBahnPodFixturesImpl?: typeof runBahnPodFixtures;
  runBahnPodFixturesOptions?: Omit<RunBahnPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  /** Erst mit dem Node-Runner rechnen, Chromium nur als Rueckfall (Hintergrund-Vorlauf des HTTP-Pfads). */
  nodeZuerst?: boolean;
}): Promise<ArenaVorlaufRecord | null> {
  const schluessel = laufSchluessel(input.scope, input.signature);
  const bestehend = laufendeVorlaeufe.get(schluessel);
  if (bestehend) return bestehend;
  // Beim Vorrechnen der Buchung (nur im Speicher) wird nie ein Vorlauf gestartet: er gehoert in die Datenbank und in den echten Aufruf.
  if (istNurImSpeicher()) return Promise.resolve(null);

  const begonnen = beginArenaVorlauf(
    input.scope,
    {
      signature: input.signature,
      // MINI-DM-FFA (PR 5): nur fuer die SICHTBARE "laeuft gerade"-Liste des Vorlauf-Records --
      // der eigentliche Mini-DM-Zweig in `fuehreVorlaufAus()` haengt NICHT an dieser Liste.
      disciplineIds: [
        ...input.arenaDisciplineIds,
        ...(input.miniDmPresent ? [MINI_DM_DISCIPLINE_ID] : []),
        ...(input.battlefieldPresent ? [BATTLEFIELD_DISCIPLINE_ID] : []),
        ...input.bahnPodDisciplineIds,
      ],
    },
    input.persistence,
  );
  if (!begonnen) return Promise.resolve(null);

  const gemeinsam = {
    persistence: input.persistence,
    saveId: input.scope.saveId,
    seasonId: input.scope.seasonId,
    matchdayId: input.scope.matchdayId,
    signature: input.signature,
    arenaDisciplineIds: input.arenaDisciplineIds,
    mutatorTraitsByDisciplineId: input.mutatorTraitsByDisciplineId,
    versuch: begonnen.versuch,
    startedAt: begonnen.startedAt,
    miniDmPresent: input.miniDmPresent,
    battlefieldPresent: input.battlefieldPresent ?? false,
    bahnPodDisciplineIds: input.bahnPodDisciplineIds,
  };
  const mitInjizierten = () =>
    fuehreVorlaufAus({
      ...gemeinsam,
      runArenaFixturesImpl: input.runArenaFixturesImpl,
      runArenaFixturesOptions: input.runArenaFixturesOptions,
      runMiniDmFfaPodFixturesImpl: input.runMiniDmFfaPodFixturesImpl,
      runMiniDmFfaPodFixturesOptions: input.runMiniDmFfaPodFixturesOptions,
      runBattlefieldPodFixturesImpl: input.runBattlefieldPodFixturesImpl,
      runBattlefieldPodFixturesOptions: input.runBattlefieldPodFixturesOptions,
      runBahnPodFixturesImpl: input.runBahnPodFixturesImpl,
      runBahnPodFixturesOptions: input.runBahnPodFixturesOptions,
    });

  let lauf: Promise<ArenaVorlaufRecord | null>;
  if (input.nodeZuerst) {
    const nodeStufe = fuehreVorlaufAus({
      ...gemeinsam,
      quickSim: true,
      runArenaFixturesImpl: runArenaFixturesNode,
      runMiniDmFfaPodFixturesImpl: runMiniDmFfaPodFixturesNode,
      runBahnPodFixturesImpl: runBahnPodFixturesNode,
      runBattlefieldPodFixturesImpl: runBattlefieldPodFixturesNode,
    });
    laufendeNodeStufen.set(schluessel, nodeStufe);
    lauf = nodeStufe
      .catch((error) => {
        // Node gescheitert: nichts wurde geschrieben, derselbe Versuch laeuft wie bisher in Chromium zu Ende.
        merkeNodeFehlschlag(schluessel);
        console.warn(
          `[arena-vorlauf] Node-Lauf fuer ${input.scope.saveId}/${input.scope.matchdayId} gescheitert -- Chromium uebernimmt: ${error instanceof Error ? error.message : String(error)}`,
        );
        laufendeNodeStufen.delete(schluessel);
        return mitInjizierten();
      })
      .finally(() => {
        if (laufendeNodeStufen.get(schluessel) === nodeStufe) laufendeNodeStufen.delete(schluessel);
      });
  } else {
    lauf = mitInjizierten();
  }

  const promise: Promise<ArenaVorlaufRecord | null> = lauf.finally(() => {
    // Nur den EIGENEN Eintrag entfernen: hat ein Quick-Sim diesen Lauf bereits ueberholt und den
    // Eintrag abgeloest (s. `beschleunigeArenaVorlaufPerQuickSim()`), gehoert er nicht mehr uns.
    if (laufendeVorlaeufe.get(schluessel) === promise) laufendeVorlaeufe.delete(schluessel);
  });
  laufendeVorlaeufe.set(schluessel, promise);
  return promise;
}

export type ArenaVorlaufOptions = {
  runArenaFixturesImpl?: typeof runArenaFixtures;
  runArenaFixturesOptions?: RunArenaFixturesOptions;
  /** MINI-DM-FFA (PR 5) -- Testhebel, analog `runArenaFixturesImpl`/`runArenaFixturesOptions`. */
  runMiniDmFfaPodFixturesImpl?: typeof runMiniDmFfaPodFixtures;
  runMiniDmFfaPodFixturesOptions?: Omit<RunMiniDmFfaPodFixturesOptions, "k" | "mutatoren">;
  /** BATTLEFIELD-POD (02.11. abends) -- Testhebel, analog zu Mini-DM. */
  runBattlefieldPodFixturesImpl?: typeof runBattlefieldPodFixtures;
  runBattlefieldPodFixturesOptions?: Omit<RunBattlefieldPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  /** BAHN-POD (02.11.) -- Testhebel, analog. */
  runBahnPodFixturesImpl?: typeof runBahnPodFixtures;
  runBahnPodFixturesOptions?: Omit<RunBahnPodFixturesOptions, "k" | "mutatoren" | "matchdayId">;
  /**
   * NUR FUER DEN KICKOFF-MANTEL (`arena-matchday-resolve-service.ts`), NIE von den automatischen
   * Ausloesern (Lineup-Routen, Arena-Base-Route, Auto-Run-`"hintergrund"`/`"inline"`) gesetzt: ein
   * Admin kann ueber das Cockpit ("2. Result lokal anwenden", `allowIncompleteOverride`) einen
   * Spieltag auch mit UNVOLLSTAENDIGEM Feld forcieren -- das galt schon vor PR 3
   * (`determineArenaDisciplineContexts()` brauchte nie eine komplette Einsatzliste, s. Dateikopf-
   * Kommentar an `tests/arena-matchday-weg-b-beide-disziplinen.test.ts`). `true` erzwingt deshalb
   * einen Snapshot per `writeMatchdayResolveSnapshot()` auch ohne `isMatchdayFieldComplete()` --
   * NUR fuer diesen einen Aufruf, nicht als Dauerzustand. Ohne dieses Flag bleibt
   * `ensureMatchdayResolveSnapshot()`s Vollstaendigkeits-Gate in Kraft (Plan 2.1: der Vorlauf
   * rechnet erst, wenn das Feld steht) -- sonst wuerde JEDE einzelne Lineup-Teilspeicherung
   * (32 Teams, eine nach der anderen) verfrueht einen Arena-Lauf anstossen.
   */
  allowIncompleteField?: boolean;
  /**
   * OPUS-REVIEW B1: der geplante "Arena erneut versuchen"-Knopf (Plan 3.4) -- umgeht die
   * terminale `"ready"`/`"failed"`-Sperre in `duerfeNeuenVersuchStarten()` fuer EINEN weiteren,
   * von einem Menschen angestossenen Versuch zu DERSELBEN Signatur (der wiederum intern bis zu
   * `MAX_AUTOMATISCHE_VERSUCHE` automatische Wiederholungen bekommt, s. `fuehreVorlaufAus()`).
   * Kein automatischer Ausloeser setzt das.
   */
  erzwingeNeuenVersuch?: boolean;
};

/**
 * Rechnet ein Vorlauf zuerst im Node-Runner (Chromium nur als Rueckfall)? Gilt fuer den
 * Hintergrund-Vorlauf und, mit `OLY_ARENA_WARTEND_NODE=1`, den wartenden Vorlauf (Messlaeufe). Wer Runner injiziert
 * (Tests, Messskripte), behaelt genau seinen Weg. Rueckweg: `OLY_ARENA_VORLAUF_RUNNER=chromium`.
 */
function darfNodeZuerst(options: ArenaVorlaufOptions): boolean {
  return (
    istHintergrundNodeAktiv() &&
    !options.runArenaFixturesImpl &&
    !options.runArenaFixturesOptions &&
    !options.runMiniDmFfaPodFixturesImpl &&
    !options.runMiniDmFfaPodFixturesOptions &&
    !options.runBattlefieldPodFixturesImpl &&
    !options.runBattlefieldPodFixturesOptions &&
    !options.runBahnPodFixturesImpl &&
    !options.runBahnPodFixturesOptions
  );
}

/**
 * DETACHED: stoesst den Vorlauf an (falls noetig) und kehrt SOFORT zurueck, ohne auf Chromium zu
 * warten. Fuer den HTTP-Pfad (Plan 2.3/2.4) — der Aufrufer (Lineup-Routen, Arena-Base-Route,
 * Auto-Run im `"hintergrund"`-Modus) pollt danach ueber `readArenaVorlaufRecord()`.
 *
 * `{ applicable: false }`, wenn dieser Spieltag gar keinen Arena-Pfad braucht (Manager Mode oder
 * keine arena-aufgeloeste Disziplin an D1/D2) — der Aufrufer faellt dann auf sein bisheriges
 * Verhalten zurueck, UNVERAENDERT.
 */
export function kickoffArenaVorlauf(
  scope: MatchdayResolveScope,
  options: ArenaVorlaufOptions = {},
  persistence: PersistenceService = createPersistenceService(),
): ArenaVorlaufKickoffErgebnis {
  const anwendbarkeit = ermittleAnwendbarkeit(persistence, scope);
  if (!anwendbarkeit.applicable) {
    return { applicable: false, status: null, record: null };
  }

  // Ohne gueltigen Snapshot gibt es nichts, an das sich der Vorlauf haengen koennte — der
  // Aufrufer hat dafuer schon `ensureMatchdayResolveSnapshot()` gerufen (Lineup-Routen) bzw. tut
  // es hier noch einmal billig (Mehrfachaufruf, s. dortiger Kommentar). `allowIncompleteField`
  // (nur der Kickoff-Mantel, s. `ArenaVorlaufOptions`) erzwingt einen Snapshot notfalls auch ohne
  // vollstaendiges Feld.
  const snapshot = ensureMatchdayResolveSnapshot(scope, persistence) ?? (options.allowIncompleteField ? writeMatchdayResolveSnapshot(scope, persistence) : null);
  if (!snapshot) {
    return { applicable: true, status: null, record: null };
  }

  const vorhandenerRecord = readArenaVorlaufRecord(anwendbarkeit.gameState, scope);
  const signature = buildMatchdayResolveSignature(anwendbarkeit.gameState, scope);

  // REVIEW-FUND (Opus/CI #1273): der In-Prozess-Lauf (`laufendeVorlaeufe`) MUSS VOR dem
  // persistierten Record geprueft werden, nicht danach. Vorher las diese Funktion nur den
  // Record -- stand der schon auf "in_progress" (von genau diesem oder einem parallelen Aufruf
  // geschrieben), kam sie nie bis zum Map-Check. Fuer `kickoffArenaVorlauf()` selbst aendert das
  // am Ergebnis nichts (es wird ohnehin nie abgewartet) -- fuer die Konsistenz mit
  // `stelleArenaVorlaufSicher()` (die DASSELBE `laufendeVorlaeufe` nutzt) ist die Reihenfolge
  // trotzdem die maßgebliche Wahrheit: "laeuft gerade etwas HIER im Prozess" schlaegt eine
  // moeglicherweise schon ueberholte DB-Lesung.
  const schluessel = laufSchluessel(scope, signature);
  if (laufendeVorlaeufe.has(schluessel)) {
    return { applicable: true, status: "in_progress", record: vorhandenerRecord };
  }

  if (!duerfeNeuenVersuchStarten(vorhandenerRecord, signature, options.erzwingeNeuenVersuch ?? false)) {
    // "ready", noch echt "in_progress" (nicht der 5-Minuten-Verfall) ODER "failed" mit bereits
    // ausgeschoepfter automatischer Wiederholung (Opus-Review B1) -- nichts Neues anstossen.
    return { applicable: true, status: vorhandenerRecord!.status, record: vorhandenerRecord };
  }

  void starteOderTeileVorlauf({
    persistence,
    scope,
    signature,
    arenaDisciplineIds: anwendbarkeit.arenaDisciplineIds,
    mutatorTraitsByDisciplineId: anwendbarkeit.mutatorTraitsByDisciplineId,
    versuch: (vorhandenerRecord?.signature === signature ? vorhandenerRecord.versuch : 0) + 1,
    runArenaFixturesImpl: options.runArenaFixturesImpl,
    runArenaFixturesOptions: options.runArenaFixturesOptions,
    miniDmPresent: anwendbarkeit.miniDmPresent,
    runMiniDmFfaPodFixturesImpl: options.runMiniDmFfaPodFixturesImpl,
    runMiniDmFfaPodFixturesOptions: options.runMiniDmFfaPodFixturesOptions,
    battlefieldPresent: anwendbarkeit.battlefieldPresent,
    runBattlefieldPodFixturesImpl: options.runBattlefieldPodFixturesImpl,
    runBattlefieldPodFixturesOptions: options.runBattlefieldPodFixturesOptions,
    bahnPodDisciplineIds: anwendbarkeit.bahnPodDisciplineIds,
    runBahnPodFixturesImpl: options.runBahnPodFixturesImpl,
    runBahnPodFixturesOptions: options.runBahnPodFixturesOptions,
    nodeZuerst: darfNodeZuerst(options),
  }).catch((error) => {
    console.error(`[arena-vorlauf] unerwarteter Fehler ausserhalb des try/catch (${scope.saveId}/${scope.matchdayId}):`, error);
  });

  return { applicable: true, status: "in_progress", record: null };
}

/**
 * INLINE: wie `kickoffArenaVorlauf()`, aber WARTET auf das Ergebnis — fuer Skripte (Smoke-Tests,
 * Admin-Simulation, Bootstrap) und fuer `arenaModus: "inline"` im Auto-Run. Nie vom HTTP-Pfad
 * aufgerufen (Plan 2.3: "der HTTP-Pfad wartet nie auf Chromium").
 */
export async function stelleArenaVorlaufSicher(
  scope: MatchdayResolveScope,
  options: ArenaVorlaufOptions = {},
  persistence: PersistenceService = createPersistenceService(),
): Promise<ArenaVorlaufKickoffErgebnis> {
  const anwendbarkeit = ermittleAnwendbarkeit(persistence, scope);
  if (!anwendbarkeit.applicable) {
    return { applicable: false, status: null, record: null };
  }

  const snapshot = ensureMatchdayResolveSnapshot(scope, persistence) ?? (options.allowIncompleteField ? writeMatchdayResolveSnapshot(scope, persistence) : null);
  if (!snapshot) {
    return { applicable: true, status: null, record: null };
  }

  const vorhandenerRecord = readArenaVorlaufRecord(anwendbarkeit.gameState, scope);
  const signature = buildMatchdayResolveSignature(anwendbarkeit.gameState, scope);

  // REVIEW-FUND (Opus/CI #1273, "Koop/Doppellauf"-Test lieferte unterschiedliche Status fuer
  // zwei fast gleichzeitige Aufrufe): der In-Prozess-Lauf MUSS VOR dem persistierten Record
  // geprueft werden. Vorher konnte ein zweiter, nahezu gleichzeitiger Aufruf den von EINEM
  // ersten Aufruf gerade geschriebenen "in_progress"-Record lesen und SOFORT damit zurueckkehren
  // (`duerfeNeuenVersuchStarten` verweigert bei "in_progress" jeden neuen Versuch) -- OHNE je bei
  // `laufendeVorlaeufe` nachzusehen, ob genau dieser Lauf schon faehrt und abwartbar ist. Ergebnis:
  // zwei Aufrufer derselben Signatur bekamen verschiedene Antworten (einer wartete echt auf
  // "ready"/"failed", der andere kehrte mit einem veralteten "in_progress" sofort zurueck) --
  // genau das widerspricht dem Zweck von `stelleArenaVorlaufSicher()` ("wartet auf das Ergebnis").
  const schluessel = laufSchluessel(scope, signature);
  const bestehenderLauf = laufendeVorlaeufe.get(schluessel);
  if (bestehenderLauf) {
    const record = await bestehenderLauf;
    return { applicable: true, status: record?.status ?? null, record };
  }

  // VORHER (Opus-Review B1): dieser Zweig griff bei JEDEM "failed" sofort und gab den alten
  // Record OHNE jemals automatisch neu zu versuchen zurueck -- der Inline-Pfad (Skripte,
  // `arenaModus: "inline"`) retryte also NIE, selbst beim ersten Ausfall nicht. Jetzt dieselbe
  // Entscheidung wie im Hintergrund-Pfad: "ready"/"in_progress" nie neu, "failed" nur innerhalb des
  // Wiederholungs-Budgets (bzw. mit `erzwingeNeuenVersuch`). Greift erst HIER, NACH dem
  // `laufendeVorlaeufe`-Check oben (s. Review-Fund) -- ein echt "in_progress" aus einer ANDEREN
  // Prozess-Instanz (Container-Neustart, s. `readArenaVorlaufRecord()`s 5-Minuten-Verfall) landet
  // trotzdem hier, weil es dafuer keinen lokalen `laufendeVorlaeufe`-Eintrag gibt.
  if (!duerfeNeuenVersuchStarten(vorhandenerRecord, signature, options.erzwingeNeuenVersuch ?? false)) {
    return { applicable: true, status: vorhandenerRecord!.status, record: vorhandenerRecord };
  }

  const record = await starteOderTeileVorlauf({
    persistence,
    scope,
    signature,
    arenaDisciplineIds: anwendbarkeit.arenaDisciplineIds,
    mutatorTraitsByDisciplineId: anwendbarkeit.mutatorTraitsByDisciplineId,
    versuch: (vorhandenerRecord?.signature === signature ? vorhandenerRecord.versuch : 0) + 1,
    runArenaFixturesImpl: options.runArenaFixturesImpl,
    runArenaFixturesOptions: options.runArenaFixturesOptions,
    miniDmPresent: anwendbarkeit.miniDmPresent,
    runMiniDmFfaPodFixturesImpl: options.runMiniDmFfaPodFixturesImpl,
    runMiniDmFfaPodFixturesOptions: options.runMiniDmFfaPodFixturesOptions,
    battlefieldPresent: anwendbarkeit.battlefieldPresent,
    runBattlefieldPodFixturesImpl: options.runBattlefieldPodFixturesImpl,
    runBattlefieldPodFixturesOptions: options.runBattlefieldPodFixturesOptions,
    bahnPodDisciplineIds: anwendbarkeit.bahnPodDisciplineIds,
    runBahnPodFixturesImpl: options.runBahnPodFixturesImpl,
    runBahnPodFixturesOptions: options.runBahnPodFixturesOptions,
    // Nur auf Wunsch (Messlaeufe): ohne den Schalter bleibt der wartende Vorlauf beim Chromium-Runner.
    // Mini-DM-Spieltage bleiben auch dann dort: Node und Chromium ordnen dort Pods teils verschieden (28.12.).
    nodeZuerst: process.env.OLY_ARENA_WARTEND_NODE === "1" && !anwendbarkeit.miniDmPresent && darfNodeZuerst(options),
  });
  return { applicable: true, status: record?.status ?? null, record };
}

/**
 * QUICK-SIM (Chris, 27.10.: "was ist fuer ne Quick Sim deine Loesung? Weil wir wollen ja nicht
 * nach dem man auf Quick Sim drueckt 2 Minuten auf ein Ergebnis warten!").
 *
 * Der "⏩ Quick-Sim"-Knopf der Buehne springt sofort ans Ende — gebucht werden konnte danach aber
 * erst, wenn der Arena-Vorlauf dieses Spieltags fertig war, und der lief bisher IMMER ueber
 * Chromium (20-110 s je Spieltag, Task #212). Diese Funktion ist der Weg, den NUR der Quick-Sim-
 * Knopf nimmt (Auto-Run-Option `arenaModus: "quick-sim"`): sie rechnet denselben Vorlauf mit dem
 * Node-Runner (`arena-node-runner.ts`, kein Browser) und WARTET darauf — typisch wenige Sekunden.
 * Alle anderen Ausloeser (Lineup-Routen, Arena-Base-Route, normaler Auto-Run, Skripte) bleiben
 * unveraendert beim Chromium-Vorlauf (`kickoffArenaVorlauf()`/`stelleArenaVorlaufSicher()`).
 *
 * DREI LAGEN, je nachdem, was beim Druck auf den Knopf schon laeuft:
 *  1. Vorlauf zu dieser Signatur ist schon terminal ("ready"/"failed") -> sofort zurueck, nichts
 *     zu tun (`weg: "bereits_fertig"`).
 *  2. Ein Chromium-Vorlauf zu dieser Signatur LAEUFT (der Normalfall: er startet, sobald das Feld
 *     steht) -> der Node-Lauf rechnet PARALLEL dazu unter DERSELBEN Versuchsnummer und schreibt
 *     zuerst. `finishArenaVorlauf()` laesst je Signatur+Versuch nur das ERSTE terminale Ergebnis
 *     stehen, der spaeter fertige Chromium-Lauf ueberschreibt also nichts mehr. Der Chromium-Lauf
 *     wird danach aus `laufendeVorlaeufe` abgeloest, damit Buchung und Buehnen-Poll sofort den
 *     fertigen Datensatz lesen statt auf Chromium zu warten.
 *  3. Es laeuft noch nichts -> der Node-Lauf beginnt einen neuen Versuch und steht selbst in
 *     `laufendeVorlaeufe` (andere Aufrufer haengen sich an ihn, statt Chromium zu starten).
 *
 * RUECKFALL (keine Regression im Fehlerfall): scheitert der Node-Lauf -- Worker-Absturz, Timeout,
 * unerwartetes Ergebnisformat, fehlendes Arena-Ergebnis --, wird NICHTS geschrieben, und der
 * Chromium-Pfad uebernimmt genau wie vor diesem Knopf: in Lage 2 laeuft er ohnehin schon weiter, in
 * Lage 3 startet er unter demselben `laufendeVorlaeufe`-Eintrag im Hintergrund. Die Funktion
 * antwortet dann mit `status: "in_progress"` (`weg: "chromium_rueckfall"`), der Aufrufer blockiert
 * wie bisher mit `arena_vorlauf_laeuft`, und die Buehne pollt wie bisher. Ein einmal gescheiterter
 * Node-Lauf wird fuer dieselbe Signatur nicht wiederholt (`quickSimNodeFehlgeschlagen`), damit ein
 * Folge-Poll nicht jedes Mal erneut rechnet.
 */
export type ArenaQuickSimWeg = "nicht_anwendbar" | "kein_snapshot" | "bereits_fertig" | "node" | "chromium_rueckfall";

export type ArenaQuickSimErgebnis = ArenaVorlaufKickoffErgebnis & {
  weg: ArenaQuickSimWeg;
  /** Wandzeit dieses Aufrufs (inkl. Warten auf einen schon laufenden Quick-Sim). */
  dauerMs: number;
};

export type ArenaQuickSimOptions = {
  /** Testhebel: Node-Runner (Default `runArenaFixturesNode`). */
  runArenaFixturesNodeImpl?: typeof runArenaFixtures;
  /** Testhebel: Node-Pod-Runner (Default `runMiniDmFfaPodFixturesNode`). */
  runMiniDmFfaPodFixturesNodeImpl?: typeof runMiniDmFfaPodFixtures;
  /**
   * BAHN-POD/BATTLEFIELD-POD (Rebase 11.11.): dieselben Testhebel wie oben, Default
   * `runBahnPodFixturesNode()`/`runBattlefieldPodFixturesNode()` -- der Node-Lauf deckt seit dem
   * Rebase auch die beiden Vier-Team-Pod-Chassis ab, nicht nur das generische Zweier-Duell-Set.
   */
  runBahnPodFixturesNodeImpl?: typeof runBahnPodFixtures;
  runBattlefieldPodFixturesNodeImpl?: typeof runBattlefieldPodFixtures;
  /** Rueckfall-Runner (Default: der echte Chromium-Runner, wie im normalen Vorlauf). */
  runArenaFixturesImpl?: typeof runArenaFixtures;
  runMiniDmFfaPodFixturesImpl?: typeof runMiniDmFfaPodFixtures;
  runBahnPodFixturesImpl?: typeof runBahnPodFixtures;
  runBattlefieldPodFixturesImpl?: typeof runBattlefieldPodFixtures;
};

const laufendeQuickSims = new Map<string, Promise<ArenaQuickSimErgebnis>>();
const quickSimNodeFehlgeschlagen = new Set<string>();

/** Begrenzt, damit die Menge in einem langlebigen Serverprozess nicht unbegrenzt waechst. */
function merkeNodeFehlschlag(schluessel: string) {
  if (quickSimNodeFehlgeschlagen.size >= 256) quickSimNodeFehlgeschlagen.clear();
  quickSimNodeFehlgeschlagen.add(schluessel);
}

export async function beschleunigeArenaVorlaufPerQuickSim(
  scope: MatchdayResolveScope,
  options: ArenaQuickSimOptions = {},
  persistence: PersistenceService = createPersistenceService(),
): Promise<ArenaQuickSimErgebnis> {
  const start = Date.now();
  const fertig = (ergebnis: ArenaVorlaufKickoffErgebnis, weg: ArenaQuickSimWeg): ArenaQuickSimErgebnis => ({
    ...ergebnis,
    weg,
    dauerMs: Date.now() - start,
  });

  const anwendbarkeit = ermittleAnwendbarkeit(persistence, scope);
  if (!anwendbarkeit.applicable) return fertig({ applicable: false, status: null, record: null }, "nicht_anwendbar");

  const snapshot = ensureMatchdayResolveSnapshot(scope, persistence);
  if (!snapshot) return fertig({ applicable: true, status: null, record: null }, "kein_snapshot");

  const vorhandenerRecord = readArenaVorlaufRecord(anwendbarkeit.gameState, scope);
  const signature = buildMatchdayResolveSignature(anwendbarkeit.gameState, scope);
  if (vorhandenerRecord?.signature === signature && vorhandenerRecord.status !== "in_progress") {
    return fertig({ applicable: true, status: vorhandenerRecord.status, record: vorhandenerRecord }, "bereits_fertig");
  }

  const schluessel = laufSchluessel(scope, signature);
  const laufenderQuickSim = laufendeQuickSims.get(schluessel);
  if (laufenderQuickSim) {
    const ergebnis = await laufenderQuickSim;
    return { ...ergebnis, dauerMs: Date.now() - start };
  }
  const nodeStufe = laufendeNodeStufen.get(schluessel);
  if (nodeStufe) {
    // Der Hintergrund-Vorlauf rechnet schon mit Node: auf ihn warten, nicht daneben dasselbe noch einmal rechnen.
    try {
      const record = await nodeStufe;
      return fertig({ applicable: true, status: record?.status ?? null, record }, "node");
    } catch {
      // Chromium hat unter demselben Eintrag uebernommen; die Buehne pollt wie bisher.
      return fertig({ applicable: true, status: "in_progress", record: vorhandenerRecord }, "chromium_rueckfall");
    }
  }
  if (quickSimNodeFehlgeschlagen.has(schluessel)) {
    // Schon einmal mit Node gescheitert -> direkt der bisherige Weg (idempotent, s. Kopfkommentar).
    return fertig(
      kickoffArenaVorlauf(
        scope,
        {
          runArenaFixturesImpl: options.runArenaFixturesImpl,
          runMiniDmFfaPodFixturesImpl: options.runMiniDmFfaPodFixturesImpl,
          runBahnPodFixturesImpl: options.runBahnPodFixturesImpl,
          runBattlefieldPodFixturesImpl: options.runBattlefieldPodFixturesImpl,
        },
        persistence,
      ),
      "chromium_rueckfall",
    );
  }

  const quickSim = (async (): Promise<ArenaQuickSimErgebnis> => {
    // Lage 2 (Chromium laeuft schon, oder ein juengst abgebrochener Lauf steht noch auf
    // "in_progress") vs. Lage 3 (neuer Versuch), s. Kopfkommentar.
    const mitlaufen = vorhandenerRecord?.signature === signature && vorhandenerRecord.status === "in_progress";
    let versuch: number;
    let startedAt: string;
    if (mitlaufen) {
      versuch = vorhandenerRecord.versuch;
      startedAt = vorhandenerRecord.startedAt;
    } else {
      const begonnen = beginArenaVorlauf(
        scope,
        {
          signature,
          // Dieselbe vollstaendige Liste wie `starteOderTeileVorlauf()` (nur fuer die SICHTBARE
          // "laeuft gerade"-Liste des Vorlauf-Records; der Mini-DM-/Battlefield-Pod-Zweig selbst
          // haengt nicht an dieser Liste, s. Kommentar dort) -- Rebase 11.11.: vorher fehlten
          // Battlefield-Pod und Bahn-Pod hier, seit es beide auf main gibt.
          disciplineIds: [
            ...anwendbarkeit.arenaDisciplineIds,
            ...(anwendbarkeit.miniDmPresent ? [MINI_DM_DISCIPLINE_ID] : []),
            ...(anwendbarkeit.battlefieldPresent ? [BATTLEFIELD_DISCIPLINE_ID] : []),
            ...anwendbarkeit.bahnPodDisciplineIds,
          ],
        },
        persistence,
      );
      if (!begonnen) return fertig({ applicable: true, status: null, record: null }, "kein_snapshot");
      versuch = begonnen.versuch;
      startedAt = begonnen.startedAt;
    }

    const gemeinsam = {
      persistence,
      saveId: scope.saveId,
      seasonId: scope.seasonId,
      matchdayId: scope.matchdayId,
      signature,
      arenaDisciplineIds: anwendbarkeit.arenaDisciplineIds,
      mutatorTraitsByDisciplineId: anwendbarkeit.mutatorTraitsByDisciplineId,
      versuch,
      startedAt,
      miniDmPresent: anwendbarkeit.miniDmPresent,
      battlefieldPresent: anwendbarkeit.battlefieldPresent,
      bahnPodDisciplineIds: anwendbarkeit.bahnPodDisciplineIds,
    };
    const nodeLauf = fuehreVorlaufAus({
      ...gemeinsam,
      quickSim: true,
      runArenaFixturesImpl: options.runArenaFixturesNodeImpl ?? runArenaFixturesNode,
      runMiniDmFfaPodFixturesImpl: options.runMiniDmFfaPodFixturesNodeImpl ?? runMiniDmFfaPodFixturesNode,
      runBahnPodFixturesImpl: options.runBahnPodFixturesNodeImpl ?? runBahnPodFixturesNode,
      runBattlefieldPodFixturesImpl: options.runBattlefieldPodFixturesNodeImpl ?? runBattlefieldPodFixturesNode,
    });

    if (!mitlaufen) {
      // Lage 3: EIN `laufendeVorlaeufe`-Eintrag deckt Node UND einen etwaigen Chromium-Rueckfall
      // ab -- jeder andere Aufrufer (Buehnen-Poll, Lineup-Route) haengt sich daran, statt einen
      // zweiten Lauf zu starten.
      const gesamt: Promise<ArenaVorlaufRecord | null> = nodeLauf
        .catch(() =>
          fuehreVorlaufAus({
            ...gemeinsam,
            runArenaFixturesImpl: options.runArenaFixturesImpl,
            runMiniDmFfaPodFixturesImpl: options.runMiniDmFfaPodFixturesImpl,
            runBahnPodFixturesImpl: options.runBahnPodFixturesImpl,
            runBattlefieldPodFixturesImpl: options.runBattlefieldPodFixturesImpl,
          }),
        )
        .finally(() => {
          if (laufendeVorlaeufe.get(schluessel) === gesamt) laufendeVorlaeufe.delete(schluessel);
        });
      laufendeVorlaeufe.set(schluessel, gesamt);
      gesamt.catch((error) => {
        console.error(`[arena-vorlauf] quick-sim: Chromium-Rueckfall ausserhalb des try/catch gescheitert (${scope.saveId}/${scope.matchdayId}):`, error);
      });
    }

    try {
      const record = await nodeLauf;
      if (mitlaufen) {
        // Den ueberholten Chromium-Lauf abloesen: er rechnet zu Ende, darf aber nichts mehr
        // ueberschreiben (`finishArenaVorlauf()`), und niemand soll mehr auf ihn warten.
        laufendeVorlaeufe.delete(schluessel);
      }
      console.info(
        `[arena-vorlauf] quick-sim: ${scope.saveId}/${scope.matchdayId} per Node in ${Date.now() - start} ms (${mitlaufen ? "Chromium-Lauf ueberholt" : "neuer Versuch"}).`,
      );
      return fertig({ applicable: true, status: record?.status ?? null, record }, "node");
    } catch (error) {
      // Ein Eintrag ist nur fuer die Polls direkt nach DIESEM Druck auf den Knopf relevant.
      merkeNodeFehlschlag(schluessel);
      console.warn(
        `[arena-vorlauf] quick-sim: Node-Lauf fuer ${scope.saveId}/${scope.matchdayId} gescheitert -- Chromium-Vorlauf uebernimmt (${mitlaufen ? "laeuft bereits" : "gestartet"}): ${error instanceof Error ? error.message : String(error)}`,
      );
      const aktuell = persistence.getSaveById(scope.saveId);
      const record = aktuell ? readArenaVorlaufRecord(aktuell.gameState, scope) : null;
      return fertig({ applicable: true, status: "in_progress", record }, "chromium_rueckfall");
    }
  })().finally(() => {
    laufendeQuickSims.delete(schluessel);
  });
  laufendeQuickSims.set(schluessel, quickSim);
  return quickSim;
}

export { readArenaVorlaufRecord };
