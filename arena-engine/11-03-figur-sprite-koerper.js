  function zeichneVerletztMarke(ctx,u,x,y){
    const Z=groesseFaktor(u.groesse);
    const r=Math.max(7,9*Z), mx=x+12*Z, my=y-52*Z;
    if(!verletztBild&&typeof Image!=="undefined"){verletztBild=new Image();verletztBild.src="/sprites/icons/postfach/verletzung.png";}
    ctx.save();
    ctx.beginPath(); ctx.arc(mx,my,r+2,0,Math.PI*2); ctx.closePath();
    ctx.fillStyle="rgba(40,6,6,.88)"; ctx.fill();
    ctx.lineWidth=Math.max(1.5,1.6*Z); ctx.strokeStyle="#ff6058"; ctx.stroke();
    if(verletztBild&&verletztBild.complete&&verletztBild.naturalWidth>0){
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(verletztBild,mx-r,my-r,2*r,2*r);
    }else{
      ctx.fillStyle="#ff6058";
      const a=r*0.62, b=r*0.22;
      ctx.fillRect(mx-a,my-b,2*a,2*b); ctx.fillRect(mx-b,my-a,2*b,2*a);
    }
    ctx.restore();
  }
  function zeichneSprite(ctx,u,x,y,feldspiel){
    const L=u&&!u.down?vmLiegt.get(u):null, lage=L?vmSturzPose(L):null;   // VERLETZUNG ALS MOMENT: die Figur geht zu Boden (11-02 `vmSturzPose`)
    if(lage){
      const fy=y+18*groesseFaktor(u.groesse);
      ctx.save(); ctx.translate(x,fy); ctx.rotate(lage.winkel*L.richtung); ctx.scale(1,lage.hoehe); ctx.translate(-x,-fy);
      zeichneSpriteKoerper(ctx,u,x,y,feldspiel); ctx.restore();
      return;   // Schild und Marke stehen frei darueber (TDM: tdmVerletztSchild)
    }
    zeichneSpriteKoerper(ctx,u,x,y,feldspiel);
    if(!vmMarkeSpaeter&&u&&u.n&&(momentVerletzt.has(u.n)||(!u.down&&verletztNamen().size>0&&verletztNamen().has(u.n))))zeichneVerletztMarke(ctx,u,x,y);
  }
  function zeichneSpriteKoerper(ctx,u,x,y,feldspiel){
    // PIXEL-FIGUR VOR DEM BAUKASTEN (02.11., s. PIXEL_FIGUREN oben). Hat der Kaempfer einen
    // geladenen PixelLab-Satz, laeuft er durch den Vollbild-Zweig unten (dort, wo auch die
    // Requisiten fuer Fremdkoerper haengen: Hantel, Kufe, Mikrofon, Schlaeger, Degen ...),
    // nur mit zeichnePixelFigur() statt des Blattes. Der Bauplan ist dann ein LEERER: die
    // BAU-Zusaetze (Gluehriss, Hoerner, Alarmkopf, Aura ...) sind Naeherungen an das Portrait
    // fuer den Baukasten und hatten auf der echten Figur nichts verloren. Ohne Satz oder
    // solange er laedt: bit-identisch der alte Weg.
    const pixFig=pixelFigurBereit(u.n);
    const b=pixFig?BAU_PIXEL:(BAU[u.n]||BAU_STD);
    // Groessen-Skalierung (s. groesseFaktor oben) VOR allem anderen berechnet: der
    // vollbild-Zweig direkt unten braucht sie schon (return davor), und die spaetere
    // lokale Z-Variable im normalen Zeichenpfad (frueher hart auf 1) ist jetzt dieselbe
    // Zahl statt einer zweiten. bauSkala(b) (04.09., s. Kommentar dort) haengt zusaetzlich
    // MULTIPLIKATIV dran — ein optionaler, dritter Faktor je BAU-Eintrag statt eines
    // Ersatzes fuer u.groesse.
    // Pixel-Figur: Hoehe normiert zeichnePixelFigur() selbst (auf dieselbe Bezugshoehe wie
    // hoehenKorrektur()), Z ist dann nur noch die Spielergroesse — die Requisiten-Anker unten
    // rechnen damit wie beim Standardkoerper.
    const Z=pixFig?groesseFaktor(u.groesse):groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(b);
    // HANTEL AN EINEM ZELLPUNKT (13.09.). Eine Stelle statt drei: den Hantel-Zeichenblock gab
    // es bisher NUR im normalen Sprite-Zeichenpfad ganz unten — der b.reiherMech- und der
    // b.vollbild-Zweig direkt darunter kehren beide vorher zurueck (`return`), und damit
    // bekamen genau die Figuren, die ueber eines dieser beiden Blaetter gezeichnet werden,
    // in KEINER Phase eine Hantel. Nachgemessen (scripts/messe-heben-geometrie.mjs, Erhebung
    // ueber den ganzen Beispielkader): 5 von 17 Figuren — Lava Golem, Krolach, Krag'Zul,
    // Tidesprinter (alle b.vollbild) und Seraph-11 (b.reiherMech). Das ist Chris' Befund
    // "dann hat nur einer eine hantel": in jedem Duell, in dem einer der beiden eine solche
    // Kreatur ist, stemmt genau ein Heber Luft.
    //
    // Der Aufruf ist WOERTLICH derselbe wie im normalen Pfad (DISZIPLIN_PROP.gewichtheben,
    // Umrechnung Zellkoordinate->Bildschirm ueber x-32*Z+hp.x*Z / y-46*Z+hp.y*Z) — nur der
    // Ankerpunkt kommt je Zweig aus einer anderen, fuer das jeweilige Blatt gemessenen
    // Tabelle. Kein zweiter Skalierungsweg, keine Kopie der Zeichenfunktion.
    //
    // NUR DIE HOEHE KOMMT AUS DEM GRIFFPUNKT, die Seite nicht (13.09.). Die Griffpunkt-
    // Tabellen (HEBEN_HAND, VOLLBILD_SCHLAEGER) sind per Pixelscan an EINER Faust vermessen
    // — fuer einen Schlaeger richtig, den man einhaendig am Ende fasst, fuer eine Hantel
    // falsch: die wird zweihaendig und symmetrisch gegriffen, ihre Mitte haengt an der
    // KOERPERMITTELACHSE. Gemessen (scripts/messe-heben-geometrie.mjs) hing die Stange
    // dadurch 21 Zellen = 0,41 Koerperhoehen neben der Figur, sichtbar als frei schwebende
    // Stange im Vorher-Bild.
    //
    // Die Mittelachse ist die Zeichen-x der Figur selbst: `x-32*Z+hp.x*Z` mit hp.x=32 ist
    // exakt `x`, deshalb steht hier `x` statt einer Rechnung. Nachgemessen deckt sich das
    // mit dem Bild: im Profil liegt die Silhouettenmitte ab Schulterhoehe bei Zelle 31,5
    // (beide Profilrichtungen, mehrere Figuren) — der geometrischen Mitte der 64er-Zelle.
    //
    // ==== ZWEITE RUNDE 13.09.: NICHT MEHR EIN PUNKT, SONDERN DIE KOERPERSPANNE ==========
    // Der Parameter ist seit der Review zu dieser PR kein GRIFFPUNKT mehr, sondern die
    // Koerperspanne {oben,unten} des jeweiligen Blattes in Zellkoordinaten des 64er-
    // Rahmens. Warum: die Stangenhoehe steht in HEBEN_PHASEN jetzt als ANTEIL der
    // Koerperhoehe (volle Herleitung dort) — der Griffpunkt geht in die Hoehe gar nicht
    // mehr ein, weil er sie nie bestimmt hat. Bis dahin las der vollbild-Zweig die
    // Griffhoehe aus VOLLBILD_SCHLAEGER, wo sie je Blatt zwischen 8 und 45 streut: die
    // Stange hing damit an einer Groesse, die mit der Koerperhoehe nichts zu tun hat.
    //
    // Die x-Achse bleibt unveraendert die Koerpermittelachse (`x`), aus dem Grund, der
    // direkt darueber steht.
    const hantelAnPunkt=(spanne,richtung)=>{
      const prop=DISZIPLIN_PROP.gewichtheben;
      const sp=spanne||HEBEN_KOERPER_STD;
      prop.zeichne(ctx,x,y-46*Z+sp.oben*Z,Z,richtung,u.vizPhase||hebePhase(u),u._vizKg||0,
        (sp.unten-sp.oben)*Z);
    };
    // KOERPERSPANNE EINES VOLLBILD-BLATTES, gemessen statt tabelliert — dasselbe Prinzip und
    // dieselbe Begruendung wie bei hoehenKorrektur() oben ("GEMESSEN STATT TABELLIERT. Eine
    // generierte Tabelle waere die zweite Kopie derselben Wahrheit"), nur am BLATT statt an
    // der fertig gezeichneten Figur: ein Alpha-Durchlauf ueber die ganze Zeile (alle Spalten
    // des Gehzyklus, damit eine einzelne Streckpose die Spanne nicht verzerrt), einmal je
    // Blatt+Zeile, danach im Zwischenspeicher.
    //
    // AM BLATT, NICHT AN DER FIGUR: zeichneSprite() ruft sich sonst selbst auf (so wie
    // hoehenKorrektur() es tut) — hier gaebe es dadurch eine Rekursion ueber hantelAnPunkt.
    // Das Blatt reicht auch voellig: drawImage() skaliert JEDE Zelle unabhaengig von ihrer
    // nativen Groesse immer auf dh=64*Z (s. dort), die Zellspanne ist also direkt die Spanne
    // im 64er-Rahmen, sobald man sie mit 64/spec.ch umrechnet.
    //
    // Bei jedem Fehlschlag (Bild noch nicht geladen, getImageData nicht erlaubt, Blatt ganz
    // transparent) bleibt der Wert null und der Aufrufer faellt auf HEBEN_KOERPER_STD
    // zurueck — also genau auf das Verhalten vor dieser Aenderung.
    const blattSpanne=(im,spec,reihe)=>{
      const k=spec.key+"#"+reihe;
      if(blattSpanneSpeicher.has(k))return blattSpanneSpeicher.get(k);
      let sp=null;
      try{
        // Auf die echten Bildmasse begrenzt: ein Blatt, das schmaler/flacher ist als
        // cols*cw bzw. (reihe+1)*ch, wuerde sonst ueber den Rand hinaus gelesen und
        // lieferte eine zu grosse (weil leere) Spanne.
        const bw=Math.min(spec.cw*spec.cols, im.width);
        const bh=Math.min(spec.ch, im.height-reihe*spec.ch);
        if(bw<=0||bh<=8)throw new Error("Blattmasse passen nicht");
        const c=document.createElement("canvas"); c.width=bw; c.height=bh;
        const cx=c.getContext("2d"); cx.imageSmoothingEnabled=false;
        cx.drawImage(im,0,reihe*spec.ch,bw,bh,0,0,bw,bh);
        const px=cx.getImageData(0,0,bw,bh).data;
        let oben=null,unten=null;
        for(let yy=0;yy<bh;yy++)for(let xx=0;xx<bw;xx++)
          if(px[(yy*bw+xx)*4+3]>16){ if(oben==null)oben=yy; unten=yy; break; }
        // Mindesthoehe 8 Zellen wie bei hoehenKorrektur — ein fast leeres Blatt soll die
        // Hantel nicht auf einen Punkt zusammenziehen.
        if(oben!=null&&unten-oben+1>8)
          sp={oben:oben*64/spec.ch, unten:(unten+1)*64/spec.ch};
      }catch(e){}
      blattSpanneSpeicher.set(k,sp);
      return sp;
    };
    // Element-/Aura-Effekte (25.08., urspruenglich nur Feuer fuer Gram/Lava Golem, Chris:
    // "Gram hat sowas Feuriges am Kopf" / "Lava Golem ist ja komplett aus Lava" — 25.08.,
    // zweite Runde, Chris: "Kannst du mehr an solchen Effekten raussuchen fuer Feuer, Eis,
    // Magie, lila Effekte usw, dann koennen wir die Charaktere damit noch besser
    // customizen."). b.effekt ist entweder undefined (kein Effekt) oder {typ, pos}:
    //   typ  — Schluessel in EFFEKT_ARTEN unten (welche Farbpalette/Bewegungsmuster).
    //   pos  — "kopf" (ueber dem Kopf, s. ganz unten in dieser Funktion) oder "koerper"
    //          (ueber den ganzen Umriss, s. sowohl im vollbild-Zweig als auch am Ende fuer
    //          normale Sprites). pos ist eine reine Zeichen-Positionsfrage (wie die Figur
    //          gebaut ist), typ die eigentliche "Customization" — eine spaetere Auswahl-UI
    //          muesste nur typ (und ggf. pos) im BAU-Eintrag setzen, s. Kommentar bei
    //          EFFEKT_ARTEN.
    //
    // Rein prozedural wie beim urspruenglichen Glut-Effekt, fuer alle Typen DIESELBE
    // Zeichenroutine (zeichnePartikelEffekt): eine feste, kleine Zahl Partikel, deren
    // Position/Groesse/Alpha allein aus t (Simulationszeit) und u.id (Phasen-Offset je
    // Figur, gegen Synchron-Pulsieren) berechnet wird — wie beim Dribbel-Bounce
    // (BK_DRIBBEL_*, s. dort) kein Partikel-Array und kein Neuaufbau pro Frame, nur ein
    // paar billige Sinus-Formen ohne Schatten-/Blur-Filter. Bewusst dezent (Chris' Wort zum
    // Feuer-Vorbild: "ein leichtes Brennen"), kein Vollbild-Feuerwerk, fuer keinen Typ.
    const EFFEKT_ARTEN={
      // Feuer/Glut (Gram: Bildbefund "gehoernter, BRENNENDER Kopf"; Lava Golem/Terradon:
      // beide Vollbild-Lavakolosse laut Bildbefund "aus geschmolzenem Lavagestein" bzw.
      // "geborstene Magmahaut mit gluehenden Rissen") — aufsteigende, flackernde Gluttupfen.
      // Unveraendert gegenueber der ersten Fassung (frueher GLUT_FARBEN/zeichneGlut).
      feuer:{farben:["#ff8c1a","#ffcf40","#ff4d1a"],modus:"aufsteigend"},
      // Eis/Frost (Krolach: "Steinerner Elementarkoloss aus Fels, Wasserfaellen und EIS,
      // orange und blaue Kristalle im Rumpf eingelassen"; Clara: "Eiskoenigin ... haelt eine
      // leuchtend blaue Eiskugel ... Frostkristalle und Eiswaende im Hintergrund") —
      // hellblau/weiss, treibt LANGSAM und seitlich statt aufzusteigen, kein Flackern
      // (Eis lodert nicht) und keine Kreise, sondern kleine Rauten als Kristallfacetten.
      frost:{farben:["#bfe9ff","#eaffff","#8fd6ff"],modus:"schwebend"},
      // Magie/Arkan (Starflame: "elfische Zauberin, schwarz-goldene Robe, Kristallstab,
      // goldene STERNZEICHEN-RINGE, Sternenhimmel") — violett/pink/gold, kein weicher
      // Kreispuls wie Feuer/Eis, sondern ein kurzer, harter Alpha-Spike samt kleinem
      // Kreuz-"Funken" — das haerteste, "funkelndste" der vier Bewegungsmuster.
      arkan:{farben:["#c86bff","#ff8ce0","#ffd76b"],modus:"funkelnd"},
      // Void/Schatten, lila (Krag'Zul: "Riesiger Koloss aus Kristallschollen, VIOLETTE
      // ENERGIE in Brust und Rissen") — dunkles Lila, wabernder Rauch statt aufsteigender
      // Glut: groessere, weichere Wisps, die langsam um die Figur kreisen statt zu steigen.
      void:{farben:["#7b2fd6","#2a0845","#4b1a75"],modus:"wabernd"},
      // Void/Schatten, rot (Nocture: "Formlose, rauchig-klauenartige Schattengestalt mit
      // ROTGLUEHENDER Energie im Inneren") — dieselbe wabernde Rauch-Bewegung wie "void",
      // aber eigene Farbvariante, weil das Bild ausdruecklich KEIN Lila zeigt, sondern Rot.
      voidRot:{farben:["#ff3b1a","#3a0a05","#8a1f0a"],modus:"wabernd"},
      // Heilig/Goldglanz (26.08., Ausbau ueber die vier Grundtypen hinaus, Chris' Auftrag:
      // "was/wie du Charakteren so Effekte zuweisen kannst, um sie ... ans Original
      // ranzubekommen" — Bildbefund nennt bei mehreren Paladinen ausdruecklich einen
      // Heiligenschein: Elyon "Heiligenschein"; Enforcer "Heiligenschein, Kreuzsymbol";
      // Inefinna gleich zweimal "goldenem Strahlenkranz-Diadem" bzw. "goldenem
      // Strahlenkranz" — ein eigenes Bildmotiv, das keiner der vier Elementfarben
      // entspricht) — warmes Gold/Weiss, kein Flackern/Wabern/Funken wie bei den anderen
      // vier, sondern "strahlend": ein ruhig atmender Ring statt wandernder Partikel,
      // s. eigener modus-Zweig unten.
      heilig:{farben:["#ffe9a8","#fff6dd","#ffcf6b"],modus:"strahlend"},
      // Pilz (01.09., Shroomgator: Bildbefund "komplett bewachsen mit Moos und roten,
      // weissgepunkteten Fliegenpilzen, mehrere Pilzhuete auf dem Ruecken/Kopf") — anders
      // als die fuenf Elementeffekte oben KEINE schwebende/aufsteigende Partikelwolke
      // (Pilze fliegen nicht), sondern FESTE kleine Punkte nahe topY mit nur einem
      // leichten Wippen, s. eigener modus-Zweig "pilzhuete" unten. Fuenf Toene statt drei,
      // damit auf dem breiten Krokodil-Ruecken mehr als nur drei Huete sitzen (Portrait
      // zeigt deutlich mehr als drei).
      pilz:{farben:["#b71c1c","#c62828","#d32f2f","#e53935","#ef5350"],modus:"pilzhuete"},
      // Giftgas (04.09., Bloater-Bildbefund: "gruen-giftiger Rauch/Nebel, der vom Koerper
      // aufsteigt" — Nice-to-have laut Auftrag, NICHT der Hauptbefund, deshalb bewusst nur
      // eine neue Farbtabelle statt einer eigenen Bewegungsformel: "wabernd" (Void-Modus,
      // s. oben) passt schon fast — traeger, wolkiger Rauch statt aufsteigender Flammen-
      // Tupfen (Feuer) oder treibender Kristalle (Frost) — nur in Gruen statt Lila/Rot.
      gift:{farben:["#2e7d32","#66bb6a","#1b3a1e"],modus:"wabernd"},
    };
    // Eine Zeichenfunktion fuer alle Arten — nur die Bewegungsformel (modus) unterscheidet
    // sich je Art, keine Kopie der ganzen Funktion pro Element (Chris' Auftrag: "nicht fuer
    // jeden Effekttyp eine komplette Kopie").
    const zeichnePartikelEffekt=(cx,topY,bottomY,streuung,art)=>{
      const cfg=EFFEKT_ARTEN[art]; if(!cfg)return;
      const {farben,modus}=cfg;
      const spanne=bottomY-topY, n=farben.length;
      for(let i=0;i<n;i++){
        if(modus==="aufsteigend"){
          // Feuer: schneller Umlauf, steigt auf, flackert (Original-zeichneGlut-Formel).
          const phase=t*1.1+u.id*1.7+i*2.4;
          const lauf=(phase%1.6)/1.6; // 0..1, ein Umlauf alle 1.6s, je Partikel phasenversetzt
          const basisY=bottomY-(i/n)*spanne;
          const px=cx+Math.sin(phase*2.3+i)*streuung;
          const py=basisY-lauf*spanne*0.5;
          const alpha=0.55*(1-lauf);
          if(alpha<=0.02)continue;
          const rad=1.3+Math.sin(phase*5)*0.4;
          ctx.globalAlpha=alpha;ctx.fillStyle=farben[i];
          ctx.beginPath();ctx.arc(px,py,rad,0,Math.PI*2);ctx.fill();
        }else if(modus==="schwebend"){
          // Frost: deutlich langsamer als Feuer, treibt seitlich statt zu steigen, sanft
          // an-/abschwellende Alpha statt hartem Ausblenden, Raute statt Kreis (Kristall).
          const phase=t*0.5+u.id*1.3+i*2.1;
          const lauf=(phase%3.2)/3.2;
          const basisY=topY+(i/n)*spanne;
          const px=cx+Math.sin(phase*0.9+i)*streuung*1.4;
          const py=basisY+Math.sin(phase*1.7)*spanne*0.15;
          const alpha=0.5*Math.sin(lauf*Math.PI);
          if(alpha<=0.02)continue;
          const rad=1.1+Math.sin(phase*2)*0.3;
          ctx.globalAlpha=Math.max(0,alpha);ctx.fillStyle=farben[i];
          ctx.beginPath();
          ctx.moveTo(px,py-rad);ctx.lineTo(px+rad,py);ctx.lineTo(px,py+rad);ctx.lineTo(px-rad,py);
          ctx.closePath();ctx.fill();
        }else if(modus==="funkelnd"){
          // Arkan: kurzer, haeufiger Blitz-Takt statt weichem Puls, Kreuz-Funke statt Kreis.
          const phase=t*1.6+u.id*2.1+i*1.9;
          const lauf=phase%1.0;
          const basisY=bottomY-(i/n)*spanne;
          const px=cx+Math.sin(phase*3.1+i)*streuung;
          const py=basisY+Math.cos(phase*2.6)*spanne*0.25;
          const spike=Math.pow(Math.max(0,Math.sin(lauf*Math.PI)),6);
          const alpha=0.7*spike;
          if(alpha<=0.02)continue;
          const rad=1.6*spike+0.4;
          ctx.globalAlpha=alpha;ctx.strokeStyle=farben[i];ctx.lineWidth=0.8;
          ctx.beginPath();ctx.moveTo(px-rad,py);ctx.lineTo(px+rad,py);
          ctx.moveTo(px,py-rad);ctx.lineTo(px,py+rad);ctx.stroke();
          ctx.fillStyle=farben[i];
          ctx.beginPath();ctx.arc(px,py,rad*0.35,0,Math.PI*2);ctx.fill();
        }else if(modus==="wabernd"){
          // Void: sehr langsam, groessere/weichere Wisps statt kleiner Funken, kreist um
          // die Figur statt aufzusteigen oder zu driften (Rauch waelzt sich, er springt nicht).
          const phase=t*0.35+u.id*1.1+i*2.7;
          const basisY=topY+(i/n)*spanne+spanne*0.5;
          const px=cx+Math.sin(phase)*streuung*1.8+Math.sin(phase*1.9+i)*streuung*0.6;
          const py=basisY+Math.cos(phase*1.3)*spanne*0.35;
          const alpha=0.32+0.18*Math.sin(phase*1.1+i);
          if(alpha<=0.02)continue;
          const rad=2.4+Math.sin(phase*0.8+i)*0.8;
          ctx.globalAlpha=Math.max(0,alpha);ctx.fillStyle=farben[i];
          ctx.beginPath();ctx.arc(px,py,rad,0,Math.PI*2);ctx.fill();
        }else if(modus==="strahlend"){
          // Heilig: EIN ruhig pulsierender Ring statt wandernder/aufsteigender
          // Partikel — ein Heiligenschein schwebt fest ueber dem Kopf, er treibt nicht
          // seitlich (Frost) und flackert nicht (Feuer). i unterscheidet nur Ringdicke/
          // -helligkeit (aussen blass -> innen hell, wie beim Riss-Glow), nicht die
          // Position: alle drei Ringe liegen auf derselben Hoehe knapp ueber dem Kopf.
          // ringY haengt an bottomY (der HAUPTKOPF-nahen Kante des Bands), nicht topY:
          // topY ist beim Default-Band [56,34] bewusst weit oberhalb des Kopfes (Raum fuer
          // aufsteigende/schwebende Partikel bei Feuer/Frost/Arkan) und liegt bei einem
          // 64px-Sprite ausserhalb des Canvas — ein Ring dort waere unsichtbar
          // (renderProbe-Fund). bottomY sitzt dagegen direkt an der Kopfoberkante.
          const phase=t*0.55+u.id*1.4+i*1.7;
          const puls=0.5+0.5*Math.sin(phase);
          const ringY=bottomY-spanne*0.1;
          const ringR=streuung*(0.85+0.18*i);
          const alpha=(0.24+0.18*puls)*(1-i*0.22);
          if(alpha<=0.02)continue;
          ctx.globalAlpha=alpha;ctx.strokeStyle=farben[i];ctx.lineWidth=1.6-i*0.35;
          ctx.beginPath();ctx.ellipse(cx,ringY,ringR,ringR*0.32,0,0,Math.PI*2);ctx.stroke();
        }else if(modus==="pilzhuete"){
          // Shroomgator: kleine rote Fliegenpilz-Huete, FEST sitzend statt aufzusteigen/zu
          // schweben/zu funkeln wie die Elementeffekte — Pilze bewegen sich nicht, nur ein
          // leichtes Idle-Wippen (Analogie zum Ganges des Kaempfers). Ueber i in EINEM
          // deterministischen Pseudo-Zufallsraster in X UND Y ueber die ganze uebergebene
          // Flaeche verteilt (Chris' Korrektur 01.09.: "die Pilze auf ihm verteilt" — vorher
          // lagen alle fuenf in EINER Zeile nahe topY, das deckte nur ein schmales Band ab
          // statt der ganzen Ruecken-/Koerperflaeche). Aus u.id+i statt Math.random(), sonst
          // "wandern" die Pilze jeden Frame neu.
          const zx=Math.sin(u.id*7.3+i*12.9)*0.5+0.5, zy=Math.sin(u.id*4.1+i*9.7+3.3)*0.5+0.5;
          const phase=t*0.8+u.id*1.3+i*3.1;
          const wippel=Math.sin(phase)*0.5;
          const px=cx+(zx-0.5)*streuung*2;
          const py=topY+spanne*(0.15+zy*0.65)+wippel;
          // Chris' Fund (01.09.): "sehen aus wie rote Pocken, nicht wie Pilze" — ein
          // einzelner gefuellter Kreis plus EIN weisser Punkt liest sich als Fleck, kein
          // Pilz-Umriss. Jetzt ein echter Stiel (heller Stamm) plus eine breite, flache
          // KAPPE obendrauf mit MEHREREN weissen Tupfen — dieselbe Silhouette wie ein
          // klassischer Fliegenpilz (Amanita muscaria)/das Mario-Pilz-Icon, nicht nur ein
          // eingefaerbter Punkt.
          ctx.globalAlpha=0.95; ctx.fillStyle="#efe6d2";
          ctx.fillRect(px-0.65,py,1.3,2.4);
          ctx.globalAlpha=0.94; ctx.fillStyle=farben[i];
          ctx.beginPath();ctx.ellipse(px,py,2.8,1.8,0,0,Math.PI*2);ctx.fill();
          ctx.globalAlpha=0.9; ctx.fillStyle="#ffffff";
          for(const [tx,ty] of [[-1.3,-0.3],[1.1,-0.5],[0,0.4],[1.6,0.4]]){
            ctx.beginPath();ctx.arc(px+tx,py+ty,0.5,0,Math.PI*2);ctx.fill();
          }
        }
      }
      ctx.globalAlpha=1;
    };
    // Gluehender Riss (25.08., Chris zu Lava Golem: "einen gigantischen Armor erwarten mit
    // Feuereffekten, der so einen leuchtenden Riss oder so auf sich hat" — trifft den
    // Bildbefund direkt: "geborstene Magmahaut und gluehende Risse"). Eigenes Flag
    // b.gluehenderRiss, UNABHAENGIG von b.effekt kombinierbar (beide zusammen bei Lava
    // Golem: der Riss zeichnet die geborstene Haut, die Glut daneben das "brennt noch").
    // Dieselbe Bauart wie zeichnePartikelEffekt: reine Funktion aus u.id, kein Array,
    // kein Neuaufbau. Statt Partikeln ein gezackter Pfad (Zickzack-Linie plus ein kurzer
    // Seitenast), der wie ein Sprung in der Haut wirkt. Glow ohne shadowBlur (teuer, s.
    // Kommentar oben "ohne Schatten-/Blur-Filter"): stattdessen dreimal nachgezeichnet,
    // von breit/blass nach schmal/hell, macht denselben weichen Schein guenstiger.
    // BEWUSST OHNE Zeit-Puls (Chris, live in der Arena, 01.09.: "der Riss taucht nur ab
    // und zu auf, muesste aber permanent sein — Lava Golem hat einen PERMANENTEN Riss,
    // kein Lade-/Auflade-Effekt"). Die erste Fassung modulierte Alpha/Breite ueber
    // Math.sin(t*...) — im Standbild (renderProbe, fester t) sah das aus wie ein
    // gleichmaessiges Gluehen, LIVE (t laeuft) wurde daraus ein Pulsieren, das den Riss
    // zeitweise fast unsichtbar machte. Jetzt feste Werte statt puls-Multiplikator — ein
    // Merkmal der Optik, keine Animation. Zickzack-Form bleibt aus u.id/i abgeleitet
    // (deterministisch je Figur, kein Zeitbezug), macht mehrere gerissene Kaempfer optisch
    // unterschiedlich, ohne dass sich einer davon bewegt/pulsiert.
    const RISS_GLUT=["#ff5b1a","#ffb238","#fff4c2"]; // aussen->innen: dunkler Kern, warmer Schein, heller Kamm
    const zeichneRiss=(cx,topY,bottomY,breite)=>{
      const segs=5, spanne=bottomY-topY, pfad=[];
      for(let i=0;i<=segs;i++){
        const py=topY+spanne*(i/segs);
        const zick=Math.sin(u.id*4.1+i*2.3)*breite*(i===0||i===segs?0.15:0.5);
        pfad.push([cx+zick,py]);
      }
      // Kurzer Seitenast ab ~60% der Laenge — wie ein abzweigender Sprung im Gestein.
      const astStart=pfad[Math.min(segs,Math.round(segs*0.6))];
      const astRicht=(u.id%2===0)?1:-1;
      const astEnde=[astStart[0]+breite*0.85*astRicht, astStart[1]+spanne*0.16];
      const zeichnePfad=(pkt,dicke,farbe,alpha)=>{
        if(alpha<=0.02)return;
        ctx.globalAlpha=alpha;ctx.strokeStyle=farbe;ctx.lineWidth=dicke;
        ctx.lineCap="round";ctx.lineJoin="round";
        ctx.beginPath();
        pkt.forEach(([px,py],i)=>i===0?ctx.moveTo(px,py):ctx.lineTo(px,py));
        ctx.stroke();
      };
      // Weicher Schein zuerst (breit, blass), dann der helle Kamm obenauf (schmal, hell).
      // Feste Alpha-/Dicke-Werte statt puls*X (s. Kommentar oben) — permanent sichtbar,
      // keine Zeit-Modulation mehr.
      zeichnePfad(pfad,6.5,RISS_GLUT[0],0.16);
      zeichnePfad(pfad,3.5,RISS_GLUT[1],0.32);
      zeichnePfad(pfad,1.8,RISS_GLUT[2],0.85);
      zeichnePfad([astStart,astEnde],3,RISS_GLUT[0],0.14);
      zeichnePfad([astStart,astEnde],1.1,RISS_GLUT[1],0.6);
      ctx.globalAlpha=1;
    };
    // Punktueller Gluehkern (01.09., Seraph-11: Portrait "leuchtender oranger Energiekern
    // MITTIG im Brustkorb" — ein FESTER Punkt, nicht ueber den Koerper verteilt wie
    // b.effekt/pos:"koerper" (zeichnePartikelEffekt wandert/streut ueber eine ganze Zone).
    // Gleiche Bauart wie zeichneRiss direkt oben (reine Funktion aus t/u.id, kein Array):
    // drei konzentrische Kreise statt eines Zickzack-Pfads, aussen breit/blass nach innen
    // schmal/hell, Puls in Alpha+Radius. Palette bewusst von EFFEKT_ARTEN.feuer uebernommen
    // (orange/gelb/rotorange trifft den Bildbefund direkt) statt einer eigenen Kopie.
    // b.gluehenderKern:true schaltet ihn ein, unabhaengig von b.effekt kombinierbar — genau
    // wie b.gluehenderRiss bei Lava Golem.
    // farben (16.10., Sprite-Fit 4-Sterne-Batch A, Krolach-Nachtrag): optionaler vierter
    // Parameter, Rueckfall auf die bisherige Feuer-Palette, wenn weggelassen — ALLE
    // bestehenden Aufrufe (b.gluehenderKern, b.energiekern) bleiben dadurch unveraendert.
    // Grund s. b.edelsteine weiter unten: Krolachs fehlende "mehrere leuchtende, im
    // Kristallkoerper eingebettete Edelstein-Lichter" (Bildbefund) brauchen MEHRERE, bunt
    // gemischte Kernpunkte statt eines einzelnen orangen Feuer-Kerns — dieselbe Funktion,
    // nur mehrfach mit verschiedener Palette/Position aufgerufen statt kopiert.
    const zeichneKern=(cx,cy,radius,farbenParam)=>{
      const puls=0.55+0.45*Math.sin(t*2.0+u.id*1.7);
      const farben=farbenParam||EFFEKT_ARTEN.feuer.farben;
      ctx.globalAlpha=puls*0.22;ctx.fillStyle=farben[0];
      ctx.beginPath();ctx.arc(cx,cy,radius*(1.6+puls*0.3),0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=puls*0.5;ctx.fillStyle=farben[1];
      ctx.beginPath();ctx.arc(cx,cy,radius*(1.0+puls*0.2),0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=0.75+0.25*puls;ctx.fillStyle=farben[2];
      ctx.beginPath();ctx.arc(cx,cy,radius*0.55,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=1;
    };
    // Leuchtende Augen (04.09., Krolach: "leuchtende augen in rot" — s. b.energiekern-
    // Kommentar bei BAU/Krolach fuer die volle Herleitung, inkl. warum b.effekt/voidRot das
    // nicht trifft). Zwei feste Punkte statt eines ueber die Silhouette verteilten Feldes —
    // dieselbe Kritik wie bei zeichneKern oben ("nicht ueber den Koerper verteilt"), nur fuer
    // ZWEI Punkte statt einem.
    // ABSICHTLICH OHNE Puls (anders als zeichneKern direkt darueber): derselbe Fund wie bei
    // b.gluehenderRiss (s. Kommentar dort, "der Riss taucht nur ab und zu auf, muesste aber
    // PERMANENT sein") — ein zeitgepulster Dauerzustand liest sich live wie ein Auf-/Abladen,
    // nicht wie ein staendiges Merkmal einer Kreatur. Leuchtende Augen sollen die ganze Zeit
    // leuchten, nicht im Sekundentakt an-/abschwellen. Feste Alpha-Werte statt puls*X, sonst
    // wie zeichneKern gebaut: drei konzentrische Kreise je Auge, aussen breit/blass (weicher
    // Schein) nach innen schmal/hell (heller Kern) — RGB-Rot/Orange/Warmweiss statt der drei
    // Feuer-Toene, damit die Augen sich sichtbar von einem etwaigen Feuer-b.effekt absetzen.
    const zeichneAugen=(cx,cy,abstand,radius)=>{
      const farben=["#ff2a1a","#ff7a4a","#fff0da"];
      for(const seite of [-1,1]){
        const ex=cx+seite*abstand;
        ctx.globalAlpha=0.35;ctx.fillStyle=farben[0];
        ctx.beginPath();ctx.arc(ex,cy,radius*1.8,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=0.75;ctx.fillStyle=farben[1];
        ctx.beginPath();ctx.arc(ex,cy,radius*1.05,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=1;ctx.fillStyle=farben[2];
        ctx.beginPath();ctx.arc(ex,cy,radius*0.5,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
    };
    // ALARM-BILDSCHIRMKOPF (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund "Riesiger
    // Kampfroboter mit rot leuchtendem Sirenenkopf und der Aufschrift ALARM" (s. BAU-
    // Kommentar bei Alarm, public/portraits/alarm.jpg) — b.vollbild:"roboter"
    // (roboter_walk.png) traegt nativ nur einen schmalen roten Augenstreifen im Kopfblock
    // (per Pixel-Scan nachgemessen: rote Pixel bei nativ y=8..10, x zentriert ~31,5 der
    // 64x64-Zelle in der Front-Reihe — genau der "schmale Augenstreifen" aus der Bewertung),
    // kein rundes Bildschirm-Element und keine Schrift. Dieselbe Lage wie Kamera/Zwiebel/
    // Becher/Kuchen oben: kein Sprite im Baukasten zeigt ein rundes Text-Display, also rein
    // aus Formen. Umrechnung Zelle->Bildschirm wie bei Krolachs Augen (s. zeichneAugen-
    // Kommentar/b.energiekern bei BAU/Krolach): Bildmitte liegt bei y-46*Z, nativ y=9 (Mitte
    // des Augenstreifens) ergibt also y-37*Z — der Aufrufer unten liefert genau das.
    // "ALARM" als echter Canvas-Text statt Formen (einziges Mal im Baukasten) — bei 64px
    // nicht einzeln lesbar, liest sich aber als helle Schrift-Textur auf rotem Rund-Display,
    // naeher am Bildbefund als gar keine Schrift (Grundsatz "unvollstaendige Naeherung
    // schlaegt immer keinen Fix").
    const zeichneAlarmKopf=(cctx,cx,cy,s)=>{
      const r=9*s;
      const puls=0.7+0.3*Math.sin(t*1.6+u.id*1.3);
      cctx.beginPath();cctx.arc(cx,cy,r*1.2,0,Math.PI*2);
      cctx.fillStyle="#1a1a1e";cctx.fill();
      const grad=cctx.createRadialGradient(cx,cy,0,cx,cy,r);
      grad.addColorStop(0,"#ff6a4a");grad.addColorStop(0.55,"#c8241e");grad.addColorStop(1,"#4a0c0a");
      cctx.globalAlpha=0.65+0.35*puls;
      cctx.beginPath();cctx.arc(cx,cy,r,0,Math.PI*2);cctx.fillStyle=grad;cctx.fill();
      cctx.globalAlpha=1;
      cctx.lineWidth=Math.max(0.8,0.9*s);cctx.strokeStyle="#55555e";cctx.stroke();
      cctx.fillStyle="#fff4e0";
      cctx.font="bold "+Math.max(3,3.4*s)+"px monospace";
      cctx.textAlign="center";cctx.textBaseline="middle";
      cctx.fillText("ALARM",cx,cy+0.2*s);
    };
    // GOLEM-HOERNER (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund Lava Golem zeigt
    // deutliche, gebogene Daemonenhoerner am Kopf (s. BAU-Kommentar bei Lava Golem,
    // public/portraits/lava-golem.jpg) — golem_walk.png (b.vollbild:"golem", gemeinsames
    // Blatt mit Krolach/Vorrak/Krag'Zul) traegt KEINE Hoerner, und b.hoerner (die normale
    // Helm-Ebene fuer kopf-basierte Figuren) wird im vollbild-Zweig bislang nirgends
    // gelesen (kein Sprite-Layer passt auf ein Fremdblatt). Dieselbe Requisiten-Bauart wie
    // zeichneAugen/zeichneKern oben: zwei feste, gespiegelte Formen am selben Kopfansatz-
    // Punkt (y-36*Z, s. Kommentar bei b.energiekern/zeichneAugen fuer die Pixel-Vermessung
    // von golem_walk.png), damit sie automatisch bei JEDER golem-Vollbild-Figur mit
    // b.hoerner:true passen, nicht nur bei Lava Golem.
    const zeichneGolemHoerner=(cctx,cx,cy,s)=>{
      cctx.fillStyle="#2a1310";
      for(const seite of [-1,1]){
        const bx=cx+seite*3.6*s, by=cy-1*s;
        cctx.beginPath();
        cctx.moveTo(bx,by);
        cctx.quadraticCurveTo(bx+seite*4.2*s,by-5.5*s,bx+seite*2.6*s,by-9.5*s);
        cctx.quadraticCurveTo(bx+seite*1.6*s,by-5*s,bx-seite*0.6*s,by);
        cctx.closePath();cctx.fill();
        cctx.strokeStyle="#5a2a1c";cctx.lineWidth=Math.max(0.5,0.45*s);cctx.stroke();
      }
    };
    // Seraph-11: mechanischer Reiher-/Kranich-KOERPER, rein prozedural aus Formen gebaut
    // (01.09., Chris' Fund: "das ist jetzt nur noch ein Licht [der Gluehkern], braucht aber
    // noch den Body — du wolltest doch einen Kranich oder Reiher finden dafuer"). Recherche
    // (WebSearch/WebFetch, opengameart.org + itch.io) ergab: KEIN frei lizenziertes 2D-Sprite
    // trifft Silhouette (langer Hals/lange Beine) UND Mehrrichtungs-Gehzyklus zugleich —
    // "Prehistoric Bird" (OGA, CC0) trifft die Form, hat aber nur 3 Frames einer Ansicht;
    // "Cranepack" (itch.io) trifft beides perfekt, ist aber kostenpflichtig mit eigener
    // Nicht-Standard-Lizenz (kein CC0/CC-BY-Aequivalent) — faellt nach unserer eigenen
    // Lizenzvorgabe raus. Deshalb wie Vigils Kamera-Kopf (zeichneKameraKopf): kein Sprite,
    // sondern reine Formen — bei einer Sci-Fi-Kreatur ohnehin naeher an "mechanisch" als
    // ein nachgezeichnetes Federkleid. b.reiherMech:true statt b.vollbild. Gibt die
    // Kopfposition zurueck, damit b.gluehenderKern (der Energiekern/das Auge) direkt am
    // Kopf andockt statt an einem geschaetzten Fixpunkt.
    const zeichneReiherMech=(cx,cy,s,r0)=>{
      const dunkel="#202327", mittel="#3f4550", hell="#5b6470";
      const blick=r0===3?1:r0===1?-1:0; // Schnabelrichtung: rechts/links, Front+Ruecken mittig
      const phase=t*3+u.id*1.7;
      const schritt=(u.down?0:Math.sin(phase))*3*s;
      // Beine: zwei duenne Staken mit Fuss, leichter Schrittversatz — dasselbe Prinzip wie
      // jeder andere Lauf-Zyklus hier (Sinus aus t/u.id, kein Sprite-Frame).
      ctx.strokeStyle=dunkel; ctx.lineWidth=1.6*s; ctx.lineCap="round";
      for(const bseite of [-1,1]){
        const bx=cx+bseite*3*s, byTop=cy+5*s, versatz=bseite*schritt*0.5, byBot=cy+19*s;
        ctx.beginPath();ctx.moveTo(bx,byTop);ctx.lineTo(bx+versatz,byBot);ctx.stroke();
        ctx.fillStyle=dunkel;
        ctx.beginPath();ctx.ellipse(bx+versatz+bseite*1.6*s,byBot,2*s,1*s,0,0,Math.PI*2);ctx.fill();
      }
      // Rumpf: liegendes Oval mit hellerem Ruecken-Glanzlicht.
      ctx.fillStyle=mittel;
      ctx.beginPath();ctx.ellipse(cx,cy+1*s,9*s,6*s,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=hell;
      ctx.beginPath();ctx.ellipse(cx-1.5*s,cy-1.5*s,6*s,3.2*s,0,0,Math.PI*2);ctx.fill();
      // Hals: S-Kurve aus dem Rumpf, in Blickrichtung geneigt (Front/Ruecken fast senkrecht).
      const halsX0=cx+blick*2*s, halsY0=cy-3*s;
      const halsXm=cx+blick*7*s, halsYm=cy-11*s;
      const kopfX=cx+blick*8*s, kopfY=cy-17*s;
      ctx.strokeStyle=mittel; ctx.lineWidth=3*s; ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(halsX0,halsY0);ctx.quadraticCurveTo(halsXm,halsYm,kopfX,kopfY);ctx.stroke();
      // Kopf plus langer spitzer Schnabel (im Profil zur Seite, in Front-/Ruecken-Ansicht
      // kurz nach unten) — derselbe spitzschnaeblige Reiher-Umriss aus dem Portrait, jetzt
      // nachgezeichnet statt uebernommen (s. Kommentar oben).
      ctx.fillStyle=mittel;
      ctx.beginPath();ctx.ellipse(kopfX,kopfY,2.6*s,2.2*s,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=dunkel;
      ctx.beginPath();
      if(blick!==0){
        ctx.moveTo(kopfX+blick*2*s,kopfY-0.9*s);
        ctx.lineTo(kopfX+blick*8.5*s,kopfY);
        ctx.lineTo(kopfX+blick*2*s,kopfY+0.9*s);
      }else{
        ctx.moveTo(kopfX-1*s,kopfY+1.8*s);
        ctx.lineTo(kopfX,kopfY+5.5*s);
        ctx.lineTo(kopfX+1*s,kopfY+1.8*s);
      }
      ctx.closePath();ctx.fill();
      return {kopfX,kopfY};
    };
    if(b.reiherMech){
      const r0=blickAus(u);
      const kopf=zeichneReiherMech(x,y,Z,r0);
      // Schlaeger quer im Schnabel (02.09.) — die Kopfposition kommt direkt aus
      // zeichneReiherMech() zurueck, ist also fuer JEDES Bild bereits die echte,
      // gerade gezeichnete Position und keine separat gemessene/geschaetzte Zahl.
      if(feldspiel&&istHockey()&&!u.down)zeichneHockeyschlaeger(ctx,kopf.kopfX,kopf.kopfY,Z,r0,"quer");
      // HANTEL (13.09., s. hantelAnPunkt oben) — NICHT am Kopf/Schnabel wie der Schlaeger:
      // eine Hantel haengt am Rumpf, und die HEBEN_PHASEN-Abstaende sind vom Rumpfanker aus
      // gerechnet, nicht vom Kopf. Der Reiher-Mech wird rein prozedural gezeichnet (kein
      // Blatt, s. zeichneReiherMech direkt oberhalb), seine Masse stehen deshalb im Code
      // statt in einem Pixelscan: Rumpf-Oval bei cy+1*Z, Beine bis cy+19*Z (Fuss), Kopf bei
      // cy-17*Z (Scheitel also ~cy-19*Z). Das ergibt eine Koerperhoehe von ~39 Zellen mit
      // 0,40 davon — derselbe relative Griffpunkt, den HEBEN_HAND beim Standardkoerper hat —
      // bei cy-3*Z, in der Zellschreibweise dieser Datei also y:43.
      //
      // KORREKTUR (zweite Runde 13.09., Review-Fund): der relative Griffpunkt stimmte, die
      // daran haengenden ABSOLUTEN Abstaende aus HEBEN_PHASEN nicht — die sind an einem
      // 51 Zellen hohen Standardkoerper kalibriert, dieser hier ist 38 Zellen hoch. Gemessen
      // lag die Ruhestange dadurch 2 Zellen UNTER der Sohle und die Ueberkopfstange
      // 11 Zellen ueber dem Scheitel. Statt des Punktes geht jetzt die SPANNE hinein:
      // cy ist Zelle 46 (Ankerzeile dieser Datei), Scheitel also 46-19=27, Sohle 46+19=65.
      // Die Zahlen stehen weiterhin im Code statt in einem Pixelscan, weil zeichneReiherMech
      // direkt darueber genau diese beiden Grenzen zeichnet — hier ist die Quelle der
      // Wahrheit der Code selbst, nicht ein Blatt.
      if(feldspiel&&istHeben()&&!u.down)hantelAnPunkt({oben:27,unten:65},r0);
      // MIKROFON FUER REIHERMECH-SAENGER (PR S2, bekannter Vollbild-Fallstrick, Konzept
      // "Zwei bekannte Fallstricke"): derselbe fruehe `return;` unten liesse eine ueber
      // b.reiherMech gezeichnete Gesang-Performance (Seraph-11 im heutigen Demokader) ganz
      // ohne Requisite -- dasselbe Muster wie die Hantel-/Hockeyschlaeger-Nachbesserung
      // direkt oberhalb, hier fuer die neue Mikrofon-Requisite. Anker am Kopf/Schnabel
      // (kopf.kopfX/kopf.kopfY, s. zeichneReiherMech oben), leicht versetzt statt exakt am
      // Schnabel, damit sich Mikrofon und Schnabel nicht ueberdecken.
      if(u.vizMikro&&!u.down){
        const prop=DISZIPLIN_PROP.showcase;
        prop.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,(u.lunge>0)?"canto":"ruhend");
      }
      // SCHACHUHR/SCHLAEGER/DEGEN FUER REIHERMECH (A0.1, 19.09.): derselbe fruehe `return;`
      // liesse eine ueber b.reiherMech gezeichnete Speed-Schach-/Tennis-/Fechten-Teilnahme
      // (Seraph-11 im heutigen Demokader) ganz ohne Requisite -- dasselbe Muster wie Hantel/
      // Hockeyschlaeger/Mikrofon oben, hier fuer die drei Requisiten, die bisher NUR im
      // Normalpfad standen (`:4090 ff.`, s. dortiger Kommentar). Anker wie beim Mikrofon am
      // Kopf/Schnabel (kopf.kopfX/kopf.kopfY) statt an einer Hand -- der Reiher-Mech hat
      // keine, s. Kommentar bei zeichneReiherMech oben ("rein prozedural aus Formen") -- ein
      // stehender Performer haelt seine Requisite deshalb naeher am Kopf, dieselbe
      // Vereinfachung wie beim Mikrofon direkt oberhalb, nicht eine dritte, eigens vermessene
      // Anker-Tabelle fuer einen einzigen Kader-Eintrag.
      if(feldspiel&&istSchach()&&!u.down){
        const prop=DISZIPLIN_PROP["speed-schach"];
        prop.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,(u.vizUhrSchlagT>0)?"schlag":"ruhend");
      }
      if(feldspiel&&istTennis()&&!u.down&&!tennisSchlaegerAus){
        const prop=DISZIPLIN_PROP.tennis;
        // M2 (Feinschliff 21-09): liest stepTennis()s vizSchlagPhase ueber tennisSchlagAktiv()
        // statt u.lunge direkt (Vorbild: die Fechten-Zeile direkt darunter liest bereits
        // vizFechtPhase, keine Ableitung aus u.lunge).
        prop.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,tennisSchlagAktiv(u)?"schlag":"ruhend");
      }
      if(feldspiel&&istFechten()&&!u.down){
        const prop=DISZIPLIN_PROP.fechten;
        prop.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,u.vizFechtPhase||"engarde");
      }
      // SHOWCASE-KAMPFKUNST/-SCHUETZENKUNST-WAFFE (A0.1, s. NAHKAMPF_WAFFEN/
      // zeichneShowcaseBogen/DISZIPLIN_PROP.kampfkunst-schuetzenkunst oben fuer die
      // vollstaendige Begruendung). Heute inert (kein reiherMech-Eintrag traegt `waffe`,
      // s. dortiger Kommentar) -- hier trotzdem geschlossen, damit ein spaeter ergaenztes
      // `waffe`-Feld nicht denselben Fehler reproduziert.
      if(u.vizWaffe&&!u.down){
        if(NAHKAMPF_WAFFEN.includes(u.vizWaffe)){
          DISZIPLIN_PROP.kampfkunst.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,(u.lunge>0)?"ausfall":"engarde");
        }else{
          DISZIPLIN_PROP.schuetzenkunst.zeichne(ctx,kopf.kopfX+7*Z,kopf.kopfY+5*Z,Z,r0,(u.lunge>0)?"schuss":"ruhend");
        }
      }
      // ELEMENT-/AURA-EFFEKT FUER REIHERMECH (A0.1): derselbe fruehe `return;` liesse ein
      // spaeter ergaenztes b.effekt/u.vizEffekt (Zaubershow-Act, s. Kommentar bei EFFEKT_ARTEN
      // oben) unsichtbar bleiben -- heute inert (Seraph-11 traegt kein b.effekt, kein anderer
      // reiherMech-Eintrag existiert), aus demselben Grund wie die Waffe direkt oberhalb
      // trotzdem geschlossen. "koerper" ueber den Rumpf gespannt (Scheitel/Sohle wie bei der
      // Hantel-Spanne oben, cy-19*Z..cy+19*Z), "kopf" am Schnabelansatz (kopf.kopfY).
      const effUR=u.vizEffekt||b.effekt;
      if(effUR&&!u.down){
        if(effUR.pos==="kopf"){
          zeichnePartikelEffekt(kopf.kopfX,kopf.kopfY-6*Z,kopf.kopfY+6*Z,(effUR.streuung!=null?effUR.streuung:6)*Z,effUR.typ);
        }else if(effUR.pos==="koerper"){
          zeichnePartikelEffekt(x,y-19*Z,y+19*Z,(effUR.streuung!=null?effUR.streuung:9)*Z,effUR.typ);
        }
      }
      return;
    }
    if(b.vollbild||pixFig){
      const spec=pixFig?null:VOLLBILD[b.vollbild];
      // EIGENES ANGRIFF-/TOD-BLATT (28.10., M-M-Team-Sprite-Integration): vorher kannte
      // jede b.vollbild-Kreatur nur EIN Blatt (den Gehzyklus) und simulierte Angriff/Tod
      // rein ueber die Frame-Auswahl weiter unten (vf) — ein spaeterer Frame des Gehzyklus
      // als "Tod"-Standbild, eine Interpolation Richtung letzter Frame als "Angriff"-Lunge.
      // Neu: ein VOLLBILD-Eintrag kann optional spec.angriff/spec.tod (je ein eigenes
      // {key,cw,ch,cols}, s. mm_*-Eintraege oben) tragen — dann wird fuer den jeweiligen
      // Zustand das ECHTE Blatt gezeichnet statt eines Gehzyklus-Frames. Faellt ein Eintrag
      // ohne diese Felder durch (alle ~65 bestehenden b.vollbild-Kreaturen), bleibt das
      // Verhalten BYTE-IDENTISCH zum alten Code (useSpec===spec, vfModus wie vorher).
      const r0=blickAus(u);
      const istTod=!!u.down, istAngriff=(u.lunge>0&&!u.down);
      const useSpec=pixFig?null:(istTod&&spec.tod)?spec.tod:(istAngriff&&spec.angriff)?spec.angriff:spec;
      const im=pixFig?null:bHolEingefaerbt(useSpec.key,b.vollbildFarbe,b.vollbildFarbeModus,useSpec.ch);
      if(pixFig)zeichnePixelFigur(ctx,u,x,y,Z,pixFig,r0);
      if(im&&im.width){
        const row=vollbildRow(useSpec,r0);
        const vn=useSpec.cols;
        // Math.max(0,...) wie beim Standardkoerper-Bildindex `f` oben (13.09., ausfuehrliche
        // Begruendung und Messwerte dort): fuer u.lunge>0,2 — was Buehne und Feldspiel
        // setzen — wurde der Index negativ und drawImage zeichnete gar nichts. Vollbild-
        // Kreaturen verschwanden dadurch komplett, sichtbar im Gewichtheben-Duell
        // Lava Golem gegen Krag'Zul.
        //
        // Hat useSpec ein eigenes Angriff-/Tod-Blatt (useSpec!==spec), ist vf einfacher:
        // beim Tod-Blatt der letzte Frame (Standbild "am Boden"), beim Angriff-Blatt
        // dieselbe Lunge-Interpolation wie vorher, nur ueber die cols DES ANGRIFF-Blatts
        // statt des Gehzyklus-Blatts. Ohne eigenes Blatt (useSpec===spec) bleibt die
        // Originalformel unveraendert (Gehzyklus-Frame als Tod-/Angriff-Ersatz).
        const vf=istTod
          ? vn-1
          : istAngriff
            ? Math.max(0, Math.min(vn-1, Math.floor((1-u.lunge/0.2)*vn)))
            : Math.floor((((u.vizAniPhase!=null&&isFinite(u.vizAniPhase))?u.vizAniPhase*vn:(t*7+u.id))%vn+vn)%vn);
        // dh/dw UND der Boden-Anker (y-46) skalieren mit Z (s. groesseFaktor oben) — sonst
        // waechst nur die Breite/Hoehe des Bilds, aber die Fuesse rutschen relativ zum
        // Schatten weg (schwebt bei Z<1, versinkt bei Z>1).
        const dh=64*Z, dw=useSpec.cw*(dh/useSpec.ch);
        try{ctx.drawImage(im,vf*useSpec.cw,row*useSpec.ch,useSpec.cw,useSpec.ch,x-dw/2,y-46*Z,dw,dh);}catch(e){}
      }
      // HOCKEYSCHLAEGER (02.09., Folgeauftrag "auch die Golems brauchen einen"): dieselbe
      // Umrechnung Zell-Koordinate->Bildschirm wie beim normalen Zeichenpfad weiter unten
      // (x-32*Z+hp.x*Z / y-46*Z+hp.y*Z) — funktioniert unveraendert, weil der Vollbild-
      // Rahmen IMMER auf dh=64*Z skaliert wird, unabhaengig von der nativen Blattgroesse
      // (s. dw/dh oben). VOLLBILD_SCHLAEGER kennt nicht jeden b.vollbild-Schluessel (z.B.
      // "roboter_braun" ist registriert, aber von keiner Kreatur benutzt) — dann greift gar
      // nichts, statt mit einem falschen Punkt zu zeichnen.
      // Pixel-Figur: Standardkoerper-Hand (HOCKEY_HAND) — die Figur steht auf derselben
      // Fusslinie und Bezugshoehe wie der Baukasten, der Griffpunkt trifft ungefaehr die Hand.
      const griff=pixFig?PIXEL_SCHLAEGER:VOLLBILD_SCHLAEGER[b.vollbild];
      if(griff&&feldspiel&&istHockey()&&!u.down){
        const gp=griff.punkte[r0];
        const pose=griff.modus==="quer"?"quer"
          :(u.schussSeit!=null?hockeySchussPhase(u.schussSeit,u.schussArt).phase:"halten");
        zeichneHockeyschlaeger(ctx,x-32*Z+gp.x*Z,y-46*Z+gp.y*Z,Z,r0,pose);
      }
      // HANTEL (13.09., s. hantelAnPunkt oben). Derselbe Ankerpunkt wie der Schlaeger eine
      // Zeile darueber — VOLLBILD_SCHLAEGER heisst nur nach seinem ersten Nutzer, der
      // Tabellenkopf nennt sich selbst "GRIFFPUNKTE FUER VOLLBILD-/REIHERMECH-KREATUREN"
      // und ist genau das: je Blatt ein per Augenschein am hochskalierten renderProbe-PNG
      // vermessener Koerperpunkt (docs/design/vollbild-schlaeger-griffpunkte.md).
      //
      // ANDERS ALS BEIM SCHLAEGER kein `griff&&`-Vorbehalt: fehlt ein Blatt in der Tabelle,
      // faellt der Anker auf HEBEN_HAND zurueck (prop.hand, der Standardkoerper-Punkt im
      // selben 64er-Rahmen) statt gar nichts zu zeichnen. Beim Schlaeger ist "lieber kein
      // Schlaeger als einer an der falschen Stelle" richtig — ein Hockeyspieler ohne
      // Schlaeger ist unauffaellig. Beim Gewichtheben ist es umgekehrt: ein Heber ohne
      // Hantel stemmt sichtbar Luft, und genau das ist der gemeldete Fehler. Von den
      // 16 tatsaechlich benutzten b.vollbild-Schluesseln fehlt heute nur "singvogel".
      //
      // KORREKTUR (zweite Runde 13.09., Review-Fund): VOLLBILD_SCHLAEGER wird hier gar nicht
      // mehr gelesen. Seine y-Werte streuen ueber die Blaetter von 8 (Inefinnas Blatt) bis
      // 45 (kraken) — als GRIFFhoehe fuer einen einhaendig gefassten Schlaeger richtig, als
      // Aufhaengung fuer eine Hantel aber eine Groesse ohne jeden Bezug zur Koerperhoehe.
      // Gemessen schwebte Inefinnas Ruhestange dadurch auf halber Rumpfhoehe (27,5 Zellen
      // ueber der Sohle) und Tidesprinters 1,5 Zellen UNTER der Sohle, waehrend derselbe
      // Code bei golem (y~33) zufaellig richtig aussah. Statt des Punktes geht jetzt die am
      // Blatt GEMESSENE Koerperspanne hinein (s. blattSpanne oben) — damit haengt die
      // Stangenhoehe an der Koerperhoehe des Blattes und an sonst nichts. Ohne Messung
      // (Bild noch nicht geladen) faellt es auf den Standardkoerper zurueck, wie bisher.
      if(feldspiel&&istHeben()&&!u.down)
        hantelAnPunkt((im&&im.width)?blattSpanne(im,spec,vollbildRow(spec,r0)):null,r0);
      // KUFE FUER VOLLBILD-LAeUFER (Opus-Overseer-Review PR #903, Fund 2): der fruehe
      // `return;` unten liess JEDEN ueber b.vollbild gezeichneten Eiskunstlauf-Teilnehmer
      // (Kreaturen mit einem eigenen Fremdbild statt des LPC-Standardkoerpers, z.B. Lava
      // Golem/Krolach/Vorrak/Krag'Zul/Brightpaw/Tidesprinter — nach Kaderzusammensetzung der
      // HAeUFIGERE Fall, nicht der seltene) ganz ohne Requisite stehen, weil dieser
      // Aufrufzweig vor dem normalen Zeichenpfad (mit dem istEis()-Block dort) endet.
      //
      // ANDERS ALS VOLLBILD_SCHLAEGER (Hand-Position variiert stark je Kreatur/Blatt und
      // wird deshalb je Eintrag per Augenschein/Pixelscan einzeln vermessen, s.
      // docs/design/vollbild-schlaeger-griffpunkte.md): der Fusspunkt braucht KEINE eigene
      // Vermessung je der ueber 65 Vollbild-Kreaturen. Der drawImage()-Aufruf oben skaliert
      // JEDES Blatt unabhaengig von seiner nativen Groesse IMMER auf dh=64*Z, mit dem
      // Bodenkontakt/Schatten am unteren Rahmenrand (derselbe Kommentar "Boden-Anker
      // (y-46) skaliert mit Z... sonst rutschen die Fuesse relativ zum Schatten weg" gilt
      // hier genauso wie beim Standardkoerper) — ein gemeinsamer, generischer Punktesatz
      // (derselbe wie FUSS_EISKUNSTLAUF, s. dort inkl. der Reviewer-Korrektur auf cy=61)
      // trifft deshalb bei jeder Kreatur ungefaehr den unteren Bildbereich, in dem Beine/
      // Bodenkontakt sitzen. Das ist bewusst WENIGER genau als ein gegriffenes Objekt (ein
      // Schlaeger, der an der falschen Stelle haengt, faellt sofort auf; ein kleiner
      // Knoechel-Akzent ein paar Pixel daneben nicht) — Genauigkeit auf Kosten von 65
      // Einzelmessungen waere hier unverhaeltnismaessig. Rein kosmetisch, kein `rr()`.
      if(feldspiel&&istEis()&&!u.down&&!u.vizOhneKufe){
        const propV=DISZIPLIN_PROP.eiskunstlauf;
        const fpV=propV.fuss[r0]||propV.fuss[2];
        propV.zeichne(ctx,x-32*Z+fpV.x*Z,y-46*Z+fpV.y*Z,Z,r0,u.vizPhase,eiskunstlaufKostuemfarbe(u));
      }
      // MIKROFON FUER VOLLBILD-SAENGER (PR S2, bekannter Vollbild-Fallstrick): derselbe
      // fruehe `return;` unten liesse jede ueber b.vollbild gezeichnete Gesang-Performance
      // (eine Vollbild-Kreatur, die per Klassen-/Sub-/Attribut-Punkten den Gesang-Act
      // erhaelt, auch ohne eigene Waffe/Effekt) ohne Requisite -- dasselbe Muster wie die
      // KUFE-Nachbesserung direkt oberhalb. Anker: Standardkoerper-Handpunkt (MIKRO_HAND),
      // auf den Vollbild-Rahmen umgerechnet -- eine eigene Vermessung je der ueber 65
      // Vollbild-Blaetter waere hier unverhaeltnismaessig (derselbe Kompromiss wie beim
      // generischen KUFE-Fusspunkt, s. dortiger Kommentar).
      if(u.vizMikro&&!u.down){
        const prop=DISZIPLIN_PROP.showcase;
        const hpV=prop.hand[r0]||prop.hand[2];
        prop.zeichne(ctx,x-32*Z+hpV.x*Z,y-46*Z+hpV.y*Z,Z,r0,(u.lunge>0)?"canto":"ruhend");
      }
      // SCHACHUHR/SCHLAEGER/DEGEN FUER VOLLBILD (A0.1, 19.09.): derselbe fruehe `return;`
      // liess jede ueber b.vollbild gezeichnete Speed-Schach-/Tennis-/Fechten-Teilnahme (Lava
      // Golem/Krolach/Vorrak/Krag'Zul/Tidesprinter im heutigen Demokader) ohne Requisite --
      // dasselbe Muster wie die KUFE-/MIKROFON-Nachbesserung direkt oberhalb, hier fuer die
      // drei Requisiten, die bisher NUR im Normalpfad standen (`:4090 ff.`). Anker: derselbe
      // generische Standardkoerper-Handpunkt (prop.hand ueber SCHACH_HAND/TENNIS_HAND/
      // FECHTEN_HAND, alle drei ohnehin wortgleich SCHACH_HAND, s. Kommentare dort), auf den
      // Vollbild-Rahmen umgerechnet -- derselbe Kompromiss wie beim Mikrofon eine Zeile
      // oberhalb (keine eigene Vermessung je der ueber 65 Vollbild-Blaetter).
      if(feldspiel&&istSchach()&&!u.down){
        const prop=DISZIPLIN_PROP["speed-schach"];
        const hpV=prop.hand[r0]||prop.hand[2];
        prop.zeichne(ctx,x-32*Z+hpV.x*Z,y-46*Z+hpV.y*Z,Z,r0,(u.vizUhrSchlagT>0)?"schlag":"ruhend");
      }
      if(feldspiel&&istTennis()&&!u.down&&!tennisSchlaegerAus){
        const prop=DISZIPLIN_PROP.tennis;
        const hpV=prop.hand[r0]||prop.hand[2];
        // M2 (Feinschliff 21-09): dieselbe tennisSchlagAktiv()-Quelle wie im Normalpfad oben.
        prop.zeichne(ctx,x-32*Z+hpV.x*Z,y-46*Z+hpV.y*Z,Z,r0,tennisSchlagAktiv(u)?"schlag":"ruhend");
      }
      if(feldspiel&&istFechten()&&!u.down){
        const prop=DISZIPLIN_PROP.fechten;
        const hpV=prop.hand[r0]||prop.hand[2];
        prop.zeichne(ctx,x-32*Z+hpV.x*Z,y-46*Z+hpV.y*Z,Z,r0,u.vizFechtPhase||"engarde");
      }
      // LUPE FUER VOLLBILD (PR 3, I-Spy, derselbe bekannte Vollbild-Fallstrick wie bei den
      // vier Requisiten direkt oberhalb): nur waehrend u.vizPhase==="suchen" (s. Kommentar
      // bei DISZIPLIN_PROP["i-spy"] oben) -- eine Vollbild-Kreatur im Kader durchsucht eine
      // Truhe genauso wie jeder Standardkoerper.
      if(feldspiel&&istIspy()&&!u.down&&u.vizPhase==="suchen"){
        const prop=DISZIPLIN_PROP["i-spy"];
        const hpV=prop.hand[r0]||prop.hand[2];
        // I4: siebtes Argument (Fundstufe) -- nur zeichneLupe() liest es, jede andere
        // zeichne()-Funktion dieser Tabelle hat fuenf/sechs Parameter und ignoriert es.
        prop.zeichne(ctx,x-32*Z+hpV.x*Z,y-46*Z+hpV.y*Z,Z,r0,"suchen",u.vizIspyStufe);
      }
      // SHOWCASE-KAMPFKUNST/-SCHUETZENKUNST-WAFFE FUER VOLLBILD (A0.1, s. NAHKAMPF_WAFFEN/
      // zeichneShowcaseBogen/DISZIPLIN_PROP.kampfkunst-schuetzenkunst oben fuer die
      // vollstaendige Begruendung). Heute inert (kein vollbild-Eintrag traegt `waffe`, s.
      // dortiger Kommentar) -- hier trotzdem geschlossen, damit ein spaeter ergaenztes
      // `waffe`-Feld nicht denselben Fehler reproduziert (genau Chris' Befunde "Vorrak — kein
      // Bogen sichtbar" / "Terradon — kein Schwert").
      if(u.vizWaffe&&!u.down){
        const propW=DISZIPLIN_PROP[NAHKAMPF_WAFFEN.includes(u.vizWaffe)?"kampfkunst":"schuetzenkunst"];
        const hpW=propW.hand[r0]||propW.hand[2];
        propW.zeichne(ctx,x-32*Z+hpW.x*Z,y-46*Z+hpW.y*Z,Z,r0,NAHKAMPF_WAFFEN.includes(u.vizWaffe)?((u.lunge>0)?"ausfall":"engarde"):((u.lunge>0)?"schuss":"ruhend"));
      }
      // Chris' Fund (01.09.): die Shroomgator-Pilze schwebten komplett UEBER dem Krokodil,
      // gar nicht auf ihm — die generische Spanne y-44*Z..y+16*Z ist auf eine AUFRECHTE
      // 64px-Figur zugeschnitten (Kopf oben, Fuesse unten). Ein liegendes Quadruped fuellt
      // diesen Rahmen ganz anders (per Pixel-Scan an krokodil.png ausgemessen, nicht
      // geschaetzt, s. quellen.json): Drauf-/Rueckansicht (r0 0/2, Kopf zeigt zur Kamera
      // bzw. weg) ist SCHLANK UND HOCH (Koerperpixel fast ueber die volle Bildhoehe), die
      // Seitenansicht (r0 1/3) ist ein schmales, fast bildbreites horizontales Band knapp
      // ueber der Mitte. Eigene Grenzen je Blickrichtung statt der Humanoid-Spanne.
      // SHOWCASE-ZAUBERSHOW AUF VOLLBILD (PR S2, bekannter Vollbild-Fallstrick, Konzept
      // "Zwei bekannte Fallstricke"): derselbe u.vizEffekt-Override wie im normalen
      // Zeichenpfad weiter unten (s. dortiger Kommentar) -- eine Vollbild-Kreatur KANN per
      // Klassen-/Sub-/Attribut-Punkten den Zaubershow-Act erhalten, auch ohne eigenes
      // b.effekt (z.B. ueber SHOWCASE_ACT_PUNKTE.klasse.Mage), und braeuchte den Effekt
      // trotzdem sichtbar. Dieser Zweig liegt VOR dem fruehen `return;` weiter unten und
      // wird deshalb tatsaechlich erreicht (anders als der Mikrofon-/Requisiten-Aufruf im
      // normalen Zeichenpfad, den kein Vollbild-Sprite je sieht).
      const effUV=u.vizEffekt||b.effekt;
      if(effUV&&effUV.pos==="koerper"&&!u.down){
        if(b.vollbild==="krokodil"){
          const seite=r0===1||r0===3;
          const kTop=(seite?-15:-43)*Z, kBot=(seite?9:15)*Z, kStreu=(seite?20:9)*Z;
          zeichnePartikelEffekt(x,y+kTop,y+kBot,kStreu,effUV.typ);
        }else{
          const streuungKV=effUV.streuung!=null?effUV.streuung:9;
          zeichnePartikelEffekt(x,y-44*Z,y+16*Z,streuungKV*Z,effUV.typ);
        }
      }
      // "kopf" (A0.1, 19.09.): der Normalpfad kennt zwei Effekt-Positionen (`:4185 ff.`,
      // "kopf"/"koerper"), hier stand bisher nur "koerper" -- derselbe fruehe `return;`
      // wuerde ein spaeter mit pos:"kopf" ausgestattetes vollbild-BAU (oder ein
      // Zaubershow-Act auf einer Vollbild-Kreatur ueber SHOWCASE_ACT_PUNKTE, s. Kommentar
      // bei u.vizEffekt oben) unsichtbar lassen. Heute inert: kein vollbild-Eintrag nutzt
      // pos:"kopf" (nachgesehen, keiner der 65 Blaetter). Dieselben Default-Werte wie im
      // Normalpfad (streuung 6, hoehe [56,34] relativ zu y), keine eigene Kopf-Vermessung
      // je Blatt -- derselbe generische Kompromiss wie beim KUFE-Fusspunkt oben.
      else if(effUV&&effUV.pos==="kopf"&&!u.down){
        const streuungKopfV=effUV.streuung!=null?effUV.streuung:6;
        const hoeheKopfV=effUV.hoehe||[56,34];
        zeichnePartikelEffekt(x,y-hoeheKopfV[0]*Z,y-hoeheKopfV[1]*Z,streuungKopfV*Z,effUV.typ);
      }
      // Riss auf Herzhoehe (y-30..y-18, dieselbe Spanne wie im normalen Zeichenpfad unten
      // statt der frueheren y-26..y-2 — die reichte von der Rumpfmitte fast bis zu den
      // Beinen/zum Bauch und war Chris' Fund live in der Arena, 13.10.: "der Riss in rot
      // vor lava golem ist zb auch zu gross, da der eher auf seiner herz höhe wäre". Per
      // Anatomie-Anker im selben File nachgerechnet statt geschaetzt: Schultern beginnen
      // bei y-33*Z (s. Kommentar bei b.energiekern/zeichneAugen, nativ y=13 am golem_walk-
      // Kopfansatz), der "Brustkern" (b.gluehenderKern/b.energiekern, s. zeichneKern-Aufruf
      // direkt darunter) sitzt bei y-24*Z, der Bauch bei y-9*Z. Die Herzgegend (oberer
      // Brustkorb, knapp unter den Schultern, um den Brustkern zentriert) liegt dazwischen —
      // y-30..y-18 zentriert genau auf y-24 und trifft das, halb so hohe Spanne wie vorher
      // (12 statt 24 Z). Breite dabei von 11*Z auf 6*Z verkleinert: bei halber Hoehe wirkte
      // der Zickzack mit der alten Breite quadratisch/geduckt statt wie ein Riss (per
      // renderProbe-Vergleich gegen genau diese Fassung verworfen), 6*Z haelt die vorherige
      // laengliche Proportion.
      if(b.gluehenderRiss&&!u.down)zeichneRiss(x,y-30*Z,y-18*Z,6*Z);
      // b.leuchtenderBauch (04.09., noch von keiner Vollbild-Kreatur genutzt, aber dieselbe
      // Koordinatenlogik wie im normalen Zeichenpfad unten — fuer einen spaeteren
      // aufgedunsenen Vollbild-Koerper mitverdrahtet statt es dort nachzuruesten).
      if(b.leuchtenderBauch&&!u.down)zeichneLeuchtenderBauch(ctx,x,y-9*Z,11*Z);
      // Brustkern etwas oberhalb der Mitte des 64px-Vollbild-Rahmens — dieselbe Hoehenlogik
      // wie beim Riss-Bereich direkt darueber, nur als Punkt statt Pfad. Mit Z skaliert wie
      // alles andere hier (s. groesseFaktor oben).
      if(b.gluehenderKern&&!u.down)zeichneKern(x,y-24*Z,6*Z);
      // Krolach: Energiekern + Augen (04.09., s. BAU/Krolach-Kommentar fuer die Herleitung).
      // Kern an DERSELBEN Stelle wie b.gluehenderKern direkt darueber (y-24*Z, Rumpfmitte
      // des 64px-Vollbild-Rahmens — golem_walk.png ist fuer Lava Golem/Vorrak/Krag'Zul/
      // Krolach dasselbe Blatt, dieselbe Koordinate trifft bei allen dieselbe Koerperstelle).
      // Augen bei y-36*Z: per Pixel-Scan an golem_walk.png Reihe "vorn" ausgemessen (nicht
      // geschaetzt) — der spitze Kopfansatz sitzt nativ zwischen y=0 (Spitze) und y~13 (wo
      // die Schultern beginnen), y-36*Z liegt bei nativ y=10 (46-36), also im unteren, etwas
      // breiteren Teil des Kopfansatzes statt an der duennen Spitze (dort waeren zwei Punkte
      // im Abstand von 3*Z nicht mehr nebeneinander sichtbar). +-3*Z Abstand haelt beide
      // Punkte innerhalb der dort ~14px breiten Kopfsilhouette.
      if(b.energiekern&&!u.down){
        zeichneKern(x,y-24*Z,6*Z);
        zeichneAugen(x,y-36*Z,3*Z,1.4*Z);
      }
      // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A, Krolach): "mehrere leuchtende, im
      // Kristallkoerper eingebettete Edelstein-Lichter" (Bildbefund, s. BAU-Kommentar) sind
      // etwas anderes als der eine mittige Energiekern oben — MEHRERE kleine Lichtpunkte an
      // VERSCHIEDENEN Koerperstellen, in verschiedenen Farben (Portrait zeigt orange UND
      // blaue Lichter, passend zum alten Bildbefund "orange und blaue Kristalle im Rumpf
      // eingelassen"). b.edelsteine: Liste aus {dx,dy,r,farben} relativ zu x/y-24*Z (derselbe
      // Brustkern-Anker wie b.gluehenderKern/b.energiekern), ruft zeichneKern (jetzt mit
      // optionalem farben-Parameter, s. dort) mehrfach an verschiedenen Punkten auf statt
      // eine neue Zeichenfunktion zu bauen — GENERISCH fuer jede vollbild-Golem-Figur, nicht
      // Krolach-spezifisch verdrahtet.
      if(b.edelsteine&&!u.down){
        for(const g of b.edelsteine){
          zeichneKern(x+g.dx*Z,y-24*Z+g.dy*Z,(g.r||3)*Z,g.farben);
        }
      }
      // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A, Lava Golem): "Daemonenhoerner fehlen"
      // (Bildbefund, s. BAU-Kommentar) — b.hoerner existiert als Flag laengst (normale Helm-
      // Ebene bei kopf-basierten Figuren, s. weiter unten im normalen Zeichenpfad), wurde im
      // vollbild-Zweig aber nie gelesen (kein Sprite-Layer passt auf ein Fremdblatt). Hier
      // GENERISCH nachgezogen wie b.edelsteine oben — jede vollbild-Golem-Figur mit
      // b.hoerner:true bekommt die Hoerner am selben Kopfansatz-Punkt wie Krolachs Augen
      // (y-36*Z, s. dortiger Pixel-Scan-Kommentar).
      if(b.hoerner&&!u.down)zeichneGolemHoerner(ctx,x,y-36*Z,Z);
      // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A, Lava Golem): "nur EIN gluehender Riss
      // statt der vielen Lavaadern im ganzen Koerper" (Bildbefund) — b.gluehenderRiss oben
      // bleibt die eine Riss-auf-Herzhoehe (unveraendert fuer alle bestehenden Nutzer), neu
      // b.risse: eine Liste weiterer Risse an anderen Koerperstellen (Arme/Beine), dieselbe
      // zeichneRiss-Funktion, nur an mehr Punkten aufgerufen statt kopiert — GENERISCH fuer
      // jede vollbild-Figur, die mehrere verteilte Risse statt eines einzelnen braucht.
      if(b.risse&&!u.down){
        for(const rs of b.risse){
          zeichneRiss(x+rs.dx*Z,y+rs.top*Z,y+rs.bot*Z,(rs.breite||4)*Z);
        }
      }
      // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A, Alarm): "runder 'ALARM'-Bildschirmkopf
      // mit rotem Text-Display fehlt" (Bildbefund, s. BAU-Kommentar/zeichneAlarmKopf-
      // Funktionskommentar oben) — y-37*Z trifft die Mitte des nativ bei y=8..10 liegenden
      // Augenstreifens von roboter_walk.png (s. dort fuer die Pixel-Vermessung).
      if(b.alarmKopf&&!u.down)zeichneAlarmKopf(ctx,x,y-37*Z,Z);
      // Kamera-Requisite (Vigil) ERSETZT den Kopf, sitzt nicht mehr NUR obendrauf (Chris'
      // Korrektur 01.09.: "Vigil müsste die Kamera statt dem Gesicht sein" — die erste
      // Fassung liess Auge/Schnabel der Taube unter der Kamera weiter sichtbar). Position
      // UND Groesse jetzt aus dem Kopf-Umriss von pigeon-NESW.png ausgemessen (Pixel-Scan
      // je Zeile, s. quellen.json): der Kopfball liegt nativ zwischen y=7 und y=19 in allen
      // vier Ansichten (Ruecken schmaler/hoeher oben, Front/Profil mit Kinn/Schnabel bis
      // y=19) — Bildmitte des Baukastens ist y-46, ein Sprite-Pixel entspricht 2 Bildschirm-
      // Pixeln (dh=64/ch=32), macht Mitte (7+19)/2*2-46=-20, deshalb y-20*Z statt der alten
      // y-27*Z (die nur die OBERE Haelfte des Kopfs traf). In den Profilposen steht der
      // Schnabel seitlich ueber den Kopfball hinaus — im GEHZYKLUS (nicht nur im
      // Stehbild) bis nativ x=30 rechts bzw. x=2 links (col0/col2 der Laufanimation
      // strecken den Schnabel weiter vor als das Stehbild col1, per Sichtcheck an einer
      // renderProbe-Serie nachgemessen, sonst blieb die Schnabelspitze im Lauf sichtbar).
      // kameraVersatz zentriert die Kamera auf Kopf+Schnabel GEMEINSAM ueber den ganzen
      // Zyklus (Mitte bei nativ x=24,5 bzw. x=7,5, macht +-17 Bildschirm-Pixel Versatz),
      // breite=22 deckt beide zugleich ab (die schmalere Front-/Ruecken-Breite von 16
      // reicht dort, wo kein Schnabel absteht). Alles mit Z skaliert wie der Rest hier.
      if(b.kamera&&!u.down){
        const seite=r0===1||r0===3;
        const blick=r0===1?-1:r0===3?1:0;
        const kameraVersatz=blick*17*Z;
        zeichneKameraKopf(ctx,x+kameraVersatz,y-20*Z,Z,seite?22:16,18,blick);
      }
      // Becher-Requisite FUER VOLLBILD (Orakelpfropf, 13.10. Nachlieferung-Umbau auf
      // vollbild:"katze" — zeichneEimerKopf() selbst s. Kommentar dort). Der alte Aufruf
      // weiter unten im normalen Zeichenpfad (b.kopf/b.ruest-Pfad) wird fuer eine
      // vollbild-Kreatur NIE erreicht (frueher `return;` hier, s. Kommentar bei
      // VOLLBILD-CHARAKTERE oben) — derselbe bekannte Vollbild-Fallstrick wie bei Kamera/
      // Hockeyschlaeger/Hantel oben, deshalb eigener Zweig HIER, VOR dem return.
      //
      // Position NICHT geraten, sondern per Alpha-Pixelscan an katze_liegend.png vermessen
      // (s. public/sprites/katze/quellen.json "kopfvermessung"): Kopfmitte der Kopf-rechts-
      // Pose liegt nativ bei (22,11) der 32x32-Zelle, Kopf-links-Pose bei (9,11) —
      // spiegelbildlich. Umrechnung Zelle->Bildschirm wie beim Kamera-Kopf oben: ein
      // Sprite-Pixel entspricht 2 Bildschirm-Pixeln (dh=64*Z/ch=32), Frame-Ursprung liegt
      // bei (x-32*Z,y-46*Z) (s. drawImage-Aufruf oben, dw=dh=64*Z bei cw=ch=32). Macht
      // absolute Kopfmitte x-32*Z+22*2*Z=x+12*Z (Kopf rechts) bzw. x-32*Z+9*2*Z=x-14*Z
      // (Kopf links), y-46*Z+11*2*Z=y-24*Z (beide Posen, gleiche Hoehe). rowMap der
      // VOLLBILD-Tabelle legt r0 2/3 (vorn/rechts) auf die Kopf-rechts-Zeile und r0 0/1
      // (hinten/links) auf die Kopf-links-Zeile — exakt dieselbe Fallunterscheidung hier.
      if(b.eimerkopf&&!u.down){
        const kopfRechts=r0===2||r0===3;
        zeichneEimerKopf(ctx,x+(kopfRechts?12:-14)*Z,y-24*Z,Z);
      }
      return;
    }
    // geist:true (25.08., Rassen-Recherche: "Erna Wellenlaut" — Bild beschreibt sie SELBST,
    // nicht nur ihre Fluegel, als durchscheinend, und es gibt kein eigenes Feen-Vollbild im
    // Repo) — einfache ctx.globalAlpha-Absenkung ueber den ganzen Baukasten-Zeichenlauf.
    // Kein Offscreen-Rendering: dadurch addiert sich die Deckkraft an Ebenen-Ueberlappungen
    // leicht (gemessen ~94% statt der nominellen 60% im Figurenkern), an den Silhouetten-
    // Kanten ist der Effekt trotzdem sichtbar. Fuer einen sauberen einheitlichen Wert
    // braeuchte es einen Offscreen-Canvas — bewusst nicht gebaut, das hier ist "ein
    // leichter Hauch von Durchsichtigkeit", kein Praezisionsinstrument.
    if(b.geist)ctx.globalAlpha=0.6;
    // Feldspiel-Disziplinen kennen keine Waffen — ein Korbleger ist kein Schwerthieb und
    // kein Bogenschuss. Ausfallschritt bekommt hier IMMER die "shoot"-Pose (die einzige
    // Ueberkopf-Bewegung, die der Baukasten kennt), aber ohne Waffen-Overlay (s. unten) —
    // naeher an einem Wurf als "slash", auch wenn sie urspruenglich fuer den Bogen
    // gezeichnet wurde. Chris' Wunsch: keine Waffenanimation im Feldspiel.
    // REQUISITEN-UEBERSCHREIBUNG (07.09. urspruenglich nur fuer die Buehne, 10.09. auf alle
    // Chassis erweitert — PR 0, s. DISZIPLIN_WAFFE oben). `istBuehne(disc)`/`istBahn(disc)`
    // (nicht nur `buehneDisc`/`bahnDisc`, die nach dem jeweils letzten Match stehenbleiben,
    // genau die Falle, die der `feldspielDisc`-Kommentar oben schon einmal beschreibt)
    // bestaetigen, dass GERADE eine Buehne bzw. eine Bahn laeuft, bevor die jeweilige Disc
    // gegen die Tabelle geprueft wird. `undefined` (kein Tabelleneintrag, z.B. jede
    // Feldspiel-/Arena-Disziplin) behaelt die Kosmetikwaffe `b.waffe`.
    const aktiveDisc=istBuehne(disc)?buehneDisc:(istBahn(disc)?bahnDisc:null);
    const erzwungen=aktiveDisc!=null?DISZIPLIN_WAFFE[aktiveDisc]:undefined;
    // SHOWCASE-KAMPFKUNST/-SCHUETZENKUNST (PR S2, Talentshow-Konzept Abschnitt 4.3): u.vizWaffe
    // ueberschreibt JEDE andere Quelle -- auch die generische Showcase-Sperre DISZIPLIN_WAFFE.
    // showcase=null direkt oberhalb -- und wird von stepShowcase() ausschliesslich auf dem
    // gerade aktiven Kampfkunst-/Schuetzenkunst-Performer gesetzt (s. dort). Fuer jeden
    // anderen Teilnehmer/jede andere Disziplin bleibt es immer `undefined`, aendert also
    // nichts. Der Zufallswaffen-Bug vom 10.09. (DISZIPLIN_WAFFE.showcase wurde EINGEFUEHRT,
    // um genau das zu verhindern) kommt dadurch nicht zurueck: die Waffe wird nur fuer EINEN
    // Teilnehmer und nur waehrend seines eigenen Auftritts freigegeben, nie fuer den ganzen
    // Buehnenzweig.
    const waffeEffektiv=u.vizWaffe!==undefined?u.vizWaffe:(erzwungen===undefined?b.waffe:erzwungen);
    const bogen=!feldspiel&&waffeEffektiv==="bogen";
    const feuerwaffe=!feldspiel&&FEUERWAFFEN.includes(waffeEffektiv);
    // FOOTBALL-AUSRUESTUNG (05.09., "football-matrix-und-assets-recherche-05-09.md" Abschnitt
    // 3.3/3.4 — Fable-Fund: ein Football-Spieler war bis dahin ein umlackierter Arena-Kaempfer,
    // nur der Ball war football-spezifisch, die drei geladenen Kenney-Helme wurden nirgends
    // gezeichnet). Disziplin-Override BEIM ZEICHNEN, dieselbe Idee wie istHockey() beim
    // Schlaeger (s. dort) — KEIN Eingriff in die 124 Baupläne selbst: derselbe Charakter
    // traegt in jeder anderen Disziplin/der Arena weiterhin sein eigenes b.ruest/b.helm.
    // `feldspiel` UND istFootball() zusammen (wie beim Hockeyschlaeger), nicht istFootball()
    // allein — feldspielDisc ist geteilter Zustand ueber Feldspiel-Aufrufe hinweg und bliebe
    // sonst "football" stehen, auch wenn gerade ein Arena-Duell gezeichnet wird. Der fruehe
    // b.vollbild-Rueckfall oben (return vor dieser Zeile) sorgt schon dafuer, dass wir hier nur
    // noch LPC-koerperbasierte Baupläne sehen — die 65 Vollbild-Kreaturen brauchen weiterhin
    // die sprite-handpunkte-Vermessung aus football-zufriedenstellend.md Abschnitt 5, bewusst
    // NICHT Teil dieser Aenderung. Weit vorne definiert (vor dem ersten schild_bg-Aufruf
    // unten), damit auch der Schild sie sehen kann — ein Ritterschild passt zu keiner
    // Football-Montur, s. Kommentar dort.
    const footballGear=feldspiel&&istFootball();
    // EISKUNSTLAUF-STURZ (Opus-Plan 10.09., Ziel 2, Abschnitt 5.4): u.down ist ein
    // Kampf-Feld und wuerde ueber diese eine gemeinsame Weiche in andere Zweige lecken
    // (Feldspiel-Kollaps, Arena-K.o.), wenn stepKuer() es setzen wuerde -- deshalb liest
    // diese Zeile zusaetzlich das eigene, praesentationale u.vizSturz. Fuer jede andere
    // Disziplin bleibt u.vizSturz immer undefined, also ohne jede Wirkung.
    const kuerSturz=!!u.vizSturz;
    let ani="walk";
    if(u.down||kuerSturz)ani="hurt";
    // SHOWCASE-GESANG/-AKROBATIK/-ZAUBERSHOW (PR S2, Konzept Abschnitt 4.3/5): u.vizPose
    // haelt das walk-Blatt fest ODER erzwingt die shoot-Ueberkopf-Pose, OBWOHL u.lunge>0
    // (der generische Buehnen-Enthuellungsmarker, den stepBuehne() JEDER Disziplin setzt,
    // s. :13598) -- ein Saenger/Akrobat schlaegt sonst bei jeder Enthuellung denselben
    // unbewaffneten "slash"-Faustschlag wie frueher JEDE Showcase-Figur (Konzept Abschnitt
    // 1.2), und eine Zaubershow ohne Waffe bliebe ohne diese Zeile ebenfalls im "slash".
    // Nur von stepShowcase() gesetzt, ausschliesslich am jeweils aktiven Performer -- fuer
    // jede andere Figur/Disziplin bleibt u.vizPose immer `undefined`, diese Zeile also ohne
    // jede Wirkung (bit-identisch).
    else if(u.vizPose==="walk")ani="walk";
    // WETTESSEN-SCHLUSSHUPE (W-B3, Broadcast-Optik Buehne-Auftritt 27.09.): "Haende hoch"
    // fuer alle Esser, sobald das Spiel endet -- dasselbe u.vizPose-Prinzip wie bei
    // Showcase direkt darueber, aber UNABHAENGIG von u.lunge>0 (das Spiel steht bereits,
    // u.lunge waere hier laengst abgeklungen). Nur von stepWettessen() gesetzt, s. dort;
    // fuer jede andere Disziplin bleibt u.vizJubel immer `undefined`.
    else if(u.vizJubel)ani="shoot";
    else if(u.lunge>0)ani=feldspiel?"shoot":((bogen||feuerwaffe||u.vizPose==="shoot")?"shoot":"slash");
    else if(Math.abs(u.vx||0)+Math.abs(u.vy||0)<3)ani="walk";
    const n=ANIBILDER[ani];
    // Der Angriff laeuft EINMAL durch, solange der Ausfallschritt dauert; sonst laeuft der
    // Gang in Schleife. So passt das Bild zu dem, was die Simulation gerade tut.
    //
    // UNTERGRENZE 0 (13.09.). Die Rechnung (1-u.lunge/0.2)*n setzt voraus, dass u.lunge bei
    // 0,2 STARTET. Das stimmt in der Arena — auf der Buehne und im Feldspiel aber nicht:
    // dort setzen stepBuehne() und die Wurf-/Block-/Torwart-Pfade u.lunge auf 0,5 (s. die
    // Fundstellen dort; auf der Buehne ist die 0,5 sogar bewusst als Einmal-pro-Versuch-
    // Marke gewaehlt). Fuer u.lunge>0,2 wird der Ausdruck NEGATIV, Math.min() laesst ihn
    // negativ, und drawImage() mit negativem Quell-x zeichnet GAR NICHTS.
    //
    // Nachgemessen an origin/main per renderProbe (Alpha-Pixel derselben Figur, Disziplin
    // Gewichtheben, scripts/_lunge-Sonde im PR beschrieben): Krag'Zul 1603px bei lunge 0,19
    // gegen 53px bei lunge 0,21; Lava Golem 1848 gegen 283; Johanna 1577 gegen 827. Der
    // gerade aktive Heber verschwand damit fuer die ersten 0,3 Simulationssekunden JEDES
    // enthuellten Versuchs — bei ZEIT_DEHNUNG.gewichtheben=4 gut eine Sekunde, und zwar
    // genau die Figur, auf der die Kamera steht.
    //
    // Math.max(0,...) statt einer Umrechnung, weil der Startwert nirgends festgehalten wird:
    // waehrend 0,5->0,2 haelt die Figur jetzt das ERSTE Bild (Ausholen) und spielt die
    // Sequenz danach wie bisher ueber 0,2->0 ab. Fuer u.lunge<=0,2 aendert sich nichts —
    // dort liegt der Ausdruck schon in [0,n-1], die Klammer ist dann wirkungslos.
    //
    // EIGENE SCHRITTPHASE STATT DER WELTUHR (Zeitfahren, Ziel 8, s. stepZeitfahren).
    // `u.vizAniPhase` ist die Zahl der bereits gelaufenen LAUFZYKLEN (nicht Bilder) —
    // hier mit der Bildzahl des aktuellen Blattes multipliziert, damit der Aufrufer nichts
    // ueber Sprite-Blaetter wissen muss. ADDITIV: wer das Feld nicht setzt (jede andere
    // Disziplin, jeder andere Zeichenpfad), faellt Zeichen fuer Zeichen auf die alte
    // `(t*7+u.id)`-Formel zurueck — bit-identisch. (Beim Zusammenfuehren mit der
    // Untergrenze-0-Aenderung oben: die beiden greifen an verschiedenen Zweigen desselben
    // Ausdrucks an — `zyklus` nur im Leerlauf-/Gang-Zweig, Math.max(0,...) nur im
    // Ausfallschritt-Zweig. Sie beruehren einander nicht.)
    const zyklus=(u.vizAniPhase!=null&&isFinite(u.vizAniPhase))
      ? u.vizAniPhase*n : (t*7+u.id);
    const f=(u.lunge>0&&!u.down&&!kuerSturz)
      ? Math.max(0, Math.min(n-1, Math.floor((1-u.lunge/0.2)*n)))
      : ((u.down||kuerSturz)?n-1:Math.floor(((zyklus%n)+n)%n));
    // Massstab 1: ein Sprite ist 64 px breit und steht mit den Fuessen auf dem Schatten.
    // Bei 2 waren sie doppelt so gross wie der Platz, den die Entzerrung ihnen laesst —
    // die Figuren standen wieder ineinander, obwohl die Rechnung stimmte. Z ist seit
    // Chris' Groessen-Sheet (01.09.) kein fester Wert mehr, sondern groesseFaktor(u.groesse)
    // (oben am Funktionsanfang berechnet) — 0,8 bis 1,3 je nach Spieler statt 1 fuer alle,
    // deutlich innerhalb des Bereichs, der beim alten Pauschal-Versuch (Z=2 fuer JEDEN)
    // zum Ineinanderstehen fuehrte.
    const r=blickAus(u);
    // Feuerwaffen-Frame: eigene 9er-Zaehlung (s. Kommentar oben bei FEUERWAFFEN), unabhaengig
    // von f/n der aktuellen Animation.
    const WAFFEN_N=9;
    const waffenF=(u.lunge>0&&!u.down)
      ? Math.max(0, Math.min(WAFFEN_N-1, Math.floor((1-u.lunge/0.2)*WAFFEN_N)))
      : (u.down?WAFFEN_N-1:Math.floor((t*7+u.id)%WAFFEN_N));
    const zeichneWaffenbild=(key)=>{
      const im=sprBild[key]; if(!im||!im.width)return;
      try{ctx.drawImage(im,waffenF*64,r*64,64,64,x-32*Z,y-46*Z,64*Z,64*Z);}catch(e){}
    };
    // Opus-Review-Fund (PR #770, "Nebenfund", jetzt behoben): male() nahm die Zeilenzahl
    // eines Blattes bisher als GEGEBEN an (immer 4, eine je Blickrichtung) und griff mit
    // r*zell ins Bild, egal wie hoch es wirklich ist. Die "_hurt"-Blaetter (body_hurt,
    // khumanw_hurt und ausnahmslos alle weiteren *_hurt-Ebenen — Sondierung aller ueber 400
    // Sprite-Blaetter im Repo ergab GENAU die 51 *_hurt-Dateien mit nur einer 64px-Zeile,
    // sonst keine einzige Abweichung) liegen nur mit EINER Zeile vor — der niedergeschlagene
    // Kaempfer braucht ja keine Blickrichtung mehr. Fuer r>0 (alles ausser "hinten") las
    // drawImage() damit ausserhalb des Bilds, kam leer/transparent zurueck, und die Figur
    // verschwand sichtbar, sobald sie "hurt" war. Behoben wie beim schiff_pirat-Praezedenzfall
    // (VOLLBILD, rows:1 oben): Zeilenzahl aus der tatsaechlichen Bildhoehe ablesen (im.height
    // durch die Zellhoehe) statt sie als 4 anzunehmen, und den Blickrichtungsindex per Modulo
    // auf diese echte Zeilenzahl begrenzen. Bei 4 echten Zeilen (alle anderen Zustaende)
    // aendert sich dadurch nichts (r%4===r fuer r in 0..3) — nur einzeilige Blaetter wie
    // *_hurt zeichnen jetzt aus ihrer einzigen Zeile, gleich welche Blickrichtung gefragt ist.
    const male=(im,zell,ox,oy)=>{
      if(!im||!im.width)return;
      const reihen=Math.max(1,Math.round((im.height||zell*4)/zell));
      const sp=(r%reihen)*zell;
      try{ctx.drawImage(im,f*zell,sp,zell,zell,x-32*Z+ox*Z,y-46*Z+oy*Z,zell*Z,zell*Z);}catch(e){}
    };
    const zeichne=(key,zell,ox,oy,ton)=>male(sprite(key,ton),zell,ox,oy);
    // Axt/Stab/Zweihaender (25.08., Chris: "Kampfstab bis Zweihaender, je nachdem was sie so
    // tragen"): dieselbe Zeichenmechanik wie zeichne(), nur aus dem B_SPRITES/bHol-Bestand
    // (public/sprites/baukasten/) statt aus dem animierbaren SPRITES-Satz — genau die drei
    // Blaetter, die bislang NUR die stehende Figur (B_FIGUR) kannte. Alle drei liegen als
    // 192px-Zellen im slash-Sechserraster vor (axt_bg/fg: LPC blunt/waraxe/attack_slash,
    // 1152x768 = 6 Spalten x 4 Reihen zu 192px; t_stab_bg/fg: LPC magic/gnarled/thrust,
    // 1536x768 = 8 Spalten, wovon male() nur die ersten 6 anfragt — naeherungsweise, weil das
    // Blatt fuer Stoss statt Hieb gebaut ist, aber immer noch eine kohaerente Stab-
    // Haltehaltung durchlaeuft, s. quellen.json; zweihaender_bg/fg: LPC sword/longsword/
    // attack_slash, exakt dasselbe 192px-Sechserraster wie axt). male() liest ohnehin nur
    // Spalte f (0..5) und Zeile r*zell — identisch zur Schwert-Mechanik unten, nur mit
    // bHol() statt sprite() als Bildquelle (keine Hautfaerbung noetig).
    const zeichneB=(key,zell,ox,oy)=>male(bHol(key,null),zell,ox,oy);
    // WAFFEN-EINFAERBUNG (16.10., s. ausfuehrlicher Kommentar bei sprEingefaerbt() weiter oben):
    // b.waffeTon:"#rrggbb" faerbt die jeweils aktive Waffe komplett um, generisch fuer alle fuenf
    // Waffenarten — Schwert/Bogen kommen aus sprBild (sprEingefaerbt), Axt/Stab/Zweihaender aus
    // bBild (das schon bestehende bHolEingefaerbt() fuer Vollbild-Blaetter, unveraendert
    // wiederverwendet). waffenBild() waehlt nur die Bildquelle, male() zeichnet wie gehabt.
    const waffenBild=(key,ausBBild)=>{
      if(b.waffeTon)return ausBBild?bHolEingefaerbt(key,b.waffeTon,"farbe"):sprEingefaerbt(key,b.waffeTon,"farbe");
      return ausBBild?bHol(key,null):sprite(key,null);
    };
    const zeichneWaffe=(key,zell,ox,oy)=>male(waffenBild(key,false),zell,ox,oy);
    const zeichneWaffeB=(key,zell,ox,oy)=>male(waffenBild(key,true),zell,ox,oy);
    // ZWEITWAFFE / DUAL-WIELD (16.10., Chris' Fund: Akali haelt laut Portrait ZWEI Schwerter,
    // eins je Hand, s. public/portraits/akali.jpg — es gibt weder ein zweites Waffenfeld in b.*
    // noch ein eigenes Dual-Wield-Blatt im Baukasten, grep auf "katana"/dual* im gesamten
    // public/sprites: null Treffer, echte strukturelle Grenze). Jedes Waffenblatt (128px-Zelle)
    // wird bereits ZENTRIERT um die Spielerposition x gezeichnet (ox=-32, zell=128 -> Zielrechteck
    // x-64*Z..x+64*Z, symmetrisch um x) — ein horizontaler Spiegel um exakt dieselbe Achse x
    // liefert deshalb ohne jede Offset-Korrektur eine zweite, plausibel in der anderen Hand
    // sitzende Klinge aus demselben echten Asset (kein Fremdbild, keine neue Form erfunden).
    // b.zweitwaffe:true (generisches BAU-Feld, aktuell nur fuer Schwert verdrahtet, s.
    // Aufrufstellen unten) spiegelt male() um dieselbe Achse.
    const maleGespiegelt=(im,zell,ox,oy)=>{
      if(!im||!im.width)return;
      const reihen=Math.max(1,Math.round((im.height||zell*4)/zell));
      const sp=(r%reihen)*zell;
      try{
        ctx.save();
        ctx.translate(x,0);ctx.scale(-1,1);ctx.translate(-x,0);
        ctx.drawImage(im,f*zell,sp,zell,zell,x-32*Z+ox*Z,y-46*Z+oy*Z,zell*Z,zell*Z);
        ctx.restore();
      }catch(e){}
    };
    const zeichneZweitwaffe=(key,zell,ox,oy)=>{if(b.zweitwaffe)maleGespiegelt(waffenBild(key,false),zell,ox,oy);};
    // Dasselbe, nur ueber die Ruestungsrampe statt der Hautrampe.
    const zeichneR=(key,ton)=>male(spriteRuest(key,ton),64,0,0);
    // Dasselbe, nur ueber die HAAR-Rampe (spriteHaar, s. unten) — Chris' Fund: Haar/Bart/
    // Krone lagen als Dateien im Baukasten, waren aber nie in die animierte Ansicht
    // eingebettet, obwohl dieselben Figuren in der Kader-Vorschau (B_FIGUR) laengst damit
    // gezeichnet werden — EIN Charakter soll das in beiden Ansichten sein.
    const zeichneHaar=(key,ton)=>male(spriteHaar(key,ton),64,0,0);
    // Fluegel: nur EIN statisches Bild vorhanden (kein Laufzyklus), ueber bHol aus dem
    // B_FIGUR-Bestand wiederverwendet statt neu einzubetten — feste Spalte 0, Zeile nach
    // Blickrichtung wie jede andere 64px-Ebene hier.
    const zeichneFluegel=(key)=>{
      const im=bHol(key,null); if(!im||!im.width)return;
      try{ctx.drawImage(im,0,r*64,64,64,x-32*Z,y-46*Z,64*Z,64*Z);}catch(e){}
    };
    // SCHILD (04.09., Chris: "in der preview fehlt draco und johanna der schild das gehört
    // für mich zu den waffen dazu"). schild_bg/fg (b_schild_bg/b_schild_fg in B_SPRITES,
    // s. quellen bei "schild" oben im Datei-Header) sind KEIN 192px-Nahkampfwaffenblatt wie
    // axt/stab/zweihaender (deren Zellen sind quadratisch zur Blatthoehe/4, hier 256/4=64,
    // nicht 192 — 256 ist durch 192 nicht mal ganzzahlig teilbar, s. index.json), sondern ein
    // normales 64px-Blatt mit 6 Spalten x 4 Zeilen, ausgemessen per Pixel-Scan (nicht
    // geschaetzt): schild_bg traegt nur in Zeile 0 (hinten) Pixel — ein kleiner Riemen/die
    // Schildrueckseite, die von hinten zwischen den Armen hervorlugt, in den Zeilen 1-3
    // (links/vorn/rechts) ist die BG-Zelle leer. schild_fg traegt in ALLEN vier Zeilen Pixel:
    // in Zeile 0 nur einen duennen Streifen (der Riemen von oben ueber die Schulter), in
    // 1-3 den vollen Rundschild sichtbar vor dem Koerper (x/y-Ausdehnung ~30-55 von 64,
    // Ruestungs-/Waffenhoehe). Exakt das erwartete Zwei-Ebenen-Muster (bg = was der Koerper
    // verdeckt, fg = was er nicht verdeckt) — bg VOR, fg NACH dem Koerper zeichnen, wie bei
    // jeder anderen bg/fg-Waffe hier.
    // Alle 6 Spalten sehen bei einem Pixel-Vergleich praktisch identisch aus (kein
    // Angriffsschwung wie bei axt/stab/zweihaender, s. deren "6 Spalten Sechserraster"-
    // Kommentar weiter unten) — deshalb FESTE Spalte 0 statt der laufenden Animationsspalte
    // f: ueber zeichneB()/male() liefe f aus ANIBILDER (9 fuer walk, 13 fuer shoot, ...) und
    // wuerde regelmaessig ueber die 6 vorhandenen Spalten hinauslaufen (Lesefehler ausserhalb
    // des Blatts). Eigene, kleine Zeichenfunktion wie zeichneFluegel direkt darueber statt
    // zeichneB() aus genau diesem Grund.
    // JEDE Animation statt nur "slash" (anders als axt/stab/zweihaender): ein Schild wird am
    // Unterarm getragen und macht keinen Angriffsschwung mit wie eine gefuehrte Waffe — er
    // sitzt durchgehend am Arm, ob die Figur laeuft, schiesst oder getroffen wird. Deshalb
    // auch NICHT auf !feldspiel begrenzt (anders als die vier echten Nahkampfwaffen, die
    // Chris fuer Feldspiel-Disziplinen ausdruecklich verboten hat, s. Kommentar bei `bogen`
    // weiter unten) — ein am Arm sitzendes Ruestungsstueck ist eher mit Helm/Ruestung
    // vergleichbar (die ebenfalls nie feldspiel-gesperrt sind) als mit einer geschwungenen
    // Waffe.
    const zeichneSchild=(key)=>{
      const im=bHol(key,null); if(!im||!im.width)return;
      try{ctx.drawImage(im,0,r*64,64,64,x-32*Z,y-46*Z,64*Z,64*Z);}catch(e){}
    };
    // b.fluegel==="federn"/"fledermaus" (26.08., Rassen-/Subclass-Luecken-Recherche): echte
    // ANIMIERTE Fluegel (4 Phasen wie jede andere Zubehoer-Ebene) statt des einen starren
    // Fremdbilds z_fluegel. "federn" (weiss, Angel/Divine) fuer Elyon; "fledermaus" (schwarz,
    // Succubus/Demon) fuer Dyrth. b.fluegel bleibt sonst wie gehabt (true = altes Fremdbild).
    if(b.fluegel==="federn")zeichne("fluegel_federn_bg_"+ani,64,0,0,null);
    else if(b.fluegel==="fledermaus")zeichne("fluegel_fledermaus_bg_"+ani,64,0,0,null);
    else if(b.fluegel)zeichneFluegel("z_fluegel_bg");
    // Katzenschwanz (25.08., LPC-fremdes Fell-Blatt aus dem Baukasten, vom Fable-Fund nie
    // eingebettet): eigene Fell-Faerbung im Blatt selbst, deshalb ton=null statt b.haut —
    // wie bei VOLLBILD wird hier NICHT umgefaerbt. b.schwanz traegt jetzt entweder true
    // (die alte Echsen-Rampe schwanzbg_/schwanzfg_) oder den String "katze" (dieses Blatt);
    // beide bleiben in der bestehenden if(b.schwanz)-Pruefung wahr (JS-Truthiness).
    if(b.schwanz==="katze")zeichne("katzenschwanzbg_"+ani,64,0,0,null);
    else if(b.schwanz)zeichne("schwanzbg_"+ani,64,0,0,b.haut);
    // IDLE-HALTEPOSE FUER NAHKAMPFWAFFEN/BOGEN (16.10., Chris' Fund an Akali/Aeon Flux in der
    // Sprite-Fit-Vorschaugalerie: beide tragen b.waffe:"schwert" und waren im statischen
    // Steh-Bild trotzdem unbewaffnet). Grund: der komplette Waffen-Overlay-Block unten (bg
    // UND fg) griff bislang NUR fuer ani==="slash"/"shoot" (den Angriffsframe, u.lunge>0) —
    // in jedem Steh-/Gehbild (ani==="walk", u.lunge===0 — der EINZIGE Zustand, den
    // renderProbe() ohne Zusatzargumente zeichnet, genau das, was erzeuge-sprite-
    // vorschauen.mjs fuer alle 145 Vorschau-PNGs aufruft) war die Waffe komplett
    // unsichtbar, unabhaengig von b.waffe. Feuerwaffen haben dieses Problem nicht
    // (zeichneWaffenbild() unten zeichnet ihr eigenes "_walk"-Blatt in JEDEM Steh-/Gehbild,
    // s. dortiger Kommentar) — das hier zieht Schwert/Axt/Stab/Zweihaender/Bogen auf
    // dasselbe Prinzip nach: WAFFE IMMER IN DER HAND, der Angriffsschwung bleibt ein
    // zusaetzlicher Effekt obendrauf, nicht die einzige Gelegenheit, die Waffe ueberhaupt
    // zu zeigen.
    //
    // zeichneWaffeRuhend() ist dasselbe Low-Level-drawImage() wie male() (s. dort), nur mit
    // einer FESTEN Spalte statt der laufenden Animationsspalte f -- keine der vier
    // Nahkampfwaffen/der Bogen hat ein eigenes Steh-/Laufblatt, alle vier Sechserraster sind
    // reine Angriffs-Zyklen (slash/thrust). Spaltenwahl per Frame-Explorer (Vorschaugalerie,
    // renderProbe() ohne Angriffsframe, alle Spalten nebeneinandergestellt):
    // Schwert/Axt/Zweihaender -> Spalte 0 (die Waffe ruhig VOR dem Ausholen, genau die
    // Spalte, die figur()/setzWaffe weiter unten in dieser Datei fuer die Kader-Icon-Ansicht
    // aus demselben Grund schon seit dem 01.09. benutzt, s. dortiger Kommentar "WARUM SPALTE
    // 0"). Stab -> Spalte 0 im bg-Aufruf, aber Spalte 1 im fg-Aufruf -- EIGENE Begruendung
    // beim jeweiligen Aufruf unten, weil Spalte 0 dort anders als bei den anderen drei
    // Nahkampfwaffen im Profil (links/rechts) komplett unsichtbar ist. Bogen -> Spalte 10
    // (bogen_shoot hat 13 Spalten; 0 zeigt nur einen Splitter, 1 die Sehne quer ueber die
    // Brust -- dieselbe Spalte 10, die figur()/setzIm2 schon fuer die Kader-Icon-Ansicht
    // gewaehlt hat, s. dortiger "BOGEN"-Kommentar fuer die volle Spalten-Durchsicht).
    // ADDITIV: die vier slash/shoot-Zeilen bleiben unveraendert, hier kommt nur der neue
    // ani==="walk"-Fall hinzu.
    const zeichneWaffeRuhend=(im,zell,ox,oy,spalte)=>{
      if(!im||!im.width)return;
      const reihen=Math.max(1,Math.round((im.height||zell*4)/zell));
      const sp=(r%reihen)*zell;
      try{ctx.drawImage(im,spalte*zell,sp,zell,zell,x-32*Z+ox*Z,y-46*Z+oy*Z,zell*Z,zell*Z);}catch(e){}
    };
    // Gespiegelte Idle-Haltepose fuer die Zweitwaffe (s. zeichneZweitwaffe-Kommentar bei
    // maleGespiegelt weiter oben) — dasselbe Spiegel-um-x-Prinzip, nur mit fester Spalte statt
    // der laufenden Animationsspalte f, analog zum Verhaeltnis zeichneWaffeRuhend/male.
    const zeichneWaffeRuhendZweitwaffe=(key,zell,ox,oy,spalte)=>{
      if(!b.zweitwaffe)return;
      const im=waffenBild(key,false);
      if(!im||!im.width)return;
      const reihen=Math.max(1,Math.round((im.height||zell*4)/zell));
      const sp=(r%reihen)*zell;
      try{
        ctx.save();
        ctx.translate(x,0);ctx.scale(-1,1);ctx.translate(-x,0);
        ctx.drawImage(im,spalte*zell,sp,zell,zell,x-32*Z+ox*Z,y-46*Z+oy*Z,zell*Z,zell*Z);
        ctx.restore();
      }catch(e){}
    };
    if(!feldspiel&&waffeEffektiv==="schwert"&&ani==="slash"){zeichneWaffe("schwertbg_slash",128,-32,-32);zeichneZweitwaffe("schwertbg_slash",128,-32,-32);}
    if(!feldspiel&&waffeEffektiv==="axt"&&ani==="slash")zeichneWaffeB("axt_bg",192,-64,-64);
    if(!feldspiel&&waffeEffektiv==="stab"&&ani==="slash")zeichneWaffeB("t_stab_bg",192,-64,-64);
    if(!feldspiel&&waffeEffektiv==="zweihaender"&&ani==="slash")zeichneWaffeB("zweihaender_bg",192,-64,-64);
    if(!feldspiel&&waffeEffektiv==="schwert"&&ani==="walk"){zeichneWaffeRuhend(waffenBild("schwertbg_slash",false),128,-32,-32,0);zeichneWaffeRuhendZweitwaffe("schwertbg_slash",128,-32,-32,0);}
    if(!feldspiel&&waffeEffektiv==="axt"&&ani==="walk")zeichneWaffeRuhend(waffenBild("axt_bg",true),192,-64,-64,0);
    // Stab -- NICHT Spalte 0 (anders als Axt/Zweihaender/Schwert direkt oberhalb): im Profil
    // (links/rechts, die vom Standard-renderProbe()-Aufruf gezeigte Ansicht) ist das
    // t_stab_bg/fg-Blatt bei Spalte 0 LEER (per Pixel-Scan nachgemessen: alpha-Bounding-Box
    // bei Spalte 0/Zeile rechts fehlt im fg-Layer ganz, der bg-Layer traegt dort nur ein
    // winziges, vom Koerper komplett verdecktes Fragment -- Jorund blieb mit Spalte 0 trotz
    // dieses Blocks weiterhin unbewaffnet). Ab Spalte 1 liegt der Stab sichtbar VOR dem
    // Koerper (fg, nicht bg) -- Spalte 1 gewaehlt: Knauf plus durchgehender Schaft, die
    // ruhigste der sichtbaren Spalten (2-7 zeigen nur noch einen abgerissenen kurzen
    // Knauf-Rest, s. Frame-Explorer-Vergleich). Deshalb bg hier weiterhin Spalte 0 (bleibt
    // wirkungslos, s.o.) -- der sichtbare Teil kommt vollstaendig aus dem fg-Aufruf unten.
    if(!feldspiel&&waffeEffektiv==="stab"&&ani==="walk")zeichneWaffeRuhend(waffenBild("t_stab_bg",true),192,-64,-64,0);
    if(!feldspiel&&waffeEffektiv==="zweihaender"&&ani==="walk")zeichneWaffeRuhend(waffenBild("zweihaender_bg",true),192,-64,-64,0);
    // Schild aus im Football (Sichtbefund bei der Verdrahtung, 05.09.: Johanna/Draco
    // trugen ihren Ritterschild weiterhin unterm Trikot mit — passt zu keiner Football-
    // Montur, dieselbe Suppression wie Krone/Hoerner/Bart/Kapuze oben).
    // u.vizOhneSchild (05.10., Chris/Ramona zur Sandsack-Trage-Pose: "Die Leute sollten kein
    // Schild tragen"): reine Anzeige-Flagge des AUFRUFERS fuer genau einen Zeichenaufruf —
    // gesetzt nur von der Sandsack-Szene (zeichneSandsackTragePose()/zeichneSandsackTraeger()/
    // Wartezone/sandsackTragePoseProbe), wer einen Sack schleppt, traegt keinen Schild am Arm.
    // Ohne die Flagge (jeder andere Aufrufer) bleibt der Schild wie bisher.
    const schildAn=b.schild&&!footballGear&&!u.vizOhneSchild;
    if(schildAn)zeichneSchild("schild_bg");
    // UMHANG (13.10., Sprite-Fit-Nachlieferung Batch 2, Velkin: Portrait zeigt einen
    // schweren schwarzen Mantel/Umhang um die Schultern — dasselbe Fund-Muster wie beim
    // Schild oben: umhang_bg/umhang_fg (b_umhang_bg/b_umhang_fg in B_SPRITES) lagen seit
    // der B_FIGUR-Streichung (01.09.) unbenutzt im Bestand, s. Kommentar bei "EIN MODELL
    // PRO SPIELER" weiter oben ("schild_bg/fg UND umhang_bg/fg werden ausserhalb von
    // B_FIGUR an KEINER Stelle gezeichnet"). Gleiches 64px-6x4-Blatt wie schild_bg/fg
    // (nachgemessen: 384x256), identische bg/fg-Aufteilung (bg nur in Zeile 0/hinten
    // sichtbar — ein Umhang verdeckt sich von vorn selbst kaum, fg traegt in Zeile 0 den
    // vollen Mantel, in 1-3 nur einen duennen Schulter-/Kragensaum). zeichneSchild() ist
    // bereits generisch genug (nimmt einen beliebigen b_-Schluessel), keine neue
    // Zeichenfunktion noetig.
    if(b.umhang&&!footballGear)zeichneSchild("umhang_bg");
    // Weiblicher Koerper (24.08., README "Weibliche Körper sind da"): eigenstaendiges
    // Blatt aus derselben LPC-Quelle, byte-identische Zellmasse — Drop-in-Ersatz fuer
    // "body_*", unabhaengig vom Kopf/der Rasse (die Tierkoepfe passen laut LPC-
    // sheet_definitions unveraendert auf beide Koerper). Nur 4 Phasen eingebettet
    // (walk/slash/shoot/hurt), wie bei jeder anderen Zubehoer-Ebene — idle/run fragt
    // zeichneSprite nie an.
    const weiblich=b.geschlecht==="w";
    // b.koerper (26.08., Rassen-/Subclass-Luecken-Recherche, Subclass Undead): kompletter
    // Koerpertausch statt body_/bodyw_ — fuer Skelett/Zombie liegt jetzt ein ECHTER Koerper
    // vor (koerper_skelett_*/koerper_zombie_*, s. public/sprites/baukasten/quellen.json),
    // nicht nur ein Kopf auf dem normalen Menschenkoerper. Eigene Farbgebung im Blatt
    // (Knochenweiss/Verwesungsgruen), deshalb ton:null wie bei b.vollbild — b.haut faerbt
    // hier nichts um, greift nur noch fuer den Kopf. Nur 4 Phasen im Quellpaket vorhanden
    // (walk/slash/shoot/hurt), exakt wie beim weiblichen Koerper.
    const koerperKey=b.koerper?("koerper_"+b.koerper+"_"+ani):((weiblich?"bodyw_":"body_")+ani);
    // Beine faerben sich jetzt mit, wenn eine Ruestung eingetragen ist (s. spriteBeine oben)
    // — ohne `ruest` bleibt der Koerper wie bisher komplett hautfarben (unveraendertes
    // Verhalten fuer die paar Kreaturen, die absichtlich keine Ruestung tragen).
    if(b.koerper)zeichne(koerperKey,64,0,0,null);
    else if(b.ruest)male(spriteBeine(koerperKey,b.haut,b.ruest,b.ruestTon),64,0,0);
    else zeichne(koerperKey,64,0,0,b.haut);
    // b.hose (Chris: "Spieler die wir haben checkt und korrigiert und denen auch mal Hosen
    // anzieht etc passend zum Outfit"): ECHTE Bein-/Hosenebene ueber dem Koerper, statt der
    // reinen Farbtausch-Naeherung von spriteBeine oben — fuer Faelle, wo ein passendes neues
    // Blatt vorliegt (anzug_hose_frau: Agent-Look; beine_frau: echte weibliche Platten-
    // Beinschienen). spriteRuest() ist hier absichtlich wiederverwendet (nicht nur fuer
    // `ruest` gedacht): dieselbe automatische Rampenerkennung faerbt z.B. beine_frau in
    // b.ruestTon ein, wenn die Ausgangsrampe erkannt wird, und laesst das Blatt unangetastet,
    // wenn nicht (anzug_hose_frau hat keine Ruestungsrampe und bleibt in seiner eigenen
    // Stoff-/Grau-Farbe).
    // Football-Beinschutz (fb_hose) ersetzt b.hose fuer die Dauer des Feldspiels — enge
    // Football-Hose statt Plattenbeinen/Anzughose, Damenschnitt ueber `weiblich` wie bei
    // leder_frau/plate_frau. Keine Teamfarbe hier (Chris' Auftrag nennt nur das Trikot,
    // s. spriteTeamStoff weiter unten) — spriteRuest() faerbt nur um, wenn b.ruestTon
    // gesetzt ist, sonst bleibt die natuerliche Stofframpe stehen, exakt wie bei jedem
    // anderen b.hose-Blatt oben.
    if(footballGear)male(spriteRuest("fb_hose"+(weiblich?"_frau":"")+"_"+ani,b.ruestTon),64,0,0);
    else if(b.hose)male(spriteRuest(b.hose+"_"+ani,b.ruestTon),64,0,0);
    // Von den zwanzig Koepfen haben nur die urspruenglichen fuenf (alien/human/lizard/
    // orc/wolf) ein eigenes Schlag-Blatt ("k*_slash") — die 23.08.-Nachladung und die
    // fuenfzehn spaeter eingebetteten Koepfe haben nur idle/walk/run/hurt/shoot. Ohne
    // Rueckfall verschwindet der Kopf im Nahkampf fuer die Dauer des Schlags komplett
    // (mehrfach von den Sprite-Agenten unabhaengig gefunden, u.a. bei Wu Tang/Catherine).
    // "shoot" ist die naechstliegende Ersatzpose (Ueberkopf-Ausfallschritt statt gar
    // nichts). Der weibliche Menschenkopf hat wie der maennliche ein eigenes Schlag-
    // Blatt — nur "human" hat ueberhaupt ein weibliches Kopf-Blatt (README), andere
    // Rassen bleiben unisex.
    // 26.08.: wolf_frau/orc_frau ergaenzt (kwolf_frau_*/korc_frau_*, volles Slash-Blatt
    // vorhanden) — echte weibliche Rassenkoepfe statt des bisherigen maennlichen Kopfs auf
    // einer weiblichen Figur.
    const kopfHatSlash=["alien","human","lizard","orc","wolf","wolf_frau","orc_frau"].includes(b.kopf);
    const kopfKey=(weiblich&&b.kopf==="human"?"khumanw_":"k"+b.kopf+"_")+
      (ani==="slash"&&!kopfHatSlash?"shoot":ani);
    // Katzenohren-BG hinter dem Kopf, damit die Ohrbasis vom Kopf-Sprite ueberdeckt wird —
    // dieselbe Reihenfolge wie beim Katzenschwanz-BG oben (vor der jeweiligen Kernebene).
    if(b.ohren==="katze")zeichne("katzenohrenbg_"+ani,64,0,0,null);
    zeichne(kopfKey,64,0,0,b.haut);
    if(b.ohren&&b.ohren!=="katze")zeichne("ohren_"+ani,64,0,0,b.haut);
    if(b.ohren==="katze")zeichne("katzenohrenfg_"+ani,64,0,0,null);
    // Football-Trikot (fb_trikot) ersetzt b.ruest fuer die Dauer des Feldspiels, IN
    // TEAMFARBE statt RUEST_TON (Chris' Auftrag "die 24 verfuegbaren Stofffarben ... sollten
    // nach Team eingefaerbt werden koennen") — dieselbe --home/--away-Quelle, die Ring,
    // Name und Mittellinie schon in Teamfarbe zeichnen (css(), s. Kommentar dort). Fehlt der
    // Token (css() liefert dann ""), bleibt spriteTeamStoff beim unveraenderten Blatt (siehe
    // Funktionskopf dort — kein Absturz, nur keine Einfaerbung). Schulterpolster (fb_schulter)
    // gleich danach, UEBER dem Trikot wie bei einer echten Football-Montur — bleiben in
    // natuerlicher Stofffarbe (b.ruestTon), das Team-Signal soll am Trikot sitzen, nicht an
    // jeder Ebene gleichzeitig.
    if(footballGear){
      const teamHex=css(u.side===0?"--home":"--away");
      male(spriteTeamStoff("fb_trikot"+(weiblich?"_frau":"")+"_"+ani,teamHex),64,0,0);
      zeichneR("fb_schulter"+(weiblich?"_frau":"")+"_"+ani,b.ruestTon);
    } else if(b.ruest)zeichneR(b.ruest+"_"+ani,b.ruestTon);
    // Haar/Bart/Krone kennen GAR KEIN Schlag-Blatt (nur idle/walk/run/hurt/shoot) —
    // derselbe Rueckfall, sonst verschwindet Haar/Bart/Krone bei jedem Nahkampf-Schlag
    // (King Arlen Morgolor, Cassandra, Jorund eingeschlossen).
    const zubehoerAni=ani==="slash"?"shoot":ani;
    if(b.haar)zeichneHaar(b.haar+"_"+zubehoerAni,b.haarTon||"brown");
    // Bart verschwindet unterm Gittervisier ohnehin, wie Krone/Hoerner/Kapuze unten —
    // ein Helm mit Facemask und ein wallender Rauschebart vertragen sich nicht.
    if(b.bart&&!footballGear)zeichneHaar("bart_"+zubehoerAni,b.haarTon||"brown");
    // fb_helm + fb_maske (Bascinet + Gittervisier) ersetzen b.helm fuer die Dauer des
    // Feldspiels — derselbe Charakter behaelt seinen eigenen Helm (falls vorhanden) in
    // jeder anderen Disziplin/der Arena, s. footballGear-Kommentar weiter oben.
    if(footballGear){
      zeichneR("fb_helm_"+ani,b.ruestTon);
      zeichneR("fb_maske_"+ani,b.ruestTon);
    } else if(b.helm)zeichneR("helm_"+ani,b.ruestTon);
    // Opus-Review-Fund (Sprite-Sichtcheck, 24.08.): stand VOR dem Helm — ein voller
    // Topfhelm ueberzeichnet die Hoerner komplett, sie waren de facto unsichtbar (Draco,
    // Bombblitzer, Steel Sinister — bei allen dreien ist im Originalbild ausdruecklich
    // ein GEHOERNTER Helm zu sehen, der Sprite zeigte einen glatten). Jetzt danach, damit
    // die Hoerner durch/ueber den Helm ragen, wie auf allen drei Kartenbildern.
    // b.hoerner==="gebogen" (26.08., Rassen-/Subclass-Luecken-Recherche): gebogene
    // Widderhoerner DIREKT am Kopf, ohne Helm-Herkunft — fuer Dyrth, dessen alter
    // "hoerner_"-Behelf aus dem Helm-Paket stammt. Gleiche b.haut-Faerbung wie die bisherige
    // Variante; b.hoerner bleibt sonst wie gehabt (true = alte Ebene).
    // Hoerner/Krone/Kapuze aus, solange der Football-Helm sitzt (Recherche Abschnitt 3.4
    // Stufe 1) — ein Bascinet mit Gittervisier deckt den ganzen Kopf, darunter waeren
    // Hoerner/Krone/Kapuze ohnehin unsichtbar oder wuerden ihn durchstossen.
    if(!footballGear){
      if(b.hoerner==="gebogen")zeichne("hoerner_gebogen_"+ani,64,0,0,b.haut);
      else if(b.hoerner)zeichne("hoerner_"+ani,64,0,0,b.haut);
      if(b.krone)zeichne("krone_"+zubehoerAni,64,0,0,null);
      // 16.10., Sprite-Fit 3-Sterne-Batch C: ton frueher IMMER null (Kapuze strukturell
      // nicht umfaerbbar, s. Kommentar bei Whispra/Umbra "kapuze bleibt naturfarben").
      // zeichne()/sprite() nutzen aber dieselbe generische faerbe()-Funktion wie JEDE
      // andere Ebene — spriteRuest() (fuer ruest/hose) erkennt die Quellrampe nur VORHER
      // explizit ueber quellRampeRuest()/RUEST_QUELLEN. b.ruestTon durchreichen reicht
      // deshalb nicht automatisch; kapuze_walk nutzt denselben Leder-Rohton wie ruest:
      // "leder"/"leder_frau" (gleiches Asset-Set), spriteRuest() erkennt das ueber
      // dieselbe 50%-Pixelvergleichsschwelle wie bei jeder anderen Leder-Ebene — KEIN
      // neuer RUEST_QUELLEN-Eintrag noetig, reine Wiederverwendung der bestehenden
      // Erkennung. Per renderProbe gegengeprueft (Umbra/Whispra/Shadowsage/Taryn): faerbt
      // jetzt tatsaechlich um, wenn b.ruestTon gesetzt ist; bei allen anderen Kapuzen-
      // Traegern ohne ruestTon (Myrkos, Vargan, Bana, Kento, ...) bleibt ton===undefined,
      // also exakt das alte Verhalten (keine Regression).
      if(b.kapuze)male(spriteRuest("kapuze_"+ani,b.ruestTon),64,0,0);
      // Zwiebelkopf (Byrd, s. zeichneZwiebelKopf-Kommentar oben): ERSETZT den Kopf optisch,
      // deshalb NACH dem Kopf-Sprite gezeichnet (verdeckt ihn), genau wie Kamera bei Vigil.
      // cy=y-30*Z naehert die Kopfmitte eines 64px-Standardkoerpers an (Kopf-Box startet bei
      // y-46*Z, typische LPC-Kopfmitte liegt ~16px tiefer) — keine Pixel-Vermessung wie bei
      // der Kamera (kein Blatt zum Nachmessen vorhanden), aber per renderProbe visuell
      // gegengeprueft (s. PR-Vorschau-Screenshot).
      if(b.zwiebelkopf)zeichneZwiebelKopf(ctx,x,y-30*Z,Z);
      // Becher-Requisite (Orakelpfropf, s. zeichneEimerKopf-Kommentar oben) — gleiche cy-
      // Naeherung wie beim Zwiebelkopf (Kopfmitte eines 64px-Standardkoerpers).
      if(b.eimerkopf)zeichneEimerKopf(ctx,x,y-30*Z,Z);
      // Kuchen-Requisite (Byrnja, s. zeichneKuchenKopf-Kommentar oben) — ersetzt den Kopf
      // wie der Zwiebelkopf, gleiche cy-Naeherung.
      if(b.kuchenkopf)zeichneKuchenKopf(ctx,x,y-30*Z,Z);
      // Ring-/Void-Gesicht (Lady Mournvale) und uebergrosser Puppenkopf (Lys Puppenkopf,
      // s. beide Kommentare oben) — gleiche cy-Naeherung wie Zwiebel/Eimer/Kuchen.
      if(b.ringgesicht)zeichneRinggesicht(ctx,x,y-30*Z,Z);
      if(b.puppenkopf)zeichnePuppenKopf(ctx,x,y-30*Z,Z);
    }
    if(b.schwanz==="katze")zeichne("katzenschwanzfg_"+ani,64,0,0,null);
    else if(b.schwanz)zeichne("schwanzfg_"+ani,64,0,0,b.haut);
    if(bogen&&ani==="shoot")zeichneWaffe("bogen_shoot",64,0,0);
    // Idle-Haltepose fuer den Bogen (s. ausfuehrlichen Kommentar bei zeichneWaffeRuhend
    // weiter oben) -- Spalte 10, additiv neben der bestehenden shoot-Zeile direkt darueber.
    if(bogen&&ani==="walk")zeichneWaffeRuhend(waffenBild("bogen_shoot",false),64,0,0,10);
    // Feuerwaffe bleibt in der Hand, solange der Kaempfer steht (Chris' Vorbild: ein Soldat
    // legt seine Waffe nicht ab) — anders als Schwert/Bogen, die nur waehrend ihres eigenen
    // Angriffs-Frames erscheinen, weil ihre Blaetter genau darauf zugeschnitten sind.
    if(feuerwaffe&&!u.down)zeichneWaffenbild(waffeEffektiv+"_walk");
    // Muendungsfeuer: optionaler Zusatz-Layer, nur waehrend der Schusspose sichtbar und nur
    // auf den letzten Frames des Waffen-Zyklus (angenaeherter Abzugsmoment — das Blatt selbst
    // traegt keine Frame-genaue Blitz-Markierung, s. quellen.json).
    if(feuerwaffe&&ani==="shoot"&&!u.down&&waffenF>=WAFFEN_N-3)zeichneWaffenbild("muendungsfeuer_walk");
    if(!feldspiel&&waffeEffektiv==="schwert"&&ani==="slash"){zeichneWaffe("schwertfg_slash",128,-32,-32);zeichneZweitwaffe("schwertfg_slash",128,-32,-32);}
    if(!feldspiel&&waffeEffektiv==="axt"&&ani==="slash")zeichneWaffeB("axt_fg",192,-64,-64);
    if(!feldspiel&&waffeEffektiv==="stab"&&ani==="slash")zeichneWaffeB("t_stab_fg",192,-64,-64);
    if(!feldspiel&&waffeEffektiv==="zweihaender"&&ani==="slash")zeichneWaffeB("zweihaender_fg",192,-64,-64);
    // fg-Gegenstueck zur bg-Idle-Haltepose oben (s. Kommentar bei zeichneWaffeRuhend) --
    // gleiche Spalte 0, additiv neben den vier slash-Zeilen direkt darueber.
    if(!feldspiel&&waffeEffektiv==="schwert"&&ani==="walk"){zeichneWaffeRuhend(waffenBild("schwertfg_slash",false),128,-32,-32,0);zeichneWaffeRuhendZweitwaffe("schwertfg_slash",128,-32,-32,0);}
    if(!feldspiel&&waffeEffektiv==="axt"&&ani==="walk")zeichneWaffeRuhend(waffenBild("axt_fg",true),192,-64,-64,0);
    // Spalte 1, nicht 0 -- s. ausfuehrliche Begruendung beim bg-Aufruf weiter oben.
    if(!feldspiel&&waffeEffektiv==="stab"&&ani==="walk")zeichneWaffeRuhend(waffenBild("t_stab_fg",true),192,-64,-64,1);
    if(!feldspiel&&waffeEffektiv==="zweihaender"&&ani==="walk")zeichneWaffeRuhend(waffenBild("zweihaender_fg",true),192,-64,-64,0);
    if(schildAn)zeichneSchild("schild_fg");
    if(b.umhang&&!footballGear)zeichneSchild("umhang_fg");
    if(b.fluegel==="federn")zeichne("fluegel_federn_fg_"+ani,64,0,0,null);
    else if(b.fluegel==="fledermaus")zeichne("fluegel_fledermaus_fg_"+ani,64,0,0,null);
    else if(b.fluegel)zeichneFluegel("z_fluegel_fg");
    // "kopf"/"koerper" zuletzt und ueber allen Ebenen (Helm/Hoerner/Haar eingeschlossen),
    // damit der Effekt sichtbar darueber liegt statt darunter verdeckt zu werden. "koerper"
    // gab es urspruenglich nur im vollbild-Zweig oben (Lava Golem/Terradon) — hier fuer
    // normale Sprites nachgezogen (Krolach: Eis "im Rumpf eingelassen"; Krag'Zul: Energie
    // "in Brust und Rissen"; Nocture: formlose Schattengestalt ohne einzelnen Kopf-Fokus),
    // dieselben Koordinaten wie beim Vollbild-Zweig (Z war hier frueher immer 1 — seit
    // Chris' Groessen-Sheet ist es groesseFaktor(u.groesse), s. Kommentar am Funktionsanfang).
    // HOCKEYSCHLAEGER. Er gehoert an die HAND, nicht an die Figurmitte — die Handpunkte
    // sind am Sprite ausgemessen (docs/design/sprite-handpunkte.md, Blatt body_walk/
    // bodyw_walk, Zellkoordinaten 0..63) und werden hier mit demselben Massstab
    // umgerechnet, den male() oben benutzt: eine Zellkoordinate (cx,cy) liegt auf dem
    // Bildschirm bei x-32*Z+cx*Z und y-46*Z+cy*Z.
    //
    // Nur im Profil (links/rechts) ist die Hand am Sprite ueberhaupt als eigene Kontur zu
    // sehen; von vorn und hinten liegen beide Haende auf gleicher Hoehe. Die Tabelle
    // nimmt jeweils die Hand, die dem Betrachter naeher ist.
    if(feldspiel&&istHockey()&&!u.down){
      const hp=HOCKEY_HAND[r]||HOCKEY_HAND[2];
      // Welche Haltung: waehrend eines Schusses laeuft die Sequenz aus HOCKEY_SCHUSS,
      // sonst haelt er den Schlaeger. `schussSeit` startet bewusst NICHT bei 0, sondern am
      // Beginn des Durchzugs — der Puck ist im selben Bild schon unterwegs (wirf() setzt
      // den Flug), ein Ausholen davor waere eine Bewegung, die zeitlich nach ihrer eigenen
      // Wirkung kaeme. Das Vorholen ist damit noch nicht gebaut; es braucht eine
      // Vorwegnahme im Motor (der Schuss muesste eine Sekunde vor seiner Aufloesung
      // feststehen) und gehoert in eine eigene Runde.
      const pose=u.schussSeit!=null?hockeySchussPhase(u.schussSeit,u.schussArt).phase:"halten";
      zeichneHockeyschlaeger(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,pose);
    }
    // HANTEL. Dasselbe Muster wie der Hockeyschlaeger direkt oberhalb: `feldspiel` ist
    // hier `true`, weil zeichneHeben() diesen Parameter genauso erzwingt wie fuer die
    // Feldspiel-Korblegerpose (s. Kommentar am Aufruf dort) — istHeben() selbst prueft
    // zusaetzlich istBuehne(disc)/buehneDisc (s. Kommentar an istHeben oben), nicht nur
    // diesen Parameter. u.vizPhase (stepHeben(), Ziel 1) liefert boden/antritt/zug/hoch/
    // ablage aus einer echten Zustandsmaschine statt eines Fortschrittsbalkens — fuer den
    // wartenden Gegner bleibt es "boden". Fallback auf das alte hebePhase() (Balken aus
    // buehneAkt/art.rundenDauer), SOLANGE u.vizPhase noch null ist — derselbe
    // "solange vizX==null"-Vertrag wie bei stepKuer.
    if(feldspiel&&istHeben()&&!u.down){
      // Ueber DISZIPLIN_PROP.gewichtheben statt direkt ueber HEBEN_HAND/zeichneHantel (PR
      // 0.2) — reine Aufrufpfad-Umleitung, `prop.hand`/`prop.zeichne` SIND dieselben Objekte/
      // Funktionen wie vorher, keine Kopien, deshalb bit-identisches Ergebnis. Seit 13.09.
      // ueber dieselbe Hilfsfunktion wie die zwei frueher zurueckkehrenden Zweige oben
      // (hantelAnPunkt, s. dort) — damit es die Umrechnung Zellkoordinate->Bildschirm
      // genau EINMAL in dieser Funktion gibt und die drei Faelle nicht auseinanderlaufen
      // koennen. `blickAus(u)` dort ist dasselbe `r`, das hier schon berechnet ist.
      // SPANNE STATT HANDPUNKT (zweite Runde 13.09., s. hantelAnPunkt/HEBEN_PHASEN): fuer
      // den Standardkoerper ist das die gemessene Landmarken-Spanne Scheitel 11,4 ..
      // Sohle 62,3, also GENAU die Kalibrierung, aus der die Anteile gerechnet sind —
      // dieser Zweig zeichnet dadurch pixelgleich wie vorher. `prop.hand` bleibt fuer den
      // DISZIPLIN_PROP-Vertrag stehen, wird vom Hantel-Pfad aber nicht mehr gelesen: eine
      // Faust bestimmt keine Stangenhoehe (s. dort).
      hantelAnPunkt(HEBEN_KOERPER_STD,r);
    }
    // SCHACHUHR. Dasselbe Muster wie Hockeyschlaeger/Hantel direkt oberhalb (PR 0.2,
    // DISZIPLIN_PROP) — Ziel 5 (Opus-Plan 09-10, Abschnitt 5.1, Speed-Schach A3 20->25).
    // `feldspiel` erzwingt hier `true`, weil zeichneSchach() (wie zeichneHeben()) diesen
    // Parameter fuer ihre zwei Fokus-Spieler setzt (s. Kommentar dort) — dieselbe Weiche
    // schaltet bei u.lunge>0 auf die "shoot"-Pose statt eines Schwert-/Bogen-Schwungs
    // (kein Schachspieler zieht am Brett ein Schwert). Phase kommt aus u.vizUhrSchlagT
    // (stepSchach(), rein praesentational, s. Vertrag bei buehnenBewegung) — "schlag"
    // waehrend die Hand gerade auf den Knopf trifft, sonst "ruhend".
    if(feldspiel&&istSchach()&&!u.down){
      const prop=DISZIPLIN_PROP["speed-schach"];
      const hp=prop.hand[r]||prop.hand[2];
      prop.zeichne(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,(u.vizUhrSchlagT>0)?"schlag":"ruhend");
    }
    // KUFE. Dasselbe Muster wie Hockeyschlaeger/Hantel direkt oberhalb, nur am FUSS statt
    // an der Hand verankert (s. Kommentar bei FUSS_EISKUNSTLAUF/DISZIPLIN_PROP.eiskunstlauf
    // oben) — Welle 1, Opus-Plan 09-10 Abschnitt 4.4, A3 15->25. `feldspiel` ist hier
    // ebenfalls `true`, weil zeichneDuett() denselben erzwungenen Aufruf wie zeichneHeben()
    // nutzt (s. Kommentar am Hantel-Block oben); istEis() prueft zusaetzlich istBuehne(disc)/
    // buehneDisc, nicht nur diesen Parameter.
    if(feldspiel&&istEis()&&!u.down&&!u.vizOhneKufe){
      const prop=DISZIPLIN_PROP.eiskunstlauf;
      const fp=prop.fuss[r]||prop.fuss[2];
      prop.zeichne(ctx,x-32*Z+fp.x*Z,y-46*Z+fp.y*Z,Z,r,u.vizPhase,eiskunstlaufKostuemfarbe(u));
    }
    // SCHLAEGER. Dasselbe Muster wie Hantel/Schachuhr/Kufe direkt oberhalb (DISZIPLIN_PROP,
    // Feinschliff 14.09.) — Tennis hatte bislang KEINE eigene Requisite (DISZIPLIN_WAFFE.
    // tennis:null, ein Schlaeger ist keine Waffe, s. Kommentar dort). `feldspiel` erzwingt
    // hier `true`, weil zeichneTennis() (wie zeichneHeben()/zeichneSchach()) diesen
    // Parameter fuer ihre eigenen Teilnehmer setzt; istTennis() prueft zusaetzlich
    // istBuehne(disc)/buehneDisc, nicht nur diesen Parameter.
    if(feldspiel&&istTennis()&&!u.down&&!tennisSchlaegerAus){
      const prop=DISZIPLIN_PROP.tennis;
      const hp=prop.hand[r]||prop.hand[2];
      prop.zeichne(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,(u.lunge>0)?"schlag":"ruhend");
    }
    // DEGEN. Dasselbe Muster wie Schlaeger/Schachuhr/Hantel/Kufe direkt oberhalb
    // (DISZIPLIN_PROP, Ziel 10, 16.09.) — Fechten hatte bislang keine eigene Requisite (nur
    // die globale "slash"-Overlay-Waffe, s. Kommentar bei FECHTEN_HAND oben, die in der
    // stehenden Grundstellung nie griff). `feldspiel` erzwingt hier `true`, weil
    // zeichneFechten() (wie zeichneTennis()/zeichneSchach()) diesen Parameter fuer ihre
    // eigenen Teilnehmer setzt; istFechten() prueft zusaetzlich istBuehne(disc)/buehneDisc,
    // nicht nur diesen Parameter. Phase kommt aus u.vizFechtPhase (stepFechten(), rein
    // praesentational) — "engarde" solange stepFechten() noch nie gelaufen ist.
    if(feldspiel&&istFechten()&&!u.down){
      const prop=DISZIPLIN_PROP.fechten;
      const hp=prop.hand[r]||prop.hand[2];
      prop.zeichne(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,u.vizFechtPhase||"engarde");
    }
    // LUPE (DISZIPLIN_PROP, PR 3, I-Spy-Buehnenbild/-Bewegung, Konzept 5.3) -- dasselbe
    // Muster wie Schlaeger/Schachuhr/Hantel/Kufe/Degen oberhalb, mit EINER Ausnahme: die
    // fuenf Requisiten oberhalb sind waehrend der GANZEN Auftrittsdauer sichtbar, die Lupe
    // NUR waehrend u.vizPhase==="suchen" (stepSchatzsuche(), rein praesentational) -- ein
    // Detektiv traegt sie nicht, waehrend er zur naechsten Truhe laeuft oder jubelt.
    // `feldspiel` erzwingt hier `true`, weil zeichneSchatzsuche() (wie
    // zeichneTennis()/zeichneFechten()) diesen Parameter fuer ihre eigenen Teilnehmer setzt;
    // istIspy() prueft zusaetzlich istBuehne(disc)/buehneDisc, nicht nur diesen Parameter.
    if(feldspiel&&istIspy()&&!u.down&&u.vizPhase==="suchen"){
      const prop=DISZIPLIN_PROP["i-spy"];
      const hp=prop.hand[r]||prop.hand[2];
      // I4: siebtes Argument (Fundstufe), s. Kommentar an der Vollbild-Aufrufstelle oben.
      prop.zeichne(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,"suchen",u.vizIspyStufe);
    }
    // MIKROFON (PR S2, Gesang-Act, s. DISZIPLIN_PROP.showcase/zeichneMikrofon oben) -- ANDERS
    // als die fuenf Requisiten oberhalb (Hantel/Schachuhr/Kufe/Schlaeger/Degen) NICHT ueber
    // `feldspiel&&istXxx()` gegated: Showcase zeichnet nicht ALLE Teilnehmer einer Disziplin
    // mit derselben Requisite, sondern nur den einen gerade aktiven Performer mit dem
    // Gesang-Act. u.vizMikro (bool) traegt deshalb die ganze Gating-Logik allein -- gesetzt
    // von stepShowcase() ausschliesslich auf diesem einen Teilnehmer, s. dort.
    if(u.vizMikro&&!u.down){
      const prop=DISZIPLIN_PROP.showcase;
      const hp=prop.hand[r]||prop.hand[2];
      prop.zeichne(ctx,x-32*Z+hp.x*Z,y-46*Z+hp.y*Z,Z,r,(u.lunge>0)?"canto":"ruhend");
    }
    // SHOWCASE-ZAUBERSHOW (PR S2, Konzept Abschnitt 4.3): u.vizEffekt ueberschreibt b.effekt
    // komplett -- gesetzt von stepShowcase() ausschliesslich auf dem aktiven Zaubershow-
    // Performer (auch fuer Charaktere OHNE eigenes b.effekt, dann mit einem Ersatztyp aus
    // istHeiler()/"arkan", s. dort). Fuer jeden anderen Teilnehmer/jede andere Disziplin
    // bleibt u.vizEffekt immer `undefined`, `effU` faellt dann 1:1 auf b.effekt zurueck --
    // bit-identisch zum bisherigen Verhalten.
    const effU=u.vizEffekt||b.effekt;
    if(effU&&!u.down){
      if(effU.pos==="kopf"){
        // streuung/hoehe sind optionale Ueberschreibungen im BAU-Eintrag (s. Gram:
        // "wirklich dezent, als waeren es seine Haare" — enger und dichter am Kopf statt
        // der Default-Werte 6/[56,34]).
        const streuung=effU.streuung!=null?effU.streuung:6;
        const hoehe=effU.hoehe||[56,34];
        zeichnePartikelEffekt(x,y-hoehe[0]*Z,y-hoehe[1]*Z,streuung*Z,effU.typ);
      }
      else if(effU.pos==="koerper"){
        const streuungK=effU.streuung!=null?effU.streuung:9;
        zeichnePartikelEffekt(x,y-44*Z,y+16*Z,streuungK*Z,effU.typ);
      }
    }
    // Riss ueber der fertigen Ruestung/Haut, aus demselben Grund wie b.effekt zuletzt
    // gezeichnet wird (s. Kommentar oben): sonst verdeckt Ruestung/Helm/Haar ihn wieder.
    // Auf Herzhoehe begrenzt (y-30..y-18, vorher y-26..y-2 — s. ausfuehrliche Herleitung
    // beim Vollbild-Aufruf oben, Chris live in der Arena 13.10.: "der eher auf seiner
    // herz höhe wäre" statt fast bis zu den Beinen) — der Kopf hat schon sein eigenes
    // feuereffekt-Glimmen (b.effekt.pos==="kopf"), der Riss gehoert auf den oberen
    // Panzer/Torso (Bildbefund "geschuppte Magmahaut"), nicht mitten durchs Gesicht und
    // nicht bis in Bauch/Beine. Breite 7*Z->4*Z aus demselben Proportionsgrund wie beim
    // Vollbild-Aufruf oben (halbe Hoehe, sonst wirkt der Zickzack geduckt statt laenglich).
    if(b.gluehenderRiss&&!u.down)zeichneRiss(x,y-30*Z,y-18*Z,4*Z);
    // b.leuchtenderBauch (04.09., s. Kommentar bei zeichneLeuchtenderBauch oben): tiefer als
    // der Riss-Bereich (y-26..y-2, "Brust/Rumpf") sitzt der BAUCH direkt darueber der Beine —
    // Mittelpunkt y-9*Z, Radius 11*Z (per renderProbe-Vorher/Nachher-Screenshot gegen
    // public/portraits/bloater.jpg abgeglichen: deutlich groesser als jeder Partikel-Effekt,
    // ragt bewusst seitlich über die duenne Zombie-Silhouette hinaus — genau das "zentrale,
    // unuebersehbare Merkmal" aus dem Bildbefund, nicht nur ein Farbtupfer auf dem Koerper).
    if(b.leuchtenderBauch&&!u.down)zeichneLeuchtenderBauch(ctx,x,y-9*Z,11*Z);
    if(b.geist)ctx.globalAlpha=1;
    // GESICHTSMARKE FUER SPIELER OHNE EIGENE FIGUR (18.11., s. ohneEigeneFigur()).
    if(b===BAU_STD&&!u.down&&!u.vizOhneMarke&&ohneEigeneFigur(u.n))zeichneGesichtsMarke(ctx,u,x,y-GESICHTSMARKE_HOEHE*Z,Z);
  }
  // SPIELER OHNE EIGENE FIGUR (Chris' Live-Befund 18.11., Spieltag 1: "Crimson Shadow, Fungor und
  // Nukka klettern als dieselbe generische glatzkoepfige Figur, nur Abyssalfin echt"). URSACHE: kein
  // Ladefehler und keine fehlende Pose -- diese Spieler HABEN keinen PixelLab-Satz. Der Figuren-Index
  // (data/generated/figuren-sprites.json -> battle-mode.figuren.js) fuehrt 361 Spieler von 2984; wer
  // fehlt, faellt auf BAU_STD, und seit die alten LPC-Baukasten-Eintraege am 30.10. abgeschaltet
  // wurden, sieht jeder davon gleich aus. Neue Figuren bestellen ist gesperrt (CLAUDE.md, PixelLab).
  // Mit dem, was da ist, wird der Platzhalter wenigstens unterscheidbar: ueber dem Kopf steht das
  // PORTRAET des Spielers als runde Marke (dasselbe Bild, das die Kaderleiste/Spielerkamera schon
  // zeigen, `battlePortraitBild`), und die Kaderleiste zeigt fuer ihn nur noch das Portraet statt
  // eines zweiten, nichtssagenden Platzhalters. Nur ueber HTTP (PIXEL_FIGUR_AKTIV): unter file://
  // (Messlaeufe, renderProbe) bleibt jedes Bild unveraendert. Reine Anzeige, liest nur u.n/u.down.
  // 13.12.: Mittelpunkt der Marke ueber dem Fuss in Figurenhoehen-Einheiten (Z). Die Standardfigur ist ~36 Einheiten hoch; die Marke (Radius 11)
  // sitzt auf dem Kopf statt frei in der Luft (vorher 58: schwebte bei grossen Figuren, z. B. Zeitfahren-Iso, weit ueber dem Kopf).
  const GESICHTSMARKE_HOEHE=46;
  const schwebeBoxenAnzeige=[];   // die im laufenden Bild gezeichneten Schwebetexte (Mitte, Hoehe, halbe Breite); 70-01 fuellt sie, der Einblender der Beziehungen (82-02) weicht ihnen aus
  const gesichtsMarken=[];   // Bildstellen der Marken im laufenden Bild (Mittelpunkt, Radius); 70-01 leert sie je Bild und haelt Schwebetexte davon fern (reine Anzeige)
  function ohneEigeneFigur(name){
    return !!name&&PIXEL_FIGUR_AKTIV&&!BAU[name]&&!Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,name);
  }
  function zeichneGesichtsMarke(ctx,u,x,yMitte,Z){
    const e=battlePortraitBild(u);
    if(!e.geladen||e.fehler)return;
    // 21.11.: groesser (vorher 8*Z) und mit Teamfarbe im Ring -- die Marke ist das EINZIGE, woran man einen Spieler ohne
    // PixelLab-Figur (rund 88 % der Spieler, s. ohneEigeneFigur) von seinen Nachbarn unterscheidet.
    const r=Math.max(7,11*Z);
    gesichtsMarken.push({x,y:yMitte,r});
    ctx.save();
    ctx.beginPath(); ctx.arc(x,yMitte,r,0,Math.PI*2); ctx.closePath();
    ctx.fillStyle="rgba(8,10,14,.85)"; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(e.im,x-r,yMitte-r,2*r,2*r);
    ctx.restore();
    ctx.lineWidth=Math.max(1.5,2*Z);
    const seite=u.side!=null?u.side:u.seite;
    ctx.strokeStyle=seite===0?"#f0a04a":seite===1?"#4cc3d9":"rgba(242,233,216,.9)";
    ctx.stroke();
    ctx.restore();
  }

  // SKILLS — Struktur aus Eslabong uebernommen, Zahlen bleiben unsere.
  // Ihr "DMG: 20" ist der Normalschuss; daraus wird ein MULTIPLIKATOR auf den
  // attributbasierten Schaden. So bleibt die Kette Marktwert -> Attribute -> Schaden intakt.
  const SKILLS={
    shoot:{id:"shoot",name:"Shoot",stufe:"Common",art:"Grundschuss",
      text:"Aufladbarer Bogenschuss. Zum Zielen muss er stehen (0,25 s) — laufen und schießen geht nicht.",flavour:"Straight to the point.",
      basis:20,cd:0.35,mult:1.0,reichweite:280,knock:40,ladung:0.6,zielzeit:0.25,mp:0,sp:0},
    dash:{id:"dash",name:"Light Dash",stufe:"Common",art:"Ausweichrolle",
      text:"Rolle zur Seite, 0,3 s unverwundbar.",flavour:"If I'm not wearing armor, I'ma take advantage of it!",
      mult:0,strecke:150,dauer:0.3,cd:3,mp:0,sp:20},
    barrage:{id:"barrage",name:"Archer Barrage",stufe:"Common",art:"Salve",
      text:"Sprung rückwärts, dann fünf Pfeile in schneller Folge.",flavour:"Quantity and escape over Quality",
      basis:20,mult:0.25,schuss:5,reichweite:340,knock:30,cd:12,castzeit:0.3,sprung:90,mp:20,sp:0}
  };
  const ARCHER=["shoot","dash","barrage"];
  // MATRIARCH — Support-Paladin: am Leben halten, stoeren, mit dem Hammer Ordnung machen.
  // Dieselbe Umrechnung wie beim Archer: ihr "DMG: 9" ist der Grundschlag, daraus wird ein
  // Multiplikator auf den attributbasierten Schaden. Reichweiten, Rueckstoss, Abklingzeiten
  // und Kosten sind uebernommen.
  Object.assign(SKILLS,{
    slash:{id:"slash",name:"Paladin Slash",stufe:"Common",art:"Hammerschlag",
      text:"Schneller heiliger Schlag auf 23. Aufgeladen reicht er 60 weit, macht +15–75 % Schaden und stößt mit 219 zurück — dafür 0,6 s länger. Er lädt nur auf, wenn der schnelle Schlag nicht hinreicht.",
      flavour:"Order, applied by hand.",
      basis:9,cd:0.3,mult:1.0,schwer:{von:1.15,bis:1.75},reichweite:23,reichweiteSchwer:60,knock:219,halten:0.6,mp:0,sp:8},
    heavydash:{id:"heavydash",name:"Heavy Dash",stufe:"Common",art:"Sturmschritt",
      text:"Gewichtiger Satz nach vorn auf das eigene Ziel, 0,4 s unverwundbar. Bricht durch, wer sich dazwischenstellt.",
      flavour:"A powerful, weighted dash for armored units.",
      mult:0,strecke:100,dauer:0.4,cd:5,mp:0,sp:30},
    shield:{id:"shield",name:"Blessed Shield",stufe:"Common",art:"Schutzsegen",
      text:"Legt einem Verbündeten einen Schild auf, der 8 s lang die nächsten 50 Schaden schluckt.",
      flavour:"Nobody falls today.",
      mult:0,schild:50,dauer:8,cd:12,castzeit:0.5,mp:60,sp:0}
  });
  const MATRIARCH=["slash","heavydash","shield"];
  // FIGHTER — Tank/Bruiser: Druck machen, Gegner festnageln, Formationen aufbrechen.
  // Dieselbe Umrechnung wie ueberall: die Schadenszahlen des Kits werden zu Multiplikatoren
  // auf den attributbasierten Schaden, die Reichweiten, Rueckstoesse, Betaeubungen und
  // Abklingzeiten kommen unveraendert aus dem Kit.
  Object.assign(SKILLS,{
    fslash:{id:"fslash",name:"Slash",stufe:"Common",art:"Schwertschlag",
      text:"Einfacher Schwertschlag auf 18. Aufgeladen reicht er 50 weit, macht +15–75 % Schaden und stößt mit 375 zurück — dafür 1 s länger. Er lädt nur auf, wenn der schnelle Schlag nicht hinreicht.",
      flavour:"The generic swing. Truly, a pinnacle of game design.",
      basis:12,cd:0.3,mult:1.0,schwer:{von:1.15,bis:1.75},reichweite:18,reichweiteSchwer:50,knock:375,halten:1.0,mp:0,sp:3},
    mdash:{id:"mdash",name:"Medium Dash",stufe:"Common",art:"Ausweichschritt",
      text:"Ausgewogener Satz nach vorn auf das eigene Ziel, 0,3 s unverwundbar.",
      flavour:"Standard balanced Dash.",
      mult:0,strecke:130,dauer:0.3,cd:4,mp:0,sp:20},
    ram:{id:"ram",name:"Battering Ram",stufe:"Common",art:"Sturmangriff",
      text:"Stürmt bis zu 325 weit los, nimmt den Ersten mit, der im Weg steht, räumt damit alle anderen auf der Bahn weg und schleudert sie nach vorn. Betäubt 0,8 s.",
      flavour:"Catch the first enemy on your charge, use them to batter through others.",
      basis:22,mult:1.0,reichweite:325,knock:375,stun:0.8,cd:12,castzeit:0.2,mp:0,sp:15}
  });
  const FIGHTER=["fslash","mdash","ram"];

