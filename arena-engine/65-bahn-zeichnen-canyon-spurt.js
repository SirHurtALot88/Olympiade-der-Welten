  // =====================================================================================
  // CLIMBING-CANYON: ZEICHNEN (reine Anzeige, Bau 18.11.). Portiert aus dem freigegebenen Mockup
  // public/mockups/climbing-neu-18-11.html (Ebenen E0-E7, Posen aus Ruck/Neigung/Versatz, Seil,
  // Schlagschatten, Marken), gezeichnet auf der bestellten Wand (PR #1632, docs/design/climbing-assets-18-11.md):
  // 792 x 600 Wandpixel, 1-fach, Band = Naht bei y 300.
  //
  // MOTOR-WELT UND BILD SIND GETRENNT: der Motor rechnet auf dem Routengraphen des Mockups (1584 x 600,
  // kalibriert und gemessen), die Zeichnung legt jeden Knoten dieses Graphen auf einen ANKER im Wandbild
  // (`CANYON_ANKER`) und interpoliert dazwischen mit dem gebuchten Fortschritt auf der Kante. So bleibt die
  // Messung unberuehrt, und Eisfall/Halle brauchen spaeter nur eine eigene Ankertabelle (Kamin dort in der
  // Mitte). Gezeigt = gebucht: die Basis jeder Figur ist der gebuchte Ort, nur ueber die Ankertabelle
  // abgebildet; Ruck, Pendeln und Haengen sind Anzeige darueber.
  //
  // KEINE NEUEN ANIMATIONEN: nur north/south/east(west gespiegelt), walk-north, walk-east und treffer-north
  // der vorhandenen PixelLab-Figuren (Chris 18.11., Antwort 4).
  // =====================================================================================
  const CANYON_BILD={B:792, H:600, BAND:298, FUSS:598};
  // Band (Motor-y 352) und Boden (Motor-y 588): waagerechte Abbildung Motor-x -> Bild-x, stueckweise linear.
  const CANYON_BAND_X=[[200,100],[346,168],[405,192],[705,290],[720,298],[802,388],[915,440],[1180,620],[1512,765],[1600,790]];
  // alle uebrigen Knoten des Graphen (Motor "x,y" -> Bild [x,y]); auf etwa +-5 px am Wandbild gemessen
  const CANYON_ANKER={
    "762,318":[338,236],                                          // Engstelle: ueber die Bloecke
    "738,296":[302,178], "808,296":[372,178],                     // obenrum: Absatz ueber den Bloecken
    "1180,228":[620,204], "1014,206":[504,192],                   // Kraftweg: Nische hoch, unter dem Dach hangeln
    "998,150":[474,128], "1040,84":[502,66], "1075,60":[530,30],  // Lippe um die Dachkante, auf den Grat
    "1200,46":[586,20], "1328,14":[628,16], "1348,14":[652,16],   // Gipfelgrat zur Glocke
    "911,205":[401,196], "915,104":[399,96], "886,52":[384,56],   // Technikweg: Spalt zwischen den Tuermen
    "1062,58":[516,52],                                           // Seilbruecke
    "1516,186":[771,206], "1512,64":[770,72], "1420,34":[724,24], // Ausdauerweg: Flanke, Leiter, Grat
    "200,40":[100,36]                                              // lange Route: Bruecken-Ende / Abseil-Kopf an der linken Kante des Gebiets
  };
  const canyonBandX=(x)=>{
    const T=CANYON_BAND_X;
    if(x<=T[0][0])return T[0][1];
    for(let i=1;i<T.length;i++)if(x<=T[i][0]){ const [a,pa]=T[i-1],[b,pb]=T[i]; return pa+(pb-pa)*(x-a)/(b-a); }
    return T[T.length-1][1];
  };
  function canyonBildPunkt(x,y){
    // Gebiet g der langen Route: dieselbe Tabelle, um g*IX nach rechts (Motor-x ab DX*g)
    let ix=0;
    if(x>=CANYON_LANG.DX){ const g=Math.floor(x/CANYON_LANG.DX); x-=g*CANYON_LANG.DX; ix=g*CANYON_LANG.IX; }
    if(y===CANYON_WELT.BAND)return [canyonBandX(x)+ix,CANYON_BILD.BAND];
    if(y===CANYON_WELT.BODEN)return [canyonBandX(x)+ix,CANYON_BILD.FUSS];
    const a=CANYON_ANKER[Math.round(x)+","+Math.round(y)];
    return a?[a[0]+ix,a[1]]:[x/2+ix,y*0.5];
  }
  // Breite der Bildwelt: eine Wand (kurz) oder drei Waende mit Luecke (lang)
  const canyonWeltB=()=>bahnCanyonLang?CANYON_LANG.IX*(CANYON_LANG.N-1)+CANYON_BILD.B:CANYON_BILD.B;
  const canyonBildCache=new WeakMap();   // Kante -> [Bildanfang, Bildende] (nur Anzeige, kein Feld an der Kante)
  // gebuchter Ort einer Figur im Wandbild + Richtung der Kante (Bildpixel)
  function canyonBildOrt(K){
    const s=K.pfad[Math.min(K.si,K.pfad.length-1)], f=s.len?Math.max(0,Math.min(1,K.d/s.len)):1;
    let ab=canyonBildCache.get(s);
    if(!ab){ ab=[canyonBildPunkt(s.ax,s.ay),canyonBildPunkt(s.bx,s.by)]; canyonBildCache.set(s,ab); }
    const [a,b]=ab, dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1;
    return {x:a[0]+dx*f, y:a[1]+dy*f, ux:dx/l, uy:dy/l, s, f};
  }
  const CANYON_KULISSE=["wand","reihe_e3","panorama","vordergrund","wandfuss"];
  const CANYON_REQUISITEN=["canyon_glocke","canyon_seilbruecke","canyon_strickleiter","canyon_rastpodest_schraeg","canyon_wegweiser",
    "canyon_startbogen","canyon_kiefer","canyon_griffe_rot","canyon_griffe_blau","canyon_griffe_gelb",
    "fx-climbing-kreide-lite","fx-climbing-steinschlag-lite","fx-climbing-glocke-lite"];
  // Die drei Gebiete der langen Route: Canyon (Satz 0, die bisherigen Bilder), Eisfall, Halle. Nur vorhandene PixelLab-Kulissen und
  // -Requisiten (30.11.: keine neuen Bestellungen); je Satz die Namen im canyonBild-Speicher, fehlende Teile fallen auf Satz 0 zurueck.
  const CANYON_SAETZE=[
    {name:"Canyon", wand:"wand", pano:"panorama", reihe:"reihe_e3", vorn:"vordergrund", fuss:"wandfuss", start:"canyon_startbogen", wegw:"canyon_wegweiser",
      rast:"canyon_rastpodest_schraeg", leiter:"canyon_strickleiter", bruecke:"canyon_seilbruecke", baum:"canyon_kiefer",
      griffe:{kraft:"canyon_griffe_rot",technik:"canyon_griffe_blau",ausdauer:"canyon_griffe_gelb"}},
    {name:"Eisfall", wand:"e1_wand", pano:"e1_panorama", reihe:"e1_reihe_e3", vorn:"e1_vordergrund", fuss:"e1_wandfuss", start:"eisfall_startbogen", wegw:"eisfall_wegweiser",
      rast:"eisfall_rastpodest", leiter:"eisfall_leiter", bruecke:"eisfall_aluleiter_bruecke", baum:"eisfall_tanne",
      griffe:{kraft:"eisfall_griffe_rot",technik:"eisfall_griffe_blau",ausdauer:"eisfall_griffe_gelb"}},
    {name:"Halle", wand:"h2_wand", pano:"h2_panorama", reihe:"h2_reihe_e3", vorn:"h2_vordergrund", fuss:null, start:"halle_startbogen", wegw:"halle_wegweiser",
      rast:"halle_rastpodest", leiter:"halle_leiter", bruecke:"halle_haengebruecke", baum:null,
      griffe:{kraft:"halle_griffe_rot",technik:"halle_griffe_blau",ausdauer:"halle_griffe_gelb"}}];
  const CANYON_KULISSE_LANG=[["e1_","climbing-eisfall/"],["h2_","climbing-halle/"]];
  const CANYON_REQUISITEN_LANG=["eisfall_startbogen","eisfall_wegweiser","eisfall_rastpodest","eisfall_leiter","eisfall_aluleiter_bruecke","eisfall_tanne",
    "eisfall_griffe_rot","eisfall_griffe_blau","eisfall_griffe_gelb","halle_startbogen","halle_wegweiser","halle_rastpodest","halle_leiter","halle_haengebruecke",
    "halle_griffe_rot","halle_griffe_blau","halle_griffe_gelb"];
  const canyonBild={};
  let canyonBilderGeladen=false;
  function canyonBilderLaden(){
    if(canyonBilderGeladen||typeof Image==="undefined")return;
    canyonBilderGeladen=true;
    let k="/sprites/kulissen/climbing-canyon/", r="/sprites/arena/climbing/";
    try{ k=new URL("../sprites/kulissen/climbing-canyon/",ENGINE_BILD_BASIS).href; r=new URL("../sprites/arena/climbing/",ENGINE_BILD_BASIS).href; }catch(e){}
    for(const n of CANYON_KULISSE){ const im=new Image(); im.src=k+n+".png"; canyonBild[n]=im; }
    for(const [pre,ordner] of CANYON_KULISSE_LANG){
      let kk=k.replace("climbing-canyon/",ordner);
      for(const n of CANYON_KULISSE){ const im=new Image(); im.src=kk+n+".png"; canyonBild[pre+n]=im; }
      { const im=new Image(); im.src=kk+"wandfuss.png"; canyonBild[pre+"wandfuss"]=im; }
    }
    for(const n of CANYON_REQUISITEN_LANG){ const im=new Image(); im.src=r+n+".png"; canyonBild[n]=im; }
    for(const n of CANYON_REQUISITEN){ const im=new Image(); im.src=r+n+".png"; canyonBild[n]=im; }
  }
  const canyonDa=(n)=>{ const im=canyonBild[n]; return !!im&&im.complete&&im.naturalWidth>0; };
  const CANYON_WEG_FARBE={kraft:"#ff6a55", technik:"#5fa8ff", ausdauer:"#7ddc7a"};
  const CANYON_WEG_KUERZEL={kraft:"K", technik:"T", ausdauer:"A"};
  const CANYON_WEG_GRIFFE={kraft:"canyon_griffe_rot", technik:"canyon_griffe_blau", ausdauer:"canyon_griffe_gelb"};
  // VFX lite (PR #1632): Zellgroesse und Bildzahl je Blatt
  const CANYON_FX={kreide:["fx-climbing-kreide-lite",32,32,8], stein:["fx-climbing-steinschlag-lite",32,64,10], glocke:["fx-climbing-glocke-lite",64,64,10]};
  let canyonAnzeige=null;   // {kam, teilchen, fx, glocke, gelesen, wackelBis, letzteUz, fuer}
  function canyonAnzeigeFuer(){
    if(!canyonAnzeige||canyonAnzeige.fuer!==CANYON)
      canyonAnzeige={fuer:CANYON, kam:{x:260,y:420,z:1.2}, teilchen:[], fx:[], glocke:{schwung:0,t:0}, gelesen:0, wackelBis:-1, letzteUz:null, letzteUzRoh:null, wellen:[]};
    return canyonAnzeige;
  }
  function canyonRuck(d,weite,halt){
    const n=Math.floor(d/weite); let f=d/weite-n;
    f=f<halt?0:(f-halt)/(1-halt); f=f*f*(3-2*f);
    return {n, v:(n+f)*weite-d, f};
  }
  // Ziel-Aufstellung auf dem Grat: Reihenfolge der Glocke, links und rechts der Glocke
  const CANYON_GLOCKE=[640,16];
  // Die Glocke steht auf dem Grat des letzten Gebiets (lange Route) bzw. der einen Wand (kurz).
  const canyonGlocke=()=>[CANYON_GLOCKE[0]+(bahnCanyonLang?(CANYON_LANG.N-1)*CANYON_LANG.IX:0),CANYON_GLOCKE[1]];
  function canyonSicht(K,uz){
    const B=canyonBildOrt(K), s=B.s, ux=B.ux, uy=B.uy;
    // Weglaenge in Bildpixeln fuer den Ruck-Takt (der Motor zaehlt in Mockup-Pixeln)
    const ab=canyonBildCache.get(s), bildD=K.d*(Math.hypot(ab[1][0]-ab[0][0],ab[1][1]-ab[0][1])/Math.max(1,s.len));
    const o={x:B.x,y:B.y,bx:B.x,by:B.y,rot:0,bild:"north",fr:-1,spiegel:false,hang:false,dy:0,hy:B.y-24,marke:null,mf:null};
    const id=K.u.id, w=Math.sin(uz*9+id);
    if(K.zustand==="ziel"){
      const k=(K.rang||1)-1, seite=k%2?1:-1, platz=Math.floor(k/2)+1;
      const GL=canyonGlocke(); o.x=GL[0]+seite*(18+platz*17); o.y=GL[1]+(seite<0?Math.min(14,platz*2.5):Math.min(10,platz*1.5));
      o.bild="south"; o.dy=-Math.abs(Math.sin(uz*6+id))*4; o.hy=o.y-24; return o;
    }
    if(K.zustand==="rutsch"||K.zustand==="sturz"){
      const lang=K.zustand==="sturz"?CANYON_P.sturzPause:CANYON_P.lippePause;
      const fall=Math.max(0,Math.min(1,(lang-K.pause)/Math.max(.1,lang)*1.6));
      o.bild="treffer-north"; o.fr=Math.min(8,Math.floor(fall*10)); o.y+=18+Math.min(22,fall*80)+Math.sin(uz*5)*3;
      o.x+=Math.sin(uz*3+id)*5; o.rot=Math.sin(uz*3+id)*.25; o.hy=o.y-22; return o;
    }
    if(K.zustand==="rangelt"){
      const gegner=K.gegner?canyonBildOrt(K.gegner):null, gx=gegner?(gegner.x>B.x?1:-1):1, st=Math.sin(uz*17+id);
      o.bild=st>0?"walk-north":"treffer-north"; o.fr=Math.floor(uz*12)%8; o.x+=gx*(4+st*4); o.rot=gx*(.16+st*.12);
      o.dy=-Math.abs(st)*3; o.hy=o.y-24; o.marke="RANGELT"; o.mf="#ff6058"; return o;
    }
    if(K.zustand==="zieht"){ const zz=Math.sin(uz*11); o.bild="north"; o.dy=zz*2.5; o.rot=zz*.07; o.marke="ZIEHT"; o.mf="#ffe08a"; return o; }
    if(K.zustand==="fehlgriff"){ o.bild="treffer-north"; o.fr=Math.floor((uz*10)%8); o.y+=6; o.x+=w*1.5; o.rot=w*.08; o.hy=o.y-24; return o; }
    if(K.zustand==="rast"){ o.bild="north"; o.dy=Math.sin(uz*3+id)*1.2; o.rot=Math.sin(uz*7+id)*.05; o.marke="RAST"; o.mf="#62d394"; return o; }
    if(K.zustand==="umplan"){ o.bild="east"; o.spiegel=Math.sin(uz*4+id)>0; o.marke="WEG GEWECHSELT"; o.mf="#f0c35a"; return o; }
    let r;
    switch(s.typ){
      case "boden": case "grat":
        o.bild="walk-east"; o.fr=Math.floor(K.schritt/4); o.spiegel=ux<0; o.dy=-1;
        o.rot=Math.atan2(uy,Math.abs(ux))*(ux<0?-1:1)*.5; break;
      case "abstieg":
        // Abseilen (lange Route): frontal am Seil, langsam pendelnd, Fuesse stossen sich von der Wand ab
        o.bild="south"; o.rot=Math.sin(uz*3.2+id)*.07; o.dy=Math.abs(Math.sin(uz*5+id))*2-3; o.hang=true; o.hy=o.y-30; return o;
      case "bruecke": {
        o.bild="walk-east"; o.fr=Math.floor(K.schritt/5);
        o.y+=Math.sin(B.f*Math.PI)*8-2; o.dy=Math.sin(uz*8+id)*1.5;
        o.rot=K.zustand==="wackel"?Math.sin(uz*14)*.22:Math.sin(uz*5+id)*.05;
        if(K.zustand==="wackel"){ o.x+=Math.sin(uz*14)*3; o.marke="WANKT"; o.mf="#ff9f43"; }
        break; }
      case "wand": case "leiter":
        r=canyonRuck(bildD,12,.42); o.x+=ux*r.v+((r.n%2)?3:-3)*(1-r.f*.5); o.y+=uy*r.v;
        o.rot=((r.n%2)?1:-1)*(.10-.06*r.f); o.bild="walk-north"; o.fr=r.n*4+Math.floor(r.f*3); o.griff=r.f>0&&r.f<.35; break;
      case "kamin":
        r=canyonRuck(bildD,10,.38); o.y+=uy*r.v; o.x+=ux*r.v+((r.n%2)?5:-5); o.bild="east"; o.spiegel=!!(r.n%2); o.rot=((r.n%2)?-1:1)*.20; break;
      case "band":
        r=canyonRuck(bildD,8,.3); o.x+=ux*r.v; o.rot=.06+.05*Math.sin(r.f*Math.PI); o.dy=-Math.sin(r.f*Math.PI)*2; o.bild="walk-north"; o.fr=r.n*2;
        if(K.aussen){ o.y+=20; o.hang=true; o.rot=Math.sin(uz*6+id)*.22; o.griff=r.f>0&&r.f<.3; o.hy=o.y-40; o.marke="AUSSEN"; o.mf="#f0c35a"; return o; }
        if(K.wartet){ o.bild="north"; o.rot=0; if(K.warteLauf>.5){ o.marke="WARTET"; o.mf="#9aa7ba"; } }
        break;
      case "block":
        r=canyonRuck(bildD,9,.4); o.x+=ux*r.v; o.y+=uy*r.v; o.rot=Math.atan2(uy,ux)*.45+((r.n%2)?.07:-.07); o.bild="walk-north"; o.fr=r.n*4; break;
      case "dach":
        r=canyonRuck(bildD,13,.45); o.x+=ux*r.v; o.y+=uy*r.v+40; o.hang=true;
        o.rot=.32*Math.sin(uz*4.2+id)+(r.f>0?-.25*(1-r.f):0); o.bild="north"; o.griff=r.f>0&&r.f<.3; o.hy=o.y-40; return o;
      case "lippe": {
        r=canyonRuck(bildD,9,.5); const ges=Math.max(0,Math.min(1,((s.lip0||0)+K.d)/Math.max(1,s.lipG||s.len)));
        o.x+=ux*r.v-8*(1-ges); o.y+=uy*r.v+26*(1-ges); o.rot=-.75*(1-ges)+w*.04*(K.res<.3?2:1);
        o.bild="walk-north"; o.fr=r.n*4; o.griff=r.f>0&&r.f<.3; o.hy=o.y-30; return o; }
    }
    if(!o.marke&&K.schiebt>0){ o.marke="SCHIEBT"; o.mf="#ffe08a"; }
    else if(!o.marke&&K.schub>0){ o.marke="▲ HILFE"; o.mf="#ffe08a"; }
    o.hy=o.y-24+o.dy; return o;
  }
  function canyonPoseBild(z,bild){
    const fig=z.fig;
    if(bild.indexOf("-")>0){
      const [art,dir]=bild.split("-"); const def=fig.a&&fig.a[art]&&fig.a[art][dir];
      if(def){ const e=z.bilder.get(def[0]+"-"+dir+".png"); if(e&&e.im&&e.mass)return {e,n:def[1]}; }
      bild=dir;
    }
    const e=z.bilder.get(bild+".png")||z.bilder.get("south.png");
    return (e&&e.im&&e.mass)?{e,n:1}:null;
  }
  let canyonSchattenLw=null;
  const CANYON_FIGUR_HOCH=46;   // Figurenhoehe in Wandpixeln (Wand 1-fach, s. PR #1632)
  function canyonFigur(K,p,A,uz){
    const u=K.u, z=pixelFigurBereit(u.n);
    ctx.save();
    ctx.translate(p.x,p.y+p.dy);
    if(p.hang){ ctx.translate(0,-40); ctx.rotate(p.rot); ctx.translate(0,40); } else ctx.rotate(p.rot);
    if(p.spiegel)ctx.scale(-1,1);
    const pb=z?canyonPoseBild(z,p.bild):null;
    if(pb){
      const grund=pixelGrundBild(z), m=pb.e.mass, s=CANYON_FIGUR_HOCH/Math.max(1,(grund&&grund.mass?grund.mass.hoehe:m.hoehe));
      const f=pb.n>1?(((p.fr<0?0:p.fr)%pb.n)+pb.n)%pb.n:0;
      // Schlagschatten der eigenen Pose auf der Wand (Mockup 2.2: die Figur haengt VOR der Wand)
      try{
        if(!canyonSchattenLw){ canyonSchattenLw=document.createElement("canvas"); canyonSchattenLw.width=160; canyonSchattenLw.height=160; }
        const sl=canyonSchattenLw, sx=sl.getContext("2d");
        sx.clearRect(0,0,160,160); sx.globalCompositeOperation="source-over"; sx.imageSmoothingEnabled=false;
        sx.drawImage(pb.e.im,f*m.fw,0,m.fw,m.fh,0,0,m.fw,m.fh);
        sx.globalCompositeOperation="source-in"; sx.fillStyle="#1a0a12"; sx.fillRect(0,0,160,160);
        ctx.globalAlpha=.32; ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sl,0,0,m.fw,m.fh,-m.mitteX*s+(p.spiegel?-4:4),-m.unten*s+6,m.fw*s,m.fh*s);
        ctx.globalAlpha=1;
      }catch(e){ ctx.globalAlpha=1; }
      ctx.imageSmoothingEnabled=false;
      try{ ctx.drawImage(pb.e.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*s,-m.unten*s,m.fw*s,m.fh*s); }catch(e){}
    } else {
      // Spieler ohne PixelLab-Satz: dieselbe Rueckfallfigur wie auf jeder Bahn
      try{ ctx.scale(.62,.62); zeichneSprite(ctx,{n:u.n,id:u.id,vx:0,vy:-4,side:u.seite,hp:1,max:1},0,-24); }catch(e){}
    }
    ctx.restore();
    if(p.griff&&Math.random()<.06)A.fx.push({art:"kreide",x:p.x+(Math.random()-.5)*8,y:p.y-(p.hang?40:36),t:0});
    if(p.griff&&Math.random()<.3)A.teilchen.push({x:p.x+(Math.random()-.5)*12,y:p.y-(p.hang?42:36),vx:(Math.random()-.5)*8,vy:5+Math.random()*8,g:16,t:0,l:.6,r:1.6,a:.7,f:"255,250,240",wachs:1});
    // Marke ueber dem Kopf: Teamfarbe, Puste-Bogen, Weg-Buchstabe, Zustand
    const mx=p.x, my=p.hang?p.y+14:p.y+p.dy-54;
    ctx.fillStyle="rgba(9,12,18,.86)"; ctx.beginPath(); ctx.arc(mx,my,6.2,0,7); ctx.fill();
    ctx.strokeStyle=K.res<.3?"#ff6058":bahnSeitenFarbe(u.seite); ctx.lineWidth=1.9;
    ctx.beginPath(); ctx.arc(mx,my,5.2,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,Math.min(1,K.res))); ctx.stroke();
    ctx.fillStyle=CANYON_WEG_FARBE[K.weg]; setzeFont(ctx,"800 7px 'Barlow Condensed',sans-serif");
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(CANYON_WEG_KUERZEL[K.weg],mx,my+.5);
    if(A.kam.z>1.05||p.marke){
      const name=u.n.length>11?u.n.slice(0,10)+"…":u.n;
      setzeFont(ctx,"700 6.5px 'Barlow Condensed',sans-serif");
      const txt=p.marke?p.marke+" · "+name:name, mw=ctx.measureText(txt).width+7, ly=p.hang?my+10:my-12;
      ctx.fillStyle="rgba(9,12,18,.82)"; ctx.fillRect(mx-mw/2,ly-5,mw,9);
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(mx-mw/2,ly-5,2,9);
      ctx.fillStyle=p.marke?p.mf:"#f4e6c4"; ctx.fillText(txt,mx+1,ly);
    }
    if(K.schiebt>0&&K.partner.length){
      const pk=CANYON.K.get(K.partner[0].id), hx=pk&&canyonBildOrt(pk).x>p.x?1:-1;
      ctx.fillStyle="#ffe08a";
      for(let q=0;q<2;q++){ const ox=mx+hx*(10+q*6+((uz*20)%6)); ctx.beginPath(); ctx.moveTo(ox,my+24); ctx.lineTo(ox-hx*4,my+20); ctx.lineTo(ox-hx*4,my+28); ctx.fill(); }
    }
  }
  const canyonTotaleZ=()=>bahnCanyonLang?Math.min(H/(CANYON_BILD.H+150),W/(canyonWeltB()+260)):H/(CANYON_BILD.H+150);
  function canyonKamZiel(A){
    // KAMERA-MODI (Canyon live, 18.11.): Totale und Folgen vor der Regie (s. canyonKam unten). Reine Anzeige.
    if(canyonKam.modus==="totale")return canyonTotaleZiel();
    if(canyonKam.modus==="folgen"){ const f=canyonFolgenZiel(); if(f)return f; }
    const E=CANYON.ereignisse;
    for(let i=E.length-1;i>=0&&rennT-E[i].t<1.6;i--)if(E[i].gross&&E[i].typ!=="ziel"&&E[i].typ!=="seil"){
      const K=CANYON.K.get(E[i].id); const p=K?canyonBildOrt(K):{x:E[i].x/2,y:E[i].y/2};
      return {x:p.x,y:p.y-22,z:1.75};
    }
    let offen=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(K=>K&&K.ziel==null).sort((a,b)=>canyonAnteil(b)-canyonAnteil(a)).slice(0,4);
    // Lange Route: die Kamera folgt der Spitze, nicht allen vieren quer durch die Gebiete -- nur wer nahe beim Fuehrenden ist, kommt ins Bild
    if(bahnCanyonLang&&offen.length>1){ const p0=canyonBildOrt(offen[0]); offen=offen.filter(K=>{ const p=canyonBildOrt(K); return Math.abs(p.x-p0.x)<=W/1.5&&Math.abs(p.y-p0.y)<=H/1.6; }); }
    if(!offen.length)return {x:canyonGlocke()[0],y:canyonGlocke()[1]+30,z:1.6};
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const K of offen){ const p=canyonBildOrt(K); x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); y0=Math.min(y0,p.y); y1=Math.max(y1,p.y); }
    const zz=Math.max(bahnCanyonLang?1.0:canyonTotaleZ(),Math.min(1.7,Math.min(W/(x1-x0+300),H/(y1-y0+150))));
    return {x:(x0+x1)/2,y:(y0+y1)/2-24,z:zz};
  }
  function canyonFxZeichnen(A,dt){
    A.fx=A.fx.filter(e=>{
      const [n,cw,ch,nb]=CANYON_FX[e.art]; e.t+=dt;
      const fr=Math.floor(e.t*14); if(fr>=nb)return false;
      if(!canyonDa(n))return true;
      const im=canyonBild[n], sp=Math.max(1,Math.floor(im.naturalWidth/cw));
      ctx.drawImage(im,(fr%sp)*cw,Math.floor(fr/sp)*ch,cw,ch,e.x-cw/2,e.y-ch/2,cw,ch);
      return true; });
  }
  // Bild eines Gebiets-Satzes (Canyon/Eisfall/Halle); fehlt es (Halle ohne Wandfuss), nimmt der Canyon-Satz seinen Platz.
  // Wandbilder bestehen aus zwei Kacheln (oben/unten) mit Stoss bei y=300: die Fuge wird gespiegelt ueberblendet (je Zeilenpaar um die Fuge
  // mischen sich die Nachbarzeilen, Gewicht von 0,5 an der Fuge auf 0 nach R Zeilen). Reine Anzeige, Ergebnis je Bild zwischengespeichert.
  const canyonWandGlattCache=new WeakMap();
  function canyonWandGlatt(im){
    if(!im)return im;
    let c=canyonWandGlattCache.get(im); if(c)return c;
    c=im;
    try{
      const w=im.naturalWidth, h=im.naturalHeight, N=300, R=16;
      if(w>0&&h>=N+R&&typeof document!=="undefined"){
        const cv=document.createElement("canvas"); cv.width=w; cv.height=h; const g=cv.getContext("2d"); g.drawImage(im,0,0);
        const dat=g.getImageData(0,0,w,h), d=dat.data, o=new Uint8ClampedArray(d);
        for(let r=0;r<R;r++){
          const t=1-r/R, gew=.5*t*t*(3-2*t), ya=(N-1-r)*w*4, yb=(N+r)*w*4;
          for(let i=0;i<w*4;i++){ o[ya+i]=d[ya+i]+(d[yb+i]-d[ya+i])*gew; o[yb+i]=d[yb+i]+(d[ya+i]-d[yb+i])*gew; }
        }
        dat.data.set(o); g.putImageData(dat,0,0); c=cv;
      }
    }catch(e){ c=im; }
    canyonWandGlattCache.set(im,c); return c;
  }
  const canyonSatzBild=(g,teil)=>{ const n=CANYON_SAETZE[g][teil]; return (n&&canyonDa(n))?canyonBild[n]:null; };
  // Requisit bodenbuendig mittig in Breite w (Hoehe im Seitenverhaeltnis) zeichnen
  const canyonProp=(im,cx,unten,w)=>{ if(!im||!im.naturalWidth)return; const h=im.naturalHeight*w/im.naturalWidth; ctx.drawImage(im,cx-w/2,unten-h,w,h); };
  // Gebiets-Anzeige des Fuehrenden fuer die Phase im HUD
  const canyonGebietVon=(K)=>{ const q=K.pfad[Math.min(K.si,K.pfad.length-1)]; return q&&q.gs?q.gs:0; };
  // Uebergaenge der langen Route zeichnen: Seilbruecke oben ueber die Luecke, Strickleiter links am naechsten Gebiet
  function canyonUebergaengeZeichnen(){
    for(let g=1;g<CANYON_LANG.N;g++){
      const x0=(g-1)*CANYON_LANG.IX+652, y0=16, x1=g*CANYON_LANG.IX+100, y1=36;
      const br=canyonSatzBild(g,"bruecke"), len=Math.hypot(x1-x0,y1-y0), n=Math.max(1,Math.round(len/(br?br.naturalWidth:160))), w=len/n, h=br?br.naturalHeight*w/br.naturalWidth:24;
      ctx.save(); ctx.translate(x0,y0+4); ctx.rotate(Math.atan2(y1-y0,x1-x0));
      for(let i=0;i<n;i++){ if(br)ctx.drawImage(br,i*w,-h*.4,w,h); else { ctx.fillStyle="#6b4a2b"; ctx.fillRect(i*w,0,w,4); } }
      ctx.restore();
      const le=canyonSatzBild(g,"leiter"), lx=x1, top=y1+6, bot=CANYON_BILD.FUSS-4;
      ctx.strokeStyle="rgba(40,24,18,.55)"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(lx-11,top); ctx.lineTo(lx-11,bot); ctx.moveTo(lx+11,top); ctx.lineTo(lx+11,bot); ctx.stroke();
      if(le){ const lh=le.naturalHeight*(30/le.naturalWidth), m=Math.max(1,Math.round((bot-top)/lh)), eh=(bot-top)/m; for(let i=0;i<m;i++)ctx.drawImage(le,lx-15,top+i*eh,30,eh+1); }
    }
  }
  function zeichneCanyon(){
    if(!CANYON){ zeichneSpurt(); return; }
    canyonBilderLaden();
    const A=canyonAnzeigeFuer(), WB=canyonWeltB(), WH=CANYON_BILD.H, BAND=CANYON_BILD.BAND, FUSS=CANYON_BILD.FUSS, LANG=bahnCanyonLang, NG=LANG?CANYON_LANG.N:1, IX=CANYON_LANG.IX;
    const uz=rennT*zeitFaktor();
    const dt=A.letzteUz==null?0:Math.max(0,Math.min(.1,uz-A.letzteUz)); A.letzteUz=uz;
    const roh=A.letzteUzRoh==null?1e9:uz-A.letzteUzRoh; A.letzteUzRoh=uz;
    // Kamera (Regie: folgt den vorderen vier, haelt grosse Momente kurz; nach einem Sprung sofort dort)
    // Bei angehaltener Uhr (Pause, Rennende) zieht die Kamera nach Wandzeit nach -- sonst stuende ein Wechsel auf
    // Totale/Folgen in der Pause still (Canyon live, 18.11.). Reine Anzeige.
    const wandJetzt=wandMs(), wandDt=A.letzteWandMs==null?0:Math.max(0,Math.min(.2,(wandJetzt-A.letzteWandMs)/1000)); A.letzteWandMs=wandJetzt;
    const ziel=canyonKamZiel(A), k=roh>1.5||roh<0?1:(roh>0?1-Math.exp(-roh*2.4):(rennT<=0?1:1-Math.exp(-wandDt*3)));
    A.kam.x+=(ziel.x-A.kam.x)*k; A.kam.y+=(ziel.y-A.kam.y)*k; A.kam.z+=(ziel.z-A.kam.z)*k;
    const hw=W/2/A.kam.z, hh=H/2/A.kam.z;
    A.kam.x=hw*2>=WB+260?WB/2:Math.max(hw-130,Math.min(WB+130-hw,A.kam.x));
    A.kam.y=Math.max(-90+hh,Math.min(660-hh,A.kam.y));
    while(A.gelesen<CANYON.ereignisse.length){
      const e=CANYON.ereignisse[A.gelesen++], K=CANYON.K.get(e.id), p=K?canyonBildOrt(K):{x:e.x/2,y:e.y/2};
      if(e.typ==="rangel"){ A.wackelBis=uz+0.45; for(let i=0;i<12;i++)A.teilchen.push({x:p.x+(Math.random()-.5)*16,y:p.y-4,vx:(Math.random()-.5)*40,vy:-8-Math.random()*16,g:50,t:0,l:.8,r:2.4,a:.6,f:"190,140,90",wachs:1}); }
      if(e.typ==="rutsch"||e.typ==="sturz"||e.typ==="fehlgriff")A.fx.push({art:"stein",x:p.x,y:p.y+10,t:0});
      if(e.typ==="ziel"){ A.glocke.schwung=1; A.glocke.t=uz; A.wellen.push({r:8,a:.9}); A.fx.push({art:"glocke",x:canyonGlocke()[0],y:canyonGlocke()[1]-26,t:0}); }
    }
    const z=A.kam.z;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    // E0 Himmel
    const hg=ctx.createLinearGradient(0,0,0,H);
    hg.addColorStop(0,"#3f6fb4"); hg.addColorStop(.45,"#8fb4d9"); hg.addColorStop(.75,"#f1c9a0"); hg.addColorStop(1,"#e7a274");
    ctx.fillStyle=hg; ctx.fillRect(0,0,W,H);
    // E1 Fernpanorama ueber die ganze Breite, weich gezogen, Parallax 0,08
    // Gebiet der Kamera (lange Route: weiche Ueberblendung zwischen den Gebieten, sonst immer der Canyon)
    const gKam=LANG?Math.max(0,Math.min(NG-1,(A.kam.x-396)/IX)):0, gA=Math.floor(gKam), gT=gKam-gA;
    const gSaetze=LANG?(gT>0.02&&gA+1<NG?[[gA,1-gT*.0],[gA+1,gT]]:[[gA+(gT>.5?1:0),1]]):[[0,1]];
    if(canyonDa("panorama")){
      ctx.imageSmoothingEnabled=true; const pw=Math.max(W*1.2,400*z*2.2), ph=pw*224/400;
      for(const [gi,al] of gSaetze){ const pim=canyonSatzBild(gi,"pano")||canyonBild.panorama; ctx.globalAlpha=al;
        ctx.drawImage(pim,W/2-pw/2-(A.kam.x-WB/2)*.08*z,H*.42-ph/2-(A.kam.y-300)*.06*z,pw,ph); }
      ctx.globalAlpha=1; ctx.imageSmoothingEnabled=false;
    }
    const dg=ctx.createLinearGradient(0,H*.35,0,H); dg.addColorStop(0,"rgba(255,214,170,0)"); dg.addColorStop(1,"rgba(255,206,160,.5)");
    ctx.fillStyle=dg; ctx.fillRect(0,0,W,H);
    // E3 zweite Felsreihe (reihe_e3, 792 x 300), Parallax 0,45, links und rechts weitergefuehrt
    if(canyonDa("reihe_e3")){
      const RB=CANYON_BILD.B, fz=z*.8, fx=W/2-(A.kam.x-WB/2)*.45*z, fy=H/2+(-60-A.kam.y)*z*.9;
      ctx.imageSmoothingEnabled=true;
      for(const [gi,al] of gSaetze){ const rim=canyonSatzBild(gi,"reihe")||canyonBild.reihe_e3; ctx.globalAlpha=.9*al;
        for(const i of (LANG?[-3,-2,-1,0,1,2,3]:[-1,0,1])){ ctx.save(); ctx.translate(fx+i*RB*fz,fy); if(i%2!==0)ctx.scale(-1,1); ctx.drawImage(rim,-RB*fz/2,0,RB*fz,300*fz); ctx.restore(); } }
      ctx.globalAlpha=1; ctx.imageSmoothingEnabled=false;
    }
    // Welt (Wandpixel)
    const wk=uz<A.wackelBis?3:0;
    ctx.save();
    ctx.translate(W/2-A.kam.x*z+Math.sin(uz*61)*wk,H/2-A.kam.y*z+Math.cos(uz*53)*wk); ctx.scale(z,z);
    const bg=ctx.createLinearGradient(0,FUSS-4,0,FUSS+160); bg.addColorStop(0,"#b8672f"); bg.addColorStop(.25,"#8f4a24"); bg.addColorStop(1,"#3d1c14");
    ctx.fillStyle=bg; ctx.fillRect(-900,FUSS-2,WB+1800,300);
    for(let g=0;g<NG;g++){ const wim=canyonWandGlatt(canyonWandGlatt(canyonSatzBild(g,"wand")||(canyonDa("wand")?canyonBild.wand:null))), ox=g*IX;
      if(wim)ctx.drawImage(wim,ox,0,CANYON_BILD.B,WH);
      else { ctx.fillStyle="#a8643a"; ctx.fillRect(ox,20,CANYON_BILD.B,WH-20); }
      const fim=canyonSatzBild(g,"fuss")||(g===0?null:null);
      if(g===0){ if(canyonDa("wandfuss")){ ctx.drawImage(canyonBild.wandfuss,150,FUSS-50,400,57); ctx.drawImage(canyonBild.wandfuss,420,FUSS-44,400,57); } }
      else if(fim){ ctx.drawImage(fim,ox+150,FUSS-50,400,57); ctx.drawImage(fim,ox+420,FUSS-44,400,57); }
    }
    // FUGE zwischen den Waenden (lange Route): die Randstreifen beider Waende, gestreckt und nach innen abgedunkelt -- kein Panorama-Kasten in der Luecke
    for(let g=1;g<NG;g++){
      const lw=canyonWandGlatt(canyonSatzBild(g-1,"wand")||(canyonDa("wand")?canyonBild.wand:null)), rw=canyonWandGlatt(canyonSatzBild(g,"wand")||(canyonDa("wand")?canyonBild.wand:null));
      const gx=(g-1)*IX+CANYON_BILD.B, gb=IX-CANYON_BILD.B;
      if(lw)ctx.drawImage(lw,CANYON_BILD.B-40,0,40,WH,gx,0,gb/2+1,WH);
      if(rw)ctx.drawImage(rw,0,0,40,WH,gx+gb/2,0,gb/2,WH);
      const fg=ctx.createLinearGradient(gx,0,gx+gb,0); fg.addColorStop(0,"rgba(18,10,16,.15)"); fg.addColorStop(.5,"rgba(18,10,16,.72)"); fg.addColorStop(1,"rgba(18,10,16,.15)");
      ctx.fillStyle=fg; ctx.fillRect(gx,0,gb,WH);
    }
    // Weltenden (lange Route): Randstreifen der ersten und letzten Wand nach aussen gezogen und abgedunkelt
    if(LANG){
      const w0=canyonWandGlatt(canyonSatzBild(0,"wand")||(canyonDa("wand")?canyonBild.wand:null)), w1=canyonWandGlatt(canyonSatzBild(NG-1,"wand")||(canyonDa("wand")?canyonBild.wand:null));
      const e1=(NG-1)*IX+CANYON_BILD.B;
      if(w0){ ctx.drawImage(w0,0,0,40,WH,-160,0,160,WH); const g0=ctx.createLinearGradient(-160,0,0,0); g0.addColorStop(0,"rgba(18,10,16,.85)"); g0.addColorStop(1,"rgba(18,10,16,.1)"); ctx.fillStyle=g0; ctx.fillRect(-160,0,160,WH); }
      if(w1){ ctx.drawImage(w1,CANYON_BILD.B-40,0,40,WH,e1,0,160,WH); const g1=ctx.createLinearGradient(e1,0,e1+160,0); g1.addColorStop(0,"rgba(18,10,16,.1)"); g1.addColorStop(1,"rgba(18,10,16,.85)"); ctx.fillStyle=g1; ctx.fillRect(e1,0,160,WH); }
    }
    // Griffe: je Kletterer-Linie in der Farbe seines Weges (Einstiegswand), dazu Kraft-, Technik- und Ausdauerweg
    const griffLinie=(ax,ay,bx,by,n,blatt,saat)=>{ if(!canyonDa(blatt))return; let a=saat;
      for(let i=0;i<n;i++){ a=(Math.imul(a,1664525)+1013904223)>>>0; const q=(i+.5)/n, c=a%8;
        ctx.drawImage(canyonBild[blatt],(c%4)*32,Math.floor(c/4)*32,32,32,ax+(bx-ax)*q-6+((a>>>8)%7)-3,ay+(by-ay)*q-6,12,12); } };
    const alle=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(Boolean);
    for(let g=0;g<NG;g++){ const ox=g*IX, gr=CANYON_SAETZE[g].griffe, gl=(a,b,c,d,n,k,sa)=>griffLinie(a+ox,b,c+ox,d,n,gr[k]||CANYON_WEG_GRIFFE[k],sa+g*31);
      if(g===0){ for(const K of alle)if(!K.kamin)griffLinie(canyonBandX(K.sx),FUSS-14,canyonBandX(K.sx),BAND+10,6,CANYON_WEG_GRIFFE[K.wegStart],K.u.id*977+13); }
      gl(620,290,620,212,3,"kraft",5); gl(612,198,512,190,5,"kraft",7);
      gl(484,170,500,80,4,"kraft",9); gl(770,290,770,212,3,"ausdauer",11);
      gl(302,290,304,186,4,"technik",3);
      if(g>0)for(const K of alle){ const wg=K.weg; if(wg==="technik"&&CANYON_P.kaminStart)continue; const lx=canyonBandX(canyonLaneSx(K,false)); griffLinie(lx+ox,FUSS-14,lx+ox,BAND+10,6,gr[wg]||CANYON_WEG_GRIFFE[wg],K.u.id*977+13+g*57); }
    }
    // Requisiten hinter den Figuren
    if(canyonDa("canyon_kiefer"))ctx.drawImage(canyonBild.canyon_kiefer,8,BAND-73,48,75);
    if(canyonDa("canyon_rastpodest_schraeg")){ const rx=canyonBandX(470); ctx.drawImage(canyonBild.canyon_rastpodest_schraeg,rx-30,BAND-40,60,43); }
    if(canyonDa("canyon_wegweiser"))ctx.drawImage(canyonBild.canyon_wegweiser,410,BAND-34,84,36);
    if(canyonDa("canyon_strickleiter"))ctx.drawImage(canyonBild.canyon_strickleiter,753,64,35,120);
    if(canyonDa("canyon_startbogen"))ctx.drawImage(canyonBild.canyon_startbogen,canyonBandX(555)-63,FUSS-80,126,80);
    for(let g=1;g<NG;g++){ const ox=g*IX;   // Gebiete 2 und 3: dieselben Stellen, eigene Requisiten
      canyonProp(canyonSatzBild(g,"baum"),ox+30,BAND+2,36);
      canyonProp(canyonSatzBild(g,"rast"),ox+canyonBandX(470),BAND+3,60);
      canyonProp(canyonSatzBild(g,"wegw"),ox+452,BAND+2,84);
      canyonProp(canyonSatzBild(g,"start"),ox+canyonBandX(555),FUSS,126);
      canyonProp(canyonSatzBild(g,"leiter"),ox+770,184,32);
    }
    if(aDa("climbing_kreidebeutel"))ctx.drawImage(aBild.climbing_kreidebeutel,636,BAND-21,16,21);
    if(aDa("climbing_seilsack")){ ctx.drawImage(aBild.climbing_seilsack,120,FUSS-26,30,26); ctx.drawImage(aBild.climbing_seilsack,330,FUSS-26,30,26); }
    // Routen dezent in ihrer Farbe, Ueberholbuchten gold
    ctx.lineWidth=1.6; ctx.lineCap="round"; ctx.setLineDash([2,6]); ctx.globalAlpha=.5;
    const wegLinie=(farbe,pkt)=>{ ctx.strokeStyle=farbe; ctx.beginPath(); pkt.forEach((q,i)=>{ const b=canyonBildPunkt(q[0],q[1]); i?ctx.lineTo(b[0],b[1]-10):ctx.moveTo(b[0],b[1]-10); }); ctx.stroke(); };
    for(let g=0;g<NG;g++){ const dx=g*CANYON_LANG.DX, sh=(L)=>L.map(q=>[q[0]+dx,q[1]]);
    wegLinie(CANYON_WEG_FARBE.kraft,sh([[915,352],[1180,352],[1180,228],[1014,206],[998,150],[1040,84],[1075,60],[1200,46],[1328,14]]));
    wegLinie(CANYON_WEG_FARBE.technik,sh([[915,352],[911,205],[915,104],[886,52],[1062,58],[1075,60]]));
    wegLinie(CANYON_WEG_FARBE.ausdauer,sh([[915,352],[1512,352],[1516,186],[1512,64],[1420,34],[1348,14]]));
    wegLinie("#f0c35a",sh([[720,352],[738,296],[808,296],[828,352]])); }
    ctx.setLineDash([]); ctx.globalAlpha=1;
    for(let g=0;g<NG;g++)for(const b of CANYON_P.buchten){ const x0=canyonBandX(b[0])+g*IX, x1=canyonBandX(b[1])+g*IX; ctx.fillStyle="rgba(240,195,90,.25)"; ctx.fillRect(x0,BAND+2,x1-x0,3); }
    if(LANG)canyonUebergaengeZeichnen();
    const sichten=new Map(alle.map(K=>[K,canyonSicht(K,uz)]));
    // Seile: vom Wandfuss ueber jeden passierten Knoten bis zur Huefte (zeichnet den Weg nach)
    ctx.lineWidth=1; ctx.lineJoin="round";
    for(const K of alle){
      const p=sichten.get(K);
      ctx.strokeStyle=K.u.seite===0?"rgba(250,180,90,.38)":(K.u.seite===1?"rgba(110,200,225,.38)":"rgba(200,200,200,.32)");
      // lange Route: das Seil beginnt am Fuss des Gebiets, in dem der Kletterer gerade ist
      let i0=0; if(LANG){ const cg=canyonGebietVon(K); if(cg>0){ const ia=K.pfad.findIndex(q=>q.gs===cg&&q.typ==="abstieg"); i0=K.si>=ia?ia:K.si; } }
      ctx.beginPath(); let [lx,ly]=i0?canyonBildPunkt(K.pfad[i0].ax,K.pfad[i0].ay):canyonBildPunkt(K.sx,CANYON_WELT.BODEN); ctx.moveTo(lx,ly+2);
      for(let i=i0;i<Math.min(K.si,K.pfad.length);i++){ const s=K.pfad[i], b=canyonBildPunkt(s.bx,s.by);
        if(s.typ==="boden"){ ctx.moveTo(b[0],b[1]); lx=b[0]; ly=b[1]; continue; }
        ctx.quadraticCurveTo((lx+b[0])/2,(ly+b[1])/2+Math.min(6,Math.abs(b[0]-lx)*.04),b[0],b[1]-9); lx=b[0]; ly=b[1]-9; }
      ctx.quadraticCurveTo((lx+p.x)/2,(ly+p.hy)/2+4,p.x,p.hy); ctx.stroke();
    }
    // Seilschaft: Seil zwischen benachbarten Partnern, straff und hell beim Ziehen/Schieben
    for(const S of CANYON.S)for(let i=0;i+1<S.m.length;i++){
      const a=CANYON.K.get(S.m[i].id), b=CANYON.K.get(S.m[i+1].id);
      if(!a||!b||(a.ziel!=null&&b.ziel!=null))continue;
      const pa=sichten.get(a), pb=sichten.get(b), hilft=a.zustand==="zieht"||b.zustand==="zieht"||a.schub>0||b.schub>0;
      const dd=Math.hypot(pa.x-pb.x,pa.hy-pb.hy), hang=hilft?1:Math.max(2,20-dd*.2);
      if(LANG&&dd>170)continue;   // lange Route: Partner in verschiedenen Gebieten, kein Seil quer durchs Bild
      ctx.strokeStyle="rgba(12,8,14,.55)"; ctx.lineWidth=hilft?3:2.4;
      ctx.beginPath(); ctx.moveTo(pa.x,pa.hy); ctx.quadraticCurveTo((pa.x+pb.x)/2,(pa.hy+pb.hy)/2+hang,pb.x,pb.hy); ctx.stroke();
      ctx.strokeStyle=hilft?"#ffe08a":bahnSeitenFarbe(S.seite); ctx.lineWidth=hilft?1.8:1.3; ctx.setLineDash(hilft?[]:[4,2]);
      ctx.beginPath(); ctx.moveTo(pa.x,pa.hy); ctx.quadraticCurveTo((pa.x+pb.x)/2,(pa.hy+pb.hy)/2+hang,pb.x,pb.hy); ctx.stroke(); ctx.setLineDash([]);
    }
    if(canyonDa("canyon_seilbruecke"))ctx.drawImage(canyonBild.canyon_seilbruecke,374,40,150,26);
    for(let g=1;g<NG;g++)canyonProp(canyonSatzBild(g,"bruecke"),g*IX+449,66,150);
    // Glocke
    A.glocke.schwung*=Math.exp(-dt*1.6);
    ctx.save(); ctx.translate(canyonGlocke()[0],canyonGlocke()[1]-58); ctx.fillStyle="#3b2216"; ctx.fillRect(-2,6,4,56);
    ctx.rotate(Math.sin((uz-A.glocke.t)*13)*A.glocke.schwung*.5);
    if(canyonDa("canyon_glocke"))ctx.drawImage(canyonBild.canyon_glocke,-17,-4,34,37); else { ctx.fillStyle="#d8a640"; ctx.beginPath(); ctx.arc(0,14,11,Math.PI,0); ctx.fill(); }
    ctx.restore();
    A.wellen=A.wellen.filter(w=>{ w.r+=dt*60; w.a-=dt*.9; if(w.a<=0)return false;
      ctx.strokeStyle="rgba(255,225,130,"+w.a+")"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(canyonGlocke()[0],canyonGlocke()[1]-40,w.r,0,7); ctx.stroke(); return true; });
    // Figuren (von oben nach unten)
    for(const K of [...alle].sort((a,b)=>sichten.get(a).y-sichten.get(b).y))canyonFigur(K,sichten.get(K),A,uz);
    canyonFxZeichnen(A,dt);
    A.teilchen=A.teilchen.filter(q=>{ q.t+=dt; if(q.t>q.l)return false; q.x+=q.vx*dt; q.y+=q.vy*dt; q.vy+=q.g*dt;
      const al=(1-q.t/q.l)*q.a, r=q.r*(q.wachs?1+q.t*2:1); ctx.fillStyle="rgba("+q.f+","+al.toFixed(2)+")";
      ctx.fillRect(Math.round(q.x-r/2),Math.round(q.y-r/2),Math.ceil(r),Math.ceil(r)); return true; });
    ctx.restore();
    // E5 Vordergrund (abgedunkelt, Parallax 1,3), E6 Licht, Vignette
    if(canyonDa("vordergrund")){
      if(!A.vorn){ try{ const im=canyonBild.vordergrund, c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext("2d");
        x.drawImage(im,0,0); x.globalCompositeOperation="source-atop"; x.fillStyle="rgba(24,12,22,.62)"; x.fillRect(0,0,c.width,c.height); A.vorn=c; }catch(e){ A.vorn=null; } }
      if(A.vorn){ ctx.imageSmoothingEnabled=true; const vz=z*1.15, pp=1.3, vw=A.vorn.width*vz, vh=A.vorn.height*vz;
        ctx.drawImage(A.vorn,W/2+(-40-A.kam.x)*z*pp,H/2+(FUSS+40-A.kam.y)*z*pp-vh,vw,vh);
        ctx.save(); ctx.translate(W/2+(WB+40-A.kam.x)*z*pp,H/2+(FUSS+50-A.kam.y)*z*pp-vh); ctx.scale(-1,1); ctx.drawImage(A.vorn,0,0,vw,vh); ctx.restore();
        ctx.imageSmoothingEnabled=false; }
    }
    ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.translate(-(A.kam.x-WB/2)*.2*z,0);
    for(const s of [[-80,200,.10],[170,120,.07],[420,160,.06]]){
      const lg=ctx.createLinearGradient(s[0],0,s[0]+600,H); lg.addColorStop(0,"rgba(255,226,170,"+s[2]*1.6+")"); lg.addColorStop(1,"rgba(255,200,140,0)");
      ctx.fillStyle=lg; ctx.beginPath(); ctx.moveTo(s[0],-20); ctx.lineTo(s[0]+s[1],-20); ctx.lineTo(s[0]+s[1]+650,H+20); ctx.lineTo(s[0]+400,H+20); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const vg=ctx.createRadialGradient(W/2,H*.48,H*.42,W/2,H*.5,H*1.1); vg.addColorStop(0,"rgba(30,10,20,0)"); vg.addColorStop(1,"rgba(22,8,18,.5)");
    ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    zeichneCanyonHud(A,alle,sichten);
    ctx.restore();
  }
  // HUD im Bild (Stil HUD-System 17.11.): Kopf mit "Seilschaften oben" und Wartezaehler, Weg-Legende links,
  // Routen-Inset rechts unten. Kopfleiste, Uhr, Verlauf und Einblender liefert das Arena-HUD wie bei jeder Bahn.
  function zeichneCanyonHud(A,alle,sichten){
    const ob=Math.max(8,hudBandUnten()+6);
    ctx.save(); ctx.textBaseline="middle";
    // Spielerkarten-Spalte (DOM-HUD, Overlay seit #1800) liegt ueber der linken Bildkante: die Weg-Legende rueckt rechts daneben
    // (29.11., sonst steht sie unter den Karten und ihr Text laeuft durch die Zeilen). Rein Anzeige, max. 4x je Sekunde gemessen.
    const jetztL=(typeof performance!=="undefined"?performance.now():0);
    if(!zeichneCanyonHud._t||jetztL-zeichneCanyonHud._t>250){ zeichneCanyonHud._t=jetztL; zeichneCanyonHud._x=10;
      try{ const kl=document.querySelector(".oly-hud-erlebnis .kol.l");
        if(kl&&kl.offsetParent){ const kb=kl.getBoundingClientRect(), cb=cv.getBoundingClientRect();
          if(kb.width>0&&cb.width>0)zeichneCanyonHud._x=Math.max(10,Math.round((kb.right-cb.left)*(W/cb.width))+8); } }catch(e){} }
    const lx=zeichneCanyonHud._x||10, ly=ob;
    ctx.fillStyle="rgba(9,12,18,.78)"; ctx.fillRect(lx,ly,150,74);
    setzeFont(ctx,"700 9px 'Barlow Condensed',sans-serif"); ctx.textAlign="left";
    [["kraft","Kraftweg · Dach + Lippe"],["technik","Technikweg · Spalt + Brücke"],["ausdauer","Ausdauerweg · Flanke + Leiter"]].forEach(([w,t],i)=>{
      ctx.fillStyle=CANYON_WEG_FARBE[w]; ctx.fillRect(lx+7,ly+8+i*13,10,4); ctx.fillStyle="#f4e6c4"; ctx.fillText(t,lx+22,ly+10+i*13); });
    ctx.fillStyle="#9fb3c8"; setzeFont(ctx,"600 8px 'Barlow Condensed',sans-serif");
    ctx.fillText("Tempo-Stellen: Anlauf, Band, Blöcke, Grat",lx+7,ly+52);
    ctx.fillText("Kletter-Stellen: Ausdauer + Wegprofil",lx+7,ly+63);
    const seiten=[...new Set(CANYON.S.map(S=>S.seite))].sort((a,b)=>a-b);
    const txt=seiten.map(s=>CANYON.S.filter(S=>S.seite===s&&S.ziel!=null).length+"/"+CANYON.S.filter(S=>S.seite===s).length);
    const kw=170+seiten.length*34, kx=W/2-kw/2;
    // Mit dem DOM-HUD (HUD_PROFIL.climbing, Canyon live 18.11.) stehen "Seilschaften oben" und der Wartezaehler in
    // der Kopfleiste; der Bildkopf entfaellt dann (sonst doppelt). Ohne HUD (hudSystem(false)) bleibt er.
    const domKopf=(()=>{ try{ return !!hudProfil()&&!!document.getElementById("hudKopf"); }catch(e){ return false; } })();
    if(!domKopf){
    ctx.fillStyle="rgba(9,12,18,.8)"; ctx.fillRect(kx,ob,kw,22);
    setzeFont(ctx,"700 8.5px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#9fb3c8"; ctx.textAlign="left";
    ctx.fillText("SEILSCHAFTEN OBEN",kx+8,ob+11);
    setzeFont(ctx,"800 13px 'Barlow Condensed',sans-serif");
    txt.forEach((t,i)=>{ ctx.fillStyle=bahnSeitenFarbe(seiten[i]); ctx.fillText(t,kx+96+i*34,ob+11.5); });
    const lang=alle.reduce((m,K)=>Math.max(m,K.wartet?K.warteLauf:0),0);
    setzeFont(ctx,"700 8.5px 'Barlow Condensed',sans-serif"); ctx.fillStyle=CANYON.warteJetzt>=3?"#ff9f43":"#9fb3c8"; ctx.textAlign="right";
    ctx.fillText("WARTEN "+CANYON.warteJetzt+(lang>0?" · "+(lang/CANYON_P.tempo*zeitFaktor()).toFixed(1)+" s":""),kx+kw-8,ob+11);
    }
    // Routen-Inset: ganze Wand, drei Wege, Punkt je Kletterer, Bildausschnitt
    const ih=bahnCanyonLang?84:120, iw=ih*canyonWeltB()/CANYON_BILD.H, ix=W-iw-10, iy=H-ih-12, is=ih/CANYON_BILD.H;
    ctx.fillStyle="rgba(9,12,18,.78)"; ctx.fillRect(ix-4,iy-4,iw+8,ih+8);
    ctx.fillStyle="#6f95c4"; ctx.fillRect(ix,iy,iw,ih);
    ctx.imageSmoothingEnabled=true;
    for(let g=0;g<(bahnCanyonLang?CANYON_LANG.N:1);g++){ const wim=canyonWandGlatt(canyonSatzBild(g,"wand")||(canyonDa("wand")?canyonBild.wand:null)); if(wim)ctx.drawImage(wim,ix+g*CANYON_LANG.IX*is,iy,CANYON_BILD.B*is,ih); }
    ctx.fillStyle="rgba(9,12,18,.3)"; ctx.fillRect(ix,iy,iw,ih);
    ctx.lineWidth=1.2;
    const inset=(farbe,pkt)=>{ ctx.strokeStyle=farbe; ctx.beginPath(); pkt.forEach((q,i)=>{ const b=canyonBildPunkt(q[0],q[1]); i?ctx.lineTo(ix+b[0]*is,iy+b[1]*is):ctx.moveTo(ix+b[0]*is,iy+b[1]*is); }); ctx.stroke(); };
    for(let g=0;g<(bahnCanyonLang?CANYON_LANG.N:1);g++){ const dx=g*CANYON_LANG.DX, sh=(L)=>L.map(q=>[q[0]+dx,q[1]]);
    inset(CANYON_WEG_FARBE.kraft,sh([[915,352],[1180,352],[1180,228],[1014,206],[998,150],[1040,84],[1075,60],[1200,46],[1328,14]]));
    inset(CANYON_WEG_FARBE.technik,sh([[915,352],[911,205],[915,104],[886,52],[1062,58],[1075,60]]));
    inset(CANYON_WEG_FARBE.ausdauer,sh([[915,352],[1512,352],[1516,186],[1512,64],[1420,34],[1348,14]])); }
    for(const K of alle){ const p=sichten.get(K); ctx.fillStyle="#0b0e14"; ctx.fillRect(ix+p.x*is-2.5,iy+p.y*is-5,5,5); ctx.fillStyle=bahnSeitenFarbe(K.u.seite); ctx.fillRect(ix+p.x*is-1.5,iy+p.y*is-4,3,3); }
    const hw=W/2/A.kam.z*is, hh=H/2/A.kam.z*is;
    ctx.strokeStyle="rgba(244,230,196,.95)"; ctx.lineWidth=1;
    const rx0=Math.max(ix,ix+A.kam.x*is-hw), rx1=Math.min(ix+iw,ix+A.kam.x*is+hw), ry0=Math.max(iy,iy+A.kam.y*is-hh), ry1=Math.min(iy+ih,iy+A.kam.y*is+hh);
    if(rx1>rx0&&ry1>ry0)ctx.strokeRect(rx0,ry0,rx1-rx0,ry1-ry0);
    ctx.restore();
  }
  // =====================================================================================
  // CANYON: KAMERA-MODI UND HUD-PROFIL (Canyon live, 18.11., docs/design/climbing-canyon-live-18-11.md; Mockup
  // public/mockups/climbing-neu-18-11.html, Konzept docs/design/climbing-neu-18-11.md Abschnitt 5). REINE ANZEIGE:
  // alles hier liest den gebuchten Canyon-Zustand (CANYON, LAEUFER, bahnRangliste(), bahnTeamstand()) und schreibt
  // nur Modulvariablen (Kamera-Modus, Verlaufszeiger). Kein rr(), keine Felder an Laeufer- oder Kletterer-Objekten.
  // Der Fingerabdruck bleibt dadurch unberuehrt (s. scripts/pruefe-wertung-fingerabdruck.mjs).
  // -------------------------------------------------------------------------------------
  // KAMERA: "regie" (folgt den vorderen vier, haelt grosse Momente), "totale" (die ganze Wand), "folgen" (ein
  // Kletterer: Klick auf seine Leiste im Dock, Pfeiltasten, oder der Folgen-Knopf der Spielerkarte).
  const canyonKam={modus:"regie", id:null};
  function canyonKamSetzen(modus,id){
    canyonKam.modus=(modus==="totale"||modus==="folgen")?modus:"regie";
    if(id!==undefined)canyonKam.id=(id==null)?null:Number(id);
    try{ hudBedienSig=""; }catch(e){}
    return {...canyonKam};
  }
  function canyonKamFuehrenderId(){
    if(!CANYON)return null;
    const offen=canyonHudReihe().map(u=>CANYON.K.get(u.id)).filter(K=>K&&K.ziel==null);
    const K=offen[0]||CANYON.K.get((LAEUFER[0]||{}).id);
    return K?K.u.id:null;
  }
  function canyonKamFolgK(){
    if(!CANYON)return null;
    const id=canyonKam.id!=null?canyonKam.id:canyonKamFuehrenderId();
    return id!=null?(CANYON.K.get(id)||null):null;
  }
  function canyonKamWeiter(){
    const n=canyonKam.modus==="regie"?"totale":canyonKam.modus==="totale"?"folgen":"regie";
    let id;
    try{ id=n==="folgen"?(hudKarteId!=null?hudKarteId:canyonKamFuehrenderId()):undefined; }catch(e){ id=undefined; }
    canyonKamSetzen(n,id);
  }
  function canyonKamKarte(id){
    if(id!=null)canyonKamSetzen("folgen",id);
    else if(canyonKam.modus==="folgen")canyonKamSetzen("regie",null);
  }
  function canyonKamText(){
    if(canyonKam.modus==="folgen"){ const K=canyonKamFolgK(); return "Folgt "+(K?K.u.n:"—"); }
    return canyonKam.modus==="totale"?"Totale":"Regie";
  }
  // Totale: die ganze Wand mit Wandfuss und Grat, so gross, wie Breite UND Hoehe es zulassen.
  const canyonTotaleZiel=()=>({x:canyonWeltB()/2, y:CANYON_BILD.H/2-15, z:Math.min(H/(CANYON_BILD.H+150),W/(canyonWeltB()+260))});
  function canyonFolgenZiel(){
    const K=canyonKamFolgK(); if(!K)return null;
    if(K.ziel!=null)return {x:canyonGlocke()[0],y:canyonGlocke()[1]+34,z:1.8};
    const p=canyonBildOrt(K);
    return {x:p.x,y:p.y-24,z:1.9};
  }

  // ---------- HUD-Profil "climbing" (s. HUD_PROFIL.climbing) ----------
  const CANYON_ORT_TXT={boden:"Anlauf",wand:"Wand",kamin:"Kamin",band:"Band",block:"Engstelle",dach:"Dach",lippe:"Lippe",grat:"Grat",bruecke:"Brücke",leiter:"Leiter",abstieg:"Abseilen"};
  const CANYON_ZUSTAND_TXT={rast:"Rast",rutsch:"Im Seil",sturz:"Im Seil",fehlgriff:"Fehlgriff",wackel:"Wankt",rangelt:"Rangelt",zieht:"Zieht",umplan:"Wechselt"};
  const CANYON_PHASE_TXT={boden:"Einstieg",kamin:"Kamin",band:"Quergang am Band",block:"Engstelle",dach:"Überhang · Dach",lippe:"An der Lippe",grat:"Gipfelgrat",bruecke:"Seilbrücke",leiter:"Leiter",abstieg:"Abseilen"};
  const CANYON_WEG_SATZ={
    kraft:"Kraftweg: unter dem Dach hangeln, an der Lippe eine Kraftprobe. Kürzer, zehrt aber am meisten Puste.",
    technik:"Technikweg: im Kamin stemmen (kostet kaum Puste), dann die Seilbrücke – eine Kopfprobe.",
    ausdauer:"Ausdauerweg: Band bis zur Flanke, Leiter, Grat. Am längsten, keine Probe."};
  // Verlauf: Ereignisart -> [Filter, Marke]. "probe" steht nur unter "Alle".
  const CANYON_VERLAUF={rangel:["kampf","Rangeln"],ueberholt:["kampf","Außen"],zieht:["hilfe","Zieht"],schiebt:["hilfe","Schiebt"],
    vorstieg:["hilfe","Vorstieg"],seil:["glocke","Seilsch."],umplan:["weg","Weg"],obenrum:["weg","Obenrum"],ziel:["glocke","Glocke"],
    rutsch:["probe","Rutscht"],sturz:["probe","Sturz"],fehlgriff:["probe","Fehlgriff"],wackel:["probe","Wankt"],lippe:["probe","Lippe"],rast:["probe","Rast"]};
  const canyonUhrText=(sek)=>{ const t=Math.max(0,sek); return Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0"); };
  function canyonHudReihe(){ try{ return bahnRangliste().reihe; }catch(e){ return LAEUFER.slice(); } }
  function canyonHudZahl(v){ return String(Math.round((+v||0)*10)/10).replace(".",","); }
  function canyonHudPhase(){
    if(!CANYON)return "";
    if(done)return "Alle oben";
    if(rennT<=0)return "Auf die Plätze";
    const f=canyonHudReihe().map(u=>CANYON.K.get(u.id)).find(K=>K&&K.ziel==null);
    if(!f)return "Glocke";
    const s=f.pfad[Math.min(f.si,f.pfad.length-1)];
    // lange Route: das Gebiet des Fuehrenden steht vorn ("Eisfall · Kamin"), auf den Uebergaengen "Zum Eisfall"
    const ueb=s.ueb&&(s.typ==="bruecke"||s.typ==="abstieg");
    const gp=bahnCanyonLang?(ueb?"Zum "+CANYON_GEBIET_NAME[s.gs||0]:CANYON_GEBIET_NAME[s.gs||0]+" · "):"";
    if(ueb)return gp+" · "+(CANYON_PHASE_TXT[s.typ]||"");
    if(s.typ==="wand")return gp+(f.si<2||(s.gs&&f.pfad[f.si-1]&&f.pfad[f.si-1].typ==="boden")?"Einstiegswand":"Ausstieg");
    return gp+(CANYON_PHASE_TXT[s.typ]||"Wand");
  }
  // Dieselbe Zeichenkette wie #clock (updateHudBahn), dazu die Phase im Periodenfeld.
  function canyonHudUhr(){ return {per:canyonHudPhase(), uhr:canyonUhrText(rennT*zeitFaktor())}; }
  function canyonHudWarten(){
    if(!CANYON||done)return null;
    const lang=LAEUFER.reduce((m,u)=>{ const K=CANYON.K.get(u.id); return Math.max(m,K&&K.wartet?K.warteLauf:0); },0);
    return {txt:"WARTEN "+CANYON.warteJetzt+(lang>0?" · "+(lang/CANYON_P.tempo*zeitFaktor()).toFixed(1).replace(".",",")+" s":""),eng:CANYON.warteJetzt>=3};
  }
  function canyonHudOrt(K){
    if(K.ziel!=null)return "Oben";
    if(K.pause>0&&CANYON_ZUSTAND_TXT[K.zustand])return CANYON_ZUSTAND_TXT[K.zustand];
    if(K.zustand==="rangelt"||K.zustand==="zieht")return CANYON_ZUSTAND_TXT[K.zustand];
    if(K.aussen)return "Außen";
    if(K.wartet)return "Wartet";
    const s=K.pfad[Math.min(K.si,K.pfad.length-1)];
    return CANYON_ORT_TXT[s.typ]||"Wand";
  }
  function canyonHudKern(K){ return K.ziel!=null?bahnZeitText(bahnZeitAnzeige(K.u)):Math.round(canyonAnteil(K)*100)+" %"; }
  function canyonHudSub(){
    if(!CANYON)return "";
    const u=canyonHudReihe()[0], K=u&&CANYON.K.get(u.id);
    return (done?"Endstand":rennT>0?"live":"bereit")+" · Punkte nach Rang"+(K&&rennT>0?" · vorn "+u.n+" "+canyonHudKern(K):"");
  }
  function canyonHudOben(s){
    if(!CANYON)return null;
    const SS=CANYON.S.filter(S=>S.seite===s);
    return {txt:"OBEN "+SS.filter(S=>S.ziel!=null).length+"/"+SS.length,
      titel:"Seilschaften oben: beide Partner haben geläutet (Anzeige; gewertet wird jeder Kletterer nach Rang)"};
  }
  function canyonHudMomentum(){
    const pk=[0,0], n=[0,0];
    if(CANYON)for(const u of LAEUFER){ const K=CANYON.K.get(u.id); if(!K||(u.seite!==0&&u.seite!==1))continue; pk[u.seite]+=canyonAnteil(K); n[u.seite]++; }
    const m=[n[0]?pk[0]/n[0]:0, n[1]?pk[1]/n[1]:0];
    return {pk:[Math.round(m[0]*100),Math.round(m[1]*100)], anteil:Math.max(-1,Math.min(1,(m[0]-m[1])*3)), fenster:0};
  }
  function canyonHudEinblenderWer(o){
    if(!CANYON)return null;
    const E=CANYON.ereignisse;
    for(let i=E.length-1;i>=0&&i>=E.length-10;i--){
      const e=E[i];
      if(e.gross&&e.seite===o.seite&&(!o.titel||e.gross===o.titel)){ const K=CANYON.K.get(e.id); return K?K.u:null; }
    }
    return null;
  }
  function canyonHudEinblenderStat(u,o){
    const K=CANYON&&CANYON.K.get(u.id); if(!K)return "";
    return CANYON_WEG_NAME[K.weg]+" · Puste "+Math.round(Math.max(0,Math.min(1,K.res))*100)+" %"+(o&&o.txt?" · "+o.txt:"");
  }
  let canyonHudRef=null, canyonHudGesehen=0;
  function canyonHudVerlauf(){
    if(!CANYON)return;
    const E=CANYON.ereignisse;
    if(canyonHudRef!==CANYON||E.length<canyonHudGesehen){
      canyonHudRef=CANYON; canyonHudGesehen=0; hudVerlauf.length=0; hudVerlaufSig="";
      hudZuegeRef=null;   // der naechste Feldspiel-Verlauf beginnt sauber
    }
    for(;canyonHudGesehen<E.length;canyonHudGesehen++){
      const e=E[canyonHudGesehen], art=CANYON_VERLAUF[e.typ]; if(!art)continue;
      const K=CANYON.K.get(e.id), t=e.t*zeitFaktor();
      hudVerlauf.push({i:canyonHudGesehen, art:e.typ, kat:art[0], seite:e.seite, text:e.text, uhr:canyonUhrText(t), uhrSek:t,
        label:art[1], gross:!!e.gross, momSeite:null, momGew:0,
        zeigeStand:e.typ==="ziel", stand:e.typ==="ziel"&&K?"#"+(K.rang||"")+" · "+bahnZeitText(bahnSpanneAnzeige(K.ziel)):""});
    }
    while(hudVerlauf.length>200)hudVerlauf.shift();
  }
  function hudVerlaufSektionHtml(p){
    return "<section class=\"hud-verlauf\"><h3><span>Verlauf</span><span class=\"hud-filter\" role=\"group\" aria-label=\"Ereignisfilter\">"
      +p.verlaufFilter.map(([id,txt])=>"<button type=\"button\" data-hud-filter=\""+id+"\" aria-pressed=\""+(id===hudVerlaufFilter)+"\">"+lsEsc(txt)+"</button>").join("")
      +"</span></h3><ol class=\"hud-vliste\" data-hf=\"vliste\" aria-live=\"off\"></ol></section>";
  }
  function canyonHudDockSkelett(p){
    const leiste=(u)=>{
      const K=CANYON.K.get(u.id), id=lsEsc(u.id);
      return "<button type=\"button\" class=\"hud-leiste hud-cleiste "+(u.seite===0?"h":"a")+"\" data-hud-spieler=\""+id+"\" data-hf=\"l"+id+"\" "
        +"aria-label=\""+lsEsc(u.n)+": Spielerkarte öffnen, Kamera folgt\">"
        +"<i class=\"hud-crang t\" data-hf=\"r"+id+"\">–</i>"+hudPortraitHtml(u.n)
        +"<span class=\"hud-lkopf\"><b class=\"hud-lname\">"+lsEsc(u.n)+"</b>"
        +"<span class=\"hud-czeile\"><span class=\"hud-cweg\" data-hf=\"g"+id+"\" title=\"Weg\">"+(K?CANYON_WEG_KUERZEL[K.weg]:"")+"</span>"
        +"<span class=\"hud-cort\" data-hf=\"o"+id+"\">Anlauf</span><b class=\"hud-ckern t\" data-hf=\"k"+id+"\">0 %</b></span></span>"
        +"<span class=\"hud-cpuste\" title=\"Puste (Reserve)\"><i data-hf=\"p"+id+"\"></i></span></button>";
    };
    const block=(s)=>"<section class=\"hud-strip "+(s===0?"h":"a")+"\"><h3><b>"+lsEsc(hudSeitenName(s))+"</b><span>"
      +(s===0?"Heim":"Gast")+" · Seilschaften</span></h3><div class=\"hud-seile\">"
      +CANYON.S.filter(S=>S.seite===s).map(S=>{
        const k="S"+S.seite+"-"+S.nr;
        return "<div class=\"hud-seil\" data-hf=\""+k+"\"><div class=\"hud-seilkopf\"><b>Seilschaft "+S.nr+"</b>"
          +"<span class=\"hud-sweg\" data-hf=\""+k+"w\"></span><span class=\"hud-shilfe\" data-hf=\""+k+"h\"></span>"
          +"<span class=\"hud-szeit t\" data-hf=\""+k+"z\"></span></div><div class=\"hud-seilpaar\">"+S.m.map(leiste).join("")+"</div></div>";
      }).join("")+"</div></section>";
    return block(0)+hudVerlaufSektionHtml(p)+block(1);
  }
  function canyonHudDock(p,dock){
    if(!CANYON)return;
    if(!dock.classList.contains("hud-dock-canyon"))dock.classList.add("hud-dock-canyon");
    const sig="climbing|"+CANYON.S.map(S=>S.seite+":"+S.nr+":"+S.m.map(u=>u.id).join(".")).join(",")+"|"+hudSeitenName(0)+"|"+hudSeitenName(1);
    if(sig!==hudDockSig){ hudDockSig=sig; dock.innerHTML=canyonHudDockSkelett(p); hudVerlaufSig=""; }
    const rang=new Map(canyonHudReihe().map((u,i)=>[u.id,i+1]));
    for(const S of CANYON.S){
      const k="S"+S.seite+"-"+S.nr, box=hudFeld(dock,k);
      if(box&&box.dataset.weg!==S.weg){ box.dataset.weg=S.weg; box.style.setProperty("--wf",CANYON_WEG_FARBE[S.weg]); }
      hudText(dock,k+"w",CANYON_WEG_NAME[S.weg]);
      hudText(dock,k+"h",S.hilfen?"Hilfen "+S.hilfen:"");
      hudText(dock,k+"z",S.ziel!=null?"oben "+bahnZeitText(bahnSpanneAnzeige(S.ziel)):"");
      hudKlasse(dock,k,"oben",S.ziel!=null);
      for(const u of S.m){
        const K=CANYON.K.get(u.id); if(!K)continue;
        const id=u.id, lei=hudFeld(dock,"l"+id);
        if(lei&&lei.dataset.weg!==K.weg){ lei.dataset.weg=K.weg; lei.style.setProperty("--wf",CANYON_WEG_FARBE[K.weg]); }
        hudText(dock,"r"+id,String(rang.get(id)||"–"));
        hudText(dock,"g"+id,CANYON_WEG_KUERZEL[K.weg]);
        hudText(dock,"o"+id,canyonHudOrt(K));
        hudText(dock,"k"+id,canyonHudKern(K));
        const bar=hudFeld(dock,"p"+id), w=Math.round(Math.max(0,Math.min(1,K.res))*100)+"%";
        if(bar&&bar.style.width!==w)bar.style.width=w;
        hudKlasse(dock,"l"+id,"mittel",K.ziel==null&&K.res>=.3&&K.res<.55);
        hudKlasse(dock,"l"+id,"tief",K.ziel==null&&K.res<.3);
        hudKlasse(dock,"l"+id,"oben",K.ziel!=null);
        hudKlasse(dock,"l"+id,"sel",hudKarteId===id);
      }
    }
  }
  function canyonHudProfilwerte(u){
    const P=CANYON_P;
    return [["au","Ausdauer",canyonKanal(u,P.ausdauerMix)],["kr","Kraft",canyonKanal(u,P.wegProfil.kraft)],
      ["te","Technik",canyonKanal(u,P.wegProfil.technik)],["ko","Kopf",canyonSk(u,"GLEICHGEWICHT")],["sn","Tempo",canyonKanal(u,P.mix.boden)]];
  }
  function canyonHudKarte(p,karte){
    const K=CANYON&&CANYON.K.get(hudKarteId);
    if(!K){ hudKarteId=null; karte.hidden=true; return; }
    const u=K.u, {zeilen}=hudZeilen(), z=zeilen.find(x=>x.u&&x.u.id===u.id);
    const eig=z&&z.eig!=null?Math.round(z.eig):null, form=hudForm(u.n);
    const haupt={kraft:"kr",technik:"te",ausdauer:"au"}[K.weg];
    const werte=canyonHudProfilwerte(u).map(([k,t,v])=>[k,t,Math.round(v)]);
    const partner=K.seil.m.filter(x=>x!==u).map(x=>x.n);
    const satz=CANYON_WEG_SATZ[K.weg]+(K.eigen!==K.weg?" Für "+u.n+" ein Nebenweg: das eigene Profil wäre der "+CANYON_WEG_NAME[K.eigen]+", die Seilschaft geht gemeinsam.":"");
    const sp=(k)=>K.splits[k]!=null?bahnZeitText(bahnSpanneAnzeige(K.splits[k])):"–";
    const splits=[["Band",sp("band")],["Engstelle",sp("eng")],["Grat",sp("grat")],["Glocke",K.ziel!=null?bahnZeitText(bahnZeitAnzeige(u)):"–"]];
    const rang=canyonHudReihe().indexOf(u)+1, puste=Math.round(Math.max(0,Math.min(1,K.res))*100);
    const folgt=canyonKam.modus==="folgen"&&canyonKamFolgK()===K;
    const sig=JSON.stringify([hudKarteId,K.weg,satz,splits,rang,puste,canyonHudOrt(K),eig,form,folgt,partner]);
    if(sig===hudKarteSig){ if(karte.hidden)karte.hidden=false; return; }
    hudKarteSig=sig;
    karte.className="hud-karte hud-ckarte "+(u.seite===0?"h":"a");
    karte.style.setProperty("--wf",CANYON_WEG_FARBE[K.weg]);
    karte.innerHTML="<div class=\"hud-kk\">"+hudPortraitHtml(u.n,"hud-por gross")
      +"<div class=\"hud-kwer\"><em>"+lsEsc(hudSeitenName(u.seite))+" · Seilschaft "+K.seil.nr+(partner.length?" mit "+lsEsc(partner.join(" und ")):"")+"</em>"
      +"<b>"+lsEsc(u.n)+"</b><span class=\"hud-kplk\">"
      +"<span class=\"hud-plk\" title=\"Platz nach der gebuchten Rangliste (Glockenzeit, sonst Höhe)\">Platz <b class=\"t\">"+(rang||"–")+"</b></span>"
      +(eig!=null?"<span class=\"hud-plk\" title=\"Eignung für Climbing (Basis + Slot + Form + Mutator + Intensität)\">Eignung <b class=\"t\">"+eig+"</b></span>":"")
      +(form?"<span class=\"hud-plk "+(form>0?"plus":"minus")+"\" title=\"Formkarte des Spieltags\">Form "+(form>0?"+":"")+form+"</span>":"")
      +"<span class=\"hud-plk"+(puste<30?" minus":"")+"\" title=\"Puste (Reserve)\">Puste <b class=\"t\">"+puste+" %</b></span>"
      +"</span></div><button type=\"button\" class=\"hud-zu\" data-hud-aktion=\"zu\" aria-label=\"Spielerkarte schließen\" data-tip=\"Schließen (Esc)\">✕</button></div>"
      +"<div class=\"hud-kwerte hud-cwerte\">"+werte.map(([k,t,v])=>"<div class=\""+(k===haupt?"haupt":"")+"\" title=\""+lsEsc(t)+" (Sub-Skills, mit denen der Motor rechnet)\"><b class=\"t\">"+v+"</b><small>"+lsEsc(t)+"</small></div>").join("")+"</div>"
      +"<p class=\"hud-cwegsatz\"><b>Jetzt: "+lsEsc(canyonHudOrt(K))+".</b> "+lsEsc(satz)+"</p>"
      +"<div class=\"hud-csplits\">"+splits.map(([t,v])=>"<span><small>"+lsEsc(t)+"</small><b class=\"t\">"+lsEsc(v)+"</b></span>").join("")+"</div>"
      +"<div class=\"hud-kaktion\"><button type=\"button\" class=\"hud-knopf\" data-hud-aktion=\"vor\" data-tip=\"Voriger Kletterer (←)\">◀</button>"
      +"<button type=\"button\" class=\"hud-knopf breit"+(folgt?" an":"")+"\" data-hud-aktion=\"folgen\" aria-pressed=\""+folgt+"\" data-tip=\"Kamera folgt diesem Kletterer\">"+(folgt?"Kamera folgt":"Kamera folgen")+"</button>"
      +"<button type=\"button\" class=\"hud-knopf\" data-hud-aktion=\"nach\" data-tip=\"Nächster Kletterer (→)\">▶</button></div>";
    karte.hidden=false;
  }
  // Lesesonde fuer Tests: was das Canyon-HUD zeigt und was gebucht ist (gezeigt = gebucht).
  function canyonHudProbe(){
    const p=hudProfil(), kopf=document.getElementById("hudKopf"), dock=document.getElementById("hudDock");
    const txt=(root,key)=>{ const e=root&&root.querySelector("[data-hf=\""+key+"\"]"); return e?e.textContent:null; };
    if(!CANYON)return {aktiv:!!p,kamera:{...canyonKam}};
    const rang=new Map(canyonHudReihe().map((u,i)=>[u.id,i+1])), stand=bahnTeamstand().seiten;
    return {aktiv:!!p, kamera:{...canyonKam}, kamZiel:canyonAnzeige&&canyonAnzeige.fuer===CANYON?{...canyonAnzeige.kam}:null,
      totaleZ:canyonTotaleZiel().z,
      gebucht:{stand:stand.map(canyonHudZahl), score:(document.getElementById("score")||{}).textContent||"", clock:(document.getElementById("clock")||{}).textContent||"",
        spieler:LAEUFER.map(u=>{ const K=CANYON.K.get(u.id); return {id:u.id,n:u.n,rang:String(rang.get(u.id)),kern:canyonHudKern(K),ort:canyonHudOrt(K),weg:CANYON_WEG_KUERZEL[K.weg],
          puste:Math.round(Math.max(0,Math.min(1,K.res))*100)+"%"}; }),
        ereignisse:CANYON.ereignisse.filter(e=>CANYON_VERLAUF[e.typ]).length},
      gezeigt:{stand:[txt(kopf,"stand0"),txt(kopf,"stand1")],uhr:txt(kopf,"uhr"),phase:txt(kopf,"per"),zusatz:txt(kopf,"zusatz"),
        oben:[txt(kopf,"stat0"),txt(kopf,"stat1")],
        spieler:dock?LAEUFER.map(u=>({id:u.id,rang:txt(dock,"r"+u.id),kern:txt(dock,"k"+u.id),ort:txt(dock,"o"+u.id),weg:txt(dock,"g"+u.id),
          puste:(dock.querySelector("[data-hf=\"p"+u.id+"\"]")||{style:{}}).style.width||null})):[],
        seilschaften:dock?dock.querySelectorAll(".hud-seil").length:0,
        verlauf:hudVerlauf.length, karte:hudKarteId}};
  }

  // Bildschirmort einer Figur fuer Schwebetexte/Einblender (laeuferXY im Canyon-Format)
  function canyonSchirmXY(u){
    const K=CANYON&&CANYON.K.get(u.id), A=canyonAnzeige&&canyonAnzeige.fuer===CANYON?canyonAnzeige:null;
    if(!K||!A)return {x:W/2,y:H/2};
    const p=canyonBildOrt(K);
    return {x:(p.x-A.kam.x)*A.kam.z+W/2, y:(p.y-30-A.kam.y)*A.kam.z+H/2};
  }

  function zeichneSpurt(){
    zeichneBoden();
    // DIE HATZ (s. BAHN_FLAGS/stepSpurtHatz): nur die zusaetzliche Bedrohungs-Zeichnung,
    // ohne `bahnHatzAktiv` ist das ein No-Op -- die Figuren selbst zeichnet der Rest dieser
    // Funktion unveraendert (u.raus/u.pos tragen die Hatz-Information schon, s. dort).
    if(bahnHatzAktiv)zeichneHatzUeberlagerung();
    // HYROX-STATIONEN (s. BAHN_FLAGS/stepSpurtHyrox): No-Op ausserhalb des Formats,
    // dasselbe Muster wie der Hatz-Zweig direkt darueber.
    if(bahnHyroxAktiv)zeichneHyroxUeberlagerung();
    // TEAM-FEIER STAFFEL (Konzept 3.3): Teamfarben einmal je Frame (Befund B5). Nur Staffel --
    // jede andere Bahn zeichnet ohne Feier-Publikum und bleibt Zeichen fuer Zeichen wie vorher.
    const staffelFeier=!!BA().staffel;
    if(staffelFeier)teamFeierFarbenLesen();
    // AUF DER ROUTE nach Bildschirm-y sortiert zeichnen: wer weiter unten steht, ueberdeckt
    // den, der weiter oben steht — dieselbe Tiefenstaffelung wie im Feldspiel. Auf der
    // geraden Bahn gibt es nichts zu staffeln (jede Spur hat ihre eigene Zeile), dort
    // bleibt die Reihenfolge unveraendert.
    const zfSeiteAn=zfSeite();      // Zeitfahren-Seitenansicht (Task #155): eine Strasse, Tiefenstaffelung wie auf der Route
    // Seitenansicht: der Fokus-Laeufer (dem die Kamera folgt) wird ZULETZT gezeichnet, steht also nie hinter einem
    // Nebenmann (Rework 16.11.); unter den uebrigen bleibt die Tiefenstaffelung nach y.
    const reihe=(istRoute()||istHyroxHalle()||zfSeiteAn)?[...LAEUFER].sort((a,b)=>(zfSeiteAn?((a.id===bahnFokus)-(b.id===bahnFokus)):0)||laeuferXY(a).y-laeuferXY(b).y):LAEUFER;
    // Die Figur waechst mit der Kamera, damit sie auf einer bei 3,4x 190 px breiten Route
    // nicht als 32-px-Sprite verloren geht. Bei Zoom 1 ist sie so gross wie bisher.
    // Name, Plan und Sterne bleiben im Bildschirmraum, skalieren also NICHT mit.
    // Seitenansicht: die Figur waechst ein wenig mit dem Zoom der Folgekamera (Rework 16.11., bei Zoom 2,3 um 1/5).
    const sk0=istHyroxHalle()?Math.min(1.35,0.75+0.15*cam.zoom):(istRoute()?Math.min(1.3,0.9+0.12*cam.zoom):(zfSeiteAn?Math.min(1.2,0.95+0.11*cam.zoom):1));
    // ETIKETTEN-KOLLISIONSVERMEIDUNG (Broadcast-Audit Runde 2, Punkt 14, 30.09.): dasselbe
    // Muster wie Phase 5 im Kampf (draw()s labelPositionen/labelVersatz, s. dortiger
    // Kommentar) -- hier fuer die Bahn uebernommen, wo es bislang GAR KEINE Kollisions-
    // vermeidung gab (Audit Bild 12/13: an einer Takeshi-Falle bzw. der Time-Trial-
    // Ziellinie stapelten sich Name/Plan/Platz mehrerer Laeufer und der GEIST-Marker exakt
    // uebereinander). Jede weitere Figur, die einem schon gezeichneten Laeufer in x/y zu
    // nahe kommt, staffelt ihren GESAMTEN Etikettenblock (Name/Plan/Badge-Zeile) um eine
    // Zeilenhoehe weiter vom Kopf weg -- gedeckelt bei BAHN_LABEL_MAX_VERSATZ, damit ein
    // Zehnerpulk (Takeshi-Falle) keinen unlesbar hohen Turm aufbaut, sondern die
    // ueberzaehligen Etiketten ab dort denselben Versatz teilen. Frei stehende Laeufer
    // (Normalfall) bekommen Versatz 0 und damit exakt dieselbe Position wie vorher. Reine
    // Anzeige: liest nur die schon berechneten Bildschirmpositionen aus laeuferXY(),
    // schreibt nichts in u.pos/u.fertig/rr()/MOTOREN[...].wert() zurueck.
    //
    // POD-NACHBESSERUNG (Visueller Audit 16.11., Task #152): die 11-px-Zeilenhoehe oben war
    // an EINER Namenszeile bemessen, nicht am ganzen Etikettenblock -- Plan-/Namens-/Punkte-
    // Zeile liegen aber 10-11 px AUSEINANDER (y-40/-30/-19, s. die drei schrift()-Aufrufe
    // unten), der Block ist also rund 21 px hoch. Mit nur 11 px Versatz je Stufe rutschte
    // die PUNKTEZEILE des naechsten Laeufers (y-19-dy) exakt auf die NAMENSZEILE (y-30) des
    // vorigen -- zwei verschiedene Laeufer-Zeilen UEBEREINANDER statt sauber gestapelt (Beleg:
    // docs/design/bahn-pod-label-ueberlappung-16-11/takeshi-vorher.png, ein dichter
    // Pulk aus 24 Laeufern an der ersten Takeshi-Station wird zu einem unlesbaren Textblock).
    // Im DUELL (`bahnPodKader` null) bleiben beide Konstanten unveraendert (11/3) -- bit-
    // identisch zum Vorherstand, weil dort nie mehr als eine Handvoll Laeufer kollidieren
    // (Audit-Beleg war ohnehin "Zehnerpulk", nie real im 1v1). Nur wenn ein Bahn-Pod sichtbar
    // ist (Staffel/Takeshi's Castle mit vier Teams, bis zu 4xk Laeufer auf derselben Bahn)
    // wird die Stufenhoehe auf die volle Blockhoehe angehoben (kein Zeilen-Verschnitt mehr)
    // und die Zahl der Stufen verdoppelt (3 -> 7), weil ein Pod-Pulk routinemaessig groesser
    // ist als die Zweier-/Dreier-Haeufchen, fuer die der alte Deckel gedacht war. Reine
    // Zeichenkonstanten -- aendert nichts an laeuferXY()/wert()/rr(), nur WIE weit ein
    // Etikett vom Kopf weg gezeichnet wird.
    const BAHN_LABEL_KLUSTER_DX=42,BAHN_LABEL_KLUSTER_DY=20,
      // QA 16.11. (Fix-Paket C): auch das Takeshi-DUELL (zwoelf Laeufer auf der Route, sechs je Seite)
      // gehoert in die grosse Stufung -- mit 11px/3 Stufen lagen die Zeilen im Startpulk uebereinander.
      BAHN_LABEL_ZEILENHOEHE=(bahnPodKader||zfSeiteAn||BA().takeshi)?22:11,        // Seitenansicht: zwoelf Laeufer auf EINER Strasse, ganzer Etikettenblock je Stufe
      BAHN_LABEL_MAX_VERSATZ=(bahnPodKader||BA().takeshi)?7:(zfSeiteAn?4:3);
    const bahnLabelPositionen=[];
    // ZWEITE HAELFTE DESSELBEN MUSTERS (wie labelSchwebeBoxen im Kampf): die tatsaechlich
    // gezeichnete Box der beiden breitesten Zeilen -- Name und die Platz-/Status-Zeile --
    // damit Schwebetexte weiter unten ihnen ausweichen, statt sie zu ueberdecken.
    const bahnLabelSchwebeBoxen=[];
    const zfSchnaufListe=[];     // Seitenansicht: Atemwolken werden nach ALLEN Figuren gezeichnet, damit keine Nachbarfigur sie ueberdeckt
    const zfZielListe=[];        // Seitenansicht: Etiketten der Eingelaufenen, nach allen Figuren mit Kollisionsvermeidung gezeichnet (zeichneZfZielEtiketten)
    zfEtik=[];
    // Vorgemerkte Etikettentexte (s. `ctx.fillText=bahnTextMerkF` in der Laeuferschleife unten).
    const bahnSpaeteTexte=[], bahnTextOrigF=ctx.fillText, bahnTextOrigS=ctx.strokeText;
    // LESBARKEIT TAKESHI-POD (Welle 4, 22.11., Chris: "unuebersichtlich"): bei 24 Laeufern auf einer Route stapelten
    // sich 24 dreizeilige Etiketten. Im Vier-Team-Pod tragen nur noch die Hauptdarsteller Name/Plan/Punkte: das eigene
    // Team (Seite 0, Heim), der Fuehrende JEDES Teams und alle im Ziel. Alle anderen bekommen eine kleine Marke in
    // Teamfarbe ueber dem Kopf (Teamzugehoerigkeit bleibt lesbar), der Name steht weiter im Ticker und der Wertung.
    // Liest nur u.pos/u.seite/u.fertig/u.raus, schreibt nichts zurueck; Menge in WeakSet-freier Lokalvariable je Bild.
    const takeshiHaupt=new Set();
    const podLesbar=!!BA().takeshi&&bahnPodAnzeigeAktiv()&&LAEUFER.length>12;
    if(podLesbar){
      const besterJeSeite={};
      for(const o of LAEUFER){ if(o.fertig!=null||o.raus)continue; const b=besterJeSeite[o.seite]; if(!b||o.pos>b.pos)besterJeSeite[o.seite]=o; }
      for(const k in besterJeSeite)takeshiHaupt.add(besterJeSeite[k]);
    }
    let bahnTextAus=false;
    const bahnTextMerk=(fuell)=>(t,x,y)=>{
      if(bahnTextAus)return;
      bahnSpaeteTexte.push({fuell,t,x,y,font:ctx.font,fs:ctx.fillStyle,ss:ctx.strokeStyle,lw:ctx.lineWidth,
        ga:ctx.globalAlpha,ta:ctx.textAlign,tb:ctx.textBaseline,lj:ctx.lineJoin,fi:ctx.filter});
    };
    const bahnTextMerkF=bahnTextMerk(true), bahnTextMerkS=bahnTextMerk(false);
    // FOLGEKAMERA (Rework 16.11.): Startnummer = Platz in der Startreihenfolge, dieselbe Zaehlung wie die Chips der
    // Laeuferwahl (zeitfahrenFokusReihe). Wer nicht der Fokus ist, traegt im Bild nur dieses Namensschild.
    const zfNr=new Map();
    if(zfSeiteAn)zeitfahrenFokusReihe().forEach((o,i)=>zfNr.set(o.id,i+1));
    // Opus-Review #1526: try/finally, damit eine Exception in der Etikettenberechnung (burgpunkte, fmtZielzeit ...)
    // die ueberschriebenen ctx.fillText/strokeText nicht auf dem Kontext stehen laesst (sonst fehlen alle Texte des Bildes).
    // Annahme beim verzoegerten Zeichnen: Transform, Clip, shadow* und globalCompositeOperation werden NICHT mitgemerkt --
    // zwischen Vormerken und Zeichnen darf deshalb kein translate/Schatten um die Etiketten gelegt werden.
    try{
    for(const u of reihe){
      const platz=rennFertig.indexOf(u);
      let {x,y}=laeuferXY(u);
      // WARTENDE AM START (Seitenansicht, Task #155): zwoelf Namen auf einem Podest waren der "Textsalat".
      // Nur der naechste Starter traegt Etiketten (und von den Eingelaufenen nur die letzten drei plus der Hot Seat), die uebrigen sind schlichte Figuren (die
      // Rampenuhr nennt den Naechsten ohnehin). `zfWk` -1 = steht nicht auf der Rampe.
      const zfWk=(zfSeiteAn&&u.fertig==null&&(u.startT||0)>rennT)?zfWarteIndex(u):-1;
      if(zfWk>=ZF_RAMPE_SICHT&&u.id!==bahnFokus)continue;     // mehr als fuenf Wartende passen nicht aufs Podest, die uebrigen stehen dahinter (Rampenuhr zaehlt sie)
      const zfFokusU=zfSeiteAn&&u.id===bahnFokus;                          // der Laeufer, dem die Kamera folgt
      const zfFremd=zfSeiteAn&&!zfFokusU&&u.fertig==null;                  // unterwegs oder auf der Rampe, aber nicht im Fokus: nur Startnummer, gedaempft
      const zfBlase=zfFokusU&&u.fertig==null;                              // der Fokus traegt die Blase statt Name/Plan (auf der Rampe mit dem Countdown)
      const zfLabelAus=!zfFokusU&&(zfWk>=1||zfFremd||(zfSeiteAn&&u.fertig!=null&&platz>=0&&platz<rennFertig.length-1&&u.id!==bahnHotSeatId));
      let bahnLabelVersatz=0;
      if(!zfLabelAus)for(const p of bahnLabelPositionen){
        if(Math.abs(x-p.x)<BAHN_LABEL_KLUSTER_DX&&Math.abs(y-p.y)<BAHN_LABEL_KLUSTER_DY)bahnLabelVersatz++;
      }
      bahnLabelVersatz=Math.min(bahnLabelVersatz,BAHN_LABEL_MAX_VERSATZ);
      // QA 16.11. (Fix-Paket C): STAFFEL-WARTEZONE -- die Wartenden stehen im Abstand von ~25px
      // uebereinander, ihr dreizeiliger Etikettenblock (Plan/Name/Zahl) ist 21px hoch und die
      // naechste Figur malt ueber die Zeilen der vorigen. Wer einen Wartenden nahe ueber/unter
      // sich hat, zeigt nur noch seinen Namen (die Plan-Zeile entfaellt, s. unten); der erste
      // der Reihe behaelt den vollen Block.
      let wartePulkNah=0;
      if(!zfLabelAus&&BA().staffel&&!u.aktiv&&u.fertig==null)for(const p of bahnLabelPositionen){
        if(Math.abs(x-p.x)<BAHN_LABEL_KLUSTER_DX&&Math.abs(y-p.y)<60)wartePulkNah++;
      }
      if(!zfLabelAus)bahnLabelPositionen.push({x,y});
      const bahnLabelDy=bahnLabelVersatz*BAHN_LABEL_ZEILENHOEHE;
      // TT-2: HOT SEAT (broadcast-optik-bahn-27-09.md Abschnitt 2.3). Der aktuelle
      // Bestzeithalter bekommt eine eigene, erhoehte Stelle -- ein Podest -- statt in der
      // Ziel-Warteschlange unterzugehen. Reine Positions-Verschiebung fuer DIESE Zeichnung;
      // `rennFertig`/`laeuferXY()`/`bahnRangliste()` bleiben unberuehrt, `platz` (seine
      // Reihenfolge in der Warteschlange) zaehlt normal weiter mit.
      const hotSeat=BA().startAbstand&&u.fertig!=null&&u.id===bahnHotSeatId;
      if(hotSeat){
        y-=34;
        ctx.fillStyle="rgba(40,30,10,.55)"; ctx.fillRect(x-16,y+38,32,6);
        ctx.fillStyle="rgba(120,90,30,.8)"; ctx.fillRect(x-11,y+32,22,8);
      }
      // AN DER ZIELLINIE WARTEND (nur Staffel, Abschnitt 3 des Recherche-Dokuments):
      // etwas kleiner und gedimmt, damit auf einen Blick klar ist, wer GERADE
      // laeuft — ihre Eignung bleibt trotzdem lesbar (Namenszeile/HUD unveraendert).
      // Der NAECHSTE am Start (s. staffelNaechsterAmStart) steht startklar in voller Groesse und Farbe.
      const wartet=BA().staffel && !u.aktiv && u.fertig==null && !staffelNaechsterAmStart(u);
      // AUSGESCHIEDEN: GEDIMMT UND ENTSAETTIGT STATT WIE EIN AKTIVER LAEUFER (Opus-Review
      // 27.09.). `u.raus` (exklusiv Takeshi's Castle, s. nervenKosten-Zweig in stepSpurt
      // ":30329") blieb hier bisher ungeprueft -- ein Ausgeschiedener stand seither an
      // seiner Ausscheide-Position bewegungslos, aber in vollen Farben und derselben
      // Groesse wie jeder Laufende, ununterscheidbar von jemandem, der nur kurz stolpert.
      // Dieselbe Dimm-Mechanik wie beim wartenden Staffel-Laeufer oben (`wartet`), nur
      // deutlich staerker (0,4 statt 0,72) und mit `ctx.filter` zusaetzlich entsaettigt --
      // reine Anzeige, liest nur das bestehende, schon von stepParcours gesetzte Feld
      // (`u.vizZustand==="ausgeschieden"`, ":30872"), schreibt nichts, aendert nichts an
      // wert()/rr()/rho.
      const raus=!!u.raus;
      const sk=(wartet||zfFremd)?sk0*0.88:sk0;
      // TEAM-FEIER STAFFEL (Konzept 3.3): wer gerade nicht laeuft, ist Publikum (Wartende im
      // Innenfeld, nach dem Ziel die eingelaufene Mannschaft, s. staffelFeierBild()).
      // Huepfer (teamFeierHaltung) + Anfeuern-Welle (staffelAnfeuernDy) gehen als reiner
      // Zeichen-Versatz in den Bewegungs-Transform unten (Befund B1: die Sprite-Uhr steht auf
      // der Bahn). Waehrend einer EIGENEN Feier faellt die 0,72-Dimmung der Wartenden weg --
      // sonst verpufft der Jubel im Grau. Die Rechnung steht in staffelFeierBild() (eine
      // Quelle fuer Zeichnung und Sonde window.__arena.staffelFeierProbe()).
      const feierBild=staffelFeier?staffelFeierBild(u):null;
      const feierDy=feierBild?feierBild.dy:0;
      const dimAlpha=raus?0.4:(zfFremd?0.82:(wartet&&!(feierBild&&feierBild.feiert)?0.72:1));
      ctx.globalAlpha=dimAlpha;
      ctx.fillStyle="#000";
      ctx.globalAlpha*=0.25;
      ctx.beginPath();ctx.ellipse(x,y+16,14*sk,5*sk,0,0,6.283);ctx.fill();
      ctx.globalAlpha=dimAlpha;
      // BLICKRICHTUNG AUS DER TANGENTE (Plan 6.2). Auf der geraden Bahn schaut jeder nach
      // rechts (vx:4) — das ist dort auch die Laufrichtung. Auf der Route dreht der Weg;
      // wer auf dem Abstieg zum See seitwaerts laeuft, sieht falsch aus. blickAus() kennt
      // vier Richtungen und braucht dafuer nur vx/vy — hier die Tangente, auf 4 skaliert
      // (die Schwelle |vy|>2 in blickAus verlangt einen Betrag ueber 2).
      // HYROX-FAHRPLAN (Design-Dokument 7.6): `hyroxZ` ist der einmal je Figur gelesene
      // Fahrplan-Zustand (Bogenlaengen-Anteil `s`, Abschnittsart/-gruppe, Arbeitsfortschritt
      // `prog`) -- `null` fuer jede andere Bahn (u.hyroxPlan ist dort undefined).
      const hyroxZ=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u):null;
      // HALLE: Tangente aus hallenXY(z.s), ungeachtet u.stolper -- in der Halle "schaut die
      // Figur zur Station, die Pose uebernimmt die Bewegung" (Design-Dokument 7.6), die
      // alte u.stolper<=0-Schwelle der Route gilt hier nicht (u.stolper wird mit aktivem
      // Fahrplan ohnehin nie mehr gesetzt, s. stepSpurtHyrox()).
      const tg=(istHyroxHalle()&&hyroxZ)?hallenXY(hyroxZ.s):(istRoute()&&u.stolper<=0?routeXY(u.pos):null);
      // WAND: KLETTERT NACH OBEN STATT NACH RECHTS ZU LAUFEN (Climbing-Neubau PR 1, 24.09.).
      // blickAus() kennt bereits eine "nach oben"-Richtung (vy<0, Rueckenansicht/LPC-Norden,
      // s. dortiger Kommentar) -- genau das Bild eines Kletterers, der der Wand zugewandt
      // nach oben steigt, statt seitwaerts zu laufen. Gilt nur, wenn `istWand()` wahr ist
      // (also nur fuer Climbing); jede andere Bahn bleibt bei ihrem vx:4/vy:0-Standardblick.
      const wandBlick=istWand()&&u.stolper<=0;
      // WARTENDE JOGGEN NICHT AUF DER STELLE (Fund aus der 05-09-Recherche, Teil 4:
      // vx:4 liess sie sichtbar laufen, obwohl sie stehen — vx:0 nutzt das schon
      // vorhandene idle-Blatt in zeichneSprite, kein neues Asset noetig).
      // ANLAUF, WEITER (stepStaffel, Ziel 6 M1): der wartende Naechste wechselt sichtbar
      // von der Idle-Pose in den Laufzyklus, sobald u.vizAnlauf ueber die Haelfte seines
      // Vorlaufs gestiegen ist -- reiner Lesezugriff auf ein Feld, das ausschliesslich
      // stepStaffel schreibt, greift NUR bei Staffel (wartet ist sonst immer false).
      const anlaufLaeuft=wartet && u.vizAnlauf>0.4;
      //
      // TAKESHI M4-POSEN (Ziel 3, Plan Abschnitt 4.3): drei zusaetzliche Haltungen, gesteuert
      // ausschliesslich ueber die neuen viz*-Felder aus stepParcours() -- rein praesentational,
      // nichts hier fliesst in tempoVon()/rr()/MOTOREN["takeshis-castle"].wert() zurueck. Fuer
      // jede andere Bahn ist u.vizZustand/u.vizFalleTyp/u.vizAufrappelnT undefined, alle drei
      // Werte bleiben also bei ihrem Neutralwert (0/1/0) und der Zeichenpfad bit-identisch.
      const parcTakeshi=BA().takeshi;
      // SPRUNG UEBER DIE HUERDE: waehrend u.huerde laeuft, ein kurzer Bogen nach oben --
      // Fortschritt aus dem Verhaeltnis von noch verbleibendem u.huerde zur vollen Preis-Dauer
      // (BA().huerdePreis), sinusfoermig 0 -> Scheitel -> 0 (Absprung/Landung), NICHT fuer die
      // STEHEN-Fallen (s. parcDuck direkt darunter -- dort wird geduckt, nicht gehopst).
      const parcHop=(parcTakeshi&&u.vizZustand==="fallenkontakt"&&u.vizFalleTyp!=="STEHEN"&&u.huerde>0)
        ? Math.sin(Math.PI*Math.min(1,1-u.huerde/(BA().huerdePreis||0.8)))*7*sk0 : 0;
      // GEBUECKT IM SCHLAMM: STEHEN ist im Fallenkatalog Bridge Ball/Schlamm
      // (`fallenBild.STEHEN`, `:18456`) -- der einzige Fallentyp, an dem der Plan ausdruecklich
      // eine Duckhaltung statt eines Sprungs will (waten/robben statt hopsen).
      const parcDuck=(parcTakeshi&&u.vizZustand==="fallenkontakt"&&u.vizFalleTyp==="STEHEN")?0.82:1;
      // TAUMELN NACH DEM STURZ: u.vizAufrappelnT (stepParcours) laeuft rein kosmetisch aus,
      // NACHDEM u.stolper (der physische Malus) schon bei 0 ist -- ein abklingendes Schlingern
      // statt des harten Schnitts "liegt" -> "rennt wie frisch" (u.down ist zu diesem Zeitpunkt
      // laengst false, s. down:u.stolper>0 unten).
      const parcTaumel=(parcTakeshi&&u.vizZustand==="aufrappeln")
        ? Math.sin(t*16+u.id)*0.10*(u.vizAufrappelnT/PARCOURS_AUFRAPPELN_T) : 0;
      // Richtung fuer das Startnummernband unten -- dieselbe blickAus()-Eingabe wie der
      // zeichneSprite()-Aufruf direkt darunter, damit Band und Laeufer nie auseinanderlaufen.
      const parcRicht=parcTakeshi
        ? blickAus({vx:u.stolper>0?0:(tg?tg.tx*4:(wartet?0:4)),vy:tg?tg.ty*4:0,side:u.seite}) : 0;
      // HYROX-ARBEITSPOSE (Nahkamera-PR, 08.11., s. docs/design/spurt-hyrox-nahkamera-08-11.md
      // Abschnitt 2, ersetzt die erste Fassung "immer dieselbe liegende Stolper-Pose" aus
      // PR #1368): `u.hyroxGruppe`/`u.stolper` sind rein kosmetische Felder, die ausschliesslich
      // stepSpurtHyrox() an der Stationsmarke setzt (s. dort) -- diese Zeichnung liest sie nur.
      // `hyroxProg` laeuft 0..1 ueber genau dasselbe 0,4-s-Fenster, das `u.stolper` schon vorher
      // fuer die alte Pose mass (keine neue Zeitgroesse). `hyroxLunge` faellt von 0,2 auf 0 (statt
      // umgekehrt), weil zeichneSprite()/zeichnePixelFigur() `u.lunge` genau so lesen (Ausfall-
      // schritt-Windup zu -Treffer, s. dortige Formel `(1-u.lunge/0.2)*n`) -- derselbe bestehende
      // Kanal liefert damit fuer ALLE DREI Gruppen eine vorwaerts laufende Ausfallschritt-/
      // "angriff"-Pose (Baukasten: ani="slash", s. dortiger `u.lunge>0`-Zweig; PixelLab-Figuren:
      // "angriff", s. istAngriff in zeichnePixelFigur), OHNE dass diese Funktion selbst zwischen
      // Baukasten und PixelLab unterscheiden muesste -- "bestehende Animationsart nutzen, bevor
      // man neu generiert" (Auftrag), hier durch Wiederverwendung des Lunge-Kanals.
      // FAHRPLAN-PR (Design-Dokument 7.6): mit aktivem Fahrplan (`hyroxZ`) entscheidet
      // `hyroxZustand(u).art==="arbeit"` ueber die Arbeitspose -- `u.stolper` wird seit dem
      // Fahrplan von stepSpurtHyrox() nicht mehr gesetzt (die alte Stationsschleife ist
      // uebersprungen, s. dort), und `prog` laeuft SCHLEIFEND ueber die ganze Stationsdauer
      // statt ueber ein einzelnes 0,4-s-Fenster. Ohne Fahrplan (sollte nie vorkommen) bleibt
      // die alte Fassung als Rueckfall.
      const hyroxAktivPose=hyroxZ?(hyroxZ.art==="arbeit"?hyroxZ.gruppe:null):((bahnHyroxAktiv&&u.stolper>0)?u.hyroxGruppe:null);
      const hyroxProg=hyroxZ?hyroxZ.prog:(hyroxAktivPose?Math.max(0,Math.min(1,1-(u.stolper||0)/0.4)):0);
      const hyroxLunge=hyroxAktivPose?Math.max(0.001,(1-hyroxProg)*0.2):0;
      // Sprite-Argumentobjekt in einer Variablen (statt inline wie zuvor), weil das
      // Startnummernband unten DIESELBE Z-Formel braucht, die zeichneSprite() intern fuer
      // GENAU dieses Objekt berechnet (Review-Fund 12.09.: ohne sie driftete das Band 5-10px
      // je nach Laeufergroesse) — Wiederverwendung statt einer zweiten, potenziell
      // abweichenden Berechnung.
      const parcSpriteArg={n:u.n,id:u.id,
        // WARTENDE JOGGEN NICHT AUF DER STELLE (Staffel-Oval, s. Kommentar oben):
        // vx:0 statt der sonst ueberall geltenden 4, wenn u wartet -- AUSSER er ist der
        // Naechste in der Wechselzone und laut vizAnlauf schon am Anlaufen.
        vx:u.stolper>0?0:(tg?tg.tx*4:(wandBlick?0:((wartet&&!anlaufLaeuft)?0:4))),
        vy:tg?tg.ty*4:(wandBlick?-4:0), side:u.seite,
        // SCHRITTPHASE AUS DEM EIGENEN TEMPO (Zeitfahren, Ziel 8, s. stepZeitfahren):
        // ausschliesslich stepZeitfahren schreibt u.vizSchritt, diese Zeichenfunktion
        // liest es nur. Fuer jede andere Bahn ist es undefined und zeichneSprite faellt
        // auf die bisherige Weltuhr-Formel zurueck (s. dort) — bit-identisch.
        vizAniPhase:u.vizSchritt,
        // u.lungeVis statt u.kraft (Item 2, #846): dieselbe Stoss-Pose, aber an einem rein
        // kosmetischen Feld, das u.kraft (den gemessenen Tempo-/Kraftverbrauchs-Malus)
        // nicht beruehrt -- s. Setzstelle im Tackle-Zweig oben. Max() mit `hyroxLunge`, nicht
        // Summe: beide sind unabhaengige Ausloeser fuer dieselbe Pose, sollen sich aber nicht
        // gegenseitig verstaerken, falls sie je zusammenfielen.
        // S-N5b: dieselbe Pose auch im Stationsduell (stationsDuellStoss, rein kosmetisch).
        // STURZ STATT TOD (Opus-Review 10.11., ingame-qualitaets-review-10-11.md Abschnitt 5.3):
        // `down`/`vizSturz` bleiben ausserhalb von Hyrox wie bisher (laesst zeichnePixelFigur()
        // beim Abrutschen/Stolpern die treffer- statt die tod-Animation zeigen). INNERHALB von
        // Hyrox bleiben beide false (DOWN NUR AUSSERHALB VON HYROX, s. Kommentar oben) -- sonst
        // wuerde u.stolper>0 (hier der Arbeitspose-Zeitgeber, kein echter Sturz) ueber `vizSturz`
        // denselben istUnten-Zweig ausloesen und die HYROX-Arbeitspose (hyroxGid) nie erreichen.
        lunge:Math.max((u.lungeVis>0||stationsDuellStoss(u))?0.15:0,hyroxLunge),
        down:bahnHyroxAktiv?false:(u.stolper>0),
        vizSturz:bahnHyroxAktiv?false:(u.stolper>0),
        hyroxPose:hyroxAktivPose, hyroxProg,
        hp:1,max:1};
      // ZEITFAHREN-KOERPERHALTUNG (Opus-Plan 9.2, Teil 2): reiner Lesezugriff auf
      // `u.vizNeigung`, das ausschliesslich stepZeitfahren schreibt -- fuer jede andere Bahn
      // ist es undefined und `zfTilt`/`zfHaltung` bleiben bei ihrem Neutralwert (0/1), diese
      // Zeichnung also bit-identisch zum Vorherstand. Steigung (vizNeigung>0): sichtbare
      // Vorlehnung (Rotation um den Fusspunkt) plus ein leicht geduckter Rumpf -- Abfahrt
      // (vizNeigung<0): kein Lehnwinkel, dafuer minimal gestreckter/aufrechter als in der
      // Ebene. Beide Auspraegungen sind absichtlich klein (<=9°, <=5% Skalierung): Chris'
      // Auftrag nennt "leicht", nicht eine neue Silhouette.
      const zfNeigung=BA().zeitfahren?(u.vizNeigung||0):0;
      const zfTilt=Math.max(0,zfNeigung)*0.16;
      const zfHaltung=1-Math.max(0,zfNeigung)*0.05+Math.max(0,-zfNeigung)*0.03;
      // M4: HUERDENFLUG-POSE (Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09. Abschnitt 5.2.c):
      // reiner Lesezugriff auf `u.vizHuerde` (0..1, weich nachgezogen aus `u.huerde>0`),
      // das ausschliesslich stepHuerden schreibt -- fuer jede andere Bahn ist es undefined
      // und `huerdeHop`/`huerdeHaltung` bleiben bei ihrem Neutralwert (0/1), diese
      // Zeichnung also bit-identisch zum Vorherstand. Exakt nach dem zfTilt/zfHaltung-
      // Muster (PR #948, zwei Zeilen darueber) gebaut: eine kleine Sprunghoehe (nach oben
      // verschoben) plus eine minimal gestreckte Silhouette waehrend des Huerdensprungs --
      // "leicht", nicht eine neue Silhouette, wie schon bei zfTilt/zfHaltung.
      // HYROX TECHNIK-STATION (Nahkamera-PR, 08.11.): reiner Zeichen-Zuschlag auf exakt dieselbe
      // Sprunghoehe/-Streckung wie die bestehende Huerdenflug-Pose direkt darueber -- ein
      // Sinusbogen ueber `hyroxProg` (0..1, s. Kommentar an der Deklaration oben) statt der
      // ausklingenden Exponentialkurve von `u.vizHuerde`, weil hier kein echter Huerdenkontakt
      // dahintersteht, den `stepHuerden()` ausloest, sondern ein rein kosmetisches Zeitfenster.
      // Fuer Baukasten-Figuren OHNE eigene PixelLab-Animation ist das die sichtbare Differenz
      // zur KLETTERN-/KRAFT-Pose (beide nutzen stattdessen `u.lunge`/`hyroxKraftHaltung`, s.u.).
      const hyroxTechnikHop=(hyroxAktivPose==="technik")?Math.sin(Math.PI*hyroxProg):0;
      const huerdeAusschlag=BA().spurt?Math.max(u.vizHuerde||0,hyroxTechnikHop):0;
      const huerdeHop=huerdeAusschlag*6*sk0;
      const huerdeHaltung=1-huerdeAusschlag*0.06;
      // HYROX KRAFT-STATION: eine kurze Stauchung (statt Streckung) waehrend des Schiebens/
      // Tragens -- dieselbe Sinusbogen-Form wie der Technik-Hop oben, nur als Skalierungs-
      // Multiplikator statt als Versatz, damit die Figur sichtbar in die Knie geht statt zu
      // hopsen. Nur fuer Baukasten-Figuren sichtbar (PixelLab-Figuren tragen ihre eigene oder
      // die generische "angriff"-Pose, s. zeichnePixelFigur/HYROX_PIXEL_ART oben).
      const hyroxKraftHaltung=(hyroxAktivPose==="kraft")?(1-0.16*Math.sin(Math.PI*hyroxProg)):1;
      // feierDy (Team-Feier Staffel, s. `feierFigur` oben): Bildschirm-Pixel VOR der Skalierung,
      // der Fussschatten oben bleibt am Boden -- genau das macht den Sprung lesbar.
      // SEITENANSICHT (Task #155): die Figur legt sich mit der Strasse (60 % des Strassenwinkels,
      // Drehpunkt Fuss) und beugt sich, je erschoepfter sie ist (`u.vizErschoepft` 0..1, weich aus der
      // Puste -- liest nur). Beides 0 ausserhalb der Seitenansicht und fuer Wartende/Eingelaufene.
      const zfAufStrecke=zfSeiteAn&&u.fertig==null&&zfWk<0;
      const zfSeiteWinkel=zfAufStrecke?zfWinkel(u.pos)*0.25:0;
      const zfErsch=zfAufStrecke?Math.max(0,Math.min(1,u.vizErschoepft||0)):0;
      ctx.save(); ctx.translate(x,y+16-parcHop-huerdeHop+feierDy); if(parcTaumel||zfTilt||zfSeiteWinkel||zfErsch)ctx.rotate(parcTaumel+zfTilt+zfSeiteWinkel+zfErsch*0.12);
      ctx.scale(sk,sk*parcDuck*zfHaltung*huerdeHaltung*hyroxKraftHaltung*(1-zfErsch*0.06)); ctx.translate(-x,-(y+16));
      // ENTSAETTIGT STATT VOLLFARBIG (s. Kommentar an `raus` oben): `ctx.filter` gilt nur
      // innerhalb dieses save/restore-Blocks, also nur fuer die Figur selbst -- Name, Plan
      // und Puste-Leiste (ausserhalb dieses Blocks gezeichnet) bleiben scharf und tragen
      // ihre eigene Dimmung ueber `dimAlpha` (oben).
      // PERFORMANCE (Review 16.11.): statt `ctx.filter` auf JEDER der vielen Zeichenoperationen des
      // Sprites wird der Ausgeschiedene in ein kleines Offscreen-Blatt gezeichnet, dort einmal
      // entsaettigt und als Bild aufgelegt (zeichneSpriteGrau). Rueckfall auf den alten Filter nur,
      // wenn die Transformation das nicht hergibt (stark gezoomt/ohne getTransform).
      if(raus){
        if(!zeichneSpriteGrau(ctx,parcSpriteArg,x,y)){
          ctx.filter="grayscale(1) brightness(0.8)";
          zeichneSprite(ctx,parcSpriteArg,x,y);
          ctx.filter="none";
        }
      } else zeichneSprite(ctx,parcSpriteArg,x,y);
      // STARTNUMMERNBAND (DISZIPLIN_PROP.takeshi, PR 0.2-Format, A3 20→25/Assets 95→100 --
      // separater Bonus, s. PR-Beschreibung, nicht Teil der Movement-Rechnung oben). Nur
      // waehrend der Laeufer aktiv im Rennen ist (`u.fertig==null`) -- Ziel/Ausscheiden zeigen
      // ohnehin schon eine eigene Platz-/"ausgeschieden"-Zeile, s. weiter unten in dieser
      // Schleife, ein zusaetzliches Band dort waere nur Rauschen. Sitzt INNERHALB desselben
      // ctx.save/scale/restore-Blocks wie der Laeufer selbst, erbt also Position, Kamera-Zoom
      // und den Taumel-/Duck-Ausschlag der M4-Posen automatisch mit.
      //
      // ANKERFORMEL WIE HOCKEY/HEBEN (Review-Fund 12.09., zuvor bei :3011/:3026 kopiert,
      // s. Kommentar dort "eine Zellkoordinate (cx,cy) liegt auf dem Bildschirm bei
      // x-32*Z+cx*Z und y-46*Z+cy*Z"): Z ist derselbe Faktor, den zeichneSprite() intern fuer
      // parcSpriteArg berechnet (groesseFaktor*hoehenKorrektur*bauSkala) — hier repliziert,
      // weil der Aufruf ausserhalb von zeichneSprite liegt und dessen internes Z nicht
      // zurueckgibt. groesseFaktor(parcSpriteArg.groesse) ist fuer Bahn-Laeufer immer 1
      // (kein `.groesse`-Feld gesetzt), bleibt aber Teil der Formel fuer den Fall, dass sich
      // das aendert.
      if(parcTakeshi&&u.fertig==null){
        const prop=DISZIPLIN_PROP.takeshi, hp=prop.hand[parcRicht]||prop.hand[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,
          parcRicht,u.vizZustand||"laufen",(u.id??0)+1);
      }
      // STARTNUMMER-WESTE (DISZIPLIN_PROP["time-trial"], A3 55→80, Ziel 10, Opus-Plan
      // Top-Zehn-ueber-90 16.09. Abschnitt 5.1.a, NACHGEBESSERT nach Review an PR #952 --
      // s. Kommentar bei ZF_BRUST oben fuer den vollstaendigen Befund und die Begruendung
      // des Wechsels vom Kopf auf die Brust): sitzt wie das Startnummernband INNERHALB
      // desselben ctx.save/scale/restore-Blocks wie der Laeufer selbst -- erbt Position,
      // Kamera-Zoom und die M4-Duck-/Taumel-Ausschlaege automatisch mit, exakt wie beim
      // Startnummernband oben. `bahnRicht` (statt `parcRicht`, das nur fuer Takeshis
      // Routen-Tangente gilt) ist dieselbe blickAus()-Eingabe, die zeichneSprite() intern
      // fuer GENAU dieses parcSpriteArg berechnet -- Time-Trial kennt kein `route:true`
      // (anders als Takeshi), die Weste dreht sich also immer exakt mit dem Koerper, nie
      // eine zweite, potenziell abweichende Berechnung. `zfNeigung` ist dieselbe Zahl, die
      // zfTilt/zfHaltung zwei Zeilen oben fuer den Rumpf lesen -- die Weste zahlt auf GENAU
      // dasselbe Bild ein statt eine dritte, unabhaengige Neigungsquelle zu erfinden.
      if(BA().zeitfahren&&u.fertig==null){
        const prop=DISZIPLIN_PROP["time-trial"];
        const bahnRicht=blickAus(parcSpriteArg);
        const bp=prop.brust[bahnRicht]||prop.brust[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        const zfWestePhase=zfNeigung>0.05?"steigung":zfNeigung<-0.05?"abfahrt":"ebene";
        prop.zeichne(ctx,x-32*parcZ+bp.x*parcZ,y-46*parcZ+bp.y*parcZ,parcZ,bahnRicht,zfWestePhase);
      }
      // SPIKES (DISZIPLIN_PROP.spurt, A3 55→80, Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09.
      // Abschnitt 5.2): dieselbe Aufrufstelle/Anker-Formel wie beim Aero-Helm oben, mit dem
      // Fuss statt des Kopfes als Anker. `u.huerde>0` waehlt die Sprungphase -- dieselbe
      // Bedingung, die `parcHop` bei Takeshi und die neue `u.vizHuerde`-Pose unten fuer den
      // Sprung ueber die Huerde benutzen, damit Spikes und Koerper nie auseinanderlaufen.
      if(BA().spurt&&u.fertig==null){
        const prop=DISZIPLIN_PROP.spurt;
        const bahnRicht=blickAus(parcSpriteArg);
        const hp=prop.fuss[bahnRicht]||prop.fuss[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,bahnRicht,
          u.huerde>0?"huerde":"laufen");
      }
      ctx.restore();
      // SCHNAUFEN (Task #155): Atemwolken sammeln, gezeichnet werden sie nach der Schleife (s. dort).
      if(zfAufStrecke&&zfErsch>0.3&&(zfFokusU||u.leer))zfSchnaufListe.push({x,y,u,zfErsch});
      // ================== C6.2: BALANCE-RING (Broadcast-Optik-Recherche 27.09., Klasse A)
      // ==================
      // Konzept 5.3 (Climbing-Neubau, nicht gebaut) und Doku C6.2: "man sieht nicht, dass
      // jemand wackelt" -- `u.balance` (0..1, stepSpurt() senkt sie durch Steigung/leere
      // Puste/Kraftzug/Umsetzen, s. BAHN_ART.climbing.balanceSteigungGrad-Kommentar) wirkt
      // laengst auf den Duelldruck und die Grifferfolgschance, war aber nirgends abzulesen.
      // Reiner Lesezugriff auf ein bestehendes Motor-Feld, schreibt nichts, kein rr() --
      // derselbe Vertrag wie jede andere Zeichnung in dieser Funktion. Nur fuer Climbing
      // (`istWand()`) und nur, solange geklettert wird (kein Ring auf einer bereits
      // ausgestiegenen oder fertigen Figur, die ohnehin nicht mehr wackelt).
      if(istWand() && u.fertig==null && u.stolper<=0){
        const bal=u.balance??1;
        ctx.save();
        ctx.globalAlpha=0.85;
        ctx.lineWidth=2;
        // Ab 0,6 gelb, unter 0,4 rot und leicht zitternd (Doku: "ab 0,6 gelb, unter 0,4 rot
        // und zitternd") -- darueber ein ruhiger, kaum sichtbarer Ring, damit das Bild bei
        // guter Balance nicht unnoetig unruhig wird.
        const wackelt=bal<0.4;
        const jx=wackelt?Math.sin(buehneT*30+u.id)*1.6:0;
        ctx.strokeStyle=bal<0.4?"#ff5a4a":bal<0.6?"#f2d75a":"rgba(255,255,255,.30)";
        ctx.beginPath();
        ctx.arc(x+jx,y+2,15*sk,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0.06,bal));
        ctx.stroke();
        ctx.restore();
      }
      // DER STAB (A3/M-Ziel 6, DISZIPLIN_PROP.staffel/zeichneStab, s. dort): nur der
      // AKTUELLE Traeger zeigt ihn -- im Normalfall der gerade Laufende, waehrend der
      // 0,55-Sekunden-Uebergabe-Animation (stepStaffel, s. dort) eine Zwischenposition
      // zwischen Geber- und Nehmerhand. Reiner Lesezugriff auf viz*-Felder, die
      // ausschliesslich stepStaffel schreibt -- diese Zeichenfunktion selbst schreibt nichts.
      if(BA().staffel && u.aktiv){
        const prop=DISZIPLIN_PROP.staffel;
        // staffelBlickRichtung() statt hart Richtung 3 (Review-Fund PR #901, Befund 2, s.
        // Kommentar an der Funktion oben): waehrend u.stolper>0 (direkt nach einer
        // Uebergabe) faellt ein Seite-1-Laeufer auf Richtung 1 ("links") zurueck.
        const r=staffelBlickRichtung(u);
        const hp=prop.hand[r]||prop.hand[2];
        // Derselbe Massstab (sk) und dieselbe Transform-Mitte (x,y+16), mit der die Figur
        // gerade oben gezeichnet wurde (ctx.translate/scale-Block) -- reproduziert exakt,
        // wohin die Hand auf dem Bildschirm gerutscht ist, ohne den Canvas-Zustand selbst
        // dafuer erneut zu skalieren.
        const handPunkt=(px,py,skala,punkt)=>({x:px+skala*(punkt.x-32), y:(py+16)+skala*(punkt.y-62)});
        let stab=handPunkt(x,y,sk,hp);
        if(u.vizUebergabeT>0 && u.vizUebergabeGeberId!=null){
          const geber=LAEUFER.find(o=>o.id===u.vizUebergabeGeberId);
          if(geber){
            // DER STAB SCHWEBTE FREI (Chris' Meldung, s. PR-Beschreibung): `laeuferXY(geber)`
            // fragt `ovalPunkt()`, und die stellt einen Geber, der gerade erst uebergeben hat
            // (`geber.aktiv===false`, `geber.fertig` bleibt bis zum TEAM-Ziel null), genau wie
            // einen noch gar nicht gestarteten Laeufer in die Wechselzonen-Warteschlange im
            // Innenfeld (":26251", der Radius-/vx-Block) -- ein anderer Punkt als der, an dem
            // die Uebergabe wirklich stattfand. Die Interpolation unten startete deshalb an
            // dieser falschen Innenfeld-Position statt am echten Streckenpunkt, der Stab
            // schien freizuschweben, bevor er beim Nehmer "ankam". Der WIRKLICHE Uebergabepunkt
            // ist der Bahn-Punkt zu `geber.pos` (unveraendert seit dem Wechsel, s. stepSpurt
            // "u.aktiv=false; u.pos=u.beinBis") auf seiner LAUFSPUR (`ovalSpurR`, dieselbe
            // Formel wie ovalPunkt() fuer einen aktiven Laeufer nimmt, statt der
            // Innenfeld-Sonderbehandlung fuer Wartende). Reine Zeichenkorrektur -- liest nur
            // bestehende Felder, schreibt nichts, aendert nichts an wert()/rho.
            // 21.11. (Chris, Live: "der Stab fliegt herum"): der Stab startet jetzt an der HAND des
            // Gebers dort, wo der gerade GEZEICHNET wird (er bleibt nach der Uebergabe an der Linie
            // stehen und geht dann ins Innenfeld, s. ovalPunkt), statt an einem errechneten Bahnpunkt.
            const gp=(istOval()?laeuferXY(geber):null)||bahnPunkt(ovalAnteil(geber), ovalSpurR(OVAL_SPUR0+geber.bahnZ));
            const gsk=sk0;
            // staffelBlickRichtung() statt der alten Inline-Formel (dieselbe Korrektur wie
            // beim Nehmer oben) -- fuer den Geber war sie schon richtig, jetzt aus derselben
            // einen Quelle statt zweimal von Hand nachgebaut.
            const gr=staffelBlickRichtung(geber);
            const ghp=prop.hand[gr]||prop.hand[2];
            const geberStab=handPunkt(gp.x,gp.y,gsk,ghp);
            const t=1-u.vizUebergabeT/STAFFEL_UEBERGABE_DAUER;
            stab={x:geberStab.x+(stab.x-geberStab.x)*t, y:geberStab.y+(stab.y-geberStab.y)*t};
          }
        }
        prop.zeichne(ctx,stab.x,stab.y,sk,r,"halten");
      }
      // WINDSCHATTEN SICHTBAR MACHEN. Ohne Anzeige ist der Sog eine Zahl im Code —
      // man sieht nur, dass jemand schneller wird, und weiss nicht warum.
      if(u.imSchatten&&u.fertig==null){
        ctx.save();
        const g=ctx.createLinearGradient(x-30,y,x+6,y);
        g.addColorStop(0,"rgba(120,190,255,0)"); g.addColorStop(1,"rgba(120,190,255,.38)");
        ctx.fillStyle=g;
        ctx.beginPath();ctx.moveTo(x+6,y-9);ctx.lineTo(x-30,y-3);
        ctx.lineTo(x-30,y+3);ctx.lineTo(x+6,y+9);ctx.closePath();ctx.fill();
        ctx.restore();
      }
      // PUSTE als schmaler Balken unter den Fuessen — der Ersatz fuer den Lebensbalken
      // des Kampfes. Rot ab einem Fuenftel, weg wenn er im Ziel ist. SEIT 13.09. traegt
      // die Kachelleiste (renderKader) dieselbe Groesse: eine Leiste, drei Chassis; der
      // Name "Puste" ist Chris' Entscheidung und loest "Kraftreserve" ueberall ab.
      //
      // IM ZEITFAHREN DEUTLICHER (Chris' Fund 13.09., Punkt 4: "ausdauer muss besser
      // funktionieren"). Die Mechanik funktionierte schon — gemessen kam der Letzte des
      // Testrennens mit 0 % Reserve und dem "eingebrochen"-Vermerk ins Ziel, der Sieger
      // mit 58 % — aber 26x3 px unter zwoelf Figuren sind nicht zu lesen. Auf der
      // Einzelstart-Bahn (nur Time-Trial) ist der Balken darum breiter und hoeher, hat
      // eine Rahmenlinie und eine Marke bei einem Drittel Restreserve: DAS ist der Punkt,
      // ab dem `mued`/`leer` in tempoVon spuerbar zubeissen. Reine Zeichenarbeit.
      // SEITENANSICHT: zwoelf Balken uebereinander auf einer Strasse waeren wieder Salat -- dort zeigt nur
      // der Fokussierte, wer eingebrochen ist und wer unter ein Drittel Puste faellt den Balken.
      // FOLGEKAMERA (Rework 16.11.): den Balken tragen der Fokus (immer, mit Richtungspfeil und Wort) und wer
      // eingebrochen ist; die uebrigen im Bild bleiben schlank.
      if(u.fertig==null&&(zfSeiteAn?(zfWk<0&&(zfFokusU||u.leer)):!zfLabelAus)){
        // FARBEN UNVERAENDERT gruen / orange unter 20 % / rot — dieselbe Sprachregelung,
        // die docs/design/hockey-ausdauer-checks-konzept-13-09.md (Abschnitt 9.6, "Eine
        // Leiste, drei Chassis", Branch claude/hockey-ausdauer-konzept-13-09, noch nicht
        // gemergt) fuer ALLE bewegungsintensiven Disziplinen festschreiben will. Diese PR
        // macht die Leiste nur GROESSER und beschriftet sie im Fokus-Panel; die Skala
        // selbst bleibt bewusst die, auf die sich das Konzept einigt.
        const breit=!!BA().startAbstand;
        const bw=zfBlase?56:(breit?38:26), bh=zfBlase?7:(breit?5:3), a=Math.max(0,u.reserve/u.reserveMax);
        ctx.fillStyle="rgba(8,10,14,.55)";ctx.fillRect(x-bw/2,y+20,bw,bh);
        ctx.fillStyle=u.leer?"#c0504a":(a<0.2?"#d98b3a":"#5FD08A");
        ctx.fillRect(x-bw/2,y+20,bw*a,bh);
        if(breit){
          ctx.strokeStyle="rgba(8,10,14,.8)"; ctx.lineWidth=1;
          ctx.strokeRect(x-bw/2+0.5,y+20.5,bw-1,bh-1);
          // Marke bei 20 %: die Schwelle, ab der die Leiste umschlaegt — und ungefaehr
          // die Gegend, in der `mued`/`leer` in tempoVon spuerbar zubeissen.
          ctx.fillStyle="rgba(255,255,255,.45)";
          ctx.fillRect(x-bw/2+bw*0.2,y+20,1,bh);
        }
        // RICHTUNG DER PUSTE (Rework 16.11., s. stepZeitfahren 3b): steigt der Balken wieder -- im Windschatten
        // des eigenen Tempos, bergab, in der Verschnaufpause nach dem Einbruch --, steht es da, statt dass man
        // es am Balken erraten muss. Der Fokus bekommt es als Wort, ein eingebrochener Nebenmann als Pfeil.
        if(zfSeiteAn){
          const steigt=zfPusteSteigt(u), faellt=zfPusteFaellt(u);
          if(zfBlase||steigt){
            ctx.font="800 10.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
            ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
            const pz=zfBlase?("Puste "+Math.round(a*100)+" %"+(steigt?" ▲ erholt sich":(u.leer?" · schnauft":(faellt?" ▼":"")))):"▲";
            ctx.strokeText(pz,x,y+bh+33); ctx.fillStyle=steigt?"#7fe0a0":(u.leer?"#e0685f":(a<0.2?"#d98b3a":"#dfe4ee")); ctx.fillText(pz,x,y+bh+33);
            ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
          }
        }
        // TK-3: NERVEN SICHTBAR (broadcast-optik-bahn-27-09.md Abschnitt 5.3, "heute kommt
        // 'ausgeschieden' ohne Vorwarnung"). Eine zweite, schmale Leiste in Lila unter der
        // Puste -- reiner Lesezugriff auf u.nerven/u.nervenMax, dieselben Felder, die
        // tempoVon() und das Ausscheiden in stepSpurt laengst nutzen ("if(BA().nervenKosten
        // && u.nerven<=0)"), hier nur gezeichnet. Pulsiert unter 25 %, damit ein
        // bevorstehendes Ausscheiden ANGEKUENDIGT wird, statt aus dem Nichts zu kommen.
        if(BA().nervenKosten && u.nervenMax){
          const nb=Math.max(0,u.nerven/u.nervenMax);
          const vorAlpha=ctx.globalAlpha;
          if(nb<0.25)ctx.globalAlpha=vorAlpha*(0.55+0.45*Math.sin(rennT*10));
          ctx.fillStyle="rgba(8,10,14,.55)"; ctx.fillRect(x-bw/2,y+26,bw,3);
          ctx.fillStyle="#9b6fd6"; ctx.fillRect(x-bw/2,y+26,bw*nb,3);
          ctx.globalAlpha=vorAlpha;
        }
      }
      // STARTRAMPE (Chris' Fund 13.09., Punkt 1: "zum start laufen nicht alle gleichzeitig
      // los"). Der Einzelstart ist richtig und gewollt — er war nur nicht angesagt. Wer
      // noch wartet, bekommt jetzt einen sichtbaren Countdown ueber dem Kopf, in
      // ZUSCHAUsekunden (s. bahnSpanneAnzeige). `u.vizRampe` schreibt ausschliesslich
      // stepZeitfahren; jede andere Bahn laesst es undefined und diese Zeile aus.
      // QA 16.11. (Fix-Paket C): ab hier bis zur Zeile `if(zfBlase)zeichneZfBlase` steht NUR Beschriftung
      // (Startuhr, Zwischenzeit, Name, Plan, Burgpunkte, Platz). Die Texte werden vorgemerkt und
      // nach der Laeuferschleife gezeichnet (`bahnSpaeteTexte`) -- sonst malte jeder spaeter
      // gezeichnete Laeufer (Nachbarbahn, Staffel-Wartereihe, Takeshi-Pulk) seinen Sprite ueber die
      // Etiketten der frueheren. Position, Schrift, Farbe, Kontur und Deckkraft sind unveraendert.
      bahnTextAus=podLesbar&&u.seite!==0&&u.fertig==null&&!takeshiHaupt.has(u);
      if(podLesbar){
        // Marke in Teamfarbe (alle ausser Hauptdarstellern) bzw. Bodenring (eigenes Team): lesbar auch ohne Namen.
        const farbe=bahnSeitenFarbe(u.seite);
        if(bahnTextAus||u.raus){
          ctx.save(); ctx.globalAlpha=u.raus?0.45:1; ctx.fillStyle=farbe; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=1.5; ctx.lineJoin="round";
          ctx.beginPath(); ctx.moveTo(x-4.5,y-27); ctx.lineTo(x+4.5,y-27); ctx.lineTo(x,y-20); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
        }
        if(u.seite===0&&!u.raus&&u.fertig==null){
          ctx.save(); ctx.strokeStyle=farbe; ctx.globalAlpha=0.9; ctx.lineWidth=2;
          ctx.beginPath(); ctx.ellipse(x,y+17,12,4.2,0,0,6.283); ctx.stroke(); ctx.restore();
        }
      }
      ctx.fillText=bahnTextMerkF; ctx.strokeText=bahnTextMerkS;
      if(u.vizRampe>0&&!zfLabelAus&&!zfBlase){
        setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        const txt="Start in "+bahnZeitText(bahnSpanneAnzeige(u.vizRampe));
        ctx.strokeText(txt,x,y-19-bahnLabelDy); ctx.fillStyle="#e0c46a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // TT-1: ZWISCHENZEIT-TAFEL (broadcast-optik-bahn-27-09.md Abschnitt 2.3). Reine
      // Anzeige: `u.vizZzFlash` wird ausschliesslich in updateHudBahn() gesetzt (s. dort),
      // niemals in stepSpurt/stepZeitfahren -- ohne jede Rueckwirkung auf tempoVon()/rr()/
      // wert(). Dieselbe Bildschirmraum-Ankerung (y-19) wie der "Start in"-Countdown und
      // die Burgpunkte-/"Raus"-Zeile, die an dieser Stelle nur fuer andere Bahnen zeichnen.
      if(u.vizZzFlash && rennT<u.vizZzFlash.bis){
        const fz=u.vizZzFlash;
        const txt="ZZ"+(fz.ci+1)+" · "+(fz.neueBest?"BESTZEIT":(fz.rang+"."))+
          (fz.delta?(" · "+(fz.neueBest?"−":"+")+fmtDauer(Math.abs(fz.delta))):"");
        setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.strokeText(txt,x,y-19-bahnLabelDy);
        ctx.fillStyle=fz.neueBest?"#f2d75a":"#c0504a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      ctx.textAlign="center";
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      const txt=u.n.length>13?u.n.slice(0,12)+"…":u.n;
      const nameY=y-30-bahnLabelDy;
      if(!zfLabelAus&&!zfBlase&&!(u.fertig!=null&&BA().staffel&&hudErlebnisTraegtPod())&&!(zfSeiteAn&&u.fertig!=null)&&(!istHyroxHalle()||hyroxNamenIds.has(u.id))){
      ctx.strokeText(txt,x,nameY);ctx.fillStyle=bahnSeitenFarbe(u.seite);ctx.fillText(txt,x,nameY);
      bahnLabelSchwebeBoxen.push({x,y:nameY,halbBreite:ctx.measureText(txt).width/2+4});
      }
      // Der Rennplan steht dabei, damit man die Aufstellung im Rennen wiedererkennt.
      //
      // ER LIEST u.plan JEDES BILD NEU — deshalb braucht die Rennplan-Ansage hier gar
      // nichts Eigenes, um zu wirken: in dem Bild, in dem planWechsel() zugewiesen hat,
      // steht der neue Name ueber dem Kopf. Was dazukommt, ist nur die Aufmerksamkeit:
      // fuer ANSAGE_NACHLEUCHTEN Sekunden steht er fett und in der Ansage-Farbe, damit
      // man in einem Feld aus zwoelf Laeufern SIEHT, welcher gerade umgestellt hat.
      if(u.fertig==null&&!zfLabelAus&&!zfBlase&&!wartePulkNah&&!istHyroxHalle()){
        const frisch=u.ansageBei!=null&&(rennT-u.ansageBei)<ANSAGE_NACHLEUCHTEN;
        setzeFont(ctx,(frisch?"700 9px":"400 8px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
        const pl=((BA().plaene)[u.plan]||{}).label||"";
        const zus=frisch?" ◂ neu":(u.leer?" · leer":(u.imSchatten?" · Sog":""));
        ctx.strokeText(pl+zus,x,y-40-bahnLabelDy);
        ctx.fillStyle=frisch?ANSAGE_FARBE:(u.leer?"#c0504a":(u.imSchatten?"#78beff":"#8795A9"));
        ctx.fillText(pl+zus,x,y-40-bahnLabelDy);
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // BURGPUNKTE AM LAEUFER (Teil B.6 des Plans): laufend waehrend des Rennens neben
      // der Figur, im Ziel zusammen mit Platz und Zeit — dieselbe Zahl, die jetzt auch
      // MOTOREN["takeshis-castle"].wert() liest (s. dort).
      if(BA().takeshi&&u.fertig==null){
        // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, Review-Nachtrag 30.09.):
        // dieselbe Luecke wie beim f1()-Formatierer in bahnTeamstand() -- `.replace(/\.0$/,"")`
        // kuerzt nur eine ueberfluessige ".0" bei Ganzzahlen, ersetzt den verbleibenden
        // Punkt bei jedem Nicht-Ganzzahlwert aber nicht. Das lief laufend neben jeder
        // Figur mit, war deshalb die am haeufigsten sichtbare der sechs Fundstellen.
        const bpz="★ "+burgpunkte(u).toFixed(1).replace(/\.0$/,"").replace(".",",");
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
        ctx.strokeText(bpz,x+16,y-19-bahnLabelDy); ctx.fillStyle="#f2d75a"; ctx.fillText(bpz,x+16,y-19-bahnLabelDy);
        ctx.textAlign="center"; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // "RAUS" STATT STILLSCHWEIGEN (Opus-Review 27.09.): auf der Route gab es fuer einen
      // Ausgeschiedenen -- anders als fuer einen Finisher, s. Kommentar am Platz-Etikett
      // unten -- bislang gar keine Zeile, nur die stumme, unbewegte Figur (jetzt immerhin
      // gedimmt/entsaettigt, s. oben). Eigener, kurzer Hinweis statt des Burgpunkte-Labels
      // (das nur fuer `u.fertig==null` gilt und fuer Ausgeschiedene deshalb ohnehin fehlt).
      if(raus){
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
        ctx.strokeText("✕ Raus",x+16,y-19-bahnLabelDy); ctx.fillStyle="#8795A9"; ctx.fillText("✕ Raus",x+16,y-19-bahnLabelDy);
        ctx.textAlign="center"; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // EINGELAUFENE STEHEN AUF DER ROUTE OHNE TEXTZEILE im Burghof (Plan 6.1): zwoelf
      // Finisher waeren zwoelf Zeilen "Platz n · Zeit · ★" uebereinander auf dem Pflaster,
      // und die Ziffern stehen ohnehin in der Wertungstabelle daneben. Auf der geraden
      // Bahn (Spurt, Staffel, ...) bleibt die Zeile, dort stehen die Fertigen einzeln
      // gestaffelt rechts neben der Ziellinie.
      // ZEITSKALA-FIX (derselbe Fund wie beim Ticker oben, s. dortiger Kommentar): auch
      // dieses Etikett am Zieleinlauf schrieb `bahnZeit(u)` roh in Simulationssekunden.
      // `fmtZielzeit` liefert dieselbe gestreckte, minutenfaehige Zeit wie Ticker und
      // Wertungstabelle — inklusive der Einheit, das frueher separat angehaengte " s" faellt
      // deshalb weg.
      // TT-2: HOT SEAT statt "Platz n" (Abschnitt 2.3) -- "ein Schild 'HOT SEAT' und seine
      // Zeit". `hotSeat` (oben, dieselbe Bedingung wie beim Podest) gilt exklusiv Time-
      // Trial; jede andere Bahn bleibt bei ihrer alten "Platz n"-Zeile.
      if(zfSeiteAn&&u.fertig!=null&&!zfLabelAus){
        // Seitenansicht: nicht hier malen, sondern sammeln (Kollisionsvermeidung im Zielraum, s. zeichneZfZielEtiketten)
        zfZielListe.push({u,x,y,txt,hotSeat:hotSeat?1:0,platz,pt:hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u)):"Platz "+(platz+1)+" · "+fmtZielzeit(bahnZeit(u))});
      // STAFFEL IM HUD (29.11.): am Ziel der Runde stapelten sich zwoelf Zeilen "Platz n · Zeit" uebereinander;
      // Platz und Zeit je Team stehen in der Pod-Zeile des HUD, hier deshalb nur die Namen. Reine Anzeige.
      } else if(u.fertig!=null&&!istRoute()&&!istHyroxHalle()&&!zfLabelAus&&!(BA().staffel&&hudErlebnisTraegtPod())){const pt=hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u))
        :"Platz "+(rennFertig.indexOf(u)+1)+" · "+fmtZielzeit(bahnZeit(u))+
        // DEUTSCHES KOMMA (s. Kommentar am Burgpunkte-Etikett oben, dasselbe Muster hier
        // am Zieleinlauf-Etikett).
        (BA().takeshi?" · ★ "+burgwertung(u).toFixed(1).replace(/\.0$/,"").replace(".",","):"");
        const ptY=y-19-bahnLabelDy;
        ctx.strokeText(pt,x,ptY);ctx.fillStyle=hotSeat?"#f2d75a":"#e0c46a";ctx.fillText(pt,x,ptY);
        bahnLabelSchwebeBoxen.push({x,y:ptY,halbBreite:ctx.measureText(pt).width/2+4});}
      delete ctx.fillText; delete ctx.strokeText;
      if(zfBlase)zeichneZfBlase(u,x,y-(sk0-1)*46,zfNr.get(u.id),bahnLabelSchwebeBoxen);
      else if(zfFremd)zeichneZfNummer(u,x,y-(sk0*0.88-1)*46,zfNr.get(u.id));
    }
    }finally{ delete ctx.fillText; delete ctx.strokeText; }
    if(istHyroxHalle())zeichneHyroxArenaSchilder();
    if(bahnSpaeteTexte.length){
      ctx.save();
      for(const q of bahnSpaeteTexte){
        ctx.font=q.font; ctx.fillStyle=q.fs; ctx.strokeStyle=q.ss; ctx.lineWidth=q.lw; ctx.globalAlpha=q.ga;
        ctx.textAlign=q.ta; ctx.textBaseline=q.tb; ctx.lineJoin=q.lj;
        if(typeof q.fi==="string")ctx.filter=q.fi;
        (q.fuell?bahnTextOrigF:bahnTextOrigS).call(ctx,q.t,q.x,q.y);
      }
      ctx.restore();
    }
    if(zfSeiteAn)zeichneZfZielEtiketten(zfZielListe,bahnLabelSchwebeBoxen);
    // SCHNAUFEN (Seitenansicht, Task #155; Vorlage: das Durchschnaufen in public/szenen/time-trial/
    // standard.html). Echter Rennzustand statt Demo: ab `u.vizErschoepft`>0,3 (weich aus der Puste, s.
    // stepZeitfahren) steigen kleine Atemwolken vom Mund auf, bei `u.leer` (eingebrochen) dazu ein
    // Schweisstropfen. Eine echte STEHEN-BLEIBEN-Pause kennt die Mechanik nicht -- `u.leer` bremst nur
    // auf rund drei Viertel Tempo -- und wird hier deshalb nicht erfunden. Reine Zeichnung.
    for(const q of zfSchnaufListe){
      ctx.save();
      const ph=buehneT*1.5+q.u.id*0.37;
      for(let k=0;k<3;k++){
        const f=((ph+k/3)%1+1)%1;
        ctx.globalAlpha=Math.max(0,(1-f*0.9))*Math.min(1,q.zfErsch*1.5);
        ctx.fillStyle="#f4f7fa";ctx.strokeStyle="rgba(40,50,70,.55)";ctx.lineWidth=0.8;
        ctx.beginPath();ctx.arc(q.x+10+f*16,q.y-28-f*16,2.4+f*4,0,6.283);ctx.fill();ctx.stroke();
      }
      if(q.u.leer){
        const f=((ph*0.8)%1+1)%1;
        ctx.globalAlpha=Math.max(0,1-f);
        ctx.fillStyle="#9fd6ff";
        ctx.beginPath();ctx.ellipse(q.x-8-f*5,q.y-34+f*16,1.8,2.8,0,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha=1;   // s. `wartet`-Dimmung oben — nichts Nachfolgendes soll sie erben.
    // S-N5b STATIONSDUELL-TAFEL MIT SIEGER (Chris 10.11.: "hier steht immer was von duellen, die
    // sieht man aber gar nicht"). `spurtSaeule.aktiv` ist der STANDARD (true), die Tafel laeuft
    // also live. Vorher: zwei unabhaengige Rest-Stationsbalken ohne Ausgang. Jetzt EIN
    // Tauzieh-Balken (Heim links/orange, Gast rechts/blau), dessen Zeiger sich ueber die
    // Duelldauer zum Vorne-Liegenden schiebt (stationsDuellZug), dazu der entscheidende Skill der
    // Station; nach dem Ausgang ein Aufblitzen am Sieger und "NAME GEWINNT DAS DUELL" fuer
    // STATIONSDUELL_ANZEIGE_S Sekunden. Liest nur, schreibt nichts (s. stationsDuellSchritt).
    // HALLENRUNDE (Nahkamera/Hallenrunde-PRs): die Tafel haengt an festen 1-D-Stationspositionen
    // (`BA().hindernisse`/`camX()`) -- in der HYROX-Halle (`istHyroxHalle()`) stehen die Stationen
    // in eigenen 2-D-Zonen, dieselbe Formel wuerde an der falschen Stelle zeichnen. Deshalb hier
    // ausgesetzt wie schon die S-N5-Vorgaengertafel (`!istHyroxHalle()`); die Hallenrunde zeigt den
    // Stationsstand ueber ihre eigene Rangleiste/Ueberlagerung (zeichneHyroxUeberlagerung()).
    if(BA().spurt && spurtSaeule.aktiv && !istRoute() && !istHyroxHalle()){
      const SKILLWORT={TECHNIK:"TECHNIK",WENDIGKEIT:"WENDIGKEIT",WUCHT:"WUCHT"};
      const namen=BA().hindernisNamen||[];
      const stName=i=>namen[i]||("STATION "+(i+1));
      const schrift=(g,px)=>g+" "+px+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const farbe=s=>s===0?"#f2a03d":"#45b0c9";
      // ORT DER TAFEL: frueher 58 px UEBER der hoeheren der beiden Bahnen -- bei den oberen
      // Bahnen lag sie damit unter der Anzeigetafel (nachgemessen im Standbild). Jetzt rechts
      // neben der Station (dort ist die Bahn frei, beide stehen ja an der Station), auf halber
      // Hoehe zwischen den beiden Duellanten und in die Spielflaeche geklemmt; zwei duenne
      // Linien in Teamfarbe zeigen, WER gegen wen ringt.
      const tafelOrt=(st,a,b)=>({
        sx:Math.max(80,Math.min(W-80,camX(BA().hindernisse[st])+96)),
        sy:Math.max(72,Math.min(H-40,(bahnY(a.bahnZ)+bahnY(b.bahnZ))/2-8))});
      const verbinde=(sx,sy,o)=>{ const p=laeuferXY(o);
        ctx.strokeStyle=farbe(o.seite); ctx.lineWidth=1.2; ctx.globalAlpha=0.55;
        ctx.beginPath(); ctx.moveTo(p.x+6,p.y-14); ctx.lineTo(sx-70,sy+7); ctx.stroke(); ctx.globalAlpha=0.94; };
      const belegt=new Set();
      // 1) laufende Duelle: je Station die erste Paarung
      for(const a of LAEUFER){
        const b=a.seite===0?stationsDuellGegner(a):null;
        if(!b)continue;
        const st=STATIONSDUELL.get(a).station;
        if(belegt.has(st))continue; belegt.add(st);
        const {sx,sy}=tafelOrt(st,a,b);
        const zug=stationsDuellZug(a,b);            // + = Heim vorn
        const typ=stationsDuellTyp(st);
        ctx.save(); ctx.globalAlpha=0.94;
        verbinde(sx,sy,a); verbinde(sx,sy,b);
        ctx.fillStyle="rgba(8,10,14,.84)"; ctx.fillRect(sx-70,sy-13,140,40);
        ctx.textAlign="center"; setzeFont(ctx,schrift(700,8));
        ctx.fillStyle="#dfe4ee"; ctx.fillText("DUELL · "+stName(st)+(typ?" · "+(SKILLWORT[typ]||typ):""),sx,sy-3);
        // Tauzieh-Balken: Mitte = offen, Zeiger wandert zum Vorne-Liegenden.
        const bw=56, by=sy+4;
        ctx.fillStyle="rgba(242,160,61,.22)"; ctx.fillRect(sx-bw,by,bw,7);
        ctx.fillStyle="rgba(69,176,201,.22)"; ctx.fillRect(sx,by,bw,7);
        const zx=sx-buehneTauziehVersatz(zug,1,bw);
        ctx.fillStyle=zug>=0?farbe(0):farbe(1);
        ctx.fillRect(Math.min(sx,zx),by,Math.abs(zx-sx),7);
        ctx.fillStyle="#ffffff"; ctx.fillRect(zx-1.5,by-2,3,11);
        ctx.fillStyle="rgba(255,255,255,.5)"; ctx.fillRect(sx-0.5,by-1,1,9);
        setzeFont(ctx,schrift(600,7.5));
        ctx.textAlign="left"; ctx.fillStyle=zug>0.05?farbe(0):"#dfe4ee"; ctx.fillText(a.n.slice(0,11),sx-bw,by+18);
        ctx.textAlign="right"; ctx.fillStyle=zug<-0.05?farbe(1):"#dfe4ee"; ctx.fillText(b.n.slice(0,11),sx+bw,by+18);
        ctx.restore();
      }
      // 2) frisch entschiedene Duelle: Aufblitzen am Sieger + Siegerzeile
      const gezeigt=new Set();
      for(const u of LAEUFER){
        const z=STATIONSDUELL.get(u); const e=z&&z.letzter;
        if(!e||e.sieger!==u||gezeigt.has(e.station)||belegt.has(e.station))continue;
        const da=rennT-e.t; if(da<0||da>STATIONSDUELL_ANZEIGE_S)continue;
        gezeigt.add(e.station);
        const p=laeuferXY(u), {sx,sy}=tafelOrt(e.station,e.sieger,e.verlierer);
        const aus=Math.max(0,Math.min(1,(STATIONSDUELL_ANZEIGE_S-da)/0.4));
        ctx.save();
        if(da<0.4){
          const k=da/0.4;
          ctx.globalAlpha=1-k; ctx.strokeStyle=farbe(u.seite); ctx.lineWidth=3;
          ctx.beginPath(); ctx.arc(p.x,p.y-10,10+26*k,0,Math.PI*2); ctx.stroke();
          ctx.fillStyle="rgba(255,255,255,"+(0.55*(1-k)).toFixed(3)+")";
          ctx.beginPath(); ctx.arc(p.x,p.y-10,9*(1-k)+3,0,Math.PI*2); ctx.fill();
        }
        ctx.globalAlpha=aus;
        const z1=u.n.toUpperCase()+" GEWINNT DAS DUELL", z2=stName(e.station)+" · gegen "+e.verlierer.n+" · +Duell-PP";
        setzeFont(ctx,schrift(700,9.5)); const w1=ctx.measureText(z1).width;
        setzeFont(ctx,schrift(600,7.5)); const w2=ctx.measureText(z2).width;
        const bw=Math.max(w1,w2)/2+8;
        ctx.fillStyle="rgba(8,10,14,.86)"; ctx.fillRect(sx-bw,sy-13,bw*2,30);
        ctx.fillStyle=farbe(u.seite); ctx.fillRect(sx-bw,sy-13,3,30);
        ctx.textAlign="center";
        setzeFont(ctx,schrift(700,9.5)); ctx.fillStyle=farbe(u.seite); ctx.fillText(z1,sx,sy);
        setzeFont(ctx,schrift(600,7.5)); ctx.fillStyle="#dfe4ee"; ctx.fillText(z2,sx,sy+11);
        ctx.restore();
      }
    }
    // ST-2: STAND NACH JEDEM WECHSEL (broadcast-optik-bahn-27-09.md Abschnitt 4.3, "das
    // Gegenstueck zu TT-1"). Die Tafel haengt an der Position, an der der GEBENDE Laeufer
    // gerade steht -- `u.pos=u.beinBis` seit dem Wechsel (stepSpurt), also exakt die
    // Wechselzone, an der er den Stab abgegeben hat. `staffelWechselAnzeige` wird
    // ausschliesslich in updateHudBahn() gesetzt/erkannt (s. dort); diese Zeichnung liest
    // sie nur.
    if(BA().staffel && staffelWechselAnzeige && rennT<staffelWechselAnzeige.bis){
      const sw=staffelWechselAnzeige;
      const geber=LAEUFER.find(o=>o.seite===sw.seite&&o.bein===sw.bein-1);
      const swp=geber?laeuferXY(geber):{x:W/2,y:H*0.5};
      // Mit Marke (B4.4) in der Farbe der WECHSELNDEN Mannschaft, deren Abstand die Zeile nennt.
      const farbSeite=sw.netto!=null?sw.seite:sw.fSeite;
      const farbe=farbSeite==null?"#dfe4ee":(farbSeite===0?"#f2a03d":"#45b0c9");
      let zeile1="NACH BEIN "+sw.bein+(sw.fSeite==null?"":" · "+VEREIN[sw.fSeite].name+" +"+fmtDauer(sw.fDelta));
      let zeile2=sw.verlust==null?null:(sw.verpatzt?"VERPATZT +"+fmtDauer(sw.verlust):"Wechsel "+fmtDauer(sw.verlust));
      // B4.4 ABSTANDSUHR + B4.2 VORZEICHEN (Marke und Zug, nur mit Marke): der Abstand aus
      // Sicht der wechselnden Mannschaft ("+0,31 s" hinten, "−0,08 s" vorn, Ekiden-Muster)
      // und der Wechsel mit Vorzeichen und Marke. Reine Anzeige aus staffelWechselAnzeige.
      if(sw.netto!=null){
        if(sw.fSeite!=null)zeile1="NACH BEIN "+sw.bein+" · "+VEREIN[sw.seite].name+" "
          +(sw.fSeite===sw.seite?"−":"+")+fmtDauer(sw.fDelta);
        const markeWort=sw.marke==="angreifen"?"WEITE MARKE":sw.marke==="absichern"?"KURZE MARKE":"MARKE";
        zeile2=sw.patzer?"VERPATZT · "+markeWort+" +"+fmtDauer(Math.max(0,sw.netto))
          :markeWort+" "+(sw.netto<0?"−"+fmtDauer(-sw.netto)+" GEWONNEN":"+"+fmtDauer(sw.netto));
      }
      ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      setzeFont(ctx,"700 11px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.strokeText(zeile1,swp.x,swp.y-56); ctx.fillStyle=farbe; ctx.fillText(zeile1,swp.x,swp.y-56);
      if(zeile2){
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif");
        ctx.strokeText(zeile2,swp.x,swp.y-44);
        ctx.fillStyle=(sw.verpatzt||sw.patzer)?"#e0685f":(sw.netto!=null&&sw.netto<0?"#7fd18b":"#8795A9"); ctx.fillText(zeile2,swp.x,swp.y-44);
      }
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
    }
    // TT-3: GEISTERFAHRER (Abschnitt 2.3, "die Schwimm-Weltrekordlinie aus Runde 2,
    // uebersetzt ins Zeitfahren"). Auf der Spur des FOKUSSIERTEN Fahrers erscheint eine
    // senkrechte, halbtransparente Goldlinie dort, wo der Hot-Seat-Halter nach derselben
    // GEFAHRENEN Zeit war (bahnGeistPosition(), rein lesend). "Ohne einen ersten Finisher
    // gibt es keinen Geist" (Abschnitt 2.3): bahnHotSeat() liefert erst nach dem ersten
    // Zieleinlauf ueberhaupt etwas. Der Fokussierte selbst braucht keinen Geist auf sich
    // selbst -- exklusiv Time-Trial (`istRoute()`/`istOval()` sind hier ohnehin nie wahr).
    if(BA().startAbstand && bahnFokus!=null){
      const fok=LAEUFER.find(o=>o.id===bahnFokus);
      const hs=bahnHotSeat();
      if(fok && fok.fertig==null && hs && hs.u.id!==fok.id){
        const te=Math.max(0,rennT-(fok.startT||0));
        const frac=bahnGeistPosition(hs,te);
        // Seitenansicht (Task #155): der Geist steht auf der Strasse an dieser Stelle, nicht auf einer Spur.
        const gx=camX(frac), gy=zfSeiteAn?zfMitteY(frac)+5-16:bahnY(fok.bahnZ);
        if(gx>-20&&gx<W+20){
          ctx.save(); ctx.globalAlpha=0.75;
          ctx.strokeStyle="#f2d75a"; ctx.lineWidth=2; ctx.setLineDash([3,3]);
          ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx,gy+20); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx-4,gy-30); ctx.lineTo(gx+4,gy-30); ctx.closePath(); ctx.fill();
          ctx.textAlign="center"; setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif");
          ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
          // Seitenansicht: das Etikett weicht Blase und Zielraum-Etiketten aus (zfEtikPlatz), Marke und Linie bleiben am Ort
          let gtx=gx, gty=gy-33;
          if(zfSeiteAn){
            const gw=ctx.measureText("GEIST · "+hs.u.n).width+6, q=zfEtikPlatz(gx,gw,gty-9,11); gtx=q.cx; gty=q.y0+9;
            // wer ausweichen musste, behaelt eine feine Leitlinie zur Marke (wie bei den Zielraum-Etiketten)
            if(Math.abs(gtx-gx)>10||Math.abs(gty-(gy-33))>8){
              ctx.save(); ctx.strokeStyle="rgba(240,235,220,.4)"; ctx.lineWidth=1; ctx.setLineDash([]);
              ctx.beginPath(); ctx.moveTo(gtx,gty+3); ctx.lineTo(gx,gy-30); ctx.stroke(); ctx.restore();
              ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
            }
          }
          ctx.strokeText("GEIST · "+hs.u.n,gtx,gty); ctx.fillText("GEIST · "+hs.u.n,gtx,gty);
          // In dieselbe Kollisionsvermeidung wie Name/Platz aufgenommen (s. Kommentar an
          // bahnLabelSchwebeBoxen oben): der GEIST-Marker liegt haeufig direkt neben dem
          // fokussierten Laeufer, genau die Ueberlagerung aus Audit Bild 13 ("GEIST" ueber
          // "eingebrochen"/"fängt sich"). Schwebetexte weichen ihm dadurch aus.
          bahnLabelSchwebeBoxen.push({x:gtx,y:gty,halbBreite:ctx.measureText("GEIST · "+hs.u.n).width/2+4});
          ctx.restore(); setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
        }
      }
    }
    // AUSGEWAEHLT FUER EINE ANSAGE — und zwar ZULETZT gezeichnet, ueber allen Figuren.
    // Im Pulk (die Kamera zoomt bis 3,4x heran) malen die spaeter gezeichneten Sprites
    // sonst ueber die Marke des frueher gezeichneten Laeufers, und ausgerechnet im
    // dichten Feld — dort, wo man sie braucht — ist sie dann weg.
    //
    // Sie liegt am BODEN, nicht ueber dem Kopf: dort stehen schon Name (y-30) und Plan
    // (y-40), und die Bahnen liegen nur rund 30 px auseinander. Zwei Ringe statt eines
    // dicken — der aeussere hebt sich vor der hellen Bahn ab, der innere vor dem
    // dunklen Schatten darunter. Dazu ein kurzer Strich nach unten, damit die Marke
    // auch dann noch zu finden ist, wenn zwei Figuren uebereinanderstehen.
    const gewaehlt=bahnWahl==null?null:LAEUFER.find(u=>u.id===bahnWahl&&u.fertig==null);
    if(gewaehlt){
      const {x:gx,y:gy}=laeuferXY(gewaehlt);
      ctx.save();
      ctx.strokeStyle=ANSAGE_FARBE;ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(gx,gy+16,18,7.5,0,0,6.283);ctx.stroke();
      ctx.globalAlpha=0.65;ctx.lineWidth=1.4;
      ctx.beginPath();ctx.ellipse(gx,gy+16,12,5,0,0,6.283);ctx.stroke();
      ctx.globalAlpha=1;ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(gx,gy+24);ctx.lineTo(gx,gy+30);ctx.stroke();
      ctx.restore();
    }
    // PARTIKEL-EFFEKTE AUF DER BAHN (Item 1, s. Recherche-Dokument oben): dasselbe
    // EFFEKTE/zeichneEffekte, das draw() im Kampf am Ende aufruft, war auf der Bahn nie
    // verdrahtet -- effekt() wurde an den Chaos-Stellen in stepSpurt zwar schon gefuellt
    // (Rempler-Treffer/Ausweichen/Gedraenge, s. dort), aber nie gezeichnet. Vor den
    // Schwebetexten, damit ein Text nie unter einem frischen Effekt verschwindet --
    // dieselbe Reihenfolge wie im Kampf-draw().
    zeichneEffekte(1/60);
    // TEAM-FEIER STAFFEL (Konzept 3.3/2.4): Lichtblitz, Konfetti, Feuerwerk -- nach den
    // Figuren und vor den Schwebetexten (Zahlen bleiben lesbar). Ohne eigenen Anker (das
    // "finale" aus endstandVormerken()) kommt der Ursprung vom Schlusslaeufer der Seite, sonst
    // vom gerade laufenden Laeufer -- beide ueber staffelFeierAnker() unter das Bahn-HUD
    // gezogen; aus demselben Grund liegt das Feuerwerk-Band bei 0,50-0,68 H statt im oberen
    // Drittel (s. teamFeierEffekte). Nur Staffel; jede andere Bahn ruft das hier nicht.
    if(staffelFeier)teamFeierEffekte(s=>{
      const o=LAEUFER.find(l=>l.seite===s&&l.bein===(BA().jeSeite-1)&&l.fertig!=null)
        ||LAEUFER.find(l=>l.seite===s&&l.aktiv);
      return o?staffelFeierAnker(laeuferXY(o)):null;
    },{feuerwerkAb:0.50});
    // SCHWEBETEXTE. Sie fehlten auf der Bahn komplett: stepSpurt ruft schwebe() an acht
    // Stellen ("stolpert", "getackelt", "eingebrochen", "Stab weiter", "ausgeschieden"
    // ...), gezeichnet wurden sie aber nur im Kampf (draw), im Feldspiel und auf der
    // Buehne — draw() springt fuer die Bahn vorher mit `return` hier herein. Die
    // Ereignisse standen damit nur im Ticker, nie am Laeufer.
    //
    // Verankert am LAEUFER (_laeufer), nicht an den festen Koordinaten aus dem Moment
    // des Ereignisses: die Bahnkamera zoomt und schwenkt (kameraUpdate), ein fester
    // Punkt waere schon nach einem halben Sekundenbruchteil neben der Figur. Dieselbe
    // Loesung wie im Feldspiel (_spieler dort). Ohne Anker bleibt x/y als Rueckfall.
    // KOLLISIONSVERMEIDUNG FUER SCHWEBETEXTE (Broadcast-Audit Runde 2, Punkt 14, 30.09.,
    // dieselbe zweite Haelfte des Phase-5-Musters wie im Kampf, s. draw()s
    // floatPositionen-Kommentar dort): bislang gab es auf der Bahn UEBERHAUPT keine
    // Kollisionspruefung fuer Schwebetexte -- an einer Takeshi-Falle mit mehreren
    // gleichzeitig auftreffenden Laeufern ("gerammt"/"haelt stand"/"stolpert") lagen ihre
    // Schwebetexte deckungsgleich uebereinander. `bahnFloatPositionen` sammelt die bereits
    // versetzte Endposition jedes in DIESEM Frame gezeichneten Schwebetexts; kollidiert der
    // naechste (gleiche Bahn-Reihe UND ueberlappende gemessene Breite) mit einem schon
    // gezeichneten ODER mit einer der Name-/Platz-/GEIST-Boxen aus `bahnLabelSchwebeBoxen`
    // oben, wandert er eine Zeile weiter vom Kopf weg -- exakt dieselbe Bauart wie im Kampf,
    // nur dass hier Text rechtsbuendig NACH LINKS waechst (textAlign:"right") bzw. bei der
    // Ansage nach rechts, statt zentriert nach oben.
    const BAHN_FLOAT_DY_TOL=13,BAHN_FLOAT_ZEILENHOEHE=14,BAHN_FLOAT_SICHERHEIT=5;
    const bahnFloatPositionen=[];
    // AUSDUENNEN (29.11., Abgleich Arena-HUD Punkt 8): bei einem Puste-Einbruch mehrerer Fahrer standen bis zu acht
    // "eingebrochen"/"fängt sich" zugleich auf der Leinwand und deckten die Namensschilder. Gezeigt werden hoechstens
    // BAHN_FLOAT_MAX Schwebetexte, je gleichem Text hoechstens BAHN_FLOAT_JE_TEXT (Ansagen und kritische zuerst, dann die
    // frischesten); der Rest steht weiter im Ticker. Reine Anzeige: `floats` selbst bleibt unberuehrt.
    const BAHN_FLOAT_MAX=4,BAHN_FLOAT_JE_TEXT=2;
    const bahnFloatZeigen=new Set();
    {
      const jeText=new Map();
      const reihe=floats.slice().sort((a,b)=>(b.ansage?1:0)-(a.ansage?1:0)||(b.crit?1:0)-(a.crit?1:0)||b.life-a.life);
      for(const f of reihe){
        if(!f.ansage&&bahnFloatZeigen.size>=BAHN_FLOAT_MAX)continue;
        const n=jeText.get(f.txt)||0;
        if(!f.ansage&&n>=BAHN_FLOAT_JE_TEXT)continue;
        jeText.set(f.txt,n+1); bahnFloatZeigen.add(f);
      }
    }
    for(const f of floats){
      if(!bahnFloatZeigen.has(f))continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.ansage?ANSAGE_FARBE:f.crit?css("--crit"):css("--ink");
      setzeFont(ctx,(f.ansage?"800 17px":f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
      // SIE STEHEN NEBEN DEM KOPF, NICHT DARUEBER. Ueber dem Kopf ist die Spalte voll
      // (Name y-30, Plan y-40) — und zwoelf Laeufer liegen bei enger Kamera nur rund
      // 30 px auseinander, ein hoch gesetzter Text landet also im Namen des Laeufers
      // ZWEI BAHNEN WEITER OBEN. Seitlich ist Platz: die Bahn ist breit, und in einer
      // Spur laeuft nur einer. Die Ansage rechts, alles Uebrige links — so ueberdeckt
      // der Ruf nie das Ereignis, das ihn ausgeloest haben koennte.
      ctx.textAlign=f.ansage?"left":"right";
      let fx=f.x, fy=f.y;
      if(f._laeufer!=null){
        const u=LAEUFER.find(x=>x.id===f._laeufer);
        if(u){ const p=laeuferXY(u); fx=p.x+(f.ansage?20:-20);
               fy=p.y-22-((1-f.life)*14); }
      }
      const halbBreite=ctx.measureText(f.txt).width/2+BAHN_FLOAT_SICHERHEIT;
      let versatz=0,frei=false;
      while(!frei){
        frei=true;
        for(const p of bahnFloatPositionen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.fy)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(frei)for(const p of bahnLabelSchwebeBoxen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.y)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(!frei)versatz++;
      }
      fy-=versatz*BAHN_FLOAT_ZEILENHOEHE;
      bahnFloatPositionen.push({x:fx,fy,halbBreite});
      ctx.fillText(f.txt,fx,fy);
      ctx.globalAlpha=1;
    }
    zeichneStreckenband();
    if(bahnPodAnzeigeAktiv())zeichneBahnPodTafel();
  }

  // G-2: STRECKENBAND / COURSE STRIP (Abschnitt 7, "groesster Einzelnutzen ueber vier
  // Bahnen"). Ein schmaler Ueberblicksstreifen, der IMMER die ganze Strecke zeigt -- eine
  // eigene, lineare Positionsabbildung (`bandX`), unabhaengig von Kamera-Zoom/-Schwenk
  // (bewusst NICHT camX/camY, die genau daran haengen). Voreinstellung Abschnitt 9.4:
  // unten im Zeitfahren (oben steht dort schon das Hoehenprofil-Panel neben der Leinwand),
  // oben in den anderen drei (bei Takeshi ist unten ohnehin das Burgpunkte-Band). Reine
  // Anzeige, zuletzt gezeichnet (also immer oben auf dem Bild) -- liest nur Felder, die die
  // Simulation ohnehin fuehrt (u.pos/u.fertig/u.raus/BA().hindernisse/gesamtfortschritt),
  // schreibt nichts, ruft nie rr().
  function zeichneStreckenband(){
    const A=BA();
    if(A.startAbstand&&zfSeite()){ zeichneZfProfilstreifen(); zeichneZfKopf(); return; }
    const unten=!!A.startAbstand;                  // Zeitfahren: Band unten, sonst oben
    const rand=26, bx0=rand, bx1=W-rand, by=unten?H-13:13;
    const bandX=(frac)=>bx0+Math.max(0,Math.min(1,frac))*(bx1-bx0);
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.55)";
    ctx.fillRect(bx0-6,by-7,(bx1-bx0)+12,14);
    ctx.strokeStyle="rgba(255,255,255,.30)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(bx0,by); ctx.lineTo(bx1,by); ctx.stroke();
    if(A.staffel){
      // TEAM-FORTSCHRITT STATT EINZEL-LAEUFER (Abschnitt 7: "die Punkte zeigen den
      // Teamfortschritt (gesamtfortschritt(seite)), nicht den einzelnen Laeufer").
      const n=A.jeSeite||6;
      ctx.strokeStyle="rgba(255,225,120,.5)"; ctx.lineWidth=1;
      for(let i=1;i<n;i++){ const x=bandX(i/n); ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke(); }
      for(let seite=0;seite<bahnSeitenN();seite++){
        const x=bandX(gesamtfortschritt(seite));
        ctx.beginPath(); ctx.arc(x,by,4.5,0,6.283);
        ctx.fillStyle=bahnSeitenFarbe(seite); ctx.fill();
        ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineWidth=1; ctx.stroke();
      }
    } else {
      // STATIONEN/FALLEN/ZWISCHENZEITEN ALS STRICHE -- dieselbe Streckenliste, die die
      // Bahn selbst schon fuehrt (BA().hindernisse; Time-Trial zusaetzlich seine ZZ).
      // ARENA B: die Marken sitzen dort, wo die Wegtabelle die sieben Arbeitsabschnitte hat (Bogenlaenge s),
      // in der Farbe ihrer Gruppe -- sonst liefen Marken (gleichmaessig 0,14..0,86) und Laeuferpunkte (s)
      // auseinander.
      const arenaMarken=(bahnHyroxAktiv&&istHyroxHalle()&&HYROX_WEG)?HYROX_WEG.abschnitte.filter(q=>q.art==="arbeit"):null;
      const gBand={technik:"rgba(69,176,201,.95)", kletter:"rgba(242,160,61,.95)", kraft:"rgba(199,68,68,.95)"};
      if(arenaMarken){
        arenaMarken.forEach((q)=>{ const x=bandX((q.s0+q.s1)/2);
          ctx.strokeStyle=gBand[q.gruppe]||"rgba(255,255,255,.45)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x,by-5); ctx.lineTo(x,by+5); ctx.stroke(); });
      } else for(const frac of (A.hindernisse||[])){
        const x=bandX(frac);
        ctx.strokeStyle=A.takeshi?"rgba(220,190,120,.65)":"rgba(255,255,255,.45)"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(x,by-5); ctx.lineTo(x,by+5); ctx.stroke();
      }
      for(const frac of (A.zwischenzeiten||[])){
        const x=bandX(frac);
        ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.4;
        ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke();
      }
      { const x=bandX(1); ctx.strokeStyle="#fff"; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke(); }
      // LAEUFER-PUNKTE. `u.pos` ist bei allen vier Bahnen dieselbe 0..1-Streckengroesse
      // (auch auf Takeshis Route und im Zeitfahren, s. bahnHochrechnung()/bahnRangliste()),
      // deshalb genuegt EINE Formel statt einer Fallunterscheidung je Bahn-Art.
      // DER FUEHRENDE TRAEGT EINEN RING (Runde 2, Regel 6: Marker am Akteur) -- dieselbe ID,
      // die der Ticker fuer den Fuehrungswechsel schon fuehrt (bahnHotSeatId/
      // bahnFuehrenderId, s. updateHudBahn G-1), hier nur zusaetzlich sichtbar.
      const leaderId=A.startAbstand?bahnHotSeatId:bahnFuehrenderId;
      // HYROX-FAHRPLAN (Design-Dokument 7.8): mit aktivem Fahrplan sitzen die Laeuferpunkte
      // bei `hyroxZustand(u).s`, nicht bei `u.pos` -- sonst zeigte das Band (wie die
      // Rangleiste) vom Start an den Endstand (Abschnitt 2.2). Jede andere Bahn liest
      // weiterhin `u.pos` unveraendert.
      const hyroxFahrplanAktiv=bahnHyroxAktiv&&LAEUFER[0]&&LAEUFER[0].hyroxPlan;
      for(const u of LAEUFER){
        const x=bandX(Math.min(1,Math.max(0,hyroxFahrplanAktiv?hyroxZustand(u).s:u.pos)));
        // AUSGESCHIEDEN BLEIBT ALS GRAUES ✗ AN SEINER STELLE STEHEN (Abschnitt 7: "so sieht
        // man auch im Band, WO das Feld zerlegt wurde") -- exklusiv Takeshi, jede andere
        // Bahn kennt kein `u.raus`.
        if(A.takeshi&&u.raus){
          ctx.fillStyle="#8795A9"; setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
          ctx.fillText("✕",x,by+3); setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
          continue;
        }
        ctx.beginPath(); ctx.arc(x,by,u.id===leaderId?4.5:2.6,0,6.283);
        ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fill();
        if(u.id===leaderId){ ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.6; ctx.stroke(); }
      }
    }
    ctx.restore();
  }

