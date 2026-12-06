  function bauSpurt(saat){
    // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE): VOR dem ersten BA() dieses Rennens (Kurswahl, Stationen, Route lesen es schon).
    bahnTkKurs=bahnDisc==="takeshis-castle"?takeshiKursWaehlen():TK_KURS_KONSTANTE.alt;
    bahnTkArt=bahnTkKurs.faktor!==1?tkLangArt(bahnTkKurs):null;
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat); kontaktLetzteBahn=[]; kontaktLetzteMessung=kontaktLetzteBahn; rennT=0; done=false; LAEUFER=[]; rennFertig=[]; floats.length=0;
    // Ein Verlaufspuffer je Seite (im Duell {0:[],1:[]} wie bisher, im Pod einer je Team).
    fortschrittVerlauf={};
    for(let s=0;s<bahnSeitenN();s++)fortschrittVerlauf[s]=[];
    // BUEHNE/BAHN-DROSSEL NEU AUFSETZEN (s. buehneBahnGrossDrosseln, Kommentar bei bauBuehne()).
    letzterBuehneBahnGrossT=-Infinity;
    // DREI BENANNTE KURSE JE SAAT (Takeshi's Castle, B.4 des Plans, Chris' Entscheidung
    // 05.09.: fest verdrahtet, nicht hinter einem Debug-Flag). Obere Bits des LCG
    // (`(s0>>>8)/16777216`) wie zieheFormkarten seit dessen Fix — die untersten Bits
    // eines LCG mit gerader Modulusbasis haben eine kurze Periode und waeren fuer eine
    // Kursauswahl aus drei Werten genauso ungeeignet wie sie es fuer Formkarten war.
    //
    // ABER: ein EINZELNER LCG-Schritt auf der Saat ist eine affine Abbildung, und die
    // mischt benachbarte ZAHLEN-Saaten nicht. Saat n und n+1 liegen danach nur
    // 1664525/2^32 ~ 0,00039 auseinander; man braucht ~860 aufeinanderfolgende Saaten,
    // um von einem Drittel des Wertebereichs ins naechste zu rutschen. Nachgerechnet
    // ueber 300k fortlaufende Saaten: P(gleicher Kurs wie bei Saat n-1) = 0,9988 statt
    // der erwarteten 0,3333 — dieselbe Fehlerklasse wie der zieheFormkarten-Bug
    // (CLAUDE.md), nur eine Etage hoeher: dort zu kurze Periode der untersten Bits, hier
    // zu geringe Durchmischung eines einzigen Schrittes.
    //
    // Heute faellt es nicht auf, weil der Produktivpfad TEXT-Saaten uebergibt
    // ("${saveId}:${seasonId}:...:${matchdayId}"), die normalisiereSaat schon durch
    // FNV-1a schickt. Es faellt in dem Moment auf, in dem irgendein Aufrufer eine
    // FORTLAUFENDE Zahl als Saat nimmt (Debug, eine Sonde, ein kuenftiger Zaehler): dann
    // zieht jedes Rennen denselben Kurs, und "drei Kurse" ist still wirkungslos.
    //
    // BEHOBEN, ohne die Auswahl von der Saat zu entkoppeln (sie bleibt deterministisch):
    // dieselbe FNV-1a-Mischung wie normalisiereSaat (Offset 2166136261, Prime 16777619),
    // hier ueber die vier Bytes der Zahl-Saat und zweimal angewandt, danach der bekannte
    // LCG-Schritt. Warum zwei Runden UND der LCG-Schritt, gemessen ueber je 300k Saaten:
    //   FNV allein (eine Runde, ohne LCG)  P(gleich) = 0,3656 — Hochbits bleiben roh
    //   FNV einmal + LCG-Schritt           P(gleich) = 0,3224 — schon brauchbar
    //   FNV zweimal + LCG-Schritt          P(gleich) = 0,3333 — Sollwert
    // (Die 0,3656 stand hier bis zum Review 06.09. als "0,928" — eine Zahl, die das
    // Nachweis-Skript nirgends liefert; nachgefahren ergibt die Zeile 0,3656. Der Schluss
    // bleibt: eine FNV-Runde allein liegt merklich ueber dem Sollwert 1/3.)
    // Zwei bis drei LCG-Schritte statt FNV waeren die andere naheliegende Variante, sind
    // aber unzuverlaessig: gemessen 2 Schritte 0,728, 3 Schritte 0,054 (anti-korreliert),
    // 4 Schritte 0,889 — die Gitterstruktur des LCG schwingt weiter, statt zu mischen.
    // Gleichverteilung bleibt in beiden Faellen erhalten (0,3341/0,3331/0,3328 ueber
    // 300k Saaten); Textsaaten waren nie betroffen und bleiben es (0,3220 vorher, 0,3339
    // nachher). Nachrechnen: docs/design/takeshi-kursmischer-nachweis-06-09.mjs.
    bahnFallenTypen=null; bahnKursName=null; bahnKursChaos=null; bahnGedraengeGemeldet=new Set();
    bahnKoennenGemeldet=new Set();
    if(BA().kurse&&BA().kurse.length){
      let s0=(Number(seed)>>>0)||1;
      for(let runde=0;runde<2;runde++){
        let h=2166136261;
        for(let i=0;i<4;i++){ h^=(s0>>>(i*8))&255; h=Math.imul(h,16777619); }
        s0=(h>>>0)||1;
      }
      const rnd=()=>{s0=(Math.imul(s0,1664525)+1013904223)>>>0; return (s0>>>8)/16777216;};
      const kurs=BA().kurse[Math.floor(rnd()*BA().kurse.length)];
      bahnFallenTypen=kurs.typen; bahnKursName=kurs.name; bahnKursChaos=kurs.chaos??null;
    }
    bahnEndeGemeldet=false;
    bahnFuehrenderId=null; bahnFuehrenderSeit=-999; staffelFuehrendeSeite=null;
    // BROADCAST-OPTIK 27.09. (G-1/TT-1/TT-2/ST-2/TK-1): dieselbe Rueckstell-Stelle wie die
    // Fuehrungswechsel-Variablen oben -- jede dieser Anzeigen darf beim naechsten Rennen
    // nicht mehr vom vorigen wissen.
    bahnHotSeatId=null; bahnZzGemeldet=new Set();
    ttAmpelGemeldet=new Set(); ttRegieSeit=-999;
    bahnBauchbindeIdx=0; bahnBauchbindeNaechste=0;
    bahnFalleGemeldet=new Set(); bahnFalleAnzeige=null;
    staffelAktivVorher=[null,null]; staffelWechselAnzeige=null;
    // PRIO-2 BROADCAST-OPTIK (27.09., Abschnitt 4.3/3.3): dieselbe Rueckstell-Stelle wie
    // die Prio-1-Variablen direkt darueber -- keine dieser Anzeigen darf vom vorigen
    // Rennen wissen.
    staffelVerlauf=[]; staffelBeinMarken=[]; staffelAnkerGezeigt=[false,false];
    staffelBeinDuellGemeldet=new Set();
    spurtStationBest=[]; spurtFotofinishGezeigt=false;
    spurtStationStats=(BA().hindernisse||[]).map(()=>({sauber:0,durch:0,sturz:0}));
    cam={zoom:1,cx:0.5}; bahnWahl=null; bahnFokus=null; bahnFokusAuto=true; ttPanelSig="";
    // Route: Kameramitte auf den Start setzen und die Bogenlaengen-Tabelle verwerfen —
    // letzteres, damit ein spaeterer Ausbau (eine Wegpunkt-Liste JE KURS, Plan 4.3 C)
    // beim Kurswechsel nicht auf der alten Kurve zeichnet.
    routeCache=null; waldCache=null; bodenCacheT=bodenCacheT===false?false:null;
    if(BA().route){ const r0=routeXY(0); camR={x:r0.x,y:r0.y}; }
    const d=bahnDisc, art=BA(), n=art.jeSeite;
    // ZEITFAHREN-STRECKE (28.11., s. ZF_STRECKE_KONSTANTE): einmal je Rennen gewaehlt, jede andere Bahn faehrt mit Faktor 1.
    bahnZfStrecke=art.zeitfahren?zeitfahrenStreckeWaehlen():ZF_STRECKE_KONSTANTE.alt;
    // ERSATZAUFSTELLUNG. Fuer Spurt stellt Chris von Hand auf; fuer die anderen Bahnen
    // gibt es noch keine Aufstellung, und ohne Laeufer laesst sich nichts messen. Also:
    // wer nicht gesetzt ist, wird nach EIGNUNG gesetzt — die besten n der Disziplin, jeder
    // auf den Slot, der der Reihe nach frei ist. Das ist keine Taktik, sondern ein
    // Ausgangspunkt; sobald jemand von Hand aufstellt, gilt seine Aufstellung.
    const gesetzt=inDisc(d);
    const slotListe=slotsVon(d);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0)).slice(0,n);
    // ============ STAFFEL: DIE BEINE IN AUFSTELLUNGSREIHENFOLGE (O7-Vorbedingung, 11.10.) =====
    // NACHGEMESSEN, nicht vermutet (Playwright, echte Kaderfamilie, Aufstellung ueber
    // window.__olyArenaKader wie im Produktivpfad): bis hierher bekam `L.bein` den Index in
    // `inDisc(d)` — und inDisc() FILTERT nur den Kader, es sortiert nicht. Im Spiel ist der Kader
    // nach TDM-Eignung sortiert (`buildArenaTeam`, arena-kader-adapter.ts), also lief Bein 1, wer
    // die hoechste TDM-Eignung hatte, egal in welchem Slot er stand: ein als "Anchor" gesetzter
    // Laeufer lief das ERSTE Bein, der "Start Runner" das letzte (gemessen, alle sechs Beine
    // vertauscht bei umgekehrter Slotfolge). Der Slot wirkte nur auf Slot-Aufschlag und Rennplan
    // (planJeSlot: "schluss" fuer den Anchor — auf Bein 1). Die Entwurfspapiere gingen vom
    // Gegenteil aus ("Im Spiel stellt Chris selbst auf, ueber die sechs Staffel-Slots",
    // staffel-offene-fragen-plus-takeshis-castle-05-09.md 1.2), und die kaderfeste Messung misst
    // ohnehin Slot i = Bein i (Ersatzaufstellung, slotFuer reihum).
    //
    // Fuer O7 "Eingespielte Paare" ist das keine Nebensache: ein Paar ist Bein i -> Bein i+1 in der
    // Reihenfolge, die der Manager setzt; ohne diese Zeile tauschten im Rennen andere Laeufer den
    // Stab als die, deren Zaehler steigt. Deshalb: NUR fuer die Staffel, NUR wenn JEDER gesetzte
    // Laeufer einen eindeutigen, bekannten Staffel-Slot hat, werden die Gesetzten nach Slot-Index
    // geordnet (stabil). Jeder andere Fall — andere Bahn, keine Aufstellung (Messung,
    // Ersatzaufstellung), unbekannter oder doppelter Slot — laeuft Zeichen fuer Zeichen wie vorher.
    const staffelNachSlot=(liste)=>{
      if(!art.staffel||liste.length<2)return liste;
      const idx=liste.map(p=>slotListe.findIndex(s=>s.id===(place[p.n]&&place[p.n].slot)));
      if(idx.some(i=>i<0)||new Set(idx).size!==idx.length)return liste;
      return liste.map((p,i)=>({p,i:idx[i]})).sort((a,b)=>a.i-b.i).map(x=>x.p);
    };
    const mine=(gesetzt.length?staffelNachSlot(gesetzt):ersatz).slice(0,n);
    const slotFuer=(p,i)=>(place[p.n]&&place[p.n].d===d)?place[p.n].slot
                          :((slotListe[i%Math.max(1,slotListe.length)]||{}).id||null);
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO WIE DIE HEIMSEITE — sonst rechnet die
    // Bahn immer mit `art.jeSeite` Gegnern, egal wie viele der Gegner-Manager tatsaechlich
    // gesetzt hat. Zeichen fuer Zeichen wie bauFeldspiel/bauBuehne (dort `feldspielDisc`/
    // `buehneDisc`, hier `d`, das oben bereits `bahnDisc` ist). Ohne Aufstellung Zeichen
    // fuer Zeichen das alte `OPP.slice(0,n)`.
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===d);
    // Staffel: dieselbe Slot-Reihenfolge fuer die Gastseite (s. staffelNachSlot oben).
    const gegen=(gastGesetzt.length?staffelNachSlot(gastGesetzt):OPP).slice(0,n);
    // STAFFEL: BEINZAHL JE SEITE = TATSAECHLICH AUFGESTELLTE LAEUFER, NICHT art.jeSeite
    // (Opus-Review PR #1295, 19.10., Chris' Meldung "Staffel zeigt 0,0"). Die Saison wuerfelt die
    // Feldgroesse JEDER Disziplin gleichverteilt 2..6 (`buildSeasonPlayerCountByDiscipline()`),
    // die Aufstellung traegt dann z. B. FUENF Staffel-Slots — `mine`/`gegen` haben fuenf
    // Laeufer, die Beingrenzen standen aber fest auf `idx/6`. Der fuenfte Laeufer endete damit
    // bei `beinBis = 5/6 < 1`, der WECHSEL-Zweig in stepSpurt fand keinen sechsten Nehmer, und
    // die Mannschaft blieb fuer immer auf 5/6 der Strecke stehen: keine Seite kam je ins Ziel,
    // `spieleBahn()` lieferte nach dem Zeitbudget `[0,0]`, gebucht als Remis — nachgemessen an
    // einem echten 20-Spieltage-Battle-Save: ALLE 64 Staffel-Zeilen [0,0]/1:1. Ohne Aufstellung
    // (Ersatzaufstellung, jede kaderfeste Messung) laufen immer `n` = 6 Laeufer, `idx/6` bleibt
    // dort Zeichen fuer Zeichen derselbe Wert — rho/Pp-Messungen sind dadurch unberuehrt.
    // POD (N Teams, s. `bahnPodKader`): jedes Team liest seine Aufstellung genau wie die
    // Heimseite (`place` haelt dann die zusammengefuehrten Aufstellungen aller N Teams, s.
    // spieleBahnPod()), ohne Aufstellung die besten n nach Eignung DIESER Disziplin — die
    // Ersatzaufstellung der Heimseite, fuer alle Teams gleich. Im Duell bleibt es bei
    // [mine, gegen], Zeichen fuer Zeichen wie vorher.
    const seitenListen=bahnPodKader
      ? bahnPodKader.map(kader=>{
          const ges=kader.filter(p=>place[p.n]&&place[p.n].d===d);
          return (ges.length?staffelNachSlot(ges)
            :[...kader].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0))).slice(0,ges.length?n:(bahnPodJeTeam||n));
        })
      : [mine,gegen];
    // FEHLENDE LAEUFER LAUFEN DOPPELT (Chris 02.11., Option (a) aus bahn-pod-vier-teams-01-11.md
    // 6.7). Bis hierher bekam jede Seite so viele Beine, wie sie Laeufer gemeldet hatte — ein Team
    // mit zwei Laeufern lief zwei lange Beine mit EINEM Wechsel gegen sechs kurze mit fuenf und
    // gewann damit ueberdurchschnittlich oft (Liga-Abnahme 02.11.: 3 von 4 betroffenen Rennen).
    // Jetzt laufen ALLE Seiten dieselbe Beinzahl: die groesste gemeldete Laeuferzahl, im Pod
    // mindestens die Kopfzahl des Spielplan-Slots (`bahnPodJeTeam`). Eine unterbesetzte Seite
    // verteilt die fehlenden Beine reihum auf ihre Laeufer (Bein j -> Laeufer j % m), und wer ein
    // zweites Mal laeuft, laeuft MIT SEINER ERSCHOEPFUNG: Puste (`reserve`/`leer`) wird zwischen den
    // Beinen nicht aufgefuellt, und die Ermuedung (`mued` in tempoVon) zaehlt die schon gelaufenen
    // Beine mit (`beineFertig`). Chris dazu: "nicht, dass dann einfach der beste Spieler nochmal
    // laufen darf und dann das Ergebnis besser ist, als wenn irgendein anderer das gemacht haette".
    // Bei voller Besetzung (alle Seiten gleich viele Laeufer) bleibt `staffelBeine` Zeichen fuer
    // Zeichen derselbe Wert wie vorher, und kein Laeufer bekommt `beineListe` — das abgenommene
    // Duell (0,937) und alle Fingerabdruecke bleiben unberuehrt.
    const staffelBeinZiel=art.staffel
      ? Math.max(1,...seitenListen.map(l=>l.length),
          bahnPodKader&&Number.isInteger(bahnPodJeTeam)?Math.min(n,bahnPodJeTeam):0)
      : 0;
    const staffelBeine=seitenListen.map(l=>art.staffel?staffelBeinZiel:Math.max(1,l.length));
    const seitenN=seitenListen.length;
    let id=0;
    const setz=(p,seite,bahn,istGegner,idx)=>{
      // BEIDE SEITEN GLEICH BAUEN. Hier stand derselbe Fehler, der im TDM die 0:6 in
      // 24 von 24 Kaempfen verursacht hat: unsere Laeufer bekamen Slot, Form und Stufe,
      // der Gegner nur seinen Disziplinwert. Im Kampf ist das laengst behoben, auf der
      // Bahn stand es noch — der Gegner lief ohne Slot-Aufschlag und ohne Stufe, und im
      // Bild bekamen alle sechs denselben Rennplan, weil die Zuordnung an einem Slot
      // haengt, den sie gar nicht hatten.
      const sl=slotFuer(p,idx);
      const engP=sl?slotAufschlag(p,sl,d):0;
      const breitP=breitPunkteVon(p,d);
      let attr=mitAufschlag(gehoben(p),engP,betroffeneAttribute(sl,d,true),d);
      attr=mitAufschlag(attr,breitP,betroffeneAttribute(sl,d,false),d);
      const w=spurtWerte(p,attr);
      // STAFFEL: MENGE AUS DER EIGNUNG, FORM AUS DEM REZEPT (wie aufEignung in der Arena).
      // Uebertragen aus docs/design/staffel-modellierung-recherche-05-09.md, Teil 3.1 (K1):
      // gemessen an Kopien kaderfest 0,681 -> 0,858 (rho je Spiel), NUR fuer die Staffel
      // gegated (art.staffel) — Spurt/Zeitfahren behalten ihre alte Kopplung "Rezept gibt
      // Form UND Menge, Eignung nur Anzeige" unveraendert, das ist eine offene Frage an
      // Chris (Bericht Teil 6, Frage 1), nicht Teil dieser Aenderung.
      if(art.staffel){
        const eigW=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d);
        // PP-KALIBRIERUNG (Task #40, 02.10.): `m` war 0,73*ANTRITT+0,27*ENDTEMPO, also nur
        // Speed/Spirit/Stamina/Will (ANTRITT/ENDTEMPO lesen kein Awareness/Dexterity/
        // Charisma/Determination/Health). Gemessen (messe-arena-einfluss.mjs staffel 48, zwei
        // Saatstroeme) stand die Abweichung zur Matrix bei 61,9 Pp: Speed (Matrix 24) kam
        // nur auf 8,9 %, Spirit (Matrix 16) auf 3,5 % — beide sitzen SOWOHL im Zaehler
        // (eigW, ueber die Matrix) ALS AUCH im Nenner (m, ueber ANTRITT/ENDTEMPO) und damit
        // kuerzt sich ihr Einfluss auf f=eigW/m grossteils weg. Awareness/Dexterity/
        // Charisma/Determination/Health sitzen NUR im Zaehler (ueber TECHNIK/WENDIGKEIT/
        // STEHEN/ROBUST) und wurden dadurch ungedaempft durchgereicht: Awareness mass
        // 21,2 % gegen Matrix 12, Dexterity 15,8 % gegen 8, Determination 10,4 % gegen 4.
        //
        // FIX: `m` jetzt wie bei Takeshi/Climbing (`art.mengeAusEignung` unten) das
        // GLEICHGEWICHTETE Mittel ALLER sieben Sub-Skills statt nur der zwei Tempo-Werte —
        // dann sitzt jedes Attribut, das in irgendeinem Sub-Skill vorkommt, auch im Nenner.
        // Gemessen (messe-arena-einfluss.mjs staffel 48, zwei Saatstroeme, s. PR-
        // Beschreibung): 37,7/41,1 Pp (vorher 61,9/61,9) bei rho/Spiel weiterhin > 0,80
        // (0,893/0,895 kaderfest gegen Basis 0,898/0,888) — eine deutliche Verbesserung,
        // aber NICHT das Ziel <=25.
        //
        // WEITERE VERSUCHE (dokumentiert, nicht gewaehlt, s. PR-Beschreibung fuer die
        // vollstaendigen Messwerte): (a) ein per kleinsten-Quadraten GEWICHTETES statt
        // gleichgewichtetes Mittel der sieben Sub-Skills — verschlechterte auf 47-50 Pp,
        // weil `m`s eigene Attribut-Zusammensetzung kein guter Stellvertreter fuer den
        // tatsaechlich simulierten Einfluss ist; (b) Speed aus WENDIGKEIT/WUCHT entfernen
        // (Entflechtung von ANTRITT/ENDTEMPO) — verschlechterte auf 49-50 Pp, weil es Speeds
        // Praesenz im Nenner SENKT statt hebt und die Daempfung damit schwaecht statt
        // staerkt; (c) Rezept-Anteile direkt umschichten (Speed/Stamina runter, Awareness/
        // Dexterity/Charisma/Health rauf, innerhalb derselben Sub-Skills) — 42 Pp, ebenfalls
        // schlechter, UND gegenlaeufig zur Richtung der Verschiebung (Dexterity/Charisma
        // sanken trotz hoeherem Rezeptanteil). Der gemeinsame Befund: TECHNIK/WENDIGKEIT
        // wirken ueber den Schnitt ZWEIER Laeufer und nur an ihren eigenen ein bis zwei von
        // fuenf Wechseln/Kurven — eine strukturelle Verduennung, die keine Rezept- oder
        // Nenner-Umschichtung innerhalb der bestehenden Kanaele auflösen kann; eine echte
        // Schliessung auf <=25 braucht entweder eine groessere Mechanik-Aenderung (ausserhalb
        // dieser Klasse-A-Runde) oder eine eigene Messung der WECHSEL_*/KURVE_*-Konstanten
        // (als "PLATZHALTER" markiert, s. oben), die diese Runde nicht mehr geschafft hat.
        //
        // Eigenes `if`, nicht `art.mengeAusEignung` selbst (das bleibt allein Takeshi/
        // Climbing vorbehalten) — Spurt/Zeitfahren/Climbing/Takeshi bleiben dadurch
        // unberuehrt, bit-identisch bestaetigt (`miss-alle-disziplinen.mjs 24 spurt
        // time-trial takeshis-castle climbing` vor/nach, s. PR-Beschreibung).
        const ks=Object.keys(w); const m=ks.reduce((s,k)=>s+w[k],0)/ks.length;
        const f=m>0?eigW/m:1;
        for(const k in w)w[k]=Math.round(Math.max(1,Math.min(100,w[k]*f)));
      }
      // TAKESHI: MENGE AUS DER EIGNUNG, MIT DEM MITTEL DER SIEBEN — eigenes Gate
      // `mengeAusEignung`, NICHT `art.staffel` (das bleibt allein der Staffel und ihrer
      // Tempoformel vorbehalten, damit diese Aenderung Staffel/Spurt/Zeitfahren/Klettern
      // bit-identisch laesst). Anders als bei der Staffel ist bei Takeshi die Falle so
      // entscheidend wie das Tempo (T1b mit dem Tempo-Mix verzerrte die anderen fuenf
      // Sub-Skills, rho 0,608 statt 0,689) — deshalb hier das Mittel aller sieben
      // Sub-Skills statt des Tempo-Mixes. Uebertragen aus
      // docs/design/staffel-offene-fragen-plus-takeshis-castle-05-09.md, Teil 3.3, Schritt 2
      // (T1a), zusammen mit den nachgezogenen Budgets (T1f) im BAHN_ART-Block.
      if(art.mengeAusEignung){
        const eigW=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d);
        const ks=Object.keys(w); const m=ks.reduce((s,k)=>s+w[k],0)/ks.length;   // Mittel der sieben, nicht der Tempo-Mix
        const f=m>0?eigW/m:1;
        for(const k in w)w[k]=Math.round(Math.max(1,Math.min(100,w[k]*f)));
      }
      const P=BA().plaene, JS=BA().planJeSlot;
      const planId=(sl&&JS[sl])||Object.keys(P)[1]||Object.keys(P)[0];
      const L={id:id++,n:p.n,seite,bahn,...w,
        groesse:p.groesse??null,
        // ZWEI KOPPLUNGEN, BEIDE VERTRETBAR — aber sie sind verschieden, und das sollte
        // niemand fuer ein Versehen halten. In der Arena setzt aufEignung() die MENGE der
        // Kampfwerte auf die Eignung; die Rezepte geben nur die Form. Auf der Bahn geben
        // die Rezepte Form UND Menge, und die Eignung steht hier nur zur Anzeige.
        //
        // Das ist kein Fehler: die Eignung ist selbst eine gewichtete Summe derselben
        // Attribute. Wer sie auf der Bahn zusaetzlich anlegte, zaehlte sie doppelt.
        // Die Folge ist trotzdem eine Frage an Chris: auf der Bahn entscheidet damit
        // NICHT der Disziplinrang, sondern nur die Attribute, aus denen er entsteht. Zwei
        // Laeufer mit gleichen Attributen laufen gleich schnell, auch wenn der eine im
        // Spurt auf Rang 6 und der andere auf Rang 20 steht.
        // DIESELBE LUECKE WIE IM FELDSPIEL UND AUF DER BUEHNE, hier nie geschlossen —
        // und auf der Bahn hat sie am meisten angerichtet. `p.d` haelt genau ZWEI
        // Disziplinwerte vorberechnet: "tdm" und "spurt". Fuer die anderen drei Bahnen
        // (Staffel, Zeitfahren, Klettern) und fuer Takeshi fiel der Basiswert damit auf
        // 0 zurueck, und `eig` bestand nur noch aus Slot- und Formzuschlaegen.
        //
        // NACHGEMESSEN, nicht vermutet: in der Staffel lagen die Eignungswerte zwischen
        // -8,4 und +11,8 statt zwischen 40 und 70. Die Rangtreue mass damit den
        // Formkarten-Zufall gegen die Rennzeit und las rho -0,038 — statistisch null.
        // Und es erklaert, warum ausgerechnet Spurt als einzige Bahn bestand: es ist die
        // einzige, deren Disziplinwert vorberechnet vorliegt.
        //
        // gewichtet(p.a, BASIS_JE_DISC[...]) ist dieselbe Formel, mit der p.d.tdm
        // ueberhaupt erst entstanden ist — hier live nachgerechnet statt vorgebacken,
        // Zeichen fuer Zeichen wie in bauFeldspiel und bauBuehne. Das VERHALTEN der
        // Rennen aendert sich dadurch nicht: die Laufwerte kommen aus dem Rezept (R2),
        // nicht aus `eig`.
        // MUTATOR ORGANISCH (29.09.): `eig` traegt den Tagesbonus mit (wie eigHebung), die
        // Rangtreue-Sonde misst aber gegen `eigOhneMutator` — der Mutator soll absichtlich
        // von der Eignung abweichen, und genau diese Abweichung soll die Abnahme sehen.
        eig:(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d),
        eigOhneMutator:(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d),
        mutatorTreffer:mutatorTreffer(p),
        // BALANCE/HOECHSTMARKE (Climbing-Neubau PR 2): harmlose Init-Felder fuer JEDE Bahn
        // — nur Climbing liest/schreibt sie in stepSpurt weiter (`BA().balanceSteigungGrad`/
        // `BA().climbing`), jede andere Bahn traegt sie nur ungenutzt mit.
        pos:0, hoch:0, balance:1, umgesetzt:0, abgerutscht:0, rastCount:0,
        v:0, stolper:0, huerde:0, kraft:0, tackleCd:0, ziel:null,
        plan:planId, ...P[planId],
        // Bahn als Kommazahl: der Wechsel laeuft ueber mehrere Zehntel, statt zu springen.
        bahnZ:bahn, wechselCd:0, wechsel:0,
        reserve:0, reserveMax:0, leer:false, imSchatten:false, schattenS:0, spitzeS:0,
        pers:persOf[p.n]||"duellant", getackelt:0, tackles:0, gestolpert:0, fertig:null,
        // Chaos/Outsmart (Takeshi's Castle): ausgewichene Rempler, Gedraenge-Stopps und
        // die dabei verlorene Zeit. Auf jeder anderen Bahn bleiben sie 0.
        ausgewichen:0, gedraengt:0, gedraengeZeit:0,
        // STAFFEL, WAS EINEN EINZELNEN MESSBAR MACHT. `etappenZeit` ist die Zeit fuer den
        // EIGENEN Abschnitt, `wechselKonto` die Bilanz aus allen Uebergaben, an denen er
        // beteiligt war (abgebend wie annehmend). Ausserhalb der Staffel bleiben beide
        // null und werden nie gelesen.
        etappenZeit:null, wechselKonto:0, wechselN:0, wechselVerlust:0};
      L.reserveMax=KRAFT_VON(L); L.reserve=L.reserveMax;
      kontaktSpielerMap.set(L,p); kontaktLetzteBahn.push(L);   // Kontakt-Schicht (Schritt 0): p fuer kontaktProfilEinheit(), ohne Feld am Laeufer
      L.nervenMax=L.STEHEN*2.2; L.nerven=L.nervenMax;
      // STAFFEL: jeder bekommt seinen Abschnitt und wartet dort. Nur der Startlaeufer ist
      // von Anfang an unterwegs; die uebrigen stehen sichtbar in ihrer Wechselzone, was
      // genau das ist, was man bei einer Staffel sieht.
      if(art.staffel){
        const nb=staffelBeine[seite];   // s. `staffelBeine` oben — die echte Beinzahl DIESER Seite
        L.bein=idx; L.beinVon=idx/nb; L.beinBis=(idx+1)/nb;
        L.pos=L.beinVon; L.aktiv=(idx===0); L.bahn=seite; L.bahnZ=seite; L.startT=0;
        L.beineGesamt=nb;
        // UNTERBESETZT (s. `staffelBeinZiel` oben): Laeufer idx laeuft die Beine idx, idx+m,
        // idx+2m, ... Nur dann bekommt er die Liste; bei voller Besetzung bleibt sie weg, und
        // jede Stelle in stepSpurt/tempoVon rechnet wie vorher.
        const m=seitenListen[seite].length;
        if(m<nb){
          L.beineListe=[]; for(let b=idx;b<nb;b+=m)L.beineListe.push(b);
          L.beineIdx=0; L.beineFertig=0; L.wechselVerlustBisher=0; L.zusatzZeiten=[];
        }
        // STAFFEL O7 "EINGESPIELTE PAARE": der Paar-Bonus des NEHMERS aus der Aufstellung (s.
        // Parser bei echterKader.aufstellung). Ohne die Felder bekommt der Laeufer keines der
        // drei — staffelPaarVon() im WECHSEL-Block liefert dann null, die Formel ist die alte.
        const pl=place[p.n];
        if(pl&&pl.d===d&&pl.wechselPaarBonus>0&&pl.wechselPaarGeber){
          L.wechselPaarBonus=pl.wechselPaarBonus; L.wechselPaarGeber=pl.wechselPaarGeber;
          L.wechselPaarEingespielt=!!pl.wechselPaarEingespielt;
        }
      }
      // PLAN NACH PUSTE erst HIER (Review S2, 17.11.): die Selbsteinschaetzung braucht die echte
      // Beinzahl `L.beineGesamt`, die erst der Staffel-Block oben setzt. Vorher stand der Aufruf
      // vor diesem Block und las immer `A.jeSeite` (6) -- bei k = 4 lag die Quote um den Faktor 4/6
      // zu tief. Zwischen alter und neuer Stelle liest nichts den Plan; im Duell (nb = 6) bleibt
      // alles Zeichen fuer Zeichen gleich.
      if(art.rundePuste)staffelPlanNachPuste(L);
      // GESTAFFELTER START (Zeitfahren, K5): gated hinter `startAbstand`, das nur
      // Time-Trial setzt — jede andere Bahn bleibt bei `startT` unveraendert (undefined,
      // liest sich ueberall als 0).
      //
      // STARTFOLGE JETZT IM WECHSEL STATT SEITENWEISE (Chris' Fund 13.09., woertlich: "es
      // wird sich nur mit gleichbleibender geschwindikeit bewegt also gewinnt der der am
      // anfang vorne ist auch auf jeden fall"). Bisher stand hier `L.id`, und `id` wird
      // seitenweise vergeben (erst `mine.forEach`, dann `gegen.forEach`, s. unten) — die
      // GESAMTE Heimseite fuhr also vor der gesamten Gastseite los (startT 0,0-4,0 gegen
      // 4,8-8,8). Auf dem Bildschirm lagen damit ueber fast das ganze Rennen sechs
      // Heimfahrer vorn und sechs Gastfahrer hinten, ohne dass das irgendetwas ueber
      // Tempo gesagt haette. Nachgemessen (scripts/probe-zeitfahren-anzeige.mjs, vor
      // dieser PR): die ersten vier Plaetze auf dem Bild waren ueber das ganze Rennen
      // Draco/Lava Golem/Krolach/Johanna — alle vier Heimseite, alle vier
      // Startnummern 1-4 — waehrend der spaetere Sieger Tidesprinter (Startnummer 9) dort
      // nie auftauchte. Genau Chris' "vorhin beim laufen war er optisch aber nur 4.".
      //
      // `idx*2+seite` staffelt im Wechsel (Heim 0, Gast 1, Heim 2, ...), wie es ein
      // echtes Zeitfahren mit zwei Mannschaften auch setzen wuerde. Der Startabstand
      // selbst (0,8 s) und die Gesamtdauer bleiben unveraendert.
      //
      // DIES IST DIE EINZIGE ZEILE DIESER PR, DIE DIE SIMULATION BERUEHRT — alles andere
      // ist Anzeige. Deshalb hier die Messung im Klartext, statt sie zu behaupten:
      //
      //   nur die Anzeige-Aenderungen, Startfolge unveraendert  0,828 / 0,832 (Spannw. 0,087)
      //   mit dieser Zeile (Startfolge im Wechsel)              0,825 / 0,825 (Spannw. 0,082)
      //
      // Die Rennen sind untereinander unabhaengig (`schatten:false, tackle:false` —
      // vordermann() liefert sofort null, kein Bahnwechsel, und waehrend eines Zeitfahrens
      // faellt ueberhaupt kein rr()-Aufruf an), und gewertet wird `bahnZeit()` = eigene
      // Laufzeit, nicht die Zieluhrzeit. Die Startfolge kann die Rangordnung deshalb
      // ANALYTISCH nicht verschieben; was bleibt, ist die Tick-Quantisierung am
      // Startgatter: eine um einen Tick (1/60 s) verschobene Startfreigabe aendert eine
      // Zehn-Sekunden-Zeit um 0,17 % und kippt damit gelegentlich ein enges Paar. Die
      // 0,003 liegen weit INNERHALB der Kader-Spannweite von 0,082 und sind nach der Regel
      // aus docs/design/messgrundlage-kaderfest.md von null nicht zu unterscheiden.
      // Wer trotzdem Ziffern-Identitaet will, ersetzt `(idx*2+seite)` wieder durch `L.id`
      // — dann steht wieder die gesamte Heimseite vor der gesamten Gastseite, mit der
      // Optik, die Chris gemeldet hat.
      //
      // E5 UEBERHOLT DIESE ZEILE (Chris, 14.10., docs/design/fable-konzept-chris-feedback-13-10.md
      // Abschnitt 9, woertlich: "ja favorit zuletzt -> fahrer aus den teams abwechselnd"). Die
      // Zuweisung je Laeufer braucht die EIGNUNG aller zwoelf, die erst nach beiden forEach-
      // Durchlaeufen vollstaendig in LAEUFER steht — deshalb hier nur ein Platzhalter (Reihenfolge
      // wie bisher, nur eine Zwischenstufe) und die eigentliche Umkehr im Block direkt nach
      // `gegen.forEach` unten ("E5 — STARTFOLGE 'FAVORIT ZULETZT, TEAMS IM WECHSEL'"), der jedes
      // `L.startT` hier noch einmal ueberschreibt.
      if(art.startAbstand)L.startT=(idx*seitenN+seite)*(art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand);
      // TAGESFORM (Zeitfahren, K5, Recherche Abschnitt 3.6): EINMAL je Laeufer gezogen,
      // nicht je Tick — sonst waere es kein "Tagesform"-Rauschen, sondern ein zufaelliges
      // Zittern ueber das ganze Rennen. Gated hinter `art.tagesform`; ohne das Feld bleibt
      // `u.formTag` undefined und tempoVon() liest `(u.formTag||1)` als 1.
      if(art.tagesform)L.formTag=1+(rr()-0.5)*2*art.tagesform;
      LAEUFER.push(L);
    };
    // Bahn i*N+s: die Teams liegen im Wechsel nebeneinander. Fuer N=2 genau die alten zwei
    // Zeilen (Heim i*2, Gast i*2+1, erst alle Heim-, dann alle Gastlaeufer).
    seitenListen.forEach((liste,s)=>liste.forEach((p,i)=>setz(p,s,i*seitenN+s,s>0,i)));
    // E5 — STARTFOLGE "FAVORIT ZULETZT, TEAMS IM WECHSEL" (Chris, 14.10.,
    // docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 9, Frage E5, woertlich:
    // "ja favorit zuletzt -> fahrer aus den teams abwechselnd"). Das dreht die bisherige
    // Reihenfolge um — bisher startete der staerkste Fahrer je Team ZUERST (Platzhalter-Zeile
    // oben, `idx*2+seite` mit idx=Rang je Team, 0=bester) —, ohne das eine echte Antwort auf J1
    // (`docs/design/time-trial-nachtkonzept-03-10.md` Abschnitt 3.2) zu sein: Chris lehnte J1 am
    // 04.10. ab ("So lassen"), die Frage wurde fuer 5a (echtes Einzelzeitfahren) am 13.10. neu
    // gestellt und heute mit Ja plus einer Ergaenzung beantwortet, die J1 so nicht vorschlug
    // (dort: "Seitenwechsel wird aufgegeben, weil die Sortierung ueber beide Teams laeuft") —
    // Chris will die Teams dabei WEITER im Wechsel sehen, nicht einen reinen Gesamt-Sort.
    //
    // Begruendung aus der Empfehlung zu E5: "Ohne J1 ist ein echtes Einzelzeitfahren nach dem
    // ersten Zieleinlauf entschieden (Hot-Seat-Wechsel Median 0)" — der zuerst gestartete
    // Fahrer ist meist der Favorit und faehrt gegen eine Zeit, die noch niemand gesetzt hat;
    // danach verlieren alle anderen nur noch. Jetzt faehrt der GESAMT-FAVORIT (hoechste `eig`
    // ueber BEIDE Teams) als Letzter — gegen eine Bestzeit, die bereits auf der Tafel steht.
    //
    // ALGORITHMUS. (1) Favorit = Laeufer mit der hoechsten `eig` ueber das ganze Feld, er bekommt
    // IMMER den letzten Startplatz. (2) Die uebrigen werden je Team aufsteigend nach `eig`
    // sortiert (schwaechster zuerst) und dann im Teamwechsel zusammengefuehrt — abwechselnd das
    // naechste (schwaechste verbleibende) Mitglied des Teams, das NICHT zuletzt an der Reihe war;
    // ist dieses Team leer, bleibt nur das andere (kann bei ungleich grossen Aufstellungen
    // vorkommen, s. `gastGesetzt`/`gesetzt` oben) — dann eben zwei Starts desselben Teams
    // hintereinander, nicht vermeidbar. Mit den hier ueblichen 6 gegen 6 ist das irrelevant: die
    // Abwechslung ist lueckenlos, und weil dem Favoriten vorher genau ein Startplatz (der letzte)
    // entzogen wurde, bleiben in seinem Team nach dem Merge-Schritt eines WENIGER Namen als im
    // anderen — der letzte Platz VOR dem Favoriten faellt dadurch immer dem ANDEREN Team zu, nie
    // demselben Team zweimal in Folge am Ende.
    //
    // REINE STARTREIHENFOLGE, KEINE SIMULATIONSAENDERUNG (wie beim letzten Startfolge-Umbau
    // 13.09., s. Kommentar am Platzhalter oben): `L.startT` ist nur der Zeitpunkt, ab dem ein
    // Laeufer von der Rampe darf; gewertet wird `bahnZeit()` = `u.fertig-u.startT`, die GEFAHRENE
    // Zeit. Kein Fahrer liest einen anderen (`schatten:false, tackle:false` bei Time-Trial, s.
    // `vordermann()`), `formTag` wird oben in fester Reihenfolge gezogen, unabhaengig von
    // `startT` — wer welchen der zwoelf exakten Werte `0, startAbstand, 2*startAbstand, ...`
    // bekommt, aendert an dessen eigener Physik nichts. Es bleibt nur dieselbe
    // Tick-Quantisierung am Startgatter, die der letzte Startfolge-Umbau schon auf 0,003
    // (innerhalb der Kader-Spannweite) bezifferte — hier mit `miss-alle-disziplinen.mjs 24
    // time-trial` vor/nach erneut nachgemessen, s. PR-Beschreibung.
    if(art.startAbstand&&LAEUFER.length){
      const favorit=LAEUFER.reduce((a,b)=>b.eig>a.eig?b:a);
      const rest=LAEUFER.filter(u=>u!==favorit);
      const jeTeam=new Map();
      for(const u of rest){
        if(!jeTeam.has(u.seite))jeTeam.set(u.seite,[]);
        jeTeam.get(u.seite).push(u);
      }
      for(const liste of jeTeam.values())liste.sort((a,b)=>a.eig-b.eig);   // je Team schwach->stark
      const teams=[...jeTeam.keys()];
      const reihenfolge=[]; let letztesTeam=null;
      while(reihenfolge.length<rest.length){
        let kandidaten=teams.filter(t=>jeTeam.get(t).length&&t!==letztesTeam);
        if(!kandidaten.length)kandidaten=teams.filter(t=>jeTeam.get(t).length);
        let bestT=kandidaten[0];
        for(const t of kandidaten)if(jeTeam.get(t)[0].eig<jeTeam.get(bestT)[0].eig)bestT=t;
        reihenfolge.push(jeTeam.get(bestT).shift());
        letztesTeam=bestT;
      }
      reihenfolge.push(favorit);
      const abstand=art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand;
      reihenfolge.forEach((u,i)=>{u.startT=i*abstand;});
    }
    // STAFFEL "MARKE UND ZUG" (B3 Stufe 1): Haltungen erst NACH dem Aufbau beider Seiten,
    // weil die Marke vom Paar (Geber = Bein davor) abhaengt. Nur bei eingeschaltetem
    // QA-Schalter — sonst traegt kein Laeufer `haltung`/`marke`, s. Kopfkommentar dort.
    if(art.staffel&&staffelMarkeZug.aktiv)staffelHaltungenSetzen();
    // STAFFEL O7 MESS-SONDE: nur bei eingeschaltetem Schalter (Standard null) — s. dort.
    if(art.staffel&&staffelPaarSonde)staffelPaarSondeSetzen();
    // SPURT "DIE SAEULE MUSS LAUFEN" (S-N1/S-N2): Joker-Station und Kriechfaktor je Laeufer,
    // nur bei eingeschaltetem QA-Schalter — sonst traegt kein Laeufer jokerIdx/kriechK.
    if(art.spurt&&spurtSaeule.aktiv)spurtSaeuleSetzen();
    // ZEITFAHREN-FOKUS: die Kamera startet auf dem ersten Fahrer der Startrampe, nicht auf
    // "niemand" — sonst zeigt das erste Bild eines Zeitfahrens die Feldansicht, obwohl nur
    // einer unterwegs ist.
    if(art.startAbstand&&LAEUFER.length)
      bahnFokus=[...LAEUFER].sort((a,b)=>(a.startT||0)-(b.startT||0))[0].id;
    // DIE HATZ (Format-Fundament, 08.11.): NUR fuer Spurt (`art.spurt`) und nur, wenn
    // explizit angefordert (BAHN_FLAGS.spurtFormat, s. dort) -- ohne das Flag bleibt
    // `bahnHatzAktiv` false und bauSpurt() endet hier bit-identisch zu vorher. `art.spurt`
    // statt `d==="spurt"`, dasselbe Gate wie bei spurtSaeuleSetzen() direkt darueber.
    const spurtFmt=art.spurt?spurtFormatWaehlen(saat):"klassisch";
    if(art.spurt)spurtFormatAktuell=spurtFmt;
    bahnHatzAktiv=!!(art.spurt&&spurtFmt==="hatz");
    HATZ_WELLEN=null;
    if(bahnHatzAktiv)baueHatz();
    // HYROX-STATIONEN (Format 3, 08.11., s. Hook-Punkt-Liste in
    // docs/design/spurt-format-die-hatz-08-11.md Abschnitt 7 und
    // docs/design/spurt-format-hyrox-stationen-08-11.md): derselbe Schalter, derselbe
    // Hook-Punkt wie bahnHatzAktiv direkt darueber -- NUR fuer Spurt (`art.spurt`), NUR
    // explizit angefordert. Ohne das Flag bleibt `bahnHyroxAktiv` false und bauSpurt()
    // endet bit-identisch zu vorher (s. scripts/pruefe-wertung-fingerabdruck.mjs).
    bahnHyroxAktiv=!!(art.spurt&&spurtFmt==="hyrox");
    HYROX_STATIONEN=null;
    if(bahnHyroxAktiv)baueHyroxStationen();
    // CLIMBING-FORMAT "CANYON" (live seit 18.11.): nur Climbing; welches Format, sagt climbingFormatWaehlen().
    // Im Format "standard" bleibt `bahnCanyonAktiv` false und bauSpurt() endet hier bit-identisch zum Stand vor
    // dem Canyon-Bau (Fingerabdruck-Zeilen `spiele climbing/standard`).
    bahnCanyonAktiv=!!(art.climbing&&climbingFormatWaehlen()==="canyon");
    bahnCanyonLang=bahnCanyonAktiv&&canyonRouteWaehlen()==="lang";
    CANYON=null;
    if(bahnCanyonAktiv)baueCanyon();
  }

  // Wie schnell einer GERADE laeuft. Antritt traegt die ersten Sekunden, danach uebernimmt
  // das Endtempo; Stehvermoegen bestimmt, wie viel davon bis zum Ziel uebrig bleibt.
  // WINDSCHATTEN. Wer dicht hinter einem anderen laeuft — hoechstens zwei Zehntel der
  // Strecke zurueck, hoechstens eine Bahn daneben —, laeuft im Sog: etwas schneller und
  // vor allem SPARSAMER. Das ist der Kern des Rennens: vorn laufen kostet, hinten haengen
  // spart, und irgendwann muss man trotzdem vorbei.
  const SCHATTEN_ABSTAND=0.062, SCHATTEN_TEMPO=1.045, SCHATTEN_SPAREN=0.66;
  function vordermann(u){
    // Kein Windschatten im Zeitfahren und an der Wand: dort faehrt/klettert jeder fuer
    // sich, und ein Sog waere geschenkte Zeit, die die Disziplin nicht kennt.
    if(!BA().schatten)return null;
    let best=null, bestD=9;
    for(const o of LAEUFER){
      if(o===u||o.fertig!=null)continue;
      // WER STEHT, SPENDET KEINEN WINDSCHATTEN (Fable-Fund, Bahn-Recherche). Diese
      // Pruefung fehlte, und in der Staffel richtet das echten Schaden an: die wartenden
      // Laeufer stehen sichtbar in ihrer Wechselzone auf der Strecke, und `vordermann`
      // hat sie als Sogquelle gezaehlt. Nachgemessen hingen die Beine zwei bis fuenf 35
      // bis 40 % ihrer Zeit im Sog eines STEHENDEN Mannes, Bein sechs (vor dem niemand
      // mehr wartet) exakt 0 % — der Windschatten war also gar kein Rennelement, sondern
      // eine Praemie darauf, welchen Abschnitt man zugeteilt bekam. Laeufer auf Bein
      // fuenf wechselten sogar die Bahn, um an dem Stehenden vorbeizukommen.
      //
      // Ausserhalb der Staffel ist `aktiv` nie gesetzt und die Zeile wirkungslos.
      if(BA().staffel&&o.aktiv===false)continue;
      const d=o.pos-u.pos;
      if(d<=0.004||d>SCHATTEN_ABSTAND)continue;
      if(Math.abs(o.bahnZ-u.bahnZ)>1.05)continue;
      if(d<bestD){bestD=d;best=o;}
    }
    return best;
  }

