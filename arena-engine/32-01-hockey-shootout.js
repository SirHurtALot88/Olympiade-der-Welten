  // DIE ABWEHR- UND AUFBAU-TEILE DES SPIELERWERTS (Boxscore O/D, gezeigt = gebucht): off + def - minus = feldspielWert.
  // ===================================================================================
  // HOCKEY-SHOOTOUT (29.11., Konzept docs/design/hockey-shootout-konzept-29-11.md, Bau und Messung
  // docs/design/hockey-shootout-bau-29-11.md). Chris am 29.11.: „Man koennte so eine Art Shootout machen, wo ein Spieler
  // Torwart ist jeweils und die Feldspieler haben dann [...] 15-20 Sekunden jeweils Zeit [...] so oft sie koennen, sich einen
  // Puck zu nehmen und auf das Tor zu schiessen“; danach: „bau das, alles mit deinen Empfehlungen“.
  //
  // ZWEITES HOCKEY-FORMAT, EIGENER BAUPFAD. bauFeldspiel baut die Spieler wie immer (Slot, Form, Eignung, Rezept); gilt der
  // Shootout (Stempel `seasonState.hockeyModus`, Umschlag `formatByDisciplineId.hockeyModus`, Messhebel `hockeyModus()`),
  // rechnet hsBauen() danach den ganzen Ablauf vorab durch (wie die Buehne: der Stand steht fest, bevor die Enthuellung
  // beginnt) und stepFeldspiel spielt ihn ab. Kein Live-Feldspiel (fsLive bleibt null), die Rollen ruhen (alle Feldspieler
  // sind Schuetzen). Der Feldspiel-Pfad ist Zeichen fuer Zeichen unveraendert (Wertungs-Fingerabdruck GESAMT).
  //
  // ABLAUF: je Team ein Torwart (Torwart-Slot bzw. bester PARADE-Wert, ab 3 je Seite, bestimmeTorwaerter), alle anderen sind
  // Schuetzen. Abwechselnd Heim 1, Gast 1, Heim 2 ... auf den Torwart des Gegners. Jeder Schuetze hat `fenster` (20) Sekunden:
  // Puck aus der Reihe holen (erster `ersterPuck` 2,0 m hinter der Schusslinie, jeder weitere +`schritt` 1,6 m), schiessen,
  // naechster Puck. Wer den Puck vor Ablauf aufgenommen hat, darf noch abschliessen. Bei 2 bis 4 je Seite zwei Durchgaenge
  // (zweiter in umgekehrter Reihenfolge), bei 2 je Seite steht jeder einmal im Tor (Schuetze 1 gegen den zweiten des Gegners).
  // ZWEI WEGE (CLAUDE.md „mehrere Wege zum Erfolg“): PLATZIERTER SCHUSS (Primaerweg) -- zurueck zur Schusslinie, platziert
  // abziehen (lebt von GENAU, dazu HAERTE); DIREKTSCHUSS (Nebenweg) -- Schlagschuss direkt vom Puck weg, spart den Rueckweg,
  // trifft seltener, je weiter weg desto seltener (lebt von HAERTE). Die Figur nimmt je Puck den Weg mit dem hoeheren Ertrag
  // je Sekunde.
  // EIN MASS: Tore (jedes Tor 1, keine Distanzpunkte); Gleichstand = Remis. Solo-Duelle: Schuetze i gegen Schuetze i nach
  // Toren, Torwart gegen Torwart nach Gegentoren (weniger gewinnt), je Duell 1 / ½ / 0.
  // SPIELERWERT (Konzept 3.5): Schuetze ¼ Tore + ¾ Schussqualitaet (xG gegen einen mittleren Torwart); Torwart Basis + c x
  // verhinderte Tore (¼ tatsaechlich, ¾ als Erwartung aus seiner Guete), Basis und c je Feldgroesse aus der Regression
  // Schuetzenwert gegen Eignung (Anker, Muster twBasisJe der Hockey-Rollen), bei 2 je Seite zaehlt der Torwartteil zum Schuetzen.
  // REZEPT (Konzept 4.2, Budget-Methode, Matrix nur gelesen): jede Attribut-Zeile verteilt genau ihr Matrixgewicht auf die
  // vier Kanaele TEMPO / PUSTE / GENAU / HAERTE; der Torwart liest seine PARADE (Rezept der Rollen-Regel) und die Torwart-Regel
  // vom 22.11. (torwartGuete: 40 % PARADE + 60 % Eignung, Puste unter Dauerfeuer).
  // Zufall: dieselbe Saat wie das Feldspiel (rr()); keine neuen Felder an Spielerobjekten, die das Feldspiel liest (Kanaele,
  // Zaehler und Wege in WeakMaps/HS).
  // ===================================================================================
  const HS_KONSTANTE={
    fenster:20, ersterPuck:2.0, schritt:1.6, pucks:10,
    // Tempo (m/s) und Puste-Abfall ueber das Fenster (Abfall bei PUSTE 50 bis zum Fensterende, exponentiell in PUSTE),
    // Aufnahme+Abzug (mit Streuung je Puck +-`abzugStreu` -- ohne sie entschiede eine Stufe in der Puckzahl, nicht das Tempo),
    // Zusatz fuer den Schlagschuss.
    tempoBasis:7.0, tempoSteil:0.012, pusteAbfall:0.6, pusteSteil:0.07, abzug:0.75, abzugStreu:0.3, direktZusatz:0.25,
    // Torchance (Logit) des platzierten Schusses gegen einen mittleren Torwart und der Direktschuss (Nebenweg, nur bis
    // `direktBis` Meter hinter der Schusslinie -- weiter hinten muss der Puck getragen werden, wie die Hash-Marks im NHL
    // One-on-One). ANLAUF: wer mit Tempo kommt, schiesst schwerer zu halten (`tempoSchuss` je Anteil des Grundtempos ueber
    // `vRef`) -- damit wirken TEMPO und PUSTE stetig im Wert, nicht nur als Stufe in der Puckzahl (Pp-Runde, Bau-Doku 4).
    pNah:0.30, genauSteil:0.031, haerteSteil:0.02, direktMalus:0.07, direktHaerte:0.05, direktGenau:0.012, direktBasis:-0.25, direktBis:6,
    tempoSchuss:1.4, vRef:0.85,
    streuung:0.55, twSteil:0.03, twMitte:65,
    // Torwart unter Dauerfeuer (Torwart-Regel 22.11.: Puste je Schuss), Erholung je Sekunde ohne Schuss.
    twPusteKosten:4, twErholung:1.0,
    // Spielerwert: Anteil der Tore (der Rest Schussqualitaet) -- fuer Schuetzen und die verhinderten Tore des Torwarts.
    torAnteil:0.25,
    // Kanalgewichte (Spaltensummen des Budget-Rezepts) -- die Steilheiten wirken im Verhaeltnis 20 : 24 : 34 : 22.
    kanal:{TEMPO:20,PUSTE:24,GENAU:34,HAERTE:22},
    rezept:{
      TEMPO:{speed:12,stamina:4,dexterity:4},
      PUSTE:{health:8,stamina:6,will:4,spirit:4,determination:2},
      GENAU:{health:10,torment:10,awareness:8,spirit:4,determination:2},
      HAERTE:{power:18,spirit:4},
      // Torwart: PARADE im Shootout = die Hockey-Matrix selbst (Budget-Methode: ein Kanal, Zeilensumme = Matrix). Die Torwart-
      // Regel vom 22.11. bleibt (40 % PARADE + 60 % Eignung, Puste unter Dauerfeuer); nur der Teilwert liest dieses Rezept.
      // Gewaehlt wird der Torwart weiter ueber den Torwart-Slot bzw. den PARADE-Wert des Feldspiels (bestimmeTorwaerter).
      PARADE:{power:18,health:18,speed:12,spirit:12,stamina:10,torment:10,awareness:8,determination:4,dexterity:4,will:4}
    },
    durchgaenge:{1:2,2:2,3:2,4:2,5:1,6:1},
    // Ablauf (Sim-Sekunden): Vorlauf, Pause zwischen den Fenstern (Ansage, Wechsel), Nachlauf.
    vorlauf:3.0, pause:3.2, nachlauf:2.0, puckTempo:24,
    // TORWART-ANKER je Feldgroesse (Spieler je Seite): Basis und c, s. hsWert(). Aus scripts/miss-hockey-shootout-anker.mjs.
    twAnker:{2:{basis:0,c:2.88},3:{basis:7.771,c:1.762},4:{basis:7.882,c:1.291},5:{basis:3.962,c:0.993},6:{basis:3.99,c:0.816}}
  };
  const hsKopie=(r)=>JSON.parse(JSON.stringify(r));
  let HS_REGEL=hsKopie(HS_KONSTANTE);
  // Messhebel: null = Kader-Umschlag; "shootout"/"feld"; `HS_WM_EXPLIZIT` = Wertungsmodus fuer Messungen ("team"|"solo"|null).
  let HS_EXPLIZIT=null, HS_WM_EXPLIZIT=null, HS_JE_SEITE_VORHER=null;
  // Der Zustand des laufenden Shootouts (null = Feldspiel). Mitgesichert in MOTOREN.hockey.sichern/zurueck.
  let HS=null;
  // Kanaele je Spieler (nur im Shootout gefuellt, in bauSpieler) -- WeakMap statt Feld am Spieler (Fingerabdruck).
  let HS_SKILL=new WeakMap();
  function hsModusAn(){
    if(HS_EXPLIZIT!=null)return HS_EXPLIZIT==="shootout";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.hockeyModus;
    return f==="shootout";
  }
  // Wertungsmodus des Shootouts: Team-Score (Standard) oder Solo-Duelle (Umschlag `formatByDisciplineId.wertungsModus.hockey`).
  function hsWertungsModus(){
    if(HS_WM_EXPLIZIT==="team"||HS_WM_EXPLIZIT==="solo")return HS_WM_EXPLIZIT;
    if(WM_EXPLIZIT&&typeof WM_EXPLIZIT==="object"&&(WM_EXPLIZIT.hockey==="team"||WM_EXPLIZIT.hockey==="solo"))return WM_EXPLIZIT.hockey;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
    return f&&typeof f==="object"&&f.hockey==="solo"?"solo":"team";
  }
  const hsKl=(x,a,b)=>Math.max(a,Math.min(b,x));
  const hsSigm=(x)=>1/(1+Math.exp(-x));
  const hsLogit=(p)=>Math.log(p/(1-p));
  // Normalverteilt aus zwei rr()-Ziehungen (Box-Muller).
  function hsNormal(){ let u=0,v=0; while(u===0)u=rr(); while(v===0)v=rr(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
  // Kanaele eines Spielers aus seinen Attributen (inkl. Slot-/Form-Aufschlag), aufgerufen in bauSpieler.
  function hsSkillVon(attr){
    const R=HS_REGEL.rezept, o={};
    for(const k of ["TEMPO","PUSTE","GENAU","HAERTE","PARADE"])o[k]=mische({a:attr},R[k]);
    return o;
  }
  // WELT (Meter): Schusslinie x=0, Pucks bei x=-d auf y=0, Tor bei x=+7, Torwart bei x=+6, Baenke oben (y=-6,5).
  const HS_TOR_X=7, HS_TW_X=5.5, HS_BANK_Y=-6.5;
  function hsBankPlatz(u){
    const team=FSTEAM[u.side]||[], i=Math.max(0,team.indexOf(u));
    return u.side===0?{x:-13.4+i*1.9,y:HS_BANK_Y}:{x:-1.2+i*1.9,y:HS_BANK_Y};
  }
  function hsWeg(u){ let w=HS.wege.get(u); if(!w){ const b=hsBankPlatz(u); w=[{t:0,x:b.x,y:b.y}]; HS.wege.set(u,w); } return w; }
  // Vom letzten Wegpunkt aus: bis t0 stehen, dann nach (x,y), Ankunft t1 (Wegpunkte nur aufsteigend).
  function hsGehe(u,t0,t1,x,y){
    const w=hsWeg(u), l=w[w.length-1];
    const a=Math.max(t0,l.t);
    if(Math.hypot(l.x-x,l.y-y)<1e-6)return;
    if(a>l.t)w.push({t:a,x:l.x,y:l.y});
    w.push({t:Math.max(t1,a+0.05),x,y});
  }
  function hsPos(u,t){
    const w=HS.wege.get(u);
    if(!w)return {...hsBankPlatz(u),vx:0};
    if(t<=w[0].t)return {x:w[0].x,y:w[0].y,vx:0,vy:0};
    for(let i=1;i<w.length;i++){
      const a=w[i-1], b=w[i];
      if(t<=b.t){ const f=(t-a.t)/Math.max(1e-6,b.t-a.t), dt=Math.max(1e-6,b.t-a.t);
        return {x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f, vx:(b.x-a.x)/dt, vy:(b.y-a.y)/dt}; }
    }
    const l=w[w.length-1]; return {x:l.x,y:l.y,vx:0,vy:0};
  }
  // EIN FENSTER: der Schuetze `sch` gegen den Torwart `tw`, Start `start` (Sim-Zeit des Spiels). Schreibt Schuesse und Wege.
  function hsFenster(f,start){
    const R=HS_REGEL, sch=f.schuetze, tw=f.tw, sk=HS_SKILL.get(sch)||{TEMPO:50,PUSTE:50,GENAU:50,HAERTE:50};
    const GW={t:R.kanal.TEMPO/25,a:R.kanal.PUSTE/25,g:R.kanal.GENAU/25,h:R.kanal.HAERTE/25};
    const sek=R.fenster;
    const abfall=hsKl(R.pusteAbfall*Math.exp(-(sk.PUSTE-50)*R.pusteSteil*GW.a),0.03,0.85);
    const v0=R.tempoBasis*(1+(sk.TEMPO-50)*R.tempoSteil*GW.t);
    const lNah=hsLogit(R.pNah)+(sk.GENAU-50)*R.genauSteil*GW.g+(sk.HAERTE-50)*R.haerteSteil*GW.h;
    // Torwart: Erholung seit seinem letzten Schuss, dann je Schuss Puste.
    const twZ=tw?HS.twZustand.get(tw):null;
    if(tw&&twZ&&tw.pusteMax>0){ tw.puste=Math.min(tw.pusteMax,tw.puste+R.twErholung*Math.max(0,start-twZ.letzt)); }
    let zeit=0, pos=0, k=0, letzterAus=0;
    while(k<R.pucks){
      const d=R.ersterPuck+k*R.schritt;
      const v=Math.max(0.5,v0*(1-abfall*Math.min(1,zeit/sek)));
      const hin=Math.abs(d-pos)/v;
      // Regel wie NHL One-on-One: wer den Puck vor Ablauf aufgenommen hat, darf noch abschliessen.
      if(zeit+hin>sek)break;
      const lDir=lNah+R.direktBasis+(sk.HAERTE-50)*(R.direktHaerte-R.haerteSteil)*GW.h-(sk.GENAU-50)*(R.genauSteil-R.direktGenau)*GW.g-d*R.direktMalus;
      const ab=R.abzug*(1-R.abzugStreu+2*R.abzugStreu*rr());
      const zNah=hin+d/v+ab, zDir=hin+ab+R.direktZusatz;
      const direkt=d<=R.direktBis&&hsSigm(lDir)/zDir>hsSigm(lNah)/zNah;
      const tAuf=start+zeit+hin;
      hsGehe(sch,start+zeit,tAuf,-d,0);
      let tAbzug, ausX;
      if(direkt){ tAbzug=tAuf+R.direktZusatz; ausX=-d; zeit+=zDir; pos=d; }
      else { hsGehe(sch,tAuf,tAuf+d/v,0,0); tAbzug=tAuf+d/v; ausX=0; zeit+=zNah; pos=0; }
      const tLos=start+zeit;
      const z=hsNormal();
      const q=(direkt?lDir:lNah)+R.tempoSchuss*(v/R.tempoBasis-R.vRef)+z*R.streuung;
      const guete=tw?hsTorwartGuete(tw):R.twMitte;
      const p=hsSigm(q-(guete-R.twMitte)*R.twSteil);
      const tor=rr()<p;
      const xg=hsSigm(q);
      // Erwartung aus der Guete: um wie viel dieser Torwart die Torchance gegen einen mittleren senkt.
      const erw=xg-p;
      // Kein Tor und schlecht platziert (deutlich unter dem Mittel) = am Tor vorbei; sonst Parade. Nur Anzeige/Zaehler.
      const vorbei=!tor&&z<-0.8;
      const flug=(HS_TOR_X-ausX)/(R.puckTempo*(1+(sk.HAERTE-50)*0.006));
      const tAus=tLos+flug;
      HS.schuesse.push({fenster:f.nr,seite:sch.side,schuetze:sch,tw,puck:k,d,direkt,q:+q.toFixed(4),xg,p,erw,tor,vorbei,
        tAuf,tAbzug,tLos,tAus,ausX,zielY:tor?(z>0?-0.35:0.35)*0.9:(vorbei?(z>-1.4?-1.4:1.4):(z>0?-0.25:0.25)),
        twPuste:tw&&tw.pusteMax>0?tw.puste/tw.pusteMax:1});
      if(tw&&tw.pusteMax>0){ tw.puste=Math.max(0,tw.puste-R.twPusteKosten); if(tw.puste<tw.pusteMin)tw.pusteMin=tw.puste; }
      letzterAus=tAus;
      k++;
      if(zeit>=sek)break;
    }
    if(tw&&twZ)twZ.letzt=Math.max(start+sek,letzterAus);
    f.start=start; f.schussZahl=k; f.ende=Math.max(start+sek,letzterAus)+0.4;
    return f.ende;
  }
  // Die Torwart-Regel vom 22.11. (torwartGuete) mit dem PARADE-Teilwert des Shootouts (Budget-Rezept), s. HS_KONSTANTE.rezept.
  function hsTorwartGuete(tw){
    const sk=HS_SKILL.get(tw), R=HK_TW_REGEL;
    if(!sk||sk.PARADE==null)return torwartGuete(tw);
    let g=sk.PARADE;
    if(R.gueteEig>0){ const e=Math.max(20,Math.min(95,R.gueteMitte+((tw.eig||0)-R.eigMitte)*R.eigSteil)); g=(1-R.gueteEig)*g+R.gueteEig*e; }
    if(R.dauerMax>0&&tw.pusteMax>0)g-=R.dauerMax*(1-pusteAnteil(tw));
    return g;
  }
  // BESTER GEGEN BESTEN (29.12., lib/lineups/duell-paarung.ts): Reihe einer Seite nach dem Duell-Rang der Aufstellung; ohne Rang unveraendert.
  function duellReihe(team){
    const rang=(u)=>{ const e=place[u.n]; return e&&e.paar!=null?e.paar:null; };
    return team.some(u=>rang(u)!=null)?[...team].sort((a,b)=>(rang(a)??99)-(rang(b)??99)):team;
  }
  function hsBauen(){
    const R=HS_REGEL;
    bestimmeTorwaerter();
    // Ohne gesetzten Torwart-Slot (Rundlauf, Messung) waehlt bestimmeTorwaerter den besten PARADE-Wert des Feldspiels; im
    // Shootout zaehlt der Teilwert des Shootouts (s. hsTorwartGuete) -- derselbe Wert, der dann auch haelt.
    for(const team of FSTEAM){
      const tw=team.find(u=>u.torwart);
      if(!tw||(tw.slotGesetzt&&TORWART_SLOTS.has(tw.slotId)))continue;
      let best=tw;
      for(const u of team)if(((HS_SKILL.get(u)||{}).PARADE||0)>((HS_SKILL.get(best)||{}).PARADE||0))best=u;
      if(best!==tw){ tw.torwart=false; best.torwart=true; }
    }
    HS={wege:new Map(),schuesse:[],fenster:[],twZustand:new Map(),zahl:new Map(),zeiger:0,dauer:0,
      n:Math.max(FSTEAM[0].length,FSTEAM[1].length),wertung:hsWertungsModus(),tore:[0,0]};
    for(const team of FSTEAM)for(const u of team){
      if(u.torwart)HS.twZustand.set(u,{letzt:0});
      HS.zahl.set(u,{tore:0,schuesse:0,xg:0,direkt:0,fenster:0,twSchuesse:0,gegentore:0,xgGegen:0,erw:0,saves:0,vorbei:0});
    }
    const seiten=[0,1].map(s=>{
      const team=FSTEAM[s]||[];
      const tw=team.find(u=>u.torwart)||null;
      return {tw,schuetzen:duellReihe(team.filter(u=>!u.torwart))};
    });
    // Torwart des Gegners fuer Schuetze i: der feste Torwart; ohne ihn (2 je Seite) der Spieler mit dem Gegen-Index.
    const twFuer=(s,i)=>{
      const g=seiten[1-s]; if(g.tw)return g.tw;
      const L=g.schuetzen.length; if(!L)return null;
      const tw=g.schuetzen[(L-1-i+L)%L];
      if(!HS.twZustand.has(tw))HS.twZustand.set(tw,{letzt:0});
      return tw;
    };
    const durch=R.durchgaenge[HS.n]!=null?R.durchgaenge[HS.n]:(HS.n<=4?2:1);
    const maxS=Math.max(seiten[0].schuetzen.length,seiten[1].schuetzen.length);
    let nr=0;
    for(let d=0;d<durch;d++){
      const reihe=[...Array(maxS).keys()]; if(d%2===1)reihe.reverse();
      for(const i of reihe)for(const s of [0,1]){
        const sch=seiten[s].schuetzen[i]; if(!sch)continue;
        HS.fenster.push({nr:nr++,durchgang:d,seite:s,index:i,schuetze:sch,tw:twFuer(s,i),start:0,ende:0,schussZahl:0});
      }
    }
    // Zeitplan: vor jedem Fenster eine Pause (Ansage, Wechsel); in ihr laufen alle Beteiligten an ihren Platz (Schuetze an
    // die Linie, Torwart ins Tor, wer nicht dran ist zur Bank) -- jede Bewegung ist ein Weg, kein Sprung.
    let cursor=0;
    const alle=[...FSTEAM[0],...FSTEAM[1]];
    for(const u of alle)hsWeg(u);
    const platziere=(t0,t1,f)=>{
      for(const u of alle){
        const ziel=f&&u===f.schuetze?{x:0,y:0}:f&&u===f.tw?{x:HS_TW_X,y:0}:hsBankPlatz(u);
        hsGehe(u,t0,t1,ziel.x,ziel.y);
      }
    };
    HS.fenster.forEach((f,j)=>{
      const p=j===0?R.vorlauf:R.pause;
      f.ansage=cursor;
      platziere(cursor,cursor+p*0.9,f);
      cursor=hsFenster(f,cursor+p);
    });
    platziere(cursor,cursor+R.nachlauf*0.9,null);
    HS.dauer=cursor+R.nachlauf;
    // Puste der Torwaerter fuer die Anzeige zuruecksetzen: der Verlauf steht je Schuss in HS.schuesse (gezeigt = gebucht).
    for(const team of FSTEAM)for(const u of team)if(u.pusteMax>0)u.puste=u.pusteMax;
    fsPunkte=[0,0];
    for(const u of alle){ const p=hsPos(u,0); u.x=hsX(p.x); u.y=hsY(p.y); }
  }
  // Ereignisse bis zur Zeit t verbuchen (gezeigt = gebucht: Stand und Spielerwerte wachsen mit dem Abspielen).
  function hsVerbucheBis(t){
    while(HS.zeiger<HS.schuesse.length&&HS.schuesse[HS.zeiger].tAus<=t+1e-9){
      const e=HS.schuesse[HS.zeiger++];
      const a=HS.zahl.get(e.schuetze);
      if(a){ a.schuesse++; a.xg+=e.xg; if(e.tor)a.tore++; if(e.direkt)a.direkt++; }
      const b=e.tw?HS.zahl.get(e.tw):null;
      if(b){ b.twSchuesse++; b.xgGegen+=e.xg; b.erw+=e.erw; if(e.tor)b.gegentore++; else if(e.vorbei)b.vorbei++; else b.saves++; }
      if(e.tor){ fsPunkte[e.seite]++; HS.tore[e.seite]++; }
      if(!stumm){
        const n=e.schuetze.n;
        if(e.tor){ feed(e.seite,n+" trifft"+(e.direkt?" direkt vom Puck":"")+" — Tor!",true,undefined,"tor"); }
        else if(!e.vorbei&&e.tw)feedRoutine(1-e.seite,e.tw.n+" pariert gegen "+n+".");
      }
    }
  }
  // Der Spielerwert (Rohwert der Buchung; feldspielWert liest ihn). Konzept 3.5, Anker je Feldgroesse.
  function hsWertTeile(u){
    const R=HS_REGEL, a=R.torAnteil, z=HS&&HS.zahl.get(u);
    if(!z)return null;
    const feld=a*z.tore+(1-a)*z.xg;
    const verh=a*(z.xgGegen-z.gegentore)+(1-a)*z.erw;
    const ank=R.twAnker[HS.n]||R.twAnker[6];
    if(u.torwart)return {feld:0,verh,tw:true,wert:ank.basis+ank.c*verh,basis:ank.basis};
    const beides=z.twSchuesse>0;
    return {feld,verh,tw:false,wert:feld+(beides?ank.c*verh:0),basis:0};
  }
  function hsWert(u){ const t=hsWertTeile(u); return t?t.wert:0; }
  // Stand: Team-Score = Tore; Solo-Duelle = Schuetze i gegen Schuetze i nach Toren, Torwart gegen Torwart nach Gegentoren.
  function hsDuelle(){
    if(!HS)return [];
    const seite=(s)=>({tw:(FSTEAM[s]||[]).find(u=>u.torwart)||null,schuetzen:(FSTEAM[s]||[]).filter(u=>!u.torwart)});
    const A=seite(0), B=seite(1), aus=[];
    const n=Math.min(A.schuetzen.length,B.schuetzen.length);
    const fertigVon=(u)=>{ const fs=HS.fenster.filter(f=>f.schuetze===u); return fs.length>0&&fs.every(f=>fsT>=f.ende); };
    const begonnenVon=(u)=>HS.fenster.some(f=>f.schuetze===u&&fsT>=f.start);
    for(let i=0;i<n;i++){
      const a=A.schuetzen[i], b=B.schuetzen[i], za=HS.zahl.get(a), zb=HS.zahl.get(b);
      aus.push({art:"schuetze",i,a,b,stand:[za.tore,zb.tore],fertig:fertigVon(a)&&fertigVon(b),begonnen:begonnenVon(a)||begonnenVon(b),
        dran:HS.fenster.some(f=>(f.schuetze===a||f.schuetze===b)&&fsT>=f.ansage&&fsT<f.ende)});
    }
    if(A.tw&&B.tw){
      const za=HS.zahl.get(A.tw), zb=HS.zahl.get(B.tw);
      aus.push({art:"torwart",i:n,a:A.tw,b:B.tw,stand:[za.gegentore,zb.gegentore],paraden:[za.saves,zb.saves],
        fertig:done,begonnen:za.twSchuesse+zb.twSchuesse>0,dran:false});
    }
    return aus;
  }
  // Seitenstand des gewaehlten Masses (Kopf, Endstand UND Buchung: spieleFeldspiel `seiten`).
  function hsSeiten(){
    if(!HS)return [fsPunkte[0],fsPunkte[1]];
    if(HS.wertung!=="solo")return [HS.tore[0],HS.tore[1]];
    let pa=0,pb=0;
    for(const d of hsDuelle()){
      if(!done&&!d.fertig)continue;
      const [x,y]=d.stand;
      const r=d.art==="torwart"?(x<y?1:x>y?0:0.5):(x>y?1:x<y?0:0.5);
      pa+=r; pb+=1-r;
    }
    return [pa,pb];
  }
  function stepHockeyShootout(dt){
    if(done){ hsFigurenSetzen(); return; }
    fsT+=dt;
    hsVerbucheBis(fsT);
    hsFigurenSetzen();
    if(fsT>=HS.dauer){ hsVerbucheBis(Infinity); done=true; }
  }
  // Bildschirm aus Welt (Meter): Puck-Reihe in der Mitte des Bildes, Tor rechts; die Spielerkarten des HUD liegen am Rand.
  // Welt x -18,2 .. +10,2 m auf W*0,05 .. W*0,977 (Sichtpruefung in der App 29.11., Chris: „ganze Breite ausnutzen“): die Szene liegt unter
  // den Spielerkarten des Arena-HUD (die nur die obere Bildhaelfte decken), nicht daneben.
  const HS_PX=40.5, HS_K=1.2; // HS_K: Figuren-Vergroesserung in der Anzeige (Zeichnung, nicht Welt)
  const hsX=(x)=>W*0.05+(x+18.2)*HS_PX;
  const hsY=(y)=>H*0.68+y*25.5;
  // Figuren stellen: Position aus dem Weg, Blickrichtung und Animation (walk/angriff/treffer) aus dem Ablauf. Nur Anzeige.
  function hsFigurenSetzen(){
    if(!HS)return;
    const tt=fsT;
    for(const team of FSTEAM)for(const u of team){
      const p=hsPos(u,tt);
      u.x=hsX(p.x); u.y=hsY(p.y);
      const vx=p.vx*HS_PX, vy=p.vy*25.5;
      u.vx=Math.abs(vx)+Math.abs(vy)>=3?vx:(u.torwart||HS.fenster.some(f=>f.tw===u&&tt>=f.start-0.3&&tt<f.ende)?-0.5:(u.side===0?0.5:-0.5));
      u.vy=Math.abs(vx)+Math.abs(vy)>=3?vy:0;
      u.vizArt=null; u.vizArtProg=0;
    }
    // Schuss-Ausholen (angriff) und Parade (treffer) aus den Schuessen dieses Moments.
    for(const e of HS.schuesse){
      if(tt<e.tAbzug-0.1||tt>e.tAus+0.7)continue;
      const s=e.schuetze;
      if(tt>=e.tAbzug-0.1&&tt<=e.tLos+0.25){ s.vizArt="angriff"; s.vizArtProg=hsKl((tt-(e.tAbzug-0.1))/(e.tLos+0.25-(e.tAbzug-0.1)),0,1); s.vx=0.5; s.vy=0; }
      if(e.tw&&!e.tor&&!e.vorbei&&tt>=e.tAus&&tt<=e.tAus+0.6){ e.tw.vizArt="treffer"; e.tw.vizArtProg=hsKl((tt-e.tAus)/0.6,0,1); }
    }
  }
  // ===================================================================================
  // HOCKEY-SHOOTOUT -- ANZEIGE (29.11.). Reine Zeichnung aus HS (Wege, Schuesse, Zaehler), kein rr(), kein Schreiben in die
  // Wertung. Feste Halbfeld-Ansicht von der Seite: Tor rechts, Puck-Reihe nach links, beide Baenke oben; die Kamera faehrt nicht.
  // Requisiten (Huetchen, Torlicht, Bank, Kulisse „Shootout“) sind Canvas-Platzhalter auf der vorhandenen Eis-Kulisse -- die
  // PixelLab-Requisiten aus dem Konzept (Abschnitt 5) sind NICHT bestellt (Guthaben abgelaufen), s. Bau-Doku „fehlt“.
  // ===================================================================================
  const hsZahl=(x)=>{ const g=Math.floor(x+1e-9), h=x-g>0.25; return h?(g?String(g):"")+"½":String(g); };
  const hsKomma=(x,n)=>x.toFixed(n==null?1:n).replace(".",",");
  const HS_SCHRIFT_ZAHL="'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
  const HS_SCHRIFT_HAUS="'RaniraSeason',Georgia,'Times New Roman',serif";
  // Das Fenster, das zur Zeit t laeuft oder angesagt ist (zwischen Ansage und Ende), sonst das naechste bzw. letzte.
  function hsFensterJetzt(t){
    if(!HS||!HS.fenster.length)return null;
    for(const f of HS.fenster)if(t<f.ende)return f;
    return HS.fenster[HS.fenster.length-1];
  }
  function hsSchuesseVon(f){ return f?HS.schuesse.filter(e=>e.fenster===f.nr):[]; }
  // Puck-Zustand im Fenster f zur Zeit t: liegt / am Schlaeger / fliegt / im Netz / abgewehrt.
  function hsPuckZustand(f,e,t){
    if(!e||t<e.tAuf)return "liegt";
    if(t<e.tLos)return "schlaeger";
    if(t<e.tAus)return "fliegt";
    return e.tor?"netz":e.vorbei?"vorbei":"parade";
  }
  function hsPuckZeichnen(x,y,a,gross){
    ctx.save(); ctx.globalAlpha=a==null?1:a;
    ctx.fillStyle="#0b0d11"; ctx.beginPath(); ctx.ellipse(x,y,gross?6:5,gross?2.6:2.2,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.28)"; ctx.beginPath(); ctx.ellipse(x-1.2,y-0.8,2.2,0.8,0,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
  function hsHuetchen(x,y){
    ctx.save();
    ctx.fillStyle="#f2762e"; ctx.beginPath(); ctx.moveTo(x,y-11); ctx.lineTo(x+5,y); ctx.lineTo(x-5,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.85)"; ctx.fillRect(x-2.6,y-6.5,5.2,1.6);
    ctx.fillStyle="#c95a1d"; ctx.fillRect(x-6,y-0.6,12,2);
    ctx.restore();
  }
  function hsText(txt,x,y,o){
    const k=o||{};
    ctx.save();
    ctx.font=(k.gewicht||"700")+" "+(k.px||11)+"px "+(k.haus?HS_SCHRIFT_HAUS:HS_SCHRIFT_ZAHL);
    ctx.textAlign=k.ausrichtung||"center"; ctx.textBaseline=k.basis||"middle";
    if(k.box){
      const w=ctx.measureText(txt).width+(k.pad||8)*2, h=(k.px||11)+8;
      const bx=k.ausrichtung==="left"?x-(k.pad||8):k.ausrichtung==="right"?x-w+(k.pad||8):x-w/2;
      ctx.fillStyle=k.box; ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(bx,y-h/2,w,h,4); else ctx.rect(bx,y-h/2,w,h);
      ctx.fill();
      if(k.rand){ ctx.strokeStyle=k.rand; ctx.lineWidth=1.2; ctx.stroke(); }
    }
    ctx.fillStyle=k.farbe||"#fff"; ctx.fillText(txt,x,y);
    ctx.restore();
  }
  function zeichneHockeyShootout(){
    if(!HS)return;
    // <hash-aus> PENALTY ISO (23.12., 61-35): reine Anzeige auf der Feld-Iso-Buehne; die Zeichnung darunter ist der Rueckweg (?feldiso=0).
    const iso=feldIsoCfg(); if(iso){ if(!hockeyPublikumAn){ try{ tonLoopStart("hockey"); }catch(e){} hockeyPublikumAn=true; } feldIsoZeichnen(iso); hsiUeber(); return; }
    // </hash-aus>
    const tt=fsT, f=hsFensterJetzt(tt), R=HS_REGEL;
    // Boden: die vorhandene Eis-Kulisse (PixelLab, hockey/eis), sonst ein kalter Verlauf.
    if(!hockeyPublikumAn){ try{ tonLoopStart("hockey"); }catch(e){} hockeyPublikumAn=true; }
    if(!kulisseZeichnen()){
      const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#dfeaf3"); g.addColorStop(1,"#cfdde9");
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    }
    // Eisflaeche des Halbfelds (leicht aufgehellt), Bande oben angedeutet.
    ctx.save();
    ctx.fillStyle="rgba(236,244,250,.55)"; ctx.fillRect(hsX(-18.2),hsY(-9.4),hsX(10.2)-hsX(-18.2),hsY(3.4)-hsY(-9.4));
    ctx.strokeStyle="rgba(214,172,54,.75)"; ctx.lineWidth=2; ctx.strokeRect(hsX(-18.2),hsY(-9.4),hsX(10.2)-hsX(-18.2),hsY(3.4)-hsY(-9.4));
    ctx.restore();
    // Baenke (Platzhalter: Brett + Teamname).
    for(const s of [0,1]){
      const team=FSTEAM[s]||[]; if(!team.length)continue;
      const xs=team.map(u=>hsBankPlatz(u).x), x0=hsX(Math.min(...xs)-1.1), x1=hsX(Math.max(...xs)+1.1), y=hsY(HS_BANK_Y)+20*HS_K;
      ctx.save(); ctx.fillStyle="rgba(92,58,30,.85)"; ctx.fillRect(x0,y,x1-x0,6); ctx.restore();
      hsText((VEREIN[s]&&VEREIN[s].name?VEREIN[s].name:(s===0?"Heim":"Gast")).toUpperCase()+" · BANK",x0,hsY(HS_BANK_Y)+76,
        {ausrichtung:"left",px:9,farbe:s===0?css("--home"):css("--away"),gewicht:"800"});
    }
    // Schusslinie, Torraum, Tor.
    ctx.save();
    ctx.strokeStyle="rgba(38,86,182,.85)"; ctx.lineWidth=3; ctx.setLineDash([7,6]);
    ctx.beginPath(); ctx.moveTo(hsX(0),hsY(-2.6)); ctx.lineTo(hsX(0),hsY(2.9)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle="rgba(96,158,214,.32)";
    ctx.beginPath(); ctx.arc(hsX(HS_TOR_X),hsY(0),40,Math.PI/2,1.5*Math.PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(198,42,48,.8)"; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.moveTo(hsX(HS_TOR_X),hsY(-2.6)); ctx.lineTo(hsX(HS_TOR_X),hsY(2.9)); ctx.stroke();
    ctx.restore();
    hsText("SCHUSSLINIE",hsX(0)+6,hsY(-2.6)-2,{ausrichtung:"left",px:8.5,farbe:"rgba(38,86,182,.95)",gewicht:"800"});
    const torX=hsX(HS_TOR_X), torY=hsY(0);
    zeichneTor(torX,torY,false);
    // Torlicht (Platzhalter): an, solange ein Tor frisch ist.
    const letzteTore=HS.schuesse.filter(e=>e.tor&&tt>=e.tAus&&tt<e.tAus+1.6);
    ctx.save();
    ctx.strokeStyle="#6d7480"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(torX+TOR_TIEFE,torY-26); ctx.lineTo(torX+TOR_TIEFE,torY-44); ctx.stroke();
    ctx.fillStyle=letzteTore.length?"#ff3b30":"#5a1f1f"; ctx.beginPath(); ctx.arc(torX+TOR_TIEFE,torY-48,5.5,0,Math.PI*2); ctx.fill();
    if(letzteTore.length){ ctx.globalAlpha=0.35+0.3*Math.sin(tt*14); ctx.fillStyle="#ff6b5e"; ctx.beginPath(); ctx.arc(torX+TOR_TIEFE,torY-48,13,0,Math.PI*2); ctx.fill(); }
    ctx.restore();
    // Puck-Reihe des laufenden Fensters.
    const schuesse=hsSchuesseVon(f);
    const imFenster=f&&tt>=f.ansage-0.01;
    const naechster=f?(schuesse.find(e=>tt<e.tAuf)||null):null;
    for(let k=0;k<R.pucks;k++){
      const d=R.ersterPuck+k*R.schritt, x=hsX(-d), y=hsY(0);
      if(x<hsX(-17.9))break;
      hsHuetchen(x,y-8);
      const e=schuesse.find(s=>s.puck===k)||null;
      const ist=naechster?naechster.puck===k:(f&&tt>=f.start&&tt<f.start+R.fenster&&!e&&k===schuesse.length);
      if(imFenster&&hsPuckZustand(f,e,tt)==="liegt")hsPuckZeichnen(x,y+2);
      hsText((k+1)+" · "+hsKomma(d)+" m",x,y+18,{px:8.5,farbe:ist?"#fff":"rgba(30,40,54,.75)",box:ist?"#c0392b":null,pad:3,gewicht:"700"});
    }
    // Pucks am Schlaeger, im Flug, im Netz, abgewehrt.
    if(imFenster)for(const e of schuesse){
      const z=hsPuckZustand(f,e,tt);
      if(z==="schlaeger"){ const p=hsPos(e.schuetze,tt); hsPuckZeichnen(hsX(p.x)+11,hsY(p.y)+3); }
      else if(z==="fliegt"){
        const a=(tt-e.tLos)/Math.max(0.01,e.tAus-e.tLos);
        const x0=hsX(e.ausX)+11, y0=hsY(0)+3, x1=torX+(e.tor?6:(e.vorbei?2:-12)), y1=torY+e.zielY*20;
        hsPuckZeichnen(x0+(x1-x0)*a,y0+(y1-y0)*a-Math.sin(a*Math.PI)*6,1,true);
      } else if(z==="netz"&&tt<f.ende+0.2){ hsPuckZeichnen(torX+TOR_TIEFE*0.6,torY+e.zielY*20,0.9); }
      else if((z==="parade"||z==="vorbei")&&tt<e.tAus+0.8){
        const a=(tt-e.tAus)/0.8, w=z==="parade"?-1:1;
        hsPuckZeichnen(torX-8+w*a*26,torY+e.zielY*20+(e.zielY<0?-1:1)*a*34,1-a);
      }
    }
    // Figuren nach Tiefe.
    const alle=[...FSTEAM[0],...FSTEAM[1]].sort((a,b)=>a.y-b.y);
    for(const u of alle){
      const farbe=u.side===0?css("--home"):css("--away");
      const k=HS_K;
      ctx.save(); ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(u.x,u.y+20*k,13*k,4*k,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.globalAlpha=0.8; ctx.beginPath(); ctx.ellipse(u.x,u.y+20*k,15*k,5*k,0,0,Math.PI*2); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(u.x,u.y); ctx.scale(k,k); ctx.translate(-u.x,-u.y); zeichneSprite(ctx,u,u.x,u.y,true); ctx.restore();
      const imTor=f&&f.tw===u&&tt>=f.ansage+R.pause*0.6;
      const istSch=f&&f.schuetze===u;
      const amBank=Math.abs(u.y-hsY(HS_BANK_Y))<4, versatz=amBank&&((FSTEAM[u.side]||[]).indexOf(u)%2===1)?15:0; // Namensschilder der Bank gestaffelt
      hsText((u.torwart||imTor?"TW ":"")+u.n,u.x,u.y+34*k+versatz,{px:8.5,haus:true,gewicht:"400",farbe:"#fff",box:istSch||imTor?"rgba(17,24,35,.86)":"rgba(17,24,35,.62)",
        rand:istSch?farbe:null,pad:4});
    }
    // Uhr ueber dem Schuetzen (Restzeit, die letzten 5 s rot, danach „letzter Puck“).
    if(f&&tt>=f.start&&tt<f.ende){
      const s=f.schuetze, rest=f.start+R.fenster-tt;
      const txt=rest>0?hsKomma(Math.max(0,rest))+" s":"letzter Puck";
      hsText(txt,s.x,s.y-54*HS_K,{px:12,box:rest>5?"rgba(17,24,35,.86)":"#b3261e",farbe:"#fff",gewicht:"800",pad:5});
    }
    // Ruf am Tor: Tor! / Parade / vorbei.
    const ruf=HS.schuesse.filter(e=>tt>=e.tAus&&tt<e.tAus+1.1).slice(-1)[0];
    if(ruf){
      const txt=ruf.tor?"TOR!":ruf.vorbei?"vorbei":"Parade";
      hsText(txt,torX-34,torY-96,{px:ruf.tor?20:15,haus:true,gewicht:"400",farbe:ruf.tor?"#ffd76b":"#fff",box:ruf.tor?"rgba(160,22,22,.92)":"rgba(17,24,35,.85)",pad:8});
    }
    hsZeichneHud(f,tt);
    hsZeichneAblauf(f,tt);
    hsZeichneAnsage(f,tt);
    hsZeichneRegeln();
  }
  // HUD IN DER LEINWAND (unten, Stil des Arena-HUD): Uhr je Schuetze als Ring, Treffer-Zaehler, Schussreihe, Torwart-Quote.
  // Der Stand (Team-Score / Solo-Duelle), die Duell-Leiste und die Spielerkarten zeigt das Arena-HUD des Hosts darueber
  // (ArenaHudErlebnis, Lesesonde hudErlebnis); die Motor-Seite zeigt den Stand in der Kopfzeile (#score).
  function hsZeichneHud(f,tt){
    if(!f)return;
    const R=HS_REGEL, y0=H-66, h=58, x0=W*0.215, x1=W*0.785;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.88)";
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x0,y0,x1-x0,h,7); ctx.fill(); } else ctx.fillRect(x0,y0,x1-x0,h);
    ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1; ctx.stroke();
    ctx.restore();
    const farbe=f.seite===0?css("--home"):css("--away");
    // Uhr-Ring
    const lauft=tt>=f.start, rest=lauft?Math.max(0,f.start+R.fenster-tt):R.fenster, cx=x0+32, cy=y0+h/2;
    ctx.save();
    ctx.strokeStyle="rgba(255,255,255,.14)"; ctx.lineWidth=5; ctx.beginPath(); ctx.arc(cx,cy,22,0,Math.PI*2); ctx.stroke();
    ctx.strokeStyle=rest>5?farbe:"#e2685f"; ctx.beginPath(); ctx.arc(cx,cy,22,-Math.PI/2,-Math.PI/2+Math.PI*2*(rest/R.fenster)); ctx.stroke();
    ctx.restore();
    hsText(hsKomma(rest),cx,cy-2,{px:15,gewicht:"800",farbe:"#fff"});
    hsText("SEK",cx,cy+11,{px:7,farbe:"#9aa6b5"});
    // Schuetze + Zaehler
    const z=HS.zahl.get(f.schuetze)||{}, nSch=HS.fenster.filter(x=>x.seite===f.seite).length;
    const nr=HS.fenster.filter(x=>x.seite===f.seite&&x.nr<=f.nr).length;
    hsText("SCHÜTZE "+nr+" VON "+nSch+(f.durchgang?" · 2. DURCHGANG":""),x0+62,y0+11,{ausrichtung:"left",px:8,farbe:farbe,gewicht:"800"});
    hsText(f.schuetze.n,x0+62,y0+26,{ausrichtung:"left",px:13,haus:true,gewicht:"400"});
    const imF=hsSchuesseVon(f).filter(e=>tt>=e.tAus);
    const fT=imF.filter(e=>e.tor).length, fXg=imF.reduce((a,e)=>a+e.xg,0);
    hsText("Fenster: "+fT+" Tore · "+imF.length+" Schüsse · xG "+hsKomma(fXg)+"   Spiel: "+(z.tore||0)+" Tore · xG "+hsKomma(z.xg||0),x0+62,y0+44,{ausrichtung:"left",px:9.5,farbe:"#c3ccd8",gewicht:"600"});
    // Schussreihe: je Puck ein Feld (Entfernung, Ergebnis, Qualitaetsbalken, DIREKT).
    const sx0=x0+250, fw=24;
    hsText("SCHUSSREIHE",sx0,y0+9,{ausrichtung:"left",px:7.5,farbe:"#9aa6b5",gewicht:"800"});
    const ss=hsSchuesseVon(f);
    for(let k=0;k<10;k++){
      const x=sx0+k*(fw+3), e=ss.find(s=>s.puck===k)||null, fertig=e&&tt>=e.tAus;
      ctx.save(); ctx.fillStyle=fertig?(e.tor?"rgba(46,160,67,.35)":"rgba(255,255,255,.06)"):"rgba(255,255,255,.04)";
      ctx.fillRect(x,y0+15,fw,36); ctx.restore();
      hsText(hsKomma(R.ersterPuck+k*R.schritt,0)+"m",x+fw/2,y0+21,{px:7,farbe:"#7f8a99"});
      if(fertig){
        hsText(e.tor?"TOR":e.vorbei?"×":"P",x+fw/2,y0+33,{px:e.tor?9:10,gewicht:"800",farbe:e.tor?"#7ee08a":"#d5dbe4"});
        ctx.save(); ctx.fillStyle="#5fb3ff"; ctx.fillRect(x+2,y0+44,(fw-4)*Math.min(1,e.xg/0.7),3); ctx.restore();
        if(e.direkt)hsText("D",x+fw-4,y0+20,{px:6.5,farbe:"#f2c94c",gewicht:"800"});
      } else if(e&&tt>=e.tAuf)hsText("…",x+fw/2,y0+33,{px:10,farbe:"#fff"});
    }
    // Torwart-Quote
    const tw=f.tw, tz=tw?HS.zahl.get(tw):null;
    if(tw&&tz){
      const tx=x1-150, aufs=tz.saves+tz.gegentore;
      hsText("TORWART",tx,y0+11,{ausrichtung:"left",px:8,farbe:f.seite===0?css("--away"):css("--home"),gewicht:"800"});
      hsText(tw.n,tx,y0+26,{ausrichtung:"left",px:12,haus:true,gewicht:"400"});
      hsText((aufs?Math.round(tz.saves/aufs*100):0)+" %",tx,y0+44,{ausrichtung:"left",px:15,gewicht:"800",farbe:"#5fb3ff"});
      hsText(tz.saves+" Paraden · "+tz.gegentore+" Gegentore",tx+44,y0+45,{ausrichtung:"left",px:8.5,farbe:"#c3ccd8"});
      const letzter=HS.schuesse.filter(e=>e.tw===tw&&tt>=e.tLos).slice(-1)[0];
      const pa=letzter?letzter.twPuste:1;
      ctx.save(); ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(tx,y0+53,120,2.5); ctx.fillStyle="#5fb3ff"; ctx.fillRect(tx,y0+53,120*pa,2.5); ctx.restore();
    }
  }
  // ABLAUF-LEISTE, ANSAGE-TAFEL, REGEL-BLATT (06.12., Mockup hockey-shootout-29-11.html: „Ablauf“, Ansage, „Regeln [R]“).
  // Reine Anzeige aus HS (Fenster, Schuesse, Dauer, Regel-Konstanten): kein rr(), kein Schreiben an Spielern oder in die Wertung.
  // Gezeigt = gebucht: die Tore je Fenster zaehlen nur Schuesse mit tAus <= t, genau wie hsVerbucheBis; Zeit = fsT / HS.dauer.
  // Zustand der Anzeige (Regel-Blatt offen, Klickflaeche der Marke) liegt in modulweiten Variablen, nicht am Spieler.
  let HS_REGELN_AN=false, HS_REGELN_CHIP=null, HS_TASTE_AN=false;
  const hsMinSek=(s)=>{ const n=Math.max(0,Math.floor(s+1e-9)); return Math.floor(n/60)+":"+String(n%60).padStart(2,"0"); };
  function hsRegelnUmschalten(){ HS_REGELN_AN=!HS_REGELN_AN; }
  // Taste R und Klick auf die Marke „REGELN“ (einmal angemeldet, nur solange diese Instanz lebt und ein Shootout laeuft).
  function hsBedienungAnmelden(){
    if(HS_TASTE_AN||typeof document==="undefined"||!document.addEventListener)return;
    HS_TASTE_AN=true;
    const taste=(ev)=>{
      if(instanzGestoppt||cv.isConnected===false){ try{ document.removeEventListener("keydown",taste); }catch(e){} HS_TASTE_AN=false; return; }
      if(!HS||ev.ctrlKey||ev.metaKey||ev.altKey||!cv.offsetParent)return;
      const z=ev.target, tag=z&&z.tagName;
      if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(z&&z.isContentEditable))return;
      // 07.12. (Sichtpruefung Fund 6): Die Taste R gehoert im Shootout dem Regel-Blatt. Wer sie verbraucht, meldet das per
      // preventDefault und die Marke ev.arenaVerbraucht (auch bei gehaltener Taste); die App-Huelle (FoundationShell,
      // Zurueck-Navigation) prueft die Marke und schaltet ihren Rahmen dann nicht zugleich um. Escape schliesst zuerst das Blatt, erst danach verlaesst die Huelle die Arena.
      if(ev.key==="r"||ev.key==="R"){ ev.preventDefault(); ev.arenaVerbraucht=true; if(!ev.repeat)hsRegelnUmschalten(); }
      else if(ev.key==="Escape"&&HS_REGELN_AN){ ev.preventDefault(); ev.arenaVerbraucht=true; if(!ev.repeat)HS_REGELN_AN=false; }
    };
    document.addEventListener("keydown",taste);
    const klick=(ev)=>{
      if(!HS||!HS_REGELN_CHIP)return;
      const r=cv.getBoundingClientRect(); if(!r.width)return;
      const x=(ev.clientX-r.left)*cv.width/r.width, y=(ev.clientY-r.top)*cv.height/r.height, c=HS_REGELN_CHIP;
      if(x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h)hsRegelnUmschalten();
    };
    cv.addEventListener("click",klick);
  }
  // Ablauf: je Fenster ein Feld in der Farbe des Schuetzen-Teams, gebuchte Fenster zeigen ihre Tore, das laufende ist umrandet.
  function hsZeichneAblauf(f,tt){
    if(!f||!HS.fenster.length)return;
    hsBedienungAnmelden();
    const n=HS.fenster.length, cw=Math.max(11,Math.min(18,Math.floor(300/n)-2)), gap=2, x1=W*0.785, y=H-66-24, h=17;
    const breite=n*(cw+gap)-gap, xs=x1-breite;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.88)";
    const rx=xs-232, rw=x1-rx+8;
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(rx,y-5,rw,h+10,5); ctx.fill(); } else ctx.fillRect(rx,y-5,rw,h+10);
    ctx.restore();
    hsText("ABLAUF · ABWECHSELND",rx+8,y+h/2,{ausrichtung:"left",px:7.5,farbe:"#9aa6b5",gewicht:"800"});
    for(let i=0;i<n;i++){
      const g=HS.fenster[i], x=xs+i*(cw+gap), fertig=tt>=g.ende, aktiv=!fertig&&tt>=g.ansage&&g===f;
      const farbe=g.seite===0?css("--home"):css("--away");
      ctx.save();
      ctx.globalAlpha=fertig||aktiv?1:0.38; ctx.fillStyle=farbe; ctx.fillRect(x,y,cw,h);
      if(fertig){ ctx.globalAlpha=0.55; ctx.fillStyle="#0d1118"; ctx.fillRect(x,y,cw,h); }
      ctx.restore();
      if(aktiv){ ctx.save(); ctx.strokeStyle="#fff"; ctx.lineWidth=1.6; ctx.strokeRect(x-1,y-1,cw+2,h+2); ctx.restore(); }
      const tore=HS.schuesse.filter(e=>e.fenster===g.nr&&e.tor&&tt>=e.tAus).length;
      if(fertig||aktiv)hsText(fertig?String(tore):"…",x+cw/2,y+h/2+0.5,{px:9.5,gewicht:"800",farbe:"#fff"});
    }
    hsText(hsMinSek(tt)+" / "+hsMinSek(HS.dauer),xs-10,y+h/2,{ausrichtung:"right",px:10,farbe:"#e8edf3",gewicht:"800"});
    // Marke „REGELN [R]“ (klickbar, Taste R) links neben der Leiste.
    const cx=rx-64, cb=60;
    ctx.save();
    ctx.fillStyle=HS_REGELN_AN?"rgba(95,179,255,.9)":"rgba(13,17,24,.88)"; ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=1;
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(cx,y-5,cb,h+10,5); ctx.fill(); ctx.stroke(); } else ctx.fillRect(cx,y-5,cb,h+10);
    ctx.restore();
    hsText("REGELN  R",cx+cb/2,y+h/2,{px:8.5,gewicht:"800",farbe:HS_REGELN_AN?"#0d1118":"#e8edf3"});
    HS_REGELN_CHIP={x:cx,y:y-5,w:cb,h:h+10};
  }
  // Ansage-Tafel: von der Ansage bis zum Start des Fensters (Schuetze k von n, Dauer, Gegner im Tor, Countdown).
  function hsZeichneAnsage(f,tt){
    if(!f||tt<f.ansage||tt>=f.start)return;
    const R=HS_REGEL, nSch=HS.fenster.filter(x=>x.seite===f.seite).length, nr=HS.fenster.filter(x=>x.seite===f.seite&&x.nr<=f.nr).length;
    const farbe=f.seite===0?css("--home"):css("--away"), w=316, h=54, x=hsX(-9)-w/2, y=hsY(0)-79;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.92)";
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x,y,w,h,7); ctx.fill(); } else ctx.fillRect(x,y,w,h);
    ctx.fillStyle=farbe; ctx.fillRect(x,y+5,3,h-10);
    ctx.restore();
    hsText("FENSTER "+(f.nr+1)+" VON "+HS.fenster.length+" · SCHÜTZE "+nr+" VON "+nSch+(f.durchgang?" · 2. DURCHGANG":""),x+14,y+11,{ausrichtung:"left",px:8,farbe:farbe,gewicht:"800"});
    hsText(f.schuetze.n,x+14,y+28,{ausrichtung:"left",px:14,haus:true,gewicht:"400"});
    hsText(R.fenster+" Sekunden"+(f.tw?" gegen Torwart "+f.tw.n:""),x+14,y+43,{ausrichtung:"left",px:9,farbe:"#c3ccd8",gewicht:"600"});
    hsText(hsKomma(Math.max(0,f.start-tt)),x+w-14,y+22,{ausrichtung:"right",px:22,gewicht:"800",farbe:"#fff"});
    hsText("START IN S",x+w-14,y+41,{ausrichtung:"right",px:7,farbe:"#9aa6b5",gewicht:"800"});
  }
  // Regel-Blatt (Taste R oder Marke): die Zahlen kommen aus HS_REGEL, der Wertungstext aus dem gebuchten Modus.
  function hsZeichneRegeln(){
    if(!HS_REGELN_AN)return;
    const R=HS_REGEL, solo=HS.wertung==="solo", durch=R.durchgaenge[HS.n]!=null?R.durchgaenge[HS.n]:(HS.n<=4?2:1);
    const zeilen=[
      "Je Team ein Torwart"+(HS.n<=2?" (bei 2 je Seite steht jeder einmal im Tor)":"")+", alle anderen schießen, abwechselnd Heim und Gast.",
      R.fenster+" Sekunden je Schütze. Die Pucks liegen ab "+hsKomma(R.ersterPuck)+" m hinter der Schusslinie, jeder weitere "+hsKomma(R.schritt)+" m weiter weg ("+R.pucks+" Pucks).",
      "Wer den Puck vor Ablauf aufgenommen hat, darf noch schießen.",
      "Platzierter Schuss (zurück zur Linie) oder Direktschuss vom Puck weg (nur bis "+R.direktBis+" m hinter der Linie); die Figur nimmt den besseren Weg.",
      durch>1?"Zwei Durchgänge, der zweite in umgekehrter Reihenfolge.":"Ein Durchgang.",
      solo?"Wertung: Duelle. Schütze gegen Schütze nach Toren, Torwart gegen Torwart nach Gegentoren; je Duell 1, ½ oder 0.":"Wertung: Team-Score. Alle Tore zählen zusammen, jeder Puck im Tor ist ein Tor wert, Gleichstand ist Remis."
    ];
    const w=520, x=W/2-w/2, y=78;
    // Umbruch auf die Blattbreite (vor dem Zeichnen, die Hoehe haengt an der Zeilenzahl).
    ctx.save(); ctx.font="600 10.5px "+HS_SCHRIFT_ZAHL;
    const bloecke=zeilen.map(z=>{ const ys=[]; let zl=""; for(const wd of z.split(" ")){ const t=zl?zl+" "+wd:wd; if(ctx.measureText(t).width>w-32&&zl){ ys.push(zl); zl=wd; } else zl=t; } ys.push(zl); return ys; });
    ctx.restore();
    const h=34+bloecke.reduce((a,ys)=>a+ys.length*14.5+4,0)+22;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.95)"; ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.lineWidth=1.2;
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x,y,w,h,8); ctx.fill(); ctx.stroke(); } else ctx.fillRect(x,y,w,h);
    ctx.restore();
    hsText("SHOOTOUT · REGELN",x+16,y+16,{ausrichtung:"left",px:10,farbe:"#5fb3ff",gewicht:"800"});
    let yy=y+38;
    for(const ys of bloecke){ for(const t of ys){ hsText(t,x+16,yy,{ausrichtung:"left",px:10.5,farbe:"#dfe6ee",gewicht:"600"}); yy+=14.5; } yy+=4; }
    hsText("Schließen mit R oder Esc",x+w-16,y+h-12,{ausrichtung:"right",px:8,farbe:"#9aa6b5",gewicht:"700"});
  }
  // Kopfzeile der Motor-Seite (#score/#clock/#phase) und Endstand. Gezeigt = gebucht: der Stand ist hsSeiten().
  function hsUpdateHud(){
    const f=hsFensterJetzt(fsT), R=HS_REGEL;
    const clock=document.getElementById("clock");
    if(clock){
      const lauf=f&&fsT>=f.start&&fsT<f.ende;
      clock.textContent=done?"Shootout · Ende":f?("Fenster "+(f.nr+1)+" von "+HS.fenster.length+(lauf?" · "+hsKomma(Math.max(0,f.start+R.fenster-fsT))+" s":" · Ansage")):"Shootout";
    }
    const ph=document.getElementById("phase"); if(ph)ph.textContent=done?"beendet":(running?"läuft":"bereit");
    // <hash-aus> PENALTY (23.12.): ein angehaltenes Schiessen ist nicht "bereit"; oben steht dann weiter "läuft". Reine Anzeige.
    if(ph&&!done&&!running&&fsT>0)ph.textContent="läuft";
    // </hash-aus>
    if(done){ const pl=document.getElementById("play"); if(pl)pl.textContent="Vorbei"; }
    const st=fsStand();
    const sc=document.getElementById("score");
    if(sc)sc.textContent=st.text+(HS.wertung==="solo"?" (Tore "+HS.tore[0]+" : "+HS.tore[1]+")":"");
    const m=Math.max(1,st.a,st.b);
    const tl=document.getElementById("thpL"), tr=document.getElementById("thpR");
    if(tl)tl.style.width=(st.a/m*100)+"%"; if(tr)tr.style.width=(st.b/m*100)+"%";
    const sd=document.querySelector(".hpbars .sd");
    if(sd)sd.textContent="Hockey · Shootout · "+WM_TEXT[HS.wertung];
    const kls=document.getElementById("klsuffix"); if(kls)kls.textContent=HS.wertung==="solo"?"Duelle":"Tore";
    // „N im Kampf“ unter den Teamnamen passt nicht (wie im Feldspiel, s. updateHudFeldspiel).
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      e.innerHTML=e.dataset.origHtml
        .replace(/\s*·\s*<span id="alive[LR]">\d+<\/span>\s*im Kampf/,"")
        .replace(/<span id="alive[LR]">\d+<\/span>\s*im Kampf\s*·\s*/,"");});
    try{ renderWertungTabelle(); }catch(e){}
    try{ renderKader(); }catch(e){}
    try{ aktualisiereBbug(); }catch(e){}
    if(done&&!fsEndeGemeldet){
      fsEndeGemeldet=true;
      endstandVormerken(renderEndstandFeldspiel,fsSieger());
    }
    endstandNachlaufPruefen();
  }

  // ===================================================================================
  // SONDEN HOCKEY (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenHockey()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenHockey(){ return {
    // <hash-aus> HOCKEY ISO (22.12.): Lesesonde der Iso-Buehne (61-32)
    ...sondenHockeyIso(),
    // </hash-aus>
    // Reine Daten-Sonde fuer den HOCKEY-SCHUSSABLAUF (s. HOCKEY_SCHUSS/hockeySchussPhase
    // oben, Zeile ~3588): kein Gameplay, kein Rendering — nur der Zustandsrechner selbst,
    // damit sich der Ablauf ohne UI und ohne Hockey-Live-Motor pruefen laesst (naechster
    // Schritt: der Schlaeger-Zeichenagent). Selbes Prinzip wie renderProbe/figurProbe
    // direkt darunter, nur ohne Canvas — es gibt ja noch nichts zu zeichnen. Unter dem
    // eigenen Funktionsnamen (statt einem "...Probe"-Alias), damit der Aufruf von aussen
    // 1:1 der Funktionssignatur im Auftrag entspricht: window.__arena.hockeySchussPhase(t,art).
    hockeySchussPhase,
    // Debug-Zugriff auf zeichneHockeyschlaeger (02.09.) — noch NICHT verdrahtet (s.
    // Kommentar an der Funktion), deshalb ohne eigenen Sprite: reicht die Zeichenfunktion
    // roh nach draussen, damit ein zweiter Agent (Playwright, ohne UI) sie ohne Squad-/
    // Kampfaufbau aufrufen kann, um Handpositionen daran zu pruefen — dasselbe Prinzip wie
    // renderProbe/figurProbe daneben, nur fuer ein einzelnes Requisit statt eine ganze Figur.
    // groesse (optional, Default 96): auf 64 gesetzt deckt sich der Leinwand-Nullpunkt mit
    // dem von renderProbe (das ebenfalls eine 64x64-Leinwand zeichnet) — so lassen sich
    // beide PNGs deckungsgleich uebereinanderlegen, ohne Versatz auszurechnen.
    hockeyschlaegerProbe:(x,y,s,richtung,phase,groesse)=>{
      const c=document.createElement("canvas"); c.width=groesse||96; c.height=groesse||96;
      const cctx=c.getContext("2d"); cctx.imageSmoothingEnabled=false;
      const punkte=zeichneHockeyschlaeger(cctx,x??48,y??70,s??1,richtung??2,phase??"halten");
      return {dataUrl:c.toDataURL(), punkte};
    },
    // H5 — MESSHEBEL, exakt dasselbe Muster wie mutatorRegel() darueber: `hockeyTorGewicht(r)`
    // stellt das punkte/xg-Verhaeltnis in feldspielWert("hockey") fuer eine Messung um
    // ({punkte,xg}) und liefert das vorherige zurueck; `hockeyTorGewicht(null)` setzt auf die
    // Spielkonstante zurueck. Im Spielbetrieb ruft das niemand.
    hockeyTorGewicht:(r)=>{
      const vorher={...HK_TOR_GEWICHT};
      HK_TOR_GEWICHT=r&&Number.isFinite(r.punkte)&&Number.isFinite(r.xg)
        ?{punkte:r.punkte,xg:r.xg}:{...HK_TOR_GEWICHT_KONSTANTE};
      return vorher;
    },
    hockeyTorGewichtKonstante:()=>({...HK_TOR_GEWICHT_KONSTANTE}),
    // H2 — MESSHEBEL, dasselbe Muster: `hockeyTorwartFormel("gsax"|"gsaa"|null)` stellt
    // die Torwart-Wertformel fuer eine Messung um und liefert die vorherige zurueck;
    // `null` setzt auf die Spielkonstante ("gsaa") zurueck. Im Spielbetrieb ruft das niemand.
    hockeyTorwartFormel:(f)=>{
      const vorher=HK_TORWART_FORMEL;
      HK_TORWART_FORMEL=(f==="gsax"||f==="gsaa")?f:HK_TORWART_FORMEL_KONSTANTE;
      return vorher;
    },
    // TORWART-REGEL (22.11.) -- MESSHEBEL, dasselbe Muster: `hockeyTorwart(obj|"alt"|null)` stellt die Torwart-Regel
    // fuer Messung/Rueckweg um und liefert die vorherige zurueck; "alt" = an:false, null = Spielkonstante.
    hockeyTorwart:(r)=>{
      const vorher={...HK_TW_REGEL};
      HK_TW_EXPLIZIT=r!=null;
      if(r==="alt")HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE,an:false};
      else if(r&&typeof r==="object")HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE,...r};
      else HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE};
      return vorher;
    },
    // HOCKEY: GEZEIGT = GEBUCHT AM TOR (28.11.). hockeyPuckBild("alt") schaltet die alte Schuss-Anzeige (Tormitte, Sprung)
    // fuer Vorher-Messungen ein, "neu"/null die neue. hockeyTorSonde(saat) spielt ein Hockeyspiel wie spiele() und zaehlt
    // je Seite, wie oft der GEZEIGTE Puck die gegnerische Torlinie zwischen den Pfosten von vorn ueberquert hat, neben
    // den gebuchten Toren; dazu, wie oft ein neu freier Puck mehr als 40 px auf einmal sprang. Ohne Argument: nur lesen.
    hockeyPuckBild:(f)=>{ if(f!==undefined)hkSchussBildAn=f!=="alt"; return hkSchussBildAn?"neu":"alt"; },
    hockeyTorSonde:(saat)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        // `imNetz[s]`: wie oft der GEZEIGTE Puck im Tor liegt, das Seite s angreift (zwischen den Pfosten, hinter der
        // Linie, vor der Rueckwand) -- zusammenhaengende Ticks zaehlen einmal. Soll: genau die gebuchten Tore.
        const imNetz=[0,0], spruenge={anzahl:0,max:0};
        const drin=[false,false], gemessen=new WeakSet();
        let vorher=null, freiVorher=null, t=0;
        const budget=(spieldauerVon("hockey")||240)+60;
        while(!done&&t<budget){
          stepFeldspiel(1/60); t+=1/60;
          const b=fsBall&&fsBall.sichtbar?{x:fsBall.x,y:fsBall.y}:null;
          for(const seite of [0,1]){
            const tx=korbXVon(seite), rein=tx>MID?-1:1;
            const tiefe=b?(tx-b.x)*rein:-1;
            const jetzt=!!b&&Math.abs(b.y-H/2)<TOR_HALBHOEHE&&tiefe>0.5&&tiefe<TOR_TIEFE;
            if(jetzt&&!drin[seite])imNetz[seite]++;
            drin[seite]=jetzt;
          }
          // Sprung: der erste Tick, in dem ein neu freier Puck GEZEICHNET wird (einen Tick nach dem Aufloesen), gegen
          // den Tick davor. Nur fuer Pucks ohne Bully (ein Bully setzt Spieler und Puck bewusst neu).
          const fr=fsLive&&fsLive.ball.frei;
          if(fr&&fr===freiVorher&&!gemessen.has(fr)&&vorher&&b){
            gemessen.add(fr);
            const d=Math.hypot(b.x-vorher.x,b.y-vorher.y);
            if(d>40)spruenge.anzahl++;
            spruenge.max=Math.max(spruenge.max,Math.round(d));
          }
          freiVorher=fr||null;
          vorher=b;
        }
        return {imNetz,gebucht:[fsPunkte[0],fsPunkte[1]],spruenge,feld:[FSTEAM[0].length,FSTEAM[1].length]};
      } finally { M.zurueck(g); }
    },
    // HOCKEY DEFENSIVE WALL (Prototyp 28.11.): hockeyWall(true) schaltet das Hinten-Bleiben ein, false/null aus (Standard).
    hockeyWall:(an)=>{ if(an!==undefined)HK_WALL_AN=!!an; return HK_WALL_AN; },
    // HOCKEY-ROLLEN (28.11.) -- MESSHEBEL, Muster `basketballRegel`: `hockeyRollen("alt"|"rollen"|obj|null)`. "alt" = Rueckweg
    // (Torwart-Regel vom 22.11. ohne Rollen), Objekt = Rezept-Ueberschreibung (flach, `koerper`/`passRolle` werden gemischt),
    // null = Spielkonstante bzw. Kader-Umschlag. Liefert den vorherigen Stand zurueck.
    hockeyRollen:(r)=>{
      const vorher={...hkRollenKopie(HK_ROLLEN),explizit:HK_ROLLEN_EXPLIZIT};
      HK_ROLLEN_EXPLIZIT=r!=null;
      const basis=hkRollenKopie(HK_ROLLEN_KONSTANTE);
      if(r==="alt"||r==="neu"||r==="aus")HK_ROLLEN={...basis,an:false};
      else if(r&&typeof r==="object")HK_ROLLEN={...basis,...r,koerper:{...basis.koerper,...(r.koerper||{})},passRolle:{...basis.passRolle,...(r.passRolle||{})},twBasisJe:{...basis.twBasisJe,...(r.twBasisJe||{})},rezept:{...basis.rezept,...(r.rezept||{})},dJe:{...basis.dJe,...(r.dJe||{})}};
      else HK_ROLLEN=basis;
      return vorher;
    },
    hockeyRollenKonstante:()=>JSON.parse(JSON.stringify(HK_ROLLEN_KONSTANTE)),
    // HOCKEY-SHOOTOUT (29.11.) -- MESSHEBEL, Muster `hockeyRollen`: `hockeyModus("shootout"|"feld"|obj|null)`. "shootout" = der
    // Shootout fuer jedes Hockeyspiel, "feld" = das Feldspiel, Objekt = Shootout mit Konstanten-Ueberschreibung (flach; `rezept`,
    // `kanal`, `twAnker`, `durchgaenge` werden gemischt; `wertung:"team"|"solo"` waehlt den Wertungsmodus), null = Kader-Umschlag.
    // Liefert den vorherigen Stand zurueck. Baut neu auf, wenn Hockey gerade gezeigt wird (Sichtpruefung).
    hockeyModus:(m)=>{
      const vorher={explizit:HS_EXPLIZIT,wertung:HS_WM_EXPLIZIT,regel:hsKopie(HS_REGEL)};
      const basis=hsKopie(HS_KONSTANTE);
      HS_WM_EXPLIZIT=null;
      if(m==null){ HS_EXPLIZIT=null; HS_REGEL=basis; if(HS_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.hockey.jeSeite=HS_JE_SEITE_VORHER; HS_JE_SEITE_VORHER=null; } }
      else if(m==="feld"||m==="spiel"||m==="aus"){ HS_EXPLIZIT="feld"; HS_REGEL=basis; }
      else if(m==="shootout"){ HS_EXPLIZIT="shootout"; HS_REGEL=basis; }
      else if(typeof m==="object"){
        HS_EXPLIZIT="shootout";
        const o=hsKopie(m); const w=o.wertung; delete o.wertung;
        // `jeSeite` (nur Sichtpruefung der Motor-Seite): Kadergroesse der Anzeige; null setzt sie zurueck.
        if(o.jeSeite){ if(HS_JE_SEITE_VORHER==null)HS_JE_SEITE_VORHER=FELDSPIEL_ART.hockey.jeSeite; FELDSPIEL_ART.hockey.jeSeite=o.jeSeite; } delete o.jeSeite;
        HS_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},
          twAnker:{...basis.twAnker,...(o.twAnker||{})},durchgaenge:{...basis.durchgaenge,...(o.durchgaenge||{})}};
        if(w==="team"||w==="solo")HS_WM_EXPLIZIT=w;
      }
      if(disc==="hockey"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    hockeyModusKonstante:()=>hsKopie(HS_KONSTANTE),
    // <hash-aus> PENALTY ISO (23.12., 61-35): Lesesonde der Iso-Buehne. Read-only.
    hockeyPenaltyIsoStand:()=>hockeyPenaltyIsoStand(),
    // </hash-aus>
    // Lesesonde fuer Tests und Sichtpruefung: Fenster, Schuesse, Zaehler, Stand (gezeigt = gebucht). Read-only.
    hockeyShootoutStand:()=>HS?{dauer:HS.dauer,n:HS.n,wertung:HS.wertung,t:fsT,done,seiten:hsSeiten(),tore:[HS.tore[0],HS.tore[1]],
      fenster:HS.fenster.map(f=>({nr:f.nr,seite:f.seite,schuetze:f.schuetze.n,tw:f.tw?f.tw.n:null,start:+f.start.toFixed(3),ende:+f.ende.toFixed(3),schuesse:f.schussZahl,durchgang:f.durchgang})),
      schuesse:HS.schuesse.map(e=>({fenster:e.fenster,seite:e.seite,schuetze:e.schuetze.n,tw:e.tw?e.tw.n:null,puck:e.puck,d:e.d,direkt:e.direkt,xg:+e.xg.toFixed(4),tor:e.tor,vorbei:e.vorbei,tAuf:+e.tAuf.toFixed(3),tLos:+e.tLos.toFixed(3),tAus:+e.tAus.toFixed(3)})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,torwart:!!u.torwart,eig:u.eig,...(HS.zahl.get(u)||{}),wert:hsWert(u),teile:hsWertTeile(u)})),
      duelle:hsDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    // Bewegungs-Sonde (Sichtpruefung, Muster hockeyBewegungsSonde): spielt einen Shootout und zaehlt Spruenge je Tick ueber
    // `sprungPx`, Zittern (Richtungsumkehr > 150 Grad) und Stapeln (zwei Figuren naeher als 10 px). Read-only.
    hockeyShootoutBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.hockey, alt=art.jeSeite, exAlt=HS_EXPLIZIT;
      try{
        HS_EXPLIZIT="shootout"; feldspielDisc="hockey"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||12, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<60000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++)if(Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y)<10)stapel++;
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { HS_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
    // BEWEGUNGS-SONDE (28.11., Sichtpruefung Spielerbewegung, docs/design/hockey-rollen-bau-28-11.md Abschnitt 6): spielt ein
    // Hockeyspiel mit `jeSeite` je Seite und zaehlt je Tick Spruenge (mehr als `sprungPx` auf einmal), Zittern (Richtungsumkehr
    // von mehr als 150 Grad zwischen zwei Ticks mit mehr als 1 px Bewegung), Stapeln (zwei Mitspieler naeher als 10 px), wie weit
    // der Torwart vom Tor wegkommt (99. Perzentil, solange er im Tor steht) und den Anteil der Zeit in der eigenen Haelfte je
    // Rolle; die ersten 4 s (Einlauf auf die Startplaetze) zaehlen nicht. Read-only, stellt den Motor danach zurueck.
    hockeyBewegungsSonde:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.hockey, alt=art.jeSeite;
      try{
        feldspielDisc="hockey"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||12, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0,bewegt:0,haelfte:0,ticks:0,tw:[]}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<40000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(fsT<4)continue;  // Einlauf auf die Startplaetze nicht mitzaehlen
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>1&&Math.hypot(q.vx,q.vy)>1){ q.bewegt++; const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>1){ q.vx=dx; q.vy=dy; }
            q.ticks++;
            const eigTor=korbXVon(1-u.side); if(Math.abs(u.x-eigTor)<Math.abs(u.x-korbXVon(u.side)))q.haelfte++;
            if(u.torwart&&u.imTor===false)q.twRaus=fsT;  // Endphase: gezogen; nach der Rueckkehr 4 s Laufweg nicht messen
            if(u.torwart&&u.imTor!==false&&aufDemEis(u)&&!(fsT<(q.twRaus||-99)+4))q.tw.push(Math.hypot(u.x-eigTor,u.y-H/2));
          }
          for(const team of FSTEAM){ const f=team.filter(u=>!stehtImTor(u)&&aufDemEis(u));
            for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(dist(f[i],f[j])<10)stapel++; }
        }
        return {jeSeite:jeSeite||alt,ticks,tore:[...fsPunkte],stapelTicks:stapel,
          spieler:alle.map(u=>{ const q=z.get(u), r=hkRolleRoh(u);
            return {n:u.n,seite:u.side,rolle:u.torwart?"tor":r?r.fokus:null,spruenge:q.spruenge,maxSchrittPx:+q.maxSchritt.toFixed(2),
              zitternJeMin:+(q.zittern/Math.max(1,q.ticks)*3600).toFixed(2),eigeneHaelfte:+(q.haelfte/Math.max(1,q.ticks)).toFixed(3),
              ...(u.torwart?{torwartMaxPx:+((q.tw.sort((a,b)=>a-b)[Math.floor(q.tw.length*0.99)]||0).toFixed(1))}:{})}; })};
      } finally { art.jeSeite=alt; M.zurueck(g); }
    },
    // GEZEIGT = GEBUCHT (28.11.): Rolle, Offensiv-/Abwehrteil und gebuchter Wert je Spieler des zuletzt gespielten Hockeyspiels.
    hockeyRollenStand:()=>({regel:hkR?"rollen":"neu",
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>{ const r=hkRolleRoh(u), t=hkWertTeile(u);
        return {n:u.n,seite:u.side,slotId:u.slotId,torwart:!!u.torwart,rolle:u.torwart?"tor":r?r.fokus:null,marke:u.torwart?"T":r?r.marke:null,
          wert:feldspielWert(u,"hockey"),teile:t}; })}),
    // GSAx-Spreizungskonstante, dasselbe Muster — nur fuer die Kalibrierung dieser einen
    // Zahl gebraucht (die Streuung von `xgGegen-gegentore` gegen die Feldspieler-Streuung).
    hockeyTwGsaxK:(k)=>{
      const vorher=HK_TW_GSAX_K;
      HK_TW_GSAX_K=Number.isFinite(k)?k:HK_TW_GSAX_K_KONSTANTE;
      return vorher;
    },
  }; }
