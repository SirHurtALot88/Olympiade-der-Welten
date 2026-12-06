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

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Hockey-Zweig der Ball-Kette in zeichneFeldspiel() (35-05), Aufruf dort als
  // `} else if(istHockey()){ zeichneHockeyPuck(bx,by); } else {...}`. Reine Zeichnung.
  function zeichneHockeyPuck(bx,by){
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
  }

