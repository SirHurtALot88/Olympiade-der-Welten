/**
 * MESSUNG DREI PUNKTE (13.12., lib/resolve/drei-punkte.ts): eine Saison mit 32 KI-Teams.
 *
 * Gespielt wird mit der NEUEN Regel (Standard). Die "alte" Tabelle desselben Laufs entsteht exakt aus denselben Duellen, indem jede
 * gebuchte 3 als 2 gezaehlt wird (`punkteAlt`); so unterscheiden sich alt und neu nur in den Punkten, nicht durch Zufall zwischen
 * zwei Laeufen. (Ein Lauf mit Stempel "alt" laesst sich nicht erzwingen: der erste gewertete Spieltag stempelt nach dem Schalter neu;
 * fuer einen echten Alt-Lauf `OLY_DREI_PUNKTE=alt` setzen.) Gemessen: Tabellenspreizung je Liga (Spanne, Standardabweichung, Abstaende),
 * Anteil der 3P-Siege, Rangtausch gegenueber der alten Wertung und die Summenprobe (Tabelle = Summe der gebuchten Team-Punkte).
 *
 * AUFRUF (Wegwerf-SQLite!):
 *   OLY_APP_SQLITE_PATH=/tmp/basis.sqlite npx tsx scripts/miss-drei-punkte-saison.ts anlage
 *   cp /tmp/basis.sqlite /tmp/lauf1.sqlite
 *   OLY_ARENA_CHROMIUM_EXECUTABLE=<chromium> OLY_APP_SQLITE_PATH=/tmp/lauf1.sqlite npx tsx scripts/miss-drei-punkte-saison.ts lauf neu <saveId> /tmp/lauf1.json [anzahl-spieltage]
 *   npx tsx scripts/miss-drei-punkte-saison.ts auswerten /tmp/lauf1.json [/tmp/lauf2.json]
 *   (eine schon gespielte SQLite nur auslesen: ... auslesen neu <saveId> /tmp/lauf1.json)
 */
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { chooseSponsorOfferForAiTeams } from "@/lib/sponsor/sponsor-offer-service";

const [befehl, a1, a2, a3, a4] = process.argv.slice(2);

async function anlage() {
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const, sandbox: true };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const saveId = angelegt.save.saveId;
  // 32 KI-Teams von Anfang an: das technisch noetige Chris-Team sofort auf KI, bevor der Draft laeuft.
  const kiState = chooseSponsorOfferForAiTeams(
    applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
  );
  persistence.saveSingleplayerState(saveId, kiState);
  const dr = await fuehreLigaSetupDraftAus({
    persistence,
    saveId,
    seasonId: persistence.getSaveById(saveId)!.gameState.season.id,
    callerWritableTeamIds: null,
    excludeTeamIds: [],
    logPrefix: "[miss-drei-punkte]",
  });
  console.log(`Draft: ${dr.status}`);
  console.log(`SAVE_ID=${saveId}`);
}

async function lauf(regel: "alt" | "neu", saveId: string, out: string, tageMax?: number) {
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const g0 = persistence.getSaveById(saveId)!.gameState;
  const tage = tageMax ?? g0.season.matchdayIds.length;
  for (let i = 0; i < tage; i += 1) {
    const aktuell = persistence.getSaveById(saveId)!;
    const seasonId = aktuell.gameState.season.id;
    const matchdayId = aktuell.gameState.matchdayState.matchdayId;
    const l = await runLocalMatchdayAutoRun(
      {
        saveId, seasonId, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
        options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false },
      },
      persistence,
    );
    if (!l.ok) throw new Error(`${matchdayId} blockiert: ${l.blockingReasons.slice(0, 3).join(" | ")}`);
    const adv = await executeMatchdayAdvance({ saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    if (!adv.ok || !adv.applied) throw new Error(`Spieltagswechsel blockiert: ${adv.blockingReasons.join(" | ")}`);
    if ((i + 1) % 5 === 0) console.log(`[${regel}] Spieltag ${i + 1}/${tage}`);
  }
  auslesen(regel, saveId, out, tage);
}

/** Liest eine gespielte Saison aus der SQLite und schreibt Tabelle neu (gebucht) und alt (jede 3 als 2 gezaehlt, exakt dieselben Duelle). */
function auslesen(regel: string, saveId: string, out: string, tage: number) {
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const gs = persistence.getSaveById(saveId)!.gameState;
  const standings = gs.seasonState.standings ?? {};
  const ligaVon = (id: string) => gs.seasonState.leagueByTeamId?.[id] ?? "liga1";
  const zeilen = (gs.seasonState.disciplineResults ?? []).filter(
    (z) => z.resolutionSource === "arena" || z.resolutionSource === "pps_duell" || z.resolutionSource === "mini_dm_pod",
  );
  const summe = new Map<string, number>();
  const summeAlt = new Map<string, number>();
  let siege = 0;
  let siege3 = 0;
  let einsaetze = 0;
  let falscheDrei = 0;
  for (const z of zeilen) {
    const p = z.teamPoints ?? 0;
    summe.set(z.teamId, (summe.get(z.teamId) ?? 0) + p);
    summeAlt.set(z.teamId, (summeAlt.get(z.teamId) ?? 0) + Math.min(p, 2));
    einsaetze += 1;
    if (p >= 2) siege += 1;
    if (p >= 3) siege3 += 1;
    if (p > 3) falscheDrei += 1;
  }
  const tabelle = gs.teams.map((t) => ({
    teamId: t.teamId,
    liga: ligaVon(t.teamId),
    punkte: standings[t.teamId]?.points ?? 0,
    summeTeamPoints: summe.get(t.teamId) ?? 0,
    punkteAlt: summeAlt.get(t.teamId) ?? 0,
  }));
  const abweichung = tabelle.filter((t) => Math.abs(t.punkte - t.summeTeamPoints) > 1e-6).length;
  fs.writeFileSync(out, JSON.stringify({ regel, saveId, tage, tabelle, einsaetze, siege, siege3, falscheDrei, tabelleGegenSummeAbweichend: abweichung }));
  console.log(`[${regel}] fertig: ${out} (Einsaetze ${einsaetze}, Siege ${siege}, davon 3P ${siege3}, Tabelle<>Summe ${abweichung})`);
}

function auswerten(...pfade: string[]) {
  const laeufe = pfade.map((p) => JSON.parse(fs.readFileSync(p, "utf8")));
  const mittel = (l: number[]) => l.reduce((x, y) => x + y, 0) / Math.max(1, l.length);
  const sd = (l: number[]) => Math.sqrt(mittel(l.map((x) => (x - mittel(l)) ** 2)));
  const r2 = (x: number) => Math.round(x * 100) / 100;
  type Z = { teamId: string; liga: string; punkte: number; punkteAlt: number };
  const rangVon = (tab: Array<{ teamId: string; punkte: number }>) => {
    const s = [...tab].sort((a, b) => b.punkte - a.punkte || a.teamId.localeCompare(b.teamId));
    return new Map(s.map((t, i) => [t.teamId, i + 1] as const));
  };
  const spearman = (a: Map<string, number>, b: Map<string, number>) => {
    const ids = [...a.keys()];
    const n = ids.length;
    const d2 = ids.reduce((s, id) => s + (a.get(id)! - b.get(id)!) ** 2, 0);
    return 1 - (6 * d2) / (n * (n * n - 1));
  };
  console.log("Lauf | Liga | Regel | Ø Punkte | Spanne (max-min) | Std | Platz 1 zu 2 | Platz 1 zu 4 | Letzter zu Vorletzter");
  laeufe.forEach((lauf, nr) => {
    for (const liga of ["liga1", "liga2"]) {
      const tab = (lauf.tabelle as Z[]).filter((t) => t.liga === liga);
      for (const [name, feld] of [["alt (2)", "punkteAlt"], ["neu (3)", "punkte"]] as const) {
        const p = tab.map((t) => t[feld]).sort((x, y) => y - x);
        console.log([nr + 1, liga, name, r2(mittel(p)), p[0]! - p[p.length - 1]!, r2(sd(p)), p[0]! - p[1]!, p[0]! - p[3]!, p[p.length - 2]! - p[p.length - 1]!].join(" | "));
      }
      const ra = rangVon(tab.map((t) => ({ teamId: t.teamId, punkte: t.punkteAlt })));
      const rn = rangVon(tab.map((t) => ({ teamId: t.teamId, punkte: t.punkte })));
      const tausch = [...ra.keys()].filter((id) => ra.get(id) !== rn.get(id)).length;
      const gross = Math.max(...[...ra.keys()].map((id) => Math.abs(ra.get(id)! - rn.get(id)!)));
      const meisterGleich = [...ra.entries()].find(([, r]) => r === 1)![0] === [...rn.entries()].find(([, r]) => r === 1)![0];
      console.log(`Lauf ${nr + 1} ${liga}: Rangkorrelation alt/neu ${r2(spearman(ra, rn))}, Teams mit anderem Rang ${tausch} von ${ra.size}, groesster Rangsprung ${gross}, Meister gleich: ${meisterGleich}`);
    }
    console.log(`Lauf ${nr + 1}: Einsaetze ${lauf.einsaetze}, Siege ${lauf.siege}, davon 3P ${lauf.siege3} (${r2((lauf.siege3 / Math.max(1, lauf.siege)) * 100)} % der Siege); Tabelle = Summe der gebuchten Team-Punkte: abweichende Teams ${lauf.tabelleGegenSummeAbweichend}; Zeilen mit mehr als 3 Punkten ${lauf.falscheDrei}`);
  });
}

(async () => {
  if (befehl === "anlage") await anlage();
  else if (befehl === "lauf") await lauf(a1 as "alt" | "neu", a2!, a3!, a4 ? Number(a4) : undefined);
  else if (befehl === "auslesen") auslesen(a1!, a2!, a3!, 20);
  else if (befehl === "auswerten") auswerten(...process.argv.slice(3));
  else throw new Error("Aufruf: anlage | lauf <alt|neu> <saveId> <out.json> | auswerten <lauf1.json> [lauf2.json]");
})();
