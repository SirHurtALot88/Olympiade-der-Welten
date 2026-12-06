  // KORBANLAGE ALS EIGENES ZEICHEN-OBJEKT (Benchmark Basketball 17.11.). Chris: "er [muss] ein
  // echtes asset [sein] und nicht nur gemalt auf die map". Bis hierher war der Korb ein 56-px-
  // Sprite flach auf dem Boden (korb_topdown) — der Ball landete 26 px UEBER ihm, weil Baelle
  // auf Handhoehe gezeichnet werden. Jetzt steht eine Anlage im Raum: Staender hinter der
  // Grundlinie, Ausleger, Brett 1,2 m vor der Grundlinie, Ring auf 3,05 m, Netz — in ZWEI
  // Ebenen:
  //   "hinten"  Bodenschatten, Staender, Ausleger, Brett, hintere Ringhaelfte, hintere Netzfaeden
  //             (in der y-sortierten Spielerschleife von zeichneFeldspiel, via korbHinten: wer
  //             weiter hinten steht, wird VOR der Anlage gezeichnet, alle anderen danach)
  //   "vorn"    vordere Ringhaelfte und vorderes Netz (am Ende von zeichneFeldspiel, NACH dem
  //             Ball) — dadurch faellt ein Treffer sichtbar DURCH den Ring ins Netz.
  // PNG-TAUSCH (Assets macht der PixelLab-Schwester-Agent): Datei nach
  // public/sprites/basketball/ legen und den Namen in BK_KORB_PNG eintragen; Anker ist der
  // Ringmittelpunkt (ankerX/ankerY im Bild), das Bild zeigt den LINKEN Korb (Brett links vom
  // Ring) und wird fuer den rechten gespiegelt. Ist ein PNG geladen, ersetzt es die Primitive
  // seiner Ebene vollstaendig; fehlt es oder laedt es nicht, bleibt die Zeichnung unten.
  function zeichneKorbAnlage(links,ebene){
    const wk=bkRingWackeln(links); // EFFEKT-MODUL: Ringwackeln (nur Anzeige)
    if(wk.dx||wk.dy||wk.rot){
      const kx0=korbXVon(links?1:0);
      ctx.save(); ctx.translate(wk.dx,wk.dy);
      ctx.translate(kx0,H/2); ctx.rotate(wk.rot); ctx.translate(-kx0,-H/2);
      try{ zeichneKorbAnlageRoh(links,ebene); } finally { ctx.restore(); }
      return;
    }
    zeichneKorbAnlageRoh(links,ebene);
  }
  function zeichneKorbAnlageRoh(links,ebene){
    const F=BK_FIBA, kx=korbXVon(links?1:0), my=H/2, z=links?1:-1;
    const ry=my-F.ringZ;                       // Bildschirm-y des Ringmittelpunkts
    // PNG-Anlage (Fable 17.11., data/generated/pixellab-requisiten/basketball-17-11/anker.json):
    // 96x128, Ringmitte links (68,52) / rechts (27,52), Bodenpunkt unter dem Ring y=111.
    const pngName="korb_"+(links?"links":"rechts")+"_"+(ebene==="hinten"?"hinten":"vorne");
    if(bkDa(pngName)){
      const sk=BK_KORB_SKALA, ax=links?68:27;
      if(ebene==="hinten"){
        // Bodenschatten unter dem Ring: der Punkt, den die Wurfdistanz misst.
        ctx.save();ctx.fillStyle="rgba(0,0,0,.20)";
        ctx.beginPath();ctx.ellipse(kx,my,F.ringRx,F.ringRy,0,0,Math.PI*2);ctx.fill();ctx.restore();
      }
      ctx.drawImage(bkBild[pngName],kx-ax*sk,my-111*sk,96*sk,128*sk);
      if(ebene==="vorne"){ const sw=bkNetzZustand(links); if(sw>0)bkNetzFaeden(kx,ry,sw,false); }
      return;
    }
    const gx=links?W*0.06:W*0.94, bx=gx+z*F.brettVonGrund, sx=gx-z*F.staenderHinterGrund;
    const netz=bkNetzZustand(links);
    ctx.save();
    if(ebene==="hinten"){
      // Bodenschatten von Ring und Brett: zeigt, WO am Boden der Korb steht (der Punkt, den
      // klassifiziereWurfdistanz misst).
      ctx.fillStyle="rgba(0,0,0,.22)";
      ctx.beginPath();ctx.ellipse(kx,my,F.ringRx,F.ringRy,0,0,Math.PI*2);ctx.fill();
      ctx.fillRect(Math.min(bx,bx+z*3)-1,my-F.brettHalb,4,F.brettHalb*2);
      // Staender: Fuss hinter der Grundlinie, Mast, Ausleger zum Brett.
      ctx.fillStyle="rgba(20,24,32,.55)";
      ctx.beginPath();ctx.ellipse(sx,my,13,6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#2b3442";ctx.fillRect(sx-9,my-6,18,8);
      ctx.strokeStyle="#59677d";ctx.lineWidth=5;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(sx,my);ctx.lineTo(sx,my-F.staenderZ);ctx.lineTo(bx-z*2,my-F.staenderZ);ctx.stroke();
      ctx.strokeStyle="#3a4556";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(sx,my-F.staenderZ*0.62);ctx.lineTo(bx-z*2,my-F.staenderZ+6);ctx.stroke();
      // Polster am Mast (Hallen-Standard), Teamfarbe der Seite, die auf diesen Korb wirft.
      ctx.fillStyle=links?"rgba(58,120,214,.9)":"rgba(214,58,58,.9)";
      ctx.fillRect(sx-4,my-26,8,22);
      // Brett: von der Seite gesehen ein schmales, hohes Rechteck (Schraegsicht), weiss mit
      // rotem Rand; die dem Feld zugewandte Kante traegt das Zielquadrat.
      const bOben=my-F.brettHalb-F.brettObenZ, bUnten=my+F.brettHalb-F.brettUntenZ;
      const bL=links?bx-2:bx-5;
      ctx.fillStyle="rgba(240,244,250,.96)";ctx.fillRect(bL,bOben,7,bUnten-bOben);
      ctx.strokeStyle="#c0392b";ctx.lineWidth=1.5;ctx.strokeRect(bL+0.5,bOben+0.5,6,bUnten-bOben-1);
      ctx.fillStyle="#c0392b";
      ctx.fillRect(links?bL+5:bL,ry-14,2,14);
      // Halterung Brett -> Ring.
      ctx.strokeStyle="#9aa3ad";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(bx+z*4,ry+1);ctx.lineTo(kx-z*F.ringRx,ry+1);ctx.stroke();
      // Netz, hintere Faeden (zwischen hinterer Ringhaelfte und Netzboden).
      bkNetzFaeden(kx,ry,netz,true);
      // Hintere Ringhaelfte (oberer Ellipsenbogen = vom Betrachter weg).
      ctx.strokeStyle="#e8662a";ctx.lineWidth=2.5;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,Math.PI,Math.PI*2);ctx.stroke();
    } else {
      bkNetzFaeden(kx,ry,netz,false);
      // Vordere Ringhaelfte, kraeftiger, mit hellem Glanz — liegt UEBER dem Ball.
      ctx.strokeStyle="#ff7a33";ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,0,Math.PI);ctx.stroke();
      ctx.strokeStyle="rgba(255,214,170,.7)";ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,0.35,1.2);ctx.stroke();
    }
    ctx.restore();
  }
  // Netzbewegung nach einem Treffer: das Netz wird kurz laenger und schmaler ("Swish") —
  // liest nur den Anzeige-Zustand bkNachlauf.
  function bkNetzZustand(links){
    const n=bkNachlauf; if(!n||n.art!=="netz"||n.links!==links)return 0;
    const t=bkAnzeigeUhr-n.t0; if(t<0||t>0.55)return 0;
    return Math.sin(Math.min(1,t/0.55)*Math.PI);
  }
  function bkNetzFaeden(kx,ry,schwung,hinten){
    const F=BK_FIBA, tiefe=F.netzTiefe+schwung*7, unten=F.ringRx*0.55*(1-schwung*0.25);
    ctx.strokeStyle=hinten?"rgba(225,230,238,.45)":"rgba(245,248,252,.85)";ctx.lineWidth=1;
    const n=7;
    for(let i=0;i<=n;i++){
      const w=Math.PI*(i/n);                  // 0..PI = vordere Haelfte, PI..2PI = hintere
      const a=hinten?w+Math.PI:w;
      const ox=Math.cos(a)*F.ringRx, oy=Math.sin(a)*F.ringRy;
      ctx.beginPath();ctx.moveTo(kx+ox,ry+oy);
      ctx.lineTo(kx+Math.cos(a)*unten,ry+tiefe+Math.sin(a)*F.ringRy*0.5);ctx.stroke();
    }
    // Querfaden auf halber Tiefe und unterer Netzrand.
    for(const anteil of [0.5,1]){
      const rx=F.ringRx+(unten-F.ringRx)*anteil, yy=ry+tiefe*anteil;
      ctx.beginPath();ctx.ellipse(kx,yy,rx,F.ringRy*(1-anteil*0.5),0,hinten?Math.PI:0,hinten?Math.PI*2:Math.PI);ctx.stroke();
    }
  }
  // Wo der Ball gerade GEZEICHNET wird, solange bkNachlauf laeuft (Netz bzw. Abpraller).
  // null = kein Nachlauf, normale Ballzeichnung. Reine Anzeige.
  function bkNachlaufBall(){
    const n=bkNachlauf; if(!n)return null;
    // Abpraller: greift jemand den Ball schon waehrend des Nachlaufs, ist er vorbei (kein zweiter
    // Ball). Beim Treffer (Netz) NICHT: der Einwurf-Ballbesitz folgt sofort und wuerde den
    // Fall durchs Netz abschneiden.
    if(n.art==="abpraller"&&fsLive&&fsLive.ball.traeger){ bkNachlauf=null; return null; }
    const t=bkAnzeigeUhr-n.t0, F=BK_FIBA;
    if(n.art==="netz"){
      if(t>0.5){ bkNachlauf=null; return null; }
      // 0..0,22 s durch Ring und Netz, danach zu Boden.
      const z=t<0.22?F.ringZ-(t/0.22)*(F.netzTiefe+6):Math.max(6,F.ringZ-F.netzTiefe-6-(t-0.22)*260);
      return {x:n.x+(n.links?1:-1)*Math.max(0,t-0.22)*30, y:n.y+Math.max(0,t-0.22)*14, z};
    }
    if(t>0.32){ bkNachlauf=null; return null; }
    const f=fsLive&&fsLive.ball.frei, ziel=f?{x:f.x,y:f.y}:{x:n.x+(n.links?40:-40),y:n.y+20};
    const p=t/0.32;
    return {x:n.x+(ziel.x-n.x)*p, y:n.y+(ziel.y-n.y)*p,
      z:F.ringZ+4+(12-F.ringZ-4)*p+Math.sin(p*Math.PI)*22};
  }
  // BASKETBALL-FELDLINIEN (FIBA, s. BK_FIBA). Reine Zeichnung.
  function zeichneBasketballLinien(){
    const F=BK_FIBA, gl=W*0.06, gr=W*0.94, oben=60, unten=H-60, my=H/2;
    ctx.save();
    // Zonen (Key) leicht in Teamfarbe eingefaerbt, damit sie auf jedem Belag lesbar bleiben.
    for(const links of [true,false]){
      const g=links?gl:gr;
      ctx.fillStyle=links?"rgba(214,58,58,.16)":"rgba(58,120,214,.16)";
      ctx.fillRect(links?g:g-F.zoneTiefe,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
    }
    ctx.strokeStyle="rgba(255,255,255,.62)";ctx.lineWidth=2;
    ctx.strokeRect(gl,oben,gr-gl,unten-oben);
    ctx.beginPath();ctx.moveTo(W/2,oben);ctx.lineTo(W/2,unten);ctx.stroke();
    ctx.beginPath();ctx.ellipse(W/2,my,F.kreisRx,F.kreisRy,0,0,Math.PI*2);ctx.stroke();
    for(const links of [true,false]){
      const g=links?gl:gr, z=links?1:-1, kx=korbXVon(links?1:0);
      // Zone
      ctx.strokeRect(links?g:g-F.zoneTiefe,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
      // Freiwurfkreis: Feldhaelfte durchgezogen, Zonenhaelfte gestrichelt (wie FIBA).
      const fx=g+z*F.zoneTiefe;
      ctx.beginPath();ctx.ellipse(fx,my,F.kreisRx,F.kreisRy,0,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:Math.PI*1.5);ctx.stroke();
      ctx.save();ctx.setLineDash([6,5]);
      ctx.beginPath();ctx.ellipse(fx,my,F.kreisRx,F.kreisRy,0,links?Math.PI/2:-Math.PI/2,links?Math.PI*1.5:Math.PI/2);ctx.stroke();
      ctx.restore();
      // No-Charge-Halbkreis unter dem Korb.
      ctx.beginPath();ctx.ellipse(kx,my,F.noChargeRx,F.noChargeRy,0,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:Math.PI*1.5);ctx.stroke();
      // DREIERLINIE: zwei Geraden in den Ecken + Ellipsenbogen (6,75 m), etwas kraeftiger als
      // die uebrigen Linien — sie ist die Linie, an der die Wertung haengt.
      ctx.save();ctx.strokeStyle="rgba(255,255,255,.88)";ctx.lineWidth=2.5;
      const eckX=kx+z*F.eckeLaengeX, phi=Math.asin(F.eckeY/F.dreierRy);
      ctx.beginPath();
      ctx.moveTo(g,my-F.eckeY);ctx.lineTo(eckX,my-F.eckeY);
      if(links)ctx.ellipse(kx,my,F.dreierRx,F.dreierRy,0,-phi,phi,false);
      else ctx.ellipse(kx,my,F.dreierRx,F.dreierRy,0,Math.PI+phi,Math.PI-phi,true);
      ctx.lineTo(g,my+F.eckeY);
      ctx.stroke();ctx.restore();
    }
    ctx.restore();
  }
  // B1 -- SHOT-CLOCK-ZIFFER AM ANGRIFFSKORB (docs/design/broadcast-optik-feldspiel-27-09.md
  // Abschnitt 4, Klasse A, Prio 1): eine kleine Ziffernbox an der Grundlinie neben dem
  // Korbtraeger des ANGREIFENDEN Korbs -- "der Blick muss nicht nach oben" (Bauplan-
  // Begruendung, echte Hallen-Shot-Clocks haengen genauso an der Korbanlage). Dieselbe Zahl
  // wie in der Bug-Kontextzeile (basketballSchussuhrRest), nur ein zweiter Anzeigeort;
  // gezeichnet als Teil von bodenFeldspiel() -- also VOR den Spielfiguren, wie der Korb
  // selbst. Reine Zeichnung, kein rr()-Aufruf, keine Rueckschreibung in den Simzustand.
  function zeichneShotClock(){
    const rest=basketballSchussuhrRest();
    if(rest==null||fsLive.amBall==null)return;
    const seite=fsLive.amBall, linksSeite=seite===1;
    // Seit 17.11. an der Korbanlage (wie in echten Hallen), nicht mehr frei an der Grundlinie:
    // mit der PNG-Anlage auf der Mastspitze (Bild-x 34, y 8), sonst ueber dem gezeichneten Brett.
    // Rahmen: schussuhr_rahmen.png (48x32, Ziffernmitte 24,16), Fable 17.11.
    const kx=korbXVon(seite), sk=BK_KORB_SKALA;
    const mitPng=bkDa(linksSeite?"korb_links_hinten":"korb_rechts_hinten");
    const gx=mitPng?kx+(linksSeite?-34:34)*sk:(linksSeite?W*0.06:W*0.94)+(linksSeite?1:-1)*BK_FIBA.brettVonGrund,
          gy=mitPng?H/2-(111-8)*sk-17:H/2-BK_FIBA.brettHalb-BK_FIBA.brettObenZ-14;
    const txt=fmtSchussuhr(rest), knapp=rest<5;
    ctx.save();
    if(bkDa("schussuhr_rahmen")){
      ctx.drawImage(bkBild.schussuhr_rahmen,gx-24,gy-16,48,32);
      ctx.fillStyle=knapp?"#ff4a4a":"#ffe9a8";
    } else {
      ctx.fillStyle=knapp?"rgba(198,42,48,.9)":"rgba(17,24,35,.8)";
      ctx.fillRect(gx-19,gy-11,38,22);
      ctx.strokeStyle=knapp?"#fff":"rgba(255,255,255,.4)";ctx.lineWidth=1;
      ctx.strokeRect(gx-19,gy-11,38,22);
      ctx.fillStyle="#fff";
    }
    ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(txt,gx,gy+1);
    ctx.restore();
  }

