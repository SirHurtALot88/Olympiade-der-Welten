  // <hash-aus> GEWICHTHEBEN SEIL-BILD (30.12., Probe): reine Anzeige, liest nur SEIL (41-05), kein rr(), kein Feld an Teilnehmern.
  // ==================== DAS SEIL: ISOMETRISCH, EIGENE KULISSE ====================
  // Seilachse schraeg durch die Halle (Seite 0 oben links, Seite 1 unten rechts); Meter -> Bild ueber seilP(s, quer). Alle Figuren,
  // beide Teams und das Seil sind zusammen im Bild; bei Sturz, Rammbock und Abloesung faehrt die Kamera nah an Akteur und Ziel.
  const SEILB=Object.freeze({CX:620, Y0:322, K:64, STEIG:0.28, FIG:1.5});
  const seilbSt={kam:null,letzteT:null};
  const seilP=(s,quer)=>({x:SEILB.CX+s*SEILB.K-(quer||0)*SEILB.K*0.45, y:SEILB.Y0+s*SEILB.K*SEILB.STEIG+(quer||0)*SEILB.K*0.5});
  const seilKurz=(n)=>String(n||"").split(" ")[0];
  const seilKomma=(v)=>Math.abs(v).toFixed(1).replace(".",",");
  // Ereignis -> [Dauer s, Zoom gegenueber dem Ruhebild]
  const SEILB_FOKUS=Object.freeze({sturz:[1.8,1.5], ramm:[2.0,1.6], rammstart:[1.4,1.4], griff:[1.2,1.4], leer:[1.2,1.3]});
  // Alle Figuren eines Bildes mit Meterposition: {side, id, u, s, quer, z, bild}
  function seilbFiguren(f){
    const out=[], ziel=SEIL.zuege[f.zi].ziel;
    for(const side of [0,1]){
      const dir=side===0?-1:1;
      let bankNr=0;
      for(const e of f.z[side]){
        const u=TEILNEHMER.find(t=>t.side===side&&t.id===e.id); if(!u)continue;
        // Bank (Einzelduell): neben der Bahn, feuert an; steht nicht am Seil.
        // Hinter der Siegfahne aufgereiht: Fahne und Ziellinie bleiben frei.
        if(e.bank){ out.push({side,id:e.id,u,s:dir*(ziel+1.3+bankNr*0.75),quer:-2.2,e,ramm:null}); bankNr++; continue; }
        let s=f.x+dir*e.s, quer=0, ramm=null;
        const R=f.ramm[side];
        if(R&&R.id===e.id){
          const zs=f.z[1-side].find(o=>o.id===R.ziel);
          if(zs){ const zielS=f.x-dir*zs.s+dir*0.62, k=R.zurueck>0?1-R.zurueck:R.p;
            s=s+(zielS-s)*k; quer=Math.sin(Math.min(1,k)*Math.PI)*0.9+(k>0.85?0.18:0); ramm={k, schlag:R.treffer&&R.zurueck===0, zurueck:R.zurueck>0}; }
        } else if(e.gang==="wechsel"){ quer=1.0; }
        out.push({side,id:e.id,u,s,quer,e,ramm});
      }
    }
    return out;
  }
  // EIGENE KULISSE: freier Iso-Boden und eine Wand PARALLEL zum Seil (dahinter Publikum), damit keine Figur in einer Wand steht.
  // (Die Ecken der Lastenlager-Halle aus 46-15 schnitten die lange Seilschraege.) Alles in Weltkoordinaten, gleiche Bilder wie dort.
  function seilbKulisse(farben,kurz){
    const boden=hbiBild("boden"), stein=hbiBild("stein"), WQ=-3.1, A=-24, B=24, HOCH=92;
    ctx.fillStyle="#6b5a43"; ctx.fillRect(-1600,-900,4400,2800);
    if(boden){ const m=32, t=HBI.T; ctx.save(); ctx.translate(SEILB.CX,SEILB.Y0); ctx.transform(t*0.5/m,t*0.25/m,-t*0.5/m,t*0.25/m,0,0);
      ctx.fillStyle=ctx.createPattern(boden,"repeat"); ctx.fillRect(-90*m,-90*m,180*m,180*m); ctx.restore(); }
    ctx.fillStyle="rgba(30,18,30,.34)"; ctx.fillRect(-1600,-900,4400,2800);
    const a=seilP(A,WQ), b=seilP(B,WQ);
    const flaeche=(h0,h1,fill)=>hbiPoly(ctx,[[a.x,a.y-h0],[b.x,b.y-h0],[b.x,b.y-h1],[a.x,a.y-h1]],fill);
    flaeche(HOCH,1100,"#0d0c10");
    seilbTribuene(WQ,HOCH);
    if(stein){ ctx.save(); hbiPoly(ctx,[[a.x,a.y],[b.x,b.y],[b.x,b.y-HOCH],[a.x,a.y-HOCH]]); ctx.clip();
      ctx.translate(a.x,a.y-HOCH); ctx.transform(1,(b.y-a.y)/(b.x-a.x),0,1,0,0); ctx.scale(1,1); ctx.fillStyle=ctx.createPattern(stein,"repeat"); ctx.fillRect(0,0,b.x-a.x,HOCH); ctx.restore(); }
    else flaeche(0,HOCH,"#4c4852");
    flaeche(0,HOCH,"rgba(14,12,26,.5)"); flaeche(HOCH-12,HOCH,"#2a1f16"); flaeche(HOCH-14,HOCH-12,"#5a4330"); flaeche(0,10,"rgba(0,0,0,.45)");
    for(let i=-7;i<=7;i++){
      const q=seilP(i*2.6,WQ);
      if(i%2===0){ const sd=i<0?0:1; hbiPoly(ctx,[[q.x-20,q.y-78],[q.x+20,q.y-64],[q.x+20,q.y-22],[q.x,q.y-18],[q.x-20,q.y-36]],farben[sd],"rgba(0,0,0,.6)",2);
        hbiText(kurz[sd],q.x,q.y-50,"#f4ecd8",15,"center"); }
      else hbiStelle("fackel",q.x,q.y+6,0.95,false,0.86);
    }
    // Publikum vor der Wand, Lagergut an ihrem Fuss
    for(let i=0;i<34;i++){ const s=-9.6+i*0.58, q=seilP(s,WQ+0.45), im=hbiBild(kernHash(i,7,3)<0.5?"pub_a":"pub_b"); if(!im||(i%9)===4)continue;
      ctx.drawImage(im,Math.round(q.x-30),Math.round(q.y-32+((i%3)-1)*2),58,35); }
  }
  // RAENGE UEBER DER MAUER: ansteigende Stufen mit denselben Zuschauerbildern, nach oben dunkler, darueber Nachthimmel.
  function seilbTribuene(WQ,HOCH){
    const A=-22, B=22, STUFE=34, REIHEN=13;
    const a=seilP(A,WQ), b=seilP(B,WQ);
    for(let r=REIHEN-1;r>=0;r--){
      const h0=HOCH+r*STUFE, hell=1-r/(REIHEN+2);
      hbiPoly(ctx,[[a.x,a.y-h0],[b.x,b.y-h0],[b.x,b.y-h0-STUFE],[a.x,a.y-h0-STUFE]],"rgb("+Math.round(20+38*hell)+","+Math.round(16+26*hell)+","+Math.round(24+22*hell)+")");
      ctx.globalAlpha=Math.max(0.18,hell*0.9);
      for(let i=0;i<64;i++){ const sM=-22+i*0.7+((r%2)*0.35), q=seilP(sM,WQ); if(kernHash(i,r+3,11)<0.14)continue;
        const im=hbiBild(kernHash(i,r,17)<0.5?"pub_a":"pub_b"); if(!im)continue;
        const hop=Math.max(0,Math.sin(SEIL.t*3.5+i*1.3+r))*1.6;
        ctx.drawImage(im,Math.round(q.x-27),Math.round(q.y-h0-31-hop),54,33); }
      ctx.globalAlpha=1;
      hbiPoly(ctx,[[a.x,a.y-h0],[b.x,b.y-h0],[b.x,b.y-h0-6],[a.x,a.y-h0-6]],"rgba(94,68,48,"+(0.35+0.5*hell).toFixed(2)+")");
    }
    // Dachkante und Nachthimmel
    const oben=HOCH+REIHEN*STUFE;
    hbiPoly(ctx,[[a.x,a.y-oben],[b.x,b.y-oben],[b.x,b.y-oben-18],[a.x,a.y-oben-18]],"#3a2a1d");
    hbiPoly(ctx,[[a.x,a.y-oben-18],[b.x,b.y-oben-18],[b.x,b.y-oben-900],[a.x,a.y-oben-900]],"#141a2e");
    ctx.fillStyle="rgba(230,236,255,.55)";
    for(let i=0;i<90;i++){ const sM=-22+kernHash(i,41,3)*44, q=seilP(sM,WQ), h=oben+30+kernHash(i,43,7)*260; ctx.fillRect(q.x,q.y-h,2+(i%3===0?1:0),2); }
    for(let i=-7;i<=7;i+=2){ const q=seilP(i*2.6,WQ); hbiStelle("fackel",q.x,q.y-oben+8,0.8,false,0.86); }
  }
  function seilbLinie(sM,farbe,breit,strich){
    const a=seilP(sM,-1.35), b=seilP(sM,1.35);
    ctx.save(); ctx.strokeStyle=farbe; ctx.lineWidth=breit; if(strich)ctx.setLineDash(strich); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.restore();
  }
  // ZUGBAHN: festgetretene Bahn mit Randlinien, Mittellinie, Siegmarken (Fahnen in Teamfarbe) und Schlammgrube in der Mitte.
  function seilbBahn(f,farben,kurz,ziel){
    const L=ziel+4.4, Q=1.35, poly=(s0,s1,q0,q1,fill)=>{ const a=seilP(s0,q0), b=seilP(s1,q0), c=seilP(s1,q1), d=seilP(s0,q1); hbiPoly(ctx,[[a.x,a.y],[b.x,b.y],[c.x,c.y],[d.x,d.y]],fill); };
    poly(-L,L,-Q,Q,"rgba(196,160,110,.22)");
    for(const q of [-Q,Q]){ const a=seilP(-L,q), b=seilP(L,q); ctx.strokeStyle="rgba(244,236,216,.55)"; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
    // Zone hinter der Siegmarke in Teamfarbe
    ctx.save(); ctx.globalAlpha=0.2; poly(-L,-ziel,-Q,Q,farben[0]); poly(ziel,L,-Q,Q,farben[1]); ctx.restore();
    // Schlammgrube: nasser Rand, dunkle Mitte, Glanz
    const m=seilP(0,0), oval=(sm,qm,fill)=>{ ctx.fillStyle=fill; ctx.beginPath();
      for(let i=0;i<=28;i++){ const w=i/28*6.2832, rr0=1+(kernHash(i%28,21,5)-0.5)*0.22, p=seilP(Math.cos(w)*sm*rr0,Math.sin(w)*qm*rr0); if(i)ctx.lineTo(p.x,p.y); else ctx.moveTo(p.x,p.y); }
      ctx.closePath(); ctx.fill(); };
    oval(0.82,1.22,"#4a3320"); oval(0.64,1.0,"#2c1d11"); oval(0.3,0.5,"rgba(120,96,70,.35)");
    for(let i=0;i<7;i++){ const p=seilP((kernHash(i,31,2)-0.5)*0.8,(kernHash(i,37,4)-0.5)*1.3); ctx.fillStyle="rgba(190,166,128,.45)"; ctx.fillRect(p.x-3,p.y,6+i%3*3,2); }
    seilbLinie(0,"rgba(244,236,216,.9)",3,[12,8]); seilbLinie(-ziel,farben[0],8); seilbLinie(ziel,farben[1],8);
  }
  function seilbSiegfahnen(farben,kurz,ziel){
    const Q=1.35;
    for(const sd of [0,1]){
      const q=seilP((sd?1:-1)*ziel,-Q-0.15), w=Math.sin(SEIL.t*3+sd*2)*3;
      ctx.strokeStyle="#2b1d10"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.lineTo(q.x,q.y-70); ctx.stroke();
      hbiPoly(ctx,[[q.x,q.y-70],[q.x+40,q.y-62+w],[q.x,q.y-48]],farben[sd],"rgba(0,0,0,.6)",1.5);
      hbiText("SIEG "+kurz[sd],q.x,q.y-82,farben[sd],15,"center");
    }
  }
  // Rutschspuren: wohin die Fersen der gezogenen Seite in diesem Zug geschleift wurden (aus den gerechneten Bildern).
  function seilbSpuren(f){
    const jetzt=Math.max(0,Math.min(SEIL.bilder.length-1,Math.floor(SEIL.t/SEIL_KONF.dt)));
    let start=jetzt; while(start>0&&SEIL.bilder[start-1].zi===f.zi&&SEIL.bilder[start-1].ph!=="pause")start--;
    let lo=0, hi=0; for(let i=start;i<=jetzt;i++){ const x=SEIL.bilder[i].x; if(x<lo)lo=x; if(x>hi)hi=x; }
    // Seite 1 wird nach links gezogen (x<0), Seite 0 nach rechts (x>0): Furche vom Startplatz bis zum weitesten Punkt.
    for(const [side,weg] of [[1,lo],[0,hi]]){
      if(Math.abs(weg)<0.25)continue;
      for(const e of f.z[side]){ if(e.bank||e.gang)continue; const s0=(side?1:-1)*e.s;
        for(const q of [-0.16,0.2]){ const a=seilP(s0,q), b=seilP(s0+weg,q); ctx.strokeStyle="rgba(58,38,20,.55)"; ctx.lineWidth=5; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(a.x,a.y+3); ctx.lineTo(b.x,b.y+3); ctx.stroke(); }
      }
    }
  }
  // Publikum vorn: Reihe vor der Bahn, weit genug unter dem Seil, damit niemand verdeckt wird.
  function seilbPublikumVorn(f){
    const laut=f.ph==="ende";
    for(let i=0;i<30;i++){ const sM=-8.4+i*0.58, q=seilP(sM,3.55), im=hbiBild(kernHash(i,13,9)<0.5?"pub_a":"pub_b"); if(!im||(i%7)===3)continue;
      const hop=Math.max(0,Math.sin(SEIL.t*(laut?11:4)+i*1.7))*(laut?7:2);
      ctx.drawImage(im,Math.round(q.x-33),Math.round(q.y-30-hop+((i%3)-1)*3),66,40); }
  }
  function seilbStaub(x,y,t,n,a){
    for(let i=0;i<n;i++){ const p=(t*1.7+i*0.37)%1; ctx.fillStyle="rgba(214,188,140,"+(a*(1-p)).toFixed(3)+")";
      ctx.beginPath(); ctx.arc(x+(kernHash(i,11,3)-0.5)*30*(0.4+p),y-p*9+(kernHash(i,5,2)-0.5)*6,3+p*5,0,6.2832); ctx.fill(); }
  }
  // Freier Streifen der Leinwand: die Spielerkarten der App liegen links und rechts darueber (SEITEN_RAND_L/R, Host misst).
  const seilbFrei=()=>({// Waagrecht darf das Seil bis unter die Seitenkarten reichen: die enden ueber der Seilschraege.
    l:30+SEITEN_RAND_L*0.45, r:W-30-SEITEN_RAND_R*0.15, o:150, u:H-96});
  function seilbKamera(figs,f,t,dtBild){
    let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
    for(const g of figs){ if(g.e.bank)continue; const p=seilP(g.s,g.quer); minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y-84*SEILB.FIG); maxY=Math.max(maxY,p.y+34); }
    const F=seilbFrei();
    // RUHE: das ganze Seil bildfuellend.
    const basis=Math.max(0.6,Math.min(1.9,Math.min((F.r-F.l-30)/(maxX-minX+60),(F.u-F.o)/(maxY-minY))));
    let z=basis, cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const nah=(ps,faktor,k)=>{ if(!ps.length)return; cx+=(ps.reduce((a,p)=>a+p.x,0)/ps.length-cx)*k; cy+=(ps.reduce((a,p)=>a+p.y,0)/ps.length-44-cy)*k; z=basis*faktor; };
    const vorn=()=>figs.filter(g=>!g.e.bank).sort((a,b)=>Math.abs(a.s-f.x)-Math.abs(b.s-f.x)).slice(0,4).map(g=>seilP(g.s,g.quer));
    const zg=SEIL.zuege[f.zi];
    const ev=[...SEIL.ereignisse].reverse().find(e=>e.zi===f.zi&&SEILB_FOKUS[e.typ]&&t>=e.t&&t<e.t+SEILB_FOKUS[e.typ][0]);
    if(f.ph==="ende"){
      // ENTSCHEIDUNG: nah auf die Fahne und die vorderen Verlierer, die nach vorn gerissen werden.
      nah(vorn(),1.55,0.85);
    } else if(f.ph==="pause"){
      z=basis*0.92; cy+=44/z;
    } else if(f.ph==="zug"&&zg.art!=="duell"&&t>=zg.von+2){
      // ZUG 1 und 3: nah an die Vorderleute; nur Rammbock und Sturz verschieben den Blick.
      const namen=ev?[ev.wer,ev.ziel].filter(Boolean):[];
      const ziele=namen.length?figs.filter(g=>namen.includes(g.u.n)):[];
      if(ziele.length)nah(ziele.map(g=>seilP(g.s,g.quer)),Math.max(1.5,SEILB_FOKUS[ev.typ][1]),0.6);
      else nah(figs.filter(g=>!g.e.bank).sort((a,b)=>Math.abs(a.s-f.x)-Math.abs(b.s-f.x)).slice(0,6).map(g=>seilP(g.s,g.quer)),1.45,0.9);
    } else if(f.ph==="zug"&&ev){
      const namen=[ev.wer,ev.ziel].filter(Boolean);
      nah(namen.length?figs.filter(g=>namen.includes(g.u.n)).map(g=>seilP(g.s,g.quer)):vorn(),SEILB_FOKUS[ev.typ][1],0.75);
    } else if(f.ph==="zug"&&Math.abs(f.x)>zg.ziel*0.72){
      nah(vorn(),1.45,0.7);
    } else if(f.ph==="zug"&&(f.akt[0]==="ruck"||f.akt[1]==="ruck")){
      nah(vorn(),1.2,0.4);
    } else if(f.ph==="zug"&&zg.art==="duell"){
      nah(vorn().slice(0,2),1.3,0.9);
    }
    const sanft=!running||dtBild<0||dtBild>1?1:1-Math.exp(-3.2*dtBild), c=seilbSt.kam||{x:cx,y:cy,z};
    seilbSt.kam={x:c.x+(cx-c.x)*sanft, y:c.y+(cy-c.y)*sanft, z:c.z+(z-c.z)*sanft};
    return seilbSt.kam;
  }
  function seilbFigurZeichnen(g,f,t,farbe){
    const e=g.e, p=seilP(g.s,g.quer), sk=SEILB.FIG*(0.94+0.12*Math.max(0,Math.min(1,(p.y-170)/260)));
    const dir=g.side===0?-1:1, blick=g.side===0?3:1, aktion=f.akt[g.side];
    const amSeil=!g.ramm&&e.gang!=="wechsel"&&!e.bank;
    let neig=0, hop=0;
    if(e.bank){ hop=Math.max(0,Math.sin(t*5+g.id*2))*(e.jubel?12:4); }
    else if(e.jubel&&!e.sturz){ hop=Math.max(0,Math.sin(t*9+g.id*2))*10; neig=0; }
    else if(e.sturz){ const k=Math.min(1,e.sturz.p*3.5), auf=Math.max(0,(e.sturz.p-0.75)*4); neig=(e.sturz.art==="nach vorn"?-dir:dir)*1.3*k*(1-auf); }
    else if(amSeil&&!e.lose){
      neig=dir*(f.ph==="pause"?0.04:aktion==="stemmen"?0.55:aktion==="ruck"?(f.phase>0.5&&f.phase<1.7?(e.im?0.7:0.22):0.14):aktion==="nachlassen"?0.02:0.36);
      if(aktion==="ruck"&&e.im&&f.phase>0.5&&f.phase<1.7)hop=Math.sin((f.phase-0.5)/1.2*Math.PI)*3;
    }
    const laeuft=g.ramm?(!g.ramm.schlag):e.gang==="wechsel";
    const zieht=f.ph==="zug"&&amSeil&&aktion==="ziehen";
    hbiSchatten(p.x,p.y,19*sk,7*sk,0.36);
    const extra={vizAniPhase:laeuft?(t*3.2)%1:(zieht?((t*1.4+g.id*0.17)%1):0), vizPuste:e.puste/100};
    if(g.ramm&&g.ramm.schlag)extra.lunge=0.5;
    const blickJetzt=g.ramm&&g.ramm.zurueck?(g.side===0?1:3):e.gang==="wechsel"?(g.side===0?1:3):blick;
    ctx.save(); ctx.translate(p.x,p.y-hop); ctx.rotate(neig); ctx.translate(-p.x,-(p.y-hop));
    const kopf=hbiFigur(g.u,p.x,p.y-hop,sk,blickJetzt,extra,false);
    ctx.restore();
    g.p=p; g.sk=sk; g.kopf=kopf; g.neig=neig;
    // Fersen eingegraben: kleine Keile vor den Fuessen
    if(f.ph==="zug"&&amSeil&&!e.sturz&&aktion==="stemmen"){ ctx.fillStyle="#6b4c2e"; for(const o of [-9,9]){ ctx.beginPath(); ctx.moveTo(p.x+o-4,p.y+3); ctx.lineTo(p.x+o+4,p.y+3); ctx.lineTo(p.x+o-dir*5,p.y-6); ctx.fill(); } }
    if(f.ph==="zug"&&amSeil&&!e.sturz&&((aktion==="ruck"&&e.im&&f.phase>0.55&&f.phase<1.6)||aktion==="stemmen"))seilbStaub(p.x+dir*(-10),p.y+6,t+g.id,6,0.6);
    if(e.sturz&&e.sturz.p<0.6)seilbStaub(p.x+dir*10,p.y,t,9,0.7);
    if(e.lose){ ctx.fillStyle="#bfe0ff"; for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(p.x-dir*(14+i*7),p.y-34*sk+((t*3+i*0.3)%1)*14,2.2,0,6.2832); ctx.fill(); } }
  }
  function seilbHand(g){ return {x:g.p.x+(g.side===0?1:-1)*11*g.sk+Math.sin(g.neig)*30*g.sk, y:g.p.y-30*g.sk}; }
  function seilbSeil(figs,f,t){
    // Ankerpunkte: Haende der Ziehenden (Reihenfolge entlang der Achse) und die Fahne in der Mitte.
    const punkte=figs.filter(g=>!g.ramm&&!g.e.bank&&g.e.gang!=="wechsel"&&!g.e.sturz&&!g.e.lose).map(g=>({s:g.s,side:g.side,h:seilbHand(g)}));
    const mitte=seilP(f.x,0); punkte.push({s:f.x,side:-1,h:{x:mitte.x,y:mitte.y-34}});
    punkte.sort((a,b)=>a.s-b.s);
    const schlaff=[0,1].map(sd=>f.akt[sd]==="nachlassen"), ruck=(f.akt[0]==="ruck"||f.akt[1]==="ruck")&&f.phase>0.5&&f.phase<1.7;
    const weg=()=>{ ctx.beginPath();
      punkte.forEach((q,i)=>{ if(!i){ ctx.moveTo(q.h.x,q.h.y); return; }
        const a=punkte[i-1], seite=q.s<=f.x?0:1, durch=schlaff[seite]?16:(ruck?Math.sin(t*46+i)*2.2:3.5);
        ctx.quadraticCurveTo((a.h.x+q.h.x)/2,(a.h.y+q.h.y)/2+durch,q.h.x,q.h.y); }); };
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.strokeStyle="#3a2813"; ctx.lineWidth=8; weg(); ctx.stroke();
    ctx.strokeStyle=ruck?"#ffdf9a":"#c9a267"; ctx.lineWidth=4.5; weg(); ctx.stroke();
    ctx.strokeStyle="rgba(58,40,19,.55)"; ctx.lineWidth=4.5; ctx.setLineDash([3,7]); weg(); ctx.stroke();
    ctx.restore();
  }
  function seilbFahne(f,farben){
    const m=seilP(f.x,0), farbe=f.x<-0.15?farben[0]:f.x>0.15?farben[1]:"#f4ecd8";
    ctx.save(); ctx.strokeStyle="#2b1d10"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(m.x,m.y-4); ctx.lineTo(m.x,m.y-92); ctx.stroke();
    ctx.fillStyle=farbe; ctx.strokeStyle="rgba(0,0,0,.6)"; ctx.lineWidth=1.5; const w=Math.sin(SEIL.t*5)*4;
    ctx.beginPath(); ctx.moveTo(m.x,m.y-92); ctx.lineTo(m.x+34,m.y-84+w); ctx.lineTo(m.x,m.y-70); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function seilbRuf(x,y,text,farbe,px){ hbiText(text,x,y,farbe,px,"center",HBI_SERIF); }
  function seilbRufText(ev){
    return ev.typ==="aktion"?(ev.was==="ruck"?"HAU-RUCK!":ev.was==="stemmen"?"FERSEN!":ev.was==="nachlassen"?"los!":null)
      :ev.typ==="sturz"?(ev.grund==="ausgerutscht"?"AUSGERUTSCHT":"INS LEERE"):ev.typ==="griff"?"GRIFF!":ev.typ==="abloesung"?"Wechsel":ev.typ==="rammstart"?"RAMMBOCK!":ev.typ==="ramm"?(ev.sitzt?"UMGERANNT":"steht!"):null;
  }
  function seilbSatz(ev,namen){
    const tm=(sd)=>namen[sd];
    if(ev.typ==="start")return ev.was==="duell"?"Griff gefasst: Mann gegen Mann.":ev.was==="entscheidung"?"Der letzte Zug läuft.":"Griff gefasst. Los!";
    if(ev.typ==="aktion"){
      if(ev.was==="ruck")return SEIL.zuege[ev.zi].art==="duell"?seilKurz(ev.wer)+" setzt zum HAU-RUCK an"+(ev.mit?".":", verpasst aber den Takt."):(ev.wer?seilKurz(ev.wer)+" ruft den Takt: ":"")+"HAU-RUCK bei "+tm(ev.side)+" ("+ev.mit+" im Takt).";
      if(ev.was==="stemmen")return tm(ev.side)+" gräbt die Fersen ein.";
      if(ev.was==="nachlassen")return tm(ev.side)+" lässt plötzlich nach.";
      return null;
    }
    if(ev.typ==="leer")return "Der Ruck geht ins Leere: "+tm(ev.side)+" hat nachgelassen.";
    if(ev.typ==="sturz")return seilKurz(ev.wer)+" ("+tm(ev.side)+") "+(ev.grund==="ausgerutscht"?"rutscht aus.":"stolpert ins Leere.");
    if(ev.typ==="griff")return seilKurz(ev.wer)+" rutscht das Seil aus den Händen.";
    if(ev.typ==="abloesung")return seilKurz(ev.wer)+" ist leer und geht nach hinten durchatmen.";
    if(ev.typ==="rammstart")return seilKurz(ev.wer)+" lässt los und rennt auf "+seilKurz(ev.ziel)+" zu!";
    if(ev.typ==="ramm")return ev.sitzt?"Rammbock! "+seilKurz(ev.ziel)+" geht zu Boden.":seilKurz(ev.ziel)+" hält dem Rammbock stand.";
    if(ev.typ==="ende")return ev.side==null?"Unentschieden am Seil.":Math.abs(ev.x)>=SEIL.zuege[ev.zi].ziel?"Die Fahne ist drüben: Zug an "+tm(ev.side)+"!":"Zeit um: Zug an "+tm(ev.side)+" mit "+seilKomma(ev.x)+" m Vorsprung.";
    return null;
  }
  const SEILB_GEWICHT=Object.freeze({ende:9,ramm:8,rammstart:7,sturz:6,leer:5,abloesung:4,griff:3,start:2,aktion:1});
  // Kleine Fahnenleiste oben rechts im freien Streifen (dort ist ueber der Seilschraege nichts); Puste steht je Figur am Fuss.
  // Titel und Zugstand oben (mittig im freien Streifen): TAUZIEHEN, ein Kasten je Zug (Farbe = Gewinner), darunter die Seillage.
  function seilbTafel(f,farben,namen,kurz,t){
    // Unten links: oben liegt der Kopf der App, unten mittig die Bedienleiste, unten rechts endet das Seil.
    const F=seilbFrei(), wT=Math.min(330,F.r-F.l), x0=12, y0=H-176;
    hbiTafelKasten(x0,y0,wT,100);
    const z=seilStand(), zg=SEIL.zuege[f.zi], ziel=zg.ziel;
    hbiZeile("TAUZIEHEN",x0+wT/2,y0+15,"#f2c34d",20,wT-130,HBI_SERIF);
    hbiText(kurz[0]+" "+z[0],x0+14,y0+15,farben[0],20,"left"); hbiText(z[1]+" "+kurz[1],x0+wT-14,y0+15,farben[1],20,"right");
    const bw=(wT-28-16)/3;
    SEIL.zuege.forEach((q,i)=>{
      const bx=x0+14+i*(bw+8), by=y0+28, fertig=t>=q.ende||done, aktiv=i===f.zi&&!fertig;
      ctx.fillStyle=fertig&&q.sieger!=null?farben[q.sieger]:"rgba(255,255,255,.08)"; ctx.globalAlpha=fertig?0.85:1; ctx.fillRect(bx,by,bw,24); ctx.globalAlpha=1;
      if(aktiv){ ctx.strokeStyle="#f2c34d"; ctx.lineWidth=2.5; ctx.strokeRect(bx+1,by+1,bw-2,22); }
      hbiZeile((i+1)+" · "+(fertig&&q.sieger!=null?kurz[q.sieger]:q.art==="alle"?"Alle":q.art==="duell"?"Duell":"Finale"),bx+bw/2,by+12.5,fertig||aktiv?"#fff":"#b9b2a2",15,bw-8);
    });
    const gx=x0+22, gw=wT-44, gy=y0+68;
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(gx,gy,gw,7);
    ctx.fillStyle=farben[0]; ctx.fillRect(gx,gy-4,5,15); ctx.fillStyle=farben[1]; ctx.fillRect(gx+gw-5,gy-4,5,15);
    ctx.fillStyle="rgba(244,236,216,.6)"; ctx.fillRect(gx+gw/2-1,gy-4,2,15);
    const mx=gx+gw/2+Math.max(-1,Math.min(1,f.x/ziel))*gw/2;
    ctx.fillStyle="#f2c34d"; ctx.beginPath(); ctx.moveTo(mx,gy+3); ctx.lineTo(mx-8,gy-9); ctx.lineTo(mx+8,gy-9); ctx.fill();
    const fuehrt=f.x<-0.05?0:f.x>0.05?1:null;
    hbiZeile(fuehrt==null?"Gleichstand am Seil":namen[fuehrt]+" +"+seilKomma(f.x)+" m von "+seilKomma(ziel)+" m",x0+wT/2,y0+88,fuehrt==null?"#f4ecd8":farben[fuehrt],16,wT-20);
  }
  // Ansage vor jedem Zug: wer zieht gegen wen bzw. wer ist neuer Anker.
  function seilbAnsage(f,farben){
    const zg=SEIL.zuege[f.zi], F=seilbFrei(), mitte=(F.l+F.r)/2, y=H-170, w=Math.min(500,F.r-F.l-40);
    hbiTafelKasten(mitte-w/2,y,w,72,"rgba(242,195,77,.8)");
    hbiZeile("ZUG "+(f.zi+1)+": "+zg.name.toUpperCase(),mitte,y+20,"#f2c34d",24,w-24,HBI_SERIF);
    if(zg.duellanten){
      hbiZeile(seilKurz(zg.duellanten[0]),mitte-w/4,y+50,farben[0],22,w/2-50);
      hbiZeile("gegen",mitte,y+50,"#f4ecd8",17,60);
      hbiZeile(seilKurz(zg.duellanten[1]),mitte+w/4,y+50,farben[1],22,w/2-50);
    } else if(zg.art==="entscheidung"){
      hbiZeile("Neue Aufstellung. Anker: "+seilKurz(zg.anker[0])+" und "+seilKurz(zg.anker[1]),mitte,y+50,"#f4ecd8",19,w-24);
    } else hbiZeile("Sechs gegen sechs. Anker: "+seilKurz(zg.anker[0])+" und "+seilKurz(zg.anker[1]),mitte,y+50,"#f4ecd8",19,w-24);
  }
  function seilZeichnen(){
    hbiBilderStart();
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    const f=seilBildJetzt(); if(!f)return;
    const t=SEIL.t, farben=[css("--home")||"#f2a03d",css("--away")||"#45b0c9"];
    const kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const namen=[(VEREIN[0]&&VEREIN[0].name)||kurz[0],(VEREIN[1]&&VEREIN[1].name)||kurz[1]];
    const dtBild=seilbSt.letzteT==null?99:t-seilbSt.letzteT; seilbSt.letzteT=t;
    const figs=seilbFiguren(f), kam=seilbKamera(figs,f,t,dtBild);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#0d0c10"; ctx.fillRect(0,0,W,H);
    ctx.save();
    const F=seilbFrei();
    ctx.translate((F.l+F.r)/2,(F.o+F.u)/2); ctx.scale(kam.z,kam.z); ctx.translate(-kam.x,-kam.y);
    const zg=SEIL.zuege[f.zi];
    seilbKulisse(farben,kurz);
    seilbBahn(f,farben,kurz,zg.ziel);
    seilbSpuren(f);
    for(const g of figs)if(g.e.bank)seilbFigurZeichnen(g,f,t,farben[g.side]);
    seilbSiegfahnen(farben,kurz,zg.ziel);
    figs.sort((a,b)=>seilP(a.s,a.quer).y-seilP(b.s,b.quer).y);
    // Erst die Figuren, dann das Seil davor (es liegt in den Haenden), Laeufer neben dem Seil zuletzt.
    for(const g of figs)if(g.quer<=0.3&&!g.e.bank)seilbFigurZeichnen(g,f,t,farben[g.side]);

    seilbFahne(f,farben);
    for(const g of figs)if(g.quer>0.3){ g.p=seilP(g.s,g.quer); g.sk=SEILB.FIG; g.neig=0; }
    seilbSeil(figs,f,t);
    for(const g of figs)if(g.quer>0.3)seilbFigurZeichnen(g,f,t,farben[g.side]);
    seilbPublikumVorn(f);
    for(const g of figs){
      const px=g.p.x, py=g.p.y;
      hbiText(seilKurz(g.u.n),px,py+14,farben[g.side],14,"center");
      if(g.e.bank)continue;
      ctx.fillStyle="rgba(0,0,0,.6)"; ctx.fillRect(px-15,py+22,30,4); ctx.fillStyle=g.e.puste<34?"#ff7a5c":"#8fe08a"; ctx.fillRect(px-15,py+22,30*g.e.puste/100,4);
    }
    // Aufprall des Rammbocks: Stern am Getroffenen
    for(const ev of SEIL.ereignisse){
      const alter=t-ev.t; if(ev.typ!=="ramm"||alter<0||alter>0.6)continue;
      const ziel=figs.find(g=>g.u.n===ev.ziel); if(!ziel)continue;
      const x=ziel.p.x+(ziel.side===0?22:-22), y=ziel.p.y-34*ziel.sk, r=18+alter*60;
      ctx.save(); ctx.strokeStyle="rgba(255,236,170,"+(1-alter/0.6).toFixed(3)+")"; ctx.lineWidth=4; ctx.lineCap="round";
      for(let i=0;i<8;i++){ const a=i*Math.PI/4+0.3; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r*0.4,y+Math.sin(a)*r*0.4); ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r); ctx.stroke(); }
      ctx.restore();
    }
    // Rufe an der Figur: je Team nur einer gleichzeitig; rutschen mehrere, steht eine Zahl da.
    for(const side of [0,1]){
      const aktiv=[];
      for(const ev of SEIL.ereignisse){
        const alter=t-ev.t; if(alter<0||alter>1.5)continue;
        const wer=figs.find(g=>g.u.n===(ev.typ==="ramm"?ev.ziel:ev.wer)); if(!wer||wer.side!==side)continue;
        const text=seilbRufText(ev); if(text)aktiv.push({ev,wer,text,alter});
      }
      if(!aktiv.length)continue;
      const top=aktiv.reduce((a,c)=>(SEILB_GEWICHT[c.ev.typ]||0)>=(SEILB_GEWICHT[a.ev.typ]||0)?c:a);
      let text=top.text, x=top.wer.p.x, y=top.wer.p.y-86*top.wer.sk;
      if(top.ev.typ==="sturz"){
        const leute=[...new Set(aktiv.filter(a=>a.ev.typ==="sturz").map(a=>a.wer))];
        if(leute.length>1){ text=leute.length+(aktiv.every(a=>a.ev.typ!=="sturz"||a.ev.grund==="ausgerutscht")?" rutschen aus":" stürzen");
          x=leute.reduce((s,g)=>s+g.p.x,0)/leute.length; y=Math.min(...leute.map(g=>g.p.y-86*g.sk)); }
      }
      seilbRuf(x,y-top.alter*14,text,top.ev.typ==="aktion"?"#ffd66b":"#ff9d7a",top.ev.typ==="aktion"&&top.ev.was!=="ruck"?16:21);
    }
    ctx.restore();
    seilbTafel(f,farben,namen,kurz,t);
    const F2=seilbFrei();
    if(f.ph==="pause"){ seilbAnsage(f,farben); ctx.restore(); return; }
    // Satz unten: das wichtigste der letzten Sekunden dieses Zugs.
    let satz=null, best=0;
    for(const ev of SEIL.ereignisse){ if(ev.zi!==f.zi||ev.t>t||t-ev.t>2.6)continue; const g=SEILB_GEWICHT[ev.typ]||0, txt=seilbSatz(ev,namen); if(txt&&g>=best){ best=g; satz=txt; } }
    if(satz){ ctx.font="700 20px 'Barlow Condensed',sans-serif"; const bw=Math.min(F2.r-F2.l,ctx.measureText(satz).width+32);
      hbiTafelKasten((F2.l+F2.r)/2-bw/2,H-104,bw,34); hbiZeile(satz,(F2.l+F2.r)/2,H-86,"#f4ecd8",20,bw-20); }
    if(f.ph==="ende"&&zg.sieger!=null){
      const letzter=f.zi===SEIL.zuege.length-1;
      hbiZeile(letzter?String(namen[SEIL.sieger]).toUpperCase()+" GEWINNT "+Math.max(...SEIL.punkte)+" : "+Math.min(...SEIL.punkte):"ZUG AN "+String(namen[zg.sieger]).toUpperCase(),(F2.l+F2.r)/2,180,farben[letzter?SEIL.sieger:zg.sieger],36,F2.r-F2.l-40,HBI_SERIF);
    }
    ctx.restore();
  }
  // </hash-aus>
