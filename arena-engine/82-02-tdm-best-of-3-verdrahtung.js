  // MENGE AUS DER EIGNUNG, FORM AUS DEM PROFIL: jeder Kanal liest `E + kappa·(a − E)`, exakt
  // wie in bfffaKaempfer()/mdffaKaempfer(). `kappa` fuer die Grundkanaele (Stand, Wucht,
  // Treffer, Ausdauer), `kappaWege` fuer die taktischen Kanaele (Deckung, Schwachstelle, Atem,
  // Befehl) — dieselbe Aufteilung wie bei Battlefield.
  const TDM_GEFECHT_GRUND=Object.freeze({
    // KAMPF BIS ZUM ENDE (Chris, 21.11.): "keine Respawns, EIN Kampf, der bis zum Ende gefuehrt wird (bis ein Team
    // ausgeschaltet ist), nicht nach Zeit 0:0 abbrechen". Bisher brach das Gefecht nach 20 Takten ab -- in 32-39 %
    // der Gefechte stand dann noch auf beiden Seiten jemand (docs/design/tdm-gefecht-abnahme-10-11.md), im
    // Extremfall 0:0 "nach Zeit". `takte` ist jetzt nur noch eine Notbremse; ab `suddenAb` waechst die Wucht je Takt
    // um `suddenPlus`, damit der Kampf sicher VOR ihr zu Ende geht (Messung: scripts/miss-tdm-gefecht-abnahme.mjs).
    takte:80, suddenAb:30, suddenPlus:0.06, kappa:0.12, kappaWege:0.25, spreizung:3,
    stand:100, wucht:11, treffer:0.70, muedigkeit:0.03, muedeAb:10,
    schwachstelle:{basis:0.4, bonus:0.25},
    deckung:{basis:0.1},
    atem:{basis:0.1},
    befehl:{basis:1},
    wertung:{ko:15, takt:0.5},
    hebel:{stand:6.5, wucht:4, treffer:4, deckung:6, ausdauer:5, schwachstelle:1.5, atem:5, befehl:4},
    // ANZEIGE-TAKT (Verdrahtung 11.11., s. tdmReplaySchritt() weiter unten): reine
    // Sekunden-pro-Takt-Vorgabe fuer die Live-Wiedergabe, beeinflusst tdmSchlagwechsel()
    // selbst NICHT (die rechnet taktlos in diskreten Runden) -- dieselbe Rolle wie
    // BFFFA.taktSek fuer Battlefields Replay. Additiv: kein bestehender Leser dieses Objekts
    // (tdmGefechtEinfluss/-Sonde/-Parameter) liest `taktSek`, die schon gemessenen rho-/
    // Pp-Zahlen bleiben deshalb unberuehrt.
    taktSek:1.7
  });
  const tdmGefechtGrund=()=>JSON.parse(JSON.stringify(TDM_GEFECHT_GRUND));
  let TDM_GEFECHT=tdmGefechtGrund();
  const TDM_ZWECK={ziel:21, schwachstelle:22, treffer:23, atem:24, abfang:25};

  // DIE KANAELE EINES KAEMPFERS — Zeile fuer Zeile wie bfffaKaempfer()/mdffaKaempfer(). `idx`
  // ist die feste Kaempfer-Nummer im Gefecht (Wuerfelschluessel fuer mdffaZufall).
  function tdmKaempfer(p,side,slotId,slotDef,idx,Pin){
    const d="tdm";
    const engPunkte=slotId?slotAufschlag(p,slotId,d,slotDef):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d&&p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))
                  +engPunkte+breitPunkte+eigHebung(p,d);
    const E=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slotId,d,true,slotDef),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slotId,d,false,slotDef),d);
    const P=Pin||TDM_GEFECHT, R=P.mitte||50, W=BASIS_JE_DISC[d]||{};
    const dvK=(kp)=>(at)=>(E+kp*((attr[at]||0)-E)-R)/R;
    const dvGrund=dvK(P.kappa), dvWeg=dvK(P.kappaWege!=null?P.kappaWege:P.kappa);
    const g=(at)=>(W[at]||0)/100;
    const S=P.spreizung, H=P.hebel;
    const kanalMit=(dv)=>(hebel,atts)=>S*hebel*atts.reduce((s,at)=>s+g(at)*dv(at),0);
    const kanal=kanalMit(dvGrund), weg=kanalMit(dvWeg);
    const klemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
    const stand0=P.stand*klemme(1+tdmVorsprung(kanal(H.stand,["health"]),P.standVorsprung),0.25,3);
    const kf={
      idx, side, n:p.n, slot:slotId||null, eig:E, eigOhneMutator, mutatorTreffer:mutatorTreffer(p),
      stand0, stand:stand0,
      wucht:P.wucht*klemme(1+tdmVorsprung(kanal(H.wucht,["power","torment"]),P.wuchtVorsprung),0.2,3),
      treffer:klemme(P.treffer+kanal(H.treffer,["awareness"]),0.15,0.97),
      ermuedung:klemme(1-kanal(H.ausdauer,["stamina"]),0.2,1.8),
      deckung:klemme(P.deckung.basis+weg(H.deckung,["spirit"]),0,0.6),
      schwach:klemme(P.schwachstelle.basis+weg(H.schwachstelle,["intelligence"]),0,0.95),
      atem:klemme(P.atem.basis+weg(H.atem,["determination"]),0,0.9),
      befehl:klemme(P.befehl.basis+weg(H.befehl,["charisma"]),0.2,3),
      // KAMPF-ZIELWAHL (28.11., s. KZW_KONSTANTE): Klugheit aus Intelligence/Awareness, Neigung aus der Persoenlichkeit.
      // Nur die neue Regel liest beides; die alte rechnet ohne sie.
      klug:kzwKlugheit("tdm",E,attr,P.kappaWege!=null?P.kappaWege:P.kappa,W,S), pers:leitePers(p).key, kzwI:idx, kzwZiel:null,
      // Laufzustand
      raus:false, rausTakt:null, atemWeg:false, wert:0,
      st:{treffer:0, schlaege:0, wucht:0, kos:0, schwachstellen:0}
    };
    tdmTempoSetzen(kf,attr);
    return kf;
  }

  // ARENA-KERN, SCHRITT P1 (13.12., docs/design/tdm-benchmark-bau-13-12.md): JEDES TDM-Ereignis traegt eine WICHTIGKEIT (1 bis 10) und ETIKETTEN (Woerter).
  // Eine Quelle fuer alles, was spaeter den Ereignisstrom liest (Regie, Kommentar, Tabelle): `tdmEreignisInfo(e)`. REINE ZUSATZANGABE: sie steht NICHT am
  // Ereignisobjekt, sondern in einer WeakMap (Fingerabdruck und Eingabe-Hash lesen `takte[].ereignisse` mit -- am Objekt wuerde jedes neue Feld die Wertung
  // "bewegen"). Kein Wuerfelaufruf, keine neue Reihenfolge der Berechnung; die Angaben werden NACH dem Takt aus dem Ereignis und dem Zwischenstand abgeleitet.
  // Nur bei aktivem Stempel (`seasonState.arenaKern`, lib/resolve/arena-kern.ts): Umschlag `formatByDisciplineId.arenaKern`, nur der Rueckweg "alt" reist mit,
  // ohne Feld gilt "neu"; Messhebel `window.__arena.arenaKern("alt"|"neu"|null)`. Unter "alt" gibt tdmEreignisInfo() null zurueck (nichts entsteht).
  // WICHTIGKEIT (Startwerte, Chris kann sie im Balancing verschieben):
  //   anlauf 1, daneben 1, treffer 3, schwachstelle 4, atem 7, ko 8, seite-raus 10;
  //   ko 9, wenn er die Fuehrung dreht (Etikett "comeback": die Seite lag vorn zurueck und gleicht mit diesem K.o. aus oder zieht vorbei)
  //   oder wenn der LETZTE Stehende einer Seite faellt (Etikett "letzter-gegner", gleicher Takt wie "seite-raus").
  // ETIKETTEN: je Typ das Typ-Wort ("anlauf", "daneben", "treffer", "schwachstelle", "atem", "ko", "seite-raus"); dazu "letzter-atem" am Ereignis "atem"
  // (der einmalige Atem eines Kaempfers), "comeback" und "letzter-gegner" am K.o.
  // P7 (13.12., Format "respawn"): rueckkehr 3 (eine Figur kommt am Tor zurueck), schutz-ende 1 (1,5 s Schutz vorbei), schlussphase 6 (die letzten 30 Sekunden
  // beginnen: keine Rueckkehr mehr), verlaengerung 7 (Gleichstand nach 4:00: die naechste Ausschaltung entscheidet). Etiketten: das Typ-Wort, dazu "respawn" (rueckkehr),
  // "letzte-30-sekunden" (schlussphase), "entscheidung" (verlaengerung).
  const TDM_WICHTIGKEIT=Object.freeze({anlauf:1, daneben:1, treffer:3, schwachstelle:4, atem:7, ko:8, "seite-raus":10, rueckkehr:3, "schutz-ende":1, schlussphase:6, verlaengerung:7, rempler:2, zielwechsel:2, heilen:3, abfang:5, rueckzug:3, ausweichen:2, wand:2, "wand-bricht":6, "falle-warn":3, "falle-an":4, falle:5, "falle-aus":2, skill:6, feuer:4, "schild-schluckt":3, "foul-gelb":5, "foul-zeit":7, "foul-rot":9, "foul-frei":3, dreck:4, taumeln:5, puste:3, verletzung:9, sammeln:3, sturm:6});
  // P8b (15.12.): heilen 3 (5 und Etikett "rettung", wenn der Patient vorher unter 30 % Leben hatte), abfang 5 (ein Mitspieler faengt einen Treffer fuer einen anderen ab); beide mit Etikett "support".
  const TDM_ZUSATZ_ETIKETT=Object.freeze({rueckkehr:"respawn", schlussphase:"letzte-30-sekunden", verlaengerung:"entscheidung", rempler:"koerper", zielwechsel:"koerper", heilen:"support", abfang:"support", rueckzug:"koerper", ausweichen:"koerper", wand:"hindernis", "wand-bricht":"hindernis", "falle-warn":"falle", "falle-an":"falle", falle:"falle", "falle-aus":"falle", "foul-gelb":"foul", "foul-zeit":"foul", "foul-rot":"foul", "foul-frei":"foul", dreck:"foul", puste:"koerper", verletzung:"verletzung", sammeln:"koerper", sturm:"koerper"});
  const TDM_RETTUNG=new WeakSet();   // Heil-Ereignisse, die einen Patienten unter 30 % Leben treffen (nur fuer die Wichtigkeit)
  const TDM_WICHTIGKEIT_WENDE=9;
  const TDM_EREIGNIS_INFO=new WeakMap();
  let ARENA_KERN_EXPLIZIT=null;
  function arenaKernAktiv(){
    if(ARENA_KERN_EXPLIZIT!=null)return ARENA_KERN_EXPLIZIT!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.arenaKern;
    return f!=="alt";
  }
  function tdmInfoBauen(typ,mehr){
    const w=TDM_WICHTIGKEIT[typ];
    if(w==null)return null;
    const et=[typ];
    if(typ==="atem")et.push("letzter-atem");
    if(TDM_ZUSATZ_ETIKETT[typ])et.push(TDM_ZUSATZ_ETIKETT[typ]);
    let wichtig=w;
    if(typ==="heilen"&&mehr&&mehr.rettung){ et.push("rettung"); wichtig=5; }
    if(typ==="puste"&&mehr)wichtig=mehr.art==="leer"?5:2;   // K3: wer ausser Atem geht, haelt die Kamera kurz (wie das Taumeln); "wieder bei Atem" ist nur ein Einblender
    if(typ==="rueckzug"&&mehr&&mehr.weg)wichtig=5;   // K3: Rueckzug ohne Heiler (weg vom Gegner)
    if(typ==="ko"&&mehr){
      if(mehr.comeback){ et.push("comeback"); wichtig=TDM_WICHTIGKEIT_WENDE; }
      if(mehr.letzter){ et.push("letzter-gegner"); wichtig=TDM_WICHTIGKEIT_WENDE; }
    }
    return Object.freeze({wichtigkeit:wichtig, etiketten:Object.freeze(et)});
  }
  // Die EINE Leseschnittstelle: {wichtigkeit, etiketten} oder null (Stempel "alt" oder unbekannter Typ). Fehlt der WeakMap-Eintrag (Ereignis kopiert), gilt die
  // Grundstufe des Typs; die Wende-Stufe (9) gibt es nur am Originalereignis.
  function tdmEreignisInfo(e){
    if(!e||!arenaKernAktiv())return null;
    return TDM_EREIGNIS_INFO.get(e)||tdmInfoBauen(e.typ,null);
  }
  // Nach dem Takt: jedem Ereignis seine Angabe geben. `koKontext`: je K.o. {e, vor (Punktestand VOR diesem K.o.), gewinner (Seite des Schuetzen oder null), opfer (Seite)}.
  function tdmTaktMarkieren(ereignisse,koKontext){
    const letzte=new Map(); // Seite -> ihr zuletzt gefallener Kaempfer in diesem Takt (wenn die Seite in diesem Takt ausscheidet)
    for(const e of ereignisse)if(e.typ==="seite-raus")letzte.set(e.side,null);
    for(const x of koKontext)if(letzte.has(x.opfer))letzte.set(x.opfer,x.e);
    for(const e of ereignisse){
      let mehr=null;
      if(e.typ==="heilen")mehr={rettung:TDM_RETTUNG.has(e)};
      if(e.typ==="puste")mehr={art:e.art};
      if(e.typ==="rueckzug"&&e.weg)mehr={weg:true};
      if(e.typ==="ko"){
        const x=koKontext.find(y=>y.e===e);
        if(x){
          let comeback=false;
          if(x.gewinner!=null){
            let vorn=-1; for(let s=0;s<x.vor.length;s++)if(s!==x.gewinner&&x.vor[s]>vorn)vorn=x.vor[s];
            comeback=x.vor[x.gewinner]<vorn&&x.vor[x.gewinner]+1>=vorn;
          }
          mehr={comeback, letzter:letzte.get(x.opfer)===e};
        }
      }
      const info=tdmInfoBauen(e.typ,mehr);
      if(info)TDM_EREIGNIS_INFO.set(e,info);
    }
  }

  // DAS GEFECHT. `kaempfer` sind tdmKaempfer() (Index = idx), `N` die Seitenzahl, `saat` die
  // Kampfsaat. Kein rr(), kein Zustand ausserhalb der Argumente — dieselben Eingaben liefern
  // bitgleich dasselbe Gefecht. Jeder Takt: Zielwahl (Schwachstelle via Intelligence, sonst
  // gleichverteilt unter allen lebenden Gegnern JEDER anderen Seite — bei den zwei Seiten, die
  // ein echtes TDM-Spiel hat, einfach "der Gegner"), gleichzeitige Schlaege, K.o. mit einmaligem
  // letzten Atem (Determination), Seiten-Ausscheiden. Rueckgabe wie bfffaGefecht, ohne `orte`.
  function tdmSchlagwechsel(kaempfer,saat,N,neu,variante){
    const P=TDM_GEFECHT, Z=TDM_ZWECK, wurf=(wer,takt,zweck)=>mdffaZufall(saat,wer,takt,zweck);
    const punkte=new Array(N).fill(0), rausTakt=new Array(N).fill(null);
    const takte=[];
    const kern=arenaKernAktiv(); // Ereignisstrom mit Wichtigkeit/Etiketten (nur Zusatzangabe, s. tdmEreignisInfo)
    let gespielt=0, ende="zeit";
    const lebendeSeiten=()=>{const s=new Set(); for(const k of kaempfer)if(!k.raus)s.add(k.side); return s;};
    // NEUE REGEL (KZW, 28.11.): der Stand traegt zusaetzlich Ort, Ziel und laufende Wertung je Kaempfer (Anzeige und HUD);
    // die alte Regel bleibt Zeichen fuer Zeichen beim bisherigen Schnappschuss.
    if(neu)kzwStartTdm(kaempfer,N,variante);
    const schnapp=neu
      ?()=>({k:kaempfer.map(k=>({stand:Math.round(k.stand*10)/10, raus:k.raus, x:Math.round(k.x), y:Math.round(k.y),
          ziel:k.kzwZiel, wert:Math.round(k.wert*10)/10})), punkte:punkte.slice(), rausTakt:rausTakt.slice()})
      :()=>({k:kaempfer.map(k=>({stand:Math.round(k.stand*10)/10, raus:k.raus})),
          punkte:punkte.slice(), rausTakt:rausTakt.slice()});
    const start=schnapp();
    for(let t=1;t<=P.takte;t++){
      if(lebendeSeiten().size<=1){ ende="allein"; break; }
      gespielt=t;
      const ereignisse=[];
      // 1) ZIELWAHL, auf dem Stand vom Taktbeginn.
      const angriffe=[];
      for(const A of kaempfer){
        if(A.raus)continue;
        const feinde=kaempfer.filter(B=>!B.raus&&B.side!==A.side);
        if(!feinde.length)continue;
        let ziel, schwach=false;
        if(neu){
          ({ziel,schwach}=kzwWahl("tdm",A,feinde,kaempfer,t,wurf,A.schwach));
          if(schwach)A.st.schwachstellen++;
        }else if(wurf(A.idx,t,Z.schwachstelle)<A.schwach){
          ziel=feinde.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.idx-y.idx)[0];
          schwach=true; A.st.schwachstellen++;
        }else{
          ziel=feinde[Math.min(feinde.length-1,Math.floor(wurf(A.idx,t,Z.ziel)*feinde.length))];
        }
        angriffe.push({A,ziel,schwach});
      }
      // NEUE REGEL: hinlaufen; wer danach nicht in Reichweite steht, laeuft an statt zu schlagen.
      if(neu){
        kzwBewegen("tdm",angriffe,kaempfer);
        for(const x of angriffe)x.A.kzwZiel=x.ziel.kzwI;
      }
      // 2) SCHLAEGE, gleichzeitig. Wucht laesst ab `muedeAb` nach (Ausdauer), Deckung (Spirit)
      // mindert, Befehl (Charisma) hebt den eigenen Schlag, Schwachstelle gibt Bonus.
      const schadenJe=new Map();
      const koKontext=[];
      const muede=(k)=>t>=P.muedeAb?Math.max(0.3,1-P.muedigkeit*(t-P.muedeAb+1)*k.ermuedung):1;
      for(const x of angriffe){
        const {A,ziel,schwach}=x;
        if(neu&&!x.reicht){ ereignisse.push({typ:"anlauf", wer:A.idx, ziel:ziel.idx}); continue; }
        A.st.schlaege++;
        if(wurf(A.idx,t,Z.treffer)>=A.treffer){ ereignisse.push({typ:"daneben", wer:A.idx, ziel:ziel.idx}); continue; }
        const dmg=A.wucht*muede(A)*(schwach?1+P.schwachstelle.bonus:1)*A.befehl*(1-ziel.deckung)*(t>P.suddenAb?1+P.suddenPlus*(t-P.suddenAb):1);
        ziel.stand-=dmg; A.wert+=dmg; A.st.wucht+=dmg; A.st.treffer++;
        const m=schadenJe.get(ziel)||new Map(); m.set(A,(m.get(A)||0)+dmg); schadenJe.set(ziel,m);
        ereignisse.push({typ:schwach?"schwachstelle":"treffer", wer:A.idx, ziel:ziel.idx, wucht:Math.round(dmg*10)/10});
      }
      // 3) WER FAELLT? Letzter Atem (Determination) einmal je Kaempfer; sonst K.o., gutgeschrieben
      // dem, der in diesem Takt den meisten Schaden an ihm gemacht hat.
      for(const k of kaempfer){
        if(k.raus||k.stand>0)continue;
        if(!k.atemWeg&&wurf(k.idx,t,Z.atem)<k.atem){
          k.atemWeg=true; k.stand=1; ereignisse.push({typ:"atem", wer:k.idx}); continue;
        }
        k.raus=true; k.rausTakt=t; k.stand=0;
        const m=schadenJe.get(k);
        let bester=null,bw=-1;
        if(m)for(const [A,w] of m)if(w>bw||(w===bw&&A.idx<bester.idx)){bester=A;bw=w;}
        const vorKo=kern?punkte.slice():null;
        if(bester){ bester.wert+=P.wertung.ko; bester.st.kos++; punkte[bester.side]++; }
        ereignisse.push({typ:"ko", wer:bester?bester.idx:null, ziel:k.idx});
        if(kern)koKontext.push({e:ereignisse[ereignisse.length-1], vor:vorKo, gewinner:bester?bester.side:null, opfer:k.side});
      }
      // 4) AUSSCHEIDEN: eine Seite ohne Stehende ist raus.
      for(let s=0;s<N;s++){
        if(rausTakt[s]!=null||kaempfer.some(k=>k.side===s&&!k.raus))continue;
        rausTakt[s]=t; ereignisse.push({typ:"seite-raus", side:s});
      }
      for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt;
      if(kern)tdmTaktMarkieren(ereignisse,koKontext);
      takte.push({t, ereignisse, ...schnapp()});
    }
    if(ende==="zeit"&&lebendeSeiten().size<=1)ende="allein";
    // Wer allein uebrig bleibt, „steht" die restlichen Takte — sonst kostete ein schneller Sieg
    // den Sieger genau die Taktpunkte, die er sich erkaempft hat (dieselbe Regel wie bfffaGefecht).
    if(ende==="allein"&&gespielt<P.takte)for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt*(P.takte-gespielt);
    return {kaempfer, punkte, rausTakt, gespielt, ende, start, takte};
  }

  // DIE OEFFENTLICHE FUNKTION AUS DER AUFGABE: `tdmGefecht(seiten, saat, jeSeite)`. `seiten` ist
  // eine Liste von Spielerlisten (ArenaSpieler[], je Seite ein Kader — im echten Spiel immer
  // zwei, s. Kopfkommentar), `saat` die Kampfsaat, `jeSeite` (optional) die Kadergroesse k
  // (steuert nur, wie viele der sechs festen Rollen SLOTS_JE_DISC.tdm vergeben werden — ohne
  // Angabe die Rosterlaenge der ersten Seite). Baut die Kaempfer (liest FORMKARTE/MUTATOREN/
  // ATTR_HEBUNG wie jede andere Gefecht-Bau-Funktion dieses Motors — dieselben Eingaben liefern
  // dasselbe Ergebnis) und entscheidet das Gefecht in einem Schritt. Rueckgabe im selben Format
  // wie bfPodLauf()s "gefecht"-Zweig (ohne die Battlefield-eigenen Felder besitz/erob/amOrt/
  // wechsel/besucht, die TDM nicht hat), damit Mess-Sonden sie identisch lesen koennen.
  function tdmGefecht(seiten,saat,jeSeite){
    // FORMAT "RESPAWN" (13.12., P7): das Hauptformat von TDM; der Rueckweg `formatByDisciplineId.tdmFormat="serie"` (bzw. Messhebel `tdmFormat("serie")`) rechnet unveraendert das Best of 3.
    if(tdmFormatRespawn())return tdmGefechtRespawn(seiten,saat,jeSeite);
    // BEST OF 3 (01.12.): ab Dauer-Regel "neu2" (und neuer Kampf-Regel) rechnet jede Buchung, Sonde und Anzeige die Serie; sonst EIN Gefecht wie bisher.
    return tdmSerieAktiv()?tdmSerie(seiten,saat,jeSeite):tdmGefechtEinzel(seiten,saat,jeSeite,0);
  }
  function tdmGefechtEinzel(seiten,saat,jeSeite,variante){
    const N=seiten.length;
    if(N<2)throw new Error("tdmGefecht: braucht mindestens zwei Seiten, bekam "+N+".");
    const k=jeSeite||seiten[0].length||ARENA_ART.tdm.jeSeite;
    const rollen=slotsVon("tdm").slice(0,Math.max(1,Math.min(6,Math.round(k))));
    const saatN=normalisiereSaat(saat);
    let idx=0;
    const kaempfer=[];
    seiten.forEach((team,side)=>{
      team.forEach((p,i)=>{
        const slotId=rollen[i%rollen.length].id;
        kaempfer.push(tdmKaempfer(p,side,slotId,SLOTVON[slotId],idx++));
      });
    });
    const g=tdmSchlagwechsel(kaempfer,saatN,N,kampfZwNeu(),variante);
    const lebend=Array.from({length:N},(_,s)=>kaempfer.filter(x=>x.side===s&&!x.raus).length);
    const teamWert=Array.from({length:N},(_,s)=>kaempfer.filter(x=>x.side===s).reduce((a,x)=>a+x.wert,0));
    const pl=bfPodPlatzierungAus(N,g.punkte,lebend,g.rausTakt,teamWert);
    const summe=kaempfer.reduce((a,x)=>a+Math.max(0,x.wert),0)||1;
    return {disziplin:"tdm", saat:saatN, format:"gefecht", ende:g.ende, takte:g.gespielt,
      teams:Array.from({length:N},(_,s)=>({side:s, punkte:+g.punkte[s].toFixed(1),
        lebend:pl.lebend[s], rausT:pl.rausT[s], eventPlatz:pl.platz[s], ligaPunkte:pl.ligaPunkte[s],
        wertung:+teamWert[s].toFixed(3)})),
      kaempfer:kaempfer.map(x=>({n:x.n, side:x.side, slot:x.slot, eig:x.eigOhneMutator,
        wert:+(Math.max(0,x.wert)/summe*100).toFixed(3), roh:+x.wert.toFixed(3), ko:x.st.kos, down:!!x.raus})),
      gefecht:g};
  }

  // ===================================================================================
  // FORMAT "RESPAWN" (13.12., TDM-Benchmark P7, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P7; Chris 13.12.: TDM behaelt den Respawn, die Aussage vom 21.11. gilt nicht mehr).
  // Das Hauptformat von TDM: 4:00 Spielzeit (Zuschauersekunden, keine Zeitlupe), wer faellt kommt nach 5 s am EIGENEN Tor zurueck und hat danach 1,5 s Schutz (wer Schutz hat,
  // richtet auch keinen Schaden an); in den letzten 30 Sekunden gibt es KEINE Rueckkehr (wer dann faellt, bleibt liegen). Teamwertung = Ausschaltungen. Gleichstand nach 4:00: die NAECHSTE
  // Ausschaltung entscheidet, nach 30 s ohne Entscheidung gewinnt der hoehere Team-Impact. Einzelwertung unveraendert: Schaden, K.o.-Bonus 15, Praesenz 0,5 je Takt -- Praesenz nur
  // solange die Figur auf dem Feld steht. Last Team Standing ist hoechstens eine spaetere Variante (nicht gebaut). Das alte Best of 3 bleibt als Rueckweg (`tdmGefecht` unten).
  //
  // ZEIT IM TAKT-MODELL: ein Takt dauert `taktWand` Zuschauersekunden (2,5 s; Anzeige-Takt in Simulationssekunden = taktWand/dehnung). 4:00 = 96 Takte, 5 s Rueckkehr = 2 Takte
  // (das Opfer fehlt im naechsten und uebernaechsten Takt und steht zu Beginn des dritten am Tor), 30 s Schlussphase = 12 Takte. Schutz 1,5 s = 60 % des Rueckkehr-Taktes: in diesem
  // Takt wirkt jeder Schlag von und auf die Figur nur zu 40 % (Erwartungswert eines 1,5 s langen Fensters ohne Schaden). Die Schlussphase beginnt zum Takt, in dem die Uhr 0:30 zeigt.
  //
  // DETERMINISMUS: alles aus der Saat (mdffaZufall mit den Zweck-Nummern des Gefechts), kein neuer Zufall, kein Zustand ausserhalb der Argumente. Ein Leben ist wie ein Gefecht des
  // alten Formats: Stand, Letzter Atem (Determination) und Ermuedung (Ausdauer) beginnen bei jeder Rueckkehr neu; ab `suddenAb` wachsende Wucht gibt es hier nicht (die Uhr beendet das Spiel).
  const TDM_RESPAWN_GRUND=Object.freeze({spielSek:240, taktWand:2.5, dehnung:1.5, rueckSek:5, schutzSek:1.5, schlussSek:30, verlSek:30, torAbstand:30, torSpreizung:38,
    // P7b (13.12.): Kanalstaerken NUR des Respawn-Formats (Budget-Methode, Pp bei echter Kadergroesse k=2..3 lag mit den Werten des Einzelgefechts bei 30,7 / 25,2 und damit ueber der Pflichtschranke 25):
    // die Spreizung 3 -> 2 und kappaWege 0,25 -> 0,12 machen die Kanaele weniger spitz (der K.o.-Bonus 15 zaehlte sonst ueber den Befehl-Kanal zu viel fuer charisma/spirit, zu wenig fuer power/health),
    // dazu mehr Stand (Health) und etwas weniger Befehl/Deckung. Das Einzelgefecht und die Serie lesen TDM_GEFECHT unveraendert.
    kanal:Object.freeze({spreizung:2, kappaWege:0.12, hebel:Object.freeze({stand:8, befehl:3.5, deckung:5})})});
  let TDM_RESP=JSON.parse(JSON.stringify(TDM_RESPAWN_GRUND));
  // KANALSTAERKEN NUR FUER DAS FORMAT RESPAWN (P7b, 13.12.): `TDM_RESPAWN_GRUND.kanal` ueberschreibt Felder von TDM_GEFECHT (hebel, kappa, kappaWege, spreizung, ...) und gilt NUR im Respawn-Pfad
  // (Kaempfer und Schlagwechsel des Respawn-Spiels); das Best of 3 und das Einzelgefecht lesen weiter TDM_GEFECHT unveraendert. Leer = TDM_GEFECHT selbst (bit-gleich).
  function tdmRespP(){
    const K=TDM_RESP.kanal;
    if(!K||!Object.keys(K).length)return tdmFaelltParameter(TDM_GEFECHT);
    const misch=(a,b)=>{ for(const k2 in b){ if(b[k2]&&typeof b[k2]==="object"&&!Array.isArray(b[k2])&&a[k2]&&typeof a[k2]==="object")misch(a[k2],b[k2]); else a[k2]=b[k2]; } return a; };
    return tdmFaelltParameter(misch(JSON.parse(JSON.stringify(TDM_GEFECHT)),JSON.parse(JSON.stringify(K))));
  }
  // KOERPER NACH ROLLE (P8a, 15.12.): gilt im Format "respawn" (82-01, KZW_KOERPER). Messhebel `window.__arena.tdmKoerper("alt"|"neu"|null)`; ohne Hebel gilt "neu".
  // Das Format selbst steht hinter dem Stempel `seasonState.tdmFormat` (Server-Standard `alt`); die Koerper-Regel reist mit ihm und hat keinen eigenen Umschlag.
  let TDM_KOERPER_EXPLIZIT=null;
  const tdmKoerperAktiv=()=>TDM_KOERPER_EXPLIZIT!=="alt";
  // HEILEN, ABFANGEN, SUPPORT (P8b, 15.12.): gilt im Format "respawn" zusammen mit dem Koerper nach Rolle (82-01, KZW_KOERPER.heilen/.schutz/.lage). Messhebel `window.__arena.tdmSupport("alt"|"neu"|null)` rechnet den Stand
  // davor (P8a); ohne Hebel gilt "neu". Das Format selbst steht hinter dem Stempel `seasonState.tdmFormat`, die Regel hat keinen eigenen Umschlag.
  let TDM_SUPPORT_EXPLIZIT=null;
  const tdmSupportAktiv=()=>TDM_SUPPORT_EXPLIZIT!=="alt";
  // Die Rolle fuer die RECHNUNG: immer aus der Rollentabelle (data/generated/kampfrollen.json), unabhaengig vom Anzeige-Stempel arenaKern (der aendert nie eine Wertung); ohne Eintrag das alte Raten.
  const tdmKoerperRolleVon=(p)=>Object.prototype.hasOwnProperty.call(KAMPFROLLEN,p.n)?KAMPFROLLEN[p.n][0]:(istHeilerAlt(p)?"heiler":(p&&p.fern===true?"fernkampf":"nahkampf"));
  // Rollen je Kaempfer-Nummer, am Gefecht-Objekt in einer WeakMap (kein neues Feld am Protokoll: Fingerabdruck und Eingabe-Hash lesen es mit). Die Anzeige liest sie ueber tdmKoerperRolle().
  const TDM_KOERPER_ROLLEN=new WeakMap();
  let TDM_FORMAT_EXPLIZIT=null; // Messhebel `window.__arena.tdmFormat("respawn"|"serie"|null)`
  // Gilt das Respawn-Format? Messhebel vor Kader-Umschlag (`formatByDisciplineId.tdmFormat`, nur der Rueckweg "serie" reist mit, lib/resolve/tdm-format.ts) vor der Vorgabe "respawn".
  // Es braucht die neue Kampf-Regel (Orte): unter "alt" rechnet der Motor das Gefecht wie vorher.
  function tdmFormatRespawn(){
    if(TDM_FORMAT_EXPLIZIT!=null)return TDM_FORMAT_EXPLIZIT==="respawn"&&kampfZwNeu();
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.tdmFormat;
    return f!=="serie"&&kampfZwNeu();
  }
  // Die Zeiten des Formats in Takten (eine Quelle fuer Rechnung, Wiedergabe und Anzeige).
  function tdmRespZeiten(){
    const Q=TDM_RESP, D=Q.taktWand;
    const takte=Math.max(1,Math.round(Q.spielSek/D)), schluss=Math.max(0,Math.round(Q.schlussSek/D));
    return {takte, rueck:Math.max(1,Math.round(Q.rueckSek/D)), schluss, verl:Math.max(1,Math.round(Q.verlSek/D)),
      schutz:Math.max(0,Math.min(1,Q.schutzSek/D)),
      // Letzter Takt, zu dessen BEGINN noch jemand zurueckkehren darf (die Uhr steht dann noch ueber 0:30); danach Schlussphase.
      rueckLetzt:Math.min(takte,Math.ceil((Q.spielSek-Q.schlussSek)/D-1e-9)),
      taktWand:D, dehnung:Q.dehnung, taktSek:D/Q.dehnung, spielSek:Q.spielSek};
  }
  // UHR OBEN MITTE (PM-Sichtung 20.12.): in der Aufnahme sitzt dort die Uhr, im Spiel das HUD; Einblender und Schilder bleiben davon weg. Leinwandpunkte, nur Anzeige.
  function tdmUhrZone(){ return {x0:W/2-105,x1:W/2+105,y0:0,y1:58}; }
  // TAFELN OBEN (20.12.): die beiden Teamtafeln (#bbugL/#bbugR, Kopfleiste Spielerlebnis) liegen als DOM ueber der Leinwand; Texte auf der Leinwand (Rueckkehr-Hinweis am Tor) duerfen nicht darunter verschwinden.
  // Zonen in Leinwandpunkten, aus den echten Rechtecken gemessen (halbe Sekunde zwischengespeichert); ohne Tafeln (versteckt, App-HUD) leer. Reine Anzeige.
  let tdmTafelZonenCache=null, tdmTafelZonenMs=-1e9;
  function tdmTafelZonen(){
    const ms=jetztMs(); if(tdmTafelZonenCache&&ms-tdmTafelZonenMs<500)return tdmTafelZonenCache;
    const z=[];
    try{
      const rc=cv.getBoundingClientRect();
      if(rc.width>0&&rc.height>0)for(const id of ["bbugL","bbugR"]){
        const el=document.getElementById(id), r=el&&el.getBoundingClientRect(); if(!r||!r.width||!r.height)continue;
        const sx=W/rc.width, sy=H/rc.height, x0=(r.left-rc.left)*sx, x1=(r.right-rc.left)*sx, y0=(r.top-rc.top)*sy, y1=(r.bottom-rc.top)*sy;
        if(x1>0&&x0<W&&y1>0&&y0<H)z.push({x0,x1,y0,y1});
      }
    }catch{}
    tdmTafelZonenCache=z; tdmTafelZonenMs=ms; return z;
  }
  // Name im Rueckkehr-Hinweis: voll, solange er kurz genug ist, sonst "V. Nachname" (nie mitten im Wort mit Punkt abgeschnitten).
  function tdmRespName(n){
    n=String(n||""); if(n.length<=20)return n;
    const t=n.split(/\s+/).filter(Boolean); if(t.length<2)return n.slice(0,19)+"\u2026";
    const k=t[0][0]+". "+t[t.length-1]; return k.length<=20?k:k.slice(0,19)+"\u2026";
  }
  // BEZIEHUNGEN IM TDM (B4, 15.12.): Nachlese des letzten Respawn-Gefechts -- jede Ausschaltung, Heilung und jedes Abfangen mit Namen und ABSTAND in Metern (88 Leinwandpunkte = 2 m, wie die 2-m-Regel
  // der Kontakte), damit die App daraus Spieler-Beziehungen bucht (`lib/beziehungen/begegnungen.ts`; sie prueft die Naehe noch einmal). Reine Nachlese: kein rr(), kein Feld an Kaempfer-
  // oder Protokollobjekten; wird am Anfang jedes Respawn-Gefechts geleert und von `spieleTdmGefechtMitBeziehungen` (90-03) gelesen.
  const TDM_BEGEGNUNGEN_LOG=[];
  // KARTEN IM TDM (16.12.): jede gepfiffene Karte (Gelb, Zeitstrafe, Rot) des letzten Respawn-Gefechts mit Namen fuers Liga-Nachspiel (lib/resolve/schiri-karten.ts); gefuellt in 82-05, geleert mit dem Begegnungs-Log, gelesen von spieleTdmGefechtMitBeziehungen.
  const TDM_KARTEN_LOG=[];
  // SUPPORT-NACHLESE (Spielerakte, 16.12.): je Kaempfer des letzten Respawn-Gefechts, wie viele Mitspieler und wie viel er geheilt bzw. abgefangen hat und wie oft ihm selbst geholfen wurde (Zaehler in `st`, s. Heilen/Abfangen unten).
  // Reine Nachlese wie die Begegnungen: kein rr(), nichts am Ergebnis von `spieleTdmGefecht`; wird am Gefechtsanfang geleert, am Ende gefuellt und von `spieleTdmGefechtMitBeziehungen` als Boxscore-Feld `support` gelesen.
  const TDM_SUPPORT_LOG=[];
  // Eine Heilung zaehlt als EINE Hilfe je Heiler und Patient und Gefecht (der Heiler heilt jeden Takt; sonst waeren es dreissig "Hilfen" gegen drei am Seil). WeakMap: nichts am Kaempferobjekt.
  const TDM_HEILPAARE=new WeakMap();   // Heiler -> Set der geheilten Mitspieler (Kaempfer-Objekte)
  const tdmHeilPaar=(H,Pt)=>{ let m=TDM_HEILPAARE.get(H); if(!m){m=new Set();TDM_HEILPAARE.set(H,m);} if(m.has(Pt))return false; m.add(Pt); return true; };
  // Nur echte Naehe (hoechstens 88 Punkte = 2 m; der Nahkampf-Treffer liegt bei 86, Heilen und Abfangen bei 88) und je Paar und Art HOECHSTENS EINMAL je Gefecht: ein Heiler, der einen Mitspieler zwanzigmal heilt, ist
  // EIN Hilfe-Ereignis, nicht zwanzig (sonst waeren Heiler und Patient nach zwei Spieltagen Freunde); dasselbe gilt fuer Ausschaltungen unter denselben zwei Spielern.
  const tdmBegegnungLegen=(art,a,b)=>{
    if(!a||!b||a===b||kzwDist(a,b)>88)return;
    if(TDM_BEGEGNUNGEN_LOG.some(e=>e.art===art&&e.a===a.n&&e.b===b.n))return;
    TDM_BEGEGNUNGEN_LOG.push({art,a:a.n,b:b.n,abstandM:+(kzwDist(a,b)/44).toFixed(2)});
  };
  // KAMPF LEICHT (16.12., Scheibe K4, docs/design/kampfsystem-leicht-15-12.md Abschnitt 6): RUESTUNG GEGEN DURCHDRINGUNG, TAUMELN und SELBSTHEILUNG im Respawn-Gefecht. NUR unter dem Stempel
  // `seasonState.kampfLeicht` (Umschlag `formatByDisciplineId.kampfLeicht==="an"`, Server-Standard aus, `OLY_KAMPF_LEICHT=neu`) oder dem Messhebel `window.__arena.kampfLeicht("an"|"aus"|null)`;
  // sonst rechnet das Gefecht Zeichen fuer Zeichen wie vorher (kein Wurf, keine Ereignisse, keine Felder).
  // Durchdringung D0 bis D3 aus der WAFFE (Tabelle unten); Assassine im Hinterhalt (das Ziel hat gerade ein anderes Ziel) zaehlt D3. Rohwert 1 - 0,12 x max(0, R - D), DOPPELT AUSGEGLICHEN
  // (Sinkhorn ueber die echte Verteilung der 787 Figuren: jede Waffenklasse teilt im Schnitt 1,00 aus, jede Ruestungsklasse steckt im Schnitt 1,00 ein; Waechter tests/kampf-leicht-tabelle.test.ts).
  // Ruestung kostet weder Tempo noch Puste (Chris 15.12.). Treffer mit D3 lassen mit 12 % taumeln: das Ziel verliert seine naechste Aktion (steht still), danach vier Takte immun.
  // Selbstheilung ohne Deckel: je Sekunde 0,2 % + 0,3 % x Lebens-Regeneration/100 des Maximallebens, ausserhalb des Gefechts (3 s nicht getroffen) doppelt; Lebens-Regeneration = 50 % Health + 30 % Will
  // + 20 % Determination, wo die Disziplin ein Attribut mit 0 gewichtet (Matrix), steht die Eignung. Alles Zustaende in WeakMaps, nichts am Kaempferobjekt.
  const KL_TABELLE=Object.freeze([[1.103,0.993,0.927,0.893],[1.006,1.03,0.979,0.967],[0.954,0.976,1.054,1.061],[0.931,0.953,1.03,1.178]]);   // [Durchdringung][Ruestung]
  const KL_D_WAFFE=Object.freeze({faeuste:0,peitsche:0,instrument:0,klauen:1,dolch:1,schwert:1,bogen:1,schild:1,stab:1,speer:2,axt:2,sense:2,schusswaffe:2,zauber:2,hammer:3,keule:3,armbrust:3,kanone:3});
  const KL=Object.freeze({taumelP:0.12, immunTakte:4, regGrund:0.002, regSpanne:0.003, ruheSek:3, ruheFaktor:2, taumelZweck:26});
  let KAMPF_LEICHT_EXPLIZIT=null;   // Messhebel `window.__arena.kampfLeicht("an"|"aus"|null)`; null = der Kader-Umschlag gilt
  function kampfLeichtAktiv(){
    if(KAMPF_LEICHT_EXPLIZIT!=null)return KAMPF_LEICHT_EXPLIZIT==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.kampfLeicht;
    return f==="an";
  }
  const KL_ZUSTAND=new WeakMap();   // Kaempfer -> {reg (Lebens-Regeneration 0..100), taumelT (Takt, in dem er seine Aktion verliert), immunBis, treffT (Takt des letzten Treffers)}
  const klZ=(k)=>{ let z=KL_ZUSTAND.get(k); if(!z){ z={reg:50, taumelT:0, immunBis:0, treffT:-99}; KL_ZUSTAND.set(k,z); } return z; };
  // Lebens-Regeneration einer Figur in dieser Disziplin (Konzept Abschnitt 2); `E` ist die Eignung, `at` die Attribute.
  function klLebensRegen(at,E){
    const W=BASIS_JE_DISC.tdm||{}, v=(a)=>(W[a]||0)>0?(at[a]||0):E;
    return 0.5*v("health")+0.3*v("will")+0.2*v("determination");
  }
  // K3 PUSTE (19.12., Abschnitt 4 und 20): Vorrat 100. Kosten je Takt: Schlag/Schuss/Heilen 4, Sprint oder Flucht 6, normales Laufen (mehr als 30 % des Schritts) 2. Erholung je Takt 4 + 8 x Ausdauer-Regeneration/100; in Ruhe
  // (kein Schlag, kaum Weg) voll, mitten im Kampf nur `kampfErholung` davon -- sonst kaeme Stamina im Dauerkampf nie zum Zug (die alte Regel `muede` laesst die Wucht ab Takt 10 nach, Stamina-Kanal; unter K3 ersetzt die Puste sie,
  // die Stamina-Wirkung wandert also dorthin und verdoppelt sich nicht). Unter 30 Puste: Wucht und Lauftempo je -25 %. Ausdauer-Regeneration = 50 % Stamina + 30 % Determination + 20 % Will; wo die Matrix ein Attribut mit 0
  // gewichtet (Will im TDM), steht die Eignung. Zustaende in einer WeakMap, nichts am Kaempferobjekt. Rueckkehr: Vorrat wieder voll.
  const KP_ZUSTAND=new WeakMap();   // Kaempfer -> {puste, ar (Ausdauer-Regeneration 0..100), leer (gemeldet)}
  const KP_TAKT=new WeakMap();   // T1a: Takt-Eintrag -> Puste aller Kaempfer (gerundet) am Ende dieses Taktes, nur fuer die Anzeige (Puste-Balken); nichts am Takt-Objekt selbst
  const kpZ=(k)=>{ let z=KP_ZUSTAND.get(k); if(!z){ z={puste:KZW_PUSTE.vorrat, ar:50, leer:false}; KP_ZUSTAND.set(k,z); } return z; };
  function kpAusdauerRegen(at,E){
    const W=BASIS_JE_DISC.tdm||{}, v=(a)=>(W[a]||0)>0?(at[a]||0):E;
    return 0.5*v("stamina")+0.3*v("determination")+0.2*v("will");
  }
  // Durchdringung und Ruestungsstufe eines Treffers; `mal` = Tabellenwert, `d` = Durchdringung (null = unbekannt, dann gilt 1,00). Hinterhalt: der Assassine greift jemanden an, der ein anderes Ziel hat.
  function klTreffer(A,V){
    const eA=kampfRolleEintrag({n:A.n}), R=Object.prototype.hasOwnProperty.call(KAMPFRUESTUNG,V.n)?KAMPFRUESTUNG[V.n]:null;
    if(!eA||R==null||KL_D_WAFFE[eA[1]]==null)return {mal:1, d:null};
    const hinterhalt=eA[0]==="assassine"&&V.kzwZiel!=null&&V.kzwZiel!==A.kzwI;
    const d=hinterhalt?3:KL_D_WAFFE[eA[1]];
    const zeile=Math.min(3,d+tdmWendigDurch(A));   // 82-13: Flinke durchdringen besser (Taumeln haengt weiter an der Waffe `d`)
    return {mal:KL_TABELLE[zeile][R], d, hinterhalt, durch:zeile>d&&R>=2};
  }
  // VERLETZUNG ALS MOMENT (23.12., Regel `verletzungsMoment`, lib/verletzung/verletzungs-moment.ts): der Wurf steht vor dem Spiel fest (`p.vm.tdm`), das Gefecht haengt ihn an einen
  // echten Moment: Ausschaltung, Falle oder Treffer im NAHKAMPF (hoechstens 2 m; Fernschuesse verletzen nicht), sonst ein Unfall ohne Fremdeinwirkung. Davor volle Werte, danach
  // `faktor` (halbe Werte, Lebensanteil bleibt) oder raus fuer den Rest. Kein zusaetzlicher Wurf, keine Punkte fuer den Vorfall selbst. Ohne Plan rechnet das Gefecht wie vorher.
  const TDM_VM=new WeakMap();   // Kaempfer -> {vm (Plan), neu() (Werte mit Abzug), passiert}
  const TDM_VM_HALT=new WeakMap();   // Kaempfer -> Takt, in dem er nach dem Moment liegt (kein Schritt, keine Aktion, kein Abfangen)
  const TDM_VERLETZUNGEN_LOG=[];   // Nachlese des letzten Gefechts: {n, von, art, takt, anteil, name, schwere, raus, abstandM}
  const TDM_MOMENT=Object.freeze({abFrueh:0.05, vorlauf:0.15, spaet:0.1, ende:0.85, nah:88});   // Anteile der regulaeren Takte; `nah` in Leinwandpunkten (2 m)
  // Der Moment dieses Taktes fuer `k`, oder null: Ausschaltung durch einen Nahkaempfer, sonst die Falle, sonst der haerteste Nahkampf-Treffer.
  function tdmVerletzungQuelle(kaempfer,k,ereignisse){
    const nah=(i)=>{ const A=i!=null?kaempfer[i]:null; return A&&A!==k&&kzwKoerperNah(A)&&kzwDist(A,k)<=TDM_MOMENT.nah?A:null; };
    let ko=null, falle=null, treffer=null;
    for(const e of ereignisse){
      if(e.ziel!==k.idx)continue;
      if(e.typ==="ko"&&nah(e.wer))ko={von:e.wer, art:"ausschaltung"};
      else if(e.typ==="falle")falle={von:nah(e.von)?e.von:null, art:"falle"};
      else if((e.typ==="treffer"||e.typ==="schwachstelle")&&nah(e.wer)&&(!treffer||e.wucht>treffer.wucht))treffer={von:e.wer, art:"treffer", wucht:e.wucht};
    }
    return ko||falle||treffer;
  }
  // Die Wirkung ab jetzt. Gibt das Verhaeltnis neues zu altem Leben zurueck (Anzeige), null beim Ausscheiden.
  function tdmVerletzungAnwenden(k,V){
    if(V.vm.faktor<=0){ k.raus=true; k.rueckTakt=null; k.strafe=false; k.stand=0; return null; }
    const neu=V.neu(), anteil=k.stand0>0?k.stand/k.stand0:1, alt=k.stand0;
    for(const f of ["stand0","wucht","treffer","ermuedung","deckung","schwach","atem","befehl","klug"])k[f]=neu.k[f];
    k.stand=k.raus?0:Math.max(1,anteil*k.stand0);
    if(kampfLeichtAktiv()){ klZ(k).reg=klLebensRegen(gehoben(neu.p),neu.k.eigOhneMutator); kpZ(k).ar=kpAusdauerRegen(gehoben(neu.p),neu.k.eigOhneMutator); }
    return alt>0?k.stand0/alt:1;
  }
  function tdmVerletzungEintragen(kaempfer,k,V,q,t,Q,ereignisse){
    V.passiert=true;
    const vm=V.vm, A=q.von!=null?kaempfer[q.von]:null, abstandM=A?+(kzwDist(A,k)/44).toFixed(2):null, raus=vm.faktor<=0;
    const leben=tdmVerletzungAnwenden(k,V);
    if(!raus)TDM_VM_HALT.set(k,t+1);   // Bild = Wertung: wer im Bild liegt und sich haelt, tut im naechsten Takt nichts
    ereignisse.push({typ:"verletzung", wer:A?A.idx:null, ziel:k.idx, art:q.art, name:vm.name, schwere:vm.schwere, raus, ...(leben!=null?{leben:Math.round(leben*1000)/1000}:{})});
    TDM_VERLETZUNGEN_LOG.push({n:k.n, von:A?A.n:null, art:q.art, takt:t, anteil:+(t/Q.takte).toFixed(3), name:vm.name, schwere:vm.schwere, raus, abstandM});
  }
  // Nach den Schlaegen eines Taktes. `zwang` = das Gefecht endet jetzt (Seite ausgeloescht): wer noch aussteht, hat seinen Unfall jetzt.
  function tdmVerletzungPruefen(kaempfer,t,Q,ereignisse,zwang){
    for(const k of kaempfer){
      const V=TDM_VM.get(k); if(!V||V.passiert)continue;
      const anteil=t/Q.takte, raus=k.raus&&k.rueckTakt==null;
      if(raus&&k.platz){ V.passiert=true; continue; }   // Platzverweis: kein Moment mehr
      let q=(zwang||raus||anteil>=Math.max(TDM_MOMENT.abFrueh,V.vm.ab-TDM_MOMENT.vorlauf))?tdmVerletzungQuelle(kaempfer,k,ereignisse):null;
      if(!q){
        if(raus)q={von:null, art:"sturz"};   // faellt endgueltig, ohne dass ein Nahkaempfer dran war
        else if(!k.raus&&(zwang||anteil>=Math.min(V.vm.ab+TDM_MOMENT.spaet,TDM_MOMENT.ende)))q={von:null, art:"unfall"};
        else continue;
      }
      tdmVerletzungEintragen(kaempfer,k,V,q,t,Q,ereignisse);
    }
  }
  function tdmSchlagwechselRespawn(kaempfer,saat,N){
    TDM_BEGEGNUNGEN_LOG.length=0; TDM_SUPPORT_LOG.length=0; TDM_KARTEN_LOG.length=0; TDM_VERLETZUNGEN_LOG.length=0;
    const VM=kaempfer.some(k=>TDM_VM.has(k));
    const P=tdmRespP(), Z=TDM_ZWECK, Q=tdmRespZeiten(), wurf=(wer,takt,zweck)=>mdffaZufall(saat,wer,takt,zweck);
    const punkte=new Array(N).fill(0), rausTakt=new Array(N).fill(null), takte=[];
    const kern=arenaKernAktiv();
    const r10=(x)=>Math.round(x*10)/10;
    const KLA=kampfLeichtAktiv();   // K4: Ruestung/Durchdringung, Taumeln, Selbstheilung (sonst Zeichen fuer Zeichen wie vorher)
    const koerper=kaempfer.some(k=>k.rolle!=null);   // P8a: Rolle gesetzt = Aufstellung und Wege nach Rolle (sonst die Linien wie das erste Gefecht der Serie)
    if(koerper)kzwStartTdmKoerper(kaempfer,N); else kzwStartTdm(kaempfer,N,0);
    const F=KZW.tdm.feld;
    // P10: Schiedsrichter (82-05), nur mit Umschlag/Hebel; sonst null und das Gefecht rechnet wie vorher.
    const SCH=tdmSchiriAktiv()?tdmSchNeu(saat,F):null;
    // P9: Hindernisse (zwei Pappwaende, eine Stachelfalle) nur mit Koerper und der Flaeche von P8e; sonst null und das Gefecht rechnet wie in P8e.
    const HIND=koerper&&tdmHindernisAktiv()?kzwHindernisNeu():null;
    KZW_HIND_STAND=HIND;
    const KV=KLA&&koerper&&tdmVerhaltenAktiv();   // K2: Halt, Lage-Bewertung, wer schiesst steht, Erreichbarkeit (nur mit kampfLeicht und Koerper)
    KZW_VERH_AN=KV;
    const KP=KLA&&koerper&&tdmPusteAktiv();   // K3: Puste und Rueckzug (nur mit kampfLeicht und Koerper)
    KZW_PUSTE_AN=KP; KZW_PUSTE_LEER.clear();
    KZW_JAGD_ASS.clear();
    chaNeunStart();
    KZW_ROLLEN_AN=KLA&&koerper&&tdmRollenAktiv();   // T2: Rollen-Staffel (nur mit kampfLeicht, Koerper und Stempel tdmRollen)
    KZW_VERT_AN=KZW_ROLLEN_AN&&TDM_VERTEILUNG_EXPLIZIT!=="alt";   // T3: Ziel-Verteilung und Luft (gleicher Stempel; Hebel tdmVerteilung("alt") = Stand von T2)
    // Das eigene Tor: Seite 0 links, Seite 1 rechts, die Kaempfer der Seite untereinander gefaechert (kein Stapeln beim Zurueckkehren).
    for(let s=0;s<N;s++){
      const eigene=kaempfer.filter(k=>k.side===s), n=eigene.length;
      eigene.forEach((k,i)=>{ k.tor={x:s%2===0?F.x0+TDM_RESP.torAbstand:F.x1-TDM_RESP.torAbstand, y:r10(kzwKlemme(F.mitteY+(i-(n-1)/2)*TDM_RESP.torSpreizung,F.y0,F.y1))}; });
    }
    for(const k of kaempfer){ k.geboren=1; k.rueckTakt=null; k.schutz=false; k.leben=1; k.st.tode=0; }
    const SAM=tdmSammelnAktiv();   // 82-12
    const SK=koerper&&tdmSkillsAktiv()?tdmSkillStart(kaempfer):null;   // 82-15: Skills (nur mit Stempel tdmSkills)
    let skT=0;
    const RUHIG=tdmRuhigAktiv(); if(RUHIG)tdmRuhigStart(kaempfer);   // 82-13: seltener, haerter
    const schnapp=()=>({k:kaempfer.map(k=>({stand:r10(k.stand), raus:k.raus, x:Math.round(k.x), y:Math.round(k.y), ziel:k.kzwZiel, wert:r10(k.wert), schutz:k.schutz?1:0, ...(k.sam?{sm:1}:{}), ...(SK?tdmSkillSnap(SK,k,skT):{})})),
      punkte:punkte.slice(), rausTakt:rausTakt.slice(), ...(SCH?{s:tdmSchSnap(SCH)}:{})});
    const start=schnapp();
    const fuehrende=()=>{ const m=Math.max(...punkte); const l=[]; punkte.forEach((p,s)=>{ if(p===m)l.push(s); }); return l; };
    let gespielt=0, letzterTreffer=0;
    for(let t=1;t<=Q.takte+Q.verl;t++){
      if(rausTakt.some(x=>x!=null))break;                  // eine Seite ist ausgeloescht (nur nach der letzten Rueckkehr moeglich)
      if(t>Q.takte&&fuehrende().length<2)break;            // Verlaengerung nur bei Gleichstand, die naechste Ausschaltung entscheidet
      gespielt=t;
      const ereignisse=[];
      if(SK){ skT=t; tdmSkillTaktBeginn(SK,t); }
      // VERLETZUNG: wer aus der ersten Disziplin angeschlagen kommt, startet schon mit dem Abzug.
      if(VM&&t===1)for(const k of kaempfer){ const V=TDM_VM.get(k); if(V&&!V.passiert&&V.vm.ab<=0)tdmVerletzungEintragen(kaempfer,k,V,{von:null, art:"angeschlagen"},t,Q,ereignisse); }
      // CHARAKTER UND ANWEISUNGEN (20-06): einmal zu Beginn melden, wer welche Anweisung hat und ob die Figur hoert (Anzeige: Ruf an der Figur).
      if(t===1&&chaAn())for(const k of kaempfer){ const e=chaVon(k); if(e)ereignisse.push({typ:"anweisung", wer:k.idx, an:e.an, folgt:e.folgt, mgr:e.vonManager?1:0, ...(e.beute&&e.an==="jagd"?{ziel:e.beute.idx}:{})}); }
      // 0) DAS TOR: Rueckkehr (voller Stand, neuer Letzter Atem, Schutz im Rueckkehr-Takt), Schlussphase, Verlaengerung.
      if(t===Q.rueckLetzt+1&&t<=Q.takte)ereignisse.push({typ:"schlussphase"});
      if(t===Q.takte+1)ereignisse.push({typ:"verlaengerung"});
      for(const k of kaempfer){
        if(!k.raus||k.rueckTakt!==t)continue;
        if(k.strafe){   // P10: Rueckkehr aus der Zeitstrafe: am eigenen Tor, mit dem Stand von vorher, ohne Schutz
          k.strafe=false; k.raus=false; k.rueckTakt=null; k.x=k.tor.x; k.y=k.tor.y; k.kzwZiel=null; k.kzwHeilFuer=null; k.kzwSchutzFuer=null; k.kzwAbfangWarte=0; k.kzwRueck=0; k.kzwRueckWarte=0; k.kzwKiteWarte=0;
          ereignisse.push({typ:"rueckkehr", wer:k.idx, x:k.x, y:k.y, strafe:true});
          continue;
        }
        if(KP){ const z=kpZ(k); z.puste=KZW_PUSTE.vorrat; z.leer=false; }
        k.raus=false; k.rueckTakt=null; k.stand=k.stand0; k.atemWeg=false; k.geboren=t; k.leben++; k.x=k.tor.x; k.y=k.tor.y; k.kzwZiel=null; k.kzwHeilFuer=null; k.kzwSchutzFuer=null; k.kzwAbfangWarte=0; k.kzwRueck=0; k.kzwRueckWarte=0; k.kzwKiteWarte=0; k.schutz=Q.schutz>0;
        ereignisse.push({typ:"rueckkehr", wer:k.idx, x:k.x, y:k.y});
        if(SAM){ k.sam=null; k.zurueck=t; }
      }
      if(SAM)tdmSamTakt(kaempfer,t,Q,punkte,ereignisse,N);
      // P9: Vorwarnung der Stachelfalle im Takt vor dem Ausloesen (rote Platten); reine Meldung
      if(HIND&&kzwFalleAuslosen(t+1)&&t+1<=Q.takte+Q.verl)ereignisse.push({typ:"falle-warn", x:HIND.falle.x, y:HIND.falle.y});
      if(SCH)tdmSchTaktStart(SCH,kaempfer);   // P10: der Schiri laeuft unter das Geschehen
      // K4 SELBSTHEILUNG: am Taktanfang, nur wer steht und nicht voll ist; ausserhalb des Gefechts (seit mehr als einem Takt nicht getroffen) doppelt. Eine Sammel-Meldung je Takt (Anzeige: die Lebensleiste steigt).
      if(KLA){
        const l=[];
        for(const k of kaempfer){
          if(k.raus||k.stand<=0||k.stand>=k.stand0)continue;
          const z=klZ(k), ruhe=t-z.treffT>=2;
          const h=Math.min(k.stand0-k.stand, Q.taktWand*(KL.regGrund+KL.regSpanne*z.reg/100)*k.stand0*(ruhe?KL.ruheFaktor:1));
          if(h<0.05)continue;
          k.stand+=h; l.push([k.idx,r10(h)]);
        }
        if(l.length)ereignisse.push({typ:"regen", l});
      }
      if(KP){ KZW_PUSTE_LEER.clear(); for(const k of kaempfer)if(!k.raus&&kpZ(k).puste<KZW_PUSTE.schwelle)KZW_PUSTE_LEER.add(k); }   // K3: wer unter der Schwelle steht, laeuft und schlaegt in diesem Takt schwaecher
      // 1) ZIELWAHL auf dem Stand vom Taktbeginn (wie das alte Gefecht; wer nicht auf dem Feld steht, wird weder gewaehlt noch waehlt er).
      const angriffe=[];
      for(const A of kaempfer){
        if(A.raus||A.sam)continue;
        const feinde=kaempfer.filter(B=>!B.raus&&B.side!==A.side&&!(SAM&&(B.sam||B.schutz)));
        if(!feinde.length)continue;
        const {ziel,schwach,grund}=kzwWahl("tdm",A,feinde,kaempfer,t,wurf,A.schwach);
        if(schwach)A.st.schwachstellen++;
        angriffe.push({A,ziel,schwach,...(grund?{grund,grundZiel:ziel}:{})});
      }
      if(KV)kzwEinsatz(angriffe,kaempfer,t,wurf);   // K2: Halt und Lage-Bewertung (Luecke schliessen, jagen) auf dem Stand vom Taktbeginn
      if(KZW_ROLLEN_AN)kzwRollenZiele(angriffe,kaempfer);   // T2b: Verfolger brechen an der gegnerischen Hinterreihe ab, Assassinen jagen seltener (nur Stempel tdmRollen)
      // P8a: Zielwechsel (Neubewertung): wer seinem Ziel nicht herankam und jetzt ein anderes waehlt, meldet das (Anzeige-Ereignis); `kzwAbst0` = Abstand zum Ziel vor dem Weg dieses Taktes.
      if(koerper){ const kopf=kaempfer[0]; if(kopf.kzwWechselAlle>0)kopf.kzwWechselAlle--; }   // hoechstens eine Meldung je 5 Takte im ganzen Gefecht (sonst stapeln sich die Texte)
      if(koerper)for(const x of angriffe){
        const A=x.A, alt=A.kzwZiel!=null?kaempfer[A.kzwZiel]:null;
        if(A.kzwWarte>0)A.kzwWarte--;
        if(!alt||alt===x.ziel||A.kzwWarte>0||kaempfer[0].kzwWechselAlle>0||(VM&&TDM_VM_HALT.get(A)===t))continue;
        const nichtRan=kzwKoerperNah(A)&&A.kzwKomme===false&&!alt.raus&&A.kzwAbst0!=null&&(A.kzwAbst0-kzwDist(A,alt))<KZW_KOERPER.ziel.nichtRanAb;   // lief hinterher und kam nicht heran
        const jagd=kzwKoerperArt(A)==="assassine"&&(x.ziel.rolle==="fernkampf"||x.ziel.rolle==="magie"||x.ziel.rolle==="heiler")&&!(alt.rolle==="fernkampf"||alt.rolle==="magie"||alt.rolle==="heiler")&&!A.kzwJagd;   // die Jagd wird je Assassine nur einmal gemeldet
        if(nichtRan||jagd||x.einsatz){ ereignisse.push({typ:"zielwechsel", wer:A.idx, ziel:x.ziel.idx}); A.kzwWarte=6; kaempfer[0].kzwWechselAlle=5; if(jagd)A.kzwJagd=true; }
      }
      // P8b: wer heilt, wer schuetzt, wer greift an (Nutzen je Takt neu, 82-01 kzwUnterstuetzung); danach laufen alle ihre Wege (Heiler zum Patienten, Schuetzer zwischen Schuetzling und Angreifer).
      const stuetz=koerper&&tdmSupportAktiv();
      const frontAn=stuetz&&tdmFrontAktiv();   // P8c: Rueckzug braucht den Heiler (Heilen gilt), Front-Linie und Ausweichen gelten mit
      if(frontAn)kzwRueckzug(angriffe,kaempfer);
      if(stuetz)kzwUnterstuetzung(angriffe,kaempfer,t,wurf);
      // NEUN WERTE (20-10): was der Charakter in diesem Takt entschieden hat (nur gemeldet, wenn die Wahl so stehen blieb) und wer unter Druck zoegert.
      for(const x of angriffe){
        const A=x.A; if(!chaNeunVon(A))continue;
        if(x.grund&&x.ziel===x.grundZiel){
          const F=x.grund.fuehrer;
          if(F)chaNeunMelden(ereignisse,F,F.idx,"fuehrt",t,x.ziel.idx);
          else chaNeunMelden(ereignisse,A,A.idx,x.grund.art,t,x.ziel.idx);
        }
        if(x.treu&&x.schutz)chaNeunMelden(ereignisse,A,A.idx,"treu",t,x.schutz.idx);
        if(x.nervoes)chaNeunMelden(ereignisse,A,A.idx,"weicht",t);
        if(x.bleibt)chaNeunMelden(ereignisse,A,A.idx,"bleibt",t);
        const eng=(s)=>kaempfer.filter(k=>!k.raus&&(k.side===A.side)===s&&kzwDist(A,k)<=CHN.zoegern.druckNah).length;
        const druck=A.stand<A.stand0*CHN.zoegern.druckStand||eng(false)>eng(true);
        if(!x.rueck&&!x.weg&&chaNeunZoegert(A,t,druck,wurf(A.idx,t,CHA_ZWECK+17)))chaNeunMelden(ereignisse,A,A.idx,"zoegert",t,null,true);
      }
      if(SAM)tdmSamZiele(angriffe,kaempfer);   // 82-12: auch nach allen Umlenkungen ist kein Geschuetzter ein Ziel
      if(koerper)for(const x of angriffe)x.A.kzwAbst0=kzwDist(x.A,x.ziel);
      const liegt=(k)=>VM&&TDM_VM_HALT.get(k)===t;   // Verletzung im Takt davor: liegt am Boden
      const steht=(k)=>(KLA&&klZ(k).taumelT===t)||liegt(k)||chaNeunSteht(k,t)||(!!SK&&tdmSkillEis(SK,k,t));
      const taumelnde=KLA||VM||chaNeunAn()||SK?kaempfer.filter(k=>!k.raus&&steht(k)).map(k=>({k,x:k.x,y:k.y})):null;   // K4: wer taumelt (oder verletzt liegt), bleibt stehen
      const vorOrt=KP?new Map(kaempfer.map(k=>[k,{x:k.x,y:k.y}])):null;
      const drang=SAM&&koerper&&t-letzterTreffer>TDM_SAMMELN.stille?new Map(kaempfer.map(k=>[k,{x:k.x,y:k.y}])):null;
      const vorSk=SK?new Map(kaempfer.map(k=>[k,{x:k.x,y:k.y}])):null;
      kzwBewegen("tdm",angriffe,kaempfer,koerper,KV);
      if(drang)tdmSamDrang(angriffe,drang);
      if(taumelnde)for(const q of taumelnde){ q.k.x=q.x; q.k.y=q.y; }
      if(SAM)tdmSamBewegen(kaempfer,N,F);
      const muedeSk=SK?(k)=>(KP?(KZW_PUSTE_LEER.has(k)?1-KZW_PUSTE.malus:1):1)*(RUHIG?tdmRuhigMal(k):1):null;
      if(SK)tdmSkillBewegung(SK,angriffe,vorSk,t,muedeSk);
      if(RUHIG)for(const x of angriffe)if((x.reicht||x.wandSchlag)&&!steht(x.A))x.pause=!tdmRuhigDarf(x.A);   // 82-13: diese Gelegenheit nutzt er nicht (auch keine Puste dafuer)
      if(SK)tdmSkillWaehlen(SK,angriffe,kaempfer,t,muedeSk,steht,ereignisse,Q);   // 82-15: Skill statt Schlag
      // K3 PUSTE: Kosten dieses Taktes aus dem tatsaechlichen Weg und der Aktion (Schlag/Schuss/Heilen nur, wenn er sie auch ausfuehrt), Erholung, Meldungen. Wer taumelt, steht und erholt sich voll.
      if(KP){
        const KK=KZW_PUSTE, schr=KZW.tdm.schritt;
        for(const x of angriffe){
          const A=x.A, z=kpZ(A), taumelt=steht(A), o=vorOrt.get(A), d=Math.hypot(A.x-o.x,A.y-o.y);
          let kost=0;
          const schrA=schr*tdmTempoFaktor(A);
          if(!taumelt){
            if(x.rueck||x.weg||x.kite||(x.einsatz&&d>=0.9*schrA))kost=KK.kosten.sprint; else if(d>KK.laufAnteil*schrA)kost=KK.kosten.lauf;
            if(x.reicht&&(!x.pause||x.skill)&&!x.rueck&&!x.weg&&!x.kite)kost+=KK.kosten.schlag;
          }
          const reg=KK.ruhe.grund+KK.ruhe.spanne*z.ar/100;
          z.puste=Math.max(0,Math.min(KK.vorrat,z.puste-kost+(kost===0?reg:reg*KK.kampfErholung)));
          if(!z.leer&&z.puste<KK.schwelle){ z.leer=true; ereignisse.push({typ:"puste", wer:A.idx, art:"leer"}); }
          else if(z.leer&&z.puste>=KK.erholt){ z.leer=false; ereignisse.push({typ:"puste", wer:A.idx, art:"zurueck"}); }
        }
      }
      for(const x of angriffe){ x.A.kzwZiel=x.heilen?null:x.ziel.kzwI; if(koerper)x.A.kzwKomme=!!x.reicht; }
      if(koerper)for(const x of angriffe)if(x.rempler){ ereignisse.push({typ:"rempler", wer:x.A.idx, ziel:x.rempler.idx}); }
      // P8c: Anzeige-Ereignisse. Rueckzug: im ersten Takt (ziel = der Heiler). Ausweichen: nur alle `meldeAlle` Takte im ganzen Gefecht gemeldet (ziel = der Gegner, vor dem er weicht); die Bewegung selbst geschieht immer.
      if(frontAn){
        const kopf=kaempfer[0]; if(kopf.kzwAusweichAlle>0)kopf.kzwAusweichAlle--;
        for(const x of angriffe){
          if(liegt(x.A))continue;
          if(x.rueckStart&&x.rueck)ereignisse.push({typ:"rueckzug", wer:x.A.idx, ziel:x.rueck.idx});
          else if(x.rueckStart&&x.weg)ereignisse.push({typ:"rueckzug", wer:x.A.idx, ziel:x.weg.idx, weg:1});   // K3: ohne Heiler weg vom Gegner (ziel = der Gegner, vor dem er weicht)
          else if(x.kite&&!(kopf.kzwAusweichAlle>0)){ ereignisse.push({typ:"ausweichen", wer:x.A.idx, ziel:x.kite.idx}); kopf.kzwAusweichAlle=KZW_KOERPER.front.meldeAlle; }
        }
      }   // P8a: Anzeige-Ereignis, aendert keine Wertung
      // 2) SCHLAEGE, gleichzeitig. Ermuedung zaehlt ab der Rueckkehr (Alter des Lebens), Schutz nimmt dem Schlag von und auf die Figur 60 % des Taktes.
      const schadenJe=new Map();
      const koKontext=[];
      const muedeGrund=KP?(k)=>(KZW_PUSTE_LEER.has(k)?1-KZW_PUSTE.malus:1):(k)=>{ const a=t-k.geboren+1; return a>=P.muedeAb?Math.max(0.3,1-P.muedigkeit*(a-P.muedeAb+1)*k.ermuedung):1; };   // K3: unter Puste ersetzt die Puste die starre Regel ab Takt 10
      const muede=RUHIG?(k)=>muedeGrund(k)*tdmRuhigMal(k):muedeGrund;   // 82-13: wer seltener zuschlaegt, trifft um den Kehrwert staerker (Schlag, Schuss, Heilung)
      const sf=(k)=>k.schutz?1-Q.schutz:1;
      // P8b HEILEN: im selben Mass wie Schaden (Wucht x Muedigkeit x Befehl x Trefferchance x (1 - Grunddeckung)), nur auf dem Stand vom Taktbeginn und nur bis zum vollen Leben; der Heiler schlaegt in dem Takt nicht zu.
      // Die Heilung zaehlt im Impact wie Schaden (`KZW_KOERPER.heilen.wert`), damit ein Heiler nicht schlechter dasteht als jemand, der Schaden macht.
      const KH=KZW_KOERPER.heilen, KS=KZW_KOERPER.schutz;
      if(stuetz)for(const x of angriffe){
        if(!x.heilen||!x.reicht||x.pause)continue;
        if(steht(x.A))continue;   // K4: wer taumelt (oder liegt), verliert seine Aktion
        const H=x.A, Pt=x.patient; if(Pt.raus||Pt.stand<=0||Pt.stand>=Pt.stand0)continue;
        const h=Math.min(Pt.stand0-Pt.stand, H.wucht*muede(H)*H.befehl*H.treffer*(1-P.deckung.basis)*KH.faktor*sf(H)); if(h<0.05)continue;
        const rettung=Pt.stand<Pt.stand0*0.3;
        Pt.stand+=h; H.wert+=h*KH.wert; H.st.geheilt=(H.st.geheilt||0)+h; if(tdmHeilPaar(H,Pt)){ H.st.heilZahl=(H.st.heilZahl||0)+1; Pt.st.hilfeBekommen=(Pt.st.hilfeBekommen||0)+1; }
        const he={typ:"heilen", wer:H.idx, ziel:Pt.idx, heil:r10(h)}; ereignisse.push(he); if(rettung)TDM_RETTUNG.add(he);
        tdmBegegnungLegen(rettung?"rettung":"hilfe",H,Pt);   // B4: Nachlese fuer die Beziehungen (Heiler = Helfer, Patient = Empfaenger)
      }
      // P8b ABFANGEN: ein Nahkaempfer, der in diesem Takt einen Mitspieler deckt (x.schutz) und beim Treffer auf ihn wirklich dicht dran steht (`KS.reich`), faengt EINEN Treffer je Takt mit Chance p ab:
      // der Schaden trifft ihn mit seiner Deckung, nicht den Schuetzling. Event "abfang" vor dem Treffer-Event (das jetzt ihn als Ziel traegt).
      const decker=stuetz?angriffe.filter(x=>x.schutz&&!x.A.raus&&!liegt(x.A)&&!(SK&&tdmSkillEis(SK,x.A,t))).map(x=>({D:x.A,ward:x.schutz})):[];
      const abgefangen=new Set();
      const gestossen=new Map();   // P10 Dreck „Falle“: Gegner -> {von, x, y}; der Stoss wirkt nach den Schlaegen des Taktes (Bild = Wertung: kein Schlag danach)
      for(const x of angriffe){
        const {A,ziel,schwach}=x;
        if(x.heilen||x.pause)continue;
        if(steht(A))continue;   // K4: wer taumelt (oder liegt), verliert seine Aktion (auch Anlauf und Schuss)
        if(HIND&&!x.rueck&&!x.kite&&!x.weg){
          // P9 DECKUNG UND DURCHBRUCH: ein Schlag oder Schuss, dessen Linie eine intakte Pappe kreuzt, trifft die Pappe statt des Ziels; wer vor einer Pappe steht und nicht herumkommt, schlaegt sie ein.
          const kr=x.reicht?kzwWandKreuzung(HIND,A,ziel):(x.wandSchlag&&kzwWandIntakt(HIND.waende[x.wandSchlag.wi],x.wandSchlag.j)?{wi:x.wandSchlag.wi,j:x.wandSchlag.j}:null);
          if(kr){
            const w=HIND.waende[kr.wi], sy=kzwWandSegY(w,kr.j), wd=A.wucht*muede(A)*A.befehl*sf(A);
            const bricht=kzwWandSchaden(HIND,kr.wi,kr.j,wd,t);
            ereignisse.push({typ:"wand", wer:A.idx, wand:kr.wi, seg:kr.j, wucht:r10(wd), hp:bricht?0:Math.max(0.1,r10(w.seg[kr.j].hp)), x:w.x, y:r10(sy.yc)});
            if(bricht)ereignisse.push({typ:"wand-bricht", wer:A.idx, wand:kr.wi, seg:kr.j, x:w.x, y:r10(sy.yc)});
            continue;
          }
        }
        if(!x.reicht){ if(x.rueck||x.kite||x.weg)continue; ereignisse.push({typ:"anlauf", wer:A.idx, ziel:ziel.idx}); continue; }   // P8c: Rueckzug und Ausweichen sind kein Anlauf
        // P10 DRECK (82-05): nur mit Schiri, nur ein Nahkaempfer auf echter Naehe (<= 2 m). Die KI entscheidet bewusst (Nutzen gegen Risiko); Stoss in die Falle ersetzt den Schlag.
        let dreck=null;
        if(SCH&&koerper&&kzwKoerperNah(A)&&kzwDist(A,ziel)<=KZW_KOERPER.flaeche.nahMax){
          const sp=HIND&&kzwFalleAuslosen(t)&&!gestossen.has(ziel)?tdmDreckSchubsPunkt(HIND.falle,A,ziel):null;
          const dmgN=A.wucht*muede(A)*A.befehl*(1-ziel.deckung)*sf(A)*sf(ziel);
          if(sp){
            const fd=HIND.falle.schaden*ziel.stand0*sf(ziel);
            if(tdmDreckVersuch(SCH,Q,kaempfer,"falle",A,ziel,t,punkte,(fd-A.treffer*dmgN)/ziel.stand0,fd>=ziel.stand?0.35:(1-ziel.stand/ziel.stand0)*0.3,ereignisse,sp)){ gestossen.set(ziel,{von:A,x:sp.x,y:sp.y}); continue; }
          }else if(ziel.schutz){
            const voll=A.wucht*muede(A)*A.befehl*(1-ziel.deckung)*sf(A);
            if(tdmDreckVersuch(SCH,Q,kaempfer,"camp",A,ziel,t,punkte,voll*Q.schutz*A.treffer/ziel.stand0,0,ereignisse))dreck="camp";
          }else{
            const hy=tdmDreckHinten(angriffe,A,ziel);
            if(hy){
              const dmgD=A.wucht*muede(A)*(1+P.schwachstelle.bonus)*A.befehl*sf(A)*sf(ziel), normal=A.treffer*dmgN*(schwach?1+P.schwachstelle.bonus:1);
              if(tdmDreckVersuch(SCH,Q,kaempfer,"heiler",A,ziel,t,punkte,(dmgD-normal)/ziel.stand0,(dmgD>=ziel.stand?0.3:0)+(hy.patient.stand<hy.patient.stand0*0.3?0.15:0),ereignisse))dreck="heiler";
            }
          }
        }
        A.st.schlaege++;
        if(dreck!=="heiler"&&wurf(A.idx,t,Z.treffer)>=A.treffer){
          ereignisse.push({typ:"daneben", wer:A.idx, ziel:ziel.idx});
          continue;
        }
        let Zi=ziel;
        let dmg=A.wucht*muede(A)*(schwach||dreck==="heiler"?1+P.schwachstelle.bonus:1)*A.befehl*(1-(dreck==="heiler"?0:ziel.deckung))*sf(A)*(dreck==="camp"?1:sf(ziel));   // P10 Dreck: Camping ohne Rueckkehrschutz, Heiler von hinten ohne Deckung
        const dk=decker.filter(y=>y.ward===ziel&&!abgefangen.has(y.D)&&y.D!==A&&kzwDist(y.D,ziel)<=KS.reich&&(!(koerper&&tdmFlaecheAktiv()&&kzwKoerperNah(A))||kzwDist(y.D,A)<=KZW_KOERPER.flaeche.nahMax)).sort((p,q)=>kzwDist(p.D,ziel)-kzwDist(q.D,ziel)||p.D.idx-q.D.idx)[0];
        if(dk&&wurf(dk.D.idx*16+A.idx,t,Z.abfang)<kzwKlemme(KS.p+KS.pKlug*((dk.D.klug!=null?dk.D.klug:0.5)-0.5),0.05,0.95)){
          const D=dk.D; abgefangen.add(D); Zi=D; D.kzwAbfangWarte=KS.warte;
          dmg=A.wucht*muede(A)*(schwach?1+P.schwachstelle.bonus:1)*A.befehl*(1-D.deckung)*sf(A)*sf(D);
          D.wert+=dmg*KS.wert; D.st.abgefangen=(D.st.abgefangen||0)+dmg; D.st.abfangZahl=(D.st.abfangZahl||0)+1; ziel.st.hilfeBekommen=(ziel.st.hilfeBekommen||0)+1;
          ereignisse.push({typ:"abfang", wer:D.idx, ziel:ziel.idx, von:A.idx, wucht:r10(dmg)});
          tdmBegegnungLegen("hilfe",D,ziel);   // B4: Nachlese (Abfaenger = Helfer, Schuetzling = Empfaenger)
        }
        if(SK){ const es=tdmSkillEinsteck(SK,Zi,t); dmg*=(x.skillMal!=null?x.skillMal:1); if(es<1){ tdmSkillEisGehalten(SK,Zi,dmg*(1-es)); dmg*=es; } dmg=tdmSkillSchildSchluckt(SK,Zi,dmg,ereignisse); }
        let kl=null;
        if(KLA){ kl=klTreffer(A,Zi); dmg*=kl.mal; klZ(Zi).treffT=t; }   // K4: Ruestung gegen Durchdringung (Tabellenwert), Treffer unterbricht die Ruhe-Heilung
        Zi.stand-=dmg; A.wert+=dmg; A.st.wucht+=dmg; A.st.treffer++;
        const m=schadenJe.get(Zi)||new Map(); m.set(A,(m.get(A)||0)+dmg); schadenJe.set(Zi,m);
        ereignisse.push({typ:schwach?"schwachstelle":"treffer", wer:A.idx, ziel:Zi.idx, wucht:r10(dmg), ...(kl&&kl.durch?{durch:1}:{})});
        // K4 TAUMELN: nur ein Treffer mit Durchdringung 3, der nicht tot macht, mit 12 %; dann ein Takt ohne Aktion, danach vier Takte immun.
        if(kl&&kl.d===3&&Zi.stand>0&&!Zi.raus){
          const zz=klZ(Zi);
          if(zz.immunBis<t&&wurf(A.idx*16+7,t,KL.taumelZweck)<KL.taumelP){ zz.taumelT=t+1; zz.immunBis=t+1+KL.immunTakte; ereignisse.push({typ:"taumeln", wer:A.idx, ziel:Zi.idx}); }
        }
      }
      // P9 STACHELFALLE: im Ausloese-Takt trifft sie jeden, der am Ende des Taktes in der Ellipse steht (auch das eigene Team); mit Chance (Klugheit) springt einer ueber die Stacheln (bleibt stehen, nimmt keinen Schaden; nie ein Ortswechsel nach den Schlaegen: Bild = Wertung). Kein Schuetze: ein Fall daran gibt keinen Punkt.
      if(HIND&&kzwFalleAuslosen(t)){
        const FA=HIND.falle;
        for(const [z,g] of gestossen)if(!z.raus&&z.stand>0){ z.x=g.x; z.y=g.y; }   // P10: der Gestossene steht jetzt in der Ellipse (der Stoesser hat dafuer nicht geschlagen)
        ereignisse.push({typ:"falle-an", x:FA.x, y:FA.y});
        for(const k of kaempfer){
          if(k.raus||k.stand<=0||!kzwFalleDrin(FA,k))continue;
          const kl=k.klug!=null?k.klug:0.5, gs=gestossen.get(k);
          if(!gs&&wurf(k.idx,t,KZW_ZWECK_FALLE)<FA.ausweich+FA.ausweichKlug*kl){
            ereignisse.push({typ:"falle-aus", wer:k.idx});
            continue;
          }
          const fd=FA.schaden*k.stand0*sf(k)*(SK?tdmSkillEinsteck(SK,k,t):1);
          k.stand-=fd;
          if(gs){ const m=schadenJe.get(k)||new Map(); m.set(gs.von,(m.get(gs.von)||0)+fd); schadenJe.set(k,m); gs.von.wert+=fd; gs.von.st.wucht+=fd; }   // P10: Dreck „Falle“: der Schaden (und ein K.o. daran) geht auf das Konto des Stoessers
          ereignisse.push({typ:"falle", ziel:k.idx, wucht:r10(fd), x:FA.x, y:FA.y, ...(gs?{von:gs.von.idx}:{})});
        }
      }
      if(SK)tdmSkillFeuer(SK,t,vorSk,schadenJe,ereignisse,muedeSk,sf);
      // 3) WER FAELLT? Letzter Atem je Leben; sonst K.o. (gutgeschrieben dem, der in diesem Takt den meisten Schaden gemacht hat). Rueckkehr zu Beginn des dritten Folgetakts,
      // ausser der Fall liegt schon in der Schlussphase (Fall-Takt nach rueckLetzt): dann bleibt die Figur liegen.
      for(const k of kaempfer){
        if(k.raus||k.stand>0)continue;
        if(!k.atemWeg&&wurf(k.idx,t,Z.atem)<k.atem){
          k.atemWeg=true; k.stand=1; ereignisse.push({typ:"atem", wer:k.idx}); continue;
        }
        k.raus=true; k.rausTakt=t; k.stand=0; k.st.tode++;
        k.rueckTakt=t<=Q.rueckLetzt?t+1+Q.rueck:null;   // Pruefung auf den FALL-Takt: wer vor 0:30 faellt, kommt zurueck (auch ueber die Schlussgrenze hinaus)
        const m=schadenJe.get(k);
        let bester=null,bw=-1;
        if(m)for(const [A,w] of m)if(w>bw||(w===bw&&A.idx<bester.idx)){bester=A;bw=w;}
        const vorKo=kern?punkte.slice():null;
        if(bester){ bester.wert+=P.wertung.ko; bester.st.kos++; punkte[bester.side]++; }
        ereignisse.push({typ:"ko", wer:bester?bester.idx:null, ziel:k.idx});
        if(bester)tdmBegegnungLegen("ausgeschaltet",bester,k);   // B4: Nachlese (Taeter = Akteur, Ausgeschalteter = Ziel; bei Fernschuessen ist der Abstand zu gross, die Buchung zaehlt sie dann nicht)
        if(kern)koKontext.push({e:ereignisse[ereignisse.length-1], vor:vorKo, gewinner:bester?bester.side:null, opfer:k.side});
        if(bester&&!bester.raus&&bester.stand>0&&chaNeunPose(bester,t,wurf(bester.idx,t,CHA_ZWECK+18)))chaNeunMelden(ereignisse,bester,bester.idx,"pose",t,null,true);
      }
      if(SCH)tdmSchStrafenAnwenden(SCH,t);   // P10: Zeitstrafe und Platzverweis wirken (vor der Pruefung „ausgeloescht“)
      if(VM)tdmVerletzungPruefen(kaempfer,t,Q,ereignisse,false);
      // 4) AUSGELOESCHT: eine Seite ohne Stehende UND ohne ausstehende Rueckkehr ist raus (nur in der Schlussphase moeglich); das Spiel endet mit diesem Takt.
      for(let s=0;s<N;s++){
        if(rausTakt[s]!=null||kaempfer.some(k=>k.side===s&&(!k.raus||k.rueckTakt!=null)))continue;
        rausTakt[s]=t; ereignisse.push({typ:"seite-raus", side:s});
      }
      if(VM&&rausTakt.some(x=>x!=null))tdmVerletzungPruefen(kaempfer,t,Q,ereignisse,true);
      // PRAESENZ nur auf dem Feld (wer in diesem Takt fiel, bekommt sie nicht, wie im alten Format).
      for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt;
      // Der Schutz endet 1,5 s nach der Rueckkehr, also noch in diesem Takt.
      if(SAM&&ereignisse.some(e=>e.typ==="treffer"||e.typ==="schwachstelle"))letzterTreffer=t;
      const schutzEnde=kaempfer.filter(k=>k.schutz);
      for(const k of schutzEnde)if(!k.raus)ereignisse.push({typ:"schutz-ende", wer:k.idx});
      if(kern)tdmTaktMarkieren(ereignisse,koKontext);
      const tkEintrag={t, ereignisse, ...schnapp()}; takte.push(tkEintrag);
      if(KP)KP_TAKT.set(tkEintrag,kaempfer.map(k=>Math.round(kpZ(k).puste)));
      for(const k of schutzEnde)k.schutz=false;
    }
    const verlaengert=gespielt>Q.takte, ausgeloescht=rausTakt.some(x=>x!=null);
    const ende=ausgeloescht?"ausgeloescht":(verlaengert?"verlaengerung":"zeit");
    // Wer nach einer Loeschung allein auf dem Feld steht, steht die restlichen Takte (Praesenz wie im alten Format), sonst kostete ein schneller Sieg Punkte.
    if(ausgeloescht&&gespielt<Q.takte)for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt*(Q.takte-gespielt);
    // Wie das Spiel entschieden wurde: "zeit" (mehr Ausschaltungen nach 4:00), "ausschaltung" (die naechste in der Verlaengerung), "impact" (nach 30 s Gleichstand der hoehere Team-Impact).
    const entscheidung=fuehrende().length>1?"impact":(verlaengert?"ausschaltung":"zeit");
    const ergebnis={kaempfer, punkte, rausTakt, gespielt, ende, entscheidung, start, takte,
      regel:{takte:Q.takte, rueck:Q.rueck, schutz:Q.schutz, rueckLetzt:Q.rueckLetzt, schluss:Q.schluss, verl:Q.verl, taktWand:Q.taktWand, dehnung:Q.dehnung, taktSek:Q.taktSek, spielSek:Q.spielSek}};
    if(koerper)TDM_KOERPER_ROLLEN.set(ergebnis,kaempfer.map(k=>k.rolle||"nahkampf"));
    if(SCH)ergebnis.schiri=tdmSchBeschreibung(SCH);
    if(HIND){ ergebnis.hind=kzwHindernisBeschreibung(HIND); ergebnis.hindEnde=HIND.waende.map(w=>w.seg.map(sg=>({hp:r10(sg.hp), bruch:sg.bruch}))); }
    KZW_HIND_STAND=null; KZW_VERH_AN=false; KZW_PUSTE_AN=false; KZW_ROLLEN_AN=false; KZW_VERT_AN=false; KZW_PUSTE_LEER.clear();
    return ergebnis;
  }
  function tdmGefechtRespawn(seiten,saat,jeSeite){
    const N=seiten.length;
    if(N<2)throw new Error("tdmGefecht: braucht mindestens zwei Seiten, bekam "+N+".");
    const k=jeSeite||seiten[0].length||ARENA_ART.tdm.jeSeite;
    const rollen=slotsVon("tdm").slice(0,Math.max(1,Math.min(6,Math.round(k))));
    const saatN=normalisiereSaat(saat);
    const PR=tdmRespP();
    let idx=0;
    const kaempfer=[];
    seiten.forEach((team,side)=>{
      team.forEach((p,i)=>{
        const slotId=rollen[i%rollen.length].id;
        const kf=tdmKaempfer(p,side,slotId,SLOTVON[slotId],idx++,PR);
        tdmRuhigMerken(kf,p);   // 82-13
        tdmSkillMerken(kf,p);   // 82-15
        tdmLaufWertSetzen(kf,p);   // 82-10: Lauf-Wert fuer die Anzeige
        const vm=verletzungsPlan(p,"tdm");
        if(vm){ const i=kf.idx; TDM_VM.set(kf,{vm, passiert:false, neu:()=>{ const ps=verletzungsSchwaechen(p,vm.faktor); return {p:ps, k:tdmKaempfer(ps,side,slotId,SLOTVON[slotId],i,PR)}; }}); }
        if(p&&p.beziehungen&&typeof p.beziehungen==="object")kf.beziehung=p.beziehungen;   // P8c: Freund/Rivale (optional, -1..1 je Name); heute ohne Datenquelle
        if(tdmSchiriAktiv())TDM_SCH_DI.set(kf,kontaktProfil(p,kf.pers).di);   // P10: Regler Disziplin fuer die Foul-Neigung
        if(tdmKoerperAktiv())kf.rolle=tdmKoerperRolleVon(p);   // P8a: nahkampf|fernkampf|magie|heiler|assassine (am Kaempfer, nicht im Protokoll)
        // CHARAKTER UND ANWEISUNGEN (23.12., 20-06): nur unter dem Stempel; der Wurf "hoert die Figur?" kommt aus der Spielsaat (kein rr()).
        chaNeunSetzen(kf,p);
        if(chaAn())chaSetzen(kf,p,place[p.n]&&place[p.n].d==="tdm"?place[p.n].anweisung:null,kf.rolle!=null?kzwKoerperArt(kf):null,kf.pers,mdffaZufall(saatN,kf.idx,0,CHA_ZWECK));
        if(kampfLeichtAktiv()){ klZ(kf).reg=klLebensRegen(gehoben(p),kf.eigOhneMutator); kpZ(kf).ar=kpAusdauerRegen(gehoben(p),kf.eigOhneMutator); }   // K4: Lebens-Regeneration (nur unter dem Stempel kampfLeicht)
        kaempfer.push(kf);
      });
    });
    if(chaAn())chaBeute(kaempfer,k2=>k2.side,k2=>k2.eig,(a,b)=>kzwBeziehung(a,b));
    const g=tdmSchlagwechselRespawn(kaempfer,saatN,N);
    const lebend=Array.from({length:N},(_,s)=>kaempfer.filter(x=>x.side===s&&!x.raus).length);
    const teamWert=Array.from({length:N},(_,s)=>kaempfer.filter(x=>x.side===s).reduce((a,x)=>a+x.wert,0));
    // RANG: Ausschaltungen, bei Gleichstand (nach der Verlaengerung) der Team-Impact; Lebende und Ausscheidezeit zaehlen hier nicht.
    const pl=bfPodPlatzierungAus(N,g.punkte,new Array(N).fill(0),new Array(N).fill(null),teamWert,true);
    const summe=kaempfer.reduce((a,x)=>a+Math.max(0,x.wert),0)||1;
    // BUCHUNG: der Seitenstand sind die Ausschaltungen; entscheidet der Team-Impact bei Gleichstand, bekommt der Sieger einen Entscheidungspunkt dazu (sonst buchte das Spiel ein Unentschieden).
    // Letzter Gleichstandsbrecher (P7c): ist selbst der Team-Impact auf drei Stellen gleich, entscheidet die Saat (deterministisch, nie ein Unentschieden).
    const impactSieger=g.entscheidung==="impact"?(pl.sieger!=null?pl.sieger:(Math.abs(Math.floor(saatN))%N)):null;
    for(const x of kaempfer)if(x.st.heilZahl||x.st.abfangZahl||x.st.hilfeBekommen)TDM_SUPPORT_LOG.push({n:x.n, geheilt:+(x.st.geheilt||0).toFixed(1), heilZahl:x.st.heilZahl||0, abgefangen:+(x.st.abgefangen||0).toFixed(1), abfangZahl:x.st.abfangZahl||0, bekommen:x.st.hilfeBekommen||0});
    return {disziplin:"tdm", saat:saatN, format:"respawn", ende:g.ende, entscheidung:g.entscheidung, takte:g.gespielt,
      teams:Array.from({length:N},(_,s)=>({side:s, punkte:g.punkte[s], seite:g.punkte[s]+(impactSieger===s?1:0),
        lebend:lebend[s], rausT:g.rausTakt[s], eventPlatz:pl.platz[s], ligaPunkte:pl.ligaPunkte[s], wertung:+teamWert[s].toFixed(3)})),
      kaempfer:kaempfer.map(x=>({n:x.n, side:x.side, slot:x.slot, eig:x.eigOhneMutator,
        wert:+(Math.max(0,x.wert)/summe*100).toFixed(3), roh:+x.wert.toFixed(3), ko:x.st.kos, tode:x.st.tode, down:!!x.raus})),
      gefecht:g};
  }

  // ===================================================================================
  // BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md). Chris 30.11./01.12.: ein Match dauert beim vollen Kader (6) 3 bis 5 Minuten, Ziel etwa 4,
  // bei natuerlichem Tempo. Ein TDM-Gefecht dauert bei k=6 rund 96 s (Wand), also werden es DREI Gefechte auf verschiedenen Startaufstellungen
  // ("Linien", "Weite Linien", "Keil", mit Anmarsch und eigener Saat je Gefecht); nach jedem Gefecht steht eine Zwischenstand-Tafel, die Uhr steht dabei.
  // GEWERTET wird nach gewonnenen Gefechten, bei Gleichstand nach der K.o.-Bilanz. Alle drei Gefechte werden gespielt (`frueh:false`; mit `frueh:true` entfiele
  // das dritte nach 2:0 -- gemessen im Mittel nur 2,1 Gefechte, ~200 s bei k=6, zu kurz). Mit weniger Spielern ist ein Gefecht kuerzer, nichts wird gestreckt.
  // Der Seitenstand der Buchung ist die Zahl der gewonnenen Gefechte (`seiten` von spieleTdmGefecht); der Wert je Kaempfer (Anteil am Gesamtbeitrag)
  // summiert den Beitrag ueber alle gespielten Gefechte. Regel "alt"/"neu" (Dauer) und alte Kampf-Regel: EIN Gefecht, bit-gleich zu vorher.
  // `dehnung`: Sim-Sekunden -> Zuschauer-Sekunden in der Serie (ein einzelnes Gefecht laeuft weiter mit ZEIT_DEHNUNG.tdm 1,88). Die Serie stellt drei Gefechte
  // in ~4 Minuten, deshalb weniger Dehnung (mehr Tempo, die Figuren laufen schneller Richtung natuerlich); nur Anzeige, keine Wertung.
  const TDM_SERIE=Object.freeze({gefechte:3, maxGefechte:7, maxGefechteAlt:5, minTakte:60, frueh:false, saatSchritt:104729, tafelWand:3, dehnung:1.5, starts:Object.freeze(["Linien","Weite Linien","Keil"])});
  let TDM_SERIE_EXPLIZIT=null; // Messhebel `window.__arena.tdmSerie(true|false|null)`
  // KANTERSIEG-DAUER (06.12., docs/design/dauer-tdm-minidm-01-12.md Abschnitt 4a): hoechstens 5 Gefechte liessen extreme Kantersiege (5:0 mit sehr kurzen Gefechten, 13 % der Serien,
  // 35 % davon unter 180 s) bei 135 bis 180 s enden. Jetzt gilt die Mindestdauer (`minTakte`) auch dort: bis zu 7 Gefechte, ABER NUR solange die Serie unter `minTakte` Takten liegt;
  // jede Serie, die vorher schon bei <=5 Gefechten und >=60 Takten endete, bleibt bit-gleich. Messhebel `tdmSerieMax(5|7|null)` rechnet den Stand davor (Fingerabdruck `TDM-SERIE-MAX5`).
  let TDM_SERIE_MAX=null;
  function tdmSerieMaxGefechte(){ return TDM_SERIE_MAX!=null?TDM_SERIE_MAX:TDM_SERIE.maxGefechte; }
  function tdmSerieAktiv(){
    if(TDM_SERIE_EXPLIZIT!=null)return !!TDM_SERIE_EXPLIZIT&&kampfZwNeu();
    return dauerRegel()==="neu2"&&kampfZwNeu();
  }
  function tdmSerie(seiten,saat,jeSeite){
    const S=TDM_SERIE, saatN=normalisiereSaat(saat), N=seiten.length;
    const gefechte=[], siege=new Array(N).fill(0);
    // 3 bis 7 GEFECHTE (01.12./06.12.): ab dem dritten folgt ein weiteres, solange die Serie unter `minTakte` Takten liegt (Kantersiege dauern sonst unter drei Minuten)
    // oder der Gefechtstand gleich ist (bei 2:2 entscheidet das fuenfte; die Seitenstand-Gleichheit der Buchung kommt so nie vor).
    let taktSumme=0;
    for(let i=0,maxG=tdmSerieMaxGefechte();i<maxG;i++){
      if(i>=S.gefechte&&taktSumme>=S.minTakte&&!(N===2&&siege[0]===siege[1]))break;
      const g=tdmGefechtEinzel(seiten,(saatN+i*S.saatSchritt)>>>0,jeSeite,i%S.starts.length);
      gefechte.push(g); taktSumme+=g.takte;
      let sieger=0;
      g.teams.forEach((tm,s)=>{ if(tm.eventPlatz<g.teams[sieger].eventPlatz)sieger=s; });
      siege[sieger]++;
    }
    const n=gefechte[0].kaempfer.length;
    const roh=new Array(n).fill(0), kos=new Array(n).fill(0), kosSeite=new Array(N).fill(0);
    gefechte.forEach(g=>{
      g.kaempfer.forEach((k,j)=>{ roh[j]+=k.roh; kos[j]+=k.ko; });
      g.teams.forEach((tm,s)=>{ kosSeite[s]+=tm.punkte; });
    });
    const summe=roh.reduce((a,x)=>a+Math.max(0,x),0)||1;
    // Wertung: gewonnene Gefechte, bei Gleichstand K.o.-Bilanz; gleich auch dort -> Unentschieden (beide Platz 1).
    const reihenfolge=Array.from({length:N},(_,s)=>s).sort((a,b)=>siege[b]-siege[a]||kosSeite[b]-kosSeite[a]||a-b);
    const top=reihenfolge[0], platz=Array.from({length:N},(_,s)=>(siege[s]===siege[top]&&kosSeite[s]===kosSeite[top])?1:2);
    const letztes=gefechte[gefechte.length-1];
    return {disziplin:"tdm", saat:saatN, format:"serie", ende:letztes.ende, takte:gefechte.reduce((a,g)=>a+g.takte,0),
      teams:Array.from({length:N},(_,s)=>({side:s, punkte:siege[s], kos:kosSeite[s],
        lebend:letztes.teams[s].lebend, rausT:letztes.teams[s].rausT, eventPlatz:platz[s], ligaPunkte:letztes.teams[s].ligaPunkte,
        wertung:+gefechte.reduce((a,g)=>a+g.teams[s].wertung,0).toFixed(3)})),
      kaempfer:gefechte[0].kaempfer.map((k,j)=>({n:k.n, side:k.side, slot:k.slot, eig:k.eig,
        wert:+(Math.max(0,roh[j])/summe*100).toFixed(3), roh:+roh[j].toFixed(3), ko:kos[j], down:letztes.kaempfer[j].down})),
      gefecht:gefechte[0].gefecht, gefechte, siege:siege.slice()};
  }

  // RANGTREUE-SONDE, dieselbe Bauart wie battlefieldPodSonde(): `kader` Liste von Team-Kadern,
  // `opt.gruppen` Liste von ZWEIERGRUPPEN (Indizes in `kader` — TDM ist zwei Seiten, nicht vier),
  // `opt.n` Kaempfe je Gruppe, `opt.versatz` Saatstrom, `opt.jeSeite` k. Gemessen wird `eig` OHNE
  // Mutator gegen `wert` (Anteil am Gesamtbeitrag) — exakt die Groessen von disziplinProbe().
  function tdmGefechtSonde(kader,opt){
    const o=opt||{}, n=o.n||6, versatz=o.versatz||0;
    const formVorher=FORMKARTE, mutVorher=MUTATOREN;
    const events=[];
    try{
      (o.gruppen||[]).forEach((gr,gi)=>{
        const teams=gr.map(i=>kader[i]);
        for(let i=0;i<n;i++){
          const saat=(1337+versatz+gi*104729+i*7919)>>>0;
          FORMKARTE={};
          mdffaFormkartenFuer(teams,(20260823+versatz+gi*7919+i*104729)>>>0);
          MUTATOREN=(o.mutatoren||"je-spiel")==="aus"?[]
            :zieheMutatorenWieSpiel((20260823+versatz+gi*7919+i*15485863)>>>0);
          const r=tdmGefecht(teams,saat,o.jeSeite);
          events.push({gruppe:gi, i, saat, teamsIx:gr, dauer:r.takte, gefechte:r.gefechte?r.gefechte.length:1, ende:r.ende, teams:r.teams,
            teilnehmer:r.kaempfer.map(u=>({n:u.n, side:u.side, slot:u.slot, eig:Math.round(u.eig*100)/100,
              wert:Math.round(u.wert*1000)/1000, ko:u.ko, down:u.down})), ...(o.protokoll?{protokoll:r.gefecht.takte}:{})});
        }
      });
    } finally { FORMKARTE=formVorher; MUTATOREN=mutVorher; }
    return {disziplin:"tdm", format:"gefecht", events};
  }

  // PP-ABNAHME (Budget-Methode, CLAUDE.md "Pflichtpruefung"): exakt einflussVon()/
  // battlefieldPodEinfluss(), aber mit SQUAD/OPP direkt als die zwei TDM-Seiten — TDM braucht,
  // anders als Battlefields Vier-Team-Pod, keine Zusatzteams, weil es schon im echten Spiel nur
  // zwei Seiten hat.
  function tdmGefechtEinfluss(n,plus,saatVersatz,mutatorModus,jeSeite,abschneiden){
    const hoehe=plus||15, versatz=saatVersatz||0, modus=mutatorModus||"je-lauf";
    // P7 (13.12.): `abschneiden` kuerzt beide Kader auf die besten k (echte Kadergroesse, wie tdmDuellRoster); ohne Angabe kaempft der volle Kader wie bisher.
    const teams=abschneiden&&jeSeite?[SQUAD.slice(0,jeSeite),OPP.slice(0,jeSeite)]:[SQUAD,OPP];
    const hebungVorher=ATTR_HEBUNG, mutVorher=MUTATOREN, formVorher=FORMKARTE;
    const lauf=(i)=>{
      FORMKARTE={};
      mdffaFormkartenFuer(teams,(20260823+versatz+i*104729)>>>0);
      if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel((20260823+versatz+i*15485863)>>>0);
      else if(modus==="aus")MUTATOREN=[];
      return tdmGefecht(teams,1337+versatz+i*7919,jeSeite);
    };
    let reihen, abweichung;
    try{
      const namen=lauf(0).kaempfer.map(u=>u.n);
      const durchlauf=(wer,attribut)=>{
        ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
        const w={};
        for(let i=0;i<n;i++)for(const u of lauf(i).kaempfer)w[u.n]=(w[u.n]||0)+u.wert/n;
        return w;
      };
      const grund=durchlauf(null,null);
      const roh=EINFLUSS_ATTR.map(at=>{
        let summe=0;
        for(const wer of namen)summe+=((durchlauf(wer,at)[wer]||0)-(grund[wer]||0));
        return {attribut:at, gewinn:+(summe/Math.max(1,namen.length)).toFixed(3)};
      });
      const s=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
      reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/s*1000)/10})).sort((a,b)=>b.gewinn-a.gewinn);
      const W=PP_MATRIX_JE_DISC.tdm||{};
      abweichung=EINFLUSS_ATTR.reduce((acc,kk)=>acc+Math.abs((reihen.find(r=>r.attribut===kk)||{anteil:0}).anteil-(W[kk]||0)),0);
    } finally {
      ATTR_HEBUNG=hebungVorher; MUTATOREN=mutVorher; FORMKARTE=formVorher;
    }
    return {disziplin:"tdm", format:"gefecht", teams:teams.length, laeufe:n, anhebung:hoehe, mutatorModus:modus,
      saatVersatz:versatz, jeSeite:jeSeite||ARENA_ART.tdm.jeSeite, abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // MESS-SONDE fuer die Kalibrierung (wie battlefieldPodParameter/miniDmFfaParameter): `neu` wird
  // tief in den Grundwert TDM_GEFECHT_GRUND gemischt, null/undefined setzt zurueck. Ruft im
  // Spielbetrieb niemand (TDM ist nicht an diese Funktionen angeschlossen) — nur die Mess-/
  // Kalibrierskripte dieses Prototyps.
  function tdmGefechtParameter(neu){
    const misch=(a,b)=>{ for(const k2 in b){ if(b[k2]&&typeof b[k2]==="object"&&!Array.isArray(b[k2])&&a[k2]&&typeof a[k2]==="object")misch(a[k2],b[k2]); else a[k2]=b[k2]; } return a; };
    TDM_GEFECHT=neu?misch(tdmGefechtGrund(),JSON.parse(JSON.stringify(neu))):tdmGefechtGrund();
    return JSON.parse(JSON.stringify(TDM_GEFECHT));
  }

  // ===================================================================================
  // TDM-GEFECHT-VERDRAHTUNG (11.11.): `spieleTdmGefecht()` ist jetzt der Headless-
  // Einstiegspunkt fuer die Buchung (s. lib/battle/arena-headless-runner.ts,
  // "ARENA_KAMPF_DISCIPLINE_IDS"), `tdmReplay*` spielt dasselbe Gefecht fuer die Live-Anzeige
  // ab (build()s TDM-Zweig, s. dort) -- nach demselben Muster wie Battlefields "DAS REPLAY"
  // weiter unten, aber ohne Orte/Eroberung/Rotation (TDM ist reines Deathmatch, kein
  // Kontrollpunkt-Gefecht) und ohne Respawn (tdmSchlagwechsel() kennt keinen, anders als der
  // alte Echtzeit-Zweikampf -- `schalteAus()`s TDM-Zweig (disc==="tdm", oben) bleibt deshalb
  // fuer das neue Gefecht ABSICHTLICH ungenutzt: er plant einen Respawn (`downBis`), den es
  // im neuen Protokoll nicht mehr gibt, und seine Ticker-Zeile ("faellt — zurueck in Xs")
  // waere hier schlicht falsch. s. tdmReplayKo() unten fuer die eigene, respawnfreie
  // Buchfuehrung.
  //
  // "GEZEIGT = GEBUCHT" ENTSTEHT HIER NICHT UEBER EINEN TICK-TAKTABGLEICH (anders als der
  // Anzeige-Treue-Fix PR #1372/`anzeigeSechzigstel()` fuer die kontinuierliche Bahn-/Kampf-/
  // Feldspiel-Physik), SONDERN UEBER DIESELBE BERECHNUNG AUF BEIDEN SEITEN: `tdmGefecht()`
  // entscheidet synchron VOR dem ersten Tick (reines Takt-Protokoll, kein `stepSim()`-Aufruf
  // in `tdmSchlagwechsel()`), Headless und Live-Anzeige rufen sie mit DERSELBEN Saat und
  // DENSELBEN zwei Seiten (`tdmDuellRoster()`, EINE Implementierung fuer beide) -- `stepSim()`
  // tickt fuer TDM danach nur noch den FERTIGEN Ablauf ab (`tdmReplaySchritt`), wuerfelt
  // nichts mehr. `anzeigeSechzigstel()` braucht deshalb KEINE eigene TDM-Gefecht-Behandlung
  // (nachgesehen, nicht angenommen): ihr `istKampf(disc)`-Zweig greift nur, solange
  // `stepSim()` den alten kontinuierlichen Pfad erreicht -- der Replay-Abfang gleich am Kopf
  // von `stepSim()` (s. dort) kehrt fuer TDM vorher zurueck.

  // DIESELBE ROLLENAUSWAHL WIE build()s TDM-Zweig, hier als eigene Funktion, damit Headless-
  // Buchung (spieleTdmGefecht) und Live-Anzeige (build()) garantiert dieselben zwei Seiten
  // sehen — "gezeigt = gebucht" entsteht aus DIESER einen Implementierung, nicht aus zwei
  // Kopien, die auseinanderlaufen koennten. SQUAD/OPP/place sind globale, aus
  // `window.__olyArenaKader` gefuellte Singletons (s. "BRUECKE ZUR ECHTEN APP"), deshalb ohne
  // `disc`-Abhaengigkeit aufrufbar.
  function tdmDuellRoster(){
    const d="tdm", n=jeSeiteVon(d);
    const gesetzt=inDisc(d);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===d);
    const gegner=(gastGesetzt.length?gastGesetzt:gastRueckfallReihe(d)).slice(0,n);
    return {mine,gegner,n};
  }

  // HEADLESS-EINSTIEGSPUNKT, exakt im Format von `spieleFeldspiel()`/`spieleBuehneDuell()`
  // (s. arena-headless-runner.ts, "ARENA_KAMPF_DISCIPLINE_IDS"): EIN Aufruf, EIN fertiges
  // Ergebnis, unabhaengig von der aktuell gezeigten `disc`. `seiten`/`boxscore` tragen
  // dieselben Groessen, die `computeIndividualBoxscorePpsFromFixtureResults()`/
  // `runBattleModeArenaMatchday()` (battle-mode-arena-team-points.ts) fuer jede andere
  // resolved Disziplin schon lesen.
  function spieleTdmGefecht(fd,saat){
    if(fd!=="tdm")return null;
    const {mine,gegner,n}=tdmDuellRoster();
    if(!mine.length||!gegner.length)return null;
    const g=tdmGefecht([mine,gegner],saat,n);
    // RESPAWN (P7): der Seitenstand der Buchung ist `seite` (Ausschaltungen, plus ein Entscheidungspunkt, wenn der Team-Impact ein Gleichstand entscheidet); die alten Formate haben kein `seite`.
    const st=(tm)=>tm.seite!=null?tm.seite:tm.punkte;
    return {disziplin:fd, seiten:[st(g.teams[0]),st(g.teams[1])],
      boxscore:g.kaempfer.map(k=>({name:k.n, wert:k.wert}))};
  }

  // ANMARSCH (Sekunden): keine "Orte", zu denen gelaufen wird (anders als Battlefields
  // BF_REPLAY_ANMARSCH=6) -- nur eine kurze Pause, bevor der erste Takt faellt.
  const TDM_REPLAY_ANMARSCH=3;
  // `null` ausserhalb TDM oder vor dem ersten `tdmReplayStarten()`-Aufruf.
  let tdmReplay=null;

  // Dauer eines Anzeige-Taktes in Simulationssekunden: im Format "respawn" steht sie im Protokoll (2,5 Zuschauersekunden / Dehnung), sonst `TDM_GEFECHT.taktSek`.
  const tdmTaktSek=(R)=>(R&&R.taktSek)||TDM_GEFECHT.taktSek;
  // build()s TDM-Zweig ruft dies NACH dem Bau von U (s. dort) -- `g` ist dasselbe Objekt, das
  // `tdmGefecht()` zurueckgibt; `g.gefecht.takte` ist das fertige Takt-Protokoll aus
  // `tdmSchlagwechsel()`. `taktSek` kommt aus `TDM_GEFECHT` (additiv ergaenzt, s.
  // TDM_GEFECHT_GRUND oben) -- reiner Anzeige-Takt, beeinflusst `tdmGefecht()` selbst nicht.
  function tdmReplayStarten(g){
    // NEUE KAMPF-REGEL (28.11., KZW): das Protokoll traegt Orte -- die Figuren laufen sie ab (Anmarsch vom Aufbauplatz zur
    // Startlinie, je Takt zum neuen Ort). Ohne Orte (alte Regel) bleibt alles wie vorher.
    // BEST OF 3 (01.12.): bei einer Serie ist `g` das Serien-Ergebnis (`gefechte`); `tdmReplay.g` ist dann das LAUFENDE Gefecht, `tdmReplay.serie` die Serie
    // (Wert je Kaempfer, Siege). Die Uhr (`t`) laeuft ueber die ganze Serie, `tStart` ist der Beginn des laufenden Gefechts.
    const serie=g.gefechte&&g.gefechte.length?g:null, g0=serie?serie.gefechte[0]:g;
    const mitOrt=!!(g0.gefecht.start&&g0.gefecht.start.k&&g0.gefecht.start.k[0]&&g0.gefecht.start.k[0].x!=null);
    // FORMAT "RESPAWN" (P7): ein Gefecht mit Rueckkehr; sein Anzeige-Takt steht im Protokoll (`gefecht.regel.taktSek`), `ab` merkt je Figur den Ort der Rueckkehr (Start des Laufwegs im Rueckkehr-Takt).
    const respawn=g0.format==="respawn";
    momentVerletzt.clear(); tdmVmSzene=null;
    tdmHindAnz=respawn?tdmHindStart(g0):null;   // P9
    tdmSchAnzStart(respawn?g0:null);   // P10
    tdmReplay={g:g0, serie, respawn, taktSek:respawn?g0.gefecht.regel.taktSek:null, ab:{}, idx:0, tStart:0, tafel:0, tafelMax:0, siege:[0,0], vorRoh:g0.kaempfer.map(()=>0), vorKo:[0,0], gezaehlt:false,
      erledigt:new Set(), ende:TDM_REPLAY_ANMARSCH+g0.gefecht.gespielt*(respawn?g0.gefecht.regel.taktSek:TDM_GEFECHT.taktSek),
      mitOrt, aufbau:U.map(u=>({x:u.x,y:u.y}))};
  }
  // BEST OF 3: das Gefecht, das gerade endet, in Siege/Beitrag/K.o. verbuchen (einmal je Gefecht), Tafel starten.
  function tdmReplayGefechtZaehlen(R){
    if(R.gezaehlt)return; R.gezaehlt=true;
    const g=R.g;
    let w=0; g.teams.forEach((tm,s)=>{ if(tm.eventPlatz<g.teams[w].eventPlatz)w=s; });
    if(w<2)R.siege[w]++;
    g.kaempfer.forEach((k,j)=>{ R.vorRoh[j]+=k.roh; });
    g.teams.forEach((tm,s)=>{ if(s<2)R.vorKo[s]+=tm.punkte; });
    R.letzterSieger=w;
  }
  function tdmReplayGefechtEnde(R){
    tdmReplayGefechtZaehlen(R);
    const G=R.serie.gefechte.length, nr=R.idx+1;
    R.tafelMax=R.tafel=TDM_SERIE.tafelWand/zeitFaktor();
    const naechster=TDM_SERIE.starts[(R.idx+1)%TDM_SERIE.starts.length];
    R.tafelInfo={titel:"Nach Gefecht "+nr, stand:R.siege[0]+" : "+R.siege[1], namen:[VEREIN[0].name,VEREIN[1].name],
      unter:"Gleich: Gefecht "+(nr+1)+" · "+naechster};
    feed(R.letzterSieger,VEREIN[R.letzterSieger].name+" gewinnt Gefecht "+nr+" ("+R.siege[0]+" : "+R.siege[1]+"). Gleich: Gefecht "+(nr+1)+" auf der Aufstellung "+naechster+".",
      false,undefined,"zwischenstand");
  }
  function tdmReplayNaechstesGefecht(R){
    R.idx++; R.g=R.serie.gefechte[R.idx]; R.tStart=t; R.erledigt=new Set(); R.liveCache=null; R.gezaehlt=false; R.tafel=0; R.tafelInfo=null;
    blutKampf.leeren(); // BLUT-EFFEKTE: Lachen und Flecken gehoeren zum abgelaufenen Gefecht
    R.ende=TDM_REPLAY_ANMARSCH+R.g.gefecht.gespielt*TDM_GEFECHT.taktSek;
    U.forEach((u,i)=>{ u.hp=u.max; u.down=false; u.lunge=0; u.tgt=null; u.vx=0; u.vy=0; u.x=R.aufbau[i].x; u.y=R.aufbau[i].y; });
    ersteAusschaltungVergeben=false;
  }
  // Wort fuer Phase/Ticker: "Gefecht 2 von 3" bei einer Serie, sonst leer.
  function tdmSerieWort(){
    const R=tdmReplay; return (disc==="tdm"&&R&&R.serie)?" · Gefecht "+(R.idx+1)+(R.idx<2?" (mind. 3)":""):"";
  }
  function zeichneTdmTafel(){
    const R=tdmReplay, z=R&&R.tafel>0?R.tafelInfo:null;
    if(!z||done)return;
    const gesamt=R.tafelMax||1, ein=Math.min(1,(gesamt-R.tafel)*zeitFaktor()/0.25), aus=Math.min(1,R.tafel*zeitFaktor()/0.35), al=Math.max(0,Math.min(ein,aus));
    // KOMPAKT wie die Zwischenstand-Karten der Buehnen (30.11.): klein unten links, damit sie weder die Kaempfer noch das Entscheidungs-Banner in der Mitte verdeckt
    // (die Bedienleiste liegt rechts davon); Titel, Stand in Heim-/Gastfarbe, darunter die naechste Aufstellung.
    const kw=Math.min(W*0.3,300), kh=74, kx=8, ky=H-kh-8;
    ctx.save();
    ctx.globalAlpha=al;
    ctx.fillStyle="rgba(10,13,19,.9)";
    ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(kx,ky,kw,kh,8); else ctx.rect(kx,ky,kw,kh); ctx.fill();
    ctx.strokeStyle="rgba(246,199,80,.7)"; ctx.lineWidth=1.5; ctx.stroke();
    ctx.textBaseline="middle"; ctx.textAlign="center";
    ctx.fillStyle="#f6c750"; ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
    let titel=z.titel.toUpperCase();
    while(titel.length>8&&ctx.measureText(titel).width>kw-16)titel=titel.slice(0,-2);
    ctx.fillText(titel,kx+kw/2,ky+14);
    ctx.font="700 28px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    const teile=z.stand.split(":").map(q=>q.trim()), mid=kx+kw/2, brDp=ctx.measureText(" : ").width/2;
    ctx.textAlign="right"; ctx.fillStyle=css("--home")||"#6fb3ff"; ctx.fillText(teile[0],mid-brDp,ky+40);
    ctx.textAlign="center"; ctx.fillStyle="#f3f5f8"; ctx.fillText(":",mid,ky+40);
    ctx.textAlign="left"; ctx.fillStyle=css("--away")||"#ff8a6f"; ctx.fillText(teile[1],mid+brDp,ky+40);
    ctx.textAlign="center"; ctx.fillStyle="#aeb7c4"; ctx.font="600 12px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    let unter=z.unter;
    while(unter.length>8&&ctx.measureText(unter).width>kw-14)unter=unter.slice(0,-2);
    ctx.fillText(unter,kx+kw/2,ky+62);
    ctx.restore();
  }
  const tdmReplayAktiv=()=>disc==="tdm"&&!!tdmReplay;

  // EIN KO OHNE RESPAWN (s. Kopfkommentar oben): schlanke eigene Buchfuehrung statt
  // `schalteAus()`. `still`: nur die Zahlen nachziehen (Endstand-Aufholen beim Replay-Ende),
  // ohne Ticker-Zeile/Highlight-Drosselung anzufassen.
  function tdmReplayKo(tg,von,still,rueckSek){
    tg.st.tode++;
    if(von){ von.st.ko++; verteileKo(tg,von); }
    tg.down=true;
    // <hash-aus> LEBENSBALKEN (30.12., reine Anzeige): wer faellt, hat einen leeren Balken (auch in Karte und Summe).
    tg.hp=0;
    // </hash-aus>
    if(still)return;
    const ersteAusschaltung=!ersteAusschaltungVergeben;
    ersteAusschaltungVergeben=true;
    // ANDERS ALS schalteAus()s `disc!=="tdm"`-Ausschluss: im neuen, respawnfreien Protokoll
    // IST "Seite ohne Stehende" ein echter, endgueltiger Zustand (nicht mehr ein Zufallsbild
    // zwischen zwei Respawns) -- "entscheidend" gilt deshalb hier bewusst auch fuer TDM.
    // BEST OF 3: "spielentscheidend" ist nur das letzte Gefecht der Serie; die ersten beiden melden Tafel und Ticker.
    const entscheidend=live(tg.side).length===0&&(!tdmReplay||!tdmReplay.serie||tdmReplay.idx>=tdmReplay.serie.gefechte.length-1);
    const big=kampfGrossDrosseln(ersteAusschaltung||entscheidend, ersteAusschaltung||entscheidend);
    const kind=kampfKoKind(entscheidend,false,false,ersteAusschaltung);
    // FORMAT "RESPAWN" (P7c, reine Anzeige): `rueckSek` = Sekunden bis zur Rueckkehr, `null` = bleibt liegen (Fall in den letzten 30 s), `undefined` = kein Respawn-Format (alter Text).
    // Im Respawn-Format ist „raus aus dem Kampf“ falsch: vor 0:30 kommt die Figur zurueck.
    const text=rueckSek===undefined?tg.n+" fällt.":rueckSek==null?tg.n+" fällt — bleibt liegen.":tg.n+" fällt — kommt in "+rueckSek+" s zurück.";
    // T5/T7 (20.12.): im Respawn-Format sagt der Satz schon „fällt — kommt in n s zurück“; die zweite Zeile mit demselben Inhalt (Caption) entfällt, die Tafel nennt es nur einmal.
    const caption=rueckSek===undefined?waehleCaption(CAPTION_KO,tg.n):undefined;
    feed(tg.side,text,big,caption,kind,undefined,von?von.n:undefined,"ereignis");
  }
  // <hash-aus> FORMAT "RESPAWN" (P7): reine Anzeige (Wartezeit, Schutzring, Uhr, Tore); kein rr(), kein Feld an Kaempfer-/Spielerobjekten, nur am Anzeige-Objekt U und an tdmReplay.
  // FORMAT "RESPAWN" (P7), ANZEIGE DER WARTE- UND SCHUTZZEIT: reine Anzeige am Anzeige-Objekt U (Felder, die es schon gibt: `downBis` fuer die Wartezeit wie im alten Echtzeit-Respawn,
  // `invuln` fuer den Schutz). Die Wertung liest nichts davon (sie steht im Protokoll).
  // Der Takt, in dem eine Figur nach `nach` (ein Takt) zurueckkehrt, oder null (bleibt liegen).
  function tdmRespRueckEreignis(R,idx,nach){
    const tk=R.g.gefecht.takte;
    for(let i=nach;i<tk.length;i++)for(const e of tk[i].ereignisse)if(e.typ==="rueckkehr"&&e.wer===idx)return {takt:i+1,e};
    return null;
  }
  function tdmRespWartet(Z,idx,takt){
    const R=tdmReplay; if(!R||!R.respawn||takt==null)return;
    const r=tdmRespRueckEreignis(R,idx,takt);
    Z.downBis=r?(R.tStart||0)+TDM_REPLAY_ANMARSCH+(r.takt-1)*tdmTaktSek(R):null;
    if(!R.tor)R.tor={};
    if(r)R.tor[idx]={x:r.e.x,y:r.e.y};
  }
  // Respawn-Licht am Tor (Bild: P4 `fx_respawn_licht`): Ort in Leinwandpunkten und Beginn in Wanduhr (Schmuck, beruehrt keine Rechnung).
  const tdmRespLicht=[];
  function tdmRespZurueck(Z,e,takt,still){
    const R=tdmReplay, rg=R.g.gefecht.regel;
    if(e.strafe){   // P10: zurueck aus der Zeitstrafe -- mit dem Leben von vorher, ohne Schutz
      Z.down=false; Z.downBis=null; tdmStrafeAus.delete(Z); Z.x=e.x; Z.y=e.y; Z.vx=0; Z.vy=0; Z.tgt=null; Z.lunge=0;
      R.ab[U.indexOf(Z)]={x:e.x,y:e.y,takt};
      if(!still)feedEreignis(Z.side,Z.n+" ist nach der Zeitstrafe zurück.");
      return;
    }
    Z.down=false; Z.downBis=null; Z.hp=Z.max; Z.x=e.x; Z.y=e.y; Z.vx=0; Z.vy=0; Z.tgt=null; Z.lunge=0; Z.invuln=still?0:t+rg.schutz*rg.taktSek;   // invuln = Ablaufzeit (Simulationszeit) des Schutzes, nur Anzeige
    R.ab[U.indexOf(Z)]={x:e.x,y:e.y,takt};
    if(still)return;
    feedEreignis(Z.side,Z.n+" ist zurück im Kampf.");
    tdmRespLicht.push({x:e.x,y:e.y,ab:jetztMs()}); if(tdmRespLicht.length>40)tdmRespLicht.shift();
  }
  // Zeitpunkt eines Ereignisses im Takt (Anteil), nur Format "respawn": Rueckkehr, Schlussphase und Verlaengerung gleich zu Beginn, das Ende des Schutzes nach 60 % (= 1,5 s), das K.o. am Ende des Taktes
  // (so sind es vom Fall bis zur Rueckkehr 5,0 s). Die Regie (82-04, tdmRegieZeitpunkt) rechnet dieselbe Formel.
  function tdmRespZeitpunkt(e,R){
    switch(e.typ){
      case "rueckkehr": case "schlussphase": case "verlaengerung": case "sammeln": case "sturm": return 0.02;
      case "schutz-ende": return R.g.gefecht.regel.schutz;
      case "ko": return 0.98;
      case "skill": return KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1);   // der Skill ersetzt den Schlag, also zu dessen Zeit
      case "feuer": return 0.4;
      case "schild-schluckt": return 0.6;
      case "wesen": return e.art==="pose"?0.99:0.3;   // neun Werte: die Entscheidung faellt vor dem Loslaufen, das Prahlen nach dem Ausschalten
      case "rempler": return 0.5;   // P8a: beim Ankommen, vor den Schlaegen
      case "anweisung": return 0.06+0.8*(((e.wer??0)*0.6180339887)%1);   // gestaffelt, damit die Rufe nicht uebereinander stehen
      case "verletzung": return e.art==="angeschlagen"?0.05:e.art==="falle"?0.65:e.art==="unfall"?0.6:e.art==="treffer"?0.95:0.99;   // nach dem Vorfall, der sie ausloest
      case "regen": return 0.02;    // K4: Selbstheilung am Taktanfang, vor den Schlaegen (Lebensleiste der Anzeige stimmt mit dem Rechenstand ueberein)
      case "zielwechsel": return 0.3;
      case "rueckzug": case "ausweichen": return 0.35;   // P8c: beim Loslaufen, vor den Schlaegen
      // P9: Wand wie ein Schlag des Angreifers (bricht kurz danach), Falle: Warnung am Anfang, Ausloesen nach dem Laufen, Treffer danach, Hinaushuepfen davor
      case "wand": return (R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1));
      case "wand-bricht": return (R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1))+0.02;
      case "falle-warn": return 0.05;
      case "falle-aus": return 0.6;
      case "falle-an": return 0.55;
      case "falle": return 0.6;
      case "foul-gelb": case "foul-zeit": case "foul-rot": return 0.93;   // P10: der Pfiff nach den Schlaegen des Taktes (der Schiri steht bis 0,88 neben der Szene)
      case "foul-frei": return 0.93;
      case "dreck": return e.art==="falle"?0.5:(R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1));   // P10: die Tat beim Schlag des Taeters, der Stoss vor dem Ausloesen der Falle
      // P8b: Heilen wie ein Schlag des Heilers, Abfangen kurz VOR dem Schlag, den es abfaengt (der Schlag des Angreifers `e.von`).
      case "heilen": return R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1);
      case "abfang": return (R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.von??0)*0.6180339887)%1):0.12+0.66*(((e.von??0)*0.6180339887)%1))-0.02;
      // K4 (19.12.): das Taumeln kommt unmittelbar NACH dem Schlag, der es ausloest (gleiche Formel wie der Schlag des Angreifers), nicht erst spaet im Takt
      case "taumeln": return (R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1))+0.03;
      default: return 0.9;
    }
  }
  // Lesestand der Uhr im Format "respawn" (fuer #clock/#phase, die Tore der Buehne und das Scorebug): Takt (Bruchteil), Restzeit in Zuschauersekunden, Phase
  // "laeuft" | "schluss" (letzte 30 Sekunden, keine Rueckkehr mehr) | "verlaengerung" (Gleichstand, naechster Treffer entscheidet) | "vorbei"; null ausserhalb des Formats.
  function tdmRespStand(){
    const R=tdmReplay;
    if(disc!=="tdm"||!R||!R.respawn)return null;
    const gf=R.g.gefecht, rg=gf.regel, D=tdmTaktSek(R), tl=t-(R.tStart||0);
    const takt=R.gezaehlt?gf.gespielt:(tl<TDM_REPLAY_ANMARSCH?0:Math.min(gf.gespielt,(tl-TDM_REPLAY_ANMARSCH)/D));
    let schlT=rg.takte-rg.schluss, verlT=rg.takte;
    for(let i=0;i<gf.takte.length;i++)for(const e of gf.takte[i].ereignisse){ if(e.typ==="schlussphase")schlT=i; else if(e.typ==="verlaengerung")verlT=i; }
    const verl=gf.gespielt>rg.takte&&takt>=verlT;
    const rest=verl?Math.max(0,(rg.takte+rg.verl-takt)*rg.taktWand):Math.max(0,(rg.takte-takt)*rg.taktWand);
    const vorbei=!!R.gezaehlt||done;
    return {takt,restSek:rest,phase:vorbei?"vorbei":verl?"verlaengerung":(takt>=schlT?"schluss":"laeuft"),tore:(!vorbei&&takt>=schlT)?"zu":"offen",gespielt:gf.gespielt,regulaer:rg.takte};
  }
  // Zeichnet die Respawn-Anzeige ueber die Figuren: Wartezeit am Tor (Marke "Name 3 s"), Schutzring (blinkt, 1,5 s) und das Respawn-Licht der gemalten Buehne (P4, fx_respawn_licht).
  // Aufruf aus draw() (70-01) nach den Zielstrichen; liest nur Anzeigezustand (U, tdmReplay), schreibt nichts in die Rechnung.
  function zeichneTdmRespawn(){
    const R=tdmReplay; if(!R||!R.respawn||!R.mitOrt||disc!=="tdm")return;
    const kr=kernAktuell, ms=jetztMs(), zf=zeitFaktor(), b=KERN_BUEHNEN.tdm;
    const pkt=(x,y)=>kr?kernPunkt(kr,x,y):[x,y];
    // Respawn-Licht (nur auf der gemalten Buehne)
    for(let i=tdmRespLicht.length-1;i>=0;i--){
      const L=tdmRespLicht[i], a=(ms-L.ab)/1000;
      if(a>0.9||a<0){ tdmRespLicht.splice(i,1); continue; }
      if(kr&&kr.gemalt&&typeof tdmBFxSetzen==="function")tdmBFxSetzen(kr,"fx_respawn_licht",L.x*b.breite/W,L.y*b.tiefe/H,0.9,a);
    }
    ctx.save();
    // Schutzring: blinkt, solange der Schutz laeuft (Ablaufzeit in `invuln`); ein geschuetzter Kaempfer teilt auch nicht aus.
    for(const u of U){
      if(u.down||!(u.invuln>t))continue;
      const p=pkt(u.x,u.y), rx=kr&&kr.ringRx?kr.ringRx*1.35:22, ry=kr&&kr.ringRy?kr.ringRy*1.35:10, rest=(u.invuln-t)*zf;
      const puls=0.5+0.5*Math.sin(ms/1000*Math.PI*6);
      ctx.globalAlpha=0.35+0.5*puls*Math.min(1,rest/0.4);
      ctx.lineWidth=2.4; ctx.strokeStyle="#f6e08a"; ctx.fillStyle="rgba(246,224,138,.16)";
      ctx.beginPath(); ctx.ellipse(p[0],p[1],rx,ry,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    }
    zeichneTdmSammeln(R,pkt);   // 82-12
    // Wartezeit am eigenen Tor
    ctx.font="700 13px 'Barlow Condensed',sans-serif"; ctx.textBaseline="middle"; ctx.textAlign="left";
    U.forEach((u,i)=>{
      if(!u.down||u.downBis==null||!R.tor||!R.tor[i])return;
      const rest=(u.downBis-t)*zf; if(!(rest>0))return;
      const p=pkt(R.tor[i].x,R.tor[i].y), nm=tdmRespName(u.n), txt=(tdmStrafeAus.has(u)?"Zeitstrafe ":"\u21bb ")+nm+" "+Math.ceil(rest)+" s";
      const w=ctx.measureText(txt).width+14, h=19;
      let x0=Math.max(4,Math.min(W-w-4,p[0]-w/2)), y0=p[1]-(kr?kr.koerperHoch:20)-h-4;
      // frei lesbar (20.12.): nie unter einer Teamtafel oder der Uhr, nie ausserhalb des Bildes; sonst knapp darunter (am Tor bleibt er trotzdem)
      for(const zn of [...tdmTafelZonen(),tdmUhrZone()])if(x0<zn.x1&&x0+w>zn.x0&&y0<zn.y1&&y0+h>zn.y0)y0=zn.y1+4;
      ctx.globalAlpha=0.92; ctx.fillStyle="rgba(10,13,19,.88)";
      ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x0,y0,w,h,5); else ctx.rect(x0,y0,w,h); ctx.fill();
      ctx.fillStyle=kampfSeitenFarbe(u.side); ctx.fillRect(x0,y0+2,3,h-4);
      ctx.globalAlpha=1; ctx.fillStyle="#eef2f8"; ctx.fillText(txt,x0+8,y0+h/2+0.5);
    });
    ctx.restore();
  }
  // </hash-aus>

  // <hash-aus> KOERPER NACH ROLLE (P8a, 15.12.): reine Anzeige -- Schusslinie und Schuss der Fernkaempfer, Block gegen einen Nahkampf-Fehlschlag, Rempler; kein rr(), kein Feld an Kaempfer-/Spielerobjekten
  // (Rollen kommen aus einer WeakMap am Gefecht, Effekte aus einer modulweiten Liste mit Wanduhr-Zeit).
  // Die Rolle der Figur `i` im gezeigten Gefecht: aus dem Protokoll, sonst aus der Rollentabelle ueber den Namen; null ausserhalb des Formats "respawn" oder unter dem Hebel "alt".
  function tdmKoerperRolle(i){
    const R=tdmReplay; if(!R||!R.respawn)return null;
    const ro=TDM_KOERPER_ROLLEN.get(R.g.gefecht);
    if(ro)return ro[i]||"nahkampf";
    return null;
  }
  const tdmKoerperFern=(r)=>r==="fernkampf"||r==="magie"||r==="heiler";
  let tdmKoerperFrier=null;   // QA (Aufnahmen): Wanduhr-Zeit der Effekte einfrieren, damit ein angehaltenes Bild den Schuss im Flug zeigt
  const tdmKoerperFx=[];   // {typ:"schuss"|"block"|"rempler", ax,ay (Leinwandpunkte), zx,zy, ab (Wanduhr ms), dauer (ms), farbe, waffe, treffer}
  function tdmKoerperFxLegen(f){ f.ab=jetztMs(); tdmKoerperFx.push(f); if(tdmKoerperFx.length>90)tdmKoerperFx.shift(); }
  // Farbe und Art des Geschosses nach Waffe: Bogen = Pfeil, Schusswaffe/Kanone = Leuchtspur, Zauber/Stab/Instrument = Kugel in Seitenfarbe, Heiler = helle Kugel.
  function tdmSchussArt(A,rolle){
    const w=kampfWaffe(A);
    if(w==="bogen")return "pfeil";
    if(w==="schusswaffe"||w==="kanone")return "spur";
    return rolle==="heiler"?"heil":"kugel";
  }
  // EFFEKT-PAKET (PR #2327, 16.12.): Geschosse und Einschlaege als PixelLab-Streifen aus /sprites/arena/vfx/ (waagerecht, Bilder nebeneinander, Geschosse fliegen nach rechts und werden gedreht).
  // Je Name [Bilder, Breite, Hoehe, Ankerx, Ankery, Bilder/s, Schleife]; Anker = Spitze des Geschosses bzw. Mitte des Einschlags (aus den deckenden Punkten gemessen, nicht aus info.json: dort sitzt er bei Eis daneben).
  const TDM_VFX={"fx_feuer_geschoss":[12,66,25,57,12,12,1],"fx_feuer_einschlag":[8,64,56,31,30,12,0],"fx_eis_geschoss":[8,62,26,52,13,12,1],"fx_eis_einschlag":[12,64,56,27,26,12,0],"fx_blitz_geschoss":[8,69,34,59,17,12,1],"fx_blitz_einschlag":[12,63,63,32,30,12,0],"fx_gift_geschoss":[12,96,40,68,22,12,1],"fx_gift_einschlag":[14,64,56,32,25,12,0],"fx_schatten_geschoss":[12,64,24,43,12,12,1],"fx_schatten_einschlag":[10,64,56,33,27,12,0],"fx_licht_geschoss":[12,80,36,68,18,12,1],"fx_licht_einschlag":[14,64,56,34,30,14,0],"fx_arkan_geschoss":[8,64,24,47,12,12,1],"fx_arkan_einschlag":[10,64,56,31,29,14,0],"fx_natur_geschoss":[8,64,24,56,12,12,1],"fx_natur_einschlag":[16,64,56,32,28,14,0],"fx_bolzen":[8,64,24,55,12,12,1],"fx_kugel":[12,45,23,35,11,12,1],"fx_kanonenkugel":[8,64,32,42,16,12,1],"fx_aufprall":[12,64,56,31,31,16,0]};
  const TDM_VFX_MASS=1.15;   // Anzeigemass: die Streifen sind klein gegen die Figuren
  // <hash-aus> ZAUBER GROESSER (31.12., reine Anzeige): Element-Geschosse und -Einschlaege groesser als Pfeil und Kugel.
  const TDM_ZAUBER_MASS=1.8, TDM_ZAUBER_RE=/^fx_(feuer|eis|blitz|gift|schatten|licht|arkan|natur)_/;
  const tdmVfxMass=(n)=>TDM_ZAUBER_RE.test(n)?TDM_ZAUBER_MASS:TDM_VFX_MASS;
  // </hash-aus>
  const tdmVfxBilder=new Map();
  function tdmVfxBild(n){
    let im=tdmVfxBilder.get(n);
    if(im===undefined){ im=null; try{ im=new Image(); im.src="/sprites/arena/vfx/"+n+".png"; }catch{ im=null; } tdmVfxBilder.set(n,im); }
    return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  // Welcher Streifen zu welcher Waffe: Bogen/Armbrust = Bolzen, Schusswaffe = Kugel, Kanone = Kanonenkugel (Einschlag immer fx_aufprall); Zauber/Stab/Instrument/Heilerkugel = Element der Figur (Heiler ohne Element: Licht, sonst Arkan).
  function tdmVfxFuer(A,rolle){
    const w=kampfWaffe(A);
    if(w==="bogen"||w==="armbrust")return {geschoss:"fx_bolzen", einschlag:"fx_aufprall"};
    if(w==="schusswaffe")return {geschoss:"fx_kugel", einschlag:"fx_aufprall"};
    if(w==="kanone")return {geschoss:"fx_kanonenkugel", einschlag:"fx_aufprall"};
    const el=(Object.prototype.hasOwnProperty.call(KAMPFELEMENT,A.n)?KAMPFELEMENT[A.n]:null)||(rolle==="heiler"?"licht":"arkan");
    return {geschoss:"fx_"+el+"_geschoss", einschlag:"fx_"+el+"_einschlag"};
  }
  // Ein Bild des Streifens zeichnen (Anker auf x,y, optional gedreht; zeigt das Geschoss nach links, wird senkrecht gespiegelt, damit "oben" oben bleibt). false = Bild noch nicht geladen.
  function tdmVfxZeichne(name,ms,x,y,winkel,alpha,mass,g0){
    const g=g0||ctx;
    const d=TDM_VFX[name], im=d?tdmVfxBild(name):null; if(!im)return false;
    let fi=Math.floor(Math.max(0,ms)*d[5]/1000); fi=d[6]?fi%d[0]:Math.min(d[0]-1,fi);
    g.save(); g.translate(x,y); if(winkel){ g.rotate(winkel); if(Math.cos(winkel)<0)g.scale(1,-1); }
    const m=mass||tdmVfxMass(name); g.scale(m,m); g.globalAlpha=alpha==null?1:alpha; g.imageSmoothingEnabled=false;
    g.drawImage(im,fi*d[1],0,d[1],d[2],-d[3],-d[4],d[1],d[2]); g.restore(); return true;
  }
  const TDM_FLUG_MS=420;   // Flugzeit eines Geschosses (0,6 der Schussdauer), danach der Einschlag
  // <hash-aus> ABSCHUSS VOR DEM TREFFER (31.12., reine Anzeige): das Geschoss startet um die Flugzeit VOR dem gerechneten Schlag, damit Einschlag, Zahl und Treffer zusammenfallen.
  const TDM_ABGESCHOSSEN=new WeakMap();   // Replay-Satz `R.erledigt` -> Ereignisse, deren Geschoss schon fliegt
  const TDM_SCHUSS_DA=new WeakSet();      // Ereignisse, die beim Schlag kein zweites Geschoss brauchen
  function tdmKoerperGeschoss(e,A,Z,ra){
    const vfx=tdmVfxFuer(A,ra);
    tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"schuss", art:tdmSchussArt(A,ra), vfx:vfx.geschoss, ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:Math.round(TDM_FLUG_MS/0.6), farbe:kampfSeitenFarbe(A.side), treffer:e.typ!=="daneben", side:A.side});
    klangAngriff(A.n,true);
  }
  function tdmKoerperAbschuss(R,e){
    let da=TDM_ABGESCHOSSEN.get(R.erledigt); if(!da){ da=new Set(); TDM_ABGESCHOSSEN.set(R.erledigt,da); }
    if(da.has(e))return; da.add(e);
    const A=U[e.wer], Z=U[e.ziel], ra=A?tdmKoerperRolle(e.wer):null;
    if(!A||!Z||ra==null||!tdmKoerperFern(ra))return;
    TDM_SCHUSS_DA.add(e); tdmKoerperGeschoss(e,A,Z,ra);
  }
  // </hash-aus>
  // Wird aus tdmReplayEreignis() gerufen: ein Fernkampf-Schlag (Treffer, Schwachstelle oder daneben) bekommt sein Geschoss; ein Fehlschlag gegen einen Nahkaempfer wird als Block gezeigt.
  function tdmKoerperSchlag(e,A,Z,still){
    if(still||!A||!Z)return;
    const ra=tdmKoerperRolle(e.wer), rz=tdmKoerperRolle(e.ziel);
    if(ra==null)return;
    const treffer=e.typ!=="daneben";
    if(!tdmKoerperFern(ra))klangAngriff(A.n,false);
    if(tdmKoerperFern(ra)){
      // Flog das Geschoss schon (Abschuss vor dem Treffer), folgt hier nur noch der Einschlag, sofort; sonst beides wie beim Abschuss.
      const flog=TDM_SCHUSS_DA.delete(e), warte=flog?0:TDM_FLUG_MS;
      if(!flog)tdmKoerperGeschoss(e,A,Z,ra);
      if(treffer){
        klangEinschlag(A.n,Z.n,true,warte);
        const vfx=tdmVfxFuer(A,ra), d=TDM_VFX[vfx.einschlag]; tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"einschlag", vfx:vfx.einschlag, ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:Math.round(d[0]*1000/d[5])+80, farbe:kampfSeitenFarbe(A.side), treffer:true, schwach:e.typ==="schwachstelle"});
        tdmKoerperFx[tdmKoerperFx.length-1].ab+=warte;
      }
    }else if(treffer){   // Nahkampf-Treffer: Aufprall am Ziel, kurz nach dem Ausholen
      klangEinschlag(A.n,Z.n,false,70);
      const d=TDM_VFX.fx_aufprall; tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"einschlag", vfx:"fx_aufprall", ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:Math.round(d[0]*1000/d[5])+80, farbe:"#ffffff", treffer:true, schwach:e.typ==="schwachstelle"});
      tdmKoerperFx[tdmKoerperFx.length-1].ab+=70;
    }else if(rz==="nahkampf"||rz==="assassine"){   // Fehlschlag gegen einen Nahkaempfer: Block
      klangParade(70);
      tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"block", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:520, farbe:"#cfe3ff"});
      Z.lunge=Math.max(Z.lunge||0,0.12);
    }
  }
  // K4 TAUMELN (19.12.): reine Anzeige. Das Ziel wankt (Beinarbeit schwingt breit aus, s. tdmReplayLaufen), Sterne kreisen am Kopf, daneben ein Schild mit der Ruestungsstufe des Ziels.
  // Der Stoss-Strich vom Angreifer gehoert nur dazu, wenn beide wirklich nebeneinander stehen (Nahkampf); ein Fernschuss zeigt sich durch sein Geschoss, nicht durch einen Strich ueber das Feld.
  const TDM_TAUMEL_NAEHE=120;   // Spielfeldpunkte; Nahkampf-Schlagabstand liegt bei 66 bis 72 (P8a)
  const TDM_RUESTUNG_NAME=["ohne Rüstung","leichte Rüstung","mittlere Rüstung","schwere Rüstung"];
  const TDM_TAUMEL_BIS=new WeakMap();   // Figur (Anzeigeobjekt) -> {ab, bis (Spielzeit t), dx, dy (Einheitsrichtung weg vom Angreifer), ruck (Dauer des Rueck-Rucks in t)}
  function tdmKoerperTaumeln(e,still){
    if(still)return;
    const A=U[e.wer], Z=U[e.ziel]; if(!A||!Z||Z.down)return;
    const R=tdmReplay, D=R?tdmTaktSek(R):1.7, stufe=Object.prototype.hasOwnProperty.call(KAMPFRUESTUNG,Z.n)?KAMPFRUESTUNG[Z.n]:0;
    { const dx=Z.x-A.x, dy=Z.y-A.y, l=Math.hypot(dx,dy)||1; TDM_TAUMEL_BIS.set(Z,{ab:t, bis:t+1.35*D, dx:dx/l, dy:dy/l, ruck:0.45*D}); }
    const nah=Math.hypot(A.x-Z.x,A.y-Z.y)<=TDM_TAUMEL_NAEHE;
    if(nah)tdmKoerperFxLegen({typ:"rempler", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:560, farbe:"#f6e08a"});
    zustandMelden(Z,"betaeubt",1.35*D*zeitFaktor());
    tdmKoerperFxLegen({typ:"taumel", ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:3200, farbe:"#f6e08a", stufe, fig:Z});   // folgt der wankenden Figur
    schwebe({x:Z.x,y:Z.y-52,txt:"taumelt",life:1.4,crit:true,randHell:true,gross:true});   // dunkler Rand und grosse Schrift: auf dem blauen Boden sonst kaum zu lesen
    feedEreignis(Z.side,Z.n+" taumelt unter dem Schlag von "+A.n+" ("+TDM_RUESTUNG_NAME[stufe]+") und verliert den nächsten Zug.");
  }
  // K3 PUSTE (19.12.): wer unter 30 Puste faellt, keucht -- Schweisstropfen und Atemwolken am Kopf, "ausser Atem" an der Figur; ab 50 wieder "bei Atem". Reine Anzeige (die Wirkung, Wucht und Tempo je -25 %, steht im Motor).
  function tdmKoerperPuste(e,still){
    const A=U[e.wer]; if(!A||still)return;
    if(e.art==="leer")zustandMelden(A,"geschwaecht",null,"außer Atem: Schläge und Schritte 25 % schwächer"); else zustandLoeschen(A,"geschwaecht");
    if(e.art==="leer"){
      tdmKoerperFxLegen({typ:"keuch", ax:A.x, ay:A.y, zx:A.x, zy:A.y, dauer:2600, farbe:"#9fd8ff", fig:A});
      schwebe({x:A.x,y:A.y-20,txt:"außer Atem",life:2.4,crit:true,randHell:true,gross:true});
      feedEreignis(A.side,A.n+" ist außer Atem: Schläge und Schritte sind 25 % schwächer, bis "+(A.n||"").split(" ")[0]+" wieder Luft hat.");
    }else{
      schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-58,txt:"bei Atem",life:1.0,status:true});
    }
  }
  // Charakter und Anweisungen: nur wer NICHT hoert, ruft (die anderen tun, was angesagt ist, und das sieht man am Laufen).
  function tdmKoerperAnweisung(e,still){
    const A=U[e.wer]; if(!A||still||e.folgt)return;
    schwebe({x:A.x,y:A.y-52,txt:CHA.ruf,life:2.6,status:true,pers:true,randHell:true,ruf:A});   // goldene Plakette; `ruf` = der Rufer: Stiel immer bis zu seinem Kopf, auch wenn er weiterlaeuft (82-05)
    feedEreignis(A.side,A.n+" ignoriert die Anweisung „"+CHA.wort[e.an]+"“.");
  }
  // NEUN WERTE (20-10): der Charakter hat etwas entschieden -- ein kurzes Wort an der Figur (keine Plakette), dazu eine Geste, die man ohne Text sieht.
  const TDM_WESEN=Object.freeze({
    ehrgeiz:["Der ist fällig!",(A,Z)=>A+" will den Abschluss und geht auf den angeschlagenen "+Z+"."],
    rampe:["Der gehört mir!",(A,Z)=>A+" sucht sich den Star: "+Z+"."],
    fair:["Eins gegen eins",(A,Z)=>A+" stürzt sich nicht mit den anderen auf einen und nimmt "+Z+" allein."],
    meute:["Alle drauf!",(A,Z)=>A+" fällt mit über "+Z+" her."],
    fuehrt:["Auf den da!",(A,Z)=>A+" gibt das Ziel vor: "+Z+"."],
    treu:["Finger weg!",(A,Z)=>A+" lässt "+Z+" nicht im Stich."],
    weicht:["wird nervös",(A)=>A+" bekommt Angst und dreht früh ab."],
    bleibt:["bleibt dran",(A)=>A+" bleibt angeschlagen bei den Seinen."],
    zoegert:["zögert",(A)=>A+" verliert die Nerven und zögert."],
    pose:["Habt ihr das gesehen?",(A)=>A+" lässt sich feiern, statt weiterzukämpfen."]
  });
  function tdmKoerperWesen(e,still){
    const A=U[e.wer], Z=e.ziel!=null?U[e.ziel]:null, w=TDM_WESEN[e.art]; if(!A||!w||still||A.down)return;
    schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-46,txt:w[0],life:1.6,randHell:true,wesen:A});
    if(e.art==="zoegert"){ const R=tdmReplay, D=R?tdmTaktSek(R):1.7; TDM_TAUMEL_BIS.set(A,{ab:t, bis:t+0.9*D, dx:0.35, dy:0, ruck:0.2*D}); }   // wankt kurz, ohne Sterne
    if(e.art==="pose"){ A.lunge=Math.max(A.lunge||0,0.3); tdmKoerperFxLegen({typ:"keuch", ax:A.x, ay:A.y, zx:A.x, zy:A.y, dauer:1400, farbe:"#ffd86b", fig:A}); }
    if(Z&&(e.art==="ehrgeiz"||e.art==="rampe"||e.art==="meute"||e.art==="fair"||e.art==="fuehrt")){ if(e.art!=="fuehrt")A.tgt=Z; tdmKoerperFxLegen({typ:"ziel", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:800, farbe:kampfSeitenFarbe(A.side)}); }
    feedEreignis(A.side,w[1](A.n,Z?Z.n:""));
  }
  function tdmKoerperRempler(e,still){
    if(still)return;
    const A=U[e.wer], B=U[e.ziel]; if(!A||!B)return;
    tdmKoerperFxLegen({typ:"rempler", ax:A.x, ay:A.y, zx:B.x, zy:B.y, dauer:560, farbe:"#f6e08a"});
    schwebeT({x:(A.x+B.x)/2,y:Math.min(A.y,B.y)-34,txt:"Rempler",life:.9});
    A.lunge=Math.max(A.lunge||0,0.14);
    feedEreignis(A.side,A.n+" rempelt "+B.n+" an.");
  }
  // Zielwechsel: der Jaeger schaut auf das neue Ziel, ein heller Strich zeigt ihn kurz, "Neues Ziel" steht an der Figur (nur Anzeige).
  function tdmKoerperZielwechsel(e,still){
    const A=U[e.wer], Z=U[e.ziel]; if(!A||!Z||still)return;
    A.tgt=Z;
    tdmKoerperFxLegen({typ:"ziel", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:900, farbe:kampfSeitenFarbe(A.side)});
    schwebeT({x:A.x,y:A.y-34,txt:"Neues Ziel: "+(Z.n||"").split(" ")[0],life:1.2});
    tdmPersWort(A,"ziel");   // B4: das Typische der Persoenlichkeit (stuerzt sich rein, fordert heraus ...)
  }
  // P8c RUECKZUG / AUSWEICHEN: der Rueckzieher bekommt einen Strich zum Heiler (Rueckzug) bzw. weg vom Gegner (Ausweichen), die Figur schaut in ihre Laufrichtung (Anzeige liest den Ort), ein kurzer Text steht an ihr.
  function tdmKoerperRueckzug(e,still){
    const A=U[e.wer], Z=U[e.ziel]; if(!A||!Z||still)return;
    if(e.typ==="rueckzug"){
      if(e.weg){   // K3: ohne Heiler weg vom Gegner: der Strich zeigt die Fluchtrichtung (vom Gegner weg), der Gegner steht im Bild
        const dx=A.x-Z.x, dy=A.y-Z.y, l=Math.hypot(dx,dy)||1, wl=KZW_PUSTE.wegAbstand;
        tdmKoerperFxLegen({typ:"ziel", ax:A.x, ay:A.y, zx:A.x+dx/l*wl, zy:A.y+dy/l*wl*0.6, dauer:1100, farbe:"#9be39b"});
        schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-58,txt:"Rückzug",life:1.2,status:true});
        feedEreignis(A.side,A.n+" zieht sich vor "+Z.n+" zurück und holt Luft.");
        tdmPersWort(A,"rueckzug");
        return;
      }
      tdmKoerperFxLegen({typ:"ziel", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:1100, farbe:"#9be39b"});
      schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-58,txt:"Rückzug",life:1.2,status:true});   // P8d: eigene Stelle (hoeher, zur eigenen Seite), nicht auf den Schadenszahlen
      feedEreignis(A.side,A.n+" zieht sich zu "+Z.n+" zurück.");
      tdmPersWort(A,"rueckzug");
    }else{
      schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-58,txt:"Weicht aus",life:0.9,status:true});
      tdmPersWort(A,"ausweichen");
    }
  }
  // P8d: Statustexte (Rueckzug, Weicht aus) stehen 58 Punkte ueber der Figur (Schadenszahlen 26, Zusatztexte 40 bis 62) und 30 Punkte zur eigenen Seite versetzt, klein und gedaempft gezeichnet (70-01); nur Anzeige.
  function tdmStatusVersatz(A){ return (A.side%2===0?-1:1)*30; }
  // P8b: Blickrichtung der Heiler -- wer in diesem Takt heilt (Ereignis "heilen"), schaut zum Patienten (Zielstrich gibt es fuer Heilen nicht, `kzwZiel` ist dann leer).
  const tdmHeilBlickCache={g:null,takt:-1,m:null};
  function tdmHeilBlick(R,takt){
    const c=tdmHeilBlickCache; if(c.g===R.g.gefecht&&c.takt===takt)return c.m;
    const m=new Map(); const tk=R.g.gefecht.takte[takt-1];
    if(tk)for(const e of tk.ereignisse)if(e.typ==="heilen"&&e.wer!=null&&e.ziel!=null)m.set(e.wer,e.ziel);
    c.g=R.g.gefecht; c.takt=takt; c.m=m; return m;
  }
  // P8b HEILEN: der Heiler schaut zum Patienten, ein gruener Strahl mit wandernden Kreuzen laeuft zu ihm, am Patienten steigen Kreuze auf, "+n" schwebt gruen; der Patient bekommt sein Leben zurueck (hp, nur Anzeige).
  function tdmKoerperHeilen(e,still){
    const H=U[e.wer], P=U[e.ziel]; if(!H||!P)return;
    P.hp=Math.min(P.max,P.hp+(e.heil||0)); H.tgt=P;
    if(still)return;
    H.lunge=Math.max(H.lunge||0,0.1);
    zustandMelden(P,"geheilt",1.6);
    tdmKoerperFxLegen({typ:"heilen", ax:H.x, ay:H.y, zx:P.x, zy:P.y, dauer:1000, farbe:"#7be0a4"});
    klangHeil();
    schwebe({x:P.x,y:P.y-30,txt:"+"+Math.round(e.heil||0),life:1,heil:true});
    feedEreignis(H.side,H.n+" heilt "+P.n+".");
    tdmPersWort(H,"heilen");
    { const pw=typeof persOf!=="undefined"?persOf[H.n]:null; if(pw==="beschuetzer"||pw==="bollwerk")tdmSchutzFaden(e.wer,e.ziel); }   // T6: Beschuetzer heilt: Faden zum Geschuetzten
  }
  // P8b ABFANGEN: der Schuetzer steht zwischen Schuetzling und Angreifer; ein Schildbogen blitzt an ihm in Richtung Angreifer, eine Schutzlinie verbindet ihn mit dem Schuetzling, "Abgefangen!" steht ueber ihm; den Treffer
  // selbst zeigt das folgende Treffer-Ereignis (jetzt mit ihm als Ziel).
  function tdmKoerperAbfang(e,still){
    const D=U[e.wer], W=U[e.ziel], T=U[e.von]; if(!D||!W||!T)return;
    D.tgt=T;
    if(still)return;
    D.lunge=Math.max(D.lunge||0,0.12);
    zustandMelden(W,"geschuetzt",1.4,D.n+" fängt den Schlag ab");
    tdmKoerperFxLegen({typ:"abfang", ax:D.x, ay:D.y, zx:W.x, zy:W.y, tx:T.x, ty:T.y, dauer:900, farbe:"#9ed0ff"});
    klangParade(120);
    schwebeT({x:D.x,y:D.y-62,txt:"Abgefangen!",life:1.2,crit:true});
    feedEreignis(D.side,D.n+" fängt den Schlag von "+T.n+" für "+W.n+" ab.");
    tdmPersWort(D,"abfang");
    tdmSchutzFaden(e.wer,e.ziel);   // T6: wer abfaengt, schuetzt: Faden vom Schuetzer zum Geschuetzten
  }
  // P9 HINDERNISSE (Anzeige): Zustand der Pappen und der Stachelfalle aus den Ereignissen des Protokolls (`gefecht.hind` = Lage, Ereignisse wand / wand-bricht / falle-*). Gezeichnet in 61-10
  // (Pappen tiefensortiert wie die Requisiten, Platten am Boden). Reine Anzeige: Zeitstempel der Wanduhr, nichts davon rechnet.
  let tdmHindAnz=null;   // {l, seg, hp0, dick, waende:[{x,y,seg:[{hp,bruch,zucke}]}], falle:{x,y,rx,ry,warnAb,anAb}}
  function tdmHindStart(g0){
    const h=g0&&g0.gefecht&&g0.gefecht.hind; if(!h)return null;
    return {l:h.l, seg:h.seg, hp0:h.hp0, dick:h.dick, waende:h.waende.map(w=>({x:w.x,y:w.y,seg:Array.from({length:h.seg},()=>({hp:h.hp0,bruch:null,zucke:null}))})), falle:Object.assign({},h.falle,{warnAb:null,anAb:null,aus:null})};
  }
  const tdmHindSeg=(e)=>{ const H=tdmHindAnz, w=H&&H.waende[e.wand]; return w?w.seg[e.seg]:null; };
  function tdmHindWand(e,still){
    const sg=tdmHindSeg(e); if(!sg)return;
    sg.hp=e.hp; if(still)return;
    sg.zucke=jetztMs();
    const A=U[e.wer];
    if(A){
      A.lunge=Math.max(A.lunge||0,0.16);
      const ra=tdmKoerperRolle(e.wer);
      if(tdmKoerperFern(ra))tdmKoerperFxLegen({typ:"schuss", art:tdmSchussArt(A,ra), ax:A.x, ay:A.y, zx:e.x, zy:e.y, dauer:340, farbe:kampfSeitenFarbe(A.side), treffer:true, side:A.side});
    }
    const f={typ:"papier", ax:e.x, ay:e.y, zx:e.x, zy:e.y, dauer:560, farbe:"#c9a46a"}; tdmKoerperFxLegen(f);
    if(A&&tdmKoerperFern(tdmKoerperRolle(e.wer)))f.ab+=240;
    schwebe({x:e.x,y:e.y-70,txt:"−"+Math.round(e.wucht||0),life:.9});
  }
  function tdmHindBruch(e,still){
    const sg=tdmHindSeg(e); if(!sg)return;
    sg.hp=0; if(still){ sg.bruch=-1e9; return; }
    sg.bruch=jetztMs();
    tdmKoerperFxLegen({typ:"bruch", ax:e.x, ay:e.y, zx:e.x, zy:e.y, dauer:1000, farbe:"#c9a46a"});
    schwebeT({x:e.x,y:e.y-80,txt:"Pappwand bricht!",life:1.5,crit:true});
    const A=U[e.wer]; if(A)feedEreignis(A.side,A.n+" bricht die Pappwand: ein Durchgang entsteht.");
  }
  function tdmHindFalle(e,still){
    const H=tdmHindAnz, F=H&&H.falle; if(!F)return;
    if(e.typ==="falle-warn"){ if(still)return; F.warnAb=jetztMs(); schwebeT({x:F.x,y:F.y-50,txt:"Falle gleich!",life:1.4,status:true}); feed(null,"Die Stachelfalle in der Mitte löst gleich aus.",false,undefined,"zwischenstand"); return; }
    if(e.typ==="falle-an"){ if(still)return; F.anAb=jetztMs(); return; }
    if(e.typ==="falle-aus"){ const A=U[e.wer]; if(!A||still)return; schwebeT({x:A.x,y:A.y-58,txt:"Springt über!",life:1,status:true}); return; }
    const Z=U[e.ziel]; if(!Z)return;
    const d=e.wucht||0, hpVorher=Z.hp;
    // <hash-aus> LEBENSBALKEN (30.12., reine Anzeige): wie beim Treffer, leer erst mit dem Fall.
    if(Z.hp-d<1&&!Z.down&&Z.hp>0){ Z.hp=1+d; }
    // </hash-aus>
    Z.hp=Math.max(0,Z.hp-d); if(still)return;
    schwebe({x:Z.x,y:Z.y-26,txt:"−"+Math.round(d),life:.9,crit:true});
    schwebeT({x:Z.x,y:Z.y-58,txt:"Stacheln!",life:1.1,status:true});
    Z.lunge=Math.max(Z.lunge||0,0.1);
    blutTreffer(null,Z,hpVorher,false);
    feedEreignis(Z.side,e.von!=null&&U[e.von]?Z.n+" wird von "+U[e.von].n+" in die Stachelfalle gestoßen.":Z.n+" läuft in die Stachelfalle.");
  }
  // Lage von Sternen und Schild des Taumelns (Mitte der Sterne kx/ky, Groesse fg); gleiche Zahlen fuer Zeichnen und fuer die Plaketten-Planung (82-05), damit keine Plakette darunter liegt.
  function tdmTaumelGeom(f,kr,p1){
    const pk=kr?kernPunkt(kr,f.fig?f.fig.x:f.zx,f.fig?f.fig.y:f.zy):[p1[0],p1[1]], fg=kr?Math.max(1.9,kr.fig/1.5):1.9;
    return {fg, kx:pk[0], ky:pk[1]-(kr?kr.koerperHoch+38*kr.fig:50)};
  }
  // Kasten um Sterne und Schild aller gerade laufenden Taumel-Effekte (Leinwandpunkte); die Plaketten weichen ihnen aus (TAUMEL FREI, 20.12.).
  function tdmTaumelKaesten(kr){
    const R=tdmReplay, kaesten=[]; if(!R||!R.respawn||!R.mitOrt||!tdmKoerperFx.length)return kaesten;
    const ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs();
    for(const f of tdmKoerperFx){
      if(f.typ!=="taumel")continue; const a=(ms-f.ab)/f.dauer; if(!(a>=0&&a<0.95))continue;
      const tg=tdmTaumelGeom(f,kr,kr?kernPunkt(kr,f.zx,f.zy):[f.zx,f.zy]), fg=tg.fg;
      kaesten.push({x0:tg.kx-58*fg,x1:tg.kx+29*fg,y0:tg.ky-22*fg,y1:tg.ky+15*fg});
    }
    return kaesten;
  }
  function zeichneTdmKoerper(){
    const R=tdmReplay; if(!R||!R.respawn||!R.mitOrt||disc!=="tdm"||!tdmKoerperFx.length)return;
    const kr=kernAktuell, ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs(), hoch=kr?kr.koerperHoch*0.55:12;
    const pkt=(x,y)=>{ const p=kr?kernPunkt(kr,x,y):[x,y]; return [p[0],p[1]-hoch]; };
    ctx.save();
    for(let i=tdmKoerperFx.length-1;i>=0;i--){
      const f=tdmKoerperFx[i], a=(ms-f.ab)/f.dauer;
      if(a>=1){ if(tdmKoerperFrier==null)tdmKoerperFx.splice(i,1); continue; }
      if(a<0)continue;
      const p0=pkt(f.ax,f.ay), p1=pkt(f.zx,f.zy);
      if(f.typ==="schuss"){
        // Flug in ~60 % der Zeit, danach Einschlag (Treffer) oder Weiterflug und Verblassen (daneben).
        const flug=Math.min(1,a/0.6), dx=p1[0]-p0[0], dy=p1[1]-p0[1], len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len;
        const ende=f.treffer?1:1.35, q=Math.min(ende,flug*ende), x=p0[0]+dx*q, y=p0[1]+dy*q;
        const schweif=Math.min(q,0.28)*len;
        ctx.globalAlpha=a>0.6&&!f.treffer?Math.max(0,1-(a-0.6)/0.4):1;
        // Effekt-Paket: Geschoss-Streifen (Schleife, Spitze vorn, in Flugrichtung gedreht); nach dem Flug uebernimmt bei einem Treffer der Einschlag-Eintrag. Ohne geladenes Bild die alte Zeichnung.
        if(f.vfx&&tdmVfxBild(f.vfx)){
          if(!f.treffer||a<=0.6)tdmVfxZeichne(f.vfx,ms-f.ab,x,y,Math.atan2(uy,ux),a>0.6&&!f.treffer?Math.max(0,1-(a-0.6)/0.4):1);
          continue;
        }
        if(f.art==="pfeil"){
          ctx.strokeStyle="#e9d9b0"; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(x-ux*Math.min(schweif,26),y-uy*Math.min(schweif,26)); ctx.lineTo(x,y); ctx.stroke();
          ctx.fillStyle="#f4ead0"; ctx.beginPath(); ctx.moveTo(x+ux*5,y+uy*5); ctx.lineTo(x-ux*2-uy*3,y-uy*2+ux*3); ctx.lineTo(x-ux*2+uy*3,y-uy*2-ux*3); ctx.closePath(); ctx.fill();
        }else if(f.art==="spur"){
          ctx.strokeStyle="#fff4c2"; ctx.lineWidth=2.6; ctx.shadowColor="#ffd25a"; ctx.shadowBlur=10; ctx.beginPath(); ctx.moveTo(x-ux*Math.min(schweif*1.4,60),y-uy*Math.min(schweif*1.4,60)); ctx.lineTo(x,y); ctx.stroke(); ctx.shadowBlur=0;
        }else{
          const g=ctx.createRadialGradient(x,y,0,x,y,11); const kern=f.art==="heil"?"#d8ffe6":"#ffffff";
          g.addColorStop(0,kern); g.addColorStop(0.45,f.art==="heil"?"#7be0a4":f.farbe); g.addColorStop(1,"rgba(255,255,255,0)");
          ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,11,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle=f.art==="heil"?"rgba(123,224,164,.55)":f.farbe; ctx.globalAlpha*=0.5; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x-ux*Math.min(schweif,40),y-uy*Math.min(schweif,40)); ctx.lineTo(x,y); ctx.stroke();
        }
        // Muendungsblitz am Schuetzen (erste 20 %) und Einschlagfunken am Ziel (nach dem Flug, nur bei Treffer).
        ctx.globalAlpha=1;
        if(a<0.2){ ctx.fillStyle=f.art==="spur"?"rgba(255,230,140,.9)":"rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(p0[0]+ux*10,p0[1]+uy*10,6*(1-a/0.2)+2,0,Math.PI*2); ctx.fill(); }
        if(f.treffer&&a>0.6){ const b=(a-0.6)/0.4; ctx.strokeStyle="rgba(255,244,200,"+(1-b).toFixed(2)+")"; ctx.lineWidth=2;
          for(let k=0;k<6;k++){ const w=k*Math.PI/3+0.4, r0=4+b*5, r1=r0+6+b*10; ctx.beginPath(); ctx.moveTo(p1[0]+Math.cos(w)*r0,p1[1]+Math.sin(w)*r0); ctx.lineTo(p1[0]+Math.cos(w)*r1,p1[1]+Math.sin(w)*r1); ctx.stroke(); } }
      }else if(f.typ==="einschlag"){
        // Effekt-Paket: Einschlag bzw. Aufprall am Ziel (Streifen laeuft einmal ab). Ohne geladenes Bild nichts (der Blutfleck und die Schadenszahl zeigen den Treffer ohnehin).
        tdmVfxZeichne(f.vfx,ms-f.ab,p1[0],p1[1],0,1,f.schwach?tdmVfxMass(f.vfx)*1.3:tdmVfxMass(f.vfx));
      }else if(f.typ==="block"){
        // Funkenbogen am Ziel: die Waffe faengt den Schlag (kurzer heller Bogen zur Seite des Angreifers).
        const dx=p0[0]-p1[0], dy=p0[1]-p1[1], len=Math.hypot(dx,dy)||1, w=Math.atan2(dy,dx), b=Math.min(1,a/0.5);
        ctx.globalAlpha=1-a; ctx.strokeStyle=f.farbe; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(p1[0],p1[1],14+b*6,w-0.7,w+0.7); ctx.stroke();
        ctx.strokeStyle="#ffffff"; ctx.lineWidth=1.6; for(let k=-1;k<=1;k++){ const q=w+k*0.45, r0=16+b*4, r1=r0+7+b*8; ctx.beginPath(); ctx.moveTo(p1[0]+Math.cos(q)*r0,p1[1]+Math.sin(q)*r0); ctx.lineTo(p1[0]+Math.cos(q)*r1,p1[1]+Math.sin(q)*r1); ctx.stroke(); }
      }else if(f.typ==="ziel"&&!(typeof tdmDuellSicht==="function"&&tdmDuellSicht())){
        // heller Zielstrich mit Pfeilspitze, Ring am neuen Ziel; blendet nach 0,9 s aus
        const dx=p1[0]-p0[0], dy=p1[1]-p0[1], len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len, b=Math.min(1,a/0.4);
        ctx.globalAlpha=Math.max(0,1-Math.max(0,(a-0.5)/0.5)); ctx.strokeStyle=f.farbe; ctx.lineWidth=3;
        ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p0[0]+dx*b,p0[1]+dy*b); ctx.stroke();
        ctx.fillStyle=f.farbe; ctx.beginPath(); const hx=p0[0]+dx*b, hy=p0[1]+dy*b; ctx.moveTo(hx+ux*7,hy+uy*7); ctx.lineTo(hx-ux*3-uy*5,hy-uy*3+ux*5); ctx.lineTo(hx-ux*3+uy*5,hy-uy*3-ux*5); ctx.closePath(); ctx.fill();
        ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(p1[0],p1[1]+hoch*0.5,18+6*b,8+3*b,0,0,Math.PI*2); ctx.stroke();
      }else if(f.typ==="heilen"){
        // Strahl in Heilfarbe vom Heiler zum Patienten (waechst in den ersten 25 %), drei Kreuze wandern entlang, am Patienten ein Ring und aufsteigende Kreuze.
        const dx=p1[0]-p0[0], dy=p1[1]-p0[1], len=Math.hypot(dx,dy)||1, b=Math.min(1,a/0.25), aus=a>0.7?Math.max(0,1-(a-0.7)/0.3):1;
        ctx.globalAlpha=0.8*aus; ctx.strokeStyle=f.farbe; ctx.lineWidth=9; ctx.shadowColor=f.farbe; ctx.shadowBlur=16;
        ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p0[0]+dx*b,p0[1]+dy*b); ctx.stroke(); ctx.shadowBlur=0;
        ctx.globalAlpha=aus; ctx.fillStyle="#eafff2";
        const kreuz=(x,y,r)=>{ ctx.save(); ctx.shadowColor="#0b3d22"; ctx.shadowBlur=3; ctx.fillRect(x-r,y-r*0.3,r*2,r*0.6); ctx.fillRect(x-r*0.3,y-r,r*0.6,r*2); ctx.restore(); };
        for(let k=0;k<3;k++){ const q=((a*1.6+k/3)%1)*b; kreuz(p0[0]+dx*q,p0[1]+dy*q,5); }
        const r2=a<0.25?0:Math.min(1,(a-0.25)/0.5);
        ctx.strokeStyle=f.farbe; ctx.lineWidth=4; ctx.globalAlpha=aus*(1-r2*0.5); ctx.beginPath(); ctx.ellipse(p1[0],p1[1]+hoch*0.5,18+r2*16,8+r2*7,0,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle="#d8ffe6"; ctx.globalAlpha=aus*(a>0.25?1:0);
        for(let k=0;k<3;k++){ const ph=((a-0.25)*1.5+k*0.33)%1; kreuz(p1[0]+(k-1)*13,p1[1]-ph*40,4.5); }
      }else if(f.typ==="abfang"){
        // Schildbogen am Schuetzer in Richtung Angreifer (kurzer Blitz), Schutzlinie zum Schuetzling, kleiner Ring am Schuetzling.
        const pt=pkt(f.tx,f.ty), w=Math.atan2(pt[1]-p0[1],pt[0]-p0[0]), b=Math.min(1,a/0.3), aus=a>0.6?Math.max(0,1-(a-0.6)/0.4):1;
        ctx.globalAlpha=aus; ctx.strokeStyle=f.farbe; ctx.lineWidth=7; ctx.shadowColor=f.farbe; ctx.shadowBlur=14;
        ctx.beginPath(); ctx.arc(p0[0]+Math.cos(w)*10,p0[1]+Math.sin(w)*10,22+b*6,w-1.0,w+1.0); ctx.stroke(); ctx.shadowBlur=0;
        ctx.strokeStyle="#ffffff"; ctx.lineWidth=2.6; ctx.beginPath(); ctx.arc(p0[0]+Math.cos(w)*10,p0[1]+Math.sin(w)*10,22+b*6,w-0.6,w+0.6); ctx.stroke();
        ctx.globalAlpha=0.85*aus; ctx.strokeStyle=f.farbe; ctx.lineWidth=3.2; ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke();
        ctx.lineWidth=3.2; ctx.beginPath(); ctx.ellipse(p1[0],p1[1]+hoch*0.5,16+b*5,7+b*2,0,0,Math.PI*2); ctx.stroke();
      }else if(f.typ==="papier"||f.typ==="bruch"){
        // P9: Papierfetzen (Treffer auf eine Pappe) bzw. Scherben und Staubring (Pappe bricht): feste Winkel, Schwerkraft, blenden aus.
        const n=f.typ==="bruch"?16:6, st=f.typ==="bruch"?1.7:1.0;
        ctx.fillStyle=f.farbe;
        for(let k=0;k<n;k++){
          const w=k*2.399963+0.7, v=(26+((k*37)%29))*st, tt=a*0.9, x=p0[0]+Math.cos(w)*v*tt*1.2, y=p0[1]+Math.sin(w)*v*tt*0.55-22*Math.sin(Math.min(1,tt*1.6)*Math.PI*0.5)*st+60*tt*tt;
          ctx.globalAlpha=Math.max(0,1-a*1.1); ctx.save(); ctx.translate(x,y); ctx.rotate(w+a*5); ctx.fillRect(-3,-2,6,4); ctx.restore();
        }
        if(f.typ==="bruch"){
          const b=Math.min(1,a/0.8); ctx.globalAlpha=Math.max(0,0.5-b*0.5); ctx.strokeStyle="#e7d6b0"; ctx.lineWidth=5;
          ctx.beginPath(); ctx.ellipse(p0[0],p0[1]+hoch*0.9,14+b*40,6+b*17,0,0,Math.PI*2); ctx.stroke();
        }
      }else if(f.typ==="taumel"){
        // K4: drei Sterne kreisen am Kopf des Wankenden (Iso-Ellipse), links daneben ein Schild; die Fuellung zeigt die Ruestungsstufe (0 leer, 1 Bronze, 2 Stahl, 3 Gold), die Querstriche zaehlen sie.
        const tg=tdmTaumelGeom(f,kr,p1), fg=tg.fg, kx=tg.kx, ky=tg.ky, w=a*14, aus=a<0.8?1:Math.max(0,1-(a-0.8)/0.2);
        ctx.globalAlpha=aus; ctx.fillStyle="#ffe27a"; ctx.strokeStyle="#3a2c05"; ctx.lineWidth=2; ctx.shadowColor="#ffd25a"; ctx.shadowBlur=8;
        for(let q=0;q<3;q++){ const ph=w+q*2.0944, sx=kx+Math.cos(ph)*22*fg, sy=ky+Math.sin(ph)*8*fg; ctx.beginPath(); for(let z=0;z<10;z++){ const rr=(z%2?2.6:6)*fg, an=-Math.PI/2+z*Math.PI/5; ctx.lineTo(sx+Math.cos(an)*rr,sy+Math.sin(an)*rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.shadowBlur=0;
        const st=f.stufe|0, sx=kx-40*fg, sy=ky-4*fg, farben=["#2b2f38","#b07a45","#aeb8c4","#e8c14a"];
        ctx.save(); ctx.translate(sx,sy); ctx.scale(1.4*fg,1.4*fg); ctx.translate(-sx,-sy);
        ctx.fillStyle="rgba(10,12,18,0.85)"; ctx.beginPath(); ctx.arc(sx,sy+1,12,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx-7,sy-7); ctx.lineTo(sx+7,sy-7); ctx.lineTo(sx+7,sy+1); ctx.quadraticCurveTo(sx+7,sy+8,sx,sy+11); ctx.quadraticCurveTo(sx-7,sy+8,sx-7,sy+1); ctx.closePath();
        ctx.fillStyle=farben[Math.max(0,Math.min(3,st))]; ctx.fill(); ctx.strokeStyle=st?"#fff6d8":"#c7ceda"; ctx.lineWidth=2.4; ctx.stroke();
        ctx.strokeStyle="rgba(15,15,22,0.95)"; ctx.lineWidth=2; for(let q=0;q<st;q++){ ctx.beginPath(); ctx.moveTo(sx-4.5,sy-3+q*4); ctx.lineTo(sx+4.5,sy-3+q*4); ctx.stroke(); }
        ctx.restore();
      }else if(f.typ==="keuch"){
        // K3: fuenf Schweisstropfen spritzen vom Kopf, drei Atemwolken steigen auf und wachsen; die Figur ist der Anker (folgt ihr). Groesse wie die Sterne des Taumelns (fg), damit sie in der Mittelkamera zu sehen sind.
        const pk=kr?kernPunkt(kr,f.fig?f.fig.x:f.zx,f.fig?f.fig.y:f.zy):[p1[0],p1[1]], fg=kr?Math.max(1.9,kr.fig/1.5):1.9, kx=pk[0], ky=pk[1]-(kr?kr.koerperHoch+34*kr.fig:44), aus=a<0.75?1:Math.max(0,1-(a-0.75)/0.25);
        ctx.fillStyle=f.farbe; ctx.strokeStyle="#0d2a40"; ctx.lineWidth=2;
        for(let q=0;q<5;q++){ const ph=((a*2.2+q*0.2)%1), sg=q%2?1:-1, sx=kx+sg*(8+ph*30+q*3)*fg, sy=ky+(-6+ph*26-16*Math.sin(ph*Math.PI))*fg, r=(3.4-1.2*ph)*fg;
          ctx.globalAlpha=aus*0.95; ctx.beginPath(); ctx.moveTo(sx,sy-r*1.8); ctx.quadraticCurveTo(sx+r*1.3,sy,sx,sy+r); ctx.quadraticCurveTo(sx-r*1.3,sy,sx,sy-r*1.8); ctx.fill(); ctx.stroke(); }
        ctx.strokeStyle="rgba(13,42,64,0.8)";
        for(let q=0;q<3;q++){ const ph=((a*1.5+q*0.34)%1), sx=kx+(q-1)*14*fg, sy=ky-6*fg-ph*26*fg, r=(5+ph*8)*fg;
          ctx.globalAlpha=aus*0.85*(1-ph*0.7); ctx.fillStyle="#f2faff"; ctx.beginPath(); ctx.ellipse(sx,sy,r*1.3,r*0.8,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
      }else if(f.typ==="rempler"){
        // Stossring zwischen den beiden und zwei Staubstriche auseinander.
        const mx=(p0[0]+p1[0])/2, my=(p0[1]+p1[1])/2, b=Math.min(1,a/0.7);
        ctx.globalAlpha=1-a; ctx.strokeStyle=f.farbe; ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(mx,my,10+b*22,5+b*10,0,0,Math.PI*2); ctx.stroke();
        const dx=p1[0]-p0[0], dy=p1[1]-p0[1], len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len;
        ctx.strokeStyle="#ffffff"; ctx.lineWidth=2; for(const sg of [-1,1]){ ctx.beginPath(); ctx.moveTo(mx+ux*sg*(8+b*4),my+uy*sg*(8+b*4)); ctx.lineTo(mx+ux*sg*(18+b*14),my+uy*sg*(18+b*14)); ctx.stroke(); }
      }
    }
    ctx.restore();
  }
  // </hash-aus>

  // <hash-aus> BEZIEHUNGEN UND PERSOENLICHKEIT IM TDM (B4/B3b, 15.12.): reine Anzeige -- ein Faden zwischen zwei Figuren, die Freunde oder Rivalen sind, ein Einblender dazu, ein kurzes Wort zur Persoenlichkeit
  // und Schwebetexte, die einander nicht mehr ueberdecken (Zeilenabstand im Zeichnen, 70-01). Kein rr(), kein Feld an Kaempfer-/Spielerobjekten (Effekte in einer modulweiten Liste, Wanduhr-Zeit).
  // Die Zahlen liest die Anzeige aus `p.beziehungen` der Spieler (App-Bruecke `arena-kader-adapter.ts`, nur hinter dem Stempel spielerBeziehungenRegel); ohne sie zeigt dieser Block nichts.
  // Gezeigt wird nur, was die Rechnung ohnehin tut: ein Heiler, der einen Freund heilt, ein Schuetzer, der einen Freund abfaengt, ein Treffer oder eine Ausschaltung unter Rivalen, immer bei beiden im Bild.
  const BEZ_BLAU=SOZ.farbe.freund, BEZ_ROT=SOZ.farbe.rivale;   // Sozial-Baustein (20-05)
  let tdmBezBoxen=[];   // die zuletzt gezeichneten Einblender (nur Sonde)
  const tdmBezFx=[];   // {a,b (Nummern der Figuren), schl (Paar), ab/bis (Wanduhr ms), farbe, kopf, zeile}
  const tdmBezZuletzt=new Map();   // Paar -> Wanduhr-Zeit der letzten Einblendung (nicht jeden Treffer neu ankuendigen)
  const tdmPersZuletzt=new Map();  // Figur -> Wanduhr-Zeit des letzten Persoenlichkeitsworts
  function tdmBezSpieler(name){ return SQUAD.find(p=>p.n===name)||OPP.find(p=>p.n===name)||null; }
  function tdmBezVon(a,b){ const p=tdmBezSpieler(a), v=p&&p.beziehungen?p.beziehungen[b]:0; return typeof v==="number"?v:0; }
  // Die staerkere der beiden Sichten (A auf B, B auf A): -1 Erzfeind ... +1 Bund, 0 = nichts Wirksames.
  function tdmBezPaar(a,b){ const x=tdmBezVon(a,b), y=tdmBezVon(b,a); return Math.abs(x)>=Math.abs(y)?x:y; }
  const TDM_BEZ_ABSICHT={heilen:"helfen", abfang:"schuetzen", treffer:"angreifen", ko:"angreifen"};   // Sozial-Baustein: der Grund im Einblender ("A hilft Freund B")
  function tdmBezEreignis(e,still){
    if(still||!tdmReplay||!tdmReplay.respawn||disc!=="tdm")return;
    let art=null;
    if(e.typ==="heilen")art="heilen"; else if(e.typ==="abfang")art="abfang";
    else if(e.typ==="treffer"||e.typ==="schwachstelle")art="treffer"; else if(e.typ==="ko")art="ko";
    if(!art||e.wer==null||e.ziel==null)return;
    const A=U[e.wer], B=U[e.ziel]; if(!A||!B||A===B)return;
    const v=tdmBezPaar(A.n,B.n); if(!v)return;
    const freund=v>0;
    // Freunde zeigt nur Hilfe (Heilen, Abfangen), Rivalen nur Gegeneinander (Treffer, Ausschaltung).
    if(freund!==(art==="heilen"||art==="abfang"))return;
    if(kzwDist(A,B)>88)return;   // Faden und Einblender nur bei echter Naehe (hoechstens 2,0 m), wie jede Interaktion
    const ms=jetztMs(), schl=Math.min(e.wer,e.ziel)+"-"+Math.max(e.wer,e.ziel)+(freund?"f":"r");
    const aktive=tdmBezFx.filter(x=>x.bis>ms);
    const gleiche=aktive.find(x=>x.schl===schl);
    if(gleiche){ gleiche.bis=Math.max(gleiche.bis,ms+900); tdmBezZuletzt.set(schl,ms); return; }   // dasselbe Paar: Faden bleibt, wird nicht doppelt gelegt
    if(aktive.length>=2)return;   // hoechstens zwei Faeden zugleich
    const frueher=tdmBezZuletzt.get(schl);
    const neuEinblender=!tdmSchStumm()&&aktive.filter(x=>x.kopf).length<2&&(frueher==null||ms-frueher>9000||art==="ko");   // P10: waehrend eines Pfiffs nur diese eine Meldung
    tdmBezZuletzt.set(schl,ms);
    const farbe=freund?BEZ_BLAU:BEZ_ROT, stark=Math.abs(v)>=0.99;
    const kopf=(freund?(stark?"Bund":"Freunde"):(stark?"Erzfeinde":"Rivalen"));
    tdmBezFx.push({a:e.wer, b:e.ziel, schl, ab:ms, bis:ms+(neuEinblender?3000:1100), farbe, kopf:neuEinblender?kopf:null, zeile:sozGrund(TDM_BEZ_ABSICHT[art],A.n.split(" ")[0],B.n.split(" ")[0],freund?(stark?SOZ.voll:SOZ.schwelle):(stark?-SOZ.voll:-SOZ.schwelle)), namen:neuEinblender?(A.n.split(" ")[0]+" · "+B.n.split(" ")[0]):null});
    if(tdmBezFx.length>24)tdmBezFx.shift();
    if(neuEinblender)feedEreignis(A.side,kopf+": "+A.n+" "+(freund?(art==="heilen"?"heilt ":"deckt "):(art==="ko"?"schaltet ":"trifft "))+B.n+(freund?(art==="heilen"?" – eilt zu Hilfe.":" – wirft sich dazwischen."):(art==="ko"?" aus – Rechnung beglichen.":" – die Rechnung ist offen.")));
  }
  // T6 (20.12.): BESCHUETZER-AKTION -- ein goldener Faden vom Beschuetzer zum Geschuetzten (Abfangen, Heilen durch Beschuetzer/Bollwerk), 1,6 s, nur bei echter Naehe wie jede Beziehung.
  // Gleiche Liste wie der Beziehungs-Faden (zeichneTdmBeziehung), ohne Einblender; ein vorhandener Faden desselben Paars wird nur verlaengert.
  const TDM_SCHUTZ_GOLD="#ffd27a";
  // Schutz-Faden "neu" (20.12.): breites goldenes Band mit Schein, wandernden Perlen, Pfeil und Schild-Zeichen in der Mitte, Ringe an beiden Fuessen, 2,0 s. Hebel `tdmSchutzFadenModus("alt")` = duenner gestrichelter Faden wie bisher (1,6 s).
  let TDM_SCHUTZ_FADEN_EXPLIZIT=null;
  const tdmSchutzFadenNeu=()=>TDM_SCHUTZ_FADEN_EXPLIZIT!=="alt";
  const TDM_SCHUTZ_ABSTAENDE=[];   // Sonde: Abstand (Spielfeld-Einheiten) Beschuetzer zu Geschuetztem je gelegtem Faden
  function tdmSchutzFaden(a,b){
    if(a==null||b==null||!tdmReplay||!tdmReplay.respawn||disc!=="tdm")return;
    const A=U[a], B=U[b]; if(!A||!B||A===B||kzwDist(A,B)>88)return;
    const ms=jetztMs(), schl=Math.min(a,b)+"-"+Math.max(a,b)+"s", dauer=tdmSchutzFadenNeu()?2000:1600;
    const gleiche=tdmBezFx.find(x=>x.schl===schl&&x.bis>ms);
    if(gleiche){ gleiche.bis=Math.max(gleiche.bis,ms+dauer); return; }
    tdmBezFx.push({a,b,schl,ab:ms,bis:ms+dauer,farbe:TDM_SCHUTZ_GOLD,kopf:null,zeile:null,namen:null,schutz:true});
    TDM_SCHUTZ_ABSTAENDE.push(Math.round(kzwDist(A,B))); if(TDM_SCHUTZ_ABSTAENDE.length>40)TDM_SCHUTZ_ABSTAENDE.shift();
    if(tdmBezFx.length>24)tdmBezFx.shift();
  }
  // Zeichnet den neuen Schutz-Faden (nur Anzeige): Bogen vom Beschuetzer (a) zum Geschuetzten (b), p0/p1 = Koerperpunkte auf dem Schirm.
  function tdmSchutzFadenZeichnen(f,p0,p1,ms,aus,kr){
    const dx=p1[0]-p0[0], dy=p1[1]-p0[1], len=Math.hypot(dx,dy)||1, heb=Math.min(46,10+len*0.22);
    const cx=(p0[0]+p1[0])/2, cy=(p0[1]+p1[1])/2-heb;
    const bz=(t)=>{ const u=1-t; return [u*u*p0[0]+2*u*t*cx+t*t*p1[0], u*u*p0[1]+2*u*t*cy+t*t*p1[1]]; };
    const wachs=Math.min(1,(ms-f.ab)/260);   // der Faden waechst vom Beschuetzer zum Geschuetzten
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round"; ctx.setLineDash([]);
    const strecke=(breite,farbe,alpha)=>{ ctx.globalAlpha=alpha*aus; ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); for(let i=1;i<=18;i++){ const q=bz(wachs*i/18); ctx.lineTo(q[0],q[1]); } ctx.stroke(); };
    strecke(11,"#ffb347",0.30); strecke(5.5,f.farbe,0.95); strecke(2,"#fff6d8",0.95);
    // Perlen wandern vom Beschuetzer zum Geschuetzten
    ctx.fillStyle="#fff6d8"; ctx.strokeStyle="#c98a1c"; ctx.lineWidth=1.5; ctx.globalAlpha=aus;
    for(let i=0;i<4;i++){ const t=((ms/650)+i/4)%1; if(t>wachs)continue; const q=bz(t); ctx.beginPath(); ctx.arc(q[0],q[1],4.2,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
    // Pfeilspitze kurz vor dem Geschuetzten
    if(wachs>=1){ const q=bz(0.84), r=bz(0.9), ang=Math.atan2(r[1]-q[1],r[0]-q[0]); ctx.save(); ctx.translate(r[0],r[1]); ctx.rotate(ang); ctx.fillStyle=f.farbe; ctx.strokeStyle="#7a4d0a"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(-6,-7); ctx.lineTo(-3,0); ctx.lineTo(-6,7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    // Schild-Zeichen auf dem Scheitel des Bogens
    { const m=bz(0.5*wachs); ctx.save(); ctx.translate(m[0],m[1]); ctx.globalAlpha=aus; ctx.fillStyle="rgba(8,10,14,.9)"; ctx.strokeStyle=f.farbe; ctx.lineWidth=2.2;
      ctx.beginPath(); ctx.moveTo(-9,-9); ctx.lineTo(9,-9); ctx.lineTo(9,0); ctx.quadraticCurveTo(9,8,0,12); ctx.quadraticCurveTo(-9,8,-9,0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle=f.farbe; ctx.beginPath(); ctx.moveTo(0,-5); ctx.lineTo(4,-2); ctx.lineTo(4,2); ctx.quadraticCurveTo(4,5,0,7); ctx.quadraticCurveTo(-4,5,-4,2); ctx.lineTo(-4,-2); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // Ringe an den Fuessen: klein beim Beschuetzer, pulsierend beim Geschuetzten
    const fuss=(u)=>kr?kernPunkt(kr,u.x,u.y):[u.x,u.y], fa=fuss(U[f.a]), fb=fuss(U[f.b]), puls=1+0.12*Math.sin(ms/110);
    ctx.lineWidth=3; ctx.strokeStyle=f.farbe; ctx.globalAlpha=0.8*aus; ctx.beginPath(); ctx.ellipse(fa[0],fa[1],17,8.5,0,0,Math.PI*2); ctx.stroke();
    ctx.globalAlpha=0.95*aus; ctx.beginPath(); ctx.ellipse(fb[0],fb[1],27*puls,13.5*puls,0,0,Math.PI*2); ctx.stroke();
    ctx.restore();
  }
  // Das Persoenlichkeitswort: ein kurzer Satz an der Figur, wenn sie das fuer ihre Art Typische tut (stuerzt sich rein, flieht, schuetzt). Hoechstens ein Wort je Figur und 7 Sekunden Wanduhr.
  const TDM_PERS_WORT={
    ziel:{draufgaenger:"stürzt sich rein", duellant:"fordert ihn heraus", opportunist:"nutzt die Lücke", schleicher:"schleicht heran"},
    rueckzug:{draufgaenger:"muss zurück", duellant:"taktischer Rückzug", opportunist:"flieht", schleicher:"taucht ab", bollwerk:"gibt Boden auf", beschuetzer:"holt Hilfe"},
    ausweichen:{opportunist:"hält Abstand", schleicher:"bleibt außer Reichweite", duellant:"weicht dem Zweikampf aus"},
    abfang:{beschuetzer:"Beschützer: wirft sich dazwischen", bollwerk:"Bollwerk: hält stand", draufgaenger:"springt ungefragt dazwischen", duellant:"springt dazwischen", opportunist:"springt dazwischen", schleicher:"springt dazwischen"},
    heilen:{beschuetzer:"sorgt für die Seinen", bollwerk:"hält die Seinen am Leben"}
  };
  function tdmPersWort(A,anlass){
    if(!A||disc!=="tdm"||!tdmReplay||!tdmReplay.respawn)return;
    const w=(TDM_PERS_WORT[anlass]||{})[typeof persOf!=="undefined"?persOf[A.n]:null]; if(!w)return;
    const ms=jetztMs(), f=tdmPersZuletzt.get(A.n); if(f!=null&&ms-f<7000)return;
    tdmPersZuletzt.set(A.n,ms);
    schwebeT({x:A.x+tdmStatusVersatz(A),y:A.y-66,txt:w,life:1.8,status:true,pers:true});   // T6: `pers` = Plakette in Gold (82-05), `status` bleibt fuer den alten Weg (70-01)
  }
  function zeichneTdmBeziehung(){
    if(!tdmBezFx.length||!tdmReplay||!tdmReplay.respawn||disc!=="tdm")return;
    const kr=kernAktuell, ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs(), hoch=kr?kr.koerperHoch*0.55:12;
    const pkt=(u)=>{ const p=kr?kernPunkt(kr,u.x,u.y):[u.x,u.y]; return [p[0],p[1]-hoch]; };
    // aufraeumen, dann: nur Paare, die einander noch nah sind (Faden reisst bei mehr als gut 2,4 m), hoechstens zwei zugleich (Einblender zuerst, dann die juengsten)
    for(let i=tdmBezFx.length-1;i>=0;i--)if(ms>=tdmBezFx[i].bis&&tdmKoerperFrier==null)tdmBezFx.splice(i,1);
    const sf=tdmSchutzFadenNeu();   // Schutz-Faden zuerst (er gehoert zu einer gerechneten Aktion), dann Einblender, dann die juengsten
    const sichtbar=tdmBezFx.filter(f=>ms>=f.ab&&ms<f.bis&&U[f.a]&&U[f.b]&&kzwDist(U[f.a],U[f.b])<=88).sort((x,y)=>(sf?(y.schutz?1:0)-(x.schutz?1:0):0)||(y.kopf?1:0)-(x.kopf?1:0)||y.ab-x.ab).slice(0,2);
    if(!sichtbar.length){ tdmBezBoxen=[]; return; }
    ctx.save();
    const boxen=[];
    for(const f of sichtbar){
      const A=U[f.a], B=U[f.b], aus=Math.max(0,Math.min(1,(ms-f.ab)/220,(f.bis-ms)/320));
      const p0=pkt(A), p1=pkt(B);
      if(f.schutz&&sf){ tdmSchutzFadenZeichnen(f,p0,p1,ms,aus,kr); continue; }
      // der Faden: gestrichelt, laeuft von A nach B, hell mit Schein
      ctx.globalAlpha=0.9*aus; ctx.strokeStyle=f.farbe; ctx.lineWidth=3; ctx.shadowColor=f.farbe; ctx.shadowBlur=10; ctx.setLineDash([9,6]); ctx.lineDashOffset=-(ms/55);
      ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur=0;
      ctx.fillStyle=f.farbe; for(const p of [p0,p1]){ ctx.beginPath(); ctx.arc(p[0],p[1],4.5,0,Math.PI*2); ctx.fill(); }
      if(f.kopf)boxen.push({f,aus,x:(p0[0]+p1[0])/2,y:Math.min(p0[1],p1[1]),yu:Math.max(p0[1],p1[1])});
    }
    // der Einblender: zwei Zeilen im dunklen Schild. Er steht NIE auf Figuren oder Gesichtsmarken: aus mehreren Plaetzen (ueber, unter und neben dem Paar) nimmt er den mit der kleinsten
    // Ueberdeckung (Figuren, Marken, andere Einblender, Anzeigetafeln oben, Rand), bei Gleichstand den ersten (zuerst oben). Hoechstens zwei zugleich (siehe tdmBezEreignis).
    ctx.textAlign="center"; ctx.textBaseline="middle";
    const belegt=[], OBEN=72, FIG_H=kr?kr.koerperHoch+16:64, FIG_B=22;
    const hindernisse=[tdmUhrZone()];
    for(const u of U){ if(!u||u.down)continue; const q=kr?kernPunkt(kr,u.x,u.y):[u.x,u.y]; hindernisse.push({x0:q[0]-FIG_B,x1:q[0]+FIG_B,y0:q[1]-FIG_H,y1:q[1]+10}); }
    for(const m of (typeof gesichtsMarken!=="undefined"?gesichtsMarken:[]))hindernisse.push({x0:m.x-m.r-2,x1:m.x+m.r+2,y0:m.y-m.r-2,y1:m.y+m.r+2});
    for(const b of (typeof schwebeBoxenAnzeige!=="undefined"?schwebeBoxenAnzeige:[]))hindernisse.push({x0:b.x-b.hb,x1:b.x+b.hb,y0:b.y-13,y1:b.y+6});
    const flaeche=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
    for(const o of boxen){
      const f=o.f, kopfT=f.kopf.toUpperCase();
      ctx.font="700 13px 'Barlow Condensed',sans-serif"; const w1=ctx.measureText(kopfT+"  "+f.namen).width;
      ctx.font="600 12px 'Barlow Condensed',sans-serif"; const w2=ctx.measureText(f.zeile).width;
      const bw=Math.max(w1,w2)+20, bh=38, xm=o.x, halbPaar=Math.abs(o.x-xm)+60;
      const kand=[];
      for(const dy of [112,152,192])kand.push([xm,o.y-dy]);
      for(const dy of [38,78])kand.push([xm,o.yu+dy]);
      for(const dx of [bw/2+48,bw/2+96]){ kand.push([xm+dx,(o.y+o.yu)/2-30]); kand.push([xm-dx,(o.y+o.yu)/2-30]); }
      let best=null;
      kand.forEach((c,i)=>{
        const x=Math.min(W-bw/2-6,Math.max(bw/2+6,c[0])), y=c[1], r={x0:x-bw/2,x1:x+bw/2,y0:y-bh/2,y1:y+bh/2};
        let sc=i*2;
        if(r.y0<OBEN)sc+=(OBEN-r.y0)*bw; if(r.y1>H-8)sc+=(r.y1-H+8)*bw;
        for(const h of hindernisse)sc+=flaeche(r,h)*3;
        for(const q of belegt)sc+=flaeche(r,{x0:q.x-q.bw/2-4,x1:q.x+q.bw/2+4,y0:q.y-q.bh/2-3,y1:q.y+q.bh/2+3})*6;
        if(!best||sc<best.sc)best={sc,x,y};
      });
      const x=best.x, y=best.y;
      belegt.push({x,y,bw,bh,kopf:f.kopf});
      ctx.globalAlpha=0.95*o.aus; ctx.fillStyle="rgba(8,10,14,.86)"; ctx.strokeStyle=f.farbe; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.roundRect(x-bw/2,y-bh/2,bw,bh,6); ctx.fill(); ctx.stroke();
      ctx.globalAlpha=o.aus; ctx.font="700 13px 'Barlow Condensed',sans-serif"; ctx.fillStyle=f.farbe; ctx.fillText(kopfT+"  "+f.namen,x,y-8);
      ctx.font="600 12px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#e8eef8"; ctx.fillText(f.zeile,x,y+9);
    }
    tdmBezBoxen=belegt;
    ctx.restore();
  }
  // </hash-aus>

  // VERLETZUNG ALS MOMENT im Bild: die Figur geht zu Boden und haelt sich kurz (11-02 `vmSturzPose`) bzw. bleibt liegen; "VERLETZT" steht direkt ueber ihr, die Meldung nennt Name,
  // Verletzung und Verursacher. Solange die Meldung steht, schweigen die anderen Einblender, die Figur wird zuletzt (vor allen) gezeichnet, die Kamera haelt ueber die Regie (82-04)
  // Opfer und Verursacher zusammen im Bild. Reine Anzeige, die Wirkung (auch der Takt am Boden) steht im Protokoll.
  let tdmVmSzene=null;   // {z: Figur, a: Verursacher|null, angeschlagen}
  const tdmVmSteht=()=>tdmVmSzene&&disc==="tdm"&&jetztMs()<calloutVerletztBis?tdmVmSzene:null;
  // Waehrend die Meldung steht: keine Wort-Einblender (Abgefangen!, Falle gleich!, Stacheln! ...) und keine Zahlen direkt an der liegenden Figur.
  function tdmVmSchweigt(o){
    const s=tdmVmSteht(); if(!s||!o)return false;
    if(!/^[−+-]?\d/.test(String(o.txt||"")))return true;
    return Math.abs(o.x-s.z.x)<70&&Math.abs(o.y-s.z.y)<80;
  }
  // Das Schild direkt ueber der Figur (nach allen Figuren gezeichnet, 70-01). (x,y) = Bildstelle der Figur, `fig` = Figurenmass der Kamera.
  function tdmVerletztSchild(x,y,fig){
    const s=tdmVmSteht(); if(!s)return;
    const u=s.z, G=groesseFaktor(u.groesse)*(fig||1), L=vmLiegt.get(u), lage=u.down?{winkel:VM_POSE.winkel}:(L?vmSturzPose(L):null);
    const w=lage?lage.winkel:0, sx=x+(L?L.richtung:0)*Math.sin(w)*24*G, sy=y+19-Math.max(Math.cos(w)*84,44)*G;
    const txt=s.angeschlagen?"ANGESCHLAGEN":"VERLETZT", px=Math.max(15,Math.round(20*Math.pow(fig||1,0.5)));
    ctx.save();
    ctx.font="800 "+px+"px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const bw=ctx.measureText(txt).width+px, bh=px*1.5;
    ctx.fillStyle="rgba(40,6,6,.92)"; ctx.fillRect(sx-bw/2,sy-bh/2,bw,bh);
    ctx.strokeStyle="#ff6058"; ctx.lineWidth=2; ctx.strokeRect(sx-bw/2,sy-bh/2,bw,bh);
    ctx.beginPath(); ctx.moveTo(sx-6,sy+bh/2); ctx.lineTo(sx,sy+bh/2+7); ctx.lineTo(sx+6,sy+bh/2); ctx.closePath(); ctx.fillStyle="#ff6058"; ctx.fill();
    ctx.fillStyle="#fff1ee"; ctx.fillText(txt,sx,sy+1);
    ctx.restore();
  }
  function tdmReplayVerletzung(e,still){
    const Z=U[e.ziel], A=e.wer!=null?U[e.wer]:null; if(!Z)return;
    momentVerletzt.add(Z.n);
    if(e.leben!=null){ const anteil=Z.max>0?Z.hp/Z.max:1; Z.max=Z.max*e.leben; if(!Z.down)Z.hp=Math.max(1,anteil*Z.max); }
    if(e.raus){ Z.down=true; Z.downBis=null; Z.hp=0; }
    if(still)return;
    TDM_TAUMEL_BIS.delete(Z);
    if(!Z.down&&e.art!=="angeschlagen")vmLiegt.set(Z,{ab:t, richtung:A&&Z.x<A.x?-1:1});   // faellt vom Verursacher weg
    for(let i=floats.length-1;i>=0;i--){ const f=floats[i]; if(f&&f.txt&&!/^[−+-]?\d/.test(f.txt))floats.splice(i,1); }
    for(const x of tdmBezFx)x.kopf=null;
    feed(Z.side,verletzungsSatz(Z.n,A?A.n:null,e.art,e.name,e.raus),true,undefined,"verletzt",undefined,Z.n);
    tdmVmSzene={z:Z, a:A, angeschlagen:e.art==="angeschlagen"};   // nach dem feed: ab hier steht die Meldung (calloutVerletztBis)
  }

  // EIN TAKT-EREIGNIS DES PROTOKOLLS SICHTBAR MACHEN — dieselbe Bauart wie
  // `bfPodReplayEreignis()`, ohne Orte/Eroberung (TDM hat beides nicht). `still`: nur den
  // Endzustand nachziehen (Zahlen, ohne Spur/Schwebeschrift/Feed-Zeile).
  function tdmReplayEreignis(e,still,takt){
    const U_=(i)=>i!=null?U[i]:null;
    tdmBezEreignis(e,still);   // B4: Faden und Einblender fuer Freunde und Rivalen (nur Anzeige, ohne Daten nichts)
    kommentarTdmMelden(e,still,takt);   // Kommentar (70-02): Ausschaltung, Heilen, Abfangen, Dreck, Pfiff; nur Ton
    switch(e.typ){
      case "treffer": case "schwachstelle": {
        const A=U_(e.wer), Z=U_(e.ziel); if(!A||!Z)break;
        const d=e.wucht||0, hpVorher=Z.hp;
        Z.hp=Math.max(0,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d; A.tgt=Z;
        // <hash-aus> LEBENSBALKEN (30.12., reine Anzeige): das K.o. steht am Ende des Taktes; bis dahin bleibt ein Rest, damit der Balken genau mit dem Fall leer ist.
        if(Z.hp<1&&!Z.down)Z.hp=1;
        // </hash-aus>
        if(!still){
          A.lunge=0.16;
          const anteil=tdmRuhigAktiv()&&Z.max>0?d/Z.max:0, stufe=anteil>=TDM_WUCHT.schwer?2:anteil>=TDM_WUCHT.mittel?1:0;   // 82-13: Stufe nach Schadenshoehe
          schwebe({x:Z.x,y:Z.y-26-(stufe===2?22:0),txt:"−"+Math.round(d),life:stufe===1?.8:.9,crit:stufe>0||e.typ==="schwachstelle",...(stufe?{gross:stufe===2?38:25}:{})});
          if(stufe&&!Z.down){
            const dx=Z.x-A.x, dy=Z.y-A.y, l=Math.hypot(dx,dy)||1, schwer=stufe===2;
            TDM_TAUMEL_BIS.set(Z,{ab:t, bis:t+(schwer?0.45:0.25), ruck:schwer?0.45:0.25, dx:dx/l*(schwer?2.6:1), dy:dy/l*(schwer?2.6:1)});
            const fx=TDM_VFX.fx_aufprall; tdmKoerperFxLegen({wi:e.wer, zi:e.ziel, typ:"einschlag", vfx:"fx_aufprall", ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:Math.round(fx[0]*1000/fx[5])+(schwer?220:80), farbe:"#ffffff"});
            if(schwer)tdmStillstand(dx/l,dy/l);
          }
          if(e.durch&&!Z.down&&tdmWendigAktiv())schwebe({x:Z.x+26,y:Z.y-6,txt:"durchdringt",life:.7,crit:false});   // 82-13: Flinker gegen schwere Ruestung
          blutTreffer(A,Z,hpVorher,e.typ==="schwachstelle"); // BLUT-EFFEKTE (07.12.): reine Anzeige, s. 70-01
        }
        tdmKoerperSchlag(e,A,Z,still);   // P8a: Schuss der Fernkaempfer
        break;
      }
      case "daneben": { const A=U_(e.wer), Z=U_(e.ziel); if(A){A.tgt=Z; if(!still)A.lunge=0.16;} tdmKoerperSchlag(e,A,Z,still); break; }
      case "rempler": tdmKoerperRempler(e,still); break;   // P8a
      case "wesen": tdmKoerperWesen(e,still); break;   // neun Werte (20-10)
      case "anweisung": tdmKoerperAnweisung(e,still); break;   // Charakter und Anweisungen (20-06): Ruf an der Figur, wenn sie nicht hoert
      case "regen": for(const [i,h] of e.l){ const Z=U_(i); if(Z&&!Z.down)Z.hp=Math.min(Z.max,Z.hp+h); } break;   // K4: Selbstheilung (Lebensleiste steigt, keine Schwebeschrift: es sind kleine Schritte)
      case "puste": tdmKoerperPuste(e,still); break;   // K3: ausser Atem / bei Atem
      case "taumeln": tdmKoerperTaumeln(e,still); break;   // K4 (19.12.): Wanken des Ziels, Sterne und Ruestungs-Schild am Kopf, Stoss-Strich nur bei echter Naehe, Kamera haelt ueber die Regie (Wichtigkeit 5)
      case "heilen": tdmKoerperHeilen(e,still); break;      // P8b
      case "abfang": tdmKoerperAbfang(e,still); break;      // P8b
      case "zielwechsel": tdmKoerperZielwechsel(e,still); break;
      case "rueckzug": case "ausweichen": tdmKoerperRueckzug(e,still); break;   // P8c
      case "wand": tdmHindWand(e,still); break;   // P9
      case "wand-bricht": tdmHindBruch(e,still); break;
      case "falle-warn": case "falle-an": case "falle-aus": case "falle": tdmHindFalle(e,still); break;
      case "foul-gelb": case "foul-zeit": case "foul-rot": tdmSchFoul(e,still,takt); break;   // P10: Pfiff des Schiris (82-05)
      case "foul-frei": tdmSchFrei(e,still,takt); break;   // P10: Dreck, den der Schiri nicht sah (nur Hinweis)
      case "dreck": tdmDreckAnzeige(e,still); break;       // P10: die Tat selbst
      case "anlauf": { const A=U_(e.wer), Z=U_(e.ziel); if(A)A.tgt=Z; break; }
      case "atem": { const Z=U_(e.wer); if(Z){ Z.hp=Math.max(1,Math.round(Z.max*0.02));
        if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"letzter Atem",life:1.1,crit:true});
          feedEreignis(Z.side,Z.n+" bleibt mit letzter Kraft stehen."); } } break; }
      case "ko": { const Z=U_(e.ziel); if(Z&&!Z.down){ if(!still)blutTod(U_(e.wer),Z); if(!still)sfx(disc,"ausschaltung"); tdmReplayKo(Z,U_(e.wer),still,tdmReplay.respawn?(tdmRespRueckEreignis(tdmReplay,e.ziel,takt)?+(tdmReplay.g.gefecht.regel.rueck*tdmReplay.g.gefecht.regel.taktWand).toFixed(1):null):undefined); tdmRespWartet(Z,e.ziel,takt); } break; }
      // FORMAT "RESPAWN" (P7): Rueckkehr am eigenen Tor mit vollem Leben und 1,5 s Schutz; das Ende des Schutzes; Schlussphase und Verlaengerung als Meldung (Banner im HUD).
      case "rueckkehr": { const Z=U_(e.wer); if(Z){ tdmRespZurueck(Z,e,takt,still); } break; }
      case "schutz-ende": { const Z=U_(e.wer); if(Z)Z.invuln=0; break; }
      case "schlussphase": if(!still)feed(null,"Letzte 30 Sekunden: wer jetzt fällt, bleibt liegen.",true,undefined,"zwischenstand"); break;
      case "verlaengerung": if(!still)feed(null,"Gleichstand: die nächste Ausschaltung entscheidet.",true,undefined,"zwischenstand"); break;
      case "verletzung": tdmReplayVerletzung(e,still); break;
      case "sammeln": case "sturm": tdmSamAnzeige(e,still); break;   // 82-12
      case "seite-raus": if(!still&&tdmReplay&&tdmReplay.respawn){ const sd=e.side!=null&&VEREIN[e.side]?VEREIN[e.side].name:"Eine Seite"; feedEreignis(e.side,sd+" hat keinen Kämpfer mehr."); } break;
      case "skill": case "feuer": case "schild-schluckt": if(typeof tdmSkBildEreignis==="function")tdmSkBildEreignis(e,still); break;   // TDM-Skills (82-16)
      default: break;
    }
  }

  // DER REPLAY-TAKT. `dt` wie jeder andere `stepSim()`-Aufruf. Bewegung bleibt bewusst
  // einfach (kein Orte-System wie bei Battlefield): wer noch steht, ruckt beim eigenen
  // Treffer kurz auf sein Ziel zu (`lunge`, s. tdmReplayEreignis) — dieselbe Anzeige-Geste,
  // die der alte Echtzeit-Zweikampf fuer Nahkampf-Treffer ohnehin schon nutzt.
  // LAUFWEGE DER ANZEIGE (neue Kampf-Regel, 28.11.): der Ort jeder Figur folgt dem Protokoll -- im Anmarsch vom Aufbauplatz
  // zur Startlinie, in jedem Takt in der ersten Haelfte (`KZW_ANZEIGE.laufBis`) vom Ort des Vortakts zum neuen, mit weichem
  // An- und Auslaufen; kein Sprung, auch bei Tempowechsel (der Ort ist eine Funktion der Zeit, nicht eine Summe von Schritten).
  // Danach steht er, den Blick zum Ziel, mit leichter Beinarbeit (langsam, wenige Pixel -- kein Zittern). Wer faellt, bleibt liegen.
  const KZW_ANZEIGE=Object.freeze({laufBis:0.5, bein:4.5, beinTempo:1.7,   // Schlagzeiten: mit Lauffluss (82-10) weiter ueber den Takt verteilt
    get schlagAb(){ return tdmLaufFluessig()?0.4:0.52; }, get schlagSpanne(){ return tdmLaufFluessig()?0.5:0.38; }});
  const kzwGlatt=(x)=>{ const a=Math.max(0,Math.min(1,x)); return a*a*(3-2*a); };
  function kzwAnzeigeOrt(vorher,nachher,p){ return {x:vorher.x+(nachher.x-vorher.x)*p, y:vorher.y+(nachher.y-vorher.y)*p}; }
  function tdmReplayLaufen(R,takt,anteil,dt){
    if(R.respawn&&tdmLaufFluessig()){ tdmLaufFluss(R,takt,dt); return; }   // 82-10
    const g=R.g, takte=g.gefecht.takte, start=g.gefecht.start;
    U.forEach((u,i)=>{
      if(u.down){ u.vx=0; u.vy=0; return; }
      let ort, ziel=null, laeuft=false;
      if(takt<1){
        const p=kzwGlatt((t-(R.tStart||0))/Math.max(0.01,TDM_REPLAY_ANMARSCH*0.85));
        ort=kzwAnzeigeOrt(R.aufbau[i],start.k[i],p); laeuft=p<1;
        // Blick beim Anmarsch: zum Gegner (Mitte des Feldes).
      }else{
        const ab=R.respawn&&R.ab[i]&&R.ab[i].takt===takt?R.ab[i]:null;   // Rueckkehr in diesem Takt: der Laufweg beginnt am Tor
        const vor=ab||(takt<=1?start.k[i]:takte[takt-2].k[i]), nach=takte[takt-1].k[i];
        const p=kzwGlatt(anteil/KZW_ANZEIGE.laufBis);
        ort=kzwAnzeigeOrt(vor,nach,p); laeuft=p<1&&Math.hypot(nach.x-vor.x,nach.y-vor.y)>2;
        ziel=nach.ziel!=null?U[nach.ziel]:null;
        if(!ziel&&R.respawn){ const hz=tdmHeilBlick(R,takt); if(hz&&hz.has(i))ziel=U[hz.get(i)]||null; }   // P8b: wer heilt, schaut zum Patienten
        // P8a: Assassinen laufen im Bogen nach aussen (Anzeige: der Weg kruemmt sich seitlich weg von der Feldmitte, am Ziel wieder gerade).
        if(R.respawn&&tdmKoerperRolle(i)==="assassine"&&laeuft){
          const dx=nach.x-vor.x, dy=nach.y-vor.y, len=Math.hypot(dx,dy)||1, px=-dy/len, py=dx/len, aussen=(vor.y+nach.y)/2<KZW.tdm.feld.mitteY?-1:1;
          const sg=Math.abs(py)>0.2?(py*aussen>0?1:-1):1, bg=Math.sin(Math.PI*p)*Math.min(70,len*0.28)*sg;
          ort={x:ort.x+px*bg, y:kzwKlemme(ort.y+py*bg,KZW.tdm.feld.y0-20,KZW.tdm.feld.y1+20)};
        }
      }
      // Beinarbeit, solange er steht (Phase je Figur fest, langsam).
      const amBoden=vmLiegt.has(u)&&!!vmSturzPose(vmLiegt.get(u));
      const bein=laeuft||amBoden?0:KZW_ANZEIGE.bein, w=t*KZW_ANZEIGE.beinTempo+i*1.37;
      // K4 (19.12.): wer taumelt, wankt breit hin und her (Anzeige; die Rechnung haelt ihn auf der Stelle)
      // und wird zuerst vom Schlag weg zurueckgeworfen (Rueck-Ruck: hin und zurueck in 0,45 Takten, 22 Punkte)
      const tm=!u.down?TDM_TAUMEL_BIS.get(u):null, tmAn=!!tm&&tm.bis>t;
      const wank=tmAn?Math.sin(t*9+i)*9:0, pr=tmAn?Math.min(1,Math.max(0,(t-tm.ab)/tm.ruck)):1, ruck=tmAn&&pr<1?Math.sin(Math.PI*pr)*22:0;
      const nx=ort.x+Math.sin(w)*bein+wank+(tmAn?tm.dx*ruck:0), ny=ort.y+Math.cos(w*0.8)*bein*0.5+Math.abs(wank)*0.12+(tmAn?tm.dy*ruck:0);
      const vx=(nx-u.x)/Math.max(1e-3,dt), vy=(ny-u.y)/Math.max(1e-3,dt);
      u.x=nx; u.y=ny;
      if(ziel&&!ziel.down)u.tgt=ziel;
      if(laeuft){ u.vx=vx; u.vy=vy; }
      else if(ziel&&!ziel.down){ const dx=ziel.x-u.x, dy=ziel.y-u.y, d=Math.hypot(dx,dy)||1; u.vx=dx/d*2; u.vy=dy/d*2; u.tgt=ziel; }
      else { u.vx=(u.side%2===0?1:-1)*2; u.vy=0; }
    });
  }
  function tdmReplaySchritt(dt){
    // BEST OF 3: waehrend der Zwischenstand-Tafel steht alles, auch die Uhr (`t` laeuft nicht), danach beginnt das naechste Gefecht.
    if(tdmReplay.tafel>0){
      tdmReplay.tafel-=dt;
      if(tdmReplay.tafel<=0)tdmReplayNaechstesGefecht(tdmReplay);
      updateHud();
      return;
    }
    t+=dt;
    kommentarTdmBeobachten();   // Kommentar (70-02): Beginn des Gefechts ansagen, nur Ton
    const R=tdmReplay, g=R.g, D=tdmTaktSek(R), takte=g.gefecht.takte, gespielt=g.gefecht.gespielt;
    const tl=t-R.tStart;
    const takt=tl<TDM_REPLAY_ANMARSCH?0:Math.min(gespielt,1+Math.floor((tl-TDM_REPLAY_ANMARSCH)/D));
    const imTakt=takt>=1?takte[takt-1]:null;
    const taktStart=TDM_REPLAY_ANMARSCH+(takt-1)*D, anteilTakt=takt>=1?Math.max(0,Math.min(1,(tl-taktStart)/D)):0;
    for(const u of U)u.lunge=Math.max(0,(u.lunge||0)-dt);
    if(R.mitOrt)tdmReplayLaufen(R,takt,anteilTakt,dt);
    if(typeof tdmSkBildSchritt==="function")tdmSkBildSchritt(R);
    if(imTakt){
      imTakt.ereignisse.forEach((e,ei)=>{
        const schl=takt+":"+ei;
        if(R.erledigt.has(schl))return;
        const istSchlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben";
        // Mit Orten: erst laufen (erste Takthaelfte), dann schlagen -- der Schlag faellt, wenn der Angreifer am Ziel steht.
        const zeitpunkt=istSchlag?(R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1)
          :0.12+0.66*(((e.wer??0)*0.6180339887)%1)):(R.respawn?tdmRespZeitpunkt(e,R):0.9);
        // <hash-aus> ZAUBER (31.12., reine Anzeige): Fernschuss startet um die Flugzeit frueher
        if(istSchlag&&R.respawn&&anteilTakt>=zeitpunkt-TDM_FLUG_MS/1000/D)tdmKoerperAbschuss(R,e);
        // </hash-aus>
        if(anteilTakt<zeitpunkt)return;
        R.erledigt.add(schl);
        tdmReplayEreignis(e,false,takt);
      });
    }
    if(tl>=R.ende){
      takte.forEach((tk,ti)=>tk.ereignisse.forEach((e,ei)=>{
        const schl=(ti+1)+":"+ei;
        if(!R.erledigt.has(schl)){ R.erledigt.add(schl); tdmReplayEreignis(e,true,ti+1); }
      }));
      if(R.serie&&R.idx<R.serie.gefechte.length-1){ tdmReplayGefechtEnde(R); updateHud(); return; }
      tdmReplayGefechtZaehlen(R);
      kommentarTdmEnde();   // Kommentar (70-02): Ende, knapp oder klar; nur Ton
      finish();
    }
    updateHud();
  }

  // ZIELWAHL SICHTBAR (TDM, neue Kampf-Regel 28.11.): je Stehendem eine feine gestrichelte Linie in Teamfarbe zu seinem Ziel
  // dieses Taktes -- man sieht, wen er sich ausgesucht hat (Fokusfeuer: mehrere Linien auf denselben Gegner). Reine Zeichnung.
  function zeichneTdmZiele(){
    if(typeof tdmDuellSicht==="function"&&tdmDuellSicht())return;   // 30.12.: im Duell zeigt der Pfeil am Boden (82-09), wer wen angreift
    ctx.save(); ctx.setLineDash([5,7]); ctx.lineWidth=1.6;
    // T4 (20.12., Sichtung Runde 3): zwoelf Striche kreuzten die halbe Buehne. Im Respawn-Gefecht stark nur fuer Akteur und Ziel der gezeigten Aktion (und die Figur der freien Kamera);
    // alle anderen nur schwach und nur, wenn der Gegner wirklich in Reichweite steht (kein langer Strich quer ueber die Buehne).
    const aktion=(tdmReplay&&tdmReplay.respawn&&typeof tdmRegieAktionFiguren==="function")?tdmRegieAktionFiguren():null;
    for(const u of U){
      if(u.down||!u.tgt||u.tgt.down)continue;
      let leise=false;
      if(aktion){ const iu=U.indexOf(u), it=U.indexOf(u.tgt); if(!(aktion.has(iu)||aktion.has(it))){ if(Math.hypot(u.x-u.tgt.x,u.y-u.tgt.y)>(u.reach||78)+30)continue; leise=true; } }
      ctx.globalAlpha=leise?0.16:(aktion?0.55:0.32); ctx.strokeStyle=kampfSeitenFarbe(u.side);
      // P8a: Fernkaempfer, Magier und Heiler zeigen ihre Schusslinie durchgezogen und heller (der Schuss selbst: zeichneTdmKoerper()).
      const fernZiel=tdmReplay&&tdmReplay.respawn&&tdmKoerperFern(tdmKoerperRolle(U.indexOf(u)));
      if(fernZiel){ ctx.setLineDash([]); ctx.globalAlpha=leise?0.16:0.5; ctx.lineWidth=2.2; } else { ctx.setLineDash([5,7]); ctx.lineWidth=1.6; }
      const z0=kernAktuell?kernKoerper(kernAktuell,u.x,u.y):[u.x,u.y-4], z1=kernAktuell?kernKoerper(kernAktuell,u.tgt.x,u.tgt.y):[u.tgt.x,u.tgt.y-4]; // Raute (61-00) oder alte Draufsicht
      ctx.beginPath(); ctx.moveTo(z0[0],z0[1]); ctx.lineTo(z1[0],z1[1]); ctx.stroke();
    }
    ctx.restore();
  }

  // Der gezeigte Stand des TDM-Gefechts: Anteil je Kaempfer und K.o.s je Seite bis zum laufenden Takt (nur fertig gezeigte
  // Takte zaehlen), aus denselben Ereignissen, die die Anzeige abspielt. Reine Anzeige, je Takt zwischengespeichert.
  function tdmLiveStand(R){
    const g=R.g, gf=g.gefecht, D=tdmTaktSek(R), tl=t-(R.tStart||0);
    const takt=tl<TDM_REPLAY_ANMARSCH?0:Math.min(gf.gespielt,Math.floor((tl-TDM_REPLAY_ANMARSCH)/D));
    if(R.liveCache&&R.liveCache.takt===takt&&R.liveCache.idx===R.idx&&R.liveCache.gez===R.gezaehlt)return R.liveCache;
    const n=g.kaempfer.length, roh=new Array(n).fill(0), ko=[0,0];
    // BEST OF 3: was frueher gespielte Gefechte beigetragen haben, zaehlt mit (R.vorRoh/vorKo werden beim Gefechtende verbucht).
    // Ist das laufende Gefecht schon verbucht (Tafel/Ende), steht sein Beitrag in vorRoh -- dann nicht doppelt zaehlen.
    const verbucht=!!R.gezaehlt;
    if(R.vorRoh){
      for(let j=0;j<n;j++)roh[j]=R.vorRoh[j]-(verbucht?g.kaempfer[j].roh:0);
      ko[0]=R.vorKo[0]-(verbucht?g.teams[0].punkte:0); ko[1]=R.vorKo[1]-(verbucht?g.teams[1].punkte:0);
    }
    for(let i=0;i<(verbucht?0:takt);i++){
      const tk=gf.takte[i];
      for(const e of tk.ereignisse){
        if((e.typ==="treffer"||e.typ==="schwachstelle")&&e.wer!=null)roh[e.wer]+=e.wucht||0;
        else if(e.typ==="ko"&&e.wer!=null){ roh[e.wer]+=TDM_GEFECHT.wertung.ko; const sd=g.kaempfer[e.wer].side; if(sd<2)ko[sd]++; }
      }
      tk.k.forEach((x,j)=>{ if(!x.raus)roh[j]+=TDM_GEFECHT.wertung.takt; });
    }
    if(verbucht){ for(let j=0;j<n;j++)roh[j]+=g.kaempfer[j].roh; ko[0]+=g.teams[0].punkte; ko[1]+=g.teams[1].punkte; }
    const summe=roh.reduce((a,x)=>a+Math.max(0,x),0)||1;
    const G=R.serie?R.serie.gefechte.length:1;
    R.liveCache={takt, idx:R.idx, gez:R.gezaehlt, fortschritt:Math.max(0,Math.min(1,((R.idx||0)+takt/Math.max(1,gf.gespielt))/G)), ko,
      anteil:roh.map(x=>Math.round(Math.max(0,x)/summe*100*1000)/1000)};
    return R.liveCache;
  }
  // <hash-aus> ARENA-KERN P3 (13.12., docs/design/tdm-benchmark-bau-13-12.md): Lesesonde fuer die Karten und das Blatt des HUD-Profils "Kampf"
  // (app/foundation/battle-arena/ArenaHudErlebnis.tsx, lib/foundation/battle-arena/arena-hud-kampf.ts). Je Kaempfer: Rolle, Slot, Ausschaltungen,
  // wie oft gefallen, liegt er gerade, Leben, Support. REINE ANZEIGE: liest nur das fertige Protokoll bis zum GEZEIGTEN Takt (dieselbe Taktrechnung
  // wie tdmLiveStand), ruft kein rr()/mdffaZufall, schreibt nichts, haengt nichts an Kaempfer-/Spieler-/Ereignisobjekte. Nur mit aktivem Stempel (arenaKernAktiv).
  // ROLLE: festes Rollenfeld aus P2 (`kampfRolleEintrag`, data/generated/kampfrollen.json); fehlt der Eintrag, zeigt die Anzeige nur, was der Motor sicher kennt (Heiler), sonst null (nie geraten).
  // SUPPORT: ab P8b im Format "respawn" gezaehlt (Heilen und Abfangen, s. tdmKampfStand); sonst null (Anzeige "–").
  function tdmHudRolle(u){ const e=u?kampfRolleEintrag(u):null; return e?e[0]:(u&&u.heiler?"heiler":null); }
  // Format-Teil der Lesesonde: Kennung, Restzeit in Zuschauersekunden, Phase und Tore (nur "respawn"; sonst null, das HUD zeigt dann nichts Neues).
  function tdmKampfFormat(){
    const r=tdmRespStand(); if(!r)return null;
    return {id:"respawn", restSek:Math.ceil(r.restSek), phase:r.phase, tore:r.tore, gespieltSek:Math.round(r.gespielt*TDM_RESP.taktWand)};
  }
  function tdmKampfStand(){
    const R=tdmReplay;
    if(disc!=="tdm"||!R||!arenaKernAktiv())return null;
    const g=R.g, gf=g.gefecht, D=tdmTaktSek(R), tl=t-(R.tStart||0);
    const takt=R.gezaehlt?gf.gespielt:(tl<TDM_REPLAY_ANMARSCH?0:Math.min(gf.gespielt,Math.floor((tl-TDM_REPLAY_ANMARSCH)/D)));
    const n=g.kaempfer.length, ko=new Array(n).fill(0), gefallen=new Array(n).fill(0), sup=new Array(n).fill(0);
    // P8b SUPPORT: der Teil des Impacts aus Helfen = geheilte Lebenseinheiten (x heilen.wert) + abgefangener Schaden (x schutz.wert); gezaehlt aus dem Ereignisstrom bis zum gezeigten Takt, wie die Ausschaltungen.
    const zaehle=(f,bis)=>{ for(let i=0;i<bis&&i<f.takte.length;i++)for(const e of f.takte[i].ereignisse){
      if(e.typ==="heilen"&&e.wer!=null&&e.wer<n)sup[e.wer]+=(e.heil||0)*KZW_KOERPER.heilen.wert;
      else if(e.typ==="abfang"&&e.wer!=null&&e.wer<n)sup[e.wer]+=(e.wucht||0)*KZW_KOERPER.schutz.wert;
      if(e.typ!=="ko")continue; if(e.wer!=null&&e.wer<n)ko[e.wer]++; if(e.ziel!=null&&e.ziel<n)gefallen[e.ziel]++; } };
    const mitSupport=R.respawn&&!!TDM_KOERPER_ROLLEN.get(gf)&&tdmSupportAktiv();
    if(R.serie)for(let i=0;i<R.idx;i++)zaehle(R.serie.gefechte[i].gefecht,1e9);
    zaehle(gf,takt);
    return {spieler:g.kaempfer.map((k,i)=>{
      const u=U.find(x=>x.n===k.n&&x.side===k.side)||null;
      const sl=k.slot&&SLOTVON[k.slot];
      const wartet=(R.respawn&&u&&u.down&&u.downBis!=null)?Math.max(0,Math.ceil((u.downBis-t)*zeitFaktor())):null;
      const pt=gf.takte.length?KP_TAKT.get(gf.takte[Math.max(0,Math.min(takt,gf.takte.length)-1)]):null;   // T1a: Puste 0..100 am gezeigten Takt (nur mit kampfLeicht und Puste, sonst null)
      return {n:k.n, seite:k.side, rolle:tdmHudRolle(u), pers:(typeof persOf!=="undefined"&&persOf[k.n])||null, slot:sl?sl.label:null, ko:ko[i], gefallen:gefallen[i], raus:!!(u&&u.down), puste:pt?(u&&u.down?KZW_PUSTE.vorrat:pt[i]):null,
        leben:u&&u.max>0?Math.max(0,Math.min(1,u.hp/u.max)):null, support:mitSupport?Math.round(sup[i]*10)/10:null, heilt:!!(u&&u.heiler),
        wartet, schutz:!!(R.respawn&&u&&!u.down&&u.invuln>t), zustaende:u?zustaendeVon(u):[]};
    }), format:tdmKampfFormat()};
  }
  // Support-Zelle fuer das Blatt "Leistung" (hudErlebnisTabelle in 90-03): Text wie die Karte ("12,3") oder null ("–"), je Figur ueber Name und Seite.
  function tdmSupportZelle(n,seite){
    const st=tdmKampfStand(); if(!st)return null;
    const z=st.spieler.find(x=>x.n===n&&x.seite===seite);
    return z&&z.support!=null?(Math.round(z.support*10)/10).toFixed(1).replace(".",","):null;
  }
  // </hash-aus>

  // ===================================================================================
  // SONDEN TDM (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenTdm()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenTdm(){ return {
    // <hash-aus> P5 (13.12.): Sonden der TDM-Regie (82-04).
    ...sondenTdmRegie(),
    // </hash-aus>
    // <hash-aus> B4 (15.12.): Lesesonde fuer Faden, Einblender und Schwebetexte (Aufnahme und Sichtpruefung);
    // <hash-aus> P10 (15.12.): Schiri im TDM (82-05): Hebel `tdmSchiri("an"|"aus"|null)` (gibt den Stand davor zurueck), Lesesonde der Anzeige, Paritaetssonde zum Kern.
    tdmSchiriErzwinge:(an)=>{ const vorher=TDM_SCHIRI_ERZWINGE; TDM_SCHIRI_ERZWINGE=!!an; return vorher; },   // nur fuer Bilder: erzwingt den ersten Platzverweis
    kampfLeicht:(v)=>{ const vorher=KAMPF_LEICHT_EXPLIZIT; KAMPF_LEICHT_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },   // K4: Messhebel Ruestung/Taumeln/Selbstheilung
    tdmSchiri:(v)=>{ const vorher=TDM_SCHIRI_EXPLIZIT; TDM_SCHIRI_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },
    tdmSchiriStand,
    tdmSchiriKern:tdmSchKernSonde,
    tdmTextblasen:(v)=>{ const vorher=TDM_TEXTBLASEN_EXPLIZIT; TDM_TEXTBLASEN_EXPLIZIT=(v==="alt"||v==="neu")?v:null; return vorher; },   // T1: Textblasen begrenzen (Messhebel; "alt" = Schwebetexte wie bisher)
    // ENTZERREN (20.12., nur Aufnahme): Textgedraenge wie oben, dazu Sterne und Schild an den beiden Figuren mit "Abgefangen!"/"Schubser!" (Taumel) und ein Wartehinweis am Tor der ersten Figur der linken Seite; gibt die Zahl der Texte zurueck.
    tdmEntzerrenSzene:()=>{
      const n=tdmTextblasenSzene(); if(!n)return 0;
      const st=U.filter(u=>u&&!u.down&&Number.isFinite(u.x)), mx=st.reduce((q,u)=>q+u.x,0)/st.length, my=st.reduce((q,u)=>q+u.y,0)/st.length;
      const nah=st.slice().sort((a,b)=>Math.hypot(a.x-mx,a.y-my)-Math.hypot(b.x-mx,b.y-my)).slice(0,6);
      nah.slice(0,2).forEach((Z,i)=>tdmKoerperFxLegen({typ:"taumel", ax:Z.x, ay:Z.y, zx:Z.x, zy:Z.y, dauer:3200, farbe:"#f6e08a", stufe:1+i, fig:Z}));
      const lang=U.filter(u=>u&&!u.down&&u.side===U[0].side).sort((a,b)=>(b.n||"").length-(a.n||"").length)[0];
      if(lang){ lang.down=true; lang.downBis=t+3/zeitFaktor(); }
      return n;
    },
    tdmSchutzFadenModus:(v)=>{ const vorher=TDM_SCHUTZ_FADEN_EXPLIZIT; TDM_SCHUTZ_FADEN_EXPLIZIT=(v==="alt"||v==="neu")?v:null; return vorher; },   // T6b: Schutz-Faden "alt" = duenn gestrichelt wie bisher
    tdmSchutzAbstaende:()=>TDM_SCHUTZ_ABSTAENDE.slice(),   // T6b: Sonde, Abstand Beschuetzer-Geschuetzter je Faden
    tdmTextblasenSzene:(m)=>tdmTextblasenSzene(m),   // T1: nur Aufnahme, stellt ein Text-Gedraenge ein
    tdmTextblasenStand:(ab)=>tdmTextblasenStand(ab),   // T1: Lesestand der gezeigten Texte je Klasse
    tdmTextblasenProbe:(l,h,w)=>tdmTextblasenProbe(l,h,w),   // T1: Lesesonde der Ordnung (ohne Leinwand)
    // </hash-aus>
    tdmBezStand:()=>{ const ms=jetztMs(); return {fx:tdmBezFx.filter(f=>ms<f.bis).length, schutz:tdmBezFx.filter(f=>f.schutz&&ms>=f.ab&&ms<f.bis).length, chips:tdmBezFx.filter(f=>f.kopf&&ms<f.bis).map(f=>({kopf:f.kopf,zeile:f.zeile,namen:f.namen,farbe:f.farbe})), schwebe:floats.filter(f=>f.life>0).map(f=>f.txt), pers:[...tdmPersZuletzt.keys()], boxen:tdmBezBoxen.map(b=>({x:Math.round(b.x),y:Math.round(b.y),bw:Math.round(b.bw),kopf:b.kopf})), leinwand:[W,H], alter:tdmBezFx.map(f=>({a:+(((tdmKoerperFrier!=null?tdmKoerperFrier:ms)-f.ab)/(f.bis-f.ab)).toFixed(2),kopf:f.kopf}))}; },
    // </hash-aus>
    // ARENA-KERN P1 (13.12.): Messhebel `arenaKern("alt"|"neu"|null)` (gibt den Stand davor zurueck) und die Leseschnittstelle `tdmEreignisInfo(e)` des Ereignisstroms.
    arenaKern:(r)=>{ const vorher=ARENA_KERN_EXPLIZIT; ARENA_KERN_EXPLIZIT=(r==="alt"||r==="neu")?r:null; arenaKernRollenHebel(r); return vorher; },
    tdmEreignisInfo,
    // ARENA-KERN P2 (13.12.): Rolle und Waffe je Figur (Nachschlagetabelle aus data/generated/kampfrollen.json, Modul 20-01). `kampfRolle(p)` gibt
    // nahkampf|fernkampf|magie|heiler|assassine, `kampfWaffe(p)` die Waffe oder null. Unter "alt" und ohne Eintrag das alte Raten. Mischrollen:
    // `istHeiler(p)`/`kampfHeilt(p)` = die Tags geben die Heilung (wertungsgleich), `kampfRolle(p)` die Kampfart nach Bild.
    kampfRolle,
    kampfWaffe,
    istHeiler,
    kampfHeilt,
    // TDM-BUEHNE P4 (13.12., 61-10): QA-Hebel der gemalten Buehne (nur Darstellung). tdmBuehne({tore:"offen"|"zu"|null, effekte:true|false}) setzt, ohne Argument liest er nur; gibt den Stand zurueck.
    tdmBuehne:(o)=>{ if(o){ if("tore" in o)tdmBSt.tore=(o.tore==="zu"||o.tore==="offen")?o.tore:null; if("effekte" in o)tdmBSt.effekte=!!o.effekte; } return {tore:tdmBSt.tore,effekte:tdmBSt.effekte,atlas:!!tdmBSt.atl[tdmBThemaId()],thema:tdmBThemaId(),atlasFehler:tdmBSt.atlFehler[tdmBThemaId()]||null,bilder:[tdmBSt.fertig,tdmBSt.gesamt],gemalt:!!(kernAktuell&&kernAktuell.gemalt)}; },
    // BEST OF 3 (01.12.): Messhebel `tdmSerie(true|false|null)` schaltet die TDM-Serie unabhaengig von der Dauer-Regel (null = Regel gilt); gibt den Stand davor zurueck.
    tdmSerieMax:(v)=>{ const vorher=TDM_SERIE_MAX; TDM_SERIE_MAX=(v===5||v===7)?v:null; return vorher; },
    tdmSerie:(v)=>{ const vorher=TDM_SERIE_EXPLIZIT; TDM_SERIE_EXPLIZIT=(v===true||v===false)?v:null; return vorher; },
    // BEST OF 3 (01.12.): Stand der laufenden/letzten TDM-Wiedergabe (Siege, Gefecht, Tafel, Uhr) -- fuer Tests und die Bildfolge.
    tdmReplayStand:()=>tdmReplay?{serie:!!tdmReplay.serie, gefechte:tdmReplay.serie?tdmReplay.serie.gefechte.length:1, idx:tdmReplay.idx, siege:tdmReplay.siege.slice(),
      ko:tdmReplay.vorKo.slice(), tafel:tdmReplay.tafel>0, t, dehnung:zeitFaktor(), done}:null,
    // TDM-GEFECHT (seit 11.11. der echte Wertungspfad, s. Kopfkommentar bei
    // TDM_GEFECHT_GRUND/tdmDuellRoster() oben) -- `tdmGefecht` selbst bleibt die reine
    // Rechenfunktion (auch von den Mess-/Kalibrierskripten direkt genutzt), `spieleTdmGefecht`
    // ist der Headless-Einstiegspunkt (s. arena-headless-runner.ts).
    tdmGefecht,
    tdmGefechtSonde,
    tdmGefechtEinfluss,
    tdmGefechtParameter,
    spieleTdmGefecht,
    // BEZIEHUNGEN (B4, 15.12.): wie spieleTdmGefecht, plus die Nachlese `begegnungen` (Ausschaltung, Heilung, Abfangen mit Namen und Abstand in Metern; nur Format Respawn, nur wenn es welche gab). Eigener Einstieg
    // (Muster `spieleBahnMitSupport`), damit das Ergebnis von `spieleTdmGefecht` selbst -- und damit der Fingerabdruck der Wertung -- unberuehrt bleibt.
    spieleTdmGefechtMitBeziehungen:(fd,saat)=>{
      const r=spieleTdmGefecht(fd,saat);
      if(r&&TDM_BEGEGNUNGEN_LOG.length&&tdmFormatRespawn())r.begegnungen=TDM_BEGEGNUNGEN_LOG.map(e=>({...e}));
      if(r&&TDM_KARTEN_LOG.length&&tdmFormatRespawn())r.karten=TDM_KARTEN_LOG.map(e=>({...e}));
      if(r&&TDM_VERLETZUNGEN_LOG.length&&tdmFormatRespawn())r.verletzungen=TDM_VERLETZUNGEN_LOG.map(e=>({...e}));
      // SUPPORT (Spielerakte, 16.12.): gegeben = Heilungen + Abfangen, dazu die Mengen (Leben geheilt, Schaden abgefangen); nur Respawn und nur wer geholfen hat oder Hilfe bekam.
      if(r&&TDM_SUPPORT_LOG.length&&tdmFormatRespawn())for(const e of r.boxscore){
        const z=TDM_SUPPORT_LOG.find(x=>x.n===e.name); if(!z)continue;
        e.support={gegeben:z.heilZahl+z.abfangZahl, bekommen:z.bekommen, gezogen:0, geschoben:0, opferSek:0, geheilt:z.geheilt, heilZahl:z.heilZahl, abgefangen:z.abgefangen, abfangZahl:z.abfangZahl};
      }
      return r;
    },
    // FORMAT "RESPAWN" (P7, 13.12.): Messhebel `tdmFormat("respawn"|"serie"|null)` (gibt den Stand davor zurueck; null = der Kader-Umschlag gilt), die Zeiten des Formats in Takten
    // und der Hebel `tdmRespawnParameter({spielSek, taktWand, rueckSek, schutzSek, ...})` fuer die Kalibrierung (null setzt zurueck).
    tdmFaellt:(v)=>{ const vorher=TDM_FAELLT_EXPLIZIT; TDM_FAELLT_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },
    tdmSammeln:(v)=>{ const vorher=TDM_SAMMELN_EXPLIZIT; TDM_SAMMELN_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },
    tdmAnteile:(v)=>{ const vorher=TDM_ANTEILE_EXPLIZIT; TDM_ANTEILE_EXPLIZIT=(v==="an"||v==="aus"||(v&&typeof v==="object"))?v:null; return vorher; },
    tdmWendigkeit:(v)=>{ const vorher=TDM_WENDIG_EXPLIZIT; TDM_WENDIG_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },
    tdmWendigStand:()=>{ const g=tdmReplay&&tdmReplay.g&&tdmReplay.g.gefecht; return g?g.kaempfer.map((k,i)=>({n:k.n, side:k.side, i, x:U[i]?Math.round(U[i].x):null, y:U[i]?Math.round(U[i].y):null, down:!!(U[i]&&U[i].down), w:Math.round(tdmWendigVon(k)*100)/100, rate:Math.round(1/tdmRuhigMal(k)*100)/100})):[]; },
    tdmAngriffstempo:(v)=>{ const vorher=TDM_RUHIG_EXPLIZIT; TDM_RUHIG_EXPLIZIT=(v==="an"||v==="aus")?v:null; return vorher; },
    tdmFormat:(v)=>{ const vorher=TDM_FORMAT_EXPLIZIT; TDM_FORMAT_EXPLIZIT=(v==="respawn"||v==="serie")?v:null; return vorher; },
    tdmKoerper:(v)=>{ const vorher=TDM_KOERPER_EXPLIZIT; TDM_KOERPER_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8a: Koerper nach Rolle ('alt' = Stand davor)
    tdmRueckzug:(v)=>{ const vorher=TDM_RUECK_EXPLIZIT; TDM_RUECK_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // T1a: Rueckzug ohne Heiler seltener, Verfolger folgen dem Ziel ('alt' = Stand von K3)
    tdmPuste:(v)=>{ const vorher=TDM_PUSTE_EXPLIZIT; TDM_PUSTE_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // K3: Puste und Rueckzug (nur mit kampfLeicht; 'alt' = Stand von K2)
    tdmRollen:(v)=>{ const vorher=TDM_ROLLEN_EXPLIZIT; TDM_ROLLEN_EXPLIZIT=(v==='an'||v==='alt')?v:null; return vorher; },   // T2: Rollen-Staffel (nur mit kampfLeicht; ohne Hebel gilt der Umschlag tdmRollen, Standard aus)
    tdmSchilder:(v)=>{ const vorher=TDM_SCHILDER_ALT?"alt":null; TDM_SCHILDER_ALT=(v==="alt"); return vorher; },   // T3: Namensschilder ohne Ueberlappung ('alt' = Entzerrung davor; reine Zeichnung)
    tdmSchilderStand:()=>TDM_SCHILDER_STAND,   // T3: Lesesonde der letzten Schilder-Zeichnung {schilder, aus, ohneRolle, paare, flaeche}
    tdmVerteilung:(v)=>{ const vorher=TDM_VERTEILUNG_EXPLIZIT; TDM_VERTEILUNG_EXPLIZIT=(v==='an'||v==='alt')?v:null; return vorher; },   // T3: Ziel-Verteilung und Luft (nur mit Rollen-Staffel; 'alt' = Stand von T2)
    tdmVerhalten:(v)=>{ const vorher=TDM_VERHALTEN_EXPLIZIT; TDM_VERHALTEN_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // K2: Verhalten (Halt, Lage-Bewertung, wer schiesst steht, Erreichbarkeit; nur mit kampfLeicht; 'alt' = Stand von K4)
    tdmKnaeuel:(v)=>{ const vorher=TDM_KNAEUEL_EXPLIZIT; TDM_KNAEUEL_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8f: Rollen-Abstaende und Gedraenge-Abzug in allen Phasen (Messhebel; 'alt' = Stand von P8e)
    tdmHindernis:(v)=>{ const vorher=TDM_HINDERNIS_EXPLIZIT; TDM_HINDERNIS_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P9: Pappwaende und Stachelfalle (Messhebel; 'alt' = Stand von P8e)
    // P9 Lesesonde (nur Anzeige): Zustand der Pappen (hp je Segment) und der Falle (Stufe ruhe|warn|an); null ausserhalb des Formats Respawn mit Hindernissen.
    tdmHindernisStand:()=>{ const H=tdmHindAnz; if(!H)return null; return {waende:H.waende.map(w=>({x:w.x,y:w.y,hp:w.seg.map(g=>Math.round(g.hp*10)/10)})), falle:{x:H.falle.x,y:H.falle.y,rx:H.falle.rx,ry:H.falle.ry,stufe:tdmHFalleStufe(H.falle).stufe, alterMs:H.falle.anAb==null?null:Math.round(tdmHUhr()-H.falle.anAb)}}; },
    tdmFlaeche:(v)=>{ const vorher=TDM_FLAECHE_EXPLIZIT; TDM_FLAECHE_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8e: groessere Kampfflaeche (Messhebel; "alt" = Feld von P8d)
    tdmPaare:(v)=>{ const vorher=TDM_PAARE_EXPLIZIT; TDM_PAARE_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8d: Zweikaempfe statt Knaeuel ('alt' = Stand von P8c)
    tdmFront:(v)=>{ const vorher=TDM_FRONT_EXPLIZIT; TDM_FRONT_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8c: Front-Linie, Rueckzug, Ausweichen ('alt' = Stand von P8b)
    tdmSupport:(v)=>{ const vorher=TDM_SUPPORT_EXPLIZIT; TDM_SUPPORT_EXPLIZIT=(v==='alt'||v==='neu')?v:null; return vorher; },   // P8b: Heilen, Abfangen, Support ('alt' = Stand von P8a)
    // Lesesonde und Aufnahme-Hebel (nur Anzeige): `tdmKoerperStand()` gibt die laufenden Effekte (Art, Alter 0..1) und die Rollen je Figur zurueck; `tdmKoerperFriere(true|false)` haelt ihre Zeit fuer ein Standbild an.
    tdmKoerperStand:()=>{ const R=tdmReplay; if(!R||!R.respawn)return null; const ms=jetztMs(); return {rollen:U.map((u,i)=>tdmKoerperRolle(i)), pos:U.map(u=>({x:Math.round(u.x),y:Math.round(u.y),seite:u.side,raus:!!u.down})), fx:tdmKoerperFx.map(f=>({wi:f.wi!=null?f.wi:-1, zi:f.zi!=null?f.zi:-1, typ:f.typ, farbe:f.farbe||null, art:f.art||null, vfx:f.vfx||null, wer:U.findIndex(u=>u.x===f.ax&&u.y===f.ay), ziel:U.findIndex(u=>u.x===f.zx&&u.y===f.zy), abstand:Math.round(Math.hypot(f.ax-f.zx,f.ay-f.zy)), zx:f.zx, zy:f.zy, alter:Math.round(Math.min(1,(ms-f.ab)/f.dauer)*100)/100, treffer:f.treffer!==false}))}; },
    tdmKoerperFriere:(an)=>{ tdmKoerperFrier=an?jetztMs():null; return an?tdmKoerperFrier:null; },
    tdmRespZeiten:()=>tdmRespZeiten(),
    tdmRespStand:()=>{ const r=tdmRespStand(); return r?JSON.parse(JSON.stringify(r)):null; },   // Lesestand der Uhr im Format respawn (Takt, Restsekunden, Phase, Tore) fuer Tests und Aufnahmen
    tdmRespawnParameter:(neu)=>{ TDM_RESP=neu?Object.assign(JSON.parse(JSON.stringify(TDM_RESPAWN_GRUND)),JSON.parse(JSON.stringify(neu))):JSON.parse(JSON.stringify(TDM_RESPAWN_GRUND)); return JSON.parse(JSON.stringify(TDM_RESP)); },
  }; }

