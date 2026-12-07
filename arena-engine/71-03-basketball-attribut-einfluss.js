  // ===================================================================================
  // AUFGABE 2 — ATTRIBUT-EINFLUSS-TRANSPARENZ IM EINLAUF (nur Basketball).
  //
  // Chris' Wunsch (woertlich): "du musst zumindest angeben, welcher Stat sich überhaupt
  // wie sehr auswirkt". Reine Anzeige-Ergaenzung: nichts hier veraendert eine
  // Gameplay-Formel, alles liest nur, was bauSpieler laengst in u[SUBSKILL] berechnet hat
  // und was FB().rezept ohnehin als Attribut-Gewichtung fuehrt. Chris hat einer
  // Beispielkarte (Artifact) ausdruecklich zugestimmt — Sub-Skill-Liste mit Balken +
  // Heat-Band-Farbe + Attribut-Herkunft in Prozent, plus eine kurze "Bester Fit"-Zeile
  // und ein Rollen-Guide darunter. WICHTIG: die bestehenden Komfort-Features der
  // Aufstellung (Slot-Sortierung per Klick, "Bester Freier"-Autopick — renderBoard/
  // renderList weiter oben, ueber slotFokus/besterFuer) sind ein ANDERER Screen
  // (plist/pitch) und werden von alldem hier nicht beruehrt.
  const BASKETBALL_SKILL_LABEL={AUFBAU:"Aufbau",SCHUSS_NAH:"Schuss Nah",SCHUSS_FERN:"Schuss Fern",
    TECHNIK:"Technik",ZWEITCHANCE:"Zweitchance",ABWEHR:"Abwehr",TEAMGEIST:"Teamgeist",
    AUSDAUER:"Ausdauer",LAUFTEMPO:"Lauftempo"};
  // Vier grobe Rollen, abgeleitet aus den neun Sub-Skills — dieselbe Gliederung wie die
  // Beispielkarte. `primary` entscheidet sowohl den "Bester Fit"-Vorschlag je Spieler als
  // auch, welcher eigene Spieler im Rollen-Guide als Vorschlag auftaucht.
  const BASKETBALL_ROLLEN=[
    {id:"scorer", label:"Scorer",
      need:"Punktesammler. Braucht mindestens eine der beiden Schuss-Distanzen weit über Durchschnitt — Distanzschütze über Schuss Fern, Korbleger über Schuss Nah.",
      primary:["SCHUSS_FERN","SCHUSS_NAH"], sek:["TECHNIK"]},
    {id:"spielmacher", label:"Spielmacher",
      need:"Bringt den Ball in Abschlussposition und hält den Zug am Laufen, ohne selbst abschließen zu müssen.",
      primary:["AUFBAU"], sek:["TECHNIK","TEAMGEIST"]},
    {id:"rebound", label:"Rebound-Anker",
      need:"Holt zweite Chancen und blockt am Ring — meist am Center-Slot, mit hohem Power-Anteil.",
      primary:["ZWEITCHANCE"], sek:["ABWEHR","SCHUSS_NAH"]},
    {id:"verteidiger", label:"Verteidiger",
      need:"Beendet gegnerische Züge per Steal oder Block, bevor es überhaupt zum Wurf kommt.",
      primary:["ABWEHR"], sek:["LAUFTEMPO"]}
  ];
  // Wo ein Spieler am weitesten UEBER SEINEM EIGENEN Schnitt (nicht ueber dem Liga-
  // Schnitt) liegt — genau die Frage, die Chris' Beispiel stellte ("worin sticht ER
  // heraus"), nicht "ist er allgemein gut". Scorer unterscheidet danach zusaetzlich
  // Distanzschuetze/Korbleger, je nachdem welcher der beiden Schuss-Skills vorn liegt.
  function bestFitBasketball(u){
    const keys=Object.keys(BASKETBALL_SKILL_LABEL);
    const schnitt=keys.reduce((s,k)=>s+(u[k]||0),0)/keys.length;
    let beste=null,besterWert=-Infinity;
    for(const rl of BASKETBALL_ROLLEN)for(const sk of rl.primary){
      const dev=(u[sk]||0)-schnitt;
      if(dev>besterWert){besterWert=dev;beste={rolle:rl,sub:sk};}
    }
    const schwaechste=keys.reduce((a,b)=>(u[a]||0)<(u[b]||0)?a:b);
    const label=beste.rolle.id==="scorer"?(beste.sub==="SCHUSS_FERN"?"Distanzschütze":"Korbleger"):beste.rolle.label;
    return {rolle:beste.rolle, sub:beste.sub, label,
      text:BASKETBALL_SKILL_LABEL[beste.sub]+" deutlich über dem eigenen Schnitt ("+Math.round(u[beste.sub])+
        "), "+BASKETBALL_SKILL_LABEL[schwaechste]+" am schwächsten ("+Math.round(u[schwaechste])+")."};
  }
  // Die Aufklapp-Karte selbst: Fit-Zeile plus eine Zeile je Sub-Skill (Wert absteigend
  // sortiert — der staerkste Skill zuerst, wie in der Beispielkarte), mit Balken, Wert als
  // Heat-Band-Chip (dieselben acht Baender wie .edelta) und der Attribut-Herkunft in
  // Prozent direkt aus FB().rezept[k] — derselben Gewichtung, mit der mische() den Wert
  // in bauSpieler ueberhaupt erst berechnet hat.
  function baueBasketballSkillkarte(u,pool){
    const box=el("div","ekarte"); box.hidden=true;
    const fit=bestFitBasketball(u);
    const fitBox=el("p","ekfit");
    fitBox.appendChild(el("b",null,"Bester Fit: "+fit.label+". "));
    fitBox.appendChild(document.createTextNode(fit.text));
    box.appendChild(fitBox);
    const rezept=FB().rezept||{};
    const keys=Object.keys(BASKETBALL_SKILL_LABEL).sort((a,b)=>(u[b]||0)-(u[a]||0));
    for(const k of keys){
      const row=el("div","ekstat");
      const links=el("div");
      links.appendChild(el("div","eksname",BASKETBALL_SKILL_LABEL[k]));
      const gew=rezept[k]||{};
      const summeW=Object.values(gew).reduce((s,w)=>s+w,0)||1;
      const feedTxt=Object.entries(gew).sort((a,b)=>b[1]-a[1])
        .map(([at,w])=>Math.round(w/summeW*100)+"% "+at).join(" · ");
      links.appendChild(el("div","eksfeed",feedTxt));
      row.appendChild(links);
      const val=Math.max(1,Math.min(99,Math.round(u[k]||0)));
      const hb=heatBand(val,(pool&&pool[k])||[val]);
      const track=el("div","ekbar");
      const fill=el("span","heat-"+hb); fill.style.width=val+"%";
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(el("span","edelta heat-"+hb+" ekval",String(val)));
      box.appendChild(row);
    }
    return box;
  }
  // Wer aus der EIGENEN Aufstellung am besten zu dieser Rolle passt (dieselbe
  // Bester-Fit-Logik, nur ueber ALLE aktuell aufgestellten eigenen Spieler statt ueber die
  // neun Sub-Skills eines einzelnen — bewusst ueber FSTEAM[0].length statt einer fest
  // angenommenen Sechs: Basketball wird wie andere Disziplinen mit 2 bis 6 Spielern je
  // Seite gespielt, s. rank-to-points.json/getRankToPointsValue, und diese Funktion nimmt
  // nirgends an, dass es genau sechs oder genau einen Spieler je Rolle geben muss — bei
  // zwei Spielern liefert sie trotzdem fuer jede der vier Rollen den besseren der beiden).
  // Rein informativ im Rollen-Guide, kein Autopick-Button: das eigentliche "besten Spieler
  // direkt reinsetzen" bleibt Aufgabe der Aufstellung (besterFuer/renderBoard), die dieser
  // Screen nicht anfasst.
  function erolleBesterEigener(rolle){
    const keys=Object.keys(BASKETBALL_SKILL_LABEL);
    let beste=null,besterWert=-Infinity;
    for(const u of FSTEAM[0]){
      const schnitt=keys.reduce((s,k)=>s+(u[k]||0),0)/keys.length;
      for(const sk of rolle.primary){
        const dev=(u[sk]||0)-schnitt;
        if(dev>besterWert){besterWert=dev;beste=u;}
      }
    }
    return beste;
  }
  // Baut nur den INHALT (Ueberschrift/Hinweis/Grid), kein eigener Wrapper — der Aufrufer
  // (renderEinlauf) haelt den einen Container #erollen schon vor und setzt dessen Klasse
  // selbst; sonst gaebe es zwei verschachtelte .erollen-Elemente.
  function baueRollenGuide(){
    const frag=document.createDocumentFragment();
    frag.appendChild(el("h5",null,"Was jede Rolle braucht"));
    frag.appendChild(el("p","erhint",
      "Vier grobe Rollen, abgeleitet aus den neun Sub-Skills. „Bester Fit“ oben in der Liste "+
      "zeigt je Spieler, wo der Abstand zum eigenen Schnitt am größten ist; hier steht "+
      "zusätzlich, wer aus der eigenen Aufstellung gerade am besten zu welcher Rolle passt. "+
      "Gilt unabhängig von der Kadergröße (Basketball läuft mit 2 bis 6 Spielern je Seite) — "+
      "nicht jede Rolle muss besetzt sein, und ein Spieler kann mehrere teilweise erfüllen."));
    const grid=el("div","erolgrid");
    for(const rl of BASKETBALL_ROLLEN){
      const card=el("div","erolcard");
      const head=el("div","erolhead");
      head.appendChild(el("span","eroltitel",rl.label));
      const beste=erolleBesterEigener(rl);
      if(beste)head.appendChild(el("span","erolbadge",beste.n+" passt"));
      card.appendChild(head);
      card.appendChild(el("p","erolneed",rl.need));
      const pills=el("div","erolpills");
      rl.primary.forEach(sk=>pills.appendChild(el("span","erolpill primary",BASKETBALL_SKILL_LABEL[sk])));
      (rl.sek||[]).forEach(sk=>pills.appendChild(el("span","erolpill",BASKETBALL_SKILL_LABEL[sk])));
      card.appendChild(pills);
      grid.appendChild(card);
    }
    frag.appendChild(grid);
    return frag;
  }

