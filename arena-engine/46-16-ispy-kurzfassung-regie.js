  // <hash-aus> I-SPY KURZFASSUNG REGIE (27.12., docs/design/ispy-kurzfassung-27-12.md): stummer Mitschnitt der Schatzsuche mit derselben Saat
  // und reine Funktion "Drehbuch" (welche Zuege gezeigt werden, worauf die Kamera schaut, was auf der Tafel nach dem Schnitt steht).
  // Reine Anzeige: liest nur, was bauBuehne()/stepBuehne() ohnehin rechnen, kein rr(), kein Feld an Teilnehmern.

  // Silent run: baut dasselbe Spiel, laeuft es Tick fuer Tick (dieselbe Schrittweite wie das sichtbare) und haelt fest, was im BILD wann
  // passiert (isiFigurenStand, 46-15): Start und Ergebnis jedes Zuges, Schubser, Hallenwechsel und Stand. Danach ist alles wie vorher.
  function kfiMitschnitt(saatQa){
    const M=MOTOREN["i-spy"], art=BUEHNE_ART["i-spy"];
    if(!M||!art)return null;
    const saat=saatQa!==undefined?saatQa:gebuchteSaatFuerAktuelleDisziplin();
    const g=M.sichern();
    const v={seed, stumm, schnell:schnelldurchAktiv, floats:floats.slice(), halle:ISPY_HALLEN, blk:ispyAnzeigeBlock, layout:ISPY_VISUELLES_LAYOUT,
      raum:ISPY_RAUM_AKTIV, akte:ispyFallakte, kulisse:kulisseAktiv, plan:buehnePlan, vorf:buehneVorfaelle, soz:buehneSozListe,
      vm:buehneVmSzene, ruf:buehneRufSzene, verletzt:[...momentVerletzt], kontakt:kontaktLetzteMessung};
    try{
      stumm=true; schnelldurchAktiv=true;
      M.vorher(); M.bau(saat);
      if(!TEILNEHMER.length||!ispyIsoAktiv())return null;
      const zf=zeitFaktor(), dt=(1/60)/zf;
      const zuege=new Map(), enth=[], stoss=[], stossDa=new Set(), halle=[], proben=[];
      const summen=()=>[0,1].map(s=>TEILNEHMER.reduce((a,u)=>a+(u.side===s?u.summe||0:0),0));
      const zuvor=new Map(TEILNEHMER.map(u=>[u,u.aktuell]));
      let blk=ispyAnzeigeBlock, naechste=0, nach=0, ende=null, n=0;
      while(n<200000){
        stepBuehne(dt); n++;
        for(const u of TEILNEHMER)if(u.aktuell!==zuvor.get(u)){ zuvor.set(u,u.aktuell); enth.push({t:buehneT, id:u.id, d:u.aktuell, seiten:summen()}); }
        const orte=isiOrte(art);
        for(const o of isiFigurenStand(art,orte)){
          if(o.s.d<0)continue;
          const k=o.u.id+"|"+o.s.d;
          let e=zuege.get(k);
          if(!e){
            const fach=o.s.idx!=null&&orte.has(o.s.idx)?isiFach(orte.get(o.s.idx),o.u.side):null;
            e={id:o.u.id, d:o.s.d, start:buehneT, erg:null, idx:o.s.idx, fach:fach?{x:fach.x,y:fach.y}:null};
            zuege.set(k,e);
          }
          if(e.erg==null&&o.phase==="ergebnis")e.erg=buehneT;
          if(o.stoss&&o.stoss.S.rolle==="taeter"&&!stossDa.has(k)){
            stossDa.add(k);
            stoss.push({t:buehneT, a:o.u.id, b:o.stoss.gegner.u.id, d:o.s.d, ausgang:o.stoss.S.ausgang});
          }
        }
        if(ispyAnzeigeBlock!==blk){ blk=ispyAnzeigeBlock; halle.push({t:buehneT, blk}); }
        if(buehneT>=naechste-1e-9){ proben.push({t:buehneT, seiten:summen()}); naechste=buehneT+0.25/zf; }
        if(done){ if(ende==null)ende=buehneT; nach+=dt; if(nach*zf>9)break; }
      }
      if(ende==null)return null;
      const byId=new Map(TEILNEHMER.map(u=>[u.id,u]));
      const liste=[...zuege.values()].map(e=>{
        const r=byId.get(e.id).runden[e.d]||{};
        return Object.assign(e,{punkte:r.punkte||0, stufe:r.stufe||0, erfolg:r.ereignis===art.erfolgWort, typ:r.art||null, reaktion:!!r.reaktion});
      });
      const k=TEILNEHMER.filter(u=>u.side===0).length;
      const stand=summen();
      return {k, dehnung:zf, ende, proben, enth, zuege:liste, stoss, halle, hallen:bnBloecke(art), zuegeJeHalle:bnBlockN(art), teiln:TEILNEHMER.length,
        zyklus:ispyVizZyklus(art)*zf,
        laeufer:TEILNEHMER.map(u=>({id:u.id, n:u.n, seite:u.side, eig:u.eig||0, summe:u.summe||0})),
        teams:[0,1].map(s=>(VEREIN[s]&&(VEREIN[s].kurz||VEREIN[s].name))||(s?"Gast":"Heim")),
        stand, sieger:stand[0]>stand[1]?0:stand[1]>stand[0]?1:null};
    } finally {
      M.zurueck(g);
      stumm=v.stumm; schnelldurchAktiv=v.schnell;
      floats.length=0; for(const f of v.floats)floats.push(f);
      seed=v.seed; ISPY_HALLEN=v.halle; ispyAnzeigeBlock=v.blk; ISPY_VISUELLES_LAYOUT=v.layout; ISPY_RAUM_AKTIV=v.raum; ispyFallakte=v.akte;
      kulisseAktiv=v.kulisse; buehnePlan=v.plan; buehneVorfaelle=v.vorf; buehneSozListe=v.soz; buehneVmSzene=v.vm; buehneRufSzene=v.ruf;
      momentVerletzt.clear(); for(const x of v.verletzt)momentVerletzt.add(x);
      kontaktLetzteMessung=v.kontakt;
    }
  }

  // KI-REIN-ANFANG (reine Funktionen, tests/ispy-kurzfassung-regie.test.ts loest diesen Block heraus)
  // Zielzeit in Zuschauersekunden: kleine Spiele sind kurz, der Film darf nie laenger als drei Viertel des ganzen Spiels sein.
  const kfiZiel=(k,voll)=>Math.min(k<=2?68:k<=4?100:128, Math.round(voll*0.75));
  const kfiRund=(v)=>Math.round(v*1000)/1000;
  const kfiHash=(s)=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(16).padStart(8,"0"); };
  // Wer gerade vorn ist: 0, 1 oder null (gleich)
  const kfiVorn=(st)=>st[0]>st[1]?0:st[1]>st[0]?1:null;
  // Stand zur Zeit t aus den Enthuellungen
  function kfiStand(ms,t){ let s=[0,0]; for(const e of ms.enth){ if(e.t>t+1e-9)break; s=e.seiten; } return s; }
  // Punkte einer Figur aus den bis t enthuellten Zuegen
  function kfiSumme(ms,id,t){
    const bis=new Set(ms.enth.filter(e=>e.id===id&&e.t<=t+1e-9).map(e=>e.d));
    return ms.zuege.reduce((a,e)=>a+(e.id===id&&bis.has(e.d)?e.punkte:0),0);
  }
  // Halle und Zug (lokal, ab 1) zur Zeit t
  function kfiZug(ms,t){
    let d=0; for(const e of ms.enth){ if(e.t>t+1e-9)break; if(e.d>d)d=e.d; }
    return {halle:Math.floor(d/ms.zuegeJeHalle)+1, zug:(d%ms.zuegeJeHalle)+1};
  }
  // Fuehrungswechsel: die Fuehrung geht auf die andere Seite UEBER und haelt mindestens 8 Zuschauersekunden (oder bis zum Schluss).
  function kfiWechsel(ms){
    const roh=[]; let letzte=null;
    for(const e of ms.enth){
      const f=kfiVorn(e.seiten); if(f===null)continue;
      if(letzte!==null&&f!==letzte)roh.push({t:e.t, f, id:e.id, d:e.d, seiten:e.seiten});
      letzte=f;
    }
    return roh.filter((w,i)=>{ const n=roh[i+1]; return !n||(n.t-w.t)*ms.dehnung>=8; });
  }
  // Alle sehenswerten Ereignisse (Zeit = wann man es im Bild sieht, in Zuschauersekunden)
  function kfiEreignisse(ms){
    const Z=ms.dehnung, wer=(id)=>{ const u=ms.laeufer.find(x=>x.id===id); return u?{id, n:u.n, seite:u.seite}:null; };
    const zug=new Map(ms.zuege.map(e=>[e.id+"|"+e.d,e]));
    const aus=[];
    for(const e of ms.zuege){
      if(e.erg==null)continue;
      if(e.erfolg&&e.stufe>=2)aus.push({typ:e.stufe>=3?"tresor":"akte", v:e.erg*Z, start:e.start*Z, a:wer(e.id), b:null, punkte:e.punkte, gewicht:e.stufe>=3?8:3.5, zug:e});
      else if(e.reaktion&&e.idx!=null)aus.push({typ:"reaktion", v:e.erg*Z, start:e.start*Z, a:wer(e.id), b:null, punkte:e.punkte, gewicht:3, zug:e});
    }
    for(const s of ms.stoss){
      const g={treffer:7, foul:6.5, ausgewichen:2.5, abgeprallt:2, haenger:1.5}[s.ausgang]; if(!g)continue;
      aus.push({typ:s.ausgang, v:s.t*Z, start:s.t*Z, a:wer(s.a), b:wer(s.b), punkte:0, gewicht:g, zug:zug.get(s.a+"|"+s.d), zugB:zug.get(s.b+"|"+s.d)});
    }
    for(const w of kfiWechsel(ms)){
      const e=zug.get(w.id+"|"+w.d); if(!e)continue;
      const bild=(e.erg!=null?e.erg:w.t)*Z;
      aus.push({typ:"fuehrung", v:bild, start:e.start*Z, a:wer(w.id), b:null, team:w.f, punkte:e.punkte, vorsprung:Math.abs(w.seiten[0]-w.seiten[1]), gewicht:9, zug:e});
    }
    // Spaetes zaehlt mehr
    const halb=ms.ende*Z/2;
    for(const x of aus)if(x.v>halb)x.gewicht+=1.5;
    return aus.sort((a,b)=>a.v-b.v);
  }
  // Fenster um ein Ereignis (Zuschauersekunden): mindestens 10 s (ruhiger Schnitt), der Akteur ist vom Hinlaufen bis zum Ergebnis zu sehen
  function kfiFenster(x){
    let von, bis;
    if(x.typ==="tresor"){ von=Math.max(x.start-1, x.v-9); bis=x.v+3.5; }
    else if(x.typ==="akte"){ von=x.v-6; bis=x.v+3; }
    else if(x.typ==="fuehrung"){ von=x.v-7; bis=x.v+4; }
    else if(x.typ==="reaktion"){ von=x.start-2; bis=x.v+2.5; }
    else { von=x.v-5; bis=x.v+3.5; }
    if(bis-von<10)von=bis-10;
    return {von,bis};
  }
  // Auswahl: immer das beste noch offene Ereignis -- nach Gewicht, mit Zuschlag fuer Abstand zu schon gewaehlten Szenen (so verteilt sich der
  // Film ueber das Spiel). Nahe Fenster werden zu einem, je Art begrenzt, bis das Budget verbraucht ist. Was in einer Szene liegt, gehoert dazu.
  function kfiAuswahl(ms,E,ab,bisMax,budget){
    const szenen=[], zahl={}, grenze={tresor:3, fuehrung:3, treffer:3, foul:1, ausgewichen:0, abgeprallt:0, haenger:0, akte:3, reaktion:1};   // 0 = traegt keine eigene Szene
    let frei=budget, offen=E.filter(x=>x.v>=ab&&x.v<=bisMax-1);
    const abstand=(x)=>szenen.length?Math.min(...szenen.map(s=>x.v<s.von?s.von-x.v:x.v>s.bis?x.v-s.bis:0)):Math.min(x.v-ab,bisMax-x.v);
    while(offen.length&&frei>4){
      for(const s of szenen){ const drin=offen.filter(x=>x.v>=s.von+1&&x.v<=s.bis-1); if(drin.length){ s.ereignisse.push(...drin); offen=offen.filter(x=>!drin.includes(x)); } }
      let x=null, punkte=-1;
      for(const q of offen){ const w=q.gewicht+Math.min(60,abstand(q))/8; if(w>punkte){ punkte=w; x=q; } }
      if(!x)break;
      offen=offen.filter(q=>q!==x);
      if((zahl[x.typ]||0)>=grenze[x.typ])continue;
      const f=kfiFenster(x); f.von=Math.max(ab,f.von); f.bis=Math.min(bisMax,Math.max(f.bis,f.von+10));
      if(f.bis-f.von<8)continue;
      const nah=szenen.filter(s=>f.von<s.bis+5&&f.bis>s.von-5);
      if(nah.length){
        if(nah.length>1)continue;
        const s=nah[0], von=Math.min(s.von,f.von), bis=Math.max(s.bis,f.bis), mehr=(bis-von)-(s.bis-s.von);
        if(bis-von>20||mehr>frei+2)continue;
        frei-=mehr; s.von=von; s.bis=bis; s.ereignisse.push(x);
      } else {
        const L=f.bis-f.von; if(L>frei+2)continue;
        frei-=L; szenen.push({von:f.von, bis:f.bis, ereignisse:[x], haupt:x});
      }
      zahl[x.typ]=(zahl[x.typ]||0)+1;
    }
    // Was in einer Szene liegt, aber nicht gewaehlt wurde, gehoert zu ihr (Kamera und Gespraech kennen es)
    for(const s of szenen){ const drin=offen.filter(x=>x.v>=s.von+1&&x.v<=s.bis-1); s.ereignisse.push(...drin); offen=offen.filter(x=>!drin.includes(x)); }
    return szenen.sort((a,b)=>a.von-b.von);
  }
  // Worauf die Kamera wann schaut: je Ereignis Akteur (und Ziel); davor und dazwischen beim ersten bzw. naechsten
  function kfiFokus(ereignisse,von){
    const L=ereignisse.slice().sort((a,b)=>a.v-b.v), aus=[];
    let bisher=0;
    for(const x of L){
      const rel=x.v-von, bis=rel+2.2;
      if(bis<=bisher)continue;
      aus.push({ab:kfiRund(bisher), bis:kfiRund(bis), ids:[x.a&&x.a.id,x.b&&x.b.id].filter(i=>i!=null)});
      bisher=bis;
    }
    return aus;
  }
  function kfiDrehbuch(ms){
    if(!ms||!ms.enth||!ms.enth.length)return null;
    const Z=ms.dehnung, voll=ms.ende*Z, ziel=kfiZiel(ms.k,voll), A=ms.k<=2?13:15, F=ms.k<=2?12:15;
    const E=kfiEreignisse(ms), endeV=voll;
    if(endeV<A+F+10)return null;
    const wer=(u)=>({id:u.id, n:u.n, seite:u.seite});
    const best=(L)=>L.slice().sort((a,b)=>b.eig-a.eig||a.id-b.id)[0];
    const oben=best(ms.laeufer), andere=best(ms.laeufer.filter(u=>u.seite!==oben.seite));
    const haupt={favorit:wer(oben), gegner:wer(andere||oben)};
    const mitte=kfiAuswahl(ms,E,A,endeV-F,ziel-A-F);
    // Auftakt: die ersten Zuege, Kamera auf die ganze Halle
    const roh=[{art:"auftakt", von:0, bis:A, ereignisse:E.filter(x=>x.v<A-1)}]
      .concat(mitte.map(s=>({art:s.haupt.typ, von:s.von, bis:s.bis, ereignisse:s.ereignisse, haupt:s.haupt})));
    // Finale: die letzten Sekunden. Kamera auf den besten Sucher bzw. auf den letzten grossen Fund
    const mvp=ms.laeufer.slice().sort((a,b)=>b.summe-a.summe||a.id-b.id)[0];
    roh.push({art:"finale", von:endeV-F, bis:endeV, ereignisse:E.filter(x=>x.v>=endeV-F)});
    // Anschliessende Szenen ohne nennenswerte Luecke: kein Schnitt, die erste laeuft bis zur naechsten
    for(let i=0;i+1<roh.length;i++)if(roh[i+1].von-roh[i].bis<1.5)roh[i].bis=roh[i+1].von;
    let vorher=0;
    const szenen=roh.filter(s=>s.bis-s.von>2).map((s,i,alle)=>{
      const von=s.von/Z, bis=s.bis/Z, stand=kfiStand(ms,von), Zg=kfiZug(ms,von);
      const ereignisse=s.ereignisse.slice().sort((a,b)=>a.v-b.v).map(x=>({typ:x.typ, rel:kfiRund(x.v-s.von), a:x.a, b:x.b, team:x.team, punkte:x.punkte, vorsprung:x.vorsprung}));
      const h=s.haupt||s.ereignisse[s.ereignisse.length-1];
      let akteur=h&&h.a||null, zielWer=h&&h.b||null, fokus=kfiFokus(s.ereignisse,s.von), weit=false;
      if(s.art==="auftakt"){ akteur=haupt.favorit; zielWer=haupt.gegner; fokus=[]; weit=true; }
      if(s.art==="finale"){
        // Die letzten 8 s auf den bisher Besten (nichts vorwegnehmen), nach dem Schluss wieder die ganze Halle
        const L=s.bis-s.von, bisher=ms.laeufer.map(u=>({u,p:kfiSumme(ms,u.id,(s.bis-7)/Z)})).sort((a,b)=>b.p-a.p||a.u.id-b.u.id)[0].u;
        akteur=wer(bisher); zielWer=null;
        fokus=fokus.filter(f=>f.ab<L-8).map(f=>Object.assign({},f,{bis:Math.min(f.bis,L-8)}));
        fokus.push({ab:fokus.length?fokus[fokus.length-1].bis:0, bis:kfiRund(L+1.5), ids:[bisher.id]}, {ab:kfiRund(L+1.5), bis:999, ids:[]});
      }
      // Seit der letzten Szene passiert (fuer die Tafel nach dem Schnitt)
      const lueckeE=E.filter(x=>x.v>vorher&&x.v<=s.von), neu=kfiStand(ms,von), alt=kfiStand(ms,vorher/Z);
      const gross=lueckeE.filter(x=>x.typ==="tresor").sort((a,b)=>b.punkte-a.punkte)[0]||lueckeE.filter(x=>x.typ==="fuehrung").pop();
      const seit=[ms.teams[0]+" +"+(neu[0]-alt[0])+", "+ms.teams[1]+" +"+(neu[1]-alt[1])];
      if(gross)seit.push(gross.typ==="tresor"?gross.a.n+" knackt den Tresor":gross.a.n+" bringt die Führung");
      vorher=s.bis;
      return {nr:i+1, art:s.art, von:kfiRund(von), bis:kfiRund(bis), dauer:kfiRund(s.bis-s.von), weit, akteur, ziel:zielWer, fokus, ereignisse,
        standVorher:stand, standNachher:kfiStand(ms,bis), halle:Zg.halle,
        tafel:i===0?null:{halle:Zg.halle, zug:Zg.zug, hallen:ms.hallen, zuege:ms.zuegeJeHalle, seit},
        grund:i===0?"Der Start":s.art==="finale"?"Die letzten Züge":({tresor:"Tresor geknackt", akte:"Akte geknackt", fuehrung:"Die Führung wechselt", treffer:"Ein Schubser trifft", foul:"Ein Foul",
          ausgewichen:"Ausgewichen", abgeprallt:"Abgeprallt", haenger:"Gerangel", reaktion:"Einer reagiert auf den Gegner"}[s.art]||"")};
    });
    const dauer=szenen.reduce((a,s)=>a+s.dauer,0);
    return {kennung:kfiHash(JSON.stringify([ms.stand,ms.laeufer.map(u=>u.n),ms.zuege.length])), k:ms.k, dehnung:Z, dauer:kfiRund(dauer), voll:kfiRund(voll),
      haupt, mvp:wer(mvp), sieger:ms.sieger, stand:ms.stand, teams:ms.teams, szenen};
  }
  // KI-REIN-ENDE
  // </hash-aus>
