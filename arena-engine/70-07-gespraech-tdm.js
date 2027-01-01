  // GESPRAECHSBLATT TEAM DEATHMATCH (31.12., zweite Runde): Gespraech statt Meldeliste. Liest das fertige Takt-Protokoll (nur Anzeige) und plant mit
  // der Regie (70-06). Vex fuehrt sachlich, Gorrak poltert, der Kobold bringt zwei- bis dreimal eine Zahl samt Folgerung.
  // Hoechstens jede dritte Ausschaltung wird einzeln genannt; der Rest kommt in Zusammenhaengen (Lauf, Jagd, Einzelkaempfer, Lawine, Kopf an Kopf).
  // Jede Zahl kommt aus Protokoll oder Spielstand; nie wird etwas vom Ausgang vorweggenommen.
  // TG-REIN-ANFANG
  // Fassung = Zeilen "Sprecher|Stimmung|Text" (V = Vex, G = Gorrak, K = Kobold), meist als Wechselrede. Teamnamen nie gebeugt, nie mit Artikel,
  // nie als Subjekt eines Verbs. Personen ohne "er" oder "sie".
  const TG_BANK={
    // ================= EINSTIEG =================
    hallo:[
      ["V||Willkommen! {T0} gegen {T1}, Deathmatch."],
      ["V||Guten Abend aus der Arena: {T0} gegen {T1}."],
      ["V||Die Ränge sind voll: {T0} gegen {T1}."],
      ["V||Deathmatch-Zeit. Auf dem Sand: {T0} und {T1}."],
      ["V||Die Tore gehen gleich auf für {T0} und {T1}."],
      ["G|excited|Endlich wieder Deathmatch! {T0} gegen {T1}!"],
      ["V||Schön, dass ihr da seid. Heute {T0} gegen {T1}."]],
    lage_oben:[
      {z:["V||Platz {r0} gegen {r1}, ein Spitzenduell um {siegPunkte}.","G|excited|Wer verliert, sieht die Spitze nur noch von hinten!"]},
      {z:["V||Ganz oben wird es eng: Platz {r0} trifft Platz {r1}.","G||Eng ist gut. Eng heißt Schrammen."]},
      {z:["V||Zwei aus der oberen Tabelle, Platz {r0} und Platz {r1}.","G|excited|Die Großen prügeln sich. Mein Lieblingsprogramm!"]},
      {z:["V||Platz {r0} gegen Platz {r1}. Das kann am Saisonende den Ausschlag geben.","G||Saisonende! Ich denke nur bis zur nächsten Keule."]}],
    lage_keller:[
      {z:["V||Platz {r0} gegen {r1}, beide brauchen die {siegPunkte}.","G|angry|Von unten kommt man nicht durch Zuschauen weg!"]},
      {z:["V||Unten in der Tabelle: Platz {r0} gegen Platz {r1}.","G||Kellerduell. Da wird nicht schön gekämpft, da wird gebissen."]},
      {z:["V||Für beide zählt heute jeder Punkt, Platz {r0} und Platz {r1}.","G|angry|Dann will ich Blut sehen und keine Höflichkeiten!"]}],
    lage_gefaelle:[
      {z:["V||Platz {r0} gegen {r1}, {siegPunkte} zu holen. Auf dem Papier klar.","G|angry|Papier! Hab ich noch nie zuschlagen sehen."]},
      {z:["V||Ein ungleiches Paar: Platz {r0} gegen Platz {r1}.","G||Ungleich ist bloß die Tabelle. Keulen wiegen alle gleich."]},
      {z:["V||Platz {r0} und Platz {r1}, da liegt einiges dazwischen.","G||Dazwischen liegt ab jetzt nur noch Sand."]}],
    lage_mitte:[
      {wenn:(w)=>w.kletter,z:["V||Platz {r0} gegen {r1}, und {die_kletter} {kletter:kann/können} mit einem Sieg einen Platz klettern.","G||Dann soll mal geklettert werden."]},
      {wenn:(w)=>w.kletter,z:["V||Für {kletter} ist heute ein Platz nach oben drin.","G|excited|Das riecht nach Ehrgeiz!"]},
      {z:["V||Platz {r0} gegen Platz {r1}, da sortiert sich die Tabelle.","G||Sortieren? Umhauen!"]},
      {z:["V||Platz {r0} und Platz {r1}, da ist noch einiges offen.","G||Nach unten geht immer am schnellsten."]},
      {z:["V||{siegPunkteGross} sind heute zu holen, Platz {r0} gegen {r1}.","G|excited|Dann holt sie euch mit Gewalt!"]}],
    lage_fremd:[
      {z:["V||Ein Sieg bringt hier {siegPunkte}.","G|excited|Dann holt sie euch!"]},
      {z:["V||Es geht um {siegPunkte}.","G||Und um die Ehre, die gibt es gratis dazu."]},
      {z:["V||{siegPunkteGross} liegen im Sand.","G||Bücken muss man sich selbst."]}],
    letztes:[
      {wenn:(w)=>w.letzterSieger,z:["V||Spieltag {tag} gab es das schon: {ergebnis}.","G|angry|Und {die_letzterVerlierer} {letzterVerlierer:will/wollen} das geradebiegen!"]},
      {wenn:(w)=>w.letzterSieger,z:["V||Man kennt sich. Spieltag {tag}: {ergebnis}.","G||{letzterVerlierer}, das habt ihr hoffentlich nicht vergessen."]},
      {wenn:(w)=>w.letzterSieger,z:["V||Zur Erinnerung an Spieltag {tag}: {ergebnis}.","G|excited|Rache! Ich rieche Rache!"]},
      {wenn:(w)=>!w.letzterSieger,z:["V||Spieltag {tag} trennte man sich unentschieden.","G|angry|Heute bitte mit Sieger!"]},
      {wenn:(w)=>!w.letzterSieger,z:["V||Offene Rechnung: Am Spieltag {tag} gab es keinen Sieger.","G||Dann wird sie heute beglichen."]}],
    erstes_duell:[
      ["V||Erstes Duell der Saison, keine alte Rechnung."],
      ["V||Die beiden treffen heute zum ersten Mal in dieser Saison aufeinander."],
      ["V||Diese Saison noch nie begegnet.","G||Dann wird heute die erste Rechnung geschrieben."],
      ["V||Ein neues Duell für diese Saison."],
      ["G||Die zwei hatten diese Saison noch nichts miteinander.","V|calm|Das ändert sich jetzt."]],
    form_sieglos:[
      {z:["V|calm|{t}: seit {n} Spieltagen kein Sieg.","G|angry|Dann haut mal auf den Tisch!"]},
      {z:["V|calm|Bei {t} wartet man seit {n} Spieltagen auf einen Sieg.","G||Warten ist was für Bushaltestellen."]},
      {z:["V|calm|{nGross} Spieltage ohne Sieg für {t}.","G||Heute wäre ein guter Tag, damit aufzuhören."]}],
    form_serie:[
      {z:["V|calm|{die_t} {t:kommt/kommen} mit {n} Siegen in Folge.","G||Umso lauter knallt der Sturz."]},
      {z:["V|calm|{nGross} Siege hintereinander für {t}.","G||Hochmut kommt vor der Keule."]},
      {z:["V|calm|Breite Brust bei {t}, {n} Siege am Stück.","G|angry|Breite Brust, große Zielscheibe!"]}],
    form_ungeschlagen:[
      {z:["V|calm|{t}: seit {n} Spieltagen ungeschlagen.","G||Irgendwann erwischt es jeden."]},
      {z:["V|calm|Seit {n} Spieltagen hat niemand {t} bezwungen.","G||Freiwillige vor!"]},
      {z:["V|calm|{die_t} {t:ist/sind} seit {n} Spieltagen ohne Niederlage.","G||Klingt langweilig. Ändert das!"]}],
    form_bilanz:[
      {z:["V|calm|{die_t} {t:hat/haben} zuletzt {siege} von {spiele} Tagesduellen gewonnen."],wenn:(w)=>w.quote>=0.6},
      {z:["V|calm|Starke Ausbeute für {t}: {siege} Siege aus {spiele} Tagesduellen."],wenn:(w)=>w.quote>=0.6},
      {z:["V|calm|{siegeGross} von {spiele} Tagesduellen gingen zuletzt an {t}."],wenn:(w)=>w.quote>=0.6},
      {z:["V|calm|{die_t} {t:hat/haben} zuletzt nur {siege} von {spiele} Tagesduellen gewonnen."],wenn:(w)=>w.quote<=0.4&&w.anzahl>1},
      {z:["V|calm|Nur ein Sieg aus {spiele} Tagesduellen für {t}."],wenn:(w)=>w.anzahl===1},
      {z:["V|calm|Kein Sieg aus {spiele} Tagesduellen für {t}."],wenn:(w)=>w.anzahl===0},
      {z:["V|calm|Magere Bilanz bei {t}: {siege} Siege aus {spiele}."],wenn:(w)=>w.quote<=0.4&&w.anzahl>1},
      {z:["V|calm|Für {t} lief es zuletzt selten, {siege} Siege in {spiele} Tagesduellen."],wenn:(w)=>w.quote<=0.4&&w.anzahl>1}],
    fehlt:[
      {z:["V||{a} fehlt bei {T} verletzt."]},
      {z:["V||Verletzt nicht dabei: {a} von {T}.","G||Gute Besserung. Und jetzt weiter."]},
      {z:["V||{die_T} {T:muss/müssen} auf {a} verzichten, verletzt."]}],
    anderswo:[
      {z:["V||{T} ohne {a}: heute in der Disziplin {disziplin} aufgestellt.","G|angry|Die stärkste Waffe nicht in der Arena?!"]},
      {z:["V||Überraschung: {a} steht für {T} heute in der Disziplin {disziplin}.","G||Mutig. Oder leichtsinnig."]},
      {z:["V||{a} sucht man hier vergebens, {die_T} {T:schickt/schicken} die Figur zum {disziplin}.","G||Wer so stark ist, darf wohl wählen."]},
      {z:["V||Die Aufstellung von {T}: {a} geht zum {disziplin}, nicht in die Arena.","G|angry|Wer hat das unterschrieben?"]}],
    sterne:[
      {z:["V||Die Stars: {a0} bei {T0}, {a1} bei {T1}."]},
      {z:["V||Achtet auf {a0} und auf {a1}."]},
      {z:["V||Zwei Namen für euren Zettel: {a0} und {a1}."]},
      {z:["V||Bei {T0} führt {a0} die Punkte an, bei {T1} ist es {a1}."]},
      {z:["G|excited|{a0} gegen {a1}, darauf hab ich gewartet!"]}],
    stern_eins:[
      {z:["V||Star bei {t}: {a}."]},
      {z:["V||Bei {t} schaut man heute auf {a}."]},
      {z:["V||Ein Name für euren Zettel: {a} von {t}."]}],
    bruecke:[
      {wenn:(w)=>w.da,z:["V||Und es läuft schon: {stand}."]},
      {wenn:(w)=>w.da,z:["V||Unten wird längst gekämpft, {stand}."]},
      {wenn:(w)=>w.da,z:["G|excited|Während wir quatschen, steht es schon {stand}!"]},
      {wenn:(w)=>!w.da,z:["G|excited|Tore auf!"]},
      {wenn:(w)=>!w.da,z:["V||Es kann losgehen."]},
      {wenn:(w)=>!w.da,z:["G|excited|Maul halten, es geht los!"]}],
    zwischenruf:[
      ["G|excited|Moment, es knallt schon! {a} erwischt {b}!"],
      ["G|excited|Halt, halt: {b} liegt! Das war {a}."],
      ["V||Kurz dazwischen: {a} hat {b} erwischt."],
      ["G|excited|Die warten nicht auf uns! {b} am Boden!"]],
    // ================= STREITFRAGEN (roter Faden) =================
    streit_einzel:[
      ["G|excited|So einen Kampf reißt ein Einzelner herum!","V|calm|Nein, die Mannschaft, die zusammenbleibt."],
      ["V|calm|Heute entscheidet, wer als Mannschaft auftritt.","G|angry|Quatsch, ein Wüterich reicht!"],
      ["G||Am Ende holt's einer allein.","V|calm|Ich tippe auf die Breite, Gorrak."]],
    streit_einzel_g:[
      ["G|excited|Ein Einzelner, Vex! Hab ich's nicht gesagt?","V|calm|{a} mit {zahl}. Du hattest recht. Einmal."],
      ["V||Ich gebe es zu: {a} mit {zahl} Ausschaltungen, das war viel Einzelarbeit.","G|excited|Schreib dir das auf!"],
      ["G||Und wer hat am meisten gehauen? {a}!","V|deadpan|Mit freundlicher Unterstützung."]],
    streit_einzel_v:[
      ["V|calm|Kein Alleinherrscher heute, die Treffer sind verteilt.","G||Ja, ja. Die Mannschaft. Du hast gewonnen."],
      ["V|calm|Frage beantwortet: Das war die Breite.","G|angry|Diesmal. Nur diesmal!"],
      ["G||Gut, gut, die haben das zusammen erledigt.","V|calm|Ich rahme diesen Satz ein."]],
    streit_erster:[
      ["G|excited|Wer zuerst trifft, gewinnt. Uralte Arena-Regel!","V|calm|Uralt und unbewiesen."],
      ["V|calm|Die erste Ausschaltung wird überschätzt.","G|angry|Die erste Ausschaltung ist alles!"],
      ["G||Merk dir, wer den ersten Treffer setzt.","V|calm|Merken ja. Daran glauben nein."]],
    streit_erster_g:[
      ["G|excited|Erster Treffer, Sieg. Die Arena-Regel lebt!","V|calm|Sie hat heute gehalten. Heute."],
      ["G||Wer hat zuerst getroffen? Und wer hat gewonnen? Na also.","V|deadpan|Ein Beweis aus einem Fall."],
      ["V|calm|Das muss ich dir lassen: erster Treffer, Sieg.","G|excited|Ich nehme Bargeld und Bier."]],
    streit_erster_v:[
      ["V|calm|So viel zur ersten Ausschaltung.","G|angry|Ausnahmen bestätigen die Regel!"],
      ["V|calm|Der erste Treffer kam von der Verliererseite.","G||Die haben die Regel nicht gelesen."],
      ["G||Na schön, der erste Treffer war nichts wert.","V|calm|Endlich Einsicht."]],
    streit_halbzeit:[
      ["V|calm|Wer nach zwei Minuten vorn liegt, bringt das nach Hause.","G|angry|Quatsch! Halbzeit ist für Feiglinge!"],
      ["G||Zur Halbzeit ist noch gar nichts entschieden.","V|calm|Meistens doch, Gorrak."],
      ["V|calm|Mein Blick geht auf den Stand nach der Hälfte.","G||Mein Blick geht auf den Stand am Ende. Verrückt, ich weiß."]],
    streit_halbzeit_g:[
      ["G|excited|Zur Halbzeit vorn und trotzdem nicht gewonnen. Ha!","V|calm|Gebongt, der Punkt geht an dich."],
      ["G||Was war jetzt mit deiner Halbzeit, Vex?","V|deadpan|Ich habe sie anders in Erinnerung."],
      ["V|calm|Der Halbzeitstand hat nichts gehalten.","G|excited|Sag das nochmal, langsam!"]],
    streit_halbzeit_v:[
      ["V|calm|Nach zwei Minuten vorn, am Ende vorn. So einfach.","G||Langweilig richtig ist auch langweilig."],
      ["V|calm|Die Halbzeit hat es schon verraten, Gorrak.","G|angry|Spielverderberin!"],
      ["G||Jaja, zur Halbzeit stand es fest.","V|calm|Danke."]],
    streit_spaet:[
      ["G|excited|Das entscheidet sich in der letzten Minute!","V|calm|Ich glaube, die Sache ist vorher durch."],
      ["V|calm|Wer früh davonzieht, hat hinten Ruhe.","G|angry|Ruhe gibt's erst auf dem Friedhof!"],
      ["G||Bleibt bis zum Schluss sitzen, sag ich.","V|calm|Sitzen bleiben ja. Zittern eher nicht."]],
    streit_spaet_g:[
      ["G|excited|Letzte Minute! Wie bestellt!","V|calm|Du darfst dir auf die Schulter klopfen."],
      ["G||Und wann war es entschieden? Ganz am Ende!","V|calm|Meine Nerven bestätigen das."],
      ["V|calm|Das hing tatsächlich bis zuletzt.","G|excited|Ich sag's doch!"]],
    streit_spaet_v:[
      ["V|calm|Die letzte Minute hat nichts mehr gedreht.","G||Aber sie war trotzdem schön."],
      ["V|calm|Entschieden war das schon vor der letzten Minute.","G|angry|Dann hätten sie ja früher heimgehen können!"],
      ["G||Na gut, in der letzten Minute hat sich nichts gedreht.","V|calm|Sag ich doch: vorher durch."]],
    streit_stars:[
      ["G|excited|Die großen Namen entscheiden das!","V|calm|Oft sind es die, die keiner auf dem Zettel hat."],
      ["V|calm|Ich wette auf die Unbekannten.","G||Die Unbekannten kennt keiner. Deshalb heißen die so."],
      ["G||Schaut auf die Stars, den Rest könnt ihr vergessen.","V|calm|Der Rest hört zu, Gorrak."]],
    streit_stars_g:[
      ["G|excited|Und wer führt die Liste an? {a}! Ein großer Name!","V|calm|Zugegeben, angekündigt und geliefert."],
      ["V|calm|Die meisten Treffer: {a}. Die Namen haben gehalten.","G||Die Namen halten immer."],
      ["G||{a}, sag ich nur.","V|calm|Sagst du. Zu Recht diesmal."]],
    streit_stars_v:[
      ["V|calm|Die meisten Treffer hat {a}, und niemand hatte das auf dem Zettel.","G|angry|Ich hatte keinen Zettel!"],
      ["V|calm|{a} vorneweg. So viel zu den großen Namen.","G||Ab morgen ist das ein großer Name."],
      ["G||Wer bitte ist auf einmal {a}?","V|deadpan|Die Antwort auf deine Frage."]],
    streit_tabelle:[
      {wenn:(w)=>w.besser,z:["V|calm|Die Tabelle lügt nicht, {die_besser} {besser:ist/sind} vorn.","G|angry|Die Tabelle hat noch nie eine Keule gehalten!"]},
      {wenn:(w)=>w.besser,z:["G||Heute fällt der Tabellenbessere, spür ich im Zeh.","V|calm|Dein Zeh gegen {besser}. Mutig."]},
      {wenn:(w)=>w.besser,z:["V|calm|Nach Tabelle {besser:ist/sind} {die_besser} dran.","G||Nach Tabelle! Hier wird nach Sand und Blut entschieden."]}],
    streit_tabelle_g:[
      ["G|excited|Die Tabelle! Zerknüllt und weggeworfen!","V|calm|Sie wird sich erholen."],
      ["G||Was sagt deine Tabelle jetzt?","V|deadpan|Sie möchte nicht gestört werden."],
      ["V|calm|Der Tabellenbessere hat nicht gewonnen. Dein Abend, Gorrak.","G|excited|Jeder Abend ist mein Abend!"]],
    streit_tabelle_v:[
      ["V|calm|Die Tabelle hatte recht.","G||Die Tabelle ist eine Besserwisserin."],
      ["V|calm|Es kam, wie es die Plätze gesagt haben.","G|angry|Nächstes Mal höre ich gar nicht erst hin!"],
      ["G||Na schön. Die Zahlen haben gewonnen.","V|calm|Wie so oft."]],
    streit_knapp:[
      ["G|excited|Das wird eine Abreibung, ich rieche es!","V|calm|Ich rechne mit einem engen Ding."],
      ["V|calm|Das wird knapp, verlasst euch drauf.","G||Knapp ist, wenn mir der Gürtel nicht mehr passt."],
      ["G||Einer wird heute untergehen.","V|calm|Oder beide halten bis zum Schluss."]],
    streit_knapp_g:[
      ["G|excited|Untergegangen! Gründlich!","V|calm|Von knapp war wirklich nichts zu sehen."],
      ["G||Na, wer ist untergegangen?","V|deadpan|Nicht beide, das gebe ich zu."],
      ["V|calm|Deutlicher geht es nicht. Dein Abend, Gorrak.","G|excited|Und wie!"]],
    streit_knapp_v:[
      ["V|calm|Eng war es. Wie gesagt.","G||Du hast zweimal im Jahr recht, heute war eins davon."],
      ["V|calm|Nur ein paar Treffer dazwischen.","G|angry|Ich will klare Verhältnisse!"],
      ["G||Das war ja Millimeterarbeit.","V|calm|Schön, dass du es selbst sagst."]],
    streit_heilung:[
      ["V|calm|Unterschätzt mir die Heilung nicht.","G|angry|Heilen! Gewinnen tut, wer zuhaut!"],
      ["G||Pflaster gewinnen keine Kämpfe.","V|calm|Ohne Pflaster verliert man sie."],
      ["V|calm|Wer öfter flickt, steht länger.","G||Wer öfter haut, muss nie flicken."]],
    streit_heilung_g:[
      ["G|excited|Und? Die Flicker haben verloren!","V|calm|Die Hauer hatten heute die besseren Argumente."],
      ["G||Zuhauen schlägt Pflaster, sag ich doch.","V|deadpan|Ich schreibe es auf ein Pflaster."],
      ["V|calm|Mehr geheilt hat die Verliererseite.","G|excited|Merkt euch das, Sanitäter!"]],
    streit_heilung_v:[
      ["V|calm|Mehr geflickt und gewonnen. Kein Zufall.","G||Doch, Zufall. Ein sehr verbundener."],
      ["V|calm|Die Heilung stand beim Sieger.","G|angry|Dann heiraten die halt den Sanitäter!"],
      ["G||Gut, das Verbandszeug hat geholfen.","V|calm|Notiert: Gorrak lobt Verbandszeug."]],
    streit_opfer:[
      ["G||Wartet ab, eine arme Seele wird heute gejagt, und deren Seite verliert.","V|calm|Gejagte können auch Zeit binden."],
      ["G||Wer am öftesten fällt, zieht seine Seite mit runter.","V|calm|Das sehen wir noch."],
      ["G||Wer den Prügelknaben stellt, verliert.","V|calm|Das sehen wir am Ende."]],
    streit_opfer_g:[
      ["G|excited|{b} lag am häufigsten, und diese Seite hat verloren.","V|calm|Diesmal passt deine Theorie."],
      ["G||{b}, so oft am Boden wie niemand. Ergebnis bekannt.","V|calm|Traurig, aber wahr."],
      ["V|calm|Am häufigsten erwischt: {b}, auf der Verliererseite.","G|excited|Ich bin ein Prophet!"]],
    streit_opfer_v:[
      ["V|calm|{b} lag am häufigsten und hat trotzdem gewonnen.","G||Tapfer. Blau, aber tapfer."],
      ["V|calm|Der Prügelknabe steht auf der Siegerseite, das ist {b}.","G|angry|Undankbare Theorie!"],
      ["G||{b} hat mehr eingesteckt als alle und feiert.","V|calm|So kann es gehen."]],
    streit_wende:[
      ["G|excited|Das Ding dreht sich noch, egal wer vorn liegt!","V|calm|Führungen halten meistens."],
      ["V|calm|Wer einmal vorn ist, gibt das nicht her.","G||Führungen sind aus Glas."],
      ["G||Ich will eine Aufholjagd.","V|calm|Man bekommt nicht alles, was man will."]],
    streit_wende_g:[
      ["G|excited|Gedreht! Ich hab meine Aufholjagd!","V|calm|Sie sei dir gegönnt."],
      ["G||Führung aus Glas, klirr.","V|calm|Ich kehre die Scherben weg."],
      ["V|calm|Die frühe Führung hat nicht gehalten.","G|excited|Nie tut sie das, wenn ich hier sitze!"]],
    streit_wende_v:[
      ["V|calm|Keine Wende, die den Namen verdient.","G||Feige Führung. Hat sich nicht mal gewehrt."],
      ["V|calm|Die Aufholjagd ist ausgefallen.","G|angry|Ich will mein Geld zurück!"],
      ["G||Kaum was gedreht.","V|calm|Führungen halten eben."]],
    // ================= EINZELNE HOEHEPUNKTE =================
    erste:[
      ["V||Erste Ausschaltung: {a} erwischt {b}.","G|excited|So fängt man an!"],
      ["G|excited|Da liegt {b}! {a} eröffnet den Abend!","V|calm|{stand}."],
      ["V||{a} macht den Anfang, {b} muss zurück ans Tor.","G||Guten Morgen, {b}!"],
      ["G|excited|Erstes Opfer: {b}!","V|calm|Mit Grüßen von {a}."]],
    wende:[
      ["G|excited|Jetzt ist es gedreht! {a} holt die Führung!","V||{stand}. Vor einem Augenblick sah das anders aus."],
      ["V||{a} bringt {T} nach vorn: {stand}.","G|excited|Ich hab's doch gerochen!"],
      ["G|excited|Führungswechsel! {a}!","V|calm|{stand}."],
      ["V||Das Blatt liegt jetzt anders, dank {a}.","G||{O}, gerade wart ihr noch so fröhlich."]],
    ausgleich:[
      ["G|excited|Gleichstand! {a}!","V|calm|{stand}. Alles auf Anfang."],
      ["V||{a} gleicht aus, {stand}.","G||Jetzt zählt jeder Fehler."],
      ["G|excited|{a} stellt wieder auf Gleichstand!","V|calm|{stand}."],
      ["V||Ausgeglichen durch {a}.","G|excited|So mag ich das!"]],
    stern_trifft:[
      ["V||Da ist {a}, wie angekündigt.","G|angry|Ja, ja. Schreib dir ruhig einen Stern auf."],
      ["G|excited|Da! {a}! Da ist der Name!","V|calm|Angekündigt und geliefert."],
      ["V||{a} meldet sich.","G||Wurde auch Zeit."],
      ["G|excited|{a} hat Hunger!","V|calm|Und {b} stand auf der Speisekarte."]],
    stern_beides:[
      ["G|excited|{a} trifft, und liegt gleich selbst!","V|calm|Großer Name, kurze Freude."],
      ["V||{a} schlägt zu und geht im selben Atemzug zu Boden.","G|angry|Austeilen ja, einstecken auch!"],
      ["G|excited|Zack, zack! {a} gibt und bekommt!","V|calm|Eine sehr ausgeglichene Sekunde."]],
    stern_faellt:[
      {wenn:(w)=>!w.liegt,z:["G|excited|Und da geht {a} zu Boden! Unser großer Name!","V|calm|Die Rückkehr läuft. Aber die Lücke spürt man."]},
      ["V||{a} erwischt, ausgerechnet.","G|angry|Ausgerechnet? Genau deshalb geht man auf die Besten!"],
      ["G||So viel zum Star: {a} liegt im Sand.","V|calm|Jetzt muss jemand anderes die Verantwortung übernehmen."],
      {wenn:(w)=>!w.liegt,z:["G|excited|{a} liegt! Rahmt euch das ein!","V|calm|In ein paar Sekunden steht {a} wieder."]},
      {wenn:(w)=>!w.liegt,z:["V||Das trifft {T}: {a} ist draußen.","G||Kurz draußen. Aber kurz reicht manchmal."]}],
    serie:[
      ["V||Zum {nte} Mal schlägt {a} zu.","G|excited|Den Lauf muss jemand brechen!"],
      ["G|excited|{a}! Schon {serie} Ausschaltungen!","V|calm|Und noch hat niemand eine Antwort darauf."],
      ["G|angry|Stellt endlich jemanden vor {a}!","V|deadpan|Freiwillige werden gesucht."],
      ["V||{a} steht jetzt bei {serie} Ausschaltungen.","G||Das ist kein Zufall mehr, das ist Handwerk."],
      ["G|excited|Guckt euch {a} an, die Figur ist heiß!","V|calm|{serieGross} Treffer sprechen dafür."],
      ["V|calm|Schon wieder {a}. Das summiert sich.","G||Summiert sich? Das stapelt sich!"],
      ["G||Wenn {a} so weitermacht, braucht die Gegenseite neue Leute.","V|calm|{serieGross} bisher."]],
    mut:[
      {z:["G|excited|Schaut mal, {a} geht ganz allein nach vorn. Mutig. Oder sehr, sehr dumm."]},
      {z:["V|calm|{a} löst sich von der eigenen Gruppe."]},
      {z:["G|excited|{a} macht einen Ausflug ganz ohne Begleitung!"]}],
    mut_bestraft:[
      ["G|excited|Da habt ihr es! Allein vor, und weg!","V|calm|{b} hatte keine Rückendeckung."],
      ["V||Allein vorn, und jetzt am Boden: {b}.","G||Ohne Hilfe nach vorn, selbst schuld."],
      ["G||Tja, {b}. Freunde sind zum Mitnehmen da.","V|calm|Zu weit weg von allen."]],
    mut_belohnt:[
      ["V|calm|Nicht dumm: {a} trifft trotzdem.","G|angry|Glück! Reines Glück!"],
      ["G|excited|{a} geht allein hin und kommt mit Beute zurück!","V|calm|Das hätte auch anders ausgehen können."],
      ["V|calm|Allein, aber erfolgreich: {a}.","G||Bitte nicht nachmachen, Kinder."]],
    verletzt:[
      ["V|calm|{b} hat sich verletzt und muss raus. Das ist bitter.","G||Kopf hoch, {b}. Sowas will keiner sehen."],
      ["V|calm|Für {b} ist der Abend vorbei, verletzt.","G||Jetzt wird es ernst. Gute Besserung."],
      ["G||Oh. {b} steht nicht mehr auf.","V|calm|Verletzung. Hier endet der Spaß."]],
    verletzt_weiter:[
      ["V|calm|{b} hat etwas abbekommen, macht aber weiter.","G||Zäh! Das mag ich."],
      ["V|calm|{b} humpelt, bleibt aber dabei.","G||Humpeln zählt als Laufen."],
      ["G||{b} beißt auf die Zähne.","V|calm|Angeschlagen, aber auf den Beinen."]],
    pfiff:[
      ["V||Pfiff gegen {a}.","G|angry|Ach komm! Das war doch Sport!","V|calm|Nicht nach meinem Regelbuch."],
      ["G|angry|Der Schiri pfeift {a}? Wofür denn?","V|calm|Für genau das, was wir alle gesehen haben."],
      ["V||Die Pfeife meldet sich, es geht um {a}.","G||Die Pfeife soll was Anständiges lernen."]],
    pfiff_streng:[
      ["V||Strafe gegen {a}. Das tut weh.","G|angry|Viel zu hart!"],
      ["G|angry|Strafe für {a}? Der Schiri hat wohl schlecht gefrühstückt!","V|calm|Die Entscheidung steht."],
      ["V||{a} wird bestraft.","G||Ein bisschen Foul gehört zum Anstand."]],
    falle:[
      ["G|excited|{b} tappt in die Falle! Ha!","V|calm|Die steht da schon die ganze Zeit."],
      ["V||{b} hat die Falle übersehen.","G||Augen auf, das Ding leuchtet doch!"],
      ["G|excited|Schnapp! {b}!","V|calm|Auch der Boden kämpft heute mit."],
      ["V||Die Falle erwischt {b}.","G||Beste Figur auf dem Platz, die Falle."]],
    wand:[
      ["G|excited|Die Wand bricht!","V|calm|Damit gibt es einen neuen Weg nach drüben."],
      ["V||Da fällt die Wand.","G|excited|Endlich freie Sicht zum Zuhauen!"],
      ["G|excited|Krach! Durch die Mauer!","V|calm|Die Wege sind jetzt kürzer."]],
    schlussphase:[
      {wenn:(w)=>Math.abs(w.diff)<8&&w.diff!==0,z:["V||Letzte dreißig Sekunden: keine Rückkehr mehr. {stand}.","G|excited|Jetzt nur nicht hinfallen!"]},
      {wenn:(w)=>Math.abs(w.diff)<8&&w.diff!==0,z:["V||Ab jetzt kommt niemand zurück, {stand}.","G|excited|Jeder Fehler bleibt liegen!"]},
      {wenn:(w)=>Math.abs(w.diff)<8&&w.diff!==0,z:["G|excited|Schlussphase! Wer jetzt fällt, bleibt unten!","V||{stand}."]},
      {wenn:(w)=>w.diff===0,z:["V||Letzte dreißig Sekunden bei Gleichstand, und niemand kommt mehr zurück.","G|excited|Ich halt's nicht aus!"]},
      {wenn:(w)=>w.diff===0,z:["G|excited|Gleichstand und keine Rückkehr mehr!","V|calm|Die nächste Lücke entscheidet."]},
      {wenn:(w)=>w.diff===0,z:["V||Alles gleich vor den letzten dreißig Sekunden.","G|excited|Meine Fingernägel!"]},
      {wenn:(w)=>Math.abs(w.diff)>=8,z:["V|calm|Letzte dreißig Sekunden.","G||Wer noch steht, soll wenigstens ordentlich aufhören."]},
      {wenn:(w)=>Math.abs(w.diff)>=8,z:["V|calm|Die Schlussphase läuft.","G||Zugaben nehme ich gern."]},
      {wenn:(w)=>Math.abs(w.diff)>=8,z:["V|calm|Noch eine halbe Minute, ohne Rückkehr.","G||Aufräumen können die später."]}],
    verlaengerung:[
      ["G|excited|Verlängerung!","V||Die nächste Ausschaltung entscheidet alles."],
      ["V||Es geht in die Verlängerung.","G|excited|Mehr Kampf fürs gleiche Geld!"],
      ["G|excited|Noch nicht vorbei! Weiter!","V||Der nächste Treffer gewinnt."]],
    letzter:[
      ["V||Und {b} bleibt draußen, diesmal endgültig.","G|angry|So kurz vor Schluss!"],
      ["G|excited|{b} liegt, und da kommt nichts mehr!","V|calm|Kein Weg zurück."],
      ["V||{b} fehlt jetzt bis zum Ende.","G||Das kann teuer werden."]],
    // ================= KURZE RUFE GEGEN STILLE =================
    ruf_aus:[
      ["G|excited|{b} liegt! {a}!"],
      ["V||{a} erwischt {b}."],
      ["G|excited|Peng! {a} gegen {b}!"],
      ["G|excited|Und weg ist {b}!"],
      ["V||Treffer {a}, {b} am Boden."],
      ["G|angry|{b}, steh auf!"],
      ["G|excited|{a}! {a}!"],
      ["V||Jetzt fällt {b}."],
      ["G|excited|Da kippt {b}!"],
      ["V||{a} lässt {b} keine Chance."],
      ["G|excited|Autsch, {b}!"],
      ["V||{b} muss runter, {a} war's."],
      ["G|excited|{a} räumt auf!"],
      ["V||Wieder ein Loch: {b}."]],
    ruf_zeit:[
      {wenn:(w)=>w.rest===20,z:["G|excited|Noch zwanzig Sekunden!"]},
      {wenn:(w)=>w.rest===20,z:["V||Zwanzig Sekunden noch."]},
      {wenn:(w)=>w.rest===20,z:["G|excited|Zwanzig Sekunden, beißt!"]},
      {wenn:(w)=>w.rest===10,z:["G|excited|Zehn Sekunden!"]},
      {wenn:(w)=>w.rest===10,z:["V||Die letzten zehn Sekunden."]},
      {wenn:(w)=>w.rest===10,z:["G|excited|Nur noch zehn!"]}],
    ruf_stand:[
      {wenn:(w)=>w.diff>0,z:["V||{stand}."]},
      {wenn:(w)=>w.diff>0,z:["V||Es steht {stand}."]},
      {wenn:(w)=>w.diff>0,z:["G|excited|{stand}! Weiter!"]},
      {wenn:(w)=>w.diff>0,z:["V||Zwischenstand {stand}."]},
      {wenn:(w)=>w.diff>0,z:["V||Auf der Tafel: {stand}."]},
      {wenn:(w)=>w.diff===0,z:["G|excited|Gleichstand, {stand}!"]},
      {wenn:(w)=>w.diff===0,z:["V||Alles offen, {stand}."]},
      {wenn:(w)=>w.diff===0,z:["V||Weiter {stand}."]},
      {wenn:(w)=>w.diff===0,z:["G|excited|{stand}, ich werd verrückt!"]}],
    ruf_laut:[
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Zuhauen!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Jetzt oder nie!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["V||Jeder Treffer zählt."]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Nicht wackeln!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Beißt euch durch!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["V||Es ist ganz eng."]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Ich kann nicht hinsehen!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["V||Keiner darf jetzt fallen."]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Los! Los! Los!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["V||Ein Fehler, und das war's."]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Haltet stand!"]},
      {wenn:(w)=>w.diff<=3&&w.diff>=-3,z:["G|excited|Was für ein Finale!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Noch einen!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["V||Bis zum Schluss wird gekämpft."]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Nicht nachlassen!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["V||Hier gibt keiner auf."]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Zugabe!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["V||Die letzten Körner werden verbraucht."]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Haut rein, solange es geht!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["V||Noch ist Betrieb."]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Keine Gnade!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["V||Die Arena steht."]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Weiter, weiter!"]},
      {wenn:(w)=>w.diff>3||w.diff<-3,z:["G|excited|Alles raus jetzt!"]}],
    fuell:[
      ["G||Da, schon wieder Staub!"],
      ["V|calm|Es wird um jeden Meter gerungen."],
      ["G|angry|Näher ran, nicht gucken!"],
      ["V|calm|Man sortiert sich neu."],
      ["G||Das riecht nach Ärger."],
      ["V|calm|Die Abstände werden enger."],
      ["G|excited|Jetzt kracht's gleich!"],
      ["V|calm|Kurzes Abtasten."],
      ["G||Keule hoch, Kopf runter!"],
      ["V|calm|Beide suchen die Lücke."],
      ["G||Ich mag diesen Lärm."],
      ["V|calm|Die Laufwege sind lang."],
      ["G|angry|Wer da trödelt, liegt!"],
      ["V|calm|Geduld auf dem Sand."],
      ["G||Der Sand hat heute viel zu tun."],
      ["V|calm|Niemand will den ersten Fehler."],
      ["G|excited|Ran da!"],
      ["V|calm|Die Gruppen rücken zusammen."],
      ["G||Schöne Beulen heute."],
      ["V|calm|Konzentration auf beiden Seiten."],
      ["G|angry|Nicht so zaghaft!"],
      ["V|calm|Der Takt bleibt hoch."],
      ["G||Hört ihr das Publikum?"],
      ["V|calm|Gleich passiert wieder etwas."],
      ["G|excited|Los, traut euch!"],
      ["V|calm|Die Deckung steht vorerst."],
      ["G||Ein feiner Tumult."],
      ["V|calm|Kaum eine Atempause."],
      ["G||Die Wunden zählt man später."],
      ["V|calm|Jetzt wird neu angelaufen."],
      ["G|excited|Ich spür was kommen!"],
      ["V|calm|Viel Bewegung in der Mitte."],
      ["G||So klingt ein guter Abend."],
      ["V|calm|Die Rückkehrer sind unterwegs."],
      ["G|angry|Kämpfen, nicht spazieren!"],
      ["V|calm|Das bleibt intensiv."]],
    fuell_zahl:[
      ["V|calm|{a} führt die Liste an, {zahl} Treffer."],
      ["V|calm|Vorneweg weiter {a} mit {zahl}."],
      ["G||{a} hat schon {zahl} auf dem Kerbholz."],
      ["V|calm|{zahlGross} Ausschaltungen für {a} bisher."],
      ["G||Zählt mit: {a} steht bei {zahl}."],
      ["V|calm|Die beste Quote: {a}, {zahl}."],
      ["G|excited|{a} ist bei {zahl}!"]],
    // ================= ZUSAMMENHAENGE =================
    solo_start:[
      {z:["G|excited|Merkt ihr das? Bei {t} trifft eigentlich nur {a}.","V|calm|{zahlGross} von {gesamt}. Du hast ausnahmsweise recht.","G||Ausnahmsweise?!"]},
      {z:["V|calm|Das Bild wird klar: {a} trägt {t} fast allein, {zahl} von {gesamt}.","G|excited|Ein Wüterich! Genau davon rede ich!"]},
      {z:["G||Sag mal, Vex, haben die bei {t} nur eine Keule?","V|calm|Sieht so aus: {zahl} von {gesamt} durch {a}."]},
      {z:["V|calm|{zahlGross} der {gesamt} Treffer von {t} gehen auf {a}.","G|excited|Die Figur hat heute Überstunden!"]}],
    solo_plan:[
      {z:["V|calm|Wenn ich {O} wäre: zwei auf {a}, und der Spuk ist vorbei.","G||Wenn du {O} wärst, hätten die schon verloren.","V|deadpan|Danke."]},
      {z:["G|angry|Warum {O:nimmt/nehmen} sich {die_O} {a} nicht zur Brust?","V|calm|Weil man dafür erst einmal rankommen muss."]},
      {z:["V|calm|Alles hängt an {a}. Fällt {a} zweimal schnell, {t:steht/stehen} {die_t} ohne Angriff da.","G||Dann sollen die mal anfangen."]},
      {z:["G||Ein Netz! Werft doch ein Netz über {a}!","V|calm|Netze sind nicht erlaubt.","G||Kleines Netz?"]}],
    solo_weiter:[
      {z:["G|excited|{a} ist ein Ein-Personen-Heer! {zahlGross} inzwischen!","V|calm|Und der Rest von {t} schaut mit."]},
      {z:["V|calm|{zahlGross} Ausschaltungen für {a}, {gesamt} für ganz {t}.","G|angry|Dann macht euch endlich nützlich, ihr anderen!"]},
      {z:["G||Ich sag {a}, {a} und noch mal {a}.","V|calm|Viel länger wird die Liste leider nicht."]},
      {z:["G|excited|{a} schon wieder ganz vorn, {zahl} Treffer!","V|calm|Die anderen dürfen gern mitmachen."]},
      {z:["V|calm|Die Rechnung von {t} heißt weiter {a}, {zahl} von {gesamt}.","G||Eine sehr kurze Rechnung."]}],
    lauf:[
      {z:["G|excited|Was für eine Welle von {T}!","V|calm|{zahlGross} zu {gegen} seit unserem letzten Blick. {stand}."]},
      {z:["V|calm|Gerade läuft alles für {T}: {zahl} zu {gegen} in kurzer Zeit.","G|angry|{O}, ihr steht da wie bestellt und nicht abgeholt!"]},
      {z:["G|excited|Jetzt rollt {T}!","V|calm|{zahlGross} zu {gegen} in wenigen Augenblicken."]},
      {z:["V|calm|Eine starke Phase für {T}, {zahl} zu {gegen}.","G||Phase! Das ist eine Lawine mit Beinen."]},
      {z:["G|excited|{die_T} {T:findet/finden} jede Lücke!","V|calm|{stand}, und die Richtung ist klar."]},
      {z:["V|calm|{die_O} {O:verliert/verlieren} gerade die Ordnung.","G||Die lag da vorn. Ich hab sie fallen sehen."]},
      {z:["G|angry|Hallo {O}, noch jemand wach?","V|calm|{zahlGross} zu {gegen}, offenbar nicht alle."]}],
    jagd:[
      {z:["V|calm|Es fällt auf, wie oft es {b} trifft. {zahlGross}mal schon.","G||Da hat jemand eine Zielscheibe auf die Brust gemalt.","V|calm|Und {die_t} {t:muss/müssen} da absichern."]},
      {z:["G|angry|Immer wieder {b}! Lasst {b} doch mal Luft holen!","V|calm|Die Gegenseite denkt nicht daran."]},
      {z:["G||{b} kennt den Weg vom Tor inzwischen auswendig.","V|calm|{zahlGross} Rückkehren, ja."]},
      {z:["V|calm|{b} ist heute das bevorzugte Ziel.","G||Beliebt sein ist nicht immer schön."]},
      {z:["G|angry|Stellt mal jemanden neben {b}!","V|calm|Nach {zahl} Ausschaltungen wäre das an der Zeit."]}],
    breit:[
      {z:["V|calm|Bei {T} treffen {zahl} verschiedene. Da gibt es keinen, den man ausschalten muss.","G||Alle hauen. So mag ich das."]},
      {z:["G|excited|Guckt euch {T} an, das ist ein ganzes Rudel!","V|calm|{zahlGross} verschiedene Schützen. Das ist schwer zu verteidigen."]},
      {z:["V|calm|{die_T} {T:verteilt/verteilen} die Arbeit, {zahl} haben schon getroffen.","G||Gewerkschaftlich organisiert!"]},
      {z:["G||Bei {T} darf wohl jeder mal.","V|calm|{zahlGross} bisher, ja."]}],
    eng:[
      {z:["V|calm|{stand}. Niemand setzt sich ab.","G|excited|So will ich das! Zahn um Zahn!"]},
      {z:["G||Keiner gibt einen Schritt her.","V|calm|Darum entscheidet jetzt, wer als Erster einen Fehler macht."]},
      {z:["V|calm|Bei diesem Abstand kippt alles mit zwei schnellen Ausschaltungen.","G||Dann macht sie, verdammt!"]},
      {z:["G|excited|Hin und her, hin und her!","V|calm|{stand}, völlig offen."]},
      {z:["V|calm|Hier kann noch alles passieren.","G||Außer Frieden."]},
      {z:["G||Mir wird schwindlig vom Hinschauen.","V|calm|Es bleibt auf Messers Schneide."]},
      {z:["V|calm|Beide Seiten halten dagegen.","G|excited|Mehr davon!"]}],
    aufholen:[
      {z:["G|excited|Die kommen zurück! Eben noch weit hinten!","V|calm|{stand}. Aus dem Rückstand ist ein Kampf geworden."]},
      {z:["V|calm|Das Blatt wendet sich. {die_T} {T:war/waren} schon abgehängt.","G||Ich hatte {T} längst beerdigt. Nehm ich zurück."]},
      {z:["G|excited|{die_T} {T:lebt/leben}!","V|calm|Der Rückstand ist fast weg."]},
      {z:["V|calm|Zäh, was {die_T} hier {T:zurückholt/zurückholen}.","G||Wie Unkraut. Schönes Unkraut."]}],
    vorn:[
      {z:["V|calm|Das ist inzwischen ein Polster: {stand}.","G||Polster sind zum Draufschlagen da."]},
      {z:["G|angry|{O}, wacht endlich auf!","V|calm|Noch ist das aufzuholen. Aber die Zeit läuft."]},
      {z:["V|calm|Der Unterschied liegt im Nachsetzen: {die_T} {T:lässt/lassen} keine Pause zu.","G||Und {die_O} {O:macht/machen} Pause."]},
      {z:["V|calm|{stand}, das ist ein Vorsprung mit Gewicht.","G||Gewicht kann man abwerfen. Mit Gewalt."]},
      {z:["G||{die_O} {O:läuft/laufen} hinterher.","V|calm|Und zwar nicht zum ersten Mal in den letzten Minuten."]},
      {z:["V|calm|Geduldig bleiben {O:muss/müssen} {die_O} jetzt.","G|angry|Geduld! Zuhauen {O:muss/müssen} {die_O}!"]},
      {z:["G|excited|{die_T} {T:macht/machen} sich breit!","V|calm|{stand}."]}],
    faden_solo:[
      {z:["G|excited|Na, Vex? Ein Einzelner! {a}! Ich bleib dabei!","V|calm|Abgerechnet wird am Schluss."]},
      {z:["G||Siehst du {a}, Vex? Genau so hab ich das gemeint.","V|calm|Der Abend ist noch nicht um."]},
      {z:["G|excited|{a}! Meine Seite der Wette sieht gut aus.","V|deadpan|Freu dich leise."]}],
    faden_breit:[
      {z:["V|calm|Bei {T} verteilt sich das auf viele Schultern, Gorrak.","G||Noch ist nichts abgerechnet!"]},
      {z:["V|calm|Viele Namen bei {T}, kein Alleingang.","G||Warte, bis einer ausrastet."]},
      {z:["V|calm|Bisher gewinnt die Gruppe unseren Streit, Gorrak.","G|angry|Bisher!"]}],
    // ---------- Lawine ----------
    lawine_warum_anderswo:[
      {z:["V|calm|Jetzt rächt sich, dass {a} in der Disziplin {disziplin} steht.","G|angry|Während hier alles brennt!"]},
      {z:["V|calm|Man denkt an {a}, gerade in der Disziplin {disziplin}.","G||Ich denke auch an {a}. Sehnsüchtig."]},
      {z:["G|angry|Holt {a} aus der Disziplin {disziplin} zurück!","V|calm|Die Aufstellung steht, Gorrak."]}],
    lawine_warum_fehlt:[
      {z:["V|calm|Ein Grund liegt auf der Hand: {a} fehlt verletzt.","G||Ein Grund. Aber doch nicht für so was!"]},
      {z:["V|calm|Ohne {a} fehlt hier etwas.","G||Etwas? Alles!"]},
      {z:["G||Mit {a} wäre das nicht passiert.","V|calm|Das wissen wir nicht. {a} ist verletzt."]}],
    lawine_warum_breit:[
      {z:["G|angry|Wie kann das sein?","V|calm|Bei {T} treffen {zahl} verschiedene. {die_O} {O:findet/finden} kein Mittel dagegen."]},
      {z:["G||Woran liegt das, Vex?","V|calm|{zahlGross} Leute von {T} treffen, da kann man nicht einen zustellen und fertig."]},
      {z:["V|calm|Der Grund ist die Breite bei {T}, {zahl} Schützen schon.","G|angry|Und bei {O} schläft die Breite!"]}],
    lawine_tabelle:[
      {z:["V|calm|Für die Tabelle heißt das: {siegPunkte} an {T}, nichts für {O}.","G|angry|Da liest heute jemand die Tabelle lieber gar nicht."]},
      {z:["V|calm|Platz {rv} gegen Platz {ro}, und heute liegen Welten dazwischen.","G||Und zwar dicke Welten."]},
      {z:["V|calm|{siegPunkteGross} wandern wohl zu {T}.","G||{die_O} {O:darf/dürfen} zum Trost die Sandkörner zählen."]}],
    lawine_humor:[
      {z:["G||Ich hole mir was zu trinken. Ruft mich, wenn {die_O} {O:trifft/treffen}.","V|deadpan|Du wirst verdursten."]},
      {z:["V|deadpan|Die gute Nachricht für {O}: Viel schlimmer kann es nicht mehr werden.","G||Schlimmer geht immer."]},
      {z:["G|angry|Meine Großmutter verteidigt besser, und die ist ein Stein!","V|calm|Ich habe sie gesehen. Ein guter Stein."]},
      {z:["V|calm|Ich höre auf zu zählen, Gorrak.","G||Gut. Mir gehen sowieso die Finger aus."]},
      {z:["G||Sagt mal, {O}, soll ich euch eine Karte zur anderen Seite zeichnen?","V|deadpan|Zeichne langsam."]},
      {z:["V|calm|So ein Abend bleibt in der Kabine hängen. {die_O} {O:braucht/brauchen} danach ein langes Gespräch.","G||Und ein kurzes Bier."]},
      {z:["G|angry|Stellt wenigstens eine Kiste in den Weg!","V|calm|Die Kiste hätte heute die beste Quote bei {O}."]},
      {z:["G||Sagt mal, ist das Tor von {O} eigentlich offen, damit alle rausgehen können?","V|deadpan|Nicht komisch. Ein wenig komisch."]},
      {z:["G||{O:Darf/Dürfen} {die_O} eigentlich mit dem Publikum die Plätze tauschen?","V|deadpan|Freiwillige?","G||Hinten hebt eine Oma die Hand."]},
      {z:["V|calm|Der Sanitäter von {O} hat Dienst für drei.","G||Und bezahlt wird nur für einen, typisch."]},
      {z:["G||Bei {O} läuft das Tor heiß vom vielen Durchgehen.","V|calm|Es ist ein gutes Tor."]},
      {z:["G||Ich nehme Wetten an, ob {die_O} heute noch {O:lächelt/lächeln}.","V|deadpan|Ich setze nichts."]},
      {z:["V|calm|Die Zuschauer bei {O} studieren jetzt den Boden.","G||Schöner Boden. Sehr viel los da unten."]},
      {z:["G||Das ist kein Kampf, das ist eine Führung durch den Sand.","V|calm|Mit {O} als Besuchergruppe."]},
      {z:["V|calm|Trainingspläne werden heute Nacht neu geschrieben.","G||Seite eins: nicht umfallen."]},
      {z:["G|angry|Wenigstens böse gucken könnten die!","V|calm|Das tun sie. Vom Boden aus."]}],
    lawine_stolz:[
      {z:["V|calm|Für {O} geht es jetzt nur noch um eines: ein Zeichen setzen, damit man sich morgen noch in die Augen sehen kann.","G||Einer reicht. Nur einer!"]},
      {z:["V|calm|Jetzt zählt für {O} die Haltung.","G||Und eine Keule. Haltung mit Keule."]},
      {z:["G||Los, {O}, wenigstens mit Würde!","V|calm|Jeder Treffer wäre etwas wert."]}],
    ehre:[
      ["G|excited|Da! Ein Treffer für {T}! Da lebt noch was!","V|calm|{a} hat {b} erwischt. Das wird heute gefeiert."],
      ["V||{a} schlägt zurück für {T}.","G|excited|Ein Funke!"],
      ["G|excited|{a}! Endlich beißt jemand zurück!","V|calm|Gegen {b}. Das tut dem Team gut."]],
    // ---------- Liga und Team ----------
    f_mvp:[
      {z:["V|calm|Nebenbei: {a} steht im MVP-Rennen beider Ligen auf Platz {p}.","G||Und heute wird nachgelegt, oder?"]},
      {z:["V|calm|{a} gehört zur MVP-Spitze, Platz {p}.","G||Dann will ich MVP-Arbeit sehen."]},
      {z:["G||Wie steht {a} eigentlich im MVP-Rennen?","V|calm|Platz {p} über beide Ligen."]}],
    f_mvp_spitze:[
      {z:["V|calm|An der MVP-Spitze liegt {m} mit {abstand} Punkten Vorsprung vor {m2}.","G|angry|Dann soll sich das hier zeigen!"]},
      {z:["V|calm|Das MVP-Rennen führt {m} an, {abstand} Punkte vor {m2}.","G||Dann soll {m2} eben nachlegen."]},
      {z:["G||Wer ist eigentlich gerade der Beste in beiden Ligen?","V|calm|{m}, {abstand} Punkte vor {m2}."]}],
    f_teambester:[
      {z:["V|calm|{a} hat bei {t} diese Saison am meisten geliefert.","G||Dann ist das heute die Figur, die man stellen muss."]},
      {z:["V|calm|Die meisten Saisonpunkte bei {t}: {a}.","G||Fleißig. Verdächtig fleißig."]},
      {z:["G||Auf wen bei {t} pass ich auf?","V|calm|Auf {a}, die Figur trägt die Saison."]}],
    f_disziplin_top:[
      {z:["V|calm|In der Deathmatch-Wertung dieser Saison steht {a} auf Platz {p}.","G||Sieht man das auch heute?"]},
      {z:["V|calm|{a} zählt im Deathmatch zu den Besten, Platz {p}.","G||Dann zeig her."]},
      {z:["G||Kann {a} das hier überhaupt?","V|calm|Platz {p} in der Deathmatch-Wertung sagt ja."]}],
    f_form:[
      {z:["V|calm|{a} war die letzten zwei Spieltage so stark wie nie in dieser Saison.","G||Lass die Figur ruhig so weitermachen."]},
      {z:["V|calm|Formhoch bei {a}, zwei Spieltage in Folge.","G||Hochs sind zum Ausnutzen da."]},
      {z:["G||{a} hat doch gerade einen Lauf, oder?","V|calm|Die beste Phase dieser Saison."]}],
    f_zuwachs:[
      {z:["V|calm|Kaum jemand wächst diese Saison so schnell wie {a}.","G||Training! Ich predige das seit Jahren.","V|deadpan|Du predigst Bier."]},
      {z:["V|calm|{a} gehört zu den größten Aufsteigern der Saison.","G||Aus Küken werden Schläger."]},
      {z:["G||{a} war früher kleiner, oder bilde ich mir das ein?","V|calm|Stark gewachsen diese Saison, ja."]}],
    f_rueckkehr:[
      {z:["V|calm|{a} ist nach der Verletzung zurück.","G|excited|Willkommen zurück in der Hölle!"]},
      {z:["V|calm|Erstmals wieder dabei nach Verletzung: {a}.","G||Hat sich ausgeschlafen."]},
      {z:["G||Ist das {a}? War die Figur nicht eben noch dick verbunden?","V|calm|Wieder gesund."]}],
    f_exklub:[
      {z:["V|calm|{a} hat früher für die Gegenseite gekämpft.","G|angry|Und das haben die dort nicht vergessen!"]},
      {z:["V|calm|Für {a} ist das ein Wiedersehen mit dem alten Klub.","G||Hoffentlich mit Blumen. Aus Eisen."]},
      {z:["G||Kennt {a} die da drüben nicht?","V|calm|Sehr gut sogar, das war mal das eigene Team."]}],
    f_debuet:[
      {z:["V|calm|{a} steht heute zum ersten Mal für {t} in der Arena.","G||Dann zeig mal was!"]},
      {z:["V|calm|Premiere für {a} im Trikot von {t}.","G||Lampenfieber ist was für Lampen."]},
      {z:["G||Neues Gesicht bei {t}!","V|calm|{a}, erster Auftritt."]}],
    f_disziplin_sieglos:[
      {z:["V|calm|Für {t} gab es diese Saison noch keinen Sieg im Deathmatch.","G|angry|Dann wird's Zeit!"]},
      {z:["V|calm|{die_t} {t:wartet/warten} im Deathmatch noch auf den ersten Saisonsieg.","G||Wartezimmer zu, Keulen raus."]},
      {z:["G||Wann {t:hat/haben} {die_t} zuletzt im Deathmatch gewonnen?","V|calm|Diese Saison noch gar nicht."]}],
    f_disziplin_stark:[
      {z:["V|calm|Jedes Deathmatch dieser Saison ging an {t}.","G||Die können das einfach."]},
      {z:["V|calm|{die_t} {t:ist/sind} im Deathmatch diese Saison makellos.","G||Makel kann man machen."]},
      {z:["G||{t:Hat/Haben} {die_t} hier eigentlich schon mal verloren?","V|calm|Im Deathmatch diese Saison nicht."]}],
    // ================= KOBOLD =================
    k_anteil:[
      ["K||Aufgemerkt! {zahlGross} Ausschaltungen für {t} stammen schon von {a}. Also: Wer {a} stellt, stellt {t}.","G||Der kleine Schnüffler hat ja Augen!"],
      {wenn:(w)=>w.rest!=="null",z:["K||Moment mal! Ohne {a} hätte {t} heute nur {rest} Ausschaltungen. Eine einzige gute Deckung würde reichen.","V|calm|Sauber gerechnet."]},
      {wenn:(w)=>w.rest==="null",z:["K||Moment mal! Ohne {a} hätte {t} heute gar keine Ausschaltung.","V|calm|Sauber gerechnet."]},
      ["K||Psst! {a} hat schon {zahl} Treffer für {t}. Heißt: Der Rest ist Begleitmusik.","G||Frecher Winzling."],
      ["K||Ich hab's notiert: {zahl} Treffer durch {a}. Also zuerst diese Figur, dann der Rest.","V|calm|Das wäre auch mein Plan."]],
    k_opfer:[
      ["K||Auffällig! {a} lag schon {zahl}mal. Die Gegenseite sucht genau diese Stelle.","G||Dann soll da mal jemand aufpassen!"],
      ["K||Eine Spur! {zahlGross}mal {a} am Boden. Heißt: Da gehört eine zweite Person hin.","V|calm|Gute Idee. Mal sehen, ob sie jemand hat."],
      ["K||Hört her! Der Weg durch die Abwehr führt über {a}, schon {zahl}mal.","G||Armes Türchen."],
      ["K||Kombiniere: {zahl} Treffer gegen {a}. Also hinten einreihen, {a}, und nicht vorn.","V|calm|Ein Rat vom Fachmann."]],
    k_breit:[
      ["K||Nachgezählt! Bei {t} haben {zahl} verschiedene getroffen. Einen Einzelnen zuzustellen, bringt also nichts.","G||Dann stellt halt alle zu!"],
      ["K||Interessant! {gesamtGross} Ausschaltungen, verteilt auf {zahl} Köpfe. Das ist kein Lauf, das ist ein System.","V|calm|Und {die_O} {O:hat/haben} noch keins dagegen."],
      ["K||Mal ehrlich: {zahl} Schützen bei {t}. Heißt, {die_O} {O:muss/müssen} die Gruppe trennen.","G||Mit dem Besen!"]],
    k_heil:[
      ["K||Bemerkt? {a} hat schon {zahl}mal jemanden zusammengeflickt. Also zuerst die Heilung stellen, dann fallen die anderen.","G||Hinterhältig. Gefällt mir."],
      ["K||Seht genau hin: {zahl} Heilungen von {a}. Ohne die stünde die Gruppe nicht mehr.","V|calm|Die stille Arbeit."],
      ["K||Der wahre Held versteckt sich hinten: {a} hat schon {zahl}mal geheilt.","G||Held mit Verbandsrolle."]],
    k_tempo:[
      ["K||Ausgerechnet! Etwa alle {sekunden} Sekunden fällt bei {t} jemand. Das geht Schlag auf Schlag.","G|angry|Dann lauft schneller!"],
      ["K||Ich habe die Uhr gestellt: rund {sekunden} Sekunden zwischen zwei Verlusten bei {t}.","V|calm|Das ist zu schnell."],
      ["K||Messung! Alle {sekunden} Sekunden ein Loch bei {t}.","G||Schweizer Käse."]],
    k_bilanz:[
      ["K||Verglichen! {a}: {zahl} Ausschaltungen, selbst {tode} am Boden. An dieser Figur {O:kommt/kommen} {die_O} bisher nicht vorbei.","G||Dann geht halt hintenrum!"],
      ["K||Seltener Vogel: {a} hat {zahl} Treffer und lag {tode}.","V|calm|Eine sehr saubere Bilanz."],
      ["K||Notiz: {a} teilt aus, {zahl}mal, und steckt kaum ein.","G||Geizhals beim Einstecken."]],
    k_paar:[
      ["K||Ein Muster! {a} hat {b} schon {zahl}mal erwischt. Also sollte {b} den Weg wechseln.","G||Oder zurückschlagen!"],
      ["K||Die zwei haben was laufen: {a} gegen {b}, {zahl}mal.","V|calm|Einseitige Beziehung."],
      ["K||Kurios: {zahl}mal dieselbe Geschichte, {a} findet {b}.","G||{b}, zieh um!"]],
    // ================= SCHLUSS =================
    ende_klar:[
      ["V||Aus! {stand}.","G|excited|Keine Fragen mehr offen!"],
      ["V||Schluss. {stand}.","G||Das geht so in Ordnung."],
      ["V||Vorbei, {stand}.","G||Verdient ist verdient."],
      ["G|excited|Ende Gelände! {stand}!"]],
    ende_knapp:[
      ["V||Aus! {stand}.","G|excited|Mein Herz! Was für ein Abend!"],
      ["V||Schluss, {stand}.","G||Davon wird man bei {O} noch lange reden."],
      ["V||Das war's, {stand}.","G|excited|Ich brauche neue Nerven!"],
      ["G|excited|Aus! {stand}! Um Haaresbreite!"]],
    ende_impact:[
      ["V||Gleichstand bei den Ausschaltungen. Die bessere Gesamtleistung gibt {T} den Sieg.","G|angry|Am Ende zählt, wer mehr gearbeitet hat!"],
      ["V||Ausschaltungen gleich, die Leistung entscheidet für {T}.","G||Fleißpunkte! In meiner Arena!"],
      ["V||Kein Unterschied bei den Treffern, der Sieg geht über die Gesamtleistung an {T}.","G||Das muss ich erst verdauen."]],
    ende_tabelle:[
      {wenn:(w)=>w.ueberraschung,z:["V|calm|{siegPunkteGross} für {T}: Platz {rs} schlägt Platz {rv}.","G|excited|Das hat keiner kommen sehen!"]},
      {wenn:(w)=>w.ueberraschung,z:["V|calm|Eine Überraschung, Platz {rs} gegen Platz {rv} geht an {T}.","G|excited|Ich liebe Unordnung!"]},
      {wenn:(w)=>w.ueberraschung,z:["V|calm|{die_T} {T:holt/holen} {siegPunkte} als Außenseiter.","G||Außenseiter beißen am liebsten."]},
      {wenn:(w)=>!w.ueberraschung&&w.rv,z:["V|calm|Damit gehen {siegPunkte} an {T}, und {die_O} {O:wartet/warten} auf den nächsten Spieltag.","G||Und kommt hoffentlich wacher wieder."]},
      {wenn:(w)=>!w.ueberraschung&&w.rv,z:["V|calm|{siegPunkteGross} für {T}.","G||{O}, Kopf hoch. Oder wenigstens Kopf dran."]},
      {wenn:(w)=>!w.ueberraschung&&w.rv,z:["V|calm|{die_T} {T:nimmt/nehmen} {siegPunkte} mit nach Hause.","G||Nicht fallen lassen unterwegs."]},
      {wenn:(w)=>!w.ueberraschung&&!w.rv,z:["V|calm|{siegPunkteGross} gehen an {T}."]},
      {wenn:(w)=>!w.ueberraschung&&!w.rv,z:["V|calm|{die_T} {T:verbucht/verbuchen} {siegPunkte}."]},
      {wenn:(w)=>!w.ueberraschung&&!w.rv,z:["V|calm|Aufs Konto von {T}: {siegPunkte}."]}],
    ende_fehlt:[
      ["G||Und {f} schaut hoffentlich zu. Nächstes Mal mit dabei."],
      ["V|calm|{f} fehlte. Vielleicht beim nächsten Mal wieder."],
      ["G||Gute Besserung, {f}, du hast was verpasst."]],
    tschuess:[
      ["V||Bis zum nächsten Kampf."],
      ["G||Ich brauch ein Bier.","V|calm|Du hattest drei."],
      ["V|calm|Das war's aus der Arena."],
      ["G|excited|Gute Nacht, ihr Wahnsinnigen!"],
      ["V||Wir sehen uns im Sand.","G||Du nie. Du sitzt immer."],
      ["G||Fegt mal einer durch?","V|calm|Gute Nacht."],
      ["V||Macht's gut und kommt wieder."]]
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
  // Wer hat bei der Streitfrage recht? "g" = Gorraks Seite, "v" = Vex.
  function tgUrteil(frage,x){
    const {D,z,zustand,sieger,held,seiteVon,angekuendigt,besserSeite}=x, klar=(g,w)=>({wer:g?"g":"v",w});
    const vornBei=(t)=>{ const y=zustand(t); return y.stand[0]===y.stand[1]?null:y.vorn; };
    if(frage==="einzel")return held&&held[1]>=3?klar(held[1]/Math.max(1,D.roh[seiteVon(held[0])])>=0.4):null;
    if(frage==="erster"){ const k=D.ereignisse.find(y=>y.art==="aus"&&y.a&&y.sa!==y.sb); return k?klar(k.sa===sieger):null; }
    if(frage==="halbzeit"){ const v=vornBei(120); return v==null?null:klar(v!==sieger); }
    if(frage==="spaet"){ const y=zustand(D.ende-60); return klar(vornBei(D.ende-60)!==sieger||y.diff<=2); }
    if(frage==="stars")return held?klar(angekuendigt.includes(held[0])):null;
    if(frage==="tabelle")return klar(besserSeite!==sieger);
    if(frage==="knapp")return klar(Math.abs(D.roh[0]-D.roh[1])>5);
    if(frage==="heilung"){ const h=[0,0]; for(const y of D.ereignisse)if(y.art==="heilen"&&y.a&&y.a!==y.b){ const s=seiteVon(y.a); if(s!=null)h[s]++; } return h[0]===h[1]?null:klar((h[0]>h[1]?0:1)!==sieger); }
    if(frage==="opfer"){ const t=Object.entries(z.tode).sort((a,b)=>b[1]-a[1]); if(!t[0]||(t[1]&&t[1][1]===t[0][1]))return null; return klar(seiteVon(t[0][0])!==sieger,{b:t[0][0]}); }
    if(frage==="wende")return klar(z.maxRueck[sieger]>=2);
    return null;
  }
  function tgPlane(e){
    const D=e.drehbuch, T=e.teams, saat=e.saat>>>0;
    const vorlauf=Math.max(0,e.vorlauf||0), anfang=0.4-vorlauf;   // 70-08: beginnt das Gespraech schon mit dem Einlauf, liegt der Anfang vor dem Anpfiff
    const R=rgNeu({bank:TG_BANK,saat,spielNr:e.spielNr,start:anfang});
    const fakten=(e.fakten||[]).slice();
    const sp=e.siegPunkte?(e.siegPunkte===1?"ein Punkt":rgZahl(e.siegPunkte)+" Punkte"):null;
    const rr=e.raenge||null;
    const basis={T0:T[0],T1:T[1],siegPunkte:sp,siegPunkteGross:sp?rgGross(sp):null,r0:rr?rgZahl(rr[0]):null,r1:rr?rgZahl(rr[1]):null};
    const kletterSeite=e.siegPunkte?[0,1].find(s=>e.abstand&&e.abstand[s]!=null&&e.abstand[s]<e.siegPunkte):undefined;
    basis.kletter=kletterSeite!=null?T[kletterSeite]:null;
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
    let gerufen=0;
    const ein=(key,w,extra)=>{
      // Der Einstieg laesst sich von einer fruehen Ausschaltung unterbrechen (hoechstens einmal)
      const k=D.ereignisse.find(x=>x.art==="aus"&&x.a&&x.t<=R.frei);
      if(k&&!gerufen){ gerufen=1; R.lege("zwischenruf",{a:k.a,b:k.b},{ab:R.frei,ende:null,anlass:"bild",figur:k.a,verfaellt:true}); }
      return R.lege(key,Object.assign({},basis,w),Object.assign({ab:anfang,ende:null,anlass:"einstieg",verfaellt:false},extra));
    };
    const platz=()=>R.frei<TG_INTRO-6-vorlauf;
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
      else { const i=(e.bilanz||[]).findIndex(b=>b&&b.spiele>=6&&(b.siege/b.spiele>=0.6||b.siege/b.spiele<=0.4)); if(i>=0){ const b=e.bilanz[i]; ein("form_bilanz",{t:T[i],siege:rgZahl(b.siege),siegeGross:rgGross(rgZahl(b.siege)),spiele:rgZahl(b.spiele),quote:b.siege/b.spiele,anzahl:b.siege},{anlass:"welt",quelle:"Tabelle"}); } }
    }
    // Die Streitfrage des Abends: je Spiel eine andere (spielNr dreht weiter); am Ende wird sie aus den Zahlen entschieden.
    const besserSeite=rr&&Math.abs(rr[0]-rr[1])>=2?(rr[0]<rr[1]?0:1):null;
    const fragen=["einzel","erster","halbzeit","spaet","stars","tabelle","knapp","heilung","opfer","wende"].filter(k=>(k!=="tabelle"||besserSeite!=null)&&(k!=="stars"||angekuendigt.length)&&(k!=="heilung"||D.ereignisse.some(x=>x.art==="heilen")));
    const streit=fragen[((e.spielNr|0)+rgHash("streit"))%fragen.length];
    ein("streit_"+streit,{besser:besserSeite!=null?T[besserSeite]:null},{anlass:"faden"});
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
        if(angekuendigt.includes(x.b)&&!gesehen.has("faellt"+x.b))push("stern_faellt",{a:x.b,liegt:!!x.liegt},86,x.b,{merke:"faellt"+x.b});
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
          ()=>darf("lawine_humor",3,30,ab)&&zuletztArt!=="lawine_humor"&&sage("lawine_humor",w,ab,ende),
          ()=>nimmFakt(ab,ende,z),
          ()=>darf("lawine_stolz",1,0,ab)&&ab-lawineSeit>60&&sage("lawine_stolz",w,ab,ende),
          ()=>darf("lawine_humor",4,20,ab)&&sage("lawine_humor",w,ab,ende)];
        return stufen.some(s=>s());
      }
      const so=z.solo;
      if(so&&z.stand[so.s]>=4){
        const sw=Object.assign({a:so.n,t:T[so.s],O:T[1-so.s],gesamt:rgZahl(z.stand[so.s])},zahlen("zahl",so.k));
        const schritt=soloN===0?"solo_start":soloN===1?"solo_plan":"solo_weiter";
        if((soloSeit==null||ab-soloSeit>=24)&&sage(schritt,sw,ab,ende,{figur:so.n})){ soloSeit=ab; soloN++; return true; }
        if(streit==="einzel"&&soloN>=1&&faden===0&&ab>100&&sage("faden_solo",{a:so.n},ab,ende,{anlass:"faden"})){ faden=1; return true; }
      } else if(streit==="einzel"&&faden===0&&ab>110&&z.schuetzen(lead)>=4&&sage("faden_breit",w,ab,ende,{anlass:"faden"})){ faden=1; return true; }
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
    // Die Streitfrage aufloesen: Gorrak (g) oder Vex (v), rein aus dem Verlauf. Laesst sie sich nicht entscheiden, bleibt sie liegen.
    const held=Object.entries(z.kos).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
    const urteil=tgUrteil(streit,{D,z,zustand,sieger,held,seiteVon,angekuendigt,besserSeite});
    if(urteil){
      const w=Object.assign({},held?Object.assign({a:held[0]},zahlen("zahl",held[1])):{},urteil.w||{});
      fin("streit_"+streit+"_"+urteil.wer,w,{figur:w.a||w.b||null,anlass:"faden"});
    }
    if(sp)fin("ende_tabelle",we);
    if(f&&!anderswo)fin("ende_fehlt",{f:f.a},{anlass:"rueckbezug"});
    fin("tschuess",{});
    // ---------- Keine Stille (Koordinator 31.12.): in der Schlussphase hoechstens drei Sekunden, dort dichter und lauter, sonst hoechstens sechs ----------
    // Geplant wird mit etwas Luft, weil die gesprochenen Saetze kuerzer ausfallen als geschaetzt.
    {
      const Z=R.zeilen.slice().sort((a,b)=>a.t-b.t), uhr=D.uhr||null, angesagt=new Set();
      for(let i=0;i<Z.length;i++){
        let fertig=Z[i].t+Z[i].dauer;
        const bis=i+1<Z.length?Z[i+1].t:D.ende;
        for(let n=0;n<40;n++){
          const finale=fertig>=schlussT-3&&fertig<D.ende;
          const grenze=finale?2.4:5.2, ende=Math.min(bis,D.ende);
          if(ende-fertig<=grenze)break;
          let ab=fertig+(finale?0.3:1.2);
          // eine Ausschaltung in Reichweite: auf sie warten und sie ausrufen
          const k=D.ereignisse.find(x=>x.art==="aus"&&x.a&&x.t>=ab-2&&x.t+0.2<=fertig+grenze&&x.t+1.8<=bis&&!R.zeilen.some(y=>(y.figur===x.a||y.figur===x.b)&&Math.abs(y.t-x.t)<3));
          let neu=null;
          if(k&&finale)neu=R.einschieben("ruf_aus",{a:k.a,b:k.b},{ab:Math.max(ab,k.t+0.2),bis:bis-0.15,figur:k.a,anlass:"bild"});
          const zs=zustand(ab), w=sicht(zs,zs.vorn);
          if(neu==null&&finale&&uhr){ const rest=Math.round(uhr.spielSek-(ab-uhr.null0)), r=Math.abs(rest-20)<=1?20:Math.abs(rest-10)<=1?10:null; if(r&&!angesagt.has(r)){ neu=R.einschieben("ruf_zeit",{rest:r},{ab,bis:bis-0.15}); if(neu!=null)angesagt.add(r); } }
          if(neu==null&&finale)neu=(n%3===2?R.einschieben("ruf_stand",w,{ab,bis:bis-0.15}):null)??R.einschieben("ruf_laut",w,{ab,bis:bis-0.15})??R.einschieben("ruf_stand",w,{ab,bis:bis-0.15});
          if(neu==null&&!finale){
            const top=Object.entries(zs.kos).sort((a,b)=>b[1]-a[1])[0];
            const art=(i+n)%4;
            if(art===1&&top&&top[1]>=3)neu=R.einschieben("fuell_zahl",Object.assign({a:top[0]},zahlen("zahl",top[1])),{ab,bis:bis-0.15,figur:top[0]});
            if(neu==null&&art===3&&zs.n)neu=R.einschieben("ruf_stand",w,{ab,bis:bis-0.15});
            if(neu==null)neu=R.einschieben("fuell",w,{ab,bis:bis-0.15});
          }
          if(neu==null)break;
          fertig=neu;
        }
      }
      R.zeilen.sort((a,b)=>a.t-b.t);
    }
    return {zeilen:R.zeilen};
  }
  // TG-REIN-ENDE
  // Drehbuch aus dem gebuchten Rechenweg (Headless, Protokoll-Skript und Anzeige lesen dasselbe).
  function tdmDrehbuchAus(g){
    if(!g||g.format!=="respawn")return null;
    const rg=g.gefecht.regel, R={g,mitOrt:!!g.gefecht.start};
    const zeit=(e,takt)=>(TDM_REPLAY_ANMARSCH+(takt-1+tdmRespZeitpunkt(e,R))*rg.taktSek)*rg.dehnung;
    // Spieluhr im HUD: Rest = spielSek - (t - null0), t = Zuschauer-Sekunde
    return Object.assign(tgDrehbuch(g,zeit),{sekunden:rg.spielSek,uhr:{null0:TDM_REPLAY_ANMARSCH*rg.dehnung,spielSek:rg.spielSek}});
  }
  function tdmDrehbuch(saat){
    const {mine,gegner,n}=tdmDuellRoster();
    if(!mine.length||!gegner.length)return null;
    return tdmDrehbuchAus(tdmGefecht([mine,gegner],saat,n));
  }
