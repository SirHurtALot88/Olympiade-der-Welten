  // ================== HOCKEY: RANGELN, DUELL, BESCHUETZEN, STRAFBANK (27.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an das Feldspiel-Hockey. Doku: docs/regeln/dirty-sport.md, Abschnitt "Hockey".
  // Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"` (nie im Shootout); ohne ihn ist `hkDs` null und die Rechnung
  // bitgleich. Zufall nur aus der Kette des Kerns, nie aus rr().
  //  - Die Disziplin laeuft in Echtzeit: die Zeit in einer Szene IST der Verlust (keine zusaetzlichen Kosten). Wer gebunden ist
  //    (Szene, unterwegs als Beschuetzer, benommen), zaehlt wie "nicht auf dem Eis": kein Pass, kein Stockcheck, kein Abpraller.
  //    Das Spiel laeuft daneben weiter.
  //  - Der normale Bodycheck (31-02) bleibt der Sport. Er ist der Anlass: der Gecheckte oder ein Mitspieler geht auf den Checker los,
  //    dessen Leute gehen dazwischen. Daraus werden Stoss, Rangelei und (selten) das Duell.
  //  - Karten werden zur Hockey-Strafbank: Gelb und Zeitstrafe = 2 Minuten, Rot = bis zum Ende. Duell: beide (Chris, 16.12.).
  //    Geholte Tore bleiben.
  //  - IMPACT: wer stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte (nach der Eignung des Gegners) in seinen Wert.
  const HK_DS=Object.freeze({
    zuschauer:2,            // eine Sekunde Spielzeit sind zwei Zuschauersekunden (ZEIT_DEHNUNG.hockey)
    haeufigkeit:0.1,        // wie oft einer von sich aus Streit sucht (der Check ist der Hauptanlass)
    rangeleiAb:25, duellAb:40, duellLust:3, schutzFrueh:0.8,
    dauer:Object.freeze({rangelei:Object.freeze([3,4.5]), abschirmen:3.5, duell:Object.freeze([7,9])}),
    ruheS:22,               // so viele Zuschauersekunden Ruhe nach einer Szene, bis die naechste beginnen darf
    duelleJeSpiel:1,
    checkAntwort:0.55, checkAntwortFoul:0.8, sternAufschlag:0.25,   // Anlass nach einem Check: wie oft einer losgeht
    abstandM:1.4, duellAbstandM:2.2, weichM:2.8, durchM:2.2, fluchtM:5.5,
    anlaufTempo:0.4, durchTempo:0.8, sprungTempo:1.9, fluchtTempo:1.3, beruehrM:0.65, anlaufMaxS:1.2,   // Ausweichen: erst heranfahren bis zur Beruehrung, dann springt der andere weg
    bankTempo:2.4, schutzM:1.1, tempo:1.1,
    atemTempo:0.7, atemJeAnteilS:27,   // ins Leere (0,15) rund 4 s langsamer, wegkommen (0,05 bis 0,07) 1,4 bis 1,9 s
    wiederholung:Object.freeze([1,0.7,0.5]),
    frustFaktor:0.9, ausbruchChance:0.85,       // wie leicht hier der Kragen platzt (Haeufigkeit gemessen, docs/regeln/dirty-sport.md)
    patzerFensterS:5        // Frust: faellt das Gegentor so kurz nach seinem Puckverlust, war es sein Patzer
  });
  let hkDs=null, HK_DS_EXPLIZIT=null, HK_DS_PROBE=null;
  const HK_DS_ATEMLOS=new WeakMap();        // Figur -> Spielzeit, bis zu der sie nach dem Ausweichen ausser Atem ist
  // Die Puste-Leiste allein aendert im Hockey nichts am Spiel (30-04: tempoMin 1). Spuerbar wird der Abzug hier: kurz langsamer.
  const hkDsAtemTempo=(u)=>fsT<(HK_DS_ATEMLOS.get(u)||0)?hkDs.W.atemTempo:1;
  const HK_DS_PUSTE_VORHER=new WeakMap();   // Figur -> Puste vor dem letzten Ausweich-Abzug (nur Anzeige)
  const HK_DS_BONUS=new WeakMap();   // Figur -> Impact aus Verhindertem (nichts an den Spielerobjekten)
  const hkDsAn=()=>HK_DS_EXPLIZIT!=null?HK_DS_EXPLIZIT:dsAn();
  // AUSWEICHEN (28.12., lib/resolve/ausweichen.ts): Umschlag `formatByDisciplineId.ausweichen="neu"`; Messhebel wie oben.
  let HK_DS_WEICH=null;
  const hkDsWeichtAn=()=>{ if(HK_DS_WEICH!=null)return HK_DS_WEICH; const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.ausweichen==="neu"; };
  const hkDsWerte=()=>HK_DS_PROBE?{...HK_DS,...HK_DS_PROBE}:HK_DS;
  const hkDsBonus=(u)=>HK_DS_BONUS.get(u)||0;
  const hkDsLaeuft=()=>!!(hkDs&&hkDs.live===fsLive);
  // Meter auf dem Eis (60 x 26 m zwischen den Banden, wie in der Iso-Ansicht 61-32)
  const hkDsMass=()=>{ const k=RINK(); return {mx:60/(k.r-k.l), my:26/(k.u-k.o)}; };
  const hkDsImKasten=(u)=>u.strafeBis>fsT;
  const hkDsAllein=(u)=>hkDsLaeuft()&&dsAlleingang(hkDs.d,u);   // Frust: er gibt nicht mehr ab
  function hkDsGebunden(u){
    if(!hkDsLaeuft())return false;
    const d=hkDs.d;
    return !!(dsSzeneVon(d,u)||dsHelferVon(d,u)||dsBenommen(d,u)>0);
  }

  function hkDsStart(){
    const W=hkDsWerte(), M=hkDsMass(), liste=FSTEAM[0].concat(FSTEAM[1]);
    const S={live:fsLive, W, liste, name:new Map(), verbucht:0, verl:new Map(), letzterVerlust:[null,null], tore:[fsPunkte[0],fsPunkte[1]], lageUhr:0, paar:new Map(), letzteSzene:-1e9, letztesDuell:-1e9, log:[], eigMittel:liste.reduce((a,u)=>a+(u.eig||0),0)/Math.max(1,liste.length)};
    const ort=(u)=>({x:u.x*M.mx, y:u.y*M.my});
    const feld=(u)=>!hkDsImKasten(u)&&!stehtImTor(u);
    const c={
      ausweichen:hkDsWeichtAn(),
      // Puste-Kosten des Ausweichens: aus demselben Vorrat wie Laufen und Check. `pusteVorher` merkt sich den Stand nur fuers Bild.
      puste:(u,anteil)=>{ if(!(u.pusteMax>0))return; HK_DS_PUSTE_VORHER.set(u,u.puste); HK_DS_ATEMLOS.set(u,fsT+anteil*S.W.atemJeAnteilS); u.puste=Math.max(0,u.puste-u.pusteMax*anteil); if(u.puste<u.pusteMin)u.pusteMin=u.puste; },
      saat:"hockey-ds|"+liste.map(u=>u.n).join(",")+"|"+seed,
      ort, frei:(u)=>feld(u)&&!u.down&&!u.hatBall,
      nutzen:(a,b)=>Math.max(-1,Math.min(1,0.15+((b.eig||0)-(a.eig||0))/60+(b.hatBall?0.2:0))),
      erlaubt:(art,a,b)=>{
        if(art==="trick"||art==="eigener")return false;
        if(!feld(a)||!feld(b))return false;
        // Kurz vor der Drittelsirene faengt nichts mehr an, die Pause schnitte die Szene ab.
        const periode=(spieldauerVon("hockey")||240)/3, rest=periode-(fsT%periode);
        if((art==="tackling"||art==="rangelei")&&rest<6)return false;
        if(art==="duell"&&rest<9)return false;
        if(art==="duell")return S.d.duelle<S.W.duelleJeSpiel;
        if(art==="tackling")return S.d.t-S.letzteSzene>=S.W.ruheS;
        return true;
      },
      // Der Sport selbst wird nie gepfiffen, der Stoss in den Ruecken schon.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":art==="tackling"&&dreckig?"dreckig":null,
      duellKarten:"beide", frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance,
      haeufigkeit:W.haeufigkeit, rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer, buehneM:3,
      bleibt:(u)=>stehtImTor(u)||u.hatBall,
      vomPlatz:(u)=>hkDsImKasten(u),
      // Kurz vor der Sirene kein Streit mehr: die Pause schnitte ihn ab.
      streitOk:()=>{ const periode=(spieldauerVon("hockey")||240)/3; return periode-(fsT%periode)>=5; },
      spielAnteil:()=>fsT/(spieldauerVon("hockey")||240),
      strafeS:(k)=>k==="platzverweis"?Math.max(0,(spieldauerVon("hockey")||240)-fsT)*S.W.zuschauer:HK_STRAFE_DAUER*S.W.zuschauer,
      schiri:(v)=>{
        if(v.karte==="ermahnung")return true;
        const u=v.wer, gegner=v.gegen||FSTEAM[1-u.side][0];
        const grund=v.art==="duell"?"Prügelei":v.art==="nachtreten"?"Nachtreten":"Foul abseits des Pucks";
        if(!verhaengeStrafe(u,gegner,grund))return false;
        if(v.karte==="platzverweis")u.strafeBis=(spieldauerVon("hockey")||240)+999;
        return true;
      },
      melde:(e)=>{
        const u=e.ua||e.ub;
        if(!u||!e.text||e.art==="sucht"||e.art==="ablassen"||e.art==="weicht"||e.art==="hinter"||e.art==="tackling")return;
        feed(u.side,e.text,false,undefined,"zweikampf");   // kein grosses Band: es laege ueber der Duell-Tafel und den Figuren
      },
      ereignis:(e)=>S.log.push({...e, zeit:fsT})
    };
    S.d=dsNeu(c);
    for(const u of liste){ dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)}); S.name.set(u.n,u); }
    return S;
  }

  // ERWARTBAR, nicht gewuerfelt: was der Gestoerte nach seiner Eignung in dieser Zeit beigetragen haette.
  function hkDsGutschrift(u,opfer,sek){
    if(!u||!opfer||!sek||u.torwart)return;
    const S=hkDs, key=u.n+">"+opfer.n, n=S.paar.get(key)||0;
    S.paar.set(key,n+1);
    const F=S.W.wiederholung, rate=HK_TW_BASIS/(spieldauerVon("hockey")||240);
    HK_DS_BONUS.set(u,hkDsBonus(u)+sek/S.W.zuschauer*rate*((opfer.eig||S.eigMittel)/(S.eigMittel||1))*F[Math.min(F.length-1,n)]);
  }

  // FRUST (20-09): wer liefert gegen die Erwartung, und wer hat das Gegentor auf dem Schlaeger gehabt. Nur gelesen, kein Zufall.
  function hkDsFrust(S,dt){
    const d=S.d, dauer=spieldauerVon("hockey")||240;
    if(!d.frustAn)return;
    for(const u of S.liste){
      const v=u.verluste||0;
      if(v>(S.verl.get(u)||0))S.letzterVerlust[u.side]={u, t:fsT};
      S.verl.set(u,v);
    }
    for(const s of [0,1]){
      const gegen=1-s;
      if(fsPunkte[gegen]<=S.tore[gegen])continue;
      const x=S.letzterVerlust[s];
      if(x&&fsT-x.t<=S.W.patzerFensterS)dsPatzer(d,x.u,{eng:Math.abs(fsPunkte[0]-fsPunkte[1])<=1, spaet:fsT/dauer>=DSF.patzer.ab});
      S.letzterVerlust[s]=null;
    }
    S.tore=[fsPunkte[0],fsPunkte[1]];
    S.lageUhr+=dt;
    if(S.lageUhr<1)return;
    dsLage(d,S.lageUhr,{anteil:fsT/dauer, stand:[fsPunkte[0],fsPunkte[1]], leistung:(u)=>u.torwart?null:feldspielWertHockeyOhneStreit(u)});
    S.lageUhr=0;
  }
  // EIN TAKT (aus stepFeldspielLive): die Uhr des Kerns, dann die Folgen fuer Puck und Wertung.
  function hkDsTakt(dt){
    if(!hkDsLaeuft())hkDs=hkDsStart();
    const S=hkDs, d=S.d;
    hkDsFrust(S,dt*S.W.zuschauer);
    dsTakt(d,dt*S.W.zuschauer);
    if(d.szenen.length)S.letzteSzene=d.t;
    for(;S.verbucht<d.verhindert.length;S.verbucht++){
      const v=d.verhindert[S.verbucht];
      if(v.art==="stoerung")hkDsGutschrift(S.name.get(v.taeter),S.name.get(v.opfer),v.sek);
      else if(v.art==="schutz")hkDsGutschrift(S.name.get(v.abgewehrtVon),S.name.get(v.opfer),v.sek);
    }
    // Wer in eine Szene geraet, fuehrt keinen Puck: er laesst ihn liegen.
    const t=fsLive.ball.traeger;
    if(t&&hkDsGebunden(t)){
      t.hatBall=false; fsLive.ball.traeger=null; t.frischerPassVon=null;
      fsLive.ball.frei=haltePuckImFeld({x:t.x+(t.side===0?36:-36), y:t.y+(t.y<H/2?20:-20), vonSeite:t.side});
    }
  }
  // Drittelpause: offene Szenen enden ohne Ausgang.
  function hkDsPause(){
    if(!hkDsLaeuft())return;
    const d=hkDs.d; d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear();
    for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; }
  }
  // ANLASS (aus hockeyBodycheck): nach einem sitzenden Check bzw. einem gepfiffenen. Der Gecheckte oder einer seiner Leute geht auf den Checker los.
  function hkDsCheck(checker,opfer,foul){
    if(!hkDsLaeuft()||hkDsImKasten(checker))return;
    const S=hkDs, d=S.d, W=S.W;
    dsReiz(d,foul?"foul":"stoss",opfer,checker);
    dsFrustMelde(d,opfer,foul?30:16,"check",checker);
    if(d.t-S.letzteSzene<W.ruheS||d.szenen.length)return;
    const stern=FSTEAM[opfer.side].every(v=>(v.eig||0)<=(opfer.eig||0));
    if(d.rr()>=(foul?W.checkAntwortFoul:W.checkAntwort)+(stern?W.sternAufschlag:0))return;
    // Wer geht? Die Mitspieler in Rufweite (Loyalitaet, Beschuetzen) zuerst, sonst der Gecheckte selbst.
    const reihe=dsKandidaten(d,opfer,checker).map(k=>k.f.u).concat(opfer);
    for(const v of reihe){
      if(!dsBereit(d,v)||!dsErlaubt(d,"tackling",v,checker))continue;
      if(d.rr()>=dsWille(d,v,checker,"schutz"))continue;
      dsReiz(d,"freund",v,checker);
      dsWunschSetzen(d,v,"hin",checker);
      return;
    }
  }
  // WOHIN ER FAEHRT, wenn er im Streit steckt (Leinwandpunkte) - null: er spielt Hockey.
  // Wer streitet, steht dicht voreinander, quer zum Bild (Richtung (1,-1) am Boden liegt in der Raute waagerecht), damit beide frei stehen.
  const HK_DS_QUER=Object.freeze({x:0.707, y:-0.707});
  function hkDsZiel(u){
    if(!hkDsLaeuft()||stehtImTor(u))return null;
    // Waehrend des Nachbilds bleiben beide Duellanten, wo sie gekaempft haben (der Verlierer liegt dort), erst dann geht es zur Strafbank.
    const n=hkDs.d.nachbild;
    if(n&&hkDs.d.t<n.bis&&(u===n.a||u===n.b))return {x:u.x, y:u.y, tempo:0};
    // Wer bestraft ist, faehrt zuegig vom Eis auf die Bank.
    if(hkDsImKasten(u)){ const z=strafbankZiel(u); return {x:z.x, y:z.y, tempo:hkDs.W.bankTempo}; }
    const S=hkDs, d=S.d, W=S.W, M=hkDsMass(), ort=d.c.ort;
    const px=(p)=>({x:p.x/M.mx, y:p.y/M.my, tempo:W.tempo});
    const s=dsSzeneVon(d,u);
    if(s){
      if(s.art==="hilfe")return {x:u.x, y:u.y, tempo:0};
      const o=ort(u), v=s.a===u?s.b:s.a, g=ort(v);
      if(s.art==="abschirmen"&&s.schuetzt){
        // a = Beschuetzer, b = Angreifer: der Beschuetzer stellt sich zwischen seinen Mann und den Angreifer.
        const h=ort(s.schuetzt), an=ort(s.b), dx=an.x-h.x, dy=an.y-h.y, l=Math.hypot(dx,dy)||1;
        const m={x:h.x+dx/l*W.schutzM, y:h.y+dy/l*W.schutzM};
        return px(u===s.a?m:{x:m.x+dx/l*W.abstandM, y:m.y+dy/l*W.abstandM});
      }
      if(s.art==="tackling"&&s.weicht){
        // 1. ANLAUF: der andere steht, der Angreifer faehrt bis auf Beruehrung heran. 2. SPRUNG: der andere weg, der Angreifer rutscht durch.
        const a=ort(s.a), b=ort(s.b), ab=Math.hypot(b.x-a.x,b.y-a.y), l=ab||1, dx=(b.x-a.x)/l, dy=(b.y-a.y)/l;
        if(s.sprung==null&&!(s.t>=0.25&&ab<=W.beruehrM)&&s.t<W.anlaufMaxS){
          if(!s.anlauf)s.anlauf={x:dx,y:dy};
          return u===s.a?{...px({x:b.x-dx*0.35, y:b.y-dy*0.35}), tempo:W.anlaufTempo}:{x:u.x, y:u.y, tempo:0};
        }
        if(!s.spur){
          s.sprung=s.t; s.kontaktM=ab;
          const r=s.anlauf||{x:dx,y:dy}, mitte={x:(RINK().l+RINK().r)/2*M.mx, y:H/2*M.my};
          const vz=(-r.y*(mitte.x-b.x)+r.x*(mitte.y-b.y))<0?-1:1;
          // Nie ueber die Bande: beide Ziele bleiben ein Stueck vom Rand auf dem Eis (die Ecken sind rund, deshalb der groessere Abstand).
          const R=RINK(), rand=(p)=>({x:Math.max((R.l+70)*M.mx,Math.min((R.r-70)*M.mx,p.x)), y:Math.max((R.o+45)*M.my,Math.min((R.u-45)*M.my,p.y))});
          // Davonlaufen: weg vom Angreifer und zur Eismitte, viel weiter als beim Ausweichen zur Seite.
          const spur=(seite)=>{
            let q={x:-r.y*seite, y:r.x*seite}, weit=W.weichM;
            if(s.weicht==="flucht"){
              const mx=mitte.x-b.x, my=mitte.y-b.y, ml=Math.hypot(mx,my)||1, fx=q.x+mx/ml*0.7, fy=q.y+my/ml*0.7, fl=Math.hypot(fx,fy)||1;
              q={x:fx/fl, y:fy/fl}; weit=W.fluchtM;
            }
            const p={a:rand({x:b.x+r.x*W.durchM, y:b.y+r.y*W.durchM}), b:rand({x:b.x+q.x*weit, y:b.y+q.y*weit})};
            p.frei=Math.hypot(p.a.x-p.b.x,p.a.y-p.b.y); return p;
          };
          // Zur Eismitte hin; schneidet dort die Bande den Weg ab, auf die Seite mit mehr Platz.
          const erst=spur(vz), andere=spur(-vz);
          s.richtung=r; s.spur=andere.frei>erst.frei+0.5?andere:erst;
        }
        return {...px(u===s.a?s.spur.a:s.spur.b), tempo:u===s.a?W.durchTempo:s.weicht==="flucht"?W.fluchtTempo:W.sprungTempo};
      }
      if(!s.mitte){ const a=ort(s.a), b=ort(s.b); s.mitte={x:(a.x+b.x)/2, y:(a.y+b.y)/2}; s.vz=Math.sign((a.x-b.x)*HK_DS_QUER.x+(a.y-b.y)*HK_DS_QUER.y)||-1; }
      const vz=(u===s.a?s.vz:-s.vz)*(s.art==="duell"?W.duellAbstandM:W.abstandM)/2;
      return px({x:s.mitte.x+HK_DS_QUER.x*vz, y:s.mitte.y+HK_DS_QUER.y*vz});
    }
    if(dsBenommen(d,u)>0)return {x:u.x, y:u.y, tempo:0};
    if(u.hatBall)return null;
    // Ein eigener Mann kommt wuetend (oder beruhigend) an: er bleibt stehen und hoert es sich an.
    if(dsErwartet(d,u))return {x:u.x, y:u.y, tempo:0};
    const w=dsWunsch(d,u);
    if(!w)return null;
    if(w.art==="schutz"){
      // Er faehrt nicht in den Angreifer, sondern davor: zwischen Angreifer und Mitspieler.
      const g=ort(w.gegner), h=ort(w.hinter), dx=h.x-g.x, dy=h.y-g.y, l=Math.hypot(dx,dy)||1, m=Math.min(W.schutzM,l);
      return px({x:g.x+dx/l*m, y:g.y+dy/l*m});
    }
    if(w.art==="weg"){ const R=RINK(), z=px(w.punkt); return {...z, x:Math.max(R.l+70,Math.min(R.r-70,z.x)), y:Math.max(R.o+45,Math.min(R.u-45,z.y))}; }
    return px(w.punkt);
  }
  // Lesesonden und Messhebel.
  function sondenHockeyDs(){ return {
    hockeyAusweichen:(an)=>{ HK_DS_WEICH=an==null?null:!!an; hkDs=null; },
    hockeyDirtySport:(an,werte)=>{ HK_DS_EXPLIZIT=an==null?null:!!an; HK_DS_PROBE=werte||null; hkDs=null; },
    hockeyDirtySportStand:()=>{
      if(!hkDs)return null;
      const d=hkDs.d, n=(art,f)=>hkDs.log.filter(e=>e.art===art&&(!f||f(e))).length;
      return {t:d.t, stoesse:n("tackling"), ausgewichen:n("tackling",e=>e.ausgang==="ausgewichen"), entwischt:n("tackling",e=>e.ausgang==="entwischt"), rangeleien:n("rangelei"), duelle:d.duelle, rettungen:n("rettung"), hilfen:n("hilfe")+n("aufhelfen"),
        karten:d.karten.map(k=>({...k})), ermahnungen:[...d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0),
        szenen:d.szenen.map(s=>({art:s.art, a:s.a.n, b:s.b.n, t:s.t, dauer:s.dauer, abstandM:s.abstandM, weicht:s.weicht||null, sprung:s.sprung??null, puste:[s.a,s.b].map(u=>u.pusteMax?Math.round(u.puste/u.pusteMax*100):null), kontaktM:s.kontaktM??null, jetztM:Math.hypot((s.a.x-s.b.x)*hkDsMass().mx,(s.a.y-s.b.y)*hkDsMass().my), ort:[s.a,s.b].map(u=>[Math.round(u.x),Math.round(u.y)])})), wege:[...d.wuensche].map(([u,w])=>({wer:u.n, art:w.art, gegen:w.gegner.n})),
        verhindert:Object.fromEntries(hkDs.liste.filter(u=>hkDsBonus(u)>0).map(u=>[u.n,Math.round(hkDsBonus(u)*100)/100])),
        ereignisse:hkDs.log.map(e=>({...e}))};
    }
  }; }
