  // <hash-aus> TAKESHI ISO-ZEITPLAN (Iso-Bau Scheibe 2, 18.12.): reine Rechnung der gestellten Probe, kein rr(), kein Schreibzugriff auf Spieler- oder Laeuferobjekte, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: ZEITPLAN DER GESTELLTEN PROBE (Fegearm, Gabelung, Kanone, Mauer, Ziel) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 2). Dieses Modul legt fest, wer zu welcher Zeit wo steht; gezeichnet wird in 61-15 (Welt, Figuren)
  // und 61-17 (Stationen). Es BUCHT NICHTS: keine Zeit je Station aus Werten, keine Wertung, kein Chassis (die Mechanik kommt in Scheibe 3).
  //
  // Jeder der acht Laeufer hat eine Spur aus Stuetzpunkten {t,gx,gy,z,m,bx,by,...}; m beschreibt die Strecke ab dem Punkt zum naechsten:
  //   l laufen, s stehen, b gebueckt (Helfer), k klettern, w warten (schaut zur Mauer), a Angriff (Angriff-Bild, steht), f Sturz/Treffer (Treffer-Bild mit Rueckwurf).
  // bx/by = Blickrichtung (Welt) im Stehen; arc = Bogenhoehe (m) der Strecke (Hupfen, Rueckwurf); tf = Beginn des Sturzes.
  // Der Fegearm ist aus der ZEIT gerechnet (Umlauf 3,6 s, Bild = Wertung: die Enden stehen so, wie sie gezeichnet werden): wer hinein rennt, wird gefegt; wer wartet,
  // geht im sicheren Fenster hindurch (Suche in 0,04-s-Schritten). Alles deterministisch, ohne Zufall.
  const TKI_FEG=Object.freeze({
    nabe:Object.freeze([40,88]), sc:0.9, umlauf:3.6, sx:33.2, ex:47.4, bahn:3.6, reich:0.78, rand:1.05, treffX0:-2.1, treffX1:3.2, treffSpitze:0.75, keilRueck:0.3, keilR:4.4,
    // je Bild (16 je Umlauf): Ende A (gx,gy), Ende B (gx,gy) in Metern bei Massstab 1, aus den Pixeln der Bildfolge vermessen (Holz, Drehpunkt = Saeulenachse in 1,2 m Hoehe)
    enden:Object.freeze([[-1.0,3.7,-1.7,-4.4],[-1.2,3.7,-1.6,-4.4],[-1.5,3.6,-1.2,-4.4],[-1.8,3.5,-0.7,-4.3],[-2.5,2.7,0.0,-4.1],[-2.9,2.4,0.5,-3.6],[1.5,-2.6,-4.3,1.0],[2.4,-1.6,-4.9,0.1],
      [3.3,-0.3,-5.0,-0.9],[3.6,1.1,-4.8,-1.7],[3.5,2.0,-4.6,-2.4],[3.4,2.7,-4.4,-2.9],[2.5,3.6,-3.8,-3.6],[1.7,4.0,-3.3,-4.0],[0.6,3.9,-2.8,-4.2],[-0.2,3.9,-2.2,-4.3]])
  });
  // Reihenfolge der Stationen auf der gestellten Strecke (Regeln aus docs/design/takeshi-hindernis-pool-15-12.md Abschnitt 5: erstes Hindernis Spanne <= 8 s, letztes >= 9 s, Kanone nur in der zweiten
  // Streckenhaelfte, nie zwei gleiche Familien nebeneinander); ort = Feld in TKI_KURS.felder. Wird vom Waechter tests/takeshi-iso-stationsfolge.test.ts gelesen.
  const TKI_STATIONEN=Object.freeze([
    Object.freeze({id:"O01",ort:"fegearm"}), Object.freeze({id:"O03",ort:"tueren"}), Object.freeze({id:"O02",ort:"kanone"}), Object.freeze({id:"O04",ort:"mauer"})
  ]);
  const tkiFegBild=(t)=>{ const q=t/TKI_FEG.umlauf; return Math.floor((q-Math.floor(q))*16)%16; };
  // Abstand eines Punktes zum Fegearm (beide Haelften von der Nabe aus) zur Zeit t
  function tkiFegAbstand(px,py,t){
    const F=TKI_FEG, f=F.enden[tkiFegBild(t)], h=F.nabe, s=F.sc;
    return Math.min(tkiSegAbstand(px,py,h[0],h[1],h[0]+f[0]*s,h[1]+f[1]*s),tkiSegAbstand(px,py,h[0],h[1],h[0]+f[2]*s,h[1]+f[3]*s));
  }
  // Abstand eines Punktes zur naeheren Spitze des Armes (Bodenpunkt unter dem Balkenende) und die Spitze selbst; Bild = Wertung: die Spitze steht dort, wo das Bild das Balkenende zeigt
  function tkiFegSpitze(px,py,t){
    const F=TKI_FEG, f=F.enden[tkiFegBild(t)], h=F.nabe, s=F.sc; let b=null;
    for(const k of [0,1]){ const sx=h[0]+f[k*2]*s, sy=h[1]+f[k*2+1]*s, d=Math.hypot(px-sx,py-sy); if(!b||d<b.d)b={d,gx:sx,gy:sy,k}; }
    return b;
  }
  function tkiFegWinkel(f,start,n){                                                // Winkel (Welt) eines Endes ueber die naechsten n Bilder; die Enden vertauschen im Datensatz
    const E=TKI_FEG.enden, out=[]; let w=Math.atan2(E[f][start*2+1],E[f][start*2]); out.push(w);
    for(let j=1;j<=n;j++){
      const e=E[(f+j)%16]; let best=null, bd=9;
      for(const s of [0,1]){ const a=Math.atan2(e[s*2+1],e[s*2]); let d=a-w; while(d>3.1416)d-=6.2832; while(d<-3.1416)d+=6.2832; if(Math.abs(d)<bd){ bd=Math.abs(d); best=w+d; } }
      w=best; out.push(w);
    }
    return out;
  }
  // Roter Keil (Vorwarnung) je Ende: ein Stueck HINTER dem Balken (keilRueck, seine eigene Breite samt Reichweite) bis zu dem Winkel, den er in den naechsten drei Vierteln einer Sekunde erreicht;
  // Radius keilR. Dieselbe Funktion zeichnet den Keil (61-17) und prueft im Waechter, ob der Getroffene darin steht (gezeigt = gerechnet).
  function tkiFegKeile(t){
    const F=TKI_FEG, f=tkiFegBild(t), out=[];
    for(const s of [0,1]){ const W=tkiFegWinkel(f,s,6), dir=W[6]>=W[0]?1:-1; out.push({s,w:W,dir,a0:W[0]-dir*F.keilRueck,a1:W[6]}); }
    return out;
  }
  function tkiFegImKeil(px,py,t){
    const F=TKI_FEG, h=F.nabe, r=Math.hypot(px-h[0],py-h[1]); if(r>F.keilR)return false;
    const th=Math.atan2(py-h[1],px-h[0]);
    for(const k of tkiFegKeile(t)){ const lo=Math.min(k.a0,k.a1), hi=Math.max(k.a0,k.a1); let d=th-lo; while(d<0)d+=6.2832; while(d>=6.2832)d-=6.2832; if(d<=hi-lo)return true; }
    return false;
  }
  // Weg mit Bogenlaenge: pos(s) = Punkt nach s Metern
  function tkiPfad(pts){
    const seg=[]; let L=0;
    for(let i=0;i<pts.length-1;i++){ const d=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]); seg.push({a:pts[i],b:pts[i+1],d,s0:L}); L+=d; }
    return {L,seg,pos(s){
      if(s<=0)return pts[0]; if(s>=L)return pts[pts.length-1];
      let i=0; while(i<seg.length-1&&s>seg[i].s0+seg[i].d)i++;
      const g=seg[i], q=g.d>0?(s-g.s0)/g.d:0; return [g.a[0]+(g.b[0]-g.a[0])*q,g.a[1]+(g.b[1]-g.a[1])*q];
    }};
  }
  // EINE Wahrheit fuer Bild und Rechnung (Scheibe 3c): ein Durchgang auf dem Weg pts mit Tempo v, Einlass zur Zeit tin. Liefert {frei, treffer, minD, dauer, P}:
  //   treffer = erste Beruehrung mit dem Balken (Abstand < reich, an der Stelle und zu der Zeit, die das Bild zeigt: Tabelle TKI_FEG.enden, Bild nach Zeit) oder null,
  //   frei    = nirgends naeher als `rand` (sicherer Durchgang). Die Rechnung (63-11, O01) und der Zeitplan (61-16, 61-18) fragen diese Funktion; der Keil (tkiFegKeile) zeigt dasselbe Gebiet.
  function tkiFegDurchgang(pts,v,tin,P0){
    const F=TKI_FEG, P=P0||tkiPfad(pts); let treffer=null, frei=true, minD=99;
    for(let s=0;s<=P.L;s+=0.2){
      const t=tin+s/v, p=P.pos(s), d=tkiFegAbstand(p[0],p[1],t);
      if(d<minD)minD=d;
      if(d<F.reich){ frei=false; if(!treffer)treffer={t:Math.floor(t*1000)/1000,p:[p[0],p[1]],s,d}; } else if(d<F.rand)frei=false;
    }
    return {frei,treffer,minD,dauer:P.L/v,P};
  }
  // Suche den fruehesten Start tin >= tMin: art "frei" = Durchgang ohne Beruehrung (Abstand >= rand), art "treffer" = der Arm erwischt den Laeufer in der Zone
  function tkiFegSuche(pts,v,tMin,art){
    const F=TKI_FEG, P=tkiPfad(pts);
    for(let tin=tMin;tin<tMin+30;tin+=0.04){
      const q=tkiFegDurchgang(pts,v,tin,P), treffer=q.treffer, frei=q.frei;
      if(art==="frei"&&frei)return {tin,P,dauer:P.L/v};
      // Treffer nur an der Spitze, und nur dort, wo die Spitze neben der Saeule im Bild steht (Bildabstand zur Saeulenachse mindestens 0,6 Rautenbreiten): sonst verdeckt die Saeule den Balken
      if(art==="treffer"&&treffer&&treffer.p[0]>F.nabe[0]+F.treffX0&&treffer.p[0]<F.nabe[0]+F.treffX1){ const sp=tkiFegSpitze(treffer.p[0],treffer.p[1],treffer.t); if(sp.d<=F.treffSpitze)return {tin,P,dauer:P.L/v,treffer};}
    }
    return null;
  }

  // ---- Bahn-Baukasten fuer eine Spur ------------------------------------------------------------------------------------------------------
  function tkiBahnNeu(gx,gy,t0){
    const K=[{t:t0,gx,gy,z:0,m:"s"}];
    const B={K,
      l:()=>K[K.length-1],
      lauf(gx2,gy2,v,m,z){ const a=B.l(), d=Math.hypot(gx2-a.gx,gy2-a.gy); a.m=m||"l"; K.push({t:a.t+Math.max(0.02,d/v),gx:gx2,gy:gy2,z:z!=null?z:a.z,m:"s"}); return B; },
      weg(pts,v,m,z){ for(const p of pts)B.lauf(p[0],p[1],v,m,z); return B; },
      bis(t,bx,by){ const a=B.l(); if(bx!=null){ a.bx=bx; a.by=by; } if(t>a.t+1e-3){ a.m="s"; K.push({t,gx:a.gx,gy:a.gy,z:a.z,m:"s"}); } return B; },
      steh(dt,bx,by){ return B.bis(B.l().t+dt,bx,by); },
      // Angriff (Angriff-Bild) auf der Stelle, dt Sekunden
      angriff(dt,bx,by){ const a=B.l(); a.m="a"; a.bx=bx; a.by=by; K.push({t:a.t+dt,gx:a.gx,gy:a.gy,z:a.z,m:"s"}); return B; },
      // Treffer: Rueckwurf nach (gx2,gy2) in dt s mit Bogen, danach liegen (Treffer-Bild bleibt), dann steht er wieder
      sturz(dt,gx2,gy2,liegen,arc,z2){ const a=B.l(), zz=z2!=null?z2:a.z; a.m="f"; a.tf=a.t; a.arc=arc!=null?arc:0.7;
        K.push({t:a.t+dt,gx:gx2,gy:gy2,z:zz,m:"f",tf:a.t});
        if(liegen>0)K.push({t:a.t+dt+liegen,gx:gx2,gy:gy2,z:zz,m:"s"}); else B.l().m="s"; return B; }
    };
    return B;
  }

  // ---- Der ganze Kurs ---------------------------------------------------------------------------------------------------------------------
  function tkiPlanBauen(){
    tkiKursWaehlen("kurz");
    const K=TKI_KURS, M=K.mauer, F=TKI_FEG, G=K.gabel, KA=K.kanone, ereignisse=[], extra={};
    const O=[-3.3,-1.4,-2.35,-0.45,0.5,2.4,1.45,3.35];            // Zeilenversatz je Laeufer auf den langen Wegen (West nach Ost = aufsteigend, so kreuzen sich die Wege nicht)
    const PEN=[0,0,1,1,2,2,3,3], PB=[-0.8,0.8,-0.8,0.8,-0.8,0.8,-0.8,0.8];
    const TL=[2.0,1.9,1.5,1.1,2.4,2.2,1.5,1.7], V=[5.9,6.0,5.7,5.8,5.6,5.7,5.5,5.4];
    const R=[]; for(let i=0;i<8;i++){ const p=K.pens[PEN[i]]; R.push(tkiBahnNeu(p[0]+PB[i],p[1]+PB[i],0.0)); }
    const ev=(o)=>{ ereignisse.push(o); return o; };
    // ---- Start bis zum Fegearm ----
    for(let i=0;i<8;i++){
      const B=R[i]; B.bis(TL[i],1,0).weg([[K.startTor.gx-2.2,K.startTor.gy+O[i]],[F.sx-4.6,K.startTor.gy+O[i]]],V[i]);
    }
    // ---- Fegearm: 0 rennt hinein (Treffer), 1 wartet (Takt), 3 zoegert und wird von 2 hineingeschubst, 4 bis 7 gehen im sicheren Fenster ----
    // Zwei Bahnen (N, S) vor der Einlasslinie x = sx; wer warten muss, steht in der Warteschlange (Platz 0, 1, 2 ... je 1,3 m weiter hinten); Einlaesse einer Bahn halten
    // 0,9 s Abstand und ueberholen sich nicht. Fenster = Zeit, in der der Arm (Bild = Wertung) den Weg nicht beruehrt (Suche in 0,04-s-Schritten).
    // Rueckwurf: vom Arm weg (aus der Mitte heraus, dazu ein Stueck zurueck gegen die Laufrichtung), kurz, damit der Getroffene neben dem Arm im Bild bleibt
    const wurfZiel=(p,aussen,zurueck)=>{ const h0=F.nabe, dx=p[0]-h0[0], dy=p[1]-h0[1], l=Math.hypot(dx,dy)||1; return [p[0]+dx/l*aussen-zurueck, p[1]+dy/l*aussen]; };
    const QA=2.0;                                                      // Abstand in der Warteschlange (m)
    const hub=F.nabe, yN=hub[1]-F.bahn, yS=hub[1]+F.bahn, sx=F.sx, ex=F.ex, vF=5.6;
    const bahnY=(b)=>b==="N"?yN:yS, dirOf=(b)=>b==="N"?-1:1;
    const res={N:[],S:[]}, schlange={N:[],S:[]};                   // Einlass-Reservierungen und Warteschlange je Bahn
    const einlassFrei=(b,tin)=>!res[b].some(r=>tin>r-0.9&&tin<r+0.9);
    const vorne=(b,ta)=>{ let m=0; for(const q of schlange[b])if(q.ta<=ta&&q.tin+0.9>m)m=q.tin+0.9; return m; };
    const platz=(b,ta)=>{ let m=-1; for(const q of schlange[b])if(q.ta<=ta&&q.tin>ta&&q.slot>m)m=q.slot; return m+1; };
    // Plant den Durchgang von Laeufer i in Bahn b: art "frei" oder "treffer"; start = Punkt, von dem aus er zur Einlasslinie laeuft; liefert die Daten und baut die Spur
    const planen=(i,b,art,tMin,v)=>{
      const B=R[i], a=B.l(), y=bahnY(b), dir=dirOf(b), ta=a.t+Math.hypot(sx-a.gx,y-a.gy)/V[i];
      const pts=[[sx,y],[ex,y],[ex+3.5,hub[1]+dir*2.2]];
      let r=null;
      for(let t0=Math.max(tMin||0,ta,vorne(b,ta));t0<ta+40&&!r;t0+=0.04){
        if(!einlassFrei(b,t0)&&art==="frei")continue;
        const q=tkiFegSuche(pts,v,t0,art); if(!q)break; if(art==="frei"&&!einlassFrei(b,q.tin)){ t0=q.tin; continue; } r=q;
      }
      if(!r)throw new Error("Fegearm: kein Fenster fuer Laeufer "+i+" Bahn "+b);
      return {i,b,y,dir,ta,tin:r.tin,r,pts,v};
    };
    const fahren=(pl)=>{                                            // baut den Gang bis zur Einlasslinie und wartet dort (Platz in der Schlange)
      const B=R[pl.i], s=platz(pl.b,pl.ta), runUp=s*QA/5.2;
      if(pl.tin>pl.ta+0.05){
        B.weg([[sx-s*QA,pl.y+(s?0.1*(s%2?1:-1):0)]],V[pl.i]); B.bis(Math.max(B.l().t,pl.tin-runUp),1,0);
        B.weg([[sx,pl.y]],5.2);
      }else B.weg([[sx,pl.y]],V[pl.i]);
      schlange[pl.b].push({i:pl.i,ta:pl.ta,tin:pl.tin,slot:s}); res[pl.b].push(pl.tin);
      return s;
    };
    const durchGehen=(pl)=>{ R[pl.i].weg(pl.pts.slice(1),pl.v); };
    const zweiterDurchgang=(i,dy)=>{                                // aus dem Seitenstreifen zurueck auf die Bahn und im Fenster hindurch
      const B=R[i], b=B.l(), bn=dy<0?"N":"S", y=bahnY(bn), pts=[[b.gx,b.gy],[b.gx+0.6,y],[ex,y],[ex+3.5,hub[1]+dy*2.2]];
      let r=null; for(let t0=b.t+0.2;t0<b.t+30&&!r;t0+=0.04){ const q=tkiFegSuche(pts,5.2,t0,"frei"); if(!q)break; if(einlassFrei(bn,q.tin)){ r=q; } else t0=q.tin; }
      if(!r)throw new Error("Fegearm: zweiter Durchgang "+i);
      B.bis(r.tin,1,0); B.weg(pts.slice(1),5.2); res[bn].push(r.tin); return r;
    };
    // Rollen in der Reihenfolge der Ankunft abarbeiten (wer zuerst kommt, steht vorn in der Schlange): 0 rennt hinein (Treffer), 1 wartet, 3 und 2 Zoegerer/Schubser (Bahn N),
    // 4 bis 7 gehen in der Bahn S im Fenster
    const laneVon=(i)=>i<=3?"N":"S";
    const ankunft=(i)=>{ const a=R[i].l(); return a.t+Math.hypot(sx-a.gx,bahnY(laneVon(i))-a.gy)/V[i]; };
    const fegFolge=[0,1,2,3,4,5,6,7].sort((a,b)=>ankunft(a)-ankunft(b));
    let paarFertig=false;
    for(const i of fegFolge){
      if(i===0){
        const pl=planen(0,"N","treffer",0,5.9); fahren(pl);
        const B=R[0], r=pl.r;
        B.lauf(r.treffer.p[0],r.treffer.p[1],5.9);
        const tH=B.l().t, p=r.treffer.p, dy=p[1]>=hub[1]?1:-1;
        extra.feg1={t:tH,wer:0,gx:p[0],gy:p[1]};
        { const w=wurfZiel(p,1.7,0.5); B.sturz(0.5,w[0],w[1],1.1,0.8); }
        ev({id:"fegTreffer",t0:tH-1.6,t1:tH+2.6,wer:0,gx:p[0],gy:p[1],tH});
        B.steh(0.5,0,-dy); zweiterDurchgang(0,dy);
      }else if(i===2||i===3){
        if(paarFertig)continue; paarFertig=true;
        const Z=R[3], P=R[2], yZ=yN, taZ=ankunft(3), s0=platz("N",taZ);
        Z.weg([[sx-s0*QA,yZ]],V[3]); Z.bis(Z.l().t,1,0);
        P.weg([[sx-(s0+1)*QA,yZ-0.1]],V[2]); P.bis(P.l().t,1,0);
        const tP=Math.max(P.l().t,Z.l().t)+0.9;
        const pts=[[sx,yZ],[ex,yZ]], v=6.4;
        let r=null; for(let t0=Math.max(tP+0.35,vorne("N",taZ)); t0<tP+40&&!r; t0+=0.04){ const q=tkiFegSuche(pts,v,t0,"treffer"); if(!q)break; if(einlassFrei("N",q.tin))r=q; else t0=q.tin; }
        if(!r)throw new Error("Fegearm: Schubser-Treffer nicht gefunden");
        schlange.N.push({i:3,ta:taZ,tin:r.tin,slot:s0}); schlange.N.push({i:2,ta:P.l().t,tin:r.tin+0.1,slot:s0+1}); res.N.push(r.tin);
        // der Zoegerer rueckt an die Linie vor, wenn vor ihm frei ist; der Schubser bleibt 1,3 m hinter ihm
        Z.bis(r.tin-Math.max(0.2,s0*QA/5.2)-0.01,1,0); if(s0>0){ Z.weg([[sx,yZ]],5.2); P.weg([[sx-QA,yZ-0.1]],5.2); }
        Z.bis(r.tin,1,0); P.bis(r.tin-0.25,1,0); P.angriff(0.45,1,0);
        Z.lauf(r.treffer.p[0],r.treffer.p[1],v);
        const tH=Z.l().t, p=r.treffer.p, dy=p[1]>=hub[1]?1:-1;
        extra.feg2={t:tH,wer:3,schubser:2,gx:p[0],gy:p[1],tPush:r.tin};
        { const w=wurfZiel(p,1.5,2.3); Z.sturz(0.5,w[0],w[1],1.2,0.8); }
        ev({id:"fegSchub",t0:r.tin-1.4,t1:tH+2.6,wer:2,ziel:3,gx:sx-0.6,gy:yZ,tPush:r.tin,tH});
        Z.steh(0.5,0,-dy); zweiterDurchgang(3,dy);
        P.steh(0.9,1,0);
        const a2=P.l(), pts2=[[sx,yN],[ex,yN],[ex+3.5,hub[1]-2.2]];
        let r2=null; for(let t0=Math.max(a2.t,vorne("N",a2.t));t0<a2.t+30&&!r2;t0+=0.04){ const q=tkiFegSuche(pts2,vF,t0,"frei"); if(!q)break; if(einlassFrei("N",q.tin))r2=q; else t0=q.tin; }
        if(!r2)throw new Error("Fegearm: Schubser Durchgang");
        P.weg([[sx,yN]],5.2); P.bis(r2.tin,1,0); P.weg(pts2.slice(1),vF); res.N.push(r2.tin); schlange.N.find(q=>q.i===2).tin=r2.tin;
      }else{
        const pl=planen(i,laneVon(i),"frei",0,vF); fahren(pl); durchGehen(pl);
        if(i===1)extra.fegWarte={wer:1,t0:pl.ta,t1:pl.tin};
      }
    }
    extra.fegEnde=R.map(b=>b.l().t);

    // ---- Weg zur Gabelung ----
    const fork=G.fork, bk=G.bruecke, bx0=bk.gx, tu=G.tueren, mud=G.schlamm, E1=K.ecken[1];
    for(let i=0;i<8;i++){ const B=R[i]; B.weg([[ex+5.6,hub[1]+O[i]*0.3],[E1[0]-5,E1[1]+O[i]*0.7],[E1[0]+O[i]*0.55,E1[1]-6],[fork[0]+O[i]*0.55,fork[1]+3.2]],V[i]); }
    {
      const tF=R.map(b=>b.l().t), t0=Math.min(...tF);
      ev({id:"gabelWahl",t0:t0-1.8,t1:t0+3.2,wer:tF.indexOf(t0),gx:fork[0],gy:fork[1]-2});
    }
    const anfangGy=bk.gy0+bk.laenge*1.5+0.5, endeGy=bk.gy0-bk.laenge*1.5-0.4;       // Ufer: Anfang im Sueden, Ende im Norden
    const zuAnfang=(i,dx)=>{ const w=dx==null?0.4:dx; R[i].weg([[fork[0]-5+O[i]*0.3,fork[1]-1.5],w<0?[bx0-3.4,anfangGy+3.6]:[bx0+3.6,anfangGy+3.0],[bx0+w,anfangGy+(w<0?1.8:0.9)]],5.1); };
    const deck=(B,v,gy)=>{ B.weg([[bx0,anfangGy-0.6]],3.0); B.weg([[bx0,gy]],v); };
    const waten=(B,gxFall,gyFall)=>{                                              // faellt ins Wasser (Treffer-Bild), steht auf, watet am Anfang zurueck und steigt aus
      B.sturz(0.5,gxFall+1.0,gyFall,0.4,0.6,-0.3);
      B.weg([[bx0+2.4,Math.min(gyFall+1.2,anfangGy)],[bx0+2.4,anfangGy+0.8]],2.4,"l",-0.3);
      B.weg([[bx0+0.9,anfangGy+2.0]],2.4,"l",0);
    };
    // D (1): geht zuerst hinueber und wartet am Nordufer neben dem Halteseil
    zuAnfang(1);
    const D=R[1]; deck(D,2.9,endeGy+0.1); const tD1=D.l().t; D.weg([[bx0+1.5,endeGy-0.9]],2.6); D.bis(D.l().t,-0.5,0.9);
    // A (0): geht hinter D auf die Bruecke, faellt in der Mitte, steht am Anfang auf und beginnt VON VORN
    zuAnfang(0);
    {
      const A=R[0]; A.bis(Math.max(A.l().t,tD1-4.6),0,-1); deck(A,2.7,bk.gy0+0.2);
      const tF=A.l().t, gF=A.l().gy; extra.fallA={t:tF,wer:0,gx:bx0,gy:gF};
      ev({id:"brueckeFall",t0:tF-1.4,t1:tF+3.2,wer:0,gx:bx0,gy:gF,tF});
      waten(A,bx0,gF); A.steh(1.0,0,-1);
      ev({id:"vonVorn",t0:A.l().t-1.6,t1:A.l().t+1.4,wer:0,gx:bx0,gy:anfangGy});
      deck(A,3.0,endeGy+0.1); extra.tAEnde=A.l().t; A.weg([[bx0-2.4,endeGy-1.6]],2.6);
    }
    // E (4): geht auf die Bruecke, wenn A im Wasser watet; D kappt das Halteseil, E faellt (Verfolger) und beginnt von vorn
    zuAnfang(4,-1.5);
    {
      const E=R[4], tM=Math.max(E.l().t,extra.fallA.t+2.5,extra.tAEnde-1.0);
      E.bis(tM,0,-1); deck(E,3.0,endeGy+0.9);
      const tK=E.l().t;                                                                // E steht am Nordende der Bruecke
      extra.seil={tAngriff:tK-0.05,tKappt:tK+0.3,D:1,E:4,gx:bx0,gy:E.l().gy,pfosten:[bx0+1.5,endeGy+0.3]};
      D.bis(tK-0.05,0.0,0.95); D.angriff(0.55,0.0,0.95); D.steh(1.4,-0.5,0.9);
      E.bis(tK+0.35,0,-1);
      ev({id:"seil",t0:tK-1.8,t1:tK+3.6,wer:1,ziel:4,gx:bx0+0.7,gy:E.l().gy,tK:tK+0.3});
      waten(E,bx0,E.l().gy); E.steh(1.0,0,-1);
      deck(E,3.0,endeGy+0.1); E.weg([[bx0-2.4,endeGy-1.6]],2.6);
    }
    // Tueren: B (3) liest 3 s und nimmt die echte, W (2) rennt in die Wand, P (5) bricht durch die Pappe; alle drei Tueren stehen in einer Reihe bei gy = tu.gy
    const tg=tu.gy+3.4;
    const aufPlatz=(i,x)=>{ R[i].weg([[fork[0]+O[i]*0.3,fork[1]-2.4],[x,tg+3.4]],5.4); };
    const durchTuer=(B,x,v)=>{ B.weg([[x,tu.gy+0.3],[x,tu.gy-2.4],[x+0.5,tu.gy-5.4]],v); };
    const aufEnde=(B,x)=>{ B.weg([[x*0.4+K.gabelEnde[0]*0.6,K.gabelEnde[1]+3.2],[K.gabelEnde[0]+0.5,K.gabelEnde[1]+0.2]],5.2); };
    {
      const B3=R[3]; aufPlatz(3,tu.x[1]); B3.weg([[tu.x[1],tg]],4.0); const tL0=B3.l().t;
      B3.steh(3.0,0,-1); const tOff=B3.l().t+0.1; extra.tuerEcht={t:tOff,wer:3,x:tu.x[1]};
      ev({id:"tuerLesen",t0:tL0-0.4,t1:tOff+1.2,wer:3,gx:tu.x[1],gy:tg,tLese0:tL0,tOffen:tOff});
      B3.steh(0.5,0,-1); durchTuer(B3,tu.x[1],3.0); aufEnde(B3,tu.x[1]);
      const W2=R[5]; aufPlatz(5,tu.x[2]); W2.weg([[tu.x[2],tu.gy+1.6]],5.8);
      const tW=W2.l().t; extra.tuerWand={t:tW,wer:5,x:tu.x[2]};
      W2.sturz(0.5,tu.x[2]-0.5,tu.gy+3.4,1.0,0.5);
      ev({id:"tuerWand",t0:tW-1.0,t1:tW+2.6,wer:5,gx:tu.x[2],gy:tu.gy+1.2,tW});
      W2.steh(0.7,0,-1);
      W2.weg([[tu.x[1]+1.6,tg+0.2]],4.6); W2.steh(0.2,0,-1); durchTuer(W2,tu.x[1]+0.2,4.0); aufEnde(W2,tu.x[1]);
      const P5=R[2]; aufPlatz(2,tu.x[0]); P5.weg([[tu.x[0],tu.gy+2.2]],5.6); P5.bis(P5.l().t,0,-1);
      const tP=P5.l().t; extra.tuerPappe={t:tP+0.3,wer:2,x:tu.x[0]};
      P5.angriff(0.5,0,-1);
      ev({id:"tuerPappe",t0:tP-0.9,t1:tP+2.7,wer:2,gx:tu.x[0],gy:tu.gy+1.4,tP:tP+0.3});
      durchTuer(P5,tu.x[0],4.0); aufEnde(P5,tu.x[0]);
    }
    // Schlammpfad (12 m, der Weg selbst): 6 geht links, sinkt in der Mitte bis zu den Knien ein und zieht sich langsam heraus; 7 nimmt die rechte, schon vorgetretene Spur und kommt schneller durch
    // (nur Anzeige: "in der Spur spart Zeit" ist hier nur ein Tempo der gestellten Probe, keine Wertung). Z ist die Tiefe des Einsinkens in m.
    const yMid=(mud.gy0+mud.gy1)/2, PAUSE=2.6, WARTE=1.2;
    for(const i of [6,7]){
      const B=R[i], ln=mud.gx+(i===6?-0.9:0.9);
      B.weg([[fork[0]+O[i]*0.3+4,fork[1]-1.0],[ln,mud.gy1+1.0]],5.2);
      const tm0=B.l().t;
      if(i===6){
        B.weg([[ln,mud.gy1-1.0]],2.7,"l",-0.1); B.weg([[ln,yMid+0.9]],2.4,"l",-0.16);
        const a=B.l(); a.m="s"; a.bx=0; a.by=-1; const tS0=a.t;                                   // bleibt stehen und sinkt ein
        B.l().m="s"; B.K.push({t:a.t+0.7,gx:a.gx,gy:a.gy,z:-0.34,m:"s",bx:0,by:-1});
        B.K.push({t:a.t+PAUSE,gx:a.gx,gy:a.gy,z:-0.34,m:"s",bx:0,by:-1});                          // steckt fest
        const tF=B.l().t;
        B.weg([[ln,yMid-0.2]],1.0,"l",-0.2); B.weg([[ln,mud.gy0-0.8]],2.5,"l",0); if(WARTE>0)B.steh(WARTE,0,-1);
        extra.schlamm={wer:6,folger:7,t0:tm0,tSinkt:tS0,tFest:tF,t1:B.l().t,gx:mud.gx,gy:yMid,gyStopp:yMid+0.9,gx6:ln};
      }else{
        B.weg([[ln,mud.gy1-1.0]],3.2,"l",-0.08); B.weg([[ln,mud.gy0-0.8]],3.5,"l",0);
        extra.schlamm.t7={t0:tm0,t1:B.l().t,gx7:ln};
      }
      B.weg([[K.gabelEnde[0]+8,K.gabelEnde[1]+(i===6?2.6:1.0)],[K.gabelEnde[0]+1.6,K.gabelEnde[1]+0.5]],5.2);
    }
    ev({id:"schlamm",t0:extra.schlamm.t7.t0-0.6,t1:extra.schlamm.t1+0.9,wer:7,ziel:6,gx:mud.gx,gy:yMid});
    extra.gabelEnde=R.map(b=>b.l().t);

    // ---- Kanone: der Zielring wandert auf den Fuehrenden und rastet nach 1,5 s ein; ein Schuss trifft, einer wird umgangen (nie zweimal dieselbe Figur) ----
    const kx0=KA.x0, kx1=KA.x1, row=(i)=>KA.reihe+O[i], vk=(i)=>V[i]*0.99;
    for(let i=0;i<8;i++)R[i].weg([[kx0,row(i)]],vk(i));
    const tz=R.map(b=>b.l().t);
    const nachAnkunft=tz.map((t,i)=>({i,t})).sort((a,b)=>a.t-b.t);
    const X=nachAnkunft[0].i, tI1=tz[X]+2.7;
    let Y=null, tI2=0;
    for(const a of nachAnkunft){ if(a.i===X)continue; if(a.t+2.7>=tI1+4.6){ Y=a.i; tI2=a.t+2.7; break; } }
    if(Y==null){ Y=nachAnkunft[1].i; tI2=Math.max(tz[Y]+2.7,tI1+4.6); }
    const schuss=(ziel,tI,typ,zx)=>({ziel,tImpact:tI,tFeuer:tI-0.55,tRast:tI-0.9,tRing0:tI-2.4,aufschlag:[zx,row(ziel)],typ});
    const sX=schuss(X,tI1,"treffer",kx0+vk(X)*(tI1-tz[X])), sY=schuss(Y,tI2,"ausweichen",kx0+vk(Y)*(tI2-tz[Y]));
    extra.kanone={schuesse:[sX,sY],plattform:KA.pos};
    for(let i=0;i<8;i++){
      const B=R[i];
      if(i===X){
        B.lauf(sX.aufschlag[0],sX.aufschlag[1],vk(i));
        B.sturz(0.55,sX.aufschlag[0]-1.2,sX.aufschlag[1]-2.4,1.2,0.9);
        B.steh(0.5,1,0);
        B.weg([[sX.aufschlag[0]+0.8,row(i)],[kx1,row(i)]],vk(i));
      }else if(i===Y){
        const px=sY.aufschlag[0], r=row(i);
        B.weg([[px-4.2,r],[px-0.4,r-3.1],[px+3.0,r-1.6],[px+6.2,r],[kx1,r]],vk(i));
      }else B.weg([[kx1,row(i)]],vk(i));
    }
    ev({id:"kanone1",t0:sX.tRing0-0.4,t1:sX.tImpact+2.9,wer:X,gx:sX.aufschlag[0],gy:sX.aufschlag[1],t:sX.tFeuer});
    ev({id:"kanone2",t0:sY.tRing0-0.4,t1:sY.tImpact+2.4,wer:Y,gx:sY.aufschlag[0],gy:sY.aufschlag[1],t:sY.tFeuer});

    // ---- Mauer (aus Scheibe 1, jetzt bei gy 26): Rollen nach Ankunft verteilt ----
    const wallS=M.gy+1.3, wallN=M.gy-1.8, kr=M.krone, e=2.6, BH=K.bahnen;
    const ROLLE=[                                                                    // alte Rollen A1..B4 (0..7): Bahn, Halt
      {lx:BH.seil,halt:M.gy+3.4},{lx:BH.r1,halt:wallS},{lx:BH.r1,halt:M.gy+3.5},{lx:BH.r2,halt:wallS},{lx:BH.seil,halt:M.gy+2.3},{lx:BH.r2,halt:M.gy+3.5},{lx:BH.r3,halt:wallS},{lx:BH.r3,halt:M.gy+3.5}];
    const REIHE=[1,4,2,0,3,5,6,7];                                                   // Ankunftsfolge der Rollen (wie in Scheibe 1)
    const vorMauer=(i,rolle)=>{ const lx=rolle.lx, r=row(i); return [[lx-e,r],[lx-e*0.35,r-e*0.35],[lx,r-e],[lx,rolle.halt]]; };
    const pfadLaenge=(a,pts)=>{ let s=0,x=a.gx,y=a.gy; for(const p of pts){ s+=Math.hypot(p[0]-x,p[1]-y); x=p[0]; y=p[1]; } return s; };
    const vorlauf=R.map((b,i)=>b.l().t+pfadLaenge(b.l(),vorMauer(i,ROLLE[REIHE[0]]))/vk(i));   // grobe Ankunft zum Sortieren
    const ordnung=vorlauf.map((t,i)=>({i,t})).sort((a,b)=>a.t-b.t).map(a=>a.i);
    const who=new Array(8); REIHE.forEach((rolle,j)=>{ who[rolle]=ordnung[j]; });
    for(let r=0;r<8;r++){ const i=who[r]; R[i].weg(vorMauer(i,ROLLE[r]),vk(i)); }
    const S=[]; for(let r=0;r<8;r++)S[r]={B:R[who[r]],K:R[who[r]].K,def:ROLLE[r],run:who[r]};
    const dazu=(sp,p)=>{ const l=sp.K[sp.K.length-1]; sp.K.push(Object.assign({gx:l.gx,gy:l.gy,z:0,m:"l"},p)); };
    const last=(sp)=>sp.K[sp.K.length-1];
    const roleHelfer=(h,k)=>{
      const H=S[h], Kk=S[k], tH=last(H).t, tK=last(Kk).t, lx=H.def.lx;
      const t1=tK, t2=t1+0.55, t3=t2+0.65, tHoch=t2+0.25, tHk=tHoch+1.0, tAbK=t3+1.0, tAbH=tHk+0.15;
      last(H).m="s"; last(H).bx=0; last(H).by=-1;
      dazu(H,{t:Math.max(tH+0.15,t1-0.3),m:"b",bx:0,by:-1});
      dazu(H,{t:t2+0.35,z:0.5,m:"b",bx:0,by:-1});
      dazu(H,{t:tHk,gy:M.gy+0.55,z:kr,m:"s",bx:0,by:-1});
      dazu(H,{t:tAbH,gy:M.gy+0.55,z:kr,m:"k",bx:0,by:-1});
      dazu(H,{t:tAbH+0.9,gy:wallN,z:0,m:"l"});
      last(Kk).m="w"; last(Kk).bx=0; last(Kk).by=-1;
      dazu(Kk,{t:t1,m:"k",bx:0,by:-1});
      dazu(Kk,{t:t2,gy:wallS+0.1,z:1.55,m:"k",bx:0,by:-1});
      dazu(Kk,{t:t3,gy:M.gy+0.9,z:kr,m:"s",bx:0,by:1});
      dazu(Kk,{t:tAbK,gy:M.gy+0.9,z:kr,m:"k",bx:0,by:-1});
      dazu(Kk,{t:tAbK+0.8,gy:wallN,z:0,m:"l"});
      return {tH,tK,t1,t2,t3,tHoch,tHk,tAbK,tAbH,lx,h:H.run,k:Kk.run};
    };
    const rA=roleHelfer(1,2), rC=roleHelfer(3,5), rB=roleHelfer(6,7);
    {
      const B1=S[4], A1=S[0], lx=K.bahnen.seil, a=last(B1).t;
      last(B1).m="l";
      dazu(B1,{t:a+0.45,gy:M.vorn+0.9,z:0,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+2.35,gy:M.vorn+0.78,z:kr,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+2.85,gy:M.gy+0.45,z:kr,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+3.65,gy:wallN,z:0,m:"l"});
      const w0=last(A1).t, b=a+2.95;
      last(A1).m="w"; last(A1).bx=0; last(A1).by=-1;
      dazu(A1,{t:Math.max(w0+0.1,b-0.1),m:"l",bx:0,by:-1});
      dazu(A1,{t:b+0.6,gy:M.vorn+0.9,z:0,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+2.3,gy:M.vorn+0.78,z:kr,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+2.8,gy:M.gy+0.45,z:kr,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+3.6,gy:wallN,z:0,m:"l"});
      ev({id:"seilMauer",t0:a-0.4,t1:b+3.4,wer:B1.run,ziel:A1.run,gx:lx,gy:M.gy+1.4});
      extra.mauerSeil={B1:B1.run,A1:A1.run,tB:[a+0.45,a+2.85],tA:[b+0.6,b+2.8]};
    }
    // nach der Mauer: weiter ins Ziel
    const PAAR=[[1,2],[3,5],[6,7],[4,0]], paarV=(r)=>{ const q=PAAR.find(x=>x.includes(r)); return q?Math.min(vk(S[q[0]].run),vk(S[q[1]].run)):vk(S[r].run); };   // Paare laufen nach der Mauer im gleichen Tempo (der Schnellere holt den Langsameren sonst auf der Bahn ein)
    for(let r=0;r<8;r++){
      const sp=S[r], i=sp.run, a=last(sp), rz=K.zielTor.gy+O[i], lx=sp.def.lx, v=paarV(r)*1.02;
      sp.B.weg([[lx,wallN-1.4],[lx,rz+e],[lx+e*0.35,rz+e*0.35*0.3+0.4],[lx+e,rz],[K.zielLinie+2,rz],[K.zielLinie+9,rz]],v);
    }
    // Ereignisse der Raeuberleitern (Namen ueber die Laeufer-Nummern)
    ev({id:"raeuberA",t0:rA.tH,t1:rA.tHk+1.0,wer:rA.h,ziel:rA.k,gx:rA.lx,gy:M.gy+1.8,tH:rA.tH,tK:rA.t1,tKrone:rA.t3,tHoch:rA.tHk});
    ev({id:"raeuberC",t0:rC.tH,t1:rC.tHk+1.0,wer:rC.h,ziel:rC.k,gx:rC.lx,gy:M.gy+1.8,tH:rC.tH,tK:rC.t1,tKrone:rC.t3,tHoch:rC.tHk});
    ev({id:"raeuberB",t0:rB.tH,t1:rB.tHk+1.0,wer:rB.h,ziel:rB.k,gx:rB.lx,gy:M.gy+1.8,tH:rB.tH,tK:rB.t1,tKrone:rB.t3,tHoch:rB.tHk});
    extra.erlaubt=[[rA.h,rA.k,rA.tH-0.5,rA.tAbK+1.2],[rC.h,rC.k,rC.tH-0.5,rC.tAbK+1.2],[rB.h,rB.k,rB.tH-0.5,rB.tAbK+1.2],[who[4],who[0],extra.mauerSeil.tB[0]-0.5,extra.mauerSeil.tA[1]+1.2]];
    // Ziel: wer zuerst die Linie schneidet, reisst das Band
    let tReiss=1e9, reisser=-1;
    R.forEach((b,i)=>{ for(let j=0;j<b.K.length-1;j++){ const a=b.K[j], c=b.K[j+1]; if(a.gx<K.zielLinie&&c.gx>=K.zielLinie){ const q=(K.zielLinie-a.gx)/(c.gx-a.gx), tt=a.t+(c.t-a.t)*q; if(tt<tReiss){ tReiss=tt; reisser=i; } } } });
    ev({id:"ziel",t0:tReiss-0.3,t1:tReiss+3.2,wer:reisser,gx:K.zielLinie,gy:K.zielTor.gy});
    // Spuren: kumulierter Weg (Schrittphase) und Blickrichtung je Strecke
    const spuren=R.map(b=>({K:b.K}));
    for(const sp of spuren){
      let s=0, dx=1, dy=0; const P=sp.K;
      for(let i=0;i<P.length;i++){
        P[i].s=s;
        if(i<P.length-1){
          const a=P[i], b=P[i+1], ex2=b.gx-a.gx, ey=b.gy-a.gy, l=Math.hypot(ex2,ey);
          if(a.bx!=null&&(a.m==="s"||a.m==="b"||a.m==="w"||a.m==="k"||a.m==="a"||a.m==="f")){ dx=a.bx; dy=a.by; }
          else if(a.m==="l"&&l>0.05){ dx=ex2/l; dy=ey/l; }
          a.dx=dx; a.dy=dy;
          if(a.m==="l"||a.m==="k")s+=Math.hypot(l,(b.z-a.z)*0.6);
        }else{ P[i].dx=dx; P[i].dy=dy; }
      }
    }
    const L=Math.max(tReiss+3.8,...R.map(b=>b.l().t))+1.5;
    const plan={spuren,ereignisse,extra,tReiss,reisser,L:Math.ceil(L),roll:{A:rA,C:rC,B:rB},who,O};
    plan.kamera=tkiKameraSpurBauen(plan);
    return plan;
  }

  // ---- Regie-Spur: Schnitte aus den Ereignissen (Stuetzpunkte [t, gx, gy, T, Fokushoehe]) -----------------------------------------------------------
  function tkiKameraSpurBauen(plan){
    const K=TKI_KURS, EX=plan.extra, Fe=TKI_FEG, L=plan.L, ev={};
    for(const e of plan.ereignisse)ev[e.id]=e;
    const pos=(i,t)=>{ const z=tkiLaeuferBei(plan.spuren[i],t); return [z.gx,z.gy]; };
    const mitte=(a,b,q)=>[a[0]+(b[0]-a[0])*(q==null?0.5:q),a[1]+(b[1]-a[1])*(q==null?0.5:q)];
    // Szenen: {t0,t1,p:[gx,gy],T,h,weit:[gx,gy,T,h]}; werden der Reihe nach gelegt, Luecken fuellt die weite Einstellung
    const S=[];
    const add=(t0,t1,p,T,h,weit,tk)=>S.push({t0,t1,p,T,h,weit,tk:tk==null?(t0+t1)/2:tk});
    const wFeg=[38.5,88.2,46,1.0], wGab=[59.6,58.5,36,0.3], wKan=[75,43,40,0.8], wMau=[96,26.5,46,0.9], wZie=[110,12.5,40,0.8];
    const E=ev;
    add(0,3.0,[11.5,88,0],44,0.8,[12.5,88,44,0.8],3);
    add(E.fegSchub.t0,E.fegSchub.t1,mitte(pos(3,E.fegSchub.tPush),Fe.nabe,0.5),62,1.2,wFeg,E.fegSchub.tH);
    add(E.fegTreffer.t0,E.fegTreffer.t1,mitte(pos(0,E.fegTreffer.tH),Fe.nabe,0.35),68,1.2,wFeg,E.fegTreffer.tH);
    add(E.gabelWahl.t0,E.gabelWahl.t1,[59.6,58.5,0],36,0.3,wGab,E.gabelWahl.t0+2.0);
    add(E.tuerPappe.t0,E.tuerPappe.t1,[K.gabel.tueren.x[0],58.2],72,1.4,wGab,E.tuerPappe.tP);
    add(E.tuerLesen.t0,E.tuerLesen.t1,[58,58.2],58,1.6,wGab,E.tuerLesen.tOffen);
    add(E.brueckeFall.t0,E.brueckeFall.t1,[43.6,56.2],62,1.0,wGab,E.brueckeFall.tF+0.4);
    add(E.tuerWand.t0,E.tuerWand.t1,[K.gabel.tueren.x[2]-0.5,58.2],72,1.4,wGab,E.tuerWand.tW);
    add(E.kanone1.t0,E.kanone1.t1,mitte([E.kanone1.gx,E.kanone1.gy],K.kanone.pos,0.3),58,0.9,wKan,E.kanone1.t+0.6);
    add(E.vonVorn.t0,E.vonVorn.t1,[44.2,59.6],64,1.0,wGab,E.vonVorn.t0+1.7);
    add(E.kanone2.t0,E.kanone2.t1,mitte([E.kanone2.gx,E.kanone2.gy],K.kanone.pos,0.3),58,0.9,wKan,E.kanone2.t+0.6);
    add(E.seil.t0,E.seil.t1,[44.4,52.6],84,1.0,wGab,E.seil.tK);
    add(E.schlamm.t0,E.schlamm.t1,[K.gabel.schlamm.gx,(K.gabel.schlamm.gy0+K.gabel.schlamm.gy1)/2+0.5],56,0.6,wGab,EX.schlamm.tFest);
    add(E.raeuberA.t0-0.8,Math.min(E.raeuberA.t1+0.6,E.raeuberA.tKrone+3.4),[K.mauer.gx-2.2,K.mauer.gy-0.6],56,1.2,wMau,E.raeuberA.tKrone);
    add(E.raeuberC.t0-0.6,Math.min(E.raeuberC.t1+0.6,E.raeuberC.tKrone+3.4),[K.mauer.gx+0.8,K.mauer.gy-0.6],56,1.2,wMau,E.raeuberC.tKrone);
    add(E.raeuberB.t0-0.6,Math.min(E.raeuberB.t1+0.6,E.raeuberB.tKrone+3.4),[K.mauer.gx+2.8,K.mauer.gy-0.6],56,1.2,wMau,E.raeuberB.tKrone);
    add(plan.tReiss-2.6,plan.tReiss+2.4,[111.5,K.zielTor.gy],52,0.8,wZie,plan.tReiss);
    S.sort((a,b)=>a.t0-b.t0);
    // Ueberschneidungen: die laufende Einstellung bleibt noch kurz nach ihrem Hoehepunkt, dann Schnitt; eine Einstellung, deren Hoehepunkt schon vorbei ist, entfaellt
    const T=[];
    for(const s of S){
      const v=T[T.length-1];
      if(v&&s.t0<v.t1){ v.t1=Math.max(v.t0+1.2,Math.min(v.t1,Math.max(v.tk+0.9,s.t0))); s.t0=Math.max(s.t0,v.t1); }
      if(s.t0>s.tk+0.2||s.t1-s.t0<0.8)continue;
      T.push(s);
    }
    const k=[]; let c=-1;
    const push=(t,p,T2,h)=>{ if(k.length&&t<=k[k.length-1][0]+0.05)t=k[k.length-1][0]+0.05; k.push([t,p[0],p[1],T2,h]); };
    let vor=null;
    for(const s of T){
      const s0=Math.max(s.t0,c+0.0);
      if(vor){ const gap=s0-vor.t1; if(gap>1.4){ const mid=vor.t1+0.6, w=(gap>3?vor.weit:s.weit); push(mid,[w[0],w[1]],w[2],w[3]); if(gap>3.2){ const w2=s.weit; push(s0-0.9,[w2[0],w2[1]],w2[2],w2[3]); } } }
      push(s0+0.45,s.p,s.T,s.h); push(s.t1,s.p,s.T,s.h);
      c=s.t1; vor=s;
    }
    // Schluss: nach dem Ziel bleibt die Kamera am Band, Anfang: Start
    k.unshift([0,11.5,88,44,0.8]);
    k.push([L,111.5,K.zielTor.gy,52,0.8]);
    for(let i=1;i<k.length;i++)if(k[i][0]<=k[i-1][0]+0.05)k[i][0]=k[i-1][0]+0.05;
    return k;
  }
  // Pruefung des Zeitplans (Abstaende der Figuren, Tempo): fuer die Sonde tkIsoPlan und den Waechter
  function tkiPlanPruefen(plan,schritt){
    const st=schritt||0.1, n=plan.spuren.length, kontakte=[], tempo=[], minD={};
    for(let t=0;t<=plan.L;t+=st){
      const z=plan.spuren.map(sp=>tkiLaeuferBei(sp,t));
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        if(z[i].wartet&&z[j].wartet)continue;
        const d=Math.hypot(z[i].gx-z[j].gx,z[i].gy-z[j].gy), k=i+"-"+j;
        if(minD[k]==null||d<minD[k].d)minD[k]={d:+d.toFixed(2),t:+t.toFixed(1)};
        if(d<0.6&&!(plan.extra.erlaubt||[]).some(q=>((q[0]===i&&q[1]===j)||(q[0]===j&&q[1]===i))&&t>=q[2]&&t<=q[3]))kontakte.push({a:i,b:j,t:+t.toFixed(1),d:+d.toFixed(2),ma:z[i].m,mb:z[j].m});
      }
    }
    plan.spuren.forEach((sp,i)=>{ for(let j=0;j<sp.K.length-1;j++){ const a=sp.K[j], b=sp.K[j+1], dt=b.t-a.t, d=Math.hypot(b.gx-a.gx,b.gy-a.gy); if(a.m==="l"&&dt>0.02&&d/dt>7.2)tempo.push({i,t:+a.t.toFixed(1),v:+(d/dt).toFixed(1)}); } });
    return {kontakte,tempo,minD};
  }
  // Bild = Wertung am Fegearm (Politur Scheibe 2): fuer beide Treffer und den Schubs die Zahlen, die der Waechter prueft. Leinwand Wd x Hd (logisch 1240 x 470).
  //   spitze  = Abstand Laeufer-Fuss zum Armende (Bodenpunkt unter der Balkenspitze) im Trefferbild, m          (verlangt <= 0,8)
  //   imKeil  = steht der Getroffene im Treffer-Moment im roten Keil                                           (verlangt true)
  //   saeule  = Bildabstand der Balkenspitze zur Saeulenachse in Rautenbreiten (Spitze nicht von der Saeule verdeckt) (verlangt >= 0,45)
  //   weg     = Abstand zum Balken 0,5 s nach dem Treffer, m (Rueckwurf geht vom Arm weg)                       (verlangt >= 1,2 und groesser als im Treffer)
  //   drin    = Laeufer, Spitze und Saeule liegen mit Rand im Bild: fuer die Regie-Kamera und die feste Kamera "fegearm"
  function tkiAufLeinwand(kam,gx,gy,h,Wd,Hd){ const T=kam[2], cx=tkiIsoU(kam[0],kam[1]), cy=tkiIsoV(kam[0],kam[1])-(kam[3]||0)*TKI_HM; return [Wd*0.5+T*(tkiIsoU(gx,gy)-cx), Hd*0.58+T*(tkiIsoV(gx,gy)-cy)-(h||0)*TKI_HM*T]; }
  function tkiFegPruefen(plan,Wd,Hd){
    const F=TKI_FEG, X=plan.extra, out={};
    const drin=(kam,pts)=>pts.every(q=>{ const b=tkiAufLeinwand(kam,q[0],q[1],q[2],Wd,Hd); return b[0]>70&&b[0]<Wd-70&&b[1]>95&&b[1]<Hd-30; });
    const kameras=(t)=>({regie:tkiKameraBei(t,plan),fegearm:TKI_KAMERA_ORTE.fegearm});
    for(const k of ["feg1","feg2"]){
      const e=X[k]; if(!e)continue; const sp=plan.spuren[e.wer], z=tkiLaeuferBei(sp,e.t), sz=tkiFegSpitze(z.gx,z.gy,e.t), z5=tkiLaeuferBei(sp,e.t+0.5);
      const bs=tkiAufLeinwand([F.nabe[0],F.nabe[1],48,0],sz.gx,sz.gy,1.2,Wd,Hd), bn=tkiAufLeinwand([F.nabe[0],F.nabe[1],48,0],F.nabe[0],F.nabe[1],1.2,Wd,Hd);
      const pts=[[z.gx,z.gy,0],[z.gx,z.gy,1.8],[sz.gx,sz.gy,1.2],[F.nabe[0],F.nabe[1],0],[F.nabe[0],F.nabe[1],2.4]];
      const ka=kameras(e.t), r={spitze:+sz.d.toFixed(2),imKeil:tkiFegImKeil(z.gx,z.gy,e.t),saeule:+(Math.abs(bs[0]-bn[0])/48).toFixed(2),
        weg:+tkiFegAbstand(z5.gx,z5.gy,e.t+0.5).toFixed(2),wegImTreffer:+tkiFegAbstand(z.gx,z.gy,e.t).toFixed(2),
        raus:+(Math.hypot(z5.gx-F.nabe[0],z5.gy-F.nabe[1])-Math.hypot(z.gx-F.nabe[0],z.gy-F.nabe[1])).toFixed(2),
        drin:{regie:drin(ka.regie,pts),fegearm:drin(ka.fegearm,pts)}};
      if(k==="feg2"){
        const tp=e.tPush, zz=tkiLaeuferBei(plan.spuren[e.wer],tp), pp=tkiLaeuferBei(plan.spuren[e.schubser],tp), kp=kameras(tp), E1=F.enden[tkiFegBild(tp)];
        const pp2=[[zz.gx,zz.gy,0],[zz.gx,zz.gy,1.8],[pp.gx,pp.gy,0],[pp.gx,pp.gy,1.8],[F.nabe[0],F.nabe[1],0],[F.nabe[0],F.nabe[1],2.4],[F.nabe[0]+E1[0]*F.sc,F.nabe[1]+E1[1]*F.sc,1.2],[F.nabe[0]+E1[2]*F.sc,F.nabe[1]+E1[3]*F.sc,1.2]];
        r.schubs={paarAbstand:+Math.hypot(zz.gx-pp.gx,zz.gy-pp.gy).toFixed(2),drin:{regie:drin(kp.regie,pp2),fegearm:drin(kp.fegearm,pp2)}};
      }
      out[k]=r;
    }
    return out;
  }
  function tkiPlanAuszug(){
    const plan=tkiZeitplan(), p=tkiPlanPruefen(plan,0.1);
    return {schleife:plan.L,tReiss:plan.tReiss,reisser:plan.reisser,ereignisse:plan.ereignisse.map(e=>({id:e.id,t0:+e.t0.toFixed(2),t1:+e.t1.toFixed(2),wer:e.wer,ziel:e.ziel,tK:e.tK!=null?+e.tK.toFixed(2):undefined,tKrone:e.tKrone!=null?+e.tKrone.toFixed(2):undefined})),
      kontakte:p.kontakte.slice(0,60),tempo:p.tempo.slice(0,30),feg:tkiFegPruefen(plan,1240,470),extra:JSON.parse(JSON.stringify(plan.extra)),kamera:plan.kamera.map(a=>a.map(v=>+v.toFixed(1))),
      enden:plan.spuren.map(sp=>+sp.K[sp.K.length-1].t.toFixed(1))};
  }
  // </hash-aus>
