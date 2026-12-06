  // ================== SHOWCASE: EIGENES BUEHNENBILD (PR S1, Konzept 17.09.) ==================
  // docs/design/showcase-talentshow-konzept-17-09.md, Abschnitt 3.3/5, "PR S1 — Buehnenbild
  // und Rampenlicht". Vorbild fuer die Motive (roter Vorhang, LED-Hype-Wall/Rampenlicht,
  // Jury-Buzzer, Publikum) ist app/foundation/discipline-stage/arena/disciplines/
  // showcase.tsx -- NICHT 1:1 uebernommen (SVG vs. Canvas-Primitiven, andere Aufloesung),
  // sondern dieselbe visuelle Sprache im Massstab von bodenHeben()/bodenEis() daneben.
  // Publikums-Loop: dasselbe Start/Stop-Flaggen-Muster wie hebenPublikumAn/
  // schachPublikumAn/eiskunstlaufPublikumAn -- tonLoopStart() ist bis TON_KATALOG.showcase
  // (PR S3) ein sicherer No-Op (Funktionskopf `if(!katalog)return`, :20981), das
  // Flaggen-Bookkeeping ist trotzdem schon jetzt richtig verdrahtet, s. reset() (N1-Fix).
  let showcasePublikumAn=false;
  // VORHANGSAUM-FUEHRUNG (S-B3, Broadcast-Optik Buehne-Auftritt 27.09.): dasselbe
  // Bandenlicht-Muster wie eisBandeSide/-Seit oben, nur fuer den Vorhangsaum -- merkt sich
  // nur, welche Seite zuletzt fuehrte und seit wann, fuer die Ueberblendung beim Wechsel.
  let showcaseSaumSide=null, showcaseSaumSeit=-999;
  // GOLDENER BUZZER (S-B5, Broadcast-Optik Buehne-Auftritt 27.09.): "hoechstens einmal je
  // Spiel" -- dieselbe modulweite Einmal-Sperre wie eisBandeSide & Co. direkt darueber,
  // MUSS deshalb in reset() auf false zurueckgesetzt werden (N1-Fix-Konvention dieser
  // Datei), sonst haette das zweite Showcase-Spiel einer Session nie wieder einen goldenen
  // Buzzer, weil die Sperre noch vom vorigen Spiel stuende.
  let showcaseGoldVergeben=false;
  // ETIKETTEN (S-F2, "Buehne-Auftritt: Etiketten und Stimmen", Paket 2, 01.10., Klasse A):
  // dasselbe "hoechstens einmal je Spiel"-Muster wie showcaseGoldVergeben direkt darueber --
  // MUSS in reset() auf false zurueckgesetzt werden (N1-Fix-Konvention), sonst wuerde das
  // zweite Showcase-Spiel einer Session nie wieder eine Ticker-Zeile fuer die Kategoriepreise
  // bekommen, weil die Sperre noch vom vorigen Spiel stuende.
  let showcaseEtikettenVergeben=false;
  // BUZZER-POSITIONEN: eigene Funktion statt Literale an zwei Stellen (bodenShowcase()
  // zeichnet das Pult, zeichneShowcase() zuendet die Reaktion darauf) -- dieselbe
  // "eine Quelle statt zweier Literale"-Regel wie posMap bei zeichneFechten().
  function showcaseBuzzerPos(i){
    const pultB=Math.min(W*0.30,220), pultX=W/2-pultB/2, pultY=H-26;
    return {x:pultX+pultB*(i+0.5)/3, y:pultY+10};
  }
  // FERTIGE ACTS (S-B3, Broadcast-Optik Buehne-Auftritt 27.09.): wer seinen ganzen Auftritt
  // schon enthuellt hat -- dieselbe Bedingung, die updateHudBuehne() fuer "fertig" ueberall
  // sonst nutzt (`u.aktuell+1>=u.runden.length`). Reine Ablesung, kein rr().
  function showcaseFertige(){
    // BUEHNE MEHR INHALT (29.11.): bei drei Auftrittsrunden zaehlt jeder, der gerade KEINE Runde mittendrin hat und mindestens
    // eine Runde gezeigt hat (Zwischenstand nach Summe); bei einem Block wie bisher nur die fertigen Acts.
    const art=BB();
    if(bnBloecke(art)>1){ const N=bnBlockN(art); return TEILNEHMER.filter(u=>u.aktuell+1>=N&&(u.aktuell+1)%N===0); }
    return TEILNEHMER.filter(u=>u.aktuell+1>=u.runden.length);
  }
  // TOP 3 BISHER (S-B3): nur FERTIGE Acts, absteigend nach u.summe -- ein noch laufender
  // oder kommender Act taucht hier nicht auf (Spoiler-Regel), er bekommt in
  // zeichneShowcaseTop3() stattdessen eine eigene "laeuft"-Zeile.
  function showcaseTop3(){
    return showcaseFertige().slice().sort((a,b)=>(b.summe||0)-(a.summe||0)).slice(0,3);
  }
  // S-F2 (Bester Act je Kategorie, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
  // nach dem Punktesieg-Etikett-Muster aus Gewichtheben, nur reine Anzeige -- der Act
  // (`u.vizAct`) ist bewusst NICHT Teil von `eig`/`wert()` (Konzept Abschnitt 4.1, actVon()-
  // Kommentar), ein Kategoriepreis darauf aendert deshalb nichts an der Wertung. Gruppiert
  // TEILNEHMER nach ihrem (bereits deterministisch gesetzten) Act, hoechste u.summe gewinnt;
  // bei Gleichstand entscheidet derselbe Hash-statt-rr()-Weg wie actVon()s eigene
  // Gleichstandsregel (cypherHash statt nacktem u.id, s. dortiger Kommentar). Liest nur
  // u.vizAct/u.summe, schreibt nichts, ruft nie rr() auf.
  function showcaseKategoriesieger(){
    const gruppen={};
    for(const u of TEILNEHMER){
      if(u.vizAct==null)continue;
      (gruppen[u.vizAct]=gruppen[u.vizAct]||[]).push(u);
    }
    const sieger={};
    for(const act in gruppen){
      const g=gruppen[act];
      let best=-Infinity, beste=[];
      for(const u of g){
        const s=u.summe||0;
        if(s>best){best=s;beste=[u];}
        else if(s===best)beste.push(u);
      }
      let actSalt=0; for(let i=0;i<act.length;i++)actSalt=(actSalt*31+act.charCodeAt(i))|0;
      sieger[act]=beste.length>1?beste[cypherHash(beste[0].id,actSalt)%beste.length]:beste[0];
    }
    return sieger;
  }
  // Alle Acts bereits enthuellt -- erst DANN steht der Kategoriepreis fest (ein frueherer
  // Zeitpunkt wuerde einen Act bevorzugen, der nur noch nicht enthuellte Konkurrenz hat,
  // und damit einen falschen Sieger zeigen, nicht bloss einen verfruehten). Dieselbe
  // Spoiler-Regel wie showcaseFertige()/showcaseTop3(), nur ueber ALLE statt der besten drei.
  function showcaseAlleFertig(){
    return TEILNEHMER.length>0 && TEILNEHMER.every(u=>u.runden&&u.aktuell+1>=u.runden.length);
  }
  // S-F3 (Jury-Spruch mit Standbezug, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
  // deterministisch aus dem Rang unter den bereits fertigen Acts (inklusive dem soeben
  // fertig gewordenen, s. Aufrufstelle in stepShowcase()), der Fehlschlagzahl und der Act-
  // Kategorie; `cypherHash(u.id, ...)` waehlt wie ueberall in dieser Datei nur noch die
  // Variante INNERHALB des einmal feststehenden Topfs, nie den Topf selbst. Liest
  // ausschliesslich u.runden/u.summe/u.vizAct (alles bereits enthuellt), schreibt nichts,
  // ruft nie rr() auf -- exakt derselbe Vertrag wie actVon().
  const SHOWCASE_JURY_SPITZE=[
    "Das war die beste Nummer des Abends — bisher.",
    "So hat heute noch niemand die Bühne verlassen.",
    "{Akt} vom Feinsten — das wird schwer zu toppen."
  ];
  const SHOWCASE_JURY_SICHER=[
    "Du hast auf Sicherheit gespielt.",
    "Sauber durchgezogen, kein einziges Risiko.",
    "Eine solide {Akt}-Nummer, ohne ein einziges Wagnis."
  ];
  const SHOWCASE_JURY_COMEBACK=[
    "Nach dem Anfang hätte ich nicht gedacht, dass du das noch drehst.",
    "Schwacher Start, starkes Ende — Respekt.",
    "{Akt} mit Schrecken begonnen, mit Applaus beendet."
  ];
  const SHOWCASE_JURY_NORMAL=[
    "Das Publikum hat gesehen, was es gesehen hat.",
    "Eine {Akt}-Nummer wie einige heute Abend.",
    "Nicht die schlechteste Nummer des Abends, aber auch nicht die beste."
  ];
  function showcaseJurySpruch(u,art){
    const fertige=showcaseFertige();
    const rang=1+fertige.filter(x=>x!==u&&(x.summe||0)>(u.summe||0)).length;
    // BUEHNE MEHR INHALT (29.11.): nur die bereits gezeigten Durchgaenge (das Urteil faellt jetzt auch nach Runde 1 und 2).
    const fehler=(u.runden||[]).slice(0,Math.max(0,(u.aktuell??-1)+1)).filter(r=>r&&r.ereignis===art.failWort).length;
    const halbe=Math.max(1,Math.ceil(fertige.length/2));
    const pool=rang===1?SHOWCASE_JURY_SPITZE
      :fehler===0?SHOWCASE_JURY_SICHER
      :rang<=halbe?SHOWCASE_JURY_COMEBACK
      :SHOWCASE_JURY_NORMAL;
    const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct);
    const txt=pool[cypherHash(u.id+101*bnBlockVon(art,u.aktuell??0),pool.length+7)%pool.length]
      .replace("{Akt}",ACT?ACT.label:"Nummer");
    return "„"+txt+"“";
  }
  // VORHANGSAUM-FUEHRUNG (S-B3): welche Seite hat gerade die hoehere bislang enthuellte
  // Summe -- dieselbe Ablesung wie kuerEisFuehrung() fuer Eiskunstlauf, hier ueber ALLE
  // Teilnehmer (nicht nur fertige), weil u.summe ohnehin nur bereits enthuellte Durchgaenge
  // traegt. null, solange noch niemand einen Punkt enthuellt hat.
  function showcaseFuehrung(){
    const heim=TEILNEHMER.filter(u=>u.side===0).reduce((s,u)=>s+(u.summe||0),0);
    const gast=TEILNEHMER.filter(u=>u.side===1).reduce((s,u)=>s+(u.summe||0),0);
    if(heim===0&&gast===0)return null;
    return heim>=gast?0:1;
  }
  // SPANNE ALLER BISHER ENTHUELLTEN DURCHGAENGE (S-B2, Applaus-Meter): min/max ueber
  // runden[0..aktuell] JEDES Teilnehmers -- dieselbe Spoiler-Regel wie ueberall (nur bereits
  // enthuellte Eintraege), kein rr(), keine neue Formel.
  function showcaseDurchgangsSpanne(){
    let min=Infinity, max=-Infinity, n=0;
    for(const u of TEILNEHMER){
      if(!u.runden)continue;
      for(let i=0;i<=u.aktuell;i++){
        const r=u.runden[i]; if(!r)continue;
        if(r.punkte<min)min=r.punkte; if(r.punkte>max)max=r.punkte; n++;
      }
    }
    return n?{min,max}:null;
  }
