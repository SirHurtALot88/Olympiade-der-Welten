  function bodenSpurt(){
    // GRUNDSTOCK: Hoellenschlund-Ambiente enden lassen, sobald keine Zeitfahren-Bahn mehr gezeichnet wird.
    if(zfAmbienteAn&&!BA().zeitfahren)zfAmbienteTon(false);
    // Publikums-Loop beenden, falls wir GERADE von Takeshi's Castle herkommen (s.
    // bodenTakeshiRoute oben) und jetzt eine andere Bahn-Disziplin zeichnen, ohne dass
    // zwischendurch reset() lief -- dasselbe Bookkeeping wie bodenBuehne() fuer
    // hebenPublikumAn.
    if(!istRoute()&&takeshiPublikumAn){ tonLoopStop(); takeshiPublikumAn=false; }
    // DASSELBE FUER STAFFEL (Ziel 6, A4): Publikums-Loop beenden, falls wir GERADE vom
    // Oval herkommen und jetzt eine andere Bahn-Disziplin zeichnen, ohne dass zwischendurch
    // reset() lief -- s. staffelPublikumAn/bodenSpurtOval() unten.
    if(!istOval()&&staffelPublikumAn){ tonLoopStop(); staffelPublikumAn=false; }
    // HYROX-HALLENRUNDE (Stufe 2, Design-Dokument 7.7): EINE Weiche fuer Boden UND Laeufer
    // (istHyroxHalle()), dasselbe Prinzip wie bei Takeshis Route zwei Zeilen unten -- Boden
    // und Figuren koennen so nie auseinanderlaufen.
    if(istHyroxHalle())return bodenHyroxHalle();
    // TAKESHI LAEUFT UEBER DIE KARTE, nicht ueber das Bahn-Rechteck. Eine Weiche fuer
    // Boden UND Laeufer (istRoute()), damit beide nie auseinanderlaufen koennen.
    if(istRoute())return bodenTakeshiRoute();
    // STAFFEL LAEUFT AUF DEM OVAL, nicht auf der geraden Bahn — dieselbe Weiche,
    // dieselbe Garantie: `laeuferXY()`/`ovalPunkt()` und `bodenSpurtOval()` lesen
    // beide `istOval()`, koennen also nie auseinanderlaufen.
    if(istOval())return bodenSpurtOval();
    // ZEITFAHREN BEKOMMT EIN SICHTBARES HOEHENPROFIL statt der reinen HUD-Zahl (Opus-Plan
    // Zehn-Disziplinen 09-10, Abschnitt 9.2, s. bodenZeitfahren()-Kommentar unten fuer den
    // vollen Befund) — dieselbe Weiche wie istRoute()/istOval() zwei Zeilen darueber, nur
    // auf das deskriptive Flag statt eine eigene ist*()-Funktion gegated (kein zweiter
    // Zustand noetig, `BA().zeitfahren` steht bereits seit PR 0.3 fest).
    if(BA().zeitfahren)return bodenZeitfahren();
    // CLIMBING BEKOMMT EINE ECHTE, VERTIKALE WAND (Climbing-Neubau PR 1, 24.09., ersetzt die
    // additive Textur vom 17.09.) — dieselbe Weiche wie zeitfahren zwei Zeilen darueber, nur
    // auf `BAHN_ART.climbing.climbing` gegated (rein deskriptiv seit 14.09., ohne Wirkung auf
    // Rezept/Matrix/wert(), s. Kommentar dort). Kein neues Flag noetig; `bodenWand()` zeichnet
    // komplett selbst (kein `bodenSpurtGerade()`-Aufruf mehr, s. dort) und ersetzt damit
    // `bodenClimbing()`.
    if(istWand())return bodenWand();
    return bodenSpurtGerade();
  }

  // Der gemeinsame Code fuer die GERADE Bahn (Spurt, Staffel-Warteschlange-Fallback,
  // Climbing, Takeshi ohne Route) — ausgegliedert aus bodenSpurt() (vorher der Rest der
  // Funktion inline), damit bodenZeitfahren() ihn per Aufruf wiederverwenden und danach nur
  // das Hoehenprofil AUFSETZEN kann, statt Hintergrund/Bahn/Zaun/Ziellinie ein zweites Mal
  // zu zeichnen. Fuer Spurt/Staffel/Climbing/Takeshi (istRoute()/istOval()/zeitfahren alle
  // false) bit-identisch zum Vorherstand — nur der Funktionskoerper zog eine Ebene tiefer,
  // keine Zeile darin hat sich veraendert.
  function bodenSpurtGerade(){
    // Der Hintergrund ueber/unter der Bahn ist nur bei grasnahen Disziplinen gruen
    // (Spurt, Staffel). Eine Kletterwand oder ein Asphaltkurs (BA().baeume===false)
    // bekommt stattdessen ihre eigene Bahnfarbe als Flaeche — sonst stuende an einer
    // Steinwand ploetzlich Wiese, nur weil dieselbe Zeichenfunktion beide bedient.
    const grasHintergrund=BA().baeume!==false;
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): HYROX-Halle der
    // PixelLab-Szene -- Publikum oben/unten, blauer Laufbahnbelag genau im Bahnband oben..unten.
    // Ersetzt Rasen, Baeume, Bahnfuellung und Zaun; Bahnlinien, Stationen (aus HUERDEN_N/camX, also
    // genau wie das Rennen rechnet), Start, Ziel und Beschriftung zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    if(grasHintergrund){
      const rasen=aMust("rasen");
      if(rasen){ ctx.fillStyle=rasen;ctx.fillRect(0,0,W,H);
        const v=ctx.createLinearGradient(0,0,0,H);
        v.addColorStop(0,"rgba(0,0,0,.28)");v.addColorStop(0.5,"rgba(0,0,0,0)");
        v.addColorStop(1,"rgba(0,0,0,.30)");
        ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
      } else {
        const g=ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,"#2f4a2a");g.addColorStop(1,"#22381f");
        ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      }
    } else {
      ctx.fillStyle=BA().boden||"#3c3f45";ctx.fillRect(0,0,W,H);
      const v=ctx.createLinearGradient(0,0,0,H);
      v.addColorStop(0,"rgba(0,0,0,.35)");v.addColorStop(0.5,"rgba(0,0,0,.05)");
      v.addColorStop(1,"rgba(0,0,0,.35)");
      ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
    }
    }
    const oben=bahnOben(), unten=H*0.94;
    if(!mitKulisse){
    // Baumreihe ueber der Bahn. Vier Nadelbaum-Blaetter im Wechsel; die Wahl haengt am
    // Platz in der Reihe, nicht am Zufall — sonst tanzt der Wald bei jedem Bild. An einer
    // Kletterwand steht kein Wald (BA().baeume===false), da bleibt die Schleife leer.
    //
    // Bewusst NICHT unter der Kamera: die Baumreihe steht fest wie ein Tribuenendach,
    // waehrend die Bahn darunter zoomt. Der leichte Parallax-Effekt macht das
    // Heranzoomen im Bild spuerbar, ohne dass er eigens programmiert werden musste.
    if(BA().takeshi&&aDa("burg_mauer")){
      // TAKESHIS BURG statt Baumreihe (Teil B.3 des Plans): eine Zinnenmauer, zwei Tuerme,
      // Banner — fest wie ein Tribuenendach, genau wie die Baumreihe, die sie ersetzt.
      const m=aBild.burg_mauer; for(let x=-20;x<W;x+=m.naturalWidth)ctx.drawImage(m,x,Math.round(oben-58));
      if(aDa("burg_turm")){ctx.drawImage(aBild.burg_turm,8,Math.round(oben-150+6));ctx.drawImage(aBild.burg_turm,W-104,Math.round(oben-150+6));}
      if(aDa("deko_banner")){const bn=aBild.deko_banner; for(const x of [W*0.30,W*0.62]){ctx.drawImage(bn,0,0,96,80,Math.round(x-48),Math.round(oben-62),96,80);}}
    } else {
      const baeume=["baum_1","baum_2","baum_3","baum_4"].filter(aDa);
      for(let i=0;i<(BA().baeume===false?0:26);i++){
        const x=12+i*(W/25), yb=oben-24;
        if(baeume.length){
          const b=aBild[baeume[i%baeume.length]];
          ctx.drawImage(b,Math.round(x-b.naturalWidth/2),Math.round(yb+14-b.naturalHeight));
        } else {
          ctx.fillStyle="#2a1d12";ctx.fillRect(x-2,yb,4,14);
          ctx.fillStyle=i%2?"#355c2c":"#2c4d25";
          ctx.beginPath();ctx.arc(x,yb-6,13,0,6.283);ctx.fill();
        }
      }
    }
    // Laufbahn — Farbe je Bahn-Art. Eine Kletterwand ist kein Tartan, und ein
    // Zeitfahrkurs ist Asphalt. Die Ocker-Kachel passt nur zur Erdbahn (Spurt, Staffel —
    // beide fuehren BA().boden auf denselben Ton "#8a4a32"); jede andere Bahn-Art bleibt
    // bei ihrer eigenen Flaechenfarbe statt der Grasbahn-Kachel.
    const bodenFarbe=BA().boden||"#8a4a32";
    const bahn=bodenFarbe==="#8a4a32" ? aMust("bahn_ocker") : null;
    if(bahn){ ctx.fillStyle=bahn;ctx.fillRect(0,oben,W,unten-oben);
      // Dieselbe Rechnung wie beim Sand: die Ockerkachel ist zu hell fuer helle Laeufer.
      ctx.globalCompositeOperation="multiply";
      ctx.fillStyle="#b08a5e";ctx.fillRect(0,oben,W,unten-oben);
      ctx.globalCompositeOperation="source-over"; }
    else {
      ctx.fillStyle=bodenFarbe;ctx.fillRect(0,oben,W,unten-oben);
      ctx.globalAlpha=0.07;
      for(let i=0;i<320;i++){
        const x=bodenSaat(i+300)*W, y=oben+bodenSaat(i+340)*(unten-oben);
        ctx.fillStyle=bodenSaat(i+380)>0.5?"#fff":"#000";ctx.fillRect(x,y,2,2);
      }
      ctx.globalAlpha=1;
    }
    // Ein Zaun trennt Rasen und Bahn — oben und unten, wenn die Kachel da ist. Nur bei
    // grasnahen Bahn-Arten (Spurt, Staffel): eine Kletterwand oder ein Asphaltkurs hat
    // keinen Rasen daneben, den ein Zaun abgrenzen koennte.
    if(grasHintergrund && aDa("zaun_holz")){
      const z=aBild.zaun_holz;
      for(let x=0;x<W;x+=z.naturalWidth){
        ctx.drawImage(z,x,Math.round(oben-z.naturalHeight+4));
        ctx.drawImage(z,x,Math.round(unten-4));
      }
    }
    // BURGPUNKTE-STAND beider Seiten ueber der Bahn — seit dem Prototyp 06.09. die Summe
    // der WERTUNG (burgwertung: Sterne plus Zielbonus), damit Mauer und Overlay eine Zahl
    // zeigen. Vorher stand hier die Sternsumme ohne Bonus.
    //
    // NACH dem Zaun gezeichnet, nicht im Burg-Block darueber: der obere Zaun laeuft von
    // `oben-28` bis `oben+4` und hat die Legendenzeile bei `oben-18` vorher vollstaendig
    // uebermalt — sie stand im Code, war im Bild aber nie zu sehen (nachgemessen am
    // Screenshot, 1240x470: Zaunkachel 32 px hoch bei `oben-z.naturalHeight+4`).
    }
    if(BA().takeshi&&aDa("burg_mauer")){
      const bp=(seite)=>LAEUFER.filter(u=>u.seite===seite).reduce((a,u)=>a+burgwertung(u),0);
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=4;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      ctx.font="700 22px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const bpTxt=bahnPodAnzeigeAktiv()
        ?"Burgpunkte  "+Array.from({length:bahnSeitenN()},(_,s)=>bp(s).toFixed(1).replace(".",",")).join(" · ")
        :"Burgpunkte  "+bp(0).toFixed(1).replace(".",",")+" : "+bp(1).toFixed(1).replace(".",","); ctx.strokeText(bpTxt,W/2,oben-34); ctx.fillStyle="#f2e9d8"; ctx.fillText(bpTxt,W/2,oben-34);
      // WAS DIE STERNE SIND — und zwar die Formel, die wirklich laeuft (W4, s. burgpunkte()
      // und MOTOREN["takeshis-castle"].wert): je Falle 1-3 Sterne nach Schwierigkeit, davon
      // haelt der passende Sub-Skill einen Anteil; ein Sturz kostet die halbe Falle; wer ins
      // Ziel kommt, bekommt einen Bonus nach Platz. Die vorherige Zeile ("sauber = alle,
      // durchgebrochen = halbe, gestuerzt = keine") beschrieb W2b aus Anhang A des Plans —
      // die Anzeige-Variante, die NICHT gebaut wurde: durchbrechen kostet in W4 gar nichts,
      // und ein Sturz kann den Beitrag einer Falle negativ machen.
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const leg=(bahnKursName?"Kurs „"+bahnKursName+"“ · ":"")
        +"je Falle 1–3 Sterne nach Schwierigkeit, davon hält der passende Skill seinen Anteil · Sturz kostet die halbe Falle · Ziel bringt Bonus nach Platz";
      ctx.lineWidth=3; ctx.strokeText(leg,W/2,oben-16); ctx.fillStyle="#dfe4ee"; ctx.fillText(leg,W/2,oben-16);
    }
    // KULISSEN BATCH 15 (Spurt, Rang 3 des Audits, Abschnitt 4.3 "Stationsumfeld im Belag" +
    // "Licht"): unter jeder Station ein Bodenmerkmal in Bahnbreite, darueber ein Scheinwerferkegel
    // -- beides VOR den Bahnlinien/Stationskacheln gezeichnet (Z-Reihenfolge unten unveraendert),
    // damit die Station sichtbar AUF ihrem eigenen Fleck steht statt auf gleichfoermigem Blau.
    // Exakt an camX(HUERDEN_N()[i]), also denselben Weltkoordinaten, mit denen stepSpurt rechnet
    // (HUERDEN_N()/camX() selbst bleiben unangetastet) -- reine Anzeige, liest nur BA()/bodenSaat,
    // schreibt nichts, kein rr()-Aufruf. Nur bei aktiver Kulisse und nur fuer Spurt selbst: dieselbe
    // Funktion bedient als Fallback auch Staffel/Climbing/Takeshi-ohne-Route (s. Kommentar an
    // bodenSpurtGerade() oben), deren Kulisse und Stationstypen etwas ganz anderes sind.
    if(mitKulisse&&BA().spurt){
      const stationsBoden={
        // Audit woertlich: "nasse Pfuetze und Spritzer am Wassergraben". Die Spritzer hell/weiss
        // statt blau: Wasser-auf-Wasser gibt sonst kaum Kontrast gegen den Bahnbelag.
        wasser:(x,i)=>{ ctx.fillStyle="rgba(40,95,150,.5)"; ctx.fillRect(x-34,oben,68,unten-oben);
          for(let k=0;k<16;k++){ const sy=oben+(unten-oben)*bodenSaat(i*97+k), sx=x+(bodenSaat(i*97+k+500)-0.5)*60;
            ctx.fillStyle="rgba(226,242,250,"+(0.30+bodenSaat(i*97+k+900)*0.30)+")";
            ctx.beginPath(); ctx.ellipse(sx,sy,1.6+bodenSaat(i*97+k+300)*2.6,1.1+bodenSaat(i*97+k+700)*1.8,0,0,6.283); ctx.fill(); } },
        // Audit woertlich: "Kiesbett um die Bruchsteinmauer".
        mauer:(x,i)=>{ for(let k=0;k<28;k++){ const sy=oben+(unten-oben)*bodenSaat(i*131+k), sx=x+(bodenSaat(i*131+k+500)-0.5)*54;
            const t=bodenSaat(i*131+k+200);
            ctx.fillStyle="rgba("+Math.round(168+t*40)+","+Math.round(150+t*34)+","+Math.round(120+t*28)+",.78)";
            ctx.beginPath(); ctx.ellipse(sx,sy,1.8+bodenSaat(i*131+k+300)*2.8,1.2+bodenSaat(i*131+k+330)*1.8,0,0,6.283); ctx.fill(); } },
        // Audit woertlich: "Mattenstreifen unter Huerden".
        huerde:(x)=>{ ctx.fillStyle="rgba(122,59,53,.5)"; ctx.fillRect(x-20,oben,40,unten-oben);
          ctx.fillStyle="rgba(210,100,78,.24)"; ctx.fillRect(x-20,oben,40,3); ctx.fillRect(x-20,unten-3,40,3); },
        // Saegemehl-Landeflaeche unter dem Balancier-Balken, dieselbe Idee wie die Huerdenmatte.
        balken:(x,i)=>{ ctx.fillStyle="rgba(214,188,132,.14)"; ctx.fillRect(x-22,oben,44,unten-oben);
          for(let k=0;k<22;k++){ const sy=oben+(unten-oben)*bodenSaat(i*151+k), sx=x+(bodenSaat(i*151+k+500)-0.5)*40;
            ctx.fillStyle="rgba(230,206,150,"+(0.30+bodenSaat(i*151+k+700)*0.28)+")"; ctx.fillRect(sx,sy,2.2,2.2); } },
        // Festgetretener Sandwall vor der Palisadenwand.
        wand:(x)=>{ const g=ctx.createRadialGradient(x,unten-18,4,x,unten-18,38);
          g.addColorStop(0,"rgba(104,76,50,.55)"); g.addColorStop(1,"rgba(104,76,50,0)");
          ctx.fillStyle=g; ctx.fillRect(x-44,oben,88,unten-oben); },
        // Ausgetretener Erdpfad unter dem Schwingseil.
        seil:(x)=>{ ctx.fillStyle="rgba(86,66,44,.48)"; ctx.fillRect(x-17,oben,34,unten-oben);
          ctx.fillStyle="rgba(140,112,76,.26)"; ctx.fillRect(x-6,oben,12,unten-oben); },
        // Lose Strohhalme um den Strohballen.
        heu:(x,i)=>{ for(let k=0;k<20;k++){ const sy=oben+(unten-oben)*bodenSaat(i*181+k), sx=x+(bodenSaat(i*181+k+500)-0.5)*48;
            ctx.strokeStyle="rgba(232,206,112,"+(0.42+bodenSaat(i*181+k+700)*0.3)+")"; ctx.lineWidth=1.3;
            ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx+6+bodenSaat(i*181+k+300)*5,sy-1.5); ctx.stroke(); } },
      };
      const bilderSt=BA().hindernisBilder||[];
      HUERDEN_N().forEach((h,i)=>{
        const x=camX(h); if(x<-80||x>W+80)return;
        const fn=stationsBoden[bilderSt[i]]; if(fn)fn(x,i);
        // Scheinwerferkegel von oben auf jede Station (Audit: "wie Gewichtheben") -- hell/dunkel
        // Rhythmus entlang der Bahn statt gleichfoermigem Blau. Niedrige Deckkraft (Lehre aus
        // Batch 12/14): Laeufer, Ringe und Namen bleiben lesbar.
        const kegel=ctx.createLinearGradient(x,oben-10,x,unten);
        kegel.addColorStop(0,"rgba(255,244,214,.16)"); kegel.addColorStop(1,"rgba(255,244,214,0)");
        ctx.fillStyle=kegel; ctx.beginPath();
        ctx.moveTo(x,oben-10); ctx.lineTo(x-54,unten); ctx.lineTo(x+54,unten); ctx.closePath(); ctx.fill();
      });
    }
    // Eine Linie je Bahngrenze — so viele, wie es Bahnen gibt.
    ctx.strokeStyle="rgba(255,255,255,.42)";ctx.lineWidth=1.5;
    const BN=BAHNEN_N();
    for(let i=0;i<=BN;i++){const y=oben+(unten-oben)*i/BN;
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    // Hindernisse genau dort, wo die Simulation sie prueft — als Kachel je Station, wenn die
    // Disziplin Bilder fuehrt (Spurt, U3), sonst in der Form, die die Disziplin kennt: Huerde,
    // Kurvenmarkierung, Griff. Unterkante auf bahnY(b)+16, der Fusslinie der Laeufer
    // (Schatten-Ellipse in zeichneSpurt bei y+16).
    const wort=BA().hindernisWort, bilder=BA().hindernisBilder||null;
    HUERDEN_N().forEach((h,i)=>{
      const x=camX(h);
      if(x<-60||x>W+60)return;           // ausserhalb des Bildausschnitts — nicht zeichnen
      const key=bilder&&bilder[i]?"hind_"+bilder[i]:null;
      const wasser=(key==="hind_wasser"||key==="hind_balken")&&aDa("hind_wasser_l")&&aDa("hind_wasser_r");
      const kachel=key&&key!=="hind_wasser"&&aDa(key)?aBild[key]:null;
      // SP-1: STATIONSNAMEN AUF DER BAHN (broadcast-optik-bahn-27-09.md Abschnitt 3.3):
      // "über jeder Station ein kleines Schild ... ab Zoom 2x kleiner, damit es im Pulk
      // nicht die Namen verdeckt". Nur Spurt fuehrt `hindernisNamen`; jede andere Bahn
      // (Staffel/Climbing, Takeshi zeichnet oben schon `continue`) laesst die Zeile aus.
      // Reine Anzeige -- liest nur BA(), schreibt nichts.
      if(BA().spurt && BA().hindernisNamen && BA().hindernisNamen[i]){
        const CIRCLED=["①","②","③","④","⑤","⑥","⑦","⑧","⑨","⑩"];
        const stLabel=(CIRCLED[i]||(i+1)+".")+" "+BA().hindernisNamen[i];
        // Um 9px angehoben (vorher oben-4), damit SP-2s Statistikzeile direkt darunter
        // Platz hat, ohne den Namen zu ueberdecken.
        ctx.font=(cam.zoom>=2?"700 8px":"700 10px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        // QA 16.11. (Fix-Paket C): die Zeile lag bei oben-13 (~53px) UNTER dem Spiel-Anzeige-Balken
        // (Unterkante ~69px) -- Etiketten unter Team-/Uhrkasten waren unlesbar. Jetzt direkt unter
        // der Balken-Unterkante (hudBandUnten), die Statistikzeile 9px darunter.
        const stY=Math.max(oben-13,hudBandUnten()+9);
        ctx.strokeText(stLabel,x,stY); ctx.fillStyle="#dfe4ee"; ctx.fillText(stLabel,x,stY);
        // SP-2: STATIONSSTATISTIK (Abschnitt 3.3, "der Primaer-/Nebenweg der CLAUDE.md-
        // Leitlinie im Bild"). "✓" ist der TECHNIK-Primaerweg, "⚡" der WUCHT-Nebenweg, "✗"
        // der Sturz -- reiner Lesezugriff auf spurtStationStats, das stepSpurt an den drei
        // bestehenden Ausgaengen mitzaehlt (s. dort), schreibt nichts, kein rr()-Aufruf.
        const st=spurtStationStats[i];
        if(st&&(st.sauber||st.durch||st.sturz)){
          const stTxt=st.sauber+" ✓ · "+st.durch+" ⚡ · "+st.sturz+" ✗";
          ctx.font=(cam.zoom>=2?"400 7px":"400 8.5px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.lineWidth=2.4;
          ctx.strokeText(stTxt,x,stY+9); ctx.fillStyle="#b7c0cf"; ctx.fillText(stTxt,x,stY+9);
        }
      }
      for(let b=0;b<BAHNEN_N();b++){
        const y=bahnY(b)+13;
        if(BA().takeshi){ zeichneFalleTakeshi(i,x,y,b); continue; }
        if(wasser){
          const l=aBild.hind_wasser_l, r=aBild.hind_wasser_r, yo=Math.round(y-15);
          ctx.drawImage(l,Math.round(x-32),yo); ctx.drawImage(r,Math.round(x),yo);
          if(key==="hind_balken"&&kachel)ctx.drawImage(kachel,Math.round(x-kachel.naturalWidth/2),Math.round(y-2-kachel.naturalHeight));
        } else if(kachel){
          ctx.drawImage(kachel,Math.round(x-kachel.naturalWidth/2),Math.round(y+3-kachel.naturalHeight));
        } else if(wort==="Griff"){
          ctx.fillStyle="#cfa46b";
          ctx.beginPath();ctx.arc(x,y-7,5,0,6.283);ctx.fill();
          ctx.fillStyle="#8d6a3f";ctx.fillRect(x-1,y-7,2,7);
        } else if(wort==="Kurve"){
          ctx.fillStyle="#f2d75a";ctx.fillRect(x-2,y-14,4,14);
          ctx.fillStyle="rgba(242,215,90,.30)";ctx.fillRect(x-9,y-14,18,3);
        } else {
          ctx.fillStyle="#e6e0d2";ctx.fillRect(x-14,y-13,28,3);
          ctx.fillStyle="#9a9486";ctx.fillRect(x-14,y-10,3,10);ctx.fillRect(x+11,y-10,3,10);
        }
      }
    });
    // Start und Ziel — ebenfalls unter der Kamera, damit sie beim Auszoomen wieder
    // ins Bild kommen, statt an einer festen Pixelstelle zu kleben.
    const xStart=camX(0), xZiel=camX(1);
    if(xStart>-4&&xStart<W+4){
      ctx.strokeStyle="rgba(255,255,255,.75)";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(xStart,oben);ctx.lineTo(xStart,unten);ctx.stroke();
    }
    if(xZiel>-4&&xZiel<W+4){
      ctx.setLineDash([7,7]);ctx.lineWidth=4;ctx.strokeStyle="#fff";
      ctx.beginPath();ctx.moveTo(xZiel,oben);ctx.lineTo(xZiel,unten);ctx.stroke();
      ctx.setLineDash([]);
    }
    // KULISSEN BATCH 15 (Spurt, Rang 3 des Audits, Abschnitt 4.3 "Boegen an Start und Ziel"): der
    // IN-Bogen am Startpunkt, der FINISH-Bogen an der Ziellinie, genau an camX(0)/camX(1) -- denselben
    // Werten, die die Start-/Ziellinie zwei Bloecke darueber schon zeichnet. Ersetzt nichts an Start/
    // Ziel selbst (die Linien bleiben), gibt dem Band nur sichtbar Anfang und Ende. Beide Sprites aus
    // der HYROX-Rohszene freigestellt (s. A_TEILE-Kommentar oben).
    //
    // NACHBESSERUNG (Chris, 08.11., zum ersten Stand dieses Batches): "komsiche riesige Tore!
    // Das sieht richtig weird aus" -- auf die VOLLE Bandhoehe skaliert (alle zwoelf Bahnen
    // uebereinander, ~80 % von H) wirkte der Bogen wie ein Rohr quer durchs Bild, nicht wie ein
    // Ziel-Bogen. Ein echter Start-/Zielbogen ist ein Landmark am oberen Bandrand, keine
    // Wand ueber die ganze Bahnbreite -- gedeckelt auf einen Bruchteil der Bandhoehe, anstatt
    // sie auszufuellen.
    if(mitKulisse&&BA().spurt){
      if(aDa("spurt_bogen_in")&&xStart>-220&&xStart<W+220){
        const im=aBild.spurt_bogen_in, bh=Math.min(unten-oben,H*0.32), bw=bh*im.naturalWidth/im.naturalHeight;
        ctx.drawImage(im,Math.round(xStart-bw/2),Math.round(oben-6),Math.round(bw),Math.round(bh+10));
      }
      if(aDa("spurt_bogen_finish")&&xZiel>-220&&xZiel<W+220){
        const im=aBild.spurt_bogen_finish, bh=Math.min(unten-oben,H*0.32), bw=bh*im.naturalWidth/im.naturalHeight;
        ctx.drawImage(im,Math.round(xZiel-bw/2),Math.round(oben-6),Math.round(bw),Math.round(bh+10));
      }
    }
    if(BA().takeshi&&aDa("burg_tor")&&xZiel>-60&&xZiel<W+60){
      // DAS BURGTOR am Ziel (Teil B.3) — unter der Kamera wie die Ziellinie selbst, und
      // die Ruestkammer-Deko der Emperor's Guards davor (Pranger, Fussblock, Holzstapel, Fass).
      ctx.drawImage(aBild.burg_tor,Math.round(xZiel-48),Math.round(oben-150+8));
      // AM ZIEL HEISST AM ZIEL. Hier stand `camX(0.25)+dx` — die Deko hing damit an der
      // Position 0,25 der Strecke, waehrend der Block selbst nur laeuft, wenn das ZIEL im
      // Bild ist. Sobald die Kamera aufs Ziel zoomt, liegt camX(0,25) weit links ausserhalb:
      // nachgemessen (Canvas 1240x470, Rennen bei ~45 s) landeten die vier Kacheln bei
      // x = -1164 / -1024 / -904 / -844, also samt und sonders neben dem Bild. Vier
      // committete Schnitte, die nie jemand zu sehen bekam. Anker ist jetzt `xZiel`, wie
      // beim Torhaus eine Zeile darueber.
      //
      // Und `unten+dy` setzte die OBERKANTE der Kachel auf die Rasenkante, sodass von einem
      // 88 px hohen Pranger 18 px uebrig blieben. Die Kacheln stehen jetzt AUF der Rasenkante
      // (Unterkante bei `unten+dy`), so wie die Laeufer auf ihrer Fusslinie stehen.
      // Alle vier VOR dem Tor (negatives dx), so wie der Kommentar es beschreibt: das Ziel
      // ist im Bild per Definition ganz rechts, alles mit positivem dx faellt hinten raus.
      for(const [n,dx,dy] of [["deko_pranger",-260,22],["deko_stock",-186,22],["deko_holz",-112,22],["falle_fass",-40,22]]){
        if(!aDa(n))continue;
        const im=aBild[n];
        ctx.drawImage(im,Math.round(xZiel+dx),Math.round(unten+dy-im.naturalHeight));
      }
    }
    // FEUERSPRUNG AM ZIEL (U3, nur Bild): ein Lagerfeuer je Bahn hinter der Ziellinie, fuenf
    // Bilder ueber rennT. Kein Zeitpreis — die Mechanik bekommt kein achtes Ereignis.
    if(BA().feuerZiel&&aDa("hind_feuer")&&xZiel>-40&&xZiel<W+40){
      // Verbrannter Boden am Feuersprung (Kulissen Batch 15, Audit-Beispiel woertlich uebernommen):
      // ein russiger Fleck in Bahnbreite hinter der Ziellinie, VOR den Flammen gezeichnet, nur bei
      // aktiver Kulisse (ohne Kulisse blieb dieser Ausschnitt bit-identisch zum Vorherstand).
      if(mitKulisse){
        const g=ctx.createRadialGradient(xZiel-20,(oben+unten)/2,6,xZiel-20,(oben+unten)/2,(unten-oben)*0.6);
        g.addColorStop(0,"rgba(18,14,12,.5)"); g.addColorStop(1,"rgba(18,14,12,0)");
        ctx.fillStyle=g; ctx.fillRect(xZiel-80,oben,100,unten-oben);
      }
      const f=aBild.hind_feuer, fr=Math.floor(rennT*8)%5;
      for(let b=0;b<BAHNEN_N();b++){
        const y=bahnY(b)+16;
        ctx.drawImage(f,fr*32,0,32,32,Math.round(xZiel-42),Math.round(y-30),32,32);
      }
    }
    // Zoomstufe als kleiner, fester HUD-Hinweis — nur wenn die Kamera ueberhaupt
    // herangezoomt hat, sonst waere er staendig sichtbares Rauschen.
    if(cam.zoom>1.08){
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="left";
      ctx.fillStyle="rgba(255,255,255,.55)";
      ctx.fillText("Kamera "+cam.zoom.toFixed(1)+"×",10,H-10);
    }
  }

