  // TAKESHI-MECHANIK (Iso-Bau Scheibe 3a, 18.12.): die Rechnung des Hindernis-Pools. Seit Scheibe 6 (22.12., 63-12) entscheidet sie das Rennen und zaehlt darum zum Motor-Hash.
  // ==================== TAKESHI: DER RECHEN-KERN DES HINDERNIS-POOLS (O01 bis O04) ====================
  // Quelle: docs/design/takeshi-hindernis-pool-15-12.md Abschnitte 0, 2 bis 6, Plan docs/design/takeshi-iso-bau-18-12.md ("Scheibe 3a Mechanik").
  // Aus Laeufer-Werten (die zehn Matrix-Werte), Persoenlichkeit (Neigungen) und Saat werden je Laeufer und Station berechnet: Zeit,
  // Fehlversuche, Nerven, Wartezeit, Hilfe, Weg-Wahl, Zielzeit, Platz. NICHTS davon laeuft im Spiel: der Stempel `takeshiPool` ("alt" = Standard)
  // wird erst in der Anschluss-Scheibe angelegt; `tkPoolAn()` liest ihn nur. Keine Wertung ruehrt sich, kein rr(), nichts an Laeufer- oder
  // Spielerobjekten (alles in eigenen Datensaetzen dieser Rechnung), eigener Zufall `tkPoolZufall(saat)` aus der Saat.
  //
  // WIE GERECHNET WIRD (alle Zahlen sind Entwurf, erst in der Abnahmemessung festgezogen):
  //   Eignung   E = Summe (Anteil_i/100 x norm(Wert_i)); norm ist linear von Wert 5 (0,25) bis Wert 90 (0,90), darunter/darueber gedeckelt.
  //             Im Standardkader (17 Spieler) liegen die zehn Werte bei Median 41, 10 % bei 6, 90 % bei 75; ein Station-E aus mehreren Werten
  //             liegt typisch bei 0,35 bis 0,75. Monoton: mehr Wert gibt nie weniger E.
  //   Zeit      spanneMin + (spanneMax - spanneMin) x (1 - E) aus dem Karteiblatt (63-10), PLUS Warten und Strafen der Station.
  //   Wege      Laufanteil Doc 5.1: Speed 60 / Stamina 30 / Dexterity 10, 32 s + 3 s x (1 - E) ueber den ganzen Kurs (rund 170 m Weg bei etwa 5,3 m/s; der Dauer-Hebel, siehe Doku), aufgeteilt auf die Wegstuecke.
  //   Fehlversuche nur ueber eine Wahrscheinlichkeit aus den Werten (Bruecke, Tueren, Kanone, Fegearm-Lesen); jeder Versuch lernt dazu
  //             (+6 % je Fehlversuch), die technische Obergrenze 12 gilt, wird aber praktisch nie erreicht. Nerven senken die Chance nur leicht (max. 10 %).
  //   Entscheidungen Nutzen = Lage x Neigung + Beziehung - Risiko (Lage = Platz im Feld, Beziehung vorerst 0 ueber `ctx.beziehung`),
  //             dazu eine kleine Tagesform der Neigung (+-0,05 bis 0,15, aus der Saat). Die Fallen selbst sind Takt, kein Wuerfel.
  //   Buchhaltung je Station: bis - von = basis + strafe + wartet + hilfe; Zielzeit = Startverzug + Summe der Wege + Summe der Stationszeiten.
  // ANSCHLUSS WEITERER STATIONEN (O05 bis O12): ein Eintrag in TK_STATION_REGELN[id] = {id, pos, gruppe(ctx, recs)}; `recs` sind die Laeufer der Welle in
  //   Ankunftsreihenfolge, die Funktion setzt ueber `ctx.buche(rec, id, {...})` Zeit, Nerven, Weg, Versuche; Hilfsmittel stehen in `ctx`
  //   (E, basis, strom, lageHinten, nervenMalus, ereignis, beziehung, zustand). Die Station kommt in den Kurs (`kurs`-Parameter oder TK_KURS_STANDARD).
  const TK_POOL_FASSUNG="3c";
  const TK_POOL_WERTE=Object.freeze(["will","determination","charisma","intelligence","awareness","torment","stamina","dexterity","health","speed"]);
  const TK_NORM=Object.freeze({unten:5,oben:90,min:0.25,max:0.90});
  const TK_WEG=Object.freeze({minS:32,spanneS:3,meter:170,werte:Object.freeze({speed:60,stamina:30,dexterity:10})});
  const TK_ABLAUF=Object.freeze({startReaktionS:0.6,wellenPauseS:4,gruppeTeams:4,nervenStart:100,nervenMalus:0.10,versucheMax:12,lernen:0.06,fotofinishS:0.3,nervenMin:0});
  const TK_O01=Object.freeze({takt:3.6,gefahr:0.6,treffS:8,treffNerven:12,fensterS:1.0,schubsS:0.6,fehlLesen:0.4,vorlaufS:0.6,
    wirkungS:0.3,schubsAbstandM:Object.freeze([0.8,0.6]),schubsSchwelle:0.5});
  const TK_O02=Object.freeze({lockS:1.5,pauseS:3.0,treffS:7,treffNerven:15,deckungM:2,laufMS:6,deckungS:0.8,streifS:3,streifNerven:5,
    reaktion:Object.freeze({basis:0.6,spanne:1.6,jitter:0.3,nerven:0.3}),werte:Object.freeze({awareness:50,speed:25,dexterity:25}),flugS:0.4,deckungMinE:0.35});
  const TK_O03=Object.freeze({bruecke:Object.freeze({werte:Object.freeze({dexterity:50,will:50}),minS:4,spanneS:10,fehlS:4,fehlNerven:8,pBasis:0.45,pE:0.5,laengeM:7.35,kappenM:2.0,kappenSchwelle:0.5}),
    tueren:Object.freeze({werte:Object.freeze({intelligence:55,awareness:45}),lesenS:3,lesenWissenS:1,gehenS:1,spanneS:7,pappeS:1.5,pappeNerven:3,wandS:3,wandNerven:8,pBasis:0.25,pE:0.7,tuerLueckeS:1.3}),
    schlamm:Object.freeze({werte:Object.freeze({determination:45,stamina:30,health:25}),minS:5,spanneS:9})});
  const TK_O04=Object.freeze({alleinMin:3,alleinSpanne:12,leiterMin:2,leiterSpanne:2,seilMin:2.5,seilSpanne:3,fensterS:1.2,hochziehS:2,umstossS:3,umstossNerven:8,
    umstossSchwelle:0.5,anlaeufe:3,leiterM:1.0});
  // ---- Scheibe 4: O09 Dornenhecke, O08 Leuchtpfad, O11 Gegenlauf-Band (alle Zahlen Entwurf; Zeiten aus dem Karteiblatt 63-10, hier nur Strafen und Ablauf) ----
  // Gemeinsam: jede der drei Stationen ist ein Rohr mit EINER Reihe: wer eintritt, haelt zum Vordermann am Eingang UND am Ausgang mindestens `luecke` Sekunden Abstand (der Spaetere wartet am Eingang), damit sich nie zwei Figuren im Bild uebereinanderschieben.
  const TK_O09=Object.freeze({umwegWerte:Object.freeze({stamina:50,speed:50}),umwegMin:8,umwegSpanne:4,lueckeWerte:Object.freeze({speed:60,dexterity:40}),lueckeMin:2.0,lueckeSpanne:1.6,
    nerven:10,anlaufS:1.0,ausS:1.4,wartMaxMin:1.5,wartMaxGeduld:3.0,lueckeS:0.9,schmerzAnteil:0.3});
  const TK_O08=Object.freeze({felder:3,reihen:3,spalten:3,pBasis:0.34,pE:0.6,pNerven:0.5,pMax:0.92,pMin:0.2,pWeiss:0.97,fehlS:5,fehlNerven:10,lueckeS:0.9,teilung:4});
  const TK_O11=Object.freeze({werteMuede:Object.freeze({stamina:60,determination:40}),muedeMax:3,muedeSchwelle:0.62,muedeEreignisS:0.8,rueckM:2.5,rueckS:0.5,slipAnteil:0.5,lueckeS:0.9,bahnen:2,bahnAbstand:1.8});
  // ---- Scheibe 5: O05 Schlammgrube, O06 Raetseltor, O07 Torwaechter (alle Zahlen Entwurf; Zeiten aus dem Karteiblatt 63-10, hier nur Strafen, Hilfe und Ablauf) ----
  // O05: drei Spuren nebeneinander; wer in einer von einem Vorlaeufer schon getretenen Spur geht, spart `spurS`. O06: drei Tore nebeneinander, je Tor eine Figur an den Scheiben; wer gerade vor mir die Loesung hatte und noch am Tor steht,
  // kann sie mir zufluestern (Helferpunkt). O07: zwei Tore mit je einem Waechter; Gunst (Charisma), Bluff des Vordermanns fuer den Hintermann, sonst ein Hieb.
  const TK_O05=Object.freeze({spuren:3,lueckeS:0.9,spurS:1.0,minBasisS:2.0});
  const TK_O06=Object.freeze({tore:3,lueckeS:0.9,gehS:1.4,sperreS:2.0,fehlNerven:5,fehlMax:3,pFehl:0.6,pFehlNerven:0.5,pFehlMin:0.04,pFehlMax:0.6,fluesterS:1.2,fluesterBasisS:3.2,fensterS:1.5,hoerM:1.3});
  const TK_O07=Object.freeze({tore:2,lueckeS:0.9,gehS:1.4,hiebS:3,hiebNerven:8,fensterS:1.4,bluffS:2.6,schluepfS:1.7,schluepfStartS:0.8,abstandM:1.3,
    pGunst:Object.freeze({basis:0.3,E:0.7,min:0.15,max:0.92}),pBluff:Object.freeze({basis:0.35,E:0.6,min:0.2,max:0.9}),bluffWerte:Object.freeze({charisma:60,intelligence:40})});
  // Der Kurs: Reihenfolge und Lage (Streckenanteil 0..1) der Stationen; Wege sind die fuenf Stuecke dazwischen (Anteile an der Weg-Zeit).
  const TK_KURS_STANDARD=Object.freeze([Object.freeze({id:"O01",pos:0.17}),Object.freeze({id:"O03",pos:0.45}),Object.freeze({id:"O02",pos:0.65}),Object.freeze({id:"O04",pos:0.84})]);
  // Anteile der fuenf Wegstuecke an der Weg-Zeit: nach den Laengen der Wegstuecke der Iso-Welt (Start bis Fegearm, Fegearm bis Gabelung, Gabelung bis Kanone, Kanone bis Mauer, Mauer bis Ziel),
  // damit das Tempo auf allen Stuecken etwa gleich ist (Scheibe 3c; vorher 0,22 0,24 0,22 0,20 0,12 ohne Bezug zur Strecke).
  const TK_WEG_ANTEILE=Object.freeze([0.18,0.28,0.18,0.17,0.19]);
  // Der lange Kurs (Scheibe 4, ab Scheibe 5 mit O07, O06, O05 dahinter): hinter der Mauer Dornenhecke, Leuchtpfad, Gegenlauf-Band, danach das Ziel. Wegstuecke in Metern (Iso-Welt 61-15, TKI_KURS_LANG): 30,6 / 47,6 / 30,6 / 28,9 wie vorher,
  // dann Mauer bis Dornen 30, Dornen bis Pfad 12, Pfad bis Band 12, Band bis Ziel 12,5 = 204,2 m gegen 170 m beim kurzen Kurs; die Weg-Zeit waechst mit (Faktor `wegFaktor`), das Tempo auf dem Weg bleibt gleich.
  const TK_KURS_LANG=Object.freeze([Object.freeze({id:"O01",pos:0.15}),Object.freeze({id:"O03",pos:0.38}),Object.freeze({id:"O02",pos:0.55}),Object.freeze({id:"O04",pos:0.70}),
    Object.freeze({id:"O09",pos:0.80}),Object.freeze({id:"O08",pos:0.88}),Object.freeze({id:"O11",pos:0.93}),Object.freeze({id:"O07",pos:0.95}),Object.freeze({id:"O06",pos:0.97}),Object.freeze({id:"O05",pos:0.99})]);
  // Scheibe 5: hinter dem Band Torwaechter (O07), Raetseltor (O06), Schlammgrube (O05): Wegstuecke 10 / 12,1 / 12,5 und 12,5 bis ins Ziel (vorher 12,5 vom Band), insgesamt 238 m
  const TK_WEG_METER_LANG=Object.freeze([30.6,47.6,30.6,28.9,30,12,12,10,12.1,12.5,12.5]);
  const TK_WEG_ANTEILE_LANG=Object.freeze(TK_WEG_METER_LANG.map(m=>m/TK_WEG_METER_LANG.reduce((a,b)=>a+b,0)));
  // GEOMETRIE, die Bild und Rechnung teilen (Scheibe 3c): Maße in Metern auf der Iso-Welt (TKI_KURS 61-15, TKI_FEG 61-16). Die Rechnung kennt Ort und Zeit der Ereignisse, das Bild (61-18) spielt sie ab.
  const TK_GEO=Object.freeze({
    feg:Object.freeze({queueM:2.0,lueckeS:0.9,laufMS:5.0,querMin:2.9,querMax:4.3,querF:0.7,erholS:2.1,v2:5.2,wurfAussen:1.7,wurfZurueck:0.5,exitDx:3.5,exitDy:2.2,schubsM:1.2,schubsVorS:0.6,schubsNachS:0.15}),
    bruecke:Object.freeze({wegM:9.6,spaltenAbstand:0.9,zufallLaufS:1.8,zufallFallM:3.0,kappenMin:0.7,kappenMax:1.35,kappenVorS:0.15,wadeMS:2.8,tauchS:0.8}),
    kanone:Object.freeze({x0:73,x1:79,reihe:40,abstandY:1.0,deckungMinDx:0.2,deckungMaxDx:1.4,deckungMaxM:1.55}),
    mauer:Object.freeze({bahnen:3,nachlaufS:0.4}),
    // Scheibe 4 (alle drei liegen auf der Wegmitte gy = 12 hinter der Mauer, Iso-Welt TKI_KURS_LANG): Hecke aus drei Modulen quer zum Weg (das mittlere ist die Bruchstelle), Umweg im Sueden;
    // Leuchtpfad 3 x 3 Platten (Reihen entlang gx, Spalten entlang gy); Band 6 m lang gegen die Laufrichtung (Gehen nach +gx, das Band zieht nach -gx)
    dornen:Object.freeze({cx:116,gy:12,ein:112.5,aus:119.5,modulL:4.6,umwegGy:22.2,umwegPts:Object.freeze([[111.8,16],[113.2,21.5],[116,22.3],[118.8,21.5],[120.2,16]])}),
    leucht:Object.freeze({cx:136,gy:12,ein:131.5,aus:140.5,abstand:1.15,felder:3,feldAbstand:4.3}),
    band:Object.freeze({gy:12,x0:153,x1:159,ein:152.5,aus:159.5,bandV:2.2}),
    // Scheibe 5 (auf der Wegmitte gy = 12 hinter dem Band): Torwaechter (zwei Tore, Warteplatz ein, Sprechplatz sprech vor dem Waechter bei cx), Raetseltor (drei Tore, Scheibenplatz und Torplatz je 1,3 m auseinander), Schlammgrube (drei Spuren, 12 m)
    waechter:Object.freeze({cx:172,gy:12,tore:2,toreAbstand:4.4,ein:169.5,sprech:170.8,aus:177.0,queueM:1.3,bahnDy:0.6,wachDy:-0.5}),
    raetsel:Object.freeze({cx:192,gy:12,tore:3,toreAbstand:4.3,ein:189.1,platzX:190.4,platzDy:0.65,aus:194.0,queueM:1.3}),
    grube:Object.freeze({gy:12,x0:207,x1:219,ein:206.5,aus:219.5,spuren:3,spurAbstand:1.8,queueM:1.3})
  });
  // Bahn des Fegearms: Einlass x = sx, Ausgang hinter dem Arm; N liegt bei y = Nabe - 3,6, S bei Nabe + 3,6
  function tkPoolFegBahn(b){ const F=TKI_FEG, G=TK_GEO.feg, dir=b==="N"?-1:1, y=F.nabe[1]+dir*F.bahn, pts=[[F.sx,y],[F.ex,y],[F.ex+G.exitDx,F.nabe[1]+dir*G.exitDy]], P=tkiPfad(pts); return {b,y,dir,pts,L:P.L,P}; }
  // Rueckwurf nach dem Treffer: aus der Mitte heraus (vom Arm weg), ein Stueck gegen die Laufrichtung
  function tkPoolFegWurf(p){ const h=TKI_FEG.nabe, G=TK_GEO.feg, dx=p[0]-h[0], dy=p[1]-h[1], l=Math.hypot(dx,dy)||1; return [p[0]+dx/l*G.wurfAussen-G.wurfZurueck,p[1]+dy/l*G.wurfAussen]; }

  // ---------- Zufall und kleine Hilfen (nur aus der Saat, kein globales rr()) ----------
  function tkPoolHash(text){ let h=2166136261>>>0; const s=String(text);
    for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
    h^=h>>>15; h=Math.imul(h,2246822519)>>>0; h^=h>>>13; return h>>>0; }
  function tkPoolZufall(saat){ let a=tkPoolHash("tkpool|"+saat)||1;
    return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
  const tkPoolStrom=(saat,...teile)=>tkPoolZufall(saat+"|"+teile.join("|"));
  const tkPoolKlemme=(v,a,b)=>Math.max(a,Math.min(b,v));
  const tkPoolRunde=(v,n=3)=>{ const f=Math.pow(10,n); return Math.round(v*f)/f; };
  function tkPoolNorm(v){ const n=TK_NORM; const x=tkPoolKlemme(((+v||0)-n.unten)/(n.oben-n.unten),0,1); return n.min+(n.max-n.min)*x; }
  // E aus Werten und Anteilen (in Prozent oder beliebiger Summe): gewichteter Mittelwert der Normierung
  function tkPoolEignung(werte,anteile){ let s=0,w=0; for(const k in anteile){ const g=anteile[k]||0; if(g>0){ s+=g*tkPoolNorm(werte[k]); w+=g; } } return w?s/w:TK_NORM.min; }
  const tkPoolHind=(id)=>TK_HINDERNISSE.find(h=>h.id===id);
  function tkPoolStationE(werte,id){ const h=tkPoolHind(id); return h?tkPoolEignung(werte,h.werte):TK_NORM.min; }
  function tkPoolBasisZeit(id,E){ const h=tkPoolHind(id); return h.spanneMin+(h.spanneMax-h.spanneMin)*(1-E); }
  function tkPoolWegGesamt(werte,faktor){ return (TK_WEG.minS+TK_WEG.spanneS*(1-tkPoolEignung(werte,TK_WEG.werte)))*(faktor||1); }
  function tkPoolMischen(feld,z){ const a=feld.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(z()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

  // ---------- Kurs pruefen (Streckenregeln des Pools, Abschnitt 5, soweit sie O01 bis O04 betreffen) ----------
  function tkPoolKursNormal(kurs){
    const lang=kurs==="lang", quelle=lang?TK_KURS_LANG:(kurs&&kurs.length?kurs:TK_KURS_STANDARD);
    const liste=quelle.map((e,i,a)=>typeof e==="string"?{id:e,pos:(i+0.5)/a.length}:{id:e.id,pos:e.pos!=null?e.pos:(i+0.5)/a.length});
    const std=!lang&&liste.length===TK_KURS_STANDARD.length;
    const anteile=lang?TK_WEG_ANTEILE_LANG:(std?TK_WEG_ANTEILE:liste.concat([0]).map(()=>1/(liste.length+1)));
    return {folge:liste,wegAnteile:anteile,wegFaktor:lang?TK_WEG_METER_LANG.reduce((a,b)=>a+b,0)/TK_WEG.meter:1,lang};
  }
  function tkPoolKursPruefen(kurs){
    const probleme=[], k=tkPoolKursNormal(kurs), ids=k.folge.map(e=>e.id);
    for(const e of k.folge){ if(!TK_STATION_REGELN[e.id])probleme.push("Station "+e.id+" hat noch keine Regel"); }
    if(new Set(ids).size!==ids.length)probleme.push("Station doppelt im Kurs");
    const o2=k.folge.find(e=>e.id==="O02"); if(o2&&o2.pos<=0.5)probleme.push("Kanone (O02) nur in der zweiten Streckenhaelfte");
    const fam=ids.map(i=>(tkPoolHind(i)||{}).familie); for(let i=1;i<fam.length;i++)if(fam[i]&&fam[i]===fam[i-1])probleme.push("zwei gleiche Familien nebeneinander: "+ids[i-1]+", "+ids[i]);
    return probleme;
  }

  // ---------- die Stationen ----------
  // Jede Station: gruppe(ctx, recs) bearbeitet ALLE Laeufer der Welle an dieser Station (recs in Ankunftsreihenfolge, rec.t = Ankunft)
  // und ruft je Laeufer ctx.buche(rec, id, {basis, strafe, wartet, hilfe, versuche, nerven, weg}); danach steht rec.t auf dem Austritt.
  const TK_STATION_REGELN={
    // ---- O01 Fegearm: eine Wahrheit fuer Bild und Rechnung (Scheibe 3c). Zwei Bahnen vor dem Balken; der Durchgang wird mit tkiFegDurchgang (61-16, Tabelle TKI_FEG nach Zeit)
    //      gerechnet: wer auf dem Weg den Balken beruehrt, ist gefegt (erste Beruehrung = Ort und Zeit des Treffers), wer im freien Fenster geht, kommt durch. Rennen oder Lesen entscheidet die Neigung.
    //      Eine Bahn laesst die Laeufer nacheinander ein (Mindestluecke 0,9 s am Einlass und am Ausgang, keine Ueberholung). Station = Aufstellung in der Schlange bis zum Ausgang hinter dem Arm.
    O01:{id:"O01",
      gruppe(ctx,recs){
        const C=TK_O01, G=TK_GEO.feg, n=recs.length, F=TKI_FEG;
        const bahn={N:tkPoolFegBahn("N"),S:tkPoolFegBahn("S")}, plan=[];
        const inBahn=(b)=>plan.filter(q=>q.lane===b);
        const slotVon=(b,t)=>inBahn(b).filter(q=>q.tin>t).length;
        const letzterEinlass=(b,ohne)=>inBahn(b).filter(q=>q!==ohne).reduce((m,q)=>Math.max(m,q.tin+G.lueckeS),0);
        const ausgangOk=(b,tout,ohne)=>inBahn(b).filter(q=>q!==ohne).every(q=>Math.abs(tout-q.tout)>=G.lueckeS-1e-9&&(q.tout2==null||Math.abs(tout-q.tout2)>=G.lueckeS-1e-9));
        // fruehester Einlass ab tMin: freie Bahn (nur wenn frei) und Mindestluecke am Ausgang
        const einlass=(b,tMin,vC,tQ,frei,ohne)=>{ let t=Math.max(tMin,letzterEinlass(b,ohne));
          for(let k=0;k<1000;k++,t+=0.04){ if(!ausgangOk(b,t+tQ,ohne))continue; if(frei&&!tkiFegDurchgang(bahn[b].pts,vC,t,bahn[b].P).frei)continue; return t; }
          return t; };
        // Durchgang gerechnet: Treffer? dann Rueckwurf, Erholung und zweiter Durchgang im freien Fenster
        const durchfuehren=(p)=>{
          const P=bahn[p.lane], d=tkiFegDurchgang(P.pts,p.vC,p.tin,P.P);
          p.tout=p.tin+p.tQ; p.treffer=null; p.tin2=null; p.tout2=null; p.hitStrafe=0; p.wurf=null; p.pts2=null; p.bis=p.tout;
          if(!d.treffer)return;
          const h=d.treffer, pt=tkPoolFegWurf(h.p), pts2=[pt,[pt[0]+0.6,P.y],[F.ex,P.y],P.pts[2]], P2=tkiPfad(pts2), dur2=P2.L/G.v2;
          let t2=h.t+G.erholS;
          for(let k=0;k<1000;k++,t2+=0.04){ if(!ausgangOk(p.lane,t2+dur2,p))continue; if(!tkiFegDurchgang(pts2,G.v2,t2,P2).frei)continue; break; }
          p.treffer={t:h.t,p:h.p,d:h.d,s:h.s}; p.wurf=pt; p.pts2=pts2; p.tin2=t2; p.tout2=t2+dur2; p.bis=t2+dur2; p.hitStrafe=p.bis-p.tout;
        };
        for(let i=0;i<n;i++){
          const r=recs[i], E=ctx.E(r,"O01"), z=ctx.strom(r,"O01"), nm=ctx.nervenMalus(r), nz=r.l.pers, lh=ctx.lageHinten(i,n);
          const basis=ctx.basis("O01",E), tQ=Math.min(basis,Math.max(G.querMin,Math.min(G.querMax,G.querF*basis))), pre=basis-tQ;
          const nutzen=0.55*nz.mut+0.35*lh+0.25*(1-nz.geduld)-0.6-0.4*(E-0.5)+(z()-0.5)*0.3;
          const p={r,i,E,basis,tQ,pre,rennt:nutzen>0,von:r.t,lane:null,slot:0,vC:0,tin:0,tout:0,wartet:0,sBonus:0,weg:"",gepusht:false,pusher:null,falsch:false,
            treffer:null,wurf:null,pts2:null,tin2:null,tout2:null,hitStrafe:0,bis:0,tPush:null,gelb:false};
          // Schubsen: ein Zoegerer steht an der Linie, ich komme dicht dahinter an, der Arm ist noch gefaehrlich fuer ihn und ich neige dazu
          let ziel=null;
          for(const Z of plan){
            if(Z.rennt||Z.gepusht||Z.pusher||Z.treffer||Z.slot!==0||Z.wartet<=0)continue;
            const dt=r.t-Z.von; if(dt<0||dt>C.fensterS)continue;
            if(Z.tin!==Math.max(...inBahn(Z.lane).map(q=>q.tin)))continue;
            const zz=ctx.strom(r,"O01-schubs"), wille=nz.aggression*(1-nz.fairness)+0.25*lh+(zz()-0.5)*0.2+ctx.angriff(r.l,Z.r.l);
            if(wille<=C.schubsSchwelle)continue;
            const tPush=r.t+G.schubsVorS, tinN=tPush+G.schubsNachS;
            if(tinN>=Z.tin||tinN<Z.von+Z.pre||tinN<letzterEinlass(Z.lane,Z))continue;
            const PZ=bahn[Z.lane], alt=Z.tin; Z.tin=tinN;
            if(!ausgangOk(Z.lane,tinN+Z.tQ,Z)||!tkiFegDurchgang(PZ.pts,Z.vC,tinN,PZ.P).treffer){ Z.tin=alt; continue; }
            ziel={Z,tPush,tinN,zz}; break;
          }
          if(ziel){
            const Z=ziel.Z; Z.gepusht=true; Z.weg="geschubst"; Z.wartet=Z.tin-Z.von-Z.pre; Z.tPush=ziel.tPush; durchfuehren(Z);
            p.pusher=Z; p.lane=Z.lane; p.tPush=ziel.tPush; p.sBonus=C.schubsS; p.opferId=Z.r.l.id; Z.schubserId=r.l.id;
            ctx.ereignis({t:ziel.tPush,station:"O01",art:"schubs",akteur:r.l.id,ziel:Z.r.l.id,abstand_m:G.schubsM});
            if(ziel.zz()<0.3+0.5*(1-nz.fairness)){ p.gelb=true; ctx.ereignis({t:ziel.tPush+0.1,station:"O01",art:"gelb",akteur:r.l.id,ziel:Z.r.l.id,abstand_m:G.schubsM}); r.gelb++; }
          }
          // Bahn und Einlass
          const kandidat=(b)=>{ const P=bahn[b], vC=P.L/tQ, slot=slotVon(b,r.t), runup=slot*G.queueM/G.laufMS;
            const tMin=Math.max(r.t+pre+p.sBonus,r.t+runup+p.sBonus);
            let tin, weg="rennen", falsch=false;
            if(p.rennt){ tin=einlass(b,tMin,vC,tQ,false); }
            else{
              const tw=einlass(b,tMin,vC,tQ,true);
              if(tw>tMin+1e-6&&z()<C.fehlLesen*(1-E)+nm*0.5){ falsch=true; tin=einlass(b,Math.max(tMin,tw-C.vorlaufS),vC,tQ,false); weg="warten, falsch gelesen"; }
              else{ tin=tw; weg=tin>tMin+1e-6?"warten":"rennen"; }
            }
            return {b,P,vC,slot,tin,weg,falsch}; };
          let k=null;
          if(p.pusher){ k=kandidat(p.lane); } else { const kn=kandidat("N"), ks=kandidat("S"); k=ks.tin<kn.tin-1e-9?ks:kn; }
          p.lane=k.b; p.slot=k.slot; p.vC=k.vC; p.tin=k.tin; p.falsch=k.falsch; p.weg=p.pusher&&k.weg==="rennen"?"rennen":k.weg;
          p.wartet=p.tin-p.von-p.pre-p.sBonus;
          durchfuehren(p); plan.push(p);
          if(p.treffer){ p.nerven=-C.treffNerven; p.versuche=2; r.gefegt=(r.gefegt||0)+1; ctx.ereignis({t:p.treffer.t,station:"O01",art:"gefegt",akteur:"O01",ziel:r.l.id}); }
        }
        // Zoegerer, der gepusht wurde, hat sein Ereignis erst nach dem Schubs: die Rechnung traegt es in durchfuehren() ein; hier nur Treffer der Gepushten nachtragen
        for(const p of plan){
          if(p.gepusht&&p.treffer&&!p.nerven){ p.nerven=-C.treffNerven; p.versuche=2; p.r.gefegt=(p.r.gefegt||0)+1; ctx.ereignis({t:p.treffer.t,station:"O01",art:"gefegt",akteur:"O01",ziel:p.r.l.id}); }
        }
        for(const p of plan){
          const P=bahn[p.lane];
          ctx.buche(p.r,"O01",{basis:p.basis,strafe:p.hitStrafe+p.sBonus,wartet:p.wartet,versuche:p.versuche,nerven:p.nerven,weg:p.weg,
            info:{lane:p.lane,slot:p.slot,tin:p.tin,tQ:p.tQ,vC:p.vC,pre:p.pre,pts:P.pts,laneY:P.y,treffer:p.treffer,wurf:p.wurf,pts2:p.pts2,tin2:p.tin2,v2:G.v2,tout:p.tout,bis:p.bis,
              gepusht:p.gepusht,tPush:p.tPush,schubser:p.schubserId||null,opfer:p.opferId||null,sBonus:p.sBonus}});
        }
      }},

    // ---- O02 Kanone: Zone x0..x1 (10 m) mit einer Reihe je Laeufer (Ankunftsfolge, Abstand 1 m); jeder geht gleichmaessig in seiner Basiszeit durch. Der Ring rastet nach 1,5 s auf den Fuehrenden ein,
    //      der Einschlag liegt dort, wo dieser Laeufer zur Zeit des Einschlags steht (Treffer) oder er ist ausgewichen (seitlich aus dem Ring). Hintermaenner dicht dahinter: Deckung oder Streifschuss.
    O02:{id:"O02",
      gruppe(ctx,recs){
        const C=TK_O02, G=TK_GEO.kanone, Lz=G.x1-G.x0, n=recs.length;
        const P=recs.map((r,k)=>{ const E=ctx.E(r,"O02"), Ea=tkPoolEignung(r.werte,C.werte), basis=ctx.basis("O02",E);
          return {r,k,E,Ea,basis,von:r.t,aus:r.t+basis,row:tkPoolRunde(G.reihe+(k-(n-1)/2)*G.abstandY,3),strafe:0,nerven:0,weg:"frei",versuche:1,gezielt:false,gedeckt:false,pausen:[],aufschlag:null,tE:null}; });
        const xAt=(p,t)=>t<=p.von?G.x0:(t>=p.von+p.basis?G.x1:G.x0+Lz*(t-p.von)/p.basis);
        let tr=P[0].von;
        for(let wache=0;wache<40;wache++){
          const tl=tr+C.lockS, tE=tl+C.flugS;
          const kand=P.filter(p=>!p.gezielt&&!p.pausen.length&&p.von<=tl&&p.aus>tE+0.2);
          if(!kand.length){
            const nx=P.find(p=>!p.gezielt&&p.von>tl);
            if(!nx)break;
            tr=nx.von; continue;
          }
          const ziel=kand[0], xi=xAt(ziel,tE), z=ctx.strom(ziel.r,"O02-schuss"+wache);
          const reakt=C.reaktion.basis+C.reaktion.spanne*(1-ziel.Ea)+C.reaktion.nerven*(1-ziel.r.nerven/TK_ABLAUF.nervenStart)+(z()-0.5)*2*C.reaktion.jitter;
          const treffer=reakt>=C.lockS;
          ziel.gezielt=true; ziel.tE=tE; ziel.aufschlag=[tkPoolRunde(xi,3),ziel.row]; ziel.tLock=tl; ziel.tRing0=tr;
          if(!treffer){ ziel.weg="ausgewichen"; ctx.ereignis({t:tE,station:"O02",art:"ausgewichen",akteur:"O02",ziel:ziel.r.l.id}); }
          else{
            ziel.strafe+=C.treffS; ziel.aus+=C.treffS; ziel.nerven-=C.treffNerven; ziel.versuche=2; ziel.weg="getroffen"; ziel.pausen.push({t:tE,dur:C.treffS,art:"treffer"});
            ctx.ereignis({t:tE,station:"O02",art:"einschlag",akteur:"O02",ziel:ziel.r.l.id});
            ziel.r.getroffen++;
          }
          // Hintermaenner dicht hinter dem Ziel (Abstand zum Einschlag hoechstens 1,95 m, wie die Figuren in den Reihen stehen): Deckung oder Streifschuss, je einmal
          for(const q of P){
            if(q===ziel||q.gedeckt||q.pausen.length||!(q.von<=tE&&q.aus>tE+0.2))continue;
            const dx=xi-xAt(q,tE), dy=Math.abs(q.row-ziel.row), dm=Math.hypot(dx,dy);
            if(dx<G.deckungMinDx||dx>G.deckungMaxDx||dm>G.deckungMaxM)continue;
            q.gedeckt=true;
            if(q.Ea>=C.deckungMinE){ q.strafe+=C.deckungS; q.aus+=C.deckungS; q.pausen.push({t:tE-0.1,dur:C.deckungS,art:"deckung"}); if(q.weg==="frei")q.weg="gedeckt"; ctx.ereignis({t:tE,station:"O02",art:"deckung",akteur:q.r.l.id,ziel:treffer?ziel.r.l.id:"O02",abstand_m:tkPoolRunde(dm,2)}); }
            else{ q.strafe+=C.streifS; q.aus+=C.streifS; q.nerven-=C.streifNerven; q.pausen.push({t:tE,dur:C.streifS,art:"streifschuss"}); if(q.weg==="frei")q.weg="gestreift"; ctx.ereignis({t:tE,station:"O02",art:"streifschuss",akteur:"O02",ziel:q.r.l.id,abstand_m:tkPoolRunde(dm,2)}); }
          }
          ctx.zustand("O02",()=>({schuesse:[]})).schuesse.push({t:tE,tLock:tl,tRing0:tr,ziel:ziel.r.l.id,treffer,aufschlag:ziel.aufschlag});
          tr=tl+C.pauseS;
        }
        for(const p of P)ctx.buche(p.r,"O02",{basis:p.basis,strafe:p.strafe,wartet:0,versuche:p.versuche,nerven:p.nerven,weg:p.weg,
          info:{row:p.row,x0:G.x0,x1:G.x1,pausen:p.pausen,aufschlag:p.aufschlag,tE:p.tE,gezielt:p.gezielt,ausweichen:p.gezielt&&p.weg==="ausgewichen",tLock:p.tLock,tRing0:p.tRing0}});
      }},

    // ---- O03 Gabelung: Bruecke (Dexterity, Will), Tuerenwand (Intelligence, Awareness), Schlammpfad (Determination, Stamina, Health) ----
    //      Bruecke: zwei Spalten (je eine Figur), wer keine freie Spalte hat, wartet am Ufer; Fehlversuch = Sturz an einer Stelle der Bruecke zu einer Zeit, Wasser, zurueck ans Anfangsufer, von vorn;
    //      das Halteseil kappt nur, wer die Bruecke am Nordende verlaesst, und nur, wenn der Verfolger in der anderen Spalte 0,7 bis 1,35 m vor dem Ende ist (hoechstens ein Mal je Welle).
    //      Tueren: Lesen 3 s (1 s mit Wissen) vor der ersten Tuer, danach je Versuch ein Kontakt an einer Tuer (Wand 3 s, Pappe 1,5 s, echt frei).
    O03:{id:"O03",
      gruppe(ctx,recs){
        const C=TK_O03, B=C.bruecke, GB=TK_GEO.bruecke, n=recs.length;
        const z=ctx.zustand("O03",()=>({tueren:tkPoolMischen(["echt","pappe","wand"],ctx.strom(null,"O03-tueren")),bekannt:[],bruecke:[],spalten:[0,0],gewaehlt:[],seilGekappt:false,kontakte:[[],[],[]]}));
        for(let i=0;i<n;i++){
          const r=recs[i], nz=r.l.pers, lh=ctx.lageHinten(i,n), nm=ctx.nervenMalus(r), zj=ctx.strom(r,"O03-wahl");
          const Eb=tkPoolEignung(r.werte,B.werte), Et=tkPoolEignung(r.werte,C.tueren.werte), Es=tkPoolEignung(r.werte,C.schlamm.werte);
          const wissen=z.bekannt.filter(b=>b.t<=r.t), echtBekannt=wissen.some(b=>b.art==="echt");
          const nutzen={
            bruecke:1.2*Eb+0.6*nz.mut*(0.5+lh)-0.55*(1-Eb)+0.1,
            tueren:1.2*Et+0.3*nz.geduld+(wissen.length?0.3+0.15*wissen.length:0)+(echtBekannt?0.4:0)-0.3*(1-Et)-(wissen.length?0:0.1),
            schlamm:1.2*Es+0.5*nz.geduld+0.3*(1-nz.mut)-0.45
          };
          let weg="schlamm", best=-1e9;
          for(const w of ["bruecke","tueren","schlamm"]){ const v=nutzen[w]+ctx.beziehung(r.l,null)+(zj()-0.5)*0.2; if(v>best){ best=v; weg=w; } }
          z.gewaehlt.push({id:r.l.id,weg,t:r.t});
          let basis=0, strafe=0, wartet=0, nerven=0, versuche=1, wegText=weg, info={weg};
          if(weg==="schlamm"){ basis=C.schlamm.minS+C.schlamm.spanneS*(1-Es); }
          else if(weg==="bruecke"){
            const zb=ctx.strom(r,"O03-bruecke"); basis=B.minS+B.spanneS*(1-Eb);
            const spalte=Math.max(r.t,z.spalten[1])<Math.max(r.t,z.spalten[0])-1e-9?1:0, start=Math.max(r.t,z.spalten[spalte]); wartet=start-r.t;
            const platz=z.bruecke.filter(s=>s.start>r.t).length;
            const v0=GB.wegM/basis;                                   // Gehtempo auf der Bruecke (m/s), gleichmaessig vom Anfangs- zum Endufer
            // Halteseil: ein Laeufer in der anderen Spalte verlaesst die Bruecke gerade, ich bin kurz vor dem Ende
            let schnitt=null;
            if(!z.seilGekappt)for(const s of z.bruecke){
              if(s.spalte===spalte)continue;
              const tK=s.ende-GB.kappenVorS; if(tK<=start+0.2||tK>=start+basis)continue;
              const rest=GB.wegM*(1-(tK-start)/basis); if(rest<GB.kappenMin||rest>GB.kappenMax)continue;
              const sz=ctx.strom(s.rec,"O03-kappen-"+r.l.id), sn=s.rec.l.pers;
              if(sn.aggression*(1-sn.fairness)+(sz()-0.5)*0.2+ctx.angriff(s.rec.l,r.l)<=B.kappenSchwelle)continue;
              schnitt={s,tK,rest,sz}; break;
            }
            let tv=start; const att=[];
            for(let v=1;v<=TK_ABLAUF.versucheMax;v++){
              versuche=v;
              if(v===1&&schnitt){
                const wade=GB.tauchS+(GB.wegM-schnitt.rest)/GB.wadeMS+0.4, dur=(schnitt.tK-tv)+wade;
                att.push({t0:tv,tFall:schnitt.tK,rest:schnitt.rest,art:"seil",wade,dur,v:v0});
                strafe+=dur; nerven-=B.fehlNerven; z.seilGekappt=true; schnitt.s.gekappt=true;
                const ab=tkPoolRunde(Math.hypot(GB.spaltenAbstand,schnitt.rest),2), sa=schnitt.s.rec.l.id;
                ctx.ereignis({t:schnitt.tK,station:"O03",art:"seil_gekappt",akteur:sa,ziel:r.l.id,abstand_m:ab});
                if(schnitt.sz()<0.3+0.5*(1-schnitt.s.rec.l.pers.fairness)){ ctx.ereignis({t:schnitt.tK+0.1,station:"O03",art:"gelb",akteur:sa,ziel:r.l.id,abstand_m:ab}); schnitt.s.rec.gelb++; }
                ctx.ereignis({t:schnitt.tK+0.05,station:"O03",art:"bruecke_sturz",akteur:"seil",ziel:r.l.id});
                tv+=dur; continue;
              }
              const p=Math.min(0.98,tkPoolKlemme(B.pBasis+B.pE*Eb-0.1*(1-r.nerven/TK_ABLAUF.nervenStart),0.2,0.95)+TK_ABLAUF.lernen*(v-1));
              const faellt=v<TK_ABLAUF.versucheMax&&zb()>=p;
              if(!faellt){ att.push({t0:tv,tFall:null,v:v0}); break; }
              strafe+=B.fehlS; nerven-=B.fehlNerven;
              att.push({t0:tv,tFall:tv+GB.zufallLaufS,rest:GB.wegM-GB.zufallFallM,art:"zufall",wade:B.fehlS-GB.zufallLaufS,dur:B.fehlS,v:v0});
              ctx.ereignis({t:tv+GB.zufallLaufS,station:"O03",art:"bruecke_sturz",akteur:"bruecke",ziel:r.l.id});
              tv+=B.fehlS;
            }
            const ende=tv+basis; z.spalten[spalte]=ende; z.bruecke.push({rec:r,ende,spalte,start});
            if(versuche>1)wegText="bruecke, von vorn";
            info={weg:"bruecke",spalte,platz,start,ende,basis,v:v0,versuche:att};
          }else{
            const T=C.tueren, zt=ctx.strom(r,"O03-tueren");
            const lesen=echtBekannt?T.lesenWissenS:T.lesenS, frei=T.gehenS+T.spanneS*(1-Et); basis=lesen+frei;
            const w1=Math.min(0.45*frei,1.4), tSel=r.t+lesen;
            let kand=[0,1,2].filter(d=>!z.bekannt.some(b=>b.tuer===d&&b.t<=tSel&&b.art==="wand"));
            const pL=tkPoolKlemme(T.pBasis+T.pE*Et-nm,0.2,0.95); let tD=tSel+w1; const vers=[];
            // eine Tuer lasse nur einen zugleich durch: zwei Kontakte an derselben Tuer liegen mindestens tuerLueckeS auseinander (der Spaetere wartet davor)
            const tuerFrei=(d,t0)=>{ let tt=t0; for(let k=0;k<60;k++){ const o=z.kontakte[d].find(x=>Math.abs(tt-x)<T.tuerLueckeS-1e-9); if(o==null)break; tt=Math.max(tt,o+T.tuerLueckeS); } return tt; };
            for(let v=1;v<=TK_ABLAUF.versucheMax;v++){
              versuche=v;
              const echtD=z.tueren.indexOf("echt"), bekEcht=z.bekannt.some(b=>b.art==="echt"&&b.t<=tSel);
              let d;
              if(bekEcht||echtD>=0&&kand.includes(echtD)&&zt()<pL)d=echtD; else d=kand.length?kand[Math.floor(zt()*kand.length)]:echtD;
              const art=z.tueren[d];
              { const tf=tuerFrei(d,tD); if(tf>tD+1e-9){ wartet+=tf-tD; tD=tf; } z.kontakte[d].push(tD); }
              vers.push({tuer:d,art,t:tkPoolRunde(tD,3)});
              if(art==="echt"){ z.bekannt.push({tuer:d,art:"echt",t:tD+0.5}); ctx.ereignis({t:tD,station:"O03",art:"tuer_echt",akteur:"tuerenwand",ziel:r.l.id}); break; }
              if(art==="pappe"){ strafe+=T.pappeS; nerven-=T.pappeNerven; z.bekannt.push({tuer:d,art:"pappe",t:tD+0.5});
                ctx.ereignis({t:tD,station:"O03",art:"tuer_pappe",akteur:"tuerenwand",ziel:r.l.id}); break; }
              strafe+=T.wandS; nerven-=T.wandNerven; z.bekannt.push({tuer:d,art:"wand",t:tD+0.5});
              ctx.ereignis({t:tD,station:"O03",art:"tuer_wand",akteur:"tuerenwand",ziel:r.l.id}); tD+=T.wandS;
              kand=kand.filter(x=>x!==d);
            }
            if(echtBekannt)wegText="tueren, Wissen";
            info={weg:"tueren",lesen,w1,frei,tSel,versuche:vers,rollen:z.tueren.slice()};
          }
          ctx.buche(r,"O03",{basis,strafe,wartet,versuche,nerven,weg:wegText,info});
        }
      }},

    // ---- O04 Mauer: Raeuberleiter (Helfer am Fuss, Kletterer ueber ihn; beide verlassen die Zone zusammen), Seil (immer nur einer, Belegt-bis-Zeit), allein (drei Anlaeufe).
    //      Drei Leiterbahnen plus die Seilbahn: eine Leiter oder ein Allein-Anlauf belegt eine Bahn; ist keine frei, wartet der Kletterer (Zeit in `wartet`). Wer die Leiter umstoesst, steht in der Naehe (Gelb).
    O04:{id:"O04",
      gruppe(ctx,recs){
        const C=TK_O04, GM=TK_GEO.mauer, z=ctx.zustand("O04",()=>({seilBelegtBis:0,seilNutzung:[],bahnen:Array.from({length:GM.bahnen},()=>0),seilWartende:[]}));
        const rang=new Map(recs.map((r,i)=>[r,i])), offen=recs.slice(), n=recs.length;
        const eff=(r)=>Math.max(r.t,r.frueh||0);
        const chN=(r)=>(tkPoolNorm(r.werte.charisma)-TK_NORM.min)/(TK_NORM.max-TK_NORM.min);
        const zeiten=(r)=>{ const E=ctx.E(r,"O04"); return {E,allein:C.alleinMin+C.alleinSpanne*(1-E),leiter:C.leiterMin+C.leiterSpanne*(1-E),seil:C.seilMin+C.seilSpanne*(1-E)}; };
        const freieBahn=(ab)=>{ let b=0; for(let c=1;c<z.bahnen.length;c++)if(Math.max(ab,z.bahnen[c])<Math.max(ab,z.bahnen[b])-1e-9)b=c; return b; };
        while(offen.length){
          const R=offen.shift(), zr=zeiten(R), tR=eff(R);
          let H=null, bestN=0;
          for(const c of offen){
            if(eff(c)-tR>C.fensterS)continue;
            const zj=ctx.strom(c,"O04-hilfe-"+R.l.id);
            const nutzen=0.7*c.l.pers.hilfe+0.25*chN(R)+0.2*ctx.lageHinten(rang.get(c),n)-0.5+ctx.beziehung(c.l,R.l)+(zj()-0.5)*0.2;
            if(nutzen>bestN){ bestN=nutzen; H=c; }
          }
          if(H){
            offen.splice(offen.indexOf(H),1);
            const b=freieBahn(Math.max(tR,eff(H))), bereit=Math.max(tR,eff(H),z.bahnen[b]);
            let strafeR=0, nervenR=0, versucheR=1, wegR="leiter", kicker=null;
            for(const y of offen){
              const ty=eff(y); if(ty>bereit-0.2||ty<bereit-C.fensterS)continue;
              const yz=ctx.strom(y,"O04-umstoss"), yn=y.l.pers;
              if(yn.aggression*(1-yn.fairness)+(yz()-0.5)*0.2+ctx.angriff(y.l,R.l)<=C.umstossSchwelle)continue;
              strafeR=C.umstossS; nervenR=-C.umstossNerven; versucheR=2; wegR="leiter, umgestossen"; kicker=y;
              const tU=bereit+0.8; y.frueh=Math.max(y.frueh||0,tU+1.6); y.kick={bahn:b,t:tU};
              ctx.ereignis({t:tU,station:"O04",art:"leiter_umgestossen",akteur:y.l.id,ziel:R.l.id,abstand_m:C.leiterM});
              ctx.ereignis({t:tU+0.1,station:"O04",art:"gelb",akteur:y.l.id,ziel:R.l.id,abstand_m:C.leiterM}); y.gelb++;
              break;
            }
            ctx.ereignis({t:bereit+0.3,station:"O04",art:"raeuberleiter",akteur:H.l.id,ziel:R.l.id,abstand_m:C.leiterM});
            H.helfer++; z.bahnen[b]=bereit+zr.leiter+strafeR+GM.nachlaufS;
            const dauer=zr.leiter+strafeR;
            ctx.buche(R,"O04",{basis:zr.leiter,strafe:strafeR,wartet:bereit-R.t,versuche:versucheR,nerven:nervenR,weg:wegR,
              info:{art:"leiter",rolle:"kletterer",bahn:b,partner:H.l.id,bereit,dauer,umgestossen:!!kicker,kicker:kicker?kicker.l.id:null,tKick:kicker?bereit+0.8:null,kick:R.kick||null}});
            ctx.buche(H,"O04",{basis:0,strafe:0,wartet:bereit-H.t,hilfe:dauer,versuche:1,nerven:0,weg:"helfer",
              info:{art:"leiter",rolle:"helfer",bahn:b,partner:R.l.id,bereit,dauer,umgestossen:!!kicker,tKick:kicker?bereit+0.8:null,kick:H.kick||null}});
            continue;
          }
          // kein Helfer: Seil (immer nur einer) oder allein, je nach Geduld
          const startS=Math.max(tR,z.seilBelegtBis), wartSeil=startS-R.t;
          const bA=freieBahn(tR), startA=Math.max(tR,z.bahnen[bA]), wartA=startA-R.t;
          if(wartSeil+zr.seil<=wartA+zr.allein+(R.l.pers.geduld-0.5)*4){
            const platz=z.seilWartende.filter(s=>s.start>R.t).length;
            z.seilBelegtBis=startS+zr.seil; z.seilNutzung.push({id:R.l.id,von:startS,bis:startS+zr.seil}); z.seilWartende.push({id:R.l.id,start:startS});
            ctx.ereignis({t:startS,station:"O04",art:"seil",akteur:R.l.id,ziel:"seil"});
            ctx.buche(R,"O04",{basis:zr.seil,strafe:0,wartet:wartSeil,versuche:1,nerven:0,weg:"seil",info:{art:"seil",bahn:-1,start:startS,platz,dauer:zr.seil,kick:R.kick||null}});
          }else{
            z.bahnen[bA]=startA+zr.allein+GM.nachlaufS;
            ctx.buche(R,"O04",{basis:zr.allein,strafe:0,wartet:wartA,versuche:C.anlaeufe,nerven:0,weg:"allein",info:{art:"allein",bahn:bA,start:startA,dauer:zr.allein,anlaeufe:C.anlaeufe,kick:R.kick||null}});
          }
        }
      }},

    // ---- O09 Dornenhecke (Scheibe 4): eine Hecke quer zum Weg. Wer als Erster kommt, bricht durch (Dauer aus dem Karteiblatt, -10 Nerven, es tut weh) und laesst eine Luecke fuer alle Folgenden
    //      (Luecke: kurz und ohne Schmerz); die Luecke ist da, sobald der Brecher durchtritt (`tOpen` = Ende der Hackzeit); wer den Schmerz scheut, geht im Bogen um die Hecke (Seitenpfad, ca. 25 m, 8 bis 12 s). Die Luecke ist da, sobald der Brecher durch ist (`tOpen`);
    //      wer vorher ankommt, wartet hoechstens `wartMax` Sekunden darauf, sonst nimmt er den Umweg. Immer nur einer an der Hecke.
    O09:{id:"O09",
      gruppe(ctx,recs){
        const C=TK_O09, z=ctx.zustand("O09",()=>({lastIn:-1e9,lastOut:-1e9,tOpen:null,brecher:null,umweg:{lastIn:-1e9,lastOut:-1e9}}));
        for(let i=0;i<recs.length;i++){
          const r=recs[i], nz=r.l.pers, Ed=ctx.E(r,"O09"), zj=ctx.strom(r,"O09-wahl"), Eu=tkPoolEignung(r.werte,C.umwegWerte), Eg=tkPoolEignung(r.werte,C.lueckeWerte);
          const basisD=ctx.basis("O09",Ed), umweg=C.umwegMin+C.umwegSpanne*(1-Eu), luecke=C.lueckeMin+C.lueckeSpanne*(1-Eg);
          let art, wegText;
          if(z.tOpen!=null){
            const warte=Math.max(0,z.tOpen-(r.t+C.anlaufS));
            art=warte<=C.wartMaxMin+C.wartMaxGeduld*nz.geduld?"luecke":"umweg";
          }else{
            const nutzD=1.3*Ed+0.5*nz.mut-0.25+(zj()-0.5)*0.25, nutzU=0.15+0.4*nz.geduld;
            art=nutzD>nutzU?"durch":"umweg";
          }
          const dauer=art==="durch"?basisD:(art==="luecke"?luecke:umweg);
          // Hecke/Luecke und Umweg haben je eine eigene Schlange (der Umweg liegt im Sueden, am Ein- und Ausgang stehen die beiden Pfade 1,6 m auseinander)
          const q=art==="umweg"?z.umweg:z;
          let s=Math.max(r.t,q.lastIn+C.lueckeS);
          if(art==="luecke")s=Math.max(s,z.tOpen-C.anlaufS);
          s=Math.max(s,q.lastOut+C.lueckeS-dauer);
          q.lastIn=s; q.lastOut=s+dauer;
          const info={art,start:s,dauer,tHedge:s+C.anlaufS};
          let nerven=0, versuche=1;
          if(art==="durch"){
            const t0=s+C.anlaufS, t1=s+dauer-C.ausS, tOpen=t1, tSchmerz=t0+C.schmerzAnteil*(t1-t0);
            z.tOpen=tOpen; z.brecher=r.l.id; nerven=-C.nerven; wegText="Hecke durchbrochen";
            Object.assign(info,{tBreak0:t0,tBreak1:t1,tOpen,tSchmerz});
            ctx.ereignis({t:tSchmerz,station:"O09",art:"dornen_durch",akteur:"O09",ziel:r.l.id});
          }else if(art==="luecke"){ wegText="durch die Luecke"; info.tOpen=z.tOpen; info.brecher=z.brecher; }
          else wegText="Umweg";
          ctx.buche(r,"O09",{basis:dauer,strafe:0,wartet:s-r.t,versuche,nerven,weg:wegText,info});
        }
      }},

    // ---- O08 Leuchtpfad (Scheibe 4): 3 Reihen x 3 Platten; je Reihe ist EINE Platte sicher (Pfad aus der Saat der Welle). Wer die Reihe nicht kennt, rat: Chance aus Eignung (Awareness, Intelligence, Will), Nerven
    //      senken sie leicht; wer eine Platte vor sich hat, auf der ein Vorlaeufer sicher stand (oder ausgeschiedene falsche Platten), rat besser. Falsche Platte: Funkenfeuer, +5 s, -10 Nerven, danach sicher.
    //      Wissen entsteht erst, wenn der Vorlaeufer die Platte betreten hat (Zeitpunkt `t` des Eintrags), gesehen wird es ab dem Moment, in dem der Spaetere wirklich eintritt.
    O08:{id:"O08",
      gruppe(ctx,recs){
        const C=TK_O08, G=TK_GEO.leucht;
        // mehrere Plattenfelder nebeneinander (Chris, 18.12.: ein Feld, auf dem immer nur einer laeuft, staut das Rennen): jedes Feld hat seinen eigenen sicheren Pfad und sein eigenes Wissen
        const z=ctx.zustand("O08",()=>({felder:Array.from({length:C.felder},(_,f)=>{ const zf=ctx.strom(null,"O08-pfad"+(f?"-"+f:"")); return {pfad:Array.from({length:C.reihen},()=>Math.min(C.spalten-1,Math.floor(zf()*C.spalten))),bekannt:[],lastIn:-1e9,lastOut:-1e9,reihFrei:[-1e9,-1e9,-1e9,-1e9]}; })}));
        for(let i=0;i<recs.length;i++){
          const r=recs[i], E=ctx.E(r,"O08"), nm=ctx.nervenMalus(r), zs=ctx.strom(r,"O08-rate"), b=ctx.basis("O08",E);
          // das Feld, auf dem er am fruehesten loskann (bei Gleichstand das mit dem kleinsten Index)
          const frueh=(F)=>Math.max(r.t,F.lastIn+C.lueckeS,F.reihFrei[0]+C.lueckeS-b/C.teilung,F.lastOut+C.lueckeS-b);
          let fi=0; for(let c=1;c<z.felder.length;c++)if(frueh(z.felder[c])<frueh(z.felder[fi])-1e-9)fi=c;
          const zz=z.felder[fi];
          const s0=Math.max(r.t,zz.lastIn+C.lueckeS);
          const fails=[]; let strafe=0, nerven=0;
          for(let k=0;k<C.reihen;k++){
            const kn=zz.bekannt.filter(q=>q.reihe===k&&q.t<=s0), weiss=kn.some(q=>q.ok), weg=new Set(kn.filter(q=>!q.ok).map(q=>q.col));
            let p; const pk=tkPoolKlemme(C.pBasis+C.pE*E-C.pNerven*nm,C.pMin,C.pMax);
            if(weiss)p=C.pWeiss; else if(weg.size>=C.spalten-1)p=1; else p=pk+(1-pk)*(weg.size/(C.spalten-weg.size));
            if(zs()>=p){ const kand=[]; for(let c=0;c<C.spalten;c++)if(c!==zz.pfad[k]&&!weg.has(c))kand.push(c); const col=kand[Math.floor(zs()*kand.length)%kand.length]; fails.push({reihe:k,col}); strafe+=C.fehlS; nerven-=C.fehlNerven; }
          }
          const dauer=b+strafe;
          let s=Math.max(s0,zz.lastOut+C.lueckeS-dauer);
          // eine Reihe ist einzeln besetzt: wer nachkommt, betritt Reihe k erst, wenn der Vorlaeufer sie verlassen hat (er steht dort sonst im Weg, auch beim Fehltritt)
          { let acc0=0; for(let k=0;k<C.reihen;k++){ const f0=fails.find(q=>q.reihe===k); s=Math.max(s,zz.reihFrei[k]+C.lueckeS-(b*(k+1)/C.teilung+acc0)); if(f0)acc0+=C.fehlS; } }
          zz.lastIn=s; zz.lastOut=s+dauer;
          const reihen=[]; let acc=0;
          for(let k=0;k<C.reihen;k++){
            const tK=s+b*(k+1)/C.teilung+acc, f=fails.find(q=>q.reihe===k);
            zz.reihFrei[k]=tK+(f?C.fehlS:0)+(k+1<C.reihen?b/C.teilung:0);   // Reihe k ist frei, wenn der Fuss auf Reihe k+1 steht (grob: Schrittzeit)
            if(f){ reihen.push({reihe:k,sicher:zz.pfad[k],fehl:{col:f.col,t:tK},ok:{col:zz.pfad[k],t:tK+C.fehlS}}); acc+=C.fehlS;
              zz.bekannt.push({reihe:k,col:f.col,ok:false,t:tK},{reihe:k,col:zz.pfad[k],ok:true,t:tK+C.fehlS});
              ctx.ereignis({t:tK,station:"O08",art:"platte_falsch",akteur:"O08",ziel:r.l.id}); }
            else{ reihen.push({reihe:k,sicher:zz.pfad[k],fehl:null,ok:{col:zz.pfad[k],t:tK}}); zz.bekannt.push({reihe:k,col:zz.pfad[k],ok:true,t:tK}); }
          }
          ctx.buche(r,"O08",{basis:b,strafe,wartet:s-r.t,versuche:1+fails.length,nerven,weg:fails.length?"Pfad, "+fails.length+" falsch":"Pfad sicher",
            info:{start:s,dauer,reihen,pfad:zz.pfad.slice(),feld:fi,gx:G.cx}});
        }
      }},

    // ---- O11 Gegenlauf-Band (Scheibe 4): 6 m Band gegen die Laufrichtung. Zeit aus dem Karteiblatt; wer wenig Ausdauer hat, ermuedet: rutscht in der Mitte 2,5 m zurueck und verliert `muede` Sekunden (bis 3 s).
    O11:{id:"O11",
      gruppe(ctx,recs){
        const C=TK_O11, z=ctx.zustand("O11",()=>({bahn:Array.from({length:C.bahnen},()=>({lastIn:-1e9,lastOut:-1e9}))}));
        for(let i=0;i<recs.length;i++){
          const r=recs[i], E=ctx.E(r,"O11"), Es=tkPoolEignung(r.werte,C.werteMuede), b=ctx.basis("O11",E);
          let muede=tkPoolKlemme(C.muedeMax*(C.muedeSchwelle-Es)/(C.muedeSchwelle-TK_NORM.min),0,C.muedeMax); if(muede<C.muedeEreignisS)muede=0;
          const dauer=b+muede;
          // zwei Laeufer nebeneinander (Bahnen 1,4 m auseinander): die Bahn, auf der der Laeufer zuerst starten darf
          const frueh=(q)=>Math.max(Math.max(r.t,q.lastIn+C.lueckeS),q.lastOut+C.lueckeS-dauer);
          let bn=0; for(let c=1;c<z.bahn.length;c++)if(frueh(z.bahn[c])<frueh(z.bahn[bn])-1e-9)bn=c;
          const q=z.bahn[bn], s=frueh(q); q.lastIn=s+(muede>0?C.slipAnteil*b+C.rueckS+muede:0); q.lastOut=s+dauer;   // wer zurueckrutscht, haelt die Bahn bis er wieder dort steht (sonst laeuft der Naechste durch ihn)
          const tSlip=s+C.slipAnteil*b;
          if(muede>0)ctx.ereignis({t:tSlip,station:"O11",art:"band_zurueck",akteur:"O11",ziel:r.l.id});
          ctx.buche(r,"O11",{basis:b,strafe:muede,wartet:s-r.t,versuche:1,nerven:0,weg:muede>0?"Band, ermuedet":"Band",info:{bahn:bn,start:s,dauer,muede,tSlip:muede>0?tSlip:null,rueckM:C.rueckM,rueckS:C.rueckS,bandBasis:b}});
        }
      }},

    // ---- O05 Schlammgrube (Scheibe 5): knietiefer Schlamm, drei Spuren nebeneinander, in jeder geht immer einer (Abstand zum Vordermann an Ein- und Ausgang mindestens `lueckeS`). Wer in eine Spur kommt, die ein Vorlaeufer
    //      dieser Welle schon getreten hat, spart `spurS` (Zeit nie unter `minBasisS`); er waehlt die Spur, in der er am fruehesten durch ist (Warten gegen Sparen). Kein Raus, nur Zeit.
    O05:{id:"O05",
      gruppe(ctx,recs){
        const C=TK_O05, z=ctx.zustand("O05",()=>({spur:Array.from({length:C.spuren},()=>({lastIn:-1e9,lastOut:-1e9,benutzt:0}))}));
        for(const r of recs){
          const E=ctx.E(r,"O05"), b0=ctx.basis("O05",E), dauerIn=(q)=>q.benutzt>0?Math.max(C.minBasisS,b0-C.spurS):b0;
          const start=(q)=>Math.max(r.t,q.lastIn+C.lueckeS,q.lastOut+C.lueckeS-dauerIn(q));
          let sp=0; for(let c=1;c<z.spur.length;c++)if(start(z.spur[c])+dauerIn(z.spur[c])<start(z.spur[sp])+dauerIn(z.spur[sp])-1e-9)sp=c;
          const q=z.spur[sp], s=start(q), d=dauerIn(q), spur=q.benutzt>0;
          q.lastIn=s; q.lastOut=s+d; q.benutzt++;
          ctx.buche(r,"O05",{basis:d,strafe:0,wartet:s-r.t,versuche:1,nerven:0,weg:spur?"Grube, in der Spur":"Grube",info:{spur,bahn:sp,start:s,dauer:d,basisOhneSpur:b0,tiefe:q.benutzt}});
        }
      }},

    // ---- O06 Raetseltor (Scheibe 5): drei Tore nebeneinander, an jedem tuftelt immer einer an den Scheiben (Dauer aus dem Karteiblatt); eine falsche Kombination kostet `sperreS` (Funken, -5 Nerven), hoechstens drei.
    //      Wer das Tor vor mir gerade geloest hat und noch dort steht (ich komme innerhalb `fensterS` nach seiner Loesung), kann mir die Loesung zufluestern: ich brauche dann nur `fluesterBasisS`, er wartet bis zum Fluestern (Helferpunkt).
    O06:{id:"O06",
      gruppe(ctx,recs){
        const C=TK_O06, z=ctx.zustand("O06",()=>({tor:Array.from({length:C.tore},()=>({tFrei:-1e9,letzter:null}))})), P=[], n=recs.length;
        const chN=(r)=>(tkPoolNorm(r.werte.charisma)-TK_NORM.min)/(TK_NORM.max-TK_NORM.min);
        recs.forEach((r,i)=>{
          const E=ctx.E(r,"O06"), nm=ctx.nervenMalus(r), zs=ctx.strom(r,"O06-fehl"), b=ctx.basis("O06",E);
          let f=0; for(let c=1;c<z.tor.length;c++)if(Math.max(r.t,z.tor[c].tFrei)<Math.max(r.t,z.tor[f].tFrei)-1e-9)f=c;
          const q=z.tor[f], s=Math.max(r.t,q.tFrei), H=q.letzter;
          let flues=null;
          if(H&&!H.gefluestert&&s-H.tLoes<=C.fensterS+1e-9){
            const zj=ctx.strom(r,"O06-hilfe-"+H.r.l.id), nutzen=0.7*H.r.l.pers.hilfe+0.25*chN(r)+0.2*ctx.lageHinten(i,n)-0.5+ctx.beziehung(H.r.l,r.l)+(zj()-0.5)*0.2;
            if(nutzen>0)flues=H;
          }
          let nF=0, d;
          if(flues)d=C.fluesterBasisS;
          else{ const pF=tkPoolKlemme(C.pFehl*(1-E)+C.pFehlNerven*nm,C.pFehlMin,C.pFehlMax); while(nF<C.fehlMax&&zs()<pF)nF++; d=b+nF*C.sperreS; }
          const tLoes=s+d-C.gehS, seg=(b-C.gehS)/(nF+1), fehl=[];
          for(let k=0;k<nF;k++){ const t=s+(k+1)*seg+k*C.sperreS; fehl.push(tkPoolRunde(t,3)); ctx.ereignis({t,station:"O06",art:"tor_falsch",akteur:"O06",ziel:r.l.id}); }
          const e={r,f,s,d,b,nF,fehl,tLoes,flues:flues?flues.r.l.id:null,gefluestert:false,hilfe:0,tAus:tLoes,tFlues:null};
          if(flues){
            e.tFlues=s+0.3; flues.gefluestert=true; flues.tAus=s+C.fluesterS; flues.hilfe=flues.tAus-flues.tLoes; flues.fuer=r.l.id; flues.r.helfer++;
            ctx.ereignis({t:e.tFlues,station:"O06",art:"zufluestern",akteur:flues.r.l.id,ziel:r.l.id,abstand_m:C.hoerM});
          }
          q.tFrei=tLoes+C.lueckeS; q.letzter=e; P.push(e);
        });
        for(const e of P)ctx.buche(e.r,"O06",{basis:e.flues?e.d:e.b,strafe:e.flues?0:e.nF*C.sperreS,wartet:e.s-e.r.t,hilfe:e.hilfe,versuche:1+e.nF,nerven:-C.fehlNerven*e.nF,
          weg:e.flues?"Tor, Loesung zugefluestert":(e.nF?"Tor, "+e.nF+" falsch":"Tor geloest"),
          info:{tor:e.f,start:e.s,dauer:e.d,tLoes:e.tLoes,fehl:e.fehl,flues:e.flues,tFlues:e.tFlues,fuer:e.fuer||null,tAus:e.tAus,gehS:C.gehS,hilfeS:e.hilfe}});
      }},

    // ---- O07 Torwaechter (Scheibe 5): zwei Tore mit je einem Waechter, je Tor immer nur einer im Gespraech (Charisma, Dauer aus dem Karteiblatt). Gunst: er geht durch; sonst zu frech: Hieb (3 s zurueck, -8 Nerven).
    //      Bluff: der Vordermann lenkt den Waechter ab, der Hintermann (kommt hoechstens `fensterS` nach dem Start des Vordermanns) schluepft vorbei (Helferpunkt fuer den Bluffer); misslingt der Bluff, bekommen beide den Hieb.
    O07:{id:"O07",
      gruppe(ctx,recs){
        const C=TK_O07, z=ctx.zustand("O07",()=>({tor:Array.from({length:C.tore},()=>({tFrei:-1e9}))})), offen=recs.slice(), n=recs.length, rang=new Map(recs.map((r,i)=>[r,i]));
        const chN=(r)=>(tkPoolNorm(r.werte.charisma)-TK_NORM.min)/(TK_NORM.max-TK_NORM.min);
        while(offen.length){
          const r=offen.shift(), E=ctx.E(r,"O07"), nm=ctx.nervenMalus(r), zs=ctx.strom(r,"O07-wahl"), b=ctx.basis("O07",E);
          let f=0; for(let c=1;c<z.tor.length;c++)if(Math.max(r.t,z.tor[c].tFrei)<Math.max(r.t,z.tor[f].tFrei)-1e-9)f=c;
          const q=z.tor[f], s=Math.max(r.t,q.tFrei);
          let H=null; const h=offen[0];
          if(h&&h.t<=s+C.fensterS){
            const zj=ctx.strom(r,"O07-bluff-"+h.l.id), nutzen=0.7*r.l.pers.hilfe+0.25*chN(h)+0.2*ctx.lageHinten(rang.get(r),n)-0.5+ctx.beziehung(r.l,h.l)+(zj()-0.5)*0.2;
            if(nutzen>0)H=offen.shift();
          }
          if(H){
            const Eb=tkPoolEignung(r.werte,C.bluffWerte), pB=tkPoolKlemme(C.pBluff.basis+C.pBluff.E*Eb-nm,C.pBluff.min,C.pBluff.max), ok=zs()<pB;
            const tSl=Math.max(s+C.schluepfStartS,H.t), dR0=Math.max(C.bluffS,tSl+C.schluepfS+C.lueckeS-s), tHieb=s+1.4;
            ctx.ereignis({t:Math.max(s+0.7,Math.min(H.t+0.05,s+1.3)),station:"O07",art:"bluff",akteur:r.l.id,ziel:H.l.id,abstand_m:C.abstandM}); r.helfer++;
            if(ok){
              ctx.buche(r,"O07",{basis:0,strafe:0,wartet:s-r.t,hilfe:dR0,versuche:1,nerven:0,weg:"Bluff, Hintermann kommt durch",info:{tor:f,rolle:"bluffer",art:"bluff",start:s,partner:H.l.id,tSl,dauer:dR0,tBis:s+dR0,gehS:C.gehS}});
              ctx.buche(H,"O07",{basis:C.schluepfS,strafe:0,wartet:tSl-H.t,hilfe:0,versuche:1,nerven:0,weg:"schluepft durch",info:{tor:f,rolle:"schluepfer",art:"bluff",start:tSl,partner:r.l.id,tSl,dauer:C.schluepfS,tBis:tSl+C.schluepfS,gehS:C.gehS}});
              q.tFrei=s+dR0+C.lueckeS;
            }else{
              const dR=dR0+C.hiebS;
              ctx.ereignis({t:tHieb,station:"O07",art:"bluff_auf",akteur:"O07",ziel:r.l.id});
              ctx.ereignis({t:tHieb+0.1,station:"O07",art:"hieb",akteur:"O07",ziel:r.l.id}); ctx.ereignis({t:tHieb+0.5,station:"O07",art:"hieb",akteur:"O07",ziel:H.l.id});
              ctx.buche(r,"O07",{basis:0,strafe:C.hiebS,wartet:s-r.t,hilfe:dR0,versuche:2,nerven:-C.hiebNerven,weg:"Bluff fliegt auf, Hieb",info:{tor:f,rolle:"bluffer",art:"bluff_auf",start:s,partner:H.l.id,tSl,tHieb:tHieb+0.1,dauer:dR,tBis:s+dR,gehS:C.gehS}});
              ctx.buche(H,"O07",{basis:C.schluepfS,strafe:C.hiebS,wartet:tSl-H.t,hilfe:0,versuche:2,nerven:-C.hiebNerven,weg:"Bluff fliegt auf, Hieb",info:{tor:f,rolle:"schluepfer",art:"bluff_auf",start:tSl,partner:r.l.id,tSl,tHieb:tHieb+0.5,dauer:C.schluepfS+C.hiebS,tBis:tSl+C.schluepfS+C.hiebS,gehS:C.gehS}});
              q.tFrei=s+dR+C.lueckeS;
            }
            continue;
          }
          const pG=tkPoolKlemme(C.pGunst.basis+C.pGunst.E*E-nm,C.pGunst.min,C.pGunst.max), gunst=zs()<pG, d=b+(gunst?0:C.hiebS), tHieb=s+Math.max(0.8,(b-C.gehS)*0.7);
          if(!gunst)ctx.ereignis({t:tHieb,station:"O07",art:"hieb",akteur:"O07",ziel:r.l.id});
          ctx.buche(r,"O07",{basis:b,strafe:gunst?0:C.hiebS,wartet:s-r.t,versuche:gunst?1:2,nerven:gunst?0:-C.hiebNerven,weg:gunst?"Gunst, geht durch":"zu frech, Hieb",
            info:{tor:f,rolle:"normal",art:gunst?"gunst":"hieb",start:s,tHieb:gunst?null:tHieb,dauer:d,tBis:s+d,gehS:C.gehS}});
          q.tFrei=s+d-C.gehS+C.lueckeS;
        }
      }}
  };

  // ---------- eine Welle rechnen ----------
  // Ereignisarten zwischen zwei Laeufern: Absicht fuer den Grund im Einblender und Art in der Beziehungs-Tabelle (lib/beziehungen/begegnungen.ts)
  const TK_SOZ_GEWICHT=0.5;   // Takeshi entscheidet ueber enge Schwellen (0,5 mit Rauschen ±0,1): halbes Beziehungs-Gewicht, sonst wird aus der Neigung eine Regel
  const TK_SOZIAL_ART=Object.freeze({raeuberleiter:{absicht:"helfen",art:"hilfe"}, zufluestern:{absicht:"helfen",art:"hilfe"}, bluff:{absicht:"helfen",art:"hilfe"},
    schubs:{absicht:"angreifen",art:"raus"}, leiter_umgestossen:{absicht:"angreifen",art:"raus"}, seil_gekappt:{absicht:"angreifen",art:"gekappt"}});
  function tkPoolWelleRechnen(w,kurs,saat,opt){
    const K=tkPoolKursNormal(kurs), zustaende={}, ereignisse=[];
    const recs=w.laeufer.map((l,i)=>({l,werte:(opt.ohneForm&&l.werteRein)?l.werteRein:l.werte,t:0,nerven:TK_ABLAUF.nervenStart,helfer:0,gelb:0,getroffen:0,
      stationen:[],wege:[],startVerzug:0,idx:i}));
    const ctx={
      welle:w.id, saat,
      strom:(r,key)=>tkPoolStrom(saat,w.id,r?r.l.id:"-",key),
      E:(r,id)=>{ r.eCache=r.eCache||{}; return r.eCache[id]!=null?r.eCache[id]:(r.eCache[id]=tkPoolStationE(r.werte,id)); },
      basis:(id,E)=>tkPoolBasisZeit(id,E),
      lageHinten:(i,n)=>n>1?i/(n-1):0.5,
      nervenMalus:(r)=>TK_ABLAUF.nervenMalus*(1-r.nerven/TK_ABLAUF.nervenStart),
      beziehung:(a,b)=>opt.beziehung?opt.beziehung(a,b):(opt.sozial&&b?TK_SOZ_GEWICHT*sozNeigung(sozWertVon(a,b.name),"helfen"):0),   // Sozial-Baustein (20-05): a hilft b eher (Freund) bzw. weniger (Rivale)
      angriff:(a,b)=>opt.sozial?TK_SOZ_GEWICHT*sozNeigung(sozWertVon(a,b.name),"angreifen"):0,   // a geht b eher an (Rivale) bzw. weniger (Freund)
      zustand:(id,neu)=>zustaende[id]||(zustaende[id]=neu()),
      ereignis:(e)=>{ e.t=tkPoolRunde(e.t,3); e.welle=w.id; ereignisse.push(e); },
      buche:(r,id,b)=>{
        const basis=b.basis||0, strafe=b.strafe||0, wartet=b.wartet||0, hilfe=b.hilfe||0, von=r.t, bis=von+basis+strafe+wartet+hilfe;
        r.stationen.push({id,von,bis,basis,strafe,wartet,hilfe,versuche:b.versuche||1,nerven:b.nerven||0,weg:b.weg||"",ereignisse:[],info:b.info||null});
        r.nerven=Math.max(TK_ABLAUF.nervenMin,r.nerven+(b.nerven||0)); r.t=bis;
      }
    };
    // Startverzug (Reaktion am Startschuss) je Laeufer aus der Saat, dann die Wegstuecke und Stationen der Reihe nach
    for(const r of recs){ r.startVerzug=ctx.strom(r,"start")()*TK_ABLAUF.startReaktionS; r.t=r.startVerzug; r.wegGesamt=tkPoolWegGesamt(r.werte,K.wegFaktor); }
    for(let s=0;s<=K.folge.length;s++){
      for(const r of recs){ const dt=r.wegGesamt*K.wegAnteile[s]; r.wege.push({von:r.t,bis:r.t+dt}); r.t+=dt; }
      if(opt.begegnung)opt.begegnung(ctx,recs,s,ereignisse);   // Stoeren und Streit (63-13), nur unter dem Stempel
      if(s===K.folge.length)break;
      const regel=TK_STATION_REGELN[K.folge[s].id];
      const reihe=recs.slice().sort((a,b)=>(a.t-b.t)||(a.idx-b.idx));
      regel.gruppe(ctx,reihe);
    }
    // Ereignisse den Laeufer-Stationen zuordnen (Akteur und Ziel)
    const byId=new Map(recs.map(r=>[r.l.id,r]));
    // Sozial-Baustein: Ereignisse zwischen Freunden/Rivalen tragen den Wert (Sicht des Akteurs, sonst die des Ziels) fuer den Einblender -- nur Anzeige
    if(opt.sozial)for(const e of ereignisse){ const a=byId.get(e.akteur), b=byId.get(e.ziel); if(!a||!b||!TK_SOZIAL_ART[e.art])continue; const w=sozWertVon(a.l,b.l.name)||sozWertVon(b.l,a.l.name); if(sozPosten(w))e.soz=w; }
    ereignisse.sort((a,b)=>a.t-b.t);
    for(const e of ereignisse)for(const id of [e.akteur,e.ziel]){ const r=byId.get(id); if(!r)continue; const st=r.stationen.find(x=>x.id===e.station); if(st&&!st.ereignisse.includes(e))st.ereignisse.push(e); }
    return {recs,ereignisse,zustaende};
  }

  // Gruppen aus je hoechstens vier Teams (gleichmaessig verteilt), Wellen = je zwei Slots (Slot 1+2, 3+4, 5+6; ungerades k: letzte Welle ein Laeufer je Team)
  function tkPoolWellenPlan(laeufer,teams,k){
    const T=teams&&teams.length?teams.slice():[...new Set(laeufer.map(l=>l.team))];
    const g=Math.max(1,Math.ceil(T.length/TK_ABLAUF.gruppeTeams)), basis=Math.floor(T.length/g), extra=T.length%g, gruppen=[];
    for(let i=0,p=0;i<g;i++){ const n=basis+(i<extra?1:0); gruppen.push(T.slice(p,p+n)); p+=n; }
    const kk=k||Math.max(1,...laeufer.map(l=>l.slot||1)), nw=Math.ceil(kk/2), wellen=[];
    gruppen.forEach((gt,gi)=>{ for(let wi=1;wi<=nw;wi++){
      const mitglieder=[];
      for(const t of gt)for(const l of laeufer.filter(x=>x.team===t&&Math.ceil((x.slot||1)/2)===wi&&(x.slot||1)<=kk).sort((a,b)=>(a.slot||0)-(b.slot||0)))mitglieder.push(l);
      if(mitglieder.length)wellen.push({id:"G"+(gi+1)+"-W"+wi,gruppe:gi+1,nr:wi,teams:gt,laeufer:mitglieder});
    } });
    return {gruppen,wellen};
  }

  // Der Einstieg. laeufer: [{id,team,slot,name,werte,werteRein?,pers}], teams (optional, sonst aus den Laeufern), k, kurs, saat, ohneForm (reine Eignung), beziehung(a,b)
  function tkPoolRennen(o){
    o=o||{}; const saat=o.saat==null?1:o.saat, laeufer=o.laeufer||[];
    const plan=tkPoolWellenPlan(laeufer,o.teams,o.k), K=tkPoolKursNormal(o.kurs);
    const probleme=tkPoolKursPruefen(o.kurs);
    if(probleme.length)return {ok:false,probleme,wellen:[],laeufer:{},ereignisse:[],gesamtDauer:0};
    const ausL={}, ausW=[], alleE=[], endeJeGruppe={};
    for(const w of plan.wellen){
      const e=tkPoolWelleRechnen(w,o.kurs,saat,o);
      const start=endeJeGruppe[w.gruppe]!=null?endeJeGruppe[w.gruppe]+TK_ABLAUF.wellenPauseS:0;
      const reihe=e.recs.slice().sort((a,b)=>(a.t-b.t)||(a.idx-b.idx));
      const foto=[];
      reihe.forEach((r,i)=>{ r.platz=i+1; if(i>0&&r.t-reihe[i-1].t<TK_ABLAUF.fotofinishS){ foto.push([reihe[i-1].l.id,r.l.id,tkPoolRunde(r.t-reihe[i-1].t,3)]); r.foto=reihe[i-1].foto=true; } });
      const dauer=reihe.length?reihe[reihe.length-1].t:0; endeJeGruppe[w.gruppe]=start+dauer;
      for(const r of e.recs){
        const st=r.stationen.map(s=>({...s,von:tkPoolRunde(s.von),bis:tkPoolRunde(s.bis),basis:tkPoolRunde(s.basis),strafe:tkPoolRunde(s.strafe),wartet:tkPoolRunde(s.wartet),hilfe:tkPoolRunde(s.hilfe)}));
        ausL[r.l.id]={id:r.l.id,name:r.l.name,team:r.l.team,slot:r.l.slot,welle:w.id,zielzeit:r.t,platz:r.platz,fotofinish:!!r.foto,startVerzug:r.startVerzug,
          stationen:r.stationen,wege:r.wege.map(x=>x.szene?{von:x.von,bis:x.bis,szene:x.szene}:{von:x.von,bis:x.bis}),...(r.dsGut?{dsGut:r.dsGut}:{}),nerven:r.nerven,helferPunkte:r.helfer,gefegt:r.gefegt||0,
          geschubst:e.ereignisse.filter(x=>x.art==="schubs"&&x.ziel===r.l.id).length,getroffen:r.getroffen,gelb:r.gelb};
      }
      ausW.push({id:w.id,gruppe:w.gruppe,nr:w.nr,teams:w.teams,laeufer:w.laeufer.map(l=>l.id),start:tkPoolRunde(start),dauer:tkPoolRunde(dauer),ende:tkPoolRunde(start+dauer),
        platzFolge:reihe.map(r=>r.l.id),fotofinish:foto,
        kanone:(e.zustaende.O02?e.zustaende.O02.schuesse:[]),tueren:(e.zustaende.O03?e.zustaende.O03.tueren:null),ereignisse:null});
      alleE.push(...e.ereignisse);
    }
    ausW.forEach((w,i)=>{ w.ereignisse=alleE.filter(x=>x.welle===w.id); });
    const gesamt=Math.max(0,...Object.values(endeJeGruppe));
    return {ok:true,fassung:TK_POOL_FASSUNG,saat,k:o.k||null,wellen:ausW,laeufer:ausL,ereignisse:alleE,gesamtDauer:tkPoolRunde(gesamt),kurs:K.folge.map(e=>e.id)};
  }

  // Buchhaltung und Grundregeln nachrechnen (gibt eine Liste von Abweichungen zurueck; leer = in Ordnung)
  function tkPoolPruefen(erg){
    const p=[];
    for(const id in erg.laeufer){
      const l=erg.laeufer[id]; let summe=l.startVerzug;
      for(const w of l.wege)summe+=w.bis-w.von;
      for(const s of l.stationen){
        const d=s.bis-s.von; summe+=d;
        if(Math.abs(d-(s.basis+s.strafe+s.wartet+s.hilfe))>1e-6)p.push(id+" "+s.id+": Dauer != basis+strafe+wartet+hilfe");
        if(s.versuche<1||s.versuche>TK_ABLAUF.versucheMax-1)p.push(id+" "+s.id+": Versuche "+s.versuche);
      }
      if(Math.abs(summe-l.zielzeit)>1e-6)p.push(id+": Zielzeit != Summe");
      if(!(l.zielzeit>0))p.push(id+": kein Ziel");
    }
    for(const w of erg.wellen){ const pl=w.platzFolge.map(i=>erg.laeufer[i].platz); if(pl.some((x,i)=>x!==i+1))p.push(w.id+": Plaetze mit Luecke"); }
    return p;
  }

  // ---------- Adapter: echte Engine-Spieler (SQUAD/OPP/echterKader) -> Eingabe ----------
  // werte = mit Form/Moral/Formkarten ueber die vorhandene Eignungs-Kette (gehoben + breitPunkteVon, wie in bauSpurt), werteRein = Rohwerte (Abnahme-Sicht, `ohneForm`).
  // Neigungen aus der Persoenlichkeit (leitePers/persOf) ueber das Kontaktprofil (kb, ha, di, aw) und PERS (form, selb), alle 0..1:
  //   mut = (kb + (100-selb))/200, geduld = (aw + selb + di)/300, hilfe = 0,5 form + 0,3 schutz + 0,2 di, fairness = di/100, aggression = (kb + ha + (100-di))/300.
  function tkPoolNeigungen(p){
    const key=(typeof persOf!=="undefined"&&persOf[p.n])||leitePers(p).key, kp=kontaktProfil(p,key), P=PERS[key]||PERS.duellant;
    return {key,mut:(kp.kb+(100-P.selb))/200,geduld:(kp.aw+P.selb+kp.di)/300,hilfe:0.5*P.form/100+0.3*(kp.schutz?1:0)+0.2*kp.di/100,fairness:kp.di/100,aggression:(kp.kb+kp.ha+(100-kp.di))/300};
  }
  function tkPoolLaeufer(p,opt){
    opt=opt||{}; const d="takeshis-castle", roh=p.a||{}, pick=(a)=>{ const o={}; for(const k of TK_POOL_WERTE)o[k]=a[k]!=null?+a[k]:0; return o; };
    let mit=roh;
    try{ mit=mitAufschlag(gehoben(p),breitPunkteVon(p,d),betroffeneAttribute(null,d,false),d); }catch(e){ mit=roh; }
    return {id:opt.id!=null?opt.id:p.n,name:p.n,team:opt.team,slot:opt.slot,werte:pick(mit),werteRein:pick(roh),pers:tkPoolNeigungen(p),...(p.bz?{bz:p.bz}:{})};
  }
  function tkPoolSpielerVon(u){
    if(u&&u.a)return u;
    const liste=[].concat(typeof SQUAD!=="undefined"?SQUAD:[],typeof OPP!=="undefined"?OPP:[]);
    return liste.find(x=>x.n===(u&&u.n))||null;
  }
  // Standardkader fuer Sonden und Tests: nTeams Teams mit je k Laeufern, reihum aus SQUAD/OPP (Namen mit Teamnummer, damit sie eindeutig sind)
  function tkPoolKader(nTeams,k,opt){
    const quelle=[].concat(SQUAD,OPP).filter(x=>x&&x.a), res=[];
    for(let t=0;t<nTeams;t++)for(let s=1;s<=k;s++){ const p=quelle[(t*k+s-1)%quelle.length];
      res.push(tkPoolLaeufer(p,{id:"T"+(t+1)+"-"+s+" "+p.n,team:"T"+(t+1),slot:s,...(opt||{})})); }
    return res;
  }
  // Stempel-Leser (noch nichts angeschlossen): "pool" = neue Mechanik; Standard/alt = heutiger Kurs. Muster takeshiKursWaehlen (63-01).
  function tkPoolAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.takeshiPool; return f==="pool"; }

  function tkPoolKarte(){
    const E=(id)=>({id,werte:tkPoolHind(id).werte});
    const ids=Object.keys(TK_STATION_REGELN), allePw=ids.some(i=>{ const w=tkPoolHind(i).werte; return w.power||w.spirit; });
    return {fassung:TK_POOL_FASSUNG,norm:TK_NORM,weg:TK_WEG,ablauf:TK_ABLAUF,o01:TK_O01,o02:TK_O02,o03:TK_O03,o04:TK_O04,kurs:TK_KURS_STANDARD,wegAnteile:TK_WEG_ANTEILE,
      stationen:ids.map(E),kursProbleme:tkPoolKursPruefen(),powerSpiritAnteil:allePw,stempel:tkPoolAn()};
  }
  function sondenTkPool(){ return {
    tkPoolRennen:(o)=>{ o=o||{}; const k=o.k||6, laeufer=o.laeufer||tkPoolKader(o.teamsN||4,k,{});
      const erg=tkPoolRennen({...o,laeufer,k}); erg.probleme=tkPoolPruefen(erg); return erg; },
    tkPoolKarte:()=>tkPoolKarte(),
  }; }
