  // ================== PAKET 1 (30.09.): "STARTREIHENFOLGE NACH ERGEBNIS" ==================
  // Fable-Ideen Buehne-AUFTRITT 30.09. (docs/design/fable-ideen-buehne-auftritt-30-09.md,
  // Showcase/Eiskunstlauf/Wettessen -- NICHT zu verwechseln mit dem gleichnamigen Buehne-
  // DUELL-Papier vom selben Tag, dessen eigenes "S-F2" direkt unterhalb steht), Abschnitt 1
  // ("Reihenfolge aus dem Ergebnis, nicht aus der Eignung"): Showcase und Eiskunstlauf
  // sortierten ihre Auftrittsreihenfolge bisher aufsteigend nach der VERSTECKTEN
  // Eignungszahl `eig` -- ein Spoiler (der letzte Startplatz verriet, wer der Beste ist,
  // bevor irgendjemand aufgetreten war) ohne jede Erzaehlung (ein Ueberraschungssieg von
  // Startplatz 3 sah im Bild nicht anders aus als ein erwarteter von Platz 6). E-F1
  // (Eiskunstlauf) loest das, wie es der echte Sport tut: ein kurzer erster Block
  // (Kurzprogramm) legt ein ERGEBNIS vor, und der zweite, laengere Block (Kuer) wird danach
  // aufsteigend GEORDNET -- wer im Kurzprogramm am meisten Eindruck gemacht hat, bekommt den
  // Schlussplatz ("pimp slot"/letzte Kuer-Startgruppe). Showcase hatte hier bis zum 14.10. ein
  // gleichnamiges "S-F1" (Casting und Show) nach demselben Muster -- GESTRICHEN (Chris'
  // Fable-Konzept-Feedback 13.10. Frage E6, Antwort 14.10. "ja", s. Kommentar im
  // `art.showcase`-Zweig weiter unten): Showcase sortiert seine Startreihenfolge seither
  // wieder schlicht aufsteigend nach `eig`, ohne eigenen Ergebnis-Zwischenblock. Die Konstante
  // unten legt nur noch fuer Eiskunstlauf fest, wie viele der `rundenN` Durchgaenge auf den
  // Kurzprogramm-Block entfallen.
  //
  // KLASSE A, PER KONSTRUKTION RANGTREUE-NEUTRAL (Papier, Abschnitt 1, "das laesst sich ohne
  // eine einzige Punktaenderung nachbauen"): `setz()` wenige Zeilen unten rechnet ALLE
  // `rundenN` Durchgaenge eines Teilnehmers sofort und vollstaendig durch, BEVOR irgendetwas
  // von alldem enthuellt wird -- die Reihenfolge, in der `buehneQueue` diese bereits fertigen
  // `runden[]`-Eintraege spaeter freigibt, aendert nichts an WAS gewuerfelt wurde oder WIEVIEL
  // rr() verbraucht wurde, nur WANN es sichtbar wird. Deshalb darf die Blockgrenze unten sogar
  // das ERGEBNIS des ersten Blocks lesen (`runden[0..n-1]`, Zwischenstand), ohne die Messung zu
  // beruehren: `scripts/miss-alle-disziplinen.mjs` ruft `stepBuehne()` direkt und liest
  // `u.summe` -- bit-identisch vorher/nachher (s. PR-Beschreibung).
  const EISKUNSTLAUF_KURZPROGRAMM_N=4; // Elemente 1-4 = Kurzprogramm (ISU), Rest = Kuer

  // F-F2 -- DIE MENSUR, VARIANTE A (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt F-F2, Klasse B): einziger
  // Kalibrierhebel fuer den Mensur-Zustand im `art.fechten`-Zweig unten in bauBuehne() --
  // je Gang verschiebt sich `mensur` um (Rundenpunkt-Differenz dieses Gangs) / diese Zahl,
  // bei |mensur|>=1 faellt ein zusaetzlicher Treffer und `mensur` faellt auf 0 zurueck
  // (die En-garde-Linien, wie real nach jedem Treffer). NACHGEMESSEN (PR-Beschreibung,
  // scripts/miss-fechten-mensur-haeufigkeit.mjs): Kalibrierziel aus dem Dokument ist
  // hoechstens ein bis zwei Bahnende-Treffer je Gefecht im Mittel -- diese Zahl wurde EMPIRISCH
  // auf dieses Ziel hin gesetzt, nicht freihaendig geraten.
  const FECHTEN_MENSUR_SKALA=100;

  // ================== PAKET 3 (01.10.2026): "FECHTEN-FORMAT" ==================
  // Fable-Ideen Buehne-Duell 30.09. (docs/design/fable-ideen-buehne-duell-30-09.md), Abschnitt
  // 3: F-F1 (Die Fechtstaffel) und F-F2 (Die Mensur, Variante A) -- beide dort ausdruecklich
  // als KLASSE B eingestuft ("echte Mechanik-Aenderung, braucht Chris' Zustimmung und eine
  // Messrunde vor dem Merge"), anders als Paket 1 "Regie & Bild" (4881a108, Klasse A). Beide
  // setzen NACH `setz()` an (im Paarungsblock unten bzw. in `spieleBuehneDuell()`), ziehen
  // kein zusaetzliches `rr()` fuer die Formkarten-/Ereignis-Reihenfolge und veraendern
  // `u.summe`/`u.runden[].punkte` nie -- miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs
  // sind damit PER KONSTRUKTION unberuehrt (s. die beiden Kommentare an den jeweiligen
  // Stellen unten). Gemessen werden muessen trotzdem (Projektregel, CLAUDE.md): Spiegel-
  // symmetrie (scripts/miss-arena-buehne-spiegel.mjs), die Mensur-Haeufigkeit (Kalibrierziel
  // 1-2 Bahnende-Treffer je Gefecht) und die Teamsieg-Verteilung der Staffel -- alle drei in
  // der PR-Beschreibung.
  //
  // KEINE KLASSE-T-AENDERUNG: `art.rundenN` (9) und `art.rundenDauer` (60/(9*6*2)) bei
  // BUEHNE_ART.fechten oben bleiben Zeichen fuer Zeichen unveraendert -- diese PR fasst keine
  // einzige Wanduhr-Taktungskonstante an, braucht also keine gesonderte Freigabe ausserhalb
  // der normalen Klasse-B-Messrunde.
  // Variante des zuletzt gebauten Buehnen-Spiels (null ohne Kulissen-Profil) -- reine Anzeige.
  let buehneKulisseId=null;
  // SPIELZEIT-REGEL (30.11.): Zahl der Versuche des Hantel-Duells (rundenN = Reissen + Stossen). Die Schicht (Sandsack) rechnet unberuehrt.
  function spielzeitHebenAnwenden(d,versucheVorgabe){
    const art=BUEHNE_ART[d]; if(d!=="gewichtheben"||!art||!art.heben)return;
    if(art.rundenNAlt==null)art.rundenNAlt=art.rundenN;
    const N=versucheVorgabe!=null?versucheVorgabe:(ghSandsackFlag()>0?3:hebenVersucheAnzahl());
    art.rundenN=2*N;
  }
  // VERLETZUNG ALS MOMENT und FREUND/RIVALE auf der Buehne (23.12.): Plan und Beziehungen je Teilnehmer (WeakMap, keine Felder am Teilnehmer) und die Nachlese des laufenden Spiels.
  let buehnePlan=new WeakMap(), buehneVorfaelle=[], buehneSozListe=[];
  let buehneVmSzene=null, buehneRufSzene=null;   // Anzeige: gerade enthuellter Moment bzw. Ruf (Buehnenzeit t0), beim Enthuellen gesetzt
  const BUEHNE_VM=Object.freeze({halt:2.6, ruf:2.4});
  // Beim Enthuellen: Marke ueber dem Kopf, Meldung im Spielverlauf, die Schau haelt kurz (die Rechnung ist laengst fertig).
  function buehneVmEnthuellen(v,ruf){
    if(v){
      buehneVmSzene={...v, t0:buehneT}; momentVerletzt.add(v.n);
      buehneBlockPauseBis=Math.max(buehneBlockPauseBis,buehneT+BUEHNE_VM.halt);
      feed(v.side,verletzungsSatz(v.n,v.von,v.art,v.name,v.raus),true,undefined,"verletzt",undefined,v.n);
    }
    if(ruf){
      const vor=(n)=>String(n).split(" ")[0], text=sozGrund(ruf.absicht||"angreifen",vor(ruf.a),vor(ruf.b),ruf.w);
      buehneRufSzene={...ruf, text, t0:buehneT};
      feed(ruf.side,sozGrund(ruf.absicht||"angreifen",ruf.a,ruf.b,ruf.w)+".",false);
    }
  }
  const buehneVmAktiv=()=>buehneVmSzene&&buehneT-buehneVmSzene.t0>=0&&buehneT-buehneVmSzene.t0<BUEHNE_VM.halt?buehneVmSzene:null;
  const buehneRufAktiv=()=>buehneRufSzene&&buehneT-buehneRufSzene.t0>=0&&buehneT-buehneRufSzene.t0<BUEHNE_VM.ruf?buehneRufSzene:null;
  function buehneNachlese(){
    const r={}; if(buehneVorfaelle.length)r.verletzungen=buehneVorfaelle.map(v=>({...v}));
    const b=sozNachlese(buehneSozListe); if(b.length)r.begegnungen=b;
    return r;
  }
  function bauBuehne(saat){
    buehnePlan=new WeakMap(); buehneVorfaelle=[]; buehneSozListe=[]; buehneVmSzene=null; buehneRufSzene=null; momentVerletzt.clear(); fechtVmNeu();
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat); buehneT=0; buehneUhrAbzug=0; done=false; TEILNEHMER=[]; buehneZeiger=0; buehneAkt=0;
    buehneGruppenGroesse=1;
    tennisDruckSigmaSetzen();
    // W-F2 ("Menue des Spieltags", Fable-Ideen Buehne-Auftritt Paket 3 (01.10.), Klasse A):
    // EIN Gericht pro Spiel, aus der ROHEN, NOCH UNVERBRAUCHTEN Saat gehasht -- bewusst
    // cypherHash() statt rr(): rr() wuerde den fuer die Wertung verbrauchten Zufallsstrom
    // verschieben (jede Minute je Esser zieht genau einen rr()-Wurf, s. setz()), cypherHash()
    // ist reiner Hash ohne globalen Zustand, exakt das Werkzeug, das diese Datei ueberall
    // sonst fuer "waehlt nur die Variante, nie den Zufall der Wertung" einsetzt (actVon(),
    // showcaseJurySpruch(), eiskunstlaufProgramm() oben). Gilt nur fuer Wettessen; jede
    // andere Disziplin setzt wettessenMenuWahl zurueck auf den Default (Wuerstchen) --
    // defensiv, falls ein Renderer ihn je ausserhalb von art.wettessen lesen sollte.
    wettessenMenuWahl=(buehneDisc==="wettessen")
      ?WETTESSEN_MENU[cypherHash(seed,733)%WETTESSEN_MENU.length]
      :WETTESSEN_MENU[0];
    if(buehneDisc==="wettessen"&&weGerAn())wettessenMenuWahl={n:"Punkte", einheit:"Pkt", skala:1, servFarbe:"#e6432e"};
    floats.length=0; letzterHebenZug=null; letzterHebenLampenZug=null; hebenTeamBannerGezeigt.clear(); letzterGauntletZug=null; letzterGauntletBruch=null; gauntletBoutStartT=null; gauntletAnzeigeRunde=0; gauntletReihen=null; ttGezeigt=null; ttBauteAktiv=false; gauntletHerzPhase=0; schachFokus=0; schachPin=null; schachMiniRects=[]; schachFokusRect=null;
    // PAKET B (06.10.): B2/B3/B4-Zustand mit zurueckgesetzt, sonst ueberlebte er ein
    // naechstes Spiel (gleiches Muster wie hebenTeamBannerGezeigt.clear() direkt davor).
    hebenLetzteAktivNr=null; hebenBauchbindeSeitMs=0; hebenBauchbindeBisMs=0;
    hebenZwischenstandGezeigt.clear(); hebenZwischenstandDuell=null; hebenZwischenstandSeitMs=0; hebenZwischenstandBisMs=0;
    hebenKreideKnallBisT=-Infinity;
    LASTEN_FINALE=null; SANDSACK_WEGC=null; SANDSACK_PAR_FILM=null; SANDSACK_PAR_SZENE=null; SEIL=null;
    tennisFokus=0; fechtenFokus=0; tennisDruck=[];
    duellQueueNacheinander=false; schachRemisPlan=null; schachWellen=null;
    // BUEHNE MEHR INHALT (29.11.): Bloecke der Regel dieses Spiels setzen, Zwischenstand-Pause zuruecksetzen.
    buehneInhaltAnwenden(buehneDisc);
    spielzeitHebenAnwenden(buehneDisc);
    weGerFormatAnwenden();
    buehneBlockGrenzen=null; buehneBlockPauseBis=-Infinity; buehneBlockPauseGedient=null; buehneZwischenstand=null;
    wettessenMauerBannerSeite={0:false,1:false};
    schachMattGehoert=false; schachDsNeu();
    buehneEndeGemeldet=false;
    // BUEHNE/BAHN-DROSSEL NEU AUFSETZEN (s. buehneBahnGrossDrosseln oben) -- derselbe Grund
    // wie beim Kampf-Cooldown: ohne Reset wuerde die letzte Marke eines fruehen Spiels dieser
    // Sitzung das naechste Spiel bis zu BUEHNE_BAHN_GROSS_COOLDOWN_SEK verkuerzt anlaufen
    // lassen. Das Fechten-Sammelbanner (s. fechtPeriodenFlush) gehoert ebenso zu GENAU diesem
    // Spiel -- eine ueberlebende Instanz koennte sonst mitten im naechsten Spiel verspaetet
    // feuern.
    letzterBuehneBahnGrossT=-Infinity;
    if(fechtPeriodenQuietT){ptClear(fechtPeriodenQuietT);fechtPeriodenQuietT=null;}
    if(fechtPeriodenMaxT){ptClear(fechtPeriodenMaxT);fechtPeriodenMaxT=null;}
    fechtPeriodenBuendel=[];
    // `feldspielDisc` NICHT auf einem STALE Wert aus einem fruehen Feldspiel-Match belassen.
    // zeichneHeben() ruft zeichneSprite(...,true) — dieselbe Weiche, die istHockey()/
    // istFootball() (beide lesen `feldspielDisc`, s. dort) fuer Schlaeger-/Ausruestungs-
    // Overlays abfragen. Ohne diese Zeile wuerde ein Heber, der NACH einem Hockey- oder
    // Football-Match (ohne Neuladen der Seite) antritt, faelschlich mit Hockeyschlaeger
    // bzw. Football-Ausruestung gezeichnet, weil `feldspielDisc` beim Verlassen eines
    // Feldspiel-Matches nie zurueckgesetzt wird (nur `bauFeldspiel()` schreibt es, s. dort).
    // Leerer String traegt bei keinem der beiden Checks je zu, unabhaengig davon, was vorher
    // lief — betrifft ausschliesslich, WELCHE Ausruestung zeichneSprite() zeichnet, nichts
    // an der Heben-Mechanik selbst.
    feldspielDisc="";
    const art=BB(), n=art.jeSeite, R=(matrixStandJetzt==="max30"&&art.rezeptMax30)||((matrixStandJetzt==="tdm-power"||matrixStandJetzt==="max30")&&art.rezeptTdmPower)||(matrixStandJetzt!=="alt"&&art.rezeptSpeedTdm)||art.rezept;
    // OBERFLAECHEN-EFFEKT (08.11., s. KULISSEN_PROFILE): die Variante dieses Spiels. null fuer
    // jede Disziplin ohne Profil -- dann laeuft setz() unten bit-identisch zu vorher.
    const kulisseId=kulisseSpielId(buehneDisc,saat);
    buehneKulisseId=kulisseId;
    const slotListe=slotsVon(buehneDisc);
    const gesetzt=inDisc(buehneDisc);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[buehneDisc]||0)-(a.d[buehneDisc]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO WIE DIE HEIMSEITE — sonst macht dieses
    // Rohr die beiden Seiten ungleich (Opus-Review auf PR #818, docs/BATTLE_ARENA_UEBERGABE.md
    // Fehler #1, hier nie geschlossen): vorher immer `OPP.slice(0,n)`, unabhaengig von der
    // tatsaechlich gesetzten Aufstellung. Zeichen fuer Zeichen wie bauFeldspiel.
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===buehneDisc);
    const gegner=(gastGesetzt.length?gastGesetzt:gastRueckfallReihe(buehneDisc)).slice(0,n);
    const slotFuer=(p,i)=>(place[p.n]&&place[p.n].d===buehneDisc)?place[p.n].slot
                          :((slotListe[i%Math.max(1,slotListe.length)]||{}).id||null);
    // NACH SLOT GEORDNET, NICHT NACH KADERLISTE (Chris, 08.11.): `mine`/`gegner` stehen in
    // SQUAD-Reihenfolge (`inDisc()` filtert nur, sortiert nicht nach dem GESETZTEN Slot) --
    // fuer `art.duell` (Speed-Schach/Tennis/Fechten) entscheidet aber, welches Brett i auf
    // beiden Seiten denselben Slot zusammenbringt (Serve gegen Serve, nicht Serve gegen
    // Tiebreak, nur weil beide zufaellig an Kaderlistenplatz i stehen). Ausdruecklich NICHT
    // hier in `mine`/`gegner` selbst umsortiert -- die speisen `setz()`/`slotFuer(p,idx)`
    // weiter unten, und fuer die ERSATZ-Bank (keine echte Aufstellung, `place[p.n]` leer)
    // IST `idx` der einzige Slot-Anker; eine Vorab-Umsortierung waere dort zirkulaer. Nur
    // die drei Stellen, die Bretter wirklich PAAREN (unten im `art.duell`-Block, im
    // Tennis-Doppel-Paket und in der Fechtstaffel-Warteschlange), lesen stattdessen diese
    // beiden Kopien. Fuer die Ersatzbank (bereits nach Diszi-Wert sortiert, kein echter Slot)
    // ist `slotFuer` von Anfang an index-basiert -- der Sort hier ist dort ein No-Op.
    const slotRang=(s)=>{const pos=slotListe.findIndex(x=>x.id===s);return pos>=0?pos:slotListe.length;};
    // BESTER GEGEN BESTEN (29.12.): traegt die Aufstellung einen Duell-Rang (`paar`, nur Fechten/Tennis/Schach unter der Regel), paart er statt des Slots.
    const paarRang=(p,i)=>(place[p.n]&&place[p.n].d===buehneDisc&&place[p.n].paar!=null)?place[p.n].paar:slotRang(slotFuer(p,i));
    const nachSlotgeordnet=(arr)=>arr.map((p,i)=>({p,r:paarRang(p,i)})).sort((x,y)=>x.r-y.r).map(x=>x.p);
    const mineGeordnet=nachSlotgeordnet(mine), gegnerGeordnet=nachSlotgeordnet(gegner);
    let id=0;
    // BEIDE SEITEN GLEICH BAUEN — derselbe Fehler wie im Feldspiel vor seiner Korrektur:
    // `istGegner` schaltete Slot-Aufschlag und Stufenwert fuer die Gastseite komplett ab.
    // Spiegeltest (identischer Kader gegen sich selbst, scripts/miss-arena-buehne-spiegel.mjs
    // 120): VORHER war die GASTSEITE im Vorteil (Heim:Gast-Siege Showcase 36:84, Speed-Schach
    // Rohwertabweichung -10,5 %) — nicht die Heimseite, wie eine fruehere Fassung dieses
    // Kommentars faelschlich behauptete. NACHHER: Showcase 58:60, Speed-Schach +3,0 %. Gewichtheben
    // bleibt wegen eines separaten, hier NICHT behobenen Fehlers in hebeUebung() (Reihenfolge im
    // dritten Versuch, s. PR #825) leicht gastlastig.
    // `place` enthaelt beide Aufstellungen, `slotFuer` wirkt also laengst auf beiden
    // Seiten — kein `istGegner`-Sonderfall mehr noetig.
    const setz=(p,seite,idx)=>{
      const sl=slotFuer(p,idx);
      const engP=sl?slotAufschlag(p,sl,buehneDisc):0;
      const breitP=breitPunkteVon(p,buehneDisc);
      let attr=mitAufschlag(gehoben(p),engP,betroffeneAttribute(sl,buehneDisc,true),buehneDisc);
      attr=mitAufschlag(attr,breitP,betroffeneAttribute(sl,buehneDisc,false),buehneDisc);
      const R2={}; for(const k in R)R2[k]=Math.round(mische({a:attr},R[k]));
      // OBERFLAECHEN-EFFEKT: OW (gedeckelt) additiv auf jeden Sub-Skill -- gleichwertig zu
      // "alle Attribute um OW heben", verschiebt die wirksamen Anteile also um genau K. Ohne
      // Kulissen-Profil ist ow===null und R2 bleibt unangetastet (bit-identisch).
      const ow=kulisseId?kulisseOW(gehoben(p),buehneDisc,kulisseId):null;
      if(ow!=null)for(const k in R2)R2[k]=Math.max(1,Math.min(99,R2[k]+ow));
      // BESTECHUNG (20-07): Punktrichter in Showcase und Eiskunstlauf, hoechstens 3 % auf die Leistung.
      if(BESTECH_NOTE.has(buehneDisc)&&bestechFaelle().some(f=>f.a==="wirkt"&&f.n===p.n))for(const k in R2)R2[k]=Math.min(99,R2[k]*BESTECH.note);
      // Q3 (Broadcast-Optik-Dokument 27-09, Abschnitt 3, "Spieler-Kamera"): reines
      // Anzeige-Metadatenfeld fuer die Bauchbinde -- der zugewiesene Slot ist bereits
      // vorab bekannt (steht schon in der Aufstellung, bevor der Kampf beginnt) und
      // fliesst hier nur als LESBARER Name statt als Id in TEILNEHMER, nirgends in
      // wert()/rr()/eig/R2 oben.
      const slotLabel=sl?((slotsVon(buehneDisc).find(s=>s.id===sl)||{}).label||null):null;
      const vmPlan=verletzungsPlan(p,buehneDisc);
      const L={id:id++,n:p.n,side:seite,seite,vx:0,vy:0,down:false,lunge:0,
        groesse:p.groesse??null, attr, vizSlotLabel:slotLabel,
        // DIESELBE LUECKE WIE IM FELDSPIEL, hier nie geschlossen (Chris' Fund vom
        // 25.08., s. bauSpieler und aufschluesselung): `p.d` haelt nur "tdm" und "spurt"
        // vorberechnet. Fuer JEDE Buehnen-Disziplin fiel der Basiswert deshalb auf 0
        // zurueck, und `eig` bestand nur noch aus den kleinen Slot- und Formzuschlaegen —
        // nachgemessen Werte zwischen -4,6 und +8,0 statt eines echten Fertigkeitswerts.
        // Damit war die Rangtreue aller sieben Buehnen-Disziplinen gar nicht messbar: die
        // Sonde haette Zufallszahlen gegen Kilogramm korreliert.
        //
        // gewichtet(p.a, BASIS_JE_DISC[...]) ist dieselbe Formel, mit der p.d.tdm
        // ueberhaupt erst entstanden ist — hier live nachgerechnet statt vorgebacken,
        // Zeichen fuer Zeichen wie im Feldspiel. Das VERHALTEN der sechs anderen
        // Buehnen-Disziplinen aendert sich dadurch nicht: ihre Durchgangspunkte rechnen
        // aus den Sub-Skills (R2), nicht aus `eig`.
        eig:(p.d[buehneDisc]!=null?p.d[buehneDisc]:gewichtet(p.a,BASIS_JE_DISC[buehneDisc]||{}))
            +engP+breitP,mutatorTreffer:mutatorTreffer(p),...R2,
        runden:[], summe:0, aktuell:-1};
      // Nur mit Kulissen-Profil: die Variante, OW und die Varianten-Eignung (Transparenz-Probe,
      // Konzept Abschnitt 7: rho gegen eig+OW). `eig` selbst bleibt die Matrix-Eignung.
      if(ow!=null){ L.kulisse=kulisseId; L.kulisseOW=ow; L.eigKulisse=L.eig+ow; }
      // ALLE DURCHGAENGE SOFORT DURCHRECHNEN, dann ueber die Zeit ENTHUeLLEN. Das haelt
      // die Logik einfach — kein "wer ist als naechstes dran" ueber mehrere Frames — und
      // ist ehrlich: die Formkarte und der Disziplinwert stehen fest, bevor der Auftritt
      // beginnt, genau wie beim Kampf.
      // GEWICHTHEBEN GEHT HIER NICHT DURCH. Sein Ergebnis entsteht paarweise (der Heber
      // reagiert auf den Stand seines Duells) und laesst sich deshalb nicht je Teilnehmer
      // fuer sich ausrechnen — baueHebenDuelle() macht das unten, nachdem beide Seiten
      // stehen. Fuer die sechs anderen Buehnen-Disziplinen aendert sich hier nichts.
      if(vmPlan||p.bz)buehnePlan.set(L,{vm:vmPlan,bz:p.bz,fertig:false});
      if(art.heben){ TEILNEHMER.push(L); return; }
      // SCHATZSUCHE (I-Spy, PR 1) GEHT HIER EBENFALLS NICHT DURCH, aus demselben Grund wie
      // Heben direkt darueber: die zwoelf Fundorte sind EIN geteilter, veraenderlicher
      // Zustand ueber alle zwoelf Teilnehmer beider Seiten (Fortschritt nach Fehlversuch
      // wirkt seitenneutral, 1.4) — `baueSchatzsuche()` (vor stepBuehne()) rechnet das,
      // NACHDEM beide Seiten stehen. Anders als Heben KEHRT dieser Zweig aber NICHT
      // zurueck (s. Aufrufstelle unten) — der generische REIHENFOLGE-Warteschlangenbau ganz
      // am Ende dieser Funktion gilt fuer I-Spy unveraendert.
      if(art.schatzsuche){ TEILNEHMER.push(L); return; }
      // GAUNTLET (Breaking, 22.09.) GEHT HIER EBENFALLS NICHT DURCH, aus demselben Grund wie
      // Heben zwei Zeilen oben: das Ergebnis entsteht paarweise (wie viele eigene Zuege ein
      // Teilnehmer bekommt, haengt davon ab, wie lange er im Ring uebersteht) und laesst sich
      // deshalb nicht je Teilnehmer fuer sich vorausrechnen. baueGauntlet() (s.u.) rechnet das,
      // NACHDEM beide Seiten stehen -- L traegt zu diesem Zeitpunkt schon alle Sub-Skills
      // (GRUNDLAGE/TECHNIK/... aus R2 oben), baueGauntlet() liest sie unveraendert.
      if(art.gauntlet){ TEILNEHMER.push(L); return; }
      // TREFFERSTAND (s. grosser Kommentar bei BUEHNE_ART.fechten oben, Option 2): reines
      // additives Anzeigefeld nach dem u.kuehneVersuche-Muster, nur fuer Fechten befuellt
      // (art.fechten) — die fuenf verbleibenden Geschwister-Buehnen, die diesen generischen
      // Zweig noch durchlaufen (Schach/Tennis/Wettessen/Showcase/Eiskunstlauf/Breaking; I-Spy
      // seit PR 1 nicht mehr, s. `art.schatzsuche` oben), bleiben ohne dieses Feld, weil es
      // fuer sie nirgends gelesen wird.
      if(art.fechten)L.treffer=0;
      // ACT-ABLEITUNG (PR S0, Talentshow-Konzept Abschnitt 3.2): actVon() braucht Klasse/
      // Rasse/Unterklassen/Traits/Attribute, die `p` traegt, `L` (der TEILNEHMER) bisher
      // aber nicht -- genau dasselbe u.treffer-Muster direkt darueber, nur fuer Showcase.
      // Reines Durchreichen bereits vorhandener Adapter-Felder, kein neues Persistenz-Feld,
      // keine Adapter-Aenderung. Nur fuer Showcase befuellt, die sechs Geschwister-Buehnen
      // lesen diese Felder nirgends.
      if(art.showcase){L.c=p.c;L.r=p.r;L.sub=p.sub;L.tp=p.tp;L.tn=p.tn;L.a=p.a;}
      // WETTESSEN-MAUER (K1/K2, s. WETTESSEN_* oben): eigener Minutenrechner mit genau einem
      // rr() je Minute wie die generische Schleife darunter — ersetzt sie NUR fuer Wettessen
      // und NUR bei gesetztem Flag. Ohne Flag laeuft Wettessen unveraendert unten durch.
      if(art.mauer&&BUEHNE_FLAGS.wettessenMauer>=1){
        wettessenMauerSetz(L,p,seite,art);
        if(weGerAn())weGerWuerfeln(L,art);
        TEILNEHMER.push(L); return;
      }
      // SPEED-SCHACH-UHR (Stufe 1/2, s. BUEHNE_FLAGS/SCHACH_* oben): nur bei gesetztem Flag
      // betreten. TEMPO entsteht aus demselben `attr` (Slot-/Form-/Mutator-Zuschlag inklusive)
      // und derselben `mische()`-Formel wie jeder Rezept-Sub-Skill in R2 oben — es ist nur
      // KEIN Rezept-Eintrag, damit das Rezept (und alles, was es liest) unberuehrt bleibt.
      const schachUhr=!!art.schach&&BUEHNE_FLAGS.speedSchachUhr>=1;
      const schachAnsage=schachUhr&&BUEHNE_FLAGS.speedSchachUhr>=2;
      let uhr=SCHACH_UHR_START;
      // BUEHNE MEHR INHALT (29.11.): je Block (Runde/Gang/Partie) laeuft dasselbe wie bisher im Einzelblock -- Ermuedung,
      // Uhr, Blaettchen und Ansage-Planung block-lokal. Bei einem Block ist NB=rundenN und rl=ri (bit-gleich).
      const NB=bnBlockN(art);
      // Blaettchen der LAUFENDEN Partie (bei einem Block = L.geflaggt/L.flaggZug wie bisher).
      let partieGeflaggt=false, partieFlaggZug=null;
      if(schachUhr){
        L.TEMPO=Math.round(mische({a:attr},SCHACH_TEMPO_REZEPT));
        L.geflaggt=false; L.flaggZug=null; L.zeitnotZug=null;
        if(bnBloecke(art)>1)L.flaggJePartie=new Array(bnBloecke(art)).fill(null);
        if(schachAnsage){
          const vorgabe=buehneHaltungVon(p,seite,SCHACH_ANSAGEN);
          L.ansage=vorgabe||schachKiAnsage(L,NB);
          L.ansageQuelle=vorgabe?"vorgabe":"ki";
        }
      }
      const fvm=art.fechten&&vmPlan?fechtVmBau(L,vmPlan,art,R2):null;   // 44-12: ohne Plan null
      for(let ri=0;ri<art.rundenN;ri++){
        const rl=bnLokal(art,ri);
        const LG=fvm&&ri>=fvm.k?fvm.schwach:L;
        if(schachUhr&&rl===0&&ri>0){ uhr=SCHACH_UHR_START; partieGeflaggt=false; partieFlaggZug=null; }
        const ermued=1-Math.max(0,(60-LG.AUSDAUER))*0.0035*(rl/Math.max(1,NB-1));
        const basis=(20+LG.GRUNDLAGE*0.7)*Math.max(0.4,ermued);
        // WAGNIS wirkt jetzt in BEIDE Richtungen, s. BUEHNE_WAGNIS_RISIKO/_ERTRAG oben.
        // STUFE 2: Ansage und Zeitnot verschieben die Erfolgschance (gedeckelt wie ueberall auf
        // 0,05-0,94). Ohne Flag ist `erfolg` exakt buehneErfolgschance(L) wie bisher.
        const zeitnot=schachUhr&&uhr<SCHACH_ZEITNOT_S;
        if(zeitnot&&L.zeitnotZug==null)L.zeitnotZug=ri;
        const erfolg=schachAnsage
          ?Math.max(0.05,Math.min(0.94,schachAnsageErfolg(L,L.ansage)
            -(zeitnot?SCHACH_ZEITNOT_ABZUG*(1-L.NERVEN/100)*SCHACH_ZEITNOT_SKALA:0)))
          :buehneErfolgschance(LG);
        let punkte, ereignis, knapp=false;
        // GENAU EIN rr()-AUFRUF, WIE VORHER (E0, Buehne-Auftritt-Konzeptreview 26.09.,
        // Abschnitt 2.4): der ohnehin gezogene Wert wird nur ZUSAETZLICH in `wurf` gehalten,
        // damit ein Fehlschlag danach beschriftet werden kann, wie knapp er daneben lag.
        // Erfolgschance, Punkte und rr()-Verbrauch bleiben bit-identisch zu vorher -- `knapp`
        // ist ein reines Anzeige-Feld (s. KUER_KNAPP_ANTEIL oben), das ausserhalb des
        // Eiskunstlauf-Feed-Zweigs unten (BB().duett) nirgends gelesen wird. Seit dem
        // WAGNIS-Trade-off (26.09., s. BUEHNE_WAGNIS_RISIKO/_ERTRAG oben) nutzt auch `erfolg`
        // selbst denselben `wurf` -- ein Fehlschlag bleibt "knapp", wie nah `wurf` an der jetzt
        // WAGNIS-abhaengigen Erfolgschance lag.
        const wurf=rr();
        if(wurf<erfolg){
          punkte=basis+LG.SPITZENMOMENT*0.35*buehneWagnisFaktor(LG);
          ereignis=art.erfolgWort;
        } else {
          punkte=basis*art.failAbzug;
          ereignis=art.failWort;
          knapp=(wurf-erfolg)<(1-erfolg)*KUER_KNAPP_ANTEIL;
        }
        // STREUUNG (nur Disziplinen mit art.wurfStreuung, heute Tennis; 07.12., docs/design/tennis-rho-sym-07-12.md): der schon
        // gezogene Wurf wird um den Erwartungswert dieses Durchgangs gestaucht -- Erwartung (und damit jedes Kanalgewicht, Pp)
        // bleibt gleich, nur der Zufallsanteil schrumpft auf art.wurfStreuung. Kein zusaetzlicher rr(). Ohne Feld bitgleich.
        // NUR UNTER DAUER-REGEL "neu2" (buehneWurfStreuung(), Muster ispyKnackSetzen()): "alt"/"neu" -- und damit EIN-MASS-ALT,
        // WERTUNGSMODUS-ANDERS, DAUER-ALT und alle so gestempelten Saisons -- rechnen Zeichen fuer Zeichen wie vor dem 07.12.
        const wurfStreuung=buehneWurfStreuung(art);
        if(wurfStreuung!=null){
          const erw=erfolg*(basis+L.SPITZENMOMENT*0.35*buehneWagnisFaktor(L))+(1-erfolg)*basis*art.failAbzug;
          punkte=erw+wurfStreuung*(punkte-erw);
        }
        punkte=Math.max(0,Math.round(punkte+L.PUBLIKUM*0.12));
        // FECHTEN (44-12): ausgeschieden heisst kein Treffer und keine Punkte mehr (der rr()-Verbrauch oben bleibt).
        const fvmAus=!!fvm&&fvm.raus&&ri>=fvm.k; if(fvmAus){ punkte=0; ereignis=art.failWort; knapp=false; }
        // SPEED-SCHACH-UHR: die Zugzeit haengt am Ausgang DIESES Zuges (stark/schwach) — der
        // schon gezogene `wurf`, kein zweiter rr(). Stufe 1 schreibt nur die Uhr mit; erst
        // Stufe 2 nimmt allen Zuegen NACH dem, in dem das Blaettchen fiel, die Punkte.
        // Der rr()-Verbrauch bleibt auch nach dem Fallen bei genau einem je Zug, damit der
        // Zufallsstrom aller folgenden Teilnehmer unverschoben bleibt.
        let schachZusatz=null;
        if(schachUhr){
          if(!partieGeflaggt){
            uhr-=schachZugZeit(L,wurf<erfolg,schachAnsage?L.ansage:"normal");
            if(uhr<=0){
              uhr=0; partieGeflaggt=true; partieFlaggZug=ri;
              if(!L.geflaggt){ L.geflaggt=true; L.flaggZug=ri; }
              if(L.flaggJePartie)L.flaggJePartie[bnBlockVon(art,ri)]=ri;
            }
          }
          if(schachAnsage&&partieGeflaggt&&partieFlaggZug<ri)punkte=0;
          schachZusatz={uhr:Math.round(uhr*10)/10, zeitnot, flagg:partieFlaggZug===ri};
        }
        // T-F1a -- GESPEICHERTER ERFOLGSABSTAND (Fable-Ideen Buehne-Duell 30.09., Abschnitt
        // T-F1: "der gespeicherte Wurfabstand (erfolg - wurf) ... er muesste nur als Zahl
        // auf dem Rundeneintrag mitgefuehrt werden, ein `viz`-artiges Feld nach dem
        // `knapp`-Muster"). NUR fuer Tennis befuellt (art.tennis), exakt das `knapp`-Muster
        // direkt daneben: derselbe bereits gezogene `wurf` wird nur zusaetzlich gehalten,
        // kein zweiter rr()-Aufruf, kein Einfluss auf `punkte`/`erfolg`/`wert()`. Dient
        // ausschliesslich dem seltenen Gleichstand-Fall im Nullsummen-Punkt-Vergleich unten
        // (`art.duell`-Paarungsblock) -- je groesser `marge`, desto klarer war dieser
        // Ballwechsel fuer diese Seite entschieden, ohne dass dafuer ein zweiter Wurf noetig
        // waere.
        const marge=art.tennis?erfolg-wurf:undefined;
        L.runden.push(art.tennis?{punkte,ereignis,knapp,marge}
          :schachZusatz?{punkte,ereignis,knapp,...schachZusatz}:{punkte,ereignis,knapp});
        if(fvmAus)fechtVmAusGang.add(L.runden[L.runden.length-1]);
      }
      TEILNEHMER.push(L);
    };
    mine.forEach((p,i)=>setz(p,0,i));
    gegner.forEach((o,i)=>setz(o,1,i));

    // DUELL-VARIANTE (Speed-Schach, I-Spy) — Fables Rat: kein eigener fuenfter Motor,
    // sondern Buehne mit zwei Aenderungen. Erstens Paarung statt Einzelauftritt: Brett i
    // ist mein Teilnehmer i gegen den Gegner i, wie bei einem Schach-Mannschaftskampf mit
    // mehreren Brettern statt einem einzigen Spiel. Zweitens eine VORTEILS-ANZEIGE statt
    // Jury-Punkten: was die eine Seite pro Durchgang gewinnt, verliert die andere — die
    // Punkteformel bleibt exakt dieselbe wie bei jeder anderen Buehnen-Disziplin, nur die
    // Auswertung ist jetzt relativ zueinander statt absolut fuer sich.
    // SANDSACK-FINALE (Paket 1, 03.10.): rein additiv NACH baueHebenDuelle() — der Zweikampf
    // steht da bereits bit-fertig (u.summe/u.zweikampf/u.runden/u.duellGewonnen/buehneQueue sind
    // bereits geschrieben). `saat` ist hier noch der ROHE, unmutierte Aufrufwert von bauBuehne(),
    // nicht die mutierte globale `seed` -- die Falle-17-Ziehungen des Finales (s. dort) brauchen
    // nur IRGENDEINEN von der Hantel unabhaengigen, aber reproduzierbaren Ursprung, und der rohe
    // Aufrufwert ist der klarste.
    // TODO(Sandsack-Finale, Task #60): baueSandsackFinale() ist bis zur Kalibrierrunde
    // (Pp<=25/Validitaet>=0,80) bewusst folgenlos fuer `seiten` -- s. Gate-Kommentar bei
    // `const seiten=` in spieleBuehneHeben().
    // WEG C (BUEHNE_FLAGS.gewichthebenSandsack>=1, Stufe 2): drei Sandsack-Laeufe ERSETZEN die
    // sechs Hantel-Duelle (und damit auch das additive Paket-1-Finale, das nach den Duellen
    // liefe). Bei Flag 0 (Standard) bleibt die Zeile darunter exakt wie vorher.
    // 2..5: Weg C im Sechser-Bild, reine MESSVARIANTE (docs/design/gewichtheben-sandsack-wegc-
    // 6v6-vergleich-05-10.md), s. baueSandsack6v6(). 0 und 1 laufen unveraendert.
    // 6/7: Weg C PARALLEL (alle sechs gleichzeitig an drei Stationen), reine MESSVARIANTE
    // (docs/design/gewichtheben-sandsack-wegc-parallel-stationen-05-10.md), s. baueSandsackParallel().
    // DIE SCHICHT (29.11.): Aufstellungs-Slot je Spieler fuer die Solo-Duelle (Slot i gegen Slot i), nur im Schicht-Format.
    if(art.heben&&ghSandsackFlag()===10)[mineGeordnet,gegnerGeordnet].forEach((arr,side)=>arr.forEach((p,i)=>{ const t=TEILNEHMER.find(x=>x.side===side&&x.n===p.n); if(t)t.schichtSlot=i; }));
    if(art.heben&&ghSeilGewaehlt()){ baueSeil(art,mine,gegner); return; }
    if(art.heben&&ghSandsackFlag()>=6){ baueSandsackParallel(art,mine,gegner,saat); return; }
    if(art.heben&&ghSandsackFlag()>=2){ baueSandsack6v6(art,mine,gegner,saat); return; }
    if(art.heben&&ghSandsackFlag()>=1){ baueSandsackWegC(art,mine,gegner,saat); return; }
    // baueHebenDuelle() PAART SELBST SCHON "UEBER DEN SLOT" (s. Kommentar dort) -- das setzt
    // aber voraus, dass Index i wirklich Rolle i ist, und genau das stimmte bisher nicht
    // (dieselbe Kaderlisten-statt-Slot-Luecke wie im `art.duell`-Block oben): `mineGeordnet`/
    // `gegnerGeordnet` lösen das ein. `baueSandsackFinale` bleibt bei `mine`/`gegner` -- sie
    // paart keine Einzelduelle, sondern verteilt Stationen INNERHALB einer Teamseite
    // (`sandsackZuteilung`), unberuehrt von dieser Korrektur.
    if(art.heben){ baueHebenDuelle(art,mineGeordnet,gegnerGeordnet); baueSandsackFinale(art,mine,gegner,saat); return; }
    // GAUNTLET (Breaking) -- eigener Rueckkehrpunkt wie Heben direkt darueber: baueGauntlet()
    // fuellt runden[]/summe/hp/raus fuer jeden Teilnehmer und baut die eigene buehneQueue
    // selbst (chronologische Kampf-Reihenfolge statt der generischen REIHENFOLGE ganz unten,
    // die fuer unabhaengige Einzelauftritte gedacht ist).
    // baueGauntlet() haelt die Kettenreihenfolge fuer Chris' Slot-6-Anker-Dramaturgie
    // (s. Kommentar dort) fuer bereits slot-echt -- dieselbe falsche Annahme wie beim
    // `art.duell`-Block oben. `mineGeordnet`/`gegnerGeordnet` lösen das ein.
    if(art.gauntlet){ if(ttAn())baueTagTeam(art,mineGeordnet,gegnerGeordnet); else{ ttBauteAktiv=false; baueGauntlet(art,mineGeordnet,gegnerGeordnet); } return; }
    // SCHATZSUCHE (I-Spy) — KEIN `return`: anders als Heben braucht I-Spy weder `.vorteil`
    // noch eine Brett-Paarung, nur befuellte `runden[]` je Teilnehmer. baueSchatzsuche()
    // (Definition vor stepBuehne()) schreibt sie direkt auf die schon in TEILNEHMER
    // stehenden Objekte; die generische REIHENFOLGE-Warteschlange ganz am Ende dieser
    // Funktion baut die Enthuellungsreihenfolge daraus wie fuer jede andere Auftritt-Buehne.
    if(art.schatzsuche){ baueSchatzsuche(art,mine,gegner); }
    if(art.duell){
      // UNTERZAHL-FIX (Produktivierungswelle 1, 06.09.): NICHT die aeussere `n`
      // (=art.jeSeite, eine feste Motor-Konstante, s. Kopfkommentar oben) als Brett-Zahl
      // verwenden -- die zaehlt IMMER bis 6, unabhaengig davon, wieviele Spieler diese
      // Seite tatsaechlich in diesem Duell stellt (`gesetzt.length` kann kleiner sein,
      // z.B. bei einer gewuerfelten Feldgroesse < 6 oder echter Unterzahl). `mine[i]`
      // waere sonst `undefined`, sobald weniger als sechs Spieler gesetzt sind --
      // nachgemessen beim ersten Arena-Testlauf mit `feldgroesse=2`
      // (docs/design/speed-schach-showcase-produktivierung.md). GENAU DASSELBE Muster wie
      // `baueHebenDuelle()` direkt darueber, die aus demselben Grund ihre EIGENE lokale
      // `n=Math.min(mine.length,gegner.length)` bildet, statt die aeussere `n` zu lesen --
      // diese Zeile fehlte hier bisher, weil die Duell-Variante (anders als Heben) inline
      // in bauBuehne() steht statt in einer eigenen Funktion.
      const duellBretter=Math.min(mine.length,gegner.length);
      // Brett i paart jetzt denselben Slot-Rang auf beiden Seiten (`mineGeordnet`/
      // `gegnerGeordnet`, s. Kommentar bei ihrer Definition oben) statt der i-ten Position
      // in der Kaderliste.
      // SCHACH (28.12.): Nerven und Stoerer VOR der Brettauswertung, ihre Kosten stehen dann in den Durchgaengen (46-20).
      if(art.schach)schachDsRechnen(art,Array.from({length:duellBretter},(_,i)=>[TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[i].n),TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[i].n)]).filter(p=>p[0]&&p[1]));
      for(let i=0;i<duellBretter;i++){
        const a=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[i].n);
        const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[i].n);
        if(!a||!b)continue;
        let lauf=0; const verlauf=[];
        for(let r=0;r<art.rundenN;r++){
          lauf += (a.runden[r]?a.runden[r].punkte:0)-(b.runden[r]?b.runden[r].punkte:0);
          verlauf.push(lauf);
        }
        a.brett=i; b.brett=i; a.gegnerN=b.n; b.gegnerN=a.n;
        a.vorteil=lauf; b.vorteil=-lauf;
        a.verlauf=verlauf; b.verlauf=verlauf.map(v=>-v);
        // SPEED-SCHACH: Brettentscheid im Match ueber drei Partien bzw. auf Zeit, schachBrettAuswerten() (44-05).
        if(art.schach)schachBrettAuswerten(art,a,b);
        // FECHTEN: Trefferstand, Mensur und Prioritaet des Gefechts, fechtenGefechtAuswerten() (44-06; zieht bei
        // Treffergleichstand wie vorher genau ein rr()).
        if(art.fechten)fechtenGefechtAuswerten(art,a,b);
        // TENNIS: diskreter Punktgewinner und Aufschlag je Ballwechsel, tennisPunkteVergleichen() (44-07).
        if(art.tennis)tennisPunkteVergleichen(art,a,b,i);
      }
      // T-F2 -- DAVIS CUP (nur Tennis): das Doppel als geteiltes Rubber, tennisDoppelBilden() (44-07).
      if(art.tennis)tennisDoppelBilden(duellBretter,mineGeordnet,gegnerGeordnet);
    }

    // FECHTSTAFFEL (F-F1): Gefecht fuer Gefecht statt Durchgang fuer Durchgang, fechtenStaffelBauen() (44-06).
    if(art.fechten){ fechtenStaffelBauen(art,mine,gegner,mineGeordnet,gegnerGeordnet); return; }

    // DUETT (Eiskunstlauf): Fusion auf Rundenebene und Startreihenfolge (Kurzprogramm/Kuer) in kuerBuehneBauen().
    if(art.duett){ kuerBuehneBauen(art); return; }

    // TALENTSHOW (Showcase): Auftrittsreihenfolge je Runde in showcaseBuehneBauen().
    if(art.showcase){ showcaseBuehneBauen(art); return; }

    // REIHENFOLGE. Rundenweise abwechselnd wie eine Setzliste — Durchgang 1 fuer alle,
    // dann Durchgang 2 — und innerhalb einer Runde wechseln sich die Seiten ab, damit
    // kein Team geschlossen zuerst dran ist.
    buehneQueue=[];
    // TENNIS (23.12.): in Slot-Reihenfolge wie die Brettpaarung oben, damit Heim und Gast desselben Platzes hintereinander
    // stehen. In Kader-Reihenfolge fiel der isometrische Platz (46-12, tiListe) im gebuchten Spiel auf die alte Ansicht
    // zurueck. Reine Enthuellungs-Reihenfolge, die Runden sind laengst gerechnet.
    const reiheHeim=art.tennis?mineGeordnet:mine, reiheGast=art.tennis?gegnerGeordnet:gegner;
    for(let ri=0;ri<art.rundenN;ri++){
      for(let i=0;i<Math.max(reiheHeim.length,reiheGast.length);i++){
        if(i<reiheHeim.length)buehneQueue.push(TEILNEHMER.find(x=>x.side===0&&x.n===reiheHeim[i].n));
        if(i<reiheGast.length)buehneQueue.push(TEILNEHMER.find(x=>x.side===1&&x.n===reiheGast[i].n));
      }
    }
    // DUELLE NACHEINANDER (s. `duellNacheinander` oben): Tennis/Speed-Schach -- dieselbe Warteschlange, nach Duell
    // (Rubber bzw. Brett) stabil umsortiert. Innerhalb eines Duells bleibt die Folge a-Runde-r, b-Runde-r, a-Runde-r+1, ...
    // exakt wie oben, die Gegen-Gates in stepBuehne() (gegner.aktuell>=u.aktuell) sehen also dieselben Zustaende. Speed-
    // Schachs Remis-Entscheidung haengt am Stand der anderen Bretter und wird deshalb VORHER auf der parallelen Folge gerechnet.
    if(art.duell&&duellNacheinander){
      if(art.schach)schachRemisPlan=schachRemisVorab(art,buehneQueue);
      buehneQueue=duellQueueSortieren(buehneQueue);
      if(art.tennis&&bnBloecke(art)>1)buehneQueue=duellQueueBlockweise(buehneQueue,art);
      duellQueueNacheinander=true;
      // SCHACH ZWEI BRETTER (23.12.): auf der Iso-Buehne laufen je zwei Bretter gleichzeitig (duellQueueWellen, 44-05).
      if(art.schach&&sciGewaehlt()){ const w=duellQueueWellen(buehneQueue); buehneQueue=w.queue; schachWellen=w.wellen; }
    }
    // WETTESSEN: ALLE GLEICHZEITIG (Coney-Island-Tafel, S3, 23.09., docs/design/wettessen-
    // format-opus-gegencheck-23-09.md Abschnitt 5, S3). Die Schleife oben legt Runde ri
    // bereits als EIN zusammenhaengender Block aus mine.length+gegner.length Eintraegen ab
    // (Runde 1 fuer alle, dann Runde 2, Seiten verzahnt) -- fuer ein gleichzeitiges
    // Enthuellen muss stepBuehne() also nur wissen, wie GROSS dieser Block ist, nicht WELCHE
    // Eintraege er enthaelt. `buehneGruppenGroesse` traegt genau das; stepBuehne() liest sie
    // nur, wenn `art.wettessen` gesetzt ist (s. dortiger Kommentar) -- jede andere Buehnen-
    // Disziplin bleibt bei 1 (Reset in bauBuehne() oben) und damit beim alten
    // Ein-Teilnehmer-je-Tick-Verhalten.
    if(art.wettessen)buehneGruppenGroesse=Math.max(1,mine.length+gegner.length);
    // Gerichte (40-22): ersetzt die Minutenpunkte, ehe irgendetwas darauf rechnet.
    if(typeof wettessenGerichteBauen==="function")wettessenGerichteBauen(art);
    // Stoeren, Klauen, Duell (46-18): rechnet die Minuten um, ehe etwas enthuellt wird; ohne Dirty-Sport-Regel bleibt alles bitgleich.
    if(typeof wettessenDsBauen==="function"){ if(art.wettessen)wettessenDsBauen(art); else WE_DS_STAND=null; }
    // BUEHNE MEHR INHALT (29.11.): wo ein neuer Gang bzw. eine neue Partie beginnt (Zwischenstand-Pause).
    buehneBlockGrenzenBauen(art);
  }
  // BUEHNE MEHR INHALT (29.11.): ZWISCHENSTAND zwischen zwei Bloecken -- eine Ticker-/Bauchbinden-Zeile und eine Karte auf der
  // Leinwand (zeichneBuehneZwischenstand()), solange die Pause laeuft (plus 0,6 s Nachlauf). Liest nur bereits Gezeigtes
  // (buehneStand(), schachMatchStandLaufend()) -- gezeigt = gebucht, kein rr(), keine Punkte.
  function buehneAnzeigeT(){ return (buehneT-buehneUhrAbzug)*zeitFaktor(); }
  function buehneZwischenstandStarten(info){
    const art=BB(); if(!info)return;
    const k=info.block, P=bnBloecke(art);
    let titel, stand, unter, namen=null;
    if(info.welle){   // SCHACH ZWEI BRETTER: eine Pause fuer beide Bretter; die Iso-Buehne zeigt den Stand auf den Brett-Tafeln
      titel=(info.welle.length>1?"Bretter "+info.welle.map(x=>x+1).join(" und "):"Brett "+(info.welle[0]+1))+" · nach Partie "+k+" von "+P;
      buehneZwischenstand={titel,stand:buehneDuellStandText(),unter:"Gleich: Partie "+(k+1),namen:[VEREIN[0].name,VEREIN[1].name],seit:buehneT,bis:buehneBlockPauseBis+0.6};
      try{ calloutAus(); }catch(e){}
      return;
    }
    if(info.umlauf||info.gauntlet){
      // BREAKING (01.12., Dauer-Regel "neu2"): Tag-Team nach Umlauf n (die Geraete werden haerter), Gauntlet nach Runde k von R. Stand = Lebende je Seite.
      const st=buehneStand();
      titel=info.umlauf?"Zwischenstand nach Umlauf "+k:"Zwischenstand nach Runde "+k+" von "+info.runden;
      stand=st.text; namen=[VEREIN[0].name,VEREIN[1].name];
      unter=info.umlauf?"Gleich: Umlauf "+(k+1)+" · die Geräte werden härter · Lebende"
        :"Gleich: Runde "+(k+1)+" · alle wieder bei vollen HP"+(info.haerter?" · die Geräte werden härter":"")+" · Lebende";
      feed(null,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+" (Lebende). "+unter.split(" · ")[0]+".",false,undefined,"zwischenstand");
    } else if(art.showcase&&showcaseDoppelAktiv()){
      // SHOWCASE DOPPELBUEHNE (S2): eine Runde = ein Block; der Stand ist die Publikum-Gunst (bzw. im Solo-Modus die gewonnenen Runden).
      const st=buehneStand(), gR=showcaseGunstStand().R;
      titel="Zwischenstand nach Runde "+k+" von "+gR;
      stand=st.text; namen=[VEREIN[0].name,VEREIN[1].name];
      unter="Gleich: Runde "+(k+1)+" von "+gR+" · zwei Acts gleichzeitig · "+buehneEinheitLabel(art);
      feed(null,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+" ("+buehneEinheitLabel(art)+"). "+unter.split(" · ")[0]+".",false,undefined,"zwischenstand");
    } else if(art.schach){
      const a=TEILNEHMER.find(u=>u.side===0&&u.brett===info.brett), b=TEILNEHMER.find(u=>u.side===1&&u.brett===info.brett);
      const st=a?schachMatchStandLaufend(art,a):{pa:0,pb:0};
      titel="Brett "+((info.brett??0)+1)+" · nach Partie "+k+" von "+P;
      stand=fmtBrettpunkte(st.pa)+" : "+fmtBrettpunkte(st.pb);
      namen=[a?a.n:VEREIN[0].name,b?b.n:VEREIN[1].name];
      // Mannschaft: derselbe laufende Stand wie im Kopf (buehneDuellStandText()).
      unter="Gleich: Partie "+(k+1)+" · Mannschaft "+buehneDuellStandText()+" "+buehneEinheitLabel(art);
    } else if(art.fechten&&fechtIsoAktiv()){
      const t=fechtHalbzeitTafel(); titel=t.titel; stand=t.stand; unter=t.unter; namen=[VEREIN[0].name,VEREIN[1].name];
      feed(null,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+". "+unter.split(" · ")[0]+".",false,undefined,"zwischenstand");
    } else {
      const st=buehneStand();
      const wort=art.wettessen?("nach "+(k===1?"der ":"dem ")+WETTESSEN_GANG_NAMEN[k-1]+" (Gang "+k+" von "+P+")")
        :"nach "+bnBlockWort(art)+" "+k+" von "+P;
      titel="Zwischenstand "+wort;
      stand=st.text;
      namen=[VEREIN[0].name,VEREIN[1].name];
      unter=(art.wettessen?"Gleich: "+WETTESSEN_GANG_NAMEN[k]+" (Gang "+(k+1)+")"
        :"Gleich: "+bnBlockWort(art)+" "+(k+1)+(art.showcase||art.duett?" · die Führenden treten zuletzt auf":""))+" · "+buehneEinheitLabel(art);
      // Nur Ticker (kein Banner): die Karte auf der Leinwand (zeichneBuehneZwischenstand) ist die Einblendung, ein Banner laege
      // genau darueber (Sichtpruefung 29.11.).
      feed(null,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+" ("+buehneEinheitLabel(art)+"). "+unter.split(" · ")[0]+".",
        false,undefined,"zwischenstand");
    }
    buehneZwischenstand={titel,stand,unter,namen,seit:buehneT,bis:buehneBlockPauseBis+(art.schatzsuche&&ISPY_RUHIG_SPIEL?0:0.6)};
    // ANZEIGE (05.12.): die Tafel raeumt jedes laufende Zentrums-Banner (DOM-Callout, HUD-Einblender) sofort weg, statt es nur zu ueberdecken.
    try{ calloutAus(); }catch(e){}
    try{ if(hudEinblenderTimer)ptClear(hudEinblenderTimer); hudEinblenderOffen=null; const eb=document.getElementById("hudEinblender"); if(eb){ eb.classList.remove("an"); eb.hidden=true; } }catch(e){}
  }
  function zeichneBuehneZwischenstand(){
    const z=buehneZwischenstand;
    if(!z||!(buehneT<z.bis)||done)return;
    // <hash-aus> Schach-Iso (46-13): die grosse Karte laege auf dem Brett, der Stand steht dort in den Tafeln.
    if(BB().schach&&schachIsoAktiv())return;
    if(BB().tennis&&typeof tiRgLaeuft==="function"&&tiRgLaeuft())return;   // Tennis-Regie (46-12) zeigt den Zwischenstand oben
    // </hash-aus>
    const ein=Math.min(1,(buehneT-z.seit)/0.25), aus=Math.min(1,(z.bis-buehneT)/0.35), al=Math.max(0,Math.min(ein,aus));
    // Unter der Bauchbinden-Zone (Banner oben in der Bildmitte), ueber der Buehnenmitte (Sichtpruefung 29.11.).
    // Schach: unter dem grossen Brett, ueber der Bedienleiste, Wettessen: zwischen Uhr und Tafel (die Esser bleiben frei).
    const art=BB(), mitte=art.schach?0.72:art.wettessen?0.35:art.gauntlet?0.5:0.56;
    // KOMPAKT (30.11., Dauer nach Kadergroesse): Showcase, Eiskunstlauf, Fechten, Tennis -- die Karte sitzt klein unten links, damit sie weder die
    // Spieler noch das Ereignis-Banner in der Mitte verdeckt (die Steuerleiste liegt rechts davon). Schach und Wettessen behalten ihre Karte.
    // Breaking (01.12.): die grosse Karte in der Mitte -- unten links liegt das Geraete-Feld, in der Pause bewegt sich nichts.
    if(!art.schach&&!art.wettessen&&!art.gauntlet){
      // I-Spy (01.12.): ueber dem Zug-Verlaufsstreifen am unteren Rand, nicht darauf.
      // I Spy ruhig: in der Mitte auf dem freien Boden unter Punktestand und Zug-Anzeige (unten links liegt die Akte).
      const ispyMitte=art.schatzsuche&&ISPY_RUHIG_SPIEL;
      const kw=Math.min(W*0.3,300), kh=62, kx=ispyMitte?(W-kw)/2:8,
        ky=ispyMitte?Math.max(H*0.14,isiHudFlaechen({l:0,r:W,t:0,b:H}).reduce((m,h)=>Math.max(m,h.b),0)+6):H-kh-(art.schatzsuche?70:8);
      ctx.save();
      ctx.globalAlpha=al;
      ctx.fillStyle="rgba(10,13,19,.9)";
      ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(kx,ky,kw,kh,8); else ctx.rect(kx,ky,kw,kh); ctx.fill();
      ctx.strokeStyle="rgba(246,199,80,.7)"; ctx.lineWidth=1.5; ctx.stroke();
      ctx.textBaseline="middle"; ctx.textAlign="center";
      ctx.fillStyle="#f6c750"; ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
      let titel=z.titel.toUpperCase();
      while(titel.length>8&&ctx.measureText(titel).width>kw-16)titel=titel.slice(0,-2);
      ctx.fillText(titel,kx+kw/2,ky+14);
      const teile=z.stand.split(":").map(t=>t.trim());
      ctx.font="700 28px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
      if(teile.length===2){
        const mid=kx+kw/2, brDp=ctx.measureText(" : ").width/2;
        ctx.textAlign="right"; ctx.fillStyle=css("--home")||"#6fb3ff"; ctx.fillText(teile[0],mid-brDp,ky+40);
        ctx.textAlign="center"; ctx.fillStyle="#f3f5f8"; ctx.fillText(":",mid,ky+40);
        ctx.textAlign="left"; ctx.fillStyle=css("--away")||"#ff8a6f"; ctx.fillText(teile[1],mid+brDp,ky+40);
      } else { ctx.fillStyle="#f3f5f8"; ctx.fillText(z.stand,kx+kw/2,ky+40); }
      ctx.restore();
      return;
    }
    const bw=Math.min(W*0.46,560), bh=112, x=W/2-bw/2, y=Math.min(H-bh-4,Math.max(4,H*mitte-bh/2));
    ctx.save();
    ctx.globalAlpha=al;
    ctx.fillStyle="rgba(10,13,19,.88)";
    ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x,y,bw,bh,10); else ctx.rect(x,y,bw,bh); ctx.fill();
    ctx.strokeStyle="rgba(246,199,80,.7)"; ctx.lineWidth=1.5; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle="#f6c750"; ctx.font="700 14px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillText(z.titel.toUpperCase(),W/2,y+20);
    ctx.font="700 36px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif"; ctx.fillStyle="#f3f5f8";
    ctx.fillText(z.stand,W/2,y+56);
    const halbStand=ctx.measureText(z.stand).width/2+18;
    if(z.namen){
      // Namen links/rechts neben dem Stand, mit Abstand zur Zahl und auf die Kartenbreite gekuerzt.
      ctx.font="700 14px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const platz=bw/2-halbStand-14;
      const kuerze=(t)=>{ let x=t; while(x.length>3&&ctx.measureText(x).width>platz)x=x.slice(0,-2); return x===t?t:x+"…"; };
      ctx.textAlign="right"; ctx.fillStyle=css("--home")||"#6fb3ff"; ctx.fillText(kuerze(z.namen[0]),W/2-halbStand,y+56);
      ctx.textAlign="left"; ctx.fillStyle=css("--away")||"#ff8a6f"; ctx.fillText(kuerze(z.namen[1]),W/2+halbStand,y+56);
    }
    ctx.textAlign="center"; ctx.fillStyle="#aeb7c4"; ctx.font="600 13px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    ctx.fillText(z.unter,W/2,y+92);
    ctx.restore();
  }
  // BUEHNE MEHR INHALT (29.11.): Warteschlangen-Index -> {block, brett} fuer den ersten Eintrag jedes neuen Blocks (je Brett, wenn
  // die Duelle nacheinander laufen). Nur bei mehr als einem Block; reine Anzeige-Taktung, kein rr(), keine Punkte.
  function buehneBlockGrenzenBauen(art){
    buehneBlockGrenzen=null;
    if(bnBloecke(art)<=1)return;
    const N=bnBlockN(art), zaehler=new Map(), gesehen=new Set(), g=new Map();
    buehneQueue.forEach((u,q)=>{
      if(!u)return;
      const idx=zaehler.get(u)||0; zaehler.set(u,idx+1);
      if(idx>0&&idx%N===0){
        const wi=schachWellen?schachWelleIndex(q):-1;
        const k=idx/N, key=wi>=0?("w"+wi+"|"+k):(art.duell&&duellQueueNacheinander&&!art.tennis&&!art.fechten)?(u.brett+"|"+k):String(k);
        if(!gesehen.has(key)){ gesehen.add(key); g.set(q,{block:k, brett:art.duell?(u.brett??null):null, welle:wi>=0?schachWellen[wi]:null}); }
      }
    });
    buehneBlockGrenzen=g;
  }

