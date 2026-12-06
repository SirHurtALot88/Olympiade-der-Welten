  // ================== DIE FOLTERBANK: ZEHN GERAETE, DIE IMMER SCHLIMMER WERDEN ==================
  // Chris am 13.09., woertlich: „evtl müssen wir dafür assets suchen wo die instrumente immer
  // schlimmer werden mit denen man foltert sowas wie sägen oder große hämmer etc weißt du?" und
  // „dass da so ein tisch ist mit 10 folterinstrumenten und die charaktere nutzen die dann sogar
  // und gehen zum tisch nehmen sie auf step by step und sie werden immer schlimmer".
  //
  // KEINE ASSET-SUCHE — aber NICHT, weil es keine Asset-Pipeline gaebe. Eine fruehere
  // Fassung dieses Kommentars behauptete das; sie war falsch und ist hier korrigiert.
  // NACHGESEHEN, NICHT VERMUTET: dieser Motor laedt sehr wohl echte PNG-Blaetter — A_TEILE aus
  // /sprites/arena/, SB_TEILE aus /sprites/buehne/, BK_TEILE aus /sprites/basketball/,
  // FK_TEILE aus /sprites/football/ (je ein new Image() pro Kachel, jeder Ordner mit eigener
  // quellen.json, Rueckfall ueber aDa() auf Primitive, wenn ein Blatt fehlt). Und
  // zeichneFalleTakeshi() ist gerade KEIN Primitivbeispiel, sondern einer der Hauptabnehmer
  // dieser Kacheln (aBild.burg_mauer, aBild.falle_tuer, aBild.falle_walze ...).
  //
  // Die zehn Geraete werden trotzdem von Hand gezeichnet, und zwar aus Einfachheit und
  // Gleichklang: sie sind ~15-40 px gross, muessen im Griff-Frame des Peinigers MITDREHEN und
  // zugleich flach auf dem Tisch liegen, und genau dafuer gibt es mit zeichneHantel() (rein
  // primitiv, kein drawImage) bereits das passende Vorbild im Haus. Ein eigenes Folter-Blatt
  // waere zehn neue Kacheln plus Lizenzrecherche fuer einen Effekt, den vier Pfade je Geraet
  // ebenso gut treffen. „Assets suchen" heisst hier also: zehn Geraete als einfache Primitive
  // ZEICHNEN, im selben Massstab wie die vorhandenen Requisiten.
  //
  // AUFBAU. Jede zeichne(c)-Funktion arbeitet in einem bereits verschobenen, gedrehten und
  // skalierten Koerperframe: Ursprung = GRIFF (die Hand), das Geraet reicht nach +x. Damit ist
  // dieselbe Funktion einmal fuer die Ablage auf dem Tisch und einmal fuer die Faust des
  // Peinigers verwendbar, ohne zweite Zeichenroutine.
  //
  // REIHENFOLGE = ESKALATION. 0 ist das mildeste, 9 das schlimmste; die beiden letzten sind
  // woertlich Chris' eigene Beispiele (Saege, grosser Hammer). Rein praesentational: keine
  // dieser Zahlen fliesst in rezept/wert()/punkte ein.
  const FOLTER_HOLZ="#6b4a2e", FOLTER_METALL="#aab4c4", FOLTER_GLUT="#ff6a2a";
  // DREI FAMILIEN (B1, Fable-Ideendokument 30.09., docs/design/
  // fable-ideen-heben-breaking-climbing-30-09.md Abschnitt 3, Paket 3): jedes Geraet gehoert
  // zu einer von drei Familien, die seit dieser Runde zusaetzlich bestimmt, WELCHER Kanal des
  // Ertragenden geprueft wird (s. gauntletRunde() unten) -- dasselbe hindernisTypen/
  // fallenKoennen-Prinzip, das Takeshi und Climbing schon fahren, nur erstmals auf der
  // Buehne. ZERMUERBUNG (langsam, anhaltend) prueft NERVEN, HIEB (kurz, scharf) prueft
  // TECHNIK, WUCHT (koerperlich, brechend) prueft SPITZENMOMENT -- die drei Kanaele, die das
  // Breaking-Rezept oben ohnehin schon fuehrt, kein neuer Kanal, keine Matrixaenderung.
  // `farbe` ist rein optisch (Tischbeschriftung/Ticker, s. zeichneBreaking()).
  //
  // NACHJUSTIERT (erster Messdurchgang): BRANDEISEN urspruenglich bei Wucht (4 Geraete),
  // nach dem power-Ueberschwung (s. GAUNTLET_FAMILIE_GEWICHT-Kommentar bei gauntletRunde())
  // zu Hieb verschoben -- WUCHT jetzt 3 Geraete (Keil/Saege/Vorschlaghammer), HIEB 4
  // (Rute/Peitsche/Brandeisen/Nagelkeule), ZERMUERBUNG weiter 3 (Strick/Daumenschraube/
  // Zange). Thematisch passt der kurze, scharfe Schmerz des Brandeisens ohnehin eher zu
  // HIEB als zur langsam brechenden WUCHT.
  const FOLTER_FAMILIE_FARBE={zermuerbung:"#8db3ff",hieb:"#ff9a4a",wucht:"#ff5a5a"};
  const FOLTER_GERAETE=[
    {name:"STRICK", familie:"zermuerbung", zeichne(c){
      c.strokeStyle="#c9b48a"; c.lineWidth=2; c.lineCap="round";
      c.beginPath(); c.moveTo(0,0); c.lineTo(8,0); c.stroke();
      c.beginPath(); c.arc(14,0,6,0,6.2832); c.stroke(); c.lineCap="butt";
    }},
    {name:"RUTE", familie:"hieb", zeichne(c){
      c.strokeStyle=FOLTER_HOLZ; c.lineWidth=2.4;
      c.beginPath(); c.moveTo(0,0); c.lineTo(6,0); c.stroke();
      c.strokeStyle="#8d6b41"; c.lineWidth=1.2;
      for(let i=0;i<3;i++){ c.beginPath(); c.moveTo(6,0); c.quadraticCurveTo(14,(i-1)*3,22,(i-1)*6); c.stroke(); }
    }},
    {name:"PEITSCHE", familie:"hieb", zeichne(c){
      c.strokeStyle="#3c3026"; c.lineWidth=3;
      c.beginPath(); c.moveTo(0,0); c.lineTo(7,0); c.stroke();
      c.strokeStyle="#5a4634"; c.lineWidth=1.6;
      c.beginPath(); c.moveTo(7,0); c.bezierCurveTo(15,-6,22,6,28,-2); c.stroke();
    }},
    {name:"DAUMENSCHRAUBE", familie:"zermuerbung", zeichne(c){
      c.fillStyle=FOLTER_METALL; c.fillRect(6,-6,10,12);
      c.strokeStyle="#7f8a9c"; c.lineWidth=1.4;
      c.beginPath(); c.moveTo(0,0); c.lineTo(6,0); c.stroke();
      c.beginPath(); c.moveTo(11,-9); c.lineTo(11,-6); c.stroke();
      c.beginPath(); c.arc(11,-11,3,0,6.2832); c.stroke();
    }},
    {name:"ZANGE", familie:"zermuerbung", zeichne(c){
      c.strokeStyle=FOLTER_METALL; c.lineWidth=2.2; c.lineCap="round";
      c.beginPath(); c.moveTo(0,-3); c.lineTo(12,-1); c.lineTo(24,-7); c.stroke();
      c.beginPath(); c.moveTo(0, 3); c.lineTo(12, 1); c.lineTo(24, 7); c.stroke();
      c.fillStyle=FOLTER_GLUT; c.globalAlpha=0.85;
      c.beginPath(); c.arc(24,-7,2,0,6.2832); c.fill();
      c.beginPath(); c.arc(24, 7,2,0,6.2832); c.fill();
      c.globalAlpha=1; c.lineCap="butt";
    }},
    {name:"BRANDEISEN", familie:"hieb", zeichne(c){
      c.strokeStyle="#4a4f59"; c.lineWidth=2.4;
      c.beginPath(); c.moveTo(0,0); c.lineTo(17,0); c.stroke();
      c.fillStyle=FOLTER_GLUT; c.fillRect(17,-5,8,10);
      c.globalAlpha=0.45; c.fillStyle="#ffb066"; c.fillRect(15,-7,12,14); c.globalAlpha=1;
    }},
    {name:"KEIL", familie:"wucht", zeichne(c){
      c.fillStyle=FOLTER_HOLZ; c.fillRect(0,-3,8,6);
      c.fillStyle=FOLTER_METALL;
      c.beginPath(); c.moveTo(8,-7); c.lineTo(26,0); c.lineTo(8,7); c.closePath(); c.fill();
      c.strokeStyle="#7f8a9c"; c.lineWidth=1; c.stroke();
    }},
    {name:"NAGELKEULE", familie:"hieb", zeichne(c){
      c.strokeStyle=FOLTER_HOLZ; c.lineWidth=3;
      c.beginPath(); c.moveTo(0,0); c.lineTo(13,0); c.stroke();
      c.fillStyle="#54402b"; c.beginPath(); c.ellipse(20,0,8,7,0,0,6.2832); c.fill();
      c.strokeStyle=FOLTER_METALL; c.lineWidth=1.6;
      for(let i=0;i<6;i++){ const a=i/6*6.2832;
        c.beginPath(); c.moveTo(20+Math.cos(a)*6,Math.sin(a)*5);
        c.lineTo(20+Math.cos(a)*12,Math.sin(a)*10); c.stroke(); }
    }},
    {name:"SÄGE", familie:"wucht", zeichne(c){
      c.fillStyle="#3c3026"; c.fillRect(0,-4,8,8);
      c.fillStyle=FOLTER_METALL;
      c.beginPath(); c.moveTo(8,-5); c.lineTo(30,-3); c.lineTo(30,2); c.lineTo(8,2); c.closePath(); c.fill();
      c.strokeStyle="#e6edf6"; c.lineWidth=1;
      c.beginPath();
      for(let i=0;i<9;i++){ c.moveTo(9+i*2.4,2); c.lineTo(10.2+i*2.4,6); }
      c.stroke();
    }},
    {name:"VORSCHLAGHAMMER", familie:"wucht", zeichne(c){
      c.strokeStyle=FOLTER_HOLZ; c.lineWidth=3.4;
      c.beginPath(); c.moveTo(0,0); c.lineTo(22,0); c.stroke();
      c.fillStyle="#8f99a9"; c.fillRect(21,-10,12,20);
      c.fillStyle="#6d7686"; c.fillRect(21,-10,4,20);
      c.strokeStyle="#c6cfdd"; c.lineWidth=1; c.strokeRect(21,-10,12,20);
    }}
  ];
  // ENTSAETTIGTE VORLAGE JE GERAET (Performance-Review 16.11.): das Geraet wird einmal mit
  // derselben Anfangs-Alpha (0,26 -- die Geraete setzen ihr globalAlpha teils selbst wieder auf 1,
  // das bleibt so erhalten) in ein Offscreen-Canvas gezeichnet, dort einmal durch
  // `grayscale(1)` geschickt und danach nur noch als Bild verwendet. Zweifache Aufloesung, damit
  // die duennen Linien beim Verkleinern nicht ausbluten. Ohne `ctx.filter`-Unterstuetzung bleibt das
  // Bild farbig -- wie vorher.
  const folterGrauCache=[];
  function folterGeraetGrau(i){
    let e=folterGrauCache[i]; if(e)return e;
    const S=2, ox=6, oy=14, w=48, h=28;
    const roh=document.createElement("canvas"); roh.width=w*S; roh.height=h*S;
    const g=roh.getContext("2d");
    g.scale(S,S); g.translate(ox,oy); g.globalAlpha=0.26;
    FOLTER_GERAETE[i].zeichne(g);
    const grau=document.createElement("canvas"); grau.width=roh.width; grau.height=roh.height;
    const g2=grau.getContext("2d");
    g2.filter="grayscale(1)"; g2.drawImage(roh,0,0); g2.filter="none";
    e={cv:grau,s:S,ox,oy}; folterGrauCache[i]=e;
    return e;
  }
  // Welches Geraet gehoert zu Durchgang `runde` (0-basiert) bei `rundenN` Durchgaengen?
  // Die Leiter wird auf die volle Breite der zehn Geraete gespreizt, damit der letzte
  // Durchgang IMMER beim Vorschlaghammer endet und der erste beim Strick beginnt — bei
  // rundenN:8 (heutiger Stand) bleiben zwei Sprossen uebersprungen; sie liegen trotzdem
  // sichtbar auf dem Tisch, weil der Tisch die GANZE Leiter zeigt, nicht nur die genutzten
  // Stufen („sie werden immer schlimmer" ist erst zu sehen, wenn man sieht, was noch kommt).
  const folterStufe=(runde,rundenN)=>{
    const n=Math.max(1,(rundenN|0)-1);
    return Math.max(0,Math.min(FOLTER_GERAETE.length-1,Math.round((runde|0)*(FOLTER_GERAETE.length-1)/n)));
  };
  // B4.2 (Broadcast-Optik-Recherche 27.09., Klasse A): QUAL-SKALA IM HOT-ONES-STIL. Zehn
  // FIKTIVE, steigende Zahlen (Doku B4.2: "etwa 'Qual 1.200 ... 2.000.000'"), eine je
  // FOLTER_GERAETE-Stufe -- die Leiter wird damit zur Zahl, die man vorher sieht, statt
  // nur "Stufe n/10" zu lesen. AUSDRUECKLICH KEINE SCHADENSZAHL (Doku-Wortlaut: "sollte die
  // Qual-Zahl keine Schadenszahl behaupten, also kein '+8%' auf der Tafel") -- der Schaden
  // je Geraet ist bis zu Breaking-Review P4 fuer alle zehn Stufen identisch
  // (GAUNTLET_SCHADEN_ERFOLG/FAIL), diese Zahlen fliessen in KEINE Formel ein, rein
  // dekorativ, grob am realen Scoville-Sprung von Mild bis Carolina Reaper orientiert.
  const QUAL_ZAHLEN=[1200,2500,6000,15000,40000,100000,250000,600000,1200000,2000000];
  const qualAnzeige=(n)=>n>=1000000?(n/1000000).toFixed(1).replace(".0","")+" Mio":
    n>=1000?Math.round(n/1000)+" Tsd":String(n);

  // ============ I-SPY: DREI RAEUME (I-1 "Jede Seite waehlt ihren Raum", Fable-Ideen
  // 30.09., docs/design/fable-ideen-arena-ispy-30-09.md Abschnitt 6/I-1, aufgegriffen
  // docs/design/i-spy-fable-empfehlung-02-10.md Abschnitt 8, gebaut 15.10. nach Chris'
  // Sammel-Freigabe "ja ueberall D, bau weiter") ====================================
  //
  // WAS. Drei benannte Raeume -- Archiv, Werkstatt, Salon --, alle mit denselben zwoelf
  // Fundort-POSITIONEN (x/y) und derselben STUFENMULTIMENGE (vier Stufe-1, sechs Stufe-2,
  // zwei Stufe-3 je Raum -- "dieselbe Stufenmultimenge" aus der Spezifikation), aber mit
  // verschobener ART-PUNKTMASSE: nur WELCHE Raetselart an einer Position liegt, wandert,
  // nie wie viele Fundorte es gibt oder was sie wert sind. Kein neues Attribut, kein neues
  // Rezept -- exakt der Spezifikations-Satz "Keins neu. Die Raumwahl verschiebt die
  // Verteilung der bestehenden Sub-Skills, nicht ihre Formeln."
  //
  // WERKSTATT ist unveraendert die bisherige, einzige Fundort-Liste (ISPY_FUNDORTE_
  // WERKSTATT ist BYTE-IDENTISCH zu `fundorte` vor dieser Aenderung) -- das haelt die
  // bereits gemessene Baseline (rho/Spiel 0,750, Pp 16,6/12,8, Kopfkommentar beim
  // `rezept` oben) unveraendert fuer jedes Team, das (ueber die KI-Standardwahl, s.u.)
  // in dieser Konfiguration landet; nichts an der bestehenden Abnahme wird rueckwirkend
  // veraendert.
  //
  // ARCHIV und SALON entstehen aus WERKSTATT durch Verschieben der BEIDEN STUFE-1-BLOECKE
  // (je ein Spiegelpaar à 10+10 Punkte, ISPY_PUNKTWERT[1]=10) -- NIE die Stufe-2/3-Bloecke
  // oder die beiden Mehrwege-Tresore (Mittelachse, `neben`-Paarung positionsgebunden, s.
  // Kommentar bei `fundorte` unten): Logik (Bloecke 0/4) und Mechanik (Bloecke 5/9) sind
  // die einzigen Arten mit einem SOLCHEN kleinen, verschiebbaren Block; Verhoer haelt nur
  // einen groesseren Stufe-2-Block (50 Punkte) und waere mit ihm allein zu grob verschoben
  // worden (16 statt ~8 Pp) -- deshalb wandert in jedem Raum ein KLEINER (20-Punkte-)Block,
  // nie der grosse. Jede Verschiebung bleibt dadurch symmetrisch (Spiegelpaare behalten
  // dieselbe Art auf beiden Haelften, SPIEGELSYMMETRIE bleibt gewahrt) und von aehnlicher
  // Groesse (~6,5 Pp Art-Punktmasse je Block, 20 von 310 Gesamtpunkten) -- naeher an der
  // in der Spezifikation genannten Groessenordnung ("±8 Pp... bedeutet grob ±3 Pp auf
  // Attributebene") als an einem Vielfachen davon. Ergebnis (volles Feld, zwoelf aktive
  // Fundorte, aus ispyPunktmasseAnteile()/ISPY_PUNKTWERT nachgerechnet): Archiv Logik
  // 48,4 % / Verhoer 35,5 % / Mechanik 16,1 % -- Werkstatt (unveraendert) Logik 41,9 % /
  // Verhoer 35,5 % / Mechanik 22,6 % -- Salon Logik 35,5 % / Verhoer 48,4 % / Mechanik
  // 16,1 %. Mechanik ist in KEINEM Raum die groesste Art fuer sich (das waere ein viel
  // groesserer Eingriff, s.o. "nie der grosse Block"), aber in Werkstatt klar am
  // hoechsten VERGLICHEN MIT den beiden anderen Raeumen (22,6 % gegen 16,1 % dort) --
  // genau das vergleicht die KI-Standardwahl unten (ispyWaehleRaumKI(), relativer
  // Vergleich der drei Team-Mittel, nicht ein absolutes "ist Mechanik hier die groesste
  // Art"). Alle drei Arten bleiben in jedem Raum mit positiver Masse vertreten (keine auf
  // Null) -- Spezifikations-Pflicht "alle drei Arten bleiben in jedem Raum, nur die
  // Gewichte wandern".
  //
  // PP-ABNAHME (CLAUDE.md, "die Eignungsmatrix ist gesperrt"): gemessen, nicht nur
  // behauptet -- `node scripts/messe-arena-einfluss.mjs i-spy 24` nach dem Bau, zwei
  // unabhaengige Saatstroeme, s. docs/design/i-spy-raumwahl-i1-15-10.md fuer die Zahlen.
  function ispyRaumAbgeleitet(basis,ueberschreibungen){
    return basis.map((f,idx)=>ueberschreibungen[idx]?{...f,art:ueberschreibungen[idx]}:f);
  }
  const ISPY_FUNDORTE_WERKSTATT=[
    {x:0.12,y:0.30,art:"logik",   stufe:1, hinweis:"mit dem Seil"},
    {x:0.30,y:0.18,art:"logik",   stufe:2, hinweis:"mit dem Kerzenleuchter"},
    {x:0.50,y:0.12,art:"logik",   stufe:3, neben:"FINGERFERTIGKEIT", hinweis:"mit der Pistole"},
    {x:0.70,y:0.18,art:"logik",   stufe:2, hinweis:"mit dem Dolch"},
    {x:0.88,y:0.30,art:"logik",   stufe:1, hinweis:"mit dem Rohr"},
    {x:0.20,y:0.62,art:"mechanik",stufe:1, hinweis:"im Weinkeller"},
    {x:0.38,y:0.80,art:"verhoer", stufe:2, hinweis:"die Köchin"},
    {x:0.50,y:0.55,art:"verhoer", stufe:3, neben:"LOGIK", hinweis:"der Gärtner"},
    {x:0.62,y:0.80,art:"verhoer", stufe:2, hinweis:"der Butler"},
    {x:0.80,y:0.62,art:"mechanik",stufe:1, hinweis:"auf der Terrasse"},
    {x:0.08,y:0.85,art:"mechanik",stufe:2,bild:"tuer", hinweis:"im Salon"},
    {x:0.92,y:0.85,art:"mechanik",stufe:2,bild:"tuer", hinweis:"in der Bibliothek"}
  ];
  // ARCHIV: der Mechanik-Block (Positionen 5/9, Stufe 1) wird zu Logik -- Logik gewinnt
  // einen kleinen Block, Mechanik verliert ihn, Verhoer bleibt unberuehrt.
  const ISPY_FUNDORTE_ARCHIV=ispyRaumAbgeleitet(ISPY_FUNDORTE_WERKSTATT,{5:"logik",9:"logik"});
  // SALON: derselbe Mechanik-Block UND der Logik-Block (Positionen 0/4, Stufe 1) werden
  // zu Verhoer -- Verhoer gewinnt beide kleinen Bloecke, Logik und Mechanik verlieren je
  // einen.
  const ISPY_FUNDORTE_SALON=ispyRaumAbgeleitet(ISPY_FUNDORTE_WERKSTATT,
    {0:"verhoer",4:"verhoer",5:"verhoer",9:"verhoer"});
  const ISPY_RAEUME={archiv:ISPY_FUNDORTE_ARCHIV, werkstatt:ISPY_FUNDORTE_WERKSTATT, salon:ISPY_FUNDORTE_SALON};
  const ISPY_RAUM_NAMEN={archiv:"Archiv", werkstatt:"Werkstatt", salon:"Salon"};

  // SEITENRAND (05.12., docs/design/arena-seitenleisten-05-12.md): im Arena-HUD des Hosts liegen die Spielerkarten der App links und rechts
  // ueber der Leinwand. Der Host misst ihre Breite und meldet sie in LOGISCHEN Leinwand-Pixeln (Breite 1240) ueber __arena.seitenRand(l, r);
  // die Buehnen-Zeichner halten ihre Seitenbloecke (Tafeln, Ketten, Balken, Kopf) innerhalb dieses Rands, der Hintergrund bleibt vollflaechig.
  // SEITEN_UNTEN_L/R = Unterkante des Kartenstapels (logisches y, 8er-Raster): was unter den Karten haengt und nicht nach innen kann, rueckt darunter.
  // 0/0 = kein Rand (Karten aus, Pod, Motor-Seite, Tests). Reine Anzeige: nie in rr(), nie in der Wertung.
  let SEITEN_RAND_L=0, SEITEN_RAND_R=0, SEITEN_UNTEN_L=0, SEITEN_UNTEN_R=0;
  const BUEHNE_ART={
    gewichtheben:{
      // MATRIX: power 28, charisma 23, health 16, determination 12, will 7, speed 6,
      // dexterity 6, stamina 2.
      //
      // Power fuer das Gewicht, aber Charisma fast genauso hoch — das ist die Ansage:
      // der Grenzversuch gelingt nicht allein durch Kraft, das Publikum traegt den Lifter
      // durch die letzten Kilo. Drei Versuche, ein verpatzter zaehlt NICHTS (failAbzug 0)
      // — echtes Gewichtheben kennt keine Teilpunkte fuer eine gerissene Hantel.
      // HEBEN-MOTOR (Gewichtheben-Plan, Schritt S1). `heben:true` ist die eine Weiche:
      // die sechs anderen Buehnen-Disziplinen laufen Zeichen fuer Zeichen weiter durch den
      // Durchgangs-Rechner, Gewichtheben durch baueHebenDuelle().
      //
      // rundenN ist jetzt 6 statt 3 — drei Versuche Reissen plus drei Versuche Stossen,
      // der reale Wettkampf. rundenDauer 1,55 s ergibt 12 Duell-Versuche a 1,55 s mal
      // sechs Duelle, also rund 112 s: laenger als die 60 s der anderen Buehnen, kuerzer
      // als Hockeys 240 s, und langsam genug, dass man eine Hantel sieht.
      label:"Gewichtheben", jeSeite:6, rundenN:6, rundenDauer:1.55, heben:true,
      failAbzug:0, failWort:"ungültig", erfolgWort:"gültig",
      // NACHGEZOGEN: erste Messung stand bei 64 Pp, weil Charisma (Matrixgewicht 23,
      // zweithoechster Wert) nur im risikofreien PUBLIKUM-Bonus sass — einem FLACHEN
      // Zuschlag, der immer kommt. Dexterity (Gewicht 6) sass dagegen in TECHNIK, der
      // Erfolgschance-Rolle, und gewann dadurch weit mehr Einfluss, als sein Gewicht
      // hergibt (15,7 % statt 6). Jetzt hat Charisma auch einen Platz in einer
      // erfolgsentscheidenden Rolle (NERVEN, TECHNIK) — passend zur Erzaehlung: das
      // Publikum traegt nicht nur mit, es hilft durch den Grenzversuch.
      // EIGENES SUB-SKILL-SET (Plan Teil 5). Die sieben Buehnen-Rollen sind fuer
      // AUFTRITTE gemacht — Durchgang, Jury, Publikum. Gewichtheben ist kein Auftritt,
      // sondern eine Versuchs-Zustandsmaschine: Ansage, Gelingen, Steigerung, Erholung
      // zwischen Reissen und Stossen. Fuenf Sub-Skills, jeder traegt genau einen Teil.
      //
      // CHARISMA SITZT ZWEIMAL, UND BEIDE MALE AUSGANGSWIRKSAM — genau die Lektion aus der
      // alten Fassung, die oben im Kommentar steht: im flachen PUBLIKUM-Zuschlag las
      // Charisma (Matrixgewicht 23) weit unter seinem Gewicht, Dexterity (6) ueber der
      // Erfolgschance weit darueber. NERVEN und ANSAGE entscheiden jetzt beide mit ueber
      // den Ausgang. STAMINA hat mit ERHOLUNG sein einziges Zuhause — klein, wie die
      // Matrix (2) es will: sechs Versuche sind kein Ausdauersport.
      //
      // Alle Zahlen PLATZHALTER bis zur Sondierung (Schritte S3/S4 des Plans).
      //
      // GEPRUEFT UND VERWORFEN (S3-Kalibrierrunde, gemessen vorher/nachher):
      // Power aus TECHNIK/ANSAGE zu nehmen (nur noch in LAST) und das Gewicht an
      // Dexterity/Speed/Determination/Charisma/Will umzuverteilen senkte die
      // Pp-Abweichung von 48 auf 33 — aber die Rezeptur traf disproportional das
      // Zielfeld dieser Sonde (Kader mit hohem Power-Anteil): Korridor-Gelingen fiel
      // BREIT (Reissen 1. Versuch 84,2 -> 82,3 %, Stossen 3. Versuch 45,3 -> 45,0 %),
      // Nullwertungen stiegen 3,1 -> 4,2 %, und rho (gesamt, jeSeite 6) sank leicht von
      // 0,800 auf 0,789 — eine Verbesserung bei Pp, aber eine Verschlechterung bei
      // Korridor UND Rangtreue. Nicht eingebaut (CLAUDE.md-Grundsatz: keine Aenderung,
      // die etwas vorher Gutes schlechter macht). Der Rezept-Split blieb danach wie von
      // Fable entworfen, bis zur Kalibrierrunde unten.
      //
      // KALIBRIERRUNDE 01.10. (docs/design/gewichtheben-pp-regression-befund-01-10.md,
      // docs/design/gewichtheben-kalibrierung-ansage-kanal-01-10.md): die Pp-Pflichtpruefung
      // bei korrektem n=48 ueber fuenf unabhaengige Saatstroeme lag im Mittel bei 24,9 Pp,
      // auf der Schranke statt sicher darunter (zwei von fuenf Stroemen ueber 25). Das
      // Abweichungsmuster war in JEDEM der fuenf Stroeme identisch: speed (Matrixgewicht nur
      // 6) trug durchgehend 11-12 % statt 6 % bei (+5 bis +6,3 Pp), power und charisma lasen
      // ebenfalls durchgehend ueber ihrem Gewicht, dexterity/will/health durchgehend darunter.
      //
      // DIAGNOSE: ANSAGE ist kein Sub-Skill wie die anderen vier, sondern ein Kanal mit
      // SECHS getrennten Hebeln auf das Endergebnis -- HEBEN_TAGESMAX_ANSAGE_K (skaliert die
      // Tagesmax-DECKE selbst, nicht nur eine Erfolgschance), HEBEN_ANSAGE_EROEFFNUNG (die
      // Eroeffnungshoehe), HEBEN_WAGNIS_ANSAGE_FLEX (dehnt den Risiko-Massstab GLEICH ZWEIMAL,
      // in mutDeckel UND in risikoMax), HEBEN_ANSAGE_SPRUNG (die Sprunggroesse) und
      // HEBEN_WAGNIS_ANSAGE_K (der kuehne-Versuch-Kilo-Bonus). TECHNIK/NERVEN/ERHOLUNG haben
      // dagegen je nur EINEN Hebel: eine kleine additive Verschiebung auf eine einzelne
      // Erfolgschance. ANSAGE ist dadurch der mit Abstand staerkste Kanal -- und seine alte
      // Besetzung (charisma 60/power 15/speed 25) legte diesen gesamten Hebel exakt auf die
      // drei Attribute, die SCHON ANDERSWO einen starken Kanal hatten (power in LAST, der
      // direkten Tagesmax-Basis; charisma in NERVEN) oder gar keinen eigenen brauchten (speed
      // war ohnehin schon in TECHNIK vertreten) -- waehrend dexterity/will/health, die drei
      // unterrepraesentierten Attribute, in ANSAGE ueberhaupt nicht vorkamen.
      //
      // FIX: speed komplett aus ANSAGE entfernt (sein Gewicht dort war der groesste
      // Einzeltreiber der Abweichung) und in TECHNIK verdoppelt, wo derselbe Anteil nur
      // ueber den schwachen Einzelhebel wirkt, statt ueber sechs starke. ANSAGE bekam im
      // Gegenzug eine kleine, verteilte Beimischung aus genau den drei unterrepraesentierten
      // Attributen (will/dexterity/health) plus einen Rest-speed, bei gleichzeitig
      // reduziertem power-Anteil (15->8, power bleibt der mit Abstand groesste Posten in
      // LAST) -- NICHT durch Entfernen von power/charisma aus ANSAGE (das war der oben
      // verworfene Versuch), sondern durch Umschichtung innerhalb des Kanals. Reine
      // Rezept-Prozente, keine der sechs ANSAGE-Konstanten oder sonst eine Koeffiziente
      // angefasst -- die Erfolgskurven, Deckel und Zuschlaege bleiben Zeichen fuer Zeichen,
      // wie sie waren, nur WELCHE Attribute ueber ANSAGE hineinwirken, hat sich verschoben.
      //
      // NACHGEMESSEN, fuenf unabhaengige Saatstroeme bei n=48 (vorher 21,4/27,5/26,6/24,5/
      // 24,7, Mittel 24,9): 8,5/10,0/11,4/10,1/7,9 Pp, Mittel 9,6 -- jeder einzelne Strom
      // klar unter der Schranke, keiner mehr auch nur in ihrer Naehe. rho (kaderfamilienfest,
      // 24 Spiele) stieg dabei von 0,849 auf 0,865 (Median je Spiel) und die Spannweite ueber
      // die Kaderfamilie schrumpfte von 0,228 auf 0,143 -- die Aenderung hat also nicht nur
      // Pp verbessert, sondern auch die Rangtreue stabiler gemacht, nicht schlechter.
      // Korridor (scripts/miss-gewichtheben-korridor.mjs, 200 Spiele) VOR/NACH im direkten
      // Vorher-Nachher-Vergleich auf demselben Lauf praktisch unveraendert: Reissen
      // 85,6/79,7/61,5 -> 85,8/79,9/61,8 %, Stossen 87,3/76,5/60,9 -> 87,7/76,0/61,5 %,
      // Nullwertungen 1,8 -> 1,8 %, Reissen-Anteil 46,7 -> 46,8 % (alle vier Werte weiterhin
      // im Zielkorridor) -- anders als beim oben verworfenen Versuch wird hier nichts
      // vorher Gutes schlechter.
      rezept:{
        LAST:     {power:60,health:25,determination:15},
        TECHNIK:  {dexterity:45,speed:70,determination:20,power:5},
        NERVEN:   {charisma:35,will:35,determination:20,health:10},
        ANSAGE:   {charisma:53,power:8,will:13,dexterity:9,health:10,speed:7},
        ERHOLUNG: {stamina:40,health:35,will:25}
      }
    },

    showcase:{
      // MATRIX: charisma 27, spirit 16, determination 14, power 11, intelligence 10,
      // dexterity 9, speed 8, health 3, torment 2.
      //
      // SHOWCASE:TRUE (PR S0, Talentshow-Konzept 17.09., docs/design/showcase-talentshow-
      // konzept-17-09.md Abschnitt 5): dasselbe Muster wie heben/duell/schach/tennis/
      // fechten oben -- eine eigene Schranke fuer buehnenBewegung()/zeichneBuehne(), damit
      // die vier Showcase-PRs (S0-S3) ihre eigenen Zweige bekommen, ohne den generischen
      // Rest (Wettessen, I-Spy) zu beruehren. Rezept/rundenN/rundenDauer/failAbzug bleiben
      // in dieser PR unangetastet (Abschnitt 4.1: rho 0,892 wird nicht angefasst).
      label:"Showcase", jeSeite:6, rundenN:5, rundenDauer:1.0, showcase:true,
      failAbzug:0.55, failWort:"verpatzt", erfolgWort:"reißt das Publikum mit",
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Showcase 28,4/
      // 29,3 Pp, VERLETZT). ERSTER ANLAUF (jede Rolle einzeln auf ihre EIGENE Matrix-Proportion
      // nachgezogen, s. Git-Historie) verschlimmerte die Zahl auf 43,7 Pp bei n=6 -- derselbe
      // Fehlertyp wie Tennis oben, nur staerker: Rollensondierung
      // (`sondiere-feldspiel-subskills.mjs showcase 6`, orthogonales Rezept: GRUNDLAGE 40,1 %,
      // TECHNIK 18,1 %, WAGNIS 9,7 %, SPITZENMOMENT 9,5 %, NERVEN 9,5 %, PUBLIKUM 8,8 %,
      // AUSDAUER 4,3 % mechanisches Gewicht) zeigte: `determination` (Matrixgewicht nur 14, das
      // DRITTSCHWERSTE Attribut) sass in VIER Rollen (GRUNDLAGE, TECHNIK mit 43 % Rollengewicht,
      // NERVEN, AUSDAUER) und summierte sich weit ueber die Matrix (gemessen +12,3 Pp), ebenso
      // charisma/spirit in je drei Rollen (+4,4/+5,1 Pp), waehrend power/intelligence/dexterity/
      // speed/health je nur in ein bis zwei schwachen Rollen sassen (-5,1/-3,2/-5,7/-4,2/-3,0 Pp).
      // GEAENDERT (Budget-Rechnung wie bei Tennis: Beitrag(Attribut) = Summe ueber Rollen von
      // Rollengewicht x Rollenanteil, Zielsumme = Matrixgewicht): GRUNDLAGE (40,1 %, unangetastet)
      // bleibt auf charisma47:spirit28:determination25 -- war bereits exakt matrix-proportional
      // fuer die drei schwersten Attribute und deckt allein schon 18,9/11,2/10,0 der Matrixziele
      // 27/16/14. TECHNIK (18,1 %) verliert determination KOMPLETT (der Hauptfund) und traegt
      // jetzt NUR intelligence10:dexterity9 (53:47 normiert) -- deckt beide fast vollstaendig
      // allein ab, vorher gar keine gemeinsame Heimat fuer dieses Paar. SPITZENMOMENT (9,5 %)
      // verliert charisma (das GRUNDLAGE/PUBLIKUM schon uebersaettigen wuerden) und traegt jetzt
      // power11:speed8 (58:42 normiert) -- ergaenzt WAGNIS fuer beide seltene Attribute. WAGNIS
      // (torment2:power11:speed8 = 10:52:38, unangetastet -- war schon exakt matrix-proportional,
      // s. GROESSTER-EINZELFUND-Historie unten). NERVEN (9,5 %) verliert intelligence (das
      // TECHNIK jetzt exklusiv haelt) und traegt spirit16:determination14:health3 (49:42:9
      // normiert) -- deckt den GRUNDLAGE-Rest fuer genau die zwei ueberdehnten Attribute plus
      // etwas health. PUBLIKUM (reiner Festzuschlag, 8,8 %) verliert spirit (schon durch
      // GRUNDLAGE/NERVEN gedeckt) und traegt charisma27:torment2:health3 (84:6:10 normiert) --
      // liefert den GRUNDLAGE-Rest fuer charisma plus die zwei leichtesten Attribute einen
      // zweiten, rauscharmen Kanal. AUSDAUER (spirit40:determination35:health25, unangetastet --
      // dead-channel-nah, s. Fechten-Kommentar oben zu buehneErfolgschance) blieb wie vor dem
      // ersten Anlauf.
      rezept:{
        GRUNDLAGE:    {charisma:47,spirit:28,determination:25},
        TECHNIK:      {intelligence:53,dexterity:47},
        WAGNIS:       {torment:10,power:52,speed:38},
        SPITZENMOMENT:{power:58,speed:42},
        NERVEN:       {spirit:49,determination:42,health:9},
        PUBLIKUM:     {charisma:84,torment:6,health:10},
        AUSDAUER:     {spirit:40,determination:35,health:25}
      }
    },

    eiskunstlauf:{
      // MATRIX: charisma 28, dexterity 18, spirit 16, awareness 14, speed 10,
      // intelligence 8, determination 6.
      //
      // RUNDENZAHL VERDOPPELT (07.09., Fable-Recherche
      // "fechten-eiskunstlauf-breaking-politur-recherche-07-09.md" Abschnitt 3.3/3.4):
      // Verlaesslichkeits-, kein Validitaetsproblem — die Saisonzahl (0,944) war schon vor
      // dieser Aenderung die hoechste aller drei Zieldisziplinen, nur das EINE Spiel war zu
      // laut (rho 0,792, knapp unter der 0,80-Schranke). Anders als bei Hockey (CLAUDE.md
      // warnt dort ausdruecklich vor mehr Ereignissen) hat bauBuehne() keine RNG-Kaskade —
      // jeder Durchgang ist ein unabhaengiger, vollstaendig im Voraus berechneter Erfolgs-/
      // Fehlschlag-Wurf, ein Lehrbuch-Fall fuer die Spearman-Brown-Formel. Gemessen
      // (kaderfest, live-save-Kaderfamilie): rho je Spiel 0,792 -> 0,875 (n=24) / 0,887
      // (n=96), beide klar ueber der 0,85-Zielmarke, bei kaum bewegter Saisonzahl
      // (0,944 -> 0,965/0,986) — genau das Muster einer reinen Reliabilitaetsverbesserung,
      // keiner Validitaetsaenderung. rundenDauer halbiert (0,85 -> 0,425), damit die
      // Gesamtdauer bei Chris' ~60-s-Ziel bleibt (12 x 6 x 2 x 0,425 s ≈ 61 s, vorher
      // 6 x 6 x 2 x 0,85 s ≈ 61 s). Nebenbefund: ein echtes Kuerprogramm (ISU-Wertung)
      // traegt rund 12-13 gewertete Elemente — rundenN:6 bildete strukturell nur ein halbes
      // Programm ab, rundenN:12 trifft die reale Groessenordnung deutlich besser. Fechten
      // (dieselbe Recherche) bleibt bewusst unveraendert — dort ist die Saisonzahl NIEDRIGER
      // (0,888) und der Rezeptumbau ausdruecklich fuer eine spaetere Runde zurueckgestellt.
      // DUETT (08.09., Fable-Recherche "eiskunstlauf-duett-paarlauf-recherche-08-09.md" /
      // Opus-Synthese "opus-synthese-eiskunstlauf-breaking-08-09.md" Abschnitt 3): bei
      // gerader tatsaechlicher Feldgroesse (bauBuehne(), s. dortigen "DUETT"-Kommentar)
      // laufen benachbarte Paare (nach `eig` sortiert) mit einem 80/20-Eigen-/Partneranteil
      // — `duett:true` ist die eine Weiche, analog zu `heben`/`duell` oben. Kein anderer
      // Buehnen-Achter (gewichtheben/showcase/breaking/wettessen/speed-schach/i-spy/
      // tennis/fechten) traegt dieses Flag.
      label:"Eiskunstlauf", jeSeite:6, rundenN:12, rundenDauer:0.425, duett:true,
      failAbzug:0.35, failWort:"stürzt", erfolgWort:"landet sauber",
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): EIN multiplikativer Zeilenschritt gegen die
      // GEMESSENEN Anteile -- jede Zelle eines Attributs mal (Matrix/Ist)^0,6, je Rolle wieder
      // auf 100 normiert (Mittel beider Saatstroeme vorher: dexterity 24,5 % gegen Matrix 18,
      // charisma 23,8 % gegen 28, speed 5,5 % gegen 10). Gemessen (messe-arena-einfluss.mjs
      // eiskunstlauf 48): Pp 18,8/19,8 -> 10,6/12,0 (Saatversatz 0 / 10 000 000), Gegenprobe auf
      // dem ungesehenen Strom 20 000 000: 11,2. rho je Spiel (miss-alle-disziplinen.mjs 24
      // eiskunstlauf) 0,912 -> 0,927, Spannweite 0,021, Saison 0,965.
      rezept:{
        GRUNDLAGE:    {charisma:54,spirit:30,dexterity:16},
        SPITZENMOMENT:{dexterity:36,speed:41,awareness:23},
        TECHNIK:      {dexterity:38,awareness:37,intelligence:25},
        PUBLIKUM:     {charisma:71,spirit:29},
        NERVEN:       {determination:42,awareness:30,intelligence:28},
        AUSDAUER:     {spirit:43,determination:31,dexterity:26},
        WAGNIS:       {speed:57,dexterity:22,awareness:21}
      }
    },

    breaking:{
      // MATRIX: will 28, torment 22, health 18, power 10, determination 10, stamina 8,
      // dexterity 2, intelligence 2. KEIN Charisma — anders als die anderen drei
      // Buehnen-Disziplinen traegt hier nicht das Lächeln, sondern die Praesenz im
      // Battle. Publikum speist sich deshalb aus Wille und Torment, nicht aus Charisma.
      // RUNDENZAHL VERDOPPELT (07.09., dieselbe Fable-Recherche wie bei Eiskunstlauf oben,
      // Abschnitt 4.3/4.4): derselbe Verlaesslichkeitsbefund, kleinerer Puffer — Breaking
      // stand bei rho je Spiel 0,804, nur 0,004 ueber der Schranke, bei einer Saisonzahl von
      // 0,937 (zweithoechste der drei Zieldisziplinen). Gemessen: rho je Spiel 0,804 -> 0,869
      // (n=24) / 0,873 (n=96), beide ueber der 0,85-Zielmarke, Saisonzahl kaum bewegt
      // (0,937 -> 0,951/0,958). rundenDauer halbiert (1,25 -> 0,625), Gesamtdauer bleibt bei
      // 60 s (8 x 6 x 2 x 0,625 s = 60 s, vorher 4 x 6 x 2 x 1,25 s = 60 s). Nebenbefund: ein
      // Breaking-Throw (WDSF-/Olympia-Bewertung) besteht aus mehreren Bewertungsmomenten
      // (Einstieg, Power-Move, Freeze/Ausstieg) ueber typischerweise mehr als einen Durchgang
      // — rundenN:4 bildete kaum mehr als einen Move-Zyklus ab, rundenN:8 sind zwei.
      // rundenDauer 0,625 -> 0,35 (22.09., Gauntlet-Kalibrierrunde): das 120-simulierte-
      // Sekunden-Messfenster (MOTOREN.breaking.lauf()) begrenzt, wie viele Zuege insgesamt
      // enthuellt werden koennen (120/rundenDauer) -- der Gauntlet braucht bei hoeherem
      // GAUNTLET_HP_MAX (s.u.) spuerbar mehr Zuege als die alten, festen acht je Teilnehmer
      // (bis zu elf Ausscheiden in einer Kette statt zwoelf unabhaengiger Achter-Auftritte).
      // Ohne diese Senkung waere ein Teil der Kette im Extremfall (fast alle 12 Kaempfer
      // ausgeschieden) nach 120 s noch nicht enthuellt gewesen -- u.summe haette dann nur den
      // enthuellten Teil gezaehlt, ein stiller Messfehler statt einer echten Rezeptzahl.
      label:"Breaking", jeSeite:6, rundenN:8, rundenDauer:0.35,
      // GAUNTLET STATT AUFTRITT (22.09., Chris' Sprachnachricht, woertlich): „breaking point
      // faend ich vermutlich besser wenn da spieler 1 vs 1 kaempft und der sieger kaempft dann
      // vs spieler 2 aus dem anderen team usw. so kann zb ein starker spieler auf slot 6 noch
      // mal richtig aufholen und spieler 4 5 und 6 vom gegner besiegen. die HP nimmt er
      // natuerlich mit in die folgerunde, geht also angeschlagen in die kaempfe rein, wer
      // uebrig bleibt scored einen punkt." Ersetzt den bisherigen WERTUNG_AUFTRITT-Ablauf
      // (zwoelf unabhaengige Einzelauftritte, je art.rundenN feste Durchgaenge, s. der
      // generische Block in bauBuehne() unten) durch eine ECHTE Kette: Team-Slot 1 gegen
      // Team-Slot 1 (feste Aufstellungsreihenfolge, s. `mine`/`gegner`), der Sieger bleibt MIT
      // SEINEM AKTUELLEN HP-STAND im Ring (kein Reset) und tritt gegen den naechsten noch
      // nicht angetretenen Kaempfer des VERLIERER-Teams an, bis ein Team komplett aufgebraucht
      // ist. `gauntlet:true` ist die eine Weiche (baueGauntlet(), s. dort, analog zu
      // `heben`/`schatzsuche` oben) -- rezept/failAbzug/erfolgWort/failWort bleiben WOERTLICH
      // unveraendert, dieselbe Ertragende-Pruefung wie im generischen Auftritt-Block laeuft pro
      // Zug weiter (gauntletRunde(), reine Extraktion), nur jetzt so oft, wie ein Teilnehmer
      // tatsaechlich im Ring steht, statt einer festen Zahl. `u.summe` (die Zahl, die
      // MOTOREN.breaking.wert() liest, also die Rangtreue misst) bleibt deshalb unveraendert
      // "die Summe der eigenen Punkte" -- s. baueGauntlet()-Kommentar fuer die volle Herleitung
      // und die Vorher/Nachher-Kalibrierung in der PR-Beschreibung.
      gauntlet:true,
      // EIGENES BUEHNENBILD "BREAKING CYPHER" (Fable-Recherche
      // docs/design/breaking-folter-survival-visuelle-identitaet-recherche-08-09.md, Opus-
      // Synthese docs/pm-briefings/opus-synthese-eiskunstlauf-breaking-08-09.md, Umsetzung
      // 08.09.): cypher:true schaltet zeichneBuehne() auf zeichneBreaking() um -- dieselbe
      // Weiche wie heben/schach oben, dritte Instanz desselben Musters. Uebersetzt die
      // kanonische, bereits produktive React/SVG-Buehne
      // (app/foundation/discipline-stage/arena/disciplines/breaking.tsx: lila Druck-Arena,
      // vier Ring-Zonen GEBROCHEN/SCHMERZGRENZE/STONE FACE/MIND FORTRESS, zentraler
      // SURVIVOR-Spotlight) in Canvas-Primitiven. Rein zeichnerisch: rezept/failAbzug
      // bleiben unveraendert, keine Formel wird beruehrt.
      cypher:true,
      // WORTWAHL FOLTER STATT BREAKDANCE (13.09.). Chris, woertlich: „das ist doch quasch
      // sett den move oder so klingt wie breakdance" — und zur Klarstellung des Konzepts:
      // „wir hatten schon clarified dass breaking NICHT breakdance ist sondern ein foltern!!!!
      // […] einer schmerz zufügt der andere muss es aushalten dann ist wieder der andere dran
      // bis einer aufgibt". Die alten Worte („setzt den Move" / „Move bricht ab") stammten aus
      // dem Breakdance-Missverstaendnis und waren die EINZIGE Stelle, an der dieses Vokabular
      // noch im Ticker und in der Wertungstabelle sichtbar war — die sechs Slot-Namen
      // (SLOTS_JE_DISC.breaking: Bruchpunkt/Standhalten/Steingesicht/Aushalten/Zermuerbung/
      // Unbroken) und die vier Ring-Zonen tragen die Folter-Erzaehlung laengst.
      //
      // RANGTREUE-NEUTRAL PER BAUART, nicht per Hoffnung: erfolgWort/failWort werden im
      // gesamten File AUSSCHLIESSLICH ueber `art.erfolgWort`/`art.failWort` gelesen und
      // immer nur gegen sich selbst verglichen (:11549/:11552 schreiben `ereignis`,
      // :12254/:12423/:13127/:13128/:13157/:13632/:13700/:12547 vergleichen dagegen) —
      // kein einziger Vergleich gegen ein Stringliteral. Der Wert ist ein Etikett, kein
      // Eingabewert. Nachgemessen (miss-alle-disziplinen.mjs 24, alle zwanzig): bit-identisch.
      failAbzug:0.55, failWort:"bricht ein", erfolgWort:"hält stand",
      // NACHGEZOGEN: erste Messung stand bei 68,4 Pp. Dexterity (Matrixgewicht 2, quasi
      // irrelevant) sass in TECHNIK, der Erfolgschance-Rolle, und las dadurch 26,2 % —
      // mehr als Wille (28, der Hoechstwert). Torment (22, zweithoechster Wert) sass NUR
      // in den beiden nicht erfolgsgebundenen Rollen (SPITZENMOMENT, PUBLIKUM, WAGNIS)
      // und blieb bei 11,7 %. Jetzt traegt Torment auch die Erfolgschance mit, Dexterity
      // bleibt nur dort, wo die Matrix ihm ueberhaupt ein Gewicht gibt.
      //
      // GAUNTLET-KALIBRIERRUNDE (23.09., Review-Fund auf PR #1015): dieses Rezept ist eine
      // WOERTLICHE Extraktion aus der alten Auftritt-Mechanik (s. gauntletRunde()-Kommentar
      // oben) und trug deren vorbestehende Pp-Abweichung (26,8 Pp) unveraendert in den
      // Gauntlet — dort gemessen 32,5 Pp (n=6, systematisch zu guenstig, s. CLAUDE.md/
      // Handbuch 3.2: kleine Stichproben LESEN NIEDRIGER als der wahre Wert, nie hoeher).
      // URSACHE, NACHGEDACHT VOM FORMELBAU HER (nicht nur vom Rezept): TECHNIK/NERVEN
      // speisen `erfolg` in gauntletRunde() — und Erfolg entscheidet nicht nur ueber
      // GAUNTLET_SCHADEN_ERFOLG/FAIL (10 vs. 24 HP), sondern damit auch, wie lange ein
      // Ueberlebender im Ring bleibt und WIE VIELE eigene Zuege (also wie viel `u.summe`)
      // er ueberhaupt noch sammelt — ein Attribut in TECHNIK/NERVEN wird also nicht nur
      // ueber seinen Formel-Koeffizienten gehebelt, sondern zusaetzlich ueber die
      // Ueberlebensdauer VERSTAERKT (exakt der Mechanismus, der oben schon Dexterity bei
      // nur 2 Matrixpunkten auf 26,2 % trieb). Wille sass VOR dieser Runde in FUENF der
      // sieben Kanaele (GRUNDLAGE, TECHNIK, NERVEN, SPITZENMOMENT, PUBLIKUM) — darunter
      // BEIDE erfolgsgebundenen — und nahm sich dadurch einen Grossteil dieses Hebels,
      // obwohl die Matrix ihm mit 28 nur den ERSTEN Platz gibt, nicht die alleinige Rolle.
      // Torment (22) sass dagegen in KEINEM linearen, immer wirkenden Kanal (GRUNDLAGE) und
      // Power/Determination (je 10) kamen praktisch nur in den am staerksten verduennten
      // Kanaelen vor (SPITZENMOMENT/WAGNIS mit Faktor 0,35*(0,4+WAGNIS*0,006), s. Formel).
      //
      // NEUES REZEPT, PRINZIP STATT FEINJUSTAGE: jedes Attribut bekommt HOECHSTENS EINEN
      // der beiden erfolgsgebundenen (verstaerkten) Kanaele TECHNIK/NERVEN, nie beide —
      // Wille (28) und Torment (22), die beiden Matrix-Hoechstwerte, teilen sich die beiden
      // Kanaele zwischen NERVEN und TECHNIK, statt dass Wille beide dominiert. GRUNDLAGE
      // (immer wirkender Basiswert, Koeffizient 0,7) und PUBLIKUM (immer wirkender
      // Festbonus, Koeffizient 0,12) bilden jetzt zusammen die "sichere", nicht durch
      // Ueberlebensdauer verstaerkte Basis und sind zueinander proportional zur Matrix
      // gesetzt (Wille:Torment:Health:Stamina 28:22:18:8 in GRUNDLAGE, 28:22 in PUBLIKUM).
      // Power (10) bekommt in SPITZENMOMENT/WAGNIS jetzt sein eigenes Hauptgewicht statt
      // Torments drittem/viertem Kanal, Determination (10) bekommt neben TECHNIK zusaetzlich
      // AUSDAUER als zweiten, unverstaerkten Kanal. Dexterity (2) bleibt wie zuvor NUR in
      // WAGNIS, dem am staerksten verduennten Kanal — genau die Lehre aus der vorigen Runde.
      // ZWEITER SCHLIFF (23.09., Nachmessung n=4): erster Anlauf des neuen Rezepts (s.
      // vorherige Fassung im Git-Verlauf) mass 26 Pp -- Torment las 30 % gegen ein
      // Matrixgewicht von 22 (+8,0), Health 13,2 % gegen 18 (-4,8), Power 7,8 % gegen 10
      // (-2,2). Torment aus GRUNDLAGE/PUBLIKUM/TECHNIK etwas zurueckgenommen, der frei
      // werdende Anteil auf Health (GRUNDLAGE) und Power (TECHNIK zusaetzlich zu
      // SPITZENMOMENT/WAGNIS) verteilt.
      //
      // DRITTER SCHLIFF (23.09., Nachmessung n=4): der zweite Anlauf (s. Git-Verlauf) mass
      // 16,7 Pp (deutlich unter der 25er-Schranke) -- Power hatte jetzt ueberzogen (16,2 %
      // gegen 10, +6,2), weil es in DREI Kanaelen (SPITZENMOMENT/TECHNIK/WAGNIS) zu stark
      // vertreten war. Power in allen drei Kanaelen zurueckgenommen (zugunsten von Wille in
      // SPITZENMOMENT, Determination in TECHNIK, Dexterity in WAGNIS), Stamina zusaetzlich
      // ein Stueck GRUNDLAGE gegeben (war mit -2,4 die zweitgroesste verbleibende Luecke).
      // `n=4` ist eine bewusst kleine Stichprobe fuer die Kalibrierung selbst (schnelle
      // Iteration in dieser stark ausgelasteten Sandbox); die Abnahme-Pflichtzahl fuer die
      // PR-Beschreibung kommt aus zwei groesseren, unabhaengigen Saatstaemmen.
      //
      // VIERTER SCHLIFF (Paket 3, Fable 30.09., B1/gauntletRunde()): seit B1 ist TECHNIK nicht
      // mehr NUR eine Punktbonus-Quelle, sondern fuer die Hieb-Familie auch ein direkter
      // Erfolgschance-Kanal -- power sass damit gleichzeitig in SPITZENMOMENT (Wucht-Familie,
      // ebenfalls Erfolgschance) UND TECHNIK (Hieb-Familie), also ZWEIFACH im
      // Ueberlebensdauer-Hebel. Gemessen: power 17,9/18,3 % gegen Matrix 10 (+7,9/+8,3 Pp),
      // health 12,9 % gegen 18 (-5,1), rho 0,808->0,784 (unter die Schranke). Power aus TECHNIK
      // genommen (0 statt 15), die freien 15 Punkte proportional auf torment/determination
      // verteilt (50:35 -> 59:41) -- power sitzt jetzt nur noch in SPITZENMOMENT/WAGNIS, nicht
      // mehr zusaetzlich in TECHNIK. Zusammen mit `GAUNTLET_FAMILIE_GEWICHT` 0,5->0,35 (s. dort)
      // und der Wucht-Familie 4->3 Geraete (s. FOLTER_GERAETE oben) die Gegenmessung fuer die
      // PR-Beschreibung.
      //
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): bis hierher kam intelligence (Matrixgewicht 2)
      // in KEINER der sieben Unterfertigkeiten vor -- seine Zeile war unloesbar, es trug faktisch
      // 0 statt 2 (gefunden von tests/buehne-rezept-budget-guard.test.ts, PR #1470). Jetzt sitzt
      // es mit 6 in NERVEN (der "MIND FORTRESS"-Zone: wer den Schmerz durchschaut, haelt laenger).
      // Zugleich ein multiplikativer Zeilenschritt gegen die GEMESSENEN Anteile (Mittel beider
      // Saatstroeme vorher: health 13,1 % gegen 18, determination 13,2 % gegen 10, will 29,5 %
      // gegen 28, power 11,5 % gegen 10): jede Zelle eines Attributs mal (Matrix/Ist)^0,6, je
      // Unterfertigkeit wieder auf 100 normiert. Gemessen (messe-arena-einfluss.mjs breaking 48,
      // Saatversatz 0 / 10 000 000): Pp 14,3/13,9 -> 12,5/10,2, intelligence 0 -> 0,8/1,2 %;
      // rho je Spiel (miss-alle-disziplinen.mjs 24 breaking) 0,867 -> 0,860, Spannweite 0,169 --
      // die Bewegung liegt weit innerhalb des Kaderrauschens.
      rezept:{
        GRUNDLAGE:    {will:32,torment:19,health:34,stamina:15},
        SPITZENMOMENT:{power:54,will:46},
        TECHNIK:      {torment:63,determination:37},
        PUBLIKUM:     {will:59,torment:41},
        NERVEN:       {will:42,health:52,intelligence:6},
        AUSDAUER:     {stamina:69,determination:31},
        WAGNIS:       {power:41,dexterity:59}
      }
    },

    wettessen:{
      // MATRIX: will 26, health 22, stamina 22, determination 16, intelligence 8,
      // torment 6. Auch hier kein Charisma — das Publikum feuert an, aber es ist der
      // eigene Wille, der den naechsten Bissen nimmt.
      //
      // EIGENES BUEHNENBILD (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.a;
      // umgebaut auf die "Coney-Island-Tafel" nach dem Opus-Gegencheck 23.09.,
      // docs/design/wettessen-format-opus-gegencheck-23-09.md): wettessen:true schaltet
      // zeichneBuehne()/buehnenBewegung() auf zeichneWettessen()/stepWettessen() um — eine
      // lange Bankett-Tafel zum Publikum, Wendetafeln in Wuerstchen, eine laufende 10:00-Uhr
      // und ein Kopf-an-Kopf-Spotlight-Band statt der generischen Zwei-Reihen-Darstellung,
      // s. dortige Kommentare. Dasselbe Muster wie BUEHNE_ART.fechten/.tennis/.showcase:
      // rein deskriptiv, ohne Wirkung auf rezept/wert()/rundenN/failAbzug/failWort/
      // erfolgWort.
      //
      // rundenN 8 -> 10 (S4, EINZIGE Zahlenaenderung des Gegenchecks): hebt rho je Spiel in
      // beiden gemessenen Saatstroemen (Abschnitt 3.4: 6v6 0,845->0,883 und 0,872->0,902,
      // 4v4 0,794->0,819 und 0,797->0,822) und senkt die Pp-Abweichung von 13,8 auf 7,8
      // (Abschnitt 3.3) -- der Spearman-Brown-Fall wie Eiskunstlauf/Breaking, weil Wettessen
      // unabhaengige, vorab gewuerfelte Durchgaenge hat statt einer RNG-Kaskade wie Hockey.
      // Zehn Durchgaenge sind zugleich das realistische Mass: zehn Minuten, ein Durchgang je
      // Minute (Nathan's, s. Gegencheck Abschnitt 1.1).
      //
      // rundenDauer 60/rundenN=6: MIT S3 (buehneGruppenGroesse, s. bauBuehne()/stepBuehne())
      // enthuellt ein Tick nicht mehr EINEN Esser, sondern eine GANZE Runde (alle Esser
      // beider Seiten) -- die Gesamtlaenge des Auftritts haengt deshalb nur noch an rundenN,
      // nicht mehr an jeSeite. 60 s ist derselbe Gesamtrahmen, auf den auch die anderen
      // Duell-Buehnen normiert sind (BUEHNE_ART.tennis/."speed-schach"/.fechten/."i-spy":
      // rundenDauer=60/(rundenN*jeSeite*2)) -- hier reicht die einfache Form, weil die
      // Gruppierung den Faktor jeSeite*2 bereits aus der Rechnung nimmt. Eine Runde = eine
      // Spielminute, sechs Sekunden Bildschirmzeit dafuer.
      // mauer:true (04.10., Nachtkonzept K1/K2): eigene Weiche fuer den Fuellstand-Rechner
      // wettessenMauerSetz() — Muster `heben`/`gauntlet`/`schatzsuche`. Wirkt NUR, solange
      // BUEHNE_FLAGS.wettessenMauer>=1; bei 0 (Standard) laeuft Wettessen unveraendert durch den
      // generischen Auftritt-Block in setz(). Die fuenf anderen Buehnen tragen das Flag nicht
      // und bleiben in jedem Fall unberuehrt (ihr `ermued` bleibt).
      label:"Wettessen", jeSeite:6, rundenN:10, rundenDauer:60/10, wettessen:true, mauer:true,
      failAbzug:0.65, failWort:"muss kurz pausieren", erfolgWort:"schlingt durch",
      rezept:{
        GRUNDLAGE:    {stamina:40,health:35,will:25},
        SPITZENMOMENT:{torment:45,will:30,determination:25},
        TECHNIK:      {intelligence:45,determination:30,health:25},
        PUBLIKUM:     {will:50,determination:50},
        NERVEN:       {will:45,health:35,determination:20},
        AUSDAUER:     {stamina:50,health:30,will:20},
        WAGNIS:       {torment:50,stamina:30,intelligence:20}
      },
      // WERTUNGSTABELLE (Plan Abschnitt 4.2): nur die Woerter — Spalten kommen aus
      // WERTUNG_AUFTRITT. "Pause" ist Chris' eigenes Wort fuer failWort.
      // Feld heisst `wertungTabelle` (nicht `wertung`), um mit PR #807s `BAHN_ART.*.wertung`
      // (String-Wertungsmodus fuer bahnTeamstand) nicht zu kollidieren, s. Review 06.09.
      //
      // FUSS UM DIE WUERSTCHEN-SPALTE ERGAeNZT (S2, Coney-Island-Tafel, 23.09.): "Durchgang"
      // heisst nach S3/S4 dasselbe wie "Minute" (ein Durchgang je Minute, s.
      // BUEHNE_ART.wettessen.rundenN/rundenDauer oben) -- der Fusstext nennt jetzt beide
      // Worte, und die letzte Zeile erklaert die neue "Wü"-Spalte, die keine eigene Wertung
      // ist (s. Kommentar bei WERTUNG_AUFTRITT()).
      wertungTabelle:{failKopf:"Pause",
        // W-F2 (01.10.): die Zusatzspalte rechnet "Pkt" in die Einheit des GERICHTS DES
        // SPIELTAGS um, nicht mehr fest "Würstchen" -- der Fusstext bleibt deshalb
        // dish-neutral formuliert (der Spaltenkopf selbst zeigt die jeweilige Einheit, s.
        // WERTUNG_AUFTRITT()).
        fuss:"Jeder Durchgang (eine Minute am Tisch) bringt Punkte; „Pause\" zählt, wie oft er kurz aussetzen musste (die Minute zählt dann nur 65 %). „Abfall\" vergleicht die späten Minuten mit den frühen — wer hinten raus einbricht, steht hier im Minus. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt. Die letzte Spalte rechnet „Pkt\" nur in die Einheit des heutigen Gerichts um (Anzeige, keine eigene Wertung)."}
    },

    "speed-schach":{
      // MATRIX: intelligence 28, awareness 21, determination 14, will 14, speed 10,
      // dexterity 7, charisma 6.
      //
      // DUELL STATT EINZELAUFTRITT (Fables Rat, kein fuenfter Motor): Brett i ist mein
      // Teilnehmer i gegen Gegner i, wie ein Schach-Mannschaftskampf mit mehreren
      // Brettern. Dieselbe Punkteformel wie ueberall — nur die Auswertung ist jetzt
      // relativ (Vorteil = eigene Punkte minus die des Gegners je Zug), nicht absolut.
      // EIGENES BUEHNENBILD (Fable-Plan 05.09., Teil A, nach dem art.heben-Muster):
      // schach:true schaltet zeichneBuehne() auf zeichneSchach() um — Fokus-Brett samt
      // Figuren statt der Reihen-Darstellung. Rein zeichnerisch: rezept/vorteil/duell
      // bleiben unveraendert, das Brett zeigt nur eine plausible Zugfolge dazu.
      label:"Speed-Schach", jeSeite:6, rundenN:10, rundenDauer:60/(10*6*2), duell:true, schach:true,
      failAbzug:0.55, failWort:"verliert Zeit am Zug", erfolgWort:"findet den starken Zug",
      rezept:{
        GRUNDLAGE:    {intelligence:45,awareness:35,determination:20},
        SPITZENMOMENT:{intelligence:40,determination:35,awareness:25},
        TECHNIK:      {intelligence:40,awareness:35,dexterity:25},
        PUBLIKUM:     {charisma:55,will:45},
        NERVEN:       {will:45,determination:30,speed:25},
        AUSDAUER:     {will:40,determination:35,speed:25},
        WAGNIS:       {speed:45,dexterity:30,charisma:25}
      },
      // WERTUNGSTABELLE (Plan Abschnitt 4.1): nur die Woerter — Spalten kommen aus
      // WERTUNG_DUELL. Sortierung nach Brett statt Punkten ist der Default (Chris'
      // Entscheidung, 06.09.), gilt also automatisch mit.
      // Feld heisst `wertungTabelle` (nicht `wertung`), s. Kommentar bei Wettessen oben.
      wertungTabelle:{duellWort:"Brett", erfolgKopf:"Stark", failKopf:"Zeit−",
        fuss:"„Pkt\" sind die eigenen Zugpunkte (das Maß der Rangtreue), „Vort\" der laufende Vorteil am Brett gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Zug entschieden: + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."}
    },

    "i-spy":{
      // MATRIX: intelligence 18, torment 17, spirit 13, will 12, charisma 9,
      // determination 8, speed 8, dexterity 8, awareness 5, health 2. Zehn Attribute mit
      // Gewicht — die breiteste Matrix aller zwanzig Disziplinen. KEIN power (BASIS_JE_DISC
      // kennt es nicht) — gemessen laeuft es mit r=-0,539 gegen die I-Spy-Eignung (Gegencheck
      // Abschnitt 0), deshalb liest KEIN Sub-Skill unten `power`.
      //
      // SCHATZSUCHE STATT SPEED-SCHACH-DUELL (PR 1, docs/design/
      // i-spy-schatzsuche-konzept-21-09.md + i-spy-opus-gegencheck-21-09.md, Chris'
      // Sprachnachricht 21.09.): I-Spy war die einzige Disziplin, die die 0,80-Schranke NICHT
      // nahm (rho 0,684, data/generated/rangtreue-basislinie.json:119) — ein Speed-Schach mit
      // anderen Zahlen (sechs Bernoulli-Wuerfe, zehn duenn gewichtete Attribute). `duell:true`
      // faellt hier zugunsten von `schatzsuche:true` weg: Chris' Bild ist eine Schatzsuche nach
      // Informationen (zwoelf Fundorte mit drei Stufen und drei Raetselarten), kein Duell Brett
      // gegen Brett. Der Chassis-Dispatch faellt damit automatisch auf den bestehenden
      // Auftritt-Pfad (WERTUNG_AUFTRITT/spieleBuehneAuftritt, s. dortige "GENERISCH ueber..."
      // Kommentare) — kein neuer Einstiegspunkt.
      //
      // ACHT TICKS STATT SECHS DURCHGAENGE (Konzept 2.3): mehr, aber vor allem GESTUFTE
      // Ereignisse — jeder Tick traegt eine SPUEREN-Entscheidung (welche Truhe?) UND eine
      // KNACKEN-Entscheidung (gelingt sie?), statt eines einzigen Bernoulli-Wurfs mit festem
      // Punktbetrag. `baueSchatzsuche()` (s.u., vor stepBuehne()) ist der dritte eigene
      // Bühnen-Rechner (Vorbild `baueHebenDuelle()`): die zwoelf Fundorte sind EIN geteilter,
      // veraenderlicher Zustand aller zwoelf Teilnehmer (Fortschritt/Leerung wirkt
      // seitenneutral, 1.4), laesst sich also nicht je Teilnehmer fuer sich vorausrechnen.
      // Anders als Heben KEHRT der Aufruf in bauBuehne() aber nicht zurueck — I-Spy braucht
      // kein `.vorteil`/Duell-Paarungsergebnis, nur befuellte `runden[]`, und die bestehende
      // Enthuellungs-Warteschlange (die generische REIHENFOLGE ganz am Ende von bauBuehne())
      // funktioniert dafuer unveraendert, exakt wie fuer jede andere Auftritt-Buehne.
      label:"I-Spy", jeSeite:6, rundenN:32, rundenDauer:60/(32*6*2), schatzsuche:true,
      failAbzug:0.55, failWort:"übersieht das Detail", erfolgWort:"entdeckt den Hinweis",
      // SIEBEN SUB-SKILLS STATT DER GETEILTEN SIEBEN-ROLLEN-FORMEL (Konzept 1.2, Football-
      // Praezedenzfall: eigene Sub-Skill-Namen statt GRUNDLAGE/TECHNIK/... — dort acht eigene,
      // hier sieben nach den sechs vorhandenen Slots benannt). SPUERSINN entscheidet in
      // baueSchatzsuche(), WELCHE Truhenstufen ein Spieler in einem Tick ueberhaupt sieht;
      // LOGIK/MENSCHENKENNTNIS/FINGERFERTIGKEIT sind die drei Raetselarten (1.5); NERVEN
      // entscheidet die Bearbeitungsreihenfolge, wenn mehrere Teilnehmer im selben Tick um
      // dieselbe (durch F2 fuer alle attraktive) Truhe konkurrieren — der Teil von "Reihenfolge
      // am Fundort" (3.3), der schon OHNE die Reaktionsmechanik aus PR 2 greift, weil die
      // Fundorte ohnehin geteilter Zustand ueber alle zwoelf Teilnehmer sind; AUSDAUER ist der
      // Konzentrationsverlust ueber die Ticks (Analogon zu `ermued` in der generischen
      // Rundenformel oben). TEAMGEIST ist PR-2-Vorarbeit: ihr Reaktionswurf wird in
      // baueSchatzsuche() JEDEN Tick gezogen und VERWORFEN (Bauplan 7.2: "Reaktionswurf wird
      // trotzdem schon gezogen und verworfen, damit PR 2 den rr()-Verbrauch nicht
      // verschiebt") — TEAMGEIST traegt in DIESER PR deshalb noch KEIN mechanisches Gewicht,
      // das ist beabsichtigt, nicht vergessen.
      //
      // BUDGET-KALIBRIERUNG (Pflichtpruefung, CLAUDE.md) — DIESE ZAHLEN SIND NICHT DER
      // KONZEPT-VORSCHLAG AUS 1.2, SONDERN DAS ERGEBNIS EINER MESSREIHE, wie die Aufgabe
      // verlangt ("nach der Budget-Methode kalibrieren, nicht die Vorschlagszahlen ungeprueft
      // uebernehmen"). Zwei Befunde trugen die Kalibrierung, beide gemessen mit
      // `scripts/messe-arena-einfluss.mjs i-spy` (n=48 UND n=96) und
      // `scripts/miss-alle-disziplinen.mjs 24 i-spy` gegeneinander:
      //
      //  1. AWARENESS IN SPUERSINN war wie im Gegencheck (Abschnitt 6.5-Nachtrag) vorhergesagt
      //     der erste Pp-Kandidat — von den vorgeschlagenen 25 % auf 10 % gesenkt.
      //  2. GROESSERER BEFUND, den das Konzept nicht vorhersah: TORMENT (Matrixgewicht 17,
      //     zweithoechstes) korreliert auf dem 17-Spieler-Testkader nur mit r=+0,038 mit der
      //     I-Spy-Eignung (Gegencheck Abschnitt 0) — praktisch UNKORRELIERT, obwohl es
      //     matrixschwer ist. Ein Sub-Skill-Mix, der Torment sein volles Matrixgewicht gibt
      //     (wie 1.2 es vorschlaegt: SPUERSINN 30 %, MENSCHENKENNTNIS 50 %), erfuellt zwar das
      //     Budget, drueckt aber rho je Spiel spuerbar, weil er ein Zehntel des Ergebnisses an
      //     ein Attribut haengt, das mit der GESAMT-Eignung dieses Kaders kaum etwas zu tun
      //     hat. Umgekehrt greift INTELLIGENZ (r=+0,650, die staerkste Einzelkorrelation) UND
      //     WILL (r=+0,627): SPUERSINN staerker auf Intelligenz zu legen (60 statt 45 %) und
      //     LOGIK von Intelligenz weg auf Will/Determination zu verschieben (Intelligenz sitzt
      //     dort schon ausreichend ueber SPUERSINN) hob rho je Spiel (Median ueber die
      //     Kader-Familie) von 0,624 auf 0,707 bei gleichzeitig BESSERER Pp-Abweichung
      //     (23,3/21,2 bei n=48/96 gegen budget-konforme, aber rho-schwaechere Alternativen).
      //     Torment bleibt trotzdem MIT vollem Matrixpreis vertreten (17,7 %/-0,4 Pp
      //     Abweichung) — nur eben nicht ueberproportional draufgesattelt.
      //
      // TEILPUNKTE BEI FEHLSCHLAG (ISPY_TEILPUNKTE_ANTEIL, s.u.) ist der zweite,
      // groessere Kalibrierhebel — er wirkt auf die VERLAESSLICHKEIT (Ereignisrauschen bei nur
      // acht Ticks), nicht auf die Validitaet/das Budget hier; Begruendung und Abtastung
      // stehen bei der Konstante selbst.
      //
      // KALIBRIERRUNDE 2 (22.09., PR-Beschreibung des Branches i-spy-kalibrierrunde-2-rho-22-09): DAS REZEPT
      // OBEN blieb unangetastet (durchgemessen, aber kein Gewinn gefunden — s. Grid-Tabelle
      // im PR-Text). Der Hebel, der rho tatsaechlich weiterbewegte, sass in der SPUEREN-Phase
      // (ISPY_SIEHT2_*/ISPY_SIEHT3_*, s.u.) und in ISPY_TEILPUNKTE_ANTEIL — beide dort
      // dokumentiert. rho je Spiel (Median): 0,730 → 0,778.
      //
      // Isolationsnachweis: `node scripts/miss-alle-disziplinen.mjs 24` (alle zwanzig, vor
      // und nach dieser PR) — nur i-spy bewegt sich, die anderen neunzehn Zeilen sind
      // bit-identisch (s. PR-Beschreibung).
      //
      // NACHGEZOGEN, NICHTS GEAENDERT (Task #46, 02.10., docs/design/i-spy-pp-rezeptrunde-
      // diagnose-02-10.md). Aktueller Ist-Stand kaderfest (n=24): rho je Spiel 0,750 (Spannw.
      // 0,177), rho Saison 0,881 (Spannw. 0,210) — "knapp" (0,70-0,80), dieselbe Groessenordnung
      // wie am 26.09. (0,756/0,909), Abweichung liegt innerhalb der Kaderrauschen-Spannweite,
      // keine Regression (data/generated/rangtreue-basislinie.json traegt exakt diese Zahlen).
      // Pp sauber im Budget: 16,6/12,8 (zwei unabhaengige Saatstroeme, n=48) — der
      // Ziel-konflikt-Fall (rho vs. Pp, CLAUDE.md) liegt hier NICHT vor, das Rezept belohnt
      // bereits die richtigen Attribute. Getestet, in einer isolierten Kopie, NICHT committet:
      // ein additiver EV-Bonus (F2, Fable-Idee I-6, "Rotation der Raetselart nach jedem
      // Versuch") auf die zuletzt NICHT gespielte Raetselart, 0,1/0,2/0,4 Staerke — rho je
      // Spiel blieb bei 0,760/0,740/0,747, flach und innerhalb der eigenen Kaderrauschen-
      // Spannweite, kein Hebel. Grund (Diagnose-Dokument Abschnitt 3): der GETEILTE
      // Truhen-Pool erzwingt die Durchmischung ueber die drei Raetselarten bereits (derselbe
      // Mechanismus, dessen FEHLEN den P1-Prototyp Saison-Validitaet gekostet hat) — ein
      // zusaetzlicher expliziter Bonus traegt ueber diese bereits vorhandene Durchmischung
      // hinaus nichts weiter bei. Die verbleibende Luecke (Verlaesslichkeit 0,724, noetig
      // fuer 0,80 bei der gemessenen Validitaet waere 0,825) ist eine Konzeptfrage (Fable,
      // fable-ideen-arena-ispy-30-09.md, I-1/I-2/I-3/I-4 — allesamt Klasse M, Chris'
      // Entscheidung), keine Rezept-/Zahlenfrage mehr.
      //
      // KALIBRIERRUNDE 3 (27.10., Task #197, docs/design/organisch-tdm-battlefield-ispy-27-10.md
      // Abschnitt 2): 32 STATT 8 TICKS + TRESOR 45 STATT 60 (ISPY_PUNKTWERT unten).
      //
      // WARUM MEHR TICKS DIESMAL HELFEN: die "8->16 Ticks bringt nur +0,011"-Zahl aus
      // Abschnitt 7 von stand-aller-disziplinen.md stammt von einem aelteren Motorstand und gilt
      // nicht mehr. Wichtig fuer jede kuenftige Tick-Messung: `rundenDauer` MUSS mitskaliert
      // werden — MOTOREN[bd].lauf() bricht nach 120 s Buehnenzeit ab, und wert() liest nur
      // ENTHUELLTE Runden. Wer nur rundenN hochsetzt, misst stillschweigend abgeschnittene Spiele
      // (genau das liess 20/24/32 Ticks in der ersten Messreihe dieser Runde flach aussehen).
      //
      // WARUM TRESOR 45: die tatsaechlich verdiente Punktmasse je Raetselart lag bei Logik 42,0 /
      // Verhoer 38,6 / Mechanik 19,4 % statt der Matrix-Zielanteile 37,6/36,5/25,9
      // (ISPY_ZIEL_ANTEIL) — nur Logik/Verhoer haben Tresore, die 60er zogen die Masse dorthin.
      // Gemessen bestaetigt: der Saison-Rangfehler eines Spielers korreliert positiv mit LOGIK
      // (partiell r=+0,41) und negativ mit FINGERFERTIGKEIT/MENSCHENKENNTNIS. Mit 45 liegen die
      // Anteile bei 39,8/35,4/24,7 %, und der Jackpot-Anteil am Einzelspielrauschen sinkt.
      //
      // ERGEBNIS (kaderfest, n=48 je Paarung, Standard-Saatstrom / zweiter Strom saat0=5 000 000):
      // rho je Spiel 0,749 -> 0,817 / 0,710 -> 0,811 (5 von 5 Paarungen besser, beide Stroeme),
      // Saison 0,839 -> 0,888 / 0,895, Star Rang 1 47,1 -> 54,2 % / 52,1 %, erste zwei
      // 77,1 -> 84,2 % / 81,7 %, Star letzter 0 %, Paartreue (>=15) 94,5 -> 96,8 % / 96,6 % —
      // G1* auf beiden Stroemen erfuellt. Tick-Reihe (Tresor 45, beide Stroeme): 8 0,784/0,779 ·
      // 16 ~0,79 · 24 0,807/0,802 · 32 0,817/0,811 · 40 0,828/0,813 · 48 0,830/0,802 — ab 32 flach.
      // Geprueft und verworfen in derselben Runde (alle flach oder schlechter): steilere Knack-/
      // Sichtkurve, breites Matrix-Sichttor (bestaetigt Kennerblick-Befund: breiterer Zugang
      // kostet Validitaet), Teilpunkte 0,4/0,7, NERVEN-Anteil 0,1, Nachfuellfolgen mit
      // Mechanik-Tresor (Validitaet hoch, Verlaesslichkeit runter), Art-Punktfaktoren.
      // rundenDauer folgt der 60-s-Konvention aller Buehnen (60/(rundenN*jeSeite*2)) — die
      // Enthuellung laeuft dadurch viermal so schnell wie vorher (Anzeige-Frage, s. PR).
      rezept:{
        // PP-RUNDE 06.12. (docs/design/ispy-pp-06-12.md): intelligence trug gepoolt +5,3 Pp ueber
        // seinem Matrixgewicht (Hauptkanal SPUERSINN, ~30 % des Einflusses), speed/charisma/dexterity
        // je rund -2. SPUERSINN gibt 13 intelligence an awareness/charisma/speed ab, LOGIK 2 int und
        // 5 determination an spirit, NERVEN verschiebt will/determination zu dexterity/speed,
        // AUSDAUER 10 health zu speed. Vorher: SPUERSINN {intelligence:60,torment:30,awareness:10},
        // LOGIK {intelligence:22,will:48,determination:30}, NERVEN {will:25,awareness:20,
        // determination:25,dexterity:20,speed:10}, AUSDAUER {spirit:50,health:30,speed:20}.
        SPUERSINN:        {intelligence:47,torment:30,awareness:11,charisma:6,speed:6},
        LOGIK:            {intelligence:20,will:47,determination:25,spirit:8},
        MENSCHENKENNTNIS: {torment:22,charisma:40,spirit:38},
        FINGERFERTIGKEIT: {dexterity:45,speed:35,torment:20},
        NERVEN:           {will:18,awareness:22,determination:13,dexterity:32,speed:15},
        TEAMGEIST:        {spirit:55,charisma:25,awareness:20},
        AUSDAUER:         {spirit:50,health:20,speed:30},
        // DURCHSETZEN (17.11., Knack-Motor V2 + Schubsen, docs/design/ispy-knacken-ortswahl-
        // schubsen-17-11.md): der Duellwert beim Schubsen am Doppelmoebel (ispyV2Kontakt()).
        // Nur Attribute mit Matrixgewicht (Budget-Guard); Mischung per Pp-Messung gewaehlt.
        DURCHSETZEN:      {torment:65,spirit:20,will:15}
      },
      // ZWOELF FUNDORTE (Konzept 2.1, KORRIGIERTES Layout aus dem Gegencheck Abschnitt 3.4/T5
      // — nicht die Drittel-Anzahl-Fassung des ersten Entwurfs): Logik 5 (4x Notiz/Akte + EIN
      // Tresor), Verhoer 3 (2x Akte + EIN Tresor), Mechanik 4 (2x Notiz + 2x Akte). Das
      // verteilt die PUNKTMASSE (nicht die Fundort-ANZAHL) proportional zum Matrixanspruch
      // jeder Raetselart (1.5: Logik 37,6 %, Verhoer 36,5 %, Mechanik 25,9 % — das
      // Drittel-Anzahl-Layout traf stattdessen 22,6/38,7/38,7 % und gab beide Tresore an
      // Mechanik+Verhoer, keinen an Logik, das schwerste Matrixattribut der Disziplin).
      // Fuenf Spiegelpaare plus zwei Fundorte auf der Mittelachse (x=0.50, je gleich weit von
      // Heim links/Gast rechts) — SPIEGELSYMMETRIE IST PFLICHT (`miss-arena-buehne-spiegel.mjs`
      // muss Heim:Gast nahe 50:50 lesen), deshalb aendert `ispyAktiveFundorte()` (s.u.) bei
      // kleinen Kadern nur GANZE Bloecke, nie eine Haelfte eines Spiegelpaars.
      //
      // MEHRWEGE-TRESORE (`neben`, Konzept 1.6 + Chris' asymmetrischer Nachtrag): die zwei
      // Tresore (Stufe 3) haben je einen Nebenweg — Primaerweg (die native Raetselart dieser
      // Truhe) zahlt den vollen Punktwert, der Nebenweg nur 65 % (Variante A "weniger Punkte",
      // s. ISPY_NEBENWEG_PUNKTFAKTOR unten — Variante B, ein zusaetzlicher Chance-Abzug, blieb
      // bewusst ungesetzt, um die KNACK-Formel nicht doppelt zu strafen; A allein reicht, um
      // Chris' "die bringen dann nicht so viele Punkte" woertlich abzubilden). ZWEI
      // VERSCHIEDENE Paarungen (nicht zweimal dieselbe): der Logik-Tresor bekommt
      // FINGERFERTIGKEIT als Nebenweg, der Verhoer-Tresor LOGIK — die dritte moegliche Paarung
      // (Fingerfertigkeit+Menschenkenntnis) bleibt fuer eine spaetere Runde offen. Feste
      // Paarung je FUNDORT-POSITION (nicht per Saat neu gewuerfelt) — Frage aus Konzept
      // Abschnitt 1.6/8 damit fuer PR 1 entschieden: Wiedererkennbarkeit vor Abwechslung, damit
      // eine kaderfeste Messung dieselbe Mechanik ueber alle Saaten sieht.
      //
      // DIE TUER IST BILD, KEINE SPERRE (`bild:"tuer"`, Konzept 2.1 + Gegencheck Abschnitt 2 —
      // beide Mechanik-Akten in den unteren Ecken, je eine nahe der eigenen Startseite): wer
      // keinen guten FINGERFERTIGKEIT-Spieler hat, laesst diese Truhe liegen und verliert ihre
      // Punkte — er verliert KEINEN Zug, und er blockiert niemanden. Genau das ist Chris'
      // "Power"-Bild (uebersetzt in die matrixlegale Nachbarin FINGERFERTIGKEIT, da
      // BASIS_JE_DISC["i-spy"] kein power kennt und power r=-0,539 gegen die Eignung liest),
      // ohne die gemessen schaedliche Sperre (ein Gate wuerde ganzen Seiten Zuege durch die
      // Schwaeche eines einzigen Mitspielers nehmen — dieselbe Fehlerklasse wie Takeshis
      // `tackleNerven`, 0,937 -> 0,902, nur ueber die ganze Seite statt einen Zug). `bild` wird
      // vom Motor in PR 1 nicht gelesen — reine Datenzeile fuer PR 3 (Bühnenbild).
      // HINWEISTEXTE (I-5 "Die Fallakte", Task #42, Konzept-Abschnitt s.o.): reine
      // Datenzeile je Fundort, GENAU wie `bild:"tuer"` zwei Zeilen weiter unten schon
      // "vom Motor in PR 1 nicht gelesen" ist -- kein rr()-verbrauchender Code liest
      // `hinweis`, nur die neue Anzeige an der Enthuellung (ispyFallakteVermerken(), s.
      // bei ISPY_FALLAKTE_KATEGORIE). Cluedo-Kategorien je Raetselart (1.5-Verteilung
      // oben: Logik 5/Verhoer 3/Mechanik 4 Fundorte): LOGIK->Womit (die Tatwaffe, per
      // Deduktion), VERHOER->Wer (die/der Verdaechtige, durch Befragung), MECHANIK->Wo
      // (der Tatort, am Schloss/an der Tuer erschlossen).
      // `fundorte` bleibt der FALLBACK/Standardraum fuer jeden Code, der noch nichts von
      // Raeumen weiss (identisch mit ISPY_FUNDORTE_WERKSTATT, s. Kopfkommentar "I-SPY: DREI
      // RAEUME" oben) -- `baueSchatzsuche()` ersetzt ihn je Seite durch den TATSAECHLICH
      // gewaehlten Raum (ISPY_RAEUME[archiv|werkstatt|salon], s. dort).
      fundorte:ISPY_FUNDORTE_WERKSTATT,
      // WERTUNGSTABELLE (nur Woerter, wie bei Wettessen/Speed-Schach — Spalten kommen
      // unveraendert aus WERTUNG_AUFTRITT, s. Kommentar dort: "keine Aenderung an der
      // geteilten Buehnen-Punkteformel").
      // WERTUNGSTABELLE-FUSS (PR 4, Politur): "Funde"/"Reak" sind die beiden additiven
      // Anzeigefelder u.funde/u.reaktionen (PR 1/2, ":14629"/":14634" ff.) — die Spalten
      // selbst kommen aus WERTUNG_AUFTRITT()s `art.schatzsuche`-Gate (s. dort), nur die
      // Woerter im Fuss stehen hier, wie failKopf/das Fuss-Muster ueberall sonst.
      wertungTabelle:{failKopf:"Übersehen",
        fuss:"„Pkt\" sind die Punktwerte der geknackten Fundorte (10 Notiz / 25 Akte / 60 Tresor) plus Teilpunkte für angebrochene, nicht geknackte Truhen. „Übersehen\" zählt Ticks ohne vollen Fund. „Funde\" zeigt geknackte Fundorte nach Stufe (Notiz/Akte/Tresor). „Reak\" zählt, wie oft er als Läufer zu einem sichtbaren fremden Fund geschickt wurde (R-2) — beide rein additiv, ohne Einfluss auf „Pkt\". „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."}
    },

    tennis:{
      // CHASSIS-WECHSEL vom Feldspiel (Recherche
      // docs/design/tennis-fechten-rollout-plan.md, Abschnitt A.3/E.1). Tennis' Duell
      // ist real ein alternierendes Einzelformat (Aufschlag wechselt nach jedem Spiel,
      // kein gleichzeitig bewegtes Fuenf-gegen-fuenf) — strukturell naeher an Speed-
      // Schachs Brett-fuer-Brett-Duell als am Ballbesitz-Feldspiel, das Basketball/
      // Football/Hockey teilen. Duell wie Speed-Schach: unabhaengig gewuerfelt, dann
      // Vorteil gebildet (kein interaktiver Ballwechsel-Rechner, s. Recherche A.5).
      //
      // REZEPT 1:1 AUS FELDSPIEL_ART.tennis UEBERNOMMEN, nur auf die sieben
      // Buehnen-Rollennamen umbenannt — KEINE Gewichtsaenderung. Genau der Test aus der
      // Recherche (Scratchpad, nie committet): rho je Spiel 0,605 -> 0,919 (Saison
      // 0,762 -> 0,958), robust bei jeSeite 6/4/2 (0,919/0,860/0,833). Der Sprung kommt
      // aus zwei bereits vorhandenen Buehnen-Eigenschaften, nicht aus dem Rezept selbst:
      // wert() liest hier die eigene Punktsumme statt der Vorteils-Differenz (s. Kommentar
      // bei MOTOREN weiter unten), und die Buehnen-Punkteformel ist glatt und monoton aus
      // denselben Sub-Skills gebaut, aus denen auch die Eignung selbst entsteht.
      //
      // AUFBAU->GRUNDLAGE, ABSCHLUSS->SPITZENMOMENT, ZWEITCHANCE->NERVEN,
      // ABWEHR->WAGNIS, TEAMGEIST->PUBLIKUM — nur die Namen sind neu.
      // TENNIS:TRUE (Feinschliff 14.09.) — dasselbe Muster wie schach:true/fechten:true
      // neben demselben geteilten duell:true: eine eigene Schranke fuer zeichneBuehne()
      // (eigenes Buehnenbild, zeichneTennis()) und den Requisiten-Aufruf in zeichneSprite()
      // (Schlaeger an der Hand, DISZIPLIN_PROP.tennis). Aendert nichts an rezept/wert() —
      // rein praesentational, s. zeichneTennis()-Kommentar unten.
      label:"Tennis", jeSeite:6, rundenN:10, rundenDauer:60/(10*6*2), duell:true, tennis:true,
      failAbzug:0.55, failWort:"vergibt den Punkt", erfolgWort:"gewinnt den Ballwechsel",
      // TENNIS-EIGENE KALIBRIERUNG (07.09., docs/pm-briefings/pm-gesamtstand-07-09.md
      // Abschnitt 6 Punkt 5). Das Rezept oben war bis hierher Zeile fuer Zeile aus
      // FELDSPIEL_ART.tennis uebernommen (s. Kommentar am alten Standort, engine.js
      // ~4581), nur auf die sieben Buehnen-Rollennamen umbenannt — nie eigens gegen
      // Tennis' eigene MATRIX (BASIS_JE_DISC.tennis: intelligence 22, awareness 20,
      // spirit 18, stamina 12, dexterity 12, determination 6, speed 6, charisma 4)
      // gefittet. Gemessen (kaderfest, 24 Spiele, live-save-Kaderfamilie) vor dieser
      // Aenderung: rho je Spiel 0,786 — knapp unter der 0,80-Schranke.
      //
      // Zwei Fehlstellen, dieselbe Art wie bei Gewichtheben/Breaking (s. deren
      // NACHGEZOGEN-Kommentare oben): ein LEICHTGEWICHTIGES Matrix-Attribut sass in
      // einer schwergewichtigen Rolle.
      //
      // 1) TECHNIK (einzige Rolle mit dem groessten erfolg-Koeffizienten, 0,0055 — der
      //    Ausgang jedes Ballwechsels haengt ueberproportional an ihr) trug determination
      //    (Matrixgewicht nur 6) mit 15 % Rollengewicht. Ersetzt durch dexterity
      //    (Matrixgewicht 12, doppelt so hoch) — passt nebenbei auch inhaltlich besser:
      //    Schlaegertechnik ist Handgelenk, nicht Willenskraft.
      // 2) PUBLIKUM (reiner Festzuschlag, kein Erfolgs-Wuerfel dahinter, deshalb der
      //    RAUSCHAERMSTE aller sieben Kanaele) trug charisma (Matrixgewicht 4, das
      //    NIEDRIGSTE der ganzen Matrix) mit 45 % Rollengewicht — der groesste
      //    Fehlbetrag im ganzen Rezept. Ersetzt durch awareness (Matrixgewicht 20, das
      //    ZWEITHOECHSTE), charisma bleibt mit einem kleinen Rest drin statt ganz zu
      //    verschwinden.
      // 3) NERVEN trug stamina (bereits AUSDAUERs Hauptattribut, dort mit Gewicht 50
      //    vertreten) UND determination (Matrixgewicht 6) fuer die zweite,
      //    erfolgsrelevante Rolle. "Nerven" ist mental, nicht koerperliche Ausdauer —
      //    stamina raus, awareness (20) und spirit (18) rein, determination bleibt mit
      //    reduziertem Gewicht als Rest.
      // GRUNDLAGE traf mit intelligence/awareness/spirit bereits die drei schwersten
      // Matrixattribute, nur nicht in ihrem tatsaechlichen Verhaeltnis (40:35:25 statt
      // Matrix 22:20:18 ≈ 37:33:30) — auf die Matrix-Proportion nachgezogen, keine
      // Attribute getauscht. SPITZENMOMENT/WAGNIS/AUSDAUER liessen sich sonst nicht
      // beanstanden und blieben strukturell gleich (SPITZENMOMENT nur leicht zugunsten
      // von intelligence (22) statt speed (6) verschoben). Ein Review-Anlauf hatte
      // AUSDAUER vorher testweise auf stamina:55/spirit:30/determination:15 verschoben
      // (Matrix-proportional waere das FALSCH herum: spirit (18) ist in der Matrix
      // schwerer als stamina (12), die Verschiebung machte stamina aber noch
      // dominanter) — Revert-Messung zeigte, dass das nicht tragend war (0,825 mit
      // Original-Gewichten gegen 0,830 mit der Verschiebung, beides klar ueber der
      // Schranke), also blieb AUSDAUER auf den Original-Gewichten.
      //
      // GEMESSEN NACH DIESER AENDERUNG (kaderfest, 24 Spiele, live-save-Kaderfamilie,
      // fuenf Kaderpaarungen): rho je Spiel 0,786 -> 0,825 (Saison 0,846 -> 0,839) — klar
      // ueber der 0,80-Schranke, mit einer Reserve von rund 0,025 gegenueber dem
      // Kaderrauschen dieser Disziplin (Spannweite ~0,21). s. auch
      // data/generated/rangtreue-basislinie.json und docs/design/stand-aller-disziplinen.md.
      // AUSDRUECKLICH NICHT die grosse Sinkhorn-Rezeptrunde aus Recherche-Teil F.2 (die
      // fehlt fuer die Buehne weiterhin das Werkzeug) — nur die am staerksten
      // fehlplatzierten Attribute nachgezogen, nach demselben Verfahren wie
      // Gewichthebens/Breakings NACHGEZOGEN-Korrekturen oben. Das aspirative 0,85-Ziel
      // (CLAUDE.md) ist damit nicht erreicht — dafuer braeuchte es vermutlich echte
      // Sinkhorn-Kalibrierung, nicht nur eine Attribut-Umverteilung im bestehenden
      // Sieben-Rollen-Rezept.
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Tennis 53,9/
      // 56,4 Pp, VERLETZT). ERSTER ANLAUF (stamina in GRUNDLAGE ergaenzt, SPITZENMOMENT/
      // TECHNIK/WAGNIS/PUBLIKUM auf ihre EIGENE Matrix-Proportion nachgezogen) senkte n=6 nur
      // auf 36,8 Pp -- deutlich besser, aber ueber der 25-Pp-Schranke. Rollensondierung
      // (`sondiere-feldspiel-subskills.mjs tennis 6`, orthogonales Rezept) zeigte den
      // eigentlichen Fehler: JEDE der vier schwersten Rollen (GRUNDLAGE 35,8 %, TECHNIK 18 %,
      // SPITZENMOMENT 9,1 %, WAGNIS 11,5 % mechanisches Gewicht) trug intelligence UND
      // awareness, jede fuer sich exakt matrix-proportional zu ihren eigenen zwei/drei
      // Attributen -- aber die VIERFACHE Wiederholung derselben zwei schwersten Attribute ueber
      // vier Rollen summierte sich zu weit ueber die Matrix (gemessen intelligence +9,1 Pp,
      // awareness +8,4 Pp), waehrend dexterity/speed/determination/charisma, die nur in EINER
      // oder gar keiner der schweren Rollen vorkamen, weit darunter blieben (-4,7/-4,5/-4,0/
      // -3,1 Pp). Das ist ein anderer Fehlertyp als Fechtens fehlendes Attribut: hier war
      // JEDES Attribut irgendwo vertreten, aber zu wenige Rollen TEILTEN sich die schwersten
      // zwei Attribute ungleich. GEAENDERT (Budget-Rechnung: Beitrag(Attribut) = Summe ueber
      // Rollen von Rollengewicht x Rollenanteil, Zielsumme = Matrixgewicht):
      // GRUNDLAGE (35,8 %, unangetastet, war schon exakt matrix-proportional unter den vier
      // schwersten Attributen) liefert allein intelligence 11,1/awareness 9,7/spirit 9,0/
      // stamina 6,1 der Matrixziele 22/20/18/12 -- der Rest muss aus den uebrigen 64,2 %
      // Rollengewicht kommen. TECHNIK (18 %) verliert intelligence/awareness komplett und
      // traegt stattdessen ALLEIN dexterity12:speed6 (66:33 normiert -> dexterity:67,speed:33)
      // -- liefert damit dexterity/speed praktisch exakt (12,06/5,94 gegen Ziel 12/6), vorher
      // ueberhaupt nicht der Traeger dieser zwei Attribute. WAGNIS (11,5 %) traegt jetzt
      // intelligence45:awareness40:spirit15 (moderat, deckt einen Teil des GRUNDLAGE-Rests).
      // SPITZENMOMENT (9,1 %) wechselt von dexterity/speed (die jetzt TECHNIK exklusiv haelt)
      // auf intelligence45:charisma30:determination25 -- bringt charisma (vorher nur in
      // PUBLIKUM, staerkste Einzelluecke) neu in eine zweite Rolle ein. PUBLIKUM (reiner
      // Festzuschlag, 8,9 %) wechselt von spirit/awareness auf charisma35:stamina35:spirit30
      // -- traegt jetzt den zweiten charisma-Kanal und hilft stamina. NERVEN (44:40:16,
      // unangetastet) und AUSDAUER (50:30:20, dead-channel-nah, unangetastet) blieben wie vor
      // dem ersten Anlauf, weil beide schon nah an ihrer eigenen Matrix-Proportion lagen bzw.
      // nachweislich kaum mechanisches Gewicht tragen.
      rezept:{
        GRUNDLAGE:    {intelligence:31,awareness:27,spirit:25,stamina:17},
        TECHNIK:      {dexterity:67,speed:33},
        WAGNIS:       {intelligence:45,awareness:40,spirit:15},
        SPITZENMOMENT:{intelligence:45,charisma:30,determination:25},
        PUBLIKUM:     {charisma:35,stamina:35,spirit:30},
        NERVEN:       {awareness:44,spirit:40,determination:16},
        AUSDAUER:     {stamina:50,determination:30,spirit:20}
      }
    },

    fechten:{
      // CHASSIS-WECHSEL von der Arena (Recherche
      // docs/design/tennis-fechten-rollout-plan.md, Abschnitt A.4/E.2). Fechten ist real
      // ein 1-gegen-1-Gefecht, keine Fuenf-gegen-fuenf-Auseinandersetzung — die Arena
      // passte strukturell nie. Waffenart: Degen (kein "wer hatte zuerst die Aktion"-
      // Vorfahrtsregel wie bei Floret/Saebel noetig, s. Recherche C.2) — passt darum
      // beiseitig unabhaengig, "naiv" wie Speed-Schach: kein interaktiver Paar-Rechner
      // (der waere ein Ausbau von baueHebenDuelle, s. Recherche E.2 Phase 2, fuer das
      // Spielgefuehl, nicht fuer die Abnahmezahl).
      //
      // ERSTER, AUSDRUeCKLICH NICHT FINALER Sieben-Rollen-Entwurf aus Fechtens realer
      // Arena-Matrix (torment 25, dexterity 20, speed 16, awareness 15, power 10,
      // determination 6, health 4, intelligence 4) — kein Charisma, Torment am
      // staerksten vertreten (vier Rollen), genau wie die Matrix es vorgibt. Genau der
      // Test aus der Recherche (Scratchpad, nie committet): rho je Spiel 0,495 -> 0,894
      // (Saison 0,559 -> 0,958), robust bei jeSeite 6/4/2 (0,894/0,880/0,908). Noch keine
      // Sinkhorn-Kalibrierrunde (Recherche F.2) — Startpunkt, kein fertiges Ergebnis.
      //
      // VORAB ERGAENZT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 7.1,
      // Kollision 1): `duell:true` allein reicht als Weiche fuer buehnenBewegung() nicht,
      // es traegt auch I-Spy und Tennis. `fechten:true` gibt Fechten dieselbe eigene
      // Schranke, die `schach:true` (:11008) neben demselben geteilten `duell:true` schon
      // fuer Speed-Schach traegt — genau das Muster, mit dem PR #883 es dort vorgemacht hat.
      // War rein deskriptiv, ohne Wirkung, bis Ziel-PR 10 `stepFechten()` liefert — das ist
      // jetzt geschehen (16.09., Movement/Assets-Nachzug, s. stepFechten()/zeichneFechten()
      // weiter unten). Weder hier noch dort ruehrt diese PR `rezept`/`wert()`/die
      // Erfolgskurve/`rundenN`/`failAbzug` an — reine Praesentation.
      //
      // PERIODEN + TREFFERSTAND (docs/design/fechten-punkte-mehrrunden-konzept-14-09.md,
      // Option 1+2, Chris' Go am 14.09.). `rundenN` von 10 auf 9 — durch 3 teilbar, also
      // drei "Perioden" zu je drei Gaengen (FIE-Analogie), bei praktisch derselben
      // Gesamtdauer (rundenDauer waechst im selben Verhaeltnis, s. unten). Das ist REINE
      // Enthuellungs-/Ticker-Gruppierung: `wert()`, `rezept` und die Erfolgskurve oben in
      // dieser Datei (der generische `for(let ri=0;ri<art.rundenN;ri++)`-Block bei setz())
      // bleiben unangetastet — derselbe rho-neutrale Hebel, den Eiskunstlauf/Breaking fuer
      // ihre eigene rundenN-Anpassung schon genutzt haben (rundenN:12 bzw. rundenN:8,
      // s. deren Kommentare bei BUEHNE_ART.eiskunstlauf/.breaking oben). Die
      // Perioden-Beat-Zeile im Feed steht in stepBuehne() (Suche
      // "PERIODE BEENDET"), der Trefferstand (`u.treffer`) daneben in setz()/stepBuehne()
      // (Suche "TREFFERSTAND"), streng nach dem additiven `u.kuehneVersuche`-Muster
      // (Gewichtheben, s. baueHebenDuelle-Kommentar oben): keines von beiden fliesst in
      // u.summe/u.vorteil/u.verlauf oder MOTOREN[...].wert() ein.
      //
      // UEBERHOLT DURCH F1 (Opus-Konzeptreview Buehnen-Duell, 26.09., s. "F1 -- TREFFER SIND
      // DER STAND"-Kommentar im `art.duell`-Paarungsblock oben in dieser Datei): der letzte
      // Satz stimmt weiterhin fuer `u.summe`/`u.vorteil`/`u.verlauf`/`MOTOREN[...].wert()` --
      // die bleiben reine Aktionsqualitaet und der Messwert fuer rho. Der Trefferstand
      // ENTSCHEIDET seither aber, wer das Brett gewinnt (`gefechtSieg`), bei Gleichstand nach
      // Los (`prioritaet`, die reale Degen-Zusatzminute) -- vorher entschied dort `vorteil`,
      // der auffaelligste Einzelfehler des Reviews (Abschnitt 3.2 Punkt 1).
      label:"Fechten", jeSeite:6, rundenN:9, rundenDauer:60/(9*6*2), duell:true, fechten:true,
      failAbzug:0.55, failWort:"kommt zu spät", erfolgWort:"setzt den Treffer",
      // NACHKALIBRIERUNG (16.09., docs/design/fechten-rezeptkalibrierung-16-09.md) — die im
      // Kommentar oben selbst angekuendigte Sinkhorn-Runde aus Recherche F.2, die es fuer die
      // Buehne nie gab (kein `baue-feldspiel-rezept.mjs`-Aequivalent fuer dieses Chassis).
      // Kaderfest lag Fechten bei rho 0,809/Spiel, 0,009 ueber der 0,80-Schranke bei einem
      // Kaderrauschen von 0,184 — zwanzigmal so gross wie der Puffer
      // (docs/pm-briefings/opus-plan-zehn-disziplinen-alle-kategorien-09-10.md Abschnitt 9.2).
      // `scripts/sondiere-feldspiel-subskills.mjs fechten 24` (funktioniert unveraendert fuer
      // ein Buehnen-Rezept) zeigt das MECHANISCHE Gewicht der sieben Rollen: GRUNDLAGE 36,5 %,
      // TECHNIK 21,8 %, NERVEN 13,2 %, PUBLIKUM 10,8 %, SPITZENMOMENT 9,4 %, WAGNIS 6,5 %,
      // AUSDAUER 1,9 % (kein toter Kanal wie Climbings ROBUST, nur schwach — ihre Ermuedungs-
      // Formel ist chassis-generisch, kein Fechten-eigener Hebel).
      // NERVEN (dritt-schwerste Rolle) trug determination (Matrixgewicht 6) mit 40 %
      // Rollengewicht und health (Matrixgewicht 4) mit 25 % — nur awareness (Matrixgewicht 15)
      // war mit 35 % einigermassen passend vertreten. Ersetzt durch awareness:55/
      // determination:20/health:25 (Grid-Suche in 5-Punkt-Schritten um mehrere Mittelpunkte,
      // s. Dokument Abschnitt 3 fuer die vollstaendige Tabelle) — determination bleibt mit
      // reduziertem Gewicht drin statt ganz zu verschwinden, health unveraendert.
      // GRUNDLAGE/TECHNIK (die beiden schwersten Rollen) lagen mit torment:45|40/dexterity:
      // 30|35/awareness:25 schon nah an, aber nicht exakt auf der Matrix-Proportion der drei
      // schwersten Attribute (25:20:15 ≈ 42:33:25) — auf 42/33/25 nachgezogen, keine Attribute
      // getauscht.
      // GEPRUEFT UND VERWORFEN: PUBLIKUM (intelligence:50/health:50, die zwei Matrix-leichtesten
      // Attribute) sieht nach demselben Fehler aus wie Tennis'/Climbings PUBLIKUM/ROBUST-Funde
      // — ist es hier NICHT. Ein voller Tausch gegen speed/power (die am staerksten
      // unterrepraesentierten Attribute laut `messe-arena-einfluss.mjs`) senkte rho auf 0,798,
      // ein Teiltausch gegen awareness auf 0,801 (Puffer nur 0,001) bzw. kombiniert mit der
      // NERVEN-Korrektur auf 0,807 — in JEDER getesteten Fassung schlechter als PUBLIKUM
      // unangetastet zu lassen. Vermutlich Attribut-Saettigung: awareness/torment/dexterity
      // tragen nach der NERVEN-Korrektur bereits GRUNDLAGE+TECHNIK+NERVEN, ein weiterer Kanal
      // auf demselben Attribut verstaerkt offenbar nur Kaderrauschen statt Signal (derselbe
      // Kannibalisierungs-Effekt, den die Climbing-Kalibrierung fuer einen uebersteuerten
      // STEHEN-Sub-Skill beschreibt). SPITZENMOMENT/WAGNIS/AUSDAUER blieben aus demselben Grund
      // unangetastet (getestet, keine Verbesserung, s. Dokument).
      // GEMESSEN NACH DIESER AENDERUNG (kaderfest, 24 Spiele, live-save-Kaderfamilie, fuenf
      // Kaderpaarungen): rho je Spiel 0,809 -> 0,826 (Saison 0,909 -> 0,888), Puffer zur
      // 0,80-Schranke 0,009 -> 0,026 — besser, aber WEITERHIN kleiner als das gemessene
      // Kaderrauschen (Spannweite 0,203). Das aspirative 0,85-Ziel (CLAUDE.md) ist damit nicht
      // erreicht; mehr steckt vermutlich nicht in einer reinen Attributverschiebung im
      // bestehenden Sieben-Rollen-Rezept, s. Dokument Abschnitt "Was offen bleibt".
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Fechten 40,6/
      // 42,1 Pp, VERLETZT). Diagnose: `power` (Matrixgewicht 10) UND `speed` (Matrixgewicht 16,
      // tatsaechlich das DRITTSCHWERSTE Attribut der Matrix) fehlten in GRUNDLAGE/TECHNIK, den
      // beiden staerksten Rollen (58,3 % mechanisches Gewicht zusammen, s. Kommentar oben),
      // komplett -- speed sass nur in SPITZENMOMENT/AUSDAUER, power nur in AUSDAUER (nachgewiesen
      // fast toter Kanal, 1,9 % mechanisches Gewicht) und im schwachen WAGNIS. GRUNDLAGE/TECHNIK
      // waren zwar EXAKT matrix-proportional *unter sich* (torment:dexterity:awareness =
      // 42:33:25 = 25:20:15 normiert), aber genau dieser sonst so richtige Kanal blendet zwei
      // schwere Attribute vollstaendig aus der einzigen wirklich deterministischen Rolle aus
      // (GRUNDLAGE zaehlt JEDE Runde, unabhaengig vom Erfolgswurf).
      // ERSTER ANLAUF (nur power ergaenzt, torment25:dexterity20:awareness15:power10 = 70
      // normiert -> 36:29:21:14) meldete n=6 Abweichung auf 26,4 Pp (von 40,6/42,1) — power traf
      // exakt (+0,1), aber speed blieb bei nur 8,1 % gegen Matrixgewicht 16 (-7,9), weil es
      // weiterhin in keiner der beiden schwersten Rollen sass. NACHGEZOGEN: speed tritt
      // GRUNDLAGE/TECHNIK ebenfalls bei, jetzt unter den FUeNF schwersten Attributen der ganzen
      // Matrix (torment25:dexterity20:speed16:awareness15:power10 = 86 normiert -> 29:23:19:
      // 17:12) statt nur vier -- torment/dexterity/awareness treten dafuer weiter zurueck.
      // NERVEN/PUBLIKUM/AUSDAUER/WAGNIS weiterhin bewusst unangetastet -- PUBLIKUM wurde in der
      // 16.09.-Kalibrierrunde bereits erschoepfend gegen Alternativen getestet (jede Aenderung
      // dort schlechter als der Status quo, s. GEPRUEFT-UND-VERWORFEN-Kommentar oben), NERVEN
      // traegt bereits eine bewusste Grid-Suchs-Kalibrierung.
      //
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): EIN multiplikativer Zeilenschritt ueber ALLE
      // sieben Rollen gegen die GEMESSENEN Anteile -- jede Zelle eines Attributs mal
      // (Matrix/Ist)^0,6, je Rolle wieder auf 100 normiert (Mittel beider Saatstroeme vorher:
      // determination 1,3 % gegen Matrix 6, torment 20,4 % gegen 25, speed 20,2 % gegen 16,
      // health 7,5 % gegen 4). NERVEN/PUBLIKUM wurden dabei bewusst MITbewegt, entgegen dem
      // Absatz oben: ihre Struktur (welches Attribut wo) bleibt, nur die Anteile verschieben sich
      // um 3-11 Punkte -- und rho haelt (Abnahmeregel rho vor Pp). Gemessen (messe-arena-
      // einfluss.mjs fechten 48): Pp 20,1/20,7 -> 12,7/13,3 (Saatversatz 0 / 10 000 000),
      // Gegenprobe auf dem ungesehenen Strom 20 000 000: 13,2. rho je Spiel (miss-alle-
      // disziplinen.mjs 24 fechten) 0,877 -> 0,876, Spannweite 0,045, Saison 0,979.
      rezept:{
        GRUNDLAGE:    {torment:32,dexterity:23,speed:16,awareness:16,power:13},
        SPITZENMOMENT:{dexterity:40,speed:31,torment:29},
        TECHNIK:      {torment:32,dexterity:23,speed:16,awareness:16,power:13},
        NERVEN:       {awareness:52,determination:31,health:17},
        PUBLIKUM:     {intelligence:56,health:44},
        AUSDAUER:     {speed:39,power:42,health:19},
        WAGNIS:       {speed:39,torment:34,power:27}
      },
      // WERTUNGSTABELLE (F1, Opus-Konzeptreview 26.09.): NUR die "Stand"-Spalte weicht vom
      // WERTUNG_DUELL()-Default ab -- sie muss `gefechtSieg` lesen, nicht `verlauf[rundenN-1]`
      // (`vorteil`), sonst zeigte die Tabelle einen anderen Sieger als der tatsaechliche
      // Brettausgang (genau der Widerspruch, den dieser Fix behebt, s. "F1"-Kommentar bei
      // `art.duell` in bauBuehne()). Kein Remis mehr moeglich -- die Degen-Prioritaetsminute
      // loest jeden Treffergleichstand auf -- darum kein "="-Fall mehr wie bei Speed-Schach/
      // Tennis. Uebrige Spalten/Woerter bleiben die WERTUNG_DUELL()-Defaults, Zeichen fuer
      // Zeichen wie Takeshi's Castle nur eine Spalte gegen die eigene tauscht (s. dessen
      // wertungTabelle-Kommentar).
      wertungTabelle:(basis,art)=>({...basis,
        spalten:basis.spalten.map(s=>s.id!=="stand"?s:{...s,
          // EIN MASS (0b): Treffergleichstand = Remis "=" (½ : ½), keine verdeckte Prioritaet mehr. Rueckweg "alt" wie bisher.
          titel:"Gefecht entschieden nach Trefferstand (+ Sieg, = Remis bei Treffergleichstand, − Niederlage)",
          wert:z=>!z.fertig?"…":(z.u.gefechtRemis?"=":z.u.gefechtSieg?"+":"−"),
          farbe:v=>v==="+"?"var(--ok)":v==="−"?"var(--crit)":null})})
    }
  };
  let buehneDisc="gewichtheben";
  const BB=()=>BUEHNE_ART[buehneDisc]||BUEHNE_ART.gewichtheben;
  const istBuehne=(d)=>!!BUEHNE_ART[d];

  // VOKABULAR-BEREINIGUNG (30.09., docs/design/f1-broadcast-audit-runde-2-30-09.md
  // Abschnitt 3.3/Prio-1-Punkt-5): Tennis und Fechten teilten sich bisher hartcodiert
  // Schach-Vokabular ("Brett"/"Zug"/"Vorteil") mit Speed-Schach, obwohl die jeweils
  // eigenen Canvas-Zeichenfunktionen (zeichneTennis/zeichneFechten) schon länger
  // "Platz"/"Ballwechsel" bzw. "Bahn"/"Gang" schreiben. EINE Stelle für alle drei
  // Duell-Disziplinen (WERTUNG_DUELL() und der Ticker-/Callout-Zweig in stepBuehne())
  // statt drei Kopien — reiner Textbaustein, liest nur `art.tennis`/`art.fechten`
  // (bereits vorhandene Flags), keine neue Simulationslogik, kein `rr()`.
  //
  // FECHTEN BEKOMMT ZUSAeTZLICH EINEN ANDEREN WERT, NICHT NUR EIN ANDERES WORT: seit F1
  // (26.09., "TREFFER SIND DER STAND") entscheidet dort der Trefferstand, nicht der
  // laufende Vorteil (`v`/`u.verlauf`) — die alte Anzeige zeigte deshalb reale Fälle wie
  // "Brett 3 verloren (Vorteil +124)", ein Widerspruch, den kein Zuschauer auflösen kann.
  // `vort`/`vortTitel` bleiben deshalb bei Fechten Worte, aber WERTUNG_DUELL() liest für
  // Fechten den Trefferunterschied (eigene Treffer minus Treffer des Gegners), nicht
  // `verlauf` — exakt der Wert, den Ticker/Callout unten ebenfalls zeigen. Tennis ändert
  // NUR das Wort, nicht die Zahl (dort gibt es keinen solchen Widerspruch, s. Auftrag).
  function duellWorte(art){
    // T-F1a (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F1, Paket 2): "Punkt" hiess hier
    // bisher woertlich der kumulierte `verlauf`-Vorsprung, nur umbenannt (30.09.-Kommentar,
    // s. Git-Historie) -- Fables eigener Befund dazu: Tennis "spricht" das Wort, ohne die
    // Sache zu haben. Seit dem Nullsummen-Punkt-Vergleich im `art.duell`-Paarungsblock
    // (bauBuehne(), `r.punktGewinner`) gibt es jetzt EINEN diskreten Punktgewinner je
    // Ballwechsel -- die Tabellenspalte "Punkt" (WERTUNG_DUELL() unten) zeigt diesen echten
    // Abstand, "Stand" bleibt bewusst unveraendert der Vorsprung-basierte Brettsieger (s.
    // dortiger Kommentar) -- der Fuss-Text unten sagt das jetzt auch ausdruecklich.
    if(art.tennis)return {
      brett:"Platz", zug:"Ballwechsel", vort:"Punkt",
      zugTitel:"gespielte Ballwechsel",
      vortTitel:"Punktabstand aus dem Nullsummen-Vergleich (pro Ballwechsel gewinnt genau eine Seite den Punkt) auf diesem Platz",
      fuss:"„Pkt\" sind die eigenen Punkte aus den Ballwechseln (das Maß der Rangtreue), „Punkt\" ist der ECHTE Punktabstand aus dem Nullsummen-Vergleich (T-F1a) — pro Ballwechsel gewinnt genau eine Seite den Punkt, nicht mehr der kumulierte Vorsprung. „Stand\" "+(einMassNeu()?"entscheidet der Punktestand des Platzes (Doppel: beide Plätze zusammen)":"wird weiterhin aus dem Vorsprung entschieden (unveraendert)")+": + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
    if(art.fechten)return {
      brett:"Bahn", zug:"Gang", vort:"Treffer",
      zugTitel:"gefochtene Gänge",
      vortTitel:"Trefferstand gegen den Gegner auf dieser Bahn (eigene Treffer minus Treffer des Gegners)",
      fuss:"„Pkt\" sind die eigenen Punkte aus den Gängen (das Maß der Rangtreue), „Treffer\" ist der Trefferstand auf dieser Bahn gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Gang entschieden: "+(einMassNeu()?"+ Sieg, = Remis bei Treffergleichstand (½ : ½), − Niederlage. Die Mannschaft gewinnt nach Bahnen.":"+ Sieg, − Niederlage (kein Remis — die Degen-Priorität löst jeden Treffergleichstand auf).")+" „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
    return {
      brett:"Brett", zug:"Zug", vort:"Vorteil",
      zugTitel:"gespielte Züge",
      vortTitel:"laufender Vorteil gegen den Gegner in dieser Zeile",
      fuss:"„Pkt\" sind die eigenen Zugpunkte (das Maß der Rangtreue), „Vort\" der laufende Vorteil am Brett gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Zug entschieden: + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
  }

  // T-F1a -- AUFSCHLAG-LABEL (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F1, Paket 2:
  // "Tennis-Punkt"). REINE ANZEIGE-/EREIGNIS-ZUWEISUNG -- diese Funktion fliesst NIRGENDS in
  // `erfolg`/`punkte`/`rr()` ein, sie entscheidet nur, welche Seite in einer gegebenen Runde
  // als "Aufschlaeger" GILT (fuer die Comparison im `art.duell`-Paarungsblock unten und fuer
  // den Break-Banner in stepBuehne()). Das ist ausdruecklich NICHT das im Fable-Papier
  // separat benannte "Aufschlag-Handicap im Wurf" (eine Aenderung an `erfolg`/`punkte`
  // selbst waere Klasse B und braucht eine eigene Messrunde + Chris' Zustimmung, s.
  // PR-Beschreibung) -- hier bekommt der Aufschlaeger nur einen festen Zuschlag TENNIS_AUFSCHLAG_H
  // *innerhalb des Vergleichs* (s. unten), nicht auf den gespeicherten `punkte`-Wert selbst,
  // der `u.summe`/rho/Pp unveraendert speist.
  //
  // MATCH-TIEBREAK-WECHSELREGEL (Fable-Dokument: "Punkt 1 Spieler A, danach alle zwei
  // Punkte; Brett 1 beginnt Heim, Brett 2 Gast, … — Spiegelsymmetrie"): die eroeffnende
  // Seite wechselt mit der Brett-Paritaet, danach wechselt der Aufschlag nach dem ersten
  // Punkt alle zwei Punkte.
  function tennisAufschlagSeite(brett,r){
    const start=(brett%2===0)?0:1;
    if(r<=0)return start;
    return (start+1+Math.floor((r-1)/2))%2;
  }
  // Kalibriert gegen eine Stichprobe repraesentativer Attributwerte (30-80, s.
  // PR-Beschreibung/scripts-Notiz): h=10 ergab dort rund 64 % Punktgewinn fuer den
  // Aufschlaeger -- innerhalb des ATP-Zielbands 62-65 % (Fable-Dokument, Abschnitt T-F1,
  // mit Sekundaerquellen-Vorbehalt wie dort vermerkt). Reine Vergleichsgroesse (s. oben).
  const TENNIS_AUFSCHLAG_H=10;

  // T-N1 -- DER DRUCKMESSER, ABGESCHWAECHTE FASSUNG (Tennis-Nachtkonzept 03.10.,
  // docs/design/tennis-nachtkonzept-03-10.md Abschnitt 3.1 Absatz "rho/Pp" und Abschnitt 6
  // Frage 1: "mit Nein bleibt Tennis bei `vorteil`, und T-N1 muss den Druckmesser ueber die
  // verbleibenden Runden rechnen statt ueber ein Rennen — schwaecher, aber moeglich"). Chris
  // hat T-N2 (Rennen bis 7 als Platzentscheider, Clutch/Momentum) am 04.10. ausdruecklich
  // ABGELEHNT -- deshalb hier KEIN Rennen, KEINE Tafel "a:b", sondern dieselbe Kennzahl
  // (Morris' Wichtigkeit) ueber das heutige Format: 10 Runden je Platz, Platzsieger nach
  // `vorteil` = Summe der Punktdifferenzen (u.vorteil>0, unveraendert).
  //
  // KLASSE A* -- REINE ZWEITRECHNUNG UEBER BEREITS ENTHUELLTE WERTE: kein rr(), kein Feld auf
  // TEILNEHMER/runden[], keine Aenderung an summe/vorteil/verlauf/punkte/punktGewinner.
  // Gelesen wird NUR der enthuellte Stand (seite0.verlauf[r] erst, wenn BEIDE Seiten Runde r
  // enthuellt haben -- dasselbe Gegen-Gate wie BREAK/Fuehrungswechsel) und eine Konstante,
  // nie `eig`, nie eine zukuenftige Runde: spoilerfrei im Sinn der S-F2-Regel.
  //
  // DAS MODELL (symmetrisch, wie im Papier fuer das Rennen bis 7 mit p = 0,5): die
  // Punktdifferenz einer kuenftigen Runde ist symmetrisch um 0 verteilt, Streuung
  // TENNIS_DRUCK_SIGMA, Runden unabhaengig -- also ist die Summe ueber k offene Runden
  // N(0, k*SIGMA^2) und die Siegchance der Heimseite bei Stand v (Heim-Sicht) und k offenen
  // Runden Phi(v / (SIGMA*sqrt(k))). Analytisch statt Monte-Carlo: dasselbe Ergebnis, auf
  // das eine Monte-Carlo-Schaetzung konvergieren wuerde, aber ohne Zufallszahl (ein
  // Monte-Carlo mit rr() wuerde den Wertungsstrom verschieben, mit eigenem Generator waere
  // es nur langsamer und verrauschter).
  //
  // SIGMA = 30, NACHGEMESSEN, NICHT GESETZT (04.10., 720 Plaetze, live-save-Kaderfamilie,
  // 5 Paarungen x 24 Spiele): Rundendifferenz insgesamt Streuung 36,5, davon Staerkeunter-
  // schied je Platz (Drift) 21,6 und Rauschen innerhalb eines Platzes 29,4. Das symmetrische
  // Modell kennt die Drift absichtlich nicht (sie kaeme nur aus `eig` oder einer Schaetzung
  // aus dem Verlauf). Kalibrierung ueber beide Seitenperspektiven: SIGMA 30 Brier 0,1120,
  // 35 -> 0,1139, 40 -> 0,1162; ein driftschaetzendes Modell kaeme auf 0,1104 -- der
  // Unterschied ist klein, das einfache Modell reicht fuer Worte und Leisten.
  //
  // WICHTIGKEIT (Morris 1977, uebertragen auf eine stetige Rundendifferenz): erwartete
  // Siegchance, wenn die naechste Runde an die Heimseite geht (d > 0), minus erwartete
  // Siegchance, wenn sie an die Gastseite geht (d < 0) -- d ~ N(0, SIGMA^2), Mittelpunkt-
  // Quadratur ueber 0..4 SIGMA. Werte: Stand 0 bei 10 offenen Runden 0,21, bei 5 offenen 0,30,
  // bei 2 offenen 0,50, letzte Runde bei Gleichstand 1,00 -- dieselbe Groessenordnung wie die
  // Rennen-bis-7-Tabelle im Papier (0:0 0,23, 6:6 1,00), aber eigene Zahlen.
  //
  // SCHWELLEN, NACHGERECHNET AM ECHTEN `vorteil`-VERLAUF (dieselben 720 Plaetze), NICHT aus
  // der Rennen-bis-13-Tabelle uebertragen:
  //   * Die naheliegende "Siegchance ueber 90 %" taugt NICHT als Matchball: sie wird in 91 %
  //     aller Plaetze ueberschritten, meist schon vor Runde 3-5 (5,5 je Mannschaftskampf) --
  //     die meisten Plaetze sind in diesem Format frueh strukturell entschieden (nur 6 %
  //     enden innerhalb +-20).
  //   * MATCHBALL fuer eine Seite: gewinnt sie die naechste Runde, steht ihre Siegchance im
  //     Mittel bei mindestens TENNIS_DRUCK_MB_GEW (95 %), verliert sie sie, faellt sie auf
  //     hoechstens TENNIS_DRUCK_MB_VER (80 %) -- "ein Ball, der den Platz entscheidet, und
  //     einer, der ihn wieder oeffnet". Gemessen 1,16 je Kampf, nur in Runde 7-10;
  //     abgewehrt 0,34 je Kampf.
  //   * ENTSCHEIDUNGSPUNKT: letzte Runde mit Wichtigkeit >= 0,5 (Abstand hoechstens ~20
  //     Punkte), 0,50 je Kampf.
  //   * COMEBACK: Platzsieger, dessen Siegchance vor irgendeiner Runde bei hoechstens 15 %
  //     lag, 0,26 je Kampf.
  //   * TICKER-DOSIS: nur Runden mit Wichtigkeit >= 0,30 schreiben eine eigene Zeile (oberste
  //     ~6 % aller Runden, 3,5 je Kampf).
  // Ehrlich: das ist deutlich weniger Drama als das Rennen bis 7 haette (Papier: ~5
  // "abgewehrt" je Kampf) -- der Summen-Vorteil wird frueh deutlich, und genau das zeigen die
  // Zahlen jetzt, statt es zu ueberschreien.
  const TENNIS_DRUCK_SIGMA=30;
  const TENNIS_DRUCK_MB_GEW=0.95, TENNIS_DRUCK_MB_VER=0.80;
  const TENNIS_DRUCK_ENTSCHEIDUNG=0.50, TENNIS_DRUCK_COMEBACK=0.15, TENNIS_DRUCK_TICKER=0.30;
  // erf nach Abramowitz/Stegun 7.1.26 (Fehler < 1,5e-7) -- Math kennt keine erf.
  function tennisDruckErf(x){
    const t=1/(1+0.3275911*Math.abs(x));
    const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496735)*t+0.254829592)*t*Math.exp(-x*x);
    return x>=0?y:-y;
  }
  // Siegchance der Heimseite bei Stand v (Heim-Sicht) und k offenen Runden; nach der letzten
  // Runde (k=0) die feste Wertung aus `vorteil` (>0 Sieg, 0 Remis = halb, <0 Niederlage).
  function tennisSiegchance(v,k){
    if(k<=0)return v>0?1:v<0?0:0.5;
    return 0.5*(1+tennisDruckErf(v/(TENNIS_DRUCK_SIGMA*Math.sqrt(k))/Math.SQRT2));
  }
  // Voller Druckstand VOR einer Runde: Siegchance jetzt, erwartete Siegchance nach gewonnener
  // bzw. verlorener naechster Runde (Heim-Sicht) und deren Differenz = Wichtigkeit.
  const TENNIS_DRUCK_STUETZ=24;
  function tennisDruckStand(v,k){
    const w=tennisSiegchance(v,k);
    if(k<=0)return {w,gew:w,ver:w,imp:0};
    let sg=0,sv=0,g=0;
    for(let i=0;i<TENNIS_DRUCK_STUETZ;i++){
      const z=(i+0.5)/TENNIS_DRUCK_STUETZ*4, gw=Math.exp(-z*z/2), d=z*TENNIS_DRUCK_SIGMA;
      sg+=gw*tennisSiegchance(v+d,k-1); sv+=gw*tennisSiegchance(v-d,k-1); g+=gw;
    }
    return {w,gew:sg/g,ver:sv/g,imp:(sg-sv)/g};
  }
  // Anzeige einer Siegchance in Prozent: solange noch gespielt wird, nie "0 %"/"100 %"
  // (das Modell schliesst nichts aus -- ein Platz ist erst nach der letzten Runde entschieden).
  function tennisProzent(w,offen){
    const p=Math.round(w*100);
    return offen?Math.max(1,Math.min(99,p)):p;
  }
  // FORTSCHREIBUNG FUER GENAU EINE ENTHUELLTE RUNDE EINES PLATZES. Nur aufrufen, wenn BEIDE
  // Seiten diese Runde enthuellt haben (Gegen-Gate in stepBuehne(), `gegner.aktuell>=
  // u.aktuell`) -- dann ist `seite0.verlauf[r]` der echte, oeffentliche Stand und keine
  // Vorschau auf eine noch verdeckte Gegnerrunde. Liest `verlauf[r-1]`/`verlauf[r]`, schreibt
  // ausschliesslich `tennisDruck[brett]` (Anzeige-Zustand). Rueckgabe: die Wichtigkeit DIESER
  // Runde (Stand davor -- fuer die Ticker-Dosis von Fuehrungswechsel/BREAK) und die
  // Meldungen, die sie ausloest; feed() ruft der Aufrufer selbst.
  //
  // VORZEICHEN: alles intern in Heim-Sicht (w = Siegchance Heim); jede Meldung nennt die
  // Seite, fuer die sie spricht, und rechnet deren Prozentzahl aus ihrer eigenen Sicht
  // (Gast: 1-w). Der MATCHBALL gehoert der Seite, deren Siegchance nach einer gewonnenen
  // naechsten Runde >= TENNIS_DRUCK_MB_GEW waere -- also immer der fuehrenden.
  function tennisDruckRunde(u,gegner,art){
    const seite0=u.side===0?u:gegner, seite1=u.side===0?gegner:u;
    const r=u.aktuell, R=art.rundenN, brett=u.brett??0;
    const vVor=r>0?seite0.verlauf[r-1]:0, vNach=seite0.verlauf[r];
    const kNach=R-r-1;
    const vor=tennisDruckStand(vVor,R-r), nach=tennisDruckStand(vNach,kNach);
    let z=tennisDruck[brett];
    if(!z)z=tennisDruck[brett]={minW:[1,1],mb:null,mbZahl:[0,0]};
    z.minW=[Math.min(z.minW[0],vor.w),Math.min(z.minW[1],1-vor.w)];
    const name=(s)=>s===0?seite0.n:seite1.n;
    const pz=(s,st)=>tennisProzent(s===0?st.w:1-st.w,true);
    // Siegchance mit Namen der fuehrenden Seite ("Greenkraut 71 %"), bei 50 % "50 : 50" --
    // eine nackte "71 : 29" liesse offen, wer Heim und wer Gast ist.
    const chance=(st)=>Math.abs(st.w-0.5)<0.005?"50 : 50":(st.w>0.5?name(0)+" "+pz(0,st):name(1)+" "+pz(1,st))+" %";
    const platz="Platz "+(brett+1), ballw=(r+1)+"/"+R;
    const meldungen=[];
    const sieger=kNach>0?-1:(vNach>0?0:vNach<0?1:-1);
    const comeback=sieger>=0&&z.minW[sieger]<=TENNIS_DRUCK_COMEBACK;
    // 1) AUSGANG EINES ANGEKUENDIGTEN MATCHBALLS (aus der Vorrunde, s. Punkt 3).
    let gedeckt=kNach===0; // das Platzende beschreibt schon die "Platz gewonnen"-Zeile
    if(z.mb!=null){
      const s=z.mb, o=1-s, ds=(vNach-vVor)*(s===0?1:-1);
      if(kNach>0){
        if(ds<0)meldungen.push({seite:o,big:true,kind:"tennisAbgewehrt",txt:"ABGEWEHRT — "+name(o)
          +" wehrt den Matchball von "+name(s)+" ab ("+platz+", Ballwechsel "+ballw+"): Siegchance "
          +name(s)+" nur noch "+pz(s,nach)+" %."});
        else meldungen.push({seite:s,big:false,txt:name(s)+" nutzt den Matchball — "+platz
          +" so gut wie entschieden (Siegchance "+pz(s,nach)+" %)."});
        gedeckt=true;
      } else if(sieger===o&&!comeback){
        meldungen.push({seite:o,big:true,kind:"tennisAbgewehrt",txt:"ABGEWEHRT — "+name(o)
          +" wehrt den Matchball von "+name(s)+" ab und dreht "+platz+" mit dem letzten Ballwechsel."});
      }
      z.mb=null;
    }
    // 2) TICKER-DOSIS: nur grosse Runden bekommen eine eigene Zeile. "Punkte gut machen" ist
    // die Veraenderung von `vorteil` (das Mass, das den Platz entscheidet), NICHT der
    // T-F1a-Punktgewinner mit Aufschlag-Zuschlag -- die beiden koennen bei knappen Runden
    // auseinanderfallen, und die Siegchance haengt nur am `vorteil`.
    if(!gedeckt&&vor.imp>=TENNIS_DRUCK_TICKER){
      const d=vNach-vVor, s=d>0?0:d<0?1:-1;
      meldungen.push({seite:s<0?0:s,big:false,txt:"Großer Ballwechsel auf "+platz+" ("+ballw
        +", Wichtigkeit "+vor.imp.toFixed(2).replace(".",",")+"): "
        +(s<0?"keiner macht Punkte gut":name(s)+" macht "+Math.abs(d)+" Punkte gut")
        +" — Siegchance jetzt "+chance(nach)+"."});
    }
    // 3) ANKUENDIGUNG FUER DIE NAECHSTE RUNDE (nur solange noch eine offen ist).
    if(kNach===1&&nach.imp>=TENNIS_DRUCK_ENTSCHEIDUNG){
      const f=vNach>0?0:vNach<0?1:-1;
      meldungen.push({seite:f<0?0:f,big:true,kind:"tennisEntscheidung",txt:"ENTSCHEIDUNGSPUNKT — "+platz
        +": der letzte Ballwechsel entscheidet, "+(f<0?"Gleichstand":name(f)+" liegt nur "+Math.abs(vNach)
        +" Punkte vorn")+" (Siegchance "+chance(nach)+")."});
    } else if(kNach>0){
      for(const s of [0,1]){
        // Gast gewinnt die naechste Runde, wenn d<0 -- seine Siegchance ist dann 1-ver.
        const gew=s===0?nach.gew:1-nach.ver, ver=s===0?nach.ver:1-nach.gew;
        if(gew>=TENNIS_DRUCK_MB_GEW&&ver<=TENNIS_DRUCK_MB_VER){
          z.mb=s; z.mbZahl[s]++;
          meldungen.push({seite:s,big:true,kind:"tennisMatchball",txt:"MATCHBALL — "+name(s)+" ("+platz
            +(z.mbZahl[s]>1?", erneut":"")+"): gewinnt "+name(s)+" den nächsten Ballwechsel, ist der Platz so gut wie entschieden (Siegchance jetzt "
            +pz(s,nach)+" %)."});
          break;
        }
      }
    }
    // 4) COMEBACK am Platzende: Sieger lag vor irgendeiner Runde bei <= TENNIS_DRUCK_COMEBACK.
    if(comeback)meldungen.push({seite:sieger,big:true,kind:"tennisComeback",txt:"COMEBACK — "+name(sieger)
      +" gewinnt "+platz+", obwohl die Siegchance zwischenzeitlich bei "+tennisProzent(z.minW[sieger],true)+" % lag."});
    z.v=vNach; z.k=kNach; z.w=nach.w; z.imp=nach.imp; z.runde=r; z.namen=[seite0.n,seite1.n];
    // 5) DRUCK-UEBERSICHT, EINE ZEILE JE RUNDE (sobald der LETZTE Platz diese Runde
    // abgeschlossen hat -- die Warteschlange enthuellt Runde fuer Runde ueber alle Plaetze):
    // wo ist es offen, wo nur noch Tendenz, was ist so gut wie vergeben, und die erwartete
    // Zahl gewonnener Plaetze (Summe der Siegchancen). Ohne diese Zeile blieb der Ticker in
    // Spielen ohne fruehe knappe Plaetze ~40 s leer (Sichtpruefung 04.10.) -- die Leere war
    // ehrlich, aber stumm; jetzt sagt der Ticker, DASS es entschieden ist und wo nicht.
    // "normal"-Stufe (Zeilenbudget), nie Banner. Nach der letzten Runde nicht mehr (dort
    // sprechen die "Platz gewonnen"-Zeilen und die Schlusszeile).
    if(kNach>0){
      const bretterIdx=TEILNEHMER.filter(x=>x.side===0&&x.brett!=null
        &&TEILNEHMER.some(y=>y.side===1&&y.brett===x.brett)).map(x=>x.brett).sort((a,b)=>a-b);
      if(bretterIdx.length&&bretterIdx.every(b=>tennisDruck[b]&&tennisDruck[b].runde===r)){
        const offen=[],tendenz=[],vergeben=[]; let erwartetHeim=0;
        for(const b of bretterIdx){
          const t=tennisDruck[b], fw=Math.max(t.w,1-t.w); erwartetHeim+=t.w;
          const wer=Math.abs(t.w-0.5)<0.005?"50 : 50":(t.w>0.5?t.namen[0]:t.namen[1])+" "+tennisProzent(fw,true)+" %";
          if(fw<0.8)offen.push("Platz "+(b+1)+" ("+wer+")");
          else if(fw<TENNIS_DRUCK_MB_GEW)tendenz.push("Platz "+(b+1)+" ("+wer+")");
          else vergeben.push(String(b+1));
        }
        const teile=[];
        if(offen.length)teile.push("offen: "+offen.join(", "));
        if(tendenz.length)teile.push("Tendenz: "+tendenz.join(", "));
        if(vergeben.length)teile.push("so gut wie vergeben: Platz "+vergeben.join(", "));
        const fmt=(x)=>x.toFixed(1).replace(".",",");
        meldungen.push({seite:0,big:false,txt:"Druck nach Ballwechsel "+ballw+" — "+teile.join("; ")
          +" · erwartete Plätze Heim "+fmt(erwartetHeim)+" : "+fmt(bretterIdx.length-erwartetHeim)+" Gast."});
      }
    }
    return {impRunde:vor.imp,meldungen};
  }

  // TAUZIEH-VERSATZ FUER BUEHNEN-DUELL-BAHNEN (Chris, 22.09., zu einem Screenshot einer
  // Fechten-Uebersicht mit mehreren Bahnen nebeneinander: "hier sollte der gewinnende
  // spieler den anderen immer weiter zurück drängen damit man auch optisch besseres
  // feedback hat wer nun führt!"). EINE Funktion fuer alle Buehnen-Disziplinen, die zwei
  // Duellanten Kopf an Kopf auf einer eigenen Bahn zeigen — Fechten (zeichneFechten() unten)
  // und Speed-Schach (die zwei Spieler neben dem fokussierten Brett in zeichneSchach()
  // unten) — statt sie in jeder der beiden eigenen Zeichenfunktionen einzeln nachzubauen:
  // beide teilen dieselbe Geometrie-Konvention, dass die Heim-Seite (side 0) bei der
  // KLEINEREN x-Koordinate steht und "nach rechts" fuer beide Seiten "in Richtung Gegner"
  // bedeutet. Ein einziger additiver Versatz auf BEIDE x-Koordinaten reicht deshalb: bei
  // positivem Vorteil (Heim fuehrt) wandert Heims x nach rechts (vor, Richtung Gegner) UND
  // Gasts x ebenfalls nach rechts (zurueck, weil Gast schon rechts von Heim steht) —
  // symmetrisch umgekehrt bei negativem Vorteil. Tennis teilt diese Kopf-an-Kopf-Bahn NICHT
  // (zeichneTennis() zeigt zwei Team-Reihen ohne eigene Bahn je Paar, s. dortiger
  // "wortgleich aus dem generischen Zweig"-Kommentar) und bleibt deshalb aussen vor — kein
  // Bahn-Versatz ohne Bahn.
  //
  // REIN VISUELL: `v` ist der bereits vorhandene laufende Vorteil (dieselbe Zahl, die als
  // "+X Vorteil" ohnehin angezeigt wird, bzw. die Bewertungsbalken-Zahl bei Schach) — diese
  // Funktion LIEST ihn nur, schreibt nichts auf TEILNEHMER und aendert weder Sortierung noch
  // wert()/rezept/rho (nachgemessen fuer fechten UND speed-schach mit
  // scripts/miss-alle-disziplinen.mjs, s. PR-Beschreibung). `maxPx` begrenzt den Versatz,
  // damit Namen/Sprites erkennbar bleiben und sich Nachbarbahnen/Nachbarelemente (Zugliste,
  // Bewertungsbalken) nie ueberlappen — je Aufrufstelle so gewaehlt, dass selbst der volle
  // Versatz plus die groesste ueberlagerte Animation (Fechten: Ausfallschritt) innerhalb der
  // vorhandenen Geometrie bleibt, s. Kommentare an den beiden Aufrufstellen.
  const buehneTauziehVersatz=(v,maxV,maxPx)=>maxV>0?maxPx*Math.max(-1,Math.min(1,v/maxV)):0;

  let TEILNEHMER=[], buehneT=0, buehneUhrAbzug=0, buehneZeiger=0, buehneQueue=[], buehneAkt=0;
  // SANDSACK-FINALE (Paket 1, Opus-Konzept 03.10., docs/design/gewichtheben-sandsack-rennen-
  // opus-konzept-03-10.md): das Ergebnis des siebten Mannschaftspunkts nach den sechs Hantel-
  // Duellen. NULL ausserhalb von Gewichtheben und vor jedem bauBuehne()-Aufruf (Reset dort).
  // Schreibt NIE in TEILNEHMER.summe/.zweikampf/.runden/.duellGewonnen oder buehneQueue — nur
  // additive Felder (s. baueSandsackFinale unten) und dieses eigene Objekt.
  let LASTEN_FINALE=null;
  // NACHT-PAKET-SCHALTER FUER DIE BUEHNE (Muster der Nachtpakete 04./05.10., gleicher Name und
  // gleiche Schnittstelle wie auf den Speed-Schach-/Wettessen-Zweigen, damit ein spaeteres
  // Zusammenfuehren nur diese eine Objektzeile vereinen muss). Alle Schalter stehen
  // STANDARDMAESSIG AUF 0: dann laeuft jede Zeile der Buehne bit-identisch zu vorher.
  //
  //   gewichthebenSandsack  0 aus (sechs Hantel-Duelle wie bisher)
  //                         1 Weg C „Rennen ist das neue Gewichtheben": drei Sandsack-Laeufe
  //                           ERSETZEN die sechs Duelle (docs/design/gewichtheben-sandsack-
  //                           finale-wegc-format-05-10.md). Mechanik headless; Boxscore/HUD/
  //                           Kaderbildschirm/Sonden-Skripte (Stufe 3) sind NICHT verdrahtet.
  //                       2..5 Sechser-Bild sequentiell (Messvariante, s. baueSandsack6v6)
  //                       6/7  Sechser-Bild PARALLEL an drei Stationen (Messvariante, s.
  //                            baueSandsackParallel): 6 Zuteilung nach LAST, 7 per Formel
  //                       8    wie 6, an Station 1/2 aber als Zweier-Kette mit Entscheidung je
  //                            Traeger (ablegen+Rast / durchpowern / Direktuebergabe), s.
  //                            baueSandsackParallelKette (Messvariante, 05.10.)
  //                       9    wie 8, zusaetzlich Station 3 als eigene Zweier-Kette mit
  //                            Uebergabe am RAMPENFUSS (SANDSACK_PAR_KONF.ketteMarke3); die
  //                            115-kg-Saecke wechseln nur zwischen den beiden an Station 3
  //                            (Messvariante, 05.10.)
  //                       10   wie 9, aber FREIE STATIONSWAHL: jeder der sechs kann nach jedem
  //                            Zyklus an jede Station wechseln (Fussweg zwischen den Stapeln),
  //                            KI-Entscheidung nach awareness ("Auffassungsgabe"), s.
  //                            baueSandsackParallelFrei() (Messvariante, 05.10.)
  //
  //   speedSchachUhr  0 aus · 1 Stufe 1 „Das Blaettchen faellt" · 2 Stufe 1+2 „Tempo-Ansage"
  //                   (docs/design/speed-schach-nachtkonzept-03-10.md Abschnitt 3.2/3.3)
  //   wettessenMauer  0 aus · 1 K1 „Mauer als Fuellstand" · 2 K1+K2 „Haltung"
  //                   (docs/design/wettessen-nachtkonzept-03-10.md Abschnitt 3, K1/K2)
  //
  // Gesetzt nur ueber window.__arena.buehneFlags({...}) (Messskripte: --flags=...) oder, fuer
  // den Headless-Runner, ueber window.__olyBuehneFlags vor dem Laden. Die echte App setzt
  // beides nie.
  const BUEHNE_FLAGS={gewichthebenSandsack:0, speedSchachUhr:2, wettessenMauer:2};
  try{
    const startFlags=window.__olyBuehneFlags;
    if(startFlags&&typeof startFlags==="object")
      for(const k of Object.keys(BUEHNE_FLAGS))
        if(Number.isFinite(Number(startFlags[k])))BUEHNE_FLAGS[k]=Number(startFlags[k]);
  }catch(e){}
  // ===== GEWICHTHEBEN „DIE SCHICHT“ ALS ZWEITES FORMAT (29.11., docs/design/gewichtheben-schicht-bau-29-11.md) =====
  // Chris 29.11.: die besprochenen Format-Varianten spielbar machen. Die Sandsack-Schicht (Flag 10, 05.10., Sichtbarkeit 06.10.) lag
  // seit Oktober hinter BUEHNE_FLAGS.gewichthebenSandsack, den die App nie setzt. Jetzt waehlt sie der Kader-Umschlag
  // `formatByDisciplineId.gewichthebenFormat = "schicht"` (Messhebel `window.__arena.gewichthebenFormat("schicht"|"standard"|obj|null)`).
  // `ghSandsackFlag()` ist die EINE Stelle, die den wirksamen Flag-Wert liefert: ein gesetzter Messflag (BUEHNE_FLAGS, > 0) gilt
  // wie bisher; sonst 10, wenn die Schicht gewaehlt ist; sonst 0 = sechs Hantel-Duelle, Zeichen fuer Zeichen wie vorher.
  // Wertung (EIN MASS, Chris 28.11.): Team-Score = Silo-kg je Seite; Solo-Duelle = Slot i gegen Slot i nach dem eigenen Beitrag
  // zum Silo-kg (der Boxscore-Spalte), Gleichstand = Remis. Modus aus `formatByDisciplineId.wertungsModus.gewichtheben` (fehlt er,
  // gilt wie im Hantel-Duell der Modus von heute: solo), Messhebel `wertung:"team"|"solo"`.
  let GH_FORMAT_EXPLIZIT=null, GH_WM_EXPLIZIT=null, GH_JE_SEITE_VORHER=null;
  function ghSchichtGewaehlt(){
    if(GH_FORMAT_EXPLIZIT!=null)return GH_FORMAT_EXPLIZIT==="schicht";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.gewichthebenFormat;
    return f==="schicht";
  }
  function ghSandsackFlag(){
    const f=BUEHNE_FLAGS.gewichthebenSandsack;
    if(f>0)return f;
    return ghSchichtGewaehlt()?10:0;
  }
  // ===== BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md) =====
  // Chris 29.11. („bau das, alles mit deinen Empfehlungen“): Showcase, Wettessen und Speed-Schach sind vom INHALT her zu kurz
  // (60-62 s bei 1x, Band 180-360 s). Mehr Inhalt statt Dehnung -- je Disziplin derselbe Block DREIMAL:
  //   showcase       drei Auftrittsrunden (je 5 Durchgaenge), gewertet als Summe; Runde 2/3 aufsteigend nach Zwischenstand.
  //   wettessen      drei Gaenge (Vorspeise, Hauptgang, Nachtisch) zu je 10 Minuten, gewertet als Summe; Mauer je Gang.
  //   speed-schach   drei Partien je Brett (je 10 Zuege, eigene Uhr je Partie); das Brett gewinnt, wer mehr Partiepunkte hat
  //                  (Sieg 1, Remis ½); Gleichstand = Remis (ein Mass, kein verdeckter Tiebreak). Alle drei Partien werden gespielt.
  // JEDER BLOCK RECHNET WIE DER BISHERIGE EINZELBLOCK (Ermuedung, Uhr, Mauer, Haltungs-Minuten und Ansage block-lokal), also
  // dasselbe Rezept je Ereignis -- Pp wie vorher, rho waechst nur ueber die Verlaesslichkeit (Spearman-Brown).
  //   alt   ein Block (bit-gleich zu vorher, Fingerabdruck-Schutzsumme `BUEHNE-INHALT-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.showcaseFormat` / `wettessenFormat` /
  // `speedSchachFormat`, lib/resolve/buehne-inhalt.ts) und reist im Kader-Umschlag als `formatByDisciplineId.showcase` /
  // `.wettessen` / `.speedSchach` ("alt" | "neu") zu Host, Chromium-Runner und Node-Motor. Ohne Umschlag "neu". Messhebel
  // `window.__arena.buehneInhalt({showcase:"alt",...}|"alt"|"neu"|null)`.
  const BUEHNE_INHALT_BLOECKE=Object.freeze({alt:1, neu:3});
  const BUEHNE_INHALT_UMSCHLAG=Object.freeze({showcase:"showcase", wettessen:"wettessen", "speed-schach":"speedSchach"});
  // Pause zwischen zwei Bloecken (Sim-s): kurze Zwischenstand-Einblendung, keine Punkte, kein rr().
  const BUEHNE_BLOCK_PAUSE=3;
  let BUEHNE_INHALT_EXPLIZIT=null;
  function buehneInhaltRegel(d){
    if(!BUEHNE_INHALT_UMSCHLAG[d])return null;
    if(BUEHNE_INHALT_EXPLIZIT!=null){
      const e=typeof BUEHNE_INHALT_EXPLIZIT==="string"?BUEHNE_INHALT_EXPLIZIT:BUEHNE_INHALT_EXPLIZIT[d];
      if(e==="alt"||e==="neu")return e;
    }
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId[BUEHNE_INHALT_UMSCHLAG[d]];
    return f==="alt"?"alt":"neu";
  }
  // Setzt rundenN/bloecke/blockN der Disziplin auf die Regel (einmal je bauBuehne(); M.zurueck() stellt den Stand wieder her).
  function buehneInhaltAnwenden(d,bloeckeVorgabe){
    const art=BUEHNE_ART[d]; if(!art||art.rundenNBasis==null)return;
    const dz=(bloeckeVorgabe!=null||(BUEHNE_INHALT_UMSCHLAG[d]&&buehneInhaltRegel(d)==='alt'))?null:dauerBloeckeFuer(d);
    const b=bloeckeVorgabe!=null?bloeckeVorgabe:(dz?dz[0]:(BUEHNE_INHALT_BLOECKE[buehneInhaltRegel(d)]??1));
    // Ein Block hat bei der Dauer-Regel ggf. weniger Durchgaenge als der Einzelblock (Block kuerzen statt ueber 300 s).
    const bn=dz&&dz[1]?dz[1]:art.rundenNBasis;
    art.bloecke=b; art.blockN=bn; art.rundenN=bn*b;
  }
  // ===== DAUER (30.11., docs/design/dauer-nach-kadergroesse-30-11.md) =====
  // Chris 30.11.: jede Disziplin dauert beim VOLLEN Kader (6) 3 bis 5 Minuten (Ziel 4), bei natuerlicher Abspielgeschwindigkeit -- also mehr
  // INHALT, keine Zeitlupe. Mit weniger Spielern ist ein Spiel entsprechend kuerzer und wird NICHT gestreckt (Korrektur 30.11.): die Blockzahl
  // ist fuer jedes k die des vollen Kaders. Die Bloecke rechnen wie der Einzelblock (Budget je Attribut gleich, Pp wie vorher), gewertet wird
  // die Summe; vor jedem neuen Block haelt die Buehne mit einer Zwischenstand-Tafel an.
  //   neu  Bloecke nach DAUER_BLOECKE[d] (Standard fuer neue Saisons)
  //   alt  Stand vor dem 30.11. (Bloecke nach BUEHNE_INHALT_BLOECKE bzw. ein Block, bit-gleich, Fingerabdruck `DAUER-ALT`)
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.dauerRegel`, lib/resolve/dauer-nach-kadergroesse.ts) und reist
  // im Kader-Umschlag als `formatByDisciplineId.dauer` ("alt"|"neu"). Messhebel `window.__arena.dauerBloecke("alt"|"neu"|null)`.
  const DAUER_BLOECKE=Object.freeze({
    // Chris 30.11. (Korrektur): das Band 3-5 Minuten gilt beim VOLLEN Kader (6); mit weniger Spielern ist ein Spiel entsprechend kuerzer und
    // wird NICHT gestreckt. Die Blockzahl ist deshalb fuer jedes k die des vollen Kaders: [Bloecke] bzw. [Bloecke, Durchgaenge je Block].
    showcase:Object.freeze([4]),
    "speed-schach":Object.freeze([3]),
    eiskunstlauf:Object.freeze([3]),
    fechten:Object.freeze([2]),
    tennis:Object.freeze([3,4]),
  });
  // DAUER BREAKING UND I-SPY (01.12., docs/design/dauer-breaking-ispy-01-12.md): Regel "neu2" = "neu" (die fuenf Disziplinen oben) plus I-Spy
  // (zwei Hallen zu je 20 Zuegen) sowie Breaking (Tag-Team: mehr Umlaeufe bei weiter steigender Eskalation, Gauntlet: laengere Duelle).
  // "neu" bleibt fuer Saisons, die vor dem 01.12. so gestempelt wurden (gebuchte Spieltage bleiben unveraendert).
  const DAUER_BLOECKE_NEU2=Object.freeze({...DAUER_BLOECKE, "i-spy":Object.freeze([2,22])});
  // Breaking unter "neu2" (01.12.): zwei Runden. Tag-Team: zwei volle Kaempfe hintereinander (alle wieder bei vollen HP), in Runde 2 sind Schaden und
  // Gutschrift je Anschlag um 20 % hoeher (`eskalFaktor`: die Geraete schlagen haerter zu); gewertet wird die Summe, der Seitenstand sind die Lebenden
  // beider Kaempfe. Gauntlet: zwei Ketten (alle wieder bei vollen HP, Runde 2 legt die Geraete-Leiter drei Stufen hoeher an), HP 400 -> 450.
  // GEMESSEN: ein laengerer Kampf (HP x2,5) verschob das Budget je Attribut (Pp 10 -> 21) und senkte beim Gauntlet die Rangtreue (0,86 -> 0,70); ein
  // Versatz der Eskalations-Stufen in Runde 2 hob die Pp auf 21-32. Gleichmaessig 20 % mehr Schaden in Runde 2 bleibt bei Pp 13.
  const DAUER_BREAKING_TAGTEAM=Object.freeze({runden:2, hpFaktor:1.05, eskalVersatz:0, eskalFaktor:1.2});
  const DAUER_BREAKING_GAUNTLET=Object.freeze({hpMax:450, maxAnschlaege:600, runden:2, rundeHaerter:3});
  let DAUER_EXPLIZIT=null;
  // DREI STUFEN (01.12., docs/design/dauer-tdm-minidm-01-12.md): "alt" Stand vor dem 30.11.; "neu" die fuenf Buehnen-Disziplinen (Stand 30.11., TDM/Mini-DM
  // unveraendert); "neu2" = "neu" plus TDM (Best of 3 Gefechte, `TDM_SERIE`) plus Breaking (zwei Runden) und I-Spy (zwei Hallen, `DAUER_BLOECKE_NEU2`) -- Vorgabe ohne Umschlag. Wer nur "es gilt ueberhaupt eine neue Regel" fragt, nimmt `!=="alt"`.
  function dauerRegel(){
    if(DAUER_EXPLIZIT==="alt"||DAUER_EXPLIZIT==="neu"||DAUER_EXPLIZIT==="neu2")return DAUER_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.dauer;
    return f==="alt"?"alt":(f==="neu"?"neu":"neu2");
  }
  // [Bloecke(, Durchgaenge je Block)] der Disziplin bei Kadergroesse k nach der Dauer-Regel; `null` = Regel "alt" oder ohne Eintrag.
  function dauerBloeckeFuer(d){
    const r=dauerRegel(); if(r==="alt")return null;
    const t=(r==="neu2"?DAUER_BLOECKE_NEU2:DAUER_BLOECKE)[d]; if(!t)return null;
    return t;
  }
  // Block-Hilfen: bei einem Block (alle anderen Buehnen, Regel "alt") genau die alten Groessen.
  const bnBloecke=(art)=>(art&&art.bloecke>1)?art.bloecke:1;
  const bnBlockN=(art)=>bnBloecke(art)>1?art.blockN:art.rundenN;
  const bnBlockVon=(art,ri)=>bnBloecke(art)>1?Math.floor(Math.max(0,ri)/art.blockN):0;
  const bnLokal=(art,ri)=>bnBloecke(art)>1?ri%art.blockN:ri;
  // Zwischenstand-Pause: Warteschlangen-Indizes, an denen ein neuer Block beginnt (ohne 0), und die laufende Einblendung.
  let buehneBlockGrenzen=null, buehneBlockPauseBis=-Infinity, buehneBlockPauseGedient=null, buehneZwischenstand=null;
  for(const d of [...new Set([...Object.keys(BUEHNE_INHALT_UMSCHLAG),...Object.keys(DAUER_BLOECKE_NEU2)])]){
    const a=BUEHNE_ART[d]; if(!a)continue;
    a.rundenNBasis=a.rundenN; a.bloecke=1; a.blockN=a.rundenN;
    buehneInhaltAnwenden(d);
  }
  // Wort fuer einen Block je Disziplin (Anzeige).
  const bnBlockWort=(art)=>art.schach?"Partie":art.wettessen?"Gang":art.duett?"Programm":art.schatzsuche?"Halle":"Runde";
  const bnBlockWortPl=(art)=>art.schach?"Partien":art.wettessen?"Gänge":art.duett?"Programme":art.schatzsuche?"Hallen":"Runden";
  const WETTESSEN_GANG_NAMEN=["Vorspeise","Hauptgang","Nachtisch"];
  // WEG C (Stufe 2): Ergebnis der drei Sandsack-Laeufe, die bei BUEHNE_FLAGS.gewichthebenSandsack
  // die sechs Hantel-Duelle ersetzen. NULL bei Flag aus, ausserhalb von Gewichtheben und vor
  // jedem bauBuehne()-Aufruf (Reset dort).
  let SANDSACK_WEGC=null;
  // WEG C PARALLEL, STUFE 3 (06.10., docs/design/gewichtheben-sandsack-wegc-parallel-stufe3-
  // sichtbarkeit-06-10.md): der Film der Flag-10-Schicht (baueSandsackParallelFrei(), reine
  // Anzeige-Ausgabe) und die daraus gebaute Szene. Die Szene baut NUR build() (Live-Pfad), nie
  // MOTOREN[bd].bau() — die Messung sieht sie nie. Beide NULL bei Flag != 10 und in bauBuehne()
  // zurueckgesetzt.
  let SANDSACK_PAR_FILM=null, SANDSACK_PAR_SZENE=null;
  // FUEHRUNG IM BILD -- EISKUNSTLAUF (Broadcast-Praesentation Runde 2, 22.09., Vorschlag 2a,
  // umgesetzt 26.09.). Merkt sich nur, WELCHE Seite zuletzt fuehrte und SEIT WANN (in
  // buehneT-Zeit), damit das Bandenlicht in bodenEis() beim Fuehrungswechsel kurz aufhellen
  // kann statt abrupt umzuspringen -- rein zeichnerisch, kein Einfluss auf `wert()`/stepBuehne.
  let eisBandeSide=null, eisBandeSeit=-999;
  // EIS-HALO (E-B2, Broadcast-Optik Buehne-Auftritt 27.09., Runde-2-Vorschlag 2b): merkt sich
  // nur, ob das aktive Paar zuletzt UEBER oder UNTER der L/C-Referenz lag und seit wann, damit
  // der Halo am Kufenpunkt beim Ueberqueren kurz aufblinkt statt hart umzuspringen --
  // dasselbe Muster wie eisBandeSide/-Seit direkt darueber, rein zeichnerisch.
  let kuerHaloUeber=null, kuerHaloSeit=-999;
  // WETTESSEN: ALLE GLEICHZEITIG (Coney-Island-Tafel, S3, 23.09.). >1 NUR bei art.wettessen
  // (s. bauBuehne()/stepBuehne() unten) -- traegt die Anzahl Esser BEIDER Seiten in EINER
  // Runde, also wie viele zusammenhaengende buehneQueue-Eintraege ein einziger Enthuellungs-
  // Tick abdeckt. Bleibt 1 fuer jede andere Buehnen-Disziplin (unveraendertes Verhalten).
  let buehneGruppenGroesse=1;
  // S2 (Buehnenbild Gewichtheben): der zuletzt enthuellte Versuch, fuer die grosse
  // Last-Anzeige auf der Buehne (zeichneHeben liest nur das, kein zweites Protokoll).
  let letzterHebenZug=null;
  // DIE FALLAKTE (I-5, Task #42, docs/design/fable-ideen-arena-ispy-30-09.md Abschnitt
  // "I-5 · Die Fallakte — A, klein"): reine Anzeige, rein additiv, GENAU dieselbe Kategorie
  // wie letzterHebenZug direkt darueber -- gesetzt/gelesen ausschliesslich an der
  // ENTHUELLUNG (stepBuehne(), BB().schatzsuche-Zweig), NIE in baueSchatzsuche()/
  // ispySeiteTick() (dem rr()-verbrauchenden Gameplay-Rechner selbst). Kein rr()-Aufruf,
  // kein Einfluss auf u.summe/MOTOREN["i-spy"].wert() -- die Abnahme (miss-alle-
  // disziplinen.mjs/messe-arena-einfluss.mjs) ruft M.lauf() mit `stumm=true`, feed() kehrt
  // dort sofort zurueck (s. Kopf von feed()), die Set-/Objekt-Schreibzugriffe hier bleiben
  // folgenlos fuer jede gemessene Zahl. {0:{gefunden:Set<fundortIdx>, kategorien:{Wer/Wo/
  // Womit: Hinweistext}, gesamt:Zahl aktiver Fundorte}, 1:{...}} -- je Seite, neu gesetzt
  // in baueSchatzsuche() (s. dort).
  let ispyFallakte={0:null,1:null};
  // LAMPEN-FASSUNG VON letzterHebenZug (Folgefund zu PR #1091, Task #35, 01.10.): die
  // "Zuletzt: ..."-Zeile in zeichneHeben() las bislang `letzterHebenZug.r.ereignis` direkt --
  // dasselbe woertliche "gueltig"/"ungueltig" im Text, schon bei der Enthuellung sichtbar,
  // ANTRITT_T+ZUG_T vor der Lampe (s. hebenTickerAmUrteil()-Kommentar). Diese Variable wird
  // NUR in hebenTickerAmUrteil() (stepHeben(), Lampen-Moment) gesetzt, nie an der Enthuellung,
  // und ist damit fuer diese eine Zeile das, was letzterHebenZug fuer den Rest der Buehne ist.
  let letzterHebenLampenZug=null;
  // G1 (Fable-Ideen 30.09., Paket 2): einmal je Duell ein Ticker-Banner, wenn `teamLage`
  // "entscheidend" oder "entschieden" ist -- reiner Anzeige-Dedup (a und b enthuellen ihren
  // ersten Versuch unabhaengig voneinander, dieses Set verhindert die doppelte Zeile), kein
  // Einfluss auf hebeUebung()/baueHebenDuelle() selbst.
  const hebenTeamBannerGezeigt=new Set();
  // BROADCAST-SENDUNGSRHYTHMUS PAKET B (06.10.), B2/B3/B4 — rein praesentationale
  // Zustaende, GENAU dieselbe Kategorie wie letzterHebenZug/hebenTeamBannerGezeigt oben:
  // Wandzeit-Timer (jetztMs(), NICHT rr()-Simulationszeit, s. CLAUDE.md-Auftrag) bzw. ein
  // Simulationszeit-Stempel (buehneT, fuer B4), die NUR steuern, WAS zeichneHeben() gerade
  // zeichnet. Kein rr(), kein Schreibzugriff auf TEILNEHMER/u.summe, keine Wirkung auf
  // MOTOREN["gewichtheben"].wert() -- disziplinProbe()/miss-alle-disziplinen.mjs rufen diese
  // Variablen nie ab (sie lesen nur den Simulationszustand, nicht den Zeichenpfad).
  //
  // B2 (Duell-Bauchbinde): `hebenLetzteAktivNr` merkt sich das zuletzt gezeigte aktive Duell
  // (zeichneHeben()s `aktivNr`) -- aendert es sich, startet ein 2,5s-Wandzeit-Fenster
  // (`hebenBauchbindeSeitMs`/-BisMs), waehrenddessen die Unterzeile eingeblendet bleibt.
  let hebenLetzteAktivNr=null, hebenBauchbindeSeitMs=0, hebenBauchbindeBisMs=0;
  // B3 (Zwischenstand nach dem Reissen): `hebenZwischenstandGezeigt` verhindert die doppelte
  // Tafel je Duell (dasselbe Dedup-Muster wie hebenTeamBannerGezeigt direkt darueber),
  // `hebenZwischenstandDuell`/-SeitMs/-BisMs sind das Wandzeit-Fenster der GERADE sichtbaren
  // Tafel.
  const hebenZwischenstandGezeigt=new Set();
  let hebenZwischenstandDuell=null, hebenZwischenstandSeitMs=0, hebenZwischenstandBisMs=0;
  // B4 (Kreidewolke): Simulationszeit-Stempel (buehneT), bis wann der groessere "Knall"-Ring
  // nach einer tatsaechlichen Ansage-Aenderung noch zu sehen ist (s. stepBuehne(), derselbe
  // Moment wie der vorhandene sfx("gewichtheben","kreide")-Aufruf). -Infinity statt 0, damit
  // `buehneT<hebenKreideKnallBisT` vor dem allerersten Versuch nicht faelschlich zutrifft.
  let hebenKreideKnallBisT=-Infinity;
  // KETTENLEISTE (B1, Broadcast-Optik-Recherche 27.09., Klasse A): dasselbe Muster wie
  // letzterHebenZug oben, nur fuer den Gauntlet. `letzterGauntletZug` haelt den zuletzt
  // ENTHUELLTEN Anschlag fest (reveal-gegatet, s. Aufruf in stepBuehne unten) -- exakt das,
  // was `gauntletZugJetzt()` je Teilnehmer schon einzeln liest, hier nur GLOBAL fuer die
  // ganze Kette (die aktuelle Kampf-Nummer haengt an BEIDEN Seiten gemeinsam, nicht an
  // einem Teilnehmer). `gauntletReihen` haelt die feste Kampfreihenfolge je Team
  // ({0:[...],1:[...]}, Team-Slot-Reihenfolge aus baueGauntlet()) -- rein strukturell,
  // keine Zufallszahl, dieselbe Kategorie wie u.duellNr beim Gewichtheben.
  let letzterGauntletZug=null, gauntletReihen=null;
  // B5 (Broadcast-Optik-Recherche 27.09., Klasse A): DER MOMENT „GEBROCHEN". Anders als
  // `letzterGauntletZug` (jeder Anschlag, ueberschrieben beim naechsten Anschlag desselben
  // oder eines neuen Bouts) haelt `letzterGauntletBruch` NUR den zuletzt enthuellten K.O.-
  // Anschlag fest, zusammen mit dem Buehnen-Zeitstempel `bruchT` -- ohne das wuerde der
  // Stempel schon 0,35s spaeter (der naechste Anschlag des naechsten Bouts) wieder
  // verschwinden, bevor er ueberhaupt zu lesen war. Reine Lese-/Merk-Struktur, kein rr(),
  // gesetzt nur reveal-gegatet in stepBuehne (s. dort), gelesen nur in zeichneBreaking().
  let letzterGauntletBruch=null;
  // B6 (Broadcast-Optik-Recherche 27.09., Klasse A): STANDZEIT. Buehnen-Zeitstempel, an dem
  // der aktuell laufende Bout (r.bout) zum ersten Mal enthuellt wurde -- "wie lange steht
  // dieser Kampf schon" (Doku: "Standzeit in Zuschauerzeit seit Beginn des Kampfes", nach
  // Survivor-Vorbild). Reveal-gegatet wie `letzterGauntletBruch`: gesetzt nur, wenn sich
  // `r.bout` gegenueber dem zuletzt enthuellten Zug aendert (s. stepBuehne).
  let gauntletBoutStartT=null;
  // S-Schach (Buehnenbild Speed-Schach): welches Brett gerade im Fokus steht.
  // schachPin!=null haelt es fest (Klick auf ein Mini-Brett/den Kadernamen) und
  // schaltet die Regie-Automatik ab; schachMiniRects sind die zuletzt gezeichneten
  // Mini-Brett-Rechtecke, fuer den Klick-Trefftest (s. verdrahteSchachPin).
  // schachFokusRect ist das Rechteck des GROSSEN Bretts. Opus-Review-Fund (06.09.): ohne
  // das war "ein zweiter Klick loest" (Plan A.5 Regel 2) unerreichbar — ein gepinntes
  // Brett IST immer das Fokus-Brett, und das Fokus-Brett wird aus der Mini-Reihe
  // herausgenommen (`if(i===fb)continue`). Damit stand sein Rechteck nie in
  // schachMiniRects, der Zweig `schachPin===i` in schachPinUmschalten war toter Code, und
  // der Pin liess sich nur noch VERSCHIEBEN, nie loesen. Der Plan sah als zweiten Weg die
  // Kaderleiste vor; die ist bewusst nicht gebaut, also nimmt jetzt das Fokus-Brett
  // selbst den Loese-Klick.
  let schachFokus=0, schachPin=null, schachMiniRects=[], schachFokusRect=null;
  // TENNIS/FECHTEN-NAHANSICHT (26.09., Audit-Empfehlung 3,
  // docs/design/ui-bewegungs-audit-26-09.md): welches Brett gerade in der grossen
  // Nahansicht steht -- dieselbe Rolle wie schachFokus oben, ueber duellFokusWaehlen()
  // (s. dort, direkt vor zeichneTennis()). KEIN Pin: anders als Schach gibt es hier
  // keinen Klick-Handler dafuer, das war nicht Teil des Auftrags.
  let tennisFokus=0, fechtenFokus=0;
  // DUELLE NACHEINANDER (Auftrag s, 28.11., docs/design/duelle-nacheinander-hockey2v2-28-11.md). Chris (27.11.): "du musst
  // aufhoeren wenn spieler nacheinander dran sind immer hin und her zu springen wie bei tennis [...] es soll duell fuer duell
  // gespielt werden! sonst verliert man den ueberblick". Tennis und Speed-Schach enthuellten ihre vorab fertig gerechneten
  // Ballwechsel/Zuege bisher Runde fuer Runde ueber ALLE Plaetze/Bretter (Platz 1, 2, ... 6, dann wieder Platz 1) -- die
  // Kamera und der Ticker sprangen bei jedem Schritt auf einen anderen Platz. Jetzt laeuft ein Duell (ein Platz, ein Brett,
  // das Doppel als ein Rubber) vollstaendig durch, dann das naechste -- dasselbe Muster wie die Fechtstaffel (F-F1) und die
  // Heber-Duelle. REINE ANZEIGE: `buehneQueue` traegt dieselben Eintraege in anderer Reihenfolge, kein rr(), dieselbe
  // Gesamtdauer. Die einzige reihenfolgeabhaengige Buchung (Speed-Schach S-F1, Remis als Mannschaftstaktik: liest den Stand
  // der UEBRIGEN Bretter) wird vorab auf der parallelen Zeitachse entschieden (schachRemisVorab()), damit die Wertung
  // bit-gleich bleibt. Messhebel: window.__arena.duellReihenfolge("parallel"|"nacheinander").
  let duellNacheinander=true;
  // Pro Spiel: laeuft die Warteschlange gerade Duell fuer Duell (Fechten immer, Tennis/Schach mit duellNacheinander)?
  let duellQueueNacheinander=false;
  // Speed-Schach: Brett -> Zugindex, an dem das Remis (S-F1) auf der parallelen Zeitachse fiel; null = live rechnen.
  let schachRemisPlan=null;
  // T-N1 DRUCKMESSER (s. tennisDruckStand() oben): reiner Anzeige-Zustand je Platz, von
  // tennisDruckRunde() in stepBuehne() fortgeschrieben, von zeichneTennis() (Spannungsleiste,
  // Siegchance im Kopf) gelesen. Modulzustand wie tennisFokus, NICHT auf TEILNEHMER --
  // nichts davon fliesst in summe/vorteil/verlauf/wert()/rr(). Je Platz:
  //   {v, k, w, imp, minW:[heim,gast], mb:Seite|null, mbZahl:[heim,gast]}
  let tennisDruck=[];
  // "matt"-Ton (Ziel 5, A4) darf nur EINMAL je Spiel feuern, sobald das Duell entschieden
  // ist (alleFertig && siegSeite!=null, s. zeichneSchach) — sonst spielt jeder weitere
  // Frame nach dem Sieg den Ton erneut ab. Reset hier statt in reset() (s. Kommentar dort
  // fuer den Loop-N1-Fix): bauBuehne() laeuft garantiert bei JEDEM neuen Buehnen-Match,
  // ob ueber reset() oder einen frischen setDisc().
  let schachMattGehoert=false;
  // ENDSTAND-OVERLAY-WAECHTER (Buehnen-Endstand-Nachtrag, 27.09.): dasselbe
  // Einmal-Melden-Muster wie `bahnEndeGemeldet` (s. dort) -- ohne diese Bremse wuerde
  // updateHudBuehne() das #endstand-Overlay bei JEDEM Frame nach `done` erneut aufbauen
  // und die Feed-/Callout-Zeile erneut feuern (buehnenBewegung() laeuft ja bewusst
  // WEITER, s. stepBuehne()s "N-Fix"-Kommentar oben). Reset hier statt in reset(),
  // aus demselben Grund wie schachMattGehoert direkt darueber: bauBuehne() laeuft
  // garantiert bei jedem neuen Buehnen-Match.
  let buehneEndeGemeldet=false;

  // WAGNIS IST EIN WAGNIS (26.09., Befund B aus docs/design/buehne-auftritt-opus-konzeptreview-
  // 26-09.md Abschnitt 1.3). Vorher stand WAGNIS im generischen Auftritt-Rechner unten in
  // genau EINEM Term: als Multiplikator auf den Bonus BEI ERFOLG (0,4+WAGNIS*0,006). In der
  // Erfolgschance stand es nicht — mehr Wagnis brachte also ausschliesslich mehr Punkte und
  // nie einen Fehlschlag mehr (d erfolg/d WAGNIS = 0). Derselbe Fehler, den Gewichtheben am
  // 06.09. mit HEBEN_WAGNIS_ANSAGE_FLEX behoben hat.
  //
  // Jetzt ein echter Trade-off, symmetrisch um den Mittelwert 50 (Muster `(u.ANSAGE-50)` im
  // Heben): wer mehr wagt, trifft SELTENER (RISIKO senkt die Erfolgschance) und holt bei
  // Gelingen MEHR (ERTRAG hebt den Spitzenmoment-Bonus steiler als vorher). Wer wenig wagt,
  // spielt sicherer und kleiner. Bei WAGNIS 50 ist beides exakt der alte Wert (Chance
  // unveraendert, Bonusfaktor 0,4+50*0,006 = 0,7) — ein durchschnittlicher Teilnehmer
  // merkt nichts, die Erfolgsquoten verschieben sich nur an den Raendern.
  //
  // Die Staerke ist bewusst klein gehalten: RISIKO 0,0015 heisst bei WAGNIS 80 rund 4,5
  // Prozentpunkte weniger Erfolg, bei WAGNIS 20 ebenso viel mehr (im Kader liegt WAGNIS
  // zwischen etwa 5 und 99, also hoechstens rund 7 Prozentpunkte Verschiebung; die mittlere
  // Erfolgsquote je Disziplin bewegt sich um weniger als einen Prozentpunkt). ERTRAG ist so
  // gewaehlt, dass die ERWARTUNG je Durchgang mit WAGNIS weiterhin steigt (die
  // Matrixattribute hinter WAGNIS sollen ihr Gewicht behalten, s. Pp-Abnahme in CLAUDE.md) —
  // was sich aendert, ist die STREUUNG: der Mutige faellt oefter und glaenzt hoeher, und
  // das Wagnis zahlt sich umso mehr aus, je sicherer seine TECHNIK/NERVEN sind.
  // Kalibriert ueber ein Raster (RISIKO 0,0008-0,002, ERTRAG 0,009-0,018) gegen alle sechs
  // Disziplinen, die diesen Block durchlaufen (Speed-Schach, Tennis, Fechten, Showcase,
  // Eiskunstlauf, Wettessen): rho je Spiel kaderfest ueberall ueber 0,80, Pp gegenueber
  // vorher bei fuenf von sechs gleich oder besser, s. PR-Beschreibung.
  //
  // NICHT betroffen: Gewichtheben (eigenes Risiko ueber HEBEN_WAGNIS_*), I-Spy (eigener
  // Rechner), Breaking (gauntletRunde() fuehrt die alte Formel bewusst weiter, eigene
  // Abnahme noetig, bevor sie mitzieht).
  const BUEHNE_WAGNIS_RISIKO=0.0015; // je Punkt WAGNIS ueber 50: weniger Erfolgschance
  const BUEHNE_WAGNIS_ERTRAG=0.014;  // je Punkt WAGNIS ueber 50: mehr Bonusfaktor (vorher 0,006)
  const buehneErfolgschance=(L)=>Math.max(0.05,Math.min(0.94,
    0.15+L.TECHNIK*0.0055+L.NERVEN*0.0035-(L.WAGNIS-50)*BUEHNE_WAGNIS_RISIKO));
  const buehneWagnisFaktor=(L)=>Math.max(0,0.7+(L.WAGNIS-50)*BUEHNE_WAGNIS_ERTRAG);

  // FEATURE-FLAGS DER BUEHNEN-NACHTKONZEPTE (04.10., Klasse B) — speedSchachUhr/wettessenMauer
  // leben seit dem Zusammenfuehren mit dem Gewichtheben-Weg-C-Zweig (s. BUEHNE_FLAGS/der erste
  // try-Block weiter oben) in GENAU DEMSELBEN BUEHNE_FLAGS-Objekt wie gewichthebenSandsack —
  // zwei unabhaengig entstandene Schalterbloecke, eine Menge. Kein zweiter `const`/`try` mehr
  // hier, sonst ueberschriebe die zweite Deklaration lautlos die erste (genau der Fehler, den
  // der Merge hier aufgedeckt hat).
  // PAUSCHALE HALTUNG JE SEITE — NUR fuer Messungen ("alle rechnen", "Heim blitzen, Gast KI"
  // usw., Messpflicht der Konsultation 02.10. Regel 5: KI-Regel beidseitig plus Extremfaelle).
  // null = keine Vorgabe (Aufstellung bzw. KI-Vorgabe gilt). Gesetzt nur ueber
  // window.__arena.buehneHaltungTest(), nie im Spiel.
  let buehneHaltungTest={0:null,1:null};
  // WOHER EINE HALTUNG KOMMT, in Prioritaet: (1) Messvorgabe je Seite, (2) die Aufstellung
  // (`place[n].haltung`, das neue dritte Feld der Uebergabe {d,slot,haltung} — s.
  // echterKader.aufstellung weiter unten und lib/foundation/battle-arena/arena-aufstellung-
  // adapter.ts), (3) null = die KI-Vorgabe der jeweiligen Disziplin entscheidet. Nur Werte aus
  // `erlaubt` werden angenommen; alles andere faellt still auf die KI zurueck (alte Aufrufer,
  // Tippfehler, Haltung einer anderen Disziplin).
  function buehneHaltungVon(p,seite,erlaubt){
    const t=buehneHaltungTest[seite];
    if(t&&erlaubt.includes(t))return t;
    const e=place[p.n];
    if(e&&e.d===buehneDisc&&erlaubt.includes(e.haltung))return e.haltung;
    return null;
  }

  // ============ STRATEGIE-VORLAGEN JE TEAM (Pilot Wettessen, 17.11.) ============
  // docs/design/strategie-templates-16-11.md (Abschnitte 1.3, 3.2, 3.3, 6.1, 7 Schritt 1), von Chris am
  // 17.11. mit den fuenf Empfehlungen aus Abschnitt 8 freigegeben. Eine Vorlage aendert, WAS die
  // Spieler einer Mannschaft tun, nie WIE GUT: keine Stat, kein Rezept-Gewicht, keine Eignungsmatrix,
  // keine Erfolgschance ausserhalb der laengst abgenommenen Haltungs-Mechanik.
  //
  // NEUTRAL = FELD FEHLT. Ohne Eintrag liest der Motor KEINE neue Stelle ausser dieser einen
  // Nachschlage-Funktion, zieht KEINEN zusaetzlichen rr()-Wurf und schreibt KEIN neues Feld an
  // TEILNEHMER/Laeufer (Zuordnung Vorlage <-> Esser in der WeakMap `strategieVorlageKF`, Muster
  // kontaktZaehlerMap) -- bit-identisch, nachweisbar ueber scripts/pruefe-wertung-fingerabdruck.mjs.
  //
  // Quellen, in Prioritaet: (1) Messvorgabe `strategieTest[d]` (nur window.__arena.strategieVorlagen(),
  // nie im Spiel), (2) der Umschlag `echterKader.strategieByDisciplineId[d]` = [Heim, Gast] (Host und
  // Vorlauf/Buchung bauen ihn mit DERSELBEN Funktion, lib/foundation/battle-arena/arena-strategie-
  // adapter.ts, und nur hinter der Flagge OLY_STRATEGIE_VORLAGEN). Nur Kennungen aus STRATEGIE_VORLAGEN[d]
  // werden angenommen; alles andere ist still neutral (Muster buehneHaltungVon). Der Katalog mit Texten
  // steht in lib/lineups/strategie-vorlagen.ts; tests/strategie-vorlagen-wettessen.test.ts haelt beide
  // Kennungslisten deckungsgleich. Wert = Richtung der Verschiebung in Stufen (-1 defensiv, +1 offensiv).
  const STRATEGIE_VORLAGEN={wettessen:{kontrolliert:-1, reinhauen:1}};
  let strategieTest={};
  const strategieVorlageKF=new WeakMap();   // TEILNEHMER -> {vorlage, ki} (nur bei aktiver Vorlage)
  function strategieVorlageVon(d,seite){
    const kat=Object.prototype.hasOwnProperty.call(STRATEGIE_VORLAGEN,d)?STRATEGIE_VORLAGEN[d]:null;
    if(!kat)return null;
    const quelle=Object.prototype.hasOwnProperty.call(strategieTest,d)?strategieTest[d]
      :(echterKader&&echterKader.strategieByDisciplineId?echterKader.strategieByDisciplineId[d]:null);
    if(!Array.isArray(quelle))return null;
    const v=quelle[seite];
    return (typeof v==="string"&&Object.prototype.hasOwnProperty.call(kat,v))?v:null;
  }

  // ============ SPEED-SCHACH „DIE UHR WIRD DER DRITTE SPIELER" (Stufe 1 + 2) ============
  // docs/design/speed-schach-nachtkonzept-03-10.md, Abschnitt 3.1-3.3, gebaut 04.10.
  //
  // STUFE 1 — DAS BLAETTCHEN FAELLT. Jeder Spieler bekommt eine echte Uhr (180 s), die aus
  // seinen EIGENEN Haenden laeuft: Sub-Skill TEMPO (speed 50 / dexterity 30 / awareness 20 —
  // nur Matrixattribute, die schon in WAGNIS/NERVEN/TECHNIK sitzen, kein neues Attribut).
  // Jeder Zug kostet 12 s (starker Zug) bzw. 17 s (schwacher Zug), mal
  // (1 + (50 − TEMPO)·0,022). Das ist die ENTKOPPELTE Uhr aus Tabelle 5.2: mit den alten
  // 8/20 s fiel nur, wer ohnehin auf Punkte verlor (0,1 % Flagg-Entscheid gegen den
  // Vorteil, "das erzaehlt nichts Neues") — erst 12/17 s mit dem staerkeren Tempo-Faktor
  // erzeugt den Botez-Hansen-Moment. Faellt genau einer der beiden auf 0, hat er das Brett
  // AUF ZEIT verloren, egal wie der Vorteil steht; fallen beide oder keiner, entscheidet
  // `vorteil` wie bisher (ein Remis bleibt ein Remis — KEIN Tiebreak, KEIN Armageddon:
  // Chris' Design-Leitlinie, Mannschaftskaempfe duerfen 3:3 enden).
  //
  // Stufe 1 ist rho-/Pp-NEUTRAL PER KONSTRUKTION: Erfolgschance, Punkte, rr()-Verbrauch und
  // damit u.summe (der Messwert von MOTOREN["speed-schach"].wert()) bleiben Zeichen fuer
  // Zeichen gleich — die Uhr liest die fertigen Zuege nur nach, wie schachUhrWert() es fuer
  // die Anzeige schon immer tat. Geaendert ist nur, WER das Brett gewinnt (`u.zeitSieg`,
  // gelesen ueber duellBrettSieg() an jeder Stelle, die bisher `vorteil>0` las).
  //
  // STUFE 2 — DIE TEMPO-ANSAGE (Chris' Manager-Hebel). Je Brett vorab "rechnen" (Zeit ×1,30,
  // Erfolgschance +4 pp), "normal" oder "blitzen" (Zeit ×0,72, −4 pp). Zeitnot wirkt ins
  // Rezept: wer einen Zug mit weniger als 30 s auf der Uhr beginnt, spielt ihn mit
  // 0,10·(1−NERVEN/100)·1,6 weniger Erfolgschance (will/determination daempfen); ist das
  // Blaettchen gefallen, bringen die RESTZUEGE 0 Punkte (woertlich Konzept 3.3: der Zug, mit
  // dem die Uhr auf 0 lief, ist gespielt und zaehlt noch; alle danach nicht — gemessen
  // gleichwertig zur strengeren Lesart, rho 0,899 gegen 0,895, Pp 12,1/11,0 gegen 11,8/11,4). Damit
  // aendert sich u.summe — Stufe 2 braucht ihre eigene Messrunde (s. stand-aller-
  // disziplinen.md, Nachtrag 04.10.).
  //
  // KI-VORGABE = DIE ZEITBUDGET-REGEL (Abschnitt 3.3), NICHT "schnelle Haende blitzen": die
  // rechnendste Ansage, deren ERWARTETE Uhrzeit (aus Erfolgschance und TEMPO, ohne Wurf) plus
  // 25 s Sicherheitsrand unter 180 s bleibt, sonst Blitzen. Die naive Regel trieb Pp in der
  // Sonde auf 21,6 (ein speed-Zuwachs kippte die KI in die flachere Ansage) — die KI-Vorgabe ist
  // Teil der Mechanik, nicht Beiwerk. Gilt fuer BEIDE Seiten gleich, solange die Aufstellung
  // keine Ansage traegt.
  const SCHACH_UHR_START=180, SCHACH_ZEITNOT_S=30;
  const SCHACH_ZUG_STARK_S=12, SCHACH_ZUG_SCHWACH_S=17;
  const SCHACH_TEMPO_K=0.022;
  const SCHACH_TEMPO_REZEPT={speed:50,dexterity:30,awareness:20};
  const SCHACH_ANSAGEN=["rechnen","normal","blitzen"];
  const SCHACH_ANSAGE={rechnen:{zeit:1.30,erfolg:0.04}, normal:{zeit:1,erfolg:0}, blitzen:{zeit:0.72,erfolg:-0.04}};
  const SCHACH_ZEITNOT_ABZUG=0.10, SCHACH_ZEITNOT_SKALA=1.6;
  const SCHACH_KI_RAND_S=25;
  // S-F1 -- REMIS ALS MANNSCHAFTSTAKTIK (Fable-Ideen Buehne-Duell 30.09., docs/design/
  // fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F1", Klasse B). Remis kam bisher nur ueber
  // den reinen Punktgleichstand vor (`vorteil===0`, 0,24 % aller Bretter, CLAUDE.md) -- real ist
  // Remis im Mannschaftskampf eine ECHTE ENTSCHEIDUNG: wer im Endspiel ausgeglichen steht UND
  // dessen Team den Kampf schon fuehrt, nimmt das Remis; wer zurueckliegt, spielt weiter. Zwei
  // Konstanten, dieselbe Kalibrier-Methode wie ueberall im Motor (gemessen, nicht geraten):
  //
  //   SCHACH_REMIS_AB_ZUG       "ab Zug 8" (Dokument woertlich) -- `art.rundenN` ist 10, das
  //                             Endspiel ist also nur das letzte Drittel der Partie.
  //   SCHACH_REMIS_SCHWELLE     "nahe ausgeglichen" -- kalibriert an der echten Verteilung von
  //                             |verlauf[7]| ueber 1800 Bretter (live-save-Kaderfamilie, 300
  //                             Spiele): 2,9 % aller Bretter liegen dort unter 10, 5,2 % unter
  //                             15, 6,4 % unter 20, 9,0 % unter 25. 20 trifft echte Endspiel-
  //                             Naehe (deutlich unter dem Median-Zugwert von ~60-90 Punkten),
  //                             ohne so breit zu greifen, dass jedes mittelknappe Brett
  //                             remisiert wuerde.
  //   SCHACH_REMIS_TEAM_TOLERANZ s.u.
  //
  // DIE MANNSCHAFTS-BEDINGUNG ("das Team dieses Bretts fuehrt oder gleichauf liegt"): ein Remis
  // braucht IMMER beide Seiten -- presst ein Team von hinten, nimmt es keinen Ausgleich an, egal
  // wie ausgeglichen die Stellung objektiv ist (das Dokument woertlich: "wer zurueckliegt,
  // spielt weiter"). Symmetrisch gelesen (keine Seite darf objektiv im Nachteil sein) heisst
  // das im Kern: unter den BEREITS ENTSCHIEDENEN anderen Brettern (voll enthuellt ODER von S-F2
  // als "vorzeitig entschieden" geflaggt) darf KEINE Seite klar zurueckliegen, s. stepBuehne()-
  // Kommentar unten fuer die volle Herleitung.
  //
  // EXAKTER GLEICHSTAND WAERE DIE REINSTE LESART, TRIFFT ABER PRAKTISCH NIE (gemessen, nicht
  // geraten, s. PR-Beschreibung): dieser Motor ist stark eignungsdominiert (derselbe Befund wie
  // Hockeys "58 % Rang 1", CLAUDE.md) -- das staerkere Team gewinnt meist MEHRERE Bretter
  // zusammenhaengend, ein exakter Teampunkte-Gleichstand unter den bereits entschiedenen
  // Brettern kam in der Kalibrierstichprobe nur in 2,5 % der remis-waehlbaren Faelle vor
  // (1 von 40 Stichproben, typischer Abstand sonst 2-5 Brettpunkte). `SCHACH_REMIS_TEAM_TOLERANZ`
  // ist das kleinste Zugestaendnis, das daraus wieder eine BEOBACHTBARE Mechanik macht, ohne die
  // Bedingung aufzuweichen: hoechstens EIN Brettpunkt Rueckstand zaehlt noch als "im Rennen", nicht
  // als "presst von hinten" -- bei nur sechs Brettern ist ein Rueckstand von 1 Punkt unter den
  // bisher entschiedenen Brettern (oft nur 1-2 von 6) noch keine klare Niederlageserie. Mit
  // Toleranz 1 stieg die gemessene Remisquote von 0,13 % auf 1,83 % aller Bretter (9,4 % aller
  // Spiele mit mindestens einem Remis-Brett, 500 Spiele) -- real genug, um sichtbar zu sein, ohne
  // jedes knappe Brett zu remisieren.
  const SCHACH_REMIS_AB_ZUG=8, SCHACH_REMIS_SCHWELLE=20, SCHACH_REMIS_TEAM_TOLERANZ=1;
  // Untergrenze 0,5: ein TEMPO ueber 72 wuerde die Zugzeit sonst unter die Haelfte druecken —
  // im Kader praktisch unerreichbar, nur ein Sicherheitsnetz gegen negative Zugzeiten.
  const schachTempoFaktor=(L)=>Math.max(0.5,1+(50-L.TEMPO)*SCHACH_TEMPO_K);
  const schachZugZeit=(L,stark,ansage)=>
    (stark?SCHACH_ZUG_STARK_S:SCHACH_ZUG_SCHWACH_S)*schachTempoFaktor(L)*((SCHACH_ANSAGE[ansage]||SCHACH_ANSAGE.normal).zeit);
  const schachAnsageErfolg=(L,ansage)=>Math.max(0.05,Math.min(0.94,
    buehneErfolgschance(L)+(SCHACH_ANSAGE[ansage]||SCHACH_ANSAGE.normal).erfolg));
  // Erwartete Gesamtzeit ueber alle Zuege — deterministisch, ohne rr(), ohne Zeitnot-Abzug
  // (die Regel plant mit dem Normalfall und haelt dafuer 25 s Rand).
  function schachErwarteteZeit(L,ansage,zuege){
    const p=schachAnsageErfolg(L,ansage);
    return zuege*(p*schachZugZeit(L,true,ansage)+(1-p)*schachZugZeit(L,false,ansage));
  }
  function schachKiAnsage(L,zuege){
    for(const a of ["rechnen","normal"])
      if(schachErwarteteZeit(L,a,zuege)+SCHACH_KI_RAND_S<SCHACH_UHR_START)return a;
    return "blitzen";
  }
  // EIN BRETTENTSCHEID FUER ALLE LESER. Bisher stand an fuenf Stellen (HUD-Stand,
  // Kaderleiste, Schach-Sieger auf dem Brett, buehneStand(), spieleBuehneDuell()) dieselbe
  // Weiche `fechten ? gefechtSieg : vorteil>0` als Kopie. Neu ist nur der mittlere Fall: ein
  // Brett, das auf Zeit entschieden wurde (`u.zeitSieg` true/false, NUR gesetzt bei
  // BUEHNE_FLAGS.speedSchachUhr>=1 und genau einem gefallenen Blaettchen). Ohne Flag existiert
  // das Feld nie, und die Funktion ist exakt die alte Weiche.
  // ===== WERTUNG EIN MASS (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md) =====
  // Chris, woertlich: "unentschieden ist unentschieden da gibt es dann keinen sieg nach punkten, gibt ja entweder nach
  // punkten oder nach matchups". JE DISZIPLIN GENAU EIN WERTUNGSMASS, das die Arena zeigt UND die Buchung liest; ein
  // Gleichstand in diesem Mass ist ein Remis, kein verdeckter Tiebreak ueber ein zweites Mass:
  //   - Fechten: Bahnen (1 / ½ / 0 je Bahn), nicht mehr die kumulierten Treffer; Treffergleichstand auf einer Bahn = ½ : ½,
  //     die verdeckte Degen-Prioritaet (Los) entfaellt.
  //   - Tennis: Plaetze nach dem sichtbaren Punktestand (Nullsummen-Punkte je Ballwechsel, `r.punktGewinner`), nicht
  //     nach dem unsichtbaren Vorsprung `vorteil`; Punktgleichstand = ½ : ½. Doppel = EIN Rubber.
  //   - Zeitfahren: Summe der Punkte (Rang- und Zeitpunkte je Fahrer, `bahnRangliste().punkte`), Zeiten nur noch Info; ein
  //     fehlender Fahrer bringt 0 Punkte statt seiner Seite eine kleinere Zeitsumme zu schenken.
  //   - Gewichtheben: gewonnene Duelle; 3 : 3 bleibt Remis (kein Gesamt-kg-Tiebreak mehr, `gesamtKg` entfaellt).
  //   - Breaking (Tag-Team): Verbliebene; Gleichstand bei der Notbremse bleibt Remis (kein Rest-HP-Zuschlag).
  // `wert()`/`u.summe`/rr() bleiben in JEDEM Fall unberuehrt (Rangtreue/Pp bit-identisch) -- nur, WELCHE Groesse als
  // Mannschaftsergebnis zaehlt. Schalter: Kader-Umschlag `formatByDisciplineId.einMass` ("alt" | "neu", aus dem
  // Saison-Stempel `seasonState.wertungEinMass`, lib/resolve/wertung-ein-mass.ts); ohne Umschlag "neu". Messhebel
  // `window.__arena.wertungEinMass("alt"|"neu"|null)`.
  let EIN_MASS_EXPLIZIT=null;
  function einMassNeu(){
    if(EIN_MASS_EXPLIZIT!=null)return EIN_MASS_EXPLIZIT!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.einMass;
    return f!=="alt";
  }
  // ===== WERTUNGSMODUS TEAM-SCORE / SOLO-DUELLE (28.11., docs/design/wertungsmodus-team-solo-28-11.md) =====
  // Chris, woertlich: „das muss auch in der einsatzliste klar sein ob eine diszi team score hat oder solo score 1v1 quasi
  // [...] pro season 8 als solo und 8 als team diszis oder so". Je Disziplin (ausser den Vierer-Pods) EIN Wertungsmodus je
  // Saison, und die Wertung bleibt „ein Mass": entweder die Summe aller Spieler (Team-Score) ODER die gewonnenen Paarungen
  // (Solo-Duelle, Platz 1 gegen Platz 1 usw., Gleichstand einer Paarung = ½, kein verdeckter Tiebreak).
  //   WM_HEUTE   der Modus vor dem 28.11. (= Motor-Vorgabe ohne Umschlag; der Fingerabdruck GESAMT rechnet ihn).
  //   WM_BEIDE   Disziplinen, die BEIDE Modi zulassen; nur fuer sie wirkt der Umschlag.
  //   WM_TEXT    die Marken. MUSS gleich `WERTUNGS_MODUS_MARKE` in lib/resolve/wertungs-modus.ts sein (Waechter-Test
  //              tests/wertungsmodus-team-solo.test.ts) -- eine Quelle fuer den Text, hier nur gespiegelt, weil der Motor
  //              ein reines Browser-Skript ohne Importe ist.
  // `wert()`/`u.summe`/rr() bleiben in JEDEM Modus unberuehrt (Rangtreue/Pp bit-identisch) -- nur WELCHE Groesse als
  // Mannschaftsergebnis zaehlt. Schalter: Kader-Umschlag `formatByDisciplineId.wertungsModus` ({<disziplin>: "team"|"solo"},
  // aus dem Saison-Stempel `seasonState.wertungsModi`); Messhebel `window.__arena.wertungsModus(...)`.
  const WM_HEUTE={tdm:"team",basketball:"team",football:"team",hockey:"team",breaking:"team","speed-schach":"solo",
    gewichtheben:"solo",tennis:"solo",fechten:"solo",showcase:"team",eiskunstlauf:"team",wettessen:"team","i-spy":"team",
    spurt:"team",climbing:"team","time-trial":"team"};
  const WM_BEIDE=new Set(["gewichtheben","tennis","fechten","showcase","eiskunstlauf","wettessen","i-spy","spurt","climbing","time-trial"]);
  const WM_TEXT={team:"Team-Score",solo:"Solo-Duelle"};
  let WM_EXPLIZIT=null;
  function wertungsModusVon(d){
    const heute=WM_HEUTE[d];
    if(!heute)return null;
    if(!WM_BEIDE.has(d))return heute;
    let m=null;
    if(WM_EXPLIZIT!=null)m=WM_EXPLIZIT==="anders"?(heute==="team"?"solo":"team"):(typeof WM_EXPLIZIT==="object"?WM_EXPLIZIT[d]:null);
    else {
      const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
      if(f&&typeof f==="object")m=f[d];
    }
    return m==="team"||m==="solo"?m:heute;
  }
  function wmAnders(d){ const m=wertungsModusVon(d); return m!=null&&m!==WM_HEUTE[d]; }
  // SOLO-PAARUNG: je Seite die Werte absteigend, Platz 1 gegen Platz 1 usw.; ueberzaehlige Spieler einer Seite haben keinen
  // Gegner und zaehlen nicht (wie ein Brett ohne Gegner im Duell). Gleichstand einer Paarung = ½ : ½. `live`: eine Paarung,
  // in der beide noch bei 0 stehen, zaehlt noch nicht (sonst stuende vor dem ersten Auftritt "3 : 3").
  function wmSoloPaarung(wa,wb,live){
    const a=[...wa].sort((x,y)=>y-x), b=[...wb].sort((x,y)=>y-x), n=Math.min(a.length,b.length);
    let pa=0,pb=0; const paare=[];
    for(let i=0;i<n;i++){
      if(live&&a[i]===0&&b[i]===0)continue;
      const r=a[i]>b[i]?1:a[i]<b[i]?0:0.5;
      pa+=r; pb+=1-r; paare.push([a[i],b[i],r]);
    }
    return {seiten:[pa,pb],paare};
  }
  // TEAM-SCORE DER DUELL-BUEHNEN: Tennis = Summe der gewonnenen Ballwechsel ueber alle Plaetze (Doppel = ein Rubber, einmal
  // gezaehlt), Fechten = Summe der Treffer (die Mannschaftsstaffel). `nurEnthuellt` fuer den laufenden Stand.
  function wmDuellTeamScore(art,s,nurEnthuellt){
    if(art.tennis){
      const gesehen=new Set(); let n=0;
      for(const u of TEILNEHMER){
        if(u.side!==s||u.brett==null)continue;
        const key=u.rubberIdx??u.brett; if(gesehen.has(key))continue; gesehen.add(key);
        n+=tennisRubberPunkte(u,nurEnthuellt).eigen;
      }
      return n;
    }
    return TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.treffer||0),0);
  }
  // STAND IM ABWEICHENDEN MODUS (Buehne): EINE Funktion fuer Kopf (#score, #kmitte), Banner/Endstand UND Buchung
  // (spieleBuehneHeben/-Duell/-Auftritt) -- gezeigt = gebucht. Gewichtheben Team = Gesamt-kg, Tennis/Fechten Team =
  // Punkte/Treffer, Auftritt-Buehnen Solo = gewonnene Paarungen nach Punkten.
  function wmBuehneStand(){
    const art=BB();
    if(art.heben){
      const kg=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(done?(u.summe||0):hebenSichtbareSumme(u)),0);
      const a=kg(0),b=kg(1); return {a,b,text:a+" : "+b,einheit:"kg"};
    }
    if(art.duell){
      const a=wmDuellTeamScore(art,0,!done),b=wmDuellTeamScore(art,1,!done);
      return {a,b,text:a+" : "+b,einheit:art.tennis?"Punkte":"Treffer"};
    }
    const w=(s)=>TEILNEHMER.filter(u=>u.side===s).map(u=>Math.round(u.summe||0));
    const p=wmSoloPaarung(w(0),w(1),!done);
    return {a:p.seiten[0],b:p.seiten[1],text:fmtBrettpunkte(p.seiten[0])+" : "+fmtBrettpunkte(p.seiten[1]),einheit:null,paare:p.paare};
  }
  // MARKE FUER KOPF UND BANNER: Solo -> "Solo-Duelle"; Team -> "<Einheit> · Team-Score". `basis` = die bisherige Einheit.
  function wmMarke(d,basis){
    const m=wertungsModusVon(d);
    if(!m)return basis;
    if(m==="solo")return WM_TEXT.solo;
    return (basis?basis+" · ":"")+WM_TEXT.team;
  }
  // Mitglieder des Rubbers von `u` auf SEINER Seite (Tennis-Doppel: zwei Spieler, ein Rubber; sonst nur `u`).
  function rubberMitglieder(u){
    const key=u.rubberIdx??u.brett;
    if(key==null)return [u];
    const arr=TEILNEHMER.filter(x=>x.side===u.side&&(x.rubberIdx??x.brett)===key);
    return arr.length?arr:[u];
  }
  // TENNIS: der SICHTBARE Punktestand eines Rubbers aus Sicht von `u` -- gezaehlt aus `r.punktGewinner` (je Ballwechsel
  // gewinnt genau eine Seite). `nurEnthuellt`: nur bereits enthuellte Ballwechsel (`x.aktuell`), sonst alle.
  function tennisRubberPunkte(u,nurEnthuellt){
    let eigen=0,gegn=0;
    for(const x of rubberMitglieder(u)){
      const bis=nurEnthuellt?Math.max(-1,x.aktuell??-1):(x.runden?x.runden.length-1:-1);
      for(let ri=0;ri<=bis;ri++){
        const r=x.runden[ri]; if(!r||r.punktGewinner==null)continue;
        if(r.punktGewinner===x.side)eigen++; else gegn++;
      }
    }
    return {eigen,gegn};
  }
  function duellBrettSieg(art,u){
    if(art.fechten)return !!u.gefechtSieg;
    if(art.tennis&&einMassNeu()){ const p=tennisRubberPunkte(u,false); return p.eigen>p.gegn; }
    if(u.zeitSieg!=null)return u.zeitSieg;
    return u.vorteil>0;
  }
  // S-F1 -- BRETTPUNKT STATT NACKTEM SIEG/NIEDERLAGE-BOOLEAN (Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F1", Klasse B, NUR Speed-Schach
  // -- Tennis/Fechten kennen kein echtes Remis und bleiben ueber diese Funktion bit-identisch zu
  // `duellBrettSieg()?1:0`, s.u.). Liefert den ECHTEN Brettpunkt (1 / ½ / 0) statt eines reinen
  // Siegerbooleans -- Chris' Dokument-Vorgabe woertlich: "Teamstand wird auf echte Brettpunkte
  // umgestellt. Sieg bei über der Hälfte der Brettpunkte". `u.schachRemis` ist das neue Flag aus
  // stepBuehne()s S-F1-Zweig (s. dortiger Kommentar) -- ein Remis, das die Mannschaftstaktik
  // (nicht der nackte Punktestand) erzwingt. OHNE das Flag (jede andere Duell-Disziplin, oder
  // ein Schachbrett, das es nie gesetzt bekam) bleibt die Funktion exakt die alte Zweiwertigkeit,
  // nur um den bisher stillschweigend uebergangenen ECHTEN Punktgleichstand (`u.vorteil===0`,
  // 0,24 % aller Bretter, CLAUDE.md) auf ½ statt auf eine fuer beide Seiten verlorene 0
  // korrigiert -- ein Randfall, der vorher nirgends als Remis gezaehlt wurde, obwohl er einer
  // war. `u.vorteil`/`u.verlauf`/`u.summe` bleiben in JEDEM Fall unangetastet (s. bauBuehne()/
  // stepBuehne()-Kommentare) -- nur WELCHE Groesse als Brettergebnis fuer die Mannschaftswertung
  // zaehlt, aendert sich hier.
  function duellBrettPunkte(art,u){
    if(art.schach){
      if(u.zeitSieg!=null)return u.zeitSieg?1:0;
      if(u.schachRemis)return 0.5;
      return u.vorteil>0?1:u.vorteil<0?0:0.5;
    }
    // EIN MASS: Gleichstand im Mass der Disziplin = ½ fuer beide (Fechten: Treffer, Tennis: Punkte).
    if(einMassNeu()){
      if(art.fechten&&u.gefechtRemis)return 0.5;
      if(art.tennis){ const p=tennisRubberPunkte(u,false); return p.eigen>p.gegn?1:p.eigen<p.gegn?0:0.5; }
    }
    return duellBrettSieg(art,u)?1:0;
  }
  // LAUFENDER EINZELSTAND EINES BRETTS (Zwischenstand im Kopf, 0b): dasselbe Mass wie der Endentscheid, nur auf dem
  // bereits enthuellten Stand -- vorn 1, gleich ½, hinten 0; `null`, solange das Brett noch nicht begonnen hat.
  // Fertige Bretter liefern exakt duellBrettPunkte(). Schach bleibt beim laufenden Vorteil.
  function duellBrettPunkteLaufend(art,u){
    const gegner=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
    const mitglieder=rubberMitglieder(u);
    const fertigX=(x)=>x.aktuell+1>=x.runden.length;
    const gegnerMitglieder=gegner?rubberMitglieder(gegner):[];
    if(mitglieder.every(fertigX)&&gegnerMitglieder.every(fertigX))return duellBrettPunkte(art,u);
    const begonnen=mitglieder.some(x=>(x.aktuell??-1)>=0);
    if(!begonnen)return null;
    let d;
    if(art.fechten){
      const eig=mitglieder.reduce((a,x)=>a+(x.treffer||0),0), geg=gegnerMitglieder.reduce((a,x)=>a+(x.treffer||0),0);
      d=eig-geg;
    } else if(art.tennis){
      const p=tennisRubberPunkte(u,true); d=p.eigen-p.gegn;
    } else if(art.schach&&u.partien){
      // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- vorn liegt, wer mehr Partien geholt hat; gleich: die laufende Partie.
      const st=schachMatchStandLaufend(art,u);
      d=st.pa-st.pb;
      if(d===0)d=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
    } else {
      d=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
    }
    return d>0?1:d<0?0:0.5;
  }
  // Brettpunkte mit halben Punkten lesbar: "3", "2,5".
  const fmtBrettpunkte=(v)=>Number.isInteger(v)?String(v):String(Math.round(v*10)/10).replace(".",",");
  // EINE ZAEHLUNG FUER ALLE FUeNF STELLEN (T-F2, Fable-Ideen Buehne-Duell 30.09., Abschnitt
  // T-F2, Paket 5 "Davis Cup"): bisher zaehlte jede der fuenf oben genannten Stellen
  // `TEILNEHMER.filter(u=>u.side===s&&...&&duellBrettSieg(art,u)).length` -- ein Teilnehmer,
  // ein Brett, eine Zaehlung. Das Davis-Cup-Doppel (s. "T-F2"-Kommentar im `art.duell`-
  // Paarungsblock in bauBuehne()) bricht diese 1:1-Annahme bewusst: zwei Teilnehmer teilen
  // sich jetzt EIN Brett (`u.rubberIdx`, neues Feld, Default = `u.brett`). Ein nackter
  // `.length`-Zaehler wuerde das gewonnene Doppel-Rubber doppelt zaehlen (zwei Spieler, ein
  // Sieg). Diese Funktion gruppiert deshalb nach `rubberIdx` (faellt fuer jede andere
  // Disziplin und fuer Tennis-Einzel auf `.brett` zurueck, dort schon immer eindeutig je
  // Teilnehmer -- Gruppengroesse 1, Zaehlung bit-identisch zu vorher) und zaehlt eine Gruppe
  // nur, wenn ALLE ihre Mitglieder den optionalen `fertigPred` erfuellen (sonst wuerde die
  // Live-Enthuellung ein Doppel-Rubber als gewonnen zeigen, bevor beide Doppelpartner fertig
  // enthuellt sind). WERT (S-F1, 13.10.): summiert `duellBrettPunkte()` ueber die Gruppe statt
  // nur `duellBrettSieg()` zu pruefen -- fuer Tennis/Fechten/jede andere Disziplin ist das
  // bit-identisch (duellBrettPunkte liefert dort immer 1/0, s. dortiger Kommentar), nur Schach
  // kann hier echte 0,5-Schritte liefern (ein Schachbrett bildet nie eine rubberIdx-Gruppe
  // >1, s. `.rubberIdx` -- nur Tennis-Doppel setzt dieses Feld).
  function duellBretterGewonnen(art,seite,fertigPred){
    const gruppen=new Map();
    for(const u of TEILNEHMER){
      if(u.side!==seite)continue;
      const key=u.rubberIdx??u.brett;
      if(key==null)continue;
      if(!gruppen.has(key))gruppen.set(key,[]);
      gruppen.get(key).push(u);
    }
    let n=0;
    for(const arr of gruppen.values()){
      if(fertigPred&&!arr.every(fertigPred))continue;
      n+=duellBrettPunkte(art,arr[0]);
    }
    return n;
  }
  // MESS-DIAGNOSE fuer disziplinProbe({buehneDiag:true}) — liest nur den fertig gebauten und
  // durchgelaufenen TEILNEHMER-Stand, schreibt nichts, kein rr(). Je Duell-Brett: Vorteil,
  // Blaettchen beider Seiten, Brettentscheid, Ansage/TEMPO/Zeitnot; dazu der Teamstand in
  // gewonnenen Brettern (dieselbe Zaehlung wie spieleBuehneDuell()).
  function buehneDiagVon(dId,evLaeufe){
    const art=BUEHNE_ART[dId]; if(!art)return null;
    const diag={};
    if(art.duell){
      diag.bretter=TEILNEHMER.filter(u=>u.side===0&&u.brett!=null).map(a=>{
        const b=TEILNEHMER.find(u=>u.side===1&&u.brett===a.brett)||{};
        return {vorteil:a.vorteil, fa:!!a.geflaggt, fb:!!b.geflaggt,
          zeitSieg:a.zeitSieg??null, gegen:!!a.zeitGegenVorteil, kippt:!!a.zeitKippt,
          sa:duellBrettSieg(art,a), sb:duellBrettSieg(art,b),
          // S-F1 (nur Schach): echter Brettpunkt (1/½/0) statt des nackten Booleans oben --
          // `pa+pb` summiert sich bei jedem Brett auf genau 1 (s. duellBrettPunkte()-Kommentar),
          // `remis` macht ein durch S-F1 ERZWUNGENES Remis von einem natuerlichen
          // Punktgleichstand (`vorteil===0`) unterscheidbar, ohne an der Zaehlung selbst etwas
          // zu aendern (beide zaehlen 0,5).
          pa:duellBrettPunkte(art,a), pb:duellBrettPunkte(art,b), remis:!!a.schachRemis,
          ansageA:a.ansage||null, ansageB:b.ansage||null,
          zeitnotA:a.zeitnotZug!=null, zeitnotB:b.zeitnotZug!=null,
          tempoA:a.TEMPO??null, tempoB:b.TEMPO??null};
      });
      diag.seiten=[0,1].map(s=>duellBretterGewonnen(art,s));
    } else if(!art.heben&&!art.gauntlet){
      // Auftritt-Buehnen: Seitenstand = Summe der Auftrittswerte, dieselbe Zahl wie
      // spieleBuehneAuftritt()/updateHudBuehne().
      diag.seiten=[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0));
    }
    // WETTESSEN-MAUER (K1/K2): je Esser Haltung, Quelle, Mauer-Minute und Kapazitaet. Mit
    // `evLaeufe` zusaetzlich die ERWARTETE Summe je Haltung ueber feste, private Zufallsstroeme
    // (gemeinsame Zufallszahlen fuer alle drei Haltungen, wettessenMauerRunden() mit eigener
    // Wurfquelle — kein rr(), der Motorstrom bleibt unberuehrt). Das ist die Messung fuer
    // "kein toter Knopf": welche Haltung waere fuer DIESEN Esser in DIESEM Spiel (mit Slot,
    // Form, Mutator) im Mittel die beste?
    if(art.mauer&&BUEHNE_FLAGS.wettessenMauer>=1){
      diag.esser=TEILNEHMER.map((u,idx)=>{
        const e={n:u.n, seite:u.side, haltung:u.haltung||null, quelle:u.haltungQuelle||null,
          mauerMinute:u.mauerMinute??null, K:Math.round(u.mauerK||0), NERVEN:u.NERVEN,
          AUSDAUER:u.AUSDAUER, summe:u.summe, eig:u.eigOhneMutator!=null?u.eigOhneMutator:u.eig,
          kurve:u.runden.map(r=>r.punkte)};
        // Strategie-Vorlage (Pilot 17.11.): nur bei aktiver Vorlage, sonst kein Schluessel.
        const sv=strategieVorlageKF.get(u);
        if(sv){ e.vorlage=sv.vorlage; e.kiHaltung=sv.ki; }
        if(evLaeufe>0){
          e.ev={};
          for(const h of WETTESSEN_HALTUNGEN){
            let s=0;
            for(let k=0;k<evLaeufe;k++){
              let z=(0x9E3779B1^(idx*7919+k*104729+1))>>>0;
              const quelle=()=>{ z=(z*1664525+1013904223)>>>0; return z/4294967296; };
              s+=wettessenMauerRunden(u,h,art,quelle).reduce((a,r)=>a+r.punkte,0);
            }
            e.ev[h]=Math.round(s/evLaeufe*10)/10;
          }
        }
        return e;
      });
    }
    return diag;
  }

  // ============ WETTESSEN „DIE MAUER, DIE HALTUNG" (K1 + K2) ============
  // docs/design/wettessen-nachtkonzept-03-10.md, Abschnitt 3 (K1/K2) und Anhang A, gebaut 04.10.
  //
  // K1 — DIE MAUER ALS FUELLSTAND. Statt einer festen Mauer-Minute ein Magen-Budget: der
  // Fuellstand ist die Summe der bisher gegessenen Minutenpunkte, die Kapazitaet
  // K = 65 + AUSDAUER·k (AUSDAUER = stamina 50/health 30/will 20). Wer vorne mehr isst, ist
  // frueher voll — Chris' "mehr Risiko → uebertrifft sich oder bricht ein" als EINE Regel, ohne
  // Zusatzwuerfel. Drei Phasen ergeben sich, sie werden nicht gesetzt:
  //   vor der Mauer   Basis 20+GRUNDLAGE·0,7 (KEIN `ermued` mehr — AUSDAUER traegt jetzt K),
  //                   Erfolgschance und Bonus wie bisher
  //   hinter der Mauer Basis × Mauerfaktor (0,45+NERVEN·0,005, gedeckelt 0,4-0,95), Erfolg −0,05,
  //                   halber Bonus — ab hier isst nur noch der Wille
  //   Schlussminute   (Minute 10) WAGNIS-Trade-off doppelt, voller Bonus ("Final Bite")
  // Genau ein rr() je Minute wie im generischen Block; kein Zustand zwischen Essern (keine
  // Wechselwirkung — die Feldgroessen-Robustheit 2-6 bleibt per Bauart erhalten).
  //
  // K2 — DIE HALTUNG je Esser, vorab (kein Live-Eingriff):
  //   sprint         Minute 1-4: Basis ×1,10, Erfolg −0,10; Kapazitaet ×0,92 (frueher voll)
  //   gleichmaessig  bit-identisch zu K1 ohne Zusatz (der Standard)
  //   schlussspurt   Minute 1-7: Basis ×0,97; Minute 8-10: Bonus ×1,5, WAGNIS-Trade-off doppelt,
  //                  hinter der Mauer Mauerfaktor + max(0,NERVEN−50)·0,004 (Deckel 0,98)
  // KI-Vorgabe deterministisch aus den Werten des Essers (Muster berechneFokusAuto): nach
  // NERVEN — s. wettessenKiHaltung(). Der Konzepttext warnt: der erste Parametersatz ergab
  // "Sprint immer am besten" (toter Knopf). Kalibrierkriterium deshalb gemessen, nicht
  // angenommen: jede Haltung ist fuer mindestens ein Fuenftel der Esser die beste (Erwartung
  // ueber feste Zufallsstroeme, s. buehneDiagVon/scripts/miss-wettessen-mauer.mjs), und die beste
  // Haltung haengt an NERVEN, nicht an `eig`.
  const WETTESSEN_HALTUNGEN=["sprint","gleichmaessig","schlussspurt"];
  const WETTESSEN_K_BASIS=65, WETTESSEN_K_AUSDAUER=5;
  const WETTESSEN_MAUER_BASIS=0.45, WETTESSEN_MAUER_NERVEN=0.005;
  const WETTESSEN_MAUER_MIN=0.4, WETTESSEN_MAUER_MAX=0.95;
  const WETTESSEN_MAUER_ERFOLG=-0.05, WETTESSEN_MAUER_BONUS=0.5;
  // KALIBRIERT AM MOTOR (04.10., Kaderfamilie live-save, 12 Spiele × 5 Paarungen, Erwartung je
  // Esser ueber 40 feste Stroeme, s. scripts/miss-wettessen-mauer.mjs). Die Konzept-Startwerte
  // (Sprint-Erfolg −0,10, Schlussspurt-Bonus ×1,5, NERVEN-Zuschlag 0,004, frueh ×0,97) ergaben
  // am echten Motor genau die Falle, vor der das Papier warnt — nur andersherum: Sprint war fuer
  // 7 % der Esser die beste Wahl (toter Knopf), Schlussspurt fuer 69 % (Pflichtknopf), und die
  // beste Haltung hing staerker an der Eignung (0,46) als an NERVEN (0,39). Raster ueber
  // Sprint-Erfolg {−0,06 … −0,10}, Sprint-K {0,92 … 0,96}, Schlussspurt-Bonus {1,1 … 1,5},
  // NERVEN-Zuschlag {0,004 … 0,01}, frueh {0,96 … 0,97}: gewaehlt der ausgewogenste Satz —
  // beste Wahl Sprint 26 % · Gleichmaessig 27 % · Schlussspurt 47 %, nach NERVEN sortiert
  // (Mittel 64 / 44 / 73), rho(beste Haltung, NERVEN) 0,65 > rho(…, Eignung) 0,62.
  const WETTESSEN_SPRINT_MINUTEN=4, WETTESSEN_SPRINT_BASIS=1.10, WETTESSEN_SPRINT_ERFOLG=-0.07, WETTESSEN_SPRINT_K=0.92;
  const WETTESSEN_SCHLUSS_FRUEH_BASIS=0.965, WETTESSEN_SCHLUSS_AB_MINUTE=8, WETTESSEN_SCHLUSS_BONUS=1.18;
  const WETTESSEN_SCHLUSS_NERVEN_K=0.006, WETTESSEN_SCHLUSS_MAUER_MAX=0.98;
  const WETTESSEN_KI_SCHLUSS_AB=60, WETTESSEN_KI_GLEICH_UNTER=45;
  const wettessenKapazitaet=(L,haltung)=>
    (WETTESSEN_K_BASIS+L.AUSDAUER*WETTESSEN_K_AUSDAUER)*(haltung==="sprint"?WETTESSEN_SPRINT_K:1);
  function wettessenKiHaltung(L){
    if(L.NERVEN>=WETTESSEN_KI_SCHLUSS_AB)return "schlussspurt";
    if(L.NERVEN<WETTESSEN_KI_GLEICH_UNTER)return "gleichmaessig";
    return "sprint";
  }
  // DER MINUTENRECHNER — eine reine Funktion der Sub-Skills, der Haltung und einer Wurfquelle.
  // Im Spiel ist die Quelle rr() (genau ein Wurf je Minute, s. wettessenMauerSetz()), in der
  // Messdiagnose ein privater Strom. Liefert die fertigen runden[]-Eintraege.
  function wettessenMauerRunden(L,haltung,art,wurfQuelle){
    const sprint=haltung==="sprint", schluss=haltung==="schlussspurt";
    const K=wettessenKapazitaet(L,haltung);
    const mfGrund=Math.max(WETTESSEN_MAUER_MIN,Math.min(WETTESSEN_MAUER_MAX,
      WETTESSEN_MAUER_BASIS+L.NERVEN*WETTESSEN_MAUER_NERVEN));
    const runden=[]; let fuell=0, mauerGesehen=false;
    // BUEHNE MEHR INHALT (29.11.): drei Gaenge -- jeder Gang ist ein eigener Zehn-Minuten-Wettbewerb (Mauer, Sprint- und
    // Schlussspurt-Minuten, letzte Minute je Gang). Bei einem Gang ist NB=rundenN und alles bit-gleich zu vorher.
    const NB=bnBlockN(art);
    for(let ri=0;ri<art.rundenN;ri++){
      const rl=bnLokal(art,ri);
      if(rl===0&&ri>0){ fuell=0; mauerGesehen=false; }
      const minute=rl+1, letzte=rl===NB-1;
      const hinter=fuell>K;
      const mauerNeu=hinter&&!mauerGesehen; if(hinter)mauerGesehen=true;
      const spaet=schluss&&minute>=WETTESSEN_SCHLUSS_AB_MINUTE;
      let basis=20+L.GRUNDLAGE*0.7, dErf=0, bonusMul=1, wagMul=1;
      if(sprint&&minute<=WETTESSEN_SPRINT_MINUTEN){ basis*=WETTESSEN_SPRINT_BASIS; dErf+=WETTESSEN_SPRINT_ERFOLG; }
      if(schluss&&!spaet)basis*=WETTESSEN_SCHLUSS_FRUEH_BASIS;
      if(hinter){
        const mf=spaet?Math.min(WETTESSEN_SCHLUSS_MAUER_MAX,mfGrund+Math.max(0,L.NERVEN-50)*WETTESSEN_SCHLUSS_NERVEN_K):mfGrund;
        basis*=mf; dErf+=WETTESSEN_MAUER_ERFOLG; bonusMul*=WETTESSEN_MAUER_BONUS;
      }
      if(letzte){ wagMul=2; bonusMul=Math.max(bonusMul,1); }
      if(spaet){ wagMul=2; bonusMul*=WETTESSEN_SCHLUSS_BONUS; }
      const erfolg=Math.max(0.05,Math.min(0.94,0.15+L.TECHNIK*0.0055+L.NERVEN*0.0035
        -(L.WAGNIS-50)*BUEHNE_WAGNIS_RISIKO*wagMul+dErf));
      const wagnisFaktor=Math.max(0,0.7+(L.WAGNIS-50)*BUEHNE_WAGNIS_ERTRAG*wagMul);
      const wurf=wurfQuelle();
      let punkte, ereignis, knapp=false;
      if(wurf<erfolg){
        punkte=basis+L.SPITZENMOMENT*0.35*wagnisFaktor*bonusMul;
        ereignis=art.erfolgWort;
      } else {
        punkte=basis*art.failAbzug;
        ereignis=art.failWort;
        knapp=(wurf-erfolg)<(1-erfolg)*KUER_KNAPP_ANTEIL;
      }
      punkte=Math.max(0,Math.round(punkte+L.PUBLIKUM*0.12));
      fuell+=punkte;
      runden.push(bnBloecke(art)>1?{punkte,ereignis,knapp,mauer:hinter,mauerNeu,fuell,gang:bnBlockVon(art,ri)}
        :{punkte,ereignis,knapp,mauer:hinter,mauerNeu,fuell});
    }
    return runden;
  }
  // DER SPIELPFAD: Haltung waehlen (Messvorgabe > Aufstellung > KI) und die Minuten mit rr()
  // rechnen. Bei Flag-Stufe 1 (nur K1) gilt fuer alle "gleichmaessig" — die Haltung ist erst
  // Teil von Stufe 2.
  // STRATEGIE-VORLAGE (Pilot 17.11., s. STRATEGIE_VORLAGEN oben): die Team-Vorlage verschiebt die
  // KI-Haltung jedes Essers um EINE Stufe auf der Leiter gleichmaessig -> schlussspurt -> sprint
  // (Konzept Empfehlung 3: verschieben, nicht alle gleich setzen -- der Draufgaenger bleibt der
  // Wildeste). "kontrolliert" (-1) Richtung gleichmaessig, "reinhauen" (+1) Richtung sprint, an den
  // Enden geklemmt. Rangfolge (Konzept 3.2): Messvorgabe > Einzel-Haltung des Spielers > Vorlage des
  // Teams > KI-Vorgabe. Nur Verhalten: die drei Haltungen sind die seit 04.10. abgenommene
  // Mechanik (wettessenMauerRunden), dieselbe Zahl rr()-Wuerfe je Minute, kein Sub-Skill aendert sich.
  const WETTESSEN_VORLAGE_LEITER=["gleichmaessig","schlussspurt","sprint"];
  function wettessenVorlageHaltung(ki,richtung){
    const i=WETTESSEN_VORLAGE_LEITER.indexOf(ki);
    if(i<0)return ki;
    return WETTESSEN_VORLAGE_LEITER[Math.max(0,Math.min(WETTESSEN_VORLAGE_LEITER.length-1,i+richtung))];
  }
  function wettessenMauerSetz(L,p,seite,art){
    if(BUEHNE_FLAGS.wettessenMauer>=2){
      const vorgabe=buehneHaltungVon(p,seite,WETTESSEN_HALTUNGEN);
      const vorlage=vorgabe?null:strategieVorlageVon("wettessen",seite);
      if(vorlage){
        const ki=wettessenKiHaltung(L);
        L.haltung=wettessenVorlageHaltung(ki,STRATEGIE_VORLAGEN.wettessen[vorlage]);
        L.haltungQuelle="vorlage";
        strategieVorlageKF.set(L,{vorlage, ki});
      } else {
        L.haltung=vorgabe||wettessenKiHaltung(L);
        L.haltungQuelle=vorgabe?"vorgabe":"ki";
      }
    } else {
      L.haltung="gleichmaessig"; L.haltungQuelle="k1";
    }
    L.mauerK=wettessenKapazitaet(L,L.haltung);
    L.runden=wettessenMauerRunden(L,L.haltung,art,rr);
    const m=L.runden.findIndex(r=>r.mauerNeu);
    L.mauerMinute=m>=0?m+1:null;
  }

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

