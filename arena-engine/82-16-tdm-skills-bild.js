  // <hash-aus> TDM-SKILLS BILD (31.12., Chris: "Feuerwand ohne Flugball, Glut an der Hand"): reine Anzeige zu 82-15. Liest nur die Takt-Ereignisse
  // "skill", "feuer", "schild-schluckt" und die Orte des Protokolls; kein rr(), nichts davon wirkt auf die Wertung. Wirkungen und Zeiten wie gerechnet:
  // ein in Takt T gewirkter Skill gilt ab Takt T+1. Bilder: /sprites/arena/zauber/ (scripts/baue-fx-zauber-probe.py, aus PR 3925).
  let tdmSkBild=[], tdmSkBildR=null, tdmSkBildTeile=[], tdmSkBildObenListe=[], tdmSkBildKr=null, tdmSkBildKam=null;
  const tdmSkBildBilder=new Map();
  function tdmSkBildLaden(n){
    let im=tdmSkBildBilder.get(n);
    if(!im){ im=new Image(); im.src="/sprites/arena/zauber/"+n+".png"; tdmSkBildBilder.set(n,im); }
    return im.complete&&im.naturalWidth>0?im:null;
  }
  const tdmSkBildHash=(i,k)=>{ const s=Math.sin(i*127.1+k*311.7)*43758.5453; return s-Math.floor(s); };
  const tdmSkBildUhr=()=>t*zeitFaktor();
  // Simulationszeit des Anfangs von Takt T.
  const tdmSkBildAb=(R,T)=>(R.tStart||0)+TDM_REPLAY_ANMARSCH+(T-1)*tdmTaktSek(R);
  function tdmSkBildFrisch(){ if(tdmSkBildR!==tdmReplay){ tdmSkBildR=tdmReplay; tdmSkBild=[]; tdmSkBildKam=null; } }
  // Aus dem Protokoll: in welchen Takten steht eine Wand, wann steht wer fest (Ranken, Eis). Fuer die Laufwege (82-10).
  const TDM_SKBILD_PLAN=new WeakMap();
  function tdmSkBildPlan(gf){
    let p=TDM_SKBILD_PLAN.get(gf);
    if(p)return p;
    const wand=new Set(), fest=new Map();
    for(const tk of gf.takte)for(const e of tk.ereignisse){
      if(e.typ!=="skill")continue;
      if(e.art==="feuerwand"){ for(let T=e.ab;T<=e.bis;T++)wand.add(T); }
      else if(e.art==="ranken"||e.art==="eisblock"){ let l=fest.get(e.ziel); if(!l)fest.set(e.ziel,l=[]); l.push([e.ab,e.bis]); }
    }
    p={wand, steht:(i,T)=>{ const l=fest.get(i); return !!l&&l.some(q=>T>=q[0]&&T<=q[1]); }};
    TDM_SKBILD_PLAN.set(gf,p);
    return p;
  }
  // Wand genau auf der gerechneten Strecke (Mittelpunkt, Richtung nx/ny, halbe Laenge), Stuecke ungleich hoch/gespiegelt/versetzt, zur Mitte hoeher, von einem Ende her.
  function tdmSkBildStuecke(nx,ny,cx,cy,halb){
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    let dx=ny*mx, dy=-nx*my; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l;
    const laenge=Math.hypot(nx*halb*mx,ny*halb*my)*2;
    const n=Math.round(laenge/0.27), aus=[];
    for(let i=0;i<n;i++){
      const q=i/(n-1)-0.5, mitte=1-Math.abs(q)*2, quer=(tdmSkBildHash(i,1)-0.5)*0.22;
      aus.push({i, x:cx+(-dy*q*laenge+dx*quer)/mx, y:cy+(dx*q*laenge+dy*quer)/my, spaet:i*0.055,
        h:0.68+0.34*mitte+(tdmSkBildHash(i,2)-0.5)*0.34, breit:0.82+tdmSkBildHash(i,3)*0.3, spiegel:tdmSkBildHash(i,4)<0.5, start:Math.floor(tdmSkBildHash(i,5)*8)});
    }
    // Niedrige vordere Reihe zum Betrachter hin: wer in der Wand steht, hat Flammen vor den Beinen, nicht nur hinter sich.
    for(const s of aus.slice())if(s.i%2===0)aus.push({x:s.x+0.42/mx, y:s.y+0.42/my, spaet:s.spaet+0.1, h:s.h*0.55, breit:s.breit*0.9, spiegel:!s.spiegel, start:(s.start+4)%8, i:s.i});
    return aus;
  }
  function tdmSkBildEreignis(e,still){
    const R=tdmReplay, A=U[e.wer], Z=U[e.ziel]; if(!R||!A||!Z)return;
    tdmSkBildFrisch();
    if(e.typ==="feuer"){
      const d=e.wucht||0; Z.hp=Math.max(0,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d;
      if(Z.hp<1&&!Z.down)Z.hp=1;
      if(!still&&!Z.down){ schwebe({x:Z.x,y:Z.y-30,txt:"Feuer −"+Math.max(1,Math.round(d)),life:1,crit:true,randHell:true}); zustandMelden(Z,"brennt",tdmTaktSek(R)*zeitFaktor()); }
      return;
    }
    if(e.typ==="schild-schluckt"){
      if(still||Z.down)return;
      schwebe({x:Z.x+22,y:Z.y-12,txt:"Schild −"+Math.max(1,Math.round(e.wucht||0)),life:.8,status:true,randHell:true});
      return;
    }
    if(e.art==="heilen"){ Z.hp=Math.min(Z.max,Z.hp+(e.heil||0)); }
    if(still)return;
    const D=tdmTaktSek(R), zf=zeitFaktor();
    const s={art:e.art, wer:e.wer, ziel:e.ziel, ruf:t, x:e.x, y:e.y, ab:e.ab!=null?tdmSkBildAb(R,e.ab):t, bis:t+1.8/zf, an:false, ende:false};
    if(e.art==="feuerwand"){
      s.ab=t+0.45/zf; s.bis=tdmSkBildAb(R,e.bis)+0.8*D;
      s.stuecke=tdmSkBildStuecke(e.nx,e.ny,e.x,e.y,e.halb);
      s.wand={x:e.x,y:e.y,nx:e.nx,ny:e.ny,halb:e.halb}; s.side=A.side;
    }else if(e.art==="ranken"||e.art==="eisblock"||e.art==="verlangsamen"){
      s.bis=tdmSkBildAb(R,e.bis)+D;
      const vfx=e.art==="ranken"?"fx_natur_geschoss":"fx_eis_geschoss";
      tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"schuss", art:"kugel", vfx, ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:Math.round(TDM_FLUG_MS/0.7), farbe:kampfSeitenFarbe(A.side), treffer:true, side:A.side});
    }else if(e.art==="schild"){
      s.ab=t; s.bis=t+e.takte*D;
      tdmKoerperFxLegen({typ:"heilen", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:900, farbe:"#ffd76a"});
    }else{   // heilen
      s.ab=t; s.bis=t+1.6/zf;
      tdmKoerperFxLegen({typ:"heilen", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:1200, farbe:"#7be0a4"});
      klangHeil(); zustandMelden(Z,"geheilt",1.6);
      schwebe({x:Z.x,y:Z.y-30,txt:"+"+Math.max(1,Math.round(e.heil||0)),life:1.4,heil:true,gross:true});
    }
    tdmSkBild.push(s);
    A.lunge=Math.max(A.lunge||0,0.16); A.tgt=Z;
    const name=TDM_SKILL_NAME[e.art];
    schwebe({x:A.x,y:A.y-52,txt:name+"!",life:1.8,crit:true,randHell:true,gross:true});
    feedEreignis(A.side,A.n+" wirkt "+name+(e.art==="feuerwand"?" vor "+Z.n+".":e.wer===e.ziel?" auf sich.":" auf "+Z.n+"."));
  }
  const TDM_SKBILD_ZUSTAND=Object.freeze({ranken:"gefesselt", eisblock:"eingefroren", verlangsamen:"verlangsamt", schild:"geschuetzt"});
  // Je Anzeige-Schritt: Zustaende melden, sobald die Wirkung beginnt; wer in der Wand steht, brennt sichtbar.
  function tdmSkBildSchritt(R){
    tdmSkBildFrisch();
    if(!tdmSkBild.length)return;
    const zf=zeitFaktor();
    for(const s of tdmSkBild){
      const Z=U[s.ziel];
      if(s.art!=="feuerwand"&&Z.down){ s.bis=Math.min(s.bis,t); continue; }
      if(t<s.ab||t>=s.bis)continue;
      if(!s.an){ s.an=true; const z=TDM_SKBILD_ZUSTAND[s.art]; if(z)zustandMelden(Z,z,(s.bis-t)*zf); }
      if(s.art==="feuerwand"){
        for(const u of U){
          if(u.down||u.side===s.side||tdmSkillWandAbstand(s.wand,u.x,u.y)>TDM_SKILL.feuerwand.radius)continue;
          zustandMelden(u,"brennt",1.4);
        }
      }
    }
    for(const s of tdmSkBild){
      if(s.art==="eisblock"&&!s.ende&&t>=s.bis){
        s.ende=true; const Z=U[s.ziel];
        if(!Z.down){ const d=TDM_VFX.fx_eis_einschlag; tdmKoerperFxLegen({wi:s.wer, zi:s.ziel, typ:"einschlag", vfx:"fx_eis_einschlag", ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:Math.round(d[0]*1000/d[5])+80, farbe:"#bfe4ff", treffer:true}); }
      }
    }
    tdmSkBild=tdmSkBild.filter(s=>t<s.bis+(s.art==="feuerwand"?3/zf:0.5/zf));
  }
  function tdmSkBildStreifen(name,fi,w,h,x,y,sx,sy,ax,ay,alpha,spiegel,sichtbar){
    const im=tdmSkBildLaden(name); if(!im)return;
    const teil=sichtbar==null?1:Math.max(0,Math.min(1,sichtbar)); if(!(teil>0))return;
    ctx.save(); ctx.translate(x,y); ctx.scale(spiegel?-sx:sx,sy); ctx.globalAlpha*=alpha; ctx.imageSmoothingEnabled=false;
    const ab=Math.floor(h*(1-teil));   // von unten her wachsen
    ctx.drawImage(im,fi*w,ab,w,h-ab,-ax,-ay+ab,w,h-ab);
    ctx.restore();
  }
  // Vor den Figuren: Brandfleck und Lichtschein am Boden, Eisflaeche; die Flammenstuecke in Tiefenfolge vormerken.
  function tdmSkBildBeginn(kr){
    tdmSkBildTeile=[]; tdmSkBildObenListe=[]; tdmSkBildFrisch();
    if(!tdmSkBild.length)return;
    const uhr=tdmSkBildUhr(), zf=zeitFaktor();
    for(const s of tdmSkBild){
      if(s.art==="eisblock"&&t>=s.ab&&t<s.bis+0.5/zf){
        const Z=U[s.ziel], p=kernPunkt(kr,Z.x,Z.y), a=t<s.bis?Math.min(1,(t-s.ab)*zf/0.3):Math.max(0,1-(t-s.bis)*zf/0.5), r=44*kr.fig;
        if(!Z.down){
          ctx.save(); ctx.translate(p[0],p[1]); ctx.scale(1,0.5);
          const g=ctx.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,"rgba(240,252,255,.95)"); g.addColorStop(0.6,"rgba(196,235,255,.7)"); g.addColorStop(1,"rgba(196,235,255,0)");
          ctx.globalAlpha=a; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,r,0,6.283); ctx.fill();
          ctx.restore();
        }
      }
      if(s.art!=="feuerwand"||t<s.ab)continue;
      const da0=(t-s.ab)*zf, rest=(s.bis-t)*zf;
      for(const [i,q] of s.stuecke.entries()){
        const da=da0-q.spaet; if(da<0)continue;
        const p=kernPunkt(kr,q.x,q.y), fleck=rest>0?Math.min(1,da/0.6):Math.max(0,1+rest/3);
        ctx.save(); ctx.translate(p[0],p[1]); ctx.scale(1,0.5);
        ctx.globalAlpha=0.42*fleck; ctx.fillStyle="#140c06"; ctx.beginPath(); ctx.arc(0,0,(15+tdmSkBildHash(i,6)*7)*kr.fig,0,6.283); ctx.fill();
        if(rest>0){
          const flack=0.85+0.15*Math.sin(uhr*13+i*2.1), r=(34+tdmSkBildHash(i,7)*8)*kr.fig;
          ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.17*flack*Math.min(1,da/0.3)*Math.min(1,rest/0.6);
          const g=ctx.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,"#ffb347"); g.addColorStop(0.55,"#c2440e"); g.addColorStop(1,"rgba(120,30,0,0)");
          ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,r,0,6.283); ctx.fill();
        }
        ctx.restore();
        if(rest>0){
          const wachs=Math.min(1,da/0.28)*Math.min(1,0.25+rest/0.8), alpha=Math.min(1,rest/0.5);
          tdmSkBildTeile.push({tiefe:kernTiefe(kr,q.x,q.y), malen:()=>tdmSkBildStreifen("feuerwand",(Math.floor(uhr*12)+q.start)%8,56,64,p[0],p[1],kr.fig*q.breit,kr.fig*q.h*wachs,28,57,alpha,q.spiegel)});
        }
      }
    }
    tdmSkBildTeile.sort((a,b)=>a.tiefe-b.tiefe);
  }
  function tdmSkBildBis(tiefe){ while(tdmSkBildTeile.length&&tdmSkBildTeile[0].tiefe<=tiefe)tdmSkBildTeile.shift().malen(); }
  // Glut an der Hand des Zaubernden, solange er die Wand ruft; liegt ueber Figuren und Barrikaden.
  function tdmSkBildHand(kr,x,y,s){
    const uhr=tdmSkBildUhr(), zf=zeitFaktor(), q=(t-s.ruf)/Math.max(1e-3,s.ab-s.ruf), aus=t<s.ab?1:Math.max(0,1-(t-s.ab)*zf/0.6), k=Math.min(1,q)*aus; if(!(k>0))return;
    const links=kernPunkt(kr,s.x,s.y)[0]<x, hx=x+(links?-17:17)*kr.fig, hy=y-8*kr.fig;
    ctx.save(); ctx.globalCompositeOperation="lighter"; const r=(16+34*k)*kr.fig;
    const g=ctx.createRadialGradient(hx,hy,0,hx,hy,r); g.addColorStop(0,"rgba(255,236,170,.95)"); g.addColorStop(0.4,"rgba(255,130,30,.6)"); g.addColorStop(1,"rgba(160,40,0,0)");
    ctx.globalAlpha=aus; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(hx,hy,r,0,6.283); ctx.fill(); ctx.restore();
    tdmSkBildStreifen("feuerwand",Math.floor(uhr*16)%8,56,64,hx,hy+7*kr.fig,kr.fig*(0.3+0.4*k),kr.fig*(0.32+0.46*k),28,57,aus,false);
  }
  function tdmSkBildOben(){ tdmSkBildBis(1e12); for(const f of tdmSkBildObenListe)f(); tdmSkBildObenListe=[]; }
  // Im Eis steht die Figur als EIN festes Bild: keine Atem-, Lauf- oder Schlagbewegung. Das Bild entsteht beim ersten Zeichnen.
  const TDM_SKBILD_STARR=new WeakMap();   // Wirkung -> {c, fig}
  const tdmSkBildGefroren=(u)=>tdmSkBild.length?tdmSkBild.find(s=>s.art==="eisblock"&&t>=s.ab&&t<s.bis&&U[s.ziel]===u)||null:null;
  function tdmSkBildStarr(kr,u,x,y){
    const s=tdmSkBildGefroren(u); if(!s||u.down)return false;
    let b=TDM_SKBILD_STARR.get(s);
    if(!b){
      const c=document.createElement("canvas"); c.width=360; c.height=360;
      const g=c.getContext("2d"), r=kernBlickWahl(kr,u), vx0=u.vx, vy0=u.vy;
      u.vx=(r===1)?-2.9:(r===3)?2.9:0; u.vy=(r===0)?-2.9:(r===2)?2.9:0;
      try{ g.imageSmoothingEnabled=false; g.translate(180,260); g.scale(kr.fig,kr.fig); zeichneSprite(g,u,0,-kr.koerperHoch); }
      finally{ u.vx=vx0; u.vy=vy0; }
      b={c,fig:kr.fig}; TDM_SKBILD_STARR.set(s,b);
    }
    const q=kr.fig/b.fig;
    ctx.drawImage(b.c,x-180*q,y+kr.koerperHoch-260*q,360*q,360*q);
    return true;
  }
  // Direkt nach einer Figur: was an ihr haengt (x,y = Koerpermitte im Bild).
  function tdmSkBildFigur(kr,u,x,y){
    if(u.down)return;
    const uhr=tdmSkBildUhr(), zf=zeitFaktor(), fuss=y+kr.koerperHoch;
    let brennt=false;
    for(const s of tdmSkBild){
      if(s.art==="feuerwand"){
        if(U[s.wer]===u&&t<s.ab+0.6/zf)tdmSkBildObenListe.push(()=>tdmSkBildHand(kr,x,y,s));
        if(u.side!==s.side&&t>=s.ab&&t<s.bis&&tdmSkillWandAbstand(s.wand,u.x,u.y)<=TDM_SKILL.feuerwand.radius)brennt=true;
        continue;
      }
      if(U[s.ziel]!==u||t<s.ab||t>=s.bis)continue;
      const da=(t-s.ab)*zf, rest=(s.bis-t)*zf;
      if(s.art==="ranken")tdmSkBildStreifen("ranken",Math.floor(uhr*10)%12,56,48,x,fuss+4*kr.fig,kr.fig*1.75,kr.fig*1.3,28,43,Math.min(1,rest/0.3),false,da/0.4);
      else if(s.art==="eisblock"){
        const fi=Math.floor(uhr*12)%16, hoch=fuss+9*kr.fig, m=kr.fig*1.95;
        tdmSkBildStreifen("eisblock",fi,48,64,x,hoch,m,m,24,61,0.42,false,da/0.22);
        tdmSkBildStreifen("eisrand",fi,48,64,x,hoch,m,m,24,61,1,false,da/0.22);   // der Rand deckend, die Flaechen durchsichtig
      }else if(s.art==="schild"){
        ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=Math.min(1,rest/0.5)*(0.5+0.12*Math.sin(uhr*5));
        ctx.strokeStyle="#ffd76a"; ctx.lineWidth=2.5*kr.fig; ctx.beginPath(); ctx.ellipse(x,fuss-22*kr.fig,24*kr.fig,32*kr.fig,0,0,6.283); ctx.stroke(); ctx.restore();
      }
    }
    if(brennt){
      tdmSkBildStreifen("feuerwand",(Math.floor(uhr*14))%8,56,64,x-7*kr.fig,fuss-14*kr.fig,kr.fig*0.3,kr.fig*0.38,28,57,1,false);
      tdmSkBildStreifen("feuerwand",(Math.floor(uhr*14)+3)%8,56,64,x+8*kr.fig,fuss-26*kr.fig,kr.fig*0.27,kr.fig*0.34,28,57,1,true);
    }
  }
  // Kamera: beim Wirken eines Skills sind Zaubernder und Ziel zusammen im Bild (ruhige Fahrt, mindestens 1,6 Zuschauer-Sekunden je Wahl).
  function tdmSkBildKamera(basis){
    tdmSkBildFrisch();
    const zf=zeitFaktor(), dauer=(s)=>(s.art==="feuerwand"?3.2:2.2)/zf;
    let k=tdmSkBildKam;
    let s=k&&t-k.seit<1.6/zf&&t<k.s.ruf+dauer(k.s)?k.s:tdmSkBild.filter(x=>t>=x.ruf&&t<x.ruf+dauer(x)).pop();
    if(!s){ tdmSkBildKam=null; return null; }
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H, A=U[s.wer], Z=s.art==="feuerwand"?{x:s.x,y:s.y}:U[s.ziel];
    const gx=(A.x+Z.x)/2*mx, gy=(A.y+Z.y)/2*my, weit=Math.hypot((A.x-Z.x)*mx,(A.y-Z.y)*my);
    const zoom=Math.max(1.6,Math.min(2.3,17/(weit+3)));
    if(!k)k=tdmSkBildKam={s,seit:t,gx,gy,zoom,uhr:t};
    if(k.s!==s){ k.s=s; k.seit=t; }
    const a=1-Math.exp(-Math.max(0,Math.min(0.25,(t-k.uhr)*zf))*4); k.uhr=t;
    k.gx+=(gx-k.gx)*a; k.gy+=(gy-k.gy)*a; k.zoom+=(zoom-k.zoom)*a;
    tdmSkBildKr=kernRegieKrBauen(basis,k.zoom,k.gx,k.gy,W/2,H*0.6,tdmSkBildKr);
    return tdmSkBildKr;
  }
  // </hash-aus>
