  // ================= S-N5b STATIONSDUELL MIT SIEGER (Chris 10.11.) =================
  // Chris' Befund, woertlich: "hier steht immer was von duellen, die sieht man aber gar nicht".
  // Die alte S-N5-Tafel zeigte zwei UNABHAENGIGE Rest-Stationsbalken -- kein Sieger, keine
  // Auseinandersetzung. Jetzt: stehen ein Heim- und ein Gastlaeufer gleichzeitig an derselben
  // Station, ist das ein Duell mit Ausgang. SIEGER = wer die Station ZUERST verlaesst. Das ist
  // kein zweiter Wuerfel, sondern die Station selbst: ihre Dauer haengt am Sub-Skill des
  // Stationstyps (`hindernisTypen`: HUERDE/STROHBALLEN -> TECHNIK, BALKEN/WASSERGRABEN ->
  // WENDIGKEIT, PALISADE/SEIL/MAUER -> WUCHT; s. Stationspreis in stepSpurt), plus Ankunftszeit
  // und Kriechanteil. Gleichstand im selben Schritt: wer tiefer unter 0 gerutscht ist (frueher
  // im Schritt frei war), dann der hoehere Stations-Sub-Skill, dann Heim.
  // DESIGN-VORGABE (Chris 10.11.): "Gewonnene duelle koennen fuer die Spieler auch in die PPs mit
  // beitragen, bringen dem team aber keine zusaetzlichen punkte fuers scoring". Darum:
  //  - REINE BUCHHALTUNG: liest u.huerde/u.stationIdx/u.pos/u.fertig, schreibt NICHTS am Laeufer
  //    und ruft kein rr(). Der Zustand liegt in einer WeakMap NEBEN dem Laeufer -- so bleibt
  //    sogar das Rennprotokoll (rennFertig, serialisiert vom Wertungs-Fingerabdruck)
  //    zeichengleich, und Rennordnung/Teamstand (`bahnTeamstand()`) koennen es nicht sehen.
  //  - Die Siege gehen nur in spieleBahn()s Boxscore als `duelle` hinaus; die PP-Gutschrift
  //    passiert Node-seitig (`computeIndividualBoxscorePpsFromFixtureResults()`), `seiten`
  //    (die Team-Wertung) bleibt unberuehrt.
  const STATIONSDUELL=new WeakMap();
  const STATIONSDUELL_ANZEIGE_S=1.6;   // so lange steht "X GEWINNT DAS DUELL" nach dem Ausgang
  function stationsDuellZustand(u){
    let z=STATIONSDUELL.get(u);
    if(!z){ z={gegner:null,station:-1,seit:0,siege:0,letzter:null}; STATIONSDUELL.set(u,z); }
    return z;
  }
  function stationsDuellGegner(u){ const z=STATIONSDUELL.get(u); return z?z.gegner:null; }
  function stationsDuellSiege(u){ const z=STATIONSDUELL.get(u); return z?z.siege:0; }
  function stationsDuellTyp(idx){ const T=BA().hindernisTypen; return T&&idx>=0?T[idx%T.length]:null; }
  function stationsDuellSkill(u,idx){ const t=stationsDuellTyp(idx); return t?(u[t]||0):0; }
  // Je Schritt einmal (Anfang von stepSpurt): erst offene Duelle aufloesen, dann neue Paare bilden.
  function stationsDuellSchritt(){
    if(!BA().spurt||!spurtSaeule.aktiv||istRoute())return;
    for(const u of LAEUFER){
      const z=STATIONSDUELL.get(u);
      if(!z||!z.gegner||u.seite!==0)continue;
      const g=z.gegner, zg=stationsDuellZustand(g);
      const uFrei=!(u.huerde>0)||u.fertig!=null, gFrei=!(g.huerde>0)||g.fertig!=null;
      if(!uFrei&&!gFrei)continue;
      let sieger;
      if(uFrei!==gFrei)sieger=uFrei?u:g;
      else { const hu=u.huerde||0, hg=g.huerde||0;
        sieger=hu<hg?u:hg<hu?g:(stationsDuellSkill(g,z.station)>stationsDuellSkill(u,z.station)?g:u); }
      const verlierer=sieger===u?g:u;
      stationsDuellZustand(sieger).siege++;
      const ergebnis={sieger,verlierer,station:z.station,t:rennT};
      z.letzter=ergebnis; zg.letzter=ergebnis; z.gegner=null; zg.gegner=null;
      if(!stumm)feedRoutine(sieger.seite,sieger.n+" gewinnt das Duell am "+
        (((BA().hindernisNamen||[])[z.station])||"Hindernis")+" gegen "+verlierer.n+".");
    }
    const an=LAEUFER.filter(o=>o.fertig==null&&o.huerde>0&&o.stationIdx!=null&&o.stationDauer>0
      &&!stationsDuellGegner(o));
    for(const a of an){
      if(a.seite!==0||stationsDuellGegner(a))continue;
      let b=null, best=0.03;
      for(const o of an){
        if(o.seite!==1||o.stationIdx!==a.stationIdx||stationsDuellGegner(o))continue;
        const d=Math.abs(o.pos-a.pos); if(d<best){ b=o; best=d; }
      }
      if(!b)continue;
      const za=stationsDuellZustand(a), zb=stationsDuellZustand(b);
      za.gegner=b; zb.gegner=a; za.station=zb.station=a.stationIdx; za.seit=zb.seit=rennT;
    }
  }
  // ANZEIGE (nur gelesen von laeuferXY/Sprite/Tafel): wie weit der Zug zum Vorne-Liegenden steht.
  // Vorne liegt, wer weniger Rest-Stationszeit hat -- also genau der, der zuerst frei sein wird.
  // Der Zeiger startet in der Mitte und laeuft ueber die Duelldauer bis zum vollen Abstand, so
  // dass er beim Ausgang beim Sieger steht. Rueckgabe -1..1 aus Sicht des Heimlaeufers (+ = vorn).
  function stationsDuellZug(a,b){
    const za=STATIONSDUELL.get(a); if(!za)return 0;
    const ha=Math.max(0,a.huerde||0), hb=Math.max(0,b.huerde||0);
    const norm=0.35*Math.max(a.stationDauer||0,b.stationDauer||0,0.2);
    const lauf=Math.max(0,rennT-za.seit), fortschritt=lauf/(lauf+Math.min(ha,hb)+1e-6);
    return Math.max(-1,Math.min(1,(hb-ha)/norm))*fortschritt;
  }
  // Sprite-Versatz in Laufrichtung: im Duell schiebt sich der Vorne-Liegende sichtbar nach vorn,
  // der andere wird zurueckgedrueckt (Tauzieh-Muster wie buehneTauziehVersatz); nach dem Ausgang
  // springt der Sieger kurz nach vorn. Rein kosmetisch, u.pos bleibt der Motor-Wert.
  function stationsDuellVersatz(u){
    if(!BA().spurt||!spurtSaeule.aktiv)return 0;
    const z=STATIONSDUELL.get(u); if(!z)return 0;
    if(z.gegner){
      const zug=stationsDuellZug(u.seite===0?u:z.gegner,u.seite===0?z.gegner:u);
      const meins=u.seite===0?zug:-zug;
      return buehneTauziehVersatz(meins,1,6)+Math.sin(rennT*22+u.seite*Math.PI)*1.2;
    }
    if(z.letzter&&z.letzter.sieger===u){ const da=rennT-z.letzter.t; if(da>=0&&da<0.45)return 8*(1-da/0.45); }
    return 0;
  }
  // Stoss-Pose (dieselbe vorhandene Pose wie beim Rempler, `lunge`): im Duell drueckt abwechselnd
  // jeder, der Vorne-Liegende laenger; beim Ausgang stoesst sich der Sieger kurz ab.
  function stationsDuellStoss(u){
    if(!BA().spurt||!spurtSaeule.aktiv)return false;
    const z=STATIONSDUELL.get(u); if(!z)return false;
    if(z.gegner){
      const zug=stationsDuellZug(u.seite===0?u:z.gegner,u.seite===0?z.gegner:u);
      const meins=u.seite===0?zug:-zug, phase=((rennT/0.6)+(u.seite?0.5:0))%1;
      return phase<0.5+0.3*meins;
    }
    if(z.letzter&&z.letzter.sieger===u){ const da=rennT-z.letzter.t; return da>=0&&da<0.3; }
    return false;
  }

  // Bildschirmposition eines Laeufers — EINE Stelle statt camX/bahnY an sechs.
  function laeuferXY(u){
    const platz=rennFertig.indexOf(u);
    // <hash-aus> SPURT ISO (65-03): Effekte und Klicks liegen auf der Iso-Figur
    if(spiIsoAn())return spiXY(u);
    if(stiWelt&&stiAn())return stiXY(u);
    // </hash-aus>
    // HYROX-HALLENRUNDE (Stufe 2, Design-Dokument 7.5): VOR istOval(), wie der Auftrag
    // verlangt -- eigener Zweig, analog zu istWand()/istRoute() zwei Zeilen unten. Fertige
    // stehen NICHT auf der Strecke, auf der andere noch Runden laufen, sondern im
    // Zielpferch (Design-Dokument 6.5) -- das Gegenstueck zum `platz>=0`-Zweig unten.
    if(istHyroxHalle()){
      const pIdx=rennFertig.indexOf(u);
      if(pIdx>=0){ const P=HYROX_PFERCH; return weltZuSchirm(P.spX[pIdx%2]*HALLE_S, (P.y+Math.floor(pIdx/2)*P.dy)*HALLE_S); }
      const z=hyroxZustand(u), p=hyroxAnzeigeXY(z.s,u.bahnZ,z.gruppe);
      return weltZuSchirm(p.x*HALLE_S, p.y*HALLE_S);
    }
    if(istOval())return ovalPunkt(u);
    // WAND: Route b haengt fest bei wandX(b), die Hoehe ist camY(u.pos) -- kein platz-Bonus
    // wie auf der geraden Bahn (dort draengen sich Fertige gemeinsam hinter der Ziellinie;
    // an der Wand behaelt jede Route ihre eigene Spalte, auch nach dem Top-out).
    // BUG 3 (Broadcast-Optik-Recherche 27.09.): `climbAnzeigeAnteil(u)` statt rohem `u.pos`
    // -- sonst sprang der Kletterer nach einem Sturz im selben Frame auf seine
    // Sicherungsposition (Teleport statt sichtbarer Bewegung). `u.pos` selbst bleibt der
    // Motor-Wert, hier wird nur die gezeichnete Hoehe kurz interpoliert (s. Kommentar bei
    // `climbAnzeigeAnteil`, bodenWand()).
    if(bahnCanyonAktiv&&CANYON)return canyonSchirmXY(u);   // Climbing-Canyon: Ort aus der Wand-Geometrie
    if(istWand())return {x:wandX(u.bahnZ), y:camY(climbAnzeigeAnteil(u))};
    // ZEITFAHREN-SEITENANSICHT (Task #155): eine Strasse ueber dem Huegel statt zwoelf gerader Spuren.
    if(zfSeite())return zfSeitenXY(u,platz);
    // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): waehrend `u.umwegRest` offen ist, schwingt die
    // Figur in einem Bogen seitlich um die Station herum und kommt auf ihrer Bahn wieder an —
    // reine Zeichnung aus dem Schleifenfortschritt, `u.pos` bleibt an der Station.
    if(!istRoute()&&u.umwegRest>0){
      const L=BA().jokerLaenge||1, p=Math.max(0,Math.min(1,1-u.umwegRest/L));
      return {x:camX(u.pos)+Math.sin(p*Math.PI)*14, y:bahnY(u.bahnZ)+Math.sin(p*Math.PI)*34};
    }
    // HYROX-FAHRPLAN AUF DER GERADEN BAHN (Design-Dokument 7.1/7.5): `u.pos` bleibt die
    // Wertungsgroesse (Abschnitt 9), gezeichnet wird ab dem Fahrplan aus `hyroxZustand(u).s`
    // -- derselbe 0..1-Bogenlaengen-Anteil, nur stationsgewichtet statt linear in der Zeit.
    // Fuer jede andere Bahn (Hatz/Klassisch/Staffel/...) ist u.hyroxPlan undefined, also
    // bitgleich zur alten camX(u.pos)-Formel.
    const hyroxS=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u).s:null;
    if(!istRoute())return {x:camX(hyroxS!=null?hyroxS:u.pos)+(platz>=0?12+platz*9:0)+stationsDuellVersatz(u), y:bahnY(u.bahnZ)};
    const r=routeXY(u.pos), breite=BA().routeBreite||56;
    // Die zwoelf Spuren verschwinden nicht, sie werden schmal: bahnZ (0..11, bei einem
    // Spurwechsel weich interpoliert) wird zum Versatz QUER zur Route. Die Spur-Mechanik
    // selbst — Rempler nur bei |bahnZ-bahnZ'| <= 1,6, Wechsel weg von Blockierern —
    // bleibt Wort fuer Wort dieselbe; man sieht den Wechsel nur als Schritt zur Seite auf
    // dem Weg statt als Sprung in die Nachbarspur.
    const q=((u.bahnZ+0.5)/BAHNEN_N()-0.5)*(breite-14);
    const v=platz>=0?(14+platz*8):0;            // Eingelaufene: hinter dem Tor im Burghof
    return weltZuSchirm(r.x+r.nx*q+r.tx*v, r.y+r.ny*q+r.ty*v);
  }
  // SCHWEBETEXT-POSITION UEBER DER FIGUR (Climbing-Neubau PR 1, 24.09., Konzept Abschnitt 5.2:
  // "12 direkte camX(u.pos)- und 11 bahnY(u.bahnZ)-Aufrufe in schwebe()-Zeilen ... PR 1 zieht
  // die uebrigen nach"). Vorher rechneten die schwebe()-Aufrufe unten (stolpert/bricht durch/
  // eingebrochen/Rennplan-Ansage/...) ihre Bildschirmposition SELBST aus camX(u.pos)/
  // bahnY(u.bahnZ) -- an einer Wand (oder auf Takeshis Route) stand die Sprechblase dadurch an
  // der ALTEN horizontalen Bahn-Position, waehrend die Figur laengst woanders gezeichnet wurde.
  // laeuferXY() kennt die Weiche (Oval/Wand/Route/Bahn) bereits an einer Stelle -- diese
  // Funktion liest nur sie, dieselbe "eine Stelle statt sechs"-Idee wie am Kommentar direkt
  // ueber laeuferXY(). Fuer Spurt/Staffel/Zeitfahren/Takeshi bit-identisch zur alten
  // Direktrechnung dort, wo laeuferXY() ohnehin schon dieselbe Formel liefert (Bahn/Oval); auf
  // Takeshis Route und an der Wand RUECKT die Blase jetzt zur tatsaechlichen Figur -- eine
  // reine Anzeigekorrektur, kein rr()-Aufruf, keine neue Groesse, s. PR-Beschreibung fuer die
  // Screenshot-Gegenprobe.
  function laeuferSchwebeXY(u,dy){ const p=laeuferXY(u); return {x:p.x,y:p.y+(dy||0)}; }
  // ZEITFAHREN-EINZELKAMERA, Ausschnittsgroessen (Chris' Fund 13.09., s. kameraUpdate).
  // ZF_MIN_AUSSCHNITT 0,56 heisst: nie weniger als 56 % der Strecke im Bild (Zoom <= 1,8,
  // gegen die bisherigen 2,2). ZF_NACHBAR_FENSTER 0,30 zieht jeden Laeufer in den Kasten,
  // der hoechstens 30 % der Strecke entfernt ist; ZF_POLSTER laesst dem aeussersten noch
  // Luft fuer Namensschild und Reserve-Balken.
  const ZF_MIN_AUSSCHNITT=0.56, ZF_NACHBAR_FENSTER=0.30, ZF_POLSTER=0.14;
  // HYROX-KAMERA IN WANDZEIT (QA 16.11., Fix-Paket A): stepSpurtHyrox() feuert im interaktiven Spiel
  // nur alle zeitFaktor()/60 Wandsekunden mit dem festen dt=1/60 (s. anzeigeSechzigstel); die
  // Annaeherung `1-exp(-k*dt)` lief dadurch in SIM-Zeit und kroch bei ZEIT_DEHNUNG.spurt=11,14 mit
  // ~1/11 der gedachten Geschwindigkeit -- ~20 s lang leere Halle, bis die Kamera bei den Laeufern
  // ankam. Die Zeitkonstante gilt jetzt je WANDsekunde (dt*zeitFaktor()); bei zeitFaktor 1 ist es
  // dasselbe wie vorher. Exponentiell statt linear, damit der groessere Schritt nicht ueberschiesst.
  // Reine Anzeige: cam/camR werden von keiner Wertung gelesen.
  function hyroxKamT(dt,k){ return 1-Math.exp(-k*dt*zeitFaktor()); }
  // Schwebetexte, die einen Sturz oder Rempler im Spurt zeigen (Kamera nimmt ihren Laeufer mit ins Bild, s. kameraUpdate).
  const SPURT_KAM_EREIGNIS=new Set(["stolpert","getackelt","gerammt"]);
  function kameraUpdate(dt){
    // OVAL: die ganze Bahn liegt immer im Bild (Abschnitt 2.4 des Recherche-
    // Dokuments — das Oval ist genau darauf ausgelegt), es gibt nichts zu
    // schwenken oder heranzuzoomen. `ovalPunkt()` liest `cam` ohnehin nie.
    if(istOval())return;
    // ZEITFAHREN IN DER ISO-WELT (61-09): eigene Regie-Kamera, die alte Folgekamera bleibt fuer die Seitenansicht.
    if(BA().zeitfahren&&zfIso()){ zfIsoKameraUpdate(dt); return; }
    // ================== WAND: HEADROOM STATT HARTEM SCHNITT (Broadcast-Optik Phase 5,
    // Climbing-Audit-Fund 28.09., Klasse A) ==================
    // Der Opus-Audit verglich Climbing direkt mit dem Nachbarn Breaking und fand die
    // Kletterer "am oberen Rand des Bildes abgeschnitten". Nachgemessen, nicht vermutet: der
    // generische Zweig unten (der bis hierhin auch fuer die Wand lief) speist zielCx/
    // zielZoom NUR aus `aktiv=LAEUFER.filter(u=>u.fertig==null)` -- ein Kletterer, der
    // toppt, faellt in genau dem Moment aus dieser Menge heraus, in dem er am hoechsten
    // steht. Bleiben andere Routen weiter unten aktiv, zentriert der generische Zweig die
    // Kamera auf DIE, das Bildfenster rutscht nach unten, und der bereits getoppte
    // Kletterer (der weiter an seiner Position `u.pos=1` gezeichnet wird, s. laeuferXY())
    // steht ploetzlich OBERHALB des Kamerafensters -- camY() kennt dafuer keine Grenze nach
    // oben, das Bild schneidet ihn hart ab. Zusaetzlich liess derselbe Zweig nur 0,10
    // Gesamt-Polster symmetrisch um die Mitte -- zu wenig Luft fuer eine nach oben
    // greifende Figur plus Schwebetext (s. `laeuferSchwebeXY`-Kommentar oben), selbst wenn
    // sie im Fenster bleibt.
    //
    // Behoben mit einer eigenen, climbing-only Kamera (bewusst NICHT der generische Zweig
    // unten geaendert -- der bedient Spurt/Zeitfahren/Takeshi unveraendert weiter, keine
    // Nebenwirkung fuer andere Bahnen):
    //  1. ALLE LAEUFER statt nur der Aktiven -- ein getoppter Kletterer bleibt Teil der
    //     Kamera-Spanne, bis buchstaeblich jeder fertig ist (dann faellt ohnehin niemand
    //     mehr aus der Menge heraus). Reiner Lesezugriff auf `u.pos`, dieselbe Groesse, die
    //     laeuferXY() fuer die Position ohnehin schon liest -- kein neues Feld, kein rr().
    //  2. ASYMMETRISCHES POLSTER statt eines symmetrischen: mehr Luft UEBER dem hoechsten
    //     Kletterer (WAND_KOPF_LUFT) als UNTER dem niedrigsten (WAND_FUSS_LUFT) -- eine
    //     Figur reicht nach oben zum naechsten Griff, nicht nach unten, und am Wandfuss
    //     steht ohnehin schon der Sicherer mit seinem eigenen festen Rand (s. `sy` in
    //     bodenWand()).
    // `u.pos`/`camY`/`cam.zoom`/`cam.cx` bleiben exakt dieselben Groessen, die die Wand
    // ohnehin schon zeichnet -- rein die Eingabe fuer ihre Zielwerte aendert sich. Kein
    // Leser von `cam` sitzt in stepSpurt/tempoVon/MOTOREN.climbing.wert(), also rho-neutral
    // vor jeder Messung (s. PR-Beschreibung fuer die miss-alle-disziplinen.mjs-Gegenprobe).
    if(istWand()){
      if(!LAEUFER.length)return;
      let minP=LAEUFER[0].pos,maxP=LAEUFER[0].pos;
      for(const u of LAEUFER){if(u.pos<minP)minP=u.pos;if(u.pos>maxP)maxP=u.pos;}
      const WAND_KOPF_LUFT=0.085, WAND_FUSS_LUFT=0.04;
      const von=Math.max(0,minP-WAND_FUSS_LUFT), bis=Math.min(1,maxP+WAND_KOPF_LUFT);
      const spanne=Math.max(0.05,bis-von);
      const zielZoom=Math.max(1,Math.min(3.4,1/spanne));
      const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
      const t=Math.min(1,dt*1.8);
      cam.zoom+=(zielZoom-cam.zoom)*t;
      cam.cx+=(zielCx-cam.cx)*t;
      return;
    }
    // ================== HYROX-STATIONEN: NAHKAMERA STATT ZWOELF-BAHNEN-UEBERSICHT (Nahkamera-
    // PR, 08.11., Chris woertlich: "ne ganz andere ... ansicht als das kleine mit den mini
    // Hindernissen Sondern näher dran wo man die einzelnen Stationen abarbeitet Da wären ja
    // nicht alle spieler gleichzeitig dabei oder?") ==================
    //
    // Der generische Zweig unten (jede andere Spurt-Variante inkl. Klassisch/Hatz) zoomt auf
    // die Spanne ALLER noch laufenden Bahnen -- bei HYROX-Stationen ist das nach wenigen
    // Sekunden fast immer das GANZE Feld (sieben Stationen auf 0,14..0,86 der Strecke, zwoelf
    // Laeufer laufen sie nacheinander ab, s. Design-Dokument), die Kamera zeigt dann dieselbe
    // breite Zwoelf-Bahnen-Uebersicht mit winzigen Figuren wie vorher -- genau das Bild, das
    // Chris nicht mehr wollte. EIGENER, climbing-artiger Zweig (wie `istWand()` oben), NICHT der
    // generische unten geaendert: jede andere Bahn bleibt Zeichen fuer Zeichen unberuehrt.
    //
    // ENTSCHEIDUNG 1 -- WESSEN STATION: nicht der Spitzenreiter (der ist nach dem Start fast
    // immer allein unterwegs, eine reine Einzelkamera liesse das Feld dahinter verschwinden,
    // genau der Fehler, den die Zeitfahren-Einzelkamera fuer EINEN Laeufer schon kennt -- s.
    // ZF_NACHBAR_FENSTER-Kommentar oben), sondern die Station mit der MEISTEN gleichzeitigen
    // Aktivitaet -- das ist die Station, an der gerade am meisten zu sehen ist (ein Pulk, der
    // sich an einer Huerde oder am Seil staut), genau wie eine echte HYROX-Regie auf den
    // dichtesten Punkt schneidet statt stur dem Ersten zu folgen.
    //
    // JEDER LAEUFER ZAEHLT FUER SEINE NAECHSTE STATION (`hyroxNaechsteStation()`, per Minimal-
    // abstand, KEIN Schwellwert) statt nur innerhalb eines festen Fensters mitgezaehlt zu
    // werden -- ein fester Fensteransatz (erster Anlauf dieser PR, per `hyroxKameraProbe()`
    // nachgemessen und verworfen) konnte bei einem bereits auseinandergezogenen Feld eine
    // Station mit nur einem einzelnen Nachzuegler waehlen UND, schlimmer, den Ausschnitt dann
    // bis zum naechsten Schnitt auf eine laengst verlassene, leere Stationsmarke einfrieren,
    // weil alle anderen Laeufer bereits ausserhalb des Fensters lagen. Die Minimalabstand-
    // Zuordnung ordnet dagegen IMMER jedem Laeufer genau eine Station zu (die Summe der
    // Zaehlungen ist immer die volle Feldgroesse), die gewaehlte Station hat also nie weniger
    // als einen fairen Anteil des Feldes und der Ausschnitt ist nie leer. Bei einem Gleichstand
    // gewinnt die FRUEHERE Station (kleinerer Index) -- dort steht typischerweise noch die
    // Verfolgergruppe, waehrend der Spitzenreiter schon einzeln weiterzieht.
    //
    // ENTSCHEIDUNG 2 -- SCHNITT-RHYTHMUS: alle HYROX_CAM_SCHNITT_SEK Sekunden neu entscheiden
    // (Auftrag: "Broadcast-Schnitt-Rhythmus ... alle 3-4s", hier 3,5s als Mittelwert), NICHT
    // jeden Frame -- sonst würde die Kamera bei zwei Stationen mit gleich viel Aktivitaet
    // zwischen ihnen flackern. Der UEBERGANG zur neuen Station bleibt trotzdem WEICH: derselbe
    // zielCx/zielZoom-Anziehungsmechanismus wie ueberall sonst in dieser Funktion (`t=...*dt`),
    // nur mit einem etwas hoeheren Faktor (2,2 statt der sonst ueblichen 1,8) fuer einen
    // zuegigeren Schwenk, der sich wie ein Kameraschwenk anfuehlt statt wie ein hartes Schnitt-
    // Bild zu springen -- genau das vom Auftrag verlangte "nicht ruckartig".
    //
    // ENTSCHEIDUNG 3 -- WER NICHT IM BILD IST: zeigt `zeichneHyroxUeberlagerung()`s Rangleiste
    // (neuer Teil derselben Funktion, s. dort) am rechten Bildrand -- alle zwoelf Laeufer nach
    // Rang, der Rest des Feldes bleibt damit sichtbar, auch wenn die Kamera nur einen
    // Stationsausschnitt zeigt. Dasselbe Prinzip wie die Roster-Leiste der Zeitfahren-
    // Einzelkamera (`#ttroster`, s. `renderZeitfahrenPanel`), hier als Canvas-Zeichnung statt
    // DOM-Panel, weil die Bahn sonst keine DOM-Overlays fuehrt (anders als Zeitfahren/Staffel).
    //
    // Reine Anzeige: liest nur u.pos/u.fertig (die `laeuferXY()`/`stepSpurtHyrox()` ohnehin
    // schon lesen/schreiben), schreibt nichts in die Simulation, kein rr()-Aufruf. `cam.zoom`/
    // `cam.cx` bleiben die exakt gleichen zwei Zahlen, die camX()/camView() fuer JEDE Bahn
    // schon lesen -- laeuferXY()/zeichneBoden() etc. brauchen deshalb KEINE Aenderung, sie
    // zeichnen einfach in den jetzt engeren Ausschnitt hinein.
    // ================== HYROX-HALLENRUNDE: 2-D-NAHKAMERA MIT VIER ZIELEN (Stufe 2,
    // Design-Dokument 8.2) ================== VOR dem 1-D-Stationszweig unten (der bleibt
    // fuer die Ansicht "bahn" unveraendert stehen und liest dort hyroxZustand(u).s statt
    // u.pos, s. 7.1/8.4): dieselben drei Entscheidungen (Aktivitaet statt Spitzenreiter,
    // eingefrorene Gruppe beim Schnitt, weicher Schwenk) bleiben gueltig, nur mit VIER
    // 2-D-ZIELEN statt sieben 1-D-Stationen -- drei feste Zonenkaesten (technik/kletter/
    // kraft, s. HYROX_ZONEN) plus "strecke" (kein fester Kasten, das dichteste Laeufer-
    // fenster auf den Laufabschnitten, s.u.).
    if(istHyroxHalle()){
      // FESTE TOTALE (Arena B, 17.11.): die ganze Arena ist immer im Bild, die Kamera steht auf der
      // Leinwandmitte bei Zoom 1 (Quellraum = Leinwand, HALLE_S=1). Der Regie-Zweig darunter (Zielwahl
      // mit Schnitt, stufenloser Zoom) bleibt unveraendert im Code und wird erst mit HYROX_REGIE_AN
      // (Variante C, ganzzahliger 2x-Schnitt) wieder gebraucht. Reine Anzeige, kein rr().
      if(!HYROX_REGIE_AN){ cam.zoom=1; camR.x=W/2; camR.y=H/2; return; }
      const laufend=LAEUFER.filter(u=>u.fertig==null);
      if(laufend.length){
        const zustand=new Map(); for(const u of laufend)zustand.set(u.id,hyroxZustand(u));
        if(hyroxCamZiel==null||rennT>=hyroxCamNaechsterSchnitt){
          // WAHL BEIM SCHNITT: das Ziel mit den meisten Zugehoerigen gewinnt -- die Summe ist
          // immer die Feldgroesse, der Kasten ist also nie leer. Gleichstand: eine Station vor
          // der Strecke, unter Stationen die FRUEHERE (dieselbe Minimalabstand-Idee wie beim
          // 1-D-Zweig).
          const zaehler={technik:0,kletter:0,kraft:0,strecke:0};
          for(const u of laufend){ const z=zustand.get(u.id); zaehler[z.art==="lauf"?"strecke":z.gruppe]++; }
          const reihenfolge=["technik","kletter","kraft","strecke"];
          let beste=reihenfolge[0], bester=-1;
          for(const g of reihenfolge)if(zaehler[g]>bester){bester=zaehler[g];beste=g;}
          hyroxCamZiel=beste;
          hyroxCamNaechsterSchnitt=rennT+HYROX_HALLE_SCHNITT_SEK;
          if(beste==="strecke"){
            // DICHTESTE LAEUFERGRUPPE AUF LAUFABSCHNITTEN: Schiebefenster der Breite 0,05 in
            // `s` (≈930 Quellpx Strecke) ueber die nach `s` sortierten Laeufer, das Fenster mit
            // den meisten gewinnt -- diese Laeufer werden eingefroren.
            const aufStrecke=laufend.filter(u=>zustand.get(u.id).art==="lauf")
              .sort((a,b)=>zustand.get(a.id).s-zustand.get(b.id).s);
            let bestVon=0, bestN=1;
            for(let i=0;i<aufStrecke.length;i++){
              let j=i; while(j+1<aufStrecke.length&&zustand.get(aufStrecke[j+1].id).s-zustand.get(aufStrecke[i].id).s<=0.05)j++;
              if(j-i+1>bestN){bestN=j-i+1;bestVon=i;}
            }
            hyroxCamGruppe=new Set(aufStrecke.slice(bestVon,bestVon+bestN).map(u=>u.id));
          } else {
            // GRUPPE BEIM SCHNITT EINFRIEREN (dasselbe Review-Verfahren wie im 1-D-Zweig
            // unten): nur Mitglieder, die GERADE im Ausflug dieser Gruppe sind (nicht "lauf").
            hyroxCamGruppe=new Set(laufend.filter(u=>{const z=zustand.get(u.id);
              return z.gruppe===beste&&z.art!=="lauf";}).map(u=>u.id));
          }
        }
        // KASTEN ZWISCHEN ZWEI SCHNITTEN.
        let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9, irgendwer=false;
        const nimm=(r)=>{x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x);y1=Math.max(y1,r.y);irgendwer=true;};
        if(hyroxCamZiel!=="strecke"){
          const b=HYROX_ZONEN[hyroxCamZiel]; x0=b.x0;y0=b.y0;x1=b.x1;y1=b.y1; irgendwer=true;
        }
        for(const u of laufend){
          if(!(hyroxCamGruppe&&hyroxCamGruppe.has(u.id)))continue;
          const z=hyroxZustand(u);
          // WER DURCH DEN OUT-BOGEN AUF DIE STRECKE GEHT, FAELLT AUS DEM STATIONSKASTEN (8.2):
          // sonst zoege ein einzelner Davonlaufender den Ausschnitt ueber die halbe Halle.
          if(hyroxCamZiel!=="strecke"&&z.art==="lauf")continue;
          if(hyroxCamZiel==="strecke"&&z.art!=="lauf")continue;
          nimm(hallenXY(z.s));
        }
        if(!irgendwer){ x0=0;y0=0;x1=HALLE_QW;y1=HALLE_QH; }   // Gruppe inzwischen leer: Totale
        const z0=cam.zoom||1, bw=(x1-x0)*HALLE_S+90/z0, bh=(y1-y0)*HALLE_S+130/z0;
        const zielZoom=Math.max(HALLE_ZOOM_MIN,Math.min(HALLE_ZOOM_MAX,Math.min(W/bw,H/bh)));
        const weltB=HALLE_QW*HALLE_S, weltH=HALLE_QH*HALLE_S, hw=W/2/zielZoom, hh=H/2/zielZoom;
        const cxWelt=((x0+x1)/2)*HALLE_S, cyWelt=((y0+y1)/2)*HALLE_S;
        const cx=weltB>2*hw?Math.max(hw,Math.min(weltB-hw,cxWelt)):weltB/2;
        const cy=weltH>2*hh?Math.max(hh,Math.min(weltH-hh,cyWelt)):weltH/2;
        const t=hyroxKamT(dt,2.2);
        cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
        return;
      }
      // NIEMAND LAEUFT MEHR: Totale statt in den generischen Zweig unten zu fallen (der
      // rechnet cam.cx und haette in der Halle keine Wirkung, 8.2).
      const zielZoom=HALLE_ZOOM_MIN, cx=HALLE_QW*HALLE_S/2, cy=HALLE_QH*HALLE_S/2, t=hyroxKamT(dt,1.8);
      cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
      return;
    }
    if(bahnHyroxAktiv && HYROX_STATIONEN && HYROX_STATIONEN.length){
      const laufend=LAEUFER.filter(u=>u.fertig==null);
      if(laufend.length){
        if(hyroxCamStationIdx<0||rennT>=hyroxCamNaechsterSchnitt){
          const zaehler=new Array(HYROX_STATIONEN.length).fill(0);
          for(const u of laufend)zaehler[hyroxNaechsteStation(u.pos)]++;
          let beste=0, bester=-1;
          for(let i=0;i<zaehler.length;i++)if(zaehler[i]>bester){bester=zaehler[i];beste=i;}
          hyroxCamStationIdx=beste;
          hyroxCamNaechsterSchnitt=rennT+HYROX_CAM_SCHNITT_SEK;
          // GRUPPE BEIM SCHNITT EINFRIEREN (Review-Fund waehrend der Bildbeleg-Pruefung dieser
          // PR, per `hyroxKameraProbe()`/Screenshot nachgemessen): "wem ist diese Station
          // gerade am naechsten" JEDEN Frame neu auszuwerten liess die Gruppe schon VOR dem
          // naechsten Schnitt leerlaufen, sobald sich alle ihr zugeordneten Laeufer ueber den
          // Mittelpunkt zur naechsten Station hinausbewegt hatten -- der Ausschnitt zeigte dann
          // bis zum naechsten Schnitt nur noch leere Bahn. Jetzt wird die Mitgliedschaft NUR
          // beim Schnitt selbst bestimmt und bis zum naechsten Schnitt festgehalten (IDs, nicht
          // Objekte, s. bahnAnzeigeSichern/-Zurueck) -- dieselben Laeufer bleiben fuer das ganze
          // Zeitfenster im Bild, auch wenn sie dabei ueber die naechste Stationsmarke hinaus-
          // laufen (genau das Bild, das ein echter Kameraschwenk zeigen wuerde).
          hyroxCamGruppe=new Set(laufend.filter(u=>hyroxNaechsteStation(u.pos)===beste).map(u=>u.id));
        }
        const st=HYROX_STATIONEN[hyroxCamStationIdx];
        // AUSSCHNITT: die Station selbst plus jeder Laufende aus der beim Schnitt eingefrorenen
        // Gruppe (s. oben) -- nie leer, weil die gewaehlte Station per Konstruktion mindestens
        // einen Laeufer in ihre Gruppe bekommen hat.
        let von=st.pos-0.045, bis=st.pos+0.045;
        for(const u of laufend)if(hyroxCamGruppe&&hyroxCamGruppe.has(u.id)){von=Math.min(von,u.pos);bis=Math.max(bis,u.pos);}
        von=Math.max(0,von-0.03); bis=Math.min(1,bis+0.03);
        const spanne=Math.max(0.10,bis-von);
        const zielZoom=Math.max(1,Math.min(5.5,1/spanne));
        const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
        const t=hyroxKamT(dt,2.2);
        cam.zoom+=(zielZoom-cam.zoom)*t;
        cam.cx+=(zielCx-cam.cx)*t;
        return;
      }
      // NIEMAND LAEUFT MEHR (letzter Zieleinlauf): kein `return` hier -- die Funktion faellt
      // durch in den generischen Zweig unten, der bei leerem `aktiv` auf `LAEUFER` zurueckfaellt
      // und die Kamera wieder auf das volle, jetzt stehende Feld zieht (derselbe Zielbild-
      // Moment wie bei jeder anderen Bahn).
    }
    // EINZELKAMERA (Zeitfahren-Fokus, Recherche Abschnitt 4.3): zoomt eng auf GENAU einen
    // Laeufer, wie ein Kamerawagen, der neben ihm herfaehrt — statt der Bounding-Box aller
    // noch Laufenden darunter. Gated hinter `BA().startAbstand` (nur Time-Trial setzt es)
    // UND `bahnFokus`; jede andere Bahn nimmt weiterhin den Feld-Zoom. Reine Praesentation:
    // alle Laeufer werden unveraendert gemeinsam auf derselben Rennuhr simuliert
    // (schatten:false, tackle:false — niemand beeinflusst einen anderen), die Kamera
    // aendert nur, WAS man sieht, nicht WAS berechnet wird.
    if(BA().startAbstand&&bahnFokus!=null){
      const u=LAEUFER.find(x=>x.id===bahnFokus);
      if(u){
        // WEITER ALS BISHER (Chris' Fund 13.09., woertlich: "Der zoom ausschnitt muesste
        // ein wenig groesser sein dass man mehr von den spielern sieht"). Die Einzelkamera
        // stand fest auf Zoom 2,2 und zeigte damit rund 45 % der Strecke — in der Praxis
        // fast immer GENAU EINEN Laeufer, weil die uebrigen bei 0,8 s Startabstand weit
        // auseinanderliegen. Das war als "Kamerawagen neben dem Fahrer" gedacht, nimmt
        // aber jeden Vergleich weg, und Vergleichen ist beim Zeitfahren die ganze Sache.
        //
        // Jetzt: ein Kasten um den Fokus UND seine unmittelbaren Nachbarn auf der Strecke
        // (alle, die hoechstens ZF_NACHBAR_FENSTER der Strecke entfernt sind), mit einer
        // Mindestbreite ZF_MIN_AUSSCHNITT. Der Zoom bleibt damit zwischen 1,25 und 1,8 —
        // immer deutlich weiter als die alten 2,2, und er OEFFNET sich zusaetzlich, sobald
        // wirklich jemand in der Naehe ist. Reine Praesentation: kameraUpdate() schreibt
        // nur cam, und cam liest ausser dem Zeichnen niemand.
        // FOLGEKAMERA (Rework 16.11., Chris: "wenn im Time Trial die Leute hintereinander starten, dann
        // kann doch die Kamera den Leuten folgen ... nicht dass die alle nebeneinander herlaufen"):
        // in der Seitenansicht gibt es KEINEN Nachbarkasten mehr -- die Kamera haengt am Fokus-Laeufer
        // und ein fester Ausschnitt (0,40 der Strecke) laeuft mit ihm; wer sonst noch darin steht, steht
        // eben darin, wer nicht, ist im Profilstreifen unten (zeichneZfProfilstreifen). Der Fokus liegt
        // etwas links der Mitte (Blick nach vorn), und wartet er noch auf der Rampe, liegt die Rampe im Bild.
        const folge=zfSeite();
        // LANGE STRECKE (28.11., s. ZF_STRECKE_KONSTANTE): die Welt ist `zfStreckeF()`-mal so lang, die Kamera zeigt denselben
        // Bildschirm-Ausschnitt in Metern (Ausschnitt / F, Zoom x F) -- Figuren, Huegel und Tempo in Pixeln bleiben wie vorher.
        const F=folge?zfStreckeF():1;
        // Auf der langen Strecke sitzt der Fokus weiter links im Bild (hinten 0,025, vorn 0,22 statt 0,07/0,17): der Fokus ist
        // im Auto-Modus der Fruehestgestartete, also vorn auf der Strasse -- hinter ihm liegt das Feld, vor ihm die leere Strecke.
        // So stehen meist nur er und hoechstens ein Verfolger im Bild (docs/design/zeitfahren-laenger-28-11.md, Abschnitt 2).
        let von=u.pos, bis=u.pos;
        if(folge){ const hinten=F!==1?0.025:0.07, vorn=F!==1?0.22:0.17; von=u.pos-hinten/F; bis=u.pos+vorn/F; }
        else for(const o of LAEUFER){
          if(o===u||o.fertig!=null)continue;
          if((o.startT||0)>rennT)continue;                 // steht noch auf der Rampe
          if(Math.abs(o.pos-u.pos)>ZF_NACHBAR_FENSTER)continue;
          von=Math.min(von,o.pos); bis=Math.max(bis,o.pos);
        }
        // SEITENANSICHT (Task #155): die Laeufer sind Figuren auf einer Strasse, nicht Spuren; ein engerer
        // Ausschnitt (38 % statt 56 %, Nachbarfenster 0,22 statt 0,30, Zoom bis 2,3) zeigt die Huegel groesser. Ohne Seitenansicht
        // bleiben beide Zahlen wie vorher.
        const seiteAn=zfSeite();
        const spanne=folge?0.40/F:Math.max(ZF_MIN_AUSSCHNITT,(bis-von)+ZF_POLSTER);
        const zielZoom=Math.max(1,Math.min(seiteAn?2.3*F:1.8,1/spanne));
        const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
        const t=Math.min(1,dt*1.8);
        cam.zoom+=(zielZoom-cam.zoom)*t;
        cam.cx+=(zielCx-cam.cx)*t;
        return;
      }
    }
    const aktiv=LAEUFER.filter(u=>u.fertig==null);
    const quelle=aktiv.length?aktiv:LAEUFER;
    if(!quelle.length)return;
    let minP=quelle[0].pos,maxP=quelle[0].pos;
    for(const u of quelle){if(u.pos<minP)minP=u.pos;if(u.pos>maxP)maxP=u.pos;}
    if(istRoute()){
      // ZWEIDIMENSIONALE KAMERA, gleiche Idee: ein Kasten um die Weltpunkte der noch
      // Laufenden, 0,10 der Strecke voraus (die naechste Falle soll schon im Bild sein)
      // und 0,04 zurueck. `cam.zoom` bleibt die Zahl, die das HUD zeigt; neu ist camR als
      // Weltmitte. Bei Zoom 1 zeigt die Leinwand die ganze Karte. Weil die Burg jetzt
      // Teil der Welt ist und nicht mehr Fries ueber der Bahn, kommt sie beim Heranzoomen
      // wirklich naeher.
      const breite=BA().routeBreite||56;
      let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      const nimm=(r)=>{x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x);y1=Math.max(y1,r.y);};
      for(const u of quelle)nimm(routeXY(u.pos));
      const lx=(x0+x1)/2, ly=(y0+y1)/2;   // Mitte der Laufenden (vor dem Vorlauf), s. TAKESHI-KURS unten
      // TAKESHI-KURS lang (29.11.): Vorlauf und Rueckblick in Metern wie auf dem Grundkurs (Anteile / Faktor).
      const kf=tkKursF();
      nimm(routeXY(Math.min(1,maxP+0.10/kf))); nimm(routeXY(Math.max(0,minP-0.04/kf)));
      const z0=cam.zoom||1, bw=(x1-x0)+breite+90/z0, bh=(y1-y0)+breite+130/z0;   // Namen ueber dem Kopf, Balken darunter
      const zielZoom=Math.max(kf>2?0.85:1,Math.min(3.4,Math.min(W/bw,H/bh)));   // Kurs weit: bis 0,85, das Feld zieht sich ueber den Hof auseinander
      const hw=W/2/zielZoom, hh=H/2/zielZoom;
      // TAKESHI-KURS lang (29.11., Sichtpruefung): die lange Route knickt oft nach unten weg; mit der Kastenmitte standen die Laeufer
      // dann am oberen Bildrand unter der Anzeigetafel. Auf dem langen Kurs zielt die Kamera deshalb zu 60 % auf die Laufenden und nur
      // zu 40 % auf die Kastenmitte (der Vorlauf bleibt im Bild angeschnitten). Reine Anzeige; der Grundkurs bleibt wie er war.
      const mx=kf!==1?lx*0.6+(x0+x1)/2*0.4:(x0+x1)/2, my=kf!==1?ly*0.6+(y0+y1)/2*0.4:(y0+y1)/2;
      const cx=Math.max(hw,Math.min(tkWeltW()-hw,mx)), cy=2*hh>H?H/2:Math.max(hh,Math.min(H-hh,my));
      const t=Math.min(1,dt*1.8);               // weich nachziehen, derselbe Faktor wie unten
      cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
      return;
    }
    // SPURT-KAMERA BEI STURZ UND REMPLER (20.12., Sichtung: Akteur am Bildrand angeschnitten): im Spurt zaehlen die Laeufer frischer
    // Sturz-/Rempler-Schwebetexte (auch wenn sie schon im Ziel oder raus sind, dann fielen sie aus `aktiv`) zur Kamera-Spanne,
    // und das Polster waechst von 0,10 auf 0,16, damit der Fuehrende nicht am Rand klebt. Liest nur `floats` (reine Anzeige-Liste)
    // und u.pos; schreibt nur cam. Alle anderen Bahnen und das Format HYROX (eigene Zweige oben) bleiben unberuehrt.
    let polster=0.10;
    if(disc==="spurt"){
      polster=0.16;
      for(const f of floats){
        if(f._laeufer==null||!(f.life>0.25)||!SPURT_KAM_EREIGNIS.has(f.txt))continue;
        const e=LAEUFER.find(x=>x.id===f._laeufer);
        if(e){ if(e.pos<minP)minP=e.pos; if(e.pos>maxP)maxP=e.pos; }
      }
    }
    const zielCx=Math.max(0,Math.min(1,(minP+maxP)/2));
    // 0,10 Polster: das naechste Hindernis soll schon sichtbar sein, bevor es dran ist.
    const spanne=Math.max(0.05,(maxP-minP)+polster);
    const zielZoom=Math.max(1,Math.min(3.4,1/spanne));
    const t=Math.min(1,dt*1.8);           // weich nachziehen, kein Ruckeln
    cam.zoom+=(zielZoom-cam.zoom)*t;
    cam.cx+=(zielCx-cam.cx)*t;
  }

  const SPIELER_NACH_NAME=Object.fromEntries([...SQUAD,...OPP].map(p=>[p.n,p]));

  // FORMATWAHL IM ECHTEN SPIEL (16.11., Chris: "das muss in der Battle Arena auch drin sein"):
  // Die Formate "hatz" und "hyrox" standen seit 08.11. fertig im Motor, wurden aber von keinem
  // echten Spiel je angeschaltet (Formatwahl "nicht entschieden", s. docs/design/spurt-format-
  // die-hatz-08-11.md Abschnitt 7). Entscheidung: Option B (deterministischer Hash, wie die
  // Kulissen) -- ein Drittel klassisch, je ein Drittel Hatz/HYROX, gewaehlt NUR aus der Saat.
  // Die Saat ist im Vorlauf (Wertung), in der Arena und in der Battle Arena dieselbe
  // (gezeigt = gebucht), deshalb waehlen alle drei Wege dasselbe Format, ohne ein Flag
  // durchreichen zu muessen.
  // GATE: nur wenn ein ECHTER Kader eingehaengt wurde (echterKader.heim/gast, so setzen Host,
  // Headless-Runner und Node-Motor ihn) UND niemand das Format ausdruecklich gesetzt hat.
  // Messwerkzeuge ohne Kader (miss-alle-disziplinen, Fingerabdruck) bleiben dadurch
  // bit-identisch "klassisch"; Spurt-Messskripte setzen das Format ausdruecklich.
  const SPURT_FORMATE=["klassisch","hatz","hyrox"];
  // FORMAT DES GEZEIGTEN RENNENS FESTHALTEN (Opus-Review #1502): der Alternativ-Rechner rechnet
  // Spurt ueber Saaten basis+i*7919 -- jede wuerde per Hash ihr eigenes Format waehlen und
  // klassisch/Hatz/HYROX vermischen. `spurtFormatAktuell` merkt das zuletzt gebaute Format,
  // `spurtFormatFest` zwingt es waehrend der Zweitlaeufe (nur dort gesetzt, danach null).
  let spurtFormatAktuell=null, spurtFormatFest=null;
  function spurtFormatWaehlen(saat){
    if(spurtFormatFest)return spurtFormatFest;
    if(BAHN_FLAGS.spurtFormatExplizit)return BAHN_FLAGS.spurtFormat;
    const echt=echterKader&&Array.isArray(echterKader.heim)&&echterKader.heim.length
      &&Array.isArray(echterKader.gast)&&echterKader.gast.length;
    if(!echt)return BAHN_FLAGS.spurtFormat;
    // FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts): in einer Saison mit Ziehung reicht der Host das
    // zu Saisonbeginn gezogene Format im Kader-Umschlag herein (`formatByDisciplineId.spurtFormat`) -- dann gilt es statt des
    // Hashes. Ohne das Feld (Saison ohne Ziehung, Messwerkzeuge) bleibt alles wie seit 16.11.
    const fv=echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spurtFormat;
    if(fv&&SPURT_FORMATE.includes(fv))return fv;
    return SPURT_FORMATE[kulisseHash("spurt-format|"+(saat==null?"":String(saat)))%SPURT_FORMATE.length];
  }
  // CLIMBING-FORMAT DES GEBUCHTEN SPIELTAGS (live 18.11.): ausdruecklich gesetzt (bahnFlags/__olyBahnFlags)
  // vor dem Kader-Umschlag (`formatByDisciplineId.climbing`, aus dem Saison-Stempel), sonst die Vorgabe
  // "canyon". Host, Chromium-Runner und Node-Motor reichen denselben Umschlag herein: gezeigt = gebucht.
  function climbingFormatWaehlen(){
    if(BAHN_FLAGS.climbingFormatExplizit)return BAHN_FLAGS.climbingFormat;
    // MAUERSTURM (30.12.): eigenes Umschlag-Feld; die App setzt es erst, wenn die Buehne gebaut ist (lib/resolve/climbing-mauersturm.ts).
    if(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.climbingMauersturm==="neu")return "mauersturm";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.climbing;
    return (f==="standard"||f==="canyon")?f:BAHN_FLAGS.climbingFormat;
  }
  // CLIMBING-ROUTE JE SAISON (30.11., docs/design/climbing-lange-route-30-11.md): "lang" = drei Gebiete (Canyon, Eisfall, Halle) mit
  // Seilbruecke und Abseilen dazwischen, "kurz" = die eine Canyon-Wand bis zum 30.11. (bit-gleich, Fingerabdruck `CLIMBING-ROUTE-KURZ`).
  // Die Regel steht im Spielstand (`seasonState.climbingRoute`, lib/resolve/climbing-route.ts) und reist im Kader-Umschlag als
  // `formatByDisciplineId.climbingRoute`; Messhebel `window.__arena.climbingRoute("kurz"|"lang"|null)` vor dem Umschlag vor der Vorgabe "lang".
  let CANYON_ROUTE_EXPLIZIT=null;
  function canyonRouteWaehlen(){
    if(CANYON_ROUTE_EXPLIZIT)return CANYON_ROUTE_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.climbingRoute;
    return f==="kurz"?"kurz":"lang";
  }
  // ZEITFAHREN-STRECKE JE SAISON (28.11., docs/design/zeitfahren-laenger-28-11.md). Chris 27.11.: „beim time trial koennten die
  // strecken noch was laenger werden und die zeitabstaende wo die spieler starten damit man mehr fokus auf einzelne hat“.
  //   lang  die Strecke ist um `faktor` laenger (gleiches Profil, jede Zone um denselben Faktor gestreckt) und die Fahrer starten im
  //         Abstand `startAbstand` (Sim-s) statt 0,8. Damit die Mechanik dieselbe bleibt (rho/Pp), rechnet der Motor in STRECKE statt
  //         in Rennsekunden: der Antritt traegt dieselbe Wegstrecke (3,2 s x faktor), Puste-Verbrauch und -Erholung je Sekunde sind
  //         durch `faktor` geteilt -- je Meter also wie vorher. Gewertet wird die Punktesumme (Rang + relative Marge), die von der
  //         Laufzeit-Skala nicht abhaengt; der Startabstand bewegt nur die Tick-Quantisierung am Startgatter.
  //   alt   Strecke und Startabstand bis zum 28.11. (bit-gleich, Fingerabdruck `ZEITFAHREN-STRECKE-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht im Spielstand (`seasonState.zeitfahrenStrecke`, lib/resolve/zeitfahren-strecke.ts) und reist im
  // Kader-Umschlag als `formatByDisciplineId.zeitfahrenStrecke` zu Host, Chromium-Runner und Node-Motor. Messhebel
  // `window.__arena.zeitfahrenStrecke("alt"|"lang"|{faktor,startAbstand}|null)` vor dem Umschlag vor der Vorgabe "lang".
  // Gewaehlt wird EINMAL je Rennen in bauSpurt() (`bahnZfStrecke`, mit M.sichern()/M.zurueck() gesichert).
  const ZF_STRECKE_KONSTANTE=Object.freeze({
    alt:Object.freeze({regel:"alt", faktor:1, startAbstand:0.8}),
    // Startabstand 2,6 -> 3,0 Sim-s (29.11., Chris: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen“; innerhalb von „lang“, weil
    // noch kein Spielstand den Stempel traegt -- docs/design/spieldauer-angleichen-29-11.md).
    lang:Object.freeze({regel:"lang", faktor:1.4, startAbstand:3.0}),
    // DICHT (14.12., Chris: sich oefter einholen, mehr Interaktion): Strecke Faktor 1,7 (statt 1,4, haelt die Spieldauer ueber 3:00), Startabstand 2,0 statt 3,0 Sim-s (Chris 14.12.: "verkuerze auf 2 Sekunden Abstand sogar beim T-T"). Die Motor-Vorgabe
    // ohne Umschlag bleibt "lang" (GESAMT unveraendert); "dicht" kommt nur ueber den Umschlag (Stempel `seasonState.zeitfahrenStrecke`) oder den Messhebel.
    dicht:Object.freeze({regel:"dicht", faktor:1.7, startAbstand:2.0})
  });
  let ZF_STRECKE_EXPLIZIT=null;
  let bahnZfStrecke=ZF_STRECKE_KONSTANTE.alt;
  function zeitfahrenStreckeWaehlen(){
    if(ZF_STRECKE_EXPLIZIT)return ZF_STRECKE_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenStrecke;
    return f==="alt"?ZF_STRECKE_KONSTANTE.alt:f==="dicht"?ZF_STRECKE_KONSTANTE.dicht:ZF_STRECKE_KONSTANTE.lang;
  }
  // Streckenfaktor des laufenden Rennens (1 fuer jede andere Bahn und fuer die alte Strecke).
  const zfStreckeF=()=>bahnZfStrecke.faktor;
