  // SPRITE IN DER KADERLEISTE (Chris, 30.08.: "bei den health Bars unten noch jeweils das
  // sprite vom spieler sichtbar waere ... dann erkennt man die leute auch so wieder").
  // Gegenstueck zur Namens-Reduktion auf dem Feld (s. NAME_NAH_RADIUS): wenn dort nur noch
  // der Ballbereich beschriftet ist, muss die Zuordnung Figur->Person woanders stehen.
  //
  // KEINE ZWEITE ZEICHENROUTINE. Es ist figur() — dieselbe Funktion, mit der Kaderliste
  // und Aufstellungs-Board zeichnen, und damit derselbe Bauplan (BAU/VOLLBILD-Rueckfall,
  // s. Kommentar vor BAU: seit 01.09. die einzige Tabelle), aus dem auch zeichneSprite()
  // auf dem Feld schoepft. Ein
  // <img> mit fertigem Pfad geht nicht: die Figuren sind aus bis zu einem Dutzend
  // eingefaerbter Ebenen zusammengesetzt, es gibt gar keine einzelne Datei je Spieler.
  //
  // ZWISCHENSPEICHER, weil renderKader je Bild neu baut (s. Kommentar beim Fokus-Klick
  // unten): ohne ihn liefe ein zwoelffacher Ebenen-Aufbau sechzig Mal je Sekunde. Je Name
  // wird der Canvas EINMAL gebaut; box.textContent="" haengt ihn nur aus dem DOM, das
  // Objekt bleibt in der Map und wird im naechsten Bild wieder eingehaengt. Ein Name kommt
  // je Bild hoechstens einmal vor (beide Kader sind disjunkt), ein Knoten reicht also.
  const KADER_FIGUREN=new Map();
  function kaderFigur(name){
    let c=KADER_FIGUREN.get(name);
    // SPIELER_NACH_NAME statt eines bloss {n:name}-Behelfs (Fund beim Groessen-Einbau,
    // 01.09.): sonst fehlt hier p.groesse und der Sprite in der Kaderleiste bliebe immer
    // bei Faktor 1, waehrend derselbe Spieler auf dem Feld/in der Kaderliste (figurKlein
    // via renderKader/renderList) schon skaliert ist.
    if(!c){ c=figur(SPIELER_NACH_NAME[name]||{n:name}); c.className="kkfigur"; KADER_FIGUREN.set(name,c); }
    return c;
  }

  // ECHTES PORTRAIT NEBEN DEM SPRITE (Chris, 20.09., woertlich: "kannst du bei den
  // portraits nicht daneben wieder den sprite machen in klein? dann sieht man das
  // richtige bild aber auch wie der spieler ingame aussieht"). `portraet()` existiert
  // bereits fuer das Aufstellungs-Board (s. oben, "GESICHT UND FIGUR in der Aufstellung")
  // und loest genau das schon: Kuerzel auf farbigem Grund, das sich per <img>-Preload
  // (kein <img> im DOM, also nie ein kaputtes Bild-Icon) durch das echte Bild ersetzt,
  // sobald `/portraits/<namensslug>.jpg` existiert — sonst bleibt der Kuerzel-Rueckfall
  // stehen. Zweite Zuordnungsfunktion (kennungVon) fuer denselben Zweck waere hier
  // ueberfluessig, deshalb Wiederverwendung statt Neubau.
  //
  // ZWISCHENSPEICHER aus demselben Grund wie KADER_FIGUREN oben: renderKader laeuft im
  // Zeichen-Takt, ein neues Image() je Bild wuerde den Portrait-Request jede Sekunde
  // sechzigmal neu abfeuern. classList.add statt className-Ersatz (anders als bei
  // kaderFigur/figur()): die Kachel-Groesse kommt ueber die zusaetzliche Klasse
  // "kkportraet" (battle-mode.css), die Basisregeln fuer .portraet (Hintergrund, Rahmen,
  // Bildausschnitt) bleiben dabei erhalten.
  // Platzhalter fuer einen zwischengespeicherten, geteilten Knoten (Portraet, Figur): renderKader baut die Kacheln neben dem Bestehenden auf
  // und gleicht sie ab (domAbgleichen in 52-02), die geteilten Knoten bleiben dabei in ihrer Kachel stehen statt jedes Mal umzuziehen.
  function kaderMarke(knoten){ knoten._geteilt=true; const m=document.createElement("span"); m._knoten=knoten; return m; }
  const KADER_PORTRAETS=new Map();
  function kaderPortraet(name){
    let c=KADER_PORTRAETS.get(name);
    if(!c){ c=portraet(SPIELER_NACH_NAME[name]||{n:name}); c.classList.add("kkportraet"); KADER_PORTRAETS.set(name,c); }
    return c;
  }

  // Welche Groesse die Kachelleiste einer FELDSPIEL-Disziplin zeigt. Heute der enthuellte
  // Punktestand — im Eishockey also die Tore, und damit eine Leiste, die bei ueber der
  // Haelfte der Spieler das ganze Spiel auf null steht (Konzeptdokument 4.2). Eine
  // Disziplin mit eigenem Ausdauer-Modell bekommt hier ihre Puste-Leiste; bis dahin ist
  // das Ergebnis dieselbe Belegung wie vorher, nur mit richtigem Namen im Tooltip.
  function fsLeisteFuer(u,fsStand){
    const punkte=(fsStand.spieler.get(u.id)||{punkte:0}).punkte;
    // MIT PUSTE-REZEPT zeigt die Leiste die Puste und der Punktestand wandert als Zahl
    // neben den Namen — die Belegung, die Chris verlangt hat. Ohne Puste-Rezept bleibt
    // alles wie bisher, nur mit richtigem Namen im Tooltip.
    if(u.pusteMax>0)return {wert:u.puste,max:u.pusteMax,wort:"Puste",art:"puste",
      leer:u.puste<=0,zusatz:String(punkte)};
    const maxP=Math.max(1,...FSTEAM[0].concat(FSTEAM[1])
      .map(y=>(fsStand.spieler.get(y.id)||{punkte:0}).punkte));
    return {wert:punkte,max:maxP,wort:istHockey()?"Tore":"Punkte",zusatz:String(punkte)};
  }

  // K4 -- "SELTENE FAEHIGKEIT" (Broadcast-Optik-Recherche 27.09., Abschnitt 3/K4, Overwatch-
  // League-Muster "Ult-Ladung"): der Skill aus `u.skills` mit der LAENGSTEN Abklingzeit --
  // das trifft fuer alle drei Kits genau die eine Faehigkeit mit echtem taktischem Gewicht
  // (Archer: Barrage 12s; Matriarch: Blessed Shield/"Segen" 12s; Fighter: Battering Ram
  // 12s), nie den Grundangriff (0,3-0,35s) oder die Ausweichrolle (3-5s). Die "_schwer"-
  // Varianten (slash_schwer/fslash_schwer, s. SCHEMA-Zusammenfuehrung oben) tragen ihre
  // Abklingzeit nur unter `.tor.cd`, nicht unter dem hier gelesenen alten Top-Level-`.cd` --
  // sie fallen deshalb aus dieser Auswahl heraus, was gewollt ist: ein aufgeladener
  // Schlag ist kein "seltenes" Ult, sondern eine Variante des Grundangriffs. Reiner
  // Lesezugriff auf SKILLS (unveraendert), kein rr().
  function kampfSeltenSkillId(u){
    if(!u.skills||!u.skills.length)return null;
    let best=null;
    for(const id of u.skills){
      const sk=SKILLS[id];
      if(!sk||!sk.cd)continue;
      if(!best||sk.cd>SKILLS[best].cd)best=id;
    }
    return best;
  }

  function renderKader(){
    if(schnelldurchDomGedrosselt("kader"))return; // Quick-Sim: Kacheln nicht je Tick neu bauen, s. dort
    // Feldspiel: enthuellte Punktestaende statt der vorab durchgerechneten — siehe
    // fsBisher(). Einmal je Aufruf, nicht je Spieler.
    const fsStand=istFeldspiel(disc)?fsBisher():null;
    // Staffel: laufende Etappen-Raenge einmal je Aufruf (s. staffelEtappenRaenge), nicht
    // je Kachel — fuer jede andere Disziplin eine leere Map, die unten nie gelesen wird.
    const staffelRang=istBahn(disc)?staffelEtappenRaenge():{raenge:new Map(),von:0};
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"kaderL":"kaderR");
      if(!box)return;
      const neuBox=document.createDocumentFragment();   // Kacheln neu aufbauen, dann mit dem Bestehenden abgleichen (domAbgleichen)
      // WAS DIE KACHELLEISTE ZEIGT — UND WIE SIE HEISST (Chris, 13.09.: "die health bars
      // sind ja hier quatsch").
      //
      // Bis hierher trug `.kbar` in allen vier Chassis dieselbe Form (gruener Balken im
      // Gewand einer Lebensanzeige) und denselben Tooltip ("N von M Leben") — bei drei von
      // vier Chassis fuer etwas, das mit Leben nichts zu tun hat:
      //   Bahn      1 - pos, also die RESTSTRECKE. Wer fuehrte, hatte die LEERSTE Leiste.
      //   Buehne    Punktestand.
      //   Feldspiel `punkte`, im Eishockey also TORE — und nachgemessen standen 175 von 288
      //             Kachelzeilen das ganze Spiel auf null (docs/design/
      //             hockey-ausdauer-checks-konzept-13-09.md, Abschnitt 4.2).
      //   Kampf     echte Lebenspunkte, als einziges Chassis.
      //
      // `leiste` macht daraus eine benannte Groesse: `wert`/`max` fuellen den Balken,
      // `wort` beschriftet den Tooltip, `zusatz` steht als Zahl neben dem Namen, damit
      // nichts verloren geht, was die Leiste vorher trug (Bahn: Streckenanteil; Feldspiel:
      // der Punktestand). Reine Anzeige — renderKader wird aus dem Zeichen-Takt gerufen und
      // schreibt in keinen Simulationszustand.
      for(const u of (istBahn(disc)?LAEUFER.filter(x=>bahnPodAnzeigeAktiv()?(sgzAnschlussAktiv()?sgzKaderSeite(x.seite,seite):x.seite%2===seite):x.seite===seite)
          // id/fertig/plan mitgegeben: die Kachel ist die zweite Auswahlflaeche fuer die
          // Rennplan-Ansage (s. verdrahteRennplanAnsage) und braucht dafuer dieselbe
          // Identitaet wie die Figur auf der Bahn.
          // PUSTE STATT RESTSTRECKE: `reserve/reserveMax` ist genau der Balken, den die
          // Bahn unter den Fuessen schon zeichnet (s. zeichneSpurt, "der Ersatz fuer den
          // Lebensbalken des Kampfes") — die Kachel zeigt jetzt dieselbe Groesse wie das
          // Feld, statt einer invertierten Fortschrittsanzeige.
          // STAFFEL: RANG STATT STRECKENANTEIL (22.09., s. staffelEtappenRaenge). Der
          // Streckenanteil eines Staffellaeufers ist nur fuer den AKTIVEN eine Aussage —
          // ein Wartender steht bei seinem Startpunkt (z.B. "50 %", ohne einen Meter
          // gelaufen zu sein), ein Fertiger bei seinem Uebergabepunkt. Jetzt: der
          // laufende Rang fuer den Gelaufenen, der Anteil fuer den Aktiven, "wartet"
          // fuer den Rest — dieselbe Zahl wie in der Stand-Spalte der Wertungstabelle.
          // BUGFIX 27.09. (Opus-Review desselben Tages, "tot"-Kachel beim Stolpern): `down`
          // schaltete die Tot-Optik (":33386", `.kk.tot` -- grauer Hintergrund, Name
          // durchgestrichen, s. battle-mode.css) ueber `x.stolper>0` frei -- ein rein
          // VORUEBERGEHENDER Zustand (Huerdensturz/Klettersturz), den JEDE Bahn-Disziplin
          // kennt, waehrend der Laeufer weiter aktiv im Rennen steht. Damit sah jeder kurz
          // Stolpernde aus wie tot/ausgeschieden. `x.raus` (":30328f., exklusiv Takeshi's
          // Castle, s. nervenKosten-Zweig in stepSpurt) ist das tatsaechliche
          // "endgueltig-raus"-Feld -- fuer jede andere Bahn (kein Ausscheiden-Konzept) bleibt
          // `down` jetzt immer false, statt bei jedem Sturz faelschlich zu kippen.
          .map(x=>({n:x.n,down:!!x.raus,hp:1-x.pos,max:1,id:x.id,fertig:x.fertig,plan:x.plan,seite:x.seite,
            leiste:{wert:Math.max(0,x.reserve),max:Math.max(1,x.reserveMax),wort:"Puste",
                    leer:!!x.leer,art:"puste",
                    // CLIMBING: "EXE" STATT "ZONE" (Gegencheck climbing-opus-gegencheck-24-09.md
                    // Abschnitt 3.6: "'Zone' ist Boulder-Vokabular"). Rein kosmetisch -- liest
                    // nur x.pos gegen dieselben WAND_EXE_INDIZES, die bodenWand() zeichnet,
                    // schreibt nichts zurueck. Keine andere Bahn ist betroffen.
                    zusatz:BA().staffel
                      ? (staffelRang.raenge.has(x.id)?"Rang "+staffelRang.raenge.get(x.id)+"/"+staffelRang.von
                         :x.aktiv?Math.round(x.pos*100)+" %":"wartet")
                      : BA().climbing
                        ? (x.fertig!=null?"Top-out"
                           :Math.round(x.pos*100)+" % · Exe "
                             +WAND_EXE_INDIZES.filter(idx=>x.pos>=(BA().hindernisse||[])[idx]).length
                             +"/"+WAND_EXE_INDIZES.length)
                      // BUGFIX 27.09.: Ausgeschieden (`x.raus`) ist NICHT dasselbe wie Ziel
                      // erreicht -- beide haben `x.fertig!=null` (s. nervenKosten-Zweig,
                      // ":30328", setzt beides zusammen), aber nur ein echter Finisher hat
                      // die Ziellinie ueberquert. Ohne diese Unterscheidung meldete die
                      // Kachel eines Ausgeschiedenen "Ziel", als waere er angekommen.
                      : x.raus?"Raus":x.fertig!=null?"Ziel":Math.round(x.pos*100)+" %"},
            // FORTSCHRITTSBALKEN (Chris' Fund 22.09., woertlich am Climbing-Screenshot:
            // "bei den hindernissen bräuchte man einen fortschrittsbalken oder sowas um
            // zu sehen wer wei schnell voran schreitet"). Die Kachel zeigte die Strecke
            // bisher NUR als Zahl (`leiste.zusatz`, "26 %") -- die Puste-Leiste darunter
            // ist eine andere Groesse (Ausdauer, nicht Position) und laesst sich nicht
            // als Fortschritt lesen. `x.pos` ist bereits 0..1 entlang der Strecke/Wand
            // (dieselbe Zahl, die `zusatz` oben in Prozent umrechnet) -- reiner
            // Lesezugriff, keine neue Groesse. Gilt fuer alle fuenf Bahn-Disziplinen
            // gleich (generisch statt nur fuer Climbing), weil renderKader ohnehin nur
            // EINEN Bahn-Zweig fuehrt.
            // BUGFIX 27.09.: derselbe Ziel-vs-Raus-Fund wie bei `zusatz` direkt oben -- ein
            // Ausgeschiedener (`x.raus`) bekam hier `fortschritt:1`, also einen VOLLEN Balken,
            // obwohl er die Strecke nie zu Ende gelaufen ist. Fuer ihn zaehlt wie waehrend des
            // Rennens `x.pos` (0..1, die tatsaechlich erreichte Streckenstelle); nur ein
            // echter Finisher bekommt weiterhin den vollen Balken.
            fortschritt:(x.fertig!=null&&!x.raus)?1:Math.max(0,Math.min(1,x.pos))}))
        // GEWICHTHEBEN: der bisher GEZEIGTE Zweikampf statt des vorab feststehenden `summe`
        // (Broadcast-Audit Runde 2, Punkt 2, s. hebenSichtbareSumme()) -- fuer Zahl, Balken
        // UND Balken-Massstab, sonst verriete schon die Balkenlaenge relativ zum (fertigen)
        // Maximum das Ergebnis. Jede andere Buehne liest unveraendert `summe`.
        :istBuehne(disc)?(()=>{
          // WEG C PARALLEL (Stufe 3): Beitrag zum Silo-kg im Bild (Chris' Entscheidung Task #74),
          // davor die Station(en) — Massstab das bisher GEZEIGTE Maximum (kein Spoiler).
          if(BB().heben&&SANDSACK_PAR_SZENE){
            const sv=new Map(TEILNEHMER.map(y=>[y,sspSichtbar(y)]));
            const kmax=Math.max(1,...TEILNEHMER.map(y=>sv.get(y).beitrag));
            return TEILNEHMER.filter(x=>x.side===seite).map(x=>{ const v=sv.get(x);
              return {n:x.n,down:false,hp:v.beitrag,max:kmax,
                leiste:{wert:v.beitrag,max:kmax,wort:"Beitrag zum Silo-kg",
                  zusatz:"S"+v.stationen.map(s=>s+1).join("→")+" · "+Math.round(v.beitrag)+" kg"}}; });
          }
          const kw=BB().heben?hebenSichtbareSumme:(y=>y.summe);
          const kmax=Math.max(1,...TEILNEHMER.map(kw));
          return TEILNEHMER.filter(x=>x.side===seite).map(x=>({n:x.n,down:false,
            hp:kw(x),max:kmax,
            leiste:{wert:kw(x),max:kmax,wort:BB().heben?"Sinclair Zweikampf bisher":"Punkte",
                    zusatz:Math.round(kw(x)*10)/10+""}}));
        })()
        // HOCKEY-SHOOTOUT (29.11.): Kachel = Spielerwert der Buchung (hsWert), Zeile Tore/Schuesse bzw. Paraden.
        :(istFeldspiel(disc)&&HS&&disc==="hockey")?FSTEAM[seite].map(x=>{ const z=HS.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(hsWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,hsWert(x)),max:kmax,
            leiste:{wert:Math.max(0,hsWert(x)),max:kmax,wort:"Impact",zusatz:x.torwart?(z.saves||0)+" P · "+(z.gegentore||0)+" GT":(z.tore||0)+" T · "+(z.schuesse||0)+" S"}}; })
        // BASKETBALL-DREIER-SHOOTOUT (29.11.): Kachel = Spielerwert der Buchung (bdWert), Zeile Punkte/Treffer.
        :(istFeldspiel(disc)&&BD&&disc==="basketball")?FSTEAM[seite].map(x=>{ const z=BD.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(bdWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,bdWert(x)),max:kmax,
            leiste:{wert:Math.max(0,bdWert(x)),max:kmax,wort:"Impact",zusatz:(z.punkte||0)+" P · "+(z.treffer||0)+"/"+(z.wuerfe||0)}}; })
        // FOOTBALL-GOAL-LINE-STAND (30.11.): Kachel = Spielerwert der Buchung (gfWert), Zeile Touchdowns, Blocks.
        :(istFeldspiel(disc)&&GF&&disc==="football")?FSTEAM[seite].map(x=>{ const z=GF.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(gfWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,gfWert(x)),max:kmax,
            leiste:{wert:Math.max(0,gfWert(x)),max:kmax,wort:"Impact",zusatz:(z.tds||0)+" TD · "+(z.blockSiege||0)+"/"+(z.bloecke||0)+" Bl"}}; })
        :istFeldspiel(disc)?FSTEAM[seite].map(x=>({n:x.n,down:false,id:x.id,
          hp:(fsStand.spieler.get(x.id)||{punkte:0}).punkte,
          max:Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(y=>(fsStand.spieler.get(y.id)||{punkte:0}).punkte)),
          leiste:fsLeisteFuer(x,fsStand)}))
        :U.filter(x=>bfPodAktiv()?x.side%2===seite:x.side===seite))){
        const k=el("div","kk"+(u.down?" tot":""));
        if(istKampf(disc)&&bfPodAktiv())k.style.borderLeft="3px solid "+kampfSeitenFarbe(u.side);
        if(istBahn(disc)&&bahnPodAnzeigeAktiv()&&u.seite!=null)k.style.borderLeft="3px solid "+bahnSeitenFarbe(u.seite);
        // Portrait, Sprite, Name — die Lebens-/Punkteleiste bleibt darunter ueber die
        // volle Kachelbreite, damit sie ablesbar bleibt. Portrait links vom Sprite (Chris,
        // 20.09., s. Kommentar bei kaderPortraet oben): beide Bilder gleichzeitig sichtbar.
        // Reine Anzeige: kaderPortraet() liest/schreibt nichts am Simulationszustand,
        // genau wie kaderFigur() daneben.
        const kopf=el("div","kkkopf");
        kopf.appendChild(kaderMarke(kaderPortraet(u.n)));
        // Ohne eigene PixelLab-Figur (s. ohneEigeneFigur()) waere die Figur daneben nur der
        // gleiche Platzhalter wie bei jedem anderen solchen Spieler -- dann steht das Portraet allein.
        if(!ohneEigeneFigur(u.n))kopf.appendChild(kaderMarke(kaderFigur(u.n)));
        kopf.appendChild(el("b",null,u.n));
        // Was die Leiste frueher trug, steht jetzt als Zahl neben dem Namen — der
        // Streckenanteil auf der Bahn, der Punktestand im Feldspiel/auf der Buehne. Eine
        // Zahl ist ohnehin lesbarer als ein Balken mit drei Stufen (im Eishockey war der
        // Nenner im Median 3, s. Konzeptdokument 4.2).
        if(u.leiste&&u.leiste.zusatz!=null)kopf.appendChild(el("i","kkzahl",u.leiste.zusatz));
        k.appendChild(kopf);
        const anteil=u.leiste?u.leiste.wert/Math.max(1e-6,u.leiste.max):u.hp/u.max;
        const bar=el("div","kbar"+(u.leiste&&u.leiste.art==="puste"?" puste":""));
        const f=el("s"); f.style.width=Math.max(0,Math.min(100,anteil*100))+"%";
        if(u.leiste&&u.leiste.art==="puste")f.className=u.leiste.leer?"leer":(anteil<0.2?"knapp":"");
        // BESCHRIFTUNG (Chris, 16.12.: "hier muss noch klar sein was die beiden Balken sind"): Etikett am Balkenende (CSS
        // `data-etikett`), Hover nennt Wert und Bedeutung. Reine Anzeige.
        if(u.leiste&&u.leiste.art==="puste"){
          bar.setAttribute("data-etikett","Puste");
          bar.title="Puste (Ausdauer): "+Math.round(anteil*100)+" %"+(u.leiste.leer?" · leer":"");
        }
        bar.appendChild(f); k.appendChild(bar);
        // FORTSCHRITTSBALKEN, zweite Leiste, nur auf der Bahn (Chris' Fund 22.09., s.
        // Kommentar an der Feldbelegung oben): eigene Zeile statt die Puste-Leiste zu
        // ueberschreiben, damit beide Groessen -- Ausdauer UND Streckenanteil --
        // gleichzeitig sichtbar bleiben. Reine Anzeige: liest nur `u.fortschritt`
        // (oben aus `x.pos` abgeleitet), schreibt nichts zurueck.
        if(u.fortschritt!=null){
          const fbar=el("div","kbar fortschritt");
          const ff=el("s"); ff.style.width=Math.max(0,Math.min(100,u.fortschritt*100))+"%";
          fbar.appendChild(ff);
          fbar.title="Strecke: "+Math.round(u.fortschritt*100)+" % des Weges geschafft";
          fbar.setAttribute("data-etikett","Strecke");
          k.appendChild(fbar);
        }
        // K4 -- SPECTATOR-KARTEN JE KAEMPFER (Broadcast-Optik-Recherche 27.09., Abschnitt
        // 3/K4; Chris' Voreinstellung zu Frage 2: Umbau der Kaderkacheln statt eigener
        // Randspalten auf der Leinwand, die bei sechs gegen sechs zu eng wuerden).
        // Overwatch-League-Muster: Mana-/Ausdauerbalken (bisher nur 2px unter der Figur auf
        // der Leinwand, kaum lesbar), die "seltene Faehigkeit" mit Abklingring (Ult-Ladung),
        // K/T/B klein, Status (Respawn-Uhr TDM / "Raus" sonst statt des generischen "tot").
        // AUSDRUECKLICH NICHT gezeigt: Beitrag/beitragVon() als Balken oder Rang -- die
        // Spalte "Leist" in der Wertungstabelle bleibt die einzige Stelle, an der der
        // Beitrag gegen die Eignung steht (Leitplanke 0.1 Punkt 1/2, K4-Abschnitt
        // woertlich: "Eine Karte, die 'Beitrag 1340' gross zeigt, wuerde dem rollenblinden
        // Massstab eine Buehne geben"). Reine Anzeige -- liest nur u.mp/u.sp/u.cds/u.st/
        // u.downBis, schreibt nichts zurueck.
        if(istKampf(disc)){
          if(u.mpMax>0){
            const mbar=el("div","kbar ressource mana");
            const mf=el("s"); mf.style.width=Math.max(0,Math.min(100,u.mp/u.mpMax*100))+"%";
            mbar.appendChild(mf); mbar.title="Mana "+Math.round(u.mp)+"/"+Math.round(u.mpMax);
            k.appendChild(mbar);
          }
          if(u.spMax>0){
            const sbar=el("div","kbar ressource ausdauer");
            const sf=el("s"); sf.style.width=Math.max(0,Math.min(100,u.sp/u.spMax*100))+"%";
            sbar.appendChild(sf); sbar.title="Ausdauer "+Math.round(u.sp)+"/"+Math.round(u.spMax);
            k.appendChild(sbar);
          }
          const zeile2=el("div","kkzeile2");
          const seltenId=kampfSeltenSkillId(u);
          if(seltenId){
            const sk=SKILLS[seltenId], rest=u.cds[seltenId]||0;
            const bereitAnteil=Math.max(0,Math.min(1,1-rest/sk.cd));
            const ring=el("div","kfaehig"+(rest<=0?" bereit":""));
            ring.style.setProperty("--anteil",Math.round(bereitAnteil*100)+"%");
            ring.title=(sk.name||seltenId)+(rest>0?" — bereit in "+rest.toFixed(1)+" s":" — bereit");
            zeile2.appendChild(ring);
          }
          const ktb=el("div","kktb");
          ktb.title="Ausschaltungen / Tode / Beihilfe";
          ktb.appendChild(el("span",null,"K "+Math.round(u.st.ko||0)));
          ktb.appendChild(el("span",null,"T "+Math.round(u.st.tode||0)));
          ktb.appendChild(el("span",null,"B "+Math.round(u.st.beihilfe||0)));
          zeile2.appendChild(ktb);
          k.appendChild(zeile2);
          // STATUS: TDM respawnt (die generische ".kk.tot"-Optik allein liest das wie ein
          // endgueltiges Ausscheiden) -- Mini-DM/Battlefield bleiben bei "Raus", denn dort
          // IST eine Ausschaltung endgueltig.
          if(u.down){
            const status=el("div","kkstatus");
            status.textContent=(disc==="tdm"&&u.downBis!=null)
              ? "Respawn "+Math.max(0,Math.round((u.downBis-t)*zeitFaktor()))+" s"
              : "Raus";
            k.appendChild(status);
          }
        }
        // EHRLICHER TOOLTIP: "Leben" nur noch dort, wo es Leben gibt (Kampf). Sonst der
        // Name der Groesse, die der Balken wirklich zeigt.
        k.title=u.n+(u.down?" — ausgeschieden"
          :u.leiste&&u.leiste.art==="puste"
            ? " — "+Math.round(anteil*100)+" % "+u.leiste.wort+(u.leiste.leer?" (eingebrochen)":"")
          :u.leiste
            ? " — "+(Math.round(u.leiste.wert*10)/10)+" "+u.leiste.wort
            : " — "+Math.round(u.hp)+" von "+u.max+" Leben");
        // FOKUS-DOPPELN: die Kaderleiste ist die zweite (und die verlaesslichere)
        // Auswahlflaeche neben dem Klick aufs Feld — die Kacheln stehen still, waehrend
        // die Figuren auf der Leinwand laufen. Nur die GEGNER-Seite ist waehlbar: die
        // eigene Hilfsverteidigung kann per Definition nur einen Gegner doppeln.
        // Der Klick selbst haengt delegiert am Container (s. verdrahteFokusAuswahl) —
        // renderKader baut die Kacheln jeden Frame neu, einzelne Listener waeren sonst
        // sechzig Mal je Sekunde neu zu setzen.
        if(fokusAuswahlMoeglich()&&seite===1&&u.id!=null){
          k.dataset.fokusid=String(u.id);
          k.classList.add("waehlbar");
          // effektiverFokus(0) statt des rohen fsLive.fokusZiel (06.09.-Anschluss): die
          // Kachel muss auch dann markiert sein, wenn niemand geklickt hat, aber die
          // automatische Vorgabe gerade diesen Spieler doppelt (s. berechneFokusAuto).
          const gewaehlt=effektiverFokus(0)===u.id;
          if(gewaehlt)k.classList.add("fokus");
          k.title=u.n+(gewaehlt?(fsLive.fokusManuell?" — wird gedoppelt (klicken hebt den Fokus auf)"
                                 :" — wird automatisch gedoppelt (stärkster Gegenspieler; anklicken übernimmt manuell)")
                               :" — anklicken: Hilfsverteidigung doppelt ihn bevorzugt");
        }
        // RENNPLAN-ANSAGE: dieselbe Rolle wie die Kaderleiste beim Fokus-Doppeln, nur
        // spiegelverkehrt — hier ist die EIGENE Seite waehlbar, denn einem gegnerischen
        // Laeufer sagt man nichts an. Wer im Ziel oder ausgeschieden ist, faellt raus.
        // Eigene Klasse .rennplan-ansage statt .ansage: der Kampf (Zielansage) vergibt
        // .ansage schon fuer seine eigene Markierung, und beide Zustaende teilen sich
        // dieselbe .kk-Basis ueber alle Disziplinen hinweg.
        if(rennplanMoeglich()&&seite===0&&u.id!=null&&u.fertig==null){
          k.dataset.planid=String(u.id);
          k.classList.add("waehlbar");
          const gewaehlt=bahnWahl===u.id;
          if(gewaehlt)k.classList.add("rennplan-ansage");
          const plan=((BA().plaene||{})[u.plan]||{}).label||"—";
          k.title=u.n+" — Rennplan "+plan+(gewaehlt?" (klicken schließt die Ansage)"
                                                   :" · anklicken, um ihn zu wechseln");
        }
        // ZIELANSAGE, dieselbe Rolle fuer die Kampf-Disziplinen: die Kacheln stehen still,
        // waehrend die Figuren laufen. `u` ist hier die Einheit selbst (der Kampf-Zweig
        // oben reicht U durch, nicht eine Kopie), `u.id` also die echte Einheiten-Id.
        // Getrenntes data-Attribut und getrennte Klassen, damit sich die beiden Mechaniken
        // niemals gegenseitig auslesen koennen.
        else if(ansageMoeglich()&&seite===1&&u.id!=null&&!u.down){
          k.dataset.ansageid=String(u.id);
          k.classList.add("waehlbar");
          const gewaehlt=KFOKUS===u.id;
          if(gewaehlt)k.classList.add("ansage");
          else if(KFOKUS_CD>0)k.classList.add("gesperrt");
          k.title=u.n+(gewaehlt?" — angesagt (klicken hebt die Ansage auf)"
                      :KFOKUS_CD>0?" — Ansage gesperrt, noch "+Math.ceil(KFOKUS_CD)+" s"
                      :" — anklicken: die Eigenen nehmen ihn bevorzugt aufs Korn");
        }
        neuBox.appendChild(k);
      }
      domAbgleichen(box,neuBox);
    }
    const m=document.getElementById("kmitte");
    if(m)m.textContent=istBahn(disc)
      // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, 30.09.): `.join(" : ")` rief
      // bei Takeshi (Burgpunkte, Dezimalwerte) den rohen JS-Zahlenstring mit Punkt auf
      // ("40.1 : 22.7") statt des Komma-Formats, das `bahnTeamstand().fmt` dafuer schon hat.
      ? (bahnPodAnzeigeAktiv()
        // POD: der Vier-Team-Stand nach Platz statt "Heim : Gast".
        ? bahnPodLiveStand().reihe.map(t=>t.platz+". "+t.anzeige).join(" · ")
        : (()=>{const st=bahnTeamstand(); return st.seiten.map(v=>st.fmt?st.fmt(v):v).join(" : ");})())
      : (istBuehne(disc)&&BB().duell)
      // FECHTEN LIEST `gefechtSieg`, NICHT `vorteil>0` (F1, 26.09., s. updateHudBuehne()-
      // Kommentar): derselbe Fix, dieselbe Kopfzeile wie updateHudBuehne(), hier fuer die
      // Kader-Mittelzeile. Speed-Schach/Tennis bleiben bei `vorteil>0`.
      // EIN STAND, EINE FUNKTION (Review-Fund PR #1083, 30.09.): stand hier bisher fest bei
      // den abgeschlossenen Brettsiegen, waehrend #score/der Bug (updateHudBuehne(), Punkt 18)
      // waehrend des laufenden Matches schon die Vorteils-Summe zeigte -- zwei verschiedene
      // Zahlen auf einem Bildschirm ("-63 : 63" im Bug gegen "0 : 0" in der Kaderleiste,
      // Review-Fund). buehneDuellStandText() ist jetzt die einzige Quelle fuer beide Stellen.
      ? buehneDuellStandText()
      // F1-BROADCAST-AUDIT RUNDE 2 (30.09.), PUNKT 3 -- EIN STAND, EINDEUTIG BESCHRIFTET:
      // dieser Zweig (Heben/Gauntlet/Wettessen/generische Auftritt-Buehne) zeigte bisher
      // ausnahmslos die Summe aus `x.summe` -- bei Heben/Breaking eine ANDERE Groesse als
      // der Bug/die Scoreline direkt darueber (#score, updateHudBuehne()): Heben zaehlt dort
      // GEWONNENE DUELLE, Breaking (Gauntlet) VERBLIEBENE Kaempfer, waehrend hier Kilogramm
      // bzw. Folter-/Auftrittspunkte standen -- zwei unbeschriftete "a:b" verschiedener
      // Bedeutung nebeneinander. Wettessen zeigte zusaetzlich noch die ROHE, nicht auf den
      // Minutenendstand geglaettete Summe und lief der Scoreline damit voraus (Befund
      // "Kaderleiste laeuft der Scoreline voraus"). Gewichtheben/Breaking bekommen deshalb ein
      // kurzes Praefix (gleiche Konvention wie "KP 12:8" im Battlefield-Bug, s.
      // aktualisiereBbug()); Wettessen liest `wettessenAnzeigeSumme()` -- dieselbe geglaettete
      // Funktion, die #score/den Bug schon fuettert (updateHudBuehne()) -- statt der rohen
      // Summe, also dieselbe Zahl an beiden Stellen statt eines dritten Labels. Reine
      // Ableitung aus bereits vorhandenem Zustand, kein rr(), kein neuer Simulationswert.
      // WERTUNGSMODUS (28.11.): abweichender Modus -> derselbe Stand wie #score und Banner.
      : (istBuehne(disc)&&!(BB().heben&&SANDSACK_PAR_SZENE)&&wmAnders(buehneDisc))
      ? wmBuehneStand().text
      : istBuehne(disc)
      ? (BB().wettessen
        // UEBERSICHTS-PAKET 03.11. (PR 1): dieselbe Einheit des Tages wie #score (updateHudBuehne()).
        ? (wettessenWuerstchenText(wettessenWuerstchen(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+wettessenAnzeigeSumme(x),0)))+" : "+
           wettessenWuerstchenText(wettessenWuerstchen(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+wettessenAnzeigeSumme(x),0))))
        // PUNKT 2 (derselbe Audit): nicht `x.summe` (der fertige Zweikampf, steht ab dem
        // Einlauf fest), sondern der bis zur letzten gezeigten Lampe aufgebaute Wert, s.
        // hebenSichtbareSumme(). Startet bei "KG 0 : 0" und waechst Versuch fuer Versuch.
        // WEG C PARALLEL (Stufe 3): Silo-kg im Bild (sspStand(), Chris' Entscheidung Task #74),
        // Praefix "kg".
        : (BB().heben&&SANDSACK_PAR_SZENE)
        ? (()=>{ const st=ghSchichtStand(done?Infinity:Math.max(0,sspTau(SANDSACK_PAR_SZENE))); return (st.modus==="solo"?"Duelle ":"kg ")+st.text; })()
        : BB().heben
        ? ("Sinclair "+Math.round(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+hebenSichtbareSumme(x),0))+" : "+
           Math.round(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+hebenSichtbareSumme(x),0)))
        // S2 (Breaking-Broadcast-Paket, 07.10., Plan Abschnitt 3/4): hier stand bisher das
        // PKT-Praefix vor der Summe der Folterpunkte (`x.summe`) -- eine ANDERE Groesse als die
        // Scoreline direkt darueber (#score zeigt die Verbliebenen, s. updateHudBuehne()). Das
        // Praefix hat die Zahlen beschriftet, aber nicht aufgeloest: zu jedem Zeitpunkt standen
        // zwei "a : b" verschiedener Bedeutung im selben Bild, in 1,1 % der Sendezeit sogar
        // gegenlaeufig (Plan Abschnitt 3.2). `buehneStand()` ist dieselbe Quelle, die
        // renderEndstandBuehne() fuer den Gauntlet-Zweig schon liest -- Kaderleiste kann jetzt
        // nie mehr von der Scoreline abweichen. Die Pkt-Spalte je Kaempfer bleibt unveraendert
        // in der Wertungstabelle und auf jeder Kaderkarte sichtbar; die Teamsumme hat fuer den
        // Sieg ohnehin nie etwas entschieden (s. `spieleBuehneGauntlet()`).
        : BB().gauntlet
        ? buehneStand().text
        // SHOWCASE DOPPELBUEHNE (S2): die Publikum-Gunst statt der Summe der Acts.
        : BB().showcase&&showcaseDoppelAktiv()
        ? (showcaseSeitenSumme(0)+" : "+showcaseSeitenSumme(1))
        : (Math.round(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+x.summe,0))+" : "+
           Math.round(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+x.summe,0))))
      : istFeldspiel(disc)
      // Football-Fix (Punkt 1, s. updateHudFeldspiel()-Kommentar): dieselbe Quelle wie die
      // Scoreline -- `fsPunkte` statt des um die Extra-Punkte hinterherhinkenden
      // `fsStand.team` (= fsBisher().team).
      ? (HS&&disc==="hockey"?hsSeiten().map(hsZahl).join(" : "):(BD&&disc==="basketball"?bdSeiten().map(hsZahl).join(" : "):(GF&&disc==="football"?gfSeiten().map(hsZahl).join(" : "):(fsPunkte[0]+" : "+fsPunkte[1]))))
      // S2 (TDM-Broadcast-Paket, 07.10., Plan Abschnitt 3/4): hier stand bisher "Lebende
      // nL:nR" -- dieselbe Reihenfolge wie die "Ueberzahl"-Zeile im Bug, aber eine ANDERE
      // Groesse als die Scoreline direkt darueber (#score zeigt Ausschaltungen). Unter Respawn
      // widersprachen sich beide Zahlen in 6,7 % der Sendezeit in der Richtung (gemessen,
      // Plan Abschnitt 3.2). kampfStandText() ist jetzt dieselbe Quelle wie #score -- genau
      // das Prinzip, das buehneDuellStandText() zwei Zweige weiter oben schon zeigt.
      : kampfStandText();
    // EINE Zeile unter der Kaderleiste, zwei Mechaniken: Fokus-Doppeln im Basketball,
    // Zielansage im Kampf. Sie schliessen sich gegenseitig aus (eine Disziplin ist immer
    // nur das eine), deshalb schreibt hier immer genau eine der beiden Fassungen — und die
    // andere raeumt vorher ihre eigenen Bedienelemente weg. Ohne das bliebe nach einem
    // Wechsel von TDM zu Basketball der Knopf "Ansage aufheben" stehen: renderFokusZeile
    // kennt ihn nicht und wuerde ihn nie ausblenden.
    if(istKampf(disc))renderAnsageZeile();
    else { ansageZeileVerstecken(); renderFokusZeile(); }
    // Die Rennplan-Zeile ist eine EIGENE Zeile (#rennplanzeile), keine dritte Fassung der
    // obigen — sie teilt sich kein DOM-Element mit Fokuszeile/Ansagezeile und braucht daher
    // keine Absprache mit ihnen. renderRennplanZeile() blendet sich selbst aus, wenn die
    // Disziplin keine Bahn ist (s. rennplanMoeglich), ein unbedingter Aufruf ist also sicher.
    renderRennplanZeile();
  }

  // Ohne Spalte "FÜ": Fuehrung ist keine Leistungsgroesse mehr (siehe beitragVon).
  const ESPALTEN=[["K","ko"],["T","tode"],["B","beihilfe"],["CC","cc"],["H","heal"],["S","schild"],
                  ["SCH","dmg"],["ERL","tank"],["FF","ff"]];
  // Welche Spalten sich nach Gegner aufschluesseln lassen.
  // GEMELDET (Chris): „heal fehlt noch komplett dass man sieht wen man geheilt hat" — die
  // Spalte H zeigte nur die Summe, ohne die Adresse. Derselbe Mechanismus wie bei
  // dmg/cc/ko, nur mit dem eigenen Team als Ziel statt der gegnerischen Seite.
  const GEGENFELD={ko:"ko",cc:"cc",dmg:"dmg",tank:"erl",heal:"heil"};
  // HOEHEPUNKTE-RUECKBLICK: Text-Liste aller big-Ereignisse dieses Spiels (HIGHLIGHTS[],
  // gefuellt in feed()), gerendert wie eine kurze, fertige Ticker-Kopie im Endstand-Overlay
  // -- ausdruecklich KEIN Bild-Replay (Abschnitt 4.3 derselben Recherche haelt das fuer
  // unverhaeltnismaessig teuer gegenueber dem Informationsgewinn). Aufgerufen von allen
  // VIER Endstand-Renderern (Kampf/Bahn/Buehne/Feldspiel, s.u.) -- Buehne und Feldspiel
  // hatten diese Box zum Zeitpunkt des K5-Kommentars unten noch nicht, seit den jeweiligen
  // Endstand-Nachtraegen (27.09./30.09.) aber schon.
  //
  // SZENE DES SPIELS FUER BUEHNE/BAHN/FELDSPIEL (Broadcast-Audit Runde 2, Punkt 11,
  // 30.09.): dieselbe Idee wie waehleSzeneDesSpiels() oben, aber OHNE die vier Kampf-
  // eigenen `kind`-Etiketten -- die anderen drei Chassis taggen ihre feed()-Aufrufe nicht
  // danach, und eine eigene, elfte Momentart-Klassifikation je der zwoelf sehr
  // verschiedenen Bahn-/Buehnen-/Feldspiel-Disziplinen waere kein Anzeige-Fund mehr,
  // sondern eine neue Erkennungslogik. Stattdessen liest diese Funktion NUR, was ohnehin
  // in HIGHLIGHTS[] steht: der letzte kuratierte big-Moment VOR der abschliessenden Sieg-/
  // Endstand-Zeile (die jeder Chassis-`finish()`/`renderEndstandBahn()`-Zweig als
  // allerletztes, immer ungedrosseltes `feed(...,true)` anhaengt, s. dort) -- nach der
  // Banner-Dosierung (Broadcast-Audit Prio 1 #7, 30.09., PR #1081) ist das fast immer ein
  // echter Wendepunkt (Brett/Bahn entschieden, Stufenwechsel, Fuehrungswechsel,
  // Zieleinlauf), weil die Dosierung genau solche Ereignisse absichtlich selten und damit
  // bedeutsam macht. Kein neues Tracking, kein rr()-Aufruf -- reiner Leser von HIGHLIGHTS.
  function waehleSzeneDesSpielsGenerisch(){
    // Mauersturm (65-07): lieber der letzte Absturz oder die letzte Ankunft als ein Fuehrungswechsel.
    for(let i=HIGHLIGHTS.length-1;i>=0;i--)if(HIGHLIGHTS[i].kind==="mauersturm-moment")return HIGHLIGHTS[i];
    for(let i=HIGHLIGHTS.length-1;i>=0;i--){
      const h=HIGHLIGHTS[i];
      // die generische Sieg-/Endstand-Zeile jedes Chassis enthaelt immer "gewinnt " oder
      // "Unentschieden " (s. die feed(0,...)-Aufrufe in finish()/renderEndstandBahn()) --
      // das ist der Banner-Text selbst, keine "Szene", darum ausgeklammert.
      if(/gewinnt |Unentschieden /.test(h.txt))continue;
      return h;
    }
    return null;
  }
  // SZENE DES SPIELS (K5 Stufe 1, Broadcast-Optik-Recherche 27.09., Abschnitt 3): EIN
  // Moment aus den vier gemessenen Momentarten, ausgewaehlt nach waehleSzeneDesSpiels()
  // oben -- Overwatchs "Play of the Game"-Prinzip: "nicht an Sieg oder Gesamtwert
  // gebunden" (Leitplanke 0.1 Punkt 1 und Abschnitt 3/K5 der Recherche woertlich), also
  // auch fuer die Verlierer-Seite moeglich, wenn ihr Ereignis oben in der Prioritaet steht.
  // Fuer Kampf zuerst die vier `kind`-Momentarten, sonst (kein Treffer, oder Bahn/Buehne/
  // Feldspiel, deren Ereignisse nie ein `kind` tragen) die generische Auswahl oben.
  //
  // AKTEUR-FORMULIERUNG (Punkt 11, 30.09.): der reine feed()-Text beschreibt bei den vier
  // Kampf-Momentarten bislang nur das OPFER ("Rhyx'Tal fällt — zurück in 9 s"), nie den
  // TAETER -- die Szene-Box nannte also "Mehrfachausschaltung" ueber einer Zeile, die den
  // GETROFFENEN nennt, nicht den, der getroffen hat (Audit Bild 02). `szene.akteur`
  // (schalteAus() uebergibt jetzt von.n, s. dort) wird deshalb, wenn vorhanden, VOR den
  // eigentlichen Text gestellt -- der Ticker/die Hoehepunkte-Liste selbst bleiben
  // unveraendert, nur diese eine hervorgehobene Zeile liest sich jetzt aus Sicht des
  // Handelnden.
  function renderSzeneDesSpiels(){
    const box=document.getElementById("eszene");
    if(!box)return;
    const szene=waehleSzeneDesSpiels()||waehleSzeneDesSpielsGenerisch();
    if(!szene){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    box.appendChild(el("h5",null,"Szene des Spiels"));
    const zeile=el("div","ehzeile "+(szene.side===0?"h":"a"));
    // C3 (01.10.): Etikett aus HIGHLIGHT_TITEL statt KAMPF_KIND_LABEL -- dieselben vier
    // Kampf-Momentarten wie bisher, jetzt aber auch fuer Bahn/Buehne/Feldspiel, deren
    // generisch gewaehlte Szene seit C3 ebenfalls ein `kind` traegt.
    const titel=highlightTitel(szene.kind);
    if(titel)zeile.appendChild(el("span","eht ehkick",titel));
    const satz=satzOhneTitel(szene.txt,titel);
    zeile.appendChild(el("span",null,szene.akteur?szene.akteur+" — "+satz:satz));
    box.appendChild(zeile);
  }

  // SIEGER-FAERBUNG AM ESIEGER-KAESTCHEN (Broadcast-Optik-Nachaudit 28.09., Befund 1/4:
  // die Endstand-Sieger-Zeile trug bisher keine Teamfarbe). Reiner Styling-Hook --
  // setzt nur eine CSS-Klasse auf den in jedem Aufrufer (renderEndstand/-Bahn/-Buehne)
  // schon fertig berechneten Sieger (0=Heim/1=Gast/null=kein eindeutiger Sieger),
  // berechnet selbst nichts. .esieger.sieg-h/.sieg-a lassen das Kaestchen in
  // battle-mode.css in Heim-/Gastfarbe aufleuchten; keine Klasse bleibt die alte
  // neutrale --warn-Faerbung (Unentschieden/noch keine Wertung).
  function setzeEsiegerKlasse(sieger){
    letzterAngezeigterSieger=(sieger===0||sieger===1)?sieger:null; // fuer meldeSpielEnde()
    const e=document.getElementById("esieger");
    if(!e)return;
    e.className="esieger"+(sieger===0?" sieg-h":sieger===1?" sieg-a":"");
  }

  // SIEGER-BANNER, EINHEITLICH UEBER ALLE CHASSIS (Broadcast-Audit Runde 2, Punkt 17,
  // 30.09.): vorher formulierte jedes der vier renderEndstand*()-Overlays den Banner-Text
  // selbst und uneinheitlich -- TDM/Battlefield/Mini-DM ganz ohne Stand ("Rhyx'Tal-Clan
  // gewinnt", Audit Bild 02), die Bahn mit zwei redundanten Klammerwerten ("0 : 1 NACH
  // ZEITSUMME (7:02,2 MIN GEGEN 5:21,4 MIN)", Bild 07/Abschnitt 3.1). EIN gemeinsamer
  // Bauplan fuer alle: TEAM + "SIEGER" + der Stand in der disziplineigenen Einheit + GENAU
  // EIN sprechender Zusatz -- reine Textzusammensetzung aus Werten, die jeder Aufrufer
  // ohnehin schon berechnet (sieger/standText/zusatz), keine neue Wertung, kein neuer
  // Vergleich.
  // Der Stand steht als Heim : Gast da; gewinnt der Gast, nennt der Banner seine Zahl zuerst.
  function siegerStandText(sieger,standText){
    return sieger===1?String(standText).replace(/^([\d.,½]+) : ([\d.,½]+)/,"$2 : $1"):standText;
  }
  function siegerBannerText(sieger,standText,zusatz){
    standText=siegerStandText(sieger,standText);
    const kopf=sieger===null?"UNENTSCHIEDEN":VEREIN[sieger].name.toUpperCase()+" SIEGER";
    return kopf+" — "+standText+(zusatz?" · "+zusatz:"");
  }

  // MVP-KENNZAHL JE WERTUNGSTABELLE (Punkt 28, Audit Runde 2): dieselbe Spaltenliste, die
  // die laufende Wertungstabelle (renderWertungTabelle(), s. dort "top:true") und die
  // Endstand-Boxscores ohnehin schon zeigen -- kein neuer Wert, nur eine Auswahl, WELCHE
  // Spalte "die wichtigste" ist. Bevorzugt eine echte Kompositspalte ("imp"/"zwei"/"pkt",
  // je nachdem was die Tabelle fuehrt -- exakt der Wert, den MOTOREN[disc].wert()/
  // impactVon() fuer die Rangtreue-Messung benutzt), sonst die erste hervorgehobene
  // (top:true) Spalte, sonst die erste ueberhaupt. Reiner Leser von w.spalten/w.zeilen(),
  // kein rr()-Aufruf, keine zweite Formel.
  function mvpSpalteId(w){
    const ids=w.spalten.map(s=>s.id);
    for(const kandidat of ["imp","zwei","pkt"])if(ids.includes(kandidat))return kandidat;
    const top=w.spalten.find(s=>s.top);
    return top?top.id:ids[0];
  }
  function ermittleMvp(w,zeilen){
    if(!zeilen.length)return null;
    const spalte=w.spalten.find(s=>s.id===mvpSpalteId(w));
    if(!spalte)return null;
    let bester=null,besterWert=-Infinity;
    for(const z of zeilen){
      const v=+spalte.wert(z)||0;
      if(v>besterWert){besterWert=v;bester=z;}
    }
    return bester;
  }
  // SPIELER-DES-SPIELS-STERN (Punkt 28): ein Badge vor dem Namen, dieselbe Markierung in
  // allen vier Endstand-Tabellen (s. renderEndstand/-Bahn/-Buehne/-Feldspiel unten).
  function mvpStern(titel){
    const s=el("span","mvpstern","★");
    s.title=titel||"Spieler des Spiels";
    return s;
  }

  // HOEHEPUNKTE KURATIEREN (Broadcast-Audit Runde 2, Punkt 11, 30.09.): HIGHLIGHTS[]
  // waechst chronologisch und ungefiltert -- Eiskunstlauf listet zehnmal Grams Fehler,
  // Wettessen zehnmal "schlingt durch", Gewichtheben Routine-Versuche ("3. Versuch ...
  // gültig"), Climbing/Spurt/Takeshi beginnen mit der bedeutungslosen Zeile "0:00
  // übernimmt die Führung" (Audit-Abschnitt 3.4, Bild 16). Weil die Liste chronologisch
  // ist, fuellen im Eiskunstlauf schon die ersten zwei Paare (Zeitstempel 0:00-0:09) den
  // sichtbaren Teil -- der spaetere, entscheidende Teil bleibt unsichtbar (Overlay hat laut
  // DOM-Sonde 14-205px verborgenen Scroll-Ueberhang, ohne jeden Hinweis darauf).
  //
  // DREI SCHRITTE, ALLE REINE FILTERUNG UEBER VORHANDENE HIGHLIGHTS[]-EINTRAEGE, KEIN
  // NEUER SIM-ZUSTAND:
  // 1) "0:00 uebernimmt die Fuehrung" ist die Startaufstellung, keine echte Fuehrung --
  //    raus, in jedem Chassis. `h.t` ist `anzeigeT` (rennT*zeitFaktor(), ein Float) --
  //    "0:00" ist nur die AUF DIE SEKUNDE GERUNDETE Anzeige (Math.floor beim Rendern), der
  //    gespeicherte Wert liegt praktisch nie exakt bei 0. Re-Review-Fund (30.09., live auf
  //    Spurt/Climbing reproduziert): eine strikte `h.t===0`-Pruefung traf deshalb NIE, die
  //    Zeile blieb ungefiltert stehen. `h.t<1` faengt jeden Wert, der als "0:00" angezeigt
  //    wird, ohne ein spaeteres, echtes Ereignis in der ersten Sekunde zu verlieren --
  //    "uebernimmt die Fuehrung" aus der Startaufstellung ist ohnehin nur bei t=0 moeglich.
  // 2) Wortgleiche Routine-Ereignisse (derselbe Text bis auf Zahlen) hoechstens zweimal
  //    zeigen -- der Rest ist Wiederholung, kein neuer Hoehepunkt. Eine Signatur ohne
  //    Ziffern faengt genau die drei Audit-Beispiele: "Gram — stolpert" x10, "Krolach —
  //    schlingt durch (107 Punkte, Durchgang 4/10)" x4, "3. Versuch ... gültig" wird bei
  //    unterschiedlicher Versuchsnummer NICHT zusammengefasst (die Zahl "3." ist Teil der
  //    Signatur-Ziffern, aber der Rest des Satzes bleibt gleich) -- bewusst grosszuegig:
  //    lieber zwei Belege zu viel als ein echter Wendepunkt zu wenig. BEHALTEN WERDEN DIE
  //    LETZTEN ZWEI Vorkommen je Signatur, nicht die ersten (Re-Review-Fund 30.09., live auf
  //    Wettessen reproduziert: ein chronologisches `n<=2` beim Vorwaertszaehlen behielt die
  //    FRUEHESTEN zwei Durchgaenge und warf die beiden Schlussrunden-Ereignisse weg --
  //    genau umgekehrt zum Ziel "die spaeteren, entscheidenden Momente zeigen"). Deshalb
  //    rueckwaerts durch die chronologische Liste zaehlen und die am Ende getroffene Auswahl
  //    wieder in Original-Reihenfolge filtern.
  // 3) Deckel bei acht Chips (Punkt 11 nennt "6-8"): die SPAETESTEN Ereignisse gewinnen,
  //    nicht die fruehesten -- genau umgekehrt zur alten chronologischen Liste, die von den
  //    ersten Sekunden zugestopft wurde, waehrend der Spielausgang unten haengen blieb. Wo
  //    das immer noch kuerzt, zeigt ein SICHTBARER Hinweis "+N weitere", statt still
  //    abzuschneiden (Auftrag: "statt stillschweigend abzuschneiden") -- der Zaehler dahinter
  //    zaehlt JEDEN wirklich verworfenen Eintrag (Dedup-Schritt 2 UND Deckel-Schritt 3
  //    zusammen), nicht nur den Deckel allein (derselbe Re-Review-Fund: sonst verschwinden
  //    per Dedup verworfene Ereignisse spurlos, ohne dass der Hinweis sie mitzaehlt).
  function kuratiereHighlights(liste){
    let gefiltert=liste.filter(h=>!(h.t<1&&/übernimmt die Führung/.test(h.txt)));
    const zaehlerJeSignatur=new Map();
    const behalten=new Array(gefiltert.length).fill(false);
    for(let i=gefiltert.length-1;i>=0;i--){
      const sig=gefiltert[i].txt.replace(/\d+([.,]\d+)?/g,"#");
      const n=(zaehlerJeSignatur.get(sig)||0)+1;
      zaehlerJeSignatur.set(sig,n);
      if(n<=2)behalten[i]=true;
    }
    const dedupVerworfen=behalten.filter(b=>!b).length;
    gefiltert=gefiltert.filter((h,i)=>behalten[i]);
    const MAX_CHIPS=8;
    const abgeschnitten=gefiltert.length>MAX_CHIPS;
    const sichtbar=abgeschnitten?gefiltert.slice(-MAX_CHIPS):gefiltert;
    return {sichtbar,verborgen:dedupVerworfen+(gefiltert.length-sichtbar.length)};
  }
  function renderHighlights(){
    const box=document.getElementById("ehighlights");
    if(!box)return;
    const {sichtbar,verborgen}=kuratiereHighlights(HIGHLIGHTS);
    if(!sichtbar.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false;
    box.textContent="";
    box.appendChild(el("h5",null,"Höhepunkte"));
    const liste=el("div","ehlist");
    for(const h of sichtbar){
      // C3 (01.10.): der Highlight-Titel steht als Kicker VOR dem Zeitstempel ("TOR · 1:42 ·
      // Cassandra trifft ..."), der Satz verliert dabei ein doppeltes Titelwort am Anfang
      // (satzOhneTitel()). Ohne `kind` bleibt der Chip wie bisher.
      const titel=highlightTitel(h.kind);
      const zeile=el("div","ehzeile "+(h.side===0?"h":"a")+(titel?" mitkick":""));
      if(titel)zeile.appendChild(el("span","ehkick",titel));
      zeile.appendChild(el("span","eht",
        Math.floor(h.t/60)+":"+String(Math.floor(h.t%60)).padStart(2,"0")));
      zeile.appendChild(el("span",null,satzOhneTitel(h.txt,titel)));
      liste.appendChild(zeile);
    }
    box.appendChild(liste);
    if(verborgen>0)box.appendChild(el("div","ehmehr","+"+verborgen+" weitere Momente dieses Spiels"));
  }

  // EINE ZEILE DES ENDSTAND-BOXSCORES (18.11. aus renderEndstand herausgeloest, damit die Vierergruppe sie
  // in EINER Tabelle wiederverwenden kann). Reine Anzeige: liest nur u.st.*/impactVon, aendert nichts.
  function endstandZeile(u,imp,mvpUnit){
    // DURCHSTREICH-BUG (Punkt 28): `u.down` ist bei TDM ein TRANSIENTER Respawn-Status
    // (s. TDM_RESPAWN_SEK/reviveUnit oben) -- ein Kaempfer, der im Moment des Abpfiffs
    // gerade am Boden lag, respawnt nie mehr (die Simulation steht), bleibt also fuer
    // immer "down", obwohl er ueber das GANZE Spiel z.B. zehn Ausschaltungen sammelte.
    // Das Endstand-Overlay zeigt die ECHTEN, finalen Boxscore-Werte (imp/u.st.*, s.
    // unten) — die Durchstreichung darf dem nicht widersprechen. Ausserhalb TDM (kein
    // Respawn) bleibt `u.down` dagegen ein ECHTES, permanentes Ausscheiden.
    const tr=el("tr",(disc!=="tdm"&&u.down)?"tot":null);
    const nameZelle=el("td",null,u.n);
    if(mvpUnit&&u===mvpUnit.u)nameZelle.insertBefore(mvpStern("Spieler des Spiels — "+imp+" Impact"),nameZelle.firstChild);
    tr.appendChild(nameZelle);
    for(const [lab,f] of ESPALTEN){
      const v=u.st[f];
      // Eigenbeschuss zaehlt die Arena, aber er ist abgeschaltet — also bleibt die
      // Spalte leer statt bei null zu stehen, als haetten wir etwas gemessen.
      if(f==="ff"&&!FREUNDBESCHUSS){tr.appendChild(el("td","leer","—"));continue;}
      const z=el("td",null,String(Math.round(v||0)));
      const gf=GEGENFELD[f];
      if(gf&&v){
        const liste=Object.entries(u.st.gegen||{}).map(([n,g])=>[n,g[gf]||0])
          .filter(([,x])=>x>0).sort((a,b)=>b[1]-a[1]);
        if(liste.length){
          z.tabIndex=0; z.classList.add("hovbar");
          // Heilung geht an Teamkollegen, nicht gegen den Gegner — "an wen" statt
          // "gegen wen" haelt den Titel bei den eigenen Zahlen sprachlich richtig.
          tipOn(z,lab+" von "+u.n+" — "+(f==="heal"?"an wen":"gegen wen"),
            liste.map(([n,x])=>n+": "+Math.round(x*10)/10).join("\n"));
        }
      }
      tr.appendChild(z);
    }
    // Impact aufgeschluesselt, wie es das Vorbild im Tooltip zeigt.
    const iz=el("td","imp",String(imp));
    iz.tabIndex=0;
    tipOn(iz,"Impact "+imp+" — woraus er besteht",impZerlegung(u).join("\n"));
    tr.appendChild(iz);
    return tr;
  }
  // ENDSTAND DER VIERERGRUPPE (18.11.). Liest bfPodPlatzierung() (Platz, Liga-Punkte, Kontrollpunkte) und die
  // Boxscore-Werte der Kaempfer; aendert an Wertung, Saat und Simulation nichts.
  function endstandPodAus(){
    const rang=document.getElementById("epodrang");
    if(rang)rang.hidden=true;
    const r=document.getElementById("etafelR");
    if(r)r.hidden=false;
  }
  function renderEndstandPod(mvpUnit){
    const pl=bfPodPlatzierung();
    const N=kampfSeitenN();
    let eigen=null;
    try{const k=bfPodAnzeigeKontext();eigen=k&&Number.isInteger(k.eigeneSeite)&&k.eigeneSeite>=0&&k.eigeneSeite<N?k.eigeneSeite:null;}catch(e){eigen=null;}
    const zahl=(x)=>String(Math.round(x*10)/10).replace(".",",");
    // Banner: Platz des gesteuerten Teams statt "SIEGER 0·88·112·0".
    if(eigen!=null)document.getElementById("esieger").textContent="Platz "+pl.platz[eigen]+" von "+N+" · "+kampfTeamName(eigen);
    // Rangfolge 1-4 gross, eigenes Team goldumrandet.
    const eltern=document.getElementById("etafelL").parentNode;
    let rang=document.getElementById("epodrang");
    if(!rang){rang=el("div","epodrang");rang.id="epodrang";eltern.parentNode.insertBefore(rang,eltern);}
    rang.hidden=false;rang.textContent="";
    for(const s of pl.reihenfolge){
      const zeile=el("div","epodzeile"+(s===eigen?" eigen":""));
      zeile.style.setProperty("--tf",s===eigen?"#F2A03D":kampfSeitenFarbe(s));
      zeile.appendChild(el("b","epodplatz",String(pl.platz[s])));
      const name=el("span","epodname",kampfTeamName(s));
      if(s===eigen)name.appendChild(el("em","epoddu","Dein Team"));
      zeile.appendChild(name);
      zeile.appendChild(el("span","epodkp",zahl(pl.punkte[s])+" Kontrollpunkte"));
      zeile.appendChild(el("span","epodliga","+"+zahl(podPunkteGezeigt(pl.ligaPunkte[s],"battlefield"))+" Pkt"));
      rang.appendChild(zeile);
    }
    // EINE Tabelle mit Reitern: Alle (nach Impact) oder je Team.
    const L=document.getElementById("etafelL"),R=document.getElementById("etafelR");
    R.hidden=true;L.textContent="";
    const reiter=el("div","epodtabs");
    const box=el("div");
    const alle=U.map(u=>({u,imp:impactVon(u)})).sort((a,b)=>b.imp-a.imp);
    const zeichne=(seite)=>{
      box.textContent="";
      const t=el("table"),kopf=el("tr");
      kopf.appendChild(el("th",null,"Kämpfer"));
      kopf.appendChild(el("th",null,"Team"));
      for(const [lab] of ESPALTEN)kopf.appendChild(el("th",null,lab));
      kopf.appendChild(el("th",null,"IMP"));
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      for(const {u,imp} of alle){
        if(seite!=null&&u.side!==seite)continue;
        const tr=endstandZeile(u,imp,mvpUnit);
        const tz=el("td",null,kampfTeamName(u.side));
        tz.style.color=u.side===eigen?"#F2A03D":kampfSeitenFarbe(u.side);
        tr.insertBefore(tz,tr.children[1]);
        tb.appendChild(tr);
      }
      t.appendChild(tb);box.textContent="";box.appendChild(t);
      for(const b of reiter.children)b.classList.toggle("an",b.dataset.seite===String(seite==null?"alle":seite));
    };
    const knopf=(text,seite)=>{
      const b=el("button",null,text);b.type="button";b.dataset.seite=String(seite==null?"alle":seite);
      b.addEventListener("click",()=>zeichne(seite));reiter.appendChild(b);
    };
    knopf("Alle "+U.length+" nach Impact",null);
    const ordnung=eigen!=null?[eigen,...pl.reihenfolge.filter(x=>x!==eigen)]:pl.reihenfolge;
    for(const s of ordnung)knopf(kampfTeamName(s),s);
    L.appendChild(reiter);L.appendChild(box);
    zeichne(null);
  }

  function renderEndstand(){
    // BATTLEFIELD-DOMINATION: derselbe Sieger wie in finish()/feed() — sonst zeigte das
    // Overlay nach einem Punktelimit-Sieg weiter den ueberlebenszahl-basierten Sieger, der
    // bei einem Domination-Sieg mit ueberlebenden Kaempfern auf beiden Seiten oft ein
    // ANDERES Team nennt als tatsaechlich gewonnen hat.
    // TDM-HUD-FIX (27.09.): vorher hier ein eigener, dritter Vergleich (`live(0).length` vs
    // `live(1).length`) statt dominationSieger()/dem TDM-Ausschaltungs-Vergleich aus
    // finish() — bei TDM unter Respawn eine reine Momentaufnahme, wer GERADE respawnt, die
    // dem Ticker-Sieger widersprechen konnte. kampfSieger() buendelt jetzt alle drei
    // Faelle (Domination/TDM/klassische Elimination) an einer Stelle.
    const sieger = kampfSieger();
    // SIEGER-BANNER-STAND (Punkt 17): dieselben drei Zweige wie finish() (KP/tdm/klassische
    // Elimination), hier nur zusaetzlich fuer den Banner gelesen -- finish() haengt seine
    // eigene, gleich lautende Sieg-Feed-Zeile ohnehin erst NACH diesem Aufruf an (s. dessen
    // Kommentar "OFF-BY-ONE-FIX"), diese Funktion darf also nicht auf sie warten. Alle drei
    // Werte (KP.punkte, ko-Summen, Ueberlebenspunkte) liest finish() an genau dieser Stelle
    // schon fuer denselben Zweck; keine zweite Zaehlweise, nur zweimal gelesen.
    let standText,zusatz;
    if(KP&&KP.pod){
      standText=kampfStandText();
      zusatz="Kontrollpunkte (4-Team-FFA)";
    } else if(KP){
      standText=Math.round(KP.punkte[0])+" : "+Math.round(KP.punkte[1]);
      zusatz="Kontrollpunkte";
    } else if(disc==="tdm"){
      const scoreL=U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0);
      const scoreR=U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0);
      // BEST OF 3 (01.12.): der Banner nennt den Gefechtstand (wie die grosse Zahl und die Buchung), die Ausschaltungen als Zusatz.
      if(tdmReplay&&tdmReplay.serie){ standText=tdmReplay.siege[0]+" : "+tdmReplay.siege[1]; zusatz="Gefechte · "+scoreL+" : "+scoreR+" Ausschaltungen"; }
      else { standText=scoreL+" : "+scoreR; zusatz="Ausschaltungen"; }
      // FORMAT "RESPAWN" (P7): Verlaengerung bzw. Entscheidung nach Team-Impact im Zusatz nennen (reine Anzeige).
      if(tdmReplay&&tdmReplay.respawn&&tdmReplay.g.gefecht.gespielt>tdmReplay.g.gefecht.regel.takte)zusatz+=(scoreL===scoreR?" · Entscheidung nach Team-Impact":" · nach Verlängerung");
    } else {
      const nL=U.filter(u=>u.side===0).length,nR=U.filter(u=>u.side===1).length;
      standText=(nR-live(1).length)+" : "+(nL-live(0).length);
      zusatz="Disziplinpunkte";
    }
    document.getElementById("esieger").textContent=siegerBannerText(sieger,standText,zusatz);
    setzeEsiegerKlasse(sieger);
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, nach demselben Impact-Wert,
    // der die Zeilen gleich darunter je Seite ohnehin schon sortiert -- kein neuer Wert.
    const mvpUnit=U.length?U.map(u=>({u,imp:impactVon(u)})).reduce((a,b)=>b.imp>a.imp?b:a):null;
    // VIERERGRUPPE (18.11., Mockup arena-spieltag-modern-18-11 Screen 4b): Rangfolge 1-4 mit Liga-Punkten und
    // EINE Statistik-Tabelle mit Reitern statt vier Tabellen in Gruppen-Reihenfolge. Reine Anzeige.
    if(bfPodAktiv()){
      renderEndstandPod(mvpUnit);
    } else {
      endstandPodAus();
      // POD (02.11.): links die Teams 0 und 2, rechts 1 und 3 — dieselbe Seite wie auf dem Feld.
      const tafelSeiten=bfPodAktiv()?[[0,2],[1,3]].map(g=>g.filter(s=>s<kampfSeitenN())):[[0],[1]];
      for(const seite of [0,1]){
        const box=document.getElementById(seite===0?"etafelL":"etafelR");
        box.textContent="";
        for(const teamSeite of tafelSeiten[seite]){
        const h5=el("h5",null,bfPodAktiv()?bfPodPlatzierung().platz[teamSeite]+". "+kampfTeamName(teamSeite):VEREIN[teamSeite].name);
        if(bfPodAktiv())h5.style.color=kampfSeitenFarbe(teamSeite);
        box.appendChild(h5);
        const t=el("table"), kopf=el("tr");
        kopf.appendChild(el("th",null,"Kämpfer"));
        for(const [lab] of ESPALTEN)kopf.appendChild(el("th",null,lab));
        kopf.appendChild(el("th",null,"IMP"));
        const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
        const tb=el("tbody");
        const reihen=U.filter(u=>u.side===teamSeite).map(u=>({u,imp:impactVon(u)})).sort((a,b)=>b.imp-a.imp);
        for(const {u,imp} of reihen){
          const tr=endstandZeile(u,imp,mvpUnit);
          tb.appendChild(tr);
        }
        t.appendChild(tb); box.appendChild(t);
        }
      }
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUER DIE BAHN (Chris' Rueckfrage 06.09.). Dasselbe Overlay-Element
  // wie im Kampf (#endstand/#esieger/#etafelL/#etafelR, s. renderEndstand darueber), aber
  // mit bahn-eigenen Spalten: Laeufer, Platz, Zeit, Punkte statt Schaden/Heilung/KO.
  //
  // GENERISCH GEHALTEN, wie von Chris verlangt: Platz und Zeit kommen aus derselben
  // Rangliste (bahnRangliste — sortiert nach u.fertig/u.pos) fuer ALLE FUENF Bahnen, auch
  // Staffel und Takeshi's Castle, deren eigene Wertung (Burgpunkte fuer Takeshi) ein
  // paralleler Auftrag ist und hier noch keine Zeile Code braucht. Die "Punkte"-Spalte
  // liest bahnTeamstand().punkte und zeigt "–", wo es (noch) keine Punkte je Laeufer gibt,
  // statt eine Zahl zu erfinden, die zur jeweiligen Wertung nicht passt. Kommt spaeter eine
  // eigene Wertung dazu, reicht eine Erweiterung von bahnTeamstand() — diese Funktion hier
  // muss dafuer nicht angefasst werden.

  // =================================================================================
  // ALTERNATIV-RECHNER — "Was haette der andere Plan gebracht?" (Klasse A*,
  // docs/design/fable-ideen-bahn-30-09.md Abschnitt 1.3, 01.10.). Opus' Plan-Sonde
  // (Review Anhang A, headless) als ANZEIGE im Endstand: je Heimlaeufer eine Zeile.
  //
  // ISOLATION (Klasse A* verlangt den Nachweis, nicht nur die Behauptung): jeder
  // Zweitlauf geht ausschliesslich ueber bahnLauf() — dieselbe Funktion, die auch
  // window.__arena.bahnLauf() oeffentlich macht und die Opus' eigene Plan-Sonde schon
  // nutzt. bahnLauf() sichert den kompletten Renn-Zustand (M.sichern(): disc, bahnDisc,
  // LAEUFER, rennFertig, rennT, done) UND seit dem Time-Trial-Broadcast-Paket (07.10.,
  // docs/design/time-trial-broadcast-paket-plan-07-10.md) auch den Anzeige-Zustand
  // (bahnAnzeigeSichern()/bahnAnzeigeZurueck()) — vorher leerte jeder Zweitlauf ueber
  // bauSpurt() Flags wie bahnEndeGemeldet/bahnZzGemeldet, die updateHudBahn() im naechsten
  // Frame als "noch nicht gemeldet" las. Baut mit M.bau(saat) EINE NEUE LAEUFER-Liste in
  // einer neuen Variable auf (die alte Liste bleibt als Objekt unberuehrt im Sicherungs-
  // Schnappschuss liegen) und spielt am Ende GENAU DIESEN Schnappschuss mit M.zurueck()
  // zurueck — das echte, bereits beendete Rennen (die Werte, die bahnRangliste()/
  // bahnTeamstand()/die Saison lesen) ist nach jedem Zweitlauf bit-identisch zum Zustand
  // VOR dem Zweitlauf. Das ist keine neue Konstruktion dieser Aenderung, sondern dasselbe
  // Sichern/Bauen/Zuruecksetzen-Muster, das JEDE Sonde dieser Datei fuer JEDE Disziplin
  // schon verwendet (s. MOTOREN[...].sichern/zurueck ueberall in dieser Datei).
  //
  // Die einzige globale Groesse, die ein Zweitlauf NICHT zuruecksetzt, ist der geteilte
  // Zufallsstrom (`seed`/`rr()`, EIN LCG fuer alle vier Chassis, s. dessen Kommentar) —
  // aber das muss er nicht: JEDE Simulation, echt oder Sonde, beginnt mit `bau(saat)`
  // (bauFeldspiel/bauBuehne/bauSpurt/build), und das setzt `seed` unbedingt aus der
  // EIGENEN Saat dieses Aufrufs neu — nie aus dem, was vorher im Strom stand. Ein
  // Zweitlauf hinterlaesst `seed` also in irgendeinem Zustand, aber das naechste `bau()`
  // (die naechste echte Disziplin, egal welche) ueberschreibt ihn so oder so, bevor
  // irgendein `rr()`-Aufruf etwas davon liest. Dasselbe gilt fuer `FORMKARTE`, falls ein
  // Zweitlauf sie beruehrt: der naechste `bau()` zieht sie aus ihrer EIGENEN Saat neu.
  //
  // UND diese Funktionen laufen NUR hier, im Rendern des Endstand-Overlays, aufgerufen
  // von renderAlternativRechner() unten, das wiederum NUR aus renderEndstand()/
  // renderEndstandBuehne()/renderEndstandBahn() aufgerufen wird — denselben drei
  // Funktionen, die auch renderSzeneDesSpiels()/renderHighlights() aufrufen. KEIN
  // headless Mess-/Wertungspfad (disziplinProbe, window.__arena.spiele*, bahnLauf direkt,
  // runArenaFixtures/arena-headless-runner) ruft jemals eine render*()-Funktion auf — die
  // Messung liest ihre Werte aus MOTOREN[...].wert()/bahnRangliste() direkt, nie aus dem
  // DOM. Der Alternativ-Rechner kann die ZAEHLENDE Simulation deshalb strukturell nicht
  // erreichen, nicht nur zufaellig: `node scripts/miss-alle-disziplinen.mjs` und
  // `node scripts/messe-arena-einfluss.mjs` rufen bahnAlternativZeilen() an keiner Stelle
  // ihres Pfades auf (s. PR-Beschreibung fuer den Vorher/Nachher-Beleg).
  //
  // PLAN-LISTEN: Zeichen fuer Zeichen Opus' `PL` aus Anhang A — nur diese vier Bahnen
  // haben ueberhaupt ein `plaene`-Woerterbuch (Climbing nicht, s. BAHN_ART.climbing).
  const BAHN_ALT_PLAENE={
    spurt:["vorn","schatten","kick"], "time-trial":["gleich","negativ","attacke"],
    staffel:["halten","angehen","schluss"], "takeshis-castle":["vorsicht","stetig","wild"]
  };
  // MESSGROESSE JE DISZIPLIN — Zeichen fuer Zeichen `mass()` aus Anhang A: Staffel liest
  // die Etappenzeit (kleiner ist besser), Takeshi die Burgpunkte (groesser ist besser),
  // jede andere Bahn die eigene Laufzeit (kleiner ist besser).
  function bahnAltMass(bd,u){
    if(BAHN_ART[bd].staffel)return u.etappe;
    if(BAHN_ART[bd].takeshi)return u.burg?u.burg.stern+u.burg.bonus:0;
    return u.zeit??99;
  }
  function bahnAltBesser(bd,alt,basis){
    if(alt==null||basis==null)return false;
    return BAHN_ART[bd].takeshi?alt>basis:alt<basis;
  }
  // Liefert fertige, uebersetzte Anzeigezeilen fuer renderAlternativRechner() — oder ein
  // leeres Array, wenn es fuer diese Disziplin/dieses Rennen nichts Ehrliches zu zeigen
  // gibt (kein `plaene`-Woerterbuch, kein einziger echter Heim-Finisher). "Lieber nichts
  // als eine falsche Zahl" (Dokument 1.3) gilt deshalb strukturell, nicht nur als Vorsatz.
  function bahnAlternativZeilen(bd){
    const plaene=BAHN_ALT_PLAENE[bd];
    if(!plaene||!BAHN_ART[bd]||!BAHN_ART[bd].plaene)return [];
    // Sichtbares Vier-Team-Rennen: bahnLauf() rechnet Zweitlaeufe als Duell — fuer einen Pod gaebe
    // das keine ehrliche Zahl (und 24 Laeufer x Saaten x Plaene waeren sekundenlang). Lieber nichts.
    if(bahnPodAnzeigeAktiv())return [];
    // RUNDFAHRT (19.12.): jeder Zweitlauf waere eine KOMPLETTE Rundfahrt (drei Etappen, jede baut ihre Welt neu); bei sechs Heim-Laeufern x zwei Plaenen sind das zwoelf davon
    // auf dem Hauptfaden, der Endstand fror gegen Ende der dritten Etappe ein (Quick-Sim hing mehrere Sekunden bis Minuten). Lieber nichts als eine eingefrorene Anzeige.
    if(bd==="time-trial"&&typeof zfRfAn==="function"&&zfRfAn())return [];
    const heim=bahnRangliste().reihe.filter(u=>
      u.seite===0&&u.fertig!=null&&!u.raus&&plaene.includes(u.plan));
    if(!heim.length)return [];
    const label=(p)=>(BAHN_ART[bd].plaene[p]||{}).label||p;
    const zeilen=[];
    // ZEITFAHREN: EXAKT (Dokument 1.3 — "waehrend des Rennens faellt kein rr()"). EIN
    // Zweitlauf je Alternativplan, mit DERSELBEN Saat wie das echte Rennen: bit-identisch
    // bis auf den einen angesagten Laeufer, dessen Alternativzeit deshalb exakt ist, kein
    // Mittelwert noetig.
    if(bd==="time-trial"){
      for(const h of heim){
        const teile=[];
        for(const p of plaene){
          if(p===h.plan)continue;
          const r=bahnLauf(bd,bahnAktuelleSaat,[{n:h.n,plan:p,bei:0}]);
          const ru=r.laeufer.find(x=>x.n===h.n);
          if(ru&&ru.zeit!=null)teile.push("mit "+label(p)+" "+bahnZeitText(ru.zeit*zeitFaktor()));
        }
        if(teile.length)
          zeilen.push(h.n+" — "+label(h.plan)+": "+bahnZeitText(bahnZeit(h)*zeitFaktor())
            +" · "+teile.join(" · "));
      }
      return zeilen;
    }
    // SPURT/STAFFEL/TAKESHI: eine einzelne Alternativzahl waere Wuerfelrauschen (Dokument
    // 1.3). Stattdessen eine ueber DREI UNABHAENGIGE Saaten gemittelte Tendenz — jede Saat
    // ein eigenes Paar aus Basislauf (dieselben Laeufer, ECHTE Plaene) und Alternativlauf
    // (derselbe eine Laeufer, anderer Plan), unabhaengig vom Wuerfel dieses einen Rennens.
    // Dieselbe Vergleichsmethode wie Anhang A, nur auf drei statt 24 Saaten verkuerzt, weil
    // dies eine interaktive Anzeige ist, keine Offline-Messung.
    const basis=normalisiereSaat(bahnAktuelleSaat==null?1337:bahnAktuelleSaat)>>>0;
    const SAATEN=[0,1,2].map(i=>(basis+i*7919)>>>0);
    // Spurt: alle Zweitlaeufe im Format des GEZEIGTEN Rennens (s. spurtFormatFest oben).
    spurtFormatFest=(BA()&&BA().spurt)?spurtFormatAktuell:null;
    try{
    for(const h of heim){
      for(const p of plaene){
        if(p===h.plan)continue;
        let gewinne=0,n=0;
        for(const s of SAATEN){
          const b=bahnLauf(bd,s), bu=b.laeufer.find(x=>x.n===h.n);
          if(!bu)continue;
          const a=bahnLauf(bd,s,[{n:h.n,plan:p,bei:0}]), au=a.laeufer.find(x=>x.n===h.n);
          if(!au)continue;
          n++;
          if(bahnAltBesser(bd,bahnAltMass(bd,au),bahnAltMass(bd,bu)))gewinne++;
        }
        if(n>0)zeilen.push(h.n+": mit "+label(p)+" hätte "+gewinne+" von "+n+" Saaten gewonnen");
      }
    }
    } finally { spurtFormatFest=null; }
    return zeilen;
  }
  // GEMEINSAME ANZEIGEFUNKTION FUER ALLE DREI ENDSTAND-OVERLAYS (wie renderHighlights()/
  // renderSzeneDesSpiels() daneben): entscheidet selbst, ob es etwas zu zeigen gibt, und
  // raeumt bei Kampf/Buehne (oder einem Bahn-Rennen ohne Alternativ-Zeilen) auf — ohne
  // dieses Aufraeumen bliebe eine STALE Zeile vom vorigen Bahn-Rennen sichtbar stehen,
  // sobald als naechstes ein Kampf/eine Buehne denselben #endstand erneut oeffnet.
  function renderAlternativRechner(){
    const box=document.getElementById("ealternativ");
    if(!box)return;
    const zeilen=istBahn(disc)?bahnAlternativZeilen(disc):[];
    if(!zeilen.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    box.appendChild(el("h5",null,"Alternativ-Rechner"));
    for(const z of zeilen)box.appendChild(el("div","ehzeile",z));
  }

  // LINESCORE (Broadcast-Paket A, Punkt 4, 06.10.): "Q1 | Q2 | ... | Gesamt" bzw.
  // "1. | 2. | 3. Drittel | Gesamt" je Team, aus `fsPeriodenStand` (s. dessen Deklaration/
  // Fuellung in starteViertelpause()). GLEICHES MUSTER wie renderAlternativRechner() direkt
  // darueber: eine gemeinsame Funktion fuer ALLE VIER Endstand-Overlays, die selbst
  // entscheidet, ob es etwas zu zeigen gibt (hier: nur Feldspiel UND mindestens eine
  // abgeschlossene Periode -- ein Spiel, das in der ersten Periode endet, z.B. durch einen
  // vorzeitigen Abbruch, zeigt dann bewusst keine leere Linescore-Zeile) und sonst aufraeumt,
  // damit kein STALE Stand vom vorigen Feldspiel stehen bleibt, sobald als naechstes ein
  // Kampf/eine Buehne/ein Bahn-Rennen denselben #endstand erneut oeffnet. Reine Anzeige aus
  // bereits vorhandenem Zustand (`fsPeriodenStand`/`fsPunkte`/`VEREIN`) -- kein rr(), keine
  // Rueckschreibung, kein Einfluss auf die Wertung.
  function renderLinescore(){
    const box=document.getElementById("elinescore");
    if(!box)return;
    if(!istFeldspiel(disc)||!fsPeriodenStand.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    const istDrittel=((LIVE()||{}).periodeWort==="Drittel");
    const t=el("table");
    const kopf=el("tr");
    kopf.appendChild(el("th",null,""));
    for(const p of fsPeriodenStand)
      kopf.appendChild(el("th",null,istDrittel?(p.periode+"."):("Q"+p.periode)));
    kopf.appendChild(el("th",null,"Gesamt"));
    const thead=el("thead"); thead.appendChild(kopf); t.appendChild(thead);
    const tb=el("tbody");
    for(const seite of [0,1]){
      const tr=el("tr");
      const nameTd=el("td",null,VEREIN[seite].name);
      nameTd.classList.add("elsname",seite===0?"h":"a");
      tr.appendChild(nameTd);
      for(const p of fsPeriodenStand)tr.appendChild(el("td",null,String(seite===0?p.a:p.b)));
      const gesTd=el("td",null,String(fsPunkte[seite]));
      gesTd.classList.add("elsges");
      tr.appendChild(gesTd);
      tb.appendChild(tr);
    }
    t.appendChild(tb); box.appendChild(t);
  }

  function renderEndstandBahn(){
    endstandPodAus();
    if(sgzAnschlussAktiv()){ sgzAnschlussEndstand(); return; }   // STAFFEL „GROSS“ (84-03): alle Teams der Liga als Ergebnistafel
    const rang=bahnRangliste(), stand=bahnTeamstand();
    const [pL,pR]=stand.seiten;
    // SIEGER-BANNER (Punkt 17): nur EIN gemeinsamer Bauplan (s. siegerBannerText()), wenn
    // das Rennen schon gewertet ist -- der "noch keine Wertung"-Zwischenstand (praktisch
    // nie im fertigen Endstand, s. `imZiel`-Zweig in bahnTeamstand()) bleibt sein eigener,
    // ausdruecklich NICHT als "SIEGER" formulierter Satz, weil noch niemand feststeht.
    // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, 30.09.): dieselbe Formatierung
    // wie in updateHudBahn() — ohne sie zeigte die Sieger-Zeile bei Takeshi rohe
    // Dezimalwerte mit Punkt.
    const fmtSeite=(v)=>stand.fmt?stand.fmt(v):v;
    // POD (sichtbares Vier-Team-Rennen): Banner mit allen vier Plaetzen (Wertung wie der zaehlende
    // Lauf, bahnPodLiveStand nach `done`), Tabellen links Team 0/2, rechts Team 1/3.
    const podStand=bahnPodAnzeigeAktiv()?bahnPodLiveStand():null;
    if(podStand){
      const vorn=podStand.reihe[0];
      document.getElementById("esieger").textContent=(vorn?vorn.name.toUpperCase()+" SIEGER — ":"")
        +podStand.N+"-Team-Rennen · "+(vorn?vorn.anzeige:"");
      setzeEsiegerKlasse(vorn&&vorn.side<2?vorn.side:null);
    } else if(stand.gewertet){
      const sieger=pL===pR?null:(pL>pR?0:1);
      document.getElementById("esieger").textContent=stand.wertungsModus==="solo"
        ? siegerBannerText(sieger,fmtSeite(pL)+" : "+fmtSeite(pR),WM_TEXT.solo)
        : siegerBannerText(sieger,fmtSeite(pL)+" : "+fmtSeite(pR)+" "+stand.suffix,stand.bannerZusatz);
      setzeEsiegerKlasse(sieger);
    } else {
      document.getElementById("esieger").textContent=
        "Rennen beendet — "+fmtSeite(pL)+" : "+fmtSeite(pR)+" "+stand.suffix+" · noch keine Wertung"
        +(stand.zusatz?" ("+stand.zusatz+")":"");
      setzeEsiegerKlasse(null);
    }
    // ZEILENFOLGE NACH PUNKTEN, wo es Punkte gibt (Prototyp 06.09.): bei "rang" ist das
    // dieselbe Folge wie die Rangliste (Platz 1 hat die meisten Punkte), bei Takeshi
    // stehen die Sterne nicht zwingend in Zielreihenfolge — der Endstand ordnet nach dem,
    // was gewertet wird, wie das Kampf-Overlay nach Impact. `platz` bleibt der Index in
    // der Rangliste (Zielreihenfolge bzw. Etappen-Rang bei der Staffel).
    const platzVon=new Map(rang.reihe.map((u,i)=>[u.id,i+1]));
    const zeilen=stand.punkte?[...rang.reihe].sort((a,b)=>stand.punkte.get(b.id)-stand.punkte.get(a.id)):rang.reihe;
    const fmtP=stand.fmt||((v)=>String(v));
    // SPIELER DES SPIELS (Punkt 28): der erste Eintrag von `zeilen` ist bereits, WAS AUCH
    // IMMER dieses Rennen wertet (Rangpunkte, Burgpunkte, oder mangels Wertung schlicht die
    // Zielreihenfolge) — kein zweiter Vergleich, nur derselbe Kopf der schon sortierten Liste.
    const mvpLaeufer=zeilen.length?zeilen[0]:null;
    const tafelSeiten=podStand?[[0,2],[1,3]].map(l=>l.filter(s=>s<podStand.N)):[[0],[1]];
    for(const boxSeite of [0,1]){
      const box=document.getElementById(boxSeite===0?"etafelL":"etafelR");
      box.textContent="";
      for(const seite of tafelSeiten[boxSeite]){
      const kopfH5=el("h5",null,podStand
        ?podStand.teams[seite].platz+". "+VEREIN[seite].name+" — "+podStand.teams[seite].anzeige
        :VEREIN[seite].name);
      if(podStand)kopfH5.style.color=bahnSeitenFarbe(seite);
      box.appendChild(kopfH5);
      const t=el("table"), kopf=el("tr");
      // WECHSEL-/GESAMT-SPALTE NUR, WO ES SIE GIBT (Staffel, `stand.wechselVon`/`stand.gesamtVon`,
      // s. bahnTeamstand): fuer jede andere Bahn sind die Felder undefined, Kopf- und Datenzeile
      // bleiben dann exakt die alten vier Spalten.
      const kopfLabels=["Läufer",stand.platzKopf||"Platz",stand.zeitKopf||"Zeit"];
      if(stand.wechselVon)kopfLabels.push(stand.wechselKopf||"Wechsel");
      // GESAMTZEIT (Punkt 12, 13.10.): Etappe + Wechsel in einer Spalte, direkt neben den
      // beiden Einzelwerten, aus denen sie sich zusammensetzt.
      if(stand.gesamtVon)kopfLabels.push(stand.gesamtKopf||"Gesamt");
      kopfLabels.push("Punkte");
      for(const lab of kopfLabels)kopf.appendChild(el("th",null,lab));
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      zeilen.forEach((u)=>{
        if(u.seite!==seite)return;
        const tr=el("tr",u.raus?"tot":null);
        const nameZelle=el("td",null,u.n);
        if(mvpLaeufer&&u===mvpLaeufer)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        tr.appendChild(el("td",null,String(platzVon.get(u.id))));
        if(stand.zeitVon){
          tr.appendChild(el("td",null,stand.zeitVon(u)));
          if(stand.wechselVon)tr.appendChild(el("td",null,stand.wechselVon(u)));
          if(stand.gesamtVon)tr.appendChild(el("td",null,stand.gesamtVon(u)));
          tr.appendChild(el("td",null,fmtP(stand.punkte.get(u.id))));
          tb.appendChild(tr); return;
        }
        // AUSGESCHIEDENE HABEN KEINE ZEIT. `u.fertig` traegt bei ihnen den Sortierschluessel
        // 90+(1-pos)*10 aus dem nervenKosten-Zweig (s. stepSpurt), also 90..100 — in einem
        // Rennen, das nach ~25 s vorbei ist. Als "93,7 s" gedruckt waere das eine erfundene
        // Zahl, genau das, was die Punkte-Spalte hier bewusst vermeidet. Die Reihenfolge
        // stimmt trotzdem: der Schluessel ordnet sie nach erreichter Strecke hinter die
        // Finisher, nur ANZEIGEN darf man ihn nicht.
        // ANGEZEIGT WIRD DIE ZUSCHAUZEIT, nicht die Simulationssekunde (Chris' Fund
        // 13.09., s. bahnZeitAnzeige): dieselbe Uhr, die waehrend des Rennens oben lief.
        tr.appendChild(el("td",null,bahnHatzAktiv?(u.fertig==null?"—":(u.raus?"gepackt, Platz ":"Platz ")+u.hatzRang):u.raus?"ausgeschieden":u.fertig==null?"—":bahnZeitText(bahnZeitAnzeige(u))));
        tr.appendChild(el("td",null,stand.punkte?(stand.punkteVon?stand.punkteVon(u):fmtP(stand.punkte.get(u.id))):"—"));
        tb.appendChild(tr);
      });
      t.appendChild(tb); box.appendChild(t);
      // B4.6 ANWEISUNGSBILANZ (Staffel "Marke und Zug", Fable 4.2): unter der Tabelle jeder
      // Seite, ob sich der Rennplan gelohnt hat. Nur wenn der QA-Schalter Haltungen
      // vergeben hat (`u.haltung`), sonst bleibt der Endstand exakt wie vorher.
      if(BA().staffel && LAEUFER.some(o=>o.seite===seite&&o.haltung)){
        const b=staffelBilanz(seite);
        box.appendChild(el("p","ebilanz","Fliegend gewonnen −"+fmtDauer(b.gewinn)
          +" · Wechsel netto "+(b.netto<0?"−":"+")+fmtDauer(Math.abs(b.netto))
          +" · Angriffe: "+b.getragen+" getragen, "+b.eingebrochen+" eingebrochen"));
      }
      }
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUER DIE BUEHNE (Opus-Review 27.09.: acht der neun Buehnen-
  // Disziplinen — Fechten, Tennis, Showcase, Eiskunstlauf, Wettessen, Gewichtheben,
  // Breaking, I-Spy — endeten bis hierher lautlos: kein Sieger-Callout, kein
  // Endstand-Overlay, der Score-Bug verschwand einfach mit dem letzten Frame. Nur
  // Speed-Schach hatte ein eigenes Sieg-Banner (zeichneSchach(), "SIEG — "+Vereinsname,
  // direkt AUF dem Brett gezeichnet) — das bleibt unveraendert bestehen, s. Kommentar bei
  // updateHudBuehne()s Aufruf hier unten.
  //
  // DASSELBE OVERLAY-ELEMENT wie Kampf/Bahn (#endstand/#esieger/#etafelL/#etafelR, s.
  // renderEndstand()/renderEndstandBahn() oben) -- rein additiv gefuellt, kein neues
  // DOM-Stueck, keine neue CSS-Regel.
  //
  // BUEHNE HAT NEUN VERSCHIEDENE ERGEBNISFORMEN (Zweikampf-Duelle, Bretter, Ueberleben,
  // Punktsumme) -- statt das hier ein neuntes Mal zu erfinden, liest diese Funktion
  // GENAU DAS, WAS DIE ARENA SCHON ANZEIGT: `wertungVon(disc)` ist derselbe Renderer, den
  // renderWertungTabelle() waehrend des GANZEN Spiels fuer die Live-Tabelle benutzt (s.
  // WERTUNG_CHASSIS.buehne/WERTUNG_HEBEN/WERTUNG_DUELL/WERTUNG_AUFTRITT oben) -- er waehlt
  // pro Disziplin schon die richtigen Spalten (Zug/Vort/Stand fuer Fechten/Tennis/I-Spy/
  // Schach, Reiss/Stoss/Zwei fuer Gewichtheben, Dg/Pkt/Wuerstchen/HP/Kampf/... fuer
  // Wettessen/Showcase/Eiskunstlauf/Breaking). Diese Funktion RECHNET NICHTS NEU, sie
  // uebernimmt nur Kopf/Zeilen/Formatierung, die es fuer die Live-Tabelle ohnehin schon
  // gibt -- derselbe Wiederverwendungs-Gedanke wie renderEndstand()s ESPALTEN.
  function buehneStand(){
    // DIESELBEN VIER VERGLEICHE, DIE updateHudBuehne() SCHON FUER #score BENUTZT (Zeilen
    // direkt oberhalb dieser Funktion im selben Block) -- hier nur zusaetzlich fuer den
    // Endstand-Banner gelesen, keine zweite Zaehlweise. Kaeme je eine fuenfte Buehnen-Form
    // dazu, muesste sie an BEIDEN Stellen ergaenzt werden; bis dahin sind es exakt die vier
    // Zweige, die BUEHNE_ART kennt (heben/duell/gauntlet/generisch).
    const art=BB();
    // WERTUNGSMODUS (28.11.): abweichender Modus -> derselbe Stand, den die Buchung liest.
    if(!(art.heben&&(SANDSACK_PAR_SZENE||SEIL))&&wmAnders(buehneDisc))return wmBuehneStand();
    if(art.heben&&SEIL){ const z=seilStand(); return {a:z[0],b:z[1],text:z[0]+" : "+z[1]}; }
    if(art.heben&&SANDSACK_PAR_SZENE){
      // WEG C PARALLEL (Stufe 3): SILO-KG im Bild (Chris' Entscheidung, Task #74 — nicht mehr
      // Arbeitswert). Nach `done` der Sieger der Mechanik (Silo-kg, dann Saecke, dann Los) —
      // auch wenn die gerundeten Zahlen gleich aussehen.
      // DIE SCHICHT (29.11., EIN MASS): Team-Score = Silo-kg, Solo-Duelle = Slot gegen Slot; Gleichstand = Remis (kein Los).
      const st=ghSchichtStand(done?Infinity:Math.max(0,sspTau(SANDSACK_PAR_SZENE))), a=st.a, b=st.b;
      const sieger=a===b?null:(a>b?0:1);
      return {a,b,sieger,text:st.text};
    }
    if(art.heben){
      // Beide Duellanten fertig (hebenDuellEntschieden(), Konzept team-publikum-feiermomente
      // Abschnitt 5) -- nach `done` ohnehin fuer jedes Duell erfuellt, der Endstand bleibt
      // also derselbe; die Live-Anzeige in updateHudBuehne() wartet zusaetzlich auf die Lampe.
      const duelle=(s)=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen&&hebenDuellEntschieden(u,false)).length;
      const a=duelle(0),b=duelle(1); return {a,b,text:a+" : "+b};
    }
    if(art.duell){
      // S-F1 (nur Schach): `duellBretterGewonnen()` summiert echte Brettpunkte (1/½/0) statt
      // nur Siege zu zaehlen, s. dortiger Kommentar. Fuer Tennis/Fechten bit-identisch zu
      // vorher (immer ganzzahlig).
      const bretter=(s)=>duellBretterGewonnen(art,s,u=>u.aktuell+1>=u.runden.length);
      const a=bretter(0),b=bretter(1); return {a,b,text:fmtBrettpunkte(a)+" : "+fmtBrettpunkte(b)};
    }
    if(art.gauntlet){
      const alive=(s)=>gauntletLebendeFrueher(s,false)+TEILNEHMER.filter(u=>u.side===s&&!gauntletRausJetzt(u)).length;
      const a=alive(0),b=alive(1); return {a,b,text:a+" : "+b};
    }
    // SHOWCASE DOPPELBUEHNE (S2): das Endergebnis ist die Publikum-Gunst (showcaseSeitenSumme), sonst wie bisher die Summe der Acts.
    const summe=(s)=>art.showcase?showcaseSeitenSumme(s):TEILNEHMER.filter(u=>u.side===s).reduce((acc,u)=>acc+u.summe,0);
    const a=summe(0),b=summe(1);
    // WETTESSEN (Uebersichts-Paket 03.11., PR 1): der Sieger-Banner nennt den Stand in der Einheit
    // des Tages (Text), entschieden wird weiter ueber die rohen Punktsummen a/b.
    if(art.wettessen)return {a,b,text:wettessenWuerstchenText(wettessenWuerstchen(a))+" : "+wettessenWuerstchenText(wettessenWuerstchen(b))};
    return {a,b,text:a+" : "+b};
  }
  function buehneSieger(){ const {a,b,sieger}=buehneStand(); if(sieger!==undefined)return sieger; return a===b?null:(a>b?0:1); }
  // EINHEIT DES STANDS (Punkt 17): welches Wort die beiden Zahlen aus buehneStand()
  // meinen -- dieselben vier Zweige, dieselben `art.*`-Flags, die buehneStand() zwei
  // Funktionen oberhalb schon kennt. Reiner Textbaustein fuer den Sieger-Banner.
  function buehneEinheitLabel(art){
    if(art.heben&&SEIL)return "Züge";
    if(art.heben&&SANDSACK_PAR_SZENE)return ghSchichtModus()==="solo"?WM_TEXT.solo:"Silo-kg";
    // WERTUNGSMODUS (28.11.): der Banner nennt den Modus ("3 : 3 · Solo-Duelle", "287 : 271 · kg · Team-Score").
    if(wmAnders(buehneDisc))return wmMarke(buehneDisc,wmBuehneStand().einheit);
    return wmMarke(buehneDisc,buehneEinheitBasis(art));
  }
  // BANNER MIT MODUS (28.11.): "UNENTSCHIEDEN — 3 : 3 · Solo-Duelle" bzw. "… SIEGER — 2432 : 1803 kg · Team-Score". Ohne Modus
  // (Disziplin ausserhalb der Tabelle) wie bisher "Stand · Einheit".
  function wmBuehneBanner(sieger,stand){
    const art=BB(), m=(art.heben&&SANDSACK_PAR_SZENE)?ghSchichtModus():wertungsModusVon(buehneDisc);
    if(!m)return siegerBannerText(sieger,stand.text,buehneEinheitLabel(art));
    if(m==="solo")return siegerBannerText(sieger,stand.text,WM_TEXT.solo);
    const basis=(art.heben&&SANDSACK_PAR_SZENE)?"kg":wmAnders(buehneDisc)?wmBuehneStand().einheit:buehneEinheitBasis(art);
    return siegerBannerText(sieger,stand.text+(basis?" "+basis:""),WM_TEXT.team);
  }
  function buehneEinheitBasis(art){
    if(art.heben)return "Duelle";
    if(art.duell)return art.tennis?"Plätze":art.fechten?"Bahnen":"Bretter";
    if(art.gauntlet)return "Verbliebene";
    if(art.showcase&&showcaseDoppelAktiv())return "Gunst";
    if(art.wettessen)return wettessenMenuWahl.n;
    return "Punkte";
  }
  function renderEndstandBuehne(){
    endstandPodAus();
    const sieger=buehneSieger(), stand=buehneStand();
    document.getElementById("esieger").textContent=wmBuehneBanner(sieger,stand);
    setzeEsiegerKlasse(sieger);
    const w=wertungVon(disc);
    const alleZeilen=w.zeilen();
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, ueber dieselbe
    // Kompositspalte, die die Tabelle unten je Zeile ohnehin schon liest (s. ermittleMvp()).
    const mvp=ermittleMvp(w,alleZeilen);
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"etafelL":"etafelR");
      box.textContent="";
      box.appendChild(el("h5",null,VEREIN[seite].name));
      const t=el("table"), kopf=el("tr");
      kopf.appendChild(el("th",null,w.namen));
      w.spalten.forEach(s=>{const th=el("th",null,s.kopf); if(s.titel)th.title=s.titel; kopf.appendChild(th);});
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      const zeilen=alleZeilen.filter(z=>z.side===seite).sort(w.sortierung);
      for(const z of zeilen){
        const tr=el("tr",z.raus?"tot":null);
        const nameZelle=el("td",null,z.n);
        if(mvp&&z===mvp)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        for(const s of w.spalten){
          const v=s.wert(z);
          const td=el("td",null,v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v)):v)));
          if(s.farbe&&v!=null){const f=s.farbe(v); if(f){td.style.color=f; td.style.fontWeight="600";}}
          if(s.titel)td.title=s.titel;
          tr.appendChild(td);
        }
        tb.appendChild(tr);
      }
      t.appendChild(tb); box.appendChild(t);
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUERS FELDSPIEL (Broadcast-Audit Runde 2, Punkt 4, 30.09.): Hockey,
  // Basketball und Football hoerten bislang bei der Schlusssirene mitten im Bild auf --
  // kein Sieger-Banner, kein Boxscore-Overlay, keine Hoehepunkte (Bilder 08/09 des Audits).
  // Der Code kommentierte das bisher explizit als Absicht ("finish()/renderEndstand() sind
  // Kampf-spezifisch ... deshalb hier keine Weiterleitung", stepFeldspielLive) -- seit
  // Phase 5 gibt es aber genau das generische Overlay, das Buehne und Bahn laengst nutzen
  // (renderEndstandBuehne()/renderEndstandBahn() direkt oberhalb).
  //
  // DASSELBE OVERLAY-ELEMENT wie Kampf/Bahn/Buehne (#endstand/#esieger/#etafelL/#etafelR),
  // rein additiv gefuellt, keine neue DOM-Struktur, keine neue CSS-Regel.
  //
  // BOXSCORE NICHT NEU ERFUNDEN, SONDERN UEBERNOMMEN: `wertungVon(disc)` ist derselbe
  // Renderer, den renderWertungTabelle() waehrend des GANZEN Spiels fuer die laufende
  // Wertungstabelle benutzt (WERTUNG_CHASSIS.feldspiel bzw. die football-/hockey-eigenen
  // wertungTabelle-Ersetzungen, s. dort) -- er waehlt pro Feldspiel-Disziplin schon die
  // richtigen Spalten (Pkt/Reb/Ast/... fuer Basketball, die football-/hockey-eigenen
  // Spalten fuer die anderen beiden). Diese Funktion RECHNET NICHTS NEU, sie uebernimmt nur
  // Kopf/Zeilen/Formatierung -- derselbe Wiederverwendungs-Gedanke wie bei
  // renderEndstandBuehne() zwei Funktionen oberhalb, sogar derselbe Funktionskoerper (nur
  // Sieger/Stand kommen hier aus fsStand() statt buehneStand()).
  //
  // SIEGER/STAND AUS `fsPunkte`, NICHT AUS `fsBisher().team` (Broadcast-Paket A, Punkt 1):
  // `fsBisher().team` ist nur eine Nachzaehlung aus dem Enthuellungs-Log `fsZuege` ueber
  // `logZug()`-Eintraege -- Football haengt aber jeden Extra-Punkt/jede Two-Point-Conversion
  // ausschliesslich in `fsPunkte` hoch (footballDownWeiter(), "fsPunkte[fb.side]+=1 ...")
  // und ruft dafuer NIE `logZug()` auf (TD-6-Punkte werden geloggt, der separate XP-Punkt
  // nicht). `fsBisher().team` blieb dadurch hinter der Scoreline/dem Ticker zurueck, die
  // beide schon vorher auf `fsPunkte` umgestellt wurden (s. Kommentar bei der Scoreline
  // weiter oben) -- Endstand-Banner und Scoreline zeigten zwei verschiedene Zahlen
  // (gemessen: "9 : 18" im Banner gegen "10 : 21" in Scoreline/Ticker), bei knappen Spielen
  // sogar faelschlich "UNENTSCHIEDEN". `fsPunkte` ist die EINZIGE Quelle, die
  // lib/resolve/battle-mode-arena-team-points.ts fuer die Wertung/PPS-Ableitung liest --
  // der Endstand zeigt jetzt also dieselbe Zahl wie die zaehlende Wertung UND wie die
  // Scoreline/der Ticker. Fuer Basketball/Hockey war das ohnehin schon identisch (jeder
  // Treffer aktualisiert beide zusammen), nur Football war betroffen. Reine
  // Lesequelle-Korrektur -- `fsZuege`/`logZug()`/der Boxscore selbst bleiben unangetastet.
  function fsStand(){
    // HOCKEY-SHOOTOUT (29.11.): der Stand im gewaehlten Mass (Team-Score = Tore, Solo-Duelle = gewonnene Duelle), dieselbe
    // Funktion wie die Buchung (hsSeiten -> spieleFeldspiel `seiten`).
    if(HS&&feldspielDisc==="hockey"){ const [a,b]=hsSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; }
    if(BD&&feldspielDisc==="basketball"){ const [a,b]=bdSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; } // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(GF&&feldspielDisc==="football"){ const [a,b]=gfSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; } // FOOTBALL-GOAL-LINE-STAND (30.11.)
    return {a:fsPunkte[0], b:fsPunkte[1], text:fsPunkte[0]+" : "+fsPunkte[1]};
  }
  function fsSieger(){ const {a,b}=fsStand(); return a===b?null:(a>b?0:1); }
  // EINHEIT DES STANDS (Punkt 17): Hockey zaehlt Tore, Basketball/Football Punkte --
  // dieselben Disziplin-Flags, die der Rest der Feldspiel-Logik ohnehin schon liest.
  function fsEinheitLabel(){ return istHockey()?(HS&&HS.wertung==="solo"?"Duelle":"Tore"):(GF&&feldspielDisc==="football"?(GF.wertung==="solo"?"Duelle":"Touchdowns"):(BD&&feldspielDisc==="basketball"&&BD.wertung==="solo"?"Duelle":"Punkte")); }
  function renderEndstandFeldspiel(){
    endstandPodAus();
    const sieger=fsSieger(), stand=fsStand();
    document.getElementById("esieger").textContent=
      // WERTUNGSMODUS (28.11.): Feldspiele sind fest Team-Score -- der Banner nennt es wie Buehne und Bahn ("87 : 79 Punkte · Team-Score").
      (wertungsModusVon(feldspielDisc)?siegerBannerText(sieger,stand.text+" "+fsEinheitLabel(),WM_TEXT[HS&&feldspielDisc==="hockey"?HS.wertung:(BD&&feldspielDisc==="basketball"?BD.wertung:(GF&&feldspielDisc==="football"?GF.wertung:"team"))])
        :siegerBannerText(sieger,stand.text,fsEinheitLabel()));
    setzeEsiegerKlasse(sieger);
    const w=wertungVon(disc);
    const alleZeilen=w.zeilen();
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, ueber dieselbe
    // Kompositspalte, die die Tabelle unten je Zeile ohnehin schon liest (s. ermittleMvp()).
    const mvp=ermittleMvp(w,alleZeilen);
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"etafelL":"etafelR");
      box.textContent="";
      box.appendChild(el("h5",null,VEREIN[seite].name));
      const t=el("table"), kopf=el("tr");
      kopf.appendChild(el("th",null,w.namen));
      w.spalten.forEach(s=>{const th=el("th",null,s.kopf); if(s.titel)th.title=s.titel; kopf.appendChild(th);});
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      const zeilen=alleZeilen.filter(z=>z.side===seite).sort(w.sortierung);
      for(const z of zeilen){
        const tr=el("tr",z.raus?"tot":null);
        const nameZelle=el("td",null,z.n);
        if(mvp&&z===mvp)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        for(const s of w.spalten){
          const v=s.wert(z);
          const td=el("td",null,v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v)):v)));
          if(s.farbe&&v!=null){const f=s.farbe(v); if(f){td.style.color=f; td.style.fontWeight="600";}}
          if(s.titel)td.title=s.titel;
          tr.appendChild(td);
        }
        tb.appendChild(tr);
      }
      t.appendChild(tb); box.appendChild(t);
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // A3 (docs/pm-briefings/opus-synthese-echtzeit-vs-rundenbasiert-19-09.md Abschnitt 5.3,
  // "die gebuchte Saat durch den Host reichen"): GEBUCHTE SAAT FUER DEN INTERAKTIVEN AUFBAU.
  // `echterKader.seedByDisciplineId` kommt vom Host (FoundationBattleArenaHost.tsx) — EXAKT der
  // Seed-String, den `buildArenaMatchSeed()` + `seedZuZahl()` (lib/battle/arena-seed.ts) fuer
  // das WIRKLICH gebuchte Duell dieser Disziplin an diesem Spieltag berechnen, DIESELBEN
  // Funktionen, die auch `arena-headless-runner.ts` fuer die ZAEHLENDE Simulation aufruft (s.
  // dessen Import von dort). Ohne Treffer (kein `echterKader`, keine `seedByDisciplineId`, oder
  // `disc` ist fuer dieses Team-Paar an diesem Spieltag keine gebuchte Arena-Disziplin — z.B.
  // Standalone/Artefakt, freie Team-Erkundung im Host, oder eine der Nicht-Arena-Disziplinen)
  // bleibt das Verhalten BYTE-IDENTISCH zu vorher: `undefined` faellt in `normalisiereSaat()`
  // weiterhin auf die Ersatzsaat 1337 zurueck.
  //
  // BETRIFFT NUR DIESEN EINEN AUFRUF (die interaktive Wiedergabe unten in `reset()`) — jeder
  // headless Mess-/Wertungspfad (`window.__arena.spiele*`, `disziplinProbe`, `bahnLauf`, ...)
  // uebergibt seine Saat weiterhin explizit als Funktionsargument und liest `echterKader`
  // hierfuer nicht; `scripts/miss-alle-disziplinen.mjs` und `runArenaFixtures()` sind von dieser
  // Aenderung deshalb unberuehrt (nachgemessen, s. PR-Beschreibung).
  // DERSELBE GEDANKE FUER DEN MUTATOR-WURF (MUTATOR ORGANISCH, 29.09.): der Host reicht je
  // Disziplin des Spieltags den ECHTEN Wurf (`echterKader.mutatorenByDisciplineId`, derselbe wie
  // im Spielplan und in der Wertung). Hat er eine Karte geschickt, gilt fuer eine Disziplin ohne
  // Eintrag (an diesem Spieltag nicht gespielt) ausdruecklich KEIN Mutator — kein Ersatzwurf, der
  // Spieler besser aussehen liesse, als sie an diesem Spieltag waeren. Ohne Karte bleibt es beim
  // Grundzustand (Headless-Lauf mit `mutatoren`, Mockup mit eigener Ziehung).
  function mutatorenFuerAktuelleDisziplin(){
    const karte=echterKader&&echterKader.mutatorenByDisciplineId;
    if(!karte||typeof karte!=="object"){mutatorenGrundzustand();return;}
    MUTATOREN=alsMutatorListe(karte[disc])||[];
  }
  function gebuchteSaatFuerAktuelleDisziplin(){
    const karte=echterKader&&echterKader.seedByDisciplineId;
    if(!karte||typeof karte!=="object")return undefined;
    const saat=karte[disc];
    return(typeof saat==="string"||typeof saat==="number")?saat:undefined;
  }

