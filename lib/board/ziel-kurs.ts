/**
 * KURS EINES VORSTANDSZIELS: auf Kurs / gefährdet / verfehlt — nur Anzeige (Review 22.11., Befund 3.9).
 *
 * Problem: der gespeicherte Status (`TeamSeasonObjectiveStatus`) vergleicht den Ist-Stand mit dem
 * Zielwert, als wäre die Saison schon vorbei. Ein Rangziel nach Spieltag 7 steht dann auf "failed",
 * obwohl es noch zwölf Spieltage lang erreichbar ist; Startseite, Postfach und Office meldeten früh
 * "verfehlt". Ein Ziel, das nach einem Drittel der Saison endgültig verloren wirkt, motiviert nicht.
 *
 * Regel (Chris, 22.11., Top-5 der Review): mitten in der Saison rechnet diese Funktion zum Saisonende
 * hoch (Ist-Stand + noch offene Spieltage) und sagt "verfehlt" erst, wenn das Ziel rechnerisch nicht
 * mehr erreichbar ist. Bis dahin ist ein Ziel "auf Kurs" (jetzt erfüllt oder offen) oder "gefährdet".
 *
 * DIE AUSWERTUNG AM SAISONENDE BLEIBT UNVERÄNDERT. Diese Datei schreibt nichts, ändert keinen Status
 * im Spielstand und nichts an Vertrauen, Druck oder Abrechnung — sie übersetzt nur für die Anzeige.
 * Am Saisonende (keine Spieltage mehr offen) gilt der gespeicherte Status 1:1.
 * Vor dem ersten gewerteten Spieltag ist nichts „gefährdet“: der Zwischenstand ist nur der Startwert.
 *
 * Wann ist ein Ziel mitten in der Saison wirklich verloren?
 *  - Rangziele nach Tabellenpunkten (`expectation-rank`, `sport-rank-N`): wenn selbst bei allen noch
 *    möglichen Punkten (Duell: 4 je Spieltag) zu viele Teams strikt davor bleiben
 *    (`bestReachableRank`). Gleichstand zählt als offen.
 *  - Zähler, die nur wachsen (Signatursiege, Medaillen) und Obergrenzen für Zähler (Außenseiter-
 *    Niederlagen): deren Status prüft die Erreichbarkeit schon selbst (`current + remaining < target`),
 *    ein "failed" ist dort ein Beweis.
 *  - Zusagen und Vorstandsgespräche (`vorstand-*`, `board-*`): entscheiden ihren Status selbst.
 *  Alles andere (Kasse, Gehaltsquote, Moral, Ränge nach Marktwert o. ä.) kann sich bis zum Saisonende
 *  noch drehen: höchstens "gefährdet".
 */
import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";
import { getRemainingMatchdays, vorDemErstenSpieltag } from "@/lib/board/team-season-objectives-service";
import { zielPoolTempo } from "@/lib/board/ziel-pool";
import { lieblingZielNeuFuer } from "@/lib/board/liebling-ziel";
import { LIEBLING_ZIEL_ID } from "@/lib/board/vorstand-ziele-erweitert";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";
import { bestReachableRank, maxPointsPerMatchdayFor } from "@/lib/season/title-race";

export type ZielKurs = "erreicht" | "auf-kurs" | "gefaehrdet" | "verfehlt";

export type ZielKursInfo = {
  kurs: ZielKurs;
  /** Kurzer Text für Chip/Zeile. */
  label: string;
  /** Ein Satz, warum (für Tooltip und Kleinzeile). */
  begruendung: string;
  /** Pool-Ziel deutlich hinter dem Saisonfortschritt (rot). */
  schlecht?: boolean;
  /** Noch offene Spieltage, mit denen gerechnet wurde. */
  verbleibendeSpieltage: number;
};

export const ZIEL_KURS_LABEL: Record<ZielKurs, string> = {
  erreicht: "Erfüllt",
  "auf-kurs": "Auf Kurs",
  gefaehrdet: "Gefährdet",
  verfehlt: "Verfehlt",
};

/** Zähler, die nur wachsen: "jetzt erfüllt" bleibt erfüllt. */
function istMonotonErreichbar(objectiveId: string): boolean {
  return (
    objectiveId === "sport-signature-wins" ||
    objectiveId === "sport-matchday-medals" ||
    objectiveId === "development-xp-spend" ||
    objectiveId.startsWith("facility-") ||
    // Pool-Ziele setzen „erfuellt“ nur, wenn es feststeht (Zaehler) oder die Saison vorbei ist.
    objectiveId.startsWith("pool-") ||
    objectiveId.startsWith("vorstand-") ||
    objectiveId.startsWith("board-")
  );
}

/** Status ist hier schon ein Beweis (Zähler/Obergrenze mit eigener Erreichbarkeitsprüfung, Zusagen). */
function statusIstBeweis(objectiveId: string): boolean {
  // Das Vertrauen wird laufend gelesen und kann wieder steigen: „unter der Marke“ ist kein Beweis.
  if (objectiveId === "board-confidence-budget-cut") return false;
  return (
    objectiveId === "sport-signature-wins" ||
    objectiveId === "sport-matchday-medals" ||
    objectiveId === "sport-upset-avoidance" ||
    objectiveId.startsWith("pool-") ||
    objectiveId.startsWith("vorstand-") ||
    objectiveId.startsWith("board-")
  );
}

/** Zielrang eines Rangziels nach Tabellenpunkten, sonst `null`. */
function punkteRangZiel(objective: TeamSeasonObjectiveRecord): number | null {
  if (objective.objectiveId === "expectation-rank") {
    const m = /(\d+)/.exec(String(objective.targetValue ?? ""));
    return m ? Number(m[1]) : null;
  }
  const m = /^sport-rank-(\d+)$/.exec(objective.objectiveId);
  return m ? Number(m[1]) : null;
}

function punkteListe(gameState: GameState) {
  const ligaVon = ligaVonAusSpielstand(gameState);
  const standings = gameState.seasonState?.standings ?? {};
  return gameState.teams.map((team) => ({
    teamId: team.teamId,
    points: typeof standings[team.teamId]?.points === "number" ? standings[team.teamId].points : null,
    liga: ligaVon ? ligaVon(team.teamId) : null,
  }));
}

export function berechneZielKurs(gameState: GameState, objective: TeamSeasonObjectiveRecord): ZielKursInfo {
  const rest = getRemainingMatchdays(gameState);
  const roh = objective.status;
  const info = (kurs: ZielKurs, begruendung: string): ZielKursInfo => ({
    kurs,
    label: ZIEL_KURS_LABEL[kurs],
    begruendung,
    verbleibendeSpieltage: rest,
  });

  // VERLAENGERN-ZIEL (24.12.): „auf Kurs“ ist es erst mit der Unterschrift, vorher schlicht offen.
  if (roh === "open" && objective.objectiveId === LIEBLING_ZIEL_ID && lieblingZielNeuFuer(gameState)) {
    return { ...info("auf-kurs", "Der Vertrag ist noch nicht verlängert."), label: "Offen" };
  }

  // Saisonende: der gespeicherte Status gilt.
  if (rest <= 0) {
    if (roh === "completed") return info("erreicht", "Am Saisonende erfüllt.");
    if (roh === "failed") return info("verfehlt", "Am Saisonende nicht erreicht.");
    if (roh === "at_risk") return info("gefaehrdet", "Am Saisonende knapp unter dem Ziel.");
    return info("auf-kurs", "Noch keine Auswertung.");
  }

  // VORSTAND_ZIEL_POOL: die neuen Ziele werden am Saisonfortschritt gemessen.
  const tempo = zielPoolTempo(gameState, objective);
  // Vor dem ersten gewerteten Spieltag ist nichts gefaehrdet. Waehrend der Saison bleibt jede Warnung, die noch etwas bewirken kann.
  if (tempo) return { ...info(tempo.ton === "gut" || vorDemErstenSpieltag(gameState) ? "auf-kurs" : "gefaehrdet", tempo.grund), label: tempo.text, schlecht: tempo.ton === "schlecht" };

  const offen = rest === 1 ? "noch 1 Spieltag" : `noch ${rest} Spieltage`;
  const letzte = rest === 1 ? "des letzten Spieltags" : `der letzten ${rest} Spieltage`;

  if (roh === "completed") {
    return istMonotonErreichbar(objective.objectiveId)
      ? info("erreicht", "Ziel schon erfüllt.")
      : info("auf-kurs", `Jetzt erfüllt, bis zum Saisonende ${offen}.`);
  }
  if (roh === "open") return info("auf-kurs", `Noch offen, bis zum Saisonende ${offen}.`);
  // Vor dem ersten gewerteten Spieltag ist „knapp/darunter“ nur der Startwert, keine Meldung wert. Bewiesen Verlorenes bleibt stehen.
  if (vorDemErstenSpieltag(gameState) && !(roh === "failed" && statusIstBeweis(objective.objectiveId))) {
    return info("auf-kurs", `Noch kein Spieltag gewertet, ${offen}.`);
  }
  if (roh === "at_risk") return info("gefaehrdet", `Knapp unter dem Ziel, ${offen} zum Aufholen.`);

  // roh === "failed": nur mit Beweis "verfehlt".
  if (statusIstBeweis(objective.objectiveId)) {
    return info("verfehlt", "Rechnerisch nicht mehr erreichbar.");
  }
  const zielRang = punkteRangZiel(objective);
  if (zielRang != null) {
    const beste = bestReachableRank(
      objective.teamId,
      punkteListe(gameState),
      { maxPointsPerMatchday: maxPointsPerMatchdayFor(isBattleModeSave(gameState), gameState), remainingMatchdays: rest },
    );
    if (beste != null && beste > zielRang) {
      return info("verfehlt", `Selbst mit allen Punkten ${letzte} höchstens Platz ${beste}, Ziel war Platz ${zielRang}.`);
    }
    return info("gefaehrdet", `Noch ${rest} Spieltag${rest === 1 ? "" : "e"} für Platz ${zielRang}: rechnerisch erreichbar, aber aktuell darunter.`);
  }
  return info("gefaehrdet", `Aktuell unter dem Ziel, bis zum Saisonende ${offen} — entschieden wird erst dann.`);
}

/** Roh-Status zurück, damit Abrechnungs-Anzeigen ("Erfüllt/Verfehlt" nach Saisonende) gleich bleiben. */
export function kursZuStatus(kurs: ZielKurs): "completed" | "at_risk" | "failed" | "open" {
  if (kurs === "erreicht") return "completed";
  if (kurs === "verfehlt") return "failed";
  if (kurs === "gefaehrdet") return "at_risk";
  return "open";
}
