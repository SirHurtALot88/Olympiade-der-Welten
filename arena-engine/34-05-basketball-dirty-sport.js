  // ================== BASKETBALL: FOUL, ELLBOGEN, GERANGEL, FRUST (28.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an das Feldspiel-Basketball, Bauform wie Hockey (34-04). Doku: docs/regeln/dirty-sport.md,
  // Abschnitt "Basketball". Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"` (nie im Dreier-Shootout); ohne ihn ist `bbDs` null und die
  // Rechnung bitgleich. Zufall nur aus der Kette des Kerns (nur die Freiwuerfe nach einem technischen Foul ziehen wie jeder Freiwurf aus rr()).
  // DREI SZENEN:
  //  1. Hartes Foul am Korb (starteFreiwuerfe): der Gefoulte oder ein Mitspieler geht auf den Foulenden los, dessen Leute gehen dazwischen.
  //     Die Freiwuerfe warten so lange ("Gerangel nach dem Pfiff"), die Spieluhr steht ohnehin.
  //  2. Ellbogen im Kampf um den Rebound. Der Schiri sieht gut die Haelfte.
  //  3. Frust nach Ballverlusten (20-09): Abwinken, Anschreien, Alleingang; ein Mitspieler beruhigt.
  //  - Wer in einer Szene steckt, unterwegs oder benommen ist, spielt so lange nicht mit: kein Zuspiel, kein Ballklau, kein Rebound.
  //  - Gelb = technisches Foul (1 Freiwurf, Ball bleibt), Zeitstrafe/Rot = unsportliches Foul (2 Freiwuerfe und Ball fuer den Gefoulten).
  //  - IMPACT: wer stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte (nach der Eignung des Gegners) in seinen Wert.
  const BB_DS=Object.freeze({
    zuschauer:0.93,          // Zuschauersekunden je Spielsekunde (ZEIT_DEHNUNG.basketball)
    haeufigkeit:0.04,        // wie oft einer von sich aus Streit sucht (Foul und Rebound sind die Hauptanlaesse)
    rangeleiAb:18, duellAb:36, duellLust:3, schutzFrueh:0.8,
    dauer:Object.freeze({rangelei:Object.freeze([2.5,4]), abschirmen:3, duell:Object.freeze([6,8])}),
    ruheS:25, duelleJeSpiel:1,
    foulAntwort:0.5, foulAntwortHart:0.75, hartM:2.6, sternAufschlag:0.2,
    ellbogen:0.09,           // je Rebound mit Gegnern Koerper an Koerper, mal Streitlust/50
    abstandM:1.3, duellAbstandM:2.0, schutzM:1.0, tempo:1.1,
    wertJeSpiel:10,          // Spielerwert eines mittleren Spielers je Spiel (Masstab fuer das Verhinderte)
    wiederholung:Object.freeze([1,0.7,0.5]),
    frustFaktor:2.2, ausbruchChance:0.8,
    patzerFensterS:6,        // faellt der Korb so kurz nach seinem Ballverlust, war es sein Patzer
    haltMaxS:18              // so lange warten die Freiwuerfe hoechstens auf das Ende des Gerangels
  });
  let bbDs=null, BB_DS_EXPLIZIT=null, BB_DS_PROBE=null;
  const BB_DS_BONUS=new WeakMap();
  const bbDsAn=()=>feldspielDisc==="basketball"&&!BD&&(BB_DS_EXPLIZIT!=null?BB_DS_EXPLIZIT:dsAn());
  const bbDsWerte=()=>BB_DS_PROBE?{...BB_DS,...BB_DS_PROBE}:BB_DS;
  const bbDsBonus=(u)=>BB_DS_BONUS.get(u)||0;
  const bbDsLaeuft=()=>!!(bbDs&&bbDs.live===fsLive&&feldspielDisc==="basketball");
  function bbDsGebunden(u){
    if(!bbDsLaeuft())return false;
    const d=bbDs.d;
    return !!(dsSzeneVon(d,u)||dsHelferVon(d,u)||dsBenommen(d,u)>0||dsRaus(d,u));
  }
  // Fuer die gemeinsamen Feldspiel-Stellen (Zuspiel, Ballklau, Rebound): spielt gerade nicht mit bzw. gibt nicht mehr ab.
  const fsDsGebunden=(u)=>hkDsGebunden(u)||bbDsGebunden(u);
  const fsDsAllein=(u)=>hkDsAllein(u)||(bbDsLaeuft()&&dsAlleingang(bbDs.d,u));
  // Wer im Streit steckt, bekommt keinen Ball; bleibt keiner uebrig, bleibt die Liste wie sie ist.
  const bbDsFreie=(liste)=>{ if(!bbDsLaeuft())return liste; const f=liste.filter(u=>!bbDsGebunden(u)); return f.length?f:liste; };

  function bbDsStart(){
    const W=bbDsWerte(), liste=FSTEAM[0].concat(FSTEAM[1]);
    const S={live:fsLive, W, liste, name:new Map(), verbucht:0, verl:new Map(), letzterVerlust:[null,null], tore:[fsPunkte[0],fsPunkte[1]], lageUhr:0, paar:new Map(), letzteSzene:-1e9, haltS:0, haltFw:null, stand:0, offen:[], technisch:false, log:[], eigMittel:liste.reduce((a,u)=>a+(u.eig||0),0)/Math.max(1,liste.length)};
    const ort=(u)=>({x:u.x/BK_FIBA.mx, y:u.y/BK_FIBA.my});
    const periode=()=>{ const L=LIVE()||{}; return (L.periodenDauer||90)-(fsT%(L.periodenDauer||90)); };
    const freiwurf=()=>fsLive.phase==="freiwurf";
    const c={
      saat:"basketball-ds|"+liste.map(u=>u.n).join(",")+"|"+seed,
      ort, frei:(u)=>!u.hatBall,
      nutzen:(a,b)=>Math.max(-1,Math.min(1,0.15+((b.eig||0)-(a.eig||0))/60)),
      erlaubt:(art,a,b)=>{
        if(art==="trick"||art==="eigener")return false;
        // Kurz vor der Viertelsirene faengt nichts mehr an; an der Linie nur, solange noch nicht geworfen wird.
        if(!freiwurf()&&(art==="tackling"||art==="rangelei"||art==="duell")&&periode()<(art==="duell"?9:6))return false;
        if(freiwurf()&&fsLive.freiwurf.stufe!=="formation")return false;
        if(art==="duell")return S.d.duelle<S.W.duelleJeSpiel;
        if(art==="tackling")return S.d.t-S.letzteSzene>=S.W.ruheS;
        return true;
      },
      // Ein Schubser nach dem Pfiff ist immer ein Foul, im laufenden Spiel nur der Stoss von hinten; Nachtreten ist krass.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":art==="tackling"&&(dreckig||freiwurf())?"dreckig":null,
      frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance,
      haeufigkeit:W.haeufigkeit, rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer, buehneM:3,
      bleibt:(u)=>u.hatBall,
      streitOk:()=>freiwurf()||periode()>=5,
      spielAnteil:()=>fsT/(spieldauerVon("basketball")||SPIELDAUER_BASKETBALL),
      strafeS:(k)=>k==="platzverweis"?30:12,
      schiri:(v)=>{
        if(v.karte==="ermahnung")return true;
        const u=v.wer, gegner=v.gegen||FSTEAM[1-u.side][0];
        S.offen.push({u, seite:gegner.side===u.side?1-u.side:gegner.side, anzahl:v.karte==="gelb"?1:2, ball:v.karte!=="gelb"});
        return true;
      },
      melde:(e)=>{
        const u=e.ua||e.ub;
        if(!u||!e.text||e.art==="sucht"||e.art==="ablassen"||e.art==="weicht"||e.art==="hinter"||e.art==="tackling")return;
        feed(u.side,e.text,false,undefined,"zweikampf");
      },
      ereignis:(e)=>S.log.push({...e, zeit:fsT})
    };
    S.d=dsNeu(c);
    for(const u of liste){ dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)}); S.name.set(u.n,u); }
    return S;
  }

  // ERWARTBAR, nicht gewuerfelt: was der Gestoerte nach seiner Eignung in dieser Zeit beigetragen haette.
  function bbDsGutschrift(u,opfer,sek){
    if(!u||!opfer||!sek)return;
    const S=bbDs, key=u.n+">"+opfer.n, n=S.paar.get(key)||0;
    S.paar.set(key,n+1);
    const F=S.W.wiederholung, rate=S.W.wertJeSpiel/(spieldauerVon("basketball")||SPIELDAUER_BASKETBALL);
    BB_DS_BONUS.set(u,bbDsBonus(u)+sek/S.W.zuschauer*rate*((opfer.eig||S.eigMittel)/(S.eigMittel||1))*F[Math.min(F.length-1,n)]);
  }

  // FRUST (20-09): wer liefert gegen die Erwartung, und wessen Ballverlust hat den Korb gekostet. Nur gelesen.
  function bbDsFrust(S,dt){
    const d=S.d, dauer=spieldauerVon("basketball")||SPIELDAUER_BASKETBALL;
    if(!d.frustAn)return;
    for(const u of S.liste){
      const v=u.verluste||0, alt=S.verl.get(u)||0;
      if(v>alt){
        S.letzterVerlust[u.side]={u, t:fsT};
        if(v>=3)dsFrustMelde(d,u,14,"selbst",null);   // der dritte Ballverlust: er ist mit sich selbst fertig
      }
      S.verl.set(u,v);
    }
    for(const s of [0,1]){
      const gegen=1-s;
      if(fsPunkte[gegen]<=S.tore[gegen])continue;
      const x=S.letzterVerlust[s];
      if(x&&fsT-x.t<=S.W.patzerFensterS)dsPatzer(d,x.u,{eng:Math.abs(fsPunkte[0]-fsPunkte[1])<=4, spaet:fsT/dauer>=DSF.patzer.ab});
      S.letzterVerlust[s]=null;
    }
    S.tore=[fsPunkte[0],fsPunkte[1]];
    S.lageUhr+=dt;
    if(S.lageUhr<1)return;
    dsLage(d,S.lageUhr,{anteil:fsT/dauer, stand:[fsPunkte[0],fsPunkte[1]], leistung:(u)=>feldspielWertBasketballOhneStreit(u)});
    S.lageUhr=0;
  }
  // EIN TAKT (aus stepFeldspielLive, auch waehrend der Freiwuerfe): die Uhr des Kerns, dann die Folgen.
  function bbDsTakt(dt){
    if(!bbDsLaeuft())bbDs=bbDsStart();
    const S=bbDs, d=S.d;
    if(fsLive.phase==="freiwurf")S.stand+=dt;   // nur Anzeige: die Uhr fuer Kamera und Laufbild (cfg.uhr, 61-30)
    bbDsFrust(S,dt*S.W.zuschauer);
    dsTakt(d,dt*S.W.zuschauer);
    if(d.szenen.length)S.letzteSzene=d.t;
    for(;S.verbucht<d.verhindert.length;S.verbucht++){
      const v=d.verhindert[S.verbucht];
      if(v.art==="stoerung")bbDsGutschrift(S.name.get(v.taeter),S.name.get(v.opfer),v.sek);
      else if(v.art==="schutz")bbDsGutschrift(S.name.get(v.abgewehrtVon),S.name.get(v.opfer),v.sek);
    }
    // TECHNISCHES BZW. UNSPORTLICHES FOUL: beim naechsten ruhigen Ball, nicht mitten in einen Wurf.
    const t=fsLive.ball.traeger;
    if(S.offen.length&&fsLive.phase==="laufend"&&t&&!fsLive.ball.flug&&!fsLive.reboundKampf){
      const x=S.offen.shift();
      const schuetze=bbDsFreie(FSTEAM[x.seite]).slice().sort((a,b)=>(b.ftWert||b.ABSCHLUSS)-(a.ftWert||a.ABSCHLUSS))[0];
      const name=x.anzahl===1?"Technisches Foul":"Unsportliches Foul";
      x.u.fouls++; tfZaehle(x.u.side);
      feed(x.u.side,name+" gegen "+x.u.n+" — "+schuetze.n+" bekommt "+(x.anzahl===1?"einen Freiwurf.":"zwei Freiwürfe."),true,undefined,"bonus");
      S.technisch=true;
      const ballSeite=x.ball?x.seite:t.side;
      starteFreiwuerfe(schuetze,x.anzahl,x.u,false);
      S.technisch=false;
      fsLive.freiwurf.danach=ballSeite;
      if(!stumm)schwebe({x:0,y:0,txt:name.toUpperCase()+"!",life:1.4,crit:true,_def:true,_spieler:x.u.id});
    }
  }
  // Warten die Freiwuerfe noch? Solange geschubst, gerannt oder dazwischengegangen wird (nur vor dem ersten Wurf).
  function bbDsHalt(dt){
    if(!bbDsLaeuft())return false;
    const S=bbDs, d=S.d, fw=fsLive.freiwurf;
    if(!fw||fw.stufe!=="formation"||fw.idx>0)return false;
    if(S.haltFw!==fw){ S.haltFw=fw; S.haltS=0; }
    const laeuft=d.szenen.some(s=>s.art!=="hilfe")||d.helfer.length>0||[...d.wuensche.values()].some(w=>w.art==="hin")||!!(d.nachbild&&d.t<d.nachbild.bis);
    if(!laeuft||S.haltS>=S.W.haltMaxS)return false;
    S.haltS+=dt; fw.t=0;   // danach stellen sich alle neu auf
    return true;
  }
  // Viertelpause: offene Szenen enden ohne Ausgang.
  function bbDsPause(){
    if(!bbDsLaeuft())return;
    const d=bbDs.d; d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear();
    for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; }
  }
  // SZENE 1: DAS HARTE FOUL (aus starteFreiwuerfe). Der Gefoulte oder einer seiner Leute geht auf den Foulenden los.
  function bbDsFoul(opfer,taeter){
    if(!bbDsLaeuft()||bbDs.technisch||!taeter)return;
    const S=bbDs, d=S.d, W=S.W;
    const hart=Math.hypot((opfer.x-korbXVon(opfer.side))/BK_FIBA.mx,(opfer.y-H/2)/BK_FIBA.my)<=W.hartM;
    dsReiz(d,"foul",opfer,taeter);
    dsFrustMelde(d,opfer,hart?26:12,"check",taeter);
    if(d.t-S.letzteSzene<W.ruheS||d.szenen.length)return;
    const stern=FSTEAM[opfer.side].every(v=>(v.eig||0)<=(opfer.eig||0));
    if(d.rr()>=(hart?W.foulAntwortHart:W.foulAntwort)+(stern?W.sternAufschlag:0))return;
    const reihe=dsKandidaten(d,opfer,taeter).map(k=>k.f.u).concat(opfer);
    for(const v of reihe){
      if(!dsBereit(d,v)||!dsErlaubt(d,"tackling",v,taeter))continue;
      if(d.rr()>=dsWille(d,v,taeter,"schutz"))continue;
      dsReiz(d,"freund",v,taeter);
      dsWunschSetzen(d,v,"hin",taeter);
      feed(v.side,(hart?"Harte Aktion am Korb! ":"Foul — und ")+v.n+" hat das nicht gefallen: er geht auf "+taeter.n+" los.",hart,undefined,"zweikampf");
      return;
    }
  }
  // SZENE 2: DER ELLBOGEN IM KAMPF UM DEN REBOUND (aus dem Rebound-Kampf, 34-03).
  function bbDsRebound(nah){
    if(!bbDsLaeuft())return;
    const S=bbDs, d=S.d, W=S.W;
    if(d.t-S.letzteSzene<W.ruheS||d.szenen.length)return;
    for(const a of nah){
      for(const b of nah){
        if(a.side===b.side||!dsNah(d,a,b)||!dsBereit(d,a)||!dsBereit(d,b)||!dsErlaubt(d,"tackling",a,b))continue;
        if(d.rr()>=W.ellbogen*(dsVon(d,a).lust/50))continue;
        const s=dsAnstoss(d,a,b);
        if(s)S.log.push({art:"ellbogen", zeit:fsT});
        if(s&&s.art==="tackling")feed(a.side,a.n+(s.sitzt?" fährt unterm Korb den Ellbogen aus — "+b.n+" geht zu Boden!":" arbeitet mit dem Ellbogen, "+b.n+" hält dagegen."),s.sitzt,undefined,"zweikampf");
        else feed(a.side,"Ellbogen unterm Korb — "+a.n+" und "+b.n+" zerren aneinander.",true,undefined,"zweikampf");
        return;
      }
    }
  }
  // WOHIN ER LAEUFT, wenn er im Streit steckt (Leinwandpunkte) - null: er spielt Basketball. Gegenueberstehen quer zum Bild wie in 34-04.
  const BB_DS_QUER=Object.freeze({x:0.707, y:-0.707});
  function bbDsZiel(u){
    if(!bbDsLaeuft())return null;
    const S=bbDs, d=S.d, W=S.W, ort=d.c.ort;
    const n=d.nachbild;
    if(n&&d.t<n.bis&&(u===n.a||u===n.b))return {x:u.x, y:u.y, tempo:0};
    const px=(p)=>({x:p.x*BK_FIBA.mx, y:p.y*BK_FIBA.my, tempo:W.tempo});
    const s=dsSzeneVon(d,u);
    if(s){
      if(s.art==="hilfe")return {x:u.x, y:u.y, tempo:0};
      const o=ort(u), v=s.a===u?s.b:s.a, g=ort(v);
      if(s.art==="abschirmen"&&s.schuetzt){
        const h=ort(s.schuetzt), an=ort(s.b), dx=an.x-h.x, dy=an.y-h.y, l=Math.hypot(dx,dy)||1;
        const m={x:h.x+dx/l*W.schutzM, y:h.y+dy/l*W.schutzM};
        return px(u===s.a?m:{x:m.x+dx/l*W.abstandM, y:m.y+dy/l*W.abstandM});
      }
      if(!s.mitte){ const a=ort(s.a), b=ort(s.b); s.mitte={x:(a.x+b.x)/2, y:(a.y+b.y)/2}; s.vz=Math.sign((a.x-b.x)*BB_DS_QUER.x+(a.y-b.y)*BB_DS_QUER.y)||-1; }
      const vz=(u===s.a?s.vz:-s.vz)*(s.art==="duell"?W.duellAbstandM:W.abstandM)/2;
      return px({x:s.mitte.x+BB_DS_QUER.x*vz, y:s.mitte.y+BB_DS_QUER.y*vz});
    }
    if(dsBenommen(d,u)>0)return {x:u.x, y:u.y, tempo:0};
    if(u.hatBall)return null;
    if(dsErwartet(d,u))return {x:u.x, y:u.y, tempo:0};
    const w=dsWunsch(d,u);
    if(!w)return null;
    if(w.art==="schutz"){
      const g=ort(w.gegner), h=ort(w.hinter), dx=h.x-g.x, dy=h.y-g.y, l=Math.hypot(dx,dy)||1, m=Math.min(W.schutzM,l);
      return px({x:g.x+dx/l*m, y:g.y+dy/l*m});
    }
    return px(w.punkt);
  }
  // Lesesonden und Messhebel.
  function sondenBasketballDs(){ return {
    basketballDirtySport:(an,werte)=>{ BB_DS_EXPLIZIT=an==null?null:!!an; BB_DS_PROBE=werte||null; bbDs=null; },
    basketballDirtySportStand:()=>{
      if(!bbDs)return null;
      const d=bbDs.d, n=(art)=>bbDs.log.filter(e=>e.art===art).length;
      return {t:d.t, stoesse:n("tackling"), rangeleien:n("rangelei"), duelle:d.duelle, rettungen:n("rettung"), hilfen:n("hilfe")+n("aufhelfen"),
        karten:d.karten.map(k=>({...k})), ermahnungen:[...d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0),
        szenen:d.szenen.map(s=>({art:s.art, a:s.a.n, b:s.b.n, t:s.t, dauer:s.dauer, abstandM:s.abstandM})),
        verhindert:Object.fromEntries(bbDs.liste.filter(u=>bbDsBonus(u)>0).map(u=>[u.n,Math.round(bbDsBonus(u)*100)/100])),
        ereignisse:bbDs.log.map(e=>({...e}))};
    }
  }; }
