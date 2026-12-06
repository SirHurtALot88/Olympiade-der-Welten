  function hkWertTeile(u){
    if(!hkR||u.torwart)return null;
    const d=HK_DEF.get(u)||hkDef(u);
    const a=hkR.xaAnteil, s=hkR.xStealAnteil, b=hkR.blockXAnteil;
    // HOCKEY KUERZER (01.12.): unter der Spielzeit-Regel "kurz" eigene Gewichte (`hkK.wert`), sonst Zeichen fuer Zeichen die alten.
    const kw=hkK&&hkK.wert;
    const off=kw
      ?u.punkte*kw.punkte+u.xg*kw.xg+kw.xa*((1-a)*(u.assists1*2+u.assists2*1.5)+a*(d.xa1*2+d.xa2*1.5))+u.feldwuerfe*kw.fw+u.rebounds*kw.reb
      :u.punkte*HK_TOR_GEWICHT.punkte+u.xg*HK_TOR_GEWICHT.xg
      +(1-a)*(u.assists1*2+u.assists2*1.5)+a*(d.xa1*2+d.xa2*1.5)+u.feldwuerfe*0.3+u.rebounds*0.2;
    const def=(1-s)*u.steals*0.5+s*d.xsteal*0.5+(1-b)*u.bloecke*0.5+b*d.xblock*0.5
      +d.xgv*hkR.xgv+((1-s)*u.checks+s*d.xcheck)*hkR.checkWert;
    const minus=u.verluste*0.2+u.strafminuten*0.2;
    return {off,def,minus,xgv:d.xgv,xa:d.xa1+d.xa2,gest:d.gest,linie:d.linie};
  }

  // H5 (Hockey-Opus-Review Abschnitt 3.3/6, 02.10.): das Verhaeltnis in
  // `punkte*1.5+xg*1.5` wurde beim Einbau (K3) nie gegen Alternativen gesweept — nur
  // "ganz statt halb" wurde verglichen (0,649, schlechter). "Ein Sweep ueber das
  // Verhaeltnis (etwa 1,0/2,0 und 2,0/1,0) ist billig, ohne rr()-Risiko und ohne
  // Rezeptberuehrung." Als MUTIERBARE Konstante statt zweier Literale, exakt dasselbe
  // Muster wie MUTATOR_ORGANISCH/MUTATOR_REGEL weiter unten: die Spielkonstante ist fix,
  // `window.__arena.hockeyTorGewicht(r)` darf sie NUR fuer eine Messung umstellen.
  const HK_TOR_GEWICHT_KONSTANTE={punkte:1.5, xg:1.5};
  let HK_TOR_GEWICHT={...HK_TOR_GEWICHT_KONSTANTE};

  // H2 (Hockey-Opus-Review Abschnitt 2.3/6, 02.10.): "Der beste Torwart-Posten der echten
  // Analytik [...] Bauform identisch zu K3: ein Zaehler, eine Zeile, kein neuer rr()."
  // GSAx (erwartete Gegentore laut Schusslage MINUS tatsaechliche Gegentore, s.
  // `tw.xgGegen` in hockeySchussAusgang) ersetzt GSAA (erwartete Gegentore laut
  // LIGA-FANGQUOTE minus tatsaechliche) als Torwart-Posten. Als MESSHEBEL hinter der
  // Spielkonstante "gsaa" (unveraendertes Verhalten), damit die Umstellung erst nach
  // gemessenem Vorzeichen/Groessenordnung (docs/design/hockey-h4-h5-messung-02-10.md)
  // zur neuen Spielkonstante wird, nicht vorher.
  const HK_TORWART_FORMEL_KONSTANTE="gsaa";
  let HK_TORWART_FORMEL=HK_TORWART_FORMEL_KONSTANTE;
  // GSAx braucht eine EIGENE Spreizungskonstante (nicht zwingend 2,0 wie HK_TW_GSAA_K,
  // s. dessen Herleitung oben): GSAx wird aus `technik*HK_TOR_SKALA` je Schuss aufsummiert,
  // GSAA aus der Liga-Fangquote mal Schusszahl — beide in "Toren", aber nicht notwendig
  // mit derselben Streuung je Spiel. Platzhalter 2,0 (wie GSAA), gegen die gemessene
  // Streuung noch zu pruefen (s. Messdokument).
  const HK_TW_GSAX_K_KONSTANTE=2.0;
  let HK_TW_GSAX_K=HK_TW_GSAX_K_KONSTANTE;

  const istHockey=()=>feldspielDisc==="hockey";
  const istFootball=()=>feldspielDisc==="football";
  // GEWICHTHEBEN — ANDERS ALS istHockey()/istFootball(): die Buehne kennt kein eigenes
  // "feldspielDisc"-Aequivalent, ihr Zustand ist `buehneDisc`, das (wie feldspielDisc)
  // nach dem jeweils letzten Buehnen-Match STEHENBLEIBT. `istBuehne(disc)` bestaetigt
  // deshalb zusaetzlich, dass GERADE eine Buehne laeuft — exakt die Vorpruefung, die der
  // Requisiten-Tabellen-Kommentar bei DISZIPLIN_WAFFE (PR 0) fuer denselben Fall verlangt.
  const istHeben=()=>istBuehne(disc)&&buehneDisc==="gewichtheben";
  // SPEED-SCHACH — dieselbe Vorpruefung wie istHeben() direkt oberhalb (istBuehne(disc)
  // bestaetigt, dass GERADE eine Buehne laeuft, nicht nur, dass buehneDisc zufaellig auf
  // "speed-schach" stehengeblieben ist). Fuer die Schachuhr-Requisite (DISZIPLIN_PROP,
  // Ziel 5) unten in zeichneSprite.
  const istSchach=()=>istBuehne(disc)&&buehneDisc==="speed-schach";
  // EISKUNSTLAUF, exakt dasselbe Muster wie istHeben() direkt darueber — gebraucht an der
  // DISZIPLIN_PROP.eiskunstlauf-Aufrufstelle unten (Kufe am Fusspunkt, A3 15->25).
  const istEis=()=>istBuehne(disc)&&buehneDisc==="eiskunstlauf";
  // TENNIS (Feinschliff 14.09.), exakt dasselbe Muster wie istEis()/istHeben() direkt
  // darueber — gebraucht an der DISZIPLIN_PROP.tennis-Aufrufstelle unten (Schlaeger an
  // der Hand). In zeichneTennis() selbst nicht noetig, weil `art.tennis` (BUEHNE_ART.tennis)
  // dort schon exklusiv gated.
  const istTennis=()=>istBuehne(disc)&&buehneDisc==="tennis";
  // FECHTEN (Ziel 10, 16.09.), exakt dasselbe Muster wie istTennis()/istEis() direkt darueber
  // — gebraucht an der DISZIPLIN_PROP.fechten-Aufrufstelle unten (Degen an der Hand). In
  // zeichneFechten() selbst nicht noetig, weil `art.fechten` (BUEHNE_ART.fechten) dort schon
  // exklusiv gated.
  const istFechten=()=>istBuehne(disc)&&buehneDisc==="fechten";
  // I-SPY (PR 3, Buehnenbild/Bewegung/Lupe, docs/design/i-spy-schatzsuche-konzept-21-09.md
  // Abschnitt 5.3), exakt dasselbe Muster wie istFechten()/istTennis() direkt darueber —
  // gebraucht an der DISZIPLIN_PROP["i-spy"]-Aufrufstelle unten (Lupe an der Hand, nur
  // waehrend u.vizPhase==="suchen", s. dort).
  const istIspy=()=>istBuehne(disc)&&buehneDisc==="i-spy";

  // WAS EIN SPIELER WERT WAR — je Disziplin, nicht fuer alle dieselbe Zahl.
  //
  // Bis hierher stand Basketballs Box-Score-Formel an ZWEI Stellen (MOTOREN[fd].wert und
  // die Sonde) und galt fuer jedes Feldspiel. Fuer Hockey ist sie schlicht falsch: ein
  // Check zaehlte darin 1,5, ein Tor 1,0 — ein Check war also anderthalb Tore wert. Jede
  // Sondierung, jede Rangtreue-Messung und jede Punktevergabe haette das mitgeschleppt.
  //
  // Die Hockey-Gewichte sind PLATZHALTER aus der Overseer-Recherche (Abschnitt "Impact"),
  // gegen die Groessenordnung gewaehlt, dass ein Torwart mit rund .870 in einem 3:3 etwa
  // den Beitrag eines Zwei-Tore-Schuetzen hat. Kalibriert wird gegen die Rangtreue, und
  // zwar VOR der naechsten Sondierung — sonst misst die Sondierung die Gewichte dieser
  // Formel statt die der Mechanik.
  function feldspielWert(u,dId){
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): eigener Spielerwert (¼ Treffer-Punkte + ¾ Wurfguete), s. bdWertTeile.
    if(BD&&BD.zahl.has(u))return bdWert(u);
    if(GF&&GF.zahl.has(u))return gfWert(u); // FOOTBALL-GOAL-LINE-STAND (30.11.)
    // FOOTBALL: Spielerwert (Fantasy-Scoring plus NFL-Runde) in feldspielWertFootball() (33-02).
    if((dId||feldspielDisc)==="football")return feldspielWertFootball(u);
    // HOCKEY: Spielerwert (Shootout, Torwart ueber GSAA/GSAx, Feldspieler mit xG und Rollen) in feldspielWertHockey() (34-02).
    if((dId||feldspielDisc)==="hockey")return feldspielWertHockey(u);
    // BASKETBALL: Spielerwert (Feldkoerbe halb als xP, Gravity-Assist, Defense-Regel) in feldspielWertBasketball() (31-05).
    if((dId||feldspielDisc)==="basketball")return feldspielWertBasketball(u);
    return u.punkte+u.assists*1.0+u.rebounds*1.2+(u.steals+u.bloecke)*1.5-u.verluste*0.8;
  }
  // Die Slot-Kennungen, unter denen der Torwart im Aufstellungsbildschirm laeuft. Mehrere,
  // weil der Slot-Generator seine Kennung selbst vergibt und der Motor nicht davon
  // abhaengen darf, welche davon gerade gilt (s. lib/lineups/matchday-slot-roles.ts).
  // Greift keine ECHTE Aufstellung, faellt bestimmeTorwaerter auf den besten PARADE-Wert
  // zurueck.
  const TORWART_SLOTS=new Set(["goaltender","goalie","torwart","netminder","keeper"]);
  // STEHT ER GERADE IM TOR? Zwei getrennte Felder, absichtlich nicht eins (Konzeptreview
  // T1, docs/design/hockey-opus-konzeptreview-26-09.md Abschnitt "T1 — Die Endphase"):
  // `u.torwart` ist die ROLLE/IDENTITAET fuers ganze Spiel — Wertformel (s. feldspielWert,
  // "if(u.torwart)") und Boxscore (Paraden/Gegentore-Spalten) lesen NUR dieses Feld, damit
  // ein in der Endphase gezogener Torwart am Spielende weiter als Torwart abgerechnet wird,
  // mit den Paraden/Gegentoren, die er WAEHREND er im Tor stand, wirklich gehalten hat.
  // `u.imTor` ist der MOMENTANE Zustand: true, solange er tatsaechlich zwischen den Pfosten
  // steht, false in der Endphase, wenn er auf der Bank sitzt und ein Feldspieler an seiner
  // Stelle mitspielt (hier: er selbst, s. aktualisiereHockeyEndphase — es gibt keine Bank
  // mit einem siebten Spieler, s. CLAUDE.md/Konzeptreview Abschnitt 4 zu H3). Jede
  // gameplay-relevante Stelle (Slot-Zuteilung, Deckung, Schussausgang, Bewegung) muss
  // `stehtImTor()` lesen, keine Stelle darf direkt `u.torwart` fuer diese Frage lesen.
  const stehtImTor=(u)=>!!(u.torwart&&u.imTor!==false);
  const torwartVon=(seite)=>FSTEAM[seite]&&FSTEAM[seite].find(u=>stehtImTor(u))||null;
  // ROLLEN-IDENTITAET, UNABHAENGIG VOM MOMENTANEN STATUS — fuer aktualisiereHockeyEndphase,
  // die den urspruenglichen Torwart auch dann wiederfinden muss, wenn er gerade (imTor=false)
  // auf dem Eis als Feldspieler steht. `torwartVon` waere hier falsch: es liefert bei einem
  // gezogenen Torwart bewusst null (leeres Tor, s. Kommentar dort).
  const torwartRoh=(seite)=>FSTEAM[seite]&&FSTEAM[seite].find(u=>u.torwart)||null;
  // GENAU EINER JE SEITE, AB DREI SPIELERN. Chris woertlich: "einer der spieler soll
  // natuerlich einen torwart slot haben und entsprechend im tor stehen! ausser im 2er
  // spiel da gibts nur verteiger und angreifer". Bei zwei Spielern steht das Tor also
  // wirklich leer — das ist die Regel, nicht ein ungeprueter Sonderfall.
  //
  // BUG (hockey-archetypen-probe.md, Abschnitt 4): ohne gesetzte Aufstellung vergibt
  // `slotFuer` (s. bauFeldspiel) den Torwart-Slot per Rundlauf ueber die Kaderreihenfolge
  // — bei Hockeys Slotliste liegt "goaltender" zufaellig an Index 2, der DRITTE Spieler im
  // Array wird also automatisch "Torwart", VOELLIG unabhaengig von PARADE. Diese Zeile
  // griff bisher auch fuer den Rundlauf-Slot, weil `u.slotId` in beiden Faellen gleich
  // aussah. Jetzt zaehlt nur eine ECHTE Manager-Zuweisung (`u.slotGesetzt`, aus
  // `place[]`) — der automatische Ruecfall faellt immer auf die PARADE-Auswahl darunter
  // durch, wie es der Kommentar hier schon immer versprach.
  function bestimmeTorwaerter(){
    for(const team of FSTEAM){
      for(const u of team){u.torwart=false; u.imTor=true;}
      if(team.length<3)continue;
      let gewaehlt=team.find(u=>u.slotGesetzt&&u.slotId&&TORWART_SLOTS.has(u.slotId));
      // HOCKEY KUERZER (05.12.): mit `hkK.twWahlGuete` waehlt der Rundlauf nach der Torwart-Guete (torwartGuete: PARADE und Eignung,
      // dieselbe Groesse, mit der er haelt) statt nach dem rohen PARADE-Teilwert. Ohne die Option Zeichen fuer Zeichen wie bisher.
      const wahl=(u)=>(hkK&&hkK.twWahlGuete&&hkTwAn())?torwartGuete(u):(u.PARADE||0);
      if(!gewaehlt)for(const u of team)if(!gewaehlt||wahl(u)>wahl(gewaehlt))gewaehlt=u;
      if(gewaehlt)gewaehlt.torwart=true;
    }
  }
  // Wo der Torwart hin will: auf die Verbindungslinie zwischen Puck und Tormitte, kurz
  // vor der Linie. Damit steht er immer im Schusswinkel, ohne dass irgendwo eine
  // Winkelformel steht — die Geometrie macht das von selbst.
  function torwartZiel(u){
    const tor={x:korbXVon(1-u.side),y:H/2};
    const puck=fsLive.ball.traeger||fsLive.ball.frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||tor;
    const dx=puck.x-tor.x, dy=puck.y-tor.y, d=Math.hypot(dx,dy)||1;
    return {x:tor.x+dx/d*HK_TW_TIEFE,
            y:Math.max(H/2-HK_TW_SPANNE,Math.min(H/2+HK_TW_SPANNE,tor.y+dy/d*HK_TW_TIEFE*1.6))};
  }
  // BANDE: der Puck geht nicht ins Aus, er prallt ab. Ohne das wirkt das Spiel wie
  // Hallenfussball ohne Waende — und ein Puck, der ueber die Bande verschwindet und
  // woanders wieder auftaucht, waere genau der "Geist", den Chris ausgeschlossen hat.
  function haltePuckImFeld(pos){
    const k=RINK(), rand=14;
    pos.x=Math.max(k.l+rand,Math.min(k.r-rand,pos.x));
    pos.y=Math.max(k.o+rand,Math.min(k.u-rand,pos.y));
    return pos;
  }

