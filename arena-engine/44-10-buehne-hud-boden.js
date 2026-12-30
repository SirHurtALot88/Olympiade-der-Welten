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
    zuguhr.hidden=false; split.hidden=!!ISPY_GEMEINSAM_SPIEL;   // gemeinsam: die Punktezeile unten zoege den Blick ab
    // ISO-HALLE: die Zug-Anzeige darf den Punktestand (#bbug, oben mittig) nie verdecken -- sie sitzt direkt darunter.
    const bug=document.getElementById("bbug"), halter=zuguhr.offsetParent;
    let uhrOben="";
    if(zuguhr.classList.contains("iso")&&bug&&!bug.hidden&&halter){
      const b=bug.getBoundingClientRect(), h=halter.getBoundingClientRect();
      if(b.height&&h.height&&b.top-h.top<h.height*0.3)uhrOben=Math.round((b.bottom-h.top)*(halter.offsetHeight/h.height)+4)+"px";
    }
    zuguhr.style.top=uhrOben;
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
    // <hash-aus> Eiskunstlauf: Punkte eines Sprungs erst bei der Landung zeigen (46-14); reine Anzeige
    if(typeof eisOffen==="function"&&eisOffen()){ eisMitStand(updateHudBuehne); return; }
    // </hash-aus>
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
      // Q2 (20.12.): nach dem Ende steht die gespielte Zeit (alle Gaenge), nicht die Restzeit 0:00 -- der Endstand-Kopf sagt "GESPIELT".
      const restSek=done?BB().rundenN*60:wettessenRestSek(BB());
      document.getElementById("clock").textContent=
        Math.floor(restSek/60)+":"+String(Math.floor(restSek%60)).padStart(2,"0");
    } else if(BB().heben&&SEIL){
      const rest=Math.ceil(Math.max(0,SEIL.T-SEIL.t)-1e-9);
      document.getElementById("clock").textContent=Math.floor(rest/60)+":"+String(rest%60).padStart(2,"0");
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
      :BB().schatzsuche?(ISPY_GEMEINSAM_SPIEL?"am Rätseln":"an den Fundorten")
      :BB().gauntlet?"ausgeschieden"
      :"aufgetreten";
    document.querySelectorAll(".scoreline .tname em").forEach((e,seite)=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      // Nur schreiben, wenn sich der Text aendert: dieses Element wurde bei JEDEM Bild neu aufgebaut
      // (Style-/Layout-Invalidierung je Bild, Fix-Paket B Schach-Ruckler-Pruefung) -- reine Anzeige.
      // I-Spy gemeinsam: die Zahl der geoeffneten Raetsel steht oben in der Mannschaftskarte.
      const geoeffnet=BB().schatzsuche&&ISPY_GEMEINSAM_SPIEL&&ispyIsoAktiv()?" · "+isiGeoeffnet(BB(),isiSt.liste,seite)+" geöffnet":"";
      const neu=e.dataset.origHtml.replace(/im Kampf/g,auftrittsWort+geoeffnet);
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
    document.getElementById("klsuffix").textContent=(typeof fechtIsoAktiv==="function"&&fechtIsoAktiv()&&!wmAnders(buehneDisc))?(done?"Gefechte gewonnen":"Gefechte vorn"):parHud?ghWertungWort():(buehneDisc==="showcase"&&showcaseDoppelModusLabel())?showcaseDoppelModusLabel():wmAnders(buehneDisc)?buehneEinheitLabel(BB())
      :wmMarke(buehneDisc,BB().gauntlet?"Verbliebene":BB().wettessen?wettessenEinheitName():BB().duell?buehneEinheitBasis(BB()):"Punkte");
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
    const fertig=(BB().schatzsuche&&ISPY_GEMEINSAM_SPIEL)
      // GEMEINSAM (I2): "am Raetseln" = wer im zuletzt gezeigten Zug an einem Raetsel sitzt.
      ?(s)=>TEILNEHMER.filter(u=>{ const r=u.side===s&&u.aktuell>=0&&u.runden&&u.runden[u.aktuell]; return !!r&&r.fundort!=null; }).length
      :parHud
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
      // SHOWCASE DOPPELBUEHNE (S2): jeder Act tritt in genau einer Runde auf; gezaehlt werden die fertigen Auftritte (wie ohne Bloecke).
      : (BB().showcase&&showcaseDoppelAktiv())
      ?(s)=>TEILNEHMER.filter(u=>u.side===s&&u.aktuell+1>=u.runden.length).length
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
    } else if(BB().heben&&SEIL){
      const z=seilStand(); document.getElementById("score").textContent=z[0]+" : "+z[1];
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
      // SHOWCASE DOPPELBUEHNE (S2): der Kopf zeigt die Publikum-Gunst (showcaseSeitenSumme, dieselbe Zahl wie Zwischenstand, Endstand und Buchung), sonst die Summe der Acts.
      const summe=(s)=>BB().showcase?showcaseSeitenSumme(s):TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+u.summe,0);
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
      feed(sieger,(sieger===0?VEREIN[0].name+" gewinnt ":sieger===1?VEREIN[1].name+" gewinnt ":"Unentschieden ")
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

