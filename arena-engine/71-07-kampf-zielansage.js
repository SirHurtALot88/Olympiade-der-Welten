  // ===================================================================================
  // ZIELANSAGE — die Bedienseite (Kampf-Disziplinen: TDM, Mini-DM, Battlefield — Fechten
  // seit dem Buehnen-Chassis-Wechsel nicht mehr, istKampf() schliesst es jetzt generisch
  // aus, s. BUEHNE_ART.fechten).
  //
  // Bewusst dieselben zwei Auswahlwege wie beim Fokus-Doppeln: auf der Leinwand anklicken
  // ist das, was man will, und die Kaderleiste ist der Weg, der auch dann trifft, wenn
  // zehn Figuren durcheinanderlaufen. Beide fuehren durch EINE Funktion
  // (ansageUmschalten), es gibt also einen Zustand und eine Regel.
  //
  // WARUM NICHT DIESELBEN FUNKTIONEN WIE #685, sondern eigene daneben: der Zustand ist ein
  // anderer (KFOKUS/U statt fsLive/FSTEAM), das Kostenmodell ist ein anderes (Sperre je
  // Ansage statt frei), und die Auswahlregel ist eine andere (der Ruf hat Reichweite).
  // Eine gemeinsame Funktion muesste all das ueber Flags hereinreichen und waere fuer
  // beide Seiten schwerer zu lesen als zwei kurze, ehrliche Fassungen. Was sich WIRKLICH
  // teilen laesst, ist die Klick-Geometrie — die steht deshalb unten in leinwandTreffer()
  // und wird von hier benutzt. Die Basketball-Fassung bleibt trotzdem unangetastet: sie
  // ist frisch vermessen (s. #685), und ein Umbau haette diese Abnahme wieder aufgemacht.
  // MINI-DM AUSGENOMMEN (Broadcast-Audit Runde 2, Punkt 8, 30.09.): `disc==="mini-dm"`
  // durchlaeuft `build()` unveraendert ueber dasselbe Zwei-Seiten-Kampf-Chassis wie TDM/
  // Battlefield (s. Kopfkommentar bei renderMiniDmFfa()), U ist also auch dort gefuellt --
  // `istKampf(disc)&&U.length>0` liess die Zielansage-Zeile deshalb bislang AUCH ueber der
  // Mini-DM-FFA-Ansicht erscheinen, mit dem Text "Gegner auf dem Feld ... anklicken", obwohl
  // Mini-DM kein Feld zeigt (.arenaraum/.kaderleiste/.ctrl sind fuer disc==="mini-dm" per
  // reset() ausgeblendet, s. dort) -- Audit-Fund: "die Kampf-Hilfszeile ... obwohl es kein
  // Feld gibt". `#fokuszeile` selbst haengt nicht unter einem der dort ausgeblendeten
  // Container (eigenes Geschwister-Element), wird also nicht mitversteckt; der Fix sitzt
  // deshalb hier an der Quelle statt an einer weiteren CSS-Ausnahme.
  // POD (02.11.): keine Zielansage — sie gilt fuer "Seite 0 gegen Seite 1", im Vier-Team-FFA ist
  // Seite 0 nicht zwingend das eigene Team, und Gegner gibt es drei.
  const ansageMoeglich=()=>!nurZuschauen&&istKampf(disc)&&disc!=="mini-dm"&&!bfPodAktiv()&&U.length>0;
  // Klick-Geometrie: die Leinwand ist per CSS skaliert, der Klick kommt in CSS-Pixeln —
  // erst auf die Zeichenflaeche zurueckrechnen (cv.width/rect.width), dann die naechste
  // Einheit aus `pool` innerhalb des Greifradius suchen. Getroffen wird die BODEN-Position
  // (u.x/u.y), nicht die um Ausfallschritt/Ausweichen verschobene Zeichenposition — die
  // Bodenposition ist die, die auch Schatten und Team-Ring markieren.
  function leinwandTreffer(leinwand,ev,pool,radius){
    const r=leinwand.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
    const my=(ev.clientY-r.top)*(leinwand.height/r.height);
    let treffer=null,minD=radius;
    for(const g of pool){
      const d=Math.hypot(g.x-mx,g.y-my);
      if(d<minD){ minD=d; treffer=g; }
    }
    return treffer;
  }
  // Ein Klick auf den bereits Angesagten hebt die Ansage auf, ein Klick auf einen anderen
  // ersetzt sie — ein Zustand, kein Stapel. AUFHEBEN IST FREI und loest keine Sperre aus:
  // sonst waere die Sperre eine Falle ("einmal falsch geklickt, sieben Sekunden bestraft")
  // statt der Kosten einer Entscheidung. Nur die Seite 1 (Gegner) ist waehlbar.
  function ansageUmschalten(id){
    if(!ansageMoeglich())return;
    const z=U.find(x=>x.id===id&&x.side===1&&!x.down);
    if(!z)return;
    if(KFOKUS===id){
      KFOKUS=null;
      feed(0,"Zielansage aufgehoben.");
      renderKader();
      return;
    }
    if(KFOKUS_CD>0){
      // Abgelehnt, aber nicht stumm: die Uhr in der Zeile zeigt die Restzeit ohnehin, hier
      // kommt der Grund noch einmal AN DER STELLE, an die geklickt wurde. Nur waehrend der
      // Kampf laeuft — steht er, verfallen Schwebetexte nicht und blieben stehen.
      if(running)schwebe({x:z.x,y:z.y-58,txt:"noch "+Math.ceil(KFOKUS_CD)+" s",life:1.1,crit:true});
      renderKader();
      return;
    }
    KFOKUS=id; KFOKUS_CD=KF_CD;
    // DER RUF. Derselbe Baustein wie "STEAL!"/"BLOCK!" im Basketball (schwebe), nur mit
    // eigener Farbe und Groesse — der Moment des Markierens ist der einzige, in dem die
    // Ansage ein Ereignis ist; danach ist sie ein Zustand (Ring, Linien, Zeile).
    schwebe({x:z.x,y:z.y-58,txt:"FOKUSFEUER!",life:1.7,ansage:true});
    feed(0,"Zielansage: alles auf "+z.n+"!",true,undefined,"zielansage");
    renderKader();
  }
  // Die Zeile unter der Kaderleiste. Sagt in Worten, was Ring und Linien auf der Leinwand
  // zeigen — und traegt die Sperruhr, weil der Preis der Ansage dort hingehoert, wo man
  // die naechste ausloest.
  // Die beiden Bedienelemente, die nur der Zielansage gehoeren, wieder wegraeumen. Wird
  // auch aus dem Basketball-Zweig von renderKader gerufen (s. dort).
  function ansageZeileVerstecken(){
    const weg=document.getElementById("ansageweg"); if(weg)weg.hidden=true;
    const uhr=document.getElementById("ansageuhr"); if(uhr)uhr.hidden=true;
  }
  function renderAnsageZeile(){
    const zeile=document.getElementById("fokuszeile");
    if(!zeile)return;
    const wegBk=document.getElementById("fokusweg");
    const weg=document.getElementById("ansageweg");
    const uhr=document.getElementById("ansageuhr");
    if(!ansageMoeglich()){
      zeile.hidden=true;
      ansageZeileVerstecken();
      return;
    }
    zeile.hidden=false;
    if(wegBk)wegBk.hidden=true; // gehoert dem Basketball-Fokus, hier nie sichtbar
    const z=kfZiel();
    const txt=document.getElementById("fokustext");
    if(!txt)return;
    // Aus Textknoten zusammengesetzt statt innerHTML: der Name kommt aus dem Spielstand
    // und darf nie als Markup ankommen.
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.): die
    // Regel-Erklaerung ("Wer sich dafür aus einem Nahkampf löst …" bzw. die
    // Bedienanleitung im leeren Zustand) wandert in `title`.
    txt.textContent=""; txt.title="";
    if(z){
      const folgen=U.filter(a=>!a.down&&a.side===0&&a.tgt===z).length;
      txt.appendChild(el("i","fmarke"));
      txt.appendChild(document.createTextNode("Zielansage auf "));
      txt.appendChild(el("b",null,z.n));
      txt.appendChild(document.createTextNode(" — "+folgen+" von "+live(0).length+" folgen"));
      txt.title="Wer sich dafür aus einem Nahkampf löst, kassiert den Trennschlag.";
    } else {
      txt.appendChild(document.createTextNode(KFOKUS_CD>0
        ? "Keine Ansage — "+Math.ceil(KFOKUS_CD)+" s"
        : "Keine Ansage"));
      txt.title=KFOKUS_CD>0
        ? "Die nächste Ansage ist in "+Math.ceil(KFOKUS_CD)+" s wieder möglich."
        : "Gegner auf dem Feld oder in der Kaderleiste anklicken — die Eigenen nehmen ihn dann bevorzugt aufs Korn.";
    }
    if(weg)weg.hidden=!z;
    if(uhr){
      uhr.hidden=KFOKUS_CD<=0;
      // --p ist der noch gesperrte Anteil in Prozent: der Ring schrumpft, waehrend die
      // Sperre ablaeuft, und ist genau dann leer, wenn wieder angesagt werden darf.
      uhr.style.setProperty("--p",String(Math.round(KFOKUS_CD/KF_CD*100)));
      const zahl=document.getElementById("ansageuhrzahl");
      if(zahl)zahl.textContent=String(Math.ceil(KFOKUS_CD));
    }
  }
  function verdrahteZielansage(){
    // 1) Kaderleiste, delegiert an den stabilen Container — und aus demselben Grund
    //    mousedown statt click wie beim Fokus-Doppeln: renderKader baut die Kacheln je
    //    Bild neu, ein click faende zwischen Druecken und Loslassen nur noch den Container.
    const box=document.getElementById("kaderR");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-ansageid]"):null;
      if(k){ ev.preventDefault(); ansageUmschalten(Number(k.dataset.ansageid)); }
    });
    // 2) Direkt auf der Leinwand.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!ansageMoeglich())return;
      const treffer=leinwandTreffer(leinwand,ev,U.filter(u=>u.side===1&&!u.down),KF_GREIF);
      if(treffer)ansageUmschalten(treffer.id);
    });
    const weg=document.getElementById("ansageweg");
    if(weg)weg.addEventListener("click",()=>{
      if(!ansageMoeglich()||KFOKUS==null)return;
      KFOKUS=null; feed(0,"Zielansage aufgehoben."); renderKader();
    });
  }

  // MAUS-FOKUS FUERS BEFEHLS-ETIKETT (Broadcast-Audit Runde 2, Punkt 13b, 30.09.): setzt
  // NUR `kampfHoverId` (s. Deklaration oben) -- keine neue Interaktion, keine Aenderung an
  // Ziel/Ansage/KI. Dieselbe Klick-Geometrie wie die Zielansage (leinwandTreffer(), KF_GREIF),
  // aber auf BEIDE Seiten und auf mousemove statt click, weil Hovern kein Ereignis ist,
  // sondern ein Zustand ("gerade darueber" vs. "nicht mehr darueber"). `istKampf(disc)`
  // gatet die Leinwand exklusiv fuer TDM/Mini-DM/Battlefield -- fuer jede andere Disziplin,
  // die dieselbe #cv-Leinwand benutzt, bleibt kampfHoverId ungenutzt (draw() liest sie nur
  // im Kampf-Zweig). mouseleave raeumt auf, falls die Maus die Leinwand ohne ein letztes
  // mousemove-Ereignis auf einer Figur verlaesst.
  function verdrahteKampfHover(){
    const leinwand=document.getElementById("cv");
    if(!leinwand)return;
    leinwand.addEventListener("mousemove",ev=>{
      if(!istKampf(disc)||U.length===0){ kampfHoverId=null; return; }
      const treffer=leinwandTreffer(leinwand,ev,U.filter(u=>!u.down),KF_GREIF);
      kampfHoverId=treffer?treffer.id:null;
    });
    leinwand.addEventListener("mouseleave",()=>{ kampfHoverId=null; });
  }

