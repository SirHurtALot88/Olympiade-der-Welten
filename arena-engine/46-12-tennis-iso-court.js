  // <hash-aus> TENNIS ISO-COURT (22.12.): reine Anzeige plus Enthuellungstakt, kein rr(), kein Feld an Teilnehmern (Blickrichtung wird nur fuer den Zeichenaufruf gestellt und zurueckgesetzt); die Punkte stehen in bauBuehne() fest.
  // ==================== TENNIS: DER ISOMETRISCHE HARTPLATZ ====================
  // Stufe 1 zum Mockup tennis-varianten-15-12.html (Reiter A): die HEUTIGE Rechnung auf der Iso-Buehne. Die neuen Regeln (Schlagwahl, Wandtennis) sind ein eigener Schritt.
  //
  // WAS GEZEIGT WIRD: je Ballwechsel (ein Paar der Warteschlange: Heim- und Gast-Eintrag desselben Punkts) Aufschlag, Ruecklauf und Ausgang. Aufschlaeger (r.aufschlag) und
  // Punktgewinner (r.punktGewinner) stehen fest; aus den Punkten beider Seiten folgt dieselbe Einordnung wie in stepTennis() (Ass, Winner, sonst Fehler des Verlierers: knapp = Netz,
  // sonst Aus). Laufwege, Schlagzahl und Zielstellen sind reine Bildwahl (kuerHash, kein rr()).
  //
  // TAKT: der Ballwechsel laeuft VOR der Enthuellung. Erst wenn der Ball entschieden ist, wird der Heim-Eintrag enthuellt, direkt darauf der Gast-Eintrag: Stand, Ticker und Karten
  // zeigen den Punkt also nie vor dem Bild. Die Rueckfall-Ansicht (?tennisiso=0) behaelt ihren alten Takt.
  //
  // WELT in Metern, Netz bei x=0, Heim links (x<0), Gast rechts (x>0), Blick von +x/+y (Raute aus 61-00).
  const TI=Object.freeze({X:11.885,Y:5.485,EY:4.115,SL:6.4, T:48,OX:-56,FIG:1.25,
    LEAD:0.34,LEAD_DUELL:0.8,AUFSCHLAG:0.12,SCHLAG:0.22,ENDE:0.2,EINTAKT:0.04,SCHLUSS:1.4});
  let tiWunsch=null;                                  // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  const tiSt={rgLauf:false,rg:null,pn:-1,liste:null,listeQ:null,listeN:-1,bake:null,bakeSchluessel:"",bilder:Object.create(null),gestartet:false,hand:new WeakMap(),mass:null,massG:null,kam:null,letzteT:null,scharf:null,pausenZ:-1};
  const TI_BILDER=Object.freeze({
    pub_a:"../sprites/arena/publikum/wald/bank_sitz.png", pub_b:"../sprites/arena/publikum/wald/bank_sitz.png", pub_ja:"../sprites/arena/publikum/wald/bank_jubel.png", pub_jb:"../sprites/arena/publikum/wald/bank_jubel.png",
    schlaeger:"../sprites/arena/handgeraete/geraet-tennisschlaeger.png", staub:"../sprites/arena/fx_bodenstaub.png",
    schiri:"../sprites/figuren/__schiri/south-west.png", pfiff:"../sprites/figuren/__schiri/pfiff-south.png"});
  function tiBilderStart(){
    if(tiSt.gestartet)return; tiSt.gestartet=true;
    for(const n of Object.keys(TI_BILDER)){
      const im=engineBild(TI_BILDER[n]); tiSt.bilder[n]=im;
      const fertig=()=>{ tiSt.bake=null; try{ if(!running)draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0))im.addEventListener("load",fertig);
    }
  }
  const tiBild=(n)=>{ const im=tiSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  function tiGewaehlt(){
    if(tiWunsch)return tiWunsch==="iso";
    try{
      const q=typeof location!=="undefined"&&/[?&]tennisiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyTennisIso")==="0");
    }catch(e){ return true; }
  }

  // ---------------- Warteschlange -> Ballwechsel ----------------
  // null, wenn die Warteschlange nicht aus sauberen Paaren (Heim, Gast, derselbe Platz) besteht: dann bleibt die alte Ansicht.
  function tiListe(){
    if(tiSt.listeQ===buehneQueue&&tiSt.listeN===buehneQueue.length)return tiSt.liste;
    tiSt.listeQ=buehneQueue; tiSt.listeN=buehneQueue.length; tiSt.liste=null;
    if(!buehneQueue.length||buehneQueue.length%2)return null;
    const paare=[], zahl=new Map(), stand=new Map(), duelle=[];
    for(let p=0;2*p<buehneQueue.length;p++){
      const a=buehneQueue[2*p], b=buehneQueue[2*p+1];
      if(!a||!b||a.side!==0||b.side!==1||a.brett!==b.brett)return null;
      const ri=zahl.get(a)||0; zahl.set(a,ri+1);
      const ra=a.runden[ri], rb=b.runden[ri];
      if(!ra||!rb||ra.punktGewinner==null)return null;
      const key=a.rubberIdx??a.brett;
      let d=duelle.find(x=>x.key===key); if(!d){ d={key,nr:duelle.length+1,letztes:p,seiten:[[],[]],stand:[0,0]}; duelle.push(d); }
      if(!d.seiten[0].includes(a))d.seiten[0].push(a);
      if(!d.seiten[1].includes(b))d.seiten[1].push(b);
      const vorher=[d.stand[0],d.stand[1]]; d.stand[ra.punktGewinner]++; d.letztes=p;
      paare.push({p,ri,a,b,ra,rb,d,vorher,nachher:[d.stand[0],d.stand[1]],neuDuell:p===0||paare[p-1].d!==d,block:0});
    }
    tiSt.liste={paare,duelle};
    return tiSt.liste;
  }

  function tennisIsoAktiv(){ return disc==="tennis"&&typeof KERN_ANSICHTEN!=="undefined"&&tiGewaehlt()&&!!tiListe(); }

  // ---------------- Plan eines Ballwechsels (reine Funktion des Paars) ----------------
  const tiH=(u,k)=>kuerHash(u.id,k*13+5);
  const tiSeite=(s)=>s===0?-1:1;
  const tiK=(v,a,b)=>v<a?a:v>b?b:v;

  // Wie der Punkt endet: nur aus den feststehenden Punkten beider Seiten. `lang` (lange Ballwechsel an): ein Ass ist die Ausnahme statt fast jeder zweite Punkt --
  // nur bei sehr grossem Abstand oder in jedem fuenften deutlichen Aufschlagpunkt, sonst wird derselbe Punkt nach einem Ballwechsel als Winner gezeigt.
  function tiArt(pa,lang){
    const r=[pa.ra,pa.rb], S=pa.ra.aufschlag, W=pa.ra.punktGewinner, L=1-W;
    const eigen=r[W].punkte+(S===W?TENNIS_AUFSCHLAG_H:0), gegner=r[L].punkte+(S===L?TENNIS_AUFSCHLAG_H:0), vorsprung=tennisBallLos()?Math.max(0,eigen-gegner):Math.abs(eigen-gegner);
    const deutlich=S===W&&vorsprung>=TENNIS_AUFSCHLAG_H+6, ass=deutlich&&(!lang||vorsprung>=48||tiH(pa.a,pa.p*5+77)<0.2);
    const art=ass?"ass":vorsprung>=12?"winner":(r[L].knapp?"netz":"aus");
    return {S,W,L,art,vorsprung};
  }
  // ---------------- LANGE BALLWECHSEL (30.12., Chris: gute Spieler sollen den Ball hin und her spielen) ----------------
  // REINE ANZEIGE, nur im Zusammenschnitt/"Ganzes Spiel": wer den Punkt holt und wie er endet (tiArt) bleibt, hier wird nur gewaehlt, wie viele Schlaege davor liegen
  // und welche. Die Laenge haengt am Tennis-Wert des SCHWAECHEREN der beiden (u.eig), am Abstand der beiden und an der Knappheit des Punkts; etwa jeder siebte Ballwechsel
  // bleibt kurz, Asse bleiben ein Schlag. Kein rr(). Rueckweg: ?tennisrally=0 oder localStorage olyTennisRally="0" (dann 2 bis 5 Schlaege wie zuvor).
  // zielS: kleiner als TI_RG.zielS, weil ein langer Ballwechsel mehr Zeit braucht -- lieber weniger Punkte zeigen als ein laengeres Spiel
  const TI_RL=Object.freeze({zielS:138,eigVon:26,eigBis:62,extraMax:5,kurz:0.12,abstandFrei:8,abstandVoll:36,
    // Dauer je Schlagart als Vielfaches von TI_RG.schlag: Stopp, Lob und Rettung sind langsam (der Gegner muss hinkommen), Druckbaelle schnell
    tempo:Object.freeze({grund:1,druck:0.88,winkel:1.14,stopp:1.5,lob:1.75,rettung:1.55}),
    bogen:Object.freeze({druck:14,winkel:30,stopp:30,lob:125,rettung:92}),
    wort:Object.freeze({druck:"Druck!",winkel:"Winkel!",stopp:"Stopp!",lob:"Lob!",rettung:"Gerettet!"})});
  let tiRlWunsch=null;                                // nur Sonde: true | false
  function tiRlAn(){
    if(tiRlWunsch!=null)return tiRlWunsch;
    try{ const q=typeof location!=="undefined"&&/[?&]tennisrally=([01])\b/.exec(location.search||""); if(q)return q[1]==="1"; }catch(e){}
    return tiRgSpeicher("olyTennisRally",true);
  }
  const tiEig=(u)=>Number.isFinite(u&&u.eig)?u.eig:50;
  // {n, typen[i], guete}: Schlagzahl und Art je Schlag (0 = Aufschlag). Reine Funktion des Paars.
  function tiWechsel(pa){
    const {S,W,art,vorsprung}=tiArt(pa,true), u=[pa.a,pa.b], p=pa.p, h=(k)=>tiH(u[k%2],p*11+k+101);
    const letzter=(art==="netz"||art==="aus")?1-W:W, basis=art==="ass"?1:(letzter===S?3:2);
    const ea=tiEig(pa.a), eb=tiEig(pa.b);
    const guete=tiK((Math.min(ea,eb)-TI_RL.eigVon)/(TI_RL.eigBis-TI_RL.eigVon),0,1);
    const gleich=1-0.7*tiK((Math.abs(ea-eb)-TI_RL.abstandFrei)/(TI_RL.abstandVoll-TI_RL.abstandFrei),0,1);
    const eng=vorsprung<14?1.2:vorsprung>=40?0.7:1;
    const extra=art==="ass"||h(1)<TI_RL.kurz?0:Math.round(tiK(TI_RL.extraMax*guete*gleich*eng+(h(2)-0.45)*2.2,0,TI_RL.extraMax));
    const n=basis+2*extra;
    const typen=new Array(n).fill("grund");
    for(let i=1;i<n-1&&guete>0.2;i++){
      const w=h(i*3+7), davor=typen[i-1];
      if(davor==="stopp")typen[i]=w<0.55?"lob":"grund";                                   // wer den Stopp erlaeuft, hebt oft ueber den Gegner
      else if((davor==="druck"||davor==="winkel")&&w<0.55)typen[i]="rettung";             // unter Druck: hoher Rettungsball
      else if(davor==="rettung")typen[i]=w<0.6?"druck":"winkel";                          // die Antwort darauf setzt nach
      else if(w<0.17)typen[i]="winkel";
      else if(w<0.32)typen[i]="druck";
      else if(w<0.32+0.12*guete&&i<n-2)typen[i]="stopp";
      else if(w>0.96&&guete>0.5)typen[i]="lob";
    }
    return {n,typen,guete};
  }
  const tiTempo=(typ)=>TI_RL.tempo[typ]||1;
  // Dauer des Ballwechsels in Zuschauer-Sekunden (fuer das Zeitbudget des Zusammenschnitts).
  function tiWechselZeit(pa){ const w=tiWechsel(pa); return TI_RG.aufschlag+w.typen.slice(0,-1).reduce((z,c)=>z+tiTempo(c)*TI_RG.schlag,0)+0.3; }
  let tiPlaene=new WeakMap();
  function tiPlan(pa){
    let pl=tiPlaene.get(pa); if(pl)return pl;
    const {a,b,ra,rb,ri,p}=pa, u=[a,b];
    const S=ra.aufschlag, W=ra.punktGewinner, L=1-W, R=1-S;
    const r=[ra,rb];
    const rg=tiRgInfo(pa);
    const art=tiArt(pa,!!rg&&tiRlAn()).art;
    const fehler=art==="netz"||art==="aus", letzter=fehler?L:W;
    // REGIE (29.12.): laengere, gut sichtbare Ballwechsel in echtem Tempo (keine Zeitlupe: ein Ball braucht 0,6 s ueber den Platz); die Schlagzahl bleibt passend zum Ausgang.
    const lang=rg?tiH(u[0],p*3+1)<0.6:false;
    const wechsel=rg&&tiRlAn()?tiWechsel(pa):null;
    const n=wechsel?wechsel.n:art==="ass"?1:(letzter===S?3:2)+(rg&&lang?2:0);
    const zd=zeitFaktor()||1;
    const SL=rg?TI_RG.schlag/zd:TI.SCHLAG, K=SL/TI.SCHLAG, AUF=rg?TI_RG.aufschlag/zd:TI.AUFSCHLAG;
    const lead=rg?rg.lead:(pa.neuDuell?TI.LEAD_DUELL:TI.LEAD), ts=lead+AUF;
    const typen=wechsel?wechsel.typen:null, T0=[ts];
    for(let i=1;i<n;i++)T0.push(typen?T0[i-1]+SL*tiTempo(typen[i-1]):ts+i*SL);
    const tEnt=T0[n-1]+(art==="netz"?0.13:art==="aus"?0.17:0.16)*K;      // hier ist der Ballwechsel entschieden
    const D=rg?tEnt+rg.halt:T0[n-1]+TI.ENDE;
    const h=(k)=>tiH(u[k%2],p*7+k);
    const einstand=(pa.vorher[0]+pa.vorher[1])%2===0?1:-1;      // Einstand- oder Vorteilseite wechselt je Punkt
    // Stellungen beim Aufschlag
    const pos=[null,null];
    pos[S]={x:tiSeite(S)*(TI.X+0.35), y:tiSeite(S)*-1*einstand*1.1};
    pos[R]={x:tiSeite(R)*(TI.X-0.2), y:tiSeite(S)*einstand*2.4};
    const start=[{...pos[0]},{...pos[1]}];
    const tracks=[[[0,pos[0].x,pos[0].y],[ts,pos[0].x,pos[0].y]],[[0,pos[1].x,pos[1].y],[ts,pos[1].x,pos[1].y]]];
    const schlaege=[];
    let wer=S, von={x:pos[S].x,y:pos[S].y};
    for(let i=0;i<n;i++){
      const t0=T0[i], gg=1-wer, letzte=i===n-1, typ=typen?typen[i]:"grund", sd=SL*tiTempo(typ);
      const s={i,wer,t0,von:{...von},aufschlag:i===0,letzte,typ};
      let ly, lx;
      if(letzte&&art==="netz"){
        ly=tiK(von.y*0.4+(h(i)-0.5)*3,-3.6,3.6);
        s.netz={y:ly}; s.ziel={x:tiSeite(wer)*0.45,y:ly};
        s.t1=t0+0.13*K; s.t2=t0+0.2*K;
      } else if(letzte&&art==="aus"){
        // knapp hinter der Linie oder neben dem Feld
        if(h(i+1)<0.55){ lx=tiSeite(gg)*(TI.X+0.35+h(i+2)*1.0); ly=(h(i)-0.5)*5; }
        else { lx=tiSeite(gg)*(4+h(i+2)*6); ly=(h(i)<0.5?-1:1)*(TI.EY+0.3+h(i+2)*0.7); }
        s.ziel={x:lx,y:ly}; s.t1=t0+0.17*K; s.t2=t0+0.2*K;
      } else if(letzte){
        // Ass oder Winner: nah an die Linie, in die Ecke, die der Gegner nicht deckt
        const ecke=pos[gg].y>0?-1:1;
        if(s.aufschlag){ lx=tiSeite(gg)*(TI.SL-0.35); ly=ecke*(tiSeite(S)*einstand*ecke>0?3.7:0.35); }
        else { lx=tiSeite(gg)*(TI.X-0.5-h(i+1)*2.4); ly=ecke*(TI.EY-0.25); }
        s.ziel={x:lx,y:ly}; s.t1=t0+0.16*K; s.t2=t0+0.2*K;
        // der Gegner laeuft hin und kommt nicht mehr ran
        const k=pos[gg], dx=lx+tiSeite(gg)*1.2-k.x, dy=ly-k.y, weit=Math.hypot(dx,dy), greift=Math.max(0,Math.min(weit-1.8,art==="ass"?0.9:2.6));
        const ende={x:k.x+dx/Math.max(0.01,weit)*greift,y:k.y+dy/Math.max(0.01,weit)*greift};
        tracks[gg].push([t0+0.03,k.x,k.y],[t0+TI.ENDE*K,ende.x,ende.y]); pos[gg]=ende;
      } else {
        // Ball kommt zurueck: Aufschlag ins diagonale Feld, sonst tief ins Feld des Gegners, hoechstens 3,4 m Laufweg
        if(s.aufschlag){ lx=tiSeite(gg)*(3.6+h(i)*2.3); ly=tiSeite(S)*einstand*(0.8+h(i+1)*2.6); }
        else if(typ==="winkel"){ lx=tiSeite(gg)*(4.6+h(i)*1.8); ly=(pos[gg].y>0?-1:1)*(TI.EY-0.3); }          // kurz und weit nach aussen, weg vom Gegner
        else if(typ==="druck"){ lx=tiSeite(gg)*(10.2+h(i)*1.2); ly=tiK(pos[gg].y+(h(i+1)-0.5)*3,-TI.EY+0.3,TI.EY-0.3); }
        else if(typ==="stopp"){ lx=tiSeite(gg)*(1.3+h(i)*1.0); ly=(h(i+1)-0.5)*5.4; }                            // knapp hinters Netz
        else if(typ==="lob"){ lx=tiSeite(gg)*(10.2+h(i)*1.2); ly=(h(i+1)-0.5)*5.4; }
        else { lx=tiSeite(gg)*(6.2+h(i)*3.6); ly=tiK(pos[gg].y+(h(i+1)-0.5)*6.4,-TI.EY+0.3,TI.EY-0.3); }
        s.ziel={x:lx,y:ly}; s.t1=t0+sd*(typ==="lob"||typ==="rettung"?0.72:0.6); s.t2=t0+sd;
        const nach={x:tiSeite(gg)*(typ==="stopp"?Math.abs(lx)+0.9:tiK(Math.abs(lx)+(typ==="winkel"||typ==="druck"?1.2:2.4),typ==="winkel"?6:7.4,TI.X+0.5)),
          y:tiK(ly+(ly-von.y)*0.14,-TI.Y,TI.Y)};
        tracks[gg].push([t0+0.02,pos[gg].x,pos[gg].y],[s.t2,nach.x,nach.y]); pos[gg]=nach;
      }
      // der Schlagende laeuft nach dem Schlag Richtung Mitte zurueck
      const k=pos[wer];
      if(!letzte){ tracks[wer].push([t0+0.06,k.x,k.y],[t0+sd,k.x,k.y*0.45]); pos[wer]={x:k.x,y:k.y*0.45}; }
      schlaege.push(s);
      wer=gg; von={x:pos[wer].x,y:pos[wer].y};
    }
    pl={S,W,L,art,n,lead,ts,D,tEnt,K,wurf:rg?TI_RG.wurf/zd:0.11,schlaege,tracks,start,ende:[{...pos[0]},{...pos[1]}],ecke:Math.round(h(3)*9)};
    tiPlaene.set(pa,pl);
    return pl;
  }
  function tiSpur(tr,t){
    if(t<=tr[0][0])return {x:tr[0][1],y:tr[0][2],v:0,dx:0,dy:0};
    for(let i=1;i<tr.length;i++){
      const a=tr[i-1],b=tr[i];
      if(t<=b[0]){
        const d=b[0]-a[0], k=d>0?(t-a[0])/d:1, q=k*k*(3-2*k), dx=b[1]-a[1], dy=b[2]-a[2];
        return {x:a[1]+dx*q,y:a[2]+dy*q,v:d>0?Math.hypot(dx,dy)/d:0,dx,dy};
      }
    }
    const z=tr[tr.length-1];
    return {x:z[1],y:z[2],v:0,dx:0,dy:0};
  }

  // ---------------- Takt ----------------
  function tiDauer(p){ const L=tiListe(); if(!L||!L.paare[p])return TI.SCHLUSS; const rg=tiRgInfo(L.paare[p]); return rg&&!rg.zeigen?TI.EINTAKT:tiPlan(L.paare[p]).D; }
  // Nach jeder Enthuellung: Gast direkt hinter dem Heim-Eintrag, davor die Zeit fuer den naechsten Ballwechsel.
  function tennisIsoTakt(){
    if(buehneZeiger%2===1)return TI.EINTAKT;
    if(buehneZeiger>=buehneQueue.length)return TI.SCHLUSS;
    if(buehneBlockGrenzen&&buehneBlockGrenzen.has(buehneZeiger))return TI.EINTAKT;      // die Blockpause beginnt erst, der Ballwechsel folgt danach (tennisIsoScharf)
    return tiDauer(buehneZeiger/2);
  }
  // Vor dem ersten Ballwechsel und nach jeder Blockpause die Uhr stellen, sonst waere der Punkt schon enthuellt, bevor der Ball fliegt.
  function tennisIsoScharf(){
    if(!tennisIsoAktiv())return;
    if(buehneZeiger===0&&tiSt.scharf!==buehneQueue){ tiSt.scharf=buehneQueue; tiSt.pausenZ=-1; tiRgStarten(); buehneAkt=Math.max(buehneAkt,tiDauer(0)); }
    if(buehneZeiger%2===0&&buehneZeiger<buehneQueue.length&&buehneBlockPauseGedient===buehneZeiger&&tiSt.pausenZ!==buehneZeiger){
      tiSt.pausenZ=buehneZeiger; buehneAkt=Math.max(0,buehneBlockPauseBis-buehneT)+tiDauer(buehneZeiger/2);
    }
  }
  // ---------------- REGIE (29.12., Chris: Tennis soll man verstehen) ----------------
  // REINE ANZEIGE: die Punkte stehen in bauBuehne() fest, hier wird nur gewaehlt, welche Ballwechsel ganz gezeigt werden (Auswahl wie im Football-Zusammenschnitt,
  // regieWaehle in 33-05) und wie lange. Nur im Anzeige-Takt der Schleife (viSchnappAn); Quick-Sim und Sonden laufen mit dem alten Takt.
  // Alle Zeiten in TI_RG sind ZUSCHAUER-Sekunden; die Engine rechnet Tennis mit ZEIT_DEHNUNG 3 (70-01), darum beim Gebrauch durch zeitFaktor() teilen.
  // Rueckweg: ?tennisregie=0 oder localStorage olyTennisRegie="0"; Knopf "Ganzes Spiel" zeigt jeden Ballwechsel (olyTennisGanz="1").
  const TI_RG=Object.freeze({schlag:0.62,aufschlag:0.4,wurf:0.3,fig:1.5,zielS:165,luftS:14,
    lead:1.7,leadNeu:2.8,halt:1.9,haltGross:2.8,ganzLead:0.8,ganzLeadNeu:1.6,ganzHalt:1.0,ganzHaltGross:2.0});
  const tiRgSpeicher=(k,std)=>{ try{ const v=typeof localStorage!=="undefined"?localStorage.getItem(k):null; return v==null?std:v==="1"; }catch(e){ return std; } };
  function tiRgAn(){
    try{ const q=typeof location!=="undefined"&&/[?&]tennisregie=([01])\b/.exec(location.search||""); if(q)return q[1]==="1"; }catch(e){}
    return tiRgSpeicher("olyTennisRegie",true);
  }
  let tiRgGanzWunsch=null;
  const tiRgGanz=()=>{ if(tiRgGanzWunsch==null)tiRgGanzWunsch=tiRgSpeicher("olyTennisGanz",false); return tiRgGanzWunsch; };
  function tiRgStarten(){ tiSt.rgLauf=viSchnappAn&&tiRgAn(); tiSt.rg=null; tiSt.pn=-1; tiSt.z=null; tiSt.zLetzt=null; tiPlaene=new WeakMap(); if(tiSt.rgLauf)tiRgPlanen(); }
  // Auswahl und Takt je Ballwechsel, einmal je Spiel im Voraus (die Warteschlange steht fest).
  function tiRgPlanen(){
    const L=tiListe(); if(!L)return;
    const ganz=tiRgGanz(), P=L.paare.length, info=[], merk={gezeigtS:0};
    const vz=(st)=>Math.sign(st[0]-st[1]);
    // entscheidender Ballwechsel je Duell: der letzte, mit dem der spaetere Sieger die Fuehrung geholt hat
    const entsch=new Set(), gesamt=new Map(), entschNr=new Map();
    for(const pa of L.paare)gesamt.set(pa.d,(gesamt.get(pa.d)||0)+1);
    for(const d of L.duelle){
      const g=Math.sign(d.stand[0]-d.stand[1]); if(!g)continue;
      const w=g>0?0:1; let letzter=null;
      for(const pa of L.paare)if(pa.d===d&&vz(pa.nachher)===g&&vz(pa.vorher)!==g&&pa.ra.punktGewinner===w)letzter=pa;
      if(letzter){ entsch.add(letzter); entschNr.set(d,L.paare.filter(q=>q.d===d&&q.p<=letzter.p).length); }
    }
    const nr=new Map();
    let vorGezeigt=null, luecke=[];
    for(const pa of L.paare){
      const d=pa.d, n=gesamt.get(d), i=nr.get(d)||0; nr.set(d,i+1);
      const rest=n-i-1, W1=pa.ra.punktGewinner;
      const fuehr=vz(pa.vorher)>0?0:vz(pa.vorher)<0?1:-1;
      const abstand=Math.abs(pa.vorher[0]-pa.vorher[1]);
      const duellball=fuehr>=0&&abstand+1>rest&&abstand<=rest+1;   // schon vorher entschieden: kein Duellball mehr   // holt der Fuehrende den Punkt, ist das Duell entschieden
      const letzte=pa.p===d.letztes, erste=i===0, entscheidend=entsch.has(pa);
      let stufe=2;
      if(letzte||erste||entscheidend)stufe=0;
      else if(duellball&&W1!==fuehr||vz(pa.nachher)!==vz(pa.vorher))stufe=1;
      const gross=letzte||entscheidend;
      const neu=!vorGezeigt||vorGezeigt.d!==d;
      const lead=ganz?(neu?TI_RG.ganzLeadNeu:TI_RG.ganzLead):(neu?TI_RG.leadNeu:TI_RG.lead);
      const halt=ganz?(gross?TI_RG.ganzHaltGross:TI_RG.ganzHalt):(gross?TI_RG.haltGross:TI_RG.halt);
      const dauer=lead+halt+(tiRlAn()?tiWechselZeit(pa):2.0);
      const zeigen=ganz||(stufe!==2||pa.ra.aufschlag!==W1)&&regieWaehle(merk,{stufe,anteil:(pa.p+1)/P,zielS:tiRlAn()?TI_RL.zielS:TI_RG.zielS,luftS:TI_RG.luftS,dauer});
      const zd=zeitFaktor()||1;
      const x={zeigen,stufe,entschNr:entschNr.get(d)||0,fuehrer:duellball?fuehr:-1,lead:lead/zd,halt:halt/zd,neu,duellball,entscheidend,erste,letzte,nr:i+1,von:n,luecke:null};
      info[pa.p]=x;
      if(zeigen){
        merk.gezeigtS+=dauer;
        if(luecke.length){
          const hier=luecke.filter(q=>q.d===d), punkte=[0,0]; for(const q of hier)punkte[q.ra.punktGewinner]++;
          x.luecke={n:luecke.length,andere:luecke.length-hier.length,hier:hier.length,punkte};
        }
        luecke=[]; vorGezeigt=pa;
      } else luecke.push(pa);
    }
    tiSt.rg={info,ganz};
  }
  function tiRgInfo(pa){ return tiSt.rgLauf&&tiSt.rg?tiSt.rg.info[pa.p]||null:null; }
  // Ton nur fuer gezeigte Ballwechsel (stepTennis in 44-07).
  function tiRgStumm(u){
    if(!tiSt.rgLauf||!tiSt.rg||!tiSt.liste)return false;
    const pa=tiSt.liste.paare.find(q=>(q.a===u||q.b===u)&&q.ri===u.aktuell);
    return !!pa&&!tiSt.rg.info[pa.p].zeigen;
  }
  // Ein gezeigter Ballwechsel beginnt: Banner aus uebersprungenen Ballwechseln raeumen.
  function tiRgRuhe(){ calloutAus(); const h=typeof document!=="undefined"&&document.getElementById("hudEinblender"); if(h)h.hidden=true; }
  let tiRgKnopf=null;
  function tiRgKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=disc==="tennis"&&tiGewaehlt()&&tiRgAn();
    if(!tiRgKnopf){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      tiRgKnopf=document.createElement("button"); tiRgKnopf.type="button"; tiRgKnopf.className="btn g"; tiRgKnopf.id="tnregie";
      tiRgKnopf.title="Zusammenschnitt (die wichtigen Ballwechsel) oder jeder Ballwechsel";
      tiRgKnopf.onclick=()=>{
        tiRgGanzWunsch=!tiRgGanz(); try{ localStorage.setItem("olyTennisGanz",tiRgGanzWunsch?"1":"0"); }catch(e){}
        if(tiSt.rgLauf){ tiPlaene=new WeakMap(); tiRgPlanen(); }
        tiRgKnopfPflegen();
      };
      vor.parentNode.insertBefore(tiRgKnopf,vor.nextSibling);
    }
    const text=tiRgGanz()?"Ganzes Spiel":"Zusammenschnitt";
    if(tiRgKnopf.textContent!==text)tiRgKnopf.textContent=text;
    tiRgKnopf.hidden=!sichtbar;
  }

  // ---- Tafel unten in der Mitte: Ansage, laufender Stand, Ergebnis mit Grund ----
  const tiVor=(u)=>String(u&&u.n||"?").split(" & ")[0];
  const tiDuellKurz=(pa,s)=>pa.d.seiten[s].map(u=>tiName(u,26)).join(" und ");
  // Wer gerade wie viele Duelle vorn liegt (nur bereits gespielte Punkte bis einschliesslich `bis`).
  function tiRgDuelle(L,bis){
    const st=new Map(); for(const q of L.paare){ if(q.p>bis)break; const a=st.get(q.d)||[0,0]; a[q.ra.punktGewinner]++; st.set(q.d,a); }
    const g=[0,0]; let gleich=0; for(const a of st.values()){ if(a[0]>a[1])g[0]++; else if(a[1]>a[0])g[1]++; else gleich++; }
    return {g,gleich};
  }
  // Der Grund nur aus dem, was in den Vergleich des Punkts eingeht: Ballwechsel-Wert beider Seiten, Aufschlag-Zuschlag, knapper Fehler (tennisPunkteVergleichen, 40-14).
  function tiRgGrund(pa,pl){
    const r=[pa.ra,pa.rb], u=[pa.a,pa.b], W1=pl.W, L1=pl.L;
    const pw=r[W1].punkte, pl1=r[L1].punkte, win=tiVor(u[W1]), los=tiVor(u[L1]);
    if(pw<=pl1&&pl.S===W1)return los+" spielte sogar besser, aber der Vorteil beim Aufschlag entscheidet.";
    const wort=pw-pl1>=30?"klar stärker":pw-pl1>=12?"stärker":"hauchdünn vorn";
    const satz=win+" war in diesem Ballwechsel "+wort;
    return pl.S!==W1?satz+", obwohl "+los+" aufschlug.":satz+".";
  }
  function tiRgKopfText(pl,pa){
    const win=tiVor(pl.W===0?pa.a:pa.b), los=tiVor(pl.L===0?pa.a:pa.b);
    if([pa.ra,pa.rb][pl.W].punkte<=[pa.ra,pa.rb][pl.L].punkte&&pl.S===pl.W)return "Punkt für "+win+" dank Aufschlag";
    return pl.art==="ass"?"Ass von "+win+"!":pl.art==="winner"?"Unerreichbar: Punkt für "+win+"!":pl.art==="netz"?los+" schlägt ins Netz":los+" schlägt ins Aus";
  }
  function tiRgFolge(pa,x){
    const a=pa.vorher, b=pa.nachher, W1=pa.ra.punktGewinner, v=Math.sign(a[0]-a[1]), n=Math.sign(b[0]-b[1]);
    const wer=tiDuellKurz(pa,W1), mz=pa.d.seiten[W1].length>1;
    if(x.letzte)return n===0?"Das Duell endet unentschieden.":tiDuellKurz(pa,n>0?0:1)+(mz?" gewinnen das Duell":" gewinnt das Duell")
      +(x.entschNr&&x.entschNr<x.nr?" (in Führung seit Punkt "+x.entschNr+").":".");
    if(x.duellball&&W1===x.fuehrer)return wer+(mz?" haben":" hat")+" das Duell damit sicher.";
    if(n===0)return "Ausgleich.";
    if(v!==n)return wer+(mz?" gehen":" geht")+" in Führung.";
    if(v===(W1===0?1:-1))return wer+(mz?" bauen":" baut")+" die Führung aus.";
    return wer+(mz?" verkürzen.":" verkürzt.");
  }
  // Oberkante der Regie-Tafel: unter der Spielstand-Anzeige. In der App ist das der Kasten der App (.hud.sb), sonst der Balken der Engine.
  let tiRgObenMerk={t:-1e9,y:76};
  function tiRgOben(){
    const jetzt=typeof performance!=="undefined"&&performance.now?performance.now():0;
    if(jetzt-tiRgObenMerk.t<500)return tiRgObenMerk.y;
    let y=Math.max(76,(typeof hudMitteUnten==="function"?hudMitteUnten():0)+6);
    try{
      const e=document.querySelector(".oly-hud-erlebnis .hud.sb"), r=e&&!e.hidden&&e.getBoundingClientRect(), c=cv.getBoundingClientRect();
      // liegt die Leinwand schon unter dem Kasten, sitzt die Tafel ganz oben
      if(r&&r.height>0&&c.height>0)y=Math.max(6,(r.bottom-c.top)*(H/c.height)+8);
    }catch(err){}
    tiRgObenMerk={t:jetzt,y};
    return tiRgObenMerk.y;
  }
  // Unterkante des freien Bildes: die Bedienleiste liegt je nach Seite ueber der Leinwand.
  let tiRgUntenMerk={t:-1e9,y:0};
  function tiRgUnten(){
    const jetzt=typeof performance!=="undefined"&&performance.now?performance.now():0;
    if(tiRgUntenMerk.y&&jetzt-tiRgUntenMerk.t<500)return tiRgUntenMerk.y;
    let y=H*0.95;
    try{
      const b=document.getElementById("tnregie"), leiste=b&&b.parentElement, r=leiste&&leiste.getBoundingClientRect(), c=cv.getBoundingClientRect();
      if(r&&r.height>0&&c.height>0&&r.top<c.bottom&&r.bottom>c.top)y=Math.max(H*0.7,Math.min(y,(r.top-c.top)*(H/c.height)-6));
    }catch(err){}
    tiRgUntenMerk={t:jetzt,y};
    return y;
  }
  // Linke Kante einer Tafel (Breite w, von y bis y+h): mittig; laege dort ein Spieler am Ball, rueckt sie so wenig wie noetig zur Seite.
  function tiRgX(w,y,h){
    const mitte=W/2-w/2, im=(tiSt.koepfe||[]).filter(k=>k.b>y&&k.t<y+h);
    // Die Spielerlisten der App liegen ueber der Leinwand: dorthin darf keine Tafel rutschen.
    let li=8, re=W-8;
    try{ const c=cv.getBoundingClientRect(); for(const e of document.querySelectorAll(".oly-hud-erlebnis .hud.kol")){ const r=!e.hidden&&e.getBoundingClientRect(); if(!r||!r.width)continue;
      const a=(r.left-c.left)*(W/c.width), b=(r.right-c.left)*(W/c.width); if((a+b)/2<W/2)li=Math.max(li,b+4); else re=Math.min(re,a-4); } }catch(err){}
    const frei=(x)=>x>=li&&x+w<=re&&!im.some(k=>k.r>x&&k.l<x+w);
    if(frei(mitte))return mitte;
    const c=[]; for(const k of im)c.push(k.r+8,k.l-w-8);
    const gut=c.filter(frei).sort((a,b)=>Math.abs(a-mitte)-Math.abs(b-mitte));
    return gut.length?gut[0]:mitte;
  }
  function tiRgKarte(kopf,mitte,unten,farbe,oben){
    ctx.save(); ctx.textBaseline="middle"; ctx.textAlign="center";
    ctx.font="800 22px 'RaniraSeason',Georgia,serif"; let w=ctx.measureText(kopf).width;
    ctx.font="700 16px 'Barlow Condensed',sans-serif"; w=Math.max(w,ctx.measureText(mitte).width,ctx.measureText(unten).width,420);
    w=Math.min(W-20,w+36);
    // oben unter der Spielstand-Kapsel: unten liegt die Bedienleiste ueber der Leinwand
    const h=76, y=tiRgOben(), x=tiRgX(w,y,oben?h+28:h), m=x+w/2;
    if(oben){ ctx.font="700 15px 'Barlow Condensed',sans-serif"; const ow=ctx.measureText(oben).width+28; ctx.fillStyle="rgba(30,38,56,.94)"; ctx.fillRect(m-ow/2,y+h+4,ow,24); ctx.fillStyle="#dfe6f5"; ctx.fillText(oben,m,y+h+16); }
    ctx.fillStyle="rgba(8,11,17,.9)"; ctx.fillRect(x,y,w,h); ctx.fillStyle=farbe; ctx.fillRect(x,y,w,3);
    ctx.font="800 22px 'RaniraSeason',Georgia,serif"; ctx.fillStyle=farbe; ctx.fillText(kopf,m,y+20,w-16);
    ctx.fillStyle="#f4f1e8"; ctx.font="700 16px 'Barlow Condensed',sans-serif"; ctx.fillText(mitte,m,y+45,w-16);
    ctx.fillStyle="#b9c2d4"; ctx.fillText(unten,m,y+64,w-16);
    ctx.restore();
  }
  function tiRgLaeuft(){ return !!(tiSt.rgLauf&&tiSt.rg&&tennisIsoAktiv()); }
  // Zwischen zwei Durchgaengen (statt der Zwischenstand-Karte der Buehne, die unten unter der Bedienleiste laege).
  function tiRgPause(liste,pa){
    const dl=tiRgDuelle(liste,buehneZeiger/2-1), k=(VEREIN[0]&&VEREIN[0].kurz)||"Heim", g=(VEREIN[1]&&VEREIN[1].kurz)||"Gast";
    const fertig=bnBlockVon(BB(),pa.ri);
    tiRgKarte("Durchgang "+fertig+" von "+bnBloecke(BB())+" ist vorbei",
      "Duelle gerade: "+k+" liegt in "+dl.g[0]+" vorn, "+g+" in "+dl.g[1]+(dl.gleich?", "+dl.gleich+" steht gleich":""),
      "Jedes Duell geht jetzt weiter.","#ffd23a");
  }
  function tiRgTafeln(liste,pa,pl,t,entschieden,farben){
    const x=tiRgInfo(pa); if(!x)return;
    const u=[pa.a,pa.b], stand=entschieden?pa.nachher:pa.vorher;
    const punkte=tiVor(pa.d.seiten[0][0])+" "+stand[0]+" : "+stand[1]+" "+tiVor(pa.d.seiten[1][0]);
    const runden=bnBloecke(BB());
    const kopf="Duell "+pa.d.nr+" von "+liste.duelle.length+(pa.d.seiten[0].length>1?" (Doppel)":"")+(runden>1?" · Durchgang "+(bnBlockVon(BB(),pa.ri)+1)+" von "+runden:"");
    if(cv.dataset)cv.dataset.duellTafel="1";
    if(entschieden){
      const s=pl.W;
      tiRgKarte(tiRgKopfText(pl,pa)+(tiRlAn()&&pl.n>=5?"  ("+pl.n+" Schläge)":""),tiRgGrund(pa,pl),tiRgFolge(pa,x)+"  Stand: "+punkte+".",farben[s]);
      return;
    }
    if(t<pl.ts){
      const dl=tiRgDuelle(liste,pa.p-1), k=(VEREIN[0]&&VEREIN[0].kurz)||"Heim", g=(VEREIN[1]&&VEREIN[1].kurz)||"Gast";
      const lu=x.luecke;
      const lueckeText=lu?(lu.hier?"Inzwischen "+(lu.hier===1?"1 Punkt":lu.hier+" Punkte")+" in diesem Duell: "+tiVor(pa.d.seiten[0][0])+" "+lu.punkte[0]+", "+tiVor(pa.d.seiten[1][0])+" "+lu.punkte[1]+(lu.andere?" · "+lu.andere+" in anderen Duellen":""):"Inzwischen "+lu.andere+" Ballwechsel in anderen Duellen"):"";
      const ball=x.duellball?"Duellball für "+tiVor(u[x.fuehrer])+"! ":x.letzte?"Letzter Punkt dieses Duells! ":x.erste?"Neues Duell, wer mehr von "+x.von+" Punkten holt, gewinnt. ":"";
      tiRgKarte(kopf+" · Punkt "+x.nr+" von "+x.von,
        ball+tiName(u[pl.S],26)+" schlägt auf gegen "+tiName(u[1-pl.S],26),
        "Stand in Punkten: "+punkte+"   ·   Duelle gerade: "+k+" "+dl.g[0]+", "+g+" "+dl.g[1]+(dl.gleich?", gleich "+dl.gleich:""),x.duellball||x.letzte?"#ffd23a":farben[pl.S],lueckeText);
      return;
    }
    // waehrend des Ballwechsels: nur eine schmale Zeile, der Platz bleibt frei
    ctx.save(); ctx.font="800 18px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const nr=pl.schlaege.reduce((z2,c)=>t>=c.t0?c.i+1:z2,1);
    const z=punkte+"   ·   Aufschlag "+tiVor(u[pl.S])+(tiRlAn()?"   ·   "+nr+". Schlag":""), w=ctx.measureText(z).width+30;
    ctx.fillStyle="rgba(8,11,17,.86)"; const y=tiRgOben(), lx=tiRgX(w,y,28); ctx.fillRect(lx,y,w,28); ctx.fillStyle="#f4f1e8"; ctx.fillText(z,lx+w/2,y+14); ctx.restore();
  }

  // Was gerade zu sehen ist: Paar, Plan, Zeit im Ballwechsel.
  function tiLage(){
    const L=tiListe(); if(!L)return null;
    const P=L.paare.length, q=buehneZeiger;
    if(q>=2*P){ const pa=L.paare[P-1], pl=tiPlan(pa); return {L,p:P-1,pa,pl,t:pl.D,vor:null,schluss:true}; }
    const p=Math.floor(q/2);
    // Regie: uebersprungene Ballwechsel zeigen nichts Eigenes; das Bild steht schon am naechsten gezeigten Ballwechsel (dessen Anfang).
    let pz=p; while(pz<P-1&&tiRgInfo(L.paare[pz])&&!tiRgInfo(L.paare[pz]).zeigen)pz++;
    const pa=L.paare[pz], pl=tiPlan(pa);
    const t=pz!==p?0:q===0&&tiSt.scharf!==buehneQueue?0:q%2===1?pl.D:tiK(pl.D-Math.max(0,buehneAkt),0,pl.D);
    let vi=pz-1; while(vi>0&&tiRgInfo(L.paare[vi])&&!tiRgInfo(L.paare[vi]).zeigen)vi--;
    return {L,p:pz,pa,pl,t,vor:vi>=0?L.paare[vi]:null,schluss:false};
  }

  // ---------------- Projektion, gebackener Platz ----------------
  const tiKern=()=>KERN_ANSICHTEN.raute;
  function tiKr(){
    const a=tiKern(), c=tiSt.kam||{x:0,y:0}, T=TI.T;
    const ex=W/2+TI.OX-T*(a.a*c.x+a.c*c.y), ey=H*0.50-T*(a.b*c.x+a.d*c.y);     // OX: die Gastbank steht weiter draussen als die Heimbank, darum das Bild etwas nach links
    return {ans:a,T,ex,ey,mx:1,my:1,m:[T*a.a,T*a.b,T*a.c,T*a.d,ex,ey],koerperHoch:19,fig:tiSt.rgLauf?TI_RG.fig:TI.FIG,mass:T*0.021};
  }
  const tiP=(kr,x,y,z)=>[kr.ex+kr.T*(kr.ans.a*x+kr.ans.c*y), kr.ey+kr.T*(kr.ans.b*x+kr.ans.d*y)-(z||0)*kr.T*0.8];
  function tiPoly(g,pts,fill,stroke,lw){
    g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath();
    if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1; g.stroke(); }
  }
  function tiRecht(g,kr,x0,y0,x1,y1,fill,stroke,lw){ tiPoly(g,[tiP(kr,x0,y0),tiP(kr,x1,y0),tiP(kr,x1,y1),tiP(kr,x0,y1)],fill,stroke,lw); }
  function tiLinie(g,kr,x0,y0,x1,y1,lw,farbe){ const a=tiP(kr,x0,y0),b=tiP(kr,x1,y1); g.strokeStyle=farbe||"rgba(255,255,255,.93)"; g.lineWidth=lw||2.2; g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.stroke(); }
  const TI_RAND=Object.freeze({x:330,y:190});   // Spielraum der gebackenen Flaeche um die Leinwand, fuer die Kamerafahrt
  function tiBacken(farben,kurz){
    const s=[farben[0],farben[1],kurz[0],kurz[1],W,H,tiBild("pub_a")?1:0,tiBild("pub_b")?1:0].join("|");
    if(tiSt.bake&&tiSt.bakeSchluessel===s)return tiSt.bake;
    const c=document.createElement("canvas"); c.width=W+2*TI_RAND.x; c.height=H+2*TI_RAND.y;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    const a=tiKern(), T=TI.T, kr={ans:a,T,ex:TI_RAND.x+W/2,ey:TI_RAND.y+H*0.50};
    g.fillStyle="#10151d"; g.fillRect(0,0,c.width,c.height);
    // Boden: Umlauf, Spielfeld, Aufschlagfelder, Koernung
    tiRecht(g,kr,-19,-9.4,21,15,"#24543f");
    tiRecht(g,kr,-TI.X,-TI.Y,TI.X,TI.Y,"#2b62a0");
    tiRecht(g,kr,-TI.SL,-TI.EY,TI.SL,TI.EY,"#356fae");
    for(let i=0;i<2600;i++){
      const x=-19+kernHash(i,3,7)*40, y=-9.4+kernHash(i,11,5)*24.4, q=tiP(kr,x,y);
      g.fillStyle=kernHash(i,5,2)<0.5?"rgba(255,255,255,.05)":"rgba(0,0,0,.09)"; g.fillRect(q[0],q[1],2,1);
    }
    // Linien: Grund-, Doppel-, Einzel-, Aufschlag-, Mittellinie, Mittelzeichen
    for(const x of [-TI.X,TI.X])tiLinie(g,kr,x,-TI.Y,x,TI.Y,3);
    for(const y of [-TI.Y,TI.Y])tiLinie(g,kr,-TI.X,y,TI.X,y,2.6);
    for(const y of [-TI.EY,TI.EY])tiLinie(g,kr,-TI.X,y,TI.X,y,2.2);
    for(const x of [-TI.SL,TI.SL])tiLinie(g,kr,x,-TI.EY,x,TI.EY,2.2);
    tiLinie(g,kr,-TI.SL,0,TI.SL,0,2.2);
    for(const x of [-TI.X,TI.X])tiLinie(g,kr,x,0,x-Math.sign(x)*0.3,0,2.2);
    // Tribuene mit Banden hinten (links und rechts), gemischtes Publikum, Fahnen in Vereinsfarbe
    const tribuene=(von,bis,raus,seite)=>{
      // von/bis: Bodenkante vorn, raus: Schritt nach hinten je Reihe
      const bande=1.0;
      for(let k=2;k>=0;k--){
        const h=bande+k*0.62, d=k*1.25+0.2;
        const p0=tiP(kr,von[0]+raus[0]*d,von[1]+raus[1]*d,h), p1=tiP(kr,bis[0]+raus[0]*d,bis[1]+raus[1]*d,h);
        const q0=tiP(kr,von[0]+raus[0]*(d+1.3),von[1]+raus[1]*(d+1.3),h), q1=tiP(kr,bis[0]+raus[0]*(d+1.3),bis[1]+raus[1]*(d+1.3),h);
        const u0=tiP(kr,von[0]+raus[0]*d,von[1]+raus[1]*d,0), u1=tiP(kr,bis[0]+raus[0]*d,bis[1]+raus[1]*d,0);
        tiPoly(g,[u0,u1,p1,p0],k%2?"#2a3040":"#323a4c");
        tiPoly(g,[p0,p1,q1,q0],k%2?"#3a4255":"#434c62");
        const len=Math.hypot(bis[0]-von[0],bis[1]-von[1]), nx=(bis[0]-von[0])/len, ny=(bis[1]-von[1])/len;
        for(let s2=0.9,i=0;s2<len-0.5;s2+=1.75,i++){
          const im=publikumBank(tiBild("pub_a"),i*3+k*5+(seite>0?7:0)); if(!im)continue;
          const q=tiP(kr,von[0]+nx*s2+raus[0]*(d+0.55),von[1]+ny*s2+raus[1]*(d+0.55),h);
          g.drawImage(im,q[0]-36,q[1]-34,72,42);
        }
      }
      const a0=tiP(kr,von[0],von[1],0), a1=tiP(kr,bis[0],bis[1],0), b1=tiP(kr,bis[0],bis[1],bande), b0=tiP(kr,von[0],von[1],bande);
      tiPoly(g,[a0,a1,b1,b0],"#161b26","#4c566c",2);
    };
    tribuene([-17,-8.6],[17,-8.6],[0,-1],0);
    tribuene([-17,9],[-17,-8.6],[-1,0],1);
    // die Raenge etwas zurueckdunkeln, damit Platz und Figuren vorn stehen
    tiPoly(g,[tiP(kr,-17,-8.6,1),tiP(kr,17,-8.6,1),tiP(kr,17,-14,5),tiP(kr,-22,-14,5),tiP(kr,-22,9,5),tiP(kr,-17,9,1)],"rgba(9,12,20,.34)");
    const fahne=(x,y,f,k)=>{
      const fuss=tiP(kr,x,y,0), top=tiP(kr,x,y,3.4);
      g.strokeStyle="#c9c2b0"; g.lineWidth=3; g.beginPath(); g.moveTo(fuss[0],fuss[1]); g.lineTo(top[0],top[1]); g.stroke();
      tiPoly(g,[top,[top[0]+58,top[1]+12],[top[0]+52,top[1]+36],[top[0],top[1]+32]],f,"rgba(0,0,0,.55)",2);
      g.fillStyle="#0b0f17"; g.font="800 17px 'Barlow Condensed',sans-serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(k,top[0]+28,top[1]+20);
    };
    fahne(-6.3,14.8,farben[0],kurz[0]);      // vorn links neben der Heimbank: weiter hinten laege sie unter den Heim-Karten der App
    fahne(8,-7.9,farben[1],kurz[1]); fahne(13.6,-7.9,farben[1],kurz[1]);
    // Baenke der Mannschaften (vorn links: Heim, hinten rechts am Feldende: Gast)
    const bank=(x0,y0,x1,y1,f)=>{
      const h=0.45, o=[tiP(kr,x0,y0,h),tiP(kr,x1,y0,h),tiP(kr,x1,y1,h),tiP(kr,x0,y1,h)];
      tiPoly(g,[tiP(kr,x0,y1,0),tiP(kr,x1,y1,0),o[2],o[3]],"#3b2a1b");
      tiPoly(g,[tiP(kr,x1,y0,0),tiP(kr,x1,y1,0),o[2],o[1]],"#2f2216");
      tiPoly(g,o,"#7a5a38",f,2.5);
    };
    bank(TI_BANK[0].x0,TI_BANK[0].y0,TI_BANK[0].x1,TI_BANK[0].y1,farben[0]);
    bank(TI_BANK[1].x0,TI_BANK[1].y0,TI_BANK[1].x1,TI_BANK[1].y1,farben[1]);
    tiSt.bake=c; tiSt.bakeSchluessel=s;
    return c;
  }
  const TI_BANK=Object.freeze([{x0:-9.6,y0:8.2,x1:-1.3,y1:8.9},{x0:17.1,y0:-7.8,x1:17.8,y1:0.5}]);
  const tiBankPlatz=(seite,i)=>seite===0?{x:-8.8+i*1.75,y:7.9}:{x:16.8,y:-7.2+i*1.6};

  // Netz und Stuhl sind gezeichnet (kein passendes Iso-Bild vorhanden, s. Fehlliste im PR).
  function tiNetz(kr,wackel){
    const Y=TI.Y+0.75, hoehe=(y)=>0.92+0.15*Math.min(1,Math.abs(y)/Y);
    const pfosten=(y)=>{ const a=tiP(kr,0,y,0),b=tiP(kr,0,y,1.15); ctx.strokeStyle="#d7d0bd"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); };
    pfosten(-Y);
    const wk=(y)=>wackel?Math.sin(y*3+buehneT*60)*wackel*2.5*Math.max(0,1-Math.abs(y-wackel.y||0)):0;
    const oben=[], unten=[];
    for(let i=0;i<=24;i++){ const y=-Y+2*Y*i/24, q=tiP(kr,0,y,hoehe(y)), w=wackel?Math.sin(buehneT*55+i)*2.4*Math.max(0,1-Math.abs(y-wackel)/2):0; oben.push([q[0],q[1]+w]); unten.push(tiP(kr,0,y,0.04)); }
    tiPoly(ctx,oben.concat(unten.slice().reverse()),"rgba(12,16,24,.34)");
    ctx.strokeStyle="rgba(235,235,240,.28)"; ctx.lineWidth=1;
    for(let i=0;i<=24;i++){ ctx.beginPath(); ctx.moveTo(oben[i][0],oben[i][1]); ctx.lineTo(unten[i][0],unten[i][1]); ctx.stroke(); }
    for(const k of [0.33,0.66]){ ctx.beginPath(); oben.forEach((o,i)=>{ const x=o[0]+(unten[i][0]-o[0])*k, y=o[1]+(unten[i][1]-o[1])*k; i?ctx.lineTo(x,y):ctx.moveTo(x,y); }); ctx.stroke(); }
    ctx.strokeStyle="#f4f1e8"; ctx.lineWidth=3.4; ctx.beginPath(); oben.forEach((o,i)=>i?ctx.lineTo(o[0],o[1]):ctx.moveTo(o[0],o[1])); ctx.stroke();
    pfosten(Y);
  }
  const TI_STUHL=Object.freeze({x:0,y:-7.2,h:1.7});
  function tiStuhl(kr,pfiff){
    const {x,y,h}=TI_STUHL;
    const bein=(dx,dy)=>{ const a=tiP(kr,x+dx,y+dy,0),b=tiP(kr,x+dx*0.6,y+dy*0.6,h); ctx.strokeStyle="#8a8f9a"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); };
    bein(-0.6,-0.6); bein(0.6,-0.6); bein(-0.6,0.6); bein(0.6,0.6);
    for(const k of [0.35,0.7]){ tiLinie3(kr,[x-0.55,y+0.55,h*k],[x+0.55,y+0.55,h*k]); tiLinie3(kr,[x+0.55,y+0.55,h*k],[x+0.55,y-0.55,h*k]); }
    tiPoly(ctx,[tiP(kr,x-0.55,y-0.55,h),tiP(kr,x+0.55,y-0.55,h),tiP(kr,x+0.55,y+0.55,h),tiP(kr,x-0.55,y+0.55,h)],"#656a75","#c9a227",2);
    const im=pfiff?(tiBild("pfiff")||tiBild("schiri")):tiBild("schiri"), q=tiP(kr,x,y,h);
    if(im){ const g=78; ctx.drawImage(im,q[0]-g/2,q[1]-g*0.86,g,g); }
  }
  function tiLinie3(kr,a,b){ const p=tiP(kr,a[0],a[1],a[2]),q=tiP(kr,b[0],b[1],b[2]); ctx.strokeStyle="#777d89"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(p[0],p[1]); ctx.lineTo(q[0],q[1]); ctx.stroke(); }

  // ---------------- Figur und Schlaeger ----------------
  const tiMass=(u)=>{ const g=groesseFaktor(u.groesse); return g>1.12?1.12/g:1; };
  // Schlaghand aus der Silhouette (wie beim Degen in 46-10): am vorderen Rand auf halber Hoehe.
  function tiHandMessen(u,dir){
    try{
      const M={B:200,H:200,X:100,Y:170,K:2};
      if(!tiSt.mass){ const c=document.createElement("canvas"); c.width=M.B; c.height=M.H; tiSt.mass=c; tiSt.massG=c.getContext("2d",{willReadFrequently:true}); }
      const g=tiSt.massG; if(!g||typeof g.getImageData!=="function")return null;
      g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,M.B,M.H); g.imageSmoothingEnabled=false; g.translate(M.X,M.Y); g.scale(M.K,M.K);
      zeichneSprite(g,u,0,-19,true);
      const d=g.getImageData(0,0,M.B,M.H).data, deckt=(x,y)=>d[(y*M.B+x)*4+3]>200;
      let oben=-1; for(let y=0;y<M.Y&&oben<0;y++){ let n=0; for(let x=0;x<M.B;x++)if(deckt(x,y)&&++n>3){ oben=y; break; } }
      if(oben<0)return null;
      const hoch=Math.max(24,Math.min(M.Y,M.Y-oben)), y0=Math.max(0,Math.round(M.Y-hoch*0.60)), y1=Math.round(M.Y-hoch*0.34);
      let kante=null;
      for(let i=0;i<M.B&&kante==null;i++){ const x=dir>0?M.B-1-i:i; let n=0; for(let y=y0;y<=y1;y++)if(deckt(x,y))n++; if(n>=10)kante=x; }
      if(kante==null)return null;
      let sy=0,n=0; for(let k=0;k<=9;k++){ const x=kante-dir*k; for(let y=y0;y<=y1;y++)if(x>=0&&x<M.B&&deckt(x,y)){ sy+=y; n++; } }
      return {dx:(kante-dir*7-M.X)/M.K, dy:(sy/n-M.Y)/M.K, hoch:hoch/M.K};
    }catch(e){ return null; }
  }
  // Hand je Figur und Blickseite einmal in Ruhehaltung gemessen.
  function tiHand(u,dir){
    let h=tiSt.hand.get(u); if(!h){ h={}; tiSt.hand.set(u,h); }
    if(h[dir])return h[dir];
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt};
    u.vx=dir*2.9; u.vy=0; u.lunge=0; u.tgt=null;
    tennisSchlaegerAus=true;
    let m=null; try{ m=tiHandMessen(u,dir); }finally{ tennisSchlaegerAus=false; u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt; }
    if(!m)return {dx:dir*9,dy:-22,hoch:46};          // Bild noch nicht geladen: Standardstelle, spaeter neu messen
    h[dir]=m; return m;
  }
  const tiLang=(hand)=>tiK(hand.hoch*0.56,20,30);
  // Lage des Schlaegers in Figur-Einheiten relativ zum Fusspunkt: Winkel 0 = nach oben, positiv = zum Gegner hin.
  function tiSchlaegerLage(u,dir,winkel){
    const h=tiHand(u,dir), len=tiLang(h);
    return {h,len,kopf:[h.dx+dir*Math.sin(winkel)*len*0.74, h.dy-Math.cos(winkel)*len*0.74]};
  }
  const TI_TREFF=Object.freeze({schlag:1.35,aufschlag:0.25});
  function tiSchlaegerMalen(kr,q,u,dir,winkel,skala){
    const im=tiBild("schlaeger"); if(!im)return;
    const s=tiSchlaegerLage(u,dir,winkel), k=kr.fig*skala, len=s.len*k, b=len/56;   // Bildausschnitt 20,4 - 43,60
    ctx.save(); ctx.translate(q[0]+s.h.dx*k,q[1]+s.h.dy*k); ctx.scale(dir,1); ctx.rotate(winkel);
    ctx.drawImage(im,20,4,23,56,-23*b/2,-len*0.95,23*b,len);
    ctx.restore();
  }
  function tiFigur(kr,d){
    const q=tiP(kr,d.x,d.y,0), u=d.u, k=kr.fig*tiMass(u);
    ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(q[0],q[1],17*k,6.5*k,0,0,6.2832); ctx.fill();
    if(d.ring){ ctx.strokeStyle=d.ring; ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(q[0],q[1],19*k,7.5*k,0,0,6.2832); ctx.stroke(); }
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,ani:u.vizAniPhase};
    const phase=laufPhaseAusWeg(u,q[0],q[1],buehneT,LAUF_SCHRITT*k);
    u.vizAniPhase=(!d.bank&&Math.abs(d.vx)+Math.abs(d.vy)>=3)?phase:null;
    u.vx=d.vx; u.vy=d.vy; u.lunge=0; u.tgt=null;   // keine Angriffs-Pose: bei manchen Figuren waere das ein Bogenschuss; der Schwung kommt vom Schlaeger
    tennisSchlaegerAus=true;
    ctx.save(); ctx.globalAlpha=d.alpha==null?1:d.alpha; ctx.translate(q[0],q[1]); ctx.scale(k,k);
    const fv=laufFussVersatz(u);   // Fuesse auf den Ring (11-01)
    try{ zeichneSprite(ctx,u,0,-19+fv,true); }
    finally{ ctx.restore(); tennisSchlaegerAus=false; u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt; if(alt.ani===undefined)delete u.vizAniPhase; else u.vizAniPhase=alt.ani; }
    if(d.winkel!=null){ ctx.save(); ctx.globalAlpha=d.alpha==null?1:d.alpha; tiSchlaegerMalen(kr,[q[0],q[1]+fv*k],u,d.dir,d.winkel,tiMass(u)); ctx.restore(); }
  }
  // Blickrichtung aus der Laufrichtung im Bild: seitlich, sonst vorn/hinten.
  function tiBlickLauf(dx,dy){
    const sx=(dx-dy)*0.5, sy=(dx+dy)*0.25;
    return Math.abs(sx)>=Math.abs(sy)*1.4?{vx:sx>0?12:-12,vy:0}:{vx:0,vy:sy>0?12:-12};
  }
  // Schlaegerwinkel rund um den Treffzeitpunkt t0: ausholen, Treffer, durchschwingen.
  function tiSchwung(t,t0,aufschlag){
    const tr=aufschlag?TI_TREFF.aufschlag:TI_TREFF.schlag, d=t-t0;
    if(d<-0.11||d>0.1)return null;
    const von=aufschlag?-1.5:-1.2, nach=aufschlag?2.3:2.45;
    if(d<0){ const k=1+d/0.11; return k<0.55?0.6+(von-0.6)*(k/0.55):von+(tr-von)*((k-0.55)/0.45); }
    return tr+(nach-tr)*(d/0.1);
  }

  // ---------------- Ball ----------------
  // Bildpunkt des Schlaegerkopfs beim Treffen: dort beruehrt der Ball den Schlaeger.
  function tiTreffPunkt(kr,u,pos,dir,aufschlag){
    const q=tiP(kr,pos.x,pos.y,0), k=kr.fig*tiMass(u), s=tiSchlaegerLage(u,dir,aufschlag?TI_TREFF.aufschlag:TI_TREFF.schlag);
    return [q[0]+s.kopf[0]*k, q[1]+s.kopf[1]*k];
  }
  // Ballort zur Zeit t: {p:[px,py], schatten:[px,py]} oder null.
  function tiBallOrt(kr,pl,pa,t){
    const u=[pa.a,pa.b];
    const S=pl.schlaege;
    if(t<pl.lead*0.55)return null;
    const s0=S[0];
    if(t<s0.t0){        // Ballwurf vor dem Aufschlag
      const treff=tiTreffPunkt(kr,u[s0.wer],s0.von,-tiSeite(s0.wer),true), boden=tiP(kr,s0.von.x-tiSeite(s0.wer)*0.35,s0.von.y,0);
      const k=tiK((t-(s0.t0-pl.wurf))/pl.wurf,0,1);
      return {p:[treff[0],treff[1]+(1-k)*14-Math.sin(k*Math.PI)*16],schatten:boden};
    }
    let s=null; for(const x of S)if(t>=x.t0)s=x;
    const dir=-tiSeite(s.wer), von=tiTreffPunkt(kr,u[s.wer],s.von,dir,s.aufschlag), vonB=tiP(kr,s.von.x+dir*0.6,s.von.y,0);
    const bogen=(a,b,h,k)=>[a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k-4*h*k*(1-k)];
    const lerp=(a,b,k)=>[a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k];
    if(s.netz){
      const netz=tiP(kr,0,s.netz.y,0.6), fall=tiP(kr,s.ziel.x,s.ziel.y,0);
      if(t<s.t1){ const k=(t-s.t0)/(s.t1-s.t0); return {p:bogen(von,netz,14,k),schatten:lerp(vonB,tiP(kr,0,s.netz.y,0),k)}; }
      const k=tiK((t-s.t1)/(s.t2-s.t1),0,1); return {p:bogen(netz,fall,9,k),schatten:fall};
    }
    const ziel=tiP(kr,s.ziel.x,s.ziel.y,0);
    if(t<s.t1){
      const k=(t-s.t0)/(s.t1-s.t0);
      return {p:bogen(von,ziel,s.aufschlag?16:(TI_RL.bogen[s.typ]||(pl.ecke>6?58:30)),k),schatten:lerp(vonB,ziel,k)};
    }
    if(!s.letzte){
      const n=S[s.i+1], an=tiTreffPunkt(kr,u[n.wer],n.von,-tiSeite(n.wer),false), k=tiK((t-s.t1)/(n.t0-s.t1),0,1);
      return {p:bogen(ziel,an,16,k),schatten:lerp(ziel,tiP(kr,n.von.x-tiSeite(n.wer)*0.6,n.von.y,0),k)};
    }
    // Ausgang: der Ball springt weiter und bleibt liegen
    const fx=s.ziel.x+(s.ziel.x-s.von.x)*0.22, fy=s.ziel.y+(s.ziel.y-s.von.y)*0.22, weg=tiP(kr,tiK(fx,-15.5,15.5),tiK(fy,-7.8,7.8),0);
    const k=tiK((t-s.t1)/(0.16*pl.K),0,1);
    return {p:bogen(ziel,weg,22,k),schatten:lerp(ziel,weg,k)};
  }
  function tiBallMalen(b){
    if(b.spur)b.spur.forEach((q,i)=>{ ctx.fillStyle="rgba(234,255,77,"+(0.34-i*0.07)+")"; ctx.beginPath(); ctx.arc(q[0],q[1],4-i*0.7,0,6.2832); ctx.fill(); });
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(b.schatten[0],b.schatten[1],5,2.4,0,0,6.2832); ctx.fill();
    ctx.fillStyle="#eaff4d"; ctx.strokeStyle="#4b5a10"; ctx.lineWidth=1.3; ctx.beginPath(); ctx.arc(b.p[0],b.p[1],5.4,0,6.2832); ctx.fill(); ctx.stroke();
  }
  function tiStaub(kr,x,y,alter,gross){
    const im=tiBild("staub"); if(!im||alter<0||alter>0.2)return;
    const f=Math.min(7,Math.floor(alter/0.025)), q=tiP(kr,x,y,0), g=gross?46:34;
    ctx.save(); ctx.globalAlpha=1-alter*3; ctx.drawImage(im,f*32,0,32,32,q[0]-g/2,q[1]-g*0.66,g,g); ctx.restore();
  }

  // ---------------- Beschriftung ----------------
  const tiName=(u,max)=>{ const n=String(u&&u.n||"?"); return n.length>(max||16)?n.slice(0,(max||16)-1)+"…":n; };
  const tiDuellName=(d,s,max)=>d.seiten[s].map(u=>tiName(u,d.seiten[s].length>1?11:(max||18))).join(" / ");
  function tiText(txt,x,y,farbe,px,ausrichtung,schrift){
    ctx.font="800 "+px+"px "+(schrift||"'Barlow Condensed',sans-serif"); ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle";
    ctx.lineJoin="round"; ctx.lineWidth=Math.max(3,px*0.2); ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function tiTafel(x,y,w,h,rand){ ctx.fillStyle="rgba(10,13,20,.86)"; ctx.fillRect(x,y,w,h); ctx.strokeStyle=rand||"rgba(255,255,255,.18)"; ctx.lineWidth=1.5; ctx.strokeRect(x,y,w,h); }
  // Links unten: das laufende Duell (wer schlaegt auf, wie steht es). Rechts unten: alle Duelle (wer hat gewonnen). Unten, weil oben die HUD-Karten der App liegen.
  function tiStandTafel(L,d,stand,aufschlag,fertig,farben,ri){
    const x=12, y=H-98, w=292;
    tiTafel(x,y,w,86);
    const runden=bnBloecke(BB());   // Tennis in Runden (23.12.): welche Runde dieses Duell gerade spielt
    tiText("DUELL "+d.nr+" VON "+L.duelle.length+(d.seiten[0].length>1?" · DOPPEL":"")+(runden>1?" · RUNDE "+(bnBlockVon(BB(),ri)+1)+" VON "+runden:""),x+10,y+13,"#aab3c4",13,"left");
    for(let s=0;s<2;s++){
      const yy=y+38+s*28;
      ctx.fillStyle=farben[s]; ctx.fillRect(x+8,yy-11,5,22);
      tiText(tiDuellName(d,s,20),x+22,yy,"#f2efe6",17,"left");
      if(aufschlag===s&&!fertig){ ctx.fillStyle="#eaff4d"; ctx.beginPath(); ctx.arc(x+w-52,yy,5,0,6.2832); ctx.fill(); }
      tiText(String(stand[s]),x+w-18,yy,stand[s]>stand[1-s]?"#ffd66b":"#dfe6ef",24,"right");
    }
  }
  function tiDuellListe(L,p,entschieden,farben){
    const w=178, x=W-w-6, zh=19, y=8;      // oben rechts ueber den Raengen; unten rechts steht die Gastbank
    tiTafel(x,y,w,22+L.duelle.length*zh);
    tiText("DUELLE",x+10,y+12,"#aab3c4",12,"left");
    L.duelle.forEach((d,i)=>{
      const yy=y+30+i*zh, bis=entschieden?p:p-1;
      const stand=[0,0]; let gespielt=0, letztes=-1;
      for(const pa of L.paare){ if(pa.d!==d)continue; if(pa.p<=bis){ stand[pa.ra.punktGewinner]++; gespielt++; letztes=pa.p; } }
      const fertig=letztes===d.letztes, vorn=stand[0]>stand[1]?0:stand[1]>stand[0]?1:-1;
      const jetzt=L.paare[p].d===d&&!fertig;
      if(jetzt){ ctx.fillStyle="rgba(255,214,107,.16)"; ctx.fillRect(x+3,yy-9,w-6,18); }
      tiText(String(d.nr),x+14,yy,"#aab3c4",13,"left");
      if(vorn>=0&&fertig){ ctx.fillStyle=farben[vorn]; ctx.fillRect(x+30,yy-6,12,12); }
      tiText(tiName(d.seiten[vorn<0?0:vorn][0],13),x+48,yy,gespielt?"#f2efe6":"#7b8496",13,"left");
      tiText(gespielt?stand[0]+":"+stand[1]:"–",x+w-10,yy,fertig?"#ffd66b":"#dfe6ef",14,"right");
    });
  }
  function tiAusgangWort(pl){ return pl.art==="ass"?"ASS!":pl.art==="winner"?"WINNER!":pl.art==="netz"?"NETZ!":"AUS!"; }
  // Entscheidung am Aufprall: Wort, Marke und wer den Punkt bekommt.
  function tiAusgang(kr,pa,pl,alpha,farben,sicht){
    const s=pl.schlaege[pl.schlaege.length-1], q0=tiP(kr,s.ziel.x,s.ziel.y,0), q=sicht?sicht(q0):q0, W1=pl.W;
    const farbe=pl.art==="aus"?"#ff6a5e":pl.art==="netz"?"#dfe4ee":pl.art==="ass"?"#ffd23a":"#7fe0a0";
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.strokeStyle=farbe; ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(q[0],q[1],13,6,0,0,6.2832); ctx.stroke();
    ctx.fillStyle=farbe; ctx.beginPath(); ctx.ellipse(q[0],q[1],4,2,0,0,6.2832); ctx.fill();
    // Regie: oben liegt die Tafel, das Wort rutscht dann unter die Marke statt dahinter.
    const frei=tiRgInfo(pa)&&sicht?tiRgOben()+104:60;
    let yy=tiK(q[1]-50<frei?Math.max(frei,q[1]+34):q[1]-50,60,H-40); const xx=tiK(q[0],120,W-190);   // hoch genug, dass der Ball darunter sichtbar bleibt
    // Regie: das Wort nicht quer ueber einen Spieler am Ball
    if(tiRgInfo(pa)&&sicht){ const k=(tiSt.koepfe||[]).find(k=>xx+55>k.l&&xx-55<k.r&&yy+10>k.t&&yy-18<k.b); if(k)yy=k.t-12>frei?k.t-12:Math.min(H-40,k.b+44); }
    tiText(tiAusgangWort(pl),xx,yy,farbe,30,"center","'RaniraSeason',Georgia,serif");
    if(!tiRgInfo(pa))tiText("Punkt "+tiName(W1===0?pa.a:pa.b,18),xx,yy+24,farben[W1],18);
    ctx.restore();
  }
  // Kleine Ansage unten links neben der Stand-Tafel: dort liegt weder der Platz (vordere Ecke unten mittig) noch eine Bank.
  function tiBanner(titel,zeile,zeile2,farbe,alpha){
    ctx.save(); ctx.globalAlpha=tiK(alpha,0,1);
    ctx.font="800 22px 'RaniraSeason',Georgia,serif";
    let w=ctx.measureText(titel).width;
    ctx.font="600 15px 'Barlow Condensed','Barlow',sans-serif";
    w=Math.ceil(Math.max(200,w,ctx.measureText(zeile).width,ctx.measureText(zeile2).width))+28;
    const h=70, x=314, y=H-h-12, mx=x+w/2;
    tiTafel(x,y,w,h,farbe);
    tiText(titel,mx,y+18,farbe,22,"center","'RaniraSeason',Georgia,serif");
    tiText(zeile,mx,y+40,"#f2efe6",15);
    tiText(zeile2,mx,y+57,"#aab3c4",15);
    ctx.restore();
  }

  // ---------------- Das Bild ----------------
  function tennisIsoZeichnen(){
    tiBilderStart(); tiRgKnopfPflegen();
    const L=tiLage(); if(!L)return;
    const {pa,pl,p}=L, liste=L.L, d=pa.d;
    const farben=[css("--home"),css("--away")];
    const kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const inPause=!L.schluss&&buehneT<buehneBlockPauseBis;
    const t=inPause?0:L.t;
    const vor=L.vor, vorPl=vor?tiPlan(vor):null, inLead=!L.schluss&&t<pl.lead;
    const entschieden=L.schluss||(!inLead&&t>=(tiRgInfo(pa)?pl.tEnt:pl.D-0.001))||(buehneZeiger%2===1&&p===Math.floor(buehneZeiger/2));
    // Kamera: sanft ein Stueck zum Geschehen
    let bm=null;
    { const s=pl.schlaege; let x=0,y=0;
      const akt=s.reduce((z,c)=>t>=c.t0?c:z,null);
      if(akt){ x=(akt.von.x+akt.ziel.x)*0.5*0.22; y=(akt.von.y+akt.ziel.y)*0.5*0.15; }
      const dt=tiSt.letzteT==null?1:buehneT-tiSt.letzteT, a=!running||dt<0||dt>1?1:1-Math.exp(-3*dt);
      const c=tiSt.kam||{x:0,y:0}; tiSt.kam={x:c.x+(x-c.x)*a,y:c.y+(y-c.y)*a}; tiSt.letzteT=buehneT; }
    const kr=tiKr(), rg=tiRgInfo(pa);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#10151d"; ctx.fillRect(0,0,W,H);
    const tEnt=rg?pl.tEnt:pl.D;
    // Nahkamera (Regie): waehrend des Ballwechsels nah an die beiden Schlagenden und das Ziel, beim Ansagen weit.
    let zz=1, zf=[W/2,H/2];
    if(rg&&!L.schluss&&!inPause){
      // Aufschlaeger UND Rueckschlaeger (samt Doppelpartnern) sind immer ganz im Bild, ueber der Bedienleiste; die Tafel weicht ihnen seitlich aus (tiRgX).
      const laeuft=t>=pl.lead, pts=[];
      const figur=(o)=>{ const f=tiP(kr,o.x,o.y,0), k=tiP(kr,o.x,o.y,3.2), b=(f[1]-k[1])*0.45; pts.push([f[0]-b,f[1]+34],[f[0]+b,k[1]]); };
      const ruhig=laeuft&&pl.n>=5&&tiRlAn();
      for(const sp of [0,1]){
        if(ruhig)for(const k of pl.tracks[sp])figur({x:k[1],y:k[2]});       // alle Laufziele des Wechsels: die Kamera steht, statt bei jedem Schlag zu pumpen
        else figur(laeuft?tiSpur(pl.tracks[sp],t):pl.start[sp]);
        if(pa.d.seiten[sp].length>1)figur(tiPartnerOrt(pl,sp));
      }
      for(const sl of pl.schlaege)if(laeuft&&(ruhig||t>=sl.t0-0.05)&&sl.ziel){
        pts.push(tiP(kr,sl.ziel.x,sl.ziel.y,0));
        if(ruhig&&sl.typ==="lob"){ const m=tiP(kr,(sl.von.x+sl.ziel.x)/2,(sl.von.y+sl.ziel.y)/2,0); pts.push([m[0],m[1]-TI_RL.bogen.lob-20]); }
      }
      const xs=pts.map(q=>q[0]), ys=pts.map(q=>q[1]);
      // Unter der Tafel beginnt das freie Bild: Ansage (mit Lueckenzeile 104 px) und Ergebnis (76 px) sind hoch, waehrend des Ballwechsels bleibt nur die schmale Zeile.
      const tafel=!laeuft?(rg.luecke?104:76):t>=pl.tEnt?76:28;
      const oben=tiRgOben()+tafel+14, unten=tiRgUnten();
      zz=tiK(Math.min(W*0.8/Math.max(1,Math.max(...xs)-Math.min(...xs)),(unten-oben)/Math.max(1,Math.max(...ys)-Math.min(...ys))),0.72,laeuft?1.65:1);
      zf=[(Math.max(...xs)+Math.min(...xs))/2,(Math.max(...ys)+Math.min(...ys))/2-((oben+unten)/2-H/2)/zz];
    }
    { const dt=tiSt.zLetzt==null?1:buehneT-tiSt.zLetzt, a=!running||dt<0||dt>1||tiSt.pn!==p?1:1-Math.exp(-12*dt);
      const c=tiSt.z||{z:1,x:W/2,y:H/2}; const n={z:c.z+(zz-c.z)*a,x:c.x+(zf[0]-c.x)*a,y:c.y+(zf[1]-c.y)*a}; tiSt.z=n; tiSt.zLetzt=buehneT; }
    if(tiSt.pn!==p){ tiSt.pn=p; if(rg&&rg.zeigen)tiRgRuhe(); }
    const bx=kr.ex-TI_RAND.x-W/2, by=kr.ey-TI_RAND.y-H*0.50;
    const Z=tiSt.z, zx=tiK(Z.x,bx+W/(2*Z.z),bx+W+2*TI_RAND.x-W/(2*Z.z)), zy=tiK(Z.y,by+H/(2*Z.z),by+H+2*TI_RAND.y-H/(2*Z.z));
    const sicht=(q)=>[W/2+(q[0]-zx)*Z.z, H/2+(q[1]-zy)*Z.z];
    ctx.save(); ctx.translate(W/2,H/2); ctx.scale(Z.z,Z.z); ctx.translate(-zx,-zy);
    const boden=tiBacken(farben,kurz), basis=[W/2,H*0.50];
    ctx.drawImage(boden,Math.round(kr.ex-TI_RAND.x-basis[0]),Math.round(kr.ey-TI_RAND.y-basis[1]));

    // Figuren: die beiden am Ball, im Doppel die Partner vorn am Netz, alle anderen auf der Bank
    const szene=[];
    const akteure=[pa.a,pa.b], imSpiel=new Set([pa.a,pa.b]);
    for(const s of [0,1]){
      const u=akteure[s];
      let pos;
      if(inLead&&p>0){
        // vom letzten Standort (oder von der Bank) zur Aufschlagstellung
        const von=vor&&(s===0?vor.a:vor.b)===u?vorPl.ende[s]:vor&&vor.d===d?(s===0?pa.d.seiten[0]:pa.d.seiten[1]).includes(u)?tiPartnerOrt(vorPl,s):pl.start[s]:tiBankPlatz(s,0);
        const k=tiK(t/(pl.lead*0.92),0,1), q=k*k*(3-2*k);
        pos={x:von.x+(pl.start[s].x-von.x)*q,y:von.y+(pl.start[s].y-von.y)*q,v:Math.hypot(pl.start[s].x-von.x,pl.start[s].y-von.y)/pl.lead*(k<1?1:0),dx:pl.start[s].x-von.x,dy:pl.start[s].y-von.y};
      } else pos=tiSpur(pl.tracks[s],t);
      const dir=-tiSeite(s);
      let winkel=0.65, schwingt=false;
      for(const sl of pl.schlaege){ if(sl.wer!==s)continue; const w=inLead?null:tiSchwung(t,sl.t0,sl.aufschlag); if(w!=null){ winkel=w; schwingt=true; } }
      // beim Fehlschlag geht der Schlaeger runter
      if(entschieden&&pl.W!==s&&!schwingt)winkel=2.5;
      const laeuft=pos.v>0.8&&!schwingt, blick=laeuft?tiBlickLauf(pos.dx,pos.dy):{vx:dir*2.9,vy:0};
      szene.push({u,x:pos.x,y:pos.y,vx:blick.vx,vy:blick.vy,dir,winkel:laeuft?0.65:winkel,schwingt,ring:farben[s],schild:true,farbe:farben[s]});
    }
    for(const s of [0,1]){
      const partner=d.seiten[s].find(u=>u!==akteure[s]); if(!partner)continue;
      imSpiel.add(partner);
      const o=tiPartnerOrt(pl,s), dir=-tiSeite(s);
      szene.push({u:partner,x:o.x,y:o.y,vx:dir*2.9,vy:0,dir,winkel:0.65,ring:farben[s],schild:true,farbe:farben[s]});
    }
    // Bank: wartende Spieler mit ihrem Ergebnis
    for(const s of [0,1]){
      let i=0;
      for(const dd of liste.duelle)for(const u of dd.seiten[s]){
        if(imSpiel.has(u))continue;
        const o=tiBankPlatz(s,i++);
        const bis=entschieden?p:p-1, stand=[0,0]; let letztes=-1;
        for(const q of liste.paare)if(q.d===dd&&q.p<=bis){ stand[q.ra.punktGewinner]++; letztes=q.p; }
        const fertig=letztes===dd.letztes;
        const jubel=entschieden&&pl.W===s&&!inLead;
        szene.push({u,x:o.x,y:o.y-(jubel?0.15*Math.abs(Math.sin(buehneT*14+i)):0),vx:s===0?0:-2.9,vy:s===0?-2.9:0,dir:-tiSeite(s),ring:farben[s],bank:true,
          zettel:fertig?(stand[s]>stand[1-s]?"gewonnen "+stand[s]+":"+stand[1-s]:stand[s]<stand[1-s]?"verloren "+stand[s]+":"+stand[1-s]:"remis "+stand[s]+":"+stand[1-s]):"",farbe:farben[s]});
      }
    }
    // Tiefensortierung: Stuhl und alles hinter dem Netz, Netz, davor
    const tiefe=(x,y)=>x+y;
    const hinten=szene.filter(o=>o.x<0), vorn=szene.filter(o=>o.x>=0);
    const ball=inPause||(rg?t<pl.ts-pl.wurf:pa.neuDuell&&inLead&&t>0.15)?null:(inLead&&t<pl.lead*0.55?(vorPl?tiBallOrt(kr,vorPl,vor,vorPl.D+t):null):tiBallOrt(kr,pl,pa,t));
    // kurze Flugspur: dieselbe Bahn ein paar Augenblicke frueher
    if(ball&&!inLead&&!entschieden){
      ball.spur=[];
      for(let k=1;k<=4;k++){ const b=tiBallOrt(kr,pl,pa,t-k*0.012); if(b&&Math.hypot(b.p[0]-ball.p[0],b.p[1]-ball.p[1])>6)ball.spur.push(b.p); }
    }
    const ballHinten=ball&&ball.schatten[0]!=null&&tiBallSeite(kr,ball)<0;
    let wackel=null;
    { const s=pl.schlaege[pl.schlaege.length-1]; if(s.netz&&t>=s.t1&&t<s.t1+0.14)wackel=s.netz.y; }
    const stuhlTiefe=tiefe(TI_STUHL.x,TI_STUHL.y);
    let stuhlDa=false;
    const male=(liste2,mitStuhl)=>{
      for(const o of liste2.sort((a,b)=>tiefe(a.x,a.y)-tiefe(b.x,b.y))){
        if(mitStuhl&&!stuhlDa&&tiefe(o.x,o.y)>stuhlTiefe){ tiStuhl(kr,entschieden&&!inLead&&pl.art!=="winner"); stuhlDa=true; }
        tiFigur(kr,o);
      }
      if(mitStuhl&&!stuhlDa){ tiStuhl(kr,entschieden&&!inLead&&pl.art!=="winner"); stuhlDa=true; }
    };
    male(hinten,true);
    if(ball&&ballHinten)tiBallMalen(ball);
    tiNetz(kr,wackel);
    male(vorn,false);
    if(ball&&!ballHinten)tiBallMalen(ball);
    // Staub beim Aufprall
    if(!inPause){
      for(const s of pl.schlaege)if(!s.netz)tiStaub(kr,s.ziel.x,s.ziel.y,t-s.t1,s.letzte);
    }
    // Namensschilder und Ergebnis-Zettel unter den Fuessen, ohne sich zu verdecken
    ctx.restore();   // Ende Nahkamera: Schilder und Tafeln in Bildschirmpunkten
    const schilder=[];
    for(const o of szene){
      if(rg&&o.bank&&Z.z>1.1)continue;
      const q=sicht(tiP(kr,o.x,o.y,0)), ganzerName=rg&&(o.u===pa.a||o.u===pa.b);
      schilder.push({x:q[0],y:q[1]+15*Z.z,text:ganzerName?tiName(o.u,26):kernKuerzel(o.u),farbe:o.farbe});
      if(o.bank&&o.zettel)schilder.push({x:q[0],y:q[1]+15*Z.z+16,text:o.zettel,farbe:"#c9ced9"});
    }
    feldIsoSchilder(schilder);
    // Schlagwort am Schlagenden (Stopp, Lob, Druck, Winkel, Rettung) und je Schlag ein Aufschlag-Ton
    if(rg&&!inPause&&!entschieden&&t>=pl.ts&&tiRlAn()){
      const akt=pl.schlaege.reduce((z,c)=>t>=c.t0?c:z,null);
      if(akt){
        const marke=p*100+akt.i;
        if(running&&akt.i>0&&tiSt.schlagTon!==marke){ tiSt.schlagTon=marke; sfx("tennis","aufschlag"); }
        const wort=TI_RL.wort[akt.typ], alter=(t-akt.t0)*(zeitFaktor()||1);
        if(wort&&alter<0.6){ const q=sicht(tiP(kr,akt.von.x,akt.von.y,3.5));
          ctx.save(); ctx.globalAlpha=tiK((0.6-alter)*5,0,1); tiText(wort,tiK(q[0],60,W-60),Math.max(tiRgOben()+44,q[1]),akt.typ==="rettung"?"#7fe0a0":"#ffd23a",24,"center","'RaniraSeason',Georgia,serif"); ctx.restore(); }
      }
    }

    // Entscheidung: am laufenden Ball, waehrend des Anlaufs noch die des vorigen
    if(!inPause){
      if(entschieden&&!inLead)tiAusgang(kr,pa,pl,1,farben,sicht);
      else if(!rg&&inLead&&vor)tiAusgang(kr,vor,vorPl,tiK((0.9-t/pl.lead)*4,0,1),farben,sicht);
    }
    // Tafeln
    const stand=entschieden&&!inLead?pa.nachher:pa.vorher;
    // Waehrend der Zwischenstand-Karte (zeichneBuehneZwischenstand) nicht: die Karte laege sonst auf der Tafel.
    // Wo die Spieler am Ball im Bild stehen (die Regie-Tafeln weichen ihnen aus)
    tiSt.koepfe=szene.filter(o=>!o.bank).map(o=>{ const f=sicht(tiP(kr,o.x,o.y,0)), k=sicht(tiP(kr,o.x,o.y,3.2)), b=(f[1]-k[1])*0.45; return {l:f[0]-b,r:f[0]+b,t:k[1],b:f[1]}; });
    if(rg){ if(inPause)tiRgPause(liste,pa); else if(!L.schluss)tiRgTafeln(liste,pa,pl,t,entschieden&&!inLead,farben); }
    else if(!(buehneZwischenstand&&buehneT<buehneZwischenstand.bis&&!L.schluss))tiStandTafel(liste,d,stand,pl.S,p===d.letztes&&entschieden,farben,pa.ri);
    // im App-HUD steht die Duell-Leiste oben (Stand und Sieger je Duell); dort braucht es die eigene Liste nicht.
    if(!fiImHud()&&!rg)tiDuellListe(liste,p,entschieden&&!inLead,farben);
    if(L.schluss){
      const sieg=[0,0];
      for(const dd of liste.duelle){ const s=dd.stand; if(s[0]>s[1])sieg[0]++; else if(s[1]>s[0])sieg[1]++; else { sieg[0]+=0.5; sieg[1]+=0.5; } }
      const fmt=(v)=>String(v).replace(".5","½");
      const g=sieg[0]>sieg[1]?0:sieg[1]>sieg[0]?1:-1;
      tiBanner(g<0?"Unentschieden":kurz[g]+" gewinnt","den Mannschaftskampf",kurz[0]+" "+fmt(sieg[0])+" : "+fmt(sieg[1])+" "+kurz[1],g<0?"#dfe6ef":farben[g],1);
    } else if(rg){ /* Ansage und Ergebnis stehen in tiRgTafeln */
    } else if(!inPause&&pa.neuDuell&&inLead){
      // erst das Ergebnis des vorigen Duells, dann die Ansage des neuen
      const vorbei=vor&&vor.p===vor.d.letztes;
      if(vorbei&&t<pl.lead*0.5){
        const s=vor.d.stand, g=s[0]>s[1]?0:s[1]>s[0]?1:-1;
        tiBanner(g<0?"Duell "+vor.d.nr:tiDuellName(vor.d,g,20),g<0?"endet remis":"gewinnt das Duell",s[0]+" : "+s[1],g<0?"#dfe6ef":farben[g],1);
      } else tiBanner("Duell "+d.nr+(bnBloecke(BB())>1?" · Runde "+(bnBlockVon(BB(),pa.ri)+1):"")+(pa.vorher[0]+pa.vorher[1]?" · "+pa.vorher[0]+" : "+pa.vorher[1]:""),tiDuellName(d,0,16)+" gegen "+tiDuellName(d,1,16),"Aufschlag "+tiName(akteure[pl.S],20),"#ffd66b",1);
    } else if(!inPause&&!entschieden&&t<pl.ts+0.08){
      tiText("Aufschlag "+tiName(akteure[pl.S],20),W/2,H-22,farben[pl.S],20);
    } else if(!inPause&&entschieden&&p===d.letztes){
      const s=d.stand, g=s[0]>s[1]?0:s[1]>s[0]?1:-1;
      tiBanner(g<0?"Duell "+d.nr:tiDuellName(d,g,20),g<0?"endet remis":"gewinnt das Duell",s[0]+" : "+s[1],g<0?"#dfe6ef":farben[g],1);
    }
    ctx.restore();
  }
  // Liegt der Ball hinter dem Netz? (x+y allein sagt das nicht: der Schatten am Boden entscheidet.)
  function tiBallSeite(kr,ball){
    const a=kr.ans, sx=(ball.schatten[0]-kr.ex)/kr.T, sy=(ball.schatten[1]-kr.ey)/kr.T;
    const det=a.a*a.d-a.c*a.b; return (a.d*sx-a.c*sy)/det;
  }
  // Partner im Doppel: am Netz, auf der Seite, die der Spieler am Ball nicht deckt.
  function tiPartnerOrt(pl,s){ return {x:tiSeite(s)*3.6, y:pl.start[s].y>0?-2.4:2.4}; }
  function tiBodenIso(){ ctx.fillStyle="#10151d"; ctx.fillRect(0,0,W,H); }
  function sondenTennisIso(){ return {
    tennisBild:(m)=>{ const vorher=tiWunsch; tiWunsch=m==="iso"||m==="alt"?m:null; if(disc==="tennis"&&!running)draw(); return vorher; },
    // Sonde (30.12.): Schlagzahl je Ballwechsel neu gegen alt, mit den Tennis-Werten beider Spieler; dazu die Dauer des Zusammenschnitts. Aendert nichts am Lauf.
    tennisWechsel:()=>{ const L=tiListe(); if(!L)return null; return L.paare.map(pa=>{ const w=tiWechsel(pa), e=tiArt(pa,true);
      const v=tiArt(pa,false); return {ea:tiEig(pa.a),eb:tiEig(pa.b),art:e.art,artAlt:v.art,n:w.n,alt:v.art==="ass"?1:(((v.art==="netz"||v.art==="aus")?v.L:v.W)===v.S?3:2),typen:w.typen}; }); },
    // Sonde: Laenge des Zusammenschnitts in Zuschauer-Sekunden mit (true) oder ohne (false) lange Ballwechsel.
    tennisZeit:(rally)=>{ const L=tiListe(); if(!L)return null; const vorher=tiSt.rgLauf; tiRlWunsch=!!rally; tiSt.rgLauf=true; tiPlaene=new WeakMap(); tiRgPlanen();
      const g=L.paare.filter(pa=>tiSt.rg.info[pa.p].zeigen), s=g.reduce((z,pa)=>z+tiPlan(pa).D,0)*(zeitFaktor()||1);
      tiRlWunsch=null; tiSt.rgLauf=vorher; tiSt.rg=null; tiPlaene=new WeakMap(); return {gezeigt:g.length,von:L.paare.length,sek:Math.round(s)}; },
    tennisRegie:()=>{ const L=tiListe(); return L&&tiSt.rg?L.paare.map(pa=>({p:pa.p,d:pa.d.nr,...tiSt.rg.info[pa.p]})):null; },
    tennisIsoStand:()=>{ const L=tennisIsoAktiv()?tiLage():null; return L?{p:L.p,paare:L.L.paare.length,t:L.t,D:L.pl.D,lead:L.pl.lead,ts:L.pl.ts,art:L.pl.art,n:L.pl.n,aufschlag:L.pl.S,gewinner:L.pl.W,duell:L.pa.d.nr,neuDuell:L.pa.neuDuell,stand:L.pa.nachher,schlaege:L.pl.schlaege.map(s=>({wer:s.wer,t0:s.t0,t1:s.t1})),zeiger:buehneZeiger,done}:null; }
  }; }
  // </hash-aus>
