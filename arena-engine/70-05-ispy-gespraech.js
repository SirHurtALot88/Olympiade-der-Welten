  // <hash-aus> I-SPY GESPRAECH (27.12., docs/regeln/kommentar-gespraech.md): Saetze zum Bild in der Halle und das "Blatt", das je Szene Momente
  // und Stand aus Drehbuch und Mitschnitt (46-16) liest. Den Ablauf plant der Kern (70-04). Nur Text, reine Anzeige, ohne Zufall.
  // KIG-REIN-ANFANG (tests/ispy-gespraech.test.ts loest diesen Block heraus)
  const KI_WORTE={beim:"Bei I Spy", ziel:"Schluss", abrechnung:"am Schluss"};
  // rolle: g/v = Gorraks/Vex' Wahl ist {a}, gb/vb = ist {b}; ohne rolle fuer alle.
  const KI_BILD={
    vorschau:[
      {z:["G:Zwölf Verstecke je Halle! Wer findet mehr?","V:Notiz, Akte, Tresor. Je schwerer, desto teurer."]},
      {z:["G:Ran an die Truhen! Los!","V:Zwei Hallen. Gezählt wird die Team-Summe."]}],
    halle:[{z:["G:Zweite Halle! Alles neu versteckt!","V:Der Stand zählt weiter. Die Akten nicht."]},{z:["G:Neue Halle, neues Glück!","V:Neue Verstecke. Alte Schwächen."]}],
    tresor:[
      {rolle:"g",z:["V:{a}! Der große Tresor, Gorrak.","G:Siehst du! Mein Riecher stimmt!"]},
      {rolle:"v",z:["G:{a}! Tresor auf! Dein Einsatz, Vex!","V:Ich wusste das. Natürlich."]},
      {z:["G:{a}! Der Tresor ist auf!","V:Drei Sterne. Das dicke Ding."]},
      {z:["G:{a}! Drei Sterne geknackt!","V:Sehr teuer für die anderen."]},
      {z:["V:{a}! Der schwere Tresor gibt nach.","G:Endlich! Raus mit der Beute!"]},
      {z:["G:{a}! Knack! Offen das Ding!","V:{t} freut sich. Laut."]}],
    akte:[
      {z:["G:{a}! Die Akte ist offen!","V:Sauber gelesen."]},
      {z:["V:{a}! Eine Akte gefunden.","G:Immer weiter so!"]},
      {z:["G:{a}! Da liegt die Akte!","V:{t} sammelt Papier."]},
      {z:["V:{a}! Zwei Sterne, nicht schlecht.","G:Weiter zur nächsten Kiste!"]},
      {z:["G:{a}! Wieder ein Fund!","V:Ich notiere das."]},
      {z:["V:{a}! Akte gesichert.","G:Und nicht einmal geschwitzt!"]},
      {z:["G:{a}! Aufgemacht, reingeschaut, mitgenommen!","V:So arbeitet man."]}],
    treffer:[
      {rolle:"gb",z:["V:{b}! Weggeschubst. Dein Einsatz, Gorrak.","G:Aufstehen! Zurück ans Fach!"]},
      {rolle:"vb",z:["G:{b}! Weg vom Fach! Ha!","V:Das merke ich mir, {a}."]},
      {z:["G:{a}! Schubst {b} vom Fach!","V:Dort steht der Balken jetzt still."]},
      {z:["G:Weg da, {b}! {a} will an die Truhe!","V:Höflich geht anders."]}],
    foul:[
      {z:["V:Foul von {a} an {b}.","G:Das kostet Zeit!"]},
      {z:["G:{a}! Viel zu grob!","V:Zeitstrafe. {b} darf sich freuen."]}],
    ausgewichen:[
      {z:["G:{a} will {b} wegschubsen!","V:Ins Leere. Elegant ausgewichen."]},
      {z:["V:{b}! Weicht {a} einfach aus.","G:Feige! Aber klug!"]}],
    abgeprallt:[
      {z:["G:{a}! Prallt an {b} ab!","V:{b} steht wie ein Schrank."]}],
    haenger:[
      {z:["G:{a} und {b} am selben Fach!","V:Gerangel. Beide verlieren Zeit."]}],
    fuehrung:[
      {z:["G:{t}! Jetzt vorn! Dank {a}!","V:Vorn. Noch."]},
      {z:["V:Führungswechsel. {a} war es.","G:{t}! Das dreht die Sache!"]},
      {z:["G:{a}! Und {t} überholt!","V:Es wird eng."]}],
    reaktion:[
      {z:["G:{a} sieht den Fund drüben und rennt!","V:Abschauen ist erlaubt. Angeblich."]},
      {z:["V:{a} hat drüben etwas gesehen.","G:Und sprintet hin!"]}],
    stand_vorn:[
      {z:["V:{t} liegt klar vorn.","G:Noch ist nichts entschieden!"]},
      {z:["G:{t}! Das ist ein Polster!","V:Das holt man nicht mehr leicht."]},
      {z:["V:{t} zieht davon.","G:Dann eben mehr Tempo drüben!"]}],
    // Zwischenstand der Wette ohne Zahl (die Punkte an den Figuren zaehlen weiter)
    wette_vorn:[
      {rolle:"g",z:["G:{a}! Mein Finder liegt vorn!","V:Der Wirt schreibt noch nichts an."]},
      {rolle:"v",z:["V:{a} liegt vorn. Ich sitze gut.","G:Abgerechnet wird am Schluss!"]}],
    stand_knapp:[{z:["V:Fast gleichauf, die beiden.","G:Das ist Nervensache!"]}],
    kurz_vor_tresor:[{z:["G:{a}! Am Tresor! Gleich knackt es!","V:Noch ist er zu."]},{z:["V:{a} sitzt am großen Tresor.","G:Komm schon!"]}],
    sieg:[
      {z:["G:Schluss! {t} gewinnt!","V:{s} zu {n}. Sauber gerechnet."]},
      {z:["G:Das war's! {t} holt den Sieg!","V:{s} zu {n}. Ich habe mitgezählt."]}],
    remis:[{z:["V:Gleichstand. Wie unbefriedigend.","G:Dann eben Unentschieden!"]}],
    bester:[
      {z:["V:Bester Finder bisher: {a}.","G:Nase wie ein Bluthund!"]},
      {z:["G:{a}! Niemand hat bisher mehr!","V:Sauber gearbeitet. Nicht schlecht."]}]
  };
  // ---------------- Blatt: je Szene Momente, Stand und Sichtbarkeit ----------------
  // G9: bis zwoelf als Wort, darueber als Zahl
  // Sichtbar ist, worauf die Kamera gerade schaut (46-17 kfiKamera): die Figuren des Fokus; in der ganzen Halle alle.
  function kiSicht(sz,ms){
    const id=(n)=>{ const u=ms.laeufer.find(x=>x.n===n); return u?u.id:null; };
    return (name,rel)=>{
      if(sz.weit||!sz.fokus||!sz.fokus.length)return true;
      const F=sz.fokus.find(f=>rel>=f.ab&&rel<f.bis)||sz.fokus.find(f=>f.ab>rel)||sz.fokus[sz.fokus.length-1];
      return F.ids.includes(id(name));
    };
  }
  function kiBlatt(dreh,ms,welt){
    const F=dreh.haupt.favorit, V=dreh.haupt.gegner, Z=dreh.dehnung;
    const eigen=(id)=>ms.laeufer.find(u=>u.id===id);
    const summeBis=(id,t)=>kfiSumme(ms,id,t);
    let fuehrtGenannt=false, standMal=0, standLetzt=0;
    return dreh.szenen.map((sz,i)=>{
      const art=i===0?"auftakt":i===dreh.szenen.length-1?"schluss":"mitte", M=[], sichtbar=kiSicht(sz,ms);
      const q=(t)=>"Mitschnitt "+Math.round(t*10)/10+" s";
      for(const e of sz.ereignisse){
        const rel=e.rel, a=e.a, b=e.b;
        if(a&&!sichtbar(a.n,rel))continue;
        const quelle=q(sz.von+rel/Z)+": "+e.typ+" "+(a&&a.n);
        const teamName=a?dreh.teams[a.seite]:null;
        const gewicht={tresor:80, fuehrung:90, treffer:70, foul:65, ausgewichen:40, abgeprallt:35, haenger:32, akte:50, reaktion:30}[e.typ];
        if(!gewicht)continue;
        const w={};
        const m={art:e.typ, rel, a, w, team:e.typ==="fuehrung"?e.team:a.seite, gewicht, quelle};
        if(e.typ==="treffer"||e.typ==="foul"||e.typ==="abgeprallt"||e.typ==="ausgewichen"||e.typ==="haenger"){ m.b=b; m.pech=e.typ==="treffer"||e.typ==="foul"?b:a; m.glueck=e.typ==="treffer"?a:null; }
        else m.glueck=a;
        if(teamName&&m.w)m.w.t=dreh.teams[m.team];
        M.push(m);
      }
      // Zustaende: Halle, Stand, Tresor in Arbeit
      if(art==="auftakt")M.push({art:"vorschau", von:0, bis:sz.dauer, gewicht:50, quelle:"Regeln: Notiz 10, Akte 25, Tresor 45"});
      if(i>0&&dreh.szenen[i-1].halle!==sz.halle)M.push({art:"halle", von:0, bis:Math.min(sz.dauer,6), gewicht:28, quelle:"Halle "+sz.halle});
      const st=sz.standVorher, d=Math.abs(st[0]-st[1]), v=st[0]>st[1]?0:1;
      if(art==="mitte"&&d>0&&d<=40)M.push({art:"stand_knapp", von:0, bis:sz.dauer, gewicht:7, team:v, quelle:"Stand "+st[0]+" zu "+st[1]});
      // Der Abstand steht oben im Bild: hoechstens zweimal ansagen, das zweite Mal erst, wenn er sich verdreifacht hat
      else if(art==="mitte"&&d>40&&standMal<2&&d>=3*standLetzt){ standMal++; standLetzt=d; M.push({art:"stand_vorn", von:0, bis:sz.dauer, gewicht:6, team:v, quelle:"Stand "+st[0]+" zu "+st[1]}); }
      // Wette: Zwischenstand der beiden Wettfiguren (einmal je Vorsprung)
      if(art==="mitte"&&!fuehrtGenannt){
        const pf=summeBis(F.id,sz.von), pv=summeBis(V.id,sz.von), dd=Math.abs(pf-pv);
        if(dd>=30){ const rolle=pf>pv?"g":"v", w=rolle==="g"?F:V; M.push({art:"wette_vorn", rolle, a:{id:w.id,n:w.n,seite:w.seite||eigen(w.id).seite}, von:0.5, bis:sz.dauer, gewicht:8, quelle:F.n+" "+pf+", "+V.n+" "+pv+" Punkte"}); fuehrtGenannt=true; }
      }
      if(art==="schluss"){
        // Nichts vorwegnehmen: waehrend der letzten Zuege nur der bisher Beste; Endstand und Wette erst nach dem Schluss
        const ende=sz.dauer, t=sz.bis-7/Z, bisher=ms.laeufer.map(u=>({u,p:summeBis(u.id,t)})).sort((a,b)=>b.p-a.p||a.u.id-b.u.id)[0];
        if(bisher&&bisher.p>0){ const u=bisher.u, wer={id:u.id,n:u.n,seite:u.seite}; M.push({art:"bester", rel:Math.max(0.6,ende-7), a:wer, team:u.seite, gewicht:55, quelle:"Höchste Einzelsumme bei "+Math.round(t*10)/10+" s"}); }
        const gewonnen=ms.sieger;
        if(gewonnen!==null)M.push({art:"sieg", rel:ende-0.2, team:gewonnen, w:{s:String(ms.stand[gewonnen]), n:String(ms.stand[1-gewonnen])}, gewicht:95, quelle:"Endstand "+ms.stand[0]+" zu "+ms.stand[1]});
        else M.push({art:"remis", rel:ende-0.2, gewicht:95, quelle:"Endstand "+ms.stand[0]+" zu "+ms.stand[1]});
        const sf=eigen(F.id).summe, sv=eigen(V.id).summe;
        if(sf!==sv){ const w=sf>sv?F:V, verl=w===F?V:F; M.push({art:"loesung", rel:ende+4.6, rolle:sf>sv?"g":"v", a:w, gewicht:100, glueck:w, pech:verl, quelle:w.n+" "+Math.max(sf,sv)+" Punkte, "+verl.n+" "+Math.min(sf,sv)}); }
      }
      const fokusIds=[...new Set((sz.fokus||[]).flatMap(f=>f.ids))];
      return {nr:sz.nr, art, dauer:sz.dauer, nachlauf:art==="schluss"?11:0, ohneSchluss:true, momente:M, sichtbar,
        fokus:fokusIds.map(x=>eigen(x)&&eigen(x).n).filter(Boolean), fokusSeiten:sz.weit?[0,1]:[...new Set(fokusIds.map(x=>eigen(x)&&eigen(x).seite))]};
    });
  }
  // Einstieg: Drehbuch, Mitschnitt und Welt ({fakten, siegPunkte, teams}) hinein, alle Zeilen heraus.
  function kiGespraech(dreh,ms,welt){
    if(!dreh||!ms||!dreh.haupt||!Array.isArray(dreh.szenen)||!dreh.szenen.length)return {wette:null, zeilen:[]};
    welt=welt||{};
    const teams=welt.teams&&welt.teams[0]?welt.teams:dreh.teams;
    const fakten=gkFakten(welt.fakten||[],new Set(ms.laeufer.map(u=>u.n)));
    return gkPlane({szenen:kiBlatt(Object.assign({},dreh,{teams}),ms,welt), wette:{f:dreh.haupt.favorit, g:dreh.haupt.gegner}, weltfakten:fakten,
      teams, worte:KI_WORTE, bild:KI_BILD, saat:parseInt(String(dreh.kennung||"0").slice(0,7),16)||0, punkte:welt.siegPunkte});
  }
  // KIG-REIN-ENDE
  // </hash-aus>
