  // ================== I-SPY: ESCAPE-ROOM-BUEHNENBILD (PR 3, Konzept 5.1) ==================
  // docs/design/i-spy-schatzsuche-konzept-21-09.md Abschnitt 5.1: "Escape-Room-Draufsicht:
  // dunkler Holz-/Steinboden, Wandregale am Rand, warmes Lampenlicht als radiale Verlaeufe,
  // die zwoelf Fundorte als gezeichnete Primitive (Truhe, Aktenschrank, Schreibtisch mit
  // Tagebuch, Figur mit Sprechblase fuer 'Verhoer') — im Massstab von
  // zeichneHantel()/FOLTER_GERAETE/zeichneStab(), OHNE Asset-Download (der Umgebungs-Proxy
  // laesst keine neuen Dateien durch — nur Canvas-Primitive, kein new Image()/fetch() fuer
  // Bilder)". `ispyFundortXY()` ist die EINE Umrechnung Fundort-Koordinate (0..1, aus
  // BUEHNE_ART["i-spy"].fundorte) -> Bildschirm, von bodenSchatzsuche() (Moebel) UND
  // stepSchatzsuche()/zeichneSchatzsuche() (Lauf-/Sucheziel) gemeinsam gelesen — dieselbe
  // "eine Quelle statt zweier Literale"-Regel wie showcaseBuzzerPos()/posMap bei
  // zeichneFechten() weiter oben.
  //
  // SPLIT-SCREEN (I1, Broadcast-Optik-Recherche 27.09., Abschnitt 4): `baueSchatzsuche()`
  // rechnet seit PR 1 zwei VOELLIG GETRENNTE Raeume (mineRaum/gegnerRaum, s. dortiger
  // Kopfkommentar "ARCHITEKTUR-ENTSCHEIDUNG") -- gezeichnet wurde bislang aber EIN Raum,
  // in dem beide Teams zu denselben zwoelf Moebeln liefen (I0-Befund: "das Bild behauptet
  // eine Konkurrenz um dieselbe Truhe, die es mechanisch nicht gibt"). `side` bildet
  // dieselbe normierte Fundort-Koordinate jetzt auf die HAELFTE der Leinwand ab, die zu
  // GENAU DER Seite gehoert (0..1 -> 4-46 % fuer Heim, 54-96 % fuer Gast, dieselbe Formel
  // wie im Recherche-Dokument Abschnitt 4/I1 vorgeschlagen) -- die Luecke bei 46-54 % ist
  // der Trennsteg (s. bodenSchatzsuche()). REIN GEOMETRISCH: `f`/`art.fundorte` selbst
  // bleiben unangetastet, kein Einfluss auf ispyBesterWeg()/ispySeiteTick()/wert().
  //
  // EINE GROSSE ARENA (Darstellungsrunde 16.11., Chris: "eine grosse Arena statt mehrerer
  // getrennter Bereiche"; Weg A aus docs/design/fable-kontakt-interaktionen-16-11.md 4.2 und
  // i-spy-offener-raum-konzept-14-10.md Abschnitt 6, "28e"): der Split-Screen ist zurueckgenommen.
  // Jeder Fundort steht EINMAL in einer durchgehenden Halle, ueber die volle Breite verteilt, und
  // wird als DOPPELMOEBEL gezeichnet (links das Fach der Heimseite, rechts das der Gastseite, je in
  // Teamfarbe, s. bodenSchatzsuche()) -- damit stimmt das Bild weiter mit der Mechanik ueberein:
  // jede Seite bespielt ihre EIGENE Truhenkopie, zwei Gegner am selben Moebel arbeiten an
  // verschiedenen Faechern. `side` wird deshalb hier nicht mehr gelesen; wo ein Laeufer steht,
  // sagt ispyStandXY() (Fach seiner Seite). Mechanik unveraendert: weiterhin zwei getrennte
  // Truhenkopien je Seite, kein Einfluss auf ispyBesterWeg()/ispySeiteTick()/wert().
  // HOEHE: H*0,27..0,76 statt H*0,18..0,84 -- in der einen Halle steht ein Fundort auch in der
  // Bildmitte, und dort haengt oben der Zug-Kasten des Bugs; unten muessen Namensschild,
  // Punkte und Zugzaehler (bis Standplatz +66 px) ueber dem Zugtabellen-Band bleiben.
  function ispyFundortXY(f){
    return {x:W*0.06+f.x*(W*0.88), y:H*0.27+f.y*(H*0.49)};
  }
  // Seitlicher Abstand eines Fachs von der Moebelmitte und Standplatz des Laeufers daneben.
  const ISPY_FACH_DX=12, ISPY_STAND_DX=31, ISPY_STAND_DY=-6;
  // STANDPLATZ AM EIGENEN FACH: Heim steht links, Gast rechts neben dem Doppelmoebel. EINE Quelle
  // fuer stepSchatzsuche() (Laufziel) und zeichneSchatzsuche() (Zielmarke). SCHUBSEN (spaeter, s.
  // fable-kontakt-interaktionen-16-11.md 4.2 Baustein 4) haengt hier an: ein Rueckstoss waere ein
  // reiner Zeichenversatz auf diesen Standplatz, kein neues Feld am Laeufer.
  function ispyStandXY(f,side){
    const p=ispyFundortXY(f);
    return {x:p.x+(side===1?1:-1)*ISPY_STAND_DX, y:p.y+ISPY_STAND_DY};
  }
  // WELCHES MOEBELSTUECK AN WELCHEM FUNDORT: die beiden Tuer-Fundorte (`bild:"tuer"`, s.
  // BUEHNE_ART["i-spy"].fundorte-Kommentar "DIE TUER IST BILD") bekommen die Tuer; die
  // beiden Tresore (stufe 3, "Mehrwege-Tresore") die grosse Truhe — ihre Sonderrolle
  // (Fortschrittsbonus, Nebenweg, hoechster Punktwert) verdient das auffaelligste Moebel im
  // Raum; die restlichen acht verteilen sich nach Raetselart: logik -> Schreibtisch mit
  // Tagebuch, verhoer -> Figur mit Sprechblase, mechanik (ohne Tuer) -> Aktenschrank. Reine
  // Ableitung aus den STATISCHEN Fundort-Daten (art.fundorte), kein rr().
  function ispyMoebelArt(f){
    if(f.bild==="tuer")return "tuer";
    if(f.stufe===3)return "truhe";
    if(f.art==="logik")return "schreibtisch";
    if(f.art==="verhoer")return "verhoer";
    return "aktenschrank";
  }
  // STERNE UEBER DEM FUNDORT (Konzept 5.1: "Stufe als Sterne ueber der Truhe (1-3), wie
  // Takeshis fallenStufe") — wortgleiches Glyphen-Muster wie zeichneTakeshiRoute()s
  // "★".repeat(st), kein Emoji, reiner Text-Glyph wie ueberall sonst im Motor.
  // `px` (Doppelmoebel, 16.11.): kleinere Schrift, damit zwei Sternreihen nebeneinander passen.
  function ispySterne(cx,cy,stufe,px){
    setzeFont(ctx,"700 "+(px||9)+"px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
    ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    ctx.fillText("★".repeat(Math.max(1,Math.min(3,stufe||1))),cx,cy);
  }
  // FUNDORT-BADGE (28c/d, Task #129 Punkt 28, Chris 13.10.: "Für den Zuschauer sollte
  // erkennbar sein, wo die fettesten Hinweise sind ... und man müsste erkennen welcher Main
  // Skill benötigt wird"). Reine Referenzdaten-Anzeige — liest NUR `f`/ISPY_SKILL_KUERZEL/
  // ISPY_PUNKTWERT (statische Konstanten, s. deren Kopfkommentare), nie `u.runden`/`rr()`.
  // Das ist die "dramatische Ironie" aus dem Konzept: der Zuschauer sieht, was eine Truhe
  // BRAUCHT und WERT ist, bevor irgendjemand sie erreicht — nicht, wer sie knacken wird.
  // STERNE (ispySterne, direkt darueber) zeigen bereits die Stufe/den Ertrag (1★=10,
  // 2★=60, 3★=60 ueber ISPY_PUNKTWERT, s. dessen Kopfkommentar) — dieses Badge ergaenzt nur
  // den fehlenden zweiten Teil von Chris' Wunsch: WELCHER Sub-Skill. Zweite, kleinere Zeile
  // nur fuer die beiden Mehrwege-Tresore (`f.neben`, Konzept 1.6): der Nebenweg-Skill in
  // gedaempfter Farbe — "geht auch, zahlt aber weniger" (ISPY_NEBENWEG_PUNKTFAKTOR), nicht
  // gleichwertig zum Primaerweg, deshalb bewusst kleiner/stumpfer statt gleich groß.
  function ispyFundortBadge(cx,cy,f,stufeAnzeige){
    const primaerSkill=ISPY_RAETSEL_SUBSKILL[f.art];
    const primaerKuerzel=ISPY_SKILL_KUERZEL[primaerSkill]||primaerSkill||"?";
    const wert=ISPY_PUNKTWERT[stufeAnzeige||f.stufe]||ISPY_PUNKTWERT[1];
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    setzeFont(ctx,"700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
    ctx.fillStyle="rgba(232,226,208,.88)";
    ctx.fillText(primaerKuerzel+" · "+wert,cx,cy);
    if(f.neben){
      const nebenKuerzel=ISPY_SKILL_KUERZEL[f.neben]||f.neben;
      setzeFont(ctx,"700 5.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.fillStyle="rgba(190,180,150,.62)";
      ctx.fillText("o. "+nebenKuerzel,cx,cy+7);
    }
    ctx.restore();
  }
  // SPRECHBLASE (28a, Q8, Task #129 Punkt 28, Chris 13.10.: "wie so sprechblasen
  // verschiedene Icons hat um zu sehen was der Spieler gerade denkt und tun will"). Erster
  // Einsatz des in `fable-konzept-chris-feedback-13-10.md` Abschnitt 3.8 (Q8) skizzierten
  // Bausteins — hier bewusst NUR fuer I-Spy verdrahtet (Klasse A, diese PR), nicht als
  // cross-Chassis-Baustein ausgerollt (das bliebe einer spaeteren, eigenen Runde fuer
  // Breaking/Climbing/Battlefield vorbehalten, s. Konzept). Reine Praesentation: liest
  // ausschliesslich bereits vorhandene viz*-Felder, schreibt nichts zurueck, kein rr().
  // Kleine Pille mit Zeiger nach unten (Richtung Kopf), Text/Glyph zentriert.
  function ispySprechblase(cx,cy,text,farbe){
    ctx.save();
    setzeFont(ctx,"700 7px 'RaniraSeason',Georgia,'Times New Roman',serif");
    const tw=ctx.measureText(text).width;
    const w=Math.max(14,tw+7), h=11;
    const bx=cx-w/2, by=cy-h/2;
    ctx.fillStyle="rgba(10,8,5,.82)"; ctx.strokeStyle=farbe; ctx.lineWidth=1;
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(bx,by,w,h,3); else ctx.rect(bx,by,w,h);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx-3,by+h-0.5); ctx.lineTo(cx,by+h+4); ctx.lineTo(cx+3,by+h-0.5); ctx.closePath();
    ctx.fillStyle="rgba(10,8,5,.82)"; ctx.fill();
    ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(text,cx,cy+0.5);
    ctx.restore();
  }
  // FUeNF MOeBEL-PRIMITIVE, ~18-30px, im selben Massstab wie zeichneHantel()/FOLTER_GERAETE
  // (s. Kopfkommentar dort: "zehn Geraete als einfache Primitive ZEICHNEN, im selben
  // Massstab wie die vorhandenen Requisiten"). Jede Funktion arbeitet in einem bereits
  // verschobenen Frame (Ursprung = Fundort-Mittelpunkt) — dasselbe FOLTER_GERAETE-Muster.
  function ispyZeichneTruhe(c){
    c.fillStyle="#5a3d22"; c.fillRect(-13,-8,26,14);
    c.strokeStyle="#2c1f12"; c.lineWidth=1.2; c.strokeRect(-13,-8,26,14);
    c.fillStyle="#7a5530"; c.beginPath();
    c.moveTo(-13,-8); c.quadraticCurveTo(0,-20,13,-8); c.closePath(); c.fill();
    c.strokeStyle="#2c1f12"; c.stroke();
    c.fillStyle="#f2d75a"; c.beginPath(); c.arc(0,-1,2.4,0,Math.PI*2); c.fill();
    c.strokeStyle="#8a6a3a"; c.lineWidth=1;
    c.beginPath(); c.moveTo(-13,-2); c.lineTo(13,-2); c.stroke();
  }
  function ispyZeichneAktenschrank(c){
    c.fillStyle="#57606e"; c.fillRect(-10,-20,20,20);
    c.strokeStyle="#2c313a"; c.lineWidth=1; c.strokeRect(-10,-20,20,20);
    for(let i=0;i<3;i++){
      const dy=-16+i*6.2;
      c.strokeStyle="#2c313a"; c.beginPath(); c.moveTo(-10,dy+5.4); c.lineTo(10,dy+5.4); c.stroke();
      c.fillStyle="#8a93a3"; c.fillRect(-2.5,dy+1.6,5,1.6);
    }
  }
  function ispyZeichneSchreibtisch(c){
    c.fillStyle="#6b4a2e"; c.fillRect(-15,-3,30,7);
    c.strokeStyle="#3a2a1a"; c.lineWidth=1; c.strokeRect(-15,-3,30,7);
    c.fillRect(-13,4,3,7); c.fillRect(10,4,3,7);
    // TAGEBUCH, aufgeschlagen, mittig auf der Tischplatte.
    c.save(); c.translate(0,-3);
    c.fillStyle="#e8e2d0"; c.beginPath();
    c.moveTo(-7,0); c.lineTo(0,-2); c.lineTo(7,0); c.lineTo(7,3); c.lineTo(0,1); c.lineTo(-7,3);
    c.closePath(); c.fill();
    c.strokeStyle="#b9ae9c"; c.lineWidth=0.6; c.beginPath(); c.moveTo(0,-2); c.lineTo(0,1); c.stroke();
    c.restore();
  }
  function ispyZeichneVerhoer(c){
    // Kleine stehende Figur (Kopf + Rumpf, wie eine Miniatur des Standardkoerpers) plus
    // Sprechblase mit "?" — die "Verhoer"-Fundort-Szene aus dem Konzept.
    c.fillStyle="#caa06a"; c.beginPath(); c.arc(0,-14,3.2,0,Math.PI*2); c.fill();
    c.fillStyle="#3a4a5a"; c.beginPath();
    c.moveTo(-4,-2); c.lineTo(4,-2); c.lineTo(3,-10); c.lineTo(-3,-10); c.closePath(); c.fill();
    c.fillStyle="#e8e2d0"; c.strokeStyle="#8a8578"; c.lineWidth=0.8;
    c.beginPath(); c.ellipse(9,-19,7,5,0,0,Math.PI*2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(4,-16); c.lineTo(2,-12); c.lineTo(6,-15); c.closePath(); c.fill(); c.stroke();
    c.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; c.fillStyle="#3a2a1a";
    c.textAlign="center"; c.textBaseline="alphabetic"; c.fillText("?",9,-17);
  }
  function ispyZeichneTuer(c){
    c.fillStyle="#3a2a1a"; c.fillRect(-9,-30,18,30);
    c.strokeStyle="#1a1008"; c.lineWidth=1.4; c.strokeRect(-9,-30,18,30);
    c.strokeStyle="#5a4028"; c.lineWidth=1; c.strokeRect(-6,-27,12,24);
    c.fillStyle="#8a93a3"; c.beginPath(); c.arc(5,-15,1.6,0,Math.PI*2); c.fill();
  }
  const ISPY_MOEBEL={
    truhe:       ispyZeichneTruhe,
    aktenschrank:ispyZeichneAktenschrank,
    schreibtisch:ispyZeichneSchreibtisch,
    verhoer:     ispyZeichneVerhoer,
    tuer:        ispyZeichneTuer,
  };
  // KEIN eigener Publikums-Loop (wie bodenWettessen() — TON_KATALOG["i-spy"] ist PR 4, s.
  // Konzept 5.4/Bauplan "NICHT bauen fuer PR 3") — muss aber, wie jeder eigene Boden,
  // saemtliche Loops der Buehnen VOR I-Spy abschalten, falls wir GERADE von einer von ihnen
  // herkommen.
  // PUBLIKUMS-/RAUM-LOOP (PR 4, TON_KATALOG["i-spy"].publikum, Konzept 5.4 "raum"): dasselbe
  // Start/Stop-Flaggen-Muster wie hebenPublikumAn/schachPublikumAn/eiskunstlaufPublikumAn/
  // showcasePublikumAn -- reines Praesentations-Bookkeeping, s. reset() (N1-Fix) fuer den
  // Rueckstell-Zwang beim naechsten I-Spy-Spiel derselben Session.
  let ispyRaumAn=false;
  // FUEHRUNG IM BILD (I5, Broadcast-Optik-Recherche 27.09., Abschnitt 4/I5): dieselbe
  // Ablesung wie kuerEisFuehrung() (Eiskunstlauf)/showcaseFuehrung() -- Summe der bereits
  // enthuellten Punkte je Seite (`u.summe`, von stepBuehne() fuer ALLE Buehnen-Disziplinen
  // gleich gefuehrt, s. dortiges `u.summe+=r.punkte`), null solange niemand gepunktet hat.
  // Reine Ableseung, kein rr(), keine neue Formel -- genutzt vom Trennsteg-Tauzieh-Marker
  // und dem Raumrahmen in bodenSchatzsuche() unten.
  function ispyFuehrung(){
    const heim=TEILNEHMER.filter(u=>u.side===0).reduce((s,u)=>s+(u.summe||0),0);
    const gast=TEILNEHMER.filter(u=>u.side===1).reduce((s,u)=>s+(u.summe||0),0);
    if(heim===0&&gast===0)return null;
    return {side:heim>=gast?0:1, heim, gast};
  }
  // FUEHRUNGSSEITE MIT NACHTRAEGLICHEM DELTA (I6, Broadcast-Optik-Recherche 27.09.,
  // Abschnitt 4/I6): dieselbe Ablesung wie ispyFuehrung(), aber mit `heimDelta`/`gastDelta`
  // auf die aktuellen Summen aufaddiert -- nur um in stepBuehne() (s. dortiger
  // schatzsuche-Zweig) die Seite VOR einer einzelnen, gerade enthuellten Runde zu lesen
  // (Aufrufer zieht dort `r.punkte` wieder ab), ohne eine zweite Kopie der Summenbildung zu
  // brauchen. Reine Ableseung, kein rr(), keine neue Formel.
  function ispyFuehrungMit(heimDelta,gastDelta){
    const heim=TEILNEHMER.filter(u=>u.side===0).reduce((s,u)=>s+(u.summe||0),0)+heimDelta;
    const gast=TEILNEHMER.filter(u=>u.side===1).reduce((s,u)=>s+(u.summe||0),0)+gastDelta;
    if(heim===0&&gast===0)return null;
    return heim>=gast?0:1;
  }
  // TRENNSTEG-FUEHRUNGSANZEIGE (I5): dasselbe Bandenlicht-Muster wie eisBandeSide/-Seit
  // bzw. showcaseSaumSide/-Seit -- merkt sich, welche Seite zuletzt fuehrte und seit wann,
  // fuer die kurze Ueberblendung beim Wechsel. N1-Reset s. reset() unten.
  let ispySaumSide=null, ispySaumSeit=-999;
  // ZUG-UHR-ALARM (I2, Broadcast-Optik-Recherche 27.09., Abschnitt 4): dasselbe N1-Muster
  // wie ispyRaumAn direkt darueber -- ohne den Reset (s. renderReset()) wuerde der Alarmton
  // beim zweiten I-Spy-Spiel derselben Sitzung nie wieder feuern, weil das Flag noch auf
  // "schon alarmiert" vom vorigen Spiel stuende. Reines Praesentations-Bookkeeping, kein
  // Einfluss auf rr()/wert()/Rangtreue -- aktualisiereIspyHud() (s.u.) ist reines Lesen von
  // buehneZeiger/buehneAkt/TEILNEHMER, schreibt ausser diesem einen Flag nichts zurueck.
  let ispyLetzterZugAlarmiert=false;
  // Raum-Ton an, fremde Buehnen-Schleifen aus: gemeinsam fuer die flache Halle und die Iso-Halle (46-15).
  function ispyRaumTon(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(!ispyRaumAn){ tonLoopStart("i-spy"); ispyRaumAn=true; }
  }
  function bodenSchatzsuche(){
    ispyHalleAnwenden();
    ispyRaumTon();

    const art=BB();
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): beide Raeume als
    // Draufsicht aus der PixelLab-Szene (Garten, Hof, Halle), ohne deren Demo-Truhen. Ersetzt Verlauf,
    // Dielen, Buecherregale und Lichtinseln; Fuehrungs-Leuchten, Tauzieh-Marker und Fundorte zeichnet der Motor weiter.
    if(!kulisseZeichnen()){
    // GRUNDFLAECHE: dunkler Holz-/Steinboden statt bodenBuehne()s violettem Podest.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#241c14"); g.addColorStop(1,"#100c08");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    // DIELEN, quer durchs Bild — derselbe "duenne helle Streifen"-Trick wie
    // bodenWettessen()s karierter Tischdecke, hier als Holzdielen.
    ctx.strokeStyle="rgba(0,0,0,.25)"; ctx.lineWidth=1;
    for(let i=1;i<10;i++){
      const dy=i*H/10; ctx.beginPath(); ctx.moveTo(0,dy); ctx.lineTo(W,dy); ctx.stroke();
    }

    // WANDREGALE AM RAND, oben und unten — eine dunkle Bandzone mit Buchruecken-Andeutung
    // (dieselbe "Reihe kleiner Rechtecke"-Idee wie bodenShowcase()s Rampenlicht-LEDs).
    [0,1].forEach(kante=>{
      const y0=kante?H*0.90:0, bandH=H*0.10;
      ctx.fillStyle="#1a130d"; ctx.fillRect(0,y0,W,bandH);
      for(let i=0;i<24;i++){
        const bx=(i+0.5)*W/24, bh=bandH*(0.5+((i*53)%7)/14);
        const by=kante?y0+bandH-bh:y0;
        ctx.fillStyle=["#5a3d22","#3a5040","#4a3550","#3a3a5a"][i%4];
        ctx.fillRect(bx-3,by,6,bh);
      }
    });

    // WARMES LAMPENLICHT als radiale Verlaeufe — unregelmaessig verteilt statt der drei
    // symmetrischen Scheinwerferkegel aus bodenBuehne(), damit es nach Zimmer statt nach
    // Buehne aussieht.
    [[0.22,0.30],[0.72,0.22],[0.46,0.72],[0.90,0.68]].forEach(([lx,ly])=>{
      const x=W*lx, y=H*ly;
      const s=ctx.createRadialGradient(x,y,4,x,y,W*0.18);
      s.addColorStop(0,"rgba(255,214,150,.16)"); s.addColorStop(1,"rgba(255,214,150,0)");
      ctx.fillStyle=s; ctx.beginPath(); ctx.arc(x,y,W*0.18,0,Math.PI*2); ctx.fill();
    });

    }

    // KEIN TRENNSTEG MEHR (Darstellungsrunde 16.11., "eine grosse Arena", s. ispyFundortXY()):
    // der schwarze Steg bei W*0,465..0,535 und der Raumrahmen der fuehrenden Haelfte sind weg,
    // die Kulisse ist eine durchgehende Halle (scripts/baue-kulisse-buehnen.py baue_ispy()).
    //
    // FUEHRUNG IM BILD (I5, Broadcast-Optik-Recherche 27.09., Abschnitt 4/I5), auf die eine
    // Halle umgestellt: statt den Rahmen einer Raumhaelfte leuchtet jetzt die AUSSENWAND, an der
    // die fuehrende Seite startet (Heim links, Gast rechts, s. ispyHeimatXY()) -- dezent, beim
    // Fuehrungswechsel 1,4 s lang voll (dieselbe Ueberblendung wie showcaseFuehrung()/bodenEis()).
    // Der Tauzieh-Marker sitzt als kurzer Balken oben in der Hallenmitte und wandert mit dem
    // Vorsprung zur Seite des Fuehrenden. Reine Ablesung von u.summe (ispyFuehrung()).
    const fuehrung=ispyFuehrung();
    if(fuehrung){
      if(ispySaumSide!==fuehrung.side){ ispySaumSide=fuehrung.side; ispySaumSeit=buehneT; }
      const voll=Math.max(0,Math.min(1,1-(buehneT-ispySaumSeit)/1.4));
      const farbe=fuehrung.side===0?css("--home"):css("--away");
      const gesamt=fuehrung.heim+fuehrung.gast;
      const verhaeltnis=gesamt>0?Math.abs(fuehrung.heim-fuehrung.gast)/gesamt:0;
      const breite=14+voll*10, x0=fuehrung.side===0?0:W-breite;
      const wand=ctx.createLinearGradient(fuehrung.side===0?0:W,0,fuehrung.side===0?breite:W-breite,0);
      wand.addColorStop(0,farbe); wand.addColorStop(1,"rgba(0,0,0,0)");
      ctx.globalAlpha=0.30+0.45*voll; ctx.fillStyle=wand; ctx.fillRect(x0,0,breite,H);
      // TAUZIEH-MARKER: Schiene W*0,44..0,56 knapp unter der Rueckwand, Knopf in Teamfarbe.
      // Opus-Review #1533: unter dem Spiel-Anzeige-Band (hudBandUnten, PR #1526), sonst liegt der Knopf hinter dem Bug.
      const schieneY=Math.max(H*0.115,hudBandUnten()+8), spanne=W*0.06;
      const markerX=W*0.5+(fuehrung.side===0?-1:1)*spanne*Math.min(1,verhaeltnis*3);
      ctx.globalAlpha=0.55; ctx.fillStyle="rgba(8,6,4,.7)";
      ctx.fillRect(W*0.5-spanne,schieneY-1.5,spanne*2,3);
      ctx.globalAlpha=0.7+0.3*voll; ctx.fillStyle=farbe;
      ctx.beginPath(); ctx.arc(markerX,schieneY,3.5+voll*1.5,0,Math.PI*2); ctx.fill();
      ctx.globalAlpha=1;
    }

    // ZWOELF FUNDORTE, aus BUEHNE_ART["i-spy"].fundorte — reine Referenzdaten, kein rr().
    // GEZEICHNET wird an der Koordinate aus ISPY_VISUELLES_LAYOUT (s. Kommentar bei
    // ISPY_LAYOUT_VARIANTEN), falls baueSchatzsuche() diesem Spiel schon eine Karte
    // zugewiesen hat — sonst (Sicht-QA vor dem ersten Tick) Fallback auf f.x/f.y selbst.
    //
    // DOPPELMOEBEL (16.11., s. ispyFundortXY()): jeder Fundort steht EINMAL in der Halle, mit
    // ZWEI Faechern nebeneinander -- links das der Heimseite, rechts das der Gastseite, je auf
    // einem Sockel in Teamfarbe. Jedes Fach zeigt den Stand SEINER Seite: `ispyRaumZustand(seite)`
    // (nur bereits enthuellte u.runden[], Spoiler-Regel wie ispyTickerZeile()) liefert die
    // zuletzt gesehene Stufe (Sterne ueber dem Fach), den Ausgang (offene Truhe bzw. gedimmtes
    // Moebel) und die Fehlserie (Glut, I4). `ISPY_RAUM_AKTIV[seite]` bestimmt, aus WELCHEM der
    // drei Raeume das Fach seine Art nimmt (Archiv/Werkstatt/Salon koennen je Seite verschieden
    // sein, s. "I-SPY: DREI RAEUME" bei BUEHNE_ART); Stufe und Koordinate je Index sind ueber
    // alle drei Raeume gleich. Jedes Fach zeigt ein PixelLab-Requisit (ispyZeichneMoebelBild(),
    // 17.11.); die Primitive bleiben nur der Rueckfall, falls ein Bild fehlt.
    if(art.fundorte){
      const raeume=[0,1].map(s=>ISPY_RAEUME[ISPY_RAUM_AKTIV[s]]||art.fundorte);
      const zustaende=[0,1].map(s=>ispyRaumZustand(s));
      const teamFarbe=[css("--home"),css("--away")];
      raeume[0].forEach((f0,idx)=>{
        const vis=(ISPY_VISUELLES_LAYOUT&&ISPY_VISUELLES_LAYOUT[idx])||f0;
        const p=ispyFundortXY(vis);
        // gemeinsamer Bodenschatten unter beiden Faechern
        ctx.fillStyle="rgba(0,0,0,.32)";
        ctx.beginPath(); ctx.ellipse(p.x,p.y+8,ISPY_FACH_DX+16,6,0,0,Math.PI*2); ctx.fill();
        const stufen=[0,1].map(s=>{ const z=zustaende[s].get(idx); return z?z.stufe:raeume[s][idx].stufe; });
        [0,1].forEach(seite=>{
          const f=raeume[seite][idx]||f0;
          const z=zustaende[seite].get(idx);
          const fx=p.x+(seite===0?-1:1)*ISPY_FACH_DX;
          // ANGEBROCHENE FAECHER GLUEHEN NACH (I4): waechst mit z.fehlserie, gedeckelt wie die
          // Mechanik selbst (ISPY_FORTSCHRITT_DECKEL/-SCHRITT).
          // KNACK-MOTOR V2: die Glut folgt dem echten Balkenstand der Truhe (z.fortschritt).
          if(z&&!z.offen&&(z.fortschritt!=null?z.fortschritt>0:z.fehlserie>0)){
            const stufenN=ISPY_FORTSCHRITT_DECKEL/ISPY_FORTSCHRITT_SCHRITT;
            const glutStaerke=z.fortschritt!=null?Math.min(1,z.fortschritt):Math.min(z.fehlserie,stufenN)/stufenN;
            const glut=ctx.createRadialGradient(fx,p.y-6,2,fx,p.y-6,18);
            glut.addColorStop(0,"rgba(255,110,60,"+(0.12+0.24*glutStaerke).toFixed(2)+")");
            glut.addColorStop(1,"rgba(255,110,60,0)");
            ctx.fillStyle=glut; ctx.beginPath(); ctx.arc(fx,p.y-6,18,0,Math.PI*2); ctx.fill();
          }
          // SOCKEL IN TEAMFARBE: wem dieses Fach gehoert.
          ctx.save();
          ctx.globalAlpha=0.55; ctx.fillStyle=teamFarbe[seite];
          ctx.beginPath(); ctx.ellipse(fx,p.y+7,11,3.6,0,0,Math.PI*2); ctx.fill();
          ctx.globalAlpha=1;
          ctx.translate(fx,p.y); ctx.scale(0.74,0.74);
          const moebel=ispyMoebelArt(f);
          const offen=!!(z&&z.offen);
          if(!ispyZeichneMoebelBild(ctx,moebel,stufen[seite],offen)){
            if(offen)ctx.globalAlpha=0.5;
            (ISPY_MOEBEL[moebel]||ispyZeichneTruhe)(ctx);
            ctx.globalAlpha=1;
          }
          // RISS am angebrochenen Fach (Konzept 5.1), statt der frueheren Textzeile darunter.
          if(z&&!z.offen){
            ctx.strokeStyle="rgba(255,120,90,.95)"; ctx.lineWidth=1.6;
            ctx.beginPath(); ctx.moveTo(-3,-14); ctx.lineTo(1,-8); ctx.lineTo(-2,-5); ctx.lineTo(3,1); ctx.stroke();
          }
          ctx.restore();
          ispySterne(fx,p.y-22,stufen[seite],6.5);
        });
        // 28c/d: Skill+Punktwert-Badge ueber dem Doppelmoebel. Gleiche Art auf beiden Seiten
        // (der Normalfall) -> ein gemeinsames Badge; verschiedene Raeume mit verschiedener Art
        // an diesem Index -> je Fach ein Kuerzel in Teamfarbe.
        const f1=raeume[1][idx]||f0;
        if(f0.art===f1.art&&stufen[0]===stufen[1]) ispyFundortBadge(p.x,p.y-32,f0,stufen[0]);
        else [0,1].forEach(seite=>{
          const f=seite===0?f0:f1;
          const sk=ISPY_RAETSEL_SUBSKILL[f.art];
          setzeFont(ctx,"700 6px 'RaniraSeason',Georgia,'Times New Roman',serif");
          ctx.fillStyle=teamFarbe[seite];
          ctx.textAlign="center"; ctx.textBaseline="alphabetic";
          ctx.fillText(ISPY_SKILL_KUERZEL[sk]||sk||"?",p.x+(seite===0?-1:1)*(ISPY_FACH_DX+4),p.y-32);
        });
      });
    }
  }
  // MOEBEL-REQUISITEN (16.11. Truhen, 17.11. alle Moebel): jedes Fach zeigt ein PixelLab-Requisit
  // aus public/sprites/arena/ statt eines Primitivs. Truhe (Tresor): truhe_<stufe>_zu/_offen (seit
  // der Requisiten-Runde vorhanden; truhe_2_zu/truhe_3_offen am 17.11. sauber neu freigestellt, der
  // fruehere Quellausschnitt ist deshalb entfallen). Schreibtisch und Aktenschrank haben einen
  // eigenen durchsuchten Zustand; Verhoerstuhl (keine Figur mehr, s. CLAUDE.md "keine neuen
  // Charaktere") und Tuer werden im Ergebnis wie bisher die Primitive abgedimmt. Auftraege und
  // Kandidaten: scripts/pixellab-requisiten.py (ispy_*). Fehlt das Bild (Headless, Ladefehler),
  // false -> der Aufrufer zeichnet das Primitiv. Reine Anzeige, liest nur moebel/stufe/offen.
  const ISPY_MOEBEL_BILD={
    schreibtisch:["ispy_schreibtisch","ispy_schreibtisch_durchsucht"],
    aktenschrank:["ispy_aktenschrank","ispy_aktenschrank_offen"],
    verhoer:     ["ispy_verhoerstuhl",null],
    tuer:        ["ispy_tuer",null],
  };
  function ispyZeichneMoebelBild(c,moebel,stufe,offen){
    let name, dimmen=false;
    if(moebel==="truhe") name="truhe_"+Math.max(1,Math.min(3,stufe||1))+"_"+(offen?"offen":"zu");
    else {
      const paar=ISPY_MOEBEL_BILD[moebel];
      if(!paar)return false;
      name=(offen&&paar[1])||paar[0];
      dimmen=offen&&!paar[1];
    }
    if(!aDa(name))return false;
    const im=aBild[name];
    const glatt=c.imageSmoothingEnabled; c.imageSmoothingEnabled=false;
    const alpha=c.globalAlpha; if(dimmen)c.globalAlpha=alpha*0.5;
    c.drawImage(im,-im.naturalWidth/2,8-im.naturalHeight);
    c.globalAlpha=alpha; c.imageSmoothingEnabled=glatt;
    return true;
  }
  // TRUHENZUSTAND EINER EINZELNEN SEITE (I1, s. bodenSchatzsuche()-Kommentar oben): fuer
  // jeden Fundort-Index der zuletzt (hoechster Zug-Index) enthuellte Zug DIESER Seite, der
  // diesen Fundort getroffen hat -- `ri<=u.aktuell` ist exakt die Spoiler-Grenze, die
  // ispyTickerZeile()/WERTUNG_CHASSIS auch sonst einhalten. `art==null`-Zuege (kein Ziel
  // diesen Tick) haben kein `r.fundort` und werden dabei uebersprungen. Reiner Leser,
  // schreibt nichts auf `u`/`t`/`u.runden` zurueck.
  // FEHLSERIE (I4, Broadcast-Optik-Recherche 27.09., Abschnitt 4/I4 "angebrochene Truhen
  // gluehen nach"): wie viele ENTHUELLTE Fehlschlaege in Folge zuletzt an diesem Fundort
  // standen -- dieselbe Groesse, die ISPY_FORTSCHRITT_SCHRITT/-DECKEL mechanisch am Fundort
  // selbst fuehren (t.fortschritt, s. Kommentar dort), hier NUR aus den bereits enthuellten
  // `u.runden[]` zurueckgerechnet (Spoiler-Regel wie ueberall in dieser Funktion). Ein
  // Erfolg setzt die Serie auf 0 zurueck (die Truhe ist danach neu/nachgefuellt und traegt
  // keinen alten Fortschritt mehr). `ri<bisher.ri`-Reihenfolge ist dieselbe Naeherung wie
  // beim Rest dieser Funktion (mehrere Detektive derselben Seite vergleichen ihre eigenen
  // Zugindizes, nicht eine globale Tick-Uhr) -- fuer eine rein kosmetische Gluteinstufung
  // (I4: gedeckelt bei ISPY_FORTSCHRITT_DECKEL, also ohnehin nur 0/1/2 Stufen) reicht das.
  function ispyRaumZustand(seite){
    const zustand=new Map();
    const art=BB();
    for(const u of TEILNEHMER){
      if(u.side!==seite||!u.runden)continue;
      const bisAktuell=Math.min(u.aktuell,u.runden.length-1);
      // ZWEI HALLEN (01.12.): nur die Zuege der gezeigten Halle (jede Halle hat eigene Truhen).
      const ab=bnBloecke(art)>1?ispyAnzeigeBlock*art.blockN:0;
      for(let ri=ab;ri<=bisAktuell;ri++){
        const r=u.runden[ri];
        if(!r||r.fundort==null)continue;
        const bisher=zustand.get(r.fundort);
        if(!bisher||bisher.ri<ri){
          const offen=r.ereignis===art.erfolgWort;
          const fehlserie=offen?0:((bisher&&!bisher.offen)?bisher.fehlserie+1:1);
          zustand.set(r.fundort,{ri,stufe:r.stufe,offen,fehlserie,fortschritt:offen?0:(r.fn??null)});
        }
      }
    }
    return zustand;
  }

