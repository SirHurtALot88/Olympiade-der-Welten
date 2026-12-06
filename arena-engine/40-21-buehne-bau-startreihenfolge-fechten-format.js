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

  // S-F2 -- "DAS LETZTE BRETT ENTSCHEIDET" (Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F2", Paket 1 "Regie & Bild",
  // Klasse A, nur Speed-Schach). Liefert die SPOILERFREIE obere Schranke dafuer, wie viele
  // Punkte `u` in seinen NOCH NICHT enthuellten Durchgaengen hoechstens noch holen kann --
  // woertlich dieselbe Formel wie der Erfolgszweig von setz() oben (`basis + SPITZENMOMENT*
  // 0,35*buehneWagnisFaktor + PUBLIKUM*0,12`), nur fuer jeden verbleibenden Durchgang einzeln
  // aufsummiert, OHNE je `u.runden[ri]` fuer ri>u.aktuell zu lesen -- die liegen zwar schon
  // vollstaendig berechnet vor (s. "ALLE DURCHGAENGE SOFORT DURCHRECHNEN" in setz()), waeren
  // hier aber ein Blick in die Zukunft (das Ergebnis selbst), nicht nur eine Abschaetzung
  // seiner oberen Grenze. Liest ausschliesslich u.GRUNDLAGE/u.SPITZENMOMENT/u.PUBLIKUM/
  // u.AUSDAUER (bereits beim Bauen gesetzte Sub-Skills) und art.rundenN -- kein rr(), kein
  // neues Feld auf TEILNEHMER, nichts, was wert()/miss-alle-disziplinen.mjs lesen wuerde.
  function buehneMaxRestPunkte(u,art){
    let summe=0;
    for(let ri=u.aktuell+1;ri<art.rundenN;ri++){
      const ermued=1-Math.max(0,(60-u.AUSDAUER))*0.0035*(ri/Math.max(1,art.rundenN-1));
      const basis=(20+u.GRUNDLAGE*0.7)*Math.max(0.4,ermued);
      summe+=Math.max(0,Math.round(basis+u.SPITZENMOMENT*0.35*buehneWagnisFaktor(u)+u.PUBLIKUM*0.12));
    }
    return summe;
  }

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
  function bauBuehne(saat){
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat); buehneT=0; buehneUhrAbzug=0; done=false; TEILNEHMER=[]; buehneZeiger=0; buehneAkt=0;
    buehneGruppenGroesse=1;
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
    floats.length=0; letzterHebenZug=null; letzterHebenLampenZug=null; hebenTeamBannerGezeigt.clear(); letzterGauntletZug=null; letzterGauntletBruch=null; gauntletBoutStartT=null; gauntletAnzeigeRunde=0; gauntletReihen=null; ttGezeigt=null; ttBauteAktiv=false; gauntletHerzPhase=0; schachFokus=0; schachPin=null; schachMiniRects=[]; schachFokusRect=null;
    // PAKET B (06.10.): B2/B3/B4-Zustand mit zurueckgesetzt, sonst ueberlebte er ein
    // naechstes Spiel (gleiches Muster wie hebenTeamBannerGezeigt.clear() direkt davor).
    hebenLetzteAktivNr=null; hebenBauchbindeSeitMs=0; hebenBauchbindeBisMs=0;
    hebenZwischenstandGezeigt.clear(); hebenZwischenstandDuell=null; hebenZwischenstandSeitMs=0; hebenZwischenstandBisMs=0;
    hebenKreideKnallBisT=-Infinity;
    LASTEN_FINALE=null; SANDSACK_WEGC=null; SANDSACK_PAR_FILM=null; SANDSACK_PAR_SZENE=null;
    tennisFokus=0; fechtenFokus=0; tennisDruck=[];
    duellQueueNacheinander=false; schachRemisPlan=null;
    // BUEHNE MEHR INHALT (29.11.): Bloecke der Regel dieses Spiels setzen, Zwischenstand-Pause zuruecksetzen.
    buehneInhaltAnwenden(buehneDisc);
    spielzeitHebenAnwenden(buehneDisc);
    buehneBlockGrenzen=null; buehneBlockPauseBis=-Infinity; buehneBlockPauseGedient=null; buehneZwischenstand=null;
    wettessenMauerBannerSeite={0:false,1:false};
    schachMattGehoert=false;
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
    const art=BB(), n=art.jeSeite, R=art.rezept;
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
    const gegner=(gastGesetzt.length?gastGesetzt:OPP).slice(0,n);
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
    const nachSlotgeordnet=(arr)=>arr.map((p,i)=>({p,r:slotRang(slotFuer(p,i))})).sort((x,y)=>x.r-y.r).map(x=>x.p);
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
      // Q3 (Broadcast-Optik-Dokument 27-09, Abschnitt 3, "Spieler-Kamera"): reines
      // Anzeige-Metadatenfeld fuer die Bauchbinde -- der zugewiesene Slot ist bereits
      // vorab bekannt (steht schon in der Aufstellung, bevor der Kampf beginnt) und
      // fliesst hier nur als LESBARER Name statt als Id in TEILNEHMER, nirgends in
      // wert()/rr()/eig/R2 oben.
      const slotLabel=sl?((slotsVon(buehneDisc).find(s=>s.id===sl)||{}).label||null):null;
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
      for(let ri=0;ri<art.rundenN;ri++){
        const rl=bnLokal(art,ri);
        if(schachUhr&&rl===0&&ri>0){ uhr=SCHACH_UHR_START; partieGeflaggt=false; partieFlaggZug=null; }
        const ermued=1-Math.max(0,(60-L.AUSDAUER))*0.0035*(rl/Math.max(1,NB-1));
        const basis=(20+L.GRUNDLAGE*0.7)*Math.max(0.4,ermued);
        // WAGNIS wirkt jetzt in BEIDE Richtungen, s. BUEHNE_WAGNIS_RISIKO/_ERTRAG oben.
        // STUFE 2: Ansage und Zeitnot verschieben die Erfolgschance (gedeckelt wie ueberall auf
        // 0,05-0,94). Ohne Flag ist `erfolg` exakt buehneErfolgschance(L) wie bisher.
        const zeitnot=schachUhr&&uhr<SCHACH_ZEITNOT_S;
        if(zeitnot&&L.zeitnotZug==null)L.zeitnotZug=ri;
        const erfolg=schachAnsage
          ?Math.max(0.05,Math.min(0.94,schachAnsageErfolg(L,L.ansage)
            -(zeitnot?SCHACH_ZEITNOT_ABZUG*(1-L.NERVEN/100)*SCHACH_ZEITNOT_SKALA:0)))
          :buehneErfolgschance(L);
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
          punkte=basis+L.SPITZENMOMENT*0.35*buehneWagnisFaktor(L);
          ereignis=art.erfolgWort;
        } else {
          punkte=basis*art.failAbzug;
          ereignis=art.failWort;
          knapp=(wurf-erfolg)<(1-erfolg)*KUER_KNAPP_ANTEIL;
        }
        punkte=Math.max(0,Math.round(punkte+L.PUBLIKUM*0.12));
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
        // SPEED-SCHACH STUFE 1 — DAS BLAETTCHEN FAELLT (s. BUEHNE_FLAGS/SCHACH_* oben). Ist
        // GENAU EINER der beiden geflaggt, verliert er das Brett auf Zeit — `vorteil`/`verlauf`
        // bleiben unangetastet (sie bleiben die Aktionsqualitaet und die Tauzieh-Anzeige), nur
        // der Brettentscheid bekommt einen zweiten Weg. Beide oder keiner geflaggt: `vorteil`
        // wie bisher, ein Remis bleibt ein Remis. `zeitGegenVorteil` markiert den
        // Botez-Hansen-Fall (der Sieger auf Zeit lag auf dem Brett zurueck) — die Kennzahl,
        // an der Stufe 1 laut Konzept steht oder faellt (Zielband 2-4 % der Bretter).
        // BUEHNE MEHR INHALT (29.11.): drei Partien je Brett -- Partie-Ergebnisse, Matchstand und Brettentscheid aus den
        // Partiepunkten (schachMatchAuswerten()). Der Einzelblock ("alt") laeuft unveraendert den Zweig darunter.
        if(art.schach&&bnBloecke(art)>1){
          schachMatchAuswerten(art,a,b);
        } else if(art.schach&&BUEHNE_FLAGS.speedSchachUhr>=1&&!!a.geflaggt!==!!b.geflaggt){
          a.zeitSieg=!a.geflaggt; b.zeitSieg=!b.geflaggt;
          const siegerVorteil=a.zeitSieg?a.vorteil:b.vorteil;
          a.zeitGegenVorteil=b.zeitGegenVorteil=siegerVorteil<0;
          a.zeitKippt=b.zeitKippt=siegerVorteil<=0;
        }
        // F1 -- TREFFER SIND DER STAND (Opus-Konzeptreview Buehnen-Duell, 26.09., Abschnitt
        // 3.3): der Kern-Befund des Reviews war, dass Fechten sich selbst widerspricht -- der
        // ANGEZEIGTE Trefferstand ("Treffer 5:4") entschied nichts, das Gefecht gewann, wer
        // `vorteil` (die interne Punktdifferenz) vorn hatte, und die zaehlte "kommt zu spaet"
        // (`failWort`, kein Treffer) ueber `art.failAbzug` sogar mit. Nachgebildet traf das in
        // 11,4 % aller Gefechte den Fechter mit WENIGER Treffern zum Sieger, in weiteren 17,4 %
        // stand ein Treffergleichstand, den unsichtbare Punkte aufloesten. Im echten
        // Degenfechten IST der Trefferstand das Ergebnis -- das gilt NUR fuer Fechten
        // (`art.fechten`, dieselbe Weiche wie bei `L.treffer=0` oben): Speed-Schach und Tennis
        // teilen sich diese Schleife unveraendert und bleiben bei `vorteil`.
        //
        // `vorteil`/`verlauf` selbst bleiben unangetastet -- sie bleiben die Aktionsqualitaet,
        // der Messwert fuer rho ueber `MOTOREN[bd].wert()` (liest `u.summe`, nicht `vorteil`,
        // s. dortiger Kommentar), und die Tauzieh-Anzeige auf der Bahn. Geaendert ist nur, WELCHE
        // Groesse als Brettsieger zaehlt (`gefechtSieg`, gelesen von updateHudBuehne(),
        // WERTUNG_DUELL(), stepBuehne() und spieleBuehneDuell()).
        //
        // TREFFER AUS DEN VOLLSTAENDIGEN `runden[]` GEZAEHLT, NICHT AUS `u.treffer`: an dieser
        // Stelle (bauBuehne(), vor der Enthuellung) sind beide `runden[]`-Arrays bereits
        // komplett fuer die ganze Bahn durchgerechnet (s. "ALLE DURCHGAENGE SOFORT
        // DURCHRECHNEN"-Kommentar oben in `setz()`), `u.treffer` selbst steht dagegen noch auf 0
        // -- es waechst erst live beim Enthuellen in stepBuehne() (TREFFERSTAND-Kommentar dort).
        // Endstand ist in jedem Fall derselbe: `ta`/`tb` hier sind exakt die Zahl, auf die
        // `u.treffer` am Ende der Enthuellung steht.
        if(art.fechten){
          const ta=a.runden.filter(r=>r.ereignis===art.erfolgWort).length;
          const tb=b.runden.filter(r=>r.ereignis===art.erfolgWort).length;
          // F-F2 -- DIE MENSUR, VARIANTE A (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
          // Abschnitt F-F2, Klasse B): Chris' Tauzieh-Auftrag vom 22.09., woertlich "der
          // gewinnende spieler [soll] den anderen immer weiter zurueck draengen", war bisher
          // reine Anzeige -- buehneTauziehVersatz() liest seit F-B2 (Broadcast-Optik-Dokument
          // 27-09, s. dortiger Kommentar bei zeichneFechten()) ohnehin schon die laufende
          // TREFFERDIFFERENZ, nicht mehr `vorteil`. Im echten Degenfechten ist das
          // Zurueckdraengen aber eine REGEL, keine Zierde: wer mit beiden Fuessen die hintere
          // Endlinie ueberschreitet, gibt dem Gegner einen Treffer. `mensur` bildet das nach:
          // ein gedachter Zustand in [-1,+1] (0 = Bahnmitte), der sich JEDEN Gang um die
          // PUNKT-DIFFERENZ dieses einen Gangs verschiebt (dieselbe Groesse, aus der `lauf`
          // oben kumulativ `verlauf[]` bildet -- hier nur nicht kumuliert, sondern je Gang auf
          // FECHTEN_MENSUR_SKALA normiert und bei Grenzueberschreitung auf 0 zurueckgesetzt,
          // wie real nach jedem Treffer). VARIANTE A (Dokument: "ich wuerde mit A anfangen"):
          // liest NUR die bereits fertige Rundenpunkt-Differenz -- kein neuer Attributkanal,
          // Torment traegt dadurch nicht staerker als heute, messe-arena-einfluss.mjs sieht
          // diese Aenderung nicht.
          //
          // NUR IN u.treffer/gefechtSieg, NIE IN u.summe: `a.runden[r].punkte`/
          // `b.runden[r].punkte` werden hier nicht veraendert -- `lauf`/`verlauf` (zwei Zeilen
          // oben) und `wert()` (liest u.summe) bleiben bit-identisch, miss-alle-
          // disziplinen.mjs sieht diese Aenderung ebenfalls nicht. Der Mensur-Treffer ist ein
          // ZUSAETZLICHER Treffer, additiv auf demselben Feld wie ein gewoehnlicher
          // erfolgWort-Treffer (s. TREFFERSTAND-Kommentar bei BUEHNE_ART.fechten oben) --
          // stepBuehne() zaehlt ihn beim Enthuellen in `r.mensurTreffer` getrennt UND
          // zusaetzlich zu `r.ereignis===art.erfolgWort` hoch (s. dortiger Kommentar), damit
          // ein Gang, der beides zugleich ist (ein gelandeter Treffer UND die Grenzueber-
          // schreitung desselben Gangs), auch beide zaehlt -- exakt das hier vorberechnete
          // `taM`/`tbM`.
          let mensur=0, mensurTrefferA=0, mensurTrefferB=0;
          for(let r=0;r<art.rundenN;r++){
            const diffGang=(a.runden[r]?a.runden[r].punkte:0)-(b.runden[r]?b.runden[r].punkte:0);
            mensur+=diffGang/FECHTEN_MENSUR_SKALA;
            if(mensur>=1){ a.runden[r].mensurTreffer=true; mensurTrefferA++; mensur=0; }
            else if(mensur<=-1){ b.runden[r].mensurTreffer=true; mensurTrefferB++; mensur=0; }
          }
          a.mensurTreffer=mensurTrefferA; b.mensurTreffer=mensurTrefferB;
          const taM=ta+mensurTrefferA, tbM=tb+mensurTrefferB;
          // ECHTE DEGEN-ZUSATZREGEL bei Treffergleichstand (FIE-Prioritaetsminute, Review
          // Abschnitt 3.2 Punkt 5): eine Zusatzminute, Prioritaet per Los, bei ausbleibendem
          // Treffer gewinnt die Seite mit Prioritaet. Die Zusatzminute selbst wird hier nicht
          // extra simuliert (keine weiteren Gaenge, keine weiteren Treffer moeglich) -- das Los
          // FAELLT VORAB, EINMAL JE GEFECHT, wie der reale Muenzwurf vor der Zusatzminute, und
          // entscheidet nur, wenn der Trefferstand danach immer noch gleich steht. `rr()` ruehrt
          // damit die deterministische Formkarten-/Ereignis-Reihenfolge dieses Gefechts nicht an
          // -- alle Punkte/Treffer beider Fechter stehen zu diesem Zeitpunkt schon fest.
          // GELESEN WIRD DER ENDSTAND NACH MENSUR (`taM`/`tbM`), NICHT `ta`/`tb`: die Mensur ist
          // seit F-F2 Teil des echten Trefferstands, der Gleichstand/die Prioritaet muessen
          // denselben Stand lesen wie `gefechtSieg` gleich darunter.
          const gleichstand=taM===tbM;
          // EIN MASS (0b, 28.11.): das Los wird WEITER gezogen (rr()-Reihenfolge und damit jede folgende Ziehung bleiben
          // bit-identisch), entscheidet aber nichts mehr -- Treffergleichstand ist ein Remis dieser Bahn (½ : ½).
          const prioA=gleichstand?rr()<0.5:null;
          const prioZaehlt=!einMassNeu();
          a.gefechtSieg=taM>tbM||(prioZaehlt&&prioA===true);
          b.gefechtSieg=tbM>taM||(prioZaehlt&&prioA===false);
          a.gefechtRemis=b.gefechtRemis=gleichstand&&!prioZaehlt;
          // NUR BEI TATSAECHLICHEM TREFFERGLEICHSTAND gesetzt (sonst bliebe `prioA` `null` und
          // beide Seiten straeflich auf `false` stehen) -- die Ticker-/Tabellen-Texte lesen
          // dieses Feld, um "Sieg nach Prioritaet" nur zu zeigen, wenn es auch einen Losentscheid
          // gab, nicht bei jedem gewoehnlichen Sieg nach mehr Treffern.
          a.gefechtGleichstand=gleichstand; b.gefechtGleichstand=gleichstand;
          a.prioritaet=prioZaehlt&&prioA===true; b.prioritaet=prioZaehlt&&prioA===false;
        }
        // T-F1a -- NULLSUMMEN-PUNKT DURCH VERGLEICH (Fable-Ideen Buehne-Duell 30.09.,
        // Abschnitt T-F1, Paket 2 "Tennis-Punkt"). Derselbe Geist wie F1 fuer Fechten direkt
        // darueber: ein zweites, DISKRETES Ergebnisfeld je Runde, das NICHTS an `vorteil`/
        // `verlauf`/`u.summe`/rho/Pp aendert -- Brettsieger bleibt fuer Tennis unveraendert
        // `vorteil` (s. "Stand"-Spalte, WERTUNG_DUELL()), rho/Pp bleiben darum bit-identisch
        // (keine Messrunde noetig, anders als beim vollen T-F1 aus dem Fable-Papier, das
        // diesen Vergleich zum BRETTENTSCHEIDER machen wuerde -- das ist ausdruecklich NICHT
        // Teil dieses Pakets, s. PR-Beschreibung). Reiner VERGLEICH der laengst berechneten
        // `runden[r].punkte`, kein zweiter rr()-Aufruf.
        //
        // AUFSCHLAG NUR IM VERGLEICH, NICHT IM WURF (Fable-Dokument, wortgleich): der
        // TENNIS_AUFSCHLAG_H-Zuschlag wirkt ausschliesslich auf die lokalen `pa`/`pb` dieser
        // Schleife, NIE auf `ra.punkte`/`rb.punkte` selbst -- genau die Trennung, die das
        // Fable-Papier fordert ("Aufschlag als Handicap im Vergleich, nicht im Wurf").
        //
        // GLEICHSTAND (`pa===pb`, selten): `marge` (s. setz()-Kommentar, "erfolg-wurf") der
        // JEWEILS EIGENEN Runde entscheidet, ohne zweiten Wurf -- groesserer Abstand zur
        // eigenen Erfolgschance gewinnt.
        if(art.tennis){
          for(let r=0;r<art.rundenN;r++){
            const ra=a.runden[r], rb=b.runden[r];
            if(!ra||!rb)continue;
            const server=tennisAufschlagSeite(i,r);
            const pa=ra.punkte+(server===0?TENNIS_AUFSCHLAG_H:0);
            const pb=rb.punkte+(server===1?TENNIS_AUFSCHLAG_H:0);
            let gewinner;
            if(pa>pb)gewinner=0;
            else if(pb>pa)gewinner=1;
            else gewinner=(ra.marge??0)>=(rb.marge??0)?0:1;
            ra.punktGewinner=gewinner; rb.punktGewinner=gewinner;
            ra.aufschlag=server; rb.aufschlag=server;
          }
        }
      }
      // T-F2 -- DAVIS CUP: FORMAT-STRUKTUR, EIN DOPPEL ALS GETEILTES RUBBER (Fable-Ideen
      // Buehne-Duell 30.09., Abschnitt T-F2 "Davis Cup: vier Einzel und ein Doppel", Paket
      // 5). TEILSCHRITT, bewusst (PR-Beschreibung): nur die Begegnungsstruktur (mehrere
      // Rubber inkl. einem Doppel) und AUTOMATISCHE Nominierung -- die Skalierungsregel aus
      // dem Fable-Dokument ("bei n >= 3 bilden die letzten zwei Aufstellungsplaetze das
      // Doppel, bei n = 2 gibt es nur das Doppel"), nicht die vom Dokument zusaetzlich
      // genannte Slot-Zuordnung (Serve/Net Pressure) -- deren Nominierung waere Chris'
      // echte Kapitaensentscheidung und ist eine dokumentierte Luecke fuer einen Folge-PR
      // (s. PR-Beschreibung), keine stillschweigende Abweichung.
      //
      // WARUM NUR `.vorteil`/`.verlauf`/`.rubberIdx`, NIEMALS `.runden`/`.summe`: jeder
      // Spieler hat sich in setz() LAENGST unveraendert seine eigenen `rundenN` Durchgaenge
      // gewuerfelt -- derselbe Pfad wie jeder Einzelspieler, kein zweiter `rr()`-Aufruf hier.
      // `u.summe` (der Messwert fuer rho, `MOTOREN["tennis"].wert()`) bleibt darum fuer BEIDE
      // Doppelspieler bit-identisch zu vorher -- das Fable-Dokument selbst empfiehlt genau
      // das ("die unfusionierten [Punkte], weil ein Doppelspieler nicht fuer seinen Partner
      // bewertet werden soll"), anders als die Duett-Fusion (Eiskunstlauf, direkt unten),
      // die bewusst in `runden[].punkte` hineinschreibt und damit `u.summe` mitveraendert.
      //
      // WARUM SUMMIEREN GENUEGT (keine 0,8/0,2-Fusion noetig): jedes der letzten zwei
      // Bretter ist zu diesem Zeitpunkt schon ein vollstaendiges 1:1-Rubber (Spieler i gegen
      // Spieler i). `vorteil` ist je Brett die Punktdifferenz dieses Bretts; die Summe der
      // beiden Brettdifferenzen ist linear identisch mit "(Punkte Partner 1 + Punkte
      // Partner 2) minus (Punkte Gegner 1 + Punkte Gegner 2)" -- exakt der kombinierte
      // Team-gegen-Team-Stand, den ein echtes Doppel bräuchte, ohne einen zweiten Durchgang
      // zu erfinden.
      //
      // `.brett` (die physische Platz-/Bahn-Nummer auf der Buehne) bleibt UNVERAeNDERT fuer
      // beide Doppelspieler -- nur `.rubberIdx` (neues Feld, s. duellBretterGewonnen())
      // traegt die geteilte Kennung. Die Live-Enthuellung zeigt das Doppel deshalb vorerst
      // weiterhin als zwei eigene Plaetze mit je eigenem Punkt-fuer-Punkt-Ticker (T-F1a) --
      // eine eigene 2-gegen-2-Hofpraesentation (ein gemeinsamer Platz, Serve-Rotation im
      // Paar) ist eine Ausbaustufe, kein Teil dieses Paketes (s. PR-Beschreibung).
      //
      // UNGERADE RUBBER-ZAHL (21.11., Chris: "Tennis 2:2 bei 5 Einzeln"): das Doppel fasst zwei
      // Bretter zu EINEM Rubber zusammen und senkt die Rubber-Zahl damit um eins. Bei GERADER
      // Spielerzahl (2/4/6) wird sie dadurch ungerade (1/3/5) -- genau der Sinn des Davis-Cup-
      // Formats. Bei UNGERADER Spielerzahl (3/5) machte das Doppel sie aber gerade (2/4): im
      // Live-Save endeten so 4 von 16 Tennis-Duellen an Spieltag 6 (5er-Aufstellung) 2:2, obwohl
      // Tennis kein Remis kennt. Deshalb gibt es das Doppel nur noch bei gerader Brettzahl; bei
      // ungerader spielt jeder Slot sein Einzel, die Rubber-Zahl bleibt ungerade.
      if(art.tennis&&duellBretter>=2&&duellBretter%2===0){
        const dbA=duellBretter-2, dbB=duellBretter-1;
        const a0=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[dbA].n);
        const a1=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[dbB].n);
        const b0=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[dbA].n);
        const b1=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[dbB].n);
        if(a0&&a1&&b0&&b1){
          const rubberIdx=dbA;
          const verlaufPaar=a0.verlauf.map((v,ri)=>v+(a1.verlauf[ri]??0));
          const vorteilPaar=a0.vorteil+a1.vorteil;
          for(const u of [a0,a1]){
            u.rubberIdx=rubberIdx; u.vorteil=vorteilPaar; u.verlauf=verlaufPaar;
            u.doppel=true; u.doppelPartnerN=(u===a0?a1.n:a0.n);
          }
          for(const u of [b0,b1]){
            u.rubberIdx=rubberIdx; u.vorteil=-vorteilPaar; u.verlauf=verlaufPaar.map(v=>-v);
            u.doppel=true; u.doppelPartnerN=(u===b0?b1.n:b0.n);
          }
        }
      }
    }

    // F-F1 -- DIE FECHTSTAFFEL (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
    // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt F-F1, Klasse B): das olympische
    // Mannschaftsfechten ist real keine Reihe paralleler Einzelgefechte, sondern eine
    // STAFFEL -- die Gefechte laufen nacheinander auf einer Bahn. Ersetzt fuer Fechten NUR die
    // ENTHUELLUNGSREIHENFOLGE: Gefecht 1 komplett (alle `art.rundenN` Gaenge beider Fechter),
    // dann Gefecht 2, ... statt des generischen "Durchgang 1 aller Bahnen, dann Durchgang
    // 2"-Rhythmus (REIHENFOLGE-Block unten) -- dasselbe Startreihenfolge-Muster, das
    // Eiskunstlauf (E-F1)/Showcase (S-F1) oben schon nutzen (eigener fruehzeitiger `return`,
    // bevor der generische Block greift). `mineGeordnet[i]`/`gegnerGeordnet[i]` (s. Kommentar
    // bei ihrer Definition oben) stehen in Chris'
    // Aufstellungsreihenfolge (Slot 1 zuerst) -- Slot 1 eroeffnet die
    // Staffel, der letzte gesetzte Slot ist der Anker, der real einen Rueckstand noch drehen
    // kann, genau das Drama, das Chris am 22.09. fuer Breaking bestellt hat ("so kann zb ein
    // starker spieler auf slot 6 noch mal richtig aufholen"), hier aber das REALE Format der
    // Sportart, keine Uebertragung.
    //
    // RANGTREUE-NEUTRAL AUS DEMSELBEN GRUND WIE E-F1/S-F1 (Paket 1, s. deren Kommentare oben):
    // `setz()` hat beide `runden[]`-Arrays schon VOLLSTAENDIG vorberechnet, bevor diese Stelle
    // ueberhaupt laeuft -- die Reihenfolge, in der `buehneQueue` sie freigibt, aendert nichts an
    // WAS gewuerfelt wurde oder WIEVIEL rr() verbraucht wurde, nur WANN es sichtbar wird.
    // `u.summe`/`u.vorteil`/`u.verlauf`/`MOTOREN[...].wert()` bleiben bit-identisch --
    // miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs sehen diese Aenderung nicht. GESAMT-
    // DAUER UNVERAENDERT: `buehneQueue` traegt exakt so viele Eintraege wie vorher
    // (`duellBretter*art.rundenN*2`), nur anders sortiert, bei unveraendertem `art.rundenDauer`
    // -- keine Klasse-T-Aenderung, keine Wanduhr-Taktungskonstante wird beruehrt.
    //
    // NUR DIE GLOBALE REIHENFOLGE AENDERT SICH, NICHT DIE BAHN-LOKALE: innerhalb eines
    // Gefechts bleibt die Abfolge a-Gang-r, b-Gang-r, a-Gang-r+1, b-Gang-r+1, ... exakt wie im
    // generischen Block unten -- die Doppelfeuer-Gates weiter unten (vorteilKipptBig,
    // "PERIODE BEENDET", "BRETT ENTSCHIEDEN"), die `gegner.aktuell` gegen `u.aktuell`
    // vergleichen, vergleichen beide Seiten DESSELBEN Gefechts und bleiben deshalb unveraendert
    // korrekt -- veraendert ist nur, WANN das naechste Gefecht ueberhaupt an die Reihe kommt.
    //
    // `mineGeordnet[i]`/`gegnerGeordnet[i]` (nicht `mine[i]`/`gegner[i]`) -- dieselbe
    // Slot-Paarung wie im `art.duell`-Block oben, sonst zeigt die Warteschlange ein anderes
    // Gefecht i, als dort tatsaechlich auf Brett i stand (Chris, 08.11., s. Kommentar bei
    // der Definition von `mineGeordnet` oben).
    if(art.fechten){
      buehneQueue=[];
      const duellBretter=Math.min(mine.length,gegner.length);
      for(let i=0;i<duellBretter;i++){
        const a=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[i].n);
        const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[i].n);
        for(let r=0;r<art.rundenN;r++){
          if(a)buehneQueue.push(a);
          if(b)buehneQueue.push(b);
        }
      }
      // DAUER NACH KADERGROESSE (30.11.): mehrere Bloecke laufen BLOCKWEISE (Runde 1 auf allen Bahnen, dann Runde 2), nicht Bahn fuer Bahn.
      if(bnBloecke(art)>1)buehneQueue=duellQueueBlockweise(buehneQueue,art);
      duellQueueNacheinander=true;
      buehneBlockGrenzenBauen(art);
      return;
    }

    // DUETT (Eiskunstlauf, #856/#857) — FUSION AUF RUNDENEBENE, NICHT AUF SUMME. Die
    // urspruengliche Recherche wollte auf `summe` fusionieren; die Opus-Synthese (Abschnitt
    // 3.4) hat das korrigiert: `summe` existiert an dieser Stelle noch gar nicht (bleibt 0
    // bis stepBuehne() sie Enthuellung fuer Enthuellung aufbaut, `u.summe+=r.punkte`) — eine
    // Fusion dort haette den Live-Punktestand waehrend des Auftritts unfusioniert gelassen
    // und am Ende springen lassen, UND die Wertungstabelle (WERTUNG_AUFTRITT: "Pkt" aus
    // summe, aber "Ø"/"Best"/"Letzt" aus runden[]) inkonsistent gemacht (Oe x Durchgaenge
    // != Pkt, "Best" groesser als jeder Einzelbeitrag). Hier, VOR der Warteschlange, sind
    // beide Partner-`runden[]` schon vollstaendig berechnet — genau der Punkt, an dem sich
    // `punkte` je Durchgangsindex paarweise ueberschreiben laesst, bevor irgendetwas live
    // nachgezogen wird. Weil die Fusion LINEAR ist (0,8a+0,2b + 0,8b+0,2a = a+b), bleibt die
    // Teamsumme exakt erhalten — Score-Anzeige (":11612-11613") und `maxSumme`-Normierung
    // sehen keinen Unterschied, und das Endergebnis ist zahlengleich zum in der Recherche auf
    // Summenebene gemessenen Prototyp (rho/Spiel 0,903, n=24), bis auf Rundung je Durchgang.
    //
    // JE SEITE GETRENNT, NICHT GLOBAL (Opus-Synthese Abschnitt 3.2): `mine` faellt auf
    // `ersatz` zurueck, `gegner` auf `OPP` — die Seiten koennen unterschiedliche Laenge und
    // damit unterschiedliche Paritaet haben (Heim 5, Gast 6 ist moeglich). Derselbe
    // Unterzahl-Fix-Praezedenzfall wie die Duell-Variante direkt oben — deshalb zweimal,
    // einmal je Seite, nie ueber eine gemeinsame Zahl.
    //
    // PAARUNG NACH EIGNUNG, NICHT NACH AUFSTELLUNGS-REIHENFOLGE: `ersatz` kommt zwar schon
    // absteigend nach `p.d[buehneDisc]` sortiert aus dieser Funktion, `gesetzt` (Abschnitt 3
    // der Recherche) aber nicht garantiert — hier wird deshalb ausdruecklich nach dem echten
    // `eig` der TEILNEHMER sortiert (derselbe Wert, den auch die Rangtreue-Sonde misst),
    // unabhaengig vom Aufstellungsweg.
    //
    // FRAGE A (offene Chris-Entscheidung, Opus-Synthese Abschnitt 5, "mach weiter" statt
    // Antwort): was passiert bei ungerader Feldgroesse? In 2 von 5 Saisons ist Eiskunstlauf
    // ungerade (buildSeasonPlayerCountByDiscipline zieht {2,3,4,5,6} gleichverteilt) — kein
    // Randfall, ein zweiter Hauptpfad. Entscheidung: der uebrige Laeufer bleibt unveraendert
    // solo (kein Trio, keine neue Mechanik) — die einfachste, am wenigsten ueberraschende
    // Loesung, deckungsgleich mit jeder anderen Ungerade-Rest-Regel dieses Projekts.
    //
    // E-F2 (Fable-Ideen Buehne-Auftritt 30.09. Abschnitt "E-F2", Chris' Sammel-Antwort "ja
    // ueberall D, bau weiter"): verfeinert nur WER solo bleibt, nicht OB. Bis hierhin paarte
    // `fusioniereSeite` von oben (Rang 1+2, 3+4, …), wodurch der uebrige Rest am Ende der
    // absteigend sortierten Liste immer der SCHWAECHSTE Laeufer war — kein bewusster Teil der
    // Entscheidung oben, nur ein Nebeneffekt der Sortierrichtung. Ab jetzt wird von UNTEN
    // gepaart, so dass der STAERKSTE (`g[0]`, der Star) solo laeuft: ehrlicher zur Sportart
    // (Einzel/Paare sind getrennte Wettbewerbe, ein Team schickt seinen Besten solo) und die
    // 80/20-Fusion glaettet ohnehin Ausreisser, was dem Star am wenigsten nuetzt. Nur die
    // PaarungsRICHTUNG aendert sich; bei gerader Feldgroesse (`rest===0`) entstehen exakt
    // dieselben Paare wie zuvor (bit-identisch), weil es dort keinen Rest gibt.
    //
    // FRAGE B (dieselbe Quelle): greift Duett auch bei Feldgroesse 2 (die ganze Seite ist
    // ein einziges Paar)? Entscheidung: ja — konsistent mit "gerade Zahl -> automatisch
    // Duett", eine Ausnahme nur fuer die kleinste gerade Zahl waere eine unbegruendete
    // Inkonsistenz. Beides braucht hier keinen Sonderfall: die Schleife unten paart einfach
    // je zwei benachbarte Eintraege und laesst einen etwaigen letzten Rest unangetastet.
    if(art.duett){
      const fusioniereSeite=(seite)=>{
        const g=TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>y.eig-x.eig);
        // E-F2: Rest-Index `rest` statt festem Start bei 0 -- bei ungerader Feldgroesse
        // (rest===1) bleibt `g[0]`, der Staerkste, unberuehrt und damit solo; die Paarung
        // beginnt erst ab Index 1 (g[1]+g[2], g[3]+g[4], …). Bei gerader Feldgroesse
        // (rest===0) unveraendert ab Index 0, bit-identisch zum alten Verhalten.
        const rest=g.length%2;
        for(let i=rest;i+1<g.length;i+=2){
          const a=g[i], b=g[i+1];
          a.duettN=b.n; b.duettN=a.n;
          for(let r=0;r<art.rundenN;r++){
            const ra=a.runden[r], rb=b.runden[r];
            if(!ra||!rb)continue;
            const pa=ra.punkte, pb=rb.punkte;
            ra.punkte=Math.round(0.8*pa+0.2*pb);
            rb.punkte=Math.round(0.8*pb+0.2*pa);
          }
        }
      };
      fusioniereSeite(0); fusioniereSeite(1);
      // STARTREIHENFOLGE STATT RUNDEN-SETZLISTE (13.09., Chris: "aktuell bewegen sie sich
      // zwar viel, aber ich weiss nicht ob alle gleichzeitig sinnvoll ist"). Der generische
      // Zweig unten enthuellt Durchgang 1 fuer ALLE, dann Durchgang 2 fuer alle — zwoelf
      // Laeufer wechseln sich also im Sekundentakt ab, und auf dem Eis ist deshalb immer
      // das ganze Feld gleichzeitig unterwegs. Im echten Eiskunstlauf gibt es das genau
      // einmal, im sechsminuetigen Aufwaermen der Startgruppe; danach verlaesst die Gruppe
      // das Eis und JEDES PAAR LAEUFT SEIN PROGRAMM ALLEIN (ISU-Wettkampfformat, s.
      // docs/design/eiskunstlauf-startreihenfolge-spotlight-recherche-13-09.md Abschnitt 2).
      // Dieselbe strukturelle Korrektur, die Breaking mit stepCypher() schon bekommen hat
      // ("in einem echten Cypher tanzt IMMER GENAU EINER in der Mitte") — dort reichte die
      // vorhandene Warteschlange, weil sie ohnehin einen Teilnehmer je Enthuellung markiert;
      // hier muss zusaetzlich die REIHENFOLGE zusammenhaengend werden, damit ein Paar seine
      // zwoelf Elemente am Stueck zeigt statt verteilt ueber das ganze Spiel.
      //
      // RANGTREUE-NEUTRAL, UND ZWAR BEWEISBAR: die Warteschlange bestimmt AUSSCHLIESSLICH,
      // in welcher Reihenfolge bereits vollstaendig vorberechnete `runden[]`-Eintraege
      // aufgedeckt werden. stepBuehne() addiert je Enthuellung `u.summe+=r.punkte` — eine
      // Summe ueber dieselbe Menge, also reihenfolgeunabhaengig — und zieht dabei NIE rr().
      // Laenge und damit Spieldauer bleiben identisch (12 Teilnehmer x rundenN Eintraege).
      // Deshalb liefert miss-alle-disziplinen.mjs bit-identische Zahlen, s. PR-Beschreibung.
      //
      // SCHWAECHSTE GRUPPE ZUERST, SEITEN ABWECHSELND. Im echten Wettkampf laufen die
      // schwaecher gesetzten Paare in den fruehen Startgruppen, die staerksten zuletzt —
      // der Wettkampf baut sich auf, statt nach dem ersten Auftritt entschieden zu sein.
      // `fusioniereSeite` hat je Seite bereits absteigend nach `eig` sortiert; hier wird
      // die Gruppenliste je Seite deshalb nur umgedreht und dann seitenweise verzahnt,
      // damit kein Team geschlossen zuerst dran ist (dieselbe Absicht wie im generischen
      // Zweig unten).
      //
      // E-F2 (Fable-Ideen Buehne-Auftritt 30.09. Abschnitt "E-F2", Chris' Sammel-Antwort
      // "ja ueberall D, bau weiter"): bei ungerader Feldgroesse bleibt jetzt der STAERKSTE
      // (`g[0]`, der Star) solo statt des Schwaechsten -- s. `fusioniereSeite` oben, die
      // denselben Rest-Index `rest` verwendet. Die Gruppenliste muss denselben Rest kennen,
      // sonst zeigt die Startreihenfolge ein anderes Solo-Paar als tatsaechlich fusioniert
      // wurde. Der Star-Solo-Block wird VOR der Schleife eingefuegt und bleibt nach dem
      // `reverse()` dadurch der LETZTE Starter seiner Seite -- Star schliesst ab, wie die
      // Doku verlangt ("ihn als letzten Starter seiner Seite setzen").
      const baueGruppenJeSeite=()=>[0,1].map(seite=>{
        const g=TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>y.eig-x.eig);
        const grp=[];
        const rest=g.length%2;
        if(rest)grp.push([g[0]]);
        for(let i=rest;i<g.length;i+=2)grp.push(g[i+1]?[g[i],g[i+1]]:[g[i]]);
        return grp.reverse();
      });
      // E-F1 (Paket 1, 30.09., Klasse A, s. Kommentar bei EISKUNSTLAUF_KURZPROGRAMM_N oben):
      // KURZPROGRAMM UND KUER STATT EINEM EINZIGEN PROGRAMM. `kurzN<1` ist ein reines
      // Sicherheitsnetz (heute unerreichbar, art.rundenN steht fest auf 12) -- faellt
      // `rundenN` je auf 1 oder 0, bleibt es beim alten Einzelblock, ohne dass unten ein
      // Sonderfall fuer "kein Kurzprogramm moeglich" noetig waere.
      // DAUER NACH KADERGROESSE (30.11.): mehrere Programme. Jeder Block ist ein volles Programm (Kurzprogramm, dann Kuer) mit `NBk`
      // Elementen; bei einem Block (Regel "alt") ist NBk=rundenN und alles bit-gleich zu vorher.
      const NBk=bnBlockN(art), BLK=bnBloecke(art);
      const kurzN=Math.min(EISKUNSTLAUF_KURZPROGRAMM_N,NBk-1);
      if(kurzN<1){
        const gruppenJeSeite=baueGruppenJeSeite();
        buehneQueue=[];
        const maxGrp=Math.max(gruppenJeSeite[0].length,gruppenJeSeite[1].length);
        for(let blk=0;blk<BLK;blk++)for(let gi=0;gi<maxGrp;gi++){
          for(const seite of [0,1]){
            const grp=gruppenJeSeite[seite][gi];
            if(!grp)continue;
            for(let r=0;r<NBk;r++)for(const u of grp)buehneQueue.push(u);
          }
        }
        buehneBlockGrenzenBauen(art);
        return;
      }
      // BLOCK 1, KURZPROGRAMM: Startreihenfolge wie bisher (schwaechste Eignung zuerst,
      // Seiten verzahnt) -- das ISU-Kurzprogramm selbst wird ausgelost/nach Eignung
      // gesetzt, nur die KUER-Reihenfolge wird im echten Sport verdient. Nur die ersten
      // `kurzN` der `NBk` Elemente je Paar. ZWISCHENRANG und KUER: je Seite aufsteigend nach der Teilsumme des
      // Kurzprogramms (die Besten laufen zuletzt, E-F1); nur die restlichen `NBk-kurzN` Elemente. Alles bereits
      // vorberechnete `runden[]`, hier nur GELESEN -- kein rr().
      const gruppenKurz=baueGruppenJeSeite();
      buehneQueue=[];
      for(let blk=0;blk<BLK;blk++){
        const o=blk*NBk;
        const maxGrpKurz=Math.max(gruppenKurz[0].length,gruppenKurz[1].length);
        for(let gi=0;gi<maxGrpKurz;gi++){
          for(const seite of [0,1]){
            const grp=gruppenKurz[seite][gi];
            if(!grp)continue;
            for(let r=0;r<kurzN;r++)for(const u of grp)buehneQueue.push(u);
          }
        }
        const zwischenSumme=(grp)=>grp.reduce((s,u)=>
          s+u.runden.slice(o,o+kurzN).reduce((s2,r)=>s2+(r?r.punkte:0),0),0);
        const gruppenKuer=[0,1].map(seite=>
          gruppenKurz[seite].slice().sort((a,b)=>zwischenSumme(a)-zwischenSumme(b)));
        const maxGrpKuer=Math.max(gruppenKuer[0].length,gruppenKuer[1].length);
        for(let gi=0;gi<maxGrpKuer;gi++){
          for(const seite of [0,1]){
            const grp=gruppenKuer[seite][gi];
            if(!grp)continue;
            for(let r=kurzN;r<NBk;r++)for(const u of grp)buehneQueue.push(u);
          }
        }
      }
      buehneBlockGrenzenBauen(art);
      return;
    }

    // TALENTSHOW-AUFTRITTSREIHENFOLGE (PR S0, Talentshow-Konzept 17.09., Abschnitt 3.3/5):
    // wortgleich zum DUETT-Praezedenzfall direkt oberhalb, nur OHNE Fusion/Paarbildung --
    // in einer Talentshow tritt jeder Teilnehmer fuer sich auf, nicht als Paar. Schwaechste
    // Eignung zuerst, staerkste (der "Star") zuletzt, Seiten verzahnt, damit kein Team
    // geschlossen zuerst dran ist.
    //
    // RANGTREUE-NEUTRAL AUS DEMSELBEN GRUND WIE BEIM DUETT: die Warteschlange bestimmt
    // AUSSCHLIESSLICH, in welcher Reihenfolge bereits vollstaendig vorberechnete `runden[]`-
    // Eintraege aufgedeckt werden. stepBuehne() addiert je Enthuellung `u.summe+=r.punkte`
    // -- eine Summe ueber dieselbe Menge, also reihenfolgeunabhaengig -- und zieht dabei NIE
    // rr(). Laenge und Spieldauer bleiben identisch (12 Teilnehmer x rundenN Eintraege).
    // Deshalb liefert miss-alle-disziplinen.mjs eine bit-identische Zahl fuer Showcase.
    if(art.showcase){
      // S-F1 ("Casting und Show", Fable-Ideen Buehne-Auftritt 30.09., Klasse A) baute hier bis
      // zum 14.10. zwei Bloecke -- ein kurzer, durchmischter "Casting"-Durchgang aller zwoelf
      // Acts, dann die "Show" neu geordnet nach dessen Ergebnis. GESTRICHEN (Chris' Fable-
      // Konzept-Feedback 13.10., docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt
      // 3.1.6/9 Frage E6, Antwort 14.10. "ja"): genau dieser kurze, seitenverzahnte Casting-
      // Durchgang war das "Hin-und-her" zwischen allen zwoelf Acts, das Chris mit der
      // Matchup-Folge (Task #118, DisciplineStageNativeArena.tsx, "✨ VS"-Karte) fuer Showcase
      // bereits abgeschafft haben wollte -- ein Act tritt jetzt wieder nur EINMAL an, mit allen
      // `rundenN` Durchgaengen am Stueck, wie vor S-F1. Der Schlussplatz ("pimp slot") bleibt
      // dabei verdient, nur nicht mehr aus dem Casting-Ergebnis, sondern wie VOR S-F1 aus der
      // Aufstellung (aufsteigend nach Eignung) -- exakt die Doku-Vorgabe aus Abschnitt 3.1.6:
      // "nicht mehr aus dem Casting verdient, sondern aus der Aufstellung". Eiskunstlaufs E-F1
      // (Kurzprogramm/Kuer) bleibt unangetastet, s. EISKUNSTLAUF_KURZPROGRAMM_N oben -- nur das
      // gleichnamige S-F1 fuer Showcase faellt, Chris' Antwort galt nur ihm.
      //
      // RANGTREUE-NEUTRAL: dieselbe Warteschlange, nur ein Block statt zwei -- `runden[]` ist
      // laengst vollstaendig vorberechnet (s. Kommentar oben), die Reihenfolge der Enthuellung
      // aendert nichts an `u.summe`. miss-alle-disziplinen.mjs showcase bleibt bit-identisch.
      const jeSeiteAufsteigend=[0,1].map(seite=>
        TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>x.eig-y.eig));
      buehneQueue=[];
      // BUEHNE MEHR INHALT (29.11.): drei Auftrittsrunden zu je `blockN` Durchgaengen. Runde 1 wie bisher (aufsteigend nach
      // Eignung), Runde 2 und 3 je Seite aufsteigend nach dem Zwischenstand (die Fuehrenden treten zuletzt auf). Bei einem Block
      // genau die alte Folge. Rangtreue-neutral: nur die Reihenfolge der Enthuellung bereits gerechneter runden[].
      const NB=bnBlockN(art);
      for(let blk=0;blk<bnBloecke(art);blk++){
        const zwischen=(u)=>u.runden.slice(0,blk*NB).reduce((acc,r)=>acc+(r?r.punkte:0),0);
        const folge=blk===0?jeSeiteAufsteigend
          :jeSeiteAufsteigend.map(arr=>arr.slice().sort((x,y)=>zwischen(x)-zwischen(y)||x.eig-y.eig));
        const maxLen=Math.max(folge[0].length,folge[1].length);
        for(let i=0;i<maxLen;i++){
          for(const seite of [0,1]){
            const u=folge[seite][i];
            if(!u)continue;
            for(let r=0;r<NB;r++)buehneQueue.push(u);
          }
        }
      }
      buehneBlockGrenzenBauen(art);
      return;
    }

    // REIHENFOLGE. Rundenweise abwechselnd wie eine Setzliste — Durchgang 1 fuer alle,
    // dann Durchgang 2 — und innerhalb einer Runde wechseln sich die Seiten ab, damit
    // kein Team geschlossen zuerst dran ist.
    buehneQueue=[];
    for(let ri=0;ri<art.rundenN;ri++){
      for(let i=0;i<Math.max(mine.length,gegner.length);i++){
        if(i<mine.length)buehneQueue.push(TEILNEHMER.find(x=>x.side===0&&x.n===mine[i].n));
        if(i<gegner.length)buehneQueue.push(TEILNEHMER.find(x=>x.side===1&&x.n===gegner[i].n));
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
    if(info.umlauf||info.gauntlet){
      // BREAKING (01.12., Dauer-Regel "neu2"): Tag-Team nach Umlauf n (die Geraete werden haerter), Gauntlet nach Runde k von R. Stand = Lebende je Seite.
      const st=buehneStand();
      titel=info.umlauf?"Zwischenstand nach Umlauf "+k:"Zwischenstand nach Runde "+k+" von "+info.runden;
      stand=st.text; namen=[VEREIN[0].name,VEREIN[1].name];
      unter=info.umlauf?"Gleich: Umlauf "+(k+1)+" · die Geräte werden härter · Lebende"
        :"Gleich: Runde "+(k+1)+" · alle wieder bei vollen HP"+(info.haerter?" · die Geräte werden härter":"")+" · Lebende";
      feed(0,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+" (Lebende). "+unter.split(" · ")[0]+".",false,undefined,"zwischenstand");
    } else if(art.schach){
      const a=TEILNEHMER.find(u=>u.side===0&&u.brett===info.brett), b=TEILNEHMER.find(u=>u.side===1&&u.brett===info.brett);
      const st=a?schachMatchStandLaufend(art,a):{pa:0,pb:0};
      titel="Brett "+((info.brett??0)+1)+" · nach Partie "+k+" von "+P;
      stand=fmtBrettpunkte(st.pa)+" : "+fmtBrettpunkte(st.pb);
      namen=[a?a.n:VEREIN[0].name,b?b.n:VEREIN[1].name];
      // Mannschaft: derselbe laufende Stand wie im Kopf (buehneDuellStandText()).
      unter="Gleich: Partie "+(k+1)+" · Mannschaft "+buehneDuellStandText()+" "+buehneEinheitLabel(art);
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
      feed(0,titel+": "+VEREIN[0].name+" "+stand+" "+VEREIN[1].name+" ("+buehneEinheitLabel(art)+"). "+unter.split(" · ")[0]+".",
        false,undefined,"zwischenstand");
    }
    buehneZwischenstand={titel,stand,unter,namen,seit:buehneT,bis:buehneBlockPauseBis+0.6};
    // ANZEIGE (05.12.): die Tafel raeumt jedes laufende Zentrums-Banner (DOM-Callout, HUD-Einblender) sofort weg, statt es nur zu ueberdecken.
    try{ calloutAus(); }catch(e){}
    try{ if(hudEinblenderTimer)ptClear(hudEinblenderTimer); hudEinblenderOffen=null; const eb=document.getElementById("hudEinblender"); if(eb){ eb.classList.remove("an"); eb.hidden=true; } }catch(e){}
  }
  function zeichneBuehneZwischenstand(){
    const z=buehneZwischenstand;
    if(!z||!(buehneT<z.bis)||done)return;
    const ein=Math.min(1,(buehneT-z.seit)/0.25), aus=Math.min(1,(z.bis-buehneT)/0.35), al=Math.max(0,Math.min(ein,aus));
    // Unter der Bauchbinden-Zone (Banner oben in der Bildmitte), ueber der Buehnenmitte (Sichtpruefung 29.11.).
    // Schach: unter dem grossen Brett, ueber der Bedienleiste, Wettessen: zwischen Uhr und Tafel (die Esser bleiben frei).
    const art=BB(), mitte=art.schach?0.72:art.wettessen?0.35:art.gauntlet?0.5:0.56;
    // KOMPAKT (30.11., Dauer nach Kadergroesse): Showcase, Eiskunstlauf, Fechten, Tennis -- die Karte sitzt klein unten links, damit sie weder die
    // Spieler noch das Ereignis-Banner in der Mitte verdeckt (die Steuerleiste liegt rechts davon). Schach und Wettessen behalten ihre Karte.
    // Breaking (01.12.): die grosse Karte in der Mitte -- unten links liegt das Geraete-Feld, in der Pause bewegt sich nichts.
    if(!art.schach&&!art.wettessen&&!art.gauntlet){
      // I-Spy (01.12.): ueber dem Zug-Verlaufsstreifen am unteren Rand, nicht darauf.
      const kw=Math.min(W*0.3,300), kh=62, kx=8, ky=H-kh-(art.schatzsuche?70:8);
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
        const k=idx/N, key=(art.duell&&duellQueueNacheinander&&!art.tennis&&!art.fechten)?(u.brett+"|"+k):String(k);
        if(!gesehen.has(key)){ gesehen.add(key); g.set(q,{block:k, brett:art.duell?(u.brett??null):null}); }
      }
    });
    buehneBlockGrenzen=g;
  }

