  // ================== ZIEL 5: SPEED-SCHACH BEWEGT SICH (stepSchach) ==================
  // Opus-Plan "opus-plan-zehn-disziplinen-alle-kategorien-09-10.md" Abschnitt 5.1 (Platz 5,
  // Movement 80 -> 95, M2+M4). Vierter Zweig in buehnenBewegung() (:art.schach-Gate, PR 0.3
  // hat es leer vorbereitet). Der Motorkommentar bei BUEHNE_ART["speed-schach"] sagt selbst,
  // die Zugfolge sei "eine plausible Zugfolge", keine echte Schachlogik — das AENDERT DIESE
  // FUNKTION NICHT: sie liest nur, was `zeichneSchach()` ohnehin schon liest
  // (a/b.aktuell/runden/brett/side, `schachFokus`, `art.erfolgWort/failWort`), und schreibt
  // ausschliesslich drei neue, praesentationale viz*-Felder. HARTER VERTRAG WIE BEI
  // stepKuer()/stepCypher() (s. dortige Kommentare, woertlich uebernommen): niemals rr(),
  // niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/
  // buehneZeiger/done anfassen — disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese
  // Funktion mit jedem Frame mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  //
  // NUR DAS FOKUS-BRETT (schachFokus) bekommt eine Gleit-/Uhr-Animation: die fuenf Minis
  // zeigen ohnehin nur Kreise auf 6px-Feldern (kein Platz fuer eine sichtbare
  // Gleitbewegung, s. zeichneSchachBrett()), und nur das Fokus-Brett zeichnet echte
  // Figuren-Sprites. Springt die Regie (alle 3s) auf ein anderes Brett, faengt die
  // Animation dort einfach bei ihrem naechsten enthuellten Zug neu an — kein Zustand
  // haengt am vorherigen Fokus, kein Sonderfall noetig.
  //
  // UHR: `schachUhrWert(u,art)` ist dieselbe Formel, die zeichneSchach() bisher als lokale
  // Konstante `uhr` gefuehrt hat (s. dort, jetzt ein Aufruf hierher) — rein praesentational,
  // in keiner Formel gelesen. stepSchach() naehert u.vizUhrAnzeige an diesen Wert an
  // (exponentiell, wie NAECHER() bei stepCypher oben), statt ihn beim naechsten Zug
  // schlagartig zu setzen — genau das macht aus "springt alle 0,5s um 8 oder 20" ein
  // sichtbares Herunterticken (M2/M4).
  const SCHACH_GLEIT_T=0.28, SCHACH_SCHLAG_T=0.18;
  function schachUhrWert(u,art){
    // ECHTE UHR (Speed-Schach Stufe 1, BUEHNE_FLAGS.speedSchachUhr>=1): setz() schreibt die
    // Restzeit nach jedem Zug auf den Rundeneintrag (`r.uhr`) — die Anzeige zeigt dann genau die
    // Uhr, die auch ueber das Brett entscheidet, statt der alten 8/20-s-Kulisse. Vor dem
    // ersten enthuellten Zug stehen 180 s. Ohne Flag fehlt `r.uhr`, und es bleibt beim Bisherigen.
    if(u.runden[0]&&u.runden[0].uhr!=null){
      // BUEHNE MEHR INHALT (29.11.): hat der Gegner am Brett schon die naechste Partie begonnen, steht diese Uhr wieder voll.
      if(bnBloecke(art)>1&&u.aktuell>=0){
        const g=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
        if(g&&bnBlockVon(art,g.aktuell)>bnBlockVon(art,u.aktuell)&&bnLokal(art,u.aktuell)===bnBlockN(art)-1)return SCHACH_UHR_START;
      }
      return u.aktuell>=0&&u.runden[u.aktuell]?u.runden[u.aktuell].uhr:SCHACH_UHR_START;
    }
    let t=180;
    for(let i=0;i<=u.aktuell;i++){ const r=u.runden[i]; if(r)t-=(r.ereignis===art.erfolgWort?8:20); }
    return Math.max(0,t);
  }
  // KANN DIESE UHR NOCH FALLEN? (Speed-Schach Stufe 1) — spoilerfrei aus der bereits
  // enthuellten Restzeit und dem schlechtesten Fall fuer die verbleibenden Zuege (alle
  // schwach). Liest nur u.runden[0..u.aktuell], u.TEMPO und u.ansage. Ohne Flag (kein `uhr`
  // auf den Runden) immer false — S-F2 verhaelt sich dann exakt wie vorher.
  // ================== DUELLE NACHEINANDER (Auftrag s, 28.11.) ==================
  // S-F2 ("das letzte Brett entscheidet"): Ab Zug 6 ist ein Brett vorzeitig entschieden, wenn der Rueckstand groesser ist
  // als das, was der Zurueckliegende in seinen restlichen Zuegen noch holen kann, und der Fuehrende nicht mehr auf Zeit
  // fallen kann. Liefert den Fuehrenden oder null. Rein brettlokal (liest nur u/gegner), unveraendert aus stepBuehne()
  // herausgezogen, damit schachRemisVorab() dieselbe Pruefung faehrt.
  function schachVorzeitigFuehrend(u,gegner,v,art){
    if(u.vizSchachAufgegeben||!(u.aktuell+1>=6&&u.aktuell+1<art.rundenN)||!(gegner.aktuell>=u.aktuell))return null;
    const imRueckstand=v<0?u:(v>0?gegner:null);
    // MIT ECHTER UHR (Speed-Schach Stufe 1) ist ein Punktvorsprung nur dann "uneinholbar", wenn der Fuehrende auch nicht
    // mehr auf Zeit verlieren kann. schachKannNochFallen() liest nur bereits enthuellte Zuege; ohne Flag immer false.
    const fuehrendKandidat=imRueckstand?(imRueckstand===u?gegner:u):null;
    if(imRueckstand&&buehneMaxRestPunkte(imRueckstand,art)<Math.abs(v)&&!schachKannNochFallen(fuehrendKandidat,art))
      return fuehrendKandidat;
    return null;
  }
  // S-F1, brettlokaler Teil: Zug >= SCHACH_REMIS_AB_ZUG, Vorteil nahe null, Brett weder auf Zeit noch vorzeitig entschieden,
  // Gegen-Gate (nur die zweite Seite eines Zugpaars prueft).
  function schachRemisLokal(u,gegner,v,art){
    return u.zeitSieg==null&&!u.schachRemis&&!u.vizSchachAufgegeben
      &&u.aktuell+1>=SCHACH_REMIS_AB_ZUG&&gegner.aktuell>=u.aktuell
      &&Math.abs(v)<SCHACH_REMIS_SCHWELLE;
  }
  // S-F1, Mannschaftsblick: die Brettpunkte der UEBRIGEN, bereits entschiedenen Bretter liegen innerhalb der Toleranz.
  // Der einzige Teil der Schach-Buchung, der von der Enthuellungsreihenfolge abhaengt.
  function schachRemisTeamGleichauf(u,art){
    let team0=0,team1=0;
    for(const x of TEILNEHMER){
      if(x.side!==0||x.brett==null||x.brett===u.brett)continue;
      const y=TEILNEHMER.find(z=>z.side===1&&z.brett===x.brett);
      if(!y)continue;
      const entschieden=(x.aktuell+1>=art.rundenN&&y.aktuell+1>=art.rundenN)
        ||x.vizSchachAufgegeben||x.schachRemis;
      if(!entschieden)continue;
      const px=duellBrettPunkte(art,x);
      team0+=px; team1+=(1-px);
    }
    return Math.abs(team0-team1)<=SCHACH_REMIS_TEAM_TOLERANZ;
  }
  // SCHATTENLAUF AUF DER PARALLELEN ZEITACHSE: faehrt die parallele Warteschlange (Zug 1 aller Bretter, dann Zug 2, ...)
  // trocken durch -- nur `aktuell`, `vizSchachAufgegeben` und `schachRemis`, mit denselben drei Pruefungen wie
  // stepBuehne(), ohne feed(), ohne rr() -- und merkt sich je Brett den Zugindex, an dem das Remis fiel. Danach steht
  // jeder Teilnehmer wieder exakt wie vorher (Felder, die vorher fehlten, werden wieder entfernt).
  function schachRemisVorab(art,queue){
    const plan=new Map();
    const eigen=(u,k)=>Object.prototype.hasOwnProperty.call(u,k);
    const sicher=TEILNEHMER.map(u=>({u,akt:u.aktuell,
      auf:eigen(u,"vizSchachAufgegeben")?{w:u.vizSchachAufgegeben}:null,
      rem:eigen(u,"schachRemis")?{w:u.schachRemis}:null}));
    try{
      for(const u of queue){
        if(!u)continue;
        u.aktuell++;
        if(!u.verlauf)continue;
        const v=u.verlauf[u.aktuell];
        const gegner=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        if(!gegner)continue;
        if(schachVorzeitigFuehrend(u,gegner,v,art)){ u.vizSchachAufgegeben=true; gegner.vizSchachAufgegeben=true; }
        if(schachRemisLokal(u,gegner,v,art)&&schachRemisTeamGleichauf(u,art)){
          u.schachRemis=true; gegner.schachRemis=true; plan.set(u.brett,u.aktuell);
        }
      }
    } finally {
      for(const s0 of sicher){
        s0.u.aktuell=s0.akt;
        if(s0.auf)s0.u.vizSchachAufgegeben=s0.auf.w; else delete s0.u.vizSchachAufgegeben;
        if(s0.rem)s0.u.schachRemis=s0.rem.w; else delete s0.u.schachRemis;
      }
    }
    return plan;
  }
  // ================== BUEHNE MEHR INHALT (29.11.): SPEED-SCHACH ALS MATCH UEBER DREI PARTIEN ==================
  // Je Brett drei Partien zu je `blockN` Zuegen (setz() rechnet jede Partie wie die bisherige Einzelpartie: eigene Uhr, eigenes
  // Blaettchen, Ansage je Partie geplant). Partie-Ergebnis fuer Seite a:
  //   - genau einer hat in DIESER Partie das Blaettchen fallen lassen -> Zeitsieg (1 / 0);
  //   - sonst Remis (½), wenn ab Zug SCHACH_REMIS_AB_ZUG der Partie der Vorteil unter SCHACH_REMIS_SCHWELLE liegt UND der
  //     Matchstand vor dieser Partie ausgeglichen ist (S-F1 auf Brettebene: wer im Match hinten liegt, spielt weiter; der
  //     Mannschaftsblick ueber die anderen Bretter entfaellt, die Entscheidung haengt damit nicht an der Enthuellungsfolge);
  //   - sonst das Vorzeichen des Partie-Vorteils (gleich = ½).
  // Das Brett gewinnt, wer mehr Partiepunkte hat; gleich = Remis (½ : ½). `u.vorteil` traegt die Partiepunkt-Differenz (damit lesen
  // duellBrettPunkte()/duellBrettSieg() und alle Anzeigen den Matchstand), `u.verlauf` den Vorteil INNERHALB der laufenden Partie.
  // `u.summe`/wert() bleiben die eigenen Zugpunkte. Kein rr(), rein aus den fertigen runden[].
  function schachMatchAuswerten(art,a,b){
    const N=bnBlockN(art), P=bnBloecke(art);
    const verlaufA=[], partienA=[], partienB=[];
    let pa=0,pb=0;
    for(let k=0;k<P;k++){
      const fa=a.flaggJePartie?a.flaggJePartie[k]:null, fb=b.flaggJePartie?b.flaggJePartie[k]:null;
      const zeit=(fa!=null)!==(fb!=null);
      const matchGleich=pa===pb;
      let lauf=0, remisZug=null;
      for(let rl=0;rl<N;rl++){
        const ri=k*N+rl;
        lauf+=(a.runden[ri]?a.runden[ri].punkte:0)-(b.runden[ri]?b.runden[ri].punkte:0);
        verlaufA.push(lauf);
        if(remisZug==null&&!zeit&&matchGleich&&rl+1>=SCHACH_REMIS_AB_ZUG&&Math.abs(lauf)<SCHACH_REMIS_SCHWELLE)remisZug=ri;
      }
      let ea, wie;
      if(zeit){ ea=fa==null?1:0; wie="zeit"; }
      else if(remisZug!=null){ ea=0.5; wie="remis"; }
      else { ea=lauf>0?1:lauf<0?0:0.5; wie=lauf===0?"gleich":"vorteil"; }
      pa+=ea; pb+=1-ea;
      partienA.push({nr:k+1, vorteil:lauf, ergebnis:ea, wie, remisZug, stand:[pa,pb]});
      partienB.push({nr:k+1, vorteil:-lauf, ergebnis:1-ea, wie, remisZug, stand:[pb,pa]});
    }
    a.verlauf=verlaufA; b.verlauf=verlaufA.map(v=>-v);
    a.partien=partienA; b.partien=partienB;
    a.matchPunkte=pa; b.matchPunkte=pb;
    a.vorteil=pa-pb; b.vorteil=pb-pa;
  }
  // Partie, die `u` gerade spielt (0-basiert), und die Partiepunkte beider Seiten aus den bereits GESPIELTEN Partien
  // (beide Seiten haben den letzten Zug der Partie enthuellt) -- spoilerfrei fuer Kopf, Brett und Zwischenstand.
  function schachMatchStandLaufend(art,u){
    const gegner=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
    if(!u.partien||!gegner)return {pa:0,pb:0,fertig:0};
    const N=bnBlockN(art), beide=Math.min(u.aktuell,gegner.aktuell)+1;
    const fertig=Math.max(0,Math.min(u.partien.length,Math.floor(beide/N)));
    let pa=0,pb=0; for(let k=0;k<fertig;k++){ pa+=u.partien[k].ergebnis; pb+=1-u.partien[k].ergebnis; }
    return {pa,pb,fertig};
  }
  // Ticker beim Enthuellen: Remis einer Partie und ihr Ende (mit Matchstand). Nur die zweite Seite eines Zugpaars meldet.
  function schachMatchMelden(u,gegner,art){
    if(!u.partien||!(gegner.aktuell>=u.aktuell))return;
    const N=bnBlockN(art), k=bnBlockVon(art,u.aktuell), rl=bnLokal(art,u.aktuell);
    const a=u.side===0?u:gegner, b=u.side===0?gegner:u;
    const pt=a.partien[k]; if(!pt)return;
    const brett="Brett "+((u.brett??0)+1)+", Partie "+(k+1)+" von "+bnBloecke(art);
    const stand=(p)=>fmtBrettpunkte(p.stand[0])+" : "+fmtBrettpunkte(p.stand[1]);
    if(pt.remisZug===u.aktuell){
      feed(null,brett+": Remis vereinbart — ausgeglichenes Endspiel bei ausgeglichenem Match (Matchstand "+stand(pt)+").",
        buehneBahnGrossDrosseln(true,true),undefined,"remis");
    }
    if(rl===N-1){
      const letzte=k===bnBloecke(art)-1;
      const sieger=pt.ergebnis>0.5?a:pt.ergebnis<0.5?b:null;
      const wie=pt.wie==="zeit"?" auf Zeit":pt.wie==="remis"?"":" nach Vorteil";
      const txt=brett+": "+(sieger?sieger.n+" gewinnt"+wie:"Remis")+" — Matchstand "+a.n+" "+stand(pt)+" "+b.n
        +(letzte?".":(Math.abs(pt.stand[0]-pt.stand[1])>bnBloecke(art)-1-k?" (Match entschieden, Partie "+(k+2)+" wird ausgespielt).":"."));
      // Nur Ticker: die Zwischenstand-Karte der folgenden Pause zeigt den Matchstand gross (Sichtpruefung 29.11.).
      feed(sieger?sieger.side:null,txt,false,undefined,letzte?undefined:"zwischenstand");
    }
  }
  // Warteschlange Duell fuer Duell: stabil nach Duell-Schluessel (Rubber, sonst Brett) sortiert; Teilnehmer ohne Brett
  // (Unterzahl-Sicherheitsnetz) ans Ende. Dieselbe Menge, dieselbe Laenge, nur andere Reihenfolge.
  // DAUER NACH KADERGROESSE (30.11.): die nach Duell sortierte Warteschlange stabil nach Block umordnen (Block 1 aller Duelle, dann Block 2).
  function duellQueueBlockweise(queue,art){
    const NB=bnBlockN(art), z=new Map();
    return queue.map((u,i)=>{ const idx=u?(z.get(u)||0):0; if(u)z.set(u,idx+1); return {u,i,b:Math.floor(idx/NB)}; })
      .sort((x,y)=>x.b-y.b||x.i-y.i).map(x=>x.u);
  }
  function duellQueueSortieren(queue){
    const key=(u)=>{ const k=u?(u.rubberIdx??u.brett):null; return k==null?Infinity:k; };
    return queue.map((u,i)=>({u,i,k:key(u)})).sort((a,b)=>a.k-b.k||a.i-b.i).map(x=>x.u);
  }
  // SCHACH ZWEI BRETTER (23.12.): je zwei Duelle zu einer Welle verzahnen -- Halbzug h von Brett A, Halbzug h von Brett B, dann h+1.
  // Die Folge INNERHALB eines Bretts bleibt exakt wie bei duellQueueSortieren() (a, b, a, b), die Gegen-Gates der Enthuellung sehen
  // dieselben Zustaende; Eintraege ohne Brett stehen weiter am Ende. Reine Enthuellungs-Reihenfolge, kein rr().
  function duellQueueWellen(queue){
    const key=(u)=>u?(u.rubberIdx??u.brett??null):null;
    const jeBrett=new Map(), rest=[];
    for(const u of queue){ const k=key(u); if(k==null){ rest.push(u); continue; } if(!jeBrett.has(k))jeBrett.set(k,[]); jeBrett.get(k).push(u); }
    const keys=[...jeBrett.keys()].sort((a,b)=>a-b), wellen=[], out=[];
    for(let i=0;i<keys.length;i+=2){
      const welle=keys.slice(i,i+2), listen=welle.map(k=>jeBrett.get(k));
      for(let h=0;h<Math.max(...listen.map(l=>l.length));h++)for(const l of listen)if(h<l.length)out.push(l[h]);
      wellen.push(welle);
    }
    return {queue:out.concat(rest),wellen};
  }
  // Index der Welle, zu der der Warteschlangen-Eintrag `q` gehoert (ohne Brett: die letzte), bzw. -1 ohne Wellen.
  function schachWelleIndex(q){
    if(!schachWellen||!buehneQueue.length)return -1;
    const u=buehneQueue[Math.max(0,Math.min(q,buehneQueue.length-1))], k=u?(u.rubberIdx??u.brett??null):null;
    const i=schachWellen.findIndex(w=>w.includes(k));
    return i>=0?i:schachWellen.length-1;
  }
  // Die Welle des zuletzt enthuellten Eintrags (vor dem ersten: die erste).
  const schachWelleJetzt=()=>{ const i=schachWelleIndex(buehneZeiger-1); return i<0?null:{i,bretter:schachWellen[i],von:schachWellen.length}; };
  // Takt bis zum naechsten Eintrag: steht sein Brett allein, doppelt so lang, damit es nicht doppelt so schnell zieht.
  function schachWellenTakt(){
    const i=schachWelleIndex(buehneZeiger);
    return i<0?1:SCHACH_WELLEN_TAKT*(schachWellen[i].length>1?1:2);
  }
  // Das Duell, das gerade laeuft (Schluessel = Rubber bzw. Brett des zuletzt enthuellten Eintrags, vor dem ersten der
  // erste), oder null, wenn die Warteschlange nicht Duell fuer Duell laeuft. Fokus/Kamera von Tennis, Fechten und
  // Schach haengen daran, statt alle drei Sekunden auf das knappste Brett zu springen.
  function duellLaufendesBrett(){
    if(!duellQueueNacheinander||!buehneQueue.length)return null;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return null;
    const k=u.rubberIdx??u.brett;
    return k==null?null:k;
  }
  // Duell-Nummer (1-basiert) und Anzahl der Duelle, in der Reihenfolge der Warteschlange.
  function duellNummer(u){
    const keys=[];
    for(const x of buehneQueue){ const k=x?(x.rubberIdx??x.brett):null; if(k!=null&&!keys.includes(k))keys.push(k); }
    const k=u.rubberIdx??u.brett;
    return {nr:keys.indexOf(k)+1,von:keys.length};
  }
  function schachKannNochFallen(u,art){
    if(!u||!u.runden[0]||u.runden[0].uhr==null)return false;
    const jetzt=u.aktuell>=0&&u.runden[u.aktuell]?u.runden[u.aktuell].uhr:SCHACH_UHR_START;
    if(jetzt<=0)return true;
    const rest=art.rundenN-1-u.aktuell;
    return jetzt-rest*schachZugZeit(u,false,u.ansage||"normal")<=0;
  }
  function stepSchach(dt,art){
    if(!TEILNEHMER.length)return;
    const welle=schachWelleJetzt();
    if(welle){   // zwei Bretter im Bild: nur die weich laufende Uhr je Spieler (Zug und Uhrdruck animiert 46-13)
      for(const u of TEILNEHMER){
        if(!welle.bretter.includes(u.brett))continue;
        const ziel=schachUhrWert(u,art);
        if(u.vizUhrAnzeige==null||ziel>u.vizUhrAnzeige)u.vizUhrAnzeige=ziel;
        else u.vizUhrAnzeige+=(ziel-u.vizUhrAnzeige)*(1-Math.exp(-dt/0.4));
      }
      return;
    }
    const fb=schachFokus;
    const a=TEILNEHMER.find(u=>u.side===0&&u.brett===fb);
    const b=TEILNEHMER.find(u=>u.side===1&&u.brett===fb);
    if(a&&b){
      const halb=(a.aktuell+1)+(b.aktuell+1);
      if(a.vizSchachHalb==null){ a.vizSchachHalb=halb; a.vizSchachGlideT=0; }
      else if(halb>a.vizSchachHalb){
        // Neuer Halbzug seit dem letzten Frame enthuellt — die Gleitbewegung faengt von
        // vorn an. Der ZIEHER (wer diesen Halbzug gerade enthuellt bekam, dieselbe Parity-
        // Regel wie `letzterZieher` in zeichneSchach()) bekommt zusaetzlich den Hand-Schlag
        // auf die eigene Uhr — in echtem Blitzschach draueckt, wer gezogen hat, die eigene
        // Taste, nicht der Gegner.
        a.vizSchachHalb=halb; a.vizSchachGlideT=SCHACH_GLEIT_T;
        const zieher=(halb%2===1)?a:b;
        zieher.vizUhrSchlagT=SCHACH_SCHLAG_T;
      } else if(a.vizSchachGlideT>0){
        a.vizSchachGlideT=Math.max(0,a.vizSchachGlideT-dt);
      }
      for(const u of [a,b]){
        if(u.vizUhrSchlagT>0)u.vizUhrSchlagT=Math.max(0,u.vizUhrSchlagT-dt);
        const ziel=schachUhrWert(u,art);
        if(u.vizUhrAnzeige==null)u.vizUhrAnzeige=ziel;
        else u.vizUhrAnzeige+=(ziel-u.vizUhrAnzeige)*(1-Math.exp(-dt/0.25));
      }
    }
  }

  // S-F2 -- "DAS LETZTE BRETT ENTSCHEIDET" (Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F2", Paket 1 "Regie & Bild",
  // Klasse A, nur Speed-Schach). Liefert die SPOILERFREIE obere Schranke dafuer, wie viele
  // Punkte `u` in seinen NOCH NICHT enthuellten Durchgaengen hoechstens noch holen kann --
  // woertlich dieselbe Formel wie der Erfolgszweig von setz() oben (`basis + SPITZENMOMENT*
  // 0,35*buehneWagnisFaktor + PUBLIKUM*0,12`), nur fuer jeden verbleibenden Durchgang einzeln
  // aufsummiert, OHNE je `u.runden[ri]` fuer ri>u.aktuell zu lesen -- die liegen zwar schon
  // vollstaendig berechnet vor (s. "ALLE DURCHGAENGE SOFORT DURCHRECHNEN" in setz()), waeren
  // hier aber ein Blick in die Zukunft (das Ergebnis selbst), nicht nur eine Abschaetzung
  // seiner oberen Grenze. Liest ausschliesslich u.GRUNDLAGE/u.SPITZENMOMENT/u.PUBLIKUM/
  // u.AUSDAUER (bereits beim Bauen gesetzte Sub-Skills) und art.rundenN -- kein rr(), kein
  // neues Feld auf TEILNEHMER, nichts, was wert()/miss-alle-disziplinen.mjs lesen wuerde.
  function buehneMaxRestPunkte(u,art){
    let summe=0;
    for(let ri=u.aktuell+1;ri<art.rundenN;ri++){
      const ermued=1-Math.max(0,(60-u.AUSDAUER))*0.0035*(ri/Math.max(1,art.rundenN-1));
      const basis=(20+u.GRUNDLAGE*0.7)*Math.max(0.4,ermued);
      summe+=Math.max(0,Math.round(basis+u.SPITZENMOMENT*0.35*buehneWagnisFaktor(u)+u.PUBLIKUM*0.12));
    }
    return summe;
  }

  // ===================================================================================
  // SPEED-SCHACH: MINI-BRETT ANKLICKEN PINNT DEN FOKUS (Fable-Plan 05.09., A.5 Regel 2).
  //
  // Nur EIN Weg hier, nicht zwei wie beim Fokus-Doppeln/der Rennplan-Ansage: die sechs
  // Bretter laufen alle gleichzeitig auf der Leinwand, es gibt keine "Kaderleiste
  // steht still, das Feld laeuft"-Asymmetrie, die einen zweiten Weg noetig machte.
  // schachMiniRects wird in zeichneSchach() jedes Bild neu geschrieben (Rechtecke der
  // gerade gezeichneten Mini-Bretter); ein Klick darauf pinnt/loest ueber
  // schachPinUmschalten. Das Fokus-Brett selbst nimmt keinen Klick an — ein Klick
  // DARAUF haette ohnehin nichts zu pinnen (es ist schon im Fokus).
  function verdrahteSchachPin(){
    const leinwand=document.getElementById("cv");
    if(!leinwand)return;
    leinwand.addEventListener("click",ev=>{
      if(!schachKlickMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my=(ev.clientY-r.top)*(leinwand.height/r.height);
      for(const k of schachMiniRects){
        if(Math.abs(mx-k.rx)<=k.halbW&&Math.abs(my-k.ry)<=k.halbH){ schachPinUmschalten(k.i); return; }
      }
      // Opus-Review-Fund (06.09.): Klick auf das GROSSE Brett loest den Pin. Das ist der
      // "zweite Klick" aus Plan A.5 Regel 2 — man klickt genau das Brett wieder an, das
      // man gepinnt hat, denn ein gepinntes Brett steht immer gross in der Mitte und
      // taucht in der Mini-Reihe nicht mehr auf. Ohne Pin macht der Klick nichts.
      const F=schachFokusRect;
      if(schachPin!=null&&F&&mx>=F.x0&&mx<=F.x1&&my>=F.y0&&my<=F.y1){ schachPin=null; }
    });
  }

  // PHASE 2 SCHRITT 2 (06.12.): S-F2 und S-F1 aus dem Duell-Zweig der Enthuellung (stepBuehne() -> duellEnthuellungMelden()).
  // Vorher zwei Abfragen `if(BB().schach&&gegner&&!schachMatch){S-F2}` und `if(...&&schachRemisLokal(...)){S-F1}`;
  // der Aufrufer prueft die gemeinsame Bedingung, hier laufen beide Teile in derselben Reihenfolge. Kein rr().
  function schachEnthuellungEntscheiden(u,gegner,v){
    // S-F2 -- "DAS LETZTE BRETT ENTSCHEIDET" (Fable-Ideen Buehne-Duell 30.09., Abschnitt 4
    // "S-F2", Paket 1 "Regie & Bild", Klasse A, NUR Speed-Schach -- s. buehneMaxRestPunkte()-
    // Kommentar oben fuer die volle Herleitung der oberen Schranke). Ab Zug 6 prueft dieser
    // Zweig, ob der laufende Rueckstand der zurueckliegenden Seite groesser ist als das, was
    // sie in ihren NOCH NICHT enthuellten Zuegen maximal noch holen kann -- wenn ja, kann
    // dieses Brett die Partie nicht mehr drehen. `u.vizSchachAufgegeben` (auf BEIDEN Seiten
    // des Bretts gesetzt) ist ein reines Anzeige-Flag: zeichneSchach() liest es, um die
    // Kamera-Regie auf den noch offenen Brettern zu halten (s. dortiger Kommentar) --
    // nichts davon fliesst in wert()/rr()/u.summe/u.verlauf/u.vorteil, das Brett wird
    // unveraendert bis zum letzten Zug durchgerechnet (genau wie jedes andere). Gate wie
    // bei `vorteilKipptBig` direkt darueber: nur die Seite, deren Gegner diesen Zugindex
    // ebenfalls schon erreicht hat, darf das Flag setzen und die Meldung feuern -- sonst
    // wuerde jede Seite unabhaengig voneinander pruefen und zweimal feuern. Vor Zug 6 und
    // nach dem letzten Zug (dort gilt "BRETT ENTSCHIEDEN" weiter unten) greift der Zweig
    // nicht.
    // Pruefung in schachVorzeitigFuehrend() (s. dort), geteilt mit schachRemisVorab() -- DUELLE NACHEINANDER, 28.11.
    const fuehrend=schachVorzeitigFuehrend(u,gegner,v,BB());
    if(fuehrend){
      u.vizSchachAufgegeben=true; gegner.vizSchachAufgegeben=true;
      feed(fuehrend.side,"Brett "+((u.brett??0)+1)+" vorzeitig entschieden — "+fuehrend.n
        +(duellQueueNacheinander?" liegt uneinholbar vorn.":" liegt uneinholbar vorn, die Kamera bleibt bei den offenen Brettern."),
        buehneBahnGrossDrosseln(true,true),undefined,"entschieden");
    }
    // S-F1 -- REMIS ALS MANNSCHAFTSTAKTIK (Fable-Ideen Buehne-Duell 30.09., Abschnitt 4
    // "S-F1", Klasse B, NUR Speed-Schach -- s. SCHACH_REMIS_AB_ZUG/-SCHWELLE/-TEAM_TOLERANZ-
    // Kommentar oben fuer Herleitung und Kalibrierung aller drei Konstanten). Ab Zug
    // SCHACH_REMIS_AB_ZUG prueft dieser Zweig, ob der laufende Vorteil nahe ausgeglichen ist
    // UND der Teampunktestand (echte Brettpunkte 1/½/0, s. duellBrettPunkte()) unter den
    // BEREITS ENTSCHIEDENEN anderen Brettern (voll enthuellt ODER von S-F2 direkt oberhalb
    // als "vorzeitig entschieden" geflaggt) innerhalb SCHACH_REMIS_TEAM_TOLERANZ beieinander
    // liegt -- "gleichauf" im Sinn von "noch nicht klar abgehaengt", nicht zwingend Ziffer
    // fuer Ziffer identisch (Begruendung der Toleranz: s. Konstanten-Kommentar oben).
    //
    // WARUM "NICHT KLAR ABGEHAENGT" UND NICHT "FUEHRT ODER GLEICHAUF" (Dokument woertlich,
    // aber zweideutig bei zwei Teams): ein Remis braucht IMMER beide Seiten. Liest man den
    // Satz je Seite ("mein Team fuehrt oder liegt gleichauf -> ich nehme das Remis"), ist er
    // fuer die fuehrende Seite IMMER wahr und fuer die zurueckliegende NIE — das Remis haenge
    // dann an nur EINER Zustimmung, obwohl das Dokument an derselben Stelle sagt: "wer
    // zurueckliegt, spielt weiter" (verweigert also die Zustimmung). Symmetrisch gelesen
    // (KEINE Seite darf klar im Nachteil sein, sonst presst sie) bleibt nur ein beidseitig
    // knapper Punktestand — die einzige Lesart, die fuer beide Seiten gleichzeitig zutrifft
    // und damit seitenneutral bleibt (kein `u`/`gegner`-Bias trotz des Enthuellungs-Gates
    // unten, s. dessen Kommentar).
    //
    // `u.schachRemis` (auf BEIDEN Seiten gesetzt) ist das neue Mannschaftswertungs-Flag,
    // gelesen von duellBrettPunkte() (s. dort) -- genau wie bei S-F2 bleiben `u.vorteil`/
    // `u.verlauf`/`u.summe` unangetastet: das Brett wird unveraendert bis zum letzten Zug
    // durchgerechnet (`rr()`/wert() unberuehrt), nur WELCHE Groesse als Brettergebnis fuer
    // die Mannschaftswertung zaehlt, aendert sich. Gate wie bei S-F2/vorteilKipptBig direkt
    // oberhalb: nur die Seite, deren Gegner diesen Zugindex ebenfalls schon erreicht hat,
    // darf pruefen/setzen -- sonst wuerde jede Seite unabhaengig pruefen und doppelt feuern.
    // `u.zeitSieg==null` schliesst ein bereits auf Zeit entschiedenes Brett aus (ein
    // gefallenes Blaettchen ist keine Mannschaftstaktik-Entscheidung); `!u.vizSchachAufgegeben`
    // ist ein reines Sicherheitsnetz (die beiden Schwellen -- "nahe ausgeglichen" hier,
    // "uneinholbar vorn" bei S-F2 -- schliessen sich der Groessenordnung nach ohnehin aus).
    // DUELLE NACHEINANDER (28.11.): die brettlokalen Bedingungen stehen in schachRemisLokal(), der Mannschaftsblick in
    // schachRemisTeamGleichauf(). Laeuft die Warteschlange Brett fuer Brett, sieht der Mannschaftsblick hier einen
    // ANDEREN Stand der uebrigen Bretter als auf der parallelen Zeitachse -- die Entscheidung kommt dann aus
    // `schachRemisPlan` (vorab auf der parallelen Folge gerechnet, schachRemisVorab()), damit die Wertung gleich bleibt.
    if(schachRemisLokal(u,gegner,v,BB())){
      const remis=schachRemisPlan?schachRemisPlan.get(u.brett)===u.aktuell:schachRemisTeamGleichauf(u,BB());
      if(remis){
        u.schachRemis=true; gegner.schachRemis=true;
        feed(null,"Brett "+((u.brett??0)+1)+" endet Remis — ausgeglichenes Endspiel"
          +(schachRemisPlan?": beide Seiten sichern den halben Punkt."
            :", und die Mannschaftswertung steht nach den bereits entschiedenen Brettern gleichauf: beide "
            +"Seiten sichern den halben Punkt."),
          buehneBahnGrossDrosseln(true,true),undefined,"remis");
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): "Blaettchen gefallen" aus dem Duell-Zweig der Enthuellung, Aufruf dort an derselben Stelle.
  function schachEnthuellungFlagg(u,worte,zugStr,statText){
    // BLAETTCHEN GEFALLEN (Speed-Schach Stufe 1, Konzept 3.2 "Narrativ"): der Zug, in dem
    // die Uhr dieses Spielers 0 erreicht hat, wird enthuellt. `r.flagg` steht nur mit
    // BUEHNE_FLAGS.speedSchachUhr>=1 auf dem Rundeneintrag (s. setz()). Ob es das Brett
    // entscheidet, haengt noch an der Uhr des Gegners — deshalb hier nur der Moment selbst,
    // der Brettentscheid kommt wie immer mit "Brett entschieden" darunter.
    feed(u.side,worte.brett+" "+((u.brett??0)+1)+": Blättchen gefallen — "+u.n
      +" überschreitet die Zeit ("+zugStr+").",
      buehneBahnGrossDrosseln(true,true),undefined,"entschieden");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Brett-Paarung in bauBuehne() gezogen (art.duell, je Brett nach `verlauf`),
  // Aufruf dort als `if(art.schach)schachBrettAuswerten(art,a,b);` an derselben Stelle. Kein rr().
  function schachBrettAuswerten(art,a,b){
    // SPEED-SCHACH STUFE 1 — DAS BLAETTCHEN FAELLT (s. BUEHNE_FLAGS/SCHACH_* oben). Ist
    // GENAU EINER der beiden geflaggt, verliert er das Brett auf Zeit — `vorteil`/`verlauf`
    // bleiben unangetastet (sie bleiben die Aktionsqualitaet und die Tauzieh-Anzeige), nur
    // der Brettentscheid bekommt einen zweiten Weg. Beide oder keiner geflaggt: `vorteil`
    // wie bisher, ein Remis bleibt ein Remis. `zeitGegenVorteil` markiert den
    // Botez-Hansen-Fall (der Sieger auf Zeit lag auf dem Brett zurueck) — die Kennzahl,
    // an der Stufe 1 laut Konzept steht oder faellt (Zielband 2-4 % der Bretter).
    // BUEHNE MEHR INHALT (29.11.): drei Partien je Brett -- Partie-Ergebnisse, Matchstand und Brettentscheid aus den
    // Partiepunkten (schachMatchAuswerten()). Der Einzelblock ("alt") laeuft unveraendert den Zweig darunter.
    if(bnBloecke(art)>1){
      schachMatchAuswerten(art,a,b);
    } else if(BUEHNE_FLAGS.speedSchachUhr>=1&&!!a.geflaggt!==!!b.geflaggt){
      a.zeitSieg=!a.geflaggt; b.zeitSieg=!b.geflaggt;
      const siegerVorteil=a.zeitSieg?a.vorteil:b.vorteil;
      a.zeitGegenVorteil=b.zeitGegenVorteil=siegerVorteil<0;
      a.zeitKippt=b.zeitKippt=siegerVorteil<=0;
    }
  }

