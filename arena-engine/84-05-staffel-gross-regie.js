  // ===================================================================================
  // DIE GROSSE STAFFEL (Variante D), SCHEIBE 3: REGIE, EINBLENDUNGEN, KOMMENTAR- UND HUD-DATEN (18.12.).
  // Bau: docs/design/staffel-gross-bau-18-12.md (Abschnitt "Scheibe 3"); die Anzeige (Rangturm, Karte, Chips, Zeichnen der Einblendungen) steht in 84-04.
  //
  // REINE FUNKTIONEN, kein DOM, kein Zeichnen, kein rr(), kein Math.random, nichts am Laeufer- oder Spielerobjekt (Zustand in `R`): sie laufen im Node-Motor
  // (tests/staffel-gross-regie.test.ts) wie im Browser. Sie LESEN den Motorzustand aus 84-02 (S.teams, S.laeufer, S.ereignisse) und die Lage aus 84-03 (sgzLage,
  // sgzGruppe). Der Fingerabdruck der Wertung bewegt sich nicht.
  //
  // REGIE-KAMERA. Die Kern-Regie (61-10, regieSchritt, unveraendert) entscheidet, WANN geschnitten wird (Prioritaet, Ansage 1 s vorher, Mindestdauer 2 s,
  // 3 s zwischen harten Schnitten, knappes Ende, freier Modus). Dieses Modul liefert ihr die Ereignisse und setzt ihre Einstellung in ein Kamerabild um:
  //   Spitzengruppe   die Totale (Fuehrender plus alle bis 18 m dahinter plus Wartende der Wechselteams), wie in Scheibe 2
  //   Wechselgasse    mindestens drei Wechsel innerhalb von 2 s (vorhergesagt aus Strecke und Tempo der Teams)
  //   Stabuebergabe   die Uebergabe eines Spitzenteams (Rang 1 bis 3): Gebender und Uebernehmender zusammen im Bild, die Kamera haelt auf der Uebergabe (vorhergesagt, 20.12.)
  //   Ueberrundung    ein Spitzenteam laeuft auf einen Ueberrundeten auf (vorhergesagt)
  //   Fuehrungswechsel  der Zweite geht an den Fuehrenden heran (vorhergesagt) bzw. ist vorbei (gemeldet)
  //   Kontakt         Ellbogen/Verhaken/Foul/Abprall: Akteur und Ziel zusammen im Bild, die Kamera haelt mindestens 2 s (gemeldet, Schnitt 1 s danach)
  //   Stab faellt     gemeldet wie Kontakt
  //   Schlusssprint, Zieleinlauf   der Fuehrende auf der letzten Runde, danach die ersten Ankommenden (vorhergesagt)
  // Weil der Motor live rechnet, kennt die Regie nur Ereignisse, die sie aus dem Stand VORHERSAGEN kann (Weg und Tempo: Wechsel, Ueberrundung, Fuehrung, Ziel) und
  // solche, die gerade MELDET (Kontakt, Stab): die Kern-Regie schneidet auf Gemeldetes erst nach ihrer Ansage (1 s). Der Gefilmte (erste Figur der Einstellung)
  // bleibt immer im sichtbaren Bild: die Kamera sitzt NACH dem Weichfilter in einer Innenzone um ihn (Wache), bei harten Schnitten springt sie sofort.
  // `ansicht` bestimmt das sichtbare Bild: links die Kante des Rangturms (Pixel), darin die Mitte; alles in Pixeln der Zeichenleinwand.
  //
  // KOMMENTAR- UND HUD-DATEN (nur Daten, die Anschluss-Scheibe haengt sie an 70-02 und 71-01): staffelGrossKommentarEreignisse(), staffelGrossHudDaten().
  // ===================================================================================
  const SGR=Object.freeze({
    dt:1/30,
    // Zoomgrenzen je Einstellung (in Vielfachen von U = Leinwandhoehe/1080)
    zoomNah:2.1, zoomMittel:1.55, zoomMin:0.7,
    // Wechselgasse: mindestens drei Teams, die innerhalb von 2 s wechseln; Figuren hoechstens 20 m von der Wechsellinie
    gasseMin:3, gasseFensterS:2.0, gasseRadiusM:20, gasseHorizontS:6,
    // Einzelne Stabuebergabe (20.12.): die Spitzenteams (Rang 1 bis 3) zeigt die Kamera bei ihrer Uebergabe; der Fuehrende nah (Wichtigkeit 7), Rang 2 und 3 mittel (5, unter der
    // Wechselgasse 6/7). Vorhergesagt aus Strecke und Tempo (der Anlauf beginnt 14 m vor der Linie); gefilmt wird der Uebernehmende, der Gebende bleibt noch `uebergabeNachS` nach der Beruehrung im Bild, danach folgt die Kamera dem Uebernehmenden
    uebergabeSpitze:3, uebergabeHorizontS:6.5, uebergabeNachS:1.0,
    // Ueberrundung: Vorhersage bis 5,7 s, der Schnitt soll etwa 2 s vor dem Vorbeilauf stehen (Ereigniszeit 1,2 s davor)
    ueberHorizontS:5.7, ueberVorlaufS:1.2, ueberSpitze:3,
    // Fuehrungswechsel: Zweiter hoechstens 9 m dahinter und schneller
    fuehrungLuecke:9, fuehrungHorizontS:5.5,
    // Kontakt und Stab: gemeldet, die Kern-Regie schneidet 1 s nach der Meldung
    meldeVerzugS:1.55, halteS:10,
    // Schlusssprint und Ziel
    sprintHorizontS:7.7, sprintVorlaufS:3.2, zielVorlaufS:0.6, knappLuecke:14, knappLueckeVoraus:40, knappRest:120,
    // Sichtweiten fuer "Fahrt statt Schnitt" (Bodenmeter)
    sichtMittel:14, sichtNah:8,
    // Wache: Innenzone um den Gefilmten (Anteil des sichtbaren Bildes)
    innenX:0.38, innenY:0.26,
    // Weichfilter wie Scheibe 2
    tauPos:0.5, tauZoomEin:1.2, tauZoomAus:0.55, tauSanft:0.3, tauFrei:0.22
  });

  // ---- Hilfen --------------------------------------------------------------------------------------------------
  const sgrGrenze=(v,a,b)=>v<a?a:(v>b?b:v);
  // Sichtbares Bild aus Leinwandgroesse und der rechten Kante des Rangturms (Pixel): `links`
  function sgrAnsicht(cw,ch,links){
    const U=ch/1080*(sgz.zk||1), l=links==null?(24+1.5)*16*(ch/1080):links;
    return {cw,ch,U,links:l,mitteX:(l+cw)/2,visW:cw-l-cw*0.03,oben:1.1,unten:0.9,rechts:0.97};
  }
  function sgrNeu(ansicht,opt){
    const o=opt||{};
    return {ansicht:ansicht||sgrAnsicht(1920,1080),z:regieNeu(0),kam:{x:0,y:0,z:1,init:false},sRef:null,byId:null,frei:null,freiSeit:-1,
      namen:o.namen||null,kuerzel:o.kuerzel||null,reakt:[],evPos:0,tags:[],spaet:[],wgMehrfachT:-99,wgPending:null,letzteSeit:-1,sanftBis:-1,
      schnitte:[],ansagen:[],info:{einstellung:"Spitzengruppe",naehe:"weit",fokus:null,grund:"",text:"",ansage:null,fenster:null,frei:false,hart:false,seit:0,art:"start"},
      anzeigeFiguren:[],ansageLetzt:null,statistik:{schnitte:0,faehrten:0,ansagen:0}};
  }
  function sgrBinden(R,S){
    if(R.sRef===S)return;
    R.sRef=S; R.byId=new Map(S.laeufer.map(u=>[u.id,u]));
  }
  const sgrName=(R,S,i)=>(R.namen&&R.namen[i])||(S.teams[i]&&S.teams[i].name)||("Team "+(i+1));
  const sgrKz=(R,S,i)=>(R.kuerzel&&R.kuerzel[i])||sgzKuerzel(sgrName(R,S,i));
  // Rangfolge wie staffelGrossStand: Fertige zuerst, dann nach Strecke
  function sgrRang(S){
    return S.teams.slice().sort((a,b)=>{
      if(a.fertig!==b.fertig)return a.fertig?-1:1;
      if(a.fertig&&b.fertig)return (b.laufRunden-a.laufRunden)||(a.zielzeit-b.zielzeit);
      return b.P-a.P;
    });
  }
  const sgrV=(team)=>Math.max(2,team.traeger.sg.vAct);
  const sgrZiel0=()=>SG.linieS+SG.runden*staffelGrossKurs().laenge;
  function sgrGasseOrt(S){ const o=S.kurs.ortBei(SG.linieS,0); return {gx:+o.x.toFixed(2),gy:+o.y.toFixed(2)}; }
  function sgrOrtBei(S,u,voraus){ const g=u.sg, o=S.kurs.ortBei(g.sAbs+(voraus||0)*Math.max(0,g.vAct),g.d); return {gx:+o.x.toFixed(2),gy:+o.y.toFixed(2)}; }
  const sgrZahlWort=["null","eins","zwei","drei","vier","fünf","sechs","sieben","acht"];

  // ---- EREIGNISSE FUER DIE KERN-REGIE ------------------------------------------------------------------------------
  // Jedes: {id, zeit, ort:{gx,gy,figuren:[ids],radius?}, wichtigkeit 1..10, etiketten, text, grund, ortName}. `zeit` ist der Zeitpunkt, zu dem die Kamera da sein soll
  // (die Kern-Regie schneidet frueh genug davor).
  function sgrVorhersage(R,S,aus){
    const L=S.L, ts=S.teams, t=S.t, rang=sgrRang(S).filter(x=>!x.fertig), ziel0=sgrZiel0();
    const name=(i)=>sgrName(R,S,i);
    // 1) Wechselgasse: mindestens drei Wechsel innerhalb von 2 s
    if(S.sieger==null){
      const etas=[];
      for(const team of ts){
        if(team.fertig||team.runde>=SG.runden-1)continue;
        const X=SG.linieS+(team.runde+1)*L, eta=(X-team.P)/sgrV(team);
        if(eta>=-0.6&&eta<=SGR.gasseHorizontS)etas.push({team,eta});
      }
      etas.sort((a,b)=>a.eta-b.eta);
      let best=null;
      for(let i=0;i<etas.length;i++){
        const f=etas[i], grp=etas.filter(q=>q.eta>=f.eta&&q.eta<=f.eta+SGR.gasseFensterS);
        if(grp.length>=SGR.gasseMin&&(!best||grp.length>best.grp.length))best={f,grp};
      }
      if(best){
        const figuren=[]; for(const q of best.grp){ figuren.push(q.team.traeger.id); if(q.team.naechster&&q.team.naechster!==q.team.traeger)figuren.push(q.team.naechster.id); }
        const n=best.grp.length, ort=Object.assign(sgrGasseOrt(S),{figuren,radius:SGR.gasseRadiusM,art:"wg"});
        aus.push({id:"wg:"+best.f.team.idx+":"+best.f.team.runde,zeit:t+best.f.eta+0.1,ort,wichtigkeit:n>=5?7:6,etiketten:[],
          text:"Wechselgasse: "+n+" Teams wechseln fast gleichzeitig",grund:n+" Teams in der Wechselgasse fast gleichzeitig wechseln",ortName:"Wechselgasse"});
      }
    }
    // 1b) Einzelne Stabuebergabe der Spitzenteams: Gebender und Uebernehmender zusammen, die Kamera haelt drauf (Chris-Regel: Akteur und Ziel im Bild, Wirkung sichtbar).
    //     Nur Teams, die noch nicht im Anlauf sind oder gerade erst hineingehen; der Ort ist die Wechsellinie. Eine Wechselgasse (drei Teams) hat Vorrang ueber die Wichtigkeit.
    if(S.sieger==null){
      rang.slice(0,SGR.uebergabeSpitze).forEach((team,ia)=>{
        if(team.fertig||team.runde>=SG.runden-1||!team.naechster||team.naechster===team.traeger)return;
        const X=SG.linieS+(team.runde+1)*L, eta=(X-team.P)/sgrV(team);
        if(eta<-0.6||eta>SGR.uebergabeHorizontS)return;
        const figuren=[team.traeger.id,team.naechster.id], ort=Object.assign(sgrGasseOrt(S),{figuren,art:"ue"});
        aus.push({id:"ue:"+team.idx+":"+team.runde,zeit:t+eta+0.1,ort,wichtigkeit:ia===0?7:5,etiketten:[],
          text:"Stabübergabe: "+name(team.idx)+(ia===0?" an der Spitze":" auf Platz "+(ia+1)),grund:"die Stabübergabe von "+name(team.idx)+" ansteht",ortName:"Stabübergabe"});
      });
    }
    // 2) Ueberrundung: ein Spitzenteam laeuft auf einen Ueberrundeten auf
    if(S.sieger==null){
      const spitze=rang.slice(0,SGR.ueberSpitze), kand=[];
      spitze.forEach((a,ia)=>{
        for(const b of rang){
          if(b===a)continue;
          const dP=a.P-b.P; if(dP<=0)continue;
          const c=Math.floor(dP/L), rest=(c+1)*L-dP, vs=sgrV(a)-sgrV(b);
          if(vs<=0.2)continue;
          const eta=rest/vs; if(eta>SGR.ueberHorizontS||eta<SGR.ueberVorlaufS+1.5)continue;
          // Abstand von der Spitze her: wer gar nicht um die Spitze laeuft (weit hinten), bleibt Randereignis
          kand.push({a,b,eta,c,ia});
        }
      });
      kand.sort((x,y)=>x.eta-y.eta);
      for(const q of kand.slice(0,6)){
        const o=sgrOrtBei(S,q.b.traeger,q.eta);
        aus.push({id:"ur:"+q.a.idx+":"+q.b.idx+":"+(q.c+1),zeit:t+q.eta-SGR.ueberVorlaufS,ort:Object.assign(o,{figuren:[q.a.traeger.id,q.b.traeger.id],art:"ur"}),
          wichtigkeit:q.ia===0?8:6,etiketten:[],text:"Überrundung: "+name(q.a.idx)+" läuft auf "+name(q.b.idx)+" auf",
          grund:name(q.a.idx)+" gleich "+name(q.b.idx)+" überrundet",ortName:"Überrundung"});
      }
    }
    // 3) Fuehrungswechsel: der Zweite geht an den Fuehrenden heran
    if(S.sieger==null&&rang.length>1){
      const l=rang[0];
      for(const j of rang.slice(1,5)){
        const gap=l.P-j.P, vs=sgrV(j)-sgrV(l);
        if(gap<=0||gap>SGR.fuehrungLuecke||vs<=0.15)continue;
        const eta=gap/vs+0.6/vs; if(eta>SGR.fuehrungHorizontS||eta<1.6)continue;
        aus.push({id:"fw:"+j.idx+":"+l.idx,zeit:t+eta-0.8,ort:Object.assign(sgrOrtBei(S,l.traeger,eta),{figuren:[j.traeger.id,l.traeger.id],art:"fw"}),wichtigkeit:7,etiketten:["fuehrung"],
          text:"Führungswechsel in Sicht: "+name(j.idx)+" gegen "+name(l.idx),grund:name(j.idx)+" dem Führenden "+name(l.idx)+" dicht auf den Fersen ist",ortName:"Führungswechsel"});
      }
    }
    // 4) Schlusssprint (Fuehrender auf der letzten Runde) und Zieleinlauf (die ersten Ankommenden)
    const gasse=sgrGasseOrt(S);
    if(S.sieger==null&&rang.length){
      const l=rang[0], rest=ziel0-l.P;
      if(rest>0&&rest<=L){
        const eta=rest/sgrV(l), figuren=[l.traeger.id];
        for(const j of rang.slice(1,4))if(l.P-j.P<=20)figuren.push(j.traeger.id);
        const ort=Object.assign({},gasse,{figuren,art:"sp"});
        if(eta<=SGR.sprintHorizontS)aus.push({id:"sp:"+l.idx,zeit:t+eta-SGR.sprintVorlaufS,ort,wichtigkeit:9,etiketten:["entscheidung"],
          text:"Schlusssprint: "+name(l.idx)+" auf der Zielgeraden",grund:"die letzte Runde und der Schlusssprint laufen",ortName:"Schlusssprint"});
        if(eta<=SGR.sprintHorizontS-SGR.sprintVorlaufS+SGR.zielVorlaufS+2)aus.push({id:"zi:"+l.idx,zeit:t+eta-SGR.zielVorlaufS,ort,wichtigkeit:9,etiketten:["entscheidung"],
          text:"Zieleinlauf: "+name(l.idx),grund:"der Zieleinlauf bevorsteht",ortName:"Zieleinlauf"});
      }
    }else if(S.sieger!=null){
      // nach dem Sieger: die naechsten Ankommenden (Platz 2 bis 4)
      const folge=S.platzFolge.length;
      const kommend=ts.filter(x=>!x.fertig&&x.finishX!=null).map(x=>({team:x,eta:(x.finishX-x.P)/sgrV(x)})).filter(x=>x.eta>=0&&x.eta<=SGR.sprintHorizontS).sort((a,b)=>a.eta-b.eta);
      kommend.slice(0,2).forEach((q,i)=>{
        const platz=folge+1+i; if(platz>4)return;
        aus.push({id:"zi:"+q.team.idx,zeit:t+q.eta-SGR.zielVorlaufS,ort:Object.assign({},gasse,{figuren:[q.team.traeger.id],art:"zi"}),wichtigkeit:6,etiketten:[],
          text:"Zieleinlauf: "+name(q.team.idx)+" um Platz "+platz,grund:name(q.team.idx)+" um Platz "+platz+" ins Ziel läuft",ortName:"Zieleinlauf"});
      });
    }
  }

  // Neue Motor-Ereignisse: gemeldete Regie-Ereignisse und Einblendungen (Tags). Jedes Motor-Ereignis wird genau einmal gelesen.
  function sgrMeldungen(R,S){
    const t=S.t;
    while(R.evPos<S.ereignisse.length){
      const e=S.ereignisse[R.evPos], idx=R.evPos++; const name=(i)=>sgrName(R,S,i);
      const tag=(text,ids,dauer,extra)=>R.tags.push(Object.assign({t0:e.t,dauer:dauer||2.2,text,ids,art:e.art},extra||{}));
      switch(e.art){
        case "start":
          tag("Massenstart: "+e.teams+" Teams",[],3,{punkt:S.kurs.ortBei(SG.linieS-3,0)});
          break;
        case "ellbogen": case "verhaken": case "foul": case "abprall": {
          const w=e.art==="verhaken"?6:e.art==="abprall"?5:7, ids=[e.akteur,e.ziel];
          R.reakt.push({id:"k:"+idx,zeit:e.t+SGR.meldeVerzugS,ort:Object.assign(sgrOrtBei(S,R.byId.get(e.akteur)||S.laeufer[0],0),{figuren:ids,art:"k"}),wichtigkeit:w,etiketten:e.art==="verhaken"?[]:["foul"],
            text:(e.art==="ellbogen"?"Ellbogen: ":e.art==="verhaken"?"Verhakt: ":e.art==="foul"?"Foul: ":"Zusammenprall: ")+name(e.zielTeam)+" und "+name(e.team),
            grund:"es zwischen "+name(e.team)+" und "+name(e.zielTeam)+" zum Kontakt kam",ortName:"Kontakt"});
          if(e.art==="ellbogen")tag(e.abgedraengt?"Abgedrängt! "+name(e.zielTeam)+" wird zur Seite gestoßen":"Ellbogen! "+name(e.zielTeam)+" fällt zurück",ids,2.4);
          else if(e.art==="verhaken")tag("Verhakt! "+name(e.zielTeam)+" und "+name(e.team)+" verlieren Tempo",ids,2.4);
          else if(e.art==="foul")tag("Foul von "+name(e.team),ids,2.2);
          else tag("Zusammenprall",ids,1.6);
          break; }
        case "verletzung": {   // Verletzung als Moment: die Kamera faehrt hin, ein Schild nennt die Diagnose
          const ids=e.von!=null?[e.id,e.von]:[e.id];
          R.reakt.push({id:"vm:"+idx,zeit:e.t+SGR.meldeVerzugS,ort:Object.assign(sgrOrtBei(S,R.byId.get(e.id)||S.laeufer[0],0),{figuren:ids,art:"k"}),wichtigkeit:10,etiketten:["foul","entscheidung"],
            text:"Verletzt: "+e.laeufer+" ("+name(e.team)+")",grund:e.laeufer+" sich verletzt",ortName:"Verletzung"});
          tag("VERLETZT · "+e.laeufer+" · "+e.diagnose,[e.id],3.6);
          break; }
        case "ruf": {          // Freund oder Rivale bei der Uebergabe: kurzer Ruf
          tag((e.w>0?"„Hab ihn!“ ":"„Pass doch auf!“ ")+"("+sozGruppe(e.w)+")",[e.id,e.ziel],2.2);
          break; }
        case "fels_aufprall": {    // Gelaende-Rundkurs (84-06): gegen die Felsenwand gestossen, Aufprall und eventuell Sturz kosten Zeit
          const ids=e.von!=null?[e.id,e.von]:[e.id];
          R.reakt.push({id:"fa:"+idx,zeit:e.t+SGR.meldeVerzugS,ort:Object.assign(sgrOrtBei(S,R.byId.get(e.id)||S.laeufer[0],0),{figuren:ids,art:"k"}),wichtigkeit:e.sturz?9:8,etiketten:["foul"],
            text:(e.sturz?"Sturz am Felsen: ":"Aufprall am Felsen: ")+name(e.team),grund:name(e.team)+" gegen die Felsenwand prallt",ortName:"Felsenwand"});
          tag((e.sturz?"Gegen den Felsen! "+name(e.team)+" stürzt":"Gegen den Felsen! "+name(e.team)+" taumelt"),ids,2.6);
          break; }
        case "neben_strecke":    // Gelaende-Rundkurs (84-06): wer ueber die Kante hinaus ist, laeuft deutlich langsamer
          tag("Neben der Strecke! "+name(e.team)+" verliert Tempo",e.von!=null?[e.id,e.von]:[e.id],1.4);
          break;
        case "stab_faellt": {
          R.reakt.push({id:"sf:"+idx,zeit:e.t+SGR.meldeVerzugS,ort:Object.assign(sgrOrtBei(S,R.byId.get(e.id)||S.laeufer[0],0),{figuren:[e.id],art:"sf"}),wichtigkeit:7,etiketten:[],
            text:"Stab fällt: "+name(e.team),grund:"der Stab von "+name(e.team)+" zu Boden fällt",ortName:"Stab fällt"});
          tag("Stab fällt!",[e.id],1.6);
          const rang=sgrRang(S).map(x=>x.idx); R.spaet.push({zeit:e.t+2.2,art:"platz",team:e.team,vor:rang.indexOf(e.team)+1,ids:[e.id]});
          break; }
        case "ueberrundung": {
          const wen=S.teams[e.wen];
          tag(e.reaktion==="breit"?"Überrundet, macht sich breit":e.reaktion==="platz"?"Überrundet, macht Platz":"Überrundet",wen?[wen.traeger.id]:[],2.2);
          break; }
        case "fuehrungswechsel": {
          const neu=S.teams[e.team], alt=S.teams[e.vorher];
          tag("Führungswechsel: "+name(e.team)+" vorn",neu?[neu.traeger.id]:[],2.6);
          R.reakt.push({id:"fwm:"+idx,zeit:e.t+SGR.meldeVerzugS,ort:Object.assign(sgrOrtBei(S,neu.traeger,0),{figuren:alt&&alt.traeger?[neu.traeger.id,alt.traeger.id]:[neu.traeger.id],art:"fw"}),wichtigkeit:7,etiketten:["fuehrung"],
            text:"Führungswechsel: "+name(e.team)+" vorn",grund:name(e.team)+" jetzt führt",ortName:"Führungswechsel"});
          break; }
        case "wechsel":
          if(!R.wgPending&&t-R.wgMehrfachT>6)R.wgPending={t:e.t};
          break;
        case "ziel":
          if(e.platz<=3)tag(e.platz===1?name(e.team)+" gewinnt":"Platz "+e.platz+": "+name(e.team),[e.id],e.platz===1?3.4:2.0);
          break;
        default: break;
      }
    }
    // mehrere Wechsel in einer Sekunde: 0,3 s nach dem dritten noch einmal zaehlen
    if(R.wgPending&&t>=R.wgPending.t+0.3){
      const T0=R.wgPending.t; R.wgPending=null;
      const ts=S.ereignisse.filter(e=>e.art==="wechsel"&&e.t>=T0-1.2&&e.t<=T0+1.2).map(e=>e.t); let best=0; for(const a of ts){ const c=ts.filter(b=>b>=a&&b<=a+1.0).length; if(c>best)best=c; }
      if(best>=3){ R.wgMehrfachT=t; R.tags.push({t0:t,dauer:2.0,text:(best<=8?sgrZahlWort[best]:best)+" Wechsel in einer Sekunde",ids:[],punkt:S.kurs.ortBei(SG.linieS,0),art:"wechsel"}); }
    }
    // nachgereichte Einblendungen (Platzverlust nach dem Sturz des Stabs)
    for(let i=R.spaet.length-1;i>=0;i--){
      const p=R.spaet[i]; if(t<p.zeit)continue; R.spaet.splice(i,1);
      if(p.art==="platz"){ const nach=sgrRang(S).map(x=>x.idx).indexOf(p.team)+1; if(nach>0&&nach!==p.vor)R.tags.push({t0:t,dauer:2.2,text:sgrName(R,S,p.team)+": von Platz "+p.vor+" auf "+nach,ids:p.ids,art:"platz"}); }
    }
    while(R.tags.length>24)R.tags.shift();
    for(let i=R.reakt.length-1;i>=0;i--)if(t>R.reakt[i].zeit+SGR.halteS)R.reakt.splice(i,1);
  }

  // ---- KAMERA ZU EINER EINSTELLUNG ----------------------------------------------------------------------------------
  function sgrFigurLagen(R,S,ids,ort,radius){
    const OFF=SGZ.versatz, aus=[];
    for(const id of ids){
      const u=R.byId.get(id); if(!u||(u.sg.st==="bank"))continue;
      const l=sgzLage(u,S);
      if(radius&&ort&&Math.hypot(l.x-OFF[0]-ort.gx,l.y-OFF[1]-ort.gy)>radius&&aus.length)continue;
      aus.push({u,l});
    }
    return aus;
  }
  // Mitte (Iso-Einheiten, Weltpunkt) und Zoom fuer eine Liste von Figuren; `primaer` = der Gefilmte
  function sgrBoxZiel(R,S,lagen,zoomMax,vorTan){
    const A=R.ansicht, U=A.U;
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const q of lagen){ x0=Math.min(x0,q.l.ix);x1=Math.max(x1,q.l.ix);y0=Math.min(y0,q.l.iy);y1=Math.max(y1,q.l.iy); }
    const bw=x1-x0, bh=y1-y0;
    let z=Math.min(A.visW*0.80/(bw+110),A.ch*0.56/(bh+160));
    z=sgrGrenze(z,SGR.zoomMin*U,zoomMax*U);
    let cx=(x0+x1)/2, cy=(y0+y1)/2-26;
    if(vorTan){ const p=vorTan; cx+=p.tx*p.vor*0.35; cy+=p.ty*p.vor*0.35; }
    return {cx,cy,z};
  }
  function sgrTangente(S,u){ const p=S.kurs.punktBei(u.sg.sAbs), tx=p.tx-p.ty, ty=(p.tx+p.ty)/2, tl=Math.hypot(tx,ty)||1; return {tx:tx/tl,ty:ty/tl,vor:sgrGrenze(u.sg.vAct,0,8)*SGZ.HALB*0.9}; }
  function sgrZielGruppe(R,S){
    const A=R.ansicht, U=A.U, gr=sgzGruppe(S);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const u of gr.liste){ const l=sgzLage(u,S); x0=Math.min(x0,l.ix);x1=Math.max(x1,l.ix);y0=Math.min(y0,l.iy);y1=Math.max(y1,l.iy); }
    const prim=gr.vorn.traeger, lv=sgzLage(prim,S), tn=sgrTangente(S,prim);
    const bw=x1-x0, bh=y1-y0;
    const z=sgrGrenze(Math.min(A.visW*0.88/(bw+90),A.ch*0.56/(bh+150)),SGZ.zMin*U,SGZ.zMax*U);
    return {cx:(x0+x1)/2+tn.tx*tn.vor*0.5, cy:(y0+y1)/2+tn.ty*tn.vor*0.5-26, z, prim};
  }
  // Ziel (Mitte, Zoom, Gefilmter) fuer die Einstellung der Kern-Regie
  function sgrZielZu(R,S,z){
    const kam=z.kamera;
    if(R.frei!=null){
      const team=S.teams[R.frei], u=team.traeger, l=sgzLage(u,S), tn=sgrTangente(S,u), U=R.ansicht.U;
      return {cx:l.ix+tn.tx*tn.vor*0.4,cy:l.iy-26+tn.ty*tn.vor*0.4,z:SGR.zoomMittel*0.95*U,prim:u,art:"frei"};
    }
    if(kam.naehe==="weit"||!kam.ziel||!kam.ziel.figuren||!kam.ziel.figuren.length)return Object.assign(sgrZielGruppe(R,S),{art:"gruppe"});
    // Stabuebergabe (ort.art "ue", figuren [Gebender, Uebernehmender]): bis kurz nach der Beruehrung beide im Bild, danach nur der Uebernehmende, dem die Kamera folgt
    const ort=kam.ziel;
    let ids=ort.figuren;
    if(ort.art==="ue"&&ids.length>1){ const B=R.byId.get(ids[1]); if(B&&B.sg.st==="lauf"&&S.t-B.sg.lapT0>=SGR.uebergabeNachS)ids=[ids[1]]; }
    const lagen=sgrFigurLagen(R,S,ids,ort,ort.radius);
    if(!lagen.length)return Object.assign(sgrZielGruppe(R,S),{art:"gruppe"});
    // Gefilmter: bei der Wechselgasse die Figur, die der Wechsellinie am naechsten ist; bei der Stabuebergabe der Uebernehmende; sonst die erste Figur der Einstellung
    let prim=lagen[0];
    if(ort.art==="ue"&&ids.length>1){ const q=lagen.find(x=>x.u.id===ids[1]); if(q)prim=q; }
    if(ort.radius){ const OFF=SGZ.versatz; let bd=1e9; for(const q of lagen){ const d=Math.hypot(q.l.x-OFF[0]-ort.gx,q.l.y-OFF[1]-ort.gy); if(d<bd){ bd=d; prim=q; } } }
    const zm=kam.naehe==="nah"?SGR.zoomNah:SGR.zoomMittel;
    const bx=sgrBoxZiel(R,S,lagen,zm,sgrTangente(S,prim.u));
    return {cx:bx.cx,cy:bx.cy,z:bx.z,prim:prim.u,art:"ereignis",figuren:ids};
  }
  // Wache: nach dem Weichfilter steht der Gefilmte in der Innenzone des sichtbaren Bildes (Pixel der Leinwand)
  function sgrWache(R,k,S,prim){
    const A=R.ansicht, l=sgzLage(prim,S), ax=A.visW*SGR.innenX, ay=A.ch*SGR.innenY, dx=A.mitteX-A.cw/2;
    // Bildpunkt sx=(ix-K.x)*z+cw/2 muss in [mitteX-ax, mitteX+ax] liegen; sy=(iy-26-K.y)*z+ch/2 in [ch/2-ay, ch/2+ay]
    const xLo=l.ix-(A.mitteX+ax-A.cw/2)/k.z, xHi=l.ix-(A.mitteX-ax-A.cw/2)/k.z;
    if(k.x<xLo)k.x=xLo; else if(k.x>xHi)k.x=xHi;
    const yLo=l.iy-26-ay/k.z, yHi=l.iy-26+ay/k.z;
    if(k.y<yLo)k.y=yLo; else if(k.y>yHi)k.y=yHi;
    return dx;
  }

  // ---- DER SCHRITT -----------------------------------------------------------------------------------------------------
  function sgrEinstellungName(z){
    const a=z.aktuell;
    if(a.naehe==="weit"||!a.ereignisId)return "Spitzengruppe";
    const k=String(a.ereignisId).split(":")[0];
    return ({wg:"Wechselgasse",ue:"Stabübergabe",ur:"Überrundung",fw:"Führungswechsel",fwm:"Führungswechsel",k:"Kontakt",sf:"Stab fällt",sp:"Schlusssprint",zi:"Zieleinlauf"})[k]||"Ereignis";
  }
  // Ein Regieschritt (30 Hz): Meldungen lesen, Ereignisse bauen, Kern-Regie fragen, Kamera setzen. Gibt die Kamera {x,y,z} zurueck.
  function sgrSchritt(R,S,dt){
    sgrBinden(R,S);
    sgrMeldungen(R,S);
    const evs=[]; sgrVorhersage(R,S,evs); for(const r of R.reakt)evs.push(r);
    const rang=S.sieger==null?sgrRang(S).filter(x=>!x.fertig):[];
    const ziel0=sgrZiel0(), L=S.L;
    let knapp=false, voraus=false;
    if(S.sieger==null&&rang.length>1){
      const l=rang[0], gap=l.P-rang[1].P, rest=ziel0-l.P;
      if(rest<=L&&rest>0){ knapp=gap<=SGR.knappLuecke&&rest<=SGR.knappRest; voraus=!knapp&&gap<=SGR.knappLueckeVoraus&&rest<=SGR.knappRest*1.5; }
    }
    let frei=null;
    if(R.frei!=null){ const team=S.teams[R.frei], o=sgrOrtBei(S,team.traeger,0); frei={gx:o.gx,gy:o.gy,figuren:[team.traeger.id],naehe:"mittel",text:"Freie Kamera: "+sgrName(R,S,R.frei),grund:"du die Kamera führst"}; }
    const vorher=R.z.aktuell;
    R.z=regieSchritt(R.z,{uhr:S.t,ereignisse:evs,sicht:{mittel:SGR.sichtMittel,nah:SGR.sichtNah},ende:{knapp,voraus},frei});
    // VERLETZUNG ALS MOMENT: der Verletzte muss im Bild sein, solange er liegt. Die Kern-Regie braucht Vorlauf und haelt eine junge Einstellung fest; hier wird deshalb sofort geschnitten.
    const vmNeu=frei?null:R.reakt.find(r=>r.ortName==="Verletzung"&&r.id!==R.vmGezeigt&&S.t>=r.zeit-SGR.meldeVerzugS);
    if(vmNeu){
      R.vmGezeigt=vmNeu.id;
      const ein={naehe:"nah",ziel:vmNeu.ort,text:vmNeu.text,grund:vmNeu.grund,ortName:vmNeu.ortName,etiketten:vmNeu.etiketten,wichtigkeit:vmNeu.wichtigkeit,ereignisId:vmNeu.id,seit:S.t,art:"schnitt",haltBis:S.t+2.8};
      R.z=Object.assign({},R.z,{aktuell:ein,kamera:{naehe:ein.naehe,ziel:ein.ziel,text:ein.text,grund:ein.grund,quelle:"regie"},geplant:null,ansage:null,letzterHart:S.t});
    }
    const z=R.z, a=z.aktuell;
    // harte Schnitte und Fahrten zaehlen und melden
    const neu=a.seit!==R.letzteSeit; let hart=false;
    if(neu){
      R.letzteSeit=a.seit;
      if(a.art==="schnitt"){ hart=true; R.statistik.schnitte++; R.schnitte.push({t:+a.seit.toFixed(2),von:vorher.naehe,nach:a.naehe,name:sgrEinstellungName(z),ereignisId:a.ereignisId}); if(R.schnitte.length>400)R.schnitte.shift(); }
      else if(a.art==="fahrt")R.statistik.faehrten++;
    }
    if(z.ansage&&(!R.ansageLetzt||R.ansageLetzt!==z.ansage.text.replace(/^in [\d,]+ s: /,""))){ R.ansageLetzt=z.ansage.text.replace(/^in [\d,]+ s: /,""); R.statistik.ansagen++; if(R.ansagen.length<400)R.ansagen.push({t:+S.t.toFixed(2),text:z.ansage.text}); }
    if(!z.ansage)R.ansageLetzt=null;
    // Kamera
    const ziel=sgrZielZu(R,S,z), k=R.kam, A=R.ansicht, dx=A.mitteX-A.cw/2;
    const tx=ziel.cx-dx/ziel.z, ty=ziel.cy;
    let sanft=false;
    if(R.frei!=null&&R.freiSeit<0){ R.freiSeit=S.t; sanft=true; R.sanftBis=S.t+0.9; }
    if(R.frei==null&&R.freiSeit>=0){ R.freiSeit=-1; R.sanftBis=S.t+0.9; sanft=true; }
    const weich=S.t<R.sanftBis||sanft;
    if(!k.init||(hart&&!weich)){ k.x=tx; k.y=ty; k.z=ziel.z; k.init=true; }
    else {
      const tauP=weich?SGR.tauSanft:(R.frei!=null?SGR.tauFrei:(a.art==="fahrt"?SGR.tauPos*0.8:SGR.tauPos));
      const ap=1-Math.exp(-dt/tauP), az=1-Math.exp(-dt/(ziel.z<k.z?SGR.tauZoomAus:SGR.tauZoomEin));
      k.x+=(tx-k.x)*ap; k.y+=(ty-k.y)*ap; k.z+=(ziel.z-k.z)*az;
    }
    sgrWache(R,k,S,ziel.prim);
    R.anzeigeFiguren=ziel.figuren||(z.kamera&&z.kamera.ziel&&z.kamera.ziel.figuren?z.kamera.ziel.figuren:[]);
    const fa=z.fensterAus;
    R.info={einstellung:R.frei!=null?"Freie Kamera":sgrEinstellungName(z),naehe:a.naehe,fokus:ziel.prim.id,grund:R.frei!=null?z.kamera.grund:a.grund,text:R.frei!=null?z.kamera.text:a.text,
      ansage:z.ansage?{inSek:z.ansage.inSek,text:z.ansage.text,naehe:z.ansage.naehe,grund:z.ansage.grund,ortName:(z.geplant&&z.geplant.ortName)||""}:null,
      fenster:fa?{text:fa.text,ortName:fa.ortName,ort:fa.ziel,ereignisId:fa.ereignisId,quelle:fa.quelle}:null,frei:R.frei!=null,hart,seit:a.seit,art:a.art,team:R.frei};
    return k;
  }
  // Freier Modus: Klick auf eine Zeile des Rangturms (Team-Index) oder null = zurueck zur Regie
  function sgrFrei(R,team){ R.frei=(team==null||!Number.isInteger(team))?null:team; return R.frei; }
  // Messbild fuer Tests und SichtSpur: Bildposition des Gefilmten in Pixeln der Leinwand
  function sgrProjektion(R,S,id){
    sgrBinden(R,S);
    const u=R.byId.get(id); if(!u)return null; const l=sgzLage(u,S), k=R.kam, A=R.ansicht;
    return {x:(l.ix-k.x)*k.z+A.cw/2,y:(l.iy-k.y)*k.z+A.ch*0.5,fig:52*k.z*SGZ.figG};
  }
  // Grenzen des sichtbaren Bildes (wie lib/battle/feld-kamera-waechter.ts, dazu der Rangturm links): steht der Fuss in Bildmitte-Zone?
  function sgrImBild(R,p){
    const A=R.ansicht;
    return p&&p.x>=A.links&&p.x<=A.rechts*A.cw&&p.y>=A.oben*p.fig&&p.y<=A.unten*A.ch;
  }

  // ---- KOMMENTAR-DATEN (reine Daten fuer 70-02, KOM_EV) ---------------------------------------------------------------------
  // Liste {t, key, ctx} nach Zeit (Motorsekunden). Schluessel, die es in KOM_EV schon gibt: allg_foul, zf_einholen, zf_sprint_finale, zf_ziel_knapp, allg_ergebnis,
  // allg_verabschiedung, hs_silas_ende. Neue Schluessel (die Anschluss-Scheibe traegt sie in KOM_EV ein, Vorschlag in der Doku): sg_ansage, sg_verhaken, sg_stab,
  // sg_fuehrung, sg_wechselgasse. `ctx` wie dort: name (Rolle je Satz-Art), gegen/von. Ohne Aufnahme fuer die Namen faellt der Abspieler auf Saetze ohne Namen zurueck.
  function staffelGrossKommentarEreignisse(S0){
    const S=S0||staffelGrossZustand; if(!S)return [];
    const aus=[], ts=S.teams, nm=(u)=>u?u.n:null;
    const byId=new Map(S.laeufer.map(u=>[u.id,u])), tName=(i)=>(ts[i]&&ts[i].name)||("Team "+(i+1));
    let wg=[];
    for(const e of S.ereignisse){
      switch(e.art){
        case "start": aus.push({t:e.t,key:"sg_ansage",ctx:{}}); break;
        case "ellbogen": case "foul": aus.push({t:e.t,key:"allg_foul",ctx:{name:e.laeufer,gegen:e.zielName}}); break;
        case "verhaken": case "abprall": aus.push({t:e.t,key:"sg_verhaken",ctx:{name:e.laeufer,gegen:e.zielName}}); break;
        case "stab_faellt": aus.push({t:e.t,key:"sg_stab",ctx:{name:e.laeufer,team:tName(e.team)}}); break;
        case "ueberrundung": aus.push({t:e.t,key:"zf_einholen",ctx:{name:e.wenName,von:e.werName,team:tName(e.wen)}}); break;
        case "fuehrungswechsel": { const u=ts[e.team]&&ts[e.team].traeger; aus.push({t:e.t,key:"sg_fuehrung",ctx:{name:nm(u),team:tName(e.team)}}); break; }
        case "wechsel": {
          wg=wg.filter(x=>x>=e.t-1.0); wg.push(e.t);
          if(wg.length===3)aus.push({t:e.t,key:"sg_wechselgasse",ctx:{n:3}});
          break; }
        default: break;
      }
    }
    // Schlusssprint: der Fuehrende beginnt die letzte Runde
    const L=S.L, letzte=SG.linieS+(SG.runden-1)*L;
    let tSp=null; for(const e of S.ereignisse)if(e.art==="wechsel"&&e.runde===SG.runden-2){ if(tSp==null||e.t<tSp.t)tSp=e; }
    if(tSp){ const u=byId.get(tSp.einId); aus.push({t:tSp.t,key:"zf_sprint_finale",ctx:{name:nm(u),team:tName(tSp.team)}}); }
    // Ziel: knappes Rennen (die ersten beiden innerhalb von 0,6 s), Ergebnis und Abschluss
    const ziele=S.ereignisse.filter(e=>e.art==="ziel");
    if(ziele.length>=2&&Math.abs(ziele[1].zielzeit-ziele[0].zielzeit)<0.6&&ziele[1].runden===ziele[0].runden)aus.push({t:ziele[1].t,key:"zf_ziel_knapp",ctx:{name:ziele[1].laeufer}});
    if(S.fertig){ const te=S.dauerGesamt||S.t; aus.push({t:te,key:"allg_ergebnis",ctx:{}},{t:te+0.01,key:"allg_verabschiedung",ctx:{}},{t:te+0.02,key:"hs_silas_ende",ctx:{}}); }
    aus.sort((a,b)=>a.t-b.t);
    return aus;
  }

  // ---- HUD-DATEN (reine Daten fuer hudErlebnisStand in 71-01, Pod-Form "bahn") ---------------------------------------------------
  const sgrKomma=(v)=>String(v).replace(".",",");
  function sgrZeitText(s){ const m=Math.floor(s/60), r=s-m*60; return m+":"+(r<10?"0":"")+r.toFixed(1).replace(".",","); }
  function staffelGrossHudDaten(S0,opt){
    const S=S0||staffelGrossZustand; if(!S)return null;
    const o=opt||{}, st=staffelGrossStand(S), L=S.L, N=S.N, lead=st.teams[0], gesamt=SG.runden*L;
    const farbe=(i)=>(o.farben&&o.farben[i])||SGZ_FARBEN[i%SGZ_FARBEN.length];
    const siegT=lead&&lead.fertig?lead.zielzeit:null;
    // Abstand in Sekunden: Meter durch das ruhige Tempo des Fuehrenden (Rennschnitt; die Anfangssekunden und kurze Wechselbremsungen sollen die Zahl nicht verzerren)
    const vRef=!lead||S.t<8?SG.vMitte:sgrGrenze((lead.P-SG.linieS+3)/S.t,4.5,7);
    const teams=st.teams.map((t,k)=>{
      let anzeige;
      if(t.fertig)anzeige=k===0||siegT==null?sgrZeitText(t.zielzeit):(t.rundenGelaufen<SG.runden?"+"+Math.max(1,SG.runden-t.rundenGelaufen)+(SG.runden-t.rundenGelaufen>1?" Runden":" Runde"):"+"+sgrKomma((t.zielzeit-siegT).toFixed(1))+" s");
      else if(k===0)anzeige="führt";
      else if(lead.P-t.P>=L){ const n=Math.floor((lead.P-t.P)/L); anzeige="+"+n+(n>1?" Runden":" Runde"); }
      else anzeige="+"+sgrKomma(((lead.P-t.P)/vRef).toFixed(1))+" s";
      const punkte=staffelGrossPunkte(k+1,N);     // null, wenn es fuer diese Teamzahl keine festgelegte Leiter gibt
      return {seite:t.team,name:(o.namen&&o.namen[t.team])||t.name,platz:k+1,anzeige,ziel:t.fertig?1:0,pct:Math.max(0,Math.min(100,Math.round((t.P-SG.linieS)/gesamt*100))),
        farbe:farbe(t.team),liga:S.fertig&&punkte!=null?punkte:null,ligaVorschau:punkte,bilanz:staffelGrossBilanz(k+1,N),ueberrundet:!t.fertig&&k>0&&lead.P-t.P>=L};
    });
    const runde=lead?sgrGrenze(Math.floor((lead.P-SG.linieS)/L)+1,1,SG.runden):1;
    return {disc:"staffel",format:"gross",laeuft:!S.fertig,done:!!S.fertig,t:S.t,uhr:sgrZeitText(S.t),runde,runden:SG.runden,
      fortschritt:S.fertig?1:sgrGrenze(lead?(lead.P-SG.linieS)/gesamt:0,0,1),stand:lead?(lead.name+" führt"):"",
      pod:{art:"bahn",teams},wechsel:st.anzahlWechsel,teams:N,punkteVorhanden:staffelGrossPunkte(1,N)!=null,
      punkteLeiter:staffelGrossPunkte(1,N)!=null?Array.from({length:N},(_,i)=>staffelGrossPunkte(i+1,N)):[],bilanzSpalte:staffelGrossBilanz(1,N)!=null?["3P","2P","U","N"]:[]};
  }

  // ---- ENTWICKLER-HAKEN erweitern (wie in 84-03; der Haken aus 84-02/84-03 bleibt, es kommen Eintraege dazu) ---------------------------------
  (function staffelGrossRegieHaken(){
    try{
      if(typeof window==="undefined")return;
      const zusatz={regie:Object.freeze({neu:sgrNeu,ansicht:sgrAnsicht,schritt:sgrSchritt,frei:sgrFrei,projektion:sgrProjektion,imBild:sgrImBild,konstanten:SGR}),
        kommentarEreignisse:staffelGrossKommentarEreignisse,hudDaten:staffelGrossHudDaten};
      const erweitern=(v)=>{
        const alt=v&&v.staffelGross; if(!alt)return;
        Object.defineProperty(v,"staffelGross",{value:Object.freeze(Object.assign({},alt,zusatz,typeof sgaHakenZusatz==="function"?sgaHakenZusatz():{})),enumerable:false,writable:true,configurable:true});
      };
      if(window.__arena){ erweitern(window.__arena); return; }
      const d=Object.getOwnPropertyDescriptor(window,"__arena");
      if(d&&d.set){
        Object.defineProperty(window,"__arena",{configurable:true,enumerable:true,get:d.get,set(v){ d.set.call(window,v); erweitern(window.__arena); }});
      }
    }catch(e){}
  })();
