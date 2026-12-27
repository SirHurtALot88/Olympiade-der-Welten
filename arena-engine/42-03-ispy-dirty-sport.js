  // ================== I-SPY: STOEREN, DUELL, BESCHUETZEN (27.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an die gemeinsamen Raetsel (42-02). Konzept: Teil 1, Abschnitte 4 und 6.
  // Doku: docs/regeln/dirty-sport.md, Abschnitt "I-Spy". Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"` UND
  // gemeinsamen Raetseln; ohne ihn bleibt `ctx.ds` leer und die Rechnung Zeichen fuer Zeichen wie vorher. Zufall nur aus der
  // eigenen Kette des Kerns. Das Bild dazu (46-15) kommt spaeter; bis dahin erzaehlen die Ticker-Zeilen die Szenen.
  //  - Eine kleine eigene Uhr: je Zug `zugS` Zuschauersekunden in `schritte` Schritten, mit Laufwegen in Metern.
  //  - Wer raetselt, bleibt stehen (`bleibt`); wer Streit sucht oder beschuetzt, laeuft und raetselt in dem Zug nicht.
  //  - KOSTEN in Zuegen und nur einmal: Szenenzeit/`zugS`, ein sitzender Schubser kostet das Opfer genau einen Zug (mehr nie),
  //    wer abprallt, verliert einen Zug. Ein Zug, der schon in der Szene verstrichen ist, wird nicht noch einmal berechnet.
  //  - Verhindertes wird nur mitgeschrieben (Bilanz), noch nicht in die Leistung gebucht.
  const ISPY_DS=Object.freeze({
    zugS:5, schritte:8, breiteM:20, tiefeM:8, gehMs:2.6, stehM:0.9, stossZuege:1, zeitstrafeZuege:2, frustFaktor:0.9, ausbruchChance:0.5, aufpassenZuege:3, aufpassenBonus:10,
    dauer:Object.freeze({rangelei:Object.freeze([4,8]), duell:Object.freeze([10,14])}), haeufigkeit:0.15, rangeleiAb:22, duellAb:30, schutzFrueh:0.08, duellLust:3,
    // ERST RAETSEL, DANN STREIT: vor dem ersten geoeffneten Raetsel kein Stoss, danach nach jeder Szene so viele Zuege Ruhe (Zuschauer
    // sollen den Szenen folgen und dazwischen raetseln sehen).
    ruheZuege:2, ruheNachDuellZuege:3
  });
  // ZEICHEN ALS SIGNAL (Konzept Teil 1, Abschnitt 10): Fragezeichen lockt, Ausrufezeichen schreckt ab, ausser den Lauerer
  // kurz vor Schluss. `klauen`: ein sitzender Stoss gegen einen, der allein am Fragezeichen haengt, nimmt ihm den Platz.
  // `anlass`: das Fragezeichen ist der Grund loszulaufen (Faktor auf die Chance je Wahl, der Charakter zaehlt weiter); dafuer
  // ist die Grundhaeufigkeit kleiner, die Zahl der Stoesse bleibt gleich.
  const ISPY_DS_ZEICHEN=Object.freeze({frage:0.3, ruf:-0.3, wegschnappen:0.4, abBalken:0.75, lauererAb:60, klauen:true, anlass:40});
  let ISPY_DS_EXPLIZIT=null, ISPY_DS_PROBE=null;
  function ispyDsWerte(){ return ISPY_DS_PROBE?{...ISPY_DS,...ISPY_DS_ZEICHEN,...ISPY_DS_PROBE}:{...ISPY_DS,...ISPY_DS_ZEICHEN}; }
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
  // SZENEN FUERS BILD (46-16): je Zug an den Runden-Zeilen der Beteiligten (WeakMap, kein neues Feld, nur Anzeige).
  const ISPY_DS_SZENEN=new WeakMap();
  const ISPY_DS_FRUST_BILD=Object.freeze(["zoff","eigenrempler","ruhig","aufbau","wut","alleingang","aufgeben","abwinken"]);
  function ispyDsSzenenAnheften(S){
    if(!S)return;
    const wer=(n)=>S.nachName.get(n)||null, offen=[];
    const haengen=(sz)=>{
      for(const u of [sz.a,sz.b,sz.h]){
        const r=u&&u.runden&&u.runden[sz.d]; if(!r)continue;
        let l=ISPY_DS_SZENEN.get(r); if(!l)ISPY_DS_SZENEN.set(r,l=[]);
        l.push(sz);
      }
    };
    for(const e of S.log){
      if(e.art==="tackling"&&e.ausgang!=="abgebrochen"){
        const k=S.log.find(x=>x.art==="klau"&&x.zug===e.zug&&x.wer===e.wer&&x.gegen===e.gegen);
        offen.push({art:k?"klau":"stoss", d:e.zug, t:e.t, a:wer(e.wer), b:wer(e.gegen), h:null, sitzt:e.ausgang==="sitzt", uebernimmt:!!(k&&k.uebernimmt)});
      } else if(e.art==="rettung"){
        offen.push({art:"rettung", d:e.zug, t:e.t, a:wer(e.wer), b:wer(e.gegen), h:wer(e.retter)});
      }
    }
    // Eine Rangelei steht im Protokoll erst am Ende: Anfang aus der Meldung, Ausgang aus dem ersten spaeteren Eintrag desselben Paars.
    for(const g of S.ringen){
      const ende=S.log.find(x=>x.art==="rangelei"&&x.zug>=g.zug&&x.wer===g.a.n&&x.gegen===g.b.n);
      offen.push({art:"rangelei", d:g.zug, t:g.t, a:g.a, b:g.b, h:null, ausgang:ende?ende.ausgang:null, sieger:ende&&ende.sieger?wer(ende.sieger):null});
    }
    // Ein Duell: Schlag fuer Schlag aus der Rechnung; Sieger aus dem Protokoll desselben Paars.
    for(const g of S.duellBilder){
      const s=g.sz; if(!s||!s.schlaege.length)continue;
      const paar=[g.a.n,g.b.n];
      const e=S.log.find(x=>x.art==="duell"&&x.zug>=g.zug&&paar.includes(x.wer)&&paar.includes(x.gegen));
      offen.push({art:"duell", d:g.zug, t:g.t, a:g.a, b:g.b, h:null,
        schlaege:s.schlaege.map(x=>({ich:x.von===s.a, trifft:x.trifft})), kraftA:s.kraft.get(s.a), kraftB:s.kraft.get(s.b),
        sieger:e&&e.sieger?wer(e.sieger):null, karte:g.karte});
    }
    for(const g of S.frustBilder){
      const solo=!g.b||g.b===g.a;
      offen.push({art:solo?"solo":g.art, frust:g.art, d:g.zug, t:g.t, a:g.a, b:solo?g.a:g.b, h:null, spruch:g.spruch||(g.art==="wut"?DSF.solo:g.art==="alleingang"?"Ich mach das allein!":null), antwort:g.antwort});
    }
    offen.sort((a,b)=>a.d-b.d||a.t-b.t);
    for(const sz of offen)if(sz.a&&sz.b&&(sz.art!=="rettung"||sz.h))haengen(sz);
  }
  // Welche Meldung des Kerns in die Zeile kommt (die erste in dieser Reihenfolge gewinnt).
  const ISPY_DS_WICHTIG=Object.freeze(["klau","nachtreten","eigenrempler","zoff","aufgeben","alleingang","wut","duell-ende","karte","gegenstoss","abschirmen","duell","tackling","rangelei-ende","rangelei","aufhelfen","hilfe","schutz","ruhig","aufbau","abwinken","rueckzug"]);

  function ispyDsStart(o){
    const {mineT,gegnerT,seed:saat,zuegeGesamt}=o;
    const W=ispyDsWerte();
    const S={w:W, tick:0, signale:[], d:null, zug:0, zuegeGesamt, lay:null, rundenZahl:new Map(), pos:new Map(), arbeit:new Map(), ansatz:new Set(), schuld:new Map(), vorab:new Map(),
      strafeBis:new Map(), aufpassenBis:new Map(), nachName:new Map(), taeter:new Map(), meldungen:[], zeilen:[], log:[], verloren:new Map(), unterwegs:new Map(), kamFrage:new Map(), ringen:[], duellBilder:[], frustBilder:[], geoeffnet:false, ruheBis:0};
    const ruhig=()=>!S.geoeffnet||S.zug<S.ruheBis;
    // In der Pause nach einer Szene bleibt nur der Stoss ans Fragezeichen (kurz, gehoert zum Raetseln).
    const inRuhe=(art,a,b)=>ruhig()&&art==="tackling"&&!(S.geoeffnet&&(alleinFrage(b)||kamWegen(a,b)));
    const ruheAb=(zuege)=>{ S.ruheBis=Math.max(S.ruheBis,S.zug+1+zuege); };
    const fv=(u)=>{ const a=S.arbeit.get(u); return a?Math.min(1,a.t.fortschritt/ispyAufwand(a.t.stufeAktuell)):0; };
    const klemm=(x)=>Math.max(-1,Math.min(1,x));
    const schulde=(u,zuege)=>{
      const vor=S.vorab.get(u)||0, neu=Math.max(0,zuege-vor);
      S.vorab.set(u,Math.max(0,vor-zuege));
      if(neu>0)S.schuld.set(u,(S.schuld.get(u)||0)+neu);
    };
    S.schulde=schulde;
    const zeichen=(u)=>{ const a=S.arbeit.get(u); return a?ispyZeichenVon(u,a.t,S.tick):null; };
    const lauerer=(u)=>{ const f=S.d.figuren.get(u); return !!f&&f.profil.aw>W.lauererAb; };
    const signal=(a,b)=>{
      const z=zeichen(b);
      if(z==="frage")return W.frage;
      if(z==="ruf")return lauerer(a)&&fv(b)>W.abBalken?W.wegschnappen:W.ruf;
      return 0;
    };
    S.zeichen=zeichen;
    // ZUERST DAS FRAGEZEICHEN: wer allein daran haengt und in Sicht ist, wird zuerst gewaehlt (`vorrang`) und ist selbst
    // ein Anlass loszulaufen (`anlass`). Gegen ihn gibt es nur den Stoss, keine Rangelei.
    const allein=(b)=>{
      const werk=S.arbeit.get(b);
      if(!W.klauen||!werk||werk.t.leer||S.ansatz.has(b))return false;
      for(const [v,w] of S.arbeit)if(v!==b&&w.t===werk.t)return false;
      return true;
    };
    const alleinFrage=(b)=>zeichen(b)==="frage"&&allein(b);
    // Wer wegen eines Fragezeichens losgelaufen ist, darf auch dann noch klauen, wenn es unterwegs verschwindet, solange der
    // andere allein geblieben ist. Kam ein Freund dazu, ist es vorbei.
    const kamWegen=(a,b)=>S.kamFrage.get(a)===b;
    // KLAUEN: nur wer allein an seinem Fragezeichen haengt. Der Dieb bleibt am Balken, wenn er dafuer kam, lauert oder wenig Skrupel hat.
    const klauen=(e)=>{
      const a=S.nachName.get(e.wer), b=S.nachName.get(e.gegen), werk=b&&S.arbeit.get(b);
      if(!a||!werk||a.side===b.side||!(kamWegen(a,b)?allein(b):alleinFrage(b)))return;
      ispyZ(b).verdraengt=true;
      const uebernimmt=kamWegen(a,b)||lauerer(a)||dsSkrupel(S.d.figuren.get(a))<=DS.skrupel.ohne;
      if(uebernimmt){ const z=ispyZ(a); z.idx=werk.t.idx; z.amWerk=true; z.halt={idx:werk.t.idx, nr:werk.t.nr}; }
      S.log.push({zug:S.zug, art:"klau", wer:e.wer, gegen:e.gegen, fundort:werk.t.idx, uebernimmt});
      S.meldungen.push({art:"klau", ua:a, ub:b, text:a.n+" drängt "+b.n+(uebernimmt?" weg und macht am selben Rätsel weiter.":" vom Rätsel weg.")});
      const sig=S.signale.filter(x=>x.wer===e.wer&&x.ziel===e.gegen).pop(); if(sig)sig.geklaut=true;
    };
    S.d=dsNeu({
      saat,
      ort:(u)=>S.pos.get(u)||{x:0,y:0},
      frei:(u)=>!S.ansatz.has(u)&&(S.schuld.get(u)||0)<1&&!((S.strafeBis.get(u)||0)>S.zug),
      // Stoeren lohnt, wenn der andere besser raetselt als man selbst und gerade weit an seinem Raetsel ist.
      nutzen:(a,b)=>klemm(0.6*klemm((ispyGSchluessel(b)-ispyGSchluessel(a))/25)+(S.arbeit.has(b)?0.3+0.4*fv(b):-0.3)+signal(a,b)),
      erlaubt:(art,a,b)=>art!=="trick"&&art!=="eigener"&&!inRuhe(art,a,b)&&!(art==="rangelei"&&(alleinFrage(b)||kamWegen(a,b))),
      vorrang:(a,b)=>alleinFrage(b),
      anlass:(a,b)=>alleinFrage(b)?W.anlass:1,
      get haeufigkeit(){ return S.geoeffnet?W.haeufigkeit:0; },
      rangeleiAb:W.rangeleiAb,
      duellAb:W.duellAb,
      duellLust:W.duellLust,
      schutzFrueh:W.schutzFrueh,
      dauer:ISPY_DS.dauer,
      bleibt:(u)=>S.arbeit.has(u),
      abgelenkt:(u)=>S.arbeit.has(u),
      muede:(u)=>{ const f=S.d.figuren.get(u); return f?Math.min(1,(f.z.tackling+2*f.z.duell)/8):0; },
      // Wer gerade geschubst wurde, passt ein paar Zuege lang besser auf: immer denselben zu mobben wird schwaecher.
      bonus:(u,art)=>(art==="einstecken"||art==="beschuetzen")&&(S.aufpassenBis.get(u)||0)>S.zug?ISPY_DS.aufpassenBonus:0,
      spielAnteil:()=>S.zug/Math.max(1,S.zuegeGesamt),
      frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance,
      strafeS:(k)=>k==="platzverweis"?Math.max(0,S.zuegeGesamt-S.zug)*ISPY_DS.zugS:ISPY_DS.zeitstrafeZuege*ISPY_DS.zugS,
      schiri:(v)=>{ if(v.karte==="zeitstrafe")S.strafeBis.set(v.wer,S.zug+ISPY_DS.zeitstrafeZuege+1); return true; },
      kosten:(u,{art,sek,verloren})=>schulde(u,art==="tackling"&&verloren?ISPY_DS.stossZuege:sek/ISPY_DS.zugS),
      melde:(e)=>{
        if(e.art==="sucht"){ if(alleinFrage(e.ub))S.kamFrage.set(e.ua,e.ub); else S.kamFrage.delete(e.ua); }
        if(e.art==="tackling"||e.art==="rangelei")ruheAb(W.ruheZuege);
        if(e.art==="duell")ruheAb(W.ruheNachDuellZuege);
        if(e.art==="rangelei")S.ringen.push({zug:S.zug, t:e.t, a:e.ua, b:e.ub});
        // Fuer das Bild: die Duell-Szene selbst festhalten (Schlaege und Kraft stehen am Ende darin; nur gelesen).
        if(e.art==="duell")S.duellBilder.push({zug:S.zug, t:e.t, a:e.ua, b:e.ub, sz:S.d.szenen.find(x=>x.art==="duell")||null, karte:""});
        if(e.art==="karte"||e.art==="nachtreten"){
          // Nur Strafen der beiden Duellanten gehoeren aufs Duell-Schild, nicht die naechste Karte irgendeines anderen.
          const g=S.duellBilder[S.duellBilder.length-1];
          if(g&&(e.ua===g.a||e.ua===g.b)&&S.zug-g.zug<=3)g.karte=g.karte?g.karte+" "+e.text:e.text;
        }
        // Frust-Szenen (20-09) fuers Bild: mit Spruch, wie gerechnet.
        if(ISPY_DS_FRUST_BILD.includes(e.art)){
          const sz=S.d.szenen.find(x=>x.a===e.ua&&x.spruch)||null;
          S.frustBilder.push({zug:S.zug, t:e.t, art:e.art, a:e.ua, b:e.ub||null, spruch:sz&&sz.spruch||null, antwort:sz&&sz.antwort||null});
        }
        S.meldungen.push(e);
      },
      ereignis:(e)=>{
        // Am Stoss haengt das Zeichen des Gestossenen (fuer Bild und Messung).
        const opfer=e.art==="tackling"?S.nachName.get(e.gegen):null;
        S.log.push({zug:S.zug, ...e, zeichen:(opfer&&zeichen(opfer))||undefined});
        if(e.art==="tackling"&&e.ausgang==="sitzt"){
          const u=S.nachName.get(e.gegen);
          if(u){ S.aufpassenBis.set(u,S.zug+ISPY_DS.aufpassenZuege+1); S.taeter.set(u,e.wer); }
          if(W.klauen)klauen(e);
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
    S.arbeit.clear(); S.ansatz.clear(); S.vorab.clear(); S.kamFrage.clear();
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
  const ispyDsAllein=(S,u)=>!!S&&dsAlleingang(S.d,u);
  function ispyDsWaehle(S,u){
    if(!S)return null;
    const d=S.d;
    if(dsRaus(d,u)||dsAufgegeben(d,u))return {art:"raus"};
    const s=dsSzeneVon(d,u);
    // Dieser Zug geht in der Szene drauf: beim Abrechnen der Szene (am Ende) nicht noch einmal.
    if(s&&(s.art==="duell"||s.art==="rangelei")){ S.vorab.set(u,(S.vorab.get(u)||0)+1); S.verloren.set(u,(S.verloren.get(u)||0)+1); return {art:s.art}; }
    if((S.strafeBis.get(u)||0)>S.zug){ S.verloren.set(u,(S.verloren.get(u)||0)+1); return {art:"zeitstrafe"}; }
    const w=dsWunsch(d,u);
    if(w&&(w.art==="hin"||w.art==="schutz")){ S.unterwegs.set(u,(S.unterwegs.get(u)||0)+1); return {art:"unterwegs"}; }
    return null;
  }
  // NACH allen Wahlen, VOR dem Fortschritt (42-02): die Uhr laeuft einen Zug weit, dann wird die verlorene Zeit abgezogen.
  function ispyDsAnwenden(S,alle,plan,tick){
    if(!S)return;
    S.tick=tick;
    S.meldungen.length=0;
    S.arbeit.clear(); S.ansatz.clear();
    const belegt=new Set();
    for(const e of plan){
      if(!e.t)continue;
      if(e.t.nr>0)S.geoeffnet=true;   // ein Raetsel an diesem Platz wurde schon geoeffnet und ersetzt
      S.arbeit.set(e.u,{t:e.t, dx:belegt.has(e.t)?0.6:-0.6});
      belegt.add(e.t);
      if(e.ansatz)S.ansatz.add(e.u);
    }
    const h=ISPY_DS.zugS/ISPY_DS.schritte;
    for(let k=0;k<ISPY_DS.schritte;k++){
      for(const u of alle)if(ispyDsLaufen(S,u,h)&&S.arbeit.has(u))S.schulde(u,1/ISPY_DS.schritte);
      dsTakt(S.d,h);
    }
    // Fuer das Bild: wer auf welches Zeichen losgelaufen ist (ob er geklaut hat, traegt `klauen` nach).
    for(const e of S.meldungen)if(e.art==="sucht"){
      const z=S.zeichen(e.ub);
      if(z)S.signale.push({zug:S.zug, wer:e.ua.n, ziel:e.ub.n, zeichen:z, fundort:S.arbeit.get(e.ub).t.idx, geklaut:false});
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
  // FRUST (20-09): wer liefert gegen die Erwartung, und wer hat spaet eine Oeffnung verpatzt. Nur gelesen, kein Zufall.
  function ispyDsFrust(S){
    const d=S.d;
    if(!d.frustAn)return;
    const alle=[...S.nachName.values()], stand=[0,0], anteil=(S.zug+1)/Math.max(1,S.zuegeGesamt);
    const punkte=new Map(alle.map(u=>[u,u.runden.reduce((a,r)=>a+((r&&r.punkte)||0),0)]));
    for(const u of alle)stand[u.side]+=punkte.get(u);
    const spaet=anteil>=DSF.patzer.ab, eng=Math.abs(stand[0]-stand[1])<=0.15*(stand[0]+stand[1]);
    for(const u of alle){
      const r=u.runden[u.runden.length-1], n=S.rundenZahl.get(u)||0;
      S.rundenZahl.set(u,u.runden.length);
      if(spaet&&u.runden.length>n&&r&&r.versuch&&r.ereignis!==BUEHNE_ART["i-spy"].erfolgWort)dsPatzer(d,u,{eng,spaet});
    }
    dsLage(d,ISPY_DS.zugS,{anteil, stand, leistung:(u)=>u.runden.length?punkte.get(u):null});
  }
  function ispyDsNach(S){
    if(!S)return;
    ispyDsFrust(S);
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
      duelle:zaehl("duell"), rettungen:zaehl("rettung"), klaus:zaehl("klau"), signale:S.signale.map(x=>({...x})), aufgeholfen:zaehl("hilfe")+zaehl("aufhelfen"),
      karten:S.d.karten.map(k=>({...k})), ermahnungen:[...S.d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0),
      // Verlorene Zuege je Spieler (Szene, Strafe, Ausfall) und Zuege unterwegs.
      verloren:je(S.verloren), unterwegs:je(S.unterwegs),
      verhindert:S.d.verhindert.map(v=>({...v})), ereignisse:S.log.map(e=>({...e})), zeilen:S.zeilen.map(z=>({...z}))
    };
  }
