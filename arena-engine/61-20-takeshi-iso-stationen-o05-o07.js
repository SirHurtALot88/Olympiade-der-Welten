  // <hash-aus> TAKESHI ISO-STATIONEN O07 O06 O05 (Iso-Bau Scheibe 5, 19.12.): Torwaechter, Raetseltor, Schlammgrube im langen Kurs; reine Anzeige und Planer, kein rr(), nichts an Spieler- oder Laeuferobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: TORWAECHTER, RAETSELTOR, SCHLAMMGRUBE (Planer und Zeichnung) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 5). Die RECHNUNG steht in 63-11 (O07, O06, O05 in TK_STATION_REGELN, Masse in TK_GEO.waechter/raetsel/grube); hier stehen wie in 61-19
  // (1) der Planer (Eintritt = Platz in der Schlange, Bauen je Station aus den Fenstern und `info` der Rechnung), (2) die Szene (Listen fuer die Zeichnung) und (3) die Zeichnung (Kulisse, Prop, Vordergrund).
  // Alles aus der Schleifenzeit t, kein Zustand, nur im langen Kurs. Aufruf aus 61-18 (Eintritt, Bauen, Wege, Ereignisse), 61-19 (Schlangen, Szene, Kulisse, Prop, Vordergrund).
  // Bilder (PixelLab, Bestand `takeshi-iso/`): waechter.png (Troll mit Hellebarde, Probe 19.12., Bodenplatte per Farbmaske entfernt), raetseltor.png (Mauerecke mit Scheibentafel, Tor), schlamm.png (Grube, schraeg in die Gehrichtung gescheert).
  const TKO_Q=1.3;                                  // Abstand in der Schlange vor dem Eingang (m)
  const TKO_BILD=Object.freeze({waechter:Object.freeze({sc:1.0,fx:37,fy:97}),raetsel:Object.freeze({sc:0.9,fx:92,fy:129}),grube:Object.freeze({sc:1.62,fx:95,fy:50})});
  const TKO_Z=Object.freeze({grube:-0.2});          // Figuren stehen knietief im Schlamm
  // ---- Masse je Tor ----
  const tkoWY=(f)=>{ const G=TK_GEO.waechter; return G.gy+(f-(G.tore-1)/2)*G.toreAbstand; };              // Mitte des Tores
  const tkoWBahn=(f)=>tkoWY(f)+TK_GEO.waechter.bahnDy;                                                     // Bahn der Laeufer (Gespraech und Weg)
  const tkoWWach=(f)=>tkoWY(f)+TK_GEO.waechter.wachDy;                                                     // Standort des Waechters
  const tkoRY=(f)=>{ const G=TK_GEO.raetsel; return G.gy+(f-(G.tore-1)/2)*G.toreAbstand; };
  const tkoGY=(b)=>{ const G=TK_GEO.grube; return G.gy+(b-(G.spuren-1)/2)*G.spurAbstand; };
  const tkoRWand=(f)=>tkoRY(f)-1.8;                                                                        // die Mauerecke steht nördlich der Bahn (hinter den Laeufern, nichts verdeckt sie)
  // Laeufer an der aktuellen Stelle (folgt ihm, nicht dem Ort des Ereignisses): Einblender sitzen direkt ueber dem Namensschild
  function tkoPop(txt,plan,wer,t0,t,farbe,dauer,gross,stufe){
    const a=t-t0, D=dauer||1.7; if(a<0||a>D||wer==null)return;
    const z=tkiLaeuferBei(plan.spuren[wer],t);
    tkiPopText(txt,z.gx,z.gy,2.15+Math.max(0,z.z||0)+0.5*(stufe||0),t0,t,farbe,D,gross);
  }

  // ---- Eintritt (Ankunftspunkt des Weges davor): Platz in der Schlange ----
  function tkoWaechterEintritt(ctx,X){ const G=TK_GEO.waechter, I=X.st.O07.info, u=X.sch&&X.sch.O07?X.sch.O07.u0:0; return [G.ein-TKO_Q*u,tkoWBahn(I.tor)]; }
  function tkoRaetselEintritt(ctx,X){ const G=TK_GEO.raetsel, I=X.st.O06.info, u=X.sch&&X.sch.O06?X.sch.O06.u0:0; return [G.ein-TKO_Q*u,tkoRY(I.tor)-G.platzDy]; }
  function tkoGrubeEintritt(ctx,X){ const G=TK_GEO.grube, I=X.st.O05.info, u=X.sch&&X.sch.O05?X.sch.O05.u0:0; return [G.ein-TKO_Q*u,tkoGY(I.bahn)]; }

  // ---- Wartende pruefen: wer in der Schlange steht, steht nie dichter als 1,3 m am Vordermann (Schlangenlogik wie 61-19) ----
  function tkoVorrechnen(ctx,X){
    tknSchlangen(X,"O07",(x)=>"w"+x.st.O07.info.tor);
    tknSchlangen(X,"O06",(x)=>"r"+x.st.O06.info.tor);
    tknSchlangen(X,"O05",(x)=>"g"+x.st.O05.info.bahn);
  }

  // ---- Laeufer an einer Stelle "arbeiten" lassen (Angriff-Bild im Takt: dreht an Scheiben, redet, hackt) ----
  function tkoArbeiten(B,t1,bx,by){ while(B.l().t<t1-0.76){ B.angriff(0.46,bx,by); B.steh(0.3,bx,by); } tkrSteh(B,t1,bx,by); }

  // ---- O07 Torwaechter ----
  // Weg des Schluepfers um den Waechter herum (suedlich, auf der Bahn des Hintermanns): vom Warteplatz in einem Bogen hinter dem Bluffer vorbei zum Ausgang
  function tkoSchluepfPfad(f){ const G=TK_GEO.waechter, y=tkoWBahn(f); return [[G.ein,y],[G.cx-2.0,y+1.6],[G.cx+0.5,y+1.7],[G.cx+2.5,y+0.8],[G.aus,y]]; }
  function tkoWaechterBauen(ctx,X){
    const B=X.B, S=X.st.O07, I=S.info, G=TK_GEO.waechter, y=tkoWBahn(I.tor);
    tknSchlangeAbarbeiten(B,X.sch.O07,G.ein,y);
    if(I.rolle==="schluepfer"){
      const P=tkoSchluepfPfad(I.tor);
      tkrSteh(B,I.start,1,0); tkrAnkunft(B,I.start,X.id+" O07 Schluepfen");
      if(I.art==="bluff"){ tkrWeg(B,P.slice(1),I.tBis); return; }
      // Bluff fliegt auf: auf dem Weg an den Waechter heran, Hieb (Rueckwurf), liegen, aufstehen, weiter
      const L=tkiPfad(P).L, v=L/Math.max(0.5,I.dauer-3), sHit=Math.min(L-0.5,v*(I.tHieb-I.start));
      tkrWeg(B,tkrTeil(P,sHit),I.tHieb); tkrAnkunft(B,I.tHieb,X.id+" O07 Hieb");
      const a=B.l(); B.sturz(0.5,a.gx-1.0,a.gy+0.6,1.0,0.6); tkrSteh(B,I.tHieb+1.6+0.01,1,0);
      tkrWeg(B,[[G.cx+1.0,B.l().gy>y+1?B.l().gy:y+1.4],[G.cx+2.8,y+0.8],[G.aus,y]],I.tBis); return;
    }
    // Bluffer und normale Laeufer: an den Sprechplatz, reden, Gunst: weiter; Hieb: Rueckwurf, liegen, weiter
    tkrSteh(B,I.start,1,0); tkrWeg(B,[[G.sprech,y]],I.start+0.3); tkrAnkunft(B,I.start+0.3,X.id+" O07 Gespraech");
    const tOut=I.tBis-I.gehS;
    if(I.rolle==="bluffer"){
      tkoArbeiten(B,I.art==="bluff"?tOut:I.tHieb-0.3,1,0);
      if(I.art==="bluff_auf"){ const a=B.l(); B.sturz(0.5,a.gx+0.1,y-0.5,1.0,0.5); tkrSteh(B,Math.max(B.l().t,tOut),1,0); }
    }else if(I.art==="hieb"){
      tkoArbeiten(B,I.tHieb-0.3,1,0); { const a=B.l(); B.sturz(0.5,a.gx-0.3,y+1.2,1.0,0.5); } tkrSteh(B,Math.max(B.l().t,tOut),1,0);
    }else tkoArbeiten(B,tOut,1,0);
    tkrAnkunft(B,tOut,X.id+" O07 Gespraech Ende");
    tkrWeg(B,[[G.aus,y]],I.tBis);
  }

  // ---- O06 Raetseltor ----
  function tkoRaetselBauen(ctx,X){
    const B=X.B, S=X.st.O06, I=S.info, G=TK_GEO.raetsel, yD=tkoRY(I.tor)-G.platzDy, yT=tkoRY(I.tor)+G.platzDy;
    tknSchlangeAbarbeiten(B,X.sch.O06,G.ein,yD);
    tkrSteh(B,I.start,0,-1); tkrWeg(B,[[G.platzX,yD]],I.start+0.3); tkrAnkunft(B,I.start+0.3,X.id+" O06 Scheiben");
    for(const tf of I.fehl){ tkoArbeiten(B,tf,0,-1); tkrSteh(B,tf+TK_O06.sperreS,0,-1); }
    tkoArbeiten(B,I.tLoes,0,-1);
    tkrAnkunft(B,I.tLoes,X.id+" O06 geloest");
    // zum Torplatz, ein Fluesterer wartet dort auf den Nachfolger
    tkrWeg(B,[[G.platzX,yT]],I.tLoes+0.4);
    if(I.hilfeS>0){ tkrSteh(B,I.tAus,0,-1); }
    tkrWeg(B,[[G.aus,yT]],S.bis);
  }

  // ---- O05 Schlammgrube ----
  function tkoGrubeBauen(ctx,X){
    const B=X.B, S=X.st.O05, I=S.info, G=TK_GEO.grube, y=tkoGY(I.bahn), Z=TKO_Z.grube;
    tknSchlangeAbarbeiten(B,X.sch.O05,G.ein,y);
    tkrSteh(B,I.start,1,0);
    const t0=I.start+0.45, t1=S.bis-0.45;
    tkrWeg(B,[[G.x0,y,Z]],t0);
    tkrWeg(B,[[G.x1,y,Z]],t1);
    tkrWeg(B,[[G.aus,y,0]],S.bis);
  }

  // ---- Szene: Listen der Aktionen fuer die Zeichnung ----
  function tkoSzene(plan,X){
    const G=TK_GEO.grube, N={grube:{durch:[]},raet:{fehl:[],loes:[],flues:[]},wach:{auf:[],hieb:[],bluff:[],gunst:[],ablenkung:[]}};
    for(const x of X){
      const R=x.st.O05.info, Rt=x.st.O06.info, W=x.st.O07.info;
      N.grube.durch.push({bahn:R.bahn,wer:x.i,t0:R.start+0.45,t1:x.st.O05.bis-0.45,spur:R.spur});
      for(const tf of Rt.fehl)N.raet.fehl.push({t:tf,tFrei:tf+TK_O06.sperreS,wer:x.i,tor:Rt.tor});
      N.raet.loes.push({t:Rt.tLoes,wer:x.i,tor:Rt.tor});
      if(Rt.flues){ const h=X.findIndex(y=>y.id===Rt.flues); N.raet.flues.push({t:Rt.tFlues,wer:x.i,helfer:h,tor:Rt.tor}); }
      if(W.rolle==="normal"&&W.art==="gunst")N.wach.gunst.push({t:W.tBis-W.gehS,wer:x.i,tor:W.tor});
      if(W.art==="hieb"||(W.art==="bluff_auf"))N.wach.hieb.push({t:W.tHieb,wer:x.i,tor:W.tor,rolle:W.rolle});
      if(W.rolle==="bluffer"){ const h=X.findIndex(y=>y.id===W.partner); N.wach.bluff.push({t:W.start+0.3,wer:x.i,helfer:h,tor:W.tor,ok:W.art==="bluff"}); N.wach.ablenkung.push({t0:W.start+0.2,t1:W.start+(W.art==="bluff"?W.dauer-0.3:W.tHieb-W.start),tor:W.tor}); }
    }
    N.grube.tiefe=(bahn,x,t)=>{ let n=0; for(const d of N.grube.durch){ if(d.bahn!==bahn)continue; const L=G.x1-G.x0, ts=d.t0+(x-G.x0)/L*(d.t1-d.t0); if(t>=ts)n++; } return n; };
    return N;
  }
  // Rahmenpunkte der neuen Ereignisse fuer die Regie (der Waechter muss mit ins Bild)
  function tkoRahmen(e,zr){
    const W=TK_GEO.waechter, R=TK_GEO.raetsel;
    const wf=Math.max(0,Math.min(W.tore-1,Math.round((zr.gy-W.gy)/W.toreAbstand+(W.tore-1)/2)));
    if(e.art==="hieb"||e.art==="bluff")return [[W.cx,tkoWWach(wf),1.6]];
    if(e.art==="tor_falsch")return [[R.cx,tkoRWand(Math.max(0,Math.min(R.tore-1,Math.round((zr.gy-R.gy)/R.toreAbstand+(R.tore-1)/2)))),1.4]];
    return [];
  }
  // Einblender-Texte der Ereignisse von O05 bis O07
  function tkoEinblenderText(e,t,A,Z,vor){
    switch(e.art){
      case "tor_falsch": return {titel:"Rätseltor",zeile:vor?Z+" dreht an den Scheiben":Z+" liegt falsch: Funken, −5 Nerven, 2 s Sperre",hid:"O06"};
      case "zufluestern": return {titel:"Rätseltor",zeile:vor?A+" flüstert "+Z+" die Lösung zu":Z+" kennt die Lösung dank "+A,hid:"O06",ex:"Helferpunkt"};
      case "bluff": return {titel:"Torwächter",zeile:vor?A+" lenkt den Wächter ab":Z+" schlüpft am Wächter vorbei",hid:"O07",ex:"Helferpunkt"};
      case "hieb": return {titel:"Torwächter",zeile:vor?"Der Wächter holt aus":Z+" bekommt den Hieb: −8 Nerven, 3 s zurück",hid:"O07"};
    }
    return null;
  }

  // ===================================================== ZEICHNUNG =====================================================
  const tkoWBild=(f)=>({gx:TK_GEO.waechter.cx,gy:tkoWWach(f)});
  function tkoStatisch(add,fans,saat){
    const W=TK_GEO.waechter, R=TK_GEO.raetsel, G=TK_GEO.grube;
    for(let f=0;f<W.tore;f++){ const q=tkoWBild(f); add("waechter",q.gx,q.gy,TKO_BILD.waechter.sc,{fn:"n_waechter",tor:f,key:q.gx+q.gy+0.02,schatten:0}); }
    for(let f=0;f<R.tore;f++)add("raetsel",R.cx+1.2,tkoRWand(f),TKO_BILD.raetsel.sc,{fn:"n_raetsel",tor:f,key:R.cx+1.2+tkoRWand(f)+0.02,schatten:0});
    add("schlamm",(G.x0+G.x1)/2,G.gy,TKO_BILD.grube.sc,{fn:"n_grube",key:(G.x0+G.x1)/2+G.gy-6.5,schatten:0});
    fans(6,166,5.2,3.6,0,0,1.45); fans(5,186,4.8,3.6,0,1,1.45); fans(5,206,5.2,3.6,0,0,1.45);
    add("tribuene",180,6.4,2.0,{schatten:0.5,flip:true}); add("tribuene",200,6.4,2.0,{schatten:0.5}); add("tribuene",222,6.4,2.0,{schatten:0.5,flip:true});
    for(const [x,y,n,s] of [[166,6.6,"busch",1.7],[176,6.4,"fels_klein",1.8],[196,6.2,"busch",1.6],[206,6.6,"pflanze",1.6],[216,6.4,"fels_klein",1.8],[166,19.2,"fels_klein",1.8],[177,19,"busch",1.7],
      [188,19.4,"pflanze",1.6],[198,18.8,"busch",1.6],[209,19,"fels_klein",1.7],[220,18.6,"pflanze",1.6]])
      add(n,x,y,s,{flip:kernHash(x|0,y|0,saat)<0.5,schatten:0.6});
  }

  // Waechter: Zustand aus der Zeit (Schritt zur Seite bei Gunst, Wegsehen beim Bluff, Satz nach vorn beim Hieb)
  function tkoWaechterZustand(Nw,f,t){
    let dy=0, flip=false, hop=0;
    for(const g of Nw.gunst){ if(g.tor!==f)continue; const a=t-(g.t-0.3); if(a>=0&&a<=1.8)dy=-0.9*Math.min(tkiGl(0,0.35,a),1-tkiGl(1.2,1.8,a)); }
    for(const b of Nw.ablenkung){ if(b.tor===f&&t>=b.t0&&t<=b.t1)flip=true; }
    for(const h of Nw.hieb){ if(h.tor!==f)continue; const a=t-(h.t-0.1); if(a>=0&&a<0.4)hop=Math.sin(Math.PI*a/0.4); }
    return {dy,flip,hop};
  }
  // Prop-Aufruf (aus tkiStationPropNeu, 61-19): Waechter, Raetseltor, Grube
  function tkoProp(p,t,plan,N0){
    const N=N0.o; if(!N)return true;
    const T=tkiF.T;
    if(p.fn==="n_waechter"){
      const e=tkiBild("waechter"); if(!tkiBildDa(e))return true;
      const D=TKO_BILD.waechter, k=T/48*p.sc, iw=e.im.naturalWidth, ih=e.im.naturalHeight, w=iw*k, h=ih*k, st=tkoWaechterZustand(N.wach,p.tor,t), q=tkiBildPunkt(p.gx,p.gy+st.dy,0);
      if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1]-st.hop*T*0.22));
      // Schatten unter dem Waechter (das Bild ist ohne Boden)
      ctx.fillStyle="rgba(10,12,8,.28)"; ctx.beginPath(); ctx.ellipse(0,0,T*0.5,T*0.2,0,0,6.2832); ctx.fill();
      if(st.flip){ ctx.scale(-1,1); ctx.drawImage(e.im,-(iw-D.fx)*k,-D.fy*k,w,h); } else ctx.drawImage(e.im,-D.fx*k,-D.fy*k,w,h);
      ctx.restore();
      return true;
    }
    if(p.fn==="n_raetsel"){
      const e=tkiBild("raetsel"); if(!tkiBildDa(e))return true;
      const D=TKO_BILD.raetsel, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k, q=tkiBildPunkt(p.gx,p.gy,0);
      if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1])); ctx.drawImage(e.im,-D.fx*k,-D.fy*k,w,h);
      // Scheiben leuchten, solange jemand daran dreht; nach der Loesung gruen
      const Fh=N.raet.fehl.filter(f=>f.tor===p.tor), Lo=N.raet.loes.filter(f=>f.tor===p.tor);
      for(const f of Fh){ const a=t-f.t; if(a<0||a>f.tFrei-f.t)continue; tkoScheibenLicht(k,"#ff6a2c",0.55*(0.7+0.3*Math.sin(t*20))); }
      for(const l of Lo){ const a=t-l.t; if(a<0||a>1.2)continue; tkoScheibenLicht(k,"#8fe08a",0.6*(1-a/1.2)); }
      ctx.restore();
      return true;
    }
    if(p.fn==="n_grube"){
      const e=tkiBild("schlamm"); if(!tkiBildDa(e))return true;
      const D=TKO_BILD.grube, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k, q=tkiBildPunkt(p.gx,p.gy,0);
      if(q[0]<-w*1.2||q[0]>W+w*1.2||q[1]<-h||q[1]>H+h)return true;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1])); ctx.transform(1,0.5,0,1,0,0);
      ctx.drawImage(e.im,-D.fx*k,-D.fy*k,w,h);
      ctx.restore();
      tkoSpuren(t,N.grube);
      return true;
    }
    return false;
  }
  // zwei leuchtende Scheiben auf der linken Wandflaeche (Bildpunkte im Bild des Tores, Einheit k)
  function tkoScheibenLicht(k,farbe,a){
    ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=farbe;
    for(const [x,y] of [[40,75],[68,62]]){ ctx.beginPath(); ctx.ellipse((x-TKO_BILD.raetsel.fx)*k,(y-TKO_BILD.raetsel.fy)*k,9*k,11*k,0,0,6.2832); ctx.fill(); }
    ctx.restore();
  }
  // Spuren in der Grube: je Bahn Eindruecke (Fussabdruecke) entlang x, mit jedem Durchgang tiefer (aus der Zeit, kein Zustand)
  function tkoSpuren(t,Ng){
    const G=TK_GEO.grube, T=tkiF.T;
    ctx.save();
    for(let b=0;b<G.spuren;b++){
      const y=tkoGY(b);
      for(let x=G.x0+0.6,j=0;x<G.x1-0.3;x+=0.9,j++){
        const n=Ng.tiefe(b,x,t); if(n<=0)continue;
        const d=Math.min(1,0.35+0.25*n), px=x, py=y+((j%2)?0.28:-0.28), q=tkiBildPunkt(px,py,0), rx=T*0.15, ry=T*0.075;
        ctx.fillStyle="rgba(24,13,8,"+(0.35+0.4*d).toFixed(2)+")"; ctx.beginPath(); ctx.ellipse(q[0],q[1],rx,ry,0,0,6.2832); ctx.fill();
        ctx.strokeStyle="rgba(176,140,104,"+(0.25+0.3*d).toFixed(2)+")"; ctx.lineWidth=Math.max(1.2,T*0.026); ctx.beginPath(); ctx.ellipse(q[0],q[1]-ry*0.1,rx*1.12,ry*1.12,0,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Funken am Bildpunkt (Scheibentafel): wenige Striche, die nach oben stieben
  function tkoFunkenBild(gx,gy,h,t0,t){
    const a=t-t0; if(a<0||a>1.1)return;
    const T=tkiF.T, f=a/1.1, sz=Math.max(3,Math.round(T*0.085));
    ctx.save(); ctx.globalAlpha=Math.min(1,1.6*(1-f));
    for(let i=0;i<22;i++){
      const w=i*0.29+kernHash(i,5,23)*0.3, v=0.4+1.0*kernHash(i,6,23), hh=Math.max(0,3.6*a*(0.9-a)*(0.5+0.9*kernHash(i,7,23)));
      const q=tkiBildPunkt(gx+Math.cos(w)*v*a,gy+Math.sin(w)*v*a,h+hh);
      ctx.fillStyle=i%3===0?"#fff2b0":i%2?"#ffd25a":"#ff7a3c"; ctx.fillRect(Math.round(q[0]),Math.round(q[1]),sz,sz);
    }
    ctx.restore();
  }
  function tkoVordergrund(t,plan,laeufer){
    const X=tkiSzene(plan), N0=X.neu, N=N0&&N0.o; if(!N)return;
    const pos=(i,tt)=>tkiLaeuferBei(plan.spuren[i],tt), R=TK_GEO.raetsel, W=TK_GEO.waechter, G=TK_GEO.grube;
    // Schlammgrube: Spritzer hinter jedem Laeufer in der Grube, Hinweis bei der Spur
    for(const d of N.grube.durch){
      if(t<d.t0||t>d.t1+0.3)continue;
      const z=pos(d.wer,t), n=Math.floor((t-d.t0)/0.55), a0=d.t0+n*0.55;
      tkiSplitter(z.gx-0.7,z.gy+0.1,a0,t,"#5a3a22");
      if(d.spur)tkoPop("In der Spur: −1 s",plan,d.wer,d.t0,t,"#9be07a",1.7,0.95);
    }
    // Raetseltor: falsche Kombination (Funken an der Tafel, Einblender am Laeufer), Loesung, Zufluestern
    for(const f of N.raet.fehl){
      const wf=tkoRWand(f.tor), z=pos(f.wer,f.t);
      tkoFunkenBild(R.cx-1.3,wf+0.2,1.7,f.t,t); tkiTrefferStern(z.gx,z.gy,1.2,f.t,t,"#ffd9a0");
      tkoPop("Falsch!",plan,f.wer,f.t,t,"#ff7a68",1.7,1.0,0); tkoPop("−5 Nerven",plan,f.wer,f.t+0.15,t,"#ff7a68",1.7,0.9,1);
    }
    for(const l of N.raet.loes){ const z=pos(l.wer,l.t); tkiStaub(R.cx+0.8,tkoRWand(l.tor)+1.0,0.6,l.t,t,1.0); tkoPop("Gelöst",plan,l.wer,l.t,t,"#9be07a",1.4,0.95,0); void z; }
    for(const q of N.raet.flues){ tkoPop("Psst …",plan,q.helfer,q.t,t,"#ffd25a",1.5,0.95,0); tkoPop("Helfer +1",plan,q.helfer,q.t+0.4,t,"#ffd25a",1.5,0.9,1); tkoPop("Lösung!",plan,q.wer,q.t+0.5,t,"#9be07a",1.5,0.95,0); }
    // Torwaechter: Gunst, Bluff, Hieb
    for(const g of N.wach.gunst)tkoPop("Gunst!",plan,g.wer,g.t-0.6,t,"#9be07a",1.4,0.95,0);
    for(const b of N.wach.bluff){ tkoPop("Bluff!",plan,b.wer,b.t,t,"#ffd25a",1.5,1.0,0); if(b.ok)tkoPop("Helfer +1",plan,b.wer,b.t+0.5,t,"#ffd25a",1.5,0.9,1); }
    for(const h of N.wach.hieb){
      const z=pos(h.wer,h.t);
      tkiTrefferStern(z.gx-0.2,z.gy,1.1,h.t,t,"#ffe0b0"); tkiStaub(z.gx-0.4,z.gy,0.2,h.t+0.1,t,1.1);
      tkoPop("−8 Nerven",plan,h.wer,h.t,t,"#ff7a68",1.9,1.0,0); tkoPop("3 s zurück",plan,h.wer,h.t+0.2,t,"#ffd25a",1.7,0.9,1);
    }
    void W; void G;
  }
  // </hash-aus>
