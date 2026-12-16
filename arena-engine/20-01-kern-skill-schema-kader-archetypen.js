  // ===================================================================================
  // DAS SKILL-SCHEMA — und warum es vor den Zaubern kommt
  //
  // Bis hierher war die Auswahl eine hartkodierte Wenn-Dann-Kette je Klasse, und ihre
  // REIHENFOLGE war die Entscheidung. Das traegt bei drei Skills. Bei sechs bricht es:
  // die Kette wird unlesbar, und "was zuerst kommt, gewinnt" ist keine Abwaegung. Ein
  // Flaechenzauber oben in der Kette feuert auf ein einzelnes Ziel; unten feuert er nie.
  //
  // Deshalb beschreibt ein Skill ab jetzt nur noch SICH SELBST, und eine einzige
  // Bewertungsfunktion entscheidet. Die Engine liest Felder, nie Namen — dasselbe
  // Prinzip, mit dem Pokemon Showdown 953 Angriffe fuehrt, deren gesamtes Zielsystem
  // fuenfzehn Werte in einem Feld sind.
  //
  // Damit lassen sich Chris' echte Kits spaeter EINTRAGEN statt programmieren.
  //
  //   tor          Was erfuellt sein muss, damit der Skill ueberhaupt zur Wahl steht.
  //   wirkung[]    Was passiert — Schaden, Heilung, Schild, Betaeubung, Rueckstoss.
  //   form         Wen es trifft: einzel, kreis{radius}, linie{laenge,breite}.
  //   zielart      gegner | verbuendeter | selbst
  //   projektil    Flugkoerper mit Tempo, oder null fuer sofortige Wirkung.
  //   eigenbewegung Wohin sich der Anwender dabei bewegt.
  //   ki           GENAU DREI Felder. Jedes weitere waere eine Hintertuer, durch die die
  //                Wenn-Dann-Kette zurueckkriecht.
  // ===================================================================================

  // FREUNDBESCHUSS. Heute aus: Flaechen und Projektile treffen nur Gegner. Der Schalter
  // sitzt hier, damit man ihn spaeter umlegen kann, ohne die Trefferpruefung zu suchen —
  // dann gelten Salven und Sturmangriffe fuer beide Seiten, und die Aufstellung bekommt
  // eine ganz neue Bedeutung.
  let FREUNDBESCHUSS=false;

  // ===================================================================================
  // DIE WECHSELKURSE — die EINE Stelle, an der balanciert wird.
  //
  // Die schwerste Frage jedes Bewertungsmodells: ist verhinderter Schaden so viel wert
  // wie ausgeteilter? Statt sie in jedem Skill einzeln zu beantworten, steht die Antwort
  // hier einmal. Getuned wird nur diese Tabelle, nie ein einzelner Zauber.
  //
  // Und weil sie feststeht, laesst sich der Nutzwert eines Skills AUSRECHNEN, bevor er
  // je gespielt wurde. Das ist unser Waechter gegen zu starke Kits: wer beim Eintragen
  // deutlich ueber der Reihe liegt, faellt vorher auf statt nach dreissig Kaempfen.
  // ===================================================================================
  const KURS={
    // Punkte je Charisma-Sekunde Fuehrung. Der Wert ist NICHT geschaetzt, sondern
    // ausgemessen: bei 0,00 / 0,06 / 0,10 / 0,15 / 0,20 kommt Baumkopf auf 54 / 67 / 76 /
    // 86 / 96 % Leistung, und die Streuung im Feld faellt monoton von 31,9 auf 26,8.
    // 0,20 ist damit aus ZWEI voneinander unabhaengigen Gruenden richtig: der Star liefert
    // genau das, was seine Eignung verspricht, UND das Gesamtfeld weicht am wenigsten von
    // seinen Werten ab. Waere nur das erste zutreffend, haette ich auf ein Wunschergebnis
    // hin gedreht.

    schaden:      1.00,   // je Punkt tatsaechlich abgezogener Lebenspunkte
    heilung:      1.00,   // je Punkt tatsaechlich fehlender und aufgefuellter LP
    schild:       0.80,   // je Punkt vorweggenommener Schadensabwehr
    betaeubung:   0.70,   // je Sekunde, multipliziert mit dem Schaden/s des Betaeubten
    rueckstoss:   0.018,  // je Punkt Rueckstoss — Positionsgewinn, kein Schaden
    bewegung:     0.12,   // je Pixel Eigenbewegung
    unverwundbar: 0.90    // je Sekunde Unverwundbarkeit, mal erwartetem Schaden/s
  };

  // Referenzlage fuer die statische Rechnung: ein Durchschnittskaempfer gegen einen
  // Durchschnittsgegner. ANG 50 ist die Basismitte, also Faktor 1,0.
  const REF={ang:50, verZiel:50, dpsZiel:25, tmp:50};
  const refMinderung=100/(100+REF.verZiel);

  // NUTZWERT JE SEKUNDE. Was ein Skill im Mittel einbringt, geteilt durch die Zeit, die
  // er blockiert. Vergleichbar ueber alle Klassen und Wirkungsarten hinweg.
  // Die neun vorhandenen Skills im neuen Schema. Nichts daran ist erfunden — es sind
  // dieselben Zahlen wie oben, nur so beschrieben, dass eine einzige Funktion sie lesen kann.
  //
  // Der SCHWERE SCHLAG ist dabei zu einem eigenen Skill geworden. Vorher war er eine
  // Sonderregel ("laedt auf, wenn der schnelle Schlag nicht hinreicht"), die ich zweimal
  // falsch gebaut habe: erst so, dass Baumkopf durchgehend auflud und sich damit selbst
  // lahmlegte, dann so, dass der Rueckstoss nie zum Zug kam. Als eigene Option entscheidet
  // die Bewertung — weiter reichend, mehr Schaden, dafuer laenger.
  const SCHEMA={
    shoot:{rang:3, tor:{max:280,cd:0.35,sp:0,mp:0,wurzel:0.25},
      zielart:"gegner", form:{typ:"einzel"}, projektil:{tempo:520},
      wirkung:[{art:"schaden",basis:20},{art:"rueckstoss",staerke:40}],
      ki:{rolle:"grundangriff",aufsparen:0,mindestwert:0}},
    dash:{rang:1, tor:{cd:3,sp:20,bedraengt:115},
      zielart:"selbst", form:{typ:"einzel"}, eigenbewegung:{typ:"wegVomZiel",distanz:150},
      wirkung:[{art:"unverwundbar",dauer:0.3}],
      ki:{rolle:"flucht",aufsparen:0.2,mindestwert:0.9}},
    barrage:{rang:2, tor:{max:340,cd:12,mp:20,castzeit:0.3},
      zielart:"gegner", form:{typ:"einzel"}, projektil:{tempo:520},
      eigenbewegung:{typ:"wegVomZiel",distanz:90},
      wirkung:[{art:"schaden",basis:20,mult:0.25,stoesse:5},{art:"rueckstoss",staerke:30}],
      ki:{rolle:"einzelschaden",aufsparen:0.5,mindestwert:1.4,erwarteteZiele:1}},

    slash:{rang:3, tor:{max:23,cd:0.3,sp:0},
      zielart:"gegner", form:{typ:"einzel"},
      wirkung:[{art:"schaden",basis:9}],
      ki:{rolle:"grundangriff",aufsparen:0,mindestwert:0}},
    slash_schwer:{rang:2, name:"Paladin Slash (aufgeladen)", tor:{max:60,cd:0.9,sp:8},
      zielart:"gegner", form:{typ:"einzel"},
      wirkung:[{art:"schaden",basis:9,mult:1.45},{art:"rueckstoss",staerke:219}],
      ki:{rolle:"einzelschaden",aufsparen:0.1,mindestwert:1.0}},
    heavydash:{rang:1, tor:{cd:5,sp:30},
      zielart:"selbst", form:{typ:"einzel"}, eigenbewegung:{typ:"zumZiel",distanz:100},
      wirkung:[{art:"unverwundbar",dauer:0.4}],
      ki:{rolle:"eroeffnung",aufsparen:0.2,mindestwert:0.8}},
    shield:{rang:1, tor:{max:260,cd:12,mp:60,castzeit:0.5},
      zielart:"verbuendeter", form:{typ:"einzel"},
      wirkung:[{art:"schild",staerke:50,dauer:8}],
      ki:{rolle:"rettung",aufsparen:0.3,mindestwert:0.9}},

    fslash:{rang:3, tor:{max:18,cd:0.3,sp:0},
      zielart:"gegner", form:{typ:"einzel"},
      wirkung:[{art:"schaden",basis:12}],
      ki:{rolle:"grundangriff",aufsparen:0,mindestwert:0}},
    fslash_schwer:{rang:2, name:"Slash (aufgeladen)", tor:{max:50,cd:1.3,sp:3},
      zielart:"gegner", form:{typ:"einzel"},
      wirkung:[{art:"schaden",basis:12,mult:1.45},{art:"rueckstoss",staerke:375}],
      ki:{rolle:"einzelschaden",aufsparen:0.1,mindestwert:1.0}},
    mdash:{rang:1, tor:{cd:4,sp:20},
      zielart:"selbst", form:{typ:"einzel"}, eigenbewegung:{typ:"zumZiel",distanz:130},
      wirkung:[{art:"unverwundbar",dauer:0.3}],
      ki:{rolle:"eroeffnung",aufsparen:0.2,mindestwert:0.8}},
    ram:{rang:1, tor:{max:325,cd:12,sp:15,castzeit:0.2},
      zielart:"gegner", form:{typ:"linie",laenge:325,breite:46},
      eigenbewegung:{typ:"zumZiel",distanz:325},
      wirkung:[{art:"schaden",basis:22},{art:"rueckstoss",staerke:375},{art:"betaeubung",dauer:0.8}],
      ki:{rolle:"eroeffnung",aufsparen:0.4,mindestwert:1.3,erwarteteZiele:2}}
  };
  // Schema und Anzeigedaten zusammenfuehren, damit beide Seiten dieselbe Wahrheit lesen.
  for(const id in SCHEMA){
    const q=SKILLS[id]||(SKILLS[id]={id,stufe:"Common"});
    Object.assign(q,SCHEMA[id]);
    if(!q.name)q.name=id;
  }
  SKILLS.slash_schwer.text="Der aufgeladene Hammerschlag: reicht 60 statt 23, macht rund +45 % Schaden und stößt mit 219 zurück — dafür dreimal so lange Pause.";
  SKILLS.fslash_schwer.text="Der aufgeladene Schwertschlag: reicht 50 statt 18, macht rund +45 % Schaden und stößt mit 375 zurück — dafür über viermal so lange Pause.";
  SKILLS.slash_schwer.flavour=SKILLS.slash.flavour; SKILLS.fslash_schwer.flavour=SKILLS.fslash.flavour;
  SKILLS.slash_schwer.art="Schwerer Hammerschlag"; SKILLS.fslash_schwer.art="Schwerer Schwertschlag";
  const ARCHER2=["shoot","dash","barrage"];
  const MATRIARCH2=["slash","slash_schwer","heavydash","shield"];
  const FIGHTER2=["fslash","fslash_schwer","mdash","ram"];

  function nutzwertStatisch(sk){
    if(!sk.wirkung)return null;
    let w=0; const teile=[];
    const ziele=sk.form&&sk.form.typ!=="einzel"?(sk.ki&&sk.ki.erwarteteZiele||2):1;
    for(const e of sk.wirkung){
      let v=0;
      if(e.art==="schaden")      v=e.basis*(REF.ang/50)*refMinderung*(e.stoesse||1)*ziele*KURS.schaden;
      else if(e.art==="heilung") v=e.basis*(REF.ang/50)*KURS.heilung;
      else if(e.art==="schild")  v=e.staerke*KURS.schild;
      else if(e.art==="betaeubung")v=e.dauer*REF.dpsZiel*ziele*KURS.betaeubung;
      else if(e.art==="rueckstoss")v=e.staerke*KURS.rueckstoss*ziele;
      else if(e.art==="unverwundbar")v=e.dauer*REF.dpsZiel*KURS.unverwundbar;
      if(v){w+=v;teile.push(e.art+" "+Math.round(v));}
    }
    if(sk.eigenbewegung){const v=sk.eigenbewegung.distanz*KURS.bewegung;w+=v;teile.push("Bewegung "+Math.round(v));}
    // Die Zeit, die der Skill blockiert: seine Abklingzeit, mindestens aber der Grundtakt
    // eines Durchschnittskaempfers — sonst sieht ein Skill ohne Abklingzeit unendlich gut aus.
    const grund=1/(0.5+REF.tmp/120);
    const zeit=Math.max(sk.tor&&sk.tor.cd||0, grund)+(sk.tor&&sk.tor.castzeit||0);
    return {wert:Math.round(w), jeSekunde:Math.round(w/zeit*10)/10, zeit:Math.round(zeit*100)/100, teile};
  }

  // PLATZHALTERKIT FUER ALLE — UND WARUM CASSANDRA TROTZ BOGEN KEINE AUSNAHME IST.
  //
  // Ihr Bild zeigt eindeutig eine Bogenschuetzin mit Koecher; ihr Sprite traegt den Bogen
  // deshalb auch. Das Kit bleibt trotzdem der Nahkampf-Platzhalter, und zwar aus einem
  // gemessenen Grund, nicht aus Bequemlichkeit:
  //
  //   fern:true mit MATRIARCH  -> Leistung 142 % auf 65 %. Sie steht auf Distanz und hat
  //                               nichts, womit sie sie nutzen koennte. Widerspruechlich.
  //   fern:true mit ARCHER     -> Leistung auf 128 %, V-W verliert 24 von 24 statt 12.
  //
  // Der zweite Fall ist kein Spielerbefund, sondern ein KIT-Ungleichgewicht: die statische
  // Nutzwerttabelle gibt Shoot 12,9 je Sekunde und Slash 7,3 — wer als Einziger im Feld das
  // Bogenkit traegt, entscheidet die Partie ueber sein Kit, nicht ueber seine Werte. Genau
  // dagegen wurde der einheitliche Satz eingefuehrt.
  //
  // Der Befund zum Bild steht also in lib/battle/subclass-archetypes.ts (Cassandra ->
  // Bowman, Hunter; Crossbowman ausgeschlossen) und im Sprite. Das Kit folgt, sobald die
  // Karten Bowman und Hunter vorliegen — dann traegt sie einen echten Bogensatz, und die
  // anderen elf ebenfalls ihren eigenen.
  // Bis eben hatten drei von zwoelf Spielern ein Kit und neun
  // gar keins — und die drei waren von mir willkuerlich gewaehlt. Damit mass jede Serie
  // vor allem, wer zufaellig Skills hatte: mit gleichem Kit auf beiden Seiten sank die
  // Kampfdauer von 15 auf 24 s und die Ergebnisse wurden erst vergleichbar.
  // Solange die echten Klassensaetze fehlen, tragen alle denselben Satz. Das ist keine
  // Balance-Aussage, sondern die Bedingung dafuer, dass eine Messung ueberhaupt etwas
  // ueber die Spieler sagt statt ueber meine Kit-Verteilung.
  let SQUAD=[
    // DER ECHTE KADER DER VIGILANTE WRANGLERS — Chris' eigenes Team, alle elf Spieler
    // eins zu eins aus dem laufenden Spielstand auf dem Server (live-save, Saison 2,
    // Spieltag 10). Klasse, Rasse, Unterklassen, Eigenschaften und alle zwoelf Attribute
    // sind abgeschrieben, nichts davon gesetzt. Wer hier drinsteht, steht auch im Spiel
    // drin; wer im Spiel weg ist, ist hier weg.
    // Die KITS sind weiterhin Platzhalter — es gibt noch keine echten Klassensaetze,
    // und solange es sie nicht gibt, tragen alle denselben Satz (siehe oben).
    {n:"Draco",c:"Warlord",skills:MATRIARCH,r:"Human",sub:["Knight","Destroyer","Scout"],tp:["Fair","Diligent","Loyal"],tn:["Renegade","Egomaniac"],d:{tdm:66.1,spurt:44.2},a:{power:81,health:84,stamina:37,intelligence:35,awareness:6,determination:64,speed:19,dexterity:43,charisma:89,will:72,spirit:40,torment:66},groesse:6},
    {n:"Lava Golem",c:"Warlord",skills:MATRIARCH,r:"Construct",sub:["Wayfarer","Behemoth"],tp:["FanFavorite","Healthy","FiredUp"],tn:["Vindictive","Scandalous"],d:{tdm:63.2,spurt:24.2},a:{power:98,health:99,stamina:29,intelligence:1,awareness:1,determination:21,speed:1,dexterity:2,charisma:94,will:35,spirit:2,torment:96},groesse:8},
    {n:"Krolach",c:"Templar",skills:MATRIARCH,r:"Construct",sub:["Behemoth","Warrior"],tp:["Loyal","Eloquent"],tn:["Vindictive"],d:{tdm:60.5,spurt:47.7},a:{power:86,health:88,stamina:22,intelligence:47,awareness:32,determination:82,speed:20,dexterity:3,charisma:33,will:94,spirit:45,torment:64},groesse:7},
    {n:"Johanna",c:"Templar",skills:MATRIARCH,r:"Human",sub:["Guardian","Knight"],tp:["Loyal","Motivated","Fearless"],tn:["FaintHearted","Obsessive"],d:{tdm:50.7,spurt:44.8},a:{power:56,health:81,stamina:51,intelligence:29,awareness:22,determination:64,speed:23,dexterity:32,charisma:44,will:86,spirit:68,torment:69},groesse:5},
    {n:"King Arlen Morgolor",c:"Hero",skills:MATRIARCH,r:"Human",sub:["Warrior","Royalty"],tp:["Eloquent","Altruistic"],tn:[],d:{tdm:47.9,spurt:13.3},a:{power:40,health:70,stamina:26,intelligence:60,awareness:39,determination:54,speed:32,dexterity:33,charisma:95,will:1,spirit:96,torment:12},groesse:5},
    {n:"Gram",c:"Warlord",skills:MATRIARCH,r:"Lizard",sub:["Guardian"],tp:["Loyal","Relaxed"],tn:["Lazy"],d:{tdm:45.8,spurt:23},a:{power:67,health:79,stamina:14,intelligence:12,awareness:18,determination:73,speed:3,dexterity:5,charisma:41,will:33,spirit:65,torment:58},groesse:6},
    {n:"Rhyx'Tal",c:"Badass",skills:MATRIARCH,r:"Alien",sub:["Isolated","Controller","Guardian"],tp:["Caring","Loyal"],tn:["FaintHearted","Timid","Lazy"],d:{tdm:45.2,spurt:17.9},a:{power:58,health:62,stamina:48,intelligence:24,awareness:41,determination:52,speed:33,dexterity:29,charisma:38,will:1,spirit:81,torment:18},groesse:8},
    {n:"Xelara",c:"Bard",skills:MATRIARCH,r:"Alien",sub:["Ambassador","Guardian"],tp:["Eloquent","Altruistic","Caring"],tn:["Lazy","FaintHearted"],d:{tdm:33.2,spurt:24.5},a:{power:22,health:15,stamina:39,intelligence:68,awareness:69,determination:64,speed:31,dexterity:28,charisma:87,will:68,spirit:85,torment:14},groesse:5},
    {n:"Jorund",c:"Bard",skills:MATRIARCH,r:"Human",sub:["Vigilante","Royalty","Guardian"],tp:["Eloquent","Loyal"],tn:["FaintHearted"],d:{tdm:27.2,spurt:26.8},a:{power:10,health:25,stamina:29,intelligence:64,awareness:51,determination:81,speed:29,dexterity:34,charisma:85,will:72,spirit:76,torment:24},groesse:5},
    {n:"Inefinna",c:"Mage",skills:MATRIARCH,r:"Divine",sub:["Ambassador","Vigilante"],tp:["Loyal","Disciplined"],tn:["Feisty","FaintHearted"],d:{tdm:12.7,spurt:13.1},a:{power:2,health:2,stamina:4,intelligence:84,awareness:64,determination:49,speed:42,dexterity:10,charisma:49,will:70,spirit:89,torment:3},groesse:5},
    {n:"Lulu",c:"Bard",skills:MATRIARCH,r:"Elf",sub:["Druid","Healer"],tp:["Loyal","Caring"],tn:["FaintHearted"],d:{tdm:10.1,spurt:8},a:{power:3,health:5,stamina:11,intelligence:86,awareness:52,determination:2,speed:71,dexterity:36,charisma:36,will:7,spirit:88,torment:3},groesse:5}
  ];
  // DER GEGNER: ARMAGEDDON AFTERMATH, ebenfalls eins zu eins aus dem Spielstand. Die
  // sechs mit dem hoechsten TDM-Wert des Kaders, in den Reihen, die ihre beste
  // Slot-Zuteilung ergibt (Vanguard/Hold Line vorn, Breaker/Skirmisher Mitte,
  // Shotcaller/Rally Point hinten).
  // Team-TDM der besten Sechs samt Slot-Aufschlag: 308,7 gegen unsere 361,4 —
  // das deckt sich mit der Tabelle (V-W Platz 9, A-A Platz 22 von 32).
  let OPP=[
    {n:"Greenkraut",c:"Warlord",skills:MATRIARCH,r:"Construct",sub:["Behemoth","Pet Master","Druid"],tp:["Healthy","Flexible"],tn:["Timid"],row:0,d:{tdm:60.6,spurt:19.9},a:{power:94,health:83,stamina:67,intelligence:22,awareness:39,determination:28,speed:32,dexterity:19,charisma:14,will:21,spirit:46,torment:12},groesse:7},
    {n:"Krag'Zul",c:"Tank",skills:MATRIARCH,r:"Construct",sub:["Behemoth","Guardian","Mage"],tp:["Healthy","Loyal"],tn:["Timid"],row:0,d:{tdm:62.7,spurt:25.2},a:{power:79,health:92,stamina:75,intelligence:31,awareness:20,determination:55,speed:21,dexterity:18,charisma:10,will:50,spirit:52,torment:9},groesse:9},
    {n:"Tidesprinter",c:"Berserker",skills:MATRIARCH,r:"Aqua",sub:["Trickster","Warrior"],tp:["Ambitious","Flexible","FiredUp"],tn:["Gambler","Cheater"],row:1,d:{tdm:47.2,spurt:88.3},a:{power:80,health:51,stamina:80,intelligence:35,awareness:63,determination:77,speed:89,dexterity:75,charisma:23,will:39,spirit:5,torment:78},groesse:6},
    {n:"Seraph-11",c:"Bard",skills:MATRIARCH,r:"Construct",sub:["Healer","Servant","Guardian"],tp:["Disciplined","Healthy","Loyal"],tn:["Timid"],row:1,d:{tdm:33.8,spurt:31.4},a:{power:19,health:52,stamina:58,intelligence:76,awareness:72,determination:63,speed:28,dexterity:69,charisma:24,will:55,spirit:62,torment:7},groesse:6},
    {n:"Ralazar the Balanced",c:"Mage",skills:MATRIARCH,r:"Human",sub:["Warrior","Mage"],tp:["Flexible","Fair","Altruistic"],tn:["Timid"],row:2,d:{tdm:37,spurt:43},a:{power:43,health:61,stamina:9,intelligence:84,awareness:67,determination:65,speed:45,dexterity:36,charisma:54,will:82,spirit:35,torment:34},groesse:5},
    {n:"Cassandra",c:"Bard",skills:MATRIARCH,r:"Human",sub:["Hunter","Jungle"],tp:["Motivated","Loyal","Caring"],tn:[],row:2,d:{tdm:32.4,spurt:32.7},a:{power:25,health:37,stamina:47,intelligence:66,awareness:59,determination:27,speed:72,dexterity:81,charisma:38,will:37,spirit:89,torment:13},groesse:5}
  ];

  // ===================================================================================
  // BRUECKE ZUR ECHTEN APP. Die beiden Kader oben sind der Standalone-/Artefakt-Fall —
  // wer diese Datei direkt oeffnet (oder das veroeffentlichte Claude-Artefakt), bekommt
  // sie unveraendert. Im echten Spiel bindet FoundationBattleArenaHost.tsx dieses Skript
  // NATIV ein (kein iframe mehr seit Phase 2 — derselbe Host-Prozess, dasselbe Dokument)
  // und kann echte Kaderdaten hereinreichen, BEVOR irgendetwas unten SQUAD/OPP liest
  // (Formkarten, Persoenlichkeiten, SPIELER_NACH_NAME — alles das laeuft erst NACH diesem
  // Warten). Deshalb ist die ganze Datei als async-IIFE gebaut: ein einziges `await` hier
  // oben statt SQUAD/OPP nachtraeglich mitten im schon gelaufenen Aufbau auszutauschen,
  // was die Haelfte des abgeleiteten Zustands veraltet zurueckgelassen haette.
  //
  // ZWEI WEGE HEREIN, weil zwei sehr verschiedene Einbettungen bedient werden:
  //  1. NATIV (kein Fenster-Wechsel): der Host setzt `window.__olyArenaKader` synchron,
  //     BEVOR er dieses Skript per <script src> einhaengt — kein Nachrichtenlaufweg noetig,
  //     kein Zeitlimit, kein Rennen. Das ist der Weg der echten App seit Phase 2.
  //  2. postMessage (Alt-Pfad aus Phase 1, iframe): existiert nur noch fuer den Fall, dass
  //     irgendwer diese Datei WEITERHIN per iframe einbettet. `window.parent===window` ist
  //     in der nativen Einbettung ebenfalls wahr (kein eigenes Fenster) — genau deshalb hat
  //     Weg 1 Vorrang und wird zuerst geprueft. Ein festes Zeitlimit (kein Elternfenster,
  //     oder es antwortet nie) faellt sauber auf die Standardkader zurueck.
  const echterKader=window.__olyArenaKader?window.__olyArenaKader:await new Promise((resolve)=>{
    if(window.parent===window){resolve(null);return;}
    const zeitlimit=setTimeout(()=>resolve(null),700);
    function aufNachricht(ereignis){
      const d=ereignis.data;
      if(!d||d.type!=="oly-arena:kader")return;
      clearTimeout(zeitlimit);
      window.removeEventListener("message",aufNachricht);
      resolve(d);
    }
    window.addEventListener("message",aufNachricht);
    window.parent.postMessage({type:"oly-arena:bereit",version:1},"*");
  });
  // `skills` traegt hier eine echte OBJEKTREFERENZ (die Konstante MATRIARCH), keinen Namen —
  // die Aussenwelt (der Host) kennt diese Konstante nicht und soll sie auch nicht kennen
  // muessen. Jeder Spieler bekommt sie beim Einspeisen zugewiesen, genau wie die beiden
  // Standardkader oben es tun (siehe deren Kommentar: "solange die echten Klassensaetze
  // fehlen, tragen alle denselben Satz").
  const mitKit=(spieler)=>spieler.map(p=>({...p,skills:MATRIARCH}));
  if(echterKader&&Array.isArray(echterKader.heim)&&echterKader.heim.length)SQUAD=mitKit(echterKader.heim);
  if(echterKader&&Array.isArray(echterKader.gast)&&echterKader.gast.length)OPP=mitKit(echterKader.gast);
  // PixelLab-Figuren beider Kader schon jetzt anfordern (reine Anzeige, s. PIXEL_FIGUREN),
  // damit der erste Arena-Frame nicht noch den Baukasten zeigt. Pod-Gegner laden faul.
  try{ pixelFigurVorladen([...SQUAD,...OPP].map(p=>p&&p.n)); }catch(e){}
  // DER ECHTE SPIELTAGSWURF (MUTATOR ORGANISCH, 29.09.): optional im selben Umschlag. Fehlt das
  // Feld, bleibt alles wie vorher (die Engine zieht selbst, s. mutatorenGrundzustand()); ist es
  // da, gilt es — auch leer. `let`, weil kaderSetzen() es fuer Messungen austauschen darf.
  const alsMutatorListe=(m)=>Array.isArray(m)?m.map(t=>String(t==null?"":t).trim()).filter(Boolean).slice(0,2):null;
  let kaderMutatoren=echterKader?alsMutatorListe(echterKader.mutatoren):null;
  // SPIELTAGS-ANSICHT (02.11., FoundationBattleArenaHost.tsx `spieltag`-Modus): der Host zeigt hier
  // das Spiel, das der Hintergrund-Vorlauf schon GEBUCHT hat. Jede Hand am Spiel (Zielansage,
  // Fokus, Rennplan) wuerde den Verlauf veraendern und damit etwas anderes zeigen, als gebucht ist
  // -- im Zuschau-Modus sind diese Eingriffe deshalb aus. Ohne das Feld (Entwurfsreiter,
  // Standalone, Headless-Lauf) bleibt alles wie bisher.
  const nurZuschauen=!!(echterKader&&echterKader.nurZuschauen===true);
  // QUICK-SIM (schnellDurch(), s. window.__arena): solange er laeuft, bleibt der Ton stumm, und der
  // zuletzt im Endstand gezeigte Sieger wird fuer das Ende-Ereignis an den Host gemerkt. Beides
  // reine Anzeige -- hier oben deklariert, weil sfx()/setzeEsiegerKlasse() weit unten stehen.
  let schnelldurchAktiv=false;
  let letzterAngezeigterSieger=null;
  // Waehrend des Vorspulens bauten Kaderleiste und Wertungstabelle ihre Kacheln bei JEDEM Tick neu
  // (gemessen: ~11 ms je Tick im Battlefield-Pod, fast alles erzwungene Stil-Neuberechnung) -- das
  // Vorspulen lief damit kaum schneller als Echtzeit. Gedrosselt auf ~4 Mal je Sekunde; am Ende
  // baut schnellDurch() beide einmal vollstaendig. Reine Anzeige.
  //
  // ZUSCHAUEN BEI 4x (Saisontest-Fund 02.11., Battlefield ueber 5 Minuten bei Tempo 4x): dieselbe
  // Neubau-Last lag auch im NORMALEN Abspielen. In den Kampf-Disziplinen (TDM, Battlefield samt
  // Pod-Replay) ruft stepSim() updateHud() bei JEDEM Tick, und updateHud() baut Kaderleiste und
  // Wertungstabelle neu -- bei Tempo 4x also viermal je Bild. Die Bildrate fiel, und weil loop()
  // je Bild hoechstens 50 ms Sendezeit nachholt (dt-Deckel), lief das Spiel nicht nur ruckelig,
  // sondern LANGSAMER: gemessen Battlefield-Duell 53 s bei voller Bildrate, 227 s bei sechsfach
  // gedrosselter CPU (Headless, ~17 Bilder/s) -- kein Haenger, nur Bildrate. Waehrend ein Spiel
  // laeuft, bauen beide deshalb hoechstens ~10 Mal je Sekunde neu; Ende (done), Reset und
  // Sonden-Laeufe (pixelgenaue Screenshots) bleiben ungedrosselt. Reine Anzeige: weder
  // renderKader() noch renderWertungTabelle() beruehren rr(), Boxscore oder Wertung.
  // EINE UHR JE ANZEIGEFLAECHE (17.11.): renderWertungTabelle() und renderKader() teilten sich je EINEN
  // Zeitstempel. Rief updateHud*() die Wertungstabelle zuerst (Bahn/Pod: immer), setzte sie den Stempel,
  // und renderKader() direkt danach sah "gerade erst gebaut" -- die Kaderleiste samt Mitte (#kmitte,
  // im Pod "1. 5,2 P · 2. ...") blieb im laufenden Spiel auf dem Stand vom Anpfiff stehen (gemessen:
  // 151 Aufrufe, 6 durchgelassen, keine waehrend des Rennens). Jetzt hat jede Flaeche ihren eigenen
  // Stempel; die Drossel selbst (100 ms Abspielen, 250 ms Vorspulen) bleibt unveraendert. Reine Anzeige.
  const schnelldurchDomZuletzt={};
  const abspielDomZuletzt={};
  function schnelldurchDomGedrosselt(flaeche){
    const jetzt=(typeof performance!=="undefined"?performance.now():Date.now());
    if(!schnelldurchAktiv){
      if(!running||done||sondenAktiv)return false;
      if(jetzt-(abspielDomZuletzt[flaeche]||0)<100)return true;
      abspielDomZuletzt[flaeche]=jetzt;
      return false;
    }
    if(jetzt-(schnelldurchDomZuletzt[flaeche]||0)<250)return true;
    schnelldurchDomZuletzt[flaeche]=jetzt;
    return false;
  }
  // Die Einleitung nannte bisher immer die beiden Standardkader beim Namen — das
  // widerspricht sich selbst, sobald echte Teams eingespeist wurden. Der Host schickt die
  // Namen im selben Umschlag mit (meta.heimName/gastName); ohne sie (Standalone/Artefakt)
  // bleibt der fest hinterlegte Text unangetastet.
  // ECHTE TEAM-IDENTITAET UEBERALL, NICHT NUR IN DER LEDE — reine Anzeige, keine Zeile
  // Kampflogik. Die Huelle traegt die beiden Beispielteams fest in fbar, Anzeigetafel,
  // Gegner-Spalte; ohne die Updates hier stand nach der Team-Wahl
  // im Spiel weiterhin "Vigilante Wranglers" auf der Anzeigetafel. `echteVereine` liest
  // spaeter auch der VEREIN-Block (71-02: Name und Kuerzel —
  // das Kuerzel entscheidet zugleich, welches Wappen unter /team-logos/ geladen wird).
  // Standalone/Artefakt (kein meta): alles bleibt wortgleich beim Beispiel.
  const kurzVon=(name)=>String(name).trim().split(/\s+/).map(w=>w[0]).join("-").toUpperCase();
  const echteVereine=(echterKader&&echterKader.meta&&echterKader.meta.heimName&&echterKader.meta.gastName)?{
    0:{name:echterKader.meta.heimName,kurz:echterKader.meta.heimKurz||kurzVon(echterKader.meta.heimName)},
    1:{name:echterKader.meta.gastName,kurz:echterKader.meta.gastKurz||kurzVon(echterKader.meta.gastName)},
    spieltag:echterKader.meta.spieltag??null
  }:null;
  if(echteVereine){
    const lede=document.getElementById("ledeKader");
    if(lede){
      lede.textContent="";
      const teil=(text)=>lede.appendChild(document.createTextNode(text));
      const fett=(text)=>{const s=document.createElement("strong");s.textContent=text;lede.appendChild(s);};
      teil("Echte Kader aus dem laufenden Spielstand: ");
      fett(echteVereine[0].name);
      teil(" gegen ");
      fett(echteVereine[1].name);
      teil(". Klassen, Rassen, Unterklassen, Eigenschaften und alle zwölf Attribute sind abgeschrieben. ");
      fett("Keine Zahl erfunden.");
    }
    // Kopfleiste der Aufstellung: echter Spieltag, echte Paarung.
    const fbarSpieltag=document.getElementById("fbarSpieltag");
    if(fbarSpieltag&&echteVereine.spieltag!=null)fbarSpieltag.textContent="Spieltag "+echteVereine.spieltag;
    const fbarTeams=document.getElementById("fbarTeams");
    if(fbarTeams)fbarTeams.textContent=echteVereine[0].name+" — "+echteVereine[1].name;
    // Kopfleiste des Spielerprofils: das Profil zeigt SQUAD[0], nicht das Beispiel "Draco".
    const fbarProfilName=document.getElementById("fbarProfilName");
    if(fbarProfilName&&SQUAD.length)fbarProfilName.textContent=SQUAD[0].n;
    // Anzeigetafel: Name und Kuerzel je Seite. Nur die Textknoten werden angefasst —
    // die <span id="aliveL/R">, die der Kampf laufend beschreibt, bleiben unberuehrt.
    const tnameL=document.getElementById("tnameL"),tnameR=document.getElementById("tnameR");
    if(tnameL&&tnameL.firstChild&&tnameL.firstChild.nodeType===3)tnameL.firstChild.nodeValue=echteVereine[0].name;
    const emL=tnameL?tnameL.querySelector("em"):null;
    if(emL&&emL.firstChild&&emL.firstChild.nodeType===3)emL.firstChild.nodeValue=echteVereine[0].kurz+" · ";
    if(tnameR&&tnameR.firstChild&&tnameR.firstChild.nodeType===3)tnameR.firstChild.nodeValue=echteVereine[1].name;
    const emR=tnameR?tnameR.querySelector("em"):null;
    if(emR&&emR.lastChild&&emR.lastChild.nodeType===3)emR.lastChild.nodeValue=" im Kampf · "+echteVereine[1].kurz;
    // Gegner-Spalte: Titel + Erwartung aus dem ECHTEN Kader statt des Beispielsatzes.
    // Mittelwerte ueber dieselben Attribute, mit denen der Kampf auch rechnet — keine
    // neue Zahl, nur eine ehrliche Zusammenfassung der eingelesenen.
    const oppTitle=document.getElementById("oppTitle");
    if(oppTitle)oppTitle.textContent=echteVereine[1].name;
    const oppSub=document.getElementById("oppSub");
    if(oppSub&&OPP.length){
      const mittel=(k)=>OPP.reduce((a,p)=>a+((p.a&&p.a[k])||0),0)/OPP.length;
      oppSub.textContent="Erwartet: "+(mittel("power")>=50?"schwere Front":"leichte Front")+", "
        +(mittel("speed")>=50?"viel Tempo":"wenig Tempo")+".";
    }
  }
  const REC={
    // NACHGEZOGEN AN DIE DISZIPLINGEWICHTE. Diese Rezepte stammten von Eslabong, nicht aus
    // der Olympiade — und das war ein Bruch, den ich bei Spurt vermieden, hier aber nie
    // geprueft habe. Nachgemessen deckten sie sich zu 82 Prozentpunkten NICHT mit der
    // offiziellen TDM-Matrix: speed, dexterity und will trugen zusammen 29,3 % der
    // Kampfwirkung, haben im TDM-Wert aber Gewicht NULL. Ein Spieler wurde also im Kampf
    // fuer etwas belohnt, das seine Eignung nie bepreist hat — Serris ist mit 38 bewertet
    // und lieferte 161 %.
    //
    // Jetzt tragen die Rezepte ueberwiegend die Attribute, die der TDM-Wert auch bepreist.
    // Ganz ohne speed und dexterity geht es nicht: ein Echtzeitkampf braucht Bewegung und
    // Zielgenauigkeit, und die Matrix kennt beides nicht. Der unbepreiste Anteil sinkt von
    // 29,3 auf 16,0 %, die Abweichung von 82 auf 48 Punkte. Der Rest ist eine Frage an
    // Chris: entweder die Matrix kennt Tempo nicht, oder ein Echtzeitkampf braucht mehr,
    // als sie sagt. Beides ist vertretbar — erfinden wollte ich die Antwort nicht.
    power:{ANG:{power:62,torment:8,determination:12,charisma:18},
           VER:{health:46,power:38,spirit:16},
           LP:{health:52,stamina:34,power:14},
           TMP:{speed:46,dexterity:24,awareness:14,stamina:16},
           AUS:{stamina:52,determination:26,power:22}},
    speed:{ANG:{speed:40,dexterity:30,torment:30},VER:{dexterity:35,awareness:35,health:30},LP:{stamina:45,health:40,will:15},TMP:{speed:60,dexterity:25,awareness:15},AUS:{stamina:55,determination:25,will:20}}
  };
  // MANA — dieselbe Bauart wie die sechs Kampfwerte: ein Rezept ueber dieselben zwoelf
  // Attribute, kein neuer Wert von aussen. Wer Geist und Verstand hat, hat Reserven.
  // Ausdauer braucht kein eigenes Rezept: dafuer steht AUS schon da.
  const MANAREZEPT={spirit:45,intelligence:35,will:20};
  // Der Vorratsbecher: Klassenbasis 100 im Vorbild, bei uns der abgeleitete Wert mal zwei.
  // Bei 50 landet man also auf denselben 100 wie dort.
  const vorrat=(wert)=>Math.round(wert*2);

  const DISCS={tdm:{label:"TDM",cat:"power",size:6},spurt:{label:"Spurt",cat:"speed",size:4},
    "time-trial":{label:"Time-Trial",cat:"speed",size:6},
    climbing:{label:"Climbing",cat:"speed",size:6},
    "takeshis-castle":{label:"Takeshi",cat:"chaos",size:6},
    staffel:{label:"Staffel",cat:"speed",size:6},
    "mini-dm":{label:"Mini-DM",cat:"power",size:4},
    fechten:{label:"Fechten",cat:"buehne",size:6},
    battlefield:{label:"Battlefield",cat:"power",size:4},
    gewichtheben:{label:"Gewichtheben",cat:"buehne",size:6},
    showcase:{label:"Showcase",cat:"buehne",size:6},
    eiskunstlauf:{label:"Eiskunstlauf",cat:"buehne",size:6},
    breaking:{label:"Breaking",cat:"buehne",size:6},
    wettessen:{label:"Wettessen",cat:"buehne",size:6},
    basketball:{label:"Basketball",cat:"feldspiel",size:6},
    football:{label:"Football",cat:"feldspiel",size:6},
    hockey:{label:"Hockey",cat:"feldspiel",size:6},
    tennis:{label:"Tennis",cat:"buehne",size:6},
    "speed-schach":{label:"Speed-Schach",cat:"buehne",size:6},
    "i-spy":{label:"I-Spy",cat:"buehne",size:6}};
  // ===================================================================================
  // WAS EINE KLASSENKARTE WIRKLICH KENNT.
  //
  // Chris: "aber was ist mit crit chance etc, haben klassen die nicht auch? trefferchance
  // gab es glaub ich nicht in dem spiel."
  //
  // Nachgesehen: alle 35 Karten fuehren genau hp, atk, def, spd, stunResist,
  // knockbackResist, mana samt Regeneration und stamina samt Regeneration. KEINE Karte
  // kennt Praezision, und keine kennt eine Krit-Chance.
  //
  // Praezision war also meine Erfindung — ein siebter Wert, den keine Klasse bepreist.
  // Sie fliegt raus, und mit ihr der kritische Treffer, der allein an ihr hing. Wollen
  // wir Krits, gehoeren sie an den SKILL (dort kann eine Karte sie ausweisen), nicht an
  // einen ausgedachten Spielerwert.
  //
  // Umgekehrt habe ich zwei Werte uebersehen, die auf JEDER Karte stehen und die die
  // Arena bis eben komplett ignoriert hat: Betaeubungs- und Rueckstosswiderstand. Beide
  // wirken jetzt.
  //
  // BACKLOG #156, SCHRITT 1 (docs/design/klassen-archetyp-konzept-20-09.md, Branch
  // fable-klassen-archetyp-20-09): bis hierher trug JEDER Kaempfer denselben Platzhalter
  // (Fighter: 15 % und 30 %), weil es keine Zuordnung von einem Spieler auf einen der 35
  // Kampf-Archetypen gab. Die gibt es jetzt — `kampfArchetypVon(p)` unten verbindet drei
  // bestehende Systeme (player-generator-archetypes.ts, subclass-archetypes.ts,
  // archetype-registry.ts, s. lib/battle/combat-archetype-resolver.ts fuer die kanonische,
  // in TypeScript gepruefte Fassung derselben Logik) und liefert GENAU EINEN Archetyp je
  // Spieler, deterministisch aus Klasse+Unterklasse+Traits, kein RNG. `baueEinheit()`
  // setzt `u.stunResist`/`u.knockbackResist` daraus; PLATZHALTER_ARCHETYP bleibt als
  // Sicherheitsnetz stehen (greift nur noch, wenn ein Aufrufer `baueEinheit()` je
  // umgeht und diese beiden Felder gar nicht erst setzt).
  const PLATZHALTER_ARCHETYP={name:"Fighter", stunResist:15, knockbackResist:30};
  const betWiderstand=(u)=>(u.stunResist??PLATZHALTER_ARCHETYP.stunResist)/100;
  const stossWiderstand=(u)=>(u.knockbackResist??PLATZHALTER_ARCHETYP.knockbackResist)/100;

  // <<< GENERIERT: kampf-archetyp-daten — nicht von Hand ändern
  // Erzeugt von scripts/generiere-kampf-archetyp-daten.ts aus den echten Quellen:
  //   lib/player-generator/player-generator-archetypes.ts (14 breite Buckets)
  //   lib/battle/subclass-archetypes.ts                   (Unterklasse->Archetyp, Bildbefunde)
  //   lib/battle/archetype-registry.ts                    (35 Kampf-Archetypen)
  // Wer hier etwas von Hand ändert, verliert es beim nächsten Lauf.
  const ARCHETYP_KAMPFWERTE={
    "archmage":{name:"Archmage",stunResist:5,knockbackResist:5,hp:0.3684,atk:0.2,def:0,spd:0.2857},
    "astralwing":{name:"Astralwing",stunResist:10,knockbackResist:10,hp:0.2395,atk:1,def:0.0733,spd:0.2857},
    "barbarian":{name:"Barbarian",stunResist:20,knockbackResist:50,hp:0.8947,atk:0.6,def:0.1333,spd:0.2857},
    "blackguard":{name:"Blackguard",stunResist:20,knockbackResist:30,hp:0.6079,atk:0.6,def:1,spd:0.1429},
    "bowman":{name:"Bowman",stunResist:0,knockbackResist:0,hp:0.1868,atk:0.8,def:0,spd:0.3643},
    "bullbreaker":{name:"Bullbreaker",stunResist:40,knockbackResist:40,hp:1,atk:0.6,def:0.9333,spd:0},
    "cleric":{name:"Cleric",stunResist:5,knockbackResist:5,hp:0.1053,atk:0.6,def:0.6667,spd:0.1429},
    "conjurer":{name:"Conjurer",stunResist:0,knockbackResist:0,hp:0.2632,atk:0.6,def:0.2067,spd:0.2857},
    "crossbowman":{name:"Crossbowman",stunResist:0,knockbackResist:5,hp:0.0526,atk:0.6,def:0.2667,spd:0.1429},
    "crusader":{name:"Crusader",stunResist:20,knockbackResist:25,hp:0.4737,atk:0.6,def:0.8,spd:0.1429},
    "ember-priest":{name:"Ember Priest",stunResist:5,knockbackResist:5,hp:0.1868,atk:0.6,def:0.0733,spd:0.2857},
    "fighter":{name:"Fighter",stunResist:15,knockbackResist:30,hp:0.6316,atk:0.6,def:0.8,spd:0.2857},
    "fire-mage":{name:"Fire Mage",stunResist:0,knockbackResist:5,hp:0.2105,atk:0.6,def:0.0733,spd:0.2857},
    "frost-knight":{name:"Frost Knight",stunResist:20,knockbackResist:25,hp:0.6605,atk:0.6,def:0.6667,spd:0.2214},
    "goblin-archer":{name:"Goblin Archer",stunResist:0,knockbackResist:0,hp:0,atk:0.8,def:0.0733,spd:1},
    "halberdier":{name:"Halberdier",stunResist:20,knockbackResist:10,hp:0.6605,atk:0.6,def:0.8,spd:0.2857},
    "hunter":{name:"Hunter",stunResist:0,knockbackResist:0,hp:0.3421,atk:0.4,def:0.4,spd:0},
    "ice-mage":{name:"Ice Mage",stunResist:10,knockbackResist:5,hp:0.1579,atk:0.6,def:0.0733,spd:0.4286},
    "lancer":{name:"Lancer",stunResist:10,knockbackResist:20,hp:0.5553,atk:0.6,def:0.2667,spd:0.5},
    "lightning-mage":{name:"Lightning Mage",stunResist:5,knockbackResist:5,hp:0.3421,atk:0.6,def:0.2067,spd:0.2857},
    "matriarch":{name:"Matriarch",stunResist:10,knockbackResist:15,hp:0.4737,atk:0.4,def:0.9333,spd:0.1429},
    "monk":{name:"Monk",stunResist:10,knockbackResist:15,hp:0.5789,atk:0.6,def:0.2067,spd:0.5},
    "necromancer":{name:"Necromancer",stunResist:0,knockbackResist:0,hp:0.0289,atk:0,def:0,spd:0.2214},
    "orc-shaman":{name:"Orc Shaman",stunResist:10,knockbackResist:10,hp:0.6316,atk:0.6,def:0,spd:0.2214},
    "orc-warrior":{name:"Orc Warrior",stunResist:20,knockbackResist:30,hp:0.8947,atk:0.6,def:0.0733,spd:0.2214},
    "priest":{name:"Priest",stunResist:0,knockbackResist:0,hp:0.1053,atk:0.6,def:0.0733,spd:0.3643},
    "reaper-mage":{name:"Reaper Mage",stunResist:10,knockbackResist:10,hp:0.0816,atk:0.6,def:0.0733,spd:0.2857},
    "reaver":{name:"Reaver",stunResist:10,knockbackResist:15,hp:0.6316,atk:0.6,def:0.2067,spd:0.4286},
    "rogue":{name:"Rogue",stunResist:5,knockbackResist:0,hp:0.4211,atk:0.8,def:0.0733,spd:0.6429},
    "spellblade":{name:"Spellblade",stunResist:10,knockbackResist:10,hp:0.45,atk:0.8,def:0.5333,spd:0.4286},
    "steelwind":{name:"Steelwind",stunResist:10,knockbackResist:10,hp:0.4737,atk:0.6,def:0.4,spd:0.4286},
    "stormhorn":{name:"Stormhorn",stunResist:20,knockbackResist:10,hp:0.5789,atk:0.4,def:0.4,spd:0.1429},
    "templar":{name:"Templar",stunResist:0,knockbackResist:20,hp:0.4737,atk:0.8,def:0.0733,spd:0.4286},
    "thunderclaw":{name:"Thunderclaw",stunResist:15,knockbackResist:20,hp:0.4211,atk:0.6,def:0.4,spd:0.4286},
    "voidfist":{name:"Voidfist",stunResist:10,knockbackResist:15,hp:0.5789,atk:0.6,def:0.2067,spd:0.4286}
  };
  const BREITE_ARCHETYPEN={
    "mage":{preferredClasses:["Mage","Tactician","Overseer","Templar"],disallowedClasses:["Sprinter"],preferredSubclasses:["Mage","Warlock","Cleric","Shaman","Strategist"],preferredPositiveTraits:["Disciplined","Cool","Resourceful","Motivated"],preferredNegativeTraits:["Obsessive","Paranoid"],identityKeywords:["mage","warlock","cleric","shaman","angel","succubus"],ziel:{hp:0,atk:-4,def:3.5,spd:0}},
    "beast":{preferredClasses:["Berserker","Tank","Charger","Warlord"],disallowedClasses:["Bard"],preferredSubclasses:["Beast","Creature","Behemoth","Hunter","Jungle"],preferredPositiveTraits:["Fearless","Healthy","Motivated","FiredUp"],preferredNegativeTraits:["Feisty","ColdBlooded"],identityKeywords:["beast","creature","behemoth","hunter","jungle"],ziel:{hp:8,atk:10,def:3,spd:0}},
    "rogue":{preferredClasses:["Rogue","Sprinter","Overseer"],disallowedClasses:["Tank"],preferredSubclasses:["Assassin","Scout","Trickster","Spec Ops","Ninja"],preferredPositiveTraits:["Flexible","Cool","Resourceful"],preferredNegativeTraits:["Devious","Mercenary"],identityKeywords:["rogue","assassin","ninja","scout","trickster","spec-ops"],ziel:{hp:-5,atk:0,def:0,spd:20}},
    "tank":{preferredClasses:["Tank","Templar","Warlord"],disallowedClasses:["Sprinter"],preferredSubclasses:["Guardian","Knight","Warrior","Behemoth","Controller"],preferredPositiveTraits:["Healthy","Loyal","Disciplined"],preferredNegativeTraits:["Obsessive","ColdBlooded"],identityKeywords:["tank","guardian","knight","behemoth","warrior"],ziel:{hp:10,atk:0,def:8,spd:-6}},
    "warrior":{preferredClasses:["Warlord","Berserker","Charger","Templar"],disallowedClasses:[],preferredSubclasses:["Warrior","Knight","Viking","Hunter","Guardian"],preferredPositiveTraits:["Fearless","Disciplined","Motivated"],preferredNegativeTraits:["Feisty","Obsessive"],identityKeywords:["warrior","knight","viking","hunter"],ziel:{hp:0,atk:8,def:3,spd:0}},
    "social_icon":{preferredClasses:["Bard","Hero","Overseer"],disallowedClasses:["Tank"],preferredSubclasses:["Ambassador","Hero","Royalty","Angel","Cleric"],preferredPositiveTraits:["Eloquent","FanFavorite","Caring","Altruistic","Loyal"],preferredNegativeTraits:["Diva","Scandalous","Egomaniac"],identityKeywords:["ambassador","hero","bard","royalty","angel"],ziel:{hp:0,atk:-2.5,def:0,spd:0}},
    "construct":{preferredClasses:["Tank","Overseer","Tactician"],disallowedClasses:["Bard"],preferredSubclasses:["Augmented","Bot","Engineer","Controller"],preferredPositiveTraits:["Disciplined","Resourceful","Cool"],preferredNegativeTraits:["ColdBlooded","Obsessive","Paranoid"],identityKeywords:["construct","augmented","bot","engineer","controller"],ziel:{hp:6,atk:0,def:8,spd:0}},
    "undead":{preferredClasses:["Mage","Overseer","Templar","Tank","Tactician"],disallowedClasses:["Bard","Sprinter"],preferredSubclasses:["Undead","Vampire","Wraith","Apparition","Warlock","Knight","Strategist"],preferredPositiveTraits:["ColdBlooded","Fearless","Loyal","Diligent","Motivated"],preferredNegativeTraits:["Obsessive","Paranoid","FaintHearted"],identityKeywords:["undead","vampire","wraith","apparition","warlock"],ziel:{hp:0,atk:0,def:7.5,spd:-4}},
    "nature":{preferredClasses:["Bard","Hero","Overseer","Templar"],disallowedClasses:[],preferredSubclasses:["Druid","Shaman","Jungle","Creature","Wayfarer"],preferredPositiveTraits:["Caring","Healthy","Altruistic","Flexible"],preferredNegativeTraits:["Timid","Obsessive"],identityKeywords:["druid","shaman","jungle","beast","creature"],ziel:{hp:0,atk:-2.5,def:2.5,spd:0}},
    "demon":{preferredClasses:["Badass","Mage","Overseer","Berserker"],disallowedClasses:[],preferredSubclasses:["Succubus","Prime Evil","Warlock","Fallen Angel","Maniac"],preferredPositiveTraits:["Fearless","FiredUp","Resourceful"],preferredNegativeTraits:["ColdBlooded","Scandalous","Renegade"],identityKeywords:["demon","succubus","prime-evil","warlock","fallen-angel"],ziel:{hp:0,atk:11,def:0,spd:0}},
    "angel":{preferredClasses:["Templar","Hero","Bard","Mage"],disallowedClasses:[],preferredSubclasses:["Angel","Fallen Angel","Cleric","God","Servant"],preferredPositiveTraits:["Altruistic","Caring","Loyal","Motivated","Disciplined"],preferredNegativeTraits:["Timid","FaintHearted"],identityKeywords:["angel","fallen-angel","cleric","god"],ziel:{hp:0,atk:-4,def:3.5,spd:0}},
    "pirate":{preferredClasses:["Rogue","Bard","Sprinter","Warlord"],disallowedClasses:[],preferredSubclasses:["Pirate","Swashbuckler","Rebel","Vigilante","Scout"],preferredPositiveTraits:["Flexible","FanFavorite","Cool","Resourceful"],preferredNegativeTraits:["Mercenary","Scandalous","Gambler"],identityKeywords:["pirate","swashbuckler","rebel","vigilante"],ziel:{hp:0,atk:0,def:-1,spd:6}},
    "ninja":{preferredClasses:["Rogue","Sprinter","Overseer"],disallowedClasses:["Tank"],preferredSubclasses:["Ninja","Assassin","Spec Ops","Scout","Trickster"],preferredPositiveTraits:["Disciplined","Flexible","Cool"],preferredNegativeTraits:["Devious","ColdBlooded"],identityKeywords:["ninja","assassin","spec-ops","shadow"],ziel:{hp:-6,atk:0,def:0,spd:20}},
    "mercenary":{preferredClasses:["Warlord","Charger","Rogue","Tank","Overseer"],disallowedClasses:[],preferredSubclasses:["Spec Ops","Rebel","Warrior","Hunter","Executioner"],preferredPositiveTraits:["Resourceful","Disciplined","Fearless"],preferredNegativeTraits:["Mercenary","Renegade","Gambler"],identityKeywords:["mercenary","rebel","spec-ops","warrior"],ziel:{hp:0,atk:6,def:0,spd:5}}
  };
  const UNTERKLASSE_ARCHETYPEN={
    "Warrior":["fighter","orc-warrior","barbarian","steelwind"],
    "Trickster":["rogue","conjurer","astralwing"],
    "Guardian":["blackguard","bullbreaker","frost-knight","matriarch"],
    "Beast":["thunderclaw","barbarian","reaver"],
    "Wayfarer":["monk","hunter","steelwind"],
    "Mage":["archmage","fire-mage","ice-mage","lightning-mage","conjurer"],
    "Destroyer":["reaver","barbarian","voidfist"],
    "Knight":["frost-knight","crusader","templar","blackguard"],
    "Isolated":["hunter","rogue","necromancer"],
    "Warlock":["necromancer","reaper-mage","conjurer"],
    "Assassin":["rogue","voidfist"],
    "Bot":["steelwind","fighter","crossbowman"],
    "Servant":["priest","matriarch","cleric"],
    "Ambassador":["priest","matriarch","templar"],
    "Undead":["necromancer","reaper-mage"],
    "Behemoth":["bullbreaker","barbarian","orc-warrior"],
    "Jungle":["hunter","thunderclaw","barbarian"],
    "Agent":["rogue","crossbowman","astralwing"],
    "Lord":["blackguard","crusader","templar"],
    "Swashbuckler":["rogue","spellblade","steelwind"],
    "Apparition":["reaper-mage","necromancer","astralwing"],
    "Vigilante":["rogue","steelwind","crusader"],
    "Maniac":["barbarian","reaver","voidfist"],
    "Hunter":["hunter","bowman","crossbowman"],
    "Royalty":["templar","crusader","matriarch"],
    "Rebel":["rogue","reaver","barbarian"],
    "Pet Master":["conjurer","necromancer","orc-shaman"],
    "Augmented":["steelwind","spellblade","voidfist"],
    "Druid":["orc-shaman","matriarch","priest"],
    "Wraith":["reaper-mage","necromancer"],
    "Shaman":["orc-shaman","priest","ember-priest"],
    "Spec Ops":["crossbowman","rogue","bowman"],
    "Angel":["templar","priest","cleric"],
    "Alchemist":["conjurer","ember-priest","archmage"],
    "Viking":["barbarian","orc-warrior","reaver"],
    "Amazoness":["bowman","lancer","hunter"],
    "Ninja":["rogue","voidfist","monk"],
    "Succubus":["reaper-mage","necromancer","astralwing"],
    "Cleric":["cleric","priest"],
    "Vampire":["reaper-mage","necromancer","rogue"],
    "Fallen Angel":["reaper-mage","blackguard","astralwing"],
    "Pirate":["rogue","crossbowman","steelwind"],
    "Healer":["priest","cleric","matriarch"],
    "Monk":["monk","voidfist","priest"],
    "Whore":["astralwing","reaper-mage"],
    "God":["templar","archmage","matriarch"],
    "Scout":["bowman","hunter","goblin-archer"],
    "Prime Evil":["necromancer","reaper-mage","voidfist"],
    "Controller":["lancer","ice-mage","conjurer","halberdier"],
    "Drainer":["reaper-mage","necromancer"],
    "Creature":["thunderclaw","barbarian","orc-warrior"],
    "Strategist":["halberdier","lancer","archmage"],
    "Executioner":["reaver","blackguard","voidfist"],
    "Engineer":["crossbowman","steelwind","conjurer"],
    "Aquatic":["stormhorn","ice-mage"],
    "Klasse":[]
  };
  const BILDBEFUNDE_ARCHETYPEN={
    "Cassandra":["bowman","hunter"],
    "Draco":["blackguard","crusader","frost-knight","halberdier"],
    "Krag'Zul":["bullbreaker","lightning-mage","conjurer"],
    "Rhyx'Tal":["bullbreaker","voidfist"],
    "Jorund":["matriarch"],
    "Seraph-11":["priest","cleric"],
    "Meira":["conjurer"],
    "Yaezakura":["fighter","orc-warrior","barbarian"],
    "Princess Pride":["templar","crusader","matriarch"],
    "Robofighter":["crossbowman"],
    "Orinex":["lightning-mage"],
    "Nightowl":["hunter","rogue"],
    "Calawynn":["astralwing","monk"],
    "Impulse":["steelwind","rogue","fighter"],
    "Alaric":["conjurer","ember-priest","archmage"],
    "Slither":["rogue","steelwind"],
    "Toasty":["rogue","steelwind","fighter","barbarian"],
    "Cardinal Richelieu":["conjurer","ember-priest","archmage","necromancer"],
    "Patience":["monk"],
    "Radegas der Braune":["monk"],
    "Pantina":["steelwind","thunderclaw"],
    "Xandrix":["archmage","astralwing","conjurer"],
    "Juggler":["conjurer","necromancer","rogue"],
    "Udalf":["archmage","fire-mage","ice-mage"],
    "Bruiser":["fighter","orc-warrior"],
    "Slugger":["barbarian","fighter","orc-warrior"],
    "Aerin":["rogue","conjurer"],
    "Dorothy":["monk","conjurer"],
    "Xelara":["priest"],
    "Inefinna":["matriarch","templar","crusader"],
    "Johanna":["matriarch","crusader","frost-knight"],
    "Gram":["bullbreaker"],
    "Lava Golem":["bullbreaker","monk","orc-warrior"],
    "Krolach":["bullbreaker","frost-knight","voidfist"],
    "Lulu":["orc-shaman","priest"],
    "King Arlen Morgolor":["crusader","matriarch","fighter"],
    "Lucky":["rogue","steelwind"],
    "Terradon":["bullbreaker"],
    "Clara":["ice-mage"],
    "Arachna":["necromancer","reaper-mage"],
    "Tavascron":["steelwind","bullbreaker","fighter"],
    "Catherine":["crusader"],
    "Breeze":["archmage"],
    "Wu Tang":["orc-shaman"],
    "Dyrth":["bullbreaker","matriarch"],
    "Pinkypie":["archmage"],
    "Jihanna":["rogue"],
    "Serena":["rogue","fighter"],
    "Nocture":["reaper-mage","necromancer"],
    "Drop Dead":["rogue"],
    "Nachtschatten":["rogue","voidfist"],
    "Erna Wellenlaut":["priest","cleric"],
    "Xerathis":["rogue"],
    "Alarm":["steelwind","bullbreaker"],
    "Aurora":["necromancer","reaper-mage"],
    "Elyon":["blackguard","crusader","templar"],
    "Vorrak":["bullbreaker","orc-warrior","voidfist"],
    "Lilly":["rogue"],
    "Elyssa Nightclaw":["rogue"],
    "Lava Golem":["bullbreaker"],
    "Inefinna":["priest"],
    "Lulu":["priest"],
    "Xelara":["priest"],
    "Ralazar the Balanced":["fighter"],
    "Byrnja":["reaper-mage","necromancer"],
    "Elara":["bowman","hunter"],
    "Aeon Flux":["steelwind","spellblade"],
    "Mindtamer":["conjurer"],
    "Tidesprinter":["barbarian"],
    "Greenkraut":["orc-shaman","bullbreaker"],
    "Tsubaki Cleaning":["orc-shaman"],
    "Othrama":["thunderclaw","barbarian"],
    "Butterfly":["hunter"],
    "Myrkos":["voidfist"],
    "Mavra":["orc-warrior","barbarian"],
    "Murky":["barbarian"],
    "Leviathan":["bullbreaker","thunderclaw"],
    "Node":["steelwind","rogue"],
    "Aegirion":["bullbreaker"],
    "Starflame":["archmage","conjurer"],
    "Starbound":["astralwing"],
    "Brightpaw":["thunderclaw","matriarch"],
    "Abysskraken":["barbarian","bullbreaker","thunderclaw"],
    "Kreischende Kogge":["reaper-mage","necromancer"],
    "Greybeard":["orc-shaman","barbarian"],
    "Tropfina":["priest","matriarch"],
    "Roddox Harthelm":["barbarian"],
    "Ironhoof":["barbarian","orc-warrior"],
    "Babuschinka":["conjurer","necromancer"],
    "Rok Kyl":["voidfist"],
    "Omniclops":["bullbreaker"],
    "Enforcer":["crusader","templar"],
    "Melody":["necromancer","reaper-mage"]
  };
  const STANDARD_ARCHETYP_ID="fighter";
  // >>> ENDE GENERIERT: kampf-archetyp-daten

  // AUFLOESUNG SELBST — Logik, keine Daten, deshalb von Hand geschrieben statt generiert
  // (mechanisch identisch zu lib/battle/combat-archetype-resolver.ts, s. Kommentar oben
  // an PLATZHALTER_ARCHETYP; scripts/pruefe-kampf-archetyp-abgleich.ts misst nach, dass
  // beide Fassungen fuer dieselben Spieler dasselbe liefern).
  //
  // SCHRITT 1 — welcher der 14 breiten Buckets (player-generator-archetypes.ts) passt am
  // besten zu Klasse+Unterklassen+Traits? Klasse in preferredClasses +3, in
  // disallowedClasses -6, je Unterklasse in preferredSubclasses +2, je Trait in
  // preferredPositiveTraits/preferredNegativeTraits +1, je Identitaets-Schluesselwort-
  // Treffer (Klasse ODER eine Unterklasse, normalisiert auf "klein-mit-bindestrich") +1,5.
  // Bleibt JEDER Bucket bei Score 0 (kein einziges Kriterium traf), gilt der explizite
  // Default "warrior" statt des ersten Objekt-Schluessels.
  const normKlasseFuerArchetyp=(s)=>String(s||"").trim().toLowerCase().replace(/\s+/g,"-");
  function bestimmeBreitenBucket(p){
    const klasse=p.c, subs=p.sub||[];
    const identitaeten=[normKlasseFuerArchetyp(klasse),...subs.map(normKlasseFuerArchetyp)];
    let bester=null,besterScore=-Infinity;
    for(const key in BREITE_ARCHETYPEN){
      const b=BREITE_ARCHETYPEN[key];
      let score=0;
      if(b.preferredClasses.includes(klasse))score+=3;
      if(b.disallowedClasses.includes(klasse))score-=6;
      for(const s of subs)if(b.preferredSubclasses.includes(s))score+=2;
      for(const t of (p.tp||[]))if(b.preferredPositiveTraits.includes(t))score+=1;
      for(const t of (p.tn||[]))if(b.preferredNegativeTraits.includes(t))score+=1;
      for(const kw of b.identityKeywords)if(identitaeten.includes(kw))score+=1.5;
      if(score>besterScore){besterScore=score;bester=key;}
    }
    return besterScore>0?bester:"warrior";
  }
  // SCHRITT 2 — Kandidatenmenge: Bildbefund (falls der Spielername vorliegt) ersetzt die
  // Vereinigung, sonst Vereinigung ueber alle Unterklassen (Reihenfolge stabil: erste
  // Unterklasse zuerst, keine Duplikate) — exakt `archetypenFuer()` aus
  // subclass-archetypes.ts, nur mit IDs statt Archetype-Objekten.
  function kandidatenArchetypIds(p){
    const bild=BILDBEFUNDE_ARCHETYPEN[p.n];
    if(bild)return bild;
    const gesehen=new Set(),raus=[];
    for(const s of (p.sub||[])){
      for(const id of (UNTERKLASSE_ARCHETYPEN[s]||[])){
        if(!gesehen.has(id)){gesehen.add(id);raus.push(id);}
      }
    }
    return raus;
  }
  // SCHRITT 3 — aus der Kandidatenmenge genau EINEN waehlen: hoechstes Skalarprodukt
  // zwischen dem normierten hp/atk/def/spd-Profil des Kandidaten und dem Zielvektor des
  // Buckets (`BREITE_ARCHETYPEN[bucket].ziel`). Ein einzelner Kandidat ist trivial, eine
  // leere Menge faellt auf STANDARD_ARCHETYP_ID zurueck (dokumentierter Default, s. dort).
  function kampfArchetypVon(p){
    const kandidaten=kandidatenArchetypIds(p);
    if(!kandidaten.length)return ARCHETYP_KAMPFWERTE[STANDARD_ARCHETYP_ID];
    if(kandidaten.length===1)return ARCHETYP_KAMPFWERTE[kandidaten[0]]||ARCHETYP_KAMPFWERTE[STANDARD_ARCHETYP_ID];
    const ziel=BREITE_ARCHETYPEN[bestimmeBreitenBucket(p)].ziel;
    let bester=null,besterScore=-Infinity;
    for(const id of kandidaten){
      const a=ARCHETYP_KAMPFWERTE[id];
      if(!a)continue;
      const score=a.hp*ziel.hp+a.atk*ziel.atk+a.def*ziel.def+a.spd*ziel.spd;
      if(score>besterScore){besterScore=score;bester=a;}
    }
    return bester||ARCHETYP_KAMPFWERTE[STANDARD_ARCHETYP_ID];
  }

  const KEYS=["LP","ANG","VER","TMP","AUS"];
  const LONG={LP:"Lebenspunkte",ANG:"Angriff",VER:"Verteidigung",TMP:"Tempo",AUS:"Ausdauer"};
  // JEDER BEFEHL HAT EINE EXAKT BESCHREIBBARE WIRKUNG. Der Tooltip unten ist ein
  // Versprechen — was dort steht, tut die Simulation, sonst darf es dort nicht stehen.
  const ORDERS=[
    ["mitlinie","Mit der Linie",
      "Rückt zusammen mit den eigenen Leuten vor und hält so viel Abstand zur Linie, wie sein Zusammenhalt vorgibt. Greift an, was in Reichweite kommt."],
    ["hinter","Hinter den Eigenen",
      "Bleibt hinter der vordersten eigenen Einheit und überquert diese Linie nie. Er darf seitlich ausweichen und nachrücken, verfolgt aber keinen Gegner über die Front hinaus. Steht er über 4,5 s ganz ohne Ziel da, oder sind auf einer Seite nur noch zwei übrig, fällt die Beschränkung und er greift an."],
    ["decken","Rücken decken",
      "Bleibt in der eigenen Hälfte. Greift nur an, wer die eigene Hälfte betritt — und läuft ihm dann entgegen. Ohne Eindringling hält er seine Position, aber nicht länger als 4,5 s: dann sucht er den Kampf. Sind auf einer Seite nur noch zwei übrig, fällt die Hälften-Beschränkung ganz."],
    ["flanke","Flanke",
      "Läuft an den Spielfeldrand und außen herum in die gegnerische Hälfte. Unterwegs wehrt er sich nur gegen Gegner in unmittelbarer Nähe. Angekommen greift er den an, der bis dahin am meisten angerichtet hat — nicht stur die hinterste Reihe."],
    ["verfolgen","Verfolgen",
      "Bleibt an seinem Ziel dran, quer über das ganze Feld. Ignoriert die Formation vollständig — er kehrt nicht zur Linie zurück."]
  ];
  // Gilt fuer JEDEN Befehl und steht deshalb in jedem Tooltip — sonst waere jeder
  // Tooltip an dieser Stelle unvollstaendig.
  const DURCHBRUCH=" Durchbruch: Wer sein Ziel über 3 s vor Augen hat und trotzdem nicht "+
    "herankommt, gilt als abgefangen — ab dann ignoriert er die Störer und die eigene Linie "+
    "und geht durch. Aufhalten lässt er sich nur noch, indem man ihn umbringt.";
  // Welchen Befehl jede Persoenlichkeit von sich aus waehlt.
  const PERSORD={bollwerk:"hinter",draufgaenger:"verfolgen",duellant:"mitlinie",
    schleicher:"flanke",beschuetzer:"decken",opportunist:"mitlinie"};
  const ORDTIP=Object.fromEntries(ORDERS.map(([v,l,t])=>[v,{l,t:t+DURCHBRUCH}]));
  // Persoenlichkeit setzt die Grundveranlagung. Der Befehl VERSCHIEBT sie, er ersetzt sie nicht.
  // form  = Formationstreue: wie nah bleibt er der eigenen Linie
  // opp   = Opportunismus:   wie bereitwillig wechselt er das Ziel
  // selb  = Selbsterhaltung: zieht er sich zurueck, wenn es eng wird
  const PERS={
    bollwerk:{l:"Bollwerk",form:85,opp:20,selb:35,ziel:"naechster"},
    draufgaenger:{l:"Draufgänger",form:20,opp:75,selb:5,ziel:"naechster"},
    duellant:{l:"Duellant",form:55,opp:30,selb:45,ziel:"gefaehrlichster"},
    schleicher:{l:"Schleicher",form:15,opp:55,selb:80,ziel:"hinten"},
    beschuetzer:{l:"Beschützer",form:75,opp:45,selb:50,ziel:"naechster"},
    opportunist:{l:"Opportunist",form:40,opp:90,selb:65,ziel:"schwaechster"}
  };
  // Der Befehl verschiebt die drei Werte. So bleibt die Persoenlichkeit spuerbar,
  // die Taktik aber wirksam — genau die Schichtung aus Eslabong.
  // DREI FUENFERSKALEN statt Zahlenschieber — die Eslabong-Struktur, und sie ist besser:
  // benannte Stufen kann man lesen, „Formationstreue 62" nicht.
  const HALTUNG=[["defensiv","Defensiv"],["vorsichtig","Vorsichtig"],["ausgewogen","Ausgewogen"],["offensiv","Offensiv"],["wild","Ungestüm"]];
  const ZUSAMMEN=[["eigen","Eigenmächtig"],["locker","Locker"],["ausgewogen","Ausgewogen"],["eng","Eng"],["dicht","Dicht"]];
  const BINDUNG=[["opportun","Opportunistisch"],["flexibel","Flexibel"],["ausgewogen","Ausgewogen"],["treu","Zielstrebig"],["unbeirrt","Unbeirrt"]];
  // ZIELPRIORITAET — uebersteuert die Neigung der Persoenlichkeit.
  // Welche Zielwahl jede Persoenlichkeit von sich aus trifft — das ist der Stern-Eintrag.
  //
  // CHRIS AM 13.09. ZUM LIVE-TDM: „die charaktere suchen sich anscheinend einen gegner und
  // hauen drauf aber es gibt gar nicht ne dynamik wo manche versuchen laut ihrem charakter
  // oder stil eher die backrow oder sonstwas standardmaessig zu attacken."
  //
  // Er hat recht, und diese Tabelle war der Grund. DREI der sechs Archetypen standen auf
  // "naechster" — bollwerk, draufgaenger UND beschuetzer. "naechster" ist aber gar keine
  // Neigung, sondern die Abwesenheit einer: rein geometrisch, ohne jeden Bezug zur Reihe,
  // zur Rolle oder zum Charakter. Von sechs Persoenlichkeiten hatte damit genau EINE
  // (schleicher) ueberhaupt eine Stellungsabsicht — und die war ausgerechnet in Mini-DM ein
  // stiller Leerlauf (s. hintersteReihe weiter unten). Wer keinen Schleicher im Kader hatte,
  // sah im ganzen Kampf niemanden, der etwas anderes versuchte als den naechsten Koerper.
  //
  // ZWEI der drei bleiben unveraendert, und zwar begruendet:
  //   duellant -> "bedrohung" und opportunist -> "schwach" sind echte, eingemessene
  //   Neigungen und werden hier NICHT verwaessert.
  //   bollwerk -> "naechster" bleibt ebenfalls: das Bollwerk IST der Schirm, "nimm, was auf
  //   dich zukommt" ist fuer ihn eine Charakterisierung und kein Platzhalter.
  // Die beiden anderen bekommen je eine eigene, STELLUNGSBEZOGENE Neigung (s. ZIELE):
  //   draufgaenger -> "speer"   (die Spitze der gegnerischen Formation aufbrechen)
  //   beschuetzer  -> "schild"  (den wegschlagen, der an den eigenen Leuten haengt)
  // Fuenf verschiedene Neigungen auf sechs Archetypen, DREI davon lesen die Aufstellung
  // (speer/hinten/schild) statt nur den Abstand.
  //
  // NICHT der Weg, den `docs/design/arena-mini-dm-tdm-battlefield-rollout-plan.md`
  // Abschnitt 4.1 als "Option A" empfiehlt (alle drei "naechster" auf "bedrohung"). Der
  // Plan ist aelter als Chris' Meldung und beantwortet eine ANDERE Frage — er sucht den
  // staerksten rho-Hebel, Chris verlangt sichtbare VIELFALT. Option A haette vier von sechs
  // Archetypen auf dieselbe Neigung gelegt und damit genau die Gleichfoermigkeit vergroessert,
  // die er beanstandet; der Plan benennt diesen Nachteil selbst ("Fokusfeuer [...] wird zum
  // Normalfall, nicht mehr zur Ausnahme"). Option C desselben Abschnitts — "Reihe/Formation
  // bleibt der Skill-Kanal" — ist dagegen genau das, was der zweite Teil dieser Aenderung
  // umsetzt (s. reihenAnker weiter unten).
  const PERSZIEL={bollwerk:"naechster",draufgaenger:"speer",duellant:"bedrohung",
    schleicher:"hinten",beschuetzer:"schild",opportunist:"schwach"};
  const ZIELE=[
    ["bedrohung","Größte Bedrohung","Greift den Gegner mit dem höchsten Angriffswert an, egal wie weit er entfernt ist."],
    ["schwach","Angeschlagensten","Greift den Gegner mit den wenigsten verbleibenden Lebenspunkten an — Fokusfeuer, um ihn schnell auszuschalten."],
    ["naechster","Nächsten","Greift immer den nächststehenden Gegner an. Läuft niemandem hinterher."],
    ["hinten","Hintere Reihe","Sucht sich ein Ziel in der hintersten besetzten gegnerischen Reihe. Steht der Gegner nur noch in einer Reihe, gilt wieder die natürliche Neigung."],
    ["speer","Spitze aufbrechen","Greift den Gegner an, der am weitesten vorgerückt ist — die Spitze der gegnerischen Formation. Mehrere mit diesem Ziel bündeln sich auf denselben Vorstoß, statt sich auf je einen Nachbarn zu verteilen."],
    ["schild","Kameraden freischlagen","Greift nicht den an, der IHM am nächsten steht, sondern den, der einem seiner Leute am nächsten steht. Er räumt den weg, der an der eigenen Linie hängt."],
    ["heiler","Heiler zuerst","Greift bevorzugt gegnerische Heiler an. Steht keiner im Feld, gilt wieder die natürliche Neigung."]
  ];
  const ZIELTIP=Object.fromEntries(ZIELE.map(([v,l,t])=>[v,{l,t}]));
  // Wer heilt: die Unterklasse entscheidet. Alle vier gibt es im Spielstand bereits
  // (Cleric 68, Healer 59, Shaman 93, Druid 101).

  const HEILER=new Set(["Cleric","Healer","Shaman","Druid"]);
  const istHeilerAlt=(p)=>(p.sub||[]).some(x=>HEILER.has(x));

  // ARENA-KERN, SCHRITT P2 (13.12., docs/design/tdm-benchmark-bau-13-12.md): ROLLE und WAFFE je Figur als FESTE FELDER statt Raten.
  // Fuenf Rollen (nahkampf, fernkampf, magie, heiler, assassine) und eine Waffe stehen je Spielername in data/generated/kampfrollen.json
  // (Bildsichtung, von Chris korrigierbar) und werden von scripts/generiere-kampfrollen.mjs als Nachschlagetabelle KAMPFROLLEN erzeugt.
  // KEIN neues Feld am Spielerobjekt (Fingerabdruck und Eingabe-Hash hashen die Spieler); die Tabelle ist modulweit.
  // Zugriffe: kampfRolle(p), kampfWaffe(p), istHeiler(p). Unter dem Stempel "alt" (Umschlag arenaKern, Messhebel __arena.arenaKern) und fuer Figuren
  // ohne Eintrag gilt das alte Raten bit-gleich: Heiler = Unterklasse Cleric/Healer/Shaman/Druid, Fernkampf = p.fern, sonst Nahkampf, Waffe unbekannt (null).
  // Hinweis TDZ: arenaKernAktiv() liegt in 82-02 (spaeter); hier eine eigene Abfrage, damit ein Aufruf vor 82-02 nicht ueber ein noch nicht
  // angelegtes `let` stolpert. Der Messhebel von 82-02 ruft arenaKernRollenHebel() mit auf.
  // MISCHROLLEN (Chris, 13.12.): die TAGS (Unterklassen Cleric/Healer/Shaman/Druid) geben die HEILUNG, das BILD (Rolle und Waffe aus der Datei) die KAMPFART.
  // Ein Paladin ist Nahkampf mit Heilung, ein Priester reiner Heiler. istHeiler(p) = kannHeilen und liest nur die Tags: die Wertung ist unveraendert
  // (kein Heilerkreis-Schalter mehr). kampfRolle(p) bleibt die Kampfart nach Bild (steht in der Datei, bei einem reinen Heiler "heiler").
  // Ausnahme Medibull: Bild Heiler, aber ohne Tag, heilt im Kampf nicht (Liste "heilerOhneTag" in der Datei).
  // <<< GENERIERT: kampfrollen — nicht von Hand ändern
  // Erzeugt von scripts/generiere-kampfrollen.mjs aus data/generated/kampfrollen.json (Rolle, Waffe je Spielername).
  // Wer hier etwas von Hand ändert, verliert es beim nächsten Lauf; Korrekturen gehören in die JSON-Datei.
  const KAMPFROLLEN={
    "A'Kalya":["magie","zauber"],
    "Abe Lincoln":["nahkampf","axt"],
    "Abu-T":["nahkampf","faeuste"],
    "Abyssalfin":["nahkampf","klauen"],
    "Abysskraken":["nahkampf","klauen"],
    "Adam Tricky":["assassine","dolch"],
    "Aegirion":["fernkampf","kanone"],
    "Aelindra":["heiler","zauber"],
    "Aeloria":["heiler","stab"],
    "Aeon Flux":["assassine","schwert"],
    "Aerius Marrel":["nahkampf","faeuste"],
    "Afro":["nahkampf","dolch"],
    "Akali":["assassine","dolch"],
    "Akame Quicktooth":["assassine","schwert"],
    "Alara Silverlight":["heiler","stab"],
    "Alarm":["magie","zauber"],
    "Alastor":["assassine","klauen"],
    "Alyssa":["nahkampf","schwert"],
    "Amalyth":["magie","instrument"],
    "Amarie":["nahkampf","speer"],
    "Amber":["nahkampf","schwert"],
    "Amoreus":["heiler","zauber"],
    "Ampelato":["nahkampf","faeuste"],
    "Andromeda":["magie","zauber"],
    "Angrod":["fernkampf","schusswaffe"],
    "Anub'Ra":["magie","stab"],
    "Apex":["nahkampf","axt"],
    "Aqualina Bubbles":["nahkampf","faeuste"],
    "Aquamarino":["assassine","dolch"],
    "Aquilla":["nahkampf","klauen"],
    "Arabelle Stormtide":["nahkampf","schwert"],
    "Arachna":["magie","zauber"],
    "Armored Wraith":["nahkampf","axt"],
    "Arun Shimmermore":["magie","zauber"],
    "Asera":["heiler","zauber"],
    "Ash":["nahkampf","faeuste"],
    "Ashanti":["fernkampf","bogen"],
    "Asher Caligo":["nahkampf","klauen"],
    "Atchu":["magie","zauber"],
    "Aurelian the Blinded":["heiler","zauber"],
    "Aurora":["magie","zauber"],
    "Auza":["magie","stab"],
    "Avatar of Slaughter":["nahkampf","schwert"],
    "Avilia":["nahkampf","axt"],
    "Azuris":["nahkampf","speer"],
    "Babuschinka":["magie","zauber"],
    "Balrik":["heiler","zauber"],
    "Bana":["nahkampf","faeuste"],
    "Barkwing":["nahkampf","klauen"],
    "Bastian":["nahkampf","schild"],
    "Bearington":["nahkampf","keule"],
    "Becky":["nahkampf","schwert"],
    "Belandria":["magie","zauber"],
    "Belinda":["heiler","stab"],
    "Berzerk":["nahkampf","axt"],
    "Biteback":["nahkampf","faeuste"],
    "Bjorn":["nahkampf","axt"],
    "Black Death":["nahkampf","sense"],
    "Black Knight":["nahkampf","schwert"],
    "Blacksmith":["nahkampf","hammer"],
    "Bladefin":["fernkampf","schusswaffe"],
    "Bladewalker":["assassine","dolch"],
    "Bladewarden":["nahkampf","schwert"],
    "Bloater":["nahkampf","faeuste"],
    "Blood Cook Brutta":["nahkampf","axt"],
    "Blorgh":["nahkampf","hammer"],
    "Bluschel":["magie","zauber"],
    "Bollum":["nahkampf","faeuste"],
    "Bombblitzer":["nahkampf","faeuste"],
    "Bond":["fernkampf","schusswaffe"],
    "Bone":["nahkampf","schwert"],
    "Bonethrone":["magie","zauber"],
    "Bongo Skydrop":["nahkampf","faeuste"],
    "Bovarox":["nahkampf","faeuste"],
    "Brainvenom":["magie","zauber"],
    "Breeze":["magie","zauber"],
    "Brightpaw":["nahkampf","klauen"],
    "Brimlina":["magie","stab"],
    "Brinefang":["nahkampf","klauen"],
    "Brobot":["assassine","klauen"],
    "Brontar":["nahkampf","faeuste"],
    "Bronzebrow":["nahkampf","faeuste"],
    "Brother Kokonutt":["fernkampf","kanone"],
    "Broxingar":["nahkampf","hammer"],
    "Brujo Oso":["magie","zauber"],
    "Brunhilde":["nahkampf","axt"],
    "Bubblegrim":["assassine","peitsche"],
    "Bumblecrank":["nahkampf","faeuste"],
    "Burster":["nahkampf","klauen"],
    "Butcher":["assassine","schwert"],
    "Buttercup":["nahkampf","klauen"],
    "Butterfly":["nahkampf","klauen"],
    "Byrd":["nahkampf","keule"],
    "Byrnja":["assassine","dolch"],
    "Cadrael":["heiler","stab"],
    "Calawynn":["magie","zauber"],
    "Caldor":["nahkampf","schwert"],
    "Calista":["nahkampf","schwert"],
    "Callistra":["magie","zauber"],
    "Camille":["fernkampf","bogen"],
    "Cardinal Richelieu":["magie","zauber"],
    "Cassandra":["fernkampf","bogen"],
    "Cassian":["nahkampf","faeuste"],
    "Catherine":["nahkampf","hammer"],
    "Celebrimbor":["magie","stab"],
    "Cerberus":["nahkampf","klauen"],
    "Cerenna Garstochter":["nahkampf","keule"],
    "Chain":["assassine","peitsche"],
    "Chana":["nahkampf","speer"],
    "Chandra":["magie","zauber"],
    "Charity":["magie","zauber"],
    "Chonk Seraph":["nahkampf","schwert"],
    "Chou":["nahkampf","keule"],
    "Chronenhirte":["heiler","stab"],
    "Chyros":["nahkampf","klauen"],
    "Ciacia":["nahkampf","klauen"],
    "Cinderbound Pentinent":["nahkampf","faeuste"],
    "Circe":["assassine","klauen"],
    "Ciri Eisblatt":["assassine","schwert"],
    "Clankette":["nahkampf","klauen"],
    "Clara":["magie","zauber"],
    "Cogfina Skyforge":["nahkampf","klauen"],
    "Colonys Sting":["fernkampf","kanone"],
    "Columbra & Dovian":["nahkampf","klauen"],
    "Com Clarksson":["nahkampf","speer"],
    "Conan":["magie","zauber"],
    "Concrypto":["nahkampf","speer"],
    "Coral":["nahkampf","klauen"],
    "Coralville":["nahkampf","faeuste"],
    "Corsair":["magie","zauber"],
    "Corven":["fernkampf","schusswaffe"],
    "Corvus":["magie","zauber"],
    "Countess Flint":["nahkampf","schwert"],
    "Cpt Desert":["fernkampf","schusswaffe"],
    "Crucible Warden":["nahkampf","faeuste"],
    "Crumbsage":["magie","zauber"],
    "Curtis":["nahkampf","faeuste"],
    "Cyra":["fernkampf","schusswaffe"],
    "Cyrn":["nahkampf","speer"],
    "Cyrven":["fernkampf","kanone"],
    "D'Artagnon":["nahkampf","schwert"],
    "Dalinya":["nahkampf","faeuste"],
    "Danada":["magie","stab"],
    "Dark Cloud":["nahkampf","schwert"],
    "Darkblade":["assassine","dolch"],
    "Darkbow":["fernkampf","bogen"],
    "Darkfish":["magie","zauber"],
    "Darkray":["magie","zauber"],
    "Darrag Battlebender":["nahkampf","schwert"],
    "Dawnwhisper":["heiler","zauber"],
    "Deadface":["assassine","schwert"],
    "Delamare":["magie","zauber"],
    "Demiora":["nahkampf","speer"],
    "Demonicon":["nahkampf","klauen"],
    "Desiree":["nahkampf","faeuste"],
    "Devastator":["nahkampf","schwert"],
    "Devi":["nahkampf","faeuste"],
    "Devlish":["magie","stab"],
    "Diana":["fernkampf","bogen"],
    "Die Liebenden":["nahkampf","faeuste"],
    "Don Micelio Valens":["magie","zauber"],
    "Dorothy":["magie","zauber"],
    "Dorya":["nahkampf","faeuste"],
    "Dr Ironmind":["heiler","zauber"],
    "Draco":["nahkampf","axt"],
    "Drash":["nahkampf","sense"],
    "Dreadknight":["magie","zauber"],
    "Dreamsmash":["magie","stab"],
    "Drift Marrow":["nahkampf","klauen"],
    "Dromekar":["fernkampf","kanone"],
    "Drop Dead":["assassine","dolch"],
    "Duskwhisper":["magie","zauber"],
    "Dutchess Vayne":["assassine","dolch"],
    "Dyrth":["nahkampf","klauen"],
    "Earthshaper":["heiler","zauber"],
    "Eclipsera":["fernkampf","bogen"],
    "Eike":["magie","stab"],
    "Eiravelle":["nahkampf","speer"],
    "Eisenherz":["nahkampf","hammer"],
    "Elaine":["magie","zauber"],
    "Elara":["fernkampf","bogen"],
    "Elda":["heiler","zauber"],
    "Eldara":["magie","zauber"],
    "Eldwyn":["heiler","stab"],
    "Elea Cinnamora":["heiler","zauber"],
    "Elum Kaa":["heiler","zauber"],
    "Elyndra":["magie","zauber"],
    "Elyon":["nahkampf","schwert"],
    "Elyssa Nightclaw":["assassine","dolch"],
    "Elythra":["magie","stab"],
    "Elyu":["magie","zauber"],
    "Ember Callahan":["magie","instrument"],
    "Emilia":["magie","zauber"],
    "Emissary Corwan":["magie","zauber"],
    "Emphi":["magie","stab"],
    "Enforcer":["nahkampf","hammer"],
    "Enoma":["nahkampf","schwert"],
    "Eorialia":["magie","zauber"],
    "Eradicator":["nahkampf","schwert"],
    "Eremal":["magie","stab"],
    "Erna Wellenlaut":["magie","instrument"],
    "Eternia":["nahkampf","schwert"],
    "Etherealmind":["magie","stab"],
    "ETPPC":["fernkampf","schusswaffe"],
    "Etwas M":["magie","zauber"],
    "Evolve":["assassine","klauen"],
    "Executioner":["nahkampf","axt"],
    "Exsukkator":["nahkampf","klauen"],
    "Eylgrin":["magie","zauber"],
    "Facecloak":["nahkampf","schwert"],
    "Faith":["heiler","stab"],
    "Falcon":["nahkampf","klauen"],
    "Fallen Angel":["nahkampf","schwert"],
    "Familie Flauschwinge":["assassine","klauen"],
    "Father Slurpentine":["heiler","zauber"],
    "Ferramina":["magie","zauber"],
    "Flamira":["magie","zauber"],
    "Flarewing":["nahkampf","klauen"],
    "Flayed Star Reaver":["assassine","dolch"],
    "Flimmera":["magie","zauber"],
    "Floodspirit":["magie","speer"],
    "Floralis":["nahkampf","faeuste"],
    "Fog":["nahkampf","klauen"],
    "Fox":["nahkampf","schwert"],
    "Frayja Accounting":["magie","zauber"],
    "Freyla":["magie","stab"],
    "Frosthoof":["magie","stab"],
    "Frostseer":["heiler","zauber"],
    "Frosttitan":["nahkampf","faeuste"],
    "Fungor":["magie","zauber"],
    "Furomar":["nahkampf","speer"],
    "Fyrin":["heiler","zauber"],
    "Fyrn":["nahkampf","klauen"],
    "Galactus":["nahkampf","klauen"],
    "Gallahad":["nahkampf","axt"],
    "Garnis Brinemaw":["nahkampf","klauen"],
    "Gary the Keeper":["nahkampf","schwert"],
    "General Maneketh":["nahkampf","schwert"],
    "Genta":["nahkampf","faeuste"],
    "Gideon":["nahkampf","faeuste"],
    "Glibbera Onboarding":["magie","zauber"],
    "Glockenfresser":["nahkampf","faeuste"],
    "Glorpix":["nahkampf","faeuste"],
    "Goddess of RNG":["magie","stab"],
    "Goldweaver":["magie","zauber"],
    "Gralakar":["nahkampf","klauen"],
    "Gram":["nahkampf","axt"],
    "Gravemind Atoll":["magie","zauber"],
    "Greenkraut":["nahkampf","faeuste"],
    "Greybeard":["heiler","stab"],
    "Grieving Colossus":["nahkampf","faeuste"],
    "Grimborg":["nahkampf","schwert"],
    "Grimchoc":["nahkampf","klauen"],
    "Grimflora":["nahkampf","klauen"],
    "Grizz":["nahkampf","faeuste"],
    "Grok'Na":["nahkampf","klauen"],
    "Grokka":["nahkampf","axt"],
    "Grommok One-Eye":["nahkampf","faeuste"],
    "Grondak":["nahkampf","klauen"],
    "Gronkslime":["nahkampf","faeuste"],
    "Grossmutter Igid":["nahkampf","faeuste"],
    "Grumpp":["nahkampf","klauen"],
    "Grunak Crumbhand":["nahkampf","keule"],
    "Guardian Nurukan":["nahkampf","speer"],
    "Gunther":["nahkampf","axt"],
    "Haekazura":["nahkampf","schwert"],
    "Haki":["nahkampf","schwert"],
    "Haldor":["nahkampf","faeuste"],
    "Hammertime":["nahkampf","hammer"],
    "Harbinger":["fernkampf","schusswaffe"],
    "Hargorin Todbringer":["nahkampf","schwert"],
    "Harold":["nahkampf","faeuste"],
    "Hartmut":["nahkampf","faeuste"],
    "Hegrun":["heiler","zauber"],
    "Hellraiser":["magie","zauber"],
    "Hellvoice":["magie","instrument"],
    "Hereticus":["nahkampf","keule"],
    "Hippo":["nahkampf","faeuste"],
    "Hisihida":["heiler","stab"],
    "Hitomi":["magie","stab"],
    "Hollow":["nahkampf","faeuste"],
    "Hollowmind":["magie","dolch"],
    "Hollowmonk":["magie","zauber"],
    "Holly":["assassine","schwert"],
    "Holzfaust":["nahkampf","faeuste"],
    "Hoptimus":["nahkampf","klauen"],
    "Horst Schlurff":["nahkampf","faeuste"],
    "Horst Wilhelm":["nahkampf","faeuste"],
    "Houndmaster Riaje":["magie","zauber"],
    "Hulk":["nahkampf","faeuste"],
    "Humility":["heiler","zauber"],
    "Hydra":["nahkampf","klauen"],
    "Hyeliaze":["heiler","zauber"],
    "Hyperion":["magie","zauber"],
    "Ieloma":["nahkampf","speer"],
    "Illyra Fay":["magie","zauber"],
    "Impulse":["assassine","schwert"],
    "Inefinna":["nahkampf","schwert"],
    "Inge":["heiler","zauber"],
    "Ink":["assassine","klauen"],
    "Ione the Unbreakable":["nahkampf","schwert"],
    "Iron Warlord":["nahkampf","faeuste"],
    "Ironclaw":["nahkampf","klauen"],
    "Ironhoof":["nahkampf","axt"],
    "Ironstride":["nahkampf","faeuste"],
    "Ishtui":["magie","zauber"],
    "Iska":["magie","zauber"],
    "Issyria":["magie","zauber"],
    "Isuzu":["heiler","stab"],
    "Italo-Delta":["nahkampf","faeuste"],
    "Ithuriel":["assassine","schwert"],
    "Ivera":["nahkampf","schwert"],
    "JACK-BOT":["nahkampf","faeuste"],
    "Jara":["nahkampf","schwert"],
    "Jeraziah":["nahkampf","schwert"],
    "Jhin Fate":["nahkampf","dolch"],
    "Jihanna":["assassine","dolch"],
    "Johanna":["nahkampf","hammer"],
    "Johnny Smoke":["nahkampf","faeuste"],
    "Jolia Noireclair":["assassine","schwert"],
    "Jorund":["magie","stab"],
    "Jump & Slash":["assassine","dolch"],
    "Kael Rex":["nahkampf","schwert"],
    "Kaelith":["nahkampf","faeuste"],
    "Kaelthra":["nahkampf","klauen"],
    "Kaijo Murane":["assassine","dolch"],
    "Kappa Waterboard":["nahkampf","keule"],
    "Kardenbelak":["nahkampf","klauen"],
    "Kati":["assassine","dolch"],
    "Katniss":["magie","zauber"],
    "Kaya":["magie","zauber"],
    "Kebet":["nahkampf","faeuste"],
    "Keg":["nahkampf","faeuste"],
    "Kelektros":["magie","zauber"],
    "Kento":["assassine","schwert"],
    "Kerrilandra":["nahkampf","schwert"],
    "Kesselkind":["nahkampf","klauen"],
    "Killian":["nahkampf","schwert"],
    "King Aethar":["magie","zauber"],
    "King Arlen Morgolor":["nahkampf","schwert"],
    "King Garawall":["nahkampf","schwert"],
    "King Gorak":["nahkampf","klauen"],
    "King Leoric":["magie","stab"],
    "Kirin":["nahkampf","klauen"],
    "Kiti":["assassine","dolch"],
    "Kloeschen":["nahkampf","faeuste"],
    "Knisterl":["magie","zauber"],
    "Knochenrichter":["magie","stab"],
    "Knoedelsohn":["nahkampf","klauen"],
    "Knorpsel":["nahkampf","keule"],
    "Kogoro Mori":["nahkampf","faeuste"],
    "Kols":["magie","stab"],
    "Kora":["nahkampf","hammer"],
    "Korgo Velvetmane":["nahkampf","faeuste"],
    "Krag'Zul":["nahkampf","faeuste"],
    "Kraken":["nahkampf","klauen"],
    "Kranoth":["nahkampf","klauen"],
    "Kreischende Kogge":["fernkampf","kanone"],
    "Krissy":["heiler","stab"],
    "Krolach":["nahkampf","faeuste"],
    "Krosis":["magie","stab"],
    "Kush'Mora":["nahkampf","faeuste"],
    "Kyori":["nahkampf","schwert"],
    "Lady Mournvale":["magie","zauber"],
    "Lady Owen":["magie","zauber"],
    "Lady Syrla":["assassine","dolch"],
    "Lady Yueqin":["heiler","stab"],
    "Lakshmi Ekelmann":["nahkampf","faeuste"],
    "Lamayan":["nahkampf","speer"],
    "Lava Golem":["nahkampf","faeuste"],
    "Lawuth":["nahkampf","klauen"],
    "Lazkul":["nahkampf","klauen"],
    "Leif Eriksson":["nahkampf","axt"],
    "Leira":["heiler","zauber"],
    "Leroy the Gunner":["fernkampf","schusswaffe"],
    "Leviathan":["nahkampf","klauen"],
    "Lhyor":["assassine","schwert"],
    "Lightning":["nahkampf","faeuste"],
    "Lili":["magie","zauber"],
    "Lilithara":["magie","zauber"],
    "Lilly":["assassine","dolch"],
    "Liluth":["magie","zauber"],
    "Lionel":["nahkampf","keule"],
    "Lionfrog":["nahkampf","faeuste"],
    "Liora Somnia":["heiler","zauber"],
    "Lithara":["magie","zauber"],
    "Lizard":["nahkampf","keule"],
    "Loli":["magie","instrument"],
    "Lord Amaranth":["nahkampf","faeuste"],
    "Lord Gildnor":["nahkampf","schwert"],
    "Lord of Darkness":["magie","zauber"],
    "Lord Zedd":["nahkampf","schwert"],
    "Lorelei Lorafir":["assassine","dolch"],
    "Lucien Valecroft":["nahkampf","schwert"],
    "Lucien Vellmoor":["nahkampf","faeuste"],
    "Lucky":["assassine","dolch"],
    "Lucy":["nahkampf","speer"],
    "Lulu":["heiler","zauber"],
    "Luluria":["magie","zauber"],
    "Lumen Serene":["heiler","zauber"],
    "Lunaro":["magie","zauber"],
    "Lurker":["nahkampf","klauen"],
    "Lynara":["magie","zauber"],
    "Lys Puppenkopf":["magie","zauber"],
    "Lyselith":["nahkampf","schwert"],
    "Madcat":["fernkampf","kanone"],
    "Madora":["magie","zauber"],
    "Magmus":["nahkampf","faeuste"],
    "Malagor":["magie","zauber"],
    "Marenna":["heiler","zauber"],
    "Maribel":["nahkampf","faeuste"],
    "Marin Solis":["magie","zauber"],
    "Maru":["nahkampf","faeuste"],
    "Mary Estelle Wren":["heiler","zauber"],
    "Marzipella":["magie","zauber"],
    "Matcha":["heiler","stab"],
    "Maura":["magie","zauber"],
    "Mavra":["nahkampf","axt"],
    "Mawroot Titan":["nahkampf","klauen"],
    "Medibull":["heiler","faeuste"],
    "Melody":["magie","instrument"],
    "Mentorax":["magie","zauber"],
    "Mephisto":["nahkampf","faeuste"],
    "Messiah":["nahkampf","schwert"],
    "Mhu'Thak":["nahkampf","dolch"],
    "Mictone":["fernkampf","bogen"],
    "Midas":["magie","zauber"],
    "Midorina":["heiler","zauber"],
    "Migraya":["magie","zauber"],
    "Milena Purchase":["nahkampf","faeuste"],
    "Mina Pumpkinveil":["heiler","zauber"],
    "Mindflayer":["magie","zauber"],
    "Mindtamer":["magie","zauber"],
    "Minion Master":["nahkampf","keule"],
    "MIRA-K4":["nahkampf","keule"],
    "Mirrojor":["assassine","klauen"],
    "Mokra":["nahkampf","klauen"],
    "Moleman":["nahkampf","faeuste"],
    "Mongrel":["heiler","zauber"],
    "Monk Ambra":["heiler","zauber"],
    "Monochrome":["nahkampf","klauen"],
    "Moonscourge":["nahkampf","axt"],
    "Moonveil":["magie","stab"],
    "Mora Schleck":["nahkampf","faeuste"],
    "Morb":["nahkampf","faeuste"],
    "Moro":["nahkampf","klauen"],
    "Morphobrick":["nahkampf","faeuste"],
    "Mortadello":["nahkampf","sense"],
    "Mortivane":["magie","zauber"],
    "Morvak":["nahkampf","faeuste"],
    "Moses":["magie","stab"],
    "Mossbound":["magie","stab"],
    "Muradin":["nahkampf","schwert"],
    "Muria Sisters":["magie","zauber"],
    "Murky":["nahkampf","faeuste"],
    "Mushu":["nahkampf","klauen"],
    "Myrkos":["nahkampf","keule"],
    "Myrth":["nahkampf","faeuste"],
    "Myth":["magie","zauber"],
    "Nachtschatten":["assassine","dolch"],
    "Nahli-Ke":["nahkampf","faeuste"],
    "Nebelkind":["magie","zauber"],
    "Nebrauk":["nahkampf","klauen"],
    "Necromancer":["magie","zauber"],
    "Necrophos":["nahkampf","schwert"],
    "Neera":["heiler","zauber"],
    "Nefar Safety":["magie","zauber"],
    "Nefruet Pixelwick":["nahkampf","faeuste"],
    "Nekara":["magie","instrument"],
    "Nekira":["assassine","klauen"],
    "Nelchael":["magie","zauber"],
    "Nemenlirea":["assassine","klauen"],
    "Nemo":["nahkampf","klauen"],
    "Nessara":["nahkampf","faeuste"],
    "Nestinats":["nahkampf","klauen"],
    "Nevermore":["magie","zauber"],
    "Neyrissa":["nahkampf","schwert"],
    "Nezhet":["magie","stab"],
    "Nhyra-Vel":["magie","zauber"],
    "Nightshade":["nahkampf","klauen"],
    "Nimri":["magie","zauber"],
    "Nimril":["heiler","zauber"],
    "Nobunaga":["nahkampf","schwert"],
    "Nocture":["magie","zauber"],
    "Node":["nahkampf","faeuste"],
    "Noface":["assassine","klauen"],
    "Nrogor":["nahkampf","keule"],
    "Nukka":["fernkampf","kanone"],
    "Nula":["magie","zauber"],
    "Nunva Skyclaw":["heiler","zauber"],
    "Nyrell Winterfang":["fernkampf","bogen"],
    "Nyrven":["heiler","zauber"],
    "Nytharos":["nahkampf","klauen"],
    "Nyxiel":["magie","zauber"],
    "Nyxor":["magie","zauber"],
    "Odr":["nahkampf","schwert"],
    "Officer Jenny":["nahkampf","faeuste"],
    "Ogbor":["nahkampf","faeuste"],
    "Olivia":["nahkampf","schwert"],
    "Omniclops":["nahkampf","faeuste"],
    "Orakelpfropf":["nahkampf","klauen"],
    "Oras Saftblut":["nahkampf","schwert"],
    "Orichalcos":["magie","zauber"],
    "Orkessa Glamcrusher":["nahkampf","faeuste"],
    "Orun Hale":["magie","zauber"],
    "Othrama":["assassine","klauen"],
    "Pandemonium":["magie","zauber"],
    "Panzerblitz":["nahkampf","klauen"],
    "Pestilence":["nahkampf","faeuste"],
    "Peter Poison":["magie","zauber"],
    "Petra Brezelstein":["nahkampf","faeuste"],
    "Pha'tul":["nahkampf","schwert"],
    "Phantomblade":["assassine","dolch"],
    "Phoebe":["nahkampf","schwert"],
    "Phoenix":["nahkampf","klauen"],
    "Phyriel":["nahkampf","faeuste"],
    "Pialina":["assassine","dolch"],
    "Pinkypie":["magie","zauber"],
    "Pitchblack":["magie","zauber"],
    "PIX-E":["nahkampf","faeuste"],
    "PixiKat":["assassine","klauen"],
    "Prince Ravel":["magie","stab"],
    "Prinz Faelyn":["magie","zauber"],
    "Prinz Morven":["magie","zauber"],
    "Prinzessin Valeria":["heiler","stab"],
    "Professor Paranoix":["magie","zauber"],
    "Prototype":["nahkampf","faeuste"],
    "Puschelix":["nahkampf","klauen"],
    "Pvt Smith":["fernkampf","schusswaffe"],
    "Pyrrhakos":["nahkampf","speer"],
    "Qafsiel":["nahkampf","schwert"],
    "Quarris":["nahkampf","faeuste"],
    "Queen Butterfly":["magie","zauber"],
    "Queen Loriana":["nahkampf","schwert"],
    "Radditz":["nahkampf","schwert"],
    "Ragnarok":["nahkampf","faeuste"],
    "Rahel":["magie","zauber"],
    "Ralazar the Balanced":["nahkampf","schwert"],
    "Ranya":["assassine","dolch"],
    "Ravager":["fernkampf","schusswaffe"],
    "Raven":["nahkampf","faeuste"],
    "Ravenor":["magie","zauber"],
    "Ravok":["nahkampf","axt"],
    "Razorleaf":["nahkampf","klauen"],
    "Reefstrike":["nahkampf","faeuste"],
    "Reiko":["fernkampf","schusswaffe"],
    "Remiel":["nahkampf","faeuste"],
    "Rex":["nahkampf","klauen"],
    "Rhazgul Icebound":["nahkampf","keule"],
    "Rhyx'Tal":["nahkampf","faeuste"],
    "Riley Le Rogue":["assassine","schwert"],
    "Robocop":["fernkampf","schusswaffe"],
    "Roddox Harthelm":["nahkampf","keule"],
    "Rok Kyl":["nahkampf","klauen"],
    "Ronin":["nahkampf","schwert"],
    "Rook Mareth":["magie","zauber"],
    "Rootheart":["nahkampf","keule"],
    "Rubio Stone":["nahkampf","hammer"],
    "Runo":["nahkampf","schwert"],
    "Runtha":["heiler","stab"],
    "Rustfire Golem":["nahkampf","faeuste"],
    "Ruxiliaa":["magie","stab"],
    "Rynna":["nahkampf","schwert"],
    "Sage":["magie","stab"],
    "Sage Arogur":["magie","stab"],
    "Sage Mage":["magie","zauber"],
    "Salvador Mare":["magie","zauber"],
    "Sanctrix":["heiler","zauber"],
    "Sarah":["nahkampf","schwert"],
    "Sarna":["heiler","stab"],
    "Scavenger":["nahkampf","hammer"],
    "Schattenwind":["assassine","klauen"],
    "Schlurff":["assassine","dolch"],
    "Schlurk":["nahkampf","faeuste"],
    "Scout":["fernkampf","schusswaffe"],
    "Scraddle":["assassine","dolch"],
    "Scrappy":["nahkampf","faeuste"],
    "Selara":["magie","stab"],
    "Sepik":["assassine","klauen"],
    "Ser Camelot":["nahkampf","axt"],
    "Seraph-11":["heiler","zauber"],
    "Seraphel Luxori":["heiler","zauber"],
    "Seraphene":["magie","zauber"],
    "Serena":["nahkampf","schwert"],
    "Shadowforge":["assassine","dolch"],
    "Shadowrunner":["assassine","dolch"],
    "Shadowsage":["magie","stab"],
    "Shadowsong":["assassine","dolch"],
    "Shadowwing":["assassine","dolch"],
    "Shady":["assassine","dolch"],
    "Shas El T'Vara":["fernkampf","schusswaffe"],
    "Shield":["nahkampf","keule"],
    "Shin Chan":["nahkampf","schwert"],
    "Shroud":["magie","zauber"],
    "Silentblade":["assassine","dolch"],
    "Sir Finley":["nahkampf","speer"],
    "Sir Percival":["nahkampf","schwert"],
    "Sir Quacksalot":["nahkampf","faeuste"],
    "Sir Ruckus":["nahkampf","schwert"],
    "Sir Turlin Pfahlhut":["nahkampf","speer"],
    "Siren":["nahkampf","schwert"],
    "Sister Ilora":["heiler","zauber"],
    "Skag":["nahkampf","klauen"],
    "Skarn":["nahkampf","klauen"],
    "Skeleton King":["nahkampf","axt"],
    "Skenhylde":["nahkampf","speer"],
    "Skittermind":["assassine","klauen"],
    "Skrixx Patchborn":["assassine","dolch"],
    "Skull Knight":["nahkampf","schwert"],
    "Skye EX30":["fernkampf","kanone"],
    "Sloth":["magie","zauber"],
    "Small Red Machine":["nahkampf","schwert"],
    "Snow Eagle":["nahkampf","faeuste"],
    "Sonnenherz":["heiler","zauber"],
    "Soora Moonshadow":["magie","zauber"],
    "Soulsinger":["magie","instrument"],
    "Soulstorm":["magie","zauber"],
    "Spineshard":["nahkampf","keule"],
    "Squawklyn":["nahkampf","klauen"],
    "Starbound":["magie","zauber"],
    "Starflame":["magie","stab"],
    "Starweaver":["magie","zauber"],
    "Steamhorse":["nahkampf","klauen"],
    "Steel Sentinel":["nahkampf","faeuste"],
    "Steel Sinister":["magie","zauber"],
    "Sterling":["nahkampf","speer"],
    "Steroid":["nahkampf","faeuste"],
    "Stinger":["nahkampf","faeuste"],
    "Stormfang":["nahkampf","klauen"],
    "Strider":["nahkampf","hammer"],
    "Stryker":["fernkampf","schusswaffe"],
    "Sunken Crown":["nahkampf","klauen"],
    "Sunny":["nahkampf","axt"],
    "Suzuna":["magie","stab"],
    "Sweet Dreams":["magie","stab"],
    "Swiftfoot":["nahkampf","faeuste"],
    "Swordmaster Yamira":["assassine","schwert"],
    "Sylith":["assassine","klauen"],
    "Sylvara":["heiler","zauber"],
    "Sylzhe":["magie","zauber"],
    "Synthra":["assassine","dolch"],
    "T Mask":["assassine","dolch"],
    "Tahra":["nahkampf","schwert"],
    "Talahon":["nahkampf","faeuste"],
    "Talina":["assassine","schwert"],
    "Talissa":["nahkampf","hammer"],
    "Tartarus":["nahkampf","keule"],
    "Taryn":["assassine","dolch"],
    "Taurimoth":["nahkampf","klauen"],
    "Tavascron":["fernkampf","schusswaffe"],
    "Tenchu":["nahkampf","schwert"],
    "Tentacle":["magie","zauber"],
    "Teravolt":["magie","zauber"],
    "Terradon":["nahkampf","faeuste"],
    "Terratron":["nahkampf","klauen"],
    "Tetora":["fernkampf","schusswaffe"],
    "Thalorien":["magie","zauber"],
    "The Dark Lady":["assassine","dolch"],
    "The Surgeon":["assassine","dolch"],
    "The Thing":["nahkampf","schwert"],
    "The Unseen":["magie","zauber"],
    "Therella":["magie","zauber"],
    "Thornstrike":["nahkampf","klauen"],
    "Thorun":["nahkampf","schwert"],
    "Thorwald":["nahkampf","dolch"],
    "Thrax":["nahkampf","axt"],
    "Threnox":["magie","instrument"],
    "Tidalwave":["nahkampf","faeuste"],
    "Tidelord":["nahkampf","klauen"],
    "Tidesinger":["magie","zauber"],
    "Tidesprinter":["nahkampf","speer"],
    "Timantha":["magie","zauber"],
    "Titania":["nahkampf","schild"],
    "Toddy":["heiler","zauber"],
    "Tollim KS":["nahkampf","klauen"],
    "Toothkrix":["nahkampf","klauen"],
    "Towlie":["nahkampf","faeuste"],
    "Toxic":["magie","zauber"],
    "Treantos":["nahkampf","faeuste"],
    "Tremble":["nahkampf","klauen"],
    "Tropfina":["heiler","zauber"],
    "Tsubaki Cleaning":["heiler","zauber"],
    "Tucker":["fernkampf","schusswaffe"],
    "Tulpia":["magie","zauber"],
    "Tyriana":["nahkampf","speer"],
    "Tzeentch":["nahkampf","axt"],
    "Udjnyna":["nahkampf","schwert"],
    "Umbra":["fernkampf","schusswaffe"],
    "Umbrafond":["magie","zauber"],
    "Umbramantis":["assassine","klauen"],
    "Untaught Scribe":["magie","zauber"],
    "Vaal":["magie","zauber"],
    "Vaelynn":["fernkampf","bogen"],
    "Valara":["magie","zauber"],
    "Valkyrie":["nahkampf","speer"],
    "Valtheris":["magie","zauber"],
    "Van Zorring":["assassine","dolch"],
    "Vaprix":["nahkampf","faeuste"],
    "Vargan":["nahkampf","speer"],
    "Varkon Darkheed":["nahkampf","klauen"],
    "Varric Frankenstein":["nahkampf","faeuste"],
    "Vega":["nahkampf","axt"],
    "Velkin":["nahkampf","faeuste"],
    "Velveth Howl":["magie","zauber"],
    "Velza":["heiler","zauber"],
    "Venanli":["nahkampf","klauen"],
    "Venom":["nahkampf","klauen"],
    "Venomouth":["nahkampf","klauen"],
    "Venosk":["assassine","klauen"],
    "Verla Compliance":["magie","zauber"],
    "Vero":["nahkampf","faeuste"],
    "Vervain":["assassine","schwert"],
    "Vexana":["nahkampf","faeuste"],
    "Vexel":["nahkampf","klauen"],
    "Vexon":["nahkampf","faeuste"],
    "Veza-Null":["assassine","dolch"],
    "Vhor'Nath":["assassine","klauen"],
    "Vigil":["nahkampf","klauen"],
    "Violetscale":["magie","instrument"],
    "Vireetha":["magie","zauber"],
    "Vision":["magie","zauber"],
    "Vladik Flotescu":["nahkampf","faeuste"],
    "Vodianoi":["magie","zauber"],
    "Voidbringer":["magie","zauber"],
    "Voidrake":["assassine","klauen"],
    "Voidseer":["magie","zauber"],
    "Volcano":["nahkampf","faeuste"],
    "Voldemort":["magie","zauber"],
    "Volithor":["nahkampf","klauen"],
    "Voltus":["fernkampf","schusswaffe"],
    "Vorrak":["nahkampf","faeuste"],
    "Vortex":["magie","zauber"],
    "Voryne Darkclaw":["nahkampf","schwert"],
    "Vraccs":["nahkampf","hammer"],
    "VX-88":["fernkampf","schusswaffe"],
    "Waechterbot":["nahkampf","klauen"],
    "Wahiru":["nahkampf","axt"],
    "Warrior":["nahkampf","klauen"],
    "Watcher":["nahkampf","speer"],
    "Wavebreaker":["nahkampf","keule"],
    "Wavepiercer":["assassine","schwert"],
    "Waxia":["heiler","zauber"],
    "Weaver of Time":["magie","stab"],
    "Webweaver":["magie","zauber"],
    "Weevil":["nahkampf","schwert"],
    "Weird":["magie","zauber"],
    "Whaam":["nahkampf","faeuste"],
    "Wheatley":["magie","zauber"],
    "Whisperveil":["heiler","zauber"],
    "Whispra":["assassine","klauen"],
    "Wingless":["magie","zauber"],
    "Wispwhisker":["magie","zauber"],
    "Witzkralle":["magie","zauber"],
    "Wu Tang":["magie","zauber"],
    "Wurzelbart":["heiler","zauber"],
    "Wurzelbert":["nahkampf","faeuste"],
    "Xaleth":["heiler","zauber"],
    "Xelara":["nahkampf","faeuste"],
    "Xerathis":["nahkampf","faeuste"],
    "Xhya":["nahkampf","axt"],
    "Xil'Vera":["assassine","klauen"],
    "Xuteria":["assassine","dolch"],
    "Xylaris":["heiler","stab"],
    "Xyrena":["fernkampf","schusswaffe"],
    "Yabbo":["nahkampf","faeuste"],
    "Yaorenwo":["magie","zauber"],
    "Yarden":["assassine","schwert"],
    "Yinen":["assassine","dolch"],
    "Yssara":["heiler","stab"],
    "Yukine":["nahkampf","speer"],
    "Yuko":["magie","zauber"],
    "Yurei":["assassine","klauen"],
    "Zarrok":["nahkampf","hammer"],
    "Zephie":["magie","stab"],
    "Zephros":["assassine","klauen"],
    "Zephyra":["magie","zauber"],
    "Zeynorr Driftblade":["nahkampf","schwert"],
    "Zhauron":["magie","zauber"],
    "Zhen Mu":["heiler","zauber"],
    "Zhyrak":["nahkampf","speer"],
    "Zhyrra":["heiler","zauber"],
    "Zinnik":["assassine","schwert"],
    "Zognkzod":["magie","zauber"],
    "Zolara":["assassine","dolch"],
    "Zorp":["magie","stab"],
    "Zynara":["magie","stab"],
    "Zyra":["nahkampf","axt"]
  };
  // <hash-aus> ELEMENT JE ZAUBERER (nur Anzeige: Geschoss und Einschlag im TDM, 82-02), erzeugt aus data/generated/kampfrollen.json
  const KAMPFELEMENT={
    "A'Kalya":"eis",
    "Aelindra":"licht",
    "Aeloria":"licht",
    "Alara Silverlight":"licht",
    "Alarm":"blitz",
    "Amalyth":"schatten",
    "Amoreus":"licht",
    "Andromeda":"arkan",
    "Anub'Ra":"licht",
    "Arachna":"gift",
    "Arun Shimmermore":"licht",
    "Asera":"licht",
    "Atchu":"arkan",
    "Aurelian the Blinded":"schatten",
    "Aurora":"schatten",
    "Auza":"licht",
    "Babuschinka":"arkan",
    "Balrik":"licht",
    "Belandria":"arkan",
    "Belinda":"licht",
    "Bluschel":"gift",
    "Bonethrone":"schatten",
    "Brainvenom":"gift",
    "Breeze":"arkan",
    "Brimlina":"arkan",
    "Brujo Oso":"schatten",
    "Cadrael":"licht",
    "Calawynn":"eis",
    "Callistra":"schatten",
    "Cardinal Richelieu":"gift",
    "Celebrimbor":"arkan",
    "Chandra":"feuer",
    "Charity":"schatten",
    "Chronenhirte":"arkan",
    "Clara":"eis",
    "Conan":"arkan",
    "Corsair":"feuer",
    "Corvus":"schatten",
    "Crumbsage":"arkan",
    "Danada":"arkan",
    "Darkfish":"arkan",
    "Darkray":"schatten",
    "Dawnwhisper":"licht",
    "Delamare":"eis",
    "Devlish":"feuer",
    "Don Micelio Valens":"arkan",
    "Dorothy":"licht",
    "Dr Ironmind":"arkan",
    "Dreadknight":"blitz",
    "Dreamsmash":"eis",
    "Duskwhisper":"schatten",
    "Earthshaper":"gift",
    "Eike":"blitz",
    "Elaine":"arkan",
    "Elda":"licht",
    "Eldara":"arkan",
    "Eldwyn":"licht",
    "Elea Cinnamora":"licht",
    "Elum Kaa":"licht",
    "Elyndra":"eis",
    "Elythra":"eis",
    "Elyu":"blitz",
    "Ember Callahan":"arkan",
    "Emilia":"feuer",
    "Emissary Corwan":"feuer",
    "Emphi":"eis",
    "Eorialia":"blitz",
    "Eremal":"eis",
    "Erna Wellenlaut":"licht",
    "Etherealmind":"arkan",
    "Etwas M":"arkan",
    "Eylgrin":"schatten",
    "Faith":"licht",
    "Father Slurpentine":"gift",
    "Ferramina":"gift",
    "Flamira":"feuer",
    "Flimmera":"arkan",
    "Floodspirit":"eis",
    "Frayja Accounting":"arkan",
    "Freyla":"arkan",
    "Frosthoof":"eis",
    "Frostseer":"eis",
    "Fungor":"gift",
    "Fyrin":"licht",
    "Glibbera Onboarding":"arkan",
    "Goddess of RNG":"arkan",
    "Goldweaver":"arkan",
    "Gravemind Atoll":"feuer",
    "Greybeard":"licht",
    "Hegrun":"licht",
    "Hellraiser":"schatten",
    "Hellvoice":"feuer",
    "Hisihida":"licht",
    "Hitomi":"eis",
    "Hollowmind":"schatten",
    "Hollowmonk":"feuer",
    "Houndmaster Riaje":"schatten",
    "Humility":"licht",
    "Hyeliaze":"licht",
    "Hyperion":"arkan",
    "Illyra Fay":"schatten",
    "Inge":"licht",
    "Ishtui":"eis",
    "Iska":"eis",
    "Issyria":"arkan",
    "Isuzu":"licht",
    "Jorund":"feuer",
    "Katniss":"arkan",
    "Kaya":"licht",
    "Kelektros":"blitz",
    "King Aethar":"eis",
    "King Leoric":"eis",
    "Knisterl":"feuer",
    "Knochenrichter":"schatten",
    "Kols":"schatten",
    "Krissy":"arkan",
    "Krosis":"schatten",
    "Lady Mournvale":"schatten",
    "Lady Owen":"arkan",
    "Lady Yueqin":"eis",
    "Leira":"licht",
    "Lili":"feuer",
    "Lilithara":"schatten",
    "Liluth":"feuer",
    "Liora Somnia":"licht",
    "Lithara":"gift",
    "Loli":"arkan",
    "Lord of Darkness":"schatten",
    "Lulu":"licht",
    "Luluria":"schatten",
    "Lumen Serene":"licht",
    "Lunaro":"arkan",
    "Lynara":"licht",
    "Lys Puppenkopf":"schatten",
    "Madora":"eis",
    "Malagor":"schatten",
    "Marenna":"licht",
    "Marin Solis":"eis",
    "Mary Estelle Wren":"licht",
    "Marzipella":"arkan",
    "Matcha":"gift",
    "Maura":"feuer",
    "Medibull":"licht",
    "Melody":"schatten",
    "Mentorax":"arkan",
    "Midas":"licht",
    "Midorina":"licht",
    "Migraya":"blitz",
    "Mina Pumpkinveil":"feuer",
    "Mindflayer":"schatten",
    "Mindtamer":"arkan",
    "Mongrel":"feuer",
    "Monk Ambra":"licht",
    "Moonveil":"licht",
    "Mortivane":"schatten",
    "Moses":"blitz",
    "Mossbound":"gift",
    "Muria Sisters":"schatten",
    "Myth":"schatten",
    "Nebelkind":"eis",
    "Necromancer":"schatten",
    "Neera":"licht",
    "Nefar Safety":"schatten",
    "Nekara":"schatten",
    "Nelchael":"schatten",
    "Nevermore":"schatten",
    "Nezhet":"gift",
    "Nhyra-Vel":"arkan",
    "Nimri":"licht",
    "Nimril":"licht",
    "Nocture":"schatten",
    "Nula":"schatten",
    "Nunva Skyclaw":"licht",
    "Nyrven":"licht",
    "Nyxiel":"schatten",
    "Nyxor":"schatten",
    "Orichalcos":"arkan",
    "Orun Hale":"arkan",
    "Pandemonium":"blitz",
    "Peter Poison":"gift",
    "Pinkypie":"arkan",
    "Pitchblack":"schatten",
    "Prince Ravel":"schatten",
    "Prinz Faelyn":"arkan",
    "Prinz Morven":"schatten",
    "Prinzessin Valeria":"licht",
    "Professor Paranoix":"gift",
    "Queen Butterfly":"licht",
    "Rahel":"arkan",
    "Ravenor":"schatten",
    "Rook Mareth":"arkan",
    "Runtha":"blitz",
    "Ruxiliaa":"schatten",
    "Sage":"arkan",
    "Sage Arogur":"arkan",
    "Sage Mage":"feuer",
    "Salvador Mare":"arkan",
    "Sanctrix":"licht",
    "Sarna":"licht",
    "Selara":"schatten",
    "Seraph-11":"licht",
    "Seraphel Luxori":"licht",
    "Seraphene":"schatten",
    "Shadowsage":"schatten",
    "Shroud":"schatten",
    "Sister Ilora":"licht",
    "Sloth":"arkan",
    "Sonnenherz":"licht",
    "Soora Moonshadow":"schatten",
    "Soulsinger":"schatten",
    "Soulstorm":"gift",
    "Starbound":"arkan",
    "Starflame":"arkan",
    "Starweaver":"arkan",
    "Steel Sinister":"gift",
    "Suzuna":"arkan",
    "Sweet Dreams":"arkan",
    "Sylvara":"licht",
    "Sylzhe":"arkan",
    "Tentacle":"schatten",
    "Teravolt":"blitz",
    "Thalorien":"schatten",
    "The Unseen":"arkan",
    "Therella":"eis",
    "Threnox":"schatten",
    "Tidesinger":"eis",
    "Timantha":"arkan",
    "Toddy":"schatten",
    "Toxic":"gift",
    "Tropfina":"eis",
    "Tsubaki Cleaning":"licht",
    "Tulpia":"arkan",
    "Umbrafond":"gift",
    "Untaught Scribe":"arkan",
    "Vaal":"blitz",
    "Valara":"eis",
    "Valtheris":"schatten",
    "Velveth Howl":"feuer",
    "Velza":"licht",
    "Verla Compliance":"schatten",
    "Violetscale":"arkan",
    "Vireetha":"gift",
    "Vision":"schatten",
    "Vodianoi":"eis",
    "Voidbringer":"schatten",
    "Voidseer":"arkan",
    "Voldemort":"schatten",
    "Vortex":"arkan",
    "Waxia":"licht",
    "Weaver of Time":"arkan",
    "Webweaver":"arkan",
    "Weird":"feuer",
    "Wheatley":"arkan",
    "Whisperveil":"licht",
    "Wingless":"arkan",
    "Wispwhisker":"arkan",
    "Witzkralle":"gift",
    "Wu Tang":"gift",
    "Wurzelbart":"licht",
    "Xaleth":"gift",
    "Xylaris":"licht",
    "Yaorenwo":"feuer",
    "Yssara":"feuer",
    "Yuko":"arkan",
    "Zephie":"licht",
    "Zephyra":"arkan",
    "Zhauron":"feuer",
    "Zhen Mu":"licht",
    "Zhyrra":"licht",
    "Zognkzod":"eis",
    "Zorp":"arkan",
    "Zynara":"arkan"
  };
  // </hash-aus>
  // >>> ENDE GENERIERT: kampfrollen
  let KERN_ROLLEN_HEBEL=null;
  function arenaKernRollenHebel(r){ const vorher=KERN_ROLLEN_HEBEL; KERN_ROLLEN_HEBEL=(r==="alt"||r==="neu")?r:null; return vorher; }
  function kampfRollenAktiv(){
    if(KERN_ROLLEN_HEBEL!=null)return KERN_ROLLEN_HEBEL!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.arenaKern;
    return f!=="alt";
  }
  function kampfRolleEintrag(p){
    if(!p||!kampfRollenAktiv())return null;
    return Object.prototype.hasOwnProperty.call(KAMPFROLLEN,p.n)?KAMPFROLLEN[p.n]:null;
  }
  const kampfRolle=(p)=>{ const e=kampfRolleEintrag(p); return e?e[0]:(istHeilerAlt(p)?"heiler":(p&&p.fern===true?"fernkampf":"nahkampf")); };
  const kampfWaffe=(p)=>{ const e=kampfRolleEintrag(p); return e?e[1]:null; };
  const istHeiler=(p)=>istHeilerAlt(p);
  const kampfHeilt=istHeiler;

  const SKTIP={
    h:"Haltung steuert, wann jemand abbricht. Defensiv löst sich schon bei knapp der Hälfte seiner Lebenspunkte aus dem Kampf und fällt zurück; ungestüm kämpft bis zum Ende weiter und zieht sich nie zurück.",
    z:"Zusammenhalt bestimmt, wie weit sich jemand von der eigenen Linie entfernen darf. Dicht bleibt eng bei den Kameraden und kehrt zurück; eigenmächtig läuft dem Ziel hinterher, auch quer über das Feld.",
    ziel:"Wen dieser Spieler bevorzugt angreift. Natürlich heißt: seine Persönlichkeit entscheidet — ein Duellant sucht den Stärksten, ein Opportunist den Schwächsten, ein Bollwerk den Nächsten.",
    b:"Bindung bestimmt, wie oft neu gezielt wird. Opportunistisch prüft alle 0,35 Sekunden und wechselt auf das lohnendste Ziel; unbeirrt bleibt bis zu 2,8 Sekunden am einmal gewählten Gegner und ignoriert Angreifer im Rücken. Sie entscheidet außerdem, was er tut, wenn ihn jemand abfängt: ab 55 stellt er sich dem Abfangenden, darunter geht er weiter — und kassiert dafür beim Lösen einen Trennschlag mit halbem Schaden."
  };
  const SK=(arr,v)=>Math.max(0,arr.findIndex(x=>x[0]===v))/(arr.length-1);
  // Jede Persoenlichkeit hat ihre eigene Grundstellung auf den drei Skalen.
  const PERSDEF={
    bollwerk:{h:"vorsichtig",z:"dicht",b:"treu"},
    draufgaenger:{h:"wild",z:"eigen",b:"opportun"},
    duellant:{h:"ausgewogen",z:"ausgewogen",b:"treu"},
    schleicher:{h:"vorsichtig",z:"eigen",b:"flexibel"},
    beschuetzer:{h:"defensiv",z:"eng",b:"ausgewogen"},
    opportunist:{h:"ausgewogen",z:"locker",b:"opportun"}
  };
