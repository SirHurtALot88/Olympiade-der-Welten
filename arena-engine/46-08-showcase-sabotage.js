  // ==================== SHOWCASE S3: SABOTAGE, PUBLIKUM WIRFT, SCHIRI-URTEIL (18.12.) ====================
  // Chris (Showcase, 18.12.): Aus dem Ensemble/den Helfern der Doppelbuehne kann jemand den Act des Gegners stoeren; das Publikum wirft auf schwache Durchgaenge. Alles haengt an der Regel
  // `showcaseRegel` "neu" (Doppelbuehne, `showcaseDoppelBauen` in 46-01 ruft `showcaseSabotagePlan`), nichts davon laeuft in der alten Talentshow. Kein rr(): nur `cypherHash` (wie die Rollen).
  // WAS ES TUT: Je Runde und Seite hoechstens EIN Sabotage-Versuch eines HELFERS (Neigung aus Attributen: Torment und Geschick ziehen, Spirit bremst; nie eine feste Quote, hoechstens p 0,5).
  // Der Saboteur schleicht zur Winde auf der Seite des gegnerischen Acts (SC_ANSCHLUSS.winde, steht hoechstens 0,8 m daneben), kappt das Seil, der Sandsack faellt auf den Act (Treffer am Objekt, 0 m am Act).
  // WIRKUNG (Sabotage darf stoeren, nicht entscheiden): der gegnerische Act verliert in drei Durchgaengen je 12 % seiner Gunst, zusammen hoechstens etwa 1,8 % einer Runde.
  // SCHIRI (nur mit Kern-Schalter, wie Zeitfahren/TDM: Umschlag `formatByDisciplineId.schiri==="neu"` oder Hebel `showcaseSchiri`): Brando oder Okto beurteilt den Versuch ueber den Kern (Port unten,
  // `tests/showcase-sabotage-s3.test.ts` prueft Zeile fuer Zeile gegen `lib/resolve/schiri-kern.ts`). Er sieht nur, wohin er gerade blickt (Blickseite wechselt alle 4 Durchgaenge) und je nach Sehschaerfe.
  // Gesehen: Gelb (bzw. Zeitstrafe/Rot bei Wiederholung) fuer den Saboteur, dazu je Schiri-Strenge ein Abzug auf den Act SEINES Teams in den drei Durchgaengen danach (streng 15 %, ausgewogen 8 %, bestechlich 5 %,
  // blind 4 %; Zeitstrafe x1,5, Platzverweis x2; Startwerte, ungemessen; der Kern selbst rechnet weiter `punktabzug` 0). Ohne Schiri-Schalter bleibt die Sabotage ungeahndet.
  // PUBLIKUM WIRFT: bricht ein Durchgang unter 55 % des eigenen Rundenschnitts ein, wirft das Publikum (hoechstens 2 Wuerfe je Runde und Act, Hash): Tomate oder Unterhose (Hash, bei hohem Charisma eher Unterhose); Wirkung -3 % des
  // Durchgangs. Alle Zahlen sind Startwerte; Messung macht Chris.
  // <schiri-kern-start>  (rein: nur Daten und Rechnung, spiegelt lib/resolve/schiri-kern.ts; tests/zeitfahren-schiri.test.ts prueft Zeile fuer Zeile gegen das TypeScript-Modul)
  const SC_SCHIRI_POOL=Object.freeze([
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
  const SC_SCHIRI_K=Object.freeze({naeheM:1.4,zeitstrafeS:30,haltS:1.8,schwelle:Object.freeze({foul:0.3,zeit:0.55,rot:0.92}),
    pers:Object.freeze({draufgaenger:0.1,opportunist:0.04,duellant:0.02,schleicher:0,beschuetzer:-0.04,bollwerk:-0.06}),rivale:0.08,freund:0.03,disziplin:0.06});
  const SC_SCHIRI_TEXTE=Object.freeze({
    streng:{verwarnung:"{s} zeigt sofort Gelb: {a} gegen {z}.",zeitstrafe:"{s} kennt kein Pardon: Zeitstrafe fuer {a}.",platzverweis:"{s} schickt {a} vom Platz. Ohne Diskussion."},
    blind:{verwarnung:"{s} hat es doch noch gesehen: Gelb fuer {a}.",zeitstrafe:"{s} pfeift spaet, aber deutlich: Zeitstrafe fuer {a}.",platzverweis:"Sogar {s} konnte das nicht uebersehen: {a} muss runter."},
    bestechlich:{verwarnung:"{s} zueckt Gelb gegen {a}. Heute war wohl niemand grosszuegig.",zeitstrafe:"{s} verhaengt eine Zeitstrafe gegen {a}. Das war zu offensichtlich.",platzverweis:"{s} kann {a} nicht mehr retten: Platzverweis."},
    ausgewogen:{verwarnung:"{s} verwarnt {a} nach dem Foul an {z}.",zeitstrafe:"{s} schickt {a} in die Zeitstrafe.",platzverweis:"{s} stellt {a} vom Platz."}
  });
  const SC_SCHIRI_SYMBOL=Object.freeze({verwarnung:"gelb",zeitstrafe:"zeit",platzverweis:"rot"});
  function scSchiriHashe(text){ let h=2166136261; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  function scSchiriWurf(saat,schluessel){
    let t=(scSchiriHashe(saat+"|"+schluessel)+0x6d2b79f5)>>>0;
    t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const scSchiriKlemme=(v,lo,hi)=>(isFinite(v)?Math.max(lo,Math.min(hi,v)):lo);
  function scSchiriWahl(saat,disziplinId,spieltagId){
    const w=scSchiriWurf(saat,"schiri|"+disziplinId+"|"+(spieltagId==null?"":spieltagId));
    return SC_SCHIRI_POOL[Math.min(SC_SCHIRI_POOL.length-1,Math.floor(w*SC_SCHIRI_POOL.length))];
  }
  function scSchiriNeigung(aktor,beziehung){
    const pers=SC_SCHIRI_K.pers[aktor.persoenlichkeit||"duellant"];
    const di=scSchiriKlemme(aktor.disziplin==null?50:aktor.disziplin,0,100);
    const aufDisziplin=((50-di)/50)*SC_SCHIRI_K.disziplin;
    const b=scSchiriKlemme(beziehung||0,-100,100);
    const aufBeziehung=b<0?(-b/100)*SC_SCHIRI_K.rivale:-(b/100)*SC_SCHIRI_K.freund;
    return (pers==null?SC_SCHIRI_K.pers.duellant:pers)+aufDisziplin+aufBeziehung;
  }
  function scSchiriWahrnehmung(schiri,e){
    const abstand=scSchiriKlemme(e.schiriAbstandM==null?8:e.schiriAbstandM,0,200);
    const aufAbstand=abstand<=5?1:abstand>=40?0.2:1-((abstand-5)/35)*0.8;
    const sicht=scSchiriKlemme(e.sicht==null?1:e.sicht,0,1);
    let p=schiri.sehschaerfe*aufAbstand*sicht;
    const bestechung=scSchiriKlemme(e.bestechung||0,0,1)*scSchiriKlemme(schiri.bestechlichkeit,0,1);
    p*=1-bestechung;
    return scSchiriKlemme(p,0,1);
  }
  const scSchiriStandVon=(st,id)=>st.get(id)||{verwarnungen:0,zeitstrafen:0,platzverweis:false};
  function scSchiriStrafe(schwere,schw,stand){
    if(schwere<schw.foul)return "sauber";
    let stufe=schwere>=schw.rot?"platzverweis":schwere>=schw.zeit?"zeitstrafe":"verwarnung";
    if(stufe==="verwarnung"&&stand.verwarnungen>0)stufe="zeitstrafe";
    else if(stufe==="zeitstrafe"&&stand.zeitstrafen>0)stufe="platzverweis";
    return stufe;
  }
  // Ein Kontakt, ein Urteil. `st` = Map Akteur-Id -> Stand (wird fortgeschrieben), `prot` = Liste (wird fortgeschrieben).
  function scSchiriBewerte(schiri,st,prot,e,saat){
    const eintrag=(entscheidung,schwere,wahrnehmung,grund)=>({zeitS:e.zeitS,art:e.art,disziplinId:e.disziplinId,aktorId:e.aktor.id,zielId:e.ziel.id,abstandM:e.abstandM,schiriId:schiri.id,entscheidung,schwere,wahrnehmung,grund});
    const fertig=(p,extra)=>{ prot.push(p); return Object.assign({entscheidung:p.entscheidung,foul:false,punktabzug:0,zeitstrafeS:0,vomPlatz:false,anzeige:null,protokoll:p},extra||{}); };
    let grund=null;
    if(!(e.abstandM>=0)||e.abstandM>SC_SCHIRI_K.naeheM)grund="keine-naehe";
    else if(!e.inRechnung)grund="nicht-in-rechnung";
    else if(!e.imBild)grund="nicht-im-bild";
    if(grund)return fertig(eintrag("keine-interaktion",0,0,grund));
    const schwere=scSchiriKlemme((e.haerte==null?0.4:e.haerte)+scSchiriNeigung(e.aktor,e.beziehung||0),0,1);
    const v=schiri.schwellenVerschiebung, schw={foul:SC_SCHIRI_K.schwelle.foul+v,zeit:SC_SCHIRI_K.schwelle.zeit+v,rot:SC_SCHIRI_K.schwelle.rot+v};
    const wahrnehmung=scSchiriWahrnehmung(schiri,e);
    if(schwere<schw.foul)return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const wurf=scSchiriWurf(saat,"sicht|"+e.disziplinId+"|"+e.zeitS+"|"+e.aktor.id+"|"+e.ziel.id+"|"+e.art);
    if(wurf>=wahrnehmung)return fertig(eintrag("nicht-gesehen",schwere,wahrnehmung,null),{foul:true,anzeige:{art:"schiri-uebersehen",symbol:null,text:schiri.name+" hat nichts gesehen: "+(e.aktor.name||e.aktor.id)+" kommt davon.",schiriId:schiri.id,akteurId:e.aktor.id,zielId:e.ziel.id,kameraZeigt:[e.aktor.id,e.ziel.id],kameraHaltS:SC_SCHIRI_K.haltS,zeitstrafeS:null}});
    const alt=scSchiriStandVon(st,e.aktor.id);
    const strafe=scSchiriStrafe(schwere,schw,alt);
    if(strafe==="sauber")return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const zeitstrafeS=strafe==="zeitstrafe"?Math.max(0,e.zeitstrafeS==null?SC_SCHIRI_K.zeitstrafeS:e.zeitstrafeS):0;
    const text=SC_SCHIRI_TEXTE[schiri.typ][strafe].replace("{s}",schiri.name).replace("{a}",e.aktor.name||e.aktor.id).replace("{z}",e.ziel.name||e.ziel.id);
    st.set(e.aktor.id,{verwarnungen:alt.verwarnungen+(strafe==="verwarnung"?1:0),zeitstrafen:alt.zeitstrafen+(strafe==="zeitstrafe"?1:0),platzverweis:alt.platzverweis||strafe==="platzverweis"});
    return fertig(eintrag(strafe,schwere,wahrnehmung,null),{foul:true,zeitstrafeS,vomPlatz:strafe==="platzverweis",
      anzeige:{art:"schiri-pfiff",symbol:SC_SCHIRI_SYMBOL[strafe],text,schiriId:schiri.id,akteurId:e.aktor.id,zielId:e.ziel.id,kameraZeigt:[e.aktor.id,e.ziel.id],kameraHaltS:SC_SCHIRI_K.haltS,zeitstrafeS:strafe==="zeitstrafe"?zeitstrafeS:null}});
  }
  // <schiri-kern-ende>
  const SC_SAB=Object.freeze({pMax:0.5,tStart:5,tSpanne:9,wirkT:3,malus:0.12,standM:0.8,anlaufT:3,
    strafe:Object.freeze({streng:0.15,ausgewogen:0.08,bestechlich:0.05,blind:0.04}),eskal:Object.freeze({verwarnung:1,zeitstrafe:1.5,platzverweis:2}),
    wurfSchwelle:0.55,wurfMax:2,wurfMalus:0.03,schiriPos:Object.freeze({x:13,y:10.1}),blickT:4,haerte:0.4});
  const SC_SCHIRI_FIGUREN=Object.freeze(SC_SCHIRI_POOL.filter(p=>p.figur));   // Okto und Brando: die beiden mit Figur (wie im TDM)
  let SC_SCHIRI_QA=null;   // Messhebel showcaseSchiri(true|false|null): an/aus ohne Umschlag; null = Umschlag
  function scSchiriAn(){
    if(SC_SCHIRI_QA!=null)return SC_SCHIRI_QA===true;
    return !!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.schiri==="neu");
  }
  const scSabH=(id,s)=>(cypherHash(id,s)%1000)/1000;
  const scSabNeigung=(u)=>{ const a=u.a||{}; return 0.5*(a.torment||0)+0.2*(a.dexterity||0)-0.3*(a.spirit||0); };
  // Welcher Seite schaut der Schiri im Durchgang t der Runde r? Wechselt alle blickT Durchgaenge, Start je Runde aus dem Hash.
  const scSabBlick=(schiri,r,t)=>(Math.floor(t/SC_SAB.blickT)+(cypherHash(schiri.id,41+r*5)%2))%2;
  // Plan einer Runde: Sabotage-Versuche je Seite, Wuerfe des Publikums, Gunst-Faktoren je Durchgang. `ctx` = Schiri-Zustand des Spiels ({schiri,st,prot}) oder null ohne Schalter.
  function showcaseSabotagePlan(r,akt,rollen,N,ctx){
    const fak=[Array(N).fill(1),Array(N).fill(1)], versuche=[null,null], wuerfe=[];
    if(akt[0]&&akt[1]){
      for(const s of [0,1]){
        const hel=rollen[s].filter(x=>x.rolle==="helfer").map(x=>x.u);
        if(!hel.length)continue;
        const sab=hel.reduce((b,u)=>(scSabNeigung(u)>scSabNeigung(b)||(scSabNeigung(u)===scSabNeigung(b)&&u.id<b.id))?u:b,hel[0]);
        const p=SC_SAB.pMax/(1+Math.exp(-(scSabNeigung(sab)-25)/10));
        if(scSabH(sab.id,53+r*11)>=p)continue;
        const opfer=akt[1-s], tMax=N-SC_SAB.wirkT*2-1, t0=Math.min(SC_SAB.tStart+cypherHash(sab.id,59+r*3)%SC_SAB.tSpanne,Math.max(SC_SAB.anlaufT,tMax));
        const winde=SC_ANSCHLUSS_WINDE[1-s];
        const v={seite:s,saboteur:sab,opfer,t0,art:"sandsack",winde,wirkT:SC_SAB.wirkT,entscheidung:null,gesehen:false,sicht:0,schiri:null,text:null,strafe:0,zeitstrafeS:0};
        for(let t=t0;t<Math.min(N,t0+SC_SAB.wirkT);t++)fak[1-s][t]*=(1-SC_SAB.malus);
        if(ctx){
          const sch=ctx.schiri; v.schiri=sch;
          const sicht=[t0-2,t0-1,t0].reduce((a,t)=>a+(scSabBlick(sch,r,t)===(1-s)?1:0),0)/3;
          v.sicht=sicht;
          const kp=(typeof kontaktProfil==="function")?kontaktProfil({},(typeof persOf!=="undefined"&&persOf[sab.n])||null):{};
          const e={art:"sabotage",disziplinId:"showcase",zeitS:r*100+t0,aktor:{id:String(sab.id),name:sab.n,persoenlichkeit:kp.key||kp.pers||"duellant",disziplin:kp.di},ziel:{id:String(opfer.id),name:opfer.n},
            abstandM:SC_SAB.standM,inRechnung:true,imBild:true,haerte:SC_SAB.haerte,beziehung:0,schiriAbstandM:Math.hypot(SC_SAB.schiriPos.x-winde[0],SC_SAB.schiriPos.y-winde[1]),sicht,bestechung:0,zeitstrafeS:0};
          const res=scSchiriBewerte(sch,ctx.st,ctx.prot,e,ctx.saat);
          v.entscheidung=res.entscheidung; v.text=res.anzeige?res.anzeige.text:null; v.gesehen=!!(res.anzeige&&res.anzeige.art==="schiri-pfiff"); v.symbol=res.anzeige?res.anzeige.symbol:null;
          if(v.gesehen){
            v.strafe=(SC_SAB.strafe[sch.typ]||0)*(SC_SAB.eskal[res.entscheidung]||1);
            for(let t=t0+1;t<Math.min(N,t0+1+SC_SAB.wirkT);t++)fak[s][t]*=(1-v.strafe);
          }
        }
        versuche[s]=v;
      }
      // Publikum wirft: nur auf eingebrochene Durchgaenge, vor Sabotage und Strafe gerechnet (die Basis des Acts)
      for(const s of [0,1]){
        const u=akt[s]; if(!u||!u.runden)continue;
        const pts=[]; for(let t=0;t<N;t++)pts.push(u.runden[t]?u.runden[t].punkte:0);
        const mw=pts.reduce((a,b)=>a+b,0)/Math.max(1,N); let n=0;
        for(let t=2;t<N&&n<SC_SAB.wurfMax;t++){
          if(!(pts[t]<SC_SAB.wurfSchwelle*mw))continue;
          if(scSabH(u.id,67+r*17+t)>=0.6)continue;
          const a=u.a||{}, art=(scSabH(u.id,79+r*5+t)<0.35||(a.charisma||0)>=70)?"unterhose":"tomate";
          fak[s][t]*=(1-SC_SAB.wurfMalus); wuerfe.push({seite:s,t,ziel:u,art,von:(cypherHash(u.id,71+r*3+t)%3)-1}); n++;
        }
      }
    }
    return {fak,versuche,wuerfe};
  }
  // Fester Anschluss der Winden (Meter): Seite des Opfers; gleiche Werte wie SC_ANSCHLUSS.winde in 46-07 (dort nur Anzeige).
  const SC_ANSCHLUSS_WINDE=Object.freeze([[6.2,7.9],[19.8,7.9]]);
  // Schiri-Zustand eines Spiels (in showcaseDoppelBauen angelegt): Wahl aus den beiden Figuren-Schiris, gleiche Saat fuer das ganze Spiel
  function showcaseSabotageSchiri(){
    if(!scSchiriAn())return null;
    const saat="showcase|"+TEILNEHMER.map(u=>u.id).join(",");
    const w=scSchiriWurf(saat,"schiri|showcase|"), schiri=SC_SCHIRI_FIGUREN[Math.min(SC_SCHIRI_FIGUREN.length-1,Math.floor(w*SC_SCHIRI_FIGUREN.length))];
    return {schiri,st:new Map(),prot:[],saat};
  }
