import { stempleAbstiegsKlausel } from "@/lib/resolve/abstiegs-klausel";
import { fuehreKaderWertBuch } from "@/lib/contracts/kader-ersatz";
import { stempleKaderErsatz } from "@/lib/resolve/kader-ersatz";
import { stempleManagerKarussell } from "@/lib/resolve/manager-karussell";
import { stempleGeldLuecken } from "@/lib/resolve/geld-luecken";
import { stempleKaufMitAbfindung } from "@/lib/resolve/kauf-mit-abfindung";
import { stempleKlubVerhaeltnis } from "@/lib/resolve/klub-verhaeltnis";
import { stempleLohnWachstum } from "@/lib/resolve/lohn-wachstum";
import { stempleGebaeudeUeberschuss } from "@/lib/resolve/gebaeude-ueberschuss";
import { stempleBattlefieldFormat } from "@/lib/resolve/battlefield-format";
import { stempleClimbingFormat } from "@/lib/resolve/climbing-format";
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
import { stempleArenaSpreizung } from "@/lib/resolve/arena-spreizung";
import { stempleArenaStart } from "@/lib/resolve/arena-start";
import { stempleStartVertrauen } from "@/lib/resolve/start-vertrauen";
import { stempleRuhmRegel } from "@/lib/resolve/ruhm-regel";
import { stempleArenaKern } from "@/lib/resolve/arena-kern";
import { stempleKampfartNachtrag } from "@/lib/resolve/kampfart-nachtrag";
import { stempleTdmFormat } from "@/lib/resolve/tdm-format";
import { stempleShowcaseRegel } from "@/lib/resolve/showcase-regel";
import { stempleStaffelFormat } from "@/lib/resolve/staffel-format";
import { stempleStaffelStrecke } from "@/lib/resolve/staffel-strecke";
import { stempleFechtenPlanke } from "@/lib/resolve/fechten-planke";
import { stempleSpurtTackleNaehe } from "@/lib/resolve/spurt-tackle-naehe";
import { stempleDuellPaarung } from "@/lib/resolve/duell-paarung";
import { stempleBasketballRebound } from "@/lib/resolve/basketball-rebound";
import { stempleTakeshiPool } from "@/lib/resolve/takeshi-pool";
import { stempleKampfLeicht } from "@/lib/resolve/kampf-leicht";
import { stempleTdmRollenAufstellung } from "@/lib/resolve/tdm-rollen-aufstellung";
import { stempleSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { bucheFrustNachSpieltag } from "@/lib/morale/frust";
import { bucheBeziehungenNachSpieltag } from "@/lib/beziehungen/ereignis-buchung";
import { bucheKartenNachSpieltag } from "@/lib/resolve/schiri-karten";
import { stempleGastRueckfall } from "@/lib/resolve/gast-rueckfall";
import { stempleTransferBilanzRegel } from "@/lib/resolve/transfer-bilanz-regel";
import { aktualisiereKapitaensDatensaetze } from "@/lib/morale/kapitaens-binde";
import { bucheKapitaensSpieltag } from "@/lib/morale/kapitaens-bilanz";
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
import { stempleLigageld } from "@/lib/resolve/ligageld";
import { stempleLohnKlassen } from "@/lib/resolve/lohn-klassen";
import { stempleDraftGehaltRahmen } from "@/lib/resolve/draft-gehalt-rahmen";
import { stempleDraftGehaltBoden } from "@/lib/resolve/draft-gehalt-boden";
import { stempleVorstandRegler } from "@/lib/resolve/vorstand-regler";
import { stempleLohnUnten } from "@/lib/resolve/lohn-unten";
import { stempleGebaeudeArten } from "@/lib/resolve/gebaeude-arten";
import { stempleGebaeudeWerte } from "@/lib/resolve/gebaeude-werte";
import { stempleLohnGebiet } from "@/lib/resolve/lohn-gebiet";
import { stempleKaufHaltbar } from "@/lib/resolve/kauf-haltbar";
import { stempleGehaltPuffer } from "@/lib/resolve/gehalt-puffer";
import { stempleGehaltAusKasse } from "@/lib/resolve/gehalt-aus-kasse";
import { stempleMehrWechsel } from "@/lib/resolve/mehr-wechsel";
import { stempleVerkaeuferWichtigkeit } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { stempleKaeuferEinstieg } from "@/lib/resolve/kaeufer-einstieg";
import { stempleMarktwertVerletzung } from "@/lib/resolve/marktwert-verletzung";
import { stempleKapitaenVerletzt } from "@/lib/resolve/kapitaen-verletzt";
import { stempleKapitaenFaktoren } from "@/lib/resolve/kapitaen-faktoren";
import { stempleSozialBaustein } from "@/lib/resolve/sozial-baustein";
import { stempleCharakterAnweisungen } from "@/lib/resolve/charakter-anweisungen";
import { stempleNormalPreis } from "@/lib/resolve/normal-preis";
import { stempleAngebotsStreuung } from "@/lib/resolve/angebots-streuung";
import { stempleKiFehlkauf } from "@/lib/resolve/ki-fehlkauf";
import { stemplePlatzLeistung } from "@/lib/resolve/platz-leistung";
import { stempleIspyRuhe } from "@/lib/resolve/ispy-ruhe";
import { stempleSchiriNachsicht } from "@/lib/resolve/schiri-nachsicht";
import { stempleKartenStrafen } from "@/lib/resolve/karten-strafen";
import { stemplePraegung } from "@/lib/resolve/praegung";
import { stempleAusweichen } from "@/lib/resolve/ausweichen";
import { stempleDirtySport } from "@/lib/resolve/dirty-sport";
import { stempleEinsatzPp } from "@/lib/resolve/einsatz-pp";
import { stempleStreitZeit } from "@/lib/resolve/streit-zeit";
import { stempleWettessenKoennen } from "@/lib/resolve/wettessen-koennen";
import { stempleWettessenGerichte } from "@/lib/resolve/wettessen-gerichte";
import { stempleIspyGemeinsam } from "@/lib/resolve/ispy-gemeinsam";
import { stempleGeldVerteilung } from "@/lib/resolve/geld-verteilung";
import { stempleEinnahmenFans } from "@/lib/resolve/einnahmen-fans";
import { stempleTvAufschlag } from "@/lib/resolve/tv-aufschlag";
import { stempleAuslandAufAbstieg } from "@/lib/resolve/ausland-auf-abstieg";
import { stempleSponsorMix } from "@/lib/resolve/sponsor-mix";
import { stempleSponsorTypen } from "@/lib/resolve/sponsor-typen";
import { stempleMvsSkala } from "@/lib/resolve/mvs-skala";
import { stempleLaufzeitPlan } from "@/lib/resolve/laufzeit-plan";
import { stempleVerlaengerungPlan } from "@/lib/resolve/verlaengerung-plan";
import { stempleVertragsMitte } from "@/lib/resolve/vertrags-mitte";
import { stempleFruehVerlaengern } from "@/lib/resolve/frueh-verlaengern";
import { stempleAbgabeAufloesung } from "@/lib/resolve/abgabe-aufloesung";
import { stempleAbgangsRegeln } from "@/lib/resolve/abgangs-regeln";
import { stempleVertragAufloesen } from "@/lib/resolve/vertrag-aufloesen";
import { stempleAufloesungOhneMarktwert } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { stempleEreignisse } from "@/lib/resolve/ereignisse";
import { stempleMarketingAktionen } from "@/lib/resolve/marketing-aktionen";
import { stempleVertragsendeOhneGeld } from "@/lib/resolve/vertragsende-ohne-geld";
import { stempleVorvertrag } from "@/lib/resolve/vorvertrag";
import { stempleTvGeldSpieltag } from "@/lib/resolve/tv-geld-spieltag";
import { stempleHandgeldAufschlag } from "@/lib/resolve/handgeld-aufschlag";
import { stempleVerletzungsQuote } from "@/lib/resolve/verletzungs-quote";
import { stempleVertrauenAktuell } from "@/lib/resolve/vertrauen-aktuell";
import { stempleAuslandsVerletzungen } from "@/lib/resolve/auslands-verletzungen";
import { stempleDraftGeld } from "@/lib/resolve/draft-geld";
import { stempleAuslandKader } from "@/lib/resolve/ausland-kader";
import { stempleKaderNachBedarf } from "@/lib/resolve/kader-nach-bedarf";
import { stempleKiGeldNutzen } from "@/lib/resolve/ki-geld-nutzen";
import { stempleKiDuell } from "@/lib/resolve/ki-duell";
import { stempleKiTrainingLage } from "@/lib/resolve/ki-training-lage";
import { stempleKiKlubPflege } from "@/lib/resolve/ki-klub-pflege";
import { stempleHaltefrist } from "@/lib/resolve/haltefrist";
import { stempleStarsHalten } from "@/lib/resolve/stars-halten";
import { stempleKlubPlanRegel } from "@/lib/resolve/klub-plan";
import { stempleKiBeobachter } from "@/lib/resolve/ki-beobachter";
import { stempleKiFensterPlan } from "@/lib/resolve/ki-fenster-plan";
import { stempleInteresseStufen } from "@/lib/resolve/interesse-stufen";
import { stempleKiDraftPlan } from "@/lib/resolve/ki-draft-plan";
import { stempleDraftApron } from "@/lib/resolve/draft-apron";
import { stempleDraftRestgeld } from "@/lib/resolve/draft-restgeld";
import { stempleKiDraftAlter } from "@/lib/resolve/ki-draft-alter";
import { stempleKlubGedaechtnis } from "@/lib/resolve/klub-gedaechtnis";
import { stempleVermittlerBieter } from "@/lib/resolve/vermittler-bieter";
import { stempleKlubGespraech } from "@/lib/resolve/klub-gespraech";
import { stempleKreditGespraech } from "@/lib/resolve/kredit-gespraech";
import { stempleKlubAbmachungen } from "@/lib/resolve/klub-abmachungen";
import { stempleKlauselRueckkauf } from "@/lib/resolve/klausel-rueckkauf";
import { stempleLeihe } from "@/lib/resolve/leihe";
import { stempleAuslandLeihe } from "@/lib/resolve/ausland-leihe";
import { stempleKadergeldOhneBau } from "@/lib/resolve/kadergeld-ohne-bau";
import { stempleSpannenSaat } from "@/lib/resolve/spannen-saat";
import { stempleDraftGehaltSpanne } from "@/lib/resolve/draft-gehalt-spanne";
import { stempleDraftLaufzeit } from "@/lib/resolve/draft-laufzeit";
import { stempleDraftVerhandlung } from "@/lib/resolve/draft-verhandlung";
import { stempleVertragsPunkte } from "@/lib/resolve/vertrags-punkte";
import { stempleKiScoutZiel } from "@/lib/resolve/ki-scout-ziel";
import { stempleTeamKern } from "@/lib/resolve/team-kern";
import { stempleMoralLeistung } from "@/lib/resolve/moral-leistung";
import { stempleKiVerkaufLeistung } from "@/lib/resolve/ki-verkauf-leistung";
import { stempleKiNachwuchs } from "@/lib/resolve/ki-nachwuchs";
import { stempleKiAngebote } from "@/lib/resolve/ki-angebote";
import { stempleAuslandDirektkauf } from "@/lib/resolve/ausland-direktkauf";
import { stempleGemeinsamerMarkt } from "@/lib/resolve/gemeinsamer-markt";
import { stempleAuslandPreisGleich } from "@/lib/resolve/ausland-preis-gleich";
import { stempleErstVerlaengern } from "@/lib/resolve/erst-verlaengern";
import { stempleVerlaengernVorVerkauf } from "@/lib/resolve/verlaengern-vor-verkauf";
import { stempleKiVertragsMass } from "@/lib/resolve/ki-vertrags-mass";
import { stempleKiDirektAusland } from "@/lib/resolve/ki-direkt-ausland";
import { stempleKiMarktListe } from "@/lib/resolve/ki-markt-liste";
import { stempleAuslandMarkt } from "@/lib/resolve/ausland-markt";
import { stempleAuslandsGm } from "@/lib/resolve/auslands-gm";
import { stempleAuslandVolleKader } from "@/lib/resolve/ausland-volle-kader";
import { stempleAuslandBesteFreie } from "@/lib/resolve/ausland-beste-freie";
import { stempleKaufBedarf } from "@/lib/resolve/kauf-bedarf";
import { stempleAuslandLohn } from "@/lib/resolve/ausland-lohn";
import { stempleKiKlubWissen } from "@/lib/resolve/ki-klub-wissen";
import { stempleKaderTraining } from "@/lib/resolve/kader-training";
import { stempleKiKraefte } from "@/lib/resolve/ki-kraefte";
import { stempleWachstumsBremse } from "@/lib/resolve/wachstums-bremse";
import { stempleTrainingsHaerte } from "@/lib/resolve/trainings-haerte";
import { stempleWachstumsFormel } from "@/lib/resolve/wachstums-formel";
import { stempleWortZaehlt } from "@/lib/resolve/wort-zaehlt";
import { stempleKampfRollen } from "@/lib/resolve/kampf-rollen";
import { stempleMinidmFallen } from "@/lib/resolve/minidm-fallen";
import { stempleBattlefieldBund } from "@/lib/resolve/battlefield-bund";
import { stempleDraftRuecklageFest } from "@/lib/resolve/draft-ruecklage-fest";
import { stempleVorstandEinZiel } from "@/lib/resolve/vorstand-ein-ziel";
import { stempleVorstandZielPool } from "@/lib/resolve/vorstand-ziel-pool";
import { stempleKaderSymmetrie } from "@/lib/resolve/kader-symmetrie";
import { stempleMindestkaderAusnahme } from "@/lib/resolve/mindestkader-ausnahme";
import { stempleErsatzDeckel } from "@/lib/resolve/ersatz-deckel";
import { stempleKiNotkader } from "@/lib/resolve/ki-notkader";
import { stempleKaderSicherung } from "@/lib/resolve/kader-sicherung";
import { stempleSaisonKredit } from "@/lib/resolve/saison-kredit";
import { stempleGeldverleiher } from "@/lib/resolve/geldverleiher";
import { stempleVereinslosSofort } from "@/lib/resolve/vereinslos-sofort";
import { stempleAbschlussBestaetigung } from "@/lib/resolve/abschluss-bestaetigung";
import { stempleGeldGebiet } from "@/lib/resolve/geld-gebiet";
import { stempleAuslandGehaltWelt } from "@/lib/resolve/ausland-gehalt-welt";
import { stempleAuslandGeld } from "@/lib/resolve/ausland-geld";
import { stempleScoutDuell } from "@/lib/resolve/scout-duell";
import { stempleScoutSpannen } from "@/lib/resolve/scout-spannen";
import { stempleScoutKraft } from "@/lib/resolve/scout-kraft";
import { stempleAttributSkala } from "@/lib/resolve/attribut-skala";
import { stempleVerkaufsWege } from "@/lib/resolve/verkaufs-wege";
import { stempleAbloeseRaten } from "@/lib/resolve/abloese-raten";
import { stempleTransferGeldSofort } from "@/lib/resolve/transfer-geld-sofort";
import { stempleSommerGeld } from "@/lib/resolve/sommer-geld";
import { stempleVerhandlungGeduld } from "@/lib/resolve/verhandlung-geduld";
import { stempleVerhandlungSpielraum } from "@/lib/resolve/verhandlung-spielraum";
import { stempleVerhandlungInteressen } from "@/lib/resolve/verhandlung-interessen";
import { stempleVerhandlungKlauseln } from "@/lib/resolve/verhandlung-klauseln";
import { stempleAngebotsTisch } from "@/lib/resolve/angebots-tisch";
import { stempleZuHaben } from "@/lib/resolve/zu-haben";
import { stempleVertragslosWeiterverkauf } from "@/lib/resolve/vertragslos-weiterverkauf";
import { stempleEinsatzBoni } from "@/lib/resolve/einsatz-boni";
import { stempleKiKaeufer } from "@/lib/resolve/ki-kaeufer";
import { stempleVerhandlungSpieler } from "@/lib/resolve/verhandlung-spieler";
import { stempleGehaltsNachlass } from "@/lib/resolve/gehalts-nachlass";
import { stempleHandgeldNurFrei } from "@/lib/resolve/handgeld-nur-frei";
import { stempleAuslandsMarktpreis } from "@/lib/resolve/auslands-marktpreis";
import { stempleHandgeldMarktwert } from "@/lib/resolve/handgeld-marktwert";
import { stempleAuslandReichtum } from "@/lib/resolve/ausland-reichtum";
import { stempleVorstandGehaltBasisMitQuote } from "@/lib/finance/vorstand-quote-dynamisch";
import { stempleEigeneSponsoren } from "@/lib/resolve/eigene-sponsoren";
import { stempleSponsorOhneRang } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorTreue } from "@/lib/resolve/sponsor-treue";
import { stempleSponsorLos } from "@/lib/resolve/sponsor-los";
import { stempleStartplatzLiga } from "@/lib/resolve/startplatz-liga";
import { stempleSponsorScheinZiel } from "@/lib/resolve/sponsor-schein-ziel";
import { stempleSponsorNachDraft } from "@/lib/resolve/sponsor-nach-draft";
import { stempleStartZiele } from "@/lib/resolve/start-ziele";
import { stempleMarktwertAufschlag } from "@/lib/resolve/marktwert-aufschlag";
import { stempleMarktwertNebel } from "@/lib/resolve/marktwert-nebel";
import { stempleVkWeg } from "@/lib/resolve/vk-weg";
import { stempleMarktwertModell } from "@/lib/resolve/marktwert-modell";
import { stempleSchattenWelt } from "@/lib/resolve/schatten-welt";
import { stempleSchattenBremse } from "@/lib/resolve/schatten-bremse";
import { stempleAuslandBuchung } from "@/lib/resolve/ausland-buchung";
import { stempleAuslandNiveau } from "@/lib/resolve/ausland-niveau";
import { stempleKarriereEnde } from "@/lib/resolve/karriere-ende";
import { stempleVerletzungsFolgen } from "@/lib/resolve/verletzungs-folgen";
import { stempleSpielerLeiden } from "@/lib/resolve/spieler-leiden";
import { stempleLeidenBehandlung } from "@/lib/resolve/leiden-behandlung";
import { stempleForderungsGrenze } from "@/lib/resolve/forderungs-grenze";
import { stempleLageAusgleich } from "@/lib/resolve/lage-ausgleich";
import { stempleSpielerWuensche } from "@/lib/resolve/spieler-wuensche";
import { stempleLeistungsGehalt } from "@/lib/resolve/leistungs-gehalt";
import { stempleAlterLaufzeit } from "@/lib/resolve/alter-laufzeit";
import { stempleZinsen } from "@/lib/resolve/zinsen";
import { stempleVerletzungsKatalog } from "@/lib/resolve/verletzungs-katalog";
import { stempleRehaVerletzung } from "@/lib/resolve/reha-verletzung";
import { stempleVerletzungsSchaden } from "@/lib/resolve/verletzungs-schaden";
import { stempleVerletzungsMoment } from "@/lib/resolve/verletzungs-moment";
import { stempleSchattenWertung } from "@/lib/resolve/schatten-wertung";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";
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
import { stempleKlassenAusgleichNurRegel, verankereKlassenWennNeu } from "@/lib/resolve/klassen-ausgleich";
import { stempleHandelsklub } from "@/lib/resolve/handelsklub";
import { stempleKlubGeldplan } from "@/lib/resolve/klub-geldplan";
import { stempleStammHalten } from "@/lib/resolve/stamm-halten";
import { stempleKiKaufpreis } from "@/lib/resolve/ki-kaufpreis";
import { stempleKaufMitVertrag } from "@/lib/resolve/kauf-mit-vertrag";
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
import { stempleVerhandlungstisch } from "@/lib/resolve/verhandlungstisch";
import { schliesseBauzeitAb } from "@/lib/facilities/facility-bauzeit";
import { bucheTransferBilanzNachSpieltag, friereTransferErwartungenEin } from "@/lib/board/transfer-bilanz";
import { stempleBasketballPuste } from "@/lib/resolve/basketball-puste";
import { stempleBasketballRegel } from "@/lib/resolve/basketball-regel";
import { stempleHockeyRollen } from "@/lib/resolve/hockey-rollen";
import { stempleHockeyModus } from "@/lib/resolve/hockey-modus";
import { stempleFormatVarianten } from "@/lib/resolve/format-varianten";
import { stempleBreakingFormat } from "@/lib/resolve/breaking-format";
import { stempleWertungEinMass } from "@/lib/resolve/wertung-ein-mass";
import { stempleWertungsModi } from "@/lib/resolve/wertungs-modus";
import { stempleKampfRegel } from "@/lib/resolve/kampf-regel";
import { stempleZeitfahrenStrecke } from "@/lib/resolve/zeitfahren-strecke";
import { stempleBahnKontakt } from "@/lib/resolve/bahn-kontakt";
import { stempleTakeshiKurs } from "@/lib/resolve/takeshi-kurs";
import { stempleClimbingRoute } from "@/lib/resolve/climbing-route";
import { stempleKaderRegel } from "@/lib/resolve/kader-regel";
import { stempleDauerRegel } from "@/lib/resolve/dauer-nach-kadergroesse";
import { stempleShowcaseFormat, stempleSpeedSchachFormat, stempleWettessenFormat } from "@/lib/resolve/buehne-inhalt";
import { stempleSpielzeitRegel } from "@/lib/resolve/spielzeit-regel";
import { stempleAusruestungRegel } from "@/lib/ausruestung/ausruestung-regel";
import { bucheAusruestungNachSpieltag } from "@/lib/ausruestung/ausruestung-spieltag";
import type {
  DisciplineHighlightRecord,
  DisciplineResultRecord,
  MatchdayResultRecord,
  PlayerDisciplinePerformanceRecord,
  ResultAuditLogRecord,
} from "@/lib/data/olyDataTypes";
import { loadLocalLegacyLineupContext, loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import { loadLegacyLineupContext, LegacyLineupContextLoader } from "@/lib/lineups/legacy-lineup-context-loader";
import type { LegacyLineupContextLoadResult, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { buildLegacyMatchdayReadiness } from "@/lib/resolve/legacy-matchday-readiness";
import { baueArenaReplayAblage } from "@/lib/foundation/battle-arena/arena-replay-ablage";
import {
  buildLegacyMatchdayResolvePreview,
  getResolveStatusForSides,
} from "@/lib/resolve/legacy-matchday-resolve-engine";
import {
  mapLegacyMatchdayResolvePreviewToResultPayload,
  type DisciplineHighlightWritePayload,
  type DisciplineResultWritePayload,
  type LegacyMatchdayResultWriteBundle,
  type PlayerDisciplinePerformanceWritePayload,
} from "@/lib/resolve/legacy-matchday-result-mapper";
import type { ResolvePreviewStatus } from "@/lib/resolve/legacy-matchday-resolve-types";
import type { LegacyResolvePreviewOptions } from "@/lib/lineups/legacy-lineup-types";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { db } from "@/src/server/db";
import { bucheLeidenNachSpieltag } from "@/lib/leiden/leiden-spieltag";
import { bucheVerletzungsSchadenNachSpieltag } from "@/lib/verletzung/verletzungs-schaden-spieltag";
import { applyFatigueAndInjuryAfterMatchday, attachMatchdayInjuryPerformanceToContexts, buildMatchdayInjuryRollMap } from "@/lib/fatigue/fatigue-injury-service";
import { accumulateMatchdayTrainingProgress } from "@/lib/training/matchday-training-accumulator";
import { bucheMarktwertSpieltag } from "@/lib/marktwert/marktwert-buchung";
import { ereignisseDesSpieltags } from "@/lib/marktwert/marktwert-spielstand";
import { bestimmeAusfallSpielerFuerSpieltag } from "@/lib/training/spieltag-training";
import { trainingJeSpieltagFuer } from "@/lib/training/training-je-spieltag-schalter";
import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { persistGameStateWithMaterializedDerivations } from "@/lib/foundation/materialize-season-derivations";
import {
  markMatchdayResolveSnapshotAsBooked,
  resolveMatchdayPreviewToBook,
} from "@/lib/foundation/matchday-resolve-snapshot";
import { ensureSeasonApronLinesFrozen } from "@/lib/season/apron-settlement-service";
import { sichereSponsorTopf } from "@/lib/sponsors/sponsor-topf-stichtag";
import { bucheSiegpraemien } from "@/lib/finance/vorstand-praemien";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { stempleVorstandFensterTopf } from "@/lib/resolve/vorstand-fenster-topf";
import { stempleKiOhneTausch } from "@/lib/resolve/ki-ohne-tausch";
import { stempleWechselGehalt } from "@/lib/resolve/wechsel-gehalt";
import { stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";
import { stempleMenschenRegel } from "@/lib/resolve/menschen-regel";
import { stempleSaisonKalender } from "@/lib/resolve/saison-kalender";
import { stempleGeldRest } from "@/lib/resolve/geld-rest";
import { stempleSponsorVertragsform } from "@/lib/resolve/sponsor-vertragsform";
import {
  listStaffelTeamsThatRan,
  updateStaffelWechselPaareAfterMatchday,
} from "@/lib/season/staffel-wechsel-paar-bonus-service";

type DbClient = typeof db;

export type LegacyMatchdayApplySource = "sqlite" | "prisma";

export type LegacyMatchdayScopeParams = {
  saveId: string;
  seasonId: string;
  matchdayId: string;
};

/**
 * Bis zu welcher Disziplin-Seite das Ergebnis geschrieben wird. Die Arena bucht pro
 * Disziplin: nach D1 steht `"d1"` (nur die D1-Zeilen landen im Save, der Saisonstand
 * zeigt einen halben Spieltag), nach D2 steht `"d2"` und der Spieltag ist vollstaendig.
 * `"d2"` ist der Vollumfang und damit das Verhalten aller Aufrufer von vorher.
 */
export type LegacyMatchdayCommitThroughSide = "d1" | "d2";

const COMMIT_SIDE_ORDER: Record<LegacyMatchdayCommitThroughSide, number> = { d1: 0, d2: 1 };

function isSideIncluded(side: "d1" | "d2", commitThroughSide: LegacyMatchdayCommitThroughSide) {
  return COMMIT_SIDE_ORDER[side] <= COMMIT_SIDE_ORDER[commitThroughSide];
}

export type ApplyLegacyMatchdayResultParams = LegacyMatchdayScopeParams & {
  source?: LegacyMatchdayApplySource;
  dryRun?: boolean;
  execute?: boolean;
  confirm?: string;
  forceReplace?: boolean;
  allowIncompleteOverride?: boolean;
  commitThroughSide?: LegacyMatchdayCommitThroughSide;
  resolveOptions?: LegacyResolvePreviewOptions;
  preloadedContexts?: LegacyLineupLoadedContext[];
  preloadedPreview?: ReturnType<typeof buildLegacyMatchdayResolvePreview>;
};

export type PrepareLegacyMatchdayResultApplyResult = {
  source: LegacyMatchdayApplySource;
  preview: ReturnType<typeof buildLegacyMatchdayResolvePreview>;
  /**
   * Woher die gebuchten Zahlen stammen: `snapshot` = die Vorberechnung, die auch die Arena
   * bucht; `live` = frisch gerechnet, weil keine gueltige Vorberechnung vorlag. Beide
   * Buchungswege gehen durch dieselbe Auswahl (`resolveMatchdayPreviewToBook`).
   */
  previewSource: "snapshot" | "live";
  readinessByTeamId: Record<
    string,
    {
      readinessStatus: "ready" | "underfilled_roster" | "missing_lineup" | "invalid_lineup" | "missing_score_coverage" | "unknown";
      reasonCodes: string[];
      shortReason: string;
    }
  >;
  writePayload: LegacyMatchdayResultWriteBundle;
  existingResultId: string | null;
  canApply: boolean;
  blockingReasons: string[];
  performanceBreakdown?: {
    contextLoadMs: number;
    resolvePreviewMs: number;
    lineupValidationMs: number;
    playerPerformanceAggregationMs: number;
    existingLookupMs: number;
    totalMs: number;
  };
};

type ApplyCounts = {
  matchdayResults: number;
  disciplineResults: number;
  playerPerformances: number;
  highlights: number;
  auditLogs: number;
};

export type ApplyLegacyMatchdayResultSuccess = {
  ok: true;
  source: LegacyMatchdayApplySource;
  dryRun: boolean;
  applied: boolean;
  previewStatus: ResolvePreviewStatus;
  canApply: boolean;
  blockingReasons: string[];
  matchdayResultId: string;
  teamsTotal: number;
  resultsWritten: number;
  playerPerformancesWritten: number;
  highlightsWritten: number;
  warningsCount: number;
  replacedExisting: boolean;
  counts: ApplyCounts;
  dryRunSummary: {
    saveId: string;
    seasonId: string;
    matchdayId: string;
    teams: Array<{
      teamId: string;
      teamName: string;
      status: ResolvePreviewStatus;
      d1Score: number;
      d2Score: number;
      totalScore: number;
    }>;
    warnings: string[];
  };
  performanceBreakdown?: {
    contextLoadMs: number;
    resolvePreviewMs: number;
    lineupValidationMs: number;
    playerPerformanceAggregationMs: number;
    existingLookupMs: number;
    recordMapMs: number;
    standingsObjectiveRefreshMs: number;
    saveWriteMs: number;
    totalMs: number;
  };
};

export type ApplyLegacyMatchdayResultFailure = {
  ok: false;
  source: LegacyMatchdayApplySource;
  error: string;
  previewStatus?: ResolvePreviewStatus;
  canApply?: boolean;
  blockingReasons?: string[];
};

export type ApplyLegacyMatchdayResultResult =
  | ApplyLegacyMatchdayResultSuccess
  | ApplyLegacyMatchdayResultFailure;

type ContextLoaderLike = Pick<LegacyLineupContextLoader, "loadLegacyLineupContext">;
type LocalContextLoaderLike = (params: LegacyMatchdayScopeParams & { teamId: string }) => LegacyLineupContextLoadResult;

const APPLY_CONFIRM_TOKEN = "APPLY_MATCHDAY_RESULT";

function elapsedSince(startedAt: number) {
  return Math.max(0, Math.round(performance.now() - startedAt));
}

function buildResultId(saveId: string, seasonId: string, matchdayId: string) {
  return `matchday-result__${saveId}__${seasonId}__${matchdayId}`;
}

function buildAuditLogId(
  saveId: string,
  seasonId: string,
  matchdayId: string,
  action: string,
) {
  return `result-audit__${saveId}__${seasonId}__${matchdayId}__${action}__${Date.now()}`;
}

function normalizeSource(source?: string): LegacyMatchdayApplySource {
  return source === "prisma" ? "prisma" : "sqlite";
}

function resolveLocalSave(persistence: PersistenceService, saveId: string) {
  const save = persistence.getSaveById(saveId);
  if (!save) {
    throw new Error(`Requested local save ${saveId} could not be loaded.`);
  }

  return save;
}

async function loadAllContextsForPrisma(
  client: DbClient,
  params: LegacyMatchdayScopeParams,
  loader: ContextLoaderLike,
): Promise<LegacyLineupLoadedContext[]> {
  const states = await client.teamSeasonState.findMany({
    where: {
      saveId: params.saveId,
      seasonId: params.seasonId,
    },
    include: {
      team: true,
    },
    orderBy: [{ teamId: "asc" }],
  });

  const contexts: LegacyLineupLoadedContext[] = [];

  for (const state of states) {
    const result = await loader.loadLegacyLineupContext({
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      teamId: state.teamId,
    });

    if (!result.ok) {
      throw new Error(
        `Failed to load legacy lineup context for team ${state.teamId}: ${result.errors.join(" | ")}`,
      );
    }

    contexts.push(result.context);
  }

  return contexts;
}

function loadAllContextsForSqlite(
  params: LegacyMatchdayScopeParams,
  persistence: PersistenceService,
  localLoader: LocalContextLoaderLike,
): LegacyLineupLoadedContext[] {
  const save = resolveLocalSave(persistence, params.saveId);
  const contexts: LegacyLineupLoadedContext[] = [];

  for (const team of [...save.gameState.teams].sort((left, right) => left.teamId.localeCompare(right.teamId))) {
    const result =
      localLoader === loadLocalLegacyLineupContext
        ? loadLocalLegacyLineupContextFromGameState(save.gameState, {
            saveId: save.saveId,
            seasonId: params.seasonId,
            matchdayId: params.matchdayId,
            teamId: team.teamId,
          })
        : localLoader({
            saveId: save.saveId,
            seasonId: params.seasonId,
            matchdayId: params.matchdayId,
            teamId: team.teamId,
          });

    if (!result.ok) {
      throw new Error(
        `Failed to load local legacy lineup context for team ${team.teamId}: ${result.errors.join(" | ")}`,
      );
    }

    contexts.push(result.context);
  }

  return contexts;
}

/**
 * DER RIEGEL GEGEN DEN LEEREN SPIELTAG — als reine Funktion, damit er ohne den kompletten
 * Apply-Aufbau geprueft werden kann.
 *
 * `writtenDisciplineRows` ist die Zahl der Zeilen, die DIESER Aufruf wirklich schreibt: die
 * nicht eingefrorenen Seiten. Bei der gestaffelten Buchung (D1 liegt, D2 kommt) sind das genau
 * die D2-Zeilen — die bereits gebuchte D1 zaehlt bewusst nicht mit, sonst koennte ein leerer
 * D2-Commit sich hinter den D1-Zeilen verstecken.
 */
export function buildEmptyDisciplineRowBlocker(input: {
  matchdayId: string;
  writtenDisciplineRows: number;
  isStagedContinuation: boolean;
}): string | null {
  if (input.writtenDisciplineRows > 0) {
    return null;
  }
  return input.isStagedContinuation
    ? `Keine wertbare Disziplin-Zeile fuer die offene Seite von ${input.matchdayId}. Der Spieltag wird nicht als gebucht vermerkt.`
    : `Keine wertbare Disziplin-Zeile fuer ${input.matchdayId}. Der Spieltag wird nicht als gebucht vermerkt.`;
}

function buildBlockingReasons(input: {
  previewStatus: ResolvePreviewStatus;
  hasExistingResult: boolean;
  forceReplace: boolean;
  allowIncompleteOverride: boolean;
  source: LegacyMatchdayApplySource;
}) {
  const reasons: string[] = [];

  if (input.source === "prisma") {
    reasons.push("Prisma/Supabase mode is read-only. Result Apply is only allowed in the local SQLite test save.");
    return reasons;
  }

  if (input.hasExistingResult && !input.forceReplace) {
    reasons.push("A result for this save, season and matchday already exists. Use forceReplace for a controlled replace.");
  }

  switch (input.previewStatus) {
    case "ready":
      return reasons;
    case "incomplete_lineups":
      if (!input.allowIncompleteOverride) {
        reasons.push("Preview is incomplete. Fix the missing lineup slots first or use the explicit incomplete override.");
      }
      return reasons;
    case "missing_lineups":
      reasons.push("Preview has missing lineups. Result Apply is blocked.");
      return reasons;
    case "missing_scores":
      reasons.push("Preview has missing score coverage. Result Apply is blocked.");
      return reasons;
    case "missing_sources":
      reasons.push("Preview still has missing sources. Result Apply is blocked until the preview is fully sourced.");
      return reasons;
    case "blocked":
      reasons.push("Preview is blocked and cannot be applied.");
      return reasons;
    default:
      reasons.push("Preview state is unknown and cannot be applied safely.");
      return reasons;
  }
}

function mapMatchdayResultRecord(
  payload: LegacyMatchdayResultWriteBundle["matchdayResultPayload"],
  now: string,
  existing?: MatchdayResultRecord | null,
): MatchdayResultRecord {
  return {
    ...payload,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

function mapDisciplineResultRecord(payload: DisciplineResultWritePayload, now: string): DisciplineResultRecord {
  return {
    ...payload,
    createdAt: now,
  };
}

function mapPlayerPerformanceRecord(
  payload: PlayerDisciplinePerformanceWritePayload,
  now: string,
): PlayerDisciplinePerformanceRecord {
  return {
    ...payload,
    createdAt: now,
  };
}

function mapHighlightRecord(payload: DisciplineHighlightWritePayload, now: string): DisciplineHighlightRecord {
  return {
    ...payload,
    createdAt: now,
  };
}

function mapAuditRecord(
  payload: LegacyMatchdayResultWriteBundle["auditPayload"],
  now: string,
  params: LegacyMatchdayScopeParams & { action: string; forceReplace: boolean; replacedExistingResultId: string | null },
): ResultAuditLogRecord {
  return {
    ...payload,
    id: buildAuditLogId(params.saveId, params.seasonId, params.matchdayId, params.action),
    action: params.action,
    payload: {
      ...payload.payload,
      forceReplace: params.forceReplace,
      replacedExistingResultId: params.replacedExistingResultId,
    },
    createdAt: now,
  };
}

export async function prepareLegacyMatchdayResultApply(
  params: LegacyMatchdayScopeParams & {
    source?: LegacyMatchdayApplySource;
    forceReplace?: boolean;
    allowIncompleteOverride?: boolean;
  },
  options?: {
    client?: DbClient;
    loader?: ContextLoaderLike;
    localLoader?: LocalContextLoaderLike;
    sourceVersion?: string;
    persistence?: PersistenceService;
    resolveOptions?: LegacyResolvePreviewOptions;
    preloadedContexts?: LegacyLineupLoadedContext[];
    preloadedPreview?: ReturnType<typeof buildLegacyMatchdayResolvePreview>;
  },
): Promise<PrepareLegacyMatchdayResultApplyResult> {
  const totalStartedAt = performance.now();
  const source = normalizeSource(params.source);
  const client = options?.client ?? db;
  const loader =
    options?.loader ??
    ({
      loadLegacyLineupContext,
    } satisfies ContextLoaderLike);
  const localLoader = options?.localLoader ?? loadLocalLegacyLineupContext;
  const persistence = options?.persistence ?? createPersistenceService();

  const contextStartedAt = performance.now();
  const contexts =
    options?.preloadedContexts ??
    (source === "prisma"
      ? await loadAllContextsForPrisma(client, params, loader)
      : loadAllContextsForSqlite(params, persistence, localLoader));
  const contextLoadMs = elapsedSince(contextStartedAt);
  const localSave = source === "sqlite" ? resolveLocalSave(persistence, params.saveId) : null;
  if (localSave) {
    // Idempotenz unter forceReplace: existiert bereits ein Ergebnis, trägt der Save die
    // NACH-Spieltags-Fatigue -> Roll-Map muss den Vor-Spieltags-Stand rekonstruieren, damit
    // die Injury-Performance-Multiplikatoren (und damit die Vorschau-Scores) beim Re-Apply
    // identisch zum ersten Apply bleiben.
    const hasExistingResultForReplay = (localSave.gameState.seasonState.matchdayResults ?? []).some(
      (result) =>
        result.saveId === params.saveId &&
        result.seasonId === params.seasonId &&
        result.matchdayId === params.matchdayId,
    );
    const injuryRollMap = buildMatchdayInjuryRollMap({
      gameState: localSave.gameState,
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      isMatchdayReplay: hasExistingResultForReplay,
    });
    attachMatchdayInjuryPerformanceToContexts(contexts, injuryRollMap);
  }
  const resolveStartedAt = performance.now();
  /**
   * EINE RECHENSTELLE FUER DEN SPIELTAG — die der Arena.
   *
   * Bis hierher rechnete dieser Pfad (Cockpit, `/api/resolve/legacy-matchday-apply`) beim
   * Buchen frisch, waehrend der Arena-Weg (`matchday-auto-run-service`) die Vorberechnung
   * buchte. Beide Wege stehen dem Spieler offen und lieferten fuer denselben Spieltag
   * verschiedene Zahlen — gemessen am Live-Abbild bis 52,5 Punkte Score und 33 vertauschte
   * Raenge auf 64 Zeilen (Belege in `resolveMatchdayPreviewToBook`).
   *
   * Jetzt fragen beide dieselbe Stelle. Gibt es keine gueltige Vorberechnung, faellt sie fuer
   * beide gleichermassen auf das frisch gerechnete Ergebnis zurueck. Eine mitgelieferte
   * `preloadedPreview` (Arena/Auto-Run, der die Auswahl schon getroffen hat) sticht wie bisher.
   */
  const livePreview = options?.preloadedPreview ?? buildLegacyMatchdayResolvePreview(contexts, options?.resolveOptions);
  const previewToBook =
    options?.preloadedPreview || !localSave
      ? { preview: livePreview, source: "live" as const }
      : resolveMatchdayPreviewToBook({
          gameState: localSave.gameState,
          scope: { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId },
          livePreview,
        });
  const preview = previewToBook.preview;
  const resolvePreviewMs = elapsedSince(resolveStartedAt);

  const readinessStartedAt = performance.now();
  const readinessEntries = contexts.map((context) => {
    const readiness = buildLegacyMatchdayReadiness(context);
    return [context.team.id, readiness] as const;
  });
  const lineupValidationMs = elapsedSince(readinessStartedAt);

  const readinessByTeamId = Object.fromEntries(
    readinessEntries.map(([teamId, readiness]) => [
      teamId,
      {
        readinessStatus: readiness.readinessStatus,
        reasonCodes: readiness.reasonCodes,
        shortReason: readiness.shortReason,
      },
    ]),
  );

  const payloadStartedAt = performance.now();
  const writePayload = mapLegacyMatchdayResolvePreviewToResultPayload({
    preview,
    sourceVersion: options?.sourceVersion ?? "legacy-resolve-preview-v1",
    readinessByTeamId,
  });
  const playerPerformanceAggregationMs = elapsedSince(payloadStartedAt);

  const existingStartedAt = performance.now();
  const existingResultId =
    localSave
      ? (
          localSave.gameState.seasonState.matchdayResults ?? []
        ).find(
          (result) =>
            result.saveId === params.saveId &&
            result.seasonId === params.seasonId &&
            result.matchdayId === params.matchdayId,
        )?.id ?? null
      : (
          await client.matchdayResult.findUnique({
            where: {
              saveId_seasonId_matchdayId: {
                saveId: params.saveId,
                seasonId: params.seasonId,
                matchdayId: params.matchdayId,
              },
            },
            select: { id: true },
          })
        )?.id ?? null;
  const existingLookupMs = elapsedSince(existingStartedAt);

  // Bereits gebuchte Seiten werden beim Schreiben eingefroren (`frozenSides` weiter unten) — ihr
  // neu gerechnetes Ergebnis landet nie im Spielstand. Sie duerfen die noch offene Seite deshalb
  // auch nicht blockieren: Chris' Spieltag 4 kippte an der verworfenen D1-Rechnung auf
  // `missing_scores`, und D2 war damit unbuchbar. Nur die Seiten, die dieser Lauf wirklich
  // schreibt, entscheiden ueber die Freigabe.
  //
  // Eng gefuehrt, und zwar dreifach: nur im lokalen Pfad (nur dort gibt es das Einfrieren),
  // nur wenn ueberhaupt schon eine Seite gebucht ist, und nur solange eine Seite offen ist.
  // Ein voller Re-Apply (beide Seiten liegen vor) prueft weiterhin alles.
  const committedSides = new Set<"d1" | "d2">(
    localSave && existingResultId
      ? (localSave.gameState.seasonState.disciplineResults ?? [])
          .filter((entry) => entry.matchdayResultId === existingResultId)
          .map((entry) => entry.disciplineSide)
      : [],
  );
  const openSides = new Set<"d1" | "d2">((["d1", "d2"] as const).filter((side) => !committedSides.has(side)));
  const gatingPreviewStatus =
    committedSides.size > 0 && openSides.size > 0 ? getResolveStatusForSides(preview, openSides) : preview.status;

  const blockingReasons = buildBlockingReasons({
    previewStatus: gatingPreviewStatus,
    hasExistingResult: Boolean(existingResultId),
    forceReplace: Boolean(params.forceReplace),
    allowIncompleteOverride: Boolean(params.allowIncompleteOverride),
    source,
  });

  return {
    source,
    preview,
    previewSource: previewToBook.source,
    readinessByTeamId,
    writePayload,
    existingResultId,
    canApply: blockingReasons.length === 0,
    blockingReasons,
    performanceBreakdown: {
      contextLoadMs,
      resolvePreviewMs,
      lineupValidationMs,
      playerPerformanceAggregationMs,
      existingLookupMs,
      totalMs: elapsedSince(totalStartedAt),
    },
  };
}

export class LegacyMatchdayResultApplyService {
  constructor(
    private readonly client: DbClient = db,
    private readonly loader: ContextLoaderLike = new LegacyLineupContextLoader(),
    private readonly persistence: PersistenceService = createPersistenceService(),
    private readonly localLoader: LocalContextLoaderLike = loadLocalLegacyLineupContext,
  ) {}

  async applyLegacyMatchdayResult(
    params: ApplyLegacyMatchdayResultParams,
  ): Promise<ApplyLegacyMatchdayResultResult> {
    const totalStartedAt = performance.now();
    const source = normalizeSource(params.source);
    const dryRun = params.execute ? false : params.dryRun ?? true;

    if (source === "prisma") {
      return {
        ok: false,
        source,
        error: "Prisma/Supabase mode is read-only. Result Apply is only allowed in the local SQLite test save.",
        canApply: false,
        blockingReasons: ["Prisma/Supabase mode is read-only. Result Apply is only allowed in the local SQLite test save."],
      };
    }

    const prepared = await prepareLegacyMatchdayResultApply(
      {
        saveId: params.saveId,
        seasonId: params.seasonId,
        matchdayId: params.matchdayId,
        source,
        forceReplace: params.forceReplace,
        allowIncompleteOverride: params.allowIncompleteOverride,
      },
      {
        client: this.client,
        loader: this.loader,
        persistence: this.persistence,
        localLoader: this.localLoader,
        resolveOptions: params.resolveOptions,
        preloadedContexts: params.preloadedContexts,
        preloadedPreview: params.preloadedPreview,
      },
    );

    if (prepared.blockingReasons.length > 0) {
      return {
        ok: false,
        source,
        error: prepared.blockingReasons[0] ?? "Result Apply is blocked.",
        previewStatus: prepared.preview.status,
        canApply: false,
        blockingReasons: prepared.blockingReasons,
      };
    }

    if (!dryRun && params.confirm !== APPLY_CONFIRM_TOKEN) {
      return {
        ok: false,
        source,
        error: "Result Apply execute requires explicit confirmation.",
        previewStatus: prepared.preview.status,
        canApply: false,
        blockingReasons: ["Missing explicit confirm token for execute."],
      };
    }

    const targetResultId = buildResultId(params.saveId, params.seasonId, params.matchdayId);

    // Teil-Buchung der Arena: Nach D1 duerfen NUR die D1-Zeilen in den Save. Der
    // Standings-Preview leitet die Punkte aus genau diesen Zeilen ab, ein halber
    // Spieltag ergibt damit von selbst einen halben Punktestand — und D2 bleibt
    // ungespoilert. Der D2-Commit schreibt spaeter beide Seiten (replace_apply).
    const commitThroughSide: LegacyMatchdayCommitThroughSide = params.commitThroughSide ?? "d2";
    const isPartialCommit = commitThroughSide !== "d2";
    const committedDisciplineIds = new Set(
      prepared.writePayload.disciplineResultPayloads
        .filter((payload) => isSideIncluded(payload.disciplineSide, commitThroughSide))
        .map((payload) => payload.disciplineId),
    );
    const writePayload = isPartialCommit
      ? {
          ...prepared.writePayload,
          disciplineResultPayloads: prepared.writePayload.disciplineResultPayloads.filter((payload) =>
            isSideIncluded(payload.disciplineSide, commitThroughSide),
          ),
          playerPerformancePayloads: prepared.writePayload.playerPerformancePayloads.filter((payload) =>
            isSideIncluded(payload.disciplineSide, commitThroughSide),
          ),
          // Highlights ohne Disziplin-Bezug (z. B. spieltagsweite Storylines) sind erst
          // mit dem vollstaendigen Spieltag aussagekraeftig und warten auf den D2-Commit.
          highlightPayloads: prepared.writePayload.highlightPayloads.filter((payload) =>
            payload.disciplineId ? committedDisciplineIds.has(payload.disciplineId) : false,
          ),
        }
      : prepared.writePayload;

    const counts: ApplyCounts = {
      matchdayResults: 1,
      disciplineResults: writePayload.disciplineResultPayloads.length,
      playerPerformances: writePayload.playerPerformancePayloads.length,
      highlights: writePayload.highlightPayloads.length,
      auditLogs: 1,
    };
    const dryRunSummary = {
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      teams: prepared.preview.teamResults.map((team) => ({
        teamId: team.teamId,
        teamName: team.teamName,
        status: team.status,
        d1Score: team.d1Score,
        d2Score: team.d2Score,
        totalScore: team.totalScore,
      })),
      warnings: prepared.preview.warnings,
    };

    if (dryRun) {
      return {
        ok: true,
        source,
        dryRun: true,
        applied: false,
        previewStatus: prepared.preview.status,
        canApply: true,
        blockingReasons: [],
        matchdayResultId: prepared.existingResultId ?? targetResultId,
        teamsTotal: prepared.writePayload.matchdayResultPayload.teamsTotal,
        resultsWritten: counts.disciplineResults,
        playerPerformancesWritten: counts.playerPerformances,
        highlightsWritten: counts.highlights,
        warningsCount: prepared.writePayload.matchdayResultPayload.warningsCount,
        replacedExisting: Boolean(prepared.existingResultId),
        counts,
        dryRunSummary,
        performanceBreakdown: {
          contextLoadMs: prepared.performanceBreakdown?.contextLoadMs ?? 0,
          resolvePreviewMs: prepared.performanceBreakdown?.resolvePreviewMs ?? 0,
          lineupValidationMs: prepared.performanceBreakdown?.lineupValidationMs ?? 0,
          playerPerformanceAggregationMs: prepared.performanceBreakdown?.playerPerformanceAggregationMs ?? 0,
          existingLookupMs: prepared.performanceBreakdown?.existingLookupMs ?? 0,
          recordMapMs: 0,
          standingsObjectiveRefreshMs: 0,
          saveWriteMs: 0,
          totalMs: elapsedSince(totalStartedAt),
        },
      };
    }

    const recordMapStartedAt = performance.now();
    const save = resolveLocalSave(this.persistence, params.saveId);
    const now = new Date().toISOString();
    const existingResult =
      (save.gameState.seasonState.matchdayResults ?? []).find(
        (result) =>
          result.saveId === params.saveId &&
          result.seasonId === params.seasonId &&
          result.matchdayId === params.matchdayId,
      ) ?? null;
    const matchdayResultId = existingResult?.id ?? targetResultId;
    const action = existingResult ? "replace_apply" : "apply";

    const nextMatchdayResult = mapMatchdayResultRecord(
      {
        ...prepared.writePayload.matchdayResultPayload,
        id: matchdayResultId,
      },
      now,
      existingResult,
    );

    // Sicherheitsnetz fuer den Fall OHNE vorberechneten Spieltag: Bereits gebuchte
    // Disziplin-Seiten sind eingefroren. Der Resolve ist ueber zwei Laeufe NICHT
    // bitgleich — der erste Apply schreibt die Nach-Spieltags-Fatigue, und deren
    // Rekonstruktion beim Replay trifft den Vor-Spieltags-Stand nicht exakt; ohne das
    // Einfrieren verschoebe der D2-Commit die D1-Raenge nachtraeglich.
    // Im Normalfall greift das nicht mehr: Liegt der Snapshot vor, lesen beide Commits
    // ohnehin aus derselben Rechnung, und es gibt nichts zu korrigieren. Verifiziert —
    // die Gleichheit von Buehne und Buchung haelt auch mit abgeschaltetem Einfrieren.
    // Nur die gestaffelte Buchung friert ein: Ein normaler Voll-Re-Apply (alle Seiten
    // liegen bereits vor) soll wie bisher alles neu rechnen.
    const existingSides = new Set(
      (save.gameState.seasonState.disciplineResults ?? [])
        .filter((entry) => entry.matchdayResultId === matchdayResultId)
        .map((entry) => entry.disciplineSide),
    );
    const incomingSides = new Set(writePayload.disciplineResultPayloads.map((payload) => payload.disciplineSide));
    const isStagedContinuation =
      existingSides.size > 0 && [...incomingSides].some((side) => !existingSides.has(side));
    const frozenSides = isStagedContinuation ? existingSides : new Set<"d1" | "d2">();

    /**
     * EIN SPIELTAG OHNE EINE EINZIGE GEWERTETE ZEILE IST KEIN GEBUCHTER SPIELTAG.
     *
     * Bis hierher entschied allein der Vorschau-Status (`buildBlockingReasons` oben), ob gebucht
     * werden darf — WIE VIELE Zeilen dabei entstehen, ging in keine Bedingung ein. Ein Apply,
     * der null Disziplin-Zeilen schreibt, meldete deshalb `ok: true, applied: true`, und die
     * Oberflaeche sagte „im Saisonstand", waehrend im Save nichts stand.
     *
     * Aufgefallen ist das am Trockenlauf der Saison-Simulation: dort kam je Spieltag
     * `resolvedTeams: 32, blockers: []` zurueck, bei `disciplineRows: 0`. Das Skript hat seither
     * eine eigene Zusicherung — aber sie half nur dem Skript. Jeder andere Aufrufer, auch der
     * Spieltagslauf im Spiel, bekam weiterhin ein `applied: true` fuer nichts.
     *
     * GEZAEHLT WIRD, WAS DIESER AUFRUF WIRKLICH SCHREIBT: die nicht eingefrorenen Seiten. Bei
     * der gestaffelten Buchung (D1 liegt, D2 kommt) sind das genau die D2-Zeilen — die bereits
     * gebuchte D1 zaehlt bewusst NICHT mit, sonst koennte ein leerer D2-Commit sich hinter den
     * D1-Zeilen verstecken.
     */
    const neueDisziplinZeilen = writePayload.disciplineResultPayloads.filter(
      (payload) => !frozenSides.has(payload.disciplineSide),
    ).length;
    const leerlaufGrund = buildEmptyDisciplineRowBlocker({
      matchdayId: params.matchdayId,
      writtenDisciplineRows: neueDisziplinZeilen,
      isStagedContinuation,
    });
    if (leerlaufGrund) {
      const grund = leerlaufGrund;
      return {
        ok: false,
        source,
        error: grund,
        previewStatus: prepared.preview.status,
        canApply: false,
        blockingReasons: [grund],
      };
    }

    const frozenDisciplineResults = isStagedContinuation
      ? (save.gameState.seasonState.disciplineResults ?? []).filter(
          (entry) => entry.matchdayResultId === matchdayResultId && frozenSides.has(entry.disciplineSide),
        )
      : [];
    const nextDisciplineResults = [
      ...frozenDisciplineResults,
      ...writePayload.disciplineResultPayloads
        .filter((payload) => !frozenSides.has(payload.disciplineSide))
        .map((payload) =>
          mapDisciplineResultRecord(
            {
              ...payload,
              matchdayResultId,
            },
            now,
          ),
        ),
    ];
    const nextPlayerPerformances = [
      ...(isStagedContinuation
        ? (save.gameState.seasonState.playerDisciplinePerformances ?? []).filter(
            (entry) => entry.matchdayResultId === matchdayResultId && frozenSides.has(entry.disciplineSide),
          )
        : []),
      ...writePayload.playerPerformancePayloads
        .filter((payload) => !frozenSides.has(payload.disciplineSide))
        .map((payload) =>
          mapPlayerPerformanceRecord(
            {
              ...payload,
              matchdayResultId,
            },
            now,
          ),
        ),
    ];
    // Highlights haengen an der Disziplin, nicht an der Seite — die eingefrorenen
    // Disziplinen kommen aus den eingefrorenen Ergebniszeilen.
    const frozenDisciplineIds = new Set(frozenDisciplineResults.map((entry) => entry.disciplineId));
    const nextHighlights = [
      ...(isStagedContinuation
        ? (save.gameState.seasonState.disciplineHighlights ?? []).filter(
            (entry) =>
              entry.matchdayResultId === matchdayResultId &&
              entry.disciplineId != null &&
              frozenDisciplineIds.has(entry.disciplineId),
          )
        : []),
      ...writePayload.highlightPayloads
        .filter((payload) => !(payload.disciplineId != null && frozenDisciplineIds.has(payload.disciplineId)))
        .map((payload) =>
          mapHighlightRecord(
            {
              ...payload,
              matchdayResultId,
            },
            now,
          ),
        ),
    ];
    const nextAuditLog = mapAuditRecord(
      {
        ...prepared.writePayload.auditPayload,
        matchdayResultId,
      },
      now,
      {
        saveId: params.saveId,
        seasonId: params.seasonId,
        matchdayId: params.matchdayId,
        action,
        forceReplace: Boolean(params.forceReplace),
        replacedExistingResultId: existingResult?.id ?? null,
      },
    );

    /**
     * HIER RASTEN DIE APRON-LINIEN EIN. Bis zu diesem Punkt wandern sie mit dem Median mit (siehe
     * `resolveSeasonApronLines`), denn bis hier lief nur der Kaderbau: KI-Vorsaisonkäufe,
     * Spieler-Picks, organische Nachkäufe. Sobald der erste Spieltag abgerechnet ist, steht die
     * Grenze fest — ab dann soll niemand mehr die Linie durch eigene Käufe verschieben können.
     *
     * Der Aufruf steht bewusst VOR dem Schreiben des Ergebnisses: `ensureSeasonApronLinesFrozen`
     * führt nur nach, solange `hasSeasonBeenPlayed` falsch ist. Eine Zeile später wäre das erste
     * Ergebnis schon da und der veraltete Stand für immer festgeschrieben.
     */
    // FORMAT-STEMPEL FESTSCHREIBEN (22.11.): das Format dieses Spieltags (Battlefield, Climbing, Hockey-Torwart, Basketball-Puste, Breaking) steht im Spielstand, BEVOR
    // das Ergebnis gebucht wird. Ohne das haette ein Spielstand, der zwischen Saisonwechsel und Spieltag 3 nie neu geladen
    // wurde, beim ersten Neuladen "schon gebucht, kein Stempel -> altes Format" angenommen (Rueckfall der Lade-Migration)
    // und die im neuen Format gebuchten Spieltage rueckwirkend auf das alte Format gesetzt. Rein und idempotent.
    // TRANSFER-BILANZ (07.12.): Neuzugaenge ohne eingefrorene Erwartung bekommen sie hier, VOR dem Buchen dieses Spieltags.
    // SCHATTEN-WELT BEIM START (20.12.): vor dem ersten gebuchten Spieltag von Saison 1 entsteht die Welt (idempotent, nach dem Startdraft), sonst blieben die Auslandsklubs bis zum Saisonende ohne Saison 1.
<<<<<<< HEAD
    const gameStateMitLinien = fuehreKaderWertBuch(stempleErloesNachFreigabe(stempleGehaltsNachlass(stempleCharakterAnweisungen(stempleSozialBaustein(stempleKlubVerhaeltnis(stempleStartplatzLiga(legeSchattenWeltBeiStart(stempleKiMarktListe(stempleKaderAmWechsel(stempleAuslandsVerletzungen(stempleKaderNachBedarf(stempleKaufBedarf(stempleVertrauenAktuell(stempleArchivSaisons(stempleKiVorstandVerhandlung(stempleWachstumsBremse(stempleTrainingsHaerte(stempleKiKraefte(stempleVerletzungsQuote(stempleVerletzungsMoment(stempleVerletzungsSchaden(stempleRehaVerletzung(stempleVerletzungsKatalog(stempleMinidmFallen(stempleKampfRollen(stempleLeidenBehandlung(stempleVorstandEinZiel(stempleDraftRuecklageFest(stempleSpielerLeiden(stempleVerletzungsFolgen(stempleStaffelStrecke(stempleKiVormerken(stempleTransferImmer(stempleTransferWechsel(stempleForderungAufschlag(stempleVerlaengerungLeistung(stempleGehaltskurve(stempleGehaltsMarkt(stempleGehaltsModell(stempleKaeuferVerfuegbarkeit(stempleKaeuferGebot(stempleFormkartenStaerke(stemplePersoenlichkeitsRegel(stemplePusteRegel(stempleSchiriRegel(stempleKiDraftClaude(stempleKiKreditAnfrage(stempleVorstandBaufreigabe(friereTransferErwartungenEin(stempleRundfahrtUndAbschnitte(stempleScoutAuftragRegel(stempleSaisonZuwachsDeckel(stempleTrainingsWunsch(stempleKiDraftKleinBudget(stempleKiDraftLore(stempleKiDraftStory(stempleKiMindestkader(stempleSpielzeitRegel(stempleDauerRegel(stempleKaderRegel(stempleSpeedSchachFormat(stempleWettessenFormat(stempleShowcaseFormat(stempleClimbingRoute(stempleTakeshiKurs(stempleZeitfahrenStrecke(stempleKampfRegel(stempleVorstandVerhandlung(stempleVorstandGespraechRegel(stempleBahnKontakt(stempleVorstandZielZusage(stempleBudgetHebel(stempleDreiPunkte(stempleBauzeitRegel(stempleTransferBilanzRegel(stempleGastRueckfall(stempleKampfLeicht(stempleStaffelFormat(stempleTdmFormat(stempleSchubDuellRegel(stempleTakeshiPool(stempleDuellPaarung(stempleSpurtTackleNaehe(stempleFechtenPlanke(stempleArenaKern(stempleRuhmRegel(stempleAusruestungRegel(stempleWertungsModi(stempleWertungEinMass(stempleHockeyModus(stempleFormatVarianten(stempleHockeyRollen(stempleBreakingFormat(stempleBasketballRegel(stempleBasketballPuste(stempleHockeyTorwart(stempleClimbingFormat(stempleBattlefieldFormat(sichereSponsorTopf(stempleJuryRegel(stempleSpielerBeziehungen(ensureSeasonApronLinesFrozen(stempleShowcaseRegel(stempleVermittlerAngebot(stempleListenStimmung(stempleTransferlisteRegel(stempleAbloeseModell(stempleVerhandlungRegel(stempleTransferMitte(stempleArenaSpreizung(stempleArenaStart(stempleScoutTrupp(stempleScoutTempo(stempleAufstiegPlayoff(stempleAuslandsAngebote(stempleSchattenWertung(stempleAuslandNiveau(stempleSchattenBremse(stempleSchattenWelt(stempleAuslandsPreis(stempleSchattenHandschrift(stempleAbloeseBracket(stempleHandgeldRegel(stempleAlterRegel(stempleVorstandFensterTopf(stempleSpielervermittler(stempleBasketballRebound(stempleLaufzeitTendenz(stempleMarktPreisGleich(stempleAngebotVorgang(stempleKiDraftTabelle(stempleKiLoreMarkt(stempleGeldKreislauf(stempleEntwicklungsplaetze(stempleEntfaltungEinsatz(stempleWeltEntwicklung(stempleNotReserve(stempleWeltBoerse(stempleAuslandBuchung(stempleStartVertrauen(stempleApronScharf(stempleVertragsloseAngebot(stempleTdmRollenAufstellung(stempleVereinslosAbloese(stempleApronRegel(stempleVorstandGehaltBasisMitQuote(stempleAuslandGehaltWelt(stempleEigeneSponsoren(stempleGebaeudeArten(stempleGebaeudeUeberschuss(stempleLohnUnten(stempleLohnKlassen(stempleLigageld(stempleAuslandKader(stempleDraftGeld(stempleDraftGehaltBoden(stempleDraftGehaltRahmen(stempleKarriereEnde(stempleMarktwertNebel(stempleMarktwertAufschlag(stempleMarktwertModell(stempleAuslandReichtum(stempleAbloeseRaten(stempleVerhandlungGeduld(stempleHandgeldMarktwert(stempleAuslandsMarktpreis(stempleHandgeldNurFrei(stempleVerhandlungSpieler(stempleEinsatzBoni(stempleZuHaben(stempleAngebotsTisch(stempleVerhandlungKlauseln(stempleKiKaeufer(stempleVerhandlungInteressen(stempleVerhandlungSpielraum(stempleGeldGebiet(stempleLohnGebiet(stempleKaufHaltbar(stempleVertragAufloesen(stempleAbgabeAufloesung(stempleAttributSkala(stempleWechselGehalt(stempleKiOhneTausch(stempleAuslandDirektkauf(stempleMehrWechsel(stempleGeldVerteilung(stempleGehaltPuffer(stempleSaisonKredit(stempleKiAngebote(stempleScoutDuell(stempleVkWeg(stempleAuslandGeld(stempleKiNotkader(stempleVereinslosSofort(stempleKaderSicherung(stempleErsatzDeckel(stempleMindestkaderAusnahme(stempleKaderSymmetrie(stempleStartZiele(stempleSponsorScheinZiel(stempleSponsorTreue(stempleSponsorOhneRang(stempleKaderTraining(stempleVorstandRegler(stempleAufloesungOhneMarktwert(stempleAuslandLohn(stempleAuslandsGm(stempleAuslandMarkt(stempleKiDirektAusland(stempleVorvertrag(stempleAbgangsRegeln(stempleTvGeldSpieltag(stempleVertragsendeOhneGeld(stempleHandgeldAufschlag(stempleVerlaengerungPlan(stempleKaderErsatz(stempleLaufzeitPlan(stempleAngebotsStreuung(stempleVerkaeuferWichtigkeit(stempleKiKlubWissen(stempleScoutKraft(stempleScoutSpannen(stempleNormalPreis(stempleKaeuferEinstieg(stempleKiFehlkauf(stempleEreignisse(stempleAbschlussBestaetigung(stempleVerkaufsWege(stempleSommerGeld(stempleTransferGeldSofort(stempleIspyGemeinsam(stemplePraegung(stempleKartenStrafen(stempleSchiriNachsicht(stempleIspyRuhe(stemplePlatzLeistung(stempleKapitaenFaktoren(stempleKapitaenVerletzt(stempleKaufZusage(stempleAuslandBesteFreie(stempleAuslandVolleKader(stempleGeldverleiher(stempleWortZaehlt(stempleWachstumsFormel(stempleMvsSkala(stempleKiNachwuchs(stempleAuslandLeihe(stempleLeihe(stempleKlubAbmachungen(stempleKreditGespraech(stempleKlubGespraech(stempleKlauselRueckkauf(stempleKlubGedaechtnis(stempleStarsHalten(stempleHaltefrist(stempleKiKlubPflege(stempleKiTrainingLage(stempleKiDuell(stempleKlubPlanRegel(stempleKiFensterPlan(stempleKiBeobachter(stempleVermittlerBieter(stempleInteresseStufen(stempleKiDraftAlter(stempleDraftRestgeld(stempleDraftApron(stempleKiDraftPlan(stempleKiGeldNutzen(stempleKiVerkaufLeistung(stempleMoralLeistung(stempleKadergeldOhneBau(stempleDraftGehaltSpanne(stempleSpannenSaat(stempleKiScoutZiel(stempleSponsorLos(stempleVerlaengertSperre(stempleTeamKern(stempleVertragsPunkte(stempleDraftVerhandlung(stempleDraftLaufzeit(stempleGehaltAusKasse(stempleFruehVerlaengern(stempleVertragsMitte(stempleBattlefieldBund(stempleLieblingZiel(stempleGebaeudeWerte(stempleVerhandlungstisch(stempleLohnWachstum(stempleSponsorVertragsform(stempleMenschenRegel(stempleSaisonKalender(stempleGeldPlanKosten(stempleGeldRest(stempleMarketingAktionen(stempleSponsorNachDraft(stempleVorstandZielPool(stempleAbbauBremse(stempleZinsen(stempleManagerKarussell(stempleVertragslosWeiterverkauf(stempleGemeinsamerMarkt(stempleKiVertragsMass(stempleVerlaengernVorVerkauf(stempleErstVerlaengern(stempleAuslandPreisGleich(stempleForderungsGrenze(stempleKaufMitAbfindung(stempleVolkAlterung(stempleAltersRisiko(stempleNachwuchsSchub(stempleAuslandEntwicklung(stempleGeldLuecken(stempleAlterLaufzeit(stempleLeistungsGehalt(stempleMarktwertVerletzung(stempleAbstiegsKlausel(stempleSponsorTypen(stempleSponsorMix(stempleTvAufschlag(stempleAuslandAufAbstieg(stempleEinnahmenFans(stempleKlassenAusgleichNurRegel(stempleSpielerWuensche(stempleLageAusgleich(stempleStammHalten(stempleKlubGeldplan(stempleKaufMitVertrag(stempleKiKaufpreis(stempleHandelsklub(save.gameState)))))))))))))))))))))))))))))))))))))))))))))))))))))), save.saveId)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))), params.matchdayId))))))))))))))))))))))))))))))))))))))))))))))))));
=======
    const gameStateMitLinien = fuehreKaderWertBuch(stempleErloesNachFreigabe(stempleGehaltsNachlass(stempleCharakterAnweisungen(stempleSozialBaustein(stempleKlubVerhaeltnis(stempleStartplatzLiga(legeSchattenWeltBeiStart(stempleKiMarktListe(stempleKaderAmWechsel(stempleAuslandsVerletzungen(stempleKaderNachBedarf(stempleKaufBedarf(stempleVertrauenAktuell(stempleArchivSaisons(stempleKiVorstandVerhandlung(stempleWachstumsBremse(stempleTrainingsHaerte(stempleKiKraefte(stempleVerletzungsQuote(stempleVerletzungsMoment(stempleVerletzungsSchaden(stempleRehaVerletzung(stempleVerletzungsKatalog(stempleMinidmFallen(stempleKampfRollen(stempleLeidenBehandlung(stempleVorstandEinZiel(stempleDraftRuecklageFest(stempleSpielerLeiden(stempleVerletzungsFolgen(stempleStaffelStrecke(stempleKiVormerken(stempleTransferImmer(stempleTransferWechsel(stempleForderungAufschlag(stempleVerlaengerungLeistung(stempleGehaltskurve(stempleGehaltsMarkt(stempleGehaltsModell(stempleKaeuferVerfuegbarkeit(stempleKaeuferGebot(stempleFormkartenStaerke(stemplePersoenlichkeitsRegel(stemplePusteRegel(stempleSchiriRegel(stempleKiDraftClaude(stempleKiKreditAnfrage(stempleVorstandBaufreigabe(friereTransferErwartungenEin(stempleRundfahrtUndAbschnitte(stempleScoutAuftragRegel(stempleSaisonZuwachsDeckel(stempleTrainingsWunsch(stempleKiDraftKleinBudget(stempleKiDraftLore(stempleKiDraftStory(stempleKiMindestkader(stempleSpielzeitRegel(stempleDauerRegel(stempleKaderRegel(stempleSpeedSchachFormat(stempleWettessenFormat(stempleShowcaseFormat(stempleClimbingRoute(stempleTakeshiKurs(stempleZeitfahrenStrecke(stempleKampfRegel(stempleVorstandVerhandlung(stempleVorstandGespraechRegel(stempleBahnKontakt(stempleVorstandZielZusage(stempleBudgetHebel(stempleDreiPunkte(stempleBauzeitRegel(stempleTransferBilanzRegel(stempleGastRueckfall(stempleKampfLeicht(stempleStaffelFormat(stempleTdmFormat(stempleSchubDuellRegel(stempleTakeshiPool(stempleDuellPaarung(stempleSpurtTackleNaehe(stempleFechtenPlanke(stempleKampfartNachtrag(stempleArenaKern(stempleRuhmRegel(stempleAusruestungRegel(stempleWertungsModi(stempleWertungEinMass(stempleHockeyModus(stempleFormatVarianten(stempleHockeyRollen(stempleBreakingFormat(stempleBasketballRegel(stempleBasketballPuste(stempleHockeyTorwart(stempleClimbingFormat(stempleBattlefieldFormat(sichereSponsorTopf(stempleJuryRegel(stempleSpielerBeziehungen(ensureSeasonApronLinesFrozen(stempleShowcaseRegel(stempleVermittlerAngebot(stempleListenStimmung(stempleTransferlisteRegel(stempleAbloeseModell(stempleVerhandlungRegel(stempleTransferMitte(stempleArenaSpreizung(stempleArenaStart(stempleScoutTrupp(stempleScoutTempo(stempleAufstiegPlayoff(stempleAuslandsAngebote(stempleSchattenWertung(stempleAuslandNiveau(stempleSchattenBremse(stempleSchattenWelt(stempleAuslandsPreis(stempleSchattenHandschrift(stempleAbloeseBracket(stempleHandgeldRegel(stempleAlterRegel(stempleVorstandFensterTopf(stempleSpielervermittler(stempleBasketballRebound(stempleLaufzeitTendenz(stempleMarktPreisGleich(stempleAngebotVorgang(stempleKiDraftTabelle(stempleKiLoreMarkt(stempleGeldKreislauf(stempleEntwicklungsplaetze(stempleEntfaltungEinsatz(stempleWeltEntwicklung(stempleNotReserve(stempleWeltBoerse(stempleAuslandBuchung(stempleStartVertrauen(stempleApronScharf(stempleVertragsloseAngebot(stempleTdmRollenAufstellung(stempleVereinslosAbloese(stempleApronRegel(stempleVorstandGehaltBasisMitQuote(stempleAuslandGehaltWelt(stempleEigeneSponsoren(stempleGebaeudeArten(stempleGebaeudeUeberschuss(stempleLohnUnten(stempleLohnKlassen(stempleLigageld(stempleAuslandKader(stempleDraftGeld(stempleDraftGehaltBoden(stempleDraftGehaltRahmen(stempleKarriereEnde(stempleMarktwertNebel(stempleMarktwertAufschlag(stempleMarktwertModell(stempleAuslandReichtum(stempleAbloeseRaten(stempleVerhandlungGeduld(stempleHandgeldMarktwert(stempleAuslandsMarktpreis(stempleHandgeldNurFrei(stempleVerhandlungSpieler(stempleEinsatzBoni(stempleZuHaben(stempleAngebotsTisch(stempleVerhandlungKlauseln(stempleKiKaeufer(stempleVerhandlungInteressen(stempleVerhandlungSpielraum(stempleGeldGebiet(stempleLohnGebiet(stempleKaufHaltbar(stempleVertragAufloesen(stempleAbgabeAufloesung(stempleAttributSkala(stempleWechselGehalt(stempleKiOhneTausch(stempleAuslandDirektkauf(stempleMehrWechsel(stempleGeldVerteilung(stempleGehaltPuffer(stempleSaisonKredit(stempleKiAngebote(stempleScoutDuell(stempleVkWeg(stempleAuslandGeld(stempleKiNotkader(stempleVereinslosSofort(stempleKaderSicherung(stempleErsatzDeckel(stempleMindestkaderAusnahme(stempleKaderSymmetrie(stempleStartZiele(stempleSponsorScheinZiel(stempleSponsorTreue(stempleSponsorOhneRang(stempleKaderTraining(stempleVorstandRegler(stempleAufloesungOhneMarktwert(stempleAuslandLohn(stempleAuslandsGm(stempleAuslandMarkt(stempleKiDirektAusland(stempleVorvertrag(stempleAbgangsRegeln(stempleTvGeldSpieltag(stempleVertragsendeOhneGeld(stempleHandgeldAufschlag(stempleVerlaengerungPlan(stempleKaderErsatz(stempleLaufzeitPlan(stempleAngebotsStreuung(stempleVerkaeuferWichtigkeit(stempleKiKlubWissen(stempleScoutKraft(stempleScoutSpannen(stempleNormalPreis(stempleKaeuferEinstieg(stempleKiFehlkauf(stempleEreignisse(stempleAbschlussBestaetigung(stempleVerkaufsWege(stempleSommerGeld(stempleTransferGeldSofort(stempleIspyGemeinsam(stemplePraegung(stempleKartenStrafen(stempleSchiriNachsicht(stempleIspyRuhe(stemplePlatzLeistung(stempleKapitaenFaktoren(stempleKapitaenVerletzt(stempleKaufZusage(stempleAuslandBesteFreie(stempleAuslandVolleKader(stempleGeldverleiher(stempleWortZaehlt(stempleWachstumsFormel(stempleMvsSkala(stempleKiNachwuchs(stempleAuslandLeihe(stempleLeihe(stempleKlubAbmachungen(stempleKreditGespraech(stempleKlubGespraech(stempleKlauselRueckkauf(stempleKlubGedaechtnis(stempleStarsHalten(stempleHaltefrist(stempleKiKlubPflege(stempleKiTrainingLage(stempleKiDuell(stempleKlubPlanRegel(stempleKiFensterPlan(stempleKiBeobachter(stempleVermittlerBieter(stempleInteresseStufen(stempleKiDraftAlter(stempleDraftApron(stempleKiDraftPlan(stempleKiGeldNutzen(stempleKiVerkaufLeistung(stempleMoralLeistung(stempleKadergeldOhneBau(stempleDraftGehaltSpanne(stempleSpannenSaat(stempleKiScoutZiel(stempleSponsorLos(stempleVerlaengertSperre(stempleTeamKern(stempleVertragsPunkte(stempleDraftVerhandlung(stempleDraftLaufzeit(stempleGehaltAusKasse(stempleFruehVerlaengern(stempleVertragsMitte(stempleBattlefieldBund(stempleLieblingZiel(stempleGebaeudeWerte(stempleVerhandlungstisch(stempleLohnWachstum(stempleSponsorVertragsform(stempleMenschenRegel(stempleSaisonKalender(stempleGeldPlanKosten(stempleGeldRest(stempleMarketingAktionen(stempleSponsorNachDraft(stempleVorstandZielPool(stempleAbbauBremse(stempleZinsen(stempleManagerKarussell(stempleVertragslosWeiterverkauf(stempleGemeinsamerMarkt(stempleKiVertragsMass(stempleVerlaengernVorVerkauf(stempleErstVerlaengern(stempleAuslandPreisGleich(stempleForderungsGrenze(stempleKaufMitAbfindung(stempleVolkAlterung(stempleAltersRisiko(stempleNachwuchsSchub(stempleAuslandEntwicklung(stempleGeldLuecken(stempleAlterLaufzeit(stempleLeistungsGehalt(stempleMarktwertVerletzung(stempleAbstiegsKlausel(stempleSponsorTypen(stempleSponsorMix(stempleTvAufschlag(stempleAuslandAufAbstieg(stempleEinnahmenFans(stempleKlassenAusgleichNurRegel(stempleSpielerWuensche(stempleLageAusgleich(stempleStammHalten(stempleKlubGeldplan(stempleKaufMitVertrag(stempleKiKaufpreis(stempleHandelsklub(save.gameState)))))))))))))))))))))))))))))))))))))))))))))))))))))), save.saveId)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))), params.matchdayId))))))))))))))))))))))))))))))))))))))))))))))))));
>>>>>>> origin/main
    const seasonState = stempleWettessenKoennen(stempleWettessenGerichte(stempleStreitZeit(stempleAusweichen(stempleEinsatzPp(stempleDirtySport(gameStateMitLinien)))))).seasonState;
    const nextGameStateOhnePraemien = {
      ...gameStateMitLinien,
      seasonState: {
        ...seasonState,
        matchdayResults: [
          ...(seasonState.matchdayResults ?? []).filter((result) => result.id !== matchdayResultId),
          nextMatchdayResult,
        ],
        disciplineResults: [
          ...(seasonState.disciplineResults ?? []).filter(
            (result) => result.matchdayResultId !== matchdayResultId,
          ),
          ...nextDisciplineResults,
        ],
        playerDisciplinePerformances: [
          ...(seasonState.playerDisciplinePerformances ?? []).filter(
            (result) => result.matchdayResultId !== matchdayResultId,
          ),
          ...nextPlayerPerformances,
        ],
        disciplineHighlights: [
          ...(seasonState.disciplineHighlights ?? []).filter(
            (result) => result.matchdayResultId !== matchdayResultId,
          ),
          ...nextHighlights,
        ],
        resultAuditLogs: [...(seasonState.resultAuditLogs ?? []), nextAuditLog],
      },
    };
    // Siegprämien (Office 21.11): Nachbuchung aus dem Gehaltstopf, nur für Teams von Menschen mit Plan; ohne Plan ein No-Op.
    // Gestaffelte Buchung (D1, dann D2 mit derselben matchdayResultId): nur die in DIESEM Commit neu geschriebenen Seiten zaehlen.
    const neuGeschriebeneSeiten = [
      ...new Set(writePayload.disciplineResultPayloads.filter((p) => !frozenSides.has(p.disciplineSide)).map((p) => p.disciplineSide)),
    ];
    // Ausruestung (Phase 1a, 22.11.): Ruhm, Holztruhen-Gutscheine, Platzierungs-Gold und die KI-Runde. Beruehrt die Wertung nicht
    // (nur `gameState.ausruestung`); ohne aktive Regel (Manager-Modus, Schalter aus) bleibt der Spielstand dieselbe Referenz.
    // Transfer-Bilanz (07.12.): nach Spieltag 10 (Halbzeit) und 20 (Ende), sobald der Spieltag komplett gewertet ist, fuer alle Teams; rein Ablage im Spielstand.
    // BAUZEIT (07.12.): Gebaeude-Bauten, deren Zeit mit diesem Spieltag ablaeuft, werden fertig (nur bei komplett gewertetem Spieltag, sonst No-Op).
    // Kapitaens-Profil (07.12.): Kapitaens-Datensaetze nachfuehren (Vorschlag wird ernannt, frischer Profil-Schnappschuss) und die Bilanz dieser
    // Seiten fuer Teams von Menschen ablegen, gerechnet auf dem Stand VOR dem Buchen (der Stand der Arena). Regel "alt": dieselbe Referenz.
    // BEZIEHUNGEN (B2, 15.12., lib/beziehungen/ereignis-buchung.ts): die echten Koerperkontakte dieses Spieltags (Zeitfahren) werden in `seasonState.spielerBeziehungen` gebucht,
    // nur bei aktiver Regel (Server-Standard aus), idempotent je Spieltag und Disziplin, ohne Wirkung auf Punkte, PP, Rang oder Moral.
    // Beziehungen sind Eingabe der Arena: gebucht erst, wenn der Spieltag komplett gewertet ist (beide Seiten auf einmal, `gebucht` haelt es
    // idempotent). Schon nach Disziplin 1 gebucht, passte der Vorlauf fuer Disziplin 2 nicht mehr (`arena_eingabe_divergenz`, 27.12.).
    // KARTEN (16.12., lib/resolve/schiri-karten.ts): Karten der Schiedsrichter (Zeitfahren, TDM) ins Kartenkonto, daraus Sperren (Rot, fuenf Gelbe = 1 Spieltag); nur bei aktivem Stempel schiriRegel, idempotent.
    // STREIT IM EIGENEN TEAM (27.12., lib/morale/frust.ts): aus denselben Begegnungen das Buch fuer Moral, Kabinen-Brief und Zeitung; ohne die Regel dieselbe Referenz.
    const beziehungsSeiten: Array<"d1" | "d2"> =
      isPartialCommit && getMatchdayScoringProgress(nextGameStateOhnePraemien, params.matchdayId).completion === "partial" ? [] : ["d1", "d2"];
    const nextGameStateOhneFrust = bucheBeziehungenNachSpieltag(bucheKapitaensSpieltag(
      save.gameState,
      schliesseBauzeitAb(
        bucheTransferBilanzNachSpieltag(
          bucheAusruestungNachSpieltag(
            bucheSiegpraemien(nextGameStateOhnePraemien, matchdayResultId, neuGeschriebeneSeiten),
            matchdayResultId,
          ),
          params.matchdayId,
          now,
        ),
        now,
      ),
      params.matchdayId,
      neuGeschriebeneSeiten as Array<"d1" | "d2">,
    ), prepared.preview, params.matchdayId, beziehungsSeiten);
    const nextGameStateOhneKarten = bucheFrustNachSpieltag(nextGameStateOhneFrust, prepared.preview, params.matchdayId, beziehungsSeiten);
    const nextGameState = bucheKartenNachSpieltag(nextGameStateOhneKarten, prepared.preview, params.matchdayId, neuGeschriebeneSeiten as Array<"d1" | "d2">);
    /**
     * DIE GEBUCHTE RECHNUNG WIRD GESTEMPELT — damit die Buehne danach SIE zeigt und nicht neu
     * rechnet.
     *
     * GEMELDET VON CHRIS: Sekunden nach dem Buchen standen in der Arena andere Zahlen und
     * getauschte Plaetze (Malagor 98,8 → 92,1, S-S 14,9 → 14,2, C-S 14,4 → 14,9). Ursache: ein
     * durchgebuchter Spieltag machte die Vorberechnung ungueltig, die Arena fiel auf den
     * Live-Pfad und rechnete gegen den Zustand NACH der Buchung — mit der Nach-Spieltags-Fatigue,
     * die ein paar Zeilen weiter unten (`applyFatigueAndInjuryAfterMatchday`) genau hier
     * geschrieben wird.
     *
     * Der Stempel steht bewusst VOR dem Fatigue-Apply in derselben Kette: er haengt an dem, was
     * gebucht WURDE, nicht an dem, was danach gilt. Und er traegt `prepared.preview` — also
     * dieselbe Rechnung, aus der `nextDisciplineResults` entstanden sind, egal ob sie aus der
     * Vorberechnung kam oder live gerechnet wurde.
     */
    // REPLAY-ABLAGE (06.12., docs/design/replay-gebucht-06-12.md): die Team-Eingaben der motor-gebuchten Seiten dieses
    // Commits, gebaut auf dem Stand VOR dem Apply (`save.gameState` = der Stand, gegen den der Eingabe-Hash geprueft wurde).
    // Ein spaeteres Replay der Seite speist den Motor damit statt mit dem dann veraenderten Spielstand (Training, Verletzung).
    const arenaReplay = baueArenaReplayAblage({
      gameState: save.gameState,
      scope: { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId },
      seiten: neuGeschriebeneSeiten,
      gebuchtAm: now,
    });
    const nextGameStateMitBeleg = markMatchdayResolveSnapshotAsBooked({
      gameState: nextGameState,
      scope: { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId },
      preview: prepared.preview,
      matchdayResultId,
      bookedAt: now,
      arenaReplay,
      arenaReplaySeiten: neuGeschriebeneSeiten,
    });
    const recordMapMs = elapsedSince(recordMapStartedAt);

    // Idempotenz unter forceReplace: Existiert bereits ein Ergebnis für diesen Spieltag, so
    // trägt `playerAvailabilityState` bereits die NACH-Spieltags-Fatigue aus dem ersten Apply.
    // Das Flag lässt Roll-Map und Fatigue-Apply den Vor-Spieltags-Stand rekonstruieren, damit
    // ein Re-Apply denselben Stand erzeugt (kein F + 2*Load). `existingResult` wurde aus dem
    // ORIGINAL-Save (vor dem Einfügen von `nextMatchdayResult`) ermittelt.
    const isMatchdayReplay = Boolean(existingResult);
    // Regel B (Training je Spieltag): wer an diesem Spieltag verletzt ausfaellt, trainiert nicht. Auf dem
    // Stand VOR der Verletzungsbuchung gefragt — danach steht der letzte Sperr-Spieltag schon auf
    // "recovering" und der Spieler saehe gesund aus.
    const ausfallSpielerIds = trainingJeSpieltagFuer(nextGameStateMitBeleg)
      ? bestimmeAusfallSpielerFuerSpieltag(nextGameStateMitBeleg, params.matchdayId)
      : null;
    const injuryRollMap = buildMatchdayInjuryRollMap({
      gameState: nextGameStateMitBeleg,
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      isMatchdayReplay,
    });
    const injuryResult = applyFatigueAndInjuryAfterMatchday({
          gameState: nextGameStateMitBeleg,
          saveId: params.saveId,
          seasonId: params.seasonId,
          matchdayId: params.matchdayId,
          matchdayResultId,
          timestamp: now,
          precomputedInjuryRolls: injuryRollMap,
          isMatchdayReplay,
          // VERLETZUNG ALS MOMENT (23.12.): Verursacher und Art aus der gebuchten Arena-Rechnung.
          arenaVorfaelle: prepared.preview.disciplinePreviews,
          // Die Ermuedung folgt der Wertung: Nach D1 traegt nur, wer in D1 gelaufen ist.
          // Vorher stand nach dem halben Spieltag bereits die Last des ganzen im Kader.
          commitThroughSide,
        });

    // OFFEN bleibt der Spieltag nur, wenn nach DIESEM Commit noch eine geplante Seite ungewertet ist.
    // Ein Spieltag ohne D2 im Spielplan (`discipline2 = null`) ist mit dem D1-Commit fertig — haengte
    // die Frage allein an `commitThroughSide`, bliebe sein Zuwachs ewig offen (Review 21.11.).
    const spieltagOffen =
      isPartialCommit && getMatchdayScoringProgress(nextGameStateMitBeleg, params.matchdayId).completion === "partial";

    // Anti-cheese Teil B (B.4): record this matchday's per-player training mode and advance the
    // per-matchday training-fatigue share AFTER the injury roll (never inside `fatigueBeforeRoll`).
    const accumulatedGameState = accumulateMatchdayTrainingProgress({
      // KLASSEN-ANKER laufender Spiele (lib/resolve/klassen-ausgleich.ts): vor dem Training, erst wenn der Spieltag komplett ist.
      gameState: spieltagOffen ? injuryResult.gameState : verankereKlassenWennNeu(injuryResult.gameState),
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      // Wen die Teil-Buchung ausgelassen hat, den laesst auch die Trainings-Akkumulation aus:
      // seine `player.fatigue` steht noch auf dem Vor-Spieltags-Wert, nicht auf reiner
      // Match-Fatigue. Sonst schlaegt die Trainingsschicht bei ihm zweimal auf.
      deferredPlayerIds: injuryResult.deferredPlayerIds,
      ausfallSpielerIds,
      // Halber Spieltag (D1): Zuwachs festhalten, aber erst mit D2 auf die Attribute buchen — sonst
      // aendert sich die Arena-Eingabe mitten im Spieltag (Motor-Neuaufbau nach D1, D2-Vorlauf veraltet).
      spieltagOffen,
    });

    // MARKTWERT-BUCH (21.12., Stempel `marktwertModell`, lib/marktwert/marktwert-spielstand.ts): nach dem Training dieses Spieltags (frische Staerke, frische Einsatz-Einheiten) geht der gezeigte
    // Marktwert jedes Spielers 20 % der Luecke auf den Zielwert zu (Ereignis: die Haelfte). Je Spieltag genau einmal, erst wenn der Spieltag komplett gewertet ist; ohne Stempel `neu` dieselbe Referenz.
    // LANGZEIT-LEIDEN (23.12., lib/leiden/leiden-spieltag.ts): nach dem Training, vor dem Marktwert (der folgt der Staerke). Nur bei komplett gewertetem Spieltag, idempotent je Spieltag.
    const leidenGameState = spieltagOffen
      ? accumulatedGameState
      : bucheLeidenNachSpieltag(accumulatedGameState, { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId });

    // FOLGESCHADEN DER VERLETZUNGEN (V4, lib/verletzung/verletzungs-schaden-spieltag.ts): nach Leiden, vor dem Marktwert (der folgt der Staerke).
    const schadenGameState = spieltagOffen
      ? leidenGameState
      : bucheVerletzungsSchadenNachSpieltag(leidenGameState, { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId });

    const marktwertGameState = spieltagOffen ? schadenGameState : bucheMarktwertSpieltag(schadenGameState, params.matchdayId, ereignisseDesSpieltags(schadenGameState, params.matchdayId));

    // KAPITAENS-SCHNAPPSCHUSS NACH DEM TRAINING: `bucheKapitaensSpieltag` oben rechnet ihn vor dem Zuwachs dieses Spieltags. Bliebe er so
    // stehen, frischte ihn erst die D1-Buchung des NAECHSTEN Spieltags auf (oder ein Neuladen) und Disziplin 2 bekaeme andere Formwerte als
    // in der Vorschau. Rein und idempotent; ein offener Spieltag behaelt seine Attribute und damit den Schnappschuss.
    const kapitaenGameState = spieltagOffen ? marktwertGameState : aktualisiereKapitaensDatensaetze(marktwertGameState);

    // STAFFEL O7 "EINGESPIELTE PAARE" (11.10., lib/season/staffel-wechsel-paar-bonus-service.ts):
    // der Paar-Zaehler wird HIER fortgeschrieben, nicht im Auto-Run — durch diesen Apply laeuft
    // jeder Spieltagspfad (Arena-Hintergrundlauf, Auto-Run, Apply-Route, MVP-Scoring). Nur Teams,
    // deren Staffel in genau diesem Apply gebucht ist (eine Teil-Buchung nach D1 ohne Staffel
    // zaehlt nichts); idempotent je Spieltag, damit der D2-Commit nach dem D1-Commit und jedes
    // erneute Buchen nichts doppelt zaehlen. Ohne Staffel an diesem Spieltag: derselbe gameState.
    const staffelPaarGameState = updateStaffelWechselPaareAfterMatchday(kapitaenGameState, {
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      teamIds: listStaffelTeamsThatRan(nextDisciplineResults, { matchdayResultId }),
      now,
    });

    const objectiveStartedAt = performance.now();
    const refreshedGameState = refreshTeamObjectiveState(staffelPaarGameState);
    const standingsObjectiveRefreshMs = elapsedSince(objectiveStartedAt);
    const saveStartedAt = performance.now();
    persistGameStateWithMaterializedDerivations(this.persistence, save.saveId, refreshedGameState);
    const saveWriteMs = elapsedSince(saveStartedAt);

    return {
      ok: true,
      source,
      dryRun: false,
      applied: true,
      previewStatus: prepared.preview.status,
      canApply: true,
      blockingReasons: [],
      matchdayResultId,
      teamsTotal: prepared.writePayload.matchdayResultPayload.teamsTotal,
      resultsWritten: counts.disciplineResults,
      playerPerformancesWritten: counts.playerPerformances,
      highlightsWritten: counts.highlights,
      warningsCount: prepared.writePayload.matchdayResultPayload.warningsCount + injuryResult.injuryEvents.filter((event) => event.result === "injured").length,
      replacedExisting: Boolean(existingResult),
      counts,
      dryRunSummary,
      performanceBreakdown: {
        contextLoadMs: prepared.performanceBreakdown?.contextLoadMs ?? 0,
        resolvePreviewMs: prepared.performanceBreakdown?.resolvePreviewMs ?? 0,
        lineupValidationMs: prepared.performanceBreakdown?.lineupValidationMs ?? 0,
        playerPerformanceAggregationMs: prepared.performanceBreakdown?.playerPerformanceAggregationMs ?? 0,
        existingLookupMs: prepared.performanceBreakdown?.existingLookupMs ?? 0,
        recordMapMs,
        standingsObjectiveRefreshMs,
        saveWriteMs,
        totalMs: elapsedSince(totalStartedAt),
      },
    };
  }
}

export { APPLY_CONFIRM_TOKEN };
