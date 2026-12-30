/**
 * REGELSTAND EINES NEUEN SPIELS (30.11., docs/design/neues-spiel-modern-30-11.md, Abschnitt "Neu sichtbar").
 *
 * Zeigt, mit welchen Regeln ein neues Spiel ab Saison 1 startet. NICHTS davon ist hier hart verdrahtet: der Stand kommt aus dem
 * echten Setup (`buildNewGameStateFromBaseline`), wird mit denselben Lade-Stempeln versehen, die der Server beim ersten Laden
 * setzt (`lib/persistence/save-repository.ts`), und dann ueber die Resolver-Funktionen der jeweiligen Regel gelesen -- dieselben
 * Funktionen, die Wertung, Motor und Anzeige spaeter fragen. Gezeigt = gebucht.
 *
 * Reine Funktion, kein Schreibzugriff.
 */
import { stempleKaderErsatzNeuesSpiel } from "@/lib/resolve/kader-ersatz";
import { stempleAbstiegsKlauselNeuesSpiel } from "@/lib/resolve/abstiegs-klausel";
import { stempleGeldLuecken } from "@/lib/resolve/geld-luecken";
import { stempleKaufMitAbfindung } from "@/lib/resolve/kauf-mit-abfindung";
import { stempleForderungsGrenze } from "@/lib/resolve/forderungs-grenze";
import { stempleLageAusgleichNeuesSpiel } from "@/lib/resolve/lage-ausgleich";
import { stempleSpielerWuenscheNeuesSpiel } from "@/lib/resolve/spieler-wuensche";
import { stempleLeistungsGehaltNeuesSpiel } from "@/lib/resolve/leistungs-gehalt";
import { stempleAlterLaufzeitNeuesSpiel } from "@/lib/resolve/alter-laufzeit";
import { stempleManagerKarussellNeuesSpiel } from "@/lib/resolve/manager-karussell";
import { stempleVorstandZielPoolNeuesSpiel } from "@/lib/resolve/vorstand-ziel-pool";
import { stempleLohnWachstumNeuesSpiel } from "@/lib/resolve/lohn-wachstum";
import { stempleKlubVerhaeltnisNeuesSpiel } from "@/lib/resolve/klub-verhaeltnis";
import { stempleGebaeudeUeberschussNeuesSpiel } from "@/lib/resolve/gebaeude-ueberschuss";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { awardsAktiv } from "@/lib/awards/awards-regel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kreditRatenAktiv } from "@/lib/finance/kredit-raten";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { battlefieldFormatFuer, stempleBattlefieldFormat } from "@/lib/resolve/battlefield-format";
import { stempleBasketballPuste } from "@/lib/resolve/basketball-puste";
import { stempleBasketballRegel } from "@/lib/resolve/basketball-regel";
import { breakingFormatFuer, stempleBreakingFormat } from "@/lib/resolve/breaking-format";
import { buehneInhaltFuer, stempleShowcaseFormat, stempleSpeedSchachFormat, stempleWettessenFormat } from "@/lib/resolve/buehne-inhalt";
import { climbingFormatFuer, stempleClimbingFormat } from "@/lib/resolve/climbing-format";
import { climbingRouteFuer, stempleClimbingRoute } from "@/lib/resolve/climbing-route";
import { dauerRegelFuer, stempleDauerRegel } from "@/lib/resolve/dauer-nach-kadergroesse";
import { entwicklungsRegelFuer } from "@/lib/resolve/entwicklung-regel";
import { formRegelFuer } from "@/lib/resolve/form-regel";
import { FORMKARTEN_WERTE_PLUSMINUS, formkartenPlusMinusFuer } from "@/lib/resolve/formkarten-regel";
import { stempleFormatVarianten } from "@/lib/resolve/format-varianten";
import { hockeyFormatFuer, stempleHockeyRollen } from "@/lib/resolve/hockey-rollen";
import { stempleHockeyModus } from "@/lib/resolve/hockey-modus";
import { stempleHockeyTorwart } from "@/lib/resolve/hockey-torwart";
import { stempleJuryRegel } from "@/lib/resolve/jury-regel";
import { stempleSchubDuellRegel } from "@/lib/resolve/schub-duell-regel";
import { stemplePusteRegel } from "@/lib/resolve/puste-regel";
import { stempleSchiriRegel } from "@/lib/resolve/schiri-regel";
import { stemplePersoenlichkeitsRegel } from "@/lib/resolve/persoenlichkeits-regel";
import { stempleAlterRegel } from "@/lib/resolve/alter-regel";
import { stempleWeltBoerse } from "@/lib/resolve/welt-boerse";
import { stempleNotReserve } from "@/lib/resolve/not-reserve";
import { stempleErloesNachFreigabe } from "@/lib/resolve/erloes-nach-freigabe";
import { stempleFormkartenStaerke } from "@/lib/resolve/formkarten-staerke";
import { stempleArenaStart } from "@/lib/resolve/arena-start";
import { stempleStartVertrauen } from "@/lib/resolve/start-vertrauen";
import { stempleBahnKontakt } from "@/lib/resolve/bahn-kontakt";
import { kampfRegelFuer, stempleKampfRegel } from "@/lib/resolve/kampf-regel";
import { kaderPlusFuer, kaderRegelFuer, stempleKaderRegel } from "@/lib/resolve/kader-regel";
import { stempleRuhmRegel } from "@/lib/resolve/ruhm-regel";
import { stempleArenaKern } from "@/lib/resolve/arena-kern";
import { stempleKampfartNachtrag } from "@/lib/resolve/kampfart-nachtrag";
import { stempleTdmFormat } from "@/lib/resolve/tdm-format";
import { stempleShowcaseRegel } from "@/lib/resolve/showcase-regel";
import { stempleStaffelFormat } from "@/lib/resolve/staffel-format";
import { stempleStaffelStrecke } from "@/lib/resolve/staffel-strecke";
import { stempleFechtenPlanke } from "@/lib/resolve/fechten-planke";
import { stempleSpurtTackleNaehe } from "@/lib/resolve/spurt-tackle-naehe";
import { stempleDuellPaarungNeuesSpiel } from "@/lib/resolve/duell-paarung";
import { stempleBasketballRebound } from "@/lib/resolve/basketball-rebound";
import { stempleTakeshiPool } from "@/lib/resolve/takeshi-pool";
import { stempleKampfLeicht } from "@/lib/resolve/kampf-leicht";
import { stempleTdmRollenAufstellung } from "@/lib/resolve/tdm-rollen-aufstellung";
import { stempleSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { stempleGastRueckfall } from "@/lib/resolve/gast-rueckfall";
import { stempleTransferBilanzRegel } from "@/lib/resolve/transfer-bilanz-regel";
import { stempleTrainingsWunsch } from "@/lib/resolve/trainings-wunsch";
import { stempleDreiPunkte } from "@/lib/resolve/drei-punkte";
import { stempleRundfahrtUndAbschnitte } from "@/lib/resolve/strecken-abschnitte";
import { stempleSaisonZuwachsDeckel } from "@/lib/resolve/saison-zuwachs-deckel";
import { stempleScoutAuftragRegel } from "@/lib/resolve/scout-auftrag-regel";
import { stempleScoutTempo } from "@/lib/resolve/scout-tempo";
import { stempleScoutTrupp } from "@/lib/resolve/scout-trupp";
import { stempleKiMindestkader } from "@/lib/resolve/ki-mindestkader";
import { stempleKiDraftKleinBudget } from "@/lib/resolve/ki-draft-klein-budget";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { stempleAbloeseModell } from "@/lib/resolve/abloese-modell";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleListenStimmung } from "@/lib/resolve/listen-stimmung";
import { stempleVermittlerAngebot } from "@/lib/resolve/vermittler-angebot";
import { stempleAufstiegPlayoff } from "@/lib/resolve/aufstieg-playoff";
import { stempleSpielervermittler } from "@/lib/resolve/spielervermittler";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleLaufzeitTendenz } from "@/lib/resolve/laufzeit-tendenz";
import { stempleMarktPreisGleich } from "@/lib/resolve/markt-preis-gleich";
import { stempleGeldKreislauf } from "@/lib/resolve/geld-kreislauf";
import { stempleVereinslosAbloese } from "@/lib/resolve/vereinslos-abloese";
import { stempleAbloeseBracket } from "@/lib/resolve/abloese-bracket";
import { stempleApronRegel } from "@/lib/resolve/apron-regel";
import { stempleApronScharf } from "@/lib/resolve/apron-scharf";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { stempleDraftGehaltRahmenNeuesSpiel } from "@/lib/resolve/draft-gehalt-rahmen";
import { stempleDraftGehaltBodenNeuesSpiel } from "@/lib/resolve/draft-gehalt-boden";
import { stempleVorstandReglerNeuesSpiel } from "@/lib/resolve/vorstand-regler";
import { stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";
import { stempleGebaeudeArtenNeuesSpiel } from "@/lib/resolve/gebaeude-arten";
import { stempleGebaeudeWerteNeuesSpiel } from "@/lib/resolve/gebaeude-werte";
import { stempleLohnGebietNeuesSpiel } from "@/lib/resolve/lohn-gebiet";
import { stempleKaufHaltbarNeuesSpiel } from "@/lib/resolve/kauf-haltbar";
import { stempleGehaltPufferNeuesSpiel } from "@/lib/resolve/gehalt-puffer";
import { stempleGehaltAusKasseNeuesSpiel } from "@/lib/resolve/gehalt-aus-kasse";
import { stempleMehrWechselNeuesSpiel } from "@/lib/resolve/mehr-wechsel";
import { stempleVerkaeuferWichtigkeitNeuesSpiel } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { stempleKaeuferEinstiegNeuesSpiel } from "@/lib/resolve/kaeufer-einstieg";
import { stempleNormalPreisNeuesSpiel } from "@/lib/resolve/normal-preis";
import { stempleMarktwertVerletzungNeuesSpiel } from "@/lib/resolve/marktwert-verletzung";
import { stempleKapitaenVerletztNeuesSpiel } from "@/lib/resolve/kapitaen-verletzt";
import { stempleKapitaenFaktoren } from "@/lib/resolve/kapitaen-faktoren";
import { stempleSozialBausteinNeuesSpiel } from "@/lib/resolve/sozial-baustein";
import { stempleCharakterAnweisungenNeuesSpiel } from "@/lib/resolve/charakter-anweisungen";
import { stempleAngebotsStreuungNeuesSpiel } from "@/lib/resolve/angebots-streuung";
import { stempleKiFehlkaufNeuesSpiel } from "@/lib/resolve/ki-fehlkauf";
import { stempleArenaSpreizungNeuesSpiel } from "@/lib/resolve/arena-spreizung";
import { stemplePlatzLeistungNeuesSpiel } from "@/lib/resolve/platz-leistung";
import { stempleIspyRuheNeuesSpiel } from "@/lib/resolve/ispy-ruhe";
import { stempleSchiriNachsichtNeuesSpiel } from "@/lib/resolve/schiri-nachsicht";
import { stempleKartenStrafenNeuesSpiel } from "@/lib/resolve/karten-strafen";
import { stemplePraegungNeuesSpiel } from "@/lib/resolve/praegung";
import { stempleAusweichen } from "@/lib/resolve/ausweichen";
import { stempleDirtySportNeuesSpiel } from "@/lib/resolve/dirty-sport";
import { stempleEinsatzPpNeuesSpiel } from "@/lib/resolve/einsatz-pp";
import { stempleStreitZeitNeuesSpiel } from "@/lib/resolve/streit-zeit";
import { stempleWettessenKoennenNeuesSpiel } from "@/lib/resolve/wettessen-koennen";
import { stempleWettessenGerichteNeuesSpiel } from "@/lib/resolve/wettessen-gerichte";
import { stempleIspyGemeinsamNeuesSpiel } from "@/lib/resolve/ispy-gemeinsam";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleEinnahmenFansNeuesSpiel } from "@/lib/resolve/einnahmen-fans";
import { stempleTvAufschlagNeuesSpiel } from "@/lib/resolve/tv-aufschlag";
import { stempleAuslandAufAbstiegNeuesSpiel } from "@/lib/resolve/ausland-auf-abstieg";
import { stempleSponsorMixNeuesSpiel } from "@/lib/resolve/sponsor-mix";
import { stempleSponsorTypen } from "@/lib/resolve/sponsor-typen";
import { stempleMvsSkalaNeuesSpiel } from "@/lib/resolve/mvs-skala";
import { stempleLaufzeitPlanNeuesSpiel } from "@/lib/resolve/laufzeit-plan";
import { stempleVerlaengerungPlanNeuesSpiel } from "@/lib/resolve/verlaengerung-plan";
import { stempleVertragsMitteNeuesSpiel } from "@/lib/resolve/vertrags-mitte";
import { stempleFruehVerlaengernNeuesSpiel } from "@/lib/resolve/frueh-verlaengern";
import { stempleAbgabeAufloesungNeuesSpiel } from "@/lib/resolve/abgabe-aufloesung";
import { stempleAbgangsRegelnNeuesSpiel } from "@/lib/resolve/abgangs-regeln";
import { stempleVertragAufloesenNeuesSpiel } from "@/lib/resolve/vertrag-aufloesen";
import { stempleAufloesungOhneMarktwertNeuesSpiel } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { stempleStartZieleNeuesSpiel } from "@/lib/resolve/start-ziele";
import { stempleEreignisseNeuesSpiel } from "@/lib/resolve/ereignisse";
import { stempleMarketingAktionenNeuesSpiel } from "@/lib/resolve/marketing-aktionen";
import { stempleVertragsendeOhneGeldNeuesSpiel } from "@/lib/resolve/vertragsende-ohne-geld";
import { stempleVorvertragNeuesSpiel } from "@/lib/resolve/vorvertrag";
import { stempleTvGeldSpieltagNeuesSpiel } from "@/lib/resolve/tv-geld-spieltag";
import { stempleHandgeldAufschlagNeuesSpiel } from "@/lib/resolve/handgeld-aufschlag";
import { stempleVerletzungsQuoteNeuesSpiel } from "@/lib/resolve/verletzungs-quote";
import { stempleVertrauenAktuellNeuesSpiel } from "@/lib/resolve/vertrauen-aktuell";
import { stempleAuslandsVerletzungenNeuesSpiel } from "@/lib/resolve/auslands-verletzungen";
import { stempleDraftGeldNeuesSpiel } from "@/lib/resolve/draft-geld";
import { stempleAuslandKaderNeuesSpiel } from "@/lib/resolve/ausland-kader";
import { stempleKaderNachBedarfNeuesSpiel } from "@/lib/resolve/kader-nach-bedarf";
import { stempleKiGeldNutzenNeuesSpiel } from "@/lib/resolve/ki-geld-nutzen";
import { stempleKiDuellNeuesSpiel } from "@/lib/resolve/ki-duell";
import { stempleKiTrainingLageNeuesSpiel } from "@/lib/resolve/ki-training-lage";
import { stempleKiKlubPflegeNeuesSpiel } from "@/lib/resolve/ki-klub-pflege";
import { stempleHaltefristNeuesSpiel } from "@/lib/resolve/haltefrist";
import { stempleStarsHaltenNeuesSpiel } from "@/lib/resolve/stars-halten";
import { stempleKlubPlanRegelNeuesSpiel } from "@/lib/resolve/klub-plan";
import { stempleKiBeobachterNeuesSpiel } from "@/lib/resolve/ki-beobachter";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleInteresseStufenNeuesSpiel } from "@/lib/resolve/interesse-stufen";
import { stempleKiDraftPlanNeuesSpiel } from "@/lib/resolve/ki-draft-plan";
import { stempleDraftApronNeuesSpiel } from "@/lib/resolve/draft-apron";
import { stempleDraftRestgeldNeuesSpiel } from "@/lib/resolve/draft-restgeld";
import { stempleKiDraftAlterNeuesSpiel } from "@/lib/resolve/ki-draft-alter";
import { stempleKlubGedaechtnisNeuesSpiel } from "@/lib/resolve/klub-gedaechtnis";
import { stempleVermittlerBieterNeuesSpiel } from "@/lib/resolve/vermittler-bieter";
import { stempleKlubGespraechNeuesSpiel } from "@/lib/resolve/klub-gespraech";
import { stempleKreditGespraechNeuesSpiel } from "@/lib/resolve/kredit-gespraech";
import { stempleKlubAbmachungenNeuesSpiel } from "@/lib/resolve/klub-abmachungen";
import { stempleKlauselRueckkaufNeuesSpiel } from "@/lib/resolve/klausel-rueckkauf";
import { stempleLeiheNeuesSpiel } from "@/lib/resolve/leihe";
import { stempleAuslandLeiheNeuesSpiel } from "@/lib/resolve/ausland-leihe";
import { stempleKadergeldOhneBauNeuesSpiel } from "@/lib/resolve/kadergeld-ohne-bau";
import { stempleSpannenSaatNeuesSpiel } from "@/lib/resolve/spannen-saat";
import { stempleGehaltsNachlassNeuesSpiel } from "@/lib/resolve/gehalts-nachlass";
import { stempleDraftGehaltSpanneNeuesSpiel } from "@/lib/resolve/draft-gehalt-spanne";
import { stempleDraftLaufzeitNeuesSpiel } from "@/lib/resolve/draft-laufzeit";
import { stempleDraftVerhandlung } from "@/lib/resolve/draft-verhandlung";
import { stempleVertragsPunkte } from "@/lib/resolve/vertrags-punkte";
import { stempleKiScoutZielNeuesSpiel } from "@/lib/resolve/ki-scout-ziel";
import { stempleTeamKernNeuesSpiel } from "@/lib/resolve/team-kern";
import { stempleSponsorLos } from "@/lib/resolve/sponsor-los";
import { stempleMoralLeistungNeuesSpiel } from "@/lib/resolve/moral-leistung";
import { stempleKiVerkaufLeistungNeuesSpiel } from "@/lib/resolve/ki-verkauf-leistung";
import { stempleKiNachwuchsNeuesSpiel } from "@/lib/resolve/ki-nachwuchs";
import { stempleKiAngeboteNeuesSpiel } from "@/lib/resolve/ki-angebote";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { stempleGemeinsamerMarkt } from "@/lib/resolve/gemeinsamer-markt";
import { stempleAuslandPreisGleich } from "@/lib/resolve/ausland-preis-gleich";
import { stempleErstVerlaengern } from "@/lib/resolve/erst-verlaengern";
import { stempleVerlaengernVorVerkaufNeuesSpiel } from "@/lib/resolve/verlaengern-vor-verkauf";
import { stempleKiVertragsMassNeuesSpiel } from "@/lib/resolve/ki-vertrags-mass";
import { stempleKiDirektAuslandNeuesSpiel } from "@/lib/resolve/ki-direkt-ausland";
import { stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleAuslandMarktNeuesSpiel } from "@/lib/resolve/ausland-markt";
import { stempleAuslandsGmNeuesSpiel } from "@/lib/resolve/auslands-gm";
import { stempleAuslandVolleKaderNeuesSpiel } from "@/lib/resolve/ausland-volle-kader";
import { stempleAuslandBesteFreieNeuesSpiel } from "@/lib/resolve/ausland-beste-freie";
import { stempleKaufBedarfNeuesSpiel } from "@/lib/resolve/kauf-bedarf";
import { stempleAuslandLohnNeuesSpiel } from "@/lib/resolve/ausland-lohn";
import { stempleKiKlubWissenNeuesSpiel } from "@/lib/resolve/ki-klub-wissen";
import { stempleKaderTrainingNeuesSpiel } from "@/lib/resolve/kader-training";
import { stempleKiKraefteNeuesSpiel } from "@/lib/resolve/ki-kraefte";
import { stempleWachstumsBremseNeuesSpiel } from "@/lib/resolve/wachstums-bremse";
import { stempleTrainingsHaerteNeuesSpiel } from "@/lib/resolve/trainings-haerte";
import { stempleWachstumsFormelNeuesSpiel } from "@/lib/resolve/wachstums-formel";
import { stempleWortZaehltNeuesSpiel } from "@/lib/resolve/wort-zaehlt";
import { stempleKampfRollenNeuesSpiel } from "@/lib/resolve/kampf-rollen";
import { stempleMinidmFallenNeuesSpiel } from "@/lib/resolve/minidm-fallen";
import { stempleBattlefieldBundNeuesSpiel } from "@/lib/resolve/battlefield-bund";
import { stempleDraftRuecklageFest } from "@/lib/resolve/draft-ruecklage-fest";
import { stempleVorstandEinZiel } from "@/lib/resolve/vorstand-ein-ziel";
import { stempleKaderSymmetrieNeuesSpiel } from "@/lib/resolve/kader-symmetrie";
import { stempleMindestkaderAusnahmeNeuesSpiel } from "@/lib/resolve/mindestkader-ausnahme";
import { stempleErsatzDeckelNeuesSpiel } from "@/lib/resolve/ersatz-deckel";
import { stempleKiNotkaderNeuesSpiel } from "@/lib/resolve/ki-notkader";
import { stempleKaderSicherungNeuesSpiel } from "@/lib/resolve/kader-sicherung";
import { stempleSaisonKreditNeuesSpiel } from "@/lib/resolve/saison-kredit";
import { stempleHandelsklubNeuesSpiel } from "@/lib/resolve/handelsklub";
import { stempleKlubGeldplanNeuesSpiel } from "@/lib/resolve/klub-geldplan";
import { stempleStammHaltenNeuesSpiel } from "@/lib/resolve/stamm-halten";
import { stempleKiKaufpreisNeuesSpiel } from "@/lib/resolve/ki-kaufpreis";
import { stempleKaufMitVertragNeuesSpiel } from "@/lib/resolve/kauf-mit-vertrag";
import { stempleGeldverleiherNeuesSpiel } from "@/lib/resolve/geldverleiher";
import { stempleVereinslosSofortNeuesSpiel } from "@/lib/resolve/vereinslos-sofort";
import { stempleAbschlussBestaetigungNeuesSpiel } from "@/lib/resolve/abschluss-bestaetigung";
import { stempleGeldGebietNeuesSpiel } from "@/lib/resolve/geld-gebiet";
import { stempleKarriereEndeNeuesSpiel } from "@/lib/resolve/karriere-ende";
import { stempleVerletzungsFolgenNeuesSpiel } from "@/lib/resolve/verletzungs-folgen";
import { stempleSpielerLeidenNeuesSpiel } from "@/lib/resolve/spieler-leiden";
import { stempleLeidenBehandlungNeuesSpiel } from "@/lib/resolve/leiden-behandlung";
import { stempleZinsenNeuesSpiel } from "@/lib/resolve/zinsen";
import { stempleVerletzungsKatalog } from "@/lib/resolve/verletzungs-katalog";
import { stempleRehaVerletzungNeuesSpiel } from "@/lib/resolve/reha-verletzung";
import { stempleVerletzungsSchadenNeuesSpiel } from "@/lib/resolve/verletzungs-schaden";
import { stempleVerletzungsMomentNeuesSpiel } from "@/lib/resolve/verletzungs-moment";
import { stempleAuslandGehaltWeltNeuesSpiel } from "@/lib/resolve/ausland-gehalt-welt";
import { stempleAuslandGeldNeuesSpiel } from "@/lib/resolve/ausland-geld";
import { stempleScoutDuell } from "@/lib/resolve/scout-duell";
import { stempleScoutSpannenNeuesSpiel } from "@/lib/resolve/scout-spannen";
import { stempleScoutKraftNeuesSpiel } from "@/lib/resolve/scout-kraft";
import { stempleVerkaufsWegeNeuesSpiel } from "@/lib/resolve/verkaufs-wege";
import { stempleAbloeseRatenNeuesSpiel } from "@/lib/resolve/abloese-raten";
import { stempleTransferGeldSofortNeuesSpiel } from "@/lib/resolve/transfer-geld-sofort";
import { stempleSommerGeldNeuesSpiel } from "@/lib/resolve/sommer-geld";
import { stempleVerhandlungGeduldNeuesSpiel } from "@/lib/resolve/verhandlung-geduld";
import { stempleVerhandlungSpielraumNeuesSpiel } from "@/lib/resolve/verhandlung-spielraum";
import { stempleVerhandlungInteressenNeuesSpiel } from "@/lib/resolve/verhandlung-interessen";
import { stempleVerhandlungKlauselnNeuesSpiel } from "@/lib/resolve/verhandlung-klauseln";
import { stempleAngebotsTischNeuesSpiel } from "@/lib/resolve/angebots-tisch";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";
import { stempleVertragslosWeiterverkaufNeuesSpiel } from "@/lib/resolve/vertragslos-weiterverkauf";
import { stempleEinsatzBoniNeuesSpiel } from "@/lib/resolve/einsatz-boni";
import { stempleKiKaeuferNeuesSpiel } from "@/lib/resolve/ki-kaeufer";
import { stempleVerhandlungSpielerNeuesSpiel } from "@/lib/resolve/verhandlung-spieler";
import { stempleHandgeldNurFreiNeuesSpiel } from "@/lib/resolve/handgeld-nur-frei";
import { stempleAuslandsMarktpreisNeuesSpiel } from "@/lib/resolve/auslands-marktpreis";
import { stempleHandgeldMarktwertNeuesSpiel } from "@/lib/resolve/handgeld-marktwert";
import { stempleAuslandReichtumNeuesSpiel } from "@/lib/resolve/ausland-reichtum";
import { stempleVorstandGehaltBasisNeuesSpiel } from "@/lib/resolve/vorstand-gehalt-basis";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleStartplatzLigaNeuesSpiel } from "@/lib/resolve/startplatz-liga";
import { stempleSponsorScheinZielNeuesSpiel } from "@/lib/resolve/sponsor-schein-ziel";
import { stempleMarktwertAufschlagNeuesSpiel } from "@/lib/resolve/marktwert-aufschlag";
import { stempleMarktwertNebelNeuesSpiel } from "@/lib/resolve/marktwert-nebel";
import { stempleVkWegNeuesSpiel } from "@/lib/resolve/vk-weg";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import { stempleSchattenWelt } from "@/lib/resolve/schatten-welt";
import { stempleSchattenBremse } from "@/lib/resolve/schatten-bremse";
import { stempleAuslandBuchung } from "@/lib/resolve/ausland-buchung";
import { stempleAuslandNiveau } from "@/lib/resolve/ausland-niveau";
import { stempleSchattenWertung } from "@/lib/resolve/schatten-wertung";
import { stempleAuslandsAngebote } from "@/lib/resolve/auslands-angebote";
import { stempleSchattenHandschrift } from "@/lib/resolve/schatten-handschrift";
import { stempleAuslandsPreis } from "@/lib/resolve/auslands-preis";
import { stempleKaeuferGebot } from "@/lib/resolve/kaeufer-gebot";
import { stempleKaeuferVerfuegbarkeit } from "@/lib/resolve/kaeufer-verfuegbarkeit";
import { stempleGehaltsModell } from "@/lib/resolve/gehalts-modell";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVertragsloseAngebot } from "@/lib/resolve/vertragslose-angebot";
import { stempleGehaltskurve } from "@/lib/resolve/gehaltskurve";
import { stempleForderungAufschlag } from "@/lib/resolve/forderung-aufschlag";
import { stempleEntfaltungEinsatz } from "@/lib/resolve/entfaltung-einsatz";
import { stempleAbbauBremse } from "@/lib/resolve/abbau-bremse";
import { stempleWeltEntwicklung } from "@/lib/resolve/welt-entwicklung";
import { stempleAuslandEntwicklung } from "@/lib/resolve/ausland-entwicklung";
import { stempleKlassenAusgleich } from "@/lib/resolve/klassen-ausgleich";
import { stempleNachwuchsSchub } from "@/lib/resolve/nachwuchs-schub";
import { stempleAltersRisiko } from "@/lib/resolve/alters-risiko";
import { stempleVolkAlterung } from "@/lib/resolve/volk-alterung";
import { stempleEntwicklungsplaetze } from "@/lib/resolve/entwicklungsplaetze";
import { stempleVerlaengerungLeistung } from "@/lib/resolve/verlaengerung-leistung";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { stempleKiVormerken } from "@/lib/resolve/ki-vormerken";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleTransferImmer } from "@/lib/resolve/transfer-immer";
import { stempleKaderAmWechsel } from "@/lib/resolve/kader-am-wechsel";
import { stempleKaufZusage } from "@/lib/resolve/kauf-zusage";
import { stempleVerlaengertSperre } from "@/lib/resolve/verlaengert-sperre";
import { stempleLieblingZiel } from "@/lib/resolve/liebling-ziel";
import { stempleArchivSaisons } from "@/lib/resolve/archiv-saisons";
import { stempleKiDraftStory } from "@/lib/resolve/ki-draft-story";
import { stempleKiDraftLore } from "@/lib/resolve/ki-draft-lore";
import { stempleKiLoreMarkt } from "@/lib/resolve/ki-lore-markt";
import { stempleKiDraftTabelle } from "@/lib/resolve/ki-draft-tabelle";
import { stempleBauzeitRegel } from "@/lib/resolve/bauzeit-regel";
import { stempleVorstandGespraechRegel } from "@/lib/resolve/vorstand-gespraech-regel";
import { stempleVorstandVerhandlung } from "@/lib/resolve/vorstand-verhandlung";
import { stempleKiKreditAnfrage } from "@/lib/resolve/ki-kredit-anfrage";
import { stempleKiDraftClaude } from "@/lib/resolve/ki-draft-claude";
import { stempleVorstandBaufreigabe } from "@/lib/resolve/vorstand-baufreigabe";
import { stempleKiVorstandVerhandlung } from "@/lib/resolve/ki-vorstand-verhandlung";
import { stempleBudgetHebel } from "@/lib/resolve/budget-hebel";
import { stempleVorstandZielZusage } from "@/lib/resolve/vorstand-ziel-zusage";
import { stempleVerhandlungstischNeuesSpiel } from "@/lib/resolve/verhandlungstisch";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { ppTagesankerFuer, ppTagesverteilungFuer } from "@/lib/resolve/pp-tagesanker";
import { sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { spielzeitRegelFuer, SPIELZEIT_DISZIPLINEN, stempleSpielzeitRegel } from "@/lib/resolve/spielzeit-regel";
import { takeshiKursFuer, stempleTakeshiKurs } from "@/lib/resolve/takeshi-kurs";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { ergebnisSkalaVersionFuer } from "@/lib/resolve/wertungs-skalen";
import { wertungEinMassFuer, stempleWertungEinMass } from "@/lib/resolve/wertung-ein-mass";
import { stempleWertungsModi } from "@/lib/resolve/wertungs-modus";
import { toepfeAbSaison1, wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { zeitfahrenStreckeFuer, stempleZeitfahrenStrecke } from "@/lib/resolve/zeitfahren-strecke";
import { ligaGroesseFuer, teamAnzahlFuer } from "@/lib/season/league-split";
import { stempleVorstandFensterTopf } from "@/lib/resolve/vorstand-fenster-topf";
import { stempleKiOhneTauschNeuesSpiel } from "@/lib/resolve/ki-ohne-tausch";
import { stempleWechselGehaltNeuesSpiel } from "@/lib/resolve/wechsel-gehalt";
import { stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { potenzialUnsicherFuer, stemplePotenzialUnsicherNachLaden } from "@/lib/resolve/potenzial-unsicher";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";

export type RegelstandGruppe = {
  /** Kurzer Gruppenname (Spalte links), z. B. "Wertung". */
  titel: string;
  /** Einzelne Regeln, in der Anzeige mit " · " getrennt. */
  punkte: string[];
};

export type Regelstand = {
  modus: "manager" | "battle";
  gruppen: RegelstandGruppe[];
};

const ZEITFAHREN_TEXT = { alt: "Zeitfahren kurz", lang: "Zeitfahren lang", dicht: "Zeitfahren lang, dichte Startfolge" } as const;
const TAKESHI_TEXT = { alt: "Takeshi alt", lang: "Takeshi lang", weit: "Takeshi weit" } as const;

/**
 * Setzt auf den frisch gebauten Stand dieselben Lade-Stempel, die der Server beim ersten Laden des Spielstands setzt
 * (Ausschnitt aus `save-repository.ts`, nur die reinen Stempel, ohne Persistenz). Danach lesen die Resolver wie im echten Spiel.
 */
function mitLadeStempeln(eingang: GameState): GameState {
  const gameState = stempleWettessenKoennenNeuesSpiel(stempleWettessenGerichteNeuesSpiel(stempleStreitZeitNeuesSpiel(stempleAusweichen(stempleEinsatzPpNeuesSpiel(stempleDirtySportNeuesSpiel(eingang))))));
  return stempleSpielzeitRegel(
    stempleDauerRegel(
      stempleKaderRegel(
        stempleSpeedSchachFormat(
          stempleWettessenFormat(
            stempleShowcaseFormat(
              stempleClimbingRoute(
                stempleTakeshiKurs(
                  stempleZeitfahrenStrecke(
                    stempleKampfRegel(
                      stempleWertungsModi(
                        stempleWertungEinMass(
                          stempleHockeyModus(
                            stempleFormatVarianten(
                              stempleHockeyRollen(
                                stempleBreakingFormat(
                                  stempleBasketballRegel(
                                    stempleBasketballPuste(
<<<<<<< HEAD
                                      stempleZuHabenNeuesSpiel(stempleAngebotsTischNeuesSpiel(stempleErloesNachFreigabe(stempleGehaltsNachlassNeuesSpiel(stempleCharakterAnweisungenNeuesSpiel(stempleSozialBausteinNeuesSpiel(stempleKlubVerhaeltnisNeuesSpiel(stempleStartplatzLigaNeuesSpiel(stempleKiMarktListeNeuesSpiel(stempleKaderAmWechsel(stempleAuslandsVerletzungenNeuesSpiel(stempleKaderNachBedarfNeuesSpiel(stempleKaufBedarfNeuesSpiel(stempleVertrauenAktuellNeuesSpiel(stempleArchivSaisons(stempleKiVorstandVerhandlung(stempleWachstumsBremseNeuesSpiel(stempleTrainingsHaerteNeuesSpiel(stempleKiKraefteNeuesSpiel(stempleVerletzungsQuoteNeuesSpiel(stempleVerletzungsMomentNeuesSpiel(stempleVerletzungsSchadenNeuesSpiel(stempleRehaVerletzungNeuesSpiel(stempleVerletzungsKatalog(stempleMinidmFallenNeuesSpiel(stempleKampfRollenNeuesSpiel(stempleLeidenBehandlungNeuesSpiel(stempleVorstandEinZiel(stempleDraftRuecklageFest(stempleSpielerLeidenNeuesSpiel(stempleVerletzungsFolgenNeuesSpiel(stempleStaffelStrecke(stempleKiVormerken(stempleTransferImmer(stempleTransferWechsel(stempleForderungAufschlag(stempleVerlaengerungLeistung(stempleGehaltskurve(stempleGehaltsMarkt(stempleGehaltsModell(stempleKaeuferVerfuegbarkeit(stempleKaeuferGebot(stempleArenaStart(stempleKiDraftClaude(stempleKiKreditAnfrage(stempleVorstandBaufreigabe(stempleVorstandVerhandlung(stempleVorstandGespraechRegel(stempleBahnKontakt(stempleVorstandZielZusage(stempleBudgetHebel(stempleDreiPunkte(stempleBauzeitRegel(stempleTransferBilanzRegel(stempleGastRueckfall(stempleKampfLeicht(stempleStaffelFormat(stempleTdmFormat(stemplePusteRegel(stempleJuryRegel(stempleSchubDuellRegel(stempleTakeshiPool(stempleDuellPaarungNeuesSpiel(stempleSpurtTackleNaehe(stempleFechtenPlanke(stempleArenaKern(stempleRuhmRegel(stempleHockeyTorwart(stempleBattlefieldFormat(stempleClimbingFormat(stempleScoutAuftragRegel(stempleSaisonZuwachsDeckel(stempleRundfahrtUndAbschnitte(stempleSpielerBeziehungen(stemplePersoenlichkeitsRegel(stempleSchiriRegel(stempleFormkartenStaerke(stempleKiDraftKleinBudget(stempleKiDraftLore(stempleKiDraftStory(stempleKiMindestkader(stempleTrainingsWunsch(stempleShowcaseRegel(stempleVermittlerAngebot(stempleListenStimmung(stempleTransferlisteRegel(stempleAbloeseModell(stempleVerhandlungRegel(stempleTransferMitte(stempleScoutTrupp(stempleScoutTempo(stempleAufstiegPlayoff(stempleAuslandsAngebote(stempleSchattenWertung(stempleAuslandNiveau(stempleSchattenBremse(stempleSchattenWelt(stempleAuslandsPreis(stempleSchattenHandschrift(stempleAbloeseBracket(stempleHandgeldRegel(stempleAlterRegel(stempleVorstandFensterTopf(stempleSpielervermittler(stempleBasketballRebound(stempleLaufzeitTendenz(stempleMarktPreisGleich(stempleAngebotVorgang(stempleKiDraftTabelle(stempleKiLoreMarkt(stempleGeldKreislauf(stempleEntwicklungsplaetze(stempleEntfaltungEinsatz(stempleWeltEntwicklung(stempleNotReserve(stempleWeltBoerse(stempleAuslandBuchung(stempleStartVertrauen(stempleApronScharf(stempleVertragsloseAngebot(stempleTdmRollenAufstellung(stempleVereinslosAbloese(stempleApronRegel(stempleVorstandGehaltBasisNeuesSpiel(stempleAuslandGehaltWeltNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleGebaeudeArtenNeuesSpiel(stempleGebaeudeUeberschussNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel(stempleLigageldNeuesSpiel(stempleAuslandKaderNeuesSpiel(stempleDraftGeldNeuesSpiel(stempleDraftGehaltBodenNeuesSpiel(stempleDraftGehaltRahmenNeuesSpiel(stempleKarriereEndeNeuesSpiel(stempleMarktwertNebelNeuesSpiel(stempleMarktwertAufschlagNeuesSpiel(stempleMarktwertModellNeuesSpiel(stempleAuslandReichtumNeuesSpiel(stempleAbloeseRatenNeuesSpiel(stempleVerhandlungGeduldNeuesSpiel(stempleHandgeldMarktwertNeuesSpiel(stempleAuslandsMarktpreisNeuesSpiel(stempleHandgeldNurFreiNeuesSpiel(stempleVerhandlungSpielerNeuesSpiel(stempleEinsatzBoniNeuesSpiel(stempleVerhandlungKlauselnNeuesSpiel(stempleKiKaeuferNeuesSpiel(stempleVerhandlungInteressenNeuesSpiel(stempleVerhandlungSpielraumNeuesSpiel(stempleGeldGebietNeuesSpiel(stempleLohnGebietNeuesSpiel(stempleKaufHaltbarNeuesSpiel(stempleVertragAufloesenNeuesSpiel(stempleAbgabeAufloesungNeuesSpiel(stempleWechselGehaltNeuesSpiel(stempleKiOhneTauschNeuesSpiel(stempleAuslandDirektkaufNeuesSpiel(stempleMehrWechselNeuesSpiel(stempleGeldVerteilungNeuesSpiel(stempleGehaltPufferNeuesSpiel(stempleSaisonKreditNeuesSpiel(stempleKiAngeboteNeuesSpiel(stempleScoutDuell(stempleVkWegNeuesSpiel(stempleAuslandGeldNeuesSpiel(stempleKiNotkaderNeuesSpiel(stempleVereinslosSofortNeuesSpiel(stempleKaderSicherungNeuesSpiel(stempleErsatzDeckelNeuesSpiel(stempleMindestkaderAusnahmeNeuesSpiel(stempleKaderSymmetrieNeuesSpiel(stempleSponsorScheinZielNeuesSpiel(stempleSponsorTreueNeuesSpiel(stempleSponsorOhneRangNeuesSpiel(stempleKaderTrainingNeuesSpiel(stempleVorstandReglerNeuesSpiel(stempleAufloesungOhneMarktwertNeuesSpiel(stempleAuslandLohnNeuesSpiel(stempleAuslandsGmNeuesSpiel(stempleAuslandMarktNeuesSpiel(stempleKiDirektAuslandNeuesSpiel(stempleVorvertragNeuesSpiel(stempleAbgangsRegelnNeuesSpiel(stempleTvGeldSpieltagNeuesSpiel(stempleVertragsendeOhneGeldNeuesSpiel(stempleHandgeldAufschlagNeuesSpiel(stempleVerlaengerungPlanNeuesSpiel(stempleKaderErsatzNeuesSpiel(stempleLaufzeitPlanNeuesSpiel(stempleAngebotsStreuungNeuesSpiel(stempleVerkaeuferWichtigkeitNeuesSpiel(stempleKiKlubWissenNeuesSpiel(stempleScoutKraftNeuesSpiel(stempleScoutSpannenNeuesSpiel(stempleNormalPreisNeuesSpiel(stempleKaeuferEinstiegNeuesSpiel(stempleKiFehlkaufNeuesSpiel(stempleEreignisseNeuesSpiel(stempleAbschlussBestaetigungNeuesSpiel(stempleStartZieleNeuesSpiel(stempleVerkaufsWegeNeuesSpiel(stempleSommerGeldNeuesSpiel(stempleTransferGeldSofortNeuesSpiel(stempleArenaSpreizungNeuesSpiel(stempleIspyGemeinsamNeuesSpiel(stemplePraegungNeuesSpiel(stempleKartenStrafenNeuesSpiel(stempleSchiriNachsichtNeuesSpiel(stempleIspyRuheNeuesSpiel(stemplePlatzLeistungNeuesSpiel(stempleKapitaenFaktoren(stempleKapitaenVerletztNeuesSpiel(stempleKaufZusage(stempleAuslandBesteFreieNeuesSpiel(stempleAuslandVolleKaderNeuesSpiel(stempleGeldverleiherNeuesSpiel(stempleWortZaehltNeuesSpiel(stempleWachstumsFormelNeuesSpiel(stempleMvsSkalaNeuesSpiel(stempleKiNachwuchsNeuesSpiel(stempleAuslandLeiheNeuesSpiel(stempleLeiheNeuesSpiel(stempleKlubAbmachungenNeuesSpiel(stempleKreditGespraechNeuesSpiel(stempleKlubGespraechNeuesSpiel(stempleKlauselRueckkaufNeuesSpiel(stempleKlubGedaechtnisNeuesSpiel(stempleStarsHaltenNeuesSpiel(stempleHaltefristNeuesSpiel(stempleKiKlubPflegeNeuesSpiel(stempleKiTrainingLageNeuesSpiel(stempleKiDuellNeuesSpiel(stempleKlubPlanRegelNeuesSpiel(stempleKiFensterPlanNeuesSpiel(stempleKiBeobachterNeuesSpiel(stempleVermittlerBieterNeuesSpiel(stempleInteresseStufenNeuesSpiel(stempleKiDraftAlterNeuesSpiel(stempleDraftRestgeldNeuesSpiel(stempleDraftApronNeuesSpiel(stempleKiDraftPlanNeuesSpiel(stempleKiGeldNutzenNeuesSpiel(stempleKiVerkaufLeistungNeuesSpiel(stempleMoralLeistungNeuesSpiel(stempleKadergeldOhneBauNeuesSpiel(stempleDraftGehaltSpanneNeuesSpiel(stempleSpannenSaatNeuesSpiel(stempleKiScoutZielNeuesSpiel(stempleSponsorLos(stempleVerlaengertSperre(stempleTeamKernNeuesSpiel(stempleVertragsPunkte(stempleDraftVerhandlung(stempleDraftLaufzeitNeuesSpiel(stempleGehaltAusKasseNeuesSpiel(stempleFruehVerlaengernNeuesSpiel(stempleVertragsMitteNeuesSpiel(stempleBattlefieldBundNeuesSpiel(stempleLieblingZiel(stempleGebaeudeWerteNeuesSpiel(stempleVerhandlungstischNeuesSpiel(stempleLohnWachstumNeuesSpiel(stempleSponsorVertragsformNeuesSpiel(stempleMenschenRegelNeuesSpiel(stempleSaisonKalenderNeuesSpiel(stempleGeldPlanKosten(stempleMarketingAktionenNeuesSpiel(stempleGeldRestNeuesSpiel(stempleVorstandZielPoolNeuesSpiel(stempleAbbauBremse(stempleZinsenNeuesSpiel(stempleManagerKarussellNeuesSpiel(stempleVertragslosWeiterverkaufNeuesSpiel(stempleGemeinsamerMarkt(stempleKiVertragsMassNeuesSpiel(stempleVerlaengernVorVerkaufNeuesSpiel(stempleErstVerlaengern(stempleAuslandPreisGleich(stempleForderungsGrenze(stempleKaufMitAbfindung(stempleVolkAlterung(stempleAltersRisiko(stempleNachwuchsSchub(stempleAuslandEntwicklung(stempleGeldLuecken(stempleAlterLaufzeitNeuesSpiel(stempleLeistungsGehaltNeuesSpiel(stempleMarktwertVerletzungNeuesSpiel(stempleStammHaltenNeuesSpiel(stempleKlubGeldplanNeuesSpiel(stempleHandelsklubNeuesSpiel(stempleKaufMitVertragNeuesSpiel(stempleKiKaufpreisNeuesSpiel(stempleAbstiegsKlauselNeuesSpiel(stempleSponsorTypen(stempleSponsorMixNeuesSpiel(stempleTvAufschlagNeuesSpiel(stempleAuslandAufAbstiegNeuesSpiel(stempleEinnahmenFansNeuesSpiel(stempleKlassenAusgleich(stempleSpielerWuenscheNeuesSpiel(stempleLageAusgleichNeuesSpiel(stemplePotenzialUnsicherNachLaden(gameState, "neues-spiel"))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))),
=======
                                      stempleZuHabenNeuesSpiel(stempleAngebotsTischNeuesSpiel(stempleErloesNachFreigabe(stempleGehaltsNachlassNeuesSpiel(stempleCharakterAnweisungenNeuesSpiel(stempleSozialBausteinNeuesSpiel(stempleKlubVerhaeltnisNeuesSpiel(stempleStartplatzLigaNeuesSpiel(stempleKiMarktListeNeuesSpiel(stempleKaderAmWechsel(stempleAuslandsVerletzungenNeuesSpiel(stempleKaderNachBedarfNeuesSpiel(stempleKaufBedarfNeuesSpiel(stempleVertrauenAktuellNeuesSpiel(stempleArchivSaisons(stempleKiVorstandVerhandlung(stempleWachstumsBremseNeuesSpiel(stempleTrainingsHaerteNeuesSpiel(stempleKiKraefteNeuesSpiel(stempleVerletzungsQuoteNeuesSpiel(stempleVerletzungsMomentNeuesSpiel(stempleVerletzungsSchadenNeuesSpiel(stempleRehaVerletzungNeuesSpiel(stempleVerletzungsKatalog(stempleMinidmFallenNeuesSpiel(stempleKampfRollenNeuesSpiel(stempleLeidenBehandlungNeuesSpiel(stempleVorstandEinZiel(stempleDraftRuecklageFest(stempleSpielerLeidenNeuesSpiel(stempleVerletzungsFolgenNeuesSpiel(stempleStaffelStrecke(stempleKiVormerken(stempleTransferImmer(stempleTransferWechsel(stempleForderungAufschlag(stempleVerlaengerungLeistung(stempleGehaltskurve(stempleGehaltsMarkt(stempleGehaltsModell(stempleKaeuferVerfuegbarkeit(stempleKaeuferGebot(stempleArenaStart(stempleKiDraftClaude(stempleKiKreditAnfrage(stempleVorstandBaufreigabe(stempleVorstandVerhandlung(stempleVorstandGespraechRegel(stempleBahnKontakt(stempleVorstandZielZusage(stempleBudgetHebel(stempleDreiPunkte(stempleBauzeitRegel(stempleTransferBilanzRegel(stempleGastRueckfall(stempleKampfLeicht(stempleStaffelFormat(stempleTdmFormat(stemplePusteRegel(stempleJuryRegel(stempleSchubDuellRegel(stempleTakeshiPool(stempleDuellPaarungNeuesSpiel(stempleSpurtTackleNaehe(stempleFechtenPlanke(stempleKampfartNachtrag(stempleArenaKern(stempleRuhmRegel(stempleHockeyTorwart(stempleBattlefieldFormat(stempleClimbingFormat(stempleScoutAuftragRegel(stempleSaisonZuwachsDeckel(stempleRundfahrtUndAbschnitte(stempleSpielerBeziehungen(stemplePersoenlichkeitsRegel(stempleSchiriRegel(stempleFormkartenStaerke(stempleKiDraftKleinBudget(stempleKiDraftLore(stempleKiDraftStory(stempleKiMindestkader(stempleTrainingsWunsch(stempleShowcaseRegel(stempleVermittlerAngebot(stempleListenStimmung(stempleTransferlisteRegel(stempleAbloeseModell(stempleVerhandlungRegel(stempleTransferMitte(stempleScoutTrupp(stempleScoutTempo(stempleAufstiegPlayoff(stempleAuslandsAngebote(stempleSchattenWertung(stempleAuslandNiveau(stempleSchattenBremse(stempleSchattenWelt(stempleAuslandsPreis(stempleSchattenHandschrift(stempleAbloeseBracket(stempleHandgeldRegel(stempleAlterRegel(stempleVorstandFensterTopf(stempleSpielervermittler(stempleBasketballRebound(stempleLaufzeitTendenz(stempleMarktPreisGleich(stempleAngebotVorgang(stempleKiDraftTabelle(stempleKiLoreMarkt(stempleGeldKreislauf(stempleEntwicklungsplaetze(stempleEntfaltungEinsatz(stempleWeltEntwicklung(stempleNotReserve(stempleWeltBoerse(stempleAuslandBuchung(stempleStartVertrauen(stempleApronScharf(stempleVertragsloseAngebot(stempleTdmRollenAufstellung(stempleVereinslosAbloese(stempleApronRegel(stempleVorstandGehaltBasisNeuesSpiel(stempleAuslandGehaltWeltNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleGebaeudeArtenNeuesSpiel(stempleGebaeudeUeberschussNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel(stempleLigageldNeuesSpiel(stempleAuslandKaderNeuesSpiel(stempleDraftGeldNeuesSpiel(stempleDraftGehaltBodenNeuesSpiel(stempleDraftGehaltRahmenNeuesSpiel(stempleKarriereEndeNeuesSpiel(stempleMarktwertNebelNeuesSpiel(stempleMarktwertAufschlagNeuesSpiel(stempleMarktwertModellNeuesSpiel(stempleAuslandReichtumNeuesSpiel(stempleAbloeseRatenNeuesSpiel(stempleVerhandlungGeduldNeuesSpiel(stempleHandgeldMarktwertNeuesSpiel(stempleAuslandsMarktpreisNeuesSpiel(stempleHandgeldNurFreiNeuesSpiel(stempleVerhandlungSpielerNeuesSpiel(stempleEinsatzBoniNeuesSpiel(stempleVerhandlungKlauselnNeuesSpiel(stempleKiKaeuferNeuesSpiel(stempleVerhandlungInteressenNeuesSpiel(stempleVerhandlungSpielraumNeuesSpiel(stempleGeldGebietNeuesSpiel(stempleLohnGebietNeuesSpiel(stempleKaufHaltbarNeuesSpiel(stempleVertragAufloesenNeuesSpiel(stempleAbgabeAufloesungNeuesSpiel(stempleWechselGehaltNeuesSpiel(stempleKiOhneTauschNeuesSpiel(stempleAuslandDirektkaufNeuesSpiel(stempleMehrWechselNeuesSpiel(stempleGeldVerteilungNeuesSpiel(stempleGehaltPufferNeuesSpiel(stempleSaisonKreditNeuesSpiel(stempleKiAngeboteNeuesSpiel(stempleScoutDuell(stempleVkWegNeuesSpiel(stempleAuslandGeldNeuesSpiel(stempleKiNotkaderNeuesSpiel(stempleVereinslosSofortNeuesSpiel(stempleKaderSicherungNeuesSpiel(stempleErsatzDeckelNeuesSpiel(stempleMindestkaderAusnahmeNeuesSpiel(stempleKaderSymmetrieNeuesSpiel(stempleSponsorScheinZielNeuesSpiel(stempleSponsorTreueNeuesSpiel(stempleSponsorOhneRangNeuesSpiel(stempleKaderTrainingNeuesSpiel(stempleVorstandReglerNeuesSpiel(stempleAufloesungOhneMarktwertNeuesSpiel(stempleAuslandLohnNeuesSpiel(stempleAuslandsGmNeuesSpiel(stempleAuslandMarktNeuesSpiel(stempleKiDirektAuslandNeuesSpiel(stempleVorvertragNeuesSpiel(stempleAbgangsRegelnNeuesSpiel(stempleTvGeldSpieltagNeuesSpiel(stempleVertragsendeOhneGeldNeuesSpiel(stempleHandgeldAufschlagNeuesSpiel(stempleVerlaengerungPlanNeuesSpiel(stempleKaderErsatzNeuesSpiel(stempleLaufzeitPlanNeuesSpiel(stempleAngebotsStreuungNeuesSpiel(stempleVerkaeuferWichtigkeitNeuesSpiel(stempleKiKlubWissenNeuesSpiel(stempleScoutKraftNeuesSpiel(stempleScoutSpannenNeuesSpiel(stempleNormalPreisNeuesSpiel(stempleKaeuferEinstiegNeuesSpiel(stempleKiFehlkaufNeuesSpiel(stempleEreignisseNeuesSpiel(stempleAbschlussBestaetigungNeuesSpiel(stempleStartZieleNeuesSpiel(stempleVerkaufsWegeNeuesSpiel(stempleSommerGeldNeuesSpiel(stempleTransferGeldSofortNeuesSpiel(stempleArenaSpreizungNeuesSpiel(stempleIspyGemeinsamNeuesSpiel(stemplePraegungNeuesSpiel(stempleKartenStrafenNeuesSpiel(stempleSchiriNachsichtNeuesSpiel(stempleIspyRuheNeuesSpiel(stemplePlatzLeistungNeuesSpiel(stempleKapitaenFaktoren(stempleKapitaenVerletztNeuesSpiel(stempleKaufZusage(stempleAuslandBesteFreieNeuesSpiel(stempleAuslandVolleKaderNeuesSpiel(stempleGeldverleiherNeuesSpiel(stempleWortZaehltNeuesSpiel(stempleWachstumsFormelNeuesSpiel(stempleMvsSkalaNeuesSpiel(stempleKiNachwuchsNeuesSpiel(stempleAuslandLeiheNeuesSpiel(stempleLeiheNeuesSpiel(stempleKlubAbmachungenNeuesSpiel(stempleKreditGespraechNeuesSpiel(stempleKlubGespraechNeuesSpiel(stempleKlauselRueckkaufNeuesSpiel(stempleKlubGedaechtnisNeuesSpiel(stempleStarsHaltenNeuesSpiel(stempleHaltefristNeuesSpiel(stempleKiKlubPflegeNeuesSpiel(stempleKiTrainingLageNeuesSpiel(stempleKiDuellNeuesSpiel(stempleKlubPlanRegelNeuesSpiel(stempleKiFensterPlanNeuesSpiel(stempleKiBeobachterNeuesSpiel(stempleVermittlerBieterNeuesSpiel(stempleInteresseStufenNeuesSpiel(stempleKiDraftAlterNeuesSpiel(stempleDraftApronNeuesSpiel(stempleKiDraftPlanNeuesSpiel(stempleKiGeldNutzenNeuesSpiel(stempleKiVerkaufLeistungNeuesSpiel(stempleMoralLeistungNeuesSpiel(stempleKadergeldOhneBauNeuesSpiel(stempleDraftGehaltSpanneNeuesSpiel(stempleSpannenSaatNeuesSpiel(stempleKiScoutZielNeuesSpiel(stempleSponsorLos(stempleVerlaengertSperre(stempleTeamKernNeuesSpiel(stempleVertragsPunkte(stempleDraftVerhandlung(stempleDraftLaufzeitNeuesSpiel(stempleGehaltAusKasseNeuesSpiel(stempleFruehVerlaengernNeuesSpiel(stempleVertragsMitteNeuesSpiel(stempleBattlefieldBundNeuesSpiel(stempleLieblingZiel(stempleGebaeudeWerteNeuesSpiel(stempleVerhandlungstischNeuesSpiel(stempleLohnWachstumNeuesSpiel(stempleSponsorVertragsformNeuesSpiel(stempleMenschenRegelNeuesSpiel(stempleSaisonKalenderNeuesSpiel(stempleGeldPlanKosten(stempleMarketingAktionenNeuesSpiel(stempleGeldRestNeuesSpiel(stempleVorstandZielPoolNeuesSpiel(stempleAbbauBremse(stempleZinsenNeuesSpiel(stempleManagerKarussellNeuesSpiel(stempleVertragslosWeiterverkaufNeuesSpiel(stempleGemeinsamerMarkt(stempleKiVertragsMassNeuesSpiel(stempleVerlaengernVorVerkaufNeuesSpiel(stempleErstVerlaengern(stempleAuslandPreisGleich(stempleForderungsGrenze(stempleKaufMitAbfindung(stempleVolkAlterung(stempleAltersRisiko(stempleNachwuchsSchub(stempleAuslandEntwicklung(stempleGeldLuecken(stempleAlterLaufzeitNeuesSpiel(stempleLeistungsGehaltNeuesSpiel(stempleMarktwertVerletzungNeuesSpiel(stempleStammHaltenNeuesSpiel(stempleKlubGeldplanNeuesSpiel(stempleHandelsklubNeuesSpiel(stempleKaufMitVertragNeuesSpiel(stempleKiKaufpreisNeuesSpiel(stempleAbstiegsKlauselNeuesSpiel(stempleSponsorTypen(stempleSponsorMixNeuesSpiel(stempleTvAufschlagNeuesSpiel(stempleAuslandAufAbstiegNeuesSpiel(stempleEinnahmenFansNeuesSpiel(stempleKlassenAusgleich(stempleSpielerWuenscheNeuesSpiel(stempleLageAusgleichNeuesSpiel(stemplePotenzialUnsicherNachLaden(gameState, "neues-spiel"))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))),
>>>>>>> origin/main
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/** Liest den Regelstand aus einem frisch gebauten neuen Spiel (Saison 1, Spieltag 1). */
export function baueRegelstand(gebaut: GameState): Regelstand {
  const g = mitLadeStempeln(gebaut);
  const battle = g.scenarioMeta?.gameMode === "battle";
  const gruppen: RegelstandGruppe[] = [];

  // Wertung
  const pp = ppSkalaModus(g);
  gruppen.push({
    titel: "Wertung",
    punkte: [
      pp === "an" ? "PP-Skala C2" : pp === "roh" ? "PP roh" : "PP-Skala alt",
      ergebnisSkalaVersionFuer(g) === "e1" ? "Ergebnisskala E1 (0 bis 10 je Begegnung)" : "Ergebnisskala alt",
      ppTagesankerFuer(g) ? "PP-Tagesanker" : "ohne PP-Tagesanker",
      ppTagesverteilungFuer(g) ? "PP nach Platz im Feld" : "PP nach gezogenen Referenzen",
      ...(battle ? [wertungEinMassFuer(g) === "neu" ? "Wertung mit einem Maß" : "Wertung wie bisher"] : []),
    ],
  });

  // Formkarten
  const plusMinus = formkartenPlusMinusFuer(g);
  gruppen.push({
    titel: "Formkarten",
    punkte: plusMinus
      ? [`Plus/Minus mit Gegenfarbe`, `Werte ${FORMKARTEN_WERTE_PLUSMINUS.join("/")}`, "zählt in allen 20 Disziplinen"]
      : ["klassische Formkarten", "zählt in allen 20 Disziplinen"],
  });

  // Format, Dauer, Spielzeit nur im Battle Mode gestempelt
  if (battle) {
    const formate: string[] = [];
    formate.push(climbingFormatFuer(g) === "canyon" ? `Climbing Canyon, ${climbingRouteFuer(g) === "lang" ? "lange" : "kurze"} Route` : `Climbing Standard, ${climbingRouteFuer(g) === "lang" ? "lange" : "kurze"} Route`);
    const bf = battlefieldFormatFuer(g);
    formate.push(bf === "orte3" ? "Battlefield drei Orte" : bf === "domination5" ? "Battlefield Fünf Punkte" : "Battlefield Fünf Punkte frei");
    formate.push(breakingFormatFuer(g) === "tagteam" ? "Breaking Tag-Team" : "Breaking Gauntlet");
    formate.push(kampfRegelFuer(g) === "neu" ? "TDM und Mini-DM bis zum Ende" : "TDM und Mini-DM wie bisher");
    const hockey = hockeyFormatFuer(g);
    formate.push(hockey === "rollen" ? "Hockey mit Torwart und Rollen" : hockey === "neu" ? "Hockey mit Torwart" : "Hockey wie bisher");
    const basket = basketballFormatFuer(g);
    formate.push(basket === "rang" ? "Basketball Puste, Defense und Rangtreue" : basket === "defense" ? "Basketball Puste und Defense" : basket === "neu" ? "Basketball Puste" : "Basketball wie bisher");
    formate.push(ZEITFAHREN_TEXT[zeitfahrenStreckeFuer(g)] ?? "Zeitfahren");
    formate.push(TAKESHI_TEXT[takeshiKursFuer(g)] ?? "Takeshi");
    const buehne = (["showcase", "wettessen", "speed-schach"] as const).filter((d) => buehneInhaltFuer(g, d) === "neu");
    if (buehne.length > 0) formate.push(`Bühnen mit mehr Inhalt`);
    gruppen.push({ titel: "Formate", punkte: formate });

    const stempel = (g.seasonState as { formatVarianten?: { quelle?: string; disziplinen?: string[] } | null } | undefined)?.formatVarianten;
    const varianten = { aktiv: stempel?.quelle === "spiel", disziplinen: stempel?.disziplinen?.length ?? 0 };
    gruppen.push({
      titel: "Dauer",
      punkte: [
        dauerRegelFuer(g) !== "alt" ? "Spieldauer nach Kadergröße" : "Spieldauer wie bisher",
        spielzeitRegelFuer(g) === "kurz" ? `Kurze Spielzeit in ${SPIELZEIT_DISZIPLINEN.length} Disziplinen` : "Spielzeit wie bisher",
        varianten.aktiv ? `Format-Varianten in ${varianten.disziplinen} Disziplinen` : "ohne Format-Varianten",
      ],
    });
  }

  // Spieler
  gruppen.push({
    titel: "Spieler",
    punkte: [
      formRegelFuer(g) === "v2" ? "Form und Moral v2" : "Form und Moral v1",
      `Entwicklung „${entwicklungsRegelFuer(g)}“ je Spieltag`,
      trainingsVorliebenAktivFuer(g) ? "Trainingsvorlieben" : "ohne Trainingsvorlieben",
      potenzialUnsicherFuer(g) === "neu" ? "Potenzial unsicher" : "Potenzial fest",
      "verletzt = nicht einsetzbar",
    ],
  });

  // Geld
  const staffel = g.seasonState?.startbudgetStaffel;
  const kaderStart = staffel?.kaderStartkasse ?? 0;
  const kaderPlus = kaderPlusFuer(g);
  gruppen.push({
    titel: "Geld",
    punkte: [
      staffel?.regel === "neu" ? "Startbudget-Staffel" : "ohne Startbudget-Staffel",
      kaderStart > 0 ? `+${kaderStart} C Startkasse (Kader-Regel „${kaderRegelFuer(g)}“, +${kaderPlus} Plätze)` : `Kader-Regel „${kaderRegelFuer(g)}“`,
      sponsorTopfAktiv(g) ? "Sponsor-Topf" : "Sponsoren wie bisher",
      ...[
        ["Arena und Tickets", arenaAktiv(g)],
        ["Medaillen", medaillenAktiv(g)],
        ["Marketing", marketingAktiv(g)],
        ["Awards", awardsAktiv(g)],
        ["Kreditraten je Spieltag", kreditRatenAktiv(g)],
      ].map(([name, aktiv]) => (aktiv ? String(name) : `${name} aus`)),
    ],
  });

  // Vorstand
  const toepfe = toepfeAbSaison1(g);
  gruppen.push({
    titel: "Vorstand",
    punkte: [
      toepfe ? "Saison 1: zwei Töpfe und Vorstands-Quote (100 %)" : "Töpfe und Quote erst ab Saison 2",
      wirtschaftsRegel(g, "vertragsPlan") === "neu" ? "Vertragswert, Laufzeit 1 bis 5" : "Verträge wie bisher",
      wirtschaftsRegel(g, "verkaufSchwellen") === "neu" ? "Verkauf als Kosten-Nutzen-Abwägung" : "Verkauf mit festen Schwellen",
    ],
  });

  // Liga
  const spieltage = g.season?.matchdayIds?.length ?? 0;
  gruppen.push({
    titel: "Liga",
    punkte: [battle ? `Battle Mode, 2 × ${ligaGroesseFuer(g)} Klubs` : `Manager Mode, ${teamAnzahlFuer(g)} Klubs in einer Tabelle`, `${spieltage} Spieltage`],
  });

  return { modus: battle ? "battle" : "manager", gruppen };
}
