/**
 * SAISONWECHSEL MIT ALLEN SAISON-STEMPELN, ENDE-ZU-ENDE (29.11., docs/design/saisonwechsel-e2e-29-11.md).
 *
 * Seit dem 28.11. haengen viele Regeln als Stempel an der Saison (`seasonState.<regel>`): ein neues Spiel stempelt sie ab Saison 1,
 * ein laufender Spielstand ab dem naechsten Saisonwechsel, manche ab dem naechsten Spieltag. Dieses Skript faehrt den Produktionspfad
 * auf einer WEGWERF-KOPIE (`OLY_APP_SQLITE_PATH`) und prueft, was dabei herauskommen MUSS:
 *
 *   stempel    <saveId> [--out datei.json]   Stempel-Tabelle: Rohwert auf der Platte, Wert nach dem Laden, Antwort der …Fuer/…Aktiv-Abfrage
 *   alle-ki    <saveId>                      alle Teams auf KI (Wegwerf-Kopie! Mensch-Teams werden KI-Teams)
 *   spieltage  <saveId> <n|rest>              n Spieltage (oder den Rest der Saison): runLocalMatchdayAutoRun (Quick-Sim = Node-Motor,
 *                                             kein Chromium) + executeMatchdayAdvance; je Spieltag: jede Disziplin gebucht, Arena-Vorlauf
 *                                             ohne Ausfall, Umschlag mit den Formaten der Saison, kein NaN
 *   saisonende <saveId> [--ohne-kauflauf]    Saisonabschluss (Route /api/season/completion), Kette bis next_season_ready, Neue Saison
 *                                             (Route /api/season/preseason-workflow next_season_setup), KI-Kauflauf (Hintergrunddienst);
 *                                             prueft gebuchte Vorsaison unveraendert, Saisonstand 0, Aufsteiger unten, Transfers ohne Fehler
 *   neu                                       neues Spiel mit 32 KI-Teams (Battle, solo_1) inkl. Liga-Draft
 *   hash-probe <saveId>                       Eingabe-Hash je Disziplin des letzten gebuchten Spieltags mit und ohne Notbremse
 *
 * Nichts wird zurueckgeschrieben; die Kopie gehoert danach weg. Immer nur EIN Lauf zugleich.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/e2e/lauf.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *     npx tsx scripts/pruefe-saisonwechsel-stempel.ts stempel <saveId>
 */
import { moralAbsageFuer } from "@/lib/resolve/moral-absage";
import { verletzungsSchadenFuer } from "@/lib/resolve/verletzungs-schaden";
import { potenzialSchadenFuer } from "@/lib/resolve/potenzial-schaden";
import { abstiegsKlauselFuer } from "../lib/resolve/abstiegs-klausel";
import { gemeinsamerMarktFuer } from "@/lib/resolve/gemeinsamer-markt";
import { auslandPreisGleichFuer } from "@/lib/resolve/ausland-preis-gleich";
import { sponsorZielTauschFuer } from "@/lib/resolve/sponsor-ziel-tausch";
import { erstVerlaengernFuer } from "@/lib/resolve/erst-verlaengern";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { gehaltsFalleFuer } from "@/lib/resolve/gehalts-falle";
import { verlaengernVorVerkaufFuer } from "@/lib/resolve/verlaengern-vor-verkauf";
import { createHash } from "node:crypto";
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { fuehreKiPreseasonLaufAus } from "@/lib/ai/ai-preseason-background-service";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { parseJsonSpalte } from "@/lib/persistence/blob-ablage";
import { ausruestungRegelFuer } from "@/lib/ausruestung/ausruestung-regel";
import { managerKarussellFuer } from "@/lib/resolve/manager-karussell";
import { ruhmRegelFuer } from "@/lib/resolve/ruhm-regel";
import { transferBilanzRegelFuer, transferBilanzWirktFuer } from "@/lib/resolve/transfer-bilanz-regel";
import { bauzeitRegelFuer, bauzeitWirktFuer } from "@/lib/resolve/bauzeit-regel";
import { vorstandGespraechRegelFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { vorstandVerhandlungFuer } from "@/lib/resolve/vorstand-verhandlung";
import { vorstandBaufreigabeFuer } from "@/lib/resolve/vorstand-baufreigabe";
import { kiKreditAnfrageFuer } from "@/lib/resolve/ki-kredit-anfrage";
import { kiVorstandVerhandlungFuer } from "@/lib/resolve/ki-vorstand-verhandlung";
import { berechneArenaEingabeHash } from "@/lib/battle/arena-eingabe-hash";
import type { GameState, PlayerDisciplinePerformanceRecord } from "@/lib/data/olyDataTypes";
import { auftrittsSummen } from "@/lib/season/rueckblick-kompakt";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { belastungsRegelFuer } from "@/lib/fatigue/belastung-regel-stempel";
import { kreditRatenAktiv } from "@/lib/finance/kredit-raten";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { marketingAktiv, teamAnteilMaxFuer } from "@/lib/marketing/marketing-regel";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import { basketballPusteFuer } from "@/lib/resolve/basketball-puste";
import { basketballReboundFuer } from "@/lib/resolve/basketball-rebound";
import { basketballFormatFuer, basketballRegelFuer } from "@/lib/resolve/basketball-regel";
import { battlefieldFormatFuer } from "@/lib/resolve/battlefield-format";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { arenaFormatByDisciplineId, climbingFormatFuer } from "@/lib/resolve/climbing-format";
import { entwicklungsRegelFuer } from "@/lib/resolve/entwicklung-regel";
import { formRegelFuer } from "@/lib/resolve/form-regel";
import { formkartenRegelFuer } from "@/lib/resolve/formkarten-regel";
import { weltBoerseFuer } from "@/lib/resolve/welt-boerse";
import { forderungsGrenzeFuer } from "../lib/resolve/forderungs-grenze";
import { notReserveFuer } from "@/lib/resolve/not-reserve";
import { erloesNachFreigabeFuer } from "@/lib/resolve/erloes-nach-freigabe";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";
import { moralLeistungFuer } from "@/lib/resolve/moral-leistung";
import { kiVerkaufLeistungFuer } from "@/lib/resolve/ki-verkauf-leistung";
import { spielerBeziehungenRegelFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import { klubVerhaeltnisAktivFuer } from "@/lib/resolve/klub-verhaeltnis";
import { juryRegelFuer } from "@/lib/resolve/jury-regel";
import { pusteRegelFuer } from "@/lib/resolve/puste-regel";
import { schubDuellRegelFuer } from "@/lib/resolve/schub-duell-regel";
import { formkartenStaerkeFuer } from "@/lib/resolve/formkarten-staerke";
import { schiriRegelFuer } from "@/lib/resolve/schiri-regel";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { arenaKernFuer } from "@/lib/resolve/arena-kern";
import { tdmFormatFuer } from "@/lib/resolve/tdm-format";
import { showcaseRegelFuer } from "@/lib/resolve/showcase-regel";
import { staffelFormatFuer } from "@/lib/resolve/staffel-format";
import { staffelStreckeFuer } from "@/lib/resolve/staffel-strecke";
import { fechtenPlankeFuer } from "@/lib/resolve/fechten-planke";
import { kampfartNachtragFuer } from "@/lib/resolve/kampfart-nachtrag";
import { podKampfartFuer } from "@/lib/resolve/pod-kampfart";
import { spurtTackleNaeheFuer } from "@/lib/resolve/spurt-tackle-naehe";
import { spurtDraengelnFuer } from "@/lib/resolve/spurt-draengeln";
import { duellPaarungFuer } from "@/lib/resolve/duell-paarung";
import { takeshiPoolFuer } from "@/lib/resolve/takeshi-pool";
import { kampfLeichtFuer } from "@/lib/resolve/kampf-leicht";
import { tdmFaelltFuer } from "@/lib/resolve/tdm-faellt";
import { tdmWendigkeitFuer } from "@/lib/resolve/tdm-wendigkeit";
import { tdmAngriffstempoFuer } from "@/lib/resolve/tdm-angriffstempo";
import { tdmSammelnFuer } from "@/lib/resolve/tdm-sammeln";
import { tdmAnteileFuer } from "@/lib/resolve/tdm-anteile";
import { tdmRollenAufstellungFuer } from "@/lib/resolve/tdm-rollen-aufstellung";
import { kiDraftClaudeFuer } from "@/lib/resolve/ki-draft-claude";
import { arenaStartFuer } from "@/lib/resolve/arena-start";
import { arenaSpreizungFuer } from "@/lib/resolve/arena-spreizung";
import { startVertrauenFuer } from "@/lib/resolve/start-vertrauen";
import { gastRueckfallFuer } from "@/lib/resolve/gast-rueckfall";
import { kapitaenArenaAktiv, kapitaenVerletzungHalbiert } from "@/lib/resolve/kapitaen-regel";
import { kapitaensProfilFuer } from "@/lib/resolve/kapitaens-profil";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { ppTagesankerFuer } from "@/lib/resolve/pp-tagesanker";
import { sponsorRegelFuer } from "@/lib/resolve/sponsor-regel";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { wertungEinMassFuer } from "@/lib/resolve/wertung-ein-mass";
import { WERTUNGS_MODUS_BEIDE, wertungsModusFuer } from "@/lib/resolve/wertungs-modus";
import { ergebnisSkalaVersionFuer } from "@/lib/resolve/wertungs-skalen";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { zeitfahrenStreckeFuer } from "@/lib/resolve/zeitfahren-strecke";
import { bahnKontaktFuer } from "@/lib/resolve/bahn-kontakt";
import { takeshiKursFuer } from "@/lib/resolve/takeshi-kurs";
import { climbingRouteFuer } from "@/lib/resolve/climbing-route";
import { buehneInhaltFuer } from "@/lib/resolve/buehne-inhalt";
import { dauerRegelFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { formatVariantenRegieren, type FormatVariantenStempel } from "@/lib/resolve/format-varianten";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { hockeyModusFuer, hockeyWertungFuer } from "@/lib/resolve/hockey-modus";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { getLeagueOf } from "@/lib/season/league-split";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { applyPreSeasonNextSeasonSetup, buildPreSeasonWorkflowPreview } from "@/lib/season/preseason-workflow-service";
import { runLocalSeasonCompletion, SEASON_COMPLETION_CONFIRM_TOKEN } from "@/lib/season/season-completion-service";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { advanceSeasonTransitionStep, advanceSeasonTransitionToTransferWindow, buildSeasonTransitionPreview } from "@/lib/season/season-transition-service";
import { getSeasonSponsorCashByTeam } from "@/lib/sponsor/sponsor-settlement-service";
import { berechneErwartungsraenge } from "@/lib/sponsors/sponsor-topf-eingaben";
import { budgetHebelFuer } from "@/lib/resolve/budget-hebel";
import { vorstandZielZusageFuer } from "@/lib/resolve/vorstand-ziel-zusage";
import { vorstandEinZielFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { verhandlungstischFuer } from "@/lib/resolve/verhandlungstisch";
import { dreiPunkteFuer } from "@/lib/resolve/drei-punkte";
import { zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";
import { streckenAbschnitteFuer } from "@/lib/resolve/strecken-abschnitte";
import { zeitfahrenEtappenProfilFuer } from "@/lib/resolve/zeitfahren-etappen-profil";
import { zeitfahrenEtappenLaengeFuer } from "@/lib/resolve/zeitfahren-etappen-laenge";
import { zeitfahrenKontaktNaeheFuer } from "@/lib/resolve/zeitfahren-kontakt-naehe";
import { zeitfahrenEchteKarteFuer } from "@/lib/resolve/zeitfahren-echte-karte";
import { trainingsWunschFuer } from "@/lib/resolve/trainings-wunsch";
import { saisonZuwachsDeckelFuer } from "@/lib/resolve/saison-zuwachs-deckel";
import { scoutAuftragRegelFuer } from "@/lib/resolve/scout-auftrag-regel";
import { scoutTempoFuer } from "@/lib/resolve/scout-tempo";
import { scoutTruppFuer } from "@/lib/resolve/scout-trupp";
import { kiMindestkaderFuer } from "@/lib/resolve/ki-mindestkader";
import { kiDraftKleinBudgetFuer } from "@/lib/resolve/ki-draft-klein-budget";
import { transferMitteFuer } from "@/lib/resolve/transfer-mitte";
import { verhandlungRegelFuer } from "@/lib/resolve/verhandlung-regel";
import { abloeseBracketFuer } from "@/lib/resolve/abloese-bracket";
import { handgeldRegelFuer } from "@/lib/resolve/handgeld-regel";
import { laufzeitTendenzFuer } from "@/lib/resolve/laufzeit-tendenz";
import { marktPreisGleichFuer } from "@/lib/resolve/markt-preis-gleich";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { vereinslosAbloeseFuer } from "@/lib/resolve/vereinslos-abloese";
import { schattenWeltFuer } from "@/lib/resolve/schatten-welt";
import { apronRegelFuer } from "@/lib/resolve/apron-regel";
import { apronScharfFuer } from "@/lib/resolve/apron-scharf";
import { ligageldFuer } from "@/lib/resolve/ligageld";
import { geldLueckenFuer } from "@/lib/resolve/geld-luecken";
import { kaufMitAbfindungFuer } from "@/lib/resolve/kauf-mit-abfindung";
import { geldPlanKostenFuer } from "@/lib/resolve/geld-plan-kosten";
import { menschenRegelFuer } from "@/lib/resolve/menschen-regel";
import { saisonKalenderFuer } from "@/lib/resolve/saison-kalender";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { lohnWachstumFuer } from "@/lib/resolve/lohn-wachstum";
import { lohnKlassenFuer } from "@/lib/resolve/lohn-klassen";
import { draftGehaltRahmenFuer } from "@/lib/resolve/draft-gehalt-rahmen";
import { vorstandReglerFuer } from "@/lib/resolve/vorstand-regler";
import { draftGeldFuer } from "@/lib/resolve/draft-geld";
import { auslandKaderFuer } from "@/lib/resolve/ausland-kader";
import { kaderNachBedarfFuer } from "@/lib/resolve/kader-nach-bedarf";
import { kiGeldNutzenFuer } from "@/lib/resolve/ki-geld-nutzen";
import { kiDuellFuer } from "@/lib/resolve/ki-duell";
import { kiTrainingLageFuer } from "@/lib/resolve/ki-training-lage";
import { kiKlubPflegeFuer } from "@/lib/resolve/ki-klub-pflege";
import { klubPlanRegelFuer } from "@/lib/resolve/klub-plan";
import { kiBeobachterFuer } from "@/lib/resolve/ki-beobachter";
import { kiFensterPlanFuer } from "@/lib/resolve/ki-fenster-plan";
import { interesseStufenFuer } from "@/lib/resolve/interesse-stufen";
import { kiDraftPlanFuer } from "@/lib/resolve/ki-draft-plan";
import { draftApronFuer } from "@/lib/resolve/draft-apron";
import { draftRestgeldFuer } from "@/lib/resolve/draft-restgeld";
import { kiDraftAlterFuer } from "@/lib/resolve/ki-draft-alter";
import { klubGedaechtnisFuer } from "@/lib/resolve/klub-gedaechtnis";
import { vermittlerBieterFuer } from "@/lib/resolve/vermittler-bieter";
import { klubGespraechFuer } from "@/lib/resolve/klub-gespraech";
import { klubNutzenFuer } from "@/lib/resolve/klub-nutzen";
import { klubPaketFuer } from "@/lib/resolve/klub-paket";
import { kreditGespraechFuer } from "@/lib/resolve/kredit-gespraech";
import { klubAbmachungenFuer } from "@/lib/resolve/klub-abmachungen";
import { klauselRueckkaufFuer } from "@/lib/resolve/klausel-rueckkauf";
import { leiheFuer } from "@/lib/resolve/leihe";
import { auslandLeiheFuer } from "@/lib/resolve/ausland-leihe";
import { kadergeldOhneBauFuer } from "@/lib/resolve/kadergeld-ohne-bau";
import { spannenSaatFuer } from "@/lib/resolve/spannen-saat";
import { draftGehaltSpanneFuer } from "@/lib/resolve/draft-gehalt-spanne";
import { draftLaufzeitFuer } from "@/lib/resolve/draft-laufzeit";
import { vorstandZielPoolFuer } from "@/lib/resolve/vorstand-ziel-pool";
import { draftVerhandlungFuer } from "@/lib/resolve/draft-verhandlung";
import { vertragsPunkteFuer } from "@/lib/resolve/vertrags-punkte";
import { erfolgsGehaltFuer } from "@/lib/resolve/erfolgs-gehalt";
import { kiScoutZielFuer } from "@/lib/resolve/ki-scout-ziel";
import { teamKernFuer } from "@/lib/resolve/team-kern";
import { lohnUntenFuer } from "@/lib/resolve/lohn-unten";
import { gebaeudeUeberschussFuer } from "@/lib/resolve/gebaeude-ueberschuss";
import { gebaeudeArtenFuer } from "@/lib/resolve/gebaeude-arten";
import { gebaeudeWerteFuer } from "@/lib/resolve/gebaeude-werte";
import { lohnGebietFuer } from "@/lib/resolve/lohn-gebiet";
import { abgabeAufloesungFuer } from "@/lib/resolve/abgabe-aufloesung";
import { abgangsRegelnFuer } from "@/lib/resolve/abgangs-regeln";
import { vertragAufloesenFuer } from "@/lib/resolve/vertrag-aufloesen";
import { aufloesungOhneMarktwertFuer } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { ereignisseFuer } from "@/lib/resolve/ereignisse";
import { marketingAktionenFuer } from "@/lib/resolve/marketing-aktionen";
import { vertragsendeOhneGeldFuer } from "@/lib/resolve/vertragsende-ohne-geld";
import { laufzeitPlanFuer } from "@/lib/resolve/laufzeit-plan";
import { kaderErsatzFuer } from "@/lib/resolve/kader-ersatz";
import { verlaengerungPlanFuer } from "@/lib/resolve/verlaengerung-plan";
import { vertragsMitteFuer } from "@/lib/resolve/vertrags-mitte";
import { fruehVerlaengernFuer } from "@/lib/resolve/frueh-verlaengern";
import { vorvertragFuer } from "@/lib/resolve/vorvertrag";
import { tvGeldSpieltagFuer } from "@/lib/resolve/tv-geld-spieltag";
import { handgeldAufschlagFuer } from "@/lib/resolve/handgeld-aufschlag";
import { angebotsRegelFuer } from "@/lib/resolve/angebots-regel";
import { verletzungsQuoteFuer } from "@/lib/resolve/verletzungs-quote";
import { vertrauenAktuellFuer } from "@/lib/resolve/vertrauen-aktuell";
import { auslandsVerletzungenFuer } from "@/lib/resolve/auslands-verletzungen";
import { vkWegFuer } from "@/lib/resolve/vk-weg";
import { kaufHaltbarFuer } from "@/lib/resolve/kauf-haltbar";
import { gehaltPufferFuer } from "@/lib/resolve/gehalt-puffer";
import { starLohnFuer } from "@/lib/resolve/star-lohn";
import { gehaltsPokerFuer } from "@/lib/resolve/gehalts-poker";
import { gehaltAusKasseFuer } from "@/lib/resolve/gehalt-aus-kasse";
import { mehrWechselFuer } from "@/lib/resolve/mehr-wechsel";
import { verkaeuferWichtigkeitFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { angebotsStreuungFuer } from "@/lib/resolve/angebots-streuung";
import { vermittlerAngebotRegelFuer } from "@/lib/resolve/vermittler-angebot";
import { listenStimmungFuer } from "@/lib/resolve/listen-stimmung";
import { kiFehlkaufFuer } from "@/lib/resolve/ki-fehlkauf";
import { kaeuferEinstiegFuer } from "@/lib/resolve/kaeufer-einstieg";
import { kapitaenVerletztFuer } from "@/lib/resolve/kapitaen-verletzt";
import { marktwertVerletzungFuer } from "@/lib/resolve/marktwert-verletzung";
import { sozialBausteinFuer } from "@/lib/resolve/sozial-baustein";
import { zurufWirkungFuer } from "@/lib/resolve/zuruf-wirkung";
import { eingriffeRegelFuer } from "@/lib/resolve/eingriffe-regel";
import { charakterAnweisungenFuer } from "@/lib/resolve/charakter-anweisungen";
import { normalPreisFuer } from "@/lib/resolve/normal-preis";
import { geldVerteilungFuer } from "@/lib/resolve/geld-verteilung";
import { marketingWachstumFuer } from "@/lib/resolve/marketing-wachstum";
import { einnahmenFansFuer } from "@/lib/resolve/einnahmen-fans";
import { topstarFansFuer } from "@/lib/resolve/topstar-fans";
import { tvAufschlagFuer } from "@/lib/resolve/tv-aufschlag";
import { tvLeistungFuer } from "@/lib/resolve/tv-leistung";
import { auslandAufAbstiegFuer } from "@/lib/resolve/ausland-auf-abstieg";
import { sponsorMixFuer } from "@/lib/resolve/sponsor-mix";
import { sponsorSterneGewichtFuer } from "@/lib/resolve/sponsor-sterne-gewicht";
import { sponsorTypenFuer } from "@/lib/resolve/sponsor-typen";
import { platzLeistungFuer } from "@/lib/resolve/platz-leistung";
import { climbingMauersturmFuer } from "@/lib/resolve/climbing-mauersturm";
import { climbingWertungFuer } from "@/lib/resolve/climbing-wertung";
import { ispyRuheFuer } from "@/lib/resolve/ispy-ruhe";
import { schiriNachsichtFuer } from "@/lib/resolve/schiri-nachsicht";
import { kartenStrafenFuer } from "@/lib/resolve/karten-strafen";
import { praegungFuer } from "@/lib/resolve/praegung";
import { ausweichenFuer } from "@/lib/resolve/ausweichen";
import { dirtySportFuer } from "@/lib/resolve/dirty-sport";
import { einsatzPpFuer } from "@/lib/resolve/einsatz-pp";
import { streitZeitFuer } from "@/lib/resolve/streit-zeit";
import { wettessenKoennenFuer } from "@/lib/resolve/wettessen-koennen";
import { wettessenGerichteFuer } from "@/lib/resolve/wettessen-gerichte";
import { tauziehenFuer } from "@/lib/resolve/tauziehen";
import { ispyGemeinsamFuer } from "@/lib/resolve/ispy-gemeinsam";
import { mvsSkalaFuer } from "@/lib/resolve/mvs-skala";
import { mvsErsatzFuer } from "@/lib/resolve/mvs-ersatz";
import { kiAngeboteFuer } from "@/lib/resolve/ki-angebote";
import { kiOhneTauschFuer } from "@/lib/resolve/ki-ohne-tausch";
import { wechselGehaltFuer } from "@/lib/resolve/wechsel-gehalt";
import { auslandDirektkaufFuer } from "@/lib/resolve/ausland-direktkauf";
import { kiDirektAuslandFuer } from "@/lib/resolve/ki-direkt-ausland";
import { kiMarktListeFuer } from "@/lib/resolve/ki-markt-liste";
import { auslandMarktFuer } from "@/lib/resolve/ausland-markt";
import { auslandsGmFuer } from "@/lib/resolve/auslands-gm";
import { auslandVolleKaderFuer } from "@/lib/resolve/ausland-volle-kader";
import { auslandSchutzFuer } from "@/lib/resolve/ausland-schutz";
import { auslandBesteFreieFuer } from "@/lib/resolve/ausland-beste-freie";
import { kaufBedarfFuer } from "@/lib/resolve/kauf-bedarf";
import { auslandLohnFuer } from "@/lib/resolve/ausland-lohn";
import { kiKlubWissenFuer } from "@/lib/resolve/ki-klub-wissen";
import { kaderTrainingFuer } from "@/lib/resolve/kader-training";
import { kiKraefteFuer } from "@/lib/resolve/ki-kraefte";
import { wachstumsBremseFuer } from "@/lib/resolve/wachstums-bremse";
import { trainingsHaerteFuer } from "@/lib/resolve/trainings-haerte";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import { wachstumsFormelFuer } from "@/lib/resolve/wachstums-formel";
import { wortZaehltFuer } from "@/lib/resolve/wort-zaehlt";
import { kampfRollenFuer } from "@/lib/resolve/kampf-rollen";
import { battlefieldBundFuer } from "@/lib/resolve/battlefield-bund";
import { minidmSchuetzenFuer } from "@/lib/resolve/minidm-schuetzen";
import { draftRuecklageFestFuer } from "@/lib/resolve/draft-ruecklage-fest";
import { kaderSymmetrieFuer } from "@/lib/resolve/kader-symmetrie";
import { mindestkaderAusnahmeFuer } from "@/lib/resolve/mindestkader-ausnahme";
import { ersatzDeckelFuer } from "@/lib/resolve/ersatz-deckel";
import { kiNotkaderFuer } from "@/lib/resolve/ki-notkader";
import { kiNachwuchsFuer } from "@/lib/resolve/ki-nachwuchs";
import { kaderSicherungFuer } from "@/lib/resolve/kader-sicherung";
import { saisonKreditFuer } from "@/lib/resolve/saison-kredit";
import { handelsklubFuer } from "@/lib/resolve/handelsklub";
import { klubGeldplanFuer } from "@/lib/resolve/klub-geldplan";
import { stammHaltenFuer } from "@/lib/resolve/stamm-halten";
import { kiUeberschussKaufFuer } from "@/lib/resolve/ki-ueberschuss-kauf";
import { klubHaltungFuer } from "@/lib/resolve/klub-haltung";
import { kaufRechnungFuer } from "@/lib/resolve/kauf-rechnung";
import { fensterUeberhangFuer } from "@/lib/resolve/fenster-ueberhang";
import { kiKaufpreisFuer } from "@/lib/resolve/ki-kaufpreis";
import { kaufMitVertragFuer } from "@/lib/resolve/kauf-mit-vertrag";
import { zinsenFuer } from "@/lib/resolve/zinsen";
import { geldverleiherFuer } from "@/lib/resolve/geldverleiher";
import { vereinslosSofortFuer } from "@/lib/resolve/vereinslos-sofort";
import { abschlussBestaetigungFuer } from "@/lib/resolve/abschluss-bestaetigung";
import { kaufZusageFuer } from "@/lib/resolve/kauf-zusage";
import { verlaengertSperreFuer } from "@/lib/resolve/verlaengert-sperre";
import { lieblingZielFuer } from "@/lib/resolve/liebling-ziel";
import { geldGebietFuer } from "@/lib/resolve/geld-gebiet";
import { attributSkalaFuer } from "@/lib/resolve/attribut-skala";
import { karriereEndeFuer } from "@/lib/resolve/karriere-ende";
import { verletzungsFolgenFuer } from "@/lib/resolve/verletzungs-folgen";
import { spielerLeidenFuer } from "@/lib/resolve/spieler-leiden";
import { verletzungsKatalogFuer } from "@/lib/resolve/verletzungs-katalog";
import { rehaVerletzungFuer } from "@/lib/resolve/reha-verletzung";
import { verletzungsMomentFuer } from "@/lib/resolve/verletzungs-moment";
import { auslandGehaltWeltFuer } from "@/lib/resolve/ausland-gehalt-welt";
import { auslandGeldFuer } from "@/lib/resolve/ausland-geld";
import { scoutDuellFuer } from "@/lib/resolve/scout-duell";
import { scoutSpannenFuer } from "@/lib/resolve/scout-spannen";
import { scoutKraftFuer } from "@/lib/resolve/scout-kraft";
import { verkaufsWegeFuer } from "@/lib/resolve/verkaufs-wege";
import { abloeseRatenFuer } from "@/lib/resolve/abloese-raten";
import { transferGeldSofortFuer } from "@/lib/resolve/transfer-geld-sofort";
import { sommerGeldFuer } from "@/lib/resolve/sommer-geld";
import { verhandlungGeduldFuer } from "@/lib/resolve/verhandlung-geduld";
import { verhandlungSpielraumFuer } from "@/lib/resolve/verhandlung-spielraum";
import { verhandlungInteressenFuer } from "@/lib/resolve/verhandlung-interessen";
import { verhandlungKlauselnFuer } from "@/lib/resolve/verhandlung-klauseln";
import { angebotsTischFuer } from "@/lib/resolve/angebots-tisch";
import { zuHabenFuer } from "@/lib/resolve/zu-haben";
import { vertragslosWeiterverkaufFuer } from "@/lib/resolve/vertragslos-weiterverkauf";
import { einsatzBoniFuer } from "@/lib/resolve/einsatz-boni";
import { kiKaeuferFuer } from "@/lib/resolve/ki-kaeufer";
import { verhandlungSpielerFuer } from "@/lib/resolve/verhandlung-spieler";
import { gehaltsNachlassFuer } from "@/lib/resolve/gehalts-nachlass";
import { lageAusgleichFuer } from "@/lib/resolve/lage-ausgleich";
import { spielerWuenscheFuer } from "@/lib/resolve/spieler-wuensche";
import { leistungsGehaltFuer } from "@/lib/resolve/leistungs-gehalt";
import { alterLaufzeitFuer } from "@/lib/resolve/alter-laufzeit";
import { handgeldNurFreiFuer } from "@/lib/resolve/handgeld-nur-frei";
import { handgeldMarktwertFuer } from "@/lib/resolve/handgeld-marktwert";
import { auslandsMarktpreisFuer } from "@/lib/resolve/auslands-marktpreis";
import { auslandReichtumFuer } from "@/lib/resolve/ausland-reichtum";
import { vorstandGehaltBasisFuer } from "@/lib/resolve/vorstand-gehalt-basis";
import { eigeneSponsorenFuer } from "@/lib/resolve/eigene-sponsoren";
import { sponsorOhneRangFuer } from "@/lib/resolve/sponsor-ohne-rang";
import { sponsorTreueFuer } from "@/lib/resolve/sponsor-treue";
import { sponsorVertragsformFuer } from "@/lib/resolve/sponsor-vertragsform";
import { sponsorScheinZielFuer } from "@/lib/resolve/sponsor-schein-ziel";
import { sponsorLosFuer } from "@/lib/resolve/sponsor-los";
import { startplatzLigaFuer } from "@/lib/resolve/startplatz-liga";
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";
import { startZieleFuer } from "@/lib/resolve/start-ziele";
import { marktwertModellFuer } from "@/lib/resolve/marktwert-modell";
import { marktwertAufschlagFuer } from "@/lib/resolve/marktwert-aufschlag";
import { marktwertNebelFuer } from "@/lib/resolve/marktwert-nebel";
import { auslandNiveauFuer } from "@/lib/resolve/ausland-niveau";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { schattenWertungFuer } from "@/lib/resolve/schatten-wertung";
import { auslandsAngeboteFuer } from "@/lib/resolve/auslands-angebote";
import { schattenHandschriftFuer } from "@/lib/resolve/schatten-handschrift";
import { vorstandFensterTopfFuer } from "@/lib/resolve/vorstand-fenster-topf";
import { auslandsPreisFuer } from "@/lib/resolve/auslands-preis";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { spielervermittlerFuer } from "@/lib/resolve/spielervermittler";
import { abloeseModellFuer } from "@/lib/resolve/abloese-modell";
import { transferlisteRegelFuer } from "@/lib/resolve/transferliste-regel";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { kaeuferGebotFuer } from "@/lib/resolve/kaeufer-gebot";
import { kaeuferVerfuegbarkeitFuer } from "@/lib/resolve/kaeufer-verfuegbarkeit";
import { gehaltsModellFuer } from "@/lib/resolve/gehalts-modell";
import { gehaltsMarktFuer } from "@/lib/resolve/gehalts-markt";
import { vertragsloseAngebotFuer } from "@/lib/resolve/vertragslose-angebot";
import { gehaltskurveFuer } from "@/lib/resolve/gehaltskurve";
import { forderungAufschlagFuer } from "@/lib/resolve/forderung-aufschlag";
import { entfaltungEinsatzFuer } from "@/lib/resolve/entfaltung-einsatz";
import { abbauBremseFuer } from "@/lib/resolve/abbau-bremse";
import { weltEntwicklungFuer } from "@/lib/resolve/welt-entwicklung";
import { auslandEntwicklungFuer } from "@/lib/resolve/ausland-entwicklung";
import { klassenAusgleichFuer } from "@/lib/resolve/klassen-ausgleich";
import { nachwuchsSchubFuer } from "@/lib/resolve/nachwuchs-schub";
import { leistungJeSpielFuer } from "@/lib/resolve/leistung-je-spiel";
import { ppEignungFuer } from "@/lib/resolve/pp-eignung";
import { altersRisikoFuer } from "@/lib/resolve/alters-risiko";
import { volkAlterungFuer } from "@/lib/resolve/volk-alterung";
import { entwicklungsplaetzeFuer } from "@/lib/resolve/entwicklungsplaetze";
import { verlaengerungLeistungFuer } from "@/lib/resolve/verlaengerung-leistung";
import { transferWechselFuer } from "@/lib/resolve/transfer-wechsel";
import { kiVormerkenFuer } from "@/lib/resolve/ki-vormerken";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { transferImmerFuer } from "@/lib/resolve/transfer-immer";
import { kaderAmWechselFuer } from "@/lib/resolve/kader-am-wechsel";
import { archivSaisonsFuer } from "@/lib/resolve/archiv-saisons";
import { kiDraftStoryFuer } from "@/lib/resolve/ki-draft-story";
import { kiDraftLoreFuer } from "@/lib/resolve/ki-draft-lore";
import { kiLoreMarktFuer } from "@/lib/resolve/ki-lore-markt";
import { bestechungFuer } from "@/lib/resolve/bestechung";
import { kiDraftTabelleFuer } from "@/lib/resolve/ki-draft-tabelle";

const t0 = Date.now();
const log = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s] ${m}`);
const persistence = createPersistenceService();
const lade = (saveId: string): GameState => {
  const save = persistence.getSaveById(saveId);
  if (!save) throw new Error(`Spielstand ${saveId} fehlt`);
  return save.gameState;
};
const fehler: string[] = [];
const auffaellig: string[] = [];
const ok = (bedingung: boolean, text: string) => {
  console.log(`${bedingung ? "  OK  " : " FEHL "} ${text}`);
  if (!bedingung) fehler.push(text);
};
const hinweis = (text: string) => {
  console.log(`  !!   ${text}`);
  auffaellig.push(text);
};

// ------------------------------------------------------------------------------------------------ Stempel

function roheSeasonState(saveId: string): Record<string, unknown> {
  const row = getDatabase().prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId) as { payload_json?: string | Uint8Array } | undefined;
  return row?.payload_json ? parseJsonSpalte<Record<string, unknown>>(row.payload_json) : {};
}

function kurz(wert: unknown): string {
  if (wert == null) return "–";
  const w = wert as Record<string, unknown>;
  if (typeof wert !== "object") return String(wert);
  const teile: string[] = [];
  if (typeof w.seasonId === "string") teile.push(String(w.seasonId).replace("season-", "S"));
  for (const k of ["regel", "version", "pp", "ergebnis", "ppTagesanker", "verletzung", "teamAnteilMax", "laufzeitForderung", "aufAbsteiger"]) {
    if (w[k] !== undefined) teile.push(`${k}=${String(w[k])}`);
  }
  if (Array.isArray(w.wechsel)) teile.push(`wechsel=${(w.wechsel as Array<Record<string, unknown>>).map((x) => `${String(x.ab ?? "∅").replace(/^season-\d+-matchday-/, "md")}:${String(x.format ?? x.regel ?? (x.besitz != null ? `besitz=${x.besitz}` : "?"))}`).join(",")}`);
  if (w.modi && typeof w.modi === "object") {
    const werte = Object.values(w.modi as Record<string, string>);
    teile.push(`solo=${werte.filter((x) => x === "solo").length}/team=${werte.filter((x) => x === "team").length}`);
  }
  if (w.aufAbsteigerPlaetze && typeof w.aufAbsteigerPlaetze === "object") teile.push(`plaetze=${Object.keys(w.aufAbsteigerPlaetze).length}`);
  return teile.join(" ") || JSON.stringify(wert).slice(0, 80);
}

export type StempelZeile = { regel: string; roh: string; geladen: string; abfrage: string };

function stempelTabelle(saveId: string): { saison: string; spieltag: string; zeilen: StempelZeile[] } {
  const roh = roheSeasonState(saveId);
  const gs = lade(saveId);
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  const md = gs.matchdayState?.matchdayId ?? null;
  const z = (regel: string, feld: string | null, abfrage: string): StempelZeile => ({
    regel,
    roh: feld ? kurz(roh[feld]) : "",
    geladen: feld ? kurz(ss[feld]) : "",
    abfrage,
  });
  const wr = (name: Parameters<typeof wirtschaftsRegel>[1]) => wirtschaftsRegel(gs, name);
  const rohW = (roh.wirtschaftsRegeln ?? null) as Record<string, unknown> | null;
  const ladW = (ss.wirtschaftsRegeln ?? null) as Record<string, unknown> | null;
  const modi = WERTUNGS_MODUS_BEIDE.map((d) => wertungsModusFuer(gs, d));
  const rohM = (roh.marketingRegel ?? null) as Record<string, unknown> | null;
  const ladM = (ss.marketingRegel ?? null) as Record<string, unknown> | null;
  const zeilen: StempelZeile[] = [
    z("wertungEinMass", "wertungEinMass", wertungEinMassFuer(gs, md)),
    z("wertungsModi", "wertungsModi", `solo=${modi.filter((m) => m === "solo").length}/team=${modi.filter((m) => m === "team").length} (${WERTUNGS_MODUS_BEIDE.length} mit beiden Modi)`),
    z("kapitaenRegel", "kapitaenRegel", `arena=${kapitaenArenaAktiv(gs)} verletzungHalb=${kapitaenVerletzungHalbiert(gs)}`),
    z("kapitaensProfil", "kapitaensProfil", kapitaensProfilFuer(gs)),
    z("battlefieldFormat", "battlefieldFormat", battlefieldFormatFuer(gs, md)),
    z("basketballRegel", "basketballRegel", `${basketballRegelFuer(gs, md)} (Umschlag ${basketballFormatFuer(gs, md)})`),
    z("kampfRegel", "kampfRegel", kampfRegelFuer(gs, md)),
    z("formRegel", "formRegel", formRegelFuer(gs)),
    z("zeitfahrenStrecke", "zeitfahrenStrecke", zeitfahrenStreckeFuer(gs, md)),
    z("bahnKontakt", "bahnKontakt", bahnKontaktFuer(gs, md)),
    z("takeshiKurs", "takeshiKurs", takeshiKursFuer(gs, md)),
    z("climbingRoute", "climbingRoute", climbingRouteFuer(gs, md)),
    // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): je Disziplin ein Stempel.
    z("showcaseFormat", "showcaseFormat", buehneInhaltFuer(gs, "showcase", md)),
    z("wettessenFormat", "wettessenFormat", buehneInhaltFuer(gs, "wettessen", md)),
    z("speedSchachFormat", "speedSchachFormat", buehneInhaltFuer(gs, "speed-schach", md)),
    // DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): ein Stempel fuer Showcase, Speed-Schach, Eiskunstlauf, Fechten, Tennis.
    z("dauerRegel", "dauerRegel", dauerRegelFuer(gs, md)),
    {
      regel: "wirtschaftsRegeln.laufzeitForderung",
      roh: rohW ? `${kurz({ seasonId: rohW.seasonId })} ${String(rohW.laufzeitForderung ?? "–")}` : "–",
      geladen: ladW ? `${kurz({ seasonId: ladW.seasonId })} ${String(ladW.laufzeitForderung ?? "–")}` : "–",
      abfrage: wr("laufzeitForderung"),
    },
    {
      regel: "wirtschaftsRegeln.aufAbsteiger",
      roh: rohW ? `${String(rohW.aufAbsteiger ?? "–")} plaetze=${Object.keys((rohW.aufAbsteigerPlaetze as object | undefined) ?? {}).length}` : "–",
      geladen: ladW ? `${String(ladW.aufAbsteiger ?? "–")} plaetze=${Object.keys((ladW.aufAbsteigerPlaetze as object | undefined) ?? {}).length}` : "–",
      abfrage: wr("aufAbsteiger"),
    },
    {
      regel: "wirtschaftsRegeln (übrige)",
      roh: rohW ? ["quote", "anker", "kernschutz", "toepfeS1", "restgehalt", "verkaufSchwellen", "vertragsPlan"].map((k) => `${k}=${String(rohW[k] ?? "–")}`).join(" ") : "–",
      geladen: "",
      abfrage: (["quote", "anker", "kernschutz", "toepfeS1", "restgehalt", "verkaufSchwellen", "vertragsPlan"] as const).map((k) => `${k}=${wr(k)}`).join(" "),
    },
    {
      regel: "marketingRegel.teamAnteilMax",
      roh: rohM ? `${kurz({ seasonId: rohM.seasonId, regel: rohM.regel })} max=${String(rohM.teamAnteilMax ?? "–")}` : "–",
      geladen: ladM ? `${kurz({ seasonId: ladM.seasonId, regel: ladM.regel })} max=${String(ladM.teamAnteilMax ?? "–")}` : "–",
      abfrage: `aktiv=${marketingAktiv(gs)} max=${teamAnteilMaxFuer(gs)}`,
    },
    {
      // FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts): quelle, Zahl der gezogenen Spiele, Varianten.
      regel: "formatVarianten",
      roh: formatVariantenKurz(roh.formatVarianten as FormatVariantenStempel | undefined),
      geladen: formatVariantenKurz(ss.formatVarianten as FormatVariantenStempel | undefined),
      abfrage: (gs.season.matchdayIds ?? [])
        .flatMap((id) => spieltagsPlan(gs, id).map((d) => [id, d] as const))
        .map(([id, d]) => formatAnzeigeFuer(gs, d, id) ? `${id.replace(/^season-\d+-matchday-/, "md")}:${formatAnzeigeFuer(gs, d, id)!.marke}` : null)
        .filter(Boolean)
        .join(", ") || "–",
    },
    z("hockeyTorwart", "hockeyTorwart", hockeyTorwartFuer(gs, md)),
    z("moralAbsage", "moralAbsage", moralAbsageFuer(gs, md)),
    z("climbingMauersturm", "climbingMauersturm", climbingMauersturmFuer(gs, md)),
    z("climbingWertung", "climbingWertung", climbingWertungFuer(gs, md)),
    z("kiUeberschussKauf", "kiUeberschussKauf", kiUeberschussKaufFuer(gs, md)),
    z("klubHaltung", "klubHaltung", klubHaltungFuer(gs, md)),
    z("kaufRechnung", "kaufRechnung", kaufRechnungFuer(gs, md)),
    z("fensterUeberhang", "fensterUeberhang", fensterUeberhangFuer(gs, md)),
    z("gemeinsamerMarkt", "gemeinsamerMarkt", gemeinsamerMarktFuer(gs, md)),
    z("auslandPreisGleich", "auslandPreisGleich", auslandPreisGleichFuer(gs, md)),
    z("erstVerlaengern", "erstVerlaengern", erstVerlaengernFuer(gs, md)),
    z("sponsorZielTausch", "sponsorZielTausch", sponsorZielTauschFuer(gs, md)),
    z("kiVertragsMass", "kiVertragsMass", kiVertragsMassFuer(gs, md)),
    z("gehaltsFalle", "gehaltsFalle", gehaltsFalleFuer(gs, md)),
    z("abstiegsKlausel", "abstiegsKlausel", abstiegsKlauselFuer(gs, md)),
    z("verletzungsSchaden", "verletzungsSchaden", verletzungsSchadenFuer(gs, md)),
    z("potenzialSchaden", "potenzialSchaden", potenzialSchadenFuer(gs, md)),
    z("verlaengernVorVerkauf", "verlaengernVorVerkauf", verlaengernVorVerkaufFuer(gs, md)),
    z("moralLeistung", "moralLeistung", moralLeistungFuer(gs, md)),
    z("kiVerkaufLeistung", "kiVerkaufLeistung", kiVerkaufLeistungFuer(gs, md)),
    z("weltBoerse", "weltBoerse", weltBoerseFuer(gs, md)),
    z("notReserve", "notReserve", notReserveFuer(gs, md)),
    z("forderungsGrenze", "forderungsGrenze", forderungsGrenzeFuer(gs, md)),
    z("erloesNachFreigabe", "erloesNachFreigabe", erloesNachFreigabeFuer(gs, md)),
    z("auslandBuchung", "auslandBuchung", auslandBuchungFuer(gs, md)),
    z("apronScharf", "apronScharf", apronScharfFuer(gs, md)),
    z("ligageld", "ligageld", ligageldFuer(gs, md)),
    z("geldRest", "geldRest", geldRestFuer(gs, md)),
    z("geldPlanKosten", "geldPlanKosten", geldPlanKostenFuer(gs, md)),
    z("geldLuecken", "geldLuecken", geldLueckenFuer(gs, md)),
    z("kaufMitAbfindung", "kaufMitAbfindung", kaufMitAbfindungFuer(gs, md)),
    z("menschenRegel", "menschenRegel", menschenRegelFuer(gs, md)),
    z("managerKarussell", "managerKarussell", managerKarussellFuer(gs, md)),
    z("saisonKalender", "saisonKalender", saisonKalenderFuer(gs, md)),
    z("lohnWachstum", "lohnWachstum", lohnWachstumFuer(gs, md)),
    z("lohnKlassen", "lohnKlassen", lohnKlassenFuer(gs, md)),
    z("lohnUnten", "lohnUnten", lohnUntenFuer(gs, md)),
    z("gebaeudeUeberschuss", "gebaeudeUeberschuss", gebaeudeUeberschussFuer(gs, md)),
    z("gebaeudeArten", "gebaeudeArten", gebaeudeArtenFuer(gs, md)),
    z("gebaeudeWerte", "gebaeudeWerte", gebaeudeWerteFuer(gs, md)),
    z("lohnGebiet", "lohnGebiet", lohnGebietFuer(gs, md)),
    z("abgabeAufloesung", "abgabeAufloesung", abgabeAufloesungFuer(gs, md)),
    z("vertragAufloesen", "vertragAufloesen", vertragAufloesenFuer(gs, md)),
    z("aufloesungOhneMarktwert", "aufloesungOhneMarktwert", aufloesungOhneMarktwertFuer(gs, md)),
    z("abgangsRegeln", "abgangsRegeln", abgangsRegelnFuer(gs, md)),
    z("vertragsendeOhneGeld", "vertragsendeOhneGeld", vertragsendeOhneGeldFuer(gs, md)),
    z("vorvertrag", "vorvertrag", vorvertragFuer(gs, md)),
    z("tvGeldSpieltag", "tvGeldSpieltag", tvGeldSpieltagFuer(gs, md)),
    z("vertrauenAktuell", "vertrauenAktuell", vertrauenAktuellFuer(gs, md)),
    z("ereignisse", "ereignisse", ereignisseFuer(gs, md)),
    z("marketingAktionen", "marketingAktionen", marketingAktionenFuer(gs, md)),
    z("handgeldAufschlag", "handgeldAufschlag", handgeldAufschlagFuer(gs, md)),
    z("angebotsRegel", "angebotsRegel", angebotsRegelFuer(gs, md)),
    z("verletzungsQuote", "verletzungsQuote", verletzungsQuoteFuer(gs, md)),
    z("laufzeitPlan", "laufzeitPlan", laufzeitPlanFuer(gs, md)),
    z("kaderErsatz", "kaderErsatz", kaderErsatzFuer(gs, md)),
    z("verlaengerungPlan", "verlaengerungPlan", verlaengerungPlanFuer(gs, md)),
    z("vertragsMitte", "vertragsMitte", vertragsMitteFuer(gs, md)),
    z("fruehVerlaengern", "fruehVerlaengern", fruehVerlaengernFuer(gs, md)),
    z("auslandsVerletzungen", "auslandsVerletzungen", auslandsVerletzungenFuer(gs, md)),
    z("vkWeg", "vkWeg", vkWegFuer(gs, md)),
    z("kaufHaltbar", "kaufHaltbar", kaufHaltbarFuer(gs, md)),
    z("gehaltPuffer", "gehaltPuffer", gehaltPufferFuer(gs, md)),
    z("gehaltAusKasse", "gehaltAusKasse", gehaltAusKasseFuer(gs, md)),
    z("starLohn", "starLohn", starLohnFuer(gs, md)),
    z("gehaltsPoker", "gehaltsPoker", gehaltsPokerFuer(gs, md)),
    z("mehrWechsel", "mehrWechsel", mehrWechselFuer(gs, md)),
    z("verkaeuferWichtigkeit", "verkaeuferWichtigkeit", verkaeuferWichtigkeitFuer(gs, md)),
    z("angebotsStreuung", "angebotsStreuung", angebotsStreuungFuer(gs, md)),
    z("kaeuferEinstieg", "kaeuferEinstieg", kaeuferEinstiegFuer(gs, md)),
    z("listenStimmung", "listenStimmung", listenStimmungFuer(gs, md)),
    z("vermittlerAngebot", "vermittlerAngebot", vermittlerAngebotRegelFuer(gs, md)),
    z("kapitaenVerletzt", "kapitaenVerletzt", kapitaenVerletztFuer(gs, md)),
    z("marktwertVerletzung", "marktwertVerletzung", marktwertVerletzungFuer(gs, md)),
    z("sozialBaustein", "sozialBaustein", sozialBausteinFuer(gs, md)),
    z("eingriffeRegel", "eingriffeRegel", eingriffeRegelFuer(gs, md)),
    z("zurufWirkung", "zurufWirkung", zurufWirkungFuer(gs, md)),
    z("charakterAnweisungen", "charakterAnweisungen", charakterAnweisungenFuer(gs, md)),
    z("normalPreis", "normalPreis", normalPreisFuer(gs, md)),
    z("geldVerteilung", "geldVerteilung", geldVerteilungFuer(gs, md)),
    z("einnahmenFans", "einnahmenFans", einnahmenFansFuer(gs, md)),
    z("topstarFans", "topstarFans", topstarFansFuer(gs, md)),
    z("marketingWachstum", "marketingWachstum", marketingWachstumFuer(gs, md)),
    z("tvAufschlag", "tvAufschlag", tvAufschlagFuer(gs, md)),
    z("tvLeistung", "tvLeistung", tvLeistungFuer(gs, md)),
    z("auslandAufAbstieg", "auslandAufAbstieg", auslandAufAbstiegFuer(gs, md)),
    z("sponsorMix", "sponsorMix", sponsorMixFuer(gs, md)),
    z("sponsorSterneGewicht", "sponsorSterneGewicht", sponsorSterneGewichtFuer(gs, md)),
    z("sponsorTypen", "sponsorTypen", sponsorTypenFuer(gs, md)),
    z("platzLeistung", "platzLeistung", platzLeistungFuer(gs, md)),
    z("ispyRuhe", "ispyRuhe", ispyRuheFuer(gs, md)),
    z("schiriNachsicht", "schiriNachsicht", schiriNachsichtFuer(gs, md)),
    z("kartenStrafen", "kartenStrafen", kartenStrafenFuer(gs, md)),
    z("praegung", "praegung", praegungFuer(gs, md)),
    z("dirtySport", "dirtySport", dirtySportFuer(gs, md)),
    z("einsatzPp", "einsatzPp", einsatzPpFuer(gs, md)),
    z("streitZeit", "streitZeit", streitZeitFuer(gs, md)),
    z("wettessenKoennen", "wettessenKoennen", wettessenKoennenFuer(gs, md)),
    z("ausweichen", "ausweichen", ausweichenFuer(gs, md)),
    z("wettessenGerichte", "wettessenGerichte", wettessenGerichteFuer(gs, md)),
    z("tauziehen", "tauziehen", tauziehenFuer(gs, md)),
    z("ispyGemeinsam", "ispyGemeinsam", ispyGemeinsamFuer(gs, md)),
    z("mvsSkala", "mvsSkala", mvsSkalaFuer(gs, md)),
    z("mvsErsatz", "mvsErsatz", mvsErsatzFuer(gs, md)),
    z("kiAngebote", "kiAngebote", kiAngeboteFuer(gs, md)),
    z("kiFehlkauf", "kiFehlkauf", kiFehlkaufFuer(gs, md)),
    z("kiOhneTausch", "kiOhneTausch", kiOhneTauschFuer(gs, md)),
    z("wechselGehalt", "wechselGehalt", wechselGehaltFuer(gs, md)),
    z("auslandDirektkauf", "auslandDirektkauf", auslandDirektkaufFuer(gs, md)),
    z("kiDirektAusland", "kiDirektAusland", kiDirektAuslandFuer(gs, md)),
    z("kiMarktListe", "kiMarktListe", kiMarktListeFuer(gs, md)),
    z("auslandMarkt", "auslandMarkt", auslandMarktFuer(gs, md)),
    z("auslandsGm", "auslandsGm", auslandsGmFuer(gs, md)),
    z("auslandVolleKader", "auslandVolleKader", auslandVolleKaderFuer(gs, md)),
    z("auslandBesteFreie", "auslandBesteFreie", auslandBesteFreieFuer(gs, md)),
    z("auslandSchutz", "auslandSchutz", auslandSchutzFuer(gs, md)),
    z("kaufBedarf", "kaufBedarf", kaufBedarfFuer(gs, md)),
    z("auslandLohn", "auslandLohn", auslandLohnFuer(gs, md)),
    z("kiKlubWissen", "kiKlubWissen", kiKlubWissenFuer(gs, md)),
    z("kaderTraining", "kaderTraining", kaderTrainingFuer(gs, md)),
    z("kiKraefte", "kiKraefte", kiKraefteFuer(gs, md)),
    z("wachstumsBremse", "wachstumsBremse", wachstumsBremseFuer(gs, md)),
    z("trainingsHaerte", "trainingsHaerte", trainingsHaerteFuer(gs, md)),
    z("wachstumsFormel", "wachstumsFormel", wachstumsFormelFuer(gs, md)),
    z("potenzialUnsicher", "potenzialUnsicher", potenzialUnsicherFuer(gs)),
    z("wortZaehlt", "wortZaehlt", wortZaehltFuer(gs, md)),
    z("kampfRollen", "kampfRollen", kampfRollenFuer(gs, md)),
    z("minidmSchuetzen", "minidmSchuetzen", minidmSchuetzenFuer(gs, md)),
    z("battlefieldBund", "battlefieldBund", battlefieldBundFuer(gs, md)),
    z("draftRuecklageFest", "draftRuecklageFest", draftRuecklageFestFuer(gs, md)),
    z("kaderSymmetrie", "kaderSymmetrie", kaderSymmetrieFuer(gs, md)),
    z("mindestkaderAusnahme", "mindestkaderAusnahme", mindestkaderAusnahmeFuer(gs, md)),
    z("ersatzDeckel", "ersatzDeckel", ersatzDeckelFuer(gs, md)),
    z("kiNotkader", "kiNotkader", kiNotkaderFuer(gs, md)),
    z("kiNachwuchs", "kiNachwuchs", kiNachwuchsFuer(gs, md)),
    z("kaderSicherung", "kaderSicherung", kaderSicherungFuer(gs, md)),
    z("saisonKredit", "saisonKredit", saisonKreditFuer(gs, md)),
    z("klubGeldplan", "klubGeldplan", klubGeldplanFuer(gs, md)),
    z("handelsklub", "handelsklub", handelsklubFuer(gs, md)),
    z("stammHalten", "stammHalten", stammHaltenFuer(gs, md)),
    z("kiKaufpreis", "kiKaufpreis", kiKaufpreisFuer(gs, md)),
    z("kaufMitVertrag", "kaufMitVertrag", kaufMitVertragFuer(gs, md)),
    z("zinsen", "zinsen", zinsenFuer(gs, md)),
    z("geldverleiher", "geldverleiher", geldverleiherFuer(gs, md)),
    z("vereinslosSofort", "vereinslosSofort", vereinslosSofortFuer(gs, md)),
    z("abschlussBestaetigung", "abschlussBestaetigung", abschlussBestaetigungFuer(gs, md)),
    z("geldGebiet", "geldGebiet", geldGebietFuer(gs, md)),
    z("attributSkala", "attributSkala", attributSkalaFuer(gs)),
    z("draftGehaltRahmen", "draftGehaltRahmen", draftGehaltRahmenFuer(gs, md)),
    z("vorstandRegler", "vorstandRegler", vorstandReglerFuer(gs, md)),
    z("draftGeld", "draftGeld", draftGeldFuer(gs, md)),
    z("auslandKader", "auslandKader", auslandKaderFuer(gs, md)),
    z("kaderNachBedarf", "kaderNachBedarf", kaderNachBedarfFuer(gs, md)),
    z("kiGeldNutzen", "kiGeldNutzen", kiGeldNutzenFuer(gs, md)),
    z("kiDuell", "kiDuell", kiDuellFuer(gs, md)),
    z("kiTrainingLage", "kiTrainingLage", kiTrainingLageFuer(gs, md)),
    z("kiKlubPflege", "kiKlubPflege", kiKlubPflegeFuer(gs, md)),
    z("klubPlanRegel", "klubPlanRegel", klubPlanRegelFuer(gs, md)),
    z("kiBeobachter", "kiBeobachter", kiBeobachterFuer(gs, md)),
    z("kiFensterPlan", "kiFensterPlan", kiFensterPlanFuer(gs, md)),
    z("interesseStufen", "interesseStufen", interesseStufenFuer(gs, md)),
    z("kiDraftPlan", "kiDraftPlan", kiDraftPlanFuer(gs, md)),
    z("draftApron", "draftApron", draftApronFuer(gs, md)),
    z("draftRestgeld", "draftRestgeld", draftRestgeldFuer(gs, md)),
    z("kiDraftAlter", "kiDraftAlter", kiDraftAlterFuer(gs, md)),
    z("klubGedaechtnis", "klubGedaechtnis", klubGedaechtnisFuer(gs, md)),
    z("vermittlerBieter", "vermittlerBieter", vermittlerBieterFuer(gs, md)),
    z("klubNutzen", "klubNutzen", klubNutzenFuer(gs, md)),
    z("klubPaket", "klubPaket", klubPaketFuer(gs, md)),
    z("klubGespraech", "klubGespraech", klubGespraechFuer(gs, md)),
    z("kreditGespraech", "kreditGespraech", kreditGespraechFuer(gs, md)),
    z("klubAbmachungen", "klubAbmachungen", klubAbmachungenFuer(gs, md)),
    z("klauselRueckkauf", "klauselRueckkauf", klauselRueckkaufFuer(gs, md)),
    z("leihe", "leihe", leiheFuer(gs, md)),
    z("auslandLeihe", "auslandLeihe", auslandLeiheFuer(gs, md)),
    z("kadergeldOhneBau", "kadergeldOhneBau", kadergeldOhneBauFuer(gs, md)),
    z("spannenSaat", "spannenSaat", spannenSaatFuer(gs, md)),
    z("draftGehaltSpanne", "draftGehaltSpanne", draftGehaltSpanneFuer(gs, md)),
    z("draftLaufzeit", "draftLaufzeit", draftLaufzeitFuer(gs, md)),
    z("draftVerhandlung", "draftVerhandlung", draftVerhandlungFuer(gs, md)),
    z("vertragsPunkte", "vertragsPunkte", vertragsPunkteFuer(gs, md)),
    z("erfolgsGehalt", "erfolgsGehalt", erfolgsGehaltFuer(gs, md)),
    z("kiScoutZiel", "kiScoutZiel", kiScoutZielFuer(gs, md)),
    z("teamKern", "teamKern", teamKernFuer(gs, md)),
    z("eigeneSponsoren", "eigeneSponsoren", eigeneSponsorenFuer(gs, md)),
    z("sponsorOhneRang", "sponsorOhneRang", sponsorOhneRangFuer(gs, md)),
    z("sponsorTreue", "sponsorTreue", sponsorTreueFuer(gs, md)),
    z("sponsorVertragsform", "sponsorVertragsform", sponsorVertragsformFuer(gs, md)),
    z("sponsorScheinZiel", "sponsorScheinZiel", sponsorScheinZielFuer(gs, md)),
    z("startplatzLiga", "startplatzLiga", startplatzLigaFuer(gs, md)),
    z("sponsorLos", "sponsorLos", sponsorLosFuer(gs, md)),
    z("startZiele", "startZiele", startZieleFuer(gs, md)),
    z("sponsorNachDraft", "sponsorNachDraft", sponsorNachDraftFuer(gs)),
    z("vorstandGehaltBasis", "vorstandGehaltBasis", vorstandGehaltBasisFuer(gs, md)),
    z("auslandGehaltWelt", "auslandGehaltWelt", auslandGehaltWeltFuer(gs, md)),
    z("auslandGeld", "auslandGeld", auslandGeldFuer(gs, md)),
    z("scoutDuell", "scoutDuell", scoutDuellFuer(gs, md)),
    z("scoutSpannen", "scoutSpannen", scoutSpannenFuer(gs, md)),
    z("scoutKraft", "scoutKraft", scoutKraftFuer(gs, md)),
    z("abloeseRaten", "abloeseRaten", abloeseRatenFuer(gs, md)),
    z("transferGeldSofort", "transferGeldSofort", transferGeldSofortFuer(gs, md)),
    z("sommerGeld", "sommerGeld", sommerGeldFuer(gs, md)),
    z("verkaufsWege", "verkaufsWege", verkaufsWegeFuer(gs, md)),
    z("verhandlungGeduld", "verhandlungGeduld", verhandlungGeduldFuer(gs, md)),
    z("verhandlungSpielraum", "verhandlungSpielraum", verhandlungSpielraumFuer(gs, md)),
    z("verhandlungInteressen", "verhandlungInteressen", verhandlungInteressenFuer(gs, md)),
    z("verhandlungSpieler", "verhandlungSpieler", verhandlungSpielerFuer(gs, md)),
    z("gehaltsNachlass", "gehaltsNachlass", gehaltsNachlassFuer(gs, md)),
    z("lageAusgleich", "lageAusgleich", lageAusgleichFuer(gs, md)),
    z("spielerWuensche", "spielerWuensche", spielerWuenscheFuer(gs, md)),
    z("leistungsGehaltRegel", "leistungsGehaltRegel", leistungsGehaltFuer(gs, md)),
    z("alterLaufzeitRegel", "alterLaufzeitRegel", alterLaufzeitFuer(gs, md)),
    z("verhandlungKlauseln", "verhandlungKlauseln", verhandlungKlauselnFuer(gs, md)),
    z("angebotsTisch", "angebotsTisch", angebotsTischFuer(gs, md)),
    z("zuHaben", "zuHaben", zuHabenFuer(gs, md)),
    z("vertragslosWeiterverkauf", "vertragslosWeiterverkauf", vertragslosWeiterverkaufFuer(gs, md)),
    z("einsatzBoni", "einsatzBoni", einsatzBoniFuer(gs, md)),
    z("kiKaeufer", "kiKaeufer", kiKaeuferFuer(gs, md)),
    z("handgeldNurFrei", "handgeldNurFrei", handgeldNurFreiFuer(gs, md)),
    z("handgeldMarktwert", "handgeldMarktwert", handgeldMarktwertFuer(gs, md)),
    z("auslandsMarktpreis", "auslandsMarktpreis", auslandsMarktpreisFuer(gs, md)),
    z("auslandReichtum", "auslandReichtum", auslandReichtumFuer(gs, md)),
    z("marktwertModell", "marktwertModell", marktwertModellFuer(gs, md)),
    z("marktwertAufschlag", "marktwertAufschlag", marktwertAufschlagFuer(gs, md)),
    z("marktwertNebel", "marktwertNebel", marktwertNebelFuer(gs, md)),
    z("gastRueckfall", "gastRueckfall", gastRueckfallFuer(gs, md)),
    z("arenaKern", "arenaKern", arenaKernFuer(gs, md)),
    z("arenaStart", "arenaStart", arenaStartFuer(gs, md)),
    z("arenaSpreizung", "arenaSpreizung", arenaSpreizungFuer(gs, md)),
    z("tdmFormat", "tdmFormat", tdmFormatFuer(gs, md)),
    z("staffelFormat", "staffelFormat", staffelFormatFuer(gs, md)),
    z("staffelStrecke", "staffelStrecke", staffelStreckeFuer(gs, md)),
    z("fechtenPlanke", "fechtenPlanke", fechtenPlankeFuer(gs, md)),
    z("kampfartNachtrag", "kampfartNachtrag", kampfartNachtragFuer(gs, md)),
    z("podKampfart", "podKampfart", podKampfartFuer(gs, md)),
    z("spurtTackleNaehe", "spurtTackleNaehe", spurtTackleNaeheFuer(gs, md)),
    z("spurtDraengeln", "spurtDraengeln", spurtDraengelnFuer(gs, md)),
    z("duellPaarung", "duellPaarung", duellPaarungFuer(gs, md)),
    z("takeshiPool", "takeshiPool", takeshiPoolFuer(gs, md)),
    z("showcaseRegel", "showcaseRegel", showcaseRegelFuer(gs, md)),
    z("kampfLeicht", "kampfLeicht", kampfLeichtFuer(gs, md)),
    z("tdmRollenAufstellung", "tdmRollenAufstellung", tdmRollenAufstellungFuer(gs, md)),
    z("tdmFaellt", "tdmFaellt", tdmFaelltFuer(gs, md)),
    z("tdmAngriffstempo", "tdmAngriffstempo", tdmAngriffstempoFuer(gs, md)),
    z("tdmWendigkeit", "tdmWendigkeit", tdmWendigkeitFuer(gs, md)),
    z("tdmSammeln", "tdmSammeln", tdmSammelnFuer(gs, md)),
    z("tdmAnteile", "tdmAnteile", tdmAnteileFuer(gs, md)),
    z("kiDraftClaude", "kiDraftClaude", kiDraftClaudeFuer(gs, md)),
    z("transferMitte", "transferMitte", transferMitteFuer(gs, md)),
    z("verhandlungRegel", "verhandlungRegel", verhandlungRegelFuer(gs, md)),
    z("handgeldRegel", "handgeldRegel", handgeldRegelFuer(gs, md)),
    z("laufzeitTendenz", "laufzeitTendenz", laufzeitTendenzFuer(gs, md)),
    z("marktPreisGleich", "marktPreisGleich", marktPreisGleichFuer(gs, md)),
    z("geldKreislauf", "geldKreislauf", geldKreislaufFuer(gs, md)),
    z("vereinslosAbloese", "vereinslosAbloese", vereinslosAbloeseFuer(gs, md)),
    z("abloeseBracket", "abloeseBracket", abloeseBracketFuer(gs, md)),
    z("schattenWelt", "schattenWelt", schattenWeltFuer(gs, md)),
    z("apronRegel", "apronRegel", apronRegelFuer(gs, md)),
    z("schattenBremse", "schattenBremse", schattenBremseFuer(gs, md)),
    z("auslandNiveau", "auslandNiveau", auslandNiveauFuer(gs, md)),
    z("karriereEnde", "karriereEnde", karriereEndeFuer(gs, md)),
    z("verletzungsFolgen", "verletzungsFolgen", verletzungsFolgenFuer(gs, md)),
    z("spielerLeiden", "spielerLeiden", spielerLeidenFuer(gs, md)),
    z("verletzungsKatalog", "verletzungsKatalog", verletzungsKatalogFuer(gs, md)),
    z("rehaVerletzung", "rehaVerletzung", rehaVerletzungFuer(gs, md)),
    z("verletzungsMoment", "verletzungsMoment", verletzungsMomentFuer(gs, md)),
    z("schattenWertung", "schattenWertung", schattenWertungFuer(gs, md)),
    z("auslandsAngebote", "auslandsAngebote", auslandsAngeboteFuer(gs, md)),
    z("schattenHandschrift", "schattenHandschrift", schattenHandschriftFuer(gs, md)),
    z("vorstandFensterTopf", "vorstandFensterTopf", vorstandFensterTopfFuer(gs, md)),
    z("auslandsPreis", "auslandsPreis", auslandsPreisFuer(gs, md)),
    z("aufstiegPlayoff", "aufstiegPlayoff", aufstiegPlayoffFuer(gs, md)),
    z("spielervermittler", "spielervermittler", spielervermittlerFuer(gs, md)),
    z("abloeseModell", "abloeseModell", abloeseModellFuer(gs, md)),
    z("transferlisteRegel", "transferlisteRegel", transferlisteRegelFuer(gs, md)),
    z("alterRegel", "alterRegel", alterRegelFuer(gs, md)),
    z("kaeuferGebot", "kaeuferGebot", kaeuferGebotFuer(gs, md)),
    z("kaeuferVerfuegbarkeit", "kaeuferVerfuegbarkeit", kaeuferVerfuegbarkeitFuer(gs, md)),
    z("gehaltskurve", "gehaltskurve", gehaltskurveFuer(gs, md)),
    z("gehaltsModell", "gehaltsModell", gehaltsModellFuer(gs, md)),
    z("gehaltsMarkt", "gehaltsMarkt", gehaltsMarktFuer(gs, md)),
    z("vertragsloseAngebot", "vertragsloseAngebot", vertragsloseAngebotFuer(gs, md)),
    z("forderungAufschlag", "forderungAufschlag", forderungAufschlagFuer(gs, md)),
    z("entfaltungEinsatz", "entfaltungEinsatz", entfaltungEinsatzFuer(gs, md)),
    z("abbauBremse", "abbauBremse", abbauBremseFuer(gs, md)),
    z("vorstandZielPool", "vorstandZielPool", vorstandZielPoolFuer(gs, md)),
    z("weltEntwicklung", "weltEntwicklung", weltEntwicklungFuer(gs, md)),
    z("auslandEntwicklung", "auslandEntwicklung", auslandEntwicklungFuer(gs, md)),
    z("nachwuchsSchub", "nachwuchsSchub", nachwuchsSchubFuer(gs, md)),
    z("leistungJeSpiel", "leistungJeSpiel", leistungJeSpielFuer(gs, md)),
    z("ppEignung", "ppEignung", ppEignungFuer(gs, md)),
    z("klassenAusgleich", "klassenAusgleich", klassenAusgleichFuer(gs, md)),
    z("altersRisiko", "altersRisiko", altersRisikoFuer(gs, md)),
    z("volkAlterung", "volkAlterung", volkAlterungFuer(gs, md)),
    z("entwicklungsplaetze", "entwicklungsplaetze", entwicklungsplaetzeFuer(gs, md)),
    z("verlaengerungLeistung", "verlaengerungLeistung", verlaengerungLeistungFuer(gs, md)),
    z("transferWechsel", "transferWechsel", transferWechselFuer(gs, md)),
    z("transferImmer", "transferImmer", transferImmerFuer(gs, md)),
    z("kaderAmWechsel", "kaderAmWechsel", kaderAmWechselFuer(gs, md)),
    z("kaufZusage", "kaufZusage", kaufZusageFuer(gs, md)),
    z("verlaengertSperre", "verlaengertSperre", verlaengertSperreFuer(gs, md)),
    z("lieblingZiel", "lieblingZiel", lieblingZielFuer(gs, md)),
    z("kiVormerken", "kiVormerken", kiVormerkenFuer(gs, md)),
    z("angebotVorgang", "angebotVorgang", angebotVorgangFuer(gs, md)),
    z("archivSaisons", "archivSaisons", archivSaisonsFuer(gs, md)),
    z("startVertrauen", "startVertrauen", startVertrauenFuer(gs, md)),
    z("kiMindestkader", "kiMindestkader", kiMindestkaderFuer(gs, md)),
    z("kiDraftStory", "kiDraftStory", kiDraftStoryFuer(gs, md)),
    z("kiDraftLore", "kiDraftLore", kiDraftLoreFuer(gs, md)),
    z("kiLoreMarkt", "kiLoreMarkt", kiLoreMarktFuer(gs, md)),
    z("kiDraftTabelle", "kiDraftTabelle", kiDraftTabelleFuer(gs, md)),
    z("kiDraftKleinBudget", "kiDraftKleinBudget", kiDraftKleinBudgetFuer(gs, md)),
    z("spielerBeziehungenRegel", "spielerBeziehungenRegel", spielerBeziehungenRegelFuer(gs, md)),
    z("klubVerhaeltnis", "klubVerhaeltnis", klubVerhaeltnisAktivFuer(gs, md) ? "neu" : "alt"),
    z("juryRegel", "juryRegel", juryRegelFuer(gs, md)),
    z("pusteRegel", "pusteRegel", pusteRegelFuer(gs, md)),
    z("schubDuellRegel", "schubDuellRegel", schubDuellRegelFuer(gs, md)),
    z("formkartenStaerke", "formkartenStaerke", formkartenStaerkeFuer(gs, md)),
    z("schiriRegel", "schiriRegel", schiriRegelFuer(gs, md)),
    z("persoenlichkeitsRegel", "persoenlichkeitsRegel", persoenlichkeitsRegelFuer(gs, md)),
    z("breakingFormat", "breakingFormat", breakingFormatFuer(gs, md)),
    z("basketballPuste", "basketballPuste", basketballPusteFuer(gs, md)),
    z("basketballRebound", "basketballRebound", basketballReboundFuer(gs, md)),
    z("climbingFormat", "climbingFormat", climbingFormatFuer(gs, md)),
    z("trainingsWunsch", "trainingsWunsch", trainingsWunschFuer(gs, md)),
    z("saisonZuwachsDeckel", "saisonZuwachsDeckel", saisonZuwachsDeckelFuer(gs, md)),
    z("scoutAuftragRegel", "scoutAuftragRegel", scoutAuftragRegelFuer(gs, md)),
    z("scoutTempo", "scoutTempo", scoutTempoFuer(gs, md)),
    z("scoutTrupp", "scoutTrupp", scoutTruppFuer(gs, md)),
    z("budgetHebel", "budgetHebel", budgetHebelFuer(gs, md)),
    z("vorstandZielZusage", "vorstandZielZusage", vorstandZielZusageFuer(gs, md)),
    z("vorstandEinZiel", "vorstandEinZiel", vorstandEinZielFuer(gs, md)),
    z("verhandlungstisch", "verhandlungstisch", verhandlungstischFuer(gs, md)),
    z("dreiPunkte", "dreiPunkte", dreiPunkteFuer(gs, md)),
    z("zeitfahrenRundfahrt", "zeitfahrenRundfahrt", zeitfahrenRundfahrtFuer(gs, md)),
    z("streckenAbschnitte", "streckenAbschnitte", streckenAbschnitteFuer(gs, md)),
    z("zeitfahrenEtappenProfil", "zeitfahrenEtappenProfil", zeitfahrenEtappenProfilFuer(gs, md)),
    z("zeitfahrenEtappenLaenge", "zeitfahrenEtappenLaenge", zeitfahrenEtappenLaengeFuer(gs, md)),
    z("zeitfahrenKontaktNaehe", "zeitfahrenKontaktNaehe", zeitfahrenKontaktNaeheFuer(gs, md)),
    z("zeitfahrenEchteKarte", "zeitfahrenEchteKarte", zeitfahrenEchteKarteFuer(gs, md)),
    z("wertungsSkalen (pp/ergebnis/tagesanker)", "wertungsSkalen", `pp=${ppSkalaModus(gs, md)} ergebnis=${ergebnisSkalaVersionFuer(gs)} tagesanker=${ppTagesankerFuer(gs, md)}`),
    z("sponsorRegel", "sponsorRegel", sponsorRegelFuer(gs)),
    z("formkartenRegel", "formkartenRegel", formkartenRegelFuer(gs)),
    z("trainingsVorlieben", "trainingsVorlieben", String(trainingsVorliebenAktivFuer(gs))),
    z("arenaRegel", "arenaRegel", String(arenaAktiv(gs))),
    z("medaillenRegel", "medaillenRegel", String(medaillenAktiv(gs))),
    z("marketingRegel", "marketingRegel", String(marketingAktiv(gs))),
    z("kreditRegel", "kreditRegel", `raten=${kreditRatenAktiv(gs)}`),
    z("entwicklungsRegel", "entwicklungsRegel", entwicklungsRegelFuer(gs)),
    z("belastungsRegel", "belastungsRegel", belastungsRegelFuer(gs)),
    z("finanzenJeSpieltag", "finanzenJeSpieltag", ""),
    z("ausruestungRegel", "ausruestungRegel", JSON.stringify(ausruestungRegelFuer(gs, md))),
    z("ruhmRegel", "ruhmRegel", ruhmRegelFuer(gs, md)),
    z("transferBilanzRegel", "transferBilanzRegel", `${transferBilanzRegelFuer(gs, md)} wirkt=${transferBilanzWirktFuer(gs, md)}`),
    z("vorstandGespraechRegel", "vorstandGespraechRegel", vorstandGespraechRegelFuer(gs, md)),
    z("vorstandVerhandlung", "vorstandVerhandlung", vorstandVerhandlungFuer(gs, md)),
    z("vorstandBaufreigabe", "vorstandBaufreigabe", vorstandBaufreigabeFuer(gs, md)),
    z("kiKreditAnfrage", "kiKreditAnfrage", kiKreditAnfrageFuer(gs, md)),
    z("kiVorstandVerhandlung", "kiVorstandVerhandlung", kiVorstandVerhandlungFuer(gs, md)),
    z("bauzeitRegel", "bauzeitRegel", `${bauzeitRegelFuer(gs, md)} wirkt=${bauzeitWirktFuer(gs, md)}`),
    z("bestechung", "bestechung", bestechungFuer(gs, md)),
  ];
  return { saison: gs.season.id, spieltag: md ?? "–", zeilen };
}

function druckeStempel(saveId: string, out?: string) {
  const t = stempelTabelle(saveId);
  console.log(`\nStempel ${saveId} — ${t.saison}, ${t.spieltag}`);
  console.log(`| Regel | Platte | geladen | Abfrage |\n|---|---|---|---|`);
  for (const zeile of t.zeilen) console.log(`| ${zeile.regel} | ${zeile.roh} | ${zeile.geladen} | ${zeile.abfrage} |`);
  if (out) fs.writeFileSync(out, `${JSON.stringify(t, null, 2)}\n`);
  return t;
}

// ------------------------------------------------------------------------------------------------ Hilfen

function formatVariantenKurz(s: FormatVariantenStempel | undefined | null): string {
  if (!s) return "–";
  const spiele = Object.values(s.ziehung ?? {}).flatMap((x) => Object.entries(x));
  const varianten = spiele.filter(([d, f]) => f !== ({ spurt: "klassisch", hockey: "feld", breaking: "tagteam" } as Record<string, string>)[d]).length;
  return `${s.seasonId.replace("season-", "S")} quelle=${s.quelle} spiele=${spiele.length} varianten=${varianten} wertung=${JSON.stringify(s.wertung ?? {})}${s.standardAb ? ` standardAb=${s.standardAb}` : ""}`;
}

/** Fingerabdruck der GEBUCHTEN Zeilen einer Saison (Spieltag-, Disziplin- und Spielerzeilen). */
function gebuchtHash(gs: GameState, seasonId: string, nurSpieltag?: string): { hash: string; spieltage: number; disziplinZeilen: number; spielerZeilen: number } {
  // Nach dem Saisonwechsel liegen die gebuchten Zeilen der Vorsaison nur noch im Archiv (`seasonSnapshots[].matchdayResults` usw.).
  const live = (gs.seasonState.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  const archiv = (gs.seasonState.seasonSnapshots ?? []).find((s) => s.seasonId === seasonId);
  const ss = live || !archiv ? gs.seasonState : archiv;
  const mr = (ss.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && (!nurSpieltag || r.matchdayId === nurSpieltag)).sort((a, b) => a.id.localeCompare(b.id));
  const ids = new Set(mr.map((r) => r.id));
  // Vergangene Saisons stehen verdichtet im Archiv (`lib/season/rueckblick-kompakt.ts`): Disziplin-Zeilen ohne `id` und ohne Punkte, Auftritte nur noch als
  // Summen je Spieler. Darum wird auf beiden Seiten genau das verglichen, was die Verdichtung behaelt.
  const dr = (ss.disciplineResults ?? [])
    .filter((r) => ids.has(r.matchdayResultId))
    .map((r) => [r.matchdayResultId, r.teamId, r.disciplineId, r.formModifier ?? null].join("|"))
    .sort();
  const roh = ((ss.playerDisciplinePerformances ?? []) as PlayerDisciplinePerformanceRecord[]).filter((r) => (r.matchdayResultId ? ids.has(r.matchdayResultId) : !nurSpieltag && r.seasonId === seasonId));
  const gespeichert = !nurSpieltag && "auftrittsSummen" in ss ? (ss.auftrittsSummen as ReturnType<typeof auftrittsSummen> | undefined) : undefined;
  const summen = [...(gespeichert ?? auftrittsSummen(roh))].sort((a, b) => `${a.playerId}|${a.teamId}`.localeCompare(`${b.playerId}|${b.teamId}`));
  const hash = createHash("sha256").update(JSON.stringify([mr, dr, summen])).digest("hex").slice(0, 12);
  return { hash, spieltage: mr.length, disziplinZeilen: dr.length, spielerZeilen: summen.reduce((n, x) => n + x.auftritte, 0) };
}

function nanPfade(wert: unknown, pfad: string, aus: string[], tiefe = 0) {
  if (aus.length > 20 || tiefe > 8) return;
  if (typeof wert === "number") {
    if (!Number.isFinite(wert)) aus.push(`${pfad}=${wert}`);
    return;
  }
  if (Array.isArray(wert)) wert.forEach((x, i) => nanPfade(x, `${pfad}[${i}]`, aus, tiefe + 1));
  else if (wert && typeof wert === "object") for (const [k, v] of Object.entries(wert)) nanPfade(v, `${pfad}.${k}`, aus, tiefe + 1);
}

function pruefeNaN(gs: GameState, wo: string) {
  const aus: string[] = [];
  nanPfade(gs.teams.map((t) => ({ id: t.teamId, cash: t.cash, budget: t.budget })), "teams", aus);
  nanPfade(gs.seasonState.standings, "standings", aus);
  nanPfade(gs.contracts.map((c) => ({ id: c.playerId, s: (c as unknown as { salary?: number }).salary })), "contracts", aus);
  ok(aus.length === 0, `${wo}: kein NaN/Infinity in Kasse, Budget, Saisonstand, Gehalt${aus.length ? ` (${aus.slice(0, 5).join(", ")})` : ""}`);
}

function spieltagsPlan(gs: GameState, matchdayId: string): string[] {
  const e = (gs.seasonState.disciplineSchedule ?? []).find((x) => x.matchdayId === matchdayId && x.seasonId === gs.season.id);
  return [e?.discipline1?.disciplineId, e?.discipline2?.disciplineId].filter((x): x is string => Boolean(x));
}

// ------------------------------------------------------------------------------------------------ Spieltage

async function spieltage(saveId: string, anzahl: string) {
  const start = lade(saveId);
  const sid = start.season.id;
  const mds = start.season.matchdayIds;
  let i = Math.max(0, mds.indexOf(start.matchdayState.matchdayId));
  const ende = anzahl === "rest" ? mds.length : Math.min(mds.length, i + Number(anzahl));
  const protokoll: Array<Record<string, unknown>> = [];
  for (; i < ende; i += 1) {
    const vor = lade(saveId);
    if (vor.season.id !== sid) break;
    const matchdayId = vor.matchdayState.matchdayId;
    const plan = spieltagsPlan(vor, matchdayId);
    const umschlag = Object.fromEntries(plan.map((d) => [d, arenaFormatByDisciplineId(vor, matchdayId, d) ?? null]));
    const tsStart = Date.now();
    const lauf = await runLocalMatchdayAutoRun(
      {
        saveId, seasonId: sid, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
        options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus: "quick-sim" },
      },
      persistence,
    );
    const vorlaufSchritt = lauf.steps.find((s) => s.key === "arena_vorlauf");
    const weg = String((vorlaufSchritt?.metrics as Record<string, unknown> | undefined)?.quickSimWeg ?? "–");
    ok(lauf.ok, `${matchdayId} [${plan.join(" + ")}] Auto-Run ok (Vorlauf ${weg}, ${((Date.now() - tsStart) / 1000).toFixed(0)}s)${lauf.ok ? "" : `: ${lauf.blockingReasons.slice(0, 4).join(" | ")}`}`);
    if (weg === "chromium_rueckfall") throw new Error("Quick-Sim fiel auf Chromium zurueck — Abbruch (kein Chromium in diesem Lauf)");
    if (!lauf.ok) break;
    const adv = await executeMatchdayAdvance({ saveId, seasonId: sid, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    ok(Boolean(adv.ok && adv.applied), `${matchdayId} Spieltagswechsel${adv.applied ? "" : `: ${adv.blockingReasons.join(" | ")}`}`);
    const nach = lade(saveId);
    // Jede Disziplin gebucht: je Team eine Zeile je Seite, Quelle Arena/Pod, kein Ausfall.
    const mr = (nach.seasonState.matchdayResults ?? []).find((r) => r.seasonId === sid && r.matchdayId === matchdayId);
    const dr = (nach.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === mr?.id);
    const quellen: Record<string, Record<string, number>> = {};
    let ausfall = 0;
    for (const r of dr) {
      const q = (quellen[r.disciplineId] ??= {});
      q[r.resolutionSource ?? "pps"] = (q[r.resolutionSource ?? "pps"] ?? 0) + 1;
      if ((r.warnings ?? []).some((w) => /arena_ausgefallen|ausgefallen/.test(w))) ausfall += 1;
    }
    const teams = nach.teams.length;
    for (const d of plan) {
      const anzahlZeilen = Object.values(quellen[d] ?? {}).reduce((a, b) => a + b, 0);
      ok(anzahlZeilen === teams, `${matchdayId} ${d}: ${anzahlZeilen}/${teams} Teamzeilen gebucht (Quellen ${JSON.stringify(quellen[d] ?? {})})`);
      if ((quellen[d]?.pps ?? 0) > 0) hinweis(`${matchdayId} ${d}: ${quellen[d]!.pps} Zeilen mit Quelle pps (kein Arena-Ergebnis)`);
    }
    ok(ausfall === 0, `${matchdayId}: keine Ausfall-Warnung an Disziplinzeilen (${ausfall})`);
    const snap = (nach.seasonState.matchdayResolveSnapshots ?? []).filter((s) => s.seasonId === sid && s.matchdayId === matchdayId && s.bookedAt);
    const vorlauf = snap.at(-1)?.arenaVorlauf ?? null;
    const eintraege = Object.entries(vorlauf?.disziplinen ?? {});
    ok(
      eintraege.length === 0 || eintraege.every(([, e]) => e.status === "arena" && Boolean(e.eingabeHash)),
      `${matchdayId}: Vorlauf ${vorlauf?.status ?? "–"}, ${eintraege.map(([d, e]) => `${d}=${e.status}${e.eingabeHash ? "#" + e.eingabeHash.slice(0, 6) : ""}`).join(" ") || "keine Arena-Disziplin im Snapshot"}`,
    );
    // FORMAT-VARIANTEN (29.11.): je Disziplin die Marke (Spielplan/Einsatzliste/Arena) gegen das, was gebucht und gereist ist.
    const formate: Record<string, string> = {};
    for (const d of plan) {
      const a = formatAnzeigeFuer(nach, d, matchdayId);
      if (!a) continue;
      formate[d] = a.marke;
      const u = umschlag[d] as Record<string, unknown> | null;
      if (d === "spurt" && formatVariantenRegieren(nach, d, matchdayId)) ok(u?.spurtFormat === a.formatId, `${matchdayId} ${a.marke}: Umschlag spurtFormat=${String(u?.spurtFormat)}`);
      if (d === "hockey") {
        ok((u?.hockeyModus === "shootout") === (a.formatId === "shootout"), `${matchdayId} ${a.marke}: Umschlag hockeyModus=${String(u?.hockeyModus ?? "–")}`);
        if (a.formatId === "shootout") {
          const zeilen = (nach.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === mr?.id && r.disciplineId === "hockey");
          const modi = new Set(zeilen.map((r) => (r as unknown as { wertungsModus?: string }).wertungsModus ?? "–"));
          ok(modi.size === 1 && modi.has(hockeyWertungFuer(nach, matchdayId)), `${matchdayId} ${a.marke}: gebucht im Modus ${[...modi].join("/")} (Abfrage ${hockeyWertungFuer(nach, matchdayId)}), hockeyModusFuer=${hockeyModusFuer(nach, matchdayId)}`);
        }
      }
      if (d === "breaking") ok(u?.breaking === a.formatId, `${matchdayId} ${a.marke}: Umschlag breaking=${String(u?.breaking)}`);
      if (d === "gewichtheben") {
        ok((u?.gewichthebenFormat === "schicht") === (a.formatId === "schicht"), `${matchdayId} ${a.marke}: Umschlag gewichthebenFormat=${String(u?.gewichthebenFormat ?? "–")}`);
        if (a.formatId === "schicht") {
          const zeilen = (nach.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === mr?.id && r.disciplineId === "gewichtheben");
          const modi = new Set(zeilen.map((r) => (r as unknown as { wertungsModus?: string }).wertungsModus ?? "–"));
          const erwartet = wertungsModusFuer(nach, "gewichtheben", matchdayId);
          // Motor-Standard ist Solo: Team muss ausdruecklich im Umschlag stehen.
          ok(erwartet !== "team" || u?.wertungsModus?.gewichtheben === "team", `${matchdayId} ${a.marke}: Team-Score im Umschlag (${JSON.stringify(u?.wertungsModus ?? null)})`);
          ok(modi.size === 1 && modi.has(erwartet ?? "–"), `${matchdayId} ${a.marke}: gebucht im Modus ${[...modi].join("/")} (Abfrage ${erwartet})`);
        }
      }
      if (d === "basketball") {
        ok((u?.basketballFormat === "dreier") === (a.formatId === "dreier"), `${matchdayId} ${a.marke}: Umschlag basketballFormat=${String(u?.basketballFormat ?? "–")}`);
        if (a.formatId === "dreier") {
          const zeilen = (nach.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === mr?.id && r.disciplineId === "basketball");
          const modi = new Set(zeilen.map((r) => (r as unknown as { wertungsModus?: string }).wertungsModus ?? "–"));
          const erwartet = wertungsModusFuer(nach, "basketball", matchdayId);
          ok(modi.size === 1 && modi.has(erwartet ?? "–"), `${matchdayId} ${a.marke}: gebucht im Modus ${[...modi].join("/")} (Abfrage ${erwartet}), Umschlag wertungsModus=${JSON.stringify(u?.wertungsModus ?? null)}`);
        }
      }
    }
    if (Object.keys(formate).length) log(`${matchdayId} Formate: ${Object.values(formate).join(" | ")}`);
    const umschlagNach = Object.fromEntries(plan.map((d) => [d, arenaFormatByDisciplineId(nach, matchdayId, d) ?? null]));
    ok(JSON.stringify(umschlag) === JSON.stringify(umschlagNach), `${matchdayId}: Umschlag vor/nach Buchung gleich ${JSON.stringify(umschlag)}`);
    pruefeNaN(nach, matchdayId);
    protokoll.push({ matchdayId, plan, umschlag, formate, quellen, vorlauf: vorlauf ? { status: vorlauf.status, disziplinen: Object.fromEntries(eintraege.map(([d, e]) => [d, { status: e.status, hash: e.eingabeHash ?? null }])) } : null, weg });
  }
  return protokoll;
}

// ------------------------------------------------------------------------------------------------ Saisonende

async function saisonende(saveId: string, mitKauflauf: boolean) {
  const vor = lade(saveId);
  const sid = vor.season.id;
  const gebuchtVor = gebuchtHash(vor, sid);
  const gebuchtVorjahr = vor.season.id.replace(/(\d+)$/, (m) => String(Number(m) - 1));
  const vorjahrVor = gebuchtHash(vor, gebuchtVorjahr);
  log(`Saisonende ${sid}: gebucht ${JSON.stringify(gebuchtVor)}`);
  const kaderVor = new Map(vor.teams.map((t) => [t.teamId, vor.rosters.filter((r) => r.teamId === t.teamId).length]));
  const startZeit = new Date().toISOString();

  const comp = await runLocalSeasonCompletion({ saveId, seasonId: sid, source: "sqlite", execute: true, dryRun: false, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN }, persistence);
  ok(Boolean(comp.ok && comp.applied), `Saisonabschluss ok=${comp.ok} applied=${comp.applied} ${comp.blockingReasons?.join("|") ?? ""}`);
  const nachComp = lade(saveId);
  const sponsorCash = getSeasonSponsorCashByTeam(nachComp);
  const medaillen = nachComp.seasonState.medaillenVergabe ?? null;
  const medaillenGeld = Object.values(medaillen?.geldJeTeam ?? {}).reduce((a, x) => a + x.medaillen + x.farbe, 0);
  log(`Sponsor-Cash Teams ${sponsorCash.size}, Σ ${[...sponsorCash.values()].reduce((a, b) => a + b, 0).toFixed(1)}; Medaillen-Vergabe ${medaillen?.seasonId ?? "–"} (${medaillen?.medaillen.length ?? 0} Medaillen, ${medaillen?.farbMeister.length ?? 0} Farb-Meister, Σ ${medaillenGeld.toFixed(1)} C)`);
  if (medaillenAktiv(vor)) ok(medaillen?.seasonId === sid && (medaillen?.medaillen.length ?? 0) > 0, `Medaillen ${sid} gebucht (Regel an)`);
  else ok(medaillen?.seasonId !== sid, `keine Medaillen ${sid} (Regel aus)`);

  const tw = await advanceSeasonTransitionToTransferWindow(persistence.getSaveById(saveId)!, persistence);
  log(`Verträge öffnen: applied=${(tw as { applied?: boolean }).applied} Schritt ${String(tw.transition.currentStep)} ${(tw.blockingReasons ?? []).join(",")}`);
  const kette: string[] = [];
  for (let versuch = 0; versuch < 14; versuch += 1) {
    const save = persistence.getSaveById(saveId)!;
    if (save.gameState.season.id !== sid) break;
    const pv = await buildPreSeasonWorkflowPreview(save, persistence);
    const schritt = (pv as unknown as { steps?: Array<{ stepId: string; confirmToken?: string; blockingReasons?: string[]; status?: string }> }).steps?.find((s) => s.stepId === "next_season_setup");
    if (schritt?.confirmToken && !(schritt.blockingReasons ?? []).length) {
      const start = await applyPreSeasonNextSeasonSetup(save, schritt.confirmToken, persistence);
      ok(Boolean(start.applied), `Neue Saison starten: applied=${start.applied} ${(start.blockingReasons ?? []).join("|")}`);
      for (const w of start.warnings ?? []) if (/fehler|error|failed|\bnan\b/i.test(w)) hinweis(`Saisonwechsel-Warnung: ${w}`);
      break;
    }
    if (!isSeasonEndPhase(save.gameState.gamePhase)) {
      ok(false, `Kette steht ausserhalb des Saisonendes (${save.gameState.gamePhase}), next_season_setup blockiert: ${(schritt?.blockingReasons ?? []).join(",")}`);
      break;
    }
    const von = String(buildSeasonTransitionPreview(save).transition.currentStep);
    const adv = await advanceSeasonTransitionStep(save, persistence);
    kette.push(`${von}→${String(adv.transition.currentStep)}${adv.applied ? "" : `(halt: ${adv.blockingReasons.join(",")})`}`);
    if (!adv.applied) {
      ok(false, `Kette haelt bei ${von}: ${adv.blockingReasons.join(",")} / next_season_setup: ${(schritt?.blockingReasons ?? []).join(",")}`);
      break;
    }
  }
  log(`Kette: ${kette.join(" | ")}`);
  const neu = lade(saveId);
  const sid2 = neu.season.id;
  ok(sid2 !== sid, `Saison gewechselt ${sid} → ${sid2} (Phase ${neu.gamePhase}, ${neu.matchdayState.matchdayId})`);

  if (mitKauflauf && sid2 !== sid) {
    const tk = Date.now();
    const erg = await fuehreKiPreseasonLaufAus({ saveId, seasonId: sid2, scope: { room: null, participant: null, activeOwnerId: null }, persistence });
    const run = erg.body.run as unknown as Record<string, unknown> | undefined;
    ok(erg.succeeded || erg.body.skipped === true, `KI-Kauflauf ${String(run?.status ?? erg.body.reason)} Käufe=${String(run?.transferBuysApplied)} Verkäufe=${String(run?.transferSellsApplied)} (${((Date.now() - tk) / 1000).toFixed(0)}s)`);
    const warn = ((run?.warnings as string[] | undefined) ?? []).map(String);
    const harte = warn.filter((w) => /error|fehler|exception|failed|\bnan\b|undefined/i.test(w));
    if (harte.length) hinweis(`KI-Kauflauf: ${harte.length} Fehler-Warnungen, z. B. ${harte.slice(0, 5).join(" || ")}`);
  }

  const g = lade(saveId);
  const gebuchtNach = gebuchtHash(g, sid);
  ok(gebuchtNach.hash === gebuchtVor.hash, `gebuchte Spieltage ${sid} unverändert (${gebuchtVor.hash} → ${gebuchtNach.hash}, ${gebuchtNach.spieltage} Spieltage, ${gebuchtNach.disziplinZeilen} Disziplin-, ${gebuchtNach.spielerZeilen} Spielerzeilen)`);
  const vorjahrNach = gebuchtHash(g, gebuchtVorjahr);
  ok(vorjahrNach.hash === vorjahrVor.hash, `gebuchte Spieltage ${gebuchtVorjahr} unverändert (${vorjahrVor.hash} → ${vorjahrNach.hash})`);
  ok(gebuchtHash(g, sid2).spieltage === 0, `${sid2}: noch kein Spieltag gebucht`);
  const standings = Object.values(g.seasonState.standings ?? {}) as unknown as Array<Record<string, unknown>>;
  const nichtNull = standings.filter((s) => Object.entries(s).some(([k, v]) => typeof v === "number" && /point|punkt|score|wins|siege|played/i.test(k) && v !== 0));
  ok(standings.length === g.teams.length && nichtNull.length === 0, `Saisonstand ${sid2}: ${standings.length} Teams, alle Punkte 0 (${nichtNull.length} abweichend)`);
  // Auf-/Absteiger: Erwartungsrang ganz unten bzw. ganz oben.
  const logBewegung = findLeagueMovementLog(g, sid);
  const raenge = berechneErwartungsraenge(g);
  const ligaGroesse = (teamId: string) => g.teams.filter((t) => getLeagueOf(g, t.teamId) === getLeagueOf(g, teamId)).length;
  const auf = (logBewegung?.promotedTeamIds ?? []).map((id) => `${id}:${raenge[id]}/${ligaGroesse(id)}`);
  const ab = (logBewegung?.relegatedTeamIds ?? []).map((id) => `${id}:${raenge[id]}`);
  const k = logBewegung?.promotedTeamIds.length ?? 0;
  ok(
    k > 0 && (logBewegung?.promotedTeamIds ?? []).every((id) => (raenge[id] ?? 0) > ligaGroesse(id) - k) && (logBewegung?.relegatedTeamIds ?? []).every((id) => (raenge[id] ?? 99) <= (logBewegung?.relegatedTeamIds.length ?? 0)),
    `Erwartungsrang Aufsteiger unten [${auf.join(", ")}], Absteiger oben [${ab.join(", ")}]`,
  );
  // Transfers: Verkäufe ohne Kadergrößen-Bremse (nur berichten), Käufe, Verträge.
  // Die Transferhistorie ist nicht nach Zeit sortiert: neu ist, was nach dem Start dieses Laufs geschah.
  const neueTransfers = (g.transferHistory as unknown as Array<{ transferType?: string; fromTeamId?: string | null; toTeamId?: string | null; source?: string | null; happenedAt?: string }>).filter((t) => (t.happenedAt ?? "") >= startZeit);
  const art: Record<string, number> = {};
  for (const t of neueTransfers) art[`${t.transferType}:${t.source ?? "?"}`] = (art[`${t.transferType}:${t.source ?? "?"}`] ?? 0) + 1;
  log(`Transfers seit Saisonende: ${neueTransfers.length} ${JSON.stringify(art)}`);
  const kaderNach = g.teams.map((t) => g.rosters.filter((r) => r.teamId === t.teamId).length);
  log(`Kader nach Wechsel: min ${Math.min(...kaderNach)} max ${Math.max(...kaderNach)} Ø ${(kaderNach.reduce((a, b) => a + b, 0) / kaderNach.length).toFixed(1)}; vorher min ${Math.min(...kaderVor.values())}`);
  const unterMin = g.teams.filter((t) => g.rosters.filter((r) => r.teamId === t.teamId).length < 8).map((t) => t.teamId);
  ok(unterMin.length === 0, `kein Kader unter dem Pflichtkader 8 nach Kauflauf (${unterMin.join(",") || "–"})`);
  pruefeNaN(g, `nach Saisonwechsel ${sid2}`);
  // Sponsor-Topf, Vorstand, Finanzen der neuen Saison.
  const sr = g.seasonState.sponsorRegel ?? null;
  log(`Sponsor ${sid2}: Regel ${sponsorRegelFuer(g)}, vorlaeufig ${sr?.vorlaeufig ? "ja" : "nein"}, eingefroren ${sr?.eingefroren ? "ja" : "nein"}, saisonfaktor ${String(sr?.saisonfaktor ?? "–")}`);
  const ohneSponsor = g.teams.filter((t) => !g.seasonState.sponsorContractsByTeamId?.[t.teamId]).map((t) => t.teamId);
  ok(ohneSponsor.length === 0, `${sid2}: jedes Team hat einen Sponsorvertrag (${ohneSponsor.join(",") || "–"})`);
  const vorstand = g.teams.map((t) => ({ teamId: t.teamId, stand: berechneVorstandBudgetStand(g, t.teamId) }));
  const kaputt = vorstand.filter((v) => !Number.isFinite(v.stand.wirksamerAnteil) || !Number.isFinite(v.stand.nochFrei) || (v.stand.vertrauen != null && !Number.isFinite(v.stand.vertrauen)));
  ok(kaputt.length === 0, `${sid2}: Vorstands-Freigabe je Team endlich (Quoten ${[...new Set(vorstand.map((v) => v.stand.wirksamerAnteil))].sort().join("/")})`);
  return { sid, sid2, gebuchtVor, gebuchtNach, kette, transfers: art, auf, ab, sponsorCash: Object.fromEntries(sponsorCash), medaillen: medaillen ? { seasonId: medaillen.seasonId, medaillen: medaillen.medaillen.length, farbMeister: medaillen.farbMeister.length, geld: medaillenGeld } : null };
}

// ------------------------------------------------------------------------------------------------ Neues Spiel

async function neuesSpiel() {
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const, sandbox: true };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const saveId = angelegt.save.saveId;
  const ki = applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [], ramonaTeamIds: [] });
  const { chooseSponsorOfferForAiTeams } = await import("@/lib/sponsor/sponsor-offer-service");
  persistence.saveSingleplayerState(saveId, chooseSponsorOfferForAiTeams(ki));
  log(`Neues Spiel ${saveId}: ${lade(saveId).teams.filter((t) => !t.humanControlled).length} KI-Teams`);
  const dr = await fuehreLigaSetupDraftAus({ persistence, saveId, seasonId: lade(saveId).season.id, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[e2e-neu]" });
  const g = lade(saveId);
  log(`Liga-Draft ${dr.status}, Kader Ø ${(g.rosters.length / g.teams.length).toFixed(1)}`);
  console.log(`SAVE_ID=${saveId}`);
  return saveId;
}

// ------------------------------------------------------------------------------------------------ Hash-Probe

function hashProbe(saveId: string) {
  // Der Eingabe-Hash muss das Format der Saison tragen: dieselbe Eingabe mit dem ALTEN Stempel (im Speicher getauscht) ergibt einen
  // ANDEREN Hash. Geprueft wird am letzten gebuchten Spieltag (der Hash fragt nur Fixtures und Kader des Spieltags, nicht die Disziplin).
  const g = lade(saveId);
  const sid = g.season.id;
  const md = [...g.season.matchdayIds].reverse().find((m) => (g.seasonState.matchdayResults ?? []).some((r) => r.matchdayId === m && r.seasonId === sid)) ?? g.matchdayState.matchdayId;
  const w = (feld: string, wert: Record<string, string>) => ({ [feld]: { seasonId: sid, wechsel: [{ ab: null, ...wert }] } });
  const alt: Record<string, Record<string, unknown>> = {
    "time-trial": { zeitfahrenStrecke: { seasonId: sid, regel: "alt" }, ...w("bahnKontakt", { format: "alt" }) },
    "takeshis-castle": { takeshiKurs: { seasonId: sid, regel: "alt" } },
    showcase: { showcaseFormat: { seasonId: sid, regel: "alt" } },
    wettessen: { wettessenFormat: { seasonId: sid, regel: "alt" } },
    "speed-schach": { speedSchachFormat: { seasonId: sid, regel: "alt" } },
    tdm: { kampfRegel: { seasonId: sid, regel: "alt" } },
    basketball: w("basketballRegel", { format: "puste" }),
    fechten: w("wertungEinMass", { regel: "alt" }),
    tennis: w("wertungEinMass", { regel: "alt" }),
    gewichtheben: w("wertungEinMass", { regel: "alt" }),
    breaking: w("breakingFormat", { format: "gauntlet" }),
    hockey: w("hockeyTorwart", { format: "alt" }),
    climbing: { ...w("climbingFormat", { format: "standard" }), climbingRoute: { seasonId: sid, regel: "kurz" } },
  };
  // Wertungsmodus: jede Disziplin, deren Modus diese Saison von der heutigen Zuordnung abweicht, gegen die heutige Zuordnung.
  const heuteModi = { wertungsModi: { seasonId: sid, quelle: "heute", modi: Object.fromEntries(WERTUNGS_MODUS_BEIDE.map((d) => [d, wertungsModusFuer({ ...g, seasonState: { ...g.seasonState, wertungsModi: null } } as GameState, d)])) } };
  const h = (gs: GameState, d: string) => berechneArenaEingabeHash({ gameState: gs, saveId, seasonId: sid, matchdayId: md, disciplineId: d, mutatoren: [] });
  for (const [d, tausch] of Object.entries(alt)) {
    const gAlt = { ...g, seasonState: { ...g.seasonState, ...tausch } } as GameState;
    const a = h(g, d);
    const b = h(gAlt, d);
    ok(a !== b, `Eingabe-Hash ${d} haengt am Stempel (${a.slice(0, 8)} → alt ${b.slice(0, 8)}), Umschlag neu ${JSON.stringify(arenaFormatByDisciplineId(g, md, d))} / alt ${JSON.stringify(arenaFormatByDisciplineId(gAlt, md, d))}`);
  }
  const gHeute = { ...g, seasonState: { ...g.seasonState, ...heuteModi } } as GameState;
  const anders = WERTUNGS_MODUS_BEIDE.filter((d) => wertungsModusFuer(g, d) !== wertungsModusFuer(gHeute, d));
  for (const d of anders) ok(h(g, d) !== h(gHeute, d), `Eingabe-Hash ${d} haengt am Wertungsmodus (${wertungsModusFuer(g, d)} statt ${wertungsModusFuer(gHeute, d)})`);
  log(`Wertungsmodus weicht in ${anders.length} Disziplinen von der heutigen Zuordnung ab: ${anders.join(", ")}`);
}

// ------------------------------------------------------------------------------------------------ main

async function main() {
  if (!process.env.OLY_APP_SQLITE_PATH?.startsWith("/tmp/")) throw new Error("OLY_APP_SQLITE_PATH muss auf eine Wegwerf-Kopie unter /tmp zeigen");
  const [befehl, saveId, arg] = process.argv.slice(2);
  const outIdx = process.argv.indexOf("--out");
  const out = outIdx > 0 ? process.argv[outIdx + 1] : undefined;
  let ergebnis: unknown = null;
  if (befehl === "stempel") ergebnis = druckeStempel(saveId!, out);
  else if (befehl === "alle-ki") {
    const g = lade(saveId!);
    persistence.saveSingleplayerState(saveId!, applyGameModeOwnership(g, { saveMode: "custom", chrisTeamIds: [], frankyTeamIds: [], ramonaTeamIds: [] }));
    log(`alle KI: Mensch-Teams jetzt ${lade(saveId!).teams.filter((t) => t.humanControlled).length}`);
  } else if (befehl === "spieltage") ergebnis = await spieltage(saveId!, arg ?? "1");
  else if (befehl === "saisonende") ergebnis = await saisonende(saveId!, !process.argv.includes("--ohne-kauflauf"));
  else if (befehl === "neu") ergebnis = await neuesSpiel();
  else if (befehl === "hash-probe") hashProbe(saveId!);
  else if (befehl === "gebucht") ergebnis = gebuchtHash(lade(saveId!), arg ?? lade(saveId!).season.id, process.argv[5]);
  else throw new Error(`Unbekannter Befehl ${befehl}`);
  if (out && befehl !== "stempel") fs.writeFileSync(out, `${JSON.stringify(ergebnis, null, 2)}\n`);
  else if (befehl === "gebucht") console.log(JSON.stringify(ergebnis));
  console.log(`\n${fehler.length} Fehler, ${auffaellig.length} Auffälligkeiten (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  for (const f of fehler) console.log(`FEHL: ${f}`);
  process.exit(fehler.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
