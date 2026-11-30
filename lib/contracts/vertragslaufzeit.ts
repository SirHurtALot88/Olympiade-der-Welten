import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

/**
 * DIE ENDSAISON IST DIE WAHRHEIT — der Countdown wird daraus abgeleitet.
 *
 * ENTSCHIEDEN VON CHRIS, nach einer Fehlerserie an genau einem Tag: „Oder gibts ne bessere
 * methode? der buyout hängt ja auch noch dran."
 *
 * WORAN DER COUNTDOWN KRANKT. `contractLength` zaehlt die Saisons EINSCHLIESSLICH der laufenden
 * und wird beim Saisonwechsel um eins gesenkt. Damit bedeutet dieselbe Zahl zwei verschiedene
 * Dinge, je nachdem ob die Alterung schon gelaufen ist:
 *
 *     Laufzeit 1   VOR der Alterung  = letzte Saison, jetzt entscheiden
 *     Laufzeit 1   NACH der Alterung = noch eine volle Saison
 *
 * An Chris' Spielstand: nach der Alterung standen 128 Spieler auf „auslaufend", die alle noch
 * eine ganze Saison hatten. Aus dieser Doppeldeutigkeit sind an einem Tag vier Fehler entstanden
 * — eine Verlaengerung, die nichts veraenderte; ein Schutz gegen Doppelalterung, der einen
 * Spieler dauerhaft einfror; ein Fallback, der ausgerechnet beim Verlaengern die kuerzestmoegliche
 * Bruecke schrieb; und ein Alterungsschritt, den niemand ausloesen konnte.
 *
 * WAS DIE ENDSAISON BESSER MACHT. Sie ist eine Tatsache und keine Restzahl: „laeuft aus" heisst
 * dann woertlich, dass die Endsaison die laufende IST. Es gibt nichts herunterzuzaehlen, also
 * auch kein Doppelzaehlen, keine Ausnahme fuer frisch Unterschriebene und keine Frage, ob die
 * Alterung schon lief. Und die Restjahre, an denen der Buyout haengt, sind eine Subtraktion
 * statt einer fortgeschriebenen Zahl.
 *
 * WARUM ADDITIV UND NICHT AUSGETAUSCHT. 93 Dateien in `lib/` und `app/` lesen `contractLength`,
 * dazu 562 Fundstellen in den Tests. Ein Austausch in einem Zug waere bei der Reichweite
 * fahrlaessig. Die Endsaison wird deshalb die Wahrheit, der Countdown bleibt als ABGELEITETER
 * Wert bestehen, und die Lesestellen wandern nach und nach.
 */

/** Ohne Angabe laeuft ein Vertrag die laufende Saison und nicht laenger. */
const MINDEST_LAUFZEIT = 0;

function saisonNummerAus(gameState: Pick<GameState, "season">): number | null {
  return getCurrentSeasonNumber(gameState as GameState);
}

/**
 * Die Saison, NACH der der Vertrag endet.
 *
 * Traegt der Eintrag sie schon, gilt sie. Sonst wird sie aus dem Countdown abgeleitet — genau
 * einmal und immer gleich: `laufende Saison + (Laufzeit - 1)`. Eine Laufzeit von 1 heisst „diese
 * Saison ist die letzte", die Endsaison ist also die laufende. Eine Laufzeit von 0 heisst „schon
 * abgelaufen", die Endsaison liegt dann eine Saison zurueck.
 */
export function endSaisonNummer(
  entry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">,
  gameState: Pick<GameState, "season">,
  optionen?: { alterungBereitsGelaufen?: boolean },
): number | null {
  if (typeof entry.contractEndSeasonNumber === "number" && Number.isFinite(entry.contractEndSeasonNumber)) {
    return entry.contractEndSeasonNumber;
  }
  const laufend = saisonNummerAus(gameState);
  if (laufend == null) {
    return null;
  }
  const laufzeit = Math.max(MINDEST_LAUFZEIT, Math.round(entry.contractLength ?? 0));
  /**
   * DER VERSATZ UM EINE SAISON — ohne ihn verliert jeder Vertrag ein Jahr.
   *
   * Die Alterung laeuft am ENDE einer Saison, waehrend diese noch die laufende ist. Ein Spielstand
   * in der Saisonende-Phase traegt danach also bereits Laufzeiten, die sich auf die KOMMENDE
   * Saison beziehen — der Countdown und die laufende Saisonnummer passen nicht mehr zusammen.
   *
   * An Chris' Spielstand nachgerechnet (Saison 1, Alterung gelaufen):
   *
   *     Spieler              vor der Alterung   danach   richtige Endsaison
   *     Jorund                       3             2             3
   *     Xelara                       1             0             1
   *     Lulu                         4             3             4
   *     King Arlen Morgolor          4             3             4
   *
   * Ohne den Versatz kaeme fuer Jorund `1 + 2 - 1 = 2` heraus — eine Saison zu kurz, und zwar
   * fuer jeden Vertrag im Spielstand.
   */
  const versatz = optionen?.alterungBereitsGelaufen === true ? 1 : 0;
  return laufend + laufzeit - 1 + versatz;
}

/**
 * Der Countdown, abgeleitet: wie viele Saisons der Vertrag noch laeuft, die laufende mitgezaehlt.
 *
 * Das ist genau die Bedeutung, die `contractLength` heute hat — nur nicht mehr fortgeschrieben,
 * sondern jedes Mal neu ausgerechnet. Damit kann sie nicht mehr aus dem Tritt geraten.
 */
export function restlaufzeit(
  entry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">,
  gameState: Pick<GameState, "season">,
  optionen?: { alterungBereitsGelaufen?: boolean },
): number {
  const ende = endSaisonNummer(entry, gameState, optionen);
  const laufend = saisonNummerAus(gameState);
  if (ende == null || laufend == null) {
    // Ohne Saisonnummer bleibt der gespeicherte Countdown die beste verfuegbare Auskunft.
    return Math.max(MINDEST_LAUFZEIT, Math.round(entry.contractLength ?? 0));
  }
  return Math.max(MINDEST_LAUFZEIT, ende - laufend + 1);
}

/**
 * Die Jahre NACH der laufenden Saison — die Groesse, an der der Buyout haengt.
 *
 * Bisher stand dafuer `contractLength - 1` an mehreren Stellen. Als eigener Name ist sie schwerer
 * zu verwechseln: sie beantwortet „wie viel Vertrag muesste man wegkaufen", und die laufende
 * Saison ist dabei bereits gespielt.
 */
export function restjahreNachDieserSaison(
  entry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">,
  gameState: Pick<GameState, "season">,
): number {
  return Math.max(0, restlaufzeit(entry, gameState) - 1);
}

/** Laeuft der Vertrag mit der laufenden Saison aus — ist die Entscheidung also jetzt faellig? */
export function laeuftMitDieserSaisonAus(
  entry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">,
  gameState: Pick<GameState, "season">,
): boolean {
  return restlaufzeit(entry, gameState) <= 1;
}

/**
 * Die Endsaison einer NEUEN Unterschrift ueber `laufzeit` Saisons.
 *
 * Bewusst „ab der laufenden Saison": wer waehrend der Saison verlaengert, bindet sie mit. Wer am
 * Saisonende unterschreibt, tut das nach der Alterung — dort ist die laufende Saison bereits die
 * kommende, und dieselbe Rechnung stimmt wieder.
 */
export function endSaisonFuerNeuenVertrag(
  gameState: Pick<GameState, "season" | "gamePhase">,
  laufzeit: number,
): number | null {
  const laufend = saisonNummerAus(gameState);
  if (laufend == null) {
    return null;
  }
  /**
   * IM SAISONENDE-FENSTER DECKT EINE UNTERSCHRIFT AB DER KOMMENDEN SAISON.
   *
   * GEMELDET VON CHRIS: „ich will sie ja eine season verlängern bis ende season 2 das muss sauber
   * sein."
   *
   * Genau dieser Fall. Verlaengert wird am Ende von Saison 1 — die ist gespielt, die Entscheidung
   * gilt der Zukunft. „Eine Saison" heisst dann Saison 2, nicht Saison 1. Ohne diese Unterscheidung
   * kaeme fuer eine Ein-Saison-Verlaengerung die Endsaison 1 heraus, also ein Vertrag, der in dem
   * Moment schon abgelaufen ist, in dem er unterschrieben wird.
   *
   * Waehrend der laufenden Saison ist es umgekehrt: wer mitten in Saison 3 fuer zwei Saisons
   * unterschreibt, bindet Saison 3 und 4 — die laufende zaehlt mit, sie wird ja noch gespielt.
   */
  const ersteGedeckteSaison = isSeasonEndPhase(gameState.gamePhase) ? laufend + 1 : laufend;
  return ersteGedeckteSaison + Math.max(1, Math.round(laufzeit)) - 1;
}

/**
 * DIE REGEL FÜR DIE ANZEIGE — eine Zahl, eine Schwelle, ein Ort.
 *
 * ENTSCHIEDEN VON CHRIS: „nach MD10 muss sie auf 0 LZ sinken!! und das bedeutet läuft aus. Nach
 * verlängern ist sie auf 1 und das ist nicht auslaufend und auch nichts für das auslauf Center."
 *
 * Die angezeigte Restlaufzeit IST der gespeicherte Countdown. Er zählt, wie viele Saisons der
 * Spieler noch spielt — nach der Alterung am Saisonende also die kommenden. Eine 1 heißt „noch
 * eine Saison", eine 0 heißt „vorbei".
 *
 * WAS VORHER FALSCH WAR, UND WAS NICHT. Gemeldet war: „xelara steht aktuell dann immernoch auf
 * vertrag läuft aus und ist im vertrags auslauf center." Falsch war ausschließlich die SCHWELLE —
 * neun Stellen lasen `<= 1` und erklärten damit jeden Spieler mit einer vollen Restsaison für
 * auslaufend. An Chris' Spielstand betraf das 129 von 269 Verträgen.
 *
 * Die ZAHL war die ganze Zeit richtig. Ein erster Anlauf hat sie mitgeändert (auf eine aus der
 * Endsaison abgeleitete Größe) und damit die Verträge-Karte gegen die acht übrigen Anzeigen
 * laufen lassen: dort stand 2, überall sonst 1. Das ist zurückgedreht.
 *
 * Die Endsaison bleibt die Wahrheit für das SCHREIBEN eines Vertrags (`endSaisonFuerNeuenVertrag`).
 * Fürs Lesen genügt der Countdown, und er ist die Zahl, die im Spiel überall steht.
 */

/** Die Restlaufzeit in Saisons, wie sie angezeigt wird. Nie negativ. */
export function restlaufzeitInSaisons(contractLength: number | null | undefined): number {
  if (typeof contractLength !== "number" || !Number.isFinite(contractLength)) {
    return 0;
  }
  return Math.max(0, Math.round(contractLength));
}

/**
 * Läuft der Vertrag aus — ist die Entscheidung also JETZT fällig?
 *
 * Genau dann, wenn keine Saison mehr folgt. Nicht bei 1: da kommt noch eine ganze.
 */
export function vertragLaeuftAus(contractLength: number | null | undefined): boolean {
  return restlaufzeitInSaisons(contractLength) === 0;
}

/**
 * DIE ERSTE SAISON, DIE EINE NEUE UNTERSCHRIFT DECKT (Chris 30.11.): im Saisonende-Fenster die kommende, sonst die laufende.
 * `null`, wenn der Spielstand keine Saisonnummer kennt.
 */
export function ersteGedeckteSaisonNummer(gameState: Pick<GameState, "season" | "gamePhase">): number | null {
  const laufend = saisonNummerAus(gameState);
  if (laufend == null) return null;
  return isSeasonEndPhase(gameState.gamePhase) ? laufend + 1 : laufend;
}

/**
 * BASIS FUER DIE BESCHRIFTUNG EINES NEUEN JAHRESPLANS: Zeile 1 traegt die erste GEDECKTE Saison, nicht die laufende. Vorher stand bei
 * einer Verlaengerung im Saisonende-Fenster „Season 2/3/4" fuer einen Vertrag ueber Saison 3 bis 5.
 */
export function planBeschriftungsBasis(gameState: Pick<GameState, "season" | "gamePhase">): { seasonIdBase: string; seasonLabelBase: string } {
  const erste = ersteGedeckteSaisonNummer(gameState);
  if (erste == null) return { seasonIdBase: gameState.season.id, seasonLabelBase: gameState.season.name || gameState.season.id };
  return { seasonIdBase: `season-${erste}`, seasonLabelBase: `Season ${erste}` };
}

/**
 * LESEN STATT SPEICHERN: die Beschriftung eines gespeicherten Jahresplans wird aus der Endsaison des Vertrags abgeleitet — die letzte
 * Zeile ist die Endsaison, davor zaehlt es rueckwaerts. So stimmen auch Bestandsvertraege mit alten Etiketten („Season 2/3/4" nach
 * einer Verlaengerung) und Vertraege, die durch die Alterung Zeilen verloren haben. Ohne Endsaison oder Plan: unveraendert.
 */
export function jahresplanMitSaisonLabels<T extends { yearIndex: number; seasonOffset: number; label: string }>(
  schedule: readonly T[] | null | undefined,
  entry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">,
  gameState: Pick<GameState, "season">,
): T[] {
  const plan = [...(schedule ?? [])];
  if (plan.length === 0) return plan;
  const ende = endSaisonNummer(entry, gameState);
  if (ende == null) return plan;
  const erste = ende - (plan.length - 1);
  if (erste < 1) return plan;
  return plan.map((row, index) => ({ ...row, yearIndex: index + 1, seasonOffset: index, label: `Season ${erste + index}` }));
}
