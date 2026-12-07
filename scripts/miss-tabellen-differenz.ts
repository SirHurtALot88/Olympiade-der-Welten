// ===================================================================================
// TABELLEN-DIFFERENZ: MESSUNG AN ECHTEN SPIELTAGEN (07.12., docs/design/tabellen-differenz-07-12.md).
//
// Spielt Spieltage ueber den echten Buchungsweg (Auto-Run mit Arena-Quick-Sim, Resolve, E1, Buchung) und schreibt je
// gebuchter Duell- bzw. Pod-Zeile die Grundlage der Tabellen-Differenz heraus (`tabellenSkala`: Anker-Variante, Marge in
// der Groesse der Knoten, Feldgroesse) plus Seitenstand und Ausgang. Ausgewertet wird mit
// scripts/werte-tabellen-differenz-aus.ts.
//
// Je Lauf mehrere KLONE desselben Ausgangsstands (eigene Save-Id = eigener Saatstrom der Arena). Jeder Klon dreht die
// Format-Ziehung der Format-Disziplinen weiter und spielt im Wechsel die Wertungsmodi der Saison bzw. ihr Gegenteil,
// damit jede Anker-Variante vorkommt. Paarungen und Kadergroessen bleiben die des Spielplans.
//
//   --quelle live   Ausgangsstand = aktiver Spielstand der SQLite (Kopie des Live-Abbilds!), ab dem naechsten Spieltag
//   --quelle ki     frisches Spiel mit 32 KI-Teams von Anfang an (Wizard-Pfad wie scripts/miss-pp-skala.ts)
//
// AUFRUF (nur auf einer WEGWERF-Kopie, nie auf dem Abbild selbst oder dem Produktions-Store):
//   OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 OLY_APP_SQLITE_PATH=/tmp/.../kopie.sqlite \
//     npx tsx scripts/miss-tabellen-differenz.ts --quelle live --klone 6 --aus /tmp/.../live.jsonl --wegwerf
// ===================================================================================
import { appendFileSync } from "node:fs";

import type { GameState } from "@/lib/data/olyDataTypes";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { FORMAT_VARIANTEN } from "@/lib/resolve/format-varianten";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

const argv = process.argv.slice(2);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : null;
};
const QUELLE = opt("quelle") ?? "live";
const KLONE = Number(opt("klone") ?? 4);
const AUS = opt("aus") ?? "/tmp/tabellen-differenz.jsonl";
const START = Number(opt("start") ?? 0);
/**
 * `--fokus basketball:dreier,football:goalline`: jeder Spieltag des Klons spielt diese beiden Disziplinen im genannten Format
 * (Kadergroessen des Spielplans bleiben je Spieltag), damit die Varianten aus Chris' Beispiel dicht gemessen werden.
 */
const FOKUS = (opt("fokus") ?? "")
  .split(",")
  .filter(Boolean)
  .map((x) => x.split(":") as [string, string]);

if (!argv.includes("--wegwerf")) {
  console.error("Nur mit --wegwerf (und OLY_APP_SQLITE_PATH auf eine Wegwerf-Kopie).");
  process.exit(2);
}
if (!process.env.OLY_APP_SQLITE_PATH || /persistence\/oly-app\.sqlite$/.test(process.env.OLY_APP_SQLITE_PATH)) {
  console.error("OLY_APP_SQLITE_PATH muss auf eine Wegwerf-Kopie zeigen.");
  process.exit(2);
}

const persistence = createPersistenceService();
const t0 = Date.now();
const log = (s: string) => console.log(`[tabdiff ${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`);

async function legeKiSpielAn(): Promise<string> {
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const saveId = angelegt.save.saveId;
  await fuehreLigaSetupDraftAus({
    persistence,
    saveId,
    seasonId: persistence.getSaveById(saveId)!.gameState.season.id,
    callerWritableTeamIds: null,
    excludeTeamIds: [],
    logPrefix: "[tabdiff]",
  });
  const nachDraft = persistence.getSaveById(saveId)!;
  persistence.saveSingleplayerState(saveId, applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }));
  return saveId;
}

const ANDERS = (m: string) => (m === "solo" ? "team" : m === "team" ? "solo" : m);

/** Format-Ziehung und Modi des Klons i: Formate reihum, Modi im Wechsel wie die Saison bzw. gedreht. */
function richteKlonEin(gs: GameState, i: number): GameState {
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  const fv = ss.formatVarianten as { ziehung?: Record<string, Record<string, string>>; wertung?: Record<string, string> } | undefined;
  if (FOKUS.length === 2) {
    const alle = (gs.seasonState.disciplineSchedule ?? []).flatMap((e) => [e.discipline1, e.discipline2]).filter((x) => x != null);
    const vorlage = (d: string) => alle.find((x) => x!.disciplineId === d);
    const setze = (slot: (typeof alle)[number], d: string) => {
      const v = vorlage(d);
      return slot && v ? { ...slot, disciplineId: d, displayName: v.displayName, category: v.category } : slot;
    };
    gs.seasonState.disciplineSchedule = (gs.seasonState.disciplineSchedule ?? []).map((e) => ({
      ...e,
      discipline1: setze(e.discipline1, FOKUS[0]![0]),
      discipline2: setze(e.discipline2, FOKUS[1]![0]),
    })) as typeof gs.seasonState.disciplineSchedule;
  }
  const plan = gs.seasonState.disciplineSchedule ?? [];
  if (fv?.ziehung) {
    const ziehung: Record<string, Record<string, string>> = { ...fv.ziehung };
    let zaehler = i;
    for (const e of plan) {
      for (const slot of [e.discipline1, e.discipline2]) {
        const d = slot?.disciplineId;
        const eintrag = d ? FORMAT_VARIANTEN[d] : undefined;
        const varianten = eintrag?.freigegeben ? eintrag.formate : undefined;
        if (!d || !varianten || varianten.length < 2) continue;
        const fokus = FOKUS.find(([fd]) => fd === d)?.[1];
        ziehung[e.matchdayId] = { ...(ziehung[e.matchdayId] ?? {}), [d]: fokus ?? varianten[zaehler % varianten.length]!.id };
        zaehler += 1;
      }
    }
    const wertung = fv.wertung && i % 2 === 1 ? Object.fromEntries(Object.entries(fv.wertung).map(([d, m]) => [d, ANDERS(m)])) : fv.wertung;
    ss.formatVarianten = { ...fv, ziehung, ...(wertung ? { wertung } : {}) };
  }
  const wm = ss.wertungsModi as { modi?: Record<string, string> } | undefined;
  if (wm?.modi && i % 2 === 1) ss.wertungsModi = { ...wm, modi: Object.fromEntries(Object.entries(wm.modi).map(([d, m]) => [d, ANDERS(m)])) };
  return gs;
}

async function spieleSaison(saveId: string, klon: number) {
  for (let schutz = 0; schutz < 30; schutz += 1) {
    const aktuell = persistence.getSaveById(saveId)!;
    const seasonId = aktuell.gameState.season.id;
    const matchdayId = aktuell.gameState.matchdayState.matchdayId;
    const lauf0 = async (arenaModus: "quick-sim" | "inline") =>
      runLocalMatchdayAutoRun(
        {
          saveId,
          seasonId,
          matchdayId,
          source: "sqlite",
          execute: true,
          dryRun: false,
          confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
          options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus },
        },
        persistence,
      );
    let lauf = await lauf0("quick-sim");
    for (let v = 0; !lauf.ok && lauf.blockingReasons.includes("arena_vorlauf_laeuft") && v < 60; v += 1) {
      await new Promise((r) => setTimeout(r, 5000));
      lauf = await lauf0("inline");
    }
    if (!lauf.ok) {
      log(`Klon ${klon} ${matchdayId}: Auto-Run blockiert: ${lauf.blockingReasons.slice(0, 3).join(" | ")}`);
      return;
    }
    schreibeZeilen(saveId, klon, matchdayId);
    const adv = await executeMatchdayAdvance({ saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    log(`Klon ${klon} ${matchdayId} gespielt`);
    if (!adv.ok || !adv.applied) return;
    if (persistence.getSaveById(saveId)!.gameState.season.id !== seasonId) return;
  }
}

function schreibeZeilen(saveId: string, klon: number, matchdayId: string) {
  const gs = persistence.getSaveById(saveId)!.gameState;
  const mr = (gs.seasonState.matchdayResults ?? []).find((r) => r.matchdayId === matchdayId);
  if (!mr) return;
  const zeilen = (gs.seasonState.disciplineResults ?? [])
    .filter((z) => z.matchdayResultId === mr.id && z.tabellenSkala)
    .map((z) => ({
      quelle: QUELLE,
      klon,
      saveId,
      md: matchdayId,
      d: z.disciplineId,
      seite: z.disciplineSide,
      team: z.teamId,
      gegner: z.opponentTeamId ?? null,
      punkte: z.teamPoints ?? null,
      seiten: z.duellSeiten ?? null,
      verhaeltnis: z.verhaeltnis ?? null,
      ergebnis: z.ergebnisNormiert ?? null,
      wertungsModus: z.wertungsModus ?? null,
      pod: z.miniDmPod ? { id: z.miniDmPod.podId, platz: z.miniDmPod.platz } : null,
      ...z.tabellenSkala,
    }));
  if (zeilen.length) appendFileSync(AUS, zeilen.map((x) => JSON.stringify(x)).join("\n") + "\n");
}

async function main() {
  const basis = QUELLE === "ki" ? await legeKiSpielAn() : persistence.getActiveSave()?.saveId;
  if (!basis) throw new Error("kein Ausgangsstand");
  log(`Ausgangsstand ${basis} (${QUELLE}), ${KLONE} Klone ab ${START}`);
  for (let i = START; i < START + KLONE; i += 1) {
    const klon = persistence.cloneSave(basis, `tabdiff-${QUELLE}-${i}`, null, { activate: false });
    // Alle Teams als KI: im Klon stellt der Auto-Run jede Aufstellung (die Live-Kader bleiben, nur die Hand am Einsatz
    // ist die KI) -- sonst wartet der Spieltag auf die Menschen. Nur Messkopie, nie der Live-Stand.
    const roh = structuredClone(persistence.getSaveById(klon.saveId)!.gameState);
    const gs = richteKlonEin(applyGameModeOwnership(roh, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }), i);
    persistence.saveSingleplayerState(klon.saveId, gs);
    log(`Klon ${i}: ${klon.saveId}`);
    await spieleSaison(klon.saveId, i);
    persistence.deleteSave(klon.saveId);
  }
  log("fertig");
}

void main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
