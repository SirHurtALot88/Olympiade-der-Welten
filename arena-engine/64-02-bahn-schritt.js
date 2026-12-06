  function stepSpurt(dt){
    if(done)return;
    if(bahnCanyonAktiv){ stepClimbingCanyon(dt); return; }
    if(bahnHatzAktiv){ stepSpurtHatz(dt); return; }
    if(bahnHyroxAktiv){ stepSpurtHyrox(dt); return; }
    rennT+=dt;
    // S-N5b: Stationsduelle buchen (reine Buchhaltung neben dem Laeufer, s. stationsDuellSchritt).
    stationsDuellSchritt();
    // BROADCAST-HUD: Verlaufspuffer je Seite mitschreiben (nur push, s. Deklaration
    // an fortschrittVerlauf oben). Push-only bei echtem Fortschritt haelt den
    // Puffer klein und monoton in `p`, genau was staffelZeitDelta fuer die
    // Interpolation braucht.
    if(BA().staffel){
      for(let s=0;s<bahnSeitenN();s++){
        const p=gesamtfortschritt(s), buf=fortschrittVerlauf[s];
        if(!buf.length||p>buf[buf.length-1].p)buf.push({t:rennT,p});
      }
    }
    // ZEITFAHREN-STRECKE (28.11.): die lange Strecke ist `zfStreckeF()`-mal so lang (1 fuer jede andere Bahn).
    // TAKESHI-KURS (29.11.): der lange Kurs ist `kursF`-mal so lang (BA().kursF fehlt bei jeder anderen Bahn und im Grundkurs).
    const strecke=zfStreckeF()!==1?(W-170)*zfStreckeF():(BA().kursF?(W-170)*BA().kursF:W-170);
    for(const u of LAEUFER){
      if(u.fertig!=null)continue;
      // In der Staffel laeuft immer nur einer je Mannschaft. Die anderen stehen in ihrer
      // Wechselzone — sie verbrauchen keine Kraft und bewegen sich nicht.
      if(BA().staffel && !u.aktiv)continue;
      // GESTAFFELTER START (Zeitfahren, K5): wer seine Startzeit noch nicht erreicht hat,
      // steht auf der Startrampe — kein Tempo, kein Verbrauch, keine Timer. Ohne diese
      // Zeile lief `u.startT` nur in `bahnZeit()` mit, aber die Figur selbst bewegte sich
      // von der ersten Sekunde an wie im Massenstart — mit dem Ergebnis, dass
      // `u.fertig - u.startT` fuer spaet Gestartete NEGATIV wurde (sie "kamen an", bevor
      // ihre eigene Uhr ueberhaupt lief). Gated hinter `startAbstand`, das nur Time-Trial
      // setzt; jede andere Bahn traegt dort ohnehin nie ein `startT`>0 (die Staffel zaehlt
      // ihre Wartezeit ueber `aktiv`, s. oben).
      if(BA().startAbstand&&(u.startT||0)>rennT)continue;
      if(u.stolper>0)u.stolper-=dt;
      if(u.huerde>0)u.huerde-=dt;
      if(u.tackleCd>0)u.tackleCd-=dt;
      if(u.kraft>0)u.kraft-=dt;
      if(u.lungeVis>0)u.lungeVis-=dt;    // rein kosmetisch, s. Setzstelle im Tackle-Zweig
      if(u.wechselCd>0)u.wechselCd-=dt;
      // DAS PUBLIKUM. Charisma steht in Takeshi's Matrix mit 14 — fuer eine Hindernisbahn
      // ungewoehnlich hoch, und es gibt genau einen Ort, an den es gehoert: die Menge
      // traegt den, den sie mag. Wer sie hat, sammelt zwischen zwei Fallen wieder Nerven.
      // Ohne diesen Kanal las Charisma 3,9 % — es sass nur in Werten, die kaum wirkten.
      if(BA().nervenRegen&&u.nervenMax)
        u.nerven=Math.min(u.nervenMax,u.nerven+u.WENDIGKEIT*BA().nervenRegen*dt);

      // ---- WINDSCHATTEN: haengt er gerade in einem? ----
      const vm=vordermann(u);
      u.imSchatten=!!vm;
      if(u.imSchatten)u.schattenS+=dt; else u.spitzeS+=dt;

      // ---- BAHNWECHSEL. Drei Gruende, in dieser Reihenfolge:
      //   1. jemand direkt vor mir liegt am Boden -> ausweichen, sonst laufe ich hinein
      //   2. ich will in den Windschatten und finde daneben einen Vordermann
      //   3. ich will VORBEI und der Vordermann ist genau vor mir
      // Ob er es schafft, haengt an der Wendigkeit; ein Wechsel dauert und kostet Tempo.
      if(u.wechsel>0){
        u.wechsel-=dt;
        u.bahnZ += (u.bahn-u.bahnZ)*Math.min(1,dt*6);
        if(u.wechsel<=0)u.bahnZ=u.bahn;
      } else if(u.wechselCd<=0 && u.fertig==null){
        let wunsch=null;
        const frei=(b)=>b>=0&&b<BAHNEN_N()&&!LAEUFER.some(o=>o!==u&&o.fertig==null
          && Math.round(o.bahnZ)===b && Math.abs(o.pos-u.pos)<0.02);
        const gefallen=LAEUFER.find(o=>o!==u&&o.fertig==null&&o.stolper>0
          && Math.abs(o.bahnZ-u.bahnZ)<0.6 && o.pos-u.pos>0 && o.pos-u.pos<0.03);
        if(gefallen)                              wunsch=frei(u.bahn+1)?u.bahn+1:(frei(u.bahn-1)?u.bahn-1:null);
        else if(!u.imSchatten && u.sucht>0.3){    // Windschatten suchen
          for(const b of [u.bahn-1,u.bahn+1]){
            if(!frei(b))continue;
            const kandidat=LAEUFER.some(o=>o!==u&&o.fertig==null&&Math.round(o.bahnZ)===b
              && o.pos-u.pos>0.004 && o.pos-u.pos<SCHATTEN_ABSTAND);
            if(kandidat){wunsch=b;break;}
          }
        } else if(u.imSchatten && u.pos>=u.ab){   // vorbei: raus aus dem Sog
          wunsch=frei(u.bahn+1)?u.bahn+1:(frei(u.bahn-1)?u.bahn-1:null);
        }
        if(wunsch!=null && rr()<(0.25+u.WENDIGKEIT*0.009)*dt*3){
          u.bahn=wunsch; u.wechsel=0.55-u.WENDIGKEIT*0.0022; u.wechselCd=1.6;
        }
      }

      u.v=tempoVon(u);
      // STAFFEL "MARKE UND ZUG" (B2/B4.5): ZUG-BILANZ des Angreifers — wie viel Zeit der
      // Angriff gegenueber Normal bisher gebracht (+) oder gekostet (-) hat. In diesem Tick
      // legt er die Strecke von h*dt Normal-Sekunden in dt zurueck, gewinnt also (h-1)*dt.
      // Reine Buchhaltung + Anzeige (kein rr(), nie zurueckgelesen in tempoVon()/wert()):
      // faellt die Bilanz unter null, ist der Vorsprung aus der ersten Beinhaelfte
      // aufgebraucht — "er bricht ein, der Angriff traegt nicht" (Konzept 3.3/3.5.5).
      if(u.haltung==="angreifen"){
        u.zugBilanz=(u.zugBilanz||0)+(zugFaktor(u)-1)*dt;
        if(!u.zugEingebrochen && u.zugBilanz<0){
          u.zugEingebrochen=true;
          schwebe({...laeuferSchwebeXY(u,-20),txt:"bricht ein",life:1.2,crit:true,_laeufer:u.id});
          const dz=staffelZeitDelta();
          feed(u.seite,u.n+" bricht ein — der Angriff trägt nicht.",
            !dz.unklar&&dz.seite===u.seite,undefined,"einbruch");
        }
      }
      const vor=u.pos;
      // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): solange `u.umwegRest` offen ist, fliesst der
      // Fortschritt zuerst in die Schleife — er laeuft, aber nicht auf der Hauptstrecke. Ohne
      // Schalter ist umwegRest undefined und die Zeile im else-Zweig die alte.
      if(u.umwegRest>0){
        const schritt=u.v*dt/strecke, ab=Math.min(u.umwegRest,schritt);
        u.umwegRest-=ab; u.pos+=schritt-ab;
        if(u.umwegRest<=0){
          u.umwegRest=0;
          schwebe({...laeuferSchwebeXY(u,-20),txt:"zurück auf der Bahn",life:.8,crit:false,_laeufer:u.id});
        }
      } else
      u.pos+=u.v*dt/strecke;
      // HOECHSTMARKE (Gegencheck 3.3, Aenderung 1): die Wertung liest fuer Climbing
      // `u.hoch`, nicht `u.pos` (s. bahnRangliste()/MOTOREN.climbing.wert() unten) — ein
      // Abrutschen (Griff-Block) senkt `u.pos`, nie `u.hoch`. Fuer jede andere Bahn ist
      // `u.pos` monoton steigend, `u.hoch` also ohnehin identisch; die Zeile aendert dort
      // nichts, bleibt aber ausdruecklich hinter `BA().climbing` gehalten.
      if(BA().climbing)u.hoch=Math.max(u.hoch||0,u.pos);

      // ---- ZWISCHENZEITEN (Zeitfahren, Recherche Abschnitt 4.4). Reine Erfassung, kein
      // rr()-Aufruf, keine Rueckwirkung auf die Simulation — dieselbe Uebergangs-Pruefung
      // wie bei den fruehreren Hindernissen (`vor<h&&u.pos>=h`), nur ohne die Sturz-Logik
      // dahinter. Gespeichert wird die EIGENE Laufzeit (rennT minus Startzeit), nicht die
      // Rennuhr — sonst waere ein spaeter Gestarteter am Checkpoint scheinbar "langsamer".
      if(BA().zwischenzeiten){
        u.zz=u.zz||[];
        BA().zwischenzeiten.forEach((cp,ci)=>{
          if(u.zz[ci]==null&&vor<cp&&u.pos>=cp)u.zz[ci]=rennT-(u.startT||0);
        });
      }
      // J2 STILLE MESSPUNKTE (Time-Trial, Klasse A): dieselbe Uebergangs-Pruefung wie die
      // Zwischenzeiten darueber, eigenes Feld `u.mp`. Die Uebergangszeit wird innerhalb des
      // Ticks linear interpoliert, damit die Ampel nicht an der 1/60-s-Quantisierung kippt.
      // Reine Erfassung: kein rr(), nichts davon fliesst in tempoVon()/wert() zurueck.
      if(BA().ampelPunkte){
        u.mp=u.mp||[];
        const schritt=u.pos-vor;
        BA().ampelPunkte.forEach((cp,k)=>{
          if(u.mp[k]==null&&vor<cp&&u.pos>=cp)
            u.mp[k]=rennT-(u.startT||0)-(schritt>0?dt*(u.pos-cp)/schritt:0);
        });
      }

      // ---- KRAFTVERBRAUCH. Der Ersatz fuer Lebenspunkte: sie gehen nicht durch Schlaege
      // verloren, sondern durch Tempo. Wer ueber seinem Grundtempo laeuft, zahlt
      // ueberproportional; wer im Windschatten haengt, zahlt ein Drittel weniger.
      //
      // ZEHR-EXPONENT (TT-P1/SP-P1, Opus-Konzeptreview 26.09., Abschnitt 1c/2c: "Attacke
      // muss ein Risiko sein"). Gemessen gewann Attacke im Zeitfahren 100 % der Rennen und
      // "Von vorn" im Spurt 84 % — der Puste-Haushalt band nicht, weil der Mehrverbrauch
      // aus 7 % mehr Tempo nur quadratisch stieg (+12 %), waehrend echter Luftwiderstand
      // kubisch waechst (Real: 7 % mehr Tempo kostet rund 22 % mehr Leistung, Swain 1997).
      // `zehrExponent` ist NUR in BAHN_ART["time-trial"]/`.spurt` gesetzt (unten); jede
      // andere Bahn (Staffel, Takeshi, Climbing) liest hier `undefined` und faellt auf die
      // ALTE Formel `ueber*ueber` zurueck — bit-identisch, keine andere Bahn betroffen.
      const ueber=Math.max(0.4,(laufAnteil(u)>=u.ab?1.0:u.tempo));
      const zehrExp=BA().zehrExponent, zehrTerm=zehrExp?Math.pow(ueber,zehrExp):ueber*ueber;
      let zehr=(0.55+zehrTerm*(BA().zehrKoeff??1.9))*(u.imSchatten?SCHATTEN_SPAREN:1);
      // ZUG AN DER SPITZE (nur Staffel). WUCHT heisst dort ausdruecklich "Zug an der
      // Spitze" (s. BAHN_ART.staffel.lang) — hatte aber keinen einzigen Kanal: WUCHT ist
      // ueberall sonst der Rempler, und in der Staffel wird nicht gerempelt
      // (tackle:false). Damit lagen Spirit (Matrixgewicht 16) und Charisma (10) in einem
      // Sub-Skill, der mechanisch NICHTS tat — zusammen ein Viertel der Matrix, das die
      // Rangtreue nie erreichen konnte. Genau solche toten Kanaele deckeln die
      // Validitaet, nicht die Zuverlaessigkeit.
      //
      // Jetzt kostet Fuehrungsarbeit den, der sie leistet — aber wer Zug hat, zahlt
      // weniger dafuer. Das ist dieselbe Idee wie der Windschatten, nur von der anderen
      // Seite, und es ist die Rolle, die der Text ohnehin beschreibt.
      if(BA().staffel&&!u.imSchatten)zehr*=Math.max(0.72,1.10-u.WUCHT*SPITZE_ZUG);
      // STEIGUNG. Eine Wand ist unten leichter als oben. Der Verbrauch waechst mit der
      // Hoehe — deshalb entscheidet beim Klettern der Haushalt, nicht der Antritt.
      if(BA().steigung)zehr*=1+BA().steigung*u.pos;
      // ZONALE STEIGUNG (Zeitfahren, K5): dieselbe Idee wie `steigung` oben, aber nur an
      // den Huegel-Zonen statt ueber die ganze Strecke. Gated hinter `BA().gelaende` — fuer
      // jede andere Bahn liefert gelaendeZehrFaktor ohnehin 1, die Guard-Zeile spart nur
      // den Funktionsaufruf.
      if(BA().gelaende)zehr*=gelaendeZehrFaktor(u.pos);
      if(u.kraft>0)zehr*=1.15;             // gerade getackelt oder selbst gerempelt
      if(u.stolper>0)zehr*=1.4;            // Wiederaufnehmen kostet extra
      if(u.huerde>0)zehr*=0.4;             // Stopp am Hindernis: ein Fuenftel bis die Haelfte, nicht Volllast
      // WER EINGEBROCHEN IST, SCHLEPPT SICH — UND VERBRAUCHT DABEI WENIGER (13.09.).
      // Bis hierher zehrte ein leerer Laeufer weiter mit dem vollen Satz seines PLANS,
      // obwohl tempoVon ihn laengst auf rund drei Viertel heruntergesetzt hat. Damit
      // konnte er sich per Konstruktion nie wieder fangen: `u.leer` war eine Sperrklinke,
      // die nie geloescht wurde. Chris am 13.09.: "manche laufen aus und muessen kurz
      // regenerieren, manche schaffen den kompletten Spieltag".
      if(u.leer&&BA().leerSchonung)zehr*=BA().leerSchonung;
      // GANZE RUNDE (17.11., nur Staffel): eine 400-m-Runde kostet mehr als das halbe Bein vorher,
      // s. BAHN_ART.staffel.rundePuste. Ohne das Feld (jede andere Bahn) steht hier nichts.
      // BEINLAENGE (Review S1, 17.11.): ein Bein ist 1/nb der Strecke, geeicht war die Puste auf
      // nb = 6 (`beineEich`). Bei k = 4 ist das Bein 1,5-mal, bei k = 2 dreimal so lang -- ohne
      // diesen Faktor brachen bei k = 4 88 % und bei k = 2 alle Laeufer ein. `staffelRundeMass(u)`
      // macht Verbrauch UND Erholung (unten) zu Groessen je Runde statt je Sekunde; im Duell (nb = 6)
      // ist er genau 1.
      if(BA().rundePuste)zehr*=BA().rundePuste.zehrFaktor*staffelRundeMass(u);
      // ZEITFAHREN-STRECKE (28.11.): Puste je Meter wie auf der alten Strecke (Verbrauch und Erholung je Sekunde / Faktor).
      if(zfStreckeF()!==1)zehr/=zfStreckeF();
      // TAKESHI-KURS lang (29.11.): die Puste reicht wie auf dem Grundkurs fuer das ganze Rennen (je Sekunde / Faktor).
      else if(BA().kursF&&BA().pusteJeRennen!==false)zehr/=BA().kursF;
      u.reserve=Math.max(0,u.reserve-zehr*dt*10);
      if(BA().rundePuste)staffelRundeBuchen(u);
      // ---- PUSTE LAEDT WIEDER AUF (13.09.).
      //
      // Der Befund, der das noetig macht, steht in docs/design/
      // hockey-ausdauer-checks-konzept-13-09.md Abschnitt 5.3: `u.reserve` kannte FUENF
      // Abzuege und keine einzige Gutschrift — derselbe Ratchet, den
      // fatigue-saisonlaenge-plan.md B.2 fuer die Saison-Fatigue beschreibt, nur eine
      // Ebene tiefer. Gemessen endeten bei Takeshi 44,8 % der Laeufer leer und beim
      // Klettern 73,3 %, ohne dass es einen Weg zurueck gab.
      //
      // DREI ERHOLUNGS-ZUSTAENDE, alle aus schon vorhandenen Groessen:
      //   am Hindernis (u.huerde>0)   er steht — volle Gutschrift
      //   eingebrochen (u.leer)       er schleppt sich und holt Luft — `leerRegen`-fach
      //   unter Plantempo (ueber<1)   anteilig (1-ueber), genau Chris' "wenn man weniger rennt"
      //   Volllast                    nichts — bei `ueber===1` ist die Zeile rechnerisch weg
      // Wieviel dabei zurueckkommt, haengt an STEHEN: das ist der Bahn-Sub-Skill fuer
      // Stehvermoegen und damit die Antwort auf "haengt ab von den Spieler-Stats".
      //
      // Eine Bahn OHNE `pusteRegen` (heute keine) bleibt bit-identisch.
      if(BA().pusteRegen){
        // S-N2: wer an der Station kriecht, bekommt die volle Gutschrift nur zu (1-k) — die
        // Station dauert 1/(1-k) laenger, je Station kommt so dieselbe Puste zurueck wie heute.
        const ruhe=u.huerde>0?(u.kriechK?1-u.kriechK:1):(u.leer?(BA().leerRegen??1):Math.max(0,1-ueber));
        if(ruhe>0)u.reserve=Math.min(u.reserveMax,
          u.reserve+BA().pusteRegen*(0.45+u.STEHEN*0.011)*ruhe*dt*10
            *(BA().rundePuste?staffelRundeMass(u):1)     // Staffel: je Runde, s. oben (Review S1)
            /(zfStreckeF()!==1?zfStreckeF():1)            // Zeitfahren lang: je Meter wie vorher (28.11.)
            /(BA().kursF&&BA().pusteJeRennen!==false?BA().kursF:1));   // Takeshi lang: je Rennen wie vorher (29.11.)
      }
      if(!u.leer && u.reserve<=0){
        u.leer=true;
        schwebe({...laeuferSchwebeXY(u,-20),txt:"eingebrochen",life:1.2,crit:true,_laeufer:u.id});
        // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): big nur, wenn der
        // FUEHRENDE einbricht -- jeder andere Einbruch waere wieder Protokoll (heute
        // ohnehin schon kein `true` hier, dieser Vergleich ist neu). `bahnRangliste()` ist
        // dieselbe Rangliste, die HUD/Endstand lesen -- kein neuer Vergleich.
        // T1 (Time-Trial-Broadcast-Paket, 07.10.): `kind` nur, wenn `fuehrt` -- vorher stand
        // "einbruch" bedingungslos da (Merge 0fd081b3d, C3, 01.10.), und feed() stuft jede
        // Zeile mit gesetztem `kind` immer als Ereignis ein (big||kind?"ereignis":stufe),
        // egal was big sagt. Das liess alle 24 Einbrueche am Zeilenbudget vorbei, dieselbe
        // kind-Falle wie bei TDM und Breaking, s. docs/design/time-trial-broadcast-paket-
        // plan-07-10.md Abschnitt 3.
        const fuehrt=bahnRangliste().reihe[0]?.id===u.id;
        feed(u.seite,u.n+" bricht ein — Puste leer bei "+Math.round(u.pos*100)+" % der Strecke.",
          fuehrt,undefined,fuehrt?"einbruch":undefined);
      }
      // ...UND ER FAENGT SICH WIEDER. Die Gegenrichtung zur Zeile darueber, und der
      // eigentliche Punkt der ganzen Aenderung: ohne sie ist "kurz regenerieren" nicht
      // moeglich. `pusteFangen` ist der Anteil des eigenen Vorrats, ab dem er wieder voll
      // laeuft — bewusst kein kleiner Rest, sonst bricht er im naechsten Atemzug erneut ein
      // und die Figur flackert zwischen zwei Zustaenden.
      else if(u.leer && BA().pusteFangen && u.reserve>=BA().pusteFangen*u.reserveMax){
        u.leer=false;
        u.gefangen=(u.gefangen||0)+1;
        schwebe({...laeuferSchwebeXY(u,-20),txt:"fängt sich",life:1.0,crit:false,_laeufer:u.id});
        feed(u.seite,u.n+" fängt sich wieder — Puste zurück bei "+Math.round(u.pos*100)+" % der Strecke.");
      }

      // ==================================================================================
      // GLEICHGEWICHT UND DUELLDRUCK (Climbing-Neubau PR 2, Gegencheck 2.4/3.1/3.3). Beide
      // Bloecke sind auf climbing-eigene Felder gegated (`balanceSteigungGrad`/
      // `druckQuelle`), die KEINE andere Bahn setzt — Spurt/Staffel/Time-Trial/Takeshi
      // lesen hier nichts und bleiben bit-identisch.
      //
      // PASSIVE BALANCE-DRAINS: die Steigung zehrt am Kopf wie an der Puste (mit der
      // Hoehe waechst der Verbrauch), leere Puste macht zoegerlich (Pijpers 2005, s.
      // Gegencheck 1.3), und wer unter seiner Plan-Schwelle bleibt, sammelt sich wieder —
      // dieselbe `ueber`-Groesse, die auch den Reserve-Regen oben speist.
      if(BA().balanceSteigungGrad){
        u.balance=Math.max(0,Math.min(1,(u.balance??1)
          -BA().balanceSteigungGrad*(BA().steigung||0)*u.pos*dt
          -(u.leer?(BA().balanceLeerGrad??0)*dt:0)
          +(!u.leer&&ueber<1?(BA().balancePlanGrad??0)*(1-ueber)*dt:0)));
      }
      // DUELLDRUCK (G-2, Gegencheck 3.1): "duell" ist der feste Gegner auf der gespiegelten
      // Route (Heim-Slot i gegen Gast-Slot i, `Math.floor(bahnZ/2)` ist fuer beide gleich,
      // weil die Bahnvergabe in bauSpurt() bereits abwechselnd H/G ist), "feld" ist der
      // Vorsprung des Spitzenreiters unabhaengig von der Seite. Beide Fassungen schreiben
      // NUR die eigene Balance des Betroffenen — kein `rr()`, kein Schreiben in ein fremdes
      // `u.*`, der Sturz faellt weiter aus dem eigenen Wurf im Griff-Block (Regel "kein Zug
      // durch fremde Hand", CLAUDE.md).
      if(BA().druckQuelle){
        let gegnerPos=null;
        if(BA().druckQuelle==="duell"){
          const partner=LAEUFER.find(o=>o!==u&&o.seite!==u.seite&&o.fertig==null
            &&Math.floor(o.bahnZ/2)===Math.floor(u.bahnZ/2));
          if(partner)gegnerPos=partner.pos;
        } else {
          for(const o of LAEUFER){ if(o!==u&&o.fertig==null&&(gegnerPos==null||o.pos>gegnerPos))gegnerPos=o.pos; }
        }
        if(gegnerPos!=null){
          const vorsprung=Math.max(0,gegnerPos-u.pos);
          const druck=Math.min(BA().druckMax??1,vorsprung/(BA().druckSchwelle??0.10));
          if(druck>0)u.balance=Math.max(0,(u.balance??1)
            -(BA().druckGrad??0.02)*druck*(1-0.8*(u.GLEICHGEWICHT||0)/100)*dt);
        }
      }
      // KREUZUNGSGRIFFE: HERUNTERZIEHEN / WEHREN (Climbing-Kontakt-Bau, 14.10.,
      // climbing-kontakt-konzept-14-10.md Anhang A, Chris' Freigabe E4). Gated hinter
      // `kreuzungsPos` (nur Climbing setzt es) — jede andere Bahn bleibt bit-identisch.
      // Derselbe Uebergangs-Check wie bei den Zwischenzeiten (`vor<cp&&u.pos>=cp`), einmal
      // je Griff und Duell (`u.zugAusgeloest`). Nur wer an diesem Griff VORN liegt, kann
      // ziehen — er verteidigt seinen Vorsprung gegen den aufholenden Partner. Schreibt
      // AUSSCHLIESSLICH die eigene Balance des Gezogenen (Regel "kein Zug durch fremde
      // Hand", CLAUDE.md) — kein Kanal aendert `u.hoch`, einen Sturz oder einen Rang
      // direkt; ein erfolgreicher Zug wirkt nur indirekt ueber `balanceAbzugGrad` auf die
      // naechste eigene Fehlgriffchance des Gezogenen.
      if(BA().kreuzungsPos){
        u.zugAusgeloest=u.zugAusgeloest||{};
        BA().kreuzungsPos.forEach((cp,ki)=>{
          if(u.zugAusgeloest[ki]||!(vor<cp&&u.pos>=cp))return;
          u.zugAusgeloest[ki]=true;
          const partner=LAEUFER.find(o=>o!==u&&o.seite!==u.seite&&o.fertig==null
            &&Math.floor(o.bahnZ/2)===Math.floor(u.bahnZ/2));
          if(!partner)return;
          const abstand=Math.abs(u.pos-partner.pos);
          if(abstand>(BA().zugSchwelle??0.05))return;
          if(u.pos<=partner.pos)return;   // nur wer vorn liegt, verteidigt den Vorsprung
          const ziehender=u, gezogener=partner;
          ziehender.huerde=Math.max(ziehender.huerde||0, BA().zugZeitAngriff??0.5);
          ziehender.zugVersuchCount=(ziehender.zugVersuchCount||0)+1;
          const zugStaerke=(ziehender.WUCHT||0)/100;
          const widerstandBasis=0.6*((gezogener.GLEICHGEWICHT||0)/100)+0.4*(gezogener.balance??1);
          const wehrChance=Math.max(0.05,Math.min(0.85,
            0.5+((gezogener.WUCHT||0)-(ziehender.WUCHT||0))/200
              +((gezogener.GLEICHGEWICHT||0)-50)/300));
          const gewehrt=rr()<wehrChance;
          if(gewehrt){
            gezogener.huerde=Math.max(gezogener.huerde||0, BA().zugZeitWehr??0.25);
            gezogener.balance=Math.max(0,(gezogener.balance??1)-(BA().zugDeckelGewehrt??0.03));
            gezogener.wehrCount=(gezogener.wehrCount||0)+1;
            feedRoutine(gezogener.seite,gezogener.n+" wehrt sich gegen "+ziehender.n+" am Kreuzungsgriff.");
          } else {
            const verlust=Math.min(BA().zugDeckel??0.15,
              (BA().zugBasis??0.30)*Math.max(0,zugStaerke-widerstandBasis));
            gezogener.balance=Math.max(0,(gezogener.balance??1)-verlust);
            gezogener.gezogenCount=(gezogener.gezogenCount||0)+1;
            feedEreignis(ziehender.seite,ziehender.n+" zieht "+gezogener.n+" am Kreuzungsgriff herunter.");
          }
        });
      }

      // HUERDEN. Wer Technik hat, nimmt sie im Lauf; wer keine hat, verliert Zeit.
      // HUERDEN — ZWEI WEGE HINDURCH.
      //
      // Chris: "wenn Lulu mehr Speed auf den Geraden hat, muesste Gram die Hindernisse
      // besser wegraeumen und oefter tackeln und kaeme damit besser voran."
      //
      // Genau das fehlte. Vorher gab es nur den technischen Weg: wer Dexterity und
      // Awareness hat, nimmt die Huerde im Lauf, alle anderen stolpern. Damit belohnte das
      // Hindernis ausgerechnet das, was die Spurt-Matrix am zweitschwaechsten bepreist —
      // und Wucht, die sie mit 14 fuehrt, half gar nicht.
      //
      // Jetzt: erst TECHNIK (drueberspringen, kostet nichts). Misslingt sie, entscheidet
      // WUCHT — durchbrechen. Das kostet Kraft und einen Wimpernschlag, aber keinen Sturz.
      // Erst wenn beides misslingt, liegt er. Ein Bulle wie Gram raeumt die Huerde weg,
      // wo ein Leichtgewicht sie reissen wuerde.
      for(const h of HUERDEN_N()){
        if(vor<h&&u.pos>=h){
          // WIE SCHWER EIN HINDERNIS IST, entscheidet die Disziplin. Eine Huerde nimmt
          // fast jeder Sprinter; eine Kurve im Zeitfahren und ein Griff an der Wand nicht.
          // Das ist kein Geschmack, sondern Rechnung: solange ein Hindernis zu 80 % gelingt,
          // kostet es fast nie etwas — und dann zahlt das Attribut nicht, das es entscheidet.
          // Gemessen hat das Zeitfahren Intelligence mit 3,5 % gefuehrt, wo die Matrix 18
          // sagt. Der Grund war genau das: die Kurve war zu leicht.
          const A=BA();
          // S-N1 JOKER (Spurt, QA-Schalter): an SEINER Joker-Station kein Stopp, kein Wurf,
          // kein Sturz — er biegt in die Schleife ab. Der Ueberstand dieses Ticks zaehlt schon
          // als Schleifenstrecke. Ohne Schalter ist u.jokerIdx undefined, der Vergleich falsch.
          if(u.jokerIdx!=null && !u.jokerGenommen && HUERDEN_N().indexOf(h)===u.jokerIdx){
            u.jokerGenommen=true; u.jokerPos=h;
            u.umwegRest=Math.max(0,(A.jokerLaenge||0)-(u.pos-h)); u.pos=h;
            const ji=u.jokerIdx, jw=(A.hindernisWorte||[])[ji]||("Station "+(ji+1));
            schwebe({...laeuferSchwebeXY(u,-20),txt:"JOKER",life:1.1,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" nimmt den Joker — läuft außen um "+jw+" herum.");
            continue;
          }
          // HINDERNIS-ZEITPREIS (P6, Fable-Recherche 05.09.2026): JEDES Hindernis kostet
          // einen vollen Stopp, dessen Dauer der zum Hindernis-Typ gehoerige Sub-Skill
          // bestimmt — nicht erst beim Misslingen. Real kostet auch die genommene Huerde
          // Zeit (0,2 s bei Elite-Sprintern); bei uns kostete ein Gelingen bisher nichts,
          // deshalb zahlten Dexterity/Torment/Power praktisch nicht. Andere Bahnen setzen
          // `hindernisTypen` nicht und bleiben bit-identisch.
          // HINDERNIS-TYP UND -KOENNEN stehen ausserhalb des Blocks, weil die zwei
          // Ausgangs-Wuerfe weiter unten sie brauchen (`fallenKoennen`, s. dort). Ohne
          // `hindernisTypen` bleiben sie null/0 und beide Wuerfe rechnen Zeichen fuer
          // Zeichen wie vorher.
          let hTyp=null, hSkill=0;
          if(A.hindernisTypen){
            hTyp=HUERDEN_TYP(HUERDEN_N().indexOf(h));
            hSkill=u[hTyp]||0;
            // STOPPZEIT NACH SCHWIERIGKEIT — GEBAUT, GEMESSEN, NICHT GESETZT.
            // `fallenStufe` (1-3 Sterne je Sub-Skill) steht nur in den Burgpunkten; fuer
            // die Uhr sind alle vierzehn Fallen gleich teuer, eine Stufe-1-Wendigkeits-
            // falle kostet so viel wie eine Stufe-3-Wuchtfalle. `stufePreis` wuerde das
            // in Sekunden nachziehen (Faktor je Stufe, `huerdePreis` gegengerechnet, also
            // Umverteilung statt Erhoehung). Kaderfest gemessen bringt es NICHTS und
            // schadet in der scharfen Fassung: 0,869 allein (0,70/1,00/1,30), 0,848 bei
            // 0,55/1,00/1,45, 0,878 zusammen mit `fallenKoennen` — alle unter den 0,883
            // von `fallenKoennen` allein (Recherche Abschnitt 4.2). Das Feld bleibt im
            // Motor und in BAHN_ART ungesetzt; ohne es ist der Faktor 1 (jede Bahn).
            const stFaktor=A.stufePreis?(A.stufePreis[(A.fallenStufe||{})[hTyp]]??1):1;
            // HINDERNIS-ZEIT-BUCHHALTUNG (Chris' Fund 22.09.: "wer die hindernisse am
            // schnellsten genommen hat oder so weil das ja nicht unbedingt der ist der am
            // schnellsten gelaufen ist"). `u.hindernisZeit` summiert NUR den Zeitpreis, den
            // DIESE Station kostet — reine Buchhaltung wie `u.fallen`/`u.durchbruch`/
            // `u.gestolpert` daneben, nie zurueckgelesen in tempoVon()/rr()/MOTOREN[d].wert().
            // Vorher (der Math.max-Zuweisung) statt nachher gemessen, weil `u.huerde` hier
            // Sekunde fuer Sekunde herunterlaeuft (`if(u.huerde>0)u.huerde-=dt`, oben) und ein
            // Lesen nach dem Rennen nur noch 0 zeigen wuerde.
            const huerdeVor=u.huerde||0;
            const stationsPreis=(A.huerdePreis??0)*stFaktor*(hTyp==="WUCHT"?(A.wuchtPreisFaktor??1):1)*(1-0.8*hSkill/100);
            // S-N2 (QA-Schalter): kriechend dauert die Station 1/(1-k) laenger — derselbe
            // Zeitverlust, weil er dabei mit k weiterlaeuft. Ohne Schalter der alte Preis.
            u.huerde=Math.max(u.huerde||0,u.kriechK?stationsPreis/(1-u.kriechK):stationsPreis);
            // S-N5 (Anzeige): welche Station er gerade nimmt und wie lang sie insgesamt dauert,
            // fuer die Stationsduell-Tafel; der reine Zeitverlust fuer die Stationsbestzeit.
            if(u.kriechK!=null){ u.stationIdx=HUERDEN_N().indexOf(h); u.stationDauer=u.huerde; u.stationPreis=stationsPreis; }
            // RAST AN DER EXE (Gegencheck 3.11): eine PLAN-Schwelle statt fester Booleans
            // je Zone — an einem Henkel (`hTyp==="STEHEN"`, das sind bei Climbing genau die
            // drei `zonen`-Positionen) wird zusaetzlich gerastet, wenn die Reserve UNTER
            // `u.rastUnter` faellt (`rastUnter` kommt aus dem Plan, s. planWechsel()/L-Init
            // oben). Die zusaetzliche Zeit laeuft in `u.huerde` mit ein — dieselbe Stelle,
            // an der die volle Puste-Gutschrift oben bereits greift (`u.huerde>0`). Nur
            // Climbing setzt `rastUnter`; jede andere Bahn liest hier `undefined<Zahl`,
            // also `false`, und bleibt unveraendert.
            if(hTyp==="STEHEN" && u.rastUnter!=null && u.reserveMax>0 && u.reserve/u.reserveMax<u.rastUnter){
              u.huerde=Math.max(u.huerde,(A.rastZeit??1.2));
              u.rastCount=(u.rastCount||0)+1;
              if(A.balanceSteigungGrad)u.balance=Math.min(1,(u.balance??1)+0.40*(0.5+(u.GLEICHGEWICHT||0)/200));
              feedRoutine(u.seite,u.n+" rastet an der Exe — Puste bei "+Math.round(100*u.reserve/u.reserveMax)+" %.");
            }
            // (S-N2: kriechend ist der Zeitverlust (1-k) der Stationsdauer; ohne Schalter *1.)
            u.hindernisZeit=(u.hindernisZeit||0)+Math.max(0,u.huerde-huerdeVor)*(u.kriechK?1-u.kriechK:1);
            // FALLEN-PROTOKOLL (Takeshi's Castle, B.5/B.6 des Plans): je Falle Typ, Skill,
            // Stopp-Anteil und Ausgang — schreibt nur, liest nie zurueck in die Simulation,
            // deshalb bit-identisch fuer jede Bahn ohne `takeshi:true` (Spurt inklusive, das
            // ebenfalls hindernisTypen fuehrt). Gelesen wird es einzig von burgpunkte() und
            // der Takeshi-Wertung (MOTOREN["takeshis-castle"].wert).
            // `stoppAnteil` bleibt BEWUSST der reine Koennens-Anteil (1 - 0,8 x Skill/100)
            // und traegt den `stufePreis`-Faktor NICHT mit: die Schwierigkeit der Falle
            // steht in den Burgpunkten schon als `fallenStufe`-Multiplikator (s.
            // burgpunkte()), ein zweites Mal hier waere sie quadratisch drin. Die
            // Wertungsformel bleibt dadurch Zeichen fuer Zeichen die gemessene aus #810.
            u.fallen=u.fallen||[]; u.fallen.push({typ:hTyp,skill:hSkill,stoppAnteil:(1-0.8*hSkill/100),aus:'sauber'});
            // TON (Ziel 3, A4, 10.09.): Falle ausgeloest. `A.takeshi` gated, weil dieser
            // Zweig auch fuer Spurt laeuft (s. Kommentar oben, "hindernisTypen fuehrt");
            // ohne die Gate wuerde bei Spurt der Takeshi-Fallenton mitlaufen. Reine
            // sfx()-Praesentation, kein rr()-Aufruf, keine Score-Mutation.
            if(A.takeshi)sfx("takeshis-castle","falle");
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
            if(A.gedraenge){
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
          }
          // PUSTE AM HINDERNIS (13.09.) — Chris: "ja das kann es beeinflussen je nach
          // hindernis aber MUSS nicht zwangsweise haengt von art und schwierigkeit ab".
          // `pusteHindernis` (s. BAHN_ART) sagt je HINDERNISART, wie stark Muedigkeit dort
          // zahlt; multipliziert mit der SCHWIERIGKEIT aus `fallenStufe`. Beide Kategorien
          // standen bereits im Rezept — hier wird nichts neu kategorisiert.
          //
          // NACH #909 neu aufgesetzt: jene PR hat denselben Block umgebaut (`koennen`/
          // `durch` statt roher TECHNIK/WUCHT) und berechnet `hTyp` bereits weiter oben —
          // der Abzug nutzt jetzt DIESE Groesse, statt sie ein zweites Mal zu bestimmen.
          // Er sitzt bewusst NACH beiden Wuerfen im Text, aber VOR ihnen in der Rechnung:
          // er verschiebt nur die Schwelle, nie die Zahl oder Reihenfolge der rr()-Wuerfe.
          //
          // `pusteAbzug` ist 0, solange die Puste voll ist, und eine Bahn OHNE
          // `pusteHindernis` (Spurt, Staffel, Zeitfahren, Klettern) bekommt ihn nie: fuer
          // die bleibt der Block Zeichen fuer Zeichen der alte, inklusive der Zufallsfolge.
          let pusteAbzug=0;
          if(A.pusteHindernis&&hTyp&&u.reserveMax>0){
            const empf=A.pusteHindernis[hTyp]||0;
            const stufe=(A.fallenStufe||{})[hTyp]||1;
            const leerAnteil=Math.max(0,1-u.reserve/u.reserveMax);
            pusteAbzug=empf*(stufe/3)*leerAnteil;
          }
          // WER DIESE FALLE MEISTERT — UND NICHT: WER FALLEN ALLGEMEIN MEISTERT.
          //
          // Chris 13.09., nach einem live geschauten Rennen: "bei takeshi sollen nicht ALLE
          // spieler immer gefuehlt an allen fallen hin fallen sondern man soll nen
          // unterschied sehen ob jemand eine meistert und dadurch aufholt oder eben
          // hinfaellt ... das kann auch n 80er sein der stark bei hindernissen ist und
          // dazwischen nur avg."
          //
          // NACHGEMESSEN (docs/design/takeshi-hindernis-vs-strecke-recherche-13-09.md,
          // Abschnitt 1): ein Unterschied WAR da — oberstes TECHNIK-Fuenftel 65,1 % sauber
          // gegen 37,9 % im untersten —, aber er haengt an EINER Groesse. Der `hTyp` der
          // Falle entschied bis hier NUR ueber die Stoppdauer, NIE ueber Gelingen oder
          // Sturz: an einer Wendigkeits-, Wucht-, Willens- und Nehmerqualitaets-Falle
          // wuerfelte jeder mit derselben TECHNIK. Damit gab es die Geschichte "ER kommt
          // an DIESER Falle durch, wo der andere liegt" mechanisch gar nicht — nur "der
          // Techniker kommt ueberall etwas oefter durch".
          //
          // `fallenKoennen` mischt das Koennen zum TYP der Falle in den Sauber-Wurf,
          // `fallenDurchbruch` dasselbe in den Durchbruch-Wurf. Das ist KEIN neuer Kanal:
          // dieselben fuenf Sub-Skills entscheiden bereits die Stoppdauer derselben Falle
          // (`hSkill` oben), und ihr Mittel IST nach `mengeAusEignung` die Eignung — der
          // Wurf wird damit nicht lauter, sondern breiter aufgestellt. Gemessen hebt das
          // rho sogar leicht, weil TECHNIK der mit der Eignung am schwaechsten laufende
          // Sub-Skill ist (r=0,60) und die anderen vier zwischen 0,67 und 0,88 liegen.
          //
          // Ohne die zwei Felder (jede andere Bahn, Spurt eingeschlossen) sind `koennen`
          // und `durch` Zeichen fuer Zeichen `u.TECHNIK` bzw. `u.WUCHT`, und rr() wird in
          // genau denselben Faellen und in derselben Reihenfolge gerufen.
          let koennen=u.TECHNIK, durch=u.WUCHT;
          if(hTyp){
            const mK=A.fallenKoennen??0, mD=A.fallenDurchbruch??0;
            if(mK)koennen=(1-mK)*u.TECHNIK+mK*hSkill;
            if(mD)durch=(1-mD)*u.WUCHT+mD*hSkill;
          }
          // SEINE FALLE — UND SEINE SCHWACHSTELLE, im Ticker (`fallenMelden`).
          //
          // `stark`/`schwach` fragen nur, ob der Sub-Skill DIESER Falle der hoechste bzw.
          // niedrigste der fuenf Fallentypen dieses Laeufers ist, und ob er weit genug von
          // der Mitte weg liegt (`fallenMelden` ist die Schwelle in Punkten). Reine
          // Anzeige: kein rr(), kein Schreiben in u.* ausser der Melde-Buchhaltung, kein
          // Einfluss auf burgpunkte()/wert(). Je Station hoechstens eine Glanz- und eine
          // Patzer-Zeile (bahnKoennenGemeldet) — sonst stuenden bei zwoelf Laeufern
          // vierzehn mal zwoelf Zeilen im Ticker.
          const meldeTyp=(A.fallenMelden&&hTyp&&A.fallenStufe)?(()=>{
            const T=Object.keys(A.fallenStufe); if(T.length<2)return null;
            let hoch=T[0],tief=T[0];
            for(const t of T){ if((u[t]||0)>(u[hoch]||0))hoch=t; if((u[t]||0)<(u[tief]||0))tief=t; }
            const mitte=T.reduce((s,t)=>s+(u[t]||0),0)/T.length;
            if(hTyp===hoch && hSkill-mitte>=A.fallenMelden)return "stark";
            if(hTyp===tief && mitte-hSkill>=A.fallenMelden)return "schwach";
            return null;
          })():null;
          const meldeStation=HUERDEN_N().indexOf(h);
          // SP-1: STATIONSNAME IM AKKUSATIV (Abschnitt 3.3), nur wenn die Disziplin eine
          // Namensliste fuehrt (heute nur Spurt) -- jede andere Bahn (Staffel/Climbing/
          // Takeshi) bleibt bei ihrem generischen `hindernisWort` unveraendert.
          const wortAkk=(A.hindernisWorte||[])[meldeStation];
          const melde=(art2,txt)=>{
            const key=meldeStation+"|"+art2;
            if(bahnKoennenGemeldet.has(key))return;
            bahnKoennenGemeldet.add(key); feed(u.seite,txt);
          };
          if(A.umsetzBasis){
            // ================================================================================
            // CLIMBING-EIGENER GRIFF-BLOCK (PR 2, Gegencheck 3.3/3.7/4). Eigene Kopie statt
            // eines dritten Zweigs im generischen Block — "eine Kopie, ein Faktor,
            // vergleichen" (Projekt-Konvention). Gated EXKLUSIV auf `A.umsetzBasis`, das nur
            // Climbing setzt: jede andere Bahn faellt in den `else`-Zweig unten, Zeichen fuer
            // Zeichen der alte, ungeaenderte Code.
            //
            // PRIMAER-/NEBENWEG (Gegencheck 3.7/4, Konzept 4, "mehrere Wege zum Erfolg" aus
            // CLAUDE.md): der Primaerweg ist die Griffart selbst (`koennen`, oben schon zur
            // Griffart gemischt). Nebenweg 1 ist der Kraftzug (WUCHT) — entfaellt an der
            // Zange, wo WUCHT bereits der Primaerweg ist. Nebenweg 2 ist das Umsetzen
            // (WENDIGKEIT) — entfaellt am Sloper aus demselben Grund. Balance senkt JEDEN
            // der drei Wuerfe gleich (`balanceAbzug`, dieselbe Form wie `pusteAbzug`:
            // verschiebt nur die Schwelle, nie Zahl/Reihenfolge der `rr()`-Wuerfe).
            const balanceAbzug=(A.balanceAbzugGrad??0)*(1-(u.balance??1));
            const technik=Math.min(0.97,Math.max(0.02,(A.technikBasis??0.35)+koennen*(A.technikSpanne??0.0065)-pusteAbzug-balanceAbzug));
            if(rr()<=technik){                             // PRIMAERWEG: sauber
              if(meldeTyp==="stark"){
                schwebe({...laeuferSchwebeXY(u,-20),txt:"seine Falle",life:.9,crit:false,_laeufer:u.id});
                melde("stark",u.n+" spaziert durch "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                  " — "+((A.lang||{})[hTyp]||hTyp)+" ist seine Stärke.");
              }
              continue;
            }
            if(hTyp!=="WUCHT"){
              const wucht=Math.min(0.92,Math.max(0.02,(A.wuchtBasis??0.10)+durch*(A.wuchtSpanne??0.0090)-pusteAbzug-balanceAbzug));
              if(rr()<=wucht){                             // NEBENWEG 1: Kraftzug
                u.reserve=Math.max(0,u.reserve-(A.wuchtKraft??14));
                u.stolper=A.wuchtZeit??0.12;
                u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
                u.durchbruch=(u.durchbruch||0)+1;
                if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='durchbruch';
                u.balance=Math.max(0,(u.balance??1)-(A.balanceKraftzug??0));
                schwebe({...laeuferSchwebeXY(u,-20),txt:"zieht durch",life:.8,crit:false,_laeufer:u.id});
                feedRoutine(u.seite,u.n+" zieht den Kraftzug durch.");
                continue;
              }
            }
            if(hTyp!=="WENDIGKEIT"){
              const umsetz=Math.min(0.92,Math.max(0.02,(A.umsetzBasis??0.10)+u.WENDIGKEIT*(A.umsetzSpanne??0.0080)-pusteAbzug-balanceAbzug));
              if(rr()<=umsetz){                            // NEBENWEG 2: Umsetzen (NEU)
                u.stolper=A.umsetzZeit??0.45;
                u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
                u.umgesetzt=(u.umgesetzt||0)+1;
                if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='umsetzen';
                u.balance=Math.max(0,(u.balance??1)-(A.balanceUmsetzen??0));
                schwebe({...laeuferSchwebeXY(u,-20),txt:"setzt um",life:.8,crit:false,_laeufer:u.id});
                feed(u.seite,u.n+" setzt den Fuß neu und findet die Linie wieder.");
                continue;
              }
            }
            // ABRUTSCHEN (A-2 "zurueck zur Exe", Gegencheck 3.3, drei Aenderungen):
            //   1. Die HOECHSTMARKE zaehlt (u.hoch, s. stepSpurt oben/bahnRangliste()/
            //      MOTOREN.climbing.wert() unten), nicht `u.pos` nach dem Sturz.
            //   2. Balance wird GEDECKELT (min), nicht auf einen Wert GEHOBEN — ein Sturz
            //      belohnt niemanden.
            //   3. Kein Puste-Regen im Seil haengen: dieser Zweig setzt `u.huerde` NICHT,
            //      also greift die volle Rast-Gutschrift (nur bei `u.huerde>0`) hier nie.
            // Deckel "hoechstens ein Abschnitt" ist durch die Zonen-Abstaende (zwei bis drei
            // Griffe) automatisch erfuellt, keine zusaetzliche Klemme noetig.
            const zoneUnter=(A.zonen||[]).filter(z=>z<h).sort((x,y)=>y-x)[0] ?? 0;
            // STURZ-ANIMATION (Bug 3, reine Anzeige): `u.pos` selbst springt weiterhin in
            // diesem einen Frame auf `zoneUnter` -- daran haengt `wert()`/`bahnRangliste()`
            // ueber `u.hoch`, das bleibt unangetastet. `vizFallVon`/`vizFallT` sind
            // ausschliesslich fuer `climbAnzeigeAnteil()` (zeichneWand/laeuferXY, s. dort) --
            // derselbe Zaehl-statt-Zustand-Trick wie `u.ansageBei=rennT` zwei Bildschirme
            // weiter oben. Kein rr(), keine Rueckwirkung auf u.pos/u.hoch/tempoVon().
            u.vizFallVon=u.pos;
            u.vizFallT=rennT;
            u.pos=zoneUnter;
            u.abgerutscht=(u.abgerutscht||0)+1;
            if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='sturz';
            const robustFaktor=Math.max(0.45,1-u.ROBUST*(A.abrutschROBUST??0.0045));
            u.stolper=(A.abrutschZeit??0.90)*robustFaktor;
            if(BA().wendigErholt)u.stolper*=Math.max(0.35,1-u.WENDIGKEIT*BA().wendigErholt);
            u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
            u.reserve=Math.max(0,u.reserve-(A.stolperKraft??8)*robustFaktor);
            u.gestolpert++;
            u.balance=Math.min(u.balance??1,A.abrutschBalanceDeckel??0.6);
            // C2 (Fable-Ideen 30.09., Politur A, Klasse A): "MAN SIEHT, WARUM EINER FAELLT".
            // Liest ausschliesslich Werte, die dieser Frame bereits berechnet hat
            // (pusteAbzug/balanceAbzug oben, meldeTyp weiter oben) -- reine Text-/
            // Schwebetext-Verzweigung, kein rr(), kein neues Feld in der Wertung/in
            // bahnRangliste()/MOTOREN.climbing.wert(). Schwelle 0,01 filtert nur
            // Rundungsrauschen um exakt 0. Reihenfolge: Pump vor Balance vor Koennen,
            // weil Pump/Balance die Schwelle schon VOR dem Koennen-Wurf verschoben haben
            // (s. `technik=...-pusteAbzug-balanceAbzug` oben) -- die dominante Ursache ist
            // die, die den groesseren Abzug beigetragen hat.
            const pumpePct=u.reserveMax>0?Math.round(Math.max(0,1-u.reserve/u.reserveMax)*100):0;
            if(pusteAbzug>0.01 && pusteAbzug>=balanceAbzug){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"Hand öffnet sich",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" — die Hand geht auf, rutscht ab — Pumpe "+pumpePct+" %.");
            } else if(balanceAbzug>0.01 && balanceAbzug>pusteAbzug){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"zögert — fällt",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" zögert an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+" — und fällt.");
            } else if(meldeTyp==="schwach" && !bahnKoennenGemeldet.has(meldeStation+"|schwach")){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"Fuß rutscht",life:1.0,crit:true,_laeufer:u.id});
              melde("schwach",u.n+" rutscht an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                " ab — "+((A.lang||{})[hTyp]||hTyp)+" ist nicht sein Fach.");
            } else {
              schwebe({...laeuferSchwebeXY(u,-20),txt:"rutscht ab",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" rutscht ab und fällt ins Seil bis zur letzten Exe zurück.");
            }
          } else {
          const technik=Math.min(0.97,Math.max(0.02,(A.technikBasis??0.35)+koennen*(A.technikSpanne??0.0065)-pusteAbzug));
          if(rr()<=technik){                               // sauber drueber
            // SP-2: STATIONSSTATISTIK (Abschnitt 3.3, Klasse A*). Nur Spurt fuehrt
            // `hindernisNamen`/eine Stationsanzeige -- Takeshi zaehlt hier zwar mit (der
            // Zweig ist derselbe fuer beide Bahnen), zeichnet die Zahl aber nirgends, s.
            // bodenSpurtGerade(). Reiner Anzeige-Zaehler, kein rr()-Aufruf, kein Ruecklesen.
            if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).sauber++;
            // S-N5 TICKER FUER DIE SAUBERE STATION (nur mit QA-Schalter, kein rr()).
            if(A.spurt&&u.kriechK!=null)spurtStationSauber(u,meldeStation,wortAkk);
            if(meldeTyp==="stark"){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"seine Falle",life:.9,crit:false,_laeufer:u.id});
              melde("stark",u.n+" spaziert durch "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                " — "+((A.lang||{})[hTyp]||hTyp)+" ist seine Stärke.");
            }
            continue;
          }
          const wucht=Math.min(0.92,Math.max(0.02,(A.wuchtBasis??0.10)+durch*(A.wuchtSpanne??0.0090)-pusteAbzug));
          if(rr()<=wucht){                                 // durchgebrochen
            u.reserve=Math.max(0,u.reserve-(A.wuchtKraft??14));
            u.stolper=A.wuchtZeit??0.12;
            // Derselbe Bucher wie oben: der Kraftzug kostet Zeit an DIESER Station (der
            // Hauptkanal fuer Climbing, das kein `hindernisTypen`/`u.huerde` fuehrt, s.
            // Kopfkommentar von stepClimbing).
            u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
            u.durchbruch=(u.durchbruch||0)+1;
            if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='durchbruch';
            // SP-2: derselbe Zaehler wie oben, nur der WUCHT-Nebenweg ("⚡").
            if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).durch++;
            schwebe({...laeuferSchwebeXY(u,-20),txt:"bricht durch",life:.8,crit:false,_laeufer:u.id});
            feedRoutine(u.seite,u.n+" nimmt "+(wortAkk||(BA().hindernisWort==="Griff"?"den Griff":"die "+BA().hindernisWort))+" mit Gewalt.");
            continue;
          }
          // WIE LANGE ER LIEGT, haengt an demselben Koennen wie das Gelingen — mit
          // `fallenStolper` am Koennen ZU DIESER Falle (`koennen` oben), sonst weiter an
          // TECHNIK allein. Ohne das Feld ist der Ausdruck Zeichen fuer Zeichen der alte.
          u.stolper=(BA().stolperGrund??0.45)+ (1-(BA().fallenStolper?koennen:u.TECHNIK)/100)*(BA().stolperSpanne??0.5);
          // WENDIGKEIT, WO ES KEINE SPUR ZU WECHSELN GIBT.
          //
          // Im Sprint entscheidet Wendigkeit ueber Bahnwechsel: in den Sog kommen, am
          // Vordermann vorbei, einem Gestuerzten ausweichen. Im Zeitfahren und an der Wand
          // gibt es davon nichts — kein Sog, keine Gegner in Reichweite. Damit war der
          // Wert dort TOTES GEWICHT, und gemessen las Awareness (sein Hauptbestandteil)
          // exakt 0 %, wo die Matrix 12 bzw. 8 sagt.
          //
          // Also bekommt er dort die Aufgabe, die er in Wirklichkeit hat: die Linie wieder
          // finden, den Griff neu setzen. Wer wendig ist, haengt kuerzer.
          if(BA().wendigErholt)u.stolper*=Math.max(0.35,1-u.WENDIGKEIT*BA().wendigErholt);
          if(BA().stolperKraft)u.reserve=Math.max(0,u.reserve-BA().stolperKraft);
          // Derselbe Bucher wie oben, jetzt mit dem endgueltigen (WENDIGKEIT-korrigierten)
          // Stolper-Wert des Sturzes.
          u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
          u.gestolpert++;
          if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='sturz';
          // SP-2: dritter Zaehler ("✗"), s. beide Stellen oben.
          if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).sturz++;
          // AUSSCHEIDEN — UEBER DIE NERVEN, NICHT UEBER EINEN ZAEHLER.
          //
          // Erste Fassung warf nach drei Stuerzen raus, egal bei wem. Gemessen trug damit
          // Torment 33,6 % (Matrix: 7) und Wille 8,9 % (Matrix: 22) — genau verkehrt
          // herum. Der Grund war logisch, nicht zufaellig: wenn jeder gleich viele Stuerze
          // vertraegt, entscheidet nur, wer sie VERMEIDET, und das ist Wucht. Wer
          // WIEDERAUFSTEHT, kam nie vor.
          //
          // Jetzt hat jeder ein Nervenkostuem aus seinem Willen. Ein Sturz kostet davon
          // einen festen Betrag; ist es leer, ist er raus. Wer zaeh ist, haelt fuenf
          // Stuerze aus, wer es nicht ist, zwei. Das ist die Disziplin, die die Matrix
          // beschreibt.
          if(BA().nervenKosten){
            // Was ein Sturz kostet, haengt an der Nehmerqualitaet — dort sitzt das
            // Publikum (Charisma 18), das einen wieder hochholt.
            u.nerven-=BA().nervenKosten*Math.max(0.45,1-u.ROBUST*0.0045);
          }
          if(BA().nervenKosten && u.nerven<=0){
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
            break;
          }
          // TON (Ziel 3, A4): Laeufer stuerzt (nicht ausgeschieden). Diese Zeile laeuft fuer
          // JEDE Bahn-Disziplin mit Huerden (Spurt, Staffel, Klettern, Zeitfahren, Takeshi),
          // deshalb dieselbe A.takeshi-Gate wie bei "falle" -- sonst hoerte man den
          // Takeshi-Sturzton auch im Spurt.
          if(A.takeshi)sfx("takeshis-castle","sturz");
          schwebe({...laeuferSchwebeXY(u,-20),txt:"stolpert",life:.9,crit:false,_laeufer:u.id});
          // TK-4 (Abschnitt 5.3) hatte hier einen eigenen "stuerzt schwer!"-Banner NUR fuer
          // einen Sturz an einer Drei-Sterne-Falle ("damit es selten bleibt") -- direkt ueber
          // callout(), also OHNE Drossel/Cooldown jeder Art. Gemessen (Audit-Punkt 7,
          // Messanhang 6.1) blieb es nicht selten: 31 verschiedene Banner in 69 s, 82 %
          // Sendezeit, "fast alle 'stuerzt schwer' mit nur wechselnder Pointe" -- ein Sturz ist
          // in Takeshi der Normalfall, keine Ausnahme (dieselbe Erkenntnis wie bei
          // buehneAuftrittBig()s Sturzquoten-Kommentar oben). ENTFERNT: `big` gilt fuer
          // Takeshi jetzt nur noch fuer Ausscheiden/Zieleinlauf/Fuehrungswechsel (Audit-
          // Punkt 7, Abschnitt 3.4) -- alle drei haben bereits eigene, davon unabhaengige
          // Bannerzeilen weiter unten/oben. Die Spurt-Wassergraben-Caption (anderes Chassis,
          // eigene, deutlich seltenere Bedingung) bleibt unveraendert.
          if(A.spurt && (A.hindernisBilder||[])[meldeStation]==="wasser"){
            callout(u.n+" stolpert!",waehleCaption(CAPTION_STURZ_WASSER,u.n),highlightTitel("sturz"));
          }
          // Die Gegenzeile zur Glanzzeile oben: er liegt an genau der Falle, die seine
          // schwaechste Seite abfragt. Ersetzt die Standardzeile, statt sie zu verdoppeln.
          if(meldeTyp==="schwach" && !bahnKoennenGemeldet.has(meldeStation+"|schwach")){
            melde("schwach",u.n+" liegt an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
              " — "+((A.lang||{})[hTyp]||hTyp)+" ist nicht sein Fach.");
          } else {
            // T-STURZ (Takeshi-Ticker-Paket, 07.10., docs/design/takeshi-ticker-paket-plan-
            // 07-10.md, korrigiert nach Opus-Review): bisher ohne stufe, also "normal"
            // (budgetiert, aber am Budget-Wettbewerb beteiligt) -- derselbe Kommentar direkt
            // oberhalb dieser Stelle sagt es selbst: "ein Sturz ist in Takeshi der
            // Normalfall, keine Ausnahme". Der Schwester-Zweig "nimmt ... mit Gewalt"
            // (Z. 40001, durchbruch-Fall) ist laengst feedRoutine(); dieser Sturz-Fall blieb
            // es nicht. Gemessen 49 Zeilen je Rennen (zweithaeufigstes Ereignis ueberhaupt)
            // -- diese verdraengten im Budget-Wettbewerb die selteneren, interessanteren
            // Normal-Zeilen (Gedraenge, Rempler).
            // NUR TAKESHI, nicht pauschal jede Bahn mit Huerden: der Rempler-Kommentar eine
            // Funktion weiter oben trifft fuer die Haeufigkeit genau dieselbe Unterscheidung
            // ("selten genug ... IN TAKESHI ... AUSSER ... Spurt ... bleibt unveraendert"),
            // und derselbe A.takeshi-Schalter steuert direkt daneben schon den Sturz-Ton
            // (Z. 40078, "sonst hoerte man den Takeshi-Sturzton auch im Spurt"). Die erste
            // Fassung dieses Fixes hatte das uebersehen und feedRoutine() fuer ALLE Bahnen
            // mit Huerden gesetzt -- das nahm Spurt 19 Sturz-Zeilen aus dem Ticker, obwohl
            // Spurt nie ueber der Schranke lag und laut jenem Kommentar dort seltener und
            // damit weiterhin ticker-wuerdig bleiben soll.
            const sturzZeile=u.n+(BA().hindernisWort==="Griff"?" greift daneben.":" reißt "+(wortAkk||("die "+BA().hindernisWort))+".");
            if(A.takeshi)feedRoutine(u.seite,sturzZeile); else feed(u.seite,sturzZeile);
          }
          }
        }
      }

      // TACKLE. Wer Wucht hat und einen Gegner in Reichweite, kann zulangen — kostet ihn
      // selbst Tempo. Ob er es TUT, haengt an seiner Persoenlichkeit, nicht am Zufall.
      // KONTAKT-SCHRITT 0 (16.11.): die Tabelle steht jetzt als `kb` in KONTAKT_BASIS (s. dort),
      // Zahlen identisch (kb/100). Bereinigt: der nie vergebene Typ `taktiker` (0,3) ist raus,
      // `beschuetzer` steht ausdruecklich auf seinem bisherigen Rueckfall 0,5 -- beides ohne
      // Verhaltensaenderung, weil u.pers nur Werte aus leitePers() oder "duellant" annimmt.
      // KONTAKT-SCHRITT 1 (Pilot Spurt, s. kontaktBahnVersuch): K ist null ohne Flag, bei {stufe:0}
      // und in Takeshi (eigener Pilot, Schritt 3) -- dann laeuft alles unten wie vorher. Stufe 3
      // liest die Kontaktbereitschaft MIT Traits aus dem Profil, sonst die Grundtabelle.
      const KK=(BA().kontakt&&!BA().takeshi&&!BA().tackleAusweichen)?kontaktStufenVon(BA().kontakt):null;
      const K=KK&&KK.aktiv?KK:null;
      const willTackeln=(K&&K.s3)?kontaktProfilBahn(u,K).kb/100:kontaktBereitschaftBahn(u);
      // Gemessen hat Torment im Spurt 0 % getragen, obwohl die Matrix es mit 14 fuehrt.
      // Ein Teil davon war die Schwelle: bei WUCHT > 45 kamen ueber ein ganzes Rennen rund
      // ein Rempler zustande, und was einmal passiert, entscheidet nichts.
      // WIE OFT er zulangt, hing bisher NUR an der Persoenlichkeit — die Wucht war eine
      // Schwelle und darueber fast wirkungslos. Damit kaufte mehr Torment so gut wie
      // nichts, und gemessen trug es 2,2 % bei einem Matrixgewicht von 14. Jetzt kauft
      // Wucht auch Gelegenheiten, nicht nur Durchschlagskraft.
      // SPERRE IM HINDERNIS (Paket B): wer im Hindernis-Stopp steht, rempelt nicht und wird
      // nicht gerempelt — sonst ist der Stopp an der Wand Freiwild, und der Zeitpreis, der
      // Dexterity tragen soll, wird zur Torment-Praemie.
      // REMPLER NUR IM FENSTER VOR EINER FALLE (Takeshi's Castle, Chris 06.09.;
      // docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 2/3.1). Recherchiert:
      // Kandidat-gegen-Kandidat-Kontakt war in der Sendung nie das Spiel auf freier
      // Strecke — der Gegner war die Garde oder die Falle. Was es zwischen Kandidaten
      // gab, war das Gedraenge am Engpass: alle stuermen zugleich auf die Tuer, den Steg,
      // die Wand. `tackleFenster` nimmt das woertlich: gerempelt wird nur in den letzten
      // 5 % Strecke VOR einer Falle.
      //
      // Fuer Spurt (kein `tackleFenster`, kein Chaos-Kurs) ist `tackleOk` Zeichen fuer
      // Zeichen die alte Bedingung, `(bahnKursChaos||1)` ist 1, `tackleSpur??1.6` ist 1,6
      // und `tackleCd??1.8` ist 1,8 — rr() wird in genau denselben Faellen und in
      // derselben Reihenfolge gerufen wie vorher. Deshalb bleiben Spurt, Staffel,
      // Zeitfahren und Klettern bit-identisch.
      //
      // `tackleAlleSeiten` (+ `tackleSpur`, sonst wirkungslos, weil eigene Laeufer zwei
      // Spuren auseinander starten) macht "jeder gegen jeden" moeglich; gemessen tragfaehig
      // (0,868/0,881), aber Chris' Entscheidung 06.09.: NUR gegen die gegnerische Seite —
      // die Olympiade ist ein Vereinsspiel, und die Boxscore-Spalten sind seitenweise
      // gedacht. Beide Felder bleiben im Motor, sind in BAHN_ART nicht gesetzt.
      const TA=BA();
      let tackleOk=TA.tackle && u.tackleCd<=0 && !(u.huerde>0) && u.WUCHT>(TA.tackleAb??45);
      if(tackleOk && TA.tackleFenster){
        const naechste=HUERDEN_N().find(hh=>hh>u.pos);
        tackleOk=naechste!=null && (naechste-u.pos)<=TA.tackleFenster;
      }
      if(tackleOk && rr()<willTackeln*dt*(TA.tackleRate??1.6)*(bahnKursChaos||1)){
        const opfer=LAEUFER.filter(o=>o!==u&&(TA.tackleAlleSeiten||o.seite!==u.seite)&&o.fertig==null&&!(o.huerde>0)
          && Math.abs(o.bahnZ-u.bahnZ)<=(TA.tackleSpur??1.6) && Math.abs(o.pos-u.pos)<(TA.kursF?0.035/TA.kursF:0.035)
          // SCHUTZREGELN 3 und 6 (Kontakt-Schritt 1, nur mit Flag): Opfer in der Schonfrist und
          // jeder auf den letzten 5 % der Strecke sind kein Ziel. Ohne K steht hier `true`.
          && (!K||!K.schutz||(kontaktZustandVon(o).schonBis<=rennT
               && o.pos<KONTAKT_BAHN.sperreAb && u.pos<KONTAKT_BAHN.sperreAb)));
        // KONTAKT-ZAEHLER (Schritt 0): WeakMap, kein Feld, kein rr(). Bei gesetztem Flag zusaetzlich
        // die Schatten-Buchhaltung: Profil-Schwelle pMin gegen die geschaetzte Aussicht (wuerde er
        // nach Stufe 2 zulangen?) und eine Ziehung aus dem EIGENEN Strom -- ohne jede Wirkung.
        kontaktZaehle(u,"anlauf");
        if(!opfer.length)kontaktZaehle(u,"ohneZiel");
        if(opfer.length){
          // SCHUTZREGEL 4 (nur mit K): Ziel nach Naehe, nicht nach Platzierung (bei Gleichstand
          // die kleinere id, damit die Wahl deterministisch bleibt). Ohne K die alte Sortierung.
          const o=K&&K.schutz
            ?opfer.sort((a,b)=>(Math.abs(a.pos-u.pos)-Math.abs(b.pos-u.pos))||(a.id-b.id))[0]
            :opfer.sort((a,b)=>b.pos-a.pos)[0];
          kontaktZaehle(u,"versuch"); kontaktZaehle(o,"angegangen");
          if(K){ kontaktBahnVersuch(u,o,TA,K); }
          else {
          if(TA.kontakt){
            const pr=kontaktProfilEinheit(u), aussicht=u.WUCHT/((u.WUCHT+(o.ROBUST||0))||1);
            kontaktZaehle(u,aussicht>=pr.pMin?"schattenUeberPMin":"schattenUnterPMin");
            if(kontaktRr()<0.5)kontaktZaehle(u,"schattenStromHalb");
            kontaktZaehle(u,"schattenStromZug");
          }
          // Der Rempler kostet den Remplenden weniger, als er den Getroffenen kostet —
          // sonst waere Wucht ein Nachteil, und genau das hat die Messung gezeigt:
          // torment machte LANGSAMER (-0,31 s), obwohl die Matrix es mit 14 fuehrt.
          // Vorher: 0,5 s eigenes Bremsen gegen 0,35-0,95 s beim Opfer, dazu 1,5-facher
          // Kraftverbrauch fuer den Taeter. Jetzt halb so teuer, dafuer haerter.
          u.tackleCd=TA.tackleCd??1.8; u.kraft=TA.tackleKosten??0.26; u.tackles++;
          // u.lungeVis: REIN KOSMETISCHER Timer fuer die Stoss-Pose in zeichneSpurt (Item 2,
          // takeshi-animationen-hilfe-behinderung-recherche-06-09.md, Abschnitt 1.3). Vorher
          // hing die Pose an u.kraft, und Takeshi setzt tackleKosten:0 (gemessen, Abschnitt 1.3
          // dort) -- der Rempler zahlte dort nie den Tempo-/Kraftverbrauchs-Malus und bekam
          // deshalb auch nie die Pose zu sehen. u.lungeVis wird NUR hier gesetzt, NUR beim
          // Zeichnen gelesen (zeichneSpurt) und NIRGENDS sonst -- die Bedingung aus dem
          // Bericht, ohne die die Trennung von u.kraft wirkungslos waere. Fester Wert (0,26s)
          // statt TA.tackleKosten: die Pose soll fuer JEDE Bahn mit tackle:true gleich lang zu
          // sehen sein, unabhaengig davon, was der jeweilige Tempo-Malus gerade betraegt.
          u.lungeVis=0.26;
          // OUTSMART, Saeule "Gegner lesen" (Chris 06.09.: "faende es halt cool wenn man
          // gegner dort auch outsmarten kann"). Bevor das Duell WUCHT gegen ROBUST faellt,
          // darf das Opfer den Rempler KOMMEN SEHEN und ihn ins Leere laufen lassen:
          // TECHNIK des Opfers gegen WUCHT des Taeters, dieselbe Duell-Form wie `stark`,
          // mal 0,35 — bei gleichen Werten 17,5 %, ein Kluger gegen einen Schwachen bis
          // 26 %. Der Taeter zahlt Abklingzeit und Kraft trotzdem, er ist ins Leere
          // gelaufen. Eine LINEARE Fassung (`{basis,spanne}`, auch gebaut) kostete
          // gemessen 0,017 rho; die Duell-Fassung liegt im Rauschen (Abschnitt 3.2/4.1,
          // Variante P10 — Chris' Entscheidung 06.09.: einbauen).
          // Eigener rr()-Aufruf NUR hinter dem Feld — ohne `tackleAusweichen` faellt kein
          // zusaetzlicher Wurf an, Spurt bleibt bit-identisch.
          //
          // DIE KLAMMER UM DEN NENNER IST DIE GANZE POINTE (Review-Fund 06.09.). Vorher
          // stand `duell*T/(T+W||1)`, und `/` bindet staerker als `||` — der Ausdruck war
          // also `(duell*T/(T+W)) || 1`, das Null-Gate lag am ERGEBNIS statt am Nenner.
          // Wer TECHNIK 0 hat, bekam damit ausw = 1 und nach dem Deckel 75 % Ausweichquote,
          // also genau das Gegenteil des Gemeinten. Heute faellt es nicht auf, weil
          // spurtWerte jeden Sub-Skill auf mindestens 1 klemmt und `tackleAb` WUCHT > 30
          // verlangt (der Nenner kann gar nicht 0 werden) — es ist eine Falle fuer das
          // naechste Rezept, nicht ein Fehler von heute. Nachgemessen: die Rangtreue-Zahlen
          // aller zwanzig Disziplinen sind vor und nach dieser Klammer ziffernidentisch.
          const ausw=TA.tackleAusweichen?(TA.tackleAusweichen.duell!=null
              ?TA.tackleAusweichen.duell*(o.TECHNIK||0)/(((o.TECHNIK||0)+u.WUCHT)||1)
              :(TA.tackleAusweichen.basis??0)+(o.TECHNIK||0)*(TA.tackleAusweichen.spanne??0)):0;
          if(TA.tackleAusweichen && rr()<Math.min(0.75,ausw)){
            o.ausgewichen=(o.ausgewichen||0)+1;
            kontaktZaehle(o,"ausgewichen"); kontaktZaehle(u,"insLeere");
            // AUSWEICHEN SICHTBAR (dieselbe Quelle wie oben): ein kurzer Ausweich-Ruck neben
            // dem Opfer, derselbe Farbverlauf-Baustein wie beim Windschatten-Sog. Deutet die
            // Seitwaertsbewegung nur an -- u.pos/u.bahnZ selbst aendern sich nicht.
            // laeuferXY() statt camX/bahnY direkt, s. Begruendung beim Gedraenge-Effekt oben.
            { const p=laeuferXY(o); effekt({typ:"spur",x:p.x-10,y:p.y,x2:p.x+16,y2:p.y-16,seite:o.seite,dauer:.4}); }
            schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"weicht aus",life:.9,crit:false,_laeufer:o.id});
            feed(o.seite,o.n+" sieht "+u.n+" kommen und lässt ihn ins Leere laufen.");
          } else {
            const stark=u.WUCHT/(u.WUCHT+o.ROBUST);
            if(rr()<stark){
              kontaktZaehle(u,"treffer"); kontaktZaehle(o,"getroffen");
              o.stolper=0.55+stark*0.9; o.reserve=Math.max(0,o.reserve-18); o.getackelt++;
              // REMPLER-TREFFER SICHTBAR: derselbe Bogenschlag, der im Kampf jeden Treffer
              // markiert (effektFuer/"hieb"). u.lungeVis (s. unten) loest zugleich die
              // vorhandene Stoss-Pose aus -- getrennt von u.kraft, das den gemessenen
              // Tempo-/Kraftverbrauchs-Malus traegt und hier unveraendert bleibt.
              // laeuferXY() statt camX/bahnY direkt, s. Begruendung beim Gedraenge-Effekt oben.
              { const po=laeuferXY(o), pu=laeuferXY(u);
                effekt({typ:"hieb",x:po.x,y:po.y,ux:pu.x,uy:pu.y,seite:u.seite,schwer:true,dauer:.42}); }
              schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:TA.tackleFenster?"gerammt":"getackelt",life:1,crit:true,_laeufer:o.id});
              // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): ein
              // erfolgreicher Rempler ist der Moment, den jede Rennuebertragung zeigt --
              // selten genug (Torment trug gemessen nur 2,2 % der Rennen), immer big.
              //
              // AUSSER IN TAKESHI (Audit-Punkt 7, Abschnitt 3.4): dort sind es gemessen 5,4
              // Treffer je Rennen (s. BAHN_ART["takeshis-castle"]-Kommentar), macht "rammt ...
              // um" zu einem der haeufigsten Bannertexte -- kein Ausscheiden/Zieleinlauf/
              // Fuehrungswechsel, also nicht mehr big. Spurt (deutlich seltener, "selten genug"
              // trifft dort weiter zu) bleibt unveraendert.
              // T-REMPLER (Time-Trial-Broadcast-Paket-Nebenfund, 07.10., docs/design/time-
              // trial-broadcast-paket-plan-07-10.md): `kind="rempler"` stand bedingungslos
              // da -- dieselbe kind-Falle wie bei TDM/Breaking/Time-Trial/Schach/Fechten
              // (feed() stuft jede Zeile mit gesetztem kind immer als "ereignis" ein, auch
              // wenn big laengst korrekt false ist). Takeshi hatte big schon richtig auf
              // false gesetzt, aber kind lief trotzdem ungebremst durch: 13,3 Rempler je
              // Rennen standen alle im sichtbaren Ticker (Takeshi 31,5 statt 30 Zeilen/min).
              // kind jetzt dieselbe Bedingung wie big -- fuer jede andere Bahn unveraendert.
              const remplerBig=!TA.takeshi;
              feed(u.seite,u.n+(TA.tackleFenster?" rammt "+o.n+" vor der "+(TA.hindernisWort||"Hürde")+" um."
                                                :" räumt "+o.n+" von der Bahn."),remplerBig,undefined,
                remplerBig?"rempler":undefined);
            } else {
              schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"hält stand",life:.9,crit:false,_laeufer:o.id});
              kontaktZaehle(u,"abgeprallt"); kontaktZaehle(o,"gehalten");
              feedRoutine(o.seite,o.n+" steckt den Rempler weg.");
            }
          }
          }   // Ende "else" ohne Kontakt-Stufen (Kontakt-Schritt 1)
        }
      }

      // ---- WECHSEL. Der Stab geht weiter, und beide sind daran beteiligt: geprueft wird
      // mit dem Schnitt aus dem Wechselwert des Abgebenden und des Annehmenden. Misslingt
      // er, verliert die MANNSCHAFT Zeit — nicht der Einzelne. Genau deshalb zaehlt in
      // dieser Disziplin die Teamzeit und nicht die eigene.
      if(BA().staffel && u.beinBis<1 && u.pos>=u.beinBis){
        // NUR EIN LAEUFER GEMELDET (unterbesetzt, s. `staffelBeinZiel` in bauSpurt): das naechste
        // Bein ist sein eigenes, er ist also selbst `naechster`. Er geht trotzdem durch die
        // Wechselzone wie jeder andere (Stab ablegen und neu aufnehmen, Uebergabezeit aus seinem
        // eigenen TECHNIK) — sonst sparte ein Ein-Mann-Team alle k-1 Wechsel und lief schneller
        // als eines mit zwei Laeufern (gemessen: 30 statt 14 Siege von 30 in einer Paarung).
        const selbst=!!(u.beineListe&&u.beineListe[u.beineIdx+1]===u.bein+1);
        const naechster=selbst?u:LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1);
        const uebergabePos=u.beinBis;
        // Unterbesetzt: das Wechselkonto (Teil des Einzelwerts) zaehlt nur die Uebergaben an
        // seinem ERSTEN Bein, wie bei jedem anderen Laeufer; die uebrigen landen in
        // `wechselKontoZusatz` (nur Anzeige/Diagnose). Voll besetzt sind beide Schalter true.
        const geberErstes=!u.beineListe||u.beineIdx===0;
        u.aktiv=false; u.pos=u.beinBis; u.durch=true;
        if(u.beineListe)staffelBeinZeitBuchen(u);
        else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
        // ZUG-ERGEBNIS am Beinende (B4.6 Anweisungsbilanz) — nur Buchhaltung, s. zugBilanz.
        if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
        // Allein: schon jetzt auf das naechste Bein umsetzen, damit Beingrenzen und Fliegender
        // Start unten fuer DIESES Bein rechnen.
        if(selbst)staffelNaechstesBein(u);
        if(naechster){
          const nehmerErstes=!naechster.beineListe||(!selbst&&naechster.beineIdx===0);
          // Ein Doppellaeufer, der den Stab ein zweites Mal nimmt: wieder "unterwegs" fuer die
          // Anzeige (u.durch kippt beim naechsten Abgeben erneut, s. vizDurchGesehen).
          if(naechster.beineListe&&naechster.beineFertig>0){
            naechster.durch=false; naechster.vizDurchGesehen=false;
          }
          naechster.aktiv=true; naechster.pos=uebergabePos; naechster.startT=rennT;
          // ============ DIE UEBERGABE IST EINE ZEIT, KEIN MUENZWURF ============
          // Vorher war der Wechsel ein Ja/Nein: mit Wahrscheinlichkeit `gut` sauber, sonst
          // eine feste Strafe. Das ist aus zwei Gruenden schlecht.
          //
          // ERSTENS MISST ES NICHTS. Jeder Laeufer ist an hoechstens zwei Uebergaben
          // beteiligt, der Start- und der Schlusslaeufer sogar nur an einer. Ein Muenzwurf
          // mit ein bis zwei Wuerfen je Spieler ist als Mass unbrauchbar — die Streuung
          // erschlaegt das Koennen. Nachgemessen blieb die Rangtreue der Staffel damit bei
          // rho 0,31 je Spiel, obwohl sie ueber die Saison schon 0,67 erreichte: die
          // Mechanik belohnte das Richtige, aber viel zu laut.
          //
          // ZWEITENS IST ES UNREALISTISCH. Eine Stabuebergabe gelingt nicht oder
          // misslingt — sie ist schneller oder langsamer. Der Unterschied zwischen einem
          // guten und einem mittelmaessigen Wechsel sind Zehntel, nicht ein Totalausfall.
          //
          // Jetzt: der Zeitverlust faellt STUFENLOS aus dem Schnitt beider
          // TECHNIK-Werte — beide sind daran beteiligt, wie schon vorher. Der echte
          // Patzer bleibt als seltener Ausreisser erhalten, sonst faellt das Drama weg,
          // das eine Staffel ausmacht.
          const koennen=(u.TECHNIK+naechster.TECHNIK)/2;
          let verlust=Math.max(WECHSEL_MIN,WECHSEL_MAX-koennen*WECHSEL_K);
          // AUSFUEHRUNG (13.09., s. den ausfuehrlichen Block an WECHSEL_STREU_MAX oben).
          // Bis hierher stand der Verlust damit FEST — dieselben zwei Laeufer ergaben in
          // jedem Rennen dieselbe Zahl, und das Rennen war ein Abspielen statt eines
          // Wettkampfs. Zwei Wuerfe ergeben eine dreiecksfoermige Streuung um 0: das
          // Timing in der Wechselzone sitzt meistens ungefaehr, selten sehr gut und selten
          // schlecht. Die Breite engt das Koennen ein, ein gutes Paar schwankt also
          // weniger — die Rangtreue bleibt dadurch am TECHNIK-Wert haengen.
          const streu0=Math.max(WECHSEL_STREU_MIN,WECHSEL_STREU_MAX-koennen*WECHSEL_STREU_K);
          // B1 MARKE (Staffel "Marke und Zug"): die Haltung des NEHMERS ist seine Anlaufmarke.
          // Ohne `naechster.marke` (Schalter aus) ist `mk` null und alle drei Stellen unten
          // rechnen Zeichen fuer Zeichen die alte Formel — gleiche Zahl und Reihenfolge der
          // rr()-Zuege, die Marke multipliziert nur Breite und Schwelle.
          const mk=naechster.marke?STAFFEL_MARKE[naechster.marke]:null;
          // STAFFEL O7 "EINGESPIELTE PAARE" (s. Kopfkommentar bei staffelPaarVon): ohne Paar-Felder
          // null, dann rechnen die beiden O7-Stellen unten (Streuung hier, Q weiter unten) nichts.
          const paar=staffelPaarVon(u,naechster);
          let streu=mk?streu0*mk.s:streu0;
          if(paar&&paar.eingespielt){ streu*=STAFFEL_PAAR_STREU_DAEMPFUNG; naechster.wechselPaarGedaempft=true; }
          verlust=Math.max(WECHSEL_MIN,verlust+streu*((rr()+rr())-1));
          // VERLAESSLICHKEIT. ROBUST heisst in der Staffel so (s. BAHN_ART.staffel.lang)
          // und war dort ebenso arbeitslos wie WUCHT: es federt sonst Rempler ab, und
          // gerempelt wird hier nicht. Jetzt senkt es die Chance auf den echten Patzer —
          // genau das, was "verlaesslich" heisst. Gerechnet wird mit dem Schnitt beider
          // Beteiligten, wie beim Koennen auch.
          const verlaesslich=(u.ROBUST+naechster.ROBUST)/2;
          // Boden jetzt WECHSEL_PATZER_MIN statt 0,01: der alte Boden hat die ganze
          // Formel darueber ueberschrieben (der Ausdruck wird bei den ueblichen Werten
          // negativ) und den Patzer damit auf 1 % je Wechsel eingefroren — s. den Block
          // an WECHSEL_STREU_MAX oben, Ursache 2.
          const patzerChance0=Math.max(WECHSEL_PATZER_MIN,WECHSEL_PATZER-koennen*WECHSEL_PATZER_K
                                          -verlaesslich*WECHSEL_ROBUST_K);
          const patzer=rr()<(mk?patzerChance0*mk.p:patzerChance0);
          if(patzer)verlust+=WECHSEL_PATZER_KOSTEN
            *Math.max(0.40,1-naechster.WENDIGKEIT*(BA().wendigErholt??0));
          // B1 FLIEGENDER GEWINN (K4/ST-P1, Konzept 3.2): der Nehmer laeuft auf seine Marke
          // los und "hat schon Tempo", wenn der Stab kommt. Q aus TECHNIK beider (Hand),
          // ENDTEMPO des Gebers (Einlauf), ANTRITT des Nehmers (Anlauf) und WUCHT beider
          // ("Absprache", Spirit/Charisma). netto = verlust - gewinn; negativ heisst: der
          // Wechsel war SCHNELLER als ein Stand-Start. Ohne Marke (Schalter aus) ist
          // netto===verlust und der Zweig unten der alte.
          let netto=verlust;
          if(mk){
            let Q=0.35*koennen/100+0.20*u.ENDTEMPO/100+0.20*naechster.ANTRITT/100
              +0.25*((u.WUCHT+naechster.WUCHT)/2)/100;
            // STAFFEL O7: das eingespielte Paar trifft die Marke besser — Summand auf Q.
            if(paar){ Q+=paar.bonus; naechster.wechselPaarWirkung=paar.bonus; }
            const gewinn=(staffelMarkeZug.fliegMax||0)*Q*mk.g;
            netto=verlust-gewinn;
            naechster.wechselNetto=netto; naechster.wechselGewinn=gewinn; naechster.wechselPatzer=patzer;
          }
          if(netto<0){
            // GEWINN PHYSISCH: der Nehmer steht 0,65*|netto| Sekunden weiter vorn (dieselbe
            // 0,65, mit der ein Verlust unten als Stolpern auf 35 % Tempo wirkt — Gewinn
            // und Verlust sind damit symmetrisch). `startT` rueckt um denselben Betrag vor
            // (K4 woertlich: "er startet in der Uhr frueher"), damit die ETAPPENZEIT ein
            // Stand-Start-Mass bleibt und der Gewinn allein im Wechselkonto steht — kein
            // Bein-Bias. Kein rr(), deterministisch aus den Werten beider.
            const vorlauf=-netto*0.65;
            naechster.startT=rennT-vorlauf;
            naechster.pos=Math.min(naechster.beinBis,naechster.pos+tempoVon(naechster)*vorlauf/strecke);
            verlust=netto;
          } else if(mk){
            verlust=netto;
          }
          // Der Verlust ist physisch: der Annehmende steht so lange im Weg wie er dauert.
          // Damit schlaegt er auf die Teamzeit durch, entscheidet also wirklich Rennen.
          if(verlust>0)naechster.stolper=verlust;
          // ...und er wird aus der ETAPPENZEIT des Annehmenden herausgerechnet.
          //
          // Sonst zahlt er zweimal: einmal ueber die laengere Etappe, einmal ueber das
          // Konto. Schlimmer noch, es verzerrt die Abschnitte gegeneinander — der
          // STARTLAEUFER bekommt gar keine Uebergabe und ist damit systematisch schnell,
          // ohne besser zu sein. Nachgemessen (40 Rennen) lief Bein 1 im Schnitt 1,92 s
          // bei einer mittleren Eignung von 41,5, waehrend Bein 5 bei Eignung 51,9 auf
          // 2,11 s kam: die Etappenzeit mass den ABSCHNITT und erst danach den Laeufer.
          //
          // Der Faktor 0,65: waehrend `stolper` laeuft, kommt der Laeufer nicht zum
          // Stehen, sondern auf 35 % Tempo (s. tempoVon) — verloren geht also rund
          // zwei Drittel der Stolperdauer.
          // (Ein fliegender GEWINN, verlust<0, ist oben schon ueber `startT` aus der Etappe
          // herausgerechnet — hier nur der Verlust.)
          if(verlust>0)naechster.wechselVerlust+=verlust*0.65;
          // ...und er wird BEIDEN angeschrieben, je zur Haelfte, in Sekunden. Ohne dieses
          // Konto stuende der Abgebende nach seinem eigenen Patzer sauber da (seine
          // Etappenzeit ist zu dem Zeitpunkt schon gestoppt) und der Annehmende buesste
          // allein dafuer.
          if(geberErstes)u.wechselKonto-=verlust/2;
          else u.wechselKontoZusatz=(u.wechselKontoZusatz||0)-verlust/2;
          if(nehmerErstes)naechster.wechselKonto-=verlust/2;
          else naechster.wechselKontoZusatz=(naechster.wechselKontoZusatz||0)-verlust/2;
          u.wechselN++; naechster.wechselN++;
          if(patzer){
            naechster.reserve=Math.max(0,naechster.reserve-12);
            u.gestolpert++;
            schwebe({...laeuferSchwebeXY(u,-20),txt:"Wechsel verpatzt",life:1.2,crit:true,_laeufer:u.id});
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): eine verpatzte
            // Uebergabe ist der Staffel-Moment schlechthin (die "Fumble"-Entsprechung) --
            // selten (nur bei `patzer`) und sofort verstaendlich.
            // B4.2 (Marke und Zug): bei weiter Marke sagt die Zeile, woran es lag.
            feed(u.seite,u.n+(selbst?" verliert in der Wechselzone den Stab":" verpatzt die Übergabe an "+naechster.n)
              +(naechster.marke==="angreifen"?" bei weiter Marke":"")+" — "+fmtDauer(verlust)+" verloren.",true,undefined,"uebergabeVerpatzt");
          } else if(selbst){
            // Allein unterwegs (unterbesetzt): kein Partner, nur die Wechselzone.
            schwebe({...laeuferSchwebeXY(u,-20),txt:"allein weiter",life:.8,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" läuft allein weiter — "+fmtDauer(Math.max(0,verlust))+" in der Wechselzone.");
          } else if(mk){
            // B4.2 WECHSEL-ZEILE MIT VORZEICHEN (Konzept 3.5, die Schwimm-Zahl): gewonnen
            // oder verloren gegenueber einem Stand-Start, dazu die Marke des Nehmers.
            schwebe({...laeuferSchwebeXY(u,-20),txt:verlust<0?"scharf!":"Stab weiter",life:.8,crit:false,_laeufer:u.id});
            const art2=naechster.marke==="angreifen"?"scharfer Wechsel":naechster.marke==="absichern"?"sicher übergeben":"Wechsel";
            feedEreignis(u.seite,u.n+" → "+naechster.n+": "+art2+" "
              +(verlust<0?"−"+fmtDauer(-verlust)+" gewonnen":"+"+fmtDauer(verlust))+".");
          } else {
            schwebe({...laeuferSchwebeXY(u,-20),txt:"Stab weiter",life:.7,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" übergibt an "+naechster.n+" — "+fmtDauer(verlust)+" im Wechsel.");
          }
        }
        // Unterbesetzt: hat er noch ein Bein, geht er (mit seiner Erschoepfung) in dessen
        // Wechselzone und wartet dort. Erst NACH der Suche nach `naechster` umgesetzt, weil die
        // Suche ueber `bein` laeuft.
        if(!selbst&&u.beineListe&&u.beineIdx+1<u.beineListe.length){
          staffelNaechstesBein(u);
          u.pos=u.beinVon;
        }
        continue;
      }

      if(u.pos>=1){
        u.pos=1;
        if(BA().staffel){
          // Die MANNSCHAFT ist im Ziel, nicht der Schlusslaeufer. Alle sechs bekommen
          // dieselbe Zeit und denselben Platz — eine Staffel wird als Team gewertet.
          if(u.beineListe)staffelBeinZeitBuchen(u);   // Doppellaeufer: s. dort
          else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
          const team=LAEUFER.filter(o=>o.seite===u.seite);
          for(const o of team){ if(o.fertig==null){o.fertig=rennT; rennFertig.push(o);} }
          // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): der erste
          // Zieleinlauf einer Seite ist bei der Staffel ein EINMALIGES Ereignis (die
          // Mannschaft ist im Ziel, nicht ein Einzelner) -- immer big.
          feed(u.seite,u.n+" bringt die Staffel ins Ziel — "+fmtZielzeit(rennT)+".",true,undefined,"zieleinlauf");
          // B4.6 ANWEISUNGSBILANZ (Marke und Zug, Fable 4.2): hat sich der Rennplan gelohnt?
          if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
          if(u.haltung){ const b=staffelBilanz(u.seite); feedEreignis(u.seite,b.text);
            // Duell des LETZTEN Beins: nach dem zweiten Zieleinlauf laeuft updateHudBahn()
            // nicht mehr, deshalb hier (feed/callout sind im stummen Messpfad No-Ops).
            staffelBeinDuellPruefen(); }
        } else {
          u.fertig=rennT;rennFertig.push(u);
          // TON (Ziel 3, A4): Ziel erreicht. Dieser Zweig ist der normale Ziel-Einlauf fuer
          // ALLE nicht-Staffel-Bahn-Disziplinen (Spurt, Zeitfahren, Klettern, Takeshi) --
          // `BA().takeshi` ist hier die Schranke, `A` (aus der Huerden-Schleife weiter oben)
          // ist an dieser Stelle nicht mehr in Scope.
          if(BA().takeshi)sfx("takeshis-castle","tor");
          // EINZELSTART: "Platz N" ist hier die ZIELEINLAUF-Reihenfolge (rennFertig), und
          // die ist bei gestaffeltem Start NICHT der Rang — wer frueher startet, kommt auch
          // frueher an. Der Ticker nannte trotzdem beides "Platz". Jetzt steht dort die
          // eigene Laufzeit in Zuschauzeit (s. bahnZeitAnzeige) und der Rang aus derselben
          // Rangliste, die das HUD und der Endstand lesen — eine Wahrheit statt zweier.
          if(BA().startAbstand){
            const rang=bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1;
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): nur die ersten
            // drei Ziel-Plaetze sind big -- sonst wird der Zieleinlauf wieder ein Protokoll
            // (Doc-Vorgabe Abschnitt 4.3.1: "Einzel: nur Platz 1-3").
            // KOMBINIERT (Merge #1093/#1095): kind="zieleinlauf" fuer den Highlight-Titel UND
            // stufe="ereignis" (wie feedEreignis()) fuer den Ticker/Protokoll-Filter --
            // feedEreignis() kennt keinen kind-Parameter, deshalb hier feed() direkt.
            feed(u.seite,u.n+" im Ziel — "+bahnZeitText(bahnZeitAnzeige(u))
              +", vorläufig Rang "+rang+" von "+LAEUFER.length+".",rang<=3,undefined,
              "zieleinlauf",undefined,undefined,"ereignis");
          } else {
            // ZEITSKALA-FIX (Chris' Fund 22.09., zwei Screenshots desselben Rennens: Ticker
            // "14,8 s.", Endstand "2:22,4 min." fuer denselben Laeufer). Der Ticker schrieb
            // hier `rennT` roh in SIMULATIONSSEKUNDEN, waehrend der Endstand (bahnRangliste()/
            // die Wertungstabelle, `:26464` `fmt:fmtRealZielzeit`) laengst durch `bahnZeit()`
            // + `bahnRealSek()`/`zeitFaktor()` UND `bahnZeitText()`s Minutenformat ging. Bei
            // ZEIT_DEHNUNG.climbing=4,38 macht das den Faktor-~10-Unterschied zwischen "14,8 s"
            // und "2:22,4 min" — kein Rundungsfehler, sondern zwei verschiedene Massstaebe auf
            // demselben Bildschirm. Betrifft nach demselben Codepfad (dieser `else`-Zweig läuft
            // fuer jede Bahn ohne `startAbstand` und ohne `BA().staffel`) auch Spurt und
            // Takeshi's Castle — Staffel hat oben ihren eigenen, bereits korrekten Zweig
            // (`fmtZielzeit(rennT)`, Zeile ~28268), Time-Trial den `if(BA().startAbstand)`-Zweig
            // direkt darueber (schon vor dieser PR korrekt). `fmtZielzeit` ist dieselbe
            // Funktion, die auch der Staffel-Zieleinlauf und die Wertungstabelle benutzen: EIN
            // Massstab, EIN Format, fuer alle fuenf Bahn-Disziplinen.
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): nur die ersten
            // drei Ziel-Plaetze sind big, s. Kommentar am startAbstand-Zweig oben.
            //
            // BUGFIX 27.09. (Opus-Review desselben Tages, Takeshi's-Castle-Platzzaehlung):
            // `rennFertig` nimmt Ausgeschiedene beim Ausscheiden (":30328", `rennFertig.push(u)`
            // im nervenKosten-Zweig) genauso auf wie echte Finisher hier. `rennFertig.length`
            // roh gerechnet zaehlte darum jeden vorher Ausgeschiedenen mit und meldete einen zu
            // hohen Platz (real Platz 2 -> Ticker "Platz 3"). Dieselbe `!x.raus`-Filterung wie
            // zielbonus() (":26191") und bahnRangliste() (":28393") schon nutzen.
            const zielPlatz=rennFertig.filter(x=>!x.raus).length;
            // KOMBINIERT (Merge #1093/#1095): kind="zieleinlauf" UND stufe="ereignis", s.
            // Kommentar am startAbstand-Zweig oben.
            feed(u.seite,u.n+" im Ziel — Platz "+zielPlatz+" bei "+fmtZielzeit(rennT)+".",
              zielPlatz<=3,undefined,"zieleinlauf",undefined,undefined,"ereignis");
            // S-N5 FOTOFINISH-LUPE (Spurt, nur mit QA-Schalter): liegt Platz 2 weniger als
            // 0,1 echte Sekunden hinter Platz 1, ein eigener Banner mit dem Abstand. KEINE
            // Pause, kein Standbild, keine Wandzeit — nur der Banner ueber den laufenden Bildern
            // (die angehaltene Sekunde aus dem Konzept waere Klasse T und ist nicht gebaut).
            if(BA().spurt&&spurtSaeule.aktiv&&zielPlatz===2&&!spurtFotofinishGezeigt){
              const erster=rennFertig.filter(x=>!x.raus)[0];
              const real=erster?bahnRealSek(rennT-erster.fertig):null;
              if(real!=null&&real<SPURT_FOTOFINISH_SEK){
                spurtFotofinishGezeigt=true;
                callout("FOTOFINISH · "+erster.n+" vor "+u.n+" um "+real.toFixed(2).replace(".",",")+" s");
              }
            }
          }
        }
      }
    }
    // AUTOMATISCHES DURCHSCHALTEN (Zeitfahren-Fokus): sobald der fokussierte Laeufer im
    // Ziel ist (oder noch niemand ausgewaehlt wurde), springt die Kamera zum naechsten
    // Laeufer in Startreihenfolge, der noch unterwegs ist — wie eine TV-Regie, die immer
    // dem naechsten Fahrer auf der Strecke folgt. Nur im Auto-Modus (`bahnFokusAuto`); ein
    // Klick auf einen Laeufer schaltet manuell und bleibt so, bis "Auto" wieder gedrueckt
    // wird (s. zeitfahrenFokusWaehlen/-AutoToggle).
    if(BA().startAbstand&&bahnFokusAuto){
      const aktueller=bahnFokus!=null?LAEUFER.find(x=>x.id===bahnFokus):null;
      if(!aktueller||aktueller.fertig!=null){
        const naechster=LAEUFER.filter(x=>x.fertig==null)
          .sort((a,b)=>(a.startT||0)-(b.startT||0))[0];
        if(naechster)bahnFokus=naechster.id;
      }
    }
    kameraUpdate(dt);
    bahnBewegung(dt);
    // ENDE ERST, WENN ALLE IM ZIEL SIND (Chris, 18.11., Live-Befund Spieltag 1, D1 Climbing,
    // woertlich: "Ende bitte erst wenn ALLE im Ziel sind, damit die Spieler auch entsprechend mit
    // PPs geratet werden koennen"). Bis hierher endete Climbing nach dem Lead-Zeitlimit
    // (`zeitlimit:10.6` Sim-s, Gegencheck 3.5): gemessen 64 % der Kletterer ohne Zeit (Node-Sonde,
    // 5 Kader x 6 Saaten), im Live-Beispiel Nukka mit "—" auf Platz 4. Jetzt laeuft jede Bahn,
    // bis jeder Teilnehmer im Ziel (oder bei Takeshi ausgeschieden) ist -- ohne Limit kommen alle
    // Kletterer an (Median letzter Zieleinlauf 18 Sim-s, Maximum 49 Sim-s ueber 60 Rennen).
    //
    // SICHERHEITSDECKEL statt Endloslauf: `BAHN_DECKEL_SEK` (der alte 60-Sekunden-Deckel, den keine
    // Bahn ausser Climbing je erreichte). Wer dann noch unterwegs ist, bekommt eine aus seinem
    // Fortschritt HOCHGERECHNETE Zielzeit (`bahnZeitHochrechnen`), damit jeder eine Zeit, einen
    // Platz und damit PPs hat; die Reihenfolge entspricht der alten Ordnung nach Strecke/Hoehe.
    // Die Staffel wird als Team gewertet und bleibt unberuehrt (dort setzt nur der Schlusslaeufer
    // die Zeit aller sechs).
    if(rennFertig.length>=LAEUFER.length||rennT>bahnDeckelSek()){
      if(!BA().staffel)for(const u of LAEUFER)if(u.fertig==null)bahnZeitHochrechnen(u);
      done=true;
    }
  }
  // Sicherheitsdeckel jeder Bahn in Sim-Sekunden (s. Kommentar am Rennende in stepSpurt()).
  const BAHN_DECKEL_SEK=60;
  // TAKESHI-KURS WEIT (30.11.): der Deckel waechst mit dem Streckenfaktor, sobald der Kurs laenger als 2 Grundkurse ist (der Kurs lang, 1,7,
  // und alle anderen Bahnen behalten die 60 s, bit-gleich).
  const bahnDeckelSek=()=>{ const f=tkKursF(); return f>2?BAHN_DECKEL_SEK*f:BAHN_DECKEL_SEK; };
  // HOCHGERECHNETE ZIELZEIT beim Sicherheitsdeckel: dieselbe Projektion wie bahnHochrechnung()
  // (eigene Laufzeit / Fortschritt), bei Climbing auf der Hoechstmarke `u.hoch` (die zaehlt, s.
  // bahnRangliste()). Ein Laeufer ohne jeden Fortschritt wird auf das Zwanzigfache gedeckelt statt
  // durch null geteilt. Kommt in `rennFertig` wie ein echter Zieleinlauf. Bewusst KEIN neues Feld am
  // Laeufer (s. CLAUDE.md, Fingerabdruck): geschaetzt ist eine Zeit genau dann, wenn das Rennen am
  // Deckel endete und der Laeufer bis dahin nicht im Ziel war.
  function bahnZeitHochrechnen(u){
    const p=Math.max(0.05,Math.min(1,BA().climbing?(u.hoch??u.pos):u.pos)||0);
    const eigen=Math.max(0,rennT-(u.startT||0));
    u.fertig=(u.startT||0)+eigen/p;
    rennFertig.push(u);
  }

  // BEWEGUNGS-EINSTIEGSPUNKT FUER DIE BAHN (PR 0.3, Opus-Plan Zehn-Disziplinen 09-10,
  // Abschnitt 3.3). Die Buehne hat mit buehnenBewegung() (s. dort, `:11879`) schon lange
  // einen solchen Dispatcher; die Bahn (Takeshi's Castle/Staffel/Time-Trial/Spurt) lief
  // ohne einen aequivalenten Einstiegspunkt, weshalb M2 dort strukturell bei 12-15 von 25
  // haengt. Der Dispatcher ist absichtlich LEER, bis Ziel-PRs stepParcours()/stepStaffel()/
  // stepZeitfahren()/stepHuerden() liefern — der typeof-Waechterschutz macht ihre
  // Abwesenheit zu einem stillen No-Op statt zu einem ReferenceError, genau wie bei
  // buehnenBewegung() oben.
  //
  // DERSELBE VERTRAG WIE BUEHNENBEWEGUNG, WOeRTLICH (Opus-Plan Abschnitt 3.3):
  //
  // Eine bahnBewegung-Implementierung darf ausschliesslich neue, praesentationale
  // viz*-Felder schreiben. Niemals rr(), niemals u.pos, niemals irgendetwas, das in
  // MOTOREN[d].wert() einfliesst.
  //
  // FLAGGEN: `art.takeshi` (BAHN_ART["takeshis-castle"].takeshi, `:18186` vor dieser PR)
  // und `art.staffel` (BAHN_ART.staffel.staffel) standen schon vor dieser PR und dienen
  // bereits als Disziplin-Schranken in stepSpurt() oben. `art.zeitfahren` und `art.spurt`
  // gab es nicht — BAHN_ART["time-trial"] und BAHN_ART.spurt hatten keine eigene boolesche
  // Weiche, nur Werte, die zufaellig nur dort gesetzt sind (`startAbstand`, `feuerZiel`).
  // Beide oben ergaenzt, nach demselben Muster, mit dem PR #883 `schach:true` neben das
  // bereits geteilte `duell:true` gesetzt hat (`:11008`): zwei neue, rein deskriptive
  // Flaggen, sonst unveraendert an Rezept/Rangtreue.
  function bahnBewegung(dt){
    const art=BA();
    if(art.takeshi && typeof stepParcours==="function"){ stepParcours(dt,art); return; }        // Ziel 3
    if(art.staffel && typeof stepStaffel==="function"){ stepStaffel(dt,art); return; }           // Ziel 6
    if(art.zeitfahren && typeof stepZeitfahren==="function"){ stepZeitfahren(dt,art); return; }  // Ziel 8
    if(art.spurt && typeof stepHuerden==="function"){ stepHuerden(dt,art); return; }             // Ziel 9
    // `art.climbing` (BAHN_ART.climbing.climbing, 14.09. ergaenzt): Climbing hatte bisher
    // GAR KEIN eigenes Flag und lief hier durch alle vier Zeilen oben ohne zu treffen — es
    // bekam nicht einmal einen NO-OP-Zweig, sondern schlicht keinen Aufruf. Fuenfte und
    // letzte Bahn-Schranke, nach demselben Muster wie `art.zeitfahren`/`art.spurt` oben
    // (PR 0.3 fuer die ersten vier). Rein deskriptiv, s. stepClimbing()-Kommentar unten fuer
    // den gemessenen Befund (Bahn-Animation, 14.09.).
    if(art.climbing && typeof stepClimbing==="function"){ stepClimbing(dt,art); return; }
  }

