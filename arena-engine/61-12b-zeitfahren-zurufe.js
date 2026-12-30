  // ==================== ZURUFE IM ZEITFAHREN: ANSCHLUSS AN DEN GEMEINSAMEN KERN (30.12., 20-10, docs/regeln/eingriffe-zurufe.md) ====================
  // NUR in der Rundfahrt. Feld-Etappen: Angriff!, Bleib im Feld!, Opfere dich! und drei Haltungen. Zeitfahr-Etappe: Volles Risiko!. Die Rufe greifen in Entscheidungen ein, die die Fahrer ohnehin
  // treffen (R6 Angriff/Mitgehen/Jagd, R7 Fuehrungsarbeit); der Preis kommt aus dem Rennen selbst (Kraft in dritter Potenz, Luecke, Rutscher). Ohne Regel ist jeder Faktor exakt 1.
  const ZF_ZR=Object.freeze({
    tempoHaltung:1.03, tempoKraftMin:0.35, freiAngriff:1.5,
    opferAus:0.15, opferNah:1.2, opferWeit:4, opferZieh:1.08, opferWarte:0.96, opferJagd:1.07, jagdAbM:6,
    feldBis:0.88, zuSpaetAb:0.93,
    risikoTempo:1.05, rutschP:0.34, rutschTempo:0.45, rutschS:1.6,
    kiKraft:0.6
  });
  const ZF_ZR_FELD=Object.freeze({angriff:"Angriff!", feld:"Bleib im Feld!", opfern:"Opfere dich!"});
  const ZF_ZR_ZEIT=Object.freeze({risiko:"Volles Risiko!"});
  const ZF_ZR_HALTUNG=Object.freeze({kapitaen:"Für den Kapitän", tempo:"Tempo machen", frei:"Freie Fahrt"});
  const ZF_ZR_MARKE=Object.freeze({angriff:["ANGRIFF","#ff8c1e"], feld:["IM FELD","#8cc8ff"], opfern:["OPFERT SICH","#d9a8ff"], risiko:["RISIKO","#ff5a4d"]});
  const zfZrW=new WeakMap();         // je Laeufer (nur diese Etappe): {halt, opfer, risiko, rutschBis, sektor, rutschT}
  const zfZrVon=(u)=>{ let s=zfZrW.get(u); if(!s){ s={halt:false,opfer:false,risiko:false,rutschBis:0,sektor:null,rutschT:-99}; zfZrW.set(u,s); } return s; };
  const zfZrS=(u)=>zrAn()?zfZrW.get(u):null;
  const zfZrHaelt=(u)=>{ const s=zfZrS(u); return !!(s&&s.halt&&u.pos<ZF_ZR.feldBis); };
  const zfZrOpfert=(u)=>{ const s=zfZrS(u); return !!(s&&s.opfer&&zfRfR6Rf(u)>=ZF_ZR.opferAus&&!u.leer); };
  const zfZrHaltung=(seite)=>zrAn()?zrHaltung(seite):"kapitaen";
  const zfZrKapitaen=(seite)=>LAEUFER.find(o=>o.seite===seite&&zfRfSlot.get(o)===0)||LAEUFER.find(o=>o.seite===seite)||null;
  // schwerer Abschnitt fuer "Volles Risiko": Kurve, Abfahrt oder Belag
  function zfZrSchwer(pos){
    for(const z of (BA().gelaende||[]))if((z.art==="kurve"||z.art==="abfahrt")&&pos>=z.von&&pos<=z.bis)return z;
    for(const z of (BA().belag||[]))if(pos>=z.von&&pos<=z.bis)return z;
    return null;
  }
  // Co-Trainer: feste Lage-Regeln (Kern fragt hoechstens einmal je Anzeige-Sekunde)
  function zfZrKi(seite,rufe){
    const eigen=LAEUFER.filter(u=>u.seite===seite&&u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&u.pos>0.05&&u.pos<0.86); if(!eigen.length)return;
    if(!zfRfGridAn()){
      // Zeitfahren: auf einem schweren Abschnitt mit guten Nerven alles riskieren
      const u=eigen.find(o=>!zfZrVon(o).risiko&&chaWert(kontaktSpielerMap.get(o),"NER")>=60&&zfZrSchwer(o.pos)); if(u)rufe({art:"zuruf",befehl:"risiko",n:u.n});
      return;
    }
    const lebt=LAEUFER.filter(u=>u.fertig==null&&!u.raus), spitze=Math.max(...lebt.map(u=>u.pos)), vorn=Math.max(...eigen.map(u=>u.pos));
    if((spitze-vorn)*zfRfL()>ZF_ZR.jagdAbM){
      const kap=zfZrKapitaen(seite), helfer=eigen.filter(u=>u!==kap&&!zfZrOpfert(u)&&zfRfR6Rf(u)>=ZF_ZR.kiKraft).sort((a,b)=>zfRfR6Rf(b)-zfRfR6Rf(a))[0];
      if(helfer&&rufe({art:"zuruf",befehl:"opfern",n:helfer.n}))return;
      rufe({art:"haltung",befehl:"tempo"}); return;
    }
    const R=zfRfR6Rennen();
    const lage=(u)=>R.lagen.some(l=>u.pos>=l.von&&u.pos<=l.bis);
    const angreifer=eigen.filter(u=>!zfRfR6Von(u).atk&&!zfZrHaelt(u)&&zfRfR6Rf(u)>=ZF_ZR.kiKraft&&lage(u)).sort((a,b)=>zfRfR6Von(b).nei-zfRfR6Von(a).nei)[0];
    if(angreifer&&rufe({art:"zuruf",befehl:"angriff",n:angreifer.n}))return;
    // Ist ein eigener Fahrer mit Abstand vorn, sollen die anderen sparen
    const erster=eigen.slice().sort((a,b)=>b.pos-a.pos)[0], fremd=lebt.filter(u=>u.seite!==seite).sort((a,b)=>b.pos-a.pos)[0];
    if(erster&&fremd&&(erster.pos-fremd.pos)*zfRfL()>4){
      const u=eigen.find(o=>o!==erster&&!zfZrHaelt(o)&&zfRfR6Rf(o)<0.75); if(u)rufe({art:"zuruf",befehl:"feld",n:u.n});
    }
  }
  ZR_ANSCHLUSS["time-trial"]={
    aktiv:()=>zfRfAn(),
    saat:()=>zfRfSaat0, abschnitt:()=>zfRfIdx, abschnittName:()=>"Etappe "+(zfRfIdx+1)+" von "+ZF_RF_ETAPPEN_N+(zfRfGridAn()?" · Straße":" · Zeitfahren"),
    uhr:()=>rennT, simVon:(s)=>zfSimVon(s), anzeigeS:(t)=>bahnRealSek(t),
    pause:()=>!!zfRfTafel||rennT<=0, vorbei:()=>!!done&&zfRfIdx>=ZF_RF_ETAPPEN_N-1,
    figuren:()=>LAEUFER,
    liste:(seite)=>LAEUFER.filter(u=>u.seite===seite).sort((a,b)=>(zfRfSlot.get(a)??9)-(zfRfSlot.get(b)??9)),
    figur:(seite,n)=>LAEUFER.find(o=>o.seite===seite&&o.n===n)||null,
    spieler:(u)=>kontaktSpielerMap.get(u), kapitaen:(seite)=>zfZrKapitaen(seite),
    karte:(u)=>({kraft:Math.round(zfRfR6Rf(u)*100), fertig:u.fertig!=null, raus:!!u.raus}),
    befehle:()=>zfRfGridAn()?ZF_ZR_FELD:ZF_ZR_ZEIT, alleBefehle:{...ZF_ZR_FELD,...ZF_ZR_ZEIT},
    haltungen:()=>zfRfGridAn()||zfRfTafel||rennT<=0?ZF_ZR_HALTUNG:null, haltungStandard:"kapitaen",
    naturell:(b,w)=>b==="angriff"?{ja:w("EHR")>=65||w("AGG")>=65,nein:w("NER")<=35}
      :b==="feld"?{ja:w("TEA")>=65,nein:w("EHR")>=70||w("RAM")>=70}
      :b==="opfern"?{ja:w("TEA")>=65||w("LOY")>=65,nein:w("EHR")>=70||w("RAM")>=70}
      :{ja:w("EHR")>=65||w("AGG")>=65,nein:w("NER")<=35},
    grund:(u,befehl,t,wirken)=>{
      if(u.fertig!=null||u.raus)return "schon im Ziel"; if((u.startT||0)>t)return "noch nicht gestartet";
      if(!wirken&&u.pos>ZF_ZR.zuSpaetAb)return "gleich im Ziel";   // bis der Ruf wirkt (1 s), waere er sonst zu spaet
      if(!wirken&&befehl==="angriff"&&(u.leer||zfRfR6Rf(u)<ZF_RF_R6.kraftEnde))return "zu leer";
      return null;
    },
    wirke:(u,befehl)=>{
      const s=zfZrVon(u);
      if(befehl==="angriff"){
        const v=zfRfR6Von(u); s.halt=false; s.opfer=false;
        v.atk={art:"angriff",t0:rennT,bis:rennT+zfSimVon(ZF_RF_R6.dauerS),lage:{id:"ruf",typ:"aus",ort:"auf Zuruf"},mit:null,gruppe:[u],jagdGeprueft:false,ruf:true}; v.n++;
      } else if(befehl==="feld"){ s.halt=true; s.opfer=false; zfRfR6Von(u).atk=null; }
      else if(befehl==="opfern"){ s.opfer=true; s.halt=false; zfRfR6Von(u).atk=null; }
      else if(befehl==="risiko"){ s.risiko=true; s.sektor=null; }
    },
    ki:zfZrKi,
    // Wer selbst ruft, braucht das ganze Rennen: das Best-of (64-12, vorab gerechnet) ueberspringt Rufgelegenheiten. Der Umschalter bleibt, nichts wird gemerkt.
    vorRuf:()=>{ zfBoModus=true; if(zfBo){ zfBo.halt=0; zfBo.karte=null; } zfBoKnopfPflegen(); },
    zeige:({seite,u,wort,hoert,quelle,uebrig})=>{
      const kurz=VEREIN[seite]?VEREIN[seite].kurz:"", wer=u||zfZrKapitaen(seite);
      zfRfR6Ereignis(zfRfR6Rennen(),"angriff",wer,"Zuruf",u?(hoert?u.n+": "+wort:u.n+" hört nicht"):"Team: "+wort,[["Befehl",wort],["Team",kurz],["Rufe übrig",String(uebrig)]]);
      feedEreignis(seite,(quelle==="manager"?"Zuruf":"Co-Trainer")+": "+(u?u.n+" · ":"")+wort+(hoert?"":" (hört nicht)"));
      if(u){
        if(!hoert){ if(zfIso())zfSwRuf(u,null,"eigen"); schwebe({...laeuferSchwebeXY(u,-34),txt:"HÖRT NICHT",life:2.0,_laeufer:u.id}); }
        else schwebe({...laeuferSchwebeXY(u,-34),txt:wort,life:1.8,crit:true,_laeufer:u.id});
      }
    }
  };
  // Jeder Rechenschritt (64-02, vor R6): Rufe und Co-Trainer (Kern), dann die Rutscher bei vollem Risiko
  function zfZrSchritt(){
    if(disc!=="time-trial"||!zrAn())return;
    zrSchritt();
    for(const u of LAEUFER){
      const s=zfZrW.get(u); if(!s||!s.risiko||u.fertig!=null||u.raus)continue;
      const z=zfZrSchwer(u.pos); if(!z||s.sektor===z)continue; s.sektor=z;
      const ner=chaWert(kontaktSpielerMap.get(u),"NER");
      if(kernHash(zfRfSaat0,chaNamenZahl(u.n),Math.round(z.von*1000)+zfRfIdx*31)<ZF_ZR.rutschP*(1.3-ner/130)){
        s.rutschBis=rennT+zfSimVon(ZF_ZR.rutschS); s.rutschT=rennT;
        if(!stumm){ schwebe({...laeuferSchwebeXY(u,-34),txt:"rutscht!",life:1.6,crit:true,_laeufer:u.id}); feedEreignis(u.seite,u.n+" verliert beim vollen Risiko die Linie und rutscht."); }
      }
    }
  }
  // Tempo (63-07) und Verbrauch (64-02): ohne Regel exakt 1
  function zfZrTempo(u){
    if(!zrAn()||disc!=="time-trial")return 1;
    const s=zfZrW.get(u);
    let f=1;
    if(zfRfGridAn()&&zfZrHaltung(u.seite)==="tempo"&&zfRfR6Rf(u)>ZF_ZR.tempoKraftMin)f*=ZF_ZR.tempoHaltung;
    if(!s)return f;
    if(s.rutschBis>rennT)return f*ZF_ZR.rutschTempo;
    if(s.risiko&&zfZrSchwer(u.pos))f*=ZF_ZR.risikoTempo;
    if(zfZrOpfert(u)){
      const k=zfZrKapitaen(u.seite), d=k&&k!==u&&k.fertig==null?(u.pos-k.pos)*zfRfL():ZF_ZR.opferNah;
      f*=d<ZF_ZR.opferNah?ZF_ZR.opferZieh:(d>ZF_ZR.opferWeit?ZF_ZR.opferWarte:1);
      // eine Gruppe ohne eigenes Team ist weg: nachjagen
      let eigenVorn=0, spitze=0; for(const o of LAEUFER){ if(o.fertig!=null)continue; if(o.pos>spitze)spitze=o.pos; if(o.seite===u.seite&&o.pos>eigenVorn)eigenVorn=o.pos; }
      if((spitze-eigenVorn)*zfRfL()>ZF_ZR.jagdAbM)f=Math.max(f,ZF_ZR.opferJagd);
    }
    return f;
  }
  const zfZrZehr=(u)=>{ const f=zfZrTempo(u); return f<=1?1:f*f*f; };
  // Vorrang (30.12.): solange ein Ruf frisch ist, schweigen Paar-Marken und fremde Sprechblasen in der Naehe des Gerufenen. Nur Anzeige.
  function zfZrNahFrisch(u){
    if(disc!=="time-trial"||!zrAn()||!u)return false;
    return LAEUFER.some(v=>{ const m=zrMarke(v); return m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.zeigS)&&Math.abs(v.pos-u.pos)*zfRfL()<=8; });
  }
  // Bild (61-12 zfRfSchattenAlle): in jeder Etappe; Zeichnung aus dem Kern, Fusspunkt und Etikett-Platz aus der Iso-Welt
  function zfZrZeichnen(liste){
    if(disc!=="time-trial"||!zrAn()||stumm)return;
    for(const e of liste){
      const [u,x,y,sk]=e; if(u.fertig!=null)continue;
      const s=zfZrW.get(u), m=zrMarke(u), rutsch=s&&s.rutschT>=0&&rennT<s.rutschT+zfSimVon(ZF_ZR.rutschS+0.6);
      const frisch=rutsch||(m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.zeigS)), dauer=s?(zfZrHaelt(u)?"feld":(zfZrOpfert(u)?"opfern":(s.risiko?"risiko":null))):null;
      if(!frisch&&!dauer)continue;
      const art=rutsch?"risiko":(frisch?m.befehl:dauer), mk=ZF_ZR_MARKE[art]; if(!mk)continue;
      const fh=52.5*sk, gehoert=!frisch||rutsch||m.hoert;
      zrZeichneMarke({x,fy:y+0.02*fh,fh,farbe:gehoert?mk[1]:"#9aa0ab",txt:rutsch?"RUTSCHT":(gehoert?mk[0]:"HÖRT NICHT"),frisch,alter:frisch?(rennT-(rutsch?s.rutschT:m.t))/zfSimVon(1.2):0,gehoert,
        etikett:(!(art==="angriff"&&gehoert&&zfRfR6Von(u).atk)&&zfIsoImBlick(u)&&zfFreiImBild(x,y,fh))?(w,h)=>{ const bx=Math.max(w/2+2,Math.min(W-w/2-2,x)), pl=zfEtikPlatz(bx,w,Math.round(y-fh*1.18-h),h); return {x:bx+pl.dx,y:Math.max(h,y-fh*1.18-h/2+pl.dy)}; }:null});
    }
  }
  // Regie (64-06): kurz nach einem Ruf gehoert die Kamera dem Gerufenen (bei "Opfere dich" mit dem Kapitaen)
  function zfZrRegie(fahrende){
    if(disc!=="time-trial"||!zrAn())return null;
    let best=null, bm=null;
    for(const u of fahrende){ const m=zrMarke(u); if(m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.kameraS)&&(!bm||m.t>bm.t)){ best=u; bm=m; } }
    if(!best)return null;
    const k=bm.befehl==="opfern"?zfZrKapitaen(best.seite):null, duell=k&&k!==best&&Math.abs(k.pos-best.pos)*zfRfL()<=4?k.id:null;
    return {id:best.id,duell,regel:5,art:"angriff",grund:"Zuruf · "+best.n+(bm.hoert?": "+(ZF_ZR_FELD[bm.befehl]||ZF_ZR_ZEIT[bm.befehl]):" hört nicht")};
  }
