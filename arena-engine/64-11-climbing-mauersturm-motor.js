  // ==================== CLIMBING: MAUERSTURM (Rechnung) ====================
  // Format "Mauersturm" (30.12., docs/regeln/abnahme-arena.md "Mauersturm").
  // Chris, 30.12.: „3 + 4 oder 5 könnte ich mir vorstellen“, „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“ und
  // „mauersturm braucht dann aber gute interaktion zwishcen den spielern, und dass die sich überlegen was könnte man auf den gegner
  // drauf schmeißen oder so sonst wärs auf dauer doch lnagweilig. vllt noch das alle an einem seil bauen?“
  // ZWEI BURGEN (30.12., Chris: „was wenn wir 2 burgen machen die parallel bestiegen werden?“): beide Teams klettern GLEICHZEITIG, ein
  // Lauf ohne Seitenwechsel. MS.burgen[b]: Seite b klettert an einem Seil, EIN Spieler der Gegenseite steht oben und wirft, dazu neutrale
  // Schiris (0 bei 2 je Seite, 1 bei 3/4, 2 bei 5/6), die auf beiden Burgen zur selben Zeit dasselbe werfen.
  // Im Spiel AUS, bis die Buehne gebaut ist (MAUERSTURM_BUEHNE_GEBAUT in lib/resolve/climbing-mauersturm.ts); Tests und Messung:
  // __arena.bahnFlags({climbingFormat:"mauersturm"}).
  //
  // WERTUNG in derselben Form wie jede Bahn: u.pos/u.hoch = Endhoehe/H, u.fertig = Zeit (nur oben angekommen), Rangpunkte aus
  // bahnRangliste() (Reihenfolge msWert), Teamstand = Summe der Hoehenmeter der Kletterer (msTeamstand). Der Werfer bringt dem Team keine
  // Meter; sein Impact kommt aus Treffern und verhinderten Metern.
  //
  // SEIL: Kette in Slot-Reihenfolge, Nachbarn hoechstens 3 m. Wer verletzt ist oder abgeschnitten wurde, faellt aus der Kette. Wer oben
  // ist, bleibt am Seil und zieht den Nachbarn darunter hoch.
  //
  // BESTECHUNG: nur ein Haken (msBestechen, MS.gunst). `gunstWirkung` ist 0, die Rechnung aendert sich dadurch nicht.
  //
  // PROTOKOLL (fuer Buehne und Test): jeder Eintrag {t, burg (0|1, -1 = beide), art, a, z, b, ax, ay, zx, zy, abstand}; a = Akteur (id,
  // Schiris negativ), z = Ziel (id), b = -1, Orte in Metern je Burg (x quer, y Hoehe), abstand = Abstand, der den Kontakt erlaubt hat.
  // Kontakte nur bei echter Naehe.
  const MS_P_STANDARD={
    hoehe:12, absaetze:[4,8], dauer:90,                     // Wand in m, ein Lauf hoechstens 90 s
    seil:3,                                                  // hoechstens 3 m zwischen Nachbarn im Seil
    spur:0.8,                                                // Quer-Abstand der Kletterlinien in m
    leiter:[8.6,11.4],                                       // hier steht man auf der Leiter (reicht bis an die Mauerkrone)
    // Griffe je Sekunde: m/s = sockel + spanne * Mix/100
    tempoSockel:-0.17, tempoSpanne:0.75, tempoMin:0.04,     // steil: die Besseren sollen meistens gewinnen (Rangtreue)
    // Gesamt-Faktor aufs Tempo, je Kletterer ueber 1 etwas hoeher (laengeres Seil, mehr Schiris): oben ankommen soll spannend oft gelingen.
    tempoFaktor:0.66, tempoFaktorJeKopf:0.015,
    // Mischungen und Fehlgriff-Zahlen sind auf die Matrix abgestimmt (docs/regeln/abnahme-arena.md "Mauersturm") -- bewusst NICHT gleich der Matrix.
    tempoMix:{stamina:.24, determination:.12, speed:.15, dexterity:.14, health:.12, power:.08, awareness:.08, will:.07},
    // Kraft: Vorrat = basis + Mix*spanne; Verbrauch je Meter = zehr * (1,45 - 0,9 * Griff/100)
    kraftBasis:14, kraftSpanne:1.0, kraftMix:{stamina:.52, determination:.09, health:.21, will:.10, power:.08},
    zehr:8, griffMix:{stamina:.31, will:.25, power:.13, dexterity:.31},
    muedeAb:0.3, muedeBoden:0.38, muedeSpanne:0.55,          // unter 30 % Kraft: Tempo * (boden + spanne * Determination/100)
    rastRate:8, rastMax:3.5,
    // Werfer: Nachladen (je Kletterer ueber 1 schneller), Bedenkzeit ("rat", Balken laenger), Lauf auf der Krone
    werferMix:{dexterity:.3, awareness:.2, speed:.15, power:.15, determination:.1, stamina:.1},   // wer am besten wirft, steht oben
    nachladen:7, nachladenSpeed:2.6, nachladenJeKopf:0.15, ersterWurf:[0.8,2.6], wurfKraft:3, muedeWurf:0.35, bedenken:0.7,
    ratBasis:0.2, ratAwareness:0.7,                          // Anteil der Wuerfe mit kluger Wahl
    // Waffen: Flugzeit s, Radius m (balken: halbe Breite und hoehe)
    stein:{flug:1.2, radius:0.6}, oel:{flug:1.8, radius:0.8, dauer:2.5},
    fass:{flug:2.0, radius:1.3, wucht:1.2}, bienen:{flug:1.6, radius:1.1, dauer:6, tempo:0.7, rutsch:0.04},
    balken:{flug:2.2, radius:1.5, hoch:0.5, wucht:1.8, stoss:0.5},
    // Vorrat des Werfers: Steine Grundstock + je Kletterer, Sonderwaffen 1 + Anteil je Kletterer (aufgerundet)
    vorratStein:12, vorratSteinJeKopf:2, vorratAnteil:{oel:0.5, fass:0.4, bienen:0.4, balken:0.4},
    // Schiris: neutral, gleiche Wuerfe auf beiden Burgen; jeder alle `schiriTakt` s, jeder `schiriFass`-te Wurf ist ein Fass
    schiriTakt:11, schiriErst:4, schiriStaerke:0.9, schiriFass:4,
    einzelWurf:0.35,                                          // nur 1 Kletterer je Burg (2 gegen 2): Wurfwirkung x diesem Faktor
    gunstWirkung:0,                                           // Bestechung: Haken, vorerst ohne Wirkung
    zielFehler:1.5, ausweichBasis:0.05, ausweichWeg:0.9, lauf:2.0,
    trefferPause:0.08, trefferPauseHealth:0.5, trefferKraft:1.0, trefferKraftHealth:7,
    kopf:0.002,                                              // Stein am Kopf (mal 1,3 - Health/100)
    leiterPause:0.9, leiterKraft:5, leiterReichweite:1.0,
    // Antworten der Kletterer
    warnNah:3, warnPlus:0.25,                                // Warnen: Nachbar in <=3 m, Ausweichen +0,25
    schildNah:1.0, schildFaktor:0.3, schildKraft:1.5, schildPause:8,
    zurueckAb:8, zurueckQuer:2, greifNah:1.2, zurueckFlug:0.8, zurueckLaehmung:4,
    leiterHoch:1.2, leiterQuer:1.0, leiterHub:0.9, leiterHubKraft:2,   // Raeuberleiter
    // Fehlgriff je gewonnenem Meter
    rutschBasis:0.03, rutschDex:0.028, rutschMuede:0.025, rutschOel:0.09,
    haltBasis:0.7, haltPower:0.6, pendelPause:1.4, haltKraft:6,
    // Seil: Vorderer zieht (kostet Kraft) oder wartet
    zugAb:0.35, zugRate:0.05, zugPower:0.12, zugKraft:2.0,
    // Seil kappen (verboten): nur mit der Hand am obersten Haken (Armlaenge)
    armLaenge:0.8, kappenChance:0.006, schiriSieht:0.5, kappenStrafe:2,
    // Solo-Wert: Hoehe + eigene Kletterarbeit + Restzeit + Zug + Halt + Hilfe + verhinderte Meter gegenueber dem Schnitt
    wertHoehe:0.3, wertArbeit:1, wertRest:0.08, wertZug:0.3, wertHalt:0.15, wertHilfe:0.15,
    // Werfer: Schnitt aller Kletterer * (1 + werferSpanne * Abweichung seiner Wurfleistung (Meter + Treffer) vom Schnitt beider Werfer)
    wertTreffer:0.4, werferSpanne:0.25, werferGleich:2, werferAnteil:0.85,
    // CLIMBING-WERTUNG "neu" (01.01., lib/resolve/climbing-wertung.ts): Werfer und Kletterer punkten gleich stark, die eigene
    // Wurfleistung zaehlt doppelt so viel. punkteSpitze: dieser Wert entspricht N Punkten (N = Laeufer im Duell).
    fair:{werferAnteil:0.9, werferGleich:1, werferSpanne:0.5, punkteSpitze:30}
  };
  let MS_P=JSON.parse(JSON.stringify(MS_P_STANDARD));
  let msLetzteMessung=null;   // Messwerte des zuletzt beendeten Spiels (nur Mess-/Testzugriff)

  const MS_WAFFEN=["stein","oel","fass","bienen","balken"];
  const msMix=(a,mix)=>{ let s=0; for(const k in mix)s+=mix[k]*a[k]; return s; };
  const msDist=(x1,y1,x2,y2)=>Math.hypot(x1-x2,y1-y2);
  const msRund=(x)=>Math.round(x*1000)/1000;

  const msSchirisJeBurg=(koepfe)=>koepfe>=5?2:koepfe>=3?1:0;

  function baueMauersturm(){
    const P=MS_P;
    msLetzteMessung=null;
    const A=new Map();
    for(const u of LAEUFER){
      const roh=zfKoAttr.get(u)||{};
      const a={};
      for(const k of ["stamina","determination","speed","dexterity","health","power","awareness","will"])a[k]=Math.max(1,Math.min(100,roh[k]??50));
      const vorrat=P.kraftBasis+msMix(a,P.kraftMix)*P.kraftSpanne;
      A.set(u.id,{u, id:u.id, a, voll:vorrat, kraft:vorrat, wurf:vorrat,
        x:0, spur:0, y:0, zugMeldung:0, pause:0, oel:0, bienen:0, weich:null, rast:0, rasten:{}, ab:false, verletzt:false, oben:null,
        naechsterGriff:1, rutschKonto:rr(), weichKonto:0.5, ratKonto:0.5, warnKonto:0.5, schildKonto:0.5, fangKonto:0.5, leiterKonto:0.5,
        schildBis:0, leiterStufen:{}, gehobenStufen:{}, gezogen:0, gehalten:0, verhindert:0, treffer:0, geholfen:0, arbeit:0, strafe:0, kletterZeit:0,
        lad:0, hand:0, rot:false, plan:null, werfer:false});
      u.pos=0; u.hoch=0; u.fertig=null; u.startT=0;
    }
    const reihen=[0,1].map(s=>canyonSlotReihe(LAEUFER.filter(u=>u.seite===s)).map(u=>A.get(u.id)));
    // Je Seite steht der beste Werfer oben beim Gegner, alle anderen klettern (allein in der Seite = er klettert).
    const werfer=reihen.map(r=>r.length<2?null:r.reduce((b,k)=>msMix(k.a,P.werferMix)>msMix(b.a,P.werferMix)?k:b,r[0]));
    for(const w of werfer)if(w)w.werfer=true;
    const burgen=[0,1].map(seite=>{
      const kletterer=reihen[seite].filter(k=>k!==werfer[seite]);
      kletterer.forEach((k,j)=>{ k.spur=j*P.spur; k.x=k.spur; });
      const n=kletterer.length, vorrat={stein:P.vorratStein+P.vorratSteinJeKopf*n};
      for(const w in P.vorratAnteil)vorrat[w]=1+Math.ceil(P.vorratAnteil[w]*n);
      const B={seite, kletterer, werfer:werfer[1-seite], seil:new Set(kletterer), wuerfe:[], rueck:[], dran:0, vorrat, schiris:[],
        haken:{x:kletterer.reduce((s,k)=>s+k.spur,0)/Math.max(1,n), y:P.hoehe}};
      const v=B.werfer;
      if(v){ v.y=P.hoehe; v.x=B.haken.x-1.2; v.lad=P.ersterWurf[0]+rr()*(P.ersterWurf[1]-P.ersterWurf[0]); }
      return B;
    });
    const koepfe=Math.min(reihen[0].length,reihen[1].length), ns=msSchirisJeBurg(koepfe);
    burgen.forEach((B,b)=>{ for(let i=0;i<ns;i++)B.schiris.push({id:-10*(b+1)-i, x:B.haken.x+1.2+i*1.2, y:P.hoehe, lad:P.schiriErst+i*P.schiriTakt/ns, plan:null, schiri:true}); });
    const m=Math.max(burgen[0].kletterer.length,burgen[1].kletterer.length);
    const tempoF=P.tempoFaktor+P.tempoFaktorJeKopf*Math.max(0,m-1);
    MS={A, tempoF, burgen, fair:msWertungNeu(), einzeln:m===1, t:0, schiriTakte:Array.from({length:ns},(_,i)=>({rest:P.schiriErst+i*P.schiriTakt/ns, n:0})), gunst:[null,null],
      strafe:[0,0], protokoll:[], seilMax:0, dauern:[]};
    burgen.forEach((B,b)=>msNotiere(b,"start",null,null,null,{seite:b, kletterer:B.kletterer.map(k=>k.id), werfer:B.werfer?B.werfer.id:-1,
      schiris:B.schiris.map(s=>s.id), vorrat:Object.assign({},B.vorrat), stand:[0,0]}));
  }

  // Bestechung (Haken, ohne Wirkung): Die Schiris beguenstigen bis `bis` die Seite `seite`.
  function msBestechen(seite,bis,wer){
    if(!MS)return;
    MS.gunst[seite]={bis, wer:wer??-1};
    msNotiere(-1,"gunst",null,null,null,{seite, bis:msRund(bis), wer:wer??-1});
  }
  const msGunst=(seite)=>MS.gunst[seite]&&MS.gunst[seite].bis>MS.t?MS_P.gunstWirkung:0;

  function msNotiere(burg,art,von,nach,abstand,extra){
    const e={t:msRund(rennT), burg, art, a:von?von.id:-1, z:nach?nach.id:-1, b:-1,
      ax:von?msRund(von.x):null, ay:von?msRund(von.y):null, zx:nach?msRund(nach.x):null, zy:nach?msRund(nach.y):null,
      abstand:abstand==null?null:msRund(abstand)};
    if(extra)Object.assign(e,extra);
    MS.protokoll.push(e);
  }

  const msAktiv=(k)=>!k.verletzt&&k.oben==null;
  const msAmSeil=(B,k)=>!k.ab&&!k.verletzt&&B.seil.has(k);
  const msAbsatzUnter=(y)=>{ let h=0; for(const a of MS_P.absaetze)if(a<y-0.01)h=a; return h; };
  const msMaxAbstand=(k,o)=>Math.sqrt(Math.max(0.01,MS_P.seil*MS_P.seil-(k.x-o.x)*(k.x-o.x)))-0.01;
  // Seilnachbarn (Kettenglieder), beide noch am Seil.
  function msNachbarn(B,k){
    if(!msAmSeil(B,k))return [];
    const i=B.kletterer.indexOf(k), out=[];
    for(const o of [B.kletterer[i-1],B.kletterer[i+1]])if(o&&msAmSeil(B,o))out.push(o);
    return out;
  }

  // Quer ausweichen (und zurueck) nur so weit, wie das Seil es zulaesst.
  function msSeilX(B,k,wunsch){
    let lo=-Infinity, hi=Infinity;
    for(const o of msNachbarn(B,k)){
      const r=Math.sqrt(Math.max(0,MS_P.seil*MS_P.seil-(k.y-o.y)*(k.y-o.y)))-0.01;
      lo=Math.max(lo,o.x-r); hi=Math.min(hi,o.x+r);
    }
    return lo>hi?k.x:Math.max(lo,Math.min(hi,wunsch));
  }
  // Seil: Nachbarn nie weiter als 3 m. Wer hoeher steht, wird gehalten bzw. mitgerissen; ein Anker oben haelt den Unteren.
  function msSeilKlemmen(B){
    for(let lauf=0;lauf<B.kletterer.length;lauf++){
      let neu=false;
      for(let i=1;i<B.kletterer.length;i++){
        const p=B.kletterer[i-1], q=B.kletterer[i];
        if(!msAmSeil(B,p)||!msAmSeil(B,q))continue;
        const hoch=p.y>q.y?p:q, tief=hoch===p?q:p, max=msMaxAbstand(p,q);
        if(hoch.y-tief.y>max+1e-9){
          if(hoch.oben!=null)tief.y=hoch.y-max; else hoch.y=tief.y+max;
          neu=true;
        }
      }
      if(!neu)break;
    }
  }
  function msSeilMessen(B){
    for(let i=1;i<B.kletterer.length;i++){
      const p=B.kletterer[i-1], q=B.kletterer[i];
      if(msAmSeil(B,p)&&msAmSeil(B,q))MS.seilMax=Math.max(MS.seilMax,msDist(p.x,p.y,q.x,q.y));
    }
  }

  function msVerletze(B,k,grund,von){
    k.verletzt=true; k.y=msAbsatzUnter(k.y); k.pause=0;
    msNotiere(B.seite,"verletzt",von||k,k,null,{grund});
    B.seil.delete(k);
  }

  function msAbsturz(B,k){
    const P=MS_P, a=k.a;
    const partner=msNachbarn(B,k).sort((x,y)=>msDist(k.x,k.y,x.x,x.y)-msDist(k.x,k.y,y.x,y.y));
    const halter=partner[0];
    const zurueck=msAbsatzUnter(k.y);
    if(halter){
      const chance=Math.max(0.05,Math.min(0.97,P.haltBasis+P.haltPower*halter.a.power/100+0.3*(halter.kraft/halter.voll-0.3)));
      if(rr()<chance){
        halter.gehalten++; halter.kraft=Math.max(0,halter.kraft-P.haltKraft*(1.3-halter.a.power/100));
        msNotiere(B.seite,"halt",halter,k,msDist(halter.x,halter.y,k.x,k.y));
        k.y=Math.max(zurueck,k.y-0.4); k.pause=Math.max(k.pause,P.pendelPause*(1.2-a.determination/100));
        return;
      }
      msNotiere(B.seite,"abriss",k,halter,msDist(halter.x,halter.y,k.x,k.y));
      if(halter.oben==null){ halter.y=Math.min(halter.y,zurueck); halter.pause=Math.max(halter.pause,P.pendelPause*(1.2-halter.a.determination/100)); }
    } else msNotiere(B.seite,"sturz",k,k,null,{hoehe:msRund(k.y-zurueck)});
    const fall=k.y-zurueck;
    k.y=zurueck; k.pause=Math.max(k.pause,P.pendelPause*(1.2-a.determination/100));
    if(!halter&&fall>3&&rr()<0.5*(1.2-a.health/100))msVerletze(B,k,"sturz");
  }

  // ---- Werfer: Rat (wen, womit) ----
  const msReihum=(B,offen)=>offen[B.dran%offen.length];
  // Gruppe um einen Kletterer (fuer das Fass).
  const msGruppe=(B,k,r)=>B.kletterer.filter(o=>msAktiv(o)&&msDist(o.x,o.y,k.x,k.y)<=r).length;
  // Kluge Wahl: Oel gegen den, der haengt oder rastet; Grosses fuer die Schluesselstelle (oder das Ende) aufheben,
  // dann schwer gegen den Halter bzw. Fass gegen eine Gruppe; Bienen gegen den, der noch am meisten Kraft hat.
  function msKlugeWahl(B,offen){
    const P=MS_P, V=B.vorrat;
    const haengt=offen.filter(k=>k.rast>0||k.pause>0.4).sort((a,b)=>b.y-a.y)[0];
    if(haengt&&V.oel>0)return {waffe:"oel", ziel:haengt};
    if(haengt&&V.stein>0&&haengt.rast>0)return {waffe:"stein", ziel:haengt};
    const schluessel=MS.t>P.dauer-25||offen.some(k=>k.y>=P.absaetze[1]);
    if(schluessel){
      const gruppe=offen.map(k=>({k,n:msGruppe(B,k,P.fass.radius)})).sort((a,b)=>b.n-a.n||b.k.y-a.k.y)[0];
      if(V.fass>0&&gruppe&&gruppe.n>=2)return {waffe:"fass", ziel:gruppe.k};
      const halter=offen.filter(k=>msNachbarn(B,k).some(o=>o.y<k.y-0.5)).sort((a,b)=>b.gezogen+b.gehalten-a.gezogen-a.gehalten||b.y-a.y)[0];
      if(V.balken>0&&halter)return {waffe:"balken", ziel:halter};
      const vorn=[...offen].sort((a,b)=>b.y-a.y)[0];
      if(V.balken>0)return {waffe:"balken", ziel:vorn};
      if(V.fass>0)return {waffe:"fass", ziel:vorn};
    }
    if(V.bienen>0){
      const stark=offen.filter(k=>k.bienen<=0&&k.kraft>0.55*k.voll).sort((a,b)=>b.y-a.y)[0];
      if(stark)return {waffe:"bienen", ziel:stark};
    }
    return null;
  }

  function msRat(B,v,offen){
    const P=MS_P, a=v.a;
    let wahl=null;
    // Kein Wurf, sondern ein Konto: wer aufmerksamer ist, waehlt oefter klug.
    if((v.ratKonto+=P.ratBasis+P.ratAwareness*a.awareness/100)>=1){ v.ratKonto-=1; wahl=msKlugeWahl(B,offen); }
    if(!wahl){
      const waffe=B.vorrat.stein>0?"stein":MS_WAFFEN.find(w=>B.vorrat[w]>0);
      if(!waffe)return false;
      wahl={waffe, ziel:msReihum(B,offen)};
    }
    B.vorrat[wahl.waffe]--;
    v.plan={waffe:wahl.waffe, ziel:wahl.ziel, rest:P.bedenken*(wahl.waffe==="balken"?2:1)};
    msNotiere(B.seite,"rat",v,wahl.ziel,null,{waffe:wahl.waffe, b:-1});
    return true;
  }

  function msPlanAbbrechen(B,v){
    if(!v.plan)return;
    B.vorrat[v.plan.waffe]++;
    v.plan=null;
  }

  // BESTECHUNG (20-07): der gekaufte Schiri auf der gegnerischen Burg laesst den Werfer der bestochenen Seite frueher zum naechsten Stein greifen. Nur mit Schiris (ab 3 je Team).
  const msBeutel=(B,v)=>{
    if(!B.schiris.length)return 1;
    if(!MS.bst)MS.bst=bestechSeiten(LAEUFER);
    const b=MS.bst.get(v.u.seite);
    return b&&b.a==="wirkt"?BESTECH.nachladen:1;
  };
  const msNachladen=(B,v)=>msBeutel(B,v)*(MS_P.nachladen-MS_P.nachladenSpeed*v.a.speed/100)/(1+MS_P.nachladenJeKopf*Math.max(0,B.kletterer.length-1));

  function msWerfen(B,v,dt){
    const P=MS_P, a=v.a;
    if(v.rot)return;
    const offen=B.kletterer.filter(msAktiv);
    if(!offen.length)return;
    const ziel=v.plan?v.plan.ziel:msReihum(B,offen);
    const dx=ziel.x-v.x;
    v.x+=Math.sign(dx)*Math.min(Math.abs(dx),P.lauf*dt);
    // SEIL KAPPEN: nur mit der Hand am obersten Haken.
    const reichweite=msDist(v.x,v.y,B.haken.x,B.haken.y);
    if(reichweite<=P.armLaenge){
      if(!v.hand){
        v.hand=1;
        const oben=offen.filter(k=>msAmSeil(B,k)&&k.y>2).sort((x,y)=>y.y-x.y)[0];
        if(oben&&rr()<P.kappenChance){
          if(rr()<P.schiriSieht){
            v.rot=true; v.strafe+=P.kappenStrafe; MS.strafe[v.u.seite]+=P.kappenStrafe; msPlanAbbrechen(B,v);
            msNotiere(B.seite,"kappen_rot",v,oben,reichweite);
          } else {
            msNotiere(B.seite,"kappen",v,oben,reichweite);
            oben.ab=true; B.seil.delete(oben);
            const unten=msAbsatzUnter(oben.y), fall=oben.y-unten;
            oben.y=unten; oben.pause=Math.max(oben.pause,P.pendelPause);
            v.verhindert+=fall;
            if(fall>3&&rr()<0.5*(1.2-oben.a.health/100))msVerletze(B,oben,"sturz",v);
          }
          return;
        }
      }
    } else v.hand=0;
    if(v.plan){
      v.plan.rest-=dt;
      if(v.plan.rest<=0)msSchleudern(B,v,offen);
      return;
    }
    v.lad-=dt;
    if(v.lad>0)return;
    // Leiter wegdruecken: nur wer darauf steht, nur wenn der Werfer an ihr steht. Kostet keinen Vorrat.
    if(ziel.y>=P.leiter[0]&&ziel.y<=P.leiter[1]&&Math.abs(v.x-ziel.x)<=P.leiterReichweite){
      const d=Math.abs(v.x-ziel.x), staerke=msStaerke(v);
      msNotiere(B.seite,"leiter",v,ziel,d);
      const p=P.leiterPause*(1.3-ziel.a.health/100)*staerke, tempo=msTempo(ziel);
      ziel.pause=Math.max(ziel.pause,p); ziel.kraft=Math.max(0,ziel.kraft-P.leiterKraft*staerke*(1.2-ziel.a.will/100));
      v.verhindert+=p*tempo;
      v.lad=msNachladen(B,v); B.dran++;
      return;
    }
    msRat(B,v,offen);
  }

  const msStaerke=(v)=>(v.wurf<MS_P.wurfKraft?MS_P.muedeWurf+(1-MS_P.muedeWurf)*v.a.determination/100:1)*(0.75+0.5*v.a.power/100)*(MS.einzeln?MS_P.einzelWurf:1);

  function msSchleudern(B,v,offen){
    const P=MS_P, a=v.a, plan=v.plan;
    const waffe=plan.waffe;
    let ziel=plan.ziel;
    if(!msAktiv(ziel))ziel=msReihum(B,offen);
    v.plan=null;
    const muede=v.wurf<P.wurfKraft, staerke=msStaerke(v);
    v.wurf=Math.max(0,v.wurf-P.wurfKraft); v.lad=msNachladen(B,v)*(muede?1.25:1);
    B.dran++;
    const fehler=(rr()-0.5)*P.zielFehler*(1.3-a.dexterity/100)*(1.15-0.3*a.awareness/100);
    msFliegen(B,v,ziel,waffe,staerke,fehler);
  }

  // Der Wurf selbst: Flugbahn, Warnruf, Ausweichen (Werfer und Schiris).
  function msFliegen(B,v,ziel,waffe,staerke,fehler){
    const P=MS_P, art=P[waffe], extra=v.schiri?{schiri:true}:{};
    const vorhalt=ziel.pause>0||ziel.rast>0?0:msTempo(ziel)*art.flug;
    const w={art:waffe, von:v, ziel, x:ziel.x+fehler, y:Math.min(P.hoehe,ziel.y+vorhalt), rest:art.flug, staerke, radius:art.radius};
    B.wuerfe.push(w);
    msNotiere(B.seite,"wurf",v,ziel,null,{waffe, b:-1, wx:msRund(w.x), wy:msRund(w.y), flug:art.flug, radius:art.radius, ...extra});
    // WARNEN: ein Seilnachbar in Rufweite, der aufmerksam ist, ruft -- das Ziel weicht besser aus.
    let chance=P.ausweichBasis+0.30*ziel.a.awareness/100+0.35*ziel.a.dexterity/100;
    const rufer=msNachbarn(B,ziel).filter(o=>msAktiv(o)&&o.pause<=0&&msDist(o.x,o.y,ziel.x,ziel.y)<=P.warnNah)
      .sort((x,y)=>y.a.awareness-x.a.awareness)[0];
    if(rufer&&(rufer.warnKonto+=0.15+0.7*rufer.a.awareness/100)>=1){
      rufer.warnKonto-=1; chance+=P.warnPlus; rufer.geholfen+=0.5;
      msNotiere(B.seite,"warnung",rufer,ziel,msDist(rufer.x,rufer.y,ziel.x,ziel.y),{waffe});
    }
    // Der Schatten an der Wand: wer ihn frueh sieht und geschickt ist, weicht seitlich aus. Breites weicht man schwerer aus.
    if(waffe==="balken")chance*=0.6; else if(waffe==="fass")chance*=0.75;
    // Kein Wurf, sondern ein Konto: wer doppelt so gut ausweicht, weicht doppelt so oft aus -- ohne Glueck, das die Rangtreue kostet.
    if(!ziel.weich&&ziel.pause<=0&&ziel.rast<=0&&(ziel.weichKonto+=chance)>=1){
      ziel.weichKonto-=1;
      const weg=waffe==="balken"?art.radius+0.2:Math.max(P.ausweichWeg,art.radius+0.2);
      ziel.weich={rest:art.flug+0.2}; ziel.x=msSeilX(B,ziel,ziel.spur+(w.x>ziel.x?-1:1)*weg);
      msNotiere(B.seite,"ausweichen",ziel,v,null,{waffe, ...extra});
    }
  }

  // SCHIRIS: beide Burgen bekommen zur selben Zeit denselben Wurf auf denselben Seilplatz, mit demselben Zielfehler.
  function msSchiriWuerfe(dt){
    const P=MS_P;
    MS.schiriTakte.forEach((takt,i)=>{
      takt.rest-=dt;
      if(takt.rest>0)return;
      takt.rest+=P.schiriTakt;
      const n=takt.n++, waffe=(n+1)%P.schiriFass===0?"fass":"stein", zufall=rr()-0.5;
      for(const B of MS.burgen){
        const offen=B.kletterer.filter(msAktiv), v=B.schiris[i];
        if(!offen.length||!v)continue;
        const platz=(n+i)%B.kletterer.length;
        const ziel=B.kletterer.slice(platz).concat(B.kletterer.slice(0,platz)).find(msAktiv);
        v.x=ziel.x;
        msFliegen(B,v,ziel,waffe,P.schiriStaerke*(1-msGunst(B.seite)),zufall*P.zielFehler*(0.8+msGunst(B.seite)));
      }
    });
  }

  // Schild: ein Mitkletterer in Armnaehe (<=1 m) haelt den Schild ueber das Ziel.
  function msSchild(B,k){
    const P=MS_P;
    const s=B.kletterer.filter(o=>o!==k&&msAktiv(o)&&o.pause<=0&&o.schildBis<=MS.t&&msDist(o.x,o.y,k.x,k.y)<=P.schildNah)
      .sort((x,y)=>y.a.will-x.a.will)[0];
    if(!s||(s.schildKonto+=0.2+0.6*s.a.will/100)<1)return 1;
    s.schildKonto-=1; s.schildBis=MS.t+P.schildPause;
    s.kraft=Math.max(0,s.kraft-P.schildKraft); s.geholfen+=1;
    msNotiere(B.seite,"schild",s,k,msDist(s.x,s.y,k.x,k.y));
    return P.schildFaktor;
  }

  const msTrifft=(w,k)=>w.art==="balken"?Math.abs(k.x-w.x)<=MS_P.balken.radius&&Math.abs(k.y-w.y)<=MS_P.balken.hoch:msDist(k.x,k.y,w.x,w.y)<=w.radius;

  function msEinschlag(B,w){
    const P=MS_P, v=w.von;
    const offen=B.kletterer.filter(msAktiv);
    let getroffen=offen.filter(k=>msTrifft(w,k));
    // ZURUECKWERFEN: nur nahe der Krone (ab 10 m) und nahe am Werfer (quer <= 2 m); der Stein muss in Greifweite ankommen.
    const z=w.ziel;
    if(w.art==="stein"&&!v.schiri&&msAktiv(z)&&z.y>=P.zurueckAb&&Math.abs(z.x-v.x)<=P.zurueckQuer&&z.pause<=0&&msDist(z.x,z.y,w.x,w.y)<=P.greifNah
      &&(z.fangKonto+=0.2+0.4*z.a.dexterity/100+0.2*z.a.power/100)>=1){
      z.fangKonto-=1;
      msNotiere(B.seite,"zurueck",z,v,Math.abs(z.x-v.x),{waffe:w.art});
      B.rueck.push({von:z, ziel:v, x:v.x, rest:P.zurueckFlug});
      return;
    }
    // Nur Fass, Bienen und Balken treffen mehrere.
    if(w.art==="stein"||w.art==="oel")getroffen=getroffen.includes(w.ziel)?[w.ziel]:[];
    const wort={waffe:w.art, wx:msRund(w.x), wy:msRund(w.y), b:-1, ...(v.schiri?{schiri:true}:{})};
    if(!getroffen.length){
      if(msAktiv(w.ziel))msNotiere(B.seite,"vorbei",v,w.ziel,msDist(w.ziel.x,w.ziel.y,w.x,w.y),wort);
      return;
    }
    for(const k of getroffen){
      msNotiere(B.seite,"treffer",v,k,msDist(k.x,k.y,w.x,w.y),wort);
      const schild=w.art==="oel"||w.art==="bienen"?1:msSchild(B,k);
      const tempo=msTempo(k);
      if(!v.schiri)v.treffer++;
      const wirkt=(m)=>{ if(!v.schiri)v.verhindert+=m; };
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
      if(rr()<P.kopf*wucht*Math.max(0,1.3-k.a.health/100))msVerletze(B,k,w.art,v);
    }
    msSeilKlemmen(B);
  }

  function msRueckflug(B,r){
    const P=MS_P, v=r.ziel;
    const d=Math.abs(v.x-r.x);
    if(d<=P.zurueckQuer&&rr()<0.35+0.5*r.von.a.dexterity/100){
      msPlanAbbrechen(B,v); v.lad=Math.max(v.lad,0)+P.zurueckLaehmung; r.von.geholfen+=2;
      msNotiere(B.seite,"zurueck_treffer",r.von,v,d);
    }
  }

  const msGrundTempo=(k)=>Math.max(MS_P.tempoMin,(MS_P.tempoSockel+MS_P.tempoSpanne*msMix(k.a,MS_P.tempoMix)/100)*MS.tempoF);
  function msTempo(k){
    const P=MS_P;
    let v=msGrundTempo(k);
    if(k.kraft<P.muedeAb*k.voll)v*=Math.min(1,P.muedeBoden+P.muedeSpanne*k.a.determination/100);
    if(k.oel>0)v*=0.45+0.45*k.a.will/100;
    if(k.bienen>0)v*=P.bienen.tempo;
    return v;
  }

  // Raeuberleiter: wer auf festem Stand (Boden, Absatz) unter einem Mitkletterer steht, schiebt ihn hoch (einmal je Stufe).
  function msRaeuberleiter(B,basis){
    const P=MS_P;
    if(!msAktiv(basis)||basis.pause>0||basis.kraft<0.35*basis.voll)return;
    const stufe=[0,...P.absaetze].find(h=>basis.y>=h-0.05&&basis.y<=h+0.6);
    if(stufe===undefined||basis.leiterStufen[stufe])return;
    const k=B.kletterer.find(o=>o!==basis&&msAktiv(o)&&o.pause<=0&&o.rast<=0&&!o.gehobenStufen[stufe]&&
      o.y-basis.y>=0.2&&o.y-basis.y<=P.leiterHoch&&Math.abs(o.x-basis.x)<=P.leiterQuer);
    if(!k)return;
    basis.leiterStufen[stufe]=1;
    if((basis.leiterKonto+=0.3+0.6*basis.a.power/100)<1)return;
    basis.leiterKonto-=1;
    const abstand=msDist(basis.x,basis.y,k.x,k.y);
    let y=Math.min(P.hoehe,k.y+P.leiterHub);
    for(const o of msNachbarn(B,k))y=Math.min(y,Math.max(k.y,o.y+msMaxAbstand(k,o)));
    if(y-k.y<0.2)return;
    msNotiere(B.seite,"raeuberleiter",basis,k,abstand,{hub:msRund(y-k.y)});
    k.gehobenStufen[stufe]=1;
    basis.geholfen+=y-k.y; basis.kraft=Math.max(0,basis.kraft-P.leiterHubKraft);
    k.y=y;
    if(k.y>=P.hoehe)msOben(B,k);
  }

  function msOben(B,k){
    k.oben=MS.t; k.pause=0; k.rast=0;
    k.arbeit+=msTempo(k)*Math.max(0,MS_P.dauer-MS.t);   // wer oben ist, haette in der Restzeit weitergeklettert
    msNotiere(B.seite,"oben",k,k,null,{zeit:msRund(MS.t)});
  }

  // Wer oben ist, zieht den Seilnachbarn darunter hoch.
  function msAnker(B,k,dt){
    const P=MS_P;
    const unten=msNachbarn(B,k).filter(o=>msAktiv(o)&&o.y<k.y).sort((x,y)=>x.y-y.y)[0];
    if(!unten||k.kraft<=P.zugAb*k.voll)return;
    msZiehen(B,k,unten,dt);
  }
  function msZiehen(B,k,unten,dt){
    const P=MS_P;
    const vor=unten.y; unten.y=Math.min(P.hoehe,unten.y+(P.zugRate+P.zugPower*k.a.power/100)*dt);
    k.gezogen+=unten.y-vor; k.kraft=Math.max(0,k.kraft-P.zugKraft*dt);
    if(MS.t>=k.zugMeldung){ k.zugMeldung=MS.t+6; msNotiere(B.seite,"zug",k,unten,msDist(k.x,k.y,unten.x,unten.y)); }
    if(unten.y>=P.hoehe)msOben(B,unten);
  }

  function msKlettern(B,k,dt){
    const P=MS_P, a=k.a;
    if(!msAktiv(k)){ if(k.oben!=null&&!k.verletzt)msAnker(B,k,dt); return; }
    k.kletterZeit+=dt;
    if(k.oel>0)k.oel-=dt;
    if(k.bienen>0)k.bienen-=dt;
    if(k.weich){ k.weich.rest-=dt; if(k.weich.rest<=0)k.weich=null; }
    else if(k.x!==k.spur)k.x=msSeilX(B,k,k.spur);
    if(k.rast>0){
      k.rast-=dt; k.kraft=Math.min(k.voll,k.kraft+P.rastRate*dt);
      return;
    }
    if(k.pause>0){ k.pause-=dt; return; }
    // Eigene Kletterarbeit: so weit waere er mit diesem Tempo gekommen (auch wenn das Seil ihn bremst) -- nur fuer den Solo-Wert.
    k.arbeit+=msTempo(k)*dt;
    const zehrM=P.zehr*(1.45-0.9*msMix(a,P.griffMix)/100);
    // Seil gespannt? Dann zieht der Obere den Nachbarn unter sich mit (und wartet).
    const unten=msNachbarn(B,k).filter(o=>msAktiv(o)&&k.y-o.y>=msMaxAbstand(k,o)-0.02).sort((x,y)=>x.y-y.y)[0];
    if(unten){
      if(k.kraft>P.zugAb*k.voll)msZiehen(B,k,unten,dt);
      return;
    }
    const v=msTempo(k), vorher=k.y;
    let y=Math.min(P.hoehe,k.y+v*dt);
    for(const o of msNachbarn(B,k))y=Math.min(y,Math.max(vorher,o.y+msMaxAbstand(k,o)));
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
          msNotiere(B.seite,"rast",k,k,null,{dauer:msRund(k.rast)});
        }
      }
    }
    if(k.y>=P.hoehe){ msOben(B,k); return; }
    // Fehlgriff: je gewonnenem Meter einmal.
    if(k.y>=k.naechsterGriff){
      k.naechsterGriff=Math.floor(k.y)+1;
      const muede=k.kraft<P.muedeAb*k.voll, will=1.2-a.will/100;
      const p=Math.max(0.008,P.rutschBasis-P.rutschDex*a.dexterity/100)+(muede?P.rutschMuede*will:0)+(k.oel>0?P.rutschOel*will:0)+(k.bienen>0?P.bienen.rutsch*will:0);
      // Fehlgriff-Konto statt Wurf je Meter: gleich oft wie erwartet, ohne Pech in Serie.
      // Nach dem Sturz sofort am Seil nachziehen: sonst saehe der naechste im selben Tick ein ueberdehntes Seil (Zug ueber mehr als 3 m).
      if((k.rutschKonto+=p)>=1){ k.rutschKonto-=1; msAbsturz(B,k); msSeilKlemmen(B); }
    }
  }

  // Nur Kletterer haben Hoehenmeter; wer oben wirft, hat 0.
  function msHoehe(k){ return k.werfer?0:k.y; }
  function msMeter(){
    const m=[0,0];
    for(const u of LAEUFER){ const k=MS.A.get(u.id); if(k)m[u.seite]+=msHoehe(k); }
    return m.map((x,s)=>Math.round(Math.max(0,x-MS.strafe[s])*10)/10);
  }
  const msWurfLeistung=(k)=>k.verhindert+MS_P.wertTreffer*k.treffer;
  function msKletterTeile(k){
    const P=MS_P;
    return {hoehe:msHoehe(k)*P.wertHoehe, arbeit:k.arbeit*P.wertArbeit, rest:k.oben==null?0:(P.dauer-k.oben)*P.wertRest,
      zug:k.gezogen*P.wertZug, halt:k.gehalten*P.wertHalt, hilfe:k.geholfen*P.wertHilfe, abwehr:0};
  }
  function msWertTeile(k){
    if(!k.werfer)return msKletterTeile(k);
    const P=MS_P, W=MS.fair?P.fair:P;
    let kletter=0, tempo=0, nk=0, wurf=0, nw=0;
    for(const o of MS.A.values()){
      if(o.werfer){ wurf+=msWurfLeistung(o); nw++; }
      else { const t=msKletterTeile(o); kletter+=t.hoehe+t.arbeit+t.rest+t.zug+t.halt+t.hilfe; tempo+=msGrundTempo(o); nk++; }
    }
    // "So viel wert wie ein gleich guter Kletterer": Kletterer-Schnitt, verschoben nach seinem eigenen Koennen an der Wand, mal Wurfleistung.
    const gleich=nk?W.werferAnteil*(kletter/nk)*Math.pow(msGrundTempo(k)/Math.max(1e-6,tempo/nk),W.werferGleich):0;
    const schnitt=nw?wurf/nw:0;
    const abwehr=Math.max(0,gleich*(1+W.werferSpanne*(msWurfLeistung(k)-schnitt)/Math.max(1,schnitt))-k.strafe);
    return {hoehe:0, arbeit:0, rest:0, zug:0, halt:0, hilfe:0, abwehr};
  }
  // Der Wert, nach dem bahnRangliste() ordnet (Solo).
  function msWert(u){
    const k=MS&&MS.A.get(u.id); if(!k)return 0;
    const t=msWertTeile(k);
    return t.hoehe+t.arbeit+t.rest+t.zug+t.halt+t.hilfe+t.abwehr;
  }
  // CLIMBING-WERTUNG: gilt im echten Spiel nur mit dem Umschlag-Feld; Sonden ohne Umschlag rechnen "neu", Rueckweg bahnFlags({climbingWertung:"alt"}).
  function msWertungNeu(){
    if(BAHN_FLAGS.climbingWertung)return BAHN_FLAGS.climbingWertung!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId;
    return f&&f.climbingMauersturm==="neu"?f.climbingWertung==="neu":true;
  }
  // Laeuferpunkte "neu": absolut aus dem Wert (nicht Rang im eigenen Duell), damit die Spielerpunkte ueber alle Duelle vergleichen.
  const msPunkte=(u,n)=>Math.round(msWert(u)*n/MS_P.fair.punkteSpitze*100)/100;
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
      if(k.oben!=null){ u.fertig=k.oben; rennFertig.push(u); }
    }
    MS.dauern.push(msRund(MS.t));
    msNotiere(-1,"ende",null,null,null,{dauer:msRund(MS.t), stand:msMeter()});
    const w=bahnRangliste();
    msLetzteMessung={zeit:msRund(rennT), dauern:MS.dauern.slice(), seilMax:msRund(MS.seilMax),
      burgen:MS.burgen.map(B=>({seite:B.seite, kletterer:B.kletterer.map(k=>k.u.n), werfer:B.werfer?B.werfer.u.n:null, schiris:B.schiris.length})),
      seiten:msTeamstand().seiten, protokoll:MS.protokoll,
      laeufer:w.reihe.map((u,i)=>{ const k=MS.A.get(u.id);
        return {id:u.id, n:u.n, seite:u.seite, seilNr:1, werfer:k.werfer, platz:i+1, punkte:w.punkte.get(u.id)??0, hoehe:msRund(msHoehe(k)),
          oben:k.oben==null?null:msRund(k.oben), gezogen:msRund(k.gezogen), gehalten:k.gehalten, treffer:k.treffer, verhindert:msRund(k.verhindert),
          verletzt:k.verletzt, strafe:k.strafe, wert:msRund(msWert(u))}; })};
  }

  function stepMauersturm(dt){
    if(done)return;
    rennT+=dt;
    MS.t+=dt;
    msSchiriWuerfe(dt);
    for(const B of MS.burgen){
      if(B.werfer)msWerfen(B,B.werfer,dt);
      for(let i=B.wuerfe.length-1;i>=0;i--){
        const w=B.wuerfe[i];
        w.rest-=dt;
        if(w.rest<=0){ B.wuerfe.splice(i,1); msEinschlag(B,w); }
      }
      for(let i=B.rueck.length-1;i>=0;i--){
        const r=B.rueck[i];
        r.rest-=dt;
        if(r.rest<=0){ B.rueck.splice(i,1); msRueckflug(B,r); }
      }
      for(const k of B.kletterer)msKlettern(B,k,dt);
      msSeilKlemmen(B);
      for(const k of B.kletterer)msRaeuberleiter(B,k);
      msSeilMessen(B);
      for(const k of B.kletterer){ k.u.pos=k.y/MS_P.hoehe; k.u.hoch=k.u.pos; }
    }
    if(MS.t>=MS_P.dauer-1e-9||!MS.burgen.some(B=>B.kletterer.some(msAktiv)))msSpielEnde();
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

