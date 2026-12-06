  // ================= stepParcours(): DER LAEUFER SELBST REAGIERT (Ziel 3, Opus-Plan =========
  // Zehn-Disziplinen 10.09., Abschnitt 4.3, M2). Bisher reagierte an einer Falle sichtbar nur
  // die Falle (zeichneFalleTakeshi, Ticker, schwebende Texte) — der Laeufer selbst lief mit
  // unveraendertem Schrittzyklus weiter, auch waehrend er festhing oder gerade lag. Diese
  // Funktion liest AUSSCHLIESSLICH Felder, die stepSpurt() (oben, `:19486ff`) laengst schreibt
  // und die schon VOR dieser PR fuer die eigentliche Simulation galten (`u.huerde`, `u.stolper`,
  // `u.fallen[].aus`, `u.raus`) — genau der "NUR gelesen, nie geschrieben"-Vertrag, den
  // stepKuer() fuer u.aktuell/u.summe vormacht (s. Kommentar dort, `:12013`). Geschrieben
  // werden nur NEUE, praesentationale `viz*`-Felder: kein `rr()`, kein `u.pos`, keine
  // Ruecklesung durch `MOTOREN["takeshis-castle"].wert()` — derselbe Vertrag wie
  // `buehnenBewegung()` (`:11870-11878`) und `bahnBewegung()` selbst (Kommentar oben, `:20020`).
  //
  // ZUSTAENDE, alle aus vorhandenen Daten abgeleitet (Plan-Wortlaut):
  //   laufen         -- Normalzustand, weder Falle noch Sturz.
  //   fallenkontakt  -- u.huerde>0: der Laeufer haengt gerade in einer Falle (Zeitpreis
  //                     laeuft, egal ob es am Ende sauber, mit Durchbruch oder als Sturz
  //                     endet). u.vizFalleTyp haelt fest WELCHE (aus u.fallen[].typ), fuer M4.
  //   sturz          -- die Falle endete als echter Sturz (u.fallen[].aus==='sturz'), solange
  //                     der physische Stolper-Malus (u.stolper) laeuft. `durchbruch` (WUCHT
  //                     gelingt, kurzer u.stolper) zaehlt bewusst NICHT als Sturz -- das ist
  //                     Muskel, kein Fallen, s. BAHN_ART-Kommentar "durchgebrochen" `:19708`.
  //   aufrappeln     -- rein kosmetischer Nachlauf, sobald u.stolper physisch abgelaufen ist:
  //                     ohne ihn sprang die Figur im selben Bild von "liegt" auf "rennt voll",
  //                     was bei einer Sturzdisziplin unglaubwuerdig aussah. `vizAufrappelnT`
  //                     ist ein NEUER, rein visueller Timer -- er verlaengert nichts an der
  //                     Simulation (die laeuft ab `u.stolper<=0` bereits mit vollem Tempo
  //                     weiter, s. tempoVon `:19372`), nur die Anzeige zeigt kurz ein Taumeln.
  //   ausgeschieden  -- u.raus (die bestehende Nerven-Ausscheide-Bedingung, `:19749-19769`,
  //                     im Rezept-Kommentar "wer dreimal faellt, ist raus" beschrieben, `:18350`
  //                     -- ein Zaehler dafuer ist nicht noetig, u.raus deckt es ab).
  //
  // Kein init-Block in der LAEUFER-Fabrik noetig: wie u.vizSpur bei stepKuer (`:12033`)
  // initialisiert sich jedes Feld beim ersten Bild dieser Funktion selbst.
  const PARCOURS_AUFRAPPELN_T=0.35;
  function stepParcours(dt,art){
    // EIGENE SCHRITTPHASE STATT DER EINGEFRORENEN WELTUHR (Bahn-Animation, 14.09.), derselbe
    // Befund und dieselbe Formel wie bei stepStaffel (s. dortiger Kommentar) und stepZeitfahren
    // (Ursprung, PR #908): `t` zaehlt auf der Bahn nie hoch, also braucht jede Bahn-Disziplin
    // ihre eigene, aus `u.v` gespeiste Phase, sonst bleibt der Bildindex in zeichneSprite()
    // je Laeufer konstant. Anders als bei Staffel gibt es bei Takeshi keinen "wartet"-Zustand
    // -- alle Laeufer starten gemeinsam (kein `startAbstand`, s. BAHN_ART-Kommentar bei
    // bahnRangliste) -- deshalb reicht dieselbe Bedingung wie bei Zeitfahren/Climbing,
    // `u.fertig==null`. u.v ist ueber tempoVon() bereits 0, waehrend `u.huerde>0` (in einer
    // Falle haengend, s. dort `*(u.huerde>0?0:1)`) -- die Schrittphase bleibt also von selbst
    // stehen, waehrend der Laeufer feststeckt, ohne dass diese Funktion das extra pruefen
    // muesste. Waehrend eines echten Sturzes (u.stolper>0, vizZustand "sturz") zeigt
    // zeichneSprite ohnehin die feste "liegt"-Pose ueber `u.down` (s. dort `u.down?n-1:...`),
    // unabhaengig vom Wert dieser Phase -- ein Weiterlaufen der Phase waehrend des Liegens
    // aendert also nichts Sichtbares. DERSELBE VERTRAG wie oben: neues, rein
    // praesentationales viz*-Feld, kein rr(), keine Ruecklesung in wert().
    const dtSicht=dt*zeitFaktor();
    for(const u of LAEUFER){
      if(u.vizZustand==null){ u.vizZustand="laufen"; u.vizFalleTyp=null; u.vizAufrappelnT=0; u.vizSchritt=(u.id||0)*2.3; }
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      if(u.raus){ u.vizZustand="ausgeschieden"; continue; }
      if(u.fertig!=null){ u.vizZustand="laufen"; u.vizFalleTyp=null; continue; }
      const letzteFalle=(u.fallen&&u.fallen.length)?u.fallen[u.fallen.length-1]:null;
      if(u.stolper>0 && letzteFalle && letzteFalle.aus==="sturz"){
        u.vizZustand="sturz"; u.vizFalleTyp=letzteFalle.typ; u.vizAufrappelnT=PARCOURS_AUFRAPPELN_T;
      } else if(u.vizZustand==="sturz"){
        // u.stolper ist in diesem Bild abgelaufen -- physisch rennt die Figur schon wieder
        // voll (s. Kommentar oben), der Uebergang bleibt rein kosmetisch beim Taumeln.
        u.vizZustand="aufrappeln";
      } else if(u.vizZustand==="aufrappeln"){
        u.vizAufrappelnT=Math.max(0,u.vizAufrappelnT-dt);
        if(u.vizAufrappelnT<=0){ u.vizZustand="laufen"; u.vizFalleTyp=null; }
      } else if(u.huerde>0){
        u.vizZustand="fallenkontakt";
        if(letzteFalle)u.vizFalleTyp=letzteFalle.typ;
      } else {
        u.vizZustand="laufen"; u.vizFalleTyp=null;
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Ausscheide-Zweig der Hindernis-Schleife aus stepSpurt() (Nerven am Ende), Aufruf dort als
  // `if(BA().nervenKosten && u.nerven<=0){ takeshiAusscheiden(u,A); break; }` -- das `break` (Schleife ueber die
  // Hindernisse verlassen) bleibt im Chassis. Kein rr().
  function takeshiAusscheiden(u,A){
    // AUSSCHEIDE-ORDNUNG NACH STRECKE, NICHT NACH REIHENFOLGE. Vorher platzierte
    // "90+rennFertig.length*0.001" den ZUERST Ausgeschiedenen am besten — verkehrt
    // herum: real gilt, wer laenger durchhaelt, hat mehr geleistet (Sasuke, ANW,
    // Takeshi ordnen alle nach erreichter Stufe). Jetzt nach `u.pos` (0..1 Strecke):
    // je weiter gekommen, desto naeher an den Finishern (< 90). Bericht Teil 2.2 (b) /
    // 3.3, Patch T0.
    u.raus=true; u.fertig=90+(1-u.pos)*10;
    rennFertig.push(u);
    // TON (Ziel 3, A4): dieser Zweig laeuft nur, wenn BA().nervenKosten gesetzt ist
    // -- exklusiv Takeshi (s. Katalog :18158) -- die A.takeshi-Gate ist hier nur
    // Verteidigung in der Tiefe, nicht die eigentliche Schranke.
    // N-Fix (PR 0.4 #5): "tor" war der Zielklang, semantisch falsch fuer ein
    // Ausscheiden (Review PR #883) -- die Strecke hat an drei Stellen echtes Wasser
    // (steine/brueckenball/schlamm), "platsch" (bislang toter Katalogeintrag) passt
    // zum "im Wasser landen"-Charakter des Scheiterns.
    if(A.takeshi)sfx("takeshis-castle","platsch");
    schwebe({...laeuferSchwebeXY(u,-20),txt:"ausgeschieden",life:1.4,crit:true,_laeufer:u.id});
    // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): ein Ausscheiden
    // ist seltenes, sofort verstaendliches Bild-Ereignis -- immer big, wie Chris'
    // Hockey-Vorbild (Tor immer big) es fuer diese Bahn-Disziplin vorschreibt.
    // TK-4 (Abschnitt 5.3): eine CAPTION_AUSSCHEIDEN-Zeile, der Banner 400 ms NACH
    // diesem Schwebetext ("die Pointe folgt dem Platscher, nicht davor", Craig
    // Charles' Muster) -- die Ticker-Zeile selbst bleibt sofort und unveraendert,
    // nur der Callout wartet (s. feed()s sechster Parameter, nach K5s `kind`).
    feed(u.seite,u.n+" scheidet aus — Nerven am Ende nach "+u.gestolpert+
      " Stürzen bei "+Math.round(u.pos*100)+" % der Strecke.",true,
      waehleCaption(CAPTION_AUSSCHEIDEN,u.n),"ausgeschieden",400);
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Hindernis-Schleife von stepSpurt() gezogen (nach dem Fallen-Protokoll und dem Fallenton),
  // Aufruf dort als `if(A.gedraenge)takeshiGedraenge(u,A,h);`. Kein rr().
  function takeshiGedraenge(u,A,h){
    // GEDRAENGE AN DER FALLE (Chris 06.09.: "so chaotisch ... jeder versucht zu
    // ueberleben"; docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 3.1).
    // Das ist der Knock-Knock-Modus der Sendung: alle stuermen gleichzeitig auf
    // dieselbe Tuer, und wer mit vieren zugleich ankommt, braucht laenger. Beide
    // Seiten zaehlen — der Pulk kennt keine Vereine.
    //
    // OUTSMART, Saeule "die Luecke im Pulk" (Chris 06.09.: "gegner ... outsmarten,
    // weil takeshi ja als blaue diszi int awareness braucht"): mit `lesen:true`
    // zaehlt das BESSERE aus WUCHT ("Durchbrettern") und TECHNIK ("Falle lesen",
    // dort sitzen Intelligence 36 und Awareness 30). Der Bulle schiebt sich durch,
    // der Kluge sieht die Luecke. Gemessen ist genau dieser Schalter der einzige
    // im ganzen Versuch, der rho HEBT: 0,857 ohne, 0,878 mit (Abschnitt 3.2).
    //
    // KEIN rr()-Aufruf. Die Zufallsfolge jeder Bahn ohne `gedraenge` — Spurt,
    // Staffel, Zeitfahren, Klettern — bleibt dadurch Zug fuer Zug dieselbe.
    const G=A.gedraenge;
    const andere=LAEUFER.filter(o=>o!==u&&o.fertig==null&&Math.abs(o.pos-h)<=(G.radius??0.025)).length;
    // POD-DICHTE (02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 5.2): im
    // Vier-Team-Rennen stehen doppelt so viele Laeufer auf derselben Strecke. Die Bahnen
    // wachsen mit (BAHNEN_N), der Engpass an der Falle wuchs bisher NICHT mit — er zaehlt
    // nach Streckenposition, nicht nach Bahn. Das verdoppelte den Pulk-Preis je Falle und
    // frass den Tempo-Kanal (Speed/Stamina/Health lasen im Pod fast 0 %, Pp 26,5). Der
    // Pulk wird deshalb auf die Duell-Dichte umgerechnet (x 2/N): der Engpass ist im
    // Pod so viel breiter wie die Bahn. Im Duell ist der Faktor 1 (`bahnPodKader===null`),
    // dort rechnet die Zeile Zeichen fuer Zeichen wie vorher.
    const pulk=bahnPodKader?andere*2/bahnSeitenN():andere;
    const extra=Math.max(0,pulk-(G.frei??1));
    if(extra>0){
      const schieb=G.lesen?Math.max(u.WUCHT,u.TECHNIK):u.WUCHT;
      const preis=(G.preis??0.10)*extra*(1-0.8*schieb/100)*(bahnKursChaos||1);
      u.huerde+=preis; u.gedraengt=(u.gedraengt||0)+1; u.gedraengeZeit=(u.gedraengeZeit||0)+preis;
      // Derselbe Bucher wie oben: das Gedraenge ist Teil des Zeitpreises DIESER
      // Station, nicht der Laufstrecke dazwischen.
      u.hindernisZeit=(u.hindernisZeit||0)+preis;
      u.fallen[u.fallen.length-1].gedraenge=extra;
      // SICHTBARES GEDRAENGE (docs/design/takeshi-animationen-hilfe-behinderung-
      // recherche-06-09.md, Abschnitt 1.2/1.5): derselbe Ring, der im Kampf eine
      // Betaeubung markiert, liest sich an der Falle als Pulk-Welle. Reine
      // Zeichnung -- effekt() liest nur Bildschirmkoordinaten, schreibt nichts
      // zurueck, kein rr()-Aufruf. laeuferXY() statt camX/bahnY direkt: Takeshi
      // laeuft auf der ROUTE (istRoute()), deren Bildschirmkoordinaten von der
      // geraden Bahn abweichen (Catmull-Rom-Kurve statt x=pos*Breite) --
      // laeuferXY() kennt beide Faelle bereits (s. dort), camX/bahnY allein waere
      // fuer die Route falsch platziert.
      { const p=laeuferXY(u); effekt({typ:"welle",x:p.x,y:p.y,r:34,seite:u.seite,dauer:.5}); }
      schwebe({...laeuferSchwebeXY(u,-20),txt:"im Gedränge",life:.8,crit:false,_laeufer:u.id});
      // Ticker EINMAL je Falle und Pulk (ab `melden` Mitlaeufern). Je Laeufer
      // gemeldet waren es 39 Zeilen in einem Rennen — das haette die Fallen
      // aus dem Ticker gedraengt, statt sie zu wuerzen.
      const hi=HUERDEN_N().indexOf(h);
      if(extra>=(G.melden??1) && !bahnGedraengeGemeldet.has(hi)){
        bahnGedraengeGemeldet.add(hi);
        feed(u.seite,"Gedränge an "+(A.hindernisWort||"Hürde")+" "+(hi+1)+" — "+(andere+1)+" Mann an einer Stelle, "+u.n+" mittendrin.");
        // ENTFERNT (Audit-Punkt 7, Abschnitt 3.4): TK-4 hatte hier einen eigenen,
        // ungedrosselten callout()-Banner ("Gedränge!") -- `gedraenge` ist exklusiv
        // Takeshis eigene BAHN_ART-Konfiguration (Spurt setzt sie nie), und ein
        // Gedraenge ist kein Ausscheiden/Zieleinlauf/Fuehrungswechsel. Die
        // Ticker-Zeile direkt darueber (Play-by-Play) und der Schwebetext/die
        // Welle am Laeufer bleiben unveraendert -- nur der eigene Banner faellt weg.
      }
    }
  }

  // ===================================================================================
  // SONDEN TAKESHIS CASTLE (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenTakeshi()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenTakeshi(){ return {
    // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE) -- MESSHEBEL: takeshiKurs("alt"|"lang") setzt die Regel ausdruecklich (vor dem
    // Kader-Umschlag), ein Objekt {faktor, fallen, pusteJeRennen, route, zonen, tuempel} misst eine Variante des langen Kurses, null =
    // Umschlag/Vorgabe. Wirkt ab dem naechsten gebauten Rennen. Liefert den vorherigen Hebel (null = keiner) und die Konstanten zurueck.
    takeshiKurs:(r)=>{
      const vorher={explizit:TK_KURS_EXPLIZIT?{...TK_KURS_EXPLIZIT}:null, konstante:JSON.parse(JSON.stringify(TK_KURS_KONSTANTE))};
      if(r==="alt")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.alt;
      else if(r==="lang")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.lang;
      else if(r==="weit")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.weit;
      else if(r&&typeof r==="object")TK_KURS_EXPLIZIT={...(r.weltF?TK_KURS_KONSTANTE.weit:TK_KURS_KONSTANTE.lang),...r,regel:r.weltF?"weit":"lang"};
      else TK_KURS_EXPLIZIT=null;
      return vorher;
    },
    // Die Regel, die ein jetzt gebautes Takeshi-Rennen nehmen wuerde, und die des zuletzt gebauten Bahnrennens (Tests/HUD-Sonden),
    // dazu die Fallen-Anteile des Kurses, den ein jetzt gebautes Rennen nehmen wuerde.
    takeshiKursStand:()=>{ const w=takeshiKursWaehlen();
      return {waehlt:{...w}, rennen:{...bahnTkKurs},
        hindernisse:[...(w.faktor!==1?tkLangArt(w):BAHN_ART["takeshis-castle"]).hindernisse]}; },
    // u.WUCHT-VERTEILUNG (Bahn Paket 2, 02.10., Isolationspruefung fuer die rezept.WUCHT-
    // Kalibrierung): Median/Spanne des berechneten Sub-Skills ueber eine Aufstellung, reine
    // Diagnose, dasselbe Sichern/Bauen/Zuruecksetzen-Muster wie feldspielSubskills direkt
    // darueber. Gebraucht, weil `tackleAb` (s. BAHN_ART["takeshis-castle"]) gegen genau
    // diesen Median kalibriert ist ("liegt nach mengeAusEignung im Median bei 43") -- eine
    // Rezept-Aenderung, die den Median spuerbar verschiebt, verschiebt auch die Tackle-Quote,
    // ohne dass tackleAb selbst angefasst wurde.
    takeshiWuchtDiag:()=>{
      const dId="takeshis-castle";
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337);
      const werte=LAEUFER.map(u=>u.WUCHT).filter(v=>v!=null).sort((a,b)=>a-b);
      M.zurueck(g);
      if(!werte.length)return null;
      const mitte=Math.floor(werte.length/2);
      const median=werte.length%2?werte[mitte]:(werte[mitte-1]+werte[mitte])/2;
      return {median:Math.round(median*10)/10, min:werte[0], max:werte[werte.length-1], n:werte.length};
    },
  }; }

