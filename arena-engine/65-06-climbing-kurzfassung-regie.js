  // <hash-aus> CLIMBING KURZFASSUNG REGIE (26.12., docs/design/climbing-kurzfassung-26-12.md Abschnitt 1 und 2): Mitschnitt + Drehbuch der Bestof-Fassung.
  // REINE ANZEIGE: der Mitschnitt ist ein stummer Zweitlauf mit der Saat des sichtbaren Spiels, danach wird jeder Zustand zurueckgestellt; das Drehbuch ist
  // eine reine Funktion ueber dessen JSON (kein rr(), keine Uhr, kein localStorage, kein eigenes Team). Zwei Zuschauer desselben Spiels bekommen dasselbe Drehbuch.

  // Der Mitschnitt (null, wenn nicht das Canyon-Format). `saatQa` nur fuer Gegenproben mit anderer Saat.
  function kfMitschnitt(saatQa){
    const M=MOTOREN.climbing;
    const vorSeed=seed, vorStumm=stumm, vorFloats=floats.slice(), vorMessung=canyonLetzteMessung, vorKontakt=kontaktLetzteMessung;
    // Genau die Saat, mit der das sichtbare Spiel gebaut wurde (51-01 build() merkt sie in bahnAktuelleSaat).
    const saat=saatQa!==undefined?saatQa:(disc==="climbing"?bahnAktuelleSaat:(echterKader&&echterKader.seedByDisciplineId?echterKader.seedByDisciplineId.climbing:undefined));
    const g=M.sichern();
    try{
      M.vorher(); M.bau(saat);
      if(!bahnCanyonAktiv||!CANYON)return null;
      stumm=true;
      const r3=(v)=>Math.round(v*1000)/1000;
      const proben=[];
      const probe=()=>{
        const l={};
        for(const u of LAEUFER){
          const K=CANYON.K.get(u.id), s=K.pfad[Math.min(K.si,K.pfad.length-1)];
          l[u.id]=[r3(K.ziel!=null?1:(u.hoch||0)), K.zustand, r3(K.res), s.gs||0, Math.round(K.x), Math.round(K.y), Math.round(ciMeter(canyonBildOrt(K).y))];   // zuletzt: Hoehe in Metern wie am Namensschild
        }
        proben.push({t:r3(rennT), seiten:bahnTeamstand().seiten.map(r3), rang:bahnRangliste().reihe.map(u=>u.id), l});
      };
      probe();
      let naechste=0.25, guard=0;
      while(!done&&rennT<bahnMaxT()&&guard<60000){
        stepSpurt(1/60); guard++;
        if(rennT>=naechste-1e-6&&!done){ probe(); naechste+=0.25; }
      }
      probe();
      const reihe=bahnRangliste().reihe, stand=bahnTeamstand().seiten.map(r3), k=LAEUFER.filter(u=>u.seite===0).length;
      return {k, modus:wertungsModusVon("climbing")==="solo"?"solo":"team", dehnung:CANYON_ZEIT_DEHNUNG, proben,
        ereignisse:CANYON.ereignisse.map(e=>({t:r3(e.t), typ:e.typ, id:e.id, seite:e.seite, m:e.m, text:e.text})),
        laeufer:LAEUFER.map(u=>({id:u.id, n:u.n, seite:u.seite, eig:r3(u.eig), ziel:u.fertig==null?null:r3(u.fertig),
          rang:reihe.findIndex(x=>x.id===u.id)+1})),
        stand, sieger:stand[0]>stand[1]?0:stand[1]>stand[0]?1:null, ende:r3(rennT)};
    } finally {
      stumm=vorStumm;
      M.zurueck(g);
      floats.length=0; for(const f of vorFloats)floats.push(f);
      seed=vorSeed; canyonLetzteMessung=vorMessung; kontaktLetzteMessung=vorKontakt;
    }
  }

  // KF-REIN-ANFANG (reine Funktionen, tests/climbing-kurzfassung-regie.test.ts loest diesen Block heraus)
  function kfZiel(k){ return k<=2?120:k<=4?130:140; }
  function kfHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(16).padStart(8,"0"); }
  const kfRund=(v,n)=>{ const f=Math.pow(10,n==null?2:n); return Math.round(v*f)/f; };
  // Nachschlagewerk eines Mitschnitts: Probe zur Zeit, Rangplatz, Fuehrung.
  function kfLage(ms){
    const P=ms.proben, L=new Map(ms.laeufer.map(u=>[u.id,u]));
    const idx=(t)=>{ let a=0, b=P.length-1; while(a<b){ const c=(a+b+1)>>1; if(P[c].t<=t+1e-9)a=c; else b=c-1; } return a; };
    const bei=(t)=>P[idx(t)];
    const platz=(p,id)=>p.rang.indexOf(id);
    const fuehrung=(p)=>p.seiten[0]>p.seiten[1]?0:p.seiten[1]>p.seiten[0]?1:null;
    const anteil=(p,id)=>p.l[id]?p.l[id][0]:0;
    const name=(id)=>L.has(id)?L.get(id).n:"?";
    const wer=(id)=>L.has(id)?{id, n:L.get(id).n, seite:L.get(id).seite}:null;
    return {P,L,idx,bei,platz,fuehrung,anteil,name,wer,Z:ms.dehnung};
  }
  // R3: Wenden. Eine Fuehrung zaehlt, wenn sie >= 8 s (Zuschauerzeit) haelt; Unentschieden beendet keine Fuehrung. Die letzte Uebernahme des Siegers zaehlt immer.
  function kfWenden(ms){
    const g=kfLage(ms), roh=[];
    for(const p of g.P){
      const f=g.fuehrung(p); if(f===null)continue;
      if(!roh.length||roh[roh.length-1].f!==f)roh.push({f,t:p.t});
    }
    if(roh.length<2)return [];
    const fertig=ms.ende;
    const stabil=roh.filter((s,i)=>i===roh.length-1||(roh[i+1].t-s.t)*g.Z>=8);
    const wenden=[];
    for(let i=1;i<stabil.length;i++)if(stabil[i].f!==stabil[i-1].f)wenden.push({t:stabil[i].t, f:stabil[i].f});
    const letzte=roh[roh.length-1];
    if(ms.sieger!==null&&letzte.f===ms.sieger&&!wenden.some(w=>w.t===letzte.t)){
      // Kurz vorher gefuehrt hat die Gegenseite (sonst waere es keine Uebernahme).
      const alt=wenden.filter(w=>w.f===ms.sieger&&w.t<letzte.t).pop();
      if(!alt||roh.some(s=>s.f!==ms.sieger&&s.t>alt.t&&s.t<letzte.t))wenden.push({t:letzte.t, f:letzte.f});
    }
    const fest=kfBisFest(ms);
    return wenden.filter(w=>w.t<=fertig&&w.t<fest).sort((a,b)=>a.t-b.t);
  }
  // Paare, deren Reihenfolge an der Wende gekippt ist: gewinner (neue Fuehrung) stand vorher hinter verlierer und jetzt davor.
  function kfKipper(ms,w){
    const g=kfLage(ms), i=g.idx(w.t), davor=g.P[Math.max(0,i-1)], jetzt=g.P[i], paare=[];
    for(const a of ms.laeufer)for(const b of ms.laeufer){
      if(a.seite!==w.f||b.seite===w.f)continue;
      if(g.platz(davor,a.id)>g.platz(davor,b.id)&&g.platz(jetzt,a.id)<g.platz(jetzt,b.id))paare.push({gewinner:a.id, verlierer:b.id});
    }
    return paare;
  }
  // Fuehrungswechsel eines Paares (nur Reihenfolgen, die >= 2 s halten).
  function kfPaarWechsel(ms,a,b){
    const g=kfLage(ms); let stand=0, kand=0, seit=0, n=0;
    for(const p of g.P){
      if(!g.anteil(p,a)&&!g.anteil(p,b))continue;
      const f=g.platz(p,a)<g.platz(p,b)?1:-1;
      if(f!==kand){ kand=f; seit=p.t; }
      if(kand!==stand&&(p.t-seit)*g.Z>=2){ if(stand)n++; stand=kand; }
    }
    return n;
  }
  // R2: zwei Hauptfiguren, je Team eine.
  function kfHaupt(ms,wenden){
    const g=kfLage(ms), A=ms.laeufer.filter(u=>u.seite===0), B=ms.laeufer.filter(u=>u.seite===1);
    const bester=(L)=>L.slice().sort((x,y)=>y.eig-x.eig||x.id-y.id)[0];
    const bA=A.length?bester(A).id:-1, bB=B.length?bester(B).id:-1;
    const lw=wenden.length?kfKipper(ms,wenden[wenden.length-1]):[];
    // Das Finale (fruehere Glocke des Paars) soll nie nach dem sicheren Sieg liegen; gibt es kein solches Paar, gelten alle.
    const fest=kfSiegFest(ms), vorher=(a,b)=>!fest||Math.min(a.ziel==null?Infinity:a.ziel,b.ziel==null?Infinity:b.ziel)<=fest.t+1e-3;
    const irgendeins=A.some(a=>B.some(b=>vorher(a,b)));
    let best=null;
    for(const a of A)for(const b of B){
      if(irgendeins&&!vorher(a,b))continue;
      let s=3*kfPaarWechsel(ms,a.id,b.id);
      if(a.ziel!=null&&b.ziel!=null&&Math.abs(a.ziel-b.ziel)*g.Z<6)s+=4;
      if(lw.some(p=>[p.gewinner,p.verlierer].includes(a.id)||[p.gewinner,p.verlierer].includes(b.id)))s+=3;
      if(a.id===bA)s+=2; if(b.id===bB)s+=2;
      const key=[Math.min(a.id,b.id),Math.max(a.id,b.id)];
      if(!best||s>best.s||(s===best.s&&(key[0]<best.key[0]||(key[0]===best.key[0]&&key[1]<best.key[1]))))best={s,key,a,b};
    }
    if(!best)return null;
    const [x,y]=[best.a,best.b], fav=(x.eig>y.eig||(x.eig===y.eig&&x.id<y.id))?x:y, geg=fav===x?y:x;
    return {favorit:g.wer(fav.id), gegner:g.wer(geg.id)};
  }
  // R4: die letzte Ursache einer Wende in den 14 s davor (Verlierer: Panne/Rast/Wegwechsel, Gewinner: Rangeln/Ueberholen/Hilfe).
  function kfUrsache(ms,w,haupt){
    const g=kfLage(ms), paare=kfKipper(ms,w);
    const H=haupt?[haupt.favorit.id,haupt.gegner.id]:[];
    const panne=["sturz","rutsch","fehlgriff","wackel","rast","umplan"];
    const passt=(e,p)=>(panne.includes(e.typ)&&e.id===p.verlierer)
      ||((e.typ==="rangel"||e.typ==="ueberholt")&&e.id===p.gewinner)
      ||((e.typ==="zieht"||e.typ==="schiebt")&&(e.m===p.gewinner||e.id===p.gewinner));
    let best=null;
    for(const e of ms.ereignisse){
      if(e.t>w.t+1e-9||(w.t-e.t)*g.Z>14)continue;
      for(const p of paare){
        if(!passt(e,p))continue;
        const h=(H.includes(p.gewinner)?1:0)+(H.includes(p.verlierer)?1:0);
        if(!best||e.t>best.e.t||(e.t===best.e.t&&h>best.h))best={e,p,h};
      }
    }
    const beste=paare.slice().sort((a,b)=>(H.includes(b.gewinner)+H.includes(b.verlierer))-(H.includes(a.gewinner)+H.includes(a.verlierer))
      ||g.platz(g.bei(w.t),a.gewinner)-g.platz(g.bei(w.t),b.gewinner))[0]||null;
    return {ereignis:best?best.e:null, paar:best?best.p:beste};
  }
  // Solo-Duelle: Duell i = i-ter Ankoemmling von Team 0 gegen i-ten von Team 1. Je Duell gewinnt die fruehere Glocke (bei gleicher Zeit der Rang).
  function kfDuelle(ms){
    const ein=(s)=>ms.laeufer.filter(u=>u.seite===s).map(u=>({id:u.id, seite:s, t:u.ziel==null?Infinity:u.ziel, rang:u.rang})).sort((x,y)=>x.t-y.t||x.rang-y.rang);
    const A=ein(0), B=ein(1), n=Math.min(A.length,B.length), aus=[];
    for(let i=0;i<n;i++)aus.push(A[i].t<B[i].t||(A[i].t===B[i].t&&A[i].rang<B[i].rang)?A[i]:B[i]);
    return {duelle:aus, ein};
  }
  // Der Stand aus den ENTSCHIEDENEN Duellen zur Zeit t (ein Duell zaehlt, sobald der Fruehere oben ist). Am Spielende zaehlen alle (dann nach Rang).
  function kfEntschieden(ms,t){
    const aus=[0,0], alle=t>=ms.ende-0.002;
    for(const v of kfDuelle(ms).duelle)if(alle||v.t<=t+0.002)aus[v.seite]++;
    return aus;
  }
  // R7: der Moment, in dem der Sieg feststeht (nur Solo-Duelle: genug Duelle fuer den Sieger entschieden).
  // Liefert {t, id, ansturm} oder null; ansturm = ids der Ankuenfte desselben Teams in den 4 s davor, der letzte mitgezaehlt.
  function kfSiegFest(ms){
    if(ms.modus!=="solo"||ms.sieger===null)return null;
    const {duelle,ein}=kfDuelle(ms), siege=duelle.filter(v=>v.t<Infinity&&v.seite===ms.sieger);
    const noetig=Math.floor(duelle.length/2)+1; if(siege.length<noetig)return null;
    const v=siege[noetig-1], ansturm=ein(ms.sieger).filter(u=>u.t<=v.t&&(v.t-u.t)*ms.dehnung<=4);
    return {t:v.t, id:v.id, ansturm:ansturm.map(u=>u.id)};
  }
  // Was nach dem sicheren Sieg noch kaeme, wird nicht gezeigt (nur der Schluss).
  const kfBisFest=(ms)=>{ const f=kfSiegFest(ms); return f?f.t-1e-3:Infinity; };
  // R6: Folge eines Ereignisses: hat sich binnen 8 s zwischen den Teams ein Platz gedreht, an dem der Akteur (bzw. der Gezogene) beteiligt ist?
  const KF_PANNE=["sturz","rutsch","fehlgriff","wackel","rast","umplan"];
  function kfFolge(ms,e){
    if(!["sturz","rutsch","fehlgriff","wackel","umplan","rangel","zieht","schiebt"].includes(e.typ))return null;
    const g=kfLage(ms), vor=g.P[Math.max(0,g.idx(e.t)-1)], bis=e.t+8/g.Z, panne=KF_PANNE.includes(e.typ);
    const ich=(e.typ==="zieht"||e.typ==="schiebt")&&e.m>=0?e.m:e.id, seite=g.L.get(ich).seite;
    for(let i=g.idx(e.t);i<g.P.length&&g.P[i].t<=bis;i++)for(const u of ms.laeufer){
      if(u.seite===seite)continue;
      const vorher=g.platz(vor,ich)<g.platz(vor,u.id), jetzt=g.platz(g.P[i],ich)<g.platz(g.P[i],u.id);
      if(panne&&vorher&&!jetzt)return {gewinner:u.id, verlierer:ich, t:g.P[i].t};
      if(!panne&&!vorher&&jetzt)return {gewinner:ich, verlierer:u.id, t:g.P[i].t};
    }
    return null;
  }
  // R1: genau eine Geschichte.
  function kfGeschichte(ms,haupt,wenden){
    const g=kfLage(ms), N=ms.laeufer.length;
    const summe=[0,1].map(s=>ms.laeufer.filter(u=>u.seite===s).reduce((a,u)=>a+u.eig,0));
    const sieger=ms.sieger, erster=ms.laeufer.find(u=>u.rang===1);
    if(sieger!==null&&summe[sieger]<=summe[1-sieger]*0.92)return "sensation";
    if(erster){
      const eigPlatz=ms.laeufer.slice().sort((a,b)=>b.eig-a.eig||a.id-b.id).findIndex(u=>u.id===erster.id);
      if(N>2&&eigPlatz>=Math.ceil(N/2))return "sensation";
    }
    if(erster&&erster.ziel!=null){
      const halb=erster.ziel/2;
      if(sieger!==null&&g.P.some(p=>p.t>halb&&p.t<=ms.ende&&g.fuehrung(p)===1-sieger))return "aufholjagd";
      if(g.platz(g.bei(halb),erster.id)>=(ms.k<=2?2:4))return "aufholjagd";
    }
    if(wenden.length){
      const u=kfUrsache(ms,wenden[wenden.length-1],haupt).ereignis;
      if(u&&(u.typ==="sturz"||u.typ==="rutsch"))return "drama";
    }
    if(haupt){
      const a=ms.laeufer.find(u=>u.id===haupt.favorit.id), b=ms.laeufer.find(u=>u.id===haupt.gegner.id);
      if(kfPaarWechsel(ms,a.id,b.id)>=2||(a.ziel!=null&&b.ziel!=null&&Math.abs(a.ziel-b.ziel)*g.Z<6))return "duell";
    }
    return "machtprobe";
  }
  // Ein Satz je Ereignis (ohne "Seil" im Solo-Modus: dort gibt es keine Seilschaft; keine Fuerwoerter, der Kader ist gemischt).
  // Der Technikweg im Canyon quert oben auf dem Dachrand (Motor-x unter 1250): im Bild keine Haengebruecke
  function kfAmDachrand(ms,e){ const l=kfLage(ms).bei(e.t).l[e.id]; return !!l&&l.length>=6&&l[3]===0&&l[4]<1250; }
  function kfSatz(ms,e){
    const g=kfLage(ms), a=g.name(e.id), b=e.m>=0?g.name(e.m):"", solo=ms.modus==="solo";
    switch(e.typ){
      case "sturz": return solo?a+" stürzt am Dach und fängt sich":a+" stürzt am Dach ins Seil";
      case "rutsch": return solo?a+" rutscht an der Lippe ab und fängt sich":a+" rutscht an der Lippe ab und hängt im Seil";
      case "rangel": return b?a+" setzt sich im Gerangel gegen "+b+" durch":a+" gewinnt ein Gerangel";
      case "ueberholt": return b?a+" hangelt außen an "+b+" vorbei":a+" hangelt außen vorbei";
      case "zieht": return solo?a+" zieht "+b+" hoch":a+" zieht "+b+" am Seil hoch";
      case "schiebt": return a+" schiebt "+b+" an";
      case "wackel": return kfAmDachrand(ms,e)?a+" wankt oben am Dachrand":solo?a+" wankt auf der Hängebrücke":a+" wankt auf der Seilbrücke";
      case "lippe": return a+" zieht über die Lippe";
      case "umplan": return a+" wechselt den Weg";
      case "fehlgriff": return a+" greift daneben und verliert Zeit";
      case "rast": return a+" schüttelt am Rastpunkt aus";
      case "bestleistung": return a+" übernimmt die Spitze";
      case "duellstand": return "Zwischenstand im Duell der Hauptfiguren: "+a+" liegt vor "+b;
      case "duell": return a+" zieht im direkten Duell an "+b+" vorbei";
      default: return a+" ist in Aktion";
    }
  }
  const kfStandText=(s)=>String(s[0]).replace(".",",")+" : "+String(s[1]).replace(".",",");
  // R6: Punkte der Kuer-Kandidaten (Grundwert ohne Boni). Fremdes Team ueberholt nur, wenn der Ueberholte dem anderen Team gehoert.
  // Beruehren sich zwei Figuren in einem Ereignis, zaehlt es nur bei echter Naehe (hoechstens 150 Welt-Einheiten, gut eine Figurenbreite): ein Hochziehen
  // ueber die halbe Wand ist kein Bild. Hochziehen und Anschieben gehoeren zur Seilschaft, im Solo-Duell gibt es sie im Bild nicht.
  function kfNah(ms,e){
    if(!(e.m>=0))return true;
    const g=kfLage(ms), l=g.bei(e.t).l, a=l[e.id], b=l[e.m];
    return !a||!b||a.length<6||Math.hypot(a[4]-b[4],a[5]-b[5])<=150;
  }
  // Bild = Wertung: wer als "vorn" gezeigt wird, darf im Bild nicht dahinter stehen (die Route laeuft nach rechts; die Rangliste misst den Anteil am
  // eigenen Weg, bei verschieden langen Wegen kann beides kurz auseinanderlaufen).
  function kfSichtbarVorn(p,vorn,hinten){ const a=p.l[vorn], b=p.l[hinten]; return !a||!b||a.length<6||a[3]===b[3]&&a[4]>=b[4]-20; }
  function kfPunkte(ms,e){
    if((e.typ==="zieht"||e.typ==="schiebt")&&ms.modus==="solo"||!kfNah(ms,e))return 0;
    if(e.typ==="ueberholt"){
      const o=ms.laeufer.find(u=>u.id===e.m), a=ms.laeufer.find(u=>u.id===e.id);
      return o&&a&&o.seite!==a.seite?5:0;
    }
    return ({sturz:8,rutsch:7,rangel:7,zieht:5,wackel:4,lippe:4,umplan:4,fehlgriff:3,schiebt:3,duell:5,bestleistung:3})[e.typ]||0;
  }
  // Ein Fenster (noch in Sim-s). anlauf/reaktion sind Zuschauersekunden.
  function kfFenster(ms,art,aktion,ergebnis,anlauf,reaktion,extra){
    const Z=ms.dehnung;
    let von=Math.max(0,aktion-anlauf/Z), bis=Math.min(ms.ende,ergebnis+reaktion/Z);
    const max=art==="finale"?26:20, min=8;
    if((bis-von)*Z<min){ bis=Math.min(ms.ende,von+min/Z); von=Math.max(0,Math.min(von,bis-min/Z)); }
    if((bis-von)*Z>max){ von=bis-max/Z; }
    return Object.assign({art, arten:[art], von, bis, aktion, ergebnis, pflicht:false, typ:"", punkte:0, ereignis:null,
      akteur:null, ziel:null, reaktionAuf:null, beteiligt:[], gebiet:0, grund:""},extra||{});
  }
  const KF_ART_RANG={vorstellung:8, finale:7, entscheidung:6, glocke:5, wende:4, ursache:3, schluss:2, kuer:1};
  const KF_INHALT_RANG={wende:8, finale:7, entscheidung:6, ursache:5, glocke:4, kuer:3, vorstellung:2, schluss:1};
  // R8: Fenster, die sich ueberlappen oder weniger als 4 s auseinanderliegen, werden eine Szene.
  function kfVerschmelzen(liste,Z){
    const L=liste.map(s=>Object.assign({},s)).sort((a,b)=>a.von-b.von||a.bis-b.bis);
    const aus=[];
    for(const s of L){
      const v=aus[aus.length-1];
      if(!v||(s.von-v.bis)*Z>=4){ aus.push(s); continue; }
      const haupt=KF_INHALT_RANG[s.art]>KF_INHALT_RANG[v.art]||(s.art===v.art&&s.punkte>v.punkte)?s:v;
      const art=KF_ART_RANG[s.art]>KF_ART_RANG[v.art]?s.art:v.art;
      const neu=Object.assign({},haupt,{art, arten:[...new Set([...v.arten,...s.arten])], von:Math.min(v.von,s.von), bis:Math.max(v.bis,s.bis),
        ergebnis:Math.max(v.ergebnis,s.ergebnis), pflicht:v.pflicht||s.pflicht,
        beteiligt:[...new Set([...v.beteiligt,...s.beteiligt])],
        saetze:[...new Set([...(haupt===s?[...s.saetze||[s.grund],...v.saetze||[v.grund]]:[...v.saetze||[v.grund],...s.saetze||[s.grund]])].filter(Boolean))]});
      neu.grund=neu.saetze.slice(0,2).join(" ");
      aus[aus.length-1]=neu;
    }
    return aus;
  }
  const kfDauer=(L,Z)=>L.reduce((a,s)=>a+(s.bis-s.von)*Z,0);
  // Die Pflichtszenen (Vorstellung, Ursache/Wende, Entscheidung, Finale, Schluss). `eng`: 0 = Regelmass, 1 = auf Mindestmass gekuerzt (R3/R5).
  function kfPflicht(ms,haupt,wenden,eng){
    const g=kfLage(ms), Z=ms.dehnung, out=[];
    const anl=[4.5,4][eng], reak=[3.5,3][eng], reakF=[12.5,6][eng];   // reakF: nach der Glocke der Hauptfigur wird die Wette eingeloest (Gespraech)
    const H=[haupt.favorit.id,haupt.gegner.id];
    const gebietVon=(id,t)=>{ const p=g.bei(t); return p.l[id]?p.l[id][3]:0; };
    out.push(kfFenster(ms,"vorstellung",0,0,0,eng?10:16,{pflicht:true, akteur:haupt.favorit, ziel:haupt.gegner, beteiligt:H.slice(),
      grund:"Das Duell des Abends: "+haupt.favorit.n+" gegen "+haupt.gegner.n+"."}));
    // Ziel des Tagessiegers (Glocke); ohne Ziel zaehlt das Spielende.
    const erster=ms.laeufer.find(u=>u.rang===1), glocke=erster&&erster.ziel!=null?Math.min(erster.ziel,ms.ende):ms.ende;
    const vorn=ms.laeufer.filter(u=>H.includes(u.id)).sort((a,b)=>a.rang-b.rang)[0];
    // Die Hauptfigur, die zuerst oben ist, bekommt das Finale (Anlauf 12 s). War vorher schon jemand oben, ist das eine eigene kurze Szene (glocke).
    const finale=[], eigen=vorn&&vorn.ziel!=null&&vorn.ziel<=ms.ende?vorn:null, fT=eigen?eigen.ziel:ms.ende;
    if(erster&&(!eigen||eigen.id!==erster.id)&&glocke<fT-1e-6)finale.push(kfFenster(ms,"glocke",glocke,glocke,8,reak+4.5,{pflicht:true, typ:"glocke",
      akteur:g.wer(erster.id), beteiligt:[erster.id], gebiet:gebietVon(erster.id,glocke), grund:"Den ersten Buzzer des Tages drückt "+erster.n+"."}));
    finale.push(kfFenster(ms,"finale",fT,fT,12,reakF,{pflicht:true, typ:"finale", akteur:eigen?g.wer(eigen.id):haupt.favorit,
      ziel:g.wer(eigen&&eigen.id===H[0]?H[1]:H[0]), reaktionAuf:eigen?(eigen.id===H[0]?H[1]:H[0]):null, beteiligt:H.slice(), gebiet:gebietVon(eigen?eigen.id:H[0],fT),
      grund:eigen?eigen.n+" drückt "+(erster&&eigen.id===erster.id?"vor allen anderen ":"")+"den Buzzer und entscheidet das Duell der Hauptfiguren.":"Die letzten Meter der Hauptfiguren."}));
    // Der Sieg steht fest: eigene Szene, wenn die Glocke der Hauptfigur ihn nicht schon bringt.
    const fest=kfSiegFest(ms);
    if(fest){
      const satz="Damit steht der Sieg fest: "+kfStandText(kfEntschieden(ms,fest.t))+".";
      const da=finale.find(s=>Math.abs(s.aktion-fest.t)<1e-6);
      if(da)da.grund+=" "+satz;
      else out.push(kfFenster(ms,"entscheidung",fest.t,fest.t,8,reak+3,{pflicht:true, typ:"siegfest", ansturm:fest.ansturm.length, akteur:g.wer(fest.id), beteiligt:[...new Set([fest.id,...fest.ansturm])],
        gebiet:gebietVon(fest.id,fest.t), grund:(fest.ansturm.length>=3?fest.ansturm.length+" aus demselben Team kommen fast gleichzeitig an, zuletzt "+g.name(fest.id)+". ":g.name(fest.id)+" ist oben. ")+satz}));
    }
    // Spaet fallende Entscheidung im Spielstand: der letzte Wechsel auf den Endstand.
    const vz=(p)=>Math.sign(p.seiten[0]-p.seiten[1]);
    let tE=0; for(let i=1;i<g.P.length;i++)if(vz(g.P[i])!==vz(g.P[i-1]))tE=g.P[i].t;
    const spaet=!fest&&tE>Math.max(...finale.map(s=>s.bis))+1e-9;
    wenden.forEach((w,i)=>{
      const u=kfUrsache(ms,w,haupt), e=u.ereignis, p=u.paar, entsch=spaet&&i===wenden.length-1;
      const stand=g.bei(w.t).seiten;
      const fakt=p?g.name(p.gewinner)+" liegt jetzt vor "+g.name(p.verlierer):"Die Führung wechselt";
      // Solo: der laufende Stand nach Rang verriete die noch offenen Duelle
      const satz=fakt+(ms.modus==="solo"?"":", Stand "+kfStandText(stand))+".";
      const bet=p?[p.gewinner,p.verlierer]:[];
      let aktion=w.t, anl0=anl, vorab=false, ev=null;
      if(e&&(w.t-e.t)*Z<=9){ aktion=e.t; ev=e; }
      else if(e)vorab=true;
      const art=entsch?"entscheidung":"wende";
      out.push(kfFenster(ms,art,aktion,Math.max(w.t,aktion+1/Z),anl0,reak,{pflicht:true, typ:ev?ev.typ:"wende",
        ereignis:ev?{typ:ev.typ,t:ev.t,id:ev.id,m:ev.m}:null,
        akteur:g.wer(ev?ev.id:(p?p.gewinner:H[0])), ziel:p?g.wer(p.verlierer):null, reaktionAuf:p?p.verlierer:null,
        beteiligt:[...new Set([...bet,...(ev?[ev.id,ev.m].filter(x=>x>=0):[])])],
        gebiet:gebietVon(ev?ev.id:(p?p.gewinner:H[0]),aktion),
        grund:(ev?kfSatz(ms,ev)+". ":"")+satz}));
      if(vorab)out.push(kfFenster(ms,"ursache",e.t,e.t+1.5/Z,anl,reak,{pflicht:true, typ:e.typ, ereignis:{typ:e.typ,t:e.t,id:e.id,m:e.m},
        akteur:g.wer(e.id), ziel:e.m>=0?g.wer(e.m):(p?g.wer(p.gewinner):null), reaktionAuf:p?p.verlierer:null,
        beteiligt:[...new Set([e.id,e.m,...bet].filter(x=>x>=0))], gebiet:gebietVon(e.id,e.t), grund:kfSatz(ms,e)+"."}));
    });
    // Aendert sich der Stand nach dem Finale ohne Wende (etwa ins Unentschieden), bekommt das eine eigene Szene.
    if(spaet&&!out.some(s=>s.art==="entscheidung"))out.push(kfFenster(ms,"entscheidung",tE,tE+1/Z,anl,reak,{pflicht:true,
      beteiligt:H.slice(), akteur:haupt.favorit, ziel:haupt.gegner, gebiet:gebietVon(H[0],tE), grund:ms.modus==="solo"?"Jetzt fällt die Entscheidung.":"Der Stand fällt endgültig: "+kfStandText(g.bei(tE).seiten)+"."}));
    out.push(...finale);
    const zuletzt=ms.laeufer.slice().sort((a,b)=>b.rang-a.rang)[0];
    out.push(kfFenster(ms,"schluss",ms.ende,ms.ende,8,0,{pflicht:true, akteur:zuletzt?g.wer(zuletzt.id):null, beteiligt:zuletzt?[zuletzt.id]:[],
      gebiet:zuletzt?gebietVon(zuletzt.id,ms.ende):0, grund:(zuletzt?zuletzt.n+" bildet das Schlusslicht. ":"")+"Endstand "+kfStandText(ms.stand)+"."}));
    return out;
  }
  // Erwaehnenswert: hat Punkte; ein Fehlgriff oder ein Wegwechsel nur, wenn er einen Platz kostet.
  const kfZaehlt=(ms,e)=>kfPunkte(ms,e)>0&&(!["fehlgriff","umplan"].includes(e.typ)||!!kfFolge(ms,e));
  // R6: Kuer-Kandidaten: alle zaehlenden Ereignisse, dazu Fuehrungswechsel der Hauptfiguren und die Spitze des Tagessiegers.
  function kfKandidaten(ms,haupt){
    const g=kfLage(ms), aus=ms.ereignisse.filter(e=>kfZaehlt(ms,e)).map(e=>({e,basis:kfPunkte(ms,e)}));
    // Fuehrungswechsel der Hauptfiguren: nur wenn sie dabei nah beieinander sind und die neue Reihenfolge mindestens 8 s haelt.
    const a=haupt.favorit.id, b=haupt.gegner.id, vorn=(p)=>g.platz(p,a)<g.platz(p,b)?1:-1; let vor=0;
    g.P.forEach((p,i)=>{
      if(!g.anteil(p,a)||!g.anteil(p,b))return;
      const f=vorn(p), e={t:p.t,typ:"duell",id:f>0?a:b,m:f>0?b:a};
      if(vor&&f!==vor&&kfNah(ms,e)&&kfSichtbarVorn(p,e.id,e.m)&&g.P.slice(i).every(q=>(q.t-p.t)*g.Z>8||vorn(q)===f))aus.push({e,basis:5});
      vor=f;
    });
    const erster=ms.laeufer.find(u=>u.rang===1);
    if(erster){
      let letzte=null;
      for(let i=1;i<g.P.length;i++)if(g.P[i].rang[0]===erster.id&&g.P[i-1].rang[0]!==erster.id)letzte=g.P[i].t;
      if(letzte!==null)aus.push({e:{t:letzte,typ:"bestleistung",id:erster.id,m:-1},basis:3});
    }
    const fest=kfBisFest(ms);
    return aus.filter(k=>k.e.t<fest);
  }
  // Der rote Faden: gibt es zwischen Vorstellung und Finale kein sichtbares Ueberholen der Hauptfiguren, zeigt eine Szene den Zwischenstand ihres Duells,
  // und zwar dort, wo beide einander am naechsten sind.
  function kfDuellStand(ms,haupt,pflicht){
    const g=kfLage(ms), a=haupt.favorit.id, b=haupt.gegner.id, fin=pflicht.find(s=>s.art==="finale"), vst=pflicht.find(s=>s.art==="vorstellung");
    if(!fin||!vst)return null;
    let best=null;
    // Beim Abseilen ist der Untere weiter, das liest niemand richtig: solche Augenblicke scheiden aus.
    const abseilt=(i,id)=>{ const j=Math.min(g.P.length-1,i+4), u=g.P[i].l[id], v=g.P[j].l[id]; return u.length>=6&&v[5]-u[5]>60; };
    for(let i=0;i<g.P.length;i++){
      const p=g.P[i];
      if(p.t>=kfBisFest(ms)||(p.t-vst.bis)*g.Z<9||(fin.von-p.t)*g.Z<11)continue;
      const x=p.l[a], y=p.l[b]; if(!x||!y||x[0]>=1||y[0]>=1)continue;
      const f=g.platz(p,a)<g.platz(p,b); if(!kfSichtbarVorn(p,f?a:b,f?b:a)||abseilt(i,a)||abseilt(i,b))continue;
      const d=x.length<6?Math.abs(x[0]-y[0])*4000:Math.hypot(x[4]-y[4],x[5]-y[5]);
      if(pflicht.some(s=>(p.t-s.bis)*g.Z<9&&(s.von-p.t)*g.Z<11))continue;
      if(!best||d<best.d)best={d,t:p.t,f};
    }
    return best?{e:{t:best.t,typ:"duellstand",id:best.f?a:b,m:best.f?b:a},basis:5}:null;
  }
  function kfKuerSzenen(ms,haupt,pflicht){
    const g=kfLage(ms), Z=ms.dehnung, ziel=kfZiel(ms.k);
    const H=[haupt.favorit.id,haupt.gegner.id];
    const gebiet=(e)=>{ const p=g.bei(e.t); return p.l[e.id]?p.l[e.id][3]:0; };
    const offen=kfKandidaten(ms,haupt), gezeigt={};
    for(const s of pflicht)if(s.typ)gezeigt[s.typ]=(gezeigt[s.typ]||0)+1;
    const wert=(k)=>{
      const e=k.e, p=g.bei(e.t);
      if(k.folge===undefined)k.folge=kfFolge(ms,e);
      return k.basis+(k.folge?3:0)+(H.includes(e.id)||H.includes(e.m)?2:0)+(g.platz(p,e.id)>=0&&g.platz(p,e.id)<3?1:0)-3*(gezeigt[e.typ]||0);
    };
    let szenen=pflicht.slice();
    const fensterZu=(k)=>{
      const e=k.e;
      return kfFenster(ms,"kuer",e.t,e.t+1.5/Z,4.5,5,{typ:e.typ, punkte:wert(k), ereignis:{typ:e.typ,t:e.t,id:e.id,m:e.m},
        akteur:g.wer(e.id), ziel:e.m>=0?g.wer(e.m):null, reaktionAuf:e.m>=0?e.m:e.id, beteiligt:[e.id,...(e.m>=0?[e.m]:[])],
        gebiet:gebiet(e), grund:kfSatz(ms,e)+"."+(k.folge?" Folge: "+g.name(k.folge.gewinner)+" liegt jetzt vor "+g.name(k.folge.verlierer)+".":"")});
    };
    const fest=kfVerschmelzen(pflicht,Z);
    const nimm=(k,grenze)=>{
      const f=fensterZu(k);
      // Liegt das Ereignis bei einer Pflichtszene (weniger als 4 s Abstand), ist es dort schon zu sehen.
      if(fest.some(s=>(f.von-s.bis)*Z<4&&(s.von-f.bis)*Z<4))return false;
      const neu=kfVerschmelzen([...szenen,f],Z);
      if(kfDauer(neu,Z)>grenze)return false;
      const traeger=neu.find(s=>s.von<=f.von+1e-9&&s.bis>=f.bis-1e-9);
      if(traeger&&!traeger.pflicht&&(traeger.bis-traeger.von)*Z>22)return false;
      szenen.push(f); gezeigt[k.e.typ]=(gezeigt[k.e.typ]||0)+1;
      return true;
    };
    const ordne=(L)=>L.sort((a,b)=>wert(b)-wert(a)||a.e.t-b.e.t||a.e.id-b.e.id);
    // Zuerst das Hauptduell, dann mindestens eine Szene je Gebiet (ab 4 Punkten).
    const eigene=(k)=>["duell","ueberholt","rangel"].includes(k.e.typ)&&H.includes(k.e.id)&&H.includes(k.e.m);
    if(!ordne(offen.filter(eigene)).some(k=>nimm(k,180)&&offen.splice(offen.indexOf(k),1))){ const d=kfDuellStand(ms,haupt,pflicht); if(d)nimm(d,180); }
    for(const gb of [0,1,2]){
      if(kfVerschmelzen(szenen,Z).some(s=>s.gebiet===gb&&s.ereignis&&kfPunkte(ms,s.ereignis)>=4))continue;
      for(const k of ordne(offen.filter(k=>gebiet(k.e)===gb&&k.basis>=4)))if(nimm(k,180)){ offen.splice(offen.indexOf(k),1); break; }
    }
    // Dann nach Punkten bis zur Ziellaenge.
    while(offen.length&&kfDauer(kfVerschmelzen(szenen,Z),Z)<ziel-4){
      // Die Abzuege fuer gleiche Art ordnen nur die Reihenfolge; die Laenge wird gefuellt, solange es Ereignisse gibt.
      const k=ordne(offen)[0];
      offen.shift();
      nimm(k,Math.min(180,ziel+8));
    }
    return szenen;
  }
  function kfUhr(sek){ const s=Math.max(0,Math.floor(sek+1e-6)); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
  // R9: die Tafel nach dem Schnitt. Meter: die Route als 20 m Wand je Gebiet (wie die Hoehenanzeige).
  function kfTafel(ms,s,vorigeBis){
    const g=kfLage(ms), p=g.bei(s.von), meter=20*(ms.proben.some(q=>Object.values(q.l).some(x=>x[3]>0))?3:1);
    const vorn=p.rang[0], u=g.L.get(vorn), gegner=p.rang.find(id=>g.L.get(id).seite!==u.seite);
    const anteil=g.anteil(p,vorn);
    let seit="";
    if(vorigeBis!==null){
      const e=ms.ereignisse.filter(e=>e.t>vorigeBis&&e.t<=s.von&&kfZaehlt(ms,e))
        .map(e=>({e,w:kfPunkte(ms,e)})).sort((a,b)=>b.w-a.w||a.e.t-b.e.t).slice(0,2).sort((a,b)=>a.e.t-b.e.t).map(x=>kfSatz(ms,x.e));
      const solo=ms.modus==="solo", alt=solo?kfEntschieden(ms,vorigeBis):g.bei(vorigeBis).seiten, neu=solo?kfEntschieden(ms,s.von):p.seiten;
      if(!e.length&&(alt[0]!==neu[0]||alt[1]!==neu[1]))e.push("Stand von "+kfStandText(alt)+" auf "+kfStandText(neu));
      if(e.length)seit="Seitdem: "+e.join(". ")+".";
    }
    return {uhr:kfUhr(s.von*ms.dehnung), gebiet:["Canyon","Eisfall","Halle"][p.l[vorn][3]]||"Canyon", vornId:vorn, vornName:u.n,
      vorsprungMeter:anteil>0&&gegner!==undefined?kfRund(Math.max(0,anteil-g.anteil(p,gegner))*meter,1):0, oben:anteil>=1, seitdem:seit};
  }
  // DAS DREHBUCH (R1 bis R12). Reine Funktion: gleiche Eingabe, gleiches Drehbuch.
  function kfDrehbuch(ms){
    if(!ms||!ms.proben||!ms.proben.length)return null;
    const g=kfLage(ms), Z=ms.dehnung;
    const wenden=kfWenden(ms), haupt=kfHaupt(ms,wenden);
    if(!haupt)return null;
    const typ=kfGeschichte(ms,haupt,wenden);
    // Pflicht geht vor Laenge: passen die Pflichtszenen nicht in 180 s, werden sie gekuerzt, aber nie gestrichen.
    let pflicht=kfPflicht(ms,haupt,wenden,0);
    if(kfDauer(kfVerschmelzen(pflicht,Z),Z)>180)pflicht=kfPflicht(ms,haupt,wenden,1);
    const szenen=kfVerschmelzen(kfKuerSzenen(ms,haupt,pflicht),Z);
    let vorigeBis=null;
    const aus=szenen.map((s,i)=>{
      const vorP=g.bei(s.von), nachP=g.bei(s.bis);
      const lead=(p)=>{ const a=haupt.favorit.id, b=haupt.gegner.id; if(!g.anteil(p,a)&&!g.anteil(p,b))return 0; return g.platz(p,a)<g.platz(p,b)?1:-1; };
      const tafel=kfTafel(ms,s,vorigeBis); vorigeBis=s.bis;
      const dauer=(s.bis-s.von)*Z, aktionRel=Math.max(0,(s.aktion-s.von)*Z);
      return {nr:i+1, art:s.art, arten:s.arten, von:kfRund(s.von,3), bis:kfRund(s.bis,3), dauer:kfRund(dauer,1),
        aktionRel:kfRund(Math.min(aktionRel,dauer),1), reaktionRel:kfRund(Math.max(Math.min(aktionRel,dauer),dauer-Math.min(3.5,(s.bis-s.ergebnis)*Z)),1),
        ereignis:s.ereignis, akteur:s.akteur, ziel:s.ziel, reaktionAuf:s.reaktionAuf, beteiligt:s.beteiligt, gebiet:s.gebiet, pflicht:s.pflicht, ansturm:s.ansturm||0, grund:s.grund,
        hauptVorher:lead(vorP), hauptNachher:lead(nachP), standVorher:vorP.seiten.slice(), standNachher:nachP.seiten.slice(), tafel};
    });
    // Wann und wo die Wette der Kommentatoren (Favorit gegen Gegner) entschieden ist: sieger 1 = Favorit zuerst oben, -1 = Gegner, 0 = zeitgleich.
    const zf=ms.laeufer.find(u=>u.id===haupt.favorit.id), zg=ms.laeufer.find(u=>u.id===haupt.gegner.id);
    const tf=zf.ziel==null?Infinity:zf.ziel, tg=zg.ziel==null?Infinity:zg.ziel, tz=Math.min(tf,tg,ms.ende);
    const eSz=aus.find(s=>s.von<=tz+1e-3&&s.bis>=tz-1e-3)||aus[aus.length-1];
    haupt.entscheid={nr:eSz.nr, sieger:tf===tg?(zf.rang<zg.rang?1:-1):tf<tg?1:-1};
    return {kennung:kfHash(JSON.stringify([ms.k,ms.modus,typ,aus])), k:ms.k, modus:ms.modus, typ, dehnung:Z, haupt, sieger:ms.sieger, stand:ms.stand.slice(),
      teams:[0,1].map(s=>({seite:s, laeufer:ms.laeufer.filter(u=>u.seite===s).map(u=>({id:u.id,n:u.n}))})),
      dauer:kfRund(aus.reduce((a,s)=>a+s.dauer,0),1), szenen:aus};
  }
  // KF-REIN-ENDE
  // </hash-aus>
