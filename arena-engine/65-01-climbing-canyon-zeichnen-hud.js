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
  // EIGENES GELAENDE JE GEBIET (07.12., docs/design/pixellab-kulissen-07-12.md): Eisfall und Halle haben eigene Waende (PixelLab, neu
  // gestaltet) und deshalb eigene Tabellen -- derselbe Routengraph des Motors, andere Orte im Bild. Eisfall: Einstieg an der glatten
  // Eiswand links, Engstelle = Querung der gefrorenen Saeule, Technikweg im Kamin neben der Saeule und ueber die Leiterbruecke zum
  // Couloir, Kraftweg unter dem Serac mit den Zapfen, Ausdauerweg an der rechten Flanke. Halle: Kamin ganz links, Einstiegsplatte,
  // Engstelle = Boulderblock-Passage, Technikweg ueber den Bogen und den Riss, Kraftweg unter dem Stufen-Ueberhang, Ausdauerweg auf der
  // roten Speed-Bahn. `band` bildet Motor-x auf Band und Boden ab (stueckweise linear, muss nicht steigen), `anker` die uebrigen Knoten,
  // `glocke` den Gipfel (Ziel-Aufstellung, Ausgang der naechsten Seilbruecke). Reine Anzeige: der Motor liest nichts davon.
  const CANYON_GELAENDE=[
    {band:CANYON_BAND_X, anker:CANYON_ANKER, glocke:[640,16]},
    {band:[[200,40],[342,76],[346,78],[405,112],[705,318],[720,332],[802,432],[915,455],[1180,655],[1512,774],[1600,790]], glocke:[742,22], boden:["#d7e8f4","#9dbcd9","#2c4566"], anker:{
      "762,318":[386,266], "738,296":[350,232], "808,296":[424,232],
      "1180,228":[670,236], "1014,206":[628,202], "998,150":[630,166], "1040,84":[690,114], "1075,60":[684,66],
      "1200,46":[712,44], "1328,14":[734,26], "1348,14":[742,22],
      "911,205":[455,205], "915,104":[455,110], "886,52":[486,36], "1062,58":[672,66],
      "1516,186":[776,190], "1512,64":[778,74], "1420,34":[768,34],
      "200,40":[40,74] }},
    {band:[[200,12],[342,48],[346,48],[405,90],[705,200],[720,208],[802,305],[915,372],[1180,560],[1512,752],[1600,790]], glocke:[640,20], boden:["#434a5c","#2c313f","#12141b",0], anker:{
      "762,318":[258,180], "738,296":[215,130], "808,296":[285,170],
      "1180,228":[548,240], "1014,206":[512,174], "998,150":[506,140], "1040,84":[520,86], "1075,60":[562,29],
      "1200,46":[596,24], "1328,14":[628,21], "1348,14":[652,22],
      "911,205":[385,212], "915,104":[397,110], "886,52":[400,50], "1062,58":[550,30],
      "1516,186":[752,200], "1512,64":[752,70], "1420,34":[720,36],
      "200,40":[12,37] }}];
  const canyonBandXg=(g,x)=>{
    const T=(CANYON_GELAENDE[g]||CANYON_GELAENDE[0]).band;
    if(x<=T[0][0])return T[0][1];
    for(let i=1;i<T.length;i++)if(x<=T[i][0]){ const [a,pa]=T[i-1],[b,pb]=T[i]; return pa+(pb-pa)*(x-a)/(b-a); }
    return T[T.length-1][1];
  };
  const canyonBandX=(x)=>canyonBandXg(0,x);
  function canyonBildPunkt(x,y){
    // Gebiet g der langen Route: dieselbe Tabelle, um g*IX nach rechts (Motor-x ab DX*g)
    let ix=0, g=0;
    if(x>=CANYON_LANG.DX){ g=Math.floor(x/CANYON_LANG.DX); x-=g*CANYON_LANG.DX; ix=g*CANYON_LANG.IX; }
    if(y===CANYON_WELT.BAND)return [canyonBandXg(g,x)+ix,CANYON_BILD.BAND];
    if(y===CANYON_WELT.BODEN)return [canyonBandXg(g,x)+ix,CANYON_BILD.FUSS];
    const a=(CANYON_GELAENDE[g]||CANYON_GELAENDE[0]).anker[Math.round(x)+","+Math.round(y)];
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
    "halle_griffe_rot","halle_griffe_blau","halle_griffe_gelb",
    // Uebergaenge der langen Route (PixelLab 07.12.): Seilbruecke je Luecke, Abseilstand je Gebiet, Seil und Seilende
    "uebergang_seilbruecke_canyon","uebergang_seilbruecke_eis","uebergang_abseilstand_eis","uebergang_abseilstand_halle","uebergang_seil","uebergang_seilende",
    "uebergang_portal_eis","uebergang_portal_halle","halle_buzzer","fx-climbing-buzzer-lite"];
  // je Uebergang zum Gebiet g: Bruecke ueber die Luecke und Abseilstand am Kopf des Gebiets
  const CANYON_UEBERGANG_BILD=[null,{bruecke:"uebergang_seilbruecke_canyon",stand:"uebergang_abseilstand_eis",portal:"uebergang_portal_eis"},
    {bruecke:"uebergang_seilbruecke_eis",stand:"uebergang_abseilstand_halle",portal:"uebergang_portal_halle"}];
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
      // Die Halle hat keinen Wandfuss (CANYON_SAETZE: fuss:null); nichts laden, was es nicht gibt.
      for(const n of CANYON_KULISSE){ if(n==="wandfuss"&&pre==="h2_")continue; const im=new Image(); im.src=kk+n+".png"; canyonBild[pre+n]=im; }
    }
    for(const n of CANYON_REQUISITEN_LANG){ const im=new Image(); im.src=r+n+".png"; canyonBild[n]=im; }
    for(const n of CANYON_REQUISITEN){ const im=new Image(); im.src=r+n+".png"; canyonBild[n]=im; }
  }
  const canyonDa=(n)=>{ const im=canyonBild[n]; return !!im&&im.complete&&im.naturalWidth>0; };
  const CANYON_WEG_FARBE={kraft:"#ff6a55", technik:"#5fa8ff", ausdauer:"#7ddc7a"};
  const CANYON_WEG_KUERZEL={kraft:"K", technik:"T", ausdauer:"A"};
  const CANYON_WEG_GRIFFE={kraft:"canyon_griffe_rot", technik:"canyon_griffe_blau", ausdauer:"canyon_griffe_gelb"};
  // VFX lite (PR #1632): Zellgroesse und Bildzahl je Blatt
  const CANYON_FX={kreide:["fx-climbing-kreide-lite",32,32,8], stein:["fx-climbing-steinschlag-lite",32,64,10], glocke:["fx-climbing-glocke-lite",64,64,10], buzzer:["fx-climbing-buzzer-lite",64,64,8]};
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
  const canyonGlocke=()=>{ if(!bahnCanyonLang)return CANYON_GLOCKE; const g=CANYON_LANG.N-1, gl=CANYON_GELAENDE[g].glocke; return [gl[0]+g*CANYON_LANG.IX,gl[1]]; };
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
      // Ausgang am Gipfel des vorigen Gebiets, Ankunft am Abseil-Kopf dieses Gebiets (beide aus den Gelaende-Tabellen)
      const gl=CANYON_GELAENDE[g-1].glocke, kopf=CANYON_GELAENDE[g].anker["200,40"];
      const x0=(g-1)*CANYON_LANG.IX+gl[0], y0=gl[1], x1=g*CANYON_LANG.IX+kopf[0], y1=kopf[1];
      const len=Math.hypot(x1-x0,y1-y0), U=CANYON_UEBERGANG_BILD[g]||{};
      const nb=U.bruecke&&canyonDa(U.bruecke)?canyonBild[U.bruecke]:null;
      ctx.save(); ctx.translate(x0,y0); ctx.rotate(Math.atan2(y1-y0,x1-x0));
      if(nb){
        // EINE Bruecke ueber die ganze Luecke: Massstab 0,75 bis 1; ist die Luecke kuerzer als das Bild, faellt die Mitte der Planken weg
        // (linke und rechte Haelfte mit den Pfosten bleiben). Die Planken liegen auf der Lauflinie (Figuren haengen 8 px durch, s. canyonSicht).
        const bw=nb.naturalWidth, bh=nb.naturalHeight, sk=Math.max(.75,Math.min(1,len/bw)), sicht=Math.min(bw,len/sk), halb=sicht/2;
        ctx.drawImage(nb,0,0,halb,bh,0,-bh*sk*.55,halb*sk,bh*sk);
        ctx.drawImage(nb,bw-halb,0,halb,bh,len-halb*sk,-bh*sk*.55,halb*sk,bh*sk);
      } else {
        const br=canyonSatzBild(g,"bruecke"), n=Math.max(1,Math.round(len/(br?br.naturalWidth:160))), w=len/n, h=br?br.naturalHeight*w/br.naturalWidth:24;
        for(let i=0;i<n;i++){ if(br)ctx.drawImage(br,i*w,-h*.4+4,w,h); else { ctx.fillStyle="#6b4a2b"; ctx.fillRect(i*w,4,w,4); } }
      }
      ctx.restore();
      // ABSEILSTELLE: Stand am Kopf, Seil bis zum Wandfuss, Seilende am Boden
      const lx=x1, top=y1+6, bot=CANYON_BILD.FUSS-4;
      const st=U.stand&&canyonDa(U.stand)?canyonBild[U.stand]:null, sl=canyonDa("uebergang_seil")?canyonBild.uebergang_seil:null;
      if(sl){ const sw=sl.naturalWidth*.8, sh=sl.naturalHeight*.8; ctx.save(); ctx.beginPath(); ctx.rect(lx-sw,top,sw*2,bot-top); ctx.clip();
        for(let y=top;y<bot;y+=sh)ctx.drawImage(sl,lx-sw/2,y,sw,sh); ctx.restore();
        if(canyonDa("uebergang_seilende")){ const se=canyonBild.uebergang_seilende; ctx.drawImage(se,lx+4,bot+4-se.naturalHeight*.7,se.naturalWidth*.7,se.naturalHeight*.7); }
      } else {
        const le=canyonSatzBild(g,"leiter");
        ctx.strokeStyle="rgba(40,24,18,.55)"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(lx-11,top); ctx.lineTo(lx-11,bot); ctx.moveTo(lx+11,top); ctx.lineTo(lx+11,bot); ctx.stroke();
        if(le){ const lh=le.naturalHeight*(30/le.naturalWidth), m=Math.max(1,Math.round((bot-top)/lh)), eh=(bot-top)/m; for(let i=0;i<m;i++)ctx.drawImage(le,lx-15,top+i*eh,30,eh+1); }
      }
      if(st){ const w=st.naturalWidth*.8, h=st.naturalHeight*.8; ctx.drawImage(st,lx-w/2,top-h*.45,w,h); }
    }
  }
  function zeichneCanyon(){
    if(!CANYON){ zeichneSpurt(); return; }
    // <hash-aus> Neue Buehne (65-05)
    if(climbingIsoAktiv()){ zeichneClimbingIso(); return; }
    // </hash-aus>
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
      if(e.typ==="ziel"){ A.glocke.schwung=1; A.glocke.t=uz; A.wellen.push({r:8,a:.9}); A.fx.push({art:LANG&&canyonDa("fx-climbing-buzzer-lite")?"buzzer":"glocke",x:canyonGlocke()[0],y:canyonGlocke()[1]-26,t:0}); }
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
    // Boden je Gebiet (07.12.): Schnee unter dem Eisfall, Hallenboden unter der Halle -- der Canyon-Sand endet in der Luecke vor dem Eisfall
    for(let g=1;g<NG;g++){ const bf=CANYON_GELAENDE[g].boden; if(!bf)continue;
      const x0=g*IX-(bf[3]==null?(IX-CANYON_BILD.B)/2:bf[3]), b2=ctx.createLinearGradient(0,FUSS-4,0,FUSS+160); b2.addColorStop(0,bf[0]); b2.addColorStop(.25,bf[1]); b2.addColorStop(1,bf[2]);
      ctx.fillStyle=b2; ctx.fillRect(x0,FUSS-2,g===NG-1?IX+900:IX+60,300); }
    for(let g=0;g<NG;g++){ const wim=canyonWandGlatt(canyonWandGlatt(canyonSatzBild(g,"wand")||(canyonDa("wand")?canyonBild.wand:null))), ox=g*IX;
      if(wim)ctx.drawImage(wim,ox,0,CANYON_BILD.B,WH);
      else { ctx.fillStyle="#a8643a"; ctx.fillRect(ox,20,CANYON_BILD.B,WH-20); }
      const fim=canyonSatzBild(g,"fuss")||(g===0?null:null);
      if(g===0){ if(canyonDa("wandfuss")){ ctx.drawImage(canyonBild.wandfuss,150,FUSS-50,400,57); ctx.drawImage(canyonBild.wandfuss,420,FUSS-44,400,57); } }
      else if(fim){ // Wandfuss durchgehend von der Mitte der linken Luecke bis zur Kante der naechsten Wand (07.12.: endete vorher mitten in der Luecke in der Luft)
        ctx.save(); ctx.beginPath(); ctx.rect(ox-(IX-CANYON_BILD.B)/2,FUSS-60,IX+(IX-CANYON_BILD.B)/2,90); ctx.clip();
        ctx.drawImage(fim,ox-120,FUSS-46,400,57); ctx.drawImage(fim,ox+150,FUSS-50,400,57); ctx.drawImage(fim,ox+420,FUSS-44,400,57); ctx.drawImage(fim,ox+690,FUSS-47,400,57);
        ctx.restore(); }
    }
    // FUGE zwischen den Waenden (lange Route): die Randstreifen beider Waende, gestreckt und nach innen abgedunkelt -- kein Panorama-Kasten in der Luecke
    for(let g=1;g<NG;g++){
      const lw=canyonWandGlatt(canyonSatzBild(g-1,"wand")||(canyonDa("wand")?canyonBild.wand:null)), rw=canyonWandGlatt(canyonSatzBild(g,"wand")||(canyonDa("wand")?canyonBild.wand:null));
      const gx=(g-1)*IX+CANYON_BILD.B, gb=IX-CANYON_BILD.B;
      // UEBERGANGSSTUECK (PixelLab 07.12., Nachtrag): ein eigenes Bild in der Luecke, 30 px ueber den Rand jeder Wand, statt der gestreckten
      // Randstreifen -- Sandstein geht in Eis ueber, die Eiskante trifft die Aussenwand der Halle. Fehlt es, bleibt die alte Fuge.
      const pn=(CANYON_UEBERGANG_BILD[g]||{}).portal;
      if(pn&&canyonDa(pn)){ const pim=canyonBild[pn]; ctx.drawImage(pim,gx+gb/2-pim.naturalWidth/2,0,pim.naturalWidth,WH); continue; }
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
      if(g===0){
      gl(620,290,620,212,3,"kraft",5); gl(612,198,512,190,5,"kraft",7);
      gl(484,170,500,80,4,"kraft",9); gl(770,290,770,212,3,"ausdauer",11);
      gl(302,290,304,186,4,"technik",3);
      } else {
        // Gebiete 2 und 3: dieselben Griffreihen, an den Knoten des eigenen Gelaendes
        const an=CANYON_GELAENDE[g].anker, bx=(x)=>canyonBandXg(g,x), q=(k)=>an[k];
        const ga=(a,b,n,k,sa)=>gl(a[0],a[1]-8,b[0],b[1]-8,n,k,sa);
        ga([bx(1180),BAND],q("1180,228"),3,"kraft",5); ga(q("1180,228"),q("1014,206"),4,"kraft",7); ga(q("998,150"),q("1040,84"),4,"kraft",9);
        ga([bx(1512),BAND],q("1516,186"),4,"ausdauer",11); ga(q("1516,186"),q("1512,64"),5,"ausdauer",15);
        ga([bx(915),BAND],q("911,205"),4,"technik",3); ga(q("911,205"),q("915,104"),4,"technik",17);
        for(const K of alle){ const wg=K.weg; if(wg==="technik"&&CANYON_P.kaminStart)continue; const lx=bx(canyonLaneSx(K,false)); griffLinie(lx+ox,FUSS-14,lx+ox,BAND+10,6,gr[wg]||CANYON_WEG_GRIFFE[wg],K.u.id*977+13+g*57); }
      }
    }
    // Requisiten hinter den Figuren
    if(canyonDa("canyon_kiefer"))ctx.drawImage(canyonBild.canyon_kiefer,8,BAND-73,48,75);
    if(canyonDa("canyon_rastpodest_schraeg")){ const rx=canyonBandX(470); ctx.drawImage(canyonBild.canyon_rastpodest_schraeg,rx-30,BAND-40,60,43); }
    if(canyonDa("canyon_wegweiser"))ctx.drawImage(canyonBild.canyon_wegweiser,410,BAND-34,84,36);
    if(canyonDa("canyon_strickleiter"))ctx.drawImage(canyonBild.canyon_strickleiter,753,64,35,120);
    if(canyonDa("canyon_startbogen"))ctx.drawImage(canyonBild.canyon_startbogen,canyonBandX(555)-63,FUSS-80,126,80);
    for(let g=1;g<NG;g++){ const ox=g*IX;   // Gebiete 2 und 3: dieselben Stellen, eigene Requisiten
      const an=CANYON_GELAENDE[g].anker, l0=an["1516,186"], l1=an["1512,64"], le=canyonSatzBild(g,"leiter");
      canyonProp(canyonSatzBild(g,"baum"),ox+24,BAND+2,36);
      canyonProp(canyonSatzBild(g,"rast"),ox+canyonBandXg(g,470),BAND+3,60);
      canyonProp(canyonSatzBild(g,"wegw"),ox+canyonBandXg(g,915)+50,BAND+2,72);
      canyonProp(canyonSatzBild(g,"start"),ox+canyonBandXg(g,555),FUSS,126);
      if(le)ctx.drawImage(le,ox+(l0[0]+l1[0])/2-14,l1[1]-6,28,l0[1]-l1[1]+8);   // Leiter des Ausdauerwegs zwischen ihren zwei Knoten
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
    for(let g=0;g<NG;g++)for(const b of CANYON_P.buchten){ const x0=canyonBandXg(g,b[0])+g*IX, x1=canyonBandXg(g,b[1])+g*IX; ctx.fillStyle="rgba(240,195,90,.25)"; ctx.fillRect(Math.min(x0,x1),BAND+2,Math.abs(x1-x0),3); }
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
    for(let g=1;g<NG;g++){ const an=CANYON_GELAENDE[g].anker, a=an["886,52"], b=an["1062,58"], br=canyonSatzBild(g,"bruecke");   // Bruecke des Technikwegs zwischen ihren Knoten
      if(br){ const len=Math.hypot(b[0]-a[0],b[1]-a[1])+16, bh=br.naturalHeight*Math.min(1,len/br.naturalWidth);
        ctx.save(); ctx.translate(g*IX+a[0],a[1]); ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])); ctx.drawImage(br,-8,-bh*.45,len,bh); ctx.restore(); } }
    // Glocke
    A.glocke.schwung*=Math.exp(-dt*1.6);
    ctx.save(); ctx.translate(canyonGlocke()[0],canyonGlocke()[1]-58); ctx.fillStyle="#3b2216"; ctx.fillRect(-2,6,4,56);
    ctx.rotate(Math.sin((uz-A.glocke.t)*13)*A.glocke.schwung*.5);
    if(LANG&&canyonDa("halle_buzzer")){ ctx.rotate(-Math.sin((uz-A.glocke.t)*13)*A.glocke.schwung*.5);   // Halle: Buzzer statt Glocke (steht fest, federt beim Anschlag)
      ctx.drawImage(canyonBild.halle_buzzer,-18,-2+A.glocke.schwung*3,36,34); }
    else if(canyonDa("canyon_glocke"))ctx.drawImage(canyonBild.canyon_glocke,-17,-4,34,37); else { ctx.fillStyle="#d8a640"; ctx.beginPath(); ctx.arc(0,14,11,Math.PI,0); ctx.fill(); }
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
    // <hash-aus>
    if(climbingIsoAktiv()&&!ciProbeLaeuft)return ciHudProbe();
    // </hash-aus>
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
    // <hash-aus>
    if(climbingIsoAktiv())return ciSchirmXY(u);
    // </hash-aus>
    const K=CANYON&&CANYON.K.get(u.id), A=canyonAnzeige&&canyonAnzeige.fuer===CANYON?canyonAnzeige:null;
    if(!K||!A)return {x:W/2,y:H/2};
    const p=canyonBildOrt(K);
    return {x:(p.x-A.kam.x)*A.kam.z+W/2, y:(p.y-30-A.kam.y)*A.kam.z+H/2};
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen, Aufruf dort an derselben Stelle als
  // `if(istWand() && u.fertig==null && u.stolper<=0)climbingBalanceRingZeichnen(u,x,y,sk);`. Reine Zeichnung.
  function climbingBalanceRingZeichnen(u,x,y,sk){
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

