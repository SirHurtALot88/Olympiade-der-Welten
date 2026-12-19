  // <hash-aus> KERN-REQUISIT-ZUSTAND (B5 Bewegte Requisiten, 18.12.): reine Anzeige, kein rr(), kein Schreibzugriff auf Spieler- oder Laeuferobjekte; zaehlt nicht zum Motor-Hash.
  // ==================== BEWEGTE REQUISITE: ZUSTANDSMODELL UND EFFEKT-AUSWAHL (Bauplan B5, docs/design/bauplan-disziplinen-15-12.md) ====================
  // Ein Requisit (Hebel, Tor, Fallgitter, Kurbel, Wippe, Pechfass, Pappwand) steht in einem von drei Zustaenden: "zu", "offen", "kaputt". Ein Uebergang hat eine Dauer
  // (Millisekunden der Uhr, die der Aufrufer uebergibt) und liefert dem Bild eine Bewegungsphase 0..1; der Uebergang waehlt ausserdem einen Effekt-Baustein
  // (Laermring, Funken, Flamme, Staub, Eissplitter, Konfetti). NUR ANZEIGE: dieses Modul kennt keine Wertung, wuerfelt nicht (kein rr(), kein Math.random, kein Date), liest und
  // schreibt kein Spieler- und kein Laeuferobjekt. Das Requisit ist ein eigenes Objekt, das die Disziplin selbst anlegt und haelt; Streuwerte (Funkenflug, Splitter) kommen aus einer
  // eigenen Ableitung aus Requisit-Id und Uebergangsbeginn, nie aus dem Spiel-RNG: gleiche Id und gleiche Zeit ergeben immer dasselbe Bild.
  //
  // SCHNITTSTELLE (alles reine Funktionen ausser requisitSchalte, das NUR das uebergebene Requisit beschreibt):
  //   requisitNeu({id, art, zustand?, x, y, variante?})       -> Requisit (Standardzustand der Art, wenn keiner genannt)
  //   requisitSchalte(req, zielZustand, jetzt)                -> true, wenn der Uebergang angenommen wurde (false: unbekannt, schon dort, oder laeuft noch)
  //   requisitPhase(req, jetzt)                               -> {zustand, ziel, uebergang, phase, stellung, bildName, effekt}
  //   requisitEffekt(art, uebergang, opt?)                    -> Effekt-Name oder null (opt.boden "eis" macht aus Staub Eissplitter)
  //   requisitEffektLauf(req, jetzt)                          -> null oder {name, bild, t, dauer, teilchen:[{dx,dy,s}]} fuer den Zeichner
  //   requisitProbeMauer(t0?)                                 -> Beispiel: Pappwand zu -> kaputt als Zeitreihe (Sonde/Test, in keiner Disziplin verdrahtet)
  // phase: Fortschritt des laufenden Uebergangs 0..1 (mit Kurve); in Ruhe immer 1. stellung: Stellwert 0..1 fuers Bild (Hebelwinkel, Torhub, Gitterhoehe),
  // zwischen den Stellwerten der beiden Zustaende nach phase gemischt. bildName: Name des Bildes OHNE Endung unter public/sprites/ oder null, wenn es fuer diese Art und diesen
  // Zustand noch kein echtes Asset gibt (der Zeichner nimmt dann ein Platzhalterbild, nie ein erfundenes).
  const REQUISIT_ZUSTAENDE=Object.freeze(["zu","offen","kaputt"]);
  const REQUISIT_EFFEKT_NAMEN=Object.freeze(["laermring","funken","flamme","staub","eissplitter","konfetti"]);
  // Vorhandene Effekt-Bilder (public/sprites/arena/): null = der Zeichner malt den Effekt selbst (Ringe, Flamme) oder es fehlt noch ein Asset.
  const REQUISIT_EFFEKT_BILD=Object.freeze({laermring:null, funken:"arena/fx_funken", flamme:null, staub:"arena/fx_bodenstaub", eissplitter:"arena/fx_eisstaub", konfetti:"arena/fx_konfetti"});
  // Wie lange ein Effekt steht (ms) und wie viele Teilchen er braucht.
  const REQUISIT_EFFEKT_MASS=Object.freeze({laermring:{dauer:600,n:3}, funken:{dauer:450,n:8}, flamme:{dauer:900,n:5}, staub:{dauer:700,n:7}, eissplitter:{dauer:650,n:9}, konfetti:{dauer:1200,n:14}});
  const REQUISIT_STELLUNG=Object.freeze({zu:0, offen:1, kaputt:1});
  // Eine Zeile je Art: Standardzustand, erlaubte Uebergaenge mit Dauer (ms), Kurve, Effekt und Beginn des Effekts (als Phase des Uebergangs), Bilderstufen.
  // Bilderstufen: Liste [bisPhase, bildStufe]; Ruhebild je Zustand in `ruhe`. Eine Stufe mit null heisst: noch kein Asset (siehe Bauplan "Gebaut (Stand 18.12.)").
  // bildName(variante, stufe) setzt den Dateinamen zusammen; die Pappwand hat drei Segmentbilder je Zustand (info.json des Bauskripts, `variante` 0 bis 2).
  const REQUISIT_ARTEN=Object.freeze({
    hebel:{ start:"zu", bildName:(v,s)=>null,
      uebergaenge:{ "zu>offen":{dauer:350,kurve:"sanft",effekt:"funken",effektAb:0.9}, "offen>zu":{dauer:350,kurve:"sanft",effekt:null,effektAb:1}, "zu>kaputt":{dauer:200,kurve:"fall",effekt:"funken",effektAb:0.5}, "offen>kaputt":{dauer:200,kurve:"fall",effekt:"funken",effektAb:0.5} },
      stufen:{}, ruhe:{zu:null,offen:null,kaputt:null} },
    tor:{ start:"zu", bildName:(v,s)=>(s==="zu"?"arena/burg_tor":null),
      uebergaenge:{ "zu>offen":{dauer:900,kurve:"sanft",effekt:"staub",effektAb:0.1}, "offen>zu":{dauer:700,kurve:"fall",effekt:"laermring",effektAb:0.95}, "zu>kaputt":{dauer:500,kurve:"fall",effekt:"staub",effektAb:0.2}, "offen>kaputt":{dauer:500,kurve:"fall",effekt:"staub",effektAb:0.2} },
      stufen:{}, ruhe:{zu:"zu",offen:null,kaputt:null} },
    fallgitter:{ start:"offen", bildName:(v,s)=>null,
      uebergaenge:{ "offen>zu":{dauer:450,kurve:"fall",effekt:"laermring",effektAb:0.9}, "zu>offen":{dauer:1400,kurve:"sanft",effekt:"staub",effektAb:0.05}, "zu>kaputt":{dauer:600,kurve:"fall",effekt:"funken",effektAb:0.3}, "offen>kaputt":{dauer:600,kurve:"fall",effekt:"funken",effektAb:0.3} },
      stufen:{}, ruhe:{zu:null,offen:null,kaputt:null} },
    kurbel:{ start:"zu", bildName:(v,s)=>null,
      uebergaenge:{ "zu>offen":{dauer:1200,kurve:"linear",effekt:null,effektAb:1}, "offen>zu":{dauer:900,kurve:"linear",effekt:null,effektAb:1}, "zu>kaputt":{dauer:250,kurve:"fall",effekt:"funken",effektAb:0.4}, "offen>kaputt":{dauer:250,kurve:"fall",effekt:"funken",effektAb:0.4} },
      stufen:{}, ruhe:{zu:null,offen:null,kaputt:null} },
    wippe:{ start:"zu", bildName:(v,s)=>null,
      uebergaenge:{ "zu>offen":{dauer:500,kurve:"federn",effekt:"staub",effektAb:0.8}, "offen>zu":{dauer:700,kurve:"sanft",effekt:null,effektAb:1}, "zu>kaputt":{dauer:450,kurve:"fall",effekt:"staub",effektAb:0.6}, "offen>kaputt":{dauer:450,kurve:"fall",effekt:"staub",effektAb:0.6} },
      stufen:{}, ruhe:{zu:null,offen:null,kaputt:null} },
    pechfass:{ start:"zu", bildName:(v,s)=>(s==="zu"?"arena/falle_fass":null),
      uebergaenge:{ "zu>offen":{dauer:600,kurve:"sanft",effekt:"flamme",effektAb:0.5}, "zu>kaputt":{dauer:350,kurve:"fall",effekt:"flamme",effektAb:0.3}, "offen>kaputt":{dauer:350,kurve:"fall",effekt:"funken",effektAb:0.3} },
      stufen:{}, ruhe:{zu:"zu",offen:null,kaputt:null} },
    // Pappwand (PR #2331): Segmentbilder arena/tdm/hindernis/pappwand_<j>_<heil|riss|truemmer>. Zerfall dauert wie im TDM-Zeichner 380 ms; waehrend des Uebergangs steht das Rissbild.
    pappwand:{ start:"zu", bildName:(v,s)=>"arena/tdm/hindernis/pappwand_"+Math.max(0,Math.min(2,(v|0)))+"_"+s,
      uebergaenge:{ "zu>kaputt":{dauer:380,kurve:"fall",effekt:"konfetti",effektAb:0}, "offen>kaputt":{dauer:380,kurve:"fall",effekt:"konfetti",effektAb:0} },
      stufen:{ "zu>kaputt":[[0.999,"riss"]], "offen>kaputt":[[0.999,"riss"]] }, ruhe:{zu:"heil",offen:"heil",kaputt:"truemmer"} },
  });
  function requisitKurve(kurve,p){
    if(p<=0)return 0; if(p>=1)return 1;
    if(kurve==="sanft")return p*p*(3-2*p);          // Smoothstep: Hebel, Tor, Wippe
    if(kurve==="fall")return p*p;                    // beschleunigt: Fallgitter, Zerfall
    if(kurve==="federn")return 1-(1-p)*(1-p)*(1-p); // bremst am Ende ab
    return p;                                        // linear: Kurbel
  }
  // Streuwert 0..1 aus Zeichenkette + Zaehler (FNV-1a, dann ein Mischschritt); eigene Ableitung, kein Spiel-RNG, in jeder Umgebung gleich.
  function requisitStreu(schluessel,i){
    const s=String(schluessel)+"#"+(i|0);
    let h=2166136261>>>0;
    for(let k=0;k<s.length;k++){ h^=s.charCodeAt(k); h=Math.imul(h,16777619)>>>0; }
    h^=h>>>15; h=Math.imul(h,2246822519)>>>0; h^=h>>>13; h=Math.imul(h,3266489917)>>>0; h^=h>>>16;
    return (h>>>0)/4294967296;
  }
  function requisitNeu(o){
    const a=REQUISIT_ARTEN[o&&o.art]; if(!a)return null;
    const z=(o.zustand&&REQUISIT_ZUSTAENDE.indexOf(o.zustand)>=0)?o.zustand:a.start;
    return {id:String(o.id), art:o.art, variante:(o.variante|0), x:+o.x||0, y:+o.y||0, zustand:z, ziel:null, von:null, seit:0, dauer:0, uebergang:null, letzter:null};
  }
  // Uebergang beenden, wenn seine Zeit um ist; der Effekt braucht den letzten Uebergang noch, deshalb bleibt er in `letzter`.
  function requisitAbschliessen(req,jetzt){
    if(req.ziel!=null&&jetzt>=req.seit+req.dauer){ req.zustand=req.ziel; req.ziel=null; req.von=null; req.uebergang=null; }
  }
  function requisitSchalte(req,zielZustand,jetzt){
    if(!req||!(jetzt>=0)||REQUISIT_ZUSTAENDE.indexOf(zielZustand)<0)return false;
    requisitAbschliessen(req,jetzt);
    const a=REQUISIT_ARTEN[req.art]; if(!a)return false;
    // Zerstoerung gewinnt immer gegen einen laufenden Uebergang: das Requisit bricht dort ab, wo es ist, und faellt von da.
    const laeuft=req.ziel!=null;
    if(laeuft&&zielZustand!=="kaputt")return false;
    const von=laeuft?req.von:req.zustand;
    if(von===zielZustand||(laeuft&&req.ziel===zielZustand))return false;
    const name=von+">"+zielZustand, u=a.uebergaenge[name]; if(!u)return false;
    req.von=von; req.ziel=zielZustand; req.seit=jetzt; req.dauer=u.dauer; req.uebergang=name;
    req.letzter={uebergang:name, seit:jetzt, dauer:u.dauer, effekt:requisitEffekt(req.art,name)};
    return true;
  }
  // requisitPhase aendert das Requisit nicht (nur requisitSchalte schreibt): derselbe Aufruf mit derselben Zeit liefert immer dasselbe, auch rueckwaerts in der Zeit.
  function requisitPhase(req,jetzt){
    const a=REQUISIT_ARTEN[req.art];
    const fertig=req.ziel!=null&&jetzt>=req.seit+req.dauer;
    const zustand=fertig?req.ziel:req.zustand;
    const lauf=req.ziel!=null&&!fertig;
    const u=lauf?a.uebergaenge[req.uebergang]:null;
    const roh=lauf?Math.max(0,Math.min(1,(jetzt-req.seit)/Math.max(1,req.dauer))):1;
    const phase=lauf?requisitKurve(u.kurve,roh):1;
    const von=lauf?req.von:zustand, ziel=lauf?req.ziel:zustand;
    const stellung=REQUISIT_STELLUNG[von]+(REQUISIT_STELLUNG[ziel]-REQUISIT_STELLUNG[von])*phase;
    let stufe=a.ruhe[zustand];
    if(lauf){
      const st=a.stufen[req.uebergang];
      if(st){ stufe=st[st.length-1][1]; for(let i=0;i<st.length;i++)if(roh<st[i][0]){ stufe=st[i][1]; break; } }
      else stufe=a.ruhe[ziel];
    }
    const e=requisitEffektLauf(req,jetzt);
    return {zustand, ziel:lauf?req.ziel:null, uebergang:lauf?req.uebergang:null, phase, stellung, bildName:stufe==null?null:a.bildName(req.variante,stufe), effekt:e?e.name:null};
  }
  // Effekt zum Uebergang: reine Auswahl. opt.boden "eis": Staub wird zu Eissplittern (Eiskunstlauf, Hockey, Eisfall). opt.fest===false (Pappe, Stoff): Funken entfallen.
  function requisitEffekt(art,uebergang,opt){
    const a=REQUISIT_ARTEN[art]; const u=a&&a.uebergaenge[uebergang]; if(!u||!u.effekt)return null;
    let n=u.effekt;
    if(n==="staub"&&opt&&opt.boden==="eis")n="eissplitter";
    if(n==="funken"&&opt&&opt.fest===false)return null;
    return n;
  }
  function requisitEffektLauf(req,jetzt){
    const l=req&&req.letzter; if(!l||!l.effekt)return null;
    const a=REQUISIT_ARTEN[req.art], u=a.uebergaenge[l.uebergang];
    const m=REQUISIT_EFFEKT_MASS[l.effekt], beginn=l.seit+l.dauer*u.effektAb, alter=jetzt-beginn;
    if(!(alter>=0)||alter>=m.dauer)return null;
    const teilchen=[];
    for(let i=0;i<m.n;i++){
      const w=requisitStreu(req.id+"|"+l.uebergang+"|"+l.seit,i), r=requisitStreu(req.id+"|"+l.uebergang+"|"+l.seit,i+1000);
      teilchen.push({dx:Math.cos(w*6.283185307)*(0.4+r), dy:Math.sin(w*6.283185307)*(0.4+r)*0.5, s:0.6+0.8*requisitStreu(req.id+"|"+l.uebergang+"|"+l.seit,i+2000)});
    }
    return {name:l.effekt, bild:REQUISIT_EFFEKT_BILD[l.effekt], t:alter/m.dauer, dauer:m.dauer, teilchen};
  }
  // PROBE: die Mauer (Pappwand zu -> kaputt) als Zeitreihe. Sonde und Test; keine Disziplin ruft sie auf.
  function requisitProbeMauer(t0){
    const t=+t0||0, r=requisitNeu({id:"probe-mauer",art:"pappwand",x:0,y:0,variante:1}), reihe=[];
    const punkt=(dt)=>{ const p=requisitPhase(r,t+dt), e=requisitEffektLauf(r,t+dt); reihe.push({dt, zustand:p.zustand, ziel:p.ziel, phase:+p.phase.toFixed(4), bildName:p.bildName, effekt:e?e.name:null}); };
    punkt(0); punkt(999);
    requisitSchalte(r,"kaputt",t+1000);
    for(const dt of [1000,1095,1190,1379,1380,1500,2200])punkt(dt);
    return reihe;
  }
  // </hash-aus>
