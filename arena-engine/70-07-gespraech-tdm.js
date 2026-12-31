  // GESPRAECHSBLATT TEAM DEATHMATCH (31.12., zweite Runde): Gespraech statt Meldeliste. Liest das fertige Takt-Protokoll (nur Anzeige) und plant mit
  // der Regie (70-06). Vex fuehrt sachlich, Gorrak poltert, der Kobold bringt zwei- bis dreimal eine Zahl samt Folgerung.
  // Hoechstens jede dritte Ausschaltung wird einzeln genannt; der Rest kommt in Zusammenhaengen (Lauf, Jagd, Einzelkaempfer, Lawine, Kopf an Kopf).
  // Jede Zahl kommt aus Protokoll oder Spielstand; nie wird etwas vom Ausgang vorweggenommen.
  // TG-REIN-ANFANG
  // Fassung = Zeilen "Sprecher|Stimmung|Text" (V = Vex, G = Gorrak, K = Kobold), meist als Wechselrede. Teamnamen nie gebeugt, nie mit Artikel,
  // nie als Subjekt eines Verbs. Personen ohne "er" oder "sie".
  const TG_BANK={
    // ================= EINSTIEG (rund 25 Sekunden) =================
    hallo:[
      ["V||Willkommen! {T0} gegen {T1}, Deathmatch."],
      ["V||Guten Abend aus der Arena: {T0} gegen {T1}."],
      ["V||Die Ränge sind voll: {T0} gegen {T1}."]],
    lage_oben:[{z:["V||Platz {r0} gegen {r1}, ein Spitzenduell um {siegPunkte}.","G|excited|Wer verliert, sieht die Spitze nur noch von hinten!"]}],
    lage_keller:[{z:["V||Platz {r0} gegen {r1}, beide brauchen die {siegPunkte}.","G|angry|Unten raus kommt man nicht mit Zuschauen!"]}],
    lage_gefaelle:[{z:["V||Platz {r0} gegen {r1}, {siegPunkte} zu holen. Auf dem Papier klar.","G|angry|Papier! Hab ich noch nie zuschlagen sehen."]}],
    lage_mitte:[{z:["V||Platz {r0} gegen {r1}. Wer gewinnt, holt {siegPunkte} und rückt nach oben.","G||Die {siegPunkte} will heute jemand haben."]}],
    lage_fremd:[{z:["V||Ein Sieg bringt hier {siegPunkte}.","G|excited|Dann holt sie euch!"]}],
    letztes:[
      {wenn:(w)=>w.letzterSieger,z:["V||Spieltag {tag} gab es das schon: {ergebnis}.","G|angry|Und {letzterVerlierer} will das geradebiegen!"]},
      {wenn:(w)=>!w.letzterSieger,z:["V||Spieltag {tag} trennte man sich unentschieden.","G|angry|Heute bitte mit Sieger!"]}],
    erstes_duell:[
      ["V||Erstes Duell der Saison, keine alte Rechnung."],
      ["V||Die beiden treffen heute zum ersten Mal in dieser Saison aufeinander."]],
    form_sieglos:[{z:["V|calm|{t}: seit {n} Spieltagen kein Sieg.","G|angry|Dann haut mal auf den Tisch!"]}],
    form_serie:[{z:["V|calm|{t} kommt mit {n} Siegen in Folge.","G||Umso lauter knallt der Sturz."]}],
    form_ungeschlagen:[{z:["V|calm|{t}: seit {n} Spieltagen ungeschlagen.","G||Irgendwann erwischt es jeden."]}],
    form_bilanz:[
      {z:["V|calm|{t} hat zuletzt {siege} von {spiele} Tagesduellen gewonnen."],wenn:(w)=>w.quote>=0.6},
      {z:["V|calm|{t} hat zuletzt nur {siege} von {spiele} Tagesduellen gewonnen."],wenn:(w)=>w.quote<=0.4}],
    fehlt:[{z:["V||{a} fehlt bei {T} verletzt."]}],
    anderswo:[
      {z:["V||{T} ohne {a}: heute beim {disziplin} aufgestellt.","G|angry|Die stärkste Waffe nicht in der Arena?!"]},
      {z:["V||Überraschung: {a} steht für {T} heute beim {disziplin}.","G||Mutig. Oder leichtsinnig."]}],
    sterne:[
      {z:["V||Die Stars: {a0} bei {T0}, {a1} bei {T1}."]},
      {z:["V||Achtet auf {a0} und auf {a1}."]}],
    stern_eins:[{z:["V||Star bei {t}: {a}."]}],
    faden:[
      {z:["G|excited|So einen Kampf reißt ein Einzelner herum!","V|calm|Nein, die Mannschaft, die zusammenbleibt."]},
      {z:["V|calm|Heute entscheidet, wer als Mannschaft auftritt.","G|angry|Quatsch, ein Wüterich reicht!"]},
      {z:["G||Am Ende holt's einer allein.","V|calm|Ich tippe auf die Breite, Gorrak."]}],
    bruecke:[
      {wenn:(w)=>w.da,z:["V||Und es läuft schon: {stand}."]},
      {wenn:(w)=>!w.da,z:["G|excited|Tore auf!"]}],
    // ================= EINZELNE HOEHEPUNKTE =================
    erste:[
      ["V||Erste Ausschaltung: {a} erwischt {b}.","G|excited|So fängt man an!"],
      ["G|excited|Da liegt {b}! {a} eröffnet den Abend!","V|calm|{stand}."]],
    wende:[
      ["G|excited|Jetzt ist es gedreht! {a} holt die Führung!","V||{stand}. Vor einem Augenblick sah das anders aus."],
      ["V||{a} bringt {T} nach vorn: {stand}.","G|excited|Ich hab's doch gerochen!"]],
    ausgleich:[
      ["G|excited|Gleichstand! {a}!","V|calm|{stand}. Alles auf Anfang."],
      ["V||{a} gleicht aus, {stand}.","G||Jetzt zählt jeder Fehler."]],
    stern_trifft:[
      ["V||Da ist {a}, wie angekündigt.","G|angry|Ja, ja. Schreib dir ruhig einen Stern auf."],
      ["G|excited|Da! {a}! Da ist der Name!","V|calm|Angekündigt und geliefert."]],
    stern_beides:[
      ["G|excited|{a} trifft, und liegt gleich selbst!","V|calm|Großer Name, kurze Freude."],
      ["V||{a} schlägt zu und geht im selben Atemzug zu Boden.","G|angry|Austeilen ja, einstecken auch!"]],
    stern_faellt:[
      ["G|excited|Und da geht {a} zu Boden! Unser großer Name!","V|calm|Die Rückkehr läuft. Aber die Lücke spürt man."],
      ["V||{a} erwischt, ausgerechnet.","G|angry|Ausgerechnet? Genau deshalb geht man auf die Besten!"],
      ["G||So viel zum Star: {a} liegt im Sand.","V|calm|Jetzt muss jemand anderes die Verantwortung übernehmen."]],
    serie:[
      ["V||Zum {nte} Mal schlägt {a} zu.","G|excited|Den Lauf muss jemand brechen!"],
      ["G|excited|{a}! Schon {serie} Ausschaltungen!","V|calm|Und noch hat niemand eine Antwort darauf."],
      ["G|angry|Stellt endlich jemanden vor {a}!","V|deadpan|Freiwillige werden gesucht."],
      ["V||{a} steht jetzt bei {serie} Ausschaltungen.","G||Das ist kein Zufall mehr, das ist Handwerk."]],
    mut:[
      {z:["G|excited|Schaut mal, {a} geht ganz allein nach vorn. Mutig. Oder sehr, sehr dumm."]}],
    mut_bestraft:[
      ["G|excited|Da habt ihr es! Allein vor, und weg!","V|calm|{b} hatte keine Rückendeckung."],
      ["V||Allein vorn, und jetzt am Boden: {b}.","G||Ohne Hilfe nach vorn, selbst schuld."]],
    mut_belohnt:[
      ["V|calm|Nicht dumm: {a} trifft trotzdem.","G|angry|Glück! Reines Glück!"]],
    verletzt:[
      ["V|calm|{b} hat sich verletzt und muss raus. Das ist bitter.","G||Kopf hoch, {b}. Sowas will keiner sehen."]],
    verletzt_weiter:[
      ["V|calm|{b} hat etwas abbekommen, macht aber weiter.","G||Zäh! Das mag ich."]],
    pfiff:[
      ["V||Pfiff gegen {a}.","G|angry|Ach komm! Das war doch Sport!","V|calm|Nicht nach meinem Regelbuch."],
      ["G|angry|Der Schiri pfeift {a}? Wofür denn?","V|calm|Für genau das, was wir alle gesehen haben."]],
    pfiff_streng:[
      ["V||Strafe gegen {a}. Das tut weh.","G|angry|Viel zu hart!"]],
    falle:[
      ["G|excited|{b} tappt in die Falle! Ha!","V|calm|Die steht da schon die ganze Zeit."],
      ["V||{b} hat die Falle übersehen.","G||Augen auf, das Ding leuchtet doch!"]],
    wand:[
      ["G|excited|Die Wand bricht!","V|calm|Damit gibt es einen neuen Weg nach drüben."]],
    schlussphase:[
      {wenn:(w)=>Math.abs(w.diff)<8&&w.diff!==0,z:["V||Letzte dreißig Sekunden: keine Rückkehr mehr. {stand}.","G|excited|Jetzt nur nicht hinfallen!"]},
      {wenn:(w)=>w.diff===0,z:["V||Letzte dreißig Sekunden bei Gleichstand, und niemand kommt mehr zurück.","G|excited|Ich halt's nicht aus!"]},
      {wenn:(w)=>Math.abs(w.diff)>=8,z:["V|calm|Letzte dreißig Sekunden.","G||Wer noch steht, soll wenigstens ordentlich aufhören."]}],
    verlaengerung:[
      ["G|excited|Verlängerung!","V||Die nächste Ausschaltung entscheidet alles."]],
    letzter:[
      ["V||Und {b} bleibt draußen, diesmal endgültig.","G|angry|So kurz vor Schluss!"]],
    // ================= ZUSAMMENHAENGE =================
    // Einzelkaempfer: {a} hat {zahl} von {gesamt} fuer {t}
    solo_start:[
      {z:["G|excited|Merkt ihr das? Bei {t} trifft eigentlich nur {a}.","V|calm|{zahlGross} von {gesamt}. Du hast ausnahmsweise recht.","G||Ausnahmsweise?!"]},
      {z:["V|calm|Das Bild wird klar: {a} trägt {t} fast allein, {zahl} von {gesamt}.","G|excited|Ein Wüterich! Genau davon rede ich!"]}],
    solo_plan:[
      {z:["V|calm|Wenn ich {O} wäre: zwei auf {a}, und der Spuk ist vorbei.","G||Wenn du {O} wärst, hätten die schon verloren.","V|deadpan|Danke."]},
      {z:["G|angry|Warum nimmt sich {O} {a} nicht zur Brust?","V|calm|Weil man dafür erst einmal rankommen muss."]},
      {z:["V|calm|Alles hängt an {a}. Fällt {a} zweimal schnell, steht {t} ohne Angriff da.","G||Dann sollen die mal anfangen."]}],
    solo_weiter:[
      {z:["G|excited|{a} ist ein Ein-Personen-Heer! {zahlGross} inzwischen!","V|calm|Und der Rest von {t} schaut mit."]},
      {z:["V|calm|{zahlGross} Ausschaltungen für {a}, {gesamt} für ganz {t}.","G|angry|Dann macht euch endlich nützlich, ihr anderen!"]},
      {z:["G||Ich sag {a}, {a} und noch mal {a}.","V|calm|Die Liste ist leider vollständig."]}],
    // Lauf: {T} {zahl} Ausschaltungen, die anderen {gegen}
    lauf:[
      {z:["G|excited|Was für eine Welle von {T}!","V|calm|{zahlGross} zu {gegen} seit unserem letzten Blick. {stand}."]},
      {z:["V|calm|Gerade läuft alles für {T}: {zahl} zu {gegen} in kurzer Zeit.","G|angry|{O}, ihr steht da wie bestellt und nicht abgeholt!"]},
      {z:["G|excited|Jetzt rollt {T}!","V|calm|Man sieht es: bei {T} kommt man zu zweit, bei {O} allein."],wenn:(w)=>w.zuzweit}],
    jagd:[
      {z:["V|calm|Es fällt auf, wie oft es {b} trifft. {zahlGross}mal schon.","G||Da hat jemand ein Ziel an die Brust gemalt.","V|calm|Und {t} muss da absichern."]},
      {z:["G|angry|Immer wieder {b}! Lasst {b} doch mal Luft holen!","V|calm|Die Gegenseite denkt nicht daran."]}],
    breit:[
      {z:["V|calm|Bei {T} treffen {zahl} verschiedene. Da gibt es keinen, den man ausschalten muss.","G||Alle hauen. So mag ich das."]},
      {z:["G|excited|Guckt euch {T} an, das ist ein ganzes Rudel!","V|calm|{zahlGross} verschiedene Schützen. Das ist schwer zu verteidigen."]}],
    eng:[
      {z:["V|calm|{stand}. Niemand setzt sich ab.","G|excited|So will ich das! Zahn um Zahn!"]},
      {z:["G||Keiner gibt einen Schritt her.","V|calm|Darum entscheidet jetzt, wer als Erster einen Fehler macht."]},
      {z:["V|calm|Bei diesem Abstand kippt alles mit zwei schnellen Ausschaltungen.","G||Dann macht sie, verdammt!"]}],
    aufholen:[
      {z:["G|excited|Die kommen zurück! Eben noch weit hinten!","V|calm|{stand}. Aus dem Rückstand ist ein Kampf geworden."]},
      {z:["V|calm|Das Blatt wendet sich. {T} war schon abgehängt.","G||Ich hatte {T} längst beerdigt. Nehm ich zurück."]}],
    vorn:[
      {z:["V|calm|Das ist inzwischen ein Polster: {stand}.","G||Polster sind zum Draufschlagen da."]},
      {z:["G|angry|{O}, wacht endlich auf!","V|calm|Noch ist das aufzuholen. Aber die Zeit läuft."]},
      {z:["V|calm|Der Unterschied liegt im Nachsetzen: {T} lässt keine Pause zu.","G||Und {O} macht Pause."]}],
    // ---------- Lawine: hoert auf zu zaehlen ----------
    lawine_warum_anderswo:[{z:["V|calm|Jetzt rächt sich, dass {a} beim {disziplin} steht.","G|angry|Während hier alles brennt!"]}],
    lawine_warum_fehlt:[{z:["V|calm|Ein Grund liegt auf der Hand: {a} fehlt verletzt.","G||Ein Grund. Aber doch nicht für so was!"]}],
    lawine_warum_breit:[{z:["G|angry|Wie kann das sein?","V|calm|Bei {T} treffen {zahl} verschiedene. {O} findet kein Mittel dagegen."]}],
    lawine_tabelle:[
      {z:["V|calm|Für die Tabelle heißt das: {siegPunkte} an {T}, nichts für {O}.","G|angry|Und das bei Platz {ro}! Da liest heute jemand die Tabelle zweimal."]},
      {z:["V|calm|Platz {rv} gegen Platz {ro}, und man sieht keinen Unterschied in diese Richtung.","G||Tabellen lügen. Heute jedenfalls."]}],
    lawine_humor:[
      {z:["G||Ich hole mir was zu trinken. Ruft mich, wenn {O} trifft.","V|deadpan|Du wirst verdursten."]},
      {z:["V|deadpan|Die gute Nachricht für {O}: Schlimmer als jetzt wird das Zählen nicht.","G||Schlimmer geht immer."]},
      {z:["G|angry|Meine Großmutter verteidigt besser, und die ist ein Stein!","V|calm|Ich habe sie gesehen. Ein guter Stein."]},
      {z:["V|calm|Ich höre auf zu zählen, Gorrak.","G||Gut. Mir gehen sowieso die Finger aus."]},
      {z:["G||Sagt mal, {O}, soll ich euch eine Karte zur anderen Seite zeichnen?","V|deadpan|Zeichne langsam."]},
      {z:["V|calm|So ein Abend bleibt in der Kabine hängen. {O} braucht danach ein langes Gespräch.","G||Und ein kurzes Bier."]},
      {z:["G|angry|Stellt wenigstens eine Kiste in den Weg!","V|calm|Die Kiste hätte heute die beste Quote bei {O}."]},
      {z:["G||Sagt mal, ist das Tor von {O} eigentlich offen, damit alle rausgehen können?","V|deadpan|Nicht komisch. Ein wenig komisch."]}],
    lawine_stolz:[{z:["V|calm|Für {O} geht es jetzt nur noch um eines: ein Zeichen setzen, damit man sich morgen noch in die Augen sehen kann.","G||Einer reicht. Nur einer!"]}],
    ehre:[
      ["G|excited|Da! Ein Treffer für {T}! Sie leben!","V|calm|{a} hat {b} erwischt. Das wird heute gefeiert."]],
    // ---------- Liga und Team (aus dem Spielstand) ----------
    f_mvp:[{z:["V|calm|Nebenbei: {a} steht im MVP-Rennen beider Ligen auf Platz {p}.","G||Und heute wird nachgelegt, oder?"]}],
    f_mvp_spitze:[{z:["V|calm|An der MVP-Spitze liegt {m} mit {abstand} Punkten Vorsprung vor {m2}.","G|angry|Die beiden sollen mal hierher kommen!"]}],
    f_teambester:[{z:["V|calm|{a} hat bei {t} diese Saison am meisten geliefert.","G||Dann ist das heute die Figur, die man stellen muss."]}],
    f_disziplin_top:[{z:["V|calm|In der Deathmatch-Wertung dieser Saison steht {a} auf Platz {p}.","G||Sieht man das auch heute?"]}],
    f_form:[{z:["V|calm|{a} war die letzten zwei Spieltage so stark wie nie in dieser Saison.","G||Lass die Figur ruhig so weitermachen."]}],
    f_zuwachs:[{z:["V|calm|Kaum jemand wächst diese Saison so schnell wie {a}.","G||Training! Ich predige das seit Jahren.","V|deadpan|Du predigst Bier."]}],
    f_rueckkehr:[{z:["V|calm|{a} ist nach der Verletzung zurück.","G|excited|Willkommen zurück in der Hölle!"]}],
    f_exklub:[{z:["V|calm|{a} hat früher für die Gegenseite gekämpft.","G|angry|Und das haben die dort nicht vergessen!"]}],
    f_debuet:[{z:["V|calm|{a} steht heute zum ersten Mal für {t} in der Arena.","G||Dann zeig mal was!"]}],
    f_disziplin_sieglos:[{z:["V|calm|Für {t} gab es diese Saison noch keinen Sieg im Deathmatch.","G|angry|Dann wird's Zeit!"]}],
    f_disziplin_stark:[{z:["V|calm|Jedes Deathmatch dieser Saison ging an {t}.","G||Die können das einfach."]}],
    // ---------- der rote Faden zwischendurch ----------
    faden_solo:[{z:["G|excited|Na, Vex? Ein Einzelner! {a}! Ich bleib dabei!","V|calm|Abgerechnet wird am Schluss."]}],
    faden_breit:[{z:["V|calm|Bei {T} verteilt sich das auf viele Schultern, Gorrak.","G||Noch ist nichts abgerechnet!"]}],
    // ================= KOBOLD =================
    k_anteil:[
      ["K||Aufgemerkt! {zahlGross} von {gesamt} Ausschaltungen für {t} stammen von {a}. Folgerung: Wer {a} stellt, stellt {t}.","G||Der kleine Schnüffler hat ja Augen!"],
      ["K||Moment mal! Ohne {a} hätte {t} heute nur {rest} Ausschaltungen. Folgerung: eine einzige Verteidigung würde genügen.","V|calm|Sauber gerechnet."]],
    k_opfer:[
      ["K||Auffällig! {a} lag schon {zahl}mal. Folgerung: Die Gegenseite sucht genau diese Stelle.","G||Dann soll da mal jemand aufpassen!"],
      ["K||Eine Spur! {zahlGross}mal {a} am Boden. Folgerung: Dort gehört eine zweite Person hin.","V|calm|Gute Idee. Mal sehen, ob sie jemand hat."]],
    k_breit:[
      ["K||Nachgezählt! Bei {t} haben {zahl} verschiedene getroffen. Folgerung: Einen Einzelnen zuzustellen, hilft nicht.","G||Dann stellt halt alle zu!"],
      ["K||Interessant! {gesamtGross} Ausschaltungen, verteilt auf {zahl} Köpfe. Folgerung: Das ist kein Lauf, das ist ein System.","V|calm|Und {O} hat noch keines dagegen."]],
    k_heil:[
      ["K||Bemerkt? {a} hat schon {zahl}mal jemanden zusammengeflickt. Folgerung: Zuerst die Heilung stellen, dann fallen die anderen.","G||Hinterhältig. Gefällt mir."]],
    k_tempo:[
      ["K||Ausgerechnet! Etwa alle {sekunden} Sekunden fällt bei {t} jemand. Folgerung: Die Rückkehr kommt nicht mehr hinterher.","G|angry|Dann lauft schneller!"]],
    k_bilanz:[
      ["K||Verglichen! {a}: {zahl} Ausschaltungen, selbst am Boden {tode}. Folgerung: An dieser Figur kommt {O} bisher nicht vorbei.","G||Dann geht halt hintenrum!"]],
    k_paar:[
      ["K||Ein Muster! {a} hat {b} schon {zahl}mal erwischt. Folgerung: {b} sollte den Weg wechseln.","G||Oder zurückschlagen!"]],
    // ================= SCHLUSS =================
    ende_klar:[
      ["V||Aus! {stand}.","G|excited|Keine Fragen mehr offen!"],
      ["V||Schluss. {stand}.","G||Das war eine Abreibung."]],
    ende_knapp:[
      ["V||Aus! {stand}.","G|excited|Mein Herz! Was für ein Abend!"],
      ["V||Schluss, {stand}.","G||Davon wird man bei {O} noch lange reden."]],
    ende_impact:[
      ["V||Gleichstand bei den Ausschaltungen. Die bessere Gesamtleistung gibt {T} den Sieg.","G|angry|Am Ende zählt, wer mehr gearbeitet hat!"]],
    ende_solo:[
      ["V||Und über allem: {a}, {zahl} Ausschaltungen.","G|excited|Ein Einzelner, Vex! Hab ich's nicht gesagt?","V|calm|Du hattest recht. Einmal."],
      ["V||Der Abend gehört {a} mit {zahl} Ausschaltungen.","G|excited|Sag es, Vex! Sag, dass ein Einzelner reicht!","V|deadpan|Es reicht. Heute."]],
    ende_mannschaft:[
      ["V||Die meisten Treffer hat {a} mit {zahl}, aber getragen haben das viele.","G||Ja, ja. Die Mannschaft. Du hast gewonnen.","V|calm|Ich schreibe es auf."],
      ["V||{zahlGross} Ausschaltungen für {a}, doch gewonnen hat die ganze Truppe.","G|angry|Diesmal. Nur diesmal!"]],
    ende_solo_verloren:[
      ["V||{a} hat {zahl} Ausschaltungen gesammelt, und trotzdem reichte es nicht.","G||Ein Einzelner ist eben doch nur einer.","V|calm|Merk dir den Satz."]],
    ende_tabelle:[
      {wenn:(w)=>w.ueberraschung,z:["V|calm|{siegPunkteGross} für {T}: Platz {rs} schlägt Platz {rv}.","G|excited|Das hat keiner kommen sehen!"]},
      {wenn:(w)=>!w.ueberraschung&&w.rv,z:["V|calm|Damit gehen {siegPunkte} an {T}, und {O} wartet auf den nächsten Spieltag.","G||Und kommt hoffentlich wacher wieder."]},
      {wenn:(w)=>!w.ueberraschung&&!w.rv,z:["V|calm|{siegPunkteGross} gehen an {T}."]}],
    ende_fehlt:[
      ["G||Und {f} schaut hoffentlich zu. Nächstes Mal mit dabei."]],
    tschuess:[
      ["V||Bis zum nächsten Kampf."],
      ["G||Ich brauch ein Bier.","V|calm|Du hattest drei."],
      ["V|calm|Das war's aus der Arena."],
      ["G|excited|Gute Nacht, ihr Wahnsinnigen!"]]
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
  // e = {drehbuch, teams, fakten:[Weltfakt], siegPunkte, vorn, raenge, duell, fehlt, anderswo, kopf, bilanz, spielNr, saat}
  // Durchgang 1 sucht die Hoehepunkte (ursachlich, je nur mit dem Stand davor), Durchgang 2 fuellt die Zeit davor mit Gespraechen ueber Zusammenhaenge.
  const TG_ORD=["","ersten","zweiten","dritten","vierten","fünften","sechsten","siebten","achten","neunten","zehnten","elften","zwölften","dreizehnten","vierzehnten","fünfzehnten","sechzehnten","siebzehnten","achtzehnten","neunzehnten","zwanzigsten"];
  const TG_INTRO=29;
  function tgPlane(e){
    const D=e.drehbuch, T=e.teams, saat=e.saat>>>0;
    const R=rgNeu({bank:TG_BANK,saat,spielNr:e.spielNr,start:0.4});
    const fakten=(e.fakten||[]).slice();
    const sp=e.siegPunkte?(e.siegPunkte===1?"ein Punkt":rgZahl(e.siegPunkte)+" Punkte"):null;
    const rr=e.raenge||null;
    const basis={T0:T[0],T1:T[1],siegPunkte:sp,siegPunkteGross:sp?rgGross(sp):null,r0:rr?rgZahl(rr[0]):null,r1:rr?rgZahl(rr[1]):null};
    const seiteVon=(n)=>{ const x=D.figuren.find(q=>q.n===n); return x?x.seite:null; };
    const standText=(a,b,s)=>a===b?rgZahl(a)+" zu "+rgZahl(b):a>b?rgZahl(a)+" zu "+rgZahl(b)+" für "+T[s]:rgZahl(b)+" zu "+rgZahl(a)+" für "+T[1-s];
    // Zustand bis zur Zeit `t` (einschliesslich): alles, was man da wissen kann
    const zustand=(t)=>{
      const z={stand:[0,0],kos:{},tode:{},paar:{},heil:{},n:0,liste:[],maxRueck:[0,0]};
      for(const x of D.ereignisse){
        if(x.t>t)break;
        if(x.art==="heilen"&&x.a&&x.a!==x.b)z.heil[x.a]=(z.heil[x.a]||0)+1;
        if(x.art!=="aus")continue;
        z.n++; z.liste.push(x); z.tode[x.b]=(z.tode[x.b]||0)+1;
        if(x.a&&x.sa!==x.sb){ z.kos[x.a]=(z.kos[x.a]||0)+1; z.stand[x.sa]++; z.paar[x.a+">"+x.b]=(z.paar[x.a+">"+x.b]||0)+1;
          z.maxRueck[1-x.sa]=Math.max(z.maxRueck[1-x.sa],z.stand[x.sa]-z.stand[1-x.sa]); }
      }
      z.vorn=z.stand[0]>=z.stand[1]?0:1; z.diff=Math.abs(z.stand[0]-z.stand[1]);
      z.schuetzen=(s)=>Object.keys(z.kos).filter(n=>seiteVon(n)===s).length;
      z.solo=Object.entries(z.kos).map(([n,k])=>({n,k,s:seiteVon(n)})).filter(x=>x.s!=null&&x.k>=3&&z.stand[x.s]>=4&&x.k/z.stand[x.s]>=0.6).sort((a,b)=>b.k-a.k)[0]||null;
      return z;
    };
    const sicht=(z,s)=>({stand:standText(z.stand[s],z.stand[1-s],s),T:T[s],O:T[1-s],diff:z.stand[s]-z.stand[1-s]});
    const zahlen=(k,v)=>{ const o={}; o[k]=rgZahl(v); o[k+"Gross"]=rgGross(rgZahl(v)); return o; };

    // ---------- Einstieg ----------
    const sterne=[0,1].map(s=>(e.kopf||[]).find(x=>x.seite===s)||null);
    const f=(e.fehlt||[])[0]||null, anderswo=(e.anderswo||[])[0]||null;
    const faktWeg=new Set();
    const ein=(key,w,extra)=>R.lege(key,Object.assign({},basis,w),Object.assign({ab:0.4,ende:null,anlass:"einstieg",verfaellt:false},extra));
    const platz=()=>R.frei<TG_INTRO-6;
    ein("hallo",{},{});
    if(rr){ const hoch=rr[0]<=5&&rr[1]<=5, keller=rr[0]>=14&&rr[1]>=14, gefaelle=Math.abs(rr[0]-rr[1])>=7;
      ein(sp?(hoch?"lage_oben":keller?"lage_keller":gefaelle?"lage_gefaelle":"lage_mitte"):"lage_fremd",{},{anlass:"welt",quelle:"Tabelle: "+e.vorn}); }
    else if(sp)ein("lage_fremd",{},{anlass:"welt"});
    if(e.duell)ein("letztes",{tag:rgZahl(e.duell.tag),ergebnis:e.duell.text,letzterSieger:e.duell.sieger!=null?T[e.duell.sieger]:null,letzterVerlierer:e.duell.sieger!=null?T[1-e.duell.sieger]:null},{anlass:"welt",quelle:e.duell.quelle});
    else ein("erstes_duell",{},{anlass:"welt",quelle:"kein Treffen in dieser Saison"});
    // Form: die auffaelligste Serie, sonst die Bilanz
    const formArt=fakten.filter(x=>x.seite!=null&&!x.spieler&&["sieglos","siegesserie","ungeschlagen"].includes(x.art)).sort((a,b)=>b.gewicht-a.gewicht)[0];
    if(anderswo&&platz())ein("anderswo",{a:anderswo.a,T:T[anderswo.seite],disziplin:anderswo.disziplin},{anlass:"welt",quelle:anderswo.quelle,figur:anderswo.a});
    else if(f&&platz())ein("fehlt",{a:f.a,T:T[f.seite]},{anlass:"welt",quelle:f.quelle});
    let angekuendigt=[];
    {
      if(sterne[0]&&sterne[1]){ if(ein("sterne",{a0:sterne[0].a,a1:sterne[1].a},{anlass:"welt",quelle:sterne[0].quelle+"; "+sterne[1].quelle}))angekuendigt=[sterne[0].a,sterne[1].a]; }
      else { const x=sterne[0]||sterne[1]; if(x&&ein("stern_eins",{a:x.a,t:T[x.seite]},{anlass:"welt",quelle:x.quelle}))angekuendigt=[x.a]; }
    }
    if(platz()){
      if(formArt){ ein("form_"+(formArt.art==="siegesserie"?"serie":formArt.art),Object.assign({t:T[formArt.seite],nGross:rgGross(String(formArt.w.n))},formArt.w),{anlass:"welt",quelle:formArt.quelle}); faktWeg.add(formArt); }
      else { const i=(e.bilanz||[]).findIndex(b=>b&&b.spiele>=6&&(b.siege/b.spiele>=0.6||b.siege/b.spiele<=0.4)); if(i>=0){ const b=e.bilanz[i]; ein("form_bilanz",{t:T[i],siege:rgZahl(b.siege),spiele:rgZahl(b.spiele),quote:b.siege/b.spiele},{anlass:"welt",quelle:"Tabelle"}); } }
    }
    ein("faden",{},{anlass:"faden"});
    { const ab=Math.max(R.frei,6), z=zustand(ab); R.lege("bruecke",Object.assign({da:z.n>0},sicht(z,z.vorn)),{ab,anlass:"stand"}); }
    const introEnde=R.frei;

    // ---------- Durchgang 1: Hoehepunkte ----------
    const hoehe=[]; let letzteHoehe=introEnde-6, genannt=0;
    const gesehen=new Set(); let mutDa=null;
    for(let i=0;i<D.ereignisse.length;i++){
      const x=D.ereignisse[i];
      if(x.t<introEnde-1)continue;
      const z=zustand(x.t), vor=zustand(x.t-0.001);
      let h=null;
      const push=(key,w,prio,fig,o)=>{ if(!h||prio>h.prio)h=Object.assign({t:x.t,key,w:Object.assign({},w),prio,figur:fig},o||{}); };
      if(x.art==="schlussphase")push("schlussphase",sicht(z,z.vorn),100,null);
      else if(x.art==="verlaengerung")push("verlaengerung",{},100,null);
      else if(x.art==="verletzt")push(x.raus?"verletzt":"verletzt_weiter",{b:x.b},60,x.b);
      else if(x.art==="pfiff"||x.art==="pfiff_streng")push(x.art,{a:x.a},40,x.a,{einmal:x.art});
      else if(x.art==="falle"&&x.b)push("falle",{b:x.b},30,x.b,{einmal:"falle"});
      else if(x.art==="wand")push("wand",{},20,null,{einmal:"wand"});
      else if(x.art==="allein"&&!mutDa&&D.ereignisse.some(y=>y.art==="aus"&&y.t>x.t+2&&y.t-x.t<9&&(y.a===x.a||y.b===x.a))){ push("mut",{a:x.a},45,x.a); if(h)mutDa={n:x.a,t:x.t}; }
      else if(x.art==="aus"){
        const s=x.sa, dv=s!=null?vor.stand[s]-vor.stand[1-s]:0, dn=s!=null?z.stand[s]-z.stand[1-s]:0, k=x.a?z.kos[x.a]:0;
        const w=Object.assign({a:x.a,b:x.b,serie:rgZahl(k),serieGross:rgGross(rgZahl(k)),nte:TG_ORD[k]||null},sicht(z,s!=null?s:z.vorn));
        if(mutDa&&x.t-mutDa.t<9&&x.b===mutDa.n){ push("mut_bestraft",w,80,x.b); mutDa.t=-99; }
        else if(mutDa&&x.t-mutDa.t<9&&x.a===mutDa.n){ push("mut_belohnt",w,75,x.a); mutDa.t=-99; }
        if(angekuendigt.includes(x.b)&&!gesehen.has("faellt"+x.b))push("stern_faellt",{a:x.b},86,x.b,{merke:"faellt"+x.b});
        if(angekuendigt.includes(x.a)&&!gesehen.has("trifft"+x.a)&&z.kos[x.a]===1)push("stern_trifft",w,55,x.a,{merke:"trifft"+x.a});
        if(vor.n===0&&x.a)push("erste",w,65,x.a);
        if(x.a&&dv<0&&dn>0&&z.stand[s]>=3)push("wende",w,90,x.a);
        else if(x.a&&dv<0&&dn===0&&z.stand[s]>=3)push("ausgleich",w,72,x.a);
        if(x.a&&[3,6,10,15,20].includes(k)&&z.diff<12)push("serie",w,50,x.a);
        if(x.a&&dv<=-10&&dn<0&&!gesehen.has("ehre"+s))push("ehre",w,85,x.a,{merke:"ehre"+s});
        if(x.liegt&&z.diff<=3)push("letzter",w,78,x.b);
      }
      if(!h)continue;
      if(h.einmal&&gesehen.has(h.einmal))continue;
      // Ein angekuendigter Name trifft und faellt sofort: ein Satz statt zwei, die sich widersprechen
      const davor=hoehe[hoehe.length-1];
      if(h.key==="stern_faellt"&&davor&&davor.key==="stern_trifft"&&davor.w.a===h.w.a&&h.t-davor.t<3){ davor.key="stern_beides"; davor.t=h.t; davor.prio=h.prio; gesehen.add(h.merke); letzteHoehe=h.t; continue; }
      const frei=h.prio>=85?3:h.prio>=70?9:15;
      if(h.t-letzteHoehe<frei&&h.prio<100)continue;
      // hoechstens jede dritte Ausschaltung einzeln
      if(x.art==="aus"&&h.prio<85){ if((genannt+1)*3>z.n)continue; }
      if(x.art==="aus")genannt++;
      if(h.einmal)gesehen.add(h.einmal); if(h.merke)gesehen.add(h.merke);
      hoehe.push(h); letzteHoehe=h.t;
    }

    // ---------- Durchgang 2: Zusammenhaenge ----------
    let letzterBlick=zustand(introEnde), zuletztArt="", koboldN=0, koboldT=introEnde, soloSeit=null, soloN=0, lawineSeit=null, faden=0;
    const benutztArt={};
    const darf=(k,max,abstand,ab)=>{ const l=benutztArt[k]||[]; return l.length<(max||1)&&(!l.length||ab-l[l.length-1]>=(abstand||0)); };
    const sage=(key,w,ab,ende,o)=>{
      const ok=R.lege(key,Object.assign({},basis,w),Object.assign({ab,ende,anlass:"zusammenhang",kuerzen:false},o||{}));
      if(ok){ (benutztArt[key]=benutztArt[key]||[]).push(ab); zuletztArt=key; }
      return ok;
    };
    const kobold=(z,ab,ende)=>{
      const lead=z.vorn, o={anlass:"zahl"}, kurz={kuerzen:true,anlass:"zahl"};
      const kand=[];
      const so=z.solo; if(so&&z.stand[so.s]>=6)kand.push(["k_anteil",Object.assign({a:so.n,t:T[so.s],gesamt:rgZahl(z.stand[so.s]),rest:rgZahl(z.stand[so.s]-so.k)},zahlen("zahl",so.k)),so.n]);
      const tv=Object.entries(z.tode).sort((a,b)=>b[1]-a[1]); if(tv[0]&&tv[0][1]>=3&&(!tv[1]||tv[0][1]>tv[1][1]))kand.push(["k_opfer",Object.assign({a:tv[0][0]},zahlen("zahl",tv[0][1])),tv[0][0]]);
      const br=z.schuetzen(lead); if(br>=4&&z.stand[lead]>=8&&!so&&!benutztArt.lawine_warum_breit&&!benutztArt.breit)kand.push(["k_breit",Object.assign({t:T[lead],O:T[1-lead],gesamtGross:rgGross(rgZahl(z.stand[lead]))},zahlen("zahl",br)),null]);
      const best=Object.entries(z.kos).map(([n,k])=>({n,k,d:z.tode[n]||0,s:seiteVon(n)})).filter(x=>x.s!=null&&x.k>=3&&x.d<=1).sort((a,b)=>b.k-a.k||a.d-b.d)[0];
      if(best)kand.push(["k_bilanz",Object.assign({a:best.n,O:T[1-best.s],tode:best.d===0?"noch nie":"erst einmal"},zahlen("zahl",best.k)),best.n]);
      const pv=Object.entries(z.paar).sort((a,b)=>b[1]-a[1])[0]; if(pv&&pv[1]>=3){ const [a,b]=pv[0].split(">"); kand.push(["k_paar",Object.assign({a,b},zahlen("zahl",pv[1])),a]); }
      const hv=Object.entries(z.heil).sort((a,b)=>b[1]-a[1])[0]; if(hv&&hv[1]>=4)kand.push(["k_heil",Object.assign({a:hv[0]},zahlen("zahl",hv[1])),hv[0]]);
      const opfer=1-lead, seit=z.liste.length?z.liste[z.liste.length-1].t-z.liste[0].t:0; if(z.diff>=8&&z.stand[lead]>=10&&seit>30){ const sek=Math.round(seit/z.stand[lead]); if(sek>=2&&sek<=12)kand.push(["k_tempo",{sekunden:rgZahl(sek),t:T[opfer]},null]); }
      for(const [k,w,fig] of kand){ if(!darf(k,1,0,ab))continue; if(sage(k,w,ab,ende,Object.assign({},o,{figur:fig}))||sage(k,w,ab,ende,Object.assign({},kurz,{figur:fig}))){ koboldN++; koboldT=ab; return true; } }
      return false;
    };
    const nimmFakt=(ab,ende,z)=>{
      const L=fakten.filter(x=>TG_BANK["f_"+x.art]&&!faktWeg.has(x)&&!(x.art==="mvp"&&!(TG_TOP.includes(x.w.p)))&&!angekuendigt.includes(x.spieler&&x.art==="teambester"?x.spieler:"")
          &&!(x.art==="mvp_spitze"&&!D.figuren.some(q=>q.n===x.w.m||q.n===x.w.m2))
          &&!((x.art==="rueckkehr"||x.art==="debuet")&&(z.kos[x.spieler]||0)>=2))
        .sort((a,b)=>b.gewicht-a.gewicht||rgHash(a.art+a.spieler+saat)-rgHash(b.art+b.spieler+saat));
      for(const x of L){
        const w=Object.assign({},x.w,x.spieler?{a:x.spieler}:{},x.seite!=null?{t:T[x.seite]}:{});
        if(!darf("f_"+x.art,1,0,ab))continue;
        if(sage("f_"+x.art,w,ab,ende,{anlass:"welt",quelle:x.quelle,figur:x.spieler})){ faktWeg.add(x); return true; }
      }
      return false;
    };
    // Ein Gespraech ueber das, was gerade zaehlt. Reihenfolge = Rang; was eben dran war, kommt nicht sofort wieder.
    const gespraech=(ab,ende)=>{
      const z=zustand(ab), lead=z.vorn, w=sicht(z,lead);
      if(z.diff>=10&&lawineSeit==null)lawineSeit=ab;
      const faellig=lawineSeit==null&&z.solo&&(soloSeit==null||ab-soloSeit>=30);
      if(!faellig&&koboldN<3&&ab-koboldT>=(koboldN?52:20)&&zuletztArt.indexOf("k_")!==0&&kobold(z,ab,ende))return true;
      if(lawineSeit!=null){
        // Lawine: nicht mehr zaehlen. Warum, Tabelle, Galgenhumor, Liga.
        const stufen=[
          ()=>anderswo&&anderswo.seite===1-lead&&darf("lawine_warum_anderswo",1,0,ab)&&sage("lawine_warum_anderswo",{a:anderswo.a,disziplin:anderswo.disziplin,t:T[anderswo.seite]},ab,ende),
          ()=>f&&f.seite===1-lead&&darf("lawine_warum_fehlt",1,0,ab)&&sage("lawine_warum_fehlt",{a:f.a},ab,ende),
          ()=>z.schuetzen(lead)>=4&&!benutztArt.k_breit&&darf("lawine_warum_breit",1,0,ab)&&sage("lawine_warum_breit",Object.assign({},w,zahlen("zahl",z.schuetzen(lead))),ab,ende),
          ()=>sp&&rr&&darf("lawine_tabelle",1,0,ab)&&ab-lawineSeit>15&&sage("lawine_tabelle",Object.assign({},w,{rv:rgZahl(rr[lead]),ro:rgZahl(rr[1-lead])}),ab,ende),
          ()=>darf("lawine_humor",5,24,ab)&&zuletztArt!=="lawine_humor"&&sage("lawine_humor",w,ab,ende),
          ()=>nimmFakt(ab,ende,z),
          ()=>darf("lawine_stolz",1,0,ab)&&ab-lawineSeit>60&&sage("lawine_stolz",w,ab,ende),
          ()=>darf("lawine_humor",8,14,ab)&&sage("lawine_humor",w,ab,ende)];
        return stufen.some(s=>s());
      }
      const so=z.solo;
      if(so&&z.stand[so.s]>=4){
        const sw=Object.assign({a:so.n,t:T[so.s],O:T[1-so.s],gesamt:rgZahl(z.stand[so.s])},zahlen("zahl",so.k));
        const schritt=soloN===0?"solo_start":soloN===1?"solo_plan":"solo_weiter";
        if((soloSeit==null||ab-soloSeit>=24)&&sage(schritt,sw,ab,ende,{figur:so.n})){ soloSeit=ab; soloN++; return true; }
        if(soloN>=1&&faden===0&&ab>100&&sage("faden_solo",{a:so.n},ab,ende,{anlass:"faden"})){ faden=1; return true; }
      } else if(faden===0&&ab>110&&z.schuetzen(lead)>=4&&sage("faden_breit",w,ab,ende,{anlass:"faden"})){ faden=1; return true; }
      const neu=[z.stand[0]-letzterBlick.stand[0],z.stand[1]-letzterBlick.stand[1]], ls=neu[0]>=neu[1]?0:1;
      const stufen=[
        ()=>z.maxRueck[0]>=4&&z.stand[1]-z.stand[0]<=1&&z.stand[1]>=z.stand[0]-1&&z.diff<=1&&darf("aufholen",2,40,ab)&&sage("aufholen",sicht(z,0),ab,ende),
        ()=>z.maxRueck[1]>=4&&z.diff<=1&&darf("aufholen",2,40,ab)&&sage("aufholen",sicht(z,1),ab,ende),
        ()=>neu[ls]>=3&&neu[1-ls]<=1&&darf("lauf",3,30,ab)&&sage("lauf",Object.assign({gegen:rgZahl(neu[1-ls]),zuzweit:false},sicht(z,ls),zahlen("zahl",neu[ls])),ab,ende),
        ()=>{ const tv=Object.entries(z.tode).sort((a,b)=>b[1]-a[1])[0]; return !!tv&&tv[1]>=3&&darf("jagd",2,45,ab)&&sage("jagd",Object.assign({b:tv[0],t:T[seiteVon(tv[0])]},zahlen("zahl",tv[1])),ab,ende,{figur:tv[0]}); },
        ()=>z.schuetzen(lead)>=4&&z.stand[lead]>=6&&!so&&darf("breit",2,60,ab)&&sage("breit",Object.assign({},w,zahlen("zahl",z.schuetzen(lead))),ab,ende),
        ()=>nimmFakt(ab,ende,z)&&ab>0,
        ()=>z.diff<=2&&z.n>=4&&darf("eng",3,35,ab)&&sage("eng",w,ab,ende),
        ()=>z.diff>=3&&darf("vorn",3,35,ab)&&sage("vorn",w,ab,ende)];
      // nach jedem Gespraech abwechseln: erst Spiel, dann Welt
      const welt=zuletztArt.indexOf("f_")!==0&&Object.keys(benutztArt).length%3===2;
      if(welt&&nimmFakt(ab,ende,z))return true;
      return stufen.some(s=>s());
    };
    const fuelle=(bis)=>{
      let ab=R.frei+1.4;
      for(let n=0;n<60&&bis-ab>=4;n++){
        if(gespraech(ab,bis+1.6)){ letzterBlick=zustand(ab); ab=R.frei+1.4; }
        else ab+=5;
      }
    };
    const schlussT=(hoehe.find(h=>h.key==="schlussphase")||{t:D.ende}).t;
    for(const h of hoehe){
      if(h.t<=schlussT)fuelle(h.t);
      const prio=h.prio>=100;
      const ok=R.lege(h.key,Object.assign({},basis,h.w),{ab:h.t+0.2,bis:prio?h.t+4:h.t+RG_VERSPAETUNG,ende:null,figur:h.figur,anlass:"bild",verfaellt:!prio});
      if(ok)letzterBlick=zustand(h.t);
    }

    // ---------- Ende ----------
    const z=zustand(D.ende+1);
    const sieger=D.stand[0]>=D.stand[1]?0:1;
    const we=Object.assign({},basis,{T:T[sieger],O:T[1-sieger],stand:standText(D.roh[sieger],D.roh[1-sieger],sieger),
      ueberraschung:!!(rr&&rr[sieger]>rr[1-sieger]+4),rs:rr?rgZahl(rr[sieger]):null,rv:rr?rgZahl(rr[1-sieger]):null});
    const am=Math.max(D.ende,R.frei+0.3);
    const fin=(key,w,opt)=>R.lege(key,w,Object.assign({ab:am,anlass:"ende",verfaellt:false},opt||{}));
    fin(D.entscheidung==="impact"?"ende_impact":(Math.abs(D.roh[0]-D.roh[1])<=3?"ende_knapp":"ende_klar"),we);
    // Der rote Faden: ein Einzelner oder die Mannschaft? Entschieden aus den Zahlen.
    const held=Object.entries(z.kos).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
    if(held&&held[1]>=3){
      const hs=seiteVon(held[0]), allein=held[1]/Math.max(1,D.roh[hs])>=0.4;
      fin(!allein?"ende_mannschaft":hs===sieger?"ende_solo":"ende_solo_verloren",Object.assign({a:held[0]},zahlen("zahl",held[1])),{figur:held[0],anlass:"faden"});
    }
    if(sp)fin("ende_tabelle",we);
    if(f&&!anderswo)fin("ende_fehlt",{f:f.a},{anlass:"rueckbezug"});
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
