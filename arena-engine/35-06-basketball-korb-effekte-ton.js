  // ===================================================================================
  // EFFEKT-/TON-MODUL BASKETBALL (Benchmark Runde 2, 17.11., Bogen-Zeilen 2/8/9). REINE
  // ANZEIGE: eine kleine Ereignis-Warteschlange (hoechstens BK_FX_MAX Eintraege, in Mess-
  // laeufen also kein Speicherwachstum), gefuellt an den Stellen, an denen der Ball am Ring
  // ankommt oder geblockt wird; gelesen nur in zeichneFeldspiel. Kein rr(), keine Felder an
  // Spielern (Fingerabdruck unberuehrt).
  //   * Ringwackeln     bei Ringtreffer (Fehlwurf) gedaempfte Schwingung, beim Dunk staerker
  //                     und mit Neigung (der ganze Korb samt Ring wackelt, PNG oder Primitiv)
  //   * Dunk            Funkenkranz am Ring, Staubring bei der Landung
  //   * Dreier          Leuchtspur hinter dem Ball, Goldfunken bei Treffer
  //   * Block           weisser Stern + Splitter am Blockpunkt
  //   * Staub/Schweiss  Staubwoelkchen beim Abstoppen (Pull-up) und Absprung (Drive),
  //                     Schweisstropfen beim Drive
  //   * Ton             WebAudio-Synthese aus den Bausteinen tonKlick/tonSchlag/tonMetall/
  //                     tonRauschen (kein Asset): Swish != Ringtreffer != Brett/Block, Dunk-
  //                     Wumms, Turnschuh-Quietschen, Publikum steigt bei knappem Stand im
  //                     letzten Viertel an. Erst nach einer Nutzergeste (Autoplay-Regel),
  //                     abschaltbar: window.__arena.bkSynthTon(false), gemerkt in
  //                     localStorage "bkSynthTon". Lautstaerke/Stumm ueber bkPegel (gleicher
  //                     Regler wie alle Basketball-Toene).
  // ===================================================================================
  const BK_FX_MAX=24;
  let bkFx=[], bkFxSpur=[], bkGesteDa=false;
  let bkSynthAn=(()=>{ try{ return localStorage.getItem("bkSynthTon")!=="0"; }catch(e){ return true; } })();
  try{
    if(typeof document!=="undefined"&&document.addEventListener){
      const geste=()=>{ bkGesteDa=true; };
      document.addEventListener("pointerdown",geste,{once:true,capture:true});
      document.addEventListener("keydown",geste,{once:true,capture:true});
    }
  }catch(e){}
  function bkFxPush(e){ if(feldspielDisc!=="basketball")return; e.t0=bkAnzeigeUhr; bkFx.push(e); if(bkFx.length>BK_FX_MAX)bkFx.shift(); }
  function bkFxNeuesSpiel(){ bkFx=[]; bkFxSpur=[]; }
  function bkTon(art){
    if(!bkSynthAn||!bkGesteDa||stumm||(typeof schnelldurchAktiv!=="undefined"&&schnelldurchAktiv))return;
    try{
      if(art==="swish"){ tonRauschen(0.22,5200,0.16); tonKlick(0.10,6500,0.05); }
      else if(art==="ring"){ tonMetall(0.30,1180,0.32); tonSchlag(0.12,420,240,0.10); }
      else if(art==="brett"){ tonSchlag(0.36,190,70,0.14); tonKlick(0.18,900,0.04); }
      else if(art==="dunk"){ tonSchlag(0.55,120,45,0.30); tonMetall(0.26,760,0.45); tonRauschen(0.14,900,0.6); }
      else if(art==="block"){ tonSchlag(0.40,260,90,0.12); tonKlick(0.22,1400,0.05); }
      else if(art==="quietschen"){ tonSchlag(0.07,2600,3500,0.07); }
      else if(art==="publikum"){ tonRauschen(0.16,800,1.3); }
    }catch(e){}
  }
  // Ein Ereignis wird beim ersten Zeichnen "gehoert": Ton genau einmal, danach nur Bild.
  function bkFxTonEinmal(e){
    if(e.tonGespielt)return; e.tonGespielt=true;
    if(e.art==="treffer"){ bkTon(e.dunk?"dunk":"swish"); if(e.knapp)bkTon("publikum"); }
    else if(e.art==="ring")bkTon(e.brett?"brett":"ring");
    else if(e.art==="block")bkTon("block");
    else if(e.art==="quietschen")bkTon("quietschen");
  }
  // Ring-Auslenkung je Seite (links = Korb bei kleinem x): {dx,dy,rot}
  function bkRingWackeln(links){
    let dx=0, dy=0, rot=0;
    for(const e of bkFx){
      if(e.links!==links||!(e.art==="ring"||(e.art==="treffer"&&e.dunk)))continue;
      const t=bkAnzeigeUhr-e.t0; if(t<0||t>0.9)continue;
      const amp=(e.art==="treffer"?3.6:e.brett?1.2:2.2)*Math.exp(-t*5.5);
      dy+=Math.sin(t*38)*amp; dx+=Math.sin(t*29+1)*amp*0.35;
      if(e.art==="treffer")rot+=Math.sin(t*31)*0.035*Math.exp(-t*5);
    }
    return {dx,dy,rot};
  }
  // Drei-Punkte-Spur: die Flugbahn der letzten ~30 % eines Distanzwurfs, aus derselben
  // Bahnformel wie der Ball selbst (bkBogenZ) — stimmt auch im Standbild.
  function bkFxSpurPflegen(){
    bkFxSpur=[];
    const fl=fsLive&&fsLive.ball.flug;
    if(!(fl&&fl.art==="wurf"&&fl.fern))return;
    const ph=Math.min(1,fl.t/fl.dauer), hoch=Math.min(70,18+feldLogikDist(fl.von,fl.nach)*0.32);
    for(let k=12;k>=0;k--){
      const q=ph-k*0.025; if(q<0)continue;
      bkFxSpur.push({x:fl.von.x+(fl.nach.x-fl.von.x)*q, y:fl.von.y+(fl.nach.y-fl.von.y)*q-bkBogenZ(q,hoch)});
    }
  }
  function bkFxZeichne(){
    bkFxSpurPflegen();
    if(bkFxSpur.length>1){
      ctx.save(); ctx.lineCap="round";
      for(let i=1;i<bkFxSpur.length;i++){
        const a=i/bkFxSpur.length;
        ctx.strokeStyle="rgba(255,196,64,"+(a*0.75)+")"; ctx.lineWidth=1+a*4;
        ctx.beginPath(); ctx.moveTo(bkFxSpur[i-1].x,bkFxSpur[i-1].y); ctx.lineTo(bkFxSpur[i].x,bkFxSpur[i].y); ctx.stroke();
      }
      ctx.restore();
    }
    // Staub/Schweiss aus den Wurf-Absichten (LAUFWEG-MODUL), Ereignis je Wurf einmal.
    if(typeof laufwegeVon==="function"&&laufwegeVon()){
      for(const team of FSTEAM)for(const u of team){
        const z=lwZ(u), tw=bkAnzeigeUhr-z.wurfT;
        if(z.wurfArt&&tw>=0&&tw<0.5&&z.fxWurfT!==z.wurfT){
          z.fxWurfT=z.wurfT;
          if(z.wurfArt==="pullup"||z.wurfArt==="drive"||z.wurfArt==="postup")
            bkFxPush({art:"staub",x:u.x,y:u.y+19,schweiss:z.wurfArt==="drive",id:u.id});
          if(z.wurfArt==="pullup")bkFxPush({art:"quietschen"});
        }
        if(z.art==="backdoor"&&z.fxCutBis!==z.bis){ z.fxCutBis=z.bis; bkFxPush({art:"staub",x:u.x,y:u.y+19}); bkFxPush({art:"quietschen"}); }
      }
    }
    const F=BK_FIBA;
    for(const e of bkFx){
      const t=bkAnzeigeUhr-e.t0; if(t<0)continue;
      bkFxTonEinmal(e);
      if(e.art==="treffer"&&(e.dunk||e.fern)&&t<0.7){
        const kx=e.x, ry=e.y-F.ringZ, n=e.dunk?14:10, r=8+t*(e.dunk?70:50), a=1-t/0.7;
        ctx.save(); ctx.globalAlpha=a;
        for(let i=0;i<n;i++){
          const w=i/n*Math.PI*2+(e.dunk?0:0.2);
          ctx.strokeStyle=e.dunk?(i%2?"#ffe08a":"#ff8a3a"):"#ffd34a"; ctx.lineWidth=e.dunk?2.4:1.8;
          ctx.beginPath(); ctx.moveTo(kx+Math.cos(w)*r*0.55,ry+Math.sin(w)*r*0.55*0.7);
          ctx.lineTo(kx+Math.cos(w)*r,ry+Math.sin(w)*r*0.7); ctx.stroke();
        }
        if(e.dunk&&t<0.18){ ctx.globalAlpha=(1-t/0.18)*0.8; ctx.fillStyle="#fff7d6";
          ctx.beginPath(); ctx.ellipse(kx,ry,F.ringRx*1.6,F.ringRy*1.6,0,0,6.3); ctx.fill(); }
        ctx.restore();
        if(e.dunk&&t>0.32&&t<0.9){ // Landung: Staubring unter dem Korb
          const q=(t-0.32)/0.58;
          ctx.save(); ctx.globalAlpha=(1-q)*0.45; ctx.strokeStyle="#d8d0c0"; ctx.lineWidth=3*(1-q)+1;
          ctx.beginPath(); ctx.ellipse(kx+(e.links?18:-18),e.y+14,10+q*30,4+q*10,0,0,6.3); ctx.stroke(); ctx.restore();
        }
      } else if(e.art==="block"&&t<0.55){
        const a=1-t/0.55, r=10+t*60;
        ctx.save(); ctx.globalAlpha=a; ctx.strokeStyle="#fff6c8"; ctx.lineWidth=3.5; ctx.lineCap="round";
        for(let i=0;i<8;i++){ const w=i/8*Math.PI*2;
          ctx.beginPath(); ctx.moveTo(e.x+Math.cos(w)*r*0.35,e.y+Math.sin(w)*r*0.35); ctx.lineTo(e.x+Math.cos(w)*r,e.y+Math.sin(w)*r); ctx.stroke(); }
        ctx.fillStyle="rgba(255,255,255,"+(a*0.6)+")"; ctx.beginPath(); ctx.arc(e.x,e.y,5*(1-t),0,6.3); ctx.fill();
        ctx.restore();
      } else if(e.art==="staub"&&t<0.6){
        const q=t/0.6;
        ctx.save(); ctx.globalAlpha=(1-q)*0.5; ctx.fillStyle="#cfc6b4";
        for(let i=0;i<5;i++){ const w=Math.PI*(0.15+i*0.17);
          ctx.beginPath(); ctx.arc(e.x+Math.cos(w)*(6+q*16)*(i%2?1:-1),e.y-Math.sin(w)*q*6,2+q*4,0,6.3); ctx.fill(); }
        if(e.schweiss&&t<0.45){ ctx.globalAlpha=(1-t/0.45)*0.85; ctx.fillStyle="#bfe6ff";
          for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(e.x+(i-1)*7+(i-1)*t*30,e.y-46-t*20+t*t*120,1.6,0,6.3); ctx.fill(); } }
        ctx.restore();
      }
    }
  }

  const BREAKING_BPM=100;
  // B5 (Broadcast-Optik-Recherche 27.09.): Dauer des "GEBROCHEN"-Stempels in Buehnenzeit
  // (buehneT-Domaene, also real ablaufend, keine Enthuellungs-Pause, s. zeichneBreaking()).
  const BRUCH_STEMPEL_DAUER=0.8;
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

  function hudVerlaufTextBasketball(e){
    const n=(u)=>u&&u.n?u.n:"?";
    if(e.art==="treffer"){
      if(e.freiwurf)return n(e.spieler)+" verwandelt den Freiwurf";
      const zug=e.zug&&FB().spielzuege&&FB().spielzuege[e.zug];
      const wie=e.punkte===3?" den Dreier":e.tier==="dunk"?" per Dunk":"";
      return (zug?zug.label+": ":"")+n(e.spieler)+" trifft"+wie+(e.passgeber?" · Vorlage "+n(e.passgeber):"");
    }
    if(e.art==="foul")return n(e.verteidiger)+" foult "+n(e.spieler)+(e.undEins?" · und eins":e.anzahl?" · "+e.anzahl+" Freiwürfe":"");
    if(e.art==="steal")return n(e.verteidiger)+" klaut "+n(e.spieler)+" den Ball";
    if(e.art==="block")return n(e.verteidiger)+" blockt "+n(e.spieler);
    if(e.art==="turnover")return n(e.spieler)+": Ballverlust";
    return n(e.spieler)+" "+e.art;
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der letzte Zweig der Ball-Kette in zeichneFeldspiel() (35-05, Football/Hockey/sonst), Aufruf dort
  // im else-Zweig als `zeichneBasketballBall(bx,by,traeger,bvy);`. Reine Zeichnung.
  function zeichneBasketballBall(bx,by,traeger,bvy){
    // Bodenschatten fuer den getragenen/gedribbelten Ball (Fables Fund, 03.09.: kein
    // Schatten heisst der Ball wirkt, als schwebe er frei — der Spielerschatten oben
    // hat genau dasselbe Problem nicht, weil er fest am Boden klebt). Groesse/
    // Deckkraft folgen dem Dribbel-Takt ueber dieselbe dip-Groesse, die auch die
    // Hoehe treibt (fsBall.y=traeger.y+18+dip, s. BK_DRIBBEL_* oben): am Boden
    // (naehe=1) dunkler/breiter, an der Hand (naehe=0) kaum sichtbar.
    // HOEHE STATT BODENPUNKT (Benchmark 17.11.): ein Wurf traegt seine Hoehe `fsBall.z`
    // (bkBogenZ) und endet auf Ringhoehe; nach dem Wurf zeigt bkNachlaufBall() den Ball im
    // Netz bzw. beim Abprallen. Getragene/gepasste Baelle: Hoehe 26 wie bisher.
    const nl=bkNachlaufBall();
    const gx=nl?nl.x:bx, gy=nl?nl.y:by, gz=nl?nl.z:(fsBall.z!=null?fsBall.z:26);
    if(traeger&&!nl){
      const naehe=Math.max(0,Math.min(1,(fsBall.y-traeger.y-18)/BK_DRIBBEL_AMPLITUDE));
      ctx.fillStyle="rgba(0,0,0,"+(0.12+naehe*0.28)+")";
      ctx.beginPath();
      ctx.ellipse(bx,traeger.y+bvy+19,6+naehe*4,2.5+naehe*1.5,0,0,6.3);
      ctx.fill();
    } else if(gz>27||nl){
      // Schatten des fliegenden Balls am Boden — macht die Hoehe lesbar.
      ctx.fillStyle="rgba(0,0,0,.18)";
      ctx.beginPath();ctx.ellipse(gx,gy+2,5,2.2,0,0,6.3);ctx.fill();
    }
    const bd=BK_FIBA.ballD, cy=gy-gz;
    if(bkDa("ball")){
      ctx.drawImage(bkBild.ball,gx-bd/2,cy-bd/2,bd,bd);
    } else {
      ctx.fillStyle="#e8823a";
      ctx.beginPath();ctx.arc(gx,cy,bd/2-1,0,6.3);ctx.fill();
      ctx.strokeStyle="rgba(40,20,5,.6)";ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(gx,cy,bd/2-1,0,6.3);ctx.stroke();
    }
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Basketball-Rest von bodenFeldspiel() (35-03, nach den Returns fuer Football, Hockey und
  // die uebrigen Felder), Aufruf dort als letzte Zeile `basketballBodenZeichnen(mitKulisse);`. Reine Zeichnung.
  function basketballBodenZeichnen(mitKulisse){
    // Zuschauer (Fables Recherche, 24.08.): Streifen ausserhalb der Seitenlinien, oben
    // und unten. Zwei Wipp-Bilder im Blatt (je 40x66 bei x=0/40) — welches gerade zeigt,
    // haengt an `t` (Spielzeit), damit die Menge im Takt der Zeit "atmet", ohne einen
    // eigenen Animationszustand fuehren zu muessen.
    if(!mitKulisse&&bkDa("zuschauer")){
      const zFrame=Math.floor(t*2)%2, zw=40, zh=66;
      const zReihen=[{y:60-zh*0.55},{y:H-60-zh*0.45}];
      for(const {y} of zReihen)
        for(let x=W*0.04;x<W*0.96;x+=zw)
          ctx.drawImage(bkBild.zuschauer,zFrame*zw,0,zw,zh,x,y,zw,zh);
    }
    // Parkett-Ton statt Rasen — es ist eine Halle, kein Feld. Spielrichtung
    // LINKS↔RECHTS: die beiden Koerbe haengen an den Schmalseiten (X), nicht an den
    // Grund-/Deckenlinien eines hochkant gedachten Courts.
    const parkett=bkMust("parkett");
    if(!mitKulisse){
    ctx.fillStyle=parkett||"rgba(120,84,46,.18)";
    ctx.fillRect(W*0.06,60,W*0.88,H-120);
    }
    // FIBA-COURT (Benchmark Basketball 17.11., docs/design/benchmark-basketball-17-11.md). Alle
    // Linien kommen aus BK_FIBA (echte Meter, 38,97 px/m laengs, 23,33 px/m quer) — vorher hingen
    // Zone (W-basiert, 220 px tief) und Dreierbogen (H*0,24 = 112,8 px Kreis) an zwei
    // verschiedenen Massstaeben: der Dreierbogen lag INNERHALB der Zone, war also keine
    // erkennbare Dreierlinie (Chris: "jede map sollte eine 3er linie haben"). Jetzt: gerade
    // Eckenlinien 0,9 m vor der Seitenlinie, Bogen 6,75 m um den Ring, Zone bis 4,225 m vor dem Ring x 4,9 m,
    // Freiwurfkreis, No-Charge-Halbkreis, Mittelkreis — auf JEDER Kulisse, weil der Motor sie
    // ueber Parkett und Streetcourt gleichermassen zeichnet. Die Spiellogik liest dieselben
    // Masse (klassifiziereWurfdistanz + feldLogikDist): gezeigt = gebucht.
    // BODEN-OVERLAY (Fable 17.11., scripts/baue-basketball-assets.py): liegt eine Kulisse
    // darunter und ist ihr Linien-PNG (<kulisse>_linien.png) geladen, ersetzt es die
    // Vektorlinien — mit Farbabrieb und Mittelkreis-Wappen, aber derselben Geometrie (das Skript
    // baut mit den BK_FIBA-Massen, s. dort). Sonst die Vektorlinien als Rueckfall.
    if(!(mitKulisse&&bkLinienOverlay()))zeichneBasketballLinien();
    // Die Korbanlage selbst steht NICHT hier im Boden, sondern wird in zeichneFeldspiel nach y
    // zwischen die Figuren sortiert (Tiefe), s. zeichneKorbAnlage.
    zeichneShotClock();
  }

