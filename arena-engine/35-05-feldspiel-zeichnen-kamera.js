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


