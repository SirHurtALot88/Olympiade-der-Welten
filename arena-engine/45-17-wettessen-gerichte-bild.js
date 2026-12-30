  // <hash-aus> ================== WETTESSEN: DIE GERICHTE AUF DEM TISCH (27.12.) ==================
  // Bild zu 40-22 in der Festhalle (45-16). Reine Anzeige: liest u.runden[].ger und den Rundenfortschritt, kein rr().
  // Ablauf einer Runde: die drei Gerichte kommen ueber das Band an jeden Platz, der Esser ueberlegt, nimmt genau eines (die
  // anderen bleiben stehen und fahren am Ende weg), isst es Bissen fuer Bissen. Leerer Teller = Punkte. Sonst bleibt der Rest liegen.
  const WE_GB=Object.freeze({
    breite:Object.freeze({klein:0.25, mittel:0.29, gross:0.35, riesig:0.42}),   // Meter auf dem Tisch
    // drei Plaetze nebeneinander (auf dem Schirm waagerecht) auf dem Tischset vor jedem Esser
    reihe:0.23, mitte:0.38, essY:0.50, bissen:12, zoom:2.6, happen:3, nahAb:0.15, nahBis:0.98,
    farbe:Object.freeze({normal:"#f4ead0", scharf:"#ff6b4a", eklig:"#9ee05a", zaeh:"#d8a25a"})
  });
  const weGbSt={bild:Object.create(null), form:new WeakMap(), biss:new Map()};
  const weGbAktiv=()=>!!(TEILNEHMER[0]&&TEILNEHMER[0].runden&&TEILNEHMER[0].runden[0]&&TEILNEHMER[0].runden[0].ger);
  function weGbBild(datei){
    let im=weGbSt.bild[datei];
    if(!im){ im=weGbSt.bild[datei]=engineBild("../sprites/arena/wettessen/gerichte/"+datei+".png"); im.addEventListener("load",()=>{ try{ if(!running)draw(); }catch(e){} }); }
    return (im.complete&&im.naturalWidth>0)?im:null;
  }
  // Sichtbarer Ausschnitt eines Bildes (die Dateien haben Rand).
  function weGbForm(im){
    let f=weGbSt.form.get(im); if(f)return f;
    f={x:0,y:0,w:im.naturalWidth,h:im.naturalHeight};
    try{
      const c=document.createElement("canvas"); c.width=f.w; c.height=f.h; const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
      const d=g.getImageData(0,0,f.w,f.h).data; let x0=f.w,x1=0,y0=f.h,y1=0;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>40){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
      if(x1>x0)f={x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
    }catch(e){}
    weGbSt.form.set(im,f); return f;
  }
  // Angebissen: von rechts werden runde Bissen herausgenommen. `stufe` 0 (ganz) bis WE_GB.bissen (leer). Aus dem fertigen Bild.
  function weGbAngebissen(datei,im,stufe){
    if(stufe<=0)return im;
    const key=datei+":"+stufe; let c=weGbSt.biss.get(key); if(c)return c;
    const f=weGbForm(im); c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
    const g=c.getContext("2d"); g.drawImage(im,0,0);
    g.globalCompositeOperation="destination-out";
    const kante=f.x+f.w*(1-stufe/WE_GB.bissen), r=Math.max(3,f.h/7);
    g.fillRect(kante+r*0.5,0,c.width,c.height);
    for(let i=0,y=f.y;y<f.y+f.h+r;i++,y+=r*1.35){ g.beginPath(); g.arc(kante+r*(i%2?0.75:0.35),y,r,0,6.2832); g.fill(); }
    weGbSt.biss.set(key,c); return c;
  }
  // Ein Gericht mit Teller, Mitte (x, y) in Weltmetern. `rest` 1 = ganz, 0 = leer.
  function weGbGericht(k,g,x,y,rest,alpha,mitTeller){
    const im=weGbBild(g.bild), p=wiP(k,x,y,WI.HOCH), br=k.T*WE_GB.breite[g.s];
    ctx.save(); ctx.globalAlpha=alpha==null?1:alpha; ctx.imageSmoothingEnabled=false;
    const eigen=g.id==="ferkel"||g.id==="torte"||g.id==="pfannkuchen", teller=weGbBild("teller2");
    if(teller&&mitTeller&&(!eigen||rest<=0)){ const f=weGbForm(teller), tw=br*1.12, th=tw*f.h/f.w; ctx.drawImage(teller,f.x,f.y,f.w,f.h,p[0]-tw/2,p[1]-th*0.55,tw,th); }
    if(im&&rest>0){
      const f=weGbForm(im), s=Math.min(br/f.w,k.T*0.62/f.h), w=f.w*s, h=f.h*s;
      const stufe=Math.max(0,Math.min(WE_GB.bissen-1,Math.round((1-rest)*WE_GB.bissen)));
      ctx.drawImage(weGbAngebissen(g.bild,im,stufe),f.x,f.y,f.w,f.h,p[0]-w/2,p[1]-h*0.82,w,h);
    }
    ctx.restore();
    return p;
  }
  // Was der Esser gerade tut.
  function weGbStand(u){
    const ri=u.aktuell, r=ri>=0&&u.runden?u.runden[ri]:null; if(!r||!r.ger)return null;
    const ph=weGerPhase(), G=r.ger, g=G.wahl?WE_GER_ANGEBOT[ri][G.wahl-1]:null;
    let lage="waehlt", rest=1, hand=0;
    if(G.pause)lage="pause";
    else if(ph>=G.start){
      if(!g)lage="laesst";
      else {
        const ende=r.punkte?G.fertig:(G.ende||0.86);
        const p=Math.max(0,Math.min(1,(ph-G.start)/Math.max(0.05,ende-G.start)));
        lage=ph<ende?"isst":r.punkte?"leer":G.spei?"spei":"voll";
        const soll=r.punkte?1:1-G.rest;   // so viel verschwindet insgesamt
        if(lage==="isst"){
          const n=Math.min(WE_GB.happen-1,Math.floor(p*WE_GB.happen)), teil=p*WE_GB.happen-n;
          hand=Math.sin(Math.PI*Math.max(0,Math.min(1,(teil-0.12)/0.76)));   // 0 = auf dem Teller, 1 = am Mund
          rest=1-soll*(n+(teil>0.5?1:0))/WE_GB.happen;
        } else rest=1-soll;
      }
    }
    return {r,ri,ph,G,g,lage,rest,hand};
  }
  // Fuer die Figur (wiEsser): beissen, zuruecklehnen, anlaufen, Eimer.
  function weGbAkt(u,i){
    const st=weGbStand(u);
    if(!st||done)return {pause:false,mauer:false,griff:null};
    const isst=st.lage==="isst";
    return {pause:st.lage==="voll"||st.lage==="spei"||st.lage==="pause", mauer:false, griff:isst?((st.ph*17+i*0.31)%1):null,
      farbe:isst&&st.g.art==="scharf"?"sepia(.7) hue-rotate(-35deg) saturate(2.6)"
        :(isst&&(st.g.art==="eklig"||st.G.wuergt))||st.lage==="spei"||st.lage==="pause"?"sepia(.8) hue-rotate(55deg) saturate(1.8)":null,
      eimer:st.lage==="spei"||st.lage==="pause"};
  }
  // Der eine Balken am Platz: die Puste (innerer Widerstand, leer = es kommt hoch). Den Fortschritt zeigt das Gericht selbst.
  function weGbPuste(x,y,u){
    const st=weGbStand(u); if(!st)return;
    const G=st.G, t=st.lage==="waehlt"?0:Math.max(0,Math.min(1,(st.ph-G.start)/0.6));
    const v=(G.pusteVor+(G.puste-G.pusteVor)*t)/100, h=34, b=6;
    ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(x,y,b,h);
    ctx.fillStyle=v>0.55?"#6fc3ff":v>0.28?"#f2c14e":"#e6432e"; ctx.fillRect(x,y+h*(1-v),b,h*v);
    ctx.strokeStyle=v<=0.28?"#ff8a80":"rgba(0,0,0,.6)"; ctx.lineWidth=1; ctx.strokeRect(x,y,b,h);
  }
  // Die Gerichte einer Reihe (vorn = Gast).
  function weGbTisch(k,vorn){
    const seite=vorn?1:-1;
    k.paare.forEach((p,i)=>{
      const u=vorn?p.gast:p.heim; if(!u)return;
      const st=weGbStand(u); if(!st)return;
      const x=wiSitzX(k,i), angebot=WE_GER_ANGEBOT[st.ri], ph=st.ph;
      const an=Math.min(1,ph/0.10), weg=done?0:Math.max(0,(ph-0.90)/0.10);   // kommt ueber das Band, Uebriges faehrt weg
      weGbSet(k,x,seite,vorn);
      for(let j=0;j<3;j++){
        const g=angebot[j], d=(j-1)*WE_GB.reihe, gx=x+d, gy=seite*WE_GB.mitte-d, genommen=st.G.wahl===j+1&&ph>=st.G.start;
        if(genommen){
          const t=Math.min(1,(ph-st.G.start)/0.06), tx=gx+(x-gx)*t, ty=gy+(seite*WE_GB.essY-gy)*t;
          weGbGericht(k,g,tx,ty,st.lage==="leer"||st.hand>0.25?0:st.rest,1,true);
          continue;
        }
        if(weg>=1)continue;
        const q=weGbGericht(k,g,gx-(1-an)*1.6+weg*1.6,gy*an,1,(ph>=st.G.start?0.55:1)*(1-weg),false);
        // Kurz vor dem Zugreifen leuchtet die Wahl auf.
        if(st.G.wahl===j+1&&ph>st.G.start-0.07&&ph<st.G.start){ ctx.strokeStyle="#ffd45a"; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(q[0],q[1],k.T*0.15,k.T*0.09,0,0,6.2832); ctx.stroke(); }
      }
    });
  }
  // Tischset in der Teamfarbe: so sieht man, was zu wem gehoert.
  function weGbSet(k,x,seite,vorn){
    const e=[[x-0.40,seite*0.17],[x+0.40,seite*0.17],[x+0.40,seite*0.66],[x-0.40,seite*0.66]].map(q=>wiP(k,q[0],q[1],WI.HOCH));
    ctx.save(); ctx.beginPath(); e.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath();
    ctx.fillStyle="#a8854f"; ctx.fill(); ctx.strokeStyle=css(vorn?"--away":"--home"); ctx.lineWidth=2; ctx.stroke(); ctx.restore();
  }
  // Das Essen in der Hand: nach allen Figuren gezeichnet, damit man sieht, wie es vom Teller zum Mund geht.
  function weGbHand(k,schilder){
    if(done)return;
    for(const s of schilder){
      const st=weGbStand(s.u); if(!st||st.lage!=="isst"||st.hand<=0.25||st.rest<=0)continue;
      const im=weGbBild(st.g.bild); if(!im)continue;
      const i=k.paare.findIndex(p=>p.heim===s.u||p.gast===s.u); if(i<0)continue;
      const vorn=k.paare[i].gast===s.u, seite=vorn?1:-1;
      const t=(st.hand-0.25)/0.75, teller=wiP(k,wiSitzX(k,i),seite*WE_GB.essY,WI.HOCH), mund=[s.x+(vorn?-4:4),s.kopf+k.T*0.33];
      const f=weGbForm(im), br=k.T*Math.max(0.30,WE_GB.breite[st.g.s]*1.1), m=Math.min(br/f.w,k.T*0.5/f.h)*(1-0.15*t), w=f.w*m, h=f.h*m;
      const x=teller[0]+(mund[0]-teller[0])*t, y=teller[1]+(mund[1]-teller[1])*t;
      const stufe=Math.max(0,Math.min(WE_GB.bissen-1,Math.round((1-st.rest)*WE_GB.bissen)));
      ctx.save(); ctx.imageSmoothingEnabled=false;
      ctx.drawImage(weGbAngebissen(st.g.bild,im,stufe),f.x,f.y,f.w,f.h,x-w/2,y-h/2,w,h);
      if(t>0.85){ ctx.fillStyle="#f4ead0"; for(const [dx,dy] of [[-0.55,0.45],[0.5,0.6],[0.05,0.8]])ctx.fillRect(x+dx*w,y+dy*h,2,2); }   // Kruemel
      ctx.restore();
    }
  }
  // DIE GESCHICHTE DER RUNDE: ein Hauptesser (Uebergeben, Uebernommen, Pause, der groesste Brocken, das Stehenlassen) und sein
  // Nachbar am Tisch als Gegenbild. Die Kamera bleibt vom Zugreifen bis zum Ausgang bei den beiden. Nur gerechnete Runden.
  const weGbGross={klein:1,mittel:2,gross:3,riesig:4};
  function weGbGeschichte(k,ri){
    const esser=[];
    k.paare.forEach((p,i)=>{ for(const vorn of [false,true]){ const u=vorn?p.gast:p.heim, r=u&&u.runden&&u.runden[ri]; if(!r||!r.ger)continue;
      const G=r.ger, g=G.wahl?WE_GER_ANGEBOT[ri][G.wahl-1]:null;
      let wert=G.spei?100:G.gewalt?90:r.mauerNeu?85:g&&!r.punkte?80:!g&&!G.pause?55:G.pause?30:weGbGross[g.s]*12+(g.art!=="normal"?8:0);
      wert+=((i*2+(vorn?1:0)+ri*5)%12)*0.01;   // Gleichstand: jede Runde ein anderer Platz
      esser.push({u,i,vorn,r,G,g,wert}); } });
    if(!esser.length)return null;
    const a=esser.reduce((m,e)=>e.wert>m.wert?e:m);
    const gegen=(e)=>Math.abs((e.g?weGbGross[e.g.s]:0)-(a.g?weGbGross[a.g.s]:0));
    const nah=esser.filter(e=>e!==a&&e.vorn===a.vorn&&Math.abs(e.i-a.i)===1&&!e.G.pause);
    const b=nah.length?nah.reduce((m,e)=>gegen(e)>gegen(m)?e:m):null;
    // Der zweite Schauplatz: wer nach dem Hauptesser noch am laengsten isst.
    const spaeter=esser.filter(e=>e!==a&&!e.G.pause&&e.g&&weGbEnde(e)>weGbEnde(a)+0.08);
    const c=spaeter.length?spaeter.reduce((m,e)=>weGbEnde(e)>weGbEnde(m)?e:m):null;
    return {a,b,c};
  }
  // Wann die Kamera einen Esser verfolgt: vom Zugreifen bis kurz nach dem Ausgang.
  const weGbEnde=(e)=>e.G.pause?0.55:(e.G.ende||e.G.start+0.25);
  // Liefert {zoom,fx,fy,verdeckt} oder null (ganze Tafel). Die ganze Tafel gibt es nur noch am Rundenanfang (die Karte mit dem
  // Angebot): danach folgt die Kamera dem Hauptesser und, ist der fertig, dem, der noch am laengsten isst.
  function weGbKamera(k){
    weGbKamera.ziel=null;
    if(done||!TEILNEHMER[0])return null;
    const ri=TEILNEHMER[0].aktuell; if(ri<0)return null;
    const ph=weGerPhase(), S=weGbGeschichte(k,ri); if(!S)return null;
    const A=S.a, von=WE_GB.nahAb, bis=WE_GB.nahBis;
    if(ph<von||ph>bis)return null;
    let m=Math.max(0,Math.min(1,(ph-von)/0.06,(bis-ph)/0.04)); m=m*m*(3-2*m);
    // Mitte: die Figuren (nicht der Tisch), bei zweien dazwischen.
    const punkt=(e)=>{ const q=wiP(k,wiSitzX(k,e.i),(e.vorn?1:-1)*WI.SITZ,WI.HOCKER); return [q[0],q[1]-k.T*0.35]; };
    const mitte=(a,b)=>{ const p=punkt(a), q=b?punkt(b):p; return [p[0]*0.65+q[0]*0.35, p[1]*0.65+q[1]*0.35]; };
    let f=mitte(A,S.b), ziel=A, gegenbild=S.b;
    const zwei=S.c, wechsel=Math.min(bis-0.14,weGbEnde(A)+0.06);
    if(zwei&&ph>wechsel){
      let t=Math.min(1,(ph-wechsel)/0.06); t=t*t*(3-2*t);
      const g=mitte(zwei,null); f=[f[0]+(g[0]-f[0])*t, f[1]+(g[1]-f[1])*t];
      if(t>0.5){ ziel=zwei; gegenbild=null; }
    }
    // Steht ein Werte-Schild (45-18), bleibt die Kamera bei seiner Figur, damit man es lesen kann.
    const w=wsiAktiv();
    if(w&&w.ri!=null){
      let e=null; k.paare.forEach((p,i)=>{ if(p.heim===w.u)e={u:w.u,i,vorn:false}; else if(p.gast===w.u)e={u:w.u,i,vorn:true}; });
      if(e){ f=mitte(e,null); ziel=e; gegenbild=null; }
    }
    weGbKamera.ziel=ziel.u;
    const zoom=1+(WE_GB.zoom-1)*m, zx=f[0], zy=f[1]+H*0.07/WE_GB.zoom;   // oben liegt das HUD: Figur etwas unter die Mitte
    return {zoom, verdeckt:weGbVerdeckt(k,[ziel,gegenbild].filter(Boolean)),
      fx:Math.max(W/(2*zoom),Math.min(W-W/(2*zoom),W/2+(zx-W/2)*m)), fy:Math.max(H/(2*zoom),Math.min(H-H/(2*zoom),H/2+(zy-H/2)*m))};
  }
  // Wer aus der vorderen Reihe vor einem Esser der Geschichte oder dessen Teller sitzt, wird halb durchsichtig.
  function weGbVerdeckt(k,esser){
    const punkte=[], selbst=new Set(esser.map(e=>e.u));
    for(const e of esser){
      const seite=e.vorn?1:-1, x=wiSitzX(k,e.i), kopf=wiP(k,x,seite*WI.SITZ,WI.HOCKER);
      punkte.push([kopf[0],kopf[1]-k.T*0.3],[kopf[0],kopf[1]-k.T*0.7],wiP(k,x,seite*WE_GB.essY,WI.HOCH));
    }
    const aus=new Set();
    k.paare.forEach((p,i)=>{
      const u=p.gast; if(!u||selbst.has(u))return;
      const q=wiP(k,wiSitzX(k,i),WI.SITZ,WI.HOCKER);
      if(punkte.some(c=>Math.abs(c[0]-q[0])<k.T*0.6&&c[1]>q[1]-k.T*1.25&&c[1]<q[1]+k.T*0.2))aus.add(u);
    });
    return aus;
  }
  // Die Karte der Runde in gross: was gerade vor jedem Platz steht, mit Punkten und Art.
  const WE_GB_ART_NAME=Object.freeze({normal:"", scharf:"SCHARF", eklig:"EKLIG", zaeh:"ZÄH"});
  function weGbKarte(){
    const u=TEILNEHMER[0], ri=u?u.aktuell:-1; if(done||ri<0||!WE_GER_ANGEBOT[ri])return;
    const art=BB(), b=80, h=96, x0=230, y0=H-139;   // unten links: oben und rechts liegt das HUD der App
    ctx.save();
    ctx.fillStyle="rgba(12,7,4,.90)"; wettRundrect(x0-4,y0-16,3*b+8,h+18,6); ctx.fill();
    ctx.strokeStyle="rgba(242,193,78,.55)"; ctx.lineWidth=1; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 11px 'RaniraSeason',Georgia,serif"; ctx.fillStyle="#f2c14e";
    ctx.fillText(weGerFinale(art,ri)?"DAS GROSSE FINALE":"AUF DEM TISCH · jeder nimmt eins",x0+1.5*b,y0-7);
    WE_GER_ANGEBOT[ri].forEach((g,j)=>{
      const cx=x0+b*j+b/2, im=weGbBild(g.bild);
      if(im){ const f=weGbForm(im), s=Math.min(70/f.w,48/f.h); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,f.x,f.y,f.w,f.h,cx-f.w*s/2,y0+26-f.h*s/2,f.w*s,f.h*s); }
      ctx.font="700 11px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif"; ctx.fillStyle="#f4ead0"; ctx.fillText(g.n,cx,y0+59,b-4);
      ctx.font="800 17px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif"; ctx.fillStyle=WE_GB.farbe[g.art]; ctx.fillText(String(weGerPunkte(g,Math.min(2,bnBlockVon(art,ri)),weGerFinale(art,ri))),cx,y0+75);
      ctx.font="800 9px 'RaniraSeason',Georgia,serif"; ctx.fillText(WE_GB_ART_NAME[g.art],cx,y0+89);
    });
    ctx.restore();
  }
  // Sprechblasen ueber den Koepfen.
  function weGbBlasen(schilder){
    if(done)return;
    for(const s of schilder){
      if(weGbKamera.ziel&&s.u!==weGbKamera.ziel)continue;   // in der Naehe spricht nur einer
      const st=weGbStand(s.u); if(!st)continue;
      let txt=null, farbe="#f4ead0";
      if(st.lage==="waehlt"){ if(st.ph>0.10)txt="?"; }
      else if(st.lage==="laesst"){ if(st.ph<st.G.start+0.25)txt="Nee, danke"; }
      else if(st.lage==="isst"){
        if(st.ph<st.G.start+0.14){ if(s.u===weGbKamera.ziel)txt=st.g.n; }
        else if(st.g.art==="scharf"){ txt="HEISS!"; farbe=WE_GB.farbe.scharf; }
        else if(st.G.wuergt){ txt="würg …"; farbe=WE_GB.farbe.eklig; }
        else if(st.g.art==="zaeh"){ txt="kaut und kaut"; farbe=WE_GB.farbe.zaeh; }
      }
      else if(st.lage==="voll"){ txt="Zu viel!"; farbe="#ff8a80"; }
      else if(st.lage==="spei"){ txt="Würg!! Mir ist schlecht"; farbe=WE_GB.farbe.eklig; }
      else if(st.lage==="pause"){ txt="Pause"; farbe=WE_GB.farbe.eklig; }
      if(!txt)continue;
      ctx.save(); ctx.font="800 11px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
      const w=ctx.measureText(txt).width+12, x=s.x+13+w/2, y=s.kopf+8;   // neben dem Kopf, der Name bleibt frei
      ctx.fillStyle="rgba(10,6,4,.92)"; wettRundrect(x-w/2,y-8,w,16,7); ctx.fill();
      ctx.strokeStyle=farbe; ctx.lineWidth=1.2; ctx.stroke();
      ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,x,y+0.5); ctx.restore();
    }
  }
  // </hash-aus>
