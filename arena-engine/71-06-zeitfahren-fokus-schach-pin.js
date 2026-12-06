  // ===================================================================================
  // ZEITFAHREN-FOKUS (Recherche zeitfahren-06-09.md Abschnitt 4.3/4.4). Nur sichtbar,
  // solange die aktuelle Bahn gestaffelt startet (`BA().startAbstand`, heute nur
  // Time-Trial) — jede andere Bahn zeigt die Zeile gar nicht erst.
  // ===================================================================================
  function zeitfahrenFokusMoeglich(){ return istBahn(disc)&&!!BA().startAbstand&&LAEUFER.length>0; }
  function zeitfahrenFokusReihe(){ return [...LAEUFER].sort((a,b)=>(a.startT||0)-(b.startT||0)); }
  function zeitfahrenFokusWaehlen(id){
    if(!zeitfahrenFokusMoeglich())return;
    if(!LAEUFER.some(x=>x.id===id))return;
    bahnFokus=id; bahnFokusAuto=false;
    ttPanelSig=""; renderZeitfahrenPanel();
  }
  function zeitfahrenFokusSchritt(delta){
    if(!zeitfahrenFokusMoeglich())return;
    const reihe=zeitfahrenFokusReihe();
    const i=Math.max(0,reihe.findIndex(x=>x.id===bahnFokus));
    const next=reihe[(i+delta+reihe.length)%reihe.length];
    if(next)zeitfahrenFokusWaehlen(next.id);
  }
  function zeitfahrenFokusAutoToggle(){
    if(!zeitfahrenFokusMoeglich())return;
    bahnFokusAuto=!bahnFokusAuto;
    ttPanelSig=""; renderZeitfahrenPanel();
  }
  // DOM wird nur bei einer Signaturaenderung neu GEBAUT (Roster-Chips, Gelaende-Baender —
  // dieselbe Kachel-Stabilitaet wie bei rennplanSig/renderRennplanZeile, s. dortiger
  // Kommentar zu mousedown-vs-Ersetzen); Zahlen (Marker-Position, Splits) werden JEDES
  // Bild aktualisiert, weil sie sich ohnehin jeden Tick aendern.
  let ttPanelSig="";
  function renderZeitfahrenPanel(){
    const panel=document.getElementById("ttfokus");
    if(!panel)return;
    if(!zeitfahrenFokusMoeglich()){ panel.hidden=true; ttPanelSig=""; return; }
    panel.hidden=false;
    const cps=BA().zwischenzeiten||[];
    const sig=bahnDisc+"|"+LAEUFER.length+"|"+cps.join(",");
    if(sig!==ttPanelSig){
      ttPanelSig=sig;
      // ROSTER-LEISTE, einmal je Rennaufbau gebaut.
      const roster=document.getElementById("ttroster");
      if(roster){
        roster.textContent="";
        // STARTNUMMER VOR DEN NAMEN (Chris' Punkt 1). Die Leiste steht ohnehin in
        // Startreihenfolge (zeitfahrenFokusReihe sortiert nach startT) — die Ziffer sagt
        // es jetzt auch, damit "die fahren nacheinander los" als ABSICHT zu lesen ist und
        // nicht als Fehler. Der Titel nennt die Startzeit in Zuschausekunden.
        zeitfahrenFokusReihe().forEach((u,i)=>{
          const chip=el("button","ttchip "+(u.seite===0?"heim":"gast"));
          chip.type="button"; chip.dataset.id=String(u.id);
          chip.appendChild(el("i",null,String(i+1)));
          chip.appendChild(document.createTextNode(u.n));
          chip.title=u.n+" — Startnummer "+(i+1)+", fährt bei "
            +bahnZeitText(bahnSpanneAnzeige(u.startT||0))+" los";
          roster.appendChild(chip);
        });
      }
      // HOEHENPROFIL-BAENDER, einmal gebaut — die Zonen aendern sich waehrend eines
      // Rennens nicht.
      const prof=document.getElementById("ttprofil");
      if(prof){
        prof.textContent="";
        for(const z of (BA().gelaende||[])){
          const b=el("div","ttzone "+(z.art==="steigung"?"berg":z.art==="abfahrt"?"tal":"kurve"));
          b.style.left=(z.von*100)+"%"; b.style.width=((z.bis-z.von)*100)+"%";
          b.title=(z.art==="steigung"?"Anstieg":z.art==="abfahrt"?"Abfahrt":"Technische Kurve")
            +" ("+Math.round(z.von*100)+"–"+Math.round(z.bis*100)+" %)";
          prof.appendChild(b);
        }
        cps.forEach((cp,ci)=>{
          const m=el("div","ttcp"); m.style.left=(cp*100)+"%";
          m.appendChild(el("b",null,"ZZ"+(ci+1)));
          prof.appendChild(m);
        });
        const marker=el("div","ttmarker"); marker.id="ttmarker";
        prof.appendChild(marker);
      }
    }
    const u=LAEUFER.find(x=>x.id===bahnFokus);
    // KOPFZEILE: Name, Plan, Nav-Zustand.
    const name=document.getElementById("ttname"), planEl=document.getElementById("ttplan");
    if(name)name.textContent=u?u.n:"—";
    // STARTRAMPE MIT COUNTDOWN (Chris' Punkt 1: "zum start laufen nicht alle gleichzeitig
    // los"). Der gestaffelte Start ist RICHTIG — ein Zeitfahren ist ein Einzelstart, und
    // genau so ist Time-Trial ausgelegt (BAHN_ART["time-trial"].startAbstand, Recherche
    // Abschnitt 4.2). Er sah nur aus wie ein Fehler, weil nichts ihn ansagte: die
    // Wartenden standen wortlos herum. Jetzt laeuft ein Countdown, in ZUSCHAUsekunden
    // (s. bahnSpanneAnzeige) — 0,8 Simulationssekunden Abstand sind 3,5 Sekunden, die man
    // wirklich wartet.
    if(planEl)planEl.textContent=u?("· "+((BA().plaene[u.plan]||{}).label||"")
      +(u.fertig==null&&(u.startT||0)>rennT
        ?" · Startrampe, los in "+bahnZeitText(bahnSpanneAnzeige((u.startT||0)-rennT))
        :"")):"";
    // LIVE-STAND DES FOKUSSIERTEN (Chris' Punkt 6: "oben die punkte zb 56:22 sagen gar
    // nichts aus. Man kann es nicht nachvollziehen!"). Der Punktestand oben IST eine
    // ehrliche Zahl (Rangpunkte, Summe immer N*(N+1)/2), aber er steht im Uhr-Feld und
    // liest sich deshalb wie eine Zeit. Hier steht die Groesse, die ein Zeitfahren
    // wirklich hat: aktueller Rang und Rueckstand auf die Bestzeit im Feld — dieselbe
    // Rangliste, aus der am Ende die Punkte fallen, nur schon waehrend des Rennens.
    const standEl=document.getElementById("ttstand");
    if(standEl){
      standEl.textContent="";
      if(u){
        const rl=bahnRangliste();
        const rang=rl.reihe.findIndex(x=>x.id===u.id)+1;
        standEl.appendChild(el("b",null,"Rang "+rang+"/"+LAEUFER.length));
        // RUECKSTAND: im Ziel gegen die echte Bestzeit, unterwegs gegen die beste
        // Hochrechnung im Feld — beides dieselbe Groesse wie in bahnRangliste, nur
        // einmal final und einmal vorlaeufig. Keine zweite Rechnung.
        let rueck=null, vorlaeufig=false;
        if(u.fertig!=null){ const b=bahnBesteZeit(-1); if(b!=null)rueck=bahnZeit(u)-b; }
        else {
          let best=Infinity;
          for(const o of LAEUFER){
            const h=o.fertig!=null?bahnZeit(o):bahnHochrechnung(o);
            if(isFinite(h)&&h<best)best=h;
          }
          const eigen=bahnHochrechnung(u);
          if(isFinite(best)&&isFinite(eigen)){ rueck=eigen-best; vorlaeufig=true; }
        }
        if(rueck!=null){
          const txt=rueck<=0.005?" · Bestzeit"
            :" · +"+bahnZeitText(bahnSpanneAnzeige(rueck))+(vorlaeufig?" (hochgerechnet)":"");
          standEl.appendChild(el("span",rueck<=0.005?"gut":"schlecht",txt));
        } else if(u.fertig==null){
          standEl.appendChild(el("span",null," · noch keine Zeit"));
        }
        // J2 LIVE-AMPEL (Klasse A): solange er faehrt, grün/rot gegen den Hot Seat (bzw. die
        // Bestzeit) am letzten stillen Messpunkt — mit Abstand und Messpunkt. Liest nur das
        // in updateHudBahn() gesetzte Anzeigefeld u.vizAmpel.
        if(u.fertig==null&&u.vizAmpel){
          const a=u.vizAmpel, gruen=a.farbe==="gruen";
          const amp=el("span",gruen?"gut":"schlecht"," · "+(gruen?"● GRÜN ":"● ROT ")
            +(gruen?"−":"+")+bahnZeitText(bahnSpanneAnzeige(Math.abs(a.delta)))
            +" gegen "+(a.bezug==="der Hot Seat"?"Hot Seat":"Bestzeit")+" bei "+a.prozent+" %");
          amp.title="Live-Ampel: Vergleich am letzten stillen Messpunkt (alle 10 % der Strecke)";
          standEl.appendChild(amp);
        }
        // AUSDAUER ALS ZAHL, MIT DEM WORT DARAN (Chris' Punkt 4: "ausdauer muss besser
        // funktionieren"). Die Mechanik gibt es laengst (KRAFT_VON/`zehr`/`u.leer` senken
        // das Tempo in tempoVon), sie war nur unlesbar — und zwar doppelt: ein 3-px-Balken
        // unter zwoelf Figuren, und nirgends stand das Wort. Genau dieser zweite Punkt
        // steht auch in docs/design/hockey-ausdauer-checks-konzept-13-09.md Abschnitt 5.3
        // ("Der Balken unter den Fuessen ist unbeschriftet ... heisst nirgends Ausdauer").
        // Deshalb hier ausdruecklich ein WORT und nicht "Reserve". Das Wort ist seit
        // 13.09. "Puste": #908 schrieb hier "Ausdauer", weil Chris die Namensfrage (11.6)
        // damals noch nicht beantwortet hatte — inzwischen hat er es getan ("ja erstmal
        // okay" auf den Vorschlag "Puste"), und die Wertungstabelle fuehrt die Spalte
        // seither als "Pus" statt "Res". Zwei Namen fuer dieselbe Groesse in derselben
        // Disziplin waeren genau die Unklarheit, die Punkt 4 beheben sollte.
        const anteil=u.reserveMax>0?Math.max(0,u.reserve/u.reserveMax):0;
        // RICHTUNG (Rework 16.11., s. stepZeitfahren 3b): laedt der Balken gerade wieder auf, steht es da.
        const fertigU=u.fertig!=null, steigt=!fertigU&&zfPusteSteigt(u), faellt=!fertigU&&zfPusteFaellt(u);
        const res=el("span",steigt?"gut":u.leer?"schlecht":anteil<0.2?"knapp":null,
          " · Puste "+(u.leer?"leer":Math.round(anteil*100)+" %")+(steigt?" ▲ erholt sich":(faellt?" ▼":"")));
        res.title="Puste regeneriert sich: im Tempo unter dem Plan, bergab und in der Verschnaufpause nach dem Einbruch";
        standEl.appendChild(res);
      } else standEl.textContent="—";
    }
    // TT-4: "ZEIT FUER DEN TEAMSIEG" (Abschnitt 2.3). Reine Arithmetik aus
    // bahnZeitFuerSieg() (s. dort) -- erscheint erst, sobald eine Seite komplett im Ziel
    // ist, damit keine Hochrechnung als Ansage steht (dieselbe Regel wie `gewertet` in
    // bahnTeamstand).
    const tsEl=document.getElementById("ttteamsieg");
    if(tsEl){
      const zfs=(!done)?bahnZeitFuerSieg():null;
      if(!zfs){ tsEl.hidden=true; tsEl.classList.remove("chancenlos"); }
      else {
        tsEl.hidden=false;
        tsEl.classList.toggle("chancenlos",zfs.chancenlos);
        tsEl.textContent=zfs.chancenlos
          ? VEREIN[zfs.seite].name+" kann den Teamsieg rechnerisch nicht mehr holen."
          : VEREIN[zfs.seite].name+" braucht für die letzten "+zfs.nochOffen
            +" im Schnitt unter "+bahnZeitText(bahnSpanneAnzeige(zfs.bedarf));
      }
    }
    const autoBtn=document.getElementById("ttauto");
    if(autoBtn){ autoBtn.classList.toggle("an",bahnFokusAuto);
      autoBtn.textContent=bahnFokusAuto?"Auto ✓":"Auto"; }
    // ROSTER-ZUSTAND: wer fokussiert ist, wer im Ziel, wer noch wartet.
    const roster=document.getElementById("ttroster");
    if(roster)for(const chip of roster.children){
      const id=Number(chip.dataset.id), ru=LAEUFER.find(x=>x.id===id);
      chip.classList.toggle("an",id===bahnFokus);
      chip.classList.toggle("fertig",!!(ru&&ru.fertig!=null));
      chip.classList.toggle("wartet",!!(ru&&ru.fertig==null&&(ru.startT||0)>rennT));
    }
    // MARKER AUF DEM HOEHENPROFIL.
    const marker=document.getElementById("ttmarker");
    if(marker)marker.style.left=(Math.max(0,Math.min(1,u?u.pos:0))*100)+"%";
    // ZWISCHENZEITEN-ZEILE: eine Zeile je Checkpoint plus die Zielzeit, jeweils mit Diff
    // zur Bestzeit im Feld an genau diesem Punkt (Fable-Entscheidung 3).
    const splits=document.getElementById("ttsplits");
    if(splits){
      splits.textContent="";
      // ALLE ZEITEN IN ZUSCHAUSEKUNDEN (Chris' Fund 13.09., s. bahnZeitAnzeige):
      // Zwischenzeit, Rueckstand und Zielzeit gehen durch denselben `zeitFaktor()`, den
      // die Uhr oben benutzt — im Panel steht damit kein zweiter Massstab neben ihr.
      const zeile=(label,wert,diff,zusatz)=>{
        const s=el("span");
        s.appendChild(el("b",null,label+" "));
        s.appendChild(document.createTextNode(bahnZeitText(bahnSpanneAnzeige(wert))));
        if(diff!=null){
          const d=el("span",diff<=0.005?"gut":"schlecht",
            diff<=0.005?" Bestzeit":" +"+bahnZeitText(bahnSpanneAnzeige(diff)));
          s.appendChild(d);
        }
        if(zusatz)s.appendChild(document.createTextNode(" "+zusatz));
        splits.appendChild(s);
      };
      cps.forEach((cp,ci)=>{
        const v=u&&u.zz?u.zz[ci]:null;
        zeile("ZZ"+(ci+1), v, v==null?null:v-bahnBesteZeit(ci));
      });
      if(u&&u.fertig!=null){
        const gz=bahnZeit(u);
        zeile("Ziel", gz, gz==null?null:gz-bahnBesteZeit(-1),
          "· Platz "+(bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1));
      }
    }
  }
  function verdrahteZeitfahrenFokus(){
    const prev=document.getElementById("ttprev"), next=document.getElementById("ttnext"),
          auto=document.getElementById("ttauto"), roster=document.getElementById("ttroster");
    if(prev)prev.addEventListener("click",()=>zeitfahrenFokusSchritt(-1));
    if(next)next.addEventListener("click",()=>zeitfahrenFokusSchritt(1));
    if(auto)auto.addEventListener("click",zeitfahrenFokusAutoToggle);
    // Delegiert wie die Kaderleiste (mousedown statt click, s. verdrahteRennplanAnsage):
    // die Chips stehen zwar still (eigene Sig-Kachel), aber derselbe Vorsichtsgrund gilt.
    if(roster)roster.addEventListener("mousedown",ev=>{
      const c=ev.target.closest?ev.target.closest(".ttchip[data-id]"):null;
      if(c){ ev.preventDefault(); zeitfahrenFokusWaehlen(Number(c.dataset.id)); }
    });
    // PROFILSTREIFEN ANKLICKEN (Rework 16.11.): derselbe Weg wie die Chips -- ein Klick auf den Punkt eines
    // Laeufers im Streifen unten im Bild waehlt ihn zum Fokus (zeitfahrenFokusWaehlen schaltet Auto aus).
    // zfBandPunkte schreibt zeichneZfProfilstreifen jedes Bild neu; ausserhalb der Seitenansicht ist die Liste leer.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!zfBandPunkte.length||!zfSeite())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width), my=(ev.clientY-r.top)*(leinwand.height/r.height);
      let best=null, bd=1e9;
      for(const k of zfBandPunkte){
        const d=Math.hypot(mx-k.x,(my-k.y)*0.6);
        if(my>=H-82&&d<bd&&d<=12){ bd=d; best=k; }
      }
      if(best)zeitfahrenFokusWaehlen(best.id);
    });
  }

  // ===================================================================================
  // SPEED-SCHACH: MINI-BRETT ANKLICKEN PINNT DEN FOKUS (Fable-Plan 05.09., A.5 Regel 2).
  //
  // Nur EIN Weg hier, nicht zwei wie beim Fokus-Doppeln/der Rennplan-Ansage: die sechs
  // Bretter laufen alle gleichzeitig auf der Leinwand, es gibt keine "Kaderleiste
  // steht still, das Feld laeuft"-Asymmetrie, die einen zweiten Weg noetig machte.
  // schachMiniRects wird in zeichneSchach() jedes Bild neu geschrieben (Rechtecke der
  // gerade gezeichneten Mini-Bretter); ein Klick darauf pinnt/loest ueber
  // schachPinUmschalten. Das Fokus-Brett selbst nimmt keinen Klick an — ein Klick
  // DARAUF haette ohnehin nichts zu pinnen (es ist schon im Fokus).
  function verdrahteSchachPin(){
    const leinwand=document.getElementById("cv");
    if(!leinwand)return;
    leinwand.addEventListener("click",ev=>{
      if(!schachKlickMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my=(ev.clientY-r.top)*(leinwand.height/r.height);
      for(const k of schachMiniRects){
        if(Math.abs(mx-k.rx)<=k.halbW&&Math.abs(my-k.ry)<=k.halbH){ schachPinUmschalten(k.i); return; }
      }
      // Opus-Review-Fund (06.09.): Klick auf das GROSSE Brett loest den Pin. Das ist der
      // "zweite Klick" aus Plan A.5 Regel 2 — man klickt genau das Brett wieder an, das
      // man gepinnt hat, denn ein gepinntes Brett steht immer gross in der Mitte und
      // taucht in der Mini-Reihe nicht mehr auf. Ohne Pin macht der Klick nichts.
      const F=schachFokusRect;
      if(schachPin!=null&&F&&mx>=F.x0&&mx<=F.x1&&my>=F.y0&&my<=F.y1){ schachPin=null; }
    });
  }

