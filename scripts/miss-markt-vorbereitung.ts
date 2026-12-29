/** Gemeinsame Vorbereitung der Markt-Messungen: aus einem laufenden Stand (Kopie) ein Sommer nach der Abrechnung, ohne ein Spiel zu rechnen. */
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { kiMarktListeAbschluss } from "@/lib/market/ki-markt-liste";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleAngebotsTischNeuesSpiel } from "@/lib/resolve/angebots-tisch";
import { stempleInteresseStufenNeuesSpiel } from "@/lib/resolve/interesse-stufen";
import { stempleKiBeobachterNeuesSpiel } from "@/lib/resolve/ki-beobachter";
import { stempleKiDraftPlanNeuesSpiel } from "@/lib/resolve/ki-draft-plan";
import { stempleKiDraftAlterNeuesSpiel } from "@/lib/resolve/ki-draft-alter";
import { stempleKiDuellNeuesSpiel } from "@/lib/resolve/ki-duell";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleKlauselRueckkaufNeuesSpiel } from "@/lib/resolve/klausel-rueckkauf";
import { stempleKlubGedaechtnisNeuesSpiel } from "@/lib/resolve/klub-gedaechtnis";
import { stempleKlubGespraechNeuesSpiel } from "@/lib/resolve/klub-gespraech";
import { stempleKlubPlanRegelNeuesSpiel } from "@/lib/resolve/klub-plan";
import { stempleLeiheNeuesSpiel } from "@/lib/resolve/leihe";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleSommerGeldNeuesSpiel } from "@/lib/resolve/sommer-geld";
import { stempleVermittlerBieterNeuesSpiel } from "@/lib/resolve/vermittler-bieter";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { CASH_PRIZE_APPLY_CONFIRM_TOKEN, executeCashPrizeApply } from "@/lib/season/cash-prize-apply-service";

const STEMPEL: Array<[string, (g: GameState) => GameState]> = [
  ["saisonKalender", stempleSaisonKalenderNeuesSpiel],
  ["sommerGeld", stempleSommerGeldNeuesSpiel],
  ["kiDraftPlan", stempleKiDraftPlanNeuesSpiel],
  ["kiDraftAlter", stempleKiDraftAlterNeuesSpiel],
  ["interesseStufen", stempleInteresseStufenNeuesSpiel],
  ["vermittlerBieter", stempleVermittlerBieterNeuesSpiel],
  ["kiBeobachter", stempleKiBeobachterNeuesSpiel],
  ["kiFensterPlan", stempleKiFensterPlanNeuesSpiel],
  ["klubPlanRegel", stempleKlubPlanRegelNeuesSpiel],
  ["kiDuell", stempleKiDuellNeuesSpiel],
  ["klubGedaechtnis", stempleKlubGedaechtnisNeuesSpiel],
  ["klauselRueckkauf", stempleKlauselRueckkaufNeuesSpiel],
  ["klubGespraech", stempleKlubGespraechNeuesSpiel],
  ["leihe", stempleLeiheNeuesSpiel],
  ["angebotsTisch", stempleAngebotsTischNeuesSpiel],
  ["zuHaben", stempleZuHabenNeuesSpiel],
];

export function neueSpielStempel(gameState: GameState): GameState {
  return STEMPEL.reduce((stand, [feld, stemple]) => {
    const seasonState = { ...(stand.seasonState as unknown as Record<string, unknown>) };
    delete seasonState[feld];
    const neu = stemple({ ...stand, seasonState: seasonState as unknown as GameState["seasonState"] });
    // Mitten in der Saison gälte der Stempel erst ab dem nächsten Spieltag; für die Messung gilt er wie in einem neuen Spiel von Anfang an.
    const stempel = (neu.seasonState as unknown as Record<string, { wechsel: Array<{ ab: string | null; format: string }> } | undefined>)[feld];
    if (!stempel) return neu;
    const ganz = { ...stempel, wechsel: [{ ab: null, format: stempel.wechsel.at(-1)!.format }] };
    return { ...neu, seasonState: { ...neu.seasonState, [feld]: ganz } };
  }, gameState);
}

export function oeffneKopie() {
  const pfad = process.env.OLY_APP_SQLITE_PATH;
  if (!pfad?.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");
  const persistence = createPersistenceService();
  const saveId = process.env.OLY_SAVE_ID ?? [...persistence.listSaves()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
  return { persistence, saveId };
}

/** Die Marktrunden gelten erst ab Saison 2 (davor gibt es den Startdraft): für die Messung heißt die Saison der Kopie durchgehend „2“. */
function alsZweiteSaison(gameState: GameState): GameState {
  return JSON.parse(JSON.stringify(gameState).replace(/season-1(?!\d)/g, "season-2").replace(/Season 1(?!\d)/g, "Season 2")) as GameState;
}

/**
 * Die Marktwoche der neuen Saison: Spieltag 1 offen, noch nichts gewertet, der Kalender steht in der Preseason. `runde` 1 bis 3 ist die
 * Marktwoche (Woche 2), `null` die Woche danach (nach dem Deadline Day).
 */
export function alsPreseason(gameState: GameState, runde: number | null): GameState {
  const state = neueSpielStempel({ ...gameState, gamePhase: "season_active", season: { ...gameState.season, currentMatchday: 1 }, matchdayState: { ...gameState.matchdayState, matchdayId: gameState.season.matchdayIds![0]!, status: "planning" } });
  // Die Wertungen der gerade gespielten Saison gehören nicht zur neuen (die Kopie wird unten nur umbenannt).
  const ohneWertungen = { ...state, seasonState: { ...state.seasonState, matchdayResults: (state.seasonState.matchdayResults ?? []).filter((r) => r.seasonId !== state.season.id) } };
  const woche = kalenderFuer(ohneWertungen)!.wochen.find((w) => w.art === "preseason" && w.imBlock === (runde == null ? 3 : 2))!;
  return {
    ...ohneWertungen,
    seasonState: { ...ohneWertungen.seasonState, kalender: { seasonId: state.season.id, erledigtBis: woche.nr - 1, ...(runde != null ? { marktRunde: { wocheNr: woche.nr, runde } } : {}) } },
  };
}

/** Restspieltage nur buchen, Saison abrechnen, Klub-Pläne neu. Schreibt auf die Kopie. */
export async function bereiteSommerVor() {
  const { persistence, saveId } = oeffneKopie();
  const save = persistence.getSaveById(saveId)!;
  let gs = neueSpielStempel(save.gameState);
  const gespielt = new Set((gs.seasonState.matchdayResults ?? []).filter((m) => m.seasonId === gs.season.id).map((m) => m.matchdayId));
  for (const id of gs.season.matchdayIds ?? []) if (!gespielt.has(id)) gs = bucheSpieltagFinanzen(gs, id);
  const letzter = gs.season.matchdayIds!.at(-1)!;
  gs = { ...gs, gamePhase: "season_completed", season: { ...gs.season, currentMatchday: gs.season.matchdayIds!.length }, matchdayState: { ...gs.matchdayState, matchdayId: letzter } };
  persistence.saveSingleplayerState(saveId, gs, { status: save.status });
  const abrechnung = await executeCashPrizeApply(
    { saveId, seasonId: gs.season.id, matchdayId: letzter, source: "sqlite", phase: "season_end", dryRun: false, execute: true, confirm: CASH_PRIZE_APPLY_CONFIRM_TOKEN },
    persistence,
  );
  if (abrechnung.blockingReasons.length > 0) console.log(`Abrechnung: ${abrechnung.blockingReasons.join(", ")}`);
  const nach = persistence.getSaveById(saveId)!;
  persistence.saveSingleplayerState(saveId, kiMarktListeAbschluss(aktualisiereKlubPlaene(alsZweiteSaison(nach.gameState)), letzter), { status: nach.status });
  return { persistence, saveId };
}
