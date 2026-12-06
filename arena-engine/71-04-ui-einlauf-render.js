  // WELCHE ZWEI SEITEN DIE VORSTELLUNG ZEIGT (Chris' Live-Befund 18.11., Spieltag 1, D2 Battlefield:
  // "Obwohl ich N-N steuere, geht er auf ein anderes Spiel, wenn ich zu Diszi 2 wechsle"). Die
  // Vorstellung hat zwei Plaetze (L/R) und las immer Seite 0 und 1 -- im Vier-Team-Pod sind das die
  // ersten beiden Teams der GRUPPE (Pod-Reihenfolge der Buchung), nicht das gesteuerte Team. Der Host
  // reicht im Pod `eigeneSeite` (Index des gesteuerten Teams in der Gruppe) und `gegnerSeite` (sein
  // Spieltagsgegner, falls in derselben Gruppe) mit; die Vorstellung zeigt dann diese beiden. Reine
  // Anzeige: Seitennummern, Pod-Reihenfolge, Saat und Aufstellung des Laufs bleiben unberuehrt.
  // Ohne Pod oder ohne Angabe bleibt es bei [0,1] wie bisher.
  function einlaufSeiten(){
    let roh=null;
    try{
      if(istKampf(disc)&&bfPodAktiv())roh=bfPodAnzeigeKontext();
      else if(istBahn(disc)&&bahnPodAnzeigeAktiv())roh=bahnPodAnzeigeKontext();
    }catch(e){ roh=null; }
    if(!roh)return [0,1];
    const N=roh.teams.length;
    const gueltig=(s)=>Number.isInteger(s)&&s>=0&&s<N;
    const eigen=gueltig(roh.eigeneSeite)?roh.eigeneSeite:0;
    const gegner=gueltig(roh.gegnerSeite)&&roh.gegnerSeite!==eigen?roh.gegnerSeite:(eigen===0?1:0);
    return [eigen,gegner];
  }
  function renderEinlauf(){
    const seitenZuordnung=einlaufSeiten();
    // Erster Durchlauf ueber beide Seiten: Basis+Anpassung je Spieler EINMAL berechnen
    // (nicht pro Zeile neu, s.u.) und den Anpassungs-Pool fuer die Faerbung sammeln —
    // braucht beide Teams, bevor die erste Zeile gezeichnet wird.
    const aufschluesselungenJeSeite=[[],[]];
    const deltaPool=[];
    for(const platzL of [0,1]){
      const seite=seitenZuordnung[platzL];
      const feldRoh=istBahn(disc)?LAEUFER.filter(u=>u.seite===seite)
        :istBuehne(disc)?TEILNEHMER.filter(u=>u.side===seite)
        :istFeldspiel(disc)?FSTEAM[seite]
        :U.filter(u=>u.side===seite);
      for(const u of feldRoh){
        const p=seite===0?SQUAD.find(x=>x.n===u.n):OPP.find(x=>x.n===u.n);
        const auf=p?aufschluesselung(p,disc,seite===1):{teile:[["Basis",u.eig,""]],summe:u.eig};
        aufschluesselungenJeSeite[platzL].push(auf);
        deltaPool.push(auf.summe-auf.teile[0][1]);
      }
    }
    // AUFGABE 2: Sub-Skill-Pool je Attribut ueber alle 12 sichtbaren Feldspieler, fuer die
    // Heat-Band-Faerbung in der Aufklapp-Karte (baueBasketballSkillkarte) — dieselbe
    // Perzentil-Idee wie deltaPool oben, nur je Sub-Skill statt fuer die eine Endzahl.
    let basketballSkillPool=null;
    if(disc==="basketball"){
      basketballSkillPool={};
      const alle=[...FSTEAM[0],...FSTEAM[1]];
      for(const sk of Object.keys(BASKETBALL_SKILL_LABEL))
        basketballSkillPool[sk]=alle.map(x=>x[sk]).filter(Number.isFinite);
    }
    for(const platzL of [0,1]){
      const seite=seitenZuordnung[platzL];
      const v=VEREIN[seite]||VEREIN[platzL];
      const k=document.getElementById(platzL===0?"eteamL":"eteamR");
      k.textContent="";
      k.appendChild(wappen(v));
      const txt=el("div");
      txt.appendChild(el("h4",null,v.name));
      // Platz-Zeile nur, wenn es die Zahlen wirklich gibt (echte Standings oder das
      // Beispiel) — eine leere Behauptung saehe aus wie eine Messung.
      if(v.platz!=null&&v.punkte!=null){
        const pl=el("p");pl.className="eplatz";
        pl.appendChild(el("b","","Platz "+v.platz));
        pl.appendChild(document.createTextNode(" von "+LIGAGROESSE+" · "+v.punkte+" Punkte"));
        txt.appendChild(pl);
      }

      // Zweite, eigene Zeile: der Rang ist der DISZIPLIN-Rang, nicht die Tabellenplatzierung
      // oben — deshalb eigene Klasse, eigene Farbe und explizit "in <Disziplin>" im Text.
      const dr=v.platzDiszi&&v.platzDiszi[disc];
      const pd=el("p");pd.className="eplatzdiszi";
      pd.appendChild(el("b","",dr?"Platz "+dr:"—"));
      pd.appendChild(document.createTextNode(" von "+LIGAGROESSE+" in "+DISCS[disc].label));
      txt.appendChild(pd);
      k.appendChild(txt);

      // Die Aufstellung kommt aus DENSELBEN Einheiten, die gleich kaempfen — nicht aus
      // einer zweiten Liste, die auseinanderlaufen koennte.
      const liste=document.getElementById(platzL===0?"elisteL":"elisteR");
      liste.textContent="";
      const feld=istBahn(disc)?LAEUFER.filter(u=>u.seite===seite).map(u=>({n:u.n,eig:u.eig,side:seite}))
        :istBuehne(disc)?TEILNEHMER.filter(u=>u.side===seite).map(u=>({n:u.n,eig:u.eig,side:seite}))
        :istFeldspiel(disc)?FSTEAM[seite].map(u=>({n:u.n,eig:u.eig,side:seite}))
        :U.filter(u=>u.side===seite);
      const mitte=feld.length?feld.map(u=>u.eig).sort((a,b)=>a-b)[Math.floor(feld.length/2)]:0;
      feld.forEach((u,i)=>{
        const z=el("div");z.className="ezeile"+(u.eig>=mitte*1.35?" stern":"");
        const pl=place[u.n];
        // Fable-Playtest (25.08.): ein Spieler, der nur fuer eine ANDERE Disziplin
        // aufgestellt war, zeigte hier trotzdem deren Rollen-Label (z.B. TDM-Slot
        // "Shotcaller" beim Basketball-Einlauf) — place[n].d haelt fest, fuer welche
        // Disziplin der Slot gilt, wurde hier aber nie geprueft.
        let rolle=(pl&&pl.d===disc&&SLOTVON[pl.slot])?SLOTVON[pl.slot].label:(u.ord||"");
        // WEG C PARALLEL (Stufe 3): vor dem Slot die STARTSTATION (nach LAST), exakt die
        // Aufstellung, die baueSandsackParallelFrei() gebaut hat.
        if(istBuehne(disc)&&BB().heben&&SANDSACK_PAR_SZENE){
          const t=TEILNEHMER.find(x=>x.side===seite&&x.n===u.n);
          if(t&&t.parStation!=null)rolle="Station "+t.parStation+" · "+(rolle||t.vizSlotLabel||"");
        }
        z.appendChild(el("span","erolle",rolle.toUpperCase()));
        z.appendChild(el("span","ename",u.n));
        // Chris' Fund (25.08.): hier stand nur die fertig verrechnete Endzahl — jetzt
        // Basiswert (der reine Disziplinwert aus den zwoelf Attributen) plus die Anpassung
        // (Slot/Form/Mutator/Intensitaet zusammen) in Klammern, z.B. "71 (+8,5)". Die
        // Anpassung ist gefaerbt (heatBand, s.o.) — rot=verschlechtert den Spieler fuer
        // diesen Slot spuerbar, blau=hebt ihn deutlich, dieselbe Skala wie im echten Spiel.
        const auf=aufschluesselungenJeSeite[platzL][i];
        const basis=auf.teile[0][1], deltaWert=auf.summe-basis;
        const w=el("span","ewert");
        w.appendChild(document.createTextNode(basis.toFixed(1)+" "));
        const vz=deltaWert>=0?"+":"−";
        w.appendChild(el("span","edelta heat-"+heatBand(deltaWert,deltaPool),
          "("+vz+Math.abs(deltaWert).toFixed(1)+")"));
        w.tabIndex=0;
        tipOn(w,"Wie sich "+auf.summe.toFixed(1)+" zusammensetzt",
          auf.teile.map(([k,v,warum])=>k+" "+(v>=0&&k!=="Basis"?"+":"")+v.toFixed(1)+" — "+warum).join("\n"));
        z.appendChild(w);
        // AUFGABE 2: Sub-Skill-Aufklappkarte, nur Basketball — `voll` ist die echte
        // FSTEAM-Einheit mit den Sub-Skill-Feldern (u oben ist auf {n,eig,side}
        // abgemagert, s. `feld` weiter oben). Klick/Enter auf der ganzen Zeile toggelt,
        // der bestehende Hover-Tooltip auf `w` bleibt unveraendert bestehen.
        if(disc==="basketball"&&istFeldspiel(disc)){
          const voll=FSTEAM[seite][i];
          z.classList.add("aufklappbar");
          z.tabIndex=0; z.setAttribute("role","button"); z.setAttribute("aria-expanded","false");
          const karte=baueBasketballSkillkarte(voll,basketballSkillPool);
          const umschalten=()=>{karte.hidden=!karte.hidden; z.setAttribute("aria-expanded",String(!karte.hidden));};
          z.addEventListener("click",umschalten);
          z.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();umschalten();}});
          liste.appendChild(z);
          liste.appendChild(karte);
        } else {
          liste.appendChild(z);
        }
      });
    }
    // AUFGABE 2: Rollen-Guide, nur Basketball — rein informationell (s. Kommentar bei
    // baueRollenGuide), ersetzt keine Bedienelemente der Aufstellung.
    const erwrap=document.getElementById("erollen");
    if(erwrap){
      erwrap.textContent="";
      erwrap.className="erollen"+(disc==="basketball"?" an":"");
      if(disc==="basketball")erwrap.appendChild(baueRollenGuide());
    }
    document.getElementById("edisz").textContent=DISCS[disc].label;
    const eg=document.querySelector(".egegen");
    if(eg){
      let mz=eg.querySelector(".emutator");
      if(!mz){mz=el("div","emutator");eg.appendChild(mz);}
      mz.textContent="";
      // Beide mit "+": "ab" ist nur die FARBE eines thematisch negativ gelisteten Traits, die
      // Wirkung ist dieselbe — siehe mutatorTreffer(). Seit "2 aus 36" (29.09.) kann jeder der
      // beiden positiv oder negativ sein, deshalb je Trait nachgesehen statt nach Position.
      for(const t of MUTATOREN)mz.appendChild(el("span","tchip "+(MUTATOR_NEG.includes(t)?"ab":"auf"),"+"+t));
    }
  }
  const zeigeEinlauf=(an)=>{const e=document.getElementById("einlauf");if(e)e.hidden=!an;};


