/**
 * GEZEIGT GEGEN GEBUCHT (02.01., Chris: „D-P 0 Pkt? Warum?“, docs/regeln/gezeigt-gebucht.md).
 *
 * Mess- und Prueflogik, kein Spielcode: rechnet dasselbe Spiel einmal mit dem Runner der Buchung und einmal so, wie es die
 * Arena zeigt (Motor mit der Nutzlast des Hosts, Umschlag "alle", bis zum Schlusspfiff abgespielt). Die Nutzlast folgt
 * `FoundationBattleArenaHost.tsx` (`umschlag`), damit ein Feld, das nur EINE Seite kennt, hier als Abweichung auffaellt.
 */
import path from "node:path";
import vm from "node:vm";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { runArenaFixturesNode, runBahnPodFixturesNode, runBattlefieldPodFixturesNode, runMiniDmFfaPodFixturesNode } from "@/lib/battle/arena-node-runner";
import { bereiteBahnPodsVor, bereiteBattlefieldPodsVor, bereiteFixturesVor, bereiteMiniDmPodsVor } from "@/lib/battle/arena-headless-runner";
import { battlefieldPodFormatOption } from "@/lib/battle/arena-resolved-disciplines";
import { buildArenaMatchSeed, buildBahnPodMatchSeed, buildBattlefieldPodMatchSeed, buildMiniDmFfaPodMatchSeed } from "@/lib/battle/arena-seed";
import { ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { findLeagueFixturesForMatchday } from "@/lib/resolve/battle-mode-arena-team-points";
import { battlefieldFormatFuer } from "@/lib/resolve/battlefield-format";
import { zurufeUmschlag } from "@/lib/resolve/eingriffe-zurufe";
import { zurufKiFehlerUmschlag } from "@/lib/resolve/ki-stufen-zuruf";
import { getPodsForMatchday, resolvePodPlayerCountForMatchday } from "@/lib/season/mini-dm-pod-schedule";

export type GezeigtGebuchtVergleich = { spiel: string; gleich: boolean; gebucht: unknown; gezeigt: unknown; hinweis?: string };

type HudStand = {
  done: boolean;
  seiten: [number, number] | null;
  pod: { teams: Array<{ seite: number; platz: number | null; anzeige: string }> | null } | null;
  staffelGross?: { teams: Array<Record<string, unknown>> };
};
type Motor = {
  setDisc(d: string): void;
  anpfiffCountdown?(an: boolean): void;
  endstandNachlauf?(an: boolean): void;
  sondenLauf(ticks: number): void;
  hudErlebnis(): HudStand;
  zeitfahrenRundfahrtWeiter?(): boolean;
  miniDmFfaEvent(teams: unknown, saat: number, platz: unknown, optionen: unknown): { teams: Array<{ side: number; eventPlatz: number; rundenPunkteSumme: number }> };
};

const MOCKUPS = () => path.resolve(process.cwd(), "public", "mockups");
/** Notbremse in Anzeige-Sechzigsteln (rund 2,8 h Sendezeit), wie `schnellDurch()` im Motor. */
const TICK_GRENZE = 600_000;

/** Spielt die Arena mit dieser Nutzlast und gibt den Motor im Endzustand an `lies`. */
export async function zeigeArena<T>(nutzlast: Record<string, unknown>, disziplin: string, lies: (motor: Motor) => T, abspielen = true): Promise<T> {
  const kontext = baueMotorKontext();
  try {
    const fenster = kontext.fenster as Record<string, unknown> & { __arena?: Motor };
    fenster.__olyNutzlast = JSON.stringify(nutzlast);
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNutzlast); delete window.__olyNutzlast;", kontext.fenster);
    fenster.__olyOhneStartlauf = true;
    const skripte = ladeMotorSkripte(MOCKUPS());
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 5000 && !fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
    const motor = fenster.__arena;
    if (!motor) throw new Error("gezeigt-gegen-gebucht: Motor nicht bereit.");
    motor.setDisc(disziplin);
    motor.anpfiffCountdown?.(false);
    motor.endstandNachlauf?.(false);
    for (let ticks = 0; abspielen && ticks < TICK_GRENZE && !motor.hudErlebnis().done; ticks += 600) {
      motor.sondenLauf(600);
      if (disziplin === "time-trial") motor.zeitfahrenRundfahrtWeiter?.();
    }
    return lies(motor);
  } finally {
    kontext.aufraeumen();
  }
}

export async function gezeigtGegenGebucht(input: {
  gameState: GameState;
  saveId: string;
  matchdayId: string;
  disziplin: string;
  anzahl?: number;
}): Promise<GezeigtGebuchtVergleich[]> {
  const { gameState, saveId, matchdayId, disziplin } = input;
  const anzahl = input.anzahl ?? 1;
  const seasonId = gameState.season.id;
  const tag = gameState.seasonState.disciplineSchedule?.find((t) => t.matchdayId === matchdayId);
  const d1 = tag?.discipline1?.disciplineId ?? null;
  const d2 = tag?.discipline2?.disciplineId ?? null;
  const wurf = buildMatchdayMutatorTraitsBySide({ saveId, seasonId, matchdayId, d1DisciplineId: d1, d2DisciplineId: d2 });
  const mutatoren = [...(d1 === disziplin ? wurf.d1 : wurf.d2)];
  const verletzungsstand = ermittleArenaVerletzungsstand({ gameState, saveId, seasonId, matchdayId });
  const basis = (heimTeamId: string, gastTeamId: string) => ({
    aufstellung: {},
    mutatorenByDisciplineId: { [disziplin]: mutatoren },
    formatByDisciplineId: { ...arenaFormatByDisciplineId(gameState, matchdayId, "alle"), ...zurufKiFehlerUmschlag(gameState, "alle", matchdayId, heimTeamId, gastTeamId) },
    nurZuschauen: true,
  });
  const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const aus: GezeigtGebuchtVergleich[] = [];

  if (["mini-dm", "battlefield", "takeshis-castle", "staffel"].includes(disziplin)) {
    const pods = getPodsForMatchday(gameState, matchdayId, disziplin, { saveId }).slice(0, anzahl);
    const k = resolvePodPlayerCountForMatchday(gameState, matchdayId, disziplin, { saveId });
    const saat = (podId: string) =>
      disziplin === "mini-dm"
        ? buildMiniDmFfaPodMatchSeed({ saveId, seasonId, matchdayId, podId })
        : disziplin === "battlefield"
          ? buildBattlefieldPodMatchSeed({ saveId, seasonId, matchdayId, podId })
          : buildBahnPodMatchSeed({ saveId, seasonId, matchdayId, disciplineId: disziplin, podId });
    const eingaben = pods.map((pod) => ({ podId: pod.id, teamIds: pod.teamIds, seed: saat(pod.id) }));
    const optionen = { matchdayId, mutatoren, verletzungsstand, ...(k != null ? { k } : {}) };
    const nutzlastPod = (pod: { teamIds: readonly string[]; kaderJeTeam: unknown[][]; platzJeTeam: unknown[]; seed: number }) => ({
      teams: pod.kaderJeTeam.map((kader, i) => ({ name: pod.teamIds[i], kurz: pod.teamIds[i], kader })),
      k,
      saat: pod.seed,
      aufstellung: pod.platzJeTeam,
    });
    if (disziplin === "mini-dm") {
      const gebucht = await runMiniDmFfaPodFixturesNode(gameState, eingaben as never, optionen as never);
      const { vorbereitet } = bereiteMiniDmPodsVor(gameState, eingaben as never, optionen as never);
      for (const [i, pod] of vorbereitet.entries()) {
        const g = gebucht[i]!.teams.map((t) => [pod.teamIds.indexOf(t.teamId as never), t.eventPlatz]).sort((a, b) => a[0]! - b[0]!);
        // Die Rundenshow haengt am Seitenmarkup; gerechnet wird sie mit genau diesem Aufruf (renderMiniDmFfa, 83-01).
        const z = await zeigeArena(
          { ...basis(pod.teamIds[0]!, pod.teamIds[1]!), heim: pod.kaderJeTeam[0], gast: pod.kaderJeTeam[1] },
          disziplin,
          (motor) => motor.miniDmFfaEvent(pod.kaderJeTeam, pod.seed, pod.platzJeTeam, { ...(k != null ? { k } : {}), formSaat: pod.seed }).teams.map((t) => [t.side, t.eventPlatz]),
          false,
        );
        aus.push({ spiel: pod.teamIds.join("/"), gleich: gleich(g, z), gebucht: g, gezeigt: z });
      }
      return aus;
    }
    const battlefield = disziplin === "battlefield";
    const gebucht = battlefield
      ? await runBattlefieldPodFixturesNode(gameState, eingaben as never, optionen as never)
      : await runBahnPodFixturesNode(gameState, disziplin, eingaben as never, optionen as never);
    const { vorbereitet } = battlefield ? bereiteBattlefieldPodsVor(gameState, eingaben as never, optionen as never) : bereiteBahnPodsVor(gameState, eingaben as never, optionen as never);
    for (const [i, pod] of vorbereitet.entries()) {
      const p = nutzlastPod(pod as never);
      const g = gebucht[i]!.teams.map((t) => [pod.teamIds.indexOf(t.teamId as never), t.eventPlatz, ...(battlefield ? [Math.round((t as { punkte: number }).punkte)] : [])]).sort((a, b) => a[0]! - b[0]!);
      const z = await zeigeArena(
        {
          ...basis(pod.teamIds[0]!, pod.teamIds[1]!),
          heim: pod.kaderJeTeam[0],
          gast: pod.kaderJeTeam[1],
          ...(battlefield
            ? { battlefieldPod: { ...p, ...battlefieldPodFormatOption(battlefieldFormatFuer(gameState, matchdayId)) } }
            : { bahnPodByDisciplineId: { [disziplin]: p }, staffelGross: p.teams.length > 4 ? p : null }),
        },
        disziplin,
        (motor) => (motor.hudErlebnis().pod?.teams ?? []).map((t) => [t.seite, t.platz, ...(battlefield ? [Number(t.anzeige)] : [])]).sort((a, b) => Number(a[0]) - Number(b[0])),
      );
      aus.push({ spiel: pod.teamIds.slice(0, 4).join("/"), gleich: gleich(g, z), gebucht: g, gezeigt: z });
    }
    return aus;
  }

  const fixtures = (["liga1", "liga2"] as const)
    .flatMap((stufe) => findLeagueFixturesForMatchday(gameState, stufe as never, matchdayId).slice(0, Math.ceil(anzahl / 2)))
    .slice(0, anzahl)
    .map((f) => ({
      homeTeamId: f.homeTeamId,
      awayTeamId: f.awayTeamId,
      matchdayId,
      seed: buildArenaMatchSeed({ saveId, seasonId, matchdayId, disciplineId: disziplin, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId }),
    }));
  const gebucht = await runArenaFixturesNode(gameState, fixtures, disziplin, { mutatoren, verletzungsstand });
  const vorbereitet = bereiteFixturesVor(gameState, fixtures, undefined, disziplin, verletzungsstand);
  for (const [i, v] of vorbereitet.entries()) {
    const g = gebucht[i]!.seiten;
    const z = await zeigeArena(
      {
        ...basis(v.homeTeamId, v.awayTeamId),
        heim: v.heim,
        gast: v.gast,
        aufstellung: v.aufstellung,
        seedByDisciplineId: { [disziplin]: v.seed },
        kulisseByDisciplineId: v.kulisseByDisciplineId,
        ...(v.strategieByDisciplineId ? { strategieByDisciplineId: v.strategieByDisciplineId } : {}),
        ...zurufeUmschlag(gameState, disziplin, matchdayId, v.homeTeamId, v.awayTeamId),
        meta: { heimTeamId: v.homeTeamId, gastTeamId: v.awayTeamId, heimName: v.homeTeamId, gastName: v.awayTeamId },
      },
      disziplin,
      (motor) => motor.hudErlebnis(),
    );
    aus.push({ spiel: `${v.homeTeamId}:${v.awayTeamId}`, gleich: gleich(g, z.seiten), gebucht: g, gezeigt: z.seiten, ...(z.done ? {} : { hinweis: "nicht zu Ende gespielt" }) });
  }
  return aus;
}
