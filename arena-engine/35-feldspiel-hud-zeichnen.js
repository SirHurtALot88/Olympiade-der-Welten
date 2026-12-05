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
      const downText=(ORD[fb.down-1]||fb.down+".")+" & "+fb.toGo;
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
  // Sichtbar nur waehrend des laufenden Spiels: weder waehrend des Einlaufs (die
  // #einlauf-Vollflaeche deckt den Bug ohnehin ab) noch nach Spielende.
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
    const einlauf=document.getElementById("einlauf");
    // ENDSTAND-NACHLAUF (2.6): waehrend der 3,5 s zwischen Schlusspfiff und Endstand-Overlay
    // bleibt der Bug mit dem Endstand stehen -- sonst verschwaende der Score im Moment des
    // Pfiffs und der Nachlauf zeigte eine Szene ohne Ergebnis.
    // POD (02.11.): der Bug kennt nur Heim/Gast — im Vier-Team-FFA uebernimmt die Tafel auf der
    // Leinwand (zeichneBfPodTafel) Namen, Stand und Uhr.
    bug.hidden=!!(einlauf&&!einlauf.hidden)||(!!done&&!endstandNachlauf)||bfPodAktiv();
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
    // C2: Wappen vor dem Namen, wie im Einlauf -- bbugWappenHtml() cached das Ergebnis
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
      if(wett){
        const klein=document.createElement("small");
        klein.textContent=wettessenMinuteText();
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

  // Basketball bekommt einen echten Platz — zwei Koerbe, Zonen, Dreierlinien. Die
  // anderen drei Feldspiel-Disziplinen (Football, Hockey, Tennis) teilen sich vorerst
  // den neutralen Platz von vorher; eigene Feldmarkierungen fuer die sind ein eigener
  // Auftrag, keiner, den diese Aenderung nebenbei mitloest.
  // ============================ DIE EISFLAECHE ============================
  // Alle Masse sind aus dem echten Eishockeyfeld (NHL 200x85 Fuss) auf den Canvas
  // uebertragen und nicht freihaendig gewaehlt — das Seitenverhaeltnis 200:85 = 2,35
  // liegt dicht an unseren 1240:470 = 2,64, die Flaeche passt also fast massstabsgetreu.
  // Umgerechnet auf die Spielflaeche zwischen den Banden:
  //   Torlinie      3,7 m von der Bande      -> RINK_TORLINIE_EIN
  //   blaue Linie   17,3 m von der Torlinie   -> BLAU_ABSTAND
  //   Bullykreis    r = 4,5 m                 -> BULLY_RADIUS
  //   Torraum       r = 1,8 m, halbrund       -> TORRAUM_RADIUS
  // Die vier Zonen-Bullypunkte liegen real 6,1 m von der Torlinie und 6,7 m aus der
  // Mitte; genau diese Verhaeltnisse stehen unten.
  //
  // Die Bande ist KEINE Zierde: sie haelt den Puck im Feld (haltePuckImFeld). Was sie
  // heute NICHT tut, ist abprallen — ein freier Puck ist ein ruhender Punkt, kein Koerper
  // mit Geschwindigkeit; die Klemme greift deshalb nur in den seltenen Faellen, in denen
  // ein Abpraller rechnerisch hinter der Bande laenden wuerde (gemessen 0 bis 1 mal je
  // sechs bis zwoelf Spiele). Ein echter Abprall braucht einen bewegten Puck und gehoert
  // in dieselbe Runde wie die Puckgeschwindigkeit. Der Rahmen wird trotzdem koerperhaft
  // gezeichnet, weil das Feld ohne ihn wie Hallenfussball ohne Waende wirkt.
  const RINK=()=>({
    l:W*0.045, r:W*0.955, o:44, u:H-44,
    ecke:64
  });
  function eisRundweg(k,ein){
    const l=k.l+ein, r=k.r-ein, o=k.o+ein, u=k.u-ein, e=Math.max(4,k.ecke-ein);
    ctx.beginPath();
    ctx.moveTo(l+e,o); ctx.lineTo(r-e,o); ctx.quadraticCurveTo(r,o,r,o+e);
    ctx.lineTo(r,u-e); ctx.quadraticCurveTo(r,u,r-e,u);
    ctx.lineTo(l+e,u); ctx.quadraticCurveTo(l,u,l,u-e);
    ctx.lineTo(l,o+e); ctx.quadraticCurveTo(l,o,l+e,o);
    ctx.closePath();
  }
  // TON (Assets 80->100, TON_KATALOG.hockey.publikum, 10.09.): Publikums-Loop, exakt
  // dasselbe Muster wie hebenPublikumAn/tonLoopStart("gewichtheben") bei bodenHeben()
  // und takeshiPublikumAn/tonLoopStart("takeshis-castle") bei bodenTakeshiRoute() --
  // inklusive des N1-Fixes aus Opus-Review PR #879 (Abschnitt 6): reset() setzt
  // hockeyPublikumAn unten explizit zurueck, sonst haelt die Flagge nach dem ersten
  // Reset "schon gestartet" und der Loop kommt im zweiten Hockey-Spiel nie wieder.
  let hockeyPublikumAn=false;
  // H1 -- STRAFBANK-KASTEN (docs/design/broadcast-optik-feldspiel-27-09.md Abschnitt 5,
  // Klasse A, Prio 1): Name + Restzeit-Balken an genau der Stelle, an die ein bestrafter
  // Spieler laengst faehrt (strafbankZiel(u), unveraendert) -- heute nur an der Figur selbst
  // sichtbar, ohne jede Beschriftung. "Grund" (Bauplan-Wunschliste) bleibt bewusst aus: der
  // Motor kennt heute genau einen Strafgrund (verhaengeStrafe() wird nur mit "Bandencheck"
  // aufgerufen) und traegt ihn nirgends am Spieler -- ihn anzuzeigen bräuchte ein neues
  // Datenfeld an u, eine zweite Reason-Kette am Torwart-Objekt vorbei. Name+Countdown+Balken
  // sind die drei Teile, die schon aus u.strafeBis lesbar sind. Reine Zeichnung, kein rr().
  function zeichneStrafbank(){
    for(const seite of [0,1])for(const u of FSTEAM[seite]){
      if(!(u.strafeBis>fsT))continue;
      const z=strafbankZiel(u), rest=u.strafeBis-fsT, farbe=seite===0?css("--home"):css("--away");
      // `strafbankZiel().y` liegt bei RINK().o-22=22 -- knapp ueber der Bande, ausserhalb des
      // Eises, in demselben schmalen Streifen, in dem oben auch der Broadcast-Bug sitzt. Eine
      // Box UEBER dieser Position (wie beim Namenslabel vz=-1) liefe ins Negative und damit aus
      // der Leinwand heraus. Deshalb UNTERHALB, im selben Abstand (44px), den auch die
      // gewoehnlichen Namenslabels benutzen (s. `schrift(...,44*vz,...)` in zeichneFeldspiel) --
      // damit landet die Box sicher im sichtbaren Eis, unter dem Bug.
      const bx=z.x, by=z.y+44;
      ctx.save();
      ctx.fillStyle="rgba(17,24,35,.84)";
      ctx.fillRect(bx-32,by-17,64,34);
      ctx.strokeStyle=farbe;ctx.lineWidth=1.5;ctx.strokeRect(bx-32,by-17,64,34);
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle="#fff";ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText(u.n.length>11?u.n.slice(0,10)+"…":u.n,bx,by-7);
      ctx.fillStyle=rest<=3?"#e2685f":"#c3ccd8";ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText(Math.ceil(rest)+"s",bx,by+5);
      ctx.fillStyle="rgba(255,255,255,.18)";ctx.fillRect(bx-28,by+13,56,3);
      ctx.fillStyle=farbe;ctx.fillRect(bx-28,by+13,56*Math.max(0,Math.min(1,rest/HK_STRAFE_DAUER)),3);
      ctx.restore();
    }
  }
  function eisflaeche(){
    if(!hockeyPublikumAn){ tonLoopStart("hockey"); hockeyPublikumAn=true; }
    const k=RINK();
    // Eis. Ein kalter Verlauf statt einer flachen Flaeche — sonst liest sich die Mitte
    // wie Papier und das Feld verliert jede Tiefe.
    const eis=ctx.createLinearGradient(0,k.o,0,k.u);
    eis.addColorStop(0,"#dce9f2"); eis.addColorStop(0.5,"#eef5fa"); eis.addColorStop(1,"#d3e2ee");
    if(!kulisseSichtbar()){ eisRundweg(k,0); ctx.fillStyle=eis; ctx.fill(); }
    // Bande: aussen der Rahmen, innen die gelbe Kickleiste am Boden — dieselbe Ordnung
    // wie in echt (Plexiglas oben, gelbe Leiste unten).
    ctx.lineWidth=7; ctx.strokeStyle="#f2f4f7"; eisRundweg(k,0); ctx.stroke();
    ctx.lineWidth=2; ctx.strokeStyle="rgba(214,172,54,.85)"; eisRundweg(k,4); ctx.stroke();
    const mitte=(k.o+k.u)/2, breite=k.r-k.l;
    // Die Torlinie IST die x-Position des Tors — nicht eine zweite, daneben gepflegte Zahl.
    const torlinie=(links)=>korbXVon(links?1:0);
    // Die blaue Linie liegt real 17,3 m von der Torlinie bei 3,7 m Abstand zur Bande,
    // also rund 0,3 der Feldlaenge von der Torlinie aus zur Mitte hin.
    const blau=(links)=>links?torlinie(true)+breite*0.27:torlinie(false)-breite*0.27;
    ctx.save();
    eisRundweg(k,3.5); ctx.clip();
    // Rote Mittellinie, breit — sie ist im Eishockey die auffaelligste Linie.
    ctx.strokeStyle="rgba(198,42,48,.85)"; ctx.lineWidth=8;
    ctx.beginPath(); ctx.moveTo(MID,k.o); ctx.lineTo(MID,k.u); ctx.stroke();
    // Zwei blaue Linien.
    ctx.strokeStyle="rgba(38,86,182,.8)"; ctx.lineWidth=8;
    for(const links of [true,false]){
      const x=blau(links);
      ctx.beginPath(); ctx.moveTo(x,k.o); ctx.lineTo(x,k.u); ctx.stroke();
    }
    // Torlinien, duenn und rot.
    ctx.strokeStyle="rgba(198,42,48,.8)"; ctx.lineWidth=2.5;
    for(const links of [true,false]){
      const x=torlinie(links);
      ctx.beginPath(); ctx.moveTo(x,k.o); ctx.lineTo(x,k.u); ctx.stroke();
    }
    ctx.restore();
    // Mittelkreis mit Bullypunkt.
    ctx.strokeStyle="rgba(38,86,182,.65)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(MID,mitte,52,0,6.3); ctx.stroke();
    ctx.fillStyle="rgba(38,86,182,.75)";
    ctx.beginPath(); ctx.arc(MID,mitte,4.5,0,6.3); ctx.fill();
    // Vier Zonen-Bullykreise, rot.
    ctx.strokeStyle="rgba(198,42,48,.55)"; ctx.lineWidth=2;
    for(const links of [true,false])for(const oben of [true,false]){
      const bx=links?torlinie(true)+breite*0.105:torlinie(false)-breite*0.105;
      const by=oben?mitte-(k.u-k.o)*0.28:mitte+(k.u-k.o)*0.28;
      ctx.beginPath(); ctx.arc(bx,by,52,0,6.3); ctx.stroke();
      ctx.fillStyle="rgba(198,42,48,.7)";
      ctx.beginPath(); ctx.arc(bx,by,4.5,0,6.3); ctx.fill();
    }
    // Torraum und Tor. korbXVon() ist dieselbe Referenz, auf die auch der Schuss zielt —
    // getrennte Literale hier waeren genau der Fehler, der beim Basketballkorb schon
    // einmal dazu gefuehrt hat, dass der Wurf das gezeichnete Ziel verfehlte.
    for(const seite of [0,1]){
      const tx=korbXVon(seite), links=tx<MID;
      // Halbrunder blauer Torraum, oeffnet ins Feld.
      ctx.fillStyle="rgba(96,158,214,.35)";
      ctx.beginPath();
      ctx.arc(tx,mitte,34,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:1.5*Math.PI);
      ctx.lineTo(tx,mitte+(links?-34:34));
      ctx.closePath(); ctx.fill();
      zeichneTor(tx,mitte,links);
      // H4 -- LEERES TOR MIT PULSIERENDEM TORRAUM-RAND (A, Prio 2, Bauplan Abschnitt 5):
      // sichtbar machen, WELCHES Tor gerade leer ist -- bislang zeigte nur die zur Bank
      // fahrende Figur das an. Reine Lesung von fsLive.hockeyEndphase (T1, bereits
      // gemergt), kein rr(), kein Schreiben. Wandzeit-Puls wie beim Torlicht unten.
      if(fsLive.hockeyEndphase===seite){
        const puls=0.35+0.35*Math.sin(jetztMs()/140);
        ctx.save();
        ctx.globalAlpha=puls; ctx.strokeStyle="#ffd23f"; ctx.lineWidth=4;
        ctx.beginPath();
        ctx.arc(tx,mitte,38,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:1.5*Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    }
    // H3 -- TORLICHT (A, Prio 2, Bauplan Abschnitt 5): "rote Lampe hinter dem getroffenen
    // Tor, 1,5s pulsierend, plus Bandenblitz in Teamfarbe des Schuetzen". Erkennung ueber
    // neue fsZuege-Eintraege seit dem letzten Zeichnen (s. hkTorlicht*-Deklaration weiter
    // oben) -- reine Lesung, ausschliesslich Wandzeit (jetztMs()), kein rr().
    if(fsZeiger<hkTorlichtGesehen)hkTorlichtGesehen=0; // neues Spiel, kuerzeres Protokoll
    for(let i=hkTorlichtGesehen;i<fsZeiger;i++){
      if(fsZuege[i].art==="treffer"){ hkTorlichtSeite=fsZuege[i].seite; hkTorlichtBisMs=jetztMs()+1500; }
    }
    hkTorlichtGesehen=fsZeiger;
    if(hkTorlichtSeite!=null&&jetztMs()<hkTorlichtBisMs){
      const tlX=korbXVon(hkTorlichtSeite), tlLinks=tlX<MID;
      const lampeX=tlLinks?tlX-TOR_TIEFE-10:tlX+TOR_TIEFE+10;
      const puls=0.55+0.45*Math.sin(jetztMs()/90);
      ctx.save();
      ctx.globalAlpha=puls; ctx.fillStyle="#ff2d2d";
      ctx.beginPath(); ctx.arc(lampeX,mitte,9,0,6.3); ctx.fill();
      ctx.globalAlpha=puls*0.5;
      ctx.beginPath(); ctx.arc(lampeX,mitte,16,0,6.3); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha=puls*0.6; ctx.strokeStyle=css(hkTorlichtSeite===0?"--home":"--away");
      ctx.lineWidth=10; eisRundweg(k,0); ctx.stroke();
      ctx.restore();
    }
    // H1 -- UEBERZAHL-UHR AUF DEM EIS (docs/design/broadcast-optik-feldspiel-27-09.md
    // Abschnitt 5, Klasse A, Prio 1 = Review-T0; SMT-Vorbild "Power Play Clock"): eine
    // halbtransparente Kreisuhr in der Angriffszone der Ueberzahl-Mannschaft, ablaufender
    // Ring + Restsekunden. HIER gezeichnet -- nach der Flaeche/den Linien, VOR den Spielern
    // (eisflaeche() laeuft komplett vor der Spieler-Schleife in zeichneFeldspiel), genau wie
    // im Bauplan gefordert. Reine Lesung von hockeyPPInfo() (u.strafeBis/fsT), kein rr().
    const pp=hockeyPPInfo();
    if(pp){
      const linksSeite=pp.seite===1;
      const zx=linksSeite?torlinie(true)+breite*0.16:torlinie(false)-breite*0.16;
      const frac=Math.max(0,Math.min(1,pp.rest/HK_STRAFE_DAUER));
      const farbe=pp.seite===0?css("--home"):css("--away");
      ctx.save();
      ctx.globalAlpha=0.24; ctx.fillStyle=farbe;
      ctx.beginPath(); ctx.arc(zx,mitte,30,0,6.3); ctx.fill();
      ctx.globalAlpha=1; ctx.lineWidth=5; ctx.strokeStyle=farbe;
      ctx.beginPath(); ctx.arc(zx,mitte,30,-Math.PI/2,-Math.PI/2+frac*Math.PI*2); ctx.stroke();
      ctx.fillStyle="#182028"; ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(String(Math.ceil(pp.rest)),zx,mitte+1);
      ctx.restore();
    }
  }
  // Das Tor in Draufsicht: zwei rote Pfosten, die Querlatte zur Bande hin, dazwischen das
  // Netz. TOR_HALBHOEHE ist die halbe Torbreite in Canvas-Pixeln und heute eine reine
  // ZEICHEN-Angabe: die Schussaufloesung wuerfelt ihren Ausgang und liest keine Geometrie
  // des Tors. Sobald sie das tut (Winkelmodell, Plan-Schritt 4), ist das hier die eine
  // Zahl, die beide benutzen.
  const TOR_HALBHOEHE=26;
  const TOR_TIEFE=17;
  function zeichneTor(tx,my,links){
    const hinten=links?tx-TOR_TIEFE:tx+TOR_TIEFE;
    ctx.save();
    // Netz
    ctx.fillStyle="rgba(250,250,252,.55)";
    ctx.fillRect(Math.min(tx,hinten),my-TOR_HALBHOEHE,TOR_TIEFE,TOR_HALBHOEHE*2);
    ctx.strokeStyle="rgba(120,132,148,.55)"; ctx.lineWidth=1;
    for(let i=1;i<4;i++){
      const y=my-TOR_HALBHOEHE+i*(TOR_HALBHOEHE*2/4);
      ctx.beginPath(); ctx.moveTo(Math.min(tx,hinten),y); ctx.lineTo(Math.min(tx,hinten)+TOR_TIEFE,y); ctx.stroke();
    }
    // Pfosten und Querlatte
    ctx.strokeStyle="#c62a30"; ctx.lineWidth=3.5; ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(tx,my-TOR_HALBHOEHE); ctx.lineTo(hinten,my-TOR_HALBHOEHE);
    ctx.lineTo(hinten,my+TOR_HALBHOEHE); ctx.lineTo(tx,my+TOR_HALBHOEHE);
    ctx.stroke();
    ctx.restore();
  }

  function bodenFeldspiel(){
    // TON (Assets 80->100, TON_KATALOG.hockey.publikum): Publikums-Loop beenden, falls wir
    // GERADE von Hockey herkommen (s. eisflaeche() unten) und jetzt eine andere Feldspiel-
    // Disziplin zeichnen, ohne dass zwischendurch reset() lief — dasselbe Bookkeeping wie
    // bodenBuehne() fuer hebenPublikumAn bzw. bodenSpurt() fuer takeshiPublikumAn.
    if(feldspielDisc!=="hockey"&&hockeyPublikumAn){ tonLoopStop(); hockeyPublikumAn=false; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Basketball bekommt
    // Tribuene und Belag (Parkett bzw. Streetcourt) der PixelLab-Szene; das Feld liegt in der Kulisse
    // genau auf W*0.06..W*0.94 x 60..H-60. Ersetzt Verlauf, Zuschauer-Sprites und Parkett-Kachel;
    // Linien, Zonen und Koerbe zeichnet der Motor weiter. Football (Batch 5): Belag im Feld
    // W*0.04..W*0.96 x 50..H-50, Yard-Linien/Zahlen vom Motor. Hockey (Batch 5): Eis der Szene im
    // RINK-Rundweg, eisflaeche() laesst dann nur seine Eisfuellung weg.
    const mitKulisse=kulisseZeichnen();
    const g=ctx.createLinearGradient(0,0,0,H);
    // Ausserhalb der Spielflaeche: Rasenton fuer die Feldsportarten, kalte Halle fuer
    // das Eis. Ein gruener Rand um eine Eisflaeche liest sich sofort falsch.
    if(feldspielDisc==="hockey"){ g.addColorStop(0,"#141c26"); g.addColorStop(1,"#0d141c"); }
    else { g.addColorStop(0,"#1c2e1e"); g.addColorStop(1,"#152418"); }
    if(!mitKulisse){ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
    if(feldspielDisc==="football"){
      // Ein echtes Football-Feld: zwei Endzonen, Yard-Linien alle 10 %, Mittellinie
      // betont — zeichnerisch sogar einfacher als der Basketball-Court, weil es nur
      // Geraden sind. Keine Torstangen (waeren am Canvas-Rand kaum lesbar); die
      // Endzonen-Fuellung allein macht das Feld schon eindeutig als Football statt
      // Fussball erkennbar. Spielrichtung LINKS↔RECHTS entlang W (der langen
      // Canvas-Achse), die Seitenlinien liegen auf H — wie ein echtes Feld im TV, nicht
      // hochkant in einen 1240×470-Canvas gepresst.
      ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=2;
      ctx.strokeRect(W*0.04,50,W*0.92,H-100);
      ctx.fillStyle="rgba(255,255,255,.07)";
      ctx.fillRect(W*0.04,50,W*0.09,H-100);
      ctx.fillRect(W*0.87,50,W*0.09,H-100);
      ctx.strokeStyle="rgba(255,255,255,.28)";ctx.lineWidth=1;
      for(let i=1;i<10;i++){
        const x=W*0.13+W*0.74*(i/10);
        ctx.beginPath();ctx.moveTo(x,50);ctx.lineTo(x,H-50);ctx.stroke();
      }
      ctx.strokeStyle="rgba(255,255,255,.55)";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(W/2,50);ctx.lineTo(W/2,H-50);ctx.stroke();
      // YARD-ZAHLEN (Chris' Fund, 06.09.: "die yard linien und zahlen fehlen komplett" —
      // die Linien standen schon, die ZAHLEN nie; hier genuin nachgebaut, kein Verdrahtungs-
      // fehler). Reale NFL-Zaehlweise: von jeder Torlinie aufsteigend bis 50 (Mittellinie),
      // dann wieder absteigend — an jeder der neun Zehn-Yard-Linien einmal nah an jeder
      // Seitenlinie, spiegelbildlich fuer beide Blickrichtungen (kein Rotationsaufwand fuer
      // eine reine Draufsicht noetig, beide Teams lesen dieselbe liegende Zahl).
      ctx.save();
      ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle="rgba(255,255,255,.45)";
      for(let i=1;i<10;i++){
        const x=W*0.13+W*0.74*(i/10);
        const yardWert=i<=5?i*10:100-i*10; // 10,20,30,40,50,40,30,20,10
        ctx.fillText(String(yardWert),x,50+18);
        ctx.fillText(String(yardWert),x,H-50-18);
      }
      ctx.restore();
      return;
    }
    if(feldspielDisc==="hockey"){ eisflaeche(); return; }
    if(feldspielDisc!=="basketball"){
      ctx.strokeStyle="rgba(255,255,255,.14)";ctx.lineWidth=2;
      ctx.strokeRect(60,H*0.10,W-120,H*0.80);
      ctx.beginPath();ctx.moveTo(MID,H*0.10);ctx.lineTo(MID,H*0.90);ctx.stroke();
      ctx.beginPath();ctx.arc(MID,H/2,44,0,6.3);ctx.stroke();
      for(const x of [60,W-60]){
        ctx.beginPath();ctx.arc(x,H/2,70,x<MID?-1.05:Math.PI-1.05,x<MID?1.05:Math.PI+1.05);ctx.stroke();
      }
      return;
    }
    // Zuschauer (Fables Recherche, 24.08.): Streifen ausserhalb der Seitenlinien, oben
    // und unten. Zwei Wipp-Bilder im Blatt (je 40x66 bei x=0/40) — welches gerade zeigt,
    // haengt an `t` (Spielzeit), damit die Menge im Takt der Zeit "atmet", ohne einen
    // eigenen Animationszustand fuehren zu muessen.
    if(!mitKulisse&&bkDa("zuschauer")){
      const zFrame=Math.floor(t*2)%2, zw=40, zh=66;
      const zReihen=[{y:60-zh*0.55},{y:H-60-zh*0.45}];
      for(const {y} of zReihen)
        for(let x=W*0.04;x<W*0.96;x+=zw)
          ctx.drawImage(bkBild.zuschauer,zFrame*zw,0,zw,zh,x,y,zw,zh);
    }
    // Parkett-Ton statt Rasen — es ist eine Halle, kein Feld. Spielrichtung
    // LINKS↔RECHTS: die beiden Koerbe haengen an den Schmalseiten (X), nicht an den
    // Grund-/Deckenlinien eines hochkant gedachten Courts.
    const parkett=bkMust("parkett");
    if(!mitKulisse){
    ctx.fillStyle=parkett||"rgba(120,84,46,.18)";
    ctx.fillRect(W*0.06,60,W*0.88,H-120);
    }
    // FIBA-COURT (Benchmark Basketball 17.11., docs/design/benchmark-basketball-17-11.md). Alle
    // Linien kommen aus BK_FIBA (echte Meter, 38,97 px/m laengs, 23,33 px/m quer) — vorher hingen
    // Zone (W-basiert, 220 px tief) und Dreierbogen (H*0,24 = 112,8 px Kreis) an zwei
    // verschiedenen Massstaeben: der Dreierbogen lag INNERHALB der Zone, war also keine
    // erkennbare Dreierlinie (Chris: "jede map sollte eine 3er linie haben"). Jetzt: gerade
    // Eckenlinien 0,9 m vor der Seitenlinie, Bogen 6,75 m um den Ring, Zone bis 4,225 m vor dem Ring x 4,9 m,
    // Freiwurfkreis, No-Charge-Halbkreis, Mittelkreis — auf JEDER Kulisse, weil der Motor sie
    // ueber Parkett und Streetcourt gleichermassen zeichnet. Die Spiellogik liest dieselben
    // Masse (klassifiziereWurfdistanz + feldLogikDist): gezeigt = gebucht.
    // BODEN-OVERLAY (Fable 17.11., scripts/baue-basketball-assets.py): liegt eine Kulisse
    // darunter und ist ihr Linien-PNG (<kulisse>_linien.png) geladen, ersetzt es die
    // Vektorlinien — mit Farbabrieb und Mittelkreis-Wappen, aber derselben Geometrie (das Skript
    // baut mit den BK_FIBA-Massen, s. dort). Sonst die Vektorlinien als Rueckfall.
    if(!(mitKulisse&&bkLinienOverlay()))zeichneBasketballLinien();
    // Die Korbanlage selbst steht NICHT hier im Boden, sondern wird in zeichneFeldspiel nach y
    // zwischen die Figuren sortiert (Tiefe), s. zeichneKorbAnlage.
    zeichneShotClock();
  }
  // Linien-Overlay der aktiven Basketball-Kulisse zeichnen; false = nicht verfuegbar.
  const bkOverlayBilder={};
  function bkLinienOverlay(){
    if(!kulisseAktiv||!kulisseAktiv.bild)return false;
    const pfad=kulisseAktiv.bild.replace(/\.jpg$/,"_linien.png");
    if(pfad===kulisseAktiv.bild)return false;
    let im=bkOverlayBilder[pfad];
    if(!im){ im=new Image(); im.src=pfad; bkOverlayBilder[pfad]=im; }
    if(!im.complete||!im.naturalWidth)return false;
    ctx.drawImage(im,0,0,W,H);
    return true;
  }
  // KORBANLAGE ALS EIGENES ZEICHEN-OBJEKT (Benchmark Basketball 17.11.). Chris: "er [muss] ein
  // echtes asset [sein] und nicht nur gemalt auf die map". Bis hierher war der Korb ein 56-px-
  // Sprite flach auf dem Boden (korb_topdown) — der Ball landete 26 px UEBER ihm, weil Baelle
  // auf Handhoehe gezeichnet werden. Jetzt steht eine Anlage im Raum: Staender hinter der
  // Grundlinie, Ausleger, Brett 1,2 m vor der Grundlinie, Ring auf 3,05 m, Netz — in ZWEI
  // Ebenen:
  //   "hinten"  Bodenschatten, Staender, Ausleger, Brett, hintere Ringhaelfte, hintere Netzfaeden
  //             (in der y-sortierten Spielerschleife von zeichneFeldspiel, via korbHinten: wer
  //             weiter hinten steht, wird VOR der Anlage gezeichnet, alle anderen danach)
  //   "vorn"    vordere Ringhaelfte und vorderes Netz (am Ende von zeichneFeldspiel, NACH dem
  //             Ball) — dadurch faellt ein Treffer sichtbar DURCH den Ring ins Netz.
  // PNG-TAUSCH (Assets macht der PixelLab-Schwester-Agent): Datei nach
  // public/sprites/basketball/ legen und den Namen in BK_KORB_PNG eintragen; Anker ist der
  // Ringmittelpunkt (ankerX/ankerY im Bild), das Bild zeigt den LINKEN Korb (Brett links vom
  // Ring) und wird fuer den rechten gespiegelt. Ist ein PNG geladen, ersetzt es die Primitive
  // seiner Ebene vollstaendig; fehlt es oder laedt es nicht, bleibt die Zeichnung unten.
  function zeichneKorbAnlage(links,ebene){
    const wk=bkRingWackeln(links); // EFFEKT-MODUL: Ringwackeln (nur Anzeige)
    if(wk.dx||wk.dy||wk.rot){
      const kx0=korbXVon(links?1:0);
      ctx.save(); ctx.translate(wk.dx,wk.dy);
      ctx.translate(kx0,H/2); ctx.rotate(wk.rot); ctx.translate(-kx0,-H/2);
      try{ zeichneKorbAnlageRoh(links,ebene); } finally { ctx.restore(); }
      return;
    }
    zeichneKorbAnlageRoh(links,ebene);
  }
  function zeichneKorbAnlageRoh(links,ebene){
    const F=BK_FIBA, kx=korbXVon(links?1:0), my=H/2, z=links?1:-1;
    const ry=my-F.ringZ;                       // Bildschirm-y des Ringmittelpunkts
    // PNG-Anlage (Fable 17.11., data/generated/pixellab-requisiten/basketball-17-11/anker.json):
    // 96x128, Ringmitte links (68,52) / rechts (27,52), Bodenpunkt unter dem Ring y=111.
    const pngName="korb_"+(links?"links":"rechts")+"_"+(ebene==="hinten"?"hinten":"vorne");
    if(bkDa(pngName)){
      const sk=BK_KORB_SKALA, ax=links?68:27;
      if(ebene==="hinten"){
        // Bodenschatten unter dem Ring: der Punkt, den die Wurfdistanz misst.
        ctx.save();ctx.fillStyle="rgba(0,0,0,.20)";
        ctx.beginPath();ctx.ellipse(kx,my,F.ringRx,F.ringRy,0,0,Math.PI*2);ctx.fill();ctx.restore();
      }
      ctx.drawImage(bkBild[pngName],kx-ax*sk,my-111*sk,96*sk,128*sk);
      if(ebene==="vorne"){ const sw=bkNetzZustand(links); if(sw>0)bkNetzFaeden(kx,ry,sw,false); }
      return;
    }
    const gx=links?W*0.06:W*0.94, bx=gx+z*F.brettVonGrund, sx=gx-z*F.staenderHinterGrund;
    const netz=bkNetzZustand(links);
    ctx.save();
    if(ebene==="hinten"){
      // Bodenschatten von Ring und Brett: zeigt, WO am Boden der Korb steht (der Punkt, den
      // klassifiziereWurfdistanz misst).
      ctx.fillStyle="rgba(0,0,0,.22)";
      ctx.beginPath();ctx.ellipse(kx,my,F.ringRx,F.ringRy,0,0,Math.PI*2);ctx.fill();
      ctx.fillRect(Math.min(bx,bx+z*3)-1,my-F.brettHalb,4,F.brettHalb*2);
      // Staender: Fuss hinter der Grundlinie, Mast, Ausleger zum Brett.
      ctx.fillStyle="rgba(20,24,32,.55)";
      ctx.beginPath();ctx.ellipse(sx,my,13,6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#2b3442";ctx.fillRect(sx-9,my-6,18,8);
      ctx.strokeStyle="#59677d";ctx.lineWidth=5;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(sx,my);ctx.lineTo(sx,my-F.staenderZ);ctx.lineTo(bx-z*2,my-F.staenderZ);ctx.stroke();
      ctx.strokeStyle="#3a4556";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(sx,my-F.staenderZ*0.62);ctx.lineTo(bx-z*2,my-F.staenderZ+6);ctx.stroke();
      // Polster am Mast (Hallen-Standard), Teamfarbe der Seite, die auf diesen Korb wirft.
      ctx.fillStyle=links?"rgba(58,120,214,.9)":"rgba(214,58,58,.9)";
      ctx.fillRect(sx-4,my-26,8,22);
      // Brett: von der Seite gesehen ein schmales, hohes Rechteck (Schraegsicht), weiss mit
      // rotem Rand; die dem Feld zugewandte Kante traegt das Zielquadrat.
      const bOben=my-F.brettHalb-F.brettObenZ, bUnten=my+F.brettHalb-F.brettUntenZ;
      const bL=links?bx-2:bx-5;
      ctx.fillStyle="rgba(240,244,250,.96)";ctx.fillRect(bL,bOben,7,bUnten-bOben);
      ctx.strokeStyle="#c0392b";ctx.lineWidth=1.5;ctx.strokeRect(bL+0.5,bOben+0.5,6,bUnten-bOben-1);
      ctx.fillStyle="#c0392b";
      ctx.fillRect(links?bL+5:bL,ry-14,2,14);
      // Halterung Brett -> Ring.
      ctx.strokeStyle="#9aa3ad";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(bx+z*4,ry+1);ctx.lineTo(kx-z*F.ringRx,ry+1);ctx.stroke();
      // Netz, hintere Faeden (zwischen hinterer Ringhaelfte und Netzboden).
      bkNetzFaeden(kx,ry,netz,true);
      // Hintere Ringhaelfte (oberer Ellipsenbogen = vom Betrachter weg).
      ctx.strokeStyle="#e8662a";ctx.lineWidth=2.5;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,Math.PI,Math.PI*2);ctx.stroke();
    } else {
      bkNetzFaeden(kx,ry,netz,false);
      // Vordere Ringhaelfte, kraeftiger, mit hellem Glanz — liegt UEBER dem Ball.
      ctx.strokeStyle="#ff7a33";ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,0,Math.PI);ctx.stroke();
      ctx.strokeStyle="rgba(255,214,170,.7)";ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(kx,ry,F.ringRx,F.ringRy,0,0.35,1.2);ctx.stroke();
    }
    ctx.restore();
  }
  // Netzbewegung nach einem Treffer: das Netz wird kurz laenger und schmaler ("Swish") —
  // liest nur den Anzeige-Zustand bkNachlauf.
  function bkNetzZustand(links){
    const n=bkNachlauf; if(!n||n.art!=="netz"||n.links!==links)return 0;
    const t=bkAnzeigeUhr-n.t0; if(t<0||t>0.55)return 0;
    return Math.sin(Math.min(1,t/0.55)*Math.PI);
  }
  function bkNetzFaeden(kx,ry,schwung,hinten){
    const F=BK_FIBA, tiefe=F.netzTiefe+schwung*7, unten=F.ringRx*0.55*(1-schwung*0.25);
    ctx.strokeStyle=hinten?"rgba(225,230,238,.45)":"rgba(245,248,252,.85)";ctx.lineWidth=1;
    const n=7;
    for(let i=0;i<=n;i++){
      const w=Math.PI*(i/n);                  // 0..PI = vordere Haelfte, PI..2PI = hintere
      const a=hinten?w+Math.PI:w;
      const ox=Math.cos(a)*F.ringRx, oy=Math.sin(a)*F.ringRy;
      ctx.beginPath();ctx.moveTo(kx+ox,ry+oy);
      ctx.lineTo(kx+Math.cos(a)*unten,ry+tiefe+Math.sin(a)*F.ringRy*0.5);ctx.stroke();
    }
    // Querfaden auf halber Tiefe und unterer Netzrand.
    for(const anteil of [0.5,1]){
      const rx=F.ringRx+(unten-F.ringRx)*anteil, yy=ry+tiefe*anteil;
      ctx.beginPath();ctx.ellipse(kx,yy,rx,F.ringRy*(1-anteil*0.5),0,hinten?Math.PI:0,hinten?Math.PI*2:Math.PI);ctx.stroke();
    }
  }
  // Wo der Ball gerade GEZEICHNET wird, solange bkNachlauf laeuft (Netz bzw. Abpraller).
  // null = kein Nachlauf, normale Ballzeichnung. Reine Anzeige.
  function bkNachlaufBall(){
    const n=bkNachlauf; if(!n)return null;
    // Abpraller: greift jemand den Ball schon waehrend des Nachlaufs, ist er vorbei (kein zweiter
    // Ball). Beim Treffer (Netz) NICHT: der Einwurf-Ballbesitz folgt sofort und wuerde den
    // Fall durchs Netz abschneiden.
    if(n.art==="abpraller"&&fsLive&&fsLive.ball.traeger){ bkNachlauf=null; return null; }
    const t=bkAnzeigeUhr-n.t0, F=BK_FIBA;
    if(n.art==="netz"){
      if(t>0.5){ bkNachlauf=null; return null; }
      // 0..0,22 s durch Ring und Netz, danach zu Boden.
      const z=t<0.22?F.ringZ-(t/0.22)*(F.netzTiefe+6):Math.max(6,F.ringZ-F.netzTiefe-6-(t-0.22)*260);
      return {x:n.x+(n.links?1:-1)*Math.max(0,t-0.22)*30, y:n.y+Math.max(0,t-0.22)*14, z};
    }
    if(t>0.32){ bkNachlauf=null; return null; }
    const f=fsLive&&fsLive.ball.frei, ziel=f?{x:f.x,y:f.y}:{x:n.x+(n.links?40:-40),y:n.y+20};
    const p=t/0.32;
    return {x:n.x+(ziel.x-n.x)*p, y:n.y+(ziel.y-n.y)*p,
      z:F.ringZ+4+(12-F.ringZ-4)*p+Math.sin(p*Math.PI)*22};
  }
  // BASKETBALL-FELDLINIEN (FIBA, s. BK_FIBA). Reine Zeichnung.
  function zeichneBasketballLinien(){
    const F=BK_FIBA, gl=W*0.06, gr=W*0.94, oben=60, unten=H-60, my=H/2;
    ctx.save();
    // Zonen (Key) leicht in Teamfarbe eingefaerbt, damit sie auf jedem Belag lesbar bleiben.
    for(const links of [true,false]){
      const g=links?gl:gr;
      ctx.fillStyle=links?"rgba(214,58,58,.16)":"rgba(58,120,214,.16)";
      ctx.fillRect(links?g:g-F.zoneTiefe,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
    }
    ctx.strokeStyle="rgba(255,255,255,.62)";ctx.lineWidth=2;
    ctx.strokeRect(gl,oben,gr-gl,unten-oben);
    ctx.beginPath();ctx.moveTo(W/2,oben);ctx.lineTo(W/2,unten);ctx.stroke();
    ctx.beginPath();ctx.ellipse(W/2,my,F.kreisRx,F.kreisRy,0,0,Math.PI*2);ctx.stroke();
    for(const links of [true,false]){
      const g=links?gl:gr, z=links?1:-1, kx=korbXVon(links?1:0);
      // Zone
      ctx.strokeRect(links?g:g-F.zoneTiefe,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
      // Freiwurfkreis: Feldhaelfte durchgezogen, Zonenhaelfte gestrichelt (wie FIBA).
      const fx=g+z*F.zoneTiefe;
      ctx.beginPath();ctx.ellipse(fx,my,F.kreisRx,F.kreisRy,0,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:Math.PI*1.5);ctx.stroke();
      ctx.save();ctx.setLineDash([6,5]);
      ctx.beginPath();ctx.ellipse(fx,my,F.kreisRx,F.kreisRy,0,links?Math.PI/2:-Math.PI/2,links?Math.PI*1.5:Math.PI/2);ctx.stroke();
      ctx.restore();
      // No-Charge-Halbkreis unter dem Korb.
      ctx.beginPath();ctx.ellipse(kx,my,F.noChargeRx,F.noChargeRy,0,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:Math.PI*1.5);ctx.stroke();
      // DREIERLINIE: zwei Geraden in den Ecken + Ellipsenbogen (6,75 m), etwas kraeftiger als
      // die uebrigen Linien — sie ist die Linie, an der die Wertung haengt.
      ctx.save();ctx.strokeStyle="rgba(255,255,255,.88)";ctx.lineWidth=2.5;
      const eckX=kx+z*F.eckeLaengeX, phi=Math.asin(F.eckeY/F.dreierRy);
      ctx.beginPath();
      ctx.moveTo(g,my-F.eckeY);ctx.lineTo(eckX,my-F.eckeY);
      if(links)ctx.ellipse(kx,my,F.dreierRx,F.dreierRy,0,-phi,phi,false);
      else ctx.ellipse(kx,my,F.dreierRx,F.dreierRy,0,Math.PI+phi,Math.PI-phi,true);
      ctx.lineTo(g,my+F.eckeY);
      ctx.stroke();ctx.restore();
    }
    ctx.restore();
  }
  // B1 -- SHOT-CLOCK-ZIFFER AM ANGRIFFSKORB (docs/design/broadcast-optik-feldspiel-27-09.md
  // Abschnitt 4, Klasse A, Prio 1): eine kleine Ziffernbox an der Grundlinie neben dem
  // Korbtraeger des ANGREIFENDEN Korbs -- "der Blick muss nicht nach oben" (Bauplan-
  // Begruendung, echte Hallen-Shot-Clocks haengen genauso an der Korbanlage). Dieselbe Zahl
  // wie in der Bug-Kontextzeile (basketballSchussuhrRest), nur ein zweiter Anzeigeort;
  // gezeichnet als Teil von bodenFeldspiel() -- also VOR den Spielfiguren, wie der Korb
  // selbst. Reine Zeichnung, kein rr()-Aufruf, keine Rueckschreibung in den Simzustand.
  function zeichneShotClock(){
    const rest=basketballSchussuhrRest();
    if(rest==null||fsLive.amBall==null)return;
    const seite=fsLive.amBall, linksSeite=seite===1;
    // Seit 17.11. an der Korbanlage (wie in echten Hallen), nicht mehr frei an der Grundlinie:
    // mit der PNG-Anlage auf der Mastspitze (Bild-x 34, y 8), sonst ueber dem gezeichneten Brett.
    // Rahmen: schussuhr_rahmen.png (48x32, Ziffernmitte 24,16), Fable 17.11.
    const kx=korbXVon(seite), sk=BK_KORB_SKALA;
    const mitPng=bkDa(linksSeite?"korb_links_hinten":"korb_rechts_hinten");
    const gx=mitPng?kx+(linksSeite?-34:34)*sk:(linksSeite?W*0.06:W*0.94)+(linksSeite?1:-1)*BK_FIBA.brettVonGrund,
          gy=mitPng?H/2-(111-8)*sk-17:H/2-BK_FIBA.brettHalb-BK_FIBA.brettObenZ-14;
    const txt=fmtSchussuhr(rest), knapp=rest<5;
    ctx.save();
    if(bkDa("schussuhr_rahmen")){
      ctx.drawImage(bkBild.schussuhr_rahmen,gx-24,gy-16,48,32);
      ctx.fillStyle=knapp?"#ff4a4a":"#ffe9a8";
    } else {
      ctx.fillStyle=knapp?"rgba(198,42,48,.9)":"rgba(17,24,35,.8)";
      ctx.fillRect(gx-19,gy-11,38,22);
      ctx.strokeStyle=knapp?"#fff":"rgba(255,255,255,.4)";ctx.lineWidth=1;
      ctx.strokeRect(gx-19,gy-11,38,22);
      ctx.fillStyle="#fff";
    }
    ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(txt,gx,gy+1);
    ctx.restore();
  }

  // ===================================================================================
  // ZEICHEN-ENTZERRUNG (Chris, 30.08.: "du musst schauen dass nicht alle aufeinander
  // haengen — die spieler brauchen richtige models dass man nicht 2 uebereinander stapeln
  // kann ausser um darzustellen dass einer etwas dahinter ist").
  //
  // WARUM NOCH EINE SCHICHT NEBEN DER SEPARATION IN bewegeSpielerLive. Nachgemessen, nicht
  // vermutet (window.__arena.diagAbstaende + eine Paar-Zuordnung ueber diagDetail, Saat
  // 1337, 120s): der kleinste paarweise Abstand der zwoelf Figuren lag ueber fuenf Saaten
  // bei 0,0px, im Mittel bei 15,8px, und in 34-41 % aller Frames war irgendein Paar naeher
  // als 12px. Von den Paaren unter 24px waren 63,8 % das MANNDECKUNGS-PAAR — genau das
  // eine Paar, das die Separation ausdruecklich ausnimmt (`u.deckt===other`), und zwar aus
  // gutem Grund: seinen Abstand LIEST die Spiellogik als stetige Groesse (`offen` in
  // waehleZiel, `bedraengnisGate` in entscheideBallaktion, STEAL_REICHWEITE in
  // versucheSteal). Ihn auseinanderzudruecken waere keine Optik-, sondern eine
  // Balance-Aenderung — genau das, was der Kommentar im Funktionskopf von
  // bewegeSpielerLive verbietet. Verschaerfend: das Deckungsziel ist
  // `u.deckt.x + sign*min(35,|Korbabstand|*0,3)` — faehrt der Angreifer zum Ring, geht
  // dieser Versatz gegen NULL, der Verteidiger steht also per Formel exakt auf ihm. Das
  // ist die Ballung in der Zone aus scratchpad/fokus-feld.png.
  //
  // Loesung deshalb wie beim Bewegungs-Schweif (s. Kommentar dort): die SICHTBARE Position
  // von der Spiel-Position trennen. Diese Funktion laesst u.x/u.y unberuehrt und schreibt
  // nur einen Zeichen-Versatz (u._zvx/u._zvy), den ausschliesslich zeichneFeldspiel liest.
  // Per Konstruktion Pp-neutral: kein Simulationszweig fragt _zv* je ab.
  //
  // Verfahren: ein paar Runden paarweise Relaxation (Reynolds-Separation, aber auf
  // POSITIONEN statt auf Zielen — deshalb wirkt sie, wo die Ziel-Variante versagt), dann
  // ein Deckel auf den Versatz und eine Glaettung ueber die Frames.
  //   ZEICH_MIN_ABSTAND  Sprites sind ~28px breit; darunter beruehren sie sich sichtbar.
  //   ZEICH_MAX_VERSATZ  wie weit eine Figur hoechstens von ihrem echten Ort wegrutschen
  //                      darf — ohne Deckel koennte eine Sechser-Ballung jemanden aus dem
  //                      Bild schieben, und Ring/Schatten wuerden zur Luege.
  //   ZEICH_NACHZIEHEN   Anteil je Bild; ohne Glaettung springen Figuren, sobald sich die
  //                      Relaxation umsortiert.
  // Absichtlich NICHT vollstaendig: der Deckel laesst in echten Ballungen einen Rest
  // Ueberlappung zu — das ist der von Chris ausdruecklich erlaubte "einer steht dahinter"-
  // Fall, und die Zeichenreihenfolge unten (nach y sortiert) macht ihn lesbar.
  // 30->36 / 24->28 (14.10., docs/design/basketball-tempo-passing-diagnose-14-10.md): der
  // Puffer stand seit dem 30.08. unangetastet. diagAbstaende zeigte, dass die gezeichnete
  // Naehe (<30px, "Sprites beruehren sich") in 85,8% der Bilder auftrat, obwohl die echte
  // Ueberlappung (<18px, ZEICH_HARTGRENZE unveraendert) mit 2,8% schon selten war — der
  // weiche Zielabstand war also der Teil, der nachjustiert werden musste, nicht die harte
  // Notbremse. Nachgemessen (3 Saaten, 360s): <30px sinkt auf 17,7-18,8%, <18px bleibt bei
  // 2,0-2,3% (unveraendert/leicht besser). Eine staerkere Fassung (42/34) wurde ebenfalls
  // gemessen (<30px auf 7-9%) und verworfen: die Luecke zum harten 18px-Deckel waechst dabei
  // auf bis zu 16px (statt 10px hier) -- mehr Risiko eines sichtbaren Sprungs in dichten
  // Situationen fuer wenig Zusatznutzen. rho bit-identisch (beweisbar: _zvx/_zvy werden
  // ausschliesslich beim Zeichnen gelesen, nirgends in der Simulation).
  const ZEICH_MIN_ABSTAND=36;   // PLATZHALTER
  const ZEICH_MAX_VERSATZ=28;   // PLATZHALTER
  const ZEICH_NACHZIEHEN=0.3;   // PLATZHALTER, Anteil je Bild
  const ZEICH_HARTGRENZE=18;    // PLATZHALTER, s. Notbremse unten
  // Eine Runde paarweiser Relaxation auf einer Punktliste [{x,y},...] — dieselbe Formel
  // fuer beide Durchgaenge unten (weicher Zielabstand und harte Notbremse), nur mit
  // anderem Mindestabstand. Gibt zurueck, ob ueberhaupt etwas zu schieben war.
  function zeichRelax(p,minAbstand,runden){
    let bewegtIrgendwann=false;
    for(let runde=0;runde<runden;runde++){
      let bewegt=false;
      for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
        const a=p[i], b=p[j];
        let dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
        if(d>=minAbstand)continue;
        if(d<0.001){
          // Exakt uebereinander: es gibt keine Richtung mehr, aus der sich eine ergaebe.
          // Ein Zufallswert wuerde flackern — deshalb ein fester, aus den beiden Indizes
          // abgeleiteter Winkel, der fuer dasselbe Paar in jedem Bild derselbe ist.
          const w=i*2.399+j*0.7; dx=Math.cos(w); dy=Math.sin(w); d=1;
        }
        const schub=(minAbstand-d)*0.5*0.55; // 0,55 = Daempfung, sonst schwingt es
        const nx=dx/d*schub, ny=dy/d*schub;
        a.x-=nx; a.y-=ny; b.x+=nx; b.y+=ny; bewegt=true; bewegtIrgendwann=true;
      }
      if(!bewegt)break;
    }
    return bewegtIrgendwann;
  }
  function zeichenVersatzSchritt(){
    if(!FSTEAM[0]||!FSTEAM[0].length)return;
    const alle=[...FSTEAM[0],...FSTEAM[1]];
    const decke=(u,dx,dy)=>{
      const m=Math.hypot(dx,dy);
      return m>ZEICH_MAX_VERSATZ?[dx/m*ZEICH_MAX_VERSATZ,dy/m*ZEICH_MAX_VERSATZ]:[dx,dy];
    };
    // 1. Durchgang: Ziel-Versatz aus den echten Positionen, gedeckelt, dann geglaettet.
    const p=alle.map(u=>({u,x:u.x,y:u.y}));
    zeichRelax(p,ZEICH_MIN_ABSTAND,8);
    for(const {u,x,y} of p){
      const [dx,dy]=decke(u,x-u.x,y-u.y);
      u._zvx=(u._zvx||0)+(dx-(u._zvx||0))*ZEICH_NACHZIEHEN;
      u._zvy=(u._zvy||0)+(dy-(u._zvy||0))*ZEICH_NACHZIEHEN;
    }
    // 2. Durchgang, NOTBREMSE: die Glaettung oben braucht ein paar Bilder — springen zwei
    // Figuren schlagartig aufeinander (Ballwechsel, neue Slot-Zuordnung), zeigt das Bild in
    // der Zwischenzeit trotzdem ein Ineinander. Gemessen blieben so 1,8 % der Frames unter
    // 12px, obwohl der Zielversatz laengst stimmte. Deshalb ein zweiter Lauf DIREKT auf den
    // schon geglaetteten Zeichenpositionen, mit einer kleineren, dafuer sofort wirkenden
    // Grenze: naeher als ZEICH_HARTGRENZE kommen sich zwei Sprites in keinem einzigen Bild.
    // Der Sprung dabei ist klein (Differenz zu 18px), er faellt weniger auf als das
    // Ineinanderfallen, das er verhindert.
    const q=alle.map(u=>({u,x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)}));
    if(zeichRelax(q,ZEICH_HARTGRENZE,6)){
      for(const {u,x,y} of q){
        const [dx,dy]=decke(u,x-u.x,y-u.y);
        u._zvx=dx; u._zvy=dy;
      }
    }
  }

  // NAMEN NUR IM BALLBEREICH (Chris, 30.08.: "nur die Namen von der person am Ball und in
  // direkter naehe sichtbar auf dem Feld — dann erkennt man die leute auch so wieder").
  // Zwoelf Schriftzuege gleichzeitig waren derselbe Fehler wie die Box-Score-Zahlenwolke,
  // die PR #683 entfernt hat: im Gewuehl ueberlagern sie sich zu Buchstabensalat
  // (s. scratchpad/fokus-feld.png). Das "auch so wieder" ist Chris' eigene Begruendung —
  // die Kaderleiste unten zeigt seit dieser Runde Sprite UND Name (s. renderKader), die
  // Zuordnung Figur->Person haengt also nicht mehr am Feld-Label.
  // Radius im Mass der bestehenden Reichweiten gewaehlt, nicht frei gegriffen: gerade so
  // weit wie EIN Separationsabstand (SEP_RADIUS 60), also der Ring der Spieler, die sich
  // ueberhaupt noch gegenseitig wegdruecken — "wer am Geschehen beteiligt ist", nicht "wer
  // im selben Drittel steht". Zum Vergleich: STEAL_REICHWEITE 45 waere nur der eine
  // Manndecker, HILFE_RADIUS 90 schon die halbe Haelfte. PLATZHALTER, an Chris' Auge
  // abzunehmen ("in direkter naehe").
  const NAME_NAH_RADIUS=62;

  function zeichneFeldspiel(){
    bodenFeldspiel();
    zeichenVersatzSchritt();
    if(feldspielDisc==="basketball")lwZeichneBoden(); // LAUFWEG-MODUL: Spielzug-Zeichen am Boden
    const art=FB();
    let fokusMarke=null; // gefuellt in der Spieler-Schleife, gezeichnet danach (s. unten)
    // WER TRAEGT DEN NAMEN: Ankerpunkt fuer NAME_NAH_RADIUS (s. dort). Im laufenden Spiel
    // der Ballfuehrer, in der Standphase der Freiwerfer (dort hat niemand `hatBall`).
    // Ohne fsLive — die uebrigen Feldspiel-Disziplinen laufen ueber fsLerpPositionen —
    // bleibt der Anker null und es sind wie bisher ALLE Namen zu sehen.
    const namensAnker=fsLive
      ? (fsLive.ball.traeger||(fsLive.freiwurf&&fsLive.freiwurf.schuetze)||null)
      : null;
    // KNAEUEL-OBERGRENZE (Broadcast-Audit Runde 2, Punkt 14, 30.09.): NAME_NAH_RADIUS
    // (s. oben) zeigt den Namen jeder Figur IM BALLBEREICH -- das reicht, solange sich der
    // Ballbereich lichtet, versagt aber genau dann, wenn er es nicht tut: unter dem eigenen
    // Korb draengen sich leicht alle zwoelf Feldspieler gleichzeitig in den Radius (Audit
    // Bild 10, "alle zwoelf unter einem Korb, Namen unlesbar") und NAME_NAH_RADIUS zeigt
    // dann weiterhin ALLE ihre Namen. Deshalb zusaetzlich eine harte Obergrenze: von den
    // Spielern IM Ballbereich werden nur die KNAEUEL_MAX_NAMEN naechsten zum Ball
    // beschriftet (Ballfuehrer und der fokussierte Gegner zaehlen ohnehin immer, s.
    // `istFokus`/`u===namensAnker` unten), der Rest bekommt statt einer eigenen Zeile eine
    // einzige kompakte Sammelanzeige ("+N weitere") am Ballbereich. Reine Anzeigeauswahl,
    // liest nur Positionen, die stepFeldspielLive ohnehin schon fuehrt -- keine neue
    // Simulation, kein rr()-Bezug, `namensAnkerXY` wird unten in der Spieler-Schleife
    // gefuellt (dieselbe "Position kommt aus der Schleife"-Bauart wie `fokusMarke`).
    const KNAEUEL_MAX_NAMEN=4;
    let knaeuelErlaubt=null, knaeuelVersteckt=0, namensAnkerXY=null;
    if(namensAnker){
      const nah=[...FSTEAM[0],...FSTEAM[1]]
        .filter(u=>u!==namensAnker&&dist(u,namensAnker)<NAME_NAH_RADIUS)
        .sort((a,b)=>dist(a,namensAnker)-dist(b,namensAnker));
      if(nah.length>KNAEUEL_MAX_NAMEN){
        knaeuelErlaubt=new Set(nah.slice(0,KNAEUEL_MAX_NAMEN).map(u=>u.id));
        knaeuelVersteckt=nah.length-KNAEUEL_MAX_NAMEN;
      }
    }
    // ZEICHENREIHENFOLGE NACH y STATT NACH TEAM. Vorher zeichnete Team 0 komplett vor
    // Team 1 — wer "dahinter" stand, konnte trotzdem obenauf liegen, und der von Chris
    // erlaubte Rest-Versatz ("einer etwas dahinter") las sich als Fehler statt als Tiefe.
    // Jetzt liegt die weiter unten stehende Figur vorn, wie in jeder 2,5D-Ansicht.
    const zuZeichnen=[]
      .concat(FSTEAM[0].map((u,i)=>({u,side:0,i,g:FSTEAM[0]})))
      .concat(FSTEAM[1].map((u,i)=>({u,side:1,i,g:FSTEAM[1]})))
      .sort((a,b)=>(a.u.y+(a.u._zvy||0))-(b.u.y+(b.u._zvy||0)));
    // KORBANLAGE IN DER TIEFE (Benchmark 17.11.): sie steht auf y = H/2. Wer dahinter steht
    // (Fusspunkt darueber), wird vor ihr gezeichnet und vom Brett verdeckt; wer davor steht,
    // danach. Die vordere Ebene (Ring/Netz) kommt erst nach dem Ball, s. unten.
    let korbGezeichnet=feldspielDisc!=="basketball";
    const korbHinten=()=>{ if(korbGezeichnet)return; korbGezeichnet=true;
      for(const links of [true,false])zeichneKorbAnlage(links,"hinten"); };
    zuZeichnen.forEach(({u,side,i,g})=>{
      if(!korbGezeichnet&&u.y+(u._zvy||0)>=H/2)korbHinten();
      { // Block ohne eigene Bedeutung: er haelt den unveraenderten Rumpf auf seiner alten
        // Einrueckung, damit der Diff dieser Runde die Zeichenlogik nicht komplett neu
        // formatiert (frueher war das die innere `g.forEach(u=>{`-Ebene).
        const c=side===0?css("--home"):css("--away");
        // ZEICHEN-VERSATZ (s. zeichenVersatzSchritt): Schatten, Ring, Figur, Name und
        // Fokus-Marke wandern GEMEINSAM — die Einheit bleibt in sich stimmig, sie steht
        // nur ein paar Pixel neben ihrer Spielkoordinate.
        const vx=u._zvx||0, vy=u._zvy||0;
        const gx=(u.x||fsIdlePos(side,i,g.length).x)+vx;
        const gy=(u.y||fsIdlePos(side,i,g.length).y)+vy;
        // Bei Alley-Oop/Screen-Play verschiebt sich die SICHTBARE Position kurz vom
        // Bodenwert weg (Sprung-Hop, seitliches Schlaengeln) — der Schatten bleibt am
        // Boden, Figur/Name/Statzeile folgen der verschobenen Position.
        const x=gx, y=gy+(u.wobbleY||0)-(u.hop||0);
        const aktiv=fsAktuell&&(u===fsAktuell.spieler||u===fsAktuell.verteidiger
          ||u===fsAktuell.passgeber||u===fsAktuell.rebounder);
        ctx.fillStyle=c;ctx.globalAlpha=aktiv?0.30:0.20;
        ctx.beginPath();ctx.ellipse(gx,gy+19,16,6,0,0,6.3);ctx.fill();ctx.globalAlpha=1;
        // Fables Fund (Polish-Runde, 24.08.): die Ruestungsfarben der Charaktere sind pro
        // Person fix (Draco dunkel, King Arlen gold, ...) — im Gewuehl liessen sich die
        // beiden Teams am Feld selbst nicht unterscheiden, nur ueber die winzigen Namens-
        // labels. Ein dauerhafter, dezenter Team-Ring statt nur beim aktiven Spieler
        // loest das ohne eine einzige Ruestung umzufaerben (das haette 144 individuell
        // getroffene BAU-Looks wieder verwaschen).
        ctx.strokeStyle=c;ctx.globalAlpha=aktiv?0.55:0.28;ctx.lineWidth=aktiv?2:1.5;
        ctx.beginPath();ctx.arc(x,y,20,0,6.3);ctx.stroke();ctx.globalAlpha=1;
        // FOKUS-MARKIERUNG: nur die Position merken, GEZEICHNET wird sie nach der Schleife
        // (s. unten) — hier stuende sie unter allen Figuren, und der Pfeil ueber dem Kopf
        // verschwaende hinter dem naechsten Sprite. Erster Anlauf war genau das, im
        // Screenshot war vom Pfeil nichts zu sehen.
        if(fsLive&&effektiverFokus(0)===u.id)fokusMarke={x,y};
        // SPEED-SICHTBARKEIT, kosmetischer Teil (s. Bericht/Kommentar bei `tempoPx` in
        // bewegeSpielerLive): ein kurzer Bewegungs-Schweif macht den Tempo-Unterschied
        // fuer das Auge sichtbar, OHNE irgendetwas an der tatsaechlichen Bewegung zu
        // aendern — liest nur u.vx/u.vy (der schon berechnete Weg-pro-Tick) und u.LAUFTEMPO,
        // schreibt nichts zurueck, also per Konstruktion Pp-neutral. Nur Basketball: die
        // anderen Feldspiel-Disziplinen laufen weiter ueber fsLerpPositionen (Vorab-
        // Durchlauf ohne echtes vx/vy), bewusst nicht angefasst.
        //
        // Fable-Fund (Playwright-Geschwindigkeitsmessung, s. Bericht): die reine
        // Momentangeschwindigkeit (hypot(vx,vy)) haengt weit staerker an SITUATIVEN
        // tempoMul-Werten (Fastbreak 1,3x, Deckungs-Vorsprung 1,15x, Screen-Bremse 0,35x —
        // alles GROESSERE Ausschlaege als der ganze LAUFTEMPO-Koeffizient) als an
        // LAUFTEMPO selbst — gemessen ueber 30s echte Spielzeit lag der schnellste Spieler
        // (LAUFTEMPO 87) beim Spitzentempo HINTER mehreren deutlich langsameren (LAUFTEMPO
        // 10, 19, 29), weil die Situation den Ausschlag dominierte, nicht das Attribut.
        // Ein reiner Momentan-Schweif haette also genau denselben blinden Fleck geerbt.
        // sichtbarkeitsFaktor macht LAUFTEMPO selbst zu einem zweiten, situationsunab-
        // haengigen Multiplikator auf den Schweif — ein schneller Spieler zieht IMMER,
        // wenn er sich ueberhaupt bewegt, einen laengeren/kraeftigeren Schweif als ein
        // langsamer in derselben Situation, auch wenn beide gerade z.B. im selben
        // Fastbreak-Bonus stecken.
        if(LIVE()){
          const tempoJetzt=Math.hypot(u.vx||0,u.vy||0);
          const sichtbarkeitsFaktor=0.55+u.LAUFTEMPO*0.011; // LAUFTEMPO 0->0.55, 50->1.1, 100->1.65
          if(tempoJetzt>2){
            const laenge=Math.min(32,tempoJetzt*0.9*sichtbarkeitsFaktor);
            const rx=-(u.vx/tempoJetzt), ry=-(u.vy/tempoJetzt);
            ctx.strokeStyle=c; ctx.globalAlpha=Math.min(0.55,tempoJetzt*0.015*sichtbarkeitsFaktor); ctx.lineWidth=3;
            ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+rx*laenge,y+ry*laenge); ctx.stroke();
            ctx.globalAlpha=1;
          }
        }
        if(feldspielDisc==="basketball"&&laufwegeVon())lwZeichneFigur(u,x,y); // LAUFWEG-MODUL: Haltung
        else zeichneSprite(ctx,u,x,y,true);
        // AUFPRALL-BOGEN DES BODYCHECKS (13.09.). Dieselbe Bauform wie der "hieb"-Effekt
        // im Kampf und beim Bahn-Rempler (zeichneEffekte, typ:"hieb"): ein Bogen um den
        // Aufprallpunkt, aus der Richtung des Checkenden geoeffnet, mit der Restzeit
        // verblassend. Bewusst KEIN Eintrag in EFFEKTE — dieses Array wird in
        // zeichneFeldspiel nie geleert und wuerde in einer headless-Sonde ueber viele
        // Spiele wachsen; `u.wuchtVis` ist eine Zahl an der Einheit und laeuft in
        // stepFeldspielLive von selbst aus.
        if(u.wuchtVis>0){
          const a=Math.max(0,Math.min(1,u.wuchtVis/HK_CHECK_VIS));
          const zx=u.wuchtZielX+(u._zvx||0), zy=u.wuchtZielY+(u._zvy||0);
          const w=Math.atan2(zy-y,zx-x), r=30*(0.6+0.4*(1-a));
          ctx.save();
          ctx.strokeStyle=css("--wucht");ctx.globalAlpha=a*0.95;
          ctx.lineWidth=5;ctx.lineCap="round";
          ctx.beginPath();ctx.arc(zx,zy,r,w-1.25,w+1.25);ctx.stroke();
          ctx.strokeStyle="rgba(255,255,255,.75)";ctx.globalAlpha=a*0.6;ctx.lineWidth=1.5;
          ctx.beginPath();ctx.arc(zx,zy,r+5,w-1.0,w+1.0);ctx.stroke();
          ctx.restore();
        }
        // STOCKCHECK-BLITZ (14.09.): der leichte Steal-Erfolg (versucheSteal, Zweig ohne
        // Koerpereinsatz) bekommt einen eigenen, KUERZEREN und SCHMALEREN Effekt als der
        // Bodycheck-Bogen darueber — ein gestrichelter Blitz von der aktuellen Position
        // des Diebes zu der Stelle, an der er den Puck uebernommen hat (`steckZielX/Y`,
        // im Moment des Steals auf `traeger`s Position gesetzt). Reine Zeichnung, dieselbe
        // Bauform (Restzeit -> Alpha) wie `wuchtVis` direkt darueber; `steckVis` wird nur
        // hier gelesen und in stepFeldspielLive abgebaut.
        if(u.steckVis>0){
          const a=Math.max(0,Math.min(1,u.steckVis/HK_STEAL_VIS));
          ctx.save();
          ctx.strokeStyle=css("--crit");ctx.globalAlpha=a*0.85;ctx.lineWidth=2.5;
          ctx.setLineDash([5,4]);
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u.steckZielX,u.steckZielY);ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        // PUSTE-LEISTE UNTER DEN FUESSEN — dieselbe Bauform, dieselbe Ampel und dieselbe
        // Groesse wie der Kraftreserve-Balken auf der Bahn (zeichneSpurt, "der Ersatz fuer
        // den Lebensbalken des Kampfes"). Eine Leiste, drei Chassis: der Zuschauer lernt
        // sie einmal und liest sie ueberall. Nur dort gezeichnet, wo die Disziplin ein
        // Puste-Rezept fuehrt — Basketball und Football bleiben zeichengleich ohne Balken.
        if(u.pusteMax>0){
          const p=Math.max(0,Math.min(1,u.puste/u.pusteMax));
          const bw=26;
          ctx.fillStyle="rgba(8,10,14,.55)";ctx.fillRect(x-bw/2,y+20,bw,3);
          ctx.fillStyle=p<=0?"#c0504a":(p<0.2?"#d98b3a":"#5FD08A");
          // BASKETBALL-REGEL "DEFENSE" (B5, reine Anzeige): "ausser Puste" unter 30 % -- Leiste rot, pulsierend, darueber
          // ein kleines Atem-Zeichen (Effekt aus Linien, keine Animation der Figur).
          const muedeAnz=bbMuede(u);
          if(muedeAnz){
            const puls=0.55+0.45*Math.sin(bkAnzeigeUhr*9);
            ctx.globalAlpha=puls; ctx.fillStyle="#e0463c";
          }
          ctx.fillRect(x-bw/2,y+20,bw*p,3);
          if(muedeAnz){
            ctx.globalAlpha=1; ctx.strokeStyle="rgba(224,70,60,.9)"; ctx.lineWidth=1.5;
            ctx.strokeRect(x-bw/2-0.5,y+19.5,bw+1,4);
            const ax=x+15, ay=y-30, ph=(bkAnzeigeUhr*1.6)%1;
            ctx.globalAlpha=0.85*(1-ph); ctx.strokeStyle="#e9eef5"; ctx.lineWidth=1.6;
            for(let k=0;k<3;k++){ ctx.beginPath(); ctx.arc(ax+ph*6+k*4,ay-ph*4,2+k*1.2,-0.9,0.9); ctx.stroke(); }
            ctx.globalAlpha=1;
          }
        }
        // HOCKEY-ROLLEN (28.11., reine Anzeige): Rollen-Marke an der Figur -- ein kleines Schild links neben der
        // Puste-Leiste, Buchstabe der Rolle (O Scorer, P Playmaker, D Defensive, T Torwart), Rand in Teamfarbe.
        if(hkR&&istHockey()){
          const r=u.torwart?{marke:"T",fokus:"tor"}:hkRolleRoh(u);
          if(r){
            const bx=x-21, by=y+21;
            ctx.save();
            ctx.fillStyle=HK_ROLLEN_FARBE[r.fokus]||"#c7d0dd";
            ctx.strokeStyle=c; ctx.lineWidth=1.5;
            ctx.beginPath(); ctx.arc(bx,by,5.6,0,6.3); ctx.fill(); ctx.stroke();
            ctx.fillStyle="#0b0e13"; ctx.textAlign="center"; ctx.textBaseline="middle";
            ctx.font="700 8.5px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
            ctx.fillText(r.marke,bx,by+0.5);
            ctx.restore();
          }
        }
        if(FS_DEBUG_ZIELE&&u._zielHomeX!=null){
          ctx.fillStyle=c;ctx.globalAlpha=0.9;
          ctx.beginPath();ctx.arc(u._zielHomeX,u._zielHomeY,4,0,6.3);ctx.fill();
          ctx.globalAlpha=0.35;ctx.strokeStyle=c;ctx.lineWidth=1;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u._zielHomeX,u._zielHomeY);ctx.stroke();
          ctx.globalAlpha=1;
        }
        ctx.textAlign="center";ctx.textBaseline="middle";
        const schrift=(txt,dy,farbe,groesse)=>{
          ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
          ctx.strokeText(txt,x,y+dy);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy);
        };
        // Fable-Fund: ein Manndecker steht per Konstruktion (zuordneDeckung/
        // bewegeSpielerLive, unveraendert) nur wenige Pixel von seinem Angreifer entfernt
        // — beide Namenslabels lagen dadurch praktisch immer uebereinander und verschmolzen
        // zu Buchstabensalat ("KroiCassandra"). Reine Zeichen-Position, keine
        // Spiel-Koordinate: die verteidigende Seite schreibt ihr Label OBERHALB der Figur
        // statt darunter, die angreifende bleibt darunter — trennt die beiden Zeilen auch
        // dann, wenn x/y (fuer Deckung/Steal/Bedraengnis absichtlich) fast identisch sind.
        const istAbwehr=fsLive&&fsLive.amBall!=null&&side!==fsLive.amBall, vz=istAbwehr?-1:1;
        // NAME NUR IM BALLBEREICH (s. NAME_NAH_RADIUS oben). Gemessen wird am ECHTEN
        // Spielort (u.x/u.y), nicht am entzerrten Zeichenort — sonst haenge eine reine
        // Optikkorrektur daran, wessen Name erscheint. Der fokussierte Gegner behaelt
        // seinen Namen immer: er ist die eine Figur, die der Nutzer selbst markiert hat.
        const istFokus=fsLive&&effektiverFokus(0)===u.id;
        if(namensAnker&&u===namensAnker)namensAnkerXY={x,y};
        // KNAEUEL-DECKEL (s. Kommentar an KNAEUEL_MAX_NAMEN oben): ein naher Spieler, der
        // NICHT zu den KNAEUEL_MAX_NAMEN naechsten gehoert, verliert seinen Namen an die
        // Sammelanzeige -- ausser er ist der Ballfuehrer oder der markierte Fokus-Gegner,
        // die zaehlen immer.
        const nahAmBall=namensAnker&&dist(u,namensAnker)<NAME_NAH_RADIUS;
        const verdecktImKnaeuel=nahAmBall&&knaeuelErlaubt&&u!==namensAnker&&!istFokus
          &&!knaeuelErlaubt.has(u.id);
        const zeigName=(!namensAnker||u===namensAnker||istFokus||nahAmBall)&&!verdecktImKnaeuel;
        if(zeigName)schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,44*vz,c,9.5);
        // Chris' Fund (29.08.): eine Box-Score-Zeile UNTER JEDER der zwoelf Figuren
        // gleichzeitig war unlesbar — zwoelf ueberlappende Zahlenwolken auf engem Raum.
        // Die vollen Werte stehen bereits geordnet in der Wertungstabelle (renderWertung-
        // Feldspiel); auf dem Feld bleibt nur noch der Name plus die Farbmarkierung.
      }
    });
    korbHinten(); // alle Figuren standen hinter dem Korb
    if(feldspielDisc==="basketball")lwZeichneOben(); // LAUFWEG-MODUL: gestellter Block
    if(feldspielDisc==="basketball")tfZeichne(); // TEAMFOUL-/BONUS-MODUL: Teamfouls am Korb
    // FOKUS-MARKIERUNG, zweiter Durchgang (Position kam aus der Schleife oben). Sie muss
    // sich von BEIDEN vorhandenen Ringen unterscheiden — vom dauerhaften Team-Ring
    // (Teamfarbe, duenn, r=20) und von der Aktiv-Hervorhebung (dieselbe Teamfarbe, nur
    // kraeftiger). Deshalb eine eigene, in keiner Teamfarbe vorkommende Signalfarbe, ein
    // groesserer GESTRICHELTER Ring (r=27, wandert langsam, damit er auch im Standbild
    // nicht wie eine Feldmarkierung aussieht) und ein Pfeil ueber dem Kopf, der auch dann
    // noch zu finden ist, wenn zehn Figuren dicht beieinanderstehen. Hier statt in der
    // Schleife, damit keine spaeter gezeichnete Figur ihn verdeckt.
    if(fokusMarke){
      const {x,y}=fokusMarke;
      ctx.save();
      ctx.strokeStyle=FOKUS_FARBE;ctx.lineWidth=2.5;ctx.globalAlpha=0.95;
      ctx.setLineDash([7,5]);ctx.lineDashOffset=-(fsT*22)%12;
      ctx.beginPath();ctx.arc(x,y,27,0,6.3);ctx.stroke();
      ctx.setLineDash([]);
      const pf=y-40-Math.sin(fsT*4)*2.5; // leichtes Wippen, damit der Pfeil auffaellt
      ctx.fillStyle=FOKUS_FARBE;
      ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineWidth=2;ctx.lineJoin="round";
      ctx.beginPath();ctx.moveTo(x,pf+11);ctx.lineTo(x-7,pf);ctx.lineTo(x+7,pf);ctx.closePath();
      ctx.stroke();ctx.fill();
      ctx.restore();
    }
    // KNAEUEL-SAMMELANZEIGE (s. Kommentar an KNAEUEL_MAX_NAMEN oben): EINE kompakte Zeile
    // statt der unterdrueckten Einzelnamen, direkt unter dem Ballbereich -- derselbe Grund,
    // warum die Fokus-Markierung erst HIER (nach der Spieler-Schleife) gezeichnet wird:
    // keine spaeter gezeichnete Figur soll sie verdecken.
    if(knaeuelVersteckt>0&&namensAnkerXY){
      const txt="+"+knaeuelVersteckt+" weitere";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      ctx.strokeText(txt,namensAnkerXY.x,namensAnkerXY.y+58);
      ctx.fillStyle="#c7d0dd";ctx.fillText(txt,namensAnkerXY.x,namensAnkerXY.y+58);
    }
    // H1 -- STRAFBANK-KASTEN (Bauplan Abschnitt 5, Klasse A, Prio 1): NACH den Spielern,
    // damit die Box die zur Bande gefahrene Figur nicht verdeckt, sondern sie beschriftet.
    if(istHockey())zeichneStrafbank();
    // Schiedsrichter NACH den Spielern, VOR dem Ball: beim Pfiff steht er dicht am
    // Foul-Ort und darf dort nicht hinter einer Figur verschwinden — der Ball wiederum
    // bleibt das oberste Element, wie bisher.
    zeichneSchiri();
    // Der Ball. Folgt fsLerpPositionen — von Passgeber zu Ballfuehrer, bei Treffer/Block
    // weiter zum Korb, bei Steal zum Verteidiger. Fables Fund (Polish-Runde, 24.08.): der
    // echte Basketball-Sprite (public/sprites/basketball/ball.png) lag seit der ersten
    // Court-Runde ungenutzt im Repo — der Ball war bis eben ein reiner Vektor-Punkt. Selber
    // Rueckfall wie beim Korb: laedt das Bild nicht, bleibt der alte Kreis stehen.
    if(fsBall.sichtbar){
      // Haelt eine Figur den Ball (Dribbeln, Freiwurf-Formation/-Anlauf), dann setzen die
      // Schrittfunktionen fsBall auf deren SPIEL-Koordinate und legen `traegerId` dazu.
      // Damit der Ball nicht neben der entzerrt gezeichneten Hand schwebt, bekommt er
      // denselben Zeichen-Versatz. Ein FLIEGENDER Ball (Pass/Wurf) traegt keine traegerId
      // und bleibt unveraendert auf seiner interpolierten Bahn.
      let bvx=0, bvy=0, handOffX=0, traeger=null;
      if(fsBall.traegerId!=null){
        traeger=FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===fsBall.traegerId);
        if(traeger){
          bvx=traeger._zvx||0; bvy=traeger._zvy||0;
          // Ball IN der Hand statt vor der Bauchmitte (Chris, 03.09.: "die Spieler den
          // tragen"): seitlicher Versatz aus den gemessenen Handpunkten (BK_HAND_*, s.
          // dort). Nur Basketball — der Puck liegt am Schlaeger, kein Handpunkt noetig,
          // und die Freiwurf-Formation traegt denselben traegerId-Pfad mit, was hier
          // gewollt ist (der Schuetze haelt den Ball dort genauso in der Hand).
          // NUR Basketball/Football — derselbe gemessene Handpunkt (docs/design/
          // sprite-handpunkte.md) traegt beide: ein getragener Football liegt wie ein
          // Basketball in der vorderen Hand, kein football-eigenes Messblatt noetig
          // (Chris' Auftrag Punkt 6: "denselben Handpunkt-Mechanismus... fuer einen
          // getragenen Football"). Der Puck liegt am Schlaeger, kein Handpunkt noetig.
          if(feldspielDisc==="basketball"||feldspielDisc==="football"){
            const rBlick=blickAus(traeger);
            const fSpalte=Math.floor((t*7+traeger.id)%ANIBILDER.walk);
            // Alle vier Blickrichtungen jetzt aus einer gemessenen Tabelle (Nachtrag
            // 26.09., s. BK_HAND_HINTEN/-VORN oben) statt "links"/"rechts" gemessen und
            // "hinten"/"vorn" auf einen nie eigens vermessenen Festwert zurueckfallen zu
            // lassen.
            const hp=rBlick===1?BK_HAND_LINKS[fSpalte]:rBlick===3?BK_HAND_RECHTS[fSpalte]
                    :rBlick===0?BK_HAND_HINTEN[fSpalte]:BK_HAND_VORN[fSpalte];
            // bauSkala(b) (04.09., s. Kommentar bei zeichneSprite/bauSkala oben) fehlte hier
            // urspruenglich — ohne sie wuerde ein Ball bei einem Traeger mit eigenem
            // Skala-Flag leicht neben der (dann groesseren) Hand schweben. Heute inert fuer
            // jeden bestehenden Charakter (Default 1), aber korrekt fuer den Fall, dass
            // b.skala spaeter auch bei einem Basketball-/Football-Spieler zum Einsatz kommt.
            handOffX=(hp[0]-32)*(groesseFaktor(traeger.groesse)*hoehenKorrektur(traeger)*bauSkala(BAU[traeger.n]||BAU_STD));
          }
        }
      }
      const bx=fsBall.x+bvx+handOffX, by=fsBall.y+bvy;
      if(istFootball()){
        // DER FOOTBALL. Kein Dribbeln (anders als Basketball) — fester Schlagschatten am
        // Fuss des Traegers statt der Dribbel-Amplitude, sonst dieselbe getragen/
        // geflogen-Unterscheidung ueber traegerId wie beim Basketball.
        ctx.save();
        if(traeger){
          ctx.fillStyle="rgba(0,0,0,.22)";
          ctx.beginPath();ctx.ellipse(bx,traeger.y+bvy+19,6,2.5,0,0,6.3);ctx.fill();
        }
        if(fkDa("ball_football")){
          ctx.save();ctx.translate(bx,by-26);
          // Laengsachse in Bewegungsrichtung drehen (Kenneys Sprite ist 14x16, die
          // Naehte laufen laengs) — ohne Drehung laege der Ball immer "quer".
          ctx.rotate(Math.atan2((traeger&&traeger._zvy)||0,(traeger&&traeger._zvx)||1));
          ctx.drawImage(fkBild.ball_football,-7,-8,14,16);
          ctx.restore();
        } else {
          ctx.fillStyle="#7a4a26";
          ctx.beginPath();ctx.ellipse(bx,by-26,8,5,0,0,6.3);ctx.fill();
          ctx.strokeStyle="rgba(250,250,250,.85)";ctx.lineWidth=1;
          ctx.beginPath();ctx.moveTo(bx-4,by-26);ctx.lineTo(bx+4,by-26);ctx.stroke();
        }
        ctx.restore();
      } else if(istHockey()){
        // H5 -- PUCK-SCHWEIF BEIM SCHLAGSCHUSS (A, Prio 3, docs/design/broadcast-optik-
        // feldspiel-27-09.md Abschnitt 5, FoxTrax-Zitat, "sparsam"): nur waehrend der
        // Puck FLIEGT (keine traegerId) und nur beim Schlagschuss (schuetze.schussArt,
        // von wirf() gesetzt) -- ein kurzer Schweif in Flugrichtung, blau, bei
        // tier==="fern" rot. Bewusst KEINE km/h-Zahl (Bauplan: "die Flugdauer ist eine
        // Konstante ... eine erfundene Zahl, die nach Leistung aussieht"). Reine
        // Zeichnung, liest nur fsLive.ball.flug/schuetze.schussArt, kein rr().
        const flugAn=fsLive.ball.flug;
        if(flugAn&&flugAn.schuetze&&flugAn.schuetze.schussArt==="schlag"){
          const laenge=18, richtung=Math.atan2(flugAn.nach.y-flugAn.von.y,flugAn.nach.x-flugAn.von.x);
          ctx.save();
          ctx.strokeStyle=flugAn.fern?"rgba(214,58,58,.55)":"rgba(58,120,214,.55)";
          ctx.lineWidth=3; ctx.lineCap="round";
          ctx.beginPath(); ctx.moveTo(bx,by-6);
          ctx.lineTo(bx-Math.cos(richtung)*laenge,by-Math.sin(richtung)*laenge-6);
          ctx.stroke();
          ctx.restore();
        }
        // DER PUCK. Eine flache schwarze Scheibe, tief am Eis statt auf Ballhoehe: der
        // Basketball wird 26 bis 35 px ueber dem Fuss gezeichnet, weil er getragen und
        // geprellt wird. Ein Puck liegt auf dem Eis. Die leichte Ellipse (breiter als
        // hoch) ist die Draufsicht der Scheibe, der helle Bogen oben ihre Kante.
        ctx.save();
        ctx.fillStyle="rgba(10,16,24,.28)";
        ctx.beginPath();ctx.ellipse(bx,by-3,7.5,3,0,0,6.3);ctx.fill();
        ctx.fillStyle="#15181d";
        ctx.beginPath();ctx.ellipse(bx,by-6,6.5,3.4,0,0,6.3);ctx.fill();
        ctx.strokeStyle="rgba(200,214,230,.55)";ctx.lineWidth=1;
        ctx.beginPath();ctx.ellipse(bx,by-7,6.5,3.4,0,Math.PI,2*Math.PI);ctx.stroke();
        ctx.restore();
      } else {
        // Bodenschatten fuer den getragenen/gedribbelten Ball (Fables Fund, 03.09.: kein
        // Schatten heisst der Ball wirkt, als schwebe er frei — der Spielerschatten oben
        // hat genau dasselbe Problem nicht, weil er fest am Boden klebt). Groesse/
        // Deckkraft folgen dem Dribbel-Takt ueber dieselbe dip-Groesse, die auch die
        // Hoehe treibt (fsBall.y=traeger.y+18+dip, s. BK_DRIBBEL_* oben): am Boden
        // (naehe=1) dunkler/breiter, an der Hand (naehe=0) kaum sichtbar.
        // HOEHE STATT BODENPUNKT (Benchmark 17.11.): ein Wurf traegt seine Hoehe `fsBall.z`
        // (bkBogenZ) und endet auf Ringhoehe; nach dem Wurf zeigt bkNachlaufBall() den Ball im
        // Netz bzw. beim Abprallen. Getragene/gepasste Baelle: Hoehe 26 wie bisher.
        const nl=bkNachlaufBall();
        const gx=nl?nl.x:bx, gy=nl?nl.y:by, gz=nl?nl.z:(fsBall.z!=null?fsBall.z:26);
        if(traeger&&!nl){
          const naehe=Math.max(0,Math.min(1,(fsBall.y-traeger.y-18)/BK_DRIBBEL_AMPLITUDE));
          ctx.fillStyle="rgba(0,0,0,"+(0.12+naehe*0.28)+")";
          ctx.beginPath();
          ctx.ellipse(bx,traeger.y+bvy+19,6+naehe*4,2.5+naehe*1.5,0,0,6.3);
          ctx.fill();
        } else if(gz>27||nl){
          // Schatten des fliegenden Balls am Boden — macht die Hoehe lesbar.
          ctx.fillStyle="rgba(0,0,0,.18)";
          ctx.beginPath();ctx.ellipse(gx,gy+2,5,2.2,0,0,6.3);ctx.fill();
        }
        const bd=BK_FIBA.ballD, cy=gy-gz;
        if(bkDa("ball")){
          ctx.drawImage(bkBild.ball,gx-bd/2,cy-bd/2,bd,bd);
        } else {
          ctx.fillStyle="#e8823a";
          ctx.beginPath();ctx.arc(gx,cy,bd/2-1,0,6.3);ctx.fill();
          ctx.strokeStyle="rgba(40,20,5,.6)";ctx.lineWidth=1;
          ctx.beginPath();ctx.arc(gx,cy,bd/2-1,0,6.3);ctx.stroke();
        }
      }
    }
    // Vordere Ebene der Korbanlage NACH dem Ball: der Ball faellt durch den Ring ins Netz.
    if(feldspielDisc==="basketball")for(const links of [true,false])zeichneKorbAnlage(links,"vorne");
    if(feldspielDisc==="basketball")bkFxZeichne(); // EFFEKT-/TON-MODUL
    for(const f of floats){
      if(f._spieler==null)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      // _def (Chris' Fund, 29.08.: Highlights auch fuer Steal/Block, nicht nur fuer
      // Treffer) bekommt eine eigene Farbe (--crit), damit Abwehr- und Angriffs-Jubel
      // auf den ersten Blick auseinanderzuhalten sind.
      // DRITTE KLASSE `_wucht` (13.09.): der Bodycheck. Eigene Farbe (--wucht, in keiner
      // Teamfarbe und in keiner der beiden bestehenden Klassen enthalten) und eine eigene
      // Groesse zwischen Abwehr-Text (15) und Tor-Jubel (22) — sonst liest er sich entweder
      // wie ein Save oder wie ein Tor. Begruendung und Messung: docs/design/
      // hockey-ausdauer-checks-konzept-13-09.md, Abschnitt 3.4 Ursache A.
      ctx.fillStyle=f._wucht?css("--wucht"):f._def?css("--crit"):f._gross?css("--warn"):f._hilfe?"#9ec9ff":css("--ok");
      ctx.font=(f._gross?"800 22px":f._wucht?"800 18px":f._hilfe?"700 12px":"700 15px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
      let ort=null;
      for(let side=0;side<2&&!ort;side++){
        const u=FSTEAM[side].find(x=>x.id===f._spieler);
        // Zeichen-Versatz mitnehmen, sonst schwebt das "+2" neben dem Kopf, zu dem es gehoert.
        if(u)ort={x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)-30-((1-f.life)*20)};
      }
      if(ort)ctx.fillText(f.txt,ort.x,ort.y);
      ctx.globalAlpha=1;
    }
  }

  // BREAKING_BPM (Ziel 4, Opus-Plan Abschnitt 7.4): EINE Zahl, aus der Bewegung
  // (stepCypher()s Wippen), Bild-Puls (zeichneBreaking()s Survivor-Kern-Puls, und
  // breaking.tsxs Druckwelle) UND Ton (TON_KATALOG.breaking, s. dort) dieselbe
  // Zeitbasis ziehen — statt dreier unabhaengig gewaehlter Zahlen, die zufaellig
  // synchron wirken oder eben nicht. 100 BPM ist ein typisches Breaking-/Boom-Bap-Tempo
  // (60/100 = 0,6 s je Schlag). Rein praesentational: fliesst in keine Formel ein.

  // ===================================================================================
  // KAMERA-MODUL — Halbfeld-/Folgekamera fuer die Feldspiele (Benchmark Basketball Runde 2,
  // 17.11., docs/design/benchmark-basketball-17-11.md Abschnitt 7.3). REINE ANZEIGE: liest den
  // Ball, den Ballbesitz und den laufenden Wurf, schreibt nichts, das eine Formel liest
  // (Fingerabdruck unveraendert, gezeigt = gebucht unberuehrt — die Linien liegen weiter genau
  // dort, wo die Logik misst; die Kamera schiebt und vergroessert nur das ganze Bild).
  //   * Halbfeld: Bildausschnitt mit `zoom` auf die Angriffshaelfte, Mitte zwischen Ball und
  //     angegriffenem Korb (`korbZug`), quer weich zur Feldmitte gezogen (`querZug`).
  //   * Weicher Schwenk: kritisch gedaempfte Annaeherung in Wandzeit (`daempfung` je Sekunde),
  //     beim Ballbesitzwechsel faehrt das Bild also sichtbar mit statt zu springen.
  //   * Kurzer Zoom bei Dunk und Dreier: `nahZoom` auf den Ring, `nahDauer` s lang ab Abwurf.
  //   * Der Ausschnitt bleibt immer innerhalb der Leinwand (kein schwarzer Rand).
  // Parameter je Disziplin in FELDSPIEL_ART[d].kamera; ohne Block steht die alte Totale.
  // Abschaltbar: window.__arena.feldKamera(false) (Totale), Vorgabe an.
  // ===================================================================================
  let fkAn=true, fkZustand=null, fkLetzteWand=0;
  const FK_GESEHEN=new WeakSet();
  const feldKameraVon=()=>{ const a=(typeof FELDSPIEL_ART!=="undefined")&&FELDSPIEL_ART[feldspielDisc]; return a&&a.kamera?a.kamera:null; };
  function feldKameraZiel(k){
    const fl=fsLive&&fsLive.ball.flug, tr=fsLive&&fsLive.ball.traeger;
    const seite=fl&&fl.schuetze?fl.schuetze.side:fl&&fl.passgeber?fl.passgeber.side:tr?tr.side:(fsLive?fsLive.amBall:0);
    const korbX=korbXVon(seite);
    const bx=fsBall&&fsBall.sichtbar?fsBall.x:W/2, by=fsBall&&fsBall.sichtbar?fsBall.y:H/2;
    let z=k.zoom, cx=bx+(korbX-bx)*k.korbZug, cy=by+(H/2-by)*k.querZug;
    if(!fsLive||fsLive.phase==="viertelpause"||done){ z=1; cx=W/2; cy=H/2; }
    else if(fsLive.phase==="freiwurf"){ z=k.zoom; cx=korbX+(W/2-korbX)*0.25; cy=H/2; }
    if(fl&&(fl.art==="wurf"||fl.art==="alley")&&(fl.tier==="dunk"||fl.fern||fl.art==="alley")&&!FK_GESEHEN.has(fl)){
      FK_GESEHEN.add(fl); fkZustand.nahBis=fkLetzteWand+k.nahDauer; fkZustand.nahX=korbX;
    }
    // EFFEKT-/TON-MODUL: ein Dunk/Dreier, der eben am Ring ankam (Spielzeit), haelt den
    // Nahzoom ebenfalls — so steht er auch im Standbild (Sonde szeneFeldspiel) und nach Sprung.
    if(typeof bkFx!=="undefined"&&bkFx.length){
      const e=bkFx[bkFx.length-1];
      if(e.art==="treffer"&&(e.dunk||e.fern)&&bkAnzeigeUhr-e.t0<k.nahDauer*0.7){ fkZustand.nahBis=Math.max(fkZustand.nahBis,fkLetzteWand+0.05); fkZustand.nahX=e.x; }
    }
    if(fkZustand.nahBis>fkLetzteWand){ z=k.nahZoom; cx=fkZustand.nahX+(W/2-fkZustand.nahX)*k.nahVersatz; cy=H/2-H*0.04; }
    return {z,cx,cy};
  }
  // Einmal je Bild: Zustand weich nachfuehren, dann Transformation setzen. Gibt true zurueck,
  // wenn transformiert wurde (Aufrufer macht ctx.save/restore).
  function feldKameraAnwenden(){
    const k=feldKameraVon();
    const jetzt=(typeof performance!=="undefined"&&performance.now)?performance.now()/1000:0;
    const dt=fkLetzteWand?Math.min(0.1,Math.max(0,jetzt-fkLetzteWand)):0; fkLetzteWand=jetzt;
    if(!k||!fkAn){ fkZustand=null; return false; }
    if(!fkZustand)fkZustand={z:1,cx:W/2,cy:H/2,nahBis:0,nahX:W/2};
    const ziel=feldKameraZiel(k);
    const a=1-Math.exp(-k.daempfung*dt), az=1-Math.exp(-k.zoomDaempfung*dt);
    fkZustand.z+=(ziel.z-fkZustand.z)*az;
    fkZustand.cx+=(ziel.cx-fkZustand.cx)*a; fkZustand.cy+=(ziel.cy-fkZustand.cy)*a;
    const z=Math.max(1,fkZustand.z), hw=W/(2*z), hh=H/(2*z);
    const cx=Math.max(hw,Math.min(W-hw,fkZustand.cx)), cy=Math.max(hh,Math.min(H-hh,fkZustand.cy));
    if(z<1.001&&Math.abs(cx-W/2)<0.5&&Math.abs(cy-H/2)<0.5)return false;
    ctx.translate(W/2,H/2); ctx.scale(z,z); ctx.translate(-cx,-cy);
    fkZustand.anzeige={z,cx,cy};
    return true;
  }
  // Bildschirm -> Feld (fuer Klicks auf Figuren, s. Fokus-Klick auf der Leinwand).
  function feldKameraInvers(mx,my){
    const a=fkZustand&&fkZustand.anzeige; if(!a||!fkAn||!feldKameraVon())return {x:mx,y:my};
    return {x:(mx-W/2)/a.z+a.cx, y:(my-H/2)/a.z+a.cy};
  }
  function zeichneFeldspielMitKamera(){
    ctx.save();
    try{ feldKameraAnwenden(); zeichneFeldspiel(); } finally { ctx.restore(); }
  }


  // ===================================================================================
  // EFFEKT-/TON-MODUL BASKETBALL (Benchmark Runde 2, 17.11., Bogen-Zeilen 2/8/9). REINE
  // ANZEIGE: eine kleine Ereignis-Warteschlange (hoechstens BK_FX_MAX Eintraege, in Mess-
  // laeufen also kein Speicherwachstum), gefuellt an den Stellen, an denen der Ball am Ring
  // ankommt oder geblockt wird; gelesen nur in zeichneFeldspiel. Kein rr(), keine Felder an
  // Spielern (Fingerabdruck unberuehrt).
  //   * Ringwackeln     bei Ringtreffer (Fehlwurf) gedaempfte Schwingung, beim Dunk staerker
  //                     und mit Neigung (der ganze Korb samt Ring wackelt, PNG oder Primitiv)
  //   * Dunk            Funkenkranz am Ring, Staubring bei der Landung
  //   * Dreier          Leuchtspur hinter dem Ball, Goldfunken bei Treffer
  //   * Block           weisser Stern + Splitter am Blockpunkt
  //   * Staub/Schweiss  Staubwoelkchen beim Abstoppen (Pull-up) und Absprung (Drive),
  //                     Schweisstropfen beim Drive
  //   * Ton             WebAudio-Synthese aus den Bausteinen tonKlick/tonSchlag/tonMetall/
  //                     tonRauschen (kein Asset): Swish != Ringtreffer != Brett/Block, Dunk-
  //                     Wumms, Turnschuh-Quietschen, Publikum steigt bei knappem Stand im
  //                     letzten Viertel an. Erst nach einer Nutzergeste (Autoplay-Regel),
  //                     abschaltbar: window.__arena.bkSynthTon(false), gemerkt in
  //                     localStorage "bkSynthTon". Lautstaerke/Stumm ueber bkPegel (gleicher
  //                     Regler wie alle Basketball-Toene).
  // ===================================================================================
  const BK_FX_MAX=24;
  let bkFx=[], bkFxSpur=[], bkGesteDa=false;
  let bkSynthAn=(()=>{ try{ return localStorage.getItem("bkSynthTon")!=="0"; }catch(e){ return true; } })();
  try{
    if(typeof document!=="undefined"&&document.addEventListener){
      const geste=()=>{ bkGesteDa=true; };
      document.addEventListener("pointerdown",geste,{once:true,capture:true});
      document.addEventListener("keydown",geste,{once:true,capture:true});
    }
  }catch(e){}
  function bkFxPush(e){ if(feldspielDisc!=="basketball")return; e.t0=bkAnzeigeUhr; bkFx.push(e); if(bkFx.length>BK_FX_MAX)bkFx.shift(); }
  function bkFxNeuesSpiel(){ bkFx=[]; bkFxSpur=[]; }
  function bkTon(art){
    if(!bkSynthAn||!bkGesteDa||stumm||(typeof schnelldurchAktiv!=="undefined"&&schnelldurchAktiv))return;
    try{
      if(art==="swish"){ tonRauschen(0.22,5200,0.16); tonKlick(0.10,6500,0.05); }
      else if(art==="ring"){ tonMetall(0.30,1180,0.32); tonSchlag(0.12,420,240,0.10); }
      else if(art==="brett"){ tonSchlag(0.36,190,70,0.14); tonKlick(0.18,900,0.04); }
      else if(art==="dunk"){ tonSchlag(0.55,120,45,0.30); tonMetall(0.26,760,0.45); tonRauschen(0.14,900,0.6); }
      else if(art==="block"){ tonSchlag(0.40,260,90,0.12); tonKlick(0.22,1400,0.05); }
      else if(art==="quietschen"){ tonSchlag(0.07,2600,3500,0.07); }
      else if(art==="publikum"){ tonRauschen(0.16,800,1.3); }
    }catch(e){}
  }
  // Ein Ereignis wird beim ersten Zeichnen "gehoert": Ton genau einmal, danach nur Bild.
  function bkFxTonEinmal(e){
    if(e.tonGespielt)return; e.tonGespielt=true;
    if(e.art==="treffer"){ bkTon(e.dunk?"dunk":"swish"); if(e.knapp)bkTon("publikum"); }
    else if(e.art==="ring")bkTon(e.brett?"brett":"ring");
    else if(e.art==="block")bkTon("block");
    else if(e.art==="quietschen")bkTon("quietschen");
  }
  // Ring-Auslenkung je Seite (links = Korb bei kleinem x): {dx,dy,rot}
  function bkRingWackeln(links){
    let dx=0, dy=0, rot=0;
    for(const e of bkFx){
      if(e.links!==links||!(e.art==="ring"||(e.art==="treffer"&&e.dunk)))continue;
      const t=bkAnzeigeUhr-e.t0; if(t<0||t>0.9)continue;
      const amp=(e.art==="treffer"?3.6:e.brett?1.2:2.2)*Math.exp(-t*5.5);
      dy+=Math.sin(t*38)*amp; dx+=Math.sin(t*29+1)*amp*0.35;
      if(e.art==="treffer")rot+=Math.sin(t*31)*0.035*Math.exp(-t*5);
    }
    return {dx,dy,rot};
  }
  // Drei-Punkte-Spur: die Flugbahn der letzten ~30 % eines Distanzwurfs, aus derselben
  // Bahnformel wie der Ball selbst (bkBogenZ) — stimmt auch im Standbild.
  function bkFxSpurPflegen(){
    bkFxSpur=[];
    const fl=fsLive&&fsLive.ball.flug;
    if(!(fl&&fl.art==="wurf"&&fl.fern))return;
    const ph=Math.min(1,fl.t/fl.dauer), hoch=Math.min(70,18+feldLogikDist(fl.von,fl.nach)*0.32);
    for(let k=12;k>=0;k--){
      const q=ph-k*0.025; if(q<0)continue;
      bkFxSpur.push({x:fl.von.x+(fl.nach.x-fl.von.x)*q, y:fl.von.y+(fl.nach.y-fl.von.y)*q-bkBogenZ(q,hoch)});
    }
  }
  function bkFxZeichne(){
    bkFxSpurPflegen();
    if(bkFxSpur.length>1){
      ctx.save(); ctx.lineCap="round";
      for(let i=1;i<bkFxSpur.length;i++){
        const a=i/bkFxSpur.length;
        ctx.strokeStyle="rgba(255,196,64,"+(a*0.75)+")"; ctx.lineWidth=1+a*4;
        ctx.beginPath(); ctx.moveTo(bkFxSpur[i-1].x,bkFxSpur[i-1].y); ctx.lineTo(bkFxSpur[i].x,bkFxSpur[i].y); ctx.stroke();
      }
      ctx.restore();
    }
    // Staub/Schweiss aus den Wurf-Absichten (LAUFWEG-MODUL), Ereignis je Wurf einmal.
    if(typeof laufwegeVon==="function"&&laufwegeVon()){
      for(const team of FSTEAM)for(const u of team){
        const z=lwZ(u), tw=bkAnzeigeUhr-z.wurfT;
        if(z.wurfArt&&tw>=0&&tw<0.5&&z.fxWurfT!==z.wurfT){
          z.fxWurfT=z.wurfT;
          if(z.wurfArt==="pullup"||z.wurfArt==="drive"||z.wurfArt==="postup")
            bkFxPush({art:"staub",x:u.x,y:u.y+19,schweiss:z.wurfArt==="drive",id:u.id});
          if(z.wurfArt==="pullup")bkFxPush({art:"quietschen"});
        }
        if(z.art==="backdoor"&&z.fxCutBis!==z.bis){ z.fxCutBis=z.bis; bkFxPush({art:"staub",x:u.x,y:u.y+19}); bkFxPush({art:"quietschen"}); }
      }
    }
    const F=BK_FIBA;
    for(const e of bkFx){
      const t=bkAnzeigeUhr-e.t0; if(t<0)continue;
      bkFxTonEinmal(e);
      if(e.art==="treffer"&&(e.dunk||e.fern)&&t<0.7){
        const kx=e.x, ry=e.y-F.ringZ, n=e.dunk?14:10, r=8+t*(e.dunk?70:50), a=1-t/0.7;
        ctx.save(); ctx.globalAlpha=a;
        for(let i=0;i<n;i++){
          const w=i/n*Math.PI*2+(e.dunk?0:0.2);
          ctx.strokeStyle=e.dunk?(i%2?"#ffe08a":"#ff8a3a"):"#ffd34a"; ctx.lineWidth=e.dunk?2.4:1.8;
          ctx.beginPath(); ctx.moveTo(kx+Math.cos(w)*r*0.55,ry+Math.sin(w)*r*0.55*0.7);
          ctx.lineTo(kx+Math.cos(w)*r,ry+Math.sin(w)*r*0.7); ctx.stroke();
        }
        if(e.dunk&&t<0.18){ ctx.globalAlpha=(1-t/0.18)*0.8; ctx.fillStyle="#fff7d6";
          ctx.beginPath(); ctx.ellipse(kx,ry,F.ringRx*1.6,F.ringRy*1.6,0,0,6.3); ctx.fill(); }
        ctx.restore();
        if(e.dunk&&t>0.32&&t<0.9){ // Landung: Staubring unter dem Korb
          const q=(t-0.32)/0.58;
          ctx.save(); ctx.globalAlpha=(1-q)*0.45; ctx.strokeStyle="#d8d0c0"; ctx.lineWidth=3*(1-q)+1;
          ctx.beginPath(); ctx.ellipse(kx+(e.links?18:-18),e.y+14,10+q*30,4+q*10,0,0,6.3); ctx.stroke(); ctx.restore();
        }
      } else if(e.art==="block"&&t<0.55){
        const a=1-t/0.55, r=10+t*60;
        ctx.save(); ctx.globalAlpha=a; ctx.strokeStyle="#fff6c8"; ctx.lineWidth=3.5; ctx.lineCap="round";
        for(let i=0;i<8;i++){ const w=i/8*Math.PI*2;
          ctx.beginPath(); ctx.moveTo(e.x+Math.cos(w)*r*0.35,e.y+Math.sin(w)*r*0.35); ctx.lineTo(e.x+Math.cos(w)*r,e.y+Math.sin(w)*r); ctx.stroke(); }
        ctx.fillStyle="rgba(255,255,255,"+(a*0.6)+")"; ctx.beginPath(); ctx.arc(e.x,e.y,5*(1-t),0,6.3); ctx.fill();
        ctx.restore();
      } else if(e.art==="staub"&&t<0.6){
        const q=t/0.6;
        ctx.save(); ctx.globalAlpha=(1-q)*0.5; ctx.fillStyle="#cfc6b4";
        for(let i=0;i<5;i++){ const w=Math.PI*(0.15+i*0.17);
          ctx.beginPath(); ctx.arc(e.x+Math.cos(w)*(6+q*16)*(i%2?1:-1),e.y-Math.sin(w)*q*6,2+q*4,0,6.3); ctx.fill(); }
        if(e.schweiss&&t<0.45){ ctx.globalAlpha=(1-t/0.45)*0.85; ctx.fillStyle="#bfe6ff";
          for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(e.x+(i-1)*7+(i-1)*t*30,e.y-46-t*20+t*t*120,1.6,0,6.3); ctx.fill(); } }
        ctx.restore();
      }
    }
  }

  const BREAKING_BPM=100;
  // B5 (Broadcast-Optik-Recherche 27.09.): Dauer des "GEBROCHEN"-Stempels in Buehnenzeit
  // (buehneT-Domaene, also real ablaufend, keine Enthuellungs-Pause, s. zeichneBreaking()).
  const BRUCH_STEMPEL_DAUER=0.8;

