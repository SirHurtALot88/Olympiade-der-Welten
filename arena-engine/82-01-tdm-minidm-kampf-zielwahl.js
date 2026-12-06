  // ===================================================================================
  // TDM-GEFECHT — SEIT 11.11. DER ECHTE WERTUNGSPFAD (Verdrahtung, s.
  // lib/battle/arena-headless-runner.ts "ARENA_KAMPF_DISCIPLINE_IDS" und
  // lib/battle/arena-resolved-disciplines.ts "TDM_GEFECHT_VORLAUF_AKTIV").
  //
  // Chris woertlich: „Das was auf dem Feld passiert soll auch das in den Stats sein! Und
  // das in jeder Disziplin!" TDM lief bis zu dieser Verdrahtung produktiv ueber die
  // PPS-Duell-Bruecke (s. Kopfkommentar lib/battle/arena-resolved-disciplines.ts) — der echte
  // Zweikampf (build()/stepSim(), ARENA_ART.tdm) misst rho je Spiel nur 0,324-0,404 (s.
  // Kommentar bei ARENA_ART.tdm oben), weit unter der CLAUDE.md-Schranke. Dieser Block entstand
  // 10.11. als reiner Mess-/Prototyp-Schritt (additiv, an nichts angeschlossen) und ist seit
  // 11.11. der tatsaechliche Wertungspfad: `spieleTdmGefecht()` (s.u.) ist der Headless-
  // Einstiegspunkt fuer die Buchung, `build()`s TDM-Zweig (s. dort, tdmReplayStarten) spielt
  // GENAU DASSELBE Gefecht fuer die Live-Anzeige ab — "gezeigt = gebucht" durch dieselbe
  // Berechnung auf beiden Seiten, nicht durch einen Tick-Taktabgleich (TDM braucht den
  // Anzeige-Treue-Fix aus PR #1372/`anzeigeSechzigstel()` deshalb NICHT: `tdmGefecht()`
  // entscheidet synchron VOR dem ersten Tick, ruft `stepSim()`/`anzeigeSechzigstel()` nie).
  // Nach demselben Vorbild wie bfffaGefecht() (Battlefield-Pod, 02.11., bestand rho
  // 0,861-0,923 / Pp 4,8-20,2 bei k=2..6). Jede Zeile des urspruenglichen Prototyp-Blocks blieb
  // additiv: kein bestehender Bezeichner wird gelesen UM GEAENDERT ZU WERDEN, nur aufgerufen
  // (slotAufschlag, mitAufschlag, betroffeneAttribute, gewichtet, formVon, stufenWert,
  // eigHebung, eigMutator, gehoben, mdffaZufall, mdffaFormkartenFuer, bfPodPlatzierungAus,
  // normalisiereSaat — alle schon vorher da). Neu durch die Verdrahtung kommen NUR
  // `spieleTdmGefecht()`, `tdmReplayStarten()`/`tdmReplaySchritt()`/`tdmReplayEreignis()` und die
  // EINE Zeile in `stepSim()` dazu, die bei aktivem Replay frueh zurueckkehrt (s. dort) — exakt
  // das Muster, mit dem `KP.pod.replay` dort schon Battlefield abfaengt.
  // `node scripts/pruefe-wertung-fingerabdruck.mjs` zeigt deshalb ab dieser PR eine Aenderung
  // NUR in den TDM-Zeilen (s. docs/design/tdm-gefecht-abnahme-10-11.md fuer die Abnahmezahlen).
  //
  // ANDERS ALS BATTLEFIELD: TDM ist "reines Deathmatch" (ARENA_ART.tdm-Kommentar sagt das
  // ausdruecklich, ebenso der Kommentar bei ARENA_DOMINATION oben: "TDM und Mini-DM bleiben
  // reines Deathmatch"), kein Kontrollpunkt-Gefecht — also kein `orte`, kein Erobern, keine
  // Rotation. Die Rollen sind ebenfalls FEST (SLOTS_JE_DISC.tdm, sechs Stueck, unabhaengig von
  // der Kadergroesse k — derselbe feste Pfad, den Mini-DM vor seiner Sechs-Rollen-Erweiterung
  // hatte), nicht wie Battlefields BATTLEFIELD_SLOTS_JE_K.
  //
  // JEDES der neun TDM-Matrixgewichte (BASIS_JE_DISC.tdm, bit-identisch zur gesperrten Matrix
  // — TDM hat KEINEN Eintrag in spiel-eignung-overrides.ts) bekommt einen eigenen, benannten
  // Kanal — Budget-Methode, CLAUDE.md:
  //   health 20         STAND: die Lebenspunkte.
  //   power 28, torment 2  WUCHT: Schadenshoehe je Treffer (der dominante Kanal, wie die
  //                      Matrix es vorgibt — Power ist mit Abstand das schwerste Attribut).
  //   awareness 2        TREFFER: Chance, dass ein Schlag ueberhaupt landet.
  //   stamina 14         AUSDAUER: wie wenig die Wucht im spaeten Gefecht nachlaesst.
  //   spirit 12          DECKUNG: mindert jeden erlittenen Treffer.
  //   intelligence 6     SCHWACHSTELLE: Zielwahl trifft den angeschlagensten Gegner statt
  //                      zufaellig.
  //   determination 6    LETZTER ATEM: ein toedlicher Treffer laesst einmal stehen.
  //   charisma 10        BEFEHL: eigener Wucht-Multiplikator — ein Anfuehrer schlaegt mit mehr
  //                      Nachdruck zu (es gibt in TDM keine Eroberung, auf die Charisma sonst
  //                      ginge, vgl. Battlefield/`erobern`).
  // ===================================================================================
  // KAMPF-ZIELWAHL UND LAUFWEGE (28.11., docs/design/kampf-tdm-minidm-28-11.md) -- fuer TDM-Gefecht und Mini-DM-FFA.
  //
  // Chris 26.11.: „die spieler sollen sich wie beim basketball dynamisch bewegen und wirklich DIREKT angreifen und kaempfen
  // -- ihre supportive stats die mit rein fliessen sollen dafuer sorgen dass sie mehr oder weniger intelligent ihre gegner
  // waehlen genauso wie ihre persoenlichkeit“.
  //
  // Bis hierher waehlten beide Gefechte ihr Ziel gleichverteilt unter ALLEN lebenden Gegnern (TDM) bzw. allen drei anderen
  // (Mini-DM), quer ueber das Feld; die Anzeige liess die Figuren stehen und nur kurz anruckeln. Neu ("neu", Stempel
  // `seasonState.kampfRegel`, lib/resolve/kampf-regel.ts; "alt" ist das Verhalten davor Zeichen fuer Zeichen):
  //   * ORT IM PROTOKOLL: jeder Kaempfer hat eine Position (Leinwandpunkte, 1240x470). Je Takt laeuft er auf sein Ziel zu
  //     (hoechstens `schritt`), nimmt einen Platz im Kreis um das Ziel ein (FLANKE: mehrere Angreifer verteilen sich um den
  //     Gegner statt aufeinander zu stehen), zwei, die sich gegenseitig angehen, treffen sich in der Mitte. Zuschlagen kann
  //     nur, wer danach in Reichweite steht -- sonst laeuft er an ("anlauf"). Tempo ist fuer alle gleich: Speed steht in
  //     keiner der beiden Matrizen.
  //   * ZIELWAHL ALS ABWAEGUNG: Naehe (keine Ziele quer ueber das Feld), Bindung an das bisherige Ziel, und -- je kluger,
  //     desto staerker -- angeschlagene Gegner und Fokusfeuer (dorthin, wo die eigenen Leute schon schlagen). KLUGHEIT kommt
  //     aus den unterstuetzenden Attributen der Matrix: TDM Intelligence + Awareness (6 + 2), Mini-DM Dexterity + Will
  //     (10 + 14; die Mini-DM-Matrix fuehrt kein Kopf-Attribut). Wer wenig davon hat, waehlt lauter (mehr Zufall).
  //   * PERSOENLICHKEIT (leitePers(): Klasse, Rasse, Unterklassen, Traits) gibt die Neigung: Bollwerk nimmt, was auf ihn
  //     zukommt (der Naechste, wer ihn angeht), Draufgaenger den Staerksten, Duellant den Gefaehrlichsten (wer ihn angeht,
  //     sonst den Staerksten), Schleicher den Vereinzelten, Beschuetzer den, der an den eigenen Leuten haengt, Opportunist
  //     den Schwaechsten.
  //   * SCHWACHSTELLE (TDM: Intelligence wie bisher; Mini-DM: wie bisher fuer alle gleich) liest nur noch einen Gegner in
  //     der Naehe, der WIRKLICH angeschlagen ist -- vorher griff sie im ersten Takt, wo alle voll stehen, den mit dem
  //     kleinsten Stand an (Befund Mini-DM Spieltag 12: Aeon Flux nach einem Takt K.o., Wertung 2).
  // Wertung, Kanaele, Schaden, K.o.-Regeln und Rundenpunkte bleiben unveraendert. Alles Wuerfeln ueber mdffaZufall() mit
  // eigenen Zweck-Nummern -- die Wuerfe der alten Regel verschieben sich nicht.
  const KZW_KONSTANTE=Object.freeze({
    tdm:Object.freeze({reichweite:72, toleranz:34, schritt:240, abstand:60, naehe:640, nahFenster:220,
      gew:Object.freeze({naehe:1.1, schwach:1.3, schwaeche:0.6, fokus:0.8, bindung:0.35, pers:0.6, rauschen:0.9}), hebelKlug:6,
      feld:Object.freeze({x0:60, x1:1180, y0:150, y1:390, mitteX:620, mitteY:270, zug:0.35})}),
    "mini-dm":Object.freeze({reichweite:60, toleranz:30, schritt:240, abstand:44, naehe:420, nahFenster:160,
      gew:Object.freeze({naehe:0.9, schwach:1.3, schwaeche:0.6, fokus:0, bindung:0.35, pers:0.6, rauschen:0.9}), hebelKlug:4,
      // Mini-DM rechnet auf einem Kreis (isotrop, keine Ecke ist naeher als eine andere); die Buehne staucht ihn zur Ellipse.
      ring:Object.freeze({r:150, rMax:200})})
  });
  let KZW=JSON.parse(JSON.stringify(KZW_KONSTANTE));
  let KZW_EXPLIZIT=null;
  // Gilt die neue Regel? Messhebel (`window.__arena.kampfRegel`) vor dem Kader-Umschlag (`formatByDisciplineId.kampf`,
  // lib/resolve/kampf-regel.ts) vor der Vorgabe "neu". Mini-DM bekommt die Regel zusaetzlich als Option des Events.
  function kampfZwNeu(){
    if(KZW_EXPLIZIT!=null)return KZW_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.kampf;
    return f!=="alt";
  }
  // Zweck-Nummern der neuen Wuerfe (eigene Bereiche, s. mdffaZufall()).
  const KZW_ZWECK={rauschen:40, schwach:41};
  const KZW_HOCH=1.6;
  const kzwDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const kzwKlemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  // KLUGHEIT 0..1 eines Kaempfers aus den unterstuetzenden Attributen -- derselbe Kanalbau wie die uebrigen Wege (E + kappa(a-E),
  // gewichtet mit der Matrix), damit jedes Attribut mit seinem Gewicht ankommt (Pp-Abnahme).
  function kzwKlugheit(art,E,attr,kappa,W,S){
    const R=50, g=(at)=>(W[at]||0)/100;
    const atts=art==="tdm"?["intelligence","awareness"]:["dexterity","will"];
    const dv=(at)=>(E+kappa*((attr[at]||0)-E)-R)/R;
    return kzwKlemme(0.5+S*KZW[art].hebelKlug*atts.reduce((s,at)=>s+g(at)*dv(at),0),0,1);
  }
  // Startaufstellung. TDM: zwei Linien, die sich auf Armlaenge gegenueberstehen (der Anmarsch dorthin ist Anzeige, s.
  // tdmReplayStarten); Mini-DM: vier Plaetze auf einem Kreis (oben, rechts, unten, links wie die Buehne).
  // `variante` (01.12., Best of 3, TDM_SERIE): 0 = Linien (die Startaufstellung seit 28.11., bit-gleich), 1 = Weite Linien (mehr Anlauf, breiter
  // gefaechert), 2 = Keil (die Mitte vorn, die Aussen zurueck). Beide Seiten stellen sich gleich auf.
  function kzwStartTdm(kaempfer,N,variante){
    const MITTE_X=KZW.tdm.feld.mitteX, MITTE_Y=KZW.tdm.feld.mitteY, v=variante|0;
    for(let s=0;s<N;s++){
      const eigene=kaempfer.filter(k=>k.side===s), n=eigene.length, reihen=Math.ceil(n/2);
      const richtung=s%2===0?-1:1;
      eigene.forEach((k,i)=>{
        if(v===1){
          const spalte=i%2, reihe=Math.floor(i/2), versatz=(reihe-(reihen-1)/2)*118+spalte*34-17;
          k.x=MITTE_X+richtung*(210+spalte*100); k.y=kzwKlemme(MITTE_Y+versatz,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }else if(v===2){
          const m=i-(n-1)/2;
          k.x=MITTE_X+richtung*(90+Math.abs(m)*58+(i%2)*14); k.y=kzwKlemme(MITTE_Y+m*72,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }else{
          const spalte=i%2, reihe=Math.floor(i/2), versatz=(reihe-(reihen-1)/2)*96+spalte*30-15;
          k.x=MITTE_X+richtung*(90+spalte*90); k.y=kzwKlemme(MITTE_Y+versatz,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }
      });
    }
  }
  function kzwStartMiniDm(kaempfer,duell){
    const r=KZW["mini-dm"].ring.r;
    // FINALE (01.12.): zwei Kaempfer stehen sich links und rechts gegenueber (Seite 0 links), sonst die vier Plaetze auf dem Kreis.
    kaempfer.forEach((k)=>{ const w=duell?Math.PI*(1-k.side):-Math.PI/2+k.side*Math.PI/2; k.x=Math.round(Math.cos(w)*r); k.y=Math.round(Math.sin(w)*r); k.startX=k.x; k.startY=k.y; });
  }
  // DIE WAHL. `A` greift an, `feinde` sind die erlaubten Ziele (lebend, nicht verbuendet), `alle` alle Kaempfer (Index
  // = kzwI), `wurf(wer,takt,zweck)` der Wuerfel des Gefechts. Rueckgabe {ziel, schwach}.
  function kzwWahl(art,A,feinde,alle,t,wurf,schwachChance){
    const K=KZW[art], G=K.gew, q=A.klug!=null?A.klug:0.5;
    const d=feinde.map(B=>kzwDist(A,B)), dMin=Math.min(...d);
    const nah=feinde.filter((B,i)=>d[i]<=dMin+K.nahFenster);
    // SCHWACHSTELLE: nur ein wirklich angeschlagener Gegner in der Naehe.
    const angeschlagen=nah.filter(B=>B.stand<B.stand0*0.999);
    if(angeschlagen.length&&wurf(A.kzwI,t,KZW_ZWECK.schwach)<schwachChance){
      const z=angeschlagen.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.kzwI-y.kzwI)[0];
      return {ziel:z, schwach:true};
    }
    const eig=feinde.map(B=>B.eig), eMin=Math.min(...eig), eMax=Math.max(...eig);
    const standMax=Math.max(...feinde.map(B=>B.stand))||1;
    const verbuendete=alle.filter(C=>C!==A&&!C.raus&&C.side===A.side);
    let best=null, bestWert=-Infinity;
    feinde.forEach((B,i)=>{
      const naehe=1-Math.min(1,d[i]/K.naehe);
      const ang=1-B.stand/Math.max(1e-9,B.stand0);
      const fokus=verbuendete.length?Math.min(1,verbuendete.filter(C=>C.kzwZiel===B.kzwI).length/2):0;
      const staerke=eMax>eMin?(B.eig-eMin)/(eMax-eMin):0.5;
      const bedroht=B.kzwZiel===A.kzwI?1:0;
      const schild=B.kzwZiel!=null&&B.kzwZiel!==A.kzwI&&alle[B.kzwZiel]&&alle[B.kzwZiel].side===A.side?1:0;
      const umB=alle.filter(C=>C!==B&&!C.raus&&C.side===B.side&&kzwDist(B,C)<140).length;
      const vereinzelt=1/(1+umB);
      let p=0;
      switch(A.pers){
        case "bollwerk": p=0.6*naehe+0.4*bedroht; break;
        case "draufgaenger": p=0.7*staerke+0.3*naehe; break;
        case "duellant": p=bedroht?1:0.6*staerke; break;
        case "schleicher": p=0.9*vereinzelt; break;
        case "beschuetzer": p=schild?1:0.3*bedroht; break;
        case "opportunist": p=0.9*(1-B.stand/standMax); break;
        default: p=0.5*naehe;
      }
      const w=G.naehe*naehe+q*(G.schwach*ang+(G.schwaeche||0)*(1-staerke)+G.fokus*fokus)+G.pers*p+(A.kzwZiel===B.kzwI?G.bindung:0)
        +G.rauschen*(1-q)*(wurf(A.kzwI*16+B.kzwI,t,KZW_ZWECK.rauschen)-0.5);
      if(w>bestWert){ bestWert=w; best=B; }
    });
    return {ziel:best, schwach:false};
  }
  // DIE LAUFWEGE EINES TAKTES. `angriffe` = [{A, ziel}] (nur aktive Angreifer). Zwei, die sich gegenseitig angehen, treffen
  // sich in der Mitte; wer jemanden angeht, der selbst steht oder schon gebunden ist, laeuft an einen Platz im Kreis um dessen
  // NEUEN Ort (FLANKE: der Naechste vorn, weitere seitlich versetzt, kein Stapeln). Ketten (A auf B, B auf C) loesen sich in
  // Reihenfolge auf, ein Kreis ohne Anker nimmt den Ort vom Taktbeginn. Hoechstens `schritt` je Takt; zuschlagen kann nur,
  // wer seinen Platz erreicht hat (`x.reicht`) -- sonst laeuft er an. Setzt k.x/k.y.
  function kzwBewegen(art,angriffe,alle){
    const K=KZW[art];
    const alt=new Map(alle.map(k=>[k,{x:k.x,y:k.y}]));
    const zielVon=new Map(angriffe.map(x=>[x.A,x.ziel]));
    const neuOrt=new Map();
    for(const k of alle)if(!k.raus&&!zielVon.has(k))neuOrt.set(k,alt.get(k));
    for(const x of angriffe){
      const A=x.A, B=x.ziel;
      if(zielVon.get(B)===A&&!neuOrt.has(A)){
        const a=alt.get(A), b=alt.get(B), dx=b.x-a.x, dy=b.y-a.y, dd=Math.hypot(dx,dy)||1;
        const mx=(a.x+b.x)/2, my=(a.y+b.y)/2, h=K.reichweite*0.45;
        neuOrt.set(A,{x:mx-dx/dd*h, y:my-dy/dd*h}); neuOrt.set(B,{x:mx+dx/dd*h, y:my+dy/dd*h});
      }
    }
    const VERSATZ=[0,0.95,-0.95,1.9,-1.9,Math.PI];
    const platzIndex=new Map(); // je Ziel: wie viele Plaetze schon vergeben sind
    for(const [k,o] of neuOrt){ const z=zielVon.get(k); if(z&&zielVon.get(z)===k)platzIndex.set(z,(platzIndex.get(z)||0)+1); }
    const offen=angriffe.filter(x=>!neuOrt.has(x.A)).sort((u,v)=>kzwDist(alt.get(u.A),alt.get(u.ziel))-kzwDist(alt.get(v.A),alt.get(v.ziel))||u.A.kzwI-v.A.kzwI);
    for(let runde=0;offen.length&&runde<=alle.length;runde++){
      for(let i=0;i<offen.length;i++){
        const x=offen[i];
        const zOrt=neuOrt.get(x.ziel)||(runde===alle.length?alt.get(x.ziel):null);
        if(!zOrt)continue;
        const a=alt.get(x.A), basis=Math.atan2(a.y-zOrt.y,a.x-zOrt.x);
        const j=platzIndex.get(x.ziel)||0; platzIndex.set(x.ziel,j+1);
        const w=basis+VERSATZ[j%VERSATZ.length];
        neuOrt.set(x.A,{x:zOrt.x+Math.cos(w)*K.reichweite*0.9, y:zOrt.y+Math.sin(w)*K.reichweite*0.9});
        offen.splice(i,1); i--;
      }
    }
    // Schritt: hoechstens `schritt` auf den Platz zu.
    const platz=new Map();
    for(const k of alle){
      if(k.raus)continue;
      const z=neuOrt.get(k)||alt.get(k); platz.set(k,z);
      const a=alt.get(k), dx=z.x-a.x, dy=z.y-a.y, dd=Math.hypot(dx,dy);
      const f=dd>K.schritt?K.schritt/dd:1;
      k.x=a.x+dx*f; k.y=a.y+dy*f;
    }
    for(const x of angriffe)x.reicht=kzwDist(x.A,platz.get(x.A))<=K.toleranz;
    // Abstand halten (kein Stapeln): vier Durchgaenge, feste Reihenfolge.
    const stehend=alle.filter(k=>!k.raus);
    for(let it=0;it<4;it++)for(let i=0;i<stehend.length;i++)for(let j=i+1;j<stehend.length;j++){
      // Hoch gemessen staerker (Figuren sind hoeher als breit): uebereinander brauchen sie mehr Platz als nebeneinander.
      const p=stehend[i], o=stehend[j], dx=o.x-p.x, dy=(o.y-p.y)*KZW_HOCH, dd=Math.hypot(dx,dy);
      if(dd>=K.abstand)continue;
      const ux=dd>1e-6?dx/dd:Math.cos(i+j), uy=dd>1e-6?dy/dd:Math.sin(i+j), schub=(K.abstand-dd)/2;
      p.x-=ux*schub; p.y-=uy*schub/KZW_HOCH; o.x+=ux*schub; o.y+=uy*schub/KZW_HOCH;
    }
    // Das Getuemmel bleibt in der Feldmitte: alle Stehenden zusammen ein Stueck (`zug`) zur Mitte verschoben -- eine reine
    // Verschiebung, Abstaende (und damit Zielwahl und Reichweite) bleiben gleich; sie haelt den Kampf aus den Raendern unter
    // Anzeigetafel und Bedienleiste.
    if(art==="tdm"&&stehend.length){
      const cx=stehend.reduce((a,k)=>a+k.x,0)/stehend.length, cy=stehend.reduce((a,k)=>a+k.y,0)/stehend.length;
      const vx=(K.feld.mitteX-cx)*K.feld.zug, vy=(K.feld.mitteY-cy)*K.feld.zug;
      for(const k of stehend){ k.x+=vx; k.y+=vy; }
    }
    for(const k of stehend){
      if(art==="tdm"){ k.x=kzwKlemme(k.x,K.feld.x0,K.feld.x1); k.y=kzwKlemme(k.y,K.feld.y0,K.feld.y1); }
      else { const r=Math.hypot(k.x,k.y), rm=K.ring.rMax; if(r>rm){ k.x*=rm/r; k.y*=rm/r; } }
      k.x=Math.round(k.x*10)/10; k.y=Math.round(k.y*10)/10;
    }
  }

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
  const TDM_ZWECK={ziel:21, schwachstelle:22, treffer:23, atem:24};

  // DIE KANAELE EINES KAEMPFERS — Zeile fuer Zeile wie bfffaKaempfer()/mdffaKaempfer(). `idx`
  // ist die feste Kaempfer-Nummer im Gefecht (Wuerfelschluessel fuer mdffaZufall).
  function tdmKaempfer(p,side,slotId,slotDef,idx){
    const d="tdm";
    const engPunkte=slotId?slotAufschlag(p,slotId,d,slotDef):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d&&p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))
                  +engPunkte+breitPunkte+eigHebung(p,d);
    const E=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slotId,d,true,slotDef),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slotId,d,false,slotDef),d);
    const P=TDM_GEFECHT, R=P.mitte||50, W=BASIS_JE_DISC[d]||{};
    const dvK=(kp)=>(at)=>(E+kp*((attr[at]||0)-E)-R)/R;
    const dvGrund=dvK(P.kappa), dvWeg=dvK(P.kappaWege!=null?P.kappaWege:P.kappa);
    const g=(at)=>(W[at]||0)/100;
    const S=P.spreizung, H=P.hebel;
    const kanalMit=(dv)=>(hebel,atts)=>S*hebel*atts.reduce((s,at)=>s+g(at)*dv(at),0);
    const kanal=kanalMit(dvGrund), weg=kanalMit(dvWeg);
    const klemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
    const stand0=P.stand*klemme(1+kanal(H.stand,["health"]),0.25,3);
    return {
      idx, side, n:p.n, slot:slotId||null, eig:E, eigOhneMutator, mutatorTreffer:mutatorTreffer(p),
      stand0, stand:stand0,
      wucht:P.wucht*klemme(1+kanal(H.wucht,["power","torment"]),0.2,3),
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
        if(bester){ bester.wert+=P.wertung.ko; bester.st.kos++; punkte[bester.side]++; }
        ereignisse.push({typ:"ko", wer:bester?bester.idx:null, ziel:k.idx});
      }
      // 4) AUSSCHEIDEN: eine Seite ohne Stehende ist raus.
      for(let s=0;s<N;s++){
        if(rausTakt[s]!=null||kaempfer.some(k=>k.side===s&&!k.raus))continue;
        rausTakt[s]=t; ereignisse.push({typ:"seite-raus", side:s});
      }
      for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt;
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

