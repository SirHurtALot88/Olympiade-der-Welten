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

