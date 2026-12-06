  // ===================================================================================
  // HOCKEY-ROLLEN (28.11., Konzept docs/design/rollen-wirkung-hockey-28-11.md, Bau und Messung
  // docs/design/hockey-rollen-bau-28-11.md). Chris am 28.11.: „ab 3 spielern pro team soll es ja eh einen torwart geben ...
  // aber bei 2 spielern müsste es ja einen offensiven und einen defensiven geben und spieler sollen sich immer ihrer rollen
  // entsprechend verhalten wie beim basketball mit help defense etc ... wenn ich nen >80er spieler habe ob ich den als scorer
  // playmaker oder defensive menace einsetze muss sich ja auswirken“; danach: „bau das, alles mit deinen Empfehlungen“.
  //
  // EIN STEMPEL FUER DAS PAKET (seasonState.hockeyRollen, lib/resolve/hockey-rollen.ts), alles hinter `hkR` (gesetzt je Spiel
  // in bauFeldspiel; null = Regel vom 22.11. Zeichen fuer Zeichen, keine neuen rr()-Aufrufe, keine neuen Felder am Spieler):
  //   Stufe 1 WERTUNG   xGV -- verhinderte erwartete Tore: bei JEDEM Schuss bekommt der Verteidiger gutgeschrieben, um wie
  //                     viel er die Torchance gesenkt hat (Stoerung am Mann, Doppeln, Schusslinie, Block-Chance), egal ob der
  //                     Schuss faellt (Gegenstueck zum xStop im Basketball, dieselbe leise Bauform wie K3). Vorlagen halb als
  //                     ERWARTETE Vorlage (xG des Folgeschusses), Steals und Blocks halb als Erwartung, Check mit Puckgewinn.
  //   Stufe 2 VERHALTEN Rollen ueber FELDSPIEL_ROLLEN.hockey: Defensive bleibt zwischen Puck und eigenem Tor (torseitig am
  //                     Mann, in der Schusslinie), hilft am Puckfuehrer vor dem eigenen Tor (Help Defense), geht mit eigener
  //                     Scheibe nur bis an die blaue Linie (2 gegen 2: haelt die eigene Haelfte), schiesst nur frei; Scorer
  //                     steht vorn und schiesst frueh; Playmaker sucht den Pass, Anspiele gehen eher zum Scorer.
  //   Stufe 3 FELDGROESSEN Torwart ab 3 je Seite (bestimmeTorwaerter, unveraendert); 2 gegen 2 genau ein Offensiver und ein
  //                     Defensiver (gesetzter Slot, sonst die hoehere Abwehr-Guete).
  // Primaer-/Nebenweg (CLAUDE.md „mehrere Wege zum Erfolg“): die Defensive liest KOERPER (Health/Power/Torment -- die zwei
  // schwersten Matrix-Attribute) als Primaerweg fuer Block, Schusslinie und Check, ABWEHR (Speed/Health/Will) als Nebenweg.
  // Kein neues Matrixgewicht: KOERPER ist ein zweites Rezept auf denselben Attributen (wie die Antizipation im Basketball).
  // Rueckweg: OLY_HOCKEY_ROLLEN=alt (neue Saisons), Notbremse alt-sofort; der Motor liest das Format aus dem Kader-Umschlag
  // (`formatByDisciplineId.hockey`: "alt" = alte Torwart-Regel, "neu" = Torwart-Regel ohne Rollen, "rollen" oder fehlend =
  // diese Regel). Messhebel `hockeyRollen()`.
  // ===================================================================================
  const HK_ROLLEN_KONSTANTE={an:true,
    // Stufe 1 -- Wertung (gemessen, docs/design/hockey-rollen-bau-28-11.md Abschnitt 2). `xgv`: Gewicht eines verhinderten
    // erwarteten Tors im Spielerwert. Erwartungs-Buchung GANZ (Anteil 1): Vorlagen als erwartete Vorlage, Steals und Blocks als
    // Chance je Versuch; Check (mit Puckgewinn) als Chance je Zweikampf, Gewicht `checkWert`. Jeder dieser Schritte senkt das
    // Muenzwurf-Rauschen eines Spiels (dieselbe Bauform wie K3 bei den Toren) und hob die Rangtreue je Spiel messbar.
    xgv:8, xgvLeer:2.5, xaAnteil:1, xStealAnteil:1, blockXAnteil:1, checkWert:1.0,
    koerper:{health:50,power:35,torment:15}, koerperMix:0.5, koerperVersatz:0,
    // Schusslinie: ein Verteidiger nahe der Linie Schuetze-Tor (und davor) senkt die Torchance und wird Block-Kandidat.
    linieBreite:20, linieMalus:0.12, linieBlockMul:0.8, linieAbwehrK:0.01,
    // Stufe 2 -- Verhalten (rollen:false = nur Stufe 1, dBewegung/slotRolle einzeln abschaltbar -- fuer die Messung).
    rollen:true, dBewegung:true, slotRolle:true,
    // Defensive: Point (mit Torwart) bzw. hoher Slot 130 px vor dem gegnerischen Tor (2 gegen 2, sie ist auch zweiter Angreifer),
    // nie vor der Scheibe (mindestens `dNachlauf` dahinter), torseitig am Mann (30 % des Wegs zum eigenen Tor), Help Defense im
    // Radius 200 px vor dem eigenen Tor; schiesst nur frei (Abstand zum Decker ueber `dOffenPx`), sonst Schwelle +`dSchwelle` und
    // Pass-Neigung +`dPass`. 2 gegen 2 (`...2`): ohne Torwart-Rueckhalt ist sie zugleich zweiter Angreifer und schiesst eher.
    // `xgvLeer`: ohne Torwart zaehlen verhinderte Tore 2,5-fach (letzter Mann vor dem leeren Tor) -- damit haelt die Defensive
    // im 2 gegen 2 die Rollen-Paritaet (gemessen, Abschnitt 3 der Bau-Doku).
    dPointRadius:300, dHalteTiefe:0.40, dSlotTiefe:70, dZone:0.45, dSeitZumPuck:0.35, dTempo:1.15,
    dSagAnteil:0.30, dHilfeRadius:200, dPoint2:130, dNachlauf:30, dSchwelle:0.12, dPass:0.25, dSchwelle2:-0.08, dPass2:0, dOffenPx:60,
    // Scorer schiesst frueher, Playmaker passt oefter. Anspiel-Gewicht je Rolle (passRolle) neutral: eine Bevorzugung des Scorers
    // kostete Rangtreue (gemessen) -- die Rolle wirkt ueber das eigene Verhalten, nicht ueber das der Mitspieler.
    sSchwelle:0.06, pPass:0.12, passRolle:{abschluss:1,aufbau:1,abwehr:1},
    // Torwart: Basis je Feldspielerzahl (der Feldspieler-Wert waechst mit weniger Koepfen; s. HK_TW_REF-Kommentar), aus der
    // Regression Feldspieler-Wert gegen Eignung an der mittleren Torwart-Eignung gemessen. Gegentore ganz als Erwartung.
    // 3 je Seite (zwei Feldspieler) 21 -> 30 in der Pp-Runde 29.11.: die flachere Defensive hebt dort den Feldspieler-Mittelwert
    // (20 -> 23); neu regressiert, rho 3 je Seite 0,702 (21) / 0,778 (27) / 0,804 (30), n=96.
    twBasis:9.23, twBasisJe:{2:30,3:17.5,4:12.5,5:10}, twXgAnteil:1,
    // Pp-Runde 29.11. (Bau-Doku Abschnitt 4): die Defensive je Feldspielerzahl (nur mit Torwart). Mit zwei oder drei
    // Feldspielern (3 bzw. 4 gegen 4) steht sie flacher (Point 125 bzw. 150 px statt 300) und schiesst eher -- sie fehlte dort
    // vorn (Rollen-Paritaet 3 je Seite -25,9 %, 4 je Seite -12,7 %); mit vier 200, mit fuenf (6 gegen 6) 240 px. Gemessen n=96:
    // 3 je Seite rho 0,742 -> 0,767 (Paritaet -8,3 %; 100 px: -5,4 % aber rho 0,724), 4 je Seite 0,72 -> 0,81, 6 je Seite 0,77.
    dJe:{2:{dSchwelle:-0.05,dPass:0,dPointRadius:125},3:{dSchwelle:-0.05,dPass:0,dPointRadius:150},4:{dPointRadius:200},5:{dPointRadius:240}},
    // REZEPT DER REGEL (Pp-Runde 29.11.): vier Teilwerte anders gemischt als unter der Regel vom 22.11. (battle-mode.rezepte.js
    // bleibt fuer "alt"/"neu" bit-gleich). Die Rollen-Regel bucht Abwehr (xGV, Check, Steal), Vorlagen und Torwart-Gegentore
    // als Erwartung und verschob damit das Gewicht zu awareness/dexterity/will (ABWEHR will 24, TECHNIK awareness 39/dexterity
    // 25, PARADE awareness 30) und weg von stamina/speed/power: Pp gepoolt 34,2/44,9. Gemischt wird nur innerhalb der Hockey-
    // Matrix (kein neues Attribut, Matrix unangetastet): weniger will/awareness/dexterity, mehr stamina/speed; power aus
    // TECHNIK/AUFBAU heraus (ein erster Kandidat mit mehr power schoss power auf +7). Sondiert mit
    // scripts/sondiere-hockey-subskill-einfluss.mjs (Teilwert-Einfluss) und je zwei Stroemen n=24, abgenommen gepoolt n=3x48.
    // Stufen (Bau-Doku Abschnitt 4): C2 (awareness/dexterity/determination ganz heraus) traf Pool 1 mit 15,9, ueberkorrigierte aber
    // Pool 2 (26,5: health +5,6, awareness -4,6); C5 (halb zurueck) schoss ueber (health +13, awareness +7) -- die Messung reagiert
    // rund dreimal so stark wie das lineare Teilwert-Modell. Dies ist C6, ein Drittel des Wegs von C2 zu C5.
    rezept:{
      TECHNIK:{awareness:33,determination:28,dexterity:17,speed:11,stamina:11},
      PARADE:{health:45,awareness:28,dexterity:8,will:5,speed:5,stamina:9},
      ABWEHR:{speed:28,health:20,will:10,determination:8,power:10,torment:10,stamina:14},
      AUFBAU:{spirit:30,stamina:28,speed:24,health:12,awareness:6}
    }
  };
  const hkRollenKopie=(r)=>({...r,koerper:{...r.koerper},passRolle:{...r.passRolle},twBasisJe:{...r.twBasisJe},rezept:JSON.parse(JSON.stringify(r.rezept||{})),dJe:JSON.parse(JSON.stringify(r.dJe||{}))});
  let HK_ROLLEN=hkRollenKopie(HK_ROLLEN_KONSTANTE);
  // HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): das Paket der Spielzeit-Regel "kurz" fuer das Hockey-Feldspiel
  // (`SPIELZEIT_KONSTANTE.kurz.hk`), je Spiel in bauFeldspiel gesetzt; null = alte Spielzeit, Rollen-alt, Torwart-alt, Shootout.
  let hkK=null;
  // Eignung je Spieler fuer die stetige Torwart-Basis (`hkK.twEig`), je Spiel neu (hkNeuesSpiel).
  let HK_TW_EIG=new WeakMap();
  // ZWEIKAMPF-SCHAERFE: die Teilwerte des Spiels um `mitte` gespreizt (Faktor `schaerfe`, weich begrenzt ueber `knie`), ausser `ohne`.
  function hkSchaerfen(R2){
    const f=hkK.schaerfe, m=hkK.mitte, kn=hkK.knie||0, ohne=hkK.ohne||[], nur=hkK.nur||null;
    for(const k in R2){
      if(ohne.indexOf(k)>=0||(nur&&nur.indexOf(k)<0)||typeof R2[k]!=="number")continue;
      const d=R2[k]-m;
      const v=kn>0?m+kn*Math.tanh(f*d/kn):m+f*d;
      R2[k]=Math.max(hkK.unten!=null?hkK.unten:1,Math.min(hkK.oben!=null?hkK.oben:99,Math.round(v)));
    }
  }
  let HK_ROLLEN_EXPLIZIT=false;
  // Die Regel DIESES Spiels (null = Regel vom 22.11.). Gesetzt in bauFeldspiel, bevor die Spieler gebaut werden.
  let hkR=null;
  function hkRollenAn(){
    if(!hkTwAn())return false;  // ohne Torwart-Regel (Rueckweg "alt") gibt es auch keine Rollen-Regel
    if(HK_ROLLEN_EXPLIZIT)return HK_ROLLEN.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.hockey;
    return (f==="alt"||f==="neu")?false:HK_ROLLEN.an;
  }
  // ZAEHLER OHNE SPIELERFELD (Fingerabdruck): Abwehr-/Aufbau-Summen je Spieler, Rolle je Spieler.
  let HK_DEF=new WeakMap(), HK_ROLLE=new WeakMap();
  const hkDef=(u)=>{ let d=HK_DEF.get(u); if(!d){ d={xgv:0,xa1:0,xa2:0,xsteal:0,xblock:0,xcheck:0,koerper:0,gest:0,linie:0}; HK_DEF.set(u,d); } return d; };
  // Die ROLLE eines Spielers (Eintrag aus FELDSPIEL_ROLLEN.hockey) -- auch fuer die Anzeige; das Verhalten liest hkRolle().
  const hkRolleRoh=(u)=>(hkR&&u&&!u.torwart&&HK_ROLLE.get(u))||null;
  const hkRolle=(u)=>(hkR&&hkR.rollen!==false&&hkRolleRoh(u))||null;
  const hkIstD=(u)=>{ const r=hkRolle(u); return !!(r&&r.fokus==="abwehr"); };
  // Abwehr-Guete: ABWEHR (Nebenweg) und KOERPER (Primaerweg) gemischt -- entscheidet im 2 gegen 2, wer defensiv spielt, und
  // ist die Abwehr-Staerke der Defensive bei Block, Schusslinie und Check.
  const hkAbwehrGuete=(u)=>{ const k=(HK_DEF.get(u)||{}).koerper; if(!hkR||!k)return u.ABWEHR;
    return (1-hkR.koerperMix)*u.ABWEHR+hkR.koerperMix*(k-hkR.koerperVersatz); };
  const hkAbwehrWert=(v)=>hkIstD(v)?hkAbwehrGuete(v):v.ABWEHR;
  // Eine Verhaltens-Konstante der Defensive je Feldspielerzahl (`dJe`, nur mit Torwart; ohne Eintrag die allgemeine).
  const hkDJeWert=(u,name)=>{ const o=hkR.dJe&&torwartVon(u.side)?hkR.dJe[FSTEAM[u.side].filter(v=>!v.torwart).length]:null;
    return o&&o[name]!=null?o[name]:hkR[name]; };
  // Basis des Torwarts je Feldgroesse: der Feldspieler-Mittelwert waechst mit weniger Feldspielern (mehr Scheibenkontakte je
  // Kopf), die Basis muss mitwachsen -- sonst steht der Torwart bei 3 oder 4 je Seite strukturell hinten.
  const hkTwBasis=(tw)=>{ const f=(FSTEAM[tw.side]||[]).length-1;
    // HOCKEY KUERZER (01.12.): eigene Basis je Feldgroesse unter der Spielzeit-Regel "kurz" (`hkK.twBasisJe`), sonst die der Rollen-Regel.
    // HOCKEY KUERZER (05.12.): STETIGE TORWART-BASIS. Die Basis ist der Feldspieler-Wert, den er bei seiner Eignung erwarten liesse (Gerade
    // B + s x (Eignung - ref) je Feldgroesse, `hkK.twEig`), statt einer Konstanten: wer ins Tor rueckt, springt nicht mehr auf einen festen Wert.
    const te=hkK&&hkK.twEig, ge=te&&te.je?te.je[f]:null;
    if(ge){ const e=HK_TW_EIG.get(tw); if(e!=null)return ge[0]+ge[1]*(e-te.ref); }
    const bk=hkK&&hkK.twBasisJe?hkK.twBasisJe[f]:null; if(bk!=null)return bk;
    const b=hkR.twBasisJe[f]; return b!=null?b:hkR.twBasis; };
  // Der Stoer-Kontext des naechsten Schusses (entscheideBallaktion -> wirf -> hockeySchussAusgang). Einmal gelesen, dann geleert.
  let hkWurfKtx=null;
  // Farben der Rollen-Marke (Anzeige): Scorer rot, Playmaker gold, Defensive blau, Torwart hellgrau.
  const HK_ROLLEN_FARBE={abschluss:"#f08a5d",aufbau:"#f2c94c",abwehr:"#6fb8f0",tor:"#d5dbe4"};
  let HK_DIAG_POS_Z=new WeakMap();
  const HK_DIAG_POS={get:(u)=>{ const z=HK_DIAG_POS_Z.get(u); return z&&z.n>0?z.d/z.n:0; }};
  function hkNeuesSpiel(){
    hkR=(feldspielDisc==="hockey"&&hkRollenAn())?HK_ROLLEN:null;
    HK_DEF=new WeakMap(); HK_ROLLE=new WeakMap(); hkWurfKtx=null; HK_DIAG_POS_Z=new WeakMap(); HK_TW_EIG=new WeakMap();
  }
  // ROLLEN VERGEBEN (nach bestimmeTorwaerter): je Feldspieler die Rolle seines Slots. Ein Feldspieler auf dem Torwart-Slot
  // (Rundlauf ohne Aufstellung: der Torwart ist dann der beste PARADE-Wert, nicht der Slot) bekommt die Rolle, deren Slot der
  // tatsaechliche Torwart traegt, sonst die des Scorers. 2 gegen 2 (kein Torwart): genau ein Offensiver und ein Defensiver --
  // haben beide denselben Fokus, spielt der mit der hoeheren Abwehr-Guete defensiv (bei Gleichstand der erste der Aufstellung).
  function hkRollenVergeben(){
    const R=FELDSPIEL_ROLLEN.hockey;
    for(const team of FSTEAM){
      const tw=team.find(u=>u.torwart)||null;
      const feld=team.filter(u=>!u.torwart);
      for(const u of feld){
        let slot=u.slotId;
        if(slot&&TORWART_SLOTS.has(slot))slot=(tw&&tw.slotId&&!TORWART_SLOTS.has(tw.slotId))?tw.slotId:null;
        let r=slot&&R[slot];
        if(!r||r.fokus==="tor")r=R.slotfinisher;
        HK_ROLLE.set(u,r);
      }
      if(!tw&&feld.length===2){
        const [a,b]=feld, dA=HK_ROLLE.get(a).fokus==="abwehr", dB=HK_ROLLE.get(b).fokus==="abwehr";
        if(dA===dB){
          const d=hkAbwehrGuete(b)>hkAbwehrGuete(a)?b:a, o=d===a?b:a;
          HK_ROLLE.set(d,R.defensivewall);
          if(HK_ROLLE.get(o).fokus==="abwehr")HK_ROLLE.set(o,R.powerforward);
        }
      }
    }
  }
  // SCHUSSLINIE: der Verteidiger, der der Linie Schuetze-Tor am naechsten steht (innerhalb `linieBreite`, vor dem Tor und
  // nicht hinter dem Schuetzen), ausser dem Decker selbst. Liefert {v, malus} oder null. Rein rechnerisch, kein rr().
  function hkSchusslinie(u,decker){
    const tor={x:korbXVon(u.side),y:H/2}, dU=dist(u,tor);
    let best=null, bestD=Infinity;
    for(const v of FSTEAM[1-u.side]){
      if(v===decker||stehtImTor(v)||!aufDemEis(v)||v.down)continue;
      if(dist(v,tor)>=dU-8)continue;
      const d=distZuLinie(v,u,tor);
      if(d<hkR.linieBreite&&d<bestD){ best=v; bestD=d; }
    }
    if(!best)return null;
    const malus=hkR.linieMalus*(1-0.5*bestD/hkR.linieBreite)
      *Math.max(0.6,Math.min(1.4,1+(hkAbwehrWert(best)-ABWEHR_MITTEL)*hkR.linieAbwehrK));
    return {v:best,malus};
  }
  // Der Helfer beim Doppeln (zweiter Verteidiger im BEDRAENGT_RADIUS): der mit der hoechsten Abwehr.
  function hkHelfer(naheVerteidiger,decker){
    let h=null; for(const v of naheVerteidiger)if(v!==decker&&(!h||hkAbwehrWert(v)>hkAbwehrWert(h)))h=v; return h;
  }
  // DIE xGV-GUTSCHRIFT eines Schusses (in hockeySchussAusgang, wenn die Lage des Tors feststeht): Chance-Abzug in Torchance
  // umgerechnet (dieselbe Skala wie pTor, mit der Guete des Torwarts), nach Stoeranteil verteilt.
  function hkXgvBuchen(ktx,schuetze){
    if(!ktx||!(ktx.abzug>0)||!(ktx.make>0))return;
    const tw=torwartVon(1-schuetze.side);
    // Ohne Torwart (2 gegen 2) ist der Verteidiger der letzte Mann vor dem leeren Tor: seine verhinderten Tore zaehlen
    // `xgvLeer`-fach (Konzept Abschnitt 3.1: „seine verhinderten Tore sind hier besonders viel wert“).
    const skala=(tw?HK_TOR_SKALA*torSkalaMul()*torwartFaktor(tw):HK_TOR_SKALA_LEER*hkR.xgvLeer)*(1-HK_VORBEI);
    for(const [wer,teil] of [[ktx.decker,ktx.teilDecker],[ktx.helfer,ktx.teilHelfer],[ktx.linie,ktx.teilLinie]]){
      if(!wer||!(teil>0))continue;
      const w=ktx.abzug*skala*teil/ktx.make;
      hkDef(wer).xgv+=w;
      if(wer===ktx.linie)hkDef(wer).linie++; else hkDef(wer).gest++;
    }
  }
  // DIE DEFENSIVE: wohin sie laeuft (null = der gewoehnliche Weg). Ersetzt den Prototyp hkWallZiel (28.11.) mit Torwart-
  // Unterscheidung und Help Defense.
  //   eigene Scheibe   mit Torwart an der gegnerischen blauen Linie (Point), ohne Torwart (2 gegen 2) in der eigenen Haelfte;
  //   gegnerische      torseitig an ihrem Mann (zwischen Mann und eigenem Tor, `dSagAnteil` des Wegs) -- damit steht sie in
  //   Scheibe          der Schusslinie; kommt der Puckfuehrer naeher als `dHilfeRadius` ans eigene Tor und ist sein Decker
  //                    geschlagen (weiter weg als BEDRAENGT_RADIUS*1,5 oder nicht torseitig), geht sie auf ihn (Help Defense);
  //   freie Scheibe    jagt sie nur in der eigenen Zone (und nur als eine der zwei Naechsten), sonst haelt sie ihren Platz;
  //   Konter           wie jeder Verteidiger zurueck (null).
  function hkDZiel(u,ballSeite,eigenerKorbX,konter){
    const R=hkR, k=RINK(), laenge=k.r-k.l, rein=eigenerKorbX>MID?-1:1;
    const tor={x:eigenerKorbX,y:H/2};
    const tiefe=(p)=>(p.x-eigenerKorbX)*rein;
    const frei=fsLive.ball.frei, traeger=fsLive.ball.traeger;
    const puck=traeger||frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||{x:MID,y:H/2};
    if(frei&&tiefe(frei)<laenge*R.dZone&&naechsteZumFreienPuck(u.side,HK_AUF_PUCK).includes(u))return null;
    if(!frei&&konter)return null;
    if(ballSeite===u.side&&(!traeger||traeger.side===u.side)){
      let radius=torwartVon(u.side)?hkDJeWert(u,"dPointRadius"):R.dPoint2;
      if(!(radius>0))return null;  // dPoint2 0: im 2 gegen 2 greift die Defensive mit eigener Scheibe wie jeder Feldspieler an
      const gTorX=korbXVon(u.side), rG=gTorX>MID?-1:1;
      // NIE VOR DER SCHEIBE (2 gegen 2): die Defensive folgt dem Angriff mit `dNachlauf` Abstand hinter dem Puck (Sichtpruefung 28.11.: im 2
      // gegen 2 stand sie sonst schon im hohen Slot, waehrend der Offensive die Scheibe noch durch die neutrale Zone trug).
      // Nur ohne Torwart (2 gegen 2): mit Torwart steht der Point ohnehin hinter dem Angriff, und der Nachlauf kostete dort
      // gemessen Rangtreue (6 je Seite 0,776 -> 0,746, n=96).
      if(R.dNachlauf>0&&!torwartVon(u.side))radius=Math.max(radius,(puck.x-gTorX)*rG+R.dNachlauf);
      return {x:gTorX+rG*radius,y:H/2+(puck.y-H/2)*R.dSeitZumPuck};
    }
    if(traeger&&traeger.side!==u.side){
      const nah=dist(traeger,tor)<R.dHilfeRadius;
      if(nah&&u.deckt===traeger)return {x:traeger.x,y:traeger.y,tempo:R.dTempo};
      if(nah){
        const pd=FSTEAM[u.side].find(v=>v!==u&&v.deckt===traeger);
        const geschlagen=!pd||dist(pd,traeger)>BEDRAENGT_RADIUS*1.5||dist(pd,tor)>dist(traeger,tor);
        if(geschlagen)return {x:traeger.x,y:traeger.y,tempo:R.dTempo};
      }
      const mann=u.deckt||traeger;
      return {x:mann.x+(tor.x-mann.x)*R.dSagAnteil,y:mann.y+(tor.y-mann.y)*R.dSagAnteil};
    }
    return {x:eigenerKorbX+rein*R.dSlotTiefe,y:H/2+(puck.y-H/2)*R.dSeitZumPuck};
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): die Rollen-Marke aus der Spielerschleife von zeichneFeldspiel() (35-05), Aufruf dort als
  // `if(hkR&&istHockey())hockeyRollenMarkeZeichnen(u,x,y,c);`. Reine Zeichnung.
  function hockeyRollenMarkeZeichnen(u,x,y,c){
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
