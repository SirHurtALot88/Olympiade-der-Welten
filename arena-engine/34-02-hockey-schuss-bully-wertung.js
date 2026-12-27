  // VIER AUSGAENGE STATT ZWEI. Basketball kennt nur Treffer oder Fehlwurf; im Eishockey
  // sind das vier voellig verschiedene Spielsituationen, und genau daran haengt, wie das
  // Spiel aussieht:
  //   tor         das Tor faellt, Anspiel am Mittelpunkt
  //   abpraller   der Torwart wehrt ab, der Puck liegt frei VOR dem Tor — Nachschuss
  //   fest        der Torwart haelt fest, Anspiel im Bullykreis der Zone
  //   vorbei      der Puck verfehlt das Tor und laeuft an der Bande weiter
  // Der Torwart ist damit keine zweite Trefferquote, sondern der Grund, warum sich das
  // Spiel vor dem Tor staut.
  // DREI HUERDEN NACHEINANDER, nicht eine gemischte Wahrscheinlichkeit: erst der
  // Verteidiger in der Schussbahn, dann das Tor selbst, dann der Torwart. Jede Stufe ist
  // eine eigene Spielsituation mit eigenem Ausgang — genau daran haengt, dass sich das
  // Spiel vor dem Tor staut, statt dass Schuesse durchlaufen.
  function hockeySchussAusgang(schuetze,technik,blockKandidat){
    // `pTor` faehrt seit K3 (Fable-Recherche 3.3) auf JEDEM Rueckgabewert mit — 0 fuer
    // "geblockt"/den fruehen "vorbei"-Wurf (der Schuss kam nie aufs Tor, hat also keine
    // TORWAHRSCHEINLICHKEIT im Sinne dieser Formel), sonst die unten berechnete Zahl.
    // KEIN neuer rr()-Aufruf und KEINE Verschiebung der bestehenden — die drei Wuerfe
    // (Block, Vorbei, Tor/Abpraller-vs-Fest) stehen exakt an derselben Stelle wie vorher.
    // HOCKEY-ROLLEN (28.11.): der Stoer-Kontext dieses Schusses (gesetzt in entscheideBallaktion), einmal gelesen.
    const hkK=(hkR&&hkWurfKtx)?hkWurfKtx:null; hkWurfKtx=null;
    if(hkK)hkXgvBuchen(hkK,schuetze);
    if(blockKandidat){
      const pBlock=hkK
        ?Math.max(0.05,Math.min(0.35,HK_BLOCK_BASIS+(hkAbwehrWert(blockKandidat)-50)*HK_BLOCK_K))*(hkK.linieBlock?hkR.linieBlockMul:1)
        :Math.max(0.05,Math.min(0.35,HK_BLOCK_BASIS+(blockKandidat.ABWEHR-50)*HK_BLOCK_K));
      if(hkK){
        // Erwartungs-Buchung des Blocks (kein rr()): Block-Chance und die Torchance, die er dabei verhindert.
        const twB=torwartVon(1-schuetze.side);
        const pTorB=Math.max(0.01,Math.min(0.60,technik*(twB?HK_TOR_SKALA*torSkalaMul()*torwartFaktor(twB):HK_TOR_SKALA_LEER)));
        const d=hkDef(blockKandidat); d.xblock+=pBlock; d.xgv+=pBlock*(1-HK_VORBEI)*pTorB*(twB?1:hkR.xgvLeer);
      }
      if(rr()<pBlock)return {ausgang:"geblockt",blocker:blockKandidat,torwart:null,pTor:0};
    }
    if(rr()<HK_VORBEI)return {ausgang:"vorbei",torwart:null,pTor:0};
    const tw=torwartVon(1-schuetze.side);
    // PARADE 20 -> Faktor 1,00 (kein Halt), PARADE 95 -> 0,55. Bewusst gemaessigt: der
    // Torwart soll ein spuerbarer Unterschied sein, aber nicht die einzige Zahl, die
    // ueber ein Spiel entscheidet.
    const paradeFaktor=tw?torwartFaktor(tw):1;
    if(tw)torwartSchussBelastung(tw);
    const pTor=Math.max(0.01,Math.min(0.60,
      technik*(tw?HK_TOR_SKALA*torSkalaMul():HK_TOR_SKALA_LEER)*paradeFaktor));
    // H2 (Hockey-Opus-Review Abschnitt 2.3/6, 02.10.): GSAx statt GSAA fuer die
    // Torwart-Wertung (feldspielWert, s. dort). GSAx braucht erwartete Gegentore OHNE
    // die Guete DIESES Torwarts — nimmt man `pTor` wie es ist, steckt `paradeFaktor`
    // schon im Erwartungswert und GSAx hebt sich selbst auf (die exakt gleiche Falle,
    // die MoneyPuck/Evolving-Hockey mit ihrer torwartfreien xG-Modellierung vermeiden,
    // s. Abschnitt 3.1). Deshalb hier dieselbe Formel OHNE `paradeFaktor`, akkumuliert
    // direkt auf dem Torwart — kein neuer `rr()`-Aufruf, keine Verschiebung der
    // bestehenden Wuerfe, nur ein zusaetzlicher Zaehler fuer jeden Schuss, der ihn
    // ueberhaupt erreicht (also nicht geblockt und nicht "vorbei" davor, s. Kommentar
    // oben zu `schuesse=saves+gegentore` an HK_TW_REF) — exakt derselbe Nenner wie GSAA.
    if(tw){
      const pTorNeutral=Math.max(0.01,Math.min(0.60,technik*HK_TOR_SKALA*torSkalaMul()));
      tw.xgGegen=(tw.xgGegen||0)+pTorNeutral;
      // Torwart-Regel (22.11.): die TATSAECHLICHE Torwahrscheinlichkeit (mit der Guete DIESES Torwarts) summiert --
      // das Pendant zum xg der Feldspieler (K3). Kein neuer rr()-Aufruf. Gelesen nur von feldspielWert (xgAnteil).
      HK_XG_AKT.set(tw,(HK_XG_AKT.get(tw)||0)+pTor);
    }
    if(rr()<pTor)return {ausgang:"tor",torwart:tw,pTor};
    if(!tw)return {ausgang:"vorbei",torwart:null,pTor};
    return {ausgang:(rr()<HK_ABPRALLER)?"abpraller":"fest",torwart:tw,pTor};
  }
  // ================== HOCKEY: GEZEIGT = GEBUCHT AM TOR (Auftrag x, 28.11.) ==================
  // Chris (27.11.): "im 2v2 ist der puck gerade 2x quasi ins tor geflogen optisch aber es hat nicht gezaehlt und er ist
  // daneben teleportiert". Ursache: jeder Schuss, der nicht an einem Feldspieler haengen bleibt, flog in der Anzeige
  // GERADEWEGS auf die Tormitte auf der Torlinie (`flug.nach` = {korbXVon(), H/2}) -- egal ob der Motor "tor",
  // "fest"/"abpraller" (Parade) oder "vorbei" entschieden hatte. Erst beim Aufloesen sprang der Puck dann an seinen
  // Ruheort (hinter das Tor, an die Bande, vor den Torraum). Im 2 gegen 2 gibt es keinen Torwart (bestimmeTorwaerter():
  // erst ab drei Spielern), jeder nicht verwandelte Schuss ist dort "vorbei" -- also flog JEDER Fehlschuss sichtbar ins
  // leere Tor und erschien danach daneben.
  //
  // Jetzt zielt die ANZEIGE je Ausgang: "tor" ueber die Linie zwischen den Pfosten ins Netz, "fest"/"abpraller" in den
  // Torwart (vor der Linie), "vorbei" an den Pfosten vorbei (der Weg kreuzt die Torlinie nie zwischen den Pfosten),
  // "geblockt" wie bisher zum Blocker. Danach gleitet ein neu freier Puck an seinen Ruheort statt zu springen.
  // REINE ANZEIGE: `flug.nach`, `flug.dauer`, Ruheort und rr()-Folge bleiben unveraendert; der Ziel-Ort steht in einer
  // WeakMap am Flug-Objekt (keine neuen Felder an Spieler-/Flugobjekten), der Gleitweg in Modulzustand.
  const HK_SCHUSS_BILD=new WeakMap();
  let hkPuckGleit=null;
  // Messhebel window.__arena.hockeyPuckBild("alt"|"neu"): "alt" zeigt den Schuss wie bisher (immer Tormitte, Sprung an
  // den Ruheort) -- nur fuer den Vorher-Nachweis in tests/hockey-puck-gezeigt-gebucht.test.ts.
  let hkSchussBildAn=true;
  const HK_PFOSTEN_ABSTAND=12; // so weit neben dem Pfosten kreuzt ein Fehlschuss die Torlinie (px)
  function hockeySchussAnzeigeZiel(flug){
    const hk=flug.hockey;
    const torX=korbXVon(flug.schuetze.side), rein=torX>MID?-1:1;
    let fest=HK_SCHUSS_BILD.get(flug);
    if(!fest){
      const sy=flug.von.y;
      if(hk.ausgang==="tor"){
        // Ueber die Linie, sicher zwischen den Pfosten, ein Stueck ins Netz.
        const yOff=Math.max(-(TOR_HALBHOEHE-8),Math.min(TOR_HALBHOEHE-8,(sy-H/2)*0.12));
        fest={x:torX-rein*TOR_TIEFE*0.6,y:H/2+yOff};
      } else if(hk.ausgang==="vorbei"){
        // Neben den Pfosten auf die Torlinie (Seite des Schuetzen), nie zwischen die Pfosten.
        const sSeite=Math.sign(sy-H/2)||1;
        fest={x:torX+rein*2,y:H/2+sSeite*(TOR_HALBHOEHE+HK_PFOSTEN_ABSTAND)};
      } else if(hk.ausgang==="geblockt"){
        fest={x:flug.nach.x,y:flug.nach.y};
      } else fest={dyn:true};
      HK_SCHUSS_BILD.set(flug,fest);
    }
    if(!fest.dyn)return fest;
    // Parade ("fest"/"abpraller"): in den Torwart, aber nie hinter die Torlinie.
    const tw=hk.torwart;
    const vorLinie=(x)=>rein>0?Math.max(torX+4,x):Math.min(torX-4,x);
    if(tw)return {x:vorLinie(tw.x),y:Math.max(H/2-TOR_HALBHOEHE-HK_TW_SPANNE,Math.min(H/2+TOR_HALBHOEHE+HK_TW_SPANNE,tw.y))};
    return {x:torX+rein*8,y:H/2};
  }
  // Ein Puck, der in der Anzeige IM Netz stuende (zwischen den Pfosten, hinter der Torlinie, vor der Netzrueckwand),
  // ohne dass ein Tor faellt, waere wieder "gezeigt != gebucht" -- Feldspieler koennen im Motor bis an und ueber die
  // Torlinie laufen (im 2 gegen 2 ohne Torwart bis in den Torraum). Die Anzeige schiebt ihn an den naechsten Rand des
  // Netzes: vor die Linie oder hinter die Rueckwand. Gibt eine neue Position zurueck, `pos` bleibt unberuehrt.
  function hkAusDemNetz(pos){
    for(const seite of [0,1]){
      const torX=korbXVon(seite), rein=torX>MID?-1:1;
      if(Math.abs(pos.y-H/2)>TOR_HALBHOEHE+1)continue;
      const tiefe=(torX-pos.x)*rein; // >0: hinter der Torlinie
      if(tiefe>-2&&tiefe<=TOR_TIEFE+3){
        return {x:tiefe<(TOR_TIEFE+3)/2?torX+rein*2:torX-rein*(TOR_TIEFE+4),y:pos.y};
      }
    }
    return {x:pos.x,y:pos.y};
  }
  // Gleitweg eines neu freien Pucks vom zuletzt gezeigten Ort (`vorher`) zu seinem Ruheort `f`. Dauer nach Strecke,
  // 0,12-0,35 s Spielzeit. Gibt das fsBall-Objekt zurueck.
  function hockeyPuckGleiten(f,vorher){
    if(!hkPuckGleit||hkPuckGleit.frei!==f){
      const d=vorher?Math.hypot(f.x-vorher.x,f.y-vorher.y):0;
      hkPuckGleit=(vorher&&d>3)?{frei:f,von:vorher,t0:fsT,dauer:Math.max(0.12,Math.min(0.35,d/500))}:{frei:f,von:null};
    }
    const g=hkPuckGleit;
    if(!g.von)return {sichtbar:true,x:f.x,y:f.y};
    const p=Math.max(0,Math.min(1,(fsT-g.t0)/g.dauer));
    if(p>=1){ g.von=null; return {sichtbar:true,x:f.x,y:f.y}; }
    const e=1-(1-p)*(1-p);
    return {sichtbar:true,x:g.von.x+(f.x-g.von.x)*e,y:g.von.y+(f.y-g.von.y)*e};
  }
  function loeseHockeySchuss(flug,art){
    const schuetze=flug.schuetze, hk=flug.hockey, tw=hk.torwart;
    // K3 (Fable-Recherche 3.3): jeder Schuss bucht seine Torwahrscheinlichkeit auf xg,
    // egal ob er am Ende reingeht — 0 bei "geblockt"/"vorbei" (s. hockeySchussAusgang).
    // feldspielWert liest u.xg nur im Hockey-Zweig, ausserhalb von Hockey bleibt es 0.
    schuetze.xg=(schuetze.xg||0)+(hk.pTor||0);
    // HOCKEY-ROLLEN (28.11.): ERWARTETE VORLAGE -- A1/A2 aus derselben Beruehrungskette wie beim Tor bekommen die
    // Torwahrscheinlichkeit dieses Schusses gutgeschrieben, auch wenn er nicht reingeht (feldspielWert bucht Vorlagen halb so).
    if(hkR&&hk.pTor>0){
      const kette=fsLive.beruehrungKette, i=kette.lastIndexOf(schuetze);
      if(i>0)hkDef(kette[i-1]).xa1+=hk.pTor;
      if(i>1)hkDef(kette[i-2]).xa2+=hk.pTor;
    }
    // DIE ABNAHME MUSS DIESE SCHUESSE SEHEN. Ein gehaltener, abgeprallter oder geblockter
    // Schuss war GENOMMEN und ist NICHT reingegangen — fuer jede Trefferquoten-Statistik
    // also ein Fehlwurf. Er wird aber als "block" protokolliert, und die Zaehlung in der
    // Sonde liest nur "treffer" und "fehlwurf". Der Overseer hat nachgemessen, was das
    // anrichtet: von 51 Schuessen je Spiel sah die Sonde 12,4 — alle Tore plus nur die
    // am Tor vorbei — und meldete daraufhin eine Trefferquote von 55 % je Distanzstufe.
    // Die Stufen- und Bandtabellen waren fuer Hockey damit unbrauchbar.
    //
    // `wurf:true` markiert diese Ereignisse als genommenen Wurf; die Zaehlung nimmt sie
    // dann mit auf. Basketballs Block-Ereignisse tragen die Marke nicht und bleiben
    // aussen vor, dort ist ein Block auch wirklich kein genommener Wurf desselben Typs.
    const wurfDaten={wurf:true, tier:flug.tier, zumKorbBeiWurf:flug.zumKorbBeiWurf,
      deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,
      deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
      imFastbreakBeiWurf:flug.imFastbreakBeiWurf, gedoppeltBeiWurf:flug.gedoppeltBeiWurf};
    const torX=flug.nach.x, torY=flug.nach.y;
    // Richtung "zurueck ins Feld" vom angegriffenen Tor aus gesehen.
    const rein=torX>MID?-1:1;
    if(hk.ausgang==="tor"){
      // H1 -- (PP)/(SH)-KENNUNG IM TICKER (Bauplan Abschnitt 5, Klasse A, Prio 1): VOR jeder
      // Aenderung gelesen (die Strafzustaende, aus denen sie sich ergibt, aendern sich durch
      // ein Tor selbst nicht) -- reine Lesung von hockeyPPInfo(), kein rr()-Aufruf, keine
      // zweite Bedeutung fuer irgendeinen Zweig unten.
      const ppVorTreffer=hockeyPPInfo();
      const torKennung=ppVorTreffer&&ppVorTreffer.seite===schuetze.side?" (PP)"
        :ppVorTreffer&&ppVorTreffer.seite===1-schuetze.side?" (SH)":"";
      schuetze.punkte+=1; fsPunkte[schuetze.side]+=1; schuetze.feldwuerfeTreffer++;
      // TON (Assets 80->100, TON_KATALOG.hockey.tor): dieselbe Stelle wie das "TOR!"-
      // Schwebetext/Feed weiter unten. Reine Praesentation, kein rr()-Aufruf.
      sfx("hockey","tor");
      // VORLAGEN AUS DER BERUEHRUNGSKETTE (Impact-Verteilung-Recherche 5.4, statt des
      // reinen ASSIST_FENSTER-Zeitfensters): A1 ist der Ballbesitzer unmittelbar vor dem
      // Schuetzen in derselben ununterbrochenen Kette (s. merkeBeruehrung), A2 der davor —
      // beide nur, wenn sie nicht der Schuetze selbst sind (Dribbeln zaehlt nicht als
      // eigene Beruehrung, s. dort). `assists` bleibt die Summe fuer Boxscore/Anzeige,
      // assists1/assists2 tragen die A1/A2-Gewichtung in feldspielWert (NHL Game Score:
      // 0,7 gegen 0,55 — bei uns vorher 17 % der Tore mit ueberhaupt einer Vorlage gegen
      // real 77,8 % mit ZWEI).
      const kette=fsLive.beruehrungKette;
      const idx=kette.lastIndexOf(schuetze);
      const a1=idx>0?kette[idx-1]:null;
      const a2=idx>1?kette[idx-2]:null;
      if(a1){a1.assists++; a1.assists1++;}
      if(a2){a2.assists++; a2.assists2++;}
      if(tw)tw.gegentore++;
      feed(schuetze.side,schuetze.n+" trifft"+(a1?" nach Vorlage von "+a1.n:"")+" — TOR!"+torKennung,true,
        waehleCaption(CAPTION_TOR,schuetze.n,a1?a1.n:null),"tor");
      logZug(schuetze.side,"treffer",{spieler:schuetze,passgeber:a1,zweitpassgeber:a2,punkte:1,
        tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
        deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
        imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf});
      schwebe({x:0,y:0,txt:"TOR!",life:1.7,crit:true,_spieler:schuetze.id,_gross:true});
      fsAktuell={spieler:schuetze,verteidiger:null,passgeber:a1,rebounder:null};
      // Anspiel am Mittelpunkt. naechsterAngriff() zuerst, weil NUR dort die
      // Drittelgrenze geprueft wird; faellt das Tor genau auf die Grenze, uebernimmt die
      // Drittelpause, und dann darf hier kein Bully mehr dazwischenfunken.
      naechsterAngriff(1-schuetze.side);
      if(!fsLive.viertelpause)bully(MID,H/2,schuetze.side);
      return;
    }
    if(hk.ausgang==="geblockt"){
      const b=hk.blocker;
      b.bloecke++; b.lunge=0.5;
      feed(b.side,b.n+" wirft sich in den Schuss — geblockt.");
      schwebe({x:0,y:0,txt:"BLOCK!",life:1.1,crit:true,_def:true,_spieler:b.id});
      logZug(b.side,"block",{verteidiger:b,spieler:schuetze,...wurfDaten});
      fsAktuell={spieler:null,verteidiger:b,passgeber:flug.passgeber,rebounder:null};
      // Der geblockte Puck springt dort weg, wo der Flug geendet hat — also am Blocker
      // (s. wirf: flugNach zeigt bei einem Block auf ihn), nicht an seiner inzwischen
      // veraenderten Position.
      const winkel=rr()*Math.PI*2, streu=20+rr()*40;
      fsLive.ball.frei=haltePuckImFeld({x:flug.nach.x+Math.cos(winkel)*streu,
        y:flug.nach.y+Math.sin(winkel)*streu, vonSeite:schuetze.side});
      return;
    }
    if(hk.ausgang==="abpraller"){
      tw.saves++;
      feed(tw.side,tw.n+" pariert — "+art.wortRebound+" vor dem Tor!");
      schwebe({x:0,y:0,txt:art.wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:tw.id});
      logZug(tw.side,"block",{verteidiger:tw,spieler:schuetze,...wurfDaten});
      tw.lunge=0.5;
      fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
      // Der Puck liegt frei vor dem Tor ODER in der Ecke — daraus wird ueber die
      // bestehende Zweikampf-Mechanik ein echter Nachschuss-Kampf, kein Ballbesitzwechsel
      // per Dekret. Nur der SLOT-Zweig ist der bisherige, frontale Abpraller; die Mehrheit
      // geht jetzt seitlich Richtung Bande/hinter das Tor (s. HK_ABPRALLER_SLOT_*).
      const slotChance=Math.max(HK_ABPRALLER_SLOT_MIN,
        HK_ABPRALLER_SLOT_BASIS-(torwartGuete(tw)-50)*HK_ABPRALLER_SLOT_K);
      if(rr()<slotChance){
        const streu=18+rr()*34, winkel=(rr()-0.5)*2.0;
        fsLive.ball.frei=haltePuckImFeld({x:torX+rein*Math.cos(winkel)*streu,
          y:torY+Math.sin(winkel)*streu, vonSeite:schuetze.side});
      } else {
        const k=RINK(), seiteY=rr()<0.5?-1:1;
        const streuX=30+rr()*40, streuY=(k.u-k.o)*0.28+rr()*(k.u-k.o)*0.14;
        fsLive.ball.frei=haltePuckImFeld({x:torX+rein*streuX,
          y:H/2+seiteY*streuY, vonSeite:schuetze.side});
      }
      return;
    }
    if(hk.ausgang==="fest"){
      tw.saves++;
      feed(tw.side,tw.n+" pariert und hält fest — Bully.");
      schwebe({x:0,y:0,txt:art.wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:tw.id});
      logZug(tw.side,"block",{verteidiger:tw,spieler:schuetze,...wurfDaten});
      tw.lunge=0.5;
      fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
      // Bully im Zonenkreis: dieselbe Hoehe wie der Schuetze stand, damit das Anspiel dort
      // stattfindet, wo gerade gespielt wurde, und nicht immer am selben Fleck.
      const k=RINK();
      naechsterAngriff(tw.side);
      if(!fsLive.viertelpause)
        bully(torX+rein*(k.r-k.l)*0.105, schuetze.y<H/2?H/2-(k.u-k.o)*0.28:H/2+(k.u-k.o)*0.28, schuetze.side);
      return;
    }
    // vorbei: kein Save fuer den Torwart (der Puck war nie auf dem Tor), der Puck laeuft
    // hinter dem Tor an der Bande weiter — die klassische Eishockey-Situation, aus der
    // heraus wieder aufgebaut wird. Ein Schuss neben das Tor ist KEINE Parade und wird
    // dem Torwart deshalb auch nicht gutgeschrieben — sonst laege seine Fangquote ueber
    // dem, was er wirklich gehalten hat.
    feed(schuetze.side,schuetze.n+" verfehlt das Tor — der Puck läuft an die Bande.");
    logZug(schuetze.side,"fehlwurf",{spieler:schuetze,tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
      deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
      imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf});
    fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
    const hinterTor=torX-rein*26;
    fsLive.ball.frei=haltePuckImFeld({x:hinterTor,
      y:schuetze.y<H/2?torY-46:torY+46, vonSeite:schuetze.side});
  }

  // BULLY ALS FAEHIGKEITSDUELL (Impact-Verteilung-Recherche 5.5): frueher legte bully() nur
  // einen freien Puck auf den Punkt, den danach dieselbe ZWEITCHANCE-Wettlaufmechanik wie
  // jeder andere lose Puck entschied (reboundKampf) — rund 30 Bullys je Spiel liefen damit
  // in dieselbe Masse wie Abpraller. Real ist ein Faceoff-Gewinn im NHL Game Score mit 0,01
  // bewusst FAST wertlos (kein eigener Wertformel-Posten hier, s. feldspielWert), aber er
  // ist ein echtes Fähigkeitsduell zwischen den beiden Centern — nicht ein Wettlauf, den
  // LAUFTEMPO/ZWEITCHANCE entscheiden. TECHNIK steht stellvertretend fuer Stockarbeit im
  // Kreis (dieselbe Sub-Skill-Wahl wie beim Schuss-Gate, s. entscheideBallaktion).
  function bully(x,y,vonSeite){
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.reboundKampf=null;
    for(const team of FSTEAM)for(const u of team)u.hatBall=false;
    if(istHockey()){
      const naechster=(seite)=>FSTEAM[seite]
        .filter(u=>!stehtImTor(u)&&aufDemEis(u)&&!u.down)
        .sort((a,b)=>dist(a,{x,y})-dist(b,{x,y}))[0]||null;
      const c0=naechster(0), c1=naechster(1);
      if(c0&&c1){
        const chance=1/(1+Math.exp(-(c0.TECHNIK-c1.TECHNIK)*HK_BULLY_K));
        const gewinner=rr()<chance?c0:c1;
        gewinner.x=x; gewinner.y=y;
        feedRoutine(gewinner.side,gewinner.n+" gewinnt den Bully.");
        logZug(gewinner.side,"bully",{spieler:gewinner});
        fsLive.angriffSeit=0;
        ballUebernehmen(gewinner);
        return;
      }
    }
    fsLive.ball.frei=haltePuckImFeld({x,y,vonSeite});
    fsLive.angriffSeit=0;
  }

  // WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5, PM-Briefing
  // 06.09. Abschnitt 2a): Hockey unter Basketball-Woertern war Chris' konkreter Fund —
  // Reb=Abpraller, Blk=Blocks UND Torwart-Paraden GLEICHZEITIG (beide fsZuege-Ereignis
  // "block", s. loeseHockeySchuss/fsBisher), Strafminuten/Checks nirgends sichtbar, kein
  // eigenes Torwart-Feld. Liest NICHT mehr ueber fsBisher()/das Ereignisprotokoll (das
  // kennt weder "check" noch "strafe" noch Torwart-Felder, s. dortiger Kommentar), sondern
  // DIREKT an der Einheit — spoilerfrei, weil Hockey seit der Live-Migration ohnehin den
  // Live-Motor faehrt (Plan Abschnitt 1.4: "die Einheitenfelder sind kein Spoiler mehr").
  // Skater- und Torwart-Spalten stehen NEBENEINANDER in derselben Tabelle (eine Zeile pro
  // Spieler, ein fester Spaltensatz je Tabelle — anders kann der generische Renderer keine
  // Spalten je Zeile umschalten): ein Skater zeigt bei Par/GT/Fg% "—", der Torwart bei
  // Sch/Sch%/Puck/Blk/Chk/Abpr/Str "—" (die Felder bleiben bei ihm ohnehin auf 0, s.
  // Einheiten-Grundfelder Z. ~5416/5429).
  // HOCKEY-SHOOTOUT (29.11.): Live-Tabelle und Endstand. Jede Zahl aus HS.zahl (dieselben Zaehler wie der Spielerwert, gezeigt =
  // gebucht); „Imp“ ist feldspielWert (hsWert).
  function WERTUNG_HOCKEY_SHOOTOUT(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:!!u.torwart,
      z:HS.zahl.get(u)||{},imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"rol", kopf:"Rolle", titel:"S = Schütze, T = Torwart (schießt nicht)", wert:z=>z.torwart?"T":(z.z.twSchuesse?"S/T":"S")},
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.torwart?null:(z.z.tore||0)},
        {id:"sch", kopf:"Sch", titel:"Schüsse (jeder Puck ein Schuss)", wert:z=>z.torwart?null:(z.z.schuesse||null)},
        {id:"xg", kopf:"xG", top:true, titel:"Schussqualität: Summe der Torchancen gegen einen mittleren Torwart", wert:z=>z.torwart?null:(z.z.xg||null), fmt:v=>v.toFixed(1)},
        {id:"dir", kopf:"Dir", titel:"Direktschüsse (Schlagschuss vom Puck weg, Nebenweg)", wert:z=>z.torwart?null:(z.z.direkt||null)},
        {id:"par", kopf:"Par", titel:"Paraden", wert:z=>z.z.twSchuesse?(z.z.saves||0):null},
        {id:"gt", kopf:"GT", titel:"Gegentore", wert:z=>z.z.twSchuesse?(z.z.gegentore||0):null},
        {id:"fgp", kopf:"Fg%", titel:"Fangquote: Paraden / Schüsse aufs Tor", wert:z=>{ const a=(z.z.saves||0)+(z.z.gegentore||0); return a?Math.round((z.z.saves||0)/a*100):null; }, fmt:v=>v+"%"},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: Schütze ¼ Tore + ¾ xG; Torwart Basis + verhinderte Tore", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Shootout: jeder Schütze hat 20 s, jeder Puck ist ein Schuss und ein Tor zählt 1 (keine Distanzpunkte). „Imp“ = ¼ Tore + ¾ Schussqualität (xG); beim Torwart Basis + verhinderte Tore (¼ tatsächlich, ¾ Erwartung aus seiner Güte)."};
  }

  function WERTUNG_HOCKEY(art){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,
      u,torwart:!!u.torwart,imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.u.punkte||null},
        {id:"ass",  kopf:"Ass",  titel:"Vorlagen (erste und zweite zusammen)", wert:z=>z.u.assists||null},
        {id:"sch",  kopf:"Sch",  titel:"Schüsse aufs Tor", wert:z=>z.u.feldwuerfe||null},
        {id:"schp", kopf:"Sch%", titel:"Anteil der Schüsse, die reingingen",
          wert:z=>z.u.feldwuerfe?Math.round(z.u.feldwuerfeTreffer/z.u.feldwuerfe*100):null, fmt:v=>v+"%"},
        {id:"puck", kopf:"Puck", titel:"eroberte lose Pucks (Steals)", wert:z=>z.u.steals||null},
        {id:"blk",  kopf:"Blk",  titel:"geblockte gegnerische Schüsse (nicht die Torwart-Paraden — die stehen unter Par)",
          wert:z=>z.torwart?null:z.u.bloecke||null},
        {id:"chk",  kopf:"Chk",  titel:"Bodychecks", wert:z=>z.torwart?null:z.u.checks||null},
        // HOCKEY-ROLLEN (28.11.): die Rolle und der Spielerwert getrennt nach Offensive und Abwehr (hkWertTeile -- dieselbe
        // Rechnung, die feldspielWert bucht: O + D - Abzuege = Imp). Nur mit der Regel "rollen".
        ...(hkR?[
          {id:"rol", kopf:"Rolle", titel:"Rolle: O = Scorer, P = Playmaker, D = Defensive, T = Torwart",
            wert:z=>z.torwart?"T":((hkRolleRoh(z.u)||{}).marke||null)},
          {id:"xgv", kopf:"xGV", top:true, titel:"verhinderte erwartete Tore: um wie viel er die Torchance gegnerischer Schüsse gesenkt hat (Störung, Schusslinie, Block), auch wenn der Schuss fiel",
            wert:z=>{ const t=hkWertTeile(z.u); return t&&t.xgv>0.005?t.xgv:null; }, fmt:v=>v.toFixed(2)},
          {id:"off", kopf:"O", titel:"Offensiv-Anteil am Imp (Tore, erwartete Tore, erwartete Vorlagen, Schüsse, Abpraller)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.off:null; }, fmt:v=>v.toFixed(1)},
          {id:"def", kopf:"D", top:true, titel:"Abwehr-Anteil am Imp (xGV, Blocks, eroberte Pucks, Checks)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.def:null; }, fmt:v=>v.toFixed(1)}]:[]),
        // PUSTE. Zwei Spalten, weil eine nicht reicht: ohne den TIEFSTEN Stand sieht ein
        // Spieler, der einmal leer war und sich in der Drittelpause wieder gefangen hat,
        // am Ende aus wie einer, der nie an seine Grenze kam — und genau dieser Unterschied
        // ist das, was Chris sehen will („manche laufen aus und muessen kurz regenerieren,
        // manche schaffen den kompletten Spieltag").
        {id:"pus",  kopf:"Pus",  titel:"Puste am Spielende — ein disziplineigener Kraftvorrat aus AUSDAUER, NICHT die Saison-Fatigue",
          wert:z=>z.u.pusteMax?Math.round(z.u.puste/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"tief", kopf:"Tief", titel:"tiefster Puste-Stand des Spiels — wer hier bei 0 steht, war einmal vollständig leer",
          wert:z=>z.u.pusteMax?Math.round(z.u.pusteMin/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"abpr", kopf:"Abpr", titel:"gewonnene lose Pucks nach einem Abpraller", wert:z=>z.u.rebounds||null},
        {id:"str",  kopf:"Str",  titel:"Strafminuten", wert:z=>z.torwart?null:z.u.strafminuten||null},
        {id:"par",  kopf:"Par",  titel:"Paraden (nur Torwart)", wert:z=>z.torwart?(z.u.saves||null):null},
        {id:"gt",   kopf:"GT",   titel:"Gegentore (nur Torwart)", wert:z=>z.torwart?(z.u.gegentore||null):null},
        {id:"fgp",  kopf:"Fg%",  titel:"Fangquote — Paraden / (Paraden + Gegentore), nur Torwart",
          wert:z=>z.torwart&&(z.u.saves+z.u.gegentore)?Math.round(z.u.saves/(z.u.saves+z.u.gegentore)*100):null, fmt:v=>v+"%"},
        {id:"imp",  kopf:"Imp",  titel:"Kompositwert — exakt der Wert aus MOTOREN.hockey.wert() (feldspielWert), beim Torwart über GSAA",
          wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„Blk\" zählt nur echte Schussblocks von Feldspielern, nicht die Torwart-Paraden — die stehen unter „Par\". „Abpr\" ist ein gewonnener loser Puck nach einem Abpraller, „Puck\" ein direkt erobert. Der Torwart zeigt statt der Feldspieler-Spalten „Par\"/„GT\"/„Fg%\" — seine Fangquote gegen die eigene Liga. „Imp\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt."
        +(hkR?" „Rolle\": O Scorer, P Playmaker, D Defensive, T Torwart. „O\" und „D\" teilen den Imp in Offensive und Abwehr (Strafen und Puckverluste gehen ab); „xGV\" sind die verhinderten erwarteten Tore — jede Störung, jede Schusslinie und jede Block-Chance zählt leise mit, auch wenn der Schuss fällt.":"")};
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Hockey-Zweig aus feldspielWert() (33-01), Aufruf dort als
  // `if((dId||feldspielDisc)==="hockey")return feldspielWertHockey(u);`. Rumpf unveraendert (jeder Pfad endet mit return), kein rr().
  function feldspielWertHockey(u){ return feldspielWertHockeyOhneStreit(u)+hkDsBonus(u); } // hkDsBonus: Verhindertes durch Stoeren und Beschuetzen (34-04), ohne Umschlag 0
  function feldspielWertHockeyOhneStreit(u){
    // HOCKEY-SHOOTOUT (29.11.): eigener Spielerwert (¼ Tore + ¾ xG, Torwart Basis + c x verhinderte Tore), s. hsWertTeile.
    if(HS&&HS.zahl.has(u))return hsWert(u);
    // DER TORWART WIRD WIE IM ECHTEN EISHOCKEY BEWERTET: ueber GSAA (goals saved above
    // average), also erwartete Gegentore bei Liga-Fangquote minus tatsaechliche
    // Gegentore. Genau das ist die Groesse, mit der die NHL Torwaerter vergleicht, und
    // sie loest das Problem, das die erste Fassung hatte.
    //
    // WARUM DIE ERSTE FASSUNG FALSCH WAR — nachgemessen, nicht vermutet. Sie las
    // `saves*0,35 - gegentore*1,5`. Bei 18 Paraden und 3,4 Gegentoren macht das 0,4,
    // waehrend ein Feldspieler im Mittel bei 3,8 liegt. Die beiden Torwaerter standen
    // dadurch auf Rang 2 und 3 der Eignung und auf den LETZTEN Raengen des Impacts, und
    // das allein druckte die Rangtreue der ganzen Disziplin von 0,830 (ohne Torwaerter
    // gerechnet) auf 0,587. Ein Torwart kann nicht strukturell der schlechteste Spieler
    // auf dem Eis sein.
    //
    // ZWEI TEILE, und die Trennung ist der Punkt:
    //   HK_TW_BASIS  was eine gespielte Schicht im Tor ueberhaupt wert ist — auf den
    //                gemessenen Mittelwert der Feldspieler gelegt, damit ein
    //                DURCHSCHNITTLICHER Torwart einen durchschnittlichen Beitrag hat.
    //   GSAA         was er BESSER oder SCHLECHTER war als der Durchschnitt. Positiv,
    //                wenn er mehr gehalten hat, als die Referenzquote erwarten laesst.
    // Ohne den Basisteil bekaeme ein tadelloser Durchschnittstorwart eine Null, und die
    // Rangtreue waere genauso kaputt wie vorher, nur andersherum.
    //
    // HK_TW_REF ist die Referenz-Fangquote und ein PLATZHALTER: gemessen liegt unsere
    // Liga bei 84,4 % (32 Spiele), real bei .902. Genommen wird der GEMESSENE Wert, nicht
    // der reale — GSAA vergleicht einen Torwart mit seiner eigenen Liga, nicht mit der
    // NHL. Nach jeder Kalibrierung der Torzahl gehoert er nachgezogen; laeuft er weg,
    // verschiebt sich nur der Nullpunkt, nicht die Reihenfolge.
    if(u.torwart){
      // H2 — GSAx statt GSAA (s. Konstanten-Kommentar oben): `u.xgGegen` ist die Summe
      // der torwartUNABHAENGIGEN Torwahrscheinlichkeit jedes Schusses, der ihn erreicht
      // hat (hockeySchussAusgang, ohne paradeFaktor) — exakt der Nenner, den die echte
      // Analytik fuer GSAx nimmt. Faellt auf GSAA zurueck, solange HK_TORWART_FORMEL
      // (Messhebel, Spielkonstante "gsaa") nicht auf "gsax" steht.
      // TORWART-REGEL (22.11.): Gegentore halb als erwartete Gegentore gebucht (`xgAnteil`) -- dasselbe Prinzip wie K3 bei den
      // Feldspielern: im Erwartungswert gleich, aber ohne den Muenzwurf, den ein einzelnes Tor bei rund 5 Gegentoren je Spiel
      // darstellt. Ein Gegentor bleibt der teuerste Posten; nur sein Zufallsanteil wird gedaempft.
      const gsaa=()=>{ const schuesse=u.saves+u.gegentore;
        // HOCKEY-ROLLEN (28.11.): eigener Erwartungs-Anteil der Gegentore (`twXgAnteil`), sonst der der Torwart-Regel.
        const xgA=hkR&&hkR.twXgAnteil!=null?hkR.twXgAnteil:HK_TW_REGEL.xgAnteil;
        const gegen=hkTwAn()&&xgA>0
          ?(1-xgA)*u.gegentore+xgA*(HK_XG_AKT.get(u)||0):u.gegentore;
        return schuesse*(1-(hkTwAn()?HK_TW_REGEL.ref:HK_TW_REF))-gegen; };
      const impact=HK_TORWART_FORMEL==="gsax"
        ?((u.xgGegen||0)-u.gegentore)*HK_TW_GSAX_K
        :gsaa()*HK_TW_GSAA_K;
      // A1/A2 getrennt gewichtet wie beim Feldspieler unten (s. dort) — ein Torwart
      // bekommt in der Praxis fast nie eine Vorlage, die Formel bleibt trotzdem konsistent.
      return (hkR?hkTwBasis(u):hkTwAn()?HK_TW_REGEL.basis:HK_TW_BASIS)+impact+u.punkte*3+u.assists1*2+u.assists2*1.5;
    }
    // DIE WERTFORMEL, NACHGEZOGEN — drei Befunde des Overseers, alle gemessen:
    //
    // (1) STEALS FEHLTEN GANZ. Ein Feldspieler erobert 2,5 Pucks je Spiel, und diese
    //     Groesse korreliert mit der Eignung (0,67 ueber die Saison) — sie stand
    //     trotzdem in keiner Zeile. Puck erobern ist im Eishockey eine Hauptaufgabe.
    //
    // (2) DER VERLUST-ABZUG BESTRAFTE DEN STAR. Bei 0,6 radierte er 46 % der
    //     Bruttomasse eines Feldspielers wieder weg, und Verluste korrelieren POSITIV
    //     mit der Eignung (+0,38): wer den Puck fuehrt, wird gecheckt. Der beste
    //     Spieler wurde also dafuer bestraft, dass er ueberhaupt am Puck war. Auf 0,2
    //     gesenkt — ein Verlust bleibt teuer, aber er kippt die Rangfolge nicht mehr.
    //
    // (3) SCHUSSVOLUMEN ZAEHLT. Corsi ist im Eishockey die gaengigste Einzelgroesse
    //     ueberhaupt: wer schiesst, erzeugt Druck, auch wenn der Puck nicht reingeht.
    //     Klein gewichtet, damit sie die Tore nicht ueberstimmt.
    // A1/A2 GETRENNT GEWICHTET (Impact-Verteilung-Recherche 5.4, wie NHL Game Score
    // 0,7/0,55): eine erste Vorlage zaehlt mehr als eine zweite. `assists` (Summe) bleibt
    // fuer Boxscore/Anzeige unveraendert, hier zaehlen assists1/assists2 getrennt.
    //
    // TORE HALB ALS xG GEBUCHT (K3, hockey-naechster-hebel-recherche-fable.md 3.3,
    // gemessen und uebernommen): vorher `u.punkte*3`. Ein Tor ist bei ~9% Torquote
    // Poisson-Rauschen (1,04 +/- 1,67 je Spieler und Spiel) — ein Spieler mit vielen
    // guten Chancen, aber einmal Schusspech, sah in EINEM Spiel wie ein schwacher
    // Spieler aus. `u.xg` (Summe der pTor jedes Schusses, der aufs Tor kam, s.
    // hockeySchussAusgang/loeseHockeySchuss) ist die kalibrierte TORWAHRSCHEINLICHKEIT
    // desselben Schusses — im Erwartungswert identisch zu einem Tor, aber ohne den
    // Muenzwurf. `punkte*1.5+xg*1.5` haelt den Erwartungswert einer Torchance gleich
    // (ein Schuss mit pTor 0,5, der reingeht, zaehlt 1,5+0,75=2,25 statt vorher 3 — der
    // Unterschied ist die tatsaechlich gesenkte Streuung, nicht eine Restwertung nach
    // unten) und senkt gemessen die Spiel-zu-Spiel-Verlaesslichkeit der Feldspieler von
    // 0,661 auf 0,710 (miss-alle-disziplinen.mjs, kaderfest, n=24, Kader-Familie).
    // `HK_TOR_GEWICHT` statt der frueheren Literale 1.5/1.5 (H5, s. Konstante oben) —
    // im Spielbetrieb bit-identisch, weil die Konstante mit denselben Werten startet.
    // HOCKEY-ROLLEN (28.11.): Offensiv- und Abwehrteil getrennt (hkWertTeile, dieselbe Rechnung wie der Boxscore O/D):
    // Vorlagen, Steals und Blocks halb als Erwartung, dazu xGV und Checks. Ohne die Regel (hkR null) die alte Formel.
    if(hkR){ const t=hkWertTeile(u); return t.off+t.def-t.minus; }
    return u.punkte*HK_TOR_GEWICHT.punkte+u.xg*HK_TOR_GEWICHT.xg+u.assists1*2+u.assists2*1.5+u.steals*0.5+u.feldwuerfe*0.3
          // GEWICHT DER GEWONNENEN PUCKS: 0,5 -> 0,2, und zwar an der realen Formel
    // ausgerichtet statt geschaetzt. Der NHL Game Score (Luszczyszyn 2016) kennt einen
    // Posten "loser Puck gewonnen" UEBERHAUPT NICHT — er zaehlt Tore (0,75), Vorlagen
    // (0,7 und 0,55), Schuesse aufs Tor (0,075), Bloecke (0,05) und Strafen. Unsere 0,5
    // je Puck waren eine Erfindung, und eine grosse: nachgemessen trugen die Pucks
    // damit 35,8 % der gesamten Impact-Masse, mehr als Tore (17,9 %) und Schuesse
    // (22,9 %) zusammen genommen fast erreichen.
    //
    // Das ist die Ursache hinter dem Sondierungsbefund. Zwei Sondierungslaeufe mit
    // verschiedener Attributzuordnung (24 Spiele je Lauf) lasen fuer ZWEITCHANCE 42,9 %
    // und 48,6 % mechanisches Gewicht — der mit Abstand groesste Posten, und der
    // einzige, in dem sich beide Laeufe einig waren. Ein einzelner Sub-Skill, der die
    // halbe Wertung traegt, kann mit einer Eignung, die ihn mit einem Elftel gewichtet,
    // nicht zusammenpassen.
    //
    // Einen Puck zu erobern IST wertvoll, deshalb bleibt der Posten stehen. Aber mit
    // 0,2 wiegt er jetzt ungefaehr wie ein Block und nicht mehr wie zwei Drittel eines
    // Tores.
    //
    // CHECKS GESTRICHEN (Impact-Verteilung-Recherche 5.5/5.6, mit realer Deckung): der
    // NHL Game Score kennt keinen Posten fuer Hits, und Hit-Differenzen korrelieren mit
    // Tordifferenzen NEGATIV (Hockey Graphs 2015) — wer viel checkt, hat meist selten den
    // Puck. `checks*0,4` war eine Erfindung ohne reale Entsprechung, die nur deshalb mit
    // der Eignung korrelierte (0,855), weil `wucht` (s. versucheSteal) ABWEHR gegen
    // AUSDAUER liest, also dieselbe Matrix wie ABWEHR selbst. Ein Check wirkt jetzt nur
    // noch als Taumeln des Getroffenen (taumeltBis), nicht mehr als Punkt fuer den Checker.
    +u.bloecke*0.5+u.rebounds*0.2-u.verluste*0.2
    // Genommene Strafen zaehlen negativ, wie im NHL Game Score (Luszczyszyn): wer sein
    // Team in Unterzahl bringt, hat dem Team geschadet, auch wenn der Check sass. Klein
    // gehalten (0,2 je Strafminute, also 0,4 je kleiner Strafe) — die eigentliche Strafe
    // ist die Unterzahl auf dem Eis, nicht der Abzug im Boxscore.
    -u.strafminuten*0.2;
  }

