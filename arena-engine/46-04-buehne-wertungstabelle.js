  // WERTUNGSTABELLE — BUEHNEN-DEFAULTS (Plan Abschnitt 3.4/4). Drei Chassis-Varianten,
  // weil sich das Bühnenbild in drei Familien teilt: Duell (Speed-Schach/I-Spy/Tennis/
  // Fechten, `duell:true`), Auftritt (Wettessen/Showcase/Eiskunstlauf/Breaking) und
  // Gewichtheben (`heben:true`, eigener Rundenrechner).
  //
  // SPOILER-REGEL (Plan 1.4), GENAU GESAGT. Jede laufende Spalte liest ausschliesslich
  // `runden[0..aktuell]`/`verlauf[aktuell]`/`bestBisher()`. Die EINE Spalte "Stand" muss
  // dagegen den Ausgang nennen — sie liest deshalb sehr wohl eine Endgroesse
  // (`verlauf[rundenN-1]` bzw. `duellGewonnen`), aber NUR hinter `z.fertig`. Die Trennung
  // haengt damit an dieser Klammer, nicht an der Datenquelle: wer hier eine Spalte
  // ergaenzt, hat `z.u` vollstaendig in der Hand — `vorteil`, `zweikampf`, `duellGewonnen`
  // und `besteReissen/Stossen` liegen alle offen — und muss den Spoiler selbst verhindern.
  // `z.fertig` kommt aus paarFertig() (s. dort) und meint BEIDE Seiten der Paarung; eine
  // Pruefung nur auf den eigenen `aktuell` verraet den Sieger einen Zug zu frueh.
  //
  // LEISTUNG WIE IM KAMPF: der Beitrag (hier: die eigene Punktsumme) gemessen gegen den
  // Anteil, den die Eignung am Feld erwarten laesst — dieselbe Idee wie leistungVon(),
  // nur ueber TEILNEHMER statt U.
  function leistungBuehne(u){
    // Wettessen (46-18): was er anderen verhindert hat, gehoert zu seiner Leistung.
    const eigen=(x)=>x.summe+(buehneDisc==="wettessen"?wettessenDsBonusBisher(x):0);
    const gesamt=TEILNEHMER.reduce((a,x)=>a+eigen(x),0), gesamtEig=TEILNEHMER.reduce((a,x)=>a+(x.eig||1),0);
    if(gesamt<=0||gesamtEig<=0)return null;
    const erwartet=(u.eig||1)/gesamtEig*gesamt;
    return erwartet>0?Math.round(eigen(u)/erwartet*100):null;
  }

  // WANN IST EIN DUELL WIRKLICH ENTSCHIEDEN? Nicht, wenn DIESER Teilnehmer seinen letzten
  // Zug/Versuch gezeigt hat, sondern erst, wenn BEIDE ihn gezeigt haben. Die Warteschlange
  // enthuellt paarweise nacheinander (buehneQueue) — wer zuerst dran ist, waere sonst einen
  // Zug vor dem Gegner "fertig", und weil beide Seiten denselben Ausgang haben, stuende der
  // Sieger in der Tabelle, BEVOR der entscheidende letzte Zug/Versuch gelaufen ist.
  // Nachgemessen (Opus-Review 06.09., vor dieser Klammer): Gewichtheben zeigte "Niederlage"
  // bei 6 von 6 gezeigten Versuchen des einen, waehrend der andere erst 5 gezeigt hatte —
  // damit war der Gewinner des Duells eine Hebung zu frueh verraten. Speed-Schach dasselbe
  // einen Zug zu frueh. Das ist genau der Spoiler, den Plan 1.4 ausschliesst.
  function duellPartner(u){
    const schluessel=(x)=>x.duellNr!=null?"d"+x.duellNr:(x.brett!=null?"b"+x.brett:null);
    const k=schluessel(u); if(k==null)return null;
    return TEILNEHMER.find(x=>x!==u&&x.side!==u.side&&schluessel(x)===k)||null;
  }
  function paarFertig(u,art){
    if(u.aktuell+1<art.rundenN)return false;
    const g=duellPartner(u);
    return !g||g.aktuell+1>=art.rundenN;
  }

  // DUELL (Speed-Schach, I-Spy, Tennis, Fechten): Brett i ist mein Teilnehmer i gegen
  // Gegner i, wie ein Schach-Mannschaftskampf mit mehreren Brettern. SORTIERUNG NACH
  // BRETT, NICHT NACH PUNKTEN (Chris' Entscheidung, 06.09.): beide Team-Bloecke zeigen
  // so dieselbe Paarung auf einer Zeile nebeneinander.
  function WERTUNG_DUELL(art){
    const w=art.wertungTabelle||{};
    // VOKABULAR JE DUELL-ART (30.09., duellWorte()-Kommentar oben, ":14669"): ersetzt die
    // vorher hartcodierten Schach-Woerter ("Brett"/"Zug"/"Vorteil"), die auch bei Tennis
    // und Fechten in der Tabelle standen, obwohl `art.wertungTabelle` bei Fechten eine
    // FUNKTION ist (kein Objekt mit `.duellWort` o.ae.) und bei Tennis gar nicht gesetzt
    // ist -- `w.duellWort` etc. griffen dort also nie, nur der Default "Brett" kam durch.
    // `duellWorte(art)` liest stattdessen direkt `art.tennis`/`art.fechten`.
    const worte=duellWorte(art);
    const bisher=(u)=>u.runden.slice(0,Math.max(0,u.aktuell+1));
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,brett:u.brett??0,
      r:bisher(u), fertig:paarFertig(u,art)}));
    return {namen:"Teilnehmer", zeilen, sortierung:(a,b)=>a.brett-b.brett,
      spalten:[
        {id:"brett",kopf:w.duellWort||worte.brett, titel:"gegen wen", wert:z=>(w.duellWort||worte.brett).slice(0,1)+(z.brett+1)},
        {id:"zug",  kopf:worte.zug,  titel:worte.zugTitel, wert:z=>z.r.length+"/"+art.rundenN},
        {id:"pkt",  kopf:"Pkt",  top:true, titel:"eigene Punkte bisher", wert:z=>z.u.summe||null},
        {id:"stark",kopf:w.erfolgKopf||"Stark", titel:art.erfolgWort, wert:z=>z.r.filter(r=>r.ereignis===art.erfolgWort).length||null},
        {id:"fail", kopf:w.failKopf||"Fehl", titel:art.failWort, wert:z=>z.r.filter(r=>r.ereignis===art.failWort).length||null},
        {id:"best", kopf:"Best", top:true, titel:"stärkster "+worte.zug+" bisher", wert:z=>z.r.length?Math.max(...z.r.map(r=>r.punkte)):null},
        // FECHTEN ZEIGT HIER DEN TREFFERUNTERSCHIED, NICHT `verlauf` (30.09., F1-Fix
        // 26.09. fortgesetzt): genau die Tabellenzelle, die im Audit als "VORT +109 neben
        // einem verlorenen Gefecht" auffiel — der laufende Vorteil (`u.verlauf`) ist fuer
        // Fechten seit F1 eine interne Rechengroesse, keine Anzeigegroesse (s. Auftrag).
        // Schach liest unveraendert `u.verlauf`, nur das Spaltenwort wechselt.
        //
        // T-F1a -- TENNIS ZEIGT HIER JETZT DEN ECHTEN PUNKTABSTAND, NICHT MEHR `verlauf`
        // (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F1, Paket 2): dasselbe Muster wie
        // Fechtens Trefferumstellung direkt darueber -- "Punkt" hiess hier bisher woertlich
        // der Vorsprung, nur umbenannt (duellWorte()-Kommentar oben). Gezaehlt werden
        // AUSSCHLIESSLICH bereits enthuellte Runden (`z.r`, dieselbe `bisher(u)`-Historie wie
        // jede andere Spalte) -- kein Spoiler. `z.u.side` ist die absolute Seite dieses
        // Teilnehmers (0/1), `r.punktGewinner` traegt denselben Massstab (s. bauBuehne()).
        // "Stand" (Spalte darunter) bleibt bewusst unveraendert vorsprung-basiert -- der
        // Brettsieger aendert sich durch diese Spalte nicht, s. Kommentar dort/PR-Text.
        {id:"vort", kopf:worte.vort, titel:worte.vortTitel,
          wert:z=>{
            if(art.fechten){
              if(!z.r.length)return 0;
              const gegner=TEILNEHMER.find(x=>x.brett===z.u.brett&&x.side!==z.u.side);
              return (z.u.treffer||0)-(gegner?gegner.treffer||0:0);
            }
            if(art.tennis){
              if(!z.r.length)return 0;
              let eigen=0,gegn=0;
              for(const rr of z.r){
                if(rr.punktGewinner==null)continue;
                if(rr.punktGewinner===z.u.side)eigen++; else gegn++;
              }
              return eigen-gegn;
            }
            return z.r.length&&z.u.verlauf?z.u.verlauf[z.r.length-1]:0;
          },
          fmt:v=>(v>0?"+":"")+v, farbe:v=>v>0?"var(--ok)":v<0?"var(--crit)":null},
        {id:"stand",kopf:"Stand", titel:worte.brett+" entschieden (+ Sieg, = Remis, − Niederlage)",
          // AUF ZEIT ENTSCHIEDEN (Speed-Schach Stufe 1, nur mit BUEHNE_FLAGS.speedSchachUhr):
          // `u.zeitSieg` schlaegt den Vorteil, ⌛ macht den Grund lesbar (Konzept 3.2: "die
          // Wertungstabelle bekommt in ‚Stand' ein ⌛ neben + / −"). Ohne Flag nie gesetzt.
          //
          // S-F1 (nur Schach): `u.schachRemis` schlaegt den Vorteil VOR der normalen
          // Vorzeichenpruefung -- ein durch die Mannschaftstaktik erzwungenes Remis zeigt "="
          // auch dann, wenn `verlauf[rundenN-1]` selbst nicht exakt 0 ist (Vorteil/Verlauf
          // bleiben unangetastet, s. stepBuehne()-Kommentar). Reihenfolge wie bisher sonst
          // unveraendert: zuerst Zeit, dann Remis, zuletzt der rohe Vorzeichenfall.
          // EIN MASS (0b): Tennis liest den Platz-Ausgang aus dem sichtbaren Punktestand (duellBrettPunkte), nicht `verlauf`.
          wert:z=>!z.fertig?"…":((art.tennis&&einMassNeu())||(art.schach&&z.u.partien))?(()=>{const p=duellBrettPunkte(art,z.u);
              // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- "+ 2½:½".
              const m=z.u.partien?" "+fmtBrettpunkte(z.u.matchPunkte??0)+":"+fmtBrettpunkte(bnBloecke(art)-(z.u.matchPunkte??0)):"";
              return (p>0.5?"+":p<0.5?"−":"=")+m;})()
            :(z.u.zeitSieg!=null?(z.u.zeitSieg?"+⌛":"−⌛")
            :(art.schach&&z.u.schachRemis)?"="
            :((z.u.verlauf||[])[art.rundenN-1]>0?"+":(z.u.verlauf||[])[art.rundenN-1]<0?"−":"=")),
          farbe:v=>v[0]==="+"?"var(--ok)":v[0]==="−"?"var(--crit)":null},
        {id:"leist",kopf:"Leist", titel:"Beitrag gegen Erwartung", wert:z=>leistungBuehne(z.u), fmt:v=>v+" %",
          farbe:v=>v>=140?"var(--ok)":v<=60?"var(--crit)":null},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:w.fuss||worte.fuss};
  }

  // AUFTRITT (Wettessen, Showcase, Eiskunstlauf, Breaking): kein Duell, jeder Teilnehmer
  // steht fuer sich; sortiert nach Gesamtpunkten wie bisher der Buehnenbalken.
  function WERTUNG_AUFTRITT(art){
    const w=art.wertungTabelle||{};
    const bisher=(u)=>u.runden.slice(0,Math.max(0,u.aktuell+1));
    // GAUNTLET (22.09.): `raus` faerbt die Tabellenzeile (renderWertungTabelle()s
    // ".raus"-Klasse, bisher von keiner WERTUNG_AUFTRITT-Disziplin genutzt) -- reveal-
    // gegated ueber dieselbe `r`-Historie wie die vier Gauntlet-Spalten oben, kein Spoiler.
    const zeilen=()=>TEILNEHMER.map(u=>{
      const r=bisher(u);
      return {n:u.n,side:u.side,raus:!!(art.gauntlet&&r.length&&r[r.length-1].hpNach<=0),eig:u.eig,u,r};
    });
    return {namen:"Teilnehmer", zeilen, sortierung:(a,b)=>b.u.summe-a.u.summe,
      spalten:[
        // GAUNTLET (Breaking, 22.09.): "X/art.rundenN" ergibt hier keinen Sinn mehr -- ein
        // Ueberlebender sammelt ueber mehrere Duelle hinweg beliebig viele eigene Zuege (s.
        // BUEHNE_ART.breaking.gauntlet-Kommentar), art.rundenN ist nur noch der Startwert der
        // Folterbank-Eskalation. Die rohe Anzahl ohne Nenner ist hier ehrlicher.
        {id:"dg",   kopf:"Dg",   titel:"eigene Züge bisher",
          wert:z=>art.gauntlet?String(z.r.length):z.r.length+"/"+art.rundenN},
        {id:"pkt",  kopf:"Pkt",  top:true, titel:"Punkte gesamt", wert:z=>z.u.summe||null},
        // WUERSTCHEN (S2, Coney-Island-Tafel, 23.09., docs/design/wettessen-format-opus-
        // gegencheck-23-09.md Abschnitt 5): dieselbe reine Anzeige-Skala wie im Buehnenbild
        // (wettessenWuerstchen()/wettessenWuerstchenText(), s. dort) -- NUR bei Wettessen.
        // "Pkt" bleibt die Spalte, an der sich die Rangtreue misst; diese Spalte ist reine
        // Zierde wie die I-Spy-Spalten direkt unten.
        // W-F2: Kopf/Titel kommen aus dem Gericht des Tages (wettessenMenuWahl) statt des
        // fest einprogrammierten "Wü"/"Würstchen" -- WERTUNG_AUFTRITT(art) wird je Bild neu
        // aufgerufen, liest also immer den aktuellen Stand.
        ...(art.wettessen?[
          weGbAktiv()?{id:"teller",kopf:"Teller",titel:"leer gegessene Gerichte",wert:z=>z.u.runden.slice(0,z.u.aktuell+1).filter((r,i)=>r.punkte&&(i<z.u.aktuell||done||weGerPhase()>=r.ger.fertig)).length||null}
          :{id:"wuerstchen",kopf:wettessenIsoAktiv()?"Stück":wettessenMenuWahl.einheit,
            titel:wettessenMenuWahl.n+" (Anzeige-Skala aus „Pkt“, s. Fußnote)",
            wert:z=>z.u.summe?wettessenWuerstchenText(wettessenWuerstchen(z.u.summe)):null},
          ...(WE_DS_STAND?[{id:"verh",kopf:"Verh.",top:true,titel:"beim Gegner verhindert (zählt für die Leistung, nicht fürs Team)", wert:z=>wettessenDsBonusBisher(z.u)||null}]:[])
        ]:[]),
        // S-F2 (Bester Act je Kategorie, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
        // dieselbe Tabellenspiegelung der Ticker-Zeile (s. stepShowcase()-Kommentar
        // "showcaseEtikettenVergeben") -- reine Anzeige, steht erst, sobald alle Acts fertig
        // sind (showcaseAlleFertig(), dieselbe Spoiler-Regel wie "funde"/"reak" bei I-Spy
        // unten). `art.showcase` ist der einzige Nutzer dieser Spalte.
        ...(art.showcase?[
          {id:"etikett",kopf:"Etikett", titel:"Bester Act der Kategorie (steht erst, wenn alle Acts fertig sind)",
            wert:z=>{
              if(!showcaseAlleFertig())return null;
              const sieger=showcaseKategoriesieger();
              if(sieger[z.u.vizAct]!==z.u)return null;
              const ACT=SHOWCASE_ACTS.find(a=>a.id===z.u.vizAct);
              return "🏆 "+(ACT?ACT.label:z.u.vizAct);
            }}
        ]:[]),
        // GAUNTLET-SPALTEN: HP/Kampf/Gegner/Status machen die Kette auch in der Tabelle
        // nachvollziehbar, nicht nur im Ticker/Buehnenbild -- dieselbe "Praesentation
        // nachvollziehbar" Vorgabe. `art.gauntlet` ist der einzige aktuelle Nutzer, exakt
        // das art.schatzsuche-Gate-Muster direkt unten. KEIN SPOILER: alle vier lesen
        // ausschliesslich `z.r` (die bereits enthuellte Runden-Historie dieses Teilnehmers,
        // s. `bisher()` oben) statt der rohen `u.bout`/`u.gegnerN`/`u.raus`-Felder, die am
        // Ende des ganzen Baus schon den FERTIGEN Ausgang tragen -- exakt dasselbe Prinzip
        // wie WERTUNG_HEBEN() mit `bestBisher()`/`paarFertig()` direkt unten.
        ...(art.gauntlet?[
          {id:"hp",   kopf:"HP",   titel:"aktueller HP-Stand (0 = ausgeschieden)",
            wert:z=>Math.max(0,gauntletHpJetzt(z.u)), fmt:v=>ttBauteAktiv?String(v):v+"/"+gauntletHpMax(),
            farbe:v=>v<=0?"var(--crit)":null},
          {id:"kampf",kopf:ttBauteAktiv?"Gang":"Kampf", titel:ttBauteAktiv?"laufende Gang-Nummer":"laufende Kampf-Nummer in der Kette",
            wert:z=>z.r.length?z.r[z.r.length-1].bout:null},
          {id:"gauntlet-gegner",kopf:"Gegner", titel:"aktueller/letzter Gegner in der Kette",
            wert:z=>z.r.length?z.r[z.r.length-1].gegnerN:null},
          {id:"status",kopf:"Status", titel:"noch im Ring oder schon ausgeschieden?",
            wert:z=>z.r.length&&z.r[z.r.length-1].hpNach<=0?"raus":(ttBauteAktiv&&ttGezeigt&&!ttAktive().includes(z.u)?"Bank":"im Ring"),
            farbe:v=>v==="raus"?"var(--crit)":"var(--ok)"}
        ]:[]),
        {id:"schnitt",kopf:"Ø", top:true, titel:"Punkte je Durchgang", wert:z=>z.r.length?Math.round(z.r.reduce((a,r)=>a+r.punkte,0)/z.r.length):null},
        {id:"best", kopf:"Best", top:true, titel:"bester Durchgang", wert:z=>z.r.length?Math.max(...z.r.map(r=>r.punkte)):null},
        {id:"letzt",kopf:"Letzt", titel:"letzter Durchgang", wert:z=>z.r.length?z.r[z.r.length-1].punkte:null},
        {id:"fail", kopf:w.failKopf||"Fehl", titel:art.failWort, wert:z=>z.r.filter(r=>r.ereignis===art.failWort).length||null},
        {id:"serie",kopf:"Serie", titel:"Durchgänge ohne "+(w.failKopf||"Fehler")+" in Folge",
          wert:z=>{let s=0; for(let i=z.r.length-1;i>=0;i--){ if(z.r[i].ereignis===art.failWort)break; s++; } return s||null;}},
        {id:"abfall",kopf:"Abfall", titel:"späte gegen frühe Hälfte — wer hinten raus einbricht, steht im Minus",
          wert:z=>{const n=z.r.length; if(n<4)return null; const halb=Math.floor(n/2);
            const avg=(a)=>a.reduce((s,r)=>s+r.punkte,0)/a.length;
            return Math.round(avg(z.r.slice(halb))-avg(z.r.slice(0,halb)));},
          fmt:v=>(v>0?"+":"")+v, farbe:v=>v<0?"var(--crit)":v>0?"var(--ok)":null},
        // I-SPY-SPALTEN (PR 4, Politur): u.funde/u.reaktionen sind PR-1/2-Anzeigefelder,
        // rein additiv (nie in u.summe/wert() eingeflossen, s. Kommentar bei ihrer
        // Befuellung, ":14629"/":14634" ff.) — hier nur die TABELLEN-DARSTELLUNG dazu, exakt
        // das art.schatzsuche-Gate, mit dem auch der Feed-Zweig in stepBuehne() arbeitet.
        // `art.schatzsuche` ist der einzige aktuelle Nutzer dieser beiden Spalten;
        // Wettessen/Showcase/Eiskunstlauf/Breaking (die anderen vier WERTUNG_AUFTRITT-
        // Disziplinen) fuehren u.funde/u.reaktionen nicht und sehen die Spalten deshalb nie.
        ...(art.schatzsuche?[
          {id:"funde",kopf:"Funde", titel:"geknackte Fundorte nach Stufe: Notiz/Akte/Tresor (1/2/3)",
            wert:z=>{const f=z.u.funde; if(!f)return null;
              const s1=f[1]||0,s2=f[2]||0,s3=f[3]||0; return (s1+s2+s3)?s1+"/"+s2+"/"+s3:null;}},
          {id:"reak", kopf:"Reak", titel:"wie oft er als Läufer zu einem sichtbaren fremden Fund geschickt wurde (R-2)",
            wert:z=>z.u.reaktionen||null}
        ]:[]),
        {id:"leist",kopf:"Leist", titel:"Beitrag gegen Erwartung", wert:z=>leistungBuehne(z.u), fmt:v=>v+" %",
          farbe:v=>v>=140?"var(--ok)":v<=60?"var(--crit)":null},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      // Gerichte-Regel (27.12.): der Fusstext muss das neue Spiel erklaeren, nicht die Minute am Tisch.
      fuss:art.wettessen&&weGbAktiv()?"Je Runde stehen vor jedem drei Gerichte: eines nehmen oder alle stehen lassen. Punkte gibt es nur für den leeren Teller; große, scharfe, eklige und zähe bringen mehr. Wer sich übernimmt, geht leer aus, wer sich übergibt, setzt eine Runde aus. Die Puste sinkt mit jedem harten Bissen.":(w.fuss||"")};
  }

