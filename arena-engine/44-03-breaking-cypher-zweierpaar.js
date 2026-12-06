  // ================== ZIEL 4: DER CYPHER WIRD ECHT (stepCypher) ==================
  // NACHTRAG 13.09. ZUM RAHMEN DIESER FUNKTION: „Breaking" ist in diesem Spiel KEIN
  // Breakdance, sondern eine erfundene Folter-/Survival-Disziplin (Chris, woertlich: „wir
  // hatten schon clarified dass breaking NICHT breakdance ist sondern ein foltern!!!! […]
  // einer schmerz zufügt der andere muss es aushalten dann ist wieder der andere dran bis
  // einer aufgibt"). Die Zustandsmaschine unten ist davon UNBERUEHRT richtig — genau EINER
  // steht in der Mitte, der Rest sieht zu —, nur ihre Lesart war falsch: der in der Mitte
  // TANZT nicht, er HAELT AUS. Was daraus folgt, steht bei cypherPaar()/cypherStandFaktor()
  // (Rollen und Standplaetze) und in zeichneBreaking() (Haltungen, Folterbank, Druckachse).
  //
  // Opus-Plan "opus-plan-feinschliff-vier-disziplinen-09-10.md" Abschnitt 7.1. Ersetzt
  // "rein zeichnerisch" (BUEHNE_ART.breaking.cypher-Kommentar) durch eine echte
  // Zustandsmaschine: es steht IMMER GENAU EINER in der Mitte, der
  // Rest steht im Ring -- genau das bildet die vorhandene Warteschlange (buehneQueue/
  // buehneZeiger, s. stepBuehne) schon ab, weil sie ohnehin nur einen Teilnehmer pro
  // Enthuellung markiert (u.lunge=0.5). Das ist zugleich die strukturelle Behebung des
  // Sicht-QA-Befunds (docs/design/sicht-qa-10-09-breaking.png): vier Tokens stapelten
  // sich im Zentrum, weil der Radius bisher den SCORE trug (rOut-(summe/maxSumme)*...) --
  // mehrere aehnlich hohe Summen ergaben aehnliche Radien. Ab jetzt traegt der Radius nur
  // noch Choreografie (rOut im Ring, ~0 in der Mitte); der Score bleibt ueber die
  // RING-REIHENFOLGE sichtbar (s. cypherRingWinkel unten) UND unveraendert ueber die
  // Krone (zeichneBreaking() liest weiterhin u.summe fuer `fuehrer`, s. dort).
  //
  // HARTER VERTRAG (PR 0, s. Kommentar oben bei buehnenBewegung, hier zusaetzlich WOERTLICH
  // eingehalten): kein rr()-Aufruf, keine Schreibzugriffe auf u.summe/u.runden/u.aktuell/
  // u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done. Gelesen werden nur bereits
  // vorhandene Felder (dt, buehneT, u.id, u.side, u.summe, u.aktuell, u.lunge,
  // u.runden[u.aktuell].ereignis, art.erfolgWort/art.failWort) -- geschrieben wird
  // AUSSCHLIESSLICH auf die fuenf neuen viz*-Felder (u.vizR/u.vizA/u.vizPhase/
  // u.vizPhaseT/u.vizMove), kein einziges bestehendes Feld wird angefasst.
  //
  // Reiner Hash aus zwei Ganzzahlen statt rr() -- deterministisch, kein globaler Zustand,
  // also unabhaengig davon, wie oft/wann er aufgerufen wird (anders als rr()s linearer
  // Kongruenzgenerator). Nur fuer PRAeSENTATION verwendet (Move-Wahl, Wippen-Phase).
  function cypherHash(a,b){
    let h=(Math.imul(a|0,2654435761)^Math.imul((b|0)+1,40503))>>>0;
    h^=h>>>13; h=Math.imul(h,0x85ebca6b)>>>0; h^=h>>>16;
    return h>>>0;
  }
  // Ring-Winkel eines Teilnehmers: gleichmaessig verteilt INNERHALB der eigenen
  // Team-Haelfte (dieselben zwei Halbkreise, die zeichneBreaking schon fuer die
  // Team-Trennung nutzt -- die "EINZIGE bewusste Abweichung von breaking.tsx", s.
  // Funktionskopf dort, bleibt damit erhalten), aber nach RANG (u.summe) sortiert statt
  // nach fester Kader-Reihenfolge, PLUS einer langsamen gemeinsamen Rotation (der
  // rang/n-Anteil wandert mit buehneT weiter und wickelt sich am Rand der Haelfte wieder
  // ein -- das "vizA += ω·dt" aus dem Plan, hier als geschlossene Funktion von buehneT
  // statt als inkrementeller Zustand, damit nichts akkumulieren/drifften kann). Aendert
  // sich der Rang eines Teilnehmers (sein Durchgang wird enthuellt, u.summe steigt), ist
  // das an einer sichtbar neuen Ringposition abzulesen -- das ist die "RING-REIHENFOLGE",
  // ueber die der Score sichtbar bleibt (Plan-Abschnitt 7.1).
  // ================== DAS ZWEIERPAAR (13.09.) ==================
  // Chris' Befund zur alten Fassung, woertlich: „so ist das weird wenn alle im kreis stehen in
  // der mitte kurz rein ploppen und dann punkte raus kommen […] entweder zeigst du immer nur 2
  // charaktere gegeneinadner die miteinadner interagieren". Genau das ist mit vorhandenem
  // Zustand ableitbar, ohne eine Zeile Mechanik anzufassen:
  //
  // buehneQueue wird rundenweise ABWECHSELND gebaut (s. Kommentar „REIHENFOLGE" bei bauBuehne:
  // fuer jede Runde ri, fuer jeden Index i erst die Heim-, dann die Gastfigur). Aufeinander
  // folgende Queue-Paare (2k, 2k+1) sind deshalb IMMER heim/gast — dieselben zwei Figuren,
  // zweimal hintereinander enthuellt. Das ist bereits die Struktur, die Chris beschreibt:
  // „einer schmerz zufügt der andere muss es aushalten dann ist wieder der andere dran".
  //
  // ROLLENZUWEISUNG, und warum herum. Der gerade ENTHUELLTE ist der ERTRAGENDE, nicht der
  // Peiniger: seine Runde wird gewertet, und alle sechs Slot-Namen dieser Disziplin
  // (SLOTS_JE_DISC.breaking) sind Ausharre-Worte — Standhalten, Aushalten, Steingesicht,
  // Zermuerbung, Unbroken. Punkte entstehen hier durch AUSHALTEN, also gehoert der Enthuellte
  // in die Mitte unter das SURVIVOR-Spotlight, und sein Paarpartner ist der, der ihm zusetzt.
  // Beim naechsten Zug tauschen die beiden die Rollen, weil dann der andere enthuellt wird.
  //
  // REIN LESEND. buehneQueue/buehneZeiger werden NUR gelesen (harter Vertrag, s. oben).
  function cypherPaar(){
    if(!buehneQueue.length)return null;
    const zi=Math.min(buehneQueue.length-1,Math.max(0,buehneZeiger-1));
    const ertraeger=buehneQueue[zi]||null;
    if(!ertraeger)return null;
    // GAUNTLET (22.09.): buehneQueue traegt hier NICHT die generische "Heim dann Gast je
    // Durchgang"-Paarung, sondern eine chronologische Kette, in der ein Ueberlebender ueber
    // mehrere Duelle hinweg mehrfach hintereinander auftauchen kann (s. baueGauntlet()). Die
    // Nachbar-Heuristik unten (`p=zi-(zi%2)`) wuerde an jedem Duellwechsel falsch raten, sobald
    // die Zahl der vorangegangenen Zuege ungerade ist. Der ECHTE Gegner steht bereits auf der
    // gerade enthuellten Runde selbst (`r.gegnerN`, je Zug mitgefuehrt) -- direkt gelesen statt
    // erraten.
    if(BB().gauntlet){
      const r=ertraeger.aktuell>=0?ertraeger.runden[ertraeger.aktuell]:null;
      const peiniger=(r&&r.gegnerN)?TEILNEHMER.find(x=>x.n===r.gegnerN&&x.side!==ertraeger.side)||null:null;
      return {ertraeger,peiniger};
    }
    const p=zi-(zi%2);
    const a=buehneQueue[p]||null, b=buehneQueue[p+1]||null;
    // Fallback ohne Partner (ungerade Queue, ungleiche Kaderstaerken): dann bleibt es beim
    // Einzelauftritt statt eines erfundenen Gegenuebers.
    const peiniger=(a&&b&&a.side!==b.side)?(ertraeger===a?b:a):null;
    return {ertraeger,peiniger};
  }
  const istDuellant=(u,paar)=>!!paar&&(u===paar.ertraeger||u===paar.peiniger);
  // STANDPLATZ: die beiden Duellanten stehen sich auf der WAAGRECHTEN durch das Zentrum
  // gegenueber (Heim 180 Grad = links, Gast 0 Grad = rechts). Sie rotieren nicht mit dem Ring
  // mit, sondern halten ihre Position, solange das Paar laeuft — das ist der ganze Unterschied
  // zwischen „zwoelf Leute drehen sich im Kreis" und „diese zwei stehen sich gegenueber".
  const cypherStandWinkel=(u)=>u.side===0?Math.PI:0;
  function cypherRingWinkel(u,seiten,paar){
    if(istDuellant(u,paar))return cypherStandWinkel(u);
    const grad=Math.PI/180;
    const HEMIS={0:[100*grad,260*grad],1:[-80*grad,80*grad]};
    const [startA,endA]=HEMIS[u.side]||HEMIS[0];
    const gruppe=seiten[u.side];
    const n=Math.max(1,gruppe.length);
    const rang=gruppe.indexOf(u);
    const ROT_HZ=1/48; // eine volle Umrundung der eigenen Haelfte alle 48s
    const frac=((rang/n)+buehneT*ROT_HZ)%1;
    return startA+(endA-startA)*frac;
  }
  // Wie weit vorne steht wer? Die zehn Unbeteiligten bleiben am aeusseren Ring (Faktor 1) --
  // sie sind das Publikum. Die beiden Duellanten treten vor; der Peiniger rueckt zusaetzlich
  // nach, WAEHREND sein Gegenueber in der Mitte den Durchgang aushaelt (das „zusetzen"), und
  // weicht danach wieder auf seinen Standplatz zurueck.
  // ABSTAND IST EIN ENTWURFSWERT, KEIN ZUFALL. Der erste Anlauf setzte den Peiniger bei
  // 0,33*rOut an (~68 px vom Zentrum) -- im Bild standen die beiden dann so dicht, dass sich
  // ihre Namensschilder ueberlappten und man wieder nicht sah, wer wer ist. 0,52 haelt sie auf
  // ~108 px, breit genug fuer zwei Schilder nebeneinander und immer noch nah genug, dass der
  // Schlag ankommt.
  function cypherStandFaktor(u,paar){
    if(!paar)return 1;
    // Der Ertragende bleibt AUCH ZWISCHEN seinen Durchgaengen nahe am Kern (0,30 statt wie
    // urspruenglich 1,0 am Aussenring). Grund, im Bild nachgeprueft: er steht nur waehrend
    // Eintritt+Throwdown (0,40 s von 0,625 s) wirklich in der Mitte; mit einem Standplatz am
    // Aussenring war der SURVIVOR-Kern in jedem dritten Frame leer und das Bild fiel zurueck
    // in „zwoelf Leute stehen im Kreis". Nah am Kern geparkt liest es sich durchgehend als
    // „der da in der Mitte ist gerade dran".
    if(u===paar.ertraeger)return 0.30;
    if(u===paar.peiniger){
      const ph=(paar.ertraeger&&paar.ertraeger.vizPhase)||"ring";
      return ph==="throwdown"?0.62:ph==="eintritt"?0.70:0.78;
    }
    return 1;
  }
  function cypherRingRadius(u,rOut,paar){
    // Kleines Wippen im Takt (Plan: "sin(buehneT*2π*bpm/60)") -- deterministische
    // Phasenverschiebung je Teilnehmer aus dem Hash, kein rr().
    const phase=(cypherHash(u.id,7)/4294967295)*Math.PI*2;
    const WOBBLE=0.018;
    return rOut*cypherStandFaktor(u,paar)*(1+WOBBLE*Math.sin(buehneT*2*Math.PI*BREAKING_BPM/60+phase));
  }
  // FREEZE_T/RUECKZUG_T stehen hier auf Closure-Ebene (statt lokal in stepCypher), damit
  // zeichneBreaking() (unten, N-Fix PR 0.4 #3) dieselben Zahlen fuer ihr Fade-Timing lesen
  // kann, statt 0,15s ein zweites Mal als Literal zu tragen (das dort bisher veraltete
  // 0,35/0,3 waren -- Ringe rissen bei halber Deckkraft ab statt sauber auszublenden).
  const FREEZE_T=0.15, RUECKZUG_T=0.15;
  // B2 (HP-Balken im Kampfspiel-Stil, Broadcast-Optik-Recherche 27.09., Klasse A): das
  // NACHLAUFENDE SCHADENSSTUECK -- "der gerade verlorene Teil bleibt 0,4s hell und laeuft
  // dann ab" (Doku B2). Dasselbe Vorbild wie u.vizUhrAnzeige bei stepSchach() (exponentielle
  // Annaeherung statt eines schlagartigen Sprungs). Liest ausschliesslich
  // gauntletHpJetzt(u) (schon reveal-gegatet), schreibt nur das neue viz*-Feld
  // u.vizHpAnzeige -- kein rr(), keine Aenderung an u.hp/u.runden/u.aktuell/u.summe.
  function stepGauntletHp(dt){
    for(const u of TEILNEHMER){
      if(u.gauntletIdx==null)continue;
      const ziel=Math.max(0,gauntletHpJetzt(u));
      if(u.vizHpAnzeige==null)u.vizHpAnzeige=ziel;
      else u.vizHpAnzeige+=(ziel-u.vizHpAnzeige)*(1-Math.exp(-dt/0.4));
    }
    // B3: TON AN DER HERZSCHLAG-KANTE. `gauntletHerzPhase` laeuft 0..1 im Takt von
    // gauntletHerzschlagBpm(ertraeger) und feuert bei jedem vollen Umlauf genau einmal
    // sfx("breaking","herzschlag") -- derselbe Kanten-Trick wie ueberall sonst im Motor
    // (huerdeAktiv-Kante bei stepSpurt, Phasenuebergaenge bei stepHeben/stepFechten): ein
    // Ereignis pro Zyklus statt eines Tons je Frame.
    const paar=cypherPaar(), ertraeger=paar?paar.ertraeger:null;
    if(ertraeger){
      const bpm=gauntletHerzschlagBpm(ertraeger);
      const vor=gauntletHerzPhase;
      gauntletHerzPhase=(gauntletHerzPhase+dt*bpm/60)%1;
      if(gauntletHerzPhase<vor)sfx("breaking","herzschlag");
    }
  }
  let gauntletHerzPhase=0;
  // B3 (Herzschlag statt Beat, Broadcast-Optik-Recherche 27.09., Klasse A): Tempo aus HP --
  // 70 BPM bei vollen HP bis 150 BPM kurz vor 0 (Doku B3). Liest ausschliesslich bereits
  // enthuellten HP-Stand (gauntletHpJetzt(), reveal-gegatet), reine Ableitung, kein rr().
  function gauntletHerzschlagBpm(u){
    if(!u)return 100;
    const hpMax=u.hpMax||GAUNTLET_HP_MAX;
    const frac=hpMax>0?Math.max(0,Math.min(1,gauntletHpJetzt(u)/hpMax)):1;
    return 150-80*frac;
  }
  function stepCypher(dt,art){
    if(!TEILNEHMER.length)return;
    const rOut=Math.min(W*0.46,H*0.44);
    // Rang je Teamhaelfte, absteigend nach Summe (Ties nach id, damit die Reihenfolge
    // innerhalb eines Frames stabil ist) -- rein lesend, exakt dieselbe Grundlage wie
    // zeichneBreaking()s `fuehrer`-Ermittlung (dort global, hier je Haelfte).
    const seiten={
      0:TEILNEHMER.filter(u=>u.side===0).sort((a,b)=>b.summe-a.summe||a.id-b.id),
      1:TEILNEHMER.filter(u=>u.side===1).sort((a,b)=>b.summe-a.summe||a.id-b.id)
    };
    // Das aktuelle Zweierpaar (13.09., s. cypherPaar oben) -- einmal je Frame ermittelt und
    // durch alle Winkel-/Radiusaufrufe durchgereicht, damit Choreografie und Bild dieselbe
    // Rollenzuweisung sehen. zeichneBreaking() ruft cypherPaar() fuer sich noch einmal auf
    // (reine Funktion aus buehneQueue/buehneZeiger, also zwangslaeufig dasselbe Ergebnis).
    const paar=cypherPaar();
    // Dauern: eintritt/throwdown sind die im Plan (7.1) genannten 0,15s/0,25s.
    // freeze/rueckzug sind bewusst KURZ (0,15s statt der ersten Fassung mit 0,35/0,3s) --
    // ALLE VIER zusammen muessen unter art.rundenDauer (0,625s) bleiben, sonst startet
    // die naechste Enthuellung (alle 0,625s, s. stepBuehne) den naechsten Teilnehmer,
    // WAEHREND der vorige noch in der Mitte steht: zwei Ertragende gleichzeitig -- genau der
    // Fehler, den dieser ganze Umbau beheben soll ("immer GENAU EINER in der Mitte").
    // 0,15+0,25+0,15=0,55s < 0,625s laesst 0,075s Puffer (bei einem Frame ~0,0167s bei
    // 60fps also ~4-5 Frames).
    const EINTRITT_T=0.15, THROWDOWN_T=0.25;
    const NAECHER=(u,ziel,tau)=>{ u.vizR+=(ziel-u.vizR)*(1-Math.exp(-dt/tau)); };
    // N-Fix (PR 0.4 #4): glaettet u.vizA statt es direkt auf den Rangwinkel zu springen --
    // ein Rangwechsel (u.summe steigt bei einer frischen Enthuellung) sprang bisher sofort
    // auf die neue Ringposition, bis zu 2,80 rad in einem Frame (PR-875-Review). Die
    // Winkeldifferenz wird zuerst auf [-pi,pi] normalisiert (kuerzerer Weg um den Kreis),
    // dann exponentiell angenaehert -- derselbe NAECHER()-Stil wie beim Radius oben.
    const WINKEL_NAECHER=(u,ziel,tau)=>{
      let d=((ziel-u.vizA+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
      u.vizA+=d*(1-Math.exp(-dt/tau));
    };
    for(const u of TEILNEHMER){
      if(u.vizPhase==null){
        // Erstinitialisierung (erster stepCypher()-Durchlauf fuer diesen Teilnehmer).
        u.vizPhase="ring"; u.vizPhaseT=0; u.vizMove=0;
        u.vizA=cypherRingWinkel(u,seiten,paar); u.vizR=cypherRingRadius(u,rOut,paar);
      }
      // FRISCH ENTHUELLT: stepBuehne() baut u.lunge JEDEN Frame zuerst ab (Math.max(0,
      // u.lunge-dt)) und setzt es DANACH, nur im Enthuellungs-Frame, exakt auf 0.5 --
      // buehnenBewegung(dt) (und damit stepCypher) laeuft in stepBuehne() erst NACH
      // diesem Block, das exakte Float-"===0.5" ist deshalb ein sicherer Einmal-pro-
      // Durchgang-Trigger (kein Abbau kann je wieder exakt bei 0.5 vorbeikommen).
      const frischEnthuellt=u.lunge===0.5 && u.aktuell>=0;
      if(frischEnthuellt){
        u.vizA=cypherRingWinkel(u,seiten,paar); // Sichtwinkel beim Eintritt einfrieren
        u.vizPhase="eintritt"; u.vizPhaseT=0;
        // VIER AUSHARRE-HALTUNGEN statt vier Breakdance-Moves (13.09.). Die alte Belegung
        // (0 Toprock · 1 Footwork · 2 Powermove · 3 Freeze) stammte aus dem
        // Breakdance-Missverstaendnis und war der Grund, warum das Bild fuer Chris „aussieht
        // wie breakdance": vizMove===2 liess die Figur als Windmill um den Fusspunkt
        // ROTIEREN. Neue Belegung, alles Reaktionen des Ertragenden auf das, was ihm
        // zugefuegt wird: 0 Standhalten · 1 Zusammenkruemmen · 2 Aufbaeumen · 3 Steingesicht.
        // Dieselbe Hash-Ziehung, dieselben vier Werte — nur eine andere Lesart im Bild.
        u.vizMove=cypherHash(u.id,u.aktuell)%4;
      }
      if(u.vizPhase==="ring"){
        // Duellanten fahren ihren Standplatz straffer an (tau 0,10 statt 0,30) und gleiten im
        // Radius weich, statt hart gesetzt zu werden -- sonst RUCKT der Peiniger bei jedem
        // Phasenwechsel seines Gegenuebers vor und zurueck, statt zuzusetzen und abzulassen.
        const duellant=istDuellant(u,paar);
        WINKEL_NAECHER(u,cypherRingWinkel(u,seiten,paar),duellant?0.10:0.3);
        if(duellant)NAECHER(u,cypherRingRadius(u,rOut,paar),0.08);
        else u.vizR=cypherRingRadius(u,rOut,paar);
        continue;
      }
      u.vizPhaseT+=dt;
      if(u.vizPhase==="eintritt"){
        NAECHER(u,0,0.05);
        if(u.vizPhaseT>=EINTRITT_T){
          u.vizPhase="throwdown"; u.vizPhaseT=0;
          // Rauschsweep beim Aufbaeumen (TON_KATALOG.breaking.hieb). Schluessel am 14.09.
          // von "powermove" auf "hieb" umbenannt — eigene kleine Aufraeumrunde, wie von
          // PR #913 vorgemerkt (s. stepStaffel()-Kommentar unten fuer die zweite,
          // gleichzeitig umbenannte Fundstelle).
          if(u.vizMove===2)sfx("breaking","hieb");
        }
      } else if(u.vizPhase==="throwdown"){
        NAECHER(u,0,0.05);
        if(u.vizPhaseT>=THROWDOWN_T){
          const zug=u.aktuell>=0?u.runden[u.aktuell]:null;
          if(zug&&zug.ereignis===art.erfolgWort){
            u.vizPhase="freeze"; sfx("breaking","freeze");
          } else {
            u.vizPhase="rueckzug"; sfx("breaking","abbruch");
          }
          u.vizPhaseT=0;
        }
      } else if(u.vizPhase==="freeze"){
        // Erst wirklich "eingefroren" halten (Plan: "Ein Frame eingefroren"), erst danach
        // zurueck in den Ring gleiten -- ein sofortiger Rueckglitt waere kein Standbild.
        const HOLD=0.08;
        if(u.vizPhaseT<HOLD) NAECHER(u,0,0.05);
        else NAECHER(u,cypherRingRadius(u,rOut,paar),0.04);
        if(u.vizPhaseT>=FREEZE_T){ u.vizPhase="ring"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="rueckzug"){
        NAECHER(u,cypherRingRadius(u,rOut,paar),0.05);
        if(u.vizPhaseT>=RUECKZUG_T){ u.vizPhase="ring"; u.vizPhaseT=0; }
      }
    }
  }

