  function stepBuehne(dt){
    // N-Fix (PR 0.4 #1, Opus-Plan 3.4): frueher stieg stepBuehne() hier komplett aus, sobald
    // `done` einmal gesetzt war -- buehnenBewegung() (rein praesentational, s. Vertrag dort)
    // lief dann nie wieder, und die zuletzt enthuellte Bewegung (letzter Breaking-Ertragender in
    // "eintritt", letzte Eiskunstlauf-Schlusspose) fror auf halbem Weg ein. `done` bleibt hier
    // unveraendert -- nur buehnenBewegung() darf nach dem Abschluss weiterlaufen.
    // ENDSTAND-NACHLAUF (Sendungsrahmen-Paket 07.10., Opus-Review-Fund 2): auch die `lunge`-Uhr
    // muss nach `done` weiter abklingen. Ohne das blieb `u.lunge` des zuletzt Enthuellten auf
    // 0,5, stepHeben() hielt ihn mit `frischEnthuellt` in JEDEM Tick auf "antritt" fest, und die
    // letzte Hebung (Lampen, Urteil, Ticker) kam nie -- erst seit dem 3,5-s-Nachlauf sichtbar,
    // vorher deckte das Overlay es im selben Frame zu (Befund B4). `u.lunge` ist reine
    // Animationsuhr (keine Wertung liest sie), und nach `done` laeuft ohnehin nur noch der
    // praesentationale Pfad; die Tick-Folge bis `done` bleibt unberuehrt.
    if(done){ for(const u of TEILNEHMER)if(u.lunge>0)u.lunge=Math.max(0,u.lunge-dt); buehnenBewegung(dt); return; }
    // ZWISCHENSTAND-TAFEL (30.11.): solange die Blocktafel steht, passiert auf der Buehne nichts -- die GEZEIGTE Uhr haelt dann an
    // (`buehneUhrAbzug` sammelt die Pausensekunden, `buehneAnzeigeT()` zieht sie ab). Reine Anzeige, buehneT und Buchung bleiben.
    buehneUhrAbzug+=Math.max(0,Math.min(dt,buehneBlockPauseBis-buehneT));
    buehneT+=dt;
    for(const u of TEILNEHMER)if(u.lunge>0)u.lunge=Math.max(0,u.lunge-dt);
    buehneAkt-=dt;
    // BUEHNE MEHR INHALT (29.11.): vor dem ersten Eintrag eines neuen Blocks (Runde/Gang/Partie) eine kurze Pause mit
    // Zwischenstand-Einblendung. Ohne Bloecke (buehneBlockGrenzen null) unveraendert.
    if(buehneAkt<=0&&buehneBlockGrenzen&&buehneZeiger<buehneQueue.length&&buehneBlockGrenzen.has(buehneZeiger)
      &&buehneBlockPauseGedient!==buehneZeiger){
      buehneBlockPauseGedient=buehneZeiger; buehneBlockPauseBis=buehneT+BUEHNE_BLOCK_PAUSE;
      const gInfo=buehneBlockGrenzen.get(buehneZeiger);
      if(BB().schatzsuche&&gInfo)ispyHalleWechseln(gInfo.block);
      buehneZwischenstandStarten(gInfo);
      // Gauntlet: der Tafelstand (Lebende nach Runde k) ist gerechnet; erst jetzt zeigt die Buehne die naechste Runde (alle wieder bei vollen HP).
      if(BB().gauntlet&&gInfo&&gInfo.gauntlet)gauntletAnzeigeRunde=gInfo.block;
    }
    if(buehneAkt<=0 && buehneZeiger<buehneQueue.length && buehneT>=buehneBlockPauseBis){
      // WETTESSEN: ALLE GLEICHZEITIG (Coney-Island-Tafel, S3, 23.09.). `buehneGruppenGroesse`
      // ist > 1 NUR bei art.wettessen (s. bauBuehne()) und traegt dort die Groesse EINER
      // Runde (alle Esser beider Seiten) -- exakt der Block, den die generische REIHENFOLGE-
      // Schleife dort schon zusammenhaengend ablegt. Statt EINEN Eintrag je Tick zu
      // enthuellen, enthuellt dieser Zweig die GANZE Gruppe im selben Tick: jeder Esser
      // bekommt seinen naechsten Durchgang im selben Frame, stepWettessen() (s. dort)
      // erkennt das ueber u.aktuell und startet fuer jeden sein eigenes Kau-/Schling-Timing.
      //
      // RANGTREUE-NEUTRAL, UND ZWAR BEWEISBAR (derselbe Beweis wie beim Duett/Showcase oben):
      // dieser Zweig aendert AUSSCHLIESSLICH, WIE VIELE bereits vollstaendig vorberechnete
      // runden[]-Eintraege ein Tick enthuellt -- WELCHE Eintraege enthuellt werden und in
      // welcher Reihenfolge bleibt exakt die generische REIHENFOLGE von oben, unveraendert.
      // Der Koerper je Durchgang (inklusive `u.summe+=r.punkte`) bleibt Zeichen fuer Zeichen
      // derselbe wie vorher, laeuft jetzt nur `gruppe`-mal statt einmal -- nur `buehneAkt`
      // wird EINMAL je Gruppe statt je Einzelenthuellung zurueckgesetzt (s.u.).
      const gruppe=(BB().wettessen&&buehneGruppenGroesse>1)
        ?Math.min(buehneGruppenGroesse,buehneQueue.length-buehneZeiger):1;
      // W-B5 (Minutenbilanz, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A):
      // sammelt die Esser OHNE Big-Moment dieses Ticks (typischerweise eine ganze Minute,
      // s. Kommentar oben) statt sie einzeln in den Ticker zu schreiben -- die EINE
      // zusammenfassende Zeile entsteht NACH der Gruppen-Schleife (s. dort). Fuer jede
      // andere Buehne bleibt dieses Array immer leer (der einzige Push-Ort ist der
      // "GILT FUER WETTESSEN"-Zweig unten), also ohne jede Wirkung.
      const wettBuendel=[];
      for(let _wettGrp=0;_wettGrp<gruppe;_wettGrp++){
      const u=buehneQueue[buehneZeiger++];
      u.aktuell++;
      const r=u.runden[u.aktuell];
      // _tonPhase: rein praesentationale Buchfuehrung fuer sfx() bei zeichneHeben() (s.
      // dort) — auf dem transienten {u,r}-Container, nicht auf u/TEILNEHMER, s. Vertrag
      // bei buehnenBewegung. "ansage" (Ansage-Gong) feuert einmal pro enthuelltem Versuch.
      // `_revealT` (G2, Fable-Ideen 30.09., Politur A, Klasse A): Buehnen-Zeitstempel dieser
      // Enthuellung, NUR fuer die 0,4s-Verzoegerung der abweichenden Kampfrichterlampe bei
      // einem knappen Urteil (s. bodenHeben()) -- dieselbe Kategorie wie `bruchT` bei
      // letzterGauntletBruch, rein zeichnerisch, kein rr(), kein Einfluss auf stepHeben().
      if(BB().heben){ letzterHebenZug={u,r,_tonPhase:"boden",_revealT:buehneT}; sfx("gewichtheben","ansage"); }
      // KETTENLEISTE (B1): derselbe Kniff wie letzterHebenZug direkt darueber, nur global
      // (die Kampf-Nummer haengt an der ganzen Kette, nicht an einem einzelnen Teilnehmer) --
      // reine Buchfuehrung, kein rr(), keine neue Zahl (r.bout steht schon seit baueGauntlet()
      // auf dem Rundeneintrag, hier nur reveal-gegatet gemerkt).
      if(BB().gauntlet&&ttBauteAktiv&&r.tt){
        // TAG-TEAM: Schnappschuss merken (Anzeige liest ihn), Gutschrift des Peinigers erst bei der Enthuellung.
        ttGezeigt=r;
        if(r.gut){ const pu=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN); if(pu)pu.summe+=r.gut; }
        letzterGauntletZug={u,r}; r.zeigeT=buehneT; ttNotiere(r,u);
        { const pu=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN); if(pu)pu.lunge=0.2; }
        if(r.hpNach<=0){ letzterGauntletBruch={u,r,bruchT:buehneT}; teamFeierAusloesen(1-u.side,"gross",null,{funken:true}); sfx("breaking",gauntletAusscheidenWort(u)==="GEBROCHEN"?"gebrochen":"gibtauf"); }
      } else if(BB().gauntlet){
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
      // GEWICHTHEBEN ZAEHLT NICHT AUF. `summe` ist dort der fertige Zweikampf (bestes
      // Reissen plus bestes Stossen, s. baueHebenDuelle) — die Summe der sechs Versuche
      // waere eine Zahl, die es im Sport nicht gibt, und sie wuerde einen Heber belohnen,
      // der dreimal dasselbe leichte Gewicht hebt.
      // FUEHRUNGSWECHSEL-ERKENNUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): die Summe VOR
      // diesem Durchgang, fuer buehneWurdeFuehrend() unten (s. dort). Nur Ablesung, keine
      // neue Zahl -- dieselbe `u.summe`, die gleich darunter unveraendert weiterlaeuft.
      const vorherSumme=u.summe||0;
      if(!BB().heben)u.summe+=r.punkte;
      u.lunge=(ttBauteAktiv&&r.tt&&BB().gauntlet)?0:0.5;
      // BIG-FLAG (Nachtrag, s. docs/design/broadcast-praesentation-uebergreifend-recherche-
      // 06-09.md Abschnitt 4.1/4.4): dieselbe Bedingung, die hier schon lange den
      // Schwebetext hervorhebt (schwebe()s `crit`), markiert jetzt AUCH die Ticker-Zeile
      // als big — keine neue Erkennung, nur dieselbe schon getroffene Entscheidung ein
      // zweites Mal gelesen. Vorher setzte KEIN einziger feed()-Aufruf in der Buehne das
      // Flag (Abschnitt 4.1: "Buehne fehlt vollstaendig").
      // KUEHNER VERSUCH ist ebenfalls big/crit — ein selbstgewaehlter Ausgleichs-Zuschlag
      // verdient denselben Ausrufezeichen-Moment wie ein dritter-Versuch-Erfolg (s. Kommentar
      // bei HEBEN_WAGNIS_MAX_KG oben), also einfach hier mit ODER angehaengt statt einer
      // zweiten Bedingung.
      const versuchBig=BB().heben?((r.gueltig&&r.versuch===hebenVersucheAnzahl())||r.kuehn):(r.punkte>=60);
      // GEWICHTHEBEN, FOLGEFUND ZU PR #1091 ("Ein moeglicher Folgepunkt, wenn das einheitlich
      // sein soll", PR-Beschreibung Abschnitt "Begruendete Entscheidungen"): der kg/X-Schweber
      // hier an der ENTHUELLUNG las `r.gueltig` direkt -- derselbe Fehlertyp wie `u.summe` in
      // PR #1091, nur ueber den Schweber statt ueber die Kaderleiste ausgeplaudert, und bis zu
      // ANTRITT_T+ZUG_T (~2s, PR #1091 misst 6964ms Ticker gegen 8955ms Lampen-Moment) VOR den
      // Kampfrichterlampen/der Versuchstafel/hebenFeierAmUrteil() sichtbar. Jetzt in
      // hebenTickerAmUrteil() (stepHeben(), Uebergang zug->hoch|ablage, GENAU der Lampen-
      // Moment) -- deshalb hier bewusst KEIN schwebe()-Aufruf fuer Heben.
      if(!BB().heben){
        if(BB().duett){
          // E-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): das Kuerzel des GERADE ENTHUELLTEN
          // Elements steht klein vor dem Punkte-Schweber ("3Lz +71"/"3Lz< +40"), <=unterdreht,
          // F=echter Sturz -- nur fuer Sprungelemente unterschieden (Pirouette/Schritte/Choreo
          // heissen im Fehlschlag nie "stuerzt", s. Feed-Zweig unten). Reiner Textzusatz auf
          // demselben Schweber, kein neuer rr()-Zug, keine neue Anzeige.
          const elS=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
          const symS=(r.ereignis===BB().failWort&&elS.typ==="sprung")?(r.knapp?"<":"F"):"";
          schwebe({x:0,y:0,txt:elS.kuerzel+symS+" +"+r.punkte,life:1,crit:versuchBig,_teilnehmer:u.id});
        }
        // WETTESSEN (Uebersichts-Paket 03.11., PR 1): "+Delta" in der Einheit des Tages, nicht in
        // Punkten -- dieselbe Skala wie die Tafel, ueber der der Schweber jetzt steht.
        else schwebe({x:0,y:0,txt:BB().wettessen?"+"+wettessenWuerstchenText(wettessenWuerstchen(r.punkte)):"+"+r.punkte,life:1,crit:versuchBig,_teilnehmer:u.id});
      }
      // KUEHNER VERSUCH — PUNKTESIEG!/VERLETZT!-Pops: aus demselben Grund wie der kg/X-
      // Schweber oben jetzt in hebenTickerAmUrteil() (Lampen-Moment), nicht mehr hier.
      // DUELL: statt "X Punkte" die laufende Vorteils-Anzeige — dieselbe Zahl, die auch
      // fuer wert() zaehlt, damit Anzeige und Messung nie auseinanderlaufen.
      if(BB().heben){
        // G1 (Fable-Ideen 30.09., Paket 2, Klasse M): Banner einmal je Duell, beim allerersten
        // enthuellten Versuch (Reissen, 1. Versuch) -- `hebenTeamBannerGezeigt` verhindert die
        // doppelte Zeile, weil a und b unabhaengig voneinander enthuellt werden. Reine Anzeige
        // der schon in baueHebenDuelle() gesetzten `u.teamLage` ("offen" zeigt nichts, wie
        // heute). KEIN Spoiler fuer DIESEN Versuch: `u.teamLage` haengt nur an schon
        // ENTSCHIEDENEN frueheren Duellen (hebenTeamLage() liest `k<i`), nie am laufenden.
        if(r.uebung==="reissen"&&r.versuch===1&&!hebenTeamBannerGezeigt.has(u.duellNr)){
          hebenTeamBannerGezeigt.add(u.duellNr);
          if(u.teamLage==="entscheidend"){
            feed(u.side,"ENTSCHEIDUNGSDUELL — Duell "+((u.duellNr??0)+1)+": "+u.n+" gegen "+u.gegnerN
              +" kann die Mannschaftswertung entscheiden. Beide sichern die Eröffnung.",true);
          } else if(u.teamLage==="entschieden"){
            feed(u.side,"Die Mannschaftswertung ist entschieden — Duell "+((u.duellNr??0)+1)
              +" wird für die Tafel gehoben, ohne Rücksicht auf das eigene Risiko.",true);
          }
        }
        // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD SICHTBAR"
        // -- der Poker-Moment am Meldetisch. `r.ansageAlt` ist nur gesetzt, wenn der
        // Duellstand die geplante Ansage DIESES Versuchs tatsaechlich ueberschrieben hat (s.
        // lastFuer()-Kommentar oben); eigene Ticker-Zeile, immer big, derselbe Rang wie der
        // kuehne Versuch direkt darunter. Reine Anzeige: `r.ansageAlt`/`r.kg` stehen schon
        // fest, kein rr(), kein Einfluss auf Wertung. KEIN Spoiler: die Ansage ist die VOR dem
        // Versuch oeffentliche Zielzahl, nicht sein Ausgang (dieselbe Unterscheidung wie beim
        // "laufend"-Kaestchen der Versuchstafel, s. zeichneHeben()).
        if(r.ansageAlt!=null){
          feed(u.side,u.n+" zieht nach: Ansage "+sinclairAnzeige(r.ansageAlt,u.groesse)
            +" kg — geändert auf "+sinclairAnzeige(r.kg,u.groesse)+" kg.",true);
          sfx("gewichtheben","kreide");
          // B4 (Broadcast-Sendungsrhythmus Paket B, 06.10.): GENAU dieser Ton hatte bisher
          // kein visuelles Gegenstueck (Audit-Befund, s. CLAUDE.md-Auftrag Punkt 3) --
          // `hebenKreideKnallBisT` ist ein reiner Simulationszeit-Stempel (buehneT, NICHT
          // jetztMs(), weil dieser Code im selben Takt wie buehneT selbst laeuft), den
          // zeichneHeben() fuer einen kurzen Ring an der Kreidekiste liest. Kein rr(), kein
          // Schreibzugriff auf u.summe/u.runden.
          hebenKreideKnallBisT=buehneT+0.6;
        }
        // Der eigentliche Versuchs-Ticker ("... gueltig/ungueltig" -- das Wort steht woertlich
        // in `r.ereignis`), die KUEHNER-VERSUCH-Ausgangszeilen und die abschliessende
        // "Zweikampf .../NULLWERTUNG"-Zeile verraten alle r.gueltig/r.punktesieg/r.verletzt/
        // u.zweikampf/u.nullwertung -- genau wie der Schweber oben jetzt in
        // hebenTickerAmUrteil() (stepHeben(), Lampen-Moment), NICHT mehr hier an der
        // Enthuellung.
      } else if(BB().duell&&u.verlauf){
        const v=u.verlauf[u.aktuell];
        // GEGNER, GENERISCH FUER ALLE DUELL-DISZIPLINEN (Fix 27.09., Opus-Review
        // Doppel-Feuer): vorher erst weiter unten und nur fuer Fechten berechnet
        // (`fechtGegner`) -- die beiden Gates unten (Vorteil-kippt-Highlight,
        // Brett-entschieden) brauchen denselben Gegner-Verweis aber fuer ALLE drei
        // Duell-Disziplinen (Schach/Fechten/Tennis), nicht nur Fechten. `u.brett` gruppiert
        // die Paare unveraendert seit bauBuehne() (s. dortiger Kommentar), reines Lesen.
        const gegner=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        // DUELLE NACHEINANDER (28.11.): die erste Enthuellung eines Duells kuendigt es an ("Duell 2 von 6: A gegen B").
        // Reine Ticker-Zeile, liest nur `aktuell`.
        if(duellQueueNacheinander&&u.aktuell===0){
          const eigeneSeite=rubberMitglieder(u), andere=gegner?rubberMitglieder(gegner):[];
          if(eigeneSeite.concat(andere).every(x=>x===u||(x.aktuell??-1)<0)){
            const {nr,von}=duellNummer(u);
            const seite0=u.side===0?eigeneSeite:andere, seite1=u.side===0?andere:eigeneSeite;
            const namen=(arr)=>arr.map(x=>x.n).join(" & ")||"—";
            const worteS=duellWorte(BB());
            feed(0,"Duell "+nr+" von "+von+": "+namen(seite0)+" gegen "+namen(seite1)
              +" ("+worteS.brett+" "+((u.brett??0)+1)+").",false,undefined,undefined,undefined,undefined);
          }
        }
        // FUEHRUNGSWECHSEL AM BRETT (Broadcast Runde 2, Vorschlag 1.2, 26.09.): ersetzt
        // `r.punkte>=60` (Speed-Schach 61 von 134 Zeilen, fast jeder zweite Zug -- gemessen,
        // Konzept Abschnitt 4.2) durch den Moment, den ein Zuschauer am Brett tatsaechlich
        // sieht: das Vorzeichen des Vorteils kippt gegenueber dem letzten Zug DIESES
        // Teilnehmers. "Brett entschieden" (unten) und die Fechten-Periode bleiben ohnehin
        // schon immer big, unveraendert.
        //
        // ZWEI FIXES (27.09., Opus-Review-Fund, dieselbe Review wie die Gegen-Gate-Notiz bei
        // "PERIODE BEENDET" unten):
        //
        // 1. ERSTER ZUG OHNE VORGAENGER (falscher Fuehrungswechsel): `u.aktuell>0?...:0`
        // liess `vVorher` beim allerersten Zug (`u.aktuell===0`) auf 0 zurueckfallen -- JEDER
        // von Null verschiedene erste Zug wurde dadurch als "Fuehrung kippt" gewertet, obwohl
        // es noch gar keinen vorherigen Zustand gab, von dem aus sie haette kippen koennen (bis
        // zu 12 Bretter x 2 Seiten = bis zu 24 falsche Highlights in den ersten Sekunden jedes
        // Spiels). Der Vergleich braucht jetzt zwingend einen echten Vorgaenger: `u.aktuell>0`
        // ist Teil der Bedingung selbst, nicht mehr nur ein Default-Wert dahinter.
        //
        // 2. DOPPEL-FEUER (einmal je Seite): `u.verlauf`/`gegner.verlauf` sind exakt gespiegelt
        // (`b.verlauf=verlauf.map(v=>-v)`, s. bauBuehne()-Kommentar) -- ein echter
        // Fuehrungswechsel kippt das Vorzeichen bei BEIDEN Seiten IMMER im selben Zug (Negation
        // aendert nichts an der Kipp-Bedingung), und beide Seiten durchlaufen diesen Zweig fuer
        // denselben Zug separat (REIHENFOLGE oben: `mine[i]` dann `gegner[i]`, Runde fuer
        // Runde) -- ohne Gate markierte das jede Seite unabhaengig als big, macht aus einem
        // Ereignis zwei Highlight-Zeilen. Gate: nur die Seite, deren Gegner DIESE Runde bereits
        // enthuellt hat (`gegner.aktuell>=u.aktuell`), darf big setzen -- die zuerst
        // ankommende Seite sieht das Gate noch geschlossen, nur die zweite sieht es offen, exakt
        // wie beim Gegen-Gate bei "PERIODE BEENDET" unten (dasselbe Muster, hier nur je Zug
        // statt je Periode). Reine Anzeige-Entscheidung -- `v`/`u.verlauf`/`wert()`/`rr()`
        // bleiben unberuehrt.
        // T-N1 DRUCKMESSER (abgeschwaecht, s. tennisDruckStand()/tennisDruckRunde()): genau
        // einmal je Platz und Runde, am selben Gegen-Gate wie BREAK/Fuehrungswechsel -- erst
        // wenn BEIDE Seiten diese Runde enthuellt haben, ist der Stand oeffentlich. Reine
        // Zweitrechnung (Klasse A*), kein rr(), schreibt nur `tennisDruck`. Die Meldungen
        // feuern weiter unten, NACH der "Platz entschieden"-Zeile.
        const tennisDruckJetzt=(BB().tennis&&gegner&&gegner.aktuell>=u.aktuell&&gegner.verlauf)
          ?tennisDruckRunde(u,gegner,BB()):null;
        // TICKER-DOSIS AUS DER WICHTIGKEIT (Papier 3.1 Punkt 3), NUR TENNIS: Fuehrungswechsel
        // und BREAK werden nur noch an grossen Runden (Wichtigkeit >= TENNIS_DRUCK_TICKER) zum
        // Banner -- ein gekippter `vorteil` im zweiten Ballwechsel aendert die Siegchance kaum.
        const tennisGross=!!tennisDruckJetzt&&tennisDruckJetzt.impRunde>=TENNIS_DRUCK_TICKER;
        const vorteilKipptBig=u.aktuell>0
          &&Math.sign(v)!==Math.sign(u.verlauf[u.aktuell-1])
          &&(!gegner||gegner.aktuell>=u.aktuell)
          &&(!BB().tennis||tennisGross);
        // S-F2 -- "DAS LETZTE BRETT ENTSCHEIDET" (Fable-Ideen Buehne-Duell 30.09., Abschnitt 4
        // "S-F2", Paket 1 "Regie & Bild", Klasse A, NUR Speed-Schach -- s. buehneMaxRestPunkte()-
        // Kommentar oben fuer die volle Herleitung der oberen Schranke). Ab Zug 6 prueft dieser
        // Zweig, ob der laufende Rueckstand der zurueckliegenden Seite groesser ist als das, was
        // sie in ihren NOCH NICHT enthuellten Zuegen maximal noch holen kann -- wenn ja, kann
        // dieses Brett die Partie nicht mehr drehen. `u.vizSchachAufgegeben` (auf BEIDEN Seiten
        // des Bretts gesetzt) ist ein reines Anzeige-Flag: zeichneSchach() liest es, um die
        // Kamera-Regie auf den noch offenen Brettern zu halten (s. dortiger Kommentar) --
        // nichts davon fliesst in wert()/rr()/u.summe/u.verlauf/u.vorteil, das Brett wird
        // unveraendert bis zum letzten Zug durchgerechnet (genau wie jedes andere). Gate wie
        // bei `vorteilKipptBig` direkt darueber: nur die Seite, deren Gegner diesen Zugindex
        // ebenfalls schon erreicht hat, darf das Flag setzen und die Meldung feuern -- sonst
        // wuerde jede Seite unabhaengig voneinander pruefen und zweimal feuern. Vor Zug 6 und
        // nach dem letzten Zug (dort gilt "BRETT ENTSCHIEDEN" weiter unten) greift der Zweig
        // nicht.
        // Pruefung in schachVorzeitigFuehrend() (s. dort), geteilt mit schachRemisVorab() -- DUELLE NACHEINANDER, 28.11.
        // BUEHNE MEHR INHALT (29.11.): im Match ueber drei Partien stehen Remis und Partie-Ergebnisse seit bauBuehne() fest
        // (schachMatchAuswerten()); hier werden sie nur beim Enthuellen gemeldet. S-F1/S-F2 gelten nur fuer den Einzelblock.
        const schachMatch=BB().schach&&bnBloecke(BB())>1;
        if(BB().schach&&gegner&&!schachMatch){
          const fuehrend=schachVorzeitigFuehrend(u,gegner,v,BB());
          if(fuehrend){
            u.vizSchachAufgegeben=true; gegner.vizSchachAufgegeben=true;
            feed(0,"Brett "+((u.brett??0)+1)+" vorzeitig entschieden — "+fuehrend.n
              +(duellQueueNacheinander?" liegt uneinholbar vorn.":" liegt uneinholbar vorn, die Kamera bleibt bei den offenen Brettern."),
              buehneBahnGrossDrosseln(true,true),undefined,"entschieden");
          }
        }
        // S-F1 -- REMIS ALS MANNSCHAFTSTAKTIK (Fable-Ideen Buehne-Duell 30.09., Abschnitt 4
        // "S-F1", Klasse B, NUR Speed-Schach -- s. SCHACH_REMIS_AB_ZUG/-SCHWELLE/-TEAM_TOLERANZ-
        // Kommentar oben fuer Herleitung und Kalibrierung aller drei Konstanten). Ab Zug
        // SCHACH_REMIS_AB_ZUG prueft dieser Zweig, ob der laufende Vorteil nahe ausgeglichen ist
        // UND der Teampunktestand (echte Brettpunkte 1/½/0, s. duellBrettPunkte()) unter den
        // BEREITS ENTSCHIEDENEN anderen Brettern (voll enthuellt ODER von S-F2 direkt oberhalb
        // als "vorzeitig entschieden" geflaggt) innerhalb SCHACH_REMIS_TEAM_TOLERANZ beieinander
        // liegt -- "gleichauf" im Sinn von "noch nicht klar abgehaengt", nicht zwingend Ziffer
        // fuer Ziffer identisch (Begruendung der Toleranz: s. Konstanten-Kommentar oben).
        //
        // WARUM "NICHT KLAR ABGEHAENGT" UND NICHT "FUEHRT ODER GLEICHAUF" (Dokument woertlich,
        // aber zweideutig bei zwei Teams): ein Remis braucht IMMER beide Seiten. Liest man den
        // Satz je Seite ("mein Team fuehrt oder liegt gleichauf -> ich nehme das Remis"), ist er
        // fuer die fuehrende Seite IMMER wahr und fuer die zurueckliegende NIE — das Remis haenge
        // dann an nur EINER Zustimmung, obwohl das Dokument an derselben Stelle sagt: "wer
        // zurueckliegt, spielt weiter" (verweigert also die Zustimmung). Symmetrisch gelesen
        // (KEINE Seite darf klar im Nachteil sein, sonst presst sie) bleibt nur ein beidseitig
        // knapper Punktestand — die einzige Lesart, die fuer beide Seiten gleichzeitig zutrifft
        // und damit seitenneutral bleibt (kein `u`/`gegner`-Bias trotz des Enthuellungs-Gates
        // unten, s. dessen Kommentar).
        //
        // `u.schachRemis` (auf BEIDEN Seiten gesetzt) ist das neue Mannschaftswertungs-Flag,
        // gelesen von duellBrettPunkte() (s. dort) -- genau wie bei S-F2 bleiben `u.vorteil`/
        // `u.verlauf`/`u.summe` unangetastet: das Brett wird unveraendert bis zum letzten Zug
        // durchgerechnet (`rr()`/wert() unberuehrt), nur WELCHE Groesse als Brettergebnis fuer
        // die Mannschaftswertung zaehlt, aendert sich. Gate wie bei S-F2/vorteilKipptBig direkt
        // oberhalb: nur die Seite, deren Gegner diesen Zugindex ebenfalls schon erreicht hat,
        // darf pruefen/setzen -- sonst wuerde jede Seite unabhaengig pruefen und doppelt feuern.
        // `u.zeitSieg==null` schliesst ein bereits auf Zeit entschiedenes Brett aus (ein
        // gefallenes Blaettchen ist keine Mannschaftstaktik-Entscheidung); `!u.vizSchachAufgegeben`
        // ist ein reines Sicherheitsnetz (die beiden Schwellen -- "nahe ausgeglichen" hier,
        // "uneinholbar vorn" bei S-F2 -- schliessen sich der Groessenordnung nach ohnehin aus).
        // DUELLE NACHEINANDER (28.11.): die brettlokalen Bedingungen stehen in schachRemisLokal(), der Mannschaftsblick in
        // schachRemisTeamGleichauf(). Laeuft die Warteschlange Brett fuer Brett, sieht der Mannschaftsblick hier einen
        // ANDEREN Stand der uebrigen Bretter als auf der parallelen Zeitachse -- die Entscheidung kommt dann aus
        // `schachRemisPlan` (vorab auf der parallelen Folge gerechnet, schachRemisVorab()), damit die Wertung gleich bleibt.
        if(BB().schach&&gegner&&!schachMatch&&schachRemisLokal(u,gegner,v,BB())){
          const remis=schachRemisPlan?schachRemisPlan.get(u.brett)===u.aktuell:schachRemisTeamGleichauf(u,BB());
          if(remis){
            u.schachRemis=true; gegner.schachRemis=true;
            feed(0,"Brett "+((u.brett??0)+1)+" endet Remis — ausgeglichenes Endspiel"
              +(schachRemisPlan?": beide Seiten sichern den halben Punkt."
                :", und die Mannschaftswertung steht nach den bereits entschiedenen Brettern gleichauf: beide "
                +"Seiten sichern den halben Punkt."),
              buehneBahnGrossDrosseln(true,true),undefined,"remis");
          }
        }
        // TREFFERSTAND (Option 2, s. der grosse Kommentar bei BUEHNE_ART.fechten oben):
        // additiv, nur fuer Fechten befuellt, zaehlt jeden erfolgWort-Durchgang genau
        // einmal. Fliesst nirgends in v/u.vorteil/u.summe oder MOTOREN[...].wert() ein —
        // exakt das u.kuehneVersuche-Muster von Gewichtheben, nur live beim Enthuellen
        // hochgezaehlt statt beim Bauen des Duells.
        if(BB().fechten&&r.ereignis===BB().erfolgWort)u.treffer++;
        // F-F2 -- MENSUR-TREFFER (Paket 3, s. der grosse Kommentar bei `art.fechten` in
        // bauBuehne() oben): eigener, ZUSAETZLICHER Zaehler, bewusst nicht per `else if` an
        // den Zweig direkt darueber gehaengt -- ein Gang kann zugleich ein gelandeter
        // erfolgWort-Treffer UND die Grenzueberschreitung sein, dann zaehlt `u.treffer` beides
        // einzeln, genau wie es `taM`/`tbM` bei der `gefechtSieg`-Berechnung in bauBuehne()
        // schon vorwegnimmt. `r.mensurTreffer` steht bereits vollstaendig fest (bauBuehne()
        // rechnet die ganze Mensur-Simulation vorab durch), hier nur gelesen, kein rr().
        if(BB().fechten&&r.mensurTreffer)u.treffer++;
        const fechtGegner=BB().fechten?gegner:null;
        // VOKABULAR JE DUELL-ART (30.09., duellWorte()-Kommentar oben): Schach/Tennis
        // zeigen weiterhin den laufenden Wert aus `v`/`u.verlauf`, nur das Wort wechselt
        // ("Vorteil" vs. "Punkt"). Fechten zeigt an dieser Stelle GAR KEIN "Vorteil" mehr
        // (weder Wort noch Zahl) — nur noch den Trefferstand, der dort seit F1 (26.09.)
        // ohnehin allein zaehlt; vorher stand "Vorteil +12 · Treffer 3:2" nebeneinander,
        // obwohl der Vorteilswert fuer Fechten keine Anzeigegroesse ist (s. Auftrag).
        // `v`/`u.verlauf`/`wert()`/`rr()` bleiben unberuehrt, nur die ANZEIGE wechselt.
        // BANNER-DOSIS (Audit-Punkt 7, Abschnitt 3.4): vorteilKipptBig() allein war schon
        // selektiv (nur echte Fuehrungswechsel, keine 60-Punkte-Schwelle), lag bei Fechten
        // gemessen aber trotzdem bei 40 % Banner-Sichtzeit / 19 Texten (Messanhang 6.1) --
        // ueber alle 12 Teilnehmer (6 Bahnen) hinweg kippt der Vorteil oft genug, dass die
        // Bahn-uebergreifende Drossel (s. buehneBahnGrossDrosseln oben) denselben Zielband-
        // Effekt wie im Kampf braucht. Gilt genauso fuer Tennis/Schach (derselbe Code-Pfad),
        // nicht nur Fechten. Kein Prioritaets-Bypass: ein gekippter Vorteil ist ein
        // Routine-Ereignis, kein Wendepunkt wie ein entschiedenes Brett (s. dort).
        const worte=duellWorte(BB());
        // TENNIS: der sichtbare Ballwechsel-Stand (dieselbe Zaehlung wie die Duell-Kacheln im Stand oben,
        // tennisRubberPunkte(u,true)) statt des Vorsprungs "Punkt -32", den kein Zuschauer lesen kann (28.11.).
        const tennisStandJetzt=BB().tennis?tennisRubberPunkte(u,true):null;
        const statText=BB().fechten
          ?worte.vort+" "+u.treffer+":"+(fechtGegner?fechtGegner.treffer||0:0)
          :tennisStandJetzt?"Stand "+tennisStandJetzt.eigen+":"+tennisStandJetzt.gegn
          :worte.vort+" "+(v>0?"+":"")+v;
        // TICKER-STUFE (Punkt 8, s. feed()): jeder einzelne Zug/Ballwechsel/Gang ist Routine
        // und steht nur im Protokoll -- im Ticker bleiben die entschiedenen Bretter/Plaetze/
        // Bahnen (big, s.u.), gekippte Vorteile (big) und im Fechten der Treffer selbst, der
        // dort als einziger zaehlt (der Trefferstand ist die Wertung, s. Kommentar oben).
        // KIND NUR NOCH BEI ECHTEM BANNER (T-N1 Ticker-Dosis, 04.10., zuerst nur fuer Tennis
        // gegated): feed() stuft jede Zeile MIT `kind` als "ereignis" ein
        // (tickerZeigt(big||kind?...)) -- weil diese Aufrufstelle `kind` bedingungslos
        // mitgab, griff die "routine"-Stufe hier nie, und jeder einzelne Ballwechsel/Zug/
        // Gang stand im sichtbaren Ticker (Tennis gemessen 04.10.: 145 Zeilen in 1:02,
        // 140/min, 0 nur im Protokoll). Das Gate galt bisher NUR fuer Tennis -- derselbe
        // Code-Pfad bedient aber auch Schach und Fechten, und beide trugen dieselbe Falle
        // unveraendert weiter: Schach 134/134 Zeilen (129,7/min), Fechten 117/117 (72,4/min),
        // in beiden Faellen 0 Zeilen nur im Protokoll (Time-Trial-Broadcast-Paket-Nachbarfund,
        // 07.10., dieselbe kind-Falle wie bei TDM/Breaking/Time-Trial). Jetzt disziplin-
        // uebergreifend: `kind` nur noch, wenn `zeileBig` -- also exakt dann, wenn auch das
        // Banner steht -- sonst undefined. Fuer Tennis unveraendert (zeileBig war die
        // Bedingung schon vorher), fuer Schach/Fechten neu.
        const zeileBig=buehneBahnGrossDrosseln(vorteilKipptBig,false);
        const zugStr=bnBloecke(BB())>1
          ?bnBlockWort(BB())+" "+(bnBlockVon(BB(),u.aktuell)+1)+", "+worte.zug+" "+(bnLokal(BB(),u.aktuell)+1)+"/"+bnBlockN(BB())
          :worte.zug+" "+(u.aktuell+1)+"/"+BB().rundenN;
        feed(u.side,u.n+" — "+r.ereignis+" gegen "+u.gegnerN+
          " · "+statText
          +" ("+worte.brett+" "+((u.brett??0)+1)+", "+zugStr+").",
          zeileBig,undefined,
          zeileBig?(BB().schach?"kippZug":"fuehrungswechsel"):undefined,undefined,undefined,
          BB().fechten&&r.ereignis===BB().erfolgWort?undefined:"routine");
        // T-F1a -- BREAK-BANNER (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F4: "Das im
        // selben Abschnitt vorgeschlagene 'BREAK!'-Banner braucht einen diskreten
        // Punktgewinner -- der existiert erst mit T-F1", s. der T-F4-Kommentar bei
        // zeichneTennis() [Paket 1, 01.10., seither aktualisiert]. Der diskrete
        // Punktgewinner existiert jetzt (`r.punktGewinner`, oben im `art.duell`-
        // Paarungsblock in bauBuehne() gesetzt). "Break" heisst hier: der Rueckschlaeger
        // (die Seite, die laut `r.aufschlag` NICHT aufschlug) gewinnt den Punkt.
        //
        // GATE WIE "FUEHRUNGSWECHSEL AM BRETT"/"PERIODE BEENDET": beide Seiten durchlaufen
        // denselben Zug unabhaengig voneinander (REIHENFOLGE: `mine[i]` dann `gegner[i]`,
        // Runde fuer Runde) -- ohne Gate feuerte die Meldung zweimal (einmal je
        // Seitenperspektive). Nur die Seite, deren Gegner diese Runde ebenfalls schon
        // enthuellt hat (`gegner.aktuell>=u.aktuell`), darf feuern.
        //
        // KEIN EFFEKT AUF erfolg/punkte/rr()/u.summe/u.vorteil/u.verlauf -- reine Textzeile
        // ueber ein bereits in bauBuehne() feststehendes Feld. Gedrosselt wie jeder andere
        // Routine-Wendepunkt der Buehne (buehneBahnGrossDrosseln, kein Prioritaets-Bypass):
        // ohne ein echtes Aufschlag-Handicap im Wurf selbst (bewusst NICHT Teil dieses
        // Pakets, s. PR-Beschreibung) waere ein Break sonst ein Routine-Ereignis auf
        // praktisch jedem zweiten Punkt -- TENNIS_AUFSCHLAG_H mildert das nur als reine
        // Vergleichsgroesse (s. dortiger Kommentar), macht es aber nicht selten genug, um
        // auf die Drossel zu verzichten.
        if(BB().tennis&&r.punktGewinner!=null&&gegner&&gegner.aktuell>=u.aktuell){
          const seite0=u.side===0?u:gegner, seite1=u.side===0?gegner:u;
          if(r.punktGewinner!==r.aufschlag){
            const rueckschlaeger=r.punktGewinner===0?seite0:seite1;
            const aufschlaeger=r.aufschlag===0?seite0:seite1;
            // T-N1 TICKER-DOSIS: Banner nur an einem grossen Ballwechsel ("BREAK zum
            // Matchball" statt Routine bei ~36 % aller Punkte, Papier 3.1 Punkt 3); sonst
            // steht der Break nur noch im Protokoll.
            const breakBig=tennisGross&&buehneBahnGrossDrosseln(true,false);
            feed(0,"BREAK — "+rueckschlaeger.n+" gewinnt den Punkt gegen den Aufschlag von "
              +aufschlaeger.n+" ("+worte.brett+" "+((u.brett??0)+1)+").",
              breakBig,undefined,breakBig?"tennisBreak":undefined,undefined,undefined,
              breakBig?undefined:"routine");
          }
        }
        // PERIODE BEENDET (Option 1, dieselbe Stelle): Zwischenstand alle rundenN/3
        // Gaenge, genau das Reissen/Stossen-Zwischenstand-Muster von Gewichtheben
        // (baueHebenDuelle-Kommentar oben), nur mit drei statt zwei Etappen und rein
        // in der Enthuellung/im Feed — `wert()`/`rezept`/die Erfolgskurve oben lesen das
        // nicht. Die letzte Periode bekommt keinen eigenen Beat, dafuer gibt es direkt
        // darunter schon "BRETT ENTSCHIEDEN".
        if(BB().fechten){
          // NUR EINMAL JE BRETT/PERIODE (Review-Fund PR #928, 14.09.): jedes Brett hat genau
          // eine Seite-0- und eine Seite-1-Haelfte, die unabhaengig durch dieselbe
          // Enthuellungs-Warteschlange laufen -- ohne ein Gate feuerte der Beat zweimal pro
          // Brett/Periode (einmal je Seitenperspektive, Sekundenbruchteile auseinander),
          // inklusive doppeltem Callout-Banner.
          //
          // GEGEN-GATE STATT SEITE-0-GATE (Fix 27.09., Opus-Review): das alte `u.side===0`
          // loeste zwar das Doppel-Feuer-Problem, feuerte dabei aber sofort nach dem Heim-Zug
          // dieser Periode -- BEVOR der Gastfechter seinen eigenen Zug fuer dieselbe Periode
          // geloggt hatte. Die Meldung las dadurch einen veralteten Trefferstand (Beispiel aus
          // der Review: gemeldet "3:2", der wahre Stand in diesem Moment war schon 3:3, weil
          // Krag'Zuls Aktion fuer diese Periode nur noch nicht durchgereicht war). Reine Lese-/
          // Zeitpunkt-Korrektur, KEINE Aenderung an Zaehlweise/RNG: der Beat feuert jetzt erst,
          // wenn der GEGNER diese Periodengrenze ebenfalls schon erreicht hat (`fechtGegner.
          // aktuell` faengt genau das ein) -- das ist zugleich weiterhin das einzige der beiden
          // Seiten-Ereignisse, das feuert (die zuerst ankommende Seite sieht das Gate noch
          // geschlossen, nur die zweite sieht es offen), also weiterhin genau einmal je
          // Brett/Periode, nur jetzt mit dem tatsaechlich vollstaendigen Trefferstand.
          const proPeriode=BB().rundenN/3;
          if((u.aktuell+1)%proPeriode===0&&u.aktuell+1<BB().rundenN){
            const periode=(u.aktuell+1)/proPeriode;
            const gegnerFertig=fechtGegner&&(fechtGegner.aktuell+1)>=periode*proPeriode;
            if(gegnerFertig){
              // Anzeige stabil aus Sicht von Seite 0 aufgebaut, unabhaengig davon, welche
              // Seite hier gerade als zweite ankam und den Beat damit ausgeloest hat --
              // `seite0.treffer`/`seite1.treffer` sind die eigenen, schon fest geloggten
              // Trefferstaende dieser Seiten fuer GENAU diese Periodengrenze (nicht die
              // gerade verarbeitete `u`/`fechtGegner`-Zuordnung, die je nach Seite wechselt).
              const seite0=u.side===0?u:fechtGegner, seite1=u.side===0?fechtGegner:u;
              // KEIN "Vorteil" MEHR IN DIESER ZEILE (30.09., s. duellWorte()-Kommentar
              // oben): Fechten zeigt in der Periodenmeldung nur noch den Trefferstand,
              // denselben Wert, den auch die "BRETT ENTSCHIEDEN"-Meldung und die
              // Wertungstabelle jetzt zeigen.
              // SAMMELBANNER STATT EINZELFEUER (Audit-Punkt 7, Abschnitt 3.4: "zum
              // Periodenende feuern bis zu sechs Banner im selben Tick — nur das letzte ist
              // ueberhaupt sichtbar"). s. fechtPeriodenAnstossen()/fechtPeriodenFlush() oben
              // fuer die volle Begruendung. Im stummen Messpfad (miss-alle-disziplinen.mjs)
              // bricht feed() ohnehin sofort ab (`if(stumm)return;`) -- dort direkt und
              // einzeln wie vor dieser PR aufrufen, damit kein echter Timer ueber das Ende
              // eines stummen Laufs hinaus ueberlebt.
              if(stumm){
                feed(0,"Periode "+periode+" beendet — "+seite0.n+" gegen "+seite1.n+
                  ": Treffer "+seite0.treffer+":"+(seite1.treffer||0)+"."
                  +fechtPeriodenSatz(seite0,seite1,periode,BB().rundenN),true,undefined,"zwischenstand");
              } else {
                fechtPeriodenAnstossen({periode,seite0,seite1,rundenN:BB().rundenN},BB().jeSeite);
              }
            }
          }
        }
        // BRETT ENTSCHIEDEN (Nachtrag, "Matt/Sieg im Schach" aus Abschnitt 4.1): am Ende
        // der Zuege dieses Teilnehmers steht endgueltig fest, ob das Brett gewonnen,
        // verloren oder remis ist — derselbe u.verlauf, den auch die Wertungstabelle
        // (renderWertungTabelle, Spalte "Stand") schon liest, hier nur zusaetzlich als
        // big-Ereignis gemeldet statt nur in einer Tabellenzelle.
        //
        // FECHTEN LIEST `gefechtSieg`, NICHT `v`/`vorteil` (F1, 26.09.): der Trefferstand
        // entscheidet, nicht die Punktdifferenz -- und bei Treffergleichstand faellt die Los-
        // Prioritaet (der `gefechtSieg`-Kommentar bei `art.duell` in bauBuehne()), nie ein
        // echtes Unentschieden. `WERTUNG_DUELL(art)`s "Stand"-Spalte bekommt dieselbe Ausnahme
        // ueber Fechtens eigenes `wertungTabelle` unten, damit Ticker und Tabelle uebereinstimmen.
        // NUR EINMAL JE BRETT (Fix 27.09., Opus-Review-Fund): dasselbe Doppel-Feuer-Problem
        // wie bei "FUEHRUNGSWECHSEL AM BRETT" oben und beim Gegen-Gate von "PERIODE BEENDET"
        // weiter unten -- beide Seiten desselben Bretts erreichen `u.aktuell+1>=rundenN`
        // unabhaengig voneinander (einmal je Seite ihres eigenen letzten Zugs), ohne Gate
        // feuerte "Brett entschieden" deshalb zweimal fuer dasselbe Brett (einmal aus Sicht
        // des Siegers, einmal aus Sicht des Verlierers). Gate: nur die Seite, deren Gegner sein
        // eigenes letztes Runden-Ende ebenfalls schon erreicht hat, feuert -- die zuerst
        // ankommende Seite sieht das Gate noch geschlossen, nur die zweite sieht es offen, also
        // weiterhin genau einmal je Brett. Reine Anzeige-Entscheidung, `v`/`u.gefechtSieg`/
        // `wert()`/`rr()` bleiben unberuehrt.
        // BLAETTCHEN GEFALLEN (Speed-Schach Stufe 1, Konzept 3.2 "Narrativ"): der Zug, in dem
        // die Uhr dieses Spielers 0 erreicht hat, wird enthuellt. `r.flagg` steht nur mit
        // BUEHNE_FLAGS.speedSchachUhr>=1 auf dem Rundeneintrag (s. setz()). Ob es das Brett
        // entscheidet, haengt noch an der Uhr des Gegners — deshalb hier nur der Moment selbst,
        // der Brettentscheid kommt wie immer mit "Brett entschieden" darunter.
        if(BB().schach&&r.flagg){
          feed(u.side,worte.brett+" "+((u.brett??0)+1)+": Blättchen gefallen — "+u.n
            +" überschreitet die Zeit ("+zugStr+", "+statText+").",
            buehneBahnGrossDrosseln(true,true),undefined,"entschieden");
        }
        // BUEHNE MEHR INHALT (29.11.): Remis und Ende einer Partie im Match melden (Zwischenstand je Brett).
        if(schachMatch&&gegner)schachMatchMelden(u,gegner,BB());
        // EIN MASS (0b, 28.11.): Tennis-Doppel ist EIN Rubber -- die Zeile kommt einmal, wenn alle vier Doppelspieler
        // fertig sind, aus Sicht des ersten Doppelspielers der Seite (vorher zwei Zeilen "Platz 5 gewonnen", "Platz 6
        // gewonnen", der Ticker zaehlte 3 Plaetze, die Wertung 2 Rubber). Platz-Ausgang und Zahl aus duellBrettPunkte()
        // und dem sichtbaren Punktestand; Fechten-Remis bei Treffergleichstand statt "Prioritaet".
        const einMassTennis=BB().tennis&&einMassNeu();
        const rubberAlle=einMassTennis?[...rubberMitglieder(u),...(gegner?rubberMitglieder(gegner):[])]:null;
        const rubberFertig=!rubberAlle||rubberAlle.every(x=>x.aktuell+1>=BB().rundenN);
        const rubberSprecher=!einMassTennis||!u.doppel||rubberMitglieder(u).every(x=>x===u||(x.aktuell+1>=BB().rundenN));
        if(u.aktuell+1>=BB().rundenN&&rubberFertig&&rubberSprecher){
          const brettGegnerFertig=!gegner||(gegner.aktuell+1)>=BB().rundenN;
          if(brettGegnerFertig){
            const tennisPkt=einMassTennis?duellBrettPunkte(BB(),u):null;
            const brettText=BB().fechten
              ?(u.gefechtRemis?"unentschieden (Treffergleichstand)"
                :u.gefechtSieg?"gewonnen"+(u.gefechtGleichstand?" (Priorität nach Treffergleichstand)":"")
                             :"verloren"+(u.gefechtGleichstand?" (Priorität gegen ihn nach Treffergleichstand)":""))
              :einMassTennis?(tennisPkt>0.5?"gewonnen":tennisPkt<0.5?"verloren":"unentschieden")
              // AUF ZEIT (Speed-Schach Stufe 1): `u.zeitSieg` entscheidet vor `v` — derselbe
              // Brettentscheid wie duellBrettSieg(), damit Ticker und Stand-Spalte uebereinstimmen.
              :u.zeitSieg!=null?(u.zeitSieg?"auf Zeit gewonnen":"auf Zeit verloren")
              // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- die Partiepunkte entscheiden das Brett.
              :schachMatch?(u.vorteil>0?"gewonnen":u.vorteil<0?"verloren":"unentschieden")
              :(v>0?"gewonnen":v<0?"verloren":"unentschieden");
            // KEIN "(Vorteil +v)" MEHR BEI FECHTEN (30.09.): genau der Widerspruch aus dem
            // Audit ("Brett 3 verloren (Vorteil +124)") -- `v`/`u.verlauf` sind fuer
            // Fechten seit F1 nicht mehr der Massstab, den `brettText` gerade gelesen hat
            // (`u.gefechtSieg`), die Anzeige zeigt hier deshalb den Trefferstand statt v.
            // Schach/Tennis bleiben bei `v`, nur das Wort wechselt (`worte`, s. oben).
            // WENDEPUNKT, NIE UNTERDRUECKT (Audit-Punkt 7): ein entschiedenes Brett ist ein
            // Sieg/Niederlage-Moment fuer diese Bahn, kein Routine-Ereignis -- Prioritaets-
            // Bypass wie First Blood/entscheidend im Kampf, setzt den gemeinsamen Cooldown
            // trotzdem neu (s. buehneBahnGrossDrosseln), damit nicht sofort danach ein
            // Routine-Vorteilskipper hinterherrutscht.
            // TENNIS (28.11.): immer der Ballwechsel-Stand des Platzes (dieselbe Zaehlung wie die Duell-Kachel im Stand),
            // nie mehr "Punkt -32". Nach der alten Regel (EIN MASS "alt") entscheidet der Gesamtvorsprung -- widerspricht
            // er dem Ballwechsel-Stand, sagt die Meldung das ausdruecklich.
            const tennisStand=BB().tennis?tennisRubberPunkte(u,false):null;
            const tennisNachVorsprung=!!tennisStand&&!einMassTennis&&(
              brettText==="gewonnen"?tennisStand.eigen<=tennisStand.gegn
              :brettText==="verloren"?tennisStand.eigen>=tennisStand.gegn:tennisStand.eigen!==tennisStand.gegn);
            const statEnde=BB().fechten
              ?worte.vort+" "+u.treffer+":"+(fechtGegner?fechtGegner.treffer||0:0)
              :tennisStand?"Ballwechsel "+tennisStand.eigen+":"+tennisStand.gegn+(tennisNachVorsprung?", nach Gesamtvorsprung entschieden":"")
              :schachMatch?"Partien "+fmtBrettpunkte(u.matchPunkte??0)+":"+fmtBrettpunkte((gegner&&gegner.matchPunkte)??0)
              :worte.vort+" "+(v>0?"+":"")+v;
            const doppelPartner=einMassTennis&&u.doppel?rubberMitglieder(u).filter(x=>x!==u):[];
            const brettLabel=doppelPartner.length
              ?"Doppel (Platz "+[u,...doppelPartner].map(x=>(x.brett??0)+1).sort((a,b)=>a-b).join("/")+")"
              :worte.brett+" "+((u.brett??0)+1);
            const wer=doppelPartner.length?[u,...doppelPartner].map(x=>x.n).join(" & "):u.n;
            // DUELLE NACHEINANDER (28.11.): nach jedem abgeschlossenen Duell der Mannschaftsstand (buehneStand(), dieselbe
            // Zaehlung wie die Kopfzeile und der Endstand).
            let zwischen="";
            if(duellQueueNacheinander){
              const {nr,von}=duellNummer(u), st=buehneStand();
              zwischen=" Zwischenstand nach Duell "+nr+" von "+von+": "+st.text+" "+buehneEinheitLabel(BB())+".";
            }
            feed(u.side,wer+": "+brettLabel+" "+brettText+" ("+statEnde+")."+zwischen,
              buehneBahnGrossDrosseln(true,true),undefined,brettText.startsWith("unentschieden")?"remis":"entschieden");
          }
        }
        // T-N1 DRUCKMESSER -- MELDUNGEN (s. tennisDruckRunde()). Banner nach Wichtigkeit statt
        // nach Ereignis: Matchball/Abgewehrt/Entscheidungspunkt/Comeback sind selten (gemessen
        // zusammen ~2,3 je Mannschaftskampf) und deshalb wie "Platz entschieden" ungedrosselt
        // (Prioritaets-Bypass, setzt den gemeinsamen Cooldown trotzdem neu); die Zeile fuer
        // einen grossen Ballwechsel ist "normal" (im Ticker, solange das Zeilenbudget reicht).
        if(tennisDruckJetzt){
          for(const m of tennisDruckJetzt.meldungen){
            if(m.big)feed(m.seite,m.txt,buehneBahnGrossDrosseln(true,true),undefined,m.kind);
            else feed(m.seite,m.txt,false);
          }
        }
      } else if(BB().showcase&&u.vizAct){
        // ACT-ZIERDE IM FEED (Konzept Abschnitt 4.2): `r.ereignis` bleibt UNVERAENDERT
        // erfolgWort/failWort -- WERTUNG_AUFTRITT zaehlt Fehlschlaege ueber
        // `r.ereignis===art.failWort` (:15667/:15669), ein act-eigenes Wort an dieser
        // Stelle wuerde die Tabelle brechen. Der Act-Text ist nur Zierde AM Feed, kein
        // zweiter Ereignisname. u.vizAct wird von stepShowcase() einmalig gesetzt (s. dort)
        // -- vor dem ersten stepShowcase()-Durchlauf (erster Frame) faellt dieser Zweig auf
        // den generischen Text im else-Zweig unten zurueck.
        const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct);
        const showMoment=buehneAuftrittBig(u,r,vorherSumme);
        const zier=ACT?ACT.text[r.ereignis===BB().erfolgWort?"erfolg":"fail"]:null;
        feed(u.side,u.n+" — "+(ACT?ACT.label+": "+zier:r.ereignis)
          +" ("+r.punkte+" Punkte, "+(bnBloecke(BB())>1
            ?bnBlockWort(BB())+" "+(bnBlockVon(BB(),u.aktuell)+1)+", Durchgang "+(bnLokal(BB(),u.aktuell)+1)+"/"+bnBlockN(BB())
            :"Durchgang "+(u.aktuell+1)+"/"+BB().rundenN)+").",
          !!showMoment,undefined,showMoment);
      } else if(BB().schatzsuche){
        // TICKER-FEINSCHLIFF (PR 4, Konzept Abschnitt 4/7.2): ispyTickerZeile() baut das
        // Textmuster aus dem Konzept, s. Kommentar dort. `r.ereignis` bleibt UNVERAENDERT
        // erfolgWort/failWort -- dieselbe Zierde-statt-zweites-Ereigniswort-Regel wie beim
        // Showcase-Zweig direkt oberhalb.
        //
        // I6 -- HIGHLIGHT-DOSIS (Broadcast-Optik-Recherche 27.09., Abschnitt 4/I6): `big`
        // blieb bislang nur der geknackte Tresor (`versuchBig`, `r.punkte>=60`, Runde 2 mass
        // dafuer bereits ~7 je Spiel -- "im Rahmen der heutigen 7 je Spiel, also schon gut
        // dosiert"). Zusaetzlich jetzt der FUEHRUNGSWECHSEL (dieselbe Groesse wie I5s
        // Trennsteg/Raumrahmen, `u.summe` je Seite): `vorherSeite` zieht `r.punkte` wieder
        // von der Seite ab, die gerade enthuellt, `nachherSeite` liest den bereits
        // aktualisierten Zustand (u.summe+=r.punkte lief oben schon) -- ein echter Wechsel
        // (nicht bloss "erstmals gepunktet", `vorherSeite`/`nachherSeite` muessen beide
        // eine Seite nennen) markiert die Zeile big. Deckt automatisch auch "der letzte Zug
        // aendert noch die Fuehrung" ab, weil diese Pruefung auf JEDER enthuellten Runde
        // laeuft, auch der letzten. Kein rr(), keine neue Formel -- nur eine weitere
        // Bedingung fuer dasselbe `big`-Flag, das feed() ohnehin schon entgegennimmt.
        const vorherSeite=ispyFuehrungMit(u.side===0?-r.punkte:0,u.side===1?-r.punkte:0);
        const nachherSeite=ispyFuehrungMit(0,0);
        // KNACK-MOTOR V2 (17.11.): Spur-Punkte fliessen jetzt jeden Zug, die Fuehrung kippt bei
        // knappem Stand dadurch staendig -- als grosser Moment zaehlt sie nur noch, wenn ein
        // geknackter TRESOR sie kippt (r.fv==null: alter Motor, unveraendert). Mit jedem Fund
        // als Kipp-Moment lag der Ticker bei 31,9 Zeilen/min (Schranke 30).
        const fuehrungswechsel=vorherSeite!=null&&nachherSeite!=null&&vorherSeite!==nachherSeite
          &&(r.fv==null||(r.ereignis===BUEHNE_ART["i-spy"].erfolgWort&&r.stufe===3));
        // I-5 "DIE FALLAKTE" (Task #42, Klasse A): nur bei einem ENTHUELLTEN Fund (nicht bei
        // einem Fehlschlag) vermerkt und an die bestehende Ticker-Zeile angehaengt -- "die
        // sich mit jedem Fund fuellt". Reine Textzierde wie die ACT-Zierde im Showcase-Zweig
        // oberhalb: `ispyTickerZeile(u,r)` selbst bleibt unveraendert, nur der Anhang ist neu.
        const ispyErfolg=r.ereignis===BUEHNE_ART["i-spy"].erfolgWort;
        if(ispyErfolg)ispyFallakteVermerken(u.side,r);
        const fallakteAnhang=(ispyErfolg&&ispyFallakteStand(u.side))
          ?" — Fallakte "+ispyFallakteStand(u.side):"";
        // TICKER-STUFE (Punkt 8, s. feed()): eine erfolglose Untersuchung ist Routine und steht
        // nur im Protokoll; jeder Fund (Punkte) bleibt im Ticker, solange das Budget reicht.
        // KIND-FALLE (I-Spy-Ticker-Paket, 07.10., dieselbe wie bei TDM/Breaking/Time-Trial/
        // Schach/Fechten/Takeshi): `kind` stand bedingungslos auf "tresor" ODER
        // "fuehrungswechsel" -- nie undefined. feed() stuft jede Zeile mit gesetztem kind
        // immer als "ereignis" ein (big||kind?"ereignis":stufe), unabhaengig vom big-Flag
        // UND vom stufe="routine" direkt darunter -- das liess jede einzelne Untersuchung
        // (Erfolg wie Fehlschlag) ungebremst durch (gemessen 95,4 Zeilen/min, 97 von 99
        // Protokollzeilen im Ticker). Jetzt kind nur noch, wenn tatsaechlich big.
        const ispyBig=versuchBig||fuehrungswechsel;
        feed(u.side,ispyTickerZeile(u,r)+fallakteAnhang,ispyBig,undefined,
          ispyBig?(versuchBig?"tresor":"fuehrungswechsel"):undefined,undefined,undefined,
          // KNACK-MOTOR V2 (17.11.): Notizen und Akten werden jetzt fast jeden Zug geknackt (der
          // Balken laeuft ueber mehrere Zuege, der Ueberschuss traegt weiter) -- sie stehen nur
          // noch im Protokoll, sonst sprengt der Ticker die 30 Zeilen/min (verify-i-spy-ticker-
          // paket-07-10.mjs: 34,7/min mit Akten). Tresore, grosse Momente und jeder Schubser-
          // Treffer bzw. jedes Foul bleiben sichtbar.
          (r.ereignis===BUEHNE_ART["i-spy"].erfolgWort&&(r.fv==null||(r.stufe||1)>=3))||ispyBig
            ||(r.schubs&&r.schubs.rolle==="taeter"&&(r.schubs.ausgang==="treffer"||r.schubs.ausgang==="foul"))
            ?undefined:"routine");
        // AM ENDE DER ENTHUELLUNG (Konzept: "am Ende blendet der Ticker [...] ein"): die
        // generische Enthuellungs-Warteschlange (s. Kopfkommentar bei BUEHNE_ART["i-spy"])
        // hat hier ihren letzten Eintrag ausgegeben -- `buehneZeiger` wurde bereits oben
        // (vor diesem ganzen if/else) inkrementiert, `>=buehneQueue.length` ist deshalb schon
        // jetzt wahr, nicht erst einen Frame spaeter. Zwei zusaetzliche, rein narrative
        // Zeilen -- eine je Seite -- NACH der letzten regulaeren Ticker-Zeile, kein Einfluss
        // auf `done`/u.summe/MOTOREN["i-spy"].wert().
        if(buehneZeiger>=buehneQueue.length){
          feed(0,"Team Heim löst den Fall: "+ispyFallakteSatz(0)+".",false);
          feed(1,"Team Gast löst den Fall: "+ispyFallakteSatz(1)+".",false);
        }
      } else if(BB().gauntlet){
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
          +(r.tt?" (Gang "+r.gang+", "+TT.waffen[r.waffe].name+" "+r.anschlagNr+"/"+r.phasenN+")."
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
      } else if(BB().duett){
        // EISKUNSTLAUF-ELEMENTNAME STATT "Durchgang X/Y" (E0, Buehne-Auftritt-Konzeptreview
        // 26.09., Abschnitt 2.4): reiner Textersatz -- `r.ereignis`/`r.punkte`/
        // `buehneAuftrittBig()` bleiben exakt dieselben Werte wie im generischen else-Zweig
        // unten (Wettessen), nur die BESCHRIFTUNG des Elements und eines Fehlschlags aendert
        // sich. `r.knapp` kommt unveraendert aus demselben rr()-Wurf wie `r.ereignis`
        // (bauBuehne(), s. dortiger Kommentar) -- kein zweiter Zufallszug, keine neue
        // Erfolgschance. Sprungelemente unterscheiden Sturz (deutlich) von "unterdreht/Hand
        // am Eis" (knapp); Pirouette/Schritte/Choreo heissen im Fehlschlag NIE "stürzt" (Review
        // 2.3: ein Fehlschlag bei einer Pirouette ist kein Sturz).
        const bb=BB(), element=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
        let ereignisText=r.ereignis;
        if(r.ereignis===bb.failWort){
          ereignisText=element.typ==="sprung"
            ?(r.knapp?"unterdreht, Hand am Eis":bb.failWort)
            :(element.typ==="pirouette"?"verliert die Zentrierung":"stolpert");
        }
        const duettBig=buehneAuftrittBig(u,r,vorherSumme);
        // E-B4, AUSWAHL SCHRITT 1 (Broadcast-Optik Buehne-Auftritt 27.09.): "das Element, an
        // dem buehneAuftrittBig() fuer dieses Paar gefeuert hat" -- woertlich derselbe Wert,
        // der auch die Ticker-Zeile hier als big markiert, nur zusaetzlich auf dem Partner
        // gemerkt (kuerBerechneReplay() unten liest es beim Rollenwechsel in "kiss"). Feuert
        // die Regel mehrfach fuer dasselbe Paar, gewinnt das LETZTE Element -- deterministisch,
        // kein rr().
        if(duettBig)u.vizBigIdx=u.aktuell;
        // TICKER-STUFE (Punkt 8, s. feed()): ein sauber gestandenes Element ist Routine (gut
        // 60 % aller Eiskunstlauf-Zeilen) und steht nur im Protokoll; Fehler/Stuerze bleiben
        // im Ticker, big-Elemente sowieso.
        feed(u.side,u.n+" — "+element.name+" — "+ereignisText
          +" ("+r.punkte+" Punkte, Element "+(u.aktuell+1)+"/"+bb.rundenN+").",
          !!duettBig,undefined,
          // STURZ statt PATZER (C3): nur ein deutlich verpatzter SPRUNG ist ein Sturz --
          // dieselbe Unterscheidung wie `ereignisText` oben ("unterdreht" ist keiner).
          duettBig==="patzer"&&element.typ==="sprung"&&!r.knapp?"sturz":duettBig,
          undefined,undefined,
          r.ereignis===bb.erfolgWort?"routine":undefined);
      } else {
        // GILT FUER WETTESSEN, die letzte verbleibende Auftritt-Buehne ohne eigenen Zweig
        // oben.
        //
        // PR 3 (Uebersichts-Paket 03.11., "Callout-Dosis"): KEIN Einzel-Banner je Esser mehr.
        // buehneAuftrittBig() feuerte hier je Esser und ohne Drossel ("Fuehrender pausiert" bei
        // 60 % Erfolgschance in vier von zehn Minuten, dazu jeder Fuehrungswechsel innerhalb des
        // Ticks). Jetzt sammelt die Gruppen-Schleife ALLE Esser der Minute in wettBuendel, und
        // wettessenMinuteBewerten() (s. stepWettessen()) bewertet die Minute danach als Ganzes:
        // Minutenbilanz (W-B5), hoechstens ein Banner (Fuehrungswechsel ueber die ganze Minute
        // oder Bestmarke), gedrosselt und verzoegert. buehneAuftrittBig() bleibt fuer Showcase/
        // Eiskunstlauf unveraendert.
        // MAUER-ZEILE (Wettessen K1, Konzept K4): `r.mauerNeu` steht nur mit
        // BUEHNE_FLAGS.wettessenMauer>=1 auf dem Rundeneintrag (s. wettessenMauerRunden()) -- die
        // erste Minute, die dieser Esser hinter seiner Mauer beginnt. Reine Ablesung, kein rr().
        // PR 2: die ERSTE Mauer jeder Seite ist ein Banner (kind "mauer", Titel MAUER) --
        // hoechstens zwei je Spiel; jede weitere bleibt Tickerzeile. PR 3: auch dieses Banner
        // laeuft durch die Drossel (sonst kollidierte es mit einem Fuehrungswechsel derselben
        // Minute). KEIN Spoiler: `fuell>K` wurde mit den schon GEZEIGTEN Minuten erreicht.
        if(r.mauerNeu){
          const ersteDerSeite=!wettessenMauerBannerSeite[u.side];
          wettessenMauerBannerSeite[u.side]=true;
          const big=ersteDerSeite&&buehneBahnGrossDrosseln(true,false);
          feed(u.side,"Mauer! "+u.n+" ist voll (Minute "+(u.aktuell+1)+") — ab jetzt isst nur noch der Wille"
            +(u.haltung&&u.haltung!=="gleichmaessig"?" ("+(u.haltung==="sprint"?"Sprint":"Schlussspurt")+")":"")+".",
            big,undefined,big?"mauer":undefined);
        }
        wettBuendel.push({u,r});
      }
      } // Ende der Gruppen-Schleife (S3, Wettessen) -- s. Kommentar oben.
      // W-B5/PR 3: EINE Bewertung fuer alle in diesem Tick gesammelten Esser (eine ganze
      // Minute, s. buehneGruppenGroesse-Kommentar oben) -- reine Ablesung bereits geschriebener
      // u.summe/runden[]-Werte, kein rr(), keine Wirkung auf die Wertung.
      if(wettBuendel.length)wettessenMinuteBewerten(wettBuendel);
      buehneAkt=BB().rundenDauer;
    }
    buehnenBewegung(dt);
    // WEG C PARALLEL (Stufe 3, Flag 10): die Warteschlange ist leer (keine Hantel-Enthuellung),
    // das Ergebnis steht seit bauBuehne() fest. Im Live-Spiel haelt die laufende Szene `done`
    // zurueck, bis die Schicht gezeigt ist. Ohne Szene (jedes andere Flag, jeder Messlauf)
    // unveraendert.
    // WETTESSEN (Uebersichts-Paket 03.11., PR 1): die letzte Minute wird erst ZU ENDE GEZAEHLT
    // (buehneAkt laeuft nach der letzten Gruppen-Enthuellung noch rundenDauer Sekunden ab),
    // bevor `done` faellt -- vorher fiel es im Tick der letzten Enthuellung, die zehnte Minute
    // sprang als Ganzes auf die Tafeln, "LETZTE MINUTE" und der 10..1-Countdown liefen eine
    // Minute zu frueh. Reine Anzeigezeit: jeder runden[]-Eintrag ist laengst gerechnet, kein rr(),
    // Seiten/Boxscore bleiben byte-identisch (spieleBuehneAuftritt-Vergleich, s. PR-Abnahme).
    if(buehneZeiger>=buehneQueue.length&&!(SANDSACK_PAR_SZENE&&!SANDSACK_PAR_SZENE.fertig)
      &&!(BB().wettessen&&buehneGruppenGroesse>1&&buehneAkt>0))done=true;
  }

  // BEWEGUNGS-EINSTIEGSPUNKT (PR 0, Opus-Plan Abschnitt 3.3). Der Dispatcher ist absichtlich
  // leer, bis Ziel-PRs stepKuer()/stepCypher() liefern — das typeof-Wachterschutz macht
  // seine Abwesenheit zu einem stillen No-Op statt zu einem ReferenceError.
  //
  // Eine buehnenBewegung-Implementierung darf ausschliesslich neue, praesentationale Felder
  // auf `u` schreiben (Praefix `viz`), niemals `u.summe`, `u.runden`, `u.aktuell`,
  // `u.vorteil`, `u.zweikampf`, `u.lunge`, `buehneAkt`, `buehneZeiger`, `done`. Sie darf
  // niemals `rr()` aufrufen — `rr()` (`:13913`) ist ein linearer Kongruenzgenerator mit
  // EINEM globalen Zustand; ein zusaetzlicher Zug daraus verschiebt jede spaetere Ziehung
  // und aendert damit die Rangtreue jeder Buehnen-Disziplin. Wer Streuung braucht, nimmt
  // einen reinen Hash aus `u.id`. disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen
  // diese Funktion mit — die Rangtreue-Neutralitaet ist deshalb keine Hoeflichkeit, sondern
  // Bedingung.
  function buehnenBewegung(dt){
    const art=BB();
    // SANDSACK-FINALE VORSCHAU (Paket 2, Task #58): exklusiv auf `sandsackVorschauAktiv`
    // gegated (s. Kopfkommentar bei stepSandsackVorschau oben) -- bei jedem echten Spielstand
    // false, dann erreicht dieser Zweig stepHeben() direkt darunter unveraendert.
    // WEG C PARALLEL (Stufe 3): die Flag-10-Schicht im echten Spiel. Nur mit gebauter Szene
    // (Live-Pfad, s. build()) — bei jedem anderen Flag und in jedem Messlauf ist sie null.
    if(art.heben && SANDSACK_PAR_SZENE){ stepSandsackParSzene(dt); return; }
    if(art.heben && sandsackVorschauAktiv && typeof stepSandsackVorschau==="function"){ stepSandsackVorschau(dt); return; }
    if(art.duett && typeof stepKuer==="function"){ stepKuer(dt,art); return; }   // Ziel 2
    // B2/B3 (Broadcast-Optik-Recherche 27.09.): stepGauntletHp() laeuft NUR fuer den
    // Gauntlet (art.gauntlet) direkt nach stepCypher() mit -- dieselbe reine Anzeige-
    // Buchfuehrung wie stepSchach()s Uhr, kein zweiter Dispatcher-Zweig noetig.
    if(art.cypher && ttBauteAktiv){ stepTagTeam(dt); return; }
    if(art.cypher && typeof stepCypher==="function"){ stepCypher(dt,art); if(art.gauntlet&&typeof stepGauntletHp==="function")stepGauntletHp(dt); return; } // Ziel 4
    // VORAB ANGELEGT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 7.1, Kollision
    // 1): drei spaetere Ziel-PRs (Gewichtheben, Speed-Schach, Fechten) haetten sonst alle
    // dieselbe Dispatcher-Zeile angefasst. Mit den drei Zweigen hier liefert jede dieser
    // PRs nur noch ihre eigene Funktion, keine Aenderung mehr an dieser Stelle.
    if(art.heben && typeof stepHeben==="function"){ stepHeben(dt,art); return; }     // Ziel 1
    if(art.schach && typeof stepSchach==="function"){ stepSchach(dt,art); return; }  // Ziel 5
    if(art.fechten && typeof stepFechten==="function"){ stepFechten(dt,art); return; } // Ziel 10
    // TENNIS (Feinschliff-Recherche 21-09, M2): dasselbe typeof-Waechter-Muster wie die vier
    // Zweige oberhalb. stepTennis() liest u.aktuell/u.runden NUR (nie geschrieben) und setzt
    // ausschliesslich neue, praesentationale viz*-Felder (vizSchlag*) -- Vertrag wortgleich zu
    // stepFechten(), s. Kommentar bei stepTennis() weiter unten.
    if(art.tennis && typeof stepTennis==="function"){ stepTennis(dt,art); return; }
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.b): dasselbe
    // typeof-Waechter-Muster wie die fuenf Zweige oberhalb. stepWettessen() liest den
    // failWort/erfolgWort-Ausgang jedes frisch enthuellten Durchgangs und schreibt
    // ausschliesslich neue, praesentationale viz*-Felder (vizEss*) — Vertrag wortgleich zu
    // stepFechten(), s. Kommentar bei stepWettessen() weiter unten.
    if(art.wettessen && typeof stepWettessen==="function"){ stepWettessen(dt,art); return; }
    // SHOWCASE (PR S0, Talentshow-Konzept 17.09.): dasselbe typeof-Wachterschutz-Muster wie
    // die fuenf Zweige oberhalb. stepShowcase() setzt in dieser PR nur einmalig u.vizAct
    // (s. dort) -- keine Bewegung, kein sichtbarer Unterschied zum bisherigen No-Op.
    if(art.showcase && typeof stepShowcase==="function"){ stepShowcase(dt,art); return; }
    // I-SPY (PR 3, Buehnenbild/Bewegung/Lupe, Konzept 5.2): dasselbe typeof-Waechterschutz-
    // Muster wie die sechs Zweige oberhalb. stepSchatzsuche() liest ausschliesslich
    // u.aktuell/u.runden[u.aktuell]/buehneAkt/u.lunge/u.id und schreibt ausschliesslich
    // neue, praesentationale viz*-Felder (vizPhase/vizX/vizY/vizJubelT/...) -- Vertrag
    // wortgleich zu stepFechten()/stepTennis(), s. Kommentar bei stepSchatzsuche() weiter
    // unten.
    if(art.schatzsuche && typeof stepSchatzsuche==="function"){ stepSchatzsuche(dt,art); return; }
  }

