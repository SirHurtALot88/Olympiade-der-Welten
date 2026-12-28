  // <hash-aus> TAKESHI ISO-PLANER AUS DER RECHNUNG (Iso-Bau Scheibe 3c, 18.12.): spielt das Ergebnis von tkPoolRennen (63-11) als Spuren der acht Laeufer ab; reine Rechnung, kein rr(), nichts an Spieler- oder Laeuferobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: ZEITPLAN AUS DEN ENTSCHEIDUNGEN DER RECHNUNG (Gezeigt = gebucht) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 3c). Eingabe ist EIN Rennen (eine Welle: vier Teams zu je zwei Laeufern) aus tkPoolRennen. Wer rennt, wartet, faellt, hilft, gefegt wird, kommt aus der
  // Rechnung; die Fenster von/bis jeder Station und jedes Wegstuecks sind die gerechneten (die Spur trifft sie auf 0,05 s). Innerhalb des Fensters spielt die Station ihre Choreografie. Der Fegearm-Treffer kommt
  // aus derselben Funktion tkiFegDurchgang (61-16) wie der rote Keil und das Armende im Bild; Einschlag, Sturz und Seil-Schnitt stehen mit Ort und Zeit in den `info`-Feldern der Rechnung.
  // Ausgabe wie tkiPlanBauen (spuren, ereignisse, tReiss, reisser, L, kamera) plus plan.szene (Listen fuer die Zeichnung in 61-17) und plan.rechnung (Zielzeiten, Plaetze, Fenster, Fehler).
  const TKR=Object.freeze({
    vMax:7.0,
    bruecke:Object.freeze({spalten:Object.freeze([42.55,43.45]),yEin:61.0,yAus:51.4,queueM:1.1}),
    tueren:Object.freeze({yLese:60.4,yFront:58.6,yDurch:56.2,yAus:54.4,versatz:Object.freeze([0,1.3,-1.3,2.6,-2.6,3.9,-3.9,5.2])}),
    schlamm:Object.freeze({lanen:Object.freeze([70.2,71.3,72.4,73.5,69.1,74.6,68.0,75.7]),yEin:63.2,yAus:48.8,tief:-0.12}),
    mauer:Object.freeze({lx:Object.freeze([93.0,96.8,98.7]),seil:94.9,yFuss:27.3,yHinten:28.9,yNord:24.2,queueM:1.6,yAllein:27.9,ySeil:28.3}),
    ziel:Object.freeze({auslaufM:9,auslaufS:3.2})
  });
  const TKR_STATIONEN=Object.freeze(["O01","O03","O02","O04"]);
  const tkrL=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  // Weg (Folge von Punkten) so ablaufen, dass die Figur bei tEnde am letzten Punkt ist (gleichmaessig nach Weglaenge); zu knapp oder zu schnell wird in B.fehler gemerkt
  function tkrWeg(B,pts,tEnde,m,z){
    const K=B.K, a=B.l(); let L=0, px=a.gx, py=a.gy; const d=[];
    for(const p of pts){ const l=Math.hypot(p[0]-px,p[1]-py); d.push(l); L+=l; px=p[0]; py=p[1]; }
    const T=tEnde-a.t;
    if(L<0.03){ const q=pts[pts.length-1]; if(q&&q[2]!=null)a.z=q[2]; return tkrSteh(B,tEnde); }
    if(T<0.02)B.fehler.push({was:"zu knapp",L:+L.toFixed(2),T:+T.toFixed(3),t:+a.t.toFixed(2)}); else if(L/T>TKR.vMax)B.fehler.push({was:"zu schnell",v:+(L/T).toFixed(2),t:+a.t.toFixed(2)});
    const TT=Math.max(0.02,T); let cum=0;
    for(let j=0;j<pts.length;j++){ cum+=d[j]; const p=pts[j]; K[K.length-1].m=m||"l";
      K.push({t:j===pts.length-1?Math.max(a.t+0.02,tEnde):a.t+TT*cum/L,gx:p[0],gy:p[1],z:p[2]!=null?p[2]:(z!=null?z:K[K.length-1].z),m:"s"}); }
    return B;
  }
  // bis zur Zeit t stehen (Blick bx,by)
  function tkrSteh(B,t,bx,by){ const a=B.l(); if(bx!=null){ a.bx=bx; a.by=by; } if(t>a.t+1e-3){ a.m="s"; B.K.push({t,gx:a.gx,gy:a.gy,z:a.z,m:"s"}); } return B; }
  // die Spur steht bei der Marke (Fenster von/bis der Rechnung) auf 0,05 s genau: sonst merken
  function tkrAnkunft(B,t,was){ const d=B.l().t-t; if(Math.abs(d)>0.05)B.fehler.push({was:"Marke "+was,soll:+t.toFixed(3),ist:+B.l().t.toFixed(3)}); }
  // erster freier Platz (0,1,2 ...) in einer Liste belegter Zeitraeume
  function tkrPlatz(liste,von,bis,max,ab){ for(let q=ab||0;q<(max||40);q++){ if(!liste.some(o=>o.q===q&&o.von<bis-1e-9&&o.bis>von+1e-9)){ liste.push({von,bis,q}); return q; } } return 0; }
  // Schlange (Bruecke, Mauer): wer vor mir steht, rueckt auf, wenn er die Schlange verlaesst; je Schritt {t, du} (du = Plaetze); Abstand je Platz = spacing, Basis yBase
  function tkrRuecken(B,x0,yBase,u0,steps,spacing){
    let u=u0; for(const s of steps){ tkrSteh(B,s.t); u-=s.du; const y=yBase+spacing*u, a=B.l(), d=Math.abs(y-a.gy); tkrWeg(B,[[x0,y]],Math.max(s.t+d/3.0,a.t+d/6.5)); }
  }
  // Weg-Stueck von der Bogenlaenge 0 bis s (ohne den Startpunkt)
  function tkrTeil(pts,s){ const P=tkiPfad(pts), out=[]; let acc=0; for(let i=1;i<pts.length;i++){ acc+=tkrL(pts[i-1],pts[i]); if(acc<s-1e-6)out.push(pts[i]); } out.push(P.pos(s)); return out; }

  // ---- O01 Fegearm: Aufstellung in der Schlange, Warten, Durchgang (Treffer an der gerechneten Stelle zur gerechneten Zeit), Rueckwurf, zweiter Durchgang; Schubs ----
  // Wer in der Schlange steht: die frueher Angekommenen derselben Bahn, die noch nicht eingelassen sind (tin > meine Ankunft); jeder rueckt auf, wenn ein Vordermann die Linie quert.
  function tkrO01Vor(ctx,X){ const I=X.st.O01.info, lane=ctx.O01[I.lane], me=lane.indexOf(X); return lane.slice(0,me).filter(q=>q.st.O01.info.tin>X.st.O01.von-0.3); }   // auch wer eben erst losgelaufen ist, steht noch an der Linie
  function tkrO01Eintritt(ctx,X){ const I=X.st.O01.info; return [TKI_FEG.sx-TK_GEO.feg.queueM*tkrO01Vor(ctx,X).length,I.laneY]; }
  function tkrO01Bauen(ctx,X){
    const B=X.B, S=X.st.O01, I=S.info, F=TKI_FEG, G=TK_GEO.feg, y=I.laneY, dir=y<F.nabe[1]?-1:1, sx=F.sx;
    const vor=tkrO01Vor(ctx,X), schritte=vor.map(q=>q.st.O01.info.tin).sort((a,b)=>a-b);
    let n=schritte.length, xs=sx-G.queueM*n;
    // Schubser: tritt bis auf 1,2 m an den Zoegerer heran (Angriff-Bild), der Zoegerer wird in den Takt gestossen
    let pushDone=false;
    const hochruecken=(tUntil)=>{ while(schritte.length&&schritte[0]<=tUntil+1e-9){ const te=schritte.shift(); n--; const xn=sx-G.queueM*n; tkrSteh(B,te); tkrWeg(B,[[xn,y]],te+Math.abs(xn-B.l().gx)/G.laufMS); xs=xn; } };
    if(I.opfer!=null&&I.tPush!=null){
      const tA=I.tPush-0.45; hochruecken(tA-1);
      const xp=sx-G.schubsM, dt=Math.abs(xp-B.l().gx)/3.5;
      tkrSteh(B,tA-dt-0.01,1,0); tkrWeg(B,[[xp,y]],tA-0.01); B.angriff(0.46,1,0); pushDone=true;
    }
    hochruecken(I.tin-0.4+1e-9);
    // an die Linie
    const aus=B.l(); if(aus.gx<sx-1e-3&&schritte.length===0){ const tl=I.tin-(sx-aus.gx)/G.laufMS; tkrSteh(B,Math.max(aus.t,tl),1,0); tkrWeg(B,[[sx,y]],I.tin); }
    tkrSteh(B,I.tin,1,0); tkrAnkunft(B,I.tin,X.id+" O01 Einlass");
    if(!I.treffer){ tkrWeg(B,I.pts.slice(1),I.bis); return; }
    const h=I.treffer, pt=I.wurf;
    tkrWeg(B,tkrTeil(I.pts,h.s),h.t); tkrAnkunft(B,h.t,X.id+" O01 Treffer");
    B.sturz(0.5,pt[0],pt[1],1.1,0.8); B.steh(0.5,0,-dir); tkrSteh(B,I.tin2,0,-dir);
    tkrAnkunft(B,I.tin2,X.id+" O01 zweiter Durchgang"); tkrWeg(B,I.pts2.slice(1),S.bis);
  }

  // ---- O03 Gabelung: Bruecke, Tuerenwand, Schlammpfad ----
  const tkrBrPfad=(I)=>{ const Br=TKR.bruecke, cx=Br.spalten[I.spalte]; return [[cx,Br.yEin],[cx,Br.yAus]]; };
  const tkrBrPos=(I,s)=>{ const Br=TKR.bruecke; return [Br.spalten[I.spalte],Br.yEin-Math.min(s,Br.yEin-Br.yAus)]; };
  function tkrO03Eintritt(ctx,X){
    const S=X.st.O03, I=S.info, tu=TKI_KURS.gabel.tueren, Br=TKR.bruecke;
    if(I.weg==="bruecke")return [Br.spalten[I.spalte],Br.yEin+Br.queueM*X.sch3.k0];
    if(I.weg==="tueren")return [tu.x[I.versuche[0].tuer]+TKR.tueren.versatz[X.q3],TKR.tueren.yLese];
    return [TKR.schlamm.lanen[X.q3],TKR.schlamm.yEin];
  }
  function tkrBrueckeBauen(ctx,X){
    const B=X.B, S=X.st.O03, I=S.info, Br=TKR.bruecke, cx=Br.spalten[I.spalte], seite=I.spalte?1:-1, ein=[cx,Br.yEin];
    if(X.sch3.k0>0){ tkrRuecken(B,cx,Br.yEin,X.sch3.k0,X.sch3.steps.map(t=>({t,du:1})),Br.queueM); tkrSteh(B,I.start-Br.queueM/3.0,0,-1); tkrWeg(B,[ein],I.start); } else tkrSteh(B,I.start,0,-1);
    tkrAnkunft(B,I.start,X.id+" Bruecke Start");
    for(const a of I.versuche){
      if(a.tFall==null){
        const k=I.kappt;
        if(k){ const tA=S.bis-0.45, p=tkrBrPos(I,I.v*(tA-a.t0)); tkrWeg(B,[p],tA); B.angriff(0.45,k.dx,0); }
        else tkrWeg(B,[[cx,Br.yAus]],S.bis);
        break;
      }
      // Fehlversuch: bis zur Sturzstelle gehen, ins Wasser (zur Aussenseite), zurueck ans Anfangsufer, aufstehen; die Dauer ist die gerechnete (a.dur)
      const p=tkrBrPos(I,I.v*(a.tFall-a.t0)), tEnde=a.t0+a.dur;
      tkrWeg(B,[p],a.tFall);
      B.sturz(0.5,cx+seite*1.2,p[1],0,0.6,-0.3);
      tkrWeg(B,[[cx+seite*1.4,60.2,-0.3]],tEnde-0.45,"l");
      tkrWeg(B,[[ein[0],ein[1],0]],tEnde,"l");
      tkrAnkunft(B,tEnde,X.id+" Bruecke Versuch");
      tkrSteh(B,B.l().t,0,-1);
    }
  }
  function tkrTuerBauen(ctx,X){
    const B=X.B, S=X.st.O03, I=S.info, T=TKR.tueren, tu=TKI_KURS.gabel.tueren;
    tkrSteh(B,I.tSel,0,-1);                                       // liest die Tueren (3 s, mit Wissen 1 s), Blick zur Wand
    I.versuche.forEach((v,j)=>{
      const xd=tu.x[v.tuer], letzte=j===I.versuche.length-1, naechste=letzte?null:I.versuche[j+1];
      { const a=B.l(), dd=tkrL([a.gx,a.gy],[xd,T.yFront]); tkrSteh(B,Math.max(a.t,v.t-Math.max(0.6,dd/3.5))); }
      tkrWeg(B,[[xd,T.yFront]],v.t); tkrAnkunft(B,v.t,X.id+" Tuer "+j);
      const o=(X.tuerOff&&X.tuerOff[j])||0;
      if(v.art==="echt"){ tkrWeg(B,[[xd+o,T.yDurch],[xd+o,T.yAus]],S.bis); }
      else if(v.art==="pappe"){ B.angriff(0.5,0,-1); tkrWeg(B,[[xd+o,T.yDurch]],v.t+1.5); tkrWeg(B,[[xd+o,T.yAus]],S.bis); }
      else{ B.sturz(0.5,xd+0.25,T.yFront+1.4,0.5,0.5); }
    });
  }
  function tkrSchlammBauen(ctx,X){
    const B=X.B, S=X.st.O03, M=TKR.schlamm, x=M.lanen[X.q3], T=M.tief;
    tkrWeg(B,[[x,M.yEin-1.0,T],[x,50.4,T],[x,49.4,0],[x,M.yAus,0]],S.bis);
  }

  // ---- O02 Kanone: gleichmaessig durch die Zone, Pausen (Treffer, Deckung, Streifschuss), Ausweichen nach vorn aus dem Ring ----
  function tkrKanoneEintritt(ctx,X){ const I=X.st.O02.info; return [I.x0,I.row]; }
  function tkrKanoneX(I,S,t){ let ds=0; for(const p of I.pausen){ if(t>=p.t+p.dur)ds+=p.dur; else if(t>p.t)ds+=t-p.t; } return I.x0+(I.x1-I.x0)*(t-S.von-ds)/S.basis; }
  function tkrKanoneBauen(ctx,X){
    const B=X.B, S=X.st.O02, I=S.info, y=I.row, HOP=1.5;
    tkrSteh(B,S.von,1,0);
    // Zeitpunkte, an denen die Bahn abknickt: Pausen und das Ausweichen; dazwischen gleichmaessig
    const stuetz=[]; let tAus0=null, tAus1=null;
    if(I.ausweichen&&I.tE!=null){ tAus0=Math.max(S.von,I.tE-0.9); tAus1=I.tE+0.9; }
    const pausen=I.pausen.slice().sort((a,b)=>a.t-b.t);
    // schnelle Laeufer weichen mehr zur Seite als nach vorn aus, damit der Sprung das Hoechsttempo nicht sprengt
    const vGrund=(I.x1-I.x0)/S.basis, dAus=tAus0!=null?Math.max(0.3,I.tE-tAus0):0.9;
    let hopX=tAus0!=null?Math.max(0.2,Math.min(HOP,(6.3-vGrund)*dAus/1.5)):HOP, hopY=Math.min(1.35,Math.sqrt(Math.max(0,HOP*HOP-hopX*hopX)));
    // reicht die Zeit nicht: abbremsen und seitlich ausweichen, danach weich zurueck
    if(tAus0!=null&&Math.hypot(vGrund+hopX*1.5/dAus,hopY*1.5/dAus)>6.9){ hopX=-0.8; hopY=1.02; tAus1=I.tE+Math.max(0.9,1.2/Math.max(0.3,6.8-vGrund)); }
    const pos=(t)=>{ let x=tkrKanoneX(I,S,t), q=0; if(tAus0!=null&&t>tAus0&&t<tAus1){ const u=t<=I.tE?(t-tAus0)/(I.tE-tAus0):1-(t-I.tE)/(tAus1-I.tE); q=tkiGl(0,1,Math.max(0,Math.min(1,u))); } return [x+hopX*q,y-hopY*q]; };
    let t=S.von;
    const bis=(tz)=>{ while(t<tz-1e-6){ let tn=Math.min(tz,t+0.14); if(tz-tn<0.06)tn=tz; tkrWeg(B,[pos(tn)],tn); t=tn; } };
    for(const p of pausen){
      bis(p.t);
      const xp=B.l().gx;
      if(p.art==="treffer"){ B.sturz(0.55,xp-1.0,y,3.0,0.9); tkrSteh(B,p.t+p.dur-0.6,1,0); tkrWeg(B,[[xp,y]],p.t+p.dur,"l"); }
      else if(p.art==="deckung"){ B.l().m="b"; B.l().bx=1; B.l().by=0; B.K.push({t:p.t+p.dur,gx:xp,gy:y,z:B.l().z,m:"s"}); }
      else{ B.sturz(0.4,xp-0.5,y,1.3,0.5); tkrSteh(B,p.t+p.dur-0.4,1,0); tkrWeg(B,[[xp,y]],p.t+p.dur,"l"); }
      t=p.t+p.dur;
    }
    bis(S.bis);
    tkrAnkunft(B,S.bis,X.id+" Kanone Ende");
  }

  // ---- O04 Mauer: Raeuberleiter (Helfer am Fuss, Kletterer ueber ihn), Seil, allein (drei Anlaeufe), Leiter umstossen ----
  function tkrMauerPlatzZeit(X){ const S=X.st.O04, I=S.info; if(I.art==="leiter")return I.bereit+0.75*I.dauer; return I.start+0.5; }
  function tkrMauerEintritt(ctx,X){
    const I=X.st.O04.info, M=TKR.mauer;
    if(I.kick)return [M.lx[I.kick.bahn]+1.5,29.6];
    const q=(X.sch4?X.sch4.u0:0)*M.queueM;
    if(I.art==="seil")return [M.seil,M.ySeil+q];
    const lx=M.lx[I.bahn];
    if(I.art==="leiter")return I.rolle==="helfer"?[lx,M.yFuss+q]:[lx,M.yHinten+q];
    return [lx,M.yAllein+q];
  }
  // Zeiten der Leiter: t1 = Beginn des (erfolgreichen) Aufstiegs, Dc = seine Dauer; umgestossen: erster Aufstieg bis tKick, Sturz, Neubeginn
  function tkrLeiterZeiten(I){
    const t0=I.bereit, D=I.dauer;
    if(!I.umgestossen)return {t0,t1:t0,Dc:D,tU:null};
    const tU=I.tKick, t1n=tU+1.7;
    return {t0,t1:t1n,Dc:Math.max(1.5,t0+D-t1n),tU};
  }
  function tkrMauerBauen(ctx,X){
    const B=X.B, S=X.st.O04, I=S.info, M=TKR.mauer, MA=TKI_KURS.mauer, kr=MA.krone, gy=MA.gy;
    // Kicker (Leiter umstossen): vor dem eigenen Auftritt zur Leiter, Angriff, zurueck
    if(I.kick){
      const lx=M.lx[I.kick.bahn], tU=I.kick.t, dist=tkrL([B.l().gx,B.l().gy],[lx+0.95,28.0]);
      tkrSteh(B,tU-0.46-dist/3.2,-1,0); tkrWeg(B,[[lx+0.95,28.0]],tU-0.46); B.angriff(0.46,-1,-0.4);
    }
    const sch=X.sch4;
    if(sch&&!I.kick&&sch.steps.length){ const x0=I.art==="seil"?M.seil:M.lx[I.bahn], yb=I.art==="seil"?M.ySeil:(I.art==="leiter"?(I.rolle==="helfer"?M.yFuss:M.yHinten):M.yAllein); tkrRuecken(B,x0,yb,sch.u0,sch.steps,M.queueM); }
    const hin=(p,tAn0,bx,by)=>{ const a=B.l(), dist=tkrL([a.gx,a.gy],p), tAn=Math.max(tAn0,a.t+dist/6.5); tkrSteh(B,Math.max(a.t,tAn-dist/3.2),bx,by); if(dist>0.03)tkrWeg(B,[p],tAn); tkrSteh(B,tAn,bx,by); };
    if(I.art==="leiter"){
      const lx=M.lx[I.bahn], Z=tkrLeiterZeiten(I), t1=Z.t1, Dc=Z.Dc;
      if(I.rolle!=="helfer"){
        hin([lx,M.yHinten],Z.t0,0,-1);
        if(Z.tU!=null){                                               // erster Aufstieg, die Leiter wird umgestossen, Sturz, Aufstehen
          B.l().m="k"; B.K.push({t:Z.tU,gx:lx,gy:M.yFuss+0.15,z:1.0,m:"s",bx:0,by:-1});
          B.sturz(0.5,lx,M.yHinten+0.5,0.9,0.5); tkrSteh(B,t1,0,-1);
        }
        B.l().m="k"; B.K.push({t:t1+0.18*Dc,gx:lx,gy:M.yFuss+0.1,z:1.55,m:"k"});
        B.K.push({t:t1+0.40*Dc,gx:lx,gy:gy+0.9,z:kr,m:"s",bx:0,by:-1}); B.K[B.K.length-2].m="k";
        B.l().bx=0; B.l().by=-1; B.K.push({t:t1+0.65*Dc,gx:lx,gy:gy+0.9,z:kr,m:"k"});
        B.K.push({t:t1+Dc,gx:lx-0.5,gy:M.yNord,z:0,m:"s"});
      }else{
        hin([lx,M.yFuss],Z.t0-0.3,0,-1);
        if(Z.tU!=null)tkrSteh(B,t1-0.3,0,-1);
        B.l().m="b"; B.K.push({t:t1+0.3*Dc,gx:lx,gy:M.yFuss,z:0.5,m:"b",bx:0,by:-1});
        B.K.push({t:t1+0.6*Dc,gx:lx,gy:gy+0.55,z:kr,m:"s",bx:0,by:-1});
        B.l().m="k"; B.K.push({t:t1+0.7*Dc,gx:lx,gy:gy+0.55,z:kr,m:"k"});
        B.K.push({t:t1+Dc,gx:lx+0.6,gy:M.yNord,z:0,m:"s"});
      }
      B.K[B.K.length-1].tErwartet=S.bis; tkrAnkunft(B,S.bis,X.id+" Mauer Leiter"); return;
    }
    if(I.art==="seil"){
      const lx=M.seil, a=I.start, D=I.dauer, f=D/3.65, vorn=MA.vorn;
      hin([lx,28.3],a,0,-1);
      B.l().m="l"; B.K.push({t:a+0.45*f,gx:lx,gy:vorn+0.9,z:0,m:"k",bx:0,by:-1});
      B.K.push({t:a+2.35*f,gx:lx,gy:vorn+0.78,z:kr,m:"k"});
      B.K.push({t:a+2.85*f,gx:lx,gy:gy+0.45,z:kr,m:"k"});
      B.K.push({t:a+D,gx:lx,gy:M.yNord,z:0,m:"s"});
      tkrAnkunft(B,S.bis,X.id+" Mauer Seil"); return;
    }
    // allein: drei Anlaeufe, die ersten beiden rutschen zurueck, der dritte gelingt
    const lx=M.lx[I.bahn], a=I.start, D=I.dauer, n=I.anlaeufe, d=D/n, fuss=[lx,M.yAllein];
    hin(fuss,a,0,-1);
    for(let k=0;k<n;k++){
      const t0=a+k*d;
      if(k<n-1){
        B.l().m="k"; B.K.push({t:t0+0.5*d,gx:lx,gy:M.yFuss+0.1,z:1.2+0.1*k,m:"s",bx:0,by:-1});
        B.sturz(0.4,lx,M.yAllein+0.4,0.15*d,0.5); tkrSteh(B,t0+d,0,-1);
      }else{
        B.l().m="k"; B.K.push({t:t0+0.25*d,gx:lx,gy:M.yFuss+0.1,z:1.55,m:"k",bx:0,by:-1});
        B.K.push({t:t0+0.5*d,gx:lx,gy:gy+0.9,z:kr,m:"s",bx:0,by:-1}); B.K[B.K.length-2].m="k";
        B.l().bx=0; B.l().by=-1; B.K.push({t:t0+0.75*d,gx:lx,gy:gy+0.9,z:kr,m:"k"});
        B.K.push({t:t0+d,gx:lx,gy:M.yNord,z:0,m:"s"});
      }
    }
    tkrAnkunft(B,S.bis,X.id+" Mauer allein");
  }

  const TKR_EINTRITT={O01:tkrO01Eintritt,O03:tkrO03Eintritt,O02:tkrKanoneEintritt,O04:tkrMauerEintritt,O09:tknDornenEintritt,O08:tknPfadEintritt,O11:tknBandEintritt,O07:tkoWaechterEintritt,O06:tkoRaetselEintritt,O05:tkoGrubeEintritt};
  function tkrStationBauen(ctx,X,id){
    if(id==="O01")return tkrO01Bauen(ctx,X);
    if(id==="O02")return tkrKanoneBauen(ctx,X);
    if(id==="O03"){ const w=X.st.O03.info.weg; return w==="bruecke"?tkrBrueckeBauen(ctx,X):(w==="tueren"?tkrTuerBauen(ctx,X):tkrSchlammBauen(ctx,X)); }
    if(id==="O09")return tknDornenBauen(ctx,X);
    if(id==="O08")return tknPfadBauen(ctx,X);
    if(id==="O11")return tknBandBauen(ctx,X);
    if(id==="O07")return tkoWaechterBauen(ctx,X);
    if(id==="O06")return tkoRaetselBauen(ctx,X);
    if(id==="O05")return tkoGrubeBauen(ctx,X);
    return tkrMauerBauen(ctx,X);
  }

  // ---- Wege zwischen den Stationen: Stuetzpunkte je Wegstueck, Versatz nach Rang, Ankunft genau zur gerechneten Zeit ----
  // Rang je Wegstueck: wer am weitesten westlich (kleineres x) bzw. noerdlich eintritt, geht auch weiter dort (die Wege kreuzen sich nicht)
  function tkrWegZu(ctx,X,s,E,rang,Eall){
    const K=TKI_KURS, B=X.B, a=B.l(), rec=X.rec, w=rec.wege[s], ids=ctx.ids, zid=s<ids.length?ids[s]:"ziel", von=w.von, bis=s<ids.length?X.st[zid].von:rec.zielzeit, mitte=(ctx.X.length-1)/2, o=(rang-mitte)*0.9;
    tkrSteh(B,Math.max(a.t,von));
    let pts;
    if(zid==="O09"||zid==="O08"||zid==="O11"||zid==="O07"||zid==="O06"||zid==="O05"){
      // Scheibe 4: auf der Wegmitte (gy 12) nach Osten; hinter der Mauer erst aus dem Mauerausgang nach Norden auf die Wegmitte
      const yl=K.gabel?12+(rang-mitte)*0.35:12;
      pts=zid==="O09"?[[a.gx+0.8,18.5+o*0.3],[102+o*0.15,13.6+o*0.3],E]:[[(a.gx+E[0])/2,yl],E];
    }
    else if(zid==="ziel"&&K.name==="lang"){ const rz=K.zielTor.gy+(rang-mitte)*0.85; pts=[[a.gx+(K.zielLinie-6-a.gx)*0.5,12+(rz-12)*0.6],[K.zielLinie-6,rz],[K.zielLinie,rz]]; }
    else if(s===0){
      // zwei Bahnen: wer vorn in der Schlange steht, laeuft weiter aussen (vom Arm weg) und biegt erst kurz vor seinem Platz ein, wer hinten steht, bleibt auf der Bahn
      const dir=E[1]<88?-1:1, grp=ctx.X.filter(q=>(Eall[q.i][1]<88?-1:1)===dir), front=grp.map(q=>Eall[q.i][0]).sort((a,b)=>b-a), k=front.indexOf(E[0]), yc=E[1]+dir*0.85*(grp.length-1-k);
      pts=[[K.startTor.gx+0.6,yc],[E[0]-2.4,yc],E];
    }
    else if(s===1){ pts=[[57+o*0.8,79],[(E[0]*0.5+57*0.5)+o*0.3,Math.min(E[1]+7,74)],[E[0],E[1]+3.4],E]; }
    else if(s===2){ pts=[[Math.max(a.gx+0.5,60+o*0.3),Math.min(a.gy,47)-1.5],[E[0]-5,E[1]],E];
      // linke Brueckenspalte: erst gerade vom Steg weg, sonst laeuft sie durch den Ausstieg der rechten Spalte
      if(Math.abs(a.gx-TKR.bruecke.spalten[0])<0.2&&Math.abs(a.gy-TKR.bruecke.yAus)<0.3)pts.unshift([a.gx,a.gy-1.3]); }
    else if(s===3){ pts=[[93.5+o*0.4,E[1]<30?36.5:35],[E[0],Math.max(E[1]+5,33)],E]; }
    else{ const rz=K.zielTor.gy+(rang-mitte)*0.85; pts=[[Math.min(106,a.gx+2.5),19+o*0.3],[K.zielLinie-6,rz],[K.zielLinie,rz]]; }
    X.wegBer=X.wegBer||[];
    if(w.szene){ tkrSzeneWeg(ctx,X,w.szene,pts,bis); return; }
    X.wegBer.push([B.l().t,bis]);
    tkrWeg(B,pts,bis);
  }
  // Stoeren und Streit (63-13): bis zum Treffpunkt gehen, dort stehen (das Bild spielt die gerechneten Schritte, 61-24), dann weiter. Der Treffpunkt liegt da, wo der
  // Erste bei gleichem Tempo zur Zeit der Szene waere; die anderen kommen an denselben Ort.
  function tkrSzeneWeg(ctx,X,sz,pts,bis){
    const B=X.B, a=B.l(), Z=ctx.w.szenen.find(q=>q.nr===sz.nr), voll=[[a.gx,a.gy]].concat(pts), P=tkiPfad(voll), s=P.L*Math.max(0,Math.min(1,(sz.tS-a.t)/Math.max(0.1,bis-a.t-sz.D)));
    if(!Z.M)Z.M=P.pos(s);
    const erst=Z.frames[0].figuren[X.id], letzt=Z.frames[Z.frames.length-1].figuren[X.id], p0=tkiDsWelt(Z.M,erst), p1=tkiDsWelt(Z.M,letzt);
    const davor=[], danach=[]; let acc=0;
    for(let i=1;i<voll.length;i++){ acc+=tkrL(voll[i-1],voll[i]); if(acc<s-1.2)davor.push(voll[i]); else if(acc>s+1.2)danach.push(voll[i]); }
    X.wegBer.push([a.t,sz.tS-0.05]);
    tkrWeg(B,davor.concat([p0]),sz.tS);
    B.l().m="s"; B.K.push({t:sz.tS+sz.D,gx:p1[0],gy:p1[1],z:B.l().z,m:"s"});
    X.wegBer.push([sz.tS+sz.D+0.05,bis]);
    tkrWeg(B,danach.length?danach:[pts[pts.length-1]],bis);
    X.szene={nr:sz.nr,t0:sz.tS,t1:sz.tS+sz.D};
  }

  // ---- Abstand halten auf den Wegen: wo zwei Laeufer einander naeher als 0,7 m kommen (ausser echte Hilfe), weicht EINER auf seinem Wegstueck seitlich aus (glatter Bogen um die Zeit des Zusammentreffens).
  // Es wird gesucht: Seite, Breite und Bogenform werden gegen die Spuren ALLER anderen geprueft (Abstand mindestens 0,85 m, Tempo hoechstens 6,6 m/s); gewaehlt wird die erste Moeglichkeit, die passt.
  function tkrTrennen(X,erlaubt){
    // Um eine Streit-Szene bleibt Platz: Unbeteiligte halten 1,8 m Abstand.
    const inSz=(i,t)=>!!X[i].szene&&t>=X[i].szene.t0-0.3&&t<=X[i].szene.t1+0.3, rad=(i,j,k)=>inSz(i,k*0.05)!==inSz(j,k*0.05)?1.8:0.7;
    const n=X.length, DT=0.05, bericht={behoben:0,offen:[]}, spuren=X.map(x=>({K:x.B.K})), Tmax=Math.max(...X.map(x=>x.B.l().t)), NT=Math.ceil(Tmax/DT)+2;
    const reihe=(i)=>{ const a=new Array(NT), sp=spuren[i]; for(let k=0;k<NT;k++){ const z=tkiLaeuferBei(sp,k*DT); a[k]=[z.gx,z.gy,z.wartet?1:0]; } return a; };
    const pos=spuren.map((s,i)=>reihe(i));
    const abst=(i,j,k)=>Math.hypot(pos[i][k][0]-pos[j][k][0],pos[i][k][1]-pos[j][k][1]);
    const egal=(i,j,k)=>(pos[i][k][2]&&pos[j][k][2])||erlaubt(i,j,k*DT);
    const aufgegeben=new Set();
    const erstes=()=>{ let best=null;
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        let k=0; while(k<NT){ if(abst(i,j,k)<rad(i,j,k)&&!egal(i,j,k)){ let k1=k, dm=abst(i,j,k); while(k1+1<NT&&(abst(i,j,k1+1)<rad(i,j,k1+1)&&!egal(i,j,k1+1)||(k1+1<NT-1&&k1+7<NT&&Array.from({length:6},(_,q)=>abst(i,j,k1+2+q)<rad(i,j,k1+2+q)&&!egal(i,j,k1+2+q)).some(Boolean))))k1++, dm=Math.min(dm,abst(i,j,k1));
          const key=i+"-"+j+"@"+Math.round(k*DT*2); if(!aufgegeben.has(key)&&(!best||k<best.k0))best={i,j,k0:k,k1,dm,key}; k=k1+1; } else k++; }
      }
      return best; };
    for(let it=0;it<400;it++){
      const c=erstes(); if(!c)break;
      const ts=c.k0*DT, te=c.k1*DT, tc=(ts+te)/2;
      let sieger=null;
      for(const cand of [c.j,c.i]){
        const r=(X[cand].wegBer||[]).find(q=>q[0]-1e-6<=tc&&tc<=q[1]+1e-6); if(!r)continue;
        const o=cand===c.i?c.j:c.i, ka=Math.max(0,Math.round(tc/DT)-1), kb=Math.min(NT-1,Math.round(tc/DT)+1);
        const pa=pos[cand][ka], pb=pos[cand][kb], po=pos[o][Math.round(tc/DT)], pc=pos[cand][Math.round(tc/DT)];
        let nx=-(pb[1]-pa[1]), ny=(pb[0]-pa[0]); if(Math.hypot(nx,ny)<1e-6){ nx=-(pc[1]-po[1]); ny=pc[0]-po[0]; } const nn=Math.hypot(nx,ny)||1; nx/=nn; ny/=nn;
        const sg0=((pc[0]-po[0])*nx+(pc[1]-po[1])*ny)>=0?1:-1;
        for(const sig of [0.9,1.4,2.0,0.6,0.45])for(const amp of [0.9,1.5,2.1,3.0,3.8])for(const sg of [sg0,-sg0]){
          const u0=Math.max(r[0],tc-3*sig), u1=Math.min(r[1],tc+3*sig); if(u1-u0<0.4)continue;
          const k0=Math.ceil(u0/DT), k1=Math.floor(u1/DT); let ok=true, clear=9, vmax=0, last=null; const neu=[];
          for(let k=k0;k<=k1;k++){ const t=k*DT, e=Math.exp(-Math.pow((t-tc)/sig,2))*tkiGl(u0,u0+0.5,t)*tkiGl(u1,u1-0.5,t), q=[pos[cand][k][0]+sg*nx*amp*e,pos[cand][k][1]+sg*ny*amp*e];
            if(last){ vmax=Math.max(vmax,Math.hypot(q[0]-last[0],q[1]-last[1])/DT); } last=q; neu.push(q);
            for(let j=0;j<n;j++){ if(j===cand||egal(cand,j,k))continue; const d=Math.hypot(q[0]-pos[j][k][0],q[1]-pos[j][k][1]); if(d<clear)clear=d; } }
          const vorher=[]; for(let k=k0+1;k<=k1;k++)vorher.push(Math.hypot(pos[cand][k][0]-pos[cand][k-1][0],pos[cand][k][1]-pos[cand][k-1][1])/DT);
          if(vmax>Math.max(6.6,Math.max(...vorher)+0.3))ok=false;
          if(!ok)continue;
          if(!sieger||clear>sieger.clear+1e-9){ sieger={cand,u0,u1,k0,k1,neu,clear,z:null}; if(clear>=0.95)break; }
        }
        if(sieger&&sieger.clear>=0.85)break;
      }
      if(!sieger||sieger.clear<c.dm+0.02){ aufgegeben.add(c.key); bericht.offen.push({a:c.i,b:c.j,ts:+ts.toFixed(2),te:+te.toFixed(2),d:+c.dm.toFixed(2)}); continue; }
      const sp=spuren[sieger.cand], K=sp.K, vorn=K.filter(q=>q.t<=sieger.k0*DT-1e-9), hinten=K.filter(q=>q.t>=sieger.k1*DT+1e-9), neu=[];
      for(let k=sieger.k0;k<=sieger.k1;k+=2){ const q=sieger.neu[k-sieger.k0], z=tkiLaeuferBei(sp,k*DT); neu.push({t:k*DT,gx:q[0],gy:q[1],z:z.z,m:"l"}); }
      if(vorn.length)vorn[vorn.length-1].m="l";
      K.length=0; for(const q of vorn.concat(neu,hinten))K.push(q);
      pos[sieger.cand]=reihe(sieger.cand); bericht.behoben++;
    }
    return bericht;
  }

  function tkrRechnungAuslaufen(B,tZiel,rz){
    tkrWeg(B,[[TKI_KURS.zielLinie+TKR.ziel.auslaufM,rz]],tZiel+TKR.ziel.auslaufS,"l");
  }

  // ---- Der ganze Plan ----
  function tkrEingabe(opt){
    if(opt&&opt.laeufer)return opt.laeufer;
    const liste=tkiLaeuferListe(), out=[];
    liste.forEach((lf,i)=>{ const p=tkPoolSpielerVon({n:lf.n}); out.push(tkPoolLaeufer(p,{id:"L"+i,team:"T"+(i>>1),slot:(i&1)+1})); });
    return out;
  }
  function tkiRechnungPlanBauen(opt){
    opt=opt||{};
    const kursName=opt.kurs==="kurz"?"kurz":"lang";
    tkiKursWaehlen(kursName);
    const K=TKI_KURS, saat=Number.isFinite(opt.saat)?(opt.saat|0):7;
    const erg=opt.erg||tkPoolRennen({laeufer:tkrEingabe(opt),teams:["T0","T1","T2","T3"],k:2,saat,kurs:kursName==="lang"?"lang":undefined});
    if(!erg.ok)throw new Error("Takeshi-Rechnung: "+(erg.probleme||[]).join("; "));
    // EINE Welle: Laeufer in Team-, dann Slot-Reihenfolge; je Team eine Startbox (hoechstens vier Teams, zwei je Welle -> versetzt).
    const w=erg.wellen[opt.welle||0];
    const ids=w.laeufer.slice().sort((a,b)=>w.teams.indexOf(erg.laeufer[a].team)-w.teams.indexOf(erg.laeufer[b].team)||erg.laeufer[a].slot-erg.laeufer[b].slot);
    const X=[], inBox={};
    for(let i=0;i<ids.length;i++){
      const id=ids[i], rec=erg.laeufer[id], st={}; rec.stationen.forEach(s=>{ st[s.id]=s; });
      const box=w.teams.indexOf(rec.team), q=(inBox[box]=(inBox[box]||0)+1)-1, pb=q%2?0.8:-0.8;
      const p=K.pens[box%K.pens.length], B=tkiBahnNeu(p[0]+pb,p[1]+pb,0); B.fehler=[]; B.marken={};
      X.push({i,id,rec,st,B,q3:0,sch3:null,sch4:null});
    }
    const ctx={erg,w,X,O01:{N:[],S:[]},ids:erg.kurs};
    if(erg.kurs.includes("O09"))tknVorrechnen(ctx,X);
    // Tueren: wer nacheinander durch dieselbe Tuer geht, geht versetzt (links, Mitte, rechts), damit sich Schnelle und Langsame im Durchgang nicht ueberlagern
    for(let d=0;d<3;d++){ const L=[]; for(const x of X){ const I=x.st.O03.info; if(I.weg==="tueren")I.versuche.forEach((v,j)=>{ if(v.tuer===d&&v.art!=="wand")L.push({x,j,t:v.t}); }); }
      L.sort((a,b)=>a.t-b.t).forEach((o,k)=>{ (o.x.tuerOff=o.x.tuerOff||{})[o.j]=[0,0.8,-0.8][k%3]; }); }
    // ---- Vorrechnung: was nur aus dem Zusammenspiel der Laeufer folgt ----
    for(const x of X.slice().sort((a,b)=>a.st.O01.von-b.st.O01.von||a.i-b.i))ctx.O01[x.st.O01.info.lane].push(x);
    const byId=Object.fromEntries(X.map(x=>[x.id,x]));
    // Bruecke: Seil kappen (Akteur steht am Nordende, Opfer in der anderen Spalte)
    for(const e of w.ereignisse)if(e.art==="seil_gekappt"){ const c=byId[e.akteur], v=byId[e.ziel]; if(c&&v)c.st.O03.info.kappt={tK:e.t,dx:v.st.O03.info.spalte>c.st.O03.info.spalte?1:-1}; }
    // Plaetze in Schlangen (je Zeitraum frei): Bruecke, Tueren (Leseplatz), Schlamm (Bahn), Mauer (je Bahn)
    const belegt={tueren:[],schlamm:[]};
    for(const x of X.slice().sort((a,b)=>a.st.O03.von-b.st.O03.von||a.i-b.i)){
      const S=x.st.O03, I=S.info;
      if(I.weg==="tueren")x.q3=tkrPlatz(belegt.tueren,S.von,I.versuche[0].t,8);
      else if(I.weg==="schlamm")x.q3=tkrPlatz(belegt.schlamm,S.von,S.bis,8);
    }
    // Schlangen: Bruecke je Spalte (Basis 1: ein Platz hinter dem Einstieg), Mauer je Bahn (Paare belegen zwei Plaetze); jeder zaehlt, wer vor ihm kam und noch nicht gestartet ist
    {
      const bl=[[],[]];
      for(const x of X.slice().sort((a,b)=>a.st.O03.von-b.st.O03.von||a.i-b.i)){
        const S=x.st.O03, I=S.info; if(I.weg!=="bruecke")continue; const l=bl[I.spalte], vor=l.filter(q=>q.start>S.von+1e-9);
        if(I.start-S.von>=1.0){
          // rueckt die Schlange gerade erst auf (jemand ist kurz vor meiner Ankunft gestartet), halte ich einen Platz mehr Abstand und rueck eine halbe Sekunde spaeter nach
          const eng=l.some(q=>q.start>S.von-0.8&&q.start<=S.von+1e-9), st=vor.map(q=>q.start);
          if(eng)st.push(S.von+0.6);
          x.sch3={k0:1+st.length,steps:st.sort((a,b)=>a-b)};
        } else x.sch3={k0:0,steps:[]};
        l.push({x,start:I.start});
      }
      const ml={}, items=[];
      for(const x of X){ const S=x.st.O04, I=S.info; if(I.kick)continue;
        if(I.art==="leiter"){ if(I.rolle==="helfer")continue; const h=byId[I.partner], key="b"+I.bahn; items.push({key,xs:[x,h],von:Math.min(S.von,h.st.O04.von),rel:tkrMauerPlatzZeit(x),units:2}); }
        else items.push({key:I.art==="seil"?"seil":"b"+I.bahn,xs:[x],von:S.von,rel:tkrMauerPlatzZeit(x),units:1}); }
      items.sort((a,b)=>a.von-b.von);
      for(const it of items){ const l=ml[it.key]||(ml[it.key]=[]);
        for(const x of it.xs){ const von=x.st.O04.von, vor=l.filter(q=>q.rel>von+1e-9);
          x.sch4={u0:vor.reduce((m,q)=>m+q.units,0),steps:vor.slice().sort((a,b)=>a.rel-b.rel).map(q=>({t:q.rel,du:q.units}))}; }
        l.push(it); }
    }
    // ---- Spuren: Start, Wege und Stationen der Reihe nach ----
    const spurAnfang=(x)=>{ tkrSteh(x.B,x.rec.wege[0].von,1,0); };
    X.forEach(spurAnfang);
    for(let s=0;s<ctx.ids.length;s++){
      const id=ctx.ids[s];
      const E=X.map(x=>TKR_EINTRITT[id](ctx,x));
      // Rang fuer den Versatz auf dem Weg: nach Eintrittskoordinate (West/Nord zuerst)
      const key=(x)=>s===0?E[x.i][1]*1000+E[x.i][0]:E[x.i][0]*1000+E[x.i][1];
      const rang=X.slice().sort((a,b)=>key(a)-key(b)).map(x=>x.i);
      for(const x of X){
        tkrWegZu(ctx,x,s,E[x.i],rang.indexOf(x.i),E);
        const B=x.B; B.marken[id+".von"]={t:B.l().t,gx:B.l().gx,gy:B.l().gy}; tkrAnkunft(B,x.st[id].von,x.id+" "+id+" von");
        tkrStationBauen(ctx,x,id);
        B.marken[id+".bis"]={t:B.l().t,gx:B.l().gx,gy:B.l().gy}; tkrAnkunft(B,x.st[id].bis,x.id+" "+id+" bis");
      }
    }
    // ---- letzter Weg: ins Ziel (Kreuzung der Linie zur gerechneten Zielzeit), danach Auslauf ----
    {
      const E=X.map(()=>null), rang=X.slice().sort((a,b)=>a.B.l().gy*1000+a.B.l().gx-(b.B.l().gy*1000+b.B.l().gx)).map(x=>x.i);
      for(const x of X){
        tkrWegZu(ctx,x,ctx.ids.length,E[x.i],rang.indexOf(x.i));
        x.B.marken.ziel={t:x.B.l().t,gx:x.B.l().gx,gy:x.B.l().gy}; tkrAnkunft(x.B,x.rec.zielzeit,x.id+" Ziel");
        tkrRechnungAuslaufen(x.B,x.rec.zielzeit,x.B.l().gy);
      }
    }
    return tkrPlanAbschluss(ctx,X,erg,saat,opt);
  }

  // ---- Abschluss: Spuren fertigstellen, Ereignisse, Szene (Listen fuer die Zeichnung), Regie ----
  function tkrPlanAbschluss(ctx,X,erg,saat,opt){
    const K=TKI_KURS, erlaubtVon=tkrErlaubt(X);
    const trennung=opt&&opt.ohneTrennen?{durchlaeufe:0,behoben:0,offen:[]}:tkrTrennen(X,(i,j,t)=>erlaubtVon.some(q=>((q[0]===i&&q[1]===j)||(q[0]===j&&q[1]===i))&&t>=q[2]&&t<=q[3]));
    const spuren=X.map(x=>({K:x.B.K}));
    for(const sp of spuren){                                       // kumulierter Weg (Schrittphase) und Blickrichtung je Strecke (wie tkiPlanBauen)
      let s=0, dx=1, dy=0; const P=sp.K;
      for(let i=0;i<P.length;i++){
        P[i].s=s;
        if(i<P.length-1){
          const a=P[i], b=P[i+1], ex=b.gx-a.gx, ey=b.gy-a.gy, l=Math.hypot(ex,ey);
          if(a.bx!=null&&(a.m==="s"||a.m==="b"||a.m==="w"||a.m==="k"||a.m==="a"||a.m==="f")){ dx=a.bx; dy=a.by; }
          else if((a.m==="l"||a.m==="k")&&l>0.05){ dx=ex/l; dy=ey/l; }
          a.dx=dx; a.dy=dy;
          if(a.m==="l"||a.m==="k")s+=Math.hypot(l,(b.z-a.z)*0.6);
        }else{ P[i].dx=dx; P[i].dy=dy; }
      }
    }
    const zeiten=X.map(x=>x.rec.zielzeit), tReiss=Math.min(...zeiten), reisser=zeiten.indexOf(tReiss);
    const L=Math.ceil(Math.max(...zeiten)+TKR.ziel.auslaufS+1.5);
    const plan={quelle:"rechnung",kurs:TKI_KURS.name,saat,erg,welle:ctx.w,ids:X.map(x=>x.id),spuren,extra:{erlaubt:[]},tReiss,reisser,L,roll:null,who:null,ereignisse:[],szene:null,kamera:null};
    plan.ereignisse=tkrEreignisse(plan,X);
    plan.streit=(ctx.w.szenen||[]).filter(z=>z.M).map(z=>({...z,idx:z.teil.map(id=>X.findIndex(x=>x.id===id))}));
    plan.szene=tkrSzene(plan,X);
    plan.extra.erlaubt=erlaubtVon; plan.trennung=trennung;
    plan.kamera=tkrKameraBauen(plan);
    const fenster=X.map(x=>{ const o={}; for(const id of erg.kurs){ const s=x.st[id], mv=x.B.marken[id+".von"], mb=x.B.marken[id+".bis"]; o[id]={von:s.von,bis:s.bis,spurVon:mv.t,spurBis:mb.t,ort:{von:[mv.gx,mv.gy],bis:[mb.gx,mb.gy]}}; } return o; });
    plan.rechnung={fassung:erg.fassung,saat,zielzeiten:zeiten.slice(),plaetze:X.map(x=>x.rec.platz),fenster,fehler:[].concat(...X.map(x=>x.B.fehler.map(f=>Object.assign({i:x.i},f)))),
      ziel:X.map(x=>x.B.marken.ziel.t),nichtGezeigt:plan.ereignisse.filter(e=>!e.zeigen).map(e=>e.id)};
    return plan;
  }
  // echte Hilfe (Raeuberleiter): Helfer und Kletterer duerfen einander nahe sein, von der Bereitschaft bis zur Landung
  function tkrErlaubt(X){
    const out=[];
    for(let i=0;i<X.length;i++)for(let j=i+1;j<X.length;j++){ const a=X[i].szene, b=X[j].szene; if(a&&b&&a.nr===b.nr)out.push([i,j,a.t0-1.2,a.t1+1.2]); }
    for(const x of X){ const S=x.st.O04, I=S.info; if(I.art==="leiter"&&I.rolle==="kletterer"){ const h=X.findIndex(y=>y.id===I.partner); out.push([h,x.i,I.bereit-0.8,S.bis+1.0]); } }
    return out;
  }
  // Ereignisse der Rechnung als Zeilen fuer Regie, Einblender und Waechter: wer = Akteur (Laeufer-Index oder null), ziel = Betroffener; Rahmenpunkte [gx,gy,h], die mit ins Bild muessen
  const TKR_ARTEN=Object.freeze({gefegt:"O01",schubs:"O01",tuer_echt:"O03",tuer_pappe:"O03",tuer_wand:"O03",bruecke_sturz:"O03",seil_gekappt:"O03",einschlag:"O02",ausgewichen:"O02",deckung:"O02",streifschuss:"O02",leiter_umgestossen:"O04",raeuberleiter:"O04",seil:"O04",dornen_durch:"O09",platte_falsch:"O08",band_zurueck:"O11",tor_falsch:"O06",zufluestern:"O06",bluff:"O07",hieb:"O07"});
  function tkrEreignisse(plan,X){
    const erg=plan.erg, K=TKI_KURS, idx=(id)=>{ const k=X.findIndex(x=>x.id===id); return k>=0?k:null; }, pos=(i,t)=>tkiLaeuferBei(plan.spuren[i],t), out=[];
    const schuesse=plan.welle.kanone||[];
    let n=0;
    for(const e of plan.welle.ereignisse){
      if(!TKR_ARTEN[e.art])continue;
      if(e.art==="bruecke_sturz"&&e.akteur==="seil")continue;      // dasselbe Ereignis wie seil_gekappt
      const a=idx(e.akteur), z=idx(e.ziel), t=e.t, rahmen=[];
      if(e.art==="seil"&&z==null){ /* Akteur klettert am Seil: einzeln */ }
      const wer=(e.art==="seil")?a:a, ziel=(e.art==="seil")?null:z;
      const ref=ziel!=null?ziel:wer;
      if(ref==null)continue;
      const zr=pos(ref,t);
      if(e.art==="gefegt"){ const sp=tkiFegSpitze(zr.gx,zr.gy,t); rahmen.push([sp.gx,sp.gy,1.2],[TKI_FEG.nabe[0],TKI_FEG.nabe[1],2.4]); }
      if(e.art==="einschlag"||e.art==="ausgewichen"||e.art==="streifschuss"||e.art==="deckung"){
        const s=schuesse.find(q=>Math.abs(q.t-t)<0.002||(e.art==="deckung"&&Math.abs(q.t-t)<0.2)); if(s)rahmen.push([s.aufschlag[0],s.aufschlag[1],0.2]);
      }
      if(e.art==="tuer_echt"||e.art==="tuer_pappe"||e.art==="tuer_wand"){
        const I=X[ziel].st.O03.info, v=I.versuche.find(q=>Math.abs(q.t-t)<0.002); if(v)rahmen.push([K.gabel.tueren.x[v.tuer],K.gabel.tueren.gy,1.6]);
      }
      if(e.art==="seil_gekappt")rahmen.push([44.5,51.7,1.0]);
      if(tkrNeueArt(e.art))rahmen.push(...tkrRahmenNeu(e,zr));
      out.push({id:"e"+(n++),art:e.art,station:TKR_ARTEN[e.art],t:t,tK:t,t0:t-1.0,t1:t+1.4,wer,ziel,akteur:e.akteur,abstand_m:e.abstand_m!=null?e.abstand_m:null,soz:e.soz||null,gx:zr.gx,gy:zr.gy,rahmen,zeigen:false});
    }
    const r=plan.reisser, zr=pos(r,plan.tReiss);
    out.push({id:"e"+(n++),art:"ziel",station:null,t:plan.tReiss,tK:plan.tReiss,t0:plan.tReiss-1.0,t1:plan.tReiss+1.8,wer:r,ziel:null,akteur:plan.ids[r],welleNr:erg.wellen.indexOf(plan.welle)+1,wellen:erg.wellen.length,foto:(plan.welle.fotofinish||[]).some(f=>f[0]===plan.ids[r]||f[1]===plan.ids[r]),abstand_m:null,gx:K.zielLinie,gy:zr.gy,rahmen:[[K.zielLinie,K.zielTor.gy,1.8]],zeigen:false});
    out.sort((a,b)=>a.tK-b.tK);
    out.forEach((e,i)=>{ e.id="e"+i; });
    return out;
  }
  function tkrSzene(plan,X){
    const erg=plan.erg, K=TKI_KURS, G=K.gabel, idx=(id)=>{ const k=X.findIndex(x=>x.id===id); return k>=0?k:null; }, pos=(i,t)=>tkiLaeuferBei(plan.spuren[i],t);
    const S={feg:[],schubs:[],faelle:[],seil:{pfosten:[44.5,51.7],gx:43,gy:52.3,tKappt:null,D:null,E:null},tueren:{echt:[],pappe:[],wand:[]},rollen:null,kanone:{schuesse:[],plattform:K.kanone.pos},schlamm:{lanen:[],steckt:[]},leitern:[],landungen:[],seilMauer:[]};
    for(const e of plan.ereignisse){
      if(e.art==="gefegt")S.feg.push({t:e.tK,wer:e.ziel,gx:e.gx,gy:e.gy});
      else if(e.art==="schubs"){ const a=pos(e.wer,e.tK), b=pos(e.ziel,e.tK); S.schubs.push({t:e.tK,wer:e.wer,ziel:e.ziel,gx:(a.gx+b.gx)/2,gy:(a.gy+b.gy)/2}); }
      else if(e.art==="seil_gekappt"){ const v=pos(e.ziel,e.tK); S.seil.tKappt=e.tK; S.seil.D=e.wer; S.seil.E=e.ziel; S.seil.gy=v.gy; }
      else if(e.art==="tuer_echt"||e.art==="tuer_pappe"||e.art==="tuer_wand"){
        const I=X[e.ziel].st.O03.info, v=I.versuche.find(q=>Math.abs(q.t-e.tK)<0.002), k=e.art.slice(5);
        if(v)S.tueren[k].push({t:e.tK,wer:e.ziel,x:G.tueren.x[v.tuer]});
      }
    }
    for(const x of X){
      const I=x.st.O03.info;
      if(I.weg==="bruecke")for(const a of I.versuche)if(a.tFall!=null){ const p=tkrBrPos(I,I.v*(a.tFall-a.t0)); S.faelle.push({t:a.tFall,wer:x.i,gx:TKR.bruecke.spalten[I.spalte],gy:p[1],art:a.art}); }
      if(I.weg==="schlamm")S.schlamm.lanen.push({x:TKR.schlamm.lanen[x.q3],wer:x.i,t0:x.st.O03.von,t1:x.st.O03.bis});
    }
    S.rollen=plan.welle.tueren?plan.welle.tueren.slice():null;
    for(const s of (plan.welle.kanone||[]))S.kanone.schuesse.push({ziel:idx(s.ziel),tImpact:s.t,tFeuer:s.tLock,tRast:s.tLock,tRing0:s.tRing0,aufschlag:s.aufschlag,typ:s.treffer?"treffer":"ausweichen"});
    // Leitern: ein Eintrag je Paar (Kletterer R, Helfer H); Landungen (Staub) aller, die die Mauer verlassen
    for(const x of X){
      const S4=x.st.O04, I=S4.info, M=TKR.mauer;
      if(I.art==="leiter"&&I.rolle==="kletterer"){
        const Z=tkrLeiterZeiten(I), h=idx(I.partner), lx=M.lx[I.bahn];
        S.leitern.push({h,k:x.i,lx,t1:Z.t1+0.18*Z.Dc-0.1,t2:Z.t1+0.4*Z.Dc-0.4,t3:Z.t1+0.4*Z.Dc,tAbK:S4.bis-0.8,tAbH:S4.bis-0.8,umgestossen:!!I.umgestossen,tKick:I.tKick});
      }
      const lx=I.art==="seil"?M.seil:M.lx[I.bahn];
      S.landungen.push({gx:lx,gy:TKI_KURS.mauer.gy-1.9,t:S4.bis});
    }
    if(erg.kurs.includes("O09"))S.neu=tkrSzeneNeu(plan,X);
    return S;
  }

  // ---- Regie: Szenen aus den Ereignissen (jede gerechnete Aktion mit Akteur und Ziel zusammen im Bild, mindestens 2 s) ----
  const TKR_T_LISTE=Object.freeze([64,56,48,44,40,36,32,28,24,20]);
  function tkrRahmen(P,Tmax,Wd,Hd){
    const U=P.map(q=>tkiIsoU(q[0],q[1])), V=P.map(q=>tkiIsoV(q[0],q[1])-(q[2]||0)*TKI_HM);
    const u0=Math.min(...U), u1=Math.max(...U), v0=Math.min(...V), v1=Math.max(...V);
    for(const T of TKR_T_LISTE){
      if(T>Tmax)continue;
      if((u1-u0)*T>Wd-170||(v1-v0)*T>Hd-150)continue;
      const cu=(u0+u1)/2, cv=(v0+v1)/2-((Hd+65)/2-0.58*Hd)/T;
      return [cu+2*cv,2*cv-cu,T,0];
    }
    return null;
  }
  function tkrKameraBauen(plan){
    const K=TKI_KURS, Wd=1240, Hd=470, pos=(i,t)=>tkiLaeuferBei(plan.spuren[i],t);
    const punkte=(e)=>{ const P=[]; for(const i of [e.wer,e.ziel])if(i!=null){ const z=pos(i,e.tK); P.push([z.gx,z.gy,Math.max(0,z.z)],[z.gx,z.gy,Math.max(0,z.z)+1.9]); } for(const q of e.rahmen)P.push(q); return P; };
    const szenen=[];
    for(const e of plan.ereignisse){
      const P=punkte(e), v=szenen[szenen.length-1], s0=e.tK-1.0, s1=e.tK+(e.art==="ziel"?1.8:1.4);
      if(v&&s0<v.t1+0.6){
        // zusammen im Bild, solange es gross genug bleibt (Massstab mindestens 36); sonst schneidet die Regie zum naechsten Ereignis, wenn das vorige seine zwei Sekunden hatte
        const Q=v.P.concat(P), f=tkrRahmen(Q,56,Wd,Hd), spaetestes=Math.max(...v.evs.map(q=>q.tK));
        if(f&&(f[2]>=36||s0<spaetestes+1.0)){ v.P=Q; v.t1=Math.max(v.t1,s1); v.cam=f; v.evs.push(e); e.zeigen=true; for(const q of v.evs)q.zeigen=true; continue; }
        if(s0>=spaetestes+1.0){ v.t1=Math.min(v.t1,s0); }
        else continue;
      }
      const f=tkrRahmen(P,64,Wd,Hd);
      if(!f)continue;
      szenen.push({t0:s0,t1:s1,P,cam:f,evs:[e]}); e.zeigen=true;
    }
    const weit={feg:[38.5,88.2,46,1.0],gab:[59.6,58.5,36,0.3],kan:[75,43,40,0.8],mau:[96,26.5,46,0.9],zie:[K.zielLinie-2,12.5,40,0.8]};
    if(K.name==="lang"){ weit.dor=[116,13,40,0.8]; weit.leu=[136,12.5,40,0.4]; weit.ban=[156,12.5,40,0.8]; weit.wae=[173,12,40,0.8]; weit.rae=[192,12,40,0.8]; weit.gru=[213,12.5,38,0.8]; }
    const weitBei=(t)=>{ const n=plan.spuren.length; let cx=0, cy=0; for(let i=0;i<n;i++){ const z=pos(i,t); cx+=z.gx/n; cy+=z.gy/n; }
      let b=null, bd=1e9; for(const k in weit){ const w=weit[k], d=Math.hypot(w[0]-cx,w[1]-cy); if(d<bd){ bd=d; b=w; } } return b; };
    const k=[[0,11.5,88,44,0.8]], push=(t,c)=>{ if(t<=k[k.length-1][0]+0.05)t=k[k.length-1][0]+0.05; k.push([t,c[0],c[1],c[2],c[3]]); };
    push(3.0,[12.5,88,44,0.8]);
    for(const s of szenen){
      const prev=k[k.length-1][0], gap=s.t0-prev;
      const vorn=plan.fuehrer&&gap>1.6?plan.fuehrer(prev+0.6):null;
      if(vorn!=null){
        // Live-Rennen: nach dem Ereignis kurz auf den Fuehrenden
        const bis=Math.min(s.t0-0.5,prev+(gap>5?3.6:2.4)), blick=(t)=>{ const z=pos(vorn,t); return [z.gx,z.gy,44,Math.max(0,z.z)]; };
        push(prev+0.6,blick(prev+0.6)); if(bis>prev+1.1)push(bis,blick(bis));
      }
      else if(gap>2.6){ const w=weitBei(prev+gap*(gap>5.2?0.33:0.5)); push(prev+gap*(gap>5.2?0.33:0.5),w); if(gap>5.2){ const w2=weitBei(prev+gap*0.67); push(prev+gap*0.67,w2); } }
      push(s.t0,s.cam); push(s.t1,s.cam);
    }
    push(plan.L,[K.zielLinie-0.5,K.zielTor.gy,52,0.8]);
    return k;
  }

  // ---- Pruefung (fuer den Waechter und die Sonde): Fenster, Naehe, Tempo, Regie ----
  function tkrPlanPruefen(plan){
    const Wd=1240, Hd=470, pos=(i,t)=>tkiLaeuferBei(plan.spuren[i],t), out={fenster:[],naehe:[],regie:[],treffer:[]};
    plan.rechnung.fenster.forEach((F,i)=>{ for(const id in F){ const f=F[id], zv=pos(i,f.von), zb=pos(i,f.bis); out.fenster.push({i,id,dVon:+Math.abs(f.spurVon-f.von).toFixed(3),dBis:+Math.abs(f.spurBis-f.bis).toFixed(3),ortVon:+Math.hypot(zv.gx-f.ort.von[0],zv.gy-f.ort.von[1]).toFixed(2),ortBis:+Math.hypot(zb.gx-f.ort.bis[0],zb.gy-f.ort.bis[1]).toFixed(2)}); } });
    for(const e of plan.ereignisse){
      if(e.wer!=null&&e.ziel!=null){ const a=pos(e.wer,e.tK), b=pos(e.ziel,e.tK), d=Math.hypot(a.gx-b.gx,a.gy-b.gy), eng=e.art==="schubs"||e.art==="leiter_umgestossen"||e.art==="raeuberleiter"; out.naehe.push({id:e.id,art:e.art,t:e.tK,d:+d.toFixed(2),max:eng?1.4:2.0,ok:d<=(eng?1.4:2.0)+1e-9}); }
      if(e.art==="gefegt"){ const z=pos(e.ziel,e.tK), ar=tkiFegAbstand(z.gx,z.gy,e.tK), sp=tkiFegSpitze(z.gx,z.gy,e.tK); out.treffer.push({id:e.id,art:e.art,arm:+ar.toFixed(2),spitze:+sp.d.toFixed(2),max:TKI_FEG.reich+0.05,ok:ar<=TKI_FEG.reich+0.05}); }
      if(e.art==="einschlag"){ const z=pos(e.ziel,e.tK), s=plan.szene.kanone.schuesse.find(q=>Math.abs(q.tImpact-e.tK)<0.002), d=s?Math.hypot(z.gx-s.aufschlag[0],z.gy-s.aufschlag[1]):99; out.treffer.push({id:e.id,art:e.art,d:+d.toFixed(2),max:1.2,ok:d<=1.2}); }
      if(e.art==="ausgewichen"){ const z=pos(e.ziel,e.tK), s=plan.szene.kanone.schuesse.find(q=>Math.abs(q.tImpact-e.tK)<0.002), d=s?Math.hypot(z.gx-s.aufschlag[0],z.gy-s.aufschlag[1]):0; out.treffer.push({id:e.id,art:e.art,d:+d.toFixed(2),min:1.2,ok:d>=1.2}); }
      const kam=tkiKameraBei(e.tK,plan), ok=[e.wer,e.ziel].every(i=>{ if(i==null)return true; const z=pos(i,e.tK); return [[z.gx,z.gy,Math.max(0,z.z)],[z.gx,z.gy,Math.max(0,z.z)+1.9]].every(q=>{ const b=tkiAufLeinwand(kam,q[0],q[1],q[2],Wd,Hd); return b[0]>=70&&b[0]<=Wd-70&&b[1]>=95&&b[1]<=Hd-30; }); });
      out.regie.push({id:e.id,art:e.art,t:e.tK,zeigen:e.zeigen,imBild:ok});
    }
    return out;
  }
  function tkrPlanAuszug(plan){
    const p=tkiPlanPruefen(plan,0.1), q=tkrPlanPruefen(plan), R=plan.rechnung;
    return {quelle:"rechnung",saat:plan.saat,schleife:plan.L,tReiss:plan.tReiss,reisser:plan.reisser,zielzeiten:R.zielzeiten.map(v=>+v.toFixed(2)),plaetze:R.plaetze,fehler:R.fehler.slice(0,20),nichtGezeigt:R.nichtGezeigt,
      ereignisse:plan.ereignisse.map(e=>({id:e.id,art:e.art,t:+e.tK.toFixed(2),wer:e.wer,ziel:e.ziel,zeigen:e.zeigen})),kontakte:p.kontakte.slice(0,40),tempo:p.tempo.slice(0,30),
      naehe:q.naehe.filter(x=>!x.ok),treffer:q.treffer,regie:q.regie.filter(x=>x.zeigen&&!x.imBild),kamera:plan.kamera.map(a=>a.map(v=>+v.toFixed(1))),enden:plan.spuren.map(sp=>+sp.K[sp.K.length-1].t.toFixed(1)),
      gabel:plan.spuren.map((sp,i)=>{ const S=plan.erg.laeufer[plan.ids[i]].stationen.find(q=>q.id==="O03"); return {i,von:+S.von.toFixed(2),bis:+S.bis.toFixed(2),weg:S.weg}; })};
  }
  // Einblender-Text je Ereignis (Titel, Zeile je nach Zeit, Hindernis fuer das Familien-Etikett)
  // Sozial-Baustein: steht zwischen Akteur und Ziel eine Freundschaft oder Rivalitaet (e.soz, 63-11), nennt die Zeile den Grund ("A hilft Freund B").
  function tkrEinblenderText(e,t,nm){
    const aus=tkrEinblenderTextBasis(e,t,nm), art=e.soz?TK_SOZIAL_ART[e.art]:null;
    if(!aus||!art||e.wer==null||e.ziel==null)return aus;
    return {...aus,zeile:sozGrund(art.absicht,nm(e.wer),nm(e.ziel),e.soz),farbe:SOZ.farbe[sozStufe(e.soz).art],ex:sozGruppe(e.soz)};
  }
  function tkrEinblenderTextBasis(e,t,nm){
    const A=e.wer!=null?nm(e.wer):"", Z=e.ziel!=null?nm(e.ziel):"", vor=t<e.tK;
    switch(e.art){
      case "gefegt": return {titel:"Fegearm",zeile:vor?Z+" rennt in den Takt":Z+" wird gefegt: −12 Nerven",hid:"O01"};
      case "schubs": return {titel:"Fegearm",zeile:vor?A+" schubst "+Z+" in den Takt":Z+" wird in den Arm gestoßen",hid:"O01"};
      case "tuer_echt": return {titel:"Gabelung · Türenwand",zeile:Z+" nimmt die echte Tür",hid:"O03"};
      case "tuer_pappe": return {titel:"Gabelung · Türenwand",zeile:Z+" bricht durch die Pappe",hid:"O03"};
      case "tuer_wand": return {titel:"Gabelung · Türenwand",zeile:Z+" rennt in die Wand",hid:"O03"};
      case "bruecke_sturz": return {titel:"Gabelung · Brücke",zeile:Z+" fällt ins Wasser und beginnt von vorn",hid:"O03",ex:"kein Ausscheiden"};
      case "seil_gekappt": return {titel:"Gabelung · Halteseil",zeile:vor?A+" kappt das Seil hinter "+Z:Z+" fällt und beginnt von vorn",hid:"O03"};
      case "einschlag": return {titel:"Kanone",zeile:vor?"Der Ring rastet auf "+Z+" ein":"Einschlag bei "+Z+": −15 Nerven",hid:"O02"};
      case "ausgewichen": return {titel:"Kanone",zeile:vor?"Der Ring rastet auf "+Z+" ein":Z+" weicht aus",hid:"O02"};
      case "streifschuss": return {titel:"Kanone",zeile:Z+" wird gestreift: −5 Nerven",hid:"O02"};
      case "deckung": return {titel:"Kanone",zeile:A+" duckt sich hinter "+Z,hid:"O02"};
      case "leiter_umgestossen": return {titel:"Mauer · Leiter",zeile:A+" stößt die Leiter von "+Z+" um (Gelb)",hid:"O04"};
      case "raeuberleiter": return {titel:"Räuberleiter",zeile:vor?A+" hebt "+Z+" hoch":Z+" klettert über "+A,hid:"O04",ex:"Helferpunkt"};
      case "seil": return {titel:"Mauer · Seil",zeile:A+" klettert am Seil",hid:"O04"};
      case "dornen_durch": case "platte_falsch": case "band_zurueck": return tkrEinblenderTextNeu(e,t,Z,vor);
      case "tor_falsch": case "zufluestern": case "bluff": case "hieb": return tkoEinblenderText(e,t,A,Z,vor);
      case "ziel": return {titel:"Zielband gerissen",zeile:A+(e.wellen>1?" ist als Erster der Welle "+e.welleNr+" im Ziel":" ist als Erster im Ziel"),hid:null,farbe:"#f2f2ee",ex:e.foto?"Fotofinish":""};
    }
    return null;
  }
  // </hash-aus>
