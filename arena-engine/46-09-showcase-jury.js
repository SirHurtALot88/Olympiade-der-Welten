  // ==================== SHOWCASE S4: JURY-SCHLUSSWERTUNG (20.12.) ====================
  // Chris (Showcase, 15.12.): "Fuenf Juroren, beste und schlechteste Note fallen weg. Eine Jury, die separat am Ende wertet und das Ergebnis je nach Vorliebe des Jurors noch kippen kann; das Publikum traegt den groesseren Teil."
  // Alles haengt an ZWEI bestehenden Regeln: der Doppelbuehne (`showcaseRegel` "neu", `showcaseDoppelBauen` in 46-01 ruft `showcaseJuryBauen`) UND `juryRegel` "neu" (Umschlag `formatByDisciplineId.juryRegel`, Schalter OLY_JURY=an,
  // Standard aus, Hebel `showcaseJury`). Ohne eines von beiden gibt es nichts davon, der Showcase endet wie nach S3 mit der Publikum-Gunst und rechnet Zeichen fuer Zeichen wie vorher.
  // Kein rr(): Besetzung, Tagesform und Strenge der Juroren kommen aus einer festen Saat aus den Namen der Teilnehmer (Jury-Kern unten).
  // WAS DIE JURY TUT: Nach dem letzten Durchgang (Publikum-Gunst steht fest) wertet sie je Team EINMAL den ganzen Auftritt des Abends (alle Acts des Teams, gemittelt; die Jury ist keine Teamplatz-Zahl, jede Teamgroesse 2 bis 6 geht):
  //   Leistung eines Acts = sein Durchgangsmittel, auf 0 bis 10 skaliert (bester Act des Abends bekommt etwa 9,1); die Leistung des Teams ist das Mittel seiner Acts.
  //   Vorlieben: Technik = Akrobatik/Schuetzenkunst, Mut und Kraft = Kraftakt/Kampfkunst, Charme = Gesang/Zaubershow: je Vorliebe das Mittel der Acts des Teams dieser Art (fehlt die Art, zaehlt die Leistung des Teams).
  //   Jeder Juror gibt eine Note 0 bis 10 (80 % Leistung, 20 % seine Vorliebe, dazu seine Strenge +-0,4 und Tagesform +-0,8), die beste und die schlechteste Note fallen weg, es zaehlen die drei mittleren (Kern lib/resolve/jury-wertung.ts).
  //   KIPPEN, NUR BEI KNAPPEM ERGEBNIS: Unterschied der Jury-Mittel beider Teams (Notenpunkte) -> Verschiebung des Endstands um hoechstens 6 % der gesamten Gunst (volle Wirkung ab 1,5 Notenpunkten Unterschied), Heim plus,
  //   Gast minus oder umgekehrt. Ist das Publikum weiter auseinander als diese 6 %, bleibt es beim Publikum; ist es naeher, kann die Jury es drehen. Gezeigt = gebucht: showcaseSeitenSumme() addiert den Zuschlag, sobald
  //   die Ergebnistafel gezeigt wurde. Im Wertungsmodus "Solo-Duelle" zaehlt die Jury wie eine weitere Runde (Sieg 1, Gleichstand 1/2): sie kann nur drehen, was 1 Runde Abstand ist.
  // Die Einzelwertung (u.summe, PP, Boxscore) bleibt Zeichen fuer Zeichen wie vorher. Alle Zahlen sind Startwerte; Messung macht Chris.
  // <jury-kern-start>  (rein: nur Rechnung, spiegelt lib/resolve/jury-wertung.ts; tests/showcase-jury-s4.test.ts prueft gegen das TypeScript-Modul)
  const SCJ_NOTE_MIN=0, SCJ_NOTE_MAX=10, SCJ_GROESSE_NEU=5, SCJ_STREICHEN_AB=3, SCJ_NEIGUNG_ANTEIL=0.2, SCJ_RAUSCHEN=0.8, SCJ_STRENGE_MAX=0.4;
  const SCJ_NEIGUNGEN=Object.freeze(["technik","mut","charme"]);
  const scjRund1=(x)=>Math.round(x*10)/10;
  const scjBegrenze=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  function scjSaat(text){ let h=0x811c9dc5; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
  function scjZufall(saat){
    let a=saat>>>0;
    return ()=>{ a=(a+0x6d2b79f5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function scjBesetzung(saat,groesse){
    const n=Math.max(0,Math.floor(groesse===undefined?SCJ_GROESSE_NEU:groesse));
    const zufall=scjZufall(scjSaat("jury-besetzung|"+saat));
    const neigungen=[];
    for(let i=0;i<n;i++)neigungen.push(i<SCJ_NEIGUNGEN.length?SCJ_NEIGUNGEN[i]:SCJ_NEIGUNGEN[Math.floor(zufall()*SCJ_NEIGUNGEN.length)]);
    for(let i=neigungen.length-1;i>0;i--){ const j=Math.floor(zufall()*(i+1)); const t=neigungen[i]; neigungen[i]=neigungen[j]; neigungen[j]=t; }
    return neigungen.map((neigung,platz)=>({platz,neigung,strenge:scjRund1((zufall()*2-1)*SCJ_STRENGE_MAX)}));
  }
  function scjNote(juror,auftritt,saat){
    const leistung=scjBegrenze(auftritt.leistung,SCJ_NOTE_MIN,SCJ_NOTE_MAX);
    const roh=auftritt[juror.neigung];
    const vorliebe=scjBegrenze(roh!=null?roh:leistung,SCJ_NOTE_MIN,SCJ_NOTE_MAX);
    const grund=(1-SCJ_NEIGUNG_ANTEIL)*leistung+SCJ_NEIGUNG_ANTEIL*vorliebe;
    const rauschen=(scjZufall(scjSaat("jury-note|"+saat+"|"+juror.platz))()*2-1)*SCJ_RAUSCHEN;
    return scjRund1(scjBegrenze(grund+juror.strenge+rauschen,SCJ_NOTE_MIN,SCJ_NOTE_MAX));
  }
  function scjBewertung(noten,streichen){
    const n=noten.length;
    const werte=noten.map((x)=>scjRund1(scjBegrenze(isFinite(x)?x:0,SCJ_NOTE_MIN,SCJ_NOTE_MAX)));
    let beste=null, schlechteste=null;
    if(streichen&&n>=SCJ_STREICHEN_AB){
      schlechteste=0; beste=n-1;
      for(let i=0;i<n;i++){ if(werte[i]<werte[schlechteste])schlechteste=i; }
      for(let i=n-1;i>=0;i--){ if(werte[i]>werte[beste])beste=i; }
      if(beste===schlechteste)beste=schlechteste===n-1?0:n-1;
    }
    const tafel=werte.map((_,i)=>(i===beste?"gestrichen-beste":i===schlechteste?"gestrichen-schlechteste":"zaehlt"));
    const gewertet=werte.map((_,i)=>i).filter((i)=>tafel[i]==="zaehlt");
    const summe=scjRund1(gewertet.reduce((s,i)=>s+werte[i],0));
    const mittel=gewertet.length>0?scjRund1(summe/gewertet.length):0;
    return {noten:werte,tafel,gewertet,gestrichenBeste:beste,gestrichenSchlechteste:schlechteste,summe,mittel};
  }
  function scjUrteil(besetzung,auftritt,saat,parameter){
    const p=parameter||{groesse:SCJ_GROESSE_NEU,streichen:true};
    const juroren=besetzung.slice(0,Math.max(0,p.groesse));
    return scjBewertung(juroren.map((j)=>scjNote(j,auftritt,saat)),p.streichen);
  }
  // <jury-kern-ende>

  const SC_JURY=Object.freeze({
    kippMax:0.06,      // die Jury verschiebt den Endstand um hoechstens diesen Anteil der gesamten Gunst (nur knappe Ergebnisse kippen)
    kippVoll:1.5,      // Unterschied der Jury-Mittel in Notenpunkten, ab dem die volle Verschiebung gilt
    skalaReserve:1.1,  // bester Act des Abends = 10 / 1,1 = 9,1
    startT:0.8, tafelT:0.8, streichT:1.2, pauseT:0.8, ergebnisT:3.5,
    arten:Object.freeze({technik:["akrobatik","schuetzenkunst"],mut:["kraftakt","kampfkunst"],charme:["gesang","zaubershow"]})
  });
  const SC_JURY_BLOCK=SC_JURY.tafelT*SCJ_GROESSE_NEU+SC_JURY.streichT+SC_JURY.pauseT;   // Dauer der Tafeln eines Teams
  const SC_JURY_DAUER=SC_JURY.startT+2*SC_JURY_BLOCK+SC_JURY.ergebnisT;
  const SC_JURY_NAMEN=Object.freeze(["Sir Percival","Marzipella","Glockenfresser","Knochenrichter","The Dark Lady"]);   // Platz 0 bis 4 am Pult, wie die Figuren in 46-07
  const SC_JURY_WORT=Object.freeze({technik:"Technik",mut:"Mut und Kraft",charme:"Charme"});
  const SC_JURY_AKT_WORT=Object.freeze({gesang:"Gesang",zaubershow:"Zaubershow",kraftakt:"Kraftakt",akrobatik:"Akrobatik",kampfkunst:"Kampfkunst",schuetzenkunst:"Schützenkunst"});
  const scjFmt=(x)=>(Math.round(x*10)/10).toFixed(1).replace(".",",");
  let SC_JURY_LETZTE=null;   // der zuletzt gebaute Plan (nur fuer die Leseprobe nach einem Messlauf)
  let SC_JURY_QA=null;   // Messhebel showcaseJury(true|false|null): an/aus ohne Umschlag; null = Umschlag
  function showcaseJuryAn(){
    if(SC_JURY_QA!=null)return SC_JURY_QA===true;
    return !!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.juryRegel==="neu");
  }
  function showcaseJuryPlan(){ const D=(typeof showcaseDoppelPlan==="function")?showcaseDoppelPlan():null; return D&&D.jury?D.jury:null; }

  // Der Plan der Schlusswertung, einmal beim Bau der Doppelbuehne gerechnet (`DP` = der fertige Plan: Gunst je Runde steht fest). null ohne Jury-Regel.
  function showcaseJuryBauen(DP){
    if(!showcaseJuryAn())return null;
    const seiten=[0,1].map(s=>TEILNEHMER.filter(x=>x.side===s));
    if(!seiten[0].length||!seiten[1].length)return null;
    const mittelDurchgang=(u)=>{ let s=0,n=0; for(const r of (u.runden||[])){ if(r){ s+=r.punkte; n++; } } return n?s/n:0; };
    const ref=Math.max(1e-9,...TEILNEHMER.map(mittelDurchgang))*SC_JURY.skalaReserve;
    const saat="showcase-jury|"+TEILNEHMER.map(u=>u.n).join(",");
    const besetzung=scjBesetzung(saat,SCJ_GROESSE_NEU).map((j)=>({...j,name:SC_JURY_NAMEN[j.platz]||("Juror "+(j.platz+1))}));
    const teams=[0,1].map((s)=>{
      const acts=seiten[s].map((u)=>{ const a=actVon(u).act; return {u,act:a,leistung:scjBegrenze(10*mittelDurchgang(u)/ref,0,10)}; });
      const mittel=(l)=>l.length?l.reduce((x,y)=>x+y.leistung,0)/l.length:null;
      const leistung=mittel(acts);
      const auftritt={leistung};
      const beste={};
      for(const art of SCJ_NEIGUNGEN){
        const l=acts.filter(x=>SC_JURY.arten[art].includes(x.act));
        const m=mittel(l);
        if(m!=null){ auftritt[art]=m; beste[art]=l.reduce((b,x)=>(x.leistung>b.leistung?x:b),l[0]); }
      }
      const urteil=scjUrteil(besetzung,auftritt,saat+"|team"+s,{groesse:SCJ_GROESSE_NEU,streichen:true});
      return {seite:s,auftritt,beste,urteil,mittel:urteil.mittel};
    });
    // Gunst am Ende: dieselben Zahlen wie showcaseGunstStand() nach dem letzten Durchgang
    let h=0,a=0; for(const pr of DP.runden){ h+=pr.cumH[DP.N-1]; a+=pr.cumA[DP.N-1]; }
    const unterschied=teams[0].mittel-teams[1].mittel;
    const wirkung=scjBegrenze(unterschied/SC_JURY.kippVoll,-1,1);
    const z=SC_JURY.kippMax*(h+a)*wirkung/2;   // Heim plus z, Gast minus z: der Abstand wandert um kippMax x Gunst x wirkung
    const vorher=h>a?0:h<a?1:null, nachher=(h+z)>(a-z)?0:(h+z)<(a-z)?1:null;
    const jurySieger=Math.abs(unterschied)<0.05?null:(unterschied>0?0:1);
    return (SC_JURY_LETZTE={besetzung,teams,unterschied,wirkung,zuschlag:z,gunst:[h,a],gekippt:vorher!=null&&nachher!==vorher,vorher,nachher,jurySieger,
      start:null,vorbei:false,gemeldet:-1,dauer:SC_JURY_DAUER,
      tStart:SC_JURY.startT,tBlock:[SC_JURY.startT,SC_JURY.startT+SC_JURY_BLOCK],tErgebnis:SC_JURY.startT+2*SC_JURY_BLOCK});
  }
  // Zeit seit Beginn der Schlusswertung (Sekunden der Buehnenuhr); vor dem Beginn -1, nach dem Spiel unendlich
  function showcaseJuryZeit(){
    const J=showcaseJuryPlan(); if(!J)return -1;
    if(done||J.vorbei)return Infinity;
    return J.start==null?-1:buehneT-J.start;
  }
  // Haelt `done` zurueck, bis die Schlusswertung gezeigt ist (Aufruf in stepBuehne, 44-01). Beginnt erst, wenn der letzte Durchgang-Takt abgelaufen ist.
  function showcaseJuryHaelt(){
    const J=showcaseJuryPlan(); if(!J||J.vorbei)return false;
    if(J.start==null){ if(buehneAkt>0)return true; J.start=buehneT; }
    showcaseJuryMelden(J);
    if(buehneT<J.start+J.dauer)return true;
    J.vorbei=true; return false;
  }
  function scjGrund(J,s,j,note){
    const t=J.teams[s], art=j.neigung, b=t.beste[art], wort=SC_JURY_WORT[art];
    const ton=note>=7.5?"begeistert":note>=6?"überzeugt":"enttäuscht";
    return b?wort+": "+b.u.n+" ("+SC_JURY_AKT_WORT[b.act]+") "+(note>=6?"überzeugt":"enttäuscht")+(note>=7.5?" auf ganzer Linie":"")
      :wort+": keine passende Nummer, nur der Gesamteindruck zählt ("+ton+")";
  }
  // Der Satz zur Wirkung der Jury (Ticker und Ergebnistafel, eine Quelle)
  function scjWirkung(J){
    const z=Math.round(Math.abs(J.zuschlag));
    if(J.gekippt)return "Die Jury kippt das Ergebnis: "+VEREIN[J.nachher].name+" gewinnt.";
    if(z===0)return "Die Jury ist sich einig, nichts verschiebt sich.";
    return "Das Publikum bleibt vorn, die Jury verschiebt "+z+" Gunst zu "+VEREIN[J.zuschlag>0?0:1].name+".";
  }
  // Ticker und Ton zur Schlusswertung: jede Tafel, das Streichen, der Endstand (die Bilder dazu zeichnet 46-07). Reine Anzeige, haengt nur an der Uhr.
  function showcaseJuryMelden(J){
    const t=buehneT-J.start;
    const schritte=[];
    schritte.push([0,()=>{ feed(null,"Die Jury zieht sich zur Schlusswertung zurück: fünf Juroren, die beste und die schlechteste Note fallen weg.",false,undefined,"jury"); sfx("showcase","auftritt"); }]);
    for(let s=0;s<2;s++){
      const t0=J.tBlock[s];
      for(let i=0;i<SCJ_GROESSE_NEU;i++){
        schritte.push([t0+(i+1)*SC_JURY.tafelT-0.05,()=>{
          const j=J.besetzung[i], note=J.teams[s].urteil.noten[i];
          feed(s,j.name+" ("+SC_JURY_WORT[j.neigung]+") gibt "+VEREIN[s].name+" "+scjFmt(note)+" — "+scjGrund(J,s,j,note)+".",false,undefined,"jury");
        }]);
      }
      schritte.push([t0+SCJ_GROESSE_NEU*SC_JURY.tafelT+0.2,()=>{
        const u=J.teams[s].urteil;
        feed(s,"Gestrichen: "+scjFmt(u.noten[u.gestrichenBeste])+" ("+J.besetzung[u.gestrichenBeste].name+") und "+scjFmt(u.noten[u.gestrichenSchlechteste])+" ("+J.besetzung[u.gestrichenSchlechteste].name+"). "+VEREIN[s].name+": Jury-Mittel "+scjFmt(u.mittel)+".",false,undefined,"jury");
        sfx("showcase","buzzer");
      }]);
    }
    schritte.push([J.tErgebnis,()=>{
      const g=[Math.round(J.gunst[0]),Math.round(J.gunst[1])], e=[Math.round(J.gunst[0]+J.zuschlag),Math.round(J.gunst[1]-J.zuschlag)];
      const z=Math.round(Math.abs(J.zuschlag));
      const w=e[0]>e[1]?0:e[0]<e[1]?1:null;
      const wirkung=scjWirkung(J);
      feed(w==null?0:w,"Endstand: Publikum "+g[0]+" : "+g[1]+", Jury "+(J.zuschlag>=0?"+":"−")+z+" für "+VEREIN[J.zuschlag>=0?0:1].name+" = "+e[0]+" : "+e[1]+". "+wirkung,!!J.gekippt,undefined,"jury");
      sfx("showcase",J.gekippt?"buzzer":"applaus");
    }]);
    schritte.forEach((sc,k)=>{ if(k>J.gemeldet&&t>=sc[0]){ J.gemeldet=k; sc[1](); } });
  }
  // Lesestand fuer Bild, HUD und Proben: was ist gerade zu sehen? EINE Quelle fuer Tafeln, Lampen, Ergebnistafel (gezeigt = gebucht).
  function showcaseJuryStand(){
    const J=showcaseJuryPlan(); if(!J)return null;
    const t=showcaseJuryZeit(), fertig=t===Infinity;
    const zeigeErgebnis=fertig||t>=J.tErgebnis;
    const teams=[0,1].map((s)=>{
      const t0=J.tBlock[s], u=J.teams[s].urteil, lokal=fertig?1e9:t-t0;
      const tafeln=J.besetzung.map((j,i)=>({platz:i,name:j.name,neigung:j.neigung,note:u.noten[i],
        sichtbar:lokal>=(i+1)*SC_JURY.tafelT-0.05,seit:fertig?9:lokal-((i+1)*SC_JURY.tafelT-0.05),status:u.tafel[i]}));
      const gestrichen=lokal>=SCJ_GROESSE_NEU*SC_JURY.tafelT+0.2;
      const gewertet=!fertig&&t<t0?false:lokal>=0;
      return {seite:s,tafeln,gestrichen,mittel:u.mittel,gewertet,aktuell:!fertig&&t>=t0&&t<t0+SC_JURY_BLOCK,fertig:lokal>=SC_JURY_BLOCK-SC_JURY.pauseT};
    });
    // gezeigt wird das Team, dessen Tafeln gerade stehen (die Pause nach dem Streichen gehoert noch dazu); in der Ergebnistafel und davor keines
    const aktuelleSeite=(!fertig&&t>=J.tBlock[0]&&t<J.tErgebnis)?(t<J.tBlock[1]?0:1):null;
    return {aktiv:t>=0&&!fertig,vorbei:fertig,t,teams,aktuelleSeite,zeigeErgebnis,
      zuschlag:zeigeErgebnis?J.zuschlag:0,gekippt:zeigeErgebnis&&J.gekippt,jurySieger:J.jurySieger,gunst:J.gunst,unterschied:J.unterschied,wirkung:scjWirkung(J),
      endstand:[Math.round(J.gunst[0]+J.zuschlag),Math.round(J.gunst[1]-J.zuschlag)]};
  }
  // Ergebnis-Zuschlag fuer die Seite s (Publikum-Gunst + Jury), nur wenn die Ergebnistafel gezeigt wurde
  function showcaseJuryZuschlag(s){
    const J=showcaseJuryPlan(); if(!J)return 0;
    if(!(showcaseJuryZeit()>=J.tErgebnis))return 0;
    return s===0?J.zuschlag:-J.zuschlag;
  }
  // Solo-Duelle: die Jury zaehlt wie eine weitere Runde (Sieg 1, Gleichstand 1/2), sobald die Ergebnistafel gezeigt wurde; [heim, gast] oder null
  function showcaseJuryRunde(){
    const J=showcaseJuryPlan(); if(!J)return null;
    if(!(showcaseJuryZeit()>=J.tErgebnis))return null;
    return J.jurySieger==null?[0.5,0.5]:J.jurySieger===0?[1,0]:[0,1];
  }
  // Messhebel und Leseprobe (Schluessel in sondenShowcase, 46-01)
  function showcaseJuryHebel(a){ const vor=SC_JURY_QA; SC_JURY_QA=(a===true||a===false)?a:null; return vor; }
  function showcaseJuryProbe(){
    const J=showcaseJuryPlan()||SC_JURY_LETZTE; if(!J)return null;
    return {besetzung:J.besetzung.map(j=>({platz:j.platz,name:j.name,neigung:j.neigung,strenge:j.strenge})),
      teams:J.teams.map(t=>({auftritt:t.auftritt,noten:t.urteil.noten,tafel:t.urteil.tafel,mittel:t.mittel,beste:Object.fromEntries(Object.entries(t.beste).map(([k,v])=>[k,v.u.n+"/"+v.act]))})),
      unterschied:J.unterschied,wirkung:J.wirkung,zuschlag:J.zuschlag,gunst:J.gunst,gekippt:J.gekippt,jurySieger:J.jurySieger,dauer:J.dauer,stand:showcaseJuryStand()};
  }
