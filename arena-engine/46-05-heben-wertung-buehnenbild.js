  // GEWICHTHEBEN (`heben:true`): eigener Rundenrechner (baueHebenDuelle), eigene Felder
  // (rolle/duellNr/besteReissen.../zweikampf/duellGewonnen — die vier letzten sind
  // Endgroessen und daher SPOILER, s.o. — bestBisher() liest stattdessen nur die bisher
  // enthuellten Versuche). Chris' Entscheidung (Rueckfrage, 06.09.): "Last" zeigt die
  // zuletzt gehobene Last, NICHT die angesagte naechste (die im Motor ohnehin Teil der
  // vorberechneten Runden ist).
  function WERTUNG_HEBEN(art){
    const w=art.wertungTabelle||{};
    // `hebenDuellEntschieden(u,true)` STATT des generischen `paarFertig()` (Folgefund zu
    // PR #1091, Task #35, 01.10.): `paarFertig()` synchronisiert nur die ENTHUELLUNG beider
    // Duellanten (06.09.-Fund, s. Kommentar dort) -- fuer Heben kam seitdem mit
    // hebenFeierAmUrteil()/der Lampen-Moment-Regel (30.09./01.10.) eine STRENGERE Grenze
    // dazu: das Urteil des jeweils letzten Versuchs muss nicht nur enthuellt, sondern
    // LAMPEN-GEZEIGT sein (vizPhase nicht mehr antritt/zug). Mit `paarFertig()` sprang die
    // "Stand"-Spalte (Sieg/Niederlage, liest `u.duellGewonnen` -- genau wie `u.summe` schon ab
    // baueHebenDuelle() der FERTIGE Ausgang) auf den Endstand, sobald beide Heber ihren
    // sechsten Versuch enthuellt hatten, bis zu ANTRITT_T+ZUG_T (~2s) bevor die letzte Lampe
    // tatsaechlich zeigt, wer gewonnen hat -- derselbe Fehlertyp wie `u.summe` in PR #1091,
    // hier aber mit dem Spielausgang selbst statt nur einer Zwischensumme. `#score` (HUD) und
    // hebenFeierAmUrteil() nutzen `hebenDuellEntschieden(u,true)` schon dafuer; diese Tabelle
    // jetzt auch.
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,
      fertig:hebenDuellEntschieden(u,true)}));
    return {namen:"Heber", zeilen, sortierung:(a,b)=>(a.u.duellNr??0)-(b.u.duellNr??0)||a.u.side-b.u.side,
      spalten:[
        {id:"duell",kopf:"Duell", titel:"Duell-Nummer, gegen wen", wert:z=>z.u.duellNr!=null?"D"+(z.u.duellNr+1):null},
        {id:"rolle",kopf:"Rolle", titel:"Versuchsstrategie", wert:z=>z.u.rolle||null},
        {id:"reiss",kopf:"Reiß", top:true, titel:"bestes gültiges Reißen bisher",
          wert:z=>{const kg=bestBisher(z.u,"reissen"); return kg?sinclairAnzeige(kg,z.u.groesse):null;}},
        {id:"stoss",kopf:"Stoß", top:true, titel:"bestes gültiges Stoßen bisher",
          wert:z=>{const kg=bestBisher(z.u,"stossen"); return kg?sinclairAnzeige(kg,z.u.groesse):null;}},
        // LAMPEN-GEGATET, NICHT ENTHUELLUNGS-GEGATET (Folgefund zu PR #1091, Task #35,
        // 01.10.): beide Spalten lasen vorher `z.u.aktuell` direkt -- "Vers" zaehlte den
        // gerade erst enthuellten, noch nicht lampen-entschiedenen Versuch schon im Nenner
        // UND im Zaehler mit ("2/3" sprang auf "3/3", noch bevor die Lampe zeigte, ob er
        // gueltig war), "Last" zeigte dessen `r.gueltig` genauso frueh (eine Zahl = Erfolg,
        // leer = Fehlversuch). `hebenLampenIndex()` ist dieselbe Grenze wie bei bestBisher().
        {id:"vers", kopf:"Vers", titel:"gültige Versuche von den bisher gezeigten",
          wert:z=>{const bis=z.u.runden.slice(0,hebenLampenIndex(z.u)+1); return bis.length?bis.filter(r=>r.gueltig).length+"/"+bis.length:null;}},
        {id:"zwei", kopf:"Zwei", top:true, titel:"Zweikampf bisher in kg der Größe (Reißen + Stoßen); entschieden wird nach Sinclair",
          wert:z=>{const st=bestBisher(z.u,"stossen"); if(!st)return null; return sinclairAnzeige(bestBisher(z.u,"reissen")+st,z.u.groesse);}},
        {id:"sinc", kopf:"Sinclair", top:true, titel:"Zweikampf bisher nach Sinclair: die Zahl, nach der das Duell entschieden wird",
          wert:z=>{const st=bestBisher(z.u,"stossen"); if(!st)return null; return Math.round(bestBisher(z.u,"reissen")+st);}},
        {id:"last", kopf:"Last", titel:"zuletzt gehobene Last (nicht die angesagte nächste)",
          wert:z=>{const n=hebenLampenIndex(z.u); const r=n>=0?z.u.runden[n]:null; return r&&r.gueltig?sinclairAnzeige(r.kg,z.u.groesse):null;}},
        {id:"stand",kopf:"Stand", titel:"Duell entschieden?", wert:z=>!z.fertig?"…":(z.u.duellGewonnen?"Sieg":"Niederlage"),
          farbe:v=>v==="Sieg"?"var(--ok)":v==="Niederlage"?"var(--crit)":null},
        {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:w.fuss||"Reiß, Stoß, Zwei und Last stehen in kg der Größe des Hebers; „Sinclair\" ist der Zweikampf nach Sinclair, danach wird das Duell entschieden. „Last\" ist die zuletzt gehobene Last, nicht die angesagte nächste. „Vers\" zählt gültige Versuche von den bisher gezeigten. „Stand\" wird erst am Ende des Duells entschieden."};
  }

  // Phase der Hantel an der Hand (s. HEBEN_PHASEN/zeichneHantel oben), aus buehneAkt/
  // art.rundenDauer — DERSELBEN Zahl, mit der die alte freistehende Hantel schon
  // animierte. Hierher verschoben (statt lokal in zeichneHeben), weil zeichneSprite()
  // diese Phase auch fuer den WARTENDEN Gegner braucht (s. Aufrufstelle bei HEBEN_HAND).
  // Kein zweiter Zeitgeber, keine Formel — reine Ableitung aus vorhandenem Zustand, ruft
  // niemals rr() auf und schreibt nichts auf u/TEILNEHMER.
  function hebePhase(u){
    const zug=letzterHebenZug;
    if(!zug||zug.u!==u)return "boden"; // wartender Gegner haelt die Stange am Boden
    const art=BB();
    const fortschritt=Math.max(0,Math.min(1,1-buehneAkt/(art.rundenDauer||1)));
    if(fortschritt<0.12)return "boden";
    if(fortschritt<0.35)return "zug";
    if(zug.r.gueltig)return "hoch";
    return fortschritt<0.55?"abwurf":"boden";
  }
  // DIE ZWEI PODESTPLAETZE, als Anteil der Buehnenbreite (13.09.). Vorher standen die zwei
  // Zahlen 0.30/0.70 an ZWEI Stellen woertlich im Code (hier im forEach der beiden Heber und
  // unten bei `bx` fuer die Textkarte) — eine Konstante, damit sie nicht auseinanderlaufen
  // koennen und der Wert genau einmal begruendet dasteht.
  //
  // 0.38/0.62 statt 0.30/0.70 (Chris, 13.09.: "momentan stehen die 2 spieler unnoetig weit
  // am rand statt zentraler im vergleich in der mitte"). Auf der 1240px-Buehne ruecken die
  // Saeulen damit von 372/868 auf 471/769, der Abstand der beiden Mittelachsen schrumpft von
  // 496 auf 298px. Naeher geht es NICHT beliebig, und die Schranke ist nachgerechnet, nicht
  // geraten: die Hantel ist im Profil 34*Z lang, mit der aeussersten Scheibe reicht sie bis
  // ~54*Z von der Mittelachse. Die groesste Figur im Beispielkader zeichnet mit Z~1.71
  // (Krag'Zul, per scripts/messe-heben-geometrie.mjs), macht ~92px Halbbreite je Seite — bei
  // 0.38/0.62 bleiben zwischen den beiden Stangenenden (563 und 677) noch 114px Luft. Bei
  // 0.42/0.58 (Abstand 198px) waeren es nur noch 14px, zwei grosse Heber wuerden ihre
  // Scheiben kreuzen. Die Namens-/Zweikampfzeilen darunter sind schmaler als die Hantel
  // (16 Zeichen bei 11px sind deutlich schmaler als die Hantel-Halbbreite, unabhaengig
  // von der genauen Schrift, s. font-vereinheitlichung-raniraseason-30-09) und deshalb
  // nicht die bindende Schranke.
  const HEBEN_SPALTE=[0.38,0.62];
  function zeichneHeben(art){
    if(!TEILNEHMER.length)return;
    const gesamtDuelle=Math.max(1,...TEILNEHMER.map(u=>(u.duellNr??0)+1));
    // Aktives Duell: das des zuletzt enthuellten Zugs. Vor dem allerersten Zug (noch
    // nichts in letzterHebenZug) ist es das erste Duell — dieselbe Regel, mit der die
    // Warteschlange startet.
    const aktivNr=letzterHebenZug?(letzterHebenZug.u.duellNr??0):0;
    const a=TEILNEHMER.find(u=>u.side===0&&u.duellNr===aktivNr);
    const b=TEILNEHMER.find(u=>u.side===1&&u.duellNr===aktivNr);
    if(!a||!b)return;

    // GROSSE DUELLSTAND-ZEILE ENTFERNT (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6):
    // stand bei H*0.10 -- genau dort, wo der HTML-Score-Bug (.bbug, top:8px) ohnehin schon
    // dieselbe Zahl zeigt ("dieselbe Zahl wie im DOM-Score (#score)", s. Kommentar, der hier
    // stand). Zwei uebereinanderliegende Ebenen mit identischem Inhalt sind keine zweite
    // Information, nur eine Kollision (Bild 04, "gewichtheben bug ueber canvas stand") --
    // der Bug bleibt die einzige Instanz dieser Zahl, die Buehne zeigt darunter nur noch die
    // Duell-/Rollen-Zeile, die der Bug NICHT tragen kann.
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
    ctx.fillText("Duell "+(aktivNr+1)+" von "+gesamtDuelle+" · "+(a.rolle||"Heber"),W/2,H*0.155);
    // Fuer die "Zuletzt"-Zeile weiter unten (Paket B, B1): wird erst gesetzt, NACHDEM die
    // Bedarfszeile entschieden hat, ob sie selbst an derselben Stelle zeichnet.
    let bedarfGezeigt=false;

    // TEAM-PUBLIKUM (Konzept team-publikum-feiermomente 3.1): die zehn Heber, die gerade NICHT
    // auf der Plattform stehen, sitzen als Teambank links (Heim) bzw. rechts (Gast) neben der
    // Plattform und feiern mit (teamFeierHaltung(), Ausloeser hebenFeierAmUrteil() in
    // stepHeben()). Vor den beiden aktiven Hebern gezeichnet. KLATSCHEN beim Antritt des
    // eigenen Hebers: dieselbe Wippe wie die Publikumssilhouetten in bodenHeben()
    // (klatschWippe), nur auf die Bank der Seite von letzterHebenZug.u -- damit bewegt sich bei
    // JEDEM der 72 Versuche etwas Menschliches im Bild. Reine Anzeige, liest nur
    // TEILNEHMER/letzterHebenZug/buehneT.
    teamFeierFarbenLesen();
    {
      const klatschSeite=(letzterHebenZug&&letzterHebenZug.u.vizPhase==="antritt")?letzterHebenZug.u.side:null;
      const klatsch=klatschSeite!=null?-Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*2.2:0;
      [0,1].forEach(s=>{
        // nach duellNr, symmetrisch: das fruehere Duell steht jeweils naeher an der Plattform
        const bank=TEILNEHMER.filter(u=>u.side===s&&u.duellNr!==aktivNr)
          .sort((p,q)=>(s===0?-1:1)*((p.duellNr??0)-(q.duellNr??0)));
        zeichneTeambank(bank,s,hebenBankRect(s),HEBEN_BANK_SKALA,s===klatschSeite?klatsch:0);
      });
    }

    // VERSUCHSUHR AUSGELAGERT (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): stand hier
    // bisher zentriert bei H*0.27 -- GENAU in der Zone, in der auch #bbugcallout erscheint
    // (s. Kommentar bei kuerBahn() weiter oben: der HTML-Banner kann je nach Fensterbreite
    // deutlich in die Leinwand hineinreichen), die Fuellgrafik verschwand also bei jedem
    // Highlight-Banner. Die Uhr lebt jetzt in der Anzeigetafel oben rechts (bodenHeben(),
    // VERSUCHSUHR-Kommentar dort) -- derselbe Rest/Fortschritt, nur ein kollisionsfreier Ort.
    // Die "Zuletzt"-Zeile bleibt auf der Buehne, zieht aber direkt unter die Duell-
    // Kopfzeile (s. unten, nach der Bedarfszeile) -- ebenfalls aus derselben Bannerzone
    // heraus.

    // BEDARFSZEILE (H2.1, Broadcast-Optik-Recherche 27.09., Klasse A): "braucht X kg fuer
    // den Duellsieg" bzw. "fuehrt, Gegner braucht Y" — die eine Zahl, die laut Recherche
    // (Abschnitt 2.1) "aus einem Versuch ein Finale macht". Nur im Stossen, und nur sobald
    // der Gegner seinen letzten Versuch gemacht hat ODER der aktive Heber selbst im dritten
    // Versuch steht (Doku H2.1). Reine Ableitung aus bereits LAMPEN-ENTSCHIEDENEN Bestwerten
    // (bestBisher(), seit dem Folgefund zu PR #1091 auf die Lampen- statt die Enthuellungs-
    // Grenze gegated, dieselbe Spoiler-Grenze wie ueberall sonst auf dieser Buehne) — nichts
    // Neues wird geschrieben, nur gelesen und gezeichnet.
    //
    // EINHEIT (H2.1-Warnung, praezisiert 06.12.): gerechnet wird in der Einheit, in der baueHebenDuelle() ueber a.zweikampf/b.zweikampf
    // entscheidet, also SINCLAIR-normiert (u.runden[].kg ist schon diese Einheit; "raw" im aelteren Wortlaut meinte: nicht in kg der
    // Groesse zurueckgerechnet). Die Zeile nennt beides: die kg der Groesse des Hebers (so steht die Last an der Stange) und die
    // Sinclair-Zahl, auf der entschieden wird -- ohne sie waere "145 kg" fuer Heber verschiedener Groesse nicht vergleichbar.
    //
    // Ausgelassen, wenn gerade der KUEHNER-VERSUCH-Badge (kuehnZeileY unten) an derselben
    // Bildstelle steht: beide Einblendungen erzaehlen in der Praxis fast immer denselben
    // Moment (die Aufholjagd im dritten Stossversuch), zwei Ueberschriften uebereinander
    // waeren doppelt gemoppelt.
    if(letzterHebenZug && !(letzterHebenZug.r&&letzterHebenZug.r.kuehn)){
      const zu=letzterHebenZug.u, zr=letzterHebenZug.r;
      if(zr && zr.uebung==="stossen" && zu.duellNr===aktivNr){
        const gegner=zu===a?b:a;
        const gegnerFertig=gegner.aktuell>=2*hebenVersucheAnzahl()-1; // alle Versuche enthuellt (sechs, in der Regel "kurz" vier)
        if(gegnerFertig||zr.versuch===hebenVersucheAnzahl()){
          // 06.12. (docs/design/heben-kg-ticker-06-12.md): die Rechnung steht jetzt in hebenBedarf() (eine Quelle fuer Zeile und
          // Waechter), die Zeile nennt neben den kg der Groesse die Sinclair-Zahl, nach der das Duell entschieden wird.
          const bedarf=hebenBedarf(zu,gegner);
          // 07.12. (Sichtpruefung): ist fuer den, der "braucht", kein Stossversuch mehr offen (der letzte laeuft schon oder ist vorbei), steht
          // die Zeile nicht mehr: es gibt nichts mehr zu brauchen, das Urteil zeigt die Lampe.
          if(bedarf&&hebenStossenOffen(bedarf.wer)){
            const txt=hebenBedarfText(bedarf,zu,gegner);
            ctx.font="700 10.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.lineWidth=2.5;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
            ctx.strokeText(txt,W/2,H*0.183);
            ctx.fillStyle="#d6ac36";
            ctx.fillText(txt,W/2,H*0.183);
            bedarfGezeigt=true;
          }
        }
      }
    }

    // ZULETZT-ZEILE (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): unter die Duell-
    // Kopfzeile verschoben (vorher Teil der jetzt in die Anzeigetafel ausgelagerten
    // Versuchsuhr, s. Kommentar oben), damit sie nicht mehr in der Bannerzone (H*0.27)
    // steht. Ausgelassen, wenn an derselben Stelle schon die Bedarfszeile direkt darueber
    // (`bedarfGezeigt`, H*0.183) oder — bei kuehnem Versuch — der Kuehn-Badge (kuehnZeileY
    // weiter unten, H*0.20) steht: dieselbe "keine zwei Ueberschriften uebereinander"-Regel,
    // die die Bedarfszeile bereits gegenueber dem Kuehn-Badge befolgt (s. deren Kommentar).
    // LAMPEN-GEGATET (liest letzterHebenLampenZug, nur in hebenTickerAmUrteil() gesetzt,
    // s. dort) — unveraendert aus der alten Zeile uebernommen, nur der Ort ist neu.
    if(letzterHebenLampenZug&&letzterHebenLampenZug.r&&!bedarfGezeigt
       &&!(letzterHebenZug&&letzterHebenZug.r&&letzterHebenZug.r.kuehn)){
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText("Zuletzt: "+letzterHebenLampenZug.u.n.split(" ")[0]+" — "+letzterHebenLampenZug.r.ereignis,
        W/2,H*0.155+13);
    }

    // ZWEI HEBER MITTIG, Kopf an Kopf statt in Reihen uebereinander — das Bild, das
    // Chris beschrieben hat ("immer 2 gleichzeitig").
    const y=H*0.46;
    [[a,W*HEBEN_SPALTE[0],"--home"],[b,W*HEBEN_SPALTE[1],"--away"]].forEach(([u,x,farbVar])=>{
      const c=css(farbVar);
      ctx.globalAlpha=u.lunge>0?1:0.94;
      ctx.fillStyle=c;ctx.globalAlpha=0.22;
      ctx.beginPath();ctx.ellipse(x,y+26,22,8,0,0,6.3);ctx.fill();
      ctx.globalAlpha=1;
      // GESAMTLAST BISHER — vorgezogen (frueher erst unten bei der Namensbeschriftung
      // berechnet), weil u._vizKg direkt darunter sie schon braucht.
      const zwSoFar=bestBisher(u,"reissen")+bestBisher(u,"stossen");
      // PRAESENTATIONALES GEWICHT AN DER HANTEL (s. zeichneHantel/HEBEN_HAND, Aufruf in
      // zeichneSprite): der gerade aktive Heber zeigt seine enthuellte Last, der
      // wartende Gegner seine bislang beste Zweikampf-Summe (vor dem ersten Versuch:
      // leere Stange). Rein praesentational — in keiner Formel gelesen, dasselbe
      // Praefix-Prinzip wie die viz*-Felder aus buehnenBewegung (PR 0).
      u._vizKg=(letzterHebenZug&&letzterHebenZug.u===u)?letzterHebenZug.r.kg:zwSoFar;
      // `true` als vierter Parameter erzwingt dieselbe Weiche, die Feldspiel (Korbleger/
      // Wurf) schon nutzt (s. Kommentar bei zeichneSprite): die "shoot"-Pose (einzige
      // Ueberkopf-Bewegung im Baukasten, kein Waffen-Overlay) statt "slash"/"shoot" MIT
      // sichtbarem Schwert/Pfeil — Chris' Fund (06.09.): "da ist gar kein gewicht als asset
      // was die spieler versuchen zu stämmen sondern es wird sich nur aus der ferne
      // gehauen". Ohne diesen Parameter waehlte zeichneSprite() bei u.lunge>0 (s. dort,
      // gesetzt in stepBuehne fuer JEDEN enthuellten Versuch) je nach Bausatz-Waffe eine
      // Schwert-/Axt-/Bogen-Kampfanimation — ein Heber schlug oder schoss, hob aber nie
      // etwas. Die Hantel haengt jetzt an der Hand, s. HEBEN_HAND-Aufruf in zeichneSprite.
      zeichneSprite(ctx,u,x,y,true);
      const schrift=(txt,dy,farbe,groesse,gewicht)=>{
        ctx.font=(gewicht||"400")+" "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy);
      };
      // NAME UND ZWEIKAMPF 12px TIEFER (13.09., dy 70/84 statt 58/72). Die Textkarte des
      // AKTIVEN Hebers steht in derselben Spalte (bx) und schreibt ihre Versuchszeile bei
      // textY+48, also y+50 — der Name lag mit y+58 acht Pixel darunter, bei 10- bzw.
      // 11px-Schrift heisst das ueberlappend. Im Vorher-Screenshot
      // (docs/design/gewichtheben-vorher-13-09.png) steht "Reißen, 1. Versuch" sichtbar im
      // Namen "Greenkraut". Mit y+70 bleiben 20px Abstand; nach unten ist Platz bis zur
      // Warteschlangen-Zeile bei H*0.90 (= y+207).
      schrift(u.n.length>16?u.n.slice(0,15)+"…":u.n,70,c,11);
      // GESAMTLAST KLEIN — der laufende Zweikampf (bestes Reissen plus bestes Stossen,
      // nur was schon enthuellt ist), auf der Groesse angezeigt statt Sinclair-normiert.
      schrift(hebenZweikampfText(u),84,"#8a93a3",8.5);

      // VERSUCHSTAFEL (H1, Broadcast-Optik-Recherche 27.09., Klasse A): 3+3 Kaestchen je
      // Heber, Reissen und Stossen durch eine kleine Luecke getrennt — die IWF-Anzeigetafel,
      // "das Bild, das jeder aus dem Fernsehen kennt" (Doku H1). Reine Anzeige: liest
      // ausschliesslich u.runden[0..u.aktuell] (Spoiler-Regel, dieselbe Grenze wie
      // bestBisher() oben) und u.vizPhase, schreibt nur Canvas-Pixel — kein rr(), kein
      // Schreiben auf u. Position bei y+98, 14px unter der Zweikampf-Zeile (y+84) und weit
      // vor der Warteschlangen-Zeile bei H*0.90 (Doku-Vorschlag H1: "dazwischen liegen rund
      // 100 px").
      {
        const boxW=13,boxH=11,gapKlein=2,gapGross=9;
        const gruppeW=3*boxW+2*gapKlein;
        const tafelX0=x-(gruppeW*2+gapGross)/2, tafelY=y+98;
        const istAktiverZug=letzterHebenZug&&letzterHebenZug.u===u;
        const phaseJetzt=istAktiverZug?(u.vizPhase||hebePhase(u)):null;
        // AUFGELOEST heisst: der Uebergang zug->hoch|ablage ist schon passiert — derselbe
        // Zeitpunkt, in dem auch die drei Kampfrichterlampen in bodenHeben() umschlagen
        // (Spoiler-Falle, H1: "Das Kästchen des laufenden Versuchs wird erst nach dem
        // Übergang … eingefärbt, also im selben Moment wie die Lampen").
        const aufgeloest=!istAktiverZug||phaseJetzt==="hoch"||phaseJetzt==="ablage";
        // BESTES GUELTIGES KAESTCHEN je Uebung — nur unter den schon LAMPEN-ENTSCHIEDENEN
        // Versuchen (hebenLampenIndex(u), dieselbe Grenze wie bestBisher()), NICHT nur
        // enthuellten (i<=u.aktuell). FOLGEFUND ZU PR #1091 (Task #35, 01.10.): die alte
        // Grenze liess den GOLD-RAHMEN schon ans laufende, noch graue "laufend"-Kaestchen
        // (s. `laufend`/`aufgeloest` oben) springen, sobald der im Motor schon feststehende
        // Versuch gueltig UND besser als der bisherige Bestwert war -- ein Rahmen um ein noch
        // graues Kaestchen verriet "gueltig", bevor es nach `aufgeloest` gruen umschlaegt.
        const besteIdx={reissen:-1,stossen:-1}, besteKg={reissen:-1,stossen:-1};
        for(let i=0;i<=Math.min(hebenLampenIndex(u),5);i++){
          const r0=u.runden[i]; if(!r0||!r0.gueltig)continue;
          if(r0.kg>besteKg[r0.uebung]){besteKg[r0.uebung]=r0.kg;besteIdx[r0.uebung]=i;}
        }
        for(let i=0;i<6;i++){
          const gruppe=i<3?0:1;
          const bx=tafelX0+gruppe*(gruppeW+gapGross)+(i%3)*(boxW+gapKlein);
          const r0=u.runden[i];
          const laufend=istAktiverZug&&i===u.aktuell&&!aufgeloest;
          const enthuellt=i<=u.aktuell&&!laufend;
          ctx.lineWidth=1;
          if(!enthuellt&&!laufend){
            // LEER — "kommt noch" (H1).
            ctx.fillStyle="rgba(255,255,255,.05)";ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="rgba(255,255,255,.22)";ctx.strokeRect(bx,tafelY,boxW,boxH);
          } else if(laufend){
            // GRAU MIT RAHMEN — der laufende Versuch. Das Ergebnis steht im Motor (r0.gueltig)
            // zwar schon fest, wird aber erst mit den Lampen enthuellt; die angesagte Last
            // selbst ist kein Spoiler (sie steht schon auf der Anzeigetafel/Textkarte).
            ctx.fillStyle="#3a3d46";ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="#c7ccd6";ctx.lineWidth=1.4;ctx.strokeRect(bx,tafelY,boxW,boxH);
            // MIKROTEXT-FUND (Broadcast-Audit Runde 2, Punkt 24, 30.09.): 6.5px lag deutlich
            // unter der 9px-Schwelle. Das Kaestchen selbst ist mit 13x11px fest (IWF-
            // Anzeigetafel-Optik, s. Kommentar oben) zu klein fuer 10-11px Text, ohne die
            // Tafel zu verbreitern (Audit Punkt 26, ragt schon rechts aus dem Canvas --
            // nicht Teil dieses Auftrags, also nicht noch vergroessert); 8px ist das Maximum,
            // das in der Box noch nicht abschneidet.
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
            ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.fillText(String(sinclairAnzeige(r0.kg,u.groesse)),bx+boxW/2,tafelY+boxH/2+0.5);
          } else {
            // GRUEN/ROT — dieselben Farben wie die Kampfrichterlampen in bodenHeben().
            ctx.fillStyle=r0.gueltig?"#f2ede0":"#c0392b";
            ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="rgba(10,12,16,.5)";ctx.strokeRect(bx,tafelY,boxW,boxH);
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.fillStyle=r0.gueltig?"#1b1d22":"#f2ede0";
            ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.fillText(String(sinclairAnzeige(r0.kg,u.groesse)),bx+boxW/2,tafelY+boxH/2+0.5);
          }
          const uebungHier=i<3?"reissen":"stossen";
          if(besteIdx[uebungHier]===i){
            // BESTES KAESTCHEN JE UEBUNG FETT GERAHMT — "denn nur das zählt zum Zweikampf" (H1).
            ctx.lineWidth=2;ctx.strokeStyle="#f2d75a";
            ctx.strokeRect(bx-1.5,tafelY-1.5,boxW+3,boxH+3);
          }
        }
      }
    });

    // TON BEI PHASENUEBERGANG (A4, 4.4): gueltig/stange_hoch beim Uebergang zug->hoch,
    // ungueltig/scheiben_fall beim Uebergang zug->ablage (Ziel 1: stepHeben() ueberspringt
    // "hoch" bei einem ungueltigen Versuch und geht direkt von "zug" nach "ablage" — genau
    // dieser direkte Sprung, an `zug._tonPhase==="zug"` erkennbar, ist jetzt das Signal fuer
    // den Fehlversuch; ein gueltiger Versuch durchlaeuft "hoch" zuerst und erfuellt die
    // Bedingung deshalb nie). `letzterHebenZug._tonPhase` merkt sich, welche Phase fuer
    // DIESEN Zug schon vertont wurde, damit nicht jeder Frame den Ton erneut abfeuert — ein
    // Feld auf dem transienten {u,r}-Container, nicht auf u selbst, rein praesentational
    // (sfx() ist ein No-Op ohne AudioContext, s. dort). u.vizPhase (stepHeben()) mit Fallback
    // auf das alte hebePhase(), SOLANGE u.vizPhase noch null ist — s. Kommentar am
    // Aufruf in zeichneSprite.
    const zug=letzterHebenZug;
    if(zug){
      const jetzt=zug.u.vizPhase||hebePhase(zug.u);
      if(jetzt!==zug._tonPhase){
        if(jetzt==="hoch"&&zug._tonPhase==="zug"){
          sfx("gewichtheben","gueltig"); sfx("gewichtheben","stange_hoch");
          // H3 (Broadcast-Optik-Recherche 27.09.): AUSBRUCH, zusaetzlich zum bestehenden
          // "gueltig"-Doppelton -- das Publikum, nicht nur die Anzeigetafel, feiert den
          // Erfolg (Doku: "Ausbruch: tonRauschen-Anschwellen").
          sfx("gewichtheben","ausbruch");
        }
        if(jetzt==="ablage"&&zug._tonPhase==="zug"){
          sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall");
          // H3: RAUNEN bei einem ECHTEN Fehlversuch (derselbe Direktsprung zug->ablage, der
          // oben schon den Fehlversuch von einer normalen Ablage nach "hoch" unterscheidet)
          // -- "tiefes, kurzes Rauschen" (Doku), zusaetzlich zum bestehenden Buzzer.
          sfx("gewichtheben","raunen");
        }
        if(jetzt==="abwurf"&&zug._tonPhase!=="abwurf"){ sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall"); }
        // H3: KLATSCHRHYTHMUS beim Antritt (Doku: "Klatschrhythmus, der schneller wird").
        // Drei Klicks mit enger werdendem Abstand (220/150/100ms) ueber setTimeout, exakt
        // dasselbe Schema wie das lub-dub des Herzschlags bei TON_KATALOG.breaking.
        // herzschlag (s. dort) -- ein einziger sfx()-Aufruf am Phasenwechsel selbst plus
        // zwei verzoegerte Nachzuegler, kein neuer Dauer-Loop, kein rr().
        if(jetzt==="antritt"&&zug._tonPhase!=="antritt"){
          sfx("gewichtheben","klatschen");
          setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.5);}catch(e){}},220);
          setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.6);}catch(e){}},370);
        }
        zug._tonPhase=jetzt;
      }
    }
    // `bx` — die Bildschirm-Spalte des GERADE aktiven Hebers (dieselbe Regel wie aktivNr
    // oben), fuer die TEXT-KARTE unten. Die Hantel selbst haengt seit Ziel 1 (10.09.) an
    // der Hand (HEBEN_HAND/zeichneHantel, Aufruf in zeichneSprite) statt hier freistehend
    // gezeichnet zu werden — die alte, an keinem Koerperpunkt verankerte Primitive
    // (Chris' Fund, 06.09.: "da ist gar kein gewicht als asset was die spieler versuchen
    // zu stämmen") entfaellt ersatzlos.
    const aktiverHeber=zug?zug.u:null;
    const bx=aktiverHeber?(aktiverHeber.side===0?W*HEBEN_SPALTE[0]:W*HEBEN_SPALTE[1]):W/2;

    // TEXT-KARTE bleibt an einer FESTEN Hoehe, unabhaengig von der Hantel, die jetzt an
    // der Hand haengt und sich mit dem Phasenwechsel (hebePhase) bewegt — sonst haetten
    // Zahl/Wort waehrend der Hebung mitgezittert, statt ruhig lesbar zu bleiben.
    const textY=y+2;
    // ZWEI OBERE ZEILEN AUS DER FLUGBAHN DER STANGE GENOMMEN (13.09.). kg-Zahl und
    // Kuehn-Badge sassen bei textY-34 bzw. textY-58, also 32 bzw. 56px ueber dem Fusspunkt
    // — genau dort, wo die Stange in der Phase "hoch" jetzt steht. Vorher ging das nur
    // deshalb auf, weil die Stange mit dy=-49 hoch ueber die ganze Karte hinausflog; genau
    // das war Chris' "wird quasi weit ueber den kopf geworfen". Mit der korrigierten
    // Ueberkopf-Hoehe muss stattdessen die Karte weichen.
    //
    // FESTE BUEHNENHOEHE statt eines Abstands zum Fusspunkt, weil die Ueberkopf-Hoehe am Z
    // der jeweiligen Figur haengt und ueber den Beispielkader um ~28px streut (gemessen:
    // Stangenoberkante zwischen Buehnen-y 167 bei Johanna/Z~1.04 und 138 bei Krag'Zul/
    // Z~1.71, s. docs/design/gewichtheben-hantel-recherche-13-09.md). Ein fester Abstand
    // haette fuer die eine Figur gepasst und fuer die andere nicht. H*0.245 (=115px bei
    // H=470) liegt ueber BEIDEN, und noch unter der Duell-Kopfzeile bei H*0.155 (=73px).
    const kopfZeileY=H*0.245, kuehnZeileY=H*0.20;
    ctx.textAlign="center";ctx.textBaseline="middle";
    if(zug){
      const gueltig=zug.r.gueltig;
      const zeigeKg=sinclairAnzeige(zug.r.kg,zug.u.groesse);
      ctx.font="700 22px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";
      ctx.strokeText(zeigeKg+" kg",bx,kopfZeileY);
      ctx.fillStyle=gueltig?css("--ok"):css("--crit");
      ctx.fillText(zeigeKg+" kg",bx,kopfZeileY);
      // GUELTIG/UNGUELTIG ALS GESTE: ein Haken bzw. Kreuz UND das Wort, nicht nur Farbe —
      // Nullwertungsdrama soll man auch ohne Farbsehen erkennen.
      ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText((gueltig?"✓ ":"✗ ")+(gueltig?"gültig":"ungültig"),bx,textY+34);
      ctx.font="400 10px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText((zug.r.uebung==="reissen"?"Reißen":"Stoßen")+", "+zug.r.versuch+". Versuch",bx,textY+48);
      // KUEHNER VERSUCH — eigenes Badge OBERHALB der kg-Zahl, NUR die visuelle Anzeige
      // (kein Effekt auf u.summe/u.zweikampf, s. HEBEN_WAGNIS_MAX_KG-Kommentar oben). Gold
      // fuer den Punktesieg (dieselbe Farbe wie der Sieg-Glow in zeichneSchach), --crit fuer
      // Misslingen/Verletzung — ANSAGE_FARBE waere hier eine dritte, unnoetig Farbe, weil
      // der Ausgang schon feststeht, sobald dieser Versuch enthuellt wird. OBERHALB statt
      // unterhalb der Versuchszeile, weil dort schon der Lifter-Name/die Zweikampf-Anzeige
      // sitzt (schrift() direkt darueber im [[a,...],[b,...]]-forEach) -- ein
      // Badge dort kollidierte sichtbar mit beidem (im Playwright-Screenshot geprueft).
      // Seit 13.09. sitzt es zusammen mit der kg-Zahl im festen oberen Band (kuehnZeileY,
      // s. dort) statt in Abstaenden zum Fusspunkt — aus demselben Grund: die Stange
      // erreicht in der Phase "hoch" die alte Badge-Hoehe.
      if(zug.r.kuehn){
        // Der Verletzungswurf der Buehne (r.verletzt, 41-04) wirkt nicht im Spielstand (23.12.), deshalb zeigt ihn nichts an: ein solcher Versuch ist einfach misslungen.
        const kuehnTxt=gueltig?"★ KÜHNER VERSUCH — PUNKTESIEG!"
          :"KÜHNER VERSUCH GESCHEITERT";
        ctx.font="700 12.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.5;ctx.strokeStyle="rgba(8,10,14,.9)";ctx.lineJoin="round";
        ctx.strokeText(kuehnTxt,bx,kuehnZeileY);
        ctx.fillStyle=gueltig?"#f2d75a":css("--crit");
        ctx.fillText(kuehnTxt,bx,kuehnZeileY);
      }
    } else {
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText("Erste Ansage folgt …",bx,kopfZeileY);
    }

    // ================= BROADCAST-SENDUNGSRHYTHMUS PAKET B (06.10.): B2 + B3 =================
    // Lower-Third-Flaeche unterhalb der Plattformkante (bodenHeben(): platY+platH=H*0.80) und
    // oberhalb der "wartende Paare"-Zeile (H*0.90) -- ein bisher ungenutzter Streifen, den
    // weder Teambank (Fusslinie H*0.70, Koerper reichen nicht so tief) noch Plattform selbst
    // erreichen. B2 (Duell-Bauchbinde) und B3 (Zwischenstand nach dem Reissen) teilen sich
    // dieselbe Flaeche und denselben Fade-Helfer, weil sie praktisch nie gleichzeitig noetig
    // sind (B2 feuert GENAU beim Duellwechsel, B3 fruehestens drei enthuellte Runden spaeter,
    // s. Ausloeser unten) und beide dieselbe "kurz eingeblendete Unterzeile"-Sprache sprechen.
    //
    // WANDZEIT, NICHT SIMULATIONSZEIT (CLAUDE.md-Auftrag woertlich: "jetztMs(), NICHT
    // rr()-Simulationszeit"): beide Fenster sollen bei jedem Tempo (1x/4x/Pause) dieselbe
    // ECHTE Sichtdauer haben, nicht eine, die bei Tempo 4x viermal so schnell verschwindet.
    // Reines Lesen/Schreiben praesentationaler Modulvariablen (s. deren Deklaration weiter
    // oben), kein rr(), kein Einfluss auf TEILNEHMER/u.summe/MOTOREN["gewichtheben"].wert().
    const hebenBauchbindeFade=(seitMs,bisMs)=>{
      const jetzt=jetztMs();
      if(jetzt>=bisMs)return 0;
      const t=jetzt-seitMs;
      if(t<0)return 0;
      if(t<220)return t/220;
      const rest=bisMs-jetzt;
      if(rest<300)return Math.max(0,rest/300);
      return 1;
    };
    // B2: Duellwechsel erkennen -- `aktivNr` ist oben bereits dieselbe Groesse, die auch die
    // Duell-Kopfzeile nutzt.
    if(aktivNr!==hebenLetzteAktivNr){
      hebenLetzteAktivNr=aktivNr;
      hebenBauchbindeSeitMs=jetztMs();
      hebenBauchbindeBisMs=hebenBauchbindeSeitMs+2500;
    }
    const bauchbindeAlpha=hebenBauchbindeFade(hebenBauchbindeSeitMs,hebenBauchbindeBisMs);
    // B3: erst wenn BEIDE Duellanten ihren DRITTEN Reissversuch unter der LAMPE gezeigt haben
    // (hebenLampenIndex(u)>=2 -- Index 0..2 sind die drei Reiss-Versuche, dieselbe
    // Lampen-Grenze wie bestBisher()/die Versuchstafel, s. dort), einmal je Duell
    // (hebenZwischenstandGezeigt-Dedup, dasselbe Muster wie hebenTeamBannerGezeigt oben).
    if(hebenLampenIndex(a)>=2 && hebenLampenIndex(b)>=2 && !hebenZwischenstandGezeigt.has(aktivNr)){
      hebenZwischenstandGezeigt.add(aktivNr);
      hebenZwischenstandDuell=aktivNr;
      hebenZwischenstandSeitMs=jetztMs();
      hebenZwischenstandBisMs=hebenZwischenstandSeitMs+3000;
    }
    // `hebenZwischenstandDuell===aktivNr`-Gate: sobald das naechste Duell beginnt (aktivNr
    // wechselt), verschwindet eine noch laufende B3-Tafel SOFORT, statt ueber ein fremdes,
    // schon aktives Duell weiterzulaufen -- verhindert jede Ueberlappung mit B2 von selbst.
    const zwischenstandAlpha=(hebenZwischenstandDuell===aktivNr)
      ?hebenBauchbindeFade(hebenZwischenstandSeitMs,hebenZwischenstandBisMs):0;
    if(bauchbindeAlpha>0||zwischenstandAlpha>0){
      const boxY0=H*0.805, boxH=32, boxW=W*0.66, boxX=W/2-boxW/2;
      ctx.save();
      ctx.globalAlpha=Math.max(bauchbindeAlpha,zwischenstandAlpha);
      ctx.fillStyle="rgba(10,12,16,.82)";
      ctx.fillRect(boxX,boxY0,boxW,boxH);
      ctx.strokeStyle="rgba(242,195,77,.6)";ctx.lineWidth=1.3;
      ctx.strokeRect(boxX,boxY0,boxW,boxH);
      ctx.textAlign="center";ctx.textBaseline="middle";
      if(bauchbindeAlpha>=zwischenstandAlpha){
        // B2-INHALT. Der Stand kommt AUSSCHLIESSLICH aus #score (updateHudBuehne(), s. dort)
        // -- demselben lampengesteuerten Text, den der Score-Bug oben schon zeigt
        // (duelle(s)-Zaehlung dort ist hinter hebenDuellEntschieden(u,true) gegated) --
        // KEINE zweite, eigene Zaehlung, die der Lampe vorgreifen koennte (SEHR WICHTIG
        // laut CLAUDE.md-Auftrag).
        const scoreEl=(typeof document!=="undefined")?document.getElementById("score"):null;
        const standTxt=(scoreEl&&scoreEl.textContent)||"0 : 0";
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c34d";
        ctx.fillText("DUELL "+(aktivNr+1)+" VON "+gesamtDuelle,W/2,boxY0+11);
        ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
        ctx.fillText(a.n.split(" ")[0]+" ("+(a.rolle||"Heber")+") gegen "+b.n.split(" ")[0]+" · Stand "+standTxt,
          W/2,boxY0+23);
      } else {
        // B3-INHALT. bestBisher() ist dieselbe lampen-gegatete Funktion wie ueberall sonst
        // auf dieser Buehne -- zum Zeitpunkt des Ausloesers oben sind beide Reiss-Bloecke
        // bereits vollstaendig LAMPEN-gezeigt, also kein Spoiler.
        const ra=bestBisher(a,"reissen"), rb=bestBisher(b,"reissen");
        const saReissen=sinclairAnzeige(ra,a.groesse), sbReissen=sinclairAnzeige(rb,b.groesse);
        // Abstand in SINCLAIR (die Einheit, in der das Duell entschieden wird): in kg der Groesse konnte das Vorzeichen den
        // Falschen vorn zeigen (06.12., docs/design/heben-kg-ticker-06-12.md).
        const diff=Math.round(ra-rb);
        const diffTxt=diff===0?"gleichauf":("("+(diff>0?"+":"")+diff+" Sinclair)");
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c34d";
        ctx.fillText("NACH DEM REISSEN",W/2,boxY0+11);
        ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
        ctx.fillText(a.n.split(" ")[0]+" "+saReissen+" kg · "+b.n.split(" ")[0]+" "+sbReissen+" kg "+diffTxt,
          W/2,boxY0+23);
      }
      ctx.restore();
    }

    // B4 (Kreidewolke waehrend des Antritts): adressiert den Audit-Befund "keine Bewegung in
    // der Vorbereitungsphase" -- liest ausschliesslich letzterHebenZug.u.vizPhase/vizPhaseT
    // (stepHeben(), dieselbe reveal-gegatete Quelle wie die Publikums-Reaktion in
    // bodenHeben()) und den Simulationszeit-Stempel hebenKreideKnallBisT (stepBuehne(), s.
    // dort) -- beides reine Anzeige, kein rr(), kein Schreibzugriff auf TEILNEHMER/u.summe.
    // Laeuft bei JEDEM der 72 Versuche kurz an (nicht nur bei einer Ansage-Aenderung), weil
    // "antritt" selbst jeden Versuch durchlaeuft -- der groessere Ring unten ist der
    // zusaetzliche Akzent GENAU am bestehenden sfx("gewichtheben","kreide")-Aufruf.
    {
      const kz=letzterHebenZug;
      const kreideKx=W*0.08+13, kreideKy=H*0.80-7; // Mitte der Kiste, s. bodenHeben()
      if(kz&&kz.u.vizPhase==="antritt"){
        const antrittDauer=HEBEN_ANTRITT_T*(art.rundenDauer||1);
        const t=Math.max(0,Math.min(1,(kz.u.vizPhaseT||0)/(antrittDauer||1)));
        ctx.save();
        for(let i=0;i<3;i++){
          const pt=Math.min(1,t*1.4-i*0.18);
          if(pt<=0)continue;
          ctx.globalAlpha=Math.max(0,(1-pt)*0.5);
          ctx.fillStyle="#e9e6de";
          ctx.beginPath();ctx.arc(kreideKx+(i-1)*4,kreideKy-pt*10,4+pt*10,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
      }
      if(buehneT<hebenKreideKnallBisT){
        const knallT=Math.max(0,Math.min(1,1-(hebenKreideKnallBisT-buehneT)/0.6));
        ctx.save();
        ctx.globalAlpha=Math.max(0,0.6*(1-knallT));
        ctx.strokeStyle="#e9e6de";ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(kreideKx,kreideKy,10+knallT*22,0,Math.PI*2);ctx.stroke();
        ctx.restore();
      }
    }

    // WARTENDE PAARE AM RAND — alle Duelle ausser dem aktiven, klein am unteren Rand,
    // mit Ergebnis sobald entschieden. Das ist das "was noch kommt/kam"-Gedaechtnis, das
    // beim Reihenbild der anderen Buehnen die zwoelf sichtbaren Figuren selbst leisten.
    const paare=[];
    for(let d=0;d<gesamtDuelle;d++){
      if(d===aktivNr)continue;
      const pa=TEILNEHMER.find(u=>u.side===0&&u.duellNr===d), pb=TEILNEHMER.find(u=>u.side===1&&u.duellNr===d);
      if(!pa||!pb)continue;
      const fertig=pa.aktuell+1>=art.rundenN;
      const status=!fertig&&pa.aktuell<0?"wartet":!fertig?"läuft":(pa.duellGewonnen?"1:0 für "+pa.n.split(" ")[0]:"1:0 für "+pb.n.split(" ")[0]);
      paare.push({d,pa,pb,fertig,status});
    }
    paare.sort((x,y)=>x.d-y.d);
    ctx.textAlign="center";
    const ry=H*0.90, spanne=W-120;
    paare.forEach((p,i)=>{
      const rx=60+spanne*(paare.length>1?i/(paare.length-1):0.5);
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=p.fertig?"#8a93a3":"#c7ccd6";
      ctx.fillText((p.d+1)+". "+p.pa.n.split(" ")[0]+" – "+p.pb.n.split(" ")[0],rx,ry);
      ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=p.fertig?css(p.pa.duellGewonnen?"--home":"--away"):"#5f6675";
      ctx.fillText(p.status,rx,ry+11);
    });
    // TEAM-FEIER-EFFEKTE (Konzept 3.1/2.4) als letzte Ebene: Konfetti/Blitz einer Feier ohne
    // eigenen Anker steigen ueber der Bank der feiernden Seite auf.
    teamFeierEffekte(s=>{ const r=hebenBankRect(s); return {x:(r.x0+r.x1)/2,y:r.fussY-24}; });
  }
  // TEAMBANK-GEOMETRIE (Konzept 3.1, per Screenshot nachjustiert): links/rechts neben der
  // Plattform (W/2+-0,23W, also x 335-905), unter der Anzeigetafel oben rechts (y 64-162,
  // bodenHeben()) und ueber der Duell-Textzeile bei H*0.90. Fusslinie H*0.70 (=329) statt der
  // im Konzept vorgeschlagenen H*0.74 (=348): dort stand die Gastbank mitten im Hantelstaender
  // (W*0.90, y 336-376) und die Heimbank auf der Kreidekiste (W*0.08, y 362-376). Skala 0,8
  // statt 0,62: bei der im Spiel ~0,77-fach verkleinerten Leinwand waren die Figuren sonst kaum
  // als Menschen und ihr Huepfer kaum als Bewegung zu erkennen.
  const HEBEN_BANK_SKALA=0.8;
  function hebenBankRect(s){ return s===0?{x0:34,x1:302,fussY:H*0.70}:{x0:W-302,x1:W-34,fussY:H*0.70}; }

  // TEAMBANK fuer Disziplinen ohne sichtbares Publikum. liste: TEILNEHMER-Objekte; rect:
  // {x0,x1,fussY}; skala kommt vom Aufrufer (Gewichtheben: HEBEN_BANK_SKALA=0,8 -- 0,62 aus
  // dem Konzept war auf der ~0,77-fach verkleinerten Leinwand kaum zu erkennen); extraDy:
  // zusaetzlicher Versatz (z.B. das Klatschen beim Antritt des eigenen Hebers). Muster exakt
  // wie der Breaking-Zuschauerring (Fussschatten-Ellipse, Skalierung um den Fusspunkt).
  // zeichneSprite() OHNE viertes Argument -- mit feldspiel=true haenge bei Gewichtheben an
  // jeder Bankfigur eine Hantel.
  function zeichneTeambank(liste,seite,rect,skala,extraDy){
    const c=seite===0?FEIER_FARBE.home:FEIER_FARBE.away;
    liste.forEach((u,i)=>{
      const x=rect.x0+(rect.x1-rect.x0)*(liste.length>1?i/(liste.length-1):0.5);
      const h=teamFeierHaltung(u), fussY=rect.fussY, dy=h.dy+(extraDy||0);
      ctx.fillStyle=c; ctx.globalAlpha=0.18;
      ctx.beginPath(); ctx.ellipse(x,fussY,11,4,0,0,6.2832); ctx.fill(); ctx.globalAlpha=1;
      // Der Huepfer in BILDSCHIRM-Pixeln (vor der Skalierung), damit die Amplituden aus
      // TEAM_FEIER_STUFEN unabhaengig von `skala` so hoch ausfallen wie angegeben; der
      // Schatten bleibt am Boden -- genau das macht den Sprung lesbar.
      ctx.save();
      ctx.translate(x,fussY+dy); ctx.scale(skala,skala); ctx.translate(-x,-fussY);
      zeichneSprite(ctx,teamFeierSpriteArg(u,h),x,fussY-19); // 19 = Fuss-Versatz wie in zeichneBreaking
      ctx.restore();
    });
  }
  // ================== GEWICHTHEBEN: EIGENES BUEHNENBILD (Plan S2) ==================
  // Zwei Heber mittig, eine Hantel mit der angesagten Last, gueltig/ungueltig als Geste,
  // Duellstand gross, Gesamtlast klein, die wartenden Paare klein am Rand — genau die
  // Liste aus Plan Abschnitt 7. Kein neues Sprite-Rendering: zeichneSprite() von den
  // Auftritts-Disziplinen wird nur GROESSER und MITTIGER platziert.
  //
  // LAMPEN-GRENZE, NICHT ENTHUELLUNGS-GRENZE (Folgefund zu PR #1091, Task #35, 01.10.): die
  // hoechste Runden-Nummer, die ein Leser auf dieser Buehne ansehen darf, OHNE dem laufenden
  // Versuch vorzugreifen -- dieselbe Formel wie in hebenSichtbareSumme() (s. dort),
  // hier ausgelagert, weil bestBisher()/die Versuchstafel (zeichneHeben(), "besteIdx"-Block
  // unten) sie jetzt BEIDE brauchen, statt sie je fuer sich zu wiederholen. Waehrend
  // "antritt"/"zug" steht das Urteil des laufenden Versuchs im Motor zwar schon fest
  // (`u.runden[u.aktuell].gueltig`), ist aber erst am Uebergang zu "hoch"/"ablage" GEZEIGT
  // (Kampfrichterlampen/Versuchstafel/Team-Feier/Ticker schalten dort um, s.
  // hebenFeierAmUrteil()/hebenTickerAmUrteil()) -- bis dahin zaehlt nur der VORHERIGE Versuch.
  // Nach `done` gilt wie dort nur die Enthuellung (dann ist ohnehin alles gezeigt).
  function hebenLampenIndex(u){
    if(!u)return -1;
    const n=u.aktuell==null?-1:u.aktuell;
    return (n>=0&&!done&&(u.vizPhase==="antritt"||u.vizPhase==="zug"))?n-1:n;
  }
  // BESTES GUELTIGES GEWICHT BIS ZUR LAMPE (nicht bis zur Enthuellung): vor dem Folgefund
  // zaehlte diese Funktion `i<=u.aktuell`, also auch den gerade erst enthuellten, noch nicht
  // lampen-entschiedenen Versuch -- die Wertungstabelle (Reiss/Stoss/Zwei), die Zweikampf-
  // Zeile unter jedem Heber und die Bedarfszeile ("braucht X kg") sprangen dadurch schon
  // waehrend "antritt"/"zug" auf den neuen Wert, bis zu ANTRITT_T+ZUG_T (~2s) vor der Lampe --
  // derselbe Fehlertyp wie `u.summe` in PR #1091, hier nur eine Enthuellung statt des ganzen
  // Duells zu frueh. Alle sechs Aufrufstellen lesen ausschliesslich diese eine Funktion, kein
  // rr(), kein Schreibzugriff.
  function bestBisher(u,uebung){
    const n=hebenLampenIndex(u);
    let m=0;
    for(let i=0;i<=n;i++){const r=u.runden[i];
      if(r&&r.uebung===uebung&&r.gueltig)m=Math.max(m,r.kg);}
    return m;
  }
  // ZWEIKAMPF-ZEILE UNTER DEM HEBER (06.12., docs/design/heben-kg-anzeige-06-12.md): gezeigt = gebucht. Das Duell wird auf der
  // SINCLAIR-NORMIERTEN Summe entschieden (u.summe, im HUD die Duell-Kachel); die Bühne zeigt die gehobenen kg der Größe
  // (sinclairAnzeige). Beide Zahlen stehen jetzt beieinander. Ist eine Übung ganz gezeigt und kein Versuch gültig, ist der
  // Zweikampf 0 (Nullwertung, wie hebenSichtbareSumme), nicht die Hälfte. Reine Anzeige, kein rr(), kein Schreiben.
  function hebenZweikampfSinclair(u){
    const n=hebenLampenIndex(u), ges={reissen:0,stossen:0}, zg={reissen:0,stossen:0};
    (u.runden||[]).forEach((r,i)=>{ if(!r||!(r.uebung in ges))return; ges[r.uebung]++; if(i<=n)zg[r.uebung]++; });
    for(const ue of ["reissen","stossen"])
      if(ges[ue]>0&&zg[ue]>=ges[ue]&&bestBisher(u,ue)<=0)return 0;
    return Math.round(bestBisher(u,"reissen")+bestBisher(u,"stossen"));
  }
  // BEDARFSZEILE ("braucht X kg"), eine Rechnung fuer Zeile und Waechter (06.12., docs/design/heben-kg-ticker-06-12.md). Gerechnet wird in
  // der Einheit der Wertung (Sinclair-normiert, ganze Zahlen wie u.zweikampf): gebraucht wird das STOSSEN, mit dem Reissen + Stossen die
  // Summe des anderen STRENG uebertrifft (Gleichstand entscheidet die Versuchszahl bzw. das Los, also nie als sicher gezeigt). Ein Zweikampf
  // zaehlt erst mit gueltigem Stossen (sonst Nullwertung, wie hebenZweikampfSinclair). Keine Zeile, solange eine Seite im Reissen nichts
  // hat oder im Stossen schon ganz ohne gueltigen Versuch ist (Nullwertung: die Zahl waere nicht mehr die, die gebucht wird).
  function hebenBedarf(zu,gegner){
    const eR=bestBisher(zu,"reissen"), eS=bestBisher(zu,"stossen"), gR=bestBisher(gegner,"reissen"), gS=bestBisher(gegner,"stossen");
    if(!(eR>0&&gR>0))return null;
    const stossenAus=x=>{ const n=hebenLampenIndex(x); let ges=0, zg=0;
      (x.runden||[]).forEach((r,i)=>{ if(r&&r.uebung==="stossen"){ ges++; if(i<=n)zg++; } }); return ges>0&&zg>=ges; };
    if((eS<=0&&stossenAus(zu))||(gS<=0&&stossenAus(gegner)))return null;
    const eZ=eS>0?eR+eS:0, gZ=gS>0?gR+gS:0;
    if(eZ>gZ){ const ziel=Math.round(eZ-gR)+1; return ziel>=1?{fuehrt:true,wer:gegner,ziel,eZ,gZ,eR,gR}:null; }
    if(gZ<=0)return null;
    const ziel=Math.round(gZ-eR)+1;
    return ziel>=1?{fuehrt:false,wer:zu,ziel,eZ,gZ,eR,gR}:null;
  }
  // Noch nicht begonnener Stossversuch (Index > aktuell) vorhanden? Reine Anzeige-Frage, kein rr().
  function hebenStossenOffen(x){
    const n=x&&x.aktuell!=null?x.aktuell:-1;
    return !!(x&&(x.runden||[]).some((r,i)=>r&&r.uebung==="stossen"&&i>n));
  }
  function hebenBedarfBedarfTeil(b){ return "im Stoßen "+sinclairAnzeige(b.ziel,b.wer.groesse)+" kg ("+b.ziel+" Sinclair)"; }
  function hebenBedarfText(b,zu,gegner){
    const vor=n=>n.n.split(" ")[0];
    return b.fuehrt
      ? vor(b.wer===zu?gegner:zu)+" führt, "+vor(b.wer)+" braucht "+hebenBedarfBedarfTeil(b)
      : vor(b.wer)+" braucht "+hebenBedarfBedarfTeil(b)+" für den Duellsieg";
  }
  function hebenZweikampfText(u){
    const s=hebenZweikampfSinclair(u);
    return "Zweikampf "+(s>0?sinclairAnzeige(s,u.groesse)+" kg · "+s+" Sinclair":"—");
  }


