  // ZUSATZ JE DISZIPLIN, rechts an die Restzeit angehaengt (Bauplan-Tabelle Abschnitt 3).
  function feldspielKontextZusatz(){
    if(!fsLive)return "";
    if(feldspielDisc==="basketball"){
      const teile=[];
      const rest=basketballSchussuhrRest();
      // ROTFAERBUNG UNTER 5S (Nachtrag, Review-Fund 27.09.): der Bauplan verlangt fuer B1(a)
      // ausdruecklich dieselbe Warnfarbe wie die Canvas-Ziffernbox (zeichneShotClock(), unten,
      // `knapp=rest<5`) -- die erste Fassung dieser Zeile war reiner Text ohne Farblogik.
      if(rest!=null)teile.push(rest<5?"<span class=\"knapp\">⏱ "+fmtSchussuhr(rest)+"</span>":"⏱ "+fmtSchussuhr(rest));
      if(fsLive.amBall!=null)teile.push("● "+(fsLive.amBall===0?"Heim":"Gast"));
      return teile.join(" · ");
    }
    if(istHockey()){
      const teile=[];
      const pp=hockeyPPInfo();
      if(pp){
        const rest=Math.max(0,pp.rest);
        teile.push("PP "+(pp.seite===0?"Heim":"Gast")+" "+Math.floor(rest/60)+":"+String(Math.floor(rest%60)).padStart(2,"0")
          +(pp.fuenfDrei?" · 5 GEGEN 3":""));
      }
      teile.push("SOG "+hockeySOG(0)+":"+hockeySOG(1));
      // H4 -- "TORWART RAUS" IN DER KONTEXTZEILE (A, Prio 2, Bauplan Abschnitt 5): T1
      // (hockeyEndphaseSeite/aktualisiereHockeyEndphase) ist gemergt, `fsLive.hockeyEndphase`
      // traegt die zurueckliegende Seite schon -- "sichtbar ist heute nur, dass eine Figur
      // zur Bank faehrt" (Bauplan-Befund). Reine Lesung desselben Felds, in Teamfarbe der
      // Seite, die den Torwart gezogen hat.
      if(fsLive.hockeyEndphase!=null)
        teile.push("<span class=\"torwartraus "+(fsLive.hockeyEndphase===0?"l":"r")+"\">TORWART RAUS</span>");
      return teile.join(" · ");
    }
    // KICKOFF-DEGRADIERUNG (football-kickoff-slot-plan-14-10.md Schritt 4, offener
    // Risikopunkt aus Plan Abschnitt 3.1: "unverifiziert, ob die Down-&-Distance-Anzeige
    // waehrend eines Kickoffs sauber degradiert"). VORHER zeigte diese Funktion fuer
    // `fsLive.football===null` (der Zustand WAEHREND eines Kickoffs, s. starteKickoff())
    // schon korrekt GAR NICHTS an (der naechste Zweig unten verlangt `fsLive.football`,
    // ohne das faellt die Funktion durch bis zum leeren String ganz unten) — kein Bug, aber
    // auch keine Information: der Betrachter sah nur eine leere Kontextzeile, ohne zu
    // wissen, WARUM. Dieser Zweig ersetzt das "nichts" durch ein ausdrueckliches "Kickoff",
    // exakt das vom Plan vorgeschlagene Degradierungsmuster ("zeigt z.B. 'Kickoff' statt
    // '1st & 10'"), im selben innerHTML-/Klassen-Muster wie `.knapp`/`.torwartraus` oben.
    if(istFootball()&&fsLive.kickoff)return (fsLive.kickoff.seite===0?"▶":"◀")+" Kickoff";
    if(istFootball()&&fsLive.football){
      const ORD=["1st","2nd","3rd","4th"];
      const fb=fsLive.football;
      const downText=feldIsoCfg()?feldIsoDownText(fb):(ORD[fb.down-1]||fb.down+".")+" & "+fb.toGo;
      // 3RD-DOWN-HERVORHEBUNG (Klasse-A-Slice, football-kickoff-slot-plan-14-10.md Schritt
      // 1, K5-Konzept Abschnitt 3.2: "Der 3. Versuch wird nicht als Wendepunkt erzaehlt" —
      // dieselbe Stelle, dasselbe innerHTML-/Klassen-Muster wie `.knapp`/`.torwartraus`
      // oben, reine Lesung von `fb.down`, kein neuer Zustand, keine Wirkung auf
      // Down/Distance/Playcall selbst.
      const downHtml=fb.down===3?"<span class=\"football3rd\">"+downText+"</span>":downText;
      return (fb.side===0?"▶":"◀")+" "+downHtml;
    }
    return "";
  }
  // BROADCAST-BUG: generisches HUD-Overlay ueber der Leinwand (Abschnitt 3 derselben
  // Recherche), aufgerufen am Ende von updateHud()/updateHudBahn()/updateHudBuehne()/
  // updateHudFeldspiel() -- also NACHDEM diese Funktionen #tnameL/#tnameR/#score/#clock
  // bereits disziplinspezifisch beschrieben haben. Liest deshalb nur, was #scoreline in
  // genau diesem Moment schon zeigt (Abschnitt 3.5: "Wiederholung derselben Zahl, kein
  // Ersatz fuer .scoreline") -- eine einzige Fuellfunktion fuer alle vier Chassis statt
  // vier eigener, weil die zugrundeliegenden Elemente bei allen vieren dieselben sind.
  // Ausgeblendet nach Spielende (ausser im Endstand-Nachlauf) und im Pod.
  //
  // Q1-ERWEITERUNG (27.09.): Feldspiel bekommt zusaetzlich eine zweite Zeile unter Score/Uhr
  // (Periode+Restzeit abwaerts, Ballbesitz/PP/SOG, s. feldspielKontextZusatz oben) sowie die
  // Score-Ziffer der fuehrenden Seite in ihrer Teamfarbe plus einen kurzen Fuehrungswechsel-
  // Blitz (`.wechsel`, 0,6 s) -- beides reine Lesung von #score/fsLive, kein neuer rr()-Pfad.
  // Fuer alle anderen Chassis (Kampf/Bahn/Buehne) bleibt die Mitte unveraendert Score · Uhr.
  //
  // KOPFLEISTE MIT LEBENS-PIPS UND UEBERZAHL (K2, Broadcast-Optik-Recherche 27.09.,
  // Abschnitt 3): der Score-Bug bekommt je Seite eine Reihe Pips, einen je Kaempfer --
  // voll in Teamfarbe = lebt, grau = liegt (Mini-DM/Battlefield: dauerhaft ausgeschieden,
  // kein Respawn), grau mit Punkt = wartet auf Respawn (nur TDM, s. downBis). Dazu in der
  // Mitte, wenn die Zahl der Lebenden ungleich ist, die Ueberzahl-Kennung "4 : 3" in der
  // Farbe der Seite mit mehr Lebenden -- die CS-Scorebar-Konvention. Nachgemessen im
  // Konzeptreview wirkt Ueberzahl im Eliminationsformat quadratisch (Lanchester,
  // arena-minigames-opus-konzeptreview-26-09.md 2.6); heute sieht man sie nur, wenn man
  // die Figuren auf der Leinwand selbst abzaehlt.
  // KLASSE A: liest ausschliesslich u.side/u.down/u.downBis und live(), die
  // schalteAus()/reviveUnit() ohnehin fuer die Wertung fuehren, schreibt nichts zurueck.
  // Nur fuer die drei Kampf-Disziplinen (istKampfDisc) -- Feldspiel/Buehne/Bahn haben
  // eigene Chassis/Arrays, U/live() waeren dort bedeutungslos oder stammten vom zuletzt
  // gebauten Kampf (dieselbe Ausschluss-Logik, die renderReset() fuer die Mini-DM-FFA-
  // Umschaltung schon benutzt: !istFeldspiel&&!istBuehne&&!istBahn). Fuer Mini-DM (die
  // klassische .scoreline/.arenaraum bleibt dort ohnehin per CSS ausgeblendet, s.
  // renderReset()) wird zwar noch gerechnet, aber nichts sichtbar.
  //
  // MERGE (27.09.): Q1 (istFs) und K2 (istKampfDisc) schliessen sich gegenseitig aus --
  // ein Chassis ist nie beides -- deshalb haengen beide Zweige unten dieselbe DOM-Node
  // (mitte) unabhaengig voneinander per appendChild an, keiner ueberschreibt den anderen.
  // H3 -- TORLICHT (Hockey, A, Prio 2, Bauplan Abschnitt 5): "rote Lampe hinter dem
  // getroffenen Tor, 1,5s pulsierend, plus Bandenblitz in Teamfarbe des Schuetzen" --
  // reiner Wandzeit-Timer (jetztMs(), dasselbe Muster wie bbugWechselTimer oben/unten:
  // ein Fuehrungswechsel-Blitz laeuft schon genauso ueber Wandzeit statt Sim-Ticks), KEIN
  // Simulationszustand. `hkTorlichtGesehen` merkt sich, wie viele fsZuege-Eintraege diese
  // Anzeige schon ausgewertet hat -- gelesen und geschrieben AUSSCHLIESSLICH im Zeichenpfad
  // (eisflaeche(), unten), nie in stepSim/loeseHockeySchuss. Ein Spielneustart mit kuerzerem
  // Protokoll (fsZeiger < hkTorlichtGesehen) setzt den Zaehler von selbst zurueck, ohne an
  // jede der bestehenden fsZuege=[]-Reset-Stellen einen weiteren Reset anhaengen zu muessen.
  let bbugLetzteFuehrung=null, bbugWechselTimer=null,
    hkTorlichtSeite=null, hkTorlichtBisMs=0, hkTorlichtGesehen=0,
    bbugLetzterScoreTxt=null;
  // ANZEIGE-CACHE DES SCORE-BUGS (Performance-Review 16.11.): aktualisiereBbug() lief je Bild und
  // schrieb #bbugL/#bbugR/#bbugMitte jedes Mal neu (innerHTML/Knotenneubau, Layout-Invalidierung).
  // Jetzt wird der fertige HTML-Text je Zone gemerkt und nur bei Aenderung ins DOM geschrieben --
  // der Inhalt im DOM ist danach bytegleich zu vorher. reset() setzt die Merker zurueck.
  let bbugLetztL=null, bbugLetztR=null, bbugLetztMitte=null, bbugTmp=null;
  function aktualisiereBbug(){
    const bug=document.getElementById("bbug");
    if(!bug)return;
    // ENDSTAND-NACHLAUF (2.6): waehrend der 3,5 s zwischen Schlusspfiff und Endstand-Overlay
    // bleibt der Bug mit dem Endstand stehen -- sonst verschwaende der Score im Moment des
    // Pfiffs und der Nachlauf zeigte eine Szene ohne Ergebnis.
    // POD (02.11.): der Bug kennt nur Heim/Gast — im Vier-Team-FFA uebernimmt die Tafel auf der
    // Leinwand (zeichneBfPodTafel) Namen, Stand und Uhr.
    bug.hidden=(!!done&&!endstandNachlauf)||bfPodAktiv();
    if(bahnPodAnzeigeAktiv())bug.hidden=true; // Bahn-Pod: dieselbe Rolle hat zeichneBahnPodTafel
    if(bug.hidden){
      // B2: das Lauf-Band haengt lose neben #bbug (eigenes Overlay-Element, s.o.) und
      // wuerde ohne diesen fruehen Reset einen Lauf vom Schlusspfiff bis in den
      // Endstand-Bildschirm hinein stehen lassen.
      const laufWeg=document.getElementById("bbugLauf");
      if(laufWeg)laufWeg.hidden=true;
      return;
    }
    const zeile=(tnameId)=>{
      const wrap=document.getElementById(tnameId);
      if(!wrap)return "";
      const name=(wrap.firstChild&&wrap.firstChild.nodeType===3?wrap.firstChild.nodeValue:"").trim();
      const em=wrap.querySelector("em");
      let html="<b>"+name+"</b>";
      if(em){const zusatz=em.textContent.trim();if(zusatz)html+="<small>"+zusatz+"</small>";}
      return html;
    };
    const txt=(id)=>{const e=document.getElementById(id);return e?e.textContent.trim():"";};
    const istKampfDisc=!istFeldspiel(disc)&&!istBuehne(disc)&&!istBahn(disc);
    const pipsHtml=(side)=>{
      if(!istKampfDisc)return "";
      const g=U.filter(u=>u.side===side);
      if(!g.length)return "";
      const punkte=g.map(u=>{
        if(!u.down)return "<i class=\"pip an\"></i>";
        if(disc==="tdm"&&u.downBis!=null)return "<i class=\"pip wartet\"></i>";
        return "<i class=\"pip aus\"></i>";
      }).join("");
      return "<span class=\"pips\">"+punkte+"</span>";
    };
    const bl=document.getElementById("bbugL"),br=document.getElementById("bbugR"),
      mitte=document.getElementById("bbugMitte");
    // C2: Wappen vor dem Namen -- bbugWappenHtml() cached das Ergebnis
    // selbst (s. dort), aktualisiereBbug() ruft es trotz des 60x/Sekunde-Takts hier also
    // unbesorgt bei jedem Tick auf.
    // WETTESSEN (Uebersichts-Paket 03.11., PR 1, Zone A): der Teamstand steht in der Einheit des
    // Tages IN DEN SEITENKAESTEN (wettessenBugStandHtml()), die Mitte traegt nur die Uhr und
    // darunter klein die Minute -- so sieht der Bug aus wie die Skizze des Konzepts, und der
    // Stand steht nirgends doppelt.
    const wett=istBuehne(disc)&&!!BB().wettessen;
    if(bl){ const h=(wett?wettessenBugStandHtml(0):"")+bbugWappenHtml(0)+zeile("tnameL")+pipsHtml(0); if(h!==bbugLetztL){ bbugLetztL=h; bl.innerHTML=h; } }
    if(br){ const h=(wett?wettessenBugStandHtml(1):"")+bbugWappenHtml(1)+zeile("tnameR")+pipsHtml(1); if(h!==bbugLetztR){ bbugLetztR=h; br.innerHTML=h; } }
    if(mitte){
      // Die Mitte wird wie bisher bei jedem Aufruf frisch aufgebaut, aber ABGELOEST vom Dokument in
      // einem Fragment und nur dann eingehaengt, wenn ihr HTML sich geaendert hat.
      const mitteReal=mitte;
      if(!bbugTmp)bbugTmp=document.createElement("div");
      const mitteBau=document.createDocumentFragment();
      const scoreTxt=wett?"":txt("score"), istFs=istFeldspiel(disc);
      let fuehrend=null;
      if(istFs&&scoreTxt){
        const m=scoreTxt.match(/^(\d+)\s*:\s*(\d+)$/);
        if(m){const a=+m[1],b=+m[2]; fuehrend=a===b?null:(a>b?0:1);}
      }
      if(scoreTxt){
        const scoreEl=document.createElement("b");
        scoreEl.textContent=scoreTxt;
        if(fuehrend!=null)scoreEl.style.color="var(--"+(fuehrend===0?"home":"away")+")";
        // C2 -- ZIFFERN-ROLL (Abschnitt 4, C2, zweiter Teil): die alte Ziffer rollt nach
        // oben raus, die neue von unten rein, reines CSS (`.ziffernroll`-Keyframe), 200ms.
        // `mitte` wird HIER OHNEHIN JEDEN TICK neu aufgebaut (s. `mitte.textContent=""`
        // zwei Zeilen darueber) -- die Klasse kommt deshalb nur auf einen frischen Knoten,
        // genau in dem einen Tick, in dem sich der Text wirklich aendert (Vergleich mit
        // `bbugLetzterScoreTxt`); in jedem anderen Tick entsteht derselbe Knoten ohne
        // Klasse, keine Animation spielt erneut.
        if(bbugLetzterScoreTxt!=null&&scoreTxt!==bbugLetzterScoreTxt)scoreEl.classList.add("ziffernroll");
        mitteBau.appendChild(scoreEl);
      }
      bbugLetzterScoreTxt=scoreTxt||bbugLetzterScoreTxt;
      const clockTxt=txt("clock");
      if(clockTxt){
        if(scoreTxt)mitteBau.appendChild(document.createTextNode(" · "));
        if(wett){ const uhr=document.createElement("b"); uhr.textContent=clockTxt; mitteBau.appendChild(uhr); }
        else mitteBau.appendChild(document.createTextNode(clockTxt));
      }
      // Mauersturm (65-07): Einheit, Durchgang und Fuehrung unter dem Stand
      if(bahnMauersturmAktiv&&disc==="climbing"){ const klein=document.createElement("small"); klein.textContent=mwbBugZeile(); mitteBau.appendChild(klein); }
      if(wett){
        const klein=document.createElement("small");
        klein.textContent=wettessenMinuteText();
        mitteBau.appendChild(klein);
      }
      // FECHTEN AUF DER PLANKE: die Zahl oben zaehlt die Gefechte, in denen ein Team gerade vorn liegt -- das steht jetzt dabei
      if(scoreTxt&&typeof fechtIsoAktiv==="function"&&fechtIsoAktiv()&&!wmAnders(buehneDisc)){
        const klein=document.createElement("small");
        klein.textContent=done?"Gefechte gewonnen":"Gefechte vorn";
        mitteBau.appendChild(klein);
      }
      if(istFs){
        if(fuehrend!=null&&bbugLetzteFuehrung!=null&&fuehrend!==bbugLetzteFuehrung){
          mitte.classList.add("wechsel");
          clearTimeout(bbugWechselTimer);
          bbugWechselTimer=setTimeout(()=>mitte.classList.remove("wechsel"),600);
        }
        bbugLetzteFuehrung=fuehrend;
        // EIN-UHR-REDUKTION (Broadcast-Audit Runde 2, Punkt 10, 30.09.): hier stand bislang
        // ZUSAETZLICH `feldspielRestzeitAbwaerts()` ("Q3 · 4:12") -- exakt dieselbe Periodenuhr,
        // die `clockTxt` (aus #clock, s. updateHudFeldspiel()) zwei Zeilen darueber JETZT SCHON
        // in der Bug-Hauptzeile zeigt ("9 : 6 · Q3 · 4:12"). Diese kleine Zeile bleibt nur noch
        // fuer den disziplineigenen ZUSATZ (Shot-Clock/Powerplay/Down & Distance) -- ohne die
        // Wiederholung der Uhr.
        const zusatz=feldspielKontextZusatz();
        if(zusatz){
          const klein=document.createElement("small");
          // innerHTML statt textContent (Nachtrag 27.09.): feldspielKontextZusatz() kann fuer
          // Basketball unter 5s einen <span class="knapp"> einstreuen (Rotfaerbung wie die
          // Canvas-Ziffernbox, s. dort). `zusatz` besteht sonst nur aus festen Labels und
          // Zahlen, nie aus Spieler-/Team-Text -- unbedenklich fuer innerHTML.
          klein.innerHTML=zusatz;
          mitteBau.appendChild(klein);
        }
      }
      if(istKampfDisc){
        const nL=live(0).length,nR=live(1).length;
        if(nL!==nR){
          const seite=nL>nR?"l":"r";
          const ueb=document.createElement("small");
          ueb.className="ueberzahl "+seite;
          // F1-BROADCAST-AUDIT RUNDE 2 (30.09.), PUNKT 3: stand bisher als "groesser :
          // kleiner" (Math.max/Math.min) -- gegenlaeufig zur Kaderleiste direkt darunter
          // (renderKader()s kmitte), die schon immer in Seitenreihenfolge zaehlt. Jetzt
          // dieselbe Reihenfolge wie dort: wer vorn liegt, sagt weiterhin die Farbe (Klasse
          // "l"/"r" unten), nicht mehr die Ziffernreihenfolge.
          // S3 (TDM-Broadcast-Paket, 07.10., Plan Abschnitt 3/4, Audit-Punkt 3 "Ueberzahl im
          // Bug in Seitenreihenfolge ('5 v 6')"): "Lebende 5 : 6" war ein zweites "a : b" im
          // selben Format wie der Stand direkt darueber, obwohl es eine andere Groesse zeigt
          // (seit S2 zeigt die Kaderleiste dieselbe Zahl wie #score, nicht mehr "Lebende"). "v"
          // statt ":" haelt den Doppelpunkt dem Stand vorbehalten.
          ueb.textContent=nL+" v "+nR;
          mitteBau.appendChild(ueb);
        }
        // K6 -- KONTROLLPUNKT KLEIN IM SCORE-BUG (Broadcast-Optik-Recherche 27.09.,
        // Abschnitt 3/K6, P3, nur Battlefield). Bewusst KLEIN: die Domination entscheidet
        // laut Konzeptreview 0 von 120 gemessenen Spielen (Leitplanke 0.1 Punkt 5) -- eine
        // grosse Grafik wuerde dem Punkt eine Bedeutung vortaeuschen, die er nicht hat.
        // #kpzeile/#kpscore (ARENA-ZEIT-FIX, weiter unten in updateHud()) zeigen KP.punkte
        // bereits unter der Kopfzeile; das hier ist dieselbe Zahl, nur zusaetzlich im
        // Broadcast-Bug, mit Besitzer-Farbpunkt und Eroberungsring (dieselben Felder wie
        // zeichneKontrollpunkt() auf der Leinwand: KP.besitz/.punkte/.fortschritt/
        // .erobertVon). Reine Anzeige, kein Ruecklesen.
        if(disc==="battlefield"&&KP){
          const kpz=document.createElement("small");
          kpz.className="kpbug";
          // DREI ORTE (27.10.): ein Farbpunkt je Ort (Nord, Mitte, Sued), sonst wie vorher.
          for(const o of KP.orte){
            const punkt=document.createElement("i");
            punkt.className="kpbugpunkt"+(o.besitz!=null?" "+(o.besitz===0?"l":"r"):"");
            punkt.title=o.name;
            if(o.erobertVon!=null)
              punkt.style.setProperty("--anteil",Math.round(o.fortschritt*100)+"%");
            kpz.appendChild(punkt);
          }
          kpz.appendChild(document.createTextNode(
            "KP "+Math.round(KP.punkte[0])+":"+Math.round(KP.punkte[1])));
          mitteBau.appendChild(kpz);
        }
      }
      bbugTmp.textContent=""; bbugTmp.appendChild(mitteBau);
      const mitteHtml=bbugTmp.innerHTML;
      if(mitteHtml!==bbugLetztMitte){
        bbugLetztMitte=mitteHtml;
        mitteReal.textContent="";
        // Schnappschuss statt `while(firstChild)`: im Node-Motor (Leerlauf-Knoten) ist firstChild immer
        // "da" -> Endlosschleife (CI-Timeout arena-node-runner); im echten DOM gleichwertig.
        Array.from(bbugTmp.childNodes).forEach(k=>mitteReal.appendChild(k));
      } else bbugTmp.textContent="";
    }
    // B2 -- "LAUF"-GRAFIK (Basketball, A, Prio 2, Bauplan Abschnitt 4): eigenes Band unter
    // dem Bug, reine Lesung von basketballLaufInfo() (die ihrerseits nur fsZuege liest,
    // kein rr()). Sichtbar nur waehrend eine Seite gerade >= 8 Punkte in Folge erzielt.
    const laufEl=document.getElementById("bbugLauf");
    if(laufEl){
      const lauf=feldspielDisc==="basketball"?basketballLaufInfo():null;
      laufEl.hidden=!lauf;
      if(lauf){
        laufEl.className="bbuglauf "+(lauf.seite===0?"l":"r");
        laufEl.textContent=lauf.punkte+":0-LAUF "+(lauf.seite===0?"HEIM":"GAST");
      }
    }
  }

  function updateHudFeldspiel(){
    if(HS&&feldspielDisc==="hockey"){ hsUpdateHud(); return; } // HOCKEY-SHOOTOUT (29.11.)
    if(BD&&feldspielDisc==="basketball"){ bdUpdateHud(); return; } // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(GF&&feldspielDisc==="football"){ gfUpdateHud(); return; } // FOOTBALL-GOAL-LINE-STAND (30.11.)
    // UHR-ANGLEICHUNG + EIN-UHR-REDUKTION (Broadcast-Audit Runde 2, Punkt 10, 30.09.): hier
    // stand bisher eine rohe, hochzaehlende `fsT`-Uhr, WAEHREND der Score-Bug direkt darunter
    // (aktualisiereBbug(), `feldspielRestzeitAbwaerts()`) bereits eine zweite, periodenbasierte
    // Countdown-Uhr zeigte -- "Feldspiel zeigt eine hochzaehlende Gesamtuhr PLUS eine
    // Periodenuhr ('Q3 · 0:00') gleichzeitig" (Audit-Fund). Die Periodenuhr ist die
    // Fernseh-uebliche Anzeige (Q3/Drittel + Restzeit statt einer nackten Gesamtsekundenzahl)
    // und war schon korrekt zeitFaktor-skaliert bzw. wird das mit derselben Aenderung an
    // `feldspielRestzeitAbwaerts()` jetzt auch -- sie wird hier zur EINZIGEN Hauptanzeige;
    // die Kopie im Bug (weiter unten in dieser Funktion) faellt weg, s. dortigen Kommentar.
    const periodentext=feldspielRestzeitAbwaerts();
    if(periodentext){
      document.getElementById("clock").textContent=periodentext;
    } else {
      // Fallback nur fuer den unwahrscheinlichen Fall, dass LIVE()/fsLive noch nicht steht
      // (z.B. ein Frame waehrend eines Discipline-Wechsels) -- dieselbe Skalierung wie oben,
      // ohne Perioden-Label.
      const fsTAnzeige=fsT*zeitFaktor();
      document.getElementById("clock").textContent=
        Math.floor(fsTAnzeige/60)+":"+String(Math.floor(fsTAnzeige%60)).padStart(2,"0");
    }
    // "BEREIT" VOR DEM ANPFIFF (Broadcast-Audit Runde 2, Punkt 12, 30.09.): vorher stand
    // hier schon "läuft", bevor überhaupt ein einziger Frame simuliert wurde — `running`
    // wird erst durch den Play-Klick wahr (s. dortiger Listener).
    document.getElementById("phase").textContent=done?"beendet":(running?"läuft"+anzeigeBremseWort():"bereit");
    // Fable-Playtest (25.08.): der Play-Button blieb nach Spielende auf "Pause" stehen,
    // weil nur ein Klick seinen Text setzt (Zeile ~8417) — anders als im Kampf, wo
    // finish() ihn beim automatischen Ende auf "Vorbei" umstellt.
    if(done)document.getElementById("play").textContent="Vorbei";
    // Beschriftungen wie im Kampf passen hier nicht — es gibt kein
    // Sudden Death und niemand ist "im Kampf". Buehne (Zeile ~4303) und Bahn (Zeile ~6778)
    // tauschen dieselben zwei geteilten Elemente schon fuer ihren Kontext; Feldspiel hatte
    // das nie bekommen, deshalb blieb die Kampf-Beschriftung auch bei Basketball stehen.
    const sd=document.querySelector(".hpbars .sd");
    if(sd)sd.textContent=FB().label+" — Live-Spielstand";
    // Nicht kumulativ ersetzen (Fund beim Regressionscheck): "im Kampf" existiert nach
    // dem ersten Treffer nicht mehr im DOM, ein zweiter Feldspiel-Besuch faende also
    // nichts mehr zu ersetzen. dataset.origHtml haelt die Vorlage fest, damit jeder
    // Aufruf — auch nach einem Discipline-Wechsel hin und zurueck — vom selben
    // Ausgangstext startet statt vom Ergebnis des letzten Wechsels.
    // OHNE "N SPIELZÜGE" (Broadcast-Audit Runde 2, Punkt 12, 30.09.): `fsZuege` ist eine
    // interne Zaehlgroesse der Simulation, keine Sendungsinformation — die alte Fassung
    // ersetzte hier pauschal "im Kampf" durch "Spielzüge" und zeigte so z.B. "V-W · 24
    // Spielzüge" unter dem Teamnamen. Die Unterzeile faellt fuers Feldspiel jetzt ganz
    // weg, es bleibt nur das Vereinskuerzel (wie es die andere Haelfte des Textes ohnehin
    // schon war). Zwei Faelle, weil das Kuerzel bei L VOR und bei R NACH dem
    // Zaehler/"im Kampf" steht (s. battle-mode.html #tnameL/#tnameR).
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      e.innerHTML=e.dataset.origHtml
        .replace(/\s*·\s*<span id="alive[LR]">\d+<\/span>\s*im Kampf/,"")
        .replace(/<span id="alive[LR]">\d+<\/span>\s*im Kampf\s*·\s*/,"");});
    // Die Live-Zaehlung selbst laeuft unveraendert weiter (Sonden/andere Chassis lesen
    // #aliveL/#aliveR), sie steht nur nicht mehr in der Feldspiel-Sendungsanzeige: die
    // Spans existieren nach dem Ersetzen oben nicht mehr im DOM, deshalb hier ein
    // Null-Guard statt eines direkten Zugriffs.
    // Fable-Fund (Runde 2, 25.08.): die vorige Fassung ersetzte HIER das komplette
    // innerHTML von ".clock small" — dem WRAPPER, der die Live-Spans #clock/#phase
    // selbst enthaelt. Jeder Frame zerstoerte damit genau die Knoten, die zwei Zeilen
    // weiter oben gerade frisch beschrieben wurden, und ersetzte sie durch das beim
    // allerersten Aufruf zwischengespeicherte, seither eingefrorene "0:00"/"bereit" —
    // die Uhr stand fuer die gesamte Partie still. Jetzt ein eigenes Element
    // (#klsuffix) nur fuer das austauschbare Schlusswort, das die Live-Spans nie
    // beruehrt. Nur die Bahn setzt hier "im Ziel"; alles andere bleibt bei "Punkte".
    document.getElementById("klsuffix").textContent="Punkte";
    // Null-Guard: die #aliveL/#aliveR-Spans stehen fuers Feldspiel seit Punkt 12 oben
    // nicht mehr im DOM (die Zeile, die sie enthielt, faellt dort ganz weg) — die
    // Zaehlung selbst laeuft unveraendert mit, nur ohne Sendungsanzeige.
    const aliveL=document.getElementById("aliveL"), aliveR=document.getElementById("aliveR");
    if(aliveL)aliveL.textContent=String(fsZuege.slice(0,fsZeiger).filter(e=>e.seite===0).length);
    if(aliveR)aliveR.textContent=String(fsZuege.slice(0,fsZeiger).filter(e=>e.seite===1).length);
    // GEPRUEFT, F1-BROADCAST-AUDIT RUNDE 2 (30.09.), PUNKT 1: hier stand bis dahin
    // `fsBisher().team` -- eine Nachzaehlung aus dem Enthuellungs-Log `fsZuege` (noch aus
    // der Zeit des "vorab durchgerechneten" Modells, das seit Footballs Live-Migration
    // (03.09.) fuer KEIN Feldspiel-Chassis mehr existiert, s. fsBisher()-Kommentar). Football
    // haengt fuer jeden erfolgreichen Extra-Punkt zwar `fsPunkte` hoch (footballDownWeiter(),
    // "if(rr()<...xpQuote){ fsPunkte[...]+=1 ..."), ruft dafuer aber NIE logZug() auf -- die
    // TD-6-Punkte werden geloggt, der separate XP-Punkt nicht. `fsBisher().team` blieb dadurch
    // je erfolgreichem Extra-Punkt einen Punkt hinter dem echten Ergebnis zurueck (9:6 statt
    // 10:7), waehrend Ticker/Viertel-Callouts/finish() (Z. ~9890/9967/12130) schon immer
    // `fsPunkte` direkt lasen -- daher der Widerspruch im Audit.
    // GEKLAERT VOR DEM FIX (Auftrag verlangt das ausdruecklich): `fsPunkte` ist die EINZIGE
    // Groesse, die window.__arena.spieleFeldspiel() nach aussen gibt (weiter unten, "seiten:
    // [fsPunkte[0],fsPunkte[1]]") -- die Wertung/PPS-Ableitung in
    // lib/resolve/battle-mode-arena-team-points.ts liest diesen Rueckgabewert, NIE fsBisher()
    // oder fsZuege. Beide Anzeigequellen sind also reine Anzeige, und `fsPunkte` ist die
    // vollstaendigere -- reine Anzeige-Vereinheitlichung (Klasse A), keine Wertungsfrage:
    // fsZuege/logZug bleiben unangetastet, damit boxscore-/rho-Messungen, die den
    // Enthuellungs-Log lesen (z.B. fuer Vorlagen/Feldwuerfe), bit-identisch bleiben.
    const bisher=fsPunkte;
    document.getElementById("score").textContent=bisher[0]+" : "+bisher[1];
    const maxPkt=Math.max(1,bisher[0],bisher[1]);
    document.getElementById("thpL").style.width=(bisher[0]/maxPkt*100)+"%";
    document.getElementById("thpR").style.width=(bisher[1]/maxPkt*100)+"%";
    // VIERTELPAUSE-OVERLAY AUSBLENDEN/COUNTDOWN. Titel/Untertitel setzt starteViertelpause()
    // einmal beim Einblenden (s. dort); hier laeuft nur die Restsekunden-Anzeige und das
    // automatische Ausblenden — beides an vpSichtbarBis (Wandzeit), bewusst NICHT an
    // fsLive.viertelpause (die Rangtreue-kritische, viel kuerzere Simulationspause ist zu
    // diesem Zeitpunkt oft schon vorbei, s. Kommentar bei vpSichtbarBis). Laeuft einmal je
    // GEZEICHNETEM Frame (requestAnimationFrame), nicht in stepFeldspielLive/stepSim.
    const vp=document.getElementById("viertelpause");
    if(vp&&!vp.hidden){
      const restMs=vpSichtbarBis-jetztMs(); // A0.2: jetztMs() statt performance.now(), s.o.
      if(restMs<=0)vp.hidden=true;
      else{
        const vpZahl=document.getElementById("vpCountdown");
        if(vpZahl)vpZahl.textContent=String(Math.max(1,Math.ceil(restMs/1000)));
      }
    }
    renderWertungTabelle();
    renderKader();
    aktualisiereBbug();
    // ENDSTAND-OVERLAY (Broadcast-Audit Runde 2, Punkt 4, 30.09.): dasselbe Einmal-Melden-
    // Muster wie updateHudBuehne()s `if(done&&!buehneEndeGemeldet)`/updateHudBahn()s
    // `if(done&&!bahnEndeGemeldet)` (s. dort) -- Hockey/Basketball/Football zeigten bislang
    // GAR KEIN Endstand-Overlay (Audit-Fund: "Hockey, Basketball und Football hoeren bei
    // der Schlusssirene mitten im Bild auf ... kein Sieger-Banner, kein Boxscore-Overlay").
    // REIN ADDITIV: `done` wird ausschliesslich von stepFeldspielLive() gesetzt
    // (unveraendert), dieser Zweig LIEST ihn nur, exakt wie beim Kampf/Buehne/Bahn. Die
    // Schlusssirene-Feed-Zeile selbst steht bereits in stepFeldspielLive() (unveraendert,
    // feuert genau einmal beim `done=true`-Uebergang) -- dieser Zweig ergaenzt nur das
    // Overlay, das bislang dazu fehlte.
    // ENDSTAND-NACHLAUF (Feiermomente 2.6, Klasse T, Chris 07.10.): das Overlay kommt erst
    // ENDSTAND_NACHLAUF_MS nach dem Schlusspfiff (s. endstandVormerken() vor loop()).
    if(done&&!fsEndeGemeldet){
      fsEndeGemeldet=true;
      endstandVormerken(renderEndstandFeldspiel,
        fsPunkte[0]>fsPunkte[1]?0:fsPunkte[1]>fsPunkte[0]?1:null);
    }
    endstandNachlaufPruefen();
  }

