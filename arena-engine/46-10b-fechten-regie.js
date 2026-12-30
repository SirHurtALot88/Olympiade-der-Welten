  // <hash-aus> FECHTEN-REGIE (29.12., Chris "erst die 20 Disziplinen auf eine verstaendliche Basis"): Zusammenschnitt, Ansage, Treffer mit Grund.
  // REINE ANZEIGE (Muster 33-05-football-regie): die Rechnung tickt exakt wie ohne Regie (dieselben anzeigeSechzigstel()), kein rr(), kein Feld an Teilnehmern.
  // Was die Regie tut: (1) sie HAELT die Anzeige-Zeit an (Ansage, Kontaktbild, Ergebnis) und (2) rechnet unwichtige Gaenge stumm vor. Gleiche Ticks, gleiches Ergebnis.
  // Auswahl: das knappste/umkaempfteste Gefecht ("Topgefecht") wird ganz gezeigt, von jedem anderen der entscheidende Moment (erster Durchgang, sonst letzter Gang);
  // dazwischen eine Zusammenfassung. Knopf "Ganzes Spiel" zeigt jeden Gang ohne Halte. Rueckweg: ?fechtenregie=0 bzw. localStorage olyFechtenRegie="0".

  const FI_RG=Object.freeze({ansage:1.0, treffer:1.5, ansage2:0.7, gang:0.8, karte:3.0, start:2.2, anti:0.45});
  let fiRg=null, fiRgKnopf=null, fiRgModus=null;
  const fiRgAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]fechtenregie=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyFechtenRegie")==="0");
    }catch(e){ return true; }
  };
  const fiRgGanz=()=>{ if(fiRgModus==null){ try{ fiRgModus=localStorage.getItem("olyFechtenGanz")==="1"; }catch(e){ fiRgModus=false; } } return fiRgModus; };
  const fiRgPasst=()=>fechtIsoAktiv()&&fiRgAn()&&!schnelldurchAktiv&&!!buehneQueue&&buehneQueue.length>1;
  // Schneidet die Regie gerade (Zusammenschnitt)? Nur dann schweigen die Wortgefechte ausserhalb der gezeigten Gaenge und die Kamera rueckt naeher.
  const fiRgSchnitt=()=>!!fiRg&&fiRg.queue===buehneQueue&&!fiRgGanz()&&fiRgPasst();
  const fiRgAntizip=()=>fiRgSchnitt()?FI_RG.anti:FECHT_ANTIZIP_T;

  function fiRgKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=disc==="fechten"&&fechtIsoAktiv()&&fiRgAn();
    if(!fiRgKnopf||!fiRgKnopf.isConnected){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      fiRgKnopf=document.createElement("button"); fiRgKnopf.type="button"; fiRgKnopf.className="btn g"; fiRgKnopf.id="firegie";
      fiRgKnopf.title="Zusammenschnitt (die entscheidenden Gaenge) oder jeden Gang zeigen";
      fiRgKnopf.onclick=()=>{ fiRgModus=!fiRgGanz(); try{ localStorage.setItem("olyFechtenGanz",fiRgModus?"1":"0"); }catch(e){} if(fiRg){ fiRg.halt=0; fiRg.karte=null; } fiRgKnopfPflegen(); };
      vor.parentNode.insertBefore(fiRgKnopf,vor.nextSibling);
    }
    const text=fiRgGanz()?"Ganzes Spiel":"Zusammenschnitt";
    if(fiRgKnopf.textContent!==text)fiRgKnopf.textContent=text;
    fiRgKnopf.hidden=!sichtbar;
  }

  // Treffer eines Fechters bis einschliesslich Gang r (aus den feststehenden Gaengen).
  const fiRgTreffer=(u,r)=>{ const ok=BUEHNE_ART.fechten.erfolgWort; let n=0; for(let i=0;i<=r&&i<u.runden.length;i++){ const x=u.runden[i]; if(x){ if(x.ereignis===ok)n++; if(x.mensurTreffer)n++; } } return n; };

  // Drehbuch (reine Funktion der Warteschlange): welche Gang-Paare gezeigt werden und wo ein Wortgefecht voll laeuft.
  function fiRgPlan(){
    const li=fiListe(); if(li.regie)return li.regie;
    let top=0, topWert=-Infinity; const moment=new Map();
    li.gefechte.forEach((g,i)=>{
      const eigene=li.paare.filter(p=>p.bout===i); if(!eigene.length)return;
      const letzter=eigene[eigene.length-1], st=fiPaar(letzter.p).st;
      const h=fiRgTreffer(g.a,letzter.r), gast=fiRgTreffer(g.b,letzter.r), dg=st?st.dgE+st.dgG:0;
      const wert=dg*2-Math.abs(h-gast); if(wert>topWert){ topWert=wert; top=i; }
      const sturz=eigene.find(p=>fiSturz(fiPaar(p.p)));
      moment.set(i,(sturz||letzter).p);
    });
    const zeigen=new Set();
    zeigen.add(0);                                                  // Auftakt: wer gegen wen, so geht ein Gang
    li.paare.forEach(p=>{ if(p.bout===top||moment.get(p.bout)===p.p)zeigen.add(p.p); });
    // 44-12: der Verletzungs-Gang wird immer gezeigt; nach einem Ausfall sind die kampflosen Gaenge dieses Gefechts nur noch "Inzwischen".
    const ab=new Map();
    for(const p of li.paare){ const l=fechtVmGang.get(p.b.runden[p.r]); if(!l)continue; zeigen.add(p.p); if(l.some(x=>x.vorfall.raus))ab.set(p.bout,p.p); }
    for(const p of li.paare)if(ab.has(p.bout)&&p.p>ab.get(p.bout))zeigen.delete(p.p);
    const wort=new Set([0]); const erster=li.paare.find(p=>p.bout===top); if(erster)wort.add(erster.p);
    li.regie={top,moment,zeigen,wort};
    return li.regie;
  }

  function fiRgMerk(){
    if(!fiRg||fiRg.queue!==buehneQueue)fiRg={queue:buehneQueue, acc:0, halt:0, erledigt:new Set(), karte:null, zuletzt:-1, gezeigtS:0, log:[]};
    return fiRg;
  }
  // Ein Tick der Rechnung; stumm = ohne Ton (Vorrechnen).
  function fiRgTick(stumm){
    const alt=schnelldurchAktiv; if(stumm)schnelldurchAktiv=true;
    try{ anzeigeSechzigstel(zeitFaktor()); if(stumm)stepFloats(); } finally{ schnelldurchAktiv=alt; }
  }
  // Wie viele Sim-Sekunden bis zur naechsten Enthuellung.
  const fiRgRest=()=>Math.max(0,buehneAkt);
  // Wird der Gang, den die Buehne gerade zeigt, noch ausgespielt (Front rueckt, Sturz)?
  const fiRgNachlauf=(L)=>!!L&&(L.phase==="setzen"||L.phase==="sturz"||L.phase==="ende");

  // Liegt jetzt ein Halt an? Jeder Halt genau einmal je Gang-Paar.
  function fiRgHaltPruefen(R,P){
    const q=buehneZeiger, p=Math.floor(q/2), L=fiLage(); if(!L||!L.paar)return 0;
    const einmal=(k,s)=>{ if(R.erledigt.has(k))return 0; R.erledigt.add(k); R.log.push(k); return s; };
    const getroffen=(u)=>{ const z=FECHT_ZUSTAND.get(u), ak=z&&z.akt; return !!ak&&ak.beruehrt&&fechtUhr>=ak.tTreff+0.04; };
    const lp=L.paar.p;                                              // das Paar, das die Buehne gerade zeigt
    if(buehneVmAktiv())return 0;                                   // 44-12: der Verletzungs-Moment laeuft durch, ohne Standbild
    if(P.zeigen.has(lp)){
      if(L.phase==="setzen"&&L.setzT>=1&&!fiSturz(L.paar))return einmal("g"+lp,FI_RG.gang);
      if((q===2*lp+1||q===2*lp+2)&&getroffen(L.paar.a))return einmal("t0:"+lp,FI_RG.treffer);
      if(q===2*lp+2&&getroffen(L.paar.b))return einmal("t1:"+lp,FI_RG.treffer);
      if(L.phase==="schlag"&&q===2*lp+1&&fiRgRest()<=FI_RG.anti){ const z=FECHT_ZUSTAND.get(L.paar.b); if(z&&z.akt)return einmal("a1:"+lp,FI_RG.ansage2); }
    }
    if(q===2*p&&P.zeigen.has(p)&&L.paar.p===p&&L.phase!=="ein"&&fiRgRest()<=FI_RG.anti){
      const z=FECHT_ZUSTAND.get(L.paar.a); if(z&&z.akt)return einmal("a0:"+p,FI_RG.ansage);
    }
    return 0;
  }

  // Zusammenfassung der uebersprungenen Gaenge: je beruehrtem Gefecht eine Zeile mit dem Stand, den die Rechnung jetzt hat.
  function fiRgKarte(von,bis){
    const li=fiListe(), bouts=[...new Set(li.paare.slice(von,bis).map(p=>p.bout))];
    const zeilen=bouts.map(i=>{
      const g=li.gefechte[i], bisP=li.paare.filter(p=>p.bout===i&&p.p<bis), letzt=bisP[bisP.length-1], st=fiPaar(letzt.p).st;
      return {nr:i+1,a:g.a.n,b:g.b.n,h:fiRgTreffer(g.a,letzt.r),gast:fiRgTreffer(g.b,letzt.r),dgH:st?st.dgE:0,dgG:st?st.dgG:0,gang:letzt.r+1,fertig:letzt.p===g.letztes};
    });
    const runde=fiRunde(li.paare[bis-1].r), neu=fiRundenZahl()>1&&runde>(von>0?fiRunde(li.paare[von-1].r):1);
    return {zeilen,n:bis-von,runde:neu?runde:0};
  }

  // ---- Takt (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Sim-Zeit (null = steht). --------
  function fechtRegieTakt(acc,zugabe){
    fiRgKnopfPflegen();
    if(zugabe==null||!fiRgPasst())return acc;
    const R=fiRgMerk(); if(fiRgGanz())return acc;
    const P=fiRgPlan(), rest=acc-zugabe;
    if(R.halt>0){ R.halt-=zugabe; if(R.halt<=0){ R.halt=0; R.karte=null; } return rest; }
    R.acc=Math.min(0.5,R.acc+zugabe);
    while(R.acc>=1/60&&!done){
      const L=fiLage();
      const p=Math.floor(buehneZeiger/2);
      // Nachlauf eines gezeigten Gangs wird ausgespielt; sonst bis zum naechsten gezeigten Gang stumm vorrechnen.
      const nachlauf=!!buehneVmAktiv()||!!(L&&L.paar&&fechtVmAbgang(L.paar.a,L.paar.b))||fiRgNachlauf(L)&&!!L.paar&&P.zeigen.has(L.paar.p);   // 44-12: nie mitten aus dem Moment vorspulen
      if(!nachlauf&&p<buehneQueue.length/2){
        let ziel=p; while(2*ziel<buehneQueue.length&&!P.zeigen.has(ziel))ziel++;
        const vorWort=P.zeigen.has(p)&&!P.wort.has(p)&&!!L&&L.phase==="wort"&&buehneZeiger===2*p&&fiRgRest()>FI_RG.anti+0.1;
        if(ziel>p||vorWort){
          let n=0;
          while(!done&&n<40000){
            const l=fiLage();
            if(buehneZeiger>=2*ziel&&l&&l.phase!=="setzen"&&l.phase!=="sturz"&&(l.phase==="ein"||P.wort.has(ziel)||fiRgRest()<=FI_RG.anti+0.1))break;
            fiRgTick(true); n++;
          }
          floats.length=0; calloutAus(); R.acc=0;
          if(ziel>p){ R.karte=fiRgKarte(p,Math.min(ziel,Math.floor(buehneQueue.length/2))); R.halt=FI_RG.karte; }
          break;
        }
      }
      if(R.zuletzt<0){ R.zuletzt=0; R.halt=FI_RG.start; break; }        // Auftakt: erst lesen, wer gegen wen
      fiRgTick(false); R.acc-=1/60;
      const h=fiRgHaltPruefen(R,P); if(h){ R.halt=h; R.acc=0; break; }
    }
    return rest;
  }

  // ---- Was gerade passiert, in Worten (aus der laufenden Aktion der Regie 44-06 und dem Gang-Eintrag) -------------------------------------------
  function fiRgGrund(u,erfolg){
    const teile=[[(u.TECHNIK-50)*0.0055,"Saubere Klingenführung von "+u.n,u.n+" führt die Klinge unsauber"],
      [(u.NERVEN-50)*0.0035,u.n+" bleibt eiskalt",u.n+" wird im entscheidenden Moment nervös"],
      [-(u.WAGNIS-50)*BUEHNE_WAGNIS_RISIKO,u.n+" stößt kontrolliert zu",u.n+" riskiert zu viel"]];
    const t=teile.sort((a,b)=>erfolg?b[0]-a[0]:a[0]-b[0])[0];
    return erfolg?(t[0]>=0.06?t[1]:null):(t[0]<=-0.05?t[2]:null);
  }
  function fiRgSatz(ich,er,ak){
    const r=ich.runden[ak.gang]||{}, pa=fiListe().paare.find(x=>(x.a===ich||x.b===ich)&&x.r===ak.gang), st=pa?fiPaar(pa.p).st:null;
    const seite=ich.side===0?0:1, w=st&&st.wort&&!st.ohneWort?st.wort:null, umschlag=w&&w.umschlag;
    const plus=w&&w.sieger===seite&&(umschlag==="plus"||umschlag==="beide"), minus=w&&w.sieger!==seite&&(umschlag==="minus"||umschlag==="beide");
    if(ak.doppel)return {kopf:"DOPPELTREFFER",unten:"Beide stoßen gleichzeitig zu und treffen. Die Front bleibt stehen.",farbe:"#ffd45a"};
    // Grund aus der Rechnung: die Trefferchance eines Fechters haengt nur an seiner TECHNIK, seinen NERVEN, seinem WAGNIS und am Wortgefecht
    // (buehneErfolgschance, 40-17). Ein Grund wird nur genannt, wenn er deutlich ist, sonst ein neutraler Satz. Keine Prozentzahlen.
    const g=fiRgGrund(ich,ak.erfolg);
    if(ak.erfolg){
      const grund=plus?er.n+" war nach dem Wortgefecht aus dem Takt":g||"Der Stoß sitzt";
      return {kopf:"TREFFER für "+ich.n,unten:grund,farbe:"#ffd45a"};
    }
    const grund=minus?ich.n+" war nach dem Wortgefecht aus dem Takt":g||(r.knapp?"Nur ganz knapp":er.n+" passt auf");
    return ak.abwehr==="parade"?{kopf:er.n+" pariert",unten:grund,farbe:"#cfe4ff"}:{kopf:er.n+" weicht aus",unten:grund+", der Stoß geht ins Leere",farbe:"#d0c8ba"};
  }
  // Zeile der Tafel: Ansage vor dem Treffer, danach das Ergebnis. Wirkt in beiden Modi (Zusammenschnitt und Ganzes Spiel).
  let fiRgZeile=null;
  function fiRgAktuell(L,za,zb){
    const a=L.paar.a, b=L.paar.b;
    const vm=fechtVmSzene(a,b); if(vm)return {kopf:vm.von?"Stoß von "+vm.von+" trifft "+vm.u.n:vm.u.n+" verletzt sich ohne Fremdeinwirkung",unten:(vm.name||"Verletzung")+(vm.raus?": "+vm.u.n+" scheidet aus, "+(vm.u===a?b:a).n+" ficht kampflos weiter":": "+vm.u.n+" macht mit halber Kraft weiter"),farbe:"#ff9a6a"};
    if(!(L.phase==="sturz"&&L.sturz)&&(fechtVmLiegt(a)||fechtVmLiegt(b))){ const l=fechtVmLiegt(a)?a:b; return {kopf:l.n+" ist ausgeschieden",unten:(l===a?b:a).n+" bekommt die übrigen Gänge kampflos",farbe:"#d0c8ba"}; }
    if(L.phase==="sturz")return {kopf:(L.sturz>0?b.n:a.n)+" fliegt von der Planke",unten:"Drei Schritte zurückgedrängt: Durchgang für "+(L.sturz>0?a.n:b.n),farbe:"#ff9a6a"};
    if(L.phase==="setzen"){
      const vor=fiFrontVor(L.vor), d=Math.sign(L.ziel-vor);
      if(!d)return {kopf:"Keiner kommt vor",unten:"Die Front bleibt stehen",farbe:"#f2e9d8"};
      const wer=d>0?a.n:b.n, weg=d>0?b.n:a.n, schritte=Math.abs(L.ziel);
      return {kopf:wer+" drängt "+weg+" zurück",unten:schritte>=3?"Ende der Planke":"Noch "+(3-schritte)+(3-schritte===1?" Schritt":" Schritte")+" bis zum Durchgang",farbe:"#fbe9b4"};
    }
    const akt=[[a,b,za],[b,a,zb]].filter(([,,z])=>z.akt).map(([u,o,z])=>({u,o,ak:z.akt}));
    if(!akt.length)return fiRgZeile||{kopf:a.n+" gegen "+b.n,unten:"Beide gehen in Stellung",farbe:"#fbe9b4"};
    // die juengste Aktion zaehlt (Gast antwortet auf Heim)
    const x=akt.sort((p,q)=>q.ak.t0-p.ak.t0)[0];
    if(x.ak.beruehrt)return fiRgSatz(x.u,x.o,x.ak);
    return {kopf:x.u.n+" greift an",unten:x.ak.doppel?x.o.n+" stößt gleichzeitig zu":x.o.n+" muss parieren oder ausweichen",farbe:"#fbe9b4",angreifer:x.u.side};
  }

  // Zusammenfassungs-Karte (waehrend der Halte-Zeit, ueber dem Spiel, die Figuren darunter bleiben frei).
  function fiRgKarteZeichnen(k,farben,y){
    const zh=20, hoehe=Math.max(128,34+k.zeilen.length*zh+8), b=520, x=W/2-b/2;
    ctx.save();
    ctx.fillStyle="rgba(14,9,8,.93)"; ctx.fillRect(x,y,b,hoehe); ctx.strokeStyle="rgba(217,169,74,.85)"; ctx.lineWidth=1.5; ctx.strokeRect(x,y,b,hoehe);
    fiText((k.runde?"Runde "+k.runde+" beginnt · ":"")+"Inzwischen: "+k.n+(k.n===1?" Gang":" Gänge"),W/2,y+17,"#fbe9b4",18,"800");
    ctx.textBaseline="middle";
    k.zeilen.forEach((z,i)=>{ const zy=y+42+i*zh;
      ctx.font=fiZahl(14,"700"); ctx.textAlign="left"; ctx.fillStyle="#b9a98a"; ctx.fillText("Gefecht "+z.nr+(z.fertig?" · Ende":" · Gang "+z.gang),x+12,zy);
      ctx.textAlign="right"; ctx.fillStyle=farben[0]; ctx.fillText(z.a,W/2-28,zy);
      ctx.textAlign="center"; ctx.font=fiZahl(17,"800"); ctx.fillStyle="#f2e9d8"; ctx.fillText(z.h+" : "+z.gast,W/2+2,zy);
      ctx.font=fiZahl(14,"700"); ctx.textAlign="left"; ctx.fillStyle=farben[1]; ctx.fillText(z.b,W/2+32,zy);
      ctx.textAlign="right"; ctx.fillStyle="#b9a98a"; ctx.fillText("Durchg. "+z.dgH+":"+z.dgG,x+b-12,zy);
    });
    ctx.restore();
  }
  function sondenFechtRegie(){ return {
    fechtRegiePlan:()=>{ if(!fechtIsoAktiv()||!buehneQueue.length)return null; const P=fiRgPlan(); return {top:P.top,zeigen:[...P.zeigen],wort:[...P.wort]}; },
    // Messen/Tests: die Regie wie die Schleife takten (dt Wandsekunden je Bild), liefert die Zuschauzeit bis zum Ende.
    fechtRegieLauf:(dt,grenze)=>{ const alt=running; let s=0, acc=0; running=true; try{ while(!done&&s<(grenze||900)){ acc+=dt; acc=fechtRegieTakt(acc,dt); while(acc>=1/60){ anzeigeSechzigstel(zeitFaktor()); acc-=1/60; } s+=dt; } } finally{ running=alt; } return {s:+s.toFixed(1),done,halte:fiRg?fiRg.log.length:0}; },
  }; }
  // </hash-aus>
