  // ============================== STRAFEN ==============================
  // Chris' Ansage (02.09.): "Es muss auch fouls geben und dann diese puck duelle usw wie
  // in echt halt".
  //
  // DIE DAUER IST HERGELEITET, NICHT GESETZT. Eine kleine Strafe sind real 2 von 60
  // Minuten, also ein Dreissigstel des Spiels. Unser Spiel dauert 240 s (3 Drittel a 80),
  // ein Dreissigstel davon sind 8 s. Damit steht die Ueberzahl im selben Verhaeltnis zum
  // Spiel wie in echt — eine laengere Strafe waere auf unserer Uhr eine Matchstrafe.
  const HK_STRAFE_DAUER=8;
  // WIE OFT GEPFIFFEN WIRD. Real bekommt ein Team rund 3 bis 4 kleine Strafen je Spiel.
  // Gemessen fallen bei uns rund 10 Bodychecks je Team und Spiel (miss-hockey-korridor),
  // also muss gut jeder dritte Check zu weit gehen. Gepfiffen wird bewusst am CHECK und
  // nicht als eigener Wuerfel: eine Strafe entsteht dort, wo im echten Eishockey der
  // Koerpereinsatz ueber das Erlaubte hinausgeht (Stockschlag, Beinstellen, Bandencheck),
  // und haengt damit an derselben Aktion, die der Zuschauer ohnehin sieht.
  const HK_FOUL_ANTEIL=0.38;
  // Eine Mannschaft darf nie unter drei Feldspieler fallen — real ist bei drei Schluss,
  // eine weitere Strafe laeuft erst an, wenn der erste zurueckkommt. Bei kleinen
  // Besetzungen (Zweierspiel) greift dieselbe Schranke und verhindert eine leere Seite.
  const HK_STRAFE_MIN_FELD=3;
  // BANDENDUELL. `HK_BANDE_NAH` ist der Abstand zur Bande, ab dem ein loser Puck als
  // Bandenpuck gilt — 46 px sind auf unserem Massstab (4,6 px je Fuss, s. HK_RADIUS_*)
  // genau 10 Fuss, also die Breite, in der ein Spieler den Puck noch gegen die Bande
  // druecken kann. Die Dauer ist bewusst mehr als das Doppelte eines gewoehnlichen
  // Gerangels: ein Bandenzweikampf dauert real mehrere Sekunden, und genau darin liegt
  // sein Wert fuers Spiel — er haelt die Kamera an einer Stelle fest, an der zwei Spieler
  // gegeneinander arbeiten, statt den Puck in einer halben Sekunde weiterzuschieben.
  const HK_BANDE_NAH=46, HK_BANDENDUELL_DAUER=1.3, HK_DUELL_TAUMEL=0.7;
  // Wo die Strafbank steht: ueber der Bande (RINK().o = 44), links und rechts der
  // Mittellinie, je Seite eine. Der Spieler faehrt sichtbar dorthin und wartet.
  function strafbankZiel(u){
    const k=RINK(), zwei=u.side===0?-1:1;
    return {x:MID+zwei*72+(u.id%2?0:20), y:k.o-22};
  }
  // Steht er auf dem Eis? Die eine Frage, die alle Zuteilungen stellen muessen — genau
  // wie `!u.torwart`. Ausserhalb von Hockey ist `strafeBis` immer 0 und die Antwort immer
  // ja, ohne einen zusaetzlichen Wuerfel oder Zweig.
  function aufDemEis(u){ return !(u.strafeBis>fsT)&&!hkDsGebunden(u)&&!hkVmRaus(u); } // hkDsGebunden (34-04): wer im Streit steckt, spielt gerade nicht mit
  // SICHERHEITSNETZ GEGEN DEN EINGEFRORENEN PUCK. Wer einen freien Puck holt, entscheidet
  // LAUF_ZUM_BALL_RADIUS (260 px): naeher dran, dann laeuft er hin. Liegt der Puck weiter
  // weg als das von JEDEM Spieler, laeuft niemand — und das Spiel steht, bis die Uhr
  // ablaeuft. Gemessen ist das kein theoretischer Fall: ein Anspielpunkt tief in der Zone
  // liess in einem von drei Spielen die Ballwechsel von 87 auf 11 einbrechen, ohne dass
  // eine Zeile Fehler geloggt wurde. Der jeweils naechste Feldspieler jeder Seite holt den
  // Puck deshalb IMMER, egal wie weit er liegt. Bei jedem gewoehnlichen losen Puck ist
  // dieser Spieler ohnehin schon innerhalb des Radius — die Regel aendert dort nichts.
  //
  // NUR HOCKEY, und das ist gemessen und nicht vorsichtshalber: mit der Regel fuer ALLE
  // Feldspiele fiel Basketballs Rangtreue von 0,836/0,804 auf 0,825/0,800 und die Punkte
  // je Spiel von 87,3 auf 87,8. Der Court ist klein genug, dass praktisch immer jemand
  // innerhalb von 260 px steht — die seltenen Faelle, in denen nicht, sind dort ein Teil
  // der eingemessenen Balance. Auf der viermal so langen Eisflaeche ist es ein Fehler.
  // Basketball bekommt dieselbe Absicherung in seiner eigenen Runde, mit eigener Messung.
  //
  // Fuer Hockey ersetzt diese Liste den Radius ganz (s. HK_AUF_PUCK darunter), statt ihn
  // nur zu ergaenzen: der Radius ist auf dem Eis kein sinnvolles Kriterium mehr.
  // ================== HOCKEY: DEFENSIVE WALL BLEIBT HINTEN (Auftrag x Teil 2, PROTOTYP 28.11.) ==================
  // Chris (27.11.): "wenn man eine defensive wall als slot hat sollte der spieler dann nicht eher hinten bleiben decken
  // und versuchen zu tacklen und an den ball zu kommen?" Heute gibt der Slot nur Attribut-Aufschlaege; gelaufen wird wie
  // jeder andere Feldspieler (Angriff: Formationsplatz vor dem GEGNERISCHEN Tor; Abwehr: Manndeckung). PROTOTYP hinter dem
  // Messhebel window.__arena.hockeyWall(true): im Standard AUS, Fingerabdruck unveraendert. Konzept und Messung:
  // docs/design/duelle-nacheinander-hockey2v2-28-11.md Abschnitt 3.
  //   - eigene Scheibe: haelt die eigene Haelfte (Absicherung), seitlich leicht zum Puck versetzt;
  //   - gegnerische Scheibe in der eigenen Haelfte: geht auf den Traeger (Check/Stockcheck ueber die vorhandene
  //     Steal-Logik), sonst steht er im Slot vor dem eigenen Tor zwischen Traeger und Tor;
  //   - freie Scheibe: jagt sie nur in der eigenen Haelfte.
  let HK_WALL_AN=false;
  const HK_WALL={halteTiefe:0.40, slotTiefe:62, angriffZone:0.50, seitZumPuck:0.35, tempoAttacke:1.15};
  function hkWallZiel(u,ballSeite,eigenerKorbX,konter){
    const k=RINK(), laenge=k.r-k.l, rein=eigenerKorbX>MID?-1:1;
    const tiefeVomTor=(p)=>(p.x-eigenerKorbX)*rein; // 0 am eigenen Tor, waechst ins Feld
    const frei=fsLive.ball.frei, traeger=fsLive.ball.traeger;
    const puck=traeger||frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||{x:MID,y:H/2};
    if(frei){
      if(tiefeVomTor(frei)<laenge*HK_WALL.angriffZone&&naechsteZumFreienPuck(u.side,HK_AUF_PUCK).includes(u))return null;
    } else if(konter){
      return null; // Konter: zurueck wie jeder Verteidiger (der bisherige Zweig laeuft ohnehin zum eigenen Tor)
    }
    if(ballSeite===u.side&&!frei){
      return {x:eigenerKorbX+rein*laenge*HK_WALL.halteTiefe,y:H/2+(puck.y-H/2)*HK_WALL.seitZumPuck};
    }
    if(traeger&&traeger.side!==u.side&&tiefeVomTor(traeger)<laenge*HK_WALL.angriffZone){
      return {x:traeger.x,y:traeger.y,tempo:HK_WALL.tempoAttacke};
    }
    const gefahr=traeger&&traeger.side!==u.side?traeger:puck;
    return {x:eigenerKorbX+rein*HK_WALL.slotTiefe,y:H/2+(gefahr.y-H/2)*HK_WALL.seitZumPuck};
  }
  function naechsteZumFreienPuck(seite,wieviele){
    const f=fsLive&&fsLive.ball?fsLive.ball.frei:null;
    if(!f)return [];
    return FSTEAM[seite].filter(u=>!stehtImTor(u)&&aufDemEis(u)&&!u.down)
      .sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,wieviele);
  }
  // WIE VIELE GEHEN AUF DEN PUCK. Im Bild war die Eisflaeche zur Haelfte leer, waehrend
  // sich beide Mannschaften in einem Bullykreis stapelten — sechs Figuren uebereinander.
  // Ursache: LAUF_ZUM_BALL_RADIUS schickt JEDEN Spieler innerhalb von 260 px auf einen
  // freien Puck, und bei rund 70 losen Pucks je Spiel ist fast immer einer in Reichweite.
  // Die Mannschaft verbringt damit mehr Zeit im Rudel als auf ihren Positionen.
  //
  // Im echten Eishockey holen ein bis zwei Spieler den Puck, der Rest haelt seine Position
  // und bietet sich an — genau darauf beruht die Formation ueberhaupt. HK_AUF_PUCK=2 ist
  // die kleinste Zahl, die einen echten Zweikampf zulaesst (einer allein waere ein
  // Selbstbedienungsladen). Der jeweils naechste Spieler ist immer dabei, auch wenn der
  // Puck weiter als LAUF_ZUM_BALL_RADIUS liegt — das ist zugleich das Sicherheitsnetz
  // gegen den eingefrorenen Puck (s. unten).
  const HK_AUF_PUCK=2;
  // Offensivdruck-Rotation (s. zuordneSlots): war bisher ein lokaler Ausdruck im
  // Possession-Wechsel. Strafe und Rueckkehr stellen ebenfalls neu auf und brauchen
  // dieselbe Regel — eine Kopie waere die zweite Stelle, die beim naechsten Anfassen
  // vergessen wird.
  const liegtZurueck=(seite)=>fsPunkte[seite]<fsPunkte[1-seite];
  const feldStaerke=(seite)=>FSTEAM[seite].filter(u=>!stehtImTor(u)&&aufDemEis(u)).length;
  // Strafe verhaengen. Gibt true zurueck, wenn wirklich gepfiffen wurde.
  function verhaengeStrafe(taeter,opfer,grund){
    if(feldStaerke(taeter.side)<=HK_STRAFE_MIN_FELD)return false;
    taeter.strafeBis=fsT+HK_STRAFE_DAUER;
    taeter.strafminuten+=2; taeter.fouls++;
    if(taeter.hatBall){ taeter.hatBall=false; fsLive.ball.traeger=null; }
    taeter.deckt=null;
    // TON (Assets 80->100, TON_KATALOG.hockey.pfiff): genau hier wird "wirklich gepfiffen"
    // (s. Funktionskommentar oben) — reine Praesentation, kein rr()-Aufruf.
    sfx("hockey","pfiff");
    feedEreignis(opfer.side,taeter.n+" muss auf die Strafbank — "+grund+".");
    schwebe({x:0,y:0,txt:"STRAFE!",life:1.2,crit:true,_def:true,_spieler:taeter.id});
    logZug(opfer.side,"strafe",{verteidiger:taeter,spieler:opfer});
    // Der Schiri zeigt die Strafe an (17.11., reine Anzeige: fsSchiri wird nirgends gelesen, das rr() oder Ergebnisse speist).
    schiriPfeift(opfer,taeter,{still:true});
    // Beide Seiten neu aufstellen: die bestrafte Seite hat einen Mann weniger (die
    // Unterzahl-Tabelle in zuordneSlots greift dadurch von selbst), die andere einen
    // Gegenspieler weniger zu decken.
    // Mit liegtZurueck wie beim regulaeren Possession-Wechsel (s. dort), damit die
    // Offensivdruck-Rotation durch eine Strafe nicht stillschweigend zurueckfaellt.
    zuordneSlots(0,liegtZurueck(0)); zuordneSlots(1,liegtZurueck(1)); zuordneDeckung(true);
    return true;
  }
  // ============ ENDPHASE: TORWART RAUS / FUEHRUNGS-RIEGEL (Konzeptreview T1) ============
  // docs/design/hockey-opus-konzeptreview-26-09.md, Abschnitt "T1 — Die Endphase", von Chris
  // woertlich bestaetigt: "Torwart kann in der Endphase rauskommen, wenn es knapp ist". Der
  // Vorschlag im Review nennt drei Bedingungen zusammen: letztes Drittel, Restzeit innerhalb
  // `tEndAnteil` der Spieldauer, Rueckstand 1 oder 2 Tore — s. `FB().endphase`-Kommentar oben.
  //
  // KEIN SIEBTER SPIELER. Ein Hockey-Spieltag stellt sechs Spieler inklusive Torwart
  // (`engine.js` DISZIPLIN_INFO.hockey `size:6`) — es gibt keine Bank fuer einen echten
  // sechsten Feldspieler (H3 aus hockey-opus-review-nhl.md ist deshalb laut Konzeptreview
  // Abschnitt 4 NICHT baubar). Der "sechste Feldspieler" hier ist der Torwart SELBST: er
  // verlaesst das Tor und spielt mit seinen eigenen (vermutlich feldspielschwachen) Werten
  // weiter, ueber genau dieselbe `zuordneSlots`-Zuteilung wie jeder andere Feldspieler.
  //
  // Reine Zustandsablesung, KEIN rr()-Aufruf: liefert die ZURUECKLIEGENDE Seite (0/1) oder
  // null. `FB().endphase` ist der Torwaechter — ohne dieses Feld (jede Disziplin ausser
  // Hockey) verlaesst die Funktion sofort die erste Zeile, ohne FSTEAM/fsPunkte zu lesen.
  function hockeyEndphaseSeite(){
    const cfg=FB().endphase;
    if(!istHockey()||!cfg||!fsLive)return null;
    const L=LIVE();
    if(!L||fsLive.viertel<L.perioden)return null; // nur im LETZTEN Drittel
    const dauer=L.perioden*L.periodenDauer;
    if(fsT<dauer-dauer*cfg.tEndAnteil)return null;
    for(const seite of [0,1]){
      const rueckstand=fsPunkte[1-seite]-fsPunkte[seite];
      if(rueckstand>=cfg.ruckstandMin&&rueckstand<=cfg.ruckstandMax)return seite;
    }
    return null;
  }
  // FUEHRT DEN WECHSEL AUS — nur beim UEBERGANG. Jeden Tick aufgerufen (billig: eine
  // Handvoll Vergleiche in hockeyEndphaseSeite, kein rr()), aendert aber nur etwas, wenn
  // sich die zurueckliegende Seite gegenueber dem vorigen Tick unterscheidet. Ein Torwart
  // faehrt also GENAU EINMAL zur Bank — und, faellt der Rueckstand wieder aus dem 1-2-Tore-
  // Fenster (Ausgleich oder ein weiteres Gegentor ins leere Tor), GENAU EINMAL zurueck.
  function aktualisiereHockeyEndphase(){
    if(!FB().endphase)return;
    const seite=hockeyEndphaseSeite();
    if(seite===fsLive.hockeyEndphase)return;
    if(fsLive.hockeyEndphase!=null){
      const alt=torwartRoh(fsLive.hockeyEndphase);
      if(alt&&alt.imTor===false){
        alt.imTor=true;
        feedEreignis(fsLive.hockeyEndphase,alt.n+" kommt zurück ins Tor.");
      }
    }
    fsLive.hockeyEndphase=seite;
    if(seite!=null){
      const tw=torwartRoh(seite);
      if(tw&&tw.imTor!==false){
        tw.imTor=false;
        // H4 (Bauplan Abschnitt 5): "im Ticker einmal '... nimmt den Torwart raus' als
        // big" -- bisher lief diese Zeile ohne big-Flag, obwohl es laut Bauplan "der
        // dramatischste Moment [ist], den Hockey jetzt hat". Nur das dritte Argument
        // aendert sich (kein neuer Text, kein neuer Zweig).
        feed(seite,"Torwart raus! "+tw.n+" spielt jetzt als sechster Feldspieler.",true,undefined,"torwartRaus");
        schwebe({x:0,y:0,txt:"TORWART RAUS",life:1.6,crit:true,_spieler:tw.id});
      }
    }
    // Beide Seiten neu aufstellen — dieselbe Bauform wie bei einer Strafe (verhaengeStrafe
    // oben): ein echtes, seltenes Ereignis, keine laufende Neuzuteilung wie bei
    // starteViertelpause (dort gemessen schaedlich, s. Kommentar dort — der Unterschied:
    // DORT folgt gleich danach ohnehin ballUebernehmen(), HIER nicht).
    zuordneSlots(0,liegtZurueck(0)); zuordneSlots(1,liegtZurueck(1)); zuordneDeckung(true);
  }
  // OB `u` GERADE IN DER EIGENEN HAELFTE RIEGELN MUSS ("Klaeren an die Bande statt
  // Konter"): nur die FUEHRENDE Seite, nur waehrend die Endphase laeuft, nur mit dem Puck
  // in der EIGENEN Haelfte. In der gegnerischen Haelfte (z.B. nach einem Abpraller oder
  // einem missglueckten Wechsel des Gegners) gilt die Sperre nicht — ein Spieler, der den
  // Puck schon vorne hat, darf weiter aufs (moeglicherweise leere) gegnerische Tor ziehen;
  // das ist die dramatische Pointe der Endphase, kein Bug.
  function hockeyRiegelKlaert(u){
    if(!istHockey()||!FB().endphase||fsLive.hockeyEndphase==null)return false;
    if(u.side!==1-fsLive.hockeyEndphase)return false; // nur die FUEHRENDE Seite
    return u.side===0 ? u.x<MID : u.x>MID; // eigene Haelfte
  }
  // LOSER PUCK ALS WETTLAUF, NICHT ALS STANDPLATZ (Chris woertlich, 02.09.: "Das muss
  // dann auf jeden fall angepasst und gefixt werden das kann nicht nur positionssache
  // sein").
  //
  // ZUERST DER BEFUND, DER DIE VERMUTUNG WIDERLEGT — und er steht hier, weil sonst der
  // naechste dieselbe Runde noch einmal dreht. Die Vermutung war: der Zweikampf um den
  // losen Puck traegt rund 40 % der Impact-Masse und haengt daran, wer im Moment der
  // Aufloesung schon in GREIF_REICHWEITE steht, also an der Aufstellung. Nachgemessen ist
  // das FALSCH (scripts/miss-losen-puck-quelle.mjs, 40 Spiele je Lauf):
  //
  //   Bezug                                       ZWEITCHANCE   SCHUSS_NAH (= Slot)
  //   alter Stand                                    r 0,943        r 0,626
  //   Slot-Reihenfolge komplett UMGEDREHT             r 0,950        r 0,605
  //
  // Der zweite Lauf ist der entscheidende: dort bekommt der SCHLECHTESTE SCHUSS_NAH den
  // Netfront-Slot und der beste die blaue Linie. Waere der lose Puck Positionssache,
  // muesste die Rangliste kippen. Sie kippt nicht — Greenkraut faellt von 17,5 auf 15,0
  // Pucks je Spiel, Draco (13,5 -> 13,6) und Lava Golem (13,0 -> 13,2) bewegen sich gar
  // nicht, und kein einziger Rang tauscht. Der lose Puck haengt praktisch vollstaendig an
  // ZWEITCHANCE.
  //
  // WAS WIRKLICH KLEMMT, ist damit eine Etage tiefer und gehoert ins Rezept, nicht in
  // diese Mechanik: ZWEITCHANCE ist einer der vier ausdruecklich UNKALIBRIERTEN
  // Platzhalter-Sub-Skills (s. battle-mode.rezepte.js, Hockey-Block), traegt aber allein
  // rund 47 % der Impact-Masse. Lava Golem ist nach Eignung der achtbeste Hockeyspieler
  // des Kaders und hat den HOECHSTEN ZWEITCHANCE-Wert — er landet dadurch auf Impact-Rang
  // 3. Solange ein einzelner Sub-Skill fast die halbe Wertung traegt und die Eignung ihn
  // nur mit einem Elftel gewichtet, KANN die Rangtreue nicht stimmen. Das ist Schritt 4
  // des Hockey-Plans (eigenes Sub-Skill-Set), nicht diese Runde.
  //
  // WARUM DIE UMSTELLUNG TROTZDEM BLEIBT. Sie aendert die Zahl nicht (gemessen), aber sie
  // raeumt drei Sachverhalte auf, die vorher schlicht falsch modelliert waren: der
  // Kandidatenkreis ist jetzt, wer den Puck im Laufzeitfenster ERREICHEN kann statt wer
  // zufaellig danebensteht, ein Gestuerzter laeuft nicht mehr mit, und der Torwart
  // startet keinen Wettlauf quer ueber das Eis. Auf ihr setzen die Puck-Zweikaempfe auf.
  //
  // Die Laufzeit rechnet mit derselben Tempoformel wie die Bewegung selbst (s.
  // bewegeSpielerLive: 230 px/s plus 0,70 je LAUFTEMPO-Punkt ueber 50), inklusive
  // Taumel-Bremse nach einem Bodycheck. Wer frueher da ist, behaelt seinen Vorteil — er
  // geht als exponentiell fallendes Gewicht ein, nicht als Ja/Nein.
  //
  // PUCK_LAUF_FENSTER ist bewusst laenger als die Ringphase (0,40-0,55s): auch wer erst
  // kurz nach der Aufloesung ankaeme, ist im Gerangel noch ein Faktor. TAU unter dem
  // Fenster haelt den Ankunftsvorteil scharf — bei 0,45s Laufweg bleiben 28 % Gewicht.
  const PUCK_LAUF_FENSTER=0.70, PUCK_ANKUNFT_TAU=0.35;
  // Torwart-Bewertung, s. feldspielWert. Alle drei PLATZHALTER, gegen die Rangtreue
  // gemessen: HK_TW_REF ist die gemessene Fangquote unserer Liga, HK_TW_BASIS der
  // gemessene Mittelwert der Feldspieler-Impacts, HK_TW_GSAA_K die Spreizung je Tor
  // ueber oder unter dem Durchschnitt.
  // HK_TW_GSAA_K von 3,0 auf 2,0 (Overseer-Fund): GSAA streut je Spiel mit rund 1,8
  // Toren. Mit Gewicht 3 streute der Torwart-Impact damit um 5,4, waehrend Feldspieler um
  // 3,46 streuen — der Torwart wurde in der Einzelspiel-Rangfolge zum lautesten Posten.
  // 3,46/1,8 = 1,9; 2,0 gleicht die Streuung an, ohne den Mittelwert zu verschieben.
  // HK_TW_BASIS ist der GEMESSENE Mittelwert der Feldspieler-Impacts und muss nach JEDER
  // Aenderung der Wertformel nachgezogen werden — sonst faellt der Torwart aus der
  // Rangfolge, ohne dass sich an ihm etwas geaendert haette. Genau das ist beim Einbau von
  // Steals und Schussvolumen passiert: die Feldspieler stiegen von 3,8 auf 8,5, der Torwart
  // blieb bei 3,8 und rutschte von Rang 5 auf Rang 9.
  // HK_TW_BASIS nachgezogen 8,5 -> 7,0: das Gewicht der gewonnenen Pucks ist von 0,5
  // auf 0,2 gefallen (s. feldspielWert), und damit der gemessene Mittelwert der
  // Feldspieler-Impacts von 9,40 auf 6,98. Genau das verlangt der Kommentar unten —
  // wer die Wertformel anfasst, muss diese Zahl nachrechnen, sonst faellt der Torwart
  // aus der Rangfolge, ohne dass sich an ihm etwas geaendert haette.
  //
  // BEIDE NACHGEZOGEN (Mechanik-Angleichungs-Runde, Schritt 6): checks*0,4 ist raus,
  // Vorlagen sind jetzt A1/A2-gewichtet (assists1*2+assists2*1.5 statt assists*2) und die
  // Fangquote ist durch die Passqualitaets-Kette/den Abpraller-in-die-Ecke von 84,4 % auf
  // 90,7 % gestiegen (miss-hockey-korridor.mjs, 24 Spiele, nach der HK_TOR_SKALA-
  // Nachziehung). HK_TW_REF MUSS dieser eigenen Liga folgen — sonst sieht JEDER Torwart
  // im Schnitt besser aus als er ist (GSAA misst gegen einen zu niedrigen Massstab), genau
  // das hob den gemessenen Torwart-Mittelwert auf 11,77 gegen 7,16 bei den Feldspielern.
  // Mit REF=0,907 pendelt sich GSAA im Mittel wieder um 0 ein; HK_TW_BASIS auf den neu
  // gemessenen Feldspieler-Mittelwert gezogen.
  //
  // BEIDE ERNEUT NACHGEZOGEN (Opus-Review docs/design/hockey-opus-review-nhl.md Abschnitt 2,
  // 04.09.): seit der letzten Nachziehung oben sind mehrere Runden durch die Wertformel
  // gelaufen (u.a. K3 — Tore halb als xG gebucht, s. feldspielWert unten — und die
  // Passqualitaets-/Abpraller-Kette), ohne dass HK_TW_REF/HK_TW_BASIS mitgezogen wurden —
  // genau der Fehlerzustand, vor dem der Kommentar oben warnt. Frisch gemessen
  // (scripts/miss-hockey-torwart-konstanten.mjs, 24 Spiele je Kader):
  //   Einzelkader (SQUAD/OPP):      BASIS 7,85   REF 0,891
  //   Kader-Familie (5 echte Paarungen aus data/generated/kaderfamilie-live-save.json,
  //   die fuer die CI-Schranke massgebliche Zahl, gepoolt ueber alle 1200 Feldspieler-
  //   Zeilen bzw. 8426/1245 saves/gegentore): BASIS 9,13   REF 0,871
  // HK_TW_BASIS auf den gepoolten Kader-Familie-Mittelwert gezogen, HK_TW_REF auf die
  // gepoolte Kader-Familie-Fangquote. HK_TW_GSAA_K unveraendert gelassen (das Review hat ihn
  // nicht als Problem benannt und die Streuungsrechnung des Kommentars oben haengt nicht an
  // REF/BASIS). Wirkung gemessen (miss-alle-disziplinen.mjs, kaderfest, n=24): Hockey alle 12
  // Teilnehmer rho je Spiel 0,618 [0,247] -> 0,669 [0,181], Feldspieler-only BIT-IDENTISCH
  // (0,719 [0,182]) — die gesamte Bewegung sitzt nachweislich in den zwei Torwart-Zeilen,
  // kein neuer rr()-Wurf. Basketball/Football/Gewichtheben ebenfalls bit-identisch
  // gegengeprueft. Bericht: docs/design/hockey-torwart-konstanten-nachgezogen.md.
  const HK_TW_REF=0.871, HK_TW_BASIS=9.13, HK_TW_GSAA_K=2.0;

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Torwart-/Riegel-Zweig am Anfang von entscheideBallaktion() (34-01), Aufruf dort als
  // `if(stehtImTor(u)||hockeyRiegelKlaert(u)){ hockeyKlaeren(u); return; }`. Rumpf unveraendert, das abschliessende
  // return steht im Chassis. Kein rr().
  function hockeyKlaeren(u){
    // DER TORWART SCHIESST NIE. Er spielt den Puck heraus — an den offensten Mitspieler,
    // oder, wenn keiner da ist, an die Bande (Klaeren). Ohne diese Sperre wuerde er die
    // normale Abschluss-Entscheidung durchlaufen und irgendwann auf das GEGNERISCHE Tor
    // schiessen, mitsamt Laufweg dorthin.
    //
    // FUEHRUNGS-RIEGEL IN DER ENDPHASE (Konzeptreview T1): dieselbe Klaer-Aktion, ausgeloest
    // durch eine ZWEITE Bedingung statt der Torwart-Rolle. Gewinnt die FUEHRENDE Mannschaft
    // den Puck in der Endphase in der EIGENEN Haelfte, baut sie keinen Angriff auf, sondern
    // spielt ihn sicher weg — genau das "Point-Spieler tiefer, Klaeren an die Bande statt
    // Konter" aus dem Review. In der GEGNERISCHEN Haelfte gilt diese Sperre NICHT: ein
    // Spieler, der den Puck schon vorne hat (z.B. nach einem Abpraller oder einem
    // gescheiterten Wechsel des Gegners), darf weiter aufs — moeglicherweise leere — Tor
    // ziehen. Das ist bewusst dieselbe Code-Stelle wie der Torwart-Zweig, keine zweite,
    // separat gepflegte Klaer-Logik.
    const mitspieler=FSTEAM[u.side].filter(m=>m!==u);
    const ziel=mitspieler.length&&!hkDsAllein(u)?offensterMitspieler(mitspieler,u):null;   // 34-04: Alleingang aus Frust klaert an die Bande
    if(ziel){ passeAb(u,ziel); return; }
    // Klaeren: der Puck fliegt an die Bande in der eigenen Haelfte und ist wieder frei.
    const k=RINK();
    fsLive.ball.traeger=null; u.hatBall=false; u.lunge=0.4;
    feedRoutine(u.side,u.n+" klärt den Puck an die Bande.");
    fsLive.ball.frei=haltePuckImFeld({x:u.x+(u.side===0?90:-90),
      y:u.y<H/2?k.o+20:k.u-20, vonSeite:u.side});
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der `if(istHockey())`-Block des Rebound-Kampfs aus stepFeldspielLive() (34-03), Aufruf dort als
  // `if(istHockey()){ const w=hockeyPuckWettlauf(f); if(w){ kandidaten=w.kandidaten; ankunft=w.ankunft; } }`. Statt die
  // beiden Locals zu setzen, gibt der Rumpf sie zurueck (null = niemand erreicht den Puck im Fenster: kandidaten
  // bleiben, ankunft null -- wie vorher). Schleife unveraendert, kein rr().
  function hockeyPuckWettlauf(f){
    const ankunft=new Map();
    const erreichbar=[];
    for(const u of [...FSTEAM[0],...FSTEAM[1]]){
      const weg=Math.max(0,dist(u,f)-GREIF_REICHWEITE);
      // DER TORWART LAEUFT DEM PUCK NICHT NACH. Er bleibt nach der alten Regel
      // Kandidat, wenn der Puck ohnehin in seiner Reichweite liegt (der Fall
      // "loser Puck im eigenen Torraum", s. offensterMitspieler) — aber er
      // startet keinen Wettlauf quer ueber das Eis.
      if(!aufDemEis(u))continue;   // von der Strafbank holt niemand einen Puck
      if(stehtImTor(u)){ if(weg<=0){ ankunft.set(u,0); erreichbar.push(u); } continue; }
      // Wer liegt, laeuft nicht: nach einem Bodycheck ist der Gestuerzte fuer
      // HK_STURZ Sekunden raus und taumelt danach mit HK_TAUMEL_TEMPO weiter.
      if(u.down)continue;
      const tempo=(230+(u.LAUFTEMPO-50)*0.70)*(u.taumeltBis>fsT?HK_TAUMEL_TEMPO:1);
      const t=weg/tempo;
      if(t<=PUCK_LAUF_FENSTER){ ankunft.set(u,t); erreichbar.push(u); }
    }
    if(erreichbar.length)return {ankunft,kandidaten:erreichbar};
    return null;
  }

