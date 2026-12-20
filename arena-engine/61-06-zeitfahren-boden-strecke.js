  // ================== ZEITFAHREN: DAS HOEHENPROFIL WIRD SICHTBAR (bodenZeitfahren, ==========
  // ================== Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 9.2, Ziel 8) ==============
  // Befund woertlich aus dem Plan: "im Mockup ist das Streckenprofil UNSICHTBAR — `gelaende`
  // wirkt in `gelaendeFaktor()` und erscheint nur als HUD-Balken, nicht auf der Bahn. Man
  // sieht keinen Berg." Nachgeprueft im Code: `BAHN_ART["time-trial"].gelaende` (sieben
  // Hoehenzonen, s. dort) wirkt seit K5 ausschliesslich in `tempoVon()` (ueber
  // `gelaendeFaktor(u)`) und in `zehrFaktor()` (ueber `gelaendeZehrFaktor(pos)`) — beide rein
  // PHYSIKALISCH, keine der beiden zeichnet je etwas. Diese Funktion LIEST `BA().gelaende`
  // und ruft `gelaendeAn(pos)` nur zur Positionsbestimmung auf (dieselbe Funktion, die
  // `gelaendeFaktor()` selbst benutzt) — sie AENDERT an keiner der drei Funktionen eine
  // einzige Zeile, und `rr()`/`tempoVon()`/`bahnZeit()` bleiben unberuehrt. Reine
  // Praesentation, s. Rangtreue-Nachweis in der PR-Beschreibung (bit-identisch 0,825).
  //
  // Dispatch analog zu bodenSpurtOval()/bodenTakeshiRoute() oben, s. bodenSpurt(): Time-Trial
  // faellt hierher durch, bevor `bodenSpurtGerade()` — der jetzt ausgegliederte gemeinsame
  // Gerade-Bahn-Code — fuer die anderen vier Bahn-Disziplinen unveraendert weiterlaeuft.
  //
  // ZWEI SCHICHTEN, beide rein additiv NACH `bodenSpurtGerade()`:
  //  1. TERRAIN-TOENUNG AUF DER FAHRBAHN SELBST — je Zone ein transluzentes Farbband ueber
  //     die volle Bahnhoehe, mit Schraffur-Richtung als ZWEITES Signal neben der Farbe
  //     (ansteigende Schraffur = Steigung, abfallende = Abfahrt, Kreuzschraffur = Kurve) plus
  //     einer dritten, formbasierten Kodierung (▲/▼/„S“-Glyphe) — dieselbe Dreifachkodierung
  //     (Farbe + Neigung + Schraffur), die der Opus-Plan fuer Punkt 1 nennt, absichtlich auch
  //     ohne Farbunterscheidung lesbar.
  //  2. HOEHENSILHOUETTE UEBER DER BAHN — ein echter Huegel, der bei jeder Steigung ueber die
  //     Baumreihe waechst und in der jeweils folgenden Abfahrt wieder auf die Grundlinie
  //     faellt (die aktuelle Streckenfuehrung setzt jede Abfahrt exakt an das Ende der
  //     zugehoerigen Steigung, s. `BAHN_ART["time-trial"].gelaende` — das Paar ergibt
  //     zusammen einen geschlossenen Huegel). Kurve-Zonen aendern die Hoehe nicht (Kurve ist
  //     technisch, keine Elevation, s. Kommentar an `gelaendeFaktor()`). Die Sprunghoehe je
  //     Zone ist eine rein visuelle Konstante (`ZF_HUEGEL_PX`), unabhaengig von der
  //     `staerke`-Formel in `gelaendeAn()` (die fuer die Physik gebraucht wird, symmetrisch
  //     um die Zonenmitte) — die Kontur braucht eine monotone Rampe, keinen Buckel je Zone.
  const ZF_HUEGEL_PX=34;

  // ================== ZEITFAHREN ALS ECHTE SEITENANSICHT (16.11., Task #155) ==================
  // Chris, 16.11., Screenshot vom Live-Stand: "Time trial ist auch noch das alte setup wo es seitlich
  // ist und gar nicht die echte 2d strecke wo es auch mal bergauf geht etc!" Der offene Punkt "Ansicht"
  // aus docs/design/zeitfahren-kulissen-rework-10-11.md Abschnitt 5: das Streckenbild (zfStreckenbild)
  // malte zwar Strassenschilder und Parallaxe, aber die Laeufer standen weiter auf zwoelf geraden Spuren
  // einer Draufsicht, und der Huegel war nur ein 34-px-Streifen darueber.
  //
  // JETZT: EINE Strasse, die dem Hoehenprofil aus `BAHN_ART["time-trial"].gelaende` folgt (Steigung
  // steigt, Abfahrt faellt, Kurve bleibt eben -- dieselbe Zonenlogik wie die Physik in gelaendeAn()), und
  // die Laeufer stehen ENTLANG dieser Strasse an ihrer echten Position `u.pos`, auf der Steigung leicht
  // mitgeneigt. Vorlage: public/szenen/time-trial/standard.html (Chris: "das fand ich gut").
  //
  // NUR ANZEIGE. Alles hier liest `BA().gelaende`, `u.pos`, `u.bahnZ`, `u.startT`, `u.vizRampe`,
  // `u.vizErschoepft`, `u.leer`, `rennT`, `cam`; geschrieben wird nichts davon, und es faellt KEIN
  // rr()-Aufruf an (Beleg: scripts/pruefe-wertung-fingerabdruck.mjs, vorher/nachher identisch).
  //
  // RUECKFALL: zfSeite() ist falsch, wenn keine Kulisse unter dem Rennen liegt (Headless-Runner, Bild
  // fehlt, anderes Rennen). Dann laufen camX/laeuferXY/bodenZeitfahren/zeichneSpurt exakt den alten Weg.
  let zfSeiteErlaubt=true;      // QA-Schalter (window.__arena.zfSeite(false)): zeigt wieder die alte Draufsicht
  // KULISSE UND SEITENANSICHT (Folgerunde 16.11., Z3): zfSeite() haengt an der GEWAEHLTEN Kulisse dieses Spiels
  // (kulisseAktiv = Disziplin + Karte, gesetzt in kulisseWaehlen() beim reset(), also schon VOR dem Laden des Fotos),
  // nicht mehr am geladenen Foto. Die Seitenansicht malt ihre Welt selbst (Himmel, Huegel, Strasse, Erde -- Palette je
  // Karte, ZF_PALETTE; Panorama aus den Ebenen far/mid) und nutzt das Kulissen-JPEG gar nicht. Vorher fiel sie lautlos auf
  // die alte Draufsicht zurueck, solange das Foto noch lud (dann sprang Kamera und Rand mitten im Rennen um) oder wenn es
  // nicht ladbar war. Es bleibt bei der Regel von oben: wo KEINE Kulisse gewaehlt ist (Headless-Runner ohne
  // battle-mode.kulissen.js, andere Disziplin) gilt die alte Draufsicht. Und es gilt die Implikation kulisseSichtbar() =>
  // zfSeite() (bei geladenem Foto sind beide wahr), die Umkehrung nur waehrend/ohne Foto. Wie bodenWand() (Climbing)
  // liest sie `kulisseAktiv.id`, ohne dass das Bild da sein muss. Reine Anzeige.
  function zfKarteGewaehlt(){
    return !!kulisseAktiv && kulisseAktiv.disc===disc && (kulisseAktiv.id in ZF_PANO_HORIZONT);
  }
  function zfSeite(){
    return zfSeiteErlaubt && !!BA().zeitfahren && !!(BA().gelaende && BA().gelaende.length>0) && (kulisseSichtbar()||zfKarteGewaehlt());
  }
  // Hoehenfeld in Pixeln BEI ZOOM 1 (wird mit cam.zoom skaliert, damit Hoehe und Laenge gleich wachsen und
  // der Neigungswinkel unabhaengig vom Zoom bleibt). Je Steigung +50, je Abfahrt -25: die Strecke
  // steigt insgesamt (Berg-Zeitfahren), die Abfahrt ist kuerzer als der Anstieg und darf steiler sein.
  // Innerhalb einer Zone sanft (smoothstep), damit die Strasse keine Knicke hat.
  const ZF_SEITE_STEIG=50, ZF_SEITE_ABF=25;
  function zfHoehe(pos){
    const zonen=BA().gelaende; let h=BA().startH||0;   // startH (20.12., 61-12): Profil mit Start oben
    for(const z of zonen){
      if(pos<=z.von)return h;
      const d=z.art==="steigung"?(z.h??ZF_SEITE_STEIG):z.art==="abfahrt"?-(z.h??ZF_SEITE_ABF):0;   // z.h (Rundfahrt, 61-12): eigene Hoehe der Zone, sonst die festen 50/25
      if(pos>=z.bis){ h=Math.max(0,h+d); continue; }
      const q=(pos-z.von)/(z.bis-z.von);
      return Math.max(0,h+d*q*q*(3-2*q));
    }
    return h;
  }
  const ZF_BAND_OBEN=17, ZF_BAND_UNTEN=27;       // Strassenband um die Mittellinie (Bildschirm-px)
  const ZF_SPREIZ=22;                           // so viel Tiefe teilen sich die zwoelf Spuren auf der EINEN Strasse
  const ZF_RAMPE_H=14;                          // Startpodest liegt so viel ueber der Strasse
  const ZF_RAMPE_SICHT=5;                       // so viele Wartende stehen sichtbar in einer Reihe auf dem Podest, der Rest wartet dahinter
  const zfBasisY=()=>Math.round(H*0.76);
  // LANGE STRECKE (28.11.): `cam.zoom` traegt den Streckenfaktor mit (s. kameraUpdate); die HOEHE waechst nur mit dem Bildzoom
  // (cam.zoom / F), sonst waeren die Huegel auf der langen Strecke F-mal so hoch. zfZm() = Bildzoom, 1 ausserhalb der Seitenansicht.
  const zfZm=()=>cam.zoom/zfStreckeF();
  const zfMitteY=(pos)=>zfBasisY()-zfHoehe(pos)*zfZm();
  // Neigungswinkel der Strasse (Bogenmass, negativ = bergauf nach rechts). Zoom kuerzt sich heraus.
  function zfWinkel(pos){
    const e=0.004, s=(zfHoehe(pos+e)-zfHoehe(pos-e))/(2*e)/camView().strecke/zfStreckeF();
    return Math.atan(-s);
  }
  // Wer steht noch auf der Rampe: Index in der Warteschlange (0 = naechster Starter).
  function zfWarteIndex(u){
    let k=0;
    for(const o of LAEUFER){
      if(o===u||o.fertig!=null||(o.startT||0)<=rennT)continue;
      if((o.startT||0)<(u.startT||0)||((o.startT||0)===(u.startT||0)&&(o.id||0)<(u.id||0)))k++;
    }
    return k;
  }
  function zfSeitenXY(u,platz){
    if(zfIso())return zfIsoXY(u,platz);      // Iso-Welt (61-09): dieselbe Stelle, andere Abbildung
    const n=BAHNEN_N(), tief=((u.bahnZ+0.5)/n-0.5)*ZF_SPREIZ;
    const x0=camX(0);
    // AUF DER RAMPE: zwei Reihen auf dem Podest links vom Start, naechster Starter vorn.
    if(u.fertig==null&&(u.startT||0)>rennT){
      const k=zfWarteIndex(u);
      return {x:x0-26-Math.min(k,ZF_RAMPE_SICHT-1)*34, y:zfMitteY(0)+5-ZF_RAMPE_H-16+((k%2)?4:-3)};
    }
    // EINGELAUFEN: hinter der Ziellinie auf dem Zielplateau, zwei Reihen, in Reihenfolge des Einlaufs.
    if(platz>=0){
      return {x:camX(1)+18+Math.floor(platz/3)*30, y:zfMitteY(1)+5-16+((platz%3)-1)*12};
    }
    // AUF DER STRECKE: Fuss auf der Mittellinie plus ein kleiner Tiefenversatz je Spur; auf den ersten
    // Metern gleitet er vom Podest auf die Strasse.
    const a=Math.max(0,Math.min(1,u.pos/0.02)), absatz=ZF_RAMPE_H*(1-a*a*(3-2*a));
    return {x:camX(u.pos), y:zfMitteY(u.pos)+5-16+tief-absatz};
  }

  // ================== ZEITFAHREN-FOLGEKAMERA (Rework 16.11.) ============================================
  // Chris, 16.11., zur Seitenansicht: "im Time Trial ... sind trotzdem auch alle Spieler am Start ... Das
  // braucht man nicht. Wenn im Time Trial die Leute hintereinander starten, dann kann doch die Kamera den
  // Leuten folgen, die da gestartet sind, und vielleicht auch sonst wieder einen kleinen Ausschnitt zeigen oder
  // dass man den Spieler auswaehlen kann, den man jetzt sehen moechte. Dass das so wie ein richtiges Zeitfahren
  // ist und nicht ... dass die alle nebeneinander herlaufen, nur mit verschiedenem Zeitabstand."
  //
  // Die Kamera haengt deshalb am Fokus-Laeufer (`bahnFokus`: Auto-Regie in stepSpurt/stepZeitfahren oder Klick
  // auf einen Chip der Laeuferwahl bzw. einen Punkt im Profilstreifen). Alles Uebrige ist Anzeige DARUEBER:
  //   - zeichneZfBlase: die Namens-/Abstandsblase des Fokus (Abstand = live gegen den Hot Seat),
  //   - zeichneZfNummer: wer sonst im Bild steht, traegt nur sein Startnummernschild und ist gedaempft,
  //   - zeichneZfProfilstreifen: die GANZE Strecke als Hoehenprofil mit einem Punkt je Laeufer unten im Bild,
  //   - zeichneZfKopf: Rampenuhr ("NAECHSTER ... 11 warten") und Hot Seat oben, statt zwoelf Podest-Reihen.
  // Reine Anzeige: liest u.pos/u.startT/u.fertig/rennT/bahnFokus/cam, ruft nie rr() und schreibt nichts in den
  // Rennzustand (Beleg: scripts/pruefe-wertung-fingerabdruck.mjs unveraendert).
  function zfRundRechteck(x,y,w,h,r){
    ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.arcTo(x+w,y,x+w,y+r,r); ctx.lineTo(x+w,y+h-r);
    ctx.arcTo(x+w,y+h,x+w-r,y+h,r); ctx.lineTo(x+r,y+h); ctx.arcTo(x,y+h,x,y+h-r,r); ctx.lineTo(x,y+r); ctx.arcTo(x,y,x+r,y,r); ctx.closePath();
  }
  const ZF_SCHRIFT="'RaniraSeason',Georgia,'Times New Roman',serif";
  // Abstand des Fokus zum Hot Seat (Sim-Sekunden, + = hinten): WIE LANGE BRAUCHTE DER HOT-SEAT-HALTER BIS ZU DIESER
  // STELLE gegen die eigene Fahrzeit seit dem Start. Dieselbe Stuetzpunktkurve wie der Geisterfahrer
  // (bahnGeistPosition, hier nur umgekehrt per Halbierung -- die Kurve steigt monoton), also keine zweite
  // Rechnung neben der der Wertung. Ohne Hot Seat: die letzte Live-Ampel (`u.vizAmpel`, alle 10 % der Strecke)
  // gegen die Bestzeit im Feld; ohne beides null.
  function zfLuecke(u){
    const hs=bahnHotSeat();
    if(hs&&hs.u!==u&&u.fertig==null&&(u.startT||0)<=rennT){
      let lo=0, hi=hs.zeit;
      for(let i=0;i<22;i++){ const m=(lo+hi)/2; if(bahnGeistPosition(hs,m)<u.pos)lo=m; else hi=m; }
      return {sek:(rennT-(u.startT||0))-(lo+hi)/2, bezug:"Hot Seat"};
    }
    if(u.fertig==null&&u.vizAmpel)return {sek:u.vizAmpel.delta, bezug:u.vizAmpel.bezug==="der Hot Seat"?"Hot Seat":"Bestzeit", prozent:u.vizAmpel.prozent};
    return null;
  }
  function zfLueckeText(L){
    const neg=L.sek<-0.004;
    return {text:(neg?"−":"+")+bahnZeitText(bahnSpanneAnzeige(Math.abs(L.sek)))+(L.bezug==="Hot Seat"?" zum Hot Seat":" zur Bestzeit")+(L.prozent!=null?" ("+L.prozent+" %)":""),
      farbe:neg?"#7fe0a0":"#ff8d80"};
  }
  // ZEITFAHREN-ETIKETTEN OHNE UEBERLAGERUNG (Folgerunde 16.11., Z2). Im Zielraum standen Hot-Seat-Etikett, Platz-Etikett des
  // letzten Einlaufs, die Blase des Fokus und die GEIST-Marke uebereinander oder liefen aus dem Bild. Jetzt melden sie ihre
  // WIRKLICH gemessenen Rechtecke an (zfEtik, jedes Bild neu) und weichen einander aus: erst nach oben ueber das Hindernis
  // (bis ZF_ETIK_OBEN, darueber liegt die Kopfzeile), geht das nicht, daneben; horizontal bleibt jedes im Bild. Wer zuerst
  // anmeldet, behaelt seinen Platz -- die Blase des Fokus (Namens- und Abstandsangabe) steht also immer an ihrer Stelle, dann
  // Hot Seat, dann der letzte Einlauf, zuletzt die GEIST-Marke. Reine Anzeige: liest und schreibt nur diese Liste.
  let zfEtik=[];
  const ZF_ETIK_OBEN=106;       // zeichneZfKopf endet bei y=100
  function zfEtikPlatz(cx,w,y0,h){
    const x0=Math.max(4,Math.min(W-4-w,cx-w/2));
    const r={x0,x1:x0+w,y0,y1:y0+h};
    const trifft=()=>zfEtik.find(o=>r.x0<o.x1&&r.x1>o.x0&&r.y0<o.y1&&r.y1>o.y0);
    for(let i=0;i<8;i++){
      const o=trifft(); if(!o)break;
      const dy=o.y0-2-r.y1;
      if(r.y0+dy>=ZF_ETIK_OBEN){ r.y0+=dy; r.y1+=dy; continue; }
      // oben ist kein Platz mehr: seitlich neben das Hindernis, auf die Seite mit dem kuerzeren Weg
      const rechts=o.x1+4, links=o.x0-4-w, ok=(nx)=>nx>=4&&nx+w<=W-4;
      const wahl=(ok(rechts)&&(!ok(links)||Math.abs(rechts-r.x0)<=Math.abs(links-r.x0)))?rechts:(ok(links)?links:null);
      if(wahl==null)break;
      r.x0=wahl; r.x1=wahl+w;
    }
    zfEtik.push({x0:r.x0,x1:r.x1,y0:r.y0,y1:r.y1});
    return {cx:(r.x0+r.x1)/2,y0:r.y0,dy:r.y0-y0,dx:(r.x0+r.x1)/2-cx};
  }
  // Das Etikett der Eingelaufenen (Name + "Platz n · Zeit" bzw. "HOT SEAT · Zeit") nach allen Figuren, damit keine spaetere
  // Figur es uebermalt. `liste` sammelt der Figurenlauf (Eintrag je Etikett: Figur u, Fuss x/y, Name txt, Zeile pt, hotSeat).
  function zeichneZfZielEtiketten(liste,boxen){
    if(!liste.length)return;
    // das ZIEL-Schild am Tor (s. zfSeitenBild, tor()) ist Hindernis, kein Untergrund: Etiketten stehen davor, nicht darueber
    const sx=camX(1), yo=zfMitteY(1)-ZF_BAND_OBEN;
    if(sx>-40&&sx<W+40)zfEtik.push({x0:sx-4,x1:sx+30,y0:yo-78-14,y1:yo-78+2});
    liste.sort((a,b)=>(b.hotSeat-a.hotSeat)||(b.platz-a.platz));     // Hot Seat zuerst, dann der juengste Einlauf
    ctx.save(); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
    for(const e of liste){
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"); const w1=ctx.measureText(e.txt).width;
      const w2=ctx.measureText(e.pt).width, w=Math.max(w1,w2)+8;
      const p=zfEtikPlatz(e.x,w,e.y-39,24);
      // wer ausweichen musste, bekommt eine feine Leitlinie zum Kopf seiner Figur
      if(Math.abs(p.dy)>8||Math.abs(p.dx)>10){
        ctx.strokeStyle="rgba(240,235,220,.4)"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(p.cx,p.y0+24); ctx.lineTo(e.x,e.y-17); ctx.stroke();
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      }
      ctx.strokeText(e.txt,p.cx,p.y0+9); ctx.fillStyle=bahnSeitenFarbe(e.u.seite); ctx.fillText(e.txt,p.cx,p.y0+9);
      ctx.strokeText(e.pt,p.cx,p.y0+20); ctx.fillStyle=e.hotSeat?"#f2d75a":"#e0c46a"; ctx.fillText(e.pt,p.cx,p.y0+20);
      boxen.push({x:p.cx,y:p.y0+9,halbBreite:w1/2+4});
      boxen.push({x:p.cx,y:p.y0+20,halbBreite:w2/2+4});
    }
    ctx.restore();
    setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }
  function zeichneZfBlase(u,x,y,nr,boxen){
    const L=zfLuecke(u), plan=((BA().plaene||{})[u.plan]||{}).label||"";
    const name=u.n.length>15?u.n.slice(0,14)+"…":u.n;
    const z1=(nr?nr+" · ":"")+name;
    const g=(u.startT||0)>rennT?{text:"Start in "+bahnZeitText(bahnSpanneAnzeige((u.startT||0)-rennT)),farbe:"#e0c46a"}
      :(L?zfLueckeText(L):{text:plan||"unterwegs",farbe:"#9aa7bb"});
    const flash=u.vizZzFlash&&rennT<u.vizZzFlash.bis?13:0;     // die Zwischenzeit-Tafel sitzt ueber dem Kopf: Blase ruecken
    ctx.save();
    ctx.textAlign="center";
    ctx.font="800 11.5px "+ZF_SCHRIFT; const w1=ctx.measureText(z1).width;
    ctx.font="700 10.5px "+ZF_SCHRIFT; const w2=ctx.measureText(g.text).width;
    const bw=Math.max(w1,w2)+20, bh=33, bx=Math.max(4,Math.min(W-bw-4,x-bw/2)), by=y-26-flash-bh;
    ctx.globalAlpha=0.92; ctx.fillStyle="rgba(10,12,18,.9)"; zfRundRechteck(bx,by,bw,bh,5); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.45)"; ctx.lineWidth=1; ctx.stroke();
    ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(bx+1,by+3,3,bh-6);
    ctx.beginPath(); ctx.moveTo(x-5,by+bh); ctx.lineTo(x+5,by+bh); ctx.lineTo(x,by+bh+6); ctx.closePath();
    ctx.fillStyle="rgba(10,12,18,.9)"; ctx.fill();
    ctx.globalAlpha=1;
    const cx=bx+bw/2+1;
    ctx.font="800 11.5px "+ZF_SCHRIFT; ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillText(z1,cx,by+14);
    ctx.font="700 10.5px "+ZF_SCHRIFT; ctx.fillStyle=g.farbe; ctx.fillText(g.text,cx,by+27);
    ctx.restore();
    boxen.push({x:bx+bw/2,y:by+12,halbBreite:bw/2+4});
    zfEtik.push({x0:bx,x1:bx+bw,y0:by,y1:by+bh+6});
  }
  function zeichneZfNummer(u,x,y,nr){
    if(!nr)return;
    ctx.save(); ctx.globalAlpha=0.86; ctx.textAlign="center";
    ctx.font="800 10px "+ZF_SCHRIFT; const t=String(nr), w=Math.max(16,ctx.measureText(t).width+8);
    ctx.fillStyle="rgba(10,12,18,.85)"; zfRundRechteck(x-w/2,y-38,w,15,3); ctx.fill();
    ctx.strokeStyle=bahnSeitenFarbe(u.seite); ctx.lineWidth=1.6; ctx.stroke();
    ctx.fillStyle="#f2f4f8"; ctx.fillText(t,x,y-27);
    ctx.restore();
  }
  // Klickflaechen des Profilstreifens, jedes Bild neu geschrieben (Muster: schachMiniRects).
  let zfBandPunkte=[];
  function zeichneZfProfilstreifen(){
    const A=BA(), cps=A.zwischenzeiten||[];
    const iso=zfIso(), bx0=40, bx1=W-40, bw=bx1-bx0, yT=iso?H-40-ZFR_PROFIL_EXTRA:H-66, yB=iso?H-15:H-19, hPx=iso?14+ZFR_PROFIL_EXTRA-6:28;   // Iso: hoeher (61-10), damit die Berge des Bildes im Profil zu sehen sind
    let hMax=1; for(let i=0;i<=100;i++)hMax=Math.max(hMax,zfHoehe(i/100));
    const bandX=f=>bx0+Math.max(0,Math.min(1,f))*bw;
    const profY=f=>yB-zfHoehe(f)/hMax*hPx;
    ctx.save();
    ctx.fillStyle=iso?"rgba(8,10,14,.5)":"rgba(8,10,14,.68)"; zfRundRechteck(bx0-20,yT-(iso?12:14),bw+40,yB-yT+(iso?27:31),7); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.22)"; ctx.lineWidth=1; ctx.stroke();
    // Flaeche unter dem Profil
    ctx.beginPath(); ctx.moveTo(bx0,yB+2);
    for(let i=0;i<=120;i++)ctx.lineTo(bandX(i/120),profY(i/120));
    ctx.lineTo(bx1,yB+2); ctx.closePath(); ctx.fillStyle=zfPalette().profil; ctx.fill();
    // Ausschnitt, den die Kamera gerade zeigt
    const v=camView(), l=v.links/v.strecke, r=(v.links+v.viewW)/v.strecke;
    if(!zfIso()&&r-l<0.995){
      ctx.fillStyle="rgba(255,255,255,.09)"; ctx.fillRect(bandX(l),yT-4,bandX(r)-bandX(l),yB-yT+8);
      ctx.strokeStyle="rgba(255,255,255,.55)"; ctx.lineWidth=1; ctx.strokeRect(bandX(l)+.5,yT-3.5,bandX(r)-bandX(l)-1,yB-yT+7);
    }
    // Iso-Welt (61-09, Z3): Meterachse (gestrichelt, in ganzen Metern) und Titel; die Hoehe ist dieselbe wie in der Welt
    if(zfIso()){
      ctx.font="700 8px "+ZF_SCHRIFT; ctx.textAlign="left"; ctx.setLineDash([2,3]);
      for(let m=2;m*50/4<=hMax+0.01;m+=2){ const y=yB-(m/ZF_ISO_HM)/hMax*hPx; if(y<yT)break;
        ctx.strokeStyle="rgba(240,235,220,.22)"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(bx0,y); ctx.lineTo(bx1,y); ctx.stroke();
        if(m+2>hMax*ZF_ISO_HM)ctx.fillStyle="#97a1b3",ctx.fillText("+"+m+" m",bx0-17,y+3); }
      ctx.setLineDash([]); ctx.fillStyle="#cfd6e4"; ctx.font="800 9px "+ZF_SCHRIFT; ctx.fillText(zfProfilModus==="zu"?"HÖHENPROFIL · eingeklappt":"HÖHENPROFIL · alle Läufer",bx0+6,yT-1);
      if(zfProfilModus!=="zu")zfRProfilBeschriftung(bandX,profY,yT);
    }
    // Belag (61-11, Streckentyp Kopfstein/Dirt): farbiges Band am Fuss des Streifens, damit die gerechnete Wirkung auch im Profil steht
    for(const bz of (A.belag||[])){
      const x0=bandX(bz.von), x1=bandX(bz.bis), pf=bz.art==="pflaster";
      ctx.fillStyle=pf?"rgba(190,184,172,.78)":"rgba(214,166,96,.8)"; ctx.fillRect(x0,yB-1,x1-x0,4);
      ctx.font="800 8px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle=pf?"#d8d2c4":"#e8bf80";
      ctx.fillText(pf?"KOPFSTEIN":"DIRT",(x0+x1)/2,yB-4);
    }
    // Zwischenzeiten
    // ZEITFAHR-ANZEIGE SCHEIBE 1 (14.12.): an jedem Messpunkt und im Ziel steht die beste Zeit dort und wer sie haelt (reine Anzeige, zfMessBeste in 64-06).
    const mess=zfMessBeste();
    const messText=(b)=>b?bahnZeitText(b.zeit).replace(" min","")+" "+(b.n.length>11?b.n.slice(0,10)+"…":b.n):"";
    for(let ci=0;ci<cps.length;ci++){
      const x=bandX(cps[ci]); ctx.strokeStyle="rgba(242,215,90,.8)"; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.moveTo(x,yT+2); ctx.lineTo(x,yB+2); ctx.stroke();
      ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle="#f2d75a"; ctx.fillText("ZZ"+(ci+1),x,yT+2);
      const bt=messText(mess.mpBest[ci]);
      if(bt){ ctx.font="700 9px "+ZF_SCHRIFT; ctx.fillStyle="#f4e6c4"; ctx.textAlign="left"; ctx.fillText("Bestzeit "+bt,x+8,yB+13); }
    }
    // Profillinie, nach Zonenart gefaerbt (dieselben Farben wie die Baender im Fokus-Panel)
    ctx.lineWidth=2.4; ctx.lineCap="round";
    for(let i=0;i<120;i++){
      const f0=i/120, f1=(i+1)/120, z=gelaendeAn((f0+f1)/2);
      ctx.strokeStyle=z?(z.art==="steigung"?"#e0956a":z.art==="abfahrt"?"#8fc3f5":"#f2d75a"):"#cfd8c0";
      ctx.beginPath(); ctx.moveTo(bandX(f0),profY(f0)); ctx.lineTo(bandX(f1),profY(f1)); ctx.stroke();
    }
    // Start und Ziel
    ctx.font="700 8px "+ZF_SCHRIFT; ctx.fillStyle="#97a1b3"; ctx.textAlign="left"; ctx.fillText("START",bx0-12,yB+13);
    ctx.textAlign="right"; ctx.fillText("ZIEL",bx1+12,yB+13);
    { const bt=messText(mess.zielBest); if(bt){ ctx.font="700 9px "+ZF_SCHRIFT; ctx.fillStyle="#f4e6c4"; ctx.textAlign="right"; ctx.fillText("Bestzeit "+bt,bx1-18,yB+13); } }
    ctx.strokeStyle="#fff"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(bx1,yT+1); ctx.lineTo(bx1,yB+2); ctx.stroke();
    // Laeufer: ein Punkt je Fahrer auf der Linie. Wartende (Rampe) und Eingelaufene zaehlt der Kopf oben.
    zfBandPunkte=[];
    const hs=bahnHotSeat(), gesetzt=[];
    let fokusPkt=null;
    const reihe=[...LAEUFER].sort((a,b)=>(a.id===bahnFokus)-(b.id===bahnFokus));     // der Fokus zuletzt, also obenauf
    for(const u of reihe){
      const fertig=u.fertig!=null, wartet=!fertig&&(u.startT||0)>rennT;
      if(wartet&&u.id!==bahnFokus)continue;
      if(fertig&&!(hs&&hs.u===u)&&u.id!==bahnFokus)continue;
      const f=fertig?1:(wartet?0:u.pos);
      const x=bandX(f); let y=profY(f);
      let k=0; for(const g of gesetzt)if(Math.abs(g.x-x)<6&&Math.abs(g.y-y)<6)k++;
      y-=Math.min(2,k)*5; gesetzt.push({x,y});
      const fokus=u.id===bahnFokus;
      ctx.beginPath(); ctx.arc(x,y,fokus?6.5:3.8,0,6.283);
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fill();
      ctx.strokeStyle=fokus?"#ffffff":(hs&&hs.u===u?"#f2d75a":"rgba(8,10,14,.9)"); ctx.lineWidth=fokus?2:(hs&&hs.u===u?1.6:1); ctx.stroke();
      if(!fertig||fokus)zfBandPunkte.push({id:u.id,x,y});
      if(fokus)fokusPkt={x,y,u};
    }
    if(fokusPkt){
      const nr=zeitfahrenFokusReihe().findIndex(o=>o.id===fokusPkt.u.id)+1;
      const t=nr+" · "+(fokusPkt.u.n.length>15?fokusPkt.u.n.slice(0,14)+"…":fokusPkt.u.n);
      ctx.font="800 11px "+ZF_SCHRIFT; ctx.textAlign="center";
      const px=Math.max(bx0+ctx.measureText(t).width/2,Math.min(bx1-ctx.measureText(t).width/2,fokusPkt.x));
      ctx.lineWidth=3.4; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText(t,px,fokusPkt.y-11);
      ctx.fillStyle="#fff"; ctx.fillText(t,px,fokusPkt.y-11);
    }
    ctx.restore();
  }
  function zeichneZfKopf(){
    let nxt=null, rest=0, imZiel=0;
    for(const u of LAEUFER){
      if(u.fertig!=null){ imZiel++; continue; }
      if((u.startT||0)>rennT){ rest++; if(!nxt||(u.startT||0)<(nxt.startT||0))nxt=u; }
    }
    ctx.save(); ctx.textAlign="left"; ctx.textBaseline="alphabetic";
    // links: Rampenuhr + Zielzaehler
    const teile=[];
    if(nxt)teile.push(["NÄCHSTER","#97a1b3"],[nxt.n.length>13?nxt.n.slice(0,12)+"…":nxt.n,bahnSeitenFarbe(nxt.seite)],
      [bahnZeitText(bahnSpanneAnzeige(Math.max(0,(nxt.startT||0)-rennT))),"#ff8a7a"],[rest+" warten","#97a1b3"]);
    else if(imZiel<LAEUFER.length)teile.push(["ALLE UNTERWEGS","#97a1b3"]);
    if(imZiel>0)teile.push(["✓ "+imZiel+"/"+LAEUFER.length+" im Ziel","#7fe0a0"]);
    // y=76: die Teamkarten und die Anzeigetafel liegen als HTML ueber dem oberen Rand der Leinwand (bis rund y=70).
    const ky=76;
    ctx.font="800 11.5px "+ZF_SCHRIFT;
    let w=16; for(const t of teile)w+=ctx.measureText(t[0]).width+11;
    // IN DER BILDMITTE (29.11., Abgleich Arena-HUD Punkt 9): Rampenuhr und Hot Seat stehen nebeneinander mittig oben, nicht
    // mehr in den Ecken -- dort liegen in der Spieltags-Arena die Spielerkarten (Overlay) darueber. Reine Anzeige.
    const hs=bahnHotSeat();
    const hsT=hs?["HOT SEAT",(hs.u.n.length>13?hs.u.n.slice(0,12)+"…":hs.u.n),fmtZielzeit(hs.zeit)]:null;
    const tw=hsT?hsT.reduce((a,t)=>a+ctx.measureText(t).width,0)+40:0;
    const x0=Math.max(10,W/2-(w+(hsT?12+tw:0))/2);
    ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(x0,ky,w,24,6); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.28)"; ctx.lineWidth=1; ctx.stroke();
    let x=x0+8; for(const t of teile){ ctx.fillStyle=t[1]; ctx.fillText(t[0],x,ky+16); x+=ctx.measureText(t[0]).width+11; }
    // daneben: Hot Seat
    if(hsT){
      const [t1,t2,t3]=hsT;
      const w1=ctx.measureText(t1).width, w2=ctx.measureText(t2).width;
      const hx=x0+w+12;
      ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(hx,ky,tw,24,6); ctx.fill();
      ctx.strokeStyle="rgba(242,215,90,.5)"; ctx.stroke();
      let rx=hx+10; ctx.fillStyle="#f2d75a"; ctx.fillText(t1,rx,ky+16);
      rx+=w1+10; ctx.fillStyle=bahnSeitenFarbe(hs.u.seite); ctx.fillText(t2,rx,ky+16);
      rx+=w2+10; ctx.fillStyle="#f2f4f8"; ctx.fillText(t3,rx,ky+16);
    }
    ctx.restore();
  }

  // Die ganze Szene: Himmel + Panorama-Parallaxe, hinter der Strasse eine Wiese mit Baeumen, die Strasse
  // als Band ueber dem Huegel, darunter Grasnarbe und Erdschichten, Zonenmarkierungen, Leitpfosten,
  // Warnschilder, Startpodest, Zwischenzeit-Tore und Ziel. Ersetzt in der Seitenansicht den ganzen
  // bodenSpurtGerade()-Hintergrund.
  function zfSeitenBild(zonen){
    const v=camView(), zm=cam.zoom, basis=zfBasisY(), L=camRandL();
    // LANGE STRECKE (28.11.): F = Streckenfaktor, bz = Bildzoom. Alles, was an der Strecke verankert ist (Baeume, Leitpfosten,
    // Mittellinie, Curbs, Pfeile), steht je Meter so dicht wie vorher, also je Streckenanteil F-mal dichter; Hoehen mit bz.
    const F=zfStreckeF(), bz=zm/F;
    const posAt=sx=>((sx-L)/zm+v.links)/v.strecke;
    const sxAt=pos=>L+(pos*v.strecke-v.links)*zm;
    const mitte=pos=>basis-zfHoehe(pos)*bz;
    const P=zfPalette();
    // 1. Himmel und Panorama
    const hi=ctx.createLinearGradient(0,0,0,basis);
    hi.addColorStop(0,P.himmel[0]);hi.addColorStop(1,P.himmel[1]);
    ctx.fillStyle=hi;ctx.fillRect(0,0,W,H);
    const e=zfEbenen();
    if(e)zfPanorama(e,basis);
    // 2. Kontur der Strassenmitte, alle 8 px
    const pts=[];
    for(let sx=-8;sx<=W+8;sx+=8)pts.push([sx,mitte(posAt(sx))]);
    const flaeche=(f0,f1,fill)=>{
      ctx.beginPath();
      for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]+f0);else ctx.moveTo(p[0],p[1]+f0);}
      for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i][0],f1==null?H+4:pts[i][1]+f1);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    };
    const linie=(off,col,breite)=>{
      ctx.beginPath();
      for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]+off);else ctx.moveTo(p[0],p[1]+off);}
      ctx.strokeStyle=col;ctx.lineWidth=breite;ctx.stroke();
    };
    // 3. Ferne Wiese (nur halb so huegelig wie die Strasse: Tiefe) und Baeume darauf
    ctx.beginPath();
    for(let i=0;i<pts.length;i++){const p=pts[i],y=basis-(basis-p[1])*0.55-46;if(i)ctx.lineTo(p[0],y);else ctx.moveTo(p[0],y);}
    ctx.lineTo(W+8,H+4);ctx.lineTo(-8,H+4);ctx.closePath();
    const fw=ctx.createLinearGradient(0,basis-120,0,basis);
    fw.addColorStop(0,P.fern[0]);fw.addColorStop(1,P.fern[1]);
    ctx.fillStyle=fw;ctx.fill();
    // Baeume, an der Strecke verankert (alle 0,017 der Strecke, Groesse und Versatz aus dem Index)
    for(let i=Math.floor(posAt(-30)/(0.017/F));;i++){
      const p=i*0.017/F, sx=sxAt(p); if(sx>W+30)break; if(sx<-30)continue;
      const hsh=((i*2654435761)>>>0)%97, r=5+(hsh%5), yb=basis-(basis-mitte(p))*0.55-46+8+(hsh%7);
      zfBaum(P.baum,sx,yb,r,hsh);
    }
    // 4. Grasstreifen hinter der Strasse (oberhalb des Bandes), dann Strasse, Narbe, Erde
    flaeche(-ZF_BAND_OBEN-14,-ZF_BAND_OBEN+2,P.gras);
    linie(-ZF_BAND_OBEN-14,P.grasLicht,2);
    // Erde unter der Strasse (vor dem Band, damit das Band sauber obenauf liegt)
    const erde=ctx.createLinearGradient(0,basis,0,H);
    erde.addColorStop(0,P.erde[0]);erde.addColorStop(1,P.erde[1]);
    flaeche(ZF_BAND_UNTEN+7,null,erde);
    for(const [o,a] of [[18,.40],[40,.34],[66,.30],[96,.26]]){
      linie(ZF_BAND_UNTEN+7+o,"rgba("+P.erdLinie+","+a+")",2.4);
      linie(ZF_BAND_UNTEN+7+o+3,"rgba("+P.erdLicht+","+(a*0.45)+")",1);
    }
    flaeche(ZF_BAND_UNTEN,ZF_BAND_UNTEN+8,P.narbe);
    linie(ZF_BAND_UNTEN+1,P.narbeLicht,1.5);
    // Strassenband
    ctx.beginPath();
    for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]-ZF_BAND_OBEN);else ctx.moveTo(p[0],p[1]-ZF_BAND_OBEN);}
    for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i][0],pts[i][1]+ZF_BAND_UNTEN);
    ctx.closePath();
    const as=ctx.createLinearGradient(0,basis-ZF_BAND_OBEN-90,0,basis+ZF_BAND_UNTEN);
    as.addColorStop(0,P.asphalt[0]);as.addColorStop(1,P.asphalt[1]);
    ctx.fillStyle=as;ctx.fill();
    ctx.lineJoin="round";ctx.lineCap="butt";
    linie(-ZF_BAND_OBEN+2,P.rand,1.6);
    linie(ZF_BAND_UNTEN-2,P.rand,1.6);
    // gestrichelte Mittellinie, an der Strecke verankert (alle 26 px der Strecke ein 14-px-Strich)
    ctx.beginPath();
    for(let i=Math.floor(((-30-L)/zm+v.links)/(26/F));;i++){
      const wx=i*26/F, sx=sxAt(wx/v.strecke); if(sx>W+30)break;
      const y0=mitte(wx/v.strecke)+5, y1=mitte((wx+14/F)/v.strecke)+5;
      ctx.moveTo(sx,y0);ctx.lineTo(sx+14*bz,y1);
    }
    ctx.strokeStyle=P.mitte;ctx.lineWidth=2.2;ctx.stroke();
    // 5. Zonenmarkierungen AUF dem Asphalt (flach, perspektivisch gestaucht)
    const namen=LAEUFER.map(u=>String(u.n||"").split(" ")[0].toUpperCase()).filter(n=>n&&n.length<=10);
    const worte=ZF_PAROLEN.concat(namen);
    zonen.forEach((z,zi)=>{
      const x0=sxAt(z.von), x1=sxAt(z.bis);
      if(x1<-60||x0>W+60)return;
      if(z.art==="steigung"){
        ctx.font="900 20px 'Arial Black',Impact,'Helvetica Neue',Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillStyle="rgba(244,241,232,.34)";
        const n=Math.max(1,Math.floor((x1-x0)/200)), sch=(z.bis-z.von)/n;
        for(let k=0;k<n;k++){
          const p=z.von+sch*(k+0.5), sx=sxAt(p); if(sx<-120||sx>W+120)continue;
          const wort=worte[(zi*5+k*3)%worte.length];
          ctx.save();ctx.translate(sx,mitte(p)+5);ctx.rotate(zfWinkel(p));ctx.scale(1,0.5);
          ctx.fillText(wort,0,0);ctx.restore();
        }
        ctx.textBaseline="alphabetic";
      } else if(z.art==="abfahrt"){
        ctx.strokeStyle="rgba(244,241,232,.40)";ctx.lineWidth=3.4;ctx.lineJoin="miter";
        const sch=0.02/F, n=Math.max(1,Math.ceil((z.bis-z.von)/sch));
        for(let k=0;k<n;k++){
          const p=z.von+sch*(k+0.5), sx=sxAt(p); if(sx<-20||sx>W+20)continue;
          ctx.save();ctx.translate(sx,mitte(p)+5);ctx.rotate(zfWinkel(p));ctx.scale(1,0.5);
          ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(5,0);ctx.lineTo(-7,12);ctx.stroke();
          ctx.restore();
        }
      } else {
        // Kurve: rot-weisse Curbs an beiden Bandraendern (die Zone ist eben, also genuegt fillRect)
        const sb=12*bz, i0=Math.floor((Math.max(x0,-sb)-x0)/sb), yT=mitte((z.von+z.bis)/2);
        for(let i=i0,sx=x0+i0*sb;sx<Math.min(x1,W+sb);i++,sx+=sb){
          ctx.fillStyle=i%2?"rgba(244,241,232,.9)":"rgba(192,57,43,.9)";
          ctx.fillRect(sx,yT-ZF_BAND_OBEN,Math.min(sb,x1-sx),5);ctx.fillRect(sx,yT+ZF_BAND_UNTEN-5,Math.min(sb,x1-sx),5);
        }
      }
    });
    // 6. Leitpfosten oben am Band, Warnschilder je Zonenbeginn
    for(let k=0, schritt=0.025/F; k*schritt<=1.0001; k++){
      const p=k*schritt;
      const sx=Math.round(sxAt(p)); if(sx<-4||sx>W+4)continue;
      const fy=Math.round(mitte(p)-ZF_BAND_OBEN-1);
      ctx.fillStyle="#f4f1e8";ctx.fillRect(sx-1,fy-11,3,11);
      ctx.fillStyle="#1a1a1a";ctx.fillRect(sx-1,fy-8,3,3);
    }
    for(const z of zonen){
      const sx=sxAt(z.von)+10; if(sx<-20||sx>W+20)continue;
      zfSchild(sx,Math.round(mitte(z.von)-ZF_BAND_OBEN-1),z.art);
    }
    // 7. Tore (Zwischenzeiten, Ziel) und Startpodest
    const tor=(pos,text,farbe,schach)=>{
      const sx=sxAt(pos); if(sx<-40||sx>W+40)return;
      const yo=mitte(pos)-ZF_BAND_OBEN, hoeh=78;
      // Strichmarke quer ueber das Band
      ctx.fillStyle=schach?"#f4f1e8":"rgba(244,241,232,.55)";
      ctx.beginPath();ctx.moveTo(sx-3,yo+2);ctx.lineTo(sx+3,yo+2);ctx.lineTo(sx+3,yo+ZF_BAND_OBEN+ZF_BAND_UNTEN-2);ctx.lineTo(sx-3,yo+ZF_BAND_OBEN+ZF_BAND_UNTEN-2);ctx.closePath();ctx.fill();
      if(schach){ctx.fillStyle="#1a1a1a";for(let k=0;k<9;k++)ctx.fillRect(sx-3+((k%2)?3:0),yo+2+k*5.3,3,5.3);}
      // Gerueststuetzen (vorn und hinten, Seitenansicht) und Schild darueber
      ctx.fillStyle="#d9d5c8";ctx.fillRect(sx-2,yo-hoeh,4,hoeh+6);ctx.fillRect(sx+12,yo-hoeh+10,3,hoeh-4);
      ctx.fillStyle=farbe;ctx.fillRect(sx-4,yo-hoeh-14,34,16);
      ctx.fillStyle="rgba(8,10,14,.55)";ctx.fillRect(sx-4,yo-hoeh+2,34,2);
      ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
      ctx.fillStyle="#fff";ctx.fillText(text,sx+13,yo-hoeh-2);
    };
    for(const [i,zp] of (BA().zwischenzeiten||[]).entries())tor(zp,"ZZ "+(i+1),"#c98a1d",false);
    tor(1,"ZIEL","#2a2f3a",true);
    zfStartPodest(sxAt,mitte);
    ctx.textAlign="center";
  }
  // Startpodest links vom Start: rotes Podest mit Rampe, START-Schild und die Uhr des naechsten Starters.
  function zfStartPodest(sxAt,mitte){
    const x0=sxAt(0); if(x0<-60)return;
    const yD=mitte(0)+5-ZF_RAMPE_H;          // Oberkante Podest = Fusslinie der Wartenden
    const breite=ZF_RAND_L-26;
    ctx.fillStyle="#3a2a24";ctx.fillRect(x0-breite,yD+8,breite-6,ZF_RAMPE_H+ZF_BAND_UNTEN-6);   // Unterbau
    ctx.fillStyle="#b53a30";ctx.fillRect(x0-breite,yD,breite-6,9);                                // Podestflaeche
    ctx.fillStyle="#d8574a";ctx.fillRect(x0-breite,yD,breite-6,2);
    ctx.fillStyle="#7e2a24";                                                                      // Rampe zur Strasse
    ctx.beginPath();ctx.moveTo(x0-6,yD);ctx.lineTo(x0+24,yD+ZF_RAMPE_H);ctx.lineTo(x0-6,yD+ZF_RAMPE_H);ctx.closePath();ctx.fill();
    ctx.fillStyle="#c9453a";
    ctx.beginPath();ctx.moveTo(x0-6,yD);ctx.lineTo(x0+24,yD+ZF_RAMPE_H);ctx.lineTo(x0+24,yD+ZF_RAMPE_H-2);ctx.lineTo(x0-6,yD-2);ctx.closePath();ctx.fill();
    // Dach/Schild
    const hs=64;
    ctx.fillStyle="#e8e5da";ctx.fillRect(x0-breite+2,yD-hs,3,hs);ctx.fillRect(x0-14,yD-hs,3,hs);
    ctx.fillStyle="#b53a30";ctx.fillRect(x0-breite-2,yD-hs-14,breite+2,16);
    ctx.fillStyle="#8a2a24";ctx.fillRect(x0-breite-2,yD-hs+1,breite+2,2);
    ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
    ctx.fillStyle="#fff";ctx.fillText("START",x0-breite/2-3,yD-hs-1);
    // Die Uhr des naechsten Starters steht NICHT mehr hier im Bild (Rework 16.11.): mit der Folgekamera liegt die
    // Rampe meist ausserhalb des Ausschnitts, die Anzeige sitzt deshalb fest oben links (zeichneZfKopf).
  }
  function bodenZeitfahren(){
    // GRUNDSTOCK: Lava-Ambiente nur in der Iso-Welt "Hoellenschlund" (reine Anzeige, s. zfAmbienteTon).
    zfAmbienteTon(zfIso()&&zfIsoWeltId()==="hoellenschlund");
    // SEITENANSICHT (Task #155, s. Kopfkommentar zfSeite): ersetzt den GANZEN Hintergrund.
    if(zfSeite()&&BA().gelaende&&BA().gelaende.length){ if(zfIso()){ zfIsoBoden(); return; } zfSeitenBild(BA().gelaende); return; }
    // KULISSE (Kulissen-Integration Batch 8, 08.11., s. scripts/baue-kulisse-zeitfahren.py): kommt
    // ueber bodenSpurtGerade() -> kulisseZeichnen(), kein eigener Aufruf noetig. Sie bringt nur das
    // Panorama der Streckenkarte (Kopfstreifen) und deren Asphalt (Bahnband) mit, NICHT das in die
    // PixelLab-Szene eingebrannte Demo-Profil -- sichtbar bleibt allein das Profil aus `gelaende`
    // (Schicht 1 und 2 unten, beide unveraendert). Reine Anzeige.
    bodenSpurtGerade();
    const zonen=BA().gelaende; if(!zonen||!zonen.length)return;
    // STRECKENBILD STATT FARBBAENDERN (Kulissen-Rework 10.11., s. zfStreckenbild unten): liegt eine
    // Kulisse unter dem Rennen, zeichnet der Motor die Zonen als Strassenbild der Tour (Parolen,
    // Pfeile, Curbs, Warnschilder, Leitpfosten) und das Panorama als Parallaxe aus den echten
    // PixelLab-Ebenen. Ohne Kulisse (Headless-Runner, Bild fehlt) bleibt der alte Weg darunter
    // Wort fuer Wort stehen.
    if(kulisseSichtbar())return zfStreckenbild(zonen);
    const oben=bahnOben(), unten=H*0.94;
    // ---- Schicht 1: Terrain-Toenung + Schraffur, Zone fuer Zone ueber der fertigen Bahn.
    for(const z of zonen){
      const x0=camX(z.von), x1=camX(z.bis);
      if(x1<-40||x0>W+40)continue;              // ausserhalb des Bildausschnitts
      const steig=z.art==="steigung", ab=z.art==="abfahrt";
      ctx.save();
      ctx.beginPath();ctx.rect(x0,oben,Math.max(1,x1-x0),unten-oben);ctx.clip();
      ctx.fillStyle=steig?"rgba(184,90,46,.22)":ab?"rgba(72,142,224,.20)":"rgba(242,215,90,.16)";
      ctx.fillRect(x0,oben,x1-x0,unten-oben);
      ctx.strokeStyle=steig?"rgba(255,200,150,.32)":ab?"rgba(190,225,255,.34)":"rgba(255,240,180,.30)";
      ctx.lineWidth=1.4;
      if(steig||ab){
        // Schraeglinien: bei Steigung von unten-links nach oben-rechts (Anstieg), bei
        // Abfahrt von oben-links nach unten-rechts (Gefaelle) — die Richtung selbst traegt
        // die Aussage, unabhaengig von der Farbe.
        for(let hx=x0-40;hx<x1+40;hx+=12){
          ctx.beginPath();
          if(steig){ctx.moveTo(hx,unten);ctx.lineTo(hx+40,oben);}
          else{ctx.moveTo(hx,oben);ctx.lineTo(hx+40,unten);}
          ctx.stroke();
        }
      } else {
        // Kurve: Kreuzschraffur statt gerichteter Linien, weil eine Kurve keine Steigung
        // hat — dieselbe „technisch, nicht bergig"-Aussage wie `gelaendeFaktor()` fuer
        // `art==="kurve"` trifft (WENDIGKEIT statt ENDTEMPO/Bergfaehigkeit).
        for(let hx=x0-16;hx<x1+16;hx+=16){
          ctx.beginPath();ctx.moveTo(hx,oben);ctx.lineTo(hx+16,unten);ctx.stroke();
          ctx.beginPath();ctx.moveTo(hx+16,oben);ctx.lineTo(hx,unten);ctx.stroke();
        }
      }
      ctx.restore();
      // Glyphe als dritte, formbasierte Kodierung (s. Kopfkommentar).
      const mx=(Math.max(x0,-20)+Math.min(x1,W+20))/2;
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
      ctx.lineWidth=2.5; ctx.strokeStyle="rgba(8,10,14,.8)";
      const glyph=steig?"▲":ab?"▼":"S";
      ctx.strokeText(glyph,mx,oben+17);
      ctx.fillStyle=steig?"#e0956a":ab?"#8fc3f5":"#f2d75a";
      ctx.fillText(glyph,mx,oben+17);
    }
    // ---- Schicht 2: Hoehensilhouette. Steigung addiert ZF_HUEGEL_PX, die naechste Abfahrt
    // zieht dieselbe Menge wieder ab (geklemmt bei 0, falls die Streckenfuehrung sich je
    // aendert und zwei Abfahrten aufeinanderfolgen); Kurven aendern die Hoehe nicht.
    let h=0; const pts=[[0,0]];
    for(const z of zonen){
      pts.push([z.von,h]);
      if(z.art==="steigung")h+=ZF_HUEGEL_PX; else if(z.art==="abfahrt")h=Math.max(0,h-ZF_HUEGEL_PX);
      pts.push([z.bis,h]);
    }
    pts.push([1,h]);
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,oben);ctx.clip();   // der Huegel waechst NUR ueber die Bahn, nie hinein
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.lineTo(camX(pts[pts.length-1][0]),oben);
    ctx.closePath();
    const hg=ctx.createLinearGradient(0,oben,0,oben-ZF_HUEGEL_PX*2.2);
    hg.addColorStop(0,"rgba(58,74,42,.85)");hg.addColorStop(0.55,"rgba(94,74,46,.82)");
    hg.addColorStop(1,"rgba(150,120,86,.78)");
    ctx.fillStyle=hg;ctx.fill();
    ctx.strokeStyle="rgba(230,220,190,.55)";ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben-pts[0][1]);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.stroke();
    ctx.restore();
  }

  // ================== ZEITFAHREN: STRECKENBILD STATT FARBBAENDERN (Kulissen-Rework 10.11.) ====
  // Chris, 10.11., nach einem Screenshot: "was ist das ingame für ein time trial? dachte da sind
  // schon überall die neuen assets und dass es gut aussieht? aber das ist auch trash wie spurt".
  // Befund (docs/design/zeitfahren-kulissen-rework-10-11.md): die PixelLab-Streckenkarten liegen
  // seit der Asset-Runde vollstaendig vor (public/szenen/time-trial/<karte>/assets: far/mid/course/
  // front, je 4000 px breit), der Motor nutzte davon aber nur einen 58 px hohen, STARREN Ausschnitt
  // (baue-kulisse-zeitfahren.py) -- und legte ueber den Asphalt die alten, lauten Zonenbaender mit
  // Schraffur und ▲/▼/S-Glyphen. Was das Bild beherrschte, war also die Fallback-Grafik, nicht die
  // Kulisse.
  //
  // Jetzt, NUR wenn eine Kulisse sichtbar ist (sonst der alte Weg oben, bit-identisch):
  //  1. PANORAMA ALS PARALLAXE aus den echten Ebenen `far` und `mid` der gewaehlten Karte: beide
  //     wandern mit der Kamera (0,12 bzw. 0,30 ihrer Fahrt), gespiegelt gekachelt ab x=1000 (links
  //     davon traegt jede Karte ein Startbild mit harter Kante, s. ZF_PANORAMA_X0 im Builder).
  //  2. HOEHENPROFIL ALS STRASSE: dieselbe Kontur aus `gelaende` wie oben (ZF_HUEGEL_PX), jetzt als
  //     Wiesenhuegel mit Asphaltband und Mittelstrich statt brauner Flaeche.
  //  3. ZONEN ALS STRASSENBILD statt Farbband + Schraffur + Glyphe: Steigung = auf den Asphalt
  //     gemalte Fan-Parolen wie an jedem Tour-Anstieg (ALLEZ/HOPP/… und die Namen der Fahrer),
  //     Abfahrt = gemalte Richtungspfeile, Kurve = rot-weisse Curbs an beiden Bahnraendern. Dazu je
  //     Zonenbeginn ein Warnschild am Strassenrand (Dreieck mit Rampe bzw. Richtungstafel) und
  //     Leitpfosten entlang der Bahn. Die Toenung bleibt als leise dritte Kodierung (Farbe + Muster
  //     + Schildform), damit die Zonen auch ohne Farbunterscheidung lesbar sind.
  // Reine Anzeige: liest `BA().gelaende`, `LAEUFER[].n`, camX/camView -- kein rr(), kein Schreiben
  // in den Rennzustand. Laden die Ebenen (noch) nicht, bleibt der Kopfstreifen der Kulisse stehen.
  //
  // Horizont je Karte: erste Zeile, ab der `mid` dicht wird (dieselbe Regel wie `dicht` in
  // scripts/baue-kulisse-zeitfahren.py), nachgemessen am 10.11.
  const ZF_PANO_HORIZONT={standard:199,"bergzeitfahren-alpen":476,"etappe-pass":372,"abfahrt-kamm":373,
    "etappe-kueste":221,"flachsprint-kueste":215,"etappe-mittelgebirge":199,"huegel-weinberge":202,
    "etappe-strade-bianche":205,"etappe-vulkan":281,"wueste-hitze":211};
  const ZF_PANO_X0=1000, ZF_PANO_UNTER=30, ZF_PANO_SKALA=0.24;
  const ZF_PAROLEN=["ALLEZ","HOPP","VAMOS","FORZA","ALLEZ ALLEZ","GO GO","HOPP HOPP"];
  // PALETTE JE KARTE (Folgerunde 16.11., Z1): die Seitenansicht malte auf JEDER Karte Wiese, Gras und braune Erde -- auch in
  // Wueste, Kueste oder am Vulkan. Jetzt zieht zfSeitenBild() Himmel (nur sichtbar, solange das Panorama nicht geladen ist),
  // ferne Huegel, Baumschlag, Grasstreifen, Narbe, Erde und Asphalt aus dieser Tabelle, Schluessel = Kulissen-Id. Die Farben
  // sind KEINE neuen Bild-Assets, sondern aus den vorhandenen Karten abgelesen: Himmel aus dem Kopf des Kulissenbildes, Boden
  // aus dessen unterem Rand und der dichten Zeile der Ebene `mid` (Messung 16.11.: Wueste #e99b45/#e4ac5e, Kueste #f7d797/
  // #b5ad63, Weinberge #dfab45, Strade Bianche #dec06d, Vulkan #291f3c/#5b5259, Alpen #2a5b51). `standard` ist die bisherige
  // Wiese, Wort fuer Wort -- ohne Eintrag (neue Karte) gilt sie auch. stil: laub | nadel | palme | kaktus | zypresse | reben | kahl.
  // rand/mitte: Farbe der Randlinien und der Mittelstriche auf dem Band (Strade Bianche: heller Schotter, dort sonst unsichtbar).
  const ZF_PAL_STANDARD={himmel:["#8fd3f4","#dcefef"],fern:["#79b25a","#5b9446"],
    baum:{stil:"laub",a:"#2f6e34",b:"#3c7d3a",stamm:"#3b2a1c",licht:"rgba(190,230,150,.35)"},
    gras:"#4f8a3c",grasLicht:"rgba(160,210,110,.8)",narbe:"#3f7a35",narbeLicht:"rgba(150,205,100,.7)",
    erde:["#7a5636","#3c2a1c"],erdLinie:"26,16,8",erdLicht:"190,150,100",asphalt:["#5b5f68","#464952"],
    rand:"rgba(244,241,232,.9)",mitte:"rgba(244,241,232,.75)",profil:"rgba(120,160,104,.26)"};
  const ZF_PALETTE={
    "standard":ZF_PAL_STANDARD,
    "bergzeitfahren-alpen":{himmel:["#54a8e3","#bfdcf2"],fern:["#5d8f6e","#3f7457"],
      baum:{stil:"nadel",a:"#1f4a3a",b:"#2a5b51",stamm:"#3b2a1c",licht:"rgba(170,215,190,.28)"},
      gras:"#4a8048",grasLicht:"rgba(150,200,120,.8)",narbe:"#3b6e3c",narbeLicht:"rgba(140,195,110,.7)",
      erde:["#6d655e","#2e2a28"],erdLinie:"20,18,18",erdLicht:"175,170,165",asphalt:["#585c66","#434650"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(110,150,130,.26)"},
    "etappe-pass":{himmel:["#96d7fb","#d9ecf6"],fern:["#6b8a6a","#4d6e55"],
      baum:{stil:"nadel",a:"#22483a",b:"#2a5b51",stamm:"#3b2a1c",licht:"rgba(170,215,190,.28)"},
      gras:"#5a7f4a",grasLicht:"rgba(170,205,125,.8)",narbe:"#486f3e",narbeLicht:"rgba(150,195,110,.7)",
      erde:["#7a6c5e","#30291f"],erdLinie:"24,18,12",erdLicht:"185,170,150",asphalt:["#5a5d65","#44474f"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(125,150,120,.26)"},
    "abfahrt-kamm":{himmel:["#90e1e7","#cfeef0"],fern:["#5a8268","#40665a"],
      baum:{stil:"nadel",a:"#27493f",b:"#2d4850",stamm:"#3b2a1c",licht:"rgba(170,215,200,.28)"},
      gras:"#5a8a48",grasLicht:"rgba(165,210,125,.8)",narbe:"#467a3c",narbeLicht:"rgba(150,200,115,.7)",
      erde:["#6e6b62","#2c2b28"],erdLinie:"20,20,18",erdLicht:"175,172,160",asphalt:["#585c66","#434650"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(115,155,135,.26)"},
    "etappe-kueste":{himmel:["#4fcffb","#bfeefb"],fern:["#b7bd6a","#9aa856"],
      baum:{stil:"palme",a:"#2f8a4a",b:"#58b05a",stamm:"#7a5a3a",licht:"rgba(220,245,170,.3)"},
      gras:"#a3b05a",grasLicht:"rgba(225,232,150,.8)",narbe:"#c8b878",narbeLicht:"rgba(248,232,172,.8)",
      erde:["#c9a46a","#7a5a34"],erdLinie:"60,40,18",erdLicht:"232,202,142",asphalt:["#62656d","#4a4d55"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(214,190,120,.30)"},
    "flachsprint-kueste":{himmel:["#b2e8fb","#e2f4f8"],fern:["#a7b872","#8aa35c"],
      baum:{stil:"palme",a:"#3a8c48",b:"#62b058",stamm:"#7a5a3a",licht:"rgba(220,245,170,.3)"},
      gras:"#9ab45c",grasLicht:"rgba(220,235,150,.8)",narbe:"#b5b36a",narbeLicht:"rgba(240,230,168,.8)",
      erde:["#b99a62","#6e5530"],erdLinie:"56,38,16",erdLicht:"225,198,140",asphalt:["#62656d","#4a4d55"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(200,190,120,.28)"},
    "etappe-mittelgebirge":{himmel:["#cdf8eb","#e8f4ee"],fern:["#7aa862","#5a8a4e"],
      baum:{stil:"laub",a:"#35693a",b:"#47804a",stamm:"#3b2a1c",licht:"rgba(190,230,150,.35)"},
      gras:"#5a8c42",grasLicht:"rgba(165,212,115,.8)",narbe:"#477c3a",narbeLicht:"rgba(150,205,105,.7)",
      erde:["#7a5a3a","#3a2a1c"],erdLinie:"26,16,8",erdLicht:"190,150,100",asphalt:ZF_PAL_STANDARD.asphalt,
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(125,160,105,.26)"},
    "huegel-weinberge":{himmel:["#abc7e8","#e8eef0"],fern:["#b7b45a","#8f9a44"],
      baum:{stil:"reben",a:"#6f8a2e",b:"#8aa23c",stamm:"#5a4128",licht:"rgba(225,235,150,.32)"},
      gras:"#8a9c3e",grasLicht:"rgba(205,222,130,.8)",narbe:"#6f8a34",narbeLicht:"rgba(190,215,115,.7)",
      erde:["#9a6e3a","#4a3018"],erdLinie:"40,24,8",erdLicht:"215,170,105",asphalt:ZF_PAL_STANDARD.asphalt,
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(190,175,90,.28)"},
    "etappe-strade-bianche":{himmel:["#abc7e8","#eadfc8"],fern:["#cdb86c","#b3a05a"],
      baum:{stil:"zypresse",a:"#2c4a2c",b:"#3a5c34",stamm:"#3b2a1c",licht:"rgba(190,215,150,.28)"},
      gras:"#c4b062",grasLicht:"rgba(242,228,155,.8)",narbe:"#a89654",narbeLicht:"rgba(235,220,150,.75)",
      erde:["#cdbf9a","#7c6a48"],erdLinie:"70,56,30",erdLicht:"242,232,205",asphalt:["#8d8672","#756e5c"],
      rand:"rgba(250,246,232,.92)",mitte:"rgba(250,246,232,.7)",profil:"rgba(205,185,110,.30)"},
    "etappe-vulkan":{himmel:["#7d537a","#c0707a"],fern:["#3b2e3e","#2a2030"],
      baum:{stil:"kahl",a:"#1c1418",b:"#2a1c20",stamm:"#1c1418",licht:"rgba(230,120,70,.28)"},
      gras:"#4a4048",grasLicht:"rgba(205,120,90,.7)",narbe:"#3a3036",narbeLicht:"rgba(225,110,70,.6)",
      erde:["#3a3036","#15101a"],erdLinie:"8,4,10",erdLicht:"150,90,80",asphalt:["#46444c","#33323a"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(200,110,80,.26)"},
    "wueste-hitze":{himmel:["#f9fdcf","#f1dfb9"],fern:["#e0a85a","#c98a40"],
      baum:{stil:"kaktus",a:"#4f7a3c",b:"#6a9a4c",stamm:"#3f6230",licht:"rgba(200,235,150,.3)"},
      gras:"#d9a458",grasLicht:"rgba(250,222,150,.85)",narbe:"#e4b868",narbeLicht:"rgba(255,235,175,.8)",
      erde:["#c68a4a","#6a4524"],erdLinie:"70,40,16",erdLicht:"242,202,142",asphalt:["#66625c","#4e4b47"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(230,170,90,.28)"}
  };
  const zfPalette=()=>ZF_PALETTE[kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:""]||ZF_PAL_STANDARD;
  // Ein Baum der Palette, Fuss bei (sx,yb), Groesse r (5..9). Alle Formen sind Canvas-Primitive, kein Bild.
  function zfBaum(B,sx,yb,r,hsh){
    const farbe=hsh%3?B.a:B.b;
    ctx.fillStyle=B.stamm;
    if(B.stil==="nadel"){
      ctx.fillRect(Math.round(sx)-1,yb-3,2,5);
      ctx.fillStyle=farbe;
      for(const [k,f] of [[0,1],[0.9,0.78],[1.8,0.56]]){
        ctx.beginPath();ctx.moveTo(sx-r*0.95*f,yb-2-k*r*0.55);ctx.lineTo(sx,yb-2-k*r*0.55-r*1.5);ctx.lineTo(sx+r*0.95*f,yb-2-k*r*0.55);ctx.closePath();ctx.fill();
      }
    } else if(B.stil==="palme"){
      const h=r*2.3;
      ctx.strokeStyle=B.stamm;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,yb+2);ctx.quadraticCurveTo(sx+r*0.45,yb-h*0.5,sx+r*0.2,yb-h);ctx.stroke();
      ctx.strokeStyle=farbe;ctx.lineWidth=2.4;ctx.lineCap="round";
      for(const a of [-2.6,-2.05,-1.5,-0.95,-0.4]){
        ctx.beginPath();ctx.moveTo(sx+r*0.2,yb-h);ctx.quadraticCurveTo(sx+r*0.2+Math.cos(a)*r*0.9,yb-h+Math.sin(a)*r*0.9-r*0.2,sx+r*0.2+Math.cos(a)*r*1.5,yb-h+Math.sin(a)*r*1.1+r*0.6);ctx.stroke();
      }
      ctx.lineCap="butt";
    } else if(B.stil==="kaktus"){
      const h=r*2.2, w=Math.max(2,r*0.5);
      ctx.fillStyle=farbe;
      ctx.fillRect(Math.round(sx-w/2),yb-h,w,h+2);
      ctx.fillRect(Math.round(sx-w/2-r*0.7),yb-h*0.62,r*0.7,w*0.8);ctx.fillRect(Math.round(sx-w/2-r*0.7),yb-h*0.62-r*0.8,w*0.8,r*0.8+w*0.8);
      ctx.fillRect(Math.round(sx+w/2),yb-h*0.45,r*0.7,w*0.8);ctx.fillRect(Math.round(sx+w/2+r*0.7-w*0.8),yb-h*0.45-r*0.7,w*0.8,r*0.7+w*0.8);
      ctx.fillStyle=B.licht;ctx.fillRect(Math.round(sx-w/2),yb-h,Math.max(1,w*0.3),h);
    } else if(B.stil==="zypresse"){
      ctx.fillRect(Math.round(sx)-1,yb-2,2,4);
      ctx.fillStyle=farbe;ctx.beginPath();ctx.ellipse(sx,yb-r*1.5,r*0.42,r*1.7,0,0,6.283);ctx.fill();
      ctx.fillStyle=B.licht;ctx.beginPath();ctx.ellipse(sx-r*0.14,yb-r*1.7,r*0.14,r*1.1,0,0,6.283);ctx.fill();
    } else if(B.stil==="reben"){
      ctx.fillStyle=farbe;
      for(const dx of [-r*0.9,r*0.9]){ctx.beginPath();ctx.ellipse(sx+dx,yb-r*0.35,r*0.9,r*0.55,0,0,6.283);ctx.fill();}
      ctx.fillStyle=B.licht;ctx.beginPath();ctx.ellipse(sx-r*0.9,yb-r*0.5,r*0.5,r*0.25,0,0,6.283);ctx.fill();
    } else if(B.stil==="kahl"){
      ctx.fillRect(Math.round(sx)-1,yb-r*2.2,2,r*2.2+2);
      ctx.strokeStyle=B.stamm;ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(sx,yb-r*1.5);ctx.lineTo(sx-r*0.9,yb-r*2.3);ctx.moveTo(sx,yb-r*1.1);ctx.lineTo(sx+r*0.8,yb-r*1.8);ctx.stroke();
      ctx.fillStyle=B.licht;ctx.fillRect(Math.round(sx)-1,yb-1,2,2);                 // Glut am Fuss
    } else {
      ctx.fillRect(Math.round(sx)-1,yb-3,2,6);
      ctx.fillStyle=farbe;
      ctx.beginPath();ctx.arc(sx,yb-r-1,r,0,6.283);ctx.fill();
      ctx.fillStyle=B.licht;
      ctx.beginPath();ctx.arc(sx-r*0.3,yb-r-1-r*0.3,r*0.5,0,6.283);ctx.fill();
    }
  }
  const zfEbenenCache={};
  function zfEbenen(){
    if(!kulisseAktiv||kulisseAktiv.disc!==disc)return null;
    const id=kulisseAktiv.id; if(!(id in ZF_PANO_HORIZONT))return null;
    let e=zfEbenenCache[id];
    if(!e){
      const ordner="/szenen/time-trial/"+(id==="standard"?"demo-assets":id+"/assets")+"/";
      e=zfEbenenCache[id]={};
      for(const n of ["far","mid"]){
        const im=new Image();
        im.onload=()=>{ try{ if(!running&&kulisseAktiv&&kulisseAktiv.id===id&&kulisseAktiv.disc===disc)draw(); }catch(_){} };
        im.src=ordner+n+".png"; e[n]=im;
      }
    }
    const da=im=>!!im&&im.complete&&im.naturalWidth>0;
    return da(e.far)&&da(e.mid)?e:null;
  }
  function zfPanorama(e,panH){
    const id=kulisseAktiv.id;
    const unter=Math.min(e.far.naturalHeight,ZF_PANO_HORIZONT[id]+ZF_PANO_UNTER);
    const hs=Math.min(unter,Math.round(panH/ZF_PANO_SKALA));
    const sy=unter-hs, sw=e.far.naturalWidth-ZF_PANO_X0, bw=sw*panH/hs;
    const weg=camView().links*cam.zoom;     // Kamerafahrt in Bildschirm-Pixeln
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,panH);ctx.clip();
    ctx.imageSmoothingEnabled=false;
    for(const [im,par] of [[e.far,0.12],[e.mid,0.30]]){
      const off=((weg*par)%(2*bw)+2*bw)%(2*bw);
      for(let i=0,x=-off;x<W;i++,x+=bw){
        if(x+bw<=0)continue;
        if(i%2){ ctx.save();ctx.translate(x+bw,0);ctx.scale(-1,1);
          ctx.drawImage(im,ZF_PANO_X0,sy,sw,hs,0,0,bw,panH);ctx.restore(); }
        else ctx.drawImage(im,ZF_PANO_X0,sy,sw,hs,x,0,bw,panH);
      }
    }
    // Dieselbe Lesbarkeits-Abdunklung wie kulisseZeichnen() sie ueber die ganze Leinwand legt.
    ctx.fillStyle="rgba(10,10,16,"+kulisseAktiv.dunkel+")";ctx.fillRect(0,0,W,panH);
    ctx.restore();
  }
  // Warnschild am Strassenrand, Fuss auf der Bahnoberkante.
  function zfSchild(x,fuss,art){
    ctx.save();
    ctx.fillStyle="#6b6f78";ctx.fillRect(Math.round(x)-1,fuss-24,2,24);
    const cy=fuss-32;
    if(art==="kurve"){
      ctx.fillStyle="#c0392b";ctx.fillRect(x-13,cy-7,26,14);
      ctx.strokeStyle="#1a1a1a";ctx.lineWidth=1;ctx.strokeRect(x-13+0.5,cy-7+0.5,25,13);
      ctx.strokeStyle="#f4f1e8";ctx.lineWidth=2.4;ctx.lineJoin="miter";
      for(const dx of [-7,0,7]){ctx.beginPath();ctx.moveTo(x+dx-3,cy-4);ctx.lineTo(x+dx+2,cy);ctx.lineTo(x+dx-3,cy+4);ctx.stroke();}
    } else {
      ctx.beginPath();ctx.moveTo(x,cy-11);ctx.lineTo(x+12,cy+9);ctx.lineTo(x-12,cy+9);ctx.closePath();
      ctx.fillStyle="#f4f1e8";ctx.fill();ctx.strokeStyle="#c0392b";ctx.lineWidth=3;ctx.lineJoin="round";ctx.stroke();
      ctx.fillStyle="#1a1a1a";ctx.beginPath();
      if(art==="steigung"){ctx.moveTo(x-7,cy+6);ctx.lineTo(x+7,cy+6);ctx.lineTo(x+7,cy-2);}
      else {ctx.moveTo(x-7,cy+6);ctx.lineTo(x+7,cy+6);ctx.lineTo(x-7,cy-2);}
      ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  function zfStreckenbild(zonen){
    const oben=bahnOben(), unten=H*0.94;
    // ---- 1. Panorama-Parallaxe im Kopfstreifen (ueber dem schmalen Grasrand der Kulisse).
    const e=zfEbenen();
    if(e)zfPanorama(e,Math.round(oben)-8);
    // ---- 3. Zonen als Strassenbild (vor dem Profil, damit Schilder obenauf stehen).
    const namen=LAEUFER.map(u=>String(u.n||"").split(" ")[0].toUpperCase()).filter(n=>n&&n.length<=10);
    const worte=ZF_PAROLEN.concat(namen);
    const bandH=unten-oben;
    zonen.forEach((z,zi)=>{
      const x0=camX(z.von), x1=camX(z.bis);
      if(x1<-40||x0>W+40)return;
      const steig=z.art==="steigung", ab=z.art==="abfahrt";
      ctx.save();
      ctx.beginPath();ctx.rect(x0,oben,Math.max(1,x1-x0),bandH);ctx.clip();
      ctx.fillStyle=steig?"rgba(196,120,70,.10)":ab?"rgba(90,150,220,.09)":"rgba(242,215,90,.06)";
      ctx.fillRect(x0,oben,x1-x0,bandH);
      if(steig){
        // Gemalte Parolen, an der Strecke verankert (wandern mit der Kamera), drei Reihen versetzt.
        // Abstand in Bildschirm-Pixeln (eine Parole je ~230 px und Reihe), damit sie sich bei keiner
        // Zoomstufe ueberlappen; was nicht ganz in die Zone passt, entfaellt statt abgeschnitten.
        ctx.font="900 21px 'Arial Black',Impact,'Helvetica Neue',Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillStyle="rgba(244,241,232,.27)";
        const n=Math.max(1,Math.floor((x1-x0)/230)), schritt=(z.bis-z.von)/n;
        for(let k=0;k<n;k++)for(let r=0;r<3;r++){
          const p=z.von+schritt*(k+(r%2?0.7:0.3));
          const wx=camX(p), wy=oben+bandH*(0.2+0.3*r);
          if(wx<-160||wx>W+160)continue;
          const wort=worte[(zi*5+k*3+r)%worte.length], hb=ctx.measureText(wort).width/2+4;
          if(wx-hb<x0||wx+hb>x1)continue;
          ctx.save();ctx.translate(wx,wy);ctx.rotate(r===1?0.04:-0.04);
          ctx.fillText(wort,0,0);ctx.restore();
        }
        ctx.textBaseline="alphabetic";
      } else if(ab){
        // Gemalte Richtungspfeile in Fahrtrichtung.
        ctx.strokeStyle="rgba(244,241,232,.30)";ctx.lineWidth=4;ctx.lineJoin="miter";ctx.lineCap="butt";
        const schritt=0.02, n=Math.max(1,Math.ceil((z.bis-z.von)/schritt));
        for(let k=0;k<n;k++)for(const fy of [0.3,0.7]){
          const px=camX(z.von+schritt*(k+0.5)), py=oben+bandH*fy;
          if(px<-30||px>W+30)continue;
          for(const dx of [-9,0]){ctx.beginPath();ctx.moveTo(px+dx-6,py-14);ctx.lineTo(px+dx+6,py);ctx.lineTo(px+dx-6,py+14);ctx.stroke();}
        }
      } else {
        // Rot-weisse Curbs an beiden Bahnraendern, an der Strecke verankert.
        const sb=12, start=Math.floor((Math.max(x0,-sb)-x0)/sb);
        for(let i=start,x=x0+start*sb;x<Math.min(x1,W+sb);i++,x+=sb){
          ctx.fillStyle=i%2?"rgba(244,241,232,.88)":"rgba(192,57,43,.88)";
          ctx.fillRect(x,oben,sb,6);ctx.fillRect(x,unten-6,sb,6);
        }
      }
      ctx.restore();
    });
    // ---- 2. Hoehenprofil als Strasse ueber einen Wiesenhuegel (Kontur wie im alten Weg).
    let h=0; const pts=[[0,0]];
    for(const z of zonen){
      pts.push([z.von,h]);
      if(z.art==="steigung")h+=ZF_HUEGEL_PX; else if(z.art==="abfahrt")h=Math.max(0,h-ZF_HUEGEL_PX);
      pts.push([z.bis,h]);
    }
    pts.push([1,h]);
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,oben);ctx.clip();
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.lineTo(camX(pts[pts.length-1][0]),oben);
    ctx.closePath();
    const hg=ctx.createLinearGradient(0,oben,0,oben-ZF_HUEGEL_PX*2.2);
    hg.addColorStop(0,"rgba(44,78,40,.96)");hg.addColorStop(1,"rgba(92,136,66,.94)");
    ctx.fillStyle=hg;ctx.fill();
    const strasse=()=>{ctx.beginPath();ctx.moveTo(camX(pts[0][0]),oben-pts[0][1]-2);
      for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]-2);};
    ctx.lineJoin="round";ctx.lineCap="round";
    strasse();ctx.strokeStyle="#24262b";ctx.lineWidth=7;ctx.stroke();
    strasse();ctx.strokeStyle="#5b5e66";ctx.lineWidth=5;ctx.stroke();
    strasse();ctx.strokeStyle="rgba(244,241,232,.75)";ctx.lineWidth=1;ctx.setLineDash([5,5]);ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // ---- Leitpfosten entlang der Bahnoberkante und Warnschilder je Zonenbeginn.
    const fuss=Math.round(oben);
    for(let p=0;p<=1.0001;p+=0.025){
      const x=Math.round(camX(p)); if(x<-4||x>W+4)continue;
      ctx.fillStyle="#f4f1e8";ctx.fillRect(x-1,fuss-10,3,10);
      ctx.fillStyle="#1a1a1a";ctx.fillRect(x-1,fuss-8,3,3);
    }
    for(const z of zonen){
      const x=camX(z.von)+10; if(x<-20||x>W+20)continue;
      zfSchild(x,fuss,z.art);
    }
  }
  // ============================ GELAENDE (Zeitfahren, K5) ============================
  // Chris' Auftrag woertlich: "manchmal wirds auch etwas huegelig oder so wo dann andere
  // stats noch rein spielen". Ersetzt die neun Kurven-Huerden mit Sturzrisiko
  // (docs/design/zeitfahren-recherche-06-09.md Abschnitt 3.1) durch ein STETIGES
  // Streckenprofil: eine Zone kostet (oder schenkt) Tempo an ihrem Rand nichts und in
  // ihrer Mitte am meisten, OHNE rr()-Aufruf und ohne Sturz/Ausscheiden — ein echtes
  // Hoehenprofil statt einer Falle. Nur aktiv, wenn `BA().gelaende` gesetzt ist (heute
  // nur Time-Trial); jede andere Bahn bleibt bit-identisch, weil `gelaendeAn` dort sofort
  // `null` liefert und `gelaendeFaktor`/`gelaendeZehrFaktor` dann 1 zurueckgeben.
  function skillLesen(u,name){ return u[name]||0; }
  function gelaendeAn(pos){
    const zn=BA().gelaende; if(!zn)return null;
    for(const z of zn){ if(pos>=z.von&&pos<=z.bis){
      const mitte=(z.von+z.bis)/2, halb=(z.bis-z.von)/2||1;
      return {art:z.art, staerke:1-Math.abs(pos-mitte)/halb};
    }}
    return null;
  }
  // STRECKENTYP (14.12., 61-11): der Belag (Pflaster, Dirt) liegt als eigener Faktor ueber der Gelaendezone; ohne `belag` (Klassik) bleibt es
  // exakt der alte Wert (bit-gleich).
  function gelaendeFaktor(u){
    const f=gelaendeFaktorZone(u);
    return BA().belag?f*zfBelagFaktor(u):f;
  }
  function gelaendeFaktorZone(u){
    const z=gelaendeAn(u.pos); if(!z)return 1;
    const A=BA();
    // STEIGUNG: kostet Tempo, abgefedert durch die Bergfaehigkeit (ENDTEMPO — "wer hinten
    // noch Reserven hat, holt am Berg etwas raus", genau Chris' Fiktion).
    //
    // NEBENWEG WUCHT (Pp-Fix, 23.09., zweiter Kalibrierschritt nach der kurveSkill-Aenderung
    // oben). WUCHT (torment:40,dexterity:32,awareness:28) hatte in Time-Trial ueberhaupt
    // keinen Kanal: sein einziger Leser war der Huerden-Sturz-Zweig in stepSpurt, und der
    // laeuft nie, weil `hindernisse:[]` (K5) die Schleife auf null Durchlaeufe setzt — genau
    // dieselbe Lehre wie bei TECHNIK oben, nur beim naechsten toten Sub-Skill. Torment liest
    // dadurch seit K5 durchgaengig 0 %, wo die Matrix 3 sagt.
    // Statt eines dritten, eigenen Gelaende-Zweigs (Time-Trial hat nur drei Zonenarten, s.
    // BAHN_ART["time-trial"].gelaende) bekommt WUCHT hier einen NEBENWEG im BESTEHENDEN
    // Steigungs-Kanal — dasselbe Primaer-/Nebenweg-Muster, das Chris am 21.09. fuer I-Spy
    // eingefuehrt und ausdruecklich verallgemeinert hat ("auf genau diese Art und Weise
    // kannst du auch Attribute in allen moeglichen Disziplinen nutzen"). ENDTEMPO bleibt der
    // Primaerweg (volles Gewicht); WUCHT zieht als Nebenweg mit, moderat gewichtet
    // (`bergNebenAnteil`, nur time-trial setzt sie) — wer den Huegel eher mit Kraft und
    // Robustheit als mit Renntempo nimmt, kommt trotzdem etwas voran. Ohne `bergNebenSkill`
    // (jede andere Bahn) bleibt die Zeile exakt die alte Formel, bit-identisch.
    if(z.art==="steigung"){
      const primaer=skillLesen(u,A.bergSkill||"ENDTEMPO");
      const nebenName=A.bergNebenSkill, nebenAnteil=nebenName?(A.bergNebenAnteil??0):0;
      const skill=nebenAnteil?primaer*(1-nebenAnteil)+skillLesen(u,nebenName)*nebenAnteil:primaer;
      return 1-Math.max(0,(A.bergKosten??0.16)*z.staerke*(1-skill/100));
    }
    // ABFAHRT: schenkt Tempo, mehr fuer wendige Laeufer — dieselbe Faehigkeit wie die
    // Kurve, weil eine Abfahrt technisch genau das ist: eine lange, offene Kurve.
    if(z.art==="abfahrt"){ const skill=skillLesen(u,A.abfahrtSkill||"WENDIGKEIT");
      return 1+(A.abfahrtBonus??0.08)*z.staerke*(skill/100); }
    // KURVE: technischer Streckenabschnitt, kostet Tempo, abgefedert durch WENDIGKEIT —
    // ersetzt die alte Sturz-Huerde, aber STETIG statt binaer.
    if(z.art==="kurve"){ const skill=skillLesen(u,A.kurveSkill||"WENDIGKEIT");
      return 1-Math.max(0,(A.kurveKosten??0.10)*z.staerke*(1-skill/100)); }
    return 1;
  }
  // Reserve-Mehrverbrauch am Anstieg, dieselbe Idee wie `steigung` beim Klettern, nur
  // ZONAL statt ueber die ganze Strecke — eine Wand ist durchgehend steil, ein Zeitfahren
  // nur an den Huegeln.
  function gelaendeZehrFaktor(pos){
    const f=gelaendeZehrFaktorZone(pos);
    return BA().belag?f*zfBelagZehr(pos):f;
  }
  function gelaendeZehrFaktorZone(pos){
    const z=gelaendeAn(pos); if(!z||z.art!=="steigung")return 1;
    return 1+((BA().bergZehr??1)-1)*z.staerke;
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus zeichneSpurt() gezogen, Aufruf dort an derselben Stelle als
  // `if(BA().startAbstand && bahnFokus!=null)zeitfahrenGeistZeichnen(zfSeiteAn,bahnLabelSchwebeBoxen);`. Reine Zeichnung.
  function zeitfahrenGeistZeichnen(zfSeiteAn,bahnLabelSchwebeBoxen){
    // TT-3: GEISTERFAHRER (Abschnitt 2.3, "die Schwimm-Weltrekordlinie aus Runde 2,
    // uebersetzt ins Zeitfahren"). Auf der Spur des FOKUSSIERTEN Fahrers erscheint eine
    // senkrechte, halbtransparente Goldlinie dort, wo der Hot-Seat-Halter nach derselben
    // GEFAHRENEN Zeit war (bahnGeistPosition(), rein lesend). "Ohne einen ersten Finisher
    // gibt es keinen Geist" (Abschnitt 2.3): bahnHotSeat() liefert erst nach dem ersten
    // Zieleinlauf ueberhaupt etwas. Der Fokussierte selbst braucht keinen Geist auf sich
    // selbst -- exklusiv Time-Trial (`istRoute()`/`istOval()` sind hier ohnehin nie wahr).
    const fok=LAEUFER.find(o=>o.id===bahnFokus);
    const hs=bahnHotSeat();
    if(fok && fok.fertig==null && hs && hs.u.id!==fok.id){
      const te=Math.max(0,rennT-(fok.startT||0));
      const frac=bahnGeistPosition(hs,te);
      // Seitenansicht (Task #155): der Geist steht auf der Strasse an dieser Stelle, nicht auf einer Spur.
      let gx=camX(frac), gy=zfSeiteAn?zfMitteY(frac)+5-16:bahnY(fok.bahnZ);
      if(zfSeiteAn&&zfIso()&&zfIsoGeistFigur())return;   // Zeitfahr-Anzeige Scheibe 2: im letzten Viertel, wenn es um etwas geht, laeuft der Bestzeit-Halter als durchscheinende Figur mit (61-09)
      if(zfSeiteAn&&zfIso()){ const q=zfIsoPunkt(frac), b=zfIsoBild(q.gx,q.gy,q.h); gx=b[0]; gy=b[1]-16; }
      if(gx>-20&&gx<W+20){
        ctx.save(); ctx.globalAlpha=0.75;
        ctx.strokeStyle="#f2d75a"; ctx.lineWidth=2; ctx.setLineDash([3,3]);
        ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx,gy+20); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx-4,gy-30); ctx.lineTo(gx+4,gy-30); ctx.closePath(); ctx.fill();
        if(zfSeiteAn&&zfIso()){ ctx.restore(); return; }   // Iso-Welt: nur die Marke, kein Text ueber den Figuren (Bibel: keine Zahlen ueber Koepfen)
        ctx.textAlign="center"; setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif");
        ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
        // Seitenansicht: das Etikett weicht Blase und Zielraum-Etiketten aus (zfEtikPlatz), Marke und Linie bleiben am Ort
        let gtx=gx, gty=gy-33;
        if(zfSeiteAn){
          const gw=ctx.measureText("GEIST · "+hs.u.n).width+6, q=zfEtikPlatz(gx,gw,gty-9,11); gtx=q.cx; gty=q.y0+9;
          // wer ausweichen musste, behaelt eine feine Leitlinie zur Marke (wie bei den Zielraum-Etiketten)
          if(Math.abs(gtx-gx)>10||Math.abs(gty-(gy-33))>8){
            ctx.save(); ctx.strokeStyle="rgba(240,235,220,.4)"; ctx.lineWidth=1; ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(gtx,gty+3); ctx.lineTo(gx,gy-30); ctx.stroke(); ctx.restore();
            ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
          }
        }
        ctx.strokeText("GEIST · "+hs.u.n,gtx,gty); ctx.fillText("GEIST · "+hs.u.n,gtx,gty);
        // In dieselbe Kollisionsvermeidung wie Name/Platz aufgenommen (s. Kommentar an
        // bahnLabelSchwebeBoxen oben): der GEIST-Marker liegt haeufig direkt neben dem
        // fokussierten Laeufer, genau die Ueberlagerung aus Audit Bild 13 ("GEIST" ueber
        // "eingebrochen"/"fängt sich"). Schwebetexte weichen ihm dadurch aus.
        bahnLabelSchwebeBoxen.push({x:gtx,y:gty,halbBreite:ctx.measureText("GEIST · "+hs.u.n).width/2+4});
        ctx.restore(); setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): die Atemwolken-Schleife aus zeichneSpurt() (nach den Etiketten), Aufruf dort als
  // `zeitfahrenSchnaufenZeichnen(zfSchnaufListe);` -- die Liste fuellt nur die Zeitfahren-Seitenansicht. Reine Zeichnung.
  function zeitfahrenSchnaufenZeichnen(zfSchnaufListe){
    // SCHNAUFEN (Seitenansicht, Task #155; Vorlage: das Durchschnaufen in public/szenen/time-trial/
    // standard.html). Echter Rennzustand statt Demo: ab `u.vizErschoepft`>0,3 (weich aus der Puste, s.
    // stepZeitfahren) steigen kleine Atemwolken vom Mund auf, bei `u.leer` (eingebrochen) dazu ein
    // Schweisstropfen. Eine echte STEHEN-BLEIBEN-Pause kennt die Mechanik nicht -- `u.leer` bremst nur
    // auf rund drei Viertel Tempo -- und wird hier deshalb nicht erfunden. Reine Zeichnung.
    for(const q of zfSchnaufListe){
      ctx.save();
      const ph=buehneT*1.5+q.u.id*0.37;
      for(let k=0;k<3;k++){
        const f=((ph+k/3)%1+1)%1;
        ctx.globalAlpha=Math.max(0,(1-f*0.9))*Math.min(1,q.zfErsch*1.5);
        ctx.fillStyle="#f4f7fa";ctx.strokeStyle="rgba(40,50,70,.55)";ctx.lineWidth=0.8;
        ctx.beginPath();ctx.arc(q.x+10+f*16,q.y-28-f*16,2.4+f*4,0,6.283);ctx.fill();ctx.stroke();
      }
      if(q.u.leer){
        const f=((ph*0.8)%1+1)%1;
        ctx.globalAlpha=Math.max(0,1-f);
        ctx.fillStyle="#9fd6ff";
        ctx.beginPath();ctx.ellipse(q.x-8-f*5,q.y-34+f*16,1.8,2.8,0,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (Etiketten vorgemerkt, ctx.fillText ist dort
  // bahnTextMerkF), Aufruf an derselben Stelle als `if(u.vizZzFlash && rennT<u.vizZzFlash.bis)zeitfahrenZzTafelZeichnen(u,x,y,bahnLabelDy);`.
  function zeitfahrenZzTafelZeichnen(u,x,y,bahnLabelDy){
    // TT-1: ZWISCHENZEIT-TAFEL (broadcast-optik-bahn-27-09.md Abschnitt 2.3). Reine
    // Anzeige: `u.vizZzFlash` wird ausschliesslich in updateHudBahn() gesetzt (s. dort),
    // niemals in stepSpurt/stepZeitfahren -- ohne jede Rueckwirkung auf tempoVon()/rr()/
    // wert(). Dieselbe Bildschirmraum-Ankerung (y-19) wie der "Start in"-Countdown und
    // die Burgpunkte-/"Raus"-Zeile, die an dieser Stelle nur fuer andere Bahnen zeichnen.
    const fz=u.vizZzFlash;
    const txt="ZZ"+(fz.ci+1)+" · "+(fz.neueBest?"BESTZEIT":(fz.rang+"."))+
      (fz.delta?(" · "+(fz.neueBest?"−":"+")+fmtDauer(Math.abs(fz.delta))):"");
    setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
    ctx.strokeText(txt,x,y-19-bahnLabelDy);
    ctx.fillStyle=fz.neueBest?"#f2d75a":"#c0504a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
    setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (Etiketten vorgemerkt), Aufruf an derselben Stelle als
  // `if(u.vizRampe>0&&!zfLabelAus&&!zfBlase)zeitfahrenRampeZeichnen(u,x,y,bahnLabelDy);`.
  function zeitfahrenRampeZeichnen(u,x,y,bahnLabelDy){
    // STARTRAMPE (Chris' Fund 13.09., Punkt 1: "zum start laufen nicht alle gleichzeitig
    // los"). Der Einzelstart ist richtig und gewollt — er war nur nicht angesagt. Wer
    // noch wartet, bekommt jetzt einen sichtbaren Countdown ueber dem Kopf, in
    // ZUSCHAUsekunden (s. bahnSpanneAnzeige). `u.vizRampe` schreibt ausschliesslich
    // stepZeitfahren; jede andere Bahn laesst es undefined und diese Zeile aus.
    setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
    const txt="Start in "+bahnZeitText(bahnSpanneAnzeige(u.vizRampe));
    ctx.strokeText(txt,x,y-19-bahnLabelDy); ctx.fillStyle="#e0c46a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
    setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (innerhalb des save/scale-Blocks der Figur),
  // Aufruf dort als `if(BA().zeitfahren&&u.fertig==null)zeitfahrenWesteZeichnen(u,x,y,parcSpriteArg,zfNeigung);`.
  function zeitfahrenWesteZeichnen(u,x,y,parcSpriteArg,zfNeigung){
    // STARTNUMMER-WESTE (DISZIPLIN_PROP["time-trial"], A3 55→80, Ziel 10, Opus-Plan
    // Top-Zehn-ueber-90 16.09. Abschnitt 5.1.a, NACHGEBESSERT nach Review an PR #952 --
    // s. Kommentar bei ZF_BRUST oben fuer den vollstaendigen Befund und die Begruendung
    // des Wechsels vom Kopf auf die Brust): sitzt wie das Startnummernband INNERHALB
    // desselben ctx.save/scale/restore-Blocks wie der Laeufer selbst -- erbt Position,
    // Kamera-Zoom und die M4-Duck-/Taumel-Ausschlaege automatisch mit, exakt wie beim
    // Startnummernband oben. `bahnRicht` (statt `parcRicht`, das nur fuer Takeshis
    // Routen-Tangente gilt) ist dieselbe blickAus()-Eingabe, die zeichneSprite() intern
    // fuer GENAU dieses parcSpriteArg berechnet -- Time-Trial kennt kein `route:true`
    // (anders als Takeshi), die Weste dreht sich also immer exakt mit dem Koerper, nie
    // eine zweite, potenziell abweichende Berechnung. `zfNeigung` ist dieselbe Zahl, die
    // zfTilt/zfHaltung zwei Zeilen oben fuer den Rumpf lesen -- die Weste zahlt auf GENAU
    // dasselbe Bild ein statt eine dritte, unabhaengige Neigungsquelle zu erfinden.
    const prop=DISZIPLIN_PROP["time-trial"];
    const bahnRicht=blickAus(parcSpriteArg);
    const bp=prop.brust[bahnRicht]||prop.brust[2];
    const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
      *bauSkala(BAU[u.n]||BAU_STD);
    const zfWestePhase=zfNeigung>0.05?"steigung":zfNeigung<-0.05?"abfahrt":"ebene";
    prop.zeichne(ctx,x-32*parcZ+bp.x*parcZ,y-46*parcZ+bp.y*parcZ,parcZ,bahnRicht,zfWestePhase);
  }


