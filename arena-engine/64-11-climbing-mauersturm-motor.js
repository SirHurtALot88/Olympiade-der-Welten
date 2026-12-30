  // ==================== CLIMBING: MAUERSTURM (Rechnung) ====================
  // Format "Mauersturm" (30.12., docs/design/climbing-format-30-12.md Fassung 1, docs/regeln/abnahme-arena.md "Mauersturm").
  // Chris, 30.12.: „3 + 4 oder 5 könnte ich mir vorstellen“ und „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“.
  // NUR RECHNUNG: keine Buehne, keine Bilder, keine Zurufe, kein Charakter. Eine Seilschaft klettert die Burgmauer, die Gegner stehen
  // oben und werfen, danach wird getauscht. Es zaehlt die Hoehe am Ende des Durchgangs. Im Spiel AUS, bis die Buehne gebaut ist
  // (Konstante MAUERSTURM_BUEHNE_GEBAUT in lib/resolve/climbing-mauersturm.ts); Tests und Messung: __arena.bahnFlags({climbingFormat:"mauersturm"}).
  //
  // WERTUNG in derselben Form wie jede Bahn: u.pos/u.hoch = Endhoehe/H, u.fertig = Zeit im eigenen Durchgang (nur oben angekommen),
  // Rangpunkte aus bahnRangliste() (Reihenfolge msWert), Teamstand = Summe der Hoehenmeter (msTeamstand).
  //
  // FAIRNESS: ein Kraftvorrat je Kletterer, aber VOR dem Spiel geteilt (Anteil `wurfAnteil` fuers Werfen, Rest fuer die Wand). So ist es
  // gleich, ob man erst klettert oder erst wirft (bei einem Seil wuerde sonst Heim frisch klettern und Gast erst nach dem Werfen).
  //
  // PROTOKOLL (fuer die spaetere Buehne und den Test): jeder Eintrag {t, phase, art, a, z, ax, ay, zx, zy, abstand}; a = Akteur (id),
  // z = Ziel (id), Orte in Metern (x quer, y Hoehe), abstand = Abstand, der den Kontakt erlaubt hat. Kontakte nur bei echter Naehe.
  const MS_P_STANDARD={
    hoehe:12, absaetze:[4,8], dauer:25, pause:1.5,          // Wand in m, Durchgang hoechstens 25 s
    seil:3,                                                  // hoechstens 3 m zwischen zwei Kletterern am Seil
    spur:0.8,                                                // Quer-Abstand der Kletterlinien in m
    leiter:[8.6,11.4],                                       // hier steht man auf der Leiter (reicht bis an die Mauerkrone)
    // Griffe je Sekunde: m/s = sockel + spanne * Mix/100
    tempoSockel:-0.4, tempoSpanne:1.45, tempoMin:0.06,     // steil: die Besseren sollen meistens gewinnen (Rangtreue)
    // Mischungen und Fehlgriff-Zahlen sind auf die Matrix abgestimmt (docs/regeln/abnahme-arena.md "Mauersturm") -- bewusst NICHT gleich der Matrix.
    tempoMix:{stamina:.21, determination:.12, speed:.19, dexterity:.14, health:.13, power:.07, awareness:.09, will:.05},
    // Kraft: Vorrat = basis + Mix*spanne; Verbrauch je Meter = zehr * (1,45 - 0,9 * Griff/100)
    kraftBasis:14, kraftSpanne:1.0, kraftMix:{stamina:.52, determination:.09, health:.21, will:.10, power:.08},
    zehr:8, griffMix:{stamina:.31, will:.25, power:.13, dexterity:.31},
    wurfAnteil:0.2,
    muedeAb:0.3, muedeBoden:0.28, muedeSpanne:0.75,          // unter 30 % Kraft: Tempo * (boden + spanne * Determination/100)
    rastRate:8, rastMax:3.5,
    // Verteidiger
    nachladen:7, nachladenSpeed:2.6, ersterWurf:[0.8,2.6], wurfKraft:7, muedeWurf:0.35,
    stein:{flug:1.2, radius:0.6}, oel:{flug:1.8, radius:0.8, dauer:2, anteil:0.22},
    zielFehler:1.5, ausweichBasis:0.05, ausweichWeg:0.9, lauf:2.0,
    trefferPause:0.08, trefferPauseHealth:0.5, trefferKraft:1.0, trefferKraftHealth:7,
    kopf:0.003,                                              // Stein am Kopf (mal 1,3 - Health/100)
    leiterPause:0.9, leiterKraft:5, leiterReichweite:1.0,
    // Fehlgriff je gewonnenem Meter
    rutschBasis:0.03, rutschDex:0.028, rutschMuede:0.025, rutschOel:0.09,
    haltBasis:0.7, haltPower:0.6, pendelPause:1.4, haltKraft:6,
    // Seil: Vorderer zieht (kostet Kraft) oder wartet
    zugAb:0.35, zugRate:0.10, zugPower:0.22, zugKraft:3.5,
    // Seil kappen (verboten): nur mit der Hand am obersten Haken (Armlaenge)
    armLaenge:0.8, kappenChance:0.006, schiriSieht:0.5, kappenStrafe:2,
    // Solo-Wert: Hoehe + Restzeit + gezogene Meter + gehaltene Stuerze + verhinderte Meter gegenueber dem Schnitt
    wertRest:0.08, wertZug:0.6, wertHalt:0.25, wertAbwehr:0.03
  };
  let MS_P=JSON.parse(JSON.stringify(MS_P_STANDARD));
  let msLetzteMessung=null;   // Messwerte des zuletzt beendeten Spiels (nur Mess-/Testzugriff)

  const msGruppen=(n)=>({1:[1],2:[2],3:[3],4:[2,2],5:[3,2],6:[3,3]})[n]||canyonSeilGroessen(n);
  function msTeile(liste,groessen){ const out=[]; let i=0; for(const g of groessen){ out.push(liste.slice(i,i+g)); i+=g; } return out; }
  const msMix=(a,mix)=>{ let s=0; for(const k in mix)s+=mix[k]*a[k]; return s; };
  const msDist=(x1,y1,x2,y2)=>Math.hypot(x1-x2,y1-y2);
  const msRund=(x)=>Math.round(x*1000)/1000;

  // Durchgangsplan: abwechselnd Heim und Gast, je Seil einmal. Verteidiger sind die Seile der anderen Seite in umgekehrter Reihenfolge
  // (Tabelle im Entwurf); haben die Seiten verschieden viele Seile, wird die verteidigende Seite neu aufgeteilt -- jeder genau einmal.
  function msPlan(seile,reihen){
    const phasen=[], seiten=[0,1];
    const abwehr=seiten.map(s=>{
      const gegner=1-s, n=seile[s].length;
      if(!n)return [];
      if(seile[gegner].length===n)return [...seile[gegner]].reverse();
      const r=reihen[gegner], basis=Math.floor(r.length/n), rest=r.length%n;
      return msTeile(r,Array.from({length:n},(_,i)=>basis+(i<rest?1:0))).reverse();
    });
    for(let i=0;i<Math.max(seile[0].length,seile[1].length);i++)
      for(const s of seiten)if(seile[s][i])phasen.push({seite:s, seil:i, kletterer:seile[s][i], verteidiger:abwehr[s][i]||[]});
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
        x:0, spur:0, y:0, pause:0, oel:0, weich:null, rast:0, rasten:{}, seil:null, seilNr:0, ab:false, verletzt:false, oben:null,
        naechsterGriff:1, ende:null, rutschKonto:rr(), weichKonto:0.5, gezogen:0, gehalten:0, verhindert:0, strafe:0, kletterZeit:0, lad:0, hand:0, rot:false});
      u.pos=0; u.hoch=0; u.fertig=null; u.startT=0;
    }
    const reihen=[0,1].map(s=>canyonSlotReihe(LAEUFER.filter(u=>u.seite===s)).map(u=>A.get(u.id)));
    const seile=reihen.map(r=>r.length?msTeile(r,msGruppen(r.length)):[]);
    seile.forEach((liste)=>liste.forEach((S,i)=>S.forEach((k,j)=>{ k.seilNr=i+1; k.spur=j*P.spur; k.x=k.spur; })));
    MS={A, phasen:msPlan(seile,reihen), pi:0, t:0, pause:0, laufend:null, protokoll:[], seilMax:0, ziel:0, dauern:[]};
    msPhaseStarten();
  }

  function msNotiere(art,von,nach,abstand,extra){
    const e={t:msRund(rennT), phase:MS.pi+1, art, a:von?von.id:-1, z:nach?nach.id:-1,
      ax:von?msRund(von.x):null, ay:von?msRund(von.y):null, zx:nach?msRund(nach.x):null, zy:nach?msRund(nach.y):null,
      abstand:abstand==null?null:msRund(abstand)};
    if(extra)Object.assign(e,extra);
    MS.protokoll.push(e);
  }

  function msPhaseStarten(){
    const P=MS_P, ph=MS.phasen[MS.pi];
    MS.t=0;
    const F={seil:new Set(ph.kletterer), gekappt:false, wuerfe:[], dran:0, haken:null};
    MS.laufend=F;
    for(const k of ph.kletterer){ k.y=0; k.x=k.spur; k.seil=F; k.geklettert=true; }
    // Oberster Haken: ueber der Seilschaft an der Mauerkrone.
    F.haken={x:ph.kletterer.reduce((s,k)=>s+k.spur,0)/Math.max(1,ph.kletterer.length), y:P.hoehe};
    ph.verteidiger.forEach((v,i)=>{
      if(v.verletzt)return;   // wer verletzt auf dem Absatz sitzt, wirft nicht
      v.y=P.hoehe; v.x=i*1.4-0.4; v.lad=P.ersterWurf[0]+rr()*(P.ersterWurf[1]-P.ersterWurf[0]); v.hand=0;
    });
    msNotiere("durchgang",null,null,null,{seite:ph.seite, seil:ph.seil+1,
      kletterer:ph.kletterer.map(k=>k.id), verteidiger:ph.verteidiger.map(v=>v.id), stand:msMeter()});
  }

  const msAktiv=(k)=>!k.verletzt&&k.oben==null;
  const msAmSeil=(F,k)=>!F.gekappt&&!k.ab&&!k.verletzt&&k.oben==null&&F.seil.has(k);
  const msAbsatzUnter=(y)=>{ let h=0; for(const a of MS_P.absaetze)if(a<y-0.01)h=a; return h; };
  const msMaxAbstand=(k,o)=>Math.sqrt(Math.max(0.01,MS_P.seil*MS_P.seil-(k.x-o.x)*(k.x-o.x)))-0.01;

  // Quer ausweichen (und zurueck) nur so weit, wie das Seil es zulaesst.
  function msSeilX(ph,F,k,wunsch){
    if(!msAmSeil(F,k))return wunsch;
    let lo=-Infinity, hi=Infinity;
    for(const o of ph.kletterer)if(o!==k&&msAmSeil(F,o)){
      const r=Math.sqrt(Math.max(0,MS_P.seil*MS_P.seil-(k.y-o.y)*(k.y-o.y)))-0.01;
      lo=Math.max(lo,o.x-r); hi=Math.min(hi,o.x+r);
    }
    return lo>hi?k.x:Math.max(lo,Math.min(hi,wunsch));
  }
  // Seil: kein Paar am Seil weiter als 3 m (echter Abstand). Wer hoeher steht, wird gehalten bzw. mitgerissen.
  function msSeilKlemmen(ph,F){
    const am=ph.kletterer.filter(k=>msAmSeil(F,k)).sort((a,b)=>a.y-b.y);
    for(let i=1;i<am.length;i++){
      let grenze=Infinity;
      for(let j=0;j<i;j++)grenze=Math.min(grenze,am[j].y+msMaxAbstand(am[i],am[j]));
      if(am[i].y>grenze)am[i].y=Math.max(0,grenze);
    }
  }
  function msSeilMessen(ph,F){
    const am=ph.kletterer.filter(k=>msAmSeil(F,k));
    for(let i=0;i<am.length;i++)for(let j=i+1;j<am.length;j++)MS.seilMax=Math.max(MS.seilMax,msDist(am[i].x,am[i].y,am[j].x,am[j].y));
  }

  function msVerletze(k,grund,von){
    const F=k.seil;
    k.verletzt=true; k.y=msAbsatzUnter(k.y); k.pause=0;
    msNotiere("verletzt",von||k,k,null,{grund});
    if(F)F.seil.delete(k);
  }

  function msAbsturz(ph,F,k){
    const P=MS_P, a=k.a;
    const partner=msAmSeil(F,k)?ph.kletterer.filter(o=>o!==k&&msAmSeil(F,o)):[];
    partner.sort((x,y)=>msDist(k.x,k.y,x.x,x.y)-msDist(k.x,k.y,y.x,y.y));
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
      halter.y=Math.min(halter.y,zurueck); halter.pause=Math.max(halter.pause,P.pendelPause*(1.35-halter.a.determination/100));
    } else msNotiere("sturz",k,k,null,{hoehe:msRund(k.y-zurueck)});
    const fall=k.y-zurueck;
    k.y=zurueck; k.pause=Math.max(k.pause,P.pendelPause*(1.35-a.determination/100));
    if(!halter&&!msAmSeil(F,k)&&fall>3&&rr()<0.5*(1.2-a.health/100))msVerletze(k,"sturz");
  }

  function msWerfen(ph,F,v,dt){
    const P=MS_P, a=v.a;
    if(v.rot||v.verletzt)return;
    const offen=ph.kletterer.filter(msAktiv);
    if(!offen.length)return;
    // Reihum ueber die Kletterer: jeder bekommt gleich viel ab, die Besten nicht mehr als die anderen.
    const ziel=offen[(F.dran+ph.verteidiger.indexOf(v))%offen.length];
    const dx=ziel.x-v.x;
    v.x+=Math.sign(dx)*Math.min(Math.abs(dx),P.lauf*dt);
    // SEIL KAPPEN: nur mit der Hand am obersten Haken.
    const reichweite=msDist(v.x,v.y,F.haken.x,F.haken.y);
    if(!F.gekappt&&reichweite<=P.armLaenge){
      if(!v.hand){
        v.hand=1;
        const oben=offen.filter(k=>msAmSeil(F,k)&&k.y>2).sort((x,y)=>y.y-x.y)[0];
        if(oben&&rr()<P.kappenChance){
          if(rr()<P.schiriSieht){
            v.rot=true; v.strafe+=P.kappenStrafe;
            msNotiere("kappen_rot",v,oben,reichweite);
          } else {
            msNotiere("kappen",v,oben,reichweite);
            oben.ab=true; F.seil.delete(oben);
            const unten=msAbsatzUnter(oben.y), fall=oben.y-unten;
            oben.y=unten; oben.pause=Math.max(oben.pause,P.pendelPause);
            v.verhindert+=fall;
            if(fall>3&&rr()<0.5*(1.2-oben.a.health/100))msVerletze(oben,"sturz",v);
          }
          return;
        }
      }
    } else v.hand=0;
    v.lad-=dt;
    if(v.lad>0)return;
    const nachladen=P.nachladen-P.nachladenSpeed*a.speed/100;
    const muede=v.wurf<P.wurfKraft;
    const staerke=(muede?P.muedeWurf+(1-P.muedeWurf)*a.determination/100:1)*(0.75+0.5*a.power/100);
    v.wurf=Math.max(0,v.wurf-P.wurfKraft);
    v.lad=nachladen*(muede?1.25:1);
    F.dran++;
    // Leiter wegdruecken: nur wer darauf steht, nur wenn der Verteidiger an ihr steht.
    if(ziel.y>=P.leiter[0]&&ziel.y<=P.leiter[1]&&Math.abs(v.x-ziel.x)<=P.leiterReichweite){
      const d=Math.abs(v.x-ziel.x);
      msNotiere("leiter",v,ziel,d);
      const p=P.leiterPause*(1.3-ziel.a.health/100)*staerke, tempo=msTempo(ziel);
      ziel.pause=Math.max(ziel.pause,p); ziel.kraft=Math.max(0,ziel.kraft-P.leiterKraft*staerke*(1.2-ziel.a.will/100));
      v.verhindert+=p*tempo;
      return;
    }
    const oel=rr()<P.oel.anteil;
    const art=oel?P.oel:P.stein;
    const fehler=(rr()-0.5)*P.zielFehler*(1.3-a.dexterity/100)*(1.15-0.3*a.awareness/100);
    const vorhalt=ziel.pause>0?0:msTempo(ziel)*art.flug;
    const w={art:oel?"oel":"stein", von:v, ziel, x:ziel.x+fehler, y:Math.min(P.hoehe,ziel.y+vorhalt), rest:art.flug, staerke, radius:art.radius};
    F.wuerfe.push(w);
    msNotiere(w.art+"_wurf",v,ziel,null,{wx:msRund(w.x), wy:msRund(w.y), flug:art.flug});
    // Der Schatten an der Wand: wer ihn frueh sieht und geschickt ist, weicht seitlich aus.
    const chance=P.ausweichBasis+0.30*ziel.a.awareness/100+0.35*ziel.a.dexterity/100;
    // Kein Wurf, sondern ein Konto: wer doppelt so gut ausweicht, weicht doppelt so oft aus -- ohne Glueck, das die Rangtreue kostet.
    if(!ziel.weich&&ziel.pause<=0&&(ziel.weichKonto+=chance)>=1){
      ziel.weichKonto-=1;
      ziel.weich={rest:art.flug+0.2}; ziel.x=msSeilX(ph,F,ziel,ziel.spur+(w.x>ziel.x?-1:1)*P.ausweichWeg);
      msNotiere("ausweichen",ziel,v,null);
    }
  }

  function msEinschlag(ph,F,w){
    const P=MS_P, k=w.ziel;
    if(!msAktiv(k))return;
    const d=msDist(k.x,k.y,w.x,w.y);
    if(d>w.radius){ msNotiere(w.art+"_vorbei",w.von,k,d,{wx:msRund(w.x), wy:msRund(w.y)}); return; }
    msNotiere(w.art+"_treffer",w.von,k,d,{wx:msRund(w.x), wy:msRund(w.y)});
    const tempo=msTempo(k);
    if(w.art==="oel"){
      k.oel=P.oel.dauer*w.staerke*(1.3-k.a.will/100);
      w.von.verhindert+=k.oel*tempo*0.35;
      return;
    }
    const weg=Math.max(0,1.15-k.a.health/100);
    const p=(P.trefferPause+P.trefferPauseHealth*weg)*w.staerke;
    const kr=(P.trefferKraft+P.trefferKraftHealth*weg)*w.staerke;
    k.pause=Math.max(k.pause,p); k.kraft=Math.max(0,k.kraft-kr);
    w.von.verhindert+=p*tempo+kr/P.zehr*0.5;
    if(rr()<P.kopf*Math.max(0,1.3-k.a.health/100))msVerletze(k,"stein",w.von);
  }

  function msTempo(k){
    const P=MS_P;
    let v=Math.max(P.tempoMin,P.tempoSockel+P.tempoSpanne*msMix(k.a,P.tempoMix)/100);
    if(k.kraft<P.muedeAb*k.voll)v*=Math.min(1,P.muedeBoden+P.muedeSpanne*k.a.determination/100);
    if(k.oel>0)v*=0.45+0.45*k.a.will/100;
    return v;
  }

  function msKlettern(ph,F,k,dt){
    const P=MS_P, a=k.a;
    if(!msAktiv(k))return;
    k.kletterZeit+=dt;
    if(k.oel>0)k.oel-=dt;
    if(k.weich){ k.weich.rest-=dt; if(k.weich.rest<=0)k.weich=null; }
    else if(k.x!==k.spur)k.x=msSeilX(ph,F,k,k.spur);
    if(k.rast>0){
      k.rast-=dt; k.kraft=Math.min(k.voll,k.kraft+P.rastRate*dt);
      return;
    }
    if(k.pause>0){ k.pause-=dt; return; }
    const zehrM=P.zehr*(1.45-0.9*msMix(a,P.griffMix)/100);
    // Seil gespannt? Dann zieht der Vordere den Untersten mit oder wartet.
    if(msAmSeil(F,k)){
      const unten=ph.kletterer.filter(o=>o!==k&&msAmSeil(F,o)&&k.y-o.y>=msMaxAbstand(k,o)-0.02).sort((x,y)=>x.y-y.y)[0];
      if(unten){
        if(k.kraft>P.zugAb*k.voll){
          const zug=(P.zugRate+P.zugPower*a.power/100)*dt;
          const vor=unten.y; unten.y=Math.min(P.hoehe,unten.y+zug);
          k.gezogen+=unten.y-vor; k.kraft=Math.max(0,k.kraft-P.zugKraft*dt);
          if(!k.zog){ k.zog=1; msNotiere("zug",k,unten,msDist(k.x,k.y,unten.x,unten.y)); }
        }
        return;
      }
      k.zog=0;
    }
    const v=msTempo(k), vorher=k.y;
    let y=Math.min(P.hoehe,k.y+v*dt);
    if(msAmSeil(F,k))for(const o of ph.kletterer)if(o!==k&&msAmSeil(F,o))y=Math.min(y,Math.max(vorher,o.y+msMaxAbstand(k,o)));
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
    if(k.y>=P.hoehe){
      k.oben=MS.t; F.seil.delete(k);
      msNotiere("oben",k,k,null,{zeit:msRund(MS.t)});
      return;
    }
    // Fehlgriff: je gewonnenem Meter einmal.
    if(k.y>=k.naechsterGriff){
      k.naechsterGriff=Math.floor(k.y)+1;
      const muede=k.kraft<P.muedeAb*k.voll, will=1.2-a.will/100;
      const p=Math.max(0.008,P.rutschBasis-P.rutschDex*a.dexterity/100)+(muede?P.rutschMuede*will:0)+(k.oel>0?P.rutschOel*will:0);
      // Fehlgriff-Konto statt Wurf je Meter: gleich oft wie erwartet, ohne Pech in Serie.
      // Nach dem Sturz sofort am Seil nachziehen: sonst saehe der naechste im selben Tick ein ueberdehntes Seil (Zug ueber mehr als 3 m).
      if((k.rutschKonto+=p)>=1){ k.rutschKonto-=1; msAbsturz(ph,F,k); msSeilKlemmen(ph,F); }
    }
  }

  function msPhaseBeenden(ph){
    for(const k of ph.kletterer){
      k.ende=k.y;   // Endhoehe festhalten: beim Verteidigen steht er spaeter auf der Mauerkrone
      k.u.pos=k.u.hoch=Math.max(0,k.y/MS_P.hoehe);
      k.seil=null; k.weich=null; k.x=k.spur;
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
    return {hoehe:msHoehe(k), rest:k.oben==null?0:(P.dauer-k.oben)*P.wertRest, zug:k.gezogen*P.wertZug, halt:k.gehalten*P.wertHalt,
      abwehr:(k.verhindert-mittel)*P.wertAbwehr};
  }
  // Der Wert, nach dem bahnRangliste() ordnet (Solo).
  function msWert(u){
    const k=MS&&MS.A.get(u.id); if(!k)return 0;
    const t=msWertTeile(k);
    return t.hoehe+t.rest+t.zug+t.halt+t.abwehr;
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
        return {id:u.id, n:u.n, seite:u.seite, seilNr:k.seilNr, platz:i+1, punkte:w.punkte.get(u.id)??0, hoehe:msRund(t.hoehe),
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
    for(const k of ph.kletterer)msKlettern(ph,F,k,dt);
    msSeilKlemmen(ph,F);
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

