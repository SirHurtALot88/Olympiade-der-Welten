  // GESPRAECHSBLATT TEAM DEATHMATCH (31.12.): liest das fertige Takt-Protokoll (nur Anzeige) und plant mit der Regie (70-06) das Gespraech.
  // Vex fuehrt sachlich, Gorrak poltert, der Kobold bringt zwei- bis viermal eine Zahl samt Folgerung. Jede Zahl kommt aus Protokoll oder Spielstand.
  // TG-REIN-ANFANG
  // Fassung = Zeilen "Sprecher|Stimmung|Text" (V = Vex, G = Gorrak, K = Kobold). Platzhalter: {a} Akteur, {b} Gegenueber, {T} Team des Akteurs,
  // {O} das andere Team, {stand} Stand aus Sicht von {T}. Teamnamen stehen nie gebeugt und nie mit Artikel.
  const TG_BANK={
    // ---------- Einstieg ----------
    hallo:[
      {wenn:(w)=>w.r0,z:["V||Willkommen! Platz {r0} gegen Platz {r1}: {T0} gegen {T1}."]},
      {wenn:(w)=>w.r0,z:["V||Deathmatch! {T0}, Platz {r0}, gegen {T1}, Platz {r1}."]},
      ["V||Willkommen zum Deathmatch! {T0} gegen {T1}."],
      ["V||Guten Abend aus der Arena: {T0} gegen {T1}, Deathmatch."],
      ["V|calm|Deathmatch-Zeit. Heimrecht für {T0}, zu Gast: {T1}."]],
    tabelle:[
      {wenn:(w)=>w.r0&&w.siegPunkte,z:["G|excited|Und {siegPunkte} für den Sieg! Haut drauf!"]},
      {wenn:(w)=>w.r0&&w.siegPunkte,z:["V|calm|Ein Sieg bringt {siegPunkte}."]},
      {wenn:(w)=>w.vorn!=null&&!w.r0,z:["V||In der Tabelle: {vorn}. Ein Sieg bringt hier {siegPunkte}.","G|excited|Dann wird nicht gewartet, dann wird gehauen!"]},
      {wenn:(w)=>w.vorn!=null&&!w.r0,z:["V||Vor dem Spieltag: {vorn}.","G||Und heute liegen {siegPunkte} im Sand."]},
      {wenn:(w)=>w.vorn==null&&w.siegPunkte,z:["V||Ein Sieg bringt hier {siegPunkte}.","G|excited|Dann haut drauf!"]}],
    letztes:[
      {wenn:(w)=>w.letzterSieger,z:["V||Das letzte Duell, Spieltag {tag}: {ergebnis}.","G|angry|Und {letzterVerlierer} hat das nicht vergessen!"]},
      {wenn:(w)=>w.letzterSieger,z:["V||Zuletzt trafen sie sich am Spieltag {tag}. {ergebnis}.","G||Da ist noch eine Rechnung offen."]},
      {wenn:(w)=>!w.letzterSieger,z:["V||Am Spieltag {tag} ging es unentschieden aus: {ergebnis}.","G|angry|Unentschieden? Heute nicht!"]}],
    fehlt:[
      {z:["G|angry|Und wo bleibt {a}? Verletzt! Ohne {a} wird das hart für {T}.","V|calm|Jemand anderes muss die Lücke füllen."]},
      {z:["V||Bei {T} fehlt {a}, verletzt.","G||Dann will ich von den anderen doppelt so viel sehen!"]}],
    achten_vex:[
      {z:["V||Achtet auf {a}: {grund}.","G|excited|Ha! Ich achte lieber darauf, wer {a} zuerst erwischt."]},
      {z:["V||Mein Blick heute: {a}. {grundGross}.","G||Deiner. Meiner geht auf den, der draufhaut."]}],
    achten_gorrak:[
      {z:["G|excited|Ich sag nur: {a}! Heute knallt's bei {T}.","V|deadpan|Du sagst jede Woche nur."]},
      {z:["G|excited|Und {a}! Wenn {a} loslegt, wird's laut.","V|calm|Wir werden sehen."]}],
    los:[
      ["V||Die Tore sind offen."],
      ["G|excited|Und ab geht's!"],
      ["V||Beide Seiten rücken vor."]],
    // ---------- Ausschaltungen ----------
    erste:[
      ["V||Erste Ausschaltung: {a} holt {b}. {stand}."],
      ["G|excited|Da liegt {b}! {a} macht den Anfang!"],
      ["V||{a} erwischt {b}. Das erste Ding geht an {T}."]],
    einzel:[
      ["V|calm|{a} nimmt {b} raus. {stand}."],
      ["V|calm|{b} ist raus, {a} war's. {stand}."],
      ["G|excited|Zack! {a} über {b}!"],
      ["V|calm|{a} trifft {b}. {stand}."],
      ["G||{b} geht zu Boden. Gruß von {a}."],
      ["V|calm|{a} setzt sich gegen {b} durch."]],
    einzel_ohne:[
      ["V|calm|{b} ist raus."],
      ["G||Und {b} liegt am Boden."]],
    doppel:[
      ["V|calm|{b} und {b2}, beide raus. {stand}."],
      ["G|excited|Gleich zwei! {b} und {b2} liegen!","V|calm|{stand}."],
      ["V||Zwei auf einen Schlag: {b} und {b2}. {stand}."],
      ["G|excited|{b}! Und {b2}! Großreinemachen von {T}!"]],
    viele:[
      ["G|excited|{anzahlGross} auf einmal! Was für ein Durcheinander!","V|calm|Stand jetzt: {stand}."],
      ["V||Ein Knäuel, {anzahl} Ausschaltungen auf einmal. {stand}."]],
    gleichzeitig:[
      ["G|excited|Beide Seiten treffen! {b} und {b2} fallen!","V|calm|Zusammen {stand}."],
      ["V||Schlag und Gegenschlag: {b} raus, {b2} raus. {stand}."]],
    serie2:[
      ["V|calm|Wieder {a}. Nummer zwei."],
      ["G|excited|{a} schon wieder! Zwei!"]],
    serie3:[
      ["V|calm|{a}, schon Nummer drei. {stand}.","G|excited|Den muss endlich jemand stellen!"],
      ["G|excited|{a}! Dreimal! Sieht das denn keiner?"],
      ["V||Drei Ausschaltungen für {a}. Das ist heute der Unterschied."]],
    serie4:[
      {wenn:(w)=>w.diff>=0,z:["V||{a}, Nummer {serie}. {stand}."]},
      ["V|calm|Nummer {serie} für {a}."],
      ["G|excited|{serieGross} für {a}! Das ist eine Demonstration!"],
      ["G|angry|Schon wieder {a}! Geht da keiner drauf?"]],
    revanche:[
      ["G|excited|Die Antwort! {a} holt sich {b} zurück!","V|calm|Gerade war es noch andersherum."],
      ["V||{a} zahlt es {b} heim."]],
    paar_wieder:[
      ["V|calm|Schon wieder {a} gegen {b}.","G||Die zwei haben was miteinander."],
      ["G|excited|{a} gegen {b}, das kennen wir schon! Gleiches Ende!"]],
    wende:[
      ["G|excited|Führung gedreht! Jetzt vorn: {T}!","V||{stand}. Das Blatt hat sich gewendet."],
      ["V||{a} bringt {T} in Führung: {stand}.","G|excited|Jetzt wird's ein Spiel!"]],
    ausgleich:[
      ["V||Ausgleich durch {a}: {stand}."],
      ["G|excited|Gleichstand! Alles auf Anfang!","V|calm|{stand}."]],
    aufholen:[
      ["G|excited|Comeback von {T}! Eben noch weit hinten!","V||{stand}. Der Abstand schmilzt."],
      ["V||{a} verkürzt auf {stand}.","G||{T} hatte ich schon abgeschrieben. Nehm ich zurück."]],
    weit_weg:[
      {z:["V||{stand}. Alles läuft für {T}.","G|angry|{O}, wacht auf!"]},
      {z:["V|calm|Vorsprung jetzt {diffText}: {stand}.","G|angry|Bleibt doch zusammen, ihr Holzköpfe!"]},
      {z:["G|excited|{stand}! Das wird eine Lektion!"]}],
    k_recht:[
      ["V||Und wieder {b}. Genau davor hat der Kobold gewarnt."],
      ["G|excited|{b} schon wieder! Der kleine Schnüffler hatte recht!"]],
    kanter:[
      {z:["G|angry|{stand}! Das ist kein Kampf, das ist Fegen!","V|calm|Für {O} geht es jetzt um den Stolz."]},
      {z:["V|calm|{stand}. Das habe ich selten so gesehen.","G|angry|Ich will gar nicht hinsehen!"]},
      {z:["G|angry|{O}! Stellt euch wenigstens in den Weg!","V|deadpan|Der Weg ist sehr breit."]},
      {z:["V|calm|{stand}. Hier fällt keine Entscheidung mehr, sie ist gefallen.","G||Dann wird eben gefeiert."]}],
    ehre:[
      ["G|excited|Da! Ein Treffer für {T}! Sie leben noch!","V|calm|{a} hat {b} erwischt."],
      ["V|calm|Endlich {a}: {b} ist raus.","G|excited|Ehrentreffer? Egal, gezählt wird!"]],
    liegt:[
      ["V||{b} liegt, und {b} bleibt liegen. Keine Rückkehr mehr."],
      {wenn:(w)=>Math.abs(w.diff)<8,z:["G|excited|Das war's für {b}! Ab jetzt zählt jeder!"]},
      {wenn:(w)=>Math.abs(w.diff)>=8,z:["G||{b} bleibt draußen. Bitter."]}],
    // ---------- Antworten und Rueckbezuege ----------
    achten_trifft:[
      ["V||Da ist {a}, wie angekündigt. {stand}."],
      ["V|calm|Ich hatte {a} genannt.","G|angry|Ja, ja. Schreib es auf deinen Zettel."],
      ["G|excited|Da! {a}! Vex, du hattest recht!","V|deadpan|Notiert."]],
    achten_liegt:[
      ["G|excited|Und da liegt {a}! So viel zum Hinschauen.","V|calm|Geduld. Die Rückkehr läuft schon."],
      ["G||Vex, dein {a} liegt im Sand."]],
    tipp_trifft:[
      ["G|excited|Na? Hab ich {a} gesagt oder nicht?","V|deadpan|Ausnahmsweise."],
      ["G|excited|{a}! Wer hat das vorhergesagt? Ich!"]],
    tipp_liegt:[
      ["V|deadpan|{a} liegt. Deine Ansage, Gorrak.","G|angry|Der steht wieder auf! Wart ab!"]],
    mut:[
      {z:["G|excited|Oho, {a} geht allein nach vorn! Mutig. Oder sehr, sehr dumm."]}],
    mut_bestraft:[
      ["G|excited|Da liegt {b}! Ich sag doch: sehr, sehr dumm!"],
      ["G||Und bei {b} hat der Mut ein Ende."]],
    mut_belohnt:[
      ["V|calm|Nicht dumm: {a} hat getroffen.","G|angry|Glück gehabt!"]],
    luecke_fehlt:[
      ["G|angry|{f}! Wo bist du, wenn man dich braucht?!"],
      ["G|angry|Mit {f} wäre das nicht passiert!","V|calm|Das wissen wir nicht."]],
    // ---------- Sonstiges ----------
    verletzt:[
      ["V|calm|{b} hat sich verletzt. Das sieht nicht gut aus."],
      ["V|calm|Verletzung bei {b}. Kurz Luft anhalten."]],
    verletzt_weiter:[
      ["V|calm|{b} hat etwas abbekommen, macht aber weiter."]],
    pfiff:[
      ["V||Pfiff gegen {a}.","G|angry|Ach komm! Das war doch Sport!"],
      ["G|angry|Der Schiri pfeift {a}? Unfassbar!","V|calm|Er hat es gesehen."]],
    pfiff_streng:[
      ["V||Strafe gegen {a}. Das tut weh.","G|angry|Viel zu hart!"],
      ["G|angry|{a} muss raus?! Schiri!"]],
    falle:[
      ["G|excited|{b} tappt in die Falle! Ha!","V|calm|Die Falle stand lange genug da."],
      ["V||{b} hat die Falle übersehen."]],
    wand:[
      ["G|excited|Die Wand bricht! Jetzt ist freie Bahn!"],
      ["V||Die Wand ist eingebrochen. Der Weg ist frei."]],
    heilen:[
      ["V|calm|{a} flickt {b} wieder zusammen. Gute Arbeit."],
      ["V|calm|Unterschätzt: {a} hält {b} am Leben."]],
    abfang:[
      ["V|calm|{a} wirft sich dazwischen und rettet {b}.","G|excited|Das nenn ich Kameradschaft!"],
      ["G|excited|{a} fängt das ab! {b} bleibt stehen!"]],
    schlussphase:[
      {wenn:(w)=>w.diff>0&&w.diff<8,z:["V||Letzte dreißig Sekunden. Wer jetzt fällt, bleibt liegen. {stand}.","G|excited|Jetzt nur nicht hinfallen!"]},
      {wenn:(w)=>w.diff>=8,z:["V|calm|Letzte dreißig Sekunden. {stand}."]},
      {wenn:(w)=>w.diff===0,z:["V||Letzte dreißig Sekunden, Gleichstand. Wer jetzt fällt, bleibt liegen.","G|excited|Ich halt's nicht aus!"]}],
    schluss_hinten:[
      ["G|excited|Noch {diffText} Rückstand, {O}! Rein da!","V|calm|Dafür bleibt wenig Zeit."]],
    verlaengerung:[
      ["G|excited|Verlängerung! Der nächste Treffer entscheidet!","V||{stand}. Alles liegt auf einer Aktion."],
      ["V||Gleichstand nach vier Minuten. Die nächste Ausschaltung gewinnt."]],
    // ---------- Ruhige Momente ----------
    zwischen_eng:[
      ["V|calm|{stand}. Das bleibt eng.","G||Eng ist gut. Eng ist laut."],
      ["G||Keiner will nachgeben!","V|calm|Ein Treffer, und alles ist wieder offen."]],
    zwischen_klar:[
      {wenn:(w)=>w.diff>=4,z:["V|calm|{stand}. Gesucht wird eine Antwort von {O}.","G|angry|Suchen? Die sollen hauen!"]},
      {wenn:(w)=>w.diff>=4,z:["G|angry|Noch so eine Minute von {O}, und ich geh nach Hause.","V|deadpan|Die Tür ist offen."]},
      {wenn:(w)=>w.diff>=2,z:["V|calm|{stand}.","G||Noch ist nichts entschieden."]}],
    zwischen_wenig:[
      ["G||Jetzt wird abgetastet.","V|calm|Geduld zahlt sich hier oft aus."],
      ["V|calm|Kurze Ruhe. Beide Seiten sammeln sich."]],
    // Welt-Fakten (kommentar-weltfakten.ts)
    f_spitzenreiter:[{z:["V|calm|Tabellenführung für {t}, {punkte} Vorsprung.","G||Vorsprung ist, was man heute verteidigt."]}],
    f_spitze_nah:[{z:["V|calm|Platz {rang} für {t}, {punkte} hinter der Spitze.","G|excited|Dann wird da oben jetzt gezittert!"]}],
    f_keller:[{z:["V|calm|Nur Platz {rang} für {t}.","G||Von da geht es nur noch aufwärts."]}],
    f_sieglos:[{z:["V|calm|Seit {n} Spieltagen kein Sieg für {t}.","G|angry|Dann wird's heute Zeit!"]}],
    f_siegesserie:[{z:["V|calm|Zuletzt {n} Siege in Folge für {t}.","G||Irgendwer muss das doch bremsen."]}],
    f_ungeschlagen:[{z:["V|calm|Seit {n} Spieltagen keine Niederlage für {t}.","G||Heute könnte das enden."]}],
    f_disziplin_sieglos:[{z:["V|calm|Diese Saison noch kein Deathmatch-Sieg für {t}.","G|angry|Dann endlich!"]}],
    f_disziplin_stark:[{z:["V|calm|Jedes Deathmatch dieser Saison ging an {t}.","G||Das können die einfach."]}],
    f_revanche:[{z:["V|calm|Das letzte Aufeinandertreffen ging für {t} verloren.","G|angry|Dann ist heute Zahltag!"]}],
    f_derby:[{z:["G|excited|Und das ist ein Derby! Heute grüßt hier keiner!","V|deadpan|Ich grüße auch sonst nicht."]}],
    f_mvp:[{z:["V|calm|{a} ist Platz {p} im MVP-Rennen beider Ligen.","G||Und heute gibt's Punkte dafür."]}],
    f_teambester:[{z:["V|calm|{a} hat bei {t} diese Saison am meisten geliefert.","G||Dann gehört {a} auch heute gedeckt!"]}],
    f_disziplin_top:[{z:["V|calm|{a} liegt diese Saison im Deathmatch auf Platz {p}."]}],
    f_form:[{z:["V|calm|{a} war die letzten zwei Spieltage so stark wie nie in dieser Saison."]}],
    f_zuwachs:[{z:["V|calm|{a} wächst diese Saison so schnell wie kaum jemand.","G||Training wirkt, sag ich doch."]}],
    f_rueckkehr:[{z:["V|calm|{a} ist nach der Verletzung zurück.","G|excited|Willkommen zurück!"]}],
    f_exklub:[{z:["V|calm|{a} hat früher für die andere Seite gespielt.","G|angry|Das haben die dort nicht vergessen!"]}],
    f_debuet:[{z:["V|calm|{a} steht heute zum ersten Mal für {t} in der Arena.","G||Jetzt zeig was!"]}],
    // ---------- Kobold: eine Zahl, eine Folgerung ----------
    k_anteil:[
      ["K||Aufgemerkt! {a} hat {zahl} der {gesamt} Ausschaltungen von {t}. Wer {a} stellt, stoppt den Großteil."],
      ["K||Moment mal! {zahlGross} von {gesamt} Treffern gehen auf {a}. Ohne {a} ist bei {t} wenig los."]],
    k_opfer:[
      ["K||Auffällig! {a} lag schon {zahl}mal. Dort holt sich die Gegenseite die meisten Punkte."],
      ["K||Eine Spur! {zahlGross}mal {a} am Boden. Wer dort absichert, macht es wieder eng."]],
    k_ungetroffen:[
      ["K||Sieh an: {a} wurde noch kein einziges Mal ausgeschaltet. Und austeilen kann {a} auch."]],
    k_tempo:[
      ["K||Berechnet: {zahl} Ausschaltungen in der letzten halben Minute. Gerade entscheidet sich viel."],
      ["K||Interessant! Seit {sekunden} Sekunden fiel niemand. Beide Seiten fürchten den Fehler."]],
    k_saison:[
      ["K||Nachgeschlagen: {siege} Siege aus den letzten {spiele} Tagesduellen für {t}. {folge}"]],
    // ---------- Schluss ----------
    ende_klar:[
      ["V||Aus! {stand}. Das war deutlich.","G|excited|{siegPunkteGross} eingetütet!"],
      ["V||Schluss. {stand}. Was für eine Abfuhr.","G||Für {O} bleibt nur die Dusche."]],
    ende_knapp:[
      ["V||Aus! {stand}. Spannend bis zum Schluss.","G|excited|Mein Herz! Das war ein Spiel!"],
      ["V||Schluss, {stand}. So eng war das.","G||Davon wird man bei {O} noch träumen."]],
    ende_impact:[
      ["V||Gleichstand bei den Ausschaltungen. Die bessere Gesamtleistung gibt {T} den Sieg.","G|angry|Am Ende zählt, wer mehr gearbeitet hat!"]],
    ende_held:[
      ["V||Den Abend prägt {a}: {zahl} Ausschaltungen."],
      ["V|calm|Die Bestmarke heute: {a}, {zahl} Ausschaltungen."]],
    ende_tabelle:[
      {wenn:(w)=>w.ueberraschung,z:["V|calm|{siegPunkteGross} für {T}. Platz {rs} schlägt Platz {rv}.","G|excited|Das hat keiner kommen sehen!"]},
      {wenn:(w)=>!w.ueberraschung,z:["V|calm|{siegPunkteGross} für {T}."]}],
    ende_tipp_gut:[
      ["G|excited|Und {a}? Genau wie ich gesagt hab!"]],
    ende_tipp_schlecht:[
      ["V|deadpan|{a} war heute leiser, als du dachtest.","G|angry|Nächste Woche!"]],
    ende_fehlt:[
      ["G||Und {f} schaut hoffentlich zu. Nächstes Mal mit dabei."],
      ["V|calm|Gute Besserung an {f}."]],
    tschuess:[
      ["V||Bis zum nächsten Kampf."],
      ["G||Ich brauch ein Bier."],
      ["V|calm|Das war's aus der Arena."]]
  };

  const TG_TOP=["eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun","zehn"];
  // ---------------- Protokoll -> Drehbuch ----------------
  // g = Ergebnis von tdmGefecht (Format Respawn), zeit(e, takt) = Anzeige-Sekunde des Ereignisses (Zuschauersekunden ab Start der Wiedergabe).
  function tgDrehbuch(g,zeit){
    const k=g.kaempfer, ev=[];
    g.gefecht.takte.forEach((tk,ti)=>tk.ereignisse.forEach(e=>{
      const t=Math.round(zeit(e,ti+1)*100)/100;
      const a=e.wer!=null&&k[e.wer]?k[e.wer]:null, b=e.ziel!=null&&k[e.ziel]?k[e.ziel]:null;
      const rec=(art,x)=>ev.push(Object.assign({t,art,a:a&&a.n,b:b&&b.n,sa:a?a.side:null,sb:b?b.side:null},x));
      if(e.typ==="ko"){
        let zurueck=false;
        for(let j=ti+1;j<g.gefecht.takte.length&&!zurueck;j++)zurueck=g.gefecht.takte[j].ereignisse.some(x=>x.typ==="rueckkehr"&&x.wer===e.ziel);
        rec("aus",{liegt:!zurueck});
      } else if(e.typ==="verletzung"&&e.ziel!=null)rec("verletzt",{raus:!!e.raus});
      else if(e.typ==="foul-gelb")rec("pfiff",{});
      else if(e.typ==="foul-zeit"||e.typ==="foul-rot")rec("pfiff_streng",{});
      else if(e.typ==="falle")rec("falle",{});
      else if(e.typ==="wand-bricht")rec("wand",{});
      else if(e.typ==="heilen")rec("heilen",{});
      else if(e.typ==="abfang")rec("abfang",{});
      else if(e.typ==="schlussphase")rec("schlussphase",{});
      else if(e.typ==="verlaengerung")rec("verlaengerung",{});
    }));
    // "Allein nach vorn": weiter von allen Mitspielern weg als sonst (oberstes Zehntel des Spiels) und naeher am Gegner als an den Eigenen.
    const lagen=[], alle=[];
    g.gefecht.takte.forEach((tk,ti)=>{
      const p=tk.k||[];
      p.forEach((q,i)=>{
        if(!q||q.x==null||q.down||q.raus)return;
        let eigen=1e9, fremd=1e9;
        p.forEach((o,j)=>{ if(j===i||!o||o.x==null||o.down||o.raus)return; const d=Math.hypot(o.x-q.x,o.y-q.y); if(k[j].side===k[i].side)eigen=Math.min(eigen,d); else fremd=Math.min(fremd,d); });
        if(eigen<1e9&&fremd<1e9){ alle.push(eigen); lagen.push({ti,i,eigen,fremd}); }
      });
    });
    alle.sort((a,b)=>a-b);
    const weit=alle.length?alle[Math.floor(alle.length*0.9)]:1e9;
    for(const l of lagen)if(l.eigen>weit&&l.fremd<l.eigen)ev.push({t:Math.round(zeit({typ:"sturm"},l.ti+1)*100)/100,art:"allein",a:k[l.i].n,sa:k[l.i].side,b:null,sb:null});
    ev.sort((x,y)=>x.t-y.t);
    const letzte=ev.length?ev[ev.length-1].t:0;
    return {ereignisse:ev, ende:Math.max(letzte+1.5,zeit({typ:"rueckkehr"},g.gefecht.gespielt+1)),
      figuren:k.map(x=>({n:x.n,seite:x.side})), stand:g.teams.map(x=>x.seite!=null?x.seite:x.punkte), roh:g.teams.map(x=>x.punkte), entscheidung:g.entscheidung};
  }

  // ---------------- Planung ----------------
  // e = {drehbuch, teams:[name0,name1], fakten:[Weltfakt], siegPunkte, tabelle:{vorn}, duell, fehlt:[{a,seite}], bilanz:[{siege,spiele}], spielNr, saat}
  function tgPlane(e){
    const D=e.drehbuch, T=e.teams, saat=e.saat>>>0;
    const R=rgNeu({bank:TG_BANK,saat,spielNr:e.spielNr,start:0.4,oft:["einzel","doppel"]});
    const fakten=(e.fakten||[]).slice();
    const sp=e.siegPunkte?(e.siegPunkte===1?"ein Punkt":rgZahl(e.siegPunkte)+" Punkte"):null;
    const basis={T0:T[0],T1:T[1],siegPunkte:sp,siegPunkteGross:sp?rgGross(sp):null,vorn:e.vorn||null,r0:e.raenge?rgZahl(e.raenge[0]):null,r1:e.raenge?rgZahl(e.raenge[1]):null};
    const stand=[0,0], kos={}, tode={}, paar={}, maxRueck=[0,0], gemeldet={diff:0}, zuletzt={ko:-99,opfer:null,taeter:null}, koZeiten=[];
    const f=(e.fehlt||[])[0]||null;
    let warnung=null, achten=null, tipp=null, mut=null, koboldN=0, koboldT=-99, ruheN=0, letzteRuhe=-99;
    const seiteVon=(n)=>{ const x=D.figuren.find(q=>q.n===n); return x?x.seite:null; };
    const standText=(a,b,s)=>a===b?rgZahl(a)+" zu "+rgZahl(b):a>b?rgZahl(a)+" zu "+rgZahl(b)+" für "+T[s]:rgZahl(b)+" zu "+rgZahl(a)+" für "+T[1-s];
    const sicht=(s)=>({stand:standText(stand[s],stand[1-s],s),T:T[s],O:T[1-s],s:rgZahl(stand[s]),n:rgZahl(stand[1-s]),diff:stand[s]-stand[1-s],diffText:rgZahl(Math.abs(stand[s]-stand[1-s]))});

    // Ausschaltungen zu Buendeln (dicht nacheinander wird zusammengefasst statt hinterhergeredet)
    const koS=D.ereignisse.filter(x=>x.art==="aus");
    const buendel=[];
    for(const x of koS){ const b=buendel[buendel.length-1]; if(b&&x.t-b.t0<=2.2)b.liste.push(x); else buendel.push({t0:x.t,liste:[x]}); }
    const wichtig=buendel.map(b=>b.liste[b.liste.length-1].t).concat(D.ereignisse.filter(x=>x.art==="schlussphase"||x.art==="verlaengerung"||x.art==="verletzt").map(x=>x.t)).sort((a,b)=>a-b);
    const naechste=(t)=>{ const x=wichtig.find(v=>v>t+0.05); return x==null?D.ende:x; };

    // ---------- Einstieg ----------
    const ersteT=naechste(0);
    const ein=(key,w,extra)=>R.lege(key,Object.assign({},basis,w),Object.assign({ab:0.4,ende:ersteT+1.8,anlass:"einstieg",verfaellt:false},extra));
    ein("hallo",{},{});
    ein("tabelle",{},{anlass:"welt",quelle:e.vornQuelle||""});
    if(e.duell)ein("letztes",{tag:rgZahl(e.duell.tag),ergebnis:e.duell.text,letzterSieger:e.duell.sieger!=null?T[e.duell.sieger]:null,letzterVerlierer:e.duell.sieger!=null?T[1-e.duell.sieger]:null},{anlass:"welt",quelle:e.duell.quelle});
    const wahl=(seite)=>fakten.filter(x=>x.seite===seite&&x.spieler&&["mvp","disziplin_top","teambester","form","stark_zuletzt"].includes(x.art)&&!(x.art==="mvp"&&!TG_TOP.includes(x.w.p))).sort((a,b)=>b.gewicht-a.gewicht)[0]||null;
    const erste=(saat+(e.spielNr|0))%2;
    const kopf=(seite)=>{ const k=(e.kopf||[]).find(x=>x.seite===seite); return k?{art:"kopf",seite,spieler:k.a,w:{},quelle:k.quelle}:null; };
    const va=wahl(erste)||wahl(1-erste)||kopf(erste)||kopf(1-erste);
    if(va){
      const grund={mvp:"Platz "+va.w.p+" im MVP-Rennen",disziplin_top:"Platz "+va.w.p+" im Deathmatch dieser Saison",teambester:"bisher die beste Saison bei "+T[va.seite],form:"zuletzt zweimal ganz stark",stark_zuletzt:"beim letzten Mal ganz vorn",kopf:"die meisten Saisonpunkte bei "+T[va.seite]}[va.art];
      if(ein("achten_vex",{a:va.spieler,grund,grundGross:rgGross(grund)},{figur:va.spieler,anlass:"welt",quelle:va.quelle}))achten=va.spieler;
    }
    if(f)ein("fehlt",{a:f.a,T:T[f.seite]},{anlass:"welt",quelle:f.quelle});
    const andere=va?(wahl(1-va.seite)||kopf(1-va.seite)):null;
    if(andere&&ein("achten_gorrak",{a:andere.spieler,T:T[andere.seite]},{figur:andere.spieler,anlass:"welt",quelle:andere.quelle}))tipp=andere.spieler;
    ein("los",{},{});
    const weg=new Set([va,andere].filter(Boolean).map(x=>x.art+x.spieler));

    // ---------- Ablauf ----------
    const nimmFakt=(x,ab,ende)=>{
      const key="f_"+x.art; if(!TG_BANK[key]||weg.has(x.art+(x.spieler||x.seite)))return false;
      if(x.art==="mvp"&&!TG_TOP.includes(x.w.p))return false;
      // Serien und Tabelle eines Teams passen nur, solange das Spiel offen ist
      if(x.seite!=null&&!x.spieler&&(ab>100||stand[x.seite]-stand[1-x.seite]>=6))return false;
      const w=Object.assign({},basis,x.w,x.spieler?{a:x.spieler}:{},x.seite!=null?{t:T[x.seite]}:{});
      const ok=R.lege(key,w,{ab,ende,kuerzen:true,figur:x.spieler,anlass:"welt",quelle:x.quelle,bis:ab+8});
      if(ok)weg.add(x.art+(x.spieler||x.seite));
      return ok;
    };
    const faktFolge=fakten.filter(x=>TG_BANK["f_"+x.art]).sort((a,b)=>b.gewicht-a.gewicht||rgHash(a.art+a.spieler+saat)-rgHash(b.art+b.spieler+saat));

    const kobold=(ab,ende)=>{
      if(koboldN>=3||ab-koboldT<50||ab<35)return false;
      const w={}; let key=null, fig=null;
      const liste=Object.entries(kos).filter(([n])=>{ const s=seiteVon(n); return s!=null&&stand[s]>=6&&kos[n]>=3&&kos[n]/stand[s]>=0.45; }).sort((a,b)=>b[1]-a[1]);
      const tv=Object.entries(tode).sort((a,b)=>b[1]-a[1]), opfer=tv.length&&tv[0][1]>=3&&(!tv[1]||tv[0][1]>tv[1][1])?[tv[0]]:[];
      const heil=D.figuren.filter(x=>!tode[x.n]&&stand[1-x.seite]>=7&&kos[x.n]>=4);
      const fertig=new Set(R.zeilen.filter(z=>z.sprecher==="kobold").map(z=>z.art));
      const bil=(e.bilanz||[]).findIndex(b=>b&&b.spiele>=6&&(b.siege/b.spiele>=0.7||b.siege/b.spiele<=0.3));
      if(liste.length&&!fertig.has("k_anteil")){ const [n,z]=liste[0]; const s=seiteVon(n); key="k_anteil"; fig=n; Object.assign(w,{a:n,zahl:rgZahl(z),zahlGross:rgGross(rgZahl(z)),gesamt:rgZahl(stand[s]),t:T[s]}); }
      else if(opfer.length&&!fertig.has("k_opfer")){ const [n,z]=opfer[0]; const s=seiteVon(n); key="k_opfer"; fig=n; Object.assign(w,{a:n,zahl:rgZahl(z),zahlGross:rgGross(rgZahl(z)),t:T[s],O:T[1-s]}); }
      else if(bil>=0&&!fertig.has("k_saison")){ const b=e.bilanz[bil]; key="k_saison"; Object.assign(w,{t:T[bil],siege:rgZahl(b.siege),spiele:rgZahl(b.spiele),folge:b.siege/b.spiele>=0.7?"Da wird zugemacht, wenn es zählt.":"Ein Sieg heute wäre eine Überraschung."}); }
      else if(heil.length&&ab>100&&!fertig.has("k_ungetroffen")){ key="k_ungetroffen"; fig=heil[0].n; w.a=heil[0].n; }
      else return false;
      const ok=R.lege(key,w,{ab,ende,kuerzen:false,figur:fig,anlass:"zahl",quelle:key==="k_saison"?"Tabelle":"Protokoll bis "+Math.round(ab)+" s",bis:ab+6});
      if(ok){ koboldN++; koboldT=ab; if(key==="k_opfer")warnung=fig; }
      return ok;
    };

    // Ruhiges Fenster [ab, bis] fuellen: Kobold, Weltfakt, Zustand
    const ruhe=(bis)=>{
      for(let n=0;n<2;n++){
        const ab=Math.max(R.frei+0.6,zuletzt.ko+3.5);
        if(bis-ab<4.5||ab-letzteRuhe<9)return;
        const ende=bis+1;
        let ok=false;
        if(mut&&ab-mut.t>6)mut=null;
        ok=kobold(ab,ende);
        if(!ok&&ruheN%2===0){ for(const x of faktFolge){ if(nimmFakt(x,ab,ende)){ ok=true; break; } } }
        if(!ok){
          const d=Math.abs(stand[0]-stand[1]), vorn=stand[0]>=stand[1]?0:1;
          if(f&&d>=3&&vorn!==f.seite&&R.zeilen.some(z=>z.art==="fehlt")&&!R.zeilen.some(z=>z.art==="luecke_fehlt"))ok=R.lege("luecke_fehlt",{f:f.a},{ab,ende,anlass:"rueckbezug"});
          else if(stand[0]+stand[1]<2)ok=R.lege("zwischen_wenig",{},{ab,ende,anlass:"stand"});
          else {
            const w=sicht(vorn), satz=w.s+" zu "+w.n, eben=R.zeilen.some(z=>ab-z.t<25&&z.text.toLowerCase().includes(satz));
            if(!eben&&d<15)ok=R.lege(d>=2?"zwischen_klar":"zwischen_eng",w,{ab,ende,anlass:"stand"});
          }
          if(!ok)for(const x of faktFolge){ if(nimmFakt(x,ab,ende)){ ok=true; break; } }
        }
        if(!ok)return;
        ruheN++; letzteRuhe=ab;
      }
    };

    // Alle Ereignisse in Zeitfolge
    const andereEv=D.ereignisse.filter(x=>x.art!=="aus"&&x.art!=="allein"), alleinEv=D.ereignisse.filter(x=>x.art==="allein");
    let pfiffT=-99, heilN=0, abfangN=0, schluss=false;
    const zaehle=(x)=>{
      tode[x.b]=(tode[x.b]||0)+1;
      if(x.a&&x.sa!==x.sb){ kos[x.a]=(kos[x.a]||0)+1; stand[x.sa]++; const p=x.a+">"+x.b; paar[p]=(paar[p]||0)+1;
        maxRueck[1-x.sa]=Math.max(maxRueck[1-x.sa],stand[x.sa]-stand[1-x.sa]); }
    };
    const ereignis=(x)=>{
      const ende=naechste(x.t)+1.6, o={ab:x.t+0.2,bis:x.t+RG_VERSPAETUNG,ende,figur:x.a||x.b,anlass:"bild"};
      if(x.art==="schlussphase"){ schluss=true; const v=stand[0]>=stand[1]?0:1; R.lege("schlussphase",sicht(v),Object.assign(o,{bis:x.t+4,ende:null,verfaellt:false})); if(Math.abs(stand[0]-stand[1])>=1&&Math.abs(stand[0]-stand[1])<=4)R.lege("schluss_hinten",sicht(v),{ab:R.frei,ende,anlass:"stand"}); }
      else if(x.art==="verlaengerung")R.lege("verlaengerung",sicht(0),Object.assign(o,{bis:x.t+4,verfaellt:false}));
      else if(x.art==="verletzt")R.lege(x.raus?"verletzt":"verletzt_weiter",{b:x.b},Object.assign(o,{figur:x.b}));
      else if((x.art==="pfiff"||x.art==="pfiff_streng")&&x.t-pfiffT>20){ if(R.lege(x.art,{a:x.a},o))pfiffT=x.t; }
      else if(x.art==="falle"&&x.b)R.lege("falle",{b:x.b},Object.assign(o,{figur:x.b}));
      else if(x.art==="wand"&&!R.zeilen.some(z=>z.art==="wand"))R.lege("wand",{},o);
      else if(x.art==="heilen"&&heilN<1&&x.a&&x.b&&x.a!==x.b&&naechste(x.t)-x.t>5&&x.t>40){ if(R.lege("heilen",{a:x.a,b:x.b},Object.assign(o,{bis:x.t+1})))heilN++; }
      else if(x.art==="abfang"&&abfangN<1&&x.a&&x.b&&naechste(x.t)-x.t>4){ if(R.lege("abfang",{a:x.a,b:x.b},Object.assign(o,{bis:x.t+1})))abfangN++; }
    };
    const buendelSprechen=(B)=>{
      const vorher=stand.slice(), erstesMal=vorher[0]+vorher[1]===0;
      const vorKos=Object.assign({},kos), vorPaar=Object.assign({},paar), vorZuletzt=Object.assign({},zuletzt);
      B.liste.forEach(zaehle);
      const x=B.liste[0], last=B.liste[B.liste.length-1].t, n=B.liste.length;
      for(const y of B.liste)koZeiten.push(y.t);
      const seiten=new Set(B.liste.map(y=>y.sb));
      const haupt=B.liste.find(y=>y.a)||x, s=haupt.sa!=null?haupt.sa:1-haupt.sb;
      const ende=naechste(last)+1.6;
      const o={ab:last+0.2,bis:x.t+RG_VERSPAETUNG+(n>1?2.2:0),ende,figur:haupt.a||haupt.b,anlass:"bild"};
      const w=Object.assign(sicht(s),{a:haupt.a,b:haupt.b,b2:n>1?B.liste[1].b:null,anzahl:rgZahl(n),anzahlGross:rgGross(rgZahl(n))});
      const dVor=vorher[s]-vorher[1-s], d=stand[s]-stand[1-s];
      const serie=haupt.a?kos[haupt.a]:0; w.serie=rgZahl(serie); w.serieGross=rgGross(rgZahl(serie));
      let key=null;
      const liegt=B.liste.find(y=>y.liegt);
      if(erstesMal&&n===1&&haupt.a)key="erste";
      else if(n>=3)key="viele";
      else if(mut&&B.liste.some(y=>y.b===mut.n)){ key="mut_bestraft"; w.b=mut.n; o.figur=mut.n; mut=null; }
      else if(warnung&&B.liste.some(y=>y.b===warnung)){ key="k_recht"; w.b=warnung; o.figur=warnung; warnung=null; }
      else if(n===2&&seiten.size===2)key="gleichzeitig";
      else if(dVor<0&&d>0&&haupt.a)key="wende";
      else if(dVor<0&&d===0&&haupt.a)key="ausgleich";
      else if(n===1&&haupt.a&&d<0&&maxRueck[s]>=4&&maxRueck[s]+d>=2&&!gemeldet.aufholen){ key="aufholen"; gemeldet.aufholen=true; }
      else if(haupt.a&&achten===haupt.a&&!vorKos[haupt.a]&&!R.zeilen.some(z=>z.art==="achten_trifft"))key="achten_trifft";
      else if(haupt.a&&tipp===haupt.a&&!vorKos[haupt.a]&&!R.zeilen.some(z=>z.art==="tipp_trifft"))key="tipp_trifft";
      else if(haupt.a&&mut&&mut.n===haupt.a){ key="mut_belohnt"; mut=null; }
            else if(haupt.a&&dVor<=-10&&d<0&&!gemeldet["ehre"+s]){ key="ehre"; gemeldet["ehre"+s]=true; }
      else if([12,30,50].some(m=>d>=m&&dVor<m))key="kanter";
      else if(n===2&&d>=gemeldet.diff+1&&d>=4)key="doppel";
      else if(serie>=4&&[4,8,14,20].some(m=>serie>=m&&(vorKos[haupt.a]||0)<m))key="serie4";
      else if(serie===3)key="serie3";
      else if(n===1&&d>=5&&d<12&&d>=gemeldet.diff+4){ key="weit_weg"; gemeldet.diff=d; }
      else if(n===2)key="doppel";
      else if(liegt){ key="liegt"; w.b=liegt.b; o.figur=liegt.b; }
      else if(haupt.a&&vorZuletzt.taeter===haupt.b&&vorZuletzt.opfer&&seiteVon(vorZuletzt.opfer)===s&&x.t-vorZuletzt.ko<12&&!R.zeilen.some(z=>z.art==="revanche"))key="revanche";
      else if(haupt.a&&vorPaar[haupt.a+">"+haupt.b]>=1&&!R.zeilen.some(z=>z.art==="paar_wieder"))key="paar_wieder";
      else if(achten&&B.liste.some(y=>y.b===achten)&&!R.zeilen.some(z=>z.art==="achten_liegt")){ key="achten_liegt"; w.a=achten; o.figur=achten; }
      else if(tipp&&B.liste.some(y=>y.b===tipp)&&!R.zeilen.some(z=>z.art==="tipp_liegt")){ key="tipp_liegt"; w.a=tipp; o.figur=tipp; }
      else if(serie===2&&haupt.a&&rgHash(haupt.a+saat)%2)key="serie2";
      else key=haupt.a?"einzel":"einzel_ohne";
      if(n===2&&(key==="doppel")&&!B.liste[1].b)key="einzel";
      let ok=R.lege(key,w,o);
      // passt der besondere Satz nicht mehr, dann wenigstens der kurze
      if(!ok&&key!=="einzel_ohne")ok=R.lege(haupt.a?"einzel":"einzel_ohne",w,o)||R.lege("einzel_ohne",w,o);
      zuletzt.ko=last; zuletzt.taeter=haupt.a; zuletzt.opfer=haupt.b;
    };

    const schritte=buendel.map(B=>({t:B.t0,B})).concat(andereEv.map(x=>({t:x.t,x}))).sort((a,b)=>a.t-b.t);
    let mutN=0;
    for(const st of schritte){
      if(!schluss)ruhe(st.t);
      if(st.B){
        buendelSprechen(st.B);
        // Gorraks Zuruf in eine Luecke: nur wenn die Figur laut Protokoll wirklich allein vorne steht und danach etwas passiert
        const x=alleinEv.find(q=>q.t>=R.frei+0.3&&q.t>40&&buendel.some(z=>z.t0>q.t&&z.t0-q.t<8&&z.liste.some(y=>y.a===q.a||y.b===q.a))&&naechste(q.t)-q.t>2.5);
        if(mutN<1&&!schluss&&x&&x.t-R.frei<20){
          if(R.lege("mut",{a:x.a},{ab:x.t,bis:x.t+1,ende:naechste(x.t)+1.6,figur:x.a,anlass:"bild"})){ mut={n:x.a,t:x.t}; mutN++; }
        }
      } else ereignis(st.x);
      }
    if(!schluss)ruhe(D.ende);

    // ---------- Ende ----------
    const sieger=D.stand[0]>=D.stand[1]?0:1;
    const rr=e.raenge, we=Object.assign({},basis,sicht(sieger),{T:T[sieger],O:T[1-sieger],stand:standText(D.roh[sieger],D.roh[1-sieger],sieger),
      ueberraschung:!!(rr&&rr[sieger]>rr[1-sieger]+4),rs:rr?rgZahl(rr[sieger]):null,rv:rr?rgZahl(rr[1-sieger]):null});
    const am=Math.max(D.ende,R.frei+0.3);
    const fin=(key,w,opt)=>R.lege(key,w,Object.assign({ab:am,anlass:"ende",verfaellt:false},opt||{}));
    fin(D.entscheidung==="impact"?"ende_impact":(Math.abs(D.roh[0]-D.roh[1])<=3?"ende_knapp":"ende_klar"),we);
    const held=Object.entries(kos).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
    if(held&&held[1]>=3)fin("ende_held",{a:held[0],zahl:rgZahl(held[1])},{figur:held[0]});
    if(tipp&&held&&tipp===held[0])fin("ende_tipp_gut",{a:tipp},{anlass:"rueckbezug",figur:tipp});
    else if(tipp&&!(kos[tipp]>=3))fin("ende_tipp_schlecht",{a:tipp},{anlass:"rueckbezug",figur:tipp});
    if(sp)fin("ende_tabelle",we);
    if(f)fin("ende_fehlt",{f:f.a},{anlass:"rueckbezug"});
    fin("tschuess",{});
    return {zeilen:R.zeilen};
  }
  // TG-REIN-ENDE
  // Drehbuch aus dem gebuchten Rechenweg (Headless, Protokoll-Skript und Anzeige lesen dasselbe).
  function tdmDrehbuch(saat){
    const {mine,gegner,n}=tdmDuellRoster();
    if(!mine.length||!gegner.length)return null;
    const g=tdmGefecht([mine,gegner],saat,n);
    if(g.format!=="respawn")return null;
    const rg=g.gefecht.regel, R={g,mitOrt:!!g.gefecht.start};
    const zeit=(e,takt)=>(TDM_REPLAY_ANMARSCH+(takt-1+tdmRespZeitpunkt(e,R))*rg.taktSek)*rg.dehnung;
    return Object.assign(tgDrehbuch(g,zeit),{sekunden:rg.spielSek});
  }
