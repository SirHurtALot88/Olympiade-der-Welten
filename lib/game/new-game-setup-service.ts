import { stempleKlubPaketNeuesSpiel } from "@/lib/resolve/klub-paket";
import { stempleSponsorZielTauschNeuesSpiel } from "@/lib/resolve/sponsor-ziel-tausch";
import { stempleAbstiegsKlauselNeuesSpiel } from "@/lib/resolve/abstiegs-klausel";
import { stempleClimbingWertung } from "@/lib/resolve/climbing-wertung";
import { stempleClimbingMauersturmNeuesSpiel } from "@/lib/resolve/climbing-mauersturm";
import { stempleTvLeistungNeuesSpiel } from "@/lib/resolve/tv-leistung";
import { stempleKaderErsatzNeuesSpiel } from "@/lib/resolve/kader-ersatz";
import { istEinzelschrittDraftAktiv } from "@/lib/draft/liga-draft-modell";
import { potenzialStaerkeNeuesSpiel } from "@/lib/resolve/potenzial-staerke";
import { stemplePotenzialUnsicherNeuesSpiel } from "@/lib/resolve/potenzial-unsicher";
import { stempleMarktwertVerletzungNeuesSpiel } from "@/lib/resolve/marktwert-verletzung";
import { stempleGeldLuecken } from "@/lib/resolve/geld-luecken";
import { stempleKaufMitAbfindung } from "@/lib/resolve/kauf-mit-abfindung";
import { stempleForderungsGrenze } from "@/lib/resolve/forderungs-grenze";
import { stempleLeistungsGehaltNeuesSpiel } from "@/lib/resolve/leistungs-gehalt";
import { stempleAlterLaufzeitNeuesSpiel } from "@/lib/resolve/alter-laufzeit";
import { stempleManagerKarussellNeuesSpiel } from "@/lib/resolve/manager-karussell";
import { stempleVorstandZielPoolNeuesSpiel } from "@/lib/resolve/vorstand-ziel-pool";
import { stempleSponsorNachDraftNeuesSpiel } from "@/lib/resolve/sponsor-nach-draft";
import { stempleKlubVerhaeltnisNeuesSpiel } from "@/lib/resolve/klub-verhaeltnis";
import { stempleLohnWachstumNeuesSpiel } from "@/lib/resolve/lohn-wachstum";
import { stempleGebaeudeUeberschussNeuesSpiel } from "@/lib/resolve/gebaeude-ueberschuss";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { stempleKapitaenBeimAnlegen } from "@/lib/resolve/kapitaen-regel";
import { stempleKapitaensProfilBeimAnlegen } from "@/lib/resolve/kapitaens-profil";
import { stempleFeierBeimAnlegen } from "@/lib/feier/feier-regel";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleAwardsBeimAnlegen } from "@/lib/awards/awards-regel";
import { stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { stempleKreditRegelBeimAnlegen } from "@/lib/finance/kredit-raten";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { mitFreigeschaltetenFiguren, mitGeaendertenSpielern, vollendeWerkstattFiguren } from "@/lib/werkstatt/freigabe-spiel";
import type {
  DelegationStufe,
  GameMode,
  GameState,
  ScenarioType,
  SeasonState,
  Team,
  TeamControlMode,
} from "@/lib/data/olyDataTypes";
import { createNewGameFromPlayerBaseline } from "@/lib/players/player-baseline-service";
import { buildPlayerPotentialRecordsForSave } from "@/lib/progression/player-potential-service";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";
import { stampSponsorSystemVersion } from "@/lib/sponsor/sponsor-v3-offer-service";
import { fuehreKiBudgetGespraecheAus } from "@/lib/finance/vorstand-budget-gespraech";
import { stempleWirtschaftsRegelnBeimAnlegen } from "@/lib/resolve/wirtschafts-regeln";
import { startbudgetStaffelFuerNeuesSpiel } from "@/lib/resolve/startbudget-staffel";
import { startbudgetLigageldAnwenden } from "@/lib/resolve/startbudget-ligageld";
import { ligageldSchalter, stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { stempleDraftGehaltRahmenNeuesSpiel } from "@/lib/resolve/draft-gehalt-rahmen";
import { stempleDraftGehaltBodenNeuesSpiel } from "@/lib/resolve/draft-gehalt-boden";
import { stempleVorstandReglerNeuesSpiel } from "@/lib/resolve/vorstand-regler";
import { stempleDraftRuecklageFest } from "@/lib/resolve/draft-ruecklage-fest";
import { stempleVorstandEinZiel } from "@/lib/resolve/vorstand-ein-ziel";
import { stempleVorstandZielZusage } from "@/lib/resolve/vorstand-ziel-zusage";
import { stempleVerhandlungstischNeuesSpiel } from "@/lib/resolve/verhandlungstisch";
import { stempleErloesNachFreigabe } from "@/lib/resolve/erloes-nach-freigabe";
import { stempleDraftGeldNeuesSpiel } from "@/lib/resolve/draft-geld";
import { stempleAuslandKaderNeuesSpiel } from "@/lib/resolve/ausland-kader";
import { stempleKaderNachBedarfNeuesSpiel } from "@/lib/resolve/kader-nach-bedarf";
import { stempleVerkaufsWegeNeuesSpiel } from "@/lib/resolve/verkaufs-wege";
import { stempleGeldverleiherNeuesSpiel } from "@/lib/resolve/geldverleiher";
import { stempleMvsSkalaNeuesSpiel } from "@/lib/resolve/mvs-skala";
import { stempleMvsErsatzNeuesSpiel } from "@/lib/resolve/mvs-ersatz";
import { stempleKiGeldNutzenNeuesSpiel } from "@/lib/resolve/ki-geld-nutzen";
import { stempleKiDuellNeuesSpiel } from "@/lib/resolve/ki-duell";
import { stempleKiTrainingLageNeuesSpiel } from "@/lib/resolve/ki-training-lage";
import { stempleKiKlubPflegeNeuesSpiel } from "@/lib/resolve/ki-klub-pflege";
import { stempleHaltefristNeuesSpiel } from "@/lib/resolve/haltefrist";
import { stempleDuellPaarungNeuesSpiel } from "@/lib/resolve/duell-paarung";
import { stempleLageAusgleichNeuesSpiel } from "@/lib/resolve/lage-ausgleich";
import { stempleSpielerWuenscheNeuesSpiel } from "@/lib/resolve/spieler-wuensche";
import { stempleGehaltsPokerNeuesSpiel } from "@/lib/resolve/gehalts-poker";
import { stempleStarsHaltenNeuesSpiel } from "@/lib/resolve/stars-halten";
import { stempleKlubPlanRegelNeuesSpiel } from "@/lib/resolve/klub-plan";
import { stempleKiBeobachterNeuesSpiel } from "@/lib/resolve/ki-beobachter";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleInteresseStufenNeuesSpiel } from "@/lib/resolve/interesse-stufen";
import { stempleKiDraftPlanNeuesSpiel } from "@/lib/resolve/ki-draft-plan";
import { stempleKiStufenNeuesSpiel, type KiStufe } from "@/lib/resolve/ki-stufen";
import { stempleDraftApronNeuesSpiel } from "@/lib/resolve/draft-apron";
import { stempleDraftRestgeldNeuesSpiel } from "@/lib/resolve/draft-restgeld";
import { stempleKiDraftAlterNeuesSpiel } from "@/lib/resolve/ki-draft-alter";
import { stempleKlubGedaechtnisNeuesSpiel } from "@/lib/resolve/klub-gedaechtnis";
import { stempleVermittlerBieterNeuesSpiel } from "@/lib/resolve/vermittler-bieter";
import { stempleKlubGespraechNeuesSpiel } from "@/lib/resolve/klub-gespraech";
import { stempleKlubNutzenNeuesSpiel } from "@/lib/resolve/klub-nutzen";
import { stempleKreditGespraechNeuesSpiel } from "@/lib/resolve/kredit-gespraech";
import { stempleKlubAbmachungenNeuesSpiel } from "@/lib/resolve/klub-abmachungen";
import { stempleKlauselRueckkaufNeuesSpiel } from "@/lib/resolve/klausel-rueckkauf";
import { stempleAuslandLeiheNeuesSpiel } from "@/lib/resolve/ausland-leihe";
import { stempleLeiheNeuesSpiel } from "@/lib/resolve/leihe";
import { stempleKadergeldOhneBauNeuesSpiel } from "@/lib/resolve/kadergeld-ohne-bau";
import { stempleGehaltAusKasseNeuesSpiel } from "@/lib/resolve/gehalt-aus-kasse";
import { stempleKiScoutZielNeuesSpiel } from "@/lib/resolve/ki-scout-ziel";
import { stempleTeamKernNeuesSpiel } from "@/lib/resolve/team-kern";
import { stempleSponsorLos } from "@/lib/resolve/sponsor-los";
import { stempleMoralLeistungNeuesSpiel } from "@/lib/resolve/moral-leistung";
import { stempleArenaSpreizungNeuesSpiel } from "@/lib/resolve/arena-spreizung";
import { stemplePlatzLeistungNeuesSpiel } from "@/lib/resolve/platz-leistung";
import { stempleSpurtDraengelnNeuesSpiel } from "@/lib/resolve/spurt-draengeln";
import { stempleIspyRuheNeuesSpiel } from "@/lib/resolve/ispy-ruhe";
import { stempleSchiriNachsichtNeuesSpiel } from "@/lib/resolve/schiri-nachsicht";
import { stempleKartenStrafenNeuesSpiel } from "@/lib/resolve/karten-strafen";
import { stemplePraegungNeuesSpiel } from "@/lib/resolve/praegung";
import { stempleAusweichen } from "@/lib/resolve/ausweichen";
import { stempleDirtySportNeuesSpiel } from "@/lib/resolve/dirty-sport";
import { stempleEinsatzPpNeuesSpiel } from "@/lib/resolve/einsatz-pp";
import { stempleWettessenGerichteNeuesSpiel } from "@/lib/resolve/wettessen-gerichte";
import { stempleTauziehenNeuesSpiel } from "@/lib/resolve/tauziehen";
import { stempleStreitZeitNeuesSpiel } from "@/lib/resolve/streit-zeit";
import { stempleWettessenKoennenNeuesSpiel } from "@/lib/resolve/wettessen-koennen";
import { stempleIspyGemeinsamNeuesSpiel } from "@/lib/resolve/ispy-gemeinsam";
import { stempleKiVerkaufLeistungNeuesSpiel } from "@/lib/resolve/ki-verkauf-leistung";
import { stempleKiNachwuchsNeuesSpiel } from "@/lib/resolve/ki-nachwuchs";
import { stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";
import { stempleGebaeudeArtenNeuesSpiel } from "@/lib/resolve/gebaeude-arten";
import { stempleGebaeudeWerteNeuesSpiel } from "@/lib/resolve/gebaeude-werte";
import { stempleLohnGebietNeuesSpiel } from "@/lib/resolve/lohn-gebiet";
import { stempleKiAngeboteNeuesSpiel } from "@/lib/resolve/ki-angebote";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { stempleKiDirektAuslandNeuesSpiel } from "@/lib/resolve/ki-direkt-ausland";
import { stempleAuslandMarktNeuesSpiel } from "@/lib/resolve/ausland-markt";
import { stempleAuslandsGmNeuesSpiel } from "@/lib/resolve/auslands-gm";
import { stempleAuslandVolleKaderNeuesSpiel } from "@/lib/resolve/ausland-volle-kader";
import { stempleAuslandBesteFreieNeuesSpiel } from "@/lib/resolve/ausland-beste-freie";
import { stempleKaufBedarfNeuesSpiel } from "@/lib/resolve/kauf-bedarf";
import { stempleAuslandLohnNeuesSpiel } from "@/lib/resolve/ausland-lohn";
import { stempleKiKlubWissenNeuesSpiel } from "@/lib/resolve/ki-klub-wissen";
import { stempleGeldGebietNeuesSpiel } from "@/lib/resolve/geld-gebiet";
import { stempleKaufHaltbarNeuesSpiel } from "@/lib/resolve/kauf-haltbar";
import { stempleGehaltPufferNeuesSpiel } from "@/lib/resolve/gehalt-puffer";
import { stempleMehrWechselNeuesSpiel } from "@/lib/resolve/mehr-wechsel";
import { stempleVerkaeuferWichtigkeitNeuesSpiel } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { stempleKaeuferEinstiegNeuesSpiel } from "@/lib/resolve/kaeufer-einstieg";
import { stempleNormalPreisNeuesSpiel } from "@/lib/resolve/normal-preis";
import { stempleKapitaenVerletztNeuesSpiel } from "@/lib/resolve/kapitaen-verletzt";
import { stempleKapitaenFaktoren } from "@/lib/resolve/kapitaen-faktoren";
import { stempleVerlaengernVorVerkaufNeuesSpiel } from "@/lib/resolve/verlaengern-vor-verkauf";
import { stempleKiVertragsMassNeuesSpiel } from "@/lib/resolve/ki-vertrags-mass";
import { stempleSozialBausteinNeuesSpiel } from "@/lib/resolve/sozial-baustein";
import { stempleCharakterAnweisungenNeuesSpiel } from "@/lib/resolve/charakter-anweisungen";
import { stempleZurufWirkung } from "@/lib/resolve/zuruf-wirkung";
import { stempleEingriffeRegelNeuesSpiel } from "@/lib/resolve/eingriffe-regel";
import { stempleAngebotsStreuungNeuesSpiel } from "@/lib/resolve/angebots-streuung";
import { stempleKiFehlkaufNeuesSpiel } from "@/lib/resolve/ki-fehlkauf";
import { stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleAngebotsTischNeuesSpiel } from "@/lib/resolve/angebots-tisch";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";
import { stempleVertragslosWeiterverkaufNeuesSpiel } from "@/lib/resolve/vertragslos-weiterverkauf";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleTopstarFansNeuesSpiel } from "@/lib/resolve/topstar-fans";
import { stempleEinnahmenFansNeuesSpiel } from "@/lib/resolve/einnahmen-fans";
import { stempleTvAufschlagNeuesSpiel } from "@/lib/resolve/tv-aufschlag";
import { stempleAuslandAufAbstiegNeuesSpiel } from "@/lib/resolve/ausland-auf-abstieg";
import { stempleSponsorMixNeuesSpiel } from "@/lib/resolve/sponsor-mix";
import { stempleSponsorSterneGewichtNeuesSpiel } from "@/lib/resolve/sponsor-sterne-gewicht";
import { stempleSponsorTypen } from "@/lib/resolve/sponsor-typen";
import { stempleHandelsklubNeuesSpiel } from "@/lib/resolve/handelsklub";
import { stempleKlubGeldplanNeuesSpiel } from "@/lib/resolve/klub-geldplan";
import { stempleStammHaltenNeuesSpiel } from "@/lib/resolve/stamm-halten";
import { stempleKiKaufpreisNeuesSpiel } from "@/lib/resolve/ki-kaufpreis";
import { stempleKaufMitVertragNeuesSpiel } from "@/lib/resolve/kauf-mit-vertrag";
import { stempleLaufzeitPlanNeuesSpiel } from "@/lib/resolve/laufzeit-plan";
import { stempleVerlaengerungPlanNeuesSpiel } from "@/lib/resolve/verlaengerung-plan";
import { stempleVertragsMitteNeuesSpiel } from "@/lib/resolve/vertrags-mitte";
import { stempleKampfRollenNeuesSpiel } from "@/lib/resolve/kampf-rollen";
import { stempleMinidmFallenNeuesSpiel } from "@/lib/resolve/minidm-fallen";
import { stempleMinidmSchuetzenNeuesSpiel } from "@/lib/resolve/minidm-schuetzen";
import { stempleTdmFaelltNeuesSpiel } from "@/lib/resolve/tdm-faellt";
import { stempleTdmAngriffstempo } from "@/lib/resolve/tdm-angriffstempo";
import { stempleTdmWendigkeit } from "@/lib/resolve/tdm-wendigkeit";
import { stempleTdmSammelnNeuesSpiel } from "@/lib/resolve/tdm-sammeln";
import { stempleTdmAnteileNeuesSpiel } from "@/lib/resolve/tdm-anteile";
import { stempleBattlefieldBundNeuesSpiel } from "@/lib/resolve/battlefield-bund";
import { stempleFruehVerlaengernNeuesSpiel } from "@/lib/resolve/frueh-verlaengern";
import { stempleHandgeldNurFreiNeuesSpiel } from "@/lib/resolve/handgeld-nur-frei";
import { stempleAuslandsMarktpreisNeuesSpiel } from "@/lib/resolve/auslands-marktpreis";
import { stempleHandgeldMarktwertNeuesSpiel } from "@/lib/resolve/handgeld-marktwert";
import { stempleVerhandlungInteressenNeuesSpiel } from "@/lib/resolve/verhandlung-interessen";
import { stempleAbloeseRatenNeuesSpiel } from "@/lib/resolve/abloese-raten";
import { stempleVerhandlungGeduldNeuesSpiel } from "@/lib/resolve/verhandlung-geduld";
import { stempleVerhandlungSpielraumNeuesSpiel } from "@/lib/resolve/verhandlung-spielraum";
import { stempleVerhandlungSpielerNeuesSpiel } from "@/lib/resolve/verhandlung-spieler";
import { stempleGehaltsNachlassNeuesSpiel } from "@/lib/resolve/gehalts-nachlass";
import { stempleVerhandlungKlauselnNeuesSpiel } from "@/lib/resolve/verhandlung-klauseln";
import { stempleEinsatzBoniNeuesSpiel } from "@/lib/resolve/einsatz-boni";
import { stempleKiKaeuferNeuesSpiel } from "@/lib/resolve/ki-kaeufer";
import { stempleKaderTrainingNeuesSpiel } from "@/lib/resolve/kader-training";
import { stempleKiKraefteNeuesSpiel } from "@/lib/resolve/ki-kraefte";
import { stempleWachstumsBremseNeuesSpiel } from "@/lib/resolve/wachstums-bremse";
import { stempleTrainingsHaerteNeuesSpiel } from "@/lib/resolve/trainings-haerte";
import { stempleWachstumsFormelNeuesSpiel } from "@/lib/resolve/wachstums-formel";
import { stempleWortZaehltNeuesSpiel } from "@/lib/resolve/wort-zaehlt";
import { stempleKaderSymmetrieNeuesSpiel } from "@/lib/resolve/kader-symmetrie";
import { stempleMindestkaderAusnahmeNeuesSpiel } from "@/lib/resolve/mindestkader-ausnahme";
import { stempleErsatzDeckelNeuesSpiel } from "@/lib/resolve/ersatz-deckel";
import { stempleKiNotkaderNeuesSpiel } from "@/lib/resolve/ki-notkader";
import { stempleKaderSicherungNeuesSpiel } from "@/lib/resolve/kader-sicherung";
import { stempleSaisonKreditNeuesSpiel } from "@/lib/resolve/saison-kredit";
import { stempleVereinslosSofortNeuesSpiel } from "@/lib/resolve/vereinslos-sofort";
import { stempleAbgabeAufloesungNeuesSpiel } from "@/lib/resolve/abgabe-aufloesung";
import { stempleVertragAufloesenNeuesSpiel } from "@/lib/resolve/vertrag-aufloesen";
import { stempleAufloesungOhneMarktwertNeuesSpiel } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { setzeStartZiele } from "@/lib/board/start-ziele-stand";
import { stempleStartZieleNeuesSpiel, startZieleAktivFuer, startZieleSchalter } from "@/lib/resolve/start-ziele";
import { stempleEreignisseNeuesSpiel } from "@/lib/resolve/ereignisse";
import { stempleVertragsendeOhneGeldNeuesSpiel } from "@/lib/resolve/vertragsende-ohne-geld";
import { stempleVorvertragNeuesSpiel } from "@/lib/resolve/vorvertrag";
import { stempleAbschlussBestaetigungNeuesSpiel } from "@/lib/resolve/abschluss-bestaetigung";
import { stempleTransferGeldSofortNeuesSpiel } from "@/lib/resolve/transfer-geld-sofort";
import { stempleSommerGeldNeuesSpiel } from "@/lib/resolve/sommer-geld";
import { stempleTvGeldSpieltagNeuesSpiel } from "@/lib/resolve/tv-geld-spieltag";
import { stempleHandgeldAufschlagNeuesSpiel } from "@/lib/resolve/handgeld-aufschlag";
import { stempleAngebotsRegelNeuesSpiel } from "@/lib/resolve/angebots-regel";
import { stempleVerletzungsQuoteNeuesSpiel } from "@/lib/resolve/verletzungs-quote";
import { stempleVertrauenAktuellNeuesSpiel } from "@/lib/resolve/vertrauen-aktuell";
import { stempleAuslandsVerletzungenNeuesSpiel } from "@/lib/resolve/auslands-verletzungen";
import { stempleAttributSkalaNeuesSpiel } from "@/lib/resolve/attribut-skala";
import { streckeNeuesSpiel } from "@/lib/alter/attribut-skala-neues-spiel";
import { stempleMatrixStandNeuesSpiel } from "@/lib/resolve/matrix-stand-regel";
import { stempleAuslandReichtumNeuesSpiel } from "@/lib/resolve/ausland-reichtum";
import { stempleAuslandGeldNeuesSpiel } from "@/lib/resolve/ausland-geld";
import { stempleAuslandGehaltWeltNeuesSpiel } from "@/lib/resolve/ausland-gehalt-welt";
import { stempleKarriereEndeNeuesSpiel } from "@/lib/resolve/karriere-ende";
import { stempleVerletzungsFolgenNeuesSpiel } from "@/lib/resolve/verletzungs-folgen";
import { stempleVerletzungsMomentNeuesSpiel } from "@/lib/resolve/verletzungs-moment";
import { stempleSpielerLeidenNeuesSpiel } from "@/lib/resolve/spieler-leiden";
import { stempleLeidenBehandlungNeuesSpiel } from "@/lib/resolve/leiden-behandlung";
import { stempleZinsenNeuesSpiel } from "@/lib/resolve/zinsen";
import { stempleRehaVerletzungNeuesSpiel } from "@/lib/resolve/reha-verletzung";
import { stempleVerletzungsSchadenNeuesSpiel } from "@/lib/resolve/verletzungs-schaden";
import { stemplePotenzialSchadenNeuesSpiel } from "@/lib/resolve/potenzial-schaden";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleStartplatzLigaNeuesSpiel } from "@/lib/resolve/startplatz-liga";
import { stempleSponsorScheinZielNeuesSpiel } from "@/lib/resolve/sponsor-schein-ziel";
import { stempleVorstandGehaltBasisNeuesSpiel } from "@/lib/resolve/vorstand-gehalt-basis";
import { stempleMarktwertAufschlagNeuesSpiel } from "@/lib/resolve/marktwert-aufschlag";
import { stempleMarktwertNebelNeuesSpiel } from "@/lib/resolve/marktwert-nebel";
import { stempleScoutSpannenNeuesSpiel } from "@/lib/resolve/scout-spannen";
import { stempleSpannenSaatNeuesSpiel } from "@/lib/resolve/spannen-saat";
import { stempleDraftGehaltSpanneNeuesSpiel } from "@/lib/resolve/draft-gehalt-spanne";
import { stempleDraftLaufzeitNeuesSpiel } from "@/lib/resolve/draft-laufzeit";
import { stempleDraftVerhandlung } from "@/lib/resolve/draft-verhandlung";
import { stempleVertragsPunkte } from "@/lib/resolve/vertrags-punkte";
import { stempleScoutKraftNeuesSpiel } from "@/lib/resolve/scout-kraft";
import { stempleVkWegNeuesSpiel } from "@/lib/resolve/vk-weg";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import { kaderRegelFuerNeuesSpiel } from "@/lib/resolve/kader-regel";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import {
  applyGeneralManagerIdentityEffect,
  festeGmZuteilungBeiSpielstart,
  getTeamGeneralManagerProfile,
  menschGmZuteilung,
  withNormalizedTeamGeneralManagers,
} from "@/lib/foundation/team-general-managers";
import { managerKarussellAktiv } from "@/lib/resolve/manager-karussell";
import { teamWahlAnzeige, teamWahlKern, teamWahlVorstand, type TeamWahlKern, type TeamWahlMitGm, type TeamWahlVorstand } from "@/lib/foundation/team-wahl-anzeige";
import { stempleWertungsSkalenBeimAnlegen } from "@/lib/resolve/wertungs-skalen";
import { stempleFormkartenRegelBeimAnlegen } from "@/lib/resolve/formkarten-regel";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { stempleEntwicklungsRegelBeimAnlegen } from "@/lib/resolve/entwicklung-regel";
import { stempleTrainingsVorliebenBeimAnlegen } from "@/lib/resolve/trainings-vorlieben";
import { stempleFormRegelBeimAnlegen } from "@/lib/resolve/form-regel";
import { stempleBelastungsRegelBeimAnlegen } from "@/lib/fatigue/belastung-regel-stempel";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import {
  buildInitialLeagueAssignment,
  isValidLeagueAssignment,
  type LeagueTier,
} from "@/lib/season/league-split";
import { buildSeasonFixtureSchedule } from "@/lib/season/season-fixture-schedule";
import { getSeasonDisciplineRepeatCount } from "@/lib/season/season-discipline-schedule";
import { stempleAbgangsRegelnNeuesSpiel } from "@/lib/resolve/abgangs-regeln";
import { ergaenzeVorstandsStaende } from "@/lib/board/vorstand-staende-ergaenzen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService, PersistedSaveGame } from "@/lib/persistence/types";
import { AI_OWNER_ID, DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { stempleAufstiegPlayoff } from "@/lib/resolve/aufstieg-playoff";
import { baueRegelstand, type Regelstand } from "@/lib/game/neues-spiel-regelstand";
import { stempleVerlaengertSperre } from "@/lib/resolve/verlaengert-sperre";
import { stempleSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { stempleLoreBeziehungenNeuesSpiel } from "@/lib/resolve/lore-beziehungen-regel";
import { stempleAlterRegel } from "@/lib/resolve/alter-regel";
import { weltBoerseUebergangAktiv } from "@/lib/resolve/welt-boerse";
import { ergaenzeLebenslaeufe } from "@/lib/alter/lebenslauf";
import { RAMONA_OWNER_ID, defaultDelegationStufeForOwner, isDelegationStufe, normalizeDelegationTeamWahl, type DelegationTeamWahl } from "@/lib/foundation/team-delegation";
import { formatGermanDateTime } from "@/lib/utils/format-datetime";
import {
  buildOwnershipForPreset,
  buildParticipant,
  createMultiplayerRoomMeta,
  syncParticipantControlledTeams,
} from "@/lib/room/online-room-model";
import type { RoomParticipant, TeamOwnershipRecord } from "@/types/game";
import { stempleKiOhneTauschNeuesSpiel } from "@/lib/resolve/ki-ohne-tausch";
import { stempleWechselGehaltNeuesSpiel } from "@/lib/resolve/wechsel-gehalt";
import { stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleMarketingAktionenNeuesSpiel } from "@/lib/resolve/marketing-aktionen";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";

export type NewGamePresetId = "solo_1" | "solo_2" | "solo_4" | "online_4v4" | "custom";

export type NewGameSetupInput = {
  presetId: NewGamePresetId;
  /**
   * Spielmodus des neuen Saves (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 2.2). Default
   * "manager" bei Fehlen -- derselbe Fallback wie `resolveGameMode()` in lib/season/game-mode.ts.
   * Nur "battle" aktiviert Liga-Split (leagueByTeamId, liga-lokaler Spielplan/Rang) fuer dieses
   * neue Spiel; "manager" (oder fehlend) bleibt exakt der heutige Legacy-32er-Zustand.
   */
  gameMode?: GameMode;
  chrisTeamIds?: string[];
  frankyTeamIds?: string[];
  /**
   * Ramona, dritte Spielerin (Chris, 18.11.): optional, dieselben Rechte wie Franky. Ihre Teams
   * starten in der Halbautomatik (lib/foundation/team-delegation.ts). Fehlt das Feld: keine Teams.
   */
  ramonaTeamIds?: string[];
  /**
   * OPTIONALE BENUTZERDEFINIERTE LIGA-ZUORDNUNG (Chris, 31.10.: "alle teams in der 2. liga muss man
   * bei erstellung auch wählen können"). Nur in Battle Mode relevant; nur wirksam, wenn sie fuer
   * GENAU die Teams dieses neuen Saves gueltig ist (`isValidLeagueAssignment`, s.u.) -- fehlt sie
   * oder ist sie ungueltig, bleibt es bei der automatischen Budget-Zuteilung
   * (`buildInitialLeagueAssignment`), exakt wie vor dieser Erweiterung. Manager Mode ignoriert das
   * Feld vollstaendig.
   */
  leagueByTeamId?: Record<string, LeagueTier>;
  /**
   * DELEGATIONSSTUFE JE MENSCH beim Anlegen (30.11., Chris: „Ja, bau die Mockups ein“). Fehlt ein Eintrag, gilt die Voreinstellung des
   * Besitzers (Chris und Franky voll selbst, Ramona Halbautomatik, `defaultDelegationStufeForOwner`). Geschrieben wird dasselbe Feld wie
   * in den Einstellungen (`TeamControlSettings.delegation`), nur wenn die Wahl von der Voreinstellung abweicht.
   */
  delegationByOwner?: Partial<Record<"chris" | "franky" | "ramona", DelegationStufe>>;
  /**
   * DELEGATION JE TEAM beim Anlegen (31.12., Chris: je Team einstellen, was automatisch laeuft). Geht `delegationByOwner` vor; nur
   * menschliche Teams dieses Spiels, unbekannte Eintraege werden ignoriert.
   */
  delegationByTeam?: Record<string, DelegationTeamWahl>;
  /** Fog of War aus (`scenarioMeta.scoutingNebelAus`). Fehlt oder false: Nebel an (Standard); dann wird kein Feld geschrieben. */
  scoutingNebelAus?: boolean;
  /** KI-Schwierigkeit (`seasonState.kiStufen`); fehlt oder „blutzoll“: die KI von heute, dann wird kein Feld geschrieben. */
  kiStufe?: KiStufe;
  sandbox?: boolean;
  saveName?: string;
  confirmToken?: string | null;
  now?: string;
  saveId?: string;
  /** Einmal gewürfelt von der Seite „Neues Spiel“: damit stehen die General Manager schon bei der Teamwahl fest. Ohne sie wie früher. */
  gmSaat?: string;
};

export type NewGameTeamPreview = {
  teamId: string;
  shortCode: string;
  name: string;
  budget: number;
  /** Startkasse inkl. Startbudget-Staffel (= budget bei Schalter aus). `budget` bleibt die Basis fuer Rang und Stufen. */
  startkasse?: number;
  startRank: number;
  /** Ausrichtung des Klubs (POW/SPE/MEN/SOC aus `data/source/team-identities.json`, Summe 20). Nur Anzeige bei der Teamwahl. */
  ausrichtung?: { pow: number; spe: number; men: number; soc: number };
  /** Erster Satz der Strategie-Beschreibung des Klubs (Hover bei der Teamwahl). */
  schwerpunkt?: string;
  /** Klub-Steckbrief bei der Teamwahl (23.12.): ganze Beschreibung, Kern-Typen, Erwartung des Vorstands. Nur Anzeige. */
  beschreibung?: string;
  kern?: TeamWahlKern;
  vorstand?: TeamWahlVorstand;
  /** Name des General Managers (nur mit `gmSaat`; seine Art ist in Ausrichtung und Vorstand schon eingerechnet). */
  gm?: string;
  /** Dasselbe, falls dieser Mensch den Klub als ersten führt. */
  fuerMensch?: Partial<Record<"chris" | "franky" | "ramona", TeamWahlMitGm>>;
  controlMode: TeamControlMode;
  ownerId: string;
  ownerLabel: string;
};

export type NewGameSetupPreview = {
  mode: "preview";
  presetId: NewGamePresetId;
  saveName: string;
  sandbox: boolean;
  scenarioType: ScenarioType;
  chrisTeamIds: string[];
  frankyTeamIds: string[];
  /** Ramona (18.11.). Leer, wenn ihr keine Teams zugeordnet sind. */
  ramonaTeamIds: string[];
  aiTeamIds: string[];
  teams: NewGameTeamPreview[];
  counts: {
    chris: number;
    franky: number;
    ramona: number;
    ai: number;
    passive: number;
    total: number;
  };
  baseline: {
    playerCount: number;
    baselineCount: number;
    resetPlayers: number;
  };
  seasonSetup: {
    seasonId: string;
    currentMatchday: number;
    gamePhase: "season_active";
    matchdayCount: number;
    scheduleCount: number;
    formCardsStatus: "pending_generation";
    lineupsStatus: "empty";
    standingsStatus: "empty_with_start_rank";
  };
  room:
    | {
        enabled: true;
        host: "Chris";
        pendingParticipant: "Franky";
        roomCode: "created_on_apply";
      }
    | {
        enabled: false;
      };
  /** Liga-Zuordnung, mit der das Spiel angelegt wird (nur Battle Mode, sonst leer). */
  ligaByTeamId: Record<string, LeagueTier>;
  /** Delegationsstufe je Mensch, wie sie im Spielstand stehen wird. */
  delegationByOwner: Record<"chris" | "franky" | "ramona", DelegationStufe>;
  scoutingNebelAus: boolean;
  /** Regelstand dieses Spiels ab Saison 1, gelesen aus dem gebauten Spielstand (`lib/game/neues-spiel-regelstand.ts`). */
  regelstand: Regelstand;
  warnings: string[];
  blockers: string[];
  confirmToken: string;
};

export type NewGameSetupApplyResult = {
  mode: "applied";
  save: {
    saveId: string;
    name: string;
  };
  previousActiveSaveId: string | null;
  preview: NewGameSetupPreview;
};

const CHRIS_ONLINE_4V4_TEAM_IDS = ["P-S", "D-P", "M-M", "V-W"];
const FRANKY_ONLINE_4V4_TEAM_IDS = ["M-S", "P-C", "C-S", "G-G"];

export const NEW_GAME_PRESETS: Array<{
  presetId: NewGamePresetId;
  label: string;
  chrisTeamIds: string[];
  frankyTeamIds: string[];
  isOnline: boolean;
}> = [
  { presetId: "solo_1", label: "Solo 1 Team", chrisTeamIds: ["M-M"], frankyTeamIds: [], isOnline: false },
  { presetId: "solo_2", label: "Solo 2 Teams", chrisTeamIds: ["M-M", "D-P"], frankyTeamIds: [], isOnline: false },
  { presetId: "solo_4", label: "Solo 4 Teams", chrisTeamIds: CHRIS_ONLINE_4V4_TEAM_IDS, frankyTeamIds: [], isOnline: false },
  {
    presetId: "online_4v4",
    label: "Online 4v4",
    chrisTeamIds: CHRIS_ONLINE_4V4_TEAM_IDS,
    frankyTeamIds: FRANKY_ONLINE_4V4_TEAM_IDS,
    isOnline: true,
  },
  { presetId: "custom", label: "Custom", chrisTeamIds: ["M-M"], frankyTeamIds: [], isOnline: false },
];

function uniqueTeamIds(teamIds: string[] | undefined, validTeamIds: Set<string>) {
  return Array.from(new Set((teamIds ?? []).map((teamId) => teamId.trim()).filter((teamId) => validTeamIds.has(teamId))));
}

function getPreset(presetId: NewGamePresetId) {
  return NEW_GAME_PRESETS.find((preset) => preset.presetId === presetId) ?? NEW_GAME_PRESETS[0]!;
}

function buildStartRankByTeamId(teams: Team[]) {
  return new Map(
    [...teams]
      .sort((a, b) => (b.budget ?? 0) - (a.budget ?? 0) || a.teamId.localeCompare(b.teamId))
      .map((team, index) => [team.teamId, index + 1] as const),
  );
}

function createScenarioRoomMeta(input: {
  enabled: boolean;
  saveId?: string;
  now: string;
  chrisTeamIds: string[];
  frankyTeamIds: string[];
}) {
  if (!input.enabled) {
    return {
      participants: [] as RoomParticipant[],
      ownership: [] as TeamOwnershipRecord[],
      roomId: undefined,
      roomCode: undefined,
    };
  }

  const roomCode = `NEW-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const room = createMultiplayerRoomMeta({
    roomCode,
    saveId: input.saveId ?? "created_on_apply",
    createdByUserId: "user_chris",
    now: input.now,
  });
  const participants = syncParticipantControlledTeams(
    [
      buildParticipant({
        participantId: "participant-chris",
        userId: "user_chris",
        displayName: "Chris",
        role: "host",
        controlledTeamIds: input.chrisTeamIds,
        now: input.now,
      }),
      buildParticipant({
        participantId: "participant-franky",
        userId: "user_franky",
        displayName: "Franky",
        role: "player",
        connectionStatus: "offline",
        controlledTeamIds: input.frankyTeamIds,
        now: input.now,
      }),
    ],
    [],
  );
  const ownership = buildOwnershipForPreset(participants, "chris_4_franky_4_rest_ai");
  const patchedOwnership = ownership.map((entry) => {
    if (input.chrisTeamIds.includes(entry.teamId)) {
      return {
        ...entry,
        controllerType: "human" as const,
        participantId: "participant-chris",
        userId: "user_chris",
        ownerDisplayName: "Chris",
      };
    }
    if (input.frankyTeamIds.includes(entry.teamId)) {
      return {
        ...entry,
        controllerType: "human" as const,
        participantId: "participant-franky",
        userId: "user_franky",
        ownerDisplayName: "Franky",
      };
    }
    return {
      teamId: entry.teamId,
      controllerType: "ai" as const,
      ownerDisplayName: "AI",
    };
  });

  return {
    participants: syncParticipantControlledTeams(participants, patchedOwnership),
    ownership: patchedOwnership,
    roomId: room.roomId,
    roomCode: room.roomCode,
  };
}

function createConfirmToken(input: {
  presetId: NewGamePresetId;
  chrisTeamIds: string[];
  frankyTeamIds: string[];
  ramonaTeamIds?: string[];
  sandbox: boolean;
  baselineCount: number;
  playerCount: number;
  rankSignature: string;
}) {
  return [
    "new_game_setup_v1",
    input.presetId,
    input.sandbox ? "sandbox" : "standard",
    input.chrisTeamIds.join(","),
    input.frankyTeamIds.join(","),
    // Nur mit Ramona-Teams angehaengt: Spielstaende ohne Ramona behalten ihr bisheriges Token.
    ...(input.ramonaTeamIds && input.ramonaTeamIds.length > 0 ? [`ramona=${input.ramonaTeamIds.join(",")}`] : []),
    input.baselineCount,
    input.playerCount,
    input.rankSignature,
  ].join(":");
}

/**
 * DER GEHALTSFAKTOR MUSS STEHEN, BEVOR DIE SPONSORANGEBOTE GEBAUT WERDEN.
 *
 * GEMESSENER FEHLER (Live-Spielstand vom 4.8.): die Angebote entstanden hier im Neuspiel-Setup um
 * 06:03, das Faktor-Fenster wurde aber erst beim Speichern in der Persistenzschicht gesaet
 * (`withSeededSeasonEconomyFactors`, save-repository.ts) — im gemessenen Fall um 11:32. Die
 * Sponsorleiter friert den Faktor bei Unterschrift ein und fand zu diesem Zeitpunkt keinen: sie
 * nahm den Standardwert 1,0 (`getSponsorV3SalaryFactor`). Die Saison lief danach mit 1,18.
 *
 * Ergebnis: alle 32 Vertraege zahlten nach einem Faktor-1,0-Jahr, obwohl ein 1,18-Jahr gespielt
 * wurde. Der Liga fehlten 267,6 C — 10,7 Prozent des Topfes —, und 12 von 32 Teams standen nach
 * einem GUTEN Jahr im Minus. Die Verteilung stimmte, das Niveau nicht.
 *
 * Gesaet wird mit DERSELBEN Funktion und demselben Seed wie in der Persistenzschicht, damit beide
 * exakt dasselbe Fenster erzeugen; steht schon eines im Zustand, bleibt es unberuehrt.
 */
function withSeededSeasonEconomyFactorsForNewGame(gameState: GameState, saveId?: string): GameState {
  if ((gameState.seasonState.seasonEconomyFactors ?? []).length > 0) {
    return gameState;
  }
  const window = getSeasonEconomyFactorWindow({
    saveId: saveId ?? "season-1-new-game-preview",
    seasonId: gameState.season.id,
    seasonState: gameState.seasonState,
    // Stempel weltBoerse: ein neues Spiel beginnt mit dem Boersen-Wuerfel (gleiche Wahl in der Persistenzschicht, sonst meldet der Waechter Abweichung).
    boerse: weltBoerseUebergangAktiv(),
  });
  return { ...gameState, seasonState: { ...gameState.seasonState, seasonEconomyFactors: window } };
}

export function buildNewGameStateFromBaseline(input: NewGameSetupInput & { saveId?: string }) {
  const now = input.now ?? new Date().toISOString();
  // Passing input.saveId (when the caller already generated the real unique saveId, e.g.
  // applyNewGameSetup/createRoomCoopSave) ensures the very first season-1 discipline schedule
  // is seeded per-save rather than reusing the shared "local-game-state" default. Preview-only
  // calls (no saveId yet) still fall back to the default seed, which is fine since previews are
  // never persisted.
  /**
   * W2 — 20 SPIELTAGE NUR FÜR BATTLE-MODE-SAVES (Recherche 06.09., Abschnitt 2; Konzept 16.10.,
   * Abschnitt 2.3). Der Spielmodus wird hier, VOR dem Aufbau der ersten Saison, entschieden, damit
   * Spielplan (zwei Halbserien, `repeat: 2`), `matchdayIds` (20) und Liga-Spielplan aus EINER Länge
   * entstehen. Manager Mode: `repeat` 1, der 10er-Seed unverändert. Die aktive Erholung, ohne die
   * 20 Spieltage laut Fatigue-Plan Teil C nicht laufen dürfen, hängt an genau dieser Doppelsaison
   * (`isFatigueActiveRecoveryEnabled` → `isDoubledBattleSeason`) und ist damit ab Spieltag 1 scharf.
   */
  const gameMode: GameMode = input.gameMode === "battle" ? "battle" : "manager";
  const isBattleMode = gameMode === "battle";
  // Spieler-Werkstatt: freigeschaltete Figuren kommen nur hier, beim Anlegen, ins Spiel (lib/werkstatt/freigabe-spiel.ts).
  const baseGameState = mitFreigeschaltetenFiguren(
    createFreshSeasonOneGameState(
      input.saveId,
      isBattleMode ? { seasonDisciplineRepeat: getSeasonDisciplineRepeatCount({ scenarioMeta: { gameMode } } as Pick<GameState, "scenarioMeta">) } : undefined,
    ),
  );
  const validTeamIds = new Set(baseGameState.teams.map((team) => team.teamId));
  const preset = getPreset(input.presetId);
  const rawChrisTeamIds = uniqueTeamIds(input.chrisTeamIds ?? preset.chrisTeamIds, validTeamIds);
  const rawFrankyTeamIds = uniqueTeamIds(input.frankyTeamIds ?? preset.frankyTeamIds, validTeamIds).filter(
    (teamId) => !rawChrisTeamIds.includes(teamId),
  );
  const rawRamonaTeamIds = uniqueTeamIds(input.ramonaTeamIds ?? [], validTeamIds).filter(
    (teamId) => !rawChrisTeamIds.includes(teamId) && !rawFrankyTeamIds.includes(teamId),
  );

  /**
   * TASK #155 — LIGA 2 IST IM BATTLE MODE KOMPLETT KI-GESTEUERT (WIZARD-FILTER).
   *
   * Die Liga-Zuordnung (`buildInitialLeagueAssignment`, s.o.) wird hier VORGEZOGEN, bevor
   * `chrisTeamIds`/`frankyTeamIds` feststehen — nicht erst danach bei `leagueByTeamId` weiter
   * unten. Grund: ein Liga-2-Team darf ein Battle-Mode-Save beim ANLEGEN gar nicht erst als
   * Chris-/Franky-Team erreichen. Die UI (`FoundationTeamSettingsNewLook.tsx`, Klub-Raster) blendet
   * Liga-2-Klubs im Battle-Mode-Schritt bereits aus der Auswahl aus — das hier ist die zweite
   * Verteidigungslinie für jeden direkten `/api/new-game`-Aufruf ohne UI (Skript, altes
   * gespeichertes Preset, Test). Manager Mode kennt keine Liga 2, also bleibt dort jedes Team
   * wählbar wie bisher.
   *
   * GILT AUSSCHLIESSLICH FÜR DIESE ERSTANLAGE, NICHT ALS DAUERHAFTE SPERRE (Chris' Klarstellung
   * zu Task #155, wörtlich: „du musst liga 2 nicht standardmäßig IMMER simulieren, es ist ja
   * möglich dass jemand ein team aus liga 2 übernimmt und spielen kann dann läuft es ganz normal").
   * Dieser Filter sitzt NUR in `buildNewGameStateFromBaseline` (Neuanlage). Die spätere
   * Teamübernahme eines bereits laufenden Saves läuft über `applyGameModeOwnership`
   * (`lib/foundation/team-control-settings.ts`, erreicht über `/api/team-settings/ownership` —
   * "auch im laufenden Raum") und kennt `leagueByTeamId` überhaupt nicht: ein Liga-2-Team lässt
   * sich dort jederzeit wie jedes andere Team auf Chris/Franky umstellen und läuft danach normal
   * ohne jede Liga-Sonderbehandlung (Nachweis: `tests/game-mode-ownership.test.ts`, "laesst ein
   * Liga-2-Team nach Saisonstart (Battle Mode) ganz normal uebernehmen").
   */
  /**
   * BENUTZERDEFINIERTE LIGA-ZUORDNUNG (s. Kommentar an `leagueByTeamId` oben in `NewGameSetupInput`):
   * nur in Battle Mode und nur, wenn sie `isValidLeagueAssignment` fuer GENAU diese Teams erfuellt
   * (16/16, jedes Team genau einmal) -- sonst automatische Budget-Zuteilung wie bisher. Der Filter
   * direkt darunter (`isLiga2TeamId`) bleibt UNVERAENDERT: er liest weiterhin einfach
   * `leagueAssignmentForNewGame`, egal ob die Zuordnung automatisch oder benutzerdefiniert ist --
   * verschiebt der Wizard ein Team per Hand von Liga 2 nach Liga 1, wird es dadurch genauso waehlbar,
   * wie es ein von Natur aus budget-staerkeres Team waere.
   */
  const customLeagueAssignment =
    isBattleMode && isValidLeagueAssignment(baseGameState.teams, input.leagueByTeamId)
      ? (input.leagueByTeamId as Record<string, LeagueTier>)
      : null;
  const leagueAssignmentForNewGame = isBattleMode
    ? customLeagueAssignment ?? buildInitialLeagueAssignment(baseGameState.teams)
    : null;
  // 19.11., Chris: „bitte im battle mode auch liga 2 auswählbar machen für spieler!" -- die
  // frühere Sperre (TASK #155, Liga 2 beim Anlegen nur KI) ist aufgehoben. Ein Liga-2-Team läuft
  // als Menschen-Team ganz normal (wie bei der späteren Übernahme, tests/game-mode-ownership.test.ts).
  const chrisTeamIds = rawChrisTeamIds;
  const frankyTeamIds = rawFrankyTeamIds;
  const ramonaTeamIds = rawRamonaTeamIds;
  const droppedLiga2HumanTeamIds: string[] = [];

  const humanTeamIds = new Set([...chrisTeamIds, ...frankyTeamIds, ...ramonaTeamIds]);
  const aiTeamIds = baseGameState.teams.filter((team) => !humanTeamIds.has(team.teamId)).map((team) => team.teamId);
  const warnings: string[] = [];
  const blockers: string[] = [];

  if (isBattleMode && input.leagueByTeamId && !customLeagueAssignment) {
    warnings.push("battle_mode_invalid_league_assignment_ignored");
  }

  if (droppedLiga2HumanTeamIds.length > 0) {
    warnings.push(...droppedLiga2HumanTeamIds.map((teamId) => `battle_mode_liga2_team_not_selectable:${teamId}`));
  }
  if (chrisTeamIds.length === 0) {
    blockers.push("new_game_requires_at_least_one_chris_team");
  }
  if (input.presetId === "online_4v4" && frankyTeamIds.length !== 4) {
    warnings.push("online_4v4_expected_four_franky_teams");
  }
  if (input.presetId === "online_4v4" && chrisTeamIds.length !== 4) {
    warnings.push("online_4v4_expected_four_chris_teams");
  }

  const baselineReset = createNewGameFromPlayerBaseline({ gameState: baseGameState });
  if (!baselineReset.ok) {
    blockers.push(...baselineReset.blockers);
  }

  const startRankByTeamId = buildStartRankByTeamId(baseGameState.teams);
  const rankSignature = ["M-M", "R-R"]
    .map((teamId) => `${teamId}:${startRankByTeamId.get(teamId) ?? "missing"}`)
    .join("|");
  // Die Referenzraenge gelten fuer das bisherige 32er-Spiel; im Liga-Format 40 verschieben sich die Plaetze (M-M 4, R-R 39).
  const referenzRangPruefen = baseGameState.teams.length === 32;
  if (referenzRangPruefen && startRankByTeamId.get("M-M") !== 1) {
    warnings.push(`start_rank_reference_mismatch:M-M:${startRankByTeamId.get("M-M") ?? "missing"}`);
  }
  if (referenzRangPruefen && startRankByTeamId.get("R-R") !== 32) {
    warnings.push(`start_rank_reference_mismatch:R-R:${startRankByTeamId.get("R-R") ?? "missing"}`);
  }

  const roomMeta = createScenarioRoomMeta({
    enabled: input.presetId === "online_4v4",
    saveId: input.saveId,
    now,
    chrisTeamIds,
    frankyTeamIds,
  });

  const teamControlSettings = applyChrisFrankyOwnershipToTeamControlSettings(
    baseGameState.teams,
    chrisTeamIds,
    frankyTeamIds,
    undefined,
    ramonaTeamIds,
  );

  // DELEGATIONSSTUFE JE MENSCH (30.11.): dasselbe Feld wie in den Einstellungen (`delegation.stufe`), nur bei Abweichung von der
  // Voreinstellung des Besitzers -- ohne Wahl bleibt der Spielstand bytegleich zu vorher. Steht VOR dem Budget-Gespraech unten:
  // wer den Vorstand delegiert, fuehrt sein Gespraech sofort (dieselbe Regel wie fuer KI-Teams).
  const delegationByOwner: Record<"chris" | "franky" | "ramona", DelegationStufe> = {
    chris: defaultDelegationStufeForOwner(DEFAULT_ACTIVE_OWNER_ID),
    franky: defaultDelegationStufeForOwner(FRANKY_OWNER_ID),
    ramona: defaultDelegationStufeForOwner(RAMONA_OWNER_ID),
  };
  const teamIdsJeBesitzer = { chris: chrisTeamIds, franky: frankyTeamIds, ramona: ramonaTeamIds } as const;
  for (const wer of ["chris", "franky", "ramona"] as const) {
    const gewaehlt = input.delegationByOwner?.[wer];
    if (!isDelegationStufe(gewaehlt)) continue;
    delegationByOwner[wer] = gewaehlt;
    for (const teamId of teamIdsJeBesitzer[wer]) {
      const setting = teamControlSettings[teamId];
      if (!setting) continue;
      // Voreinstellung gewaehlt: kein eigenes Feld (Chris/Franky) bzw. Ramonas bestehende Halbautomatik bleibt, wie sie angelegt wurde.
      if (gewaehlt === defaultDelegationStufeForOwner(setting.ownerId)) continue;
      teamControlSettings[teamId] = { ...setting, delegation: { stufe: gewaehlt } };
    }
  }

  // JE TEAM (31.12.): geht der Stufe je Mensch vor. Ebenfalls VOR Budget-Gespraech und Draft, damit die KI von Anfang an richtig fuehrt.
  for (const teamId of [...chrisTeamIds, ...frankyTeamIds, ...ramonaTeamIds]) {
    const wahl = normalizeDelegationTeamWahl(input.delegationByTeam?.[teamId]);
    const setting = teamControlSettings[teamId];
    if (!wahl || !setting) continue;
    const ohne = { ...setting };
    delete ohne.delegation;
    const istVoreinstellung = !wahl.bereiche && wahl.stufe === defaultDelegationStufeForOwner(setting.ownerId);
    // Voreinstellung: wie angelegt (Chris/Franky ohne Feld, Ramona mit ihrer Halbautomatik).
    teamControlSettings[teamId] = !istVoreinstellung
      ? { ...ohne, delegation: wahl }
      : setting.ownerId === RAMONA_OWNER_ID
        ? { ...ohne, delegation: { stufe: wahl.stufe } }
        : ohne;
  }

  const resetGameState = baselineReset.ok ? baselineReset.gameState : baseGameState;
  const potenzialStaerke = potenzialStaerkeNeuesSpiel();
  // KADER-REGEL (29.11., lib/resolve/kader-regel.ts): ein neues Battle-Spiel startet mit +40 C Startkasse je Team (steckt im Aufschlag); ein
  // Manager-Spiel nicht. Der Stempel unten sagt, welche Kadergroessen gelten.
  // STARTBUDGET JE LIGA (Gehaltskonzept Schritt 7, lib/resolve/startbudget-ligageld.ts): mit dem Stempel `ligageld` = `neu` (der Weg "neues Spiel" stempelt mit demselben Schalter)
  // startet Liga 1 reicher und Liga 2 aermer, Summe gleich. Die Staffel unten rechnet schon mit den neuen Budgets, ihr Rang folgt dem Budget.
  const startbudgetLigageld =
    isBattleMode && ligageldSchalter() === "neu"
      ? startbudgetLigageldAnwenden(resetGameState.teams, leagueAssignmentForNewGame)
      : { teams: resetGameState.teams, faktoren: null };
  const teamsMitStartbudget = startbudgetLigageld.teams;
  const startbudgetStaffel = {
    ...startbudgetStaffelFuerNeuesSpiel(teamsMitStartbudget, isBattleMode ? undefined : 0),
    ...(startbudgetLigageld.faktoren ? { ligageldStart: startbudgetLigageld.faktoren } : {}),
  };

  /**
   * LIGA-SPLIT AKTIVIERUNG NUR FUER BATTLE-MODE-SAVES (docs/design/battle-mode-spielmodus-plan.md,
   * Abschnitt 0 Fund 1-2, Abschnitt 2.2, Abschnitt 4 PR 1+3).
   *
   * Frueher (bis einschliesslich `liga-split-plan.md` PR 6) bekam JEDES neu angelegte Spiel
   * unbedingt eine Liga-Zuordnung — das war nie beabsichtigt, Liga-Split sollte ein optionales
   * Battle-Mode-Feature sein. Diese Zuweisung (und der direkt danebenliegende
   * `buildSeasonFixtureSchedule()`-Aufruf) haengt jetzt an `gameMode === "battle"`.
   * `isLeagueSplitActive()` (lib/season/league-split.ts) prueft weiterhin nur, ob
   * `seasonState.leagueByTeamId` gesetzt und nicht leer ist — der gesamte bereits gebaute
   * Liga-Split-/Sponsor-/Facility-Stack bleibt dadurch unangetastet und wird automatisch zu einem
   * "Battle-Mode-Only"-Feature. Manager-Mode-Saves (Default, auch bei fehlendem `gameMode`) bleiben
   * bit-identisch zum Legacy-32er-Zustand: `leagueByTeamId` leer, Rang = globaler Budget-Startrang.
   *
   * Der liga-lokale Rang 1..LEAGUE_SIZE folgt REIN ARITHMETISCH aus dem globalen Budget-Startrang
   * oben (`startRankByTeamId`, dieselbe Sortierung wie `buildInitialLeagueAssignment`) — kein
   * zweites Mal sortieren, keine zweite Rangquelle.
   *
   * Dieselbe Zuordnung wie `leagueAssignmentForNewGame` oben (Task #155, Liga-2-Filter) — hier
   * wiederverwendet statt ein zweites Mal berechnet, damit „wer ist Liga 2" garantiert an EINER
   * Stelle entschieden wird.
   */
  const leagueByTeamId = leagueAssignmentForNewGame ?? {};
  const leagueTeamIds: Record<LeagueTier, string[]> = { liga1: [], liga2: [] };
  if (isBattleMode) {
    for (const team of baseGameState.teams) {
      const tier = leagueByTeamId[team.teamId];
      if (tier) {
        leagueTeamIds[tier].push(team.teamId);
      }
    }
  }
  const leagueLocalRankByTeamId = new Map<string, number>();
  if (isBattleMode) {
    // Rang innerhalb der EIGENEN Liga in der Reihenfolge des globalen Startrangs (bei der Budget-Zuteilung gleich "Rang bzw. Rang minus
    // Ligagroesse"; im Liga-Format 40 mit fester Liga-Tabelle der Platz unter den Teams derselben Liga).
    const naechsterRang: Record<LeagueTier, number> = { liga1: 0, liga2: 0 };
    for (const [teamId] of [...startRankByTeamId].sort((a, b) => a[1] - b[1])) {
      const tier = leagueByTeamId[teamId];
      if (!tier) continue;
      naechsterRang[tier] += 1;
      leagueLocalRankByTeamId.set(teamId, naechsterRang[tier]);
    }
  }

  // Echter Spielplan der ersten Saison ueber den Fixture-Generator statt der alten
  // Dummy-Paarung (Plan-Abschnitt 5) — nur fuer Battle-Mode-Saves. Manager-Mode-Saves behalten den
  // ererbten Spielplan aus dem Baseline-Seed unveraendert (`resetGameState.seasonState.schedule`,
  // Legacy-Verhalten von vor dem Liga-Split-Bug), `schedule` wird unten fuer sie NICHT ueberschrieben.
  const seasonOneFixtureSchedule = isBattleMode
    ? buildSeasonFixtureSchedule({
        saveId: input.saveId ?? "season-1-new-game-preview",
        seasonId: "season-1",
        matchdayIds: resetGameState.season.matchdayIds,
        leagueTeamIds,
      })
    : null;
  if (seasonOneFixtureSchedule) {
    warnings.push(...seasonOneFixtureSchedule.warnings);
  }

  const standings: SeasonState["standings"] = Object.fromEntries(
    baseGameState.teams.map((team) => {
      // Battle Mode: liga-lokaler Rang 1..LEAGUE_SIZE. Manager Mode: globaler Budget-Startrang
      // 1..32, exakt wie vor dem Liga-Split-Bug (Fund 1-2 oben).
      const rank = isBattleMode
        ? leagueLocalRankByTeamId.get(team.teamId) ?? null
        : startRankByTeamId.get(team.teamId) ?? null;
      return [
        team.teamId,
        {
          points: 0,
          rank,
          startplatz: rank,
          rankDiff: 0,
        },
      ];
    }),
  );

  const scenarioType: ScenarioType = input.sandbox ? "sandbox_multiseason_test" : "new_game";
  const saveName =
    input.saveName?.trim() ||
    (input.presetId === "online_4v4"
      ? `Online-Spiel 4v4 ${formatGermanDateTime(now)}`
      : `Neues Spiel ${formatGermanDateTime(now)}`);

  const baseGameStateBeforeSponsorOffers: GameState = {
    ...resetGameState,
    gamePhase: "season_active",
    saveVersion: 1,
    lastAppliedEventId: null,
    appliedEventIds: [],
    scenarioMeta: {
      scenarioType,
      label: saveName,
      saveMode: input.presetId,
      newGamePresetId: input.presetId,
      gameMode,
      description: input.sandbox
        ? "Neues Sandbox-Testspiel aus immutable Player-Baseline."
        : "Neues Spiel aus immutable Player-Baseline und echten Startbudgets.",
      createdAt: now,
      isStableTestPoint: false,
      allowTestWrites: Boolean(input.sandbox),
      containsFinalStandings: false,
      containsSeasonHistory: false,
      activeSeasonId: "season-1",
      activeMatchday: 1,
      gamePhase: "season_active",
      humanControlledTeamCount: humanTeamIds.size,
      teamCount: baseGameState.teams.length,
      // FOG OF WAR beim Anlegen (30.11.): nur gesetzt, wenn er aus ist -- der Standard (Nebel an) laesst das Feld weg.
      ...(input.scoutingNebelAus ? { scoutingNebelAus: true } : {}),
      roomId: roomMeta.roomId,
      roomCode: roomMeta.roomCode,
      roomParticipants: roomMeta.participants,
      teamOwnership: roomMeta.ownership,
    },
    season: {
      ...resetGameState.season,
      id: "season-1",
      name: "Season 1",
      currentMatchday: 1,
    },
    matchdayState: {
      matchdayId: resetGameState.season.matchdayIds[0] ?? "season-1-matchday-1",
      status: "planning",
      pendingTeamIds: baseGameState.teams.map((team) => team.teamId),
      resolvedFixtureIds: [],
    },
    teams: teamsMitStartbudget.map((team) => ({
      ...team,
      // Startkasse = Basis-Budget + Startbudget-Staffel (lib/resolve/startbudget-staffel.ts); `budget` bleibt die Basis fuer Rang und Stufen.
      cash: team.budget + (startbudgetStaffel.aufschlag[team.teamId] ?? 0),
      humanControlled: humanTeamIds.has(team.teamId),
    })),
    rosters: [],
    contracts: [],
    transferHistory: [],
    // POTENZIAL AUF DER TRAININGSSKALA (02.01.): der Stempel steht schon, wenn die Potenziale entstehen.
    playerPotential: buildPlayerPotentialRecordsForSave({
      saveId: input.saveId ?? "season-1-new-game-preview",
      players: resetGameState.players,
      gameState: { ...resetGameState, seasonState: { ...resetGameState.seasonState, potenzialStaerke } },
    }),
    playerProgressionEvents: [],
    seasonState: {
      ...resetGameState.seasonState,
      seasonId: "season-1",
      startbudgetStaffel,
      potenzialStaerke,
      ...(isBattleMode ? { kaderRegel: kaderRegelFuerNeuesSpiel("season-1") } : {}),
      standings,
      // Liga-Split-Aktivierung (siehe Kommentar oben) NUR fuer Battle-Mode-Saves. Manager Mode:
      // leagueByTeamId explizit leer, `schedule` bleibt unangetastet (ererbter Baseline-Spielplan).
      leagueByTeamId,
      ...(isBattleMode && seasonOneFixtureSchedule ? { schedule: seasonOneFixtureSchedule.fixtures } : {}),
      teamControlSettings,
      teamFacilities: {},
      facilityEvents: [],
      teamSeasonObjectives: [],
      boardConfidence: {},
      contractEvents: [],
      preSeasonWorkflowLogs: [],
      playerGeneratorDrafts: [],
      contractNegotiationDrafts: [],
      transferWishlist: [],
      standingsApplyLogs: [],
      cashPrizeApplyLogs: [],
      matchdayAdvanceLogs: [],
      formCards: [],
      lineupDrafts: [],
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      disciplineHighlights: [],
      resultAuditLogs: [],
      seasonSnapshots: [],
      newGameFlow: {
        active: true,
        dismissed: false,
        selectedTeamId: chrisTeamIds[0] ?? frankyTeamIds[0] ?? null,
        updatedAt: now,
        steps: [
          { stepId: "season_intro", status: "open" },
          { stepId: "team_confirm", status: "open" },
          { stepId: "roster_review", status: "open" },
          { stepId: "first_transfers", status: "open" },
          { stepId: "fill_roster", status: "open" },
          { stepId: "training_facilities", status: "open" },
          { stepId: "choose_sponsor", status: "open" },
          { stepId: "set_lineup", status: "open" },
        ],
      },
    },
    logs: [
      {
        id: `log-new-game-${Date.now()}`,
        type: "system",
        message: `Neues Spiel vorbereitet (${getPreset(input.presetId).label}).`,
        createdAt: now,
      },
    ],
  };

  // SPONSORSYSTEM-VERSION ZUERST IN DEN SAVE, DANN ERST ANGEBOTE ERZEUGEN. Reihenfolge ist hier
  // nicht kosmetisch: `ensureSeasonSponsorOffers` liest die Version aus genau diesem gameState, um
  // zu entscheiden, welches Modell die 160 Angebote bekommen. Stuende der Vermerk erst danach im
  // Save, waeren die Angebote nach altem Recht gebaut und der Save behauptete "V2" — Anzeige und
  // Abrechnung liefen auseinander. Der Vermerk bleibt danach fuer die gesamte Lebensdauer des
  // Spielstands stehen und traegt ihn auch ueber Saisonuebergaenge und Serverneustarts.
  // Apron-Linien werden hier BEWUSST NICHT eingefroren (ein frueherer Stand tat es, mit leeren
  // Rosters griff der Referenz-Gehalt-Fallback). Die Season-1-Kader entstehen erst im New-Game-Flow
  // (first_transfers/fill_roster — das Kauffenster), und die Linie soll den Gehaltsstand messen,
  // gegen den die Saison wirklich antritt. Eingefroren wird beim Schliessen des Kauffensters, mit
  // der ersten Wertung des ersten Spieltags: `freezeApronLinesAtBuyWindowClose`
  // (apron-settlement-service.ts) — dieselbe Regel wie bei jedem Saisonuebergang. Bis dahin rechnen
  // Anzeige und KI-Kaufbremse mit der live abgeleiteten, als nicht-eingefroren markierten Linie.
  const baseGameStateWithSponsorSystem: GameState = withSeededSeasonEconomyFactorsForNewGame(
    // WERTUNGSSKALEN (18.11., lib/resolve/wertungs-skalen.ts): ein neues Spiel rechnet ab Saison 1 mit
    // der PP-Skala C2 und der Ergebnisskala E1 (Rueckweg: OLY_PP_SKALA=aus / OLY_ERGEBNIS_SKALA=aus).
    // BELASTUNGSREGEL (21.11.): ein neues Battle-Spiel (20 Spieltage) rechnet ab Saison 1 mit Last je
    // Platz, Resistenz, Pause nach Spieltag 10 und aktiver Erholung 4,0.
    // FINANZEN JE SPIELTAG (22.11.): Gehalt, Sponsor-Basis und Gebaeude werden ab Saison 1 je Spieltag gebucht
    // (Rueckweg: OLY_FINANZEN_JE_SPIELTAG=aus).
    stempleWirtschaftsRegelnBeimAnlegen(
    // MARKETING (22.11.): Werbegeld, Team-Anteil, Teammarke und Moral-Zuschlag ab Saison 1 (Rueckweg: OLY_MARKETING=aus).
    // ARENA und MEDAILLEN (22.11.): Platzarten, Tickets, Dauerkarten, Ausbau von Hand und Disziplin-Medaillen ab Saison 1
    // (Rueckwege: OLY_ARENA=aus, OLY_MEDAILLEN=aus).
    stempleArenaBeimAnlegen(
    // AWARDS (29.11.): Spieler-Awards mit Stufen ab Saison 1, Wirkung auf Moral und Werbewert ab Saison 2 (Rueckweg: OLY_AWARDS=aus).
    stempleAwardsBeimAnlegen(
    stempleMedaillenBeimAnlegen(
    // KREDITRATEN JE SPIELTAG (22.11.): Zins und Tilgung der Kredite je Spieltag ab Saison 1 (Rueckweg: OLY_KREDIT_RATEN=aus).
    stempleKreditRegelBeimAnlegen(
    stempleMarketingBeimAnlegen(
      stempleFinanzenJeSpieltagBeimAnlegen(
        stempleBelastungsRegelBeimAnlegen(
          stempleFormRegelBeimAnlegen(stempleTrainingsVorliebenBeimAnlegen(stempleEntwicklungsRegelBeimAnlegen(stempleFormkartenRegelBeimAnlegen(stempleWertungsSkalenBeimAnlegen(stempleFeierBeimAnlegen(stempleKapitaensProfilBeimAnlegen(stempleKapitaenBeimAnlegen(stampSponsorSystemVersion(baseGameStateBeforeSponsorOffers))))))))),
        ),
      ),
    ),
    ),
    ),
    ),
    ),
    ),
    input.saveId,
  );

  // Seed sponsor offers up front so the "choose_sponsor" flow step (open by default, see
  // newGameFlow.steps above) always has real, selectable offers to show — otherwise the
  // Sponsoren tab flags red with nothing to pick from until some later flow (preseason
  // workflow / AI autopilot / choose route) happens to generate them. Offer generation is
  // deterministic for a given (season id, teamId), so calling this here is idempotent and
  // safe to run again later (e.g. via ensureSeasonSponsorOffers elsewhere) without reshuffling.
  // SPONSOR-REGEL (24.11., lib/resolve/sponsor-regel.ts): ein neues Battle-Spiel rechnet ab Saison 1 mit dem Liga-Topf (Rueckweg: OLY_SPONSOR_REGEL=aus).
  // Der Stempel steht VOR der Angebotserzeugung: die KI-Wahl unten haengt Vertragsart, Laufzeit und Farben an den Vertrag.
  // ATTRIBUT-SKALA (21.12., lib/resolve/attribut-skala.ts): ganz innen, VOR allen anderen Stempeln und Rechnungen streckt `streckeNeuesSpiel` die Attribute der ganzen Welt (nur mit Stempel `gestreckt`).
  // VERHANDLUNG (21.12.): Raten, Geduld, Spielraum, Spieler-Gespraech, Klauseln und KI-Kaeufer stehen wie die anderen hier; ohne sie blieb die neue Verhandlung im echten neuen Spiel aus (nur die Anzeige in `neues-spiel-regelstand.ts` kannte sie).
  // NEUES SPIEL (einziger Weg nach `neu`, 21.12.; Ausland-Geld, Weltpreis und Ausland-Reichtum: Chris 21.12. „das Ausland hat dieselben Regeln wie wir“): Ligageld, Lohnklassen, Marktwert-Modell und Karriereende stempeln ab Saison 1 mit dem Schalter des Servers. Ohne diese Zeile blieben die drei
  // Stempel nach dem Anlegen `alt` (Laden und Saisonwechsel schalten nie von `alt` auf `neu`). Der Stempel steht VOR der Angebotserzeugung (Sponsor-Planung liest `ligageld`).
  // LORE-BEZIEHUNGEN (23.12.): Startbeziehungen aus Chris' Geschichten, nur beim neuen Spiel (lib/resolve/lore-beziehungen-regel.ts).
  // SPONSOR_NACH_DRAFT (24.12.): nur mit Startdraft (Battle Mode, Pick fuer Pick) und Start-Zielen gibt es eine Reihenfolge umzustellen.
  const mitStartdraft = isBattleMode && istEinzelschrittDraftAktiv() && startZieleSchalter() === "neu";
  const mitNeuStempeln = (zustand: GameState): GameState => stempleKlubPaketNeuesSpiel(stempleKlubNutzenNeuesSpiel(stempleKiStufenNeuesSpiel(stempleTvLeistungNeuesSpiel(stempleWettessenKoennenNeuesSpiel(stempleStreitZeitNeuesSpiel(stempleWettessenGerichteNeuesSpiel(stempleAusweichen(stempleEinsatzPpNeuesSpiel(stempleDirtySportNeuesSpiel(stempleZuHabenNeuesSpiel(stempleAngebotsTischNeuesSpiel(stempleSponsorNachDraftNeuesSpiel(stempleGehaltsNachlassNeuesSpiel(stempleZurufWirkung(stempleEingriffeRegelNeuesSpiel(stempleCharakterAnweisungenNeuesSpiel(stempleSozialBausteinNeuesSpiel(stempleKlubVerhaeltnisNeuesSpiel(stempleLoreBeziehungenNeuesSpiel(stempleSpielerBeziehungen(stempleVerlaengertSperre(setzeStartZiele(stempleStartZieleNeuesSpiel(stempleArenaSpreizungNeuesSpiel(stempleIspyGemeinsamNeuesSpiel(stemplePraegungNeuesSpiel(stempleKartenStrafenNeuesSpiel(stempleSchiriNachsichtNeuesSpiel(stempleIspyRuheNeuesSpiel(stempleSpurtDraengelnNeuesSpiel(stemplePlatzLeistungNeuesSpiel(stempleKiMarktListeNeuesSpiel(stempleAuslandsVerletzungenNeuesSpiel(stempleKaderNachBedarfNeuesSpiel(stempleKaufBedarfNeuesSpiel(stempleVertrauenAktuellNeuesSpiel(stempleWachstumsBremseNeuesSpiel(stempleTrainingsHaerteNeuesSpiel(stempleKiKraefteNeuesSpiel(stempleVerletzungsQuoteNeuesSpiel(stemplePotenzialSchadenNeuesSpiel(stempleVerletzungsSchadenNeuesSpiel(stempleRehaVerletzungNeuesSpiel(stempleVerletzungsMomentNeuesSpiel(stempleTdmAnteileNeuesSpiel(stempleTdmSammelnNeuesSpiel(stempleTdmWendigkeit(stempleTdmAngriffstempo(stempleTdmFaelltNeuesSpiel(stempleMinidmSchuetzenNeuesSpiel(stempleMinidmFallenNeuesSpiel(stempleKampfRollenNeuesSpiel(stempleLeidenBehandlungNeuesSpiel(stempleSpielerLeidenNeuesSpiel(stempleVerletzungsFolgenNeuesSpiel(stempleAufstiegPlayoff(stempleHandgeldMarktwertNeuesSpiel(stempleAuslandsMarktpreisNeuesSpiel(stempleHandgeldNurFreiNeuesSpiel(stempleVerhandlungSpielerNeuesSpiel(stempleEinsatzBoniNeuesSpiel(stempleVerhandlungKlauselnNeuesSpiel(stempleKiKaeuferNeuesSpiel(stempleAbloeseRatenNeuesSpiel(stempleVerhandlungGeduldNeuesSpiel(stempleVerhandlungSpielraumNeuesSpiel(stempleVerhandlungInteressenNeuesSpiel(stempleKaderTrainingNeuesSpiel(stempleWechselGehaltNeuesSpiel(stempleKiOhneTauschNeuesSpiel(stempleAuslandDirektkaufNeuesSpiel(stempleMehrWechselNeuesSpiel(stempleGeldVerteilungNeuesSpiel(stempleGehaltPufferNeuesSpiel(stempleSaisonKreditNeuesSpiel(stempleKiAngeboteNeuesSpiel(stempleKaufHaltbarNeuesSpiel(stempleVertragAufloesenNeuesSpiel(stempleAbgabeAufloesungNeuesSpiel(stempleAuslandReichtumNeuesSpiel(stempleAuslandGeldNeuesSpiel(stempleAuslandGehaltWeltNeuesSpiel(stempleAuslandKaderNeuesSpiel(stempleDraftGeldNeuesSpiel(stempleDraftGehaltBodenNeuesSpiel(stempleDraftGehaltRahmenNeuesSpiel(stempleKarriereEndeNeuesSpiel(stempleVorstandGehaltBasisNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleGeldGebietNeuesSpiel(stempleLohnGebietNeuesSpiel(stempleGebaeudeArtenNeuesSpiel(stempleGebaeudeUeberschussNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel(stempleMarktwertNebelNeuesSpiel(stempleMarktwertAufschlagNeuesSpiel(stempleMarktwertModellNeuesSpiel(streckeNeuesSpiel(stempleVkWegNeuesSpiel(stempleAttributSkalaNeuesSpiel(stempleKiNotkaderNeuesSpiel(stempleVereinslosSofortNeuesSpiel(stempleKaderSicherungNeuesSpiel(stempleErsatzDeckelNeuesSpiel(stempleMindestkaderAusnahmeNeuesSpiel(stempleKaderSymmetrieNeuesSpiel(stempleSponsorScheinZielNeuesSpiel(stempleSponsorTreueNeuesSpiel(stempleSponsorOhneRangNeuesSpiel(stempleVorstandReglerNeuesSpiel(stempleAufloesungOhneMarktwertNeuesSpiel(stempleAuslandLohnNeuesSpiel(stempleAuslandsGmNeuesSpiel(stempleAuslandMarktNeuesSpiel(stempleKiDirektAuslandNeuesSpiel(stempleVorvertragNeuesSpiel(stempleAbgangsRegelnNeuesSpiel(stempleTvGeldSpieltagNeuesSpiel(stempleVertragsendeOhneGeldNeuesSpiel(stempleAngebotsRegelNeuesSpiel(stempleHandgeldAufschlagNeuesSpiel(stempleVerlaengerungPlanNeuesSpiel(stempleKaderErsatzNeuesSpiel(stempleLaufzeitPlanNeuesSpiel(stempleAngebotsStreuungNeuesSpiel(stempleVerkaeuferWichtigkeitNeuesSpiel(stempleKiKlubWissenNeuesSpiel(stempleScoutKraftNeuesSpiel(stempleScoutSpannenNeuesSpiel(stempleNormalPreisNeuesSpiel(stempleKaeuferEinstiegNeuesSpiel(stempleKiFehlkaufNeuesSpiel(stempleEreignisseNeuesSpiel(stempleAbschlussBestaetigungNeuesSpiel(stempleSommerGeldNeuesSpiel(stempleTransferGeldSofortNeuesSpiel(stempleAuslandBesteFreieNeuesSpiel(stempleAuslandVolleKaderNeuesSpiel(stempleWortZaehltNeuesSpiel(stempleWachstumsFormelNeuesSpiel(stempleVerkaufsWegeNeuesSpiel(stempleGeldverleiherNeuesSpiel(stempleMvsErsatzNeuesSpiel(stempleMvsSkalaNeuesSpiel(stempleKiNachwuchsNeuesSpiel(stempleAuslandLeiheNeuesSpiel(stempleLeiheNeuesSpiel(stempleKlubAbmachungenNeuesSpiel(stempleKreditGespraechNeuesSpiel(stempleKlubGespraechNeuesSpiel(stempleKlauselRueckkaufNeuesSpiel(stempleKlubGedaechtnisNeuesSpiel(stempleStarsHaltenNeuesSpiel(stempleHaltefristNeuesSpiel(stempleKiKlubPflegeNeuesSpiel(stempleKiTrainingLageNeuesSpiel(stempleKiDuellNeuesSpiel(stempleKlubPlanRegelNeuesSpiel(stempleKiFensterPlanNeuesSpiel(stempleKiBeobachterNeuesSpiel(stempleVermittlerBieterNeuesSpiel(stempleInteresseStufenNeuesSpiel(stempleKiDraftAlterNeuesSpiel(stempleDraftRestgeldNeuesSpiel(stempleDraftApronNeuesSpiel(stempleKiDraftPlanNeuesSpiel(stempleKiGeldNutzenNeuesSpiel(stempleKiVerkaufLeistungNeuesSpiel(stempleMoralLeistungNeuesSpiel(stempleStartplatzLigaNeuesSpiel(stempleKadergeldOhneBauNeuesSpiel(stempleSpannenSaatNeuesSpiel(stempleDraftGehaltSpanneNeuesSpiel(stempleKiScoutZielNeuesSpiel(stempleSponsorLos(stempleTeamKernNeuesSpiel(stempleVertragsPunkte(stempleDraftVerhandlung(stempleDraftLaufzeitNeuesSpiel(stempleKapitaenFaktoren(stempleMarktwertVerletzungNeuesSpiel(stempleKiVertragsMassNeuesSpiel(stempleVerlaengernVorVerkaufNeuesSpiel(stempleKapitaenVerletztNeuesSpiel(stempleGehaltAusKasseNeuesSpiel(stempleFruehVerlaengernNeuesSpiel(stempleVertragsMitteNeuesSpiel(stempleBattlefieldBundNeuesSpiel(stempleVorstandZielZusage(stempleVorstandEinZiel(stempleDraftRuecklageFest(stempleGebaeudeWerteNeuesSpiel(stempleVerhandlungstischNeuesSpiel(stempleErloesNachFreigabe(stempleLohnWachstumNeuesSpiel(stempleSponsorVertragsformNeuesSpiel(stempleMenschenRegelNeuesSpiel(stempleSaisonKalenderNeuesSpiel(stempleGeldPlanKosten(stempleMarketingAktionenNeuesSpiel(stempleVorstandZielPoolNeuesSpiel(stempleGeldRestNeuesSpiel(stempleZinsenNeuesSpiel(stempleManagerKarussellNeuesSpiel(stempleVertragslosWeiterverkaufNeuesSpiel(stempleForderungsGrenze(stempleKaufMitAbfindung(stempleGeldLuecken(stempleAlterLaufzeitNeuesSpiel(stempleSponsorTypen(stempleSponsorSterneGewichtNeuesSpiel(stempleSponsorMixNeuesSpiel(stempleTvAufschlagNeuesSpiel(stempleAuslandAufAbstiegNeuesSpiel(stempleTopstarFansNeuesSpiel(stempleEinnahmenFansNeuesSpiel(stempleLeistungsGehaltNeuesSpiel(stempleAbstiegsKlauselNeuesSpiel(stempleStammHaltenNeuesSpiel(stempleKlubGeldplanNeuesSpiel(stempleKaufMitVertragNeuesSpiel(stempleKiKaufpreisNeuesSpiel(stempleHandelsklubNeuesSpiel(stempleDuellPaarungNeuesSpiel(stempleSpielerWuenscheNeuesSpiel(stempleSponsorZielTauschNeuesSpiel(stempleClimbingWertung(stempleClimbingMauersturmNeuesSpiel(stempleLageAusgleichNeuesSpiel(stempleMatrixStandNeuesSpiel(stempleTauziehenNeuesSpiel(stempleGehaltsPokerNeuesSpiel(zustand))))))))))))))))))))))))))))))))))))))))))))))))))))))))), input.saveId))), input.saveId)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))), mitStartdraft)))))))))), input.kiStufe)));
  const gameStateWithSponsorOffers: GameState = ensureSeasonSponsorOffers(
    stempleSponsorRegelBeimAnlegen(
      // KADER-REGEL: Team-Opt und -Minimum der Identitaeten tragen die Verschiebung ab dem ersten Draft (sie wird bei jedem Laden aus dem Stempel neu gesetzt).
      mitNeuStempeln(isBattleMode ? withNormalizedTeamIdentityOverrides(baseGameStateWithSponsorSystem) : baseGameStateWithSponsorSystem),
    ),
  );

  // AI-/passive Teams signieren ihren Sponsor bereits in Season 1 (bestes Angebot), damit sie — wie das
  // eigene Team — ab S1 einen Vertrag samt sichtbarer Sponsoreinnahmen haben (Finanz-Vergleichstabelle,
  // Sponsor-Tab, Gehaltsabrechnung). Vorher unterschrieben AI-Teams erst beim S1→S2-Übergang, wodurch der
  // gesamte Gegner-Pool in S1 mit 0 Sponsoreinnahmen und leeren Sponsornamen dastand. Das MANUELL
  // gesteuerte (menschliche) Team wird bewusst übersprungen und wählt selbst über den choose_sponsor-Flow-
  // Schritt (chooseSponsorOfferForAiTeams überspringt controlMode==="manual"). Deterministisch + idempotent
  // (Teams mit bestehendem Vertrag werden übersprungen), deferBaseFirstPayout=true → keine sofortige
  // Cash-Gutschrift, die Basisrate wird regulär bei der Saison-Abrechnung fällig.
  // BUDGET-GESPRAECH (23.11.): ab Saison 1 gelten die zwei Toepfe samt Vorstands-Quote. KI-Teams und Menschen mit delegiertem Vorstand
  // fuehren ihr Gespraech sofort (dieselbe Regel wie der Mensch); wer selbst verhandelt, unterschreibt vor dem Draft.
  // Vorab-Zusage (flach, solange es keine Kader gibt): die KI-Kaufplanung des Drafts rechnet mit 90 % des vorlaeufigen Grundbetrags.
  // ALTER (19.12., lib/alter/lebenslauf.ts): ab Saison 1 hat jeder Spieler ein Alter und einen verdeckten Lebenslauf (Regel `alterRegel`, Rueckweg OLY_ALTER=aus).
  const gameStateOhnePotenzialZug: GameState = vollendeWerkstattFiguren(
    input.saveId ?? "season-1-new-game-preview",
    ergaenzeLebenslaeufe(
      input.saveId ?? "season-1-new-game-preview",
      stempleAlterRegel(
        fuehreKiBudgetGespraecheAus(
          // START-ZIELE: auch Menschen mit delegierter Sponsorwahl haben ihren Sponsor vor dem Draft.
          stempleVorlaeufig(chooseSponsorOfferForAiTeams(gameStateWithSponsorOffers, undefined, { delegierteMenschen: startZieleAktivFuer(gameStateWithSponsorOffers) })),
        ),
      ),
    ),
  );
  // UNSICHERES POTENZIAL (29.12.): nach den Lebenslaeufen (die Ziehung haengt am Alter); ab Saison 1.
  const gameState: GameState = stemplePotenzialUnsicherNeuesSpiel(gameStateOhnePotenzialZug, input.saveId ?? "season-1-new-game-preview");
  // GENERAL MANAGER schon jetzt festlegen (01.01., `festeGmZuteilungBeiSpielstart`): was die Teamwahl zeigt, steht auch im Spielstand.
  const gmSaat = input.gmSaat?.trim() || null;
  const basisIdentitaeten = withNormalizedTeamIdentityOverrides(gameState).teamIdentities;
  const gmRahmen = gmSaat
    ? { seasonId: gameState.season.id, identities: basisIdentitaeten, saat: gmSaat, karussell: managerKarussellAktiv(gameState) ? { wechsel: [] } : null }
    : null;
  if (gmRahmen) {
    gameState.seasonState = { ...gameState.seasonState, teamGeneralManagers: festeGmZuteilungBeiSpielstart({ ...gmRahmen, teams: gameState.teams, teamControlSettings }) };
  }

  // Derselbe Schritt wie beim Laden des Spielstands (General Manager faerbt die Identitaet): sonst zeigte die Teamwahl andere
  // POW/SPE/MEN/SOC als das Spiel danach und bei einzelnen Klubs einen anderen Vorstand als der Schritt „Vorstand“.
  // Nur fuer die Anzeige, der Stand selbst bleibt unveraendert.
  const wieGeladen = withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gameState), { saveId: input.saveId });

  const preview: NewGameSetupPreview = {
    mode: "preview",
    presetId: input.presetId,
    saveName,
    sandbox: Boolean(input.sandbox),
    scenarioType,
    chrisTeamIds,
    frankyTeamIds,
    ramonaTeamIds,
    aiTeamIds,
    teams: gameState.teams.map((team) => {
      const setting = teamControlSettings[team.teamId]!;
      const gm = gmRahmen ? getTeamGeneralManagerProfile(wieGeladen.seasonState.teamGeneralManagers?.[team.teamId]?.gmId) : null;
      const fuerMensch = gmRahmen
        ? Object.fromEntries(
            (
              [
                ["chris", DEFAULT_ACTIVE_OWNER_ID],
                ["franky", FRANKY_OWNER_ID],
                ["ramona", RAMONA_OWNER_ID],
              ] as const
            ).flatMap(([wer, ownerId]) => {
              const zuteilung = menschGmZuteilung({ ...gmRahmen, team, ownerId });
              const profil = getTeamGeneralManagerProfile(zuteilung?.gmId);
              if (!zuteilung || !profil) return [];
              const mit: GameState = {
                ...wieGeladen,
                teamIdentities: wieGeladen.teamIdentities.map((i) =>
                  i.teamId === team.teamId ? applyGeneralManagerIdentityEffect(basisIdentitaeten.find((b) => b.teamId === i.teamId)!, profil, zuteilung.influencePct) : i,
                ),
                seasonState: { ...wieGeladen.seasonState, teamGeneralManagers: { ...wieGeladen.seasonState.teamGeneralManagers, [team.teamId]: zuteilung } },
              };
              return [[wer, { gm: profil.name, ausrichtung: teamWahlAnzeige(team, mit.teamIdentities).ausrichtung, vorstand: teamWahlVorstand(gameState, mit, team.teamId) }]];
            }),
          )
        : undefined;
      return {
        teamId: team.teamId,
        shortCode: team.shortCode,
        name: team.name,
        budget: team.budget,
        startkasse: team.budget + (startbudgetStaffel.aufschlag[team.teamId] ?? 0),
        startRank: startRankByTeamId.get(team.teamId) ?? 0,
        ...teamWahlAnzeige(team, wieGeladen.teamIdentities),
        kern: teamWahlKern(gameState, team.teamId),
        vorstand: teamWahlVorstand(gameState, wieGeladen, team.teamId),
        gm: gm?.name,
        fuerMensch,
        controlMode: setting.controlMode,
        ownerId: setting.ownerId ?? AI_OWNER_ID,
        ownerLabel: setting.displayLabel ?? "AI",
      };
    }),
    counts: {
      chris: chrisTeamIds.length,
      franky: frankyTeamIds.length,
      ramona: ramonaTeamIds.length,
      ai: aiTeamIds.length,
      passive: 0,
      total: gameState.teams.length,
    },
    baseline: {
      playerCount: baseGameState.players.length,
      baselineCount: baseGameState.playerBaselines?.length ?? 0,
      resetPlayers: baselineReset.ok ? baselineReset.resetPlayers : 0,
    },
    seasonSetup: {
      seasonId: "season-1",
      currentMatchday: 1,
      gamePhase: "season_active",
      matchdayCount: gameState.season.matchdayIds.length,
      scheduleCount: gameState.seasonState.disciplineSchedule?.length ?? gameState.season.matchdayIds.length,
      formCardsStatus: "pending_generation",
      lineupsStatus: "empty",
      standingsStatus: "empty_with_start_rank",
    },
    room:
      input.presetId === "online_4v4"
        ? {
            enabled: true,
            host: "Chris",
            pendingParticipant: "Franky",
            roomCode: "created_on_apply",
          }
        : { enabled: false },
    ligaByTeamId: isBattleMode ? leagueByTeamId : {},
    delegationByOwner,
    scoutingNebelAus: Boolean(input.scoutingNebelAus),
    regelstand: baueRegelstand(gameState),
    warnings,
    blockers,
    confirmToken: createConfirmToken({
      presetId: input.presetId,
      chrisTeamIds,
      frankyTeamIds,
      ramonaTeamIds,
      sandbox: Boolean(input.sandbox),
      baselineCount: baseGameState.playerBaselines?.length ?? 0,
      playerCount: baseGameState.players.length,
      rankSignature,
    }),
  };

  return {
    gameState,
    preview,
  };
}

export function previewNewGameSetup(input: NewGameSetupInput): NewGameSetupPreview {
  return buildNewGameStateFromBaseline(input).preview;
}

/**
 * Token-free helper for the co-op room flow: builds a fresh Season-1 online_4v4 save with the
 * host-chosen team split (Chris teams -> user_local human, Franky teams -> franky human, rest AI)
 * and persists it under a brand-new saveId so the room can bind and both players load it by URL.
 *
 * Unlike applyNewGameSetup this deliberately does NOT activate the save (co-op loads via the URL
 * saveId, so activating would clobber the global active/solo save). It is created with "archived"
 * status precisely so getActiveSave() - which picks the newest status='active' row - never returns
 * it; getSaveById(saveId) still loads it for the Foundation room bootstrap.
 */
export function createRoomCoopSave(
  input: {
    chrisTeamIds: string[];
    frankyTeamIds: string[];
    ramonaTeamIds?: string[];
    roomCode: string;
    now?: string;
    /**
     * F3 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md, Notausfahrt-Korrektur): Owner-ID des Hosts, die als
     * `created_by` festgeschrieben wird (siehe `createFreshSeasonOneSave`s `ownerId`-Parameter).
     * Optional/`null` fuer Rueckwaertskompatibilitaet -- nur `room-store.ts`s `startRoom` reicht
     * sie ein, jeder andere/aeltere Aufrufer verhaelt sich unveraendert (leere Urheberschaft, wie
     * vor dieser Korrektur).
     */
    hostOwnerId?: string | null;
  },
  persistence: PersistenceService = createPersistenceService(),
): { saveId: string; name: string } {
  const saveId = `new-game-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const saveName = `Oly Online 4v4 - Raum ${input.roomCode}`;
  const prepared = buildNewGameStateFromBaseline({
    presetId: "online_4v4",
    // Wie „Neues Spiel“: Battle Mode, damit ein Online-Raum dieselben Regel-Stempel bekommt (22.12.).
    gameMode: "battle",
    chrisTeamIds: input.chrisTeamIds,
    frankyTeamIds: input.frankyTeamIds,
    ramonaTeamIds: input.ramonaTeamIds,
    saveId,
    saveName,
    now: input.now,
  });
  const created: PersistedSaveGame = persistence.createFreshSeasonOneSave({
    saveId,
    name: saveName,
    status: "archived",
    ownerId: input.hostOwnerId ?? null,
    spielerAnpassen: mitGeaendertenSpielern,
  });
  const saved = persistence.saveSingleplayerState(created.saveId, prepared.gameState);
  return { saveId: saved.saveId, name: saved.name };
}

/**
 * Cockpit-Knopf „Neues Spiel / Season 1 starten“ (22.12.): derselbe Aufbau wie der Assistent (Battle Mode, Voreinstellung dort), damit jede
 * Regel denselben Stempel bekommt. Unterschied: kein Menschen-Team, der Entwurfs-Draft fuellt danach die ganze Liga.
 * Vorher legte der Knopf den blanken Seed an, also ein Spiel mit lauter alten Regeln.
 */
export function createSchnellstartSave(
  input: { name?: string; ownerId?: string | null; now?: string },
  persistence: PersistenceService = createPersistenceService(),
): PersistedSaveGame {
  const saveId = `fresh-season-1-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const name = input.name?.trim() || `Season 1 Teststart ${formatGermanDateTime(input.now ?? new Date().toISOString())}`;
  const { gameState } = buildNewGameStateFromBaseline({
    presetId: "custom",
    gameMode: "battle",
    chrisTeamIds: [],
    frankyTeamIds: [],
    saveName: name,
    saveId,
    now: input.now,
  });
  const created = persistence.createFreshSeasonOneSave({ saveId, name, ownerId: input.ownerId, spielerAnpassen: mitGeaendertenSpielern });
  // Ohne Menschen-Team gibt es keinen Einstieg in Schritten (wie bisher bei diesem Knopf).
  return persistence.saveSingleplayerState(
    created.saveId,
    ergaenzeVorstandsStaende({ ...gameState, seasonState: { ...gameState.seasonState, newGameFlow: undefined } }),
  );
}

export function applyNewGameSetup(
  input: NewGameSetupInput,
  persistence: PersistenceService = createPersistenceService(),
  options?: {
    /**
     * Owner of the acting session (only set when auth is on). When present, the new save becomes
     * active FOR THAT USER only — their `active_saves` pointer is moved and the other player's
     * active save is left untouched. Null/undefined -> unchanged global activate (blanket archive).
     */
    ownerId?: string | null;
  },
): NewGameSetupApplyResult {
  const ownerId = options?.ownerId ?? null;
  const previousActiveSaveId = persistence.getActiveSave(ownerId)?.saveId ?? null;
  const preliminary = buildNewGameStateFromBaseline(input);
  if (preliminary.preview.blockers.length > 0) {
    throw new Error(`new_game_setup_blocked:${preliminary.preview.blockers.join(",")}`);
  }
  if (!input.confirmToken || input.confirmToken !== preliminary.preview.confirmToken) {
    throw new Error("new_game_setup_confirm_token_stale");
  }

  const saveId = `new-game-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const prepared = buildNewGameStateFromBaseline({ ...input, saveId });
  // ownerId threaded here too (not just the activateSave call below): createFreshSeasonOneSave
  // activates by default, and without ownerId that internal activate would hit the GLOBAL branch
  // (blanket-archive every other active save) before the explicit activateSave call below ever
  // runs — i.e. the damage would already be done.
  const created: PersistedSaveGame = persistence.createFreshSeasonOneSave({
    saveId,
    name: prepared.preview.saveName,
    ownerId,
    spielerAnpassen: mitGeaendertenSpielern,
  });
  const saved = persistence.saveSingleplayerState(created.saveId, prepared.gameState);
  persistence.activateSave(saved.saveId, ownerId);

  return {
    mode: "applied",
    save: {
      saveId: saved.saveId,
      name: saved.name,
    },
    previousActiveSaveId,
    preview: prepared.preview,
  };
}
