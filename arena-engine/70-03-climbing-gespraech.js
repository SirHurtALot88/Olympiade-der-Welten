  // <hash-aus> CLIMBING GESPRAECH (26.12., docs/design/climbing-kurzfassung-26-12.md Abschnitt 3): Gorrak und Vex reden ueber die ganze Kurzfassung
  // miteinander. EINE Wette traegt den Abend (vier Einsaetze zur Wahl): Gorrak setzt auf die staerkere Hauptfigur, Vex dagegen. Dazwischen geht der Streit
  // ueber den Einsatz weiter (faden), wird vom Geschehen unterbrochen (EREIGNIS) und am Ende eingeloest (loesung). Nur Text, reine Anzeige.
  // Auswahl ohne Zufall und ohne Speicher aus der Kennung des Drehbuchs: zwei Zuschauer lesen dasselbe. Textregeln: docs/design/kommentar-stil-12-12.md.
  // KG-REIN-ANFANG (tests/climbing-gespraech.test.ts loest diesen Block heraus)
  // Zeile = "G:..." (Gorrak) oder "V:..." (Vex). {f} Gorraks Wahl, {g} Vex' Wahl, {a} Akteur, {b} Ziel; Namen nur als eigener Ruf.
  const KG_WETTEN=[
    {name:"zeche",
      vorstellung:["V:Guten Abend. Heute wird geklettert und gefallen.","G:{f}! Mein Geld ist gesetzt!","V:Dann nehme ich das Gegenteil. {g}!","G:Wer verliert, zahlt die Zeche!","V:Dann trinke ich heute teuer."],
      faden:[
        ["V:Du schuldest mir noch drei Runden.","G:Zwei! Eine hast du verschüttet!"],
        ["G:Ich trinke nur aus dem Fass!","V:Das Fass zahlst du dann auch."],
        ["V:Ich habe schon mal bestellt.","G:Es ist noch nichts entschieden!"],
        ["G:Letztes Mal hast du geschummelt!","V:Ich habe gewonnen. Das verwechselst du."],
        ["V:Der Wirt winkt schon freundlich.","G:Der winkt mit meiner Rechnung!"]],
      vorn_g:["G:{f}! Riechst du schon das Bier?","V:Ich rieche nur Übermut."],
      vorn_v:["V:{g}! Ich nehme den Roten.","G:Noch steht nichts auf dem Tisch!"],
      loesung_g:["G:{f}! Zuerst oben! Du zahlst!","V:Einmal in all den Jahren. Schön.","G:Das wird ein langer Abend!","V:Ich zahle. Trinken musst du allein."],
      loesung_v:["V:{g}! Zuerst oben. Ich habe Durst.","G:Das war reines Glück!","V:Glück schmeckt ausgezeichnet.","G:Gut! Dann zahle ich eben einmal!","V:Wieder einmal, Gorrak."],
      nach_g:[["V:Wie viel trinkst du eigentlich?","G:Mehr, als du dabeihast!"],["G:Und danach will ich Braten!","V:Vom Braten war nie die Rede."]],
      nach_v:[["G:Nimm wenigstens einen kleinen Becher!","V:Ich nehme das Fass."],["V:Hast du genug Münzen dabei?","G:Ich habe eine Axt dabei!"]],
      schluss_g:["V:Gute Nacht. Ich muss leider zahlen.","G:Und ich muss trinken!"],
      schluss_v:["G:Kann ich das auch abarbeiten?","V:Der Wirt hat genug Ärger. Gute Nacht."]},
    {name:"stiefel",
      vorstellung:["G:Endlich wieder eine Wand! Keine Ausreden!","V:Unten liegen Matten. Sie sind dünn.","G:{f}! Darauf wette ich!","V:{g}! Ich halte dagegen.","G:Der Verlierer putzt die Stiefel!"],
      faden:[
        ["V:Wann hast du deine zuletzt geputzt?","G:Da klebt noch mein letzter Sieg dran!"],
        ["G:Meine Stiefel sollen glänzen!","V:Ich zeige dir gern, wie das geht."],
        ["V:Meine Stiefel sind aus Drachenleder.","G:Der Drache hat sich auch nie beschwert!"],
        ["G:'87 hab ich barfuß gewonnen!","V:Das erklärt den Geruch der Stiefel."],
        ["V:Ich höre dich schon schrubben.","G:Das sind meine Zähne!"]],
      vorn_g:["G:{f}! Vorn! Hol den Lappen!","V:Der Lappen wartet. Ich auch."],
      vorn_v:["V:{g}! Da glänzt schon etwas.","G:Das ist Schweiß! Kein Glanz!"],
      loesung_g:["G:{f}! Zuerst oben! Du putzt!","V:Ich lasse putzen. Das geht schneller.","G:Das war nicht abgemacht!","V:Du hättest es aufschreiben sollen."],
      loesung_v:["V:{g}! Zuerst oben. Die Bürste, Gorrak.","G:Morgen! Nicht vor allen Leuten!","V:Gerade vor allen Leuten.","G:Gib schon her!","V:Den linken zuerst."],
      nach_g:[["G:Und vergiss die Sohlen nicht!","V:Da unten bewegt sich etwas."],["V:Reicht auch einmal abspülen?","G:Geschrubbt wird! Zweimal!"]],
      nach_v:[["V:Da ist noch ein Fleck.","G:Der war schon immer da!"],["G:Gilt drüberwischen auch?","V:Bei dir gilt gar nichts."]],
      schluss_g:["V:Gute Nacht. Ich brauche Handschuhe.","G:Und eine Zange!"],
      schluss_v:["V:Schöner Abend. Schöne Stiefel.","G:Erzähl das bloß keinem!"]},
    {name:"lob",
      vorstellung:["V:Willkommen an der Wand. Noch stehen alle.","G:{f}! Daran gibt es nichts zu rütteln!","V:{g}! Ich rüttle mal.","G:Der Verlierer lobt den anderen! Laut!","V:Das wird dir wehtun."],
      faden:[
        ["V:Hast du je jemanden gelobt?","G:Meinen Hammer! Jeden Morgen!"],
        ["G:Leg dir schöne Worte zurecht!","V:Für dich? Das wird kurz."],
        ["V:Üb doch mal. Kluge Vex.","G:Da klemmt mir der Kiefer!"],
        ["G:Loben ist nichts für Krieger!","V:Verlieren offenbar schon."],
        ["V:Ich nehme auch ein Gedicht.","G:Was reimt sich auf Beule?"]],
      vorn_g:["G:{f}! Vorn! Fang an zu loben!","V:Ich suche noch. Ich finde nichts."],
      vorn_v:["V:{g}! Ich höre, Gorrak.","G:Noch sag ich kein Wort!"],
      loesung_g:["G:{f}! Zuerst oben! Jetzt lob mich!","V:Also gut. Du bist sehr laut.","G:Das ist doch kein Lob!","V:Mehr war nicht zu finden."],
      loesung_v:["V:{g}! Zuerst oben. Ich höre, Gorrak.","G:Vex ist gar nicht so dumm.","V:Lauter. Hinten hört man nichts.","G:Gar nicht so dumm!","V:Das rahme ich mir ein."],
      nach_g:[["G:Noch ein Lob! Das zählte nicht!","V:Du bist pünktlich. Meistens."],["V:Ich bin noch ganz erschöpft.","G:Von einem einzigen Satz?"]],
      nach_v:[["V:Sag es ruhig noch einmal.","G:Ich hab schon Halsweh!"],["G:Das bleibt aber unter uns!","V:Unter uns und dem Publikum."]],
      schluss_g:["V:Gut gemacht, Gorrak. Gute Nacht.","G:Ha! Noch ein Lob!"],
      schluss_v:["G:So was wette ich nie wieder!","V:Das sagst du jedes Mal. Gute Nacht."]},
    {name:"stuhl",
      vorstellung:["G:Da ist die Wand! Hoch mit euch!","V:Und wir bleiben schön sitzen.","G:{f}! Da setz ich drauf!","V:{g}! Da setze ich dagegen.","G:Wer verliert, kommentiert nächstes Mal im Stehen!"],
      faden:[
        ["G:Der Stuhl gehört sowieso mir!","V:Darum wackelt er auch."],
        ["V:Stehen soll sehr gesund sein.","G:Dann steh doch! Fang gleich an!"],
        ["G:'87 hab ich drei Tage gestanden!","V:Du hast den Ausgang gesucht."],
        ["V:Ich bringe ein Kissen mit.","G:Auf meinen Stuhl? Niemals!"],
        ["G:Mir tut schon der Rücken weh!","V:Das nenne ich Vorahnung."]],
      vorn_g:["G:{f}! Vorn! Steh schon mal auf!","V:Danke. Ich sitze gut."],
      vorn_v:["V:{g}! Vorn. Mein Kissen, bitte.","G:Finger weg vom Stuhl!"],
      loesung_g:["G:{f}! Zuerst oben! Du stehst!","V:Dann lehne ich mich eben an.","G:Anlehnen gilt nicht!","V:Dann lehne ich mich an dich."],
      loesung_v:["V:{g}! Zuerst oben. Steh auf, Gorrak.","G:Nächstes Mal! So war es abgemacht!","V:Ich wollte es nur einmal sehen.","G:Ich sitze, solange ich kann!"],
      nach_g:[["V:Bekomme ich wenigstens einen Hocker?","G:Einen Eimer! Umgedreht!"],["G:Stehen macht hart!","V:Dann hast du viel gesessen."]],
      nach_v:[["G:Kann ich den Stuhl kaufen?","V:Von welchem Geld?"],["V:Stehst du lieber links oder rechts?","G:Vor der Tür!"]],
      schluss_g:["V:Gute Nacht. Ich sitze noch kurz.","G:Genieß es! Das letzte Mal!"],
      schluss_v:["G:Dann steh ich eben! Wie ein Turm!","V:Wie ein schiefer. Gute Nacht."]}
  ];
  // Wortwechsel zum Geschehen. n = unbeteiligt an der Wette, g/v = Gorraks/Vex' Wahl ist der Akteur, gb/vb = Gorraks/Vex' Wahl ist das Ziel.
  const KG_EREIGNIS={
    sturz:{n:[["G:Abgeflogen! Das hört man bis hier!","V:Der Fels klingt unverletzt."],["V:Oh. Loslassen war die falsche Idee.","G:Hoch mit dir! Die Wand wartet!"],["G:Gefallen! Und sofort weiter!","V:Weiter ja. Nur weiter unten."]],
      g:[["G:Nein! {a}! Nicht jetzt!","V:Jetzt passt es mir sehr gut."],["V:Da fällt dein Einsatz, Gorrak.","G:Das war Schwungholen!"]],
      v:[["G:{a}! Danke schön!","V:Das habe ich nicht gesehen."],["V:Widerlich. Das war mein Einsatz.","G:Ha! Den hebt keiner mehr auf!"]]},
    rutsch:{n:[["G:Abgerutscht! So kurz vor der Kante!","V:Kurz davor ist auch daneben."],["V:Fast oben. Fast zählt hier nicht.","G:Finger in den Fels! Zupacken!"]],
      g:[["G:{a}! Krallen ausfahren!","V:Dafür ist es etwas spät."]], v:[["V:Das war nur ein Anlauf.","G:Rückwärts? Herrlich!"]]},
    wackel:{n:[["V:Die Brücke schwankt. Der Mut auch.","G:Augen zu und rüber!"],["G:Nicht nach unten gucken!","V:Zu spät."],["V:Wer hat diese Brücke geprüft?","G:Die hält! Fast immer!"]],
      g:[["V:Dein Einsatz schwankt, Gorrak.","G:Der schunkelt nur!"]], v:[["G:{a}! Da wackelt dein Einsatz!","V:Er wackelt mit Anstand."]]},
    fehlgriff:{n:[["G:Daneben! Der Griff war doch da!","V:Der Griff schon. Die Hand nicht."],["V:Ins Leere gegriffen. Wie ich beim Gehalt.","G:Nochmal! Und fester!"],["G:Zupacken! Nicht anklopfen!","V:Vielleicht macht ja jemand auf."]],
      g:[["V:Dein Favorit greift ins Leere.","G:Der Griff ist schuld!"]], v:[["G:{a}! Daneben! Weiter so!","V:Man wird ja mal tasten dürfen."]]},
    umplan:{n:[["V:Ein neuer Weg. Der alte war belegt.","G:Mitten durch! Das ist ein Weg!"],["G:Falsche Route! Umdrehen!","V:Immerhin eine Entscheidung."]],
      g:[["V:Dein Favorit sucht den Ausgang.","G:Das ist eine Abkürzung!"]], v:[["G:{a}! Verlaufen! An einer Wand!","V:Das nennt man Weitblick."]]},
    rangel:{n:[["G:Gerangel! Ellbogen raus!","V:Bitte und danke dauert zu lange."],["V:Es wird eng da drüben.","G:{a}! Mach dich breit!"]],
      g:[["G:{a}! Weggedrückt! Sauber!","V:Sauber ist ein großes Wort."]], v:[["V:{a}! Mit Nachdruck. Schön.","G:Das war doch ein Foul!"]],
      gb:[["G:Das war ein Foul!","V:Das war ein Ellbogen. Ganz sauber."]], vb:[["G:Abgedrängt! Wunderbar!","V:Das Gesicht merke ich mir."]]},
    ueberholt:{n:[["G:{a}! Außen vorbei! Das ist Mut!","V:Oder jemand wartet unten mit Schulden."],["V:{b}! Da fehlt jetzt ein Platz.","G:Vorbei ist vorbei! Weiter!"]],
      g:[["G:{a}! Vorbei! Weiter so!","V:Eine Figur weniger. Viele bleiben."]], v:[["V:{a}! Ganz unauffällig vorbei.","G:Ich hab es genau gesehen!"]],
      gb:[["V:Dein Favorit wird gerade überholt.","G:Nur geliehen! Der Platz ist geliehen!"]], vb:[["G:{b}! Überholt! Ha!","V:Das war Höflichkeit."]]},
    zieht:{n:[["V:Da hilft jemand. Was kostet das?","G:Das nennt man Mannschaft, Vex!"],["G:Zieh! Nicht streicheln!","V:Umsonst macht das hier niemand."]],
      g:[["G:{a}! Und zieht noch jemanden hoch!","V:Großzügig. Das kostet Zeit."]], v:[["V:Mein Einsatz trägt jetzt andere.","G:Selber schuld! Ballast!"]],
      gb:[["V:Dein Favorit lässt sich tragen.","G:Kräfte sparen! Das ist schlau!"]], vb:[["G:Hochgezogen! Das gilt nicht!","V:Freunde muss man haben."]]},
    schiebt:{n:[["G:Schieb! Fester!","V:So kommt man auch nach oben."],["V:Anschieben. Wie bei einem Karren.","G:Hauptsache, es geht hoch!"]],
      g:[["G:{a}! Schiebt alle nach oben!","V:Nur nicht sich selbst."]], v:[["V:{a}! So viel Herz. Widerlich.","G:Das zahlt dir keiner zurück!"]]},
    lippe:{n:[["G:Über die Kante! Mit bloßen Armen!","V:Von hier unten sieht es leicht aus."],["V:Die Kante ist geschafft.","G:Weiter! Oben wird nicht gerastet!"]],
      g:[["G:{a}! Drüber! Wie ein Stier!","V:Stiere klettern selten."]], v:[["V:{a}! Drüber. Fast anmutig.","G:Anmut gibt keine Punkte!"]]},
    bestleistung:{n:[["G:{a}! Ganz vorn! Alle anderen hinterher!","V:Die anderen haben es bemerkt."],["V:Neue Spitze. Behalten Sie Ihre Wettscheine.","G:{a}! Nicht umdrehen!"]]},
    glocke:{n:[["G:{a}! Die erste Glocke!","V:Und wir haben beide danebengesetzt.","G:Unsere Wette läuft noch!"],["V:{a}! Oben, vor allen anderen.","G:Warum hab ich nicht darauf gesetzt?","V:Weil ich dich abgelenkt habe."]]},
    siegfest:{n:[["G:Das war's! Der Sieg ist vergeben!","V:Der Rest klettert nur für sich."],["V:Damit ist der Sieg vergeben.","G:Weiterklettern! Aufgeben gilt nicht!"]]},
    ansturm:{n:[["G:Da kommen sie! Alle auf einmal!","V:Wie bei der Essensausgabe.","G:Und der Sieg ist vergeben!"],["V:Oh. Es wird voll da oben.","G:Glocke! Und noch eine! Der Sieg steht!"]]},
    wende:{g:[["G:Gedreht! Jetzt führt meine Seite!","V:Führen ist noch nicht gewonnen."],["G:Da kippt es! Zu mir!","V:Was kippt, kippt auch zurück."]],
      v:[["V:Oh. Jetzt führt meine Seite.","G:Geliehen! Nur geliehen!"],["V:Es dreht sich. Zu mir.","G:Das drehen wir zurück!"]]},
    spannung:{g:[["G:{f}! Nur noch ein Stück!","V:Auf dem letzten Stück fällt man gern."],["V:Noch kann alles schiefgehen.","G:{f}! Zieh durch!"]],
      v:[["V:{g}! Ganz ruhig. Gleich.","G:{f}! Beweg dich! Da liegt mein Geld!"],["G:{f}! Aufwachen! Hinterher!","V:Lass doch. Es ist so friedlich."]]},
    letzte:{n:[["V:Da kommt noch jemand an.","G:{a}! Oben ist oben!"],["G:{a}! Durchgehalten bis zum Schluss!","V:Wir auch. Knapp."]]},
    gleichstand:{n:[["G:Beide gleichzeitig? Das gibt es nicht!","V:Dann zahlt eben niemand.","G:Und wer hat jetzt recht?","V:Ich. Wie immer."]]},
    sonst:{n:[["G:Nicht nachlassen! Weiter!","V:Sagt der Mann auf dem Stuhl."],["V:Man gibt sich Mühe da drüben.","G:Mühe reicht nicht! Klettern!"]]}
  };
  const KG_PAUSE=0.25;
  const kgWorte=(s)=>s.split(/\s+/).filter(w=>/[\wäöüÄÖÜß]/.test(w)).length;
  const kgDauer=(text)=>Math.max(1.8,Math.round((0.8+0.33*kgWorte(text))*100)/100);
  // Reine Funktion: Drehbuch hinein, alle Zeilen mit Szene, Sprecher und Zeit (Zuschauersekunden ab Szenenbeginn) heraus.
  function kfGespraech(dreh){
    if(!dreh||!dreh.haupt||!Array.isArray(dreh.szenen)||!dreh.szenen.length)return {wette:null, zeilen:[]};
    const saat=parseInt(String(dreh.kennung||"0").slice(0,7),16)||0, W=KG_WETTEN[((saat^saat>>>7)>>>0)%KG_WETTEN.length];
    const F=dreh.haupt.favorit, V=dreh.haupt.gegner, E=dreh.haupt.entscheid||null, letzteNr=dreh.szenen[dreh.szenen.length-1].nr;
    const zeilen=[], benutzt=new Set();
    let faden=0, nach=0, geloest=null;
    const fuelle=(s,x)=>s.replace("{f}",F.n).replace("{g}",V.n).replace("{a}",(x&&x.akteur&&x.akteur.n)||F.n).replace("{b}",(x&&x.ziel&&x.ziel.n)||V.n);
    const baue=(L,x)=>L.map(s=>{ const text=fuelle(s.slice(2),x); return {sprecher:s[0]==="G"?"gorrak":"vex", text, dauer:kgDauer(text)}; });
    const laenge=(B)=>B.reduce((a,z)=>a+z.dauer+KG_PAUSE,0);
    // Noch nicht gesprochene Fassungen eines Ereignisses, reihum ab einer Stelle aus der Saat. Sind alle verbraucht, die allgemeinen.
    const fassungen=(art,rolle)=>{
      const e=KG_EREIGNIS[art]||KG_EREIGNIS.sonst, aus=[];
      for(const r of [rolle,"n"]){ const L=e[r]||[]; for(let i=0;i<L.length;i++){ const k=(saat+i)%L.length, key=art+r+k; if(!benutzt.has(key))aus.push({key,L:L[k]}); } }
      if(!aus.length&&art!=="sonst")return fassungen("sonst","n");
      return aus;
    };
    const naechsterFaden=()=>geloest?(nach<W["nach_"+geloest].length?W["nach_"+geloest][nach]:null):(faden<W.faden.length?W.faden[faden]:null);
    const fadenWeiter=()=>{ if(geloest)nach++; else faden++; };
    for(const sz of dreh.szenen){
      const ende=sz.dauer-0.15+(sz.nr===letzteNr?3.1:0), tA=sz.aktionRel;
      let uhr=0.6;
      const lege=(B,ab)=>{ uhr=Math.max(uhr,ab); for(const z of B){ zeilen.push({szene:sz.nr, sprecher:z.sprecher, text:z.text, rel:Math.round(uhr*100)/100, dauer:z.dauer}); uhr+=z.dauer+KG_PAUSE; } };
      // Was wird in dieser Szene gesagt? Jede Wahl ist eine Liste moeglicher Wortwechsel, der erste passende gilt.
      const id=(w)=>w?w.id:-1, a=id(sz.akteur), b=id(sz.ziel), ev=sz.ereignis?sz.ereignis.typ:"";
      const rolle=a===F.id?"g":a===V.id?"v":b===F.id?"gb":b===V.id?"vb":"n";
      const loest=E&&sz.nr===E.nr&&!geloest, dreht=sz.hauptVorher!==0&&sz.hauptNachher!==0&&sz.hauptVorher!==sz.hauptNachher;
      let wahl, vorab=[];
      if(sz.art==="vorstellung"){
        const B=baue(W.vorstellung,sz); while(B.length>3&&uhr+laenge(B)-KG_PAUSE>ende)B.pop();
        lege(B,uhr); continue;
      }
      if(loest){
        const wer=E.sieger===1?"g":E.sieger===-1?"v":null;
        wahl=wer?[{L:W["loesung_"+wer]}]:fassungen("gleichstand","n");
        const sp=fassungen("spannung",sz.hauptVorher<0?"v":"g")[0]; if(sp)vorab.push(sp);
        geloest=wer||"v";
      } else if(sz.art==="glocke"||sz.art==="finale")wahl=fassungen("glocke","n");
      else if(sz.art==="entscheidung")wahl=fassungen(sz.ansturm>=3?"ansturm":"siegfest","n");
      else if(sz.nr===letzteNr)wahl=fassungen("letzte","n");
      else if((ev==="duell"||ev==="duellstand"||ev==="ueberholt")&&(a===F.id&&b===V.id||a===V.id&&b===F.id)||(dreht&&(a===F.id||a===V.id||b===F.id||b===V.id))){
        // Rueckgriff auf die Wette: die Hauptfiguren tauschen die Plaetze (jede Richtung einmal im Wettton, danach mit dem Ereignis)
        const g=(ev==="duellstand"?a===F.id:sz.hauptNachher>0)?"g":"v", key="vorn_"+g;
        wahl=(benutzt.has(key)?[]:[{key,L:W[key]}]).concat(fassungen(ev==="duell"?"ueberholt":ev==="duellstand"?"sonst":ev,rolle));
      } else if(sz.art==="wende"||sz.art==="ursache"&&!ev)wahl=fassungen("wende",Math.sign(sz.standNachher[0]-sz.standNachher[1])===(F.seite===0?1:-1)?"g":"v");
      else wahl=fassungen(ev||"sonst",rolle);
      // Der Schluss haengt den Ausklang der Wette an.
      const schluss=sz.nr===letzteNr&&!loest?baue(W["schluss_"+(geloest||"g")],sz):[];
      const passt=(B,ab)=>ab+laenge(B)-KG_PAUSE<=ende;
      let haupt=null;
      for(const w of wahl){ const B=baue(w.L,sz).concat(schluss); if(passt(B,Math.max(uhr,sz.nr===letzteNr?0.6:tA+0.2))){ haupt={B,key:w.key}; break; } }
      if(!haupt&&schluss.length)haupt={B:schluss,key:null};
      if(!haupt){ // nichts passt ganz: die kuerzeste Fassung, von hinten gekuerzt, aber nie weniger als Ruf und Antwort
        const w=wahl.slice().sort((x,y)=>laenge(baue(x.L,sz))-laenge(baue(y.L,sz)))[0]; if(!w)continue;
        const B=baue(w.L,sz); while(B.length>2&&!passt(B,tA+0.2))B.pop(); haupt={B,key:w.key};
        if(!passt(B,uhr))continue;
      }
      if(haupt.key)benutzt.add(haupt.key);
      // Anlauf: erst Spannung (vor der Glocke), sonst geht der Streit um den Einsatz weiter. Er darf die Aktion hoechstens 1 s warten lassen.
      const start=sz.nr===letzteNr?0.6:tA+0.2, grenze=Math.min(tA+1.2,ende-laenge(haupt.B)+KG_PAUSE);
      const spB=vorab.length?baue(vorab[0].L,sz):[], spL=laenge(spB);
      if(sz.nr!==letzteNr||loest){
        for(let n=0;n<2;n++){
          const L=geloest&&loest?(faden<W.faden.length?W.faden[faden]:null):naechsterFaden(); if(!L)break;
          const B=baue(L,sz); if(uhr+laenge(B)+spL>grenze)break;
          lege(B,uhr); if(loest)faden++; else fadenWeiter();
          uhr=Math.max(uhr,Math.min(uhr+0.6,grenze-spL));
        }
        if(spL&&uhr+spL<=grenze){ benutzt.add(vorab[0].key); lege(spB,Math.max(uhr,tA-spL-0.3)); }
      }
      lege(haupt.B,Math.min(Math.max(uhr,start),Math.max(uhr,ende-laenge(haupt.B)+KG_PAUSE)));
      // Bleibt nach der Aktion viel Zeit, reden sie weiter.
      if(sz.nr!==letzteNr&&!loest)for(let n=0;n<2;n++){
        const L=naechsterFaden(), f=L?null:(fassungen("sonst","n")[0]||null); if(!L&&!f)break;
        const B=baue(L||f.L,sz); if(uhr+0.8+laenge(B)-KG_PAUSE>ende)break;
        lege(B,uhr+0.8); if(L)fadenWeiter(); else benutzt.add(f.key);
      }
    }
    return {wette:W.name, zeilen};
  }
  // KG-REIN-ENDE
  // </hash-aus>
