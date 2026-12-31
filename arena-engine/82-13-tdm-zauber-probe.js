  // <hash-aus> TDM-ZAUBER-PROBE (31.12., Chris: Feuerwand, Ranken, Eisblock zum Ansehen): reine Anzeige, nur von Hand ueber
  // `window.__arena.tdmZauber(...)` ausgeloest. Im Spiel loest nichts davon aus; kein rr(), keine Wirkung auf die Wertung.
  // "Festhalten" heisst: die gezeigte Figur bleibt im Bild stehen. Bilder: /sprites/arena/zauber/ (scripts/baue-fx-zauber-probe.py).
  // Zeiten in Sekunden der Zuschauer-Uhr (t*zeitFaktor()), damit Pause auch die Zauber anhaelt.
  const TDM_ZP_DAUER=Object.freeze({wand:5.0, ranken:3.6, eis:3.0});
  const TDM_ZP_FLUG=0.42, TDM_ZP_LADEN=0.9, TDM_ZP_BRENNT=2.0, TDM_ZP_FLECK=3.5;
  const TDM_ZP_NAME=Object.freeze({wand:"Feuerwand!", ranken:"Ranken!", eis:"Eisblock!"});
  const TDM_ZP_GESCHOSS=Object.freeze({ranken:"fx_natur_geschoss", eis:"fx_eis_geschoss"});
  let tdmZp=[], tdmZpKr=null, tdmZpKamStand=null, tdmZpTeile=[];
  const tdmZpBrand=new Map();   // Figur -> Ende des Nachbrennens
  const tdmZpBilder=new Map();
  const tdmZpUhr=()=>t*zeitFaktor();
  function tdmZpBild(n){
    let im=tdmZpBilder.get(n);
    if(!im){ im=new Image(); im.src="/sprites/arena/zauber/"+n+".png"; tdmZpBilder.set(n,im); }
    return im.complete&&im.naturalWidth>0?im:null;
  }
  const tdmZpHash=(i,k)=>{ const s=Math.sin(i*127.1+k*311.7)*43758.5453; return s-Math.floor(s); };
  // Wand quer zur Wurfrichtung (gerechnet in Metern), Stuecke ungleich hoch/gespiegelt/versetzt, zur Mitte hoeher, von einem Ende her.
  function tdmZpWandStuecke(A,cx,cy,laenge){
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    let dx=(cx-A.x)*mx, dy=(cy-A.y)*my; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l;
    const n=Math.round(laenge/0.27), aus=[];
    for(let i=0;i<n;i++){
      const q=i/(n-1)-0.5, mitte=1-Math.abs(q)*2, quer=(tdmZpHash(i,1)-0.5)*0.22;
      aus.push({i, x:cx+(-dy*q*laenge+dx*quer)/mx, y:cy+(dx*q*laenge+dy*quer)/my, spaet:i*0.055,
        h:0.68+0.34*mitte+(tdmZpHash(i,2)-0.5)*0.34, breit:0.82+tdmZpHash(i,3)*0.3, spiegel:tdmZpHash(i,4)<0.5, start:Math.floor(tdmZpHash(i,5)*8)});
    }
    // Niedrige vordere Reihe zum Betrachter hin: wer in der Wand steht, hat Flammen vor den Beinen, nicht nur hinter sich.
    for(const s of aus.slice())if(s.i%2===0)aus.push({x:s.x+0.42/mx, y:s.y+0.42/my, spaet:s.spaet+0.1, h:s.h*0.55, breit:s.breit*0.9, spiegel:!s.spiegel, start:(s.start+4)%8, i:s.i});
    return aus;
  }
  function tdmZauberStarten(art,wer,ziel,opt){
    const A=U[wer], Z=U[ziel]; if(!A||!Z||!TDM_ZP_DAUER[art])return false;
    const o=opt||{}, ruf=tdmZpUhr(), ab=ruf+(art==="wand"?TDM_ZP_LADEN:TDM_ZP_FLUG);
    const e={art,wer,ziel,ruf,ab,bis:ab+TDM_ZP_DAUER[art],cx:o.x!=null?o.x:Z.x,cy:o.y!=null?o.y:Z.y,fest:null,splitter:false};
    if(art==="wand")e.stuecke=tdmZpWandStuecke(A,e.cx,e.cy,o.laenge||3.6);
    tdmZp.push(e); tdmZpBrand.delete(Z);
    A.lunge=0.3;
    schwebe({x:A.x,y:A.y-52,txt:TDM_ZP_NAME[art],life:1.8,crit:true,randHell:true,gross:true});
    if(TDM_ZP_GESCHOSS[art])tdmKoerperFxLegen({wi:wer, zi:ziel, typ:"schuss", art:"kugel", vfx:TDM_ZP_GESCHOSS[art], ax:A.x, ay:A.y, zx:e.cx, zy:e.cy, dauer:Math.round(TDM_FLUG_MS/0.6), farbe:kampfSeitenFarbe(A.side), treffer:true, side:A.side});
    return true;
  }
  // Nach dem Laufen (tdmReplaySchritt): Festgehaltene stehen, wer durch die Wand laeuft, brennt nach.
  function tdmZpSchritt(){
    if(!tdmZp.length&&!tdmZpBrand.size)return;
    const uhr=tdmZpUhr(), b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    for(const e of tdmZp){
      if(uhr<e.ab)continue;
      const Z=U[e.ziel];
      if(e.art!=="wand"){
        if(Z.down&&uhr<e.bis)e.bis=uhr;
        if(uhr<e.bis){
          if(!e.fest)e.fest={x:Z.x,y:Z.y};
          Z.x=e.fest.x; Z.y=e.fest.y; Z.vx=0; Z.vy=0; Z.lunge=0;
        }else if(e.fest&&uhr<e.bis+0.5){   // losgelassen: in einer halben Sekunde zurueck auf den gerechneten Weg, kein Sprung
          const q=Math.max(0,Math.min(1,(uhr-e.bis)/0.5)); Z.x=e.fest.x+(Z.x-e.fest.x)*q; Z.y=e.fest.y+(Z.y-e.fest.y)*q;
        }
        if(e.art==="eis"&&uhr>=e.bis&&!e.splitter){
          e.splitter=true;
          const o=e.fest||Z;
          const d=TDM_VFX.fx_eis_einschlag;
          tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"einschlag", vfx:"fx_eis_einschlag", ax:o.x, ay:o.y, zx:o.x, zy:o.y, dauer:Math.round(d[0]*1000/d[5])+80, farbe:"#bfe4ff", treffer:true});
        }
      }else if(uhr<e.bis){
        for(const u of U){
          if(u.down)continue;
          if(e.stuecke.some(s=>uhr>=e.ab+s.spaet&&Math.hypot((u.x-s.x)*mx,(u.y-s.y)*my)<0.45)){
            if(!(tdmZpBrand.get(u)>uhr)){ schwebe({x:u.x,y:u.y-52,txt:"brennt",life:1.2,status:true,randHell:true}); }
            tdmZpBrand.set(u,uhr+TDM_ZP_BRENNT);
          }
        }
      }
    }
    tdmZp=tdmZp.filter(e=>uhr<e.bis+(e.art==="wand"?TDM_ZP_FLECK:0.6));
    for(const [u,bis] of tdmZpBrand)if(bis<=uhr||u.down)tdmZpBrand.delete(u);
  }
  function tdmZpStreifen(name,fi,w,h,x,y,sx,sy,ax,ay,alpha,spiegel,sichtbar){
    const im=tdmZpBild(name); if(!im)return;
    const teil=sichtbar==null?1:Math.max(0,Math.min(1,sichtbar)); if(!(teil>0))return;
    ctx.save(); ctx.translate(x,y); ctx.scale(spiegel?-sx:sx,sy); ctx.globalAlpha*=alpha; ctx.imageSmoothingEnabled=false;
    const ab=Math.floor(h*(1-teil));   // von unten her wachsen
    ctx.drawImage(im,fi*w,ab,w,h-ab,-ax,-ay+ab,w,h-ab);
    ctx.restore();
  }
  // Vor den Figuren: Brandfleck und Lichtschein am Boden, dazu die Flammenstuecke in Tiefenfolge vormerken.
  function tdmZpBeginn(kr){
    tdmZpTeile=[]; if(!tdmZp.length)return;
    for(const f of tdmKoerperFx)tdmZpStumm(f);
    const uhr=tdmZpUhr();
    for(const e of tdmZp){
      if(e.art==="eis"&&e.fest&&uhr>=e.ab){
        const p=kernPunkt(kr,e.fest.x,e.fest.y), a=uhr<e.bis?Math.min(1,(uhr-e.ab)/0.3):Math.max(0,1-(uhr-e.bis)/0.6), r=44*kr.fig;
        ctx.save(); ctx.translate(p[0],p[1]); ctx.scale(1,0.5);
        const g=ctx.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,"rgba(240,252,255,.95)"); g.addColorStop(0.6,"rgba(196,235,255,.7)"); g.addColorStop(1,"rgba(196,235,255,0)");
        ctx.globalAlpha=a; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,r,0,6.283); ctx.fill();
        ctx.fillStyle="#ffffff";
        for(let i=0;i<16;i++){ const w=tdmZpHash(i,8)*6.283, q=r*(0.45+tdmZpHash(i,9)*0.5), d=(1.5+tdmZpHash(i,10)*2)*kr.fig; ctx.fillRect(Math.cos(w)*q-d,Math.sin(w)*q-d/2,d*2,d); }
        ctx.restore();
      }
      if(e.art!=="wand"||uhr<e.ab)continue;
      for(const [i,s] of e.stuecke.entries()){
        const da=uhr-e.ab-s.spaet; if(da<0)continue;
        const p=kernPunkt(kr,s.x,s.y), rest=e.bis-uhr;
        const fleck=rest>0?Math.min(1,da/0.6):Math.max(0,1+rest/TDM_ZP_FLECK);
        ctx.save(); ctx.translate(p[0],p[1]); ctx.scale(1,0.5);
        ctx.globalAlpha=0.42*fleck; ctx.fillStyle="#140c06"; ctx.beginPath(); ctx.arc(0,0,(15+tdmZpHash(i,6)*7)*kr.fig,0,6.283); ctx.fill();
        if(rest>0){
          const flack=0.85+0.15*Math.sin(uhr*13+i*2.1), r=(34+tdmZpHash(i,7)*8)*kr.fig;
          ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.17*flack*Math.min(1,da/0.3)*Math.min(1,rest/0.6);
          const g=ctx.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,"#ffb347"); g.addColorStop(0.55,"#c2440e"); g.addColorStop(1,"rgba(120,30,0,0)");
          ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,r,0,6.283); ctx.fill();
        }
        ctx.restore();
        if(rest>0){
          const wachs=Math.min(1,da/0.28)*Math.min(1,0.25+rest/0.8), alpha=Math.min(1,rest/0.5);
          tdmZpTeile.push({tiefe:kernTiefe(kr,s.x,s.y), malen:()=>tdmZpStreifen("feuerwand",(Math.floor(uhr*12)+s.start)%8,56,64,p[0],p[1],kr.fig*s.breit,kr.fig*s.h*wachs,28,57,alpha,s.spiegel)});
        }
      }
    }
    tdmZpTeile.sort((a,b)=>a.tiefe-b.tiefe);
  }
  function tdmZpBis(tiefe){ while(tdmZpTeile.length&&tdmZpTeile[0].tiefe<=tiefe)tdmZpTeile.shift().malen(); }
  // Waehrend der Zaubernde die Wand ruft: Glut an der Hand, die bis zum Aufwachsen der Wand groesser wird.
  function tdmZpHand(kr,u,x,y,e,uhr){
    const q=(uhr-e.ruf)/(e.ab-e.ruf), aus=uhr<e.ab?1:Math.max(0,1-(uhr-e.ab)/0.6), k=Math.min(1,q)*aus; if(!(k>0))return;
    const Z={x:e.cx,y:e.cy}, links=kernPunkt(kr,Z.x,Z.y)[0]<x, hx=x+(links?-17:17)*kr.fig, hy=y-8*kr.fig;
    ctx.save(); ctx.globalCompositeOperation="lighter"; const r=(16+34*k)*kr.fig;
    const g=ctx.createRadialGradient(hx,hy,0,hx,hy,r); g.addColorStop(0,"rgba(255,236,170,.95)"); g.addColorStop(0.4,"rgba(255,130,30,.6)"); g.addColorStop(1,"rgba(160,40,0,0)");
    ctx.globalAlpha=aus; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(hx,hy,r,0,6.283); ctx.fill(); ctx.restore();
    tdmZpStreifen("feuerwand",Math.floor(uhr*16)%8,56,64,hx,hy+7*kr.fig,kr.fig*(0.3+0.4*k),kr.fig*(0.32+0.46*k),28,57,aus,false);
  }
  // Im Eis steht die Figur als EIN festes Bild: keine Atem-, Lauf- oder Schlagbewegung. Das Bild entsteht beim ersten Zeichnen.
  const tdmZpStarrBild=new WeakMap();   // Zauber -> {c, fig}
  const tdmZpGefroren=(u)=>{ if(!tdmZp.length)return null; const uhr=tdmZpUhr(); return tdmZp.find(e=>e.art==="eis"&&e.fest&&uhr>=e.ab&&uhr<e.bis&&U[e.ziel]===u)||null; };
  function tdmZpStarr(kr,u,x,y){
    const e=tdmZpGefroren(u); if(!e)return false;
    const p=kernKoerper(kr,e.fest.x,e.fest.y);
    let b=tdmZpStarrBild.get(e);
    if(!b){
      const c=document.createElement("canvas"); c.width=360; c.height=360;
      const g=c.getContext("2d"), r=kernBlickWahl(kr,u), vx0=u.vx, vy0=u.vy;
      u.vx=(r===1)?-2.9:(r===3)?2.9:0; u.vy=(r===0)?-2.9:(r===2)?2.9:0;
      try{ g.imageSmoothingEnabled=false; g.translate(180,260); g.scale(kr.fig,kr.fig); zeichneSprite(g,u,0,-kr.koerperHoch); }
      finally{ u.vx=vx0; u.vy=vy0; }
      b={c,fig:kr.fig}; tdmZpStarrBild.set(e,b);
    }
    const s=kr.fig/b.fig;
    ctx.drawImage(b.c,p[0]-180*s,p[1]+kr.koerperHoch-260*s,360*s,360*s);
    return true;
  }
  // Wer im Eis steckt, verschiesst nichts: seine Geschosse und Schlag-Effekte bleiben in der Probe aus (die Rechnung laeuft weiter).
  function tdmZpStumm(f){
    if(!tdmZp.length||f.wi==null||(f.typ!=="schuss"&&f.typ!=="block"&&f.typ!=="rempler"&&f.typ!=="ziel"&&f.typ!=="heilen"))return;
    if(tdmZpGefroren(U[f.wi])){ f.typ="stumm"; f.dauer=0; }
  }
  // Glut an der Hand liegt ueber Figuren und Barrikaden, sonst sieht man den Ursprung nicht.
  let tdmZpObenListe=[];
  function tdmZpOben(){ for(const f of tdmZpObenListe)f(); tdmZpObenListe=[]; }
  // Direkt nach einer Figur: was an ihr haengt (x,y = Koerpermitte im Bild).
  function tdmZpFigur(kr,u,x,y){
    if(!tdmZp.length&&!tdmZpBrand.size)return;
    const uhr=tdmZpUhr(), fuss=y+kr.koerperHoch;
    for(const e of tdmZp){
      if(e.art==="wand"){ if(U[e.wer]===u&&uhr<e.ab+0.6)tdmZpObenListe.push(()=>tdmZpHand(kr,u,x,y,e,uhr)); continue; }
      if(U[e.ziel]!==u||uhr<e.ab||uhr>=e.bis)continue;
      const da=uhr-e.ab, rest=e.bis-uhr;
      if(e.art==="ranken")tdmZpStreifen("ranken",Math.floor(uhr*10)%12,56,48,x,fuss+4*kr.fig,kr.fig*1.75,kr.fig*1.3,28,43,Math.min(1,rest/0.3),false,da/0.4);
      else{
        const fi=Math.floor(uhr*12)%16, hoch=fuss+9*kr.fig, s=kr.fig*1.95;
        tdmZpStreifen("eisblock",fi,48,64,x,hoch,s,s,24,61,0.6,false,da/0.22);
        tdmZpStreifen("eisrand",fi,48,64,x,hoch,s,s,24,61,1,false,da/0.22);   // der Rand deckend, die Flaechen durchsichtig
      }
    }
    const br=tdmZpBrand.get(u);
    if(br>uhr){
      const a=Math.min(1,(br-uhr)/0.5);
      tdmZpStreifen("feuerwand",(Math.floor(uhr*14))%8,56,64,x-7*kr.fig,fuss-14*kr.fig,kr.fig*0.3,kr.fig*0.38,28,57,a,false);
      tdmZpStreifen("feuerwand",(Math.floor(uhr*14)+3)%8,56,64,x+8*kr.fig,fuss-26*kr.fig,kr.fig*0.27,kr.fig*0.34,28,57,a,true);
    }
  }
  // Kamera: solange ein Zauber laeuft, sind Zaubernder und Ziel zusammen im Bild (ruhige Fahrt).
  function tdmZpKamera(basis){
    const uhr=tdmZpUhr(), e=tdmZp.filter(x=>uhr<x.bis+0.9).pop();
    if(!e){ tdmZpKamStand=null; return null; }
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H, A=U[e.wer], Z=e.art==="wand"?{x:e.cx,y:e.cy}:U[e.ziel];
    const gx=(A.x+Z.x)/2*mx, gy=(A.y+Z.y)/2*my, weit=Math.hypot((A.x-Z.x)*mx,(A.y-Z.y)*my);
    const zoom=Math.max(1.7,Math.min(2.4,17/(weit+3)));
    if(!tdmZpKamStand)tdmZpKamStand={gx,gy,zoom,uhr};
    const k=tdmZpKamStand, a=1-Math.exp(-Math.max(0,Math.min(0.25,uhr-k.uhr))*4); k.uhr=uhr;
    k.gx+=(gx-k.gx)*a; k.gy+=(gy-k.gy)*a; k.zoom+=(zoom-k.zoom)*a;
    tdmZpKr=kernRegieKrBauen(basis,k.zoom,k.gx,k.gy,W/2,H*0.6,tdmZpKr);
    return tdmZpKr;
  }
  function sondenTdmZauber(){ return {
    tdmZauber:(art,wer,ziel,opt)=>tdmZauberStarten(art,wer,ziel,opt),
    // Lesesonde fuer die Aufnahme: Orte jetzt und am Ende des naechsten Takts (wer laeuft wohin).
    tdmZauberLage:()=>{
      const R=tdmReplay; if(!R||!R.mitOrt)return null;
      const D=tdmTaktSek(R), takte=R.g.gefecht.takte, tl=t-R.tStart, takt=tl<TDM_REPLAY_ANMARSCH?0:1+Math.floor((tl-TDM_REPLAY_ANMARSCH)/D);
      return {uhr:tdmZpUhr(), takt, takte:takte.length, anteil:takt?((tl-TDM_REPLAY_ANMARSCH)/D)%1:0,
        figuren:U.map((u,i)=>({i, n:u.n, seite:u.side, raus:!!u.down, faellt:[takt,takt+1,takt+2].some(k=>takte[k-1]&&takte[k-1].ereignisse.some(ev=>ev.ziel===i&&(ev.raus||ev.typ==="ko"))), rolle:tdmKoerperRolle(i), x:u.x, y:u.y, leben:u.hp/u.max,
          bald:[takt,takt+1,takt+2,takt+3].map(k=>takte[k]?{x:takte[k].k[i].x,y:takte[k].k[i].y}:null)})),
        aktiv:tdmZp.map(e=>({art:e.art,wer:e.wer,ziel:e.ziel,bis:e.bis})), brennt:[...tdmZpBrand.keys()].map(u=>U.indexOf(u))};
    }
  }; }
  // </hash-aus>
