  // <hash-aus> GESPRAECH KERN (26.12., docs/regeln/kommentar-gespraech.md): Gorrak und Vex fuer jede Disziplin. Reine Anzeige, reine Funktionen.
  // GK-REIN-ANFANG (Tests loesen diesen Block heraus)
  // Satz = {z:["G:...","V:..."], lage?, rolle?, braucht?}. lage: ruhe (nichts Besonderes im Bild), panne (diese Person/dieses Team hatte gerade Pech),
  // jubel (gerade Erfolg), wette (die Person ist Vex' Wahl). Ohne lage: ruhe. Platzhalter: {a} {b} Person, {t} Team, {f} Gorraks Wahl, {g} Vex' Wahl,
  // {beim} "Beim Klettern", {ziel} Zielruf der Disziplin ("Buzzer"), der Rest steht in w des Faktes. Ab der zweiten Zeile darf der Planer kuerzen.
  const GK_WELT={
    spitzenreiter:[{z:["V:{t}! Tabellenführer, {punkte} Vorsprung.","G:Das kann schnell schmelzen!"]}],
    spitze_nah:[
      {braucht:"disziplin_sieglos",lage:"auftakt",z:["V:{t}! Platz {rang}, {punkte} hinter der Spitze.","G:{beim} aber noch ohne Sieg!"]},
      {lage:"auftakt",z:["V:{t}! Platz {rang}, {punkte} hinter der Spitze.","G:Dann wird da oben jetzt gezittert!"]},
      {z:["G:{t}! Platz {rang}! Die Spitze ist nah!","V:{fehlt}. Ich habe nachgezählt."]}],
    keller:[{z:["V:{t}! Nur Platz {rang} in der Tabelle.","G:Von da geht es nur aufwärts!"]}],
    sieglos:[
      {lage:"auftakt",z:["V:{t}! Seit {n} Spieltagen ohne Sieg.","G:Dann wird es heute Zeit!"]},
      {lage:"panne",z:["V:{t}! Seit {n} Spieltagen sieglos. Man sieht es.","G:Jede Serie reißt irgendwann!"]},
      {lage:"jubel",z:["V:{t}! Seit {n} Spieltagen sieglos. Das tut gut.","G:Genau so kommt man da raus!"]},
      {z:["V:{t}! Seit {n} Spieltagen ohne Sieg.","G:Dann beißt euch jetzt fest!"]}],
    siegesserie:[{lage:"auftakt",z:["V:{t}! Zuletzt {n} Siege in Folge.","G:Wer hält da noch dagegen?"]},{z:["G:{t}! Zuletzt {n} Siege am Stück!","V:Darauf gibt es kaum noch Quote."]}],
    ungeschlagen:[{lage:"auftakt",z:["V:{t}! Seit {n} Spieltagen ungeschlagen.","G:Irgendwer muss das doch beenden!"]},{z:["G:{t}! Seit {n} Spieltagen ungeschlagen!","V:Das macht mir die Quoten kaputt."]}],
    disziplin_sieglos:[
      {lage:"jubel",z:["V:{t}! {beim} der erste Sieg der Saison.","G:Das wurde auch Zeit!"]},
      {z:["G:{t}! {beim} diese Saison noch sieglos!","V:Nach {n} Versuchen. Ich führe Buch."]}],
    disziplin_stark:[{z:["G:{t}! {beim} diese Saison unbesiegt!","V:{nGross} Auftritte, {n} Siege. Teuer für mich."]}],
    derby:[{lage:"auftakt",z:["G:Derby! Heute grüßt hier keiner!","V:Ich grüße auch sonst nicht."]}],
    revanche:[{lage:"auftakt",z:["V:{t}! Das letzte Duell ging verloren.","G:Dann ist heute Zahltag!"]}],
    debuet:[
      {braucht:"abloesefrei",z:["V:{a}! Ablösefrei geholt, heute das erste Spiel.","G:Dann zeig mal, was du kannst!"]},
      {z:["V:{a}! Heute das allererste Spiel.","G:Und gleich vor vollem Haus!"]}],
    erstes_mal:[{z:["V:{a}! {beim} diese Saison zum ersten Mal.","G:Kopfüber rein! Anders lernt man es nicht!"]}],
    steigerung:[
      {lage:"jubel",z:["V:{a}! {beim} erst Platz {p1}, dann {p2}.","G:Und heute vor allen anderen!"],nur:"erster"},
      {z:["V:{a}! {beim} erst Platz {p1}, zuletzt {p2}.","G:Das nenn ich Aufholen!"]}],
    schwach_zuletzt:[
      {lage:"wette",z:["V:{a}! Letztes Mal Platz {p} von {feld}. Himmlische Quote.","G:Weil sonst keiner darauf setzt!"]},
      {lage:"jubel",z:["V:{a}! Letztes Mal nur Platz {p} von {feld}.","G:Und heute? Duell gewonnen!"]},
      {lage:"panne",z:["V:{a}! Letztes Mal Platz {p} von {feld}.","G:Heute wird es auch nicht leichter!"]},
      {z:["V:{a}! Letztes Mal nur Platz {p} von {feld}.","G:Das war letztes Mal! Weiter!"]}],
    stark_zuletzt:[{z:["V:{a}! Letztes Mal Platz {p} von {feld}.","G:So etwas verlernt man nicht!"]}],
    disziplin_top:[{z:["G:{a}! {beim} eine feste Größe!","V:Platz {p} der Saison in dieser Disziplin."]}],
    teambester:[{z:["V:{a}! Bisher die beste Saison im Team.","G:Da hängt der ganze Haufen dran!"]}],
    zuwachs:[{z:["V:{a}! Kaum jemand wächst diese Saison schneller.","G:Da zahlt sich das Training aus!"]}],
    form:[{z:["G:{a}! Zuletzt zweimal richtig stark!","V:Die zwei besten Einsätze der ganzen Saison."]}],
    mvp:[
      {lage:"jubel",z:["V:{a}! Platz {p} im MVP-Rennen.","G:So kommt man da nach vorn!"]},
      {z:["G:Und wer mischt hier im MVP-Rennen mit?","V:{a}! Platz {p}, beide Ligen gerechnet.","G:Und wer steht ganz vorn?","V:{m}! {abstand} Punkte vor {m2}."]}],
    mvp_spitze:[{z:["G:Wer führt eigentlich im MVP-Rennen?","V:{m}! {abstand} Punkte vor {m2}.","G:Das ist ja hauchdünn!"]}],
    rueckkehr:[{z:["V:{a}! Nach der Verletzung wieder dabei.","G:Gut so! Willkommen zurück!"]}],
    exklub:[{z:["V:{a}! Früher noch im anderen Trikot.","G:Das hat dort keiner vergessen!"]}]
  };
  const GK_STAND={
    duelle:[{z:["V:{duelleGross} Duelle. {noetigGross} Siege reichen.","G:Und dafür gibt es {punkte}!"]}],
    noch_eins:[{z:["V:{t}! Ein Duell fehlt noch zum Sieg.","G:Dann macht den Sack zu!"]}],
    siegfest_wende:[{z:["G:{zahlGross} {ziel}! Der Sieg steht!","V:Aus {s0} zu {n0} wird {s2} zu {n}."]}],
    siegfest_ansturm:[{z:["G:{zahlGross} {ziel} auf einmal! Der Sieg steht!","V:{t}! {s} zu {n}. Das reicht."]}],
    pulk_hinten:[{z:["G:{t}! Gleich {zahl} auf den letzten Metern!","V:Noch steht es {s} zu {n}."]}],
    pulk:[{z:["G:{t}! Gleich {zahl} auf den letzten Metern!","V:So sammelt man Duelle ein."]}],
    siegfest:[
      {braucht:"disziplin_sieglos",z:["G:{ziel}! {s} zu {n}! Das war's!","V:{t}! {beim} der erste Saisonsieg."]},
      {z:["G:{ziel}! {s} zu {n}! Das war's!","V:{t}! {punkteGross} für die Tabelle."]}],
    ansturm:[{z:["G:{zahlGross} auf einmal! {ziel} um {ziel}!","V:{t}! {s} zu {n}. Das reicht."]}]
  };
  // Die Wette: Gorrak setzt auf {f}, Vex auf {g}. fuehrt_*: Zwischenstand mit {m} Metern (oder der Einheit der Disziplin in {vorn}).
  const GK_WETTEN=[
    {name:"zeche",
      auftakt:["V:{g}! Da setze ich drauf.","G:{f}! Um die Zeche!"],
      fuehrt_g:["G:{f}! {vorn} Vorsprung!","V:Der Wirt schreibt noch nichts an."], fuehrt_v:["V:{g}! {vorn} vorn. Ich nehme den Roten.","G:Abgerechnet wird {abrechnung}!"],
      loesung_g:["G:{f}! {ziel}! Die Zeche zahlst du!","V:Schön. Einmal in all den Jahren."], loesung_v:["V:{g}! {ziel}. Ich habe Durst, Gorrak.","G:Und mein Einsatz kommt erst noch!"],
      schluss_g:["V:Dann zahle ich jetzt die Zeche.","G:Und zwar die ganze!"], schluss_v:["G:Dann zahle ich eben die Zeche!","V:Mit Trinkgeld. Gute Nacht."]},
    {name:"stiefel",
      auftakt:["G:{f}! Der Verlierer putzt die Stiefel!","V:{g}! Die Schuhcreme habe ich dabei."],
      fuehrt_g:["G:{f}! {vorn} Vorsprung!","V:Noch ist kein Stiefel sauber."], fuehrt_v:["V:{g}! {vorn} vorn. Die Bürste liegt bereit.","G:Leg sie wieder weg!"],
      loesung_g:["G:{f}! {ziel}! Du putzt!","V:Ich lasse putzen. Das geht schneller."], loesung_v:["V:{g}! {ziel}. Die Bürste, Gorrak.","G:Morgen! Nicht vor allen Leuten!"],
      schluss_g:["G:Den linken Stiefel zuerst!","V:Ich brauche Handschuhe. Gute Nacht."], schluss_v:["V:Den linken Stiefel zuerst, bitte.","G:Erzähl das bloß keinem!"]},
    {name:"lob",
      auftakt:["V:{g}! Der Verlierer lobt den anderen.","G:{f}! Dann üb schon mal!"],
      fuehrt_g:["G:{f}! {vorn}! Fang an zu loben!","V:Ich suche noch. Ich finde nichts."], fuehrt_v:["V:{g}! {vorn} vorn. Ich höre, Gorrak.","G:Noch sag ich kein Wort!"],
      loesung_g:["G:{f}! {ziel}! Jetzt lob mich!","V:Also gut. Du bist sehr laut."], loesung_v:["V:{g}! {ziel}. Mein Lob, bitte.","G:Vex ist gar nicht so dumm."],
      schluss_g:["G:Das Lob war zu kurz! Noch eins!","V:Du bist pünktlich. Meistens. Gute Nacht."], schluss_v:["V:Sag es ruhig noch einmal.","G:Gar nicht so dumm! Fertig!"]},
    {name:"stuhl",
      auftakt:["G:{f}! Wer verliert, steht nächstes Mal!","V:{g}! Mein Kissen bleibt hier."],
      fuehrt_g:["G:{f}! {vorn}! Steh schon mal auf!","V:Danke. Ich sitze gut."], fuehrt_v:["V:{g}! {vorn} vorn. Ich sitze richtig gut.","G:Finger weg von meinem Stuhl!"],
      loesung_g:["G:{f}! {ziel}! Nächstes Mal stehst du!","V:Dann lehne ich mich an dich."], loesung_v:["V:{g}! {ziel}. Der Stuhl gehört mir.","G:Heute sitze ich noch!"],
      schluss_g:["V:Ich sitze noch kurz. Gute Nacht.","G:Genieß es! Das letzte Mal!"], schluss_v:["G:Dann steh ich eben! Wie ein Turm!","V:Wie ein schiefer. Gute Nacht."]}
  ];
  // ---------------- Planer: kennt keine Disziplin ----------------
  const GK_PAUSE=0.25, GK_LOB=["form","zuwachs","teambester","disziplin_top","stark_zuletzt"];
  const gkWorte=(s)=>s.split(/\s+/).filter(w=>/[\wäöüÄÖÜß]/.test(w)).length;
  const gkDauer=(text)=>Math.max(1.8,Math.round((0.8+0.33*gkWorte(text))*100)/100);
  const gkRund=(v)=>Math.round(v*100)/100;
  const gkLaenge=(B)=>B.reduce((a,z)=>a+z.dauer,0)+GK_PAUSE*Math.max(0,B.length-1);
  const gkFuelle=(s,v)=>s.replace(/\{(\w+)\}/g,(m,k)=>v[k]!==undefined?String(v[k]):m);
  const gkStreuung=(s)=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };

  // Weltfakten fuer ein Spiel: nur ueber die Figuren dieses Spiels; vom MVP-Rennen nur die bestplatzierte Person.
  function gkFakten(alle,namen){
    let fakten=(alle||[]).filter(f=>!f.spieler||namen.has(f.spieler));
    const mvp=fakten.filter(f=>f.art==="mvp");
    if(mvp.length>1){
      const ZAHL=["null","eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun","zehn","elf","zwölf"];
      const rang=(f)=>{ const i=ZAHL.indexOf(f.w.p); return i>=0?i:Number(f.w.p); }, best=mvp.slice().sort((a,b)=>rang(a)-rang(b))[0];
      fakten=fakten.filter(f=>f.art!=="mvp"||f===best);
    }
    return fakten;
  }

  // e = {szenen, wette:{f,g}, weltfakten, teams:[name0,name1], worte, bild, saat, punkte}; Ergebnis {wette, zeilen}.
  // Gierig und ohne Zufall: je Szene zuerst die Ereignisse (schwerstes zuerst), dann Zustaende, Weltfakten und Wette in die Luecken.
  function gkPlane(e){
    const saat=(e.saat>>>0)||0, W=GK_WETTEN[((saat^saat>>>7)>>>0)%GK_WETTEN.length], worte=e.worte||{}, bild=e.bild||{}, teams=e.teams||["",""];
    const F=e.wette&&e.wette.f, G=e.wette&&e.wette.g, fakten=(e.weltfakten||[]).slice();
    const zeilen=[], benutzt=new Set(), faktenWeg=new Set(), rueckWeg=new Set(), einmalWeg=new Set(), jePerson={}, fuehrt={g:0,v:0};
    const loesung=e.szenen.flatMap(s=>s.momente).find(m=>m.art==="loesung")||null;
    const faktKey=(f)=>f.art+"|"+(f.spieler||"")+"|"+(f.seite==null?"":f.seite);
    const grund={f:F&&F.n, g:G&&G.n, beim:worte.beim, ziel:worte.ziel, abrechnung:worte.abrechnung||"ganz oben"};

    e.szenen.forEach((sz,szIdx)=>{
      const letzte=szIdx===e.szenen.length-1, ende=sz.dauer-0.15+(letzte?(sz.nachlauf||0):0);
      const hier=[];            // {sprecher,text,rel,dauer,anlass,art,quelle,m}
      let weltZahl=0;
      const sichtbar=(name,rel)=>!name||!sz.sichtbar||sz.sichtbar(name,rel);
      // Kein Sprecher dreimal hintereinander (je Szene: der Schnitt trennt die Gespraeche)
      const sprecherOk=(neu)=>{
        const L=hier.concat(neu).map(z=>({s:z.sprecher,t:z.rel})).sort((a,b)=>a.t-b.t);
        return !L.some((z,i)=>i>1&&z.s===L[i-1].s&&z.s===L[i-2].s);
      };
      const vorigerSprecher=(s)=>{ const L=zeilen.concat(hier.filter(z=>z.rel<s).sort((a,b)=>a.rel-b.rel)); return L.length?L[L.length-1].sprecher:null; };
      const frei=(s,len)=>s>=0.6-1e-9&&s+len<=ende+1e-9&&hier.every(z=>s+len+GK_PAUSE<=z.rel+1e-9||s>=z.rel+z.dauer+GK_PAUSE-1e-9);
      const starts=(von,bis)=>{
        const a=Math.max(0.6,von), aus=[a];
        for(let t=Math.ceil(a*10+1e-6)/10;t<=bis+1e-9;t+=0.1)aus.push(gkRund(t));
        for(const z of hier){ const t=gkRund(z.rel+z.dauer+GK_PAUSE); if(t>a&&t<=bis+1e-9)aus.push(t); }
        return aus.filter(t=>t<=bis+1e-9).sort((x,y)=>x-y);
      };
      const block=(z,werte)=>z.map(t=>{ const text=gkFuelle(t.slice(2),werte); return {sprecher:t[0]==="G"?"gorrak":"vex", text, dauer:gkDauer(text)}; });
      // Block an die fruehste passende Stelle: Ereignisse puenktlich vor vollstaendig, sonst vollstaendig vor frueh. Ab Zeile 2 darf gekuerzt werden.
      // Eine Frage steht nie ohne Antwort
      const platz=(B,von,bis,puenktlich,sicht,ganz)=>{
        const min=ganz?B.length:/\?$/.test(B[0].text)?2:1;
        const passt=(s,k)=>{
          const T=B.slice(0,k);
          if(T.some(z=>benutzt.has(z.text))||!frei(s,gkLaenge(T))||(sicht&&!sicht(s,T[0].dauer)))return null;
          let u=s; const neu=T.map(z=>{ const o=Object.assign({},z,{rel:gkRund(u)}); u+=z.dauer+GK_PAUSE; return o; });
          return sprecherOk(neu)?neu:null;
        };
        const S=starts(von,bis);
        if(puenktlich){ for(const s of S)for(let k=B.length;k>=min;k--){ const n=passt(s,k); if(n)return n; } }
        else for(let k=B.length;k>=min;k--)for(const s of S){ const n=passt(s,k); if(n)return n; }
        return null;
      };
      const lege=(neu,meta,m)=>{
        for(const z of neu){ benutzt.add(z.text); hier.push(Object.assign({},z,meta,{m})); }
      };
      // Varianten: passende Bedingungen, speziellste zuerst, unter gleichen nach Saat und Sprecherwechsel
      const varianten=(liste,lage,rollen,m,art,braucht,s)=>{
        const voriger=vorigerSprecher(s);
        const passend=[];
        liste.forEach((v,i)=>{
          if(v.lage&&v.lage!==lage)return;
          if(!v.lage&&lage==="auftakt"&&liste.some(x=>x.lage==="auftakt"&&(!x.braucht||braucht(x.braucht))))return;
          if(v.rolle&&!rollen.includes(v.rolle))return;
          if(v.braucht&&!braucht(v.braucht))return;
          if(v.nur&&!(m&&m.erster))return;
          const rang=(v.lage?4:0)+(v.rolle?2:0)+(v.braucht?1:0);
          passend.push({v,rang,wechsel:voriger&&(v.z[0][0]==="G"?"gorrak":"vex")===voriger?1:0,los:(i+saat+gkStreuung(art)+szIdx)%liste.length});
        });
        return passend.sort((a,b)=>b.rang-a.rang||a.wechsel-b.wechsel||a.los-b.los).map(x=>x.v);
      };

      // ---- Momente des Disziplin-Blatts ----
      const rollenVon=(m)=>{
        const r=[]; if(m.a&&F&&m.a.n===F.n)r.push("g"); if(m.a&&G&&m.a.n===G.n)r.push("v");
        if(m.b&&F&&m.b.n===F.n)r.push("gb"); if(m.b&&G&&m.b.n===G.n)r.push("vb"); return r;
      };
      const werteVon=(m)=>Object.assign({},grund,m.a?{a:m.a.n}:{},m.b?{b:m.b.n}:{},m.team!=null?{t:teams[m.team]}:{},m.w||{});
      const nimmMoment=(m)=>{
        const ereignis=m.rel!==undefined, von=ereignis?m.rel+0.2:m.von, bis=ereignis?m.rel+1.6:m.bis;
        const wette=m.art==="loesung"||m.art==="fuehrt";
        if(m.einmal&&einmalWeg.has(m.einmal))return;
        if(m.art==="fuehrt"&&(fuehrt[m.rolle]||fuehrt.g+fuehrt.v>=2))return;
        const sicht=m.a&&!wette?(s,d)=>(ereignis?[0]:[0,0.25,0.5,0.75,1]).every(q=>sichtbar(m.a.n,s+d*q))&&(!m.b||ereignis||sichtbar(m.b.n,s)):null;
        let liste;
        if(wette){ const L=W[m.art+"_"+m.rolle]; liste=L?[{z:L}]:[]; } else liste=bild[m.art]||GK_STAND[m.art]||[];
        // Rueckgriff: ein frueher genannter Team-Fakt darf hier einmal eingeloest werden ("noch ohne Sieg" -> "der erste Saisonsieg")
        const faktZu=(n)=>fakten.find(f=>f.art===n&&(f.spieler?!!m.a&&f.spieler===m.a.n:f.seite===m.team)&&!rueckWeg.has(faktKey(f))&&(!f.spieler||!faktenWeg.has(faktKey(f))));
        const braucht=(n)=>weltZahl===0&&!!faktZu(n);
        for(const v of varianten(liste,"ruhe",rollenVon(m),m,m.art,braucht,von)){
          let neu=platz(block(v.z,Object.assign({},v.braucht?faktZu(v.braucht).w:{},werteVon(m))),von,bis,ereignis,sicht,!!v.braucht);
          // Die Aufloesung der Wette ist Pflicht: passt sie nicht puenktlich, dann so frueh wie moeglich
          if(!neu&&m.art==="loesung")neu=platz(block(v.z,werteVon(m)),von,ende,true,null);
          if(!neu)continue;
          const anlass=wette?"wette":GK_STAND[m.art]&&!bild[m.art]?"stand":"bild";
          const fz=v.braucht?faktZu(v.braucht):null;
          lege(neu,{anlass:fz?"bild+welt":anlass, art:wette?m.art+"_"+m.rolle:m.art, quelle:m.quelle+(fz?"; "+fz.quelle:"")},m);
          if(m.art==="fuehrt")fuehrt[m.rolle]++;
          if(m.einmal)einmalWeg.add(m.einmal);
          if(fz){ faktenWeg.add(faktKey(fz)); rueckWeg.add(faktKey(fz)); weltZahl++; if(fz.spieler)jePerson[fz.spieler]=(jePerson[fz.spieler]||0)+1; }
          return;
        }
      };

      // ---- Weltfakten ----
      const bezug=(f,p)=>p&&(f.spieler?p.n===f.spieler:f.seite!=null&&p.seite===f.seite);
      const lageVon=(f,s)=>{
        if(sz.art==="auftakt")return {lage:"auftakt",m:null};
        const vor=hier.filter(z=>z.rel<s&&z.m&&(z.m.pech||z.m.glueck)).sort((a,b)=>a.rel-b.rel).pop();
        if(vor&&bezug(f,vor.m.pech))return {lage:"panne",m:vor.m};
        if(vor&&bezug(f,vor.m.glueck))return {lage:"jubel",m:vor.m};
        const offen=!loesung||!e.szenen.slice(0,szIdx+1).some(x=>x.momente.includes(loesung))||(sz.momente.includes(loesung)&&s<loesung.rel);
        return {lage:offen&&G&&f.spieler===G.n?"wette":"ruhe",m:null};
      };
      const faktOffen=(f)=>!faktenWeg.has(faktKey(f))&&!(f.spieler&&(jePerson[f.spieler]||0)>=2);
      const nimmFakt=(f,ab,nurGanz)=>{
        if(!faktOffen(f))return false;
        // Team-Fakten mitten im Spiel nur ueber ein Team, das die Kamera gerade zeigt
        if(sz.art!=="auftakt"&&!f.spieler&&f.seite!=null&&sz.fokusSeiten&&!sz.fokusSeiten.includes(f.seite))return false;
        const liste=GK_WELT[f.art]||[], werte=Object.assign({},grund,f.w,f.spieler?{a:f.spieler}:{},f.seite!=null?{t:teams[f.seite]}:{});
        const braucht=(n)=>n==="abloesefrei"?!!f.w.abloesefrei:fakten.some(x=>x.art===n&&x.seite===f.seite&&faktOffen(x));
        const sicht=f.spieler?(s,d)=>[0,0.25,0.5,0.75,1].every(q=>sichtbar(f.spieler,s+d*q)):null;
        const pech=(s)=>f.spieler&&GK_LOB.includes(f.art)&&sz.momente.some(m=>m.rel!==undefined&&m.rel<=s&&m.pech&&m.pech.n===f.spieler);
        // Lage haengt von der Stelle ab: erst die Stelle suchen, dann die dazu passende Fassung legen
        for(const voll of nurGanz?[true]:[true,false])for(const s of starts(ab==null?0.6:ab,ende)){
          if(pech(s))continue;
          const {lage,m}=lageVon(f,s);
          for(const v of varianten(liste,lage,[],m,f.art,braucht,s)){
            const neu=platz(block(v.z,werte),s,s,true,sicht,voll||!!v.braucht);
            if(!neu)continue;
            lege(neu,{anlass:"welt", art:f.art, quelle:f.quelle},null);
            faktenWeg.add(faktKey(f)); weltZahl++;
            if(f.spieler)jePerson[f.spieler]=(jePerson[f.spieler]||0)+1;
            if(v.braucht&&v.braucht!=="abloesefrei"){ const x=fakten.find(x=>x.art===v.braucht&&x.seite===f.seite); faktenWeg.add(faktKey(x)); }
            return true;
          }
        }
        return false;
      };
      // Rang nach Gewicht; wen die Kamera zeigt (sz.fokus), hat Vorrang. Starke Team-Fakten sind gleichwertig, damit nicht jedes Spiel gleich beginnt.
      const rangVon=(f)=>!f.spieler&&f.seite!=null?Math.min(7,f.gewicht)+(sz.art==="auftakt"&&GK_WELT[f.art]&&GK_WELT[f.art].some(v=>v.braucht&&fakten.some(x=>x.art===v.braucht&&x.seite===f.seite))?1:0):f.gewicht+(f.spieler&&(sz.fokus||[]).includes(f.spieler)?1.5:0);
      const sortiert=(L)=>L.slice().sort((a,b)=>rangVon(b)-rangVon(a)||gkStreuung(faktKey(a)+"|"+saat)-gkStreuung(faktKey(b)+"|"+saat));

      const schluss=()=>{
        if(!letzte||!loesung||sz.ohneSchluss)return;
        const L=block(W["schluss_"+loesung.rolle],grund), a=Math.max(0.6,gkRund(ende-gkLaenge(L)-0.01));
        for(let k=L.length;k>0;k--){ const neu=platz(L.slice(0,k),a,ende,true,null)||platz(L.slice(0,k),0.6,ende,true,null); if(neu){ lege(neu,{anlass:"wette", art:"schluss_"+loesung.rolle, quelle:"Wette entschieden: "+loesung.quelle},null); return; } }
      };

      if(sz.art==="auftakt"){
        // Einordnung, Team-Fakt(en), Stand, Wette: hintereinander; was nicht passt, faellt weg (Wette ist Pflicht)
        const wB=block(W.auftakt,grund);
        // Zuerst das Team, auf dessen Figur Gorrak gleich setzt: so fuehrt der Fakt zur Wette
        const nah=(f)=>f.art==="derby"?0:F&&f.seite===F.seite?1:2, team=sortiert(fakten.filter(f=>!f.spieler&&(f.seite!=null||f.art==="derby"))).sort((a,b)=>nah(a)-nah(b)||rangVon(b)-rangVon(a));
        // Laengste Fassung des ersten Team-Fakts: nur was daneben noch Platz hat, kommt davor
        const erster=team[0], fassungen=erster?varianten(GK_WELT[erster.art]||[],"auftakt",[],null,erster.art,(n)=>fakten.some(x=>x.art===n&&x.seite===erster.seite),0.6):[];
        const eB=fassungen.length?block(fassungen[0].z,Object.assign({},grund,erster.w,erster.seite!=null?{t:teams[erster.seite]}:{})):[];
        const moment=(art,nicht)=>{ const m=sz.momente.find(x=>x.art===art), L=m&&(bild[art]||GK_STAND[art]); if(!L)return null;
          const P=L.filter(v=>(v.z[0][0]==="G"?"gorrak":"vex")!==nicht), Q=P.length?P:L;
          return {m, B:block(Q[(saat+gkStreuung(art))%Q.length].z,werteVon(m))}; };
        const vorschau=moment("vorschau",eB.length?eB[0].sprecher:null), duelle=moment("duelle",null);
        // Platz reservieren, damit die Wette sicher ans Ende passt
        const reserve={sprecher:"-", rel:gkRund(ende-gkLaenge(wB)), dauer:gkLaenge(wB), text:""};
        hier.push(reserve);
        const vorschauPasst=vorschau&&0.6+gkLaenge(vorschau.B)+GK_PAUSE+(eB.length?gkLaenge(eB)+GK_PAUSE:0)<=reserve.rel+1e-9;
        if(vorschauPasst){ const neu=platz(vorschau.B,0.6,ende,true,null); if(neu)lege(neu,{anlass:"bild", art:"vorschau", quelle:vorschau.m.quelle},vorschau.m); }
        const danach=()=>hier.filter(z=>z!==reserve).reduce((a,z)=>Math.max(a,z.rel+z.dauer+GK_PAUSE),0.6);
        let n=0;
        for(const f of team){ if(n>=2)break; if(nimmFakt(f,danach(),n>0))n++; }
        if(duelle&&duelle.m.viele){ const neu=platz(duelle.B,danach(),ende,true,null,true); if(neu)lege(neu,{anlass:"stand", art:"duelle", quelle:duelle.m.quelle},duelle.m); }
        hier.splice(hier.indexOf(reserve),1);
        // Die Wette ist Pflicht: notfalls auch dreimal dieselbe Stimme
        let neu=platz(wB,danach(),ende,true,null)||platz(wB,0.6,ende,true,null);
        if(!neu){ let u=Math.max(0.6,danach()); neu=wB.map(z=>{ const o=Object.assign({},z,{rel:gkRund(u)}); u+=z.dauer+GK_PAUSE; return o; }).filter(z=>z.rel+z.dauer<=ende); }
        lege(neu,{anlass:"wette", art:"auftakt", quelle:"Wette: "+(F&&F.n)+" gegen "+(G&&G.n)},null);
      } else {
        const M=sz.momente.map((m,i)=>({m,i})).sort((a,b)=>b.m.gewicht-a.m.gewicht||(a.m.rel??a.m.von)-(b.m.rel??b.m.von)||a.i-b.i).map(x=>x.m);
        // Kleine Ereignisse (unter 30) fuellen erst zum Schluss: sie sollen keinem Fakt die Antwort abschneiden
        for(const m of M)if(m.rel!==undefined&&m.gewicht>=30)nimmMoment(m);
        schluss();
        // Zustaende, Weltfakten und Wette fuellen die Luecken, nach Gewicht
        const offen=M.filter(m=>m.rel===undefined).map(m=>({g:m.gewicht,m}))
          .concat(sortiert(fakten.filter(faktOffen)).filter(f=>f.art!=="derby").map(f=>({g:rangVon(f),f})));
        offen.sort((a,b)=>b.g-a.g);
        const artHier=new Set();
        for(const o of offen){
          if(o.f){ if(weltZahl===0)nimmFakt(o.f,null,false); }
          else if(!artHier.has(o.m.art)){ const n=hier.length; nimmMoment(o.m); if(hier.length>n)artHier.add(o.m.art); }
        }
        for(const m of M)if(m.rel!==undefined&&m.gewicht<30)nimmMoment(m);
      }
      for(const z of hier.sort((a,b)=>a.rel-b.rel))zeilen.push({szene:sz.nr, sprecher:z.sprecher, text:z.text, rel:z.rel, dauer:z.dauer, anlass:z.anlass, art:z.art, quelle:z.quelle});
    });
    return {wette:W.name, zeilen};
  }
  // GK-REIN-ENDE
  // </hash-aus>
