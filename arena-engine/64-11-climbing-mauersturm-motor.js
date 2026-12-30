  // ==================== CLIMBING: MAUERSTURM (Rechnung) ====================
  // Format "Mauersturm" (30.12., docs/regeln/abnahme-arena.md "Mauersturm").
  // Chris, 30.12.: „3 + 4 oder 5 könnte ich mir vorstellen“, „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“ und
  // „mauersturm braucht dann aber gute interaktion zwishcen den spielern, und dass die sich überlegen was könnte man auf den gegner
  // drauf schmeißen oder so sonst wärs auf dauer doch lnagweilig. vllt noch das alle an einem seil bauen?“
  // NUR RECHNUNG: keine Buehne, keine Bilder. EIN Seil je Team: das ganze Team klettert, das ganze andere Team verteidigt von der
  // Krone, dann Tausch. Es zaehlt die Hoehe am Ende des Durchgangs. Im Spiel AUS, bis die Buehne gebaut ist
  // (Konstante MAUERSTURM_BUEHNE_GEBAUT in lib/resolve/climbing-mauersturm.ts); Tests und Messung: __arena.bahnFlags({climbingFormat:"mauersturm"}).
  //
  // WERTUNG in derselben Form wie jede Bahn: u.pos/u.hoch = Endhoehe/H, u.fertig = Zeit im eigenen Durchgang (nur oben angekommen),
  // Rangpunkte aus bahnRangliste() (Reihenfolge msWert), Teamstand = Summe der Hoehenmeter (msTeamstand).
  //
  // FAIRNESS: ein Kraftvorrat je Kletterer, aber VOR dem Spiel geteilt (Anteil `wurfAnteil` fuers Werfen, Rest fuer die Wand), so ist die
  // Reihenfolge egal. Wer sich im ersten Durchgang verletzt, klettert nicht weiter, verteidigt aber trotzdem (sonst haette nur Heim
  // Nachteil). Wurfvorrat je Durchgang, fuer beide Seiten gleich und mit der Zahl der Verteidiger skaliert.
  //
  // SEIL: Kette in Slot-Reihenfolge, Nachbarn hoechstens 3 m. Wer verletzt ist oder abgeschnitten wurde, faellt aus der Kette (die
  // Kette wird dort getrennt, nicht neu geknuepft). Wer oben ist, bleibt am Seil und ist Anker.
  //
  // PROTOKOLL (fuer die spaetere Buehne und den Test): jeder Eintrag {t, phase (1|2), art, a, z, b, ax, ay, zx, zy, abstand}; a = Akteur
  // (id), z = Ziel (id), b = Partner (sonst -1), Orte in Metern (x quer, y Hoehe), abstand = Abstand, der den Kontakt erlaubt hat.
  // Kontakte nur bei echter Naehe.
  const MS_P_STANDARD={
    hoehe:12, absaetze:[4,8], dauer:50, pause:1.5,          // Wand in m, je Durchgang hoechstens 50 s
    seil:3,                                                  // hoechstens 3 m zwischen Nachbarn im Seil
    spur:0.8,                                                // Quer-Abstand der Kletterlinien in m
    leiter:[8.6,11.4],                                       // hier steht man auf der Leiter (reicht bis an die Mauerkrone)
    // Griffe je Sekunde: m/s = sockel + spanne * Mix/100
    tempoSockel:-0.17, tempoSpanne:0.75, tempoMin:0.04,     // steil: die Besseren sollen meistens gewinnen (Rangtreue)
    // Gesamt-Faktor aufs Tempo, je Kopf ueber 2 etwas hoeher (mehr Verteidiger, laengeres Seil): oben ankommen soll spannend oft gelingen.
    // Faktor statt Sockel, damit die Verhaeltnisse zwischen den Kletterern bleiben; die Durchgangszeit bleibt 50 s.
    tempoFaktor:1.14, tempoFaktorJeKopf:0.025,
    // Mischungen und Fehlgriff-Zahlen sind auf die Matrix abgestimmt (docs/regeln/abnahme-arena.md "Mauersturm") -- bewusst NICHT gleich der Matrix.
    tempoMix:{stamina:.21, determination:.12, speed:.19, dexterity:.14, health:.13, power:.07, awareness:.09, will:.05},
    // Kraft: Vorrat = basis + Mix*spanne; Verbrauch je Meter = zehr * (1,45 - 0,9 * Griff/100)
    kraftBasis:14, kraftSpanne:1.0, kraftMix:{stamina:.52, determination:.09, health:.21, will:.10, power:.08},
    zehr:8, griffMix:{stamina:.31, will:.25, power:.13, dexterity:.31},
    wurfAnteil:0.2,
    muedeAb:0.3, muedeBoden:0.28, muedeSpanne:0.75,          // unter 30 % Kraft: Tempo * (boden + spanne * Determination/100)
    rastRate:8, rastMax:3.5,
    // Verteidiger: Nachladen, Bedenkzeit ("rat"), Lauf auf der Krone
    zweierWurf:0.75,                                          // Wurfwirkung nur bei 2 Verteidigern (Faktor)
    nachladen:7, nachladenSpeed:2.6, ersterWurf:[0.8,2.6], wurfKraft:3, muedeWurf:0.35, bedenken:0.7,
    ratBasis:0.2, ratAwareness:0.7,                          // Anteil der Wuerfe mit kluger Wahl
    partnerNah:1.5,                                          // Zu-zweit-Wuerfe (oel, balken)
    // Waffen: Flugzeit s, Radius m (balken: halbe Breite und hoehe)
    stein:{flug:1.2, radius:0.6}, oel:{flug:1.8, radius:0.8, dauer:2.5},
    fass:{flug:2.0, radius:1.3, wucht:1.2}, bienen:{flug:1.6, radius:1.1, dauer:6, tempo:0.7, rutsch:0.04},
    balken:{flug:2.2, radius:1.5, hoch:0.5, wucht:1.8, stoss:0.5},
    // Vorrat je Durchgang: je Verteidiger steine, Sonderwaffen als Anteil der Verteidiger (aufgerundet)
    vorratStein:6, vorratAnteil:{oel:0.5, fass:0.4, bienen:0.4, balken:0.4},
    zielFehler:1.5, ausweichBasis:0.05, ausweichWeg:0.9, lauf:2.0,
    trefferPause:0.08, trefferPauseHealth:0.5, trefferKraft:1.0, trefferKraftHealth:7,
    kopf:0.002,                                              // Stein am Kopf (mal 1,3 - Health/100)
    leiterPause:0.9, leiterKraft:5, leiterReichweite:1.0,
    // Antworten der Kletterer
    warnNah:3, warnPlus:0.25,                                // Warnen: Nachbar in <=3 m, Ausweichen +0,25
    schildNah:1.0, schildFaktor:0.3, schildKraft:1.5, schildPause:8,
    zurueckAb:10, zurueckQuer:2, greifNah:1.2, zurueckFlug:0.8, zurueckLaehmung:4,
    leiterHoch:1.2, leiterQuer:1.0, leiterHub:0.9, leiterHubKraft:2,   // Raeuberleiter
    // Fehlgriff je gewonnenem Meter
    rutschBasis:0.03, rutschDex:0.028, rutschMuede:0.025, rutschOel:0.09,
    haltBasis:0.7, haltPower:0.6, pendelPause:1.4, haltKraft:6,
    // Seil: Vorderer zieht (kostet Kraft) oder wartet
    zugAb:0.35, zugRate:0.05, zugPower:0.12, zugKraft:2.0,
    // Seil kappen (verboten): nur mit der Hand am obersten Haken (Armlaenge)
    armLaenge:0.8, kappenChance:0.006, schiriSieht:0.5, kappenStrafe:2,
    // Solo-Wert: Hoehe + eigene Kletterarbeit + Restzeit + Zug + Halt + Hilfe + verhinderte Meter gegenueber dem Schnitt
    wertHoehe:1, wertArbeit:1, wertRest:0.08, wertZug:0.6, wertHalt:0.25, wertHilfe:0.25, wertAbwehr:0.03
  };
  let MS_P=JSON.parse(JSON.stringify(MS_P_STANDARD));
  let msLetzteMessung=null;   // Messwerte des zuletzt beendeten Spiels (nur Mess-/Testzugriff)

  const MS_WAFFEN=["stein","oel","fass","bienen","balken"];
  const MS_ZU_ZWEIT={oel:true, balken:true};
  const msMix=(a,mix)=>{ let s=0; for(const k in mix)s+=mix[k]*a[k]; return s; };
  const msDist=(x1,y1,x2,y2)=>Math.hypot(x1-x2,y1-y2);
  const msRund=(x)=>Math.round(x*1000)/1000;

  // Zwei Durchgaenge: erst klettert Heim, dann Gast; das jeweils andere Team verteidigt geschlossen.
  function msPlan(reihen){
    const phasen=[];
    for(const s of [0,1])if(reihen[s].length)phasen.push({seite:s, seil:0, kletterer:reihen[s], verteidiger:reihen[1-s]});
    return phasen;
  }

  function baueMauersturm(){
    const P=MS_P;
    msLetzteMessung=null;
    const A=new Map();
    for(const u of LAEUFER){
      const roh=zfKoAttr.get(u)||{};
      const a={};
      for(const k of ["stamina","determination","speed","dexterity","health","power","awareness","will"])a[k]=Math.max(1,Math.min(100,roh[k]??50));
      const vorrat=P.kraftBasis+msMix(a,P.kraftMix)*P.kraftSpanne;
      A.set(u.id,{u, id:u.id, a, voll:vorrat*(1-P.wurfAnteil), kraft:vorrat*(1-P.wurfAnteil), wurf:vorrat*P.wurfAnteil,
        x:0, spur:0, y:0, zugMeldung:0, pause:0, oel:0, bienen:0, weich:null, rast:0, rasten:{}, ab:false, verletzt:false, oben:null,
        naechsterGriff:1, ende:null, rutschKonto:rr(), weichKonto:0.5, ratKonto:0.5, warnKonto:0.5, schildKonto:0.5, fangKonto:0.5, leiterKonto:0.5,
        schildBis:0, leiterStufen:{}, gehobenStufen:{}, gezogen:0, gehalten:0, verhindert:0, geholfen:0, arbeit:0, strafe:0, kletterZeit:0,
        lad:0, hand:0, rot:false, plan:null});
      u.pos=0; u.hoch=0; u.fertig=null; u.startT=0;
    }
    const reihen=[0,1].map(s=>canyonSlotReihe(LAEUFER.filter(u=>u.seite===s)).map(u=>A.get(u.id)));
    reihen.forEach(r=>r.forEach((k,j)=>{ k.spur=j*P.spur; k.x=k.spur; }));
    const tempoF=P.tempoFaktor+P.tempoFaktorJeKopf*Math.max(0,Math.max(reihen[0].length,reihen[1].length)-2);
    const zweier=[reihen[0].length===2, reihen[1].length===2];
    MS={A, tempoF, zweier, phasen:msPlan(reihen), pi:0, t:0, pause:0, laufend:null, protokoll:[], seilMax:0, dauern:[]};
    msPhaseStarten();
  }

  function msNotiere(art,von,nach,abstand,extra){
    const e={t:msRund(rennT), phase:MS.pi+1, art, a:von?von.id:-1, z:nach?nach.id:-1, b:-1,
      ax:von?msRund(von.x):null, ay:von?msRund(von.y):null, zx:nach?msRund(nach.x):null, zy:nach?msRund(nach.y):null,
      abstand:abstand==null?null:msRund(abstand)};
    if(extra)Object.assign(e,extra);
    MS.protokoll.push(e);
  }

  function msPhaseStarten(){
    const P=MS_P, ph=MS.phasen[MS.pi];
    MS.t=0;
    const n=ph.verteidiger.length, vorrat={stein:P.vorratStein*n};
    for(const w in P.vorratAnteil)vorrat[w]=Math.ceil(P.vorratAnteil[w]*n);
    const F={seil:new Set(ph.kletterer), wuerfe:[], rueck:[], dran:0, haken:null, vorrat};
    MS.laufend=F;
    for(const k of ph.kletterer){ k.y=0; k.x=k.spur; k.geklettert=true; k.zugMeldung=0; }
    // Oberster Haken: ueber der Seilschaft an der Mauerkrone.
    F.haken={x:ph.kletterer.reduce((s,k)=>s+k.spur,0)/Math.max(1,ph.kletterer.length), y:P.hoehe};
    ph.verteidiger.forEach((v,i)=>{
      v.y=P.hoehe; v.x=i*1.2-0.2; v.lad=P.ersterWurf[0]+rr()*(P.ersterWurf[1]-P.ersterWurf[0]); v.hand=0; v.plan=null;
    });
    msNotiere("durchgang",null,null,null,{seite:ph.seite, seil:ph.seil+1,
      kletterer:ph.kletterer.map(k=>k.id), verteidiger:ph.verteidiger.map(v=>v.id), vorrat:Object.assign({},vorrat), stand:msMeter()});
  }

  const msAktiv=(k)=>!k.verletzt&&k.oben==null;
  const msAmSeil=(F,k)=>!k.ab&&!k.verletzt&&F.seil.has(k);
  const msAbsatzUnter=(y)=>{ let h=0; for(const a of MS_P.absaetze)if(a<y-0.01)h=a; return h; };
  const msMaxAbstand=(k,o)=>Math.sqrt(Math.max(0.01,MS_P.seil*MS_P.seil-(k.x-o.x)*(k.x-o.x)))-0.01;
  // Seilnachbarn (Kettenglieder), beide noch am Seil.
  function msNachbarn(ph,F,k){
    if(!msAmSeil(F,k))return [];
    const i=ph.kletterer.indexOf(k), out=[];
    for(const o of [ph.kletterer[i-1],ph.kletterer[i+1]])if(o&&msAmSeil(F,o))out.push(o);
    return out;
  }

  // Quer ausweichen (und zurueck) nur so weit, wie das Seil es zulaesst.
  function msSeilX(ph,F,k,wunsch){
    let lo=-Infinity, hi=Infinity;
    for(const o of msNachbarn(ph,F,k)){
      const r=Math.sqrt(Math.max(0,MS_P.seil*MS_P.seil-(k.y-o.y)*(k.y-o.y)))-0.01;
      lo=Math.max(lo,o.x-r); hi=Math.min(hi,o.x+r);
    }
    return lo>hi?k.x:Math.max(lo,Math.min(hi,wunsch));
  }
  // Seil: Nachbarn nie weiter als 3 m. Wer hoeher steht, wird gehalten bzw. mitgerissen; ein Anker oben haelt den Unteren.
  function msSeilKlemmen(ph,F){
    for(let lauf=0;lauf<ph.kletterer.length;lauf++){
      let neu=false;
      for(let i=1;i<ph.kletterer.length;i++){
        const p=ph.kletterer[i-1], q=ph.kletterer[i];
        if(!msAmSeil(F,p)||!msAmSeil(F,q))continue;
        const hoch=p.y>q.y?p:q, tief=hoch===p?q:p, max=msMaxAbstand(p,q);
        if(hoch.y-tief.y>max+1e-9){
          if(hoch.oben!=null)tief.y=hoch.y-max; else hoch.y=tief.y+max;
          neu=true;
        }
      }
      if(!neu)break;
    }
  }
  function msSeilMessen(ph,F){
    for(let i=1;i<ph.kletterer.length;i++){
      const p=ph.kletterer[i-1], q=ph.kletterer[i];
      if(msAmSeil(F,p)&&msAmSeil(F,q))MS.seilMax=Math.max(MS.seilMax,msDist(p.x,p.y,q.x,q.y));
    }
  }

  function msVerletze(ph,F,k,grund,von){
    k.verletzt=true; k.y=msAbsatzUnter(k.y); k.pause=0;
    msNotiere("verletzt",von||k,k,null,{grund});
    F.seil.delete(k);
  }

  function msAbsturz(ph,F,k){
    const P=MS_P, a=k.a;
    const partner=msNachbarn(ph,F,k).sort((x,y)=>msDist(k.x,k.y,x.x,x.y)-msDist(k.x,k.y,y.x,y.y));
    const halter=partner[0];
    const zurueck=msAbsatzUnter(k.y);
    if(halter){
      const chance=Math.max(0.05,Math.min(0.97,P.haltBasis+P.haltPower*halter.a.power/100+0.3*(halter.kraft/halter.voll-0.3)));
      if(rr()<chance){
        halter.gehalten++; halter.kraft=Math.max(0,halter.kraft-P.haltKraft*(1.3-halter.a.power/100));
        msNotiere("halt",halter,k,msDist(halter.x,halter.y,k.x,k.y));
        k.y=Math.max(zurueck,k.y-0.4); k.pause=Math.max(k.pause,P.pendelPause*(1.35-a.determination/100));
        return;
      }
      msNotiere("abriss",k,halter,msDist(halter.x,halter.y,k.x,k.y));
      if(halter.oben==null){ halter.y=Math.min(halter.y,zurueck); halter.pause=Math.max(halter.pause,P.pendelPause*(1.35-halter.a.determination/100)); }
    } else msNotiere("sturz",k,k,null,{hoehe:msRund(k.y-zurueck)});
    const fall=k.y-zurueck;
    k.y=zurueck; k.pause=Math.max(k.pause,P.pendelPause*(1.35-a.determination/100));
    if(!halter&&fall>3&&rr()<0.5*(1.2-a.health/100))msVerletze(ph,F,k,"sturz");
  }

  // ---- Verteidiger: Rat (wen, womit) ----
  const msPartnerKandidaten=(ph,v)=>ph.verteidiger.filter(o=>o!==v&&!o.rot&&!o.plan&&Math.abs(o.x-v.x)<=MS_P.partnerNah);
  const msReihum=(ph,F,v,offen)=>offen[(F.dran+ph.verteidiger.indexOf(v))%offen.length];
  // Gruppe um einen Kletterer (fuer das Fass).
  const msGruppe=(ph,k,r)=>ph.kletterer.filter(o=>msAktiv(o)&&msDist(o.x,o.y,k.x,k.y)<=r).length;
  // Kluge Wahl: Oel gegen den, der haengt oder rastet; Grosses fuer die Schluesselstelle (oder das Ende) aufheben,
  // dann schwer gegen den Halter bzw. Fass gegen eine Gruppe; Bienen gegen den, der noch am meisten Kraft hat.
  function msKlugeWahl(ph,F,v,offen){
    const P=MS_P, V=F.vorrat, paar=msPartnerKandidaten(ph,v).length>0;
    const haengt=offen.filter(k=>k.rast>0||k.pause>0.4).sort((a,b)=>b.y-a.y)[0];
    if(haengt&&V.oel>0&&paar)return {waffe:"oel", ziel:haengt};
    if(haengt&&V.stein>0&&haengt.rast>0)return {waffe:"stein", ziel:haengt};
    const schluessel=MS.t>P.dauer-18||offen.some(k=>k.y>=P.absaetze[1]);
    if(schluessel){
      const gruppe=offen.map(k=>({k,n:msGruppe(ph,k,P.fass.radius)})).sort((a,b)=>b.n-a.n||b.k.y-a.k.y)[0];
      if(V.fass>0&&gruppe&&gruppe.n>=2)return {waffe:"fass", ziel:gruppe.k};
      const halter=offen.filter(k=>msNachbarn(ph,F,k).some(o=>o.y<k.y-0.5)).sort((a,b)=>b.gezogen+b.gehalten-a.gezogen-a.gehalten||b.y-a.y)[0];
      if(V.balken>0&&paar&&halter)return {waffe:"balken", ziel:halter};
      const vorn=[...offen].sort((a,b)=>b.y-a.y)[0];
      if(V.fass>0&&MS.t>P.dauer-10)return {waffe:"fass", ziel:vorn};
      if(V.balken>0&&paar&&MS.t>P.dauer-10)return {waffe:"balken", ziel:vorn};
    }
    if(V.bienen>0){
      const stark=offen.filter(k=>k.bienen<=0&&k.kraft>0.55*k.voll).sort((a,b)=>b.y-a.y)[0];
      if(stark)return {waffe:"bienen", ziel:stark};
    }
    return null;
  }

  function msRat(ph,F,v,offen){
    const P=MS_P, a=v.a;
    let wahl=null;
    // Kein Wurf, sondern ein Konto: wer aufmerksamer ist, waehlt oefter klug.
    if((v.ratKonto+=P.ratBasis+P.ratAwareness*a.awareness/100)>=1){ v.ratKonto-=1; wahl=msKlugeWahl(ph,F,v,offen); }
    if(!wahl){
      const waffe=F.vorrat.stein>0?"stein":MS_WAFFEN.find(w=>F.vorrat[w]>0&&(!MS_ZU_ZWEIT[w]||msPartnerKandidaten(ph,v).length));
      if(!waffe)return false;
      wahl={waffe, ziel:msReihum(ph,F,v,offen)};
    }
    const partner=MS_ZU_ZWEIT[wahl.waffe]?msPartnerKandidaten(ph,v).sort((x,y)=>Math.abs(x.x-v.x)-Math.abs(y.x-v.x))[0]:null;
    F.vorrat[wahl.waffe]--;
    v.plan={waffe:wahl.waffe, ziel:wahl.ziel, partner, rest:P.bedenken};
    if(partner)partner.plan={hilft:v};
    msNotiere("rat",v,wahl.ziel,partner?Math.abs(partner.x-v.x):null,{waffe:wahl.waffe, b:partner?partner.id:-1});
    return true;
  }

  function msPlanAbbrechen(F,v){
    if(!v.plan)return;
    if(v.plan.waffe){ F.vorrat[v.plan.waffe]++; if(v.plan.partner)v.plan.partner.plan=null; }
    else if(v.plan.hilft&&v.plan.hilft.plan)v.plan.hilft.plan.partner=null;
    v.plan=null;
  }

  function msWerfen(ph,F,v,dt){
    const P=MS_P, a=v.a;
    if(v.rot)return;
    const offen=ph.kletterer.filter(msAktiv);
    if(!offen.length)return;
    if(v.plan&&v.plan.hilft){   // Partner geht zum Werfer
      const h=v.plan.hilft, d=h.x-v.x;
      if(Math.abs(d)>0.5)v.x+=Math.sign(d)*Math.min(Math.abs(d)-0.5,P.lauf*dt);
      return;
    }
    const ziel=v.plan?v.plan.ziel:msReihum(ph,F,v,offen);
    const dx=ziel.x-v.x;
    v.x+=Math.sign(dx)*Math.min(Math.abs(dx),P.lauf*dt);
    // SEIL KAPPEN: nur mit der Hand am obersten Haken.
    const reichweite=msDist(v.x,v.y,F.haken.x,F.haken.y);
    if(reichweite<=P.armLaenge){
      if(!v.hand){
        v.hand=1;
        const oben=offen.filter(k=>msAmSeil(F,k)&&k.y>2).sort((x,y)=>y.y-x.y)[0];
        if(oben&&rr()<P.kappenChance){
          if(rr()<P.schiriSieht){
            v.rot=true; v.strafe+=P.kappenStrafe; msPlanAbbrechen(F,v);
            msNotiere("kappen_rot",v,oben,reichweite);
          } else {
            msNotiere("kappen",v,oben,reichweite);
            oben.ab=true; F.seil.delete(oben);
            const unten=msAbsatzUnter(oben.y), fall=oben.y-unten;
            oben.y=unten; oben.pause=Math.max(oben.pause,P.pendelPause);
            v.verhindert+=fall;
            if(fall>3&&rr()<0.5*(1.2-oben.a.health/100))msVerletze(ph,F,oben,"sturz",v);
          }
          return;
        }
      }
    } else v.hand=0;
    if(v.plan){
      v.plan.rest-=dt;
      if(v.plan.rest<=0)msSchleudern(ph,F,v,offen);
      return;
    }
    v.lad-=dt;
    if(v.lad>0)return;
    // Leiter wegdruecken: nur wer darauf steht, nur wenn der Verteidiger an ihr steht. Kostet keinen Vorrat.
    if(ziel.y>=P.leiter[0]&&ziel.y<=P.leiter[1]&&Math.abs(v.x-ziel.x)<=P.leiterReichweite){
      const d=Math.abs(v.x-ziel.x), staerke=msStaerke(v);
      msNotiere("leiter",v,ziel,d);
      const p=P.leiterPause*(1.3-ziel.a.health/100)*staerke, tempo=msTempo(ziel);
      ziel.pause=Math.max(ziel.pause,p); ziel.kraft=Math.max(0,ziel.kraft-P.leiterKraft*staerke*(1.2-ziel.a.will/100));
      v.verhindert+=p*tempo;
      v.lad=P.nachladen-P.nachladenSpeed*a.speed/100; F.dran++;
      return;
    }
    msRat(ph,F,v,offen);
  }

  const msStaerke=(v)=>(v.wurf<MS_P.wurfKraft?MS_P.muedeWurf+(1-MS_P.muedeWurf)*v.a.determination/100:1)*(0.75+0.5*v.a.power/100)*(MS.zweier[v.u.seite]?MS_P.zweierWurf:1);

  function msSchleudern(ph,F,v,offen){
    const P=MS_P, a=v.a, plan=v.plan;
    let waffe=plan.waffe, ziel=plan.ziel, partner=plan.partner;
    if(!msAktiv(ziel))ziel=msReihum(ph,F,v,offen);
    if(MS_ZU_ZWEIT[waffe]&&(!partner||Math.abs(partner.x-v.x)>P.partnerNah)){
      // Partner nicht (mehr) zur Stelle: Vorrat zurueck, es wird ein Stein.
      F.vorrat[waffe]++; if(partner)partner.plan=null; partner=null;
      waffe="stein";
      if(F.vorrat.stein<=0){ v.plan=null; v.lad=1; return; }
      F.vorrat.stein--;
    }
    v.plan=null; if(partner)partner.plan=null;
    const nachladen=P.nachladen-P.nachladenSpeed*a.speed/100;
    const muede=v.wurf<P.wurfKraft;
    const staerke=partner?(msStaerke(v)+msStaerke(partner))/2:msStaerke(v);
    v.wurf=Math.max(0,v.wurf-P.wurfKraft); v.lad=nachladen*(muede?1.25:1);
    if(partner){ partner.wurf=Math.max(0,partner.wurf-P.wurfKraft); partner.lad=Math.max(partner.lad,nachladen*0.6); }
    F.dran++;
    const art=P[waffe];
    const fehler=(rr()-0.5)*P.zielFehler*(1.3-a.dexterity/100)*(1.15-0.3*a.awareness/100);
    const vorhalt=ziel.pause>0||ziel.rast>0?0:msTempo(ziel)*art.flug;
    const w={art:waffe, von:v, partner, ziel, x:ziel.x+fehler, y:Math.min(P.hoehe,ziel.y+vorhalt), rest:art.flug, staerke, radius:art.radius};
    F.wuerfe.push(w);
    msNotiere("wurf",v,ziel,partner?Math.abs(partner.x-v.x):null,{waffe, b:partner?partner.id:-1, wx:msRund(w.x), wy:msRund(w.y), flug:art.flug, radius:art.radius});
    // WARNEN: ein Seilnachbar in Rufweite, der aufmerksam ist, ruft -- das Ziel weicht besser aus.
    let chance=P.ausweichBasis+0.30*ziel.a.awareness/100+0.35*ziel.a.dexterity/100;
    const rufer=msNachbarn(ph,F,ziel).filter(o=>msAktiv(o)&&o.pause<=0&&msDist(o.x,o.y,ziel.x,ziel.y)<=P.warnNah)
      .sort((x,y)=>y.a.awareness-x.a.awareness)[0];
    if(rufer&&(rufer.warnKonto+=0.15+0.7*rufer.a.awareness/100)>=1){
      rufer.warnKonto-=1; chance+=P.warnPlus; rufer.geholfen+=0.5;
      msNotiere("warnung",rufer,ziel,msDist(rufer.x,rufer.y,ziel.x,ziel.y),{waffe});
    }
    // Der Schatten an der Wand: wer ihn frueh sieht und geschickt ist, weicht seitlich aus. Breites weicht man schwerer aus.
    if(waffe==="balken")chance*=0.6; else if(waffe==="fass")chance*=0.75;
    // Kein Wurf, sondern ein Konto: wer doppelt so gut ausweicht, weicht doppelt so oft aus -- ohne Glueck, das die Rangtreue kostet.
    if(!ziel.weich&&ziel.pause<=0&&ziel.rast<=0&&(ziel.weichKonto+=chance)>=1){
      ziel.weichKonto-=1;
      const weg=waffe==="balken"?art.radius+0.2:Math.max(P.ausweichWeg,art.radius+0.2);
      ziel.weich={rest:art.flug+0.2}; ziel.x=msSeilX(ph,F,ziel,ziel.spur+(w.x>ziel.x?-1:1)*weg);
      msNotiere("ausweichen",ziel,v,null,{waffe});
    }
  }

  // Schild: ein Mitkletterer in Armnaehe (<=1 m) haelt den Schild ueber das Ziel.
  function msSchild(ph,k){
    const P=MS_P;
    const s=ph.kletterer.filter(o=>o!==k&&msAktiv(o)&&o.pause<=0&&o.schildBis<=MS.t&&msDist(o.x,o.y,k.x,k.y)<=P.schildNah)
      .sort((x,y)=>y.a.will-x.a.will)[0];
    if(!s||(s.schildKonto+=0.2+0.6*s.a.will/100)<1)return 1;
    s.schildKonto-=1; s.schildBis=MS.t+P.schildPause;
    s.kraft=Math.max(0,s.kraft-P.schildKraft); s.geholfen+=1;
    msNotiere("schild",s,k,msDist(s.x,s.y,k.x,k.y));
    return P.schildFaktor;
  }

  const msTrifft=(w,k)=>w.art==="balken"?Math.abs(k.x-w.x)<=MS_P.balken.radius&&Math.abs(k.y-w.y)<=MS_P.balken.hoch:msDist(k.x,k.y,w.x,w.y)<=w.radius;

  function msEinschlag(ph,F,w){
    const P=MS_P, v=w.von;
    const offen=ph.kletterer.filter(msAktiv);
    let getroffen=offen.filter(k=>msTrifft(w,k));
    // ZURUECKWERFEN: nur nahe der Krone (ab 10 m) und nahe am Werfer (quer <= 2 m); der Stein muss in Greifweite ankommen.
    const z=w.ziel;
    if(w.art==="stein"&&msAktiv(z)&&z.y>=P.zurueckAb&&Math.abs(z.x-v.x)<=P.zurueckQuer&&z.pause<=0&&msDist(z.x,z.y,w.x,w.y)<=P.greifNah
      &&(z.fangKonto+=0.2+0.4*z.a.dexterity/100+0.2*z.a.power/100)>=1){
      z.fangKonto-=1;
      msNotiere("zurueck",z,v,Math.abs(z.x-v.x),{waffe:w.art});
      F.rueck.push({von:z, ziel:v, x:v.x, rest:P.zurueckFlug});
      return;
    }
    // Nur Fass, Bienen und Balken treffen mehrere.
    if(w.art==="stein"||w.art==="oel")getroffen=getroffen.includes(w.ziel)?[w.ziel]:[];
    const wort={waffe:w.art, wx:msRund(w.x), wy:msRund(w.y), b:w.partner?w.partner.id:-1};
    if(!getroffen.length){
      if(msAktiv(w.ziel))msNotiere("vorbei",v,w.ziel,msDist(w.ziel.x,w.ziel.y,w.x,w.y),wort);
      return;
    }
    for(const k of getroffen){
      msNotiere("treffer",v,k,msDist(k.x,k.y,w.x,w.y),wort);
      const schild=w.art==="oel"||w.art==="bienen"?1:msSchild(ph,k);
      const tempo=msTempo(k);
      const teile=w.partner?[v,w.partner]:[v];
      const wirkt=(m)=>{ for(const t of teile)t.verhindert+=m/teile.length; };
      if(w.art==="oel"){ k.oel=P.oel.dauer*w.staerke*(1.3-k.a.will/100); wirkt(k.oel*tempo*0.35); continue; }
      if(w.art==="bienen"){ k.bienen=P.bienen.dauer*w.staerke*(1.3-k.a.will/100); k.rast=0; wirkt(k.bienen*tempo*(1-P.bienen.tempo)); continue; }
      const wucht=(P[w.art].wucht||1)*schild;
      const weg=Math.max(0,1.15-k.a.health/100);
      const p=(P.trefferPause+P.trefferPauseHealth*weg)*w.staerke*wucht;
      const kr=(P.trefferKraft+P.trefferKraftHealth*weg)*w.staerke*wucht;
      k.pause=Math.max(k.pause,p); k.kraft=Math.max(0,k.kraft-kr);
      let geraubt=p*tempo+kr/P.zehr*0.5;
      if(w.art==="balken"){ const vor=k.y; k.y=Math.max(msAbsatzUnter(k.y),k.y-P.balken.stoss*schild); geraubt+=vor-k.y; }
      wirkt(geraubt);
      if(rr()<P.kopf*wucht*Math.max(0,1.3-k.a.health/100))msVerletze(ph,F,k,w.art,v);
    }
    msSeilKlemmen(ph,F);
  }

  function msRueckflug(ph,F,r){
    const P=MS_P, v=r.ziel;
    const d=Math.abs(v.x-r.x);
    if(d<=P.zurueckQuer&&rr()<0.35+0.5*r.von.a.dexterity/100){
      msPlanAbbrechen(F,v); v.lad=Math.max(v.lad,0)+P.zurueckLaehmung; r.von.geholfen+=2;
      msNotiere("zurueck_treffer",r.von,v,d);
    }
  }

  function msTempo(k){
    const P=MS_P;
    let v=Math.max(P.tempoMin,(P.tempoSockel+P.tempoSpanne*msMix(k.a,P.tempoMix)/100)*MS.tempoF);
    if(k.kraft<P.muedeAb*k.voll)v*=Math.min(1,P.muedeBoden+P.muedeSpanne*k.a.determination/100);
    if(k.oel>0)v*=0.45+0.45*k.a.will/100;
    if(k.bienen>0)v*=P.bienen.tempo;
    return v;
  }

  // Raeuberleiter: wer auf festem Stand (Boden, Absatz) unter einem Mitkletterer steht, schiebt ihn hoch (einmal je Stufe).
  function msRaeuberleiter(ph,F,basis){
    const P=MS_P;
    if(!msAktiv(basis)||basis.pause>0||basis.kraft<0.35*basis.voll)return;
    const stufe=[0,...P.absaetze].find(h=>basis.y>=h-0.05&&basis.y<=h+0.6);
    if(stufe===undefined||basis.leiterStufen[stufe])return;
    const k=ph.kletterer.find(o=>o!==basis&&msAktiv(o)&&o.pause<=0&&o.rast<=0&&!o.gehobenStufen[stufe]&&
      o.y-basis.y>=0.2&&o.y-basis.y<=P.leiterHoch&&Math.abs(o.x-basis.x)<=P.leiterQuer);
    if(!k)return;
    basis.leiterStufen[stufe]=1;
    if((basis.leiterKonto+=0.3+0.6*basis.a.power/100)<1)return;
    basis.leiterKonto-=1;
    const abstand=msDist(basis.x,basis.y,k.x,k.y);
    let y=Math.min(P.hoehe,k.y+P.leiterHub);
    for(const o of msNachbarn(ph,F,k))y=Math.min(y,Math.max(k.y,o.y+msMaxAbstand(k,o)));
    if(y-k.y<0.2)return;
    msNotiere("raeuberleiter",basis,k,abstand,{hub:msRund(y-k.y)});
    k.gehobenStufen[stufe]=1;
    basis.geholfen+=y-k.y; basis.kraft=Math.max(0,basis.kraft-P.leiterHubKraft);
    k.y=y;
    if(k.y>=P.hoehe)msOben(F,k);
  }

  function msOben(F,k){
    k.oben=MS.t; k.pause=0; k.rast=0;
    k.arbeit+=msTempo(k)*Math.max(0,MS_P.dauer-MS.t);   // wer oben ist, haette in der Restzeit weitergeklettert
    msNotiere("oben",k,k,null,{zeit:msRund(MS.t)});
  }

  function msKlettern(ph,F,k,dt){
    const P=MS_P, a=k.a;
    if(!msAktiv(k))return;
    k.kletterZeit+=dt;
    if(k.oel>0)k.oel-=dt;
    if(k.bienen>0)k.bienen-=dt;
    if(k.weich){ k.weich.rest-=dt; if(k.weich.rest<=0)k.weich=null; }
    else if(k.x!==k.spur)k.x=msSeilX(ph,F,k,k.spur);
    if(k.rast>0){
      k.rast-=dt; k.kraft=Math.min(k.voll,k.kraft+P.rastRate*dt);
      return;
    }
    if(k.pause>0){ k.pause-=dt; return; }
    // Eigene Kletterarbeit: so weit waere er mit diesem Tempo gekommen (auch wenn das Seil ihn bremst) -- nur fuer den Solo-Wert.
    k.arbeit+=msTempo(k)*dt;
    const zehrM=P.zehr*(1.45-0.9*msMix(a,P.griffMix)/100);
    // Seil gespannt? Dann zieht der Obere den Nachbarn unter sich mit (und wartet).
    const unten=msNachbarn(ph,F,k).filter(o=>msAktiv(o)&&k.y-o.y>=msMaxAbstand(k,o)-0.02).sort((x,y)=>x.y-y.y)[0];
    if(unten){
      if(k.kraft>P.zugAb*k.voll){
        const zug=(P.zugRate+P.zugPower*a.power/100)*dt;
        const vor=unten.y; unten.y=Math.min(P.hoehe,unten.y+zug);
        k.gezogen+=unten.y-vor; k.kraft=Math.max(0,k.kraft-P.zugKraft*dt);
        if(MS.t>=k.zugMeldung){ k.zugMeldung=MS.t+6; msNotiere("zug",k,unten,msDist(k.x,k.y,unten.x,unten.y)); }
        if(unten.y>=P.hoehe)msOben(F,unten);
      }
      return;
    }
    const v=msTempo(k), vorher=k.y;
    let y=Math.min(P.hoehe,k.y+v*dt);
    for(const o of msNachbarn(ph,F,k))y=Math.min(y,Math.max(vorher,o.y+msMaxAbstand(k,o)));
    k.y=y;
    k.kraft=Math.max(0,k.kraft-(y-vorher)*zehrM*(k.oel>0?1.4:1));
    // Absatz: rasten, wenn die Kraft fuer den Rest nicht reicht. Wer aufmerksam ist, schaetzt das richtig ein.
    for(const h of P.absaetze){
      if(vorher<h&&k.y>=h&&!k.rasten[h]){
        k.rasten[h]=1;
        // Wer aufmerksam ist, rastet rechtzeitig; wer es nicht ist, erst spaet (kein Wurf, das hielte die Rangtreue unnoetig niedrig).
        const braucht=(P.hoehe-h)*zehrM, noetig=k.kraft<Math.min(braucht,k.voll*0.8)*(0.5+0.5*a.awareness/100);
        if(noetig&&MS.t<P.dauer-6){
          k.rast=Math.min(P.rastMax,Math.max(0.6,(Math.min(braucht,k.voll*0.8)-k.kraft)/P.rastRate));
          msNotiere("rast",k,k,null,{dauer:msRund(k.rast)});
        }
      }
    }
    if(k.y>=P.hoehe){ msOben(F,k); return; }
    // Fehlgriff: je gewonnenem Meter einmal.
    if(k.y>=k.naechsterGriff){
      k.naechsterGriff=Math.floor(k.y)+1;
      const muede=k.kraft<P.muedeAb*k.voll, will=1.2-a.will/100;
      const p=Math.max(0.008,P.rutschBasis-P.rutschDex*a.dexterity/100)+(muede?P.rutschMuede*will:0)+(k.oel>0?P.rutschOel*will:0)+(k.bienen>0?P.bienen.rutsch*will:0);
      // Fehlgriff-Konto statt Wurf je Meter: gleich oft wie erwartet, ohne Pech in Serie.
      // Nach dem Sturz sofort am Seil nachziehen: sonst saehe der naechste im selben Tick ein ueberdehntes Seil (Zug ueber mehr als 3 m).
      if((k.rutschKonto+=p)>=1){ k.rutschKonto-=1; msAbsturz(ph,F,k); msSeilKlemmen(ph,F); }
    }
  }

  function msPhaseBeenden(ph){
    for(const k of ph.kletterer){
      k.ende=k.y;   // Endhoehe festhalten: beim Verteidigen steht er spaeter auf der Mauerkrone
      k.u.pos=k.u.hoch=Math.max(0,k.y/MS_P.hoehe);
      k.weich=null; k.x=k.spur;
    }
    MS.dauern.push(msRund(MS.t));
    msNotiere("ende",null,null,null,{dauer:msRund(MS.t), stand:msMeter()});
  }

  // Wer noch nicht geklettert ist, steht zum Verteidigen oben auf der Mauer (y = 12) und hat 0 Hoehenmeter.
  function msHoehe(k){ return Math.max(0,(k.ende??(k.geklettert?k.y:0))-k.strafe); }
  function msMeter(){
    const m=[0,0];
    for(const u of LAEUFER){ const k=MS.A.get(u.id); if(k)m[u.seite]+=msHoehe(k); }
    return m.map(x=>Math.round(x*10)/10);
  }
  function msWertTeile(k){
    const P=MS_P;
    const n=MS.A.size||1;
    let mittel=0; for(const o of MS.A.values())mittel+=o.verhindert/n;
    return {hoehe:msHoehe(k)*P.wertHoehe, arbeit:k.arbeit*P.wertArbeit, rest:k.oben==null?0:(P.dauer-k.oben)*P.wertRest,
      zug:k.gezogen*P.wertZug, halt:k.gehalten*P.wertHalt, hilfe:k.geholfen*P.wertHilfe, abwehr:(k.verhindert-mittel)*P.wertAbwehr};
  }
  // Der Wert, nach dem bahnRangliste() ordnet (Solo).
  function msWert(u){
    const k=MS&&MS.A.get(u.id); if(!k)return 0;
    const t=msWertTeile(k);
    return t.hoehe+t.arbeit+t.rest+t.zug+t.halt+t.hilfe+t.abwehr;
  }
  // Teamstand: Summe der Hoehenmeter (eine Nachkommastelle), Laeuferpunkte aus der Rangliste wie jede Bahn.
  function msTeamstand(){
    const w=bahnRangliste();
    const seiten=w.vorStart?[0,0]:msMeter();
    return {seiten, suffix:"Höhenmeter", punkte:w.punkte, gewertet:true, vorStart:!!w.vorStart,
      bannerZusatz:Math.abs(seiten[0]-seiten[1])>0?"mit "+Math.abs(Math.round((seiten[0]-seiten[1])*10)/10)+" Höhenmetern Vorsprung":null};
  }

  function msSpielEnde(){
    done=true;
    for(const u of LAEUFER){
      const k=MS.A.get(u.id);
      u.pos=u.hoch=msHoehe(k)/MS_P.hoehe;
      if(k.oben!=null&&!k.strafe){ u.fertig=k.oben; rennFertig.push(u); }
    }
    const w=bahnRangliste();
    msLetzteMessung={zeit:msRund(rennT), dauern:MS.dauern.slice(), seilMax:msRund(MS.seilMax),
      phasen:MS.phasen.map(p=>({seite:p.seite, seil:p.seil+1, kletterer:p.kletterer.map(k=>k.u.n), verteidiger:p.verteidiger.map(k=>k.u.n)})),
      seiten:msTeamstand().seiten, protokoll:MS.protokoll,
      laeufer:w.reihe.map((u,i)=>{ const k=MS.A.get(u.id), t=msWertTeile(k);
        return {id:u.id, n:u.n, seite:u.seite, seilNr:1, platz:i+1, punkte:w.punkte.get(u.id)??0, hoehe:msRund(msHoehe(k)),
          oben:k.oben==null?null:msRund(k.oben), gezogen:msRund(k.gezogen), gehalten:k.gehalten, verhindert:msRund(k.verhindert),
          verletzt:k.verletzt, strafe:k.strafe, wert:msRund(msWert(u))}; })};
  }

  function stepMauersturm(dt){
    if(done)return;
    rennT+=dt;
    if(MS.pause>0){
      MS.pause-=dt;
      if(MS.pause<=0){ MS.pi++; msPhaseStarten(); }
      return;
    }
    const ph=MS.phasen[MS.pi], F=MS.laufend;
    MS.t+=dt;
    for(const v of ph.verteidiger)msWerfen(ph,F,v,dt);
    for(let i=F.wuerfe.length-1;i>=0;i--){
      const w=F.wuerfe[i];
      w.rest-=dt;
      if(w.rest<=0){ F.wuerfe.splice(i,1); msEinschlag(ph,F,w); }
    }
    for(let i=F.rueck.length-1;i>=0;i--){
      const r=F.rueck[i];
      r.rest-=dt;
      if(r.rest<=0){ F.rueck.splice(i,1); msRueckflug(ph,F,r); }
    }
    for(const k of ph.kletterer)msKlettern(ph,F,k,dt);
    msSeilKlemmen(ph,F);
    for(const k of ph.kletterer)msRaeuberleiter(ph,F,k);
    msSeilMessen(ph,F);
    for(const k of ph.kletterer){ k.u.pos=k.y/MS_P.hoehe; k.u.hoch=k.u.pos; }
    if(MS.t>=MS_P.dauer-1e-9||!ph.kletterer.some(msAktiv)){
      msPhaseBeenden(ph);
      if(MS.pi+1<MS.phasen.length)MS.pause=MS_P.pause; else msSpielEnde();
    }
  }

  // Sonden (nur Messung/Test), eingemischt in window.__arena ueber sondenClimbing().
  function sondenMauersturm(){ return {
    mauersturmParameter:(neu)=>{
      if(neu&&typeof neu==="object"){
        if(neu.zuruecksetzen)MS_P=JSON.parse(JSON.stringify(MS_P_STANDARD));
        for(const k in neu)if(k!=="zuruecksetzen")MS_P[k]=neu[k];
      }
      return JSON.parse(JSON.stringify(MS_P));
    },
    mauersturmMessung:()=>msLetzteMessung?JSON.parse(JSON.stringify(msLetzteMessung)):null,
  }; }

