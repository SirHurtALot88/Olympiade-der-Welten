  // ================== TENNIS: EIGENES BUEHNENBILD (Feinschliff 14.09.) ==================
  // Exklusiv auf `art.tennis` gegated (BUEHNE_ART.tennis) — I-Spy/Fechten/Showcase/
  // Wettessen durchlaufen den generischen Zweig in zeichneBuehne() (oben) unveraendert
  // weiter, genau das von den Vorgaenger-Zweigen (Heben/Schach/Breaking/Duett) verlangte
  // Muster: eigener Flag, eigene Funktion, kein Eingriff in den geteilten Zweig.
  //
  // Zeilen-Geometrie und Vorteils-Beschriftung sind wortgleich aus dem generischen Zweig
  // uebernommen (dieselbe Positionsformel `90+(W-180)*i/(g.length-1)`, dieselbe "Vorteil"-
  // Anzeige) — kein Layout-Risiko, nur zwei rein optische Ergaenzungen obendrauf:
  //
  //   1. Ein Schlaeger an der Hand (DISZIPLIN_PROP.tennis/zeichneSchlaeger, Aufrufstelle in
  //      zeichneSprite), der bei u.lunge>0 in die Ausholpose schwingt. Vorher schwang hier
  //      ein unbewaffneter Faustschlag — DISZIPLIN_WAFFE.tennis ist bewusst null (ein
  //      Schlaeger ist keine "Waffe"), aber bis hierher gab es keinen Ersatz dafuer.
  //   2. Ein Ball, der bei jeder frischen Enthuellung von der Hand des gerade enthuellten
  //      Spielers zu dessen Brett-Gegner fliegt (u.brett gruppiert die Paare, s. bauBuehne()
  //      "DUELL-VARIANTE") und bei einem Fehlschlag (r.ereignis===art.failWort) auf halber
  //      Strecke absinkt statt anzukommen — derselbe Ass/Netzroller-Gegensatz, den
  //      tennis.tsx (die produktive Arena-Buehnen-Komponente) schon zeigt, hier zum ersten
  //      Mal auch im Mockup-Motor.
  //
  // BEIDE ERGAeNZUNGEN LESEN AUSSCHLIESSLICH BEREITS VORHANDENE FELDER (u.lunge/u.aktuell/
  // u.runden/u.brett/u.side/u.vorteil/u.verlauf) — kein neuer buehnenBewegung()-Zweig, kein
  // neues Feld auf `u`, rr() wird nirgends aufgerufen. Der Ball-Fortschritt kommt direkt aus
  // u.lunge selbst (0,5 im Enthuellungs-Frame -> 0 nach 0,5 realen Sekunden, s. stepBuehne()
  // ":13167/:13182") statt einer eigenen Uhr — disziplinProbe()/miss-alle-disziplinen.mjs
  // lesen dadurch exakt dieselben Felder wie zuvor, die Rangtreue-Neutralitaet ist also
  // strukturell gegeben, nicht nur behauptet.
  // ================== NAHANSICHT-REGIE FUeR TENNIS/FECHTEN (26.09., Audit-Empfehlung 3,
  // docs/design/ui-bewegungs-audit-26-09.md) ==================
  // Speed-Schach zoomt seit der Produktivierung sichtbar auf EIN Brett (zeichneSchach()
  // oben, Regie-Kommentar dort); Tennis und Fechten zeigten in 20 Playwright-Stichproben
  // (Audit-Methode s. Dokument oben) NIE eine Nahansicht — nur die dauerhafte Sechs-Duelle-
  // Miniaturuebersicht. Diese Funktion ist Tennis/Fechtens Gegenstueck zu zeichneSchach()s
  // Regie-Block, als eigene Funktion statt zweimal inline dupliziert (zwei Aufrufstellen:
  // zeichneTennis()/zeichneFechten() unten). GENAU DIESELBE 3-Sekunden-Uhr und "knappster
  // laufender Vorstand"-Heuristik wie Schach — plus EINE Ergaenzung, die Schach nicht
  // braucht: `aktivFn` laesst den Fokus SOFORT (noch VOR der naechsten 3s-Marke) auf ein
  // Brett springen, auf dem gerade eine sichtbare Aktion laeuft (Ballwechsel/Ausfallschritt)
  // — ein Schachzug hat keine so kurze, leicht zu verpassende Animation, ein Ballwechsel/
  // Fechtgang schon. REIN PRAESENTATIONAL: liest ausschliesslich u.aktuell/u.verlauf/
  // u.summe/u.side/u.brett (bereits vorhandene TEILNEHMER-Felder) und modulweite
  // tennisFokus/fechtenFokus (reine Anzeige-Zustaende, s. Deklaration oben) — schreibt
  // nichts auf TEILNEHMER, ruft nirgends rr()/stepBuehne() auf. disziplinProbe()/
  // miss-alle-disziplinen.mjs rufen diese Zeichenfunktionen nie auf (derselbe Vertrag wie
  // bei zeichneSchach(), s. Kommentar dort) — rho bleibt fuer tennis/fechten/speed-schach
  // bit-identisch (nachgemessen, s. PR-Beschreibung).
  function duellFokusWaehlen(bisher,bretter,paar,rundenN,aktivFn){
    const fertig=(u)=>u.aktuell+1>=rundenN;
    const gueltig=(b)=>{const [x,y]=paar(b); return !!x&&!!y;};
    const alleFertig=Array.from({length:bretter},(_,b)=>b).every(b=>{
      const [x,y]=paar(b); return !x||!y||(fertig(x)&&fertig(y));
    });
    if(alleFertig){
      let best=gueltig(bisher)?bisher:0,bs=-Infinity;
      for(let b=0;b<bretter;b++){const [x]=paar(b); if(!x)continue; if(x.summe>bs){bs=x.summe;best=b;}}
      return best;
    }
    // DUELLE NACHEINANDER (28.11.): die Kamera bleibt beim laufenden Duell, bis das naechste beginnt.
    const lauf=duellLaufendesBrett();
    if(lauf!=null&&lauf<bretter&&gueltig(lauf))return lauf;
    if(aktivFn){
      for(let b=0;b<bretter;b++){
        const [a,c]=paar(b); if(!a||!c)continue;
        if(aktivFn(a)||aktivFn(c))return b;
      }
    }
    const fokus=gueltig(bisher)?bisher:0;
    if(Math.floor(buehneT/3)!==Math.floor((buehneT-1/60)/3)||buehneT<1/30){
      let best=fokus,bv=Infinity;
      for(let b=0;b<bretter;b++){
        const [a]=paar(b); if(!a)continue;
        const v=(a.aktuell>=0&&a.verlauf)?Math.abs(a.verlauf[a.aktuell]):0;
        if(v<bv){bv=v;best=b;}
      }
      return best;
    }
    return fokus;
  }

