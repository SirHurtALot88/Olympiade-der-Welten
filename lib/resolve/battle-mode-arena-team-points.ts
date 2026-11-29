/**
 * BATTLE-MODE-ARENA-TEAM-PUNKTE (PR 7 von 9, docs/design/battle-mode-spielmodus-plan.md,
 * Abschnitt 3.3c, ENTSCHIEDEN in Abschnitt 5.1 am 30.08.).
 *
 * WICHTIGE KORREKTUR GEGENUEBER DEM URSPRUENGLICHEN PLAN-TEXT (Abschnitt 3.3c): der Plan-Text
 * schlug vor, aus den 8 Arena-Duellen einer Liga einen synthetischen 1..16-Rang zu bauen und den
 * durch die bestehende `getRankToPointsValue()`-Tabelle laufen zu lassen. Abschnitt 5.1 haelt fest,
 * dass Chris das AM 30.08. anders entschieden hat, VOR PR4/5/6: Battle Mode bekommt eine EIGENE,
 * von `getRankToPointsValue()` VOLLSTAENDIG ENTKOPPELTE Team-Punkteskala: Sieg = 2, Unentschieden
 * = 1, Niederlage = 0 ("Das ist gesetzt."). Kein Rang 1..16, keine Punktdifferenz-Sortierung fuer
 * die Punktevergabe selbst (Punktdifferenz bleibt fuer Tie-Breaking/Anzeige nutzbar, s.
 * `ArenaTeamPointsOverride.seiten`).
 *
 * BOXSCORE-AN-PPS (docs/design/boxscore-an-pps.md, Nachtrag zu PR7) — INZWISCHEN AUF V2
 * UMGESTELLT (docs/design/pps-skalierung-opus.md, docs/design/pps-skalierung-umsetzung.md, 03.09.):
 * die individuellen Spieler-PPs sind SEIT dem Boxscore-an-PPS-PR nicht mehr "bewusst noch nicht
 * umgesetzt" — aber das dort gebaute PERZENTIL-Modell hatte einen von Chris konkret benannten
 * Fehler: „es soll nicht in jedem team duell immer ein spieler volle punktzahl bekommen". Ein
 * Perzentil GEGEN DEN POOL DESSELBEN SPIELTAGS hat strukturell immer einen Spieler nahe 100 %,
 * unabhaengig davon, ob der Spieltag stark oder schwach war (nachgemessen im Opus-Dokument: Impact
 * 33,5 UND Impact 67,4 — das Doppelte — bekamen beide ~6,5 von 6,6). `percentileOf()` ist deshalb
 * ERSATZLOS ENTFERNT (kein anderer Aufrufer im Repo).
 *
 * DAS V2-MODELL — die Impact-Kurve (Opus-Dokument Abschnitt 4, dort hergeleitet und an 400 echten
 * Simulationen belegt):
 *
 *   1. ROHWERT JE SPIELER: unveraendert `ArenaFixtureBoxscoreEintrag.wert` — exakt der Wert, den
 *      der Mockup-Motor selbst als "Impact" anzeigt (`MOTOREN[fd].wert()`), kein zweiter Rechenweg.
 *   2. KEIN POOL MEHR. Der Rohwert wird gegen eine FESTE, EINMALIG GEZOGENE Referenzverteilung
 *      verglichen (`data/generated/basketball-pps-referenz.json`, gebaut von
 *      `scripts/ziehe-basketball-pps-referenz.ts` gegen echte Liga-Kader aus dem `live-save`-
 *      Abbild, s. dort) — NICHT gegen den Pool des aktuellen Spieltags. Das macht die PPs eines
 *      Spielers unabhaengig davon, wie stark oder schwach die ÜBRIGEN Duelle desselben Spieltags
 *      liefen.
 *   3. JE FELDGROESSE GETRENNT. Die Referenz haelt eigene `iMittel`/`iKrass`-Werte fuer
 *      `playerCount` 2..6 (Opus-Dokument Abschnitt 7: derselbe Rohwert bedeutet bei 2v2 etwas
 *      voellig anderes als bei 6v6 — Median-Impact 33,5 gegen 11,1). `resolveBasketballPpsReferenz()`
 *      loest die fuer DIESEN Spieltag gewuerfelte Feldgroesse auf (ueber `disciplineSchedule`,
 *      genau wie `resolveDisciplinePlayerCount()` in `rank-to-points.ts`, hier aber ohne die
 *      d1/d2-Seite vorher wissen zu muessen) und faellt auf die naechstgelegene bekannte
 *      Feldgroesse zurueck, falls sie unbekannt/nicht in der Referenz ist.
 *   4. DIE KURVE: `PPs = MAX * min(1, (max(0, I) / I_krass)^gamma)`, mit
 *      `gamma = ln(a_mitte) / ln(I_mittel / I_krass)` — geht per Konstruktion durch
 *      (I_mittel -> a_mitte*MAX) und (I_krass -> MAX). Siehe `ppsAusBasketballImpact()` unten und
 *      Opus-Dokument Abschnitt 4.1 fuer die volle Herleitung/Begruendung (Deckel statt Asymptote,
 *      Boden bei 0, zwei benannte Anker statt frei getunter Zahlen).
 *
 * `BASKETBALL_INDIVIDUAL_PPS_MAX` (5,5, vorher 6,6) und `BASKETBALL_PPS_ANTEIL_MITTE` (0,25, neu)
 * sind — wie im Auftrag verlangt — die EINZIGEN zwei freien Regler, s. deren eigene Kommentare.
 *
 * DIE VON OPUS BENANNTE, BEWUSST NICHT ZUSAETZLICH GEDAEMPFTE NEBENWIRKUNG (Opus-Dokument
 * Abschnitt 7.1): tritt eine Seite in Unterzahl an (z.B. 3v6, von Chris ausdruecklich erlaubt),
 * bekommt die UEBERZAHL-Seite spuerbar mehr PPs als in einem regulaeren Duell derselben
 * Feldgroesse (gemessen: Team-Summe +42 %, Anteil mit voller Punktzahl 15 % statt 1,7 %) — weil die
 * Referenz weiterhin nach der GEWUERFELTEN Feldgroesse schluesselt, nicht nach der tatsaechlich
 * gefelderten. Das ist teilweise gerechtfertigt (wer gegen ein halbes Team spielt, hat oft wirklich
 * mehr geleistet) und Opus' eigene Empfehlung ist ausdruecklich "erste Umsetzung ohne Daempfer,
 * aber dokumentiert" — genau das ist hier umgesetzt. Ein spaeterer Daempfer waere eine lokale
 * Aenderung an `ppsAusBasketballImpact()`/`computeIndividualBoxscorePpsFromFixtureResults()`, kein
 * Umbau.
 *
 * WAS AUS DER V1-RUNDE UNVERAENDERT GILT (`battle-mode-pps-modell-plan.md` Abschnitt 7):
 *   - Frage 3 (nur eingesetzte Spieler, nicht nominierte Bank): unveraendert — nur Boxscore-
 *     Eintraege mit eindeutig zugeordneter `playerId` bekommen PPs, s. `arena-headless-runner.ts`.
 *   - Frage 6 (Rolling-Historie ueber mehrere Spieltage/Saisons): weiterhin NICHT umgesetzt —
 *     unveraendert ausserhalb dieser Aenderung (Opus-Dokument Abschnitt 8.4 begruendet das erneut:
 *     eine feste Referenz ist reproduzierbar, eine rollende Historie waere vom Spielstand abhaengig).
 *   - Frage 7 (fliessen diese PPs in dieselben Saison-Ledger/Progressions-Toepfe wie PPS-PPs?):
 *     weiterhin NICHT beantwortet, s. docs/design/boxscore-an-pps.md — diese Aenderung setzt nach
 *     wie vor NUR `pointsAwarded` in der Resolve-Preview.
 *
 * INDIVIDUELLE PPs SIND WEITERHIN ECHT ENTKOPPELT VON DEN TEAM-PUNKTEN (Plan Abschnitt 0/1.1):
 * die Summe der Spieler-PPs eines Teams MUSS nicht mehr `teamPoints` ergeben. Das ist gewollt,
 * nicht vergessen.
 *
 * GEWICHTHEBEN-PRODUKTIVIERUNG (S6, docs/design/gewichtheben-produktivierung.md, 04.09.):
 * Gewichtheben ist die zweite Arena-aufgeloeste Disziplin. Die drei bis dahin auf den String
 * "basketball" HARDCODIERTEN Stellen in `runBattleModeArenaMatchday()` (der Aufruf von
 * `runArenaFixtures()`, die Feldgroessen-Aufloesung und die individuelle-PPs-Berechnung) sind
 * durch einen `disciplineId`-Parameter ersetzt, den der Aufrufer explizit reicht -- s.
 * `arena-matchday-resolve-service.ts`, `determineArenaDisciplineContexts()`, die ihn ueber
 * `ARENA_RESOLVED_DISCIPLINE_IDS`-Mengen-Zugehoerigkeit (nicht per Disziplins-Literal) ermittelt.
 * Das macht jede WEITERE Arena-Disziplin (Hockey war die naechste, s. unten) zu einer reinen
 * Konfigurationsaenderung (Eintrag in `ARENA_RESOLVED_DISCIPLINE_IDS` plus eigene
 * PPS-Referenz/Kurvenkonstanten, s. `ARENA_IMPACT_KONFIG_JE_DISZIPLIN` unten) statt eines
 * zweiten Sonderfalls neben Basketball.
 *
 * Die Impact-Kurve selbst (`ppsAusArenaImpact()`, umbenannt aus `ppsAusBasketballImpact()`,
 * s. dort) ist UNVERAENDERT dieselbe Formel -- nur `MAX`/`ANTEIL_MITTE`/die Referenzverteilung
 * sind jetzt je Disziplin parametrisiert statt fest verdrahtet. `ppsAusBasketballImpact()`
 * bleibt als benannter Wrapper mit Basketballs Konstanten exportiert (Testkompatibilitaet,
 * unveraendertes Verhalten).
 *
 * HOCKEY-PRODUKTIVIERUNG (docs/design/hockey-produktivierung.md, 04.09.): dritte Arena-
 * aufgeloeste Disziplin, GENAU DIE reine Konfigurationsaenderung, die der Kommentar oben
 * vorhersagt -- kein neuer Chassis-Dispatch (Hockey nutzt wie Basketball das bestehende
 * Feldspiel-Chassis, `ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS` bleibt unveraendert), keine neue
 * Verzweigung in `ppsAusArenaImpact()`. NUR EINE STRUKTURELLE ERGAENZUNG war noetig, und sie
 * ist ausdruecklich additiv: Hockeys Torwart hat eine EIGENE Wertformel (HK_TW_BASIS/HK_TW_REF,
 * battle-mode.engine.js) mit einer strukturell anderen Wertverteilung als seine Feldspieler --
 * EMPIRISCH GEMESSEN (nicht angenommen), dass eine gemeinsame Referenz den Torwart, je nach
 * Feldgroesse, systematisch UNTER- ODER UEBERBEZAHLT haette. `ArenaImpactKonfig` traegt deshalb
 * eine optionale ZWEITE Referenz (`referenzFeldgroessenTorwart`), `resolveArenaPpsReferenz()`
 * einen `rolle`-Parameter ("feld" | "torwart", Default "feld") und `ArenaFixtureBoxscoreEintrag`
 * (arena-headless-runner.ts) ein `torwart`-Feld, direktes Passthrough von `window.__arena.
 * spieleFeldspiel()`s eigenem `torwart`-Flag (battle-mode.engine.js). Fuer Basketball/
 * Gewichtheben (keine Torwart-Rolle, `torwart` an jedem Eintrag `false`/`undefined`) ist das
 * BYTE-IDENTISCHES Verhalten -- `referenzFeldgroessenTorwart` bleibt dort `undefined`,
 * `resolveArenaPpsReferenz(..., "torwart")` faellt defensiv auf die normale Referenz zurueck,
 * ein Fall, der fuer diese beiden Disziplinen nie eintritt.
 *
 * DER GESAMT-KG-TIEBREAK (Fable-Empfehlung 9.1, docs/design/gewichtheben-gameplay-fertig.md
 * Abschnitt 4): ein Duellgleichstand (z.B. 3:3 der sechs Gewichtheben-Duelle) wird NICHT mehr
 * automatisch zum Unentschieden -- `arenaTeamPointsForFixtureMitTiebreak()` vergleicht dann die
 * kumulierte Zweikampf-Kilogrammsumme beider Seiten (`ArenaFixtureResult.gesamtKg`, geliefert
 * von `spieleBuehneHeben()` im Motor). Fuer jede Disziplin OHNE `gesamtKg` (Basketball) bleibt
 * ein Punktegleichstand ein echtes Unentschieden -- unveraendertes Basketball-Verhalten.
 */
import type { ErgebnisAnzeigeZahl } from "@/lib/resolve/ergebnis-anzeige-typen";
import { freemem } from "node:os";

import type { LeagueTier } from "@/lib/season/league-split";
import type { Fixture, GameState } from "@/lib/data/olyDataTypes";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import { ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { resolveMatchdayMutatorTraitsForDiscipline } from "@/lib/lineups/legacy-lineup-modifiers";
import {
  runArenaFixtures,
  ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS,
  ARENA_BUEHNE_DUELL_DISCIPLINE_IDS,
  ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS,
  ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS,
  ARENA_BAHN_DISCIPLINE_IDS,
  type ArenaFixtureInput,
  type ArenaFixtureResult,
  type ArenaMomentEintrag,
  type RunArenaFixturesOptions,
} from "@/lib/battle/arena-headless-runner";
import basketballPpsReferenzJson from "@/data/generated/basketball-pps-referenz.json";
import gewichthebenPpsReferenzJson from "@/data/generated/gewichtheben-pps-referenz.json";
import hockeyPpsReferenzJson from "@/data/generated/hockey-pps-referenz.json";
import speedSchachPpsReferenzJson from "@/data/generated/speed-schach-pps-referenz.json";
import showcasePpsReferenzJson from "@/data/generated/showcase-pps-referenz.json";
// PRODUKTIVIERUNGSWELLE 2 (09.09., s. ARENA_RESOLVED_DISCIPLINE_IDS): fuenf weitere Buehnen-
// Disziplinen, alle fuenf ueber die BEIDEN BEREITS BESTEHENDEN Buehnen-Chassis aus Welle 1 --
// gezogen von scripts/ziehe-buehne-pps-referenz.ts (EIN generisches Skript statt fuenf Kopien,
// Begruendung in dessen Kopfkommentar), methodisch identisch zu Welle 1 (dieselbe Fixture-Zahl,
// dieselbe Paarungs-/Seed-Mechanik, dieselben Quantile).
import eiskunstlaufPpsReferenzJson from "@/data/generated/eiskunstlauf-pps-referenz.json";
import breakingPpsReferenzJson from "@/data/generated/breaking-pps-referenz.json";
// Referenz des alten Formats (Gauntlet, 22.11.): fuer Breaking-Spieltage, die im Gauntlet gebucht wurden (gezeigt = gebucht).
import breakingGauntletPpsReferenzJson from "@/data/generated/breaking-pps-referenz-gauntlet.json";
import wettessenPpsReferenzJson from "@/data/generated/wettessen-pps-referenz.json";
import tennisPpsReferenzJson from "@/data/generated/tennis-pps-referenz.json";
import fechtenPpsReferenzJson from "@/data/generated/fechten-pps-referenz.json";
// BAHN-PRODUKTIVIERUNG (10.09., Ziel 3 Abschnitt 6.3): drei Bahn-Disziplinen (Spurt bewusst
// nicht angeschlossen, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS` unten), ueber das NEUE
// Bahn-Chassis (`ARENA_BAHN_DISCIPLINE_IDS`, `spieleBahn()`) -- gezogen vom selben, erweiterten
// scripts/ziehe-buehne-pps-referenz.ts (jetzt auch `chassis:"bahn"` kennend, s. dort).
import staffelPpsReferenzJson from "@/data/generated/staffel-pps-referenz.json";
import takeshisCastlePpsReferenzJson from "@/data/generated/takeshis-castle-pps-referenz.json";
import timeTrialPpsReferenzJson from "@/data/generated/time-trial-pps-referenz.json";
// SPURT-PRODUKTIONSANBINDUNG (14.09., loest Opus-Review PR #881 Fund F1 auf, s. Kommentar an
// `ARENA_BAHN_DISCIPLINE_IDS` in arena-headless-runner.ts): vierte Bahn-Disziplin, ueber
// dasselbe Chassis wie die anderen drei -- `BAHN_ART.spurt.jeSeite` ist jetzt 6 (vorher 4,
// das war der Feldgroessen-Fehler), die Referenz unten wurde GEGEN DEN REPARIERTEN MOTOR neu
// gezogen (`scripts/ziehe-buehne-pps-referenz.ts spurt`).
import spurtPpsReferenzJson from "@/data/generated/spurt-pps-referenz.json";
// FOOTBALL-VORARBEIT (15.09.): eigene PPS-Referenz gezogen (`scripts/ziehe-football-pps-
// referenz.ts`, direktes Basketball-/Gewichtheben-Analogon: bestehendes Feldspiel-Chassis, keine
// eigene Rolle mit eigener Wertformel wie Hockeys Torwart, s. Skript-Kopfkommentar) -- ACHSE 1
// (Rangtreue) war zum Zeitpunkt dieser Referenz-Ziehung bestanden (rho je Spiel 0,813, Korridor-
// Refit Runde 2, 14.09.), ist es NACH PR #934 (Footballs vereinheitlichte Gewichtsquelle) aber
// NICHT mehr (rho 0,722) -- Football bleibt deshalb bewusst AUSSERHALB von
// `ARENA_RESOLVED_DISCIPLINE_IDS`, s. dortiger Kommentar fuer die volle Herleitung.
import footballPpsReferenzJson from "@/data/generated/football-pps-referenz.json";
// CLIMBING-KALIBRIERUNG (16.09., docs/design/climbing-kalibrierung-16-09.md): fuenfte und
// letzte Bahn-Disziplin, ueber dasselbe Chassis wie Staffel/Takeshi's Castle/Time-Trial/Spurt.
// War bewusst NICHT angeschlossen (rho 0,782 je Spiel kaderfest, unter der 0,80-Schranke) --
// eine eigene Rezeptkalibrierung (BAHN_ART.climbing.rezept.STEHEN, public/mockups/
// battle-mode.engine.js) hebt sie auf 0,834, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`
// unten fuer die volle Herleitung.
import climbingPpsReferenzJson from "@/data/generated/climbing-pps-referenz.json";
// I-SPY (27.10., Task #197): gezogen von scripts/ziehe-buehne-pps-referenz.ts i-spy gegen das
// live-save-Abbild vom 27.10., NACH der Kalibrierrunde 3 (32 Ticks, Tresor 45) — die Referenz
// gehoert zu genau diesem Motorstand, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`.
import iSpyPpsReferenzJson from "@/data/generated/i-spy-pps-referenz.json";
// TDM (TDM-Gefecht-Verdrahtung 11.11.): gezogen von scripts/ziehe-buehne-pps-referenz.ts tdm
// (Chassis "kampf", s. ARENA_KAMPF_DISCIPLINE_IDS/spieleTdmGefecht) gegen das live-save-Abbild
// vom 10.11. -- derselbe rohe Boxscore-Wert, den die Liga ab jetzt tatsaechlich bucht
// (g.kaempfer[].wert aus tdmGefecht()), nicht mehr ein Mass der alten PPS-Duell-Bruecke.
import tdmPpsReferenzJson from "@/data/generated/tdm-pps-referenz.json";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { ppAusKurveSkaliert, ppSkalaModus, type PpSkalaModus } from "@/lib/resolve/pp-skala";
import { ppTagesankerFuer, ppVorTagesanker, verteilePpNachTagesanker } from "@/lib/resolve/pp-tagesanker";

/**
 * ARENA_RESOLVED_DISCIPLINE_IDS lebt seit A3 (docs/pm-briefings/projektmanager-plan-kampfmodell-
 * umsetzung-20-09.md §3.2) in `lib/battle/arena-resolved-disciplines.ts` — eigene, importfreie
 * Datei, damit `FoundationBattleArenaHost.tsx` ("use client") sie importieren kann, OHNE diese
 * Datei (und damit `arena-headless-runner.ts`s Playwright-/`node:fs`-Importe) in den Client-
 * Bundle zu ziehen. Re-Export hier, damit bestehende Importe von hier unveraendert weiterlaufen.
 * Die volle Herleitung (welche Disziplin warum drin/draussen ist) steht dort, nicht mehr hier.
 */
export {
  ARENA_RESOLVED_DISCIPLINE_IDS,
  ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS,
} from "@/lib/battle/arena-resolved-disciplines";

/**
 * QUERPRUEFUNG (Review-Fund PR #776, erweitert in Produktivierungswelle 1): jede Buehnen-
 * Chassis-Menge (Heben/Duell/Auftritt, alle drei in `arena-headless-runner.ts`) ist eine
 * TEILMENGE von `ARENA_RESOLVED_DISCIPLINE_IDS` (hier) -- ein Chassis ist nur fuer eine
 * Disziplin relevant, die ueberhaupt arena-simuliert wird. Ohne diese Pruefung wuerde eine
 * kuenftige Disziplin, die nur in EINER der beiden Mengen landet (Copy-Paste-Fehler beim
 * Hinzufuegen), STILL auf den falschen Chassis-Dispatch fallen: fehlt sie in
 * `ARENA_RESOLVED_DISCIPLINE_IDS`, wird sie nie arena-aufgeloest (der Fehler bliebe unbemerkt,
 * bis jemand fragt, warum die Disziplin nicht ankommt); fehlt sie umgekehrt in ihrer Chassis-
 * Menge, wuerde `runArenaFixtures()` faelschlich `spieleFeldspiel()` aufrufen und mit der (in
 * `arena-headless-runner.ts` korrigierten) Fehlermeldung "lieferte null" scheitern -- verwirrend
 * statt klar. Wirft SOFORT beim Modul-Laden (Fail-Fast), nicht erst beim ersten betroffenen
 * Spieltag-Resolve.
 */
for (const [mengenName, menge] of [
  ["ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS", ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS],
  ["ARENA_BUEHNE_DUELL_DISCIPLINE_IDS", ARENA_BUEHNE_DUELL_DISCIPLINE_IDS],
  ["ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS", ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS],
  ["ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS", ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS],
  ["ARENA_BAHN_DISCIPLINE_IDS", ARENA_BAHN_DISCIPLINE_IDS],
] as const) {
  for (const disziplinId of menge) {
    // Seit der PPS-Duell-Bruecke (16.10.) gegen die ANGESCHLOSSENE Menge: eine Chassis-Disziplin,
    // die die Abnahme (noch) nicht besteht, bleibt angeschlossen und wird nur nicht gewertet.
    if (!ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS.has(disziplinId)) {
      throw new Error(
        `battle-mode-arena-team-points: "${disziplinId}" steht in ${mengenName} ` +
          "(arena-headless-runner.ts), aber NICHT in ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS -- jede Buehnen-" +
          "Chassis-Disziplin muss auch arena-aufgeloest sein, sonst faellt der Chassis-Dispatch still " +
          "auf den falschen Pfad.",
      );
    }
  }
}

/** Chris' Vorgabe vom 30.08., "das ist gesetzt" — s. Plan Abschnitt 5.1. */
export const ARENA_TEAM_POINTS = {
  win: 2,
  draw: 1,
  loss: 0,
} as const;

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
type ArenaImpactKonfig = {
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
  max: number;
  anteilMitte: number;
  katalogStandardgroesse: number;
};

const ARENA_IMPACT_KONFIG_JE_DISZIPLIN: ReadonlyMap<string, ArenaImpactKonfig> = new Map([
  [
    "basketball",
    {
      referenzFeldgroessen: BASKETBALL_PPS_REFERENZ_FELDGROESSEN,
      max: BASKETBALL_INDIVIDUAL_PPS_MAX,
      anteilMitte: BASKETBALL_PPS_ANTEIL_MITTE,
      katalogStandardgroesse: 6,
    },
  ],
  [
    "gewichtheben",
    {
      referenzFeldgroessen: GEWICHTHEBEN_PPS_REFERENZ_FELDGROESSEN,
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
function loeseArenaImpactKonfigAuf(disciplineId: string): ArenaImpactKonfig {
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
  /** Hockey-Torwart-Regel des Spieltags (`hockeyTorwartFuer`): "alt" liest die alten Torwart-Zeilen. */
  torwartRegel: "alt" | "neu" = "neu",
): { referenz: ArenaPpsReferenzFeldgroesse; feldgroesseGenutzt: number } {
  const konfig = loeseArenaImpactKonfigAuf(disciplineId);
  // TORWART-EIGENE REFERENZ (Hockey-Produktivierung, s. `ArenaImpactKonfig.
  // referenzFeldgroessenTorwart`-Kommentar): faellt fuer eine Disziplin ohne eigene
  // Torwart-Referenz (Basketball, Gewichtheben) defensiv auf die Feldspieler-Referenz zurueck.
  const torwartKarte =
    torwartRegel === "alt"
      ? (konfig.referenzFeldgroessenTorwartAlt ?? konfig.referenzFeldgroessenTorwart)
      : konfig.referenzFeldgroessenTorwart;
  const referenzFeldgroessen =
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

const LEAGUE_TIERS: readonly LeagueTier[] = ["liga1", "liga2"];

/**
 * ENTSCHEIDUNG ZU `opponentTeamId`/`outcome` (WEG B, N-Team-Infrastruktur-Audit 13.09., Abschnitt 7
 * Punkt 4 — dort als Frage fuer eine kuenftige N-Team-Disziplin wie Staffel gestellt: "muesste
 * `opponentTeamId`/`outcome` entweder weglassen oder pluralisieren"). GEPRUEFT UND BEWUSST
 * UNVERAENDERT GELASSEN: dieser Typ beschreibt das Ergebnis EINES Teams in EINEM Zwei-Team-Duell,
 * und das bleibt fuer WEG B in JEDER Disziplin wahr, auch wenn D1 und D2 desselben Spieltags jetzt
 * BEIDE arena-aufgeloest laufen koennen -- es entstehen dadurch ZWEI unabhaengige Zwei-Team-Duelle
 * (eins je Disziplin), kein Vierer-/N-Team-Event. Singular bleibt also korrekt. Was WIRKLICH
 * disziplin-bewusst werden musste, ist eine Ebene HOEHER: der BEHAELTER, der diese Overrides haelt
 * (`LegacyResolvePreviewOptions.arenaTeamPointsByDisciplineId`, lib/lineups/legacy-lineup-types.ts)
 * ist jetzt disciplineId -> teamId -> `ArenaTeamPointsOverride` statt einer flachen teamId-Map --
 * DORT liegt die Pluralisierung, nicht hier. Die Frage aus Abschnitt 7 bleibt fuer eine ECHTE
 * N-Team-Disziplin (Staffel als Vierergruppe, nicht Teil dieser PR) weiterhin offen.
 */
export type ArenaTeamPointsOverride = {
  teamPoints: number;
  arenaMatchSeed: string;
  opponentTeamId: string;
  /** Punktestand [dieses Team, Gegner] — fuer Anzeige/Tie-Breaking, NICHT fuer die Punktevergabe selbst. */
  seiten: [number, number];
  outcome: "win" | "draw" | "loss";
  /**
   * "SPIEL DES TAGES" (Task #31 Paket 1, docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 2.1,
   * Klasse A): direktes Passthrough von `ArenaFixtureResult.momente` -- IDENTISCH fuer beide
   * Overrides eines Fixtures (Heim UND Gast teilen sich dasselbe Duell, `teamId` je Moment ist
   * bereits aufgeloest, s. dort), kein Side-Mapping noetig. `undefined` fuer jedes Nicht-Feldspiel-
   * Chassis (Gewichtheben, Buehne, Bahn) -- unveraendertes Verhalten dort.
   */
  momente?: ArenaMomentEintrag[];
  /** ANZEIGE-ZAHL (21.11.): Zeitsumme bzw. besiegte Gegner, aus Sicht DIESES Teams `[dieses Team, Gegner]`. */
  anzeige?: ErgebnisAnzeigeZahl;
};

/**
 * Deterministischer Seed pro Duell — Plan (Abschnitt 3.3c) plus `disciplineId` (WEG B,
 * N-Team-Infrastruktur-Audit 13.09., Chris' Entscheidung 15.09.). `runArenaFixtures()` haelt
 * Text-Seeds via FNV-1a-Hash selbst in eine Zahl um (s. PR6), diese Funktion muss also NICHT
 * selbst hashen.
 *
 * `disciplineId` GEHOERT SEIT WEG B ZWINGEND IN DEN SEED (nicht optional, kein Default): solange
 * an einem Spieltag hoechstens EINE Disziplin arena-aufgeloest lief, gab es fuer eine Team-Paarung
 * ohnehin nur einen Aufruf, ein fehlendes Disziplin-Feld im Seed blieb also folgenlos. Sobald D1
 * UND D2 desselben Spieltags beide arena-aufgeloest sind, laufen ZWEI `runArenaFixtures()`-Aufrufe
 * fuer DIESELBE Team-Paarung (gleiche saveId/seasonId/matchdayId/home/away) -- ohne `disciplineId`
 * im Seed haetten beide Aufrufe DENSELBEN Textseed und damit (FNV-1a haesht denselben String immer
 * auf dieselbe Zahl) DENSELBEN numerischen PRNG-Startwert fuer zwei voellig verschiedene Motoren.
 * Das waere kein Absturz und keine falsche Punktzahl, sondern eine STILLE, bis jetzt unerreichbare
 * Korrelation zwischen den beiden Duellergebnissen desselben Spieltags (z.B. ein etwaiger, in den
 * ersten PRNG-Ziehungen liegender Heimvorteil-Bias haette beide Disziplinen gleich getroffen,
 * statt unabhaengig zu streuen) -- eine Invariante, die vor WEG B nirgends dokumentiert war, weil
 * sie nie zwei gleichzeitige Arena-Laeufe fuer dieselbe Paarung gab. Mit `disciplineId` im Seed
 * sind die beiden Laeufe wieder unabhaengig, exakt wie zwei verschiedene Team-Paarungen es heute
 * schon sind.
 *
 * A3-NACHTRAG (docs/pm-briefings/opus-synthese-echtzeit-vs-rundenbasiert-19-09.md 5.3): die
 * Implementierung selbst wohnt seitdem in `lib/battle/arena-seed.ts` -- byte-identisch hierher
 * verschoben, nicht neu geschrieben -- und wird von hier re-exportiert, damit bestehende Importe
 * (`@/lib/resolve/battle-mode-arena-team-points`, z.B. in dieser Datei unten und in
 * `tests/battle-mode-arena-team-points.test.ts`) unveraendert weiterlaufen. Grund fuer die
 * Verschiebung: `FoundationBattleArenaHost.tsx` (Client-Bundle) braucht denselben Seed-String-Bau
 * wie `runBattleModeArenaMatchday()` unten, darf dafuer aber nicht die ~15 PPS-Referenz-JSON-
 * Importe dieser Datei mitziehen, die der Client dafuer nicht braucht -- EINE Funktion, mehrere
 * Aufrufer, s. dortiger Kommentar.
 */
export { buildArenaMatchSeed };

/**
 * Reine, synchrone Umrechnung: aus dem Punktestand EINES Arena-Duells (`ArenaFixtureResult.seiten`)
 * werden die Team-Punkte fuer BEIDE Seiten nach Chris' 2/1/0-Modell. Kein Rang, keine Sortierung —
 * pro Duell unabhaengig von jedem anderen Duell des Spieltags.
 */
export function arenaTeamPointsForFixture(seiten: readonly [number, number]): [number, number] {
  const [heim, gast] = seiten;
  if (heim === gast) return [ARENA_TEAM_POINTS.draw, ARENA_TEAM_POINTS.draw];
  return heim > gast ? [ARENA_TEAM_POINTS.win, ARENA_TEAM_POINTS.loss] : [ARENA_TEAM_POINTS.loss, ARENA_TEAM_POINTS.win];
}

/**
 * GESAMT-KG-TIEBREAK (Fable-Empfehlung 9.1, docs/design/gewichtheben-gameplay-fertig.md
 * Abschnitt 4, umgesetzt in der Gewichtheben-Produktivierung S6): bei einem Duellgleichstand
 * (z.B. 3:3 der sechs Gewichtheben-Zweikaempfe) entscheidet NICHT mehr automatisch ein
 * Unentschieden, sondern die kumulierte Zweikampf-Kilogrammsumme beider Seiten
 * (`ArenaFixtureResult.gesamtKg`, geliefert von `spieleBuehneHeben()` im Motor).
 *
 * NUR RELEVANT, WENN `gesamtKg` GESETZT IST — also ausschliesslich fuer das Buehnen-Duell-
 * Chassis (aktuell Gewichtheben, s. `ARENA_BUEHNE_HEBEN_DISCIPLINE_IDS` in
 * `arena-headless-runner.ts`). Fuer jede andere Disziplin (Basketball: `gesamtKg` `undefined`)
 * delegiert diese Funktion unveraendert an `arenaTeamPointsForFixture()` — ein Punktegleichstand
 * bleibt dort ein echtes Unentschieden, exakt wie vor dieser Aenderung.
 *
 * Ein exakter Gleichstand AUCH bei der Kilogrammsumme ist mit echten kg-Werten praktisch
 * ausgeschlossen (Sinclair-normierte Fliesskommazahlen aus sechs unabhaengigen Zweikaempfen je
 * Seite), bleibt defensiv aber ein echtes Unentschieden statt eine willkuerliche Seite zu waehlen.
 */
export function arenaTeamPointsForFixtureMitTiebreak(
  result: Pick<ArenaFixtureResult, "seiten" | "gesamtKg">,
): [number, number] {
  const [heim, gast] = result.seiten;
  if (heim !== gast || !result.gesamtKg) {
    return arenaTeamPointsForFixture(result.seiten);
  }
  const [heimKg, gastKg] = result.gesamtKg;
  if (heimKg === gastKg) return [ARENA_TEAM_POINTS.draw, ARENA_TEAM_POINTS.draw];
  return heimKg > gastKg ? [ARENA_TEAM_POINTS.win, ARENA_TEAM_POINTS.loss] : [ARENA_TEAM_POINTS.loss, ARENA_TEAM_POINTS.win];
}

/**
 * Baut aus bereits gelaufenen Arena-Fixture-Ergebnissen (s. `runArenaFixtures()`) die Team-Punkte-
 * Overrides je teamId. Rein, synchron, ohne Playwright/Browser — dafuer in den meisten Tests
 * gedacht (s. Testing-Lektion PR6: Chromium ist in `full-test-suite` nicht installiert).
 *
 * NUTZT `arenaTeamPointsForFixtureMitTiebreak()`, NICHT `arenaTeamPointsForFixture()` direkt (s.
 * dort) — fuer Basketball (kein `gesamtKg`) identisches Verhalten wie vor der Gewichtheben-
 * Produktivierung.
 */
export function computeArenaTeamPointsFromFixtureResults(
  fixtureResults: readonly ArenaFixtureResult[],
  seedByFixtureKey: ReadonlyMap<string, string>,
): Map<string, ArenaTeamPointsOverride> {
  const overridesByTeamId = new Map<string, ArenaTeamPointsOverride>();
  for (const result of fixtureResults) {
    const [heimPunkte, gastPunkte] = arenaTeamPointsForFixtureMitTiebreak(result);
    const seed = seedByFixtureKey.get(`${result.homeTeamId}::${result.awayTeamId}`) ?? "";
    const heimOutcome: ArenaTeamPointsOverride["outcome"] =
      heimPunkte === gastPunkte ? "draw" : heimPunkte > gastPunkte ? "win" : "loss";
    const gastOutcome: ArenaTeamPointsOverride["outcome"] =
      heimOutcome === "draw" ? "draw" : heimOutcome === "win" ? "loss" : "win";
    overridesByTeamId.set(result.homeTeamId, {
      teamPoints: heimPunkte,
      arenaMatchSeed: seed,
      opponentTeamId: result.awayTeamId,
      seiten: result.seiten,
      outcome: heimOutcome,
      ...(result.momente ? { momente: result.momente } : {}),
      ...(result.anzeige ? { anzeige: result.anzeige } : {}),
    });
    overridesByTeamId.set(result.awayTeamId, {
      teamPoints: gastPunkte,
      arenaMatchSeed: seed,
      opponentTeamId: result.homeTeamId,
      seiten: [result.seiten[1], result.seiten[0]],
      outcome: gastOutcome,
      ...(result.momente ? { momente: result.momente } : {}),
      ...(result.anzeige
        ? { anzeige: { art: result.anzeige.art, werte: [result.anzeige.werte[1], result.anzeige.werte[0]] as [number, number] } }
        : {}),
    });
  }
  return overridesByTeamId;
}

/** Die 8 Fixtures einer Liga an einem Spieltag — aus dem bereits gebauten Spielplan, nicht neu erzeugt. */
export function findLeagueFixturesForMatchday(
  gameState: Pick<GameState, "seasonState">,
  tier: LeagueTier,
  matchdayId: string,
): Fixture[] {
  return (gameState.seasonState.schedule ?? []).filter(
    (fixture) => fixture.leagueTier === tier && fixture.matchdayId === matchdayId,
  );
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
 * BOXSCORE-AN-PPS, KERNFUNKTION — V2 (docs/design/pps-skalierung-opus.md,
 * docs/design/pps-skalierung-umsetzung.md): aus ALLEN Boxscore-Ergebnissen EINES Spieltags
 * (typischerweise beide Liga-Stufen zusammen, s. `runBattleModeArenaMatchday()`) individuelle
 * Spieler-PPs nach der Impact-Kurve (`ppsAusBasketballImpact()`) gegen eine FESTE Referenz —
 * NICHT mehr gegen einen Perzentil-Pool des aktuellen Spieltags (V1, entfernt). Rein, synchron,
 * ohne Playwright — nimmt bereits gelaufene `ArenaFixtureResult`s entgegen, genau wie
 * `computeArenaTeamPointsFromFixtureResults()` daneben.
 *
 * `playerCount` ist die fuer DIESEN Spieltag gewuerfelte Feldgroesse dieser Disziplin (s.
 * `resolveArenaFieldSizeForMatchday()` unten) — `null`, wenn sie nicht ermittelbar war;
 * `resolveArenaPpsReferenz()` faellt dafuer robust auf die naechstgelegene gezogene Feldgroesse
 * zurueck, wirft also nie.
 *
 * NUR Boxscore-Eintraege mit eindeutig zugeordneter `playerId` (s. `arena-headless-runner.ts`)
 * bekommen einen Eintrag im Ergebnis — ein Spieler, dessen Name in seinem Duell nicht eindeutig
 * war, bleibt hier schlicht unerwaehnt; der Aufrufer (`legacy-matchday-resolve-engine.ts`) faellt
 * fuer GENAU DIESEN Spieler auf den alten PPS-Pfad zurueck, ohne dass es andere Spieler seines
 * Teams beruehrt. Anders als beim V1-Perzentil braucht diese Funktion keinen Pool mehr — jeder
 * Spieler haengt nur noch von seinem eigenen Boxscore-Wert und der Feldgroesse ab, nicht mehr vom
 * Rest des Spieltags.
 *
 * `disciplineId` (Gewichtheben-Produktivierung, S6) waehlt Referenz UND Kurvenregler — Default
 * `"basketball"` fuer Rueckwaertskompatibilitaet mit Aufrufern von vor dieser Aenderung.
 */
export function computeIndividualBoxscorePpsFromFixtureResults(
  fixtureResults: readonly ArenaFixtureResult[],
  playerCount: number | null,
  disciplineId: string = "basketball",
  /** PP-Skala dieser Saison (`ppSkalaModus(gameState)`, lib/resolve/pp-skala.ts); "aus" = Kurve bis 5,5. */
  ppSkala: PpSkalaModus = "aus",
  /** Regel dieses Spieltags (Hockey-Torwart bzw. Basketball-Puste); "alt" -> alte Torwart-Referenz bzw. alte Anker (gezeigt = gebucht). */
  regel: "alt" | "neu" | "defense" = "neu",
  /** PP-Tagesanker dieses Spieltags (`ppTagesankerFuer(gameState, matchdayId)`, Saison-Stempel): ungedeckelt rechnen, dann ueber alle Spieler verteilen. */
  tagesanker: boolean = false,
  /** Nur mit Tagesanker: bekommt die C2-PP vor dem Anker (E1 liest sie, nicht die gebuchten PP). */
  vorAnkerAus?: { ppVorAnker?: Map<string, number> },
): Map<string, number> {
  // Die PPS-Referenz kennt nur alt/neu (Basketball "defense" teilt die Referenz, nur die C2-Anker unterscheiden sich).
  const refRegel: "alt" | "neu" = regel === "alt" ? "alt" : "neu";
  const { referenz: feldReferenz } = resolveArenaPpsReferenz(disciplineId, playerCount, "feld", refRegel);
  // TORWART-EIGENE REFERENZ (Hockey-Produktivierung): nur aufgeloest, wenn irgendein Eintrag sie
  // ueberhaupt braucht (s. Schleife unten) -- `resolveArenaPpsReferenz()` faellt fuer Basketball/
  // Gewichtheben ohnehin auf `feldReferenz` zurueck, ein zweiter Aufruf hier waere fuer die beiden
  // schlicht verschwendet, nicht falsch.
  let torwartReferenz: ArenaPpsReferenzFeldgroesse | null = null;
  const konfig = loeseArenaImpactKonfigAuf(disciplineId);
  const ppsByPlayerId = new Map<string, number>();
  // PP-TAGESANKER (scharf 22.11., lib/resolve/pp-tagesanker.ts): ungedeckelt rechnen und danach ueber ALLE
  // Spieler beider Ligen dieses Spieltags verteilen. Ohne Stempel = bit-identisch zu vorher.
  for (const result of fixtureResults) {
    for (const eintrag of result.boxscore) {
      if (eintrag.playerId === null) continue;
      if (ppSkala !== "aus") {
        // PP-SKALA C2 (docs/design/pp-skala-18-11.md): dieselbe Kurve ohne alten Deckel, Zwei-Anker je
        // Disziplin und Feldgroesse, neuer Deckel 5. Bei "aus" (alte Saison) wird dieser Zweig nie betreten.
        const referenz = eintrag.torwart
          ? (torwartReferenz ??= resolveArenaPpsReferenz(disciplineId, playerCount, "torwart", refRegel).referenz)
          : feldReferenz;
        ppsByPlayerId.set(
          eintrag.playerId,
          ppAusKurveSkaliert({
            disciplineId,
            wert: eintrag.wert,
            referenz: { p50: referenz.iMittel, p995: referenz.iKrass },
            max: konfig.max,
            anteilMitte: konfig.anteilMitte,
            zuschlag: eintrag.torwart ? 0 : ppsAusStationsduellen(disciplineId, eintrag.duelle),
            modus: ppSkala,
            playerCount,
            // Hockey-Spieltag mit der alten Torwart-Regel: die alten Anker (`hockeyAlt`), gezeigt = gebucht. Basketball: "neu" (Puste ohne
            // Defense, 28.11.) -> `basketballDefenseAlt`, "alt" -> `basketballPusteAlt`, "defense" -> `basketball`.
            variante:
              disciplineId === "hockey" && regel === "alt"
                ? "torwartAlt"
                : disciplineId === "basketball" && regel === "neu"
                  ? "defenseAlt"
                  : disciplineId === "basketball" && regel === "alt"
                  ? "pusteAlt"
                  : disciplineId === "breaking" && regel === "alt"
                    ? "gauntletAlt"
                    : undefined,
            ...(tagesanker && ppSkala === "an" ? { deckel: false } : {}),
          }),
        );
        continue;
      }
      if (eintrag.torwart) {
        torwartReferenz ??= resolveArenaPpsReferenz(disciplineId, playerCount, "torwart", refRegel).referenz;
        ppsByPlayerId.set(eintrag.playerId, ppsAusArenaImpact(eintrag.wert, torwartReferenz, konfig.max, konfig.anteilMitte));
      } else {
        // + STATIONSDUELL-BONUS (nur Spurt, sonst 0): reine Spieler-Nebenspur, s. `ppsAusStationsduellen()`.
        // Ohne Bonus bleibt der Wert bit-identisch zum Vorherstand (kein zweites Runden).
        const basisPps = ppsAusArenaImpact(eintrag.wert, feldReferenz, konfig.max, konfig.anteilMitte);
        const duellPps = ppsAusStationsduellen(disciplineId, eintrag.duelle);
        ppsByPlayerId.set(eintrag.playerId, duellPps > 0 ? roundPps(basisPps + duellPps) : basisPps);
      }
    }
  }
  if (tagesanker && ppSkala === "an") {
    if (vorAnkerAus) vorAnkerAus.ppVorAnker = ppVorTagesanker(ppsByPlayerId);
    return verteilePpNachTagesanker(ppsByPlayerId);
  }
  return ppsByPlayerId;
}

/**
 * Die fuer DIESEN Spieltag gewuerfelte Feldgroesse EINER Disziplin (`playerCount` 2..6), fuer die
 * Impact-Kurven-Referenz — ANDERS als `resolveDisciplinePlayerCount()` (`rank-to-points.ts`) OHNE
 * vorher wissen zu muessen, ob diese Disziplin an diesem Spieltag `d1` oder `d2` ist: geprueft
 * werden BEIDE Slots des Spielplan-Eintrags, der erste mit passender `disciplineId` gewinnt.
 * `resolveDisciplinePlayerCount()` selbst waere hier riskant gewesen — bei falsch geratener Seite
 * faellt es NICHT auf den jeweils anderen Slot zurueck, sondern direkt auf den Katalogwert, und
 * wuerde damit einen echten, vom Katalog abweichenden Spielplan-Wert (nachgemessen real
 * vorkommend, s. `Discipline.playerCount`-Kommentar in `olyDataTypes.ts`) stillschweigend
 * ignorieren.
 *
 * GENERISCH JE DISZIPLIN (Gewichtheben-Produktivierung, S6) — `resolveBasketballFieldSizeForMatchday()`
 * darunter bleibt als unveraenderter Wrapper erhalten.
 */
export function resolveArenaFieldSizeForMatchday(
  gameState: Pick<GameState, "disciplines" | "seasonState">,
  matchdayId: string | null,
  disciplineId: string,
): number | null {
  const scheduleRow = (gameState.seasonState.disciplineSchedule ?? []).find((entry) => entry.matchdayId === matchdayId);
  const slot = [scheduleRow?.discipline1, scheduleRow?.discipline2].find(
    (kandidat) => kandidat?.disciplineId === disciplineId,
  );
  if (slot && typeof slot.playerCount === "number" && Number.isFinite(slot.playerCount)) {
    return slot.playerCount;
  }
  const discipline = gameState.disciplines.find((entry) => entry.id === disciplineId);
  return typeof discipline?.playerCount === "number" && Number.isFinite(discipline.playerCount)
    ? discipline.playerCount
    : null;
}

/** BASKETBALL-WRAPPER, unveraendertes Verhalten: `resolveArenaFieldSizeForMatchday()` fuer "basketball". */
export function resolveBasketballFieldSizeForMatchday(
  gameState: Pick<GameState, "disciplines" | "seasonState">,
  matchdayId: string | null,
): number | null {
  return resolveArenaFieldSizeForMatchday(gameState, matchdayId, "basketball");
}

export type RunBattleModeArenaMatchdayInput = {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  /**
   * Welche arena-aufgeloeste Disziplin (Mitglied von `ARENA_RESOLVED_DISCIPLINE_IDS`) dieser Lauf
   * simuliert. Weggelassen -> `"basketball"` — NUR Rueckwaertskompatibilitaet mit Aufrufern/Tests
   * von vor der Gewichtheben-Produktivierung (PR7, als es nur Basketball gab), KEIN Sonderfall
   * fuer eine zweite Disziplin. Der produktive Aufrufer (`arena-matchday-resolve-service.ts`,
   * `determineArenaDisciplineContexts()`) ermittelt diesen Wert seit dieser Aenderung SELBST ueber
   * `ARENA_RESOLVED_DISCIPLINE_IDS`-Mengen-Zugehoerigkeit der an diesem Spieltag gespielten
   * d1/d2-Disziplinen und reicht ihn IMMER explizit durch.
   */
  disciplineId?: string;
  /** Injektionspunkt fuer Tests — Default ist der echte, Playwright-gestuetzte Runner. */
  runArenaFixturesImpl?: typeof runArenaFixtures;
  runArenaFixturesOptions?: RunArenaFixturesOptions;
  /**
   * MUTATOR ORGANISCH (29.09., lib/battle/battle-mutator-organisch.ts): der Spieltagswurf dieser
   * Disziplin-Seite, der als Attributbonus in die Simulation geht. Der produktive Aufrufer
   * (`arena-matchday-resolve-service.ts`) berechnet ihn aus DENSELBEN geladenen Contexts, aus denen
   * spaeter der Resolve wuerfelt, und reicht ihn explizit durch. Weggelassen -> aus dem Spielplan
   * dieses Spieltags abgeleitet (`resolveMutatorTraitsFromSchedule()`); `null` -> ausdruecklich
   * kein Mutator.
   */
  matchdayMutatorTraits?: readonly string[] | null;
  /**
   * OPUS-REVIEW PR #1290: `false` erzwingt fuer DIESEN Aufruf die alte sequenzielle Liga-Stufen-
   * Reihenfolge (ein Browser zur Zeit), unabhaengig von ENV und RAM-Guard. Der Vorlauf-Service setzt
   * das fuer die automatische WIEDERHOLUNG nach einem Ausfall -- ist Versuch 1 mit zwei Browsern
   * abgestuerzt (z. B. Speicherdruck), soll Versuch 2 nicht dieselbe Spitzenlast noch einmal
   * fahren. Weggelassen/`true` -> `entscheideArenaTierParallel()` entscheidet (ENV + RAM-Guard);
   * `true` kann weder den Notschalter noch den RAM-Guard uebersteuern.
   */
  tierParallel?: boolean;
};

/**
 * Rueckfall fuer `RunBattleModeArenaMatchdayInput.matchdayMutatorTraits`: derselbe Wurf, den der
 * Resolve fuer diese Disziplin sieht (`buildMatchdayMutatorTraitsBySide()` mit d1/d2 des
 * Spieltags), hier aus dem Spielplan-Eintrag statt aus einem geladenen Context gelesen. `[]`, wenn
 * die Disziplin an diesem Spieltag in keinem Slot steht.
 */
export function resolveMutatorTraitsFromSchedule(input: {
  gameState: Pick<GameState, "seasonState">;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
}): string[] {
  const row = (input.gameState.seasonState.disciplineSchedule ?? []).find(
    (entry) => entry.matchdayId === input.matchdayId && (!entry.seasonId || entry.seasonId === input.seasonId),
  );
  return (
    resolveMatchdayMutatorTraitsForDiscipline({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      d1DisciplineId: row?.discipline1?.disciplineId ?? null,
      d2DisciplineId: row?.discipline2?.disciplineId ?? null,
      disciplineId: input.disciplineId,
    }) ?? []
  );
}

export type RunBattleModeArenaMatchdayResult = {
  overridesByTeamId: Map<string, ArenaTeamPointsOverride>;
  /**
   * BOXSCORE-AN-PPS (V2, Impact-Kurve): individuelle Spieler-PPs (playerId -> PPs), ueber BEIDE
   * Liga-Stufen dieses Spieltags EINMAL gemeinsam berechnet (s. Dateikopf-Kommentar) — die
   * gemeinsame Berechnung ist reine Bequemlichkeit, keine Referenz-Pool-Notwendigkeit mehr wie
   * bei V1: jeder Spieler haengt nur noch von seinem eigenen Boxscore-Wert und der Feldgroesse ab.
   * Leer, wenn kein einziges Duell einen eindeutig zuordenbaren Boxscore geliefert hat.
   */
  individualBoxscorePpsByPlayerId: Map<string, number>;
  /** Nur mit Tagesanker: C2-PP VOR dem Anker (gedeckelt wie kalibriert), ausschliesslich fuer E1. */
  individualBoxscorePpsVorAnkerByPlayerId?: Map<string, number>;
  warnings: string[];
};

/**
 * DER ASYNCHRONE ORCHESTRATOR (Plan Abschnitt 3.3c/3.4): fuer JEDE Liga mit Fixtures an diesem
 * Spieltag ein Batch-Aufruf von `runArenaFixtures()` (8 Fixtures in EINEM Aufruf, nicht 8 einzelne
 * — Batching ist bereits in PR6 eingebaut), danach Umrechnung in Team-Punkte nach dem 2/1/0-Modell
 * UND (BOXSCORE-AN-PPS) Sammlung ALLER Boxscore-Ergebnisse fuer die anschliessende Impact-Kurven-
 * Berechnung der individuellen PPs (V2, s. Dateikopf-Kommentar).
 *
 * Startet/schliesst pro Aufruf einen eigenen Chromium-Browser (on-demand, s. PR6/Plan 5.4) — bei
 * zwei Ligen SEIT DEM LATENZ-FIX 18.10. zwei Browser-Starts GLEICHZEITIG (`Promise.all` weiter
 * unten), nicht mehr nacheinander. Vorher begrenzte das den Speicherbedarf auf einen Browser zur
 * selben Zeit; der Root-Cause-Befund dieser Runde zeigt aber, dass der Browser selbst (und sein
 * `page.goto()`) nur einen kleinen Bruchteil der Laufzeit ausmacht — der Loewenanteil ist das
 * Neu-Einhaengen des Motors ZWISCHEN den Fixtures EINER Liga-Stufe (s. Kommentar an der
 * Aufrufstelle unten), und das profitiert vom Parallelisieren der zwei UNABHAENGIGEN Liga-Stufen.
 * `OLY_ARENA_TIER_PARALLEL=0` schaltet zurueck auf sequenziell (ein Browser zur Zeit).
 */
/**
 * NOTSCHALTER fuer den Latenz-Fix 18.10. (Promise.all ueber die Liga-Stufen, s. Dateikopf-
 * Kommentar an `runBattleModeArenaMatchday()`): `"0"`/`"false"` schaltet auf das alte sequenzielle
 * Verhalten zurueck, falls der echte CX23-Container die kurzzeitig ~2 GB Chrome-RSS (zwei Browser
 * gleichzeitig, gemessen ~1 GB je Prozess lokal) nicht mitmacht. Standard AN — s. Vorher/Nachher-
 * Messung im PR, die den Normalfall (4 GB RAM, 2 vCPU laut `deploy/hetzner/README.md`) abdeckt.
 */
export function resolveArenaTierParallelEnabled(): boolean {
  const raw = process.env.OLY_ARENA_TIER_PARALLEL?.trim().toLowerCase();
  return raw !== "0" && raw !== "false";
}

/**
 * RAM-GUARD (Opus-Review PR #1290): der Notschalter oben ist ein MANUELLES Netz -- er hilft erst,
 * nachdem jemand den OOM/Swap-Sturm bemerkt hat. Der CX23 hat 4 GB fuer Next-Server, LEC-App,
 * Caddy UND die Chromium-Prozesse; zwei Browser kosten lokal gemessen ~2 GB. Dieser Guard faellt
 * deshalb AUTOMATISCH auf seriell zurueck, wenn das Betriebssystem beim Start des Laufs weniger als
 * diese Menge als verfuegbar meldet (`os.freemem()` liest unter Linux `MemAvailable`, Node >= 20).
 * Standard 2048 MB (= zwei Browser a ~1 GB, die lokale Messung), per
 * `OLY_ARENA_TIER_PARALLEL_MIN_FREE_MB` einstellbar, sobald die echte CX23-Zahl (Plan 6.3) vorliegt;
 * `0` schaltet den Guard ab.
 */
export function resolveArenaTierParallelMindestFreiMb(): number {
  const raw = process.env.OLY_ARENA_TIER_PARALLEL_MIN_FREE_MB;
  const parsed = raw != null && raw.trim() !== "" ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 2048;
}

export type ArenaTierParallelEntscheidung = {
  parallel: boolean;
  grund: "parallel" | "nur_eine_stufe" | "aufrufer_seriell" | "notschalter" | "ram_guard";
  freiMb: number | null;
};

/**
 * EINE Stelle, die entscheidet, ob die Liga-Stufen eines Laufs gleichzeitig laufen. Exportiert fuer
 * Tests; `freiMbImpl` ist der Injektionspunkt fuer den RAM-Guard.
 */
export function entscheideArenaTierParallel(input: {
  anzahlStufen: number;
  tierParallel?: boolean;
  freiMbImpl?: () => number;
}): ArenaTierParallelEntscheidung {
  if (input.anzahlStufen < 2) return { parallel: false, grund: "nur_eine_stufe", freiMb: null };
  if (input.tierParallel === false) return { parallel: false, grund: "aufrufer_seriell", freiMb: null };
  if (!resolveArenaTierParallelEnabled()) return { parallel: false, grund: "notschalter", freiMb: null };
  const mindestFreiMb = resolveArenaTierParallelMindestFreiMb();
  if (mindestFreiMb <= 0) return { parallel: true, grund: "parallel", freiMb: null };
  const freiMb = Math.round((input.freiMbImpl ?? (() => freemem() / (1024 * 1024)))());
  if (freiMb < mindestFreiMb) return { parallel: false, grund: "ram_guard", freiMb };
  return { parallel: true, grund: "parallel", freiMb };
}

export async function runBattleModeArenaMatchday(
  input: RunBattleModeArenaMatchdayInput,
): Promise<RunBattleModeArenaMatchdayResult> {
  const { gameState, saveId, seasonId, matchdayId } = input;
  const disciplineId = input.disciplineId ?? "basketball";
  const runImpl = input.runArenaFixturesImpl ?? runArenaFixtures;
  const overridesByTeamId = new Map<string, ArenaTeamPointsOverride>();
  const alleFixtureErgebnisse: ArenaFixtureResult[] = [];
  const warnings: string[] = [];
  // MUTATOR ORGANISCH (29.09.): EIN Wurf fuer alle Fixtures dieser Disziplin (fuer alle 32 Teams
  // derselbe, s. rollMatchdayMutatorTraitsForSide).
  const mutatoren =
    input.matchdayMutatorTraits === undefined
      ? resolveMutatorTraitsFromSchedule({ gameState, saveId, seasonId, matchdayId, disciplineId })
      : [...(input.matchdayMutatorTraits ?? [])];
  // VERLETZUNG IM MOTOR (Chris, 18.11., docs/design/verletzung-regel-18-11.md Luecke D/B): der
  // Verletzungswurf dieses Spieltags faellt VOR dem Motorlauf — derselbe deterministische Wurf, den
  // Buchung, Vorschau und Arena-Eingabe-Hash (`berechneArenaEingabeHash`) sehen. Heute Verletzte
  // treten mit 50 % ihrer Eignung an, aus einem Vorspieltag Gesperrte gar nicht.
  const verletzungsstand =
    input.runArenaFixturesOptions?.verletzungsstand ?? ermittleArenaVerletzungsstand({ gameState, saveId, seasonId, matchdayId });
  const runOptions: RunArenaFixturesOptions = { ...input.runArenaFixturesOptions, mutatoren, verletzungsstand };

  // LIGA-STUFEN GLEICHZEITIG, NICHT MEHR NACHEINANDER (Latenz-Fix 18.10., Chris' Top-Prio-Meldung
  // "20 Minuten warten"): der ROOT-CAUSE-Befund dieser Runde (echter Chromium, instrumentiert,
  // `docs/design/arena-vorlauf-latenz-befund-18-10.md` Abschnitt 2) zeigt, dass weder der
  // Browser-Start (gemessen 130-470ms) noch `page.goto()` (gemessen 550-950ms) den Grossteil der
  // Zeit fressen, sondern das Neu-Einhaengen des 7,7-MB-Motors ZWISCHEN JEDEM Fixture
  // (`haengeMotorNeuEin()`, arena-headless-runner.ts) -- gemessen 520-900ms je Fixture, >85% der
  // Gesamtzeit einer Liga-Stufe. Das laesst sich NICHT risikofrei abschalten: der Host-Kommentar
  // `FoundationBattleArenaHost.tsx:450` haelt ausdruecklich fest, dass der Motor "zu viel mutablen
  // Zustand fuer ein In-place-Update" trage -- ein Entfernen des Neu-Einhaengens waere ein Griff in
  // 20 Disziplinen x 4 Chassis ohne Audit, genau die Art Risiko, die die rho/Pp-Abnahmen dieses
  // Projekts verbieten.
  //
  // Was SICH risikofrei parallelisieren laesst: die ZWEI Liga-Stufen selbst sind voneinander
  // unabhaengig (eigener Browser-Prozess, eigene Fixtures, eigene Saat) -- nichts, was eine der
  // beiden tut, kann die andere beeinflussen. Bisher liefen sie trotzdem NACHEINANDER (Kommentar
  // vorher: "bei zwei Ligen also zwei Browser-Starts nacheinander, nicht parallel"), nur um
  // hoechstens einen Browserprozess GLEICHZEITIG zu halten. Jetzt laufen sie als `Promise.all`
  // gleichzeitig -- das verdoppelt den Spitzen-RAM-Bedarf DIESES EINEN Vorlaufs (gemessen ~1 GB
  // Chrome-RSS je Browser, lokal) auf bis zu ~2 GB fuer seine Dauer, aendert aber NICHTS an der
  // Semaphor-Garantie "hoechstens ein ARENA-VORLAUF (oder Selbsttest) gleichzeitig projektweit"
  // (`arena-chromium-semaphor.ts`) -- die haelt weiterhin genau EINEN Aufrufer auf einmal draussen,
  // dieser eine Aufrufer darf jetzt nur INTERN zwei Browser statt einem nutzen. Cross-Save-Schutz
  // (Chris + Franky in getrennten Spielstaenden) UND die Selbsttest-Exklusivitaet
  // (`tests/arena-chromium-selftest.test.ts`) bleiben dadurch unangetastet.
  //
  // `OLY_ARENA_TIER_PARALLEL=0` schaltet auf das alte sequenzielle Verhalten zurueck (Notschalter,
  // falls der CX23 die ~2 GB Spitzenlast nicht mitmacht) -- Standard ist AN, s. Messung im PR.
  // Zusaetzlich (Opus-Review PR #1290) faellt `entscheideArenaTierParallel()` unten AUTOMATISCH
  // auf seriell zurueck, wenn zu wenig RAM frei ist oder der Aufrufer es verlangt (Wiederholung
  // nach einem Ausfall, s. `tierParallel`).

  const tierLaeufe = LEAGUE_TIERS.map((tier) => {
    const fixtures = findLeagueFixturesForMatchday(gameState, tier, matchdayId);
    if (fixtures.length === 0) return null;
    const seedByFixtureKey = new Map<string, string>();
    const fixtureInputs: ArenaFixtureInput[] = fixtures.map((fixture) => {
      const seed = buildArenaMatchSeed({
        saveId,
        seasonId,
        matchdayId,
        disciplineId,
        homeTeamId: fixture.homeTeamId,
        awayTeamId: fixture.awayTeamId,
      });
      seedByFixtureKey.set(`${fixture.homeTeamId}::${fixture.awayTeamId}`, seed);
      return { homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, seed, matchdayId };
    });
    return { tier, fixtures, seedByFixtureKey, fixtureInputs };
  }).filter((lauf): lauf is NonNullable<typeof lauf> => lauf !== null);

  const tierEntscheidung = entscheideArenaTierParallel({ anzahlStufen: tierLaeufe.length, tierParallel: input.tierParallel });
  if (tierEntscheidung.grund === "ram_guard") {
    console.warn(
      `[arena-matchday] ${disciplineId} an ${matchdayId}: nur ${tierEntscheidung.freiMb} MB frei (< ${resolveArenaTierParallelMindestFreiMb()} MB) -- Liga-Stufen laufen seriell statt parallel.`,
    );
  }
  const tierParallel = tierEntscheidung.parallel;

  const fuehreTierAus = async (lauf: NonNullable<(typeof tierLaeufe)[number]>) => {
    try {
      const fixtureResults = await runImpl(gameState, lauf.fixtureInputs, disciplineId, runOptions);
      return { lauf, fixtureResults, fehler: null as string | null };
    } catch (error) {
      return { lauf, fixtureResults: null, fehler: error instanceof Error ? error.message : String(error) };
    }
  };

  // Reihenfolge der ERGEBNISSE bleibt die FESTE Liga-Reihenfolge (`LEAGUE_TIERS`), unabhaengig
  // davon, welche Stufe im Parallel-Fall zuerst fertig wird -- Warnungen/Logs bleiben damit
  // deterministisch lesbar, wie vorher.
  const tierErgebnisse = tierParallel
    ? await Promise.all(tierLaeufe.map(fuehreTierAus))
    : await (async () => {
        const out: Awaited<ReturnType<typeof fuehreTierAus>>[] = [];
        for (const lauf of tierLaeufe) out.push(await fuehreTierAus(lauf));
        return out;
      })();

  for (const { lauf, fixtureResults, fehler } of tierErgebnisse) {
    if (fehler !== null || !fixtureResults) {
      warnings.push(`arena_matchday_league_failed:${lauf.tier}:${fehler}`);
      continue;
    }

    alleFixtureErgebnisse.push(...fixtureResults);

    const tierOverrides = computeArenaTeamPointsFromFixtureResults(fixtureResults, lauf.seedByFixtureKey);
    for (const [teamId, override] of tierOverrides) {
      overridesByTeamId.set(teamId, override);
    }

    const expectedTeamIds = new Set(lauf.fixtures.flatMap((fixture) => [fixture.homeTeamId, fixture.awayTeamId]));
    for (const teamId of expectedTeamIds) {
      if (!tierOverrides.has(teamId)) {
        warnings.push(`arena_matchday_missing_result:${lauf.tier}:${teamId}`);
      }
    }
  }

  // BOXSCORE-AN-PPS (V2, Impact-Kurve): EINMAL ueber alle bereits gelaufenen Liga-Stufen dieses
  // Spieltags, nicht pro Liga getrennt — die Referenz ist ohnehin je Feldgroesse fest, nicht vom
  // Spieltag abhaengig, aber EINE gemeinsame Sammlung bleibt einfacher als zwei getrennte Laeufe
  // derselben Funktion. `resolveArenaFieldSizeForMatchday()` kann `null` liefern (kein
  // Spielplan-Eintrag/kein Katalogwert, sollte an einem echten Spielstand nicht vorkommen --
  // jede Arena-Disziplin fuehrt immer einen Katalog-Standardwert, s. `Discipline.playerCount`) —
  // `computeIndividualBoxscorePpsFromFixtureResults()` faellt dafuer selbst robust auf die
  // naechstgelegene gezogene Feldgroesse zurueck (s. `resolveArenaPpsReferenz()`), deshalb hier
  // bewusst KEINE eigene Warnung: anders als ein fehlendes Fixture-Ergebnis ist das kein Zeichen
  // eines echten Problems.
  const fieldSizeGewuerfelt = resolveArenaFieldSizeForMatchday(gameState, matchdayId, disciplineId);
  const vorAnkerAus: { ppVorAnker?: Map<string, number> } = {};
  const individualBoxscorePpsByPlayerId = computeIndividualBoxscorePpsFromFixtureResults(
    alleFixtureErgebnisse,
    fieldSizeGewuerfelt,
    disciplineId,
    ppSkalaModus(gameState, matchdayId),
    disciplineId === "hockey"
      ? hockeyTorwartFuer(gameState, matchdayId)
      : disciplineId === "basketball"
        ? basketballFormatFuer(gameState, matchdayId)
        : disciplineId === "breaking"
          ? breakingFormatFuer(gameState, matchdayId) === "gauntlet"
            ? "alt"
            : "neu"
          : "neu",
    ppTagesankerFuer(gameState, matchdayId),
    vorAnkerAus,
  );

  // Ein Team ohne Fixture an diesem Spieltag (z. B. unvollstaendige `leagueTeamIds`) bekommt
  // schlicht keinen Eintrag in `overridesByTeamId` — der Aufrufer (die Resolve-Pipeline) faellt
  // fuer dieses Team automatisch auf den bestehenden PPS-Pfad zurueck, weil die Map dafuer keinen
  // Eintrag hat. Kein gesonderter Fehlerpfad noetig.
  return {
    overridesByTeamId,
    individualBoxscorePpsByPlayerId,
    ...(vorAnkerAus.ppVorAnker ? { individualBoxscorePpsVorAnkerByPlayerId: vorAnkerAus.ppVorAnker } : {}),
    warnings,
  };
}
