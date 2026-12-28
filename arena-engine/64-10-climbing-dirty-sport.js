  // ==================== CLIMBING: STOEREN, SEIL HALTEN, WUT UND PAUSE AN DER WAND (28.12.) ====================
  // Anschluss an den Dirty-Sport-Baustein (20-07). Chris 27.12.: „keine Maschinen, sondern ein echtes Erlebnis“ -- wer klettert, entscheidet, haelt aus oder nicht.
  // Vier Szenen, immer nur EINE zur Zeit: Fingertritt (oder bewusst lassen), Seil fuer den Kollegen halten (oder weiterklettern), Wut nach dem Abrutschen,
  // Pause an der Wand, wenn die Kraft fehlt. Entschieden wird mit den Funktionen des Kerns (Wollen: Charakter und Beziehung, Koennen: Dreck-Eignungen, Wandrichter:
  // dsUrteil). Laeuft NUR mit `formatByDisciplineId.dirtySport="neu"`; ohne ruft niemand hinein und die Rechnung bleibt Zeichen fuer Zeichen.
  // Kein Kontakt ohne Naehe: getreten wird nur auf DEMSELBEN Abschnitt, direkt darueber. Eigener Zufall des Kerns (nie rr()). Bild: 65-05 (liest nur CANYON.ds).
  const CL_DS=Object.freeze({
    abS:3,                  // davor (Simulationssekunden) passiert nichts: erst sortiert sich das Feld
    ruheS:2.2,              // so lange nach dem Ende einer Szene beginnt keine neue
    maxSzenen:6, je:Object.freeze({tritt:2, verschont:1, seil:2, wut:2, pause:1}),
    pxM:36,                 // Motor-Punkte je Meter (Naehe im Kern)
    trittPx:40,             // so weit unter den Fuessen darf der andere haengen
    seilPx:190,             // so weit reicht das Seil zum Partner
    // Dauer der Szene im Bild (Simulationssekunden; mal Zeitdehnung 1,6 = Zuschauersekunden) und was sie die Beteiligten kostet (Welt-Sekunden).
    dauer:Object.freeze({tritt:1.8, verschont:1.3, seil:1.9, wut:1.4, pause:1.6}),
    treffAb:0.55,           // nach diesem Teil der Szene faellt die Entscheidung im Bild
    trittKostA:1.0, trittKostB:1.8, trittRes:0.07,
    haltKost:1.6, haltRes:0.04, haltSpart:0.5,
    wutKost:Object.freeze({schlaegt:1.4, haengt:1.0, flucht:0.5, faengt:0}), wutRes:0.05,
    pauseAb:0.24, pauseKost:3.0, pauseRes:0.14,
    kartenKost:3.0
  });
  const CL_DS_STEIL=Object.freeze({wand:1, kamin:1, leiter:1, dach:1, lippe:1});
  let CL_DS_EXPLIZIT=null;
  const clDsAn=()=>CL_DS_EXPLIZIT!=null?CL_DS_EXPLIZIT:dsAn();
  function canyonDsBau(){
    const Z=CANYON;
    if(!clDsAn())return;
    const c={
      saat:"climbing-ds|"+seed,
      ort:(u)=>{ const K=Z.K.get(u.id); return {x:K.x/CL_DS.pxM, y:K.y/CL_DS.pxM}; },
      frei:(u)=>{ const K=Z.K.get(u.id); return K.ziel==null&&K.pause<=0; },
      haeufigkeit:1, nahM:(CL_DS.seilPx+1)/CL_DS.pxM, rufM:(CL_DS.seilPx+1)/CL_DS.pxM, alleingang:false, aufgeben:false,
      // Der Tritt auf die Finger ist der einzige offene Kontakt an der Wand: immer verboten, sieht der Wandrichter ihn, gibt es Gelb.
      foul:()=>"heimlich", sehChance:()=>0.45,
      strafeS:()=>CL_DS.kartenKost/CANYON_P.tempo,
      schiri:(v)=>{ const K=Z.K.get(v.wer.id); if(!K||v.karte==="platzverweis")return false; if(v.karte==="zeitstrafe")K.dsStrafe=CL_DS.kartenKost; return true; }
    };
    const d=dsNeu(c);
    for(const u of LAEUFER){
      const p=kontaktSpielerMap.get(u)||{};
      dsFigur(d,u,{name:u.n, seite:u.seite, p, eig:u.eig});
    }
    Z.ds={d, sz:null, frei:CL_DS.abS, n:0, je:{}, paare:new Set(), log:[]};
  }
  const clDsNoch=(D,art)=>D.n<CL_DS.maxSzenen&&(D.je[art]||0)<CL_DS.je[art];
  const clDsBereit=(D,art)=>!D.sz&&rennT>=D.frei&&clDsNoch(D,art);
  // Eine Szene beginnt: A handelt, B ist der andere (oder null). `wende` faellt nach `treffAb`, `ende` raeumt auf.
  function clDsSzene(D,art,A,B,o){
    D.n++; D.je[art]=(D.je[art]||0)+1;
    const s={nr:D.n, art, a:A.u.id, b:B?B.u.id:-1, t:0, t0:rennT, dauer:CL_DS.dauer[art], getroffen:false, titel:o.titel, zeile:o.zeile, ergebnis:null, gut:true, karte:null, ausgang:null, wende:o.wende||null, ende:o.ende||null};
    D.sz=s; D.log.push(s);
    return s;
  }
  // Wartezeit an der Wand (Welt-Sekunden): verlaengert eine laufende Pause (Sturz, Abrutschen), statt sie zu ersetzen.
  function clDsHalt(K,welt,zustand){
    if(welt<=0||K.ziel!=null)return;
    if(K.pause<=0&&zustand)K.zustand=zustand;
    K.pause=Math.max(0,K.pause)+welt;
  }
  const clDsMelde=(typ,K,text,m)=>canyonMelde("ds_"+typ,K,text,"",m);
  // -------- 1) FINGERTRITT ODER LASSEN --------
  function clDsTritt(D,A,B){
    const d=D.d, paar=A.u.id+">"+B.u.id;
    if(D.paare.has(paar)||A.pause>0||B.pause>0)return false;
    D.paare.add(paar);
    const fa=dsVon(d,A.u), will=dsWille(d,A.u,B.u,"angriff");
    if(clDsNoch(D,"tritt")&&d.rr()<will){
      const sitzt=d.rr()<dsChance(d,A.u,B.u,"trick");
      clDsSzene(D,"tritt",A,B,{titel:"FINGERTRITT", zeile:A.u.n+" setzt "+B.u.n+" den Schuh auf die Finger",
        wende:(s)=>{
          dsReiz(d,"foul",A.u,B.u);
          if(sitzt){
            s.ergebnis=B.u.n+" rutscht ab!"; s.gut=false;
            clDsHalt(B,CL_DS.trittKostB); B.zustand="rutsch"; B.res=Math.max(.05,B.res-CL_DS.trittRes); B.gehalten=true;
            dsVerhindert(d,"stoerung",A.u,B.u,CL_DS.trittKostB/CANYON_P.tempo,null,null);
          } else { s.ergebnis=B.u.n+" krallt sich fest!"; }
          dsFrustMelde(d,B.u,sitzt?30:18,"check",A.u);
          const k=dsUrteil(d,A.u,"heimlich",B.u,{grund:"fingertritt",gewirkt:sitzt});
          if(k&&k!=="ermahnung"){ s.karte=k==="zeitstrafe"?"ZEITSTRAFE":"GELB"; if(A.dsStrafe){ clDsHalt(A,A.dsStrafe,"haengt"); A.dsStrafe=0; } }
          else if(k)s.karte="ERMAHNT";
          dsEreignis(d,"tackling",A.u,B.u,{ausgang:sitzt?"getroffen":"gehalten", dreckig:true});
          clDsMelde("tritt",A,A.u.n+" tritt "+B.u.n+" auf die Finger — "+s.ergebnis+(s.karte?" "+s.karte+" für "+A.u.n+".":""),B);
        }});
      clDsHalt(A,CL_DS.trittKostA,"tritt"); clDsHalt(B,0.6,"haelt_aus");
      return true;
    }
    // Bewusst lassen: er haette gekonnt (Lust oder offene Rechnung), tut es aber nicht.
    if(clDsNoch(D,"verschont")&&(fa.lust>=55||will>=0.15||dsSpannung(d,A.u,B.u)>=15)){
      const fair=dsSkrupel(fa)>=50;
      clDsSzene(D,"verschont",A,B,{titel:"FAIR GEBLIEBEN", zeile:A.u.n+" hat den Fuß schon über "+B.u.n+"s Fingern …",
        wende:(s)=>{ s.ergebnis=fair?"… und zieht ihn zurück: fair bleibt fair.":"… und lässt es: zu viele Augen."; dsEreignis(d,"rettung",A.u,B.u,{ausgang:"verschont", fair:true, retter:A.u, gerettet:B.u}); clDsMelde("verschont",A,A.u.n+" verschont "+B.u.n,B); }});
      clDsHalt(A,0.6,"tritt");
      return true;
    }
    return false;
  }
  // -------- 2) und 3) NACH EINEM ABRUTSCHEN ODER STURZ: Seil halten, Wut --------
  function canyonDsNachSturz(K,art){
    const D=CANYON.ds; if(!D)return;
    const d=D.d, f=dsVon(d,K.u);
    // Wie sehr es ihn trifft: ein Sturz mehr als ein Fehlgriff, Reizbare mehr.
    dsFrustMelde(d,K.u,art==="sturz"?45:art==="rutsch"?32:20,"selbst",null);
    // Zuerst der Partner: haelt er das Seil?
    if(art!=="fehlgriff"&&clDsBereit(D,"seil")){
      const P=K.partner.map(pu=>CANYON.K.get(pu.id)).find(p=>p.ziel==null&&(p.pause<=0||p.zustand==="rast")&&Math.hypot(p.x-K.x,p.y-K.y)<=CL_DS.seilPx);
      if(P){
        // In der Seilschaft greift man zu; loslassen ist die Ausnahme (Charakter und Beziehung ueber dsWille).
        const haelt=d.rr()<Math.min(.95,.45+dsWille(d,P.u,K.u,"schutz"));
        clDsSzene(D,"seil",P,K,{titel:haelt?"AM SEIL!":"ALLEIN GELASSEN", zeile:K.u.n+(art==="sturz"?" stürzt":" rutscht ab")+" — "+(haelt?P.u.n+" greift ins Seil":P.u.n+" sieht es und klettert weiter"),
          wende:(s)=>{
            const abstand=Math.hypot(P.x-K.x,P.y-K.y)/CL_DS.pxM;
            if(haelt){
              s.ergebnis=P.u.n+" hält das Seil: "+K.u.n+" ist sicher!";
              K.pause*=CL_DS.haltSpart; K.gehalten=true; K.res=Math.min(1,K.res+CL_DS.haltRes);
              dsVerhindert(d,"schutz",null,K.u,null,P.u,null);
              dsEreignis(d,"rettung",P.u,K.u,{ausgang:"gehalten", retter:P.u, gerettet:K.u, abstandM:abstand});
              if(d.frustAn)dsFrustBegegnung(d,"aufgerichtet",P.u,K.u,abstand,"seil");
              clDsMelde("seil",P,P.u.n+" hält "+K.u.n+" am Seil",K);
            } else {
              s.gut=false; s.ergebnis=K.u.n+": „Danke für nichts!“";
              dsFrustMelde(d,K.u,30,"allein",P.u); dsReiz(d,"spott",K.u,P.u);
              dsEreignis(d,"hilfe",P.u,K.u,{ausgang:"verweigert", abstandM:abstand});
              clDsMelde("allein",K,P.u.n+" hilft "+K.u.n+" nicht",P);
            }
          }});
        if(haelt){ clDsHalt(P,CL_DS.haltKost,"haelt"); P.res=Math.max(.05,P.res-CL_DS.haltRes); }
        return;
      }
    }
    // Sonst: was macht er mit dem Frust?
    if(clDsBereit(D,"wut")&&d.rr()<Math.min(.9,Math.max(.1,(f.reizbar-30)/50+(art==="sturz"?.2:0)))){
      const wie=f.reaktion==="antreiber"?"faengt":f.reaktion==="stiller"?"haengt":f.reaktion==="vulkan"||f.reizbar>=50?"schlaegt":"flucht";
      const satz={schlaegt:["WUT IM BAUCH", K.u.n+" schlägt mit der Faust gegen den Fels", "Das kostet Kraft."], haengt:["DER KOPF HÄNGT", K.u.n+" hängt reglos im Seil und starrt nach unten", "Der Kopf muss erst wieder mit."],
        flucht:["FLUCH AN DER WAND", K.u.n+": „Das gibt's doch nicht!“", "Abgeschüttelt, weiter."], faengt:["JETZT ERST RECHT", K.u.n+" klatscht in die Hände und packt wieder zu", "Die Wut wird zum Antrieb."]}[wie];
      clDsSzene(D,"wut",K,null,{titel:satz[0], zeile:satz[1], wende:(s)=>{
        s.ergebnis=satz[2]; s.gut=wie==="faengt";
        if(wie==="schlaegt")K.res=Math.max(.05,K.res-CL_DS.wutRes);
        if(wie==="faengt")K.res=Math.min(1,K.res+CL_DS.wutRes);
        dsEreignis(d,"ausbruch",K.u,null,{ausgang:wie, grund:"sturz"});
        clDsMelde("wut",K,satz[1]);
      }}).ausgang=wie;
      clDsHalt(K,CL_DS.wutKost[wie]);
    }
  }
  // -------- 4) PAUSE AN DER WAND --------
  // Willpower entscheidet, ob er sich noch durchbeisst; wer den Ueberblick hat (Awareness), uebernimmt sich nicht.
  function clDsPause(D,K){
    const d=D.d, paar="pause"+K.u.id;
    if(D.paare.has(paar))return false;
    D.paare.add(paar);
    const a=dsVon(d,K.u).p.a||{}, wert=(k)=>typeof a[k]==="number"?a[k]:50;
    if(d.rr()>=Math.min(.95,Math.max(.1,.55+(wert("awareness")-50)/100-(wert("will")-50)/110)))return false;   // er beisst sich durch
    const stark=wert("stamina")>=50;
    clDsSzene(D,"pause",K,null,{titel:"DIE ARME MACHEN ZU", zeile:K.u.n+" kann nicht mehr und hängt sich ins Seil",
      wende:(s)=>{ s.ergebnis=stark?"Arme ausschütteln, die Kraft kommt zurück.":"Durchatmen, aber viel Kraft kommt nicht wieder."; s.gut=stark;
        K.res=Math.min(1,K.res+CL_DS.pauseRes*(0.5+wert("stamina")/100)); clDsMelde("pause",K,K.u.n+" macht an der Wand Pause"); }});
    clDsHalt(K,CL_DS.pauseKost,"haengt");
    return true;
  }
  // Je Schritt: laufende Szene weiterfuehren, sonst eine neue Gelegenheit suchen.
  function canyonDsTakt(dt){
    const D=CANYON.ds; if(!D)return;
    const d=D.d;
    d.t+=dt;
    for(const f of d.figuren.values())f.frust*=Math.pow(.5,dt/DS.frust.halbwertS);
    const s=D.sz;
    if(s){
      s.t+=dt;
      if(!s.getroffen&&s.t>=s.dauer*CL_DS.treffAb){ s.getroffen=true; if(s.wende)s.wende(s); }
      if(s.t>=s.dauer){ D.sz=null; D.frei=rennT+CL_DS.ruheS; }
      return;
    }
    if(rennT<D.frei||D.n>=CL_DS.maxSzenen)return;
    const alle=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(K=>K.ziel==null);
    if(clDsNoch(D,"tritt")||clDsNoch(D,"verschont"))for(const A of alle){
      const sa=A.pfad[A.si];
      if(!CL_DS_STEIL[sa.typ]||A.pause>0||A.aussen)continue;
      for(const B of alle){
        if(B.u.seite===A.u.seite||B.pfad[B.si].id!==sa.id||B.pause>0||B.aussen)continue;
        const g=canyonLage(A)-canyonLage(B);
        if(g>2&&g<=CL_DS.trittPx&&A.y<B.y&&clDsTritt(D,A,B))return;
      }
    }
    if(clDsNoch(D,"pause"))for(const K of alle){
      const sk=K.pfad[K.si];
      if(K.pause<=0&&CL_DS_STEIL[sk.typ]&&sk.typ!=="lippe"&&K.res<CL_DS.pauseAb&&K.d>12&&clDsPause(D,K))return;
    }
  }
  // Mess- und Pruefzugriff: was im zuletzt gebauten Rennen passiert ist.
  function canyonDsStand(){
    const D=CANYON&&CANYON.ds; if(!D)return null;
    return {szenen:D.log.map(s=>({art:s.art, t:+s.t0.toFixed(2), a:s.a, b:s.b, titel:s.titel, zeile:s.zeile, ergebnis:s.ergebnis, karte:s.karte, ausgang:s.ausgang})),
      karten:D.d.karten.map(k=>({...k})), verhindert:D.d.verhindert.length};
  }
