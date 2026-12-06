  // ================== QUERSCHNITT: BROADCAST-OPTIK BUEHNEN-DUELL (27.09.), Abschnitt 3 ====
  // docs/design/broadcast-optik-buehne-duell-27-09.md (Branch
  // broadcast-buehne-duell-recherche-27-09), Q1-Q3 -- gemeinsame Bausteine fuer Speed-Schach/
  // Fechten/Tennis. ALLE DREI SIND [Anzeige]: sie lesen ausschliesslich bereits enthuelltes
  // (u.aktuell/u.verlauf[0..aktuell]/u.runden[0..aktuell]/u.treffer), schreiben nie auf
  // summe/runden/aktuell/vorteil/verlauf/treffer/gefechtSieg/lunge/buehneAkt/buehneZeiger/
  // done, rufen nie rr() -- exakt derselbe harte Vertrag wie stepSchach()/stepFechten()/
  // stepTennis() (s. dortige Kommentare). miss-alle-disziplinen.mjs bleibt dadurch per
  // Konstruktion bit-identisch (trotzdem vorher/nachher gemessen, s. PR-Beschreibung).

  // Q1 -- VERLAUFSKURVE (Eval-Graph/Momentum-Linie, [Anzeige, klein]). `u.verlauf` traegt den
  // Verlauf schon (der Bewertungsbalken in zeichneSchach()/zeichneFechten() liest daraus nur
  // den letzten Wert) -- diese Funktion zeichnet ihn zusaetzlich als Flaechenlinie um die
  // Nulllinie, Heimfarbe oberhalb, Gastfarbe unterhalb. Skalierung mit demselben Bodenwert 60
  // wie die bestehenden Bewertungsbalken (`maxV`), NICHT aus `u.vorteil` (Abschnitt 1,
  // Befund 1: `u.vorteil` ist der Endwert und damit ein Spoiler-Leck). Markiert
  // Vorzeichenwechsel mit einem kleinen Punkt -- dieselbe Bedingung wie `vorteilKipptBig`
  // (feed()-Kommentar weiter oben), hier ohne dessen Gegen-Gate: eine gezeichnete Kurve feuert
  // kein feed()-Ereignis und kann sich deshalb nicht doppelt "abfeuern".
  function zeichneVerlaufKurve(x,y,w,h,u){
    if(!u||!u.verlauf||u.aktuell<0)return;
    const n=u.aktuell+1;
    const boden=60;
    const maxV=Math.max(boden,...u.verlauf.slice(0,n).map(v=>Math.abs(v||0)));
    const mitteY=y+h/2;
    const px=(i)=>n<=1?x:x+w*i/(n-1);
    const py=(v)=>mitteY-(h/2)*Math.max(-1,Math.min(1,(v||0)/maxV));
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.strokeStyle="rgba(230,232,240,.22)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x,mitteY); ctx.lineTo(x+w,mitteY); ctx.stroke();
    const flaeche=(farbe,ueber)=>{
      ctx.save();
      ctx.beginPath(); ctx.rect(x,ueber?y:mitteY,w,h/2); ctx.clip();
      ctx.beginPath(); ctx.moveTo(px(0),mitteY);
      for(let i=0;i<n;i++)ctx.lineTo(px(i),py(u.verlauf[i]));
      ctx.lineTo(px(n-1),mitteY); ctx.closePath();
      ctx.fillStyle=farbe; ctx.globalAlpha=0.3; ctx.fill();
      ctx.restore();
    };
    flaeche(css("--home"),true);
    flaeche(css("--away"),false);
    ctx.strokeStyle=css("--home"); ctx.lineWidth=1.4; ctx.beginPath();
    for(let i=0;i<n;i++){ const px_=px(i),py_=py(u.verlauf[i]); if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_); }
    ctx.stroke();
    for(let i=1;i<n;i++){
      if(Math.sign(u.verlauf[i]||0)!==Math.sign(u.verlauf[i-1]||0)){
        ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.arc(px(i),py(u.verlauf[i]),2.2,0,Math.PI*2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // FECHTEN-VARIANTE (Dokument Abschnitt 3, Q1): eine Treffer-Treppe statt einer Vorteils-
  // linie, weil seit F1 (26.09.) der Trefferstand das Ergebnis ist, nicht der Vorteil
  // (`gefechtSieg` liest die Trefferdifferenz, s. Kommentar bei BUEHNE_ART.fechten). Reine
  // Ableitung aus den bereits enthuellten `runden[]` (art.erfolgWort) -- genau das Muster,
  // das der BUEHNE_ART.fechten-Kommentar fuer den ENDGUELTIGEN Trefferstand vorschreibt
  // ("aus den vollstaendigen runden[] gezaehlt, nicht aus u.treffer"), hier fuer jeden
  // Zwischenschritt wiederholt. Liest nie ueber a.aktuell/b.aktuell hinaus.
  function zeichneTrefferTreppe(x,y,w,h,a,b,art){
    if(!a||!b)return;
    const n=Math.max(a.aktuell,b.aktuell)+1; if(n<=0)return;
    const kumuliert=(u)=>{
      let t=0; const arr=[0];
      for(let i=0;i<n;i++){ if(i<=u.aktuell){ const r=u.runden[i]; if(r&&r.ereignis===art.erfolgWort)t++; } arr.push(t); }
      return arr;
    };
    const ka=kumuliert(a), kb=kumuliert(b);
    const maxT=Math.max(1,ka[ka.length-1],kb[kb.length-1]);
    const px=(i)=>x+w*i/n;
    const py=(t)=>y+h-(h*t/maxT);
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const treppenlinie=(arr,farbe)=>{
      ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath();
      for(let i=0;i<arr.length;i++){
        const px_=px(i), py_=py(arr[i]);
        if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_);
        if(i<arr.length-1)ctx.lineTo(px(i+1),py_);
      }
      ctx.stroke();
    };
    treppenlinie(ka,css("--home"));
    treppenlinie(kb,css("--away"));
    ctx.restore();
  }

  // Q2 -- MANNSCHAFTS-LEISTE ([Anzeige, klein]). Ersetzt die Luecke zwischen dem grossen
  // Duellstand (z.B. "2 : 1" bei Speed-Schach) und den Mini-Brettern/-Bahnen/-Plaetzen
  // darunter, die keinen Stand tragen (Tennis) oder ihn nur als Kleintext fuehren (Fechten) --
  // Olympiade-Schach-/Davis-Cup-Tie-Tafel-Konvention (Dokument Abschnitt 2.1/3). `boxen` ist
  // ein Array {fertig, text, farbVar, fokus}, das jede Zeichenfunktion selbst aus ihrem
  // eigenen paar()/fertig() baut -- diese Funktion zeichnet nur, liest nichts selbst.
  function zeichneMannschaftsLeiste(x,y,w,boxen,bh){
    const n=boxen.length; if(!n)return;
    bh=bh||20;
    const gap=4, bw=Math.min(46,(w-(n-1)*gap)/n);
    const startX=x-(bw*n+gap*(n-1))/2;
    const fontPx=Math.max(8,Math.round(bh*0.52));
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    boxen.forEach((b,i)=>{
      const bx=startX+i*(bw+gap);
      ctx.fillStyle=b.fertig?"rgba(255,255,255,.09)":"rgba(255,255,255,.04)";
      ctx.fillRect(bx,y,bw,bh);
      ctx.strokeStyle=b.fokus?"#f2d75a":"rgba(255,255,255,.2)";
      ctx.lineWidth=b.fokus?2:1;
      ctx.strokeRect(bx,y,bw,bh);
      ctx.font=(b.fertig?"800 ":"600 ")+fontPx+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=b.farbVar?css(b.farbVar):"#c7ccd6";
      ctx.fillText(b.text,bx+bw/2,y+bh/2+1);
      // T-N1 SPANNUNGSLEISTE (nur Tennis setzt `spannung`, 0..1 = Wichtigkeit der naechsten
      // Runde, s. tennisDruckStand()): Fuellstand am unteren Innenrand der Box (nicht darunter
      // -- dort ueberdeckt ihn die grosse Nahansicht des Fokus-Platzes), ab 0,5 rot statt gelb.
      // Schach/Fechten setzen das Feld nicht und zeichnen unveraendert.
      if(b.spannung!=null){
        const sy=y+bh-5, sp=Math.max(0,Math.min(1,b.spannung));
        ctx.fillStyle="rgba(255,255,255,.10)"; ctx.fillRect(bx+2,sy,bw-4,4);
        ctx.fillStyle=sp>=TENNIS_DRUCK_ENTSCHEIDUNG?"#e0603c":"#f2d75a";
        ctx.fillRect(bx+2,sy,(bw-4)*sp,4);
      }
    });
    ctx.restore();
  }

  // Q3 -- SPIELERKACHEL MIT PORTRAeT ALS "SPIELER-KAMERA" ([Anzeige, klein-mittel]). Die
  // Arena kennt Portraets schon (portraet(), s. dort) -- die dort verwendete Fassung haengt
  // ein <img> ins DOM, die animierte Buehne zeichnet aber auf Canvas. Eigener, von
  // portraet() unabhaengiger Bild-Cache: einmal laden, danach nur noch drawImage() (Dokument
  // Abschnitt 3, Q3: "kein DOM noetig"). Faellt auf das Kuerzel auf farbigem Grund zurueck,
  // solange kein Bild geladen ist -- derselbe Rueckfall-Gedanke wie bei portraet() ("ein
  // leerer grauer Kasten wuerde aussehen, als sei etwas kaputt").
  const battlePortraitCache=new Map();
  function battlePortraitBild(u){
    let e=battlePortraitCache.get(u.n);
    if(!e){
      const im=new Image();
      e={im,geladen:false,fehler:false};
      im.onload=()=>{e.geladen=true;};
      im.onerror=()=>{e.fehler=true;};
      im.src="/portraits/"+kennungVon(u.n)+".jpg";
      battlePortraitCache.set(u.n,e);
    }
    return e;
  }
  // x/y ist die Mitte der Kachel, groesse die Kantenlaenge in px.
  function zeichneSpielerKachel(u,x,y,groesse,farbVar){
    const e=battlePortraitBild(u);
    ctx.save();
    ctx.beginPath(); ctx.rect(x-groesse/2,y-groesse/2,groesse,groesse); ctx.clip();
    if(e.geladen&&!e.fehler){
      ctx.drawImage(e.im,x-groesse/2,y-groesse/2,groesse,groesse);
    } else {
      ctx.fillStyle=css(farbVar||"--home"); ctx.fillRect(x-groesse/2,y-groesse/2,groesse,groesse);
      ctx.fillStyle="rgba(8,10,14,.5)"; ctx.fillRect(x-groesse/2,y-groesse/2,groesse,groesse);
      ctx.font="700 "+Math.round(groesse*0.38)+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="#f2e9d8"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(u.n.slice(0,2).toUpperCase(),x,y+1);
    }
    ctx.restore();
    ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1.4;
    ctx.strokeRect(x-groesse/2,y-groesse/2,groesse,groesse);
  }
  // BAUCHBINDE beim Fokuswechsel (Dokument Abschnitt 3, Q3: "Beim Fokuswechsel einmal 2s
  // eine Bauchbinde: Name, Slot-Rolle, Bilanz bis hier"). Modulzustand der Regie (kein
  // TEILNEHMER-Feld, genau wie schachFokus/tennisFokus/fechtenFokus selbst) -- `board`
  // haelt fest, welches Brett/welche Bahn/welchen Platz diese Funktion zuletzt gezeigt hat;
  // wechselt er, startet der 2s-Timer neu. Zeigt den Heim-Teilnehmer des neuen Fokus.
  // "Bilanz" zaehlt REIN LESEND aus runden[0..u.aktuell] (Abschnitt 1: nie darueber hinaus).
  const battleBauchbinde={board:null,bis:0};
  function zeichneBauchbinde(board,u,art,x,y,w){
    if(!u)return;
    if(battleBauchbinde.board!==board){ battleBauchbinde.board=board; battleBauchbinde.bis=buehneT+2; }
    if(buehneT>battleBauchbinde.bis)return;
    let stark=0,ges=0;
    for(let i=0;i<=u.aktuell;i++){ const r=u.runden[i]; if(!r)continue; ges++; if(r.ereignis===art.erfolgWort)stark++; }
    const zeile1=u.n+(u.vizSlotLabel?" · "+u.vizSlotLabel:"");
    const zeile2=ges>0?(stark+" von "+ges+" stark"):"";
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    const bh=zeile2?30:20;
    ctx.fillStyle="rgba(8,10,14,.72)"; ctx.fillRect(x-w/2,y-bh/2,w,bh);
    ctx.strokeStyle="rgba(230,232,240,.3)"; ctx.lineWidth=1; ctx.strokeRect(x-w/2,y-bh/2,w,bh);
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
    ctx.fillText(zeile1,x,zeile2?y-6:y);
    if(zeile2){ ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3"; ctx.fillText(zeile2,x,y+8); }
    ctx.restore();
  }

