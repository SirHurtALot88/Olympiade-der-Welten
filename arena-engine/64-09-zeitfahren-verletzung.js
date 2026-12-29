  // ==================== ZEITFAHREN: VERLETZUNG ALS MOMENT (23.12.) ====================
  // Der Wurf (ob, wie schwer, welcher Name) faellt VOR dem Rennen in der App (lib/verletzung/verletzungs-moment.ts) und steht als `vm["time-trial"]` = {ab, faktor, name, schwere} am Kaderspieler.
  // Hier haengt er an einen echten Moment: ab `ab` (Anteil ueber alle Etappen) an den ersten Rausschub, Sturz, misslungenen Angriff oder Eissturz des Fahrers aus dem Kontakt-Protokoll (64-06, 61-13);
  // kam bis kurz danach keiner vor, an einen sichtbaren Unfall ohne Fremdeinwirkung. Vor dem Moment volle Leistung, danach leicht/mittel mit `faktor` (50 %), schwer und sehr schwer steht der Fahrer
  // und wird in dieser und jeder weiteren Etappe als Letzter gewertet. Ohne `vm` am Spieler ist jede Zeile hier wirkungslos. Zustaende nur in WeakMaps und Modul-Listen, kein rr().
  const ZF_VM=Object.freeze({abFrueh:0.05, vorlauf:0.15, spaet:0.1, ende:0.9, unfallS:2.4, haltS:3.2});
  const zfVmPlan=new WeakMap();    // Laeufer -> {v, werte, attr}: der Wurf und die halbierten Werte fuer danach
  const zfVmRaus=new WeakMap();    // Laeufer -> true: durch die Verletzung ausgeschieden
  const zfVmSturzN=new WeakMap();  // Laeufer -> {t0,dauer}: der sichtbare Unfall (bzw. er bleibt liegen)
  const zfVmGeschehen=new Set();   // "seite|name": schon passiert, gilt fuer alle weiteren Etappen
  const zfVmLog=[];                // Nachlese ueber alle Etappen (90-03)
  let zfVmAktive=[], zfVmGelesen=0;
  function zfVmReset(){ zfVmGeschehen.clear(); zfVmLog.length=0; momentVerletzt.clear(); }
  // Aufruf in setz() (63-02), je Laeufer
  function zfVmMerken(L,p,attr){
    const v=verletzungsPlan(p,"time-trial"); if(!v)return;
    const halb=v.faktor>0?verletzungsSchwaechen({d:{},a:attr},v.faktor).a:null;
    zfVmPlan.set(L,{v, werte:halb?spurtWerte(p,halb):null, attr:halb});
  }
  // Aufruf nach dem Bau aller Laeufer (63-02): wer sich in einer frueheren Etappe verletzt hat, startet so
  function zfVmBau(){
    zfVmAktive=LAEUFER.filter(u=>zfVmPlan.has(u)); zfVmGelesen=0;
    for(const u of zfVmAktive)if(zfVmGeschehen.has(zfRfSchluessel(u)))zfVmWirkung(u);
  }
  function zfVmWirkung(u){
    const e=zfVmPlan.get(u);
    if(!e.werte){ u.raus=true; zfVmRaus.set(u,true); return; }
    const anteil=u.reserveMax>0?u.reserve/u.reserveMax:1;
    Object.assign(u,e.werte); zfKoAttr.set(u,e.attr);
    u.reserveMax=KRAFT_VON(u); u.reserve=u.reserveMax*anteil;
    u.nervenMax=u.STEHEN*2.2; u.nerven=Math.min(u.nerven,u.nervenMax);
  }
  const zfVmStuerzt=(u)=>{ const s=zfVmSturzN.get(u); return !!s&&rennT>=s.t0&&rennT<s.t0+s.dauer; };
  const zfVmTempo=(u)=>(zfVmRaus.get(u)||zfVmStuerzt(u))?0:1;
  const zfVmZuschlag=(u)=>zfVmRaus.get(u)?zfSimVon(ZF_SCHIRI.dsqS):0;   // wie beim Platzverweis: hinter allen (bahnZeit, 52-02)
  const zfVmAusgeschieden=(u)=>!!zfVmRaus.get(u);
  // Bild: dieselbe Kipp-Bewegung wie beim Eissturz; wer ausscheidet, bleibt liegen (p in der Liegephase, ohne Staub)
  function zfVmAnim(u){
    if(!zfVmStuerzt(u))return null;
    const s=zfVmSturzN.get(u), p=(rennT-s.t0)/Math.min(s.dauer,zfSimVon(ZF_VM.unfallS));
    return {art:"rutsch", p:zfVmRaus.get(u)?Math.min(0.65,p):p, dauerS:ZF_VM.unfallS};
  }
  // SCHRITT (stepSpurt, 64-02, nach Kontakt und Eis)
  function zfVmSchritt(){
    if(!zfVmAktive.length)return;
    const log=(zfKoAn&&zfKoR&&zfKoR.log)||[], neu=log.slice(zfVmGelesen); zfVmGelesen=log.length;
    const n=zfRfEtappenN();
    for(const u of zfVmAktive){
      const key=zfRfSchluessel(u);
      if(zfVmGeschehen.has(key)||u.fertig!=null||u.raus||(u.startT||0)>rennT)continue;
      const ab=zfVmPlan.get(u).v.ab, anteil=(zfRfIdx+Math.max(0,Math.min(1,u.pos)))/n;
      let q=null;
      if(ab<=0)q={von:null, art:"angeschlagen"};
      else {
        if(anteil>=Math.max(ZF_VM.abFrueh,ab-ZF_VM.vorlauf))for(const ev of neu){
          if((ev.art==="raus"||ev.art==="sturz")&&ev.b===u.n)q={von:ev.a, art:"rausschub"};
          else if((ev.art==="abprall"||ev.art==="rutsch")&&ev.a===u.n)q={von:null, art:"sturz"};
          if(q)break;
        }
        if(!q&&anteil>=Math.min(ab+ZF_VM.spaet,ZF_VM.ende))q={von:null, art:"unfall"};
      }
      if(q)zfVmEintragen(u,q,anteil);
    }
    // Ausgeschiedene kommen am Ende als Letzte in die Zielreihenfolge (wie beim Platzverweis, 61-14)
    if(zfVmAktive.some(u=>zfVmRaus.get(u)&&u.fertig==null)&&LAEUFER.every(o=>o.fertig!=null||o.raus))
      for(const u of zfVmAktive)if(zfVmRaus.get(u)&&u.fertig==null){ u.fertig=rennT; rennFertig.push(u); }
  }
  function zfVmEintragen(u,q,anteil){
    const v=zfVmPlan.get(u).v, raus=v.faktor<=0;
    let von=q.von?LAEUFER.find(o=>o.n===q.von)||null:null, abstandM=von?+(Math.abs(von.pos-u.pos)*zfKoMeter()).toFixed(2):null;
    if(abstandM!=null&&abstandM>2){ von=null; abstandM=null; q={von:null, art:"sturz"}; }   // Verursacher nur bis 2 m, sonst ohne Fremdeinwirkung
    zfVmGeschehen.add(zfRfSchluessel(u));
    zfVmWirkung(u);
    momentVerletzt.add(u.n);
    zfVmLog.push({n:u.n, von:von?von.n:null, art:q.art, t:+rennT.toFixed(3), anteil:+anteil.toFixed(3), name:v.name, schwere:v.schwere, raus, abstandM});
    if(q.art!=="angeschlagen"){
      if(q.art==="unfall"||raus)zfVmSturzN.set(u,{t0:rennT, dauer:raus?1e9:zfSimVon(ZF_VM.unfallS)});
      // Kamera auf Verursacher und Verletzten; ohne Kontakt-System schaut sie direkt auf den Verletzten
      if(zfKoAn)zfKoSchnittSetzen(von||u,u,"sturz");
      else if(bahnFokusAuto){ bahnFokus=u.id; ttRegieSeit=rennT+zfSimVon(ZF_VM.haltS); }
    }
    feed(u.seite,verletzungsSatz(u.n,von?von.n:null,q.art,v.name,raus),true,undefined,"verletzt",undefined,u.n);
  }
  // BILD (nur Anzeige): Gelaende und Nachbarn verdeckten die liegende Figur (sie war zweigeteilt) und die Marke. Verletzte werden darum nach der ganzen Szene obenauf gezeichnet:
  // die liegende Figur als Ganzes, die Marke aufrecht und frei darueber. `tr0` = Kamera ohne Figuren-Drehung, `tr` = mit ihr, `winkel` = Kippwinkel.
  let zfVmOben=[];
  function zfVmObenMerken(u,arg,x,y,sk,tr0,tr,winkel){ zfVmOben.push({u,arg,x,y,sk,tr0,tr,winkel,liegt:!!zfVmAnim(u)||zfVmAusgeschieden(u)}); }
  function zfVmObenZeichnen(){
    const L=zfVmOben; zfVmOben=[];
    for(const g of L){
      if(g.liegt){
        ctx.save(); ctx.setTransform(g.tr); ctx.imageSmoothingEnabled=false; vmMarkeSpaeter=true;
        if(g.u.raus){ if(!zeichneSpriteGrau(ctx,g.arg,g.x,g.y)){ ctx.filter="grayscale(1) brightness(0.8)"; zeichneSprite(ctx,g.arg,g.x,g.y); ctx.filter="none"; } }
        else zeichneSprite(ctx,g.arg,g.x,g.y);
        vmMarkeSpaeter=false; ctx.restore();
      }
      const Z=groesseFaktor(g.u.groesse), mx=g.x+Math.sin(g.winkel)*26*Z, my=g.y+16-Math.max(Math.cos(g.winkel),0.25)*26*Z;
      const mk=g.liegt?g.sk:g.sk*0.6;   // 29.12.: wer humpelnd weiterlaeuft, traegt eine dezente Marke (die volle Groesse bleibt dem Liegenden)
      ctx.save(); ctx.setTransform(g.tr0); ctx.translate(g.x,g.y+16); ctx.scale(mk,mk); ctx.translate(-g.x,-(g.y+16));
      zeichneVerletztMarke(ctx,g.u,mx-12*Z,my-24*Z+52*Z);
      ctx.restore();
    }
  }
  // Ist dieser Kamera-Halt ein Verletzungs-Moment? (61-09: die Regie nennt ihn dann so, statt Sturz oder Tackle)
  const zfVmKopf=(h)=>zfVmLog.some(e=>e.n===h.b.n&&Math.abs(e.t-h.t0)<0.05);
  const zfVmLogLesen=()=>zfVmLog.map(e=>({...e}));
