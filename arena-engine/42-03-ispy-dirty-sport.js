  // ================== I-SPY: STOEREN, DUELL, BESCHUETZEN (27.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an die gemeinsamen Raetsel (42-02). Konzept: Teil 1, Abschnitte 4 und 6.
  // Doku: docs/regeln/dirty-sport.md, Abschnitt "I-Spy". Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"` UND
  // gemeinsamen Raetseln; ohne ihn bleibt `ctx.ds` leer und die Rechnung Zeichen fuer Zeichen wie vorher. Zufall nur aus der
  // eigenen Kette des Kerns. Das Bild dazu (46-15) kommt spaeter; bis dahin erzaehlen die Ticker-Zeilen die Szenen.
  //  - Eine kleine eigene Uhr: je Zug `zugS` Zuschauersekunden in `schritte` Schritten, mit Laufwegen in Metern.
  //  - Wer raetselt, bleibt stehen (`bleibt`); wer Streit sucht oder beschuetzt, laeuft und raetselt in dem Zug nicht.
  //  - KOSTEN in Zuegen und nur einmal: Szenenzeit/4 s, ein sitzender Schubser kostet das Opfer genau einen Zug (mehr nie),
  //    wer abprallt, verliert einen Zug. Ein Zug, der schon in der Szene verstrichen ist, wird nicht noch einmal berechnet.
  //  - Verhindertes wird nur mitgeschrieben (Bilanz), noch nicht in die Leistung gebucht.
  const ISPY_DS=Object.freeze({
    zugS:4, schritte:8, breiteM:20, tiefeM:8, gehMs:2.6, stehM:0.9, stossZuege:1, zeitstrafeZuege:2, aufpassenZuege:3, aufpassenBonus:10,
    dauer:Object.freeze({rangelei:Object.freeze([4,8]), duell:Object.freeze([10,14])}), haeufigkeit:0.12, rangeleiAb:22, duellAb:30, schutzFrueh:0.2, duellLust:3
  });
  let ISPY_DS_EXPLIZIT=null;
  function ispyDsAn(){ return ISPY_DS_EXPLIZIT!=null?ISPY_DS_EXPLIZIT:dsAn(); }
  // Bilanz des letzten gebauten Spiels (nur Sonden und spaetere Anzeige, nie Wertung).
  let ISPY_DS_BILANZ=null;
  // Ticker-Zeilen mit Szenen (WeakMap statt Feld an der Runde): je Runde die Zeilenfolge ihres Zugs; die Ticker-Funktion
  // vergibt sie in der Reihenfolge, in der die Runden gezeigt werden, damit ein Zug von vorn nach hinten erzaehlt wird.
  const ISPY_DS_TEXT=new WeakMap(), ISPY_DS_GEZEIGT=new WeakMap();
  function ispyDsZeile(r){
    const zug=ISPY_DS_TEXT.get(r); if(!zug)return null;
    if(!ISPY_DS_GEZEIGT.has(r))ISPY_DS_GEZEIGT.set(r,zug.zeilen[zug.naechste++]);
    return ISPY_DS_GEZEIGT.get(r);
  }
  // Welche Meldung des Kerns in die Zeile kommt (die erste in dieser Reihenfolge gewinnt).
  const ISPY_DS_WICHTIG=Object.freeze(["nachtreten","duell-ende","karte","gegenstoss","abschirmen","duell","tackling","rangelei-ende","rangelei","aufhelfen","hilfe","schutz"]);

  function ispyDsStart(o){
    const {mineT,gegnerT,seed:saat,zuegeGesamt}=o;
    const S={d:null, zug:0, zuegeGesamt, lay:null, pos:new Map(), arbeit:new Map(), ansatz:new Set(), schuld:new Map(), vorab:new Map(),
      strafeBis:new Map(), aufpassenBis:new Map(), nachName:new Map(), taeter:new Map(), meldungen:[], zeilen:[], log:[], verloren:new Map(), unterwegs:new Map()};
    const fv=(u)=>{ const a=S.arbeit.get(u); return a?Math.min(1,a.t.fortschritt/ispyAufwand(a.t.stufeAktuell)):0; };
    const klemm=(x)=>Math.max(-1,Math.min(1,x));
    const schulde=(u,zuege)=>{
      const vor=S.vorab.get(u)||0, neu=Math.max(0,zuege-vor);
      S.vorab.set(u,Math.max(0,vor-zuege));
      if(neu>0)S.schuld.set(u,(S.schuld.get(u)||0)+neu);
    };
    S.schulde=schulde;
    S.d=dsNeu({
      saat,
      ort:(u)=>S.pos.get(u)||{x:0,y:0},
      frei:(u)=>!S.ansatz.has(u)&&(S.schuld.get(u)||0)<1&&!((S.strafeBis.get(u)||0)>S.zug),
      // Stoeren lohnt, wenn der andere besser raetselt als man selbst und gerade weit an seinem Raetsel ist.
      nutzen:(a,b)=>klemm(0.6*klemm((ispyGSchluessel(b)-ispyGSchluessel(a))/25)+(S.arbeit.has(b)?0.3+0.4*fv(b):-0.3)),
      erlaubt:(art)=>art!=="trick"&&art!=="eigener",
      haeufigkeit:ISPY_DS.haeufigkeit,
      rangeleiAb:ISPY_DS.rangeleiAb,
      duellAb:ISPY_DS.duellAb,
      duellLust:ISPY_DS.duellLust,
      schutzFrueh:ISPY_DS.schutzFrueh,
      dauer:ISPY_DS.dauer,
      bleibt:(u)=>S.arbeit.has(u),
      abgelenkt:(u)=>S.arbeit.has(u),
      muede:(u)=>{ const f=S.d.figuren.get(u); return f?Math.min(1,(f.z.tackling+2*f.z.duell)/8):0; },
      // Wer gerade geschubst wurde, passt ein paar Zuege lang besser auf: immer denselben zu mobben wird schwaecher.
      bonus:(u,art)=>(art==="einstecken"||art==="beschuetzen")&&(S.aufpassenBis.get(u)||0)>S.zug?ISPY_DS.aufpassenBonus:0,
      spielAnteil:()=>S.zug/Math.max(1,S.zuegeGesamt),
      strafeS:(k)=>k==="platzverweis"?Math.max(0,S.zuegeGesamt-S.zug)*ISPY_DS.zugS:ISPY_DS.zeitstrafeZuege*ISPY_DS.zugS,
      schiri:(v)=>{ if(v.karte==="zeitstrafe")S.strafeBis.set(v.wer,S.zug+ISPY_DS.zeitstrafeZuege+1); return true; },
      kosten:(u,{art,sek,verloren})=>schulde(u,art==="tackling"&&verloren?ISPY_DS.stossZuege:sek/ISPY_DS.zugS),
      melde:(e)=>S.meldungen.push(e),
      ereignis:(e)=>{
        S.log.push({zug:S.zug, ...e});
        if(e.art==="tackling"&&e.ausgang==="sitzt"){
          const u=S.nachName.get(e.gegen);
          if(u){ S.aufpassenBis.set(u,S.zug+ISPY_DS.aufpassenZuege+1); S.taeter.set(u,e.wer); }
        }
      }
    });
    for(const u of mineT.concat(gegnerT)){
      dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)});
      S.nachName.set(u.n,u);
    }
    return S;
  }
  // Neue Halle: alle kommen von ihrer Seite herein, offene Szenen enden mit der alten Halle.
  function ispyDsHalle(S,mineT,gegnerT,layout){
    if(!S)return;
    S.lay=layout;
    S.d.szenen.length=0; S.d.helfer.length=0; S.d.wartend.length=0; S.d.wuensche.clear();
    for(const f of S.d.figuren.values()){ f.benommenBis=S.d.t; f.liegt=false; }
    S.arbeit.clear(); S.ansatz.clear(); S.vorab.clear();
    for(const [team,x] of [[mineT,0.8],[gegnerT,ISPY_DS.breiteM-0.8]])
      team.forEach((u,i)=>S.pos.set(u,{x, y:(i+1)*ISPY_DS.tiefeM/(team.length+1)}));
  }
  // Laufen in der Rechnung: zum Wunsch des Kerns (Streit suchen, beschuetzen, ausweichen, Platz machen), sonst zum eigenen
  // Raetsel. In einer Szene oder benommen steht man. Rueckgabe: war der Weg ein Streitgang, der das Raetseln kostet?
  function ispyDsLaufen(S,u,h){
    const d=S.d;
    if(dsRaus(d,u)||dsSzeneVon(d,u)||dsBenommen(d,u)>0)return false;
    let w=dsWunsch(d,u);
    const a=S.arbeit.get(u);
    // Wer raetselt, bleibt: Ausweichen und Platzmachen zaehlen fuer ihn nicht.
    if(a&&w&&w.art!=="hin"&&w.art!=="schutz")w=null;
    // Der Platz am Raetsel: dort, wo das Buehnenbild die Truhe zeigt (Fundort-Lage der Halle, in Metern).
    const f=a&&S.lay[a.t.idx];
    const ziel=w?w.punkt:f?{x:f.x*ISPY_DS.breiteM+a.dx, y:(f.y-0.12)*ISPY_DS.tiefeM/0.73}:null;
    if(!ziel)return false;
    const o=S.pos.get(u), dx=ziel.x-o.x, dy=ziel.y-o.y, l=Math.hypot(dx,dy);
    const halt=w&&(w.art==="hin"||w.art==="schutz")?ISPY_DS.stehM:0;
    if(l>halt+0.01){
      const k=Math.min(1,ISPY_DS.gehMs*h/l, (l-halt)/l);
      o.x=Math.max(0,Math.min(ISPY_DS.breiteM,o.x+dx*k));
      o.y=Math.max(0,Math.min(ISPY_DS.tiefeM,o.y+dy*k));
    }
    return !!w&&(w.art==="hin"||w.art==="schutz")&&l>halt+0.01;
  }
  // VOR der Raetselwahl (42-02): wer raus ist, sitzt, in einem Duell/einer Rangelei haengt oder unterwegs ist, raetselt nicht.
  function ispyDsWaehle(S,u){
    if(!S)return null;
    const d=S.d;
    if(dsRaus(d,u))return {art:"raus"};
    const s=dsSzeneVon(d,u);
    // Dieser Zug geht in der Szene drauf: beim Abrechnen der Szene (am Ende) nicht noch einmal.
    if(s&&(s.art==="duell"||s.art==="rangelei")){ S.vorab.set(u,(S.vorab.get(u)||0)+1); S.verloren.set(u,(S.verloren.get(u)||0)+1); return {art:s.art}; }
    if((S.strafeBis.get(u)||0)>S.zug){ S.verloren.set(u,(S.verloren.get(u)||0)+1); return {art:"zeitstrafe"}; }
    const w=dsWunsch(d,u);
    if(w&&(w.art==="hin"||w.art==="schutz")){ S.unterwegs.set(u,(S.unterwegs.get(u)||0)+1); return {art:"unterwegs"}; }
    return null;
  }
  // NACH allen Wahlen, VOR dem Fortschritt (42-02): die Uhr laeuft einen Zug weit, dann wird die verlorene Zeit abgezogen.
  function ispyDsAnwenden(S,alle,plan){
    if(!S)return;
    S.meldungen.length=0;
    S.arbeit.clear(); S.ansatz.clear();
    const belegt=new Set();
    for(const e of plan){
      if(!e.t)continue;
      S.arbeit.set(e.u,{t:e.t, dx:belegt.has(e.t)?0.6:-0.6});
      belegt.add(e.t);
      if(e.ansatz)S.ansatz.add(e.u);
    }
    const h=ISPY_DS.zugS/ISPY_DS.schritte;
    for(let k=0;k<ISPY_DS.schritte;k++){
      for(const u of alle)if(ispyDsLaufen(S,u,h)&&S.arbeit.has(u))S.schulde(u,1/ISPY_DS.schritte);
      dsTakt(S.d,h);
    }
    for(const e of plan){
      const offen=S.schuld.get(e.u)||0;
      if(offen<=1e-9)continue;
      const nimm=Math.min(1,offen);
      if(e.t&&!e.ansatz)e.mult*=1-nimm;
      else if(e.t){
        // Beim Oeffnen kostet der Stoss keine Strecke, sondern Ruhe: schlechtere Chance (erst ab einem halben Zug).
        if(nimm<0.5)continue;
        e.schubs={rolle:"opfer", ausgang:"treffer", gegner:S.taeter.get(e.u)||""};
      }
      S.schuld.set(e.u,offen-nimm);
      S.verloren.set(e.u,(S.verloren.get(e.u)||0)+nimm);
    }
  }
  // NACH dem Fortschritt: die Szenen dieses Zugs kommen in die Ticker-Zeilen der Beteiligten (je Figur eine, die
  // wichtigste; ausgegeben in der Reihenfolge, in der sie passiert sind).
  function ispyDsNach(S){
    if(!S)return;
    const rang=(e)=>{ const i=ISPY_DS_WICHTIG.indexOf(e.art); return i<0?99:i; };
    const belegt=new Set(), wahl=[];
    for(const e of S.meldungen.slice().sort((x,y)=>rang(x)-rang(y))){
      if(rang(e)===99)continue;
      const u=[e.ua,e.ub].find(x=>x&&x.runden&&x.runden.length&&!belegt.has(x));
      if(!u)continue;
      belegt.add(u);
      wahl.push({r:u.runden[u.runden.length-1], e});
    }
    wahl.sort((x,y)=>S.meldungen.indexOf(x.e)-S.meldungen.indexOf(y.e));
    const zug={zeilen:wahl.map(x=>x.e.text), naechste:0};
    for(const {r} of wahl){
      // Eine Runde, die sonst still waere (`arbeit`), muss mit Szene in den Ticker.
      delete r.arbeit;
      ISPY_DS_TEXT.set(r,zug);
    }
    for(const text of zug.zeilen)S.zeilen.push({zug:S.zug, text});
    S.zug++;
  }
  function ispyDsBilanz(S){
    if(!S)return null;
    const zaehl=(art,f)=>S.log.filter(e=>e.art===art&&(!f||f(e))).length;
    const je=(m)=>Object.fromEntries([...m].map(([u,v])=>[u.n,Math.round(v*100)/100]));
    return {
      zuege:S.zug, stoesse:zaehl("tackling"), stoesseSitzen:zaehl("tackling",e=>e.ausgang==="sitzt"), rangeleien:zaehl("rangelei"),
      duelle:zaehl("duell"), rettungen:zaehl("rettung"), aufgeholfen:zaehl("hilfe")+zaehl("aufhelfen"),
      karten:S.d.karten.map(k=>({...k})), ermahnungen:[...S.d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0),
      // Verlorene Zuege je Spieler (Szene, Strafe, Ausfall) und Zuege unterwegs.
      verloren:je(S.verloren), unterwegs:je(S.unterwegs),
      verhindert:S.d.verhindert.map(v=>({...v})), ereignisse:S.log.map(e=>({...e})), zeilen:S.zeilen.map(z=>({...z}))
    };
  }
