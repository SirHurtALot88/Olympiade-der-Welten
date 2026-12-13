  // <hash-aus> O11: reine Anzeige (kein rr(), kein Schreibzugriff), zaehlt nicht zum Motor-Hash (lib/battle/arena-eingabe-hash.ts).
  // ===================================================================================
  // BASKETBALL-SKILLKARTE IN DER SPIELERKARTE DES HUD (13.12., Backlog O11; wiederhergestellt, war bis #2040 die
  // Aufklappkarte der alten Einlauf-Vorstellung). Chris' Wunsch (woertlich): "du musst zumindest angeben, welcher
  // Stat sich ueberhaupt wie sehr auswirkt". Reine Anzeige: liest nur, was bauSpieler laengst in u[SUBSKILL] berechnet
  // hat, und die Gewichtung aus FB().rezept (dieselbe, mit der mische() die Teilwerte gebildet hat). Kein rr(), nichts
  // wird an Spieler-/Laeuferobjekte gehaengt, nichts fliesst in die Wertung (Fingerabdruck).
  const BASKETBALL_SKILL_LABEL={AUFBAU:"Aufbau",SCHUSS_NAH:"Schuss Nah",SCHUSS_FERN:"Schuss Fern",
    TECHNIK:"Technik",ZWEITCHANCE:"Zweitchance",ABWEHR:"Abwehr",TEAMGEIST:"Teamgeist",
    AUSDAUER:"Ausdauer",LAUFTEMPO:"Lauftempo"};
  // Vier grobe Rollen, abgeleitet aus den neun Sub-Skills. `primary` entscheidet den "Bester Fit"-Vorschlag je Spieler.
  const BASKETBALL_ROLLEN=[
    {id:"scorer", label:"Scorer",
      need:"Punktesammler: mindestens eine der beiden Schuss-Distanzen weit ueber Durchschnitt.",
      primary:["SCHUSS_FERN","SCHUSS_NAH"]},
    {id:"spielmacher", label:"Spielmacher",
      need:"Bringt den Ball in Abschlussposition und haelt den Zug am Laufen.",
      primary:["AUFBAU"]},
    {id:"rebound", label:"Rebound-Anker",
      need:"Holt zweite Chancen und blockt am Ring, meist am Center-Slot.",
      primary:["ZWEITCHANCE"]},
    {id:"verteidiger", label:"Verteidiger",
      need:"Beendet gegnerische Zuege per Steal oder Block, bevor es zum Wurf kommt.",
      primary:["ABWEHR"]}
  ];
  // Wo ein Spieler am weitesten UEBER SEINEM EIGENEN Schnitt liegt ("worin sticht ER heraus"), nicht ueber dem Ligaschnitt.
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
    return {rolle:beste.rolle, label,
      text:BASKETBALL_SKILL_LABEL[beste.sub]+" deutlich über dem eigenen Schnitt ("+Math.round(u[beste.sub])+
        "), "+BASKETBALL_SKILL_LABEL[schwaechste]+" am schwächsten ("+Math.round(u[schwaechste])+")."};
  }
  // Band 1..8 nach Perzentil im Pool der Spieler auf dem Feld (dieselbe Idee wie die Heat-Baender der App).
  function basketballSkillBand(wert,pool){
    const sortiert=[...new Set(pool.filter(x=>Number.isFinite(x)))].sort((a,b)=>a-b);
    if(sortiert.length<2)return 5;
    let idx=0; for(let i=0;i<sortiert.length;i++)if(sortiert[i]<=wert)idx=i;
    return Math.min(7,Math.max(0,Math.floor(idx/(sortiert.length-1)*8)))+1;
  }
  // Daten der Karte: Fit-Zeile, Rollenbeschreibung, je Sub-Skill (staerkster zuerst) Wert, Band 1..8 und Attribut-Herkunft in Prozent
  // direkt aus FB().rezept (dieselbe Gewichtung, mit der mische() die Teilwerte gebildet hat).
  function basketballSkillDaten(u){
    const fit=bestFitBasketball(u);
    const rezept=FB().rezept||{};
    const alle=[...(FSTEAM[0]||[]),...(FSTEAM[1]||[])];
    const keys=Object.keys(BASKETBALL_SKILL_LABEL).sort((a,b)=>(u[b]||0)-(u[a]||0));
    return {fit:fit.label, text:fit.text, rolle:fit.rolle.need, skills:keys.map(k=>{
      const gew=rezept[k]||{};
      const summeW=Object.values(gew).reduce((s,w)=>s+w,0)||1;
      const herkunft=Object.entries(gew).sort((a,b)=>b[1]-a[1]).map(([at,w])=>Math.round(w/summeW*100)+"% "+at).join(" · ");
      const val=Math.max(1,Math.min(99,Math.round(u[k]||0)));
      return {k, label:BASKETBALL_SKILL_LABEL[k], wert:val, band:basketballSkillBand(val,alle.map(x=>x[k])), herkunft};
    })};
  }
  // DOM fuer die HUD-Spielerkarte der Engine (Basketball-Profil im Feldspiel-Format).
  function baueBasketballSkillkarte(u){
    const d=basketballSkillDaten(u);
    const box=el("div","hud-skills");
    const kopf=el("p","hud-sfit");
    kopf.appendChild(el("b",null,"Bester Fit: "+d.fit+". "));
    kopf.appendChild(document.createTextNode(d.text));
    box.appendChild(kopf);
    box.appendChild(el("p","hud-srolle",d.rolle));
    for(const sk of d.skills){
      const zeile=el("div","hud-sz");
      zeile.title=sk.label+" "+sk.wert+" aus: "+sk.herkunft;
      zeile.appendChild(el("span","hud-sn",sk.label));
      const spur=el("span","hud-sb"), fuell=el("i");
      fuell.style.width=sk.wert+"%"; fuell.style.background="hsl("+Math.round((sk.band-1)/7*200)+",62%,52%)";
      spur.appendChild(fuell); zeile.appendChild(spur);
      zeile.appendChild(el("b","t",String(sk.wert)));
      box.appendChild(zeile);
    }
    return box;
  }
  // </hash-aus>
