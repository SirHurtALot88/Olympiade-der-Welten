  // <hash-aus> TAKESHI ISO-STATIONEN O09 O08 O11 (Iso-Bau Scheibe 4, 18.12.): Dornenhecke, Leuchtpfad, Gegenlauf-Band im langen Kurs; reine Anzeige und Planer, kein rr(), nichts an Spieler- oder Laeuferobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DIE DREI NEUEN STATIONEN (Planer und Zeichnung) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 4). Die RECHNUNG steht in 63-11 (O09, O08, O11 in TK_STATION_REGELN, Masse in TK_GEO), die Welt in 61-15 (TKI_KURS_LANG), hier stehen
  // (1) der Planer: je Station die Spur der Laeufer aus den Fenstern und `info` der Rechnung (61-18 ruft tknDornenBauen, tknPfadBauen, tknBandBauen und die Eintritts-Funktionen),
  // (2) die Szene (Listen der Aktionen fuer die Zeichnung) und (3) die Zeichnung (Kulisse, Prop, Vordergrund). Alles aus der Schleifenzeit t, kein Zustand, nur im langen Kurs.
  // Bilder (PixelLab, Bestand `takeshi-iso/`): dornen.png (Hecke, in der Datei laeuft die lange Seite nach +gx, deshalb gespiegelt quer zum Weg), band.png (Band, lange Seite +gx), platten.png (3 x 3 Platten).
  // Alle drei stehen gleich gross (Massstab 1,25 bis 1,6, wie die Mauer 1,6): Hecke 4,6 x 2,3 m je Modul, Band 6 x 2,9 m, Platten je 1,47 m.
  const TKN_Q=1.3;                                  // Abstand in der Schlange vor dem Eingang (m)
  const TKN_BILD=Object.freeze({dornen:Object.freeze({sc:1.25,fx:66,fy:50}),band:Object.freeze({sc:1.22,fx:88,fy:70}),platten:Object.freeze({sc:1.6*1.15/1.47,fx:68,fy:52})});
  const TKN_Z=Object.freeze({platte:0.5,band:0.45});          // Standhoehe der Figuren auf den Platten und auf dem Band
  // Plattenfelder: mehrere nebeneinander quer zum Weg (gy), jedes mit eigener Mitte
  const tknFeldGy=(f)=>{ const G=TK_GEO.leucht; return G.gy+(f-(G.felder-1)/2)*G.feldAbstand; };
  const tknY=(bahn)=>TK_GEO.band.gy+(bahn?1:-1)*TK_O11.bahnAbstand/2;

  // ---- Schlangen: wer vor mir angekommen ist und noch nicht gestartet ist, steht vor mir (Platz 0 = am Eingang) ----
  function tknSchlangen(X,id,schluessel){
    const L={};
    for(const x of X.slice().sort((a,b)=>a.st[id].von-b.st[id].von||a.i-b.i)){
      const S=x.st[id], k=schluessel(x), l=L[k]||(L[k]=[]), vor=l.filter(o=>o.start>S.von-0.5);
      (x.sch=x.sch||{})[id]={u0:vor.length,steps:vor.map(o=>o.start).sort((a,b)=>a-b)};
      l.push({x,start:S.info.start});
    }
  }
  function tknSchlangeAbarbeiten(B,sch,xEin,y){
    let u=sch.u0;
    for(const ts of sch.steps){
      tkrSteh(B,ts+0.2); u--; const x=xEin-TKN_Q*u, a=B.l(), d=Math.abs(x-a.gx); if(d>0.02)tkrWeg(B,[[x,y]],Math.max(ts+0.2+d/3.0,a.t+d/6.5));
    }
  }
  const tknDornenWeg=(I)=>I.art==="umweg";
  function tknDornenEin(I){ const G=TK_GEO.dornen; return tknDornenWeg(I)?[G.ein-0.5,G.gy+1.8]:[G.ein,G.gy]; }
  function tknDornenAus(I){ const G=TK_GEO.dornen; return tknDornenWeg(I)?[G.aus+0.5,G.gy+1.8]:[G.aus,G.gy]; }

  // ---- Eintritt (Ankunftspunkt des Weges davor): Platz in der Schlange ----
  function tknDornenEintritt(ctx,X){ const I=X.st.O09.info, e=tknDornenEin(I), u=X.sch&&X.sch.O09?X.sch.O09.u0:0; return [e[0]-TKN_Q*u,e[1]]; }
  function tknPfadEintritt(ctx,X){ const G=TK_GEO.leucht, u=X.sch&&X.sch.O08?X.sch.O08.u0:0; return [G.ein-TKN_Q*u,tknFeldGy(X.st.O08.info.feld)]; }
  function tknBandEintritt(ctx,X){ const G=TK_GEO.band, I=X.st.O11.info, u=X.sch&&X.sch.O11?X.sch.O11.u0:0; return [G.ein-TKN_Q*u,tknY(I.bahn)]; }

  // ---- O09 Dornenhecke ----
  function tknDornenBauen(ctx,X){
    const B=X.B, S=X.st.O09, I=S.info, G=TK_GEO.dornen, y0=G.gy, e=tknDornenEin(I), a=tknDornenAus(I);
    tknSchlangeAbarbeiten(B,X.sch.O09,e[0],e[1]);
    tkrSteh(B,I.start,1,0);
    if(I.art==="umweg"){ tkrWeg(B,G.umwegPts.concat([a]),S.bis); return; }
    const front=[G.cx-1.3,y0];
    if(I.art==="luecke"){ tkrWeg(B,[front],I.tHedge); tkrWeg(B,[[G.cx+1.6,y0],a],S.bis); return; }
    // durchbrechen: an die Hecke, hacken (Angriff-Bild im Takt), bei tOpen ist die Luecke da, dann hindurch
    tkrWeg(B,[front],I.tBreak0); tkrAnkunft(B,I.tBreak0,X.id+" O09 Hecke");
    while(B.l().t<I.tBreak1-0.7){ B.angriff(0.46,1,0); B.steh(0.3,1,0); }
    tkrSteh(B,I.tBreak1,1,0); tkrAnkunft(B,I.tBreak1,X.id+" O09 Luecke");
    tkrWeg(B,[[G.cx+1.6,y0],a],S.bis);
  }

  // ---- O08 Leuchtpfad ----
  const tknPfadGx=(k)=>{ const G=TK_GEO.leucht; return G.cx+G.abstand*(k-1); };
  const tknPfadGy=(c,f)=>{ const G=TK_GEO.leucht; return tknFeldGy(f)+G.abstand*(c-1); };
  function tknPfadBauen(ctx,X){
    const B=X.B, S=X.st.O08, I=S.info, G=TK_GEO.leucht, Z=TKN_Z.platte, F=I.feld, yF=tknFeldGy(F);
    tknSchlangeAbarbeiten(B,X.sch.O08,G.ein,yF);
    tkrSteh(B,I.start,1,0);
    for(const r of I.reihen){
      const k=r.reihe;
      if(r.fehl){
        const gx=tknPfadGx(k), gy=tknPfadGy(r.fehl.col,F);
        tkrWeg(B,[[gx,gy,Z]],r.fehl.t); tkrAnkunft(B,r.fehl.t,X.id+" O08 falsche Platte");
        B.sturz(0.5,gx-0.12,gy,Math.max(0.05,r.ok.t-r.fehl.t-0.5-0.9),0.4,Z);
        tkrSteh(B,r.ok.t-0.8,1,0);
      }
      tkrWeg(B,[[tknPfadGx(k),tknPfadGy(r.ok.col,F),Z]],r.ok.t); tkrAnkunft(B,r.ok.t,X.id+" O08 Platte "+k);
    }
    tkrWeg(B,[[G.aus,yF,0]],S.bis);
  }

  // ---- O11 Gegenlauf-Band ----
  function tknBandBauen(ctx,X){
    const B=X.B, S=X.st.O11, I=S.info, G=TK_GEO.band, y=tknY(I.bahn), Z=TKN_Z.band, L=G.x1-G.x0;
    tknSchlangeAbarbeiten(B,X.sch.O11,G.ein,y);
    tkrSteh(B,I.start,1,0);
    const t0=I.start+0.4, t1=S.bis-0.4;
    tkrWeg(B,[[G.x0,y,Z]],t0);
    if(I.tSlip==null){ tkrWeg(B,[[G.x1,y,Z]],t1); }
    else{
      const xs=G.x0+L*0.5;
      tkrWeg(B,[[xs,y,Z]],I.tSlip); tkrAnkunft(B,I.tSlip,X.id+" O11 Rutsch");
      B.sturz(I.rueckS,xs-I.rueckM,y,Math.max(0,I.muede-I.rueckS-0.3),0.15,Z);
      tkrSteh(B,I.tSlip+I.muede,1,0);
      tkrWeg(B,[[G.x1,y,Z]],t1);
    }
    tkrWeg(B,[[G.aus,y,0]],S.bis);
  }

  // ---- Vorrechnung der Schlangen (aus 61-18 aufgerufen, nur im langen Kurs) ----
  function tknVorrechnen(ctx,X){
    tknSchlangen(X,"O09",(x)=>x.st.O09.info.art==="umweg"?"u":"h");
    tknSchlangen(X,"O08",(x)=>"p"+x.st.O08.info.feld);
    tknSchlangen(X,"O11",(x)=>"b"+x.st.O11.info.bahn);
    if(X[0].st.O07)tkoVorrechnen(ctx,X);                          // Scheibe 5 (61-20): Torwaechter, Raetseltor, Schlammgrube
  }

  // ---- Szene: Listen der Aktionen fuer die Zeichnung ----
  function tkrSzeneNeu(plan,X){
    const N={dornen:{tOpen:null,schmerz:[],luecke:[],umweg:[]},pfad:{pfade:[],zeige:[],fehl:[],ok:[]},band:{rutsch:[],auf:[]}};
    for(const x of X){
      const D=x.st.O09.info, P=x.st.O08.info, Bn=x.st.O11.info;
      if(D.art==="durch"){ N.dornen.tOpen=D.tOpen; N.dornen.tBreak0=D.tBreak0; N.dornen.tBreak1=D.tBreak1; N.dornen.schmerz.push({t:D.tSchmerz,wer:x.i}); }
      else if(D.art==="luecke")N.dornen.luecke.push({t:D.tHedge,wer:x.i});
      else N.dornen.umweg.push({t0:x.st.O09.von,t1:x.st.O09.bis,wer:x.i});
      N.pfad.pfade[P.feld]=P.pfad.slice(); N.pfad.zeige.push({t:P.start,wer:x.i,feld:P.feld});
      for(const r of P.reihen){ if(r.fehl)N.pfad.fehl.push({t:r.fehl.t,tOk:r.ok.t,wer:x.i,reihe:r.reihe,col:r.fehl.col,feld:P.feld}); N.pfad.ok.push({t:r.ok.t,wer:x.i,reihe:r.reihe,col:r.ok.col,feld:P.feld}); }
      if(Bn.tSlip!=null)N.band.rutsch.push({t:Bn.tSlip,wer:x.i,bahn:Bn.bahn,muede:Bn.muede});
      N.band.auf.push({t0:Bn.start,t1:x.st.O11.bis});
    }
    if(X[0].st.O07)N.o=tkoSzene(plan,X);                          // Scheibe 5 (61-20)
    return N;
  }
  // Rahmenpunkte der neuen Ereignisse fuer die Regie
  function tkrRahmenNeu(e,zr){
    const G=TK_GEO;
    if(e.art==="dornen_durch")return [[G.dornen.cx,G.dornen.gy,1.5]];
    if(e.art==="platte_falsch")return [[zr.gx,zr.gy,0.6]];
    if(e.art==="band_zurueck")return [[(G.band.x0+G.band.x1)/2,zr.gy,0.8]];
    return tkoRahmen(e,zr);                                       // Scheibe 5 (61-20)
  }
  // alle Ereignis-Arten dieses Moduls und von 61-20 (Regie in 61-18 fragt hier)
  const TKN_ARTEN=Object.freeze({dornen_durch:"O09",platte_falsch:"O08",band_zurueck:"O11",tor_falsch:"O06",zufluestern:"O06",bluff:"O07",hieb:"O07"});
  const tkrNeueArt=(a)=>!!TKN_ARTEN[a];
  // Einblender-Texte der neuen Ereignisse (aus tkrEinblenderText)
  function tkrEinblenderTextNeu(e,t,Z,vor){
    switch(e.art){
      case "dornen_durch": return {titel:"Dornenhecke",zeile:vor?Z+" bricht durch die Hecke":Z+" bricht durch: −10 Nerven, die Lücke bleibt offen",hid:"O09"};
      case "platte_falsch": return {titel:"Leuchtpfad",zeile:vor?Z+" setzt den Fuß auf eine Platte":Z+" tritt falsch: Funkenfeuer, −10 Nerven, +5 s",hid:"O08"};
      case "band_zurueck": return {titel:"Gegenlauf-Band",zeile:vor?Z+" wird müde":Z+" rutscht auf dem Band zurück",hid:"O11"};
    }
    return null;
  }

  // ===================================================== ZEICHNUNG =====================================================
  function tkiStationenStatischNeu(add,fans,saat){
    const K=TKI_KURS, D=K.dornen, P=K.leucht, Bn=K.band;
    // Hecke: drei Module quer zum Weg (das mittlere ist die Bruchstelle), Buesche und Felsen an den Enden, Zuschauer dahinter
    for(let j=0;j<D.module;j++)add("dornen",D.cx,D.gy+(j-1)*D.modulL,TKN_BILD.dornen.sc,{fn:"n_dornen",j,flip:true,key:D.cx+D.gy+(j-1)*D.modulL+0.02,schatten:0});
    // Platten: flach am Boden, vor allen Figuren gezeichnet
    for(let f=0;f<TK_GEO.leucht.felder;f++)add("platten",P.cx,tknFeldGy(f),TKN_BILD.platten.sc,{fn:"n_pfad",f,key:P.cx+tknFeldGy(f)-5.5,schatten:0});
    add("band",(Bn.x0+Bn.x1)/2,Bn.gy,TKN_BILD.band.sc,{fn:"n_band",key:(Bn.x0+Bn.x1)/2+Bn.gy-5.0,schatten:0});
    fans(6,108,3.6,2.6,0,0,1.45); fans(5,131,3.6,2.6,0,1,1.45); fans(5,151,3.6,2.6,0,0,1.45);
    add("tribuene",123,6.2,2.0,{schatten:0.5,flip:true}); add("tribuene",146,6.2,2.0,{schatten:0.5}); add("tribuene",164,6.4,2.0,{schatten:0.5,flip:true});
    for(const [x,y,n,s] of [[111,6.6,"busch",1.7],[121,6.4,"fels_klein",1.8],[130.5,6.2,"busch",1.6],[140.8,6.6,"pflanze",1.6],[150.5,6.4,"fels_klein",1.8],[160.5,6.2,"busch",1.7],
      [109.5,18.8,"fels_klein",1.8],[123.5,19.2,"busch",1.7],[133,18.4,"pflanze",1.6],[142.5,18.8,"busch",1.6],[153,19,"fels_klein",1.7],[162,18.6,"pflanze",1.6]])
      add(n,x,y,s,{flip:kernHash(x|0,y|0,saat)<0.5,schatten:0.6});
    tkoStatisch(add,fans,saat);                                    // Scheibe 5 (61-20)
  }

  // Hecke, Platten und Band (Prop-Aufruf aus tkiStationProp)
  function tkiStationPropNeu(p,t,plan){
    const X=tkiSzene(plan), N=X.neu; if(!N)return true;
    if(p.fn==="n_dornen"){
      const e=tkiBild("dornen"); if(!tkiBildDa(e))return true;
      const D=N.dornen, T=tkiF.T, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k, q=tkiBildPunkt(p.gx,p.gy,0);
      if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
      // Bruchstelle (mittleres Modul): ab dem ersten Hieb waechst die Luecke (senkrechter Streifen um die Modulmitte), darin bleiben nur Stuempfe; nach tOpen steht sie ganz offen
      const mitte=p.j===1&&D.tBreak0!=null, dmg=mitte?tkiK((t-D.tBreak0)/Math.max(0.1,D.tOpen-D.tBreak0),0,1):0, luecke=T*1.15*Math.pow(dmg,0.8);
      let rot=0; if(mitte&&dmg>0&&dmg<1)rot=Math.sin(t*34)*0.01;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1])); if(rot)ctx.rotate(rot);
      const fx=TKN_BILD.dornen.fx, fy=TKN_BILD.dornen.fy, iw=e.im.naturalWidth;
      ctx.scale(-1,1);
      const x0=-(iw-fx)*k, y0=-fy*k;
      if(luecke>1){
        // Luecke mit ausgefransten Raendern (je Zeile andere Breite links und rechts), unten Stuempfe verschieden hoch, davor ein paar abgebrochene Zweige am Boden
        const rows=14, rh=(h+8)/rows, hw=luecke/2, ys=(i)=>y0-4+i*rh, bl=(i)=>hw*(0.74+0.55*kernHash(i,5,77)), br=(i)=>hw*(0.74+0.55*kernHash(i,6,77));
        const kante=()=>{ ctx.moveTo(-bl(0),ys(0)); for(let i=1;i<=rows;i++)ctx.lineTo(-bl(i),ys(i)); for(let i=rows;i>=0;i--)ctx.lineTo(br(i),ys(i)); ctx.closePath(); };
        ctx.save(); ctx.beginPath(); ctx.rect(x0-4,y0-4,w+8,h+8); kante(); ctx.clip("evenodd"); ctx.drawImage(e.im,x0,y0,w,h); ctx.restore();
        const iu=Math.round(rows*0.72);
        ctx.save(); ctx.beginPath();
        ctx.moveTo(-bl(rows),ys(rows)); for(let i=rows-1;i>=iu;i--)ctx.lineTo(-bl(i),ys(i));
        const nz=9; for(let c=0;c<=nz;c++){ const fx=-bl(iu)+(bl(iu)+br(iu))*c/nz, top=ys(iu)-rh*(0.1+1.7*kernHash(c,9,77))*(c%2?0.6:1); ctx.lineTo(fx,top); }
        for(let i=iu;i<=rows;i++)ctx.lineTo(br(i),ys(i)); ctx.closePath(); ctx.clip(); ctx.drawImage(e.im,x0,y0,w,h); ctx.restore();
        ctx.save(); ctx.strokeStyle="#2b1e2e"; ctx.lineCap="round"; ctx.lineWidth=Math.max(2,T*0.04);
        for(let i=0;i<9;i++){ const sx=(kernHash(i,7,77)-0.5)*(luecke*1.5+T*0.5), sy=y0+h*(0.84+0.14*kernHash(i,8,77)), ln=T*(0.10+0.14*kernHash(i,10,77)), an=kernHash(i,11,77)*3.14;
          ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx+Math.cos(an)*ln,sy+Math.sin(an)*ln*0.5); ctx.stroke(); }
        ctx.restore();
      } else ctx.drawImage(e.im,x0,y0,w,h);
      ctx.restore();
      return true;
    }
    if(p.fn==="n_pfad"){
      const e=tkiBild("platten"); if(!tkiBildDa(e))return true;
      const T=tkiF.T, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k, q=tkiBildPunkt(p.gx,p.gy,0);
      if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1])); ctx.drawImage(e.im,-TKN_BILD.platten.fx*k,-TKN_BILD.platten.fy*k,w,h); ctx.restore();
      tknPfadGlow(t,N.pfad,p.f);
      return true;
    }
    if(p.fn==="n_band"){
      const e=tkiBild("band"); if(!tkiBildDa(e))return true;
      const T=tkiF.T, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k, q=tkiBildPunkt(p.gx,p.gy,0);
      if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1])); ctx.drawImage(e.im,-TKN_BILD.band.fx*k,-TKN_BILD.band.fy*k,w,h); ctx.restore();
      tknBandStreifen(t,N.band);
      return true;
    }
    return tkoProp(p,t,plan,N);                                    // Scheibe 5 (61-20): Waechter, Raetseltor, Grube
  }
  // Plattenfeld: leuchtender Pfad im Takt jedes Eintretenden (Reihe fuer Reihe, 0,4 s je Reihe), betretene Platten gruen, falsche rot mit Funken (Vordergrund)
  function tknPlatte(k,c,farbe,a,Z,schrumpf,f){
    const A=TK_GEO.leucht.abstand*(schrumpf||0.42), gx=tknPfadGx(k), gy=tknPfadGy(c,f);
    tkiPoly([[gx-A,gy-A],[gx+A,gy-A],[gx+A,gy+A],[gx-A,gy+A]],Z);
    ctx.globalAlpha=a; ctx.fillStyle=farbe; ctx.fill();
  }
  function tknPfadGlow(t,P,fd){
    if(!P||!P.pfade[fd])return;
    ctx.save();
    for(const z of P.zeige){
      if(z.feld!==fd)continue;
      const a=t-z.t; if(a<0||a>2.4)continue;
      for(let k=0;k<3;k++){ const u=a-0.4*k; if(u<0||u>0.7)continue; tknPlatte(k,P.pfade[fd][k],"#8fe2ff",0.55*Math.sin(Math.PI*u/0.7)+0.05,TKN_Z.platte+0.02,0,fd); }
    }
    for(const o of P.ok){ if(o.feld!==fd)continue; const a=t-o.t; if(a<0||a>0.9)continue; tknPlatte(o.reihe,o.col,"#8fe08a",0.5*(1-a/0.9),TKN_Z.platte+0.02,0,fd); }
    for(const f of P.fehl){
      if(f.feld!==fd)continue;
      const a=t-f.t, rest=f.tOk-t; if(a<0||rest<-0.4)continue;
      // die falsche Platte brennt, solange der Laeufer darauf steht (5 s), dann kurzes Abklingen
      const al=(rest<0?0.7*(1+rest/0.4):0.7)*(0.8+0.2*Math.sin(t*14));
      tknPlatte(f.reihe,f.col,Math.sin(t*18)>0?"#ff6a2c":"#ffb040",al,TKN_Z.platte+0.02,0.48,fd);
    }
    ctx.restore();
  }
  // Band: laufende Querstreifen gegen die Laufrichtung (-gx), solange jemand darauf ist
  function tknBandStreifen(t,Bd){
    const G=TKI_KURS.band, y=G.gy, V=TK_GEO.band.bandV;
    ctx.save(); ctx.globalAlpha=0.5;
    for(const bahn of [0,1]){
      const y0=tknY(bahn)-0.55, y1=tknY(bahn)+0.55;
      for(let i=0;i<8;i++){
        const f=((i*0.75+t*V)%6.0+6.0)%6.0, xs=G.x1-f;
        if(xs<G.x0+0.05||xs>G.x1-0.15)continue;
        tkiPoly([[xs,y0],[xs+0.16,y0],[xs+0.16,y1],[xs,y1]],TKN_Z.band-0.02); ctx.fillStyle=i%2?"#8d8d96":"#6d6d76"; ctx.fill();
      }
    }
    ctx.restore();
  }
  function tkiSplitter(gx,gy,t0,t,farbe){
    const a=t-t0; if(a<0||a>1.0)return;
    const T=tkiF.T, f=a/1.0;
    ctx.save(); ctx.globalAlpha=1-f*f;
    for(let i=0;i<14;i++){
      const w=i*0.449+kernHash(i,2,17)*0.4, v=0.8+1.8*kernHash(i,3,17), hh=Math.max(0,2.2*a*(0.95-a)*(0.6+0.8*kernHash(i,4,17))*1.7);
      const q=tkiBildPunkt(gx+Math.cos(w)*v*a,gy+Math.sin(w)*v*a*1.4,0.6+hh);
      ctx.fillStyle=i%3?farbe:"#2a1c12"; ctx.fillRect(Math.round(q[0]),Math.round(q[1]),Math.max(2,Math.round(T*0.05)),Math.max(3,Math.round(T*0.08)));
    }
    ctx.restore();
  }
  function tkiFunken(gx,gy,h,t0,t){
    const a=t-t0; if(a<0||a>1.3)return;
    const T=tkiF.T, f=a/1.3, sz=Math.max(3,Math.round(T*0.085));
    ctx.save(); ctx.globalAlpha=Math.min(1,1.6*(1-f));
    for(let i=0;i<30;i++){
      const w=i*0.21+kernHash(i,5,19)*0.3, v=0.4+1.3*kernHash(i,6,19), hh=Math.max(0,4.4*a*(0.9-a)*(0.5+0.9*kernHash(i,7,19)));
      const q=tkiBildPunkt(gx+Math.cos(w)*v*a,gy+Math.sin(w)*v*a,h+0.1+hh);
      ctx.fillStyle=i%3===0?"#fff2b0":i%2?"#ffd25a":"#ff7a3c"; ctx.fillRect(Math.round(q[0]),Math.round(q[1]),sz,sz);
    }
    ctx.restore();
  }
  // Flamenzungen auf der falschen Platte, solange sie brennt
  function tknFlammen(gx,gy,h,t){
    const T=tkiF.T;
    ctx.save();
    for(let i=0;i<7;i++){
      const ox=(kernHash(i,11,3)-0.5)*1.0, oy=(kernHash(i,12,3)-0.5)*1.0, fl=0.55+0.45*Math.sin(t*17+i*2.1), q=tkiBildPunkt(gx+ox,gy+oy,h), w=Math.max(4,Math.round(T*0.10)), hh=Math.round(T*(0.22+0.2*fl));
      ctx.globalAlpha=0.85; ctx.fillStyle="#ff6a2c"; ctx.fillRect(Math.round(q[0]-w/2),Math.round(q[1]-hh),w,hh);
      ctx.fillStyle="#ffd25a"; ctx.fillRect(Math.round(q[0]-w/4),Math.round(q[1]-hh*0.6),Math.max(2,Math.round(w/2)),Math.round(hh*0.6));
    }
    ctx.restore();
  }
  function tkiVordergrundNeu(t,plan,laeufer){
    const X=tkiSzene(plan), N=X.neu; if(!N)return;
    const pos=(i,tt)=>tkiLaeuferBei(plan.spuren[i],tt), G=TK_GEO;
    for(const s of N.dornen.schmerz){ const z=pos(s.wer,s.t); tkiTrefferStern(z.gx+0.6,z.gy,1.1,s.t,t,"#ffb0a0"); tkoPop("−10 Nerven",plan,s.wer,s.t,t,"#ff7a68",1.9,1.0,0); }
    if(N.dornen.tBreak0!=null){ for(let n=0;N.dornen.tBreak0+0.25+n*0.76<N.dornen.tBreak1;n++)tkiSplitter(G.dornen.cx-0.6,G.dornen.gy,N.dornen.tBreak0+0.25+n*0.76,t,"#4a5a30"); }
    if(N.dornen.tOpen!=null){ tkiSplitter(G.dornen.cx,G.dornen.gy,N.dornen.tOpen,t,"#4a5a30"); tkiPopText("Lücke!",G.dornen.cx,G.dornen.gy,3.0,N.dornen.tOpen,t,"#ffd25a",1.6); }
    for(const f of N.pfad.fehl){
      const gx=tknPfadGx(f.reihe), gy=tknPfadGy(f.col,f.feld);
      for(let n=0;f.t+n*0.7<f.tOk-0.5;n++)tkiFunken(gx,gy,TKN_Z.platte,f.t+n*0.7,t);      // Funkenregen, solange er darauf steht
      if(t>=f.t&&t<f.tOk-0.4)tknFlammen(gx,gy,TKN_Z.platte,t);
      tkiTrefferStern(gx,gy,TKN_Z.platte+0.8,f.t,t,"#ffd9a0");
      tkoPop("−10 Nerven",plan,f.wer,f.t,t,"#ff7a68",1.9,1.0,0);                            // direkt ueber dem Laeufer (folgt ihm), gestapelt
      tkoPop("+5 s",plan,f.wer,f.t+0.2,t,"#ffd25a",1.9,0.95,1);
    }
    for(const r of N.band.rutsch){ const z=pos(r.wer,r.t+0.4); tkiStaub(z.gx+1.0,z.gy,TKN_Z.band,r.t,t,1.0); tkoPop("Ermüdet +"+r.muede.toFixed(1)+" s",plan,r.wer,r.t,t,"#ffd25a",1.8,0.9,0); }
    tkoVordergrund(t,plan,laeufer);                                // Scheibe 5 (61-20)
  }
  // </hash-aus>
