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
    // MATRIX-STAND max30 (31.12.): Speed 0 -> 6, Spirit 25 -> 19, sonst wie `rezept` (Summe je Attribut = Matrixzeile).
    rezeptMax30:{
      LINIE:{spirit:10,speed:4,power:4,charisma:2},
      TACKLE:{torment:16,speed:2,determination:2,power:2},
      STAND:{health:14,stamina:6,determination:2},
      LESEN:{awareness:11,spirit:4,charisma:2},
      BEISSEN:{will:10,spirit:5,determination:4}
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
    const R=matrixRezept(GF_REGEL), o={};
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
    fbVmGoallineStart();   // 33-06: angeschlagen ins Spiel
    for(let s=0;s<nSerien;s++){
      const off=s%2; let O=fbVmTeam(off), D=fbVmTeam(1-off);
      const linie=R.linieMin+Math.floor(rr()*(R.linieMax-R.linieMin+1)); // 1..5 Yards bis zur Torlinie
      const serie={nr:s,seite:off,linie,t0:t,versuche:[],td:false,ende:0};
      belast.clear();
      let rem=linie;
      for(let d=1;d<=R.downs;d++){
        O=fbVmTeam(off); D=fbVmTeam(1-off);
        const c=((Math.floor(s/2)*R.downs+d-1)+(off?1:0))%O.length; // Laeufer rotiert durch den ganzen Kader
        const aufstell=d===1?(s===0?R.vorlauf:R.wechsel):R.aufstell;
        const v=gfVersuch(O,D,c,rem,d,belast);
        v.serie=s; v.seite=off; v.t0=t; v.tSnap=t+aufstell+0.35; v.tEnde=v.tSnap+R.lauf; v.tFertig=v.tEnde+R.ergebnis;
        v.O=O; v.D=D; v.letzter=(d===R.downs)||v.td;
        gfBahn(v);
        fbVmGoalline(v,(s+(d-1)/R.downs)/nSerien);   // 33-06: Verletzungs-Moment dieses Versuchs (Pause nach dem Lauf)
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
  //
  // KONTAKT STATT NEBENEINANDERSTEHEN (07.12., Chris zu Spieltag 1: „sehe keinen football? und kaum interaktion“, „die leute stehen einfach
  // nur voreinander, die müssten sich bewegen tacklen aufhalten prügeln etc“). Vorher rueckte ein Block-Paar beim Schnappen nur um 0,22 Yard
  // (rund 2 % der Bildbreite), Laeufer und Tackler trafen sich erst im letzten Bild, niemand fiel. Jetzt, in denselben Zeitfenstern (tSnap,
  // tEnde, tFertig unveraendert, also gleiche Spieldauer und gleicher Buchungszeitpunkt):
  //   1. PRALL: beide Linien springen beim Schnappen aufeinander zu und stehen Brust an Brust (GF_ZEIG.prall, kontaktX).
  //   2. SCHIEBEN: wer seinen Block gewinnt (e.gewinn, schon gerechnet), schiebt das Paar in Stoessen ueber die Linie (GF_ZEIG.schub), mit
  //      Gerangel (seitliches Zerren, deterministisch aus Sinus, KEIN rr()); der Verlierer wird am Ende zurueckgeworfen (Treffer-Pose, Kippen).
  //   3. TACKLE: der Tackler loest sich (falls er im Block steht) und trifft den Laeufer schon GF_ZEIG.tackleVor Sekunden vor dem Ende. Gestoppt:
  //      er treibt den Laeufer auf den gebuchten Punkt zurueck, der Laeufer geht zu Boden und bleibt bis zum naechsten Aufstellen liegen.
  //      Touchdown: der Laeufer bricht durch, der Tackler rutscht ab und faellt.
  //   4. VERFOLGER: freie Verteidiger laufen auf den Haufen zu.
  // Die gebuchten Endpunkte (v.ziel, Raumgewinn) bleiben dieselben -- gezeigt = gebucht. Rein zeichnend: keine Zufallszahl, nichts an der
  // Rechnung, keine neuen Felder an Spielerobjekten (Kippwinkel in GF_KIPPE, einer WeakMap; Rollen je Versuch am Versuchsobjekt).
  const GF_ZEIG={snap:0.42, prall:0.28, kontaktX:13, schub:0.55, stoss:0.32, rangel:6, tackleVor:0.8, loesen:0.5,
    liegt:1.38, wirft:0.34, aufstehen:0.45, blockTakt:0.5};
  let GF_KIPPE=new WeakMap();
  const gfSetze=(u,t,x,y)=>{ const w=gfWeg(u), l=w[w.length-1]; if(t>l.t+1e-6)w.push({t,x,y}); };
  // Schiebe-Weg eines Paares: von (x0) um dx in Stoessen, mit Zerren in x und y. k = Paar-Nummer (Phase des Gerangels).
  function gfSchiebeWeg(ua,ub,t0,t1,xa,xb2,ya,yb,dx,k){
    const Z=GF_ZEIG, n=Math.max(2,Math.round((t1-t0)/Z.stoss));
    for(let i=1;i<=n;i++){
      const p=i/n, t=t0+(t1-t0)*p;
      const vor=dx*(1-Math.pow(1-p,1.6)), zx=i<n?Z.rangel*Math.sin(i*2.3+k*1.7):0, zy=i<n?Z.rangel*0.6*Math.sin(i*1.9+k*2.9):0;
      gfSetze(ua,t,xa+vor+zx,ya+zy);
      if(ub)gfSetze(ub,t,xb2+vor+zx,yb+zy);
    }
  }
  function gfZeitplanWege(){
    const Z=GF_ZEIG, yp=GF_YPX(), kx=Z.kontaktX;
    let vorher=null;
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
        v.vorher=vorher; vorher=v;
        // Stillstand bis zum Snap (kein Fehlstart): jeder steht in seiner Formation, bis der Ball geschnappt ist.
        for(const f of v.form)gfSetze(f.u,v.tSnap,f.x,f.y);
        const nO=v.O.length, nD=v.D.length, cu=v.O[v.c], T=v.T, xb=gfXY(v.rem);
        const fo=new Map(v.form.map(f=>[f.u,f]));
        // DER SNAP: der Angreifer naechst der Feldmitte (nicht der Laeufer) steht ueber dem Ball und schnappt ihn nach hinten.
        const yM=gfLaneY((nO-1)/2,nO); let zi=-1, zd=1e9;
        for(let i=0;i<nO;i++){ if(i===v.c)continue; const d=Math.abs(gfLaneY(i,nO)-yM); if(d<zd){ zd=d; zi=i; } }
        const fz=zi>=0?fo.get(v.O[zi]):null;
        v.snapVon=fz?{x:fz.x+yp*0.36,y:fz.y+14}:{x:xb,y:yM+14};
        const rolle=new Map(); v.rolle=rolle;
        const tP=v.tSnap+Z.prall, tK=Math.max(v.tSnap+1.0,v.tEnde-Z.tackleVor), tLos=tK-Z.loesen;
        v.tK=tK;
        // 1./2. BLOCK-PAARE. Ein Verteidiger mit zwei Blockern (mehr Angreifer als Verteidiger): der zweite drueckt seitlich versetzt mit.
        const imPaar=new Set();
        v.bl.forEach((e,k)=>{
          const s=e.gewinn?1:-1, yd=gfLaneY(e.j,nD), erster=v.pro[e.j]===e;
          const ya=erster?yd:yd+(gfLaneY(e.i,nO)>yd?1:-1)*18, xc=xb+yp*0.05;
          const dx=s*yp*Z.schub*(erster?1:0.7);
          gfSetze(e.o,tP,xc-kx,ya);
          if(erster&&e.d!==T)gfSetze(e.d,tP,xc+kx,yd);
          if(e.d===T&&erster){
            // der Tackler steht kurz im Block und reisst sich dann los; sein Blocker stolpert ihm nach.
            gfSetze(e.d,tP,xc+kx,yd);
            gfSchiebeWeg(e.o,e.d,tP,tLos,xc-kx,xc+kx,ya,yd,dx*0.4,k);
            gfSetze(e.o,tLos+0.35,xc-kx+dx*0.4+yp*0.25,ya+6);
            rolle.set(e.o,{art:"block",s:1,t0:v.tSnap,t1:tLos,faellt:false});
          } else {
            gfSchiebeWeg(e.o,erster?e.d:null,tP,v.tEnde-0.1,xc-kx,xc+kx,ya,yd,dx,k);
            rolle.set(e.o,{art:"block",s:1,t0:v.tSnap,t1:v.tEnde+0.5,faellt:!e.gewinn});
            if(erster)rolle.set(e.d,{art:"block",s:-1,t0:v.tSnap,t1:v.tEnde+0.5,faellt:e.gewinn});
          }
          imPaar.add(e.o); if(erster)imPaar.add(e.d);
        });
        // 3. LAEUFER UND TACKLER. M = Treffpunkt beim Tackle.
        const yEnd=v.ziel.y;
        let M;
        if(v.td)M={x:Math.min(gfXY(0.3),gfXY(Math.max(0.3,v.rem*0.45))),y:yEnd};
        else M={x:v.ziel.x+yp*0.3,y:yEnd};
        gfGehe(cu,v.tSnap,v.tSnap+0.7,v.hand.x,v.hand.y);
        gfGehe(cu,v.tSnap+0.7,tK,M.x,M.y);
        const tStart=imPaar.has(T)?tLos:tP+0.15;
        gfGehe(T,tStart,tK,M.x+kx*1.6,M.y-4);
        if(v.td){
          // durchgebrochen: der Laeufer schleift den Tackler einen Schritt mit und laeuft in die Endzone; der Tackler rutscht ab und liegt.
          gfSetze(cu,tK+0.3,M.x+yp*0.18,M.y+3);
          gfSetze(cu,v.tEnde,v.ziel.x,v.ziel.y);
          gfSetze(T,tK+0.3,M.x+yp*0.18+kx*1.2,M.y+6);
          gfSetze(T,tK+0.75,M.x+yp*0.3+kx,M.y+20);
          rolle.set(cu,{art:"laeufer",td:true,tK});
          rolle.set(T,{art:"tackler",td:true,tK,faelltAb:tK+0.3});
        } else {
          // gestoppt: der Tackler treibt den Laeufer auf den gebuchten Punkt zurueck, beide gehen zu Boden.
          gfSetze(cu,tK+0.25,M.x-yp*0.06,M.y+2);
          gfSetze(cu,v.tEnde,v.ziel.x,v.ziel.y);
          gfSetze(T,tK+0.25,M.x-yp*0.06+kx*1.4,M.y-3);
          gfSetze(T,v.tEnde,v.ziel.x+kx*1.5,v.ziel.y-6);
          rolle.set(cu,{art:"laeufer",td:false,tK});
          rolle.set(T,{art:"tackler",td:false,tK});
        }
        // 4. VERFOLGER: freie Verteidiger laufen auf den Haufen zu (oben/unten versetzt, nicht auf die Figuren).
        let nf=0;
        for(let j=0;j<nD;j++){
          const d=v.D[j]; if(imPaar.has(d)||d===T)continue;
          const seite=nf++%2===0?-1:1, yz=Math.max(H*0.16,Math.min(H*0.74,yEnd+seite*30));
          gfSetze(d,tP,xb+yp*0.4,gfLaneY(j,nD));
          gfGehe(d,tK-0.25,v.tEnde,(v.td?gfXY(-0.3):v.ziel.x+yp*0.32),yz);
          rolle.set(d,{art:"verfolger",t0:tK-0.25,t1:v.tEnde+0.4});
        }
      });
    }
  }
  // ---- VERLETZUNG ALS MOMENT (33-06): beim Bau entschieden, beim Abspielen gemeldet. Ohne Plan ohne jede Wirkung. ----------------------------
  function fbVmGoallineStart(){
    if(!fbVm)return;
    for(const u of fbVm.offen){
      const e=fbVm.je.get(u); if(e.fertig||e.plan.ab>0)continue;
      fbVmVerletze(u,null,0,null); momentVerletzt.add(u.n); e.seit=-99;
      if(e.raus){ const p=fbVmAbseits(u); u.x=p.x; u.y=p.y; GF.wege.set(u,[{t:0,x:p.x,y:p.y}]); }
    }
  }
  // Zweikampf dieses Versuchs: Laeufer gegen Tackler, sonst ein Block-Paar (beide stehen in Rechnung und Bild Brust an Brust). Ueberfaellig: Unfall.
  function fbVmGoalline(v,anteil){
    if(!fbVm)return;
    let wahl=null;
    for(const u of [...v.O,...v.D]){
      const e=fbVm.je.get(u); if(!e||e.fertig||anteil<Math.min(e.plan.ab,FB_VM.spaetestens))continue;
      const cu=v.O[v.c], block=v.bl.find(b=>(b.o===u||b.d===u)&&v.pro[b.j]===b);
      const von=u===cu?v.T:u===v.T?cu:block?(block.o===u?block.d:block.o):null;
      if(von){ wahl=[u,von]; break; }
      if(!wahl&&anteil>=Math.min(e.plan.ab+FB_VM.fenster,FB_VM.spaetestens))wahl=[u,null];
    }
    if(!wahl)return;
    v.vm=fbVmVerletze(wahl[0],wahl[1],anteil,wahl[1]?0.9:null);
    if(v.vm.raus)fbVm.je.get(v.vm.u).seit=Infinity;   // liegt erst, wenn der Versuch gezeigt ist
    v.tFertig+=FB_VM.halt;
  }
  // Ausgeschiedene gehen nach der Szene an die Seitenlinie und bleiben dort liegen (Kippen: 61-34).
  function fbVmAbseitsSetzen(){
    if(!fbVm)return;
    for(const u of fbVm.offen){
      if(!fbVmRaus(u)||fsT<fbVm.je.get(u).seit+FB_VM.halt)continue;
      const p=fbVmAbseits(u); u.x=p.x; u.y=p.y; u.vx=0; u.vy=0;
    }
  }
  // ---- Buchung beim Abspielen: ein Versuch wird verbucht, wenn sein Ergebnis steht (tEnde).
  function gfVerbucheBis(t){
    while(GF.zeiger<GF.ereignisse.length&&GF.ereignisse[GF.zeiger].tEnde<=t+1e-9){
      const v=GF.ereignisse[GF.zeiger++], R=GF_REGEL;
      if(v.vm){ fbVm.je.get(v.vm.u).seit=v.tEnde; fbVmMelden(v.vm); }   // 33-06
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
        if(v.td)feed(v.seite,v.O[v.c].n+" bricht durch — Touchdown!",true,undefined,"touchdown");
        else if(v.letzter)feed(1-v.seite,"Goal-Line-Stand! "+v.T.n+" hält die Linie.",true,undefined,"laufGestoppt");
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
  // Posen je Rolle (07.12., s. Choreografie bei gfZeitplanWege): Block = Angriffs-Pose im Takt der Stoesse, Verlierer = Treffer-Pose und
  // Kippen nach hinten, Tackler = Angriffs-Pose beim Treffen, Laeufer = Treffer-Pose und liegen (gestoppt) bzw. Jubel-Stoss (Touchdown).
  // Pixel-Figuren lesen u.vizArt/u.vizArtProg, Baukasten-Figuren (ohne eigene PixelLab-Figur) nur u.lunge -- beide Felder gibt es an jedem
  // Feldspieler schon (bauFeldspiel), hier werden sie nur je Bild aus der Zeit gesetzt. Kippwinkel in GF_KIPPE (WeakMap, nur Anzeige).
  function gfPose(u,art,prog){
    u.vizArt=art; u.vizArtProg=prog;
    // Baukasten: dieselbe Angriffs-Pose ueber u.lunge (Bild = (1-lunge/0,2)*n), Treffer gibt es dort nicht (nur das Kippen).
    if(art==="angriff")u.lunge=Math.max(0.001,0.2*(1-Math.min(0.999,prog)));
  }
  function gfKippWinkel(v,u,tt){
    const r=v.rolle&&v.rolle.get(u); if(!r)return 0;
    const Z=GF_ZEIG, k=(a,b)=>hsKl((tt-a)/Math.max(1e-6,b-a),0,1);
    if(r.art==="block"&&r.faellt)return r.s*-1*Z.wirft*k(v.tEnde-0.25,v.tEnde+0.15);
    if(r.art==="laeufer"&&!r.td)return -Z.liegt*k(r.tK+0.15,v.tEnde);
    if(r.art==="tackler"&&r.td)return -Z.liegt*0.9*k(r.faelltAb,r.faelltAb+0.45);
    if(r.art==="tackler"&&!r.td)return -0.5*k(v.tEnde-0.3,v.tEnde);
    return 0;
  }
  function gfFigurenSetzen(){
    if(!GF)return;
    const tt=fsT, v=gfVersuchJetzt(tt), Z=GF_ZEIG;
    for(const team of FSTEAM)for(const u of team){
      const p=gfPos(u,tt);
      u.x=p.x; u.y=p.y;
      const geht=Math.abs(p.vx)+Math.abs(p.vy)>=3;
      const angriffTeam=v&&u.side===v.seite;
      u.vx=geht?p.vx:(angriffTeam?0.5:-0.5); u.vy=geht?p.vy:0;
      u.vizArt=null; u.vizArtProg=0; u.lunge=0;
      GF_KIPPE.set(u,0);
    }
    fbVmAbseitsSetzen();   // 33-06
    if(!v)return;
    // Aufstehen: wer im vorigen Versuch lag, kommt in den ersten Zehnteln des Aufstellens wieder hoch.
    const pv=v.vorher;
    if(pv&&tt<pv.tFertig+Z.aufstehen)for(const u of [...pv.O,...pv.D]){
      const w=gfKippWinkel(pv,u,pv.tFertig);
      if(w)GF_KIPPE.set(u,w*(1-hsKl((tt-pv.tFertig)/Z.aufstehen,0,1)));
    }
    if(tt<v.tSnap)return;
    const blick=(u,rechts)=>{ u.vx=rechts?0.5:-0.5; u.vy=0; };
    for(const [u,r] of (v.rolle||[])){
      const angreifer=u.side===v.seite;
      if(r.art==="block"&&tt>=r.t0&&tt<=r.t1){
        blick(u,angreifer);
        if(r.faellt&&tt>=v.tEnde-0.25)gfPose(u,"treffer",hsKl((tt-(v.tEnde-0.25))/0.5,0,1));
        else gfPose(u,"angriff",((tt-r.t0)/Z.blockTakt)%1);
      } else if(r.art==="tackler"&&tt>=r.tK-0.35){
        blick(u,false);
        if(r.td&&tt>=r.faelltAb)gfPose(u,"treffer",hsKl((tt-r.faelltAb)/0.5,0,1));
        else gfPose(u,"angriff",hsKl((tt-(r.tK-0.35))/0.6,0,1));
      } else if(r.art==="laeufer"&&tt>=r.tK){
        blick(u,true);
        if(!r.td)gfPose(u,"treffer",hsKl((tt-r.tK)/0.5,0,1));
        else if(tt>=v.tEnde&&tt<v.tEnde+0.7)gfPose(u,"angriff",hsKl((tt-v.tEnde)/0.7,0,1)); // Touchdown: Ball in die Endzone stossen
      } else if(r.art==="verfolger"&&!v.td&&tt>=v.tEnde&&tt<=r.t1){
        blick(u,false); gfPose(u,"angriff",hsKl((tt-v.tEnde)/0.4,0,1));
      }
      const w=gfKippWinkel(v,u,Math.min(tt,v.tFertig));
      if(w)GF_KIPPE.set(u,w);
    }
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
  // DER BALL (07.12.): vorher ein gezeichnetes Oval mit r=5,5 (rund 16x9 Leinwand-Pixel, in Fuesshoehe des Laeufers) -- in Chris' Aufnahme
  // „sehe keinen football?“. Jetzt das PixelLab-Sprite public/sprites/football/ball_football.png (dasselbe wie im Football-Spiel), 1,6-fach,
  // mit hellem Saum, damit er vor dunklen Figuren steht; getragen in Hueft-/Brusthoehe vor dem Koerper, beim Schnappen fliegt er im Bogen
  // vom Center zum Laeufer. Ersatz, solange das Bild laedt: das alte Oval, groesser. w = Drehung (Laengsachse), h = Flughoehe (Schatten).
  function gfBall(x,y,w,h){
    ctx.save();
    if(h>0.5){ ctx.globalAlpha=0.28; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(x,y+h+2,8,3,0,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1; }
    ctx.translate(x,y); ctx.rotate(w||0);
    ctx.shadowColor="rgba(255,248,225,.95)"; ctx.shadowBlur=5;
    if(fkDa("ball_football")){
      ctx.imageSmoothingEnabled=false;
      ctx.rotate(Math.PI/2); // das Sprite steht hochkant (14x16, Naehte laengs): quer legen
      ctx.drawImage(fkBild.ball_football,-11,-13,22,26);
    } else {
      const r=8;
      ctx.fillStyle="#8b4a1f"; ctx.beginPath(); ctx.ellipse(0,0,r*1.45,r*0.85,0,0,Math.PI*2); ctx.fill();
      ctx.shadowBlur=0; ctx.strokeStyle="#f3e6d3"; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.ellipse(0,0,r*1.45,r*0.85,0,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r*0.5,0); ctx.lineTo(r*0.5,0); ctx.stroke();
    }
    ctx.restore();
  }
  // Wo der Ball gerade ist: am Boden vor dem Center (vor dem Schnappen), im Flug zum Laeufer, in dessen Arm (dreht mit, wenn er faellt).
  const GF_FUSS=18, GF_ARM={x:12,y:-27};
  function gfArm(u){
    const k=GF_KIPPE.get(u)||0, c=Math.cos(k), s=Math.sin(k);
    return {x:u.x+GF_ARM.x*c-GF_ARM.y*s, y:u.y+GF_FUSS+GF_ARM.x*s+GF_ARM.y*c, w:k};
  }
  function gfBallJetzt(v,tt){
    const cu=v.O[v.c], von=v.snapVon||{x:v.ballX0,y:H*0.5};
    if(tt<v.tSnap)return {x:von.x,y:von.y,w:0,h:0};
    const arm=gfArm(cu), f=(tt-v.tSnap)/GF_ZEIG.snap;
    if(f<1){ const h=22*Math.sin(Math.PI*f); return {x:von.x+(arm.x-von.x)*f, y:von.y+(arm.y-von.y)*f-h, w:f*Math.PI*2, h}; }
    return {x:arm.x,y:arm.y,w:arm.w,h:0};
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
    // <hash-aus> GOAL LINE ISO (23.12., 61-34): reine Anzeige auf der Feld-Iso-Buehne; die Zeichnung darunter ist der Rueckweg (?feldiso=0).
    const iso=feldIsoCfg(); if(iso){ feldIsoZeichnen(iso); gfZeichneHud(gfVersuchJetzt(fsT),gfSerieJetzt(fsT),fsT); return; }
    // </hash-aus>
    const tt=fsT, v=gfVersuchJetzt(tt), serie=gfSerieJetzt(tt), R=GF_REGEL, yp=GF_YPX();
    kulisseZeichnen();
    gfFeldZeichnen(v);
    // Ball und Linie des Schnappens (blau).
    let ball=null;
    if(v){
      ball=gfBallJetzt(v,tt);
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
      // Kippen um die Fuesse (Tackle, zurueckgeworfen, liegen), s. gfKippWinkel.
      const kw=GF_KIPPE.get(u)||0;
      ctx.save(); if(kw){ ctx.translate(u.x,u.y+GF_FUSS); ctx.rotate(kw); ctx.translate(-u.x,-u.y-GF_FUSS); }
      ctx.translate(u.x,u.y); ctx.scale(1.15,1.15); ctx.translate(-u.x,-u.y); zeichneSprite(ctx,u,u.x,u.y,true); ctx.restore();
      // Name: Angreifer links der Figur (rechtsbuendig), Verteidiger rechts -- so ueberlappen die Schilder beider Linien nicht.
      const nm=u.n.length>13?u.n.slice(0,12)+"…":u.n;
      hsText((laeufer?"► ":"")+nm,u.x+(imAngriff?-22:22),u.y+20,{px:8.5,haus:true,gewicht:"400",farbe:"#fff",ausrichtung:imAngriff?"right":"left",
        box:laeufer?"rgba(17,24,35,.9)":"rgba(17,24,35,.6)",rand:laeufer?farbe:null,pad:3});
    }
    if(ball)gfBall(ball.x,ball.y,ball.w,ball.h);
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
  // <hash-aus> GOAL LINE (23.12.): gezeigte Yards, reine Anzeige.
  // Gezeigte Yards bis zur Linie: sie laufen mit dem Ballträger mit (vor dem Tackle zaehlt ein Rueckschritt hinter die Anspiellinie noch
  // nicht), nach dem Versuch steht der gebuchte Rest. Nur Anzeige.
  function gfRestLive(v,tt){
    if(tt>=v.tEnde)return v.rest;
    if(tt<v.tSnap)return v.rem;
    const d=(GF_XG()-v.O[v.c].x)/GF_YPX(), tief=tt<v.tK?Math.min(v.rem,d):d;
    return Math.max(v.td?0:0.1,tief);
  }
  // </hash-aus>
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
    const nach=gfRestLive(v,tt);
    const cx=x0+190;
    hsText(v.letzter&&tt>=v.tEnde?(v.td?"TOUCHDOWN":"STAND"):v.down+". VERSUCH",cx,y0+11,{ausrichtung:"left",px:8.5,farbe:"#9aa6b5",gewicht:"800"});
    hsText(v.td&&tt>=v.tEnde?"in der Endzone":hsKomma(nach)+" Yd zur Linie",cx,y0+28,{ausrichtung:"left",px:15,gewicht:"800",farbe:"#fff"});
    const cu=v.O[v.c], zc=GF.zahl.get(cu)||{};
    hsText("Läufer "+cu.n+" · bisher "+(zc.yards>=0?"+":"")+hsKomma(zc.yards||0)+" Yd · "+(zc.tds||0)+" TD",cx,y0+44,{ausrichtung:"left",px:9.5,farbe:"#c3ccd8",gewicht:"600"});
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
    // <hash-aus> GOAL LINE (23.12.): ein angehaltenes Spiel ist nicht "bereit"; oben steht dann weiter "läuft". Reine Anzeige.
    if(ph&&!done&&!running&&fsT>0)ph.textContent="läuft";
    // </hash-aus>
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

  // ===================================================================================
  // SONDEN FOOTBALL (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenFootball()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenFootball(){ return {
    // FOOTBALL-GOAL-LINE-STAND (30.11.) -- MESSHEBEL, Muster `hockeyModus`: `footballFormat("goalline"|"standard"|obj|null)`. "goalline" =
    // das zweite Format fuer jedes Footballspiel, "standard" = das Football-Spiel, Objekt = Goal-Line-Stand mit Konstanten-Ueberschreibung
    // (flach; `rezept`, `kanal`, die Mischungen werden gemischt; `wertung:"team"|"solo"`, `jeSeite`), null = Kader-Umschlag.
    footballFormat:(m)=>{
      const vorher={explizit:GF_EXPLIZIT,wertung:GF_WM_EXPLIZIT,regel:gfKopie(GF_REGEL)};
      const basis=gfKopie(GF_KONSTANTE);
      GF_WM_EXPLIZIT=null;
      if(m==null){ GF_EXPLIZIT=null; GF_REGEL=basis; if(GF_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.football.jeSeite=GF_JE_SEITE_VORHER; GF_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="feld"||m==="aus"){ GF_EXPLIZIT="standard"; GF_REGEL=basis; }
      else if(m==="goalline"){ GF_EXPLIZIT="goalline"; GF_REGEL=basis; }
      else if(typeof m==="object"){
        GF_EXPLIZIT="goalline";
        const o=gfKopie(m); const w=o.wertung; delete o.wertung;
        if(o.jeSeite){ if(GF_JE_SEITE_VORHER==null)GF_JE_SEITE_VORHER=FELDSPIEL_ART.football.jeSeite; FELDSPIEL_ART.football.jeSeite=o.jeSeite; } delete o.jeSeite;
        const mix=(k)=>({...basis[k],...(o[k]||{})});
        GF_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},
          mixBlock:mix("mixBlock"),mixLauf:mix("mixLauf"),mixTackle:mix("mixTackle"),mixBeisse:mix("mixBeisse")};
        if(w==="team"||w==="solo")GF_WM_EXPLIZIT=w;
      }
      if(disc==="football"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    footballFormatKonstante:()=>gfKopie(GF_KONSTANTE),
    // <hash-aus> FELD-ISO (22.12., 61-30): Schalter der Ansicht, "iso" | "alt" | null (= Adresse ?feldiso bzw. localStorage olyFeldIso, Standard iso). Reine Anzeige.
    feldBild:(m)=>{ const vorher=feldIsoWunsch; feldIsoWunsch=m==="iso"||m==="alt"?m:null; feldIsoKameraStand=null; if(istFeldspiel(disc)&&!running)draw(); return vorher; },
    // Lesesonde Feld-Iso (Sichtpruefung, Aufnahmen): Spielzug, Ergebnis, Stellungen und Ball in Leinwandpunkten. Read-only.
    feldStand:()=>fsLive?{t:fsT,phase:fsLive.phase,done,stufe:fsLive.phase==="snap"&&fsLive.snap?fsLive.snap.stufe:fsLive.kickoff&&fsLive.phase==="kickoff"?fsLive.kickoff.stufe:null,
      st:fsLive.phase==="snap"&&fsLive.snap?fsLive.snap.t:0,zug:fsLive.phase==="snap"&&fsLive.snap?fsLive.snap.spielTyp:null,
      erg:fsLive.phase==="snap"&&fsLive.snap&&fsLive.snap.ergebnis?((e)=>({typ:e.typ,yards:e.yards,spieler:e.spieler&&e.spieler.id,receiver:e.receiver&&e.receiver.id,verteidiger:e.verteidiger&&e.verteidiger.id}))(fsLive.snap.ergebnis):null,
      ball:{x:fsBall.x,y:fsBall.y,traeger:fsBall.traegerId},punkte:[fsPunkte[0],fsPunkte[1]],
      leute:FSTEAM[0].concat(FSTEAM[1]).map(u=>({id:u.id,n:u.n,side:u.side,x:u.x,y:u.y}))}:null,
    // </hash-aus>
    // <hash-aus> GOAL LINE ISO (23.12., 61-34): Kontakt-Abstaende und Bildpunkte. Read-only.
    goallineIsoStand:()=>gfiStand(),
    // </hash-aus>
    // Lesesonde (Tests, Sichtpruefung): Serien, Versuche, Zaehler, Stand. Read-only.
    footballGoallineStand:()=>GF?{dauer:GF.dauer,n:GF.n,wertung:GF.wertung,t:fsT,done,seiten:gfSeiten(),td:[GF.td[0],GF.td[1]],
      serien:GF.serien.map(s=>({nr:s.nr,seite:s.seite,linie:s.linie,td:s.td,t0:+s.t0.toFixed(3),ende:+s.ende.toFixed(3),
        versuche:s.versuche.map(v=>({down:v.down,laeufer:v.O[v.c].n,tackler:v.T.n,rem:+v.rem.toFixed(3),yard:+v.yard.toFixed(3),mu:+v.mu.toFixed(3),rest:+v.rest.toFixed(3),td:v.td,bisse:v.bisse?{p:+v.bisse.p.toFixed(3),ok:v.bisse.ok}:null,
          bloecke:v.bl.map(e=>({o:e.o.n,d:e.d.n,p:+e.p.toFixed(3),gewinn:e.gewinn})),tSnap:+v.tSnap.toFixed(3),tEnde:+v.tEnde.toFixed(3)}))})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:u.eig,...(GF.zahl.get(u)||{}),wert:gfWert(u),teile:gfWertTeile(u)})),
      duelle:gfDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    footballGoallineBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.football; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.football, alt=art.jeSeite, exAlt=GF_EXPLIZIT;
      try{
        GF_EXPLIZIT="goalline"; feldspielDisc="football"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||14, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, stapel10=0, ticks=0, guard=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++){ const dd=Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y); if(dd<6)stapel++; if(dd<10)stapel10++; }
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,stapel10,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { GF_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
  }; }
