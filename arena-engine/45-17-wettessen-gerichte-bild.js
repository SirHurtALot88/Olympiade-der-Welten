  // <hash-aus> ================== WETTESSEN: DIE GERICHTE AUF DEM TISCH (27.12.) ==================
  // Bild zu 40-22 in der Festhalle (45-16). Reine Anzeige: liest u.runden[].ger und den Rundenfortschritt, kein rr().
  // Ablauf einer Runde: die drei Gerichte kommen ueber das Band an jeden Platz, der Esser ueberlegt, nimmt genau eines (die
  // anderen bleiben stehen und fahren am Ende weg), isst es Bissen fuer Bissen. Leerer Teller = Punkte. Sonst bleibt der Rest liegen.
  const WE_GB=Object.freeze({
    breite:Object.freeze({klein:0.25, mittel:0.29, gross:0.35, riesig:0.42}),   // Meter auf dem Tisch
    // drei Plaetze nebeneinander (auf dem Schirm waagerecht) auf dem Tischset vor jedem Esser
    reihe:0.23, mitte:0.38, essY:0.46, bissen:8, zoom:2.1,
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
    let lage="waehlt", rest=1;
    if(G.pause)lage="pause";
    else if(ph>=G.start){
      if(!g)lage="laesst";
      else {
        const ende=r.punkte?G.fertig:0.86;
        const anteil=Math.max(0,Math.min(1,(ph-G.start)/Math.max(0.05,ende-G.start)));
        rest=1-anteil*(r.punkte?1:1-G.rest);
        lage=ph<ende?"isst":r.punkte?"leer":G.spei?"spei":"voll";
      }
    }
    return {r,ri,ph,G,g,lage,rest};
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
          weGbGericht(k,g,tx,ty,st.lage==="leer"?0:st.rest,1,true);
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
  // Die Kamera geht bei den spannenden Momenten an den Platz: Zugreifen oder Stehenlassen, dann Uebernehmen oder Wuergen.
  // Nur aus den gerechneten Runden, kein Zufall. Liefert {zoom,fx,fy} oder null.
  function weGbKamera(k){
    if(done||!TEILNEHMER[0])return null;
    const ri=TEILNEHMER[0].aktuell; if(ri<0)return null;
    const ph=weGerPhase(); let ziel=null, von=0, bis=0;
    const bester=(wert)=>{ let z=null, w=0; k.paare.forEach((p,i)=>{ for(const vorn of [false,true]){ const u=vorn?p.gast:p.heim, r=u&&u.runden&&u.runden[ri]; if(!r||!r.ger)continue; let v=wert(r,ri); if(v>0)v+=((i*2+(vorn?1:0)+ri*5)%12)*0.001; if(v>w){ w=v; z={i,vorn,u,G:r.ger}; } } }); return z; };
    if(ph<0.55){
      // gerade Runden zeigen, wer etwas stehen laesst; sonst der groesste Brocken
      ziel=bester((r,n)=>r.ger.pause?0:!r.ger.wahl?9:1+({klein:1,mittel:2,gross:3,riesig:4})[WE_GER_ANGEBOT[n][r.ger.wahl-1].s]);
      if(ziel){ von=ziel.G.start-0.09; bis=ziel.G.start+0.16; }
    } else {
      ziel=bester(r=>r.ger.spei?3:!r.punkte&&r.ger.wahl?2:r.ger.pause?1:0);
      if(ziel){ von=0.62; bis=0.94; }
    }
    if(!ziel||ph<von||ph>bis)return null;
    let m=Math.min(1,(ph-von)/0.05,(bis-ph)/0.05); m=m*m*(3-2*m);
    weGbKamera.ziel=ziel.u; const zoom=1+(WE_GB.zoom-1)*m, seite=ziel.vorn?1:-1, f=wiP(k,wiSitzX(k,ziel.i),seite*0.75,WI.HOCH+0.2);
    return {zoom, fx:Math.max(W/(2*zoom),Math.min(W-W/(2*zoom),W/2+(f[0]-W/2)*m)), fy:Math.max(H/(2*zoom),Math.min(H-H/(2*zoom),H/2+(f[1]-H/2)*m))};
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
      const st=weGbStand(s.u); if(!st)continue;
      let txt=null, farbe="#f4ead0";
      if(st.lage==="waehlt"){ if(st.ph>0.10)txt="?"; }
      else if(st.lage==="laesst"){ if(st.ph<st.G.start+0.25)txt="Nee, danke"; }
      else if(st.lage==="isst"){
        if(st.ph<st.G.start+0.16){ if(s.u===weGbKamera.ziel)txt=st.g.n; }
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
