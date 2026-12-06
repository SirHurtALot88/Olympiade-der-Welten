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
              wert:Math.round(u.wert*1000)/1000, ko:u.ko, down:u.down}))});
        }
      });
    } finally { FORMKARTE=formVorher; MUTATOREN=mutVorher; }
    return {disziplin:"tdm", format:"gefecht", events};
  }

  // PP-ABNAHME (Budget-Methode, CLAUDE.md "Pflichtpruefung"): exakt einflussVon()/
  // battlefieldPodEinfluss(), aber mit SQUAD/OPP direkt als die zwei TDM-Seiten — TDM braucht,
  // anders als Battlefields Vier-Team-Pod, keine Zusatzteams, weil es schon im echten Spiel nur
  // zwei Seiten hat.
  function tdmGefechtEinfluss(n,plus,saatVersatz,mutatorModus,jeSeite){
    const hoehe=plus||15, versatz=saatVersatz||0, modus=mutatorModus||"je-lauf";
    const teams=[SQUAD,OPP];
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
    const gegner=(gastGesetzt.length?gastGesetzt:OPP).slice(0,n);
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
    return {disziplin:fd, seiten:[g.teams[0].punkte,g.teams[1].punkte],
      boxscore:g.kaempfer.map(k=>({name:k.n, wert:k.wert}))};
  }

  // ANMARSCH (Sekunden): keine "Orte", zu denen gelaufen wird (anders als Battlefields
  // BF_REPLAY_ANMARSCH=6) -- nur eine kurze Pause, bevor der erste Takt faellt.
  const TDM_REPLAY_ANMARSCH=3;
  // `null` ausserhalb TDM oder vor dem ersten `tdmReplayStarten()`-Aufruf.
  let tdmReplay=null;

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
    tdmReplay={g:g0, serie, idx:0, tStart:0, tafel:0, tafelMax:0, siege:[0,0], vorRoh:g0.kaempfer.map(()=>0), vorKo:[0,0], gezaehlt:false,
      erledigt:new Set(), ende:TDM_REPLAY_ANMARSCH+g0.gefecht.gespielt*TDM_GEFECHT.taktSek,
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
  function tdmReplayKo(tg,von,still){
    tg.st.tode++;
    if(von){ von.st.ko++; verteileKo(tg,von); }
    tg.down=true;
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
    feed(tg.side,tg.n+" fällt.",big,waehleCaption(CAPTION_KO,tg.n),kind,undefined,von?von.n:undefined,"ereignis");
  }

  // EIN TAKT-EREIGNIS DES PROTOKOLLS SICHTBAR MACHEN — dieselbe Bauart wie
  // `bfPodReplayEreignis()`, ohne Orte/Eroberung (TDM hat beides nicht). `still`: nur den
  // Endzustand nachziehen (Zahlen, ohne Spur/Schwebeschrift/Feed-Zeile).
  function tdmReplayEreignis(e,still){
    const U_=(i)=>i!=null?U[i]:null;
    switch(e.typ){
      case "treffer": case "schwachstelle": {
        const A=U_(e.wer), Z=U_(e.ziel); if(!A||!Z)break;
        const d=e.wucht||0;
        Z.hp=Math.max(0,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d; A.tgt=Z;
        if(!still){
          A.lunge=0.16;
          schwebe({x:Z.x,y:Z.y-26,txt:"−"+Math.round(d),life:.9,crit:e.typ==="schwachstelle"});
        }
        break;
      }
      case "daneben": { const A=U_(e.wer), Z=U_(e.ziel); if(A){A.tgt=Z; if(!still)A.lunge=0.16;} break; }
      case "anlauf": { const A=U_(e.wer), Z=U_(e.ziel); if(A)A.tgt=Z; break; }
      case "atem": { const Z=U_(e.wer); if(Z){ Z.hp=Math.max(1,Math.round(Z.max*0.02));
        if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"letzter Atem",life:1.1,crit:true});
          feedEreignis(Z.side,Z.n+" bleibt mit letzter Kraft stehen."); } } break; }
      case "ko": { const Z=U_(e.ziel); if(Z&&!Z.down)tdmReplayKo(Z,U_(e.wer),still); break; }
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
  const KZW_ANZEIGE=Object.freeze({laufBis:0.5, schlagAb:0.52, schlagSpanne:0.38, bein:4.5, beinTempo:1.7});
  const kzwGlatt=(x)=>{ const a=Math.max(0,Math.min(1,x)); return a*a*(3-2*a); };
  function kzwAnzeigeOrt(vorher,nachher,p){ return {x:vorher.x+(nachher.x-vorher.x)*p, y:vorher.y+(nachher.y-vorher.y)*p}; }
  function tdmReplayLaufen(R,takt,anteil,dt){
    const g=R.g, takte=g.gefecht.takte, start=g.gefecht.start;
    U.forEach((u,i)=>{
      if(u.down){ u.vx=0; u.vy=0; return; }
      let ort, ziel=null, laeuft=false;
      if(takt<1){
        const p=kzwGlatt((t-(R.tStart||0))/Math.max(0.01,TDM_REPLAY_ANMARSCH*0.85));
        ort=kzwAnzeigeOrt(R.aufbau[i],start.k[i],p); laeuft=p<1;
        // Blick beim Anmarsch: zum Gegner (Mitte des Feldes).
      }else{
        const vor=takt<=1?start.k[i]:takte[takt-2].k[i], nach=takte[takt-1].k[i];
        const p=kzwGlatt(anteil/KZW_ANZEIGE.laufBis);
        ort=kzwAnzeigeOrt(vor,nach,p); laeuft=p<1&&Math.hypot(nach.x-vor.x,nach.y-vor.y)>2;
        ziel=nach.ziel!=null?U[nach.ziel]:null;
      }
      // Beinarbeit, solange er steht (Phase je Figur fest, langsam).
      const bein=laeuft?0:KZW_ANZEIGE.bein, w=t*KZW_ANZEIGE.beinTempo+i*1.37;
      const nx=ort.x+Math.sin(w)*bein, ny=ort.y+Math.cos(w*0.8)*bein*0.5;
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
    const R=tdmReplay, g=R.g, D=TDM_GEFECHT.taktSek, takte=g.gefecht.takte, gespielt=g.gefecht.gespielt;
    const tl=t-R.tStart;
    const takt=tl<TDM_REPLAY_ANMARSCH?0:Math.min(gespielt,1+Math.floor((tl-TDM_REPLAY_ANMARSCH)/D));
    const imTakt=takt>=1?takte[takt-1]:null;
    const taktStart=TDM_REPLAY_ANMARSCH+(takt-1)*D, anteilTakt=takt>=1?Math.max(0,Math.min(1,(tl-taktStart)/D)):0;
    for(const u of U)u.lunge=Math.max(0,(u.lunge||0)-dt);
    if(R.mitOrt)tdmReplayLaufen(R,takt,anteilTakt,dt);
    if(imTakt){
      imTakt.ereignisse.forEach((e,ei)=>{
        const schl=takt+":"+ei;
        if(R.erledigt.has(schl))return;
        const istSchlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben";
        // Mit Orten: erst laufen (erste Takthaelfte), dann schlagen -- der Schlag faellt, wenn der Angreifer am Ziel steht.
        const zeitpunkt=istSchlag?(R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1)
          :0.12+0.66*(((e.wer??0)*0.6180339887)%1)):0.9;
        if(anteilTakt<zeitpunkt)return;
        R.erledigt.add(schl);
        tdmReplayEreignis(e,false);
      });
    }
    if(tl>=R.ende){
      takte.forEach((tk,ti)=>tk.ereignisse.forEach((e,ei)=>{
        const schl=(ti+1)+":"+ei;
        if(!R.erledigt.has(schl)){ R.erledigt.add(schl); tdmReplayEreignis(e,true); }
      }));
      if(R.serie&&R.idx<R.serie.gefechte.length-1){ tdmReplayGefechtEnde(R); updateHud(); return; }
      tdmReplayGefechtZaehlen(R);
      finish();
    }
    updateHud();
  }

  // ===================================================================================
  // DAS REPLAY — die sichtbare Arena spielt das fertige Gefecht ab (02.11.).
  //
  // Alle vier Teams stehen gleichzeitig auf demselben Feld und kaempfen gleichzeitig an allen drei
  // Orten; nur WER WEN TRIFFT, WER FAELLT und WER WELCHEN ORT NIMMT, steht vorher fest (das
  // Protokoll aus bfffaGefecht). Nichts davon wird hier gewuerfelt — die Anzeige zeigt genau den
  // Kampf, den die Liga bucht. stepSim() leitet im Pod mit Replay hierher um (s. dort), das Duell
  // erreicht diesen Code nie (KP.pod gibt es nur im Pod).
  //
  // Zeitachse in Kampfsekunden: zuerst ANMARSCH (die Kaempfer laufen aus ihren Ecken an ihre Orte),
  // dann je Takt BFFFA.taktSek. Die Schlaege eines Taktes sind ueber den Takt verteilt (fester
  // Versatz je Kaempfer, kein Wurf), K.o.s, Eroberungen und Punkte fallen ans Taktende.
  const BF_REPLAY_ANMARSCH=6, BF_REPLAY_TEMPO=95;
  let bfPodSpuren=[];
  function bfPodReplayStarten(g){
    if(!KP||!KP.pod)return;
    KP.pod.replay={g, takt:0, erledigt:new Set(), ende:BF_REPLAY_ANMARSCH+g.gespielt*bfPodTaktSek()};
    // Derselbe fuenfte Platzierungsschluessel wie bei der Buchung (bfPodPlatzierungAus `zusatz`).
    KP.pod.zusatz=g.teamWert.slice();
    bfPodSpuren=[];
    g.kaempfer.forEach((k,i)=>{ const u=U[i]; if(u){ u.bfIdx=i; u.bfAnteil=g.anteil[k.n]||0; u.tgt=null; u.bfHp=1; u.bfRespawnT=null; } });
  }
  const bfPodReplayAktiv=()=>!!(KP&&KP.pod&&KP.pod.replay);
  // Wo ein Kaempfer an einem Ort steht: links (Seite 0/2) oder rechts (1/3) vom Ort, auf der Hoehe
  // seiner Ecke versetzt, wenn ein zweites Team von derselben Seite dort steht; die Kameraden in
  // einem Raster nach aussen (zwei Reihen), damit sich Figuren und Namen nicht decken.
  function bfPodReplayPlatz(u,ort,stand){
    if(bfIstD5(bfPodFormat()))return bfd5ReplayPlatz(u,ort,stand);
    const o=KP.orte[ort];
    const amOrt=(x)=>x.bfIdx!=null&&!x.down&&stand.k[x.bfIdx]&&stand.k[x.bfIdx].ort===ort;
    const am=U.filter(x=>x.side===u.side&&amOrt(x));
    const nebenan=U.some(x=>x.side!==u.side&&x.side%2===u.side%2&&amOrt(x));
    const j=Math.max(0,am.indexOf(u)), m=Math.max(1,am.length);
    const sx=u.side%2===0?-1:1, cy=nebenan?(u.side<2?-1:1)*36:0;
    const reihen=m>1&&!nebenan?2:1, spalte=Math.floor(j/reihen), reihe=j%reihen;
    const y=o.y+cy+(reihen>1?(reihe-0.5)*58:0);
    return {x:o.x+sx*(92+spalte*60), y:Math.max(40,Math.min(H-30,y))};
  }
  function bfPodReplaySchritt(dt){
    const R=KP.pod.replay, g=R.g, D=bfPodTaktSek();
    // Laufender Takt (0 = Anmarsch) und der Stand, auf den die Figuren gerade zulaufen.
    const takt=t<BF_REPLAY_ANMARSCH?0:Math.min(g.gespielt,1+Math.floor((t-BF_REPLAY_ANMARSCH)/D));
    const standVor=takt<=1?g.start:g.takte[takt-2];
    const imTakt=takt>=1?g.takte[takt-1]:null;
    const taktStart=BF_REPLAY_ANMARSCH+(takt-1)*D, anteilTakt=takt>=1?Math.max(0,Math.min(1,(t-taktStart)/D)):0;
    // 1) BEWEGUNG: jeder Stehende laeuft an seinen Platz (unterwegs: an den Zielort).
    for(const u of U){
      if(u.bfIdx==null)continue;
      u.lunge=Math.max(0,(u.lunge||0)-dt);
      if(u.down)continue;
      const k=standVor.k[u.bfIdx];
      const ort=k.ort!=null?k.ort:k.nach;
      // FUENF PUNKTE (17.11.): wer an der Basis steht (Start, nach dem Respawn), laeuft zu seiner Ecke.
      const d5=bfIstD5(bfPodFormat());
      if(ort==null&&!(d5&&k.basis))continue;
      const ziel=ort==null?bfd5BasisFuer(u):bfPodReplayPlatz(u,ort,{k:standVor.k.map(x=>({ort:x.ort!=null?x.ort:x.nach}))});
      const tempo=d5?BF_D5.replayTempo:BF_REPLAY_TEMPO;
      const ddx=ziel.x-u.x, ddy=ziel.y-u.y, weg=Math.hypot(ddx,ddy), schritt=tempo*dt;
      if(weg>0.5){ const f=Math.min(1,schritt/weg); u.x+=ddx*f; u.y+=ddy*f; u.vx=ddx/weg*tempo; u.vy=ddy/weg*tempo; }
      else { u.vx=0; u.vy=0; }
    }
    // 1b) TICKER (28.11., "domination5frei"): beginnt an einem Ort ein Kampf mit drei oder vier Teams, meldet ihn der Ticker
    // einmal ("Dreikampf an der Mitte"). Reine Anzeige aus dem Protokoll des Taktes.
    if(imTakt&&KP.pod.format==="domination5frei"&&R.kampfGemeldet!==takt){
      R.kampfGemeldet=takt;
      const seitenAm=(st)=>KP.orte.map((_,oi)=>[...new Set(st.k.map((x,i)=>!x.raus&&x.ort===oi?g.kaempfer[i].side:null).filter(x=>x!=null))]);
      const jetzt=seitenAm(imTakt), vorher=seitenAm(standVor);
      jetzt.forEach((sd,oi)=>{ if(sd.length>=3&&vorher[oi].length<3)
        feedEreignis(KP.orte[oi].besitz!=null?KP.orte[oi].besitz:sd[0],(sd.length===3?"Dreikampf":"Vierkampf")+" an "+(bfPodOrtName(oi)==="Mitte"?"der Mitte":"Punkt "+bfPodOrtName(oi))+": "+sd.map(kampfTeamName).join(", ")+"."); });
    }
    // 2) DIE SCHLAEGE DIESES TAKTES, jeder zu seinem festen Zeitpunkt im Takt.
    if(imTakt){
      imTakt.ereignisse.forEach((e,ei)=>{
        const schl=R.takt+":"+(takt)+":"+ei;
        if(R.erledigt.has(schl))return;
        const istSchlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben"||e.typ==="leer";
        const zeitpunkt=istSchlag?0.12+0.66*((e.wer*0.6180339887)%1):0.9;
        if(anteilTakt<zeitpunkt)return;
        R.erledigt.add(schl);
        bfPodReplayEreignis(e,g);
      });
    }
    // 3) ORTE UND PUNKTE: vom Stand vor dem Takt zum Stand danach, gleitend.
    if(imTakt){
      KP.orte.forEach((o,i)=>{
        const a=standVor.orte[i], b=imTakt.orte[i];
        o.besitz=anteilTakt>=0.9?b.besitz:a.besitz;
        if(anteilTakt>=0.9){ o.erobertVon=b.erobertVon; o.fortschritt=b.fortschritt; }
        else if(a.erobertVon!=null&&a.erobertVon===b.erobertVon){ o.erobertVon=a.erobertVon; o.fortschritt=a.fortschritt+(b.fortschritt-a.fortschritt)*anteilTakt/0.9; }
        else if(b.erobertVon!=null&&a.besitz===b.besitz){ o.erobertVon=b.erobertVon; o.fortschritt=b.fortschritt*anteilTakt/0.9; }
        else { o.erobertVon=a.erobertVon; o.fortschritt=a.fortschritt; }
      });
      for(let s=0;s<KP.punkte.length;s++)KP.punkte[s]=standVor.punkte[s]+(imTakt.punkte[s]-standVor.punkte[s])*anteilTakt;
    }
    for(const sp of bfPodSpuren)sp.life-=dt;
    bfPodSpuren=bfPodSpuren.filter(sp=>sp.life>0);
    // 4) ENDE: der Endstand ist exakt der des Gefechts (Platzierung liest KP/U).
    if(t>=R.ende){
      const last=g.takte[g.gespielt-1]||g.start;
      for(const e of (g.takte.flatMap((tk,ti)=>tk.ereignisse.map((x,ei)=>({x,schl:R.takt+":"+(ti+1)+":"+ei})))))
        if(!R.erledigt.has(e.schl)){ R.erledigt.add(e.schl); bfPodReplayEreignis(e.x,g,true); }
      KP.orte.forEach((o,i)=>{ o.besitz=last.orte[i].besitz; o.erobertVon=last.orte[i].erobertVon; o.fortschritt=last.orte[i].fortschritt; });
      for(let s=0;s<KP.punkte.length;s++){ KP.punkte[s]=last.punkte[s]; KP.pod.rausT[s]=last.rausTakt[s]==null?null:last.rausTakt[s]*D; }
      U.forEach(u=>{ if(u.bfIdx!=null&&g.kaempfer[u.bfIdx].raus&&!u.down)u.down=true; });
      finish();
    }
    updateHud();
  }
  // EIN EREIGNIS DES PROTOKOLLS SICHTBAR MACHEN. `still`: nur den Zustand nachziehen (Endstand),
  // keine Spuren und keine Schwebeschrift.
  function bfPodReplayEreignis(e,g,still){
    const U_=(i)=>U.find(u=>u.bfIdx===i)||null;
    const name=(s)=>kampfTeamName(s);
    switch(e.typ){
      case "treffer": case "schwachstelle": {
        const A=U_(e.wer), Z=U_(e.ziel); if(!A||!Z)break;
        const k=g.kaempfer[e.ziel], anteil=e.wucht/Math.max(1e-9,k.stand0), d=anteil*Z.max;
        Z.hp=Math.max(1,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d; A.tgt=Z;
        if(!still){
          A.lunge=0.16;
          bfPodSpuren.push({x1:A.x,y1:A.y,x2:Z.x,y2:Z.y,farbe:kampfSeitenFarbe(A.side),life:0.5,dick:e.typ==="schwachstelle"});
          schwebe({x:Z.x,y:Z.y-26,txt:"−"+Math.round(d),life:.9,crit:e.typ==="schwachstelle"});
        }
        break;
      }
      case "daneben": { const A=U_(e.wer), Z=U_(e.ziel); if(A&&Z&&!still){ A.lunge=0.16; A.tgt=Z;
        bfPodSpuren.push({x1:A.x,y1:A.y,x2:Z.x+18,y2:Z.y-14,farbe:kampfSeitenFarbe(A.side),life:0.35,dick:false}); } break; }
      case "leer": { const Z=U_(e.ziel); if(Z&&!still)schwebe({x:Z.x,y:Z.y-40,txt:"ausgewichen",life:.8}); break; }
      case "position": { const Z=U_(e.wer); if(Z&&!still)schwebe({x:Z.x,y:Z.y-40,txt:"stellt sich klug",life:.9,skill:true}); break; }
      case "atem": { const Z=U_(e.wer); if(Z){ Z.hp=Math.max(1,Math.round(Z.max*0.02)); if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"letzter Atem",life:1.1,crit:true});
        feedEreignis(Z.side,Z.n+" bleibt mit letzter Kraft stehen."); } } break; }
      case "ko": {
        const Z=U_(e.ziel), A=e.wer!=null?U_(e.wer):null; if(!Z||Z.down)break;
        Z.hp=0;
        if(bfIstD5(bfPodFormat())&&!still)Z.bfRespawnT=t+BF_D5.respawnTakte*BF_D5.taktSek;
        // FUENF PUNKTE (17.11.): mit Respawn ist ein K.o. kein Ausscheiden -- eigene, leise Buchung
        // statt schalteAus() (dessen Texte "ist ausgeschieden"/"kann nicht mehr weiter" waeren falsch).
        if(A&&!still&&bfIstD5(bfPodFormat())){
          Z.down=true; Z.st.tode++; A.st.ko++; A.st.koAnteil+=1; 
          feedRoutine(Z.side,Z.n+" fällt gegen "+A.n+" — in "+Math.round(BF_D5.respawnTakte*BF_D5.taktSek)+" s zurück an der Ecke, mit weniger HP.");
          schwebe({x:Z.x,y:Z.y-40,txt:"K.o.",life:.9,crit:true});
        }
        else if(A&&!still)schalteAus(Z,A);
        else { Z.down=true; Z.st.tode++; if(A){A.st.ko++; A.st.koAnteil+=1;} }
        break;
      }
      case "team-raus": if(!still)feed(e.side,name(e.side)+" ist ausgeschieden — seine Orte fallen auf neutral.",true,undefined,"kontrollpunkt"); break;
      case "erobert": if(!still)feed(e.side,name(e.side)+" übernimmt Punkt "+bfPodOrtName(e.ort)+(KP.pod.format==="domination5frei"&&e.ort===BF_D5F.mitte?" — die Mitte zählt doppelt.":"."),true,undefined,"kontrollpunkt"); break;
      // FUENF PUNKTE (17.11.): Respawn -- er steht an seiner Ecke wieder auf (still: nur Zustand).
      case "respawn": { const Z=U_(e.wer); if(Z){ const f=e.hp!=null?e.hp:1; Z.down=false; Z.hp=Math.max(1,Z.max*f); Z.bfHp=f; Z.bfRespawnT=null; const b=bfd5BasisFuer(Z); Z.x=b.x; Z.y=b.y;
        if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"zurück · "+Math.round(f*100)+" % HP",life:1.1});
          if(f<1)feedRoutine(Z.side,Z.n+" ist zurück im Spiel, mit nur noch "+Math.round(f*100)+" % der HP."); } } break; }
      default: break;
    }
  }
  function zeichneBfPodSpuren(){
    if(!bfPodSpuren.length)return;
    ctx.save();
    for(const sp of bfPodSpuren){
      ctx.globalAlpha=Math.max(0,Math.min(1,sp.life/0.5))*.85;
      ctx.strokeStyle=sp.farbe; ctx.lineWidth=sp.dick?3.5:2; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(sp.x1,sp.y1); ctx.lineTo(sp.x2,sp.y2); ctx.stroke();
    }
    ctx.restore();
  }

