  // <hash-aus> SZENEN DER I-SPY-HALLE AUS DEM DIRTY-SPORT-BAUSTEIN (27.12.). Nur Anzeige: liest ISPY_DS_SZENEN (42-03, haengt an den
  // Runden-Zeilen) und stellt die Beteiligten so, dass man eine Szene ganz sieht: hinschauen, loslaufen, Beruehrung nur, wenn beide
  // nebeneinander stehen, Wirkung. Eine Szene ist der Hauptort, bis sie zu Ende ist; es laeuft immer nur eine. Wer dran beteiligt
  // ist, geht erst zum naechsten Zug, wenn sie vorbei ist. Ohne die Regel gibt es keine Szenen und nichts aendert sich.
  // Zeiten in Einheiten der I-Spy-Anzeigeuhr (isiUhr laeuft mit rund 0,37 je echter Sekunde): 0,3 sind also rund 0,8 s.
  const ISI_DS=Object.freeze({hin:0.3, tempo:420, laufMin:0.3, laufMax:0.9, neben:30, ringen:0.95, halt:0.6, warteZuege:1.6});
  function isiDsNeu(){ isi.ds={lauf:null, fertig:new Set(), wartet:new Map(), log:[], weg:new Map()}; }
  const isiDsListe=(u,d)=>{ const r=d>=0&&u.runden&&u.runden[d]; return r?ISPY_DS_SZENEN.get(r)||null:null; };
  const isiDsIst=(x,u)=>!!x&&x.n===u.n&&x.side===u.side;
  // Hat `u` in Zug `d` selbst etwas vor (stoert oder schuetzt)? Dann geht er nicht erst zum naechsten Kollegen.
  const isiDsHatVor=(u,d)=>(isiDsListe(u,d)||[]).some(z=>isiDsIst(z.a,u)||isiDsIst(z.h,u));
  function isiDsHaelt(u,s){
    const st=isi.ds, l=st&&isiDsListe(u,s.d); if(!l)return false;
    return l.some(z=>!st.fertig.has(z));
  }
  const isiDsWeich=(t)=>{ const k=Math.max(0,Math.min(1,t)); return k*k*(3-2*k); };
  function isiDsGeh(o,von,nach,t){
    const k=Math.max(0,Math.min(1,t));
    o.s.von=von; o.s.ziel=nach; o.x=von.x+(nach.x-von.x)*k; o.y=von.y+(nach.y-von.y)*k; o.phase=k<1?"gehen":"idle"; o.dreht=false; o.wartet=false;
  }
  function isiDsSteh(o,p,blick){ o.s.von=p; o.s.ziel=p; o.x=p.x; o.y=p.y; o.phase="idle"; o.blickZu=blick||null; o.wartet=false; }
  function isiDsStart(z,orte,A,B,H,clk){
    const PA={x:A.x,y:A.y}, PB={x:B.x,y:B.y}, PH=H?{x:H.x,y:H.y}:null;
    const dir=Math.abs(PB.x-PA.x)>2?(PB.x>PA.x?1:-1):(A.u.side===0?1:-1);
    const nahe=(q)=>({x:Math.max(40,Math.min(W-40,q.x)),y:q.y});
    const K=nahe(z.art==="rettung"?{x:PB.x-dir*88,y:PB.y+4}:{x:PB.x-dir*ISI_DS.neben,y:PB.y+2});
    const KH=H?nahe({x:PB.x-dir*40,y:PB.y+2}):null;
    const lauf=Math.max(ISI_DS.laufMin,Math.min(ISI_DS.laufMax,Math.hypot(K.x-PA.x,K.y-PA.y)/ISI_DS.tempo));
    let idx=B.s.idx;
    if(idx==null){ let d=1e9; for(const p of orte.values()){ const e=Math.hypot(p.x-PB.x,p.y-PB.y); if(e<d){ d=e; idx=p.idx; } } }
    return {z,t0:clk,PA,PB,PH,K,KH,dir,lauf,idx,side:A.u.side,blk:ispyAnzeigeBlock,karte:null};
  }
  // Ein Schritt der laufenden Szene: setzt Stellungen. Rueckgabe false = vorbei.
  function isiDsSpielen(sz,A,B,H,clk){
    const z=sz.z, q=clk-sz.t0, hin=ISI_DS.hin, da=hin+sz.lauf, dir=sz.dir, st=isi.ds;
    for(const o of [A,B,H])if(o){ o.inSzene=true; o.stoss=null; o.dx=0; o.dy=0; }
    sz.karte=null;
    if(q<hin){
      // Erst hinschauen, dann loslaufen.
      isiDsSteh(A,sz.PA,B); if(H)isiDsSteh(H,sz.PH,B);
      B.frageSzene=z.art==="klau";
      return true;
    }
    if(z.art==="rettung"){
      const lh=sz.lauf*0.7, halt=da+ISI_DS.halt;
      if(q<da){ isiDsGeh(A,sz.PA,sz.K,(q-hin)/sz.lauf); if(q-hin<lh)isiDsGeh(H,sz.PH,sz.KH,(q-hin)/lh); else isiDsSteh(H,sz.KH,A); }
      else if(q<halt){ isiDsSteh(A,sz.K,H); isiDsSteh(H,sz.KH,A); }
      else { isiDsGeh(A,sz.K,{x:sz.K.x-dir*34,y:sz.K.y+10},(q-halt)/0.3); isiDsSteh(H,sz.KH,A); }
      if(q>=hin+lh){ sz.karte={kopf:H.u.n+" stellt sich vor "+B.u.n,farbe:"#8fe39a"}; H.schirm=A; }
      return q<halt+0.4;
    }
    if(q<da){ isiDsGeh(A,sz.PA,sz.K,(q-hin)/sz.lauf); B.frageSzene=z.art==="klau"; return true; }
    const n=q-da;   // ab hier stehen beide direkt nebeneinander
    if(z.art==="rangelei"){
      const R=ISI_DS.ringen, rutsch=isiDsWeich((n-R)/0.2);
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.PB,A);
      if(n<R){ A.kampf=B.kampf=true; const w=Math.sin(clk*55)*6; A.x+=w; B.x+=w; A.y+=Math.cos(clk*41)*2; sz.karte={kopf:A.u.n+" und "+B.u.n+" zerren aneinander",farbe:"#ffb39c"}; }
      else {
        const verlierer=z.sieger&&isiDsIst(z.sieger,A.u)?B:z.sieger?A:null;
        if(verlierer){ verlierer.x+=(verlierer===B?dir:-dir)*32*rutsch; sz.karte={kopf:(verlierer===B?A:B).u.n+" setzt sich durch",farbe:"#f2d75a"}; }
        else sz.karte={kopf:z.ausgang==="eskaliert"?"Jetzt wird es ein Duell":"Sie lassen voneinander ab",farbe:"#ffb39c"};
      }
      return n<R+0.55;
    }
    // STOSS (und Klau): der Schlag selbst laeuft ueber die vorhandene Schubs-Darstellung.
    const S=0.6;
    if(n<S){
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.PB,A);
      const aus=z.sitzt?"treffer":"abgeprallt", c=n/S;
      A.stoss={c,gegner:B,S:{rolle:"taeter",ausgang:aus,gegner:B.u.n}}; B.stoss={c,gegner:A,S:{rolle:"opfer",ausgang:aus,gegner:A.u.n}};
      B.frageSzene=z.art==="klau"&&c<0.38;
      if(z.art==="klau"&&c>0.6)sz.karte={kopf:A.u.n+(z.uebernimmt?" schnappt "+B.u.n+" den Platz weg":" drängt "+B.u.n+" weg"),farbe:"#f2d75a"};
      return true;
    }
    if(z.art!=="klau"){ isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.PB,A); return n<S+0.15; }
    // Der Bestohlene weicht, der Dieb stellt sich an seinen Platz und arbeitet weiter.
    const m=n-S, W2={x:Math.max(40,Math.min(W-40,sz.PB.x+dir*74)),y:Math.min(404,sz.PB.y+30)};
    isiDsGeh(B,sz.PB,W2,m/0.35);
    if(z.uebernimmt){
      if(m<0.3)isiDsGeh(A,sz.K,sz.PB,m/0.3);
      else { isiDsSteh(A,sz.PB,null); A.s.idx=sz.idx; A.phase="suchen"; }
    } else isiDsSteh(A,sz.K,B);
    sz.karte={kopf:A.u.n+(z.uebernimmt?" schnappt "+B.u.n+" den Platz weg":" drängt "+B.u.n+" weg"),farbe:"#f2d75a"};
    return m<0.9;
  }
  function isiDsStellung(art,liste,orte){
    const st=isi.ds; if(!st)return;
    const clk=isiUhr(), finde=(x)=>x?liste.find(o=>isiDsIst(x,o.u)):null;
    if(st.lauf&&st.lauf.blk!==ispyAnzeigeBlock){ st.fertig.add(st.lauf.z); st.lauf=null; }
    if(!st.lauf){
      const offen=[];
      for(const o of liste)for(const z of isiDsListe(o.u,o.s.d)||[])if(!st.fertig.has(z)&&!offen.includes(z))offen.push(z);
      offen.sort((a,b)=>a.d-b.d||a.t-b.t);
      for(const z of offen){
        const A=finde(z.a), B=finde(z.b), H=finde(z.h), alle=[A,B,H].filter(Boolean);
        if(!A||!B||(z.h&&!H)||alle.some(o=>o.s.d>z.d)){ st.fertig.add(z); continue; }
        if(!st.wartet.has(z))st.wartet.set(z,clk);
        if(alle.every(o=>o.s.d===z.d)&&(B.s.idx==null||B.alter>=B.z.geh)){ st.lauf=isiDsStart(z,orte,A,B,H,clk); st.log.push({art:z.art,d:z.d,t:clk,a:z.a.n,b:z.b.n}); break; }
        // Kommt einer nie an, wartet niemand ewig.
        if(clk-st.wartet.get(z)>ISI_DS.warteZuege*ispyVizZyklus(art))st.fertig.add(z);
      }
    }
    const sz=st.lauf; if(!sz)return;
    const A=finde(sz.z.a), B=finde(sz.z.b), H=finde(sz.z.h);
    if(!A||!B||!isiDsSpielen(sz,A,B,H,clk)){
      st.fertig.add(sz.z); st.lauf=null;
      // Wo die Szene endet, steht man auch; nichts springt zurueck.
      for(const o of [A,B,H])if(o){ const p={x:o.x,y:o.y}; o.s.von=p; o.s.ziel=p; }
      if(B&&sz.z.art==="klau"){ B.s.idx=null; B.s.platz=0; }
    }
  }
  const isiDsFokus=()=>isi.ds&&isi.ds.lauf||null;
  // Bildausschnitt der Szene: Mitte der Beteiligten, Zoom zwischen der Grundstufe und 1,5 (Platz fuer das Schild darueber).
  function isiDsRahmen(teil){
    const xs=teil.map(o=>o.x), ys=teil.map(o=>o.y), l=Math.min(...xs), r=Math.max(...xs), t=Math.min(...ys)-150, b=Math.max(...ys)+20;
    return {x:(l+r)/2, y:(t+b)/2, z:Math.max(ISI_ZOOM,Math.min(1.5,W/(r-l+300),H/(b-t+30)))};
  }
  // Wer nicht dazugehoert, macht Platz (nur im Bild, weich hin und zurueck), damit keiner die Szene verdeckt.
  function isiDsPlatz(liste){
    const st=isi.ds; if(!st)return;
    const teil=st.lauf?liste.filter(o=>o.inSzene):[];
    for(const o of liste){
      let ziel=0;
      if(!o.inSzene)for(const t of teil){
        const dx=o.x-(t.x+(t.dx||0)), dy=o.y-(t.y+(t.dy||0));
        if(Math.abs(dx)<46&&dy>-30&&dy<64){ ziel=(dx>=0?1:-1)*(62-Math.abs(dx)); break; }
      }
      const war=st.weg.get(o.u)||0, neu=war+(ziel-war)*0.18;
      if(Math.abs(neu)<0.5){ st.weg.delete(o.u); continue; }
      st.weg.set(o.u,neu); o.dx=(o.dx||0)+neu;
    }
  }
  // Ueber den Figuren: das Schild der Szene (die eine grosse Ansage) und der Halt-Bogen des Beschuetzers.
  function isiDsWirkung(liste,belegt,sicht){
    const sz=isiDsFokus(); if(!sz)return;
    for(const o of liste){
      if(!o.schirm)continue;
      const g=o.schirm, mx=o.x+(g.x-o.x)*0.45, my=(o.y+g.y)/2-24, r=g.x>o.x?1:-1;
      ctx.save(); ctx.strokeStyle="#8fe39a"; ctx.lineWidth=3.5; ctx.beginPath(); ctx.ellipse(mx,my,9,22,0,r>0?-1.2:Math.PI-1.2,r>0?1.2:Math.PI+1.2); ctx.stroke(); ctx.restore();
    }
    // Beim Gerangel fliegen sichtbar die Funken zwischen den beiden.
    const R=liste.filter(o=>o.kampf&&o.inSzene);
    if(R.length===2&&Math.sin(isiUhr()*26)>-0.2){
      const x=(R[0].x+R[1].x)/2, y=(R[0].y+R[1].y)/2-34, dreh=Math.floor(isiUhr()*14)*0.7;
      ctx.save(); ctx.strokeStyle="#ffe27a"; ctx.lineWidth=2.5;
      for(let i=0;i<5;i++){ const w=dreh+i*1.2566; ctx.beginPath(); ctx.moveTo(x+Math.cos(w)*7,y+Math.sin(w)*7); ctx.lineTo(x+Math.cos(w)*16,y+Math.sin(w)*16); ctx.stroke(); }
      ctx.restore();
    }
    if(!sz.karte)return;
    const teil=liste.filter(o=>o.inSzene); if(!teil.length)return;
    const mx=teil.reduce((s,o)=>s+o.x,0)/teil.length, oben=Math.min(...teil.map(o=>o.y));
    setzeFont(ctx,"800 17px "+ISI_SCHRIFT); const w=ctx.measureText(sz.karte.kopf).width+18, h=26;
    const l=Math.max(sicht.l+2,Math.min(sicht.r-w-2,mx-w/2)), t=Math.max(sicht.t+2,oben-134>sicht.t+2?oben-134:Math.min(sicht.b-h-2,Math.max(...teil.map(o=>o.y))+30));
    belegt.push({l,r:l+w,t,b:t+h});
    isiTafel(l,t,w,h,sz.karte.farbe); isiText(sz.karte.kopf,l+w/2,t+h/2+0.5,sz.karte.farbe,17,"800");
  }
  // </hash-aus>
