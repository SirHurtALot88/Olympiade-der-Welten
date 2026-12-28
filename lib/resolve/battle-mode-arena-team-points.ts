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
// PRODUKTIVIERUNGSWELLE 2 (09.09., s. ARENA_RESOLVED_DISCIPLINE_IDS): fuenf weitere Buehnen-
// Disziplinen, alle fuenf ueber die BEIDEN BEREITS BESTEHENDEN Buehnen-Chassis aus Welle 1 --
// gezogen von scripts/ziehe-buehne-pps-referenz.ts (EIN generisches Skript statt fuenf Kopien,
// Begruendung in dessen Kopfkommentar), methodisch identisch zu Welle 1 (dieselbe Fixture-Zahl,
// dieselbe Paarungs-/Seed-Mechanik, dieselben Quantile).
// Referenz des alten Formats (Gauntlet, 22.11.): fuer Breaking-Spieltage, die im Gauntlet gebucht wurden (gezeigt = gebucht).
// BAHN-PRODUKTIVIERUNG (10.09., Ziel 3 Abschnitt 6.3): drei Bahn-Disziplinen (Spurt bewusst
// nicht angeschlossen, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS` unten), ueber das NEUE
// Bahn-Chassis (`ARENA_BAHN_DISCIPLINE_IDS`, `spieleBahn()`) -- gezogen vom selben, erweiterten
// scripts/ziehe-buehne-pps-referenz.ts (jetzt auch `chassis:"bahn"` kennend, s. dort).
// SPURT-PRODUKTIONSANBINDUNG (14.09., loest Opus-Review PR #881 Fund F1 auf, s. Kommentar an
// `ARENA_BAHN_DISCIPLINE_IDS` in arena-headless-runner.ts): vierte Bahn-Disziplin, ueber
// dasselbe Chassis wie die anderen drei -- `BAHN_ART.spurt.jeSeite` ist jetzt 6 (vorher 4,
// das war der Feldgroessen-Fehler), die Referenz unten wurde GEGEN DEN REPARIERTEN MOTOR neu
// gezogen (`scripts/ziehe-buehne-pps-referenz.ts spurt`).
// FOOTBALL-VORARBEIT (15.09.): eigene PPS-Referenz gezogen (`scripts/ziehe-football-pps-
// referenz.ts`, direktes Basketball-/Gewichtheben-Analogon: bestehendes Feldspiel-Chassis, keine
// eigene Rolle mit eigener Wertformel wie Hockeys Torwart, s. Skript-Kopfkommentar) -- ACHSE 1
// (Rangtreue) war zum Zeitpunkt dieser Referenz-Ziehung bestanden (rho je Spiel 0,813, Korridor-
// Refit Runde 2, 14.09.), ist es NACH PR #934 (Footballs vereinheitlichte Gewichtsquelle) aber
// NICHT mehr (rho 0,722) -- Football bleibt deshalb bewusst AUSSERHALB von
// `ARENA_RESOLVED_DISCIPLINE_IDS`, s. dortiger Kommentar fuer die volle Herleitung.
// CLIMBING-KALIBRIERUNG (16.09., docs/design/climbing-kalibrierung-16-09.md): fuenfte und
// letzte Bahn-Disziplin, ueber dasselbe Chassis wie Staffel/Takeshi's Castle/Time-Trial/Spurt.
// War bewusst NICHT angeschlossen (rho 0,782 je Spiel kaderfest, unter der 0,80-Schranke) --
// eine eigene Rezeptkalibrierung (BAHN_ART.climbing.rezept.STEHEN, public/mockups/
// battle-mode.engine.js) hebt sie auf 0,834, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`
// unten fuer die volle Herleitung.
// I-SPY (27.10., Task #197): gezogen von scripts/ziehe-buehne-pps-referenz.ts i-spy gegen das
// live-save-Abbild vom 27.10., NACH der Kalibrierrunde 3 (32 Ticks, Tresor 45) — die Referenz
// gehoert zu genau diesem Motorstand, s. Kommentar an `ARENA_RESOLVED_DISCIPLINE_IDS`.
// TDM (TDM-Gefecht-Verdrahtung 11.11.): gezogen von scripts/ziehe-buehne-pps-referenz.ts tdm
// (Chassis "kampf", s. ARENA_KAMPF_DISCIPLINE_IDS/spieleTdmGefecht) gegen das live-save-Abbild
// vom 10.11. -- derselbe rohe Boxscore-Wert, den die Liga ab jetzt tatsaechlich bucht
// (g.kaempfer[].wert aus tdmGefecht()), nicht mehr ein Mass der alten PPS-Duell-Bruecke.
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { zeitfahrenStreckeFuer } from "@/lib/resolve/zeitfahren-strecke";
import { takeshiKursFuer } from "@/lib/resolve/takeshi-kurs";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import { spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";
import { dauerWertFaktorFuer, type DauerWertFaktor } from "@/lib/resolve/dauer-nach-kadergroesse";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { basketballFormatVarianteFuer, footballFormatVarianteFuer, gewichthebenFormatVarianteFuer } from "@/lib/resolve/format-varianten";
import { hockeyRegelFuer } from "@/lib/resolve/hockey-modus";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { ppSkalaModus, type PpSkalaModus } from "@/lib/resolve/pp-skala";
import { ppFuerArenaBoxscoreEintrag, resolveArenaPpsReferenz } from "@/lib/resolve/arena-pp-referenz";
// PP-Referenzen und Impact-Kurve liegen seit 28.11. client-sicher in arena-pp-referenz.ts; alle Exporte bleiben hier erreichbar.
export * from "@/lib/resolve/arena-pp-referenz";
import { addiereSupport, leereSupportWerte, type SupportWerte } from "@/lib/resolve/arena-support";
import type { Begegnung } from "@/lib/beziehungen/begegnungen";
import type { Karte } from "@/lib/resolve/schiri-karten";
import type { ArenaVorfall } from "@/lib/verletzung/verletzungs-moment";
import { ppTagesankerFuer, ppTagesverteilungFuer, ppVorTagesanker, verteilePpNachTagesanker } from "@/lib/resolve/pp-tagesanker";
import { baueTagesPpKurve, type PpTagesKurve } from "@/lib/resolve/pp-tages-kurve";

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
  regel: "alt" | "neu" | "defense" | "rang" | "rollen" | "shootout" | "dreier" | "schicht" | "goalline" | "spielzeitAlt" = "neu",
  /** PP-Tagesanker dieses Spieltags (`ppTagesankerFuer(gameState, matchdayId)`, Saison-Stempel): ungedeckelt rechnen, dann ueber alle Spieler verteilen. */
  tagesanker: boolean = false,
  /** Nur mit Tagesanker: bekommt die C2-PP vor dem Anker (E1 liest sie, nicht die gebuchten PP). */
  vorAnkerAus?: { ppVorAnker?: Map<string, number> },
  /** DAUER NACH KADERGROESSE (30.11.): Wert-Faktoren dieses Spieltags (`dauerWertFaktorFuer`), `null` bei Regel "alt". */
  dauerFaktor: DauerWertFaktor | null = null,
  /** PP NACH PLATZ IM FELD (`ppTagesverteilungFuer`), nur zusammen mit dem Tagesanker. */
  verteilung: boolean = false,
): Map<string, number> {
  // Fail-fast wie bisher: ohne gueltige gezogene Referenz wirft schon dieser Aufruf (vor jedem Eintrag).
  // Die PPS-Referenz kennt nur alt/neu (Basketball "defense" teilt die Referenz, nur die C2-Anker unterscheiden sich).
  resolveArenaPpsReferenz(disciplineId, playerCount, "feld", regel === "alt" ? "alt" : regel === "spielzeitAlt" ? "spielzeitAlt" : "neu");
  const ppsByPlayerId = new Map<string, number>();
  // PP-TAGESANKER (scharf 22.11., lib/resolve/pp-tagesanker.ts): ungedeckelt rechnen und danach ueber ALLE
  // Spieler beider Ligen dieses Spieltags verteilen. Ohne Stempel = bit-identisch zu vorher.
  for (const result of fixtureResults) {
    for (const eintrag of result.boxscore) {
      if (eintrag.playerId === null) continue;
      if (ppSkala !== "aus") {
        // PP-SKALA C2 (docs/design/pp-skala-18-11.md): dieselbe Kurve ohne alten Deckel, Zwei-Anker je
        // Disziplin und Feldgroesse, neuer Deckel 5. Bei "aus" (alte Saison) wird dieser Zweig nie betreten.
        // Seit 28.11. ueber `ppFuerArenaBoxscoreEintrag()` (lib/resolve/arena-pp-referenz.ts) -- dieselbe Rechenstelle,
        // die das Arena-HUD fuer den Live-Impact nutzt (gezeigt = gebucht). Inhalt unveraendert.
        ppsByPlayerId.set(
          eintrag.playerId,
          ppFuerArenaBoxscoreEintrag({
            disciplineId,
            wert: eintrag.wert,
            torwart: eintrag.torwart,
            duelle: eintrag.duelle,
            playerCount,
            ppSkala,
            regel,
            ...(dauerFaktor ? { dauerFaktor } : {}),
            ...(tagesanker && ppSkala === "an" ? { deckel: false } : {}),
          }),
        );
        continue;
      }
      // Alte Saison: dieselbe Rechenstelle, Zweig "aus" (Torwart gegen seine Referenz, Spurt mit Stationsduell-Bonus).
      ppsByPlayerId.set(
        eintrag.playerId,
        ppFuerArenaBoxscoreEintrag({ disciplineId, wert: eintrag.wert, torwart: eintrag.torwart, duelle: eintrag.duelle, playerCount, ppSkala, regel, ...(dauerFaktor ? { dauerFaktor } : {}) }),
      );
    }
  }
  if (tagesanker && ppSkala === "an") {
    if (vorAnkerAus) vorAnkerAus.ppVorAnker = ppVorTagesanker(ppsByPlayerId);
    return verteilePpNachTagesanker(ppsByPlayerId, { verteilung });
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
  /** Womit `runArenaFixturesImpl` rechnet: "node" hat einen eigenen Schalter und eine eigene Speichergrenze. Ohne Angabe Chromium-Regeln. */
  rechner?: "node" | "chromium";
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
  /** Rohwert -> gebuchte PP dieses Spieltags, nur fuer die laufende Anzeige (lib/resolve/pp-tages-kurve.ts). */
  ppTagesKurve?: PpTagesKurve;
  /** SUPPORT (Teamhilfe, 13.12.): Hilfen je Spieler aus dem Boxscore (nur Climbing-Canyon); reine Statistik, keine Wertung. Fehlt, wenn niemand geholfen hat. */
  supportByPlayerId?: Map<string, SupportWerte>;
  /** BEZIEHUNGEN (B2, 15.12.): die Koerperkontakte aller Duelle dieses Spieltags (Zeitfahren), reine Nachlese; fehlt, wenn es keine gab. */
  begegnungen?: Begegnung[];
  /** KARTEN (16.12., lib/resolve/schiri-karten.ts): die Karten der Schiedsrichter aller Duelle dieses Spieltags, reine Nachlese; fehlt, wenn es keine gab. */
  karten?: Karte[];
  /** VERLETZUNG ALS MOMENT (23.12.): die Vorfaelle aller Duelle dieses Spieltags (Nachlese fuers Buchen), fehlt ohne. */
  verletzungen?: ArenaVorfall[];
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

/**
 * DER NODE-RECHNER HAT EINEN EIGENEN SCHALTER (28.12.), AB WERK AUS. Gemessen auf 2 Kernen (Klick bis Arena-Bild): beide Ligen gleichzeitig
 * war bei Duell und Climbing nie schneller (Climbing 1 bis 4 s langsamer), weil die Rechen-Threads dem Server und dem Browser-Nachladen die
 * Kerne wegnehmen. Fuer einen Server mit mehr Kernen: `OLY_ARENA_NODE_TIER_PARALLEL=an`. Der Chromium-Schalter `OLY_ARENA_TIER_PARALLEL`
 * gilt hier nicht.
 */
export function resolveArenaNodeTierParallelEnabled(): boolean {
  const raw = process.env.OLY_ARENA_NODE_TIER_PARALLEL?.trim().toLowerCase();
  return raw === "an" || raw === "1" || raw === "true";
}

/** Standard 1000 MB frei beim Start: 500 MB sollen frei bleiben, bis zu ~400 MB brauchen die zwei Threads, der Rest ist Luft. `0` = ohne Pruefung. */
export function resolveArenaNodeTierParallelMindestFreiMb(): number {
  const raw = process.env.OLY_ARENA_NODE_TIER_PARALLEL_MIN_FREE_MB;
  const parsed = raw != null && raw.trim() !== "" ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1000;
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
  /** Womit gerechnet wird; ohne Angabe gelten die Regeln fuer Chromium. */
  rechner?: "node" | "chromium";
}): ArenaTierParallelEntscheidung {
  if (input.anzahlStufen < 2) return { parallel: false, grund: "nur_eine_stufe", freiMb: null };
  if (input.tierParallel === false) return { parallel: false, grund: "aufrufer_seriell", freiMb: null };
  const node = input.rechner === "node";
  if (!(node ? resolveArenaNodeTierParallelEnabled() : resolveArenaTierParallelEnabled())) return { parallel: false, grund: "notschalter", freiMb: null };
  const mindestFreiMb = node ? resolveArenaNodeTierParallelMindestFreiMb() : resolveArenaTierParallelMindestFreiMb();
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

  const tierEntscheidung = entscheideArenaTierParallel({ anzahlStufen: tierLaeufe.length, tierParallel: input.tierParallel, rechner: input.rechner });
  if (tierEntscheidung.grund === "ram_guard") {
    console.warn(
      `[arena-matchday] ${disciplineId} an ${matchdayId}: nur ${tierEntscheidung.freiMb} MB frei (< ${input.rechner === "node" ? resolveArenaNodeTierParallelMindestFreiMb() : resolveArenaTierParallelMindestFreiMb()} MB) -- Liga-Stufen laufen seriell statt parallel.`,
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
      ? // HOCKEY KUERZER (01.12.): Feldspiel "rollen" mit der alten Spielzeit -> die Anker davor (`hockeySpielzeitAlt`).
        spielzeitAnkerVariante(gameState, "hockey", matchdayId) ?? hockeyRegelFuer(gameState, matchdayId)
      : disciplineId === "basketball"
        ? // FORMAT-VARIANTEN (29.11.): Dreier-Shootout -> eigene Referenz (`feldgroessenDreier`) und Anker (`basketballDreier`).
          // SPIELZEIT-REGEL (30.11.): die aktuelle Regel "defense" mit alter Spielzeit -> die Anker davor (`basketballSpielzeitAlt`).
          basketballFormatVarianteFuer(gameState, matchdayId) ?? (basketballFormatFuer(gameState, matchdayId) !== "neu" && basketballFormatFuer(gameState, matchdayId) !== "alt" && spielzeitAnkerVariante(gameState, "basketball") === "spielzeitAlt" ? "spielzeitAlt" : basketballFormatFuer(gameState, matchdayId))
        : disciplineId === "football" && footballFormatVarianteFuer(gameState, matchdayId)
        ? // FORMAT-VARIANTEN (30.11.): Goal-Line-Stand -> eigene Referenz (`feldgroessenGoalline`) und Anker (`footballGoalline`).
          "goalline"
        : disciplineId === "gewichtheben" && gewichthebenFormatVarianteFuer(gameState, matchdayId)
        ? // FORMAT-VARIANTEN (29.11.): Sandsack-Schicht -> eigene Referenz (`feldgroessenSchicht`) und Anker (`gewichthebenSchicht`).
          "schicht"
        : disciplineId === "gewichtheben" && spielzeitAnkerVariante(gameState, "gewichtheben") === "spielzeitAlt"
        ? // SPIELZEIT-REGEL (30.11.): drei Versuche je Uebung -> die Anker davor (`gewichthebenSpielzeitAlt`).
          "spielzeitAlt"
        : disciplineId === "breaking"
          ? breakingFormatFuer(gameState, matchdayId) === "gauntlet"
            ? "alt"
            : "neu"
          : disciplineId === "tdm"
            ? kampfRegelFuer(gameState, matchdayId)
            : // ZEITFAHREN-STRECKE (28.11.): Spieltag auf der alten Strecke -> alte Referenz und Anker.
              disciplineId === "time-trial" && zeitfahrenStreckeFuer(gameState, matchdayId) === "alt"
              ? "alt"
              : // BUEHNE MEHR INHALT (29.11.): Spieltag mit einem Block -> alte Referenz und Anker.
                istBuehneInhaltDisziplin(disciplineId) && buehneInhaltFuer(gameState, disciplineId, matchdayId) === "alt" ||
                // TAKESHI-KURS (29.11.): Spieltag auf dem alten Kurs -> alte Referenz und Anker.
                disciplineId === "takeshis-castle" && takeshiKursFuer(gameState, matchdayId) === "alt"
                ? "alt"
                : "neu",
    ppTagesankerFuer(gameState, matchdayId),
    vorAnkerAus,
    // DAUER NACH KADERGROESSE (30.11.): die Anker der gezogenen Blockzahl auf die Blockzahl dieses Spieltags skalieren.
    dauerWertFaktorFuer(gameState, disciplineId, fieldSizeGewuerfelt, matchdayId),
    ppTagesverteilungFuer(gameState, matchdayId),
  );

  // SUPPORT: nur Statistik, nie in `wert`/PP; fehlt das Feld im Boxscore (jede andere Disziplin), bleibt die Map leer und wird nicht zurueckgegeben.
  const supportByPlayerId = new Map<string, SupportWerte>();
  for (const result of alleFixtureErgebnisse) {
    for (const eintrag of result.boxscore) {
      if (eintrag.playerId === null || !eintrag.support) continue;
      supportByPlayerId.set(eintrag.playerId, addiereSupport(supportByPlayerId.get(eintrag.playerId) ?? leereSupportWerte(), eintrag.support));
    }
  }

  // BEZIEHUNGEN (B2): Koerperkontakte der Duelle (nur Zeitfahren), nie in `wert`/PP; fehlt das Feld, kommt keines zurueck.
  const begegnungen = alleFixtureErgebnisse.flatMap((result) => result.begegnungen ?? []);
  // KARTEN (16.12.): ebenso, gebucht wird erst beim Buchen des Spieltags (lib/resolve/schiri-karten.ts).
  const karten = alleFixtureErgebnisse.flatMap((result) => result.karten ?? []);
  const verletzungen = alleFixtureErgebnisse.flatMap((result) => result.verletzungen ?? []);

  // Ein Team ohne Fixture an diesem Spieltag (z. B. unvollstaendige `leagueTeamIds`) bekommt
  // schlicht keinen Eintrag in `overridesByTeamId` — der Aufrufer (die Resolve-Pipeline) faellt
  // fuer dieses Team automatisch auf den bestehenden PPS-Pfad zurueck, weil die Map dafuer keinen
  // Eintrag hat. Kein gesonderter Fehlerpfad noetig.
  return {
    overridesByTeamId,
    individualBoxscorePpsByPlayerId,
    ...(vorAnkerAus.ppVorAnker ? { individualBoxscorePpsVorAnkerByPlayerId: vorAnkerAus.ppVorAnker } : {}),
    ppTagesKurve: baueTagesPpKurve(alleFixtureErgebnisse.flatMap((result) => result.boxscore), individualBoxscorePpsByPlayerId),
    ...(supportByPlayerId.size > 0 ? { supportByPlayerId } : {}),
    ...(begegnungen.length > 0 ? { begegnungen } : {}),
    ...(karten.length > 0 ? { karten } : {}),
    ...(verletzungen.length > 0 ? { verletzungen } : {}),
    warnings,
  };
}
