  // ==================== ZEITFAHREN: SCHWAECHE, RUFE, JUBEL (29.12., nur Anzeige) ====================
  // "Kein Zahlen-gehen-hoch: ein echter Wettkampf mit Entscheidungen, Fehlern, Schwaeche." Alles hier liest nur vorhandene Rechenwerte (reserve/reserveMax, leer, Verletzung,
  // Beziehung zfBz*, Persoenlichkeit, Anweisung, R7-Gruppen, Zieleinlauf) und zeichnet. Zustaende nur in WeakMaps je Rennen, kein rr(), nichts am Laeuferobjekt; im
  // Messlauf (stumm) passiert gar nichts. Der Wurf/Kontakt/Tempo der Rechnung bleibt unberuehrt.
  const ZF_SW=Object.freeze({muede:0.45, ende:0.15, zurueck:0.05, rufS:1.8, rufPause:0.6, rufMerken:6, einbruchS:3.5, jubelMs:3600, ueberholM:3, teamM:2.5, satzS:4.0});
  // Stufe aus Kraftrest (0 frisch, 1 muede: Atem und Schweiss, 2 am Ende: vorgebeugt und wankend, 3 eingebrochen). `alt` = letzte Stufe (Hysterese: kein Flackern an der Schwelle).
  function zfSwStufeVon(rf,leer,alt){
    if(leer)return 3;
    const h=ZF_SW.zurueck, a=alt||0;
    if(rf<ZF_SW.ende||(a>=2&&rf<ZF_SW.ende+h))return 2;
    if(rf<ZF_SW.muede||(a>=1&&rf<ZF_SW.muede+h))return 1;
    return 0;
  }
  // ---- Rufe: je Lage mehrere kurze Varianten; "hart" (Draufgaenger, Duellant, Opportunist), "treu" (Beschuetzer, Bollwerk), "still" (Schleicher)
  const ZF_SW_TON=Object.freeze({draufgaenger:"hart",duellant:"hart",opportunist:"hart",beschuetzer:"treu",bollwerk:"treu",schleicher:"still"});
  const ZF_SW_SPRUCH=Object.freeze({
    freund:Object.freeze({hart:["Bleib dran, verdammt!","Komm schon, {n}!","Nicht nachlassen!","Beiß dich fest!","Los, beweg dich!"], treu:["Bleib bei mir!","Ich hab dich, {n}.","Wir schaffen das!","Häng dich rein, {n}!","Nicht allein!"], still:["Komm mit.","Dranbleiben.","Noch ein Stück.","Ruhig, {n}. Weiter."]}),
    hilfe:Object.freeze({hart:["Hoch mit dir!","Steh auf, {n}!","Nicht liegen bleiben!","Reiß dich hoch!"], treu:["Ich zieh dich, {n}!","Gib mir die Hand!","Keiner bleibt zurück!","Auf, {n}!"], still:["Hand her.","Weiter, {n}.","Ich hab dich.","Komm."]}),
    rivale:Object.freeze({hart:["Zu langsam!","Heute nicht!","Aus dem Weg!","Friss meinen Staub!","Du stirbst hinten, {n}!"], treu:["Nicht mit mir, {n}!","Du kommst nicht vorbei!","Heute nicht.","Genug, {n}!"], still:["Zu spät.","Adieu, {n}.","Schon vorbei.","Du siehst mich nur noch."]}),
    eigen:Object.freeze({hart:["Ich mach mein Ding!","Spar dir den Befehl!","Ich fahr, wie ich will!","Nicht mit mir!"], treu:["Ich mach mein Ding!","Vertraut mir!","Anders, aber richtig!","Lasst mich!"], still:["Ich mach mein Ding.","Mein Weg.","Nein.","Später vielleicht."]}),
    team:Object.freeze({hart:["In meinen Windschatten!","Hinter mich, {n}!","Ich brech den Wind!","Klemm dich dran!"], treu:["In meinen Windschatten!","Ich trag dich, {n}.","Spar deine Kraft!","Hinter mich, ich führ."], still:["Häng dich rein.","Mein Schatten, {n}.","Ich führ.","Bleib hinter mir."]}),
  });
  // Deterministisch aus Saat, Fahrer und Zeit; dieselbe Zeile nicht zweimal kurz hintereinander (`zuletzt`, neueste hinten).
  function zfSwSpruch(art,persKey,zahl,zuletzt){
    const liste=ZF_SW_SPRUCH[art][ZF_SW_TON[persKey]||"hart"];
    let i=Math.floor(zahl*liste.length)%liste.length;
    for(let k=0;k<liste.length&&zuletzt.includes(liste[i]);k++)i=(i+1)%liste.length;
    return liste[i];
  }
  const zfSwRn=new WeakMap(), zfSwZ=new WeakMap();   // Rennen (Schluessel LAEUFER) und Laeufer
  function zfSwRennen(){ let R=zfSwRn.get(LAEUFER); if(!R){ R={ruf:null,sperre:0,zuletzt:[],satz:null,einbruch:null,jubel:null,jubelFertig:false,vorn:new Map(),gesagt:new Set()}; zfSwRn.set(LAEUFER,R); } return R; }
  function zfSwVon(u){ let z=zfSwZ.get(u); if(!z){ z={stufe:0,leer:false,ziel:null,hopp:0}; zfSwZ.set(u,z); } return z; }
  const zfSwStufe=(u)=>zfSwVon(u).stufe;
  const zfSwSek=()=>rennT/Math.max(1e-6,zfSimVon(1));   // Anzeige-Sekunden
  // Ein Ruf: nur einer gleichzeitig (1,8 s) und kurze Pause danach; `grund` ist der Klartextsatz unten, wenn der Rufer gefilmt wird.
  function zfSwRuf(u,o,art){
    if(stumm||!u||u.fertig!=null||u.raus)return false;
    const R=zfSwRennen();
    if((R.ruf&&rennT<R.ruf.bis)||rennT<R.sperre)return false;
    const zahl=kernHash(zfRfSaat0,chaNamenZahl(u.n),Math.floor(rennT*10)+art.length*97);
    const roh=zfSwSpruch(art,zfBzPers(u).key,zahl,R.zuletzt), t=roh.replace("{n}",o?o.n:"");
    R.zuletzt.push(roh); if(R.zuletzt.length>ZF_SW.rufMerken)R.zuletzt.shift();
    R.ruf={u,o:o||null,art,t,t0:rennT,bis:rennT+zfSimVon(ZF_SW.rufS),gesehen:false}; R.sperre=R.ruf.bis+zfSimVon(ZF_SW.rufPause);
    const n=o?o.n:"";
    R.satz={id:u.id,bis:rennT+zfSimVon(ZF_SW.satzS),t:art==="eigen"?"Eigensinnig: "+u.n+" fährt gegen die Anweisung los":art==="rivale"?"Rivalen: "+u.n+" geht an "+n+" vorbei":art==="team"?"Teamarbeit: "+u.n+" führt für "+n:art==="hilfe"?"Freunde: "+u.n+" hilft "+n+" auf":"Freunde: "+u.n+" hält "+n+" bei der Stange"};
    return true;
  }
  // Aus zfBzMelde (61-12): eine Beziehungs-Lage wurde gerade gerechnet (Kontakt, Mitgehen, Abloesung ...). Freunde rufen, Rivalen spotten.
  function zfSwBeziehung(a,b,art,w){
    if(art==="sturz"||art==="raus"||art==="abprall")return;   // Stoss und Sturz haben ihre eigene Meldung
    if(w<0){ zfSwRuf(a,b,"rivale"); return; }
    zfSwRuf(a,b,art==="hilfe"?"hilfe":"freund");
  }
  // Schritt (64-06, stepZeitfahren): Stufen, Einbruch-Moment, Zieleinlauf, Ueberholen unter Rivalen, Fuehren fuer den Mitspieler.
  function zfSwSchritt(){
    if(stumm||!zfIso()||!LAEUFER.length)return;
    const R=zfSwRennen(), M=zfKoMeter(), faehrt=[];
    for(const u of LAEUFER){
      const z=zfSwVon(u), rf=u.reserveMax>0?Math.max(0,u.reserve/u.reserveMax):1;
      if(u.fertig!=null){ if(!z.ziel)z.ziel={rf,leer:!!u.leer,stufe:z.stufe,t:rennT}; continue; }
      if((u.startT||0)>rennT||u.raus)continue;
      z.stufe=zfSwStufeVon(rf,!!u.leer,z.stufe); faehrt.push(u);
      if(u.leer&&!z.leer&&bahnFokusAuto){
        const reihe=bahnRangliste().reihe, i=reihe.findIndex((x)=>x.id===u.id);
        if(u.id===bahnFokus||(i>=0&&i<reihe.length*2/3))R.einbruch={id:u.id,n:u.n,bis:rennT+zfSimVon(ZF_SW.einbruchS)};
      }
      z.leer=!!u.leer;
    }
    // Rivalen: wer gerade an einem Rivalen in unmittelbarer Naehe vorbeizieht
    for(let i=0;i<faehrt.length;i++)for(let j=i+1;j<faehrt.length;j++){
      const a=faehrt[i], b=faehrt[j], key=a.id*64+b.id, s=a.pos>b.pos?1:-1, alt=R.vorn.get(key); R.vorn.set(key,s);
      if(alt!=null&&alt!==s&&Math.abs(a.pos-b.pos)*M<=ZF_SW.ueberholM&&zfBzPaarWert(a,b)<0)zfSwRuf(s>0?a:b,s>0?b:a,"rivale");
    }
    // Teamspieler fuehrt fuer den Kapitaen (R7-Gruppen): einmal je Fahrer und Etappe
    const gruppen=zfRfR7Feld();
    if(gruppen)for(const g of gruppen){
      const f=g.mitglieder[0]; if(!f||!f.fuehrt)continue;
      const u=LAEUFER.find((x)=>x.id===f.id); if(!u||R.gesagt.has(u.id)||ZF_SW_TON[zfBzPers(u).key]!=="treu")continue;
      const hinten=g.mitglieder.slice(1).map((m)=>LAEUFER.find((x)=>x.id===m.id)).filter((o)=>o&&o.seite===u.seite&&(u.pos-o.pos)*M<=ZF_SW.teamM);
      const ziel=hinten.find((o)=>{ const r=zfRolleVon(o); return r&&r.kap; })||hinten[0];
      if(ziel&&zfSwRuf(u,ziel,"team"))R.gesagt.add(u.id);
    }
    // Etappensieger: im Massenstart der Erste an der Linie, im Einzelstart der Schnellste, sobald alle im Ziel sind
    if(!R.jubelFertig){
      let s=null;
      if(zfRfGridAn())s=rennFertig[0]||null;
      else if(LAEUFER.every((u)=>u.fertig!=null||u.raus))s=bahnRangliste().reihe[0]||null;
      if(s&&!s.raus){ R.jubelFertig=true; R.jubel={id:s.id,n:s.n,ms:jetztMs()}; if(bahnFokusAuto)bahnFokus=s.id; }
    }
  }
  // Regie (64-06): der Einbrechende bekommt eine eigene Einstellung von gut drei Sekunden. Regel 2.5: schneidet gewoehnliche Lagen ab, nie einen Zieleinlauf.
  function zfSwRegie(fahrende){
    const R=zfSwRn.get(LAEUFER);
    if(R&&R.jubel&&zfSwJubelAktiv())return {id:R.jubel.id,duell:null,regel:2.5,art:"jubel",grund:R.jubel.n+" gewinnt die Etappe"};   // der Sieger bleibt im Bild, solange er jubelt
    const e=R&&R.einbruch; if(!e||rennT>=e.bis)return null;
    if(!fahrende.some((u)=>u.id===e.id))return null;
    return {id:e.id,duell:null,regel:2.5,art:"einbruch",grund:e.n+" bricht ein: die Kraft ist weg"};
  }
  const zfSwJubelAktiv=()=>{ const R=zfSwRn.get(LAEUFER); return !!(R&&R.jubel&&jetztMs()-R.jubel.ms<ZF_SW.jubelMs); };
  const zfSwJubelAuf=(id)=>{ const R=zfSwRn.get(LAEUFER); return !!(R&&R.jubel&&R.jubel.id===id&&zfSwJubelAktiv()); };
  // Klartextsatz (61-09) fuer den Gefilmten: Grund statt nur Stand. Leer = der bisherige Satz.
  function zfSwSatz(u){
    const R=zfSwRn.get(LAEUFER); if(!R||!u)return "";
    if(R.jubel&&R.jubel.id===u.id&&zfSwJubelAktiv())return R.jubel.n+" gewinnt die Etappe";
    if(R.einbruch&&R.einbruch.id===u.id&&rennT<R.einbruch.bis)return R.einbruch.n+" bricht ein: die Kraft ist weg";
    if(R.satz&&R.satz.id===u.id&&rennT<R.satz.bis)return R.satz.t;
    if(zfSwHumpelt(u))return "Verletzt: "+u.n+" humpelt weiter";
    return "";
  }
  const zfSwHumpelt=(u)=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&momentVerletzt.has(u.n)&&!zfVmStuerzt(u);
  // ---- KOERPERHALTUNG (65-02): Zusatz-Winkel und Stauchung um den Fusspunkt. `bl` = Blickrichtung im Bild (zfIsoBlick), damit "vorgebeugt" immer in Laufrichtung ist.
  // Wanken ist eine Drehung um die Fuesse (kein Rutschen); der humpelnde Schritt sackt auf einem Bein ab und haengt im Schrittzyklus.
  function zfSwHaltung(u,blTx,sk){
    const z=zfSwVon(u), dir=blTx>0.25?1:(blTx<-0.25?-1:0), T=zfSwSek();
    const aus={w:0,h:1,dy:0,phase:0};
    if(u.fertig!=null){
      const e=z.ziel, R=zfSwRn.get(LAEUFER);
      if(R&&R.jubel&&R.jubel.id===u.id){ const a=(jetztMs()-R.jubel.ms)/ZF_SW.jubelMs; if(a<1)aus.dy=-Math.abs(Math.sin(a*6*3.14159))*11*sk; return aus; }
      if(e&&(e.leer||e.rf<ZF_SW.ende)){ const atem=Math.sin(T*3.6+u.id); aus.w=(dir||1)*0.24; aus.h=0.84+atem*0.015; }
      return aus;
    }
    if((u.startT||0)>rennT||u.raus)return aus;
    const st=z.stufe;
    aus.w=dir*[0,0.04,0.2,0.3][st]; aus.h=[1,0.99,0.93,0.88][st];
    if(st>=2){ const wanken=Math.sin(T*3.1+u.id*1.7); aus.w+=wanken*(st===3?0.10:0.065); }
    if(zfSwHumpelt(u)){
      const p=((u.vizSchritt%1)+1)%1, absacken=p<0.5?Math.sin(p*6.28318):0;
      aus.dy+=absacken*4*sk; aus.w+=absacken*0.11*(dir||1); aus.phase=Math.sin(p*6.28318)*0.13;
    }
    return aus;
  }
  // ---- ATEM, SCHWEISS, RUF: je Figur vormerken (65-02), nach allen Figuren zeichnen
  const zfSwListe=[];
  function zfSwMarke(u,x,y,sk,arg,blTx){ zfSwListe.push({u,x,y,sk,arg,blTx}); }
  let zfSwHover=null, zfSwHoerer=false;
  function zfSwVerdrahten(){
    if(zfSwHoerer||!cv||!cv.addEventListener)return; zfSwHoerer=true;
    cv.addEventListener("mousemove",(ev)=>{
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height){ zfSwHover=null; return; }
      const mx=(ev.clientX-r.left)*(W/r.width), my=(ev.clientY-r.top)*(H/r.height), fig=64*zfIsoFigur();
      const t=zfSwListe.length?zfSwListe:zfSwTreffer;
      const q=t.find((m)=>Math.abs(mx-m.x)<fig*0.3&&my<m.y+20&&my>m.y+16-fig);
      zfSwHover=q?q.u.id:null;
    });
    cv.addEventListener("mouseleave",()=>{ zfSwHover=null; });
  }
  let zfSwTreffer=[];
  function zfSwPost(textF){
    zfSwVerdrahten();
    const R=zfSwRennen(), T=zfSwSek(), liste=zfSwListe.splice(0,zfSwListe.length);
    zfSwTreffer=liste;
    ctx.save();
    for(const q of liste){
      const u=q.u, z=zfSwVon(u), s=q.sk, dir=q.blTx<-0.25?-1:1;
      const fertig=u.fertig!=null, erschoepftImZiel=fertig&&z.ziel&&(z.ziel.leer||z.ziel.rf<ZF_SW.ende)&&rennT-z.ziel.t<zfSimVon(12);
      const st=fertig?(erschoepftImZiel?2:0):((u.startT||0)>rennT||u.raus?0:z.stufe);
      if(st<1)continue;
      const kopf=(st>=2?24:28)*s, mx=q.x+dir*9*s, my=q.y+16-kopf-9*s;
      for(let k=0;k<3;k++){
        const f=(((T*(st>=2?1.5:1.0)+k/3+u.id*0.37)%1)+1)%1;
        ctx.globalAlpha=(1-f)*(st>=2?0.95:0.75);
        ctx.fillStyle="#eef4fa"; ctx.strokeStyle="rgba(40,50,70,.55)"; ctx.lineWidth=Math.max(1,0.5*s);
        ctx.beginPath(); ctx.arc(mx+dir*f*13*s,my-f*7*s,(2+f*4.4)*s*(st>=2?1.15:0.9),0,6.283); ctx.fill(); ctx.stroke();
      }
      const tropfen=st>=3?3:st;
      for(let k=0;k<tropfen;k++){
        const f=(((T*0.9+k*0.43+u.id*0.61)%1)+1)%1, sx=q.x-dir*(6+k*5)*s*(k%2?-1:1), sy=q.y+16-(kopf+14*s)+f*16*s;
        ctx.globalAlpha=1-f; ctx.fillStyle="#8fd0ff"; ctx.strokeStyle="#1c4670"; ctx.lineWidth=Math.max(0.8,0.3*s);
        ctx.beginPath(); ctx.moveTo(sx,sy-3.2*s); ctx.quadraticCurveTo(sx+1.9*s,sy,sx,sy+1.4*s); ctx.quadraticCurveTo(sx-1.9*s,sy,sx,sy-3.2*s); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
    zfSwJubelZeichnen(liste);
    zfSwRufZeichnen(liste,textF);
  }
  function zfSwJubelZeichnen(liste){
    const R=zfSwRn.get(LAEUFER); if(!R||!R.jubel||!zfSwJubelAktiv())return;
    const q=liste.find((m)=>m.u.id===R.jubel.id); if(!q)return;
    const a=(jetztMs()-R.jubel.ms)/ZF_SW.jubelMs, s=q.sk;
    ctx.save();
    zeichneFxBild("fx_konfetti",q.x,q.y+16-48*s,(a*2.2)%1,null,Math.max(1,s*1.3));
    const farben=["#ffd23a","#ff6a5a","#6ad0ff","#7fe07f","#f4f0e0"];
    for(let i=0;i<44;i++){
      const h=kernHash(i,q.u.id,11), h2=kernHash(i,q.u.id,23), f=((a*2.4+h2)%1);
      ctx.globalAlpha=1-f*0.6; ctx.fillStyle=farben[i%farben.length];
      ctx.fillRect(q.x+(h-0.5)*70*s+Math.sin(f*9+i)*4*s,q.y+16-(74-f*60)*s,4.2*s,2.6*s);
    }
    ctx.restore();
  }
  function zfSwRufZeichnen(liste,textF){
    const R=zfSwRennen(), r=R.ruf; if(!r||rennT>=r.bis||rennT<r.t0)return;
    const q=liste.find((m)=>m.u.id===r.u.id);
    const drin=q&&q.x>20&&q.x<W-20&&q.y>60&&q.y<H-60;
    if(!drin){ if(!r.gesehen){ R.ruf=null; R.sperre=0; R.satz=null; } return; }   // Sprecher nicht im Bild: kein Ruf (der Platz wird frei)
    r.gesehen=true;
    const rest=(r.bis-rennT)/(r.bis-r.t0), top=zfSpezOben(q.arg||r.u,q.y,q.sk);
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    const fs=Math.max(20,Math.round(H*0.033)); ctx.font="800 "+fs+"px "+ZF_SCHRIFT;
    const w=Math.ceil(ctx.measureText(r.t).width)+fs, h=Math.round(fs*1.5);
    const pl=zfEtikPlatz(q.x,w,Math.round(top-h-fs*0.9),h), cx=pl.cx, y0=pl.y0;
    const rand=r.art==="rivale"?"#ff6a58":r.art==="eigen"?"#e8b33c":"#8fe0a0";
    ctx.globalAlpha=rest<0.2?rest*5:1;
    ctx.fillStyle="rgba(12,14,22,.94)"; ctx.strokeStyle=rand; ctx.lineWidth=2.4;
    zfRundRechteck(cx-w/2,y0,w,h,h/2.4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx-7,y0+h); ctx.lineTo(q.x,Math.max(y0+h+6,top)); ctx.lineTo(cx+7,y0+h); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle="#f8f2e2"; textF.call(ctx,r.t,cx,y0+h/2+1);
    ctx.restore();
  }
  // Sonde (nur Messung/Aufnahme)
  function zfSwStand(qa){
    if(qa&&qa.humpeln)momentVerletzt.add(qa.humpeln);   // Messhebel nur fuer die Aufnahme: Humpeln-Bild ohne Verletzungswurf
    const R=zfSwRn.get(LAEUFER);
    return {ruf:R&&R.ruf&&rennT<R.ruf.bis?{id:R.ruf.u.id,n:R.ruf.u.n,art:R.ruf.art,t:R.ruf.t,gesehen:R.ruf.gesehen}:null, einbruch:R&&R.einbruch&&rennT<R.einbruch.bis?R.einbruch.id:null, jubel:R&&R.jubel?R.jubel.id:null, jubelAktiv:zfSwJubelAktiv(), jubelAlter:R&&R.jubel?Math.round(jetztMs()-R.jubel.ms):null,
      laeufer:LAEUFER.map((u)=>({id:u.id,n:u.n,stufe:zfSwVon(u).stufe,humpelt:zfSwHumpelt(u)}))};
  }
