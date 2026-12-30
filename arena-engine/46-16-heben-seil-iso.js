  // <hash-aus> GEWICHTHEBEN SEIL-BILD (30.12., Probe): reine Anzeige, liest nur SEIL (41-05), kein rr(), kein Feld an Teilnehmern.
  // ==================== DAS SEIL: ISOMETRISCH, IN DERSELBEN HALLE WIE DAS LASTENLAGER (46-15) ====================
  // Seilachse schraeg durch die Halle (Seite 0 oben links, Seite 1 unten rechts); Meter -> Bild ueber seilP(s, quer). Alle Figuren,
  // beide Teams und das Seil sind zusammen im Bild; bei Sturz, Rammbock und Abloesung faehrt die Kamera nah an Akteur und Ziel.
  const SEILB=Object.freeze({CX:620, Y0:322, K:64, STEIG:0.36, FIG:1.12});
  const seilbSt={kam:null,letzteT:null};
  const seilP=(s,quer)=>({x:SEILB.CX+s*SEILB.K-(quer||0)*SEILB.K*0.45, y:SEILB.Y0+s*SEILB.K*SEILB.STEIG+(quer||0)*SEILB.K*0.5});
  const seilKurz=(n)=>String(n||"").split(" ")[0];
  const seilKomma=(v)=>Math.abs(v).toFixed(1).replace(".",",");
  const SEILB_FOKUS=Object.freeze({sturz:1.8, ramm:2.0, rammstart:1.4});
  // Alle Figuren eines Bildes mit Meterposition: {side, id, u, s, quer, z, bild}
  function seilbFiguren(f){
    const out=[];
    for(const side of [0,1]){
      const dir=side===0?-1:1;
      for(const e of f.z[side]){
        const u=TEILNEHMER.find(t=>t.side===side&&t.id===e.id); if(!u)continue;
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
  function seilbLinie(sM,farbe,breit,strich){
    const a=seilP(sM,-1.35), b=seilP(sM,1.35);
    ctx.save(); ctx.strokeStyle=farbe; ctx.lineWidth=breit; if(strich)ctx.setLineDash(strich); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.restore();
  }
  function seilbStaub(x,y,t,n,a){
    for(let i=0;i<n;i++){ const p=(t*1.7+i*0.37)%1; ctx.fillStyle="rgba(214,188,140,"+(a*(1-p)).toFixed(3)+")";
      ctx.beginPath(); ctx.arc(x+(kernHash(i,11,3)-0.5)*30*(0.4+p),y-p*9+(kernHash(i,5,2)-0.5)*6,3+p*5,0,6.2832); ctx.fill(); }
  }
  // Freier Streifen der Leinwand: die Spielerkarten der App liegen links und rechts darueber (SEITEN_RAND_L/R, Host misst).
  const seilbFrei=()=>({l:SEITEN_RAND_L+30, r:W-SEITEN_RAND_R-30, o:10, u:H-46});
  function seilbKamera(figs,f,t,dtBild){
    let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
    for(const g of figs){ const p=seilP(g.s,g.quer); minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y-92*SEILB.FIG); maxY=Math.max(maxY,p.y+28); }
    const F=seilbFrei();
    const basis=Math.max(0.6,Math.min(1.45,Math.min((F.r-F.l-40)/(maxX-minX+40),(F.u-F.o)/(maxY-minY))));
    let z=basis, cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    // Nur Sturz und Rammbock ziehen die Kamera naeher; beide Teams bleiben dabei moeglichst im Bild.
    const ev=[...SEIL.ereignisse].reverse().find(e=>SEILB_FOKUS[e.typ]&&t>=e.t&&t<e.t+SEILB_FOKUS[e.typ]);
    if(ev){
      const namen=[ev.wer,ev.ziel].filter(Boolean), ps=figs.filter(g=>namen.includes(g.u.n)).map(g=>seilP(g.s,g.quer));
      if(ps.length){ const k=0.6; cx+=(ps.reduce((a,p)=>a+p.x,0)/ps.length-cx)*k; cy+=(ps.reduce((a,p)=>a+p.y,0)/ps.length-36-cy)*k; z=basis*1.45; }
    }
    const sanft=!running||dtBild<0||dtBild>1?1:1-Math.exp(-4*dtBild), c=seilbSt.kam||{x:cx,y:cy,z};
    seilbSt.kam={x:c.x+(cx-c.x)*sanft, y:c.y+(cy-c.y)*sanft, z:c.z+(z-c.z)*sanft};
    return seilbSt.kam;
  }
  function seilbFigurZeichnen(g,f,t,farbe){
    const e=g.e, p=seilP(g.s,g.quer), sk=SEILB.FIG*(0.94+0.12*Math.max(0,Math.min(1,(p.y-170)/260)));
    const dir=g.side===0?-1:1, blick=g.side===0?3:1, aktion=f.akt[g.side];
    const amSeil=!g.ramm&&e.gang!=="wechsel";
    let neig=0, hop=0;
    if(e.sturz){ const k=Math.min(1,e.sturz.p*3.5), auf=Math.max(0,(e.sturz.p-0.75)*4); neig=(e.sturz.art==="nach vorn"?-dir:dir)*1.3*k*(1-auf); }
    else if(amSeil&&!e.lose){
      neig=dir*(aktion==="stemmen"?0.34:aktion==="ruck"?(f.phase>0.5&&f.phase<1.7?(e.im?0.46:0.16):0.1):aktion==="nachlassen"?0.02:0.22);
      if(aktion==="ruck"&&e.im&&f.phase>0.5&&f.phase<1.7)hop=Math.sin((f.phase-0.5)/1.2*Math.PI)*3;
    }
    const laeuft=g.ramm?(!g.ramm.schlag):e.gang==="wechsel";
    hbiSchatten(p.x,p.y,19*sk,7*sk,0.36);
    const extra={vizAniPhase:laeuft?(t*3.2)%1:(amSeil&&aktion==="ziehen"?0.25:0), vizPuste:e.puste/100};
    if(g.ramm&&g.ramm.schlag)extra.lunge=0.5;
    const blickJetzt=g.ramm&&g.ramm.zurueck?(g.side===0?1:3):e.gang==="wechsel"?(g.side===0?1:3):blick;
    ctx.save(); ctx.translate(p.x,p.y-hop); ctx.rotate(neig); ctx.translate(-p.x,-(p.y-hop));
    const kopf=hbiFigur(g.u,p.x,p.y-hop,sk,blickJetzt,extra,false);
    ctx.restore();
    g.p=p; g.sk=sk; g.kopf=kopf; g.neig=neig;
    // Fersen eingegraben: kleine Keile vor den Fuessen
    if(amSeil&&!e.sturz&&aktion==="stemmen"){ ctx.fillStyle="#6b4c2e"; for(const o of [-9,9]){ ctx.beginPath(); ctx.moveTo(p.x+o-4,p.y+3); ctx.lineTo(p.x+o+4,p.y+3); ctx.lineTo(p.x+o-dir*5,p.y-6); ctx.fill(); } }
    if(amSeil&&aktion==="ruck"&&e.im&&f.phase>0.55&&f.phase<1.6)seilbStaub(p.x,p.y+4,t+g.id,4,0.5);
    if(e.sturz&&e.sturz.p<0.6)seilbStaub(p.x+dir*10,p.y,t,9,0.7);
    if(e.lose){ ctx.fillStyle="#bfe0ff"; for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(p.x-dir*(14+i*7),p.y-34*sk+((t*3+i*0.3)%1)*14,2.2,0,6.2832); ctx.fill(); } }
  }
  function seilbHand(g){ return {x:g.p.x+(g.side===0?1:-1)*13*g.sk+Math.sin(g.neig)*30*g.sk, y:g.p.y-30*g.sk}; }
  function seilbSeil(figs,f,t){
    // Ankerpunkte: Haende der Ziehenden (Reihenfolge entlang der Achse) und die Fahne in der Mitte.
    const punkte=figs.filter(g=>!g.ramm&&g.e.gang!=="wechsel"&&!g.e.sturz&&!g.e.lose).map(g=>({s:g.s,side:g.side,h:seilbHand(g)}));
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
  function seilbSatz(ev,namen){
    const tm=(sd)=>namen[sd];
    if(ev.typ==="start")return ev.text;
    if(ev.typ==="aktion"){
      if(ev.was==="ruck")return (ev.wer?seilKurz(ev.wer)+" ruft den Takt: ":"")+"HAU-RUCK bei "+tm(ev.side)+" ("+ev.mit+" im Takt).";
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
    if(ev.typ==="ende")return ev.side==null?"Unentschieden am Seil.":Math.abs(ev.x)>=SEIL_KONF.ziel?"Die Fahne ist drüben: Zug an "+tm(ev.side)+"!":"Zeit um: Zug an "+tm(ev.side)+" mit "+seilKomma(ev.x)+" m Vorsprung.";
    return null;
  }
  const SEILB_GEWICHT=Object.freeze({ende:9,ramm:8,rammstart:7,sturz:6,leer:5,abloesung:4,griff:3,start:2,aktion:1});
  // Kleine Fahnenleiste oben rechts im freien Streifen (dort ist ueber der Seilschraege nichts); Puste steht je Figur am Fuss.
  function seilbTafel(f,farben,namen){
    const F=seilbFrei(), wT=300, x0=F.r-wT, y0=F.o;
    hbiTafelKasten(x0,y0,wT,62);
    const gx=x0+16, gw=wT-32, gy=y0+22, ziel=SEIL_KONF.ziel;
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(gx,gy,gw,7);
    ctx.fillStyle=farben[0]; ctx.fillRect(gx,gy-4,4,15); ctx.fillStyle=farben[1]; ctx.fillRect(gx+gw-4,gy-4,4,15);
    ctx.fillStyle="rgba(244,236,216,.6)"; ctx.fillRect(gx+gw/2-1,gy-4,2,15);
    const mx=gx+gw/2+Math.max(-1,Math.min(1,f.x/ziel))*gw/2;
    ctx.fillStyle="#f2c34d"; ctx.beginPath(); ctx.moveTo(mx,gy+3); ctx.lineTo(mx-7,gy-10); ctx.lineTo(mx+7,gy-10); ctx.fill();
    const fuehrt=f.x<-0.05?0:f.x>0.05?1:null;
    hbiZeile(fuehrt==null?"Gleichstand am Seil":namen[fuehrt]+" +"+seilKomma(f.x)+" m von "+seilKomma(ziel)+" m",x0+wT/2,y0+45,fuehrt==null?"#f4ecd8":farben[fuehrt],16,wT-20);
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
    seilbKulisse(farben,kurz);
    // Ziellinien beider Seiten und die Mitte
    seilbLinie(0,"rgba(244,236,216,.75)",3,[10,8]); seilbLinie(-SEIL_KONF.ziel,farben[0],6); seilbLinie(SEIL_KONF.ziel,farben[1],6);
    figs.sort((a,b)=>seilP(a.s,a.quer).y-seilP(b.s,b.quer).y);
    // Erst die Figuren, dann das Seil davor (es liegt in den Haenden), Laeufer neben dem Seil zuletzt.
    for(const g of figs)if(g.quer<=0.3)seilbFigurZeichnen(g,f,t,farben[g.side]);
    seilbFahne(f,farben);
    for(const g of figs)if(g.quer>0.3){ g.p=seilP(g.s,g.quer); g.sk=SEILB.FIG; g.neig=0; }
    seilbSeil(figs,f,t);
    for(const g of figs)if(g.quer>0.3)seilbFigurZeichnen(g,f,t,farben[g.side]);
    for(const g of figs){
      const px=g.p.x, py=g.p.y;
      hbiText(seilKurz(g.u.n),px,py+13,farben[g.side],13,"center");
      ctx.fillStyle="rgba(0,0,0,.6)"; ctx.fillRect(px-15,py+22,30,4); ctx.fillStyle=g.e.puste<34?"#ff7a5c":"#8fe08a"; ctx.fillRect(px-15,py+22,30*g.e.puste/100,4);
    }
    // Aufprall des Rammbocks: Stern am Getroffenen
    for(const ev of SEIL.ereignisse){
      const alter=t-ev.t; if(ev.typ!=="ramm"||alter<0||alter>0.6)continue;
      const ziel=figs.find(g=>g.u.n===ev.ziel); if(!ziel)continue;
      const x=ziel.p.x+(ziel.side===0?18:-18), y=ziel.p.y-34*ziel.sk, r=14+alter*46;
      ctx.save(); ctx.strokeStyle="rgba(255,236,170,"+(1-alter/0.6).toFixed(3)+")"; ctx.lineWidth=4; ctx.lineCap="round";
      for(let i=0;i<8;i++){ const a=i*Math.PI/4+0.3; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r*0.4,y+Math.sin(a)*r*0.4); ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r); ctx.stroke(); }
      ctx.restore();
    }
    // Rufe an der Figur
    for(const ev of SEIL.ereignisse){
      const alter=t-ev.t; if(alter<0||alter>1.5)continue;
      const wer=figs.find(g=>g.u.n===(ev.typ==="ramm"?ev.ziel:ev.wer)); if(!wer)continue;
      const hoch=wer.p.y-86*wer.sk-alter*14;
      const text=ev.typ==="aktion"?(ev.was==="ruck"?"HAU-RUCK!":ev.was==="stemmen"?"FERSEN!":ev.was==="nachlassen"?"los!":null)
        :ev.typ==="sturz"?(ev.grund==="ausgerutscht"?"AUSGERUTSCHT":"INS LEERE"):ev.typ==="griff"?"GRIFF!":ev.typ==="abloesung"?"Wechsel":ev.typ==="rammstart"?"RAMMBOCK!":ev.typ==="ramm"?(ev.sitzt?"UMGERANNT":"steht!"):null;
      if(text)seilbRuf(wer.p.x,hoch,text,ev.typ==="aktion"?"#ffd66b":"#ff9d7a",ev.typ==="aktion"&&ev.was!=="ruck"?16:21);
    }
    ctx.restore();
    seilbTafel(f,farben,namen);
    // Satz unten: das wichtigste der letzten Sekunden
    let satz=null, best=0;
    for(const ev of SEIL.ereignisse){ if(ev.t>t||t-ev.t>2.6)continue; const g=SEILB_GEWICHT[ev.typ]||0, txt=seilbSatz(ev,namen); if(txt&&g>=best){ best=g; satz=txt; } }
    if(t>=SEIL.T){ const ev=SEIL.ereignisse[SEIL.ereignisse.length-1]; satz=seilbSatz(ev,namen); }
    const F2=seilbFrei();
    if(satz){ ctx.font="700 18px 'Barlow Condensed',sans-serif"; const bw=Math.min(F2.r-F2.l,ctx.measureText(satz).width+32);
      hbiTafelKasten(F2.l,H-40,bw,32); hbiZeile(satz,F2.l+bw/2,H-23,"#f4ecd8",18,bw-20); }
    if(t>=SEIL.T&&SEIL.sieger!=null)hbiZeile("ZUG AN "+String(namen[SEIL.sieger]).toUpperCase(),(F2.l+F2.r)/2,96,farben[SEIL.sieger],34,F2.r-F2.l-40,HBI_SERIF);
    ctx.restore();
  }
  // </hash-aus>
