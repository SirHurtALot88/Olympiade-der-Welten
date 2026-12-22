  // ===================================================================================
  // KADERLEISTE und ENDSTAND.
  //
  // Der Impact-Wert folgt der Struktur, die im Vorbild woertlich im Tooltip steht:
  //   IMP = Kampf + Nutzen - Abzuege
  //   Kampf   = Schaden(gesaettigt) + 95*Ausschaltungen + 35*Beihilfen
  //   Abzuege = 70*Tode + 1,0*Eigenbeschuss
  //   Nutzen  = Heilung + Schild + Kontrolle + Frontlinie, jeweils gesaettigt
  // Die STUECKPREISE (95, 35, 70, 1,0) und die Saettigungsreferenzen (Schaden 650,
  // Heilung 500, Schild 450, Kontrolle 12) stehen dort ausdruecklich. Die Form der
  // Saettigungskurve NICHT — die habe ich an fuenfzehn Datenzeilen angepasst und treffe
  // den Schaden exakt, Kontrolle und Frontlinie aber um rund zehn Prozent daneben.
  // Deshalb steht sie hier als eigene Konstante: sie ist geschaetzt, nicht abgelesen,
  // und faellt sofort auf, wenn jemand sie fuer gesichert haelt.
  // Die Impact-Formel des Vorbilds — ENTZIFFERT, nicht mehr geschaetzt.
  //
  // Chris hat Tooltips geschickt, die je Kategorie den Einzelwert nennen. Damit war die
  // Saettigung nicht mehr zu raten, sondern auszurechnen. Sie ist ueberall dieselbe
  //
  //     Beitrag = Gewicht * (1 - e^(-Menge / Referenz))
  //
  // und die Gewichte fallen als glatte Zahlen heraus. Aus sechs Schadenswerten zwischen
  // 639 und 2379 kommt jedes Mal 450 (Streuung 1,0); aus fuenf Kontrollwerten 170; aus
  // zwei Schildwerten 120; aus sechs Frontlinienwerten 200 bei Referenz 700.
  //
  // Zwei Stuecke hatte ich vorher uebersehen. Erstens den Verfall der Frontlinie: er ist
  // 1 + 0,75 je Tod, was die Tooltips mit 1,00 / 2,50 / 3,25 bei 0 / 2 / 3 Toden exakt
  // bestaetigen. Zweitens "Survival": 60 Punkte dafuer, dass einer den Kampf ueberlebt,
  // sonst null. Ohne das ging Erikas Rechnung nicht auf — mit ihm auf 0,4 genau.
  //
  // Probe ueber 20 Zeilen: 16 stimmen auf unter einen Punkt, und ALLE sechs, zu denen es
  // eine exakte Aufschluesselung gibt, auf 0,6. Die vier Ausreisser sind genau die
  // Zeilen, die ich aus der kleinen Ergebnistabelle abgetippt habe.
  const IMP_G={schaden:450, kontrolle:170, schild:120, heilung:277, frontlinie:200};
  const IMP_R={schaden:650, kontrolle:12,  schild:450, heilung:500, frontlinie:700};
  const IMP_STUECK={ko:95, beihilfe:35, tod:70, eigen:1.0, wieder:134, ueberlebt:60};
  const IMP_KAPPE={wieder:2, weich:900, weichRest:0.45, hart:1400};
  const impS=(x,ref)=>1-Math.exp(-(x||0)/ref);

  function impactVon(u){
    const st=u.st, tode=st.tode||0;
    const kampf = IMP_G.schaden*impS(st.dmg,IMP_R.schaden)
                + IMP_STUECK.ko*(st.ko||0)
                + IMP_STUECK.beihilfe*(st.beihilfe||0);
    const nutzen = IMP_G.heilung*impS(st.heal,IMP_R.heilung)
                 + IMP_G.schild*impS(st.schild,IMP_R.schild)
                 + IMP_G.kontrolle*impS(st.cc,IMP_R.kontrolle)
                 + IMP_G.frontlinie*impS(st.tank,IMP_R.frontlinie)/(1+0.75*tode)
                 + IMP_STUECK.wieder*Math.min(IMP_KAPPE.wieder,st.wieder||0);
    const ueber = tode===0 ? IMP_STUECK.ueberlebt : 0;
    const abzug = IMP_STUECK.tod*tode + IMP_STUECK.eigen*(st.ff||0);
    let w = kampf + nutzen + ueber - abzug;
    if(w>IMP_KAPPE.weich) w = IMP_KAPPE.weich + (w-IMP_KAPPE.weich)*IMP_KAPPE.weichRest;
    return Math.round(Math.min(IMP_KAPPE.hart,w));
  }

  // Impact Zeile fuer Zeile, in derselben Gliederung wie das Vorbild:
  // Kampf, Nutzen, Ueberleben, Abzuege — jeweils mit Menge und Referenz.
  function impZerlegung(u){
    const st=u.st, tode=st.tode||0, z=[];
    const p=(x)=>(x>=0?"+":"")+Math.round(x);
    const kampfD=IMP_G.schaden*impS(st.dmg,IMP_R.schaden);
    const kampfK=IMP_STUECK.ko*(st.ko||0), kampfB=IMP_STUECK.beihilfe*(st.beihilfe||0);
    z.push("KAMPF "+Math.round(kampfD+kampfK+kampfB));
    z.push("  "+p(kampfD)+" Schaden ("+Math.round(st.dmg)+", Sättigung "+IMP_R.schaden+")");
    z.push("  "+p(kampfK)+" Ausschaltungen ("+(st.ko||0)+" × "+IMP_STUECK.ko+")");
    z.push("  "+p(kampfB)+" Beihilfen ("+(st.beihilfe||0)+" × "+IMP_STUECK.beihilfe+")");
    const nH=IMP_G.heilung*impS(st.heal,IMP_R.heilung);
    const nS=IMP_G.schild*impS(st.schild,IMP_R.schild);
    const nC=IMP_G.kontrolle*impS(st.cc,IMP_R.kontrolle);
    const nF=IMP_G.frontlinie*impS(st.tank,IMP_R.frontlinie)/(1+0.75*tode);
    z.push("NUTZEN "+Math.round(nH+nS+nC+nF));
    z.push("  "+p(nH)+" Heilung ("+Math.round(st.heal)+", Sättigung "+IMP_R.heilung+")");
    z.push("  "+p(nS)+" Schild ("+Math.round(st.schild)+", Sättigung "+IMP_R.schild+")");
    z.push("  "+p(nC)+" Kontrolle ("+(Math.round(st.cc*10)/10)+" s, Sättigung "+IMP_R.kontrolle+")");
    z.push("  "+p(nF)+" Frontlinie ("+Math.round(st.tank)+" erlitten, Verfall ×"+(1+0.75*tode).toFixed(2)+")");
    z.push("ÜBERLEBEN "+(tode===0?IMP_STUECK.ueberlebt:0));
    z.push("ABZÜGE −"+Math.round(IMP_STUECK.tod*tode+(st.ff||0)));
    z.push("  −"+IMP_STUECK.tod*tode+" Tode ("+tode+" × "+IMP_STUECK.tod+")");
    const roh=kampfD+kampfK+kampfB+nH+nS+nC+nF+(tode===0?IMP_STUECK.ueberlebt:0)-IMP_STUECK.tod*tode-(st.ff||0);
    if(roh>IMP_KAPPE.weich)z.push("Weicher Deckel: "+Math.round(roh)+" → "+Math.round(IMP_KAPPE.weich+(roh-IMP_KAPPE.weich)*IMP_KAPPE.weichRest));
    return z;
  }

  // ===================================================================================
  // FOKUS-DOPPELN — die Bedienseite.
  //
  // Chris (29.08.): „vllt waere es cool wenn man fokussieren koennte also ich kann zb
  // einen spieler der gegner selektieren und der wird dann mehr von help defense
  // gedoppelt." Die Wirkung selbst sitzt in bewegeSpielerLive (FOKUS_*-Konstanten dort);
  // hier steht nur, WIE man den Spieler waehlt und woran man sieht, dass er gewaehlt ist.
  //
  // ZWEI Wege zur Auswahl, absichtlich beide: auf dem Feld anklicken ist das, was Chris
  // beschreibt — aber die Figuren laufen, und im Getuemmel trifft man daneben. Die
  // Kaderleiste steht still und traegt dieselben Namen. Beide fuehren durch dieselbe
  // Funktion (fokusUmschalten), es gibt also nur einen Zustand und eine Regel.
  //
  // Nur Basketball: es ist die einzige Disziplin mit einer Live-Engine. Football/Hockey/
  // Tennis rechnen ihren Verlauf weiter vorab durch — dort gaebe es waehrend des Spiels
  // gar nichts zu beeinflussen. Verallgemeinert wird, wenn die zweite Live-Disziplin
  // kommt (s. docs/design/battle-arena-multi-disziplin-plan.md), nicht vorher.
  function fokusAuswahlMoeglich(){
    if(nurZuschauen)return false; // Spieltags-Ansicht: gebucht ist ohne Eingriff, s. nurZuschauen
    return !!LIVE()&&istFeldspiel(disc)&&!!fsLive;
  }
  // Liefert den gerade WIRKSAMEN Fokus-Spieler von Seite 0 — automatische Vorgabe oder
  // manuelle Wahl, je nachdem was effektiverFokus() gerade greifen laesst (06.09.-
  // Anschluss, s. Kommentar bei berechneFokusAuto oben). Die Kaderleiste/HUD zeigen
  // damit immer den tatsaechlich gedoppelten Spieler, nicht nur eine manuelle Auswahl.
  function fokusSpieler(){
    if(!fsLive)return null;
    const ziel=effektiverFokus(0);
    if(ziel==null)return null;
    return FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===ziel)||null;
  }
  // Ein Klick auf denselben Spieler hebt den Fokus auf, ein Klick auf einen anderen
  // ersetzt ihn — ein Zustand, kein Stapel. Nur Gegner (side 1) sind zulaessig.
  // fokusManuell=true macht diese Wahl fuer den Rest des Spiels zur massgeblichen: die
  // automatische Vorgabe (berechneFokusAuto, neu bei jedem Viertelwechsel) ueberschreibt
  // sie ab hier nicht mehr, s. effektiverFokus().
  function fokusUmschalten(id){
    if(!fokusAuswahlMoeglich())return;
    const u=FSTEAM[1].find(x=>x.id===id);
    if(!u)return;
    fsLive.fokusManuell=true;
    fsLive.fokusZiel=(fsLive.fokusZiel===id)?null:id;
    renderKader();
  }
  function renderFokusZeile(){
    const zeile=document.getElementById("fokuszeile");
    if(!zeile)return;
    // Nur waehrend eines laufenden Basketballspiels ueberhaupt sichtbar — in TDM/Bahn/
    // Buehne gibt es nichts zu fokussieren, und eine leere Zeile waere nur Rauschen.
    if(!fokusAuswahlMoeglich()){ zeile.hidden=true; return; }
    zeile.hidden=false;
    const u=fokusSpieler();
    // Automatisch vs. manuell in der Statuszeile unterscheiden — sonst sieht ein Manager
    // eine Markierung entstehen, die er nie gesetzt hat, und haelt es fuer einen Fehler.
    const manuell=!!fsLive.fokusManuell;
    // Zusammengesetzt aus Textknoten statt innerHTML: der Name kommt aus dem Spielstand
    // und darf nie als Markup ankommen.
    const txt=document.getElementById("fokustext");
    if(!txt)return; // Opus-Review-Fund (30.08.): gleicher Null-Guard wie bei `zeile` oben
    txt.textContent="";
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.): die
    // Bedienhinweiszeile stand vorher als voller Satz dauerhaft im Bild, groesser als die
    // Tabellenschrift. Der Name/Zustand bleibt sichtbar, die Bedienungsanleitung wandert
    // in `title` (native Tooltip bei Hover).
    if(u){
      txt.appendChild(el("i","fmarke"));
      txt.appendChild(document.createTextNode(manuell?"Fokus-Doppeln auf ":"Automatisches Fokus-Doppeln auf "));
      txt.appendChild(el("b",null,u.n));
      txt.title=manuell
        ?"Die Hilfsverteidigung geht bevorzugt auf ihn. Anklicken hebt die Ansage auf."
        :"Stärkster Gegenspieler, automatisch vorgegeben; anklicken übernimmt die Wahl manuell.";
    } else {
      txt.appendChild(document.createTextNode("Kein Fokus"));
      txt.title="Gegnerischen Spieler auf dem Feld oder in der Kaderleiste anklicken, um ihn doppeln zu lassen.";
    }
    const weg=document.getElementById("fokusweg");
    if(weg)weg.hidden=!u;
  }
  function verdrahteFokusAuswahl(){
    // 1) Kaderleiste, delegiert an den (stabilen) Container.
    //
    // WARUM mousedown UND NICHT click: renderKader() baut die Kacheln bei jedem Bild neu
    // (box.textContent="" und dann frisch), waehrend das Spiel laeuft — also rund
    // sechzigmal je Sekunde. Ein `click` wird aber erst dem naechsten GEMEINSAMEN
    // VORFAHREN von mousedown- und mouseup-Ziel zugestellt; wird die Kachel zwischen
    // Druecken und Loslassen ersetzt, ist dieser Vorfahr der Container, und die Kachel
    // (samt data-fokusid) ist im Ereignis nicht mehr zu finden — der Klick geht in den
    // meisten Faellen ins Leere. Nachgemessen mit Playwright, das dieselbe Stelle als
    // "element was detached from the DOM" meldete. mousedown wird dagegen der Kachel
    // zugestellt, die im Moment des Druckens unter dem Zeiger liegt; die gibt es immer.
    // Der saubere Gegenentwurf waere, renderKader die Kacheln wiederverwenden zu lassen
    // statt sie neu zu bauen — das betrifft alle vier Disziplin-Familien und ist eine
    // eigene Aufraeum-Aufgabe, nicht diese.
    const box=document.getElementById("kaderR");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-fokusid]"):null;
      if(k){ ev.preventDefault(); fokusUmschalten(Number(k.dataset.fokusid)); }
    });
    // 2) Direkt auf dem Feld. Die Leinwand ist per CSS skaliert, der Klick kommt in
    //    CSS-Pixeln — erst auf die Zeichenflaeche zurueckskalieren (cv.width/rect.width),
    //    dann den naechsten GEGNER innerhalb eines Greifradius suchen. Getroffen wird die
    //    Bodenposition (u.x/u.y), nicht die um Hop/Wobble verschobene Zeichenposition:
    //    die Bodenposition ist die, die auch der Schatten und der Team-Ring markieren.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!fokusAuswahlMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx0=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my0=(ev.clientY-r.top)*(leinwand.height/r.height);
      const mk=feldKameraInvers(mx0,my0), mx=mk.x, my=mk.y; // KAMERA-MODUL: Klick ins Feld zurueckrechnen
      let treffer=null,minD=FOKUS_GREIF_RADIUS;
      for(const g of FSTEAM[1]){
        const d=Math.hypot(g.x-mx,g.y-my);
        if(d<minD){ minD=d; treffer=g; }
      }
      if(treffer)fokusUmschalten(treffer.id);
    });
    const weg=document.getElementById("fokusweg");
    // "Kein Fokus" ist ebenfalls eine manuelle Entscheidung (Chris will explizit KEIN
    // Doppel) — auch sie muss die automatische Vorgabe fuer den Rest des Spiels
    // aussetzen, sonst kaeme sie beim naechsten Viertelwechsel klammheimlich zurueck.
    if(weg)weg.addEventListener("click",()=>{ if(fsLive){fsLive.fokusManuell=true;fsLive.fokusZiel=null;} renderKader(); });
  }

  // ===================================================================================
  // RENNPLAN-ANSAGE — die Bedienseite.
  //
  // Die Wirkung selbst steht bei planWechsel() (dort auch, warum `ab` beim Wechsel
  // geklemmt wird und warum es kein zusaetzliches Kontingent gibt); hier steht nur, WIE
  // man einen Laeufer waehlt und ihm einen Plan ansagt.
  //
  // ZWEI WEGE, dieselben zwei wie beim Fokus-Doppeln und aus demselben Grund: auf der
  // Bahn anklicken ist das Naheliegende, aber die Figuren laufen — und die Kamera zoomt
  // dabei auch noch (kameraUpdate). Die Kaderleiste steht still und traegt dieselben
  // Namen. Beide fuehren durch rennplanWaehlen(), es gibt also einen Zustand und eine
  // Regel. Die eigentliche Ansage laeuft danach ueber die Knopfreihe: drei Plaene je
  // Bahn, sie heissen ueberall anders (Von vorn/Windschatten/Schlusssprint im Sprint,
  // Gleichmass/Negativ-Split/Attacke im Zeitfahren ...), also werden sie aus BAHN_ART
  // gelesen statt fest verdrahtet.
  //
  // NUR DIE EIGENE SEITE. Einem gegnerischen Laeufer etwas anzusagen ergibt keinen Sinn
  // — das ist die genaue Umkehrung des Fokus-Doppelns, das nur Gegner zulaesst.
  const BAHN_GREIF_RADIUS=30;
  function rennplanMoeglich(){ return !nurZuschauen&&istBahn(disc)&&LAEUFER.length>0; }
  // `fertig==null` gehoert in die Abfrage, nicht nur in den Klick: wer waehrend der
  // offenen Ansage ins Ziel laeuft oder ausscheidet, ist nicht mehr ansprechbar — die
  // Zeile faellt dann von selbst auf ihren Hinweistext zurueck, statt Knoepfe zu zeigen,
  // die nichts mehr tun.
  function rennplanLaeufer(){
    if(bahnWahl==null)return null;
    return LAEUFER.find(u=>u.id===bahnWahl&&u.fertig==null)||null;
  }
  // Ein Klick auf denselben Laeufer schliesst die Ansage, ein Klick auf einen anderen
  // wechselt sie — ein Zustand, kein Stapel. Wer im Ziel oder ausgeschieden ist
  // (fertig!=null), ist nicht mehr ansprechbar.
  function rennplanWaehlen(id){
    if(!rennplanMoeglich())return;
    const u=LAEUFER.find(x=>x.id===id&&x.seite===0&&x.fertig==null);
    if(!u)return;
    bahnWahl=(bahnWahl===id)?null:id;
    renderKader();
  }
  function rennplanAnsagen(planId){
    const u=rennplanLaeufer();
    if(!u||u.seite!==0||u.fertig!=null)return false;
    if(!planWechsel(u,planId))return false;
    const p=BA().plaene[planId];
    // DER RUF IM MOMENT DES WECHSELS — das Gegenstueck zu "STEAL!"/"BLOCK!" im
    // Basketball. Er haengt am Laeufer (_laeufer), nicht in der Bildmitte: bei zwoelf
    // Laeufern muss man sehen, WER umgestellt hat, nicht nur DASS jemand. Wo genau er
    // neben dem Kopf landet, entscheidet zeichneSpurt (s. dort) — hier steht nur, an
    // wen er gehoert.
    schwebe({...laeuferSchwebeXY(u,-56),txt:p.label.toUpperCase()+"!",
             life:1.35,ansage:true,_laeufer:u.id});
    feed(u.side,u.n+" bekommt "+p.label.toUpperCase()+" angesagt — bei "
      +Math.round(u.pos*100)+" % der Strecke.");
    renderKader();
    return true;
  }
  // Die Knopfreihe wird NICHT je Bild neu gebaut. renderKader laeuft waehrend des Rennens
  // sechzigmal je Sekunde durch (s. der Kommentar beim Fokus-Klick oben) — ein Knopf, der
  // zwischen mousedown und mouseup ersetzt wird, verschluckt seinen Klick. Deshalb: eine
  // Signatur aus allem, was die Zeile zeigt; aendert sie sich nicht, bleibt das DOM stehen.
  let rennplanSig="";
  function renderRennplanZeile(){
    const zeile=document.getElementById("rennplanzeile");
    if(!zeile)return;
    if(!rennplanMoeglich()){ zeile.hidden=true; rennplanSig=""; return; }
    zeile.hidden=false;
    const u=rennplanLaeufer();
    const sig=bahnDisc+"|"+(u?u.id+"|"+u.plan:"-");
    if(sig===rennplanSig)return;
    rennplanSig=sig;
    const txt=document.getElementById("rennplantext");
    const knoepfe=document.getElementById("rennplanknoepfe");
    const zu=document.getElementById("rennplanzu");
    if(!txt||!knoepfe)return;
    zeile.setAttribute("data-leer",u?"0":"1");   // 16.12.: ohne gewaehlten Laeufer steht nur der Platzhalter; das neue HUD blendet ihn aus (CSS)
    // Aus Textknoten zusammengesetzt statt per innerHTML: die Namen kommen aus dem
    // Spielstand und duerfen nie als Markup ankommen (dieselbe Regel wie bei der
    // Fokuszeile daneben).
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.).
    txt.textContent=""; txt.title=""; knoepfe.textContent="";
    if(!u){
      txt.appendChild(document.createTextNode("Rennplan-Ansage"));
      txt.title="Eigenen Läufer auf der Bahn oder in der Kaderleiste anklicken.";
      if(zu)zu.hidden=true;
      return;
    }
    const P=BA().plaene||{};
    txt.appendChild(el("i","amarke"));
    txt.appendChild(el("b",null,u.n));
    txt.appendChild(document.createTextNode(" läuft "));
    txt.appendChild(el("b",null,(P[u.plan]||{}).label||"—"));
    txt.appendChild(document.createTextNode(" — ansagen:"));
    for(const id of Object.keys(P)){
      const b=el("button","rpknopf"+(id===u.plan?" an":""),P[id].label);
      b.type="button";
      b.dataset.plan=id;
      b.setAttribute("aria-pressed",id===u.plan?"true":"false");
      b.title=P[id].text||"";
      knoepfe.appendChild(b);
    }
    if(zu)zu.hidden=false;
  }
  function verdrahteRennplanAnsage(){
    // 1) Kaderleiste, linke (eigene) Seite. mousedown statt click aus genau dem Grund,
    //    der beim Fokus-Doppeln ausfuehrlich steht: die Kacheln werden je Bild neu gebaut.
    const box=document.getElementById("kaderL");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-planid]"):null;
      if(k){ ev.preventDefault(); rennplanWaehlen(Number(k.dataset.planid)); }
    });
    // 2) Direkt auf der Bahn. Zurueckskalieren wie beim Fokus-Klick; getroffen wird die
    //    ZEICHENposition (camX/bahnY, inklusive des Versatzes fuer schon Eingelaufene),
    //    denn das ist die Figur, die der Nutzer unter dem Zeiger sieht.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!rennplanMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my=(ev.clientY-r.top)*(leinwand.height/r.height);
      let treffer=null,minD=BAHN_GREIF_RADIUS;
      for(const u of LAEUFER){
        if(u.seite!==0||u.fertig!=null)continue;
        const p=laeuferXY(u); const d=Math.hypot(p.x-mx,p.y-my);
        if(d<minD){ minD=d; treffer=u; }
      }
      if(treffer)rennplanWaehlen(treffer.id);
    });
    // 3) Die Knopfreihe. Auch hier delegiert und auf mousedown — die Reihe selbst steht
    //    zwar still (s. rennplanSig), aber der Container ist der stabile Anker.
    const knoepfe=document.getElementById("rennplanknoepfe");
    if(knoepfe)knoepfe.addEventListener("mousedown",ev=>{
      const b=ev.target.closest?ev.target.closest(".rpknopf[data-plan]"):null;
      if(b){ ev.preventDefault(); rennplanAnsagen(b.dataset.plan); }
    });
    const zu=document.getElementById("rennplanzu");
    if(zu)zu.addEventListener("click",()=>{ bahnWahl=null; renderKader(); });
  }

