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
      return {tw,schuetzen:team.filter(u=>!u.torwart)};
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
  // Kopfzeile der Motor-Seite (#score/#clock/#phase) und Endstand. Gezeigt = gebucht: der Stand ist hsSeiten().
  function hsUpdateHud(){
    const f=hsFensterJetzt(fsT), R=HS_REGEL;
    const clock=document.getElementById("clock");
    if(clock){
      const lauf=f&&fsT>=f.start&&fsT<f.ende;
      clock.textContent=done?"Shootout · Ende":f?("Fenster "+(f.nr+1)+" von "+HS.fenster.length+(lauf?" · "+hsKomma(Math.max(0,f.start+R.fenster-fsT))+" s":" · Ansage")):"Shootout";
    }
    const ph=document.getElementById("phase"); if(ph)ph.textContent=done?"beendet":(running?"läuft":"bereit");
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
  // BASKETBALL-DREIER-SHOOTOUT (29.11., Konzept docs/design/format-varianten-katalog-29-11.md Abschnitt 4, Bau und Messung
  // docs/design/basketball-dreier-bau-29-11.md). Chris am 29.11.: „fuer Basketball z. B. ein 3-Point-Shootout als 1v1“; danach
  // sollte der PM die besprochenen Varianten bauen. Baumuster: der Hockey-Shootout (Block „HOCKEY-SHOOTOUT“ oberhalb).
  //
  // ZWEITES BASKETBALL-FORMAT, EIGENER BAUPFAD. bauFeldspiel baut die Spieler wie immer (Slot, Form, Eignung, Rezept); gilt der
  // Dreier-Shootout (Umschlag `formatByDisciplineId.basketballFormat = "dreier"`, Messhebel `basketballFormat("dreier")`),
  // rechnet bdBauen() danach den ganzen Ablauf vorab durch (wie die Buehne, wie der Hockey-Shootout: der Stand steht fest, bevor
  // die Enthuellung beginnt) und stepFeldspiel spielt ihn ab. Kein Live-Feldspiel (fsLive bleibt null). Ohne Umschlag-Feld ist das
  // Basketball-Spiel Zeichen fuer Zeichen das Feldspiel (Wertungs-Fingerabdruck GESAMT unveraendert).
  //
  // ABLAUF: Slot gegen Slot (Spieler i der Heimseite gegen Spieler i der Gastseite). Beide werfen GLEICHZEITIG an ihrem eigenen
  // Korb (Heim links, Gast rechts) ihre 30 Sekunden: fuenf Staender rund um die Dreierlinie (Ecke, Fluegel, Mitte, Fluegel, Ecke),
  // je vier Baelle (drei zu 1 Punkt, der Moneyball zu 2), dazu zwei tiefe Baelle (3 Punkte) auf dem Weg zwischen Staender 2/3
  // und 4/5. Hoechstwert 31. Durchgaenge je Feldgroesse (jeSeite 2: 3, 3 und 4: 2, 5 und 6: 1; der zweite Durchgang in umgekehrter
  // Reihenfolge). Jeder Spieler wirft in jedem Durchgang -- kein Nicht-Teilnehmer.
  // ZWEI WEGE (CLAUDE.md „mehrere Wege zum Erfolg“): SAUBER werfen (Primaerweg: Fuesse setzen, volle Trefferchance, kostet Zeit)
  // oder SCHNELLFEUER (Nebenweg: kurze Ausloesezeit, schlechtere Chance). Die Figur waehlt je Staender den Weg, der mehr Punkte
  // verspricht (reicht die Zeit im sauberen Takt fuer den Rest?). HEISSLAUFEN: nach zwei Treffern in Folge steigt die Chance, bei
  // hohen Nerven staerker. KANAELE (Budget-Methode, Matrix nur gelesen): jede Attribut-Zeile verteilt genau ihr Matrixgewicht auf
  // WURF / NERVEN / TEMPO / WEITE (health, will, determination wiegen im Basketball 0 und kommen nicht vor).
  // EIN MASS: Team-Score = Summe der Treffer-Punkte (Ballwert 1 / 2 / 3, Konstanten `wertNormal|wertMoney|wertTief`; die Wurfguete
  // zaehlt NIE gegen das Ergebnis); Solo-Duelle = Slot i gegen Slot i nach Punkten ueber alle Durchgaenge, Gleichstand = Remis.
  // SPIELERWERT: ¼ Treffer-Punkte + ¾ Wurfguete (Summe der Trefferchance je Wurf x Ballwert) -- sonst traegt die Ereigniszahl
  // die Rangtreue nicht (Katalog 4.4). Zufall: dieselbe Saat wie das Feldspiel (rr()); keine neuen Felder an Spielerobjekten
  // (Kanaele, Zaehler und Wege in WeakMaps/BD, Fingerabdruck).
  // ===================================================================================
  const BD_KONSTANTE={
    staender:5, baelle:4, tiefNach:[2,4], sek:30,
    // Trefferchance (Logit-Mitte) normaler / tiefer Ball; Ballwerte (Punkte je Treffer).
    pNormal:0.46, pTief:0.30, wertNormal:1, wertMoney:2, wertTief:3,
    // Steilheiten je Kanalpunkt (wirken mit dem Kanalgewicht kanal/25), Moneyball-Druck, Heisslaufen, muede Beine.
    // (Pp-Runde 29.11.: Tempo 0,024 -> 0,016, Weite 0,06 -> 0,085, Wurf 0,024 -> 0,026, Nerven 0,08 -> 0,09; Pp-Abweichung 19,5 -> 5,8)
    wurfSteil:0.026, nervenSteil:0.09, weiteSteil:0.085, moneyDruck:-0.18,
    heiss:0.16, heissSteil:0.025, beine:0.09, beineSteil:0.01,
    // Zeit je Ball (Sekunden): sauber / Schnellfeuer, Weg zwischen zwei Staendern, Tempo-Steilheit, Malus des Schnellfeuers.
    sauberZeit:1.22, schnellZeit:0.78, schnellMalus:-0.45, wegZeit:2.3, tempoSteil:0.016,
    streuung:0.45,
    // Spielerwert: Anteil der Treffer-Punkte (der Rest Wurfguete).
    punkteAnteil:0.25,
    kanal:{WURF:38,NERVEN:22,TEMPO:20,WEITE:20},
    rezept:{
      WURF:{intelligence:12,awareness:10,spirit:10,dexterity:6},
      NERVEN:{charisma:11,spirit:8,torment:3},
      TEMPO:{speed:10,stamina:4,awareness:4,dexterity:2},
      WEITE:{power:7,intelligence:4,spirit:4,torment:3,stamina:2}
    },
    durchgaenge:{1:3,2:3,3:2,4:2,5:1,6:1},
    // Ablauf (Sim-Sekunden): Vorlauf, Pause vor jedem weiteren Duell (Ansage, Wechsel), Nachlauf; Flugzeit des Balls.
    vorlauf:3.0, pause:4.5, nachlauf:2.0, flug:0.8, nachWurf:1.4
  };
  const bdKopie=(r)=>JSON.parse(JSON.stringify(r));
  let BD_REGEL=bdKopie(BD_KONSTANTE);
  // Messhebel: null = Kader-Umschlag; "dreier"/"standard"; `BD_WM_EXPLIZIT` = Wertungsmodus fuer Messungen ("team"|"solo"|null).
  let BD_EXPLIZIT=null, BD_WM_EXPLIZIT=null, BD_JE_SEITE_VORHER=null;
  // Der Zustand des laufenden Dreier-Shootouts (null = Feldspiel). Mitgesichert in MOTOREN.basketball.sichern/zurueck.
  let BD=null;
  let BD_SKILL=new WeakMap();
  function bdAn(){
    if(BD_EXPLIZIT!=null)return BD_EXPLIZIT==="dreier";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketballFormat;
    return f==="dreier";
  }
  // Wertungsmodus des Dreier-Shootouts: Team-Score (Standard) oder Solo-Duelle (Umschlag `formatByDisciplineId.wertungsModus.basketball`).
  function bdWertungsModus(){
    if(BD_WM_EXPLIZIT==="team"||BD_WM_EXPLIZIT==="solo")return BD_WM_EXPLIZIT;
    if(WM_EXPLIZIT&&typeof WM_EXPLIZIT==="object"&&(WM_EXPLIZIT.basketball==="team"||WM_EXPLIZIT.basketball==="solo"))return WM_EXPLIZIT.basketball;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
    return f&&typeof f==="object"&&f.basketball==="solo"?"solo":"team";
  }
  // Kanaele eines Spielers aus seinen Attributen (inkl. Slot-/Form-Aufschlag), aufgerufen in bauSpieler.
  function bdSkillVon(attr){
    const R=BD_REGEL.rezept, o={};
    for(const k of ["WURF","NERVEN","TEMPO","WEITE"])o[k]=mische({a:attr},R[k]);
    return o;
  }
  // WELT (Meter, relativ zum EIGENEN Korb): wx = Abstand vom Ring in Richtung Spielfeldmitte, wy = quer (plus = unten).
  // Heim wirft auf den linken Korb, Gast auf den rechten; bdPx() bildet auf die Leinwand ab (BK_FIBA-Massstab der Halle).
  const BD_BOGEN=7.0, BD_TIEF=8.7;
  // Winkel zur Ringachse: die Eckstaender liegen bei +-60 Grad (nicht in der Ecke selbst), damit die Figur dort nicht unter dem Mannschaftsschild
  // der Leinwand verschwindet (Sichtpruefung 29.11.).
  const BD_WINKEL=[-60,-30,0,30,60];
  const bdStaender=(st)=>{ const a=BD_WINKEL[st]*Math.PI/180; return {wx:Math.cos(a)*BD_BOGEN,wy:Math.sin(a)*BD_BOGEN}; };
  const bdTiefPunkt=(st)=>{ const a=(BD_WINKEL[st]+BD_WINKEL[st+1])/2*Math.PI/180; return {wx:Math.cos(a)*BD_TIEF,wy:Math.sin(a)*BD_TIEF}; };
  const bdKorbX=(seite)=>seite===0?W*BK_KORB_X_ANTEIL:W*(1-BK_KORB_X_ANTEIL);
  function bdPx(seite,wx,wy){ const F=BK_FIBA; return {x:bdKorbX(seite)+(seite===0?1:-1)*wx*F.mx, y:H/2+wy*F.my}; }
  function bdBankPlatz(u){
    const team=FSTEAM[u.side]||[], i=Math.max(0,team.indexOf(u));
    // Bank an der oberen Seitenlinie, zwischen Mannschaftsschild (Ecke) und Spielstand-Band (Mitte) der Motor-Seite.
    return {wx:4.6+i*0.85,wy:-8.1};
  }
  function bdWeg(u){ let w=BD.wege.get(u); if(!w){ const b=bdBankPlatz(u); w=[{t:0,wx:b.wx,wy:b.wy}]; BD.wege.set(u,w); } return w; }
  function bdGehe(u,t0,t1,wx,wy){
    const w=bdWeg(u), l=w[w.length-1];
    const a=Math.max(t0,l.t);
    if(Math.hypot(l.wx-wx,l.wy-wy)<1e-6)return;
    if(a>l.t)w.push({t:a,wx:l.wx,wy:l.wy});
    w.push({t:Math.max(t1,a+0.05),wx,wy});
  }
  function bdPos(u,t){
    const w=BD.wege.get(u);
    if(!w){ const b=bdBankPlatz(u); return {wx:b.wx,wy:b.wy,vx:0,vy:0}; }
    if(t<=w[0].t)return {wx:w[0].wx,wy:w[0].wy,vx:0,vy:0};
    for(let i=1;i<w.length;i++){
      const a=w[i-1], b=w[i];
      if(t<=b.t){ const dt=Math.max(1e-6,b.t-a.t), f=(t-a.t)/dt;
        return {wx:a.wx+(b.wx-a.wx)*f, wy:a.wy+(b.wy-a.wy)*f, vx:(b.wx-a.wx)/dt, vy:(b.wy-a.wy)/dt}; }
    }
    const l=w[w.length-1]; return {wx:l.wx,wy:l.wy,vx:0,vy:0};
  }
  // EIN DURCHGANG eines Schuetzen im Fenster f, Start `start` (Sim-Zeit des Spiels). Schreibt Wuerfe (BD.wuerfe) und Wege.
  // Ablauf und Konstanten wie das Zufallsmodell scripts/miss-basketball-dreier-modell.mjs, nur mit Zeitstempeln und Wegen.
  function bdDurchgang(f,sch,start){
    const R=BD_REGEL, sk=BD_SKILL.get(sch)||{WURF:50,NERVEN:50,TEMPO:50,WEITE:50};
    const GW={WURF:R.kanal.WURF/25,NERVEN:R.kanal.NERVEN/25,TEMPO:R.kanal.TEMPO/25,WEITE:R.kanal.WEITE/25};
    const tf=hsKl(1/Math.max(0.45,1+(sk.TEMPO-50)*R.tempoSteil*GW.TEMPO),0.5,2.2);
    let zeit=0, serie=0, letzter=start;
    const seite=sch.side;
    const wurf=(art,st,idx,basisP,wert,extra,schnell,pos)=>{
      const z=(schnell?R.schnellZeit:R.sauberZeit)*tf;
      if(zeit+z>R.sek)return false;
      const t0=start+zeit; zeit+=z;
      const q=hsLogit(basisP)+(sk.WURF-50)*R.wurfSteil*GW.WURF+extra+(schnell?R.schnellMalus:0)
        +(serie>=2?R.heiss+(sk.NERVEN-50)*R.heissSteil*GW.NERVEN:0)+hsNormal()*R.streuung;
      const p=hsSigm(q), tor=rr()<p;
      const tRel=t0+z*0.62, tAus=tRel+R.flug;
      BD.wuerfe.push({fenster:f.nr,seite,schuetze:sch,art,stand:st,idx,wert,p,tor,schnell,heiss:serie>=2,t0,tRel,tAus,wx:pos.wx,wy:pos.wy});
      serie=tor?serie+1:0;
      letzter=Math.max(letzter,tAus);
      return true;
    };
    // Position zum Zeitpunkt: wer wirft, steht am Staender (bzw. am tiefen Punkt).
    const gehe=(t0,t1,p)=>bdGehe(sch,t0,t1,p.wx,p.wy);
    const s0=bdStaender(0); gehe(start-R.pause*0.35,start,s0);
    for(let st=0;st<R.staender;st++){
      if(zeit>=R.sek)break;
      const rest=(R.staender-st)*R.baelle+R.tiefNach.filter(x=>x>=st+1).length;
      const restWege=(R.staender-st-1)*R.wegZeit*tf;
      const schnell=zeit+rest*R.sauberZeit*tf+restWege>R.sek;
      const beine=-st*hsKl(R.beine-(sk.WEITE-50)*R.beineSteil*GW.WEITE,0,0.3);
      const sp=bdStaender(st);
      for(let b=0;b<R.baelle;b++){
        const money=b===R.baelle-1;
        const t0=start+zeit;
        const ok=wurf(money?"money":"normal",st,b,R.pNormal,money?R.wertMoney:R.wertNormal,
          beine+(money?R.moneyDruck+(sk.NERVEN-50)*R.nervenSteil*GW.NERVEN:0),schnell,sp);
        if(!ok)break;
        gehe(Math.min(t0,start+zeit),start+zeit,sp);
      }
      if(st<R.staender-1){
        const tiefHier=R.tiefNach.includes(st+1), tp=bdTiefPunkt(st), sn=bdStaender(st+1);
        const wz=R.wegZeit*tf;
        if(zeit+wz>R.sek)break;
        if(tiefHier){
          const ta=start+zeit; zeit+=wz/2; gehe(ta,start+zeit,tp);
          const t0=start+zeit;
          const ok=wurf("tief",st,R.baelle,R.pTief,R.wertTief,beine+(sk.WEITE-50)*R.weiteSteil*GW.WEITE,false,tp);
          if(ok)gehe(t0,start+zeit,tp);
          const tb=start+zeit; zeit+=wz/2; gehe(tb,start+zeit,sn);
        } else { const ta=start+zeit; zeit+=wz; gehe(ta,start+zeit,sn); }
      }
    }
    f.ende=Math.max(f.ende,Math.max(start+R.sek,letzter)+R.nachWurf);
  }
  function bdBauen(){
    const R=BD_REGEL;
    BD={wege:new Map(),wuerfe:[],fenster:[],zahl:new Map(),zeiger:0,dauer:0,
      n:Math.max(FSTEAM[0].length,FSTEAM[1].length),wertung:bdWertungsModus(),punkte:[0,0]};
    for(const team of FSTEAM)for(const u of team)BD.zahl.set(u,{wuerfe:0,treffer:0,punkte:0,xp:0,money:0,moneyT:0,tief:0,tiefT:0,schnell:0,serie:0});
    const A=FSTEAM[0], B=FSTEAM[1];
    const durch=R.durchgaenge[BD.n]!=null?R.durchgaenge[BD.n]:(BD.n<=2?3:BD.n<=4?2:1);
    const maxS=Math.max(A.length,B.length);
    let nr=0;
    for(let d=0;d<durch;d++){
      const reihe=[...Array(maxS).keys()]; if(d%2===1)reihe.reverse();
      for(const i of reihe)BD.fenster.push({nr:nr++,durchgang:d,index:i,schuetzen:[A[i]||null,B[i]||null],start:0,ende:0,ansage:0});
    }
    // Zeitplan: vor jedem Duell eine Pause (Ansage, Wechsel); in ihr laufen die beiden Schuetzen an den ersten Staender, wer nicht
    // dran ist, geht zur Bank -- jede Bewegung ist ein Weg, kein Sprung.
    let cursor=0;
    const alle=[...A,...B];
    for(const u of alle)bdWeg(u);
    const platziere=(t0,t1,f)=>{
      for(const u of alle){
        const dran=f&&f.schuetzen.includes(u);
        const z=dran?bdStaender(0):bdBankPlatz(u);
        bdGehe(u,t0,t1,z.wx,z.wy);
      }
    };
    BD.fenster.forEach((f,j)=>{
      const p=j===0?R.vorlauf:R.pause;
      f.ansage=cursor; f.start=cursor+p; f.ende=f.start+R.sek;
      platziere(cursor,cursor+p*0.9,f);
      for(const s of f.schuetzen)if(s)bdDurchgang(f,s,f.start);
      // zurueck zur Bank am Ende des Duells (die naechste Platzierung ueberschreibt das ohnehin; bdGehe haengt nur an)
      cursor=f.ende;
    });
    platziere(cursor,cursor+R.nachlauf*0.9,null);
    BD.dauer=cursor+R.nachlauf;
    BD.wuerfe.sort((a,b)=>a.tAus-b.tAus||a.t0-b.t0);
    fsPunkte=[0,0];
    for(const u of alle){ const p=bdPos(u,0), px=bdPx(u.side,p.wx,p.wy); u.x=px.x; u.y=px.y; }
  }
  // Wuerfe bis zur Zeit t verbuchen (gezeigt = gebucht: Stand und Spielerwerte wachsen mit dem Abspielen).
  function bdVerbucheBis(t){
    while(BD.zeiger<BD.wuerfe.length&&BD.wuerfe[BD.zeiger].tAus<=t+1e-9){
      const e=BD.wuerfe[BD.zeiger++];
      const z=BD.zahl.get(e.schuetze);
      if(z){
        z.wuerfe++; z.xp+=e.p*e.wert; if(e.schnell)z.schnell++;
        if(e.art==="money"){ z.money++; if(e.tor)z.moneyT++; }
        if(e.art==="tief"){ z.tief++; if(e.tor)z.tiefT++; }
        if(e.tor){ z.treffer++; z.punkte+=e.wert; }
      }
      if(e.tor){ fsPunkte[e.seite]+=e.wert; BD.punkte[e.seite]+=e.wert; }
      if(!stumm&&e.tor&&e.art!=="normal"){
        feed(e.seite,e.schuetze.n+(e.art==="money"?" trifft den Moneyball (+"+e.wert+")":" trifft den tiefen Ball (+"+e.wert+")")+(e.heiss?" — heiß gelaufen!":""),true,undefined,"tor");
      }
    }
  }
  // Der Spielerwert (Rohwert der Buchung; feldspielWert liest ihn): ¼ Treffer-Punkte + ¾ Wurfguete (Summe der Chancen x Ballwert).
  function bdWertTeile(u){
    const a=BD_REGEL.punkteAnteil, z=BD&&BD.zahl.get(u);
    if(!z)return null;
    return {punkte:z.punkte,guete:z.xp,wert:a*z.punkte+(1-a)*z.xp};
  }
  function bdWert(u){ const t=bdWertTeile(u); return t?t.wert:0; }
  // Duelle: Slot i gegen Slot i, Summe der Punkte ueber alle Durchgaenge. Ueberzaehlige Schuetzen einer Seite haben keinen Gegner.
  function bdDuelle(){
    if(!BD)return [];
    const A=FSTEAM[0], B=FSTEAM[1], aus=[], n=Math.min(A.length,B.length);
    for(let i=0;i<n;i++){
      const a=A[i], b=B[i], za=BD.zahl.get(a), zb=BD.zahl.get(b);
      const fs=BD.fenster.filter(f=>f.index===i);
      aus.push({art:"schuetze",i,a,b,stand:[za.punkte,zb.punkte],fertig:fs.length>0&&fs.every(f=>fsT>=f.ende),
        begonnen:fs.some(f=>fsT>=f.start),dran:fs.some(f=>fsT>=f.ansage&&fsT<f.ende)});
    }
    return aus;
  }
  // Seitenstand des gewaehlten Masses (Kopf, Endstand UND Buchung: spieleFeldspiel `seiten`).
  function bdSeiten(){
    if(!BD)return [fsPunkte[0],fsPunkte[1]];
    if(BD.wertung!=="solo")return [BD.punkte[0],BD.punkte[1]];
    let pa=0,pb=0;
    for(const d of bdDuelle()){
      if(!done&&!d.fertig)continue;
      const [x,y]=d.stand, r=x>y?1:x<y?0:0.5;
      pa+=r; pb+=1-r;
    }
    return [pa,pb];
  }
  function stepDreier(dt){
    if(done){ bdFigurenSetzen(); return; }
    fsT+=dt;
    bdVerbucheBis(fsT);
    bdFigurenSetzen();
    if(fsT>=BD.dauer){ bdVerbucheBis(Infinity); done=true; }
  }
  // Figuren stellen: Position aus dem Weg, Blickrichtung und Animation (walk/angriff) aus dem Ablauf. Nur Anzeige.
  function bdFigurenSetzen(){
    if(!BD)return;
    const tt=fsT, F=BK_FIBA;
    for(const team of FSTEAM)for(const u of team){
      const p=bdPos(u,tt), px=bdPx(u.side,p.wx,p.wy), z=u.side===0?1:-1;
      u.x=px.x; u.y=px.y;
      const vx=p.vx*z*F.mx, vy=p.vy*F.my;
      const geht=Math.abs(vx)+Math.abs(vy)>=3;
      u.vx=geht?vx:-z*0.5; u.vy=geht?vy:0;
      u.vizArt=null; u.vizArtProg=0;
    }
    for(const e of BD.wuerfe){
      if(tt<e.tRel-0.3||tt>e.tRel+0.3)continue;
      const s=e.schuetze, a0=e.tRel-0.3;
      s.vizArt="angriff"; s.vizArtProg=hsKl((tt-a0)/0.6,0,1); s.vx=(s.side===0?-0.5:0.5); s.vy=0;
    }
  }

  // ===================================================================================
  // BASKETBALL-DREIER-SHOOTOUT -- ANZEIGE (29.11.). Reine Zeichnung aus BD (Wege, Wuerfe, Zaehler), kein rr(), kein Schreiben in
  // die Wertung. Die Halle der Basketball-Arena (Parkett, Linien, Koerbe) mit zwei Halbfeldern: Heim wirft links, Gast rechts,
  // beide gleichzeitig; die Baenke stehen an der oberen Seitenlinie. Ballstaender und Baelle sind Canvas-Zeichnung (keine
  // PixelLab-Requisiten: Guthaben abgelaufen), Figuren nur mit den Basis-Animationen walk / angriff.
  // ===================================================================================
  // EINE ZAEHLWEISE (30.11.) fuer Canvas-Uhr, #clock und Host-Kopf (hudErlebnis `duellText`): Duell = Slot i gegen Slot i wie in der
  // Duell-Leiste (bdDuelle, min der beiden Kader); ein Fenster ohne Gegenueber (ungleiche Kader) ist kein Duell, sondern "Ohne Gegner"
  // -- der Schuetze wirft trotzdem und zaehlt fuer den Team-Score, nicht fuer ein Duell (wie Hockey-Shootout und Buehnen-Duelle).
  function bdFensterText(f){
    if(!BD||!f)return {kopf:"Dreier-Shootout",durchgang:""};
    const nD=Math.min(FSTEAM[0].length,FSTEAM[1].length);
    let dMax=0; for(const x of BD.fenster)if(x.durchgang>dMax)dMax=x.durchgang;
    const allein=!f.schuetzen[0]||!f.schuetzen[1];
    return {kopf:allein?"Ohne Gegner · "+(f.schuetzen[0]||f.schuetzen[1]).n:"Duell "+(f.index+1)+" von "+nD,
      durchgang:dMax>0?(f.durchgang+1)+". Durchgang":""};
  }
  function bdFensterJetzt(t){
    if(!BD||!BD.fenster.length)return null;
    for(const f of BD.fenster)if(t<f.ende)return f;
    return BD.fenster[BD.fenster.length-1];
  }
  function bdWuerfeVon(f){ return f?BD.wuerfe.filter(e=>e.fenster===f.nr):[]; }
  function bdBall(x,y,r,gold){
    ctx.save();
    ctx.fillStyle=gold?"#f2c24a":"#e0701f"; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=gold?"#8a6410":"#6d2f08"; ctx.lineWidth=Math.max(0.8,r*0.16);
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-r,y); ctx.lineTo(x+r,y); ctx.moveTo(x,y-r); ctx.lineTo(x,y+r); ctx.stroke();
    ctx.restore();
  }
  // Ballstaender: kleine Saeule mit den noch liegenden Baellen (drei normale, oben der Moneyball in Gold).
  function bdStaenderZeichnen(seite,st,uebrig){
    const sp=bdStaender(st), z=seite===0?1:-1;
    const p=bdPx(seite,sp.wx+z*0+0.9*Math.cos(BD_WINKEL[st]*Math.PI/180),sp.wy+0.9*Math.sin(BD_WINKEL[st]*Math.PI/180));
    ctx.save();
    ctx.fillStyle="rgba(20,24,32,.55)"; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,10,4,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#2b3442"; ctx.fillRect(p.x-3,p.y-14,6,16);
    ctx.fillStyle="#59677d"; ctx.fillRect(p.x-12,p.y-16,24,4);
    ctx.restore();
    for(let b=0;b<4;b++){
      if(b>=uebrig)continue;
      const money=b===3;
      bdBall(p.x+(b%2?5.5:-5.5),p.y-23-(b>>1)*10,5,money);
    }
    if(uebrig>0)bdText(String(st+1),p.x,p.y+11,{px:8,farbe:"rgba(255,255,255,.85)",gewicht:"800"});
  }
  function bdTiefBall(seite,st,da){
    const tp=bdTiefPunkt(st), ein=0.9, a=(BD_WINKEL[st]+BD_WINKEL[st+1])/2*Math.PI/180;
    const p=bdPx(seite,tp.wx+ein*Math.cos(a),tp.wy+ein*Math.sin(a));
    ctx.save();
    ctx.fillStyle="rgba(20,24,32,.5)"; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,8,3.2,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#59677d"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(p.x,p.y+1); ctx.lineTo(p.x,p.y-9); ctx.stroke();
    ctx.restore();
    if(da)bdBall(p.x,p.y-13,4.6,true);
    bdText("3",p.x,p.y+10,{px:8,farbe:"#9ec9ff",gewicht:"800"});
  }
  function bdText(txt,x,y,o){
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
  // Ball im Flug / im Netz / am Ring, gezeichnet ueber den Figuren (Netz und Ring „vorne“ danach).
  function bdBallFlug(e,tt){
    const F=BK_FIBA, seite=e.seite, z=seite===0?1:-1, kx=bdKorbX(seite), my=H/2, ringZ=F.ringZ;
    const hand=bdPx(seite,e.wx,e.wy);
    if(tt>=e.tRel&&tt<e.tAus){
      const ph=(tt-e.tRel)/Math.max(0.01,e.tAus-e.tRel);
      const gx=hand.x+(kx-hand.x)*ph, gy=hand.y+(my-hand.y)*ph, zz=bkBogenZ(ph,52+Math.hypot(hand.x-kx,hand.y-my)*0.12);
      bdBall(gx,gy-zz,F.ballD/2+0.5,e.art==="money");
      return;
    }
    const d=tt-e.tAus;
    if(d<0||d>0.7)return;
    if(e.tor){
      const zz=d<0.2?ringZ-(d/0.2)*(F.netzTiefe+6):Math.max(6,ringZ-F.netzTiefe-6-(d-0.2)*220);
      bdBall(kx+z*Math.max(0,d-0.2)*14,my+Math.max(0,d-0.2)*10-zz,F.ballD/2+0.5,false);
    } else {
      const p=d/0.7, ab=z*(14+p*52), zz=Math.max(6,ringZ+4-p*p*(ringZ-6)+Math.sin(p*Math.PI)*18);
      bdBall(kx+ab,my+p*18-zz,F.ballD/2+0.5,false);
    }
  }
  function zeichneDreier(){
    if(!BD)return;
    const tt=fsT, f=bdFensterJetzt(tt), R=BD_REGEL, F=BK_FIBA;
    bodenFeldspiel();
    for(const links of [true,false])zeichneKorbAnlage(links,"hinten");
    const wuerfe=f?bdWuerfeVon(f):[];
    const imFenster=f&&tt>=f.ansage-0.01;
    // Ballstaender und tiefe Baelle des laufenden Duells (je Seite mit Schuetze).
    if(imFenster)for(const s of f.schuetzen){
      if(!s)continue;
      const mine=wuerfe.filter(e=>e.schuetze===s&&tt>=e.t0);
      for(let st=0;st<R.staender;st++){
        const n=mine.filter(e=>e.stand===st&&e.art!=="tief").length;
        bdStaenderZeichnen(s.side,st,Math.max(0,R.baelle-n));
        if(st<R.staender-1&&R.tiefNach.includes(st+1))bdTiefBall(s.side,st,!mine.some(e=>e.stand===st&&e.art==="tief"));
      }
    }
    // Figuren nach Tiefe.
    const alle=[...FSTEAM[0],...FSTEAM[1]].sort((a,b)=>a.y-b.y);
    for(const u of alle){
      const farbe=u.side===0?css("--home"):css("--away");
      const istSch=f&&f.schuetzen.includes(u)&&tt>=f.ansage;
      const amBank=u.y<H/2-F.my*7.6, versatz=amBank&&((FSTEAM[u.side]||[]).indexOf(u)%2===1)?13:0;
      ctx.save(); ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(u.x,u.y+20,13,4,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      if(istSch){ ctx.save(); ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.globalAlpha=0.85; ctx.beginPath(); ctx.ellipse(u.x,u.y+20,16,5.5,0,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
      zeichneSprite(ctx,u,u.x,u.y,true);
      bdText(u.n,u.x,u.y+34+versatz,{px:8.5,haus:true,gewicht:"400",farbe:"#fff",box:istSch?"rgba(17,24,35,.86)":"rgba(17,24,35,.62)",rand:istSch?farbe:null,pad:4});
    }
    // Baelle im Flug (alle Wuerfe im Zeitfenster).
    for(const e of BD.wuerfe){ if(tt>=e.tRel-0.01&&tt<e.tAus+0.7)bdBallFlug(e,tt); }
    for(const links of [true,false])zeichneKorbAnlage(links,"vorne");
    // Uhr ueber dem Schuetzen (Restzeit, die letzten 5 s rot) und Punkte-Ruf am Korb.
    if(f&&tt>=f.start&&tt<f.ende){
      const rest=f.start+R.sek-tt;
      for(const s of f.schuetzen){
        if(!s)continue;
        // Oben am Rand (Eckstaender am Mannschaftsschild, Bank dahinter) steht die Uhr unter der Figur statt darueber.
        bdText(rest>0?hsKomma(Math.max(0,rest))+" s":"letzter Ball",s.x,s.y<H*0.4?s.y+58:s.y-54,{px:12,box:rest>5?"rgba(17,24,35,.86)":"#b3261e",farbe:"#fff",gewicht:"800",pad:5});
      }
    }
    for(const seite of [0,1]){
      const ruf=BD.wuerfe.filter(e=>e.seite===seite&&tt>=e.tAus&&tt<e.tAus+0.9).slice(-1)[0];
      if(!ruf)continue;
      const kx=bdKorbX(seite);
      bdText(ruf.tor?("+"+ruf.wert):(ruf.p>=0.5?"Ring":"daneben"),kx+(seite===0?1:-1)*50,H/2-F.ringZ-34,
        {px:ruf.tor?19:13,haus:true,gewicht:"400",farbe:ruf.tor?"#ffd76b":"#fff",box:ruf.tor?(ruf.art==="normal"?"rgba(160,22,22,.92)":"rgba(188,120,12,.95)"):"rgba(17,24,35,.85)",pad:7});
    }
    bdZeichneHud(f,tt);
  }
  // HUD IN DER LEINWAND (unten): je Halbfeld ein Streifen mit allen 22 Baellen des laufenden Duells (Treffer gruen, Moneyball
  // gold umrandet, tiefer Ball blau, Schnellfeuer mit Blitz), in der Mitte Uhr-Ring und Duellstand. Stand (Team-Score / Solo-Duelle),
  // Duell-Leiste und Spielerkarten zeigt das Arena-HUD des Hosts darueber (ArenaHudErlebnis, Lesesonde hudErlebnis).
  function bdZeichneHud(f,tt){
    if(!f)return;
    const R=BD_REGEL, y0=H-52, h=46;
    const reihe=[]; for(let st=0;st<R.staender;st++){ for(let b=0;b<R.baelle;b++)reihe.push({st,b,art:b===R.baelle-1?"money":"normal"}); if(st<R.staender-1&&R.tiefNach.includes(st+1))reihe.push({st,b:R.baelle,art:"tief"}); }
    const bw=11.5, gap=2, gesamt=reihe.length*(bw+gap)-gap+(R.staender-1)*5;
    const wuerfe=bdWuerfeVon(f);
    const lauft=tt>=f.start, rest=lauft?Math.max(0,f.start+R.sek-tt):R.sek;
    for(const seite of [0,1]){
      const s=f.schuetzen[seite]; if(!s)continue;
      const bx0=seite===0?W*0.065:W*0.935-gesamt-24, bx1=bx0+gesamt+24;
      ctx.save(); ctx.fillStyle="rgba(13,17,24,.88)";
      if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(bx0,y0,bx1-bx0,h,7); ctx.fill(); } else ctx.fillRect(bx0,y0,bx1-bx0,h);
      ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1; ctx.stroke(); ctx.restore();
      const imD=wuerfe.filter(e=>e.schuetze===s&&tt>=e.tAus);
      const pDuell=imD.reduce((a,e)=>a+(e.tor?e.wert:0),0);
      bdText(s.n+"  ·  "+pDuell+" P  ·  "+imD.filter(e=>e.tor).length+"/"+imD.length+" Treffer",bx0+12,y0+10,{ausrichtung:"left",px:10.5,farbe:"#fff",gewicht:"700"});
      let x=bx0+12, lastSt=0;
      for(const c of reihe){
        if(c.st!==lastSt){ x+=5; lastSt=c.st; }
        const e=wuerfe.find(w=>w.schuetze===s&&w.stand===c.st&&((c.art==="tief"&&w.art==="tief")||(c.art!=="tief"&&w.art!=="tief"&&w.idx===c.b)));
        const fertig=e&&tt>=e.tAus, unterwegs=e&&tt>=e.tRel&&!fertig;
        ctx.save();
        ctx.fillStyle=fertig?(e.tor?"rgba(46,160,67,.55)":"rgba(255,255,255,.10)"):unterwegs?"rgba(255,255,255,.30)":"rgba(255,255,255,.05)";
        ctx.fillRect(x,y0+19,bw,20);
        if(c.art==="money"){ ctx.strokeStyle="#f2c24a"; ctx.lineWidth=1.3; ctx.strokeRect(x+0.5,y0+19.5,bw-1,19); }
        else if(c.art==="tief"){ ctx.strokeStyle="#6fb4ff"; ctx.lineWidth=1.3; ctx.strokeRect(x+0.5,y0+19.5,bw-1,19); }
        ctx.restore();
        if(fertig){
          bdText(e.tor?(c.art==="normal"?"1":String(e.wert)):"×",x+bw/2,y0+26,{px:9,gewicht:"800",farbe:e.tor?"#7ee08a":"#9aa6b5"});
          ctx.save(); ctx.fillStyle="#5fb3ff"; ctx.fillRect(x+1.5,y0+34,(bw-3)*Math.min(1,e.p/0.7),2.6); ctx.restore();
          if(e.schnell){ ctx.save(); ctx.fillStyle="#f2c94c"; ctx.fillRect(x+bw-4.5,y0+20.5,3,3); ctx.restore(); }
        }
        x+=bw+gap;
      }
    }
    // Mitte: Uhr-Ring, Duellstand
    const cx=W/2, cy=y0+h/2, farbeUhr=rest>5?"#e8c25a":"#e2685f";
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.88)"; ctx.beginPath(); ctx.arc(cx,cy,25,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.14)"; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(cx,cy,21,0,Math.PI*2); ctx.stroke();
    ctx.strokeStyle=farbeUhr; ctx.beginPath(); ctx.arc(cx,cy,21,-Math.PI/2,-Math.PI/2+Math.PI*2*(rest/R.sek)); ctx.stroke();
    ctx.restore();
    bdText(hsKomma(rest,0),cx,cy-1,{px:15,gewicht:"800",farbe:"#fff"});
    bdText("SEK",cx,cy+11,{px:6.5,farbe:"#9aa6b5"});
    const ft=bdFensterText(f);
    bdText((ft.kopf+(ft.durchgang?" · "+ft.durchgang:"")).toUpperCase(),cx,y0-9,{px:9,farbe:"#fff",gewicht:"800",box:"rgba(13,17,24,.8)",pad:6});
  }
  // Kopfzeile der Motor-Seite (#score/#clock/#phase) und Endstand. Gezeigt = gebucht: der Stand ist bdSeiten().
  function bdUpdateHud(){
    const f=bdFensterJetzt(fsT), R=BD_REGEL;
    const clock=document.getElementById("clock");
    if(clock){
      const lauf=f&&fsT>=f.start&&fsT<f.ende;
      clock.textContent=done?"Dreier-Shootout · Ende":f?(bdFensterText(f).kopf+(lauf?" · "+hsKomma(Math.max(0,f.start+R.sek-fsT))+" s":" · Ansage")):"Dreier-Shootout";
    }
    const ph=document.getElementById("phase"); if(ph)ph.textContent=done?"beendet":(running?"läuft":"bereit");
    if(done){ const pl=document.getElementById("play"); if(pl)pl.textContent="Vorbei"; }
    const st=fsStand();
    const sc=document.getElementById("score");
    if(sc)sc.textContent=st.text+(BD.wertung==="solo"?" (Punkte "+BD.punkte[0]+" : "+BD.punkte[1]+")":"");
    const m=Math.max(1,st.a,st.b);
    const tl=document.getElementById("thpL"), tr=document.getElementById("thpR");
    if(tl)tl.style.width=(st.a/m*100)+"%"; if(tr)tr.style.width=(st.b/m*100)+"%";
    const sd=document.querySelector(".hpbars .sd");
    if(sd)sd.textContent="Basketball · Dreier-Shootout · "+WM_TEXT[BD.wertung];
    const kls=document.getElementById("klsuffix"); if(kls)kls.textContent=BD.wertung==="solo"?"Duelle":"Punkte";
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
  // Live-Tabelle und Endstand: jede Zahl aus BD.zahl (dieselben Zaehler wie der Spielerwert, gezeigt = gebucht).
  function WERTUNG_BASKETBALL_DREIER(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:false,
      z:BD.zahl.get(u)||{},imp:feldspielWert(u,"basketball")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"pkt", kopf:"Pkt", top:true, titel:"Treffer-Punkte (Ballwert 1, Moneyball 2, tiefer Ball 3) -- das zählt für das Ergebnis", wert:z=>z.z.punkte||0},
        {id:"wue", kopf:"Wü", titel:"Würfe", wert:z=>z.z.wuerfe||null},
        {id:"tr", kopf:"Tr", titel:"Treffer", wert:z=>z.z.treffer||null},
        {id:"trp", kopf:"Tr%", titel:"Trefferquote", wert:z=>z.z.wuerfe?Math.round(z.z.treffer/z.z.wuerfe*100):null, fmt:v=>v+"%"},
        {id:"gue", kopf:"Güte", top:true, titel:"Wurfgüte: erwartete Punkte aus der Trefferchance jedes Wurfs (glatt durch / Ring / daneben) -- fließt in den Spielerwert, nicht ins Ergebnis", wert:z=>z.z.xp||null, fmt:v=>v.toFixed(1)},
        {id:"mb", kopf:"MB", titel:"Moneyball: Treffer / Versuche", wert:z=>z.z.money?(z.z.moneyT+"/"+z.z.money):null},
        {id:"tf", kopf:"3er", titel:"tiefe Bälle (3 Punkte): Treffer / Versuche", wert:z=>z.z.tief?(z.z.tiefT+"/"+z.z.tief):null},
        {id:"sf", kopf:"SF", titel:"Schnellfeuer (Nebenweg): Würfe mit kurzer Auslösezeit", wert:z=>z.z.schnell||null},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: ¼ Treffer-Punkte + ¾ Wurfgüte", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Dreier-Shootout: fünf Ständer, je vier Bälle (der letzte, der Moneyball, zählt 2), dazu zwei tiefe Bälle zu 3 Punkten, 30 Sekunden je Duell. Das Ergebnis zählt nur die Treffer-Punkte; „Imp“ = ¼ Treffer-Punkte + ¾ Wurfgüte."};
  }


  // FOOTBALL-GOAL-LINE-STAND (30.11., Konzept docs/design/format-varianten-katalog-29-11.md Abschnitte 1 und 3.2 Punkt 17, Bau und
  // Messung docs/design/football-goalline-bau-30-11.md). Zweites Football-Format neben dem Football-Spiel, Baumuster: Hockey-Shootout
  // und Basketball-Dreier-Shootout (Baupfad vorab, stepFeldspiel spielt ab, Umschlag-Feld, Messhebel).
  //
  // WARUM NEU, NICHT „HAI-GASSE“: die Matrix fuehrt Spirit 25, Torment 16, Health 14, Awareness 11, Will 10, Determination 8, Power 6,
  // Stamina 6, Charisma 4 (Power nur 6). Ein Kraft-Drill wuerde bei Pp durchfallen. Der Goal-Line-Stand liest genau diese Attribute:
  // Spirit = Zusammenspiel der Linie (Blocking-Schema, Wall) und Aufbaeumen, Torment = Haerte des Tackles, Health = Einstecken und
  // Stand ueber vier Versuche, Awareness = den Spielzug lesen und die Luecke finden, Will = durchbeissen am letzten Yard.
  //
  // ABLAUF: je Serie hat eine Seite VIER Versuche (Downs) von der 1- bis 5-Yard-Linie der Gegenseite (Linie je Serie aus rr()). Die
  // andere Seite verteidigt; danach Tausch. Fuenf Serien je Seite, abwechselnd, ZEHN Serien, EIN Feldbild (Angriff immer nach rechts,
  // die Torlinie im Fokus). JEDER Spieler ist in JEDEM Versuch beteiligt: der Laeufer rotiert durch den ganzen Kader, die uebrigen
  // Angreifer blocken (Slot i gegen Slot i), die Verteidiger halten ihre Luecke und tackeln. Ungleiche Kader: Slot-Zuordnung modulo.
  // EIN VERSUCH in drei Stufen: (1) LINIE: je Block ein Duell (Spirit-Schema, Stand, Lesen) -> wer gewinnt, schiebt; (2) DURCHBRUCH:
  // der Laeufer waehlt eine Luecke (Primaerweg: LESEN waehlt die schwaechste Luecke und die Wucht des Tackles bricht durch; Nebenweg:
  // eine saubere Linie traegt ihn auch ohne Wucht), Yards aus Linie + Duell gegen den Tackler; (3) LETZTER YARD: bleibt er weniger als
  // einen Yard vor der Linie stehen, entscheidet BEISSEN gegen den Stand der Wand. ERMUEDUNG: je Versuch einer Serie sinkt die
  // wirksame Staerke aller, STAND (Health) und BEISSEN (Will) bremsen den Abfall.
  // EIN MASS: Team-Score = erzielte Touchdowns, Gleichstand = Remis. Solo-Duelle = Slot i gegen Slot i nach dem eigenen Spielerwert
  // (Impact, ueber das ganze Spiel, die Zahl steht in Tabelle und HUD), Gleichstand = Remis.
  // SPIELERWERT: ¼ gebuchte Leistung + ¾ erwartete (Guete: Siegchance jedes Duells statt des Ausgangs) -- wie im Hockey-Shootout,
  // sonst traegt die Ereigniszahl die Rangtreue nicht. Zufall: dieselbe Saat wie das Feldspiel (rr()), keine neuen Felder an
  // Spielerobjekten (Kanaele und Zaehler in WeakMap/GF, Fingerabdruck).
  // KANAELE (Budget-Methode, Matrix nur gelesen, kein Override; jede Attribut-Zeile verteilt genau ihr Matrixgewicht): LINIE, TACKLE,
  // STAND, LESEN, BEISSEN.
  // ===================================================================================
  const GF_KONSTANTE={
    serien:5, downs:4, linieMin:1, linieMax:5,
    kanal:{LINIE:20,TACKLE:20,STAND:22,LESEN:18,BEISSEN:20},
    rezept:{
      LINIE:{spirit:14,power:4,charisma:2},
      TACKLE:{torment:16,determination:2,power:2},
      STAND:{health:14,stamina:6,determination:2},
      LESEN:{awareness:11,spirit:5,charisma:2},
      BEISSEN:{will:10,spirit:6,determination:4}
    },
    // Mischungen der Duelle (Summe je Zeile 1): Block (Phase 1), Schub von Laeufer/Tackler (Phase 2), Durchhalten/letzter Yard (Phase 3).
    mixBlock:{LINIE:0.40,STAND:0.20,LESEN:0.25,BEISSEN:0.15},
    mixLauf:{TACKLE:0.52,STAND:0.22,LESEN:0.12,BEISSEN:0.14},
    mixTackle:{TACKLE:0.52,STAND:0.22,LESEN:0.12,BEISSEN:0.14},
    mixBeisse:{BEISSEN:0.45,LINIE:0.25,STAND:0.30},
    // Phasengewichte der Guete (Block, Schub, Durchhalten) und Steilheit der Referenz-Siegchance (gegen einen mittleren Gegner).
    wBlock:0.4, wSchub:0.4, wDurch:0.2, refSteil:1.0, kreditSkala:2.5,
    // Steilheiten: Block (je 20 Punkte Unterschied), Laeufer-Duell, Luecke, Linie als Ganzes, Basis der Yards, Streuung, Yards-Referenz.
    blockSteil:1.1, duellSteil:0.55, lueckeSteil:0.45, linieSteil:0.55, muBasis:0.55, sd:1.0, yardNorm:2.3,
    // Letzter Yard: Grenze (Yards), Basis (Logit), Steilheit.
    bisGrenze:1.0, bisBasis:0.0, bisSteil:1.1,
    // Lesen der Luecke: Rauschen der Wahl (kleiner = genauer) je 20 Punkte LESEN-Vorsprung.
    leseRausch:0.9,
    // Ermuedung je Versuch (Punkte), Bremse durch STAND/BEISSEN (je 100 Punkte Mittel).
    mued:3.2, muedSteil:0.020,
    // Realwert-Anteil, Bonus fuer den Touchdown des Laeufers und den Stand am letzten Versuch.
    tdWert:1.5, stoppWert:1.0, punkteAnteil:0.25,
    // Ablauf (Sim-Sekunden): Vorlauf, Aufstellen, Schnappen bis Ende des Laufs, Ergebnis stehen lassen, Wechsel der Serie, Nachlauf.
    minDauer:188, vorlauf:3.0, aufstell:1.7, lauf:2.4, ergebnis:1.8, wechsel:4.0, nachlauf:2.5
  };
  const gfKopie=(r)=>JSON.parse(JSON.stringify(r));
  let GF_REGEL=gfKopie(GF_KONSTANTE);
  // Messhebel: null = Kader-Umschlag; "goalline"/"standard"; `GF_WM_EXPLIZIT` = Wertungsmodus fuer Messungen ("team"|"solo"|null).
  let GF_EXPLIZIT=null, GF_WM_EXPLIZIT=null, GF_JE_SEITE_VORHER=null;
  // Der Zustand des laufenden Goal-Line-Stands (null = Football-Spiel). Mitgesichert in MOTOREN.football.sichern/zurueck.
  let GF=null;
  let GF_SKILL=new WeakMap();
  function gfAn(){
    if(GF_EXPLIZIT!=null)return GF_EXPLIZIT==="goalline";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.footballFormat;
    return f==="goalline";
  }
  function gfWertungsModus(){
    if(GF_WM_EXPLIZIT==="team"||GF_WM_EXPLIZIT==="solo")return GF_WM_EXPLIZIT;
    if(WM_EXPLIZIT&&typeof WM_EXPLIZIT==="object"&&(WM_EXPLIZIT.football==="team"||WM_EXPLIZIT.football==="solo"))return WM_EXPLIZIT.football;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
    return f&&typeof f==="object"&&f.football==="solo"?"solo":"team";
  }
  function gfSkillVon(attr){
    const R=GF_REGEL.rezept, o={};
    for(const k of ["LINIE","TACKLE","STAND","LESEN","BEISSEN"])o[k]=mische({a:attr},R[k]);
    return o;
  }
  // ---- Bildschirm: Angriff immer nach rechts, Torlinie bei GF_XG, ein Yard = GF_YPX Pixel. Seitenlinien unter dem HUD-Band.
  const GF_XG=()=>W*0.78, GF_YPX=()=>W*0.10;
  const gfXY=(yd)=>GF_XG()-yd*GF_YPX();            // Yards vor der Torlinie -> x
  function gfLaneY(i,n){ const top=H*0.28, bot=H*0.76, dy=n>1?Math.min((bot-top)/(n-1),H*0.17):0; return (top+bot)/2+(i-(n-1)/2)*dy; }
  const gfWeg=(u)=>{ let w=GF.wege.get(u); if(!w){ w=[{t:0,x:u.x,y:u.y}]; GF.wege.set(u,w); } return w; };
  function gfGehe(u,t0,t1,x,y){
    const w=gfWeg(u), l=w[w.length-1], a=Math.max(t0,l.t);
    if(Math.hypot(l.x-x,l.y-y)<0.5)return;
    if(a>l.t)w.push({t:a,x:l.x,y:l.y});
    // KEINE UMKEHR (Sichtpruefung 30.11.): wer nach einer Bewegung in die Gegenrichtung muss, geht erst seitlich (Ausweichpunkt
    // von 16 px, 0,22 s), dann weiter -- sonst dreht die Figur im Block-Kontakt und beim Zurueckgehen auf der Stelle um (Zittern).
    let vorher=null; for(let k=w.length-1;k>=1&&!vorher;k--){ const ex=w[k].x-w[k-1].x, ey=w[k].y-w[k-1].y; if(Math.hypot(ex,ey)>0.5)vorher={x:ex,y:ey}; }
    if(vorher&&Math.hypot(vorher.x,vorher.y)>0.5&&t1-a>0.5){
      const dx=x-l.x, dy=y-l.y, dl=Math.hypot(dx,dy), vl=Math.hypot(vorher.x,vorher.y);
      if(dl>12&&(dx*vorher.x+dy*vorher.y)/(dl*vl)<-0.5){
        const seite=l.y>H*0.5?-1:1, tz=a+0.22;
        w.push({t:tz,x:l.x,y:l.y+seite*16});
        w.push({t:Math.max(t1,tz+0.05),x,y});
        return;
      }
    }
    w.push({t:Math.max(t1,a+0.05),x,y});
  }
  function gfPos(u,t){
    const w=GF.wege.get(u);
    if(!w)return {x:u.x,y:u.y,vx:0,vy:0};
    if(t<=w[0].t)return {x:w[0].x,y:w[0].y,vx:0,vy:0};
    for(let i=1;i<w.length;i++){
      const a=w[i-1], b=w[i];
      if(t<=b.t){ const dt=Math.max(1e-6,b.t-a.t), f=(t-a.t)/dt;
        return {x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f, vx:(b.x-a.x)/dt, vy:(b.y-a.y)/dt}; }
    }
    const l=w[w.length-1]; return {x:l.x,y:l.y,vx:0,vy:0};
  }
  // ---- Rechnung eines Versuchs. O = Angriff, D = Verteidigung (Arrays der Spieler), c = Laeufer-Index, rem = Yards bis zur Linie.
  function gfEff(u,mix,belast){
    const sk=GF_SKILL.get(u)||{LINIE:50,TACKLE:50,STAND:50,LESEN:50,BEISSEN:50};
    let s=0; for(const k in mix)s+=sk[k]*mix[k];
    return s-(belast.get(u)||0);
  }
  const gfRef=(S)=>hsSigm((S-50)/20*GF_REGEL.refSteil);
  function gfVersuch(O,D,c,rem,down,belast){
    const R=GF_REGEL, nO=O.length, nD=D.length;
    const bl=[]; // Block-Duelle (Phase 1): Angreifer i gegen Verteidiger i % nD
    const pro=new Array(nD).fill(null);
    for(let i=0;i<nO;i++){
      if(i===c)continue;
      const j=i%nD, o=O[i], d=D[j];
      const m=(gfEff(o,R.mixBlock,belast)-gfEff(d,R.mixBlock,belast))/20;
      const p=hsSigm(m*R.blockSteil), gewinn=rr()<p;
      const e={i,j,o,d,p,gewinn}; bl.push(e); if(!pro[j])pro[j]=e;
    }
    const lane=bl.length?bl.reduce((a,e)=>a+(2*e.p-1),0)/bl.length:0;
    // Luecke waehlen: der Laeufer liest die Verteidiger -- Wert je Luecke = Block-Vorteil (kein Block: -1 = schwach) minus Tackler-Staerke.
    const wert=[];
    for(let g=0;g<nD;g++){
      const e=pro[g], blockV=e?(2*e.p-1):-1;
      wert.push(R.lueckeSteil*blockV-(gfEff(D[g],R.mixTackle,belast)-50)/50*R.duellSteil*0.5);
    }
    const lese=(gfEff(O[c],{LESEN:1},belast)-D.reduce((a,d)=>a+gfEff(d,{LESEN:1},belast),0)/nD)/20;
    let g=0, best=-1e9;
    for(let k=0;k<nD;k++){ const v=wert[k]+hsNormal()*R.leseRausch*Math.exp(-lese*0.9); if(v>best){ best=v; g=k; } }
    const T=D[g];
    // Phase 2, SCHUB: alle schieben (Laeufer und Tackler doppelt) -- der Haufen bewegt sich um den Unterschied der Mittelwerte.
    const sO=O.map((u,i)=>gfEff(u,R.mixLauf,belast)), sD=D.map((u,j)=>gfEff(u,R.mixTackle,belast));
    let a1=0,w1=0; sO.forEach((x,i)=>{ const w=i===c?2:1; a1+=w*(x-50); w1+=w; });
    let a2=0,w2=0; sD.forEach((x,j)=>{ const w=j===g?2:1; a2+=w*(x-50); w2+=w; });
    const dm=(a1/w1-a2/w2)/20;
    const pg=pro[g]?pro[g].p:0;
    const mu=R.muBasis+R.linieSteil*lane+R.lueckeSteil*(2*pg-1)*0.5+R.duellSteil*dm;
    const y=mu+hsNormal()*R.sd;
    const yard=Math.max(-0.8,y);
    let rest=rem-yard, td=false, bisse=null;
    const sDur=(u)=>gfEff(u,R.mixBeisse,belast);
    if(rest<=0){ td=true; }
    else if(rest<R.bisGrenze){
      const sB=sDur(O[c]);
      const sW=D.reduce((a,d)=>a+sDur(d),0)/nD;
      const pB=hsSigm(R.bisBasis+((sB-sW)/20)*R.bisSteil), ok=rr()<pB;
      bisse={p:pB,ok}; if(ok){ td=true; rest=0; }
    }
    // Kredit je Spieler und Versuch: Referenz-Siegchancen der drei Phasen gegen einen MITTLEREN Gegner (die eigene Qualitaet, nicht die
    // des zugeteilten Gegners -- sonst entschiede die Auslosung des Gegners den Rang). Laeufer und Tackler zaehlen im Schub 1,5-fach.
    const kredit=new Map();
    const refVon=(u,schub,i1)=>{
      const sb=gfEff(u,R.mixBlock,belast), sp=schub, sd=sDur(u);
      return gfRef(sb)*R.wBlock+gfRef(sp)*R.wSchub*(i1?1.5:1)+gfRef(sd)*R.wDurch;
    };
    O.forEach((u,i)=>kredit.set(u,refVon(u,sO[i],i===c)*R.kreditSkala));
    D.forEach((u,j)=>kredit.set(u,refVon(u,sD[j],j===g)*R.kreditSkala));
    return {c,g,bl,pro,T,lane,mu,yard,rem,rest:td?0:Math.max(0.25,rest),td,bisse,down,pg,dm,kredit};
  }
  // ---- Bau: die ganze Partie vorab, mit Zeitstempeln und Wegen. Ereignisse (GF.ereignisse) buchen beim Abspielen (gezeigt = gebucht).
  function gfBauen(){
    const R=GF_REGEL;
    GF={wege:new Map(),zahl:new Map(),serien:[],ereignisse:[],zeiger:0,dauer:0,
      n:Math.max(FSTEAM[0].length,FSTEAM[1].length),wertung:gfWertungsModus(),td:[0,0]};
    const A=FSTEAM[0], B=FSTEAM[1], alle=[...A,...B];
    for(const u of alle){ GF.zahl.set(u,{versuche:0,bloecke:0,blockSiege:0,xBlock:0,laeufe:0,yards:0,xYards:0,tds:0,tackles:0,stopps:0,xStopp:0,
      bisse:0,bisseOk:0,xBisse:0,wand:0,xWand:0,real:0,erw:0}); gfWeg(u); }
    let t=0;
    const belast=new Map();
    const nSerien=R.serien*2;
    for(let s=0;s<nSerien;s++){
      const off=s%2, O=FSTEAM[off], D=FSTEAM[1-off];
      const linie=R.linieMin+Math.floor(rr()*(R.linieMax-R.linieMin+1)); // 1..5 Yards bis zur Torlinie
      const serie={nr:s,seite:off,linie,t0:t,versuche:[],td:false,ende:0};
      belast.clear();
      let rem=linie;
      for(let d=1;d<=R.downs;d++){
        const c=((Math.floor(s/2)*R.downs+d-1)+(off?1:0))%O.length; // Laeufer rotiert durch den ganzen Kader
        const aufstell=d===1?(s===0?R.vorlauf:R.wechsel):R.aufstell;
        const v=gfVersuch(O,D,c,rem,d,belast);
        v.serie=s; v.seite=off; v.t0=t; v.tSnap=t+aufstell+0.35; v.tEnde=v.tSnap+R.lauf; v.tFertig=v.tEnde+R.ergebnis;
        v.O=O; v.D=D; v.letzter=(d===R.downs)||v.td;
        gfBahn(v);
        serie.versuche.push(v); GF.ereignisse.push(v);
        t=v.tFertig;
        // Ermuedung: alle Beteiligten, je nach STAND/BEISSEN.
        for(const u of [...O,...D]){
          const sk=GF_SKILL.get(u)||{STAND:50,BEISSEN:50};
          const fak=hsKl(1-(((sk.STAND-50)+(sk.BEISSEN-50))/2)*R.muedSteil*2,0.3,1.8);
          belast.set(u,(belast.get(u)||0)+R.mued*fak);
        }
        if(v.td)serie.td=true;
        if(v.letzter)break;
        rem=v.rest;
      }
      serie.ende=t; GF.serien.push(serie);
    }
    // MINDESTDAUER (Spieldauer-Zielband mindestens 3 Minuten): ist die Partie kuerzer (viele fruehe Touchdowns), wird die Pause beim Wechsel
    // jeder Serie verlaengert -- reine Anzeige-Zeit, die Rechnung (rr(), Wertung) bleibt unberuehrt.
    if(t+R.nachlauf<R.minDauer&&GF.serien.length>1){
      const extra=(R.minDauer-t-R.nachlauf)/(GF.serien.length-1);
      let shift=0;
      for(const se of GF.serien){
        if(se.nr>0)shift+=extra;
        se.t0+=shift; se.ende+=shift;
        for(const v of se.versuche){ v.t0+=shift; v.tSnap+=shift; v.tEnde+=shift; v.tFertig+=shift; }
      }
      t+=shift;
    }
    gfZeitplanWege();
    GF.dauer=t+R.nachlauf;
    fsPunkte=[0,0];
    for(const u of alle){ const p=gfPos(u,0); u.x=p.x; u.y=p.y; }
  }
  // Formation je Versuch: Positionen vor dem Schnappen, im Kontakt und am Ende des Laufs; die Wege legt gfZeitplanWege.
  function gfBahn(v){
    const nO=v.O.length, nD=v.D.length, xb=gfXY(v.rem), yp=GF_YPX();
    const lO=(i)=>gfLaneY(i,nO), lD=(j)=>gfLaneY(j,nD);
    v.form=[];
    for(let i=0;i<nO;i++){
      const u=v.O[i];
      v.form.push({u,x:i===v.c?xb-yp*2.2:xb-yp*0.7,y:lO(i)});
    }
    for(let j=0;j<nD;j++)v.form.push({u:v.D[j],x:xb+yp*(0.55+(j%2)*0.18),y:lD(j)});
    // Kontakt: Block-Gewinner schiebt (Angreifer nach vorn / Verteidiger zurueck), Verlierer weicht.
    v.kontakt=[];
    for(const e of v.bl){
      const s=e.gewinn?1:-1;
      v.kontakt.push({u:e.o,x:xb-yp*0.1+s*yp*0.22,y:lO(e.i)},{u:e.d,x:xb+yp*0.35+s*yp*0.22,y:lD(e.j)});
    }
    for(let j=0;j<nD;j++){
      if(v.pro[j]||j===v.g)continue;
      v.kontakt.push({u:v.D[j],x:xb+yp*0.45,y:lD(j)}); // wer nicht blockt, rueckt nach (Verfolger)
    }
    // LUECKE ZWISCHEN DEN LANES: der Laeufer laeuft zwischen zwei Verteidiger-Lanes durch (halber Lane-Abstand zur Seite seiner Startlane), nicht
    // durch die Figuren der Lane selbst -- so steht er neben Block-Paar und Tackler, nie auf ihnen.
    const sp=nD>1?lD(1)-lD(0):0;
    let dir=lO(v.c)>=lD(v.g)?1:-1; if(v.g===nD-1)dir=-1; if(v.g===0)dir=1;
    const yEnd=lD(v.g)+dir*sp*0.5;
    v.hand={x:xb-yp*0.8,y:lO(v.c)*0.35+yEnd*0.65};
    const xEnd=v.td?gfXY(-1.2):xb+v.yard*yp;
    v.ziel={x:xEnd,y:yEnd};
    v.tackleZiel={x:v.td?gfXY(-0.4):xEnd+yp*0.45,y:yEnd};
    v.ballX0=xb; v.ballX1=xEnd;
  }
  // Wege: jeder Versuch legt fuer alle Spieler Segmente (Aufstellen, Kontakt, Lauf). Beim Wechsel der Serie laufen die Seiten ueber einen
  // Zwischenpunkt aneinander vorbei (kein Durchlaufen).
  function gfZeitplanWege(){
    for(const serie of GF.serien){
      serie.versuche.forEach((v,idx)=>{
        const tA0=v.t0, tA1=v.tSnap-0.25;
        for(const f of v.form){
          if(idx===0){
            const w=gfWeg(f.u), l=w[w.length-1];
            const dy=(f.u.side===serie.seite?1:-1)*H*0.045;
            const mx=(l.x+f.x)/2, tm=tA0+(tA1-tA0)*0.5;
            gfGehe(f.u,tA0,tm,mx,Math.max(H*0.14,Math.min(H*0.93,(l.y+f.y)/2+dy)));
            gfGehe(f.u,tm,tA1,f.x,f.y);
          } else gfGehe(f.u,tA0,tA1,f.x,f.y);
        }
        for(const k of v.kontakt)gfGehe(k.u,v.tSnap,v.tSnap+0.55,k.x,k.y);
        const cu=v.O[v.c];
        gfGehe(cu,v.tSnap,v.tSnap+0.7,v.hand.x,v.hand.y);
        gfGehe(cu,v.tSnap+0.7,v.tEnde,v.ziel.x,v.ziel.y);
        gfGehe(v.T,v.tSnap+0.55,v.tEnde,v.tackleZiel.x,v.tackleZiel.y);
      });
    }
  }
  // ---- Buchung beim Abspielen: ein Versuch wird verbucht, wenn sein Ergebnis steht (tEnde).
  function gfVerbucheBis(t){
    while(GF.zeiger<GF.ereignisse.length&&GF.ereignisse[GF.zeiger].tEnde<=t+1e-9){
      const v=GF.ereignisse[GF.zeiger++], R=GF_REGEL;
      const yR=hsKl(v.yard/R.yardNorm,0,1);
      const bisJa=v.bisse?(v.bisse.ok?1:0):0.5;
      for(const u of [...v.O,...v.D]){ const z=GF.zahl.get(u); if(z){ z.versuche++; z.erw+=v.kredit.get(u)||0; } }
      const matched=new Set();
      for(const e of v.bl){
        const a=GF.zahl.get(e.o), b=GF.zahl.get(e.d);
        a.bloecke++; b.bloecke++; a.xBlock+=e.p; b.xBlock+=1-e.p; matched.add(e.o); matched.add(e.d);
        if(e.gewinn)a.blockSiege++; else b.blockSiege++;
        a.real+=R.wBlock*R.kreditSkala*(e.gewinn?1:0); b.real+=R.wBlock*R.kreditSkala*(e.gewinn?0:1);
      }
      for(const u of [...v.O,...v.D]){ if(!matched.has(u)){ const z=GF.zahl.get(u); z.real+=R.wBlock*R.kreditSkala*0.5; } }
      // Schub und Durchhalten: realisierter Raumgewinn bzw. Ausgang des letzten Yards, gleich fuer alle einer Seite.
      for(const u of v.O){ const z=GF.zahl.get(u); z.real+=R.kreditSkala*(R.wSchub*yR+R.wDurch*bisJa); }
      for(const u of v.D){ const z=GF.zahl.get(u); z.real+=R.kreditSkala*(R.wSchub*(1-yR)+R.wDurch*(1-bisJa)); }
      const cz=GF.zahl.get(v.O[v.c]), tz=GF.zahl.get(v.T);
      cz.laeufe++; cz.yards+=v.yard; cz.xYards+=v.mu;
      if(!v.td&&v.yard<1)tz.tackles++;
      if(v.bisse){
        cz.bisse++; cz.xBisse+=v.bisse.p; if(v.bisse.ok)cz.bisseOk++;
        for(const d of v.D){ const z=GF.zahl.get(d); z.wand++; z.xWand+=(1-v.bisse.p); }
      }
      if(v.td){ cz.tds++; cz.real+=R.tdWert; GF.td[v.seite]++; fsPunkte[v.seite]++; }
      else if(v.letzter){ tz.stopps++; tz.real+=R.stoppWert; }
      if(!stumm){
        const rest=v.rem-Math.max(0,v.yard);
        if(v.td)feed(v.seite,v.O[v.c].n+" bricht durch — Touchdown!",true,undefined,"tor");
        else if(v.letzter)feed(1-v.seite,"Goal-Line-Stand! "+v.T.n+" hält die Linie.",true,undefined,"tor");
        else feedRoutine(v.seite,v.O[v.c].n+" kommt auf "+hsKomma(Math.max(0.25,rest))+" Yard heran ("+v.down+". Versuch).");
      }
    }
  }
  function gfWertTeile(u){
    const z=GF&&GF.zahl.get(u);
    if(!z)return null;
    const a=GF_REGEL.punkteAnteil;
    return {real:z.real,guete:z.erw,wert:a*z.real+(1-a)*z.erw};
  }
  function gfWert(u){ const t=gfWertTeile(u); return t?t.wert:0; }
  // Duelle: Slot i gegen Slot i nach dem Impact (auf eine Nachkommastelle, wie in der Tabelle). Entschieden erst am Spielende.
  function gfDuelle(){
    if(!GF)return [];
    const A=FSTEAM[0], B=FSTEAM[1], aus=[], n=Math.min(A.length,B.length);
    for(let i=0;i<n;i++){
      const a=A[i], b=B[i];
      aus.push({art:"slot",i,a,b,stand:[Math.round(gfWert(a)*10)/10,Math.round(gfWert(b)*10)/10],fertig:done,begonnen:fsT>0,dran:false});
    }
    return aus;
  }
  function gfSeiten(){
    if(!GF)return [fsPunkte[0],fsPunkte[1]];
    if(GF.wertung!=="solo")return [GF.td[0],GF.td[1]];
    let pa=0,pb=0;
    for(const d of gfDuelle()){
      if(!done&&!d.fertig)continue;
      const [x,y]=d.stand, r=x>y?1:x<y?0:0.5;
      pa+=r; pb+=1-r;
    }
    return [pa,pb];
  }
  function stepGoalline(dt){
    if(done){ gfFigurenSetzen(); return; }
    fsT+=dt;
    gfVerbucheBis(fsT);
    gfFigurenSetzen();
    if(fsT>=GF.dauer){ gfVerbucheBis(Infinity); done=true; }
  }
  function gfVersuchJetzt(t){
    if(!GF||!GF.ereignisse.length)return null;
    for(const v of GF.ereignisse)if(t<v.tFertig)return v;
    return GF.ereignisse[GF.ereignisse.length-1];
  }
  function gfFigurenSetzen(){
    if(!GF)return;
    const tt=fsT, v=gfVersuchJetzt(tt);
    for(const team of FSTEAM)for(const u of team){
      const p=gfPos(u,tt);
      u.x=p.x; u.y=p.y;
      const geht=Math.abs(p.vx)+Math.abs(p.vy)>=3;
      const angriffTeam=v&&u.side===v.seite;
      u.vx=geht?p.vx:(angriffTeam?0.5:-0.5); u.vy=geht?p.vy:0;
      u.vizArt=null; u.vizArtProg=0;
    }
    if(!v)return;
    const k0=v.tSnap+0.45, k1=v.tEnde;
    if(tt>=k0&&tt<=k1+0.2){
      const pr=hsKl((tt-k0)/(k1+0.2-k0),0,1);
      for(const e of v.bl){ e.o.vizArt="angriff"; e.o.vizArtProg=pr; e.d.vizArt="angriff"; e.d.vizArtProg=pr; }
      v.T.vizArt="angriff"; v.T.vizArtProg=hsKl((tt-(v.tEnde-0.7))/0.9,0,1);
    }
    if(!v.td&&tt>=v.tEnde&&tt<=v.tEnde+0.9){ const cu=v.O[v.c]; cu.vizArt="treffer"; cu.vizArtProg=hsKl((tt-v.tEnde)/0.9,0,1); }
  }
  
  // ===================================================================================
  // FOOTBALL-GOAL-LINE-STAND -- ANZEIGE (30.11.). Reine Zeichnung aus GF (Wege, Versuche, Zaehler), kein rr(), kein Schreiben in die
  // Wertung. EIN festes Feldbild: die Torlinie rechts im Fokus, der Angriff laeuft immer nach rechts, die Verteidigung steht davor;
  // die Seiten tauschen je Serie. Boden: die Football-Kulisse, darueber ein Rasenband mit Yard-Linien. Figuren nur mit den
  // Basis-Animationen walk / angriff / treffer. HUD unten in der Leinwand (Serie, Versuche, Yards), Stand und Spielerkarten zeigt das
  // Arena-HUD des Hosts (hudErlebnis).
  // ===================================================================================
  function gfSerieJetzt(t){
    if(!GF||!GF.serien.length)return null;
    for(const s of GF.serien)if(t<s.ende)return s;
    return GF.serien[GF.serien.length-1];
  }
  function gfBall(x,y,r){
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle="#8b4a1f"; ctx.beginPath(); ctx.ellipse(0,0,r*1.45,r*0.85,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#f3e6d3"; ctx.lineWidth=Math.max(1,r*0.2);
    ctx.beginPath(); ctx.ellipse(0,0,r*1.45,r*0.85,0,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r*0.5,0); ctx.lineTo(r*0.5,0); ctx.stroke();
    ctx.restore();
  }
  function gfFeldZeichnen(v){
    const xg=GF_XG(), yp=GF_YPX(), top=H*0.11, bot=H*0.80;
    // Rasenband ueber der Kulisse (die Kulisse bleibt an den Raendern als Tribuene sichtbar).
    ctx.save();
    const g=ctx.createLinearGradient(0,top,0,bot); g.addColorStop(0,"#2c5a2a"); g.addColorStop(1,"#244c24");
    ctx.fillStyle=g; ctx.fillRect(W*0.03,top,W*0.94,bot-top);
    for(let i=-30;i<10;i++){ const x=xg+i*yp*2; if(i%2===0){ ctx.fillStyle="rgba(255,255,255,.035)"; ctx.fillRect(x,top,yp*2,bot-top); } }
    // Endzone rechts in der Farbe der angreifenden Seite.
    const farbe=v?(v.seite===0?css("--home"):css("--away")):"#3a5a8a";
    ctx.globalAlpha=0.30; ctx.fillStyle=farbe; ctx.fillRect(xg,top,W*0.97-xg,bot-top); ctx.globalAlpha=1;
    // Yard-Linien (jeder Yard dezent, 5 kraeftiger), Zahlen = Yards bis zur Torlinie.
    ctx.strokeStyle="rgba(255,255,255,.16)"; ctx.lineWidth=1;
    for(let y=1;y<=14;y++){ const x=xg-y*yp; if(x<W*0.03)break; ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bot); ctx.stroke(); }
    ctx.strokeStyle="rgba(255,255,255,.42)"; ctx.lineWidth=2;
    for(const y of [5,10]){ const x=xg-y*yp; ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bot); ctx.stroke(); }
    // Torlinie.
    ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(xg,top); ctx.lineTo(xg,bot); ctx.stroke();
    ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=2; ctx.strokeRect(W*0.03,top,W*0.94,bot-top);
    ctx.restore();
    for(let y=1;y<=5;y++)hsText(String(y),xg-y*yp,bot+11,{px:11,farbe:"rgba(255,255,255,.7)",gewicht:"800"});
    hsText("TORLINIE",xg,top-8,{px:8.5,farbe:"#fff",gewicht:"800"});
    hsText("ENDZONE",xg+(W*0.97-xg)/2,(top+bot)/2,{px:22,haus:true,gewicht:"400",farbe:"rgba(255,255,255,.35)"});
    // Torstange hinten in der Endzone.
    ctx.save(); ctx.strokeStyle="#f2c94c"; ctx.lineWidth=4; const px=W*0.955, cy=(top+bot)/2;
    ctx.beginPath(); ctx.moveTo(px,cy-34); ctx.lineTo(px,cy+34); ctx.moveTo(px,cy-34); ctx.lineTo(px+12,cy-58); ctx.moveTo(px,cy+34); ctx.lineTo(px+12,cy+58); ctx.stroke(); ctx.restore();
  }
  function zeichneGoalline(){
    if(!GF)return;
    const tt=fsT, v=gfVersuchJetzt(tt), serie=gfSerieJetzt(tt), R=GF_REGEL, yp=GF_YPX();
    kulisseZeichnen();
    gfFeldZeichnen(v);
    // Ball und Linie des Schnappens (blau) -- der Ball liegt am Schnappen, folgt dem Laeufer, bleibt am Ende des Laufs liegen.
    let ball=null;
    if(v){
      const tH=v.tSnap+0.7, cu=v.O[v.c];
      const yMitte=gfLaneY((v.O.length-1)/2,v.O.length);
      if(tt<v.tSnap)ball={x:v.ballX0,y:yMitte};
      else if(tt<tH)ball={x:v.ballX0-yp*0.4,y:yMitte};
      else if(tt<v.tEnde+0.01)ball={x:cu.x+8,y:cu.y+14};
      else ball={x:v.ziel.x+6,y:v.ziel.y+14};
      ctx.save(); ctx.strokeStyle="rgba(95,179,255,.85)"; ctx.lineWidth=3; ctx.setLineDash([7,5]);
      ctx.beginPath(); ctx.moveTo(v.ballX0,H*0.11); ctx.lineTo(v.ballX0,H*0.80); ctx.stroke(); ctx.restore();
    }
    // Figuren nach Tiefe.
    const alle=[...FSTEAM[0],...FSTEAM[1]].sort((a,b)=>a.y-b.y);
    for(const u of alle){
      const farbe=u.side===0?css("--home"):css("--away");
      const imAngriff=v&&u.side===v.seite, laeufer=v&&v.O[v.c]===u&&tt>=v.t0;
      ctx.save(); ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(u.x,u.y+20,13,4,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      if(laeufer){ ctx.save(); ctx.strokeStyle="#f2c94c"; ctx.lineWidth=2.5; ctx.globalAlpha=0.95; ctx.beginPath(); ctx.ellipse(u.x,u.y+24,22,8,0,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.translate(u.x,u.y); ctx.scale(1.15,1.15); ctx.translate(-u.x,-u.y); zeichneSprite(ctx,u,u.x,u.y,true); ctx.restore();
      // Name: Angreifer links der Figur (rechtsbuendig), Verteidiger rechts -- so ueberlappen die Schilder beider Linien nicht.
      const nm=u.n.length>13?u.n.slice(0,12)+"…":u.n;
      hsText((laeufer?"► ":"")+nm,u.x+(imAngriff?-22:22),u.y+20,{px:8.5,haus:true,gewicht:"400",farbe:"#fff",ausrichtung:imAngriff?"right":"left",
        box:laeufer?"rgba(17,24,35,.9)":"rgba(17,24,35,.6)",rand:laeufer?farbe:null,pad:3});
    }
    if(ball)gfBall(ball.x,ball.y,5.5);
    // Rufe: Raumgewinn nach dem Lauf, Touchdown, Stand.
    if(v&&tt>=v.tEnde&&tt<v.tFertig){
      const rest=v.rem-Math.max(0,v.yard);
      let txt, box, farbeT="#fff";
      if(v.td){ txt="TOUCHDOWN!"; box="rgba(160,22,22,.94)"; farbeT="#ffd76b"; }
      else if(v.letzter){ txt="GOAL-LINE-STAND!"; box="rgba(38,86,182,.94)"; }
      else { txt=v.yard>=0.05?"+"+hsKomma(v.yard)+" Yd":(v.yard<=-0.05?hsKomma(v.yard)+" Yd":"gestoppt"); box="rgba(17,24,35,.9)"; }
      hsText(txt,W*0.30,H*0.46,{px:v.td||v.letzter?21:15,haus:true,gewicht:"400",farbe:farbeT,box,pad:9});
    }
    gfZeichneHud(v,serie,tt);
  }
  // HUD IN DER LEINWAND (unten): Serie n von 10, wer angreift, Versuchs-Punkte 1 bis 4, Yards bis zur Linie, Serienleiste mit allen
  // zehn Serien (Touchdown gruen, Stand rot, offen grau), Laeufer und sein Weg. Gezeigt = gebucht: Serien-Ergebnisse stehen erst nach
  // dem letzten Versuch der Serie in der Leiste.
  function gfZeichneHud(v,serie,tt){
    if(!v||!serie)return;
    const R=GF_REGEL, y0=H-62, h=54, x0=W*0.06, x1=W*0.94;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.88)";
    if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x0,y0,x1-x0,h,7); ctx.fill(); } else ctx.fillRect(x0,y0,x1-x0,h);
    ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1; ctx.stroke();
    ctx.restore();
    const farbe=serie.seite===0?css("--home"):css("--away");
    const teamName=(VEREIN[serie.seite]&&VEREIN[serie.seite].name)?VEREIN[serie.seite].name:(serie.seite===0?"Heim":"Gast");
    const nS=GF.serien.length;
    hsText("SERIE "+(serie.nr+1)+" VON "+nS+" · ANGRIFF",x0+14,y0+11,{ausrichtung:"left",px:8.5,farbe:farbe,gewicht:"800"});
    hsText(teamName,x0+14,y0+28,{ausrichtung:"left",px:14,haus:true,gewicht:"400"});
    // Versuchs-Punkte
    for(let d=1;d<=R.downs;d++){
      const dv=serie.versuche[d-1], x=x0+14+(d-1)*30, y=y0+43;
      const fertig=dv&&tt>=dv.tEnde, aktiv=v===dv&&!fertig;
      ctx.save(); ctx.beginPath(); ctx.arc(x+8,y,8,0,Math.PI*2);
      ctx.fillStyle=fertig?(dv.td?"#2ea043":"rgba(255,255,255,.18)"):aktiv?farbe:"rgba(255,255,255,.07)"; ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=1; ctx.stroke(); ctx.restore();
      hsText(String(d),x+8,y,{px:9,gewicht:"800",farbe:fertig||aktiv?"#fff":"#7f8a99"});
    }
    // Yards bis zur Linie und Laeufer
    const nach=tt>=v.tEnde?v.rest:v.rem;
    const cx=x0+190;
    hsText(v.letzter&&tt>=v.tEnde?(v.td?"TOUCHDOWN":"STAND"):v.down+". VERSUCH",cx,y0+11,{ausrichtung:"left",px:8.5,farbe:"#9aa6b5",gewicht:"800"});
    hsText(v.td&&tt>=v.tEnde?"in der Endzone":hsKomma(nach)+" Yd zur Linie",cx,y0+28,{ausrichtung:"left",px:15,gewicht:"800",farbe:"#fff"});
    const cu=v.O[v.c], zc=GF.zahl.get(cu)||{};
    hsText("Läufer "+cu.n+" · "+(zc.yards>=0?"+":"")+hsKomma(zc.yards||0)+" Yd · "+(zc.tds||0)+" TD",cx,y0+44,{ausrichtung:"left",px:9.5,farbe:"#c3ccd8",gewicht:"600"});
    // Serienleiste: ein Feld je Serie.
    const sx0=x0+420, fw=Math.min(42,(x1-sx0-170)/nS-3);
    hsText("SERIEN",sx0,y0+10,{ausrichtung:"left",px:7.5,farbe:"#9aa6b5",gewicht:"800"});
    for(let i=0;i<nS;i++){
      const s=GF.serien[i], x=sx0+i*(fw+3), fertig=tt>=s.ende, lauf=s===serie&&!fertig;
      const sf=s.seite===0?css("--home"):css("--away");
      ctx.save(); ctx.fillStyle=fertig?(s.td?"rgba(46,160,67,.55)":"rgba(226,104,95,.40)"):lauf?"rgba(255,255,255,.18)":"rgba(255,255,255,.05)";
      ctx.fillRect(x,y0+16,fw,30); ctx.fillStyle=sf; ctx.fillRect(x,y0+16,fw,3); ctx.restore();
      hsText(fertig?(s.td?"TD":"×"):String(s.linie)+"yd",x+fw/2,y0+34,{px:fertig?11:9,gewicht:"800",farbe:fertig?(s.td?"#7ee08a":"#f0a9a3"):"#9aa6b5"});
    }
    // Stand
    const st=fsStand();
    hsText(GF.td[0]+" : "+GF.td[1],x1-70,y0+20,{px:22,gewicht:"800",farbe:"#fff"});
    hsText("TOUCHDOWNS",x1-70,y0+40,{px:7.5,farbe:"#9aa6b5",gewicht:"800"});
  }
  // Kopfzeile der Motor-Seite (#score/#clock/#phase) und Endstand. Gezeigt = gebucht: der Stand ist gfSeiten().
  function gfUpdateHud(){
    const v=gfVersuchJetzt(fsT), serie=gfSerieJetzt(fsT);
    const clock=document.getElementById("clock");
    if(clock)clock.textContent=done?"Goal-Line-Stand · Ende":serie&&v?("Serie "+(serie.nr+1)+" von "+GF.serien.length+" · "+v.down+". Versuch"):"Goal-Line-Stand";
    const ph=document.getElementById("phase"); if(ph)ph.textContent=done?"beendet":(running?"läuft":"bereit");
    if(done){ const pl=document.getElementById("play"); if(pl)pl.textContent="Vorbei"; }
    const st=fsStand();
    const sc=document.getElementById("score");
    if(sc)sc.textContent=st.text+(GF.wertung==="solo"?" (Touchdowns "+GF.td[0]+" : "+GF.td[1]+")":"");
    const m=Math.max(1,st.a,st.b);
    const tl=document.getElementById("thpL"), tr=document.getElementById("thpR");
    if(tl)tl.style.width=(st.a/m*100)+"%"; if(tr)tr.style.width=(st.b/m*100)+"%";
    const sd=document.querySelector(".hpbars .sd");
    if(sd)sd.textContent="Football · Goal-Line-Stand · "+WM_TEXT[GF.wertung];
    const kls=document.getElementById("klsuffix"); if(kls)kls.textContent=GF.wertung==="solo"?"Duelle":"Touchdowns";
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
  // Live-Tabelle und Endstand: jede Zahl aus GF.zahl (dieselben Zaehler wie der Spielerwert, gezeigt = gebucht).
  function WERTUNG_FOOTBALL_GOALLINE(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:false,
      z:GF.zahl.get(u)||{},imp:feldspielWert(u,"football")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"td", kopf:"TD", top:true, titel:"Touchdowns als Läufer -- das zählt für das Ergebnis (Team-Score)", wert:z=>z.z.tds||0},
        {id:"lf", kopf:"Lf", titel:"Läufe (Versuche als Ballträger)", wert:z=>z.z.laeufe||null},
        {id:"yd", kopf:"Yd", titel:"Yards als Läufer (Raumgewinn, Verluste zählen negativ)", wert:z=>z.z.laeufe?z.z.yards:null, fmt:v=>v.toFixed(1)},
        {id:"bl", kopf:"Bl", titel:"Blocks (Linie): gewonnene / alle Duelle, Angriff und Verteidigung", wert:z=>z.z.bloecke?(z.z.blockSiege+"/"+z.z.bloecke):null},
        {id:"stp", kopf:"St", titel:"Stände: letzter Versuch der Serie gehalten (Tackle am letzten Down)", wert:z=>z.z.stopps||null},
        {id:"bi", kopf:"Bi", titel:"Durchbeißen am letzten Yard (Läufer): geschafft / versucht; als Wand: gehalten", wert:z=>z.z.bisse?(z.z.bisseOk+"/"+z.z.bisse):null},
        {id:"gue", kopf:"Güte", top:true, titel:"erwartete Leistung aus den Siegchancen jedes Duells (Block, Lauf, Tackle, letzter Yard) -- fließt in den Spielerwert, nicht ins Ergebnis", wert:z=>z.z.erw||null, fmt:v=>v.toFixed(1)},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: ¼ gebuchte Leistung + ¾ Güte", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Goal-Line-Stand: zehn Serien zu vier Versuchen an der Torlinie (1 bis 5 Yards), jeder Spieler blockt, verteidigt oder läuft in jedem Versuch. Das Ergebnis zählt nur die Touchdowns; „Imp“ = ¼ gebuchte Leistung + ¾ Güte."};
  }
