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
  // ================== BREAKING: EIGENE "CYPHER"-BUEHNE (Fable-Recherche 08.09.,
  // docs/design/breaking-folter-survival-visuelle-identitaet-recherche-08-09.md, und Opus-
  // Synthese docs/pm-briefings/opus-synthese-eiskunstlauf-breaking-08-09.md) ==================
  // Dritte bespoke Buehne nach exakt demselben Muster wie zeichneHeben()/zeichneSchach():
  // BUEHNE_ART.breaking.cypher schaltet zeichneBuehne() auf diese Funktion um. Uebersetzt
  // die kanonische, bereits produktive React/SVG-Buehne
  // (app/foundation/discipline-stage/arena/disciplines/breaking.tsx) 1:1 in Canvas-
  // Primitiven: vier Druck-Ringe (GEBROCHEN/SCHMERZGRENZE/STONE FACE/MIND FORTRESS,
  // breaking.tsx:62-67), ein pulsierender Survivor-Kern (breaking.tsx:123-139), neun
  // deterministische Boden-Risse (breaking.tsx:111-121, derselbe Zickzack-Stil wie der
  // gluehende Lava-Golem-Riss oben, :2302ff, nur ohne Feuerfarbe).
  //
  // EINZIGE bewusste Abweichung von breaking.tsx, ausdruecklich begruendet (Recherche
  // Abschnitt 3.3.C): breaking.tsx zeichnet einen einzelnen gemischten Ring aus bis zu N
  // Teams (offene Lobby, keine Teamtrennung noetig). Dieses Chassis ist ein festes
  // 6-gegen-6-Duell zweier Seiten (art.jeSeite) -- ein gemischter Ring wuerde die
  // Team-Zugehoerigkeit unkenntlich machen, die die bestehende Zwei-Reihen-Ansicht heute
  // klar zeigt. Loesung: zwei Halbkreise statt zwei Reihen, Heim links (100-260 Grad),
  // Gast rechts (-80-80 Grad), innerhalb der eigenen Haelfte nach Index verteilt (derselbe
  // "13er-Schritt gegen Klumpen" wie breaking.tsx:52, auf sechs statt N Positionen
  // heruntergerechnet). Radius bleibt exakt breaking.tsx's Formel (Naehe zum Zentrum
  // proportional zum Punktestand) -- hier ueber die im Motor bereits vorhandene
  // maxSumme-Normierung (:11654/:11615, dieselbe Zahl, die die Punktesaeule der anderen
  // acht Buehnen-Disziplinen relativ zum Feld haelt) statt eines eigenen finalMax.
  //
  // REIN PRAESENTATIONAL, exakt wie zeichneHeben() (s. Kommentar dort): liest ausschliesslich
  // bereits vorhandene Felder (u.summe/u.side/u.aktuell/u.runden/u.lunge/u.n/u.groesse/
  // u.id, art.rundenN/art.erfolgWort/art.failWort), schreibt nichts Neues auf TEILNEHMER.
  // disziplinProbe()/miss-alle-disziplinen.mjs rufen stepBuehne() weiterhin direkt mit
  // festem 1/60 auf, lesen buehneAkt/buehneT nie fuer die Wertung und durchlaufen diese
  // Zeichenfunktion nie -- Rangtreue bleibt unberuehrt.
  // BODENSTAUB (Ziel 4, Opus-Plan 7.1/7.2, urspruenglich nur fuer Breaking beim Aufbaeumen
  // [vizMove===2]) -- ein paar kleine, deterministisch aus u.id/buehneT berechnete Punkte am
  // Fusspunkt, dieselbe "keine Partikel-Arrays, nur billige Sinusformen"-Idee wie
  // zeichnePartikelEffekt() in zeichneSprite (s. dort). AUF MODULEBENE GEHOBEN (PR S2,
  // Talentshow-Konzept 17.09. Abschnitt 5, Punkt 4: "zeichneBodenstaub aus zeichneBreaking()
  // in eine gemeinsame Hilfsfunktion heben, damit keine Kopie entsteht") -- Showcase
  // benutzt dieselbe Funktion fuer den Kraftakt-Stampfer UND die Akrobatik-Landung
  // (s. zeichneActKraftakt/zeichneActAkrobatik weiter unten). War bis zu dieser PR eine
  // lokale Closure INNERHALB zeichneBreaking(); Koerper/Aufrufstelle in zeichneBreaking()
  // unveraendert, nur die Definition ist umgezogen -- bit-identisch fuer Breaking selbst.
  function zeichneBodenstaub(fx,fy,id){
    // PixelLab-Staubwolke (17.11., fx_bodenstaub, Schleife 0,6 s); Rueckfall: die fuenf Punkte unten.
    if(zeichneFxBild("fx_bodenstaub",fx,fy,(buehneT/0.6+id*0.37)%1,null,1.25))return;
    ctx.fillStyle="#cbb98a";
    for(let i=0;i<5;i++){
      const ph=buehneT*6+id*1.7+i*1.3;
      const lauf=(ph%1);
      const wx=fx+Math.cos(id+i)*10*lauf, wy=fy-4*lauf*(1-lauf)*4;
      ctx.globalAlpha=0.5*(1-lauf);
      ctx.beginPath(); ctx.arc(wx,wy,1.6,0,6.2832); ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function zeichneBreaking(art){
    if(!TEILNEHMER.length)return;
    breakingKulisseNachRunde();
    const cx=W/2, cy=H*0.54, rOut=Math.min(W*0.46,H*0.44), rIn=rOut*0.14, KY=0.82;
    // `paar` wird hier vorgezogen (frueher erst kurz vor Rang 1 berechnet), weil B3
    // (Herzschlag statt Beat, s.u.) den Ertragenden schon fuer den Kern-Puls braucht, der
    // VOR Rang 1 gezeichnet wird -- dieselbe reine, seiteneffektfreie Funktion, nur einmal
    // statt zweimal aufgerufen.
    const paar=cypherPaar();
    // B3 (Herzschlag statt Beat, Broadcast-Optik-Recherche 27.09., Klasse A): der feste
    // 100-BPM-Takt (BREAKING_BPM, ein Breakdance-Ueberbleibsel, s. CLAUDE.md) wird fuer den
    // GAUNTLET durch den Herzschlag DES ERTRAGENDEN ersetzt -- 70 BPM bei vollen HP, 150 BPM
    // kurz vor 0 (gauntletHerzschlagBpm(), dieselbe Formel wie in stepGauntletHp() fuer den
    // Ton). Ausserhalb des Gauntlets (falls je ein anderes Cypher-Chassis existiert) bleibt
    // BREAKING_BPM unveraendert bestehen. Reine Anzeige: liest nur bereits enthuellten HP-
    // Stand (gauntletHpJetzt(), reveal-gegatet), schreibt nichts.
    const bpmJetzt=(art.gauntlet&&paar&&paar.ertraeger)?gauntletHerzschlagBpm(paar.ertraeger):BREAKING_BPM;
    // BRUCHGEFAHR (B3): unter 30% HP zieht sich die Vignette zusammen, das Publikum wird im
    // Ton leiser (Stille vor dem Bruch) und die Schrift auf der Tafel des Ertragenden wird
    // rot -- die Uebersetzung von "wird er aufgeben?" in ein Koerpersignal.
    const bruchgefahr=!!(art.gauntlet&&paar&&paar.ertraeger
      &&Math.max(0,gauntletHpJetzt(paar.ertraeger))/(paar.ertraeger.hpMax||GAUNTLET_HP_MAX)<0.3);

    // A. Grundflaeche: vollflaechiger radialer Verlauf, 1:1 aus breaking.tsx's brkBg-Gradient
    // (Canvas createRadialGradient statt SVG radialGradient) -- UEBER bodenBuehne()s eigenem
    // Verlauf (schon dunkel-violett, :11625ff): radikalisiert die vorhandene Buehnenfarbe,
    // statt eine neue gegen eine neutrale Flaeche durchzusetzen (Recherche Abschnitt 3.1).
    const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,rOut*1.5);
    bg.addColorStop(0,"hsl(275 55% 22%)");
    bg.addColorStop(0.55,"hsl(278 50% 13%)");
    bg.addColorStop(1,"hsl(280 45% 7%)");
    // KULISSE (Kulissen-Integration 07.11.): liegt der Kerker der PixelLab-Szene darunter, kommt der
    // violette Verlauf nur durchscheinend darueber -- die Folter-Stimmung bleibt, der Ort wird sichtbar.
    // Batch 12 (08.11., Kulissen-Audit Rang 6): 45 % -> 20 %. Bei 45 % lag ein Schleier ueber der
    // Szene, Fackeln und Publikum waren nur Schemen; das Licht (Fackelglut, Lichtinsel auf dem Rund)
    // steckt jetzt in der Kulisse selbst (scripts/baue-kulisse-buehnen.py, breaking_licht()).
    if(kulisseSichtbar())ctx.globalAlpha=0.2;
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1;

    // B. Vier Druck-Ringe, exakt breaking.tsx:62-67s vier Zonen und Radien.
    const zonen=[[1.0,"GEBROCHEN"],[0.72,"SCHMERZGRENZE"],[0.46,"STONE FACE"],[0.22,"MIND FORTRESS"]];
    for(const [f,label] of zonen){
      const rr=rIn+(rOut-rIn)*f;
      ctx.setLineDash([4,8]); ctx.strokeStyle="rgba(214,150,255,.16)"; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.ellipse(cx,cy,rr,rr*KY,0,0,6.2832); ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign="center"; ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="rgba(214,170,255,.5)";
      ctx.fillText(label,cx,cy-rr*KY-3);
    }

    // Boden-Risse -- neun deterministische Zickzack-Pfade vom Kern nach aussen (fester
    // Index statt Math.random(), dieselbe Idee wie breaking.tsx:111-121), damit die Buehne
    // bei jedem Redraw identisch aussieht.
    ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=1.4;
    for(let i=0;i<9;i++){
      const a=(i/9)*Math.PI*2+0.4;
      const r1=rIn+6, r2=rOut*(0.6+((i*37)%40)/100);
      const mx=cx+Math.cos(a)*(r1+r2)*0.5+(((i*53)%20)-10);
      const my=cy+Math.sin(a)*(r1+r2)*0.5*KY;
      ctx.beginPath();
      ctx.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1*KY);
      ctx.quadraticCurveTo(mx,my,cx+Math.cos(a)*r2,cy+Math.sin(a)*r2*KY);
      ctx.stroke();
    }

    // Survivor-Kern (Zentrum) -- pulsierend ueber buehneT (bereits vorhandene Motor-Zeit,
    // kein neuer Zustand, dieselbe Idee wie zeichneHeben()s buehneAkt-getriebene Animation).
    // AUF EINE 4-SCHLAG-PHRASE GERASTERT (Ziel 4, Plan 7.4), seit B3 (27.09.) im Gauntlet
    // nach `bpmJetzt` statt der festen BREAKING_BPM -- derselbe Takt, den die Druckachse
    // (`takt` unten) und der Geraet-Schwung des Peinigers referenzieren.
    const PULS_PERIODE=60/bpmJetzt*4;
    const puls=0.5+0.5*Math.sin(buehneT*2*Math.PI/PULS_PERIODE);
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,rIn*2.4);
    glow.addColorStop(0,"rgba(214,150,255,"+(0.5*puls).toFixed(3)+")");
    glow.addColorStop(1,"rgba(214,150,255,0)");
    ctx.fillStyle=glow;
    ctx.beginPath(); ctx.ellipse(cx,cy,rIn*2.4,rIn*2.4*KY,0,0,6.2832); ctx.fill();
    ctx.setLineDash([6,5]); ctx.lineWidth=1.6; ctx.strokeStyle="#f2d75a";
    ctx.globalAlpha=0.5+0.5*puls;
    ctx.beginPath(); ctx.ellipse(cx,cy,rIn,rIn*KY,0,0,6.2832); ctx.stroke();
    ctx.globalAlpha=1; ctx.setLineDash([]);
    ctx.font="900 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a"; ctx.textAlign="center";
    ctx.fillText("SURVIVOR · UNBROKEN",cx,cy-rIn*KY-8);

    // Feld-Wasserzeichen, wie breaking.tsx:142-146.
    ctx.textAlign="left"; ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle="rgba(214,170,255,.55)"; ctx.fillText("BREAKING",16,24);

    // FLECKEN UM DEN FOLTERPLATZ (13.09.). Sieben deterministisch aus dem Index berechnete,
    // sehr dunkle Rotflecken rund um die Mitte -- derselbe Determinismus-Grundsatz wie bei den
    // Boden-Rissen oben (fester Index statt Math.random(), kein Geflacker). Das ist der
    // billigste mögliche Hinweis darauf, WAS hier in der Mitte passiert, und er kostet sieben
    // Ellipsen.
    ctx.fillStyle="rgba(96,10,16,.30)";
    for(let i=0;i<7;i++){
      const a=i*2.39996, rr=rIn*1.2+((i*61)%40)/40*rIn*2.2;
      ctx.beginPath();
      ctx.ellipse(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*KY,5+((i*29)%7),3+((i*17)%4),a,0,6.2832);
      ctx.fill();
    }

    // DER PFAHL IN DER MITTE (Nur-PixelLab-Audit 17.11., 0 Gen.): der bezahlte PixelLab-Bindepfahl
    // `breaking_pfahl` steht auf dem Folterplatz, der Fuss auf derselben Bodenlinie wie die Fuesse
    // eines Duellanten in der Mitte (o.y+19). Er wird VOR beiden Raengen gezeichnet: tritt der
    // Ertragende in die Mitte, steht er vor dem Pfahl, statt von ihm verdeckt zu werden. Reine
    // Kulisse, kein Zustand. Fehlt das Bild, bleibt die Mitte wie bisher leer.
    if(aDa("breaking_pfahl")){
      ctx.save(); ctx.imageSmoothingEnabled=false;
      ctx.drawImage(aBild.breaking_pfahl,Math.round(cx-14),Math.round(cy+21-64),28,64);
      ctx.restore();
    }

    // ================== C. ZWEI RÄNGE STATT ZWÖLF GLEICHER (13.09.) ==================
    // Chris' Befund an der alten Fassung, woertlich: „so ist das weird wenn alle im kreis
    // stehen in der mitte kurz rein ploppen und dann punkte raus kommen. Du verstehst was ich
    // meine? speed schach takeshi spurt usw sind wirklich gut und unique und man erkennt sie
    // sofort - hier wird es schwer bei breaking es hervorzuheben."
    //
    // Der Befund ist richtig, und er lag NICHT an der Mechanik: stepCypher() markiert laengst
    // genau einen Aktiven. Er lag daran, dass dieser eine im Bild nichts hatte, was ihn von den
    // elf anderen unterschied ausser einem etwas kleineren Radius -- und dass ihm niemand
    // GEGENUEBERSTAND. Zwoelf gleich grosse, gleich helle, gleich beschriftete Figuren sind
    // zwoelf Unbeteiligte; ein Zweikampf braucht zwei Beteiligte und zehn Zuschauer.
    //
    // Diese Fassung zeichnet deshalb in zwei Raengen:
    //   RANG 1 (zehn): klein (0,72), unbeschriftet, am aeusseren Ring, anschliessend von einer
    //           Vignette zusaetzlich abgedunkelt -- Publikum, kein Mitspieler.
    //   RANG 2 (zwei): das Paar aus cypherPaar(), in voller Groesse und Helligkeit, NACH der
    //           Vignette gezeichnet (also unabgedunkelt), mit Namensschild, Rolle, Haltung,
    //           Folterwerkzeug und einer Druckachse zwischen beiden.
    // Die Vignette ist bewusst das Mittel der Wahl statt globalAlpha auf den Sprites:
    // zeichneSprite() setzt fuer Effekt-/Partikelfiguren (EFFEKT_ARTEN) intern selbst
    // globalAlpha und stellt es auf 1 zurueck -- ein von aussen gesetztes Alpha ueberlebt das
    // nicht zuverlaessig. Eine Flaeche darueber schon.
    // (`paar` steht bereits oben, vor dem Survivor-Kern-Puls, s. B3-Kommentar dort.)
    const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
    // Fuehrer = Survivor: kleinster Radius, also die hoechste Summe -- derselbe Rang-1-
    // Begriff wie breaking.tsx:158 (t.rank===1).
    let fuehrer=TEILNEHMER[0];
    for(const u of TEILNEHMER)if(u.summe>fuehrer.summe)fuehrer=u;
    const grad=Math.PI/180;
    const hemis=[[0,100*grad,260*grad],[1,-80*grad,80*grad]];
    // POSITIONEN einmal fuer alle zwoelf bestimmen, damit beide Raenge und die Druckachse
    // dieselben Koordinaten benutzen statt sie zweimal auszurechnen.
    // POSITION AUS stepCypher() (Ziel 4, Plan 7.1): u.vizA/u.vizR statt Score-Radius und
    // Index-Permutation -- der Radius ist Choreografie (rOut im Ring, ~0 in der Mitte), nicht
    // mehr der Score. Fallback nur fuer den allerersten Redraw VOR dem ersten
    // stepBuehne()-Aufruf (reset() zeichnet einmal vor dem ersten step).
    const orte=new Map();
    for(const [side,startA,endA] of hemis){
      const g=TEILNEHMER.filter(u=>u.side===side);
      const n=Math.max(1,g.length);
      g.forEach((u,i)=>{
        const perm=(i*13)%n;
        const frac=n>1?perm/(n-1):0.5;
        const a=u.vizA!=null?u.vizA:startA+(endA-startA)*frac;
        const radius=u.vizR!=null?u.vizR:rOut-(u.summe/maxSumme)*(rOut-rIn);
        orte.set(u,{a,radius,x:cx+Math.cos(a)*radius,y:cy+Math.sin(a)*radius*KY});
      });
    }
    const farbeVon=(u)=>u.side===0?css("--home"):css("--away");

    // ---------- RANG 1: die zehn Zuschauer am Ring ----------
    // TEAM-FEIER (Konzept team-publikum-feiermomente 3.2): die Zuschauer der Seite, deren
    // Gegner gerade gebrochen ist, huepfen (teamFeierHaltung().dy, in Bildschirm-Pixeln vor der
    // 0,72-Skalierung); die Gegenseite sackt kurz ein (h.sackt steckt schon in h.dy). Ohne
    // laufende Feier ist h.dy===0 und h.pose===false -- dann wird Zeichen fuer Zeichen derselbe
    // Aufruf mit demselben echten `u` gemacht wie vorher. Die Pose geht nur ueber den
    // Stellvertreter (teamFeierSpriteArg), nie ueber ein Feld an `u`. Die hier huepfenden
    // Figuren bleiben bewusst UNTER der Vignette (der Ring tritt zurueck, die Mitte bleibt vorn).
    teamFeierFarbenLesen();
    for(const u of TEILNEHMER){
      if(istDuellant(u,paar))continue;
      const o=orte.get(u); if(!o)continue;
      const fussY=o.y+19;
      const h=teamFeierHaltung(u);
      ctx.fillStyle=farbeVon(u); ctx.globalAlpha=0.16;
      ctx.beginPath(); ctx.ellipse(o.x,fussY,11,4,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=1;
      ctx.save();
      ctx.translate(o.x,fussY+h.dy); ctx.scale(0.72,0.72); ctx.translate(-o.x,-fussY);
      zeichneSprite(ctx,(h.pose&&TEAM_FEIER_JUBEL_BILD!=null)?teamFeierSpriteArg(u,h,true):u,o.x,o.y);
      ctx.restore();
      // Die Krone gehoert dem Punktbesten, auch wenn der gerade nur zusieht. Ohne diesen Zweig
      // verschwaende sie in jedem Frame, in dem der Fuehrende nicht zufaellig im Paar steht --
      // und das ist der Normalfall (zwei von zwoelf).
      if(u===fuehrer){
        ctx.font="13px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
        ctx.fillText("👑",o.x,o.y-28+h.dy);
      }
    }

    // ---------- DIE VIGNETTE: der Ring tritt zurueck, die Mitte tritt vor ----------
    // Ein einziger radialer Verlauf ueber die ganze Flaeche, in der Mitte durchsichtig, zum
    // Rand hin fast schwarz. Er dunkelt die zehn Zuschauer UND alles andere am Rand ab; die
    // beiden Duellanten werden danach gezeichnet und bleiben deshalb voll hell. Das ist der
    // gesamte "Fokus"-Mechanismus dieser Buehne -- ein Fill, kein Zustand.
    //
    // BRUCHGEFAHR (B3, Broadcast-Optik-Recherche 27.09.): unter 30% HP zieht sich die
    // Vignette sichtbar zusammen und faerbt sich rot -- die Uebersetzung von "wird er
    // aufgeben?" in ein Koerpersignal, im selben Herzschlag-Takt wie der Survivor-Kern
    // (`puls`, s.o.).
    const vigInnenSkala=bruchgefahr?(0.30-0.09*(0.5+0.5*puls)):0.30;
    const vig=ctx.createRadialGradient(cx,cy,rOut*vigInnenSkala,cx,cy,rOut*1.25);
    if(bruchgefahr){
      vig.addColorStop(0,"rgba(60,4,4,0)");
      vig.addColorStop(0.55,"rgba(56,4,6,.52)");
      vig.addColorStop(1,"rgba(20,2,4,.86)");
    } else {
      vig.addColorStop(0,"rgba(6,3,10,0)");
      vig.addColorStop(0.55,"rgba(6,3,10,.42)");
      vig.addColorStop(1,"rgba(6,3,10,.78)");
    }
    ctx.fillStyle=vig; ctx.fillRect(0,0,W,H);
    if(bruchgefahr){
      ctx.font="900 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
      ctx.globalAlpha=0.55+0.45*puls; ctx.fillStyle="#ff3b3b";
      ctx.fillText("BRUCHGEFAHR",cx,H*0.78);
      ctx.globalAlpha=1;
    }

    // ---------- DIE FOLTERBANK: zehn Geraete, eskalierend ----------
    // Chris: „dass da so ein tisch ist mit 10 folterinstrumenten und die charaktere nutzen die
    // dann sogar und gehen zum tisch nehmen sie auf step by step und sie werden immer
    // schlimmer". Der Tisch steht im VORDERGRUND (nach der Vignette gezeichnet, also nicht
    // abgedunkelt) am unteren Rand -- dort, wo bei dieser Buehne ohnehin nichts steht.
    // Stufe = Durchgang des gerade Ertragenden (s. folterStufe oben). Die Leiter ist immer
    // vollstaendig zu sehen: was schon dran war, ist ausgegraut; was noch kommt, steht dunkel
    // bereit. Genau das macht „es wird immer schlimmer" ueberhaupt sichtbar.
    //
    // B4.1 (Broadcast-Optik-Recherche 27.09., Klasse A): `gauntletZugImBout()` statt
    // `paar.ertraeger.aktuell` -- die Stufe gehoert zum LAUFENDEN KAMPF, s. Kommentar dort.
    // Bei art.rundenN=8 erreicht ein Kampf, der laenger als acht eigene Zuege dauert, damit
    // wieder den Hammer (statt schon beim ersten Anschlag des naechsten Kampfes dort zu
    // kleben) -- exakt dieselbe Skalierung wie zuvor, nur pro Kampf statt pro Karriere.
    // B1/B5 (Fable 30.09., Paket 3): die ANZEIGE liest jetzt dieselbe Stufe, die der Zug
    // tatsaechlich BENUTZT hat (`r.stufe`, von baueGauntlet() je Runde mitgefuehrt, s.
    // Kommentar dort) -- vorher rechnete die Anzeige `folterStufe(gauntletZugImBout(...))`
    // unabhaengig neu und haette eine B5-Provokation (die das Geraet einen Zug frueher
    // wechseln laesst) nicht gezeigt. Vor der allerersten Enthuellung (noch keine Runde
    // gezogen) faellt die Anzeige auf die alte Herleitung zurueck, exakt wie zuvor.
    const ertragerZugFolter=paar&&paar.ertraeger?gauntletZugJetzt(paar.ertraeger):null;
    const stufe=ertragerZugFolter&&ertragerZugFolter.stufe!=null?ertragerZugFolter.stufe
      :(paar&&paar.ertraeger?folterStufe(gauntletZugImBout(paar.ertraeger,paar.ertraeger.aktuell),art.rundenN):0);
    const geraet=FOLTER_GERAETE[stufe];
    const folterFarbe=FOLTER_FAMILIE_FARBE[geraet.familie]||"#f2d75a";
    const geraetProvoziert=!!(ertragerZugFolter&&ertragerZugFolter.provoziert);
    const tischB=Math.min(W*0.84,920), tischX=cx-tischB/2, tischY=H-24;
    const fachB=tischB/FOLTER_GERAETE.length;
    ctx.fillStyle="#2c2129"; ctx.fillRect(tischX,tischY,tischB,9);
    ctx.fillStyle="#4a3a45"; ctx.fillRect(tischX,tischY,tischB,2);
    ctx.fillStyle="#1a1319";
    ctx.fillRect(tischX+10,tischY+9,8,10); ctx.fillRect(tischX+tischB-18,tischY+9,8,10);
    for(let i=0;i<FOLTER_GERAETE.length;i++){
      const fx=tischX+fachB*(i+0.5), fy=tischY-11;
      if(i===stufe){
        // In Benutzung: leerer Platz, golden markiert -- das Geraet ist gerade in der Faust
        // des Peinigers (unten gezeichnet), nicht auf dem Tisch.
        ctx.setLineDash([3,3]); ctx.strokeStyle="rgba(242,215,90,.9)"; ctx.lineWidth=1.3;
        ctx.strokeRect(fx-fachB*0.36,fy-12,fachB*0.72,24); ctx.setLineDash([]);
        // B4.2: die aktive Stufe traegt ihre Qual-Zahl GROSS (Doku B4.2), im Tisch selbst
        // (goldene Schrift auf dem dunklen Holz), statt sie mit den uebrigen neun kleinen
        // Zahlen zu verwechseln.
        ctx.font="800 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText(qualAnzeige(QUAL_ZAHLEN[i]),fx,tischY+4.5);
        continue;
      }
      // PIXELLAB-GERAET (07.12.): liegt das Bild vor, ersetzt es die Strichfassung auf dem Tisch (benutzt = blass), in Kette 2 die haertere Fassung.
      ctx.save(); ctx.globalAlpha=i<stufe?0.3:0.92;
      const geraetAlsBild=folterGeraetBildZeichnen(ctx,i,gauntletAnzeigeRunde>=1,fx,fy-3,24);
      ctx.restore();
      if(!geraetAlsBild){
      ctx.save();
      // Schon benutzt: ausgegraut und schwach. Kommt noch: fast voll sichtbar -- WEIL der Blick
      // nach rechts auf das gehen soll, was noch bevorsteht.
      // PERFORMANCE (Review 16.11.): das Ausgrauen lief als `ctx.filter="grayscale(1)"` je Bild und
      // Geraet (Breaking 13,9 -> 48 Bilder/s ohne Filter, Software-Rendering). Jetzt wird jedes
      // benutzte Geraet EINMAL entsaettigt vorgerendert (folterGeraetGrau) und je Bild nur noch als
      // Bild gezeichnet. Gleiche Alpha-Staffel, gleiche Lage, gleiches Aussehen.
      ctx.translate(fx-fachB*0.32,fy); ctx.scale(0.95,0.95);
      if(i<stufe){
        const gg=folterGeraetGrau(i);
        ctx.drawImage(gg.cv,-gg.ox,-gg.oy,gg.cv.width/gg.s,gg.cv.height/gg.s);
      } else {
        ctx.globalAlpha=0.82;
        FOLTER_GERAETE[i].zeichne(ctx);
      }
      ctx.restore();
      }
      // B4.2 (Broadcast-Optik-Recherche 27.09., Klasse A): QUAL-ZAHL je Geraet, klein, im
      // Tischbrett selbst -- "die Leiter wird damit zur Zahl, die man vorher sieht" (Doku).
      // Ausdruecklich KEINE Schadenszahl/kein "+X%" (Doku-Wortlaut), rein die aufsteigende
      // Reihe aus QUAL_ZAHLEN, in derselben Grau-/Hell-Staffelung wie das Geraet daneben.
      ctx.save();
      ctx.globalAlpha=i<stufe?0.22:0.55;
      ctx.font="600 6px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(qualAnzeige(QUAL_ZAHLEN[i]),fx,tischY+4.5);
      ctx.restore();
    }
    ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    // B1 (Paket 3): der Geraetename traegt jetzt die FAMILIENFARBE statt des einheitlichen
    // Golds (ZERMUERBUNG blau, HIEB orange, WUCHT rot, s. FOLTER_FAMILIE_FARBE oben) -- "man
    // soll sehen, welcher Kanal hier gerade geprueft wird", ohne eine Zahl lesen zu muessen.
    ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=folterFarbe;
    ctx.fillText(geraet.name+"  ·  STUFE "+(stufe+1)+"/"+FOLTER_GERAETE.length+"  ·  QUAL "+qualAnzeige(QUAL_ZAHLEN[stufe]),cx,tischY-30);
    ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(214,170,255,.6)";
    ctx.textAlign="left"; ctx.fillText("FOLTERBANK",tischX,tischY-30);
    // B5 (Paket 3): "gib mir die Saege" -- sichtbarer Hinweis, dass der Ertragende selbst zu
    // diesem haerteren Geraet provoziert hat (hohes WAGNIS), statt dass die Leiter von allein
    // dorthin gelangt waere.
    if(geraetProvoziert){
      ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#ff9a4a";
      ctx.textAlign="right"; ctx.fillText("PROVOZIERT",tischX+tischB,tischY-30);
    }

    // ---------- RANG 2: die beiden, um die es gerade geht ----------
    const ertraeger=paar?paar.ertraeger:null, peiniger=paar?paar.peiniger:null;

    // DRUCKACHSE: drei Winkel, die vom Peiniger auf den Ertragenden zeigen, im Takt
    // pulsierend. Sie beantwortet die Frage, die das alte Bild offen liess -- WER setzt hier
    // gerade WEM zu.
    if(ertraeger&&peiniger&&ertraeger.vizPhase!=="ring"){
      const a=orte.get(peiniger), b=orte.get(ertraeger);
      if(a&&b){
        const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy)||1;
        const ux=dx/len, uy=dy/len, nx=-uy, ny=ux;
        const takt=0.45+0.55*Math.abs(Math.sin(buehneT*Math.PI*bpmJetzt/60));
        ctx.strokeStyle="#ff5a4a"; ctx.lineWidth=1.6; ctx.lineCap="round";
        ctx.globalAlpha=0.30*takt;
        ctx.beginPath(); ctx.moveTo(a.x+ux*22,a.y+uy*22); ctx.lineTo(b.x-ux*20,b.y-uy*20); ctx.stroke();
        ctx.globalAlpha=0.75*takt;
        for(let k=0;k<3;k++){
          const t=0.42+k*0.16, px=a.x+dx*t, py=a.y+dy*t;
          ctx.beginPath();
          ctx.moveTo(px-ux*5+nx*5,py-uy*5+ny*5);
          ctx.lineTo(px+ux*4,py+uy*4);
          ctx.lineTo(px-ux*5-nx*5,py-uy*5-ny*5);
          ctx.stroke();
        }
        ctx.globalAlpha=1; ctx.lineCap="butt";
      }
    }

    // Ein Duellant, vollstaendig gezeichnet: Schatten, Haltung, Sprite, Ausgangsring,
    // Namensschild. `rolle` ist "ertraegt" oder "peinigt" -- die einzige Unterscheidung, aus
    // der alles Weitere folgt.
    const zeichneDuellant=(u,rolle)=>{
      const o=orte.get(u); if(!o)return;
      const x=o.x, y=o.y, radius=o.radius;
      const fussY=y+19; // derselbe Bodenpunkt, an dem der Schatten schon immer sass
      const c=farbeVon(u);
      const phase=u.vizPhase||"ring";
      // Schatten-Streckung (Plan 7.2): je naeher am Zentrum, desto mehr Bewegungs-"Zug".
      const naeheZumKern=phase==="ring"?0:Math.max(0,1-radius/rOut);
      const streckX=16*(1+naeheZumKern*0.7), streckY=6*(1-naeheZumKern*0.3);
      ctx.save();
      ctx.translate(x,fussY);
      ctx.fillStyle=c; ctx.globalAlpha=0.24;
      ctx.beginPath(); ctx.ellipse(0,0,streckX,streckY,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=1;
      ctx.restore();

      // Standlicht: ein Kegel unter dem Duellanten, damit die zwei auch dann aus dem Feld
      // herausstechen, wenn gerade niemand in der Mitte steht. Der Ertragende bekommt das
      // hellere -- er steht im Scheinwerfer, das ist die ganze Idee des SURVIVOR-Kerns.
      const hell=rolle==="ertraegt";
      const lichtG=ctx.createRadialGradient(x,y+4,0,x,y+4,hell?46:34);
      lichtG.addColorStop(0,hell?"rgba(255,232,150,.34)":"rgba(255,90,74,.18)");
      lichtG.addColorStop(0.6,hell?"rgba(242,215,90,.14)":"rgba(255,90,74,.07)");
      lichtG.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=lichtG;
      ctx.beginPath(); ctx.ellipse(x,y+4,hell?46:34,hell?34:22,0,0,6.2832); ctx.fill();

      // D. HALTUNGEN. Ausschliesslich Canvas-Transformationen um den Bodenpunkt (fussY),
      // keine neuen Sprite-Blaetter, keine Aenderung an zeichneSprite()/u.down/u.lunge.
      //
      // 13.09.: die vier Breakdance-Posen (Toprock/Footwork/Windmill/Freeze) sind ERSETZT.
      // Die alte vizMove===2-Pose liess die Figur mit ctx.rotate(buehneT*9+u.id) um den
      // Fusspunkt KREISEN -- ein Windmill, und damit die eine Zeile, die das ganze Bild
      // „wie breakdance" aussehen liess. Ersetzt durch vier Reaktionen auf Schmerz.
      ctx.save();
      if(rolle==="ertraegt"){
        if(phase==="throwdown"){
          if(u.vizMove===0){
            // Standhalten: aufrecht, aber im Zittern -- hochfrequent, winzige Amplitude.
            ctx.translate(Math.sin(buehneT*46+u.id)*1.3,0);
          } else if(u.vizMove===1){
            // Zusammenkruemmen: in sich zusammensacken, um den Bodenpunkt gestaucht.
            ctx.translate(x,fussY); ctx.scale(1.04,0.80); ctx.translate(-x,-fussY);
          } else if(u.vizMove===2){
            // Aufbaeumen: der Oberkoerper reisst nach hinten, die Fuesse bleiben stehen --
            // eine begrenzte Kippung um den Fusspunkt, KEINE volle Rotation.
            ctx.translate(x,fussY);
            ctx.rotate(-0.34*Math.abs(Math.sin(buehneT*10+u.id)));
            ctx.translate(-x,-fussY);
            zeichneBodenstaub(x,fussY,u.id);
          } else {
            // Steingesicht: vollkommen reglos. Absichtlich KEINE Transformation -- in einem
            // Bild, in dem alles andere wackelt, ist Stillstand die auffaelligste Haltung.
          }
        } else if(phase==="freeze"){
          // Ausgang „haelt stand": aufgerichtet, Kinn hoch.
          ctx.translate(x,fussY); ctx.rotate(-0.10); ctx.translate(-x,-fussY);
        } else if(phase==="rueckzug"){
          // Ausgang „bricht ein": sackt weg und taumelt aus der Mitte.
          ctx.translate(x,fussY); ctx.scale(1,0.78); ctx.rotate(0.26); ctx.translate(-x,-fussY);
          ctx.translate(Math.sin(u.vizPhaseT*40+u.id)*2.5,0);
        }
      } else {
        // Der Peiniger lehnt sich in den Schlag hinein, waehrend sein Gegenueber aushaelt.
        const zusetzen=ertraeger&&ertraeger.vizPhase==="throwdown";
        const neig=(u.side===0?1:-1)*(zusetzen?0.16:0.06);
        ctx.translate(x,fussY); ctx.rotate(neig); ctx.translate(-x,-fussY);
      }
      zeichneSprite(ctx,u,x,y);
      ctx.restore();

      // DAS GERAET IN DER FAUST (nur der Peiniger). Dieselbe zeichne()-Funktion wie auf dem
      // Tisch, nur in ein anderes Frame gestellt: Ursprung = Hand, +x zeigt zum Gegenueber
      // (Spiegelung ueber das Vorzeichen der x-Skalierung), Drehung = Ausholen im Takt.
      if(rolle==="peinigt"){
        const dir=u.side===0?1:-1;
        const zusetzen=ertraeger&&ertraeger.vizPhase==="throwdown";
        const schwung=zusetzen
          ? -0.95+1.75*Math.abs(Math.sin(buehneT*Math.PI*bpmJetzt/60))
          : -0.60;
        ctx.save();
        ctx.translate(x+dir*11,y+2);
        ctx.scale(dir*1.05,1.05);
        ctx.rotate(schwung);
        geraet.zeichne(ctx);
        ctx.restore();
      }

      // Erfolg/Fehlschlag-Ringe, aus u.vizPhase (stepCypher) gelesen -- exakt, weil vizPhase
      // die Zustandsmaschine ist, die diese Ausgaenge ueberhaupt erst erzeugt
      // (u.runden[u.aktuell].ereignis gegen art.erfolgWort/art.failWort, s. dort).
      if(phase==="freeze"){
        // N-Fix (PR 0.4 #3): Divisor an FREEZE_T (0,15s, s. stepCypher) angeglichen.
        const p=Math.max(0,1-u.vizPhaseT/FREEZE_T);
        ctx.globalAlpha=0.75*p; ctx.strokeStyle="#f2d75a"; ctx.lineWidth=3;
        ctx.beginPath(); ctx.arc(x,y,8+14*p,0,6.2832); ctx.stroke();
        ctx.globalAlpha=1;
      } else if(phase==="rueckzug"){
        // Riss-Flash an der Mitte gebunden (Plan 7.2) -- (x,y) IST bereits die Mitte, weil
        // radius hier noch nahe 0 liegt. N-Fix (PR 0.4 #3): Divisor an RUECKZUG_T angeglichen.
        const p=Math.max(0,1-u.vizPhaseT/RUECKZUG_T);
        ctx.globalAlpha=0.85*p; ctx.strokeStyle="#ff3b3b"; ctx.lineWidth=2; ctx.lineCap="round";
        ctx.beginPath();
        const segs=4;
        for(let s=0;s<=segs;s++){
          const py=y-14+28*(s/segs);
          const zick=Math.sin(u.id*4.1+s*2.3)*7;
          if(s===0)ctx.moveTo(x+zick,py); else ctx.lineTo(x+zick,py);
        }
        ctx.stroke(); ctx.globalAlpha=1; ctx.lineCap="butt";
      }

      // BESCHRIFTUNG BEWUSST KNAPP: Rolle und Name, mehr nicht. Punktzahl und Durchgang stehen
      // schon auf der Seitentafel (unten) -- eine dritte Zeile unter dem Sprite hatte im ersten
      // Anlauf nur dafuer gesorgt, dass sich die Schilder der beiden Duellanten ueberlappten.
      ctx.textAlign="center"; ctx.textBaseline="middle";
      const schrift=(txt,dy,farbe,groesse,fett)=>{
        ctx.font=(fett?"700 ":"400 ")+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=3.5; ctx.strokeStyle="rgba(8,10,14,.92)"; ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy); ctx.fillStyle=farbe; ctx.fillText(txt,x,y+dy);
      };
      schrift(rolle==="ertraegt"?"ERTRÄGT":"PEINIGT",36,rolle==="ertraegt"?"#f2d75a":"#ff7a66",9,true);
      schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,48,c,10,true);

      // E. Survivor-Krone (aus derselben Vorlage wie breaking.tsx:177-181): der aktuelle
      // Rang-1-Teilnehmer bekommt dasselbe 👑-Textzeichen ueber dem Sprite, kein neues Asset.
      // Unveraendert score-basiert (u.summe), unabhaengig von der Ringposition.
      if(u===fuehrer){ ctx.font="14px sans-serif"; ctx.fillText("👑",x,y-34); }
      ctx.textBaseline="alphabetic";
    };
    // Der Peiniger zuerst, der Ertragende darueber -- wer ausgehalten wird, steht im Bild vorn.
    if(peiniger)zeichneDuellant(peiniger,"peinigt");
    if(ertraeger)zeichneDuellant(ertraeger,"ertraegt");

    // ---------- DIE ZWEI SEITENTAFELN ----------
    // Die grossen leeren Raender links und rechts des Rings (der Ring ist hoehenbegrenzt,
    // rOut=min(W*0,46;H*0,44), bei Breitbild bleibt also links und rechts viel Platz) tragen
    // jetzt die eine Information, die das Bild bisher gar nicht hatte: WER gegen WEN, mit
    // welcher Rolle. Das ist das Gegenstueck zu Speed-Schachs Brett oder Spurts Bahnen -- das
    // Element, an dem man die Disziplin auf einen Blick erkennt.
    const tafel=(u,rolle,links)=>{
      if(!u)return;
      // GAUNTLET (22.09.) braucht eine vierte Zeile (HP-Balken UND Punkte/Kampf-Nummer
      // getrennt, s.u.) -- die Tafel waechst dafuer um 12px, statt die drei bestehenden
      // Zeilen zu stauchen. NOCH EINMAL UM 12PX (Q1, Konzeptrunde K4 14.10., s.u.) fuer die
      // ANGRIFF/HALT-Zeile.
      const bw=Math.min(190,W*0.20), bh=art.gauntlet?98:64;
      const bx=links?12+SEITEN_RAND_L:W-12-SEITEN_RAND_R-bw, by=cy-bh/2-18;
      ctx.fillStyle="rgba(10,6,14,.78)"; ctx.fillRect(bx,by,bw,bh);
      ctx.fillStyle=farbeVon(u); ctx.fillRect(bx,by,3,bh);
      ctx.strokeStyle=rolle==="ertraegt"?"rgba(242,215,90,.55)":"rgba(255,90,74,.5)";
      ctx.lineWidth=1; ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
      ctx.textAlign="left"; ctx.textBaseline="alphabetic";
      ctx.font="800 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=rolle==="ertraegt"?"#f2d75a":"#ff7a66";
      // Dasselbe Wort wie am Sprite-Schild (s. schrift(...) oben): Seitentafel und Figur
      // beschriften dieselbe Rolle im selben Bild, also duerfen sie nicht zweierlei sagen.
      ctx.fillText(rolle==="ertraegt"?"ERTRÄGT":"PEINIGT",bx+12,by+17);
      ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#eef3fa";
      ctx.fillText(u.n.length>16?u.n.slice(0,15)+"…":u.n,bx+12,by+35);
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#9aa4b4";
      if(art.gauntlet){
        // GAUNTLET (22.09.): "Durchgang X/rundenN" ergibt hier keinen Sinn mehr -- ein
        // Ueberlebender sammelt ueber mehrere Duelle hinweg beliebig viele eigene Zuege (s.
        // BUEHNE_ART.breaking.gauntlet-Kommentar). Die Seitentafel zeigt stattdessen den
        // HP-Stand, wie er GERADE enthuellt ist (gauntletHpJetzt(), nicht der Endstand
        // u.hp), plus die laufende Kampf-Nummer -- exakt die "Kette nachvollziehbar"-
        // Vorgabe der Praesentation.
        // B2 (Broadcast-Optik-Recherche 27.09.): die ASCII-Bloecke sind durch die zwei
        // gespiegelten HP-Balken ganz oben ersetzt (zeichneHpBalken() unten in dieser
        // Funktion) -- die Zahl hier bleibt fuer die Barrierefreiheit stehen, nur ohne
        // Blockzeichen (Doku B2: "dann aber ohne Blockzeichen").
        const hpJetzt=Math.max(0,gauntletHpJetzt(u)), hpMax=u.hpMax||GAUNTLET_HP_MAX;
        // BRUCHGEFAHR (B3): die Schrift auf der Tafel DES ERTRAGENDEN wird rot, sobald er
        // unter 30% HP steht (Doku B3) -- derselbe Schwellwert, der oben die Vignette und
        // den Herzschlag treibt.
        ctx.fillStyle=(rolle==="ertraegt"&&bruchgefahr)?"#ff5a4a":"#9aa4b4";
        ctx.fillText("HP "+hpJetzt+"/"+hpMax,bx+12,by+50);
        ctx.fillStyle="#9aa4b4";
        // KEIN SPOILER: `u.bout` ist am Ende von baueGauntlet() schon der FERTIGE Endwert
        // (Review-Fund: die Tafel zeigte "Kampf 9", waehrend der Ticker fuer denselben
        // Moment noch "Kampf 8" meldete) -- der bereits enthuellte Zug (gauntletZugJetzt())
        // traegt die richtige, reveal-gegatete Kampf-Nummer; vor der allerersten eigenen
        // Enthuellung (noch kein Zug gezeigt) ist "Kampf 1" der einzig plausible Anfangswert.
        const zug=gauntletZugJetzt(u);
        ctx.fillText(u.summe+" Pkt  ·  Kampf "+(zug?zug.bout:1),bx+12,by+61);
        // B6 (Broadcast-Optik-Recherche 27.09., Klasse A): STANDZEIT UND ANSCHLAGZAEHLER,
        // nur auf der Tafel des gerade Ertragenden (Doku: "Auf der Tafel des Ertragenden").
        // `gauntletZugImBout()` (s. B4.1-Kommentar oben) zaehlt die eigenen Anschlaege
        // dieses Bouts, `gauntletBoutStartT` ist der Buehnen-Zeitstempel des Bout-Beginns
        // (s. Setzstelle in stepBuehne) -- beide reveal-gegatet, kein Spoiler.
        if(rolle==="ertraegt"){
          const anschlagN=gauntletZugImBout(u,u.aktuell)+1;
          const standSek=Math.max(0,buehneT-(gauntletBoutStartT??buehneT));
          const mm=Math.floor(standSek/60), ss=Math.floor(standSek%60);
          ctx.fillStyle="#9aa4b4";
          ctx.fillText("Anschlag "+anschlagN+" · Standzeit "+mm+":"+String(ss).padStart(2,"0"),bx+12,by+72);
        }
        // Q1 (Konzeptrunde K4, 14.10., docs/design/breaking-phasen-peiniger-konzept-14-10.md
        // Abschnitt 6): Chris' Wunsch, Offensiv-/Defensivstaerke an den Charakteren sichtbar
        // zu machen -- woertlich: "man muss auch sehen koennen welcher Spieler eher offensiv
        // stark ist wie Assassinen und wer defensiv gut einstecken kann". Liest ZWEI BEREITS
        // BESTEHENDE, produktive Kanaele derselben Disziplin-Rezeptur -- keine neue Formel,
        // kein rr(), kein Einfluss auf gauntletRunde()/baueGauntlet()/wert():
        //   ANGRIFF = u.SPITZENMOMENT -- der Kanal, den gauntletSchadenFaktor() (B2, "der
        //     Peiniger wirkt", Fable 30.09.) seit dem Paket-3-Umbau bereits in echten Schaden
        //     uebersetzt.
        //   HALT    = Mittel aus u.TECHNIK/u.NERVEN -- dieselben beiden Kanaele, aus denen
        //     gauntletRunde()s `mixAlt` (Grundlage der Standhalte-Chance `erfolg`) gebildet
        //     wird.
        // Eigenschaft des KAEMPFERS selbst, nicht der laufenden Rolle: beide Zahlen bleiben
        // gleich, ob er gerade peinigt oder ertraegt (ein Kaempfer mit hohem ANGRIFF ist in
        // BEIDEN Rollen ein "Assassine", s. Chris' Wortlaut). Kein Spoiler und deshalb
        // ungegatet, anders als Stufe/HP/Anschlag oben: reine Roster-Attribute aus der
        // laengst produktiven Rezeptur, unabhaengig vom tatsaechlichen Spielausgang dieses
        // Kampfes.
        const angriff=Math.round(u.SPITZENMOMENT), halt=Math.round((u.TECHNIK+u.NERVEN)/2);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillStyle="#ff9a85"; ctx.fillText("ANGRIFF "+angriff,bx+12,by+86);
        ctx.fillStyle="#f2d75a"; ctx.fillText("HALT "+halt,bx+bw/2+6,by+86);
      } else {
        ctx.fillText(u.summe+" Pkt  ·  Durchgang "+(u.aktuell+1)+"/"+art.rundenN,bx+12,by+50);
      }
    };
    if(ertraeger&&peiniger){
      const heim=ertraeger.side===0?ertraeger:peiniger;
      const gast=ertraeger.side===0?peiniger:ertraeger;
      tafel(heim,heim===ertraeger?"ertraegt":"peinigt",true);
      tafel(gast,gast===ertraeger?"ertraegt":"peinigt",false);
    } else if(ertraeger){
      tafel(ertraeger,"ertraegt",ertraeger.side===0);
    }

    // ================== KETTENLEISTE (B1, Broadcast-Optik-Recherche 27.09., Klasse A) ==================
    // Chris' Kernidee vom 22.09., woertlich: "Sieger kaempft dann gegen Spieler 2 [...] HP
    // nimmt er mit" -- und heute sieht man die Kette nirgends, nur das gerade laufende Paar
    // auf den Seitentafeln oben. Am oberen Rand steht jetzt links die Heim-, rechts die
    // Gast-Aufstellung in Kampfreihenfolge (`gauntletReihen`, s. baueGauntlet()), je Kaempfer
    // ein Platz -- dasselbe Kachinuki-Tafelbild wie im echten Kendo.
    //
    // SPOILER-REGEL, GENAU WIE BEI DEN SEITENTAFELN OBEN: ausschliesslich ueber bereits
    // enthuellte Felder gerechnet. `gauntletRausJetzt()` (reveal-gegatet) statt des am Ende
    // von baueGauntlet() bereits FERTIGEN `u.raus`; `letzterGauntletZug` (reveal-gegatet,
    // s. stepBuehne()) statt `u.bout`, das ebenfalls schon der Endwert ist; die lokalen
    // ai/bi-Zaehler aus baueGauntlet() sind ausserhalb der Funktion ohnehin nicht sichtbar.
    // Die SIEGESSERIE des Stehenden folgt aus derselben reveal-gegateten Zahl: seine eigene
    // allererste enthuellte Runde traegt den Kampf, in dem er selbst eingestiegen ist
    // (`u.runden[0].bout`); die Differenz zur aktuellen Kampf-Nummer ist genau die Zahl der
    // Gegner, die er seitdem besiegt hat (jeder gewonnene Kampf erhoeht den globalen Zaehler
    // um genau eins, s. baueGauntlet()).
    if(art.gauntlet && gauntletReihen){
      // FREIRAUM UEBER DEM BROADCAST-BUG (.bbug/.bbugcallout, HTML-Overlay, `top:8px`): bei
      // der getesteten 1300px-Breite belegt er bis zu 10% der Leinwandhoehe, bei schmaleren
      // Fenstern deutlich mehr (s. Kommentar bei kuerFlaeche() oben, dieselbe Messung).
      // `.bahnhud` reserviert dafuer bereits 15% -- dieselbe Sicherheitsmarge hier fuer die
      // Kettenleiste/HP-Balken, statt sie mit den Team-Karten zu ueberlagern (Sicht-QA
      // 27.09.: ohne diesen Abstand liegen beide unter der Team-Karte).
      const topY=H*0.155;
      const aktuellerBout=letzterGauntletZug?letzterGauntletZug.r.bout:1;
      let stehenderTxt={0:null,1:null}, stehend={0:null,1:null};
      const zeichneKette=(side,linksbuendig)=>{
        const reihe=gauntletReihen[side]||[];
        const slotW=26,slotH=16,gap=3;
        const gesamtB=reihe.length*slotW+Math.max(0,reihe.length-1)*gap;
        const x0=linksbuendig?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-gesamtB, y0=topY+13;
        reihe.forEach((u,i)=>{
          const sx=x0+i*(slotW+gap);
          const gebrochen=u.aktuell>=0&&gauntletRausJetzt(u);
          const c=farbeVon(u);
          ctx.lineWidth=1;
          if(gebrochen){
            // GEBROCHENE: grau und diagonal gestrichen, mit kleiner Kampfnummer (H1-Doku B1:
            // "✗ K3") -- der Kampf, in dem genau dieser Anschlag sie zu Fall brachte.
            ctx.globalAlpha=0.4; ctx.fillStyle="#3a3d46"; ctx.fillRect(sx,y0,slotW,slotH);
            ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.strokeRect(sx,y0,slotW,slotH);
            ctx.beginPath(); ctx.moveTo(sx+2,y0+2); ctx.lineTo(sx+slotW-2,y0+slotH-2); ctx.stroke();
            ctx.globalAlpha=1;
            const koBout=u.runden[u.aktuell].bout;
            ctx.font="700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
            ctx.textAlign="center"; ctx.textBaseline="middle";
            ctx.fillText("✗K"+koBout,sx+slotW/2,y0+slotH/2);
          } else if(u.aktuell<0){
            // WARTENDE: volle Farbe, aber gedimmt.
            ctx.globalAlpha=0.42; ctx.fillStyle=c; ctx.fillRect(sx,y0,slotW,slotH); ctx.globalAlpha=1;
            ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.strokeRect(sx,y0,slotW,slotH);
          } else {
            // DER STEHENDE: Rahmen in Teamfarbe, darunter eine Mini-HP-Linie, daneben die
            // Siegesserie (unten als Text unter der ganzen Reihe).
            ctx.globalAlpha=0.30; ctx.fillStyle=c; ctx.fillRect(sx,y0,slotW,slotH); ctx.globalAlpha=1;
            ctx.strokeStyle=c; ctx.lineWidth=2; ctx.strokeRect(sx,y0,slotW,slotH);
            const hpJetzt=Math.max(0,gauntletHpJetzt(u)), hpMax=u.hpMax||GAUNTLET_HP_MAX;
            const hpFrac=hpMax>0?hpJetzt/hpMax:0;
            ctx.fillStyle="rgba(255,255,255,.18)"; ctx.fillRect(sx+1,y0+slotH-3,slotW-2,2);
            ctx.fillStyle=hpFrac<0.3?"#ff5a4a":c; ctx.fillRect(sx+1,y0+slotH-3,Math.max(0,(slotW-2)*hpFrac),2);
            const eintrittsBout=u.runden[0]?u.runden[0].bout:aktuellerBout;
            const serie=Math.max(0,aktuellerBout-eintrittsBout);
            stehenderTxt[side]=(serie>0?serie+" in Folge":"steht")+" · "+u.n.split(" ")[0];
            stehend[side]=u;
          }
        });
      };
      zeichneKette(0,true);
      zeichneKette(1,false);
      ctx.font="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textBaseline="alphabetic";
      if(stehenderTxt[0]){ ctx.fillStyle="#eef3fa"; ctx.textAlign="left"; ctx.fillText(stehenderTxt[0],16+SEITEN_RAND_L,topY+42); }
      if(stehenderTxt[1]){ ctx.fillStyle="#eef3fa"; ctx.textAlign="right"; ctx.fillText(stehenderTxt[1],W-16-SEITEN_RAND_R,topY+42); }
      // MITTIG: Kampf-Nummer und Ueberlebensstand -- "Kampf 5", "noch 4:2 im Ring", die Zahl,
      // die beim Kachinuki die Tafel traegt (Doku B1). VOKABULAR-FIX (30.09.,
      // docs/design/f1-broadcast-audit-runde-2-30-09.md Prio-2-Punkt-11): Breaking ist
      // Folter/Survival, kein Rennen (s. CLAUDE.md, Chris 13.09.) -- "im Rennen" war hier
      // reines Textrelikt aus einer frueheren Formulierung, keine Zahl aendert sich.
      const nochLinks=(gauntletReihen[0]||[]).filter(u=>!(u.aktuell>=0&&gauntletRausJetzt(u))).length;
      const nochRechts=(gauntletReihen[1]||[]).filter(u=>!(u.aktuell>=0&&gauntletRausJetzt(u))).length;
      ctx.font="700 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("KAMPF "+aktuellerBout,W/2,topY+7);
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.fillText("noch "+nochLinks+" : "+nochRechts+" im Ring",W/2,topY+19);
      ctx.textBaseline="alphabetic";

      // ================== B2: HP-BALKEN IM KAMPFSPIEL-STIL (Broadcast-Optik-Recherche
      // 27.09., Klasse A) ==================
      // Ersetzt die ASCII-Bloecke ("HP 212/400 █████░░░░░", gauntletBalken()) durch zwei
      // GESPIEGELTE Balken ganz oben -- Heim links, verankert am linken Bildrand und nach
      // innen (zur Mitte) schrumpfend; Gast rechts, spiegelbildlich am rechten Rand
      // verankert. Der Unterschied zwischen 10 HP (standgehalten) und 24 HP (eingebrochen)
      // wird damit sichtbar, ohne dass jemand eine Zahl liest (Doku B2).
      //
      // NACHLAUFENDES SCHADENSSTUECK: `u.vizHpAnzeige` naehert sich `gauntletHpJetzt(u)`
      // exponentiell an (stepGauntletHp(), Vorbild u.vizUhrAnzeige bei stepSchach) statt
      // sofort zu springen. Der Bereich zwischen dem noch nicht nachgezogenen alten Wert
      // und dem neuen, echten Wert wird hell eingefaerbt -- der "gerade verlorene Teil", der
      // kurz aufleuchtet und dann abläuft.
      const balkenB=Math.min(220,W*0.19), balkenH=7, balkenY=topY;
      const zeichneHpBalken=(u,linksbuendig)=>{
        if(!u)return;
        const c=farbeVon(u), hpMax=u.hpMax||GAUNTLET_HP_MAX;
        const trueFrac=hpMax>0?Math.max(0,Math.min(1,gauntletHpJetzt(u)/hpMax)):0;
        const vizRoh=u.vizHpAnzeige!=null?u.vizHpAnzeige:gauntletHpJetzt(u);
        const vizFrac=hpMax>0?Math.max(0,Math.min(1,vizRoh/hpMax)):0;
        const grossFrac=Math.max(trueFrac,vizFrac);
        const bx0=linksbuendig?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-balkenB;
        ctx.fillStyle="rgba(10,6,14,.72)"; ctx.fillRect(bx0,balkenY,balkenB,balkenH);
        const fuellen=(frac,farbe)=>{
          const bw=balkenB*frac; if(bw<=0)return;
          const fx=linksbuendig?bx0:bx0+balkenB-bw;
          ctx.fillStyle=farbe; ctx.fillRect(fx,balkenY,bw,balkenH);
        };
        if(grossFrac>trueFrac+0.001)fuellen(grossFrac,"#f2ede0");
        fuellen(trueFrac,trueFrac<0.3?"#ff5a4a":c);
        ctx.strokeStyle="rgba(255,255,255,.28)"; ctx.lineWidth=1;
        ctx.strokeRect(bx0+0.5,balkenY+0.5,balkenB-1,balkenH-1);
      };
      zeichneHpBalken(stehend[0],true);
      zeichneHpBalken(stehend[1],false);
      // B2 (Fable 30.09., Paket 3): "der Peiniger wirkt" -- die tatsaechliche Schadenszahl
      // dieses Zuges wird jetzt sichtbar, GROSS und rot bei einem harten Peiniger (`schaden`
      // deutlich ueber dem alten Festwert, s. gauntletSchadenFaktor() oben). Vorher liess sich
      // nur aus der Balkenbreite erahnen, wie viel HP gerade verloren ging; jetzt steht die
      // Zahl daneben, auf der Seite des Ertragenden. `ertragerZugFolter` ist derselbe,
      // reveal-gegatete Zug, den auch die Folterbank oben liest.
      if(ertragerZugFolter&&ertragerZugFolter.schaden!=null&&paar&&paar.ertraeger){
        const seite=paar.ertraeger.side;
        const basisSchaden=ertragerZugFolter.ereignis===art.erfolgWort?GAUNTLET_SCHADEN_ERFOLG:GAUNTLET_SCHADEN_FAIL;
        const hart=ertragerZugFolter.schaden>basisSchaden*1.08;
        const bx0=seite===0?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-balkenB;
        ctx.font=(hart?"800 11px":"700 9px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillStyle=hart?"#ff5a4a":"#eef3fa";
        ctx.textAlign=seite===0?"left":"right"; ctx.textBaseline="alphabetic";
        ctx.fillText("-"+ertragerZugFolter.schaden+" HP",seite===0?bx0:bx0+balkenB,balkenY+balkenH+11);
      }
    }

    // TEAM-FEIER-EFFEKTE (Konzept team-publikum-feiermomente 3.2): NACH der Vignette (sonst
    // dunkelte sie den Funkenregen ab), aber VOR dem "GEBROCHEN"-Stempel direkt darunter, damit
    // dessen Schrift obenauf lesbar bleibt. Ursprung: die Ring-Haelfte der feiernden Seite
    // (Heim links, 100-260 Grad; Gast rechts, -80-80 Grad, s. `hemis` oben).
    teamFeierEffekte(s=>({x:cx+(s===0?-1:1)*rOut*0.78,y:cy+rOut*KY*0.25}));

    // ================== B5: DER MOMENT „GEBROCHEN" (Broadcast-Optik-Recherche 27.09.,
    // Klasse A, "nur Standbild/Stempel, kein C-Pause-Umbau") ==================
    // Doku B5 schlaegt drei Schritte vor: Standbild+Stempel, Zeitlupe des letzten
    // Anschlags (dasselbe Bild-im-Bild-Bauteil wie H5/C6, in dieser Runde bewusst NICHT
    // gebaut, s. PR-Beschreibung) und eine "Wand der Gebrochenen" (dieselbe Information wie
    // B1s Kettenleiste oben, laut Doku selbst "nur als Bild" -- hier nicht verdoppelt).
    // Gebaut ist Schritt 1: ein kurzer, ECHT (in Buehnenzeit) ABLAUFENDER Stempel ueber dem
    // ganzen Bild -- KEINE Pause der Enthuellung (`buehneAkt`/`buehneZeiger` laufen
    // unveraendert weiter, die naechste Runde enthuellt puenktlich), nur eine zusaetzliche
    // Ueberlagerung, die von selbst ausblendet. `letzterGauntletBruch` ist reveal-gegatet
    // (s. Setzstelle in stepBuehne), also kein Spoiler.
    if(art.gauntlet && letzterGauntletBruch){
      const seit=buehneT-letzterGauntletBruch.bruchT;
      if(seit>=0 && seit<BRUCH_STEMPEL_DAUER && !(buehneZwischenstand&&buehneT<buehneZwischenstand.bis)){
        const p=1-seit/BRUCH_STEMPEL_DAUER; // 1 -> 0, linear ausblendend
        ctx.save();
        // Entsaettigung/Verdunklung des ganzen Bildes -- das "Standbild"-Gefuehl, ohne den
        // Takt tatsaechlich anzuhalten.
        ctx.fillStyle="rgba(8,3,5,"+(0.40*p).toFixed(3)+")";
        ctx.fillRect(0,0,W,H);
        ctx.textAlign="center"; ctx.textBaseline="middle";
        // B3 (Fable-Ideen 30.09., Politur A, Klasse A): derselbe Stempel, aber mit dem Wort,
        // das `gauntletAusscheidenWort()` fuer DIESEN Ausscheidenden liest -- "GEBROCHEN"
        // (hohes NERVEN, kaempft bis HP 0) oder "GIBT AUF" (niedriges NERVEN, winkt ab).
        // Reine Textwahl, derselbe Stempel-Ablauf/dieselbe Dauer/derselbe Ausgang fuer beide.
        const bruchWort=gauntletAusscheidenWort(letzterGauntletBruch.u);
        ctx.save();
        ctx.translate(cx,cy); ctx.rotate(-0.07);
        ctx.font="900 34px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.globalAlpha=Math.min(1,p*1.8);
        ctx.lineWidth=4; ctx.strokeStyle="rgba(8,4,4,.88)"; ctx.lineJoin="round";
        ctx.strokeText(bruchWort,0,0);
        ctx.fillStyle="#ff3b3b"; ctx.fillText(bruchWort,0,0);
        ctx.restore();
        ctx.globalAlpha=Math.min(1,p*1.8);
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.fillText(letzterGauntletBruch.u.n+" scheidet aus",cx,cy+30);
        ctx.restore();
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Gauntlet-Zweig der Enthuellung aus stepBuehne() (Ticker-Zeile, Aufgabe).
  // Aufruf dort an derselben Stelle, Verhalten unveraendert (kein rr(), dieselbe Reihenfolge der Meldungen).
  function gauntletEnthuellungMelden(u,r){
    // GAUNTLET-KETTE, NACHVOLLZIEHBAR (Praesentations-Vorgabe, s. BUEHNE_ART.breaking.
    // gauntlet-Kommentar): jede Zeile nennt Kaempfer, Gegner und den HP-Stand (aus
    // `r.hpNach`, NICHT aus dem inzwischen ueberholten `u.hp` -- s. baueGauntlet()-
    // Kommentar) und die laufende Kampf-Nummer. Ein K.o. bekommt zusaetzlich eine eigene,
    // immer big markierte Zeile -- derselbe "Abschluss ist immer big"-Grundsatz wie beim
    // fertigen Zweikampf in Gewichtheben/Duell oben.
    //
    // BANNER-DOSIS + KEIN TEXTBALKEN MEHR (Audit-Punkt 7, Abschnitt 3.4/Messanhang 6.1,
    // Belegbild 14): `versuchBig` (=`r.punkte>=60`) machte hier praktisch JEDES "haelt
    // stand" big -- gemessen 195 verschiedene Bannertexte, 92 % Sendezeit sichtbar. `big`
    // ist jetzt nur noch, was das Publikum wirklich als Wendepunkt sieht: die Aufgabe
    // (Elimination, eigene Zeile unten, IMMER sichtbar, s. Prioritaets-Bypass). Ein
    // Stufenwechsel (neues Foltergeraet/neue Eskalationsstufe) bekam zwischenzeitlich
    // ebenfalls ein eigenes Banner, bis das Breaking-Broadcast-Paket (07.10., Plan
    // Abschnitt 2.2, B1) es wieder strich: in 13 von 13 Faellen kuendigte es nur 3-9s vor
    // dem Banner fuer die Aufgabe DESSELBEN Kaempfers denselben Moment zweimal an. Kein
    // Rekord-Konzept fuer Breaking im Motor vorhanden (keine hoechste-Serie-o.ae.-Groesse
    // wird gefuehrt) -- anders als bei Kampf/Fechten faellt diese dritte Ausnahme hier
    // deshalb ehrlich weg, statt eine neue Simulationszahl nur fuer eine Banner-Bedingung
    // zu erfinden.
    // Ausserdem entfaellt `gauntletBalken()` (die "██████░░░░"-Bloecke) aus dem
    // Banner-/Ticker-Text -- ein Textbalken gehoert nicht in eine Broadcast-Grafik (Audit-
    // Nebenbefund), die nackte HP-Zahl traegt dieselbe Information. Die kompakte
    // Farbleiste in zeichneBreaking() (B2, "Ersetzt die ASCII-Bloecke ... durch zwei
    // GESPIEGELTE Balken") zeigt den HP-Stand ohnehin schon grafisch.
    const hpJetzt=Math.max(0,r.hpNach);
    // Tag-Team (29.12.): EINE Ticker-Zeile je Phase (mit ihrer Schadenssumme), nicht eine je Anschlag.
    let summeZeile="";
    if(r.tt&&ttBauteAktiv){
      if(r.hpNach>0&&r.anschlagNr<r.phasenN)return;
      let weg=0; for(let i=u.aktuell;i>=0&&ttGleichePhase(u.runden[i],r);i--)weg+=u.runden[i].schaden;
      summeZeile=" · −"+weg;
    }
    // TICKER-STUFE (Punkt 8): "haelt stand" ist Routine (gut die Haelfte aller Breaking-
    // Zeilen, nur im Protokoll); "bricht ein" bleibt im Ticker, solange das Budget reicht,
    // das Aufgeben (darunter, big mit Vorrang) immer. Ein Stufenwechsel (HP-Schwelle
    // ueberschritten) bekam vor B1 (s. Kommentar unten) noch ein eigenes Banner -- die dafuer
    // zustaendige Funktion ist seitdem entfernt (nichts leitet mehr big() daraus ab); eine
    // Stufenwechsel-Zeile laeuft jetzt wie jede andere Routine-Zeile durchs Ticker/Protokoll.
    // B1 (Fable 30.09., Paket 3): der Ticker nennt jetzt zusaetzlich das Geraet dieses Zuges
    // ("hält stand (Zange)" / "bricht ein (Brandeisen)", bei B5-Provokation zusaetzlich
    // "provoziert") -- reiner Textzusatz aus `r.stufe`/`r.provoziert`, `r.ereignis` selbst
    // bleibt UNVERAENDERT dasselbe Feld, gegen das ausschliesslich `art.erfolgWort`/
    // `art.failWort` verglichen werden (s. RANGTREUE-NEUTRAL-Kommentar bei
    // BUEHNE_ART.breaking oben) -- und damit auch unveraendert dasselbe Feld, das die
    // TICKER-STUFE direkt darueber fuer die Routine/Ereignis-Einstufung liest.
    //
    // C3 (Fable 01.10., Highlight-Titel): `kind="angeschlagen"` macht denselben Aufruf
    // zusaetzlich zur Quelle fuer den Highlight-Callout/Protokoll-Titel dieses Chassis --
    // reiner fuenfter Parameter neben dem Geraetetext oben, beide aendern nichts
    // aneinander (Text kommt aus `geraetHinweis`, Titel-Klasse aus `kind`).
    const geraetName=FOLTER_GERAETE[r.stufe]?FOLTER_GERAETE[r.stufe].name:null;
    const geraetHinweis=geraetName?" ("+geraetName+(r.provoziert?", provoziert":"")+")":"";
    // T1+B1 (Breaking-Broadcast-Paket, 07.10., docs/design/breaking-broadcast-paket-plan-
    // 07-10.md Abschnitt 2/4): zwei Fixes an derselben Stelle.
    // T1 -- REGRESSION BEHOBEN (dieselbe wie bei TDM, Merge 0fd081b3d, 01.10. 17:12):
    // `kind="angeschlagen"` stand bisher bedingungslos, uebersteuerte dadurch in feed() die
    // ausdruecklich gesetzte stufe="routine" fuer jede gewoehnliche "haelt stand"-Zeile --
    // Ticker 170 statt der von Punkt 8 vorgesehenen <=30 Zeilen/min. kind nur noch, wenn die
    // Zeile wirklich ein Banner ist (big).
    // B1 -- STUFENWECHSEL OHNE EIGENES BANNER: `gauntletStufenwechsel()` kuendigte in 13 von
    // 13 gemessenen Faellen (Plan Abschnitt 2.2) dieselbe Aufgabe desselben Kaempfers nur
    // 3-9s vorher an -- derselbe Moment zweimal, nicht zwei Momente. Das Banner bleibt
    // deshalb ausschliesslich der Aufgabe (Zeile direkt darunter) vorbehalten; die
    // Stufenwechsel-Zeile bleibt unveraendert im Ticker/Protokoll stehen (big=false faellt
    // dafuer unter routine/budget, genau wie ein gewoehnlicher "haelt stand"-Zug).
    const angeschlagenBig=false;
    feed(u.side,u.n+" — "+r.ereignis+geraetHinweis+" gegen "+r.gegnerN+" · HP "+hpJetzt+"/"+r.hpMax
      +(r.tt?summeZeile+" (Gang "+r.gang+", "+TT.waffen[r.waffe].name+")."
        :" (Kampf "+r.bout+")."),angeschlagenBig,undefined,
      angeschlagenBig?"angeschlagen":undefined,undefined,undefined,
      r.ereignis===BB().erfolgWort?"routine":undefined);
    if(r.hpNach<=0){
      // B3: "GIBT AUF" ODER "GEBROCHEN" (s. gauntletAusscheidenWort()-Kommentar oben) --
      // reine Beschriftung desselben Ausscheidens, kein zweiter Zustand. Highlight-Titel
      // (C3) bleibt einheitlich "gebrochen" -- HIGHLIGHT_TITEL kennt keinen eigenen
      // "aufgegeben"-Eintrag, der Ticker-Satz selbst traegt die Unterscheidung.
      const wort=gauntletAusscheidenWort(u);
      feed(u.side,u.n+" — "+wort+" — scheidet aus — "+(r.tt?"Gang "+r.gang+" geht an ":"Kampf "+r.bout+" geht an ")+r.gegnerN+".",
        buehneBahnGrossDrosseln(true,true),undefined,"gebrochen");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepBuehne() gezogen, Aufruf dort direkt nach dem Enthuellen des Zuges
  // (vorher `if(BB().gauntlet&&ttBauteAktiv&&r.tt){...} else if(BB().gauntlet){...}`, hier dieselben zwei Zweige).
  function gauntletEnthuellungMerken(u,r){
    if(r.vm||r.ruf)buehneVmEnthuellen(r.vm,r.ruf);
    // KETTENLEISTE (B1): derselbe Kniff wie letzterHebenZug direkt darueber, nur global
    // (die Kampf-Nummer haengt an der ganzen Kette, nicht an einem einzelnen Teilnehmer) --
    // reine Buchfuehrung, kein rr(), keine neue Zahl (r.bout steht schon seit baueGauntlet()
    // auf dem Rundeneintrag, hier nur reveal-gegatet gemerkt).
    if(ttBauteAktiv&&r.tt){
      // TAG-TEAM: Schnappschuss merken (Anzeige liest ihn), Gutschrift des Peinigers erst bei der Enthuellung.
      ttGezeigt=r;
      if(r.gut){ const pu=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN); if(pu)pu.summe+=r.gut; }
      letzterGauntletZug={u,r}; r.zeigeT=buehneT; ttNotiere(r,u);
      { const pu=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN); if(pu)pu.lunge=0.2; }
      if(r.hpNach<=0){ letzterGauntletBruch={u,r,bruchT:buehneT}; teamFeierAusloesen(1-u.side,"gross",null,{funken:true}); sfx("breaking",gauntletAusscheidenWort(u)==="GEBROCHEN"?"gebrochen":"gibtauf"); }
    } else {
      // B6: NEUER BOUT ENTHUELLT (r.bout weicht vom zuletzt gezeigten ab, oder es ist der
      // allererste Zug ueberhaupt) -- der Standzeit-Zaehler faengt neu an.
      if(!letzterGauntletZug||letzterGauntletZug.r.bout!==r.bout)gauntletBoutStartT=buehneT;
      letzterGauntletZug={u,r};
      // B5 (Broadcast-Optik-Recherche 27.09., Klasse A): DER MOMENT „GEBROCHEN", nur bei
      // diesem einen Anschlag gemerkt (s. `letzterGauntletBruch`-Kommentar oben), mit dem
      // AKTUELLEN Buehnen-Zeitstempel -- zeichneBreaking() blendet daraus einen kurzen,
      // real ablaufenden Stempel ein (keine Pause der Enthuellung, reine Ueberlagerung).
      if(r.hpNach<=0){
        letzterGauntletBruch={u,r,bruchT:buehneT};
        // TEAM-FEIER (Konzept team-publikum-feiermomente 3.2, Klasse A*): `u` ist der, der
        // bricht -- die GEGENSEITE feiert, im selben Frame, in dem der "GEBROCHEN"-Stempel
        // erscheint. teamFeierAusloesen() kehrt bei `stumm` sofort zurueck und schreibt nur
        // `teamFeiern` (Anzeige-Zustand), kein rr(), keine Wertung.
        teamFeierAusloesen(1-u.side,"gross",null,{funken:true});
        // B3 (Fable-Ideen 30.09., Politur A, Klasse A): eigener Ton je nach Ausscheide-Wort
        // (s. gauntletAusscheidenWort()) -- derselbe Enthuellungs-Frame wie der Stempel.
        sfx("breaking",gauntletAusscheidenWort(u)==="GEBROCHEN"?"gebrochen":"gibtauf");
      }
    }
  }


