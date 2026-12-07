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
  // ================== PIXELLAB-GERAETE, RING-REQUISITEN UND KELLER RUNDE 2 (07.12.) ==================
  // docs/design/kulissen-ispy-breaking-07-12.md. REINE ANZEIGE: kein rr(), nichts an Spieler- oder Zugobjekten, keine Zahl fliesst in
  // rezept/wert()/punkte ein. Die zehn Geraete liegen seit dem 24.11. als PixelLab-Bilder vor (folter-<name>.png) und waren nie verdrahtet;
  // fuer den zweiten Kampf (Tag-Team Runde 2, Gauntlet Kette 2: "die Geraete werden haerter") gibt es je Geraet eine haertere Fassung
  // (folter2-<name>.png). Dazu Requisiten am Ring (Runde 1: Holzbank, Eimer; Runde 2: Eiserne Jungfrau, Glutbecken, Streckbank,
  // Stachelstuhl, Kaefig, Ketten) und der Folterkeller der Runde 2 als zweites Kulissenbild. Fehlt ein Bild, bleibt je Teil
  // die alte Zeichnung (Strichfassung der Geraete, kein Requisit, Keller der Runde 1).
  const FOLTER_SPRITE=["strick","rute","peitsche","daumenschraube","zange","brandeisen","keil","nagelkeule","saege","vorschlaghammer"];
  const BREAKING_RING_TEILE=["eimer","bock","glutbecken","streckbank","jungfrau","stachelstuhl","kaefig","ketten"];
  const BREAKING_KELLER_R2="/sprites/kulissen/breaking/keller-runde2.jpg";
  const breakingBild={};
  let breakingBilderAngefragt=false;
  function breakingBilderLaden(){
    if(breakingBilderAngefragt||typeof Image==="undefined")return;
    breakingBilderAngefragt=true;
    const lade=(schluessel,src)=>{
      const im=new Image();
      im.onload=()=>{ try{ if(!running&&disc==="breaking")draw(); }catch(e){} };
      im.src=src; breakingBild[schluessel]=im;
    };
    FOLTER_SPRITE.forEach(n=>{ lade("g1-"+n,"/sprites/arena/breaking/folter-"+n+".png"); lade("g2-"+n,"/sprites/arena/breaking/folter2-"+n+".png"); });
    BREAKING_RING_TEILE.forEach(n=>lade("ring-"+n,"/sprites/arena/breaking/ring-"+n+".png"));
  }
  const breakingBildDa=(k)=>{ const im=breakingBild[k]; return im&&im.complete&&im.naturalWidth?im:null; };
  // Geraet `stufe` als Bild in ein Feld der Kantenlaenge `gr` um (x,y), `haerter` = Fassung des zweiten Kampfs.
  // false = Bild fehlt, der Aufrufer zeichnet die Strichfassung.
  function folterGeraetBildZeichnen(c,stufe,haerter,x,y,gr){
    breakingBilderLaden();
    const n=FOLTER_SPRITE[stufe], im=(haerter&&breakingBildDa("g2-"+n))||breakingBildDa("g1-"+n);
    if(!im)return false;
    const f=gr/Math.max(im.naturalWidth,im.naturalHeight), w=im.naturalWidth*f, h=im.naturalHeight*f;
    const glatt=c.imageSmoothingEnabled; c.imageSmoothingEnabled=false;
    c.drawImage(im,Math.round(x-w/2),Math.round(y-h/2),Math.round(w),Math.round(h));
    c.imageSmoothingEnabled=glatt;
    return true;
  }
  // Der Keller wechselt mit dem gezeigten Kampf: Runde 1 das Bild der Variante "keller", ab Runde 2 derselbe Keller eskaliert (Schmiedefeuer,
  // Blut, Kaefige). Abgeleitet je Bild aus gauntletAnzeigeRunde (kein eigener Zustand: Neustart und Wiederholung stimmen von selbst).
  function breakingKulisseNachRunde(){
    breakingBilderLaden();
    if(!kulisseAktiv||kulisseAktiv.disc!=="breaking"||kulisseAktiv.id!=="keller"||typeof Image==="undefined")return;
    const liste=KULISSEN.breaking, v=Array.isArray(liste)?liste.find(k=>k.id==="keller"):null;
    if(!v)return;
    if(!kulisseBilder[BREAKING_KELLER_R2]){ const im=new Image(); im.src=BREAKING_KELLER_R2; kulisseBilder[BREAKING_KELLER_R2]=im; }
    const soll=gauntletAnzeigeRunde>=1?BREAKING_KELLER_R2:v.bild;
    if(kulisseAktiv.bild===soll)return;
    const im=kulisseBilder[soll];
    if(im&&im.complete&&im.naturalWidth)kulisseAktiv={...kulisseAktiv,bild:soll};
  }
  // Requisiten links und rechts der zwei Aktiven (Tag-Team). Entwurfsmasse 1240 x 470 wie zeichneBreakingTagTeam (px = Entwurf -> Leinwand),
  // Pixelgroesse = die der Figuren (1,55 x E). xl/xr = innere Kanten der Spielerkarten der App (SEITEN_RAND): die Zonen liegen dazwischen.
  // Eintrag: [Bild, Seite 0 links/1 rechts, Lage 0..1 in der Zone, "s" steht am Boden/"h" haengt von oben, gespiegelt, Versatz der Standlinie]
  const BREAKING_RING={
    0:[["bock",0,0.3,"s",0,0],["eimer",0,0.86,"s",0,0],["eimer",1,0.14,"s",1,0],["bock",1,0.7,"s",1,0]],
    1:[["ketten",0,0,"h",0,0],["jungfrau",0,0.42,"s",0,-6],["glutbecken",0,1,"s",0,0],
       ["streckbank",1,0,"s",0,-4],["stachelstuhl",1,0.76,"s",1,-6],["kaefig",1,1,"h",0,0]]};
  function breakingRingZeichnen(px,E,xl,xr){
    breakingBilderLaden();
    const liste=BREAKING_RING[gauntletAnzeigeRunde>=1?1:0], S=1.55*E, glatt=ctx.imageSmoothingEnabled;
    // Die Spielerkarten der App liegen nur oben ueber der Leinwand: endet ihr Stapel ueber dem Ring (Unterkante bis y 170), nutzen die
    // Requisiten die volle Breite und haengende Teile beginnen unter dem Stapel; reicht er tiefer, bleiben sie zwischen den Karten (xl/xr).
    const unten=[SEITEN_RAND_L>0?SEITEN_UNTEN_L:0,SEITEN_RAND_R>0?SEITEN_UNTEN_R:0], frei=[unten[0]<=170,unten[1]<=170];
    ctx.imageSmoothingEnabled=false;
    for(const [n,seite,lage,art,spiegeln,dy] of liste){
      const im=breakingBildDa("ring-"+n); if(!im)continue;
      const w=Math.round(im.naturalWidth*S), h=Math.round(im.naturalHeight*S);
      const z0=seite===0?(frei[0]?px(10):xl+px(6)):px(892), z1=seite===0?px(344):(frei[1]?px(1230):xr-px(6));
      const cx=Math.round(z0+w/2+Math.max(0,z1-z0-w)*lage), y=art==="h"?px(Math.max(140,frei[seite]?unten[seite]+2:0)):px(328+dy)-h;
      if(art==="s"){ ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(cx,y+h-px(3),w*0.5,px(6),0,0,6.2832); ctx.fill(); }
      ctx.save(); ctx.translate(cx,Math.round(y)); if(spiegeln)ctx.scale(-1,1);
      ctx.drawImage(im,-Math.round(w/2),0,w,h);
      ctx.restore();
      if(n==="glutbecken"){
        // Glut flackert (Anzeige-Uhr buehneT, kein Zufall)
        const a=0.2+0.07*Math.sin(buehneT*9.1)+0.05*Math.sin(buehneT*23.7), gx=cx, gy=y+h*0.34, gr=w*1.5;
        const g=ctx.createRadialGradient(gx,gy,2,gx,gy,gr);
        g.addColorStop(0,"rgba(255,150,50,"+a.toFixed(3)+")"); g.addColorStop(1,"rgba(255,90,20,0)");
        ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=g; ctx.fillRect(gx-gr,gy-gr,2*gr,2*gr); ctx.restore();
      }
    }
    ctx.imageSmoothingEnabled=glatt;
  }

