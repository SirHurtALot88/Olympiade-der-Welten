  // <hash-aus> KERN-REGIE (TDM-Benchmark P5, 13.12.): reine Anzeige, kein rr(), kein Schreibzugriff auf Spieler- oder Laeuferobjekte; zaehlt nicht zum Motor-Hash.
  // ==================== KERN-REGIE: DER KAMERAMANN ALS REINE FUNKTION (Konzept iso-alle-20-konzept-12-12.md 1.8, tdm-benchmark Abschnitt 3 "Regie") ====================
  // EINE Funktion, die nichts ueber TDM weiss: Ereignisse (mit Wichtigkeit, Etiketten, Ort, Zeit) + Uhr + bisheriger Zustand -> neuer Zustand mit der Einstellung der
  // Kamera, der Ansage vor dem Schnitt und dem Inhalt des kleinen Fensters. Mini-DM und Battlefield nutzen sie spaeter mit ihrem eigenen Ereignisstrom; die Anbindung an
  // TDM steht in 82-04. Alle Zeiten sind Sekunden EINER Uhr (hier: Zuschauersekunden bei Tempo 1), alle Orte Bodenmeter (gx, gy).
  //
  // SCHNITTREGELN (verbindlich, je Regel ein Test in tests/arena-regie.test.ts):
  //  1. PRIORITAET: das wichtigste Ereignis im Vorlauf gewinnt (Wichtigkeit 1 bis 10); bei Gleichstand Verletzung, Entscheidung, Kontakt mit Folgen, Fuehrungswechsel,
  //     Revanche, Rest (REGIE_ETIKETT_RANG), danach das frueheste.
  //  2. VOR DEM EREIGNIS DA SEIN: der Schnitt liegt mindestens `vorlaufSek` (0,5 s) vor dem Ereignis. Das geht, weil die Simulation vorausgerechnet ist.
  //  3. ANSAGE: eine Sekunde vor jedem harten Schnitt steht im Regie-Feld, wohin und warum ("in 1,0 s: Schnitt -> rechte Flanke, weil ...").
  //  4. MINDESTDAUER: eine Einstellung steht mindestens 2 s, zwischen zwei harten Schnitten liegen mindestens 3 s. Liegt das Ziel im selben Ausschnitt
  //     (gleiche Naehe, nah genug), faehrt die Kamera, statt zu schneiden.
  //  5. ZWEITES EREIGNIS kommt in das kleine Fenster, nie als hektischer Gegenschnitt (das Fenster wechselt auch erst nach 2 s).
  //  6. KNAPPES ENDE: bleibt die Totale, kein Schnitt vor der Entscheidung (`ende.knapp`, vom Aufrufer bestimmt).
  //  7. BEGRUENDUNG: jede Einstellung nennt ihren Grund.
  //  8. DREI NAEHEN, ganze Faktoren: weit (Totale, 1), mittel (2), nah (3); der Zoom springt, nur Fahrten sind stufenlos.
  //  9. KEINE ZEITLUPE: die Uhr laeuft in echter Geschwindigkeit; die Regie kennt keine Dehnung.
  // 10. FREIER MODUS: die Kamera folgt dem Klick (Figur oder Karte); die Regie rechnet weiter und meldet sich im kleinen Fenster.
  // 11. HALT (T5, 20.12., nur wenn das Ereignis `haltSek` mitbringt): die Einstellung bleibt bis Ereignis + haltSek stehen (kein Gegenschnitt, keine Fahrt weg), danach zurueck zur Totale, wenn nichts Neues kommt.
  // 12. AKTEUR UND ZIEL ZUSAMMEN IM BILD (T5, nur wenn `ort.spanne` da ist, Bodenmeter zwischen den beiden): die Naehe wird so weit zurueckgenommen, bis beide ins Bild passen (nah, mittel, sonst Totale).
  const REGIE_REGELN=Object.freeze({
    ansageSek:1.0, vorlaufSek:0.5, minEinstellungSek:2.0, minSchnittAbstandSek:3.0,
    horizontSek:4.5,      // so weit schaut die Regie voraus; innerhalb dieses Fensters gewinnt das wichtigste Ereignis
    vorgriffSek:0.3,      // Spielraum, damit auch grobe Bildschritte (hohes Tempo) die Ansage nicht verpassen
    schwelleSchnitt:4,    // ab dieser Wichtigkeit lohnt eine andere Einstellung (darunter bleibt es bei der Totale)
    naheAb:7,             // ab dieser Wichtigkeit Nahaufnahme, darunter (ab der Schwelle) mittel
    ruheSek:3.0,          // so lange nichts Wichtiges laeuft, bevor die Kamera zur Totale zurueckkehrt
    fahrtAnteil:0.8,      // Ziel innerhalb dieses Anteils der Sichtweite derselben Naehe: Fahrt statt Schnitt
    fensterSchwelle:3, fensterMinSek:2.0, fensterVorSek:2.5, fensterNachSek:1.5,
    haltRueckSek:1.5      // HALT (T5, 20.12.): Ereignisse mit `haltSek` (TDM: Ausschaltung, Schwachstellen-Treffer) halten die Einstellung bis Ereignis + haltSek; danach geht es ohne die 3 s Ruhe zurueck zur Totale
  });
  const REGIE_NAEHEN=Object.freeze({
    weit:Object.freeze({id:"weit",name:"Totale",zoom:1}),
    mittel:Object.freeze({id:"mittel",name:"Mittel",zoom:2}),
    nah:Object.freeze({id:"nah",name:"Nahaufnahme",zoom:3})
  });
  // Rang bei gleicher Wichtigkeit: kleiner = vorrangig, alles Unbekannte ist 5 ("Rest").
  const REGIE_ETIKETT_RANG=Object.freeze({verletzung:0,"seite-raus":1,"letzter-gegner":1,entscheidung:1,ko:2,foul:2,sturz:2,comeback:3,fuehrung:3,revanche:4});
  function regieEtikettRang(et){
    let r=5;
    if(Array.isArray(et))for(const w of et){ const q=REGIE_ETIKETT_RANG[w]; if(q!=null&&q<r)r=q; }
    return r;
  }
  // Sortierfunktion: das Vorrangige zuerst.
  function regieVorrang(a,b){
    return (b.wichtigkeit-a.wichtigkeit)||(regieEtikettRang(a.etiketten)-regieEtikettRang(b.etiketten))||(a.zeit-b.zeit)||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
  }
  // Welche Naehe ein Ereignis verdient (nur ab der Schnitt-Schwelle sinnvoll).
  function regieNaeheFuer(w){ return w>=REGIE_REGELN.naheAb?"nah":w>=REGIE_REGELN.schwelleSchnitt?"mittel":"weit"; }
  // Die Naehe EINES Ereignisses: aus der Wichtigkeit (oder `naheMin` des Ereignisses, wenn es mehr verlangt), dann zurueckgenommen, bis Akteur und Ziel (`ort.spanne`) beide ins Bild passen.
  function regieNaeheEreignis(ev,sicht){
    let n=regieNaeheFuer(ev.wichtigkeit);
    if(ev.naheMin&&REGIE_NAEHEN[ev.naheMin]&&REGIE_NAEHEN[ev.naheMin].zoom>REGIE_NAEHEN[n].zoom)n=ev.naheMin;
    const sp=ev.ort&&ev.ort.spanne;
    if(sp!=null&&Number.isFinite(sp)){
      while(n!=="weit"&&sp/2>((sicht&&sicht[n])||0)*REGIE_REGELN.fahrtAnteil)n=n==="nah"?"mittel":"weit";
    }
    return n;
  }
  function regieZeitText(s){ return (Math.round(Math.max(0,s)*10)/10).toFixed(1).replace(".",","); }
  function regieAbstand(a,b){ return (a&&b)?Math.hypot((a.gx||0)-(b.gx||0),(a.gy||0)-(b.gy||0)):1e9; }

  // Anfangszustand einer Szene (neues Gefecht, Zwischenstand): Totale, nichts geplant. `uhr` ist der Beginn der Szene.
  function regieNeu(uhr){
    const u=Number.isFinite(uhr)?uhr:0;
    return {
      aktuell:{naehe:"weit",ziel:null,text:"Lage im Überblick",grund:"die Lage im Überblick bleibt",ortName:"Totale",etiketten:[],wichtigkeit:0,ereignisId:null,seit:u,art:"start"},
      letzterHart:-1e9, geplant:null, fenster:null, kamera:null, ansage:null, uhr:u
    };
  }

  // DER SCHRITT. `z` ist der Zustand von vorher (wird nie veraendert), `e`:
  //   uhr        jetzt (Sekunden)
  //   ereignisse [{id, zeit, ort:{gx,gy,figuren?}, wichtigkeit 1..10, etiketten:[...], text:"Hauptsatz", grund:"Nebensatz nach weil", ortName:"..."}] (Vergangenes der letzten Sekunden und Kommendes im Horizont)
  //   sicht      {mittel:m, nah:m} Bodenmeter, innerhalb derer ein Ziel im selben Bild liegt (fuer "Fahrt statt Schnitt")
  //   ende       {knapp:bool, voraus:bool}   knappes Ende: Totale halten, kein Schnitt vor der Entscheidung; `voraus`: es wird gleich knapp, dann beginnt kein Schnitt mehr auf ein Ereignis
  //   frei       null oder {gx,gy,figuren?,naehe?,grund?}  freier Modus: die Kamera folgt dem Klick
  // Rueckgabe: neuer Zustand {aktuell, letzterHart, geplant, fenster, kamera, ansage, uhr}. `aktuell` ist die Einstellung der Regie, `kamera` das, was wirklich gezeigt wird
  // (im freien Modus das Klickziel), `ansage` null oder {inSek, text, naehe, ziel}.
  function regieSchritt(z,e){
    const R=REGIE_REGELN, uhr=e.uhr, evs=e.ereignisse||[], sicht=e.sicht||{mittel:6,nah:4};
    const knapp=!!(e.ende&&e.ende.knapp), bald=knapp||!!(e.ende&&e.ende.voraus);   // knapp: jetzt; voraus: wird es innerhalb der naechsten Sekunden
    let aktuell=z.aktuell, geplant=z.geplant, letzterHart=z.letzterHart;
    const sichtVon=(n)=>sicht[n]||0;

    // 1) Wird das Ende knapp, waehrend ein Schnitt auf ein Ereignis angesagt ist, wird er zurueckgenommen (Regel 6; der Ruecksprung zur Totale bleibt).
    if(geplant&&knapp&&geplant.naehe!=="weit")geplant=null;
    // Ein angesagter Schnitt wird ausgefuehrt, sobald seine Zeit da ist (Zeitpunkt des Schnitts = angesagte Zeit, nicht der Bildschritt).
    if(geplant&&uhr>=geplant.cutZeit-1e-9){
      aktuell={naehe:geplant.naehe,ziel:geplant.ziel,text:geplant.text,grund:geplant.grund,ortName:geplant.ortName,etiketten:geplant.etiketten,wichtigkeit:geplant.wichtigkeit,ereignisId:geplant.ereignisId,seit:geplant.cutZeit,art:"schnitt",haltBis:geplant.haltBis||0};
      letzterHart=geplant.cutZeit; geplant=null;
    }

    // 2) Neue Einstellung planen (nur wenn gerade nichts angesagt ist).
    if(!geplant){
      const fruehestSchnitt=Math.max(aktuell.seit+R.minEinstellungSek,letzterHart+R.minSchnittAbstandSek,aktuell.haltBis||0);   // Regel 11: Halt
      if(uhr>=fruehestSchnitt-R.ansageSek-1e-9){
        const cutMin=uhr+R.ansageSek;
        const planWeit=(text,grund)=>({angesagtSeit:uhr,cutZeit:cutMin,naehe:"weit",ziel:null,text,grund,ortName:"Totale",etiketten:[],wichtigkeit:0,ereignisId:null});
        if(knapp){
          if(aktuell.naehe!=="weit")geplant=planWeit("Das Ende ist knapp: die Totale bleibt bis zur Entscheidung","das Ende knapp ist und die Totale bis zur Entscheidung bleibt");
        }else if(!bald){
          // Kandidaten: wichtig genug, noch vor uns (die Kamera muss `vorlaufSek` vorher da sein), im Horizont.
          const kand=evs.filter(ev=>ev.wichtigkeit>=R.schwelleSchnitt&&ev.zeit>=cutMin+R.vorlaufSek-0.05&&ev.zeit<=uhr+R.horizontSek).sort(regieVorrang);
          // Was die laufende Einstellung schon zeigt (gleiche oder naehere Einstellung, im Bild), braucht keinen Schnitt.
          const gedeckt=(ev)=>aktuell.naehe!=="weit"&&REGIE_NAEHEN[aktuell.naehe].zoom>=REGIE_NAEHEN[regieNaeheEreignis(ev,sicht)].zoom&&regieAbstand(ev.ort,aktuell.ziel)<=sichtVon(aktuell.naehe)*R.fahrtAnteil;
          const best=kand.find(ev=>!gedeckt(ev));
          if(best){
            // Faellig, wenn die Ansage jetzt beginnen muss, damit Schnitt und Vorlauf noch vor dem Ereignis liegen.
            if(uhr+R.ansageSek+R.vorlaufSek+R.vorgriffSek>=best.zeit-1e-9){
              const naehe=regieNaeheEreignis(best,sicht);
              const plan={angesagtSeit:uhr,cutZeit:cutMin,naehe,ziel:best.ort,text:best.text||best.grund||"wichtigstes Geschehen",grund:best.grund||"wichtigstes Geschehen",ortName:best.ortName||"",etiketten:best.etiketten||[],wichtigkeit:best.wichtigkeit,ereignisId:best.id,haltBis:best.haltSek>0?best.zeit+best.haltSek:0};
              const fahrt=naehe!=="weit"&&naehe===aktuell.naehe&&regieAbstand(best.ort,aktuell.ziel)<=sichtVon(naehe)*R.fahrtAnteil*1.6&&uhr>=aktuell.seit+R.minEinstellungSek&&uhr>=(aktuell.haltBis||0)-1e-9;   // Regel 11: keine Fahrt weg, solange der Halt laeuft
              if(fahrt){
                // Gleiche Naehe, nahes Ziel: die Kamera faehrt, kein harter Schnitt, keine Ansage.
                aktuell={naehe,ziel:plan.ziel,text:plan.text,grund:plan.grund,ortName:plan.ortName,etiketten:plan.etiketten,wichtigkeit:plan.wichtigkeit,ereignisId:plan.ereignisId,seit:uhr,art:"fahrt",haltBis:plan.haltBis};
              }else geplant=plan;
            }
          }else if(aktuell.naehe!=="weit"){
            // Zurueck zur Totale, wenn eine Weile nichts Wichtiges lief und nichts Wichtiges kommt.
            let letztes=-1e9; for(const ev of evs)if(ev.wichtigkeit>=R.schwelleSchnitt&&ev.zeit<=uhr&&ev.zeit>letztes)letztes=ev.zeit;
            const kommt=kand.length>0;
            const ruhig=uhr>=aktuell.seit+R.ruheSek&&uhr-letztes>=R.ruheSek;
            const haltFertig=!!aktuell.haltBis&&cutMin>=aktuell.haltBis-1e-9&&cutMin-letztes>=R.haltRueckSek-1e-9;   // Regel 11: nach dem Halt zurueck, ohne die 3 s Ruhe abzuwarten
            if(!kommt&&(ruhig||haltFertig))geplant=planWeit("Nichts Wichtiges in Sicht: zurück zur Lage im Überblick","nichts Wichtiges mehr in Sicht ist");
          }
        }
      }
    }

    // 3) Zweites Geschehen fuer das kleine Fenster: das wichtigste, das die Hauptkamera nicht schon zeigt. Es wechselt erst nach `fensterMinSek`.
    let fenster=z.fenster;
    const zeigt=(ev)=>ev.id===aktuell.ereignisId||(aktuell.naehe!=="weit"&&regieAbstand(ev.ort,aktuell.ziel)<=sichtVon(aktuell.naehe)*R.fahrtAnteil);
    const fKand=evs.filter(ev=>ev.wichtigkeit>=R.fensterSchwelle&&ev.zeit>=uhr-R.fensterNachSek&&ev.zeit<=uhr+R.fensterVorSek&&!zeigt(ev)).sort(regieVorrang);
    const doppelt=!!fenster&&fenster.quelle==="geschehen"&&(fenster.ereignisId===aktuell.ereignisId||(aktuell.naehe!=="weit"&&regieAbstand(fenster.ziel,aktuell.ziel)<=sichtVon(aktuell.naehe)*R.fahrtAnteil));
    if(!fenster||doppelt||uhr>=fenster.seit+R.fensterMinSek){
      const f=fKand[0];
      if(f&&(!fenster||f.id!==fenster.ereignisId)){
        fenster={naehe:"mittel",ziel:f.ort,text:f.text||f.grund||"",grund:f.grund||"",ortName:f.ortName||"",etiketten:f.etiketten||[],wichtigkeit:f.wichtigkeit,ereignisId:f.id,seit:uhr,quelle:"geschehen"};
      }else if(!f&&fenster&&fenster.quelle==="geschehen"){
        const nochDa=!doppelt&&evs.some(ev=>ev.id===fenster.ereignisId&&ev.zeit>=uhr-R.fensterNachSek);
        if(!nochDa)fenster=null;
      }
    }
    // 4) Freier Modus: die Kamera zeigt das Klickziel, die Regie bleibt im kleinen Fenster.
    let kamera, fensterAus=fenster;
    if(e.frei){
      const fr=e.frei;
      kamera={naehe:fr.naehe||"mittel",ziel:{gx:fr.gx,gy:fr.gy,figuren:fr.figuren||null},text:fr.text||"Freie Kamera",grund:fr.grund||"du die Kamera führst",quelle:"frei"};
      fensterAus={naehe:aktuell.naehe,ziel:aktuell.ziel,text:aktuell.text,grund:aktuell.grund,ortName:aktuell.ortName,etiketten:aktuell.etiketten,wichtigkeit:aktuell.wichtigkeit,ereignisId:aktuell.ereignisId,seit:aktuell.seit,quelle:"regie"};
    }else{
      kamera={naehe:aktuell.naehe,ziel:aktuell.ziel,text:aktuell.text,grund:aktuell.grund,quelle:"regie"};
    }
    const ansage=geplant?{inSek:Math.max(0,geplant.cutZeit-uhr),text:"in "+regieZeitText(geplant.cutZeit-uhr)+" s: Schnitt → "+geplant.ortName+", weil "+geplant.grund,naehe:geplant.naehe,ziel:geplant.ziel,grund:geplant.grund}:null;
    return {aktuell,letzterHart,geplant,fenster,fensterAus,kamera,ansage,uhr};
  }
  // </hash-aus>
