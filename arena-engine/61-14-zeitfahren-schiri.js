  // ==================== ZEITFAHREN: SCHIRI (15.12., Baustein B3 angedockt) ====================
  // Chris, 15.12.: "Genauso wie Schiedsrichter, wie agieren die Schiedsrichter, was passiert, etc. Das muss alles rein." und: ein Schiri darf nicht dauernd mit gezueckter Karte
  // herumlaufen, die Karte steckt am Hosenbund und kommt nur beim Urteil (Figuren Okto Binde und Brando Bizeps, PR #2350). Kern: lib/resolve/schiri-kern.ts (Regeln, Charaktere),
  // Stempel lib/resolve/schiri-regel.ts (`seasonState.schiriRegel`, Server-Standard AUS, Schalter OLY_SCHIRI=an). Doku docs/design/schiri-zeitfahren-15-12.md.
  // GATE: nur mit `zfSchiriAn()` = Kontakt-System an (zfKoAn) UND Umschlag `formatByDisciplineId.schiri` = "neu" (Einzel-Umschlag) bzw. "an" (Umschlag "alle") (oder Messhebel schiriQa). Ohne Gate ist jede Funktion hier ein Nichts: kein rr(),
  // kein Zuschlag, kein Bild; die Wertung bleibt bit-gleich. Zustaende nur in WeakMaps und in `zfSchiriRn` (je Rennen), nichts an Laeufer-Objekten (Fingerabdruck); kein Math.random().
  // WAS ES TUT: Der Schiri laeuft am Wegrand mit dem Feld (Mitte der Fahrenden). Jeder Kontakt, den das Kontakt-System schon aus echter Naehe rechnet (Rausschub, Lava-Sturz, misslungener Angriff;
  // 64-06 zfKoBegegnung), geht als Ereignis an den Kern. Der Kern entscheidet: sauber, nicht gesehen, Verwarnung, Zeitstrafe, Platzverweis. Wie gut er sieht, haengt an seinem Abstand zum Geschehen.
  // WIRKUNG: Zeitstrafe = Zeitaufschlag auf die Etappenzeit (bahnZeit, 52-02), Platzverweis = Ausscheiden aus der Etappe (letzter, Zuschlag, steht grau am Platz). Nie Punktabzug.
  // BILD: Schiri-Figur am Wegrand (Gehen, Pfiff), Karte erst beim Urteil, EIN Einblender je Moment, Kamera haelt auf Akteur und Ziel (Regie-Halt aus 64-06). Uebersehene Fouls werden nicht angezeigt.
  // <schiri-kern-start>  (rein: nur Daten und Rechnung, spiegelt lib/resolve/schiri-kern.ts; tests/zeitfahren-schiri.test.ts prueft Zeile fuer Zeile gegen das TypeScript-Modul)
  const ZF_SCHIRI_POOL=Object.freeze([
    {id:"schiri-grimmald",name:"Grimmald der Strenge",typ:"streng",sehschaerfe:0.9,schwellenVerschiebung:-0.1,bestechlichkeit:0},
    {id:"schiri-rostig",name:"Hauptmann Rostig",typ:"streng",sehschaerfe:0.8,schwellenVerschiebung:-0.07,bestechlichkeit:0.05},
    {id:"schiri-berta",name:"Blinde Berta",typ:"blind",sehschaerfe:0.38,schwellenVerschiebung:0.03,bestechlichkeit:0.1},
    {id:"schiri-lemmer",name:"Gevatter Lemmer",typ:"blind",sehschaerfe:0.45,schwellenVerschiebung:0.05,bestechlichkeit:0.15},
    {id:"schiri-ottokar",name:"Schmierfink Ottokar",typ:"bestechlich",sehschaerfe:0.7,schwellenVerschiebung:0,bestechlichkeit:0.85},
    {id:"schiri-rubel",name:"Madame Rubel",typ:"bestechlich",sehschaerfe:0.75,schwellenVerschiebung:0,bestechlichkeit:0.6},
    {id:"schiri-halm",name:"Pfeifen-Halm",typ:"ausgewogen",sehschaerfe:0.7,schwellenVerschiebung:0,bestechlichkeit:0},
    {id:"schiri-okto",name:"Okto Binde",typ:"blind",sehschaerfe:0.3,schwellenVerschiebung:0.05,bestechlichkeit:0.1,figur:"__schiri-okto-binde"},
    {id:"schiri-brando",name:"Brando Bizeps",typ:"ausgewogen",sehschaerfe:0.65,schwellenVerschiebung:0.04,bestechlichkeit:0,figur:"__schiri-brando-bizeps"}
  ]);
  const ZF_SCHIRI_K=Object.freeze({naeheM:1.4,zeitstrafeS:30,haltS:1.8,schwelle:Object.freeze({foul:0.3,zeit:0.55,rot:0.92}),
    pers:Object.freeze({draufgaenger:0.1,opportunist:0.04,duellant:0.02,schleicher:0,beschuetzer:-0.04,bollwerk:-0.06}),rivale:0.08,freund:0.03,disziplin:0.06});
  const ZF_SCHIRI_TEXTE=Object.freeze({
    streng:{verwarnung:"{s} zeigt sofort Gelb: {a} gegen {z}.",zeitstrafe:"{s} kennt kein Pardon: Zeitstrafe fuer {a}.",platzverweis:"{s} schickt {a} vom Platz. Ohne Diskussion."},
    blind:{verwarnung:"{s} hat es doch noch gesehen: Gelb fuer {a}.",zeitstrafe:"{s} pfeift spaet, aber deutlich: Zeitstrafe fuer {a}.",platzverweis:"Sogar {s} konnte das nicht uebersehen: {a} muss runter."},
    bestechlich:{verwarnung:"{s} zueckt Gelb gegen {a}. Heute war wohl niemand grosszuegig.",zeitstrafe:"{s} verhaengt eine Zeitstrafe gegen {a}. Das war zu offensichtlich.",platzverweis:"{s} kann {a} nicht mehr retten: Platzverweis."},
    ausgewogen:{verwarnung:"{s} verwarnt {a} nach dem Foul an {z}.",zeitstrafe:"{s} schickt {a} in die Zeitstrafe.",platzverweis:"{s} stellt {a} vom Platz."}
  });
  const ZF_SCHIRI_SYMBOL=Object.freeze({verwarnung:"gelb",zeitstrafe:"zeit",platzverweis:"rot"});
  function zfSchiriHashe(text){ let h=2166136261; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  function zfSchiriWurf(saat,schluessel){
    let t=(zfSchiriHashe(saat+"|"+schluessel)+0x6d2b79f5)>>>0;
    t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const zfSchiriKlemme=(v,lo,hi)=>(isFinite(v)?Math.max(lo,Math.min(hi,v)):lo);
  function zfSchiriWahl(saat,disziplinId,spieltagId){
    const w=zfSchiriWurf(saat,"schiri|"+disziplinId+"|"+(spieltagId==null?"":spieltagId));
    return ZF_SCHIRI_POOL[Math.min(ZF_SCHIRI_POOL.length-1,Math.floor(w*ZF_SCHIRI_POOL.length))];
  }
  function zfSchiriNeigung(aktor,beziehung){
    const pers=ZF_SCHIRI_K.pers[aktor.persoenlichkeit||"duellant"];
    const di=zfSchiriKlemme(aktor.disziplin==null?50:aktor.disziplin,0,100);
    const aufDisziplin=((50-di)/50)*ZF_SCHIRI_K.disziplin;
    const b=zfSchiriKlemme(beziehung||0,-100,100);
    const aufBeziehung=b<0?(-b/100)*ZF_SCHIRI_K.rivale:-(b/100)*ZF_SCHIRI_K.freund;
    return (pers==null?ZF_SCHIRI_K.pers.duellant:pers)+aufDisziplin+aufBeziehung;
  }
  function zfSchiriWahrnehmung(schiri,e){
    const abstand=zfSchiriKlemme(e.schiriAbstandM==null?8:e.schiriAbstandM,0,200);
    const aufAbstand=abstand<=5?1:abstand>=40?0.2:1-((abstand-5)/35)*0.8;
    const sicht=zfSchiriKlemme(e.sicht==null?1:e.sicht,0,1);
    let p=schiri.sehschaerfe*aufAbstand*sicht;
    const bestechung=zfSchiriKlemme(e.bestechung||0,0,1)*zfSchiriKlemme(schiri.bestechlichkeit,0,1);
    p*=1-bestechung;
    return zfSchiriKlemme(p,0,1);
  }
  const zfSchiriStandVon=(st,id)=>st.get(id)||{verwarnungen:0,zeitstrafen:0,platzverweis:false};
  function zfSchiriStrafe(schwere,schw,stand){
    if(schwere<schw.foul)return "sauber";
    let stufe=schwere>=schw.rot?"platzverweis":schwere>=schw.zeit?"zeitstrafe":"verwarnung";
    if(stufe==="verwarnung"&&stand.verwarnungen>0)stufe="zeitstrafe";
    else if(stufe==="zeitstrafe"&&stand.zeitstrafen>0)stufe="platzverweis";
    return stufe;
  }
  // Ein Kontakt, ein Urteil. `st` = Map Akteur-Id -> Stand (wird fortgeschrieben), `prot` = Liste (wird fortgeschrieben).
  function zfSchiriBewerte(schiri,st,prot,e,saat){
    const eintrag=(entscheidung,schwere,wahrnehmung,grund)=>({zeitS:e.zeitS,art:e.art,disziplinId:e.disziplinId,aktorId:e.aktor.id,zielId:e.ziel.id,abstandM:e.abstandM,schiriId:schiri.id,entscheidung,schwere,wahrnehmung,grund});
    const fertig=(p,extra)=>{ prot.push(p); return Object.assign({entscheidung:p.entscheidung,foul:false,punktabzug:0,zeitstrafeS:0,vomPlatz:false,anzeige:null,protokoll:p},extra||{}); };
    let grund=null;
    if(!(e.abstandM>=0)||e.abstandM>ZF_SCHIRI_K.naeheM)grund="keine-naehe";
    else if(!e.inRechnung)grund="nicht-in-rechnung";
    else if(!e.imBild)grund="nicht-im-bild";
    if(grund)return fertig(eintrag("keine-interaktion",0,0,grund));
    const schwere=zfSchiriKlemme((e.haerte==null?0.4:e.haerte)+zfSchiriNeigung(e.aktor,e.beziehung||0),0,1);
    const v=schiri.schwellenVerschiebung, schw={foul:ZF_SCHIRI_K.schwelle.foul+v,zeit:ZF_SCHIRI_K.schwelle.zeit+v,rot:ZF_SCHIRI_K.schwelle.rot+v};
    const wahrnehmung=zfSchiriWahrnehmung(schiri,e);
    if(schwere<schw.foul)return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const wurf=zfSchiriWurf(saat,"sicht|"+e.disziplinId+"|"+e.zeitS+"|"+e.aktor.id+"|"+e.ziel.id+"|"+e.art);
    if(wurf>=wahrnehmung)return fertig(eintrag("nicht-gesehen",schwere,wahrnehmung,null),{foul:true,anzeige:{art:"schiri-uebersehen",symbol:null,text:schiri.name+" hat nichts gesehen: "+(e.aktor.name||e.aktor.id)+" kommt davon.",schiriId:schiri.id,akteurId:e.aktor.id,zielId:e.ziel.id,kameraZeigt:[e.aktor.id,e.ziel.id],kameraHaltS:ZF_SCHIRI_K.haltS,zeitstrafeS:null}});
    const alt=zfSchiriStandVon(st,e.aktor.id);
    const strafe=zfSchiriStrafe(schwere,schw,alt);
    if(strafe==="sauber")return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const zeitstrafeS=strafe==="zeitstrafe"?Math.max(0,e.zeitstrafeS==null?ZF_SCHIRI_K.zeitstrafeS:e.zeitstrafeS):0;
    const text=ZF_SCHIRI_TEXTE[schiri.typ][strafe].replace("{s}",schiri.name).replace("{a}",e.aktor.name||e.aktor.id).replace("{z}",e.ziel.name||e.ziel.id);
    st.set(e.aktor.id,{verwarnungen:alt.verwarnungen+(strafe==="verwarnung"?1:0),zeitstrafen:alt.zeitstrafen+(strafe==="zeitstrafe"?1:0),platzverweis:alt.platzverweis||strafe==="platzverweis"});
    return fertig(eintrag(strafe,schwere,wahrnehmung,null),{foul:true,zeitstrafeS,vomPlatz:strafe==="platzverweis",
      anzeige:{art:"schiri-pfiff",symbol:ZF_SCHIRI_SYMBOL[strafe],text,schiriId:schiri.id,akteurId:e.aktor.id,zielId:e.ziel.id,kameraZeigt:[e.aktor.id,e.ziel.id],kameraHaltS:ZF_SCHIRI_K.haltS,zeitstrafeS:strafe==="zeitstrafe"?zeitstrafeS:null}});
  }
  // <schiri-kern-ende>
  // ---- Zeitfahren: Zahlen der Andockung (Startwerte, ungemessen) ----
  // haerte je Kontaktart (0..1, wie schiriSchwere sie liest): Rausschub 0,50, Lava-Sturz 0,72, misslungener Angriff 0,34 (zaehlt nur bei Draufgaenger, Rivale oder strengem Schiri als Foul).
  // zeitstrafeS: Zeitaufschlag in Sendesekunden (wie die Zeit im HUD), dsqS: Zuschlag des Ausgeschiedenen. bildM: gleiche Bild-Naehe wie der Sicht-Waechter (Boden 2,5 m).
  const ZF_SCHIRI=Object.freeze({seitlichM:4,haerte:Object.freeze({raus:0.5,sturz:0.72,abprall:0.34}),zeitstrafeS:5,dsqS:180,pfiffS:1.1,kartenS:1.7,haltS:3.2,bildM:2.5,randM:0.4,brueckeM:0.8,tempo:1.6,tempoMin:0.003,
    symbolText:Object.freeze({gelb:"Gelb",zeit:"Gelb · Zeitstrafe",rot:"Rot"}),farbe:Object.freeze({gelb:"#ffd21f",zeit:"#ffb21f",rot:"#e5322d"})});
  let ZF_SCHIRI_QA=null;   // Messhebel schiriQa(true|false|{id,sehen,haerte,zeitstrafeS}|null): an/aus ohne Umschlag; id = Schiri der Auswahl; sehen = sieht alles (Aufnahme, Test); haerte = Faktor auf die Kontakthaerte; null = Umschlag
  const zfSchiriRn=new WeakMap(), zfSchiriZ=new WeakMap();
  const ZF_SCHIRI_KARTENLOG=[];   // KARTEN (16.12.): die Karten des laufenden bzw. eben gelaufenen Rennens (Namen), geleert beim Anlegen des Renn-Stands; bleibt nach dem Rennen stehen (der Renn-Stand selbst nicht)
  function zfSchiriAn(){
    if(!zfKoAn)return false;
    if(ZF_SCHIRI_QA!=null)return ZF_SCHIRI_QA!==false&&!(typeof ZF_SCHIRI_QA==="object"&&ZF_SCHIRI_QA.aus);
    // "an" ist derselbe Stempel im Umschlag "alle" (das TDM schreibt dort dasselbe Feld): ohne ihn pfiff in der Arena niemand, in der Buchung schon (02.01., docs/regeln/gezeigt-gebucht.md).
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.schiri;
    return f==="neu"||f==="an";
  }
  const zfSchiriZeigt=()=>!stumm&&zfSchiriAn();
  // Zeitaufschlag (Sim-Sekunden) auf die Etappenzeit; 0 ohne Schiri (bahnZeit in 52-02 addiert ihn)
  const zfSchiriZuschlag=(u)=>zfSchiriZ.get(u)||0;
  function zfSchiriRennen(){
    let S=zfSchiriRn.get(LAEUFER);
    if(!S||S.qa!==ZF_SCHIRI_QA){
      const qa=ZF_SCHIRI_QA&&typeof ZF_SCHIRI_QA==="object"?ZF_SCHIRI_QA:{};
      const saat=zfKoR?zfKoR.saat:0;
      const bst=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.bestechung, soll=bst&&bst.schiri?ZF_SCHIRI_POOL.find(p=>p.id===bst.schiri["time-trial"]):null;   // BESTECHUNG: der Schiri der Rechnung
      let schiri=qa.id?(ZF_SCHIRI_POOL.find(p=>p.id===qa.id)||ZF_SCHIRI_POOL[0]):(soll||zfSchiriWahl(saat,"time-trial",""));
      if(qa.sehen)schiri=Object.assign({},schiri,{sehschaerfe:1,bestechlichkeit:0});
      const figur=schiri.figur||"__schiri";
      S={qa:ZF_SCHIRI_QA,saat,schiri,figur,stand:new Map(),protokoll:[],pos:0.02,seite:-1,vel:0,pfiff:null,ereignisse:[],nr:0,vomPlatz:[],
        z:{kontakte:0,sauber:0,nichtGesehen:0,ermahnung:0,verwarnung:0,zeitstrafe:0,platzverweis:0,keineInteraktion:0},
        st:{n:figur,id:-1,hp:1,vx:0,vy:0,lunge:0,vizArt:null,vizArtProg:0},blick:2,hFaktor:qa.haerte==null?1:qa.haerte,zeitstrafeS:qa.zeitstrafeS==null?ZF_SCHIRI.zeitstrafeS:qa.zeitstrafeS};
      zfSchiriRn.set(LAEUFER,S); ZF_SCHIRI_KARTENLOG.length=0;
      if(!stumm)try{ pixelFigurLaden(figur); }catch(err){}
    }
    return S;
  }
  // NACHSICHT (29.12., lib/resolve/schiri-nachsicht.ts, Chris: "geh etwas runter"): das ERSTE Vergehen eines Fahrers im Rennen (unter Rot) gibt in diesem Anteil nur eine Ermahnung.
  // Nur mit Umschlag `schiriNachsicht==="neu"`; eigener Wurf, kein rr(). Gleiche Zahl wie SCHIRI_NACHSICHT_ANTEIL und 82-05 (tests/schiri-nachsicht.test.ts).
  const ZF_SCHIRI_NACHSICHT=0.25;
  function zfSchiriNachsicht(S,r,vorher,schluessel){
    if(!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.schiriNachsicht==="neu"))return false;
    if(vorher.verwarnungen>0||vorher.zeitstrafen>0||r.protokoll.schwere>=ZF_SCHIRI_K.schwelle.rot+S.schiri.schwellenVerschiebung)return false;
    return zfSchiriWurf(S.saat,"nachsicht|"+schluessel)<ZF_SCHIRI_NACHSICHT;
  }
  // SCHRITT (Simulation, Aufruf am Anfang von zfKontaktSchritt, 64-06): der Schiri folgt der Mitte der Fahrenden, bei einem Pfiff der Kontaktstelle. Kein rr(). Zum Rennende kommen Ausgeschiedene in die Zielreihenfolge (als Letzte).
  function zfSchiriSchritt(dt){
    const S=zfSchiriRennen();
    const fahr=LAEUFER.filter(o=>o.fertig==null&&!o.raus&&(o.startT||0)<=rennT).sort((a,b)=>a.pos-b.pos);
    let ziel;
    if(S.pfiff&&rennT<S.pfiff.bis)ziel=S.pfiff.pos;
    else if(fahr.length)ziel=fahr[fahr.length>>1].pos;
    else ziel=LAEUFER.some(o=>o.fertig!=null&&!o.raus)?0.985:0.02;
    let vmax=ZF_SCHIRI.tempoMin; const st=(W-170)*zfStreckeF();
    for(const o of fahr)vmax=Math.max(vmax,ZF_SCHIRI.tempo*(o.v||0)/st);
    const alt=S.pos, d=ziel-S.pos;
    S.pos+=Math.max(-vmax*dt,Math.min(vmax*dt,d));
    S.vel=dt>0?(S.pos-alt)/dt:0;
    if(S.vomPlatz.length&&LAEUFER.every(o=>o.fertig!=null||o.raus)){
      for(const u of S.vomPlatz)if(u.fertig==null){ u.fertig=rennT; rennFertig.push(u); }
    }
  }
  // KONTAKT (Aufruf aus 64-06 zfKoBegegnung, nach der Mechanik und der Kamera): ein Ereignis an den Kern, dann Wirkung und Bild. art = raus | sturz | abprall.
  // Rueckgabe: true, wenn das Urteil gepfiffen wurde (der Einblender des Schiris traegt den Vorfall mit, `vorfall` = kurze Zeile; der Aufrufer zeigt dann die Meldung des Motors nicht noch einmal).
  function zfSchiriKontakt(a,b,art,vorfall){
    if(!zfSchiriAn()||!ZF_SCHIRI.haerte[art])return false;
    const S=zfSchiriRennen(), L=zfRfL(), luecke=Math.abs(b.pos-a.pos);
    const kp=kontaktProfilEinheit(a), schiriAbstandM=Math.abs(S.pos-b.pos)*L+ZF_SCHIRI.randM+1;
    const e={art,disziplinId:"time-trial",zeitS:+rennT.toFixed(3),aktor:{id:String(a.id),name:a.n,persoenlichkeit:kp.pers||"duellant",disziplin:kp.di},ziel:{id:String(b.id),name:b.n},
      abstandM:luecke*zfKoMeter(),inRechnung:true,imBild:luecke*L<=ZF_SCHIRI.bildM,haerte:Math.min(1,ZF_SCHIRI.haerte[art]*S.hFaktor),beziehung:zfBzWert(a,b),schiriAbstandM,sicht:1,bestechung:0,zeitstrafeS:S.zeitstrafeS};
    S.z.kontakte++;
    const vorher=zfSchiriStandVon(S.stand,e.aktor.id);
    // BESTECHUNG (20-07): gekaufte Seite sieht er seltener, den ersten Grenzfall des Gegners manchmal sicher (BESTECH.grenz).
    if(!S.bst)S.bst=bestechSeiten(LAEUFER,S.saat);
    let c=S.schiri, grenz=null;
    for(const [seite,b] of S.bst){ if(b.a!=="wirkt")continue; if(seite===a.seite)c=Object.assign({},c,{sehschaerfe:c.sehschaerfe*BESTECH.sicht}); else if(b.grenz)grenz=b; }
    if(grenz){ c=Object.assign({},S.schiri,{sehschaerfe:1,bestechlichkeit:0}); e.schiriAbstandM=Math.min(e.schiriAbstandM,2); }
    const r=zfSchiriBewerte(c,S.stand,S.protokoll,e,S.saat);
    if(grenz&&r.entscheidung!=="sauber"&&r.entscheidung!=="keine-interaktion")grenz.grenz=false;
    const milde=!!r.anzeige&&r.anzeige.art==="schiri-pfiff"&&zfSchiriNachsicht(S,r,vorher,e.zeitS+"|"+e.aktor.id+"|"+e.ziel.id);
    if(milde){   // Pfiff ohne Karte: nichts wird verbucht, keine Zeitstrafe, die Vorgeschichte bleibt leer
      S.stand.set(e.aktor.id,vorher); r.entscheidung=r.protokoll.entscheidung="ermahnung"; r.zeitstrafeS=0; r.vomPlatz=false;
      r.anzeige=Object.assign({},r.anzeige,{symbol:null,zeitstrafeS:null,text:S.schiri.name+" belässt es bei einer Ermahnung: "+a.n+" gegen "+b.n+"."});
    }
    const k=r.entscheidung==="keine-interaktion"?"keineInteraktion":r.entscheidung==="nicht-gesehen"?"nichtGesehen":r.entscheidung;
    if(S.z[k]!=null)S.z[k]++;
    if(!r.anzeige||r.anzeige.art!=="schiri-pfiff")return false;   // sauber, uebersehen, ausserhalb der Naehe: nur im Protokoll, nichts im Bild
    // KARTEN (16.12.): jede gezeigte Karte mit Namen fuers Liga-Nachspiel (Kartenkonto, Sperren); reine Nachlese, kein rr(), kein Feld an Laeufer-Objekten (Fingerabdruck). Gelesen von spieleBahnMitSupport (90-03).
    if(!milde)ZF_SCHIRI_KARTENLOG.push({art:r.entscheidung==="platzverweis"?"rot":r.entscheidung==="zeitstrafe"?"zeit":"gelb",a:a.n,b:b.n,vorfall:art});
    // WIRKUNG (Simulation)
    if(r.zeitstrafeS>0)zfSchiriZ.set(a,(zfSchiriZ.get(a)||0)+zfSimVon(r.zeitstrafeS));
    if(r.vomPlatz)zfSchiriVomPlatz(a);
    // Pfiff und Kamera-Halt sind in stumm und laut gleich (der Schiri geht zum Pfiff-Ort, das beeinflusst spaetere Urteile); nur Einblender und Meldung sind reine Anzeige
    const p=r.anzeige, dsim=(s)=>s/zfKoDS();
    S.pfiff={t0:rennT,bis:rennT+dsim(ZF_SCHIRI.pfiffS+ZF_SCHIRI.kartenS),pfiffBis:rennT+dsim(ZF_SCHIRI.pfiffS),symbol:p.symbol,a,b,pos:Math.max(0.01,Math.min(a.pos,b.pos)-ZF_SCHIRI.seitlichM/L),zeit:r.zeitstrafeS};   // er steht seitlich HINTER der Szene (nie zwischen Kamera und Akteur oder Ziel)
    const h=zfKoSchnitt;   // Kamera: Akteur und Ziel bleiben im Bild, bis Pfiff und Karte durch sind
    if(h&&h.a===a&&h.b===b&&rennT<h.bis){ h.bis=Math.max(h.bis,rennT+dsim(ZF_SCHIRI.haltS)); h.dauer=h.bis-h.t0; }
    else if(bahnFokusAuto){ zfKoSchnittSetzen(a,b,"raus"); if(zfKoSchnitt){ zfKoSchnitt.bis=rennT+dsim(ZF_SCHIRI.haltS); zfKoSchnitt.dauer=zfKoSchnitt.bis-zfKoSchnitt.t0; } }
    if(stumm)return true;
    try{ calloutAus(); hudEinblenderWeg(); }catch(err){}   // eine Meldung je Moment: ein gerade stehendes Banner des Motors weicht dem Urteil (es bleibt in den Highlights und im Rangband)
    const kopf=milde?"Ermahnung":p.symbol==="rot"?"Platzverweis":p.symbol==="zeit"?"Zeitstrafe":"Verwarnung";
    const strafe=milde?"keine, nur Ermahnung":p.symbol==="rot"?"Rot · raus aus der Etappe":p.symbol==="zeit"?"Gelb · +"+String(r.zeitstrafeS).replace(".",",")+" s":"Gelb";
    S.ereignisse.push({art:"schiri",paar:[a.id,b.id],markeText:milde?"Schiri ermahnt "+a.n:null,id:"schiri|"+(S.nr++)+"|"+a.id+"|"+b.id,seite:a.seite,n:a.n,kopf,titel:p.text,
      zeilen:[["Schiri",S.schiri.name],["Karte",strafe],["Vorfall",vorfall||"Kontakt"],["Abstand",(luecke*zfKoMeter()).toFixed(1).replace(".",",")+" m"]]});
    feed(a.seite,p.text,false,"Schiedsrichter · "+S.schiri.name,"schiri");
    return true;
  }
  // PLATZVERWEIS: der Laeufer scheidet aus der Etappe aus. Er bleibt stehen (Sperre ohne Ende), gilt als ausgeschieden (grau, nie im Kontakt) und kommt am Rennende als Letzter in die Zielreihenfolge,
  // mit einem Zuschlag, der ihn sicher ans Ende der Zeitenliste stellt (Etappenzeit und Gesamtzeit der Rundfahrt).
  function zfSchiriVomPlatz(u){
    const S=zfSchiriRennen(), z=zfKoU.get(u);
    u.raus=true; S.vomPlatz.push(u);
    zfSchiriZ.set(u,(zfSchiriZ.get(u)||0)+zfSimVon(ZF_SCHIRI.dsqS));
    if(z){ z.art="platzverweis"; z.f=0; z.dauer=1e9; z.rest=1e9; z.pos0=u.pos; z.pos1=u.pos; }
  }
  // Foul-Paar des laufenden Urteils (Pfiff und Karte) oder null; 61-12 zeichnet in diesem Moment nur dieses Paar (Faden, Etikett)
  function zfSchiriPaar(){ const S=zfSchiriRn.get(LAEUFER); return (S&&S.pfiff&&rennT<S.pfiff.bis&&zfSchiriAn())?S.pfiff:null; }
  // Wartezeit in Millisekunden bis das Urteil durch ist (0 ohne Urteil); die Meldung des Motors (Hilfe, Zieleinlauf ...) erscheint danach
  function zfSchiriWarteMs(){ const p=zfSchiriPaar(); return p?Math.max(0,Math.round((p.bis-rennT)*zfKoDS()*1000))+120:0; }
  function zfSchiriBleibt(u){ const p=zfSchiriPaar(); return !!p&&p.a===u; }
  function zfSchiriStill(u){ const p=zfSchiriPaar(); return !!p&&u!==p.a&&u!==p.b; }
  // Einblender dieses Moments (64-06 holt sie ab, wie die der Beziehungen); leer ohne Schiri
  function zfSchiriEreignisse(){ const S=zfSchiriRn.get(LAEUFER); return S?S.ereignisse.splice(0,S.ereignisse.length):[]; }
  // ---- Zeichnen (nur Anzeige, nach den Figuren aus zfRfSchattenAlle in 61-12) ----
  function zfSchiriZeichnen(){
    if(!zfSchiriZeigt())return;
    const S=zfSchiriRn.get(LAEUFER); if(!S)return;
    const w=zfIsoWelt(); if(!w.gemalt||!w.wp)return;
    const z=pixelFigurBereit(S.figur); if(!z)return;
    const sk=zfIsoFigur(), fh=52.5*sk, pf=S.pfiff&&rennT<S.pfiff.bis?S.pfiff:null;
    const aufBruecke=S.pos>=ZF_KO.bruecke[0]-0.01&&S.pos<=ZF_KO.bruecke[1]+0.01;
    const ort=(pos)=>{
      const s0=w.EXT+Math.max(0,Math.min(1,pos))*w.L, rand=Math.max(0.3,zfHHalbBreite(s0)-0.7), q=S.seite*(aufBruecke?ZF_SCHIRI.brueckeM:rand+0.7+ZF_SCHIRI.randM);
      const a=w.wp(pos,q), p=zfIsoBild(a.gx,a.gy,a.h); return {x:p[0],y:p[1]};
    };
    const o=ort(S.pos);
    if(o.x<-fh||o.x>W+fh||o.y<-fh||o.y>H+fh)return;
    // Blick: beim Laufen in Laufrichtung (auf dem Bildschirm), beim Pfiff zum Geschehen, sonst zur Kamera (Sueden)
    const st=S.st, geht=Math.abs(S.vel)>1e-5;
    if(pf){ const g=zfIsoXY(pf.b,-1), dx=g.x-o.x, dy=(g.y+16)-o.y; S.blick=Math.abs(dx)>=Math.abs(dy)?(dx>0?3:1):(dy>0?2:0); st.vx=0; st.vy=0; }
    else if(geht){ const n=ort(S.pos+(S.vel>0?0.006:-0.006)), dx=n.x-o.x, dy=n.y-o.y; S.blick=Math.abs(dx)>=Math.abs(dy)?(dx>0?3:1):(dy>0?2:0); st.vx=(dx>0?1:-1)*20; st.vy=(dy>0?1:-1)*(Math.abs(dy)>Math.abs(dx)?20:0); }
    else { S.blick=2; st.vx=0; st.vy=0; }
    // Pfiff (Arm hoch, Pfeife) in den ersten Sekunden des Moments, danach steht er wieder normal
    const pfiffLaeuft=!!pf&&rennT<pf.pfiffBis;
    st.vizArt=pfiffLaeuft?"pfiff":null; st.vizArtProg=pfiffLaeuft?Math.min(1,(rennT-pf.t0)/Math.max(1e-6,pf.pfiffBis-pf.t0)):0;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(o.x,o.y,fh*0.2,fh*0.075,0,0,6.283); ctx.fill();
    zeichnePixelFigur(ctx,st,o.x,o.y-PIXEL_FUSS*sk,sk,z,S.blick);
    // Karte: erst beim Urteil, in der erhobenen Hand ueber dem Kopf, danach wieder weg (in der Ruhe steckt sie am Hosenbund und ist nicht zu sehen)
    if(pf&&pf.symbol&&rennT>=pf.t0+(pf.pfiffBis-pf.t0)*0.45){
      const q=(rennT-pf.t0)/Math.max(1e-6,pf.bis-pf.t0), al=Math.min(1,(1-q)*4), cw=fh*0.2, ch=fh*0.29, cx=o.x+fh*0.2, cy=o.y-fh*1.08;
      ctx.save(); ctx.globalAlpha=Math.max(0,al); ctx.translate(cx,cy); ctx.rotate(-0.2);
      ctx.fillStyle=ZF_SCHIRI.farbe[pf.symbol]; ctx.strokeStyle="#10131a"; ctx.lineWidth=Math.max(1.5,fh*0.03);
      ctx.fillRect(-cw/2,-ch/2,cw,ch); ctx.strokeRect(-cw/2,-ch/2,cw,ch);
      if(pf.symbol==="zeit"){ ctx.fillStyle="#10131a"; ctx.font="700 "+Math.max(9,Math.round(fh*0.13))+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("+"+String(pf.zeit).replace(".",",")+"s",0,0); }
      ctx.restore();
    }
    // Pfiff-Ring
    if(pfiffLaeuft){
      const q=(rennT-pf.t0)/Math.max(1e-6,pf.pfiffBis-pf.t0);
      ctx.strokeStyle="rgba(255,238,140,"+Math.max(0,0.85-q*0.85).toFixed(3)+")"; ctx.lineWidth=Math.max(2,fh*0.04);
      ctx.beginPath(); ctx.ellipse(o.x,o.y-fh*0.5,fh*(0.25+q*0.7),fh*(0.25+q*0.7)*0.7,0,0,6.283); ctx.stroke();
    }
    // kleines Namensschild ("Schiri" vor dem Namen), damit man die Figur als Schiedsrichter erkennt
    if(fh>=ZF_BZ.wortMinFh){
      const fs=Math.max(9,Math.round(0.12*fh)), txt="SCHIRI · "+S.schiri.name.toUpperCase();
      ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const tw=ctx.measureText(txt).width+fs*0.8, ty=o.y-fh*1.22;
      ctx.fillStyle="rgba(12,14,20,0.78)"; ctx.fillRect(Math.round(o.x-tw/2),Math.round(ty-fs*0.65),Math.round(tw),Math.round(fs*1.3));
      ctx.fillStyle="#f4f4f4"; ctx.fillText(txt,o.x,ty+1);
    }
    ctx.restore();
  }
  // Lesesonde (Abnahme und Test): Schiri, Protokoll, Zaehler, Zuschlaege und Ausgeschiedene; schreibt nichts
  // KARTEN des eben gelaufenen Rennens (Namen), leer ohne Schiri; Aufrufer: spieleBahnMitSupport (90-03).
  function zfSchiriKartenLesen(){ return zfSchiriAn()?ZF_SCHIRI_KARTENLOG.map(k=>({...k})):[]; }
  function zfSchiriStand(){
    const S=zfSchiriRn.get(LAEUFER), an=zfSchiriAn();
    return {an,schiri:S?{id:S.schiri.id,name:S.schiri.name,typ:S.schiri.typ,figur:S.figur,sehschaerfe:S.schiri.sehschaerfe}:null,pos:S?+S.pos.toFixed(4):null,zaehler:S?{...S.z}:null,
      protokoll:S?S.protokoll.map(p=>({...p})):[],pfiff:S&&S.pfiff?{symbol:S.pfiff.symbol,a:S.pfiff.a.n,b:S.pfiff.b.n,t0:+S.pfiff.t0.toFixed(2),bis:+S.pfiff.bis.toFixed(2)}:null,
      zuschlaege:LAEUFER.filter(u=>zfSchiriZuschlag(u)>0).map(u=>({n:u.n,id:u.id,simS:+zfSchiriZuschlag(u).toFixed(3),realS:+bahnRealSek(zfSchiriZuschlag(u)).toFixed(2)})),
      vomPlatz:S?S.vomPlatz.map(u=>u.n):[],bild:!!(S&&S.pfiff)};
  }
