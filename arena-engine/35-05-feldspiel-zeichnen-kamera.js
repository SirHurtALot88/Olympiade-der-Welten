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
        if(hkR&&istHockey())hockeyRollenMarkeZeichnen(u,x,y,c); // 31-07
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
        if(zeigName)schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,feldKameraNameDy(x,y,44*vz),c,9.5); // FELDSPIEL-KAMERA: nicht unter die Leisten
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
        // FOOTBALL: Schlagschatten und Ball (gedreht in Laufrichtung) in zeichneFootballBall() (33-02).
        zeichneFootballBall(bx,by,traeger,bvy);
      } else if(istHockey()){
        // HOCKEY: Puck-Schweif beim Schlagschuss und Puck in zeichneHockeyPuck() (35-02).
        zeichneHockeyPuck(bx,by);
      } else {
        // BASKETBALL: Schatten, Hoehe und Ball in zeichneBasketballBall() (35-06).
        zeichneBasketballBall(bx,by,traeger,bvy);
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
  // FELDSPIEL-KAMERA (07.12., docs/design/feldspiel-kamera-feldgroesse-07-12.md). Chris, 07.12.: "wir muessen
  // generell mit der logik arbeiten das feld quasi im verhaeltnis was groesser zu machen damit mehr bewegung kommt
  // bei allen feld disziplinen aber dass dann gezoomt wird wo gerade action passiert etc [...] in spielen wie NBA 2K
  // wird ja auch nicht permanent der ganze court gezeigt". Eine gemeinsame Kamera fuer Basketball, Football und
  // Hockey (Feldspiel-Format; Shootout, Dreier-Shootout und Goal-Line-Stand zeichnen eigene Buehnen).
  // Vorlaeufer: die Halbfeld-Kamera von Basketball (Benchmark Runde 2, 17.11., FELDSPIEL_ART.basketball.kamera).
  //
  // REINE ANZEIGE. Liest Ball, Ballbesitz, Wurf/Pass im Flug, Spielerorte und Punkte; schreibt nichts, das eine
  // Formel liest, zieht keinen Zufall (kein rr()), haengt nichts an Spieler-Objekte (eigener Zustand nur in
  // Modulvariablen, FK_GESEHEN ist eine WeakSet). Wertungs-Fingerabdruck unveraendert, gezeigt = gebucht
  // unberuehrt: die Linien liegen weiter genau dort, wo die Logik misst; die Kamera verschiebt und vergroessert
  // nur das ganze Bild. Im Node-Motor (kein document) wird nie gezeichnet, die Kamera laeuft dort gar nicht.
  //
  //   * Ausschnitt statt Totale: der Zoom folgt der STREUUNG der Spieler um den Ball (die naechsten `zoomKern`
  //     ohne Torwart), zwischen `zoomWeit` (Spiel auseinandergezogen) und `zoomEng` (alle im Knaeuel).
  //   * Fokus: Ball (sonst Ballfuehrer, sonst Schwerpunkt) mit VORLAUF in Spielrichtung (Anteil `korbZug` des
  //     Wegs zum angegriffenen Tor, hoechstens `vorlauf` px), quer weich zur Feldmitte (`querZug`).
  //   * Totzone (`totzoneX/Y`): kleine Ballbewegungen (Dribbeln, Puck am Schlaeger) bewegen das Bild nicht.
  //   * Gedaempftes Nachziehen in Wandzeit (`daempfung`, `zoomDaempfung` je Sekunde) -- keine Spruenge; beim
  //     Ballbesitzwechsel faellt die Totzone weg, das Bild schwenkt weich hinueber. Keine Zeitlupe.
  //   * Kurzer Nahzoom (`nahZoom`, `nahDauer` s): Basketball bei Dunk/Dreier/Alley-Oop (wie bisher), Football
  //     und Hockey bei Touchdown/Field Goal/Tor (`nahBeiTreffer`).
  //   * SICHERE ZONE: das Bild zielt auf die Mitte der Flaeche, die kein HUD bedeckt -- GEMESSEN an den
  //     Overlays ueber der Leinwand (Kopfleiste, Bedienleiste, Kartenspalten des App-HUD, s. feldKameraRaender),
  //     keine festen Pixel. Namensschilder klappen auf die andere Seite der Figur, statt unter einer Leiste zu
  //     verschwinden (feldKameraNameDy).
  //   * Der Ausschnitt bleibt immer innerhalb der Leinwand (Kulisse), kein leerer Rand.
  //   * Minimap (zeichneFeldMinimap): Lage aller Spieler und des Balls plus sichtbarer Ausschnitt, unten in der
  //     freien Zone, weicht dem Ball aus. Nur solange wirklich gezoomt ist.
  // Schalter "Kamera: Aktion / Ganzes Feld" in der Bedienleiste (.ctrl, wandert mit ihr) und Taste K, je
  // Zuschauer im Browser gemerkt (localStorage wie Ton und Blutmenge); Vorgabe "Aktion". Anzeige-Option, kein
  // Regel-Stempel. Sonde: window.__arena.feldKamera(an) (ohne Speichern), window.__arena.feldKameraProbe().
  // ===================================================================================
  const FK_SPEICHER="oly-arena-feldkamera";
  let fkAn=(()=>{ try{ return localStorage.getItem(FK_SPEICHER)!=="feld"; }catch(e){ return true; } })();
  let fkZustand=null, fkLetzteWand=0;
  const FK_GESEHEN=new WeakSet();
  // Vorgaben je Disziplin. Reihenfolge beim Mischen: alle -> FELDSPIEL_ART[d].kamera (Basketball-Rezept, 17.11.)
  // -> FK_VORGABE[d]. Die Kamera-eigenen Schluessel (Zoom nach Streuung, Totzone, Vorlauf) stehen hier, damit
  // die Rezept-Module der Disziplinen unberuehrt bleiben. PLATZHALTER, an Chris' Auge abzunehmen.
  const FK_VORGABE={
    alle:{korbZug:0.32, vorlauf:110, querZug:0.55, totzoneX:26, totzoneY:16, daempfung:2.6, zoomDaempfung:1.3,
      zoomEng:1.62, zoomWeit:1.3, zoomRand:70, zoomKern:0.67, nahZoom:1.8, nahDauer:1.2, nahVersatz:0.18,
      nahBeiTreffer:false, freiwurfZoom:1.45},
    // Basketball: Halbfeld-Zug wie im Rezept (korbZug 0,38 ohne Deckel), Zoom jetzt nach Streuung statt fest 1,32.
    basketball:{vorlauf:9999, zoomEng:1.55, zoomWeit:1.3, zoomDaempfung:1.3},
    football:{korbZug:0.28, vorlauf:120, querZug:0.5, zoomEng:1.62, zoomWeit:1.28, nahBeiTreffer:true},
    hockey:{korbZug:0.3, vorlauf:100, zoomEng:1.6, zoomWeit:1.3, nahBeiTreffer:true}
  };
  const fkMischCache=new Map();
  const feldKameraVon=()=>{
    const v=FK_VORGABE[feldspielDisc]; if(!v)return null;
    const a=(typeof FELDSPIEL_ART!=="undefined")&&FELDSPIEL_ART[feldspielDisc];
    const rez=a&&a.kamera?a.kamera:null;
    let m=fkMischCache.get(feldspielDisc);
    if(!m||m.rez!==rez){ m={rez,k:Object.assign({},FK_VORGABE.alle,rez||{},v)}; fkMischCache.set(feldspielDisc,m); }
    return m.k;
  };
  const fkJetzt=()=>(typeof performance!=="undefined"&&performance.now)?performance.now()/1000:0;

  // ---------- Sichere Zone: was bedeckt das HUD gerade? ------------------------------------------------------
  // Gemessen werden die Overlays UEBER der Leinwand: die Geschwister von #cv in der Arena (Kopfleiste #hudKopf/#bbug,
  // Bedienleiste .ctrl, Live-Stand ...) und die Teile des App-HUD (.oly-hud-erlebnis: Stand oben, Kartenspalten,
  // Leisten unten). Breite Teile oben/unten setzen die Ober-/Unterkante, hohe Teile am Rand die Seiten; dazu die
  // Kartenspalten, die der Host ohnehin meldet (SEITEN_RAND_L/R, __arena.seitenRand). Vollflaechen (Einlauf,
  // Endstand, Stinger, Viertelpause) und kleine Eckknoepfe zaehlen nicht. Hoechstens alle 0,4 s gemessen; ziehen
  // Leisten um (z. B. Bedienleiste nach oben), folgt die Zone von selbst. Ohne document: ganze Leinwand.
  const FK_FLUECHTIG=/^(einlauf|stinger|anpfiff|viertelpause|hudKarte|hudEinblender|endstand)/i;
  let fkRand={t:-1e9,v:null}; // W/H entstehen erst in 51-01 (Leinwand): Zone erst beim ersten Bild messen
  function feldKameraRaender(){
    const jetzt=fkJetzt();
    if(fkRand.v&&jetzt-fkRand.t<0.4)return fkRand.v;
    fkRand.t=jetzt;
    let l=0,o=0,r=W,u=H;
    try{
      if(typeof document!=="undefined"&&cv.getBoundingClientRect){
        const cb=cv.getBoundingClientRect();
        if(cb.width>0&&cb.height>0){
          const sx=W/cb.width, sy=H/cb.height, kand=new Set();
          const raum=cv.parentElement; if(raum)for(const e of raum.children)if(e!==cv)kand.add(e);
          const hud=document.querySelector(".oly-hud-erlebnis");
          if(hud)for(const e of hud.children)kand.add(e);
          for(const e of kand){
            if(e.hidden||FK_FLUECHTIG.test(e.id||"")||e.tagName==="CANVAS")continue;
            const st=getComputedStyle(e);
            if(st.display==="none"||st.visibility==="hidden"||+st.opacity<0.05)continue;
            if(st.position!=="absolute"&&st.position!=="fixed"&&st.position!=="sticky")continue;
            const b=e.getBoundingClientRect();
            const x0=Math.max(0,(b.left-cb.left)*sx), x1=Math.min(W,(b.right-cb.left)*sx);
            const y0=Math.max(0,(b.top-cb.top)*sy), y1=Math.min(H,(b.bottom-cb.top)*sy);
            if(x1-x0<6||y1-y0<6)continue;
            const bw=(x1-x0)/W, bh=(y1-y0)/H;
            if(bw>0.85&&bh>0.55)continue;                       // Vollflaeche (Einlauf, Endstand, Tafel)
            if(bh>0.45&&bw<0.4){ if((x0+x1)/2<W/2)l=Math.max(l,x1); else r=Math.min(r,x0); continue; } // Spalte
            const amRand=x0<W*0.04||x1>W*0.96;
            if(amRand&&bw<0.35&&(y0+y1)/2<H/2)continue;          // Ecke oben (kurzer Kartenstapel, Eck-Links)
            if(bw<0.1)continue;                                 // kleiner Eckknopf
            if((y0+y1)/2<H/2)o=Math.max(o,y1); else u=Math.min(u,y0);
          }
        }
      }
    }catch(e){}
    // Kartenspalten des App-HUD (Host-Messung): nur, wenn sie wirklich weit herunterreichen.
    if(typeof SEITEN_RAND_L!=="undefined"){
      if(SEITEN_RAND_L>0&&SEITEN_UNTEN_L>H*0.45)l=Math.max(l,SEITEN_RAND_L);
      if(SEITEN_RAND_R>0&&SEITEN_UNTEN_R>H*0.45)r=Math.min(r,W-SEITEN_RAND_R);
    }
    // Deckel: eine fehlgedeutete Leiste darf die Zone nicht zusammenfallen lassen.
    l=Math.min(l,W*0.3); r=Math.max(r,W*0.7); o=Math.min(o,H*0.35); u=Math.max(u,H*0.65);
    fkRand.v={l,o,r,u};
    return fkRand.v;
  }

  // ---------- Ziel: wohin und wie nah ----------------------------------------------------------------------
  function fkFokusPunkt(){
    const tr=fsLive&&fsLive.ball.traeger;
    if(fsBall&&fsBall.sichtbar)return {x:fsBall.x,y:fsBall.y};
    if(tr)return {x:tr.x,y:tr.y};
    const alle=[...FSTEAM[0],...FSTEAM[1]].filter(u=>u&&isFinite(u.x)&&isFinite(u.y));
    if(!alle.length)return {x:W/2,y:H/2};
    return {x:alle.reduce((s,u)=>s+u.x,0)/alle.length, y:alle.reduce((s,u)=>s+u.y,0)/alle.length};
  }
  function feldKameraZiel(k,R){
    const fl=fsLive&&fsLive.ball.flug, tr=fsLive&&fsLive.ball.traeger;
    const seite=fl&&fl.schuetze?fl.schuetze.side:fl&&fl.passgeber?fl.passgeber.side:tr?tr.side:(fsLive?fsLive.amBall:0);
    const korbX=korbXVon(seite);
    const f=fkFokusPunkt(), bx=f.x, by=f.y;
    const zs=fkZustand, jetzt=fkLetzteWand;
    if(!fsLive||fsLive.phase==="viertelpause"||done)return {z:1,cx:W/2,cy:H/2,ruhe:true};
    // Vorlauf in Spielrichtung, quer zur Mitte gezogen.
    const zug=Math.max(-k.vorlauf,Math.min(k.vorlauf,(korbX-bx)*k.korbZug));
    let cx=bx+zug, cy=by+(H/2-by)*k.querZug;
    // Totzone um den gehaltenen Anker; ein Ballbesitzwechsel setzt den Anker neu (weicher Schwenk ueber die Daempfung).
    const besitz=fsLive.amBall;
    if(zs.anker==null||zs.besitz!==besitz){ zs.anker={x:cx,y:cy}; zs.besitz=besitz; }
    else {
      const dx=cx-zs.anker.x, dy=cy-zs.anker.y;
      if(Math.abs(dx)>k.totzoneX)zs.anker.x=cx-Math.sign(dx)*k.totzoneX;
      if(Math.abs(dy)>k.totzoneY)zs.anker.y=cy-Math.sign(dy)*k.totzoneY;
    }
    cx=zs.anker.x; cy=zs.anker.y;
    // Zoom nach Streuung: die naechsten Spieler um den Ball (ohne Torwart) plus der Ball muessen in die sichere Zone passen.
    const feld=[...FSTEAM[0],...FSTEAM[1]].filter(u=>u&&!u.torwart&&isFinite(u.x)&&isFinite(u.y))
      .sort((a,b)=>Math.hypot(a.x-bx,a.y-by)-Math.hypot(b.x-bx,b.y-by));
    const kern=feld.slice(0,Math.max(2,Math.ceil(feld.length*k.zoomKern)));
    let hx=Math.abs(bx-cx), hy=Math.abs(by-cy);
    for(const u of kern){ hx=Math.max(hx,Math.abs(u.x-cx)); hy=Math.max(hy,Math.abs(u.y-cy)); }
    const sw=Math.max(200,R.r-R.l), sh=Math.max(120,R.u-R.o);
    const zFit=Math.min(sw/(2*(hx+k.zoomRand)), sh/(2*(hy+k.zoomRand*0.8)));
    let z=Math.max(k.zoomWeit,Math.min(k.zoomEng,zFit));
    // Gegen Pumpen: kleine Aenderungen des Zielzooms bleiben liegen.
    if(zs.zielZ!=null&&Math.abs(z-zs.zielZ)<0.05)z=zs.zielZ; else zs.zielZ=z;
    if(fsLive.phase==="freiwurf"){ z=k.freiwurfZoom; cx=korbX+(W/2-korbX)*0.25; cy=H/2; zs.anker={x:cx,y:cy}; }
    // Nahzoom 1: Basketball beim Abwurf von Dunk/Dreier/Alley-Oop (Benchmark 17.11.).
    if(fl&&(fl.art==="wurf"||fl.art==="alley")&&(fl.tier==="dunk"||fl.fern||fl.art==="alley")&&!FK_GESEHEN.has(fl)){
      FK_GESEHEN.add(fl); zs.nahBis=jetzt+k.nahDauer; zs.nahX=korbX; zs.nahY=H/2-H*0.04;
    }
    // EFFEKT-/TON-MODUL: ein Dunk/Dreier, der eben am Ring ankam (Spielzeit), haelt den Nahzoom ebenfalls.
    if(feldspielDisc==="basketball"&&typeof bkFx!=="undefined"&&bkFx.length){
      const e=bkFx[bkFx.length-1];
      if(e.art==="treffer"&&(e.dunk||e.fern)&&bkAnzeigeUhr-e.t0<k.nahDauer*0.7){ zs.nahBis=Math.max(zs.nahBis,jetzt+0.05); zs.nahX=e.x; zs.nahY=H/2-H*0.04; }
    }
    // Nahzoom 2: Touchdown/Field Goal/Tor -- dort, wo der Ball gerade ist (Endzone, Tor).
    const summe=(fsPunkte[0]||0)+(fsPunkte[1]||0);
    if(zs.punkte==null)zs.punkte=summe;
    if(summe>zs.punkte&&k.nahBeiTreffer){ zs.nahBis=jetzt+k.nahDauer; zs.nahX=bx; zs.nahY=by; }
    zs.punkte=summe;
    if(zs.nahBis>jetzt){ z=k.nahZoom; cx=zs.nahX+(W/2-zs.nahX)*k.nahVersatz; cy=zs.nahY+(H/2-zs.nahY)*0.3; }
    return {z,cx,cy,ruhe:false};
  }
  // Einmal je Bild: Zustand weich nachfuehren, dann Transformation setzen. Gibt true zurueck, wenn transformiert
  // wurde (Aufrufer macht ctx.save/restore). Abbildung: Bildschirm = Anker + (Welt - Mitte) * z; der Anker ist
  // die Mitte der sicheren Zone, bei z=1 faellt alles auf die Totale zurueck (Mitte = Anker).
  function feldKameraAnwenden(){
    const k=feldKameraVon();
    const jetzt=fkJetzt();
    const dt=fkLetzteWand?Math.min(0.1,Math.max(0,jetzt-fkLetzteWand)):0; fkLetzteWand=jetzt;
    const R=feldKameraRaender();
    if(!k||!fkAn){ fkZustand=null; return false; }
    if(!fkZustand)fkZustand={z:1,cx:W/2,cy:H/2,nahBis:0,nahX:W/2,nahY:H/2,anker:null,besitz:null,zielZ:null,punkte:null,anzeige:null};
    const ziel=feldKameraZiel(k,R);
    const a=1-Math.exp(-k.daempfung*dt), az=1-Math.exp(-(ziel.ruhe?2.2:k.zoomDaempfung)*dt);
    fkZustand.z+=(ziel.z-fkZustand.z)*az;
    fkZustand.cx+=(ziel.cx-fkZustand.cx)*a; fkZustand.cy+=(ziel.cy-fkZustand.cy)*a;
    const z=Math.max(1,fkZustand.z), ax=(R.l+R.r)/2, ay=(R.o+R.u)/2;
    // Im Bild bleiben: der Ausschnitt [cx-ax/z, cx+(W-ax)/z] liegt ganz in der Leinwand (Kulisse), kein leerer Rand.
    const cx=Math.max(ax/z,Math.min(W-(W-ax)/z,fkZustand.cx)), cy=Math.max(ay/z,Math.min(H-(H-ay)/z,fkZustand.cy));
    if(z<1.002){ fkZustand.anzeige=null; return false; }
    ctx.translate(ax,ay); ctx.scale(z,z); ctx.translate(-cx,-cy);
    fkZustand.anzeige={z,cx,cy,ax,ay};
    return true;
  }
  // Welt -> Bildschirm und zurueck (Klicks auf Figuren, s. Fokus-Klick auf der Leinwand).
  function feldKameraBild(x,y){
    const a=fkZustand&&fkZustand.anzeige; if(!a)return {x,y};
    return {x:a.ax+(x-a.cx)*a.z, y:a.ay+(y-a.cy)*a.z};
  }
  function feldKameraInvers(mx,my){
    const a=fkZustand&&fkZustand.anzeige; if(!a||!fkAn||!feldKameraVon())return {x:mx,y:my};
    return {x:(mx-a.ax)/a.z+a.cx, y:(my-a.ay)/a.z+a.cy};
  }
  // NAMENSSCHILD NICHT UNTER DIE LEISTEN: liegt das Schild (dy ueber/unter der Figur) auf dem Bildschirm unter der
  // Kopf- oder Bedienleiste, steht es auf der anderen Seite der Figur. Gilt auch in der Totale.
  function feldKameraNameDy(x,y,dy){
    const R=fkRand.v; if(!R)return dy;
    const sy=feldKameraBild(x,y+dy).y, z=fkZustand&&fkZustand.anzeige?fkZustand.anzeige.z:1;
    if(dy<0&&sy<R.o+8*z)return -dy;
    if(dy>0&&sy>R.u-8*z)return -dy;
    return dy;
  }

  // ---------- Minimap -------------------------------------------------------------------------------------
  function fkFeldRahmen(){
    if(feldspielDisc==="hockey"&&typeof RINK==="function"){ const k=RINK(); return {l:k.l,r:k.r,o:k.o,u:k.u}; }
    if(feldspielDisc==="football")return {l:W*0.04,r:W*0.96,o:50,u:H-50};
    return {l:W*0.06,r:W*0.94,o:60,u:H-60};
  }
  function zeichneFeldMinimap(){
    const a=fkZustand&&fkZustand.anzeige; if(!a||a.z<1.06||done)return;
    const R=fkRand.v; if(!R)return;
    const F=fkFeldRahmen();
    const mw=Math.round(Math.max(118,Math.min(168,(R.r-R.l)*0.14))), mh=Math.round(mw*(F.u-F.o)/(F.r-F.l));
    const pad=6, rand=10;
    let mx=R.l+rand, my=R.u-rand-mh-2*pad;
    // Dem Geschehen ausweichen: liegt der Ball (Bildschirm) in der Ecke, wandert die Karte nach rechts.
    const b=feldKameraBild(fkFokusPunkt().x,fkFokusPunkt().y);
    if(b.x<mx+mw+2*pad+60&&b.y>my-60)mx=R.r-rand-mw-2*pad;
    const sx=mw/(F.r-F.l), sy=mh/(F.u-F.o);
    const px=(x)=>mx+pad+(Math.max(F.l,Math.min(F.r,x))-F.l)*sx, py=(y)=>my+pad+(Math.max(F.o,Math.min(F.u,y))-F.o)*sy;
    ctx.save();
    ctx.globalAlpha=0.92;
    ctx.fillStyle="rgba(8,12,18,.66)"; ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.rect(mx,my,mw+2*pad,mh+2*pad); ctx.fill(); ctx.stroke();
    // Feld: Rahmen und Mittellinie.
    ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.strokeRect(mx+pad,my+pad,mw,mh);
    ctx.beginPath(); ctx.moveTo(mx+pad+mw/2,my+pad); ctx.lineTo(mx+pad+mw/2,my+pad+mh); ctx.stroke();
    // Sichtbarer Ausschnitt (die freie Zone, nicht das, was unter den Leisten liegt).
    const vl=a.cx+(R.l-a.ax)/a.z, vr=a.cx+(R.r-a.ax)/a.z, vo=a.cy+(R.o-a.ay)/a.z, vu=a.cy+(R.u-a.ay)/a.z;
    ctx.strokeStyle="rgba(255,236,170,.85)"; ctx.lineWidth=1.25;
    ctx.strokeRect(px(vl),py(vo),Math.max(4,px(vr)-px(vl)),Math.max(4,py(vu)-py(vo)));
    // Spieler (Teamfarbe), Ball obenauf.
    for(let s=0;s<2;s++){
      ctx.fillStyle=css(s===0?"--home":"--away");
      for(const u of FSTEAM[s]){ if(!u||!isFinite(u.x))continue; ctx.beginPath(); ctx.arc(px(u.x),py(u.y),2.4,0,6.3); ctx.fill(); }
    }
    if(fsBall&&fsBall.sichtbar){
      ctx.fillStyle="#ffd84a"; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.arc(px(fsBall.x),py(fsBall.y),2.6,0,6.3); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Schalter "Kamera: Aktion / Ganzes Feld" -------------------------------------------------------
  // Ein Knopf in der Bedienleiste .ctrl (dort, wo Ton, Blutmenge und "Finale in Echtzeit" haengen): er wird zur
  // Laufzeit in die vorhandene Knopfliste eingehaengt (kein fester Ort), zieht die Leiste um, wandert er mit.
  // Sichtbar nur im Feldspiel-Format mit Kamera. Taste K (hudTaste / eigener Griff, s. unten).
  function feldKameraModusSetzen(an,merken){
    fkAn=!!an; fkZustand=null;
    if(merken!==false){ try{ localStorage.setItem(FK_SPEICHER,fkAn?"aktion":"feld"); }catch(e){} }
    feldKameraKnopfPflegen(true);
    return fkAn;
  }
  const feldKameraText=()=>fkAn?"Aktion":"Ganzes Feld";
  let fkKnopf=null, fkKnopfSig="";
  function feldKameraKnopfPflegen(erzwingen){
    try{
      if(typeof document==="undefined")return;
      const sichtbar=istFeldspiel(disc)&&!HS&&!BD&&!GF&&!!feldKameraVon();
      if(!fkKnopf||!fkKnopf.isConnected){
        const raum=cv.parentElement, leiste=raum&&raum.querySelector(".ctrl");
        if(!leiste)return;
        fkKnopf=leiste.querySelector("#kameraschalter");
        if(!fkKnopf){
          fkKnopf=document.createElement("button");
          fkKnopf.type="button"; fkKnopf.id="kameraschalter"; fkKnopf.className="btn g";
          fkKnopf.addEventListener("click",()=>feldKameraModusSetzen(!fkAn));
          const vor=leiste.querySelector("#ton");
          if(vor)leiste.insertBefore(fkKnopf,vor); else leiste.appendChild(fkKnopf);
        }
        fkKnopfSig="";
      }
      const sig=sichtbar+"|"+fkAn;
      if(sig===fkKnopfSig&&!erzwingen)return;
      fkKnopfSig=sig;
      fkKnopf.hidden=!sichtbar;
      fkKnopf.textContent="🎥 Kamera: "+feldKameraText();
      fkKnopf.setAttribute("aria-pressed",String(fkAn));
      fkKnopf.title="Kamera: Aktion (zoomt dorthin, wo gerade etwas passiert) oder Ganzes Feld (Taste K). Gilt für diesen Browser.";
    }catch(e){}
  }
  // Taste K: das HUD-System kennt sie fuer Profile mit Kamera (Climbing); fuers Feldspiel ein eigener Griff, nur wenn
  // kein HUD-Profil die Taste schon nimmt.
  function feldKameraTaste(ev){
    if(instanzGestoppt||cv.isConnected===false){ try{document.removeEventListener("keydown",feldKameraTaste);}catch(e){} return; }
    if(ev.key!=="k"&&ev.key!=="K")return;
    if(ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||ev.defaultPrevented||!cv.offsetParent)return;
    const z=ev.target, tag=z&&z.tagName;
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(z&&z.isContentEditable))return;
    if(!fkKnopf||fkKnopf.hidden)return;
    const p=(typeof hudProfil==="function")?hudProfil():null;
    if(p&&p.kamera)return;
    ev.preventDefault(); feldKameraModusSetzen(!fkAn);
  }
  try{ if(typeof document!=="undefined"&&document.addEventListener)document.addEventListener("keydown",feldKameraTaste); }catch(e){}
  // Sonde: Zustand fuer Aufnahmen und Messungen (nur lesen).
  function feldKameraProbe(){
    const a=fkZustand&&fkZustand.anzeige, R=fkRand.v;
    return {an:fkAn, modus:fkAn?"aktion":"feld", disziplin:feldspielDisc, zoom:a?+a.z.toFixed(3):1,
      mitte:a?[Math.round(a.cx),Math.round(a.cy)]:[W/2,H/2], anker:a?[Math.round(a.ax),Math.round(a.ay)]:[W/2,H/2],
      zone:R?[Math.round(R.l),Math.round(R.o),Math.round(R.r),Math.round(R.u)]:null};
  }
  function zeichneFeldspielMitKamera(){
    feldKameraKnopfPflegen(false);
    ctx.save();
    try{ feldKameraAnwenden(); zeichneFeldspiel(); } finally { ctx.restore(); }
    if(fkAn)zeichneFeldMinimap();
  }
