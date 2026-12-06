  // ===================================================================================
  // EIN SPIEL, EIN PROTOKOLL — FUER JEDE DISZIPLIN.
  // (Plan: docs/design/battle-arena-multi-disziplin-plan.md, Abschnitt 1.2 Punkt 2.)
  //
  // spieleBasketball(saat) gab es schon: einmal aufbauen, still zu Ende rechnen, das
  // Ereignisprotokoll zurueckgeben. Gebraucht wird dasselbe fuer die anderen 19 — und
  // zwar OHNE je Disziplin eine eigene Kopie dieser Schleife. Der gemeinsame Vertrag
  // dafuer existiert seit Langem: MOTOREN[dId] mit sichern/zurueck/vorher/bau/lauf/
  // namen/wert. Diese Funktion ist nichts weiter als dieser Vertrag, einmal abgespielt —
  // exakt das Sichern/Zurueck-Muster von namenVon()/spieleFeldspiel() daneben.
  //
  // WAS "PROTOKOLL" JE CHASSIS HEISST — und wo ehrlicherweise keins existiert:
  //   Feldspiel  fsZuege        — die Ereignisliste (Wurf, Rebound, Steal, ...).
  //   Bahn       rennFertig     — der Zieleinlauf in der Reihenfolge des Einlaufens.
  //   Buehne     je Teilnehmer seine Durchgaenge (`runden`) und die Summe.
  //   Kampf      null           — das Kampf-Chassis fuehrt keine Ereignisliste (stepSim
  //                              rechnet den Zustand fort, MESS ist reine Diagnose).
  //                              Hier wird KEINE erfunden; wer den Ausgang braucht,
  //                              liest wert().
  //
  // PUNKTE JE SEITE gibt es nur, wo das Chassis wirklich mitzaehlt: fsPunkte im
  // Feldspiel. Fuer die anderen bleibt das Feld null — eine Team-Zahl aus wert() zu
  // aggregieren waere eine erfundene Wertung, und erfundene Werte gibt es hier nicht
  // (docs/BATTLE_ARENA_UEBERGABE.md).
  //
  // `opt.fokusName` und `opt.zustandBehalten` existieren nur, damit spieleBasketball()
  // ein echter Alias auf diese eine Funktion sein kann statt eine zweite Kopie des
  // Ablaufs: `fokusName` setzt das Doppel-Ziel wie bisher, `zustandBehalten` laesst den
  // Zustand nach dem Lauf stehen (genau das hat spieleBasketball immer getan). Neue
  // Aufrufer brauchen keine davon. (Ein drittes `opt.lauf` gab es bis zum 01.09. — es
  // ersetzte M.lauf() durch die historische Schleife von spieleBasketball mit ihrem
  // veralteten 20000-Tick-Deckel und ist mit diesem weggefallen, s. dort.)
  function spieleDisziplin(dId,saat,opt){
    const M=MOTOREN[dId];
    if(!M)throw new Error("spiele: \""+dId+"\" hat keinen angemeldeten Motor (bekannt: "
      +Object.keys(MOTOREN).join(", ")+")");
    const o=opt||{};
    const gesichert=M.sichern();
    if(M.vorher)M.vorher();
    M.bau(saat||1337);
    // Fokus-Doppeln, nur im Basketball-Live-Chassis vorhanden (fsLive), s. der Kommentar
    // bei spieleBasketball unten. Seit dem 06.09.-Anschluss (berechneFokusAuto,
    // effektiverFokus) steht `fsLive.fokusZielAuto` schon nach `M.bau()` — ein Spiel ohne
    // `opt.fokusName`/`opt.fokusAus` laeuft deshalb NICHT mehr garantiert ohne Doppel:
    // die automatische Vorgabe (staerkster Feldspieler des Gegners, Mindestabstand 15
    // Eignungspunkte) greift wie in jedem echten Ligaspiel. `fokusName` erzwingt wie
    // bisher ein manuelles Ziel (setzt zugleich fokusManuell, sonst wuerde die naechste
    // Viertelpause die Vorgabe zurueckholen); `fokusAus` erzwingt das Gegenteil — ein
    // garantiertes Nie-Doppeln fuer Vorher/Nachher-Vergleiche, die genau diesen Kontrast
    // brauchen (s. window.__arena.spieleBasketballOhneFokus unten).
    if(o.fokusName&&fsLive){
      const z=FSTEAM[1].find(u=>u.n===o.fokusName);
      if(z){ fsLive.fokusZiel=z.id; fsLive.fokusManuell=true; }
    } else if(o.fokusAus&&fsLive){
      fsLive.fokusZiel=null; fsLive.fokusManuell=true;
    }
    M.lauf();
    const wert=M.wert(), namen=M.namen();
    const protokoll=istFeldspiel(dId)?fsZuege
      :istBahn(dId)?rennFertig
      :istBuehne(dId)?TEILNEHMER.map(u=>BUEHNE_ART[dId]&&BUEHNE_ART[dId].heben
        // Gewichtheben braucht mehr im Protokoll, weil die Abnahme mehr fragt: die
        // Eignung (fuer die Rangtreue), die Rolle (fuer die Archetypen), den Zweikampf
        // und die Nullwertung (fuer den Korridor). Die anderen sechs Buehnen behalten
        // ihre vier Felder unveraendert — nachgeprueft, das Protokoll ist bei den Saaten
        // 1337, 4242 und 99991 zeichengleich.
        ?({n:u.n,seite:u.side,summe:u.summe,runden:u.runden,eig:u.eig,rolle:u.rolle,
           zweikampf:u.zweikampf,nullwertung:u.nullwertung,duellGewonnen:u.duellGewonnen,
           anzeigeKg:u.anzeigeKg,groesse:u.groesse,duellNr:u.duellNr,
           LAST:u.LAST,TECHNIK:u.TECHNIK,NERVEN:u.NERVEN,ANSAGE:u.ANSAGE,ERHOLUNG:u.ERHOLUNG,
           // Rohattribute fuer die Archetypen-Probe (S4): Kraftpaket/Techniker/
           // Nervenbuendel/Zocker sind ueber ROHE Attribute definiert (power/health,
           // dexterity/speed, will/charisma, charisma/speed), nicht ueber die Subskills
           // oben — die Probe braucht deshalb beide Ebenen.
           power:u.attr?.power??null,health:u.attr?.health??null,
           dexterity:u.attr?.dexterity??null,speed:u.attr?.speed??null,
           will:u.attr?.will??null,charisma:u.attr?.charisma??null})
        :({n:u.n,seite:u.side,summe:u.summe,runden:u.runden}))
      :null;
    const punkte=istFeldspiel(dId)?[fsPunkte[0],fsPunkte[1]]:null;
    if(!o.zustandBehalten)M.zurueck(gesichert);
    return {disziplin:dId, protokoll, wert, punkte, namen};
  }

  // ABNAHME-SONDE FUER ALLE FELDSPIEL-DISZIPLINEN (Hockey-Plan PR 0, s.
  // docs/design/hockey-rollout-plan.md Teil H.8). Bis hierher hiess sie basketballProbe
  // und war auf Basketball verdrahtet — mit der Folge, dass sich fuer Hockey die halbe
  // Abnahme (Rangtreue, Rollenproben) gar nicht fahren liess. Sie bleibt als Alias
  // erhalten; die alten Aufrufer merken nichts.
  //
  // WAS EINE VORAB-DISZIPLIN NICHT LIEFERN KANN. Nur Basketball faehrt heute den
  // Live-Motor (`feldspielDisc==="basketball"` in bauFeldspiel). Alle anderen Feldspiele
  // rechnen ihr Ergebnis in bauFeldspiel vorab durch; dort gibt es kein fsLive, keine
  // Manndeckung, kein `e.tier` und kein `e.deckerAbstandBeiWurf`. Die Sonde gibt fuer
  // solche Disziplinen deshalb `live:false` und `fehlend:[...]` zurueck und laesst die
  // betroffenen Felder auf null — sie darf NICHT still Nullen ausgeben, sonst liest eine
  // Rangtreue-Auswertung "Deckerabstand 0" statt "gibt es hier nicht" (ausdrueckliche
  // Auflage aus dem Plan, PR 0).
  function feldspielProbe(dId,opt){
      const id=dId||"basketball";
      const art=FELDSPIEL_ART[id];
      if(!art)throw new Error("feldspielProbe: \""+id+"\" ist keine Feldspiel-Disziplin. "
        +"Vorhanden: "+Object.keys(FELDSPIEL_ART).join(", "));
      const o=opt||{};
      // MUTATOR ORGANISCH, NACHGEZOGEN FUER feldspielProbe() (Task #47, Messsonden-Fix,
      // 02.10.): disziplinProbe() bekam diesen Umbau am 29.09. (s. dort), feldspielProbe()
      // nie -- jede ueber diese Sonde gefahrene Messserie vererbte seitdem denselben, beim
      // letzten Seitenladen zufaellig geladenen Mutator-Zweier an ALLE n Spiele, statt ihn
      // wie im echten Spiel je Spiel neu zu ziehen (`zieheMutatoren(` kam im gesamten Motor
      // nur in serieVon() und disziplinProbe() vor). Reiner Sondenfehler, kein Rezeptfehler
      // -- dieselbe, bereits etablierte Zieh-Logik, nur additiv uebertragen: `o.mutatoren` =
      // "je-spiel" (Standard, spielnah), "aus" (Referenz V0) oder "fest" (der beim Aufruf
      // geladene Wurf gilt fuer alle Spiele, das bisherige, fehlerhafte Verhalten dieser
      // Sonde). `o.mutatorSaat` trennt wie bei disziplinProbe() einen unabhaengigen
      // Mutator-Saatstrom vom Rest.
      const mutatorModus=o.mutatoren||"je-spiel";
      const mutatorSaat=o.mutatorSaat||0;
      const mutatorenVorher=MUTATOREN;
      // SLOT-ERZWINGEN (QB-Slot-Sonde, football-kickoff-slot-plan-14-10.md Schritt 3):
      // additiver, optionaler Haken — ohne `o.slotErzwingen` unveraendertes Verhalten, s.
      // football-kicker-slot-14-10.md "Was Schritt 3 braucht": die bestehende, kaderfeste
      // Rangtreue-Sonde (miss-alle-disziplinen.mjs/feldspielProbe) setzt NIE eine Aufstellung
      // (`place` bleibt leer, jeder Spieler laeuft ueber den Rundlauf-Ruecfall mit
      // slotGesetzt:false) und ist deshalb fuer JEDEN Slot-Bonus blind, der an
      // u.slotGesetzt haengt (Kicker/Punter genauso wie jetzt der QB-Slot). `slotErzwingen:
      // {wer,slot}` zwingt NACH bauFeldspiel() (das FSTEAM frisch baut) und VOR dem
      // Simulationslauf genau EINEM benannten Spieler `u.slotId=slot,u.slotGesetzt=true` auf
      // — ohne `place[]` anzufassen (das wuerde ueber `inDisc`/`gesetzt.length` die ganze
      // Aufstellung auf nur die explizit platzierten Spieler zusammenziehen, s.
      // docs/design/football-qb-slot-14-10.md). Jeder andere Spieler bleibt exakt im
      // Rundlauf-Ruecfall, wie im unveraenderten Aufruf — die einzige Abweichung von der
      // Blindmessung ist der eine erzwungene Slot.
      const slotErzwingen=o.slotErzwingen||null;
      // SPIELDAUER JE DISZIPLIN. Basketball hat als einzige eine eigene Konstante (vier
      // Viertel a 1:30); die Vorab-Disziplinen brauchen nur so viel Zeit, wie ihre
      // vorberechneten Zuege zum Abspielen kosten — art.zuegeJeSeite*2 Zuege a
      // art.zugDauer. +5 s Zugabe wie bisher, damit der Schlusspfiff sicher faellt.
      const grunddauer=art.live?spieldauerVon(id)
        :Math.ceil(art.zuegeJeSeite*2*art.zugDauer);
      const n=o.n||10, dauer=o.dauer||(grunddauer+5), saat0=o.saat0!=null?o.saat0:1337;
      const schritt=o.schritt||7919;
      // TICK-DECKEL DER SONDE (01.09. geraeumt, zweite Fundstelle derselben Runde wie in
      // spieleBasketball unten): hier stand fest `guard<20000` — 20000 Ticks a 1/60 s,
      // also 333 s Simulationszeit, waehrend `dauer` per Vorgabe SPIELDAUER_BASKETBALL+5
      // = 365 s ist. Der Deckel griff damit VOR der Schranke, die er absichern sollte:
      // nachgemessen (12 Spiele, jeSeite 6, guard/fsT/done instrumentiert) lief JEDES
      // Spiel in den Deckel, `done` war 12 von 12 Mal false, und die Uhr stand bei 306,9
      // bis 330,3 s von 360 s — 30 bis 53 s je Spiel fehlten, mitten im vierten Viertel
      // abgeschnitten. Die Streuung kommt daher, dass angehaltene Uhr (Freiwurf-Stand-
      // phasen, Viertelpausen) Ticks verbraucht, ohne `fsT` zu bewegen. Genau dafuer
      // rechnet der Deckel jetzt eine Reserve ein — dieselbe Groesse und dieselbe
      // Begruendung wie in MOTOREN[fd].lauf() (s. der Opus-Review-Fund dort): aus `dauer`
      // abgeleitet statt als zweite Zahl gepflegt, damit beide nicht auseinanderlaufen,
      // plus 60 s fuer die Standphasen. Er bleibt eine echte Notbremse gegen eine
      // Endlosschleife, liegt aber jetzt OBERHALB der Spieldauer statt darunter.
      const tickDeckel=Math.ceil((dauer+60)*60);
      const altJeSeite=art.jeSeite;
      // Die Sub-Skills kommen aus dem REZEPT der Disziplin, nicht aus einer festen Liste.
      // Vorher standen Basketballs zehn hier ausgeschrieben; Hockey hat sieben, und der
      // Plan schlaegt zwoelf vor. Dieselbe Quelle, aus der auch feldspielSubskills() liest.
      const subskills=Object.keys(art.rezept||{});
      // Nur Basketball faehrt den Live-Motor (bauFeldspiel, die eine Weiche dort).
      const live=!!art.live;
      const M=MOTOREN[id], gesichert=M.sichern();
      if(o.jeSeite)art.jeSeite=o.jeSeite;
      M.vorher();
      const spiele=[];
      try{
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          if(mutatorModus==="je-spiel")MUTATOREN=zieheMutatorenWieSpiel(20260823+mutatorSaat+i*15485863);
          else if(mutatorModus==="aus")MUTATOREN=[];
          feldspielDisc=id; bauFeldspiel(saat0+i*schritt);
          // s. Kommentar bei `slotErzwingen` oben: NACH dem frischen Bau, VOR dem
          // Simulationslauf, nur fuer den einen benannten Spieler, nur wenn gesetzt.
          if(slotErzwingen&&slotErzwingen.wer){
            for(const team of FSTEAM)for(const u of team)
              if(u.n===slotErzwingen.wer){u.slotId=slotErzwingen.slot;u.slotGesetzt=true;}
          }
          const deckTicks=new Map(); // "angreiferId|verteidigerId" -> Ticks
          let ballwechsel=0, letzteSeite=fsLive?fsLive.amBall:null, guard=0;
          while(!done&&fsT<dauer&&guard<tickDeckel){
            stepFeldspiel(1/60); guard++;
            if(!fsLive)continue;
            if(fsLive.amBall!==letzteSeite){ ballwechsel++; letzteSeite=fsLive.amBall; }
            for(const team of FSTEAM)for(const u of team){
              if(!u.deckt||u.side===fsLive.amBall)continue;
              const k=u.deckt.id+"|"+u.id;
              deckTicks.set(k,(deckTicks.get(k)||0)+1);
            }
          }
          // Wurfprotokoll auswerten: offen vs. bedraengt im Abwurfmoment.
          //
          // NACH DISTANZSTUFE GETRENNT, nicht nur offen/eng: ein offener Wurf ist
          // ueberwiegend ein Distanzwurf (GEO_BONUS.fern 0,075), ein bedraengter
          // ueberwiegend einer am Ring (GEO_BONUS.dunk 0,70). Ohne die Trennung misst
          // "offen minus bedraengt" die Wurfdistanz und nicht die Deckung — und liest
          // dann sogar das falsche Vorzeichen (nachgemessen, s. Bericht). Dieselbe
          // Vorsicht, die der bestehende Bedraengnis-Kommentar in entscheideBallaktion
          // als "tier-isoliert" beschreibt.
          //
          // ABSTANDSBAENDER STATT EINER SCHWELLE (Hockey-Plan H.9, Auflage fuer diesen PR).
          // Die binaere Einteilung oben misst die Deckungswirkung systematisch ZU KLEIN,
          // und der Grund steht in der Wurfformel selbst: `bedraengnisGate` staffelt den
          // Malus STUFENLOS ueber
          //     max(0,(BEDRAENGT_RADIUS-deckerAbstand)/BEDRAENGT_RADIUS)*0.46
          // — ein Verteidiger auf 29 px kostet also fast nichts, einer auf Tuchfuehlung
          // fast den vollen Malus. Die Sonde warf beide in denselben Topf "bedraengt".
          // Nachgemessen (miss-basketball-rangtreue.mjs gegen origin/main, n=60, jeSeite 6):
          // binaer las der Vorteil eines offenen Wurfs +2,2 Pp, waehrend der
          // Kalibrier-Kommentar der Wurfformel eine gemessene Spanne von -12,5 Pp ausweist
          // (71,4 % offen gegen 58,9 % stark bedraengt). Kein Mechanikfehler — ein zu
          // grobes Messinstrument.
          // Die binaeren Felder (offenV/offenT/engV/engT) BLEIBEN unveraendert daneben
          // stehen, damit alle bisher erhobenen Zahlen vergleichbar bleiben.
          const BAENDER=[[0,10],[10,20],[20,30],[30,Infinity]];
          const bandVon=(d)=>{ if(d==null)return null;
            for(let b=0;b<BAENDER.length;b++)if(d>=BAENDER[b][0]&&d<BAENDER[b][1])return b;
            return BAENDER.length-1; };
          const fg=new Map();
          const leer=()=>({offenV:0,offenT:0,engV:0,engT:0,
            bandV:[0,0,0,0], bandT:[0,0,0,0]});
          const holeFg=(id)=>{ if(!fg.has(id))fg.set(id,{gesamt:leer(),
            tier:{dunk:leer(),nah:leer(),mit:leer(),fern:leer()}});
            return fg.get(id); };
          // REBOUND-GRUNDVERTEILUNG (Chris, 01.09.): Defensiv- gegen Offensiv-Rebound.
          // Zweite, voellig eigene Achse neben "wer holt ihn" — s. Plan §2.
          // Je SEITE getrennt, plus die Fehlwuerfe je Seite als Nenner: nur so laesst sich
          // die Rebound-QUOTE (OREB%/DREB%) bilden. Die rohe Rebound-ZAHL taugt als
          // Staerkemass nicht — ein starkes Angriffsteam wirft oefter, produziert also
          // mehr gegnerische Defensiv-Rebounds und sieht in der Rohzahl schwaecher aus,
          // als es ist (nachgemessen: Team-Korrelation auf der Rohzahl liest -0,48,
          // obwohl die Spielerebene gleichzeitig +0,79 liest — ein reines Nenner-Artefakt).
          let rebOff=0, rebDef=0;
          const rebOffSeite=[0,0], rebDefSeite=[0,0], fehlSeite=[0,0];
          for(const e of fsZuege){
            if(e.art==="rebound"){
              if(e.offensiv){ rebOff++; rebOffSeite[e.seite]++; }
              else { rebDef++; rebDefSeite[e.seite]++; }
            }
            if((e.art==="fehlwurf"||e.art==="block")&&!e.freiwurf)fehlSeite[e.spieler.side]++;
            // `e.wurf` holt die gehaltenen/geblockten Hockey-Schuesse mit herein (s.
            // loeseHockeySchuss); ohne sie zaehlt die Sonde nur ein Viertel der Schuesse.
            if(e.art!=="treffer"&&e.art!=="fehlwurf"&&!e.wurf)continue;
            if(e.freiwurf)continue;
            const z=holeFg(e.spieler.id);
            const d=e.deckerAbstandBeiWurf;
            const offen=(d==null||d>=BEDRAENGT_RADIUS);
            const band=bandVon(d);
            const ziele=[z.gesamt]; if(e.tier&&z.tier[e.tier])ziele.push(z.tier[e.tier]);
            for(const t of ziele){
              if(offen){ t.offenV++; if(e.art==="treffer")t.offenT++; }
              else { t.engV++; if(e.art==="treffer")t.engT++; }
              // Nur zaehlen, wenn ein Abstand UEBERHAUPT vorlag. Bei einer Vorab-
              // Disziplin ist deckerAbstandBeiWurf nicht gesetzt — dann bleiben die
              // Baender leer statt bei 0 zu stehen (s. Kopfkommentar der Funktion).
              if(band!=null){ t.bandV[band]++; if(e.art==="treffer")t.bandT[band]++; }
            }
          }
          const alle=[...FSTEAM[0],...FSTEAM[1]];
          const spieler=alle.map(u=>{
            let bester=null,bestN=0,summe=0;
            for(const v of FSTEAM[1-u.side]){
              const c=deckTicks.get(u.id+"|"+v.id)||0;
              summe+=c; if(c>bestN){ bestN=c; bester=v; }
            }
            const z=fg.get(u.id)||{gesamt:leer(),
              tier:{dunk:leer(),nah:leer(),mit:leer(),fern:leer()}};
            const zeile={n:u.n, side:u.side, eig:+u.eig.toFixed(2),
              wert:+feldspielWert(u,id).toFixed(2),
              punkte:u.punkte, rebounds:u.rebounds, assists:u.assists, steals:u.steals,
              bloecke:u.bloecke, verluste:u.verluste, fouls:u.fouls,
              // Eishockey-eigene Spalten. Ausserhalb von Hockey bleiben sie 0 — der
              // Torwart-Zaehler existiert an jeder Einheit, wird aber nur dort gefuellt.
              torwart:!!u.torwart, saves:u.saves, gegentore:u.gegentore, checks:u.checks,
              strafminuten:u.strafminuten, xg:+((u.xg||0).toFixed(3)),
              // `xgGegen` (H2, 02.10.): nur am Torwart gefuellt — Summe der
              // torwartunabhaengigen Torwahrscheinlichkeit jedes Schusses, der ihn
              // erreicht hat (s. HK_TORWART_FORMEL-Kommentar an feldspielWert).
              xgGegen:+((u.xgGegen||0).toFixed(3)),
              // PUSTE (s. FELDSPIEL_ART.hockey.puste): Endstand, tiefster Stand und die
              // tatsaechlich gelaufene Strecke in Pixeln — die drei Zahlen, aus denen die
              // Kalibrierung besteht (scripts/miss-hockey-puste.mjs). Ausserhalb einer
              // Disziplin mit Puste-Rezept alle drei 0.
              puste:+((u.puste||0).toFixed(1)), pusteMax:u.pusteMax||0,
              pusteMin:+((u.pusteMin||0).toFixed(1)), weg:Math.round(u.weg||0),
              // NUR BASKETBALL (K3-Analog zu xg oben): aufsummierte Feldkorb-Trefferwahr-
              // scheinlichkeit, s. wirf()/feldspielWert. Ausserhalb von Basketball immer 0.
              xp:+((u.xp||0).toFixed(3)),
              // NUR BASKETBALL (B1 -- Gravity-Assist Stufe 1), s. wirf()/loeseFlugAuf.
              gravityAssist:u.gravityAssist||0,
              // Football-eigene Spalten (Rezept-Feinkalibrierung), dasselbe Muster: an
              // jeder Einheit vorhanden, ausserhalb von Football immer 0.
              passYards:u.passYards, laufYards:u.laufYards, fangYards:u.fangYards,
              // F1: nur Football gefuellt, s. footballDownWeiter/vollziehFootballErgebnis.
              epa:+((u.epa||0).toFixed(3)),
              fga:u.feldwuerfe, fgm:u.feldwuerfeTreffer,
              fgOffenV:z.gesamt.offenV, fgOffenT:z.gesamt.offenT,
              fgEngV:z.gesamt.engV, fgEngT:z.gesamt.engT, fgTier:z.tier,
              // Neu (H.9): dieselben Wuerfe nach TATSAECHLICHEM Deckerabstand gebuendelt.
              fgBandV:z.gesamt.bandV, fgBandT:z.gesamt.bandT,
              // Manndeckung gibt es nur im Live-Motor. Bei einer Vorab-Disziplin bleiben
              // diese drei ausdruecklich null — nicht 0, s. Kopfkommentar.
              decker:bester?bester.n:null, deckerAbwehr:bester?(bester.ABWEHR!=null?bester.ABWEHR:null):null,
              deckerAnteil:summe?+(bestN/summe).toFixed(2):null};
            // Sub-Skills aus dem Rezept der Disziplin statt aus einer festen Liste
            // (Basketball zehn, Hockey heute sieben, nach dem Plan zwoelf).
            for(const k of subskills)zeile[k]=u[k];
            return zeile;
          });
          spiele.push({saat:saat0+i*schritt, seiten:[fsPunkte[0],fsPunkte[1]], ballwechsel,
            rebOff, rebDef, rebOffSeite, rebDefSeite, fehlSeite, spieler,
            // NUR FOOTBALL, s. fsFbLog-Kopfkommentar — ausserhalb von Football null, nicht
            // mit Nullen aufgefuellt (dieselbe Ehrlichkeitsregel wie `fehlend` oben).
            football:fsFbLog?{...fsFbLog}:null});
        }
      } finally {
        MUTATOREN=mutatorenVorher;
        art.jeSeite=altJeSeite; M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      // WAS DIESER LAUF NICHT LIEFERN KONNTE — ausdruecklich benannt statt still mit
      // Nullen aufgefuellt (Plan-Auflage fuer PR 0). Wer die Sonde fuer eine Vorab-
      // Disziplin faehrt, muss am Ergebnis SEHEN, dass die halbe Abnahme dort gar nicht
      // laeuft, statt eine Rangtreue auf Nullspalten zu rechnen.
      const fehlend=live?[]:[
        "deckerAbstandBeiWurf (keine Manndeckung im Vorab-Pfad) -> fgOffen*/fgEng*/fgBand* bleiben leer",
        "tier (keine Wurfdistanzstufen im Vorab-Pfad) -> fgTier bleibt leer",
        "decker/deckerAbwehr/deckerAnteil (kein fsLive) -> null",
        "ballwechsel (kein fsLive.amBall) -> 0"];
      return {disziplin:id, live, fehlend, subskills,
        jeSeite:o.jeSeite||altJeSeite, spiele};
  }

  // ARENA-FORMATIONSSONDE — rein diagnostisch, im selben sichern/bau/zurueck-Rahmen wie
  // namenVon und feldspielSubskills weiter unten. Sie greift NICHT in die Simulation ein:
  // sie faehrt einen echten Kampf im stepSimStumm-Takt und liest zwischendurch Positionen.
  //
  // WARUM SIE GEBRAUCHT WIRD: Chris' Meldung vom 13.09. („so richtig ne formation front und
  // backrow gibt es nciht") ist eine Aussage ueber GEOMETRIE. rho kann sie prinzipiell nicht
  // beantworten — Rangtreue sagt, ob die Mechanik das Richtige belohnt, und nichts darueber,
  // wo jemand steht. Eine Aenderung an der Formation, die man nur an rho misst, misst am
  // Vorwurf vorbei. Also wird der Vorwurf selbst zu einer Zahl gemacht:
  //
  //   reihenAbstand   Abstand der hintersten zur vordersten BESETZTEN Reihe, in
  //                   Blickrichtung der Seite. homeFor() setzt ihn beim Start auf 160 px
  //                   je Reihe; faellt er im Kampf gegen 0, war die Aufstellung ein
  //                   Startbild und sonst nichts.
  //   verkehrt        Anteil der Abtastungen, in denen die hintere Reihe VOR der vorderen
  //                   steht — die Formation ist dann nicht flach, sondern umgedreht.
  //   durchAnteil     Anteil der Einheit-Abtastungen mit aktivem Durchbruch. Der Durchbruch
  //                   hebt die Formationsleine auf; ist er der Normalfall statt der
  //                   Ausnahme, gibt es per Konstruktion keine Formation.
  //
  // Heiler zaehlen nicht mit, aus demselben Grund, aus dem teamFront()/reihenAnker() sie
  // ausschliessen: sie stehen nach eigener Regel hinter der Gruppe und wuerden eine Reihe
  // vortaeuschen, die es taktisch nicht gibt.
  function arenaFormationsProbe(dId,saat){
    const M=MOTOREN[dId]; if(!M||!istArena(dId))return null;
    const g=M.sichern();
    try{
      if(M.vorher)M.vorher();
      M.bau(saat);
      const abstaende=[];
      let einheitProben=0, durchProben=0, zwangProben=0, verkehrt=0, sim=0, seitAbtast=0;
      while(!done&&sim<120){
        stepSimStumm(1/60); sim+=1/60; seitAbtast+=1/60;
        if(seitAbtast<0.5)continue;
        seitAbtast=0;
        for(const seite of[0,1]){
          const leben=live(seite).filter(u=>!u.heiler);
          if(!leben.length)continue;
          for(const u of leben){einheitProben++; if(u.durch)durchProben++; if(u.zwang)zwangProben++;}
          const reihen=[...new Set(leben.map(u=>u.row||0))].sort((a,b)=>a-b);
          if(reihen.length<2)continue;
          const mittelX=(r)=>{const xs=leben.filter(u=>(u.row||0)===r).map(u=>u.x);
            return xs.reduce((a,b)=>a+b,0)/xs.length;};
          // "Tiefe" = wie weit hinter der Mittellinie, aus Sicht DIESER Seite. Damit ist
          // die Zahl fuer beide Seiten dieselbe Groesse und nicht spiegelverkehrt.
          const tiefe=(x)=>seite===0?(MID-x):(x-MID);
          const d=tiefe(mittelX(reihen[reihen.length-1]))-tiefe(mittelX(reihen[0]));
          abstaende.push(d); if(d<0)verkehrt++;
        }
      }
      const sortiert=[...abstaende].sort((a,b)=>a-b);
      const med=sortiert.length?sortiert[Math.floor(sortiert.length/2)]:0;
      const mit=sortiert.length?sortiert.reduce((a,b)=>a+b,0)/sortiert.length:0;
      return {disziplin:dId, saat, dauer:+sim.toFixed(2), proben:abstaende.length,
        reihenAbstandMittel:+mit.toFixed(1), reihenAbstandMedian:+med.toFixed(1),
        verkehrtAnteil:abstaende.length?+(verkehrt/abstaende.length).toFixed(3):0,
        durchAnteil:einheitProben?+(durchProben/einheitProben).toFixed(3):0,
        zwangAnteil:einheitProben?+(zwangProben/einheitProben).toFixed(3):0};
    } finally { M.zurueck(g); }
  }

