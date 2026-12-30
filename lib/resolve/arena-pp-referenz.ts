/**
 * ARENA-PP-REFERENZEN UND IMPACT-KURVE, CLIENT-SICHER (28.11., Arena-HUD „Spielerlebnis“).
 *
 * Bis zum 28.11. stand dieser Block in `lib/resolve/battle-mode-arena-team-points.ts`, das ueber
 * `arena-headless-runner.ts` (Playwright, `node:fs`) und `node:os` nicht in den Browser darf. Das Arena-HUD
 * rechnet den Impact eines Spielers aber mit GENAU der Kurve, mit der die Buchung seine PP rechnet
 * (gezeigt = gebucht, docs/design/arena-hud-bau-28-11.md) -- deshalb liegt die Rechenstelle jetzt hier, ohne
 * Node-Importe, und `battle-mode-arena-team-points.ts` reicht alles unveraendert weiter (`export *`).
 * Inhalt Zeichen fuer Zeichen verschoben; neu ist nur `ppFuerArenaBoxscoreEintrag()` (der C2-Zweig der
 * Buchung je Spieler, vorher inline in `computeIndividualBoxscorePpsFromFixtureResults()`).
 */
import { dauerWertAufAlt, dauerWertAufNeu, type DauerWertFaktor } from "@/lib/resolve/dauer-nach-kadergroesse";
import { ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { ppAusKurveSkaliert, type PpSkalaModus } from "@/lib/resolve/pp-skala";
import basketballPpsReferenzJson from "@/data/generated/basketball-pps-referenz.json";
import gewichthebenPpsReferenzJson from "@/data/generated/gewichtheben-pps-referenz.json";
import hockeyPpsReferenzJson from "@/data/generated/hockey-pps-referenz.json";
import speedSchachPpsReferenzJson from "@/data/generated/speed-schach-pps-referenz.json";
import showcasePpsReferenzJson from "@/data/generated/showcase-pps-referenz.json";
import eiskunstlaufPpsReferenzJson from "@/data/generated/eiskunstlauf-pps-referenz.json";
import eiskunstlaufAnzeigeQuantileJson from "@/data/generated/eiskunstlauf-anzeige-quantile.json";
import breakingPpsReferenzJson from "@/data/generated/breaking-pps-referenz.json";
import breakingGauntletPpsReferenzJson from "@/data/generated/breaking-pps-referenz-gauntlet.json";
import wettessenPpsReferenzJson from "@/data/generated/wettessen-pps-referenz.json";
import tennisPpsReferenzJson from "@/data/generated/tennis-pps-referenz.json";
import fechtenPpsReferenzJson from "@/data/generated/fechten-pps-referenz.json";
import staffelPpsReferenzJson from "@/data/generated/staffel-pps-referenz.json";
import takeshisCastlePpsReferenzJson from "@/data/generated/takeshis-castle-pps-referenz.json";
import timeTrialPpsReferenzJson from "@/data/generated/time-trial-pps-referenz.json";
import spurtPpsReferenzJson from "@/data/generated/spurt-pps-referenz.json";
import footballPpsReferenzJson from "@/data/generated/football-pps-referenz.json";
import climbingPpsReferenzJson from "@/data/generated/climbing-pps-referenz.json";
import iSpyPpsReferenzJson from "@/data/generated/i-spy-pps-referenz.json";
import tdmPpsReferenzJson from "@/data/generated/tdm-pps-referenz.json";

/**
 * HOECHSTPUNKTZAHL DER IMPACT-KURVE (Opus-Dokument Abschnitt 6, dort an vier Kandidaten
 * durchgerechnet). Chris' Rahmen war ausdruecklich „max 5-6"; 6,6 (der alte V1-Wert) liegt
 * ausserhalb davon und zahlte ausserdem — reiner Nebeneffekt der Perzentil-Mitte 50 — JEDEM Team
 * an JEDEM Spieltag im Mittel exakt die Meister-Ausschuettung (`6,6/2 * 6 Feldspieler` = 19,8,
 * praktisch identisch mit `rank-to-points.json` Rang-1-Wert 19,9 bei `playerCount` 6). 5,5 ist die
 * Mitte von Chris' Rahmen und draengt die mittlere Team-Ausschuettung auf 10,2 — unteres
 * Mittelfeld statt Meisterniveau, bei weiterhin sichtbarem Abstand Spitze/Mitte (Faktor 4,0 statt
 * vorher 2,0). EIN Wert, EINE Stelle — leicht aenderbar, sobald Chris eine andere Zahl nennt.
 */
export const BASKETBALL_INDIVIDUAL_PPS_MAX = 5.5;

/**
 * ANTEIL DER HOECHSTPUNKTZAHL FUER EINEN „MITTELMAESSIGEN" AUFTRITT — der zweite und letzte
 * Regler der Impact-Kurve, `a_mitte` in deren Formel.
 *
 * ENTSCHIEDEN AN 352 ECHTEN DUELLEN (04.09., docs/design/pps-skalierung-umsetzung.md Abschnitt 9,
 * Sonde: scripts/miss-basketball-pps-anteil-mitte.ts) — vorher stand hier eine Geschmacksfrage
 * zwischen 0,25 und 0,45. Die drei Zahlen, die sie beendet haben:
 *
 *  1. Chris' woertliche Beschwerde („nicht in jedem team duell immer ein spieler volle punktzahl")
 *     haengt NICHT an dieser Konstante: die volle Punktzahl faellt genau dann, wenn `I >= I_krass`,
 *     und diese Bedingung enthaelt `gamma` nicht. Gemessen deshalb IDENTISCHE 5,6 % (6v6) der
 *     Duelle mit voller Punktzahl bei 0,20 / 0,25 / 0,35 / 0,45. Die Deckelquote regelt allein
 *     `I_krass` (p99,5 der Referenz).
 *  2. Was diese Konstante regelt, ist die Naehe DARUNTER und die Trennschaerfe: 0,45 vergibt in
 *     15,6 % der 6v6-Duelle mindestens 90 % der Hoechstnote, 0,25 nur in 9,4 %; die Spreizung der
 *     Duellbesten (p10..p90) betraegt 2,14 PPs bei 0,25 gegen 1,45 bei 0,45. Chris' NEUERE,
 *     praezisere Aussage betont genau diese Trennschaerfe.
 *  3. Kein Geschmack, sondern dieselbe Inflation auf einem anderen Regler: die Team-Summe dieser
 *     PPs ist direkt mit `rank-to-points` vergleichbar (sie ersetzt `pointsAwarded`, s.
 *     legacy-matchday-resolve-engine.ts). Median bei 6v6: 9,3 unter 0,25 (PPS-Rang 10-11, unteres
 *     Mittelfeld) gegen 15,1 unter 0,45 (Rang 4-5). `MAX` wurde in derselben Runde 6,6 -> 5,5
 *     gesenkt, WEIL das Modell sonst jedem Team Meisterniveau zahlt; 0,45 nimmt 64 % davon zurueck.
 *
 * Chris' AELTERES Beispiel („ein Topspieler z.B. fuenf, ein mittlerer Spieler ca. 2,5, ein
 * schlechter Spieler 0,5") spricht ebenfalls nicht fuer 0,45, sobald man es als VERHAELTNIS zum
 * tatsaechlichen Duellbesten misst statt es auf den Deckel zu normieren — s. Abschnitt 9.4.
 */
export const BASKETBALL_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER GEWICHTHEBEN (Gewichtheben-Produktivierung, S6, 04.09.).
 * Dieselbe Impact-Kurve wie Basketball (`ppsAusArenaImpact()`), aber mit eigenen Reglern:
 * Gewichtheben MISST bereits eine reale, unbeschraenkte physikalische Groesse (Zweikampf-kg,
 * s. `ArenaFixtureBoxscoreEintrag.wert` fuer diese Disziplin -- `MOTOREN.gewichtheben.wert()`
 * liefert `u.summe`, den echten gehobenen Zweikampf, keinen abstrakten "Impact"-Score wie
 * Basketballs Boxscore). Die Kurve braucht dieselben zwei Anker trotzdem, weil die absolute
 * Kilogrammzahl je Kadergeneration/Liga-Niveau driftet (genau der Grund, aus dem Basketballs
 * `iMittel`/`iKrass` je Feldgroesse getrennt gezogen sind) — ein fester kg-Schwellwert waere
 * genauso wenig kaderrobust wie ein fester Impact-Schwellwert bei Basketball.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN (Chris' Rahmen "max
 * 5-6" gilt disziplinuebergreifend, s. `BASKETBALL_INDIVIDUAL_PPS_MAX`-Kommentar; die 04.09.-
 * Messung von `BASKETBALL_PPS_ANTEIL_MITTE` an 352 Duellen ist eine Aussage ueber die Kurvenform
 * selbst, nicht ueber Basketball-spezifische Zahlen) — EXPLIZIT ALS EIGENE KONSTANTEN, nicht als
 * Alias, damit eine spaetere Gewichtheben-spezifische Kalibrierung (z.B. nach echten Spieldaten)
 * Basketball nicht beruehrt.
 */
export const GEWICHTHEBEN_INDIVIDUAL_PPS_MAX = 5.5;
export const GEWICHTHEBEN_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER HOCKEY (Hockey-Produktivierung, docs/design/
 * hockey-produktivierung.md). Dieselbe Impact-Kurve wie Basketball/Gewichtheben
 * (`ppsAusArenaImpact()`), eigene Regler aus demselben Grund wie bei Gewichtheben: Hockeys
 * roher Boxscore-Wert (`feldspielWert(u,"hockey")`, battle-mode.engine.js -- TORWART UND
 * FELDSPIELER GEMEINSAM, s. `hockey-pps-referenz.json`s `hinweis`) liegt auf einer eigenen
 * Skala, die vom Kader-/Attributniveau der Liga abhaengt, genau wie Basketballs Impact-Score
 * und Gewichthebens Zweikampf-kg.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben
 * Grund wie bei Gewichtheben (s. dortiger Kommentar): Chris' Rahmen "max 5-6" und die 04.09.-
 * Kurvenform-Messung gelten disziplinuebergreifend. EIGENE Konstanten statt Alias, damit eine
 * spaetere hockey-spezifische Kalibrierung Basketball/Gewichtheben nicht beruehrt.
 */
export const HOCKEY_INDIVIDUAL_PPS_MAX = 5.5;
export const HOCKEY_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER SPEED-SCHACH (Produktivierungswelle 1, 06.09.). Dieselbe
 * Impact-Kurve wie die anderen drei Arena-Disziplinen, eigene Regler aus demselben Grund: der
 * rohe Boxscore-Wert (`MOTOREN["speed-schach"].wert()` = `u.summe`, aus `WERTUNG_DUELL()`) liegt
 * auf einer eigenen Skala, die vom Kader-/Attributniveau der Liga abhaengt.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben Grund
 * wie bei Gewichtheben/Hockey (s. dortige Kommentare): Chris' Rahmen "max 5-6" und die
 * 04.09.-Kurvenform-Messung gelten disziplinuebergreifend. EIGENE Konstanten statt Alias, damit
 * eine spaetere speed-schach-spezifische Kalibrierung die anderen drei nicht beruehrt.
 */
export const SPEED_SCHACH_INDIVIDUAL_PPS_MAX = 5.5;
export const SPEED_SCHACH_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER SHOWCASE (Produktivierungswelle 1, 06.09.). Dieselbe
 * Impact-Kurve, eigene Regler aus demselben Grund: der rohe Boxscore-Wert
 * (`MOTOREN.showcase.wert()` = `u.summe`, aus `WERTUNG_AUFTRITT()`) liegt auf einer eigenen
 * Skala, die vom Kader-/Attributniveau der Liga abhaengt.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- s. Kommentar bei
 * SPEED_SCHACH_INDIVIDUAL_PPS_MAX direkt darueber. EIGENE Konstanten, damit eine spaetere
 * showcase-spezifische Kalibrierung die anderen drei nicht beruehrt.
 */
export const SHOWCASE_INDIVIDUAL_PPS_MAX = 5.5;
export const SHOWCASE_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER DIE FUENF DISZIPLINEN DER PRODUKTIVIERUNGSWELLE 2
 * (09.09., s. `ARENA_RESOLVED_DISCIPLINE_IDS`). Dieselbe Impact-Kurve wie fuer die ersten fuenf
 * (`ppsAusArenaImpact()`), eigene Regler aus GENAU DEMSELBEN Grund wie bei Gewichtheben/Hockey/
 * Speed-Schach/Showcase (s. deren Kommentare): der rohe Boxscore-Wert jeder dieser Disziplinen
 * (`u.summe` aus `WERTUNG_AUFTRITT()` bzw. `WERTUNG_DUELL()`) liegt auf einer EIGENEN Skala, die
 * vom Kader-/Attributniveau der Liga abhaengt -- nachweisbar an den gezogenen `iKrass`-Werten,
 * die sich zwischen diesen Disziplinen um ein Vielfaches unterscheiden (s. die jeweilige
 * `data/generated/<disziplin>-pps-referenz.json`). Genau diese Streuung ist der Grund, aus dem
 * der Fail-Fast weiter unten einen stillen Rueckfall auf Basketballs Referenz verhindert.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben Grund
 * wie in Welle 1: Chris' Rahmen "max 5-6" und die 04.09.-Messung der Kurvenform an 352 Duellen
 * sind Aussagen ueber die KURVE, nicht ueber Basketball-spezifische Zahlen. Was disziplin-
 * spezifisch ist, steckt vollstaendig in der gezogenen Referenz (`iMittel`/`iKrass`), nicht in
 * diesen beiden Reglern.
 *
 * EIGENE KONSTANTEN STATT EINES GEMEINSAMEN ALIAS -- bewusst dieselbe Entscheidung wie in
 * Welle 1 (s. `GEWICHTHEBEN_INDIVIDUAL_PPS_MAX`): eine spaetere, disziplin-spezifische
 * Kalibrierung (z.B. nach echten Spieldaten aus einem Battle-Mode-Save) soll GENAU EINE dieser
 * zehn Disziplinen beruehren koennen, ohne die neun anderen mitzuziehen. Der Preis ist
 * Wiederholung im Quelltext, der Gegenwert ist, dass jede Zeile einzeln aenderbar bleibt.
 */
export const EISKUNSTLAUF_INDIVIDUAL_PPS_MAX = 5.5;
export const EISKUNSTLAUF_PPS_ANTEIL_MITTE = 0.25;
export const BREAKING_INDIVIDUAL_PPS_MAX = 5.5;
export const BREAKING_PPS_ANTEIL_MITTE = 0.25;
export const WETTESSEN_INDIVIDUAL_PPS_MAX = 5.5;
export const WETTESSEN_PPS_ANTEIL_MITTE = 0.25;
export const TENNIS_INDIVIDUAL_PPS_MAX = 5.5;
export const TENNIS_PPS_ANTEIL_MITTE = 0.25;
export const FECHTEN_INDIVIDUAL_PPS_MAX = 5.5;
export const FECHTEN_PPS_ANTEIL_MITTE = 0.25;
// I-SPY (27.10., Task #197): dieselbe Kurve wie die anderen Buehnen — eigene Konstanten aus
// demselben Grund wie oben (einzeln nachkalibrierbar, ohne die anderen mitzuziehen).
export const I_SPY_INDIVIDUAL_PPS_MAX = 5.5;
export const I_SPY_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER DIE DREI ANGESCHLOSSENEN BAHN-DISZIPLINEN (Bahn-
 * Produktivierung, 10.09., Ziel 3 Abschnitt 6.3b -- Spurt bewusst nicht dabei, s. Opus-Review
 * PR #881 Fund F1 und der Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`). Dieselbe Impact-Kurve
 * (`ppsAusArenaImpact()`), eigene Regler aus GENAU DEMSELBEN Grund wie bei jeder bisherigen
 * Arena-Disziplin: der rohe Boxscore-Wert dieser drei (`bahnTeamstand().punkte`, s.
 * `spieleBahn()`-Kommentar in battle-mode.engine.js -- NICHT `MOTOREN[bd].wert()`, das fuer
 * Rang/Etappe negativ waere) liegt auf einer EIGENEN Skala je Wertungsmodus (Rangpunkte 1..N bei
 * Time-Trial, Etappen-Rangpunkte bei Staffel, Burgpunkte bei Takeshi's Castle).
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben Grund
 * wie bei jeder vorigen Welle: Chris' Rahmen "max 5-6" und die 04.09.-Kurvenform-Messung sind
 * Aussagen ueber die KURVE, nicht ueber Basketball-spezifische Zahlen. EIGENE KONSTANTEN statt
 * Alias (dieselbe begruendete Wiederholung wie in Welle 1/2, s. `EISKUNSTLAUF_INDIVIDUAL_PPS_MAX`).
 */
export const STAFFEL_INDIVIDUAL_PPS_MAX = 5.5;
export const STAFFEL_PPS_ANTEIL_MITTE = 0.25;
export const TAKESHIS_CASTLE_INDIVIDUAL_PPS_MAX = 5.5;
export const TAKESHIS_CASTLE_PPS_ANTEIL_MITTE = 0.25;
export const TIME_TRIAL_INDIVIDUAL_PPS_MAX = 5.5;
export const TIME_TRIAL_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER SPURT (Produktionsanbindung 14.09., loest Opus-Review
 * PR #881 Fund F1 auf -- s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`). Dieselbe
 * Impact-Kurve wie die anderen drei Bahn-Disziplinen (`ppsAusArenaImpact()`), eigene Regler
 * aus GENAU DEMSELBEN Grund: der rohe Boxscore-Wert (`bahnTeamstand().punkte`,
 * `wertung:"rang"` -- Rangpunkte aus `bahnRangliste()`, s. `spieleBahn()`) liegt auf einer
 * EIGENEN Skala je Wertungsmodus.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben
 * Grund wie bei jeder vorigen Welle (s. `STAFFEL_INDIVIDUAL_PPS_MAX`-Kommentar).
 */
export const SPURT_INDIVIDUAL_PPS_MAX = 5.5;
export const SPURT_PPS_ANTEIL_MITTE = 0.25;

/**
 * STATIONSDUELL-BONUS (Spurt, Chris 10.11., docs/design/spurt-stationsduell-sichtbar-10-11.md):
 * "Gewonnene duelle koennen fuer die Spieler auch in die PPs mit beitragen, bringen dem team aber
 * keine zusaetzlichen punkte fuers scoring". Ein Stationsduell gewinnt, wer eine Station, an der
 * gleichzeitig ein Gegner steht, zuerst verlaesst (Motor: `stationsDuellSchritt()`). Je Sieg
 * `JE_SIEG` PPs obendrauf, gedeckelt bei `MAX` je Rennen -- additiv NACH der Impact-Kurve, also
 * hoechstens 5,5 + 0,5 = 6,0 (Chris' "max 5-6"). Gemessen (40 Saaten, 6 gegen 6): im Mittel 33,5
 * Duelle je Rennen, 2,8 Siege je Laeufer, 0-6 Siege -- der Deckel greift ab dem fuenften Sieg.
 * Ausschliesslich Spieler-PPs: `seiten` und damit `arenaTeamPointsForFixture()` lesen das nie.
 */
export const SPURT_STATIONSDUELL_PPS_JE_SIEG = 0.1;
export const SPURT_STATIONSDUELL_PPS_MAX = 0.5;

/** Der Duell-Bonus in PPs fuer `duelle` gewonnene Stationsduelle (0 ausser bei Spurt). */
export function ppsAusStationsduellen(disciplineId: string, duelle: number | undefined): number {
  if (disciplineId !== "spurt" || typeof duelle !== "number" || !(duelle > 0)) return 0;
  return roundPps(Math.min(SPURT_STATIONSDUELL_PPS_MAX, duelle * SPURT_STATIONSDUELL_PPS_JE_SIEG));
}

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER FOOTBALL (PPS-Referenz-Vorarbeit 15.09., NOCH NICHT
 * produktiv geschaltet -- s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`). Dieselbe Impact-Kurve wie Basketball/Hockey
 * (`ppsAusArenaImpact()`) -- Football teilt sich mit ihnen das Feldspiel-Chassis und denselben
 * abstrakten Rohwert-Typ (`feldspielWert()`-Kompositwert, kein physikalisches Mass wie
 * Gewichthebens kg). Eigene Regler aus GENAU DEMSELBEN Grund wie bei jeder vorigen Arena-
 * Disziplin: Footballs Rohwert-Skala haengt am eigenen Rezept/den eigenen FB_*-Konstanten und
 * am Kader-/Attributniveau der Liga, nachweisbar an `iKrass` in
 * `data/generated/football-pps-referenz.json`, die sich von Basketballs/Hockeys unterscheidet.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben Grund
 * wie bei jeder vorigen Welle (s. `STAFFEL_INDIVIDUAL_PPS_MAX`-Kommentar): Chris' Rahmen "max
 * 5-6" und die 04.09.-Kurvenform-Messung sind Aussagen ueber die KURVE, nicht ueber Basketball-
 * spezifische Zahlen. EIGENE KONSTANTEN statt Alias, damit eine spaetere football-spezifische
 * Kalibrierung keine andere Disziplin mitzieht.
 */
export const FOOTBALL_INDIVIDUAL_PPS_MAX = 5.5;
export const FOOTBALL_PPS_ANTEIL_MITTE = 0.25;

/**
 * HOECHSTPUNKTZAHL/MITTE-ANTEIL FUER CLIMBING (Kalibrierrunde 16.09., s. Kommentar an
 * `ARENA_RESOLVED_DISCIPLINE_IDS`). Dieselbe Impact-Kurve wie die anderen vier Bahn-
 * Disziplinen (`ppsAusArenaImpact()`) -- eigene Regler aus demselben Grund: der rohe
 * Boxscore-Wert (`bahnTeamstand().punkte`, `wertung:"rang"` -- Rangpunkte aus
 * `bahnRangliste()`, s. `spieleBahn()`) liegt auf einer eigenen Skala je Wertungsmodus.
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben
 * Grund wie bei jeder vorigen Welle (s. `STAFFEL_INDIVIDUAL_PPS_MAX`-Kommentar).
 */
export const CLIMBING_INDIVIDUAL_PPS_MAX = 5.5;
export const CLIMBING_PPS_ANTEIL_MITTE = 0.25;

/**
 * TDM (TDM-Gefecht-Verdrahtung 11.11., s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS` in
 * arena-resolved-disciplines.ts): `tdmGefecht()`s eigene Impact-Kurve ueber dieselbe
 * `ppsAusArenaImpact()`-Formel wie jede andere resolved Disziplin -- eigene Referenz aus
 * demselben Grund wie bei jeder vorigen Welle (der rohe Boxscore-Wert, `g.kaempfer[].wert`,
 * liegt auf seiner eigenen 0..100-Skala, s. tdmGefecht() in battle-mode.engine.js).
 *
 * MAX/ANTEIL_MITTE UNVERAENDERT VON BASKETBALLS ENTSCHEIDUNG UEBERNOMMEN -- aus demselben
 * Grund wie bei jeder vorigen Welle (s. `STAFFEL_INDIVIDUAL_PPS_MAX`-Kommentar).
 */
export const TDM_INDIVIDUAL_PPS_MAX = 5.5;
export const TDM_PPS_ANTEIL_MITTE = 0.25;

/**
 * ARENA-PPS-REFERENZ, GENERISCH JE DISZIPLIN (Gewichtheben-Produktivierung, S6): `iMittel`
 * (Median) und `iKrass` (99,5.-Perzentil) des rohen Boxscore-Werts, JE FELDGROESSE getrennt
 * gezogen — der Rohwert skaliert mit der Feldgroesse (Opus-Dokument Abschnitt 7 fuer Basketball;
 * fuer Gewichtheben ist die Feldgroesse zwar katalogfest 6, aber Unterzahl-Duelle, s.
 * `baueHebenDuelle()`, koennen trotzdem eine kleinere tatsaechlich gefelderte Groesse ergeben).
 * Gezogen von `scripts/ziehe-basketball-pps-referenz.ts` bzw.
 * `scripts/ziehe-gewichtheben-pps-referenz.ts` gegen ECHTE Liga-Kader aus dem `live-save`-Abbild
 * (nicht den Demokader des Mockups) — Provenienz (Motor-SHA1, Repo-Commit, Ziehdatum,
 * Fixture-Zahl) steht in der jeweiligen Datei selbst, s. dortiger `hinweis`.
 */
export type ArenaPpsReferenzFeldgroesse = { iMittel: number; iKrass: number };
type ArenaPpsReferenzFeldgroessenRecord = Record<string, { n: number; iMittel: number; iKrass: number }>;
type ArenaPpsReferenzJson = {
  feldgroessen: ArenaPpsReferenzFeldgroessenRecord;
  /**
   * TORWART-EIGENE REFERENZ (Hockey-Produktivierung, docs/design/hockey-produktivierung.md):
   * NUR fuer Disziplinen mit einer eigenen Torwart-Rolle (aktuell nur Hockey) -- fehlt in
   * Basketballs/Gewichthebens JSON komplett, `ladeReferenzFeldgroessenTorwart()` liefert dann
   * `undefined`.
   */
  feldgroessenTorwart?: ArenaPpsReferenzFeldgroessenRecord;
  /** Torwart-Zeilen der ALTEN Hockey-Torwart-Regel (vor 22.11.), fuer Spieltage mit Regel "alt". */
  feldgroessenTorwartAlt?: ArenaPpsReferenzFeldgroessenRecord;
};

function ladeReferenzFeldgroessenRecord(
  record: ArenaPpsReferenzFeldgroessenRecord,
): ReadonlyMap<number, ArenaPpsReferenzFeldgroesse> {
  return new Map(Object.values(record).map((werte) => [werte.n, { iMittel: werte.iMittel, iKrass: werte.iKrass }]));
}

function ladeReferenzFeldgroessen(json: ArenaPpsReferenzJson): ReadonlyMap<number, ArenaPpsReferenzFeldgroesse> {
  return ladeReferenzFeldgroessenRecord(json.feldgroessen);
}

function ladeReferenzFeldgroessenTorwart(
  json: ArenaPpsReferenzJson,
): ReadonlyMap<number, ArenaPpsReferenzFeldgroesse> | undefined {
  return json.feldgroessenTorwart ? ladeReferenzFeldgroessenRecord(json.feldgroessenTorwart) : undefined;
}

function ladeReferenzFeldgroessenTorwartAlt(
  json: ArenaPpsReferenzJson,
): ReadonlyMap<number, ArenaPpsReferenzFeldgroesse> | undefined {
  return json.feldgroessenTorwartAlt ? ladeReferenzFeldgroessenRecord(json.feldgroessenTorwartAlt) : undefined;
}

const BASKETBALL_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  basketballPpsReferenzJson as ArenaPpsReferenzJson,
);
const GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  gewichthebenPpsReferenzJson as ArenaPpsReferenzJson,
);
const HOCKEY_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(hockeyPpsReferenzJson as ArenaPpsReferenzJson);
// SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): `feldgroessen` gilt fuer die gekuerzte Spielzeit, `feldgroessenSpielzeitAlt` fuer Spieltage mit der alten
// Spielzeit (Basketball: Viertel zu 90 Sim-s, Gewichtheben: drei Versuche je Uebung).
const BASKETBALL_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT = (basketballPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt
  ? ladeReferenzFeldgroessenRecord((basketballPpsReferenzJson as unknown as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt)
  : undefined;
// HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): Feldspiel "rollen" mit Dritteln zu 80 Sim-s (alte Spielzeit) -> die Referenz davor.
const HOCKEY_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT = (hockeyPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt
  ? ladeReferenzFeldgroessenRecord((hockeyPpsReferenzJson as unknown as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt)
  : undefined;
const GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT = (gewichthebenPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt
  ? ladeReferenzFeldgroessenRecord((gewichthebenPpsReferenzJson as unknown as ArenaPpsReferenzJson & { feldgroessenSpielzeitAlt: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSpielzeitAlt)
  : undefined;
// GEWICHTHEBEN „DIE SCHICHT“ (29.11., docs/design/gewichtheben-schicht-bau-29-11.md): eigene Referenz der Sandsack-Schicht (`feldgroessenSchicht`,
// Spielerwert = Tragenote), gezogen mit scripts/miss-gewichtheben-schicht-anker.mjs.
const GEWICHTHEBEN_SCHICHT_ROH = (gewichthebenPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenSchicht?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSchicht;
const GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SCHICHT = GEWICHTHEBEN_SCHICHT_ROH ? ladeReferenzFeldgroessenRecord(GEWICHTHEBEN_SCHICHT_ROH) : undefined;
// TAUZIEHEN (30.12., lib/resolve/tauziehen.ts): eigene Referenz (`feldgroessenSeil`, Spielerwert = Zugarbeit), gezogen mit
// scripts/miss-gewichtheben-schicht-anker.mjs --format=seil.
const GEWICHTHEBEN_SEIL_ROH = (gewichthebenPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenSeil?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenSeil;
const GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SEIL = GEWICHTHEBEN_SEIL_ROH ? ladeReferenzFeldgroessenRecord(GEWICHTHEBEN_SEIL_ROH) : undefined;
// HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): eigene Referenz des Shootouts (`feldgroessenShootout`, Spielerwert
// ¼ Tore + ¾ xG; der Torwart steht ueber seine Basis auf derselben Skala), gezogen mit scripts/miss-hockey-shootout-anker.mjs.
// BASKETBALL-DREIER-SHOOTOUT (29.11., docs/design/basketball-dreier-bau-29-11.md): eigene Referenz des Dreier-Shootouts (`feldgroessenDreier`,
// Spielerwert ¼ Treffer-Punkte + ¾ Wurfguete), gezogen mit scripts/miss-basketball-dreier-anker.mjs.
const BASKETBALL_PPS_REFERENZ_FELDGROESSEN_DREIER = (basketballPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenDreier?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenDreier
  ? ladeReferenzFeldgroessenRecord((basketballPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenDreier: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenDreier)
  : undefined;
const HOCKEY_PPS_REFERENZ_FELDGROESSEN_SHOOTOUT = (hockeyPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenShootout?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenShootout
  ? ladeReferenzFeldgroessenRecord((hockeyPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenShootout: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenShootout)
  : undefined;
// FOOTBALL-GOAL-LINE-STAND (30.11., docs/design/football-goalline-bau-30-11.md): eigene Referenz des zweiten Football-Formats (`feldgroessenGoalline`,
// Spielerwert ¼ gebuchte Leistung + ¾ Guete), gezogen mit scripts/miss-football-goalline-anker.mjs.
const FOOTBALL_PPS_REFERENZ_FELDGROESSEN_GOALLINE = (footballPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenGoalline?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenGoalline
  ? ladeReferenzFeldgroessenRecord((footballPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenGoalline: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenGoalline)
  : undefined;
/**
 * HOCKEYS TORWART-REFERENZ (Hockey-Produktivierung): EMPIRISCH ALS NOETIG BEFUNDEN, nicht aus
 * dem Bauch entschieden -- s. docs/design/hockey-produktivierung.md, Abschnitt zur Torwart-
 * Referenz-Entscheidung. Gemessen (scripts/ziehe-hockey-pps-referenz.ts Rollen-Diagnose, 04.09.):
 * bei kleiner Feldgroesse (n=3) liegt der Feldspieler-Median weit UEBER dem Torwart-Median
 * (22,4 gegen 8,4 -- eine gemeinsame Referenz haette den Torwart systematisch unterbezahlt),
 * bei n=6 ist es GENAU UMGEKEHRT (Feld 6,84 gegen Torwart 10,22 --
 * eine gemeinsame Referenz haette JEDEN durchschnittlichen Torwart ueberdurchschnittlich
 * aussehen lassen, exakt die Art systematischer Verzerrung, die die ganze Impact-Kurve
 * (Boxscore-an-PPS V2) eigentlich vermeiden soll). Der Grund: Hockeys Torwart-Wertformel
 * (HK_TW_BASIS/HK_TW_REF, battle-mode.engine.js) ist auf den FELDSPIELER-MITTELWERT bei EINER
 * bestimmten Feldgroesse kalibriert, nicht auf jede -- bei wenigen Feldspielern teilen sich diese
 * denselben "Kuchen" an Punkten/Assists auf weniger Koepfe (hoeherer Medianwert je Spieler), der
 * Torwart-Anteil bleibt aber unabhaengig von der Feldspieleranzahl ungefaehr gleich.
 */
const HOCKEY_PPS_REFERENZ_FELDGROESSEN_TORWART = ladeReferenzFeldgroessenTorwart(
  hockeyPpsReferenzJson as ArenaPpsReferenzJson,
);
/** Torwart-Referenz der alten Regel (22.11.): wird fuer Hockey-Spieltage mit `hockeyTorwartFuer() === "alt"` gelesen. */
const HOCKEY_PPS_REFERENZ_FELDGROESSEN_TORWART_ALT = ladeReferenzFeldgroessenTorwartAlt(
  hockeyPpsReferenzJson as ArenaPpsReferenzJson,
);
const SPEED_SCHACH_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  speedSchachPpsReferenzJson as ArenaPpsReferenzJson,
);
const SHOWCASE_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  showcasePpsReferenzJson as ArenaPpsReferenzJson,
);
// BUEHNE MEHR INHALT "alt" (29.11., lib/resolve/buehne-inhalt.ts): die Referenz des Einzelblocks (`feldgroessenAlt`) fuer Showcase,
// Wettessen und Speed-Schach; `feldgroessen` gilt fuer drei Runden / Gaenge / Partien.
function ladeReferenzAltWennDa(json: unknown): ReadonlyMap<number, ArenaPpsReferenzFeldgroesse> | undefined {
  const alt = (json as ArenaPpsReferenzJson & { feldgroessenAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenAlt;
  return alt ? ladeReferenzFeldgroessenRecord(alt) : undefined;
}
const SHOWCASE_PPS_REFERENZ_FELDGROESSEN_ALT = ladeReferenzAltWennDa(showcasePpsReferenzJson);
const SPEED_SCHACH_PPS_REFERENZ_FELDGROESSEN_ALT = ladeReferenzAltWennDa(speedSchachPpsReferenzJson);
// PRODUKTIVIERUNGSWELLE 2 (09.09.): keine dieser fuenf Disziplinen hat eine Rolle mit eigener
// Wertformel (wie Hockeys Torwart) -- `feldgroessenTorwart` fehlt in ihren JSON-Dateien
// vollstaendig, `referenzFeldgroessenTorwart` bleibt deshalb unten `undefined`, genau wie bei
// Basketball/Gewichtheben/Speed-Schach/Showcase.
const EISKUNSTLAUF_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  eiskunstlaufPpsReferenzJson as ArenaPpsReferenzJson,
);
const BREAKING_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  breakingPpsReferenzJson as ArenaPpsReferenzJson,
);
const BREAKING_PPS_REFERENZ_FELDGROESSEN_GAUNTLET = ladeReferenzFeldgroessen(
  breakingGauntletPpsReferenzJson as ArenaPpsReferenzJson,
);
const WETTESSEN_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  wettessenPpsReferenzJson as ArenaPpsReferenzJson,
);
const WETTESSEN_PPS_REFERENZ_FELDGROESSEN_ALT = ladeReferenzAltWennDa(wettessenPpsReferenzJson);
const TENNIS_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  tennisPpsReferenzJson as ArenaPpsReferenzJson,
);
const FECHTEN_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  fechtenPpsReferenzJson as ArenaPpsReferenzJson,
);
// BAHN-PRODUKTIVIERUNG (10.09.): keine der drei angeschlossenen hat eine Rolle mit eigener
// Wertformel (wie Hockeys Torwart) -- `feldgroessenTorwart` bleibt in ihren JSON-Dateien leer,
// genau wie bei jeder Nicht-Hockey-Disziplin oben. Spurt bewusst nicht angeschlossen (Opus-Review
// PR #881 Fund F1), s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`.
const STAFFEL_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(staffelPpsReferenzJson as ArenaPpsReferenzJson);
const TAKESHIS_CASTLE_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  takeshisCastlePpsReferenzJson as ArenaPpsReferenzJson,
);
const TIME_TRIAL_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(
  timeTrialPpsReferenzJson as ArenaPpsReferenzJson,
);
// ZEITFAHREN-STRECKE "alt" (28.11., lib/resolve/zeitfahren-strecke.ts): die Referenz der alten Strecke (`feldgroessenAlt`).
const TIME_TRIAL_PPS_REFERENZ_FELDGROESSEN_ALT = (timeTrialPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenAlt
  ? ladeReferenzFeldgroessenRecord((timeTrialPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenAlt: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenAlt)
  : undefined;
// SPURT-PRODUKTIONSANBINDUNG (14.09.): auch keine eigene Wertformel-Rolle -- `feldgroessenTorwart`
// fehlt in ihrer JSON-Datei, genau wie bei jeder Nicht-Hockey-Disziplin oben. Die Datei wurde
// GEGEN DEN REPARIERTEN MOTOR (jeSeite 6) neu gezogen, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`.
const SPURT_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(spurtPpsReferenzJson as ArenaPpsReferenzJson);
// FOOTBALL-PRODUKTIONSANBINDUNG (15.09.): auch keine eigene Wertformel-Rolle (kein Kicker-Slot,
// s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`) -- `feldgroessenTorwart` fehlt in der Datei,
// genau wie bei jeder Nicht-Hockey-Disziplin oben.
const FOOTBALL_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(footballPpsReferenzJson as ArenaPpsReferenzJson);
// CLIMBING-KALIBRIERUNG (16.09.): auch keine eigene Wertformel-Rolle -- `feldgroessenTorwart`
// fehlt in der Datei, genau wie bei jeder Nicht-Hockey-Disziplin oben.
const CLIMBING_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(climbingPpsReferenzJson as ArenaPpsReferenzJson);
// I-SPY (27.10.): keine Rolle mit eigener Wertformel -- `feldgroessenTorwart` fehlt in der Datei.
const I_SPY_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(iSpyPpsReferenzJson as ArenaPpsReferenzJson);
// TDM (TDM-Gefecht-Verdrahtung 11.11.): keine Rolle mit eigener Wertformel (anders als Hockeys
// Torwart) -- `feldgroessenTorwart` fehlt in der Datei, genau wie bei jeder Nicht-Hockey-Disziplin.
const TDM_PPS_REFERENZ_FELDGROESSEN = ladeReferenzFeldgroessen(tdmPpsReferenzJson as ArenaPpsReferenzJson);
// KAMPF-REGEL "alt" (28.11., lib/resolve/kampf-regel.ts): die Referenz des Gefechts vor der neuen Zielwahl (`feldgroessenAlt`).
const TDM_PPS_REFERENZ_FELDGROESSEN_ALT = (tdmPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenAlt?: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenAlt
  ? ladeReferenzFeldgroessenRecord((tdmPpsReferenzJson as ArenaPpsReferenzJson & { feldgroessenAlt: ArenaPpsReferenzFeldgroessenRecord }).feldgroessenAlt)
  : undefined;

/**
 * EIN EINTRAG JE ARENA-AUFGELOESTER DISZIPLIN (s. `ARENA_RESOLVED_DISCIPLINE_IDS`): welche
 * Referenzverteilung und welche zwei Kurvenregler (`max`/`anteilMitte`) ihre individuellen PPs
 * bestimmen, plus der Katalog-Standardgroesse, auf die `resolveArenaPpsReferenz()` faellt, wenn
 * fuer einen Spieltag ueberhaupt keine Feldgroesse ermittelbar war. EINE neue Arena-Disziplin
 * (Hockey war die dritte) braucht NUR einen weiteren Eintrag hier plus ihre eigene gezogene
 * Referenz-JSON — keine neue Verzweigung in `ppsAusArenaImpact()` oder
 * `computeIndividualBoxscorePpsFromFixtureResults()`. Eine Disziplin mit einer EIGENEN Rolle
 * (Hockeys Torwart) braucht zusaetzlich `referenzFeldgroessenTorwart`, s. dort.
 */
export type ArenaImpactKonfig = {
  referenzFeldgroessen: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /**
   * TORWART-EIGENE REFERENZ (Hockey-Produktivierung) -- `undefined` fuer jede Disziplin ohne
   * eigene Torwart-Rolle (Basketball, Gewichtheben): `resolveArenaPpsReferenz()` faellt dann
   * fuer `rolle:"torwart"` defensiv auf `referenzFeldgroessen` zurueck (s. dort), was fuer diese
   * Disziplinen ohnehin nie angefragt wird (kein Boxscore-Eintrag traegt dort je `torwart:true`).
   */
  referenzFeldgroessenTorwart?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Torwart-Referenz der alten Torwart-Regel (nur Hockey, 22.11.); fehlt sie, gilt `referenzFeldgroessenTorwart`. */
  referenzFeldgroessenTorwartAlt?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Feld-Referenz des alten Formats (nur Breaking-Gauntlet, 22.11.): gilt fuer Spieltage mit `regel === "alt"`; fehlt sie, gilt `referenzFeldgroessen`. */
  referenzFeldgroessenAlt?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz des Hockey-Shootouts (29.11.): gilt fuer Spieltage mit `regel === "shootout"`, Feldspieler und Torwart. */
  referenzFeldgroessenShootout?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz des Basketball-Dreier-Shootouts (29.11.): gilt fuer Spieltage mit `regel === "dreier"`. */
  referenzFeldgroessenDreier?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz der Gewichtheben-Schicht (29.11.): gilt fuer Spieltage mit `regel === "schicht"`. */
  referenzFeldgroessenSchicht?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz des Tauziehens (30.12.): gilt fuer Spieltage mit `regel === "seil"`. */
  referenzFeldgroessenSeil?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz des Football-Goal-Line-Stands (30.11.): gilt fuer Spieltage mit `regel === "goalline"`. */
  referenzFeldgroessenGoalline?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  /** Referenz der alten Spielzeit (30.11.): gilt fuer Spieltage mit `regel === "spielzeitAlt"` (Basketball, Gewichtheben; Hockey seit 01.12.). */
  referenzFeldgroessenSpielzeitAlt?: ReadonlyMap<number, ArenaPpsReferenzFeldgroesse>;
  max: number;
  anteilMitte: number;
  katalogStandardgroesse: number;
};

const ARENA_IMPACT_KONFIG_JE_DISZIPLIN: ReadonlyMap<string, ArenaImpactKonfig> = new Map([
  [
    "basketball",
    {
      referenzFeldgroessen: BASKETBALL_PPS_REFERENZ_FELDGROESSEN,
      ...(BASKETBALL_PPS_REFERENZ_FELDGROESSEN_DREIER ? { referenzFeldgroessenDreier: BASKETBALL_PPS_REFERENZ_FELDGROESSEN_DREIER } : {}),
      ...(BASKETBALL_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT ? { referenzFeldgroessenSpielzeitAlt: BASKETBALL_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT } : {}),
      max: BASKETBALL_INDIVIDUAL_PPS_MAX,
      anteilMitte: BASKETBALL_PPS_ANTEIL_MITTE,
      katalogStandardgroesse: 6,
    },
  ],
  [
    "gewichtheben",
    {
      referenzFeldgroessen: GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN,
      ...(GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SCHICHT ? { referenzFeldgroessenSchicht: GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SCHICHT } : {}),
      ...(GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SEIL ? { referenzFeldgroessenSeil: GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SEIL } : {}),
      ...(GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT ? { referenzFeldgroessenSpielzeitAlt: GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT } : {}),
      max: GEWICHTHEBEN_INDIVIDUAL_PPS_MAX,
      anteilMitte: GEWICHTHEBEN_PPS_ANTEIL_MITTE,
      katalogStandardgroesse: 6,
    },
  ],
  [
    "hockey",
    {
      referenzFeldgroessen: HOCKEY_PPS_REFERENZ_FELDGROESSEN,
      referenzFeldgroessenTorwart: HOCKEY_PPS_REFERENZ_FELDGROESSEN_TORWART,
      referenzFeldgroessenTorwartAlt: HOCKEY_PPS_REFERENZ_FELDGROESSEN_TORWART_ALT,
      ...(HOCKEY_PPS_REFERENZ_FELDGROESSEN_SHOOTOUT ? { referenzFeldgroessenShootout: HOCKEY_PPS_REFERENZ_FELDGROESSEN_SHOOTOUT } : {}),
      ...(HOCKEY_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT ? { referenzFeldgroessenSpielzeitAlt: HOCKEY_PPS_REFERENZ_FELDGROESSEN_SPIELZEIT_ALT } : {}),
      max: HOCKEY_INDIVIDUAL_PPS_MAX,
      anteilMitte: HOCKEY_PPS_ANTEIL_MITTE,
      // ANDERS ALS BASKETBALL/GEWICHTHEBEN: Hockeys `Discipline.playerCount` (dataAdapter.ts)
      // ist 5, nicht 6 -- nachgesehen, nicht von den beiden Vorlagen kopiert. Nur der Katalog-
      // Fallback, wenn ueberhaupt kein Spielplan-Eintrag ermittelbar war (seltener Pfad, s.
      // `resolveArenaFieldSizeForMatchday()`); die tatsaechlich GEWUERFELTE Feldgroesse einer
      // Saison liegt fuer JEDE der zwanzig Disziplinen gleichverteilt zwischen 2 und 6
      // (`buildSeasonPlayerCountByDiscipline()`, season-discipline-schedule.ts -- jede der vier
      // Fuenfer-Kategorien bekommt eine Permutation von [2,3,4,5,6] zugeteilt), dieser Wert ist
      // also fuer keine der drei Arena-Disziplinen der "typische" Fall.
      katalogStandardgroesse: 5,
    },
  ],
  [
    "speed-schach",
    {
      referenzFeldgroessen: SPEED_SCHACH_PPS_REFERENZ_FELDGROESSEN,
      ...(SPEED_SCHACH_PPS_REFERENZ_FELDGROESSEN_ALT ? { referenzFeldgroessenAlt: SPEED_SCHACH_PPS_REFERENZ_FELDGROESSEN_ALT } : {}),
      max: SPEED_SCHACH_INDIVIDUAL_PPS_MAX,
      anteilMitte: SPEED_SCHACH_PPS_ANTEIL_MITTE,
      // Discipline.playerCount (dataAdapter.ts) ist 2, NICHT 6 -- nachgesehen, nicht kopiert
      // (s. scripts/ziehe-speed-schach-pps-referenz.ts Kopfkommentar). Nur der Katalog-
      // Fallback fuer eine nicht ermittelbare Feldgroesse, wie bei Hockey.
      katalogStandardgroesse: 2,
    },
  ],
  [
    "showcase",
    {
      referenzFeldgroessen: SHOWCASE_PPS_REFERENZ_FELDGROESSEN,
      ...(SHOWCASE_PPS_REFERENZ_FELDGROESSEN_ALT ? { referenzFeldgroessenAlt: SHOWCASE_PPS_REFERENZ_FELDGROESSEN_ALT } : {}),
      max: SHOWCASE_INDIVIDUAL_PPS_MAX,
      anteilMitte: SHOWCASE_PPS_ANTEIL_MITTE,
      // Discipline.playerCount (dataAdapter.ts) ist 5, NICHT 6 -- nachgesehen, nicht kopiert
      // (s. scripts/ziehe-showcase-pps-referenz.ts Kopfkommentar).
      katalogStandardgroesse: 5,
    },
  ],
  // ============================ PRODUKTIVIERUNGSWELLE 2 (09.09.) ============================
  // Fuenf Eintraege, kein neuer Code-Pfad: `ppsAusArenaImpact()` und
  // `computeIndividualBoxscorePpsFromFixtureResults()` bleiben unveraendert -- genau die
  // "reine Konfigurationsaenderung", die der Kopfkommentar dieser Datei seit der Gewichtheben-
  // Produktivierung ankuendigt.
  //
  // JEDE `katalogStandardgroesse` UNTEN IST EINZELN IN lib/data/dataAdapter.ts NACHGESEHEN,
  // nicht von einer Vorlage kopiert -- und keine der fuenf ist 6. Die naheliegende Falle waere,
  // stattdessen `BUEHNE_ART[d].jeSeite` zu nehmen: die ist fuer ALLE fuenf 6, ist aber die
  // MOTOR-Feldgroesse und der falsche Wert an dieser Stelle (dieselbe Unterscheidung, die die
  // Kommentare bei Hockey/Speed-Schach/Showcase oben bereits treffen).
  [
    "eiskunstlauf",
    {
      referenzFeldgroessen: EISKUNSTLAUF_PPS_REFERENZ_FELDGROESSEN,
      max: EISKUNSTLAUF_INDIVIDUAL_PPS_MAX,
      anteilMitte: EISKUNSTLAUF_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 3 (dataAdapter.ts, Eintrag "eiskunstlauf" -- Anzeigename
      // "Eiskunst"), NICHT 6.
      katalogStandardgroesse: 3,
    },
  ],
  [
    "breaking",
    {
      referenzFeldgroessen: BREAKING_PPS_REFERENZ_FELDGROESSEN,
      referenzFeldgroessenAlt: BREAKING_PPS_REFERENZ_FELDGROESSEN_GAUNTLET,
      max: BREAKING_INDIVIDUAL_PPS_MAX,
      anteilMitte: BREAKING_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 4, NICHT 6.
      katalogStandardgroesse: 4,
    },
  ],
  [
    "wettessen",
    {
      referenzFeldgroessen: WETTESSEN_PPS_REFERENZ_FELDGROESSEN,
      ...(WETTESSEN_PPS_REFERENZ_FELDGROESSEN_ALT ? { referenzFeldgroessenAlt: WETTESSEN_PPS_REFERENZ_FELDGROESSEN_ALT } : {}),
      max: WETTESSEN_INDIVIDUAL_PPS_MAX,
      anteilMitte: WETTESSEN_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 5, NICHT 6.
      katalogStandardgroesse: 5,
    },
  ],
  [
    "tennis",
    {
      referenzFeldgroessen: TENNIS_PPS_REFERENZ_FELDGROESSEN,
      max: TENNIS_INDIVIDUAL_PPS_MAX,
      anteilMitte: TENNIS_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 3, NICHT 6.
      katalogStandardgroesse: 3,
    },
  ],
  [
    "fechten",
    {
      referenzFeldgroessen: FECHTEN_PPS_REFERENZ_FELDGROESSEN,
      max: FECHTEN_INDIVIDUAL_PPS_MAX,
      anteilMitte: FECHTEN_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 5, NICHT 6.
      katalogStandardgroesse: 5,
    },
  ],
  // ============================ BAHN-PRODUKTIVIERUNG (10.09.) ============================
  // Drei Eintraege (Staffel/Takeshi's Castle/Time-Trial), kein neuer Code-Pfad in
  // `ppsAusArenaImpact()`/`computeIndividualBoxscorePpsFromFixtureResults()` -- die "reine
  // Konfigurationsaenderung" gilt auch fuer das neue Chassis, weil der Boxscore-Rohwert
  // (`ArenaFixtureBoxscoreEintrag.wert`) strukturell derselbe bleibt, egal ob er aus
  // `spieleBuehneAuftritt()`/`spieleBuehneDuell()` oder `spieleBahn()` kommt.
  // `katalogStandardgroesse` EINZELN in lib/data/dataAdapter.ts nachgesehen, nicht kopiert --
  // keine der drei ist 6, `BAHN_ART[d].jeSeite` (Motor-Feldgroesse) waere hier der falsche Wert,
  // dieselbe Falle wie bei jeder vorigen Welle.
  //
  // SPURT (Discipline.playerCount 2, BAHN_ART.spurt.jeSeite JETZT 6) -- Opus-Review PR #881
  // Fund F1 behoben (Produktionsanbindung 14.09.): die vierte Bahn-Disziplin bestand die
  // Rangtreue-Schranke bereits am 10.09. (rho 0,871), aber `jeSeite` war 4, waehrend die Saison
  // bis zu 6 Laeufer je Seite nominiert -- ALLE 64 gemessenen Fixtures lieferten dadurch einen
  // zu kleinen Boxscore (512 statt 768 Eintraege), UND 4 von 64 liefen 4-gegen-2 statt
  // 4-gegen-4. Mit `jeSeite:6` (s. BAHN_ART.spurt, public/mockups/battle-mode.engine.js) stimmt
  // Motor- und Saison-Feldgroesse ueberein, wie bei den anderen drei Bahnen -- die Referenz
  // unten ist GEGEN DEN REPARIERTEN MOTOR neu gezogen (`scripts/ziehe-buehne-pps-referenz.ts
  // spurt`), kaderfest gemessen rho/Spiel 0,894 (Spannweite 0,138, Saison 0,916).
  [
    "spurt",
    {
      referenzFeldgroessen: SPURT_PPS_REFERENZ_FELDGROESSEN,
      max: SPURT_INDIVIDUAL_PPS_MAX,
      anteilMitte: SPURT_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 2 (dataAdapter.ts), NICHT 6 -- dieselbe Falle wie bei jeder
      // vorigen Bahn/Buehne: `BAHN_ART.spurt.jeSeite` (6) ist die MOTOR-Feldgroesse, nicht die
      // Katalog-Standardgroesse, und waere hier der falsche Wert.
      katalogStandardgroesse: 2,
    },
  ],
  [
    "staffel",
    {
      referenzFeldgroessen: STAFFEL_PPS_REFERENZ_FELDGROESSEN,
      max: STAFFEL_INDIVIDUAL_PPS_MAX,
      anteilMitte: STAFFEL_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 3 (dataAdapter.ts), NICHT 6.
      katalogStandardgroesse: 3,
    },
  ],
  [
    "takeshis-castle",
    {
      referenzFeldgroessen: TAKESHIS_CASTLE_PPS_REFERENZ_FELDGROESSEN,
      max: TAKESHIS_CASTLE_INDIVIDUAL_PPS_MAX,
      anteilMitte: TAKESHIS_CASTLE_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 4 (dataAdapter.ts), NICHT 6.
      katalogStandardgroesse: 4,
    },
  ],
  [
    "time-trial",
    {
      referenzFeldgroessen: TIME_TRIAL_PPS_REFERENZ_FELDGROESSEN,
      ...(TIME_TRIAL_PPS_REFERENZ_FELDGROESSEN_ALT ? { referenzFeldgroessenAlt: TIME_TRIAL_PPS_REFERENZ_FELDGROESSEN_ALT } : {}),
      max: TIME_TRIAL_INDIVIDUAL_PPS_MAX,
      anteilMitte: TIME_TRIAL_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 4 (dataAdapter.ts), NICHT 6.
      katalogStandardgroesse: 4,
    },
  ],
  // ==================== FOOTBALL-VORARBEIT (15.09.) ====================
  // EIGENE PPS-Referenz gezogen, ABER NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` -- rho je Spiel
  // seit PR #934 bei 0,722, unter der 0,80-Schranke, s. Kommentar an
  // `ARENA_RESOLVED_DISCIPLINE_IDS` fuer die volle Herleitung. Dieser Eintrag ist reine Vorarbeit
  // fuer die anstehende Balance-Runde und wird erst mit deren Ergebnis scharf geschaltet. Football
  // nutzt DASSELBE Feldspiel-Chassis wie Basketball/Hockey (`spieleFeldspiel()`), keine eigene
  // Rolle mit eigener Wertformel.
  [
    "football",
    {
      referenzFeldgroessen: FOOTBALL_PPS_REFERENZ_FELDGROESSEN,
      ...(FOOTBALL_PPS_REFERENZ_FELDGROESSEN_GOALLINE ? { referenzFeldgroessenGoalline: FOOTBALL_PPS_REFERENZ_FELDGROESSEN_GOALLINE } : {}),
      max: FOOTBALL_INDIVIDUAL_PPS_MAX,
      anteilMitte: FOOTBALL_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 4 (dataAdapter.ts), NICHT die Motor-Feldgroesse (BUEHNE/
      // FELDSPIEL_ART.football.size ist 6, dieselbe Falle wie bei jeder vorigen Welle -- s.
      // dortige Kommentare, z.B. bei "spurt").
      katalogStandardgroesse: 4,
    },
  ],
  // ==================== CLIMBING-KALIBRIERUNG (16.09.) ====================
  // Fuenfte und letzte Bahn-Disziplin, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`.
  [
    "climbing",
    {
      referenzFeldgroessen: CLIMBING_PPS_REFERENZ_FELDGROESSEN,
      max: CLIMBING_INDIVIDUAL_PPS_MAX,
      anteilMitte: CLIMBING_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 6 (dataAdapter.ts) -- hier ausnahmsweise identisch mit der
      // Motor-Feldgroesse (BAHN_ART.climbing.jeSeite ist ebenfalls 6), trotzdem einzeln
      // nachgesehen statt angenommen, aus demselben Grund wie bei jeder vorigen Bahn.
      katalogStandardgroesse: 6,
    },
  ],
  // ==================== I-SPY (27.10., Task #197) ====================
  // Schatzsuche ueber das Auftritt-Chassis, s. ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS
  // (arena-headless-runner.ts) und den I-SPY-Nachtrag an `ARENA_RESOLVED_DISCIPLINE_IDS`.
  [
    "i-spy",
    {
      referenzFeldgroessen: I_SPY_PPS_REFERENZ_FELDGROESSEN,
      max: I_SPY_INDIVIDUAL_PPS_MAX,
      anteilMitte: I_SPY_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 6 (dataAdapter.ts), einzeln nachgesehen.
      katalogStandardgroesse: 6,
    },
  ],
  // ==================== TDM-GEFECHT-VERDRAHTUNG (11.11.) ====================
  // tdmGefecht() ueber das neue Kampf-Chassis, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`
  // (arena-resolved-disciplines.ts) fuer die Abnahmezahlen.
  [
    "tdm",
    {
      referenzFeldgroessen: TDM_PPS_REFERENZ_FELDGROESSEN,
      ...(TDM_PPS_REFERENZ_FELDGROESSEN_ALT ? { referenzFeldgroessenAlt: TDM_PPS_REFERENZ_FELDGROESSEN_ALT } : {}),
      max: TDM_INDIVIDUAL_PPS_MAX,
      anteilMitte: TDM_PPS_ANTEIL_MITTE,
      // Discipline.playerCount ist 3 (dataAdapter.ts), NICHT die Motor-Feldgroesse
      // (ARENA_ART.tdm.jeSeite ist 6) -- einzeln nachgesehen, dieselbe Falle wie bei jeder
      // vorigen Welle.
      katalogStandardgroesse: 3,
    },
  ],
]);

/**
 * ZWEITE QUERPRUEFUNG, GEGENRICHTUNG (Review-Fund Produktivierungswelle 1): jede Disziplin in
 * `ARENA_RESOLVED_DISCIPLINE_IDS` MUSS auch einen eigenen `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`-
 * Eintrag haben. Die Mengen-Pruefung oben deckt nur die Richtung "Chassis-Menge -> arena-
 * aufgeloest" ab; die Gegenrichtung war ungeprueft, und ihr Ausfall ist der GEFAEHRLICHERE der
 * beiden Faelle: `loeseArenaImpactKonfigAuf()` faellt fuer eine unbekannte Disziplin STILL auf
 * Basketballs Konfiguration zurueck (bewusst defensiv, s. dort) — Basketballs Referenz liegt
 * aber auf einer voellig anderen Rohwert-Skala (iKrass 51,5 bei Feldgroesse 6) als jede Buehnen-
 * Disziplin (Showcase 575, Speed-Schach 1210). Ein Buehnen-Rohwert gegen Basketballs `iKrass`
 * normiert reisst den `min(1, …)`-Deckel in `ppsAusArenaImpact()` fuer JEDEN Spieler: alle
 * bekaemen kommentarlos die volle Hoechstpunktzahl, ohne Fehler, ohne Warnung, mitten in einer
 * echten Saison. Deshalb hier derselbe Fail-Fast beim Modul-Laden wie oben, statt sich auf den
 * Kommentar "sollte nie vorkommen" zu verlassen.
 */
// Seit der PPS-Duell-Bruecke (16.10.) ueber die ANGESCHLOSSENE Menge (Obermenge der gewerteten).
for (const disziplinId of ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS) {
  if (!ARENA_IMPACT_KONFIG_JE_DISZIPLIN.has(disziplinId)) {
    throw new Error(
      `battle-mode-arena-team-points: "${disziplinId}" steht in ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS, ` +
        "aber NICHT in ARENA_IMPACT_KONFIG_JE_DISZIPLIN -- ohne eigenen Eintrag faellt " +
        "loeseArenaImpactKonfigAuf() still auf Basketballs Referenz zurueck und vergibt auf einer " +
        "fremden Rohwert-Skala jedem Spieler die volle Hoechstpunktzahl. Eigene PPS-Referenz " +
        "ziehen (scripts/ziehe-<disziplin>-pps-referenz.ts) und hier eintragen.",
    );
  }
}

/**
 * Loest die Impact-Kurven-Konfiguration EINER Disziplin auf — mit Basketballs Konfiguration als
 * Fallback fuer eine unbekannte `disciplineId` (sollte bei einem Eintrag in
 * `ARENA_RESOLVED_DISCIPLINE_IDS` ohne passenden `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`-Eintrag nie
 * vorkommen). EINZIGE Stelle, die diesen Fallback kennt (Review-Fund PR #776: vorher wortgleich
 * doppelt an zwei Stellen — `resolveArenaPpsReferenz()` und
 * `computeIndividualBoxscorePpsFromFixtureResults()` — dupliziert, mit dem Risiko, dass eine
 * kuenftige Aenderung der Fallback-Regel eine der beiden Stellen vergisst).
 */
export function loeseArenaImpactKonfigAuf(disciplineId: string): ArenaImpactKonfig {
  return ARENA_IMPACT_KONFIG_JE_DISZIPLIN.get(disciplineId) ?? ARENA_IMPACT_KONFIG_JE_DISZIPLIN.get("basketball")!;
}

/**
 * Loest die Referenzwerte EINER Disziplin fuer eine (moeglicherweise unbekannte oder fehlende)
 * Feldgroesse auf — faellt auf die naechstgelegene GEZOGENE Feldgroesse zurueck, statt einen
 * Fehler zu werfen. Das deckt sowohl "playerCount fuer diesen Spieltag nicht ermittelbar"
 * (`null`) als auch eine Feldgroesse ausserhalb der gezogenen Spanne mit demselben, robusten Pfad
 * ab. Eine unbekannte `disciplineId` (sollte bei einem Eintrag in `ARENA_RESOLVED_DISCIPLINE_IDS`
 * ohne passenden `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`-Eintrag nie vorkommen) faellt defensiv auf
 * Basketballs Konfiguration zurueck statt zu werfen.
 *
 * ENTARTETE EINTRAEGE WERDEN UEBERSPRUNGEN (Gewichtheben-Produktivierung, S6, gefunden bei der
 * echten Erstziehung 04.09.): eine KLEINE Stichprobe kann fuer eine seltene Feldgroesse (hier:
 * `n=2`, ein extremer Unterzahl-Fall) einen Median von 0 liefern (Nullwertungsquote in dieser
 * Stichprobe zufällig ueber 50 %, s. docs/design/gewichtheben-produktivierung.md). Ein exakter
 * Treffer auf so einen Eintrag wuerde `ppsAusArenaImpact()`s eigene Degenerationsbremse
 * (`iMittel > 0`) auslösen und JEDEM Spieler dieser Feldgroesse 0 PPs geben, unabhaengig von
 * seiner tatsaechlichen Leistung — schlimmer als ein Fallback auf die naechste GUELTIGE
 * Feldgroesse, die immer noch naeher an der Wahrheit liegt als eine pauschale Null. Deshalb
 * zaehlt ein Eintrag hier nur als „verfuegbar", wenn `iMittel > 0` UND `iKrass > iMittel` gilt —
 * exakt dieselbe Gueltigkeitsbedingung wie in `ppsAusArenaImpact()` selbst.
 */
export function resolveArenaPpsReferenz(
  disciplineId: string,
  playerCount: number | null,
  rolle: "feld" | "torwart" = "feld",
  /** Hockey-Torwart-Regel des Spieltags (`hockeyTorwartFuer`): "alt" liest die alten Torwart-Zeilen; "shootout" die Shootout-Referenz. */
  torwartRegel: "alt" | "neu" | "shootout" | "dreier" | "schicht" | "seil" | "goalline" | "spielzeitAlt" = "neu",
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  const konfig = loeseArenaImpactKonfigAuf(disciplineId);
  // HOCKEY-SHOOTOUT (29.11.): eine Referenz fuer alle Spieler des Shootouts (der Torwart steht ueber die Basis auf der Skala).
  // BASKETBALL-DREIER-SHOOTOUT (29.11.): dasselbe fuer den Dreier-Shootout (`referenzFeldgroessenDreier`), GEWICHTHEBEN-SCHICHT ebenso (`referenzFeldgroessenSchicht`).
  const shootoutKarte = torwartRegel === "shootout" ? konfig.referenzFeldgroessenShootout : torwartRegel === "dreier" ? konfig.referenzFeldgroessenDreier : torwartRegel === "schicht" ? konfig.referenzFeldgroessenSchicht : torwartRegel === "seil" ? konfig.referenzFeldgroessenSeil : torwartRegel === "goalline" ? konfig.referenzFeldgroessenGoalline : torwartRegel === "spielzeitAlt" ? konfig.referenzFeldgroessenSpielzeitAlt : undefined;
  // TORWART-EIGENE REFERENZ (Hockey-Produktivierung, s. `ArenaImpactKonfig.
  // referenzFeldgroessenTorwart`-Kommentar): faellt fuer eine Disziplin ohne eigene
  // Torwart-Referenz (Basketball, Gewichtheben) defensiv auf die Feldspieler-Referenz zurueck.
  const torwartKarte =
    torwartRegel === "alt"
      ? (konfig.referenzFeldgroessenTorwartAlt ?? konfig.referenzFeldgroessenTorwart)
      : konfig.referenzFeldgroessenTorwart;
  const referenzFeldgroessen =
    shootoutKarte ??
    (rolle === "torwart" ? torwartKarte : undefined) ??
    (torwartRegel === "alt" && konfig.referenzFeldgroessenAlt ? konfig.referenzFeldgroessenAlt : konfig.referenzFeldgroessen);
  const istGueltig = (referenz: ArenaPpsReferenzFeldgroesse) => referenz.iMittel > 0 && referenz.iKrass > referenz.iMittel;
  const verfuegbareGroessen = [...referenzFeldgroessen.entries()]
    .filter(([, referenz]) => istGueltig(referenz))
    .map(([n]) => n)
    .sort((a, b) => a - b);
  if (verfuegbareGroessen.length === 0) {
    throw new Error(
      `battle-mode-arena-team-points: keine gueltige gezogene PPS-Referenz fuer "${disciplineId}" (Rolle "${rolle}") gefunden — ` +
        "das passende scripts/ziehe-<disziplin>-pps-referenz.ts ausfuehren (basketball/gewichtheben/hockey/speed-schach/showcase).",
    );
  }
  const gerundet = playerCount != null && Number.isFinite(playerCount) ? Math.round(playerCount) : null;
  if (gerundet != null && referenzFeldgroessen.has(gerundet) && istGueltig(referenzFeldgroessen.get(gerundet)!)) {
    return { referenz: referenzFeldgroessen.get(gerundet)!, feldgroesseGenutzt: gerundet };
  }
  // Der Katalog-Standardwert (`Discipline.playerCount`) als Ziel, wenn ueberhaupt keine
  // Feldgroesse ermittelbar war -- dieselbe Zahl, auf die auch der bestehende PPS-Pfad
  // (`resolveDisciplinePlayerCount()`) ohne Spielplan-Eintrag zurueckfaellt.
  const ziel = gerundet ?? konfig.katalogStandardgroesse;
  let naechste = verfuegbareGroessen[0]!;
  for (const kandidat of verfuegbareGroessen) {
    if (Math.abs(kandidat - ziel) < Math.abs(naechste - ziel)) naechste = kandidat;
  }
  return { referenz: referenzFeldgroessen.get(naechste)!, feldgroesseGenutzt: naechste };
}

/**
 * BASKETBALL-WRAPPER, unveraendertes Verhalten (Testkompatibilitaet PR7/Boxscore-an-PPS):
 * `resolveArenaPpsReferenz("basketball", playerCount)`.
 */
export function resolveBasketballPpsReferenz(
  playerCount: number | null,
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  return resolveArenaPpsReferenz("basketball", playerCount);
}

/** Gewichtheben-Analogon zu `resolveBasketballPpsReferenz()`, s. dort. */
export function resolveGewichthebenPpsReferenz(
  playerCount: number | null,
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  return resolveArenaPpsReferenz("gewichtheben", playerCount);
}

/** Hockey-Analogon zu `resolveBasketballPpsReferenz()`, s. dort. */
export function resolveHockeyPpsReferenz(
  playerCount: number | null,
  rolle: "feld" | "torwart" = "feld",
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  return resolveArenaPpsReferenz("hockey", playerCount, rolle);
}

/** Speed-Schach-Analogon zu `resolveBasketballPpsReferenz()`, s. dort. */
export function resolveSpeedSchachPpsReferenz(
  playerCount: number | null,
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  return resolveArenaPpsReferenz("speed-schach", playerCount);
}

/** Showcase-Analogon zu `resolveBasketballPpsReferenz()`, s. dort. */
export function resolveShowcasePpsReferenz(
  playerCount: number | null,
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  return resolveArenaPpsReferenz("showcase", playerCount);
}

function roundPps(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * DIE IMPACT-KURVE (Opus-Dokument Abschnitt 4.1): `PPs = MAX * min(1, (max(0,I)/I_krass)^gamma)`,
 * mit `gamma = ln(a_mitte) / ln(I_mittel/I_krass)`. Die Kurve geht per Konstruktion durch zwei
 * benannte Anker — `I_mittel -> a_mitte*MAX` ("ein mittelmaessiger Auftritt") und
 * `I_krass -> MAX` ("ein krasser Auftritt") — beide aus der gezogenen Referenz, keine dritte,
 * frei getunte Zahl. `min(1, …)` ist ein DECKEL, keine Asymptote: wer `I_krass` erreicht oder
 * ueberschreitet, bekommt die volle Punktzahl, nicht nur eine Annaeherung (Chris' "max 5-6"
 * woertlich genommen). `max(0, I)` ist derselbe Boden bei 0 wie in `distributeByValues()`
 * (`rank-to-points.ts`) — ein negativer Impact (real gemessen, s. Opus-Dokument Abschnitt 1.2)
 * gibt 0 PPs, nie negative.
 *
 * Eine entartete Referenz (`iKrass <= iMittel`, koennte nur bei einer kaputten/leeren Ziehung
 * vorkommen, s. `resolveArenaPpsReferenz()`) liefert 0 statt NaN/Infinity durchzureichen —
 * defensiv, sollte an einer echten gezogenen Referenz nie greifen.
 *
 * GENERISCH JE DISZIPLIN (Gewichtheben-Produktivierung, S6): `max`/`anteilMitte` sind jetzt
 * Parameter statt fest verdrahteter Basketball-Konstanten — die Formel selbst ist UNVERAENDERT.
 * `ppsAusBasketballImpact()`/`ppsAusGewichthebenImpact()` darunter sind duenne, disziplinfeste
 * Wrapper (Testkompatibilitaet, unveraendertes Basketball-Verhalten).
 */
export function ppsAusArenaImpact(
  impact: number,
  referenz: ArenaPpsReferenzFeldgroesse,
  max: number,
  anteilMitte: number,
): number {
  const { iMittel, iKrass } = referenz;
  if (!(iKrass > 0) || !(iMittel > 0) || iMittel >= iKrass) return 0;
  const gamma = Math.log(anteilMitte) / Math.log(iMittel / iKrass);
  const basis = Math.max(0, impact) / iKrass;
  const anteil = basis <= 0 ? 0 : Math.min(1, Math.pow(basis, gamma));
  return roundPps(max * anteil);
}

/** BASKETBALL-WRAPPER, unveraendertes Verhalten: `ppsAusArenaImpact()` mit Basketballs Reglern. */
export function ppsAusBasketballImpact(impact: number, referenz: ArenaPpsReferenzFeldgroesse): number {
  return ppsAusArenaImpact(impact, referenz, BASKETBALL_INDIVIDUAL_PPS_MAX, BASKETBALL_PPS_ANTEIL_MITTE);
}

/** Gewichtheben-Analogon zu `ppsAusBasketballImpact()`, s. dort. */
export function ppsAusGewichthebenImpact(impact: number, referenz: ArenaPpsReferenzFeldgroesse): number {
  return ppsAusArenaImpact(impact, referenz, GEWICHTHEBEN_INDIVIDUAL_PPS_MAX, GEWICHTHEBEN_PPS_ANTEIL_MITTE);
}

/** Hockey-Analogon zu `ppsAusBasketballImpact()`, s. dort. */
export function ppsAusHockeyImpact(impact: number, referenz: ArenaPpsReferenzFeldgroesse): number {
  return ppsAusArenaImpact(impact, referenz, HOCKEY_INDIVIDUAL_PPS_MAX, HOCKEY_PPS_ANTEIL_MITTE);
}

/** Speed-Schach-Analogon zu `ppsAusBasketballImpact()`, s. dort. */
export function ppsAusSpeedSchachImpact(impact: number, referenz: ArenaPpsReferenzFeldgroesse): number {
  return ppsAusArenaImpact(impact, referenz, SPEED_SCHACH_INDIVIDUAL_PPS_MAX, SPEED_SCHACH_PPS_ANTEIL_MITTE);
}

/** Showcase-Analogon zu `ppsAusBasketballImpact()`, s. dort. */
export function ppsAusShowcaseImpact(impact: number, referenz: ArenaPpsReferenzFeldgroesse): number {
  return ppsAusArenaImpact(impact, referenz, SHOWCASE_INDIVIDUAL_PPS_MAX, SHOWCASE_PPS_ANTEIL_MITTE);
}


/**
 * DER C2-WERT EINES BOXSCORE-EINTRAGS -- die eine Rechenstelle fuer die Buchung
 * (`computeIndividualBoxscorePpsFromFixtureResults()`, battle-mode-arena-team-points.ts) und das Arena-HUD
 * (Live-Impact, app/foundation/battle-arena/ArenaHudErlebnis.tsx), fuer C2 (`ppSkala` "an"/"roh") wie fuer eine alte Saison
 * ("aus": alte Kurve bis 5,5). `deckel: false` liefert den ungedeckelten Wert fuer den
 * PP-Tagesanker.
 */
/**
 * HOCKEY-ROLLEN (28.11., docs/design/hockey-rollen-bau-28-11.md): mit der Regel "rollen" liegt die Basis des Torwarts je Feldgroesse
 * auf der Feldspieler-Skala (Regression Feldspieler-Wert gegen Eignung, `twBasisJe` im Motor) -- er liest dann dieselbe
 * PPS-Referenz wie die Feldspieler. Die eigene Torwart-Referenz gilt nur fuer die Regeln "alt"/"neu" (gezeigt = gebucht).
 */
export function arenaPpsRolle(disciplineId: string, torwart: boolean | undefined, regel?: string): "feld" | "torwart" {
  if (!torwart) return "feld";
  return disciplineId === "hockey" && (regel === "rollen" || regel === "shootout" || regel === "spielzeitAlt") ? "feld" : "torwart";
}

export function ppFuerArenaBoxscoreEintrag(input: {
  disciplineId: string;
  wert: number;
  torwart?: boolean;
  duelle?: number;
  playerCount: number | null;
  ppSkala: PpSkalaModus;
  /**
   * Basketball kennt zusaetzlich "defense" (28.11.), Hockey "rollen" (28.11.): teilen die PPS-Referenz mit "neu", nur die
   * C2-Anker unterscheiden sich.
   */
  regel?: "alt" | "neu" | "defense" | "rang" | "rollen" | "shootout" | "dreier" | "schicht" | "seil" | "goalline" | "spielzeitAlt";
  deckel?: boolean;
  /**
   * DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): Spieltag mit der Blockzahl nach k -- die Roh-Summen sind
   * gegenueber der gezogenen Referenz gewachsen; der Wert wird per gemessener Quantil-Abbildung auf die Skala der Referenz zurueckgefuehrt.
   */
  dauerFaktor?: DauerWertFaktor | null;
}): number {
  const regel = input.regel ?? "neu";
  // HOCKEY-SHOOTOUT (29.11.): eigene Referenz und eigene C2-Anker (`hockeyShootout`).
  // BASKETBALL-DREIER-SHOOTOUT (29.11.): eigene Referenz (`feldgroessenDreier`) und eigene C2-Anker (`basketballDreier`).
  const refRegel: "alt" | "neu" | "shootout" | "dreier" | "schicht" | "seil" | "goalline" | "spielzeitAlt" = regel === "alt" ? "alt" : regel === "spielzeitAlt" ? "spielzeitAlt" : regel === "shootout" && input.disciplineId === "hockey" ? "shootout" : regel === "dreier" && input.disciplineId === "basketball" ? "dreier" : regel === "schicht" && input.disciplineId === "gewichtheben" ? "schicht" : regel === "seil" && input.disciplineId === "gewichtheben" ? "seil" : regel === "goalline" && input.disciplineId === "football" ? "goalline" : "neu";
  const konfig = loeseArenaImpactKonfigAuf(input.disciplineId);
  const referenzRoh = resolveArenaPpsReferenz(input.disciplineId, input.playerCount, arenaPpsRolle(input.disciplineId, input.torwart, regel), refRegel).referenz;
  const referenz = referenzRoh;
  // DAUER NACH KADERGROESSE (30.11.): der Roh-Wert der neuen Blockzahl wird auf die Skala der Referenz abgebildet (gleiche Lage in der Verteilung).
  const wertAnker = input.dauerFaktor ? dauerWertAufAlt(input.dauerFaktor, input.wert) : input.wert;
  if (input.ppSkala === "aus") {
    // Alte Saison (ohne C2-Stempel): die alte Kurve bis 5,5, Stationsduell-Bonus nur fuer Feldspieler (Spurt).
    const basisPps = ppsAusArenaImpact(wertAnker, referenz, konfig.max, konfig.anteilMitte);
    if (input.torwart) return basisPps;
    const duellPps = ppsAusStationsduellen(input.disciplineId, input.duelle);
    return duellPps > 0 ? roundPps(basisPps + duellPps) : basisPps;
  }
  return ppAusKurveSkaliert({
    disciplineId: input.disciplineId,
    wert: wertAnker,
    referenz: { p50: referenz.iMittel, p995: referenz.iKrass },
    max: konfig.max,
    anteilMitte: konfig.anteilMitte,
    zuschlag: input.torwart ? 0 : ppsAusStationsduellen(input.disciplineId, input.duelle),
    modus: input.ppSkala,
    playerCount: input.playerCount,
    // Spieltag mit alter Regel bzw. altem Format: die alten Anker (gezeigt = gebucht). Basketball: "neu" (Puste ohne
    // Defense, 22.11.) -> `basketballDefenseAlt`, "alt" -> `basketballPusteAlt`, "defense" -> `basketballRangAlt` (07.12.),
    // "rang" -> `basketball`.
    variante:
      (input.disciplineId === "basketball" || input.disciplineId === "gewichtheben" || input.disciplineId === "hockey") && regel === "spielzeitAlt"
        ? // SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): Spieltag mit der alten Spielzeit -> die Anker davor (`<d>SpielzeitAlt`).
          "spielzeitAlt"
        : input.disciplineId === "basketball" && regel === "dreier"
        ? "dreier"
        : input.disciplineId === "gewichtheben" && regel === "schicht"
        ? "schicht"
        : input.disciplineId === "gewichtheben" && regel === "seil"
        ? "seil"
        : input.disciplineId === "football" && regel === "goalline"
        ? "goalline"
        : input.disciplineId === "hockey" && regel === "shootout"
        ? "shootout"
        : input.disciplineId === "hockey" && regel === "alt"
        ? "torwartAlt"
        : // HOCKEY-ROLLEN (28.11.): "neu" (Torwart-Regel ohne Rollen) -> `hockeyRollenAlt`, "rollen" -> `hockey`.
          input.disciplineId === "hockey" && regel === "neu"
          ? "rollenAlt"
        : // BASKETBALL-REGEL "RANG" (07.12.): "defense" (Regel vom 28.11.) -> `basketballRangAlt`, "rang" -> `basketball`.
          input.disciplineId === "basketball" && regel === "defense"
          ? "rangAlt"
        : input.disciplineId === "basketball" && regel === "neu"
          ? "defenseAlt"
          : input.disciplineId === "basketball" && regel === "alt"
          ? "pusteAlt"
          : input.disciplineId === "breaking" && regel === "alt"
            ? "gauntletAlt"
            : input.disciplineId === "tdm" && regel === "alt"
              ? "kampfAlt"
              : // ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): Spieltag auf der alten Strecke -> alte Anker.
                input.disciplineId === "time-trial" && regel === "alt"
                ? "streckeAlt"
                : // TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): Spieltag auf dem alten Kurs -> alte Anker.
                  input.disciplineId === "takeshis-castle" && regel === "alt"
                  ? "kursAlt"
                : // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): Spieltag mit einem Block -> alte Anker.
                  (input.disciplineId === "showcase" || input.disciplineId === "wettessen" || input.disciplineId === "speed-schach") && regel === "alt"
                  ? "inhaltAlt"
                  : undefined,
    ...(input.deckel === false ? { deckel: false } : {}),
  });
}

/**
 * DIE GEMESSENE VERTEILUNG DES ROHWERTS (Quantile p1 .. p99,9 der gezogenen Referenz) fuer genau die Feldgroesse, die
 * `resolveArenaPpsReferenz()` waehlt -- Grundlage der Erwartung im Arena-HUD (welcher Rohwert, also welche PP, ein Spieler
 * mit dieser Eignung im Mittel bringt). Nur gelesen; `null`, wenn die Referenz keine Quantile traegt.
 */
export type ArenaPpsQuantile = ReadonlyArray<readonly [number, number]>;

const QUANTIL_SCHLUESSEL: ReadonlyArray<readonly [string, number]> = [
  ["p1", 0.01], ["p5", 0.05], ["p10", 0.1], ["p25", 0.25], ["p50", 0.5], ["p75", 0.75],
  ["p90", 0.9], ["p95", 0.95], ["p99", 0.99], ["p99_5", 0.995], ["p99_9", 0.999],
];

type ReferenzMitQuantilen = {
  feldgroessen?: Record<string, { quantile?: Record<string, number | null> }>;
  feldgroessenTorwart?: Record<string, { quantile?: Record<string, number | null> }>;
  feldgroessenTorwartAlt?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Feldspieler-Referenz der alten Regel (TDM: Kampf-Regel "alt", 28.11.). */
  feldgroessenAlt?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Hockey-Shootout (29.11.). */
  feldgroessenShootout?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Basketball-Dreier-Shootout (29.11.). */
  feldgroessenDreier?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Gewichtheben-Schicht (29.11.). */
  feldgroessenSchicht?: Record<string, { quantile?: Record<string, number | null> }>;
  feldgroessenSeil?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Football-Goal-Line-Stand (30.11.). */
  feldgroessenGoalline?: Record<string, { quantile?: Record<string, number | null> }>;
  /** Alte Spielzeit (30.11.): Basketball, Gewichtheben. */
  feldgroessenSpielzeitAlt?: Record<string, { quantile?: Record<string, number | null> }>;
};

const REFERENZ_JSON_JE_DISZIPLIN: Readonly<Record<string, ReferenzMitQuantilen>> = {
  basketball: basketballPpsReferenzJson as ReferenzMitQuantilen,
  gewichtheben: gewichthebenPpsReferenzJson as ReferenzMitQuantilen,
  hockey: hockeyPpsReferenzJson as ReferenzMitQuantilen,
  "speed-schach": speedSchachPpsReferenzJson as ReferenzMitQuantilen,
  showcase: showcasePpsReferenzJson as ReferenzMitQuantilen,
  eiskunstlauf: eiskunstlaufPpsReferenzJson as ReferenzMitQuantilen,
  breaking: breakingPpsReferenzJson as ReferenzMitQuantilen,
  wettessen: wettessenPpsReferenzJson as ReferenzMitQuantilen,
  tennis: tennisPpsReferenzJson as ReferenzMitQuantilen,
  fechten: fechtenPpsReferenzJson as ReferenzMitQuantilen,
  staffel: staffelPpsReferenzJson as ReferenzMitQuantilen,
  "takeshis-castle": takeshisCastlePpsReferenzJson as ReferenzMitQuantilen,
  "time-trial": timeTrialPpsReferenzJson as ReferenzMitQuantilen,
  spurt: spurtPpsReferenzJson as ReferenzMitQuantilen,
  football: footballPpsReferenzJson as ReferenzMitQuantilen,
  climbing: climbingPpsReferenzJson as ReferenzMitQuantilen,
  "i-spy": iSpyPpsReferenzJson as ReferenzMitQuantilen,
  tdm: tdmPpsReferenzJson as ReferenzMitQuantilen,
};

/**
 * ANZEIGE-QUANTILE, NEU GEMESSEN (22.12., N17): die gezogene Referenz beschreibt den Rohwert von heute nicht mehr. Beim Eiskunstlauf streut er
 * mit der heutigen Blockzahl deutlich breiter (p99 etwa 4500 bis 5300 statt 3400), dadurch erwartete das HUD im Schnitt das Doppelte der
 * gebuchten PP und fast alle lagen „unter Erwartung“. Diese Werte liegen schon in der Skala der heutigen Blockzahl (keine Quantil-Abbildung
 * mehr). Die Buchung liest sie nicht.
 */
const ANZEIGE_QUANTILE_JE_DISZIPLIN: Readonly<Record<string, ReferenzMitQuantilen>> = {
  eiskunstlauf: eiskunstlaufAnzeigeQuantileJson as ReferenzMitQuantilen,
};

function quantilPunkte(q: Record<string, number | null> | undefined): ReadonlyArray<readonly [number, number]> | null {
  if (!q) return null;
  const punkte = QUANTIL_SCHLUESSEL.filter(([k]) => typeof q[k] === "number" && Number.isFinite(q[k])).map(
    ([k, p]) => [p, q[k]!] as const,
  );
  return punkte.length < 3 ? null : punkte;
}

/**
 * Die Quantile, aus denen die Arena die ERWARTUNG zeigt (HUD und Endbildschirm). Wie `arenaPpsQuantile`, ausser wo die
 * gezogene Referenz den Rohwert von heute nicht mehr beschreibt und neu gemessene Anzeige-Werte vorliegen.
 */
export function arenaErwartungsQuantile(...args: Parameters<typeof arenaPpsQuantile>): ReturnType<typeof arenaPpsQuantile> {
  const [disciplineId, playerCount, rolle = "feld", regel = "neu", dauerFaktor] = args;
  const { feldgroesseGenutzt } = resolveArenaPpsReferenz(disciplineId, playerCount, rolle, regel);
  const heute = dauerFaktor && rolle === "feld" && regel === "neu" ? ANZEIGE_QUANTILE_JE_DISZIPLIN[disciplineId]?.feldgroessen?.[String(feldgroesseGenutzt)]?.quantile : undefined;
  return quantilPunkte(heute) ?? arenaPpsQuantile(...args);
}

export function arenaPpsQuantile(
  disciplineId: string,
  playerCount: number | null,
  rolle: "feld" | "torwart" = "feld",
  regel: "alt" | "neu" | "shootout" | "dreier" | "schicht" | "seil" | "goalline" | "spielzeitAlt" = "neu",
  /** DAUER NACH KADERGROESSE (30.11.): gemessene Quantil-Abbildung alt -> neu, s. `ppFuerArenaBoxscoreEintrag`. */
  dauerFaktor?: DauerWertFaktor | null,
): ArenaPpsQuantile | null {
  const json =
    disciplineId === "breaking" && regel === "alt"
      ? (breakingGauntletPpsReferenzJson as ReferenzMitQuantilen)
      : REFERENZ_JSON_JE_DISZIPLIN[disciplineId];
  if (!json) return null;
  const { feldgroesseGenutzt } = resolveArenaPpsReferenz(disciplineId, playerCount, rolle, regel);
  const karte =
    regel === "spielzeitAlt" && json.feldgroessenSpielzeitAlt
      ? json.feldgroessenSpielzeitAlt
      : regel === "shootout" && json.feldgroessenShootout
      ? json.feldgroessenShootout
      : regel === "dreier" && json.feldgroessenDreier
      ? json.feldgroessenDreier
      : regel === "schicht" && json.feldgroessenSchicht
      ? json.feldgroessenSchicht
      : regel === "seil" && json.feldgroessenSeil
      ? json.feldgroessenSeil
      : regel === "goalline" && json.feldgroessenGoalline
      ? json.feldgroessenGoalline
      : rolle === "torwart"
      ? ((regel === "alt" ? (json.feldgroessenTorwartAlt ?? json.feldgroessenTorwart) : json.feldgroessenTorwart) ?? json.feldgroessen)
      : regel === "alt" && json.feldgroessenAlt
        ? json.feldgroessenAlt
        : json.feldgroessen;
  const punkte = quantilPunkte(karte?.[String(feldgroesseGenutzt)]?.quantile);
  if (!punkte) return null;
  if (!dauerFaktor) return punkte;
  // Die Quantile der Referenz gelten fuer die gezogene Blockzahl; hier die der Blockzahl nach k (Quantil-Abbildung alt -> neu).
  return punkte.map(([p, v]) => [p, dauerWertAufNeu(dauerFaktor, v)] as const);
}
