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

  // ================== EISKUNSTLAUF: KUER-BEWEGUNGSMASCHINE (stepKuer, Ziel 2) ==================
  // Opus-Plan 10.09. ("opus-plan-feinschliff-vier-disziplinen-09-10.md" Abschnitt 5.1).
  // Angeschlossen ueber buehnenBewegung() oben, exklusiv auf art.duett gegated
  // (BUEHNE_ART.eiskunstlauf — kein anderer Buehnen-Achter traegt dieses Flag, s. Kommentar
  // dort). DER VERTRAG AUS PR 0 GILT HIER WOeRTLICH: diese Funktion schreibt AUSSCHLIESSLICH
  // neue, praesentationale viz*-Felder auf `u`, NIEMALS u.summe/u.runden/u.aktuell/
  // u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done, und ruft NIEMALS rr() auf —
  // disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen sie mit jedem Frame mit.
  //
  // SPOTLIGHT STATT GEDRAENGE (13.09.). Bis hierher fuhren ALLE sechs Paare gleichzeitig
  // ueber die Flaeche — Chris: "aktuell bewegen sie sich zwar viel, aber ich weiss nicht ob
  // alle gleichzeitig sinnvoll ist". Im echten Eiskunstlauf ist die ganze Startgruppe nur
  // im sechsminuetigen Aufwaermen gemeinsam auf dem Eis; danach laeuft JEDES PAAR SEIN
  // PROGRAMM ALLEIN, die uebrigen warten ausserhalb (ISU-Format, Quellen in
  // docs/design/eiskunstlauf-startreihenfolge-spotlight-recherche-13-09.md Abschnitt 3).
  // Dieselbe strukturelle Korrektur, die stepCypher() Breaking schon gebracht hat ("in einem
  // echten Cypher tanzt IMMER GENAU EINER in der Mitte, der Rest steht im Ring"). Jeder
  // Teilnehmer traegt dafuer eine ROLLE (u.vizRolle: kuer / warte / kiss / weg), die sich
  // allein aus der Startgruppe und dem Stand der Warteschlange ergibt — s. kuerStartliste()
  // und kuerAktiveGruppe() unten. Die Reihenfolge selbst baut bauBuehne() (dortiger
  // Kommentar "STARTREIHENFOLGE"); hier wird sie nur GELESEN.
  //
  // GRUNDFAHRT: eine Lissajous-Figur (x=cx+a*sin(w1*t+phi), y=cy+b*sin(w2*t)), deren
  // Parameter phi/w1/w2 DETERMINISTISCH aus einer Paar-ID gehasht werden (kuerHash(), kein
  // rr()!) — dieselbe Grundidee wie eiskunst.tsx:80-109 (dort hash(t.code) fuer die
  // React-Buehne), hier zum ersten Mal auch im Motor. Beide Partner eines Duetts teilen
  // dieselbe Grundkurve (Paar-ID = die kleinere der beiden u.id, symmetrisch fuer beide
  // Partner berechenbar) und stehen mit festem Seitenversatz nebeneinander darauf (s.
  // u.vizVersatz unten). Das `t` darin ist seit 13.09. NICHT mehr die globale `buehneT`,
  // sondern u.vizBahnT — eine eigene Uhr je Paar, die bei einem Halt stehenbleibt; das ist
  // der Kern der Sturz-Teleport-Behebung, s. Kommentar bei KUER_TEMPO unten. Ein Solo-Rest
  // (ungerade Feldgroesse, s. bauBuehne()-Kommentar "FRAGE A") hat keinen Partner und faehrt
  // seine eigene Kurve allein (paarId=eigene u.id, eigenR=0).
  //
  // ELEMENTE: sobald stepBuehne() einen Durchgang enthuellt (u.aktuell zaehlt hoch — hier
  // NUR gelesen, nie geschrieben; u.vizAktuell haelt den zuletzt GESEHENEN Wert fest, damit
  // der Uebergang genau einmal pro Durchgang ausgeloest wird), wechselt vizPhase in ein
  // Element: pirouette/hebung/wurf nach u.aktuell%3 — deterministisch, kein Zufall. Erfolg/
  // Fehlschlag kommen direkt aus u.runden[u.aktuell].ereignis gegen art.erfolgWort/
  // art.failWort — genau die Unterscheidung, die zeichneBreaking() (oben) fuer sich schon
  // liest. Ein Fehlschlag ueberschreibt das Element optisch mit vizSturz (liegen bleiben,
  // dann weiterfahren) statt es sauber zu zeigen.
  function kuerHash(id,salt){
    const x=Math.sin(id*12.9898+salt*78.233+4.1)*43758.5453;
    return x-Math.floor(x);
  }
  // Eisflaeche fuer die ZEICHNUNG des Ovals (bodenEis() oben) — unveraendert, das Eis
  // behaelt seine Groesse. Die BEWEGUNG laeuft seit dem Spotlight-Umbau (13.09.) nicht
  // mehr auf dieser Flaeche, sondern auf der engeren kuerBahn() direkt darunter.
  function kuerFlaeche(){
    return {cx:W*0.5, cy:H*0.5, ax:W*0.35, ay:H*0.28};
  }
  // ---- SPOTLIGHT-GEOMETRIE (13.09.) ------------------------------------------------
  // DREI ZONEN auf derselben, unveraenderten Eisflaeche, alle aus EINER Stelle, damit
  // Bewegung (stepKuer) und Zeichnung (zeichneDuett) nie auseinanderlaufen — dasselbe
  // Prinzip, das kuerFlaeche() schon fuer Eisoval und Kufenbahn durchhaelt.
  //
  //   kuerBahn()   — die Kuerbahn des GERADE laufenden Paares (Mitte-rechts vom Eis).
  //   kuerWarte()  — Startbereich an der Bande: die Paare, die noch nicht dran waren.
  //   kuerKiss()   — "Kiss and Cry": das Paar, das eben fertig ist, wartet auf die Wertung.
  //
  // WARUM DIE BAHN OBEN NICHT WEITER HOCHREICHEN DARF. Chris, 13.09.: "das embedded ist
  // genau ueber den charakteren die duerften sich nicht darueber bewegen". Ueber der
  // Leinwand liegt ein HTML-Overlay — der Broadcast-Bug (.bbug, battle-mode.html/.css,
  // top:8px, rund 47 Anzeige-Pixel hoch) und, auf derselben Hoehe, der zentrierte
  // .bbugcallout. Weil die Leinwand responsiv skaliert (canvas{width:100%}, intern
  // 1240x470), belegen diese FESTEN CSS-Pixel je nach Darstellungsbreite immer mehr
  // LEINWANDHOEHE. Nachgemessen (Playwright, .bbug-Unterkante in Leinwand-Anteilen):
  //
  //     Fenster 1300px -> Leinwand 1242px -> Bug bis 10,0 % H
  //     Fenster 1024px -> Leinwand  966px -> Bug bis 12,9 % H
  //     Fenster  820px -> Leinwand  762px -> Bug bis 16,4 % H
  //     Fenster  600px -> Leinwand  542px -> Bug bis 23,0 % H
  //     Fenster  420px -> Leinwand  362px -> Bug bis 44,3 % H
  //
  // Das deckt sich mit dem, was der CSS-Kommentar bei .bahnhud (Staffel-HUD) schon als
  // getesteten Platzbedarf festhaelt ("15% Leinwandhoehe raeumt dem Bug in jeder
  // getesteten Groesse Platz") — und zeigt zugleich, dass es darunter noch enger wird.
  //
  // DIE ALTE BAHN (kuerFlaeche) reichte bis H*0.22, und Sprite-Koepfe stehen ~35 px, die
  // Schwebetexte bis 50 px UEBER dem Fusspunkt. Im Vorher-Beleg landete das
  // "DUETT"-Etikett bei y≈46 und ein "+111"-Schweber bei y≈47 — exakt auf der Unterkante
  // des Bugs (gemessen 47,2). Genau die Ueberlappung, die Chris beschreibt.
  //
  // JETZT: Bahn ab H*0.50-H*0.145 = H*0.355, Sprite-Kopf damit ab H*0.281; oberster
  // Warteplatz H*0.335, Kopf ab H*0.261. Beides bleibt bis hinunter zu einem 600-px-
  // Fenster ueber dem Bug. Die Schwebetexte bekommen in zeichneDuett() zusaetzlich eine
  // harte Obergrenze bei H*0.27, weil sie als einzige Beschriftung nach OBEN wandern.
  // Bei 420 px Fensterbreite frisst der Bug 44 % der Leinwandhoehe — dort hilft keine
  // Geometrie mehr, das ist ein CSS-Thema des Overlays selbst und nicht Sache der Kuer.
  function kuerBahn(){
    return {cx:W*0.54, cy:H*0.50, ax:W*0.168, ay:H*0.145};
  }
  // Warteplatz Nummer `slot` (0 = als naechstes dran) an der rechten Bande, von oben nach
  // unten. Bei sechs Startgruppen warten hoechstens fuenf, der unterste Platz liegt damit
  // bei H*0.335+4*H*0.082 = H*0.663 und bleibt ueber dem Kiss-and-Cry (H*0.755).
  function kuerWarte(slot){
    return {x:W*0.875, y:H*0.335+Math.min(Math.max(slot,0),4)*H*0.082};
  }
  function kuerKiss(){
    return {x:W*0.875, y:H*0.755};
  }
  const KUER_ELEMENT_DAUER=1.4, KUER_STURZ_DAUER=1.0;
  // ================== E0: DER KUER-BAUPLAN (Buehne-Auftritt-Konzeptreview 26.09., Abschnitt
  // 2.4) ==================
  // ERSETZT DIE MODULO-BESCHRIFTUNG. Vorher war das "Element", das dem Zuschauer angezeigt
  // wurde, nur `["pirouette","hebung","wurf"][u.aktuell%3]` (:16300 vor dieser PR) -- ein
  // Zaehler-Rest, kein Kuerplan, und ohne echten Elementnamen im Feed. `art.rundenN:12` trifft
  // laut Review schon die reale Groessenordnung einer Senioren-Kuer (sieben Sprungelemente,
  // drei Pirouetten, eine Schrittfolge, eine Choreosequenz), nur die BESCHRIFTUNG bildete das
  // bisher nicht ab. KUER_ELEMENTE ist deshalb ein fester Bauplan mit zwoelf Eintraegen, in
  // genau dieser Zaehlung (7/3/1/1) und einer plausiblen Reihenfolge (Review-Beispiel: Sprung,
  // Sprung, Pirouette, Sprung, Schritte, Sprung | Sprung, Pirouette, Sprung, Sprung, Choreo,
  // Pirouette) -- REIN DEKORATIV: `typ`/`name` steuern nur die Beschriftung im Feed (unten,
  // "EISKUNSTLAUF-ELEMENTNAME") und `pose` nur, welches u.vizPhase stepKuer() fuer dieses
  // Element setzt (s. Aufrufstelle) -- "pirouette"/"wurf" sind dieselben zwei Zeichen-Posen
  // wie vorher (Drehung bzw. Sprungbogen in zeichneDuett()), "schritte"/"choreo" sind neue
  // Werte ohne eigene Sonderzeichnung (fallen auf die normale Gleitpose zurueck, passend zu
  // Schrittfolge/Choreo, die im echten Sport kein einzelner Sprung-/Spinmoment sind). Nichts
  // davon beeinflusst `rezept`/`rr()`/`punkte`/`ereignis` -- diese bleiben exakt der
  // generische Durchgangs-Wurf aus bauBuehne() (s. dort), unveraendert.
  // KUERZEL (Broadcast-Optik Buehne-Auftritt 27.09., E-B1): die ISU-Kurzschreibweise je
  // Element, wie sie der technische Kampfrichter ausruft -- REIN DEKORATIV wie `name`/`pose`
  // oben, geht in keine Formel/kein rr() ein. Wird auf dem Eis ueber dem Punkte-Schweber und
  // in der Elementkasten-Legende gelesen (s. dortige Kommentare).
  const KUER_ELEMENTE=[
    {typ:"sprung",    name:"Doppelaxel",           pose:"wurf",      kuerzel:"2A"},
    {typ:"sprung",    name:"Dreifachlutz",         pose:"wurf",      kuerzel:"3Lz"},
    {typ:"pirouette", name:"Standpirouette",       pose:"pirouette", kuerzel:"SSp"},
    {typ:"sprung",    name:"Dreifachflip",         pose:"wurf",      kuerzel:"3F"},
    {typ:"schritte",  name:"Schrittfolge",         pose:"schritte",  kuerzel:"StSq"},
    {typ:"sprung",    name:"Dreifachrittberger",   pose:"wurf",      kuerzel:"3Lo"},
    {typ:"sprung",    name:"Dreifachtoeloop",      pose:"wurf",      kuerzel:"3T"},
    {typ:"pirouette", name:"Sitzpirouette",        pose:"pirouette", kuerzel:"SSp"},
    {typ:"sprung",    name:"Dreifachsalchow",      pose:"wurf",      kuerzel:"3S"},
    {typ:"sprung",    name:"Kombinationssprung",   pose:"wurf",      kuerzel:"3Lz+2T"},
    {typ:"choreo",    name:"Choreosequenz",        pose:"choreo",    kuerzel:"ChSq"},
    {typ:"pirouette", name:"Kombinationspirouette",pose:"pirouette", kuerzel:"CCoSp"}
  ];
  // STURZ VS. WACKLER (dieselbe Review, Abschnitt 2.4, E0 zweiter Teil): der Anteil der
  // Fehlschlagzone (zwischen der Erfolgsschwelle `erfolg` und 1), der noch als "knapp
  // daneben" (Wackler) statt "deutlich daneben" (Sturz) gilt -- s. bauBuehne()s Durchgangs-
  // schleife, Kommentar dort. Kalibriert auf den in der Review genannten Zielsplit (aus
  // vormals ~47% "stuerzt" werden rund 30% Wackler + 15% Stuerze); reiner Anzeigewert, geht
  // in keine Punkteformel und keinen weiteren rr()-Aufruf ein.
  const KUER_KNAPP_ANTEIL=0.65;
  // ================== DER STURZ-TELEPORT UND SEINE BEHEBUNG (13.09.) ==================
  // Chris, woertlich: "wenn caraktere fallen teleportieren sie sich dann weiter obwohl sie
  // ja am selben punkt bleiben muessten eigentlich."
  //
  // BEFUND, NACHGESTELLT UND BESTAETIGT. zielX/zielY waren eine reine Funktion der GLOBALEN
  // Buehnenuhr `buehneT` (Math.sin(w1*buehneT+phi)). Die Uhr laeuft weiter, WAEHREND ein
  // Laeufer stuerzt und deshalb absichtlich auf der Stelle bleibt (`haeltStelle` — das ist
  // NICHT der Fehler, das ist gewollt und bleibt). Der Fehler stand in der Zeile danach:
  //
  //     else if(!haeltStelle){ nx=zielX; ny=zielY; }
  //
  // — ein unbedingter Sprung auf den Punkt, an den die Kurve inzwischen weitergelaufen ist,
  // ohne jede Zwischenstufe. Genau das sieht man als Teleport, und zwar in dem Moment, in
  // dem der Laeufer wieder aufsteht (nach KUER_STURZ_DAUER = 1,0 s; bei bis zu 76 px/s
  // Bahngeschwindigkeit also ein Satz von bis zu 76 px in EINEM Bild).
  //
  // ZWEI BEHEBUNGEN, WEIL EINE ALLEIN NICHT REICHT:
  //
  // 1. EIGENE BAHNUHR JE PAAR (`u.vizBahnT`), die STEHENBLEIBT, solange das Paar haelt.
  //    Damit gibt es die Luecke gar nicht mehr, die der Sprung ueberbrueckt hat: beim
  //    Aufstehen laeuft die Kurve genau dort weiter, wo sie beim Sturz stehengeblieben
  //    ist — buchstaeblich Chris' "muessten ja am selben punkt bleiben". Ein reiner
  //    Tempo-Deckel haette das NICHT geloest: nachgemessen (Playwright-Zustandsabzug,
  //    t=40 s) trieben die beiden Partner eines Paares auf 249 px auseinander, weil
  //    jeder Partner rund die Haelfte der Zeit in einer Pirouette haelt und die Kurve in
  //    dieser Zeit schneller davonlaeuft, als ein gedeckelter Schritt sie wieder einholt.
  //    Die Uhr ist PAARWEISE gemeinsam (beide Partner tragen denselben Wert und sie steht
  //    still, sobald EINER von beiden haelt) — sonst laufen die Uhren der Partner
  //    auseinander und das Duett zerfaellt genauso. Nebenbei ist das die realistischere
  //    Darstellung: im Paarlauf werden Pirouetten nebeneinander gelaufen, und wer stuerzt,
  //    wird vom Partner abgewartet.
  //
  // 2. GEDECKELTER SCHRITT statt Sprung auf den Zielpunkt — das Muster, das vorher nur
  //    fuer die Schlusspose dastand (`Math.min(dist, tempo*dt)` entlang der
  //    Verbindungslinie), jetzt fuer JEDEN Zielpunkt. Auf der Bahn selbst ist es nach
  //    Behebung 1 praktisch ein No-Op (die Kurve wandert je Bild ≤1,3 px bei 60 fps, der
  //    Deckel erlaubt 4,3 px, KUER_TEMPO 260 px/s bei 60 fps — `Math.min` greift nicht,
  //    die Figur sitzt exakt auf zielX/zielY wie vorher); es ist das Sicherheitsnetz
  //    gegen jede kuenftige Quelle
  //    eines Sprungs und zugleich der Weg, auf dem die Spotlight-Rotation ein- und
  //    ausfaehrt.
  //
  // ZAHLEN: 260 px/s liegt weit ueber der schnellsten Stelle der Grundfahrt auf kuerBahn()
  // (ax*w1_max = W*0.175*0.24 ≈ 52 px/s waagerecht, ay*w2_max ≈ 14 px/s senkrecht, plus
  // Partnerversatz 24*0.5 = 12 px/s, zusammen ≤ ~78 px/s) — auf der Bahn greift der Deckel
  // deshalb im Normalfall gar nicht (bei 60 fps wandert das Ziel ≤1,3 px je Bild, erlaubt
  // sind 4,3 px), die Figur sitzt exakt auf zielX/zielY wie vorher. Er greift nur nach
  // einem EINSEITIGEN Halt (ein Partner liegt, der andere faehrt weiter: Rueckstand ≤39 px,
  // aufgeholt in ~0,2 s) und beim Ein-/Auslaufen der Spotlight-Rotation (gut 500 px von der
  // Bande zur Bahn: ~1,9 s, langsam genug, um als Fahrt lesbar zu bleiben, kurz genug, um
  // nicht in die Elemente des naechsten Paares hineinzuragen). EIN Tempo fuer alles — es
  // gibt keinen Fall, in dem zwei verschiedene besser waeren.
  const KUER_TEMPO=260;
  // Wie lange eine Figur beim Element/Sturz tatsaechlich stehen bleibt — kuerzer als die
  // Elementdauer, s. Begruendung bei u.vizHalt in stepKuer().
  const KUER_HALT=0.5;
  // ---- STARTLISTE UND SPOTLIGHT (13.09.) -------------------------------------------
  // Die Startliste ist die Gruppenfolge, in der bauBuehne() die Warteschlange gebaut hat
  // (s. dortigen "STARTREIHENFOLGE"-Kommentar) — hier NUR GELESEN und aus der Reihenfolge
  // des ersten Auftauchens in `buehneQueue` rekonstruiert, damit diese Funktion keine
  // zweite Quelle der Wahrheit aufmacht. Sie kommt auch mit einer nicht gruppierten
  // Warteschlange zurecht (dann steht jede Gruppe eben dort, wo ihr erster Partner zuerst
  // auftaucht) — kein Sonderfall, kein Absturzpfad.
  //
  // ZWISCHENGESPEICHERT, weil sie je Bild gebraucht wird und sich innerhalb eines Spiels
  // nie aendert: der Cache haengt an der Identitaet des buehneQueue-Arrays, das bauBuehne()
  // je Spiel genau einmal neu anlegt.
  let kuerListeCache=null, kuerListeQuelle=null;
  function kuerStartliste(){
    if(kuerListeQuelle===buehneQueue && kuerListeCache)return kuerListeCache;
    const gesehen=new Set(), gruppen=[];
    for(const u of buehneQueue){
      if(!u||gesehen.has(u.id))continue;
      gesehen.add(u.id);
      const p=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN&&!gesehen.has(x.id)):null;
      if(p){ gesehen.add(p.id); gruppen.push([u,p]); } else gruppen.push([u]);
    }
    kuerListeQuelle=buehneQueue; kuerListeCache=gruppen;
    return gruppen;
  }
  // Welche Startgruppe ist gerade im Spotlight? Der zuletzt enthuellte Teilnehmer bestimmt
  // sie — dieselbe Regel, mit der zeichneHeben() sein aktives Duell findet ("das des zuletzt
  // enthuellten Zugs", s. `aktivNr` dort). `buehneZeiger` wird hier ausschliesslich GELESEN;
  // vor der ersten Enthuellung (Zeiger 0) und nach der letzten (Zeiger === Laenge) faellt
  // der Index sauber auf die erste bzw. letzte Gruppe.
  function kuerAktiveGruppe(gruppen){
    if(!buehneQueue.length)return 0;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return 0;
    for(let i=0;i<gruppen.length;i++)if(gruppen[i].indexOf(u)>=0)return i;
    return 0;
  }
  // ---- BESUCHE (E-F1, Paket 1, 30.09.) ----------------------------------------------
  // `kuerStartliste()`/`kuerAktiveGruppe()` oben bleiben UNVERAENDERT und werden weiter von
  // der Tafel/dem Replay/der L-C-Zeile benutzt (zeichneEisStand/kuerZwischenstandZeilen/
  // kuerLC/kuerEisFuehrung/zeichneDuett) -- sie identifizieren ein Paar ueber seine FESTE
  // Identitaet (die Paarzusammensetzung), nicht ueber seine Position in der Warteschlange,
  // und bleiben deshalb auch bei zwei Besuchen je Paar richtig (ein Paar bleibt "Paar 3",
  // egal in welcher Reihenfolge seine beiden Besuche kommen).
  //
  // Die SPOTLIGHT-ROLLE (wer steht gerade auf dem Eis/wartet/sitzt im Kiss & Cry/ist weg,
  // s. Durchgang 1/3 in stepKuer()) kann sich darauf dagegen NICHT mehr verlassen: ohne
  // E-F1 betritt jedes Paar das Eis GENAU EINMAL, und seine feste Identitaet IST zugleich
  // seine Position in einer streng monoton durchlaufenen Reihenfolge -- ein Vergleich
  // "Paar-Index vs. aktiver Paar-Index" reichte deshalb aus. Mit E-F1 betritt ein Paar das
  // Eis ZWEIMAL (Kurzprogramm, spaeter Kuer), und die Kuer-Reihenfolge muss nicht mit der
  // Kurzprogramm-Reihenfolge uebereinstimmen (das ist der ganze Witz der Idee) -- die feste
  // Paar-Identitaet reicht als Positionsmass dann nicht mehr.
  //
  // `kuerBesuchsliste()` zerlegt `buehneQueue` deshalb stattdessen in zusammenhaengende
  // BESUCHE: ein Besuch ist eine ununterbrochene Folge von Enthuellungen DESSELBEN Paares.
  // Ein Paar ohne E-F1 (oder vor seinem ersten Umbau) hat genau einen Besuch -- identisches
  // Verhalten zu vorher, weil `kuerAktiverBesuch()` sich dann exakt wie `kuerAktiveGruppe()`
  // verhaelt. Ein Paar mit E-F1 hat zwei, in der Reihenfolge, in der `buehneQueue` sie
  // tatsaechlich enthaelt (Kurzprogramm-Besuch zuerst, Kuer-Besuch an seiner neuen Stelle).
  // ZWISCHENGESPEICHERT wie kuerStartliste() oben, an derselben buehneQueue-Identitaet.
  let kuerBesucheCache=null, kuerBesucheQuelle=null;
  function kuerBesuchsliste(){
    if(kuerBesucheQuelle===buehneQueue && kuerBesucheCache)return kuerBesucheCache;
    const besuche=[]; let i=0;
    while(i<buehneQueue.length){
      const u=buehneQueue[i];
      if(!u){ i++; continue; }
      const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
      const mitglieder=partner?[u,partner]:[u];
      const ids=new Set(mitglieder.map(x=>x.id));
      let j=i;
      while(j<buehneQueue.length && buehneQueue[j] && ids.has(buehneQueue[j].id))j++;
      besuche.push(mitglieder);
      i=j;
    }
    kuerBesucheQuelle=buehneQueue; kuerBesucheCache=besuche;
    return besuche;
  }
  // Wortgleiches Gegenstueck zu kuerAktiveGruppe(), nur ueber `besuche` statt `gruppen`.
  function kuerAktiverBesuch(besuche){
    if(!buehneQueue.length)return 0;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return 0;
    for(let i=0;i<besuche.length;i++)if(besuche[i].indexOf(u)>=0)return i;
    return 0;
  }
  // ---- PHASENENDE: EIN KLANG, ZWEI AUSLOESER (14.09.) -------------------------------
  // Hier endet eine laufende Phase: der passende Klang faellt und die Figur geht zurueck
  // ins Gleiten. Die Klangregeln sind woertlich die aus PR #903 und stehen bewusst an
  // EINER Stelle, weil es seit der Spotlight-Rotation ZWEI Wege gibt, auf denen eine Phase
  // endet:
  //
  //   1. DIE UHR LAEUFT AB (u.vizPhaseT<=0) — der alte, einzige Weg.
  //   2. DIE NAECHSTE ENTHUELLUNG KOMMT ZUERST — neu und seit 13.09. der Normalfall.
  //
  // WARUM WEG 2 NOETIG WURDE (nachgemessen, nicht vermutet). Die Runden-Warteschlange von
  // vorher enthuellte jeden Laeufer nur alle ~5,1 s (12 Laeufer x 0,425 s Umlauf); die
  // Elementdauer von 1,4 s lief in dieser Luecke bequem ab, Weg 1 trug alles. Die
  // Startreihenfolge enthuellt die beiden Partner eines Paares abwechselnd alle ~0,867 s —
  // KUeRZER ALS KUER_ELEMENT_DAUER. Die naechste Enthuellung setzt u.vizPhaseT damit wieder
  // auf 1,4 s, BEVOR die Uhr je null erreicht: fuer ein sauber gestandenes Element kam Weg 1
  // nie mehr zum Zug und der Landungsklang fiel lautlos aus. Belegt mit
  // scripts/probe-eiskunstlauf-ton.mjs Teil C: "landung" 66 Treffer auf main, 0 auf diesem
  // Branch (sprung/kufe/sturz unveraendert, weil die alle am Enthuellungsrand haengen und
  // nicht an der Uhr). Genau diese Klasse Regression faengt die Sonde jetzt selbst ab, s.
  // dortige Abnahmebedingung.
  //
  // WELCHER KLANG WANN — unveraendert gegenueber PR #903, nur der Zeitpunkt wandert:
  //   "einlauf"     -> kufe    (einmaliger Bewegungsstart zu Beginn der Kuer)
  //   Element sauber-> landung (Pirouette/Hebung/Wurf zurueck ins Gleiten)
  //   Element Sturz -> STILL   (der Sturzklang ist beim Ansatz schon gefallen; ein
  //                             Wiederaufstehen ist keine Landung — dieselbe Unterscheidung,
  //                             die warSturzVorAblauf auf Weg 1 trifft)
  //   "schlusspose" -> STILL   (Programmende, kein Element)
  //   "gleiten"     -> STILL   (schon abgeschlossen; die Wache gegen ein zweites Feuern,
  //                             wenn beide Wege denselben Uebergang sehen)
  //
  // E-B4, AUSWAHL + ZEITFENSTER (Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A):
  // waehlt EINMAL je Paar, beim Uebergang in die Rolle "kiss" (Aufrufstelle in stepKuer()
  // Durchgang 2), welches Element als Zeitlupen-Wiederholung laeuft, und schneidet aus den
  // Ringpuffern BEIDER Partner (vizReplayBuf, s. Durchgang 3) genau das Zeitfenster dieses
  // Elements aus. Alles Gelesene ist zu diesem Zeitpunkt bereits enthuellt (das Paar hat
  // seine Kuer komplett durchlaufen) -- kein rr(), keine neue Zufallsentscheidung, reine
  // Ableitung aus bereits geschriebenen runden[]/vizReplayBuf-Eintraegen.
  //
  // REIHENFOLGE WIE IM PAPIER (Abschnitt 2.2, "E-B4"), MIT EINER VEREINFACHUNG: Schritt 1
  // ("Fuehrender stuerzt / Fuehrung uebernommen") liest hier u.vizBigIdx -- denselben Wert,
  // den buehneAuftrittBig() ohnehin schon live fuer die Ticker-Zeile markiert (s. dortige
  // Aufrufstelle), statt ihn ein zweites Mal ueber eine eigene, zeitgenaue Kopie der
  // Fuehrungsermittlung ueber alle Paare hinweg zu rekonstruieren. Schritt 2 (Sturz mit dem
  // groessten Punktverlust) und Schritt 3 (Element mit den meisten Punkten) bleiben
  // woertlich die im Papier beschriebene Rangfolge.
  //
  // `grenze` (E-F1, Paket 1, 30.09.): OBERE SCHRANKE fuer den Elementindex, standardmaessig
  // unbegrenzt (Infinity) -- unveraendertes Verhalten fuer den alten Einzelblock-Aufruf, bei
  // dem "das Paar hat seine Kuer komplett durchlaufen" (s. Kommentar oben) tatsaechlich
  // stimmt. Mit E-F1 wird diese Funktion jetzt auch am ENDE DES KURZPROGRAMMS aufgerufen
  // (die erste der beiden Kiss-&-Cry-Sitzungen, s. stepKuer() Durchgang 2) -- dort hat das
  // Paar nur die ersten `kurzN` Elemente geschafft, `u.runden` traegt wegen "ALLE DURCHGAENGE
  // SOFORT DURCHRECHNEN" (bauBuehne()) aber schon alle zwoelf, inklusive der spaeteren Kuer.
  // Ohne diese Schranke wuerde die Zeitlupen-Wiederholung nach dem Kurzprogramm ein Element
  // zeigen koennen, das live erst in der Kuer passiert -- ein echter Spoiler, nicht nur ein
  // kosmetischer Fehler. Der Aufrufer uebergibt die Zahl der bislang tatsaechlich
  // enthuellten Elemente dieses Besuchs.
  function kuerBerechneReplay(grp,grenze){
    const limit=grenze==null?Infinity:grenze;
    let owner=null, idx=-1;
    for(const u of grp){ if(u.vizBigIdx!=null&&u.vizBigIdx<limit){ owner=u; idx=u.vizBigIdx; break; } }
    if(owner==null){
      let bestSturz=null;
      for(const u of grp){
        (u.runden||[]).forEach((r,i)=>{
          if(i>=limit)return;
          const el=KUER_ELEMENTE[i]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
          if(r&&r.ereignis===BB().failWort&&!r.knapp&&el.typ==="sprung"){
            if(!bestSturz||r.punkte<bestSturz.r.punkte)bestSturz={u,idx:i,r};
          }
        });
      }
      if(bestSturz){ owner=bestSturz.u; idx=bestSturz.idx; }
    }
    if(owner==null){
      let best=null;
      for(const u of grp){
        (u.runden||[]).forEach((r,i)=>{ if(i>=limit)return; if(r&&(!best||r.punkte>best.r.punkte))best={u,idx:i,r}; });
      }
      if(best){ owner=best.u; idx=best.idx; }
    }
    if(owner==null||idx<0||!owner.vizReplayBuf)return null;
    // FENSTER: alle bereits aufgezeichneten Frames DIESES Partners mit demselben Elementindex
    // (der Ringpuffer traegt idx je Frame, s. Durchgang 3) -- Anfang/Ende dieses Elements in
    // buehneT. Beide Partner teilen dieselbe buehneT-Achse (Durchgang 2 oben), das Fenster
    // gilt deshalb fuer BEIDE gleichermassen, auch wenn ihre eigenen u.aktuell-Zaehler nicht
    // exakt gleich schnell voranschreiten.
    const fenster=owner.vizReplayBuf.filter(f=>f.idx===idx);
    if(!fenster.length)return null;
    const tStart=fenster[0].bt, tEnd=fenster[fenster.length-1].bt;
    if(tEnd<=tStart)return null;
    const frames=grp.map(u=>(u.vizReplayBuf||[]).filter(f=>f.bt>=tStart&&f.bt<=tEnd));
    if(frames.some(fr=>!fr.length))return null;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const fr of frames)for(const f of fr){
      if(f.x<minX)minX=f.x; if(f.x>maxX)maxX=f.x; if(f.y<minY)minY=f.y; if(f.y>maxY)maxY=f.y;
    }
    const element=KUER_ELEMENTE[idx]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
    return {tStart,tEnd,frames,label:element.kuerzel,bbox:{minX,maxX,minY,maxY}};
  }
  // Reine Praesentation wie alles hier: schreibt nur auf u.vizPhase, ruft kein rr().
  function kuerPhaseEnde(u,warSturz){
    if(u.vizPhase==null||u.vizPhase==="gleiten"||u.vizPhase==="schlusspose")return;
    if(u.vizPhase==="einlauf")sfx("eiskunstlauf","kufe");
    else if(!warSturz)sfx("eiskunstlauf","landung");
    u.vizPhase="gleiten";
  }
  function stepKuer(dt,art){
    const B=kuerBahn();
    const gruppen=kuerStartliste();
    const aktiv=kuerAktiveGruppe(gruppen);
    // E-F1 (Paket 1, 30.09.): `besuche`/`aktivBesuch` treiben ab hier Rolle und Position
    // (Durchgang 1/3) -- `gruppen`/`aktiv` bleiben daneben bestehen und werden weiter von
    // Durchgang 2s Bahnuhr-Schleife sowie von der Tafel/dem Replay/der L-C-Zeile gelesen (s.
    // Kommentar bei kuerBesuchsliste()).
    const besuche=kuerBesuchsliste();
    const aktivBesuch=kuerAktiverBesuch(besuche);

    // ---- DURCHGANG 1: Rolle, Elementphase, Haltezustand -----------------------------
    // Bewusst ein eigener Durchgang VOR der Bewegung: die Bahnuhr eines Paares (Schritt 2)
    // muss wissen, ob IRGENDEIN Partner haelt, und das steht erst fest, wenn die
    // Elementphase beider Partner in diesem Bild aktualisiert ist.
    for(const u of TEILNEHMER){
      if(u.vizSpur==null){
        // Erstinitialisierung. zeichneDuett() faellt bis hierhin auf seinen eigenen
        // Rueckfallplatz zurueck (5.3-Vertrag: "solange vizX==null") — ab dem ersten
        // stepKuer()-Aufruf gibt es eine echte Position.
        u.vizSpur=[]; u.vizPhase="einlauf"; u.vizPhaseT=1.0; u.vizSturz=false; u.vizWackler=false; u.vizAktuell=-1;
        u.vizX=B.cx; u.vizY=B.cy; u.vizRi=0; u.vizNeu=true; u.vizAus=1; u.vizBahnT=0;
      }
      // ROLLE IN DER ROTATION. `vizGrp`/`vizRolle` sind beides neue viz*-Felder; zeichneDuett()
      // liest nur sie und muss die Startliste nicht ein zweites Mal auswerten.
      //
      // E-F1 (Paket 1, 30.09.): GENERALISIERT AUF "BESUCHE" STATT AUF DIE FESTE PAAR-
      // IDENTITAET (s. Kommentar bei kuerBesuchsliste()). Ohne E-F1 betritt ein Paar das Eis
      // GENAU EINMAL, und seine feste Identitaet IST zugleich seine Position in einer streng
      // monoton durchlaufenen Reihenfolge -- ein Indexvergleich reichte. Mit E-F1 kann ein
      // Paar zwei BESUCHE haben (Kurzprogramm, dann an neuer Stelle die Kuer), also wird hier
      // der fuer DIESEN Moment relevante Besuch gesucht: der gerade aktive, sonst der zuletzt
      // abgeschlossene (fuer "kiss"), sonst der naechste noch bevorstehende (fuer "warte"),
      // sonst (alle Besuche laenger vorbei) der letzte vergangene (fuer "weg").
      let meineBesuche=[];
      for(let i=0;i<besuche.length;i++)if(besuche[i].indexOf(u)>=0)meineBesuche.push(i);
      let vi=meineBesuche.length?meineBesuche[meineBesuche.length-1]:0;
      if(meineBesuche.indexOf(aktivBesuch)>=0)vi=aktivBesuch;
      else if(meineBesuche.indexOf(aktivBesuch-1)>=0)vi=aktivBesuch-1;
      else { const kuenftig=meineBesuche.find(v=>v>aktivBesuch); if(kuenftig!=null)vi=kuenftig; }
      u.vizGrp=vi; u.vizGrpN=besuche.length;
      //   "kuer"  — laeuft gerade das Programm
      //   "warte" — steht am Startbereich an der Bande, noch nicht dran
      //   "kiss"  — eben fertig, wartet im Kiss-and-Cry auf die Wertung
      //   "weg"   — schon laenger fertig, verlaesst das Bild (die Zahlen bleiben im
      //             Zwischenstand stehen, s. zeichneEisStand)
      u.vizRolle=vi>aktivBesuch?"warte":(vi===aktivBesuch?"kuer":(vi===aktivBesuch-1?"kiss":"weg"));
      // AUSBLENDEN statt Verschwinden: eine Figur, die von einem Bild aufs naechste weg
      // ist, liest sich als Fehler. 0,8 s Ueberblendung, rein zeichnerisch.
      u.vizAus=u.vizRolle==="weg"?Math.max(0,(u.vizAus??1)-dt/0.8):1;
      // KISS-&-CRY-UHR (E-B3, Broadcast-Optik Buehne-Auftritt 27.09.): wie lange sitzt
      // dieses Paar schon im Kiss & Cry -- steuert die drei Enthuellungsstufen ("WERTUNG
      // FOLGT" -> Gesamt/Stuerze -> PLATZ-Plakette) in zeichneDuett(). Reiner neuer viz*-
      // Wert aus einem Rollenwechsel-Kantentreffer, kein rr(), keine Wirkung auf u.summe.
      // `vizKissBesuch` (E-F1) zaehlt mit, WIE OFT dieses Paar schon frisch in "kiss"
      // eingetreten ist -- ohne E-F1 immer hoechstens einmal (unveraendertes Verhalten),
      // mit E-F1 zweimal (Kurzprogramm-Zwischenstand, dann Kuer-Endstand). Durchgang 2
      // braucht das, um die Zeitlupen-Wiederholung beim ZWEITEN Mal neu zu berechnen statt
      // den Stand des ersten Mals stehenzulassen.
      if(u.vizRolle==="kiss"){
        u.vizKissT=u.vizRolleVorher==="kiss"?(u.vizKissT||0)+dt:0;
        if(u.vizRolleVorher!=="kiss")u.vizKissBesuch=(u.vizKissBesuch||0)+1;
      }
      // E-F4 (Paket 3, 01.10., Klasse A): seit wann steht dieses Paar/dieser Solo-Lauf in
      // diesem "kuer"-Besuch -- treibt ausschliesslich den Programmtitel-Einblender in
      // zeichneDuett() (GRUPPEN-ETIKETTEN, s. dort). Derselbe Rollenwechsel-Kantentreffer
      // wie vizKissT/vizKissBesuch oben. Kein rr(), keine Wirkung auf u.summe.
      if(u.vizRolle==="kuer"&&u.vizRolleVorher!=="kuer")u.vizKuerSeit=buehneT;
      u.vizRolleVorher=u.vizRolle;

      // TON (A4 0->20, Welle 1, Opus-Plan 09-10 Abschnitt 4.4, uebernommen aus PR #903):
      // TON_KATALOG.eiskunstlauf steht seit PR 0.1 vollstaendig (kufe/sprung/landung/sturz/
      // publikum). Alle vier Rufe unten schreiben NICHTS auf `u`, sie lesen nur bereits
      // gesetzte viz*-Felder und rufen sfx() auf — reine Praesentation, kein rr()-Aufruf,
      // deshalb rangtreue-neutral.
      //
      // KORREKTUR 14.09. (Review zu dieser PR): die erste Fassung dieses Kommentars behauptete,
      // die Spotlight-Rotation aendere an Zahl und Reihenfolge der Klaenge nichts. Fuer
      // sprung/sturz stimmt das — die haengen am Enthuellungsrand. Fuer landung/kufe stimmte
      // es NICHT: die haengen an der ablaufenden Phasenuhr, und die Enthuellungen kommen jetzt
      // dichter als die Elementdauer. Der Landungsklang fiel dadurch komplett aus (Sonde: 66
      // auf main, 0 hier). Behoben ueber kuerPhaseEnde() oben, das die Phase auch dann
      // abschliesst, wenn die naechste Enthuellung der Uhr zuvorkommt.

      // NEUEN DURCHGANG ERKENNEN — reiner Lesevergleich auf u.aktuell, kein Schreiben
      // darauf. vizAktuell ist selbst ein neues viz*-Feld.
      if(u.aktuell>=0 && u.aktuell!==u.vizAktuell){
        u.vizAktuell=u.aktuell;
        // ZUERST DIE VORIGE PHASE ABSCHLIESSEN, DANN DIE NEUE SETZEN. Die Enthuellung ist
        // der Moment, in dem der Ausgang des VORIGEN Elements feststeht — wer sein Element
        // sauber gestanden hat, landet jetzt. Ohne diese Zeile verschluckt die Zuweisung
        // darunter (vizPhase/vizPhaseT/vizSturz) den Uebergang ersatzlos, weil die Uhr des
        // vorigen Elements bei der Enthuellungsdichte der Startreihenfolge gar nicht mehr
        // ablaeuft — die ganze Begruendung steht bei kuerPhaseEnde() oben. u.vizSturz traegt
        // hier noch den Stand des VORIGEN Elements (ueberschrieben wird es erst unten), ist
        // also genau das, was warSturzVorAblauf auf dem Uhrenweg leistet.
        kuerPhaseEnde(u,u.vizSturz);
        if(u.aktuell+1>=art.rundenN){
          u.vizPhase="schlusspose"; u.vizPhaseT=0; u.vizSturz=false; u.vizWackler=false;
        } else {
          const zug=u.runden[u.aktuell];
          const fehl=!!(zug&&zug.ereignis===art.failWort);
          // KUER-BAUPLAN (E0, s. KUER_ELEMENTE oben) STATT MODULO: dieselbe Idee wie vorher
          // (drei Zeichen-Posen fuer alle zwoelf Elemente), nur jetzt aus einem festen Plan
          // gelesen statt aus `u.aktuell%3` -- rein praesentational, kein rr()-Aufruf, keine
          // Wirkung auf zug/ereignis/punkte.
          const element=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
          u.vizPhase=element.pose;
          u.vizPhaseT=fehl?KUER_STURZ_DAUER:KUER_ELEMENT_DAUER;
          u.vizSturz=fehl;
          // STURZ VS. WACKLER, NUR OPTISCH/AKUSTISCH (E0, zweiter Teil): `zug.knapp` kommt
          // unveraendert aus bauBuehne() (derselbe rr()-Wurf, s. dort) -- u.vizWackler ist ein
          // rein neues viz*-Feld (Vertrag oben: stepKuer() darf sowas schreiben), u.vizSturz
          // bleibt bei JEDEM Fehlschlag true, weil die Halte-/Aufsteh-Choreo (unten, Sturz-
          // Teleport-Fix) fuer beide Faelle dieselbe bleiben soll -- nur der Klang und die
          // Kippung in zeichneDuett() unterscheiden sich (s. dort).
          u.vizWackler=fehl&&!!zug.knapp;
          // E-B5 (Sturzmarke, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A): an
          // der Stelle eines ECHTEN Sturzes (nicht Wackler, nur Sprungelemente -- dieselbe
          // Bedingung wie die rote statt bernsteinfarbene Elementkasten-Farbe in
          // zeichneEisStand(), s. dort) bleibt eine kleine Kratzmarke auf dem Eis liegen, bis
          // das Programm dieses Paares vorbei ist (gezeichnet nur, solange u.vizRolle==="kuer"
          // gilt, s. zeichneDuett()) -- "man sieht auf einen Blick, wie viele Stuerze dieses
          // Paar hatte". u.vizX/u.vizY tragen hier noch die Position VOR diesem Element (die
          // Bewegung fuer dieses Bild laeuft erst in Durchgang 3 unten) -- fuer eine rein
          // dekorative Markierung reicht diese eine Frame Naeherung. Reines neues viz*-Feld
          // (Vertrag: stepKuer() darf das), KEIN rr(), KEINE Wirkung auf u.summe/Wertung.
          if(fehl&&!zug.knapp&&element.typ==="sprung"){
            (u.vizEisMarken=u.vizEisMarken||[]).push({x:u.vizX,y:(u.vizY||0)+16});
          }
          // Sprungansatz bei JEDEM neuen Element (Pirouette/Hebung/Wurf — das Motorbild
          // kennt keine feinere Unterscheidung, alle drei zaehlen hier als "Sprung"-Ansatz),
          // unabhaengig vom spaeteren Ausgang. Misslingt der Versuch, zusaetzlich sofort der
          // Sturz- bzw. Wackler-Klang — vizSturz/vizWackler sind in den Zeilen darueber schon
          // gesetzt.
          sfx("eiskunstlauf","sprung");
          if(fehl)sfx("eiskunstlauf",u.vizWackler?"wackler":"sturz");
        }
      }
      // warSturzVorAblauf: reiner Lesevergleich VOR dem Ablauf-Reset unten, damit "Landung"
      // (Klang) nur bei einem sauber abgeschlossenen Element feuert, nicht auch beim
      // Wiederaufstehen nach einem Sturz (dafuer steht der Sturz-Klang oben schon).
      const warSturzVorAblauf=u.vizSturz;
      if(u.vizPhaseT>0)u.vizPhaseT=Math.max(0,u.vizPhaseT-dt);
      if(u.vizSturz && u.vizPhaseT<=0)u.vizSturz=false;
      if(u.vizPhase!=="schlusspose" && u.vizPhaseT<=0 && !u.vizSturz){
        // WEG 1 (Uhr abgelaufen) — Klangregeln und Wachen stehen geschlossen in
        // kuerPhaseEnde() oben, damit beide Wege nicht auseinanderlaufen koennen. Die
        // `!=="gleiten"`-Wache steckt dort mit drin: ohne sie liefe dieser Zweig JEDEN Frame
        // erneut, solange u.aktuell nicht weiterzaehlt (vizPhaseT bleibt bei 0), und
        // "landung" feuerte nach dem ersten Uebergang bei jedem Frame neu.
        kuerPhaseEnde(u,warSturzVorAblauf);
        u.vizPhase="gleiten";
      }

      // HAELT DIE STELLE: waehrend Pirouette (Drehung auf der Stelle), Sturz (liegt) oder
      // Schlusspose (gehaltene Endpose — im echten Kuerlauf endet jedes Programm so, nicht
      // mit Weiterfahren). Die frueher an dieser Stelle stehende Schlusspose-ZIELPOSITION
      // (N2, PR #874: alle Paare verteilten sich am Ende ueber die Flaechenbreite) ist mit
      // dem Spotlight gegenstandslos — es steht ohnehin nur noch ein Paar auf dem Eis, und
      // die Pose wird dort gehalten, wo das letzte Element geendet hat. Danach uebernimmt
      // die Rolle "kiss" und faehrt das Paar an die Bank.
      //
      // DIE HALTEFENSTER SIND KUERZER ALS DIE ELEMENTE (13.09., nachgemessen). Ein
      // Durchgang wird alle 2*rundenDauer = 0,85 s je Partner enthuellt, die Elementdauern
      // sind aber 1,4 s (Element) bzw. 1,0 s (Sturz). Haelt die Figur die volle Elementdauer,
      // ueberlappen sich die Haltefenster beider Partner LUECKENLOS — im Playwright-Abzug
      // stand die Bahnuhr eines Paares nach zwoelf Sekunden immer noch bei bt=0,02 und ein
      // Partner war nie von seinem Startplatz an der Bande losgefahren. Gehalten wird
      // deshalb nur der ANFANG des Elements (0,5 s), gezeichnet wird weiter ueber die volle
      // Dauer (Drehung/Sturzpose in zeichneDuett()) — Halt und Optik sind zwei Dinge.
      u.vizHalt=u.vizRolle==="kuer"&&(
        (u.vizPhase==="schlusspose")
        ||(u.vizSturz&&u.vizPhaseT>KUER_STURZ_DAUER-KUER_HALT)
        ||(!u.vizSturz&&u.vizPhase==="pirouette"&&u.vizPhaseT>KUER_ELEMENT_DAUER-KUER_HALT));
    }

    // ---- DURCHGANG 2: die Bahnuhr JE PAAR -------------------------------------------
    // Der Kern der Teleport-Behebung, s. Kommentar bei KUER_TEMPO oben: die Uhr, aus
    // der die Lissajous-Grundfahrt entsteht, ist NICHT mehr die globale `buehneT`, sondern
    // eine eigene je Paar — und die steht still, solange einer der beiden Partner haelt.
    // Beide Partner tragen denselben Wert (einmal gerechnet, zweimal geschrieben), damit
    // ihre Kurven nicht auseinanderlaufen koennen. Sie laeuft nur, waehrend das Paar
    // tatsaechlich auf dem Eis ist — so beginnt jedes Programm am selben Kurvenanfang.
    for(const grp of gruppen){
      if(!grp.length)continue;
      // ALLE, NICHT EINER (13.09., nachgemessen): steht die Uhr schon, sobald EIN Partner
      // haelt, dann steht sie bei der gemessenen Sturzhaeufigkeit praktisch immer (s. den
      // Befund beim Haltefenster oben) und das Paar bewegt sich gar nicht mehr. Sie steht
      // deshalb nur bei einem GEMEINSAMEN Halt — beide gestuerzt, beide in der Pirouette,
      // beide in der Schlusspose. Haelt nur einer, bleibt er stehen und faehrt danach mit
      // dem gedeckelten Schritt wieder auf: der Rueckstand ist dabei durch
      // Haltefenster x Bahntempo begrenzt (0,5 s x ≤78 px/s ≈ 39 px) und binnen ~0,2 s
      // aufgeholt — eine weiche Korrektur, kein Sprung.
      const laeuft=grp[0].vizRolle==="kuer" && !grp.every(x=>x.vizHalt);
      const neu=(grp[0].vizBahnT||0)+(laeuft?dt:0);
      for(const x of grp)x.vizBahnT=neu;
      // E-B3: PLAKETTEN-KLANG AN DER 3s-KANTE, EINMAL JE PAAR (nicht je Partner -- beide
      // teilen dieselbe vizKissT-Uhr, s. oben). Eigener Katalogeintrag "plakette" (s.
      // TON_KATALOG.eiskunstlauf) -- "publikum" ist dort ein Loop-Eintrag und wuerde ueber
      // sfx() stumm bleiben (sfx() lehnt eintrag.loop ausdruecklich ab).
      if(grp[0].vizRolle==="kiss"){
        const t=grp[0].vizKissT||0;
        if(t>=3 && t-dt<3) sfx("eiskunstlauf","plakette");
        // E-B4 (Broadcast-Optik Buehne-Auftritt 27.09.): EINMAL BERECHNET JE KISS-BESUCH
        // (`vizReplayClipBesuch` haelt fest, fuer welchen `vizKissBesuch`-Stand der Clip
        // zuletzt berechnet wurde -- ohne E-F1 gibt es nur einen Besuch, unveraendertes
        // Verhalten). Mit E-F1 (Paket 1, 30.09.) sitzt dasselbe Paar zweimal im Kiss & Cry
        // (Kurzprogramm-Zwischenstand, dann Kuer-Endstand); ohne diese Unterscheidung bliebe
        // nach dem ersten Mal fuer immer derselbe Clip stehen. `grenze` begrenzt
        // kuerBerechneReplay() zusaetzlich auf die bislang tatsaechlich enthuellten Elemente
        // dieses Paares (beide Partner enthuellen im Gleichschritt, s. Durchgang 1/3, `u.
        // aktuell` ist deshalb bei Eintritt in "kiss" fuer beide bereits gleich) -- sonst
        // koennte die Zeitlupe nach dem Kurzprogramm ein Element aus der erst spaeter
        // laufenden Kuer zeigen, ein echter Spoiler (s. Kommentar bei kuerBerechneReplay()).
        if(grp[0].vizReplayClipBesuch!==grp[0].vizKissBesuch){
          grp[0].vizReplayClipBesuch=grp[0].vizKissBesuch;
          const grenze=Math.max(0,...grp.map(x=>(x.aktuell??-1)+1));
          grp[0].vizReplayClip=kuerBerechneReplay(grp,grenze)||null;
        }
      }
    }

    // ---- DURCHGANG 3: Zielpunkt und Bewegung ----------------------------------------
    for(const u of TEILNEHMER){
      // `gi`/`aktivBesuch` statt `aktiv` (E-F1, Paket 1, 30.09.): `vizGrp` traegt seit
      // Durchgang 1 den BESUCHS-Index, nicht mehr die feste Paar-Identitaet -- der
      // Warteplatz-Offset unten muss deshalb gegen `aktivBesuch` rechnen, sonst stuende ein
      // Paar, dessen Kuer-Besuch weit hinten in der neuen Reihenfolge liegt, am falschen
      // Warteplatz (oder ploetzlich wieder "vorn", wenn die alte Paar-Identitaet zufaellig
      // kleiner als die Besuchsposition waere).
      const gi=u.vizGrp||0, rolle=u.vizRolle;
      const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
      const paarId=partner?Math.min(u.id,partner.id):u.id;
      const phi=kuerHash(paarId,1)*6.2832, w1=0.15+kuerHash(paarId,2)*0.09, w2=0.11+kuerHash(paarId,3)*0.08;
      // PARTNERVERSATZ: FESTE SEITE STATT DIAMETRALER PHASE (13.09.).
      //
      // N1 (Opus-Overseer-Review PR #874, Abschnitt 6) hatte den Versatz ueber zwei um
      // Math.PI verschobene Phasen gebaut, weil unabhaengig gehashte Phasen den Abstand auf
      // 1,6 px zusammenfallen lassen konnten (5 von 30 Paarungen praktisch deckungsgleich).
      // Das Ziel dieser Haertung — nie deckungsgleich — bleibt und wird hier sogar
      // verschaerft; nur der Weg aendert sich: bei einer diametralen Phase steht das Paar
      // mal nebeneinander und mal UEBEREINANDER (cos nahe null), und im Spotlight, wo die
      // beiden allein auf dem Eis sind, schoben sich dann ihre Namens-/Punkte-Etiketten
      // ineinander (im Nachher-Beleg "Lava 217 Pkt" auf "Gram ... Pkt" gestapelt).
      //
      // Jetzt hat jeder Partner eine FESTE Seite (`vizVersatz`, -1 links / +1 rechts, aus
      // u.id===paarId; ein Solo-Rest hat 0) und der gemeinsame Rotationsanteil moduliert nur
      // noch den ABSTAND, nicht mehr die Seite. Der waagerechte Abstand ist damit
      // 2*eigenR*(0.75+0.25*cos) und liegt geometrisch garantiert zwischen 34 und 68 px —
      // nie null, nie uebereinander. Dieselbe -1/+1 verschiebt in zeichneDuett() auch
      // Etiketten und Schwebetexte auf die jeweils eigene Seite, sodass Figur und
      // Beschriftung zusammenbleiben. eigenR 19 -> 34, weil das Paar jetzt allein und
      // gross im Bild steht statt zu sechst.
      const rotPh=kuerHash(paarId,9)*6.2832, eigenR=partner?34:0;
      u.vizVersatz=partner?(u.id===paarId?-1:1):0;
      const bt=u.vizBahnT||0;
      const rot=bt*0.5+rotPh;
      const grundX=B.cx+B.ax*Math.sin(w1*bt+phi);
      const grundY=B.cy+B.ay*Math.sin(w2*bt+phi*1.6+kuerHash(paarId,4)*6.2832);
      // ZIELPUNKT JE ROLLE. Nur die Kuer faehrt die Lissajous-Grundfahrt; Warteplatz und
      // Kiss-and-Cry sind feste Punkte an der Bande. Der gedeckelte Schritt weiter unten
      // ist fuer alle drei derselbe — deshalb gibt es fuers Ein- und Auslaufen keinen
      // eigenen Codepfad und keinen zweiten Sprung.
      let zielX, zielY;
      if(rolle==="kuer"){
        zielX=grundX+u.vizVersatz*eigenR*(0.75+0.25*Math.cos(rot));
        zielY=grundY+u.vizVersatz*eigenR*0.3*Math.sin(rot);
      } else {
        const p=rolle==="warte"?kuerWarte(gi-aktivBesuch-1):kuerKiss();
        zielX=p.x+u.vizVersatz*14; zielY=p.y;
      }
      // Allererstes Bild: direkt auf den eigenen Platz setzen, statt ihn von der
      // Bahnmitte aus anzufahren — sonst zoege das ganze Feld im ersten Moment sichtbar
      // aus der Mitte an die Bande.
      if(u.vizNeu){ u.vizX=zielX; u.vizY=zielY; u.vizNeu=false; }

      let nx=u.vizX, ny=u.vizY;
      if(!u.vizHalt){
        // GEDECKELTER SCHRITT STATT SPRUNG — s. Kommentar bei KUER_TEMPO oben.
        // Dieselbe Rechnung wie die frueher hier stehende Schlusspose-Annaeherung, jetzt
        // fuer jeden Zielpunkt: Grundfahrt, Warteplatz, Kiss-and-Cry und der Weg zurueck
        // in die Bahn laufen alle durch diese eine Zeile.
        const dxs=zielX-u.vizX, dys=zielY-u.vizY, dist=Math.hypot(dxs,dys);
        if(dist>0.5){ const schritt=Math.min(dist,KUER_TEMPO*dt); nx=u.vizX+dxs/dist*schritt; ny=u.vizY+dys/dist*schritt; }
        else { nx=zielX; ny=zielY; }
      }
      if(Math.abs(nx-u.vizX)+Math.abs(ny-u.vizY)>0.05)u.vizRi=Math.atan2(ny-u.vizY,nx-u.vizX);
      u.vizX=nx; u.vizY=ny;

      // KUFENSPUR: Ringpuffer der letzten ~60 Positionen. N-Fix (PR 0.4 #2): waehrend
      // eines Halts (Pirouette/Sturz) bleibt die Position stehen -- ohne diese Bedingung
      // wuerde der Puffer sich mit ~60 identischen Punkten fuellen und die Spur faellt auf
      // einen Punkt zusammen, statt (unveraendert) zu ueberleben.
      //
      // NUR IN DER KUER (13.09.): wer am Startbereich steht oder im Kiss-and-Cry sitzt,
      // zieht keine Spur. Beim Rollenwechsel wird der Puffer geleert, damit kein alter
      // Streckenzug quer ueber das Eis stehen bleibt, waehrend die Figur schon an der
      // Bande sitzt.
      if(rolle==="kuer"){
        if(!u.vizHalt){
          u.vizSpur.push({x:u.vizX,y:u.vizY});
          if(u.vizSpur.length>60)u.vizSpur.shift();
        }
      } else if(u.vizSpur.length){
        u.vizSpur.length=0;
      }

      // E-B4 (Zeitlupen-Wiederholung, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2,
      // Klasse A): Ringpuffer JE PARTNER der zuletzt gelaufenen KUER-Frames -- Position,
      // Elementindex und alles, was zeichneKuerReplay() unten braucht, um denselben
      // Zeichenpfad (Sturz-/Pirouetten-Rotation, Wurfbogen) wie hier eben nachzustellen.
      // NUR waehrend rolle==="kuer" aufgezeichnet (wie u.vizSpur direkt darueber), gedeckelt
      // auf 800 Eintraege (~13s bei 60 fps -- die ganze Kuer eines Paares dauert rund 10,2s,
      // s. kuerZwischenstandZeilen()-Kommentar "12x2x0,425s"). Reine Aufzeichnung wie
      // u.vizSpur: KEIN rr(), KEINE Wirkung auf u.summe/Wertung. `buehneT` steht hier fuer
      // die Auswahl des Zeitfensters (kuerBerechneReplay() unten filtert danach) -- NICHT
      // die globale Sprite-Animationsuhr `t` (die bleibt auf der ganzen Buehne bei 0
      // eingefroren, nachgeprueft: stepSim() springt fuer jede Buehnen-Disziplin VOR
      // `t+=dt` aus der Funktion, s. Kommentar dort und bei feed()s `anzeigeT` --
      // zeichneKuerReplay() muss `t` deshalb NICHT verstellen, um die Gliedmassenanimation
      // "langsamer" zu machen, sie ist bei jeder Kuer ohnehin ein Standbild je Figur).
      if(rolle==="kuer"){
        const buf=(u.vizReplayBuf=u.vizReplayBuf||[]);
        buf.push({bt:buehneT, idx:u.aktuell, x:u.vizX, y:u.vizY,
          phase:u.vizPhase, phaseT:u.vizPhaseT, sturz:u.vizSturz, wackler:u.vizWackler, ri:u.vizRi});
        if(buf.length>800)buf.shift();
      }
    }
  }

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

  // ================== ZIEL 1: GEWICHTHEBEN WIRD ECHTE BEWEGUNG (stepHeben) ==================
  // Opus-Plan "opus-plan-zehn-disziplinen-alle-kategorien-09-10.md" Abschnitt 4.1 (die einzige
  // Luecke in Gewichthebens Movement, M2 12/25). Angeschlossen ueber buehnenBewegung() oben,
  // exklusiv auf art.heben gegated (BUEHNE_ART.gewichtheben — kein anderer Buehnen-Achter
  // traegt dieses Flag). Ersetzt hebePhase()s reinen Fortschrittsbalken (ein Bruchteil von
  // buehneAkt/rundenDauer, unten unveraendert als Fallback stehen gelassen) durch eine echte
  // Zustandsmaschine mit einer Bewegung, die es bisher gar nicht gab: dem Antritt zur Hantel.
  //
  // HARTER VERTRAG (PR 0, s. Kommentar bei buehnenBewegung, hier wie bei stepKuer/stepCypher
  // woertlich eingehalten): kein rr()-Aufruf, keine Schreibzugriffe auf u.summe/u.runden/
  // u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done. Gelesen werden nur
  // bereits vorhandene Felder (dt, u.lunge, u.aktuell, u.runden[u.aktuell].gueltig, art.
  // rundenDauer) — geschrieben wird AUSSCHLIESSLICH auf die zwei neuen viz*-Felder
  // (u.vizPhase/u.vizPhaseT).
  //
  // KEINE BEWEGUNG UEBER DIE FLAeCHE: die zwei Heber stehen fest auf HEBEN_SPALTE (s.
  // zeichneHeben) — "geht zur Hantel" ist deshalb nicht als u.vizX/u.vizY modelliert, sondern
  // als eigene Hantel-Phase ("antritt", s. HEBEN_PHASEN oben): die Stange bewegt sich relativ
  // zur Hand, der Heber selbst bleibt auf seinem Podestplatz — genau wie die vier
  // Bestandsphasen (boden/zug/hoch/abwurf) auch schon nur die Hantel bewegen, nie den Heber.
  //
  // FUeNF ZUSTAeNDE (Plan-Tabelle 4.1): warten (="boden", Stange am Boden, s. Init unten) ->
  // antritt (NEU, ~0,10*rundenDauer) -> zug (Umsetzen, ~0,19) -> hoch (Ausstossen+Halten,
  // ~0,44, NUR bei gueltigem Versuch) -> ablage (NEU, Hantel fallen lassen + zurueckweichen,
  // ~0,22) -> zurueck zu warten/"boden". Ein UNGUELTIGER Versuch (r.gueltig false) ueberspringt
  // "hoch" und geht direkt von "zug" nach "ablage" — dieselbe Verzweigung, die hebePhase()
  // heute schon kennt (gueltig?"hoch":"abwurf"), hier nur zeitgesteuert statt
  // fortschrittsgesteuert. "Frisch enthuellt" wird — wie in stepCypher — daran erkannt, dass
  // stepBuehne() u.lunge in GENAU dem Frame der Enthuellung exakt auf 0.5 setzt (s. Kommentar
  // dort); kein Abbau kann je wieder exakt bei 0.5 vorbeikommen, also ein sicherer
  // Einmal-pro-Versuch-Trigger je Teilnehmer.
  //
  // GEWICHTUNG NACH REVIEW (PR #898, Befund B): die erste Fassung hatte alle vier Phasen
  // gleichmaessig ueber die Budgetzeit verteilt (0,25/0,20/0,25/0,20) und dabei "hoch" von
  // 65% der rundenDauer (altes hebePhase(): Fortschritt 0,35-1,0) auf 25% verkleinert. Bei
  // ZEIT_DEHNUNG.gewichtheben=4 (s. dort, Chris' Fund 06.09.: "sehr schnell und
  // unuebersichtlich") heisst das den sichtbaren Ueberkopf-Halt von ~4,0s auf ~1,55s zu
  // stauchen — GENAU der Moment, den diese Konstante lesbar machen sollte. "hoch" bekommt
  // deshalb wieder den groessten Anteil (0,44 statt 0,25, real ~2,7s statt ~1,55s, gegenueber
  // den alten ~4,0s immer noch kuerzer, aber nicht mehr auf ein Viertel zusammengestaucht);
  // "antritt" bleibt kurz (0,10) — die neue Bewegung soll den Blick auf den Halt nicht
  // verdraengen, ein knapper Antritt gibt der Beobachtung trotzdem sichtbar mehr als die
  // alten vier Phasen (die "antritt" ueberhaupt nicht kannten).
  //
  // TIMING-BUDGET MUSS UNTER art.rundenDauer BLEIBEN (Plan, dieselbe Rechnung wie stepCypher,
  // s. dort: 0,55s < 0,625s): 0,10+0,19+0,44+0,22 = 0,95*rundenDauer = 0,95*1,55s = 1,4725s <
  // 1,55s — 0,0775s Puffer (~5 %, in Simulationssekunden dieselbe Groessenordnung wie Cyphers
  // 0,075s/12% Puffer bei rundenDauer=0,625s ohne ZEIT_DEHNUNG). Der kuerzere Fehlschlagpfad
  // (ohne "hoch": 0,10+0,19+0,22 = 0,51*rundenDauer = 0,7905s) bleibt erst recht darunter.
  const HEBEN_ANTRITT_T=0.10, HEBEN_ZUG_T=0.19, HEBEN_HOCH_T=0.44, HEBEN_ABLAGE_T=0.22;
  function stepHeben(dt,art){
    const dauer=art.rundenDauer||1;
    for(const u of TEILNEHMER){
      if(u.vizPhase==null){ u.vizPhase="boden"; u.vizPhaseT=0; } // Erstinitialisierung
      const frischEnthuellt=u.lunge===0.5 && u.aktuell>=0;
      if(frischEnthuellt){ u.vizPhase="antritt"; u.vizPhaseT=0; }
      if(u.vizPhase==="boden")continue; // wartet seitlich, keine Uhr laeuft
      u.vizPhaseT+=dt;
      if(u.vizPhase==="antritt"){
        if(u.vizPhaseT>=HEBEN_ANTRITT_T*dauer){ u.vizPhase="zug"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="zug"){
        if(u.vizPhaseT>=HEBEN_ZUG_T*dauer){
          const r=u.aktuell>=0?u.runden[u.aktuell]:null;
          u.vizPhase=(r&&r.gueltig)?"hoch":"ablage"; // ungueltig: kein Ueberkopf-Halt
          u.vizPhaseT=0;
          // TEAM-FEIER AM LAMPEN-MOMENT (Konzept team-publikum-feiermomente 3.1): genau hier
          // schalten Kampfrichterlampen, Versuchstafel und Ton um -- NICHT an der Enthuellung in
          // stepBuehne() (Spoiler-Regel H1/H2.2). Liest nur, schreibt nur `teamFeiern`.
          hebenFeierAmUrteil(u,r);
          // TICKER/SCHWEBER AM LAMPEN-MOMENT, AUS DEMSELBEN GRUND (Folgefund zu PR #1091, s.
          // hebenTickerAmUrteil()-Kommentar dort): der Versuchs-Ticker/die kg-Pops wandern aus
          // stepBuehne() genau hierher, denselben Frame wie die Team-Feier.
          hebenTickerAmUrteil(u,r);
        }
      } else if(u.vizPhase==="hoch"){
        if(u.vizPhaseT>=HEBEN_HOCH_T*dauer){ u.vizPhase="ablage"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="ablage"){
        if(u.vizPhaseT>=HEBEN_ABLAGE_T*dauer){ u.vizPhase="boden"; u.vizPhaseT=0; }
      }
    }
  }

  // DUELL ENTSCHIEDEN? (Konzept team-publikum-feiermomente Abschnitt 5, Nebenfund 1, und 3.1.)
  // Ein Gewichtheben-Duell zaehlt erst, wenn BEIDE Duellanten alle Versuche enthuellt haben --
  // frueher reichte `u.aktuell+1>=u.runden.length&&u.duellGewonnen` am Sieger allein, und das
  // griff schon bei dessen EIGENEM sechsten Versuch: ging er in Runde 6 zuerst (leichtere Last),
  // stand das 1:0 im Bug, bevor der Gegner seinen letzten Versuch ueberhaupt hatte.
  // `nachLampe` (nur fuer die Live-Anzeige): zusaetzlich muss das Urteil des letzten Versuchs
  // schon GEZEIGT sein (vizPhase nicht mehr antritt/zug, derselbe Moment wie Lampen/
  // Versuchstafel/Team-Feier) -- sonst verriete der Bug beim Enthuellen, ob der laufende
  // Versuch glueckt. Nach `done` gilt nur die Enthuellung (dann steht ohnehin das Endstand-
  // Overlay, und buehneStand() muss dort den vollstaendigen Stand liefern). Reine Anzeige:
  // liest nur u.aktuell/u.runden/u.vizPhase/done, schreibt nichts.
  function hebenGegner(u){ return TEILNEHMER.find(x=>x.duellNr===u.duellNr&&x.side!==u.side)||null; }
  function hebenDuellEntschieden(u,nachLampe){
    if(!u||u.aktuell+1<u.runden.length)return false;
    const g=hebenGegner(u);
    if(!g||g.aktuell+1<g.runden.length)return false;
    // ENDSTAND-NACHLAUF (07.10.): waehrend der 3,5 s nach `done` steht der Score-Bug noch und
    // die letzte Lampe kommt erst -- auch dort erst nach der Lampe zaehlen, sonst verriete der
    // Bug das letzte Duell vor dem Urteil.
    if(nachLampe&&(!done||endstandNachlauf)){
      const offen=x=>x.vizPhase==="antritt"||x.vizPhase==="zug";
      if(offen(u)||offen(g))return false;
    }
    return true;
  }
  // TEAM-FEIER-ADAPTER GEWICHTHEBEN (Konzept 3.1), aufgerufen aus stepHeben() am Uebergang
  // zug -> hoch|ablage. Reines Lesen (r.gueltig/r.kuehn/r.punktesieg/u.duellGewonnen sind in
  // diesem Moment enthuellt und sichtbar), schreibt nur ueber teamFeierAusloesen() in
  // `teamFeiern`. Bei `stumm` sofort zurueck -- das ist NICHT der rho/Pp-Messpfad (disziplinProbe()/
  // miss-alle-disziplinen.mjs laesst `stumm` fuer Gewichtheben/Buehne unberuehrt, s. Kopfkommentar
  // bei teamFeierAusloesen weiter unten), sondern dasselbe strukturelle No-Op wie dort: `stumm`
  // ist nur bei stepSimStumm/bahnLauf/staffelPaarProbe/spieleBahn true, keiner davon rendert.
  //   Duell entschieden (beide fertig, Gegner-Urteil schon gezeigt) -> gross fuer den Sieger
  //   Kuehner Versuch geglueckt (Punktesieg)                        -> mittel fuer u.side
  //   Gueltiger Versuch                                             -> klein fuer u.side
  // Die Stufe "finale" (Spiel entschieden) loest seit 07.10. der Endstand-Nachlauf aus
  // (endstandVormerken() im done-Zweig von updateHudBuehne()), nicht diese Funktion.
  function hebenFeierAmUrteil(u,r){
    if(stumm||!r)return;
    if(hebenDuellEntschieden(u,true)){
      const g=hebenGegner(u);
      const sieger=u.duellGewonnen?u.side:(g&&g.duellGewonnen?g.side:null);
      // Anker: der Duell-Sieger auf der Plattform (seine Spalte HEBEN_SPALTE, Hoehe knapp ueber
      // dem Fusspunkt H*0.46). Das Konzept schlug die Plattformmitte vor; im Screenshot las sich
      // ein Konfettiwurf ZWISCHEN den beiden Hebern aber wie "irgendwas explodiert", ueber dem
      // Sieger dagegen eindeutig als "sein Team feiert ihn".
      if(sieger!=null){ teamFeierAusloesen(sieger,"gross",{x:W*HEBEN_SPALTE[sieger],y:H*0.46}); return; }
    }
    if(r.kuehn&&r.punktesieg)teamFeierAusloesen(u.side,"mittel",null);
    else if(r.gueltig)teamFeierAusloesen(u.side,"klein",null);
  }

  // TICKER/SCHWEBER AM LAMPEN-MOMENT, NICHT AN DER ENTHUELLUNG (Folgefund zu PR #1091, Task
  // #35, 01.10.). PR #1091 selbst nennt das unter "Begruendete Entscheidungen" woertlich als
  // offenen Punkt: "Ticker unveraendert. Der Ticker schreibt bei Heben generell zur
  // Enthuellung, auch die Zeile 'Zweikampf ...' beim 6. Versuch. Das liegt ausserhalb dieses
  // Punktes." -- UND: "Lampen-Moment statt Enthuellung ... Ein moeglicher Folgepunkt, wenn
  // das einheitlich sein soll."
  //
  // DER FUND: stepBuehne() rief bislang an der ENTHUELLUNG (`u.aktuell++`, Uebergang
  // boden->antritt) direkt vier Dinge auf, die r.gueltig/r.punktesieg/r.verletzt/u.zweikampf/
  // u.nullwertung lesen und damit das Urteil VOR der Lampe verraten:
  //   1. Der kg/X-Schweber (`schwebe({txt:r.gueltig?r.kg+" kg":"X", _def:!r.gueltig, ...})`) --
  //      zeigt "X" (durchgestrichen/rot, `_def`) sofort bei einem Fehlversuch.
  //   2/3. Die PUNKTESIEG!/VERLETZT!-Pops.
  //   4. Die Ticker-Zeile selbst: `r.ereignis` traegt WOERTLICH "gueltig"/"ungueltig" im Text
  //      ("Reißen, 2. Versuch, 152 kg — gültig"), dazu die KUEHNER-VERSUCH-Ausgangszeilen und
  //      die abschliessende "Zweikampf .../NULLWERTUNG"-Zeile beim 6. Versuch (dieselbe
  //      `u.zweikampf`/`u.nullwertung`, die PR #1091 fuer die Kaderleiste schon gegatet hat).
  // Nachgemessen (Playwright, Produktionsmodus): die Ticker-Zeile und der Schweber standen
  // schon im selben Frame wie die Enthuellung, rund ANTRITT_T+ZUG_T (~2s bei Standardtempo,
  // PR #1091 misst exakt 6964ms Ticker gegen 8955ms Lampen-Moment fuer denselben Versuch) VOR
  // dem Uebergang zug->hoch|ablage, an dem Kampfrichterlampen (bodenHeben()), Versuchstafel
  // (zeichneHeben()) und Team-Feier (hebenFeierAmUrteil() oben) erst umschalten.
  //
  // DER FIX: exakt dasselbe Muster wie hebenFeierAmUrteil() direkt darueber -- diese Funktion
  // lebt in stepHeben() und wird GENAU am Uebergang zug->hoch|ablage aufgerufen (s.
  // Aufrufstelle oben), also im selben Frame, in dem auch Lampen/Versuchstafel/Team-Feier
  // umschalten. stepBuehne() loest an der Enthuellung nur noch das aus, was KEIN Spoiler fuer
  // DIESEN Versuch ist: den Ansage-Gong, `letzterHebenZug`/`u.lunge` (fuer die Antritt-
  // Animation/Versuchstafel noetig, die ihre Faerbung selbst ueber `vizPhase` gatet), den
  // G1-Team-Banner (haengt nur an schon ENTSCHIEDENEN frueheren Duellen) und die G3-Ansage-
  // Aenderung (die angesagte Last ist die VOR dem Versuch oeffentliche Zielzahl, nicht ihr
  // Ausgang -- derselbe Unterschied, den auch das "laufend"-Kaestchen der Versuchstafel macht).
  //
  // KEIN rr(), keine Schreibzugriffe auf u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done (Vertrag aus buehnenBewegung()-Kommentar) -- `feed()`/
  // `schwebe()` pruefen `stumm` selbst und sind damit im Messpfad (disziplinProbe()/
  // miss-alle-disziplinen.mjs durchlaufen buehnenBewegung()/stepHeben() mit) wirkungslose
  // No-Ops, exakt wie beim schon bestehenden `sfx("gewichtheben","ansage")` in stepBuehne().
  // Volle feed()-Signatur durchgereicht (`side,txt,big,caption,kind`), kein verkuerzter
  // Wrapper (Silent-Argument-Truncation-Falle bei zusaetzlichen Parametern).
  function hebenTickerAmUrteil(u,r){
    if(!r)return;
    // Immer gesetzt, auch bei `stumm` (billige Zuweisung, kein rr(), keine U-/TEILNEHMER-
    // Mutation) -- genau das Muster, mit dem stepBuehne() `letzterHebenZug` schon ungegated
    // setzt. Gelesen wird die Variable ohnehin nur beim Zeichnen (zeichneHeben()), also nie im
    // Messpfad.
    letzterHebenLampenZug={u,r};
    if(stumm)return;
    const zeigeKg=sinclairAnzeige(r.kg,u.groesse);
    const versuchBig=(r.gueltig&&r.versuch===hebenVersucheAnzahl())||r.kuehn;
    schwebe({x:0,y:0,txt:r.gueltig?r.kg+" kg":"X",life:1,
      crit:versuchBig,_def:!r.gueltig,_teilnehmer:u.id});
    if(r.punktesieg)schwebe({x:0,y:0,txt:"PUNKTESIEG!",life:1.3,crit:true,_teilnehmer:u.id});
    if(r.verletzt)schwebe({x:0,y:0,txt:"VERLETZT!",life:1.3,crit:true,_def:true,_teilnehmer:u.id});
    const scheiterTxt=r.scheiterOrt?(" ("+r.scheiterOrt+" gescheitert)"):"";
    feed(u.side,u.n+" ("+(u.rolle||"Heber")+") — "
      +r.ereignis.replace(r.kg+" kg",zeigeKg+" kg")+scheiterTxt
      +" · gegen "+u.gegnerN+", Duell "+((u.duellNr??0)+1)+".",versuchBig,undefined,
      r.kuehn?"kuehnerVersuch":"letzterVersuch");
    if(r.kuehn){
      if(r.punktesieg)
        feed(u.side,"KÜHNER VERSUCH GEGLÜCKT — "+u.n+" wagt mehr als nötig, um zu gewinnen. Punktesieg!",true,undefined,"punktesieg");
      else if(r.verletzt)
        feed(u.side,"KÜHNER VERSUCH GESCHEITERT — "+u.n+" verletzt sich beim Wagnis!",true,undefined,"verletzt");
      else
        feed(u.side,"Kühner Versuch von "+u.n+" scheitert knapp.",true,undefined,"knappVorbei");
    }
    if(u.aktuell+1>=BB().rundenN)
      feed(u.side,u.n+": Zweikampf "+(u.nullwertung?"NULLWERTUNG"
        :sinclairAnzeige(u.zweikampf,u.groesse)+" kg ("+u.zweikampf+" Sinclair)")+".",true,undefined,
        u.nullwertung?"nullwertung":"zweikampf");
  }

  // SICHTBARER ZWEIKAMPF (F1-Broadcast-Audit Runde 2, 30.09., Punkt 2: "Gewichtheben verraet
  // das Ergebnis vor dem Start"). `u.summe` ist bei Gewichtheben schon ab baueHebenDuelle()
  // der FERTIGE Zweikampf (s. dort -- und so muss es bleiben, MOTOREN[...].wert() und damit die
  // Rangtreue lesen genau diese Zahl; stepBuehne() zaehlt sie fuer Heben bewusst nicht auf).
  // Kaderleiste (#kmitte, Kachelzahl, Kachelbalken) und die Team-Balken ueber dem Canvas
  // lasen sie aber direkt und zeigten damit die Endwerte aller zwoelf Heber schon im Einlauf
  // (Audit Bild 05, Tabelle 6.3: "0 : 0 / 2244 : 1812" vor dem ersten Versuch).
  //
  // Diese Funktion ist die ANZEIGE-Fassung derselben Groesse: bestes gueltiges Reissen plus
  // bestes gueltiges Stossen, aber nur aus Versuchen, deren URTEIL schon gezeigt ist -- also
  // derselbe Lampen-Moment wie hebenFeierAmUrteil()/hebenDuellEntschieden(u,true): ein frisch
  // enthuellter Versuch zaehlt erst, wenn stepHeben() ihn aus "antritt"/"zug" entlassen hat
  // (Spoiler-Regel: Kampfrichterlampe, Versuchstafel, Team-Feier und jetzt auch die Kaderleiste
  // schalten im selben Frame). Nach `done` gilt wie dort nur die Enthuellung.
  // NULLWERTUNG, sobald sie feststeht: ist eine Uebung mit allen ihren Versuchen gezeigt und
  // keiner war gueltig, steht der Heber bei 0 -- dieselbe Regel wie `u.nullwertung` in
  // baueHebenDuelle(), nur zum Zeitpunkt, an dem sie der Zuschauer kennt.
  // Am Ende (alle Versuche gezeigt) ist das Ergebnis damit identisch mit `u.summe`: die Lasten
  // steigen nach einem gueltigen Versuch strikt (lastFuer(): mindestens beste+1), das Maximum
  // der gueltigen Versuche ist also genau besteReissen/besteStossen.
  // Reine Anzeige: liest nur u.aktuell/u.runden/u.vizPhase/done, schreibt nichts, kein rr().
  function hebenSichtbareSumme(u){
    if(!u||!u.runden)return 0;
    let n=Math.max(0,Math.min(u.runden.length,u.aktuell+1));
    if(n>0&&!done&&(u.vizPhase==="antritt"||u.vizPhase==="zug"))n--;
    const beste={reissen:0,stossen:0}, gezeigt={reissen:0,stossen:0}, gesamt={reissen:0,stossen:0};
    u.runden.forEach((r,i)=>{
      if(!r||!(r.uebung in gesamt))return;
      gesamt[r.uebung]++;
      if(i>=n)return;
      gezeigt[r.uebung]++;
      if(r.gueltig&&r.kg>beste[r.uebung])beste[r.uebung]=r.kg;
    });
    for(const ue of ["reissen","stossen"])
      if(gesamt[ue]>0&&gezeigt[ue]>=gesamt[ue]&&beste[ue]<=0)return 0;
    return Math.round(beste.reissen+beste.stossen);
  }

  // ================== ZIEL 5: SPEED-SCHACH BEWEGT SICH (stepSchach) ==================
  // Opus-Plan "opus-plan-zehn-disziplinen-alle-kategorien-09-10.md" Abschnitt 5.1 (Platz 5,
  // Movement 80 -> 95, M2+M4). Vierter Zweig in buehnenBewegung() (:art.schach-Gate, PR 0.3
  // hat es leer vorbereitet). Der Motorkommentar bei BUEHNE_ART["speed-schach"] sagt selbst,
  // die Zugfolge sei "eine plausible Zugfolge", keine echte Schachlogik — das AENDERT DIESE
  // FUNKTION NICHT: sie liest nur, was `zeichneSchach()` ohnehin schon liest
  // (a/b.aktuell/runden/brett/side, `schachFokus`, `art.erfolgWort/failWort`), und schreibt
  // ausschliesslich drei neue, praesentationale viz*-Felder. HARTER VERTRAG WIE BEI
  // stepKuer()/stepCypher() (s. dortige Kommentare, woertlich uebernommen): niemals rr(),
  // niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/
  // buehneZeiger/done anfassen — disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese
  // Funktion mit jedem Frame mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  //
  // NUR DAS FOKUS-BRETT (schachFokus) bekommt eine Gleit-/Uhr-Animation: die fuenf Minis
  // zeigen ohnehin nur Kreise auf 6px-Feldern (kein Platz fuer eine sichtbare
  // Gleitbewegung, s. zeichneSchachBrett()), und nur das Fokus-Brett zeichnet echte
  // Figuren-Sprites. Springt die Regie (alle 3s) auf ein anderes Brett, faengt die
  // Animation dort einfach bei ihrem naechsten enthuellten Zug neu an — kein Zustand
  // haengt am vorherigen Fokus, kein Sonderfall noetig.
  //
  // UHR: `schachUhrWert(u,art)` ist dieselbe Formel, die zeichneSchach() bisher als lokale
  // Konstante `uhr` gefuehrt hat (s. dort, jetzt ein Aufruf hierher) — rein praesentational,
  // in keiner Formel gelesen. stepSchach() naehert u.vizUhrAnzeige an diesen Wert an
  // (exponentiell, wie NAECHER() bei stepCypher oben), statt ihn beim naechsten Zug
  // schlagartig zu setzen — genau das macht aus "springt alle 0,5s um 8 oder 20" ein
  // sichtbares Herunterticken (M2/M4).
  const SCHACH_GLEIT_T=0.28, SCHACH_SCHLAG_T=0.18;
  function schachUhrWert(u,art){
    // ECHTE UHR (Speed-Schach Stufe 1, BUEHNE_FLAGS.speedSchachUhr>=1): setz() schreibt die
    // Restzeit nach jedem Zug auf den Rundeneintrag (`r.uhr`) — die Anzeige zeigt dann genau die
    // Uhr, die auch ueber das Brett entscheidet, statt der alten 8/20-s-Kulisse. Vor dem
    // ersten enthuellten Zug stehen 180 s. Ohne Flag fehlt `r.uhr`, und es bleibt beim Bisherigen.
    if(u.runden[0]&&u.runden[0].uhr!=null){
      // BUEHNE MEHR INHALT (29.11.): hat der Gegner am Brett schon die naechste Partie begonnen, steht diese Uhr wieder voll.
      if(bnBloecke(art)>1&&u.aktuell>=0){
        const g=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
        if(g&&bnBlockVon(art,g.aktuell)>bnBlockVon(art,u.aktuell)&&bnLokal(art,u.aktuell)===bnBlockN(art)-1)return SCHACH_UHR_START;
      }
      return u.aktuell>=0&&u.runden[u.aktuell]?u.runden[u.aktuell].uhr:SCHACH_UHR_START;
    }
    let t=180;
    for(let i=0;i<=u.aktuell;i++){ const r=u.runden[i]; if(r)t-=(r.ereignis===art.erfolgWort?8:20); }
    return Math.max(0,t);
  }
  // KANN DIESE UHR NOCH FALLEN? (Speed-Schach Stufe 1) — spoilerfrei aus der bereits
  // enthuellten Restzeit und dem schlechtesten Fall fuer die verbleibenden Zuege (alle
  // schwach). Liest nur u.runden[0..u.aktuell], u.TEMPO und u.ansage. Ohne Flag (kein `uhr`
  // auf den Runden) immer false — S-F2 verhaelt sich dann exakt wie vorher.
  // ================== DUELLE NACHEINANDER (Auftrag s, 28.11.) ==================
  // S-F2 ("das letzte Brett entscheidet"): Ab Zug 6 ist ein Brett vorzeitig entschieden, wenn der Rueckstand groesser ist
  // als das, was der Zurueckliegende in seinen restlichen Zuegen noch holen kann, und der Fuehrende nicht mehr auf Zeit
  // fallen kann. Liefert den Fuehrenden oder null. Rein brettlokal (liest nur u/gegner), unveraendert aus stepBuehne()
  // herausgezogen, damit schachRemisVorab() dieselbe Pruefung faehrt.
  function schachVorzeitigFuehrend(u,gegner,v,art){
    if(u.vizSchachAufgegeben||!(u.aktuell+1>=6&&u.aktuell+1<art.rundenN)||!(gegner.aktuell>=u.aktuell))return null;
    const imRueckstand=v<0?u:(v>0?gegner:null);
    // MIT ECHTER UHR (Speed-Schach Stufe 1) ist ein Punktvorsprung nur dann "uneinholbar", wenn der Fuehrende auch nicht
    // mehr auf Zeit verlieren kann. schachKannNochFallen() liest nur bereits enthuellte Zuege; ohne Flag immer false.
    const fuehrendKandidat=imRueckstand?(imRueckstand===u?gegner:u):null;
    if(imRueckstand&&buehneMaxRestPunkte(imRueckstand,art)<Math.abs(v)&&!schachKannNochFallen(fuehrendKandidat,art))
      return fuehrendKandidat;
    return null;
  }
  // S-F1, brettlokaler Teil: Zug >= SCHACH_REMIS_AB_ZUG, Vorteil nahe null, Brett weder auf Zeit noch vorzeitig entschieden,
  // Gegen-Gate (nur die zweite Seite eines Zugpaars prueft).
  function schachRemisLokal(u,gegner,v,art){
    return u.zeitSieg==null&&!u.schachRemis&&!u.vizSchachAufgegeben
      &&u.aktuell+1>=SCHACH_REMIS_AB_ZUG&&gegner.aktuell>=u.aktuell
      &&Math.abs(v)<SCHACH_REMIS_SCHWELLE;
  }
  // S-F1, Mannschaftsblick: die Brettpunkte der UEBRIGEN, bereits entschiedenen Bretter liegen innerhalb der Toleranz.
  // Der einzige Teil der Schach-Buchung, der von der Enthuellungsreihenfolge abhaengt.
  function schachRemisTeamGleichauf(u,art){
    let team0=0,team1=0;
    for(const x of TEILNEHMER){
      if(x.side!==0||x.brett==null||x.brett===u.brett)continue;
      const y=TEILNEHMER.find(z=>z.side===1&&z.brett===x.brett);
      if(!y)continue;
      const entschieden=(x.aktuell+1>=art.rundenN&&y.aktuell+1>=art.rundenN)
        ||x.vizSchachAufgegeben||x.schachRemis;
      if(!entschieden)continue;
      const px=duellBrettPunkte(art,x);
      team0+=px; team1+=(1-px);
    }
    return Math.abs(team0-team1)<=SCHACH_REMIS_TEAM_TOLERANZ;
  }
  // SCHATTENLAUF AUF DER PARALLELEN ZEITACHSE: faehrt die parallele Warteschlange (Zug 1 aller Bretter, dann Zug 2, ...)
  // trocken durch -- nur `aktuell`, `vizSchachAufgegeben` und `schachRemis`, mit denselben drei Pruefungen wie
  // stepBuehne(), ohne feed(), ohne rr() -- und merkt sich je Brett den Zugindex, an dem das Remis fiel. Danach steht
  // jeder Teilnehmer wieder exakt wie vorher (Felder, die vorher fehlten, werden wieder entfernt).
  function schachRemisVorab(art,queue){
    const plan=new Map();
    const eigen=(u,k)=>Object.prototype.hasOwnProperty.call(u,k);
    const sicher=TEILNEHMER.map(u=>({u,akt:u.aktuell,
      auf:eigen(u,"vizSchachAufgegeben")?{w:u.vizSchachAufgegeben}:null,
      rem:eigen(u,"schachRemis")?{w:u.schachRemis}:null}));
    try{
      for(const u of queue){
        if(!u)continue;
        u.aktuell++;
        if(!u.verlauf)continue;
        const v=u.verlauf[u.aktuell];
        const gegner=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        if(!gegner)continue;
        if(schachVorzeitigFuehrend(u,gegner,v,art)){ u.vizSchachAufgegeben=true; gegner.vizSchachAufgegeben=true; }
        if(schachRemisLokal(u,gegner,v,art)&&schachRemisTeamGleichauf(u,art)){
          u.schachRemis=true; gegner.schachRemis=true; plan.set(u.brett,u.aktuell);
        }
      }
    } finally {
      for(const s0 of sicher){
        s0.u.aktuell=s0.akt;
        if(s0.auf)s0.u.vizSchachAufgegeben=s0.auf.w; else delete s0.u.vizSchachAufgegeben;
        if(s0.rem)s0.u.schachRemis=s0.rem.w; else delete s0.u.schachRemis;
      }
    }
    return plan;
  }
  // ================== BUEHNE MEHR INHALT (29.11.): SPEED-SCHACH ALS MATCH UEBER DREI PARTIEN ==================
  // Je Brett drei Partien zu je `blockN` Zuegen (setz() rechnet jede Partie wie die bisherige Einzelpartie: eigene Uhr, eigenes
  // Blaettchen, Ansage je Partie geplant). Partie-Ergebnis fuer Seite a:
  //   - genau einer hat in DIESER Partie das Blaettchen fallen lassen -> Zeitsieg (1 / 0);
  //   - sonst Remis (½), wenn ab Zug SCHACH_REMIS_AB_ZUG der Partie der Vorteil unter SCHACH_REMIS_SCHWELLE liegt UND der
  //     Matchstand vor dieser Partie ausgeglichen ist (S-F1 auf Brettebene: wer im Match hinten liegt, spielt weiter; der
  //     Mannschaftsblick ueber die anderen Bretter entfaellt, die Entscheidung haengt damit nicht an der Enthuellungsfolge);
  //   - sonst das Vorzeichen des Partie-Vorteils (gleich = ½).
  // Das Brett gewinnt, wer mehr Partiepunkte hat; gleich = Remis (½ : ½). `u.vorteil` traegt die Partiepunkt-Differenz (damit lesen
  // duellBrettPunkte()/duellBrettSieg() und alle Anzeigen den Matchstand), `u.verlauf` den Vorteil INNERHALB der laufenden Partie.
  // `u.summe`/wert() bleiben die eigenen Zugpunkte. Kein rr(), rein aus den fertigen runden[].
  function schachMatchAuswerten(art,a,b){
    const N=bnBlockN(art), P=bnBloecke(art);
    const verlaufA=[], partienA=[], partienB=[];
    let pa=0,pb=0;
    for(let k=0;k<P;k++){
      const fa=a.flaggJePartie?a.flaggJePartie[k]:null, fb=b.flaggJePartie?b.flaggJePartie[k]:null;
      const zeit=(fa!=null)!==(fb!=null);
      const matchGleich=pa===pb;
      let lauf=0, remisZug=null;
      for(let rl=0;rl<N;rl++){
        const ri=k*N+rl;
        lauf+=(a.runden[ri]?a.runden[ri].punkte:0)-(b.runden[ri]?b.runden[ri].punkte:0);
        verlaufA.push(lauf);
        if(remisZug==null&&!zeit&&matchGleich&&rl+1>=SCHACH_REMIS_AB_ZUG&&Math.abs(lauf)<SCHACH_REMIS_SCHWELLE)remisZug=ri;
      }
      let ea, wie;
      if(zeit){ ea=fa==null?1:0; wie="zeit"; }
      else if(remisZug!=null){ ea=0.5; wie="remis"; }
      else { ea=lauf>0?1:lauf<0?0:0.5; wie=lauf===0?"gleich":"vorteil"; }
      pa+=ea; pb+=1-ea;
      partienA.push({nr:k+1, vorteil:lauf, ergebnis:ea, wie, remisZug, stand:[pa,pb]});
      partienB.push({nr:k+1, vorteil:-lauf, ergebnis:1-ea, wie, remisZug, stand:[pb,pa]});
    }
    a.verlauf=verlaufA; b.verlauf=verlaufA.map(v=>-v);
    a.partien=partienA; b.partien=partienB;
    a.matchPunkte=pa; b.matchPunkte=pb;
    a.vorteil=pa-pb; b.vorteil=pb-pa;
  }
  // Partie, die `u` gerade spielt (0-basiert), und die Partiepunkte beider Seiten aus den bereits GESPIELTEN Partien
  // (beide Seiten haben den letzten Zug der Partie enthuellt) -- spoilerfrei fuer Kopf, Brett und Zwischenstand.
  function schachMatchStandLaufend(art,u){
    const gegner=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
    if(!u.partien||!gegner)return {pa:0,pb:0,fertig:0};
    const N=bnBlockN(art), beide=Math.min(u.aktuell,gegner.aktuell)+1;
    const fertig=Math.max(0,Math.min(u.partien.length,Math.floor(beide/N)));
    let pa=0,pb=0; for(let k=0;k<fertig;k++){ pa+=u.partien[k].ergebnis; pb+=1-u.partien[k].ergebnis; }
    return {pa,pb,fertig};
  }
  // Ticker beim Enthuellen: Remis einer Partie und ihr Ende (mit Matchstand). Nur die zweite Seite eines Zugpaars meldet.
  function schachMatchMelden(u,gegner,art){
    if(!u.partien||!(gegner.aktuell>=u.aktuell))return;
    const N=bnBlockN(art), k=bnBlockVon(art,u.aktuell), rl=bnLokal(art,u.aktuell);
    const a=u.side===0?u:gegner, b=u.side===0?gegner:u;
    const pt=a.partien[k]; if(!pt)return;
    const brett="Brett "+((u.brett??0)+1)+", Partie "+(k+1)+" von "+bnBloecke(art);
    const stand=(p)=>fmtBrettpunkte(p.stand[0])+" : "+fmtBrettpunkte(p.stand[1]);
    if(pt.remisZug===u.aktuell){
      feed(0,brett+": Remis vereinbart — ausgeglichenes Endspiel bei ausgeglichenem Match (Matchstand "+stand(pt)+").",
        buehneBahnGrossDrosseln(true,true),undefined,"remis");
    }
    if(rl===N-1){
      const letzte=k===bnBloecke(art)-1;
      const sieger=pt.ergebnis>0.5?a:pt.ergebnis<0.5?b:null;
      const wie=pt.wie==="zeit"?" auf Zeit":pt.wie==="remis"?"":" nach Vorteil";
      const txt=brett+": "+(sieger?sieger.n+" gewinnt"+wie:"Remis")+" — Matchstand "+a.n+" "+stand(pt)+" "+b.n
        +(letzte?".":(Math.abs(pt.stand[0]-pt.stand[1])>bnBloecke(art)-1-k?" (Match entschieden, Partie "+(k+2)+" wird ausgespielt).":"."));
      // Nur Ticker: die Zwischenstand-Karte der folgenden Pause zeigt den Matchstand gross (Sichtpruefung 29.11.).
      feed(0,txt,false,undefined,letzte?undefined:"zwischenstand");
    }
  }
  // Warteschlange Duell fuer Duell: stabil nach Duell-Schluessel (Rubber, sonst Brett) sortiert; Teilnehmer ohne Brett
  // (Unterzahl-Sicherheitsnetz) ans Ende. Dieselbe Menge, dieselbe Laenge, nur andere Reihenfolge.
  // DAUER NACH KADERGROESSE (30.11.): die nach Duell sortierte Warteschlange stabil nach Block umordnen (Block 1 aller Duelle, dann Block 2).
  function duellQueueBlockweise(queue,art){
    const NB=bnBlockN(art), z=new Map();
    return queue.map((u,i)=>{ const idx=u?(z.get(u)||0):0; if(u)z.set(u,idx+1); return {u,i,b:Math.floor(idx/NB)}; })
      .sort((x,y)=>x.b-y.b||x.i-y.i).map(x=>x.u);
  }
  function duellQueueSortieren(queue){
    const key=(u)=>{ const k=u?(u.rubberIdx??u.brett):null; return k==null?Infinity:k; };
    return queue.map((u,i)=>({u,i,k:key(u)})).sort((a,b)=>a.k-b.k||a.i-b.i).map(x=>x.u);
  }
  // Das Duell, das gerade laeuft (Schluessel = Rubber bzw. Brett des zuletzt enthuellten Eintrags, vor dem ersten der
  // erste), oder null, wenn die Warteschlange nicht Duell fuer Duell laeuft. Fokus/Kamera von Tennis, Fechten und
  // Schach haengen daran, statt alle drei Sekunden auf das knappste Brett zu springen.
  function duellLaufendesBrett(){
    if(!duellQueueNacheinander||!buehneQueue.length)return null;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return null;
    const k=u.rubberIdx??u.brett;
    return k==null?null:k;
  }
  // Duell-Nummer (1-basiert) und Anzahl der Duelle, in der Reihenfolge der Warteschlange.
  function duellNummer(u){
    const keys=[];
    for(const x of buehneQueue){ const k=x?(x.rubberIdx??x.brett):null; if(k!=null&&!keys.includes(k))keys.push(k); }
    const k=u.rubberIdx??u.brett;
    return {nr:keys.indexOf(k)+1,von:keys.length};
  }
  function schachKannNochFallen(u,art){
    if(!u||!u.runden[0]||u.runden[0].uhr==null)return false;
    const jetzt=u.aktuell>=0&&u.runden[u.aktuell]?u.runden[u.aktuell].uhr:SCHACH_UHR_START;
    if(jetzt<=0)return true;
    const rest=art.rundenN-1-u.aktuell;
    return jetzt-rest*schachZugZeit(u,false,u.ansage||"normal")<=0;
  }
  function stepSchach(dt,art){
    if(!TEILNEHMER.length)return;
    const fb=schachFokus;
    const a=TEILNEHMER.find(u=>u.side===0&&u.brett===fb);
    const b=TEILNEHMER.find(u=>u.side===1&&u.brett===fb);
    if(a&&b){
      const halb=(a.aktuell+1)+(b.aktuell+1);
      if(a.vizSchachHalb==null){ a.vizSchachHalb=halb; a.vizSchachGlideT=0; }
      else if(halb>a.vizSchachHalb){
        // Neuer Halbzug seit dem letzten Frame enthuellt — die Gleitbewegung faengt von
        // vorn an. Der ZIEHER (wer diesen Halbzug gerade enthuellt bekam, dieselbe Parity-
        // Regel wie `letzterZieher` in zeichneSchach()) bekommt zusaetzlich den Hand-Schlag
        // auf die eigene Uhr — in echtem Blitzschach draueckt, wer gezogen hat, die eigene
        // Taste, nicht der Gegner.
        a.vizSchachHalb=halb; a.vizSchachGlideT=SCHACH_GLEIT_T;
        const zieher=(halb%2===1)?a:b;
        zieher.vizUhrSchlagT=SCHACH_SCHLAG_T;
      } else if(a.vizSchachGlideT>0){
        a.vizSchachGlideT=Math.max(0,a.vizSchachGlideT-dt);
      }
      for(const u of [a,b]){
        if(u.vizUhrSchlagT>0)u.vizUhrSchlagT=Math.max(0,u.vizUhrSchlagT-dt);
        const ziel=schachUhrWert(u,art);
        if(u.vizUhrAnzeige==null)u.vizUhrAnzeige=ziel;
        else u.vizUhrAnzeige+=(ziel-u.vizUhrAnzeige)*(1-Math.exp(-dt/0.25));
      }
    }
  }

  // ================== ZIEL 10: FECHTEN BEWEGT SICH (stepFechten) ==================
  // Scorecard-Fund (docs/design/gesamtstand-fertigstellungsgrad-alle-disziplinen-09-10.md,
  // Fechten-Zeile, 16.09.): Movement 35 %, Assets 55 % — mit Abstand die schwaechsten zwei
  // Achsen. Seit dem Chassis-Umzug (03.09., docs/design/tennis-fechten-buehne-umsetzung.md)
  // lief Fechten rein optisch ueber den generischen Buehnen-Duell-Zweig (wie Speed-Schach/
  // Tennis VOR deren eigener Politur): kein eigenes Buehnenbild, keine eigene Bewegung, keine
  // Waffen-Requisite in der Hand (s. FECHTEN_HAND-Kommentar oben bei DISZIPLIN_PROP).
  // `BUEHNE_ART.fechten` traegt das Flag `fechten:true` und buehnenBewegung() den
  // typeof-gewachten Aufruf schon seit PR 0.3 ("Ziel 10") — diese Funktion ist der Nachzug,
  // den der Kommentar dort ankuendigt.
  //
  // HARTER VERTRAG WIE BEI stepSchach()/stepCypher() (Kommentar dort woertlich uebernommen):
  // niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/
  // buehneZeiger/done anfassen — nur neue, praesentationale `viz*`-Felder auf `u`.
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt. Rezept/wert()/Erfolgskurve/
  // rundenN/failAbzug (BUEHNE_ART.fechten) sind in dieser PR nicht angefasst.
  //
  // WARUM EINE ECHTE ZUSTANDSMASCHINE, NICHT NUR u.lunge ABLESEN (wie zeichneTennis() es fuer
  // den Ballwechsel tut): ein Ausfallschritt braucht drei sichtbar unterschiedene Phasen (hin,
  // zurueck, Grundstellung), eine Parade eine vierte, unabhaengige — die noetig ist, WEIL sie
  // an ein Ereignis (den Fehlschlag) auf einem ANDEREN Teilnehmer haengt als dem, der gerade
  // enthuellt wurde (dem Angreifer). Dafuer gibt es kein bestehendes viz*-Feld, deshalb der
  // eigene, u.aktuell-getriebene Zustandsautomat wie bei stepSchach()/stepCypher().
  //
  // ZUSTAENDE (u.vizFechtPhase): "engarde" (Grundstellung, Default/nach Rueckkehr), "ausfall"
  // (der Angreifer stoesst nach vorn), "erholung" (derselbe Angreifer geht zurueck in die
  // Grundstellung), "parade" (der GEGNER weicht/pariert bei einem Fehlschlag des Angreifers,
  // s. Auftrag Punkt 1). u.vizFunkeT ist unabhaengig davon ein reiner Anzeige-Timer fuer den
  // Klingenkontakt-Effekt bei einem Treffer (auf BEIDEN Beteiligten gesetzt, s.
  // zeichneFechten()).
  //
  // ANTI-FREEZE (M1, dasselbe wiederkehrende Risikomuster wie in der Scorecard unter
  // "eingefrorene Sprite-Animation" beschrieben): u.vizFechtBounceT laeuft IMMER, auch
  // ausserhalb von Ausfall/Parade — ein sehr kleiner, dauerhafter Grundstellungs-Wipper
  // (zeichneFechten() liest ihn als vizFechtBob), damit ein wartender Fechter nie als
  // Standbild einfriert, selbst wenn gerade kein Treffer/Fehlschlag enthuellt wird.
  const FECHT_AUSFALL_T=0.22, FECHT_ERHOL_T=0.24, FECHT_PARADE_T=0.28, FECHT_FUNKE_T=0.24;
  const FECHT_AUSFALL_PX=30, FECHT_PARADE_PX=11;
  // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1): 2,5 s
  // Nachleuchten, genau das "Nachleuchten"-Prinzip aus Abschnitt 2.4 des Dokuments (ein
  // Ereignis von 0,5 s hinterlaesst eine Spur, die laenger stehen bleibt als das Ereignis
  // selbst).
  const FECHT_LAMPE_T=2.5;
  function stepFechten(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild schachUhrWert()/vizSchachHalb-Vergleich bei
    // stepSchach oben): u.vizFechtAktuell haelt fest, welchen Durchgang diese Funktion fuer
    // `u` zuletzt gesehen hat. Anders als bei Speed-Schach (ein einzelnes Fokus-Brett) laeuft
    // Fechten OHNE Spotlight — alle Bretter gleichzeitig, wie bei Tennis — deshalb hier eine
    // Schleife ueber ALLE Teilnehmer statt nur ueber ein Brettpaar.
    for(const u of TEILNEHMER){
      if(u.brett==null)continue; // Sicherheitsnetz, sollte bei art.duell nie greifen.
      if(u.vizFechtAktuell==null)u.vizFechtAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizFechtAktuell){
        u.vizFechtAktuell=u.aktuell;
        u.vizFechtPhase="ausfall"; u.vizFechtT=0;
        const r=u.runden[u.aktuell];
        // F-B1 -- TREFFERLAMPE (s. FECHT_LAMPE_T-Kommentar oben): leuchtet auf der Seite
        // dieses Fechters, unabhaengig vom Gegner (der eigene Erfolg zaehlt, auch wenn der
        // Gegner denselben Gang ebenfalls trifft -- Doppeltreffer, Dokument-Tabelle
        // Abschnitt 5: beide Lampen leuchten dann unabhaengig voneinander, eine je Seite).
        if(r&&r.ereignis===art.erfolgWort)u.vizLampeT=FECHT_LAMPE_T;
        const gegner=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        if(gegner){
          if(r&&r.ereignis===art.erfolgWort){
            // TREFFER: Klingenkontakt-Funke auf BEIDEN Fechtern dieses Brettes
            // (zeichneFechten() zeichnet ihn einmal am Beruehrungspunkt, s. dort) — der Gegner
            // bleibt sonst in seiner aktuellen Phase (kein Ausweich-Sonderfall bei einem
            // Treffer, nur bei einem Fehlschlag, s. Auftrag Punkt 1).
            u.vizFunkeT=FECHT_FUNKE_T; gegner.vizFunkeT=FECHT_FUNKE_T;
            sfx("fechten","klingen"); sfx("fechten","treffer");
          } else {
            // FEHLSCHLAG: der Gegner pariert/weicht aus — eigener Zustand auf dem GEGNER,
            // nicht auf dem Angreifer (der bleibt im Ausfall, s. Auftrag Punkt 1: "ein
            // Parade-Ausweichen bei Fehlschlag" ist eine Reaktion des Verteidigers).
            gegner.vizFechtPhase="parade"; gegner.vizFechtT=0;
            sfx("fechten","klingen"); sfx("fechten","halt");
          }
        }
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein FRISCH auf
    // "ausfall"/"parade" gesetzter Teilnehmer in DEMSELBEN Frame schon eine (winzige)
    // Fortschrittszahl bekommt statt einen Frame lang bei 0 zu haengen — dieselbe Reihenfolge
    // wie bei stepKuer/stepCypher (erst Ereignis erkennen, danach alle Uhren einmal
    // weiterlaufen lassen).
    for(const u of TEILNEHMER){
      if(u.brett==null)continue;
      if(u.vizFunkeT>0)u.vizFunkeT=Math.max(0,u.vizFunkeT-dt);
      if(u.vizLampeT>0)u.vizLampeT=Math.max(0,u.vizLampeT-dt);
      const phase=u.vizFechtPhase;
      if(phase==="ausfall"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_AUSFALL_T){ u.vizFechtPhase="erholung"; u.vizFechtT=0; }
      } else if(phase==="erholung"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_ERHOL_T){ u.vizFechtPhase="engarde"; u.vizFechtT=0; }
      } else if(phase==="parade"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_PARADE_T){ u.vizFechtPhase="engarde"; u.vizFechtT=0; }
      }
      // GRUNDSTELLUNGS-WIPPER (M1, Anti-Freeze) — laeuft immer, unabhaengig von der Phase
      // oben; `+u.id` phasenverschiebt jedes Brett gegen die anderen, damit nicht alle
      // Fechter im Gleichtakt wippen.
      u.vizFechtBounceT=(u.vizFechtBounceT||0)+dt;
      u.vizFechtBob=Math.sin(u.vizFechtBounceT*6.2+u.id)*1.4;
    }
  }
  // Vorschub in Pixeln Richtung Gegner (positiv) bzw. von ihm weg (negativ), aus dem
  // aktuellen u.vizFechtPhase/u.vizFechtT — reine Ableitung, kein weiterer Zustand. Von
  // zeichneFechten() gelesen, direkt neben der Zustandsmaschine platziert, deren Felder sie
  // liest.
  function fechtVersatz(u){
    const t=u.vizFechtT||0;
    if(u.vizFechtPhase==="ausfall")return FECHT_AUSFALL_PX*Math.min(1,t/FECHT_AUSFALL_T);
    if(u.vizFechtPhase==="erholung")return FECHT_AUSFALL_PX*Math.max(0,1-t/FECHT_ERHOL_T);
    if(u.vizFechtPhase==="parade")return -FECHT_PARADE_PX*Math.sin(Math.PI*Math.min(1,t/FECHT_PARADE_T));
    return 0;
  }

  // ================== TENNIS BEWEGT SICH (stepTennis, Feinschliff-Recherche 21-09, M2) ========
  // Scorecard-Fund (docs/design/tennis-feinschliff-recherche-21-09.md Abschnitt 3): M2 (eigene
  // Bewegungs-/Schrittlogik) stand offen, obwohl zeichneTennis() (:15962 ff., Feinschliff
  // 14.09.) schon einen Ballwechsel zeichnet -- der Fortschritt kam bislang aus einer reinen
  // Ableitung von u.lunge (":16011" alt: "1-schlaeger.lunge/0.5"), keiner echten Zustandsmaschine.
  // Diese Funktion ist der Nachzug, exakt nach dem Vorbild von stepFechten() (":15252" oben,
  // "Ziel 10") -- derselbe "harte Vertrag", woertlich uebernommen:
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepSchach()/stepCypher(): niemals rr(), niemals
  // u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done
  // anfassen -- geschrieben werden AUSSCHLIESSLICH neue, praesentationale viz*-Felder
  // (vizSchlagPhase/vizSchlagT/vizSchlagAktuell/vizSchlagBounceT/vizSchlagBob). u.runden/
  // u.aktuell werden NUR GELESEN, nie geschrieben -- exakt das Muster, das stepFechten() fuer
  // dieselben zwei Felder nutzt. disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese
  // Funktion mit jedem Frame mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  // Rezept/wert()/rundenN/failAbzug (BUEHNE_ART.tennis) sind in dieser PR nicht angefasst.
  //
  // VIER PHASEN STATT DER ZWEI BEI TENNIS_PHASEN (Vorbild: stepFechten()s vier Phasen ggue.
  // den zwei ruhend/schlag-Requisitenposen): "bereit" (Default/nach Rueckkehr), "ausholen"
  // (der Ball ist noch in der Hand, der Schlaeger schwingt aus -- erkannt wie bei
  // stepFechten() ueber einen u.vizSchlagAktuell-Vergleich gegen u.aktuell), "treffer" bzw.
  // "fehlschlag" (abhaengig von r.ereignis===art.erfolgWort, exakt das Feld, das
  // zeichneTennis() heute schon liest, s. dort), "erholen" (der Ballwechsel ist entschieden,
  // der Schlaeger kehrt in die Grundstellung zurueck). u.vizSchlagT ist die Phasenuhr
  // (Vorbild u.vizFechtT). Die drei Zeitkonstanten summieren sich auf genau
  // BUEHNE_ART.tennis.rundenDauer (60/(10*6*2)=0,5s) -- derselbe Gesamtrahmen, den der alte
  // u.lunge-Ablauf schon abdeckte, nur jetzt in sichtbar unterschiedene Abschnitte zerlegt
  // statt einer einzigen linearen Rampe.
  //
  // WARUM SFX() HIER UND NICHT IN zeichneTennis() (A4, Ton-Katalog TON_KATALOG.tennis unten):
  // zeichneTennis() laeuft jeden Render-Frame -- ein sfx()-Aufruf direkt in dessen
  // Treffer/Fehlschlag-Zweig ohne einen Einmal-Wächter wuerde den Ton bei jedem Frame der
  // gesamten Flugdauer neu abfeuern (spuerbares Ton-Stottern). Die Erkennungs-Schleife hier
  // laeuft dagegen garantiert nur EINMAL je frisch enthuelltem Zug (derselbe
  // u.vizSchlagAktuell-Vergleich, der auch die Phase umschaltet) -- exakt das Muster, das
  // stepFechten() fuer sfx("fechten","klingen"/"treffer"/"halt") bereits nutzt (:15274/:15280)
  // und das stepCypher() fuer Breaking ebenso (sfx("breaking","hieb") direkt aus einer
  // step*-Funktion, s. Kommentar dort). Alle drei Ereignisse (aufschlag/ass/netz) feuern damit
  // exakt einmal pro Ballwechsel, im selben Frame, in dem der Zug enthuellt wird.
  //
  // ANTI-FREEZE (wie u.vizFechtBounceT bei stepFechten()): u.vizSchlagBounceT laeuft IMMER,
  // auch ausserhalb eines aktiven Ballwechsels -- ein sehr kleiner, dauerhafter
  // Grundstellungs-Wipper (zeichneTennis() liest ihn als vizSchlagBob), damit ein wartender
  // Spieler nie als Standbild einfriert.
  const TENNIS_AUSHOL_T=0.12, TENNIS_FLUG_T=0.26, TENNIS_ERHOL_T=0.12;
  // T-B3 -- SCHLAGARTEN ALS ANIMATIONSVARIANTEN (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b:
  // "verschiedene schläge, spielbälle etc sollen gespielt werden"). Rein kosmetisch: `bogen`
  // skaliert die Flugkurvenhoehe (s. flugPunkt() in zeichneTennis()), `dauerMul` die
  // Flugdauer (TENNIS_FLUG_T*dauerMul, s. u.vizFlugDauer unten) -- keins von beiden ruehrt
  // punkte/erfolg/wert() an. Aufschlag ist immer die Schlagart des Aufschlaegers (ein
  // zweiter Aufschlag-Fehler gehoert nicht in dieses Paket, s. PR-Beschreibung); die vier
  // uebrigen Namen sind die, die Chris nennt ("verschiedene schläge"), gewaehlt per
  // kuerHash() (s. Kommentar an der Aufrufstelle), nicht rr().
  const TENNIS_SCHLAG_STIL={
    aufschlag: {bogen:0.55,dauerMul:0.85},
    grundlinie:{bogen:1.00,dauerMul:1.00},
    slice:     {bogen:0.65,dauerMul:0.92},
    volley:    {bogen:0.40,dauerMul:0.62},
    lob:       {bogen:2.10,dauerMul:1.35},
    stopp:     {bogen:0.85,dauerMul:0.58},
  };
  const TENNIS_SCHLAG_NAMEN=["grundlinie","slice","volley","lob","stopp"];
  function stepTennis(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild: stepFechten()s u.vizFechtAktuell-Vergleich).
    // Tennis laeuft wie Fechten OHNE Spotlight -- alle Bretter gleichzeitig -- deshalb hier
    // eine Schleife ueber ALLE Teilnehmer statt nur ueber ein Brettpaar.
    for(const u of TEILNEHMER){
      if(u.brett==null)continue; // Sicherheitsnetz, sollte bei art.duell nie greifen.
      if(u.vizSchlagAktuell==null)u.vizSchlagAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizSchlagAktuell){
        u.vizSchlagAktuell=u.aktuell;
        u.vizSchlagPhase="ausholen"; u.vizSchlagT=0;
        const r=u.runden[u.aktuell];
        // T-B3 -- WIRKLICHER PUNKTGEWINNER STATT EIGENER ROLLE (Ballwechsel-als-Bild,
        // 14.10., K8/Punkt 25b): bisher entschied NUR die eigene, unabhaengige Rolle dieser
        // Seite (r.ereignis===art.erfolgWort), ob der Ball hier als Treffer oder Fehlschlag
        // lief -- das kann dem wirklichen Punktgewinner (r.punktGewinner, T-F1a/PR #1135)
        // widersprechen: eine Seite konnte ihren eigenen Ballwechsel als Treffer zeigen,
        // obwohl sie laut Nullsummen-Vergleich den Punkt verlor (und umgekehrt), weil keiner
        // der beiden Werte den anderen kannte -- einer der "optischen Bugs", die Chris ohne
        // Beleg nannte. Jetzt liest dieselbe Stelle den schon berechneten ECHTEN Vergleich,
        // gespeichert auf `u.vizPunktGewonnen` (von der Phasen-Uhr unten weitergelesen, s.
        // dortiger Kommentar), statt ihn aus `ereignis` zu raten.
        const gegnerBrett=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        const rg=gegnerBrett?gegnerBrett.runden[u.aktuell]:null;
        const serverSeite=r?r.aufschlag:null;
        const warGewinner=!!r&&r.punktGewinner===u.side;
        const serviert=serverSeite!=null&&serverSeite===u.side;
        u.vizPunktGewonnen=warGewinner;
        // Alle drei Ereignisse feuern hier, im Enthuellungs-Frame -- derselbe Zeitpunkt, zu
        // dem stepFechten() seine sfx()-Aufrufe abfeuert, obwohl die zugehoerige Ausfall-
        // Animation dort ebenfalls erst danach ablaeuft (s. Vertrags-Kommentar oben).
        sfx("tennis","aufschlag");
        if(warGewinner)sfx("tennis","ass"); else sfx("tennis","netz");
        // ZIEL AUS DEM AUSGANG RUeCKWAeRTS KONSTRUIERT (Fable-Konzept 5.8, woertlich: "ein
        // Winner geht in die Ecke, ein Fehler ins Aus"). `vorsprung` ist EXAKT derselbe
        // Vergleich wie bauBuehne()s art.duell-Block (":17589" ff., TENNIS_AUFSCHLAG_H nur
        // im Vergleich, nicht im Wurf) -- rein lesend, kein zweiter Wurf, keine neue
        // Konstante. Je groesser der Abstand, desto entschiedener der Punkt (Ass/Winner statt
        // knapper Kampfpunkt); `r.knapp` (derselbe Wurf wie in setz()) unterscheidet bei
        // einem verlorenen Punkt den eigenen Netzfehler (knapp daneben) vom klaren Aus
        // (deutlich geschlagen). Alle vier Werte sind Felder, die der Rundeneintrag laut
        // Konzept "schon trägt" -- kein neuer rr()-Aufruf.
        const eigenePunkte=(r?r.punkte:0)+(serviert?TENNIS_AUFSCHLAG_H:0);
        const gegnerPunkte=(rg?rg.punkte:eigenePunkte)+(!serviert&&serverSeite!=null?TENNIS_AUFSCHLAG_H:0);
        const vorsprung=Math.abs(eigenePunkte-gegnerPunkte);
        const geometrie=tennisPlatzGeometrie();
        const gegnerSeite=1-u.side; // 0=oben/topY, 1=unten/botY (s. zeichneTennis() fyOben/fyUnten)
        const cornerHash=kuerHash(u.id,u.aktuell*7+2), stilHash=kuerHash(u.id,u.aktuell*7+5);
        let modus,zielY,zielFrac;
        if(warGewinner){
          modus=(serviert&&vorsprung>=TENNIS_AUFSCHLAG_H+6)?"ass":(vorsprung>=12?"winner":"kampf");
        } else {
          modus=(r&&r.knapp)?"netz":"aus";
        }
        if(modus==="netz"){
          // Eigener unerzwungener Fehler: der Ball stirbt am Netz, meist nahe der Mitte.
          zielY=geometrie.netY; zielFrac=0.30+cornerHash*0.4-0.2;
        } else if(modus==="aus"){
          // Deutlich geschlagen oder selbst daneben: der Ball fliegt UeBER die gegnerische
          // Grundlinie hinaus -- bisher gab es diesen Fall optisch gar nicht (vizFlugFrac
          // blieb bei 0.5/1, nie darueber hinaus auf der Gegnerseite), genau Chris' "auch
          // mal ins aus".
          const tiefe=gegnerSeite===0?(geometrie.netY-geometrie.topY):(geometrie.botY-geometrie.netY);
          zielY=geometrie.netY+(gegnerSeite===0?-1:1)*tiefe*1.22;
          zielFrac=0.78+cornerHash*0.5; // oft, aber nicht immer, auch seitlich im Aus
          if(cornerHash<0.5)zielFrac=-zielFrac;
        } else {
          // "ass"/"winner"/"kampf": der Ball landet IM Feld der Gegenseite. Ass/Winner nahe
          // der Linie in einer Ecke (Primaerweg aus dem Konzept: "ein Winner geht in die
          // Ecke"), ein Kampfpunkt zentraler auf dem Platz.
          const tiefeAnteil=modus==="kampf"?(0.25+cornerHash*0.35):(0.62+cornerHash*0.3);
          const tiefeIn=gegnerSeite===0?(geometrie.netY-geometrie.topY):(geometrie.botY-geometrie.netY);
          zielY=geometrie.netY+(gegnerSeite===0?-1:1)*tiefeIn*tiefeAnteil;
          zielFrac=modus==="kampf"?(cornerHash*0.8-0.4):(0.58+cornerHash*0.35);
          if(stilHash<0.5)zielFrac=-zielFrac;
        }
        const breite=geometrie.breiteBei(zielY)*geometrie.einzugAussen;
        u.vizZielX=W/2+zielFrac*breite;
        u.vizZielY=zielY;
        u.vizFlugModus=modus;
        // Aufschlaeger schlaegt immer auf, sonst eine der vier Rest-Schlagarten aus Chris'
        // Liste -- reine Animationsvariante (TENNIS_SCHLAG_STIL), beeinflusst nur Bogen/
        // Flugdauer, nie punkte/erfolg.
        const stil=serviert?"aufschlag":TENNIS_SCHLAG_NAMEN[Math.min(TENNIS_SCHLAG_NAMEN.length-1,Math.floor(stilHash*TENNIS_SCHLAG_NAMEN.length))];
        u.vizSchlagArt=stil;
        u.vizFlugBogen=TENNIS_SCHLAG_STIL[stil].bogen;
        u.vizFlugDauer=TENNIS_FLUG_T*TENNIS_SCHLAG_STIL[stil].dauerMul;
        // "MAL ERREICHEN SIE DEN BALL MAL NICHT" (Chris, woertlich): wer einen Punkt klar
        // verliert (Ass/Winner GEGEN diese Seite), kommt nur noch halb heran -- ein eigener
        // Netzfehler oder ein knapper Kampfpunkt ist dagegen "erreicht, nur daneben/zu spaet"
        // und bleibt bei voller Reichweite. zeichneTennis() liest dieses Feld fuer den
        // seitlichen Vorbewegungs-Versatz der Spielerfigur (kein neuer Bewegungs-Zustand wie
        // u.x/u.y -- rein additiv auf dem bestehenden festen Nahansicht-Platz).
        u.vizReichweite=(warGewinner||modus==="netz"||vorsprung<12)?1:0.4;
        if(modus==="aus"){
          // T-B2 -- HAWK-EYE-INSET NUR BEI EINEM "AUS", DAS DAS VORZEICHEN DES VORTEILS
          // KIPPT (Dokument: "derselbe seltene Moment wie vorteilKipptBig") -- dieselbe
          // Bedingung wie der Fuehrungswechsel-Highlight in stepBuehne()s feed()-Kommentar
          // (":16443" ff.), hier rein aus dem bereits enthuellten `verlauf`-Paar dieses
          // Ballwechsels abgeleitet.
          const vN=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
          const vP=(u.aktuell>0&&u.verlauf)?u.verlauf[u.aktuell-1]:0;
          u.vizFlugKipp=u.aktuell>0&&Math.sign(vN)!==Math.sign(vP);
        } else u.vizFlugKipp=false;
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein frisch auf
    // "ausholen" gesetzter Teilnehmer in DEMSELBEN Frame schon eine (winzige)
    // Fortschrittszahl bekommt statt einen Frame lang bei 0 zu haengen -- dieselbe
    // Reihenfolge wie bei stepFechten().
    for(const u of TEILNEHMER){
      if(u.brett==null)continue;
      const phase=u.vizSchlagPhase;
      if(phase==="ausholen"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=TENNIS_AUSHOL_T){
          // T-B3: liest jetzt `u.vizPunktGewonnen` (der echte T-F1a-Punktgewinner, von der
          // Erkennungs-Schleife oben gesetzt), nicht mehr die eigene `ereignis`-Rolle -- s.
          // Kommentar dort.
          u.vizSchlagPhase=u.vizPunktGewonnen?"treffer":"fehlschlag"; u.vizSchlagT=0;
        }
      } else if(phase==="treffer"||phase==="fehlschlag"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=(u.vizFlugDauer||TENNIS_FLUG_T)){
          u.vizSchlagPhase="erholen"; u.vizSchlagT=0;
          // T-B2 -- AUFSPRUNGMARKE (Dokument Abschnitt 6): "bleibt 2,5s liegen und
          // verblasst" -- gesetzt genau am Ende des Flugs (derselbe Zeitpunkt, an dem der
          // Ball in zeichneTennis() verschwindet), liest `vizFlugModus`/`vizZielX`/
          // `vizZielY` von oben weiter, bis dieser Timer abgelaufen ist.
          u.vizBallMarkT=2.5;
        }
      } else if(phase==="erholen"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=TENNIS_ERHOL_T){ u.vizSchlagPhase="bereit"; u.vizSchlagT=0; }
      }
      if(u.vizBallMarkT>0)u.vizBallMarkT=Math.max(0,u.vizBallMarkT-dt);
      // GRUNDSTELLUNGS-WIPPER (Anti-Freeze) -- laeuft immer, unabhaengig von der Phase oben;
      // `+u.id` phasenverschiebt jeden Spieler gegen die anderen, damit nicht alle im
      // Gleichtakt wippen (wortgleiches Muster zu stepFechten()s vizFechtBob).
      u.vizSchlagBounceT=(u.vizSchlagBounceT||0)+dt;
      u.vizSchlagBob=Math.sin(u.vizSchlagBounceT*6.2+u.id)*1.2;
    }
  }
  // true waehrend der Schlaeger sichtbar aktiv ist (Ausholen bis zum Ende des Ballwechsels) --
  // von zeichneTennis() fuer den Ballflug UND von zeichneSprite() fuer die Schlaeger-Pose
  // (":3477"/":3628", ersetzt das dortige `u.lunge>0`) gelesen. Reine Ableitung aus
  // u.vizSchlagPhase, kein weiterer Zustand.
  function tennisSchlagAktiv(u){
    const p=u.vizSchlagPhase;
    return p==="ausholen"||p==="treffer"||p==="fehlschlag";
  }

  // ================== I-SPY BEWEGT SICH (stepSchatzsuche, PR 3, Konzept 5.2) ==================
  // docs/design/i-spy-schatzsuche-konzept-21-09.md Abschnitt 5.2. Angeschlossen ueber
  // buehnenBewegung() oben, exklusiv auf `art.schatzsuche` gegated.
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepTennis() (Kommentar dort woertlich
  // uebernommen): niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done anfassen — geschrieben werden AUSSCHLIESSLICH neue,
  // praesentationale viz*-Felder. Alle Phasen lesen ausschliesslich u.aktuell/
  // u.runden[u.aktuell]/buehneAkt/u.lunge/u.id-Hashes (Konzept 5.2, letzter Satz) —
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  //
  // ZUSTAENDE (u.vizPhase, wie im Konzept benannt): "gehen" (0-35% der Zugzeit, Gleitflug
  // zum Fundort, NAECHER()-Vorbild aus stepShowcase()/stepKuer() hier als lineare
  // Interpolation, weil die Zugzeit mit 0,625s zu kurz fuer eine spuerbare Exponential-
  // Naeherung ist), "suchen" (35% bis zur Sub-Skill-abhaengigen oberen Grenze — ein starker
  // Knacker ist SICHTBAR frueher fertig, Konzept: "reine viz*-Arithmetik ... kein rr(),
  // keine gemessene Zahl bewegt sich"), "ergebnis" (Rest der Zugzeit), "idle" (kein Fundort
  // diesen Tick gewaehlt — der Teilnehmer bleibt stehen, kein Ausfallschritt ins Leere).
  // Die "leicht gebeugte" Suchpose (Konzept: "Ausfallpose wie u.lunge") braucht KEIN neues
  // Feld: stepBuehne() setzt u.lunge=0,5 bei jeder Enthuellung und baut es ueber 0,5s ab
  // (":14767"/":14934" ff.) — bei einer 0,625s-Zugzeit ist u.lunge damit ueber fast die
  // gesamte "suchen"-Phase hinweg noch >0, exakt das Fenster, das die Suchpose braucht,
  // ohne dass diese Funktion u.lunge je SCHREIBT (verboten, s. Vertrag oben).
  const ISPY_VIZ_GEHEN_ANTEIL=0.35;
  const ISPY_VIZ_SUCHE_STARK_ENDE=0.60, ISPY_VIZ_SUCHE_SCHWACH_ENDE=0.80;
  const ISPY_VIZ_STARK_SCHWELLE=60;
  const ISPY_VIZ_JUBEL_T=0.35, ISPY_VIZ_KOPFSCHUETTEL_T=0.30;
  // SCHLOSS-KLICK-TAKT (PR 4, TON_KATALOG["i-spy"].schloss): alle 0,12s ein leiser Klick
  // waehrend "suchen" -- kurz genug, um bei der kuerzesten Suchphase (0,25 x 0,625s =
  // 0,156s bei starkem Knacker) wenigstens einmal zu klicken, lang genug, um bei der
  // laengsten (0,45 x 0,625s = 0,281s) nicht wie ein Dauerrasseln zu klingen.
  const ISPY_TON_SCHLOSS_INTERVALL=0.12;
  // STARTPLATZ AM RAND, bevor der erste Fundort enthuellt ist (Konzept-Vertrag "solange
  // vizX==null" wie bei stepKuer/stepShowcase) — Heim links, Gast rechts, genau die Seite,
  // die `naeher` in ispySeiteTick() (":14680") schon fuer die Truhenwahl bevorzugt.
  // AUSSENRAND DER EIGENEN HAELFTE (I1, Split-Screen, Broadcast-Optik-Recherche 27.09.):
  // x=0,045/0,955 lagen schon VOR dem Split ganz am linken/rechten Bildrand -- nach dem
  // Split ist das automatisch der Aussenrand GENAU der eigenen Haelfte (Heim-Fundorte
  // 4-46 %, Gast-Fundorte 54-96 %, s. ispyFundortXY()), ohne dass diese Funktion selbst
  // etwas anders rechnen muesste. EINE HALLE (16.11.): der Split ist zurueckgenommen; x bleibt
  // die eigene Aussenwand der Halle, die Hoehe ist auf H*0,24..0,70 gestaucht, damit die
  // Namensschilder der Wartenden nicht ins Zugtabellen-Band unten ragen.
  function ispyHeimatXY(u){
    const seite=TEILNEHMER.filter(x=>x.side===u.side);
    const i=Math.max(0,seite.indexOf(u));
    const n=Math.max(1,seite.length-1);
    return {x:u.side===0?W*0.045:W*0.955, y:H*0.24+(H*0.46)*(seite.length>1?i/n:0.5)};
  }
  // ZYKLUS STATT ENTHUELLUNGSTAKT (Darstellungsrunde 16.11., Chris: "sichtbare Wege",
  // "Verweilen mit Fortschrittsbalken"): stepBuehne() enthuellt EINEN Teilnehmer je
  // `rundenDauer` (60/384 s), reihum ueber alle Teilnehmer (buehneQueue, s. bauBuehne()). Die
  // Phasenuhr unten lief bisher gegen `rundenDauer` selbst -- Gehen, Suchen und Ergebnis waren
  // nach 0,16 s durch, der Lauf dauerte 0,05 s (sah aus wie Teleport), danach stand jeder
  // ~1,7 s im Ergebnis. Jetzt laeuft die Bilduhr ueber die Zeit bis zur NAECHSTEN eigenen
  // Enthuellung (rundenDauer x Teilnehmerzahl), mit 8 % Puffer, damit das Ergebnis vor dem
  // naechsten Lauf noch sichtbar steht. Reine Anzeige: dieselben viz*-Felder wie bisher, kein
  // rr(), Enthuellungsreihenfolge und u.summe unberuehrt.
  function ispyVizZyklus(art){
    return art.rundenDauer*Math.max(1,TEILNEHMER.length)*0.92;
  }
  function stepSchatzsuche(dt,art){
    if(!TEILNEHMER.length)return;
    ispyHalleAnwenden();
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild: stepFechten()s/stepTennis()s
    // u.vizFechtAktuell-/u.vizSchlagAktuell-Vergleich). I-Spy hat kein Brett und keinen
    // Ballwechsel-Partner — jeder Teilnehmer laeuft fuer sich, deshalb eine Schleife ueber
    // ALLE Teilnehmer wie bei Tennis/Fechten, nicht nur ueber ein Paar.
    for(const u of TEILNEHMER){
      if(u.vizIspyAktuell==null)u.vizIspyAktuell=-1;
      if(u.vizX==null){ const h=ispyHeimatXY(u); u.vizX=h.x; u.vizY=h.y; }
      if(u.aktuell>=0 && u.aktuell!==u.vizIspyAktuell){
        u.vizIspyAktuell=u.aktuell;
        const r=u.runden[u.aktuell];
        u.vizIspyVonX=u.vizX; u.vizIspyVonY=u.vizY;
        if(r&&r.fundort!=null){
          // GEZEICHNETES Laufziel aus ISPY_VISUELLES_LAYOUT (s. Kommentar bei
          // ISPY_LAYOUT_VARIANTEN oben) statt art.fundorte direkt — dieselbe Karte, die
          // bodenSchatzsuche() diesem Spiel schon zeichnet. r.fundort bleibt der
          // MECHANISCHE Fundort-Index (ispySeiteTick()), unveraendert.
          const vis=(ISPY_VISUELLES_LAYOUT&&ISPY_VISUELLES_LAYOUT[r.fundort])||art.fundorte[r.fundort];
          // EINE HALLE: `u.side` waehlt das eigene Fach des Doppelmoebels (ispyStandXY) -- der Laeufer zielt auf
          // seine EIGENE Truhe (s. ispyFundortXY()-Kommentar), nie auf die des Gegners.
          const ziel=ispyStandXY(vis,u.side);
          u.vizIspyZielX=ziel.x; u.vizIspyZielY=ziel.y;
          // STARKER KNACKER WIRD FRUEHER FERTIG (Konzept 5.2): die obere Grenze der
          // "suchen"-Phase kommt aus dem Sub-Skill, der DIESEN Fund entschieden hat
          // (ISPY_RAETSEL_SUBSKILL[r.art], dieselbe Tabelle, die ispyBesterWeg() oben fuer
          // die Erfolgschance liest) — reine viz*-Arithmetik, kein rr(), keine gemessene
          // Zahl bewegt sich; die optische Antwort auf Chris' "loest es schneller" (1.3).
          const skill=ISPY_RAETSEL_SUBSKILL[r.art];
          u.vizIspySuchEnde=(skill&&u[skill]>=ISPY_VIZ_STARK_SCHWELLE)
            ?ISPY_VIZ_SUCHE_STARK_ENDE:ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          u.vizIspyErfolg=r.ereignis===art.erfolgWort;
          u.vizIspyStufe=r.stufe||1;
          // WELCHEN SUB-SKILL DIESER ZUG BRAUCHT (28a, Task #129 Punkt 28): reines
          // Lesefeld fuer die Sprechblasen-Ikone in zeichneSchatzsuche() -- derselbe `skill`
          // zwei Zeilen darueber, nur auf `u` gemerkt statt nur lokal verwendet. Kein neuer
          // Wert, keine zweite Berechnung.
          u.vizIspySkill=skill||null;
          // REAGIEREN (Konzept 5.2, "Tick-Beginn, wenn r.reaktion aus PR 2 gesetzt ist"):
          // r.reaktion ist ein reines Lesefeld aus baueSchatzsuche() (PR 2, ":14654"/
          // ":14661") — markiert einen Laeufer, der auf ein sichtbares gegnerisches
          // Ereignis reagiert (R-2). zeichneSchatzsuche() liest dieses Feld waehrend der
          // ganzen "gehen"-Phase fuer die gestrichelte Linie + das Ausrufezeichen.
          u.vizIspyReaktion=!!r.reaktion;
          // KNACK-MOTOR V2 (17.11.): echter Balkenstand vor/nach diesem Zug (r.fv/r.fn, Anteil am
          // Aufwand der Truhe) fuer ispyVerweilFortschritt(); Schubser als Schwebetext und Stoss.
          u.vizIspyFv=r.fv!=null?r.fv:null; u.vizIspyFn=r.fn!=null?r.fn:null;
          u.vizIspyStoss=0;
          if(r.schubs){
            const S=r.schubs, opfer=S.rolle==="opfer";
            const txt=opfer
              ?({treffer:"weggeschubst!",ausgewichen:"weicht aus",abgeprallt:"hält stand",haenger:"Gerangel",foul:"Foul!"}[S.ausgang])
              :({treffer:"schubst",ausgewichen:"drängt",abgeprallt:"prallt ab",haenger:"Gerangel",foul:"Foul — Zeitstrafe"}[S.ausgang]);
            if(opfer&&(S.ausgang==="treffer"||S.ausgang==="ausgewichen"))u.vizIspyStoss=S.ausgang==="treffer"?1:0.5;
            if(txt&&(opfer||S.ausgang!=="ausgewichen"))
              schwebe({x:u.vizIspyZielX,y:u.vizIspyZielY-38,txt,life:1.1,crit:S.ausgang==="treffer"&&opfer});
          }
          u.vizPhase="gehen";
          // ALARM-TON (TON_KATALOG["i-spy"].alarm, Konzept 5.4: "wenn die Reaktion der
          // Gegenseite beginnt"): genau an dieser Kante, dem Moment, in dem PR 2s
          // r.reaktion sichtbar wird und der Laeufer lossgeschickt wird -- kein neuer
          // Vergleichszustand noetig, die Kante ist dieselbe "frisch enthuellt"-Kante wie
          // fuer jeden anderen Zug auch.
          if(u.vizIspyReaktion)sfx("i-spy","alarm");
        } else {
          // KEIN ZIEL DIESEN TICK (Konzept-Rechner: "punkte:0, ereignis:art.failWort" ohne
          // fundort, wenn keine Truhe frei/sichtbar war) — der Teilnehmer bleibt stehen.
          u.vizIspyZielX=u.vizX; u.vizIspyZielY=u.vizY;
          u.vizIspySuchEnde=ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          u.vizIspyErfolg=false; u.vizIspyStufe=0; u.vizIspyReaktion=false;
          u.vizIspySkill=null;
          u.vizIspyFv=null; u.vizIspyFn=null; u.vizIspyStoss=0;
          u.vizPhase="idle";
        }
        u.vizIspyT=0;
        // SCHLOSS-ZAEHLER (TON_KATALOG["i-spy"].schloss) fuer jeden neuen Zug zurueckgesetzt,
        // s. Klick-Zaehlung in der Phasen-Uhren-Schleife unten.
        u.vizIspySchlossN=0;
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein frisch
    // enthuellter Teilnehmer im SELBEN Frame schon eine (winzige) Fortschrittszahl bekommt
    // statt einen Frame lang bei 0 zu haengen — dieselbe Reihenfolge wie
    // stepFechten()/stepTennis().
    const T=ispyVizZyklus(art);
    const klickTakt=ISPY_TON_SCHLOSS_INTERVALL*(art.rundenDauer>0?T/art.rundenDauer:1);
    for(const u of TEILNEHMER){
      u.vizIspyT=(u.vizIspyT||0)+dt;
      const anteil=T>0?Math.min(1,u.vizIspyT/T):1;
      if(u.vizPhase!=="idle"){
        const suchEnde=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
        if(anteil<ISPY_VIZ_GEHEN_ANTEIL){
          u.vizPhase="gehen";
          const g=ISPY_VIZ_GEHEN_ANTEIL>0?Math.min(1,anteil/ISPY_VIZ_GEHEN_ANTEIL):1;
          u.vizX=u.vizIspyVonX+(u.vizIspyZielX-u.vizIspyVonX)*g;
          u.vizY=u.vizIspyVonY+(u.vizIspyZielY-u.vizIspyVonY)*g;
        } else if(anteil<suchEnde){
          u.vizPhase="suchen"; u.vizX=u.vizIspyZielX; u.vizY=u.vizIspyZielY;
          // SCHUBSER (Knack-Motor V2): wer weggeschubst wurde, wird kurz vom Fach weggestossen
          // und kommt zurueck -- reiner Zeichenversatz auf den Standplatz (s. ispyStandXY()).
          if(u.vizIspyStoss>0){
            const g=Math.min(1,(anteil-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,suchEnde-ISPY_VIZ_GEHEN_ANTEIL));
            u.vizX+=(u.side===1?1:-1)*14*u.vizIspyStoss*Math.max(0,1-g*1.6);
          }
          // SCHLOSS-KLICKS (TON_KATALOG["i-spy"].schloss, Konzept 5.4: "tonKlick leise,
          // wiederholt -- Phase suchen"): zeitgetriebener Zaehler, KEIN rr()-Verbrauch,
          // dasselbe Zaehler-Vergleichsmuster wie TON_KATALOG.climbing.griff/-.zug
          // (u.vizGriffN/u.vizZugN, ":27759"/":27763") -- hier auf u.vizIspyT statt einem
          // Motorzustand, weil "suchen" selbst keinen zaehlbaren Fortschrittswert hat.
          const klickN=Math.floor((u.vizIspyT-ISPY_VIZ_GEHEN_ANTEIL*T)/klickTakt);
          if(klickN>(u.vizIspySchlossN||0)){ u.vizIspySchlossN=klickN; sfx("i-spy","schloss"); }
        } else {
          u.vizX=u.vizIspyZielX; u.vizY=u.vizIspyZielY;
          if(u.vizPhase!=="ergebnis"){
            u.vizPhase="ergebnis";
            // EINMAL-AUSLOeSER beim Betreten von "ergebnis" (Vorbild: stepFechten()s
            // vizFunkeT-Zuendung an der Phasen-Kante): Jubel-Huepfer bei Erfolg,
            // Kopfschuetteln bei Fehlschlag. Der "+X"-Schweber selbst kommt bereits
            // generisch aus stepBuehne()s schwebe()-Aufruf (unveraendert seit PR 1/2) —
            // hier wird nur die KOeRPERREAKTION ausgeloest.
            // KNACK-MOTOR V2 (17.11.): ein Zug ohne Knacken ist Fortschritt am Balken, kein
            // Scheitern -- Kopfschuetteln/Fehl-Ton nur noch, wenn er (fast) nichts geschafft hat.
            const v2Arbeit=u.vizIspyFv!=null&&!u.vizIspyErfolg;
            const v2Wenig=v2Arbeit&&(u.vizIspyFn-u.vizIspyFv)<0.15;
            if(u.vizIspyErfolg)u.vizJubelT=ISPY_VIZ_JUBEL_T;
            else if(!v2Arbeit||v2Wenig)u.vizIspyKopfschuettelT=ISPY_VIZ_KOPFSCHUETTEL_T;
            // ERFOLGS-/FEHL-TON (TON_KATALOG["i-spy"].geknackt/.tresor/.fehl, Konzept 5.4):
            // dieselbe Phasenkante, "tresor" (der krasse Fund) nur bei Stufe 3, sonst
            // "geknackt" fuer Notiz/Akte -- u.vizIspyStufe/-Erfolg kommen unveraendert aus
            // der Erkennungsschleife oben (r.stufe/r.ereignis===art.erfolgWort), kein
            // neuer Zustand.
            if(u.vizIspyErfolg)sfx("i-spy",u.vizIspyStufe===3?"tresor":"geknackt");
            else if(!v2Arbeit||v2Wenig)sfx("i-spy","fehl");
          }
        }
      }
      if(u.vizJubelT>0)u.vizJubelT=Math.max(0,u.vizJubelT-dt);
      if(u.vizIspyKopfschuettelT>0)u.vizIspyKopfschuettelT=Math.max(0,u.vizIspyKopfschuettelT-dt);
      // ANTI-FREEZE (M1-Muster wie stepFechten()s vizFechtBounceT/stepTennis()s
      // vizSchlagBounceT): laeuft IMMER, auch in "idle" — ein wartender/zielloser
      // Teilnehmer wippt statt einzufrieren. `+u.id` phasenverschiebt jeden Teilnehmer
      // gegen die anderen, damit nicht alle im Gleichtakt wippen.
      u.vizIspyBounceT=(u.vizIspyBounceT||0)+dt;
      u.vizIspyBob=Math.sin(u.vizIspyBounceT*5+u.id)*1.3;
    }
  }

  // ================== WETTESSEN BEWEGT SICH (stepWettessen, Opus-Plan Naechste-Drei- =========
  // Disziplinen 17-09, Abschnitt 3.2, D2.b) ====================================================
  // Wettessen ist laut Plan "die am besten vorbereitete der beiden konzeptleeren Buehnen":
  // BUEHNE_ART.wettessen fuehrt bereits rundenN:8 Durchgaenge, failWort:"muss kurz pausieren"
  // und erfolgWort:"schlingt durch" — eine vollstaendige Ereignisliste fuer eine Szene, ohne
  // dass diese Funktion sie erfindet.
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepSchach()/stepKuer() (Kommentar dort woertlich
  // uebernommen): niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done anfassen — geschrieben werden AUSSCHLIESSLICH neue,
  // praesentationale viz*-Felder (vizEssPhase/vizEssT/vizEssAktuell/vizEssErfolg).
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt. Rezept/wert()/rundenN/
  // failAbzug (BUEHNE_ART.wettessen) sind in dieser PR nicht angefasst.
  //
  // WETTESSEN HAT KEIN `duell:true` (anders als Fechten/Schach/Tennis) — jeder Esser laeuft
  // fuer sich, es gibt kein u.brett und keinen Gegner. Die Zustandsmaschine ist deshalb eine
  // reine Pro-Teilnehmer-Schleife wie stepHeben(), nur mit vier statt fuenf Zustaenden.
  //
  // VIER ZUSTAENDE (u.vizEssPhase), in genau der Reihenfolge aus dem Auftrag: "greifen" (nach
  // der Speise greifen, Default nach frischer Enthuellung) -> "schlingen" (nur beim
  // erfolgWort-Ausgang, das genussvolle Schlingen) -> "kauen" (Nachlauf) -> "pause" (Nachlauf
  // vor dem naechsten Griff — bei einem Fehlschlag springt "greifen" DIREKT und laenger in
  // "pause", denn genau das ist Chris' eigenes Wort dafuer, s. BUEHNE_ART.wettessen.failWort
  // "muss kurz pausieren"). Laeuft "pause" ab, ist der Esser wieder "warten" (Ruhepose ohne
  // eigene Uhr, dieselbe Rolle wie stepHeben()s "boden") — TON_KATALOG.wettessen.gong (D2.c)
  // markiert genau diesen Uebergang als Durchgangsende.
  //
  // TIMING-BUDGET MUSS UNTER art.rundenDauer BLEIBEN (0,65s, dieselbe Rechnung wie bei
  // stepHeben()/stepCypher(), s. dort): Erfolgspfad 0,10+0,16+0,16+0,12 = 0,54s = 83% von
  // 0,65s, 17% Puffer. Fehlschlagpfad (kein schlingen/kauen) 0,10+0,30 = 0,40s, erst recht
  // darunter.
  const WETT_GREIF_T=0.10, WETT_SCHLING_T=0.16, WETT_KAU_T=0.16,
        WETT_PAUSE_T=0.12, WETT_PAUSE_FAIL_T=0.30;
  // SCHLUSSHUPE UND JUBELPOSE (W-B3, Broadcast-Optik Buehne-Auftritt 27.09.): merkt sich,
  // SEIT WANN `done` gilt (buehneT-Zeit) -- reiner Zeichenzustand, kein Einfluss auf
  // Wertung/Reihenfolge. `done` selbst wird ausschliesslich von stepBuehne() gesetzt und
  // hier nur gelesen.
  let wettessenEndeSeit=null, wettessenNachlaufT=0;
  // PR 2: je Seite, ob die erste Mauer schon als Banner lief (zurueckgesetzt in bauBuehne()).
  let wettessenMauerBannerSeite={0:false,1:false};
  function stepWettessen(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild vizFechtAktuell bei stepFechten oben):
    // u.vizEssAktuell haelt fest, welchen Durchgang diese Funktion fuer `u` zuletzt gesehen
    // hat.
    for(const u of TEILNEHMER){
      if(u.vizEssAktuell==null)u.vizEssAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizEssAktuell){
        u.vizEssAktuell=u.aktuell;
        const r=u.runden[u.aktuell];
        u.vizEssErfolg=!!r && r.ereignis===art.erfolgWort;
        u.vizEssPhase="greifen"; u.vizEssT=0;
        // MAUER-STEMPEL (Uebersichts-Paket 03.11., PR 2, W-V3): `r.mauerNeu` steht nur mit
        // BUEHNE_FLAGS.wettessenMauer>=1 auf dem Rundeneintrag (wettessenMauerRunden()) -- der
        // Zeitstempel traegt den 1,6-s-Stempel in zeichneWettessen(). Reines viz*-Feld.
        if(r&&r.mauerNeu){ u.vizMauerSeit=buehneT; sfx("wettessen","pause"); }
        sfx("wettessen","biss");
      }
    }
    // PHASEN-UHREN, getrennt von der Erkennungsschleife oben (dasselbe Reihenfolge-Muster wie
    // stepFechten): ein frisch auf "greifen" gesetzter Esser bekommt in DEMSELBEN Frame schon
    // eine kleine Fortschrittszahl statt einen Frame lang bei 0 zu haengen.
    for(const u of TEILNEHMER){
      if(u.vizEssPhase==null)continue;
      u.vizEssT=(u.vizEssT||0)+dt;
      if(u.vizEssPhase==="greifen"){
        if(u.vizEssT>=WETT_GREIF_T){
          if(u.vizEssErfolg){ u.vizEssPhase="schlingen"; u.vizEssT=0; sfx("wettessen","schlingen"); }
          else { u.vizEssPhase="pause"; u.vizEssT=0; sfx("wettessen","pause"); }
        }
      } else if(u.vizEssPhase==="schlingen"){
        if(u.vizEssT>=WETT_SCHLING_T){ u.vizEssPhase="kauen"; u.vizEssT=0; }
      } else if(u.vizEssPhase==="kauen"){
        if(u.vizEssT>=WETT_KAU_T){ u.vizEssPhase="pause"; u.vizEssT=0; }
      } else if(u.vizEssPhase==="pause"){
        const dauer=u.vizEssErfolg?WETT_PAUSE_T:WETT_PAUSE_FAIL_T;
        if(u.vizEssT>=dauer){ u.vizEssPhase="warten"; u.vizEssT=0; sfx("wettessen","gong"); }
      }
      // "warten" laeuft ohne eigene Uhr weiter, bis die naechste Enthuellung "greifen" neu
      // ausloest — kein weiterer Zweig noetig.
    }
    // SCHLUSSHUPE UND "HAeNDE HOCH" (W-B3): reiner Kantentreffer auf `done` (von
    // stepBuehne() gesetzt, hier nur GELESEN). Eine Sekunde lang die Jubelpose fuer ALLE --
    // u.vizJubel ist ein neues, generisches viz*-Feld, das zeichneSprite() nur dann liest
    // (dasselbe u.vizPose-Muster wie bei Showcase), sonst bleibt es ueberall `undefined`.
    // PR 3 (Uebersichts-Paket 03.11.): eigene NACHLAUF-UHR aus dt, weil buehneT nach `done` nicht
    // mehr laeuft (stepBuehne() kehrt davor zurueck) -- die alte Bedingung `buehneT-
    // wettessenEndeSeit<1` war deshalb immer wahr, der Jubel endete nie.
    if(done){
      if(wettessenEndeSeit==null){
        wettessenEndeSeit=buehneT; wettessenNachlaufT=0; sfx("wettessen","hupe");
        for(const u of TEILNEHMER){ u.vizZaehlSeit=null; u.vizGuertel=false; }
      } else wettessenNachlaufT+=dt;
      const jubeln=wettessenNachlaufT<1;
      for(const u of TEILNEHMER)u.vizJubel=jubeln;
      // NACHZAEHLUNG UND GUERTEL (W-V8, aus platter.tsx portiert): nach dem Jubel drehen sich die
      // Tafeln ein letztes Mal, von hinten nach vorn durch die Rangliste; zuletzt bekommt der
      // Tagesbeste den Senfguertel. Passt in den 3,5-s-Nachlauf vor dem Endstand-Overlay (bei
      // zwoelf Essern endet die Zaehlung nach ~2,3 s) -- keine Verlaengerung der Sendezeit.
      const rang=[...TEILNEHMER].sort((a,b)=>(a.summe||0)-(b.summe||0));
      const schritt=Math.min(0.15,1.6/Math.max(1,rang.length)), start=0.5;
      rang.forEach((u,i)=>{
        if(u.vizZaehlSeit==null&&wettessenNachlaufT>=start+i*schritt){ u.vizZaehlSeit=wettessenNachlaufT; sfx("wettessen","klapp"); }
      });
      const best=rang[rang.length-1];
      if(best&&!best.vizGuertel&&wettessenNachlaufT>=start+rang.length*schritt+0.15){ best.vizGuertel=true; sfx("wettessen","hupe"); }
    } else if(wettessenEndeSeit!=null){
      wettessenEndeSeit=null; wettessenNachlaufT=0;
      for(const u of TEILNEHMER){ u.vizJubel=false; u.vizZaehlSeit=null; u.vizGuertel=false; }
    }
  }
  // MINUTENBEWERTUNG WETTESSEN (Uebersichts-Paket 03.11., PR 3 "Callout-Dosis"): wird von
  // stepBuehne() EINMAL je enthuellter Minute mit allen Essern dieses Ticks gerufen, statt dass
  // buehneAuftrittBig() je Esser und ohne Drossel feuert (vorher: "Fuehrender pausiert" ist bei
  // 60 % Erfolgschance rechnerisch in vier von zehn Minuten ein Banner, dazu jeder Fuehrungs-
  // wechsel innerhalb des Ticks -- 26 % Bannerzeit gemessen am 30.09.). Jetzt hoechstens EIN
  // Banner je Minute: der Fuehrungswechsel ueber die GANZE Minute (Fuehrender vor der Minute
  // gegen Fuehrender danach) oder in Minute 10 die Bestmarke -- beide durch dieselbe Drossel
  // wie Fechten/Tennis/Schach (buehneBahnGrossDrosseln, 12 s; die Bestmarke mit Vorrang).
  // "Fuehrender pausiert, bleibt aber vorn" ist nur noch eine Tickerzeile.
  // KEIN SPOILER: das Banner kommt um 0,8 x rundenDauer verzoegert (feed()s verzoegerungMs),
  // also erst, wenn die Tafeln den neuen Stand fast vollstaendig hochgezaehlt haben -- die
  // Tickerzeile selbst steht sofort (sie ist das Protokoll). Reine Ablesung schon
  // geschriebener u.summe/runden[]-Werte, kein rr(); setzt nur u.vizZoomSeit (Nahaufnahme).
  function wettessenMinuteBewerten(buendel){
    const art=BB(), n=art.rundenN;
    const minute=Math.min(n, buendel[0].u.aktuell+1);
    // BUEHNE MEHR INHALT (29.11.): Minute innerhalb des Gangs, mit Gangname ("Minute 3 (Hauptgang)").
    const minTxt=bnBloecke(art)>1
      ?(bnLokal(art,minute-1)+1)+" ("+WETTESSEN_GANG_NAMEN[bnBlockVon(art,minute-1)]+")":String(minute);
    const einheit=wettessenMenuWahl.n, kurz=(u)=>u.n.split(" ")[0]||u.n;
    const wu=(p)=>wettessenWuerstchenText(wettessenWuerstchen(p));
    const sortiert=buendel.slice().sort((a,b)=>(b.u.summe||0)-(a.u.summe||0));
    const fuehrer=sortiert[0].u, zweiter=sortiert[1]?sortiert[1].u:null;
    // W-B5 MINUTENBILANZ (unveraendert): eine Routine-Zeile fuer die ganze Minute.
    const fWu=wettessenWuerstchen(fuehrer.summe), tempo=wettessenTempo(fuehrer,fuehrer.aktuell);
    let text="Minute "+minTxt+": "+kurz(fuehrer)+" führt mit "+wettessenWuerstchenText(fWu)+" "+wettessenMenuWahl.einheit;
    if(zweiter){
      const diff=fWu-wettessenWuerstchen(zweiter.summe);
      if(diff>0.001)text+=" (+"+wettessenWuerstchenText(diff)+" auf "+kurz(zweiter)+")";
    }
    if(tempo!=null)text+=", Tempo "+wettessenWuerstchenText(tempo)+"/min";
    feed(fuehrer.side,text+".");
    // FUEHRENDER VOR DIESER MINUTE: Summe ohne den gerade enthuellten Eintrag.
    const vorher=(e)=>(e.u.summe||0)-(e.r.punkte||0);
    let vorn=null; for(const e of buendel){ if(!vorn||vorher(e)>vorher(vorn))vorn=e; }
    const fuehrerVorher=vorn?vorn.u:null;
    const letzte=minute>=n, verz=Math.round(art.rundenDauer*1000*0.8);
    if(minute>1&&fuehrerVorher&&fuehrerVorher.id!==fuehrer.id){
      const big=buehneBahnGrossDrosseln(true,letzte);
      feed(fuehrer.side,fuehrer.n+" zieht an "+fuehrerVorher.n+" vorbei — "+wu(fuehrer.summe)+" zu "
        +wu(fuehrerVorher.summe)+" "+einheit+" (Minute "+minTxt+").",big,undefined,big?"fuehrungswechsel":undefined,big?verz:undefined);
      fuehrer.vizZoomSeit=buehneT; fuehrerVorher.vizZoomSeit=buehneT;
    } else if(fuehrerVorher&&fuehrerVorher.id===fuehrer.id&&minute>1){
      const eF=buendel.find(e=>e.u.id===fuehrer.id);
      if(eF&&eF.r.ereignis===art.failWort)
        feed(fuehrer.side,fuehrer.n+" muss kurz pausieren — bleibt vorn ("+wu(fuehrer.summe)+" "+einheit+").",false);
    }
    if(letzte){
      const big=buehneBahnGrossDrosseln(true,true);
      feed(fuehrer.side,fuehrer.n+" isst sich zum Tagesbesten — "+wu(fuehrer.summe)+" "+einheit
        +(zweiter?", "+wu(fuehrer.summe-zweiter.summe)+" vor "+kurz(zweiter):"")+".",big,undefined,big?"bestmarke":undefined,big?verz:undefined);
    }
  }

  // I-SPY ZUG-UHR + SPLIT-TAFEL (I2/I3, Broadcast-Optik-Recherche 27.09., Abschnitt 4).
  // KLASSE A: liest ausschliesslich buehneZeiger/buehneAkt/BB()/TEILNEHMER[].runden — genau
  // die Warteschlangen-Zustaende, die die generische Enthuellung (stepBuehne(), s. dort)
  // ohnehin fuehrt — und schreibt nur in DOM sowie in das eine Praesentations-Flag
  // ispyLetzterZugAlarmiert. Kein rr(), kein neuer Zustand in u.runden/u.summe/u.aktuell.
  //
  // ZUG-FORTSCHRITT AUS DER WARTESCHLANGE HERGELEITET: die generische Reihenfolge fuer
  // Nicht-Duell-Buehnen (s. bauBuehne()-Kommentar "REIHENFOLGE. Rundenweise abwechselnd wie
  // eine Setzliste") legt Durchgang 1 fuer ALLE Teilnehmer beider Seiten ab, dann Durchgang
  // 2 — ein "Zug" ist deshalb genau ein Block von (Seite-0-Anzahl + Seite-1-Anzahl)
  // aufeinanderfolgenden Warteschlangen-Eintraegen. `perRunde` ist diese Blockgroesse,
  // `buehneZeiger` (nur GELESEN) zaehlt bereits enthuellte Eintraege insgesamt durch —
  // `Math.floor(buehneZeiger/perRunde)` ist damit die Zahl der VOLLSTAENDIG enthuellten
  // Zuege, `buehneAkt/art.rundenDauer` der Bruchteil, den die Uhr gerade im laufenden
  // Eintrag zurueckgelegt hat (stepBuehne() zaehlt `buehneAkt` von `rundenDauer` auf 0
  // herunter, s. dort).
  //
  // SPLIT-TAFEL OHNE SPOILER: eine Spalte zeigt eine Zahl erst, wenn `rundenFertig` sie
  // erreicht hat, also ALLE zwoelf Teilnehmer beider Seiten diesen Zug schon enthuellt
  // haben — dieselbe Spoiler-Regel wie ispyTickerZeile()/WERTUNG_CHASSIS ("liest nur
  // u.runden[0..u.aktuell]"). Die laufende Gesamtsumme steht bereits im Score (#score,
  // s. updateHudBuehne() oben) — eine "gesamt"-Spalte hier waere dieselbe Zahl zweimal.
  function aktualisiereIspyHud(){
    const zuguhr=document.getElementById("ispyZugUhr"), split=document.getElementById("ispySplit");
    if(!zuguhr||!split)return;
    const art=BB();
    if(!art.schatzsuche){ zuguhr.hidden=true; split.hidden=true; return; }
    const n0=TEILNEHMER.filter(u=>u.side===0).length, n1=TEILNEHMER.filter(u=>u.side===1).length;
    const perRunde=n0+n1;
    if(perRunde<=0||!art.rundenN){ zuguhr.hidden=true; split.hidden=true; return; }
    zuguhr.hidden=false; split.hidden=false;
    const rundenFertig=Math.max(0,Math.min(art.rundenN,Math.floor(buehneZeiger/perRunde)));
    const inRunde=buehneZeiger-rundenFertig*perRunde;
    const laufAnteil=art.rundenDauer>0?Math.max(0,Math.min(1,1-(buehneAkt/art.rundenDauer))):0;
    const zugFortschritt=done?1:Math.min(1,(inRunde+laufAnteil)/perRunde);
    const aktuelleRunde=Math.min(art.rundenN-1,rundenFertig);
    const zugNr=done?art.rundenN:aktuelleRunde+1;
    const zugText=document.getElementById("ispyZugText");
    // ZWEI HALLEN (01.12.): "Halle 2 · Zug 5 / 20" statt einer durchlaufenden Zahl bis 40.
    if(zugText)zugText.textContent=bnBloecke(art)>1
      ?"Halle "+(bnBlockVon(art,zugNr-1)+1)+" · Zug "+(bnLokal(art,zugNr-1)+1)+" / "+bnBlockN(art)
      :"Zug "+zugNr+" / "+art.rundenN;
    const zugBar=document.getElementById("ispyZugBarFill");
    if(zugBar)zugBar.style.width=(zugFortschritt*100)+"%";
    const letzterZug=!done&&aktuelleRunde>=art.rundenN-1;
    zuguhr.classList.toggle("letzter",letzterZug);
    if(letzterZug&&!ispyLetzterZugAlarmiert){ ispyLetzterZugAlarmiert=true; sfx("i-spy","alarm"); }

    const summeRunde=(seite,ri)=>TEILNEHMER.filter(u=>u.side===seite)
      .reduce((s,u)=>s+((u.runden[ri]&&u.runden[ri].punkte)||0),0);
    const werte=[];
    for(let ri=0;ri<rundenFertig;ri++)werte.push({l:summeRunde(0,ri),r:summeRunde(1,ri)});
    const besteL=werte.length?Math.max(...werte.map(w=>w.l)):-1;
    const besteR=werte.length?Math.max(...werte.map(w=>w.r)):-1;
    let html="";
    for(let ri=0;ri<art.rundenN;ri++){
      if(ri<werte.length){
        const w=werte[ri], delta=w.l-w.r;
        const goldL=(w.l===besteL&&besteL>0)?" isp-gold":"";
        const goldR=(w.r===besteR&&besteR>0)?" isp-gold":"";
        const deltaKlasse=delta>0?"vorn":delta<0?"hinten":"";
        // QA 16.11. (Fix-Paket C): Zugnummer und Differenz teilen sich jetzt eine Kopfzeile
        // (vorher vier Zeilen, ~20 % der Leinwandhoehe samt Figuren darunter) -- drei Zeilen.
        html+="<div class=\"isp-col\"><span class=\"isp-kopf\"><span class=\"isp-zug\">"+(ri+1)+"</span>"
          +"<span class=\"isp-delta "+deltaKlasse+"\">"+(delta>0?"+":"")+delta+"</span></span>"
          +"<span class=\"isp-punkte l"+goldL+"\">"+w.l+"</span>"
          +"<span class=\"isp-punkte r"+goldR+"\">"+w.r+"</span></div>";
      } else {
        html+="<div class=\"isp-col\"><span class=\"isp-kopf\"><span class=\"isp-zug\">"+(ri+1)+"</span>"
          +"<span class=\"isp-delta\">·</span></span>"
          +"<span class=\"isp-punkte\">·</span><span class=\"isp-punkte\">·</span></div>";
      }
    }
    split.innerHTML=html;
  }

  // EIN STAND, EINE FUNKTION (Review-Fund PR #1083, 30.09.): `#score`/der Score-Bug
  // (updateHudBuehne() unten) und `#kmitte` (renderKader(), s. dort) zeigten fuer Fechten/
  // Tennis/Speed-Schach VOR dieser Auslagerung zwei verschiedene Zahlen, sobald das Match
  // noch lief -- `#score` schon die laufende Vorteils-Summe (Punkt 18, s. Kommentar unten),
  // `#kmitte` weiterhin nur die abgeschlossenen Brettsiege (blieb bis kurz vor Schluss bei
  // "0 : 0", genau der "Ein Stand pro Bildschirm"-Widerspruch, den PR #1082 fuer die anderen
  // Chassis erst behoben hatte). EINE Funktion statt zwei Kopien derselben Logik, damit beide
  // Stellen zwangslaeufig dieselbe Zahl lesen.
  function buehneDuellStandText(){
    // FECHTEN LIEST `gefechtSieg` (F1, 26.09.), NICHT `vorteil>0` — der Trefferstand
    // entscheidet das Brett, nicht die interne Punktdifferenz (s. "F1"-Kommentar bei
    // `art.duell` in bauBuehne()). Speed-Schach/Tennis bleiben bei `vorteil>0`.
    // S-F1 (nur Schach): `duellBretterGewonnen()` summiert jetzt `duellBrettPunkte()` (echte
    // Brettpunkte 1/½/0) statt nur `duellBrettSieg()` zu pruefen, s. dortiger Kommentar. Fuer
    // Tennis/Fechten bit-identisch zu vorher (`duellBrettSieg()?1:0`, immer ganzzahlig).
    // WERTUNGSMODUS (28.11.): Team-Score (Punkte/Treffer) statt Bretter, laufend wie am Ende.
    if(wmAnders(buehneDisc))return wmBuehneStand().text;
    const bretter=(s)=>duellBretterGewonnen(BB(),s,u=>u.aktuell+1>=u.runden.length);
    // PUNKT 18 (Broadcast-Audit Runde 2, 30.09.): "Tennis/Fechten/Schach zeigen 0:0 fast
    // das ganze Match" -- `bretter()` zaehlt nur ENTHUELLTE, ABGESCHLOSSENE Bretter, und
    // alle Bretter laufen parallel im selben Takt: fast keins ist fertig, bis fast alle es
    // gleichzeitig kurz vor Schluss werden (Messanhang 6.3: "0 : 0" von Start bis Ende).
    // `u.verlauf[u.aktuell]` ist dieselbe LAUFENDE Vorteilszahl, die die Canvas-Karte jedes
    // Spielers schon zeigt ("+12 Vorteil", Kommentar ":20001" -- ausdruecklich NICHT
    // `u.vorteil`, das der ENDWERT der ganzen Partie ist und "das Ergebnis verraet, bevor
    // auch nur ein Zug gezeigt wurde"), also derselbe kein-Spoiler-Wert. Ihre Summe je Seite
    // bewegt sich mit jedem enthuellten Zug, statt bis kurz vor Schluss auf 0 zu stehen. Der
    // ECHTE Endstand (sobald `done`) bleibt unveraendert bei den Brettsiegen.
    if(done)return fmtBrettpunkte(bretter(0))+" : "+fmtBrettpunkte(bretter(1));
    // EIN MASS (0b, 28.11.): Fechten und Tennis zaehlen den Zwischenstand im SELBEN Mass wie den Endstand -- je
    // begonnenem Brett der laufende Einzelstand (Fechten: Treffer, Tennis: Punkte; vorn 1, gleich ½, hinten 0), fertige
    // Bretter mit ihrem Ergebnis. Vorher stand hier der unsichtbare Vorteil (Fechten 0:55 "3:1", obwohl die Bahnen 1:2
    // standen). Summe der Einzelstaende = Kopf = am Ende der gebuchte Endstand.
    if((BB().fechten||BB().tennis)&&einMassNeu()){
      const laufend=(s)=>{
        const gesehen=new Set(); let n=0;
        for(const u of TEILNEHMER){
          if(u.side!==s||u.brett==null)continue;
          const key=u.rubberIdx??u.brett;
          if(gesehen.has(key))continue; gesehen.add(key);
          const p=duellBrettPunkteLaufend(BB(),u);
          if(p!=null)n+=p;
        }
        return n;
      };
      return fmtBrettpunkte(laufend(0))+" : "+fmtBrettpunkte(laufend(1));
    }
    const laufendVorteil=(u)=>(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
    // QA 16.11. (Fix-Paket A): die Vorteilssumme je Seite ist bei einem Duell zwangslaeufig
    // gegenlaeufig ("115 : -115" Fechten, "-342 : 340" Tennis, "-149 : 133" Schach) -- eine
    // negative Zahl im Spielstand liest niemand als Stand. Angezeigt wird jetzt dieselbe Einheit
    // wie im Endstand (Bretter), nur LAUFEND: auf wie vielen Brettern/Plaetzen/Bahnen die Seite
    // gerade vorn liegt (laufender Vorteil > 0, Gleichstand zaehlt fuer niemanden). Gleiche Quelle
    // wie die Vorteilszahl auf der Karte jedes Spielers, also kein Spoiler; der Endstand (`done`
    // oben) und jede Wertung bleiben unangetastet.
    // Opus-Review #1521: nach Rubber gruppieren (Tennis-Doppel: zwei Spieler, EIN Rubber, s.
    // duellBretterGewonnen()), sonst steht live "4 : 2" (6 Spieler), im Endstand aber hoechstens 5.
    // Gewertet wird der erste je Gruppe; "vorn" bleibt der laufende Vorteil -- bei Fechten/Schach
    // kann der Endentscheid (gefechtSieg/zeitSieg) davon abweichen, der Live-Stand ist eine
    // Naeherung und springt beim Umschalten auf `done` ggf. auf den echten Brettentscheid.
    const vorn=(s)=>{
      const gesehen=new Set();
      let n=0;
      for(const u of TEILNEHMER){
        if(u.side!==s)continue;
        const key=u.rubberIdx??u.brett;
        if(key!=null){ if(gesehen.has(key))continue; gesehen.add(key); }
        if(laufendVorteil(u)>0)n++;
      }
      return n;
    };
    return vorn(0)+" : "+vorn(1);
  }
  function updateHudBuehne(){
    // UHR-ANGLEICHUNG (Broadcast-Audit Runde 2, Punkt 10, 30.09.): bislang stand hier rohes
    // `buehneT` (Simulationssekunden) -- Kampf/Bahn zeigen seit dem Arena-Zeit-Fix (27.09.)
    // laengst `t*zeitFaktor()`/`rennT*zeitFaktor()` (s. updateHud()/updateHudBahn()), also die
    // fuer den Zuschauer "gefuehlte" Zeit. Bei ZEIT_DEHNUNG.gewichtheben=4/fechten=1,62 tickte
    // die Buehnen-Uhr dadurch 4x/1,6x zu langsam (gemessen: Gewichtheben 7:11 Sendezeit endet
    // bei "1:50", Fechten 1:35 bei "0:59"). `*zeitFaktor()` bringt sie auf dasselbe Muster;
    // fuer jede Buehne ohne ZEIT_DEHNUNG-Eintrag (Faktor 1) aendert sich dadurch nichts.
    const buehneTAnzeige=buehneAnzeigeT();
    if(BB().wettessen){
      // ZWEI UHREN GLEICHZEITIG (Audit-Fund, Bild 11): der Bug zeigte "0:37" (rohe buehneT-
      // Sekunden), die Leinwand gleichzeitig die grosse, dramatische "10:00-Uhr" (Chris'
      // eigene Vorgabe, S3-Gegencheck Abschnitt 5: "eine grosse Countdown-Uhr ueber dem
      // Tisch") samt Minutenlabel und Rot-Puls in den letzten zehn Sekunden -- zwei
      // widerspruechliche Uhrzeiten fuer denselben Moment.
      // UEBERSICHTS-PAKET 03.11. (PR 1, Zone A): die EINE Uhr ist jetzt der Bug -- #clock traegt
      // die laufende 10:00-Uhr (dieselbe Quelle wettessenRestSek() wie Bauchbinde und
      // Countdown), die Canvas-Kopfuhr ist weg (ihre Zone gehoert dem Callout). Die Minute
      // steht als kleine Zeile unter der Uhr (aktualisiereBbug(), wettessenMinuteText()).
      const restSek=wettessenRestSek(BB());
      document.getElementById("clock").textContent=
        Math.floor(restSek/60)+":"+String(Math.floor(restSek%60)).padStart(2,"0");
    } else if(BB().heben&&SANDSACK_PAR_SZENE){
      // WEG C PARALLEL (Stufe 3): die Schichtuhr zaehlt die verbleibende Zeit bis zur Hupe.
      const sz=SANDSACK_PAR_SZENE, tau=sspTau(sz), rest=done?0:(tau<0?sz.T:Math.max(0,sz.T-tau));
      document.getElementById("clock").textContent=sspZeit(Math.ceil(rest-1e-9));
    } else {
      document.getElementById("clock").textContent=
        Math.floor(buehneTAnzeige/60)+":"+String(Math.floor(buehneTAnzeige%60)).padStart(2,"0");
    }
    // "BEREIT" VOR DEM AUFTAKT + "VORBEI" NACH SPIELENDE (Broadcast-Audit Runde 2, Punkt
    // 12, 30.09.): die Buehne bekam bisher weder das eine noch das andere — der
    // Play-Knopf blieb nach dem Ende auf "Pause"/"Weiter" stehen (nur Kampf/Feldspiel
    // hatten diesen Umstieg schon, s. deren updateHud()/updateHudFeldspiel()).
    document.getElementById("phase").textContent=done?"beendet":(running?"läuft"+anzeigeBremseWort():"bereit");
    if(done)document.getElementById("play").textContent="Vorbei";
    // Dieselben Beschriftungen wie im Kampf passen hier nicht: niemand ist "im Kampf",
    // und es gibt kein Sudden Death — nur Durchgaenge, die der Reihe nach enthuellt werden.
    const sd=document.querySelector(".hpbars .sd");
    // WEG C PARALLEL (Stufe 3): eigene Unterzeile, nur mit gebauter Flag-10-Szene.
    const parHud=BB().heben&&!!SANDSACK_PAR_SZENE;
    if(sd)sd.textContent=parHud
      ? "Alle gleichzeitig an drei Stationen, 150-s-Schicht — "+(ghSchichtModus()==="solo"?"Solo-Duelle nach Silo-kg":"Silo-kg")
      : BB().heben
      ? "Reißen und Stoßen, je "+(hebenVersucheAnzahl()===2?"zwei":"drei")+" Versuche — Duell um Duell"
      : BB().fechten
      // PERIODEN (Option 1, s. BUEHNE_ART.fechten-Kommentar): eigene Unterzeile statt
      // der generischen Duell-Zeile, nach demselben Muster wie Gewichthebens
      // "Reißen und Stoßen" direkt darueber — nur Text, keine eigene Uhr.
      ? (bnBloecke(BB())>1
        // DAUER NACH KADERGROESSE (30.11.): gezeigt = gebucht -- Runden zu je einem Gefecht (3 Perioden zu je 3 Gaengen).
        ? bnBloecke(BB())+" Runden zu je "+bnBlockN(BB())+" Gängen (3 Perioden) — Trefferstand läuft mit"
        : "3 Perioden zu je 3 Gängen — Trefferstand läuft mit")
      : BB().duell
      // TENNIS SPRICHT KEIN SCHACH MEHR (30.09.): dieselbe generische Zeile schrieb
      // bisher "Züge je Brett — Vorteil läuft mit" auch fuer Tennis, obwohl Tennis
      // schon laengst eigene Woerter hat (zeichneTennis()s "Platz"/"Ballwechsel").
      // Speed-Schach bleibt bei der unveraenderten Original-Zeile.
      ? (BB().tennis
        ? (bnBloecke(BB())>1
          ? bnBloecke(BB())+" Runden zu je "+bnBlockN(BB())+" Ballwechseln je Platz — Punkt läuft mit"
          : BB().rundenN+" Ballwechsel je Platz — Punkt läuft mit")
        // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien.
        : bnBloecke(BB())>1
        ? bnBloecke(BB())+" Partien zu je "+bnBlockN(BB())+" Zügen je Brett — Partiepunkte entscheiden"
        : BB().rundenN+" Züge je Brett — Vorteil läuft mit")
      // GAUNTLET (Breaking, 22.09.): eigene Unterzeile statt des generischen
      // "N Durchgaenge"-Texts, der hier (variable Zuganzahl je Ueberlebendem) nicht passt.
      : BB().gauntlet
      ? (ttBauteAktiv?"Tag-Team — ein Gang, zwei Phasen, dann verdeckter Wechsel":"Slot für Slot — der Sieger bleibt im Ring, mit seinem aktuellen HP-Stand")
      : bnBloecke(BB())>1
      ? (BB().wettessen?bnBloecke(BB())+" Gänge zu je "+bnBlockN(BB())+" Minuten — Summe zählt"
        :bnBloecke(BB())+" "+bnBlockWortPl(BB())+" zu je "+bnBlockN(BB())+" Durchgängen — Summe zählt")
      : BB().rundenN+" Durchgänge — Punkte laufend enthüllt";
    // Nicht kumulativ ersetzen, s. Feldspiel-Pendant (updateHudFeldspiel): dataset.origHtml
    // haelt die Vorlage fest, damit ein Discipline-Wechsel hin und zurueck nicht ins Leere
    // ersetzt oder Text eines anderen Modus stehen laesst.
    //
    // "AUFGETRETEN" NUR BEI DISZIPLINEN, DIE WIRKLICH NACHEINANDER AUFTRETEN (30.09.,
    // docs/design/f1-broadcast-audit-runde-2-30-09.md Prio-2-Punkt-11): Wettessen, Tennis,
    // Speed-Schach, Fechten und I-Spy treten alle GLEICHZEITIG an (mehrere Tische/Plaetze/
    // Bretter/Bahnen/Fundorte parallel), "aufgetreten" behauptet einen Einzelauftritt, den es
    // dort nicht gibt (s. Auftrag). Gewichtheben/Showcase/Eiskunstlauf/Breaking bleiben bei
    // "aufgetreten" — dort enthuellt/performt tatsaechlich einer nach dem anderen.
    // S3 (Breaking-Broadcast-Paket, 07.10., Plan Abschnitt 3/4): "aufgetreten" fuer den
    // Gauntlet war nicht nur falsch beschriftet, sondern ein Spoiler -- s. `fertig` unten.
    const auftrittsWort=parHud?"an den Stationen"
      :BB().wettessen?"am Tisch"
      :BB().tennis?"auf dem Platz"
      :BB().schach?"an den Brettern"
      :BB().fechten?"an der Bahn"
      :BB().schatzsuche?"an den Fundorten"
      :BB().gauntlet?"ausgeschieden"
      :"aufgetreten";
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      // Nur schreiben, wenn sich der Text aendert: dieses Element wurde bei JEDEM Bild neu aufgebaut
      // (Style-/Layout-Invalidierung je Bild, Fix-Paket B Schach-Ruckler-Pruefung) -- reine Anzeige.
      const neu=e.dataset.origHtml.replace(/im Kampf/g,auftrittsWort);
      if(e.innerHTML!==neu)e.innerHTML=neu;});
    // Nicht mehr per innerHTML-Restore (Fable-Fund Runde 2, s. updateHudFeldspiel) —
    // #klsuffix ist ein eigenes Element, das die Live-Spans #clock/#phase nie beruehrt.
    // S1 (Breaking-Broadcast-Paket, 07.10.): "Punkte" war fuer den Gauntlet falsch -- #score
    // zeigt dort die Verbliebenen, nicht die Folterpunkte (die vergeben gar keinen Mannschafts-
    // sieg, s. `spieleBuehneGauntlet()`). Der Endstand-Banner sagt bereits "Verbliebene"
    // (`buehneEinheitLabel()`); jetzt heisst es ueberall gleich.
    // WETTESSEN (Uebersichts-Paket 03.11., PR 1): EINE Waehrung -- die Scoreline sagt wie Tafel,
    // Bauchbinde, Bug und Endstand die Einheit des Tages, nicht "Punkte" (die stehen nur noch in
    // der Wertungstabelle, Spalte Pkt).
    // WERTUNGSMODUS (28.11.): die Kopfzeile nennt den Modus wie der Banner (buehneEinheitLabel()).
    document.getElementById("klsuffix").textContent=parHud?ghWertungWort():wmAnders(buehneDisc)?buehneEinheitLabel(BB())
      :wmMarke(buehneDisc,BB().gauntlet?"Verbliebene":BB().wettessen?wettessenMenuWahl.n:BB().duell?buehneEinheitBasis(BB()):"Punkte");
    // GENERALISIERT (22.09.): `u.runden.length` statt der festen `BB().rundenN` -- fuer jede
    // Nicht-Gauntlet-Disziplin ist das bit-identisch (`baueHebenDuelle()`/der generische
    // Auftritt-/Duell-Block bauen IMMER exakt `art.rundenN` Runden je Teilnehmer, s. dortige
    // Schleifen), fuer Gauntlet (Breaking) aber der einzig richtige Massstab: ein Teilnehmer
    // ist "fertig", sobald ALLE seine EIGENEN, tatsaechlich gebauten Zuege enthuellt sind --
    // egal ob er nach drei Zuegen ausschied oder nach zwanzig als Sieger dastand.
    // S3 (Breaking-Broadcast-Paket, 07.10., Plan Abschnitt 3.2): `u.aktuell+1>=u.runden.length`
    // zaehlt im Gauntlet einen Kaempfer, der NIE in den Ring steigt (`runden.length===0`, weil
    // sein Team vorher gewinnt), schon ab Tick 0 als "fertig" -- verriet dadurch schon beim
    // Anpfiff, welches Team am Ende Kaempfer uebrig hat (derselbe Spoiler-Typ wie der
    // Gewichtheben-Fund vom 30.09., `80096ab6`). `gauntletRausJetzt()` ist bereits
    // reveal-gegatet und zaehlt nur tatsaechlich (bis zum aktuellen Enthuellungsstand)
    // ausgeschiedene Kaempfer -- dieselbe Quelle wie #score/`buehneStand()` oben.
    //
    // WEG C PARALLEL: `runden` ist leer — gezaehlt wird, wer (im Bild) an den Stationen arbeitet.
    const fertig=parHud
      ? (s)=>{ const sz=SANDSACK_PAR_SZENE; return sz&&sspAbschnitt(sz)!=="auftakt"?(sz.seiten[s]?sz.seiten[s].traeger.length:0):0; }
      : BB().gauntlet
      ?(s)=>gauntletLebendeFrueher(s,true)+TEILNEHMER.filter(u=>u.side===s&&gauntletRausJetzt(u)).length
      // WETTESSEN (Uebersichts-Paket 03.11., PR 1, Befund 1.2 Punkt 1): "0 am Tisch" zaehlte die
      // FERTIGEN Esser, die bis Minute 10 immer 0 sind -- der Zuschauer las "niemand am Tisch",
      // waehrend sechs sassen. Alle essen gleichzeitig, also zaehlt, wer sitzt.
      : BB().wettessen
      ?(s)=>TEILNEHMER.filter(u=>u.side===s).length
      // DUELL-BUEHNEN (QA 16.11., Fix-Paket A): Tennis/Schach/Fechten spielen alle Bretter PARALLEL
      // -- "0 an den Brettern/an der Bahn" stand bis kurz vor Schluss, obwohl alle sassen. Wie bei
      // Wettessen zaehlt, wer am Brett ist.
      : BB().duell
      ?(s)=>TEILNEHMER.filter(u=>u.side===s).length
      // EISKUNSTLAUF (Task #151): derselbe Bug-Typ wie "0 am Tisch" oben, nur fuer eine
      // ECHT SEQUENZIELLE Buehne statt einer simultanen. `art.rundenN` ist bei Eiskunstlauf
      // 12 GRANULARE ELEMENTE (nicht zwei Phasen), und bauBuehne()s `art.duett`-Zweig
      // enthuellt ein Paar/Solo erst vollstaendig am Stueck (s. dessen "STARTREIHENFOLGE
      // STATT RUNDEN-SETZLISTE"-Kommentar), bevor das naechste Paar ueberhaupt beginnt --
      // der generische Massstab unten (`u.aktuell+1>=u.runden.length`, "ALLE eigenen
      // Durchgaenge enthuellt") verlangt deshalb, dass ein Paar buchstaeblich sein GANZES
      // Programm (inklusive der sich erst viel spaeter einordnenden Kuer, s.
      // EISKUNSTLAUF_KURZPROGRAMM_N) fertig gezeigt hat, bevor es als "aufgetreten" zaehlt --
      // obwohl zu diesem Zeitpunkt oft schon mehrere andere Paare ihr komplettes
      // Kurzprogramm sichtbar hingelegt haben. "aufgetreten" heisst hier wie im echten
      // Sport "hat das Eis schon einmal betreten und etwas gezeigt", nicht "hat absolut
      // nichts mehr vor sich" -- exakt dieselbe Ablesung (`u.aktuell>=0`), die
      // kuerZwischenstandZeilen() fuer die Zwischenstand-Tafel/das Bandenlicht schon
      // benutzt ("gelaufen", s. dort), hier nur als Zaehler statt als Flag je Zeile. Reiner
      // Lesehaken auf ein laengst vorhandenes Feld, keine neue Zahl, keine Wertungsaenderung.
      // `BB().duett` statt eines eigenen `eiskunstlauf:true`-Felds (das BUEHNE_ART.eiskunstlauf
      // nicht traegt) -- `duett:true` ist laut dessen eigenem Kommentar ("analog zu heben/duell
      // oben") exklusiv fuer Eiskunstlauf unter den acht Buehnen-Disziplinen gesetzt.
      : BB().duett
      ?(s)=>TEILNEHMER.filter(u=>u.side===s&&(u.aktuell??-1)>=0).length
      // BUEHNE MEHR INHALT (29.11.): bei mehreren Bloecken zaehlt, wer die LAUFENDE Runde (bzw. den Gang) schon gezeigt hat.
      : bnBloecke(BB())>1
      ?(s)=>{ const N=bnBlockN(BB()), r=Math.max(0,...TEILNEHMER.map(u=>bnBlockVon(BB(),Math.max(0,u.aktuell??0))));
          return TEILNEHMER.filter(u=>u.side===s&&(u.aktuell??-1)+1>=(r+1)*N).length; }
      :(s)=>TEILNEHMER.filter(u=>u.side===s&&u.aktuell+1>=u.runden.length).length;
    document.getElementById("aliveL").textContent=String(fertig(0));
    document.getElementById("aliveR").textContent=String(fertig(1));
    // DUELL: der Punktestand zaehlt gewonnene BRETTER (Vorteil > 0 am Ende), nicht die
    // rohe Punktesumme — genau wie beim Schach-Mannschaftskampf, den es nachbildet.
    if(!parHud&&wmAnders(buehneDisc)){
      // WERTUNGSMODUS (28.11.): abweichender Modus -> derselbe Stand wie Banner und Buchung (wmBuehneStand()).
      document.getElementById("score").textContent=wmBuehneStand().text;
    } else if(parHud){
      // WEG C PARALLEL: SILO-KG im Bild (abgelieferte Kilogramm bis zur gezeigten Zeit) —
      // Chris' Entscheidung (Task #74): Silo-kg, nicht Arbeitswert.
      // DIE SCHICHT (29.11.): Stand im gewaehlten Mass (Team-Score = Silo-kg, Solo-Duelle = Slot gegen Slot), wie Banner und Buchung.
      document.getElementById("score").textContent=ghSchichtStand(done?Infinity:Math.max(0,sspTau(SANDSACK_PAR_SZENE))).text;
    } else if(BB().heben){
      // Der Punktestand zaehlt GEWONNENE DUELLE, wie Chris es wollte — bei sechs Slots
      // also bis 6:0, und ein 3:3 ist moeglich. Entschieden wird es dann ueber die
      // Gesamt-Kilogramm beider Mannschaften (der Tiebreak aus Plan 3.5), damit die
      // Tabelle nicht an jedem dritten Spieltag ein Remis bekommt.
      // ERST WENN BEIDE FERTIG SIND UND DAS URTEIL GEZEIGT IST (Konzept team-publikum-
      // feiermomente Abschnitt 5, Nebenfund 1, s. hebenDuellEntschieden()) -- vorher zaehlte
      // das Duell schon beim eigenen letzten Versuch des Siegers und lief der Lampe (und der
      // Team-Feier) voraus.
      const duelle=(s)=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen&&hebenDuellEntschieden(u,true)).length;
      document.getElementById("score").textContent=duelle(0)+" : "+duelle(1);
    } else if(BB().duell){
      // Ausgelagert in buehneDuellStandText() (Review-Fund PR #1083): dieselbe Funktion
      // fuellt jetzt auch renderKader()s #kmitte, damit beide Stellen zwangslaeufig densel-
      // ben Wert zeigen (s. dortigen Kommentar).
      document.getElementById("score").textContent=buehneDuellStandText();
    } else if(BB().gauntlet){
      // GAUNTLET: der Punktestand zaehlt NOCH STEHENDE KAEMPFER, nicht Punkte -- "wer uebrig
      // bleibt, scored einen Punkt" ist eine Ueberlebensfrage, keine Summenfrage. KEIN
      // Spoiler: `gauntletRausJetzt()` liest nur den bereits enthuellten Zug, nicht das rohe
      // `u.raus` (das steht am Ende von baueGauntlet() schon auf dem FERTIGEN Endstand der
      // ganzen Kette -- ungegated wuerde die Anzeige das Endergebnis zeigen, bevor auch nur
      // ein Ticker-Zug gelaufen ist, s. gauntletRausJetzt()-Kommentar).
      const alive=(s)=>gauntletLebendeFrueher(s,false)+TEILNEHMER.filter(u=>u.side===s&&!gauntletRausJetzt(u)).length;
      document.getElementById("score").textContent=alive(0)+" : "+alive(1);
    } else if(BB().wettessen){
      // W-B1 (Broadcast-Optik Buehne-Auftritt 27.09.), KONSISTENZ: derselbe stetig
      // hochzaehlende Wert wie an Tafel/Band, statt des springenden Minutenendstands --
      // sonst zeigt der Bug schon den Minutenendstand, waehrend die Tafeln noch zaehlen.
      // UEBERSICHTS-PAKET 03.11. (PR 1): in der EINHEIT DES TAGES (wettessenWuerstchen(), dieselbe
      // Skala wie Tafel und Bauchbinde) statt in Punkten -- vorher stand "218 : 260 Punkte" ueber
      // einer Leinwand voller "Austern", und der Teamstand in Austern stand nirgends.
      const summe=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+wettessenAnzeigeSumme(u),0);
      document.getElementById("score").textContent=wettessenWuerstchenText(wettessenWuerstchen(summe(0)))+" : "+wettessenWuerstchenText(wettessenWuerstchen(summe(1)));
    } else {
      const summe=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+u.summe,0);
      document.getElementById("score").textContent=summe(0)+" : "+summe(1);
    }
    if(BB().gauntlet){
      // GAUNTLET-HP-BALKEN: zeigt den HP-Anteil des GERADE AKTIVEN Kaempfers jeder Seite
      // (cypherPaar(), s. dort) statt eines Punkte-Anteils -- die beiden Balken UEBER dem
      // Ring sind damit dieselbe Information wie die Seitentafeln IM Ring, nur als
      // Fortschrittsbalken statt als Zahl.
      const paar=cypherPaar();
      const frac=(seite)=>{
        if(!paar)return 0;
        const u=(paar.ertraeger&&paar.ertraeger.side===seite)?paar.ertraeger
          :(paar.peiniger&&paar.peiniger.side===seite?paar.peiniger:null);
        if(!u)return 0;
        return Math.max(0,gauntletHpJetzt(u))/(u.hpMax||GAUNTLET_HP_MAX);
      };
      document.getElementById("thpL").style.width=(frac(0)*100)+"%";
      document.getElementById("thpR").style.width=(frac(1)*100)+"%";
    } else if(parHud){
      // WEG C PARALLEL: Silo-kg im Bild (Chris' Entscheidung Task #74) gegen einen festen
      // Massstab (2200, nachgemessen ~1800-2000 kg je Seite nach 150 s) — kein Spoiler aus dem
      // Endstand.
      const st=sspStand(), voll=Math.max(2200,st.kg[0],st.kg[1]);
      document.getElementById("thpL").style.width=(Math.min(1,st.kg[0]/voll)*100)+"%";
      document.getElementById("thpR").style.width=(Math.min(1,st.kg[1]/voll)*100)+"%";
    } else {
      // GEWICHTHEBEN (Broadcast-Audit Runde 2, Punkt 2): die Team-Balken standen aus dem
      // fertigen `summe` schon im Einlauf auf ihrem Endstand (z. B. 69 % gegen 55 %) --
      // derselbe Spoiler wie in der Kaderleiste, dieselbe Anzeige-Fassung als Abhilfe.
      const sw=BB().heben?hebenSichtbareSumme:(u=>u.summe);
      const maxSumme=Math.max(1,...TEILNEHMER.map(sw));
      const schnitt=(s)=>{const g=TEILNEHMER.filter(u=>u.side===s);
        return g.length?g.reduce((a,u)=>a+sw(u),0)/(g.length*maxSumme):0;};
      document.getElementById("thpL").style.width=(schnitt(0)*100)+"%";
      document.getElementById("thpR").style.width=(schnitt(1)*100)+"%";
    }
    renderWertungTabelle();
    renderKader();
    aktualisiereBbug();
    aktualisiereIspyHud();
    // ENDSTAND-OVERLAY (Buehnen-Endstand-Nachtrag, 27.09.): dasselbe Einmal-Muster wie
    // updateHudBahn()s `if(done&&!bahnEndeGemeldet)`-Zweig (s. dort) -- Fechten, Tennis,
    // Showcase, Eiskunstlauf, Wettessen, Gewichtheben, Breaking und I-Spy zeigten bislang
    // GAR KEIN Endstand-Overlay (Opus-Review 27.09.: "das Spiel endet einfach lautlos,
    // kein Sieger-Callout, kein Endstand-Overlay, der Score-Bug verschwindet einfach").
    // REIN ADDITIV: `done` wird ausschliesslich von stepBuehne() gesetzt (unveraendert),
    // dieser Zweig LIEST ihn nur, wie jeder andere HUD-Zweig hier auch. Speed-Schach
    // (BB().schach) behaelt sein eigenes, laengst vorhandenes Sieg-Banner AUF dem Brett
    // (zeichneSchach(), "SIEG — "+VEREIN[...].name) und bekommt dieses Overlay ZUSAETZLICH
    // -- ein zweiter, deutlicherer Hinweis schadet nicht, verdraengt aber auch nichts.
    if(done&&!buehneEndeGemeldet){
      buehneEndeGemeldet=true;
      const sieger=buehneSieger(), stand=buehneStand();
      feed(0,(sieger===0?VEREIN[0].name+" gewinnt ":sieger===1?VEREIN[1].name+" gewinnt ":"Unentschieden ")
        +stand.text+".",true,undefined,"endstand");
      // ENDSTAND-NACHLAUF (Feiermomente 2.6): Feedzeile sofort, Overlay nach 3,5 s, dazwischen
      // das Team-Feier-"finale" fuer buehneSieger() -- erst damit ist z.B. die letzte Hebung
      // im Gewichtheben ueberhaupt zu sehen (Befund B4).
      endstandVormerken(renderEndstandBuehne,sieger);
    }
    endstandNachlaufPruefen();
  }

  function bodenBuehne(){
    // KULISSE (Kulissen-Integration 07.11., s. kulisseZeichnen und scripts/baue-kulisse-
    // buehnen.py): gibt es fuer diese Buehne eine illustrierte Umgebung (Fechthalle/Schlosshof,
    // Park/Abteil beim Speed-Schach), ersetzt sie Verlauf und Scheinwerferkegel. Die Bank unten
    // (die anderen Bahnen/Bretter) bleibt als halbdurchsichtiges Podest lesbar darueber.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    // BUeHNE STATT SANDPLATZ. Ein Podest mit Scheinwerferkegeln statt der Kampfarena —
    // die Kosmetik sagt sofort, dass hier niemand kaempft.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#1b1622");g.addColorStop(1,"#0d0a12");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    for(const x of [W*0.22,W*0.5,W*0.78]){
      const s=ctx.createRadialGradient(x,0,10,x,H*0.55,W*0.28);
      s.addColorStop(0,"rgba(255,232,180,.14)");s.addColorStop(1,"rgba(255,232,180,0)");
      ctx.fillStyle=s;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-90,H);ctx.lineTo(x+90,H);
      ctx.closePath();ctx.fill();
    }
    }
    if(mitKulisse){
      // Kopfzeile ("Bahn 1 von 6", "Brett 4 von 6 · Zug ...") steht ohne eigenen Kasten im Bild:
      // ueber Laub, Tribuene oder Abteildecke braucht sie einen dunklen Himmel.
      const kopf=ctx.createLinearGradient(0,0,0,110);
      kopf.addColorStop(0,"rgba(8,6,12,.62)");kopf.addColorStop(1,"rgba(8,6,12,0)");
      ctx.fillStyle=kopf;ctx.fillRect(0,0,W,110);
    }
    ctx.fillStyle=mitKulisse?"rgba(24,19,32,.78)":"#2a2233";ctx.fillRect(0,H*0.78,W,H*0.22);
    ctx.strokeStyle="rgba(255,255,255,.10)";ctx.lineWidth=1;
    for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(i*W/8,H*0.78);ctx.lineTo(i*W/8,H);ctx.stroke();}
    // Publikums-Loop beenden, falls wir GERADE von Gewichtheben herkommen (s. bodenHeben
    // unten) — reines Praesentations-Bookkeeping, kein Motorzustand.
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    // I-SPY (PR 4, Ton und Politur): dasselbe Wechsel-Fall-Muster wie die vier Flaggen in
    // diesem Block, falls wir GERADE von I-Spy auf eine der verbleibenden generischen
    // Buehnen (Speed-Schach/Breaking/Fechten/Tennis) wechseln.
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }
    // SPEED-SCHACH (Ziel 5, A4, 12.09.): bodenBuehne() ist der geteilte Boden fuer alle
    // Nicht-Heben/Nicht-Duett-Buehnen (Schach eingeschlossen, s. zeichneBuehne()s
    // Boden-Dispatch) — anders als Gewichtheben/Eiskunstlauf bekommt Schach kein eigenes
    // bodenSchach(), nur den Publikums-Loop hier hinein gegated. `BB().schach` startet ihn
    // beim Betreten, das else stoppt ihn beim Verlassen (Wechsel auf eine der sechs
    // anderen Buehnen, die ebenfalls durch diesen Zweig laufen) — dasselbe
    // Start/Stop-Paar-Muster wie hebenPublikumAn direkt darueber.
    if(BB().schach){ if(!schachPublikumAn){ tonLoopStart("speed-schach"); schachPublikumAn=true; } }
    else if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    // Dasselbe fuer Eiskunstlauf (s. bodenEis() unten) — derselbe Wechsel-Fall, falls wir
    // GERADE von einem Duett-Kampf auf eine der verbleibenden generischen Buehnen-
    // Disziplinen (Speed-Schach/Breaking/Fechten/Tennis/I-Spy) wechseln.
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    // SHOWCASE (PR S1, Konzept 17.09.): bekommt seit dieser PR ein eigenes bodenShowcase()
    // (s. dort) statt dieser Funktion -- dasselbe Wechsel-Fall-Muster wie Heben/Eiskunstlauf
    // direkt oberhalb, falls wir GERADE von Showcase auf eine der verbleibenden
    // generischen Buehnen wechseln.
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, D2.a): bekommt seit dieser PR
    // ebenfalls ein eigenes bodenWettessen() (s. dort) statt dieser Funktion -- derselbe
    // Wechsel-Fall, falls wir GERADE von Wettessen auf eine der verbleibenden generischen
    // Buehnen (Speed-Schach/Breaking/Fechten/Tennis/I-Spy) wechseln. Wettessen fuehrt
    // keinen eigenen Publikums-Loop (D2.c) — es gibt deshalb kein wettessenPublikumAn und
    // nichts hier zu stoppen; bodenWettessen() selbst stoppt beim Betreten alle VIER
    // Loops oben (Heben/Schach/Eiskunstlauf/Showcase), s. dort.
  }
  // rein praesentational, s. bodenBuehne() oben fuer Start/Stop und reset() (N1-Fix) fuer
  // den Rueckstell-Zwang beim naechsten Speed-Schach-Spiel.
  let schachPublikumAn=false;

