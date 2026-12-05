  // ================== TEAM-FEIER: PUBLIKUM UND FEIERMOMENTE (Baukasten, Phase 1, 30.09.) ==================
  // docs/design/team-publikum-feiermomente-konzept-30-09.md, Abschnitt 2.1-2.5. Chris' Idee:
  // die ungenutzten Teammitglieder stehen als Publikum im Bild und feiern mit (Huepfer,
  // Konfetti in Teamfarbe, bei grossen Momenten Lichtblitz und Bildwackeln). EIN Baukasten,
  // duenne Adapter je Disziplin -- jede Disziplin liefert nur, WER Publikum ist und WO der
  // Ausloeser faellt. Phase 1: Gewichtheben (hebenFeierAmUrteil/zeichneHeben) und Breaking
  // (stepBuehne-Bruch/zeichneBreaking).
  //
  // HARTER VERTRAG (Klasse A/A*, Konzept Abschnitt 4): REINE ANZEIGE. Kein rr(), kein
  // Math.random(), kein Schreibzugriff auf u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/u.pos/u.v/buehneAkt/buehneZeiger/done -- und ueberhaupt auf kein Feld an `u` (die
  // Jubelpose geht ueber ein Stellvertreter-Objekt an zeichneSprite(), s. teamFeierSpriteArg).
  // teamFeierAusloesen() kehrt bei `stumm` SOFORT zurueck. KORRIGIERT (13.10., Task #101 --
  // die fruehere Fassung dieses Kommentars behauptete, `stumm` stehe "fuer jede Rangtreue-/
  // Pp-Messung"; nachgemessen stimmt das nur fuer EINEN von vier Chassis): gesetzt wird es an
  // GENAU vier Stellen -- stepSimStumm() (die Kampf/TDM-Variante von MOTOREN[...].lauf()),
  // bahnLauf() (Alternativ-Rechner/Opus-Plansonde), staffelPaarProbe() (O7-Sonde) und
  // spieleBahn() (Produktions-Resolve ueber lib/battle/arena-headless-runner.ts, Playwright
  // ohne Zuschauer). disziplinProbe()/einflussVon() -- die Funktionen HINTER miss-alle-
  // disziplinen.mjs/messe-arena-einfluss.mjs -- setzen `stumm` NICHT selbst: fuer Buehne/
  // Bahn-Disziplinen ruft MOTOREN[bd].lauf() dort stepBuehne()/stepSpurt() direkt, ohne
  // stepSimStumm dazwischen. Nachgemessen (Playwright-Sonde gegen disziplinProbe): waehrend
  // einer echten gewichtheben-/breaking-/staffel-Messung feuert teamFeierAusloesen() TATSAECHLICH
  // ungemutet (173/30/36 Aufrufe in je drei Spielen, keiner davon stumm). Das ist trotzdem
  // folgenlos fuer rho/Pp -- nicht wegen `stumm`, sondern strukturell: dieses Modul liest/
  // schreibt ausschliesslich `teamFeiern` (oben), nie rr()/Math.random()/u.*/wert() (s. HARTER
  // VERTRAG oben). Wo `stumm` wirklich true ist (die vier Stellen oben), ist `teamFeiern`
  // leer und jede Zeichen-/Haltungsfunktion unten bei leerer Liste ein No-Op (Huepfer 0, keine
  // Effekte, kein Wackeln) -- das bleibt richtig, nur eben nicht fuer disziplinProbe/einflussVon.
  //
  // UHR = jetztMs() (Befund B3): buehneT friert bei `done` ein und ist ueber ZEIT_DEHNUNG
  // gedehnt; jetztMs() zaehlt echte Millisekunden und ist im Sonden-Modus an sondenSimMs
  // gekoppelt (pixelstabil, s. pruefe-sonden-modus-determinismus.mjs). Streuung
  // ausschliesslich ueber cypherHash().
  //
  // ENDSTAND-NACHLAUF (Konzept 2.6) IST SEIT 07.10. GEBAUT (Klasse T, von Chris freigegeben,
  // s. Block "SENDUNGSRAHMEN-TAKTUNG" vor loop()): beim ersten done-Frame loest
  // endstandVormerken() die Stufe "finale" fuer den Sieger aus, das Endstand-Overlay kommt
  // erst 3,5 s spaeter -- genau die Dauer der Stufe. Mit abgeschaltetem Nachlauf
  // (window.__arena.endstandNachlauf(false), Sonden) bleibt es beim alten Verhalten: kein
  // "finale", Overlay im selben Frame. window.__arena.teamFeierProbe() bleibt als
  // Screenshot-Sonde fuer jede Stufe erhalten.
  let teamFeiern=[];            // hoechstens 4 Eintraege {seite,stufe,seitMs,nr,anker,funken}
  let teamFeierNr=0;            // Saat fuer cypherHash, deterministisch je Spiel (reset())
  const TEAM_FEIER_STUFEN={
    klein: {dauer:600,  hops:1,amp:6, pose:false,konfetti:0, blitz:false,wackel:0,feuerwerk:0},
    mittel:{dauer:1200, hops:2,amp:9, pose:true, konfetti:16,blitz:false,wackel:0,feuerwerk:0},
    gross: {dauer:2400, hops:3,amp:12,pose:true, konfetti:40,blitz:true, wackel:3,feuerwerk:0},
    finale:{dauer:3500, hops:4,amp:12,pose:true, konfetti:60,blitz:true, wackel:4,feuerwerk:3}
  };
  const TEAM_FEIER_RANG=["klein","mittel","gross","finale"];
  // Teamfarben EINMAL pro Frame (Befund B5: css() ruft getComputedStyle bei jedem Aufruf) --
  // teamFeierFarbenLesen() steht am Anfang jeder Chassis-Zeichenfunktion, die das Modul nutzt.
  // Die Vorgaben sind nur der Rueckfall vor dem allerersten Frame (= die dunklen Tokens aus
  // battle-mode.css).
  let FEIER_FARBE={home:"#F2A03D",away:"#45B0C9"};
  function teamFeierFarbenLesen(){
    FEIER_FARBE={home:css("--home")||FEIER_FARBE.home,away:css("--away")||FEIER_FARBE.away};
  }
  // Teamfarbe mit Alpha als rgba(...) -- fuer Verlaeufe, die zur SELBEN Farbe transparent
  // auslaufen sollen (ein Stop auf "rgba(0,0,0,0)" zoege sonst einen dunklen Saum). Kennt
  // #rgb/#rrggbb (die Form, in der battle-mode.css die Tokens fuehrt); alles andere faellt
  // auf die Farbe selbst zurueck.
  function feierRgba(c,a){
    const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c||"");
    if(!m)return c;
    let h=m[1]; if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    const n=parseInt(h,16);
    return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+Math.max(0,Math.min(1,a)).toFixed(3)+")";
  }
  // anker: Bildschirmpunkt {x,y} (Konfetti-/Blitz-Ursprung) oder null (dann der Rueckfall der
  // Disziplin, s. `ankerVonSeite` in teamFeierEffekte()). opt.funken: Breaking-Tonalitaet
  // (Teamfarbe + Gold als Funkenregen statt Papierkonfetti, Konzept 3.2). opt.raunen: die
  // GEGENSEITE sackt auch bei einer kleinen/mittleren Feier kurz ein (teamFeierHaltung) --
  // sonst gilt das "Raunen" nur fuer gross/finale. Staffel nutzt es beim Fehlwechsel
  // (Konzept 3.3: die patzende Seite "sackt ueber `sackt`", die Gegenseite feiert klein);
  // ohne den Schalter bliebe die patzende Seite dort regungslos, weil "klein" kein Raunen kennt.
  function teamFeierAusloesen(seite,stufe,anker,opt){
    if(stumm)return;      // stepSimStumm/bahnLauf/staffelPaarProbe/spieleBahn: nie (s. Kopfkommentar oben)
    if(seite!==0&&seite!==1)return;                     // Remis/unklar: keine Feier
    if(!TEAM_FEIER_STUFEN[stufe])return;
    const jetzt=jetztMs();
    // DOSIS: eine laufende, gleich starke oder staerkere Feier derselben Seite wird nicht
    // ueberschrieben, eine schwaechere wird ersetzt. Verhindert Doppelfeuer im selben Moment.
    const rang=s=>TEAM_FEIER_RANG.indexOf(s);
    const laufend=teamFeiern.find(f=>f.seite===seite&&jetzt-f.seitMs>=0&&jetzt-f.seitMs<TEAM_FEIER_STUFEN[f.stufe].dauer);
    if(laufend&&rang(laufend.stufe)>=rang(stufe))return;
    teamFeiern=teamFeiern.filter(f=>f!==laufend);
    teamFeiern.push({seite,stufe,seitMs:jetzt,nr:++teamFeierNr,anker:anker||null,funken:!!(opt&&opt.funken),
      raunen:!!(opt&&opt.raunen)});
    if(teamFeiern.length>4)teamFeiern.shift();
  }
  // HALTUNG einer Publikumsfigur: {dy,pose,sackt}. dy<0 = Huepfer (Bildschirm-Pixel), die
  // Gegenseite einer grossen Feier "raunt" und sackt kurz ein (sackt>0, vgl. hebenDroop in
  // bodenHeben()). Befund B1: die Sprite-Uhr `t` laeuft auf der Buehne nie -- Bewegung kommt
  // deshalb als ZEICHEN-VERSATZ, nicht ueber die Gehanimation, und wirkt so auf alle drei
  // Zeichenpfade (LPC, b.reiherMech, b.vollbild; Befund B2).
  function teamFeierHaltung(u){
    let dy=0,pose=false,sackt=0;
    if(!teamFeiern.length)return {dy,pose,sackt};
    const jetzt=jetztMs();
    for(const f of teamFeiern){
      const S=TEAM_FEIER_STUFEN[f.stufe], alter=jetzt-f.seitMs;
      if(alter<0||alter>S.dauer)continue;
      if(f.seite===u.side||f.seite===u.seite){
        // leichter Phasenversatz je Figur, sonst huepft der Block wie EIN Brett
        const versatz=(cypherHash(u.id|0,f.nr)%100)/100*0.18;
        const p=Math.max(0,Math.min(1,alter/S.dauer-versatz));
        const ausklingen=1-Math.max(0,(p-0.75)/0.25);
        dy=Math.min(dy,-Math.abs(Math.sin(p*Math.PI*S.hops))*S.amp*ausklingen);
        pose=pose||(S.pose&&p>0&&p<0.85);
      } else if(f.stufe==="gross"||f.stufe==="finale"||f.raunen){
        sackt=Math.max(sackt,3*Math.max(0,1-alter/700));
      }
    }
    return {dy:dy+sackt,pose,sackt};
  }
  // JUBELPOSE (Konzept 2.2, Pose-Vorbehalt): `vizJubel` waehlt in zeichneSprite() das
  // "shoot"-Blatt (13 Bilder, urspruenglich ein Bogenschuss); `vizAniPhase=k/13` haelt
  // Bild k fest. Wirkt nur bei LPC-Figuren (Befund B2), Vollbild-Kreaturen huepfen nur.
  // null = Pose weggelassen (Konzept-Rueckfall "der Huepfer allein traegt").
  const TEAM_FEIER_JUBEL_BILD=null;
  // STELLVERTRETER statt des echten `u` (Muster parcSpriteArg in zeichneSpurt()): kein
  // Zeichenaufruf hinterlaesst ein Feld am Teilnehmer. lunge/down/vx/vy neutral, damit die
  // Bankfigur still steht und nicht die Ausfall-/Sturzpose des echten Zustands zeigt.
  // nurPose=true (Breaking-Ring): alle echten Felder bleiben, nur die Pose kommt dazu.
  function teamFeierSpriteArg(u,h,nurPose){
    const arg=nurPose?{...u}:{...u,lunge:0,down:false,vx:0,vy:0};
    if(h&&h.pose&&TEAM_FEIER_JUBEL_BILD!=null){ arg.vizJubel=true; arg.vizAniPhase=TEAM_FEIER_JUBEL_BILD/13; }
    return arg;
  }
  // TEAMBANK fuer Disziplinen ohne sichtbares Publikum. liste: TEILNEHMER-Objekte; rect:
  // {x0,x1,fussY}; skala kommt vom Aufrufer (Gewichtheben: HEBEN_BANK_SKALA=0,8 -- 0,62 aus
  // dem Konzept war auf der ~0,77-fach verkleinerten Leinwand kaum zu erkennen); extraDy:
  // zusaetzlicher Versatz (z.B. das Klatschen beim Antritt des eigenen Hebers). Muster exakt
  // wie der Breaking-Zuschauerring (Fussschatten-Ellipse, Skalierung um den Fusspunkt).
  // zeichneSprite() OHNE viertes Argument -- mit feldspiel=true haenge bei Gewichtheben an
  // jeder Bankfigur eine Hantel.
  function zeichneTeambank(liste,seite,rect,skala,extraDy){
    const c=seite===0?FEIER_FARBE.home:FEIER_FARBE.away;
    liste.forEach((u,i)=>{
      const x=rect.x0+(rect.x1-rect.x0)*(liste.length>1?i/(liste.length-1):0.5);
      const h=teamFeierHaltung(u), fussY=rect.fussY, dy=h.dy+(extraDy||0);
      ctx.fillStyle=c; ctx.globalAlpha=0.18;
      ctx.beginPath(); ctx.ellipse(x,fussY,11,4,0,0,6.2832); ctx.fill(); ctx.globalAlpha=1;
      // Der Huepfer in BILDSCHIRM-Pixeln (vor der Skalierung), damit die Amplituden aus
      // TEAM_FEIER_STUFEN unabhaengig von `skala` so hoch ausfallen wie angegeben; der
      // Schatten bleibt am Boden -- genau das macht den Sprung lesbar.
      ctx.save();
      ctx.translate(x,fussY+dy); ctx.scale(skala,skala); ctx.translate(-x,-fussY);
      zeichneSprite(ctx,teamFeierSpriteArg(u,h),x,fussY-19); // 19 = Fuss-Versatz wie in zeichneBreaking
      ctx.restore();
    });
  }
  // EFFEKTE (Konzept 2.4): Lichtblitz (gross/finale), Konfetti bzw. Funken (ab mittel),
  // Feuerwerk (nur finale). Am ENDE der Chassis-Zeichenfunktion aufrufen. ankerVonSeite(s)
  // liefert den Ursprung, wenn die Feier ohne eigenen Anker ausgeloest wurde. opt.feuerwerkAb:
  // Oberkante des Feuerwerk-Bands als Bruchteil von H (Vorgabe 0,12 -> Band 0,12-0,30 H, das
  // obere Bilddrittel aus dem Konzept). Staffel legt es tiefer, weil dort das Bahn-HUD
  // (#bahnHud, DOM) genau das obere Drittel der Leinwand bedeckt.
  function teamFeierEffekte(ankerVonSeite,opt){
    const feuerwerkAb=(opt&&opt.feuerwerkAb!=null)?opt.feuerwerkAb:0.12;
    if(!teamFeiern.length)return;
    const jetzt=jetztMs();
    for(const f of teamFeiern){
      const S=TEAM_FEIER_STUFEN[f.stufe], alter=jetzt-f.seitMs;
      if(alter<0||alter>S.dauer)continue;
      const c=f.seite===0?FEIER_FARBE.home:FEIER_FARBE.away;
      const a=f.anker||(ankerVonSeite&&ankerVonSeite(f.seite))||{x:f.seite===0?W*0.25:W*0.75,y:H*0.6};
      const tau=alter/1000;
      ctx.save();
      // LICHTBLITZ: radialer Verlauf in Teamfarbe vom Anker, Alpha 0,35 -> 0 ueber 500ms
      // (Vorbild Gold-Buzzer-Verlauf in bodenShowcase(), nur in Teamfarbe).
      if(S.blitz&&alter<500){
        const al=0.35*(1-alter/500);
        const g=ctx.createRadialGradient(a.x,a.y,0,a.x,a.y,Math.max(W,H)*0.45);
        g.addColorStop(0,feierRgba(c,al)); g.addColorStop(1,feierRgba(c,0));
        ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      }
      // KONFETTI/FUNKEN: aus dem Anker nach oben geworfen, dann fallend (keine Assets).
      // Ab 70 % der Dauer ausblenden. Wurf etwas kraeftiger als im Konzept (vx +-160 statt
      // +-140, vy 220-380 statt 180-320 px/s): mit den Konzeptwerten stieg der Wurf nur 30-100px
      // und las sich im Screenshot als kleiner Klumpen statt als "Konfetti steigt auf".
      const ausblend=Math.max(0,Math.min(1,(1-alter/S.dauer)/0.30));
      const grav=520;
      // PixelLab-Burst am Anker (17.11.): Konfetti-Wolke bzw. Funkenfaecher (Breaking), in Teamfarbe;
      // darunter bleibt jedes dritte Flugstueck des bisherigen Wurfs, damit die Feier nicht duenner wird.
      const fxKonf=zeichneFxBild(f.funken?"fx_funken":"fx_konfetti",a.x,a.y,alter/(f.funken?1200:1400),c,3);
      for(let i=0;i<S.konfetti;i++){
        if(fxKonf&&i%3!==0)continue;
        const hh=cypherHash(f.nr*7919+f.seite,i);
        const vx=(hh%321)-160, vy=220+((hh>>>9)%161);
        const x=a.x+vx*tau, y=a.y-vy*tau+0.5*grav*tau*tau;
        if(y>H+12||x<-12||x>W+12)continue;
        const wahl=(hh>>>17)%100;
        if(f.funken){
          // BREAKING: Funkenregen in Teamfarbe + Gold (#f2d75a, die Survivor-Farbe aus
          // zeichneBreaking) -- kurze Striche entlang der Flugrichtung, kein bunter Schnipsel.
          ctx.globalAlpha=ausblend;
          ctx.strokeStyle=wahl<60?c:"#f2d75a"; ctx.lineWidth=1.6; ctx.lineCap="round";
          const vyJetzt=-vy+grav*tau, k=0.028;
          ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-vx*k,y-vyJetzt*k); ctx.stroke();
        } else {
          // 65 % Teamfarbe, 20 % hellere Toenung (Teamfarbe mit Alpha 0,6), 15 % Creme --
          // es soll nach TEAMjubel aussehen, nicht nach Zufallskonfetti.
          ctx.globalAlpha=ausblend*(wahl>=65&&wahl<85?0.6:1);
          ctx.fillStyle=wahl<85?c:"#fff6d0";
          const rot=((hh>>>5)%628)/100+tau*(hh%7);
          ctx.save(); ctx.translate(x,y); ctx.rotate(rot);
          ctx.scale(Math.cos(tau*9+(hh%13)),1);            // Flattern: Schnipsel kippt um die Laengsachse
          ctx.fillRect(-2.5,-4,5,8);
          ctx.restore();
        }
      }
      ctx.globalAlpha=1;
      // FEUERWERK (nur finale): S.feuerwerk Bursts, versetzt um 0/350/700ms, im oberen
      // Bilddrittel ueber der Siegerseite. Je Burst 28 Punkte radial, erst weiss (120ms), dann
      // Teamfarbe, Ausblenden ueber 1,2s.
      for(let b=0;b<S.feuerwerk;b++){
        const bAlter=alter-b*350; if(bAlter<0||bAlter>1200)continue;
        const bt=bAlter/1000, hb=cypherHash(f.nr*104729+b,f.seite);
        const bx=Math.max(W*0.12,Math.min(W*0.88,a.x+((hb%240)-120)));
        const by=H*(feuerwerkAb+((hb>>>8)%19)/100);
        const rMax=150+(hb%60);
        // PixelLab-Burst (17.11., fx_feuerwerk, 3-fach): ersetzt die 28 Punkte, Rueckfall unten.
        if(zeichneFxBild("fx_feuerwerk",bx,by,bAlter/1200,c,3))continue;
        ctx.globalAlpha=Math.max(0,1-bAlter/1200);
        ctx.fillStyle=bAlter<120?"#ffffff":c;
        for(let i=0;i<28;i++){
          const w=i/28*6.2832, r=bt*rMax;
          const px=bx+Math.cos(w)*r, py=by+Math.sin(w)*r+0.5*260*bt*bt;
          ctx.beginPath(); ctx.arc(px,py,2,0,6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  // BILDWACKELN (Konzept 2.5) bei laufender gross/finale-Feier, abklingend ueber 350ms. Kein
  // Math.random. Das HTML-Bug wackelt nicht mit (DOM) -- gewollt, der Score bleibt lesbar.
  function teamFeierWackeln(){
    if(!teamFeiern.length)return null;
    const jetzt=jetztMs(); let dx=0,dy=0,an=false;
    for(const f of teamFeiern){
      const S=TEAM_FEIER_STUFEN[f.stufe]; if(!S.wackel)continue;
      const alter=jetzt-f.seitMs; if(alter<0||alter>350)continue;
      const abkling=Math.max(0,1-alter/350);
      dx+=S.wackel*Math.sin(alter*0.09)*abkling; dy+=S.wackel*Math.sin(alter*0.13)*abkling; an=true;
    }
    return an?{dx,dy}:null;
  }
  // Umschlag fuer die drei frueh aussteigenden Chassis-Zweige in draw(): OHNE laufende
  // Wackel-Feier ruft er die Zeichenfunktion unveraendert direkt auf (kein save/restore, also
  // Zeichen fuer Zeichen derselbe Canvas-Zustand wie vorher), nur MIT Wackeln wird sie in
  // save/translate/restore gefasst.
  function mitTeamFeierWackeln(zeichne){
    const wk=teamFeierWackeln();
    if(!wk){ zeichne(); return; }
    ctx.save(); ctx.translate(wk.dx,wk.dy); zeichne(); ctx.restore();
  }

  // ================== SHOWCASE: EIGENES BUEHNENBILD (PR S1, Konzept 17.09.) ==================
  // docs/design/showcase-talentshow-konzept-17-09.md, Abschnitt 3.3/5, "PR S1 — Buehnenbild
  // und Rampenlicht". Vorbild fuer die Motive (roter Vorhang, LED-Hype-Wall/Rampenlicht,
  // Jury-Buzzer, Publikum) ist app/foundation/discipline-stage/arena/disciplines/
  // showcase.tsx -- NICHT 1:1 uebernommen (SVG vs. Canvas-Primitiven, andere Aufloesung),
  // sondern dieselbe visuelle Sprache im Massstab von bodenHeben()/bodenEis() daneben.
  // Publikums-Loop: dasselbe Start/Stop-Flaggen-Muster wie hebenPublikumAn/
  // schachPublikumAn/eiskunstlaufPublikumAn -- tonLoopStart() ist bis TON_KATALOG.showcase
  // (PR S3) ein sicherer No-Op (Funktionskopf `if(!katalog)return`, :20981), das
  // Flaggen-Bookkeeping ist trotzdem schon jetzt richtig verdrahtet, s. reset() (N1-Fix).
  let showcasePublikumAn=false;
  // VORHANGSAUM-FUEHRUNG (S-B3, Broadcast-Optik Buehne-Auftritt 27.09.): dasselbe
  // Bandenlicht-Muster wie eisBandeSide/-Seit oben, nur fuer den Vorhangsaum -- merkt sich
  // nur, welche Seite zuletzt fuehrte und seit wann, fuer die Ueberblendung beim Wechsel.
  let showcaseSaumSide=null, showcaseSaumSeit=-999;
  // GOLDENER BUZZER (S-B5, Broadcast-Optik Buehne-Auftritt 27.09.): "hoechstens einmal je
  // Spiel" -- dieselbe modulweite Einmal-Sperre wie eisBandeSide & Co. direkt darueber,
  // MUSS deshalb in reset() auf false zurueckgesetzt werden (N1-Fix-Konvention dieser
  // Datei), sonst haette das zweite Showcase-Spiel einer Session nie wieder einen goldenen
  // Buzzer, weil die Sperre noch vom vorigen Spiel stuende.
  let showcaseGoldVergeben=false;
  // ETIKETTEN (S-F2, "Buehne-Auftritt: Etiketten und Stimmen", Paket 2, 01.10., Klasse A):
  // dasselbe "hoechstens einmal je Spiel"-Muster wie showcaseGoldVergeben direkt darueber --
  // MUSS in reset() auf false zurueckgesetzt werden (N1-Fix-Konvention), sonst wuerde das
  // zweite Showcase-Spiel einer Session nie wieder eine Ticker-Zeile fuer die Kategoriepreise
  // bekommen, weil die Sperre noch vom vorigen Spiel stuende.
  let showcaseEtikettenVergeben=false;
  // BUZZER-POSITIONEN: eigene Funktion statt Literale an zwei Stellen (bodenShowcase()
  // zeichnet das Pult, zeichneShowcase() zuendet die Reaktion darauf) -- dieselbe
  // "eine Quelle statt zweier Literale"-Regel wie posMap bei zeichneFechten().
  function showcaseBuzzerPos(i){
    const pultB=Math.min(W*0.30,220), pultX=W/2-pultB/2, pultY=H-26;
    return {x:pultX+pultB*(i+0.5)/3, y:pultY+10};
  }
  // FERTIGE ACTS (S-B3, Broadcast-Optik Buehne-Auftritt 27.09.): wer seinen ganzen Auftritt
  // schon enthuellt hat -- dieselbe Bedingung, die updateHudBuehne() fuer "fertig" ueberall
  // sonst nutzt (`u.aktuell+1>=u.runden.length`). Reine Ablesung, kein rr().
  function showcaseFertige(){
    // BUEHNE MEHR INHALT (29.11.): bei drei Auftrittsrunden zaehlt jeder, der gerade KEINE Runde mittendrin hat und mindestens
    // eine Runde gezeigt hat (Zwischenstand nach Summe); bei einem Block wie bisher nur die fertigen Acts.
    const art=BB();
    if(bnBloecke(art)>1){ const N=bnBlockN(art); return TEILNEHMER.filter(u=>u.aktuell+1>=N&&(u.aktuell+1)%N===0); }
    return TEILNEHMER.filter(u=>u.aktuell+1>=u.runden.length);
  }
  // TOP 3 BISHER (S-B3): nur FERTIGE Acts, absteigend nach u.summe -- ein noch laufender
  // oder kommender Act taucht hier nicht auf (Spoiler-Regel), er bekommt in
  // zeichneShowcaseTop3() stattdessen eine eigene "laeuft"-Zeile.
  function showcaseTop3(){
    return showcaseFertige().slice().sort((a,b)=>(b.summe||0)-(a.summe||0)).slice(0,3);
  }
  // S-F2 (Bester Act je Kategorie, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
  // nach dem Punktesieg-Etikett-Muster aus Gewichtheben, nur reine Anzeige -- der Act
  // (`u.vizAct`) ist bewusst NICHT Teil von `eig`/`wert()` (Konzept Abschnitt 4.1, actVon()-
  // Kommentar), ein Kategoriepreis darauf aendert deshalb nichts an der Wertung. Gruppiert
  // TEILNEHMER nach ihrem (bereits deterministisch gesetzten) Act, hoechste u.summe gewinnt;
  // bei Gleichstand entscheidet derselbe Hash-statt-rr()-Weg wie actVon()s eigene
  // Gleichstandsregel (cypherHash statt nacktem u.id, s. dortiger Kommentar). Liest nur
  // u.vizAct/u.summe, schreibt nichts, ruft nie rr() auf.
  function showcaseKategoriesieger(){
    const gruppen={};
    for(const u of TEILNEHMER){
      if(u.vizAct==null)continue;
      (gruppen[u.vizAct]=gruppen[u.vizAct]||[]).push(u);
    }
    const sieger={};
    for(const act in gruppen){
      const g=gruppen[act];
      let best=-Infinity, beste=[];
      for(const u of g){
        const s=u.summe||0;
        if(s>best){best=s;beste=[u];}
        else if(s===best)beste.push(u);
      }
      let actSalt=0; for(let i=0;i<act.length;i++)actSalt=(actSalt*31+act.charCodeAt(i))|0;
      sieger[act]=beste.length>1?beste[cypherHash(beste[0].id,actSalt)%beste.length]:beste[0];
    }
    return sieger;
  }
  // Alle Acts bereits enthuellt -- erst DANN steht der Kategoriepreis fest (ein frueherer
  // Zeitpunkt wuerde einen Act bevorzugen, der nur noch nicht enthuellte Konkurrenz hat,
  // und damit einen falschen Sieger zeigen, nicht bloss einen verfruehten). Dieselbe
  // Spoiler-Regel wie showcaseFertige()/showcaseTop3(), nur ueber ALLE statt der besten drei.
  function showcaseAlleFertig(){
    return TEILNEHMER.length>0 && TEILNEHMER.every(u=>u.runden&&u.aktuell+1>=u.runden.length);
  }
  // S-F3 (Jury-Spruch mit Standbezug, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
  // deterministisch aus dem Rang unter den bereits fertigen Acts (inklusive dem soeben
  // fertig gewordenen, s. Aufrufstelle in stepShowcase()), der Fehlschlagzahl und der Act-
  // Kategorie; `cypherHash(u.id, ...)` waehlt wie ueberall in dieser Datei nur noch die
  // Variante INNERHALB des einmal feststehenden Topfs, nie den Topf selbst. Liest
  // ausschliesslich u.runden/u.summe/u.vizAct (alles bereits enthuellt), schreibt nichts,
  // ruft nie rr() auf -- exakt derselbe Vertrag wie actVon().
  const SHOWCASE_JURY_SPITZE=[
    "Das war die beste Nummer des Abends — bisher.",
    "So hat heute noch niemand die Bühne verlassen.",
    "{Akt} vom Feinsten — das wird schwer zu toppen."
  ];
  const SHOWCASE_JURY_SICHER=[
    "Du hast auf Sicherheit gespielt.",
    "Sauber durchgezogen, kein einziges Risiko.",
    "Eine solide {Akt}-Nummer, ohne ein einziges Wagnis."
  ];
  const SHOWCASE_JURY_COMEBACK=[
    "Nach dem Anfang hätte ich nicht gedacht, dass du das noch drehst.",
    "Schwacher Start, starkes Ende — Respekt.",
    "{Akt} mit Schrecken begonnen, mit Applaus beendet."
  ];
  const SHOWCASE_JURY_NORMAL=[
    "Das Publikum hat gesehen, was es gesehen hat.",
    "Eine {Akt}-Nummer wie einige heute Abend.",
    "Nicht die schlechteste Nummer des Abends, aber auch nicht die beste."
  ];
  function showcaseJurySpruch(u,art){
    const fertige=showcaseFertige();
    const rang=1+fertige.filter(x=>x!==u&&(x.summe||0)>(u.summe||0)).length;
    // BUEHNE MEHR INHALT (29.11.): nur die bereits gezeigten Durchgaenge (das Urteil faellt jetzt auch nach Runde 1 und 2).
    const fehler=(u.runden||[]).slice(0,Math.max(0,(u.aktuell??-1)+1)).filter(r=>r&&r.ereignis===art.failWort).length;
    const halbe=Math.max(1,Math.ceil(fertige.length/2));
    const pool=rang===1?SHOWCASE_JURY_SPITZE
      :fehler===0?SHOWCASE_JURY_SICHER
      :rang<=halbe?SHOWCASE_JURY_COMEBACK
      :SHOWCASE_JURY_NORMAL;
    const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct);
    const txt=pool[cypherHash(u.id+101*bnBlockVon(art,u.aktuell??0),pool.length+7)%pool.length]
      .replace("{Akt}",ACT?ACT.label:"Nummer");
    return "„"+txt+"“";
  }
  // VORHANGSAUM-FUEHRUNG (S-B3): welche Seite hat gerade die hoehere bislang enthuellte
  // Summe -- dieselbe Ablesung wie kuerEisFuehrung() fuer Eiskunstlauf, hier ueber ALLE
  // Teilnehmer (nicht nur fertige), weil u.summe ohnehin nur bereits enthuellte Durchgaenge
  // traegt. null, solange noch niemand einen Punkt enthuellt hat.
  function showcaseFuehrung(){
    const heim=TEILNEHMER.filter(u=>u.side===0).reduce((s,u)=>s+(u.summe||0),0);
    const gast=TEILNEHMER.filter(u=>u.side===1).reduce((s,u)=>s+(u.summe||0),0);
    if(heim===0&&gast===0)return null;
    return heim>=gast?0:1;
  }
  // SPANNE ALLER BISHER ENTHUELLTEN DURCHGAENGE (S-B2, Applaus-Meter): min/max ueber
  // runden[0..aktuell] JEDES Teilnehmers -- dieselbe Spoiler-Regel wie ueberall (nur bereits
  // enthuellte Eintraege), kein rr(), keine neue Formel.
  function showcaseDurchgangsSpanne(){
    let min=Infinity, max=-Infinity, n=0;
    for(const u of TEILNEHMER){
      if(!u.runden)continue;
      for(let i=0;i<=u.aktuell;i++){
        const r=u.runden[i]; if(!r)continue;
        if(r.punkte<min)min=r.punkte; if(r.punkte>max)max=r.punkte; n++;
      }
    }
    return n?{min,max}:null;
  }
  // ================== T-B1 -- TENNISPLATZ (Broadcast-Optik-Dokument 27-09, Abschnitt 4,
  // Prioritaet 1) ==================
  // "Die Nahansicht stellt die Spieler oben/unten -- genau die Hauptkamera-Perspektive jeder
  // Uebertragung. Ein Platz in Trapez-Perspektive dazwischen [...] Ohne diesen Schritt lesen
  // sich alle anderen Tennis-Vorschlaege nicht." Reine Kulisse -- liest nichts aus
  // TEILNEHMER, schreibt nichts, ruft nie rr() auf; dasselbe Wechsel-Fall-Bookkeeping wie
  // bodenShowcase()/bodenWettessen() daneben, falls wir GERADE von einer
  // Publikums-Loop-Buehne kommen. Belag fest Hartplatz blau (offene Frage 3 im Dokument,
  // Voreinstellung Chris: "fest Hartplatz blau; Belag bleibt reine Optik").
  // T-B3 -- GEMEINSAME PLATZ-GEOMETRIE (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b im Fable-
  // Konzept, docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 5.8): bodenTennis()
  // hielt topY/botY/netY/breiteBei()/einzugAussen bisher NUR lokal -- die Ballwechsel-Logik
  // (stepTennis()/zeichneTennis()) kannte den Platz selbst gar nicht und liess den Ball
  // deshalb immer entlang der EINEN festen Linie zwischen den beiden Spielerpunkten fliegen,
  // nie zu einer Ecke, nie wirklich ins Aus -- genau Chris' Befund ("die bälle sollen nicht
  // immer in die mitte fliegen ... auch mal ins aus"). Eine Quelle fuer die Linien wie
  // kuerFlaeche()/RINK() bei den anderen Baeuden, damit Zeichnung und Ballphysik nie
  // auseinanderlaufen.
  function tennisPlatzGeometrie(){
    // topY/botY liegen knapp ausserhalb der Spieler-Positionen aus zeichneTennis()
    // (fyOben=H*0.23/fyUnten=H*0.56), damit beide Kontrahenten sichtbar INNERHALB des
    // Platzes stehen.
    const topY=H*0.17, botY=H*0.615, netY=(topY+botY)/2;
    const topHalfAus=W*0.145, botHalfAus=W*0.30;
    const breiteBei=(y)=>topHalfAus+(botHalfAus-topHalfAus)*(y-topY)/(botY-topY);
    return {topY,botY,netY,breiteBei,einzugAussen:0.86}; // einzugAussen: Einzel-Seitenlinie als Anteil der Aussenlinie (Doppelgasse)
  }
  function bodenTennis(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // TRAPEZ-PERSPEKTIVE: schmal oben (fern), breit unten (nah) -- dieselbe Kamera-Logik wie
    // eine echte Grundlinien-Uebertragung. Linien jetzt aus tennisPlatzGeometrie() (s.
    // Kommentar dort), nicht mehr lokal dupliziert.
    const {topY,botY,netY,breiteBei,einzugAussen}=tennisPlatzGeometrie();

    // KULISSE (Kulissen-Integration 07.11., s. kulisseZeichnen und scripts/baue-kulisse-
    // buehnen.py): Tribuene und Belag der PixelLab-Szene (Rasen, Sand, Hartplatz). Der Belag
    // liegt in der Kulisse schon genau im Trapez von tennisPlatzGeometrie() -- deshalb faellt
    // hier nur die gemalte Grundflaeche weg; Linien und Netz zeichnet der Motor weiter selbst.
    if(!kulisseZeichnen()){
    // GRUNDFLAECHE: dunkler Umraum -- der Platz selbst (unten) traegt schon genug Farbe,
    // anders als bodenBuehne()s neutrales violettes Podest braucht es hier keinen eigenen
    // Scheinwerferkegel-Akzent.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#141826"); g.addColorStop(1,"#0a0c14");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    // Gruener Auslauf, dann blauer Hartplatz obendrauf (US-Open-Palette).
    ctx.fillStyle="#1c5c3a";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY)*1.4,topY-30); ctx.lineTo(W/2+breiteBei(topY)*1.4,topY-30);
    ctx.lineTo(W/2+breiteBei(botY)*1.35,botY+34); ctx.lineTo(W/2-breiteBei(botY)*1.35,botY+34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle="#2a5f8f";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY),topY); ctx.lineTo(W/2+breiteBei(topY),topY);
    ctx.lineTo(W/2+breiteBei(botY),botY); ctx.lineTo(W/2-breiteBei(botY),botY);
    ctx.closePath(); ctx.fill();
    }

    // WEISSE LINIEN: Aussenlinie (Doppel), Einzel-Seitenlinien, Aufschlaglinien,
    // Mittelaufschlaglinie -- keine erfundene Form, das Standard-Tennisplatzbild.
    const linie=(x0,y0,x1,y1)=>{ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();};
    ctx.strokeStyle="rgba(255,255,255,.92)"; ctx.lineWidth=2;
    linie(W/2-breiteBei(topY),topY,W/2+breiteBei(topY),topY);
    linie(W/2-breiteBei(botY),botY,W/2+breiteBei(botY),botY);
    linie(W/2-breiteBei(topY),topY,W/2-breiteBei(botY),botY);
    linie(W/2+breiteBei(topY),topY,W/2+breiteBei(botY),botY);
    ctx.lineWidth=1.6;
    linie(W/2-breiteBei(topY)*einzugAussen,topY,W/2-breiteBei(botY)*einzugAussen,botY);
    linie(W/2+breiteBei(topY)*einzugAussen,topY,W/2+breiteBei(botY)*einzugAussen,botY);
    const aufTopY=netY-(netY-topY)*0.62, aufBotY=netY+(botY-netY)*0.62;
    linie(W/2-breiteBei(aufTopY)*einzugAussen,aufTopY,W/2+breiteBei(aufTopY)*einzugAussen,aufTopY);
    linie(W/2-breiteBei(aufBotY)*einzugAussen,aufBotY,W/2+breiteBei(aufBotY)*einzugAussen,aufBotY);
    linie(W/2,aufTopY,W/2,aufBotY);

    // NETZ: dunkles Band mit heller Bandkante auf halber Hoehe, Pfosten an beiden Enden.
    ctx.fillStyle="rgba(20,24,32,.85)";
    ctx.fillRect(W/2-breiteBei(netY)*1.08,netY-5,breiteBei(netY)*2.16,10);
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.6;
    linie(W/2-breiteBei(netY)*1.08,netY-5,W/2+breiteBei(netY)*1.08,netY-5);
    ctx.fillStyle="#e8e2d0";
    ctx.fillRect(W/2-breiteBei(netY)*1.1-3,netY-9,6,18);
    ctx.fillRect(W/2+breiteBei(netY)*1.1-3,netY-9,6,18);
  }
  function bodenShowcase(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }
    if(!showcasePublikumAn){ tonLoopStart("showcase"); showcasePublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Theater, Festival-
    // buehne oder Zirkus aus der PixelLab-Szene, Buehnenkante auf der Rampe (H*0.86). Ersetzt Verlauf,
    // Vorhaenge, Rampenlicht und Publikums-Silhouetten; Fuehrungssaum und Jury-Pult bleiben.
    const vorhangH=H*0.16;
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){

    // GRUNDFLAECHE: waermeres, violetteres Theaterlicht statt bodenBuehne()s neutralem
    // Wettkampf-Podest.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#241224");g.addColorStop(1,"#0f0810");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);

    // ROTER VORHANG oben, zwei Portale mit je vier gerafften Falten (showcase.tsx' Curtain-
    // Motiv, hier als Canvas-Primitiv statt SVG-Pfad).
    [[0,W*0.18],[W*0.82,W]].forEach(([x0,x1])=>{
      const falten=4, fw=(x1-x0)/falten;
      for(let i=0;i<falten;i++){
        const fx=x0+i*fw;
        ctx.fillStyle=i%2?"#6e1628":"#8c1f34";
        ctx.beginPath();
        ctx.moveTo(fx,0);
        ctx.quadraticCurveTo(fx+fw*0.5,vorhangH*0.7,fx,vorhangH);
        ctx.lineTo(fx+fw,vorhangH);
        ctx.quadraticCurveTo(fx+fw*0.6,vorhangH*0.6,fx+fw,0);
        ctx.closePath();ctx.fill();
      }
    });
    // S-B3 (Broadcast-Optik Buehne-Auftritt 27.09.): der Vorhangsaum uebernimmt die Farbe
    // des Teams mit der hoeheren bislang enthuellten Summe -- dasselbe Bandenlicht-Muster
    // wie bodenEis() (dezent, beim Fuehrungswechsel kurz voll gesaettigt), Chris'
    // "ohne Stats sehen, wer fuehrt" jetzt auch fuer Showcase. Solange niemand gepunktet
    // hat, bleibt die alte, neutrale Goldlinie stehen.
    }
    const fuehrungSide=showcaseFuehrung();
    if(fuehrungSide!=null){
      if(showcaseSaumSide!==fuehrungSide){ showcaseSaumSide=fuehrungSide; showcaseSaumSeit=buehneT; }
      const voll=Math.max(0,Math.min(1,1-(buehneT-showcaseSaumSeit)/1.4));
      ctx.strokeStyle=fuehrungSide===0?css("--home"):css("--away");
      ctx.globalAlpha=0.5+0.5*voll; ctx.lineWidth=2+voll*1.5;
    } else {
      ctx.strokeStyle="rgba(246,199,80,.5)";ctx.lineWidth=2;
    }
    ctx.beginPath();ctx.moveTo(0,vorhangH+2);ctx.lineTo(W,vorhangH+2);ctx.stroke();
    ctx.globalAlpha=1;

    // RAMPENLICHT: eine Reihe warmer Lichtkegel am Buehnenrand -- showcase.tsx' Footlights
    // (dort 13 LEDs im SVG-Massstab, hier 11 im Canvas-Massstab). VOR dem Publikum gezeichnet,
    // damit die Silhouetten (naeher an der Kamera, s. unten) davor stehen statt darin zu
    // versinken.
    const rampY=H*0.86;
    if(!mitKulisse){
    ctx.fillStyle="#2a2233";ctx.fillRect(0,rampY-4,W,10);
    for(let i=0;i<11;i++){
      const rx=W*0.06+i*(W*0.88)/10;
      const beam=ctx.createRadialGradient(rx,rampY,1,rx,rampY,H*0.28);
      beam.addColorStop(0,"rgba(255,232,180,.20)");beam.addColorStop(1,"rgba(255,232,180,0)");
      ctx.fillStyle=beam;ctx.beginPath();ctx.arc(rx,rampY,H*0.28,Math.PI,0);ctx.fill();
      ctx.fillStyle="#f6c750";ctx.beginPath();ctx.arc(rx,rampY,2.4,0,6.2832);ctx.fill();
    }
    }

    // JURY-PULT MIT DREI BUZZERN am unteren Rand -- showcase.tsx' "JURY BUZZER-PULT"-Zeile,
    // hier als gezeichnetes Pult mit drei Tasten (Positionen aus showcaseBuzzerPos(), damit
    // die Reaktionsanimation in zeichneShowcase() dieselben Koordinaten trifft).
    const pultB=Math.min(W*0.30,220), pultX=W/2-pultB/2, pultY=H-26;
    ctx.fillStyle="#1e1130";ctx.fillRect(pultX,pultY,pultB,20);
    ctx.strokeStyle="#4a3760";ctx.lineWidth=1.4;ctx.strokeRect(pultX,pultY,pultB,20);
    for(let i=0;i<3;i++){
      const p=showcaseBuzzerPos(i);
      ctx.fillStyle="#3a2a44";ctx.beginPath();ctx.arc(p.x,p.y,9,0,6.2832);ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.18)";ctx.lineWidth=1;ctx.stroke();
    }
    ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="rgba(255,95,168,.65)";
    ctx.textAlign="center";
    ctx.fillText("JURY",W/2,pultY-6);

    // PUBLIKUMS-SILHOUETTEN als dunkle Halbkreise, GANZ VORNE (naeher an der Kamera als
    // Rampenlicht und Jury-Pult) -- dasselbe Prinzip wie showcase.tsx' Audience-Silhouette
    // (dort zuletzt/vorne gezeichnet, Kommentar "Audience silhouette at bottom"). Ragt bewusst
    // etwas ueber den unteren Bildrand hinaus, wie ein Publikum im Vordergrund einer
    // Kamera-Perspektive.
    if(mitKulisse)return; // das Publikum sitzt schon in der Kulisse
    const publikumY=showcasePublikumY();
    ctx.fillStyle="rgba(0,0,0,.85)";
    const kn=22;
    for(let i=0;i<kn;i++){
      const px=(i+0.5)*W/kn, r=16+((i*37)%9);
      ctx.beginPath();ctx.arc(px,publikumY,r,Math.PI,0);ctx.fill();
    }
  }
  // Gemeinsame Y-Koordinate des Publikums -- bodenShowcase() (Silhouetten) und
  // zeichneShowcase() (Applaus-Ring, s. dort) muessen denselben Wert treffen.
  function showcasePublikumY(){ return H*0.98; }

  // ================== WETTESSEN: EIGENES BUEHNENBILD (Opus-Plan Naechste-Drei-Disziplinen ====
  // 17-09, Abschnitt 3.2, D2.a; umgebaut auf die "Coney-Island-Tafel" nach dem Opus- =========
  // Gegencheck 23.09., docs/design/wettessen-format-opus-gegencheck-23-09.md, Abschnitt 5,
  // S1) =========================================================================================
  // Vorbild fuer die Motive ist app/foundation/discipline-stage/arena/disciplines/platter.tsx
  // ("Banquet-Tafel frontal ... Tellerstapel waechst unter jedem Esser ... Magen-Meter unten
  // mit Gabel-Marker des Fuehrenden") -- NICHT 1:1 uebernommen (SVG vs. Canvas-Primitiven,
  // andere Aufloesung), sondern dieselbe visuelle Sprache im Massstab von
  // bodenHeben()/bodenShowcase() daneben. Ersetzt den generischen violetten
  // Drei-Scheinwerferkegel-Boden (bodenBuehne()) durch eine Bankett-Halle: warmes
  // Kerzenlicht statt kaltem Buehnenlicht.
  //
  // S1, ECHTES NATHAN'S-BILD STATT ZWEI REIHEN (Gegencheck Abschnitt 1.1/1.3): im echten
  // Wettessen stehen ALLE Esser NEBENEINANDER an einem langen Tisch, mit dem Gesicht zum
  // Publikum -- sie sitzen sich NICHT gegenueber. Die alte Fassung hatte hier zwei Reihen,
  // die (wie bei jeder anderen Buehnen-Disziplin) einander an der Tafel gegenuebersassen; das
  // ist genau die Abweichung, die der Gegencheck als "generisches Boxscore-Raster" benennt.
  // Die Tafel laeuft deshalb jetzt WEITER UNTEN, direkt unter der EINEN Sitzreihe aus
  // zeichneWettessen() (s. wettessenSitzplaetze() dort) -- Heim links, Gast rechts,
  // Trikotfarbe plus Faehnchen am Platz statt zweier Bloecke, die sich anschauen.
  //
  // W-F2 ("Menue des Spieltags", Paket 3, 01.10., Klasse A): kleine Neon-Plakette mit dem
  // Gericht des Tages (wettessenMenuWahl, s. bauBuehne()). ABSICHTLICH NICHT an der
  // Stelle, an der bis zum 30.09. ein Schild "WETTESSEN" stand (y:4-30, s. Kommentar bei
  // bodenWettessen()) -- genau dort liegt der HTML-Score-Bug (.bbug, top:8px), mit dem das
  // alte Schild nachweislich kollidierte (F1-Broadcast-Audit Runde 2, Punkt 6, Bild 11).
  // Diese Plakette steht stattdessen links aussen (x 10-106), UNTERHALB des Bugs: NACHGEMESSEN
  // (getBoundingClientRect(), s. zeichneWettessenMenuSchild()) reicht .bbug mit seinen zwei
  // Zeilen (Teamname + "X am Tisch") bis ~61px Canvas-Innenkoordinate, nicht nur bis 30px wie
  // der alte Kommentar nahelegt -- bei einer Sicht-QA mit y0=48 ueberlappte die erste
  // Schildzeile sichtbar mit der Bug-Unterkante. y0=66 laesst Luft. Links vom Kopf-an-Kopf-
  // Band (beginnt erst bei x=W*0.14) -- reine Anzeige, kein rr(), liest nur wettessenMenuWahl.
  function zeichneWettessenMenuSchild(){
    // y0=66 statt der anfangs vermuteten 48: NACHGEMESSEN (getBoundingClientRect() des
    // HTML-Score-Bugs .bbug, auf 1240x470 Canvas-Innenkoordinaten umgerechnet), nicht nur
    // aus dem alten "y:4-30"-Entfernungskommentar uebernommen -- der Bug ist mit zwei
    // Zeilen (Teamname fett + "X am Tisch" klein) in Wirklichkeit bis ~61px hoch, nicht nur
    // 30px. Bei y0=48 ueberlappte die erste Schildzeile sichtbar mit der unteren Kante des
    // Bugs (Sicht-QA 01.10., Crop-Screenshot). y0=66 laesst durchgehend ~5px Luft.
    const x0=10,bw=96,bh=30, y0=(SEITEN_RAND_L>x0)?Math.min(H*0.45,Math.max(66,SEITEN_UNTEN_L+4)):66; // SEITENRAND (05.12.): unter den linken Kartenstapel
    ctx.fillStyle="rgba(20,10,6,.75)"; ctx.fillRect(x0,y0,bw,bh);
    ctx.strokeStyle="rgba(242,193,78,.6)"; ctx.lineWidth=1; ctx.strokeRect(x0,y0,bw,bh);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(242,193,78,.8)";
    ctx.fillText("HEUTE AUF DER TAFEL",x0+bw/2,y0+9);
    ctx.font="800 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff6df";
    ctx.fillText(wettessenMenuWahl.n,x0+bw/2,y0+21);
  }
  function bodenWettessen(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // GRUNDFLAECHE: warmes Bankett-Kerzenlicht statt bodenBuehne()s kaltem Wettkampf-Podest.
    // KULISSE (03.11., s. kulisseZeichnen): gibt es einen illustrierten Jahrmarkt fuer dieses
    // Spiel, steht die Tafel vor ihm statt vor dem Verlauf — alles darueber (Schild, Wimpel,
    // Tafel, Uhr, Band) bleibt unveraendert.
    if(!kulisseZeichnen()){
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#2a1a12");g.addColorStop(1,"#120b08");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }

    // NEON-SCHILD "WETTESSEN" ENTFERNT (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6, Bild
    // 11, "wettessen zwei uhren zwei staende"): stand bei y:4-30, exakt unter dem HTML-
    // Score-Bug (.bbug, top:8px), der Stand+Uhr fuer JEDE Disziplin ohnehin schon zeigt --
    // und die Disziplin selbst steht bereits dauerhaft in der Fbar oben (#arenaDisc), auch
    // wenn dieses Schild verschwindet. Die 10:00-Uhr (S3) und das Kopf-an-Kopf-Band (S3)
    // haben eigene Zonen im Bild: die Uhr im Bug, das Band als Bauchbinde unten
    // (Uebersichts-Paket 03.11., PR 1, s. zeichneWettessenBand()/zeichneWettessenCountdown()).
    //
    // W-F2 BRINGT EIN NEUES, EIGENES SCHILD ZURUECK -- AN EINER ANDEREN STELLE. Nicht bei
    // y:4-30 (der Grund fuer die Entfernung oben gilt unveraendert), sondern links aussen,
    // unterhalb der Wimpelkette (die bis y 42 reicht) und links vom Kopf-an-Kopf-Band
    // (zeichneWettessenBand(): Band beginnt erst bei x=W*0.14 ≈ 174px bei W=1240) -- eine
    // Flaeche, die bislang kein anderes Wettessen-Element belegt.
    zeichneWettessenMenuSchild();

    // WIMPELKETTE, dieselbe Idee wie platter.tsx' Banner-Band.
    ctx.fillStyle="rgba(230,210,180,.35)";
    for(let i=0;i<18;i++){
      const wx=(i+0.5)*W/18;
      ctx.beginPath();ctx.moveTo(wx,32);ctx.lineTo(wx+7,42);ctx.lineTo(wx-7,42);ctx.closePath();ctx.fill();
    }

    // LANGE BANKETTAFEL, karierte Tischdecke, quer durchs Bild -- jetzt UNTER der einzigen
    // Sitzreihe (WETTESSEN_REIHE_Y in wettessenSitzplaetze(), s. dort), statt zwischen zwei
    // einander gegenuebersitzenden Reihen wie vorher.
    const tafelY0=H*0.665, tafelY1=H*0.755, felder=28;
    ctx.fillStyle="#5a2416";ctx.fillRect(0,tafelY0,W,tafelY1-tafelY0);
    ctx.fillStyle="rgba(242,237,226,.14)";
    for(let i=0;i<felder;i+=2)ctx.fillRect(i*W/felder,tafelY0,W/felder,tafelY1-tafelY0);
    ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.5;ctx.strokeRect(0,tafelY0,W,tafelY1-tafelY0);

    // KETCHUP-/SENF-FLASCHEN entlang der Tafel (platter.tsx' Buffet-Requisiten) — rein
    // dekorativ, ohne Bezug zu einem einzelnen Teilnehmer.
    for(let i=0;i<6;i++){
      const bx=W*0.10+i*(W*0.80)/5;
      ctx.fillStyle=i%2?"#f2c14e":"#e6432e";
      ctx.fillRect(bx-2.5,tafelY0-14,5,14);
      ctx.fillRect(bx-1.5,tafelY0-19,3,6);
    }
  }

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
  function bodenSchatzsuche(){
    ispyHalleAnwenden();
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(!ispyRaumAn){ tonLoopStart("i-spy"); ispyRaumAn=true; }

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

  // EIGENE HEBEBUEHNE (Ziel 1, 10.09.) statt des Allzweck-Podests oben — Chris' Sicht-QA-
  // Screenshot-Befund: "generischer dunkler Buehnenboden" fuer eine Sportart mit einer
  // sehr konkreten, jedem bekannten Kulisse. Wettkampfplattform, drei Kampfrichterlampen,
  // Anzeigetafel (liest ausschliesslich letzterHebenZug, dieselbe Quelle wie die Textkarte
  // in zeichneHeben()), Kreide-/Magnesiakiste, Hantelstaender, Publikumssilhouetten.
  //
  // POLITUR-RUNDE 22.09. (Chris, dringend: "gewichtheben bitte dringend die arena bzw
  // buehne verbessern und die darstellung optisch noch schoener gestalten" — kein
  // Einzelfehler, allgemeine optische Aufwertung im Vergleich zu den spaeter gebauten
  // Buehnen wie Fechten/Speed-Schach/Eiskunstlauf/Showcase, die alle ein eigenes
  // Buehnenbild mit Requisiten/Scheinwerfern/Publikum bekommen haben). Sicht-QA-Befund am
  // Screenshot: die 26 Publikums-Punkte (#1c1f27 auf #14171d-Grund) unterschieden sich
  // kaum vom Hintergrund und lasen sich wie "verstreute graue Punkte", nicht wie ein
  // Publikum; bodenHeben() hatte KEINE Lichtfuehrung (bodenBuehne/bodenEis tragen das
  // Drei-Kegel-Muster; Tennis/Wettessen/I-Spy verzichten bewusst darauf, haben aber
  // eigenes Platz-/Kerzen-/Lampenlicht, s. Kommentar bei den Kegeln unten); die Plattform
  // war eine reine Flaeche ohne Wettkampf-Zierstreifen/Riffelung; der Hantelstaender ohne
  // Quertraeger/Grundplatte war leicht mit einem Stuhl zu verwechseln. Alle vier Punkte
  // rein optisch behoben, WIEDERVERWENDET wird dabei bewusst dasselbe Muster, das die
  // anderen Buehnen schon zeigen (Drei-Kegel wie bodenBuehne()/bodenEis(), Rang-mit-Gang-
  // Linien wie bodenBuehne()s Zuschauerblock) statt neuer Pixel-Art-Assets (s.
  // public/sprites/ — dort gibt es keine wiederverwendbaren Publikums-/Scheinwerfer-
  // Sprites, alle Buehnen-Kulissen sind reine Canvas-Primitiven, dasselbe Prinzip bleibt
  // hier gewahrt). NICHTS an der Zweikampf-Logik/wert()/Wertung angefasst — reine
  // Zeichenroutine, gegengemessen mit scripts/miss-alle-disziplinen.mjs (s. PR-Beschreibung).
  let hebenPublikumAn=false; // rein praesentational, s. bodenBuehne() oben fuer den Stop.
  function bodenHeben(){
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    // `art` NUR fuer die Versuchsuhr-Zeile der Anzeigetafel (Paket B, B1, s. dort) --
    // dieselbe BB()-Quelle, die jede andere Uhr dieser Buehne schon liest (z.B.
    // updateHudBuehne()), rein lesend, kein rr().
    const art=BB();
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): fuer das LIVE
    // laufende Hantel-Duell der Kopfstreifen der PixelLab-Szenen (Hafen, Oase, Lagerhalle) als
    // Hintergrund der Tribuene, darunter ihr Boden. Ersetzt Verlauf, Tribuenenflaeche und
    // Rueckwand; die Zuschauerreihen (wippen mit dem Heben) und die Plattform bleiben.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#181c24");g.addColorStop(0.55,"#101319");g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    } else {
      // Duell-Zeile und Kilo-Anzeige stehen frei ueber dem Kopfstreifen (Himmel der Oase ist hell)
      const kopf=ctx.createLinearGradient(0,0,0,130);
      kopf.addColorStop(0,"rgba(8,6,12,.55)");kopf.addColorStop(1,"rgba(8,6,12,0)");
      ctx.fillStyle=kopf;ctx.fillRect(0,0,W,130);
    }
    // PUBLIKUMS-REAKTION. Merge 01.10. (PR #1007 auf main): die frueheren 26 Punkt-
    // Silhouetten sind durch die Tribuene weiter unten ersetzt; die H3-Reaktion unten wirkt
    // seitdem unveraendert auf deren Zuschauerreihen (s. zuschauerReihe()).
    //
    // H3 (Broadcast-Optik-Recherche 27.09., Klasse A): PUBLIKUM REAGIERT AUF DIE PHASE
    // (Doku Abschnitt 4: "Silhouetten wippen im Takt" beim Antritt, stehen still beim Zug,
    // springen einmal beim gueltigen Versuch). Liest ausschliesslich `zug.u.vizPhase`
    // (stepHeben(), bereits reveal-/phasengegatet, dieselbe Quelle wie die Kampfrichter-
    // lampen/Textkarte weiter unten in dieser Funktion) und `zug.u.vizPhaseT` (derselbe
    // Phasen-eigene Timer, den stepHeben() ohnehin fuehrt -- kein neues Feld noetig).
    // `zug.r.gueltig` ist zu diesem Zeitpunkt bereits enthuellt (dieselbe Zahl, die die
    // Lampen/H1-Kaestchen weiter unten faerben), also kein Spoiler.
    const hebenZug=letzterHebenZug;
    const hebenPhase=hebenZug?hebenZug.u.vizPhase:null;
    // ANTRITT: Klatschrhythmus im Bild -- eine gemeinsame, schnelle Wippbewegung alle
    // Silhouetten, synchron zum "klatschen"-Ton (s. Trigger in zeichneHeben()).
    const klatschWippe=hebenPhase==="antritt"?Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*2.2:0;
    // HOCH (gueltiger Versuch): ein einmaliger, abklingender Sprung genau beim Betreten der
    // Phase -- `vizPhaseT` startet bei 0 und waechst, exakt das Fenster, das gebraucht wird.
    const hebenSprung=(hebenPhase==="hoch")
      ?Math.max(0,Math.sin(Math.min(1,(hebenZug.u.vizPhaseT||0)/0.30)*Math.PI))*5:0;
    // ABLAGE nach einem ECHTEN Fehlversuch (nicht nach einer erfolgreichen Haltephase):
    // ein kurzes, abklingendes Absacken -- das "Raunen" im Bild.
    const hebenDroop=(hebenPhase==="ablage"&&hebenZug&&!hebenZug.r.gueltig)
      ?Math.max(0,1-(hebenZug.u.vizPhaseT||0)/0.35)*3:0;
    const publikumDy=-klatschWippe-hebenSprung+hebenDroop;

    // WETTKAMPFPLATTFORM-Geometrie vorgezogen — die Tribuene unten braucht platY, um genau
    // bis an den Plattform-Schatten heranzureichen, ohne zu ueberlappen.
    const platY=H*0.40, platW=W*0.46, platH=H*0.40;

    // TRIBUENE STATT VERSTREUTER PUNKTE: ein deutlich hellerer Rang-Block oben (dasselbe
    // "Block mit Gang-Linien"-Muster wie bodenBuehne()s Zuschauerraum, hier oben statt
    // unten, weil die Plattform hier mittig sitzt) mit ZWEI Sitzreihen aus Kopf+Rumpf statt
    // anonymer Punkte — in einer kleinen Farbpalette fuer Vielfalt, deutlich heller als der
    // Hintergrund, damit sie als Publikum lesbar bleiben.
    //
    // MITTLERE RUECKWAND OHNE PUBLIKUM (Merge 01.10.): die erste Fassung (22.09.) liess nur
    // die oberen ~35 % frei, fuer die damalige Duellstand-Zeile bei H*0.10. Seitdem stehen in
    // der Mittelspalte ueber der Plattform VIER Textebenen bis hinunter auf H*0.33 (Duell-
    // Zeile H*0.155, Bedarfszeile H*0.183, kuehn-/kg-Kopfzeile H*0.20/0.245 ueber den Hebern
    // bei HEBEN_SPALTE 0.38/0.62, Versuchsuhr+Balken+"Zuletzt" H*0.27..0.33) -- die zweite
    // Sitzreihe lag genau hinter Uhrbalken und "Zuletzt"-Zeile, die Koepfe liefen durch den
    // Text (Playwright-Abgleich gegen main). Deshalb ist die Mitte W*0.29..0.71 jetzt eine
    // dunkle Buehnen-Rueckwand (wie die Sponsorwand hinter einer echten IWF-Plattform), das
    // Publikum sitzt auf den beiden Fluegeln -- genau ueber den Teambaenken aus #1089, die
    // links/rechts der Plattform stehen. Die Scheinwerfer bei W*0.30/0.70 rahmen die Wand.
    const tribueneH=H*0.34;
    const wandX0=W*0.29, wandX1=W*0.71;
    if(!mitKulisse){
    ctx.fillStyle="#20242e"; ctx.fillRect(0,0,W,tribueneH);
    ctx.strokeStyle="rgba(255,255,255,.07)"; ctx.lineWidth=1;
    for(let i=1;i<12;i++){ ctx.beginPath(); ctx.moveTo(i*W/12,0); ctx.lineTo(i*W/12,tribueneH); ctx.stroke(); }
    ctx.fillStyle="#13161c"; ctx.fillRect(wandX0,0,wandX1-wandX0,tribueneH);
    ctx.strokeStyle="rgba(255,255,255,.09)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(wandX0+0.5,0); ctx.lineTo(wandX0+0.5,tribueneH);
    ctx.moveTo(wandX1-0.5,0); ctx.lineTo(wandX1-0.5,tribueneH); ctx.stroke();
    }
    const TRIB_FARBEN=["#6b7690","#8a7a63","#6f8878","#8a6b76","#5f7488"];
    const zuschauerReihe=(rowY,n,r,phase)=>{
      for(let i=0;i<n;i++){
        const px=(i+0.5)*W/n, py=rowY+Math.sin(i*2.1+phase)*3+publikumDy;
        if(px+r*1.2>wandX0&&px-r*1.2<wandX1)continue; // Mitte bleibt Rueckwand, s. oben
        ctx.fillStyle=TRIB_FARBEN[i%TRIB_FARBEN.length];
        ctx.beginPath();ctx.ellipse(px,py+r*0.9,r*1.15,r*0.7,0,0,Math.PI*2);ctx.fill(); // Rumpf
        ctx.fillStyle="#d9c3a0";
        ctx.beginPath();ctx.arc(px,py,r*0.6,0,Math.PI*2);ctx.fill(); // Kopf
      }
    };
    zuschauerReihe(tribueneH*0.60,26,6,0);
    zuschauerReihe(tribueneH*0.92,32,7,1.4);
    ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(0,tribueneH); ctx.lineTo(W,tribueneH); ctx.stroke();

    // HALLENDACH: dunkler Traeger ganz oben mit drei Lampenpunkten — die Lichtquellen der
    // Scheinwerferkegel direkt darunter.
    ctx.fillStyle="#0c0e12"; ctx.fillRect(0,0,W,6);
    [W*0.30,W*0.5,W*0.70].forEach(x=>{
      ctx.fillStyle="#3a3f4c"; ctx.beginPath(); ctx.arc(x,6,3.5,0,Math.PI*2); ctx.fill();
    });

    ctx.fillStyle="#3a3f4c";
    ctx.fillRect(W/2-platW/2-4,platY-4,platW+8,platH+8);
    const pg=ctx.createLinearGradient(0,platY,0,platY+platH);
    pg.addColorStop(0,"#d8cfa8");pg.addColorStop(1,"#b9ad82");
    ctx.fillStyle=pg;
    ctx.fillRect(W/2-platW/2,platY,platW,platH);
    ctx.strokeStyle="#8f8560";ctx.lineWidth=2;
    ctx.strokeRect(W/2-platW/2,platY,platW,platH);
    // WETTKAMPF-ZIERSTREIFEN, wie die farbige Bordueré echter IWF-Plattformen, plus eine
    // diagonale Riffelung (Gummimatte statt glatter Flaeche) — Materialtreue fuer die
    // Plattform selbst, ergaenzend zur bereits vorhandenen IWF-Scheibenfarbstaffel an der
    // Hantel (s. HEBEN_SCHEIBEN_STUFEN/IWF_FARBEN oben).
    ctx.strokeStyle="rgba(192,57,43,.55)"; ctx.lineWidth=3;
    ctx.strokeRect(W/2-platW/2+5,platY+5,platW-10,platH-10);
    ctx.save();
    ctx.beginPath(); ctx.rect(W/2-platW/2,platY,platW,platH); ctx.clip();
    ctx.strokeStyle="rgba(143,133,96,.30)"; ctx.lineWidth=1;
    for(let i=-2;i<14;i++){
      ctx.beginPath();
      ctx.moveTo(W/2-platW/2+i*16, platY+platH);
      ctx.lineTo(W/2-platW/2+i*16+platH, platY);
      ctx.stroke();
    }
    ctx.restore();

    // SCHEINWERFERKEGEL AUF DIE PLATTFORM: drei Kegel von den Dachlampen, dasselbe Muster
    // wie bodenBuehne()/bodenEis() (bislang hatte bodenHeben() gar keine Lichtfuehrung;
    // Nachpruefung 01.10.: bodenTennis()/bodenWettessen()/bodenSchatzsuche() verzichten zwar
    // ebenfalls auf Kegel, aber bewusst und mit eigenem Licht -- Freiplatz, Kerzen-/
    // Lampenlicht -- die Halle hier hatte keins) — neutral-kaltes Hallenlicht statt bodenBuehne()s warmem
    // Theaterlicht, weil eine Wettkampfhalle keine Show ist. Alle drei laufen auf denselben
    // Punkt auf der Plattform zusammen, dort wo Hantel und Heber stehen.
    [W*0.30,W*0.5,W*0.70].forEach(x=>{
      const s=ctx.createRadialGradient(x,6,4,x,platY+platH*0.35,W*0.22);
      s.addColorStop(0,"rgba(224,234,248,.16)");s.addColorStop(1,"rgba(224,234,248,0)");
      ctx.fillStyle=s;
      ctx.beginPath();ctx.moveTo(x,6);ctx.lineTo(x-64,platY+platH*0.55);ctx.lineTo(x+64,platY+platH*0.55);
      ctx.closePath();ctx.fill();
    });
    // Heller Lichtfleck DIREKT AUF der Plattform — der eigentliche "Kegel trifft die
    // Hantel"-Effekt, additiv ueber die Matte gelegt, auf die Plattformflaeche geclippt.
    ctx.save();
    ctx.beginPath(); ctx.rect(W/2-platW/2,platY,platW,platH); ctx.clip();
    const poolG=ctx.createRadialGradient(W/2,platY+platH*0.42,4,W/2,platY+platH*0.42,platW*0.36);
    poolG.addColorStop(0,"rgba(255,250,235,.28)"); poolG.addColorStop(1,"rgba(255,250,235,0)");
    ctx.fillStyle=poolG;
    ctx.fillRect(W/2-platW/2,platY,platW,platH);
    ctx.restore();
    // DREI KAMPFRICHTERLAMPEN ueber der Plattform — weiss/rot je nach zug.r.gueltig. Das
    // ist die IWF-Geste, die es heute nur als "✓ gültig"-Text gibt (bleibt zusaetzlich
    // bestehen, s. zeichneHeben() Textkarte).
    //
    // G2 (Fable-Ideen 30.09., Politur A, Klasse A): "DREI KAMPFRICHTER, DREI LAMPEN, EIN
    // KNAPP!". Bisher schalteten alle drei Lampen gemeinsam weiss/rot (reiner Binaerwurf
    // r.gueltig). `r.marge` (= Schwelle minus Wurf, s. hebeUebung()) ist reine Anzeige-
    // ableitung desselben, bereits gezogenen `rr()`-Wurfs -- kein zweiter Zufallszug, keine
    // neue Formel, derselbe gueltig-Wert wie bisher bleibt die Wertungsgrundlage. Bei einem
    // KNAPPEN Urteil (Marge nahe der Schwelle) zeigen zwei Lampen sofort die Mehrheit, die
    // DRITTE (abweichende) schaltet erst 0,4s spaeter um ("Kampfrichter uneins") --
    // `zug._revealT` ist derselbe Enthuellungs-Zeitstempel, den jeder andere Lampen-/
    // Tafel-Wechsel dieser Buehne ohnehin schon reveal-gegatet liest.
    const zug=letzterHebenZug;
    const gueltig=zug?zug.r.gueltig:null;
    const marge=zug?zug.r.marge:null;
    const KNAPP_SCHWELLE_GUELTIG=0.15, KNAPP_SCHWELLE_UNGUELTIG=-0.10;
    const KNAPP_VERZOEGERUNG=0.4;
    let dissentIdx=null, mehrheitWeiss=gueltig;
    if(gueltig!=null && marge!=null){
      if(gueltig && marge<=KNAPP_SCHWELLE_GUELTIG){ mehrheitWeiss=true; dissentIdx=2; }
      else if(!gueltig && marge>=KNAPP_SCHWELLE_UNGUELTIG){ mehrheitWeiss=false; dissentIdx=0; }
    }
    const seitEnthuellung=zug?(buehneT-(zug._revealT||0)):0;
    const dissentAktiv=dissentIdx!=null && seitEnthuellung>=KNAPP_VERZOEGERUNG;
    const lampY=platY-24;
    [-1,0,1].forEach((i,idx)=>{
      const lx=W/2+i*22;
      const lampenWeiss=gueltig==null?null:((dissentAktiv&&idx===dissentIdx)?!mehrheitWeiss:mehrheitWeiss);
      ctx.beginPath();ctx.arc(lx,lampY,7,0,Math.PI*2);
      ctx.fillStyle=lampenWeiss==null?"#3a3d46":(lampenWeiss?"#f2ede0":"#c0392b");
      ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle="#15161a";ctx.stroke();
      if(lampenWeiss!=null){
        ctx.save();ctx.globalAlpha=0.5;ctx.fillStyle=lampenWeiss?"#fff9e8":"#ff5b45";
        ctx.beginPath();ctx.arc(lx,lampY,12,0,Math.PI*2);ctx.fill();ctx.restore();
      }
    });
    // "KAMPFRICHTER UNEINS" — Hinweistext, nur waehrend die abweichende Lampe tatsaechlich
    // zeigt (also erst nach der 0,4s-Verzoegerung, dasselbe Fenster wie oben).
    if(dissentAktiv){
      ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.fillStyle="#c7ccd6";
      ctx.fillText(gueltig?"knapp gültig — Kampfrichter uneins":"so knapp ungültig",W/2,lampY-14);
    }
    // ANZEIGETAFEL oben rechts: Uebung, Versuch, angesagte kg — liest ausschliesslich
    // letzterHebenZug, dieselbe Datenquelle wie die Textkarte in zeichneHeben().
    // tafelY unter der HTML-Team-Karte oben rechts (".card"/aufgetreten-Zeile, DOM-Overlay
    // ausserhalb des Canvas) statt darueber — sonst kollidieren beide Textbloecke, s.
    // Sicht-QA-Screenshot dieses PRs (docs/design/gewichtheben-nachher-10-09.png, erste
    // Fassung).
    // TAFELHOEHE (Broadcast-Audit Runde 2, 30.09., Punkt 26): 80 -> 98px, weil die
    // "Naechster"-Zeile unten jetzt zweizeilig ist (s. dort) -- ohne die zusaetzlichen
    // 18px liefe die "zieht nach"-Zeile aus dem Kasten.
    // 98 -> 122px (Paket B, B1, 06.10.): die Versuchsuhr zieht aus der Bannerzone in genau
    // diese Tafel (s. Kommentar beim neuen VERSUCHSUHR-Block unten) und braucht eine eigene
    // Zeile -- alle Zeilen darunter ruecken um denselben TAFEL_UHR_SHIFT nach unten, damit
    // keine zwei Zeilen uebereinander landen. CANVAS-RAND GEPRUEFT (B1-Auftrag): tafelX+
    // tafelW = W-146+132 = W-14, bleibt bei jeder Breite 14px innerhalb des Canvas rechts;
    // die Hoehe reicht jetzt bis tafelY+122=186 -- etwas TIEFER als die Plattform-Schattenkante
    // (platY-4=184) reicht, aber das liegt in einer ganz anderen Spalte: die Plattform sitzt
    // bei X 331-909 (W/2±platW/2, s. bodenHeben() weiter unten), die Tafel bei X 1094-1226 --
    // keine X-Ueberschneidung, also auch keine Y-Kollision trotz der paar Pixel Ueberlapp.
    const TAFEL_UHR_SHIFT=24;
    // SEITENRAND (05.12.): liegt die Tafel unter dem Kartenstapel der App (rechts), rutscht sie unter dessen Unterkante (Host: __arena.seitenRand).
    const tafelX=W-146, tafelW=132, tafelH=98+TAFEL_UHR_SHIFT;
    const tafelY=(SEITEN_RAND_R>0&&tafelX+tafelW>W-SEITEN_RAND_R)?Math.min(H*0.40,Math.max(64,SEITEN_UNTEN_R+4)):64;
    ctx.fillStyle="#0c0d10";ctx.fillRect(tafelX,tafelY,tafelW,tafelH);
    ctx.strokeStyle="#3a3d46";ctx.lineWidth=1;ctx.strokeRect(tafelX,tafelY,tafelW,tafelH);
    // GOLDENER ZIERSTREIFEN oben, wie die goldene Bandenkante bei bodenEis() — dasselbe
    // Akzent-Prinzip, hier auf die Anzeigetafel uebertragen, damit sie zur restlichen
    // Buehnen-Goldakzentuierung passt statt als reine Graubox zu stehen.
    ctx.strokeStyle="rgba(242,195,77,.75)";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(tafelX,tafelY+1);ctx.lineTo(tafelX+tafelW,tafelY+1);ctx.stroke();
    ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle="#f2c34d";
    ctx.fillText(zug?(zug.r.uebung==="reissen"?"REISSEN":"STOSSEN"):"—",tafelX+10,tafelY+16);
    ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#c7ccd6";
    ctx.fillText(zug?("Versuch "+zug.r.versuch+"/"+hebenVersucheAnzahl()):"wartet",tafelX+10,tafelY+32);
    ctx.font="700 16px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
    ctx.fillText(zug?(sinclairAnzeige(zug.r.kg,zug.u.groesse)+" kg"):"—",tafelX+10,tafelY+46);
    // VERSUCHSUHR ALS TAFEL-ZEILE (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): zog
    // bisher zentriert in die Bannerzone (zeichneHeben(), uhrY=H*0.27) -- GENAU dort, wo
    // auch #bbugcallout erscheint (positioniereCallout() legt den Banner unter #bbug, der
    // bei schmalen Fensterbreiten bis zu 44% der Leinwandhoehe braucht, s. Kommentar bei
    // kuerBahn() weiter oben); die Fuellgrafik verschwand dadurch jedesmal, wenn ein
    // Highlight-Banner kam. Die Anzeigetafel hier ist ein HTML-unabhaengiger Fixpunkt oben
    // rechts, derselbe Ort, an dem Uebung/Versuch/kg schon kollisionsfrei stehen -- keine
    // neue Uhr, nur derselbe Rest/Fortschritt wie vorher (buehneAkt/art.rundenDauer,
    // zeitFaktor() fuer die ECHTE Sekunde, dasselbe Muster wie updateHudBuehne()). Schrift
    // 12px (Auftrag: "mindestens 12px", vorher 9,5px), letzte Sekunde rot statt Gold.
    // KEIN sfx("gewichtheben","hupe"): dieser Ton liegt im TON_KATALOG ausdruecklich im
    // Sandsack-Finale-Abschnitt ("ein echtes Spiel loest sie nie aus", s. dort) -- ein
    // echtes Spiel loest sie HIER ausgeloest haette genau diesen Satz falsch gemacht und
    // die beiden laut Auftrag strikt getrennten Pakete doch vermischt. Rein visuell bleibt
    // der Fix vollstaendig additiv, ohne das reservierte Sandsack-Geraeusch anzutasten.
    {
      const restEcht=Math.max(0,buehneAkt*zeitFaktor());
      const fortschritt=Math.max(0,Math.min(1,1-buehneAkt/(art.rundenDauer||1)));
      const letzteSekunde=restEcht<1;
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=letzteSekunde?"#e3523f":"#d6ac36";
      ctx.fillText("Nächster: "+Math.ceil(restEcht)+" s",tafelX+10,tafelY+64);
      const uhrBarW=tafelW-20,uhrBarH=4,uhrBarX=tafelX+10,uhrBarY=tafelY+72;
      ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(uhrBarX,uhrBarY,uhrBarW,uhrBarH);
      ctx.fillStyle=letzteSekunde?"#e3523f":"#d6ac36";
      ctx.fillRect(uhrBarX,uhrBarY,uhrBarW*fortschritt,uhrBarH);
    }
    // NAECHSTE ANSAGE (H2.2, Broadcast-Optik-Recherche 27.09., Klasse A): "Nächster Versuch:
    // Draco, 127 kg" — Taktik am Meldetisch (Doku 2.1, belegt). `buehneQueue[buehneZeiger]`
    // ist genau der naechste Teilnehmer, der als naechstes dequeued wird (reine Ablesung,
    // kein Schreiben) — sein naechster, noch nicht enthuellter Rundeneintrag traegt die
    // ANGESAGTE Last, die im Wettkampf oeffentlich am Meldetisch steht, bevor der Versuch
    // beginnt (kein Spoiler des ERGEBNISSES, nur der Last, genau wie beim laufenden Versuch
    // oben).
    //
    // SPOILER-FALLE (H2.2 woertlich): ein Fehlversuch senkt die naechste Last des SELBEN
    // Hebers um HEBEN_FEHL_REDUKTION — die naechste Ansage verriete also, ob der LAUFENDE
    // Versuch misslingt, wenn sie schon waehrend dessen Animation erscheint. Deshalb NUR
    // zeigen, wenn der laufende Versuch schon aufgeloest ist (u.vizPhase ist "hoch" oder
    // "ablage", dieselbe Grenze wie bei der Versuchstafel H1) — das ist zugleich die echte
    // Reihenfolge: die neue Ansage kommt nach dem Urteil.
    if(zug){
      const phaseJetzt=zug.u.vizPhase||hebePhase(zug.u);
      if(phaseJetzt==="hoch"||phaseJetzt==="ablage"){
        const naechsterU=buehneQueue[buehneZeiger];
        const naechsteR=naechsterU?naechsterU.runden[naechsterU.aktuell+1]:null;
        if(naechsterU&&naechsteR){
          // ZEILENUMBRUCH (Broadcast-Audit Runde 2, 30.09., Punkt 26): "Nächster: Lava
          // Golem, 247 kg" ragte bei langen Namen rechts aus dem Canvas -- die Zeile lief
          // ungebrochen und ungeprueft ueber die Tafelbreite (132px) UND teils ueber den
          // Canvasrand (W) selbst hinaus. Fix: Label und "Name, kg" auf zwei Zeilen, wie
          // die Audit-Empfehlung es vorschlaegt -- keine neue Information, nur Umbruch.
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#5f6675";
          const kgTxt=sinclairAnzeige(naechsteR.kg,naechsterU.groesse)+" kg";
          const naechsterName=naechsterU.n.length>13?naechsterU.n.slice(0,12)+"…":naechsterU.n;
          ctx.fillText("Nächster:",tafelX+10,tafelY+58+TAFEL_UHR_SHIFT);
          ctx.fillStyle="#c7ccd6";
          ctx.fillText(naechsterName+", "+kgTxt,tafelX+10,tafelY+69+TAFEL_UHR_SHIFT);
          // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD
          // SICHTBAR" — ersetzt die vorherige reine Delta-Zeile ("↑ zieht nach, +N kg",
          // gegen den EIGENEN vorigen Versuch) durch den tatsaechlichen Meldetisch-Moment:
          // die geplante Ansage, bevor der Duellstand sie ueberschrieben hat
          // (`naechsteR.ansageAlt`, s. lastFuer()-Kommentar in hebeUebung()), durchgestrichen,
          // dahinter der neue Wert. Reine Anzeige: beide Zahlen stehen schon fest, kein
          // Spoiler des ERGEBNISSES (nur der Last, wie die Zeile darueber).
          if(naechsteR.ansageAlt!=null){
            const altTxt=sinclairAnzeige(naechsteR.ansageAlt,naechsterU.groesse)+" kg";
            const neuTxt=" → "+sinclairAnzeige(naechsteR.kg,naechsterU.groesse)+" kg";
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.fillStyle="#8a93a3";
            ctx.fillText(altTxt,tafelX+10,tafelY+91+TAFEL_UHR_SHIFT);
            const altW=ctx.measureText(altTxt).width;
            ctx.strokeStyle="#8a93a3";ctx.lineWidth=1;
            ctx.beginPath();ctx.moveTo(tafelX+10,tafelY+91+TAFEL_UHR_SHIFT);ctx.lineTo(tafelX+10+altW,tafelY+91+TAFEL_UHR_SHIFT);ctx.stroke();
            ctx.fillStyle="#d6ac36";
            ctx.fillText(neuTxt,tafelX+10+altW,tafelY+91+TAFEL_UHR_SHIFT);
          }
        }
      }
    }
    // KREIDE-/MAGNESIAKISTE, unten links auf der Plattformkante.
    ctx.fillStyle="#e9e6de";ctx.fillRect(W*0.08,platY+platH-14,26,14);
    ctx.strokeStyle="#9a9788";ctx.lineWidth=1;ctx.strokeRect(W*0.08,platY+platH-14,26,14);
    // HANTELSTAENDER am rechten Rand — zwei Saeulen mit je drei liegenden Scheiben, jetzt MIT
    // Quertraeger oben und Grundplatte unten (Chris' Sicht-QA-Notiz: die zwei blossen
    // Staender-Stangen ohne Verbindung lasen sich wie ein einzelner Stuhl; ein Quertraeger
    // plus Standflaeche macht daraus eindeutig ein Gewichtbaum-Gestell).
    const staX=W*0.90, staTopY=platY+platH-40, staBotY=platY+platH-2;
    ctx.fillStyle="#241f18"; ctx.fillRect(staX-6,staBotY,30,4);
    ctx.strokeStyle="#5c5346";ctx.lineWidth=3;
    for(const dx of [0,18]){
      ctx.beginPath();ctx.moveTo(staX+dx,staBotY);ctx.lineTo(staX+dx,staTopY);ctx.stroke();
    }
    ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(staX-4,staTopY);ctx.lineTo(staX+22,staTopY);ctx.stroke();
    ctx.fillStyle="#3a3227";
    for(const dy of [0,7,14]){
      ctx.beginPath();ctx.ellipse(staX+3,staTopY+dy,9,3,0,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(staX+15,staTopY+dy,9,3,0,0,Math.PI*2);ctx.fill();
    }
  }

  // ================== EISKUNSTLAUF: EISFLAECHE STATT PODEST (bodenEis) ==================
  // Opus-Plan 10.09., Ziel 2, Abschnitt 5.2. Sicht-QA-Befund (docs/design/
  // sicht-qa-10-09-eiskunstlauf.png): "Es gibt kein Eis. Die Kuer laeuft auf
  // bodenBuehne() — dunkelviolettes Podest mit Scheinwerferkegeln." Vorbild ist
  // eisflaeche() weiter oben (bislang nur fuer Hockey) — uebernommen werden Idee und
  // Farbwelt (kalter Verlauf, weisse Bande, goldene Kante), AUSDRUeCKLICH NICHT der
  // Hockey-Aufbau: keine blaue Linie, kein Bullykreis, kein Tor. `eisRundweg()` (bei
  // eisflaeche() definiert) ist eine reine Pfad-Routine aus einem {l,r,o,u,ecke}-Objekt
  // und kennt kein Hockey-spezifisches Detail — hier mit eigenen Grenzen wiederverwendet,
  // keine Kopie. `kuerFlaeche()` (weiter oben) ist die EINE Stelle, aus der das Oval
  // kommt. Die BEWEGUNG begrenzt sie seit dem Spotlight-Umbau (13.09.) nicht mehr — dafuer
  // gibt es kuerBahn()/kuerWarte()/kuerKiss(), s. dortigen Kommentar; auch diese drei
  // stehen an genau einer Stelle, damit Bewegung und Zeichnung nie auseinanderlaufen.
  // Publikums-Loop, dasselbe Muster wie hebenPublikumAn/tonLoopStart("gewichtheben") bei
  // bodenHeben() und takeshiPublikumAn/tonLoopStart("takeshis-castle") bei
  // bodenTakeshiRoute() — die Flagge wird in bodenBuehne() (Wechsel auf eine andere
  // Buehnen-Disziplin) UND in reset() (naechster Kampf, s. dort fuer die N1-Falle)
  // zurueckgesetzt.
  let eiskunstlaufPublikumAn=false;
  function bodenEis(){
    if(!eiskunstlaufPublikumAn){ tonLoopStart("eiskunstlauf"); eiskunstlaufPublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Halle bzw. Waldsee
    // aus der PixelLab-Szene, das Eis der Szene schon genau im eisRundweg(k) unten. Ersetzt Verlauf,
    // Lichtkegel, Bodenband und die gemalte Eisflaeche; Bande, Fuehrungssaum, Balken, Kampfgericht,
    // Startbereich und Kiss-and-Cry zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    const bg=ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#11151f");bg.addColorStop(1,"#080a10");
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // Scheinwerferkegel von oben — dieselbe Bauart wie bodenBuehne(), nur kaelteres Licht,
    // damit die Kulisse trotz eigener Eisflaeche denselben Buehnen-Rahmen behaelt.
    for(const x of [W*0.22,W*0.5,W*0.78]){
      const s=ctx.createRadialGradient(x,0,10,x,H*0.55,W*0.28);
      s.addColorStop(0,"rgba(210,235,255,.16)");s.addColorStop(1,"rgba(210,235,255,0)");
      ctx.fillStyle=s;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-90,H);ctx.lineTo(x+90,H);
      ctx.closePath();ctx.fill();
    }
    // Zuschauerraenge unten — wie bodenBuehne()s dunkle Reihen, dieselbe Bauart.
    ctx.fillStyle="#171c26";ctx.fillRect(0,H*0.90,W,H*0.10);
    ctx.strokeStyle="rgba(255,255,255,.08)";ctx.lineWidth=1;
    for(let i=1;i<10;i++){ctx.beginPath();ctx.moveTo(i*W/10,H*0.90);ctx.lineTo(i*W/10,H);ctx.stroke();}
    }

    const F=kuerFlaeche();
    const k={l:F.cx-F.ax*1.18,r:F.cx+F.ax*1.18,o:F.cy-F.ay*1.34,u:F.cy+F.ay*1.34,ecke:56};
    // Eisflaeche: derselbe kalte Verlauf wie eisflaeche() (Hockey), eigene Grenzen.
    const eis=ctx.createLinearGradient(0,k.o,0,k.u);
    eis.addColorStop(0,"#dce9f2");eis.addColorStop(0.5,"#eef5fa");eis.addColorStop(1,"#d3e2ee");
    if(!mitKulisse){eisRundweg(k,0);ctx.fillStyle=eis;ctx.fill();}
    ctx.lineWidth=6;ctx.strokeStyle="#f2f4f7";eisRundweg(k,0);ctx.stroke();
    // Goldene Bandenkante — der eine Farbakzent, den der Plan ausdruecklich nennt.
    ctx.lineWidth=2;ctx.strokeStyle="rgba(214,172,54,.85)";eisRundweg(k,4);ctx.stroke();

    // FUEHRUNG IM BILD (Broadcast-Praesentation Runde 2, 22.09., Vorschlag 2a+2c, umgesetzt
    // 26.09.). Chris woertlich: "da fehlt mir auf dem eis noch ein gefuehl dafuer fuer wen
    // es gut laeuft und fuer wen weniger gut da kann man eigentlich nur links auf die
    // grafik gucken". Beide Ebenen lesen ausschliesslich kuerEisFuehrung() -- dieselbe
    // Sortierung wie die Zwischenstand-Tafel (zeichneEisStand), keine zweite Berechnung,
    // kein neuer Wert, nichts geschrieben ausser den beiden rein zeichnerischen
    // Modulvariablen eisBandeSide/eisBandeSeit (Crossfade-Zeitpunkt).
    const fuehrung=kuerEisFuehrung();
    if(fuehrung && fuehrung.side!=null){
      // (a) BANDENLICHT: die Bande selbst leuchtet in der Farbe des fuehrenden Teams --
      // dezent im Dauerzustand (30% Deckkraft), fuer 1,4s nach einem Fuehrungswechsel voll
      // gesaettigt (Voreinstellung aus Abschnitt 9, Frage 2 des Konzepts: "permanent, aber
      // dezent, beim Wechsel kurz voll"). Liegt zwischen der weissen Aussenkante (0px) und
      // der goldenen Innenkante (4px), damit beide sichtbar bleiben.
      if(eisBandeSide!==fuehrung.side){ eisBandeSide=fuehrung.side; eisBandeSeit=buehneT; }
      const seitWechsel=buehneT-eisBandeSeit;
      const voll=Math.max(0,Math.min(1,1-seitWechsel/1.4));
      ctx.globalAlpha=0.30+0.65*voll;
      ctx.lineWidth=4;
      ctx.strokeStyle=fuehrung.side===0?css("--home"):css("--away");
      eisRundweg(k,1.5);ctx.stroke();
      ctx.globalAlpha=1;

      // (c) VORSPRUNGSBALKEN: waagerechter Balken knapp innerhalb der oberen Bande, in der
      // Mitte geteilt, der sich zur fuehrenden Seite hin fuellt -- Laenge aus der bisher
      // enthuellten Punktdifferenz relativ zur bisher enthuellten Gesamtpunktzahl. Chris'
      // "wer besiegt wen aktuell" als Teamfrage im Bild statt nur im Panel links. Liegt
      // deutlich oberhalb der Kuerbahn (kuerBahn(): Sprite-Kopf ab H*0.26) und unterhalb der
      // Zwischenstand-Tafel (vertikal um H*0.5 zentriert) -- keine Ueberlappung mit beiden.
      const gesamt=fuehrung.heim+fuehrung.gast;
      if(gesamt>0){
        const anteil=Math.max(-1,Math.min(1,(fuehrung.heim-fuehrung.gast)/gesamt));
        const bw=(k.r-k.l)*0.62, bx0=(k.l+k.r)/2-bw/2, by=k.o+16, bh=6, mitte=bx0+bw/2;
        ctx.fillStyle="rgba(16,20,28,.68)"; ctx.fillRect(bx0,by,bw,bh);
        ctx.strokeStyle="rgba(255,255,255,.20)"; ctx.lineWidth=1; ctx.strokeRect(bx0,by,bw,bh);
        const fuell=(bw/2)*Math.abs(anteil);
        // Heim fuellt nach LINKS, Gast nach RECHTS (Konzept 5.2c: "der sich nach links
        // (Heim) oder rechts (Gast) fuellt").
        ctx.fillStyle=anteil>=0?css("--home"):css("--away");
        if(anteil>=0) ctx.fillRect(mitte-fuell,by+1,fuell,bh-2); else ctx.fillRect(mitte,by+1,fuell,bh-2);
        ctx.strokeStyle="rgba(255,255,255,.4)"; ctx.beginPath();
        ctx.moveTo(mitte,by); ctx.lineTo(mitte,by+bh); ctx.stroke();
      }
    }

    // Kampfgericht-Tisch, unterhalb der Bande am unteren Rand.
    ctx.fillStyle="#232838";ctx.fillRect(W*0.36,k.u+6,W*0.28,15);
    ctx.strokeStyle="rgba(255,255,255,.16)";ctx.lineWidth=1;ctx.strokeRect(W*0.36,k.u+6,W*0.28,15);
    ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#c7cedb";ctx.textAlign="center";
    ctx.fillText("KAMPFGERICHT",W*0.5,k.u+16);

    // STARTBEREICH UND KISS-AND-CRY (13.09.). Zwei Markierungen an der rechten Bande,
    // damit die beiden Warteplaetze der Spotlight-Rotation (kuerWarte()/kuerKiss(), s.
    // dort) als Orte lesbar sind und nicht wie zufaellig herumstehende Figuren. Reine
    // Canvas-Primitiven wie der Kampfgericht-Tisch darueber — kein neues Asset, dasselbe
    // Prinzip wie die Hantel bei Gewichtheben.
    const wo=kuerWarte(0), wu=kuerWarte(5), kk=kuerKiss();
    ctx.strokeStyle="rgba(110,140,170,.38)"; ctx.lineWidth=1.5;
    ctx.setLineDash([5,5]);
    ctx.beginPath(); ctx.moveTo(wo.x,wo.y-26); ctx.lineTo(wu.x,wu.y+18); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(90,120,150,.85)";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText("STARTBEREICH",wo.x,wo.y-34);
    // Kiss-and-Cry: Bank plus kleiner Monitor-Sockel. Im echten Wettkampf liegt sie in
    // einer Ecke der Eisflaeche, hier an der rechten Bande unterhalb des Startbereichs.
    ctx.fillStyle="rgba(35,40,56,.85)";
    ctx.fillRect(kk.x-34,kk.y+13,68,9);
    ctx.strokeStyle="rgba(214,172,54,.45)"; ctx.lineWidth=1;
    ctx.strokeRect(kk.x-34,kk.y+13,68,9);
    ctx.fillStyle="rgba(20,26,36,.75)"; ctx.fillRect(kk.x-12,kk.y+24,24,8);
  }

  function zeichneBuehne(){
    // BODEN-DISPATCH (Opus-Plan 10.09., Ziel 2, Abschnitt 5.2, erweitert per Opus-Review
    // PR #879, Abschnitt 8): Gewichtheben und Eiskunstlauf bekommen je eine eigene
    // Bodenzeichnung statt des generischen violetten Podests -- dasselbe Muster wie der
    // Zweig direkt darunter (art.heben/schach/cypher/duett), nur fuer den BODEN statt fuer
    // die Teilnehmer-Zeichnung. Faellt ein spaeterer Agent eine weitere eigene Boden-
    // funktion dazu, ist das eine weitere else-if-Zeile hier, keine Umstrukturierung.
    const art=BB();
    // SANDSACK-FINALE VORSCHAU (Paket 2, Task #58): exklusiv auf `sandsackVorschauAktiv`
    // gegated, s. Kommentar bei buehnenBewegung() oben -- bei jedem echten Spielstand false.
    // WEG C PARALLEL (Stufe 3): Buehnenbild der Schicht, nur mit gebauter Szene.
    if(art.heben && SANDSACK_PAR_SZENE){ zeichneSandsackParBuehne(art); return; }
    if(art.heben && sandsackVorschauAktiv && typeof zeichneSandsackBuehne==="function"){ zeichneSandsackBuehne(art); return; }
    // SHOWCASE (PR S1, Konzept 17.09.): eigener Boden statt des generischen Podests --
    // dasselbe else-if-Muster wie Heben/Eiskunstlauf, s. bodenShowcase() oben.
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, D2.a): genau die weitere
    // else-if-Zeile, die der Kommentar oben ankuendigt -- s. bodenWettessen() oben.
    if(art.heben)bodenHeben(); else if(art.duett)bodenEis(); else if(art.showcase&&typeof bodenShowcase==="function")bodenShowcase(); else if(art.wettessen&&typeof bodenWettessen==="function")bodenWettessen(); else if(art.schatzsuche&&typeof bodenSchatzsuche==="function")bodenSchatzsuche(); else if(art.tennis&&typeof bodenTennis==="function")bodenTennis(); else bodenBuehne();
    // GEWICHTHEBEN BEKOMMT EIN EIGENES BUEHNENBILD (Plan Schritt S2, Abschnitt 7): zwei
    // Heber mittig statt zwoelf Teilnehmer in zwei Reihen — echtes Gewichtheben zeigt nie
    // mehr als ein Duell gleichzeitig auf der Plattform. Die anderen sechs Buehnen-
    // Disziplinen (Auftritte, Speed-Schach/I-Spy-Duelle) behalten das Reihenbild.
    if(art.heben){ zeichneHeben(art); return; }
    if(art.schach){ zeichneSchach(art); return; }
    if(art.cypher){ if(ttBauteAktiv&&gauntletReihen)zeichneBreakingTagTeam(art); else zeichneBreaking(art); return; }
    // TENNIS (Feinschliff 14.09.): eigener Zweig, exklusiv auf `art.tennis` gegated (s.
    // BUEHNE_ART.tennis) — dasselbe Muster wie die drei Zweige direkt oberhalb. Schlaeger an
    // der Hand (DISZIPLIN_PROP.tennis) + Ballwechsel-Visualisierung, s. zeichneTennis()
    // unten. Aendert nichts an Eiskunstlauf (eigener Duett-Zweig direkt darunter) oder den
    // verbleibenden Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis-Buehnen (I-Spy/
    // Showcase/Fechten/Wettessen), die ueber die jeweils eigenen Zweige unten laufen.
    if(art.tennis){ zeichneTennis(art); return; }
    // FECHTEN (Ziel 10, 16.09.): eigener Zweig, exklusiv auf `art.fechten` gegated (s.
    // BUEHNE_ART.fechten) — dasselbe Muster wie die vier Zweige oberhalb. Eigene Fechtbahn +
    // Degen an der Hand (DISZIPLIN_PROP.fechten) + Ausfallschritt-/Parade-Bewegung, s.
    // stepFechten()/zeichneFechten() weiter unten. Aendert nichts an den verbleibenden
    // Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis/Nicht-Fechten-Buehnen (I-Spy/
    // Showcase/Wettessen), die ueber die jeweils eigenen Zweige unten laufen.
    if(art.fechten){ zeichneFechten(art); return; }
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.a): eigener
    // Zweig, exklusiv auf `art.wettessen` gegated (s. BUEHNE_ART.wettessen) — dasselbe
    // Muster wie die fuenf Zweige oberhalb. Banketttafel (bodenWettessen()) + Latz-
    // Serviette/Tellerstapel/Magen-Meter, s. zeichneWettessen() weiter unten. Aendert
    // nichts an I-Spy/Showcase, die weiterhin den generischen bzw. eigenen Zweig darunter
    // durchlaufen.
    if(art.wettessen){ zeichneWettessen(art); return; }
    // SHOWCASE (PR S0, Talentshow-Konzept 17.09., docs/design/showcase-talentshow-konzept-
    // 17-09.md Abschnitt 5): eigener Zweig, exklusiv auf `art.showcase` gegated (s.
    // BUEHNE_ART.showcase) -- dasselbe Muster wie die fuenf Zweige oberhalb. Fuer PR S0
    // zeichnet zeichneShowcase() noch 1:1 denselben generischen Zweig weiter (s. dessen
    // Funktionskopf) -- Buehnenbild (PR S1) und die sechs Acts (PR S2) folgen. Aendert
    // nichts an I-Spy, das weiterhin den generischen Zweig unten durchlaeuft.
    if(art.showcase && typeof zeichneShowcase==="function"){ zeichneShowcase(art); return; }
    // EISKUNSTLAUF-DUETT (#856/#857): eigener Zweig, exklusiv auf `art.duett` gegated —
    // die einzige Beruehrung mit diesem geteilten Dispatcher, s. Kommentar bei
    // zeichneDuett() unten. Die verbleibende Nicht-Heben/Nicht-Schach/Nicht-Breaking/
    // Nicht-Tennis/Nicht-Fechten/Nicht-Wettessen/Nicht-Showcase-Buehne (I-Spy) durchlaeuft
    // den generischen Zweig darunter weiterhin unveraendert.
    if(art.duett){ zeichneDuett(art); return; }
    // I-SPY (PR 3, Buehnenbild/Bewegung/Lupe, Konzept 5): eigener Zweig, exklusiv auf
    // `art.schatzsuche` gegated (s. BUEHNE_ART["i-spy"]) — dasselbe Muster wie die sechs
    // Zweige oberhalb. Escape-Room-Fundorte (bodenSchatzsuche()) + Gehen/Suchen/Ergebnis-
    // Bewegung + Lupe an der Hand, s. stepSchatzsuche()/zeichneSchatzsuche() weiter unten.
    // Die verbleibende Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis/Nicht-Fechten/
    // Nicht-Wettessen/Nicht-Showcase/Nicht-Duett-Buehne durchlaeuft weiterhin den
    // generischen Zweig darunter unveraendert (heute: keine).
    if(art.schatzsuche && typeof zeichneSchatzsuche==="function"){ zeichneSchatzsuche(art); return; }
    // Zwei Reihen — V-W oben, A-A unten — jeder Teilnehmer als stehende Figur mit
    // Punktesaeule darunter. Wer gerade dran war, bekommt kurz eine Ausfallpose (lunge).
    const jeReihe=Math.max(TEILNEHMER.filter(u=>u.side===0).length,1);
    const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
    [0,1].forEach(side=>{
      const g=TEILNEHMER.filter(u=>u.side===side);
      const y=side===0?H*0.32:H*0.66;
      g.forEach((u,i)=>{
        const x=90+(W-180)*(g.length>1?i/(g.length-1):0.5);
        ctx.globalAlpha=u.lunge>0?1:0.92;
        const c=side===0?css("--home"):css("--away");
        ctx.fillStyle=c;ctx.globalAlpha=0.20;
        ctx.beginPath();ctx.ellipse(x,y+19,16,6,0,0,6.3);ctx.fill();
        ctx.globalAlpha=1;
        zeichneSprite(ctx,u,x,y);
        ctx.textAlign="center";ctx.textBaseline="middle";
        const schrift=(txt,dy,farbe,groesse)=>{
          ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
          ctx.strokeText(txt,x,y+dy);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy);
        };
        schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,44,c,9.5);
        if(art.duell){
          // DUELL: der LAUFENDE Vorteil bis zum enthuellten Zug, nicht der fertige
          // Endstand. u.vorteil ist das Endergebnis der ganzen Partie und stand vorher
          // hier — verriet das Ergebnis, bevor auch nur ein Zug gezeigt wurde (ein Brett
          // zeigte "-606 Vorteil" bei "Zug 0/10"). u.verlauf[u.aktuell] ist der Stand
          // NACH dem zuletzt enthuellten Zug; vor dem ersten Zug (aktuell=-1) neutral.
          const v=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
          schrift((v>0?"+":"")+v+" Vorteil",56,v>0?css("--ok"):(v<0?css("--crit"):"#8a93a3"),9);
          const maxVorteil=Math.max(1,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
          const w=30,mitte=x,halb=Math.min(w/2,(w/2)*Math.abs(v)/maxVorteil);
          ctx.fillStyle=css("--line");ctx.fillRect(mitte-w/2,y+64,w,3);
          ctx.fillStyle=v>=0?css("--ok"):css("--crit");
          ctx.fillRect(v>=0?mitte:mitte-halb,y+64,halb,3);
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
          ctx.fillText("Brett "+((u.brett??0)+1)+" · Zug "+(u.aktuell+1)+"/"+art.rundenN,x,y+74);
          // TREFFERSTAND (Option 2, s. BUEHNE_ART.fechten-Kommentar): eigene, kleine
          // Zeile neben der Vorteils-Anzeige — Zierde, kein zweiter Wertungsmassstab
          // (der bleibt v/u.vorteil oben). Nur Fechten fuehrt u.treffer, die uebrigen
          // Duell-Buehnen (Schach/Tennis/I-Spy) zeigen diese Zeile deshalb gar nicht.
          if(art.fechten){
            const fechtGegner=TEILNEHMER.find(gg=>gg.brett===u.brett&&gg.side!==u.side);
            ctx.fillText("Treffer "+(u.treffer||0)+":"+(fechtGegner?fechtGegner.treffer||0:0),x,y+84);
          }
        } else {
          schrift(String(u.summe)+" Pkt",56,"#dfe6ef",9);
          // Punktesaeule: wie weit im Feld, nicht absolut — sonst waere Gewichtheben
          // (kurze Zahlen) neben Wettessen (viele Runden) optisch schief.
          const w=30,p=Math.min(1,u.summe/maxSumme);
          ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+64,w,3);
          ctx.fillStyle=css("--ok");ctx.fillRect(x-w/2,y+64,w*p,3);
          // Fortschritt: wie viele Durchgaenge schon enthuellt
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
          ctx.fillText((u.aktuell+1)+"/"+art.rundenN,x,y+74);
        }
      });
    });
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const u=TEILNEHMER.find(x=>x.id===f._teilnehmer);
        if(u){const seite=u.side, g=TEILNEHMER.filter(x=>x.side===seite);
          const i=g.indexOf(u);
          const x=90+(W-180)*(g.length>1?i/(g.length-1):0.5);
          const y=(seite===0?H*0.32:H*0.66)-30-((1-f.life)*20);
          ctx.fillText(f.txt,x,y);
        }
      }
      ctx.globalAlpha=1;
    }
  }

  // ================== TENNIS: EIGENES BUEHNENBILD (Feinschliff 14.09.) ==================
  // Exklusiv auf `art.tennis` gegated (BUEHNE_ART.tennis) — I-Spy/Fechten/Showcase/
  // Wettessen durchlaufen den generischen Zweig in zeichneBuehne() (oben) unveraendert
  // weiter, genau das von den Vorgaenger-Zweigen (Heben/Schach/Breaking/Duett) verlangte
  // Muster: eigener Flag, eigene Funktion, kein Eingriff in den geteilten Zweig.
  //
  // Zeilen-Geometrie und Vorteils-Beschriftung sind wortgleich aus dem generischen Zweig
  // uebernommen (dieselbe Positionsformel `90+(W-180)*i/(g.length-1)`, dieselbe "Vorteil"-
  // Anzeige) — kein Layout-Risiko, nur zwei rein optische Ergaenzungen obendrauf:
  //
  //   1. Ein Schlaeger an der Hand (DISZIPLIN_PROP.tennis/zeichneSchlaeger, Aufrufstelle in
  //      zeichneSprite), der bei u.lunge>0 in die Ausholpose schwingt. Vorher schwang hier
  //      ein unbewaffneter Faustschlag — DISZIPLIN_WAFFE.tennis ist bewusst null (ein
  //      Schlaeger ist keine "Waffe"), aber bis hierher gab es keinen Ersatz dafuer.
  //   2. Ein Ball, der bei jeder frischen Enthuellung von der Hand des gerade enthuellten
  //      Spielers zu dessen Brett-Gegner fliegt (u.brett gruppiert die Paare, s. bauBuehne()
  //      "DUELL-VARIANTE") und bei einem Fehlschlag (r.ereignis===art.failWort) auf halber
  //      Strecke absinkt statt anzukommen — derselbe Ass/Netzroller-Gegensatz, den
  //      tennis.tsx (die produktive Arena-Buehnen-Komponente) schon zeigt, hier zum ersten
  //      Mal auch im Mockup-Motor.
  //
  // BEIDE ERGAeNZUNGEN LESEN AUSSCHLIESSLICH BEREITS VORHANDENE FELDER (u.lunge/u.aktuell/
  // u.runden/u.brett/u.side/u.vorteil/u.verlauf) — kein neuer buehnenBewegung()-Zweig, kein
  // neues Feld auf `u`, rr() wird nirgends aufgerufen. Der Ball-Fortschritt kommt direkt aus
  // u.lunge selbst (0,5 im Enthuellungs-Frame -> 0 nach 0,5 realen Sekunden, s. stepBuehne()
  // ":13167/:13182") statt einer eigenen Uhr — disziplinProbe()/miss-alle-disziplinen.mjs
  // lesen dadurch exakt dieselben Felder wie zuvor, die Rangtreue-Neutralitaet ist also
  // strukturell gegeben, nicht nur behauptet.
  // ================== NAHANSICHT-REGIE FUeR TENNIS/FECHTEN (26.09., Audit-Empfehlung 3,
  // docs/design/ui-bewegungs-audit-26-09.md) ==================
  // Speed-Schach zoomt seit der Produktivierung sichtbar auf EIN Brett (zeichneSchach()
  // oben, Regie-Kommentar dort); Tennis und Fechten zeigten in 20 Playwright-Stichproben
  // (Audit-Methode s. Dokument oben) NIE eine Nahansicht — nur die dauerhafte Sechs-Duelle-
  // Miniaturuebersicht. Diese Funktion ist Tennis/Fechtens Gegenstueck zu zeichneSchach()s
  // Regie-Block, als eigene Funktion statt zweimal inline dupliziert (zwei Aufrufstellen:
  // zeichneTennis()/zeichneFechten() unten). GENAU DIESELBE 3-Sekunden-Uhr und "knappster
  // laufender Vorstand"-Heuristik wie Schach — plus EINE Ergaenzung, die Schach nicht
  // braucht: `aktivFn` laesst den Fokus SOFORT (noch VOR der naechsten 3s-Marke) auf ein
  // Brett springen, auf dem gerade eine sichtbare Aktion laeuft (Ballwechsel/Ausfallschritt)
  // — ein Schachzug hat keine so kurze, leicht zu verpassende Animation, ein Ballwechsel/
  // Fechtgang schon. REIN PRAESENTATIONAL: liest ausschliesslich u.aktuell/u.verlauf/
  // u.summe/u.side/u.brett (bereits vorhandene TEILNEHMER-Felder) und modulweite
  // tennisFokus/fechtenFokus (reine Anzeige-Zustaende, s. Deklaration oben) — schreibt
  // nichts auf TEILNEHMER, ruft nirgends rr()/stepBuehne() auf. disziplinProbe()/
  // miss-alle-disziplinen.mjs rufen diese Zeichenfunktionen nie auf (derselbe Vertrag wie
  // bei zeichneSchach(), s. Kommentar dort) — rho bleibt fuer tennis/fechten/speed-schach
  // bit-identisch (nachgemessen, s. PR-Beschreibung).
  function duellFokusWaehlen(bisher,bretter,paar,rundenN,aktivFn){
    const fertig=(u)=>u.aktuell+1>=rundenN;
    const gueltig=(b)=>{const [x,y]=paar(b); return !!x&&!!y;};
    const alleFertig=Array.from({length:bretter},(_,b)=>b).every(b=>{
      const [x,y]=paar(b); return !x||!y||(fertig(x)&&fertig(y));
    });
    if(alleFertig){
      let best=gueltig(bisher)?bisher:0,bs=-Infinity;
      for(let b=0;b<bretter;b++){const [x]=paar(b); if(!x)continue; if(x.summe>bs){bs=x.summe;best=b;}}
      return best;
    }
    // DUELLE NACHEINANDER (28.11.): die Kamera bleibt beim laufenden Duell, bis das naechste beginnt.
    const lauf=duellLaufendesBrett();
    if(lauf!=null&&lauf<bretter&&gueltig(lauf))return lauf;
    if(aktivFn){
      for(let b=0;b<bretter;b++){
        const [a,c]=paar(b); if(!a||!c)continue;
        if(aktivFn(a)||aktivFn(c))return b;
      }
    }
    const fokus=gueltig(bisher)?bisher:0;
    if(Math.floor(buehneT/3)!==Math.floor((buehneT-1/60)/3)||buehneT<1/30){
      let best=fokus,bv=Infinity;
      for(let b=0;b<bretter;b++){
        const [a]=paar(b); if(!a)continue;
        const v=(a.aktuell>=0&&a.verlauf)?Math.abs(a.verlauf[a.aktuell]):0;
        if(v<bv){bv=v;best=b;}
      }
      return best;
    }
    return fokus;
  }

  // ================== QUERSCHNITT: BROADCAST-OPTIK BUEHNEN-DUELL (27.09.), Abschnitt 3 ====
  // docs/design/broadcast-optik-buehne-duell-27-09.md (Branch
  // broadcast-buehne-duell-recherche-27-09), Q1-Q3 -- gemeinsame Bausteine fuer Speed-Schach/
  // Fechten/Tennis. ALLE DREI SIND [Anzeige]: sie lesen ausschliesslich bereits enthuelltes
  // (u.aktuell/u.verlauf[0..aktuell]/u.runden[0..aktuell]/u.treffer), schreiben nie auf
  // summe/runden/aktuell/vorteil/verlauf/treffer/gefechtSieg/lunge/buehneAkt/buehneZeiger/
  // done, rufen nie rr() -- exakt derselbe harte Vertrag wie stepSchach()/stepFechten()/
  // stepTennis() (s. dortige Kommentare). miss-alle-disziplinen.mjs bleibt dadurch per
  // Konstruktion bit-identisch (trotzdem vorher/nachher gemessen, s. PR-Beschreibung).

  // Q1 -- VERLAUFSKURVE (Eval-Graph/Momentum-Linie, [Anzeige, klein]). `u.verlauf` traegt den
  // Verlauf schon (der Bewertungsbalken in zeichneSchach()/zeichneFechten() liest daraus nur
  // den letzten Wert) -- diese Funktion zeichnet ihn zusaetzlich als Flaechenlinie um die
  // Nulllinie, Heimfarbe oberhalb, Gastfarbe unterhalb. Skalierung mit demselben Bodenwert 60
  // wie die bestehenden Bewertungsbalken (`maxV`), NICHT aus `u.vorteil` (Abschnitt 1,
  // Befund 1: `u.vorteil` ist der Endwert und damit ein Spoiler-Leck). Markiert
  // Vorzeichenwechsel mit einem kleinen Punkt -- dieselbe Bedingung wie `vorteilKipptBig`
  // (feed()-Kommentar weiter oben), hier ohne dessen Gegen-Gate: eine gezeichnete Kurve feuert
  // kein feed()-Ereignis und kann sich deshalb nicht doppelt "abfeuern".
  function zeichneVerlaufKurve(x,y,w,h,u){
    if(!u||!u.verlauf||u.aktuell<0)return;
    const n=u.aktuell+1;
    const boden=60;
    const maxV=Math.max(boden,...u.verlauf.slice(0,n).map(v=>Math.abs(v||0)));
    const mitteY=y+h/2;
    const px=(i)=>n<=1?x:x+w*i/(n-1);
    const py=(v)=>mitteY-(h/2)*Math.max(-1,Math.min(1,(v||0)/maxV));
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.strokeStyle="rgba(230,232,240,.22)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x,mitteY); ctx.lineTo(x+w,mitteY); ctx.stroke();
    const flaeche=(farbe,ueber)=>{
      ctx.save();
      ctx.beginPath(); ctx.rect(x,ueber?y:mitteY,w,h/2); ctx.clip();
      ctx.beginPath(); ctx.moveTo(px(0),mitteY);
      for(let i=0;i<n;i++)ctx.lineTo(px(i),py(u.verlauf[i]));
      ctx.lineTo(px(n-1),mitteY); ctx.closePath();
      ctx.fillStyle=farbe; ctx.globalAlpha=0.3; ctx.fill();
      ctx.restore();
    };
    flaeche(css("--home"),true);
    flaeche(css("--away"),false);
    ctx.strokeStyle=css("--home"); ctx.lineWidth=1.4; ctx.beginPath();
    for(let i=0;i<n;i++){ const px_=px(i),py_=py(u.verlauf[i]); if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_); }
    ctx.stroke();
    for(let i=1;i<n;i++){
      if(Math.sign(u.verlauf[i]||0)!==Math.sign(u.verlauf[i-1]||0)){
        ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.arc(px(i),py(u.verlauf[i]),2.2,0,Math.PI*2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // FECHTEN-VARIANTE (Dokument Abschnitt 3, Q1): eine Treffer-Treppe statt einer Vorteils-
  // linie, weil seit F1 (26.09.) der Trefferstand das Ergebnis ist, nicht der Vorteil
  // (`gefechtSieg` liest die Trefferdifferenz, s. Kommentar bei BUEHNE_ART.fechten). Reine
  // Ableitung aus den bereits enthuellten `runden[]` (art.erfolgWort) -- genau das Muster,
  // das der BUEHNE_ART.fechten-Kommentar fuer den ENDGUELTIGEN Trefferstand vorschreibt
  // ("aus den vollstaendigen runden[] gezaehlt, nicht aus u.treffer"), hier fuer jeden
  // Zwischenschritt wiederholt. Liest nie ueber a.aktuell/b.aktuell hinaus.
  function zeichneTrefferTreppe(x,y,w,h,a,b,art){
    if(!a||!b)return;
    const n=Math.max(a.aktuell,b.aktuell)+1; if(n<=0)return;
    const kumuliert=(u)=>{
      let t=0; const arr=[0];
      for(let i=0;i<n;i++){ if(i<=u.aktuell){ const r=u.runden[i]; if(r&&r.ereignis===art.erfolgWort)t++; } arr.push(t); }
      return arr;
    };
    const ka=kumuliert(a), kb=kumuliert(b);
    const maxT=Math.max(1,ka[ka.length-1],kb[kb.length-1]);
    const px=(i)=>x+w*i/n;
    const py=(t)=>y+h-(h*t/maxT);
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const treppenlinie=(arr,farbe)=>{
      ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath();
      for(let i=0;i<arr.length;i++){
        const px_=px(i), py_=py(arr[i]);
        if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_);
        if(i<arr.length-1)ctx.lineTo(px(i+1),py_);
      }
      ctx.stroke();
    };
    treppenlinie(ka,css("--home"));
    treppenlinie(kb,css("--away"));
    ctx.restore();
  }

  // Q2 -- MANNSCHAFTS-LEISTE ([Anzeige, klein]). Ersetzt die Luecke zwischen dem grossen
  // Duellstand (z.B. "2 : 1" bei Speed-Schach) und den Mini-Brettern/-Bahnen/-Plaetzen
  // darunter, die keinen Stand tragen (Tennis) oder ihn nur als Kleintext fuehren (Fechten) --
  // Olympiade-Schach-/Davis-Cup-Tie-Tafel-Konvention (Dokument Abschnitt 2.1/3). `boxen` ist
  // ein Array {fertig, text, farbVar, fokus}, das jede Zeichenfunktion selbst aus ihrem
  // eigenen paar()/fertig() baut -- diese Funktion zeichnet nur, liest nichts selbst.
  function zeichneMannschaftsLeiste(x,y,w,boxen,bh){
    const n=boxen.length; if(!n)return;
    bh=bh||20;
    const gap=4, bw=Math.min(46,(w-(n-1)*gap)/n);
    const startX=x-(bw*n+gap*(n-1))/2;
    const fontPx=Math.max(8,Math.round(bh*0.52));
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    boxen.forEach((b,i)=>{
      const bx=startX+i*(bw+gap);
      ctx.fillStyle=b.fertig?"rgba(255,255,255,.09)":"rgba(255,255,255,.04)";
      ctx.fillRect(bx,y,bw,bh);
      ctx.strokeStyle=b.fokus?"#f2d75a":"rgba(255,255,255,.2)";
      ctx.lineWidth=b.fokus?2:1;
      ctx.strokeRect(bx,y,bw,bh);
      ctx.font=(b.fertig?"800 ":"600 ")+fontPx+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=b.farbVar?css(b.farbVar):"#c7ccd6";
      ctx.fillText(b.text,bx+bw/2,y+bh/2+1);
      // T-N1 SPANNUNGSLEISTE (nur Tennis setzt `spannung`, 0..1 = Wichtigkeit der naechsten
      // Runde, s. tennisDruckStand()): Fuellstand am unteren Innenrand der Box (nicht darunter
      // -- dort ueberdeckt ihn die grosse Nahansicht des Fokus-Platzes), ab 0,5 rot statt gelb.
      // Schach/Fechten setzen das Feld nicht und zeichnen unveraendert.
      if(b.spannung!=null){
        const sy=y+bh-5, sp=Math.max(0,Math.min(1,b.spannung));
        ctx.fillStyle="rgba(255,255,255,.10)"; ctx.fillRect(bx+2,sy,bw-4,4);
        ctx.fillStyle=sp>=TENNIS_DRUCK_ENTSCHEIDUNG?"#e0603c":"#f2d75a";
        ctx.fillRect(bx+2,sy,(bw-4)*sp,4);
      }
    });
    ctx.restore();
  }

  // Q3 -- SPIELERKACHEL MIT PORTRAeT ALS "SPIELER-KAMERA" ([Anzeige, klein-mittel]). Die
  // Arena kennt Portraets schon (portraet(), s. dort) -- die dort verwendete Fassung haengt
  // ein <img> ins DOM, die animierte Buehne zeichnet aber auf Canvas. Eigener, von
  // portraet() unabhaengiger Bild-Cache: einmal laden, danach nur noch drawImage() (Dokument
  // Abschnitt 3, Q3: "kein DOM noetig"). Faellt auf das Kuerzel auf farbigem Grund zurueck,
  // solange kein Bild geladen ist -- derselbe Rueckfall-Gedanke wie bei portraet() ("ein
  // leerer grauer Kasten wuerde aussehen, als sei etwas kaputt").
  const battlePortraitCache=new Map();
  function battlePortraitBild(u){
    let e=battlePortraitCache.get(u.n);
    if(!e){
      const im=new Image();
      e={im,geladen:false,fehler:false};
      im.onload=()=>{e.geladen=true;};
      im.onerror=()=>{e.fehler=true;};
      im.src="/portraits/"+kennungVon(u.n)+".jpg";
      battlePortraitCache.set(u.n,e);
    }
    return e;
  }
  // x/y ist die Mitte der Kachel, groesse die Kantenlaenge in px.
  function zeichneSpielerKachel(u,x,y,groesse,farbVar){
    const e=battlePortraitBild(u);
    ctx.save();
    ctx.beginPath(); ctx.rect(x-groesse/2,y-groesse/2,groesse,groesse); ctx.clip();
    if(e.geladen&&!e.fehler){
      ctx.drawImage(e.im,x-groesse/2,y-groesse/2,groesse,groesse);
    } else {
      ctx.fillStyle=css(farbVar||"--home"); ctx.fillRect(x-groesse/2,y-groesse/2,groesse,groesse);
      ctx.fillStyle="rgba(8,10,14,.5)"; ctx.fillRect(x-groesse/2,y-groesse/2,groesse,groesse);
      ctx.font="700 "+Math.round(groesse*0.38)+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="#f2e9d8"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(u.n.slice(0,2).toUpperCase(),x,y+1);
    }
    ctx.restore();
    ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1.4;
    ctx.strokeRect(x-groesse/2,y-groesse/2,groesse,groesse);
  }
  // BAUCHBINDE beim Fokuswechsel (Dokument Abschnitt 3, Q3: "Beim Fokuswechsel einmal 2s
  // eine Bauchbinde: Name, Slot-Rolle, Bilanz bis hier"). Modulzustand der Regie (kein
  // TEILNEHMER-Feld, genau wie schachFokus/tennisFokus/fechtenFokus selbst) -- `board`
  // haelt fest, welches Brett/welche Bahn/welchen Platz diese Funktion zuletzt gezeigt hat;
  // wechselt er, startet der 2s-Timer neu. Zeigt den Heim-Teilnehmer des neuen Fokus.
  // "Bilanz" zaehlt REIN LESEND aus runden[0..u.aktuell] (Abschnitt 1: nie darueber hinaus).
  const battleBauchbinde={board:null,bis:0};
  function zeichneBauchbinde(board,u,art,x,y,w){
    if(!u)return;
    if(battleBauchbinde.board!==board){ battleBauchbinde.board=board; battleBauchbinde.bis=buehneT+2; }
    if(buehneT>battleBauchbinde.bis)return;
    let stark=0,ges=0;
    for(let i=0;i<=u.aktuell;i++){ const r=u.runden[i]; if(!r)continue; ges++; if(r.ereignis===art.erfolgWort)stark++; }
    const zeile1=u.n+(u.vizSlotLabel?" · "+u.vizSlotLabel:"");
    const zeile2=ges>0?(stark+" von "+ges+" stark"):"";
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    const bh=zeile2?30:20;
    ctx.fillStyle="rgba(8,10,14,.72)"; ctx.fillRect(x-w/2,y-bh/2,w,bh);
    ctx.strokeStyle="rgba(230,232,240,.3)"; ctx.lineWidth=1; ctx.strokeRect(x-w/2,y-bh/2,w,bh);
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
    ctx.fillText(zeile1,x,zeile2?y-6:y);
    if(zeile2){ ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3"; ctx.fillText(zeile2,x,y+8); }
    ctx.restore();
  }

  function zeichneTennis(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    tennisFokus=duellFokusWaehlen(tennisFokus,bretter,paar,art.rundenN,tennisSchlagAktiv);
    const maxVorteil=Math.max(1,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
    const posMap=new Map();

    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
    const [fa,fb]=paar(tennisFokus);
    // T-F4 -- BALLWECHSEL-LAENGE (Fable-Ideen Buehne-Duell 30.09., Abschnitt 2 "T-F4", Paket 1
    // "Regie & Bild", Klasse A). Die Rundenpunkte beider Seiten tragen bereits eine Zahl, die
    // sich als Schlagzahl des zuletzt enthuellten Ballwechsels lesen laesst (hohe Punkte beider
    // Seiten = langer Ballwechsel, ermued aus AUSDAUER macht spaete Runden kuerzer, s. Fable-
    // Dokument): reine Summe der beiden bereits vorhandenen `runden[idx].punkte`-Werte, kein
    // neues Feld auf TEILNEHMER, kein rr(). Das im selben Abschnitt vorgeschlagene "BREAK!"-
    // Banner brauchte einen diskreten Punktgewinner -- der existiert seit T-F1a (Paket 2,
    // `r.punktGewinner`/`r.aufschlag`, bauBuehne()s `art.duell`-Paarungsblock) und feuert jetzt
    // als eigene Ticker-/Callout-Zeile in stepBuehne() (s. dortiger "T-F1a -- BREAK-BANNER"-
    // Kommentar). Die volle T-F1-Mechanikaenderung (dieser Vergleich wird BRETTENTSCHEIDER
    // statt `vorteil`, plus 13-Runden-Zaehlung ohne Remis) bleibt weiterhin NICHT Teil dieses
    // Pakets -- eigene Messrunde + Chris' Zustimmung noetig, s. PR-Beschreibung.
    const letzterIdx=fa?fa.aktuell:-1;
    const schlagzahl=(letzterIdx>=0&&fa&&fb&&fa.runden[letzterIdx]&&fb.runden[letzterIdx])
      ?fa.runden[letzterIdx].punkte+fb.runden[letzterIdx].punkte:null;
    // T-F1a -- PUNKTE-STAND UND AUFSCHLAG IM FOKUS-BRETT (Paket 2). Rein additive HUD-Zeile:
    // `eigen`/`gegn` zaehlen nur bereits enthuellte Runden (`fa.aktuell`), exakt dieselbe
    // Zaehlweise wie die "vort"-Spalte in WERTUNG_DUELL() -- kein Spoiler. Aufschlag-Label
    // nennt die Seite, die laut `tennisAufschlagSeite()` den NAECHSTEN (oder, falls das Brett
    // fertig ist, letzten) Punkt aufschlaegt -- reine Anzeige, s. Kommentar bei der Funktion.
    let punkteText="";
    if(fa&&fb&&fa.aktuell>=0){
      let eigen=0,gegn=0;
      for(let ri2=0;ri2<=fa.aktuell;ri2++){
        const rr2=fa.runden[ri2]; if(!rr2||rr2.punktGewinner==null)continue;
        if(rr2.punktGewinner===fa.side)eigen++; else gegn++;
      }
      const naechste=Math.min(fa.aktuell+1,art.rundenN-1);
      const serverSeite=tennisAufschlagSeite(tennisFokus,naechste);
      const serverName=(serverSeite===fa.side?fa:fb).n;
      punkteText=" · Punkte "+eigen+":"+gegn+" · Aufschlag "+(serverName.length>12?serverName.slice(0,11)+"…":serverName);
    }
    // T-N1 DRUCKMESSER IM KOPF: Siegchance Heim : Gast des Fokus-Platzes aus `tennisDruck`
    // (nur am Gegen-Gate fortgeschrieben, also nie mit einer verdeckten Gegnerrunde). Vor der
    // ersten vollstaendigen Runde 50 : 50, nach der letzten nicht mehr gezeigt (dann steht der
    // Platz als Haekchen in der Mannschafts-Leiste).
    const fokusDruck=tennisDruck[tennisFokus];
    if(fa&&fb&&!(fertig(fa)&&fertig(fb))){
      const w=fokusDruck?fokusDruck.w:0.5;
      punkteText+=" · Siegchance "+tennisProzent(w,true)+" : "+tennisProzent(1-w,true);
    }
    // OPTISCHER BUG (Bug-Sichtung 14.10., eigener Screenshot-Durchlauf fuer diese PR, s.
    // PR-Beschreibung): diese Zeile stand bisher bei H*0.12 -- deutlich ueber der fuer die
    // Buehne bereits NACHGEMESSENEN und dokumentierten Sicherheitsgrenze des HTML-Score-Bugs
    // (.bbug/.bbugcallout, s. Kommentar bei stepKuer() oben: "15% Leinwandhoehe raeumt dem
    // Bug in jeder getesteten Groesse Platz", derselbe Fund, den Chris am 13.09. fuer
    // Eiskunstlauf meldete). Am 1300px-Teststand lag der zentrierte Punktestand-Callout
    // genau ueber dieser Zeile, "Ballwechsel"/"Aufschlag"/"Siegchance" waren dahinter
    // unleserlich. H*0.16 raeumt dem Bug Platz, ohne die Mannschafts-Leiste direkt darunter
    // zu verschieben.
    // QA 16.11. (Fix-Paket C): Zeile nie hoeher als 11px unter dem mittleren Anzeige-Kasten
    // (hudMitteUnten, waechst bei mehrzeiligem Kasten) und mit dunkler Kontur -- auf Sand/Tribuene
    // war das graue Dünnschrift-Etikett sonst kaum zu lesen.
    // EIN NAME FUER DASSELBE (29.11., Abgleich Arena-HUD Punkt 3): die Leinwand zaehlt wie Stand und Spielerkarten nach
    // DUELLEN (rubberIdx, das Doppel ist EIN Duell auf zwei Plaetzen), nicht nach Plaetzen ("Platz 5 von 6" gegen
    // "Duell 5 von 5"). Reine Anzeige.
    const tnSchluessel=[...new Set(TEILNEHMER.filter(x=>x.side===0).map(x=>x.rubberIdx??x.brett))].sort((a,b)=>a-b);
    const tnDuell=fa?(fa.rubberIdx??fa.brett):tennisFokus;
    const tnDoppel=!!fa&&TEILNEHMER.filter(x=>x.side===fa.side&&(x.rubberIdx??x.brett)===tnDuell).length>1;
    const tnInfo=(tnSchluessel.length?(tnDoppel?"Doppel · ":"")+"Duell "+(Math.max(0,tnSchluessel.indexOf(tnDuell))+1)+" von "+tnSchluessel.length
      :"Platz "+(tennisFokus+1)+" von "+bretter)
      +(fa?" · Ballwechsel "+Math.min(art.rundenN,fa.aktuell+1)+"/"+art.rundenN:"")
      +(schlagzahl!=null?" · "+schlagzahl+" Schläge":"")
      +punkteText;
    const tnInfoY=Math.max(H*0.16,hudMitteUnten()+11);
    ctx.save(); ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.75)"; ctx.strokeText(tnInfo,W/2,tnInfoY); ctx.restore();
    ctx.fillText(tnInfo,W/2,tnInfoY);

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Vorteil des Heim-Spielers ("+12"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen
    // in Teamfarbe (Fechten, Tennis)" -- ein echter Punktestand existiert erst mit T1+T2 aus
    // dem Konzeptreview, s. T-B5 im Dokument).
    // T-N1 SPANNUNGSLEISTE (Papier 3.1 Punkt 4): `spannung` = Wichtigkeit der NAECHSTEN Runde
    // dieses Platzes (tennisDruck[i].imp) -- sechs Leisten nebeneinander zeigen, wohin man
    // schauen soll. Vor der ersten vollstaendigen Runde der Startwert bei Stand 0, fertige
    // Plaetze 0.
    const startSpannung=tennisDruckStand(0,art.rundenN).imp;
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===tennisFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): fertig = Ausgang des Platzes nach Punkten (½ bei Gleichstand), laufend der sichtbare Punktestand
      // "6:4" statt des unsichtbaren Vorsprungs "+12". Rueckweg "alt" wie bisher.
      const einMassT=einMassNeu();
      if(brettFertig){
        if(einMassT){
          const pkt=duellBrettPunkte(art,pa);
          return {fertig:true,text:pkt===0.5?"½":"✓",farbVar:pkt>0.5?"--home":pkt<0.5?"--away":null,fokus:i===tennisFokus,spannung:0};
        }
        const wert=pa.vorteil||0;
        return {fertig:true,text:"✓",farbVar:wert>0?"--home":wert<0?"--away":null,fokus:i===tennisFokus,spannung:0};
      }
      const vLauf=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      const pLauf=einMassT?tennisRubberPunkte(pa,true):null;
      const dr=tennisDruck[i];
      return {fertig:false,text:pLauf?pLauf.eigen+":"+pLauf.gegn:(vLauf>0?"+":"")+vLauf,farbVar:null,fokus:i===tennisFokus,
        spannung:dr?dr.imp:startSpannung};
    });
    // Verschoben von H*0.145 auf H*0.185, zusammen mit der Info-Zeile direkt darueber (s.
    // deren Kommentar, Bug-Sichtung 14.10.) -- sonst stuende die Leiste jetzt UeBER der
    // Zeile, die sie erklaert.
    zeichneMannschaftsLeiste(W/2,tnInfoY+H*0.025,Math.min(W-40,bretter*50),leisteBoxen);

    // EIN SPIELER, GROSS ODER KLEIN — gemeinsame Zeichenroutine fuer die grosse Nahansicht
    // UND die Mini-Reihe der uebrigen Plaetze, nur mit anderem `scale`/`voll`. `voll`
    // schaltet die dritte Textzeile (Vorteil) ab, damit die Mini-Chips nicht kollidieren.
    const zeichneSpieler=(u,side,x,y,scale,voll)=>{
      if(!u)return;
      posMap.set(u.id,{x,y}); // Basisplatz bleibt stabil -- Ball/Label-Lookups rechnen weiter mit dieser Stelle.
      const c=side===0?css("--home"):css("--away");
      // T-B3 -- SPIELER IN BEWEGUNG (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b, Chris
      // woertlich: "spieler in bewegung, mal erreichen sie den ball mal nicht"). Bisher
      // standen beide Kontrahenten fuer die ganze Nahansicht bewegungslos auf demselben
      // festen Punkt -- nur der Schlaeger schwang. Waehrend der eigene Schlag laeuft, lehnt
      // sich die Figur seitlich (Bildschirm-X, dieselbe Achse wie die Platzbreite) in
      // Richtung ihres eigenen Ziels (`vizZielX`, reverskonstruiert in stepTennis()); wie
      // weit, entscheidet `vizReichweite` -- bei einem Ass/Winner GEGEN diese Seite nur
      // knapp die Haelfte (die Figur "kommt nicht mehr ganz heran"), sonst voll. Nur ein
      // Bild-Offset auf dem ohnehin festen Nahansicht-Platz, keine neue Positionslogik, kein
      // rr(), posMap haelt weiterhin die BASIS-Koordinate (Ball/Labels bleiben unberuehrt).
      let swayX=0;
      if(tennisSchlagAktiv(u)&&u.vizZielX!=null){
        const fortschritt=u.vizSchlagPhase==="ausholen"?Math.min(1,(u.vizSchlagT||0)/TENNIS_AUSHOL_T):1;
        const richtung=u.vizZielX>x?1:-1;
        swayX=richtung*Math.min(14,Math.abs(u.vizZielX-x)*0.10)*(u.vizReichweite??1)*fortschritt;
      }
      const sx=x+swayX;
      ctx.save(); ctx.translate(sx,y); ctx.scale(scale,scale); ctx.translate(-sx,-y);
      ctx.fillStyle=c; ctx.globalAlpha=0.20;
      ctx.beginPath(); ctx.ellipse(sx,y+19,16,6,0,0,6.3); ctx.fill(); ctx.globalAlpha=1;
      // `true` schaltet den istTennis()-Requisitenblock in zeichneSprite() frei (Schlaeger
      // an der Hand) und waehlt bei tennisSchlagAktiv(u) die "shoot"-Ueberkopf-Pose statt
      // eines unbewaffneten Faustschlags — dasselbe Muster wie Heben/Schach/vorher.
      zeichneSprite(ctx,u,sx,y,true);
      ctx.restore();
      const schrift=(txt,dy,farbe,groesse)=>{
        ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.6;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy*scale);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy*scale);
      };
      schrift(u.n.length>15?u.n.slice(0,14)+"…":u.n,44,c,voll?12:8.5);
      if(voll){
        // GEWONNENE BALLWECHSEL statt "+38 Punkt" (28.11.): der Vorsprung `verlauf` war fuer Zuschauer nicht lesbar; jetzt
        // die eigenen Punkte des Platzes, dieselbe Zaehlung wie die Duell-Kachel im Stand (tennisRubberPunkte, nur enthuellt).
        const pz=tennisRubberPunkte(u,true);
        schrift(pz.eigen+(pz.eigen===1?" Punkt":" Punkte"),58,pz.eigen>pz.gegn?css("--ok"):(pz.eigen<pz.gegn?css("--crit"):"#8a93a3"),10.5);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // "Neben ... Namen (Tennis)" -- seitlich auf Sprite-Hoehe, weit genug ausserhalb der
        // Schattenellipse (rx=16*scale<=22.4), damit sie nie den Schlaeger/Ball ueberdeckt.
        zeichneSpielerKachel(u,x-70,y,26,side===0?"--home":"--away");
      }
    };

    // GROSSE NAHANSICHT: die zwei Kontrahenten des Fokus-Platzes, deutlich groesser
    // (NAH_SKALA) und mittig, statt in der bisherigen Reihe aus bis zu sechs Spielern —
    // genau der Rang-2-Befund des Audits ("nie eine Nahansicht des aktiven Gefechts").
    // NAH_SKALA/fyOben/fyUnten so gewaehlt, dass der Text UNTER dem oberen Spieler (Name +
    // "Vorteil", bis zu +58*NAH_SKALA px tief) klar vor dem SICHTBAREN OBERRAND des unteren
    // Spielers endet (dessen Kopf reicht bei dieser Sprite-Groesse ca. 30*NAH_SKALA px ueber
    // fyUnten hinaus) — beim ersten Screenshot dieser PR (NAH_SKALA 1.55, fyOben/fyUnten
    // 0.24/0.52) ueberlappten sie sichtbar ("Draco"-Vorteilstext lag im Kopf von
    // "Greenkraut"). 1.4/0.23/0.56 laesst beiden Seiten ca. 20-30px Luft.
    const NAH_SKALA=1.4, fx=W/2, fyOben=H*0.23, fyUnten=H*0.56;
    const [gA,gB]=paar(tennisFokus);
    zeichneSpieler(gA,0,fx,fyOben,NAH_SKALA,true);
    zeichneSpieler(gB,1,fx,fyUnten,NAH_SKALA,true);

    // Q1 -- VERLAUFSKURVE unter dem unteren Spieler (Broadcast-Optik-Dokument 27-09,
    // Abschnitt 3): der Vorteilsverlauf des Heim-Spielers dieses Platzes, dieselbe Zahl, die
    // gerade als "+X Vorteil" ueber ihr steht. Unter der Namen-/Vorteilszeile (58*NAH_SKALA
    // tief) und deutlich vor der Mini-Reihe (ry=H*0.84).
    if(gA)zeichneVerlaufKurve(fx-90,fyUnten+58*NAH_SKALA+12,180,22,gA);

    // DIE UeBRIGEN PLAeTZE KLEIN AM UNTEREN RAND — dieselbe Idee wie zeichneSchach()s
    // Mini-Bretter: eine Reihe kompakter Chips statt eines zweiten grossen Duells.
    const andere=[]; for(let b=0;b<bretter;b++){ if(b!==tennisFokus)andere.push(b); }
    const MINI_SKALA=0.5, ry=H*0.84, spanne=W-160;
    andere.forEach((b,k)=>{
      const [ma,mb]=paar(b); if(!ma||!mb)return;
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      // KEINE zusaetzliche "Platz N"-Beschriftung hier -- zeichneSpieler() zeichnet die
      // (verkuerzten) Namen ohnehin schon unter jede Mini-Figur; eine zweite Zeile an
      // fast derselben Stelle kollidierte mit dem Namen des unteren Spielers (Opus-Review-
      // Fund am ersten Screenshot dieser PR).
      zeichneSpieler(ma,0,rx-16,ry-9,MINI_SKALA,false);
      zeichneSpieler(mb,1,rx+16,ry+9,MINI_SKALA,false);
    });

    // BALLWECHSEL — genau EIN Ball zur Zeit: stepBuehne() (":13159") dequeued global immer
    // nur EINEN Teilnehmer je Tick (buehneQueue ist nicht je Brett getrennt), es gibt also
    // nie zwei gleichzeitig frisch enthuellte Zuege, fuer die zwei Baelle noetig waeren.
    // Positionen kommen jetzt aus `posMap` (oben von zeichneSpieler gefuellt), NICHT mehr aus
    // einer eigenen posVon() — dieselben Koordinaten, ob der Ballwechsel auf dem Fokus-Platz
    // oder einem Mini-Platz laeuft (aktivFn oben laesst den Fokus ohnehin meist sofort dorthin
    // springen, aber ein Restrahmen bleibt fuer den Wechsel selbst).
    // T-B3 -- ZIELPUNKT ABSOLUT AUF DEM PLATZ, NICHT MEHR NUR ANTEIL DER STRECKE SPIELER-
    // ZU-SPIELER (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b): `stepTennis()` legt
    // `u.vizZielX`/`u.vizZielY` jetzt direkt in Platzkoordinaten ab (reverskonstruiert aus
    // dem echten Ausgang, s. dortiger Kommentar) -- vorher flog der Ball IMMER entlang der
    // EINEN Linie zwischen den beiden festen Spielerpunkten (Chris' Befund: "die bälle
    // sollen nicht immer in die mitte fliegen"), jetzt zu einer Ecke, ins Netz oder deutlich
    // ueber die Grundlinie hinaus. `vizFlugBogen` (TENNIS_SCHLAG_STIL) variiert zusaetzlich
    // die Bogenhoehe je Schlagart. `flugPunkt()` bleibt reine Ableitung aus u01 -- dieselbe
    // Funktion liefert hier den LIVE-Ball UND (bei kleineren u01) die Hawk-Eye-Spur, ohne
    // einen eigenen Ringpuffer/Zustand.
    const flugPunkt=(von,ziel,bogen,u01)=>({
      x:von.x+(ziel.x-von.x)*u01,
      y:von.y+(ziel.y-von.y)*u01-Math.sin(Math.min(1,u01)*Math.PI)*22*(bogen??1),
    });
    // ECHTER PUNKTGEWINNER STATT ERSTER TREFFER IN ARRAY-REIHENFOLGE: bisher nahm `.find()`
    // schlicht den ERSTEN aktiven Schlag in TEILNEHMER-Reihenfolge (immer erst alle
    // Heim-, dann alle Gast-Spieler, s. `mine.forEach`/`gegner.forEach` in bauBuehne()) --
    // ueberschnitten sich beide Seiten eines Punktes kurz (beide gleichzeitig
    // tennisSchlagAktiv), gewann IMMER die Heimseite den sichtbaren Ball, unabhaengig davon,
    // wer den Punkt wirklich gewann. Jetzt wird unter mehreren aktiven Schlaegen der
    // tatsaechliche Punktgewinner (`vizPunktGewonnen`) bevorzugt, sonst (beide verlieren
    // ihren eigenen Punkt bzw. nur einer ist aktiv) der erste wie bisher.
    const aktiveSchlaeger=TEILNEHMER.filter(u=>tennisSchlagAktiv(u)&&u.vizSchlagAktuell>=0);
    const schlaeger=aktiveSchlaeger.find(u=>u.vizPunktGewonnen)||aktiveSchlaeger[0];
    if(schlaeger){
      const von=posMap.get(schlaeger.id);
      const ziel={x:schlaeger.vizZielX,y:schlaeger.vizZielY};
      if(von&&ziel.x!=null&&ziel.y!=null){
        // Fortschritt AUS stepTennis()s Zustandsmaschine: 0 waehrend "ausholen" (Ball noch in
        // der Hand), 0->1 waehrend "treffer"/"fehlschlag" (Flugdauer `vizFlugDauer`, je nach
        // Schlagart, s. TENNIS_SCHLAG_STIL) — ersetzt die alte lineare Ableitung aus u.lunge
        // (":16122" vorher: "1-schlaeger.lunge/0.5").
        const dauer=schlaeger.vizFlugDauer||TENNIS_FLUG_T;
        const u01=schlaeger.vizSchlagPhase==="ausholen"?0:Math.min(1,Math.max(0,(schlaeger.vizSchlagT||0)/dauer));
        const bogen=schlaeger.vizFlugBogen??1;
        // HAWK-EYE-SPUR (Dokument Abschnitt 6): "die letzten ~8 Ballpositionen als
        // verblassende gelbe Punkte" -- sechs nachlaufende Punkte, aus derselben
        // `flugPunkt()`-Funktion bei kleineren u01-Werten, kein eigener Zustand.
        if(u01>0){
          for(let k=6;k>=1;k--){
            const u01k=u01-k*0.045; if(u01k<=0)continue;
            const p=flugPunkt(von,ziel,bogen,u01k);
            ctx.globalAlpha=(1-k/7)*0.5; ctx.fillStyle="#f0ff7a";
            ctx.beginPath(); ctx.arc(p.x,p.y,2.4,0,Math.PI*2); ctx.fill();
          }
          ctx.globalAlpha=1;
        }
        const ballPos=flugPunkt(von,ziel,bogen,u01);
        ctx.fillStyle="#f0ff7a"; ctx.strokeStyle="#b8d426"; ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(ballPos.x,ballPos.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
    }
    // T-B3 -- AUFSPRUNGMARKE AM ECHTEN ZIELPUNKT (Dokument Abschnitt 6: "bleibt 2,5s liegen
    // und verblasst") -- JEDER Teilnehmer mit einem noch laufenden `vizBallMarkT`
    // (stepTennis() setzt ihn beim Flugende, s. dortiger Kommentar), unabhaengig davon, ob
    // sein Ballwechsel gerade der fokussierte ist -- ein spaeterer Ballwechsel auf einem
    // ANDEREN Platz darf die Marke des vorherigen nicht verschlucken. Fuenf Ausgaenge statt
    // vorher drei: "Ass"/"Winner" bekommen jetzt ebenfalls ein kurzes Label (vorher gab es
    // fuer einen klaren Punktgewinn GAR KEIN Wort auf dem Platz, nur die neutrale gelbe
    // Marke) — "Kampf" (knapper, laufender Punkt) bleibt bewusst wortlos, sonst wuerde jeder
    // Punkt kommentiert.
    for(const u of TEILNEHMER){
      if(!(u.vizBallMarkT>0))continue;
      if(u.vizZielX==null||u.vizZielY==null)continue;
      const mp={x:u.vizZielX,y:u.vizZielY};
      const leben=Math.max(0,Math.min(1,u.vizBallMarkT/2.5));
      const modus=u.vizFlugModus;
      const farbe=modus==="netz"?"#c7ccd6":modus==="aus"?"#e0463c":modus==="ass"?"#f6c750":modus==="winner"?"#7fe0a0":"#f0ff7a";
      ctx.save(); ctx.globalAlpha=leben*0.85;
      ctx.fillStyle=farbe; ctx.beginPath(); ctx.ellipse(mp.x,mp.y+4,7,3,0,0,Math.PI*2); ctx.fill();
      if(modus==="netz"||modus==="aus"||modus==="ass"||modus==="winner"){
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
        ctx.lineWidth=2; ctx.strokeStyle="rgba(8,10,14,.85)";
        const wort=modus==="netz"?"NETZ":modus==="aus"?"AUS":modus==="ass"?"ASS":"WINNER";
        ctx.strokeText(wort,mp.x,mp.y-8); ctx.fillText(wort,mp.x,mp.y-8);
      }
      ctx.restore();
    }
    // T-B2 -- HAWK-EYE-INSET bei einem knappen "Aus" (Dokument Abschnitt 6): "nur bei
    // Fehlschlaegen, die das Vorzeichen des Vorteils kippen ... sonst wird es wieder ein
    // Protokoll" — `vizFlugKipp` kommt aus genau dieser Bedingung (stepTennis()-Kommentar).
    // Vereinfachung ggue. dem Dokument-Vorschlag ("Ausschnitt 3x vergroessert"): eine feste
    // Einblendung statt einer echten Zoom-Kamera, gleiche Aussage (IN/OUT-Farbe, "OUT"),
    // weniger neuer Zustand.
    const kippAus=TEILNEHMER.find(u=>u.vizFlugModus==="aus"&&u.vizFlugKipp&&u.vizBallMarkT>0);
    if(kippAus){
      const leben=Math.max(0,Math.min(1,kippAus.vizBallMarkT/2.5));
      // UNTER dem Team-Namens-Kaestchen oben rechts (DOM `#bbug`/Score-Bug-Bereich, s.
      // Abschnitt 1 der Doku-Tabelle "Score-Bug `#bbug`") -- ein erster Screenshot dieser
      // PR zeigte das Inset direkt darunter versteckt (Opus-Review-Fund).
      const ibw=132,ibh=40, ix=W-ibw-16, iy=58;
      ctx.save(); ctx.globalAlpha=leben;
      ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(ix,iy,ibw,ibh);
      ctx.strokeStyle="#e0463c"; ctx.lineWidth=1.4; ctx.strokeRect(ix,iy,ibw,ibh);
      ctx.textAlign="center";
      ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("HAWK-EYE",ix+ibw/2,iy+13);
      ctx.font="800 18px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
      ctx.fillText("OUT",ix+ibw/2,iy+30);
      ctx.restore();
    }
    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Spieler des neu fokussierten Platzes (Broadcast-Optik-Dokument Abschnitt 3).
    zeichneBauchbinde("tennis-"+tennisFokus,gA,art,W/2,H-16,260);
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const p=posMap.get(f._teilnehmer);
        if(p){
          ctx.fillText(f.txt,p.x,p.y-30-((1-f.life)*20));
        }
      }
      ctx.globalAlpha=1;
    }
  }

  // ================== FECHTEN: EIGENES BUEHNENBILD (Ziel 10, 16.09.) ==================
  // Exklusiv auf `art.fechten` gegated (BUEHNE_ART.fechten) — dasselbe Muster wie die vier
  // Zweige davor (Heben/Schach/Breaking/Tennis) in zeichneBuehne(): eigener Flag, eigene
  // Funktion, kein Eingriff in den generischen Zweig, den I-Spy/Showcase/Wettessen weiterhin
  // unveraendert durchlaufen.
  //
  // PISTE STATT DER GENERISCHEN ZWEI-REIHEN-FLAeCHE (Auftrag Punkt 2): eine Fechtbahn ist ein
  // schmaler, LANGER Streifen, auf dem sich zwei Gegner aufeinander zu und wieder auseinander
  // bewegen — strukturell naeher an Tennis' Ballwechsel-Achse als an der generischen
  // Zwei-Reihen-Aufstellung (dort steht ein ganzes TEAM in einer Reihe, nicht ein Gegner-Paar
  // gegenueber). Deshalb ein voelliger Layout-Bruch mit dem generischen Zweig, nach demselben
  // Vorbild wie zeichneSchach()s eigenes Tisch-plus-Brett-Bild: JEDES Brett bekommt seine
  // eigene horizontale Bahn, Heim links, Gast rechts — blickAus() liefert bei u.vx=u.vy=0
  // (der Ruhezustand jedes Buehnen-Teilnehmers, s. bauBuehne()s `setz()`) fuer Seite 0 ohnehin
  // schon "rechts" und fuer Seite 1 "links" (s. Kommentar bei blickAus()), Heim und Gast
  // stehen sich also automatisch zugewandt gegenueber, ohne dass diese Funktion je u.vx/u.vy
  // anfasst.
  //
  // ALLE BRETTER GLEICHZEITIG, KEIN SPOTLIGHT (wie Tennis, ANDERS als Speed-Schach) — ein
  // Fechtgefecht ist mit neun Gaengen kurz genug, dass eine Spotlight-Regie hier mehr Zustand
  // gekostet als Klarheit gebracht haette. Bei mehr als zwei Brettern schrumpfen die Figuren
  // (`sk`, dieselbe ctx.scale-um-den-Fusspunkt-Technik wie bei den wartenden Eiskunstlauf-
  // Paaren, s. Kommentar bei "WER NICHT LAEUFT, WIRD KLEIN..." weiter unten), damit sich die
  // Bahnen bei jeSeite:6 nicht ueberlappen.
  //
  // BEWEGUNG UND FUNKEN LESEN AUSSCHLIESSLICH stepFechten()s viz*-Felder (vizFechtPhase/
  // vizFechtT ueber fechtVersatz(), vizFechtBob, vizFunkeT) — kein neuer buehnenBewegung()-
  // Zweig hier, kein rr()-Aufruf.
  function zeichneFechten(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    // AKTIV = mitten in Ausfall/Erholung/Parade, oder der Funke eines gerade gesetzten
    // Treffers ist noch sichtbar — alles ausser der ruhenden En-garde-Stellung. Fuettert
    // duellFokusWaehlen()s aktivFn (s. Kommentar dort): ein Ausfallschritt ist kurz genug,
    // dass die reine 3s-Uhr ihn oft verpassen wuerde.
    const fechtenAktiv=(u)=>(u.vizFechtPhase&&u.vizFechtPhase!=="engarde")||((u.vizFunkeT||0)>0);
    fechtenFokus=duellFokusWaehlen(fechtenFokus,bretter,paar,art.rundenN,fechtenAktiv);
    const xL=140, xR=W-140, mitte=(xL+xR)/2, bahnLen=xR-xL;
    // En-garde-Abstand ~15% der Bahnlaenge vom Zentrum je Seite — das FIE-Regelwerk setzt die
    // En-garde-Linien 2 m von der Mitte auf einer 14 m langen Bahn (~14%), hier aufgerundet
    // fuer sichtbaren Abstand zwischen den Sprites.
    const gardeAbstand=bahnLen*0.15;
    // TAUZIEH-VERSATZ (s. buehneTauziehVersatz()-Kommentar oben): hoechstens 30 % des
    // En-garde-Abstands. Selbst im Extremfall (voller Versatz UND volle gleichzeitige
    // Ausfallschritt-Auslenkung, FECHT_AUSFALL_PX=30) bleibt jeder Fechter auf seiner
    // eigenen Bahnhaelfte — gardeAbstand*0.3+30 < gardeAbstand fuer jeden Bahnmassstab
    // dieser Funktion (gardeAbstand=144 bei der Standard-Canvasbreite: 43+30=73<144),
    // die beiden koennen sich also nie ueberschneiden.
    // F-B2 -- TAUZIEH AUF TREFFERDIFFERENZ (Broadcast-Optik-Dokument 27-09, Abschnitt 5,
    // Prioritaet 2): vorher lief der Versatz auf `vorteil`, obwohl seit F1 (26.09.) der
    // Trefferstand das Ergebnis ist (`gefechtSieg`) -- derselbe Widerspruch, den F1 im
    // Ergebnis behoben hat, stand im Bild noch offen (ein Fechter mit WENIGER Treffern
    // konnte trotzdem sichtbar vorruecken). Bodenwert 5 statt eines berechneten Max
    // (Dokument-Vorschlag woertlich: "buehneTauziehVersatz(treffer_a - treffer_b, 5, …)")
    // -- ein Treffervorsprung von 5 (mehr als die Haelfte der neun Gaenge) zeigt bereits
    // den vollen Versatz.
    const vorteilVersatzPx=gardeAbstand*0.3;
    const posMap=new Map();

    ctx.textAlign="center"; ctx.textBaseline="middle";
    if(bretter>1){
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("Bahn "+(fechtenFokus+1)+" von "+bretter,W/2,H*0.12);
    }

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Trefferstand ("4:3"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen in
    // Teamfarbe" statt 1/½/0, weil Fechten keine Unentschieden kennt -- gefechtSieg
    // entscheidet immer eindeutig, s. BUEHNE_ART.fechten-Kommentar).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fechtenFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): Treffergleichstand = "½" ohne Teamfarbe statt eines verdeckten Prioritaets-Siegers.
      if(brettFertig)return pa.gefechtRemis?{fertig:true,text:"½",farbVar:null,fokus:i===fechtenFokus}
        :{fertig:true,text:"✓",farbVar:pa.gefechtSieg?"--home":"--away",fokus:i===fechtenFokus};
      return {fertig:false,text:(pa.treffer||0)+":"+(pb.treffer||0),farbVar:null,fokus:i===fechtenFokus};
    });
    zeichneMannschaftsLeiste(W/2,H*0.145,Math.min(W-40,bretter*50),leisteBoxen);

    // EINE BAHN ZEICHNEN — `gross` waehlt zwischen der grossen Nahansicht des Fokus-
    // Gefechts (volle Bahn, Kopfzeile, Klingenfunke) und einer kompakten Mini-Bahn fuer
    // die uebrigen Gefechte (nur Figuren + Trefferstand, wie zeichneSchach()s Mini-Bretter).
    // Ersetzt den alten, immer-alle-Bahnen-gleich-grossen Zweig (Rang-2-Befund des Audits:
    // "sechs Duelle immer als Miniaturuebersicht, nie eine Nahansicht").
    const zeichneBahn=(i,cx,cw,laneY,sk,gross)=>{
      const [a,b]=paar(i); if(!a||!b)return;
      const halbH=15*sk;
      const baseX0=cx-cw, baseX1=cx+cw;
      if(gross){
        // BAHN: schmaler heller Streifen mit Mittellinie, zwei gelben En-garde-Linien und den
        // beiden roten Grenzlinien am Bahnende — das FIE-Bild einer Fechtbahn, keine erfundene
        // Form. Nur am Fokus-Gefecht — die Mini-Bahnen zeigen nur die Figuren selbst.
        ctx.fillStyle="rgba(60,66,82,.9)"; ctx.fillRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.35)"; ctx.lineWidth=1.5;
        ctx.strokeRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.55)";
        ctx.beginPath(); ctx.moveTo(mitte,laneY-halbH); ctx.lineTo(mitte,laneY+halbH); ctx.stroke();
        ctx.strokeStyle="rgba(226,195,77,.6)"; ctx.setLineDash([3,3]);
        [baseX0,baseX1].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.setLineDash([]);
        ctx.strokeStyle="rgba(196,60,50,.75)"; ctx.lineWidth=2.5;
        [xL,xR].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.lineWidth=1;
        // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1):
        // liest ausschliesslich a.vizLampeT/b.vizLampeT (stepFechten() setzt sie beim frisch
        // enthuellten Erfolg, 2,5 s Nachleuchten), zeichnet nur. ECHTE FARBEN (Q4/offene
        // Frage 1, Voreinstellung Chris): rot links (Heim steht immer links), gruen rechts --
        // unabhaengig von --home/--away, weil die Lampe an einem festen Bahnende haengt, nie
        // an einer Figur. Gleiche Zeile wie die Kopfzeile (laneY-halbH-14), aber an den
        // aeussersten Bahnenden -- die Kopfzeile ist zentriert und reicht nicht annaehernd so
        // weit nach aussen.
        const lampY=laneY-halbH-14;
        const lampeAn=(t)=>(t||0)>0;
        ctx.beginPath(); ctx.arc(xL+14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(a.vizLampeT)?"#e0463c":"rgba(224,70,60,.16)"; ctx.fill();
        ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.arc(xR-14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(b.vizLampeT)?"#3fb56a":"rgba(63,181,106,.16)"; ctx.fill();
        ctx.stroke();
        if(lampeAn(a.vizLampeT)&&lampeAn(b.vizLampeT)){
          ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.textAlign="center";
          ctx.strokeText("DOPPELTREFFER",cx,laneY-halbH-30); ctx.fillText("DOPPELTREFFER",cx,laneY-halbH-30);
        }
      }
      // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben) -- seit F-B2
      // auf die Trefferdifferenz umgestellt (s. Kommentar bei `vorteilVersatzPx` oben), NICHT
      // mehr auf `vorteil`. Positive Trefferdifferenz fuer a (Heim) schiebt BEIDE x-Koordinaten
      // in dieselbe Richtung — a nach rechts, in Richtung b (vorruecken), UND b ebenfalls
      // nach rechts, von a weg (zurueckweichen), weil b schon rechts von a steht.
      const tDiff=(a.treffer||0)-(b.treffer||0);
      const zug=buehneTauziehVersatz(tDiff,5,vorteilVersatzPx);
      // FECHTER-POSITIONEN: Grundstand +/- fechtVersatz() (Ausfall/Parade) +/- Tauzieh-Versatz,
      // plus der Grundstellungs-Wipper aus stepFechten() fuer den y-Versatz. Mini-Bahnen
      // (gross===false) lassen Ausfall/Tauzieh-Versatz weg (dxA/dxB/zug*0) — bei sk=0.42 wuerde
      // der volle Ausschlag Nachbar-Chips beruehren, und die Bewegung ist ohnehin kaum zu
      // erkennen, solange das Gefecht nicht im Fokus steht.
      const dxA=gross?fechtVersatz(a):0, dxB=gross?fechtVersatz(b):0, zugEff=gross?zug:0;
      const ax=baseX0+dxA+zugEff, ay=laneY+(gross?(a.vizFechtBob||0):0);
      const bx=baseX1-dxB+zugEff, by=laneY+(gross?(b.vizFechtBob||0):0);
      posMap.set(a.id,{x:ax,y:ay}); posMap.set(b.id,{x:bx,y:by});
      [[a,ax,ay,"--home"],[b,bx,by,"--away"]].forEach(([u,px,py,farbVar])=>{
        const c=css(farbVar);
        // KOPF-KACHEL-KOLLISION BEI VOLLBILD-KREATUREN (Review-Fund, 30.09., zu Punkt 23):
        // die Spielerkachel (zeichneSpielerKachel() unten, fest bei py-70, Radius 11 ->
        // Kachel-Unterkante bei py-59) hat KEINEN Spielraum nach oben — ihre Oberkante
        // (py-81) liegt in der UNVERAENDERTEN Basis-Geometrie nur 0-2px unter der
        // Mannschafts-Leiste darueber (H*0.145, Hoehe 20 -> Unterkante ~88px bei H=470;
        // Kachel-Oberkante bei laneY=H*0.36 ~88.2px). Die Kachel kann also nicht weiter
        // ausweichen; die erste PR-Fassung hatte diesen Abstand mit der Kachel-MITTE statt
        // der Kachel-OBERKANTE gerechnet und kam faelschlich auf ~11px "Luft".
        //
        // Die einzige verbleibende Stellschraube ist deshalb die Figur selbst. Fuer
        // `b.vollbild`-Kreaturen (Lava Golem/Krolach/Krag'Zul/Vorrak/Tidesprinter, alle
        // golem_walk.png o.ae.) reicht das Blatt nativ bis Zelle 0 (Kopf-/Hornspitze, s.
        // Kommentar am `ctx.drawImage(...,y-46*Z,...)`-Aufruf im b.vollbild-Zweig weiter
        // oben) -- die Kopf-Oberkante landet also im schlechtesten Fall (z.B. waehrend
        // eines Ausfallschritts) bei `py-46*Z*sk`, deterministisch nachgestellt per
        // `window.__arena.sondenLauf()` und Screenshot: bei sk=1.45 beruehrt Lava Golems
        // Horn sichtbar die Kachel, bei sk=1.3 (dem bisherigen, bereits als sicher
        // erprobten Wert) bestand noch ein klarer Spalt. Reiher-Mech (Seraph-11, `b.
        // reiherMech`) bleibt aussen vor: sein Scheitel sitzt nur bei Zelle 27, also 19
        // statt 46 Zellen ueber dem Anker (s. Kommentar bei `zeichneReiherMech` oben) --
        // dieselbe Groessenordnung wie ein Standardkoerper, kein Kollisionsrisiko.
        //
        // `skEff` deckelt deshalb NUR `b.vollbild`-Kreaturen auf den bisherigen Wert --
        // fuer jede ANDERE Kreatur (heutiger UND kuenftiger Kader) bleibt es exakt `sk`,
        // keine Regression fuer normal grosse Fechter. Betrifft Skalierung UND den
        // Namenszug darunter (`py+42*skEff` statt `py+42*sk`), damit Name und Figur
        // zusammen skalieren; die Kachel-Position selbst (`py-70`) bleibt unangetastet.
        const skEff=(BAU[u.n]||BAU_STD).vollbild?Math.min(sk,1.3):sk;
        ctx.save(); ctx.translate(px,py); ctx.scale(skEff,skEff); ctx.translate(-px,-py);
        ctx.fillStyle=c; ctx.globalAlpha=0.2;
        ctx.beginPath(); ctx.ellipse(px,py+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;
        // `true` schaltet den istFechten()-Requisitenblock in zeichneSprite() frei (Degen an
        // der Hand statt des alten Schwert-Overlays, s. FECHTEN_HAND-Kommentar oben).
        zeichneSprite(ctx,u,px,py,true);
        ctx.restore();
        // NAMEN NUR AM FOKUS-GEFECHT — bei den engen Mini-Bahnen (miniCw=22) wuerden zwei
        // Namenszuege nebeneinander kollidieren; die kombinierte "Bahn X · Treffer"-Zeile
        // unten deckt die Mini-Gefechte ab (s. else-Zweig weiter unten).
        if(!gross)return;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.2; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
        const name=u.n.length>13?u.n.slice(0,12)+"…":u.n;
        ctx.strokeText(name,px,py+42*skEff); ctx.fillStyle=c; ctx.fillText(name,px,py+42*skEff);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // ueber dem Fechter, weit genug ueber dem skalierten Kopf (sk=1.3, s. Kommentar
        // oben zu `skEff`), unterhalb der Mannschafts-Leiste.
        zeichneSpielerKachel(u,px,py-70,22,farbVar);
      });
      if(gross){
        // F-B2 -- FIE-ANZEIGETAFEL statt "Treffer/Vorteil/Gang" (Broadcast-Optik-Dokument
        // 27-09, Abschnitt 5, Prioritaet 2): "die Tafel, die ueber jeder echten Bahn
        // haengt". Trefferzahlen gross in Lampenfarbe -- echte Farben (Q4/offene Frage 1,
        // Voreinstellung Chris), dieselben Hex-Werte wie die Trefferlampen oben, weil beide
        // an derselben festen Bahnseite haengen, nie an einer Figur. "Vorteil" verschwindet
        // aus dem Bild (Dokument: "er bleibt Messwert (rho) ... im Bild konkurriert er
        // nicht mehr mit dem Trefferstand") -- `v`/`u.vorteil` bleiben unangetastet, nur
        // diese Anzeige aendert sich.
        const gangJetzt=Math.max(a.aktuell,b.aktuell)+1;
        // PERIODE + GEFECHTSUHR: dieselbe Dreiteilung wie der Ticker-Beat in stepBuehne()
        // ("PERIODE BEENDET", proPeriode=rundenN/3=3 bei Fechten). Die Uhr zaehlt NICHT aus
        // echter Zeit, sondern aus dem Enthuellungsfortschritt DIESES Brettes herunter --
        // dieselbe "erzaehlende, keine entscheidende Uhr" wie die Schachuhr, hier bewusst
        // OHNE Zehntel/Zwischenwerte (Dokument-Text), damit niemand sie fuer eine Wertung
        // haelt: ein neuer Wert nur, wenn ein neuer Gang enthuellt wird, kein rr(), kein
        // dt-getriebener Zustand.
        const proPeriode=Math.max(1,Math.round(art.rundenN/3));
        const periode=Math.min(3,Math.ceil(gangJetzt/proPeriode));
        const gangInPeriode=gangJetzt-(periode-1)*proPeriode;
        const uhrRest=Math.max(0,180-Math.round((gangInPeriode/proPeriode)*180));
        const uhrTxt=Math.floor(uhrRest/60)+":"+String(uhrRest%60).padStart(2,"0");
        // PRIORITAETS-LAMPE "P": NUR wenn `gefechtGleichstand` UND beide Fechter ihren
        // letzten Gang enthuellt haben (Abschnitt 1, Befund 2 des Dokuments: `prioritaet`
        // steht schon beim Bau fest, ist vor dem letzten Gang also ein Spoiler-Leck).
        const beideFertig=fertig(a)&&fertig(b);
        const prioA=beideFertig&&a.gefechtGleichstand&&a.prioritaet;
        const prioB=beideFertig&&b.gefechtGleichstand&&b.prioritaet;
        const tafelY=laneY-halbH-14;
        const segA=(prioA?"[P] ":"")+(a.treffer||0);
        const segMid="  ·  "+periode+". PERIODE  "+uhrTxt+"  ·  Gang "+gangJetzt+"/"+art.rundenN+"  ·  ";
        const segB=(b.treffer||0)+(prioB?" [P]":"");
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wA=ctx.measureText(segA).width, wB=ctx.measureText(segB).width;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wMid=ctx.measureText(segMid).width;
        let tsx=cx-(wA+wMid+wB)/2;
        ctx.textAlign="left"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
        ctx.strokeText(segA,tsx,tafelY); ctx.fillText(segA,tsx,tafelY); tsx+=wA;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
        ctx.strokeText(segMid,tsx,tafelY); ctx.fillText(segMid,tsx,tafelY); tsx+=wMid;
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#3fb56a";
        ctx.strokeText(segB,tsx,tafelY); ctx.fillText(segB,tsx,tafelY);
        ctx.textAlign="center";
        // KLINGENKONTAKT-FUNKE (Auftrag Punkt 1, Treffer-Fall): stepFechten() setzt vizFunkeT
        // auf BEIDEN Beteiligten gleichzeitig — genau EINE Zeichnung am Beruehrungspunkt reicht.
        const funke=Math.max(a.vizFunkeT||0,b.vizFunkeT||0);
        if(funke>0){
          const leben=funke/FECHT_FUNKE_T;
          const fx=(ax+bx)/2, fy=(ay+by)/2;
          // PixelLab-Funke (17.11., fx_klingen, 2-fach, 7 Bilder ueber FECHT_FUNKE_T); Rueckfall: Canvas-Funke.
          if(!zeichneFxBild("fx_klingen",fx,fy,1-leben,null,2)){
          ctx.save(); ctx.globalAlpha=leben; ctx.globalCompositeOperation="lighter";
          const grad=ctx.createRadialGradient(fx,fy,0,fx,fy,16);
          grad.addColorStop(0,"#fff6d0"); grad.addColorStop(0.5,"#f2c94c"); grad.addColorStop(1,"rgba(242,201,76,0)");
          ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(fx,fy,16,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle="#fff6d0"; ctx.lineWidth=1.4;
          for(let s=0;s<5;s++){
            const ang=(s/5)*Math.PI*2+funke*9;
            ctx.beginPath(); ctx.moveTo(fx,fy); ctx.lineTo(fx+Math.cos(ang)*10*leben,fy+Math.sin(ang)*10*leben); ctx.stroke();
          }
          ctx.restore();
          }
        }
        // Q1 -- TREFFER-TREPPE unter der Bahn (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // die Fechten-Variante der Verlaufskurve, weil seit F1 der Trefferstand das Ergebnis
        // ist, nicht der Vorteil.
        zeichneTrefferTreppe(xL,laneY+halbH+8,bahnLen,20,a,b,art);
      } else {
        // LESBARKEIT DER NEBENBAHNEN (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt
        // 3.5: "Nebenbahnen winzig, Trefferstand kaum lesbar") -- 1.5px groessere Schrift,
        // hellerer Ton (naeher an --ink als am gedaempften --faint-Grau), reine Anzeige.
        ctx.font="600 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7cedb";
        const bahnTxt="Bahn "+(i+1)+" · "+(a.treffer||0)+":"+(b.treffer||0);
        ctx.fillText(bahnTxt,cx,laneY-halbH-8);
        // F-B1 MINI-LAMPE (Dokument Abschnitt 5): "wo passiert gerade was" der uebrigen
        // Bahnen auf einen Blick, ohne die kompakte Zeile zu sprengen.
        if((a.vizLampeT||0)>0||(b.vizLampeT||0)>0){
          const tw=ctx.measureText(bahnTxt).width;
          ctx.beginPath(); ctx.arc(cx+tw/2+7,laneY-halbH-10,2,0,Math.PI*2);
          ctx.fillStyle=(a.vizLampeT||0)>0?"#e0463c":"#3fb56a"; ctx.fill();
        }
      }
    };

    // GROSSE NAHANSICHT: das Fokus-Gefecht, deutlich groesser als zuvor (Broadcast-Audit
    // Runde 2, 30.09., Punkt 23, Abschnitt 3.5: "obere Canvas-Haelfte leer") -- sk 1.45
    // statt 1.3 (Rang-2-Befund des ersten Audits war bereits "sk 1.3 statt hoechstens
    // 1.0/0.55", jetzt noch etwas deutlicher). `laneY` bleibt bei H*0.36: die Mannschafts-
    // Leiste (H*0.145, Hoehe 20, Unterkante ~88px bei H=470) und die Kachel-OBERKANTE am
    // Fokusgefecht (laneY=H*0.36, ~88.2px) liegen im bestehenden Layout nur 0-2px auseinander
    // -- die Kachel kann nicht weiter ausweichen, ein Hochziehen von `laneY` wuerde sie in
    // die Leiste schieben. Die Stellschraube ist deshalb die Figur selbst: `b.vollbild`-
    // Kreaturen werden ueber `skEff` auf sk=1.3 gedeckelt, s. Kollisionsrechnung dort.
    // Reine Zeichenmasse, `gross`-Zweig liest nur a/b.treffer/aktuell/vizLampeT/vizFunkeT --
    // kein neuer Zustand.
    zeichneBahn(fechtenFokus,mitte,gardeAbstand,H*0.36,1.45,true);

    // DIE UeBRIGEN GEFECHTE KLEIN AM UNTEREN RAND — kompakte Mini-Bahnen statt eines zweiten
    // gleich grossen Streifens, dieselbe Idee wie zeichneSchach()s Mini-Bretter/zeichneTennis()s
    // Mini-Chips oben. JEDE Mini-Bahn bekommt ihr EIGENES Zentrum (rx) und einen schmalen
    // eigenen Fechter-Abstand (miniCw, fest statt gardeAbstand*Bahnlaenge) -- sonst wuerden
    // alle Mini-Gefechte exakt uebereinander auf der grossen Bahnmitte landen.
    const andere=[]; for(let i=0;i<bretter;i++){ if(i!==fechtenFokus)andere.push(i); }
    const miniY=H*0.87, miniCw=22, spanne=W-160;
    andere.forEach((i,k)=>{
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      zeichneBahn(i, rx, miniCw, miniY, 0.42, false);
    });

    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Fechter des neu fokussierten Gefechts (Broadcast-Optik-Dokument Abschnitt 3).
    const [fechtenFokusHeim]=paar(fechtenFokus);
    zeichneBauchbinde("fechten-"+fechtenFokus,fechtenFokusHeim,art,W/2,H-16,260);

    // SCHWEBETEXTE ("+X"/"kommt zu spaet"/"setzt den Treffer", aus stepBuehne()s schwebe())
    // — ueber der gemeinsamen posMap (Fokus-Gefecht UND Mini-Gefechte), weil die Bahn-
    // Positionen (anders als bei Tennis) je Brett UND je Ausfall-/Parade-Phase schwanken.
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const p=posMap.get(f._teilnehmer); if(!p)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      ctx.fillText(f.txt,p.x,p.y-34-((1-f.life)*20));
      ctx.globalAlpha=1;
    }
  }

  // ================== I-SPY: TEILNEHMER-BILD (PR 3, Konzept 5.2/5.3) ==================
  // Exklusiv auf `art.schatzsuche` gegated (BUEHNE_ART["i-spy"]) — dasselbe Muster wie die
  // sechs Zweige davor in zeichneBuehne(). Position kommt ausschliesslich aus
  // stepSchatzsuche()s u.vizX/u.vizY (Fallback ispyHeimatXY(), solange stepSchatzsuche()
  // noch nie gelaufen ist — derselbe "solange vizX==null"-Vertrag wie bei stepKuer/
  // stepShowcase). `true` schaltet den istIspy()-Requisitenblock in zeichneSprite() frei
  // (Lupe an der Hand, nur waehrend u.vizPhase==="suchen").
  // ANTEIL DES EIGENEN BILDZYKLUS (0..1), aus u.vizIspyT und ispyVizZyklus() -- dieselbe Uhr,
  // gegen die stepSchatzsuche() die Phasen schaltet. Reine Ablesung.
  function ispyZyklusAnteil(u,art){
    const T=ispyVizZyklus(art);
    return T>0?Math.max(0,Math.min(1,(u.vizIspyT||0)/T)):1;
  }
  // FORTSCHRITT DES VERWEILENS (Chris 16.11.: "Verweilen mit Fortschrittsbalken"): 0..1 ueber die
  // "suchen"-Phase. Der Ausgang steht bei der Enthuellung schon fest (u.vizIspyErfolg) -- ein
  // Fehlversuch stockt sichtbar kurz vor dem Ziel (Konzept fable-kontakt-interaktionen-16-11.md
  // 4.2 Baustein 3: "knapp gescheitert: Balken stockt bei 90 %"), ein Erfolg laeuft durch.
  // Der Starke ist frueher fertig (u.vizIspySuchEnde, Konzept 5.2). Kein rr(), nur Ablesung.
  function ispyVerweilFortschritt(u,art){
    const a=ispyZyklusAnteil(u,art);
    const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
    const p=Math.max(0,Math.min(1,(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,ende-ISPY_VIZ_GEHEN_ANTEIL)));
    // KNACK-MOTOR V2 (17.11.): der Balken zeigt den ECHTEN Fortschritt an der Truhe, von r.fv
    // nach r.fn (beim Knacken 1) -- ein Tresor braucht sichtbar mehr Zuege als eine Notiz, und
    // ein Starker fuellt ihn je Zug weiter.
    if(u.vizIspyFv!=null&&u.vizIspyFn!=null)return u.vizIspyFv+(u.vizIspyFn-u.vizIspyFv)*p;
    return u.vizIspyErfolg?p:Math.min(p,0.86);
  }
  function zeichneSchatzsuche(art){
    if(!TEILNEHMER.length)return;
    ispyHalleAnwenden();
    const posMap=new Map();
    // SICHTBARE WEGE (Chris 16.11.: "man soll sehen, wohin jeder Spieler laeuft"). Eigener
    // Durchgang VOR allen Figuren, damit keine Linie ueber einem Kopf liegt. Waehrend "gehen":
    // gestrichelter Weg vom Laeufer zu seinem Fach (Teamfarbe; gelb, wenn er auf einen
    // gegnerischen Fund reagiert, Konzept 5.2), dahinter die schon gelaufene Spur blass, am Ziel
    // ein pulsierender Ring auf dem Boden. Waehrend "suchen"/"ergebnis" bleibt die Spur noch
    // stehen und blendet aus -- so liest man auch nach der Ankunft, woher jemand kam. Liest nur
    // vizIspyVon*/vizIspyZiel*/vizX/vizY (stepSchatzsuche()), schreibt nichts.
    for(const u of TEILNEHMER){
      if(u.vizIspyVonX==null||u.vizIspyZielX==null||u.vizPhase==null||u.vizPhase==="idle")continue;
      const c=u.side===0?css("--home"):css("--away");
      const fuss=17;
      const x=u.vizX!=null?u.vizX:u.vizIspyVonX, y=u.vizY!=null?u.vizY:u.vizIspyVonY;
      const a=ispyZyklusAnteil(u,art);
      ctx.save(); ctx.lineCap="round";
      if(u.vizPhase==="gehen"){
        ctx.globalAlpha=0.35; ctx.strokeStyle=c; ctx.lineWidth=2.4;
        ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(x,y+fuss); ctx.stroke();
        // dunkle Unterlage, damit der Weg auf hellem Boden (Rasen, Hof) lesbar bleibt
        ctx.globalAlpha=0.55; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=4;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.globalAlpha=0.95; ctx.strokeStyle=u.vizIspyReaktion?"#f2d75a":c; ctx.lineWidth=2.2;
        ctx.setLineDash([6,4]); ctx.lineDashOffset=-buehneT*30;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.setLineDash([]);
        const puls=0.5+0.5*Math.sin(buehneT*9+u.id);
        ctx.globalAlpha=0.55+0.35*puls; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.ellipse(u.vizIspyZielX,u.vizIspyZielY+fuss,9+2*puls,3.5+0.8*puls,0,0,Math.PI*2); ctx.stroke();
      } else {
        const rest=Math.max(0,1-(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,1-ISPY_VIZ_GEHEN_ANTEIL)*1.6);
        if(rest>0){
          ctx.globalAlpha=0.28*rest; ctx.strokeStyle=c; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        }
      }
      ctx.restore();
    }
    [0,1].forEach(side=>{
      const g=TEILNEHMER.filter(u=>u.side===side);
      const c=side===0?css("--home"):css("--away");
      g.forEach(u=>{
        const heim=ispyHeimatXY(u);
        const x=u.vizX!=null?u.vizX:heim.x, y=(u.vizY!=null?u.vizY:heim.y)+(u.vizIspyBob||0);
        posMap.set(u.id,{x,y});

        // REAGIEREN (Konzept 5.2): gestrichelte Linie vom Laeufer zum Fundort +
        // Ausrufezeichen ueber dem Kopf, waehrend der "gehen"-Phase des Ticks, in dem
        // r.reaktion gesetzt war (Vorbild: die Ansage-Linien der Arena, ":12683" ff., hier
        // gestrichelt zum ZIEL statt eines Fokus-Rings um den Laeufer selbst).
        // Die gestrichelte Linie selbst zeichnet seit 16.11. der Wege-Durchgang oben (gelb).
        if(u.vizPhase==="gehen"&&u.vizIspyReaktion){
          ctx.save();
          setzeFont(ctx,"800 13px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
          ctx.textAlign="center"; ctx.textBaseline="alphabetic";
          ctx.fillText("!",x,y-46);
          ctx.restore();
        }

        // GROSSES LUPENSYMBOL UEBER DEM KOPF (Konzept 5.3: "Ring, Griff, Blinken im Takt
        // von buehneAkt") — zusaetzlich zur kleinen Requisite an der Hand
        // (DISZIPLIN_PROP["i-spy"], s. istIspy()-Aufrufstelle in zeichneSprite), nur
        // waehrend "suchen".
        if(u.vizPhase==="suchen"){
          ctx.save();
          ctx.globalAlpha=0.55+0.45*Math.abs(Math.sin(buehneAkt*20));
          ctx.translate(x,y-52);
          ctx.strokeStyle="#6b4a2e"; ctx.lineWidth=1.8; ctx.lineCap="round";
          ctx.beginPath(); ctx.moveTo(-3,3); ctx.lineTo(3,9); ctx.stroke();
          ctx.fillStyle="rgba(200,225,255,.30)"; ctx.strokeStyle="#e8e2d0"; ctx.lineWidth=1.4;
          ctx.beginPath(); ctx.arc(-3,-2,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // SPRECHBLASEN-IKONEN (28a, Q8, Task #129 Punkt 28, Chris 13.10.): "verschiedene
        // Icons ... um zu sehen was der Spieler gerade denkt und tun will" — die grosse
        // Lupe oben beantwortet nur "er sucht etwas", nicht WELCHEN Sub-Skill. Drei
        // Zustaende, alle reine viz*-Ablesung, kein rr():
        //  - "suchen": Skill-Kuerzel (dieselbe Badge-Sprache wie ispyFundortBadge() am
        //    Fundort selbst, Kuerzel aus u.vizIspySkill via ISPY_SKILL_KUERZEL) OBERHALB der
        //    Lupe (y-70, die Lupe selbst reicht nur bis etwa y-60 -- geprueft per Screenshot-
        //    Zoom, s. PR-Beschreibung, erster Entwurf bei x+15,y-58 ueberlappte den Lupenring)
        //    -- der Zuschauer sieht, AN WELCHEM Fundort-Typ dieser Spieler gerade arbeitet,
        //    ohne das Ergebnis zu verraten (ISPY_SKILL_KUERZEL/u.vizIspySkill sind beide
        //    bereits VOR dem Wurf feststehende Referenzdaten).
        //  - "gehen" OHNE Reaktion (die MIT Reaktion behaelt ihr eigenes "!"-Bild, s. oben):
        //    ein Pfeil -- "will dorthin" (Q8-Tabelle, Konzept Abschnitt 3.8).
        //  - "idle" (kein Ziel diesen Tick, Teilnehmer bleibt stehen): "…" -- derselbe
        //    "wartet"-Fall, den die Q8-Tabelle fuer I-Spy vorsieht (dort fuer einen besetzten
        //    Fundort gedacht, hier schon heute erreichbar, wenn kein Fundort frei/sichtbar
        //    war — 28b/die Besetzungsregel selbst bleibt Papier, s. Konzeptdokument).
        if(u.vizPhase==="suchen"&&u.vizIspySkill){
          const kuerzel=ISPY_SKILL_KUERZEL[u.vizIspySkill]||u.vizIspySkill;
          ispySprechblase(x,y-70,kuerzel,"#9fd8c2");
        } else if(u.vizPhase==="gehen"&&!u.vizIspyReaktion){
          ispySprechblase(x,y-46,"→","#dfe6ef");
        } else if(u.vizPhase==="idle"){
          ispySprechblase(x,y-46,"…","#8a93a3");
        }

        ctx.globalAlpha=0.20; ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(x,y+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;

        // JUBEL/KOPFSCHUeTTELN (Konzept 5.2 "ergebnis"): kleiner Sprung nach oben bei
        // Erfolg (u.vizJubelT), kleines seitliches Wackeln bei Fehlschlag
        // (u.vizIspyKopfschuettelT) — reine Bildschirm-Verschiebung des Zeichenpunkts,
        // die Sprite-Zeichnung selbst bleibt unangetastet.
        let dx=0, dy2=0;
        if(u.vizJubelT>0){
          dy2=-Math.sin(Math.min(1,1-u.vizJubelT/ISPY_VIZ_JUBEL_T)*Math.PI)*10;
        } else if(u.vizIspyKopfschuettelT>0){
          dx=Math.sin(u.vizIspyKopfschuettelT*40)*3;
        }
        zeichneSprite(ctx,u,x+dx,y+dy2,true);

        // ERGEBNIS AN DER TRUHE (Konzept 5.1: "leere Truhe mit offenem Deckel" / "eine
        // angebrochene Truhe ... mit sichtbarem Riss und '+15%'-Anzeige"): ephemere
        // Ueberlagerung genau an DIESES Teilnehmers eigenem Fundort, nur waehrend seiner
        // "ergebnis"-Phase — liest ausschliesslich die eigenen, bereits enthuellten
        // viz*-Felder (vizIspyErfolg/vizIspyStufe). Keine Rekonstruktion eines globalen
        // Truhenstands: jede Seite spielt ohnehin ihre eigene, unabhaengige Truhenkopie
        // (s. Kopfkommentar bei baueSchatzsuche(), "ARCHITEKTUR-ENTSCHEIDUNG").
        if(u.vizPhase==="ergebnis"){
          ctx.save(); ctx.translate(x,y-30);
          if(u.vizIspyErfolg){
            ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.6;
            ctx.beginPath(); ctx.moveTo(-9,4); ctx.quadraticCurveTo(0,-10,9,4); ctx.stroke();
          } else if(u.vizIspyStufe===3){
            ctx.strokeStyle="rgba(255,90,60,.85)"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.moveTo(-4,-6); ctx.lineTo(1,2); ctx.lineTo(-3,4); ctx.lineTo(4,10); ctx.stroke();
            setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
            ctx.textAlign="center"; ctx.textBaseline="alphabetic"; ctx.fillText("+15%",0,18);
          }
          ctx.restore();
        }

        // VERWEILBALKEN (Chris 16.11.): unter den Fuessen, ueber dem Namen. "suchen": fuellt sich
        // in Teamfarbe (ein Fehlversuch stockt bei 86 % und flackert), "ergebnis": kurz voll
        // gold bzw. rot stehen geblieben, dann ausblenden. Nur Ablesung (ispyVerweilFortschritt()).
        if(u.vizPhase==="suchen"||u.vizPhase==="ergebnis"){
          const a=ispyZyklusAnteil(u,art), ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          const sicht=u.vizPhase==="suchen"?1:Math.max(0,1-Math.max(0,(a-ende)/Math.max(0.01,1-ende)-0.35)*1.6);
          if(sicht>0){
            const p=ispyVerweilFortschritt(u,art);
            const bw=28, bh=4, bx=x-bw/2, by=y+27;
            ctx.save(); ctx.globalAlpha=sicht;
            ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(bx-1,by-1,bw+2,bh+2);
            let farbe=c;
            if(u.vizPhase==="ergebnis")farbe=u.vizIspyErfolg?"#f2d75a":"#e0573f";
            else if(!u.vizIspyErfolg&&p>=0.86)farbe=(Math.floor(buehneT*14)%2)?c:"#e0573f";
            ctx.fillStyle=farbe; ctx.fillRect(bx,by,bw*p,bh);
            ctx.restore();
          }
        }

        ctx.textAlign="center"; ctx.textBaseline="middle";
        const schrift=(txt,dyN,farbe,groesse)=>{
          setzeFont(ctx,"400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif");
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
          ctx.strokeText(txt,x+dx,y+dy2+dyN); ctx.fillStyle=farbe; ctx.fillText(txt,x+dx,y+dy2+dyN);
        };
        // Opus-Review #1533: das Namensschild zeigt wie der Bug-Spielstand und der Ticker den Stand NACH der
        // Enthuellung (stepBuehne() bucht r.punkte dort auf u.summe). Ein Abziehen bis zum Ergebnis haette Schild
        // und Teamstand dauerhaft auseinanderlaufen lassen (und nach schnellDurch() falsche Punkte eingefroren);
        // nur das "+N" ueber dem Kopf kommt erst im Ergebnis.
        schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,44,c,9.5);
        schrift(String(u.summe)+" Pkt",56,"#dfe6ef",9);
        setzeFont(ctx,"400 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#8a93a3";
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText((u.aktuell+1)+"/"+art.rundenN,x+dx,y+dy2+66);
      });
    });

    // ERGEBNIS-SCHWEBER ERST AM ENDE DES VERWEILENS (16.11.): der generische Schwebetext aus
    // stepBuehne() (floats, "+N") entsteht schon bei der Enthuellung, also bevor der Laeufer
    // ueberhaupt am Fach steht -- mit sichtbarem Weg und Verweilbalken waere er ein Spoiler.
    // I-Spy zeichnet die floats deshalb nicht mehr, sondern denselben Text "+r.punkte" beim
    // Eintritt in "ergebnis", steigend und ausblendend ueber diese Phase. Ablesung von
    // u.runden[u.aktuell] (schon enthuellt), kein neuer Zustand.
    for(const u of TEILNEHMER){
      if(u.vizPhase!=="ergebnis")continue;
      const p=posMap.get(u.id); if(!p)continue;
      const r=u.aktuell>=0&&u.runden?u.runden[u.aktuell]:null;
      if(!r||!(r.punkte>0))continue;
      const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
      const t=Math.max(0,Math.min(1,(ispyZyklusAnteil(u,art)-ende)/Math.max(0.01,1-ende)));
      const gross=u.vizIspyStufe===3&&u.vizIspyErfolg;
      ctx.globalAlpha=Math.max(0,1-t*t);
      ctx.fillStyle=gross?css("--ok"):css("--ink");
      setzeFont(ctx,(gross?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.textAlign="center";
      ctx.fillText("+"+r.punkte,p.x,p.y-34-t*20);
      ctx.globalAlpha=1;
    }
  }

  // ================== WETTESSEN: TEILNEHMER-BILD (Opus-Plan Naechste-Drei-Disziplinen ========
  // 17-09, Abschnitt 3.2, D2.a; umgebaut auf die "Coney-Island-Tafel" nach dem Opus- ==========
  // Gegencheck 23.09., docs/design/wettessen-format-opus-gegencheck-23-09.md, Abschnitt 5) ====
  // Exklusiv auf `art.wettessen` gegated (BUEHNE_ART.wettessen) -- dasselbe Muster wie die
  // fuenf Zweige davor (Heben/Schach/Breaking/Tennis/Fechten) in zeichneBuehne(): eigener
  // Flag, eigene Funktion, kein Eingriff in den generischen Zweig, den I-Spy weiterhin
  // unveraendert durchlaeuft (Showcase hat inzwischen ebenfalls einen eigenen Zweig).
  //
  // S1 -- EIN TISCH ZUM PUBLIKUM STATT ZWEI REIHEN (Gegencheck Abschnitt 5, S1): die alte
  // Fassung baute auf der generischen Zwei-Reihen-Geometrie auf (Heim oben, Gast unten, wie
  // bei Tennis/Fechten/Schach) -- Chris' eigener Befund war genau das: "generisches
  // Boxscore-Raster". `wettessenSitzplaetze()` (s. dort) ersetzt das durch EINE Sitzreihe,
  // Heim links / Gast rechts an derselben langen Tafel, mit leichter Staffelung fuer die bis
  // zu zwoelf Plaetze (Abschnitt 5, S1: "bei 12 Plaetzen braucht es eine leichte
  // Staffelung") und einem Team-Faehnchen je Platz zusaetzlich zur Trikotfarbe.
  //
  // S2 -- WENDETAFEL, EINHEIT WUERSTCHEN (Abschnitt 5, S2): `wettessenWuerstchen()` ist eine
  // REINE ANZEIGE-SKALA aus u.summe, kalibriert auf den echten Nathan's-Bereich (Median
  // ~30-40, Spitzen ~55-65 Wuerstchen, s. Kommentar dort) -- DIE WERTUNG SELBST BLEIBT
  // u.summe, PPs/Teamstand/rho lesen diese Funktion nirgends, exakt wie die Tafel-PR vom
  // 17.09. es fuer die alte "Pkt"-Anzeige schon vormachte (rho blieb bit-identisch).
  //
  // S3 -- UHR UND KOPF-AN-KOPF-BAND (Abschnitt 5, S3), seit dem Uebersichts-Paket 03.11. (PR 1)
  // umgezogen: die Uhr steht im Bug (updateHudBuehne()), vom Canvas-Uhrblock bleibt
  // zeichneWettessenCountdown(), das Band ist die Bauchbinde zeichneWettessenBand() am unteren
  // Rand -- beide REIN LESEND auf TEILNEHMER/u.summe/u.aktuell/buehneAkt/buehneGruppenGroesse,
  // die gemeinsame Zeitquelle ist wettessenRestSek(). Das "gleichzeitige Essen"
  // selbst ist NICHT nur eine Anzeige-Illusion, sondern echt: `buehneGruppenGroesse`
  // (bauBuehne()/stepBuehne(), s. dort) laesst bei Wettessen einen ganzen Runden-Block auf
  // einmal enthuellen, wodurch `u.aktuell` fuer ALLE Teilnehmer synchron laeuft -- diese
  // Funktion liest davon nur EINEN Teilnehmer, um die verbleibende Zeit abzuleiten.
  //
  // VIER BESPOKE ERGAeNZUNGEN aus platter.tsx, alle rein zeichnerisch:
  //   1. LATZ-SERVIETTE (rot-weiss gestreift) am Hals jedes Essers -- platter.tsx' Serviette,
  //      hier OHNE DISZIPLIN_PROP (kein Requisiten-Overlay, D2.d bewusst ausgelassen wegen
  //      moeglicher Kollision mit paralleler DISZIPLIN_PROP-Arbeit), direkt als eigenes
  //      Canvas-Primitiv oberhalb der Figur gezeichnet.
  //   2. TELLERSTAPEL unter jedem Esser -- waechst mit u.aktuell+1, genau der Zahl bereits
  //      enthuellter Durchgaenge (jetzt Minuten, s. BUEHNE_ART.wettessen.rundenN:10).
  //   3. (ENTFALLEN, Uebersichts-Paket 03.11., PR 1) Das "Magen-Meter" am unteren Rand zeigte
  //      keinen Magen, sondern den Anteil der gespielten Minuten -- dieselbe Information wie
  //      die Uhr; sein Platz gehoert jetzt der Bauchbinde (zeichneWettessenBand()).
  //   4. SPOTLIGHT auf die zwei Fuehrenden (S3, "das 1-gegen-1-Gefuehl, das Chris sucht,
  //      ohne jemanden vom Tisch zu nehmen") -- ein warmer Lichtkegel ueber ihren Plaetzen,
  //      alle uebrigen Plaetze bleiben im normalen Tafellicht statt komplett ausgeblendet.
  //
  // BEWEGUNG LIEST AUSSCHLIESSLICH stepWettessen()s viz*-Felder (vizEssPhase/vizEssT) fuer
  // einen kleinen Kau-/Schling-Wipper — kein neuer buehnenBewegung()-Zweig hier, kein
  // rr()-Aufruf.

  // WUERSTCHEN-SKALA (S2): reine Anzeige-Skala, EINE Quelle statt zweier Literale (dasselbe
  // Prinzip wie showcaseBuzzerPos()/ispyFundortXY() oben) -- zeichneWettessen() UND
  // zeichneWettessenBand() muessen dieselbe Zahl zeigen. Kalibriert an
  // window.__arena.disziplinProbe("wettessen",{n:12}) NACH der rundenN:10-Aenderung (S4):
  // Median 716, Spanne 339-1061 Rohpunkte -- durch 18 geteilt liegt der Median bei 39,8 und
  // die Spitzen bei ~59, der echte Nathan's-Bereich (Median 30-40, Spitzenwerte 55-70,
  // Gegencheck Abschnitt 1.1). Gerundet auf ein HALBES Wuerstchen statt eines Achtels wie im
  // echten Regelwerk -- fuer eine 9-11px-Anzeige ist das grob genug und trotzdem sichtbar
  // "kein Punktestand mehr".
  const WETTESSEN_WUERSTCHEN_SKALA=18;
  // ================= W-F2 — "DAS MENUE DES SPIELTAGS" (Fable-Ideen Buehne-Auftritt Paket 3, =
  // 01.10., docs/design/fable-ideen-buehne-auftritt-30-09.md Abschnitt 4 "W-F2", Klasse A, ===
  // klein) =======================================================================================
  // EIN Gericht pro Spiel (bauBuehne(), s. dort), aendert AUSSCHLIESSLICH die Anzeige --
  // Einheit auf der Wendetafel/im Band, Neon-Schild, Feed-Vokabular, Serviettenfarbe. Kein
  // Punkt, kein Wuerfel, keine Rollenverschiebung (Papier: "eine mechanische Fassung ... waere
  // der Validitaetsbruch, den CLAUDE.md beschreibt"). `skala` ersetzt
  // WETTESSEN_WUERSTCHEN_SKALA als reine Darstellungsumrechnung von u.summe -- die Wertung
  // selbst (u.summe/PPs/Teamstand/rho) liest `skala` nirgends.
  //
  // NUR DER ERSTE EINTRAG IST KALIBRIERT (WETTESSEN_WUERSTCHEN_SKALA, s. Kommentar oben:
  // disziplinProbe-Median 716 -> 39,8). Die anderen vier sind Startwerte fuer plausible
  // Groessenordnungen (Wings/Austern werden in Stueckzahlen gezaehlt und liegen bei echten
  // Major-League-Eating-Rekorden um ein Vielfaches hoeher als Nathan's Wuerstchenzahl, Chili
  // wird in Portionen gegessen und liegt deutlich niedriger) -- reine Kulisse, keine neue
  // Kalibrierrunde noetig, weil kein Attribut/keine Wertung an `skala` haengt.
  const WETTESSEN_MENU=[
    {n:"Würstchen",   einheit:"Wü", skala:WETTESSEN_WUERSTCHEN_SKALA, servFarbe:"#e6432e"},
    {n:"Wings",       einheit:"Wi", skala:4,   servFarbe:"#c9741f"},
    {n:"Pfannkuchen", einheit:"Pf", skala:9,   servFarbe:"#d9a441"},
    {n:"Chili",       einheit:"Ch", skala:60,  servFarbe:"#8a2a1a"},
    {n:"Austern",     einheit:"Au", skala:2.8, servFarbe:"#4a7a93"}
  ];
  // Modulweiter Default, bevor das erste bauBuehne() gelaufen ist (5.3-Vertrag wie
  // u.vizX==null) -- derselbe Wert, den jedes Spiel VOR W-F2 immer zeigte.
  let wettessenMenuWahl=WETTESSEN_MENU[0];
  function wettessenWuerstchen(summe){ return Math.round((summe/wettessenMenuWahl.skala)*2)/2; }
  function wettessenWuerstchenText(w){ return Number.isInteger(w)?String(w):w.toFixed(1).replace(".",","); }
  // ANZEIGE-SUMME (W-B1, Broadcast-Optik Buehne-Auftritt 27.09.): `u.summe` springt bei
  // Wettessen einmal je Minute um den GANZEN Minutenwert (buehneGruppenGroesse enthuellt
  // die ganze Gruppe auf einmal, s. Kommentar bei stepBuehne()). Diese Funktion zaehlt die
  // laufende Minute stattdessen STETIG hoch, mit genau dem Fortschritt `f`, den
  // wettessenRestSek() ohnehin schon rechnet (1-buehneAkt/rundenDauer) -- KEINE neue Uhr,
  // KEIN neuer Rundenwert. Die Wertung selbst (u.summe/PPs/Teamstand/rho) liest diese
  // Funktion nirgends, exakt wie wettessenWuerstchen() es fuer die alte "Pkt"-Anzeige schon
  // vormachte.
  function wettessenAnzeigeSumme(u){
    if(!u.runden||u.aktuell<0)return 0;
    if(done)return u.summe;
    const aktuelleRunde=u.runden[u.aktuell];
    if(!aktuelleRunde)return u.summe;
    const vorher=u.summe-aktuelleRunde.punkte;
    const art=BB();
    const f=(buehneGruppenGroesse>1)?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):1;
    return vorher+aktuelleRunde.punkte*f;
  }
  // TEMPO JE MINUTE (W-B2): der Punktewert EINER einzelnen Minute durch dieselbe Skala
  // geteilt wie die kumulierte Summe -- dimensional konsistent, weil die Skala linear ist
  // (Summe ueber zehn Minuten / 18 = Summe der Einzelminuten / 18). Reine Ablesung aus
  // runden[idx], kein rr().
  function wettessenTempo(u,idx){
    if(idx<0||!u.runden||!u.runden[idx])return null;
    return wettessenWuerstchen(u.runden[idx].punkte);
  }
  // RESTZEIT (W-B3): EINE Quelle statt mehrerer Kopien -- die Bug-Uhr (updateHudBuehne()), die
  // Bauchbinde zeichneWettessenBand() (Schlussminuten-Umschaltung) und der Countdown
  // zeichneWettessenCountdown() muessen dieselbe Zahl sehen.
  // OFF-BY-ONE BEHOBEN (Uebersichts-Paket 03.11., PR 1): die Enthuellung von runden[k] STARTET
  // die Zaehlung der Minute k+1 (wettessenAnzeigeSumme() zaehlt genau diesen Eintrag ueber die
  // folgenden rundenDauer Sekunden hoch) -- fertig sind also `aktuell` Minuten, nicht
  // `aktuell+1`. Die alte Formel liess Uhr und Minutenlabel eine Minute vorauslaufen: beim
  // Anpfiff stand "9:00 / MINUTE 2", waehrend die Tafeln die erste Minute zaehlten (Live-Bild
  // 03.11.: Bug "Minute 3/10" zu Callout "Durchgang 2/10"). Nach `done` (erst nach der letzten
  // Zaehlung, s. stepBuehne()) ist alles fertig.
  function wettessenMinutenFertig(){
    if(done)return BB().rundenN;
    const irgendeiner=TEILNEHMER[0];
    return irgendeiner?Math.max(0,irgendeiner.aktuell):0;
  }
  // BUEHNE MEHR INHALT (29.11.): Gang (0-basiert), fertige Minuten IM Gang und Minuten je Gang. Bei einem Gang: gang 0,
  // fertig = alle fertigen Minuten, N = rundenN (die alte Uhr).
  function wettessenGangLokal(art){
    const N=bnBlockN(art), m=wettessenMinutenFertig();
    const g=Math.min(bnBloecke(art)-1,Math.floor(m/N));
    return {gang:g, fertig:m-g*N, N};
  }
  function wettessenRestSek(art){
    const {fertig:minutenFertig,N}=wettessenGangLokal(art);
    const inLaufenderMinute=(buehneGruppenGroesse>1&&!done&&TEILNEHMER[0]&&TEILNEHMER[0].aktuell>=0)
      ?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):0;
    return Math.max(0,N*60-(minutenFertig*60+inLaufenderMinute*60));
  }
  // MINUTE x/10 (Uebersichts-Paket 03.11., PR 1): EINE Quelle fuer die kleine Zeile im Bug --
  // vorher stand dieselbe Zahl in Scoreline, Bug, Canvas-Uhr und zwoelfmal je Esser.
  function wettessenMinuteText(){
    const art=BB();
    if(bnBloecke(art)>1){
      const {gang,fertig,N}=wettessenGangLokal(art);
      return WETTESSEN_GANG_NAMEN[gang].toUpperCase()+" · MINUTE "+Math.max(1,Math.min(N,fertig+(done?0:1)))+"/"+N;
    }
    return "MINUTE "+Math.min(art.rundenN,wettessenMinutenFertig()+(done?0:1))+"/"+art.rundenN;
  }
  // TEAMSTAND IM BUG (Zone A): die Seitensumme in der Einheit des Tages, dieselbe geglaettete
  // Quelle wie #score (wettessenAnzeigeSumme()). Reiner Text fuer aktualisiereBbug().
  function wettessenBugStandHtml(seite){
    const s=TEILNEHMER.filter(u=>u.side===seite).reduce((a,u)=>a+wettessenAnzeigeSumme(u),0);
    return "<span class=\"bbugstand\">"+wettessenWuerstchenText(wettessenWuerstchen(s))+" "+wettessenMenuWahl.einheit+"</span>";
  }

  // SITZPLAETZE (S1): EINE Quelle statt zweier Literale -- die Figuren-/Wendetafel-/
  // Spotlight-Schleife in zeichneWettessen() UND der floats-Renderer am Ende der Funktion
  // muessen dieselbe Koordinate treffen (dasselbe Prinzip wie ispyFundortXY()/
  // showcaseBuzzerPos() oben). EIN TISCH: Heim links, Gast rechts derselben Reihe (statt
  // Heim oben/Gast unten wie beim generischen Zweig) -- leichte Staffelung (abwechselnd
  // WETTESSEN_ZIGZAG_Y tiefer) fuer die bis zu zwoelf Plaetze, exakt die "leichte
  // Staffelung", die der Gegencheck fuer 12 Plaetze an einem Tisch vorschlaegt (Abschnitt 5,
  // S1). REINE GEOMETRIE, liest nichts, das rr() zieht.
  //
  // TISCHDUELLE (Uebersichts-Paket 03.11., PR 3; Konzept Abschnitt 3.3, Variante B -- Chris'
  // Frage "oder sollten die spieler dort im 1v1 antreten?"): Heim und Gast sitzen ABWECHSELND,
  // Heim i neben Gast i -- jedes Nachbarpaar ist ein Duell mit Klammer und Abstand
  // (zeichneWettessen()), sechsmal 1 gegen 1 im selben Bild, ohne das Format (2-6 je Seite, Summe
  // zaehlt) anzufassen. Die Paarung folgt der Aufstellungsreihenfolge (TEILNEHMER je Seite,
  // bauBuehne(): gesetzte Aufstellung, sonst die Besten zuerst) -- bei ungleicher Kopfzahl
  // (lineup-roster-shortfall) bleibt der letzte Platz ohne Partner und ohne Klammer. Die
  // Staffelung (Zickzack) entfaellt: Paare brauchen eine gemeinsame Hoehe fuer die Klammer.
  // REINE GEOMETRIE, liest nichts, das rr() zieht; wettessenPaare() ist die EINE Quelle fuer
  // Sitzplaetze UND Klammern.
  const WETTESSEN_REIHE_Y=0.575, WETTESSEN_RAND=70, WETTESSEN_PAAR_INNEN=44, WETTESSEN_KLAMMER_DY=104;
  function wettessenPaare(){
    const heim=TEILNEHMER.filter(u=>u.side===0), gast=TEILNEHMER.filter(u=>u.side===1);
    const n=Math.max(heim.length,gast.length), paare=[];
    if(!n)return paare;
    const breite=(W-2*WETTESSEN_RAND)/n, innen=Math.min(WETTESSEN_PAAR_INNEN,breite*0.24);
    for(let i=0;i<n;i++){
      const mitte=WETTESSEN_RAND+breite*(i+0.5);
      paare.push({heim:heim[i]||null,gast:gast[i]||null,mitte,innen});
    }
    return paare;
  }
  function wettessenSitzplaetze(){
    const y=H*WETTESSEN_REIHE_Y, pos=new Map();
    for(const p of wettessenPaare()){
      if(p.heim)pos.set(p.heim.id,{x:p.mitte-p.innen,y});
      if(p.gast)pos.set(p.gast.id,{x:p.mitte+p.innen,y});
    }
    return pos;
  }

  // WENDETAFEL (S2): kleine "Kippziffernblatt"-Plakette hinter jedem Esser, Nathan's
  // Zaehltafel-Bildmotiv (Gegencheck Abschnitt 1.1: "hinter jedem Esser eine eigene, gut
  // sichtbare Zaehltafel") -- ein zweigeteiltes Rechteck (Trennlinie = Kipp-Falz) statt der
  // reinen Textzeile, die vorher an dieser Stelle stand.
  // ZWEIZEILIG (Uebersichts-Paket 03.11., PR 1): die Zahl gross (15 px), die Einheit des Tages
  // klein darunter -- EIN Element je Esser statt Tafel + Balken + "Min x/10" + Tempozeile.
  function zeichneWettessenTafel(x,y,zahl,einheit,betont){
    const b=58,h=32;
    ctx.fillStyle="#1c1108";ctx.fillRect(x-b/2,y-h/2,b,h);
    // W-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): `betont` markiert den Moment, in dem
    // die Tafel gerade um ein halbes Stueck umklappt -- ein kurzer Aufhellblitz statt
    // eines harten Zahlensprungs, s. Aufrufstelle (zeichneWettessen()).
    ctx.strokeStyle=betont?"rgba(242,193,78,.95)":"rgba(242,193,78,.6)";
    ctx.lineWidth=betont?1.6:1;ctx.strokeRect(x-b/2,y-h/2,b,h);
    ctx.strokeStyle="rgba(0,0,0,.5)";ctx.beginPath();ctx.moveTo(x-b/2,y+4);ctx.lineTo(x+b/2,y+4);ctx.stroke();
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="800 "+(betont?16:15)+"px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle=betont?"#fff6df":"#f2ede2";
    ctx.fillText(zahl,x,y-4);
    ctx.font="700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="rgba(242,193,78,.9)";
    ctx.fillText(einheit,x,y+10);
  }

  // ================== WETTESSEN: ZEICHNUNG -- VIER ZONEN (Uebersichts-Paket 03.11., PR 1) ==========
  // docs/design/wettessen-uebersicht-format-1v1-03-11.md, Abschnitt 5.1. Chris (03.11.): "wettessen
  // sieht generell sehr unuebersichtlich aus". Befund 1.2 dort: HTML-Bug, HTML-Callout, das
  // Canvas-Band (0,115-0,205 H) und die Canvas-Uhr (0,275 H) lagen in denselben 130 px
  // uebereinander -- positioniereCallout() kennt nur #bbug/#ispyZugUhr/#bahnHud als Kanten, der
  // Callout stand deshalb in jeder zweiten Minute genau auf "VS"/Abstand/Uhr. Dazu fuenf Textzeilen
  // je Esser (60 Elemente bei 6 gegen 6), die Minute fuenfzehnmal im Bild, der Stand in drei
  // Waehrungen und ein "Magen-Meter", das keinen Magen, sondern die Uhr zeigte.
  //
  // JETZT VIER ZONEN:
  //   A  Kopf (HTML-Bug): Uhr in der Mitte, Teamstand in der Einheit des Tages an den Seiten,
  //      "MINUTE x/10" als kleine Zeile -- s. updateHudBuehne()/aktualisiereBbug().
  //   B  60-130 px: NUR der HTML-Callout und das Menueschild links aussen. Hier zeichnet der
  //      Canvas NICHTS mehr -- die alte Kopf-Uhr entfaellt (die Uhr steht im Bug), vom Uhr-Block
  //      bleibt nur der 10..1-Countdown der letzten zehn Sekunden (zeichneWettessenCountdown()).
  //   C  Der Tisch: je Esser GENAU Tafel (zweizeilig: Zahl gross, Einheit klein) und Namens-Chip
  //      in Teamfarbe. Balken, "Min x/10" (zwoelfmal dieselbe Zahl) und die Tempozeile entfallen.
  //   D  Bauchbinde am unteren Rand: Kopf an Kopf mit Abstand, Trend/Hochrechnung/"braucht +X"
  //      -- dieselben Funktionen wie im alten Band, nur dort, wo das Magen-Meter stand.
  // Rein zeichnerisch wie bisher: liest u.summe/u.aktuell/u.runden ueber dieselben Helfer
  // (wettessenAnzeigeSumme/wettessenWuerstchen/wettessenRestSek), schreibt nur viz*-Felder,
  // kein rr(). `miss-alle-disziplinen.mjs 24 wettessen` bleibt bit-identisch (0,910).
  const WETTESSEN_TAFEL_DY=60, WETTESSEN_NAME_DY=92, WETTESSEN_FLOAT_DY=34;
  function wettRundrect(x,y,w,h,r){
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
  }
  // NAMENS-CHIP in Teamfarbe (Zone C): ersetzt den konturierten 9,5-px-Schriftzug -- die Farbe
  // des Chips ist jetzt die zweite, vom Trikot unabhaengige Teamkennung am Platz (vorher das
  // Faehnchen am Stab, dessen Platz in PR 2 der Magen-Pegel bekommt).
  function zeichneWettessenNameChip(x,y,name,farbe){
    const txt=name.length>13?name.slice(0,12)+"…":name;
    ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const w=ctx.measureText(txt).width+12, h=13;
    ctx.fillStyle=farbe; wettRundrect(x-w/2,y-h/2,w,h,6.5); ctx.fill();
    ctx.fillStyle="#10141a"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(txt,x,y+0.5);
  }
  // MAGEN-PEGEL (PR 2, W-V3): 8 x 48 px, die Kapazitaetslinie K bei 70 % der Hoehe, damit der
  // Pegel sichtbar DARUEBER hinauslaufen kann (voll = ueber der Linie, rot). Unter 85 % gruen, kurz
  // vor der Mauer gelb. Ohne `u.mauerK` (Flag 0) wird nichts gezeichnet.
  const WETTESSEN_MAGEN_DX=-25, WETTESSEN_MAGEN_H=48, WETTESSEN_MAGEN_B=8, WETTESSEN_MAGEN_K=0.7;
  function zeichneWettessenMagen(x,y,u,gedimmt){
    if(!(u.mauerK>0))return;
    const gx=x+WETTESSEN_MAGEN_DX, gy0=y-30, gh=WETTESSEN_MAGEN_H, gw=WETTESSEN_MAGEN_B;
    const anteil=wettessenAnzeigeSumme(u)/u.mauerK;
    const fuell=Math.min(1,anteil*WETTESSEN_MAGEN_K), hinter=anteil>1;
    ctx.globalAlpha=gedimmt;
    ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(gx,gy0,gw,gh);
    ctx.fillStyle=hinter?"#e0645f":(anteil>0.85?"#f2c14e":"#5fd38a");
    ctx.fillRect(gx,gy0+gh*(1-fuell),gw,gh*fuell);
    const ky=gy0+gh*(1-WETTESSEN_MAGEN_K);
    ctx.strokeStyle="rgba(242,193,78,.95)";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(gx-2,ky);ctx.lineTo(gx+gw+2,ky);ctx.stroke();
    // HINTER DER MAUER: der Rand pulsiert rot (W-V3 "roter Puls"), rein aus buehneT.
    const puls=hinter?0.55+0.45*Math.abs(Math.sin(buehneT*4)):0;
    ctx.strokeStyle=hinter?"rgba(230,67,46,"+(0.4+0.6*puls)+")":"rgba(0,0,0,.6)";
    ctx.lineWidth=hinter?1.5:1;ctx.strokeRect(gx,gy0,gw,gh);
    ctx.globalAlpha=1;
  }
  // STEMPEL UEBER DEM KOPF (PR 2): kleines Schild mit Grossbuchstaben in Signalfarbe; der
  // MAUER-Stempel kommt mit kurzem Aufpuls (Skalierung aus der Zeit seit der Enthuellung).
  const WETTESSEN_MAUER_STEMPEL_SEK=1.6;
  function zeichneWettessenStempel(x,y,u,art){
    const rAkt=(u.runden&&u.aktuell>=0)?u.runden[u.aktuell]:null;
    const seitMauer=u.vizMauerSeit!=null?(buehneT-u.vizMauerSeit):null;
    let txt=null, farbe=null, skala=1;
    if(u.vizGuertel){
      txt="GÜRTEL"; farbe="#b8780f";
    } else if(seitMauer!=null&&seitMauer<WETTESSEN_MAUER_STEMPEL_SEK){
      txt="MAUER"; farbe="#b4322a"; skala=1+0.35*Math.max(0,1-seitMauer/0.35);
    } else if(rAkt&&rAkt.ereignis===art.failWort&&!done){
      txt="PAUSE"; farbe="#6b6f7a";
    } else if(u.haltung==="sprint"&&u.aktuell<WETTESSEN_SPRINT_MINUTEN&&!done){
      txt="SPRINT"; farbe="#1f7a4a";
    } else if(u.haltung==="schlussspurt"&&u.aktuell+1>=WETTESSEN_SCHLUSS_AB_MINUTE&&!done){
      txt="SCHLUSSSPURT"; farbe="#b8780f";
    }
    if(!txt)return;
    ctx.save();ctx.translate(x,y-46);ctx.scale(skala,skala);
    ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const w=ctx.measureText(txt).width+10, h=12;
    ctx.fillStyle=farbe; wettRundrect(-w/2,-h/2,w,h,3); ctx.fill();
    ctx.fillStyle="#fff"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(txt,0,0.5);
    ctx.restore();
  }
  function zeichneWettessen(art){
    const sitz=wettessenSitzplaetze();

    // KOPF AN KOPF: die zwei Fuehrenden ueber BEIDE Seiten -- dieselbe Sortierung wie
    // WERTUNG_AUFTRITT (b.u.summe-a.u.summe), hier nur auf die ersten zwei gekappt. Traegt
    // sowohl das Spotlight (unten) als auch die Bauchbinde (zeichneWettessenBand()).
    const rangfolge=[...TEILNEHMER].sort((a,b)=>b.summe-a.summe);
    const erster=rangfolge[0]||null, zweiter=rangfolge[1]||null;
    const spotIds=new Set([erster,zweiter].filter(Boolean).map(u=>u.id));

    // SPOTLIGHT (S3), HINTER den Figuren gezeichnet: ein warmer Lichtkegel ueber den zwei
    // Fuehrenden-Plaetzen -- "das 1-gegen-1-Gefuehl ... ohne jemanden vom Tisch zu nehmen"
    // (Gegencheck Abschnitt 5, S3). Die uebrigen Plaetze werden nur LEICHT abgedunkelt
    // (0,82 statt 1 Alpha), nicht ausgeblendet -- am Tisch bleiben alle sichtbar.
    for(const u of [erster,zweiter]){
      if(!u)continue;
      const p=sitz.get(u.id); if(!p)continue;
      const beam=ctx.createRadialGradient(p.x,p.y-10,4,p.x,p.y-10,72);
      beam.addColorStop(0,"rgba(255,232,180,.30)");beam.addColorStop(1,"rgba(255,232,180,0)");
      ctx.fillStyle=beam;ctx.beginPath();ctx.arc(p.x,p.y-10,72,0,6.2832);ctx.fill();
    }

    for(const u of TEILNEHMER){
      const p=sitz.get(u.id); if(!p)continue;
      const x=p.x,y=p.y, side=u.side;
      const gedimmt=spotIds.has(u.id)?1:0.82;
      const c=side===0?css("--home"):css("--away");
      ctx.fillStyle=c;ctx.globalAlpha=0.20*gedimmt;
      ctx.beginPath();ctx.ellipse(x,y+19,16,6,0,0,6.3);ctx.fill();
      ctx.globalAlpha=gedimmt;

      // TELLERSTAPEL, VOR der Figur gezeichnet (liegt hinter ihr auf dem Tisch) --
      // dieselbe "je Durchgang ein Teller"-Idee wie platter.tsx' updateStackHeight(),
      // hier direkt aus u.aktuell statt einer animierten DOM-Ref abgeleitet.
      // BUEHNE MEHR INHALT (29.11.): je Gang ein neuer Stapel.
      const teller=bnBloecke(art)>1?(u.aktuell>=0?bnLokal(art,u.aktuell)+1:0):Math.max(0,Math.min(art.rundenN,u.aktuell+1));
      // NUR-PIXELLAB-AUDIT 17.11.: beim Gericht "Pfannkuchen" ist jeder Teller das bezahlte
      // PixelLab-Bild `wettessen_teller_normal` (32x20, gezeichnet 24x15). Das Bild zeigt einen
      // Pfannkuchenstapel -- bei Wuerstchen, Wings, Chili oder Austern waere es inhaltlich falsch,
      // dort bleiben die neutralen Ellipsen, bis ein leerer PixelLab-Teller bestellt ist. Der
      // Stapel steht RECHTS neben den Fuessen statt darunter: unter den Fuessen verdeckte die Figur
      // das Gericht, und die dunklen Tellerraender lasen sich wie eine Sprungfeder (Screenshot-
      // Vergleich, docs/design/pixellab-nur-neue-assets-17-11/). Deckend gezeichnet, damit die
      // unteren Teller nur als Rand unter dem oberen hervorschauen. Rueckfall: die alten Ellipsen.
      const tellerBild=(wettessenMenuWahl.n==="Pfannkuchen"&&aDa("wettessen_teller_normal"))?aBild.wettessen_teller_normal:null;
      for(let pl=0;pl<teller;pl++){
        if(tellerBild){
          ctx.globalAlpha=gedimmt;
          ctx.save(); ctx.imageSmoothingEnabled=false;   // Pixel-Look, keine Weichzeichnung beim Verkleinern
          ctx.drawImage(tellerBild,x+8,y+12-pl*2.2,24,15);
          ctx.restore();
          continue;
        }
        ctx.fillStyle="#f2ede2";ctx.strokeStyle="#b9ae9c";ctx.lineWidth=0.6;
        ctx.globalAlpha=gedimmt*(0.65+pl*0.03);
        ctx.beginPath();ctx.ellipse(x,y+22-pl*1.6,7,2.6,0,0,6.3);ctx.fill();ctx.stroke();
      }
      ctx.globalAlpha=gedimmt;

      // NAHAUFNAHME-LIGHT (PR 3, W-V7 "Regie auf die Geschichte"): die zwei Esser eines
      // Fuehrungswechsels wachsen fuer die laufende Minute um 18 % (um die Fuesse skaliert) --
      // die Kamera geht zum Duell, ohne das Bild zu beschneiden. u.vizZoomSeit setzt
      // wettessenMinuteBewerten(), reines viz*-Feld.
      const zoom=(u.vizZoomSeit!=null&&(buehneT-u.vizZoomSeit)<art.rundenDauer)?1.18:1;
      if(zoom>1){ ctx.save(); ctx.translate(x,y+20); ctx.scale(zoom,zoom); ctx.translate(-x,-(y+20)); }
      zeichneSprite(ctx,u,x,y);

      // LATZ-SERVIETTE am Hals -- platter.tsx' Serviette-Motiv. W-F2: der Farbstreifen
      // kommt aus dem Gericht des Tages (wettessenMenuWahl.servFarbe).
      for(let s=0;s<4;s++){
        ctx.fillStyle=s%2===0?"#f2ede2":wettessenMenuWahl.servFarbe;
        ctx.fillRect(x-7+s*3.5,y-21,3.2,5);
      }
      // SENFGUERTEL (PR 3, W-V8): der Tagesbeste nach der Nachzaehlung (stepWettessen()).
      if(u.vizGuertel){
        ctx.fillStyle="#f2c14e";ctx.fillRect(x-11,y+1,22,5);
        ctx.fillStyle="#b4322a";ctx.fillRect(x-3,y,6,7);
      }
      if(zoom>1)ctx.restore();

      // MAGEN-PEGEL (Uebersichts-Paket 03.11., PR 2, W-V3 "Der Bauch"): links neben der Figur,
      // dort, wo bis PR 1 das Faehnchen stand. Fuellstand = dieselbe geglaettete Anzeige-Summe
      // wie die Tafel gegen die Kapazitaet `u.mauerK` (wettessenMauerSetz(), Flag >= 1) -- der
      // Rundeneintrag fuehrt `fuell` als kumulierte Punktsumme, also ist die Tafelzahl der
      // Fuellstand. Ueber der Kapazitaetslinie wird der Pegel rot: "voll, ab jetzt isst nur
      // noch der Wille". Reine Ablesung, kein rr().
      zeichneWettessenMagen(x,y,u,gedimmt);

      // KAU-/SCHLING-WIPPER: ein kleiner, an vizEssPhase gebundener Ausschlag, damit ein
      // wartender Esser nicht als Standbild einfriert (Anti-Freeze wie stepFechten()s vizFechtBob).
      const essPhase=u.vizEssPhase, essT=u.vizEssT||0;
      let wipp=0;
      if(essPhase==="schlingen")wipp=Math.sin(essT*26)*2.2;
      else if(essPhase==="kauen")wipp=Math.sin(essT*18)*1.4;
      if(wipp){
        ctx.save();ctx.translate(x,y-8+wipp);
        ctx.fillStyle="rgba(0,0,0,.18)";ctx.beginPath();ctx.ellipse(0,0,5,3,0,0,6.3);ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha=1;

      // STEMPEL UEBER DEM KOPF (PR 2): genau EINER je Esser, in dieser Rangfolge -- MAUER (1,6 s
      // nach der Enthuellung, in der er voll ist), PAUSE (die ganze Minute, in der er "kurz
      // pausieren muss" -- Chris' Wort fuer den Fehlschlag), SPRINT (Minute 1-4, W-V4) oder
      // SCHLUSSSPURT (ab Minute 8, W-V4). Gleichmaessig ist der Standard und traegt kein Schild;
      // vor Minute 8 ebenso wenig der Schlussspurt (zwoelf Dauer-Schilder waeren wieder Laerm).
      zeichneWettessenStempel(x,y,u,art);

      // WENDETAFEL, EINHEIT DES TAGES (S2/W-F2): reine Anzeige-Skala aus u.summe
      // (wettessenWuerstchen()), NICHT die Wertung selbst. Zaehlt stetig hoch (W-B1,
      // wettessenAnzeigeSumme()); `betont` markiert das Umklappen um ein halbes Stueck --
      // kurzer Klick + Aufhellblitz statt eines stillen Zahlensprungs.
      const wuJetzt=wettessenWuerstchen(wettessenAnzeigeSumme(u));
      if(u.vizWuLetzte!==wuJetzt){
        if(u.vizWuLetzte!=null) sfx("wettessen","klapp");
        u.vizWuFlipSeit=buehneT; u.vizWuLetzte=wuJetzt;
      }
      // PR 3 (W-V8 Nachzaehlung): nach der Hupe blitzt jede Tafel noch einmal, von hinten nach
      // vorn (u.vizZaehlSeit aus stepWettessen(), Nachlauf-Uhr statt des nach `done`
      // eingefrorenen buehneT).
      const betontWu=(u.vizWuFlipSeit!=null&&(buehneT-u.vizWuFlipSeit)<0.15)
        ||(u.vizZaehlSeit!=null&&(wettessenNachlaufT-u.vizZaehlSeit)<0.3);
      zeichneWettessenTafel(x,y+WETTESSEN_TAFEL_DY,wettessenWuerstchenText(wuJetzt),wettessenMenuWahl.n.toUpperCase(),betontWu);
      zeichneWettessenNameChip(x,y+WETTESSEN_NAME_DY,u.n,c);
    }

    // TISCHDUELLE (PR 3): Klammer unter jedem vollstaendigen Paar, dazu der Abstand im direkten
    // Duell in der Einheit des Tages, Vorzeichen in der Farbe der fuehrenden Seite. Dieselbe
    // geglaettete Anzeige-Summe wie die Tafeln, kein rr().
    const ky=H*WETTESSEN_REIHE_Y+WETTESSEN_KLAMMER_DY;
    for(const p of wettessenPaare()){
      if(!p.heim||!p.gast)continue;
      const a=wettessenWuerstchen(wettessenAnzeigeSumme(p.heim)), b=wettessenWuerstchen(wettessenAnzeigeSumme(p.gast));
      const d=a-b, x0=p.mitte-p.innen, x1=p.mitte+p.innen;
      ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=1.2;
      ctx.beginPath();ctx.moveTo(x0,ky-5);ctx.lineTo(x0,ky);ctx.lineTo(x1,ky);ctx.lineTo(x1,ky-5);ctx.stroke();
      const gleich=Math.abs(d)<0.001;
      const txt=gleich?"±0":(d>0?"+":"−")+wettessenWuerstchenText(Math.abs(d));
      const farbe=gleich?"#9aa6b6":(d>0?css("--home"):css("--away"));
      ctx.font="800 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const bw=ctx.measureText(txt).width+10;
      ctx.fillStyle="rgba(10,6,4,.85)"; wettRundrect(p.mitte-bw/2,ky+1,bw,12,3); ctx.fill();
      ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,p.mitte,ky+7.5);
    }

    zeichneWettessenBand(erster,zweiter,art);
    zeichneWettessenCountdown(art);

    // SCHWEBEZAHLEN "+Delta" (stepBuehne() setzt den Text, fuer Wettessen in der Einheit des
    // Tages): UEBER der Tafel des Essers, nicht mehr bei p.y-30 im Publikum der Kulisse.
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 12px":"600 11px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.textBaseline="alphabetic";
      if(f._teilnehmer!=null){
        const u=TEILNEHMER.find(x=>x.id===f._teilnehmer);
        const p=u?sitz.get(u.id):null;
        if(p)ctx.fillText(f.txt,p.x,p.y+WETTESSEN_FLOAT_DY-((1-f.life)*12));
      }
      ctx.globalAlpha=1;
    }
  }

  // BAUCHBINDE "KOPF AN KOPF" (Zone D): die zwei Fuehrenden ueber beide Teams mit Name, Stand
  // und Abstand, dazu EINE Kontextzeile -- "LETZTE MINUTE: X braucht +N" (W-B3), sonst der
  // Tempo-Trend "holt auf"/"faellt zurueck" (W-B2), sonst die Hochrechnung "auf Kurs fuer N"
  // (W-B4). Inhaltlich das alte Band, nur am unteren Rand als Lower Third, damit die Kopfzone
  // dem Callout gehoert. Liest ausschliesslich u.summe/u.side/u.n/u.runden, aendert nichts.
  function zeichneWettessenBand(erster,zweiter,art){
    if(!erster||!zweiter)return; // Wettessen hat min. 2 je Seite; defensiv trotzdem.
    const restSek=art?wettessenRestSek(art):null;
    const letzteMinute=restSek!=null&&restSek<=60&&!done;
    const bx0=W*0.07, bx1=W*0.93, bandY0=H-44, bandY1=H-8, mitteY=(bandY0+bandY1)/2;
    ctx.fillStyle=letzteMinute?"rgba(60,10,8,.82)":"rgba(10,6,4,.80)";
    ctx.fillRect(bx0,bandY0,bx1-bx0,bandY1-bandY0);
    ctx.strokeStyle=letzteMinute?"rgba(230,67,46,.7)":"rgba(242,193,78,.55)";
    ctx.lineWidth=1;ctx.strokeRect(bx0,bandY0,bx1-bx0,bandY1-bandY0);
    ctx.textBaseline="alphabetic";
    ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle=letzteMinute?"rgba(255,150,130,.95)":"rgba(242,193,78,.85)";
    ctx.textAlign="left";ctx.fillText(letzteMinute?"LETZTE MINUTE":"KOPF AN KOPF",bx0+10,bandY0-3);

    const zeile=(u,links)=>{
      const c=u.side===0?css("--home"):css("--away");
      const tx=links?bx0+14:bx1-14;
      ctx.textAlign=links?"left":"right";
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle=c;
      ctx.fillText(u.n.length>18?u.n.slice(0,17)+"…":u.n,tx,mitteY-5);
      ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#dfe6ef";
      ctx.fillText(wettessenWuerstchenText(wettessenWuerstchen(wettessenAnzeigeSumme(u)))+" "+wettessenMenuWahl.n,tx,mitteY+9);
    };
    zeile(erster,true); zeile(zweiter,false);

    ctx.textAlign="center";
    const abstandJetzt=wettessenWuerstchen(wettessenAnzeigeSumme(erster))-wettessenWuerstchen(wettessenAnzeigeSumme(zweiter));
    ctx.font="800 13px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c14e";
    ctx.fillText(abstandJetzt<=0?"punktgleich":"+"+wettessenWuerstchenText(abstandJetzt),W/2,mitteY-4);

    // KONTEXTZEILE (eine von dreien, dieselbe Position, 9,5 px -- Mikrotext-Fund 30.09.: nie
    // unter 9 px).
    ctx.font="700 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
    if(letzteMinute){
      // "braucht +X" gegen den STAND VOR DER LETZTEN MINUTE, damit die Zahl waehrend der
      // laufenden letzten Minute nicht mitspoilert (Broadcast-Optik-Papier 2.2/4.3).
      // BUEHNE MEHR INHALT (29.11.): die letzte Minute des laufenden Gangs (bei einem Gang = die letzte Minute).
      const vorLetzter=(u)=>(u.aktuell>=0&&u.runden[u.aktuell]&&bnLokal(art,u.aktuell)===bnBlockN(art)-1)
        ?(u.summe-u.runden[u.aktuell].punkte):u.summe;
      const luecke=wettessenWuerstchen(vorLetzter(erster))-wettessenWuerstchen(vorLetzter(zweiter));
      if(luecke>0){
        ctx.fillStyle="#ff9a7a";
        ctx.fillText((zweiter.n.split(" ")[0]||"?")+" braucht +"+wettessenWuerstchenText(luecke),W/2,mitteY+10);
      }
    } else {
      const vorMinute=(u)=>(u.aktuell>=0&&u.runden[u.aktuell])?(u.summe-u.runden[u.aktuell].punkte):u.summe;
      const abstandVorher=wettessenWuerstchen(vorMinute(erster))-wettessenWuerstchen(vorMinute(zweiter));
      const trend=abstandJetzt-abstandVorher;
      if(Math.abs(trend)>=1){
        ctx.fillStyle=trend<0?"#5fd38a":"#e0645f";
        ctx.fillText((zweiter.n.split(" ")[0]||"?")+(trend<0?" holt auf":" fällt zurück"),W/2,mitteY+10);
      } else {
        // Hochrechnung NUR aus bereits gezeigten Minuten (W-V6/W-B4), nie aus der Zukunft.
        const minutenFertig=Math.max(0,erster.aktuell+1);
        if(minutenFertig>0){
          const aufKurs=Math.round(wettessenWuerstchen(erster.summe)/minutenFertig*art.rundenN);
          ctx.fillStyle="#9aa6b6";
          ctx.fillText((erster.n.split(" ")[0]||"?")+" auf Kurs für "+aufKurs,W/2,mitteY+10);
        }
      }
    }
  }

  // GROSSER COUNTDOWN 10..1 IN DER BILDMITTE (W-B3) -- der einzige Rest der alten Canvas-Uhr.
  // Die laufende Uhr selbst steht im Bug (updateHudBuehne(): #clock aus wettessenRestSek()),
  // damit Wettessen wie jede Disziplin GENAU EINE sichtbare Uhr hat (Broadcast-Audit 30.09.,
  // Punkt 10) und die Kopfzone frei fuer den Callout bleibt. Rein aus restSek, kein rr().
  function zeichneWettessenCountdown(art){
    const restSek=wettessenRestSek(art);
    if(!(restSek<=10&&restSek>0))return;
    const restGanz=Math.ceil(restSek-0.001);
    const bruch=restSek-Math.floor(restSek);
    const puls=1+0.22*Math.sin(bruch*Math.PI);
    ctx.save();
    ctx.translate(W/2,H*0.42);ctx.scale(puls,puls);
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="900 52px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.lineJoin="round";
    ctx.strokeText(String(restGanz),0,0);
    ctx.fillStyle="#e6432e";ctx.fillText(String(restGanz),0,0);
    ctx.restore();
  }

