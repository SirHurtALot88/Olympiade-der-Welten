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
  // Gegner-Spalte und (unten) im Einlauf; ohne die Updates hier stand nach der Team-Wahl
  // im Spiel weiterhin "Vigilante Wranglers" auf der Anzeigetafel. `echteVereine` liest
  // spaeter auch der VEREIN-Block des Einlaufs (Name, Kuerzel, Tabellenplatz, Punkte —
  // das Kuerzel entscheidet zugleich, welches Wappen unter /team-logos/ geladen wird).
  // Standalone/Artefakt (kein meta): alles bleibt wortgleich beim Beispiel.
  const kurzVon=(name)=>String(name).trim().split(/\s+/).map(w=>w[0]).join("-").toUpperCase();
  const echteVereine=(echterKader&&echterKader.meta&&echterKader.meta.heimName&&echterKader.meta.gastName)?{
    0:{name:echterKader.meta.heimName,kurz:echterKader.meta.heimKurz||kurzVon(echterKader.meta.heimName),
       platz:echterKader.meta.heimPlatz??null,punkte:echterKader.meta.heimPunkte??null},
    1:{name:echterKader.meta.gastName,kurz:echterKader.meta.gastKurz||kurzVon(echterKader.meta.gastName),
       platz:echterKader.meta.gastPlatz??null,punkte:echterKader.meta.gastPunkte??null},
    ligaGroesse:echterKader.meta.ligaGroesse??null,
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
  const istHeiler=(p)=>(p.sub||[]).some(x=>HEILER.has(x));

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
  // ===================================================================================
  // KONTAKT-REGLER, SCHRITT 0 (16.11., docs/design/kontakt-persoenlichkeit-16-11.md,
  // Abschnitte 2, 3.5, 6.5, 10). Chris: Schubsen/Wegdraengen/Haengenbleiben sind normale
  // Aktionen mit Stats, von der Persoenlichkeit getrieben. Schritt 0 baut NUR die Schicht
  // darunter -- BIT-IDENTISCH zum heutigen Spiel (GESAMT e80babacb68c):
  //   - kontaktProfil(p): vier Regler 5..95 (Kontaktbereitschaft kb, Haerte ha, Disziplin di,
  //     Ausweichneigung aw) plus Auswahlschwelle pMin, aus der Persoenlichkeit (leitePers(),
  //     sechs Typen) und den echten Traits (p.tp/p.tn, Namen aus CANONICAL_*_TRAITS).
  //     Persoenlichkeit bestimmt die VERTEILUNG, nicht die Bilanz: kein Regler geht in eig,
  //     ein Rezept oder einen Sub-Skill.
  //   - Flag-Geruest: BAHN_ART/FELDSPIEL_ART/ARENA_ART/BUEHNE_ART[d].kontakt, Standard null
  //     (Ausnahme seit 17.11.: BAHN_ART.spurt.kontakt={stufe:3}, Spurt klassisch scharf),
  //     NICHT aufzaehlbar (sonst taucht der Schluessel ueber eine Rohreferenz im Fingerabdruck
  //     auf). Gesetzt nur ueber window.__arena.kontaktFlags({<disziplin>:{...}}) bzw.
  //     bahnFlags({kontakt:{...}})/buehneFlags({kontakt:{...}}) oder, fuer Chromium-Headless-Laeufe,
  //     window.__olyKontaktFlags vor dem Laden (seit Schritt 1 reicht auch der Node-Runner sie durch: DuellAuftrag.kontaktFlags in arena-node-motor.mjs). Die echte App setzt nichts davon.
  //     In Schritt 0 hatte ein gesetztes Flag KEINE Wirkung (seit Schritt 1 wirken {stufe:1..3} im
  //     Spurt klassisch, s. KONTAKT_BAHN/kontaktBahnVersuch; {stufe:0} bleibt wirkungslos): {stufe:0} schaltet nur die
  //     Schatten-Buchhaltung (Profil je Laeufer, Schatten-Zaehler, Ziehung aus dem eigenen
  //     Strom) ein -- der Nachweis, dass die Schicht im Sim-Pfad laeuft, ohne rr() anzufassen.
  //   - Eigener Zufallsstrom kontaktRr(): mulberry32, je bau*()-Aufruf aus der Spiel-Saat
  //     (eigener Versatz) neu gesaet, zieht NIE aus rr() (Muster kickoffRr, Abschnitt 3.5).
  //   - Zaehler in einer WeakMap je Einheit (keine Felder an Laeufer/Spieler: neue Felder
  //     verschieben den Fingerabdruck). Lesbar ueber window.__arena.kontaktZaehler().
  //   - Kontrafaktik "alle ein Typ" (Abnahme-Kriterium N, Abschnitt 6.3): window.__arena.
  //     kontaktPersZwang("bollwerk"|{typ,traits}|null). Wirkt NUR auf die Kontakt-Schicht
  //     (Profil und die Rempel-Haeufigkeit in willTackeln), nicht auf persOf/Kampf/Befehle.
  //     Standard null; kein echtes Spiel ruft das auf.
  // NICHT in Schritt 0: keine Kosten, keine neue Wirkung, keine Posen (Stufen 1-4, Abschnitt 6.4).
  // ===================================================================================
  // Basis je Persoenlichkeit (Abschnitt 2.2). kb ist Zeichen fuer Zeichen die alte
  // willTackeln-Tabelle mal 100 (90/100===0.9 usw., in Node nachgeprueft); `beschuetzer` stand
  // dort nicht und fiel auf `?? 0.5` zurueck -- hier ausdruecklich 50. Der dort gefuehrte Typ
  // `taktiker` existiert nicht (leitePers() kennt ihn nicht, u.pers ist immer persOf[..] oder
  // "duellant") und entfaellt ohne Verhaltensaenderung.
  const KONTAKT_BASIS={
    draufgaenger:{kb:90,ha:85,di:30,aw:20,neigung:null},
    opportunist:{kb:70,ha:45,di:40,aw:65,neigung:"angeschlagene"},
    duellant:{kb:55,ha:60,di:60,aw:40,neigung:"staerkster"},
    schleicher:{kb:50,ha:35,di:55,aw:90,neigung:"vonHinten"},
    beschuetzer:{kb:50,ha:55,di:70,aw:30,neigung:"schutz"},
    bollwerk:{kb:25,ha:60,di:75,aw:15,neigung:"dagegenhalten"}
  };
  // pMin (ab welcher geschaetzten Erfolgsaussicht er zulangt) haengt an der vorhandenen
  // Haltung PERSDEF.h -- dieselbe Stelle, an der spaeter die Strategie-Vorlagen ansetzen
  // (Abschnitt 7). "offensiv" hat heute keinen Typ; 0,375 ist die Mitte zwischen den Nachbarn.
  const KONTAKT_PMIN_JE_HALTUNG={defensiv:0.60,vorsichtig:0.55,ausgewogen:0.45,offensiv:0.375,wild:0.30};
  // Trait-Verschiebungen (Abschnitt 2.3), additiv, je Regler auf +-30 gedeckelt, dann 5..95.
  // Nur Namen, die es in lib/training/class-progression-config.ts wirklich gibt.
  const KONTAKT_TRAIT={
    Fearless:{kb:10,aw:-15}, FiredUp:{kb:10,ha:10,di:-5}, Feisty:{kb:10,di:-15,revanche:true},
    Vindictive:{ha:5,di:-10,revanche:true}, Cruel:{ha:15,di:-10}, Renegade:{ha:5,di:-20},
    Cheater:{di:-25}, Gambler:{ha:10,pMin:-0.10}, ColdBlooded:{ha:10,di:10,keineRevanche:true},
    Egomaniac:{di:-5,keinSchutz:true}, Diva:{kb:-5,aw:10}, Disciplined:{di:25},
    Fair:{ha:-10,di:20}, Cool:{di:10,aw:10}, Resourceful:{aw:10}, Paranoid:{aw:15},
    Relaxed:{kb:-10}, Lazy:{kb:-10}, Timid:{kb:-20,aw:20}, FaintHearted:{kb:-15,aw:15},
    Loyal:{schutz:true}, Caring:{schutz:true}, Altruistic:{schutz:true}, Obsessive:{haftet:true}
  };
  const KONTAKT_REGLER=["kb","ha","di","aw"];
  const kontaktKlemme=(v)=>Math.max(5,Math.min(95,v));
  const kontaktHat=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  // Kontrafaktik-Zustand (s. Kopfkommentar). null = echte Persoenlichkeiten.
  let kontaktZwang=null;
  // Reine Funktion: dasselbe p (und derselbe Zwang) gibt immer dasselbe Profil. persKey
  // optional (sonst leitePers(p).key); Optionen {traits:false} rechnet nur die Basis.
  // Ist der Zwang gesetzt, gilt SEIN Typ fuer alle, und Traits nur bei {traits:true}.
  function kontaktProfil(p,persKey,opt){
    p=p||{};
    let key=kontaktZwang?kontaktZwang.typ:(persKey||leitePers(p).key);
    if(!kontaktHat(KONTAKT_BASIS,key))key="duellant";
    const mitTraits=kontaktZwang?kontaktZwang.traits:!(opt&&opt.traits===false);
    const B=KONTAKT_BASIS[key], d={kb:0,ha:0,di:0,aw:0}, warum=[];
    let pMinD=0, revanche=false, keineRevanche=false, schutz=key==="beschuetzer", keinSchutz=false, haftet=false;
    if(mitTraits){
      // Doppelte Eintraege zaehlen einmal; die Summe ist reihenfolgeunabhaengig.
      const traits=[...new Set([...(p.tp||[]),...(p.tn||[])])];
      for(const t of traits){
        if(!kontaktHat(KONTAKT_TRAIT,t))continue;
        const T=KONTAKT_TRAIT[t];
        for(const r of KONTAKT_REGLER)if(T[r])d[r]+=T[r];
        if(T.pMin)pMinD+=T.pMin;
        if(T.revanche)revanche=true;
        if(T.keineRevanche)keineRevanche=true;
        if(T.schutz)schutz=true;
        if(T.keinSchutz)keinSchutz=true;
        if(T.haftet)haftet=true;
        warum.push(t);
      }
    }
    const o={pers:key};
    for(const r of KONTAKT_REGLER)o[r]=kontaktKlemme(B[r]+Math.max(-30,Math.min(30,d[r])));
    const h=(PERSDEF[key]||{}).h;
    o.pMin=+Math.max(0.05,Math.min(0.95,(KONTAKT_PMIN_JE_HALTUNG[h]??0.45)+pMinD)).toFixed(3);
    o.neigung=B.neigung;
    o.revanche=revanche&&!keineRevanche;
    o.schutz=schutz&&!keinSchutz;
    o.haftet=haftet;
    o.warum=warum;
    return o;
  }
  // Heutige Rempel-Neigung der Bahn (Spurt/Takeshi, `willTackeln` in stepSpurt): NUR die
  // Basis-kb der Persoenlichkeit, ohne Traits -- Traits sind Stufe 3. Ohne Zwang ist das
  // fuer jedes u.pers derselbe Wert wie die alte Tabelle (Rueckfall 0,5 wie `?? 0.5`).
  function kontaktBereitschaftBahn(u){
    const key=(kontaktZwang&&kontaktZwang.typ)||u.pers;
    return kontaktHat(KONTAKT_BASIS,key)?KONTAKT_BASIS[key].kb/100:0.5;
  }
  // Tooltip-Text "Tendenzen" (Abschnitt 2.4): Worte statt Zahlen, nur Anzeige.
  function kontaktTendenzText(pr){
    const teile=[];
    teile.push(pr.kb>=70?"sucht den Zweikampf":pr.kb>=45?"nimmt Zweikämpfe mit, wenn sie kommen":"meidet Zweikämpfe");
    if(pr.pMin<=0.35)teile.push("auch bei schlechter Aussicht");
    else if(pr.pMin>=0.55)teile.push("nur wenn es sitzt");
    if(pr.ha>=70)teile.push("geht voll rein");else if(pr.ha<=40)teile.push("bleibt kontrolliert");
    if(pr.di<=35)teile.push("riskiert Fouls");else if(pr.di>=70)teile.push("bleibt sauber");
    if(pr.aw>=65)teile.push("weicht als Ziel lieber aus");else if(pr.aw<=30)teile.push("hält als Ziel dagegen");
    if(pr.schutz)teile.push("springt für Mitspieler ein");
    if(pr.revanche)teile.push("sinnt auf Revanche");
    const s=teile.join(", ");
    return "Tendenzen im Zweikampf: "+s.charAt(0).toUpperCase()+s.slice(1)+
      ". Das ist die Grundtendenz der Persönlichkeit; sie wirkt bisher als Rempel-Häufigkeit in Spurt und Takeshi's Castle und in I-Spy beim Schubsen am Fundort und darin, wie lange jemand an einer angefangenen Truhe festhält.";
  }
  // EIGENER ZUFALLSSTROM (Abschnitt 3.5). mulberry32 statt der rr()-LCG mit Versatz: eine
  // andere Startzahl derselben Vollperioden-LCG laege auf demselben Zyklus wie rr().
  let kontaktSeed=0x6b6f6e74;
  const kontaktRr=()=>{
    kontaktSeed=(kontaktSeed+0x6D2B79F5)>>>0;
    let z=kontaktSeed;
    z=Math.imul(z^(z>>>15),z|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return ((z^(z>>>14))>>>0)/4294967296;
  };
  // Aus bauSpurt/bauFeldspiel/bauBuehne/build gerufen, direkt neben `seed=normalisiereSaat(..)`.
  // Liest die Saat, zieht nichts aus rr().
  function kontaktStromSaeen(saat){ kontaktSeed=(normalisiereSaat(saat)^0x4b4f4e54)>>>0; }
  // ZAEHLER je Einheit (Laeufer/Spieler-Objekt des laufenden Spiels). WeakMap statt Feld:
  // nichts davon wird aufzaehlbar, nichts landet im Ergebnis oder in wert().
  const kontaktZaehlerMap=new WeakMap();
  // Spieler-Rohdaten (p mit tp/tn) je Einheit, fuer das Profil bei gesetztem Flag. Derselbe
  // Uebergabeweg wie u.pers (bauSpurt liest persOf[p.n] aus demselben p), nur ohne Feld.
  const kontaktSpielerMap=new WeakMap();
  // Die Laeufer des zuletzt GEBAUTEN Rennens: spieleDisziplin() stellt LAEUFER nach der Messung
  // zurueck (M.sichern()), die Zaehler sollen aber das gerechnete Rennen zeigen.
  // SCHRITT 1: kontaktLetzteBahn gehoert seitdem zum Renn-Zustand (MOTOREN[bahn].sichern()/zurueck()
  // nehmen ihn mit, ebenso kontaktSeed), damit eine Mess-Sonde mitten in einem sichtbaren Rennen
  // dessen Strom und Laeuferliste nicht stehen laesst. Was die Mess-Schnittstelle kontaktZaehler()
  // zeigt (das zuletzt GERECHNETE Rennen), steht getrennt in kontaktLetzteMessung -- die wird NICHT
  // zurueckgestellt.
  let kontaktLetzteBahn=[], kontaktLetzteMessung=[];
  // `menge` (Schritt 1): Zeit-Konten ("zeitZugefuegt"/"zeitBezahlt", Sekunden) buchen Bruchteile.
  function kontaktZaehle(einheit,art,menge){
    if(!einheit||typeof einheit!=="object")return;
    let z=kontaktZaehlerMap.get(einheit);
    if(!z){ z={}; kontaktZaehlerMap.set(einheit,z); }
    z[art]=(z[art]||0)+(menge==null?1:menge);
  }
  const kontaktZaehlerVon=(einheit)=>({...(kontaktZaehlerMap.get(einheit)||{})});
  function kontaktProfilEinheit(einheit){
    const p=kontaktSpielerMap.get(einheit)||{};
    return kontaktProfil(p,einheit.pers||persOf[p.n]||null);
  }
  // FLAG-GERUEST: `kontakt` je Disziplin, Standard null, nicht aufzaehlbar.
  // AUSNAHME I-SPY (17.11., Knack-Motor V2): dort gilt null als "Standard" = ISPY_KONTAKT_STANDARD
  // ({stufe:3}, scharf in Produktion); {"i-spy":{stufe:0}} schaltet das Schubsen ab. Das Flag-Feld
  // selbst bleibt null, kontaktFlags() meldet fuer I-Spy also weiter nichts.
  function kontaktFlagFeld(tab){
    for(const d of Object.keys(tab))
      if(tab[d]&&typeof tab[d]==="object"&&!kontaktHat(tab[d],"kontakt"))
        Object.defineProperty(tab[d],"kontakt",{value:null,writable:true,enumerable:false,configurable:true});
  }
  // Setzt/liest die Flags ueber alle vier Chassis. {spurt:{stufe:0}} schaltet ein, {spurt:null}
  // aus; unbekannte Disziplinen und Nicht-Objekte werden ignoriert. `nurIn` begrenzt auf eine
  // Tabelle (bahnFlags/buehneFlags). Ohne Argument nur lesen.
  function kontaktFlagsSetzen(neu,nurIn){
    const tabellen=nurIn?[nurIn]:[ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART];
    if(neu&&typeof neu==="object")
      for(const d of Object.keys(neu))
        for(const tab of tabellen){
          if(!kontaktHat(tab,d))continue;
          const w=neu[d];
          if(w===null||w===false)tab[d].kontakt=null;
          else if(w&&typeof w==="object"&&!Array.isArray(w))tab[d].kontakt=Object.freeze({...w});
        }
    const aus={};
    for(const tab of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])
      for(const d of Object.keys(tab))if(tab[d]&&tab[d].kontakt)aus[d]={...tab[d].kontakt};
    return aus;
  }
  function kontaktZwangSetzen(neu){
    if(neu===null||neu===undefined||neu===false||neu==="")kontaktZwang=null;
    else if(typeof neu==="string"&&kontaktHat(KONTAKT_BASIS,neu))kontaktZwang={typ:neu,traits:false};
    else if(neu&&typeof neu==="object"&&kontaktHat(KONTAKT_BASIS,neu.typ))kontaktZwang={typ:neu.typ,traits:!!neu.traits};
    return kontaktZwang?{...kontaktZwang}:null;
  }
  // ===================================================================================
  // KONTAKT, SCHRITT 1 -- PILOT SPURT KLASSISCH (16.11., Konzept Abschnitte 3.1-3.4, 4.1, 6.4).
  // Alles hinter BAHN_ART.spurt.kontakt (bis 17.11. Standard null, seither {stufe:3} = SCHARF, s. bei
  // kontaktFlagFeld weiter unten). Mit {spurt:null} oder {stufe:0} laeuft der
  // Rempler-Block in stepSpurt Zeichen fuer Zeichen wie vorher (Fingerabdruck e80babacb68c).
  // Flag-Form: {stufe:N} schaltet die Stufen 1..N ein; {nur:[1,3]} genau diese Stufen;
  // {dosis:x} skaliert die Kosten der Stufe 1 (Dosis-Stufen, Abschnitt 6.4; Standard 1);
  // {schutz:false} nimmt die Schutzregeln heraus (nur Diagnose); {foul:false}/{haenger:false}
  // nehmen diese beiden Bausteine aus Stufe 3 heraus.
  //   Stufe 1  KOSTEN DES VERSUCHS. Taeter: Grundpreis T_a0 (u.kraft 0,26 s bei 82 % Tempo, ~0,05 s)
  //            bei JEDEM Versuch; beim Fehlschlag Mini-Stun (u.stolper 0,45 s bei 35 % Tempo,
  //            ~0,29 s -- dasselbe Feld wie jedes Stolpern, kein neuer Zustand, ein weicher Deckel,
  //            kein Stopp), Puste u.reserve -10, Abklingzeit 1,8 -> 2,6 s. Das Opfer zahlt beim
  //            Treffer wie bisher (0,55+0,9p s Stolpern, Reserve -18).
  //   Stufe 2  AUSWAHL. pMin aus kontaktProfilEinheit(u): unter der Schwelle laesst er die
  //            Gelegenheit verstreichen (Abklingzeit wie ein Versuch, damit er nicht jedes Bild neu
  //            ueberlegt). Das Ziel waehlt nach `aw` (Wurf aus kontaktRr): ausweichen (TECHNIK gegen
  //            WUCHT, gelungen kostet es ~0,08 s Linie) oder dagegenhalten (ROBUST gegen WUCHT).
  //   Stufe 3  TRAITS UND HAERTE. kb/pMin/aw/ha/di mit Traits (heute nur Grundtyp); Haertefaktor
  //            h=0,75+ha/200 multipliziert Treffer-Wirkung UND Fehlschlag-Preis; Foul (Wurf aus
  //            kontaktRr) mit Zeitstrafe fuer den Taeter und Gutschrift fuer das Opfer; Haenger
  //            beim ausgeglichenen abgewehrten Duell (|p-0,5|<0,06): beide 0,4 s auf 60 % gebremst (17.11.).
  //   Schutzregeln (3.4), an, sobald eine Stufe an ist: (1) nur Zeit/Puste als Waehrung; (2) der
  //            Ausgang liest Sub-Skills; (3) Schonfrist 3 s nach einem Treffer und hoechstens zwei
  //            volle Stuerze je Opfer und Rennen, danach halbe Dauer; (4) Ziel nach Naehe, nicht nach
  //            Platzierung; (5) Foul-Gutschrift (Stufe 3); (6) kein Kontakt auf den letzten 5 %.
  // ZUFALL: Die bestehenden Wuerfe (Gelegenheit, Duell) bleiben rr() und fallen in genau denselben
  // Faellen wie ohne Flag -- auch beim Verzicht wird der Duell-Wurf gezogen und verworfen, damit
  // die Zufallsfolge mit Flag aus deckungsgleich bleibt, bis sich Positionen unterscheiden
  // (Hockey-Lehre, Abschnitt 3.5). NEUE Wuerfe (Ausweich-Wahl, Foul) ziehen nur aus kontaktRr().
  // Zustand je Laeufer (Schonfrist, Sturzzahl, Profil) in einer WeakMap: kein neues Feld am Laeufer.
  // ===================================================================================
  const KONTAKT_BAHN={
    grundKraft:0.26,       // T_a0: u.kraft-Dauer (82 % Tempo), wie das alte tackleKosten
    missStolper:0.45,      // T_miss: u.stolper-Dauer (35 % Tempo)
    missReserve:10,        // P_miss: Puste
    missCd:2.6,            // Abklingzeit nach Fehlschlag (Treffer/Versuch: tackleCd 1,8)
    ausweichStolper:0.12,  // T_aus: gelungenes Ausweichen, ~0,08 s
    schonfrist:3.0, sturzDeckel:2, sperreAb:0.95,
    // Haenger (17.11., Chris: "Und das bremsen machst du auf 60%"): beide 0,4 s auf 60 % Tempo,
    // Zeitverlust 0,4*(1-0,6)=0,16 s je Laeufer. haengerKraft bleibt die u.kraft-Dauer (Pose,
    // Puste-Mehrverbrauch wie bisher); das Tempo liest waehrend des Haengers 0,6 statt 0,82.
    haengerFenster:0.06, haengerKraft:0.4, haengerDauer:0.4, haengerTempo:0.6,
    foulBasis:0.04, foulStolper:0.77,   // Foul: 0,5 s Zeitstrafe = 0,77 s bei 35 % Tempo
    // Zeitverlust je Sekunde Zustand, nur fuer die Zeit-Konten (Anzeige/Messung, nie Wertung).
    verlustStolper:0.65, verlustKraft:0.18
  };
  // HAENGER-BREMSE (17.11.): bis wann ein Laeufer im Haenger steckt (Rennuhr rennT), in einer
  // eigenen WeakMap -- kein Feld am Laeufer, nichts im Fingerabdruck. Die Rennuhr wird von
  // MOTOREN[bahn].sichern()/zurueck() mitgenommen, die Laeufer-Objekte einer Mess-Sonde sind
  // eigene Objekte: ein sichtbares Rennen behaelt seine Haenger, ohne dass hier etwas zu sichern
  // ist. `kontaktHaengerJe` ist nur eine Abkuerzung fuer tempoVon (ohne Flag nie true, dann
  // wird die WeakMap nicht einmal gelesen); sie wird nie zurueckgesetzt, weil eine Mess-Sonde
  // mitten im sichtbaren Rennen dessen laufende Haenger sonst abschalten wuerde.
  const kontaktHaengerMap=new WeakMap();
  let kontaktHaengerJe=false;
  function kontaktHaengerBremse(u){
    if(!kontaktHaengerJe)return 0;
    const bis=kontaktHaengerMap.get(u);
    return bis!=null&&rennT<bis?KONTAKT_BAHN.haengerTempo:0;
  }
  const kontaktStufenCache=new WeakMap();
  // Liest ein Flag-Objekt in die Stufen-Schalter. Ohne Flag oder mit {stufe:0}: aktiv=false.
  function kontaktStufenVon(flag){
    if(!flag||typeof flag!=="object")return null;
    let K=kontaktStufenCache.get(flag);
    if(K)return K;
    const nur=Array.isArray(flag.nur)?flag.nur.map(Number):null;
    const st=Number(flag.stufe)||0;
    const an=(s)=>nur?nur.includes(s):st>=s;
    const dosis=Number.isFinite(Number(flag.dosis))?Math.max(0,Number(flag.dosis)):1;
    K={s1:an(1), s2:an(2), s3:an(3), dosis};
    K.aktiv=K.s1||K.s2||K.s3;
    K.schutz=K.aktiv&&flag.schutz!==false;
    K.foul=K.s3&&flag.foul!==false;
    K.haenger=K.s3&&flag.haenger!==false;
    kontaktStufenCache.set(flag,K);
    return K;
  }
  // Zustand je Einheit fuer den laufenden Wettkampf (Schonfrist, Sturzzahl, zwischengespeichertes
  // Profil). WeakMap wie die Zaehler; neue Laeufer-Objekte je Rennen starten leer.
  const kontaktZustandMap=new WeakMap();
  function kontaktZustandVon(einheit){
    let z=kontaktZustandMap.get(einheit);
    if(!z){ z={schonBis:-1, stuerze:0, profil:null, profilMitTraits:null}; kontaktZustandMap.set(einheit,z); }
    return z;
  }
  // Profil fuer die Bahn: Stufe 3 mit Traits, sonst nur die Grundtendenz der Persoenlichkeit.
  // Mit Zwang (Kontrafaktik) entscheidet kontaktProfil() selbst ueber die Traits.
  function kontaktProfilBahn(u,K){
    const z=kontaktZustandVon(u), mit=!!(K&&K.s3);
    if(mit?z.profilMitTraits:z.profil)return mit?z.profilMitTraits:z.profil;
    const p=kontaktSpielerMap.get(u)||{};
    const pr=kontaktProfil(p,u.pers||persOf[p.n]||null,mit?undefined:{traits:false});
    if(mit)z.profilMitTraits=pr; else z.profil=pr;
    return pr;
  }
  // Sind fuer diese Bahn Kontakt-Stufen eingeschaltet? (Takeshi: eigener Pilot, hier immer nein.)
  function kontaktBahnAktiv(bd){
    const art=BAHN_ART[bd];
    if(!art||!art.kontakt||!art.spurt||art.takeshi||art.tackleAusweichen||bahnHatzAktiv||bahnHyroxAktiv)return false;
    const K=kontaktStufenVon(art.kontakt);
    return !!(K&&K.aktiv);
  }
  // Boxscore-Zeile "Kont"/"±Zeit" (Konzept 5.1) aus den Zaehlern eines Laeufers.
  function kontaktBoxscore(u){
    const z=kontaktZaehlerVon(u), r2=(v)=>Math.round((v||0)*100)/100;
    // versuche: jede Gelegenheit mit Ziel (Zaehler `versuch`, auch ohne Flag gefuehrt) minus Verzicht.
    return {versuche:(z.versuch||0)-(z.verzichtet||0), treffer:z.treffer||0, verzichtet:z.verzichtet||0,
      insLeere:(z.abgeprallt||0)+(z.insLeere||0), ministun:z.ministun||0, getroffen:z.getroffen||0,
      gestanden:z.gehalten||0, ausgewichen:z.ausgewichen||0, haenger:z.haenger||0,
      fouls:z.foul||0, gefoult:z.gefoult||0,
      zeitZugefuegt:r2(z.zeitZugefuegt), zeitBezahlt:r2(z.zeitBezahlt)};
  }
  // Ein Rempelversuch mit eingeschalteten Stufen (aus stepSpurt, nachdem Gelegenheit und Ziel
  // feststehen). Gibt nichts zurueck; schreibt nur u/o (stolper, kraft, reserve, tackleCd,
  // getackelt, tackles, lungeVis -- alles Felder, die der Rempler schon heute setzt) und die Zaehler.
  function kontaktBahnVersuch(u,o,TA,K){
    const KB=KONTAKT_BAHN, pr=kontaktProfilBahn(u,K), po=kontaktProfilBahn(o,K);
    const p=u.WUCHT/((u.WUCHT+(o.ROBUST||0))||1);
    // STUFE 2: AUSWAHLSCHWELLE. Die geschaetzte Aussicht ist dieselbe Zahl p, die danach
    // gewuerfelt wuerde -- kein Zusatzwert. Darunter laesst er es bleiben.
    if(K.s2 && p<pr.pMin){
      u.tackleCd=TA.tackleCd??1.8;
      rr();   // Duell-Wurf ziehen und verwerfen: Zufallsfolge bleibt deckungsgleich mit Flag aus
      kontaktZaehle(u,"verzichtet");
      return;
    }
    kontaktZaehle(u,"versucht");
    const h=K.s3?0.75+pr.ha/200:1;
    u.tackleCd=TA.tackleCd??1.8; u.tackles++; u.lungeVis=0.26;
    // STUFE 1: Grundpreis. Ohne Stufe 1 bleibt es der alte Wert (tackleKosten, Spurt 0).
    if(K.s1){
      const g=KB.grundKraft*K.dosis;
      if(g>0){ u.kraft=Math.max(u.kraft||0,g); kontaktZaehle(u,"zeitBezahlt",g*KB.verlustKraft); }
    } else u.kraft=TA.tackleKosten??0.26;
    // STUFE 2: VERTEIDIGER-WAHL (eigener Strom). Ausweichen liest TECHNIK statt ROBUST.
    const weicht=K.s2 && kontaktRr()<po.aw/100;
    const pTreffer=weicht?u.WUCHT/((u.WUCHT+(o.TECHNIK||0))||1):p;
    const r=rr();   // der bestehende Duell-Wurf, nur anders gelesen
    if(r<pTreffer){
      // FOUL (Stufe 3): Treffer UND Wurf aus dem eigenen Strom gegen Haerte und fehlende Disziplin.
      if(K.foul && kontaktRr()<KB.foulBasis*(pr.ha/50)*((100-pr.di)/50)){
        u.stolper=Math.max(u.stolper||0,KB.foulStolper);
        kontaktZaehle(u,"foul"); kontaktZaehle(o,"gefoult");
        kontaktZaehle(u,"zeitBezahlt",KB.foulStolper*KB.verlustStolper);
        schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"Foul — Zeit gutgeschrieben",life:1,crit:false,_laeufer:o.id});
        schwebe({x:camX(u.pos),y:bahnY(u.bahnZ)-20,txt:"Zeitstrafe",life:1,crit:false,_laeufer:u.id});
        feed(u.seite,u.n+" rempelt "+o.n+" regelwidrig — Zeitstrafe, "+o.n+" bekommt die Zeit gutgeschrieben.");
        return;
      }
      const zo=kontaktZustandVon(o);
      let st=(0.55+pTreffer*0.9)*h;
      if(K.schutz && zo.stuerze>=KB.sturzDeckel)st*=0.5;   // Schutzregel 3: Deckel je Opfer
      o.stolper=st; o.reserve=Math.max(0,o.reserve-18*h); o.getackelt++;
      zo.stuerze++;
      if(K.schutz)zo.schonBis=rennT+KB.schonfrist;          // Schutzregel 3: Schonfrist
      kontaktZaehle(u,"treffer"); kontaktZaehle(o,"getroffen");
      kontaktZaehle(u,"zeitZugefuegt",st*KB.verlustStolper); kontaktZaehle(o,"zeitBezahlt",st*KB.verlustStolper);
      { const po2=laeuferXY(o), pu=laeuferXY(u);
        effekt({typ:"hieb",x:po2.x,y:po2.y,ux:pu.x,uy:pu.y,seite:u.seite,schwer:true,dauer:.42}); }
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"getackelt",life:1,crit:true,_laeufer:o.id});
      feed(u.seite,u.n+" räumt "+o.n+" von der Bahn.",true,undefined,"rempler");
      return;
    }
    // ABGEWEHRT. Haenger (Stufe 3): das ausgeglichene Duell beim Dagegenhalten -- beide gebremst,
    // kein eigener Wurf. Bremse seit 17.11. auf 60 % fuer 0,4 s (kontaktHaengerBremse in tempoVon,
    // ersetzt dort die 82 % von u.kraft); u.kraft bleibt fuer Pose und Puste-Mehrverbrauch gesetzt.
    if(K.haenger && !weicht && Math.abs(p-0.5)<KB.haengerFenster){
      u.kraft=Math.max(u.kraft||0,KB.haengerKraft); o.kraft=Math.max(o.kraft||0,KB.haengerKraft);
      const bis=rennT+KB.haengerDauer;
      kontaktHaengerJe=true;
      kontaktHaengerMap.set(u,Math.max(kontaktHaengerMap.get(u)??-1,bis));
      kontaktHaengerMap.set(o,Math.max(kontaktHaengerMap.get(o)??-1,bis));
      const verlust=KB.haengerDauer*(1-KB.haengerTempo);
      kontaktZaehle(u,"haenger"); kontaktZaehle(o,"haenger");
      kontaktZaehle(u,"zeitBezahlt",verlust); kontaktZaehle(o,"zeitBezahlt",verlust);
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"verhakt",life:.9,crit:false,_laeufer:o.id});
      feedRoutine(o.seite,u.n+" und "+o.n+" verhaken sich.");
      return;
    }
    if(weicht){
      o.stolper=Math.max(o.stolper||0,KB.ausweichStolper);
      kontaktZaehle(o,"ausgewichen"); kontaktZaehle(u,"insLeere");
      kontaktZaehle(o,"zeitBezahlt",KB.ausweichStolper*KB.verlustStolper);
      { const p2=laeuferXY(o); effekt({typ:"spur",x:p2.x-10,y:p2.y,x2:p2.x+16,y2:p2.y-16,seite:o.seite,dauer:.4}); }
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"weicht aus",life:.9,crit:false,_laeufer:o.id});
    } else {
      kontaktZaehle(u,"abgeprallt"); kontaktZaehle(o,"gehalten");
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"hält stand",life:.9,crit:false,_laeufer:o.id});
    }
    // STUFE 1: MINI-STUN beim Fehlschlag (weicher Deckel: 35 % Tempo, kein Stopp), Puste, Abklingzeit.
    if(K.s1 && K.dosis>0){
      const s=KB.missStolper*h*K.dosis;
      u.stolper=Math.max(u.stolper||0,s);
      u.reserve=Math.max(0,u.reserve-KB.missReserve*h*K.dosis);
      u.tackleCd=Math.max(u.tackleCd,(TA.tackleCd??1.8)+(KB.missCd-(TA.tackleCd??1.8))*K.dosis);
      kontaktZaehle(u,"ministun"); kontaktZaehle(u,"zeitBezahlt",s*KB.verlustStolper);
      schwebe({x:camX(u.pos),y:bahnY(u.bahnZ)-34,txt:"ins Leere!",life:.9,crit:false,_laeufer:u.id});
    }
    feedRoutine(o.seite,weicht?o.n+" sieht "+u.n+" kommen und lässt ihn ins Leere laufen."
                               :o.n+" steckt den Rempler weg."+(K.s1?" "+u.n+" kommt aus dem Tritt.":""));
  }
    const clamp=(v)=>Math.max(0,Math.min(100,Math.round(v)));
  // "natürlich" heisst: die Persoenlichkeit entscheidet. Genau der Kniff aus dem Vorbild —
  // man stellt nur ein, was einen wirklich stoert, der Rest bleibt Charakter.
  const takt={};
  // PERSOENLICHKEIT WAEHLT ZIEL UND MUT, DAS HANDWERK IST FUER ALLE GLEICH (P1, 07.10.,
  // docs/design/arena-zielwahl-opus-empfehlung-02-10.md Abschnitt 4.1, von Chris freigegeben).
  //
  // "Persoenlichkeit" steuert in der Arena vier Kanaele: Zielneigung (PERSZIEL), Haltung (h),
  // Zusammenhalt (z) und Bindung (b). Die kontrafaktische Zerlegung (dort Abschnitt 2) zeigt:
  // die eignungsfremde Fehlordnung tragen NICHT Zielneigung und Haltung, sondern z und b —
  // der Draufgaenger ("eigen"/"opportun") lief allein ueber das Feld, zielte staendig um und
  // liess sich von jedem Abfaenger stellen, und verlor damit Menge statt nur Stil.
  //
  // Eine Disziplin erklaert ueber `ARENA_ART[d].persHandwerk` (Liste aus "z"/"b"), welche dieser
  // Skalen bei ihr Handwerk sind; die stehen dann fuer alle sechs Persoenlichkeiten auf der
  // Skalenmitte "ausgewogen" (gemessen V9 bzw. V5 — "zielstrebig" als Mitte waere messbar
  // schlechter, Dokument 2.1). Zielneigung und Haltung bleiben Charakter, die manuellen
  // Taktik-Regler (`takt`) gehen weiter vor. Fehlt das Feld (jede Nicht-Arena-Disziplin, oder
  // eine Arena-Disziplin mit `[]`), liefert persDefVon() exakt PERSDEF — bit-identisch.
  // PERSDEF selbst bleibt unveraendert (das Sandsack-Finale liest es direkt).
  //
  // BEWUSST NICHT K1 (arena-zielwahl-umsetzung.md, zweimal gescheitert): die Zielvielfalt
  // bleibt vollstaendig erhalten, und an keiner Stelle wird die Eignung gelesen.
  const HANDWERK_MITTE={z:"ausgewogen",b:"ausgewogen"};
  function persDefVon(pk,dId){
    const def=PERSDEF[pk]||PERSDEF.duellant;
    const frei=(dId&&ARENA_ART[dId]&&ARENA_ART[dId].persHandwerk)||[];
    if(!frei.length)return def;
    return {h:def.h,
            z:frei.includes("z")?HANDWERK_MITTE.z:def.z,
            b:frei.includes("b")?HANDWERK_MITTE.b:def.b};
  }
  function behav(name,dId){
    const pk=persOf[name]||"duellant",def=persDefVon(pk,dId),t=takt[name]||{};
    const h=t.h||def.h, z=t.z||def.z, b=t.b||def.b;
    return{
      h,z,b,
      // Formationstreue steigt mit "Zusammenhalt", Opportunismus faellt mit "Bindung",
      // Selbsterhaltung faellt mit "Haltung".
      form:Math.round(SK(ZUSAMMEN,z)*100),
      opp:Math.round((1-SK(BINDUNG,b))*100),
      selb:Math.round((1-SK(HALTUNG,h))*100),
      ziel:PERS[pk].ziel
    };
  }
  // Beschreibende Neigungen — wie „Composed · Map-aware" bei Eslabong, nur abgeleitet.
  function neigungen(b){
    const o=[];
    o.push(b.form>=70?"Linientreu":b.form<=30?"Eigenmächtig":"Beweglich");
    o.push(b.opp>=70?"Wechselhaft":b.opp<=25?"Tunnelblick":"Aufmerksam");
    o.push(b.selb>=70?"Vorsichtig":b.selb<=20?"Todesmutig":"Besonnen");
    return o.join(" · ");
  }
  // ===================================================================================
  // SLOTS STATT REIHEN.
  //
  // Front/Mitte/Backrow waren meine Erfindung. Das Spiel hat laengst echte Slot-Rollen
  // (lib/lineups/matchday-slot-roles.ts), und die sagen mehr: sie legen fest, WELCHE
  // Attribute in diesem Slot zaehlen. Ein Vanguard wird nach Power und Health bewertet,
  // ein Shotcaller nach Charisma und Intelligence. Damit beeinflusst der Slot die
  // Grundwerte des Spielers, statt nur zu sagen, wo er steht.
  //
  // Die Profile werden nicht nachgebaut und auch nicht mehr abgeschrieben, sondern
  // ERZEUGT: scripts/generiere-arena-daten.ts liest die echten Quellen des Spiels und
  // schreibt den Block unten. Abschreiben ging bei zwei Disziplinen noch; bei zwanzig
  // sind es ueber 1400 Zahlen, die lautlos auseinanderlaufen koennen.
  //
  //   npx tsx scripts/generiere-arena-daten.ts --schreiben
  //
  // Was das Skript NICHT kennt, sind Reihe und Befehl je Slot — das ist Inszenierung
  // dieses Entwurfs, keine Spielregel. Die stehen deshalb unter SLOT_ZUSATZ direkt
  // hinter dem erzeugten Block und ueberleben jeden Lauf.
  // <<< GENERIERT: arena-daten — nicht von Hand ändern
  // Erzeugt von scripts/generiere-arena-daten.ts aus den echten Quellen des Spiels:
  //   lib/player-generator/official-discipline-weights.ts  (Gewichtsmatrizen)
  //   lib/player-generator/spiel-eignung-overrides.ts      (Spiel-Eignung, heute Mini-DM)
  //   lib/lineups/matchday-slot-roles.ts                   (Slot-Rollen, inkl. Mini-DM-FFA-
  //     Rollen je Kadergroesse k=2..6, PR 2 des 6-PR-Plans 21.10.; Battlefield-Rollen
  //     je Kadergroesse k=2..6, eigene Zusammensetzung je k, 27.10.)
  // Wer hier etwas von Hand ändert, verliert es beim nächsten Lauf.
  const BASIS_JE_DISC={
    "tdm": {power:28,health:20,stamina:14,spirit:12,charisma:10,determination:6,intelligence:6,awareness:2,torment:2},
    "mini-dm": {torment:21,health:18,power:14,stamina:14,will:12,dexterity:9,intelligence:6,spirit:6},
    "battlefield": {charisma:20,intelligence:16,spirit:16,torment:12,power:10,awareness:10,health:8,determination:4,stamina:4},
    "gewichtheben": {power:28,charisma:23,health:16,determination:12,will:7,speed:6,dexterity:6,stamina:2},
    "climbing": {stamina:26,determination:16,speed:12,dexterity:12,health:10,power:8,awareness:8,will:8},
    "staffel": {speed:24,stamina:16,spirit:16,awareness:12,charisma:10,dexterity:8,will:8,determination:4,health:2},
    "time-trial": {dexterity:25,speed:22,intelligence:18,stamina:15,awareness:12,power:5,torment:3},
    "spurt": {speed:18,determination:15,will:14,torment:14,dexterity:12,power:10,awareness:7,health:6,stamina:4},
    "tennis": {intelligence:22,awareness:20,spirit:18,stamina:12,dexterity:12,determination:6,speed:6,charisma:4},
    "hockey": {power:18,health:18,speed:12,spirit:12,stamina:10,torment:10,awareness:8,determination:4,dexterity:4,will:4},
    "showcase": {charisma:27,spirit:16,determination:14,power:11,intelligence:10,dexterity:9,speed:8,health:3,torment:2},
    "speed-schach": {intelligence:28,awareness:21,determination:14,will:14,speed:10,dexterity:7,charisma:6},
    "takeshis-castle": {will:22,determination:18,charisma:14,intelligence:11,awareness:8,torment:7,stamina:6,dexterity:6,health:4,speed:4},
    "breaking": {will:28,torment:22,health:18,power:10,determination:10,stamina:8,dexterity:2,intelligence:2},
    "wettessen": {will:26,health:22,stamina:22,determination:16,intelligence:8,torment:6},
    "basketball": {spirit:22,intelligence:16,awareness:14,charisma:11,speed:10,dexterity:8,power:7,stamina:6,torment:6},
    "football": {spirit:25,torment:16,health:14,awareness:11,will:10,determination:8,power:6,stamina:6,charisma:4},
    "eiskunstlauf": {charisma:28,dexterity:18,spirit:16,awareness:14,speed:10,intelligence:8,determination:6},
    "fechten": {torment:25,dexterity:20,speed:16,awareness:15,power:10,determination:6,health:4,intelligence:4},
    "i-spy": {intelligence:18,torment:17,spirit:13,will:12,charisma:9,determination:8,speed:8,dexterity:8,awareness:5,health:2}
  };
  // =====================================================================================
  // OBERFLAECHEN-EFFEKTE (08.11., docs/design/oberflaechen-effekte-konzept-08-11.md, Stufe 1-3).
  // Eine Kulissen-Variante ist ein kleiner, NULLSUMMIGER Versatz auf die Matrixgewichte
  // (W_variante = W_matrix + K[d][v], Konzept 2.1) -- die Matrix selbst bleibt unangetastet
  // (BASIS_JE_DISC oben, PP_MATRIX_JE_DISC weiter unten, lib/player-generator/official-discipline-weights.ts).
  // Der Oberflaechenwert eines Spielers ist OW = Summe K[k]*a[k]/100, gedeckelt auf +/-deckel
  // Eignungspunkte (Regel 9). Weil Summe K = 0, haengt OW nur von der FORM des Profils ab, nicht
  // von seiner Hoehe: ein Spezialist fuer diesen Platz bekommt plus, ein gleichmaessiger Spieler
  // null -- der Effekt sitzt im Mittelfeld, nicht an der Spitze (Konzept 3.3).
  //
  // WO ES WIRKT (Buehne): OW wird ADDITIV auf JEDEN Rezept-Sub-Skill gelegt (bauBuehne, setz).
  // Das ist dasselbe wie "alle Attribute dieses Spielers um OW heben" (mische() ist ein
  // normierter Mittelwert) und verschiebt die mechanisch wirksamen Attributanteile damit um
  // genau K -- Anzeige = Mechanik per Konstruktion, gemessen mit einflussVon(...,{kulisse,
  // ziel:"variante"}). Bewusst KEIN Faktor auf einzelne Kanaele (Konzept 2.3: ein Faktor auf
  // einen toten Kanal wie AUSDAUER bewirkt nichts).
  //
  // DIE ZEILE UNTEN IST STRIKTES JSON und wird von tests/arena-kulisse.test.ts gegen
  // lib/battle/arena-kulisse.ts geprueft (gleiche Varianten, gleiche Reihenfolge, gleiche Zahlen).
  // Die Reihenfolge der Varianten MUSS der in battle-mode.kulissen.js entsprechen (dieselbe
  // Hash-Wahl liest denselben Index). Ohne Eintrag hier hat eine Disziplin keinen Effekt und
  // bleibt bit-identisch zu vorher.
  const KULISSEN_PROFILE={"tennis":{"deckel":5,"varianten":["court","riviera","dach"],"profil":{"court":{"awareness":3,"speed":3,"intelligence":1,"stamina":-4,"dexterity":-1,"determination":-2},"riviera":{"awareness":-2,"speed":-3,"intelligence":-2,"stamina":4,"dexterity":3,"determination":1,"charisma":-1},"dach":{"awareness":-1,"intelligence":1,"dexterity":-2,"determination":1,"charisma":1}}}};
  // Sonden-Pinning (Konzept Abschnitt 7): einflussVon(...,{kulisse}) / disziplinProbe({kulisse})
  // setzen das fuer die Dauer der Messung. null = normale Wahl (gebucht oder Hash).
  let kulisseSondenPin=null;
  // Dieselbe Hash-Wahl wie kulisseWaehlen() weiter unten (FNV-1a ueber den Text, dann
  // ispyMischeHash) -- bit-identisch zu lib/battle/arena-kulisse.ts `kulisseHash`. Vorrang:
  // Sonden-Pin, dann die vom Host/Runner GEBUCHTE Variante (`kulisseByDisciplineId`, aus
  // waehleKulisseFuerFixture() -- dieselbe Variante, die Spielplan und Picker zeigen), zuletzt
  // der eigene Hash aus Disziplin|Saat|Heim|Gast|Spieltag.
  function kulisseSpielId(d,saat){
    const P=KULISSEN_PROFILE[d];
    if(!P)return null;
    // "aus" = Referenzlauf ohne Oberflaechen-Effekt (der Stand vor dem 08.11.), nur fuer Sonden.
    if(kulisseSondenPin==="aus")return null;
    if(kulisseSondenPin&&P.varianten.includes(kulisseSondenPin))return kulisseSondenPin;
    // Test-Pin aus der Variantenzeile (nur Test-/Aufstellungsansicht; im Spieltag immer null): gezeigt =
    // simuliert, sonst saehe man Riviera und bekaeme die Effekte des Hash-Platzes.
    if(typeof kulisseQaId==="string"&&P.varianten.includes(kulisseQaId))return kulisseQaId;
    const gebucht=echterKader&&echterKader.kulisseByDisciplineId&&echterKader.kulisseByDisciplineId[d];
    if(typeof gebucht==="string"&&P.varianten.includes(gebucht))return gebucht;
    const meta=(echterKader&&echterKader.meta)||{};
    const schluessel=[d, saat==null?"":String(saat), meta.heimTeamId||"", meta.gastTeamId||"", meta.spieltag??""].join("|");
    return P.varianten[ispyMischeHash(normalisiereSaat(schluessel))%P.varianten.length];
  }
  // OW roh (ungedeckelt) und gedeckelt. `a` sind die Attribute, aus denen auch die Sub-Skills
  // entstehen (gehoben(p): inkl. Messhebung; der flache Mutator ist wegen Summe K = 0 neutral).
  function kulisseOW(a,d,id){
    const P=KULISSEN_PROFILE[d]; const K=P&&P.profil[id];
    if(!K)return 0;
    let s=0; for(const k in K)s+=K[k]*(a[k]||0)/100;
    return Math.max(-P.deckel,Math.min(P.deckel,s));
  }
  const SLOTS_JE_DISC={
    "tdm":[
      {id:"vanguard",label:"Vanguard",text:"Oeffnet Teamfights mit Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:33.4,health:23.4,stamina:11.5,spirit:9.9,charisma:8.3,determination:5,intelligence:5,awareness:1.8,torment:1.8}},
      {id:"skirmisher",label:"Skirmisher",text:"Sucht schnelle Picks und haelt Tempo im Fight.",gross:"stamina",klein:"spirit",last:"health",mueh:"medium",profil:{power:24.5,stamina:19.4,health:17.5,spirit:15.4,charisma:8.8,determination:5.3,intelligence:5.3,awareness:1.8,torment:1.8}},
      {id:"shotcaller",label:"Shotcaller",text:"Ordnet den Fight über Intelligence und Charisma.",gross:"charisma",klein:"intelligence",last:"power",mueh:"low",profil:{power:25.6,health:18.3,charisma:14.4,stamina:12.8,spirit:11,intelligence:8.7,determination:5.5,awareness:1.9,torment:1.9}},
      {id:"holdline",label:"Hold Line",text:"Stabilisiert knappe Phasen mit Health und Determination.",gross:"health",klein:"determination",last:"stamina",mueh:"medium",profil:{health:25.4,power:24.8,stamina:12.5,spirit:10.7,charisma:8.9,determination:8.7,intelligence:5.4,awareness:1.9,torment:1.9}},
      {id:"rallypoint",label:"Rally Point",text:"Hebt Team-Momentum über Spirit und Charisma.",gross:"spirit",klein:"charisma",last:"power",mueh:"low",profil:{power:24.7,health:17.7,spirit:17.3,charisma:13.4,stamina:12.4,determination:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
      {id:"breaker",label:"Breaker",text:"Bricht Widerstand mit Power und Torment.",gross:"power",klein:"stamina",last:"awareness",mueh:"high",profil:{power:35,health:17.7,stamina:15.4,spirit:7.7,intelligence:6.3,charisma:6.2,determination:6.1,awareness:2.8,torment:2.8}}
    ],
    "mini-dm":[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"dexterity",last:"will",mueh:"medium",profil:{torment:26.4,health:15.7,dexterity:12.4,power:12.2,stamina:12.2,will:10.5,intelligence:5.3,spirit:5.3}},
      {id:"trickfighter",label:"Trick Fighter",text:"Findet Winkel über Dexterity und Will.",gross:"dexterity",klein:"will",last:"health",mueh:"medium",profil:{torment:19,health:16.3,will:15.4,dexterity:13,power:12.7,stamina:12.7,intelligence:5.5,spirit:5.5}},
      {id:"ironguard",label:"Iron Guard",text:"Bleibt im Chaos stehen und frisst Druck.",gross:"stamina",klein:"health",last:"torment",mueh:"high",profil:{torment:20.4,stamina:18.9,health:16.7,power:13.7,will:11.7,intelligence:8,spirit:8,dexterity:2.8}}
    ],
    "battlefield":[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"fieldcontrol",label:"Field Control",text:"Kontrolliert Raum über Intelligence und Spirit — erobert schneller als der Durchschnitt und drängt Fortschritt an eigenen Punkten zurück.",gross:"intelligence",klein:"spirit",last:"power",mueh:"low",profil:{intelligence:21.4,spirit:19.4,charisma:17.3,torment:10.4,power:8.7,awareness:8.7,health:7,determination:3.5,stamina:3.5}},
      {id:"commander",label:"Commander",text:"Fuehrt grosse Situationen über Charisma und Intelligence — geht selbst auf die Punkte und erobert schneller als der Durchschnitt.",gross:"charisma",klein:"intelligence",last:"health",mueh:"low",profil:{charisma:25.4,intelligence:19.4,spirit:13.7,torment:10.3,power:8.6,awareness:8.6,health:6.9,determination:3.5,stamina:3.5}},
      {id:"spotter",label:"Spotter",text:"Liest Lücken über Awareness und Intelligence — rotiert zu unbewachten Punkten und nimmt neutrale Punkte besonders schnell.",gross:"awareness",klein:"intelligence",last:"power",mueh:"low",profil:{intelligence:19.4,charisma:17.8,awareness:14.4,spirit:14.3,torment:10.7,power:9,health:7.2,determination:3.6,stamina:3.6}},
      {id:"disruptor",label:"Disruptor",text:"Stoert gegnerische Plaene mit Torment und Awareness — baut gegnerischen Eroberungsfortschritt auch an umkämpften Punkten ab.",gross:"torment",klein:"awareness",last:"health",mueh:"medium",profil:{charisma:17.7,torment:17.3,intelligence:14.2,spirit:14.2,awareness:13.4,power:8.9,health:7.1,determination:3.6,stamina:3.6}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"health",klein:"spirit",last:"torment",mueh:"medium",profil:{charisma:23.9,spirit:20.1,health:12.6,power:10.4,torment:7.8,intelligence:7.2,determination:6.1,stamina:6.1,awareness:5.9}}
    ],
    "gewichtheben":[
      {id:"poweropener",label:"Power Opener",text:"Setzt die Basis über maximale Power.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:33.4,health:19.4,charisma:19.2,determination:10.1,will:5.9,speed:5.1,dexterity:5.1,stamina:1.8}},
      {id:"safelift",label:"Safe Lift",text:"Sichert Punkte über Health und Determination.",gross:"health",klein:"determination",last:"power",mueh:"low",profil:{power:24.4,health:21.4,charisma:20.1,determination:15.4,will:6.2,speed:5.3,dexterity:5.3,stamina:1.8}},
      {id:"pressurelift",label:"Pressure Lift",text:"Geht aggressiv in schwere Versuche.",gross:"charisma",klein:"power",last:"health",mueh:"high",profil:{power:31.4,charisma:28.4,health:13,determination:9.8,will:5.8,speed:5,dexterity:5,stamina:1.8}},
      {id:"technicallift",label:"Technical Lift",text:"Belohnt saubere Ausfuehrung über Dexterity und Speed.",gross:"dexterity",klein:"speed",last:"power",mueh:"medium",profil:{power:26.3,charisma:21.6,health:15,determination:11.3,speed:8.7,dexterity:8.7,will:6.6,stamina:1.9}},
      {id:"gripanchor",label:"Grip Anchor",text:"Haelt über Will und Determination, wenn es eng wird.",gross:"determination",klein:"will",last:"health",mueh:"medium",profil:{power:25.7,charisma:21.1,determination:15.4,health:14.7,will:10.1,speed:5.6,dexterity:5.6,stamina:1.9}},
      {id:"finalattempt",label:"Final Attempt",text:"Lebt vom grossen Moment und Charisma.",gross:"charisma",klein:"will",last:"stamina",mueh:"medium",profil:{charisma:27.6,power:26.8,health:12.5,determination:10,will:7.4,speed:6.4,dexterity:6.4,stamina:2.8}}
    ],
    "climbing":[
      {id:"routereader",label:"Route Reader",text:"Findet die Linie über Determination und Awareness.",gross:"determination",klein:"awareness",last:"stamina",mueh:"low",profil:{stamina:22.9,determination:21.4,awareness:11.4,speed:10.6,dexterity:10.6,health:8.9,power:7.1,will:7.1}},
      {id:"gripspecialist",label:"Grip Specialist",text:"Braucht Dexterity und Power für harte Zuege.",gross:"dexterity",klein:"power",last:"health",mueh:"medium",profil:{stamina:23.1,dexterity:17.3,determination:14.2,power:11.4,speed:10.7,health:8.9,awareness:7.2,will:7.2}},
      {id:"paceclimber",label:"Pace Climber",text:"Haelt Tempo über Stamina und Speed.",gross:"stamina",klein:"speed",last:"will",mueh:"medium",profil:{stamina:31.4,speed:15.4,determination:13.7,dexterity:10.3,health:8.6,power:6.9,awareness:6.9,will:6.9}},
      {id:"endurancewall",label:"Endurance Wall",text:"Klettert stabil über Stamina und Health.",gross:"stamina",klein:"health",last:"dexterity",mueh:"high",profil:{stamina:31.4,determination:13.7,health:13.4,speed:10.3,dexterity:10.3,power:6.9,awareness:6.9,will:6.9}},
      {id:"dynamicmove",label:"Dynamic Move",text:"Sucht explosive Zuege über Speed und Dexterity.",gross:"speed",klein:"dexterity",last:"determination",mueh:"medium",profil:{stamina:22.9,speed:17.3,dexterity:15.4,determination:14.1,health:8.9,power:7.1,awareness:7.1,will:7.1}},
      {id:"summitpush",label:"Summit Push",text:"Zieht den Schluss über Determination und Will.",gross:"will",klein:"determination",last:"stamina",mueh:"high",profil:{stamina:24.3,determination:18.8,will:12.8,health:11.3,power:8.5,awareness:8.5,dexterity:8.1,speed:7.6}}
    ],
    "staffel":[
      {id:"startrunner",label:"Start Runner",text:"Bringt die Staffel mit Speed in Position.",gross:"speed",klein:"stamina",last:"awareness",mueh:"medium",profil:{speed:29.4,stamina:19.4,spirit:13.5,awareness:10.2,charisma:8.5,dexterity:6.8,will:6.8,determination:3.5,health:1.8}},
      {id:"tempolink",label:"Tempo Link",text:"Haelt Zwischenzeiten über Stamina und Spirit.",gross:"stamina",klein:"spirit",last:"speed",mueh:"medium",profil:{stamina:21.4,speed:20.7,spirit:19.4,awareness:10.4,charisma:8.7,dexterity:7,will:7,determination:3.5,health:1.8}},
      {id:"batontech",label:"Baton Tech",text:"Sichert Wechsel über Awareness und Dexterity.",gross:"awareness",klein:"dexterity",last:"stamina",mueh:"low",profil:{speed:21.3,awareness:17.3,stamina:14.2,spirit:14.2,dexterity:11.4,charisma:8.9,will:7.2,determination:3.6,health:1.9}},
      {id:"curverunner",label:"Curve Runner",text:"Braucht Speed und Will für schwierige Abschnitte.",gross:"speed",klein:"will",last:"dexterity",mueh:"medium",profil:{speed:29.4,stamina:13.9,spirit:13.9,will:11.4,awareness:10.4,charisma:8.7,dexterity:7,determination:3.5,health:1.8}},
      {id:"chaserunner",label:"Chase Runner",text:"Jagt Rückstände mit Spirit und Speed.",gross:"spirit",klein:"speed",last:"stamina",mueh:"high",profil:{speed:27.4,spirit:21.4,stamina:13.5,awareness:10.2,charisma:8.5,dexterity:6.8,will:6.8,determination:3.5,health:1.8}},
      {id:"anchor",label:"Anchor",text:"Schliesst die Staffel über Spirit und Charisma.",gross:"charisma",klein:"spirit",last:"stamina",mueh:"medium",profil:{charisma:16.7,speed:15.8,stamina:13.6,spirit:13.6,awareness:13.5,dexterity:8.9,will:8.8,determination:6.3,health:2.9}}
    ],
    "time-trial":[
      {id:"pacer",label:"Pacer",text:"Haelt die Linie über Dexterity und Speed.",gross:"dexterity",klein:"speed",last:"stamina",mueh:"medium",profil:{dexterity:30.4,speed:25.4,intelligence:14.9,stamina:12.5,awareness:10,power:4.2,torment:2.6}},
      {id:"linereader",label:"Line Reader",text:"Findet Sekunden über Intelligence und Awareness.",gross:"intelligence",klein:"awareness",last:"speed",mueh:"low",profil:{intelligence:23.4,dexterity:21.8,speed:19.2,awareness:15.4,stamina:13.1,power:4.4,torment:2.7}},
      {id:"aerodrive",label:"Aero Drive",text:"Drueckt Geschwindigkeit über Speed.",gross:"speed",klein:"dexterity",last:"intelligence",mueh:"medium",profil:{dexterity:28.4,speed:27.4,intelligence:14.9,stamina:12.5,awareness:10,power:4.2,torment:2.6}},
      {id:"splitcontrol",label:"Split Control",text:"Kontrolliert Zwischenzeiten über Intelligence.",gross:"intelligence",klein:"stamina",last:"dexterity",mueh:"low",profil:{intelligence:23.4,dexterity:21.6,speed:19,stamina:18.4,awareness:10.4,power:4.4,torment:2.7}},
      {id:"risksegment",label:"Risk Segment",text:"Nimmt Risiko über Dexterity und Torment.",gross:"dexterity",klein:"torment",last:"awareness",mueh:"high",profil:{dexterity:30.4,speed:19.9,intelligence:16.3,stamina:13.6,awareness:10.9,power:4.6,torment:4.5}},
      {id:"finishkick",label:"Finish Kick",text:"Holt den Schluss über Speed und Power.",gross:"stamina",klein:"awareness",last:"stamina",mueh:"high",profil:{speed:21.1,stamina:20,dexterity:17.4,awareness:15.3,intelligence:15.1,power:8.1,torment:3}}
    ],
    "spurt":[
      {id:"blockstart",label:"Block Start",text:"Explodiert aus dem Start über Speed und Determination.",gross:"speed",klein:"determination",last:"stamina",mueh:"high",profil:{speed:23.4,determination:18.4,will:12.1,torment:12.1,dexterity:10.4,power:8.7,awareness:6.1,health:5.3,stamina:3.5}},
      {id:"acceleration",label:"Acceleration",text:"Baut Tempo über Speed und Torment auf.",gross:"speed",klein:"torment",last:"health",mueh:"medium",profil:{speed:23.4,torment:17.4,determination:13,will:12.1,dexterity:10.4,power:8.7,awareness:6.1,health:5.3,stamina:3.5}},
      {id:"topspeed",label:"Top Speed",text:"Maximiert Endtempo über Speed und Will.",gross:"speed",klein:"will",last:"determination",mueh:"high",profil:{speed:23.4,will:17.4,determination:13,torment:12.1,dexterity:10.4,power:8.7,awareness:6.1,health:5.3,stamina:3.5}},
      {id:"lanecontrol",label:"Lane Control",text:"Bleibt sauber über Dexterity und Awareness.",gross:"dexterity",klein:"awareness",last:"speed",mueh:"low",profil:{dexterity:17.3,speed:16.1,determination:13.4,will:12.5,torment:12.5,awareness:10.1,power:9,health:5.4,stamina:3.6}},
      {id:"drivephase",label:"Drive Phase",text:"Drueckt die Mitte über Determination und Power.",gross:"determination",klein:"power",last:"stamina",mueh:"medium",profil:{determination:20.4,speed:15.8,power:13.4,will:12.3,torment:12.3,dexterity:10.6,awareness:6.2,health:5.3,stamina:3.6}},
      {id:"photofinish",label:"Photo Finish",text:"Braucht Nerven und Torment für den letzten Meter.",gross:"will",klein:"torment",last:"speed",mueh:"medium",profil:{will:17.5,torment:17.5,dexterity:12.9,determination:11.8,power:11.5,health:9.5,awareness:7.4,stamina:6.2,speed:5.9}}
    ],
    "tennis":[
      {id:"serve",label:"Serve",text:"Setzt Druck über Awareness und Spirit.",gross:"awareness",klein:"spirit",last:"stamina",mueh:"medium",profil:{awareness:25.4,spirit:21.4,intelligence:18.7,stamina:10.3,dexterity:10.3,determination:5.2,speed:5.2,charisma:3.5}},
      {id:"return",label:"Return",text:"Liest Aufschlaege über Intelligence und Awareness.",gross:"intelligence",klein:"awareness",last:"dexterity",mueh:"low",profil:{intelligence:27.4,awareness:23.4,spirit:15.2,stamina:10.2,dexterity:10.2,determination:5.1,speed:5.1,charisma:3.5}},
      {id:"rallycontrol",label:"Rally Control",text:"Haelt Ballwechsel über Intelligence und Stamina.",gross:"intelligence",klein:"stamina",last:"spirit",mueh:"medium",profil:{intelligence:27.4,awareness:17.2,spirit:15.5,stamina:15.4,dexterity:10.4,determination:5.3,speed:5.3,charisma:3.5}},
      {id:"netpressure",label:"Net Pressure",text:"Greift über Dexterity und Speed an.",gross:"dexterity",klein:"speed",last:"awareness",mueh:"medium",profil:{intelligence:19.8,awareness:18,dexterity:17.3,spirit:16.2,stamina:10.9,speed:8.7,determination:5.5,charisma:3.7}},
      {id:"matchiq",label:"Match IQ",text:"Gewinnt Muster über Intelligence und Determination.",gross:"intelligence",klein:"determination",last:"stamina",mueh:"low",profil:{intelligence:27.4,awareness:17.7,spirit:16,stamina:10.7,dexterity:10.7,determination:8.7,speed:5.4,charisma:3.6}},
      {id:"tiebreak",label:"Tiebreak Clutch",text:"Braucht Spirit und Awareness im Druckmoment.",gross:"spirit",klein:"stamina",last:"determination",mueh:"high",profil:{spirit:23.7,awareness:18.2,stamina:14.6,dexterity:13.2,intelligence:11.3,speed:6.4,determination:6.3,charisma:6.2}}
    ],
    "hockey":[
      {id:"powerforward",label:"Power Forward",text:"Geht dahin, wo es weh tut.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:21.2,health:19,spirit:10.7,speed:10.4,stamina:8.9,torment:8.8,awareness:6.3,determination:3.9,dexterity:3.9,will:3.9}},
      {id:"defensivewall",label:"Defensive Wall",text:"Schliesst Raeume über Health und Spirit.",gross:"spirit",klein:"health",last:"speed",mueh:"medium",profil:{health:20.8,spirit:16,power:14,speed:10.6,stamina:9,torment:9,awareness:6.4,determination:4,dexterity:4,will:4}},
      {id:"goaltender",label:"Goaltender",text:"Steht im Tor und haelt den Kasten sauber über Health und Awareness.",gross:"health",klein:"awareness",last:"dexterity",mueh:"low",profil:{health:26,power:18,speed:12,awareness:12,spirit:12,stamina:10,torment:10,determination:4,dexterity:4,will:4}},
      {id:"playmaker",label:"Playmaker",text:"Verbindet Linien über Power und Awareness.",gross:"awareness",klein:"power",last:"health",mueh:"medium",profil:{power:19.4,health:14.3,spirit:11.3,speed:11,awareness:10.5,stamina:9.3,torment:9.3,determination:4.1,dexterity:4.1,will:4.1}},
      {id:"transition",label:"Transition Runner",text:"Dreht Tempo über Speed und Stamina.",gross:"speed",klein:"stamina",last:"power",mueh:"high",profil:{speed:17.5,power:14.3,health:14.1,stamina:13.8,spirit:11.1,torment:9.1,awareness:6.5,determination:4,dexterity:4,will:4}},
      {id:"slotfinisher",label:"Slot Finisher",text:"Schliesst Chancen über Power und Torment.",gross:"torment",klein:"power",last:"health",mueh:"medium",profil:{power:21.2,health:13.9,torment:13.8,spirit:10.9,speed:10.6,stamina:9,awareness:6.4,determination:4,dexterity:4,will:4}}
    ],
    "showcase":[
      {id:"stagelead",label:"Stage Lead",text:"Traegt die Show über Charisma.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:32.4,spirit:19.4,determination:11.7,power:9.3,intelligence:8.4,dexterity:7.6,speed:6.8,health:2.6,torment:1.8}},
      {id:"crowdhook",label:"Crowd Hook",text:"Holt Publikum über Charisma und Showcase-Power.",gross:"charisma",klein:"power",last:"intelligence",mueh:"low",profil:{charisma:32.4,power:14.4,spirit:13.6,determination:11.9,intelligence:8.6,dexterity:7.7,speed:6.9,health:2.7,torment:1.8}},
      {id:"styletech",label:"Style Tech",text:"Belohnt saubere Details über Determination und Dexterity.",gross:"determination",klein:"dexterity",last:"charisma",mueh:"medium",profil:{charisma:23.8,determination:19.4,spirit:14.1,dexterity:12.4,power:9.7,intelligence:8.9,speed:7.1,health:2.7,torment:1.9}},
      {id:"controlbeat",label:"Control Beat",text:"Fuehrt Rhythmus über Intelligence.",gross:"intelligence",klein:"determination",last:"power",mueh:"low",profil:{charisma:24.1,determination:17.4,intelligence:14.4,spirit:14.3,power:9.9,dexterity:8.1,speed:7.2,health:2.8,torment:1.9}},
      {id:"bigmoment",label:"Big Moment",text:"Lebt von Charisma und Spirit im Spotlight.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:32.4,spirit:19.4,determination:11.7,power:9.3,intelligence:8.4,dexterity:7.6,speed:6.8,health:2.6,torment:1.8}},
      {id:"finale",label:"Finale",text:"Setzt den Schlussakzent über Spirit.",gross:"speed",klein:"spirit",last:"power",mueh:"medium",profil:{charisma:17,spirit:15.1,power:13.5,speed:13.3,determination:11.8,intelligence:11.3,dexterity:10.6,health:4.6,torment:2.9}}
    ],
    "speed-schach":[
      {id:"openingprep",label:"Opening Prep",text:"Kommt über Intelligence und Awareness ins Spiel.",gross:"intelligence",klein:"awareness",last:"will",mueh:"low",profil:{intelligence:33.4,awareness:24.4,determination:11.5,will:11.5,speed:8.3,dexterity:5.8,charisma:5}},
      {id:"patternread",label:"Pattern Read",text:"Erkennt Muster über Awareness und Intelligence.",gross:"awareness",klein:"intelligence",last:"speed",mueh:"low",profil:{intelligence:31.4,awareness:26.4,determination:11.5,will:11.5,speed:8.3,dexterity:5.8,charisma:5}},
      {id:"clockpressure",label:"Clock Pressure",text:"Spielt Uhrdruck über Will und Speed.",gross:"will",klein:"speed",last:"intelligence",mueh:"medium",profil:{intelligence:24.7,will:19.4,awareness:18.5,speed:13.4,determination:12.4,dexterity:6.2,charisma:5.4}},
      {id:"calculation",label:"Calculation Core",text:"Rechnet Linien über Intelligence.",gross:"determination",klein:"intelligence",last:"awareness",mueh:"low",profil:{intelligence:22.5,determination:20.6,awareness:14.7,will:13.6,dexterity:10.1,speed:10,charisma:8.6}}
    ],
    "takeshis-castle":[
      {id:"gatecrash",label:"Gate Crash",text:"Oeffnet Hindernisse über Will und Determination.",gross:"will",klein:"determination",last:"health",mueh:"high",profil:{will:27.4,determination:21.4,charisma:11.8,intelligence:9.3,awareness:6.8,torment:6,stamina:5.1,dexterity:5.1,health:3.5,speed:3.5}},
      {id:"balancerun",label:"Balance Run",text:"Bleibt sauber über Intelligence und Dexterity.",gross:"intelligence",klein:"dexterity",last:"will",mueh:"medium",profil:{will:19.9,determination:16.3,intelligence:15.9,charisma:12.7,dexterity:8.7,awareness:7.3,torment:6.4,stamina:5.5,health:3.7,speed:3.7}},
      {id:"trapreader",label:"Trap Reader",text:"Liest Fallen über Awareness und Intelligence.",gross:"awareness",klein:"intelligence",last:"determination",mueh:"low",profil:{will:20,determination:16.4,intelligence:14.4,charisma:12.8,awareness:11.5,torment:6.4,stamina:5.5,dexterity:5.5,health:3.7,speed:3.7}},
      {id:"ironwill",label:"Iron Will",text:"Beisst sich über Will durch.",gross:"will",klein:"health",last:"dexterity",mueh:"high",profil:{will:27.4,determination:16.2,charisma:12.6,intelligence:9.9,awareness:7.2,torment:6.3,health:5.8,stamina:5.5,dexterity:5.5,speed:3.7}},
      {id:"chaosdodge",label:"Chaos Dodge",text:"Ueberlebt Unordnung über Charisma und Torment.",gross:"charisma",klein:"torment",last:"awareness",mueh:"medium",profil:{will:19.5,charisma:19.4,determination:16,torment:10.1,intelligence:9.8,awareness:7.2,stamina:5.4,dexterity:5.4,health:3.6,speed:3.6}},
      {id:"finalwall",label:"Final Wall",text:"Braucht Determination und Will im letzten Hindernis.",gross:"determination",klein:"stamina",last:"health",mueh:"high",profil:{determination:21.7,will:17.7,charisma:14.7,stamina:9,awareness:8,torment:6.8,intelligence:6.7,speed:5.9,dexterity:5.9,health:3.8}}
    ],
    "breaking":[
      {id:"powermove",label:"Bruchpunkt",text:"Treibt den schwersten Hieb bis zum Bruchpunkt — über Will und Torment.",gross:"will",klein:"torment",last:"health",mueh:"high",profil:{will:33.4,torment:25.4,health:14.7,power:8.2,determination:8.2,stamina:6.6,dexterity:1.8,intelligence:1.8}},
      {id:"footwork",label:"Standhalten",text:"Hält die Position im Kreis und sammelt Punkte — über Health und Dexterity.",gross:"health",klein:"dexterity",last:"will",mueh:"medium",profil:{will:25.5,health:23.4,torment:20.1,power:9.2,determination:9.2,stamina:7.3,dexterity:3.5,intelligence:1.9}},
      {id:"freezecontrol",label:"Steingesicht",text:"Erstarrt zum Steingesicht und hält die Kontrolle — über Health und Determination.",gross:"health",klein:"determination",last:"torment",mueh:"medium",profil:{will:24.4,health:23.4,torment:19.2,determination:13.4,power:8.8,stamina:7.1,dexterity:1.8,intelligence:1.8}},
      {id:"musicality",label:"Aushalten",text:"Findet die Ruhe im bloßen Aushalten — über Will und Determination.",gross:"will",klein:"determination",last:"power",mueh:"low",profil:{will:33.4,torment:18.7,health:15.4,determination:13.4,power:8.6,stamina:6.9,dexterity:1.8,intelligence:1.8}},
      {id:"battlenerve",label:"Zermürbung",text:"Hält der Zermürbung stand und antwortet im Battle — über Torment und Will.",gross:"torment",klein:"will",last:"health",mueh:"high",profil:{will:31.4,torment:27.4,health:14.7,power:8.2,determination:8.2,stamina:6.6,dexterity:1.8,intelligence:1.8}},
      {id:"finaleset",label:"Unbroken",text:"Setzt den Schlusspunkt, unversehrt — über Power und Torment.",gross:"power",klein:"stamina",last:"determination",mueh:"medium",profil:{torment:21.2,will:19.8,power:17.1,health:16.6,stamina:13.5,determination:7.6,intelligence:3,dexterity:1.4}}
    ],
    "wettessen":[
      {id:"capacity",label:"Capacity",text:"Hat Grundvolumen über Health und Stamina.",gross:"health",klein:"stamina",last:"will",mueh:"high",profil:{health:27.4,stamina:25.4,will:21.8,determination:13.5,intelligence:6.8,torment:5.1}},
      {id:"pacecontrol",label:"Pace Control",text:"Teilt Kraefte über Stamina und Intelligence ein.",gross:"stamina",klein:"intelligence",last:"health",mueh:"medium",profil:{stamina:27.4,will:22.7,health:19.2,determination:14,intelligence:11.4,torment:5.3}},
      {id:"ironstomach",label:"Iron Stomach",text:"Haelt Belastung über Health und Will.",gross:"health",klein:"will",last:"stamina",mueh:"high",profil:{will:29.4,health:27.4,stamina:18.2,determination:13.3,intelligence:6.7,torment:5.1}},
      {id:"tablefocus",label:"Table Focus",text:"Bleibt klar über Determination und Intelligence.",gross:"determination",klein:"intelligence",last:"health",mueh:"low",profil:{will:23,determination:21.4,health:19.4,stamina:19.4,intelligence:11.4,torment:5.4}},
      {id:"secondwind",label:"Second Wind",text:"Kommt über Will und Stamina zurück.",gross:"will",klein:"stamina",last:"health",mueh:"medium",profil:{will:31.4,stamina:25.4,health:18.2,determination:13.3,intelligence:6.7,torment:5.1}},
      {id:"finalbite",label:"Final Bite",text:"Zieht den Schluss über Determination und Torment.",gross:"determination",klein:"torment",last:"will",mueh:"high",profil:{will:27.8,determination:20.7,health:20.4,stamina:16.1,torment:10.1,intelligence:5}}
    ],
    "basketball":[
      {id:"floorgeneral",label:"Floor General",text:"Fuehrt Possessions über Spirit und Intelligence.",gross:"spirit",klein:"intelligence",last:"speed",mueh:"low",profil:{spirit:27.4,intelligence:19.4,awareness:11.9,charisma:9.4,speed:8.6,dexterity:6.9,power:6,stamina:5.2,torment:5.2}},
      {id:"rimpressure",label:"Rim Pressure",text:"Attackiert den Korb über Awareness und Speed.",gross:"awareness",klein:"speed",last:"spirit",mueh:"high",profil:{awareness:19.4,spirit:19.4,intelligence:14.1,speed:13.4,charisma:9.7,dexterity:7.1,power:6.2,stamina:5.4,torment:5.4}},
      {id:"perimeter",label:"Perimeter",text:"Schafft Winkel über Intelligence und Dexterity.",gross:"intelligence",klein:"dexterity",last:"power",mueh:"medium",profil:{intelligence:21.4,spirit:19.4,awareness:12.4,dexterity:11.4,charisma:9.7,speed:8.9,power:6.2,stamina:5.4,torment:5.4}},
      {id:"helpdefense",label:"Help Defense",text:"Rotiert über Awareness und Spirit.",gross:"awareness",klein:"spirit",last:"speed",mueh:"medium",profil:{spirit:25.4,awareness:19.4,intelligence:13.7,charisma:9.5,speed:8.6,dexterity:6.9,power:6.1,stamina:5.2,torment:5.2}},
      {id:"clutchshot",label:"Clutch Shot",text:"Braucht Spirit und Charisma im Wurfmoment.",gross:"spirit",klein:"charisma",last:"awareness",mueh:"medium",profil:{spirit:27.4,charisma:14.4,intelligence:13.8,awareness:12.1,speed:8.7,dexterity:7,power:6.1,stamina:5.3,torment:5.3}},
      {id:"fastbreak",label:"Fast Break",text:"Läuft Punkte über Speed und Dexterity.",gross:"power",klein:"stamina",last:"stamina",mueh:"high",profil:{intelligence:13.6,charisma:13.3,spirit:13.1,speed:11.9,power:11.4,stamina:9.7,torment:9.7,awareness:8.8,dexterity:8.7}}
    ],
    "football":[
      {id:"linepower",label:"Line Power",text:"Gewinnt Kontakt über Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{spirit:23.5,health:16.6,torment:15.1,awareness:10.4,will:9.4,power:8,determination:7.6,stamina:5.7,charisma:3.8}},
      {id:"routeburst",label:"Route Burst",text:"Löst sich über Will und Charisma statt über reines Tempo.",gross:"will",klein:"charisma",last:"stamina",mueh:"medium",profil:{spirit:23.6,torment:15.1,will:13.3,health:13.2,awareness:10.4,determination:7.6,power:5.7,stamina:5.7,charisma:5.3}},
      {id:"quarterback",label:"Quarterback",text:"Liest das Feld über Power und Determination — dieselben zwei Attribute, aus denen PASSGENAUIGKEIT überwiegend besteht (dazu, unterhalb der Slot-Fokusgrenze, Dexterity).",gross:"power",klein:"determination",last:"torment",mueh:"low",profil:{spirit:23.6,torment:15.1,health:13.3,determination:10.6,awareness:10.4,will:9.5,power:8,stamina:5.7,charisma:3.8}},
      {id:"ballhawk",label:"Ball Hawk",text:"Greift Chancen über Torment und Awareness.",gross:"torment",klein:"awareness",last:"health",mueh:"medium",profil:{spirit:22.6,torment:20.1,awareness:13.6,health:12.7,will:9.1,determination:7.3,power:5.5,stamina:5.5,charisma:3.7}},
      {id:"redzone",label:"Red Zone",text:"Braucht Power und Torment nahe der Linie.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{spirit:23.5,torment:18.6,health:13.2,awareness:10.4,will:9.4,power:8,determination:7.6,stamina:5.7,charisma:3.8}},
      {id:"kickerpunter",label:"Kicker/Punter",text:"Haelt die Feldstellung über Health und Stamina — seine Ausdauer entscheidet den Ausschlag bei Field Goal und Punt.",gross:"spirit",klein:"health",last:"torment",mueh:"low",profil:{spirit:33.1,health:15.1,torment:12.1,awareness:10.9,will:9.3,stamina:7.8,determination:7.5,charisma:3.6,power:0.9}}
    ],
    "eiskunstlauf":[
      {id:"edgecontrol",label:"Edge Control",text:"Traegt Technik über Charisma und Dexterity.",gross:"charisma",klein:"dexterity",last:"awareness",mueh:"medium",profil:{charisma:33.4,dexterity:21.4,spirit:13.3,awareness:11.7,speed:8.4,intelligence:6.7,determination:5.1}},
      {id:"jumpsetup",label:"Jump Setup",text:"Braucht Dexterity und Awareness für Spruenge.",gross:"dexterity",klein:"awareness",last:"determination",mueh:"high",profil:{charisma:24.3,dexterity:23.4,awareness:17.4,spirit:13.9,speed:8.7,intelligence:7,determination:5.3}},
      {id:"spingrace",label:"Spin Grace",text:"Sammelt Stil über Charisma und Spirit.",gross:"charisma",klein:"spirit",last:"dexterity",mueh:"medium",profil:{charisma:33.4,spirit:19.4,dexterity:15.1,awareness:11.8,speed:8.4,intelligence:6.8,determination:5.1}},
      {id:"programflow",label:"Program Flow",text:"Verbindet Elemente über Spirit und Intelligence.",gross:"spirit",klein:"intelligence",last:"speed",mueh:"low",profil:{charisma:24.7,spirit:21.4,dexterity:15.9,awareness:12.4,intelligence:11.4,speed:8.9,determination:5.4}},
      {id:"crowdmoment",label:"Crowd Moment",text:"Hebt den Auftritt über Charisma.",gross:"charisma",klein:"awareness",last:"determination",mueh:"medium",profil:{charisma:33.4,awareness:17.4,dexterity:15.2,spirit:13.5,speed:8.5,intelligence:6.8,determination:5.2}},
      {id:"finalpose",label:"Final Pose",text:"Setzt den Abschluss über Spirit und Charisma.",gross:"speed",klein:"determination",last:"dexterity",mueh:"low",profil:{charisma:18.9,speed:17.1,dexterity:17,spirit:14.4,awareness:13.3,determination:10,intelligence:9.2}}
    ],
    "fechten":[
      {id:"duelist",label:"Duelist",text:"Sauberer Kernslot für direkte Duelle.",gross:"dexterity",klein:"speed",last:"speed",mueh:"medium",profil:{dexterity:25.4,torment:21.4,speed:19.4,awareness:12.9,power:8.6,determination:5.2,health:3.5,intelligence:3.5}},
      {id:"aggressor",label:"Aggressor",text:"Bringt Druck über Torment und Power.",gross:"torment",klein:"power",last:"awareness",mueh:"high",profil:{torment:30.4,dexterity:17.2,speed:13.8,power:13.4,awareness:12.9,determination:5.2,health:3.5,intelligence:3.5}},
      {id:"defender",label:"Defender",text:"Hält Duelle stabil und federt Gegenangriffe ab.",gross:"awareness",klein:"health",last:"speed",mueh:"medium",profil:{torment:22.7,awareness:20.4,dexterity:18.2,speed:14.6,power:9.1,health:5.8,determination:5.5,intelligence:3.7}},
      {id:"technician",label:"Technician",text:"Gewinnt über Technik, Timing und Kontrolle.",gross:"dexterity",klein:"awareness",last:"torment",mueh:"low",profil:{dexterity:25.4,torment:21.5,awareness:18.4,speed:13.8,power:8.7,determination:5.2,health:3.5,intelligence:3.5}},
      {id:"countertempo",label:"Counter Tempo",text:"Dreht Timing über speed und Intelligence.",gross:"speed",klein:"intelligence",last:"health",mueh:"medium",profil:{torment:22.7,speed:21.4,dexterity:18.2,awareness:13.7,power:9.1,intelligence:5.8,determination:5.5,health:3.7}},
      {id:"finaltouch",label:"Final Touch",text:"Schliesst enge Gefechte über Torment und Determination.",gross:"torment",klein:"determination",last:"awareness",mueh:"high",profil:{torment:31.3,dexterity:15.7,speed:13.1,awareness:11.7,power:11,determination:9.3,health:4,intelligence:4}}
    ],
    "i-spy":[
      {id:"observer",label:"Observer",text:"Sieht Details über Intelligence und Torment.",gross:"intelligence",klein:"torment",last:"health",mueh:"low",profil:{intelligence:23.4,torment:20.4,spirit:11.2,will:10.3,charisma:7.8,determination:6.9,speed:6.9,dexterity:6.9,awareness:4.4,health:1.8}},
      {id:"patternlock",label:"Pattern Lock",text:"Verkettet Hinweise über Intelligence und Spirit.",gross:"intelligence",klein:"spirit",last:"speed",mueh:"low",profil:{intelligence:23.4,spirit:16.4,torment:14.7,will:10.4,charisma:7.8,determination:7,speed:7,dexterity:7,awareness:4.4,health:1.8}},
      {id:"socialread",label:"Social Read",text:"Liest Verhalten über Torment und Charisma.",gross:"torment",klein:"charisma",last:"intelligence",mueh:"medium",profil:{torment:22.4,intelligence:15.8,charisma:12.4,spirit:11.4,will:10.5,determination:7.1,speed:7.1,dexterity:7.1,awareness:4.5,health:1.8}},
      {id:"logicchain",label:"Logic Chain",text:"Baut Loesungen über Intelligence und Will.",gross:"intelligence",klein:"will",last:"torment",mueh:"low",profil:{intelligence:23.4,will:15.4,torment:14.8,spirit:11.3,charisma:7.9,determination:7,speed:7,dexterity:7,awareness:4.4,health:1.8}},
      {id:"quietmove",label:"Quiet Move",text:"Bewegt sich unauffaellig über Dexterity und Speed.",gross:"dexterity",klein:"speed",last:"awareness",mueh:"medium",profil:{intelligence:16.5,torment:15.6,spirit:11.9,dexterity:11.5,speed:11.4,will:11,charisma:8.3,determination:7.4,awareness:4.6,health:1.9}},
      {id:"reveal",label:"Reveal",text:"Setzt den Fund über Torment und Spirit um.",gross:"determination",klein:"torment",last:"intelligence",mueh:"medium",profil:{spirit:15.8,will:14.3,torment:14.1,determination:12.7,charisma:9.8,speed:8.6,dexterity:8.5,awareness:7.8,intelligence:5.6,health:2.8}}
    ]
  };
  const MINI_DM_FFA_SLOTS_JE_K={
    2:[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"stamina",last:"will",mueh:"medium",profil:{torment:23.8,stamina:15.8,will:13.6,health:12.6,power:10.6,dexterity:10.2,intelligence:6.7,spirit:6.7}}
    ],
    3:[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"dexterity",last:"will",mueh:"medium",profil:{torment:26.4,health:15.7,dexterity:12.4,power:12.2,stamina:12.2,will:10.5,intelligence:5.3,spirit:5.3}},
      {id:"trickfighter",label:"Trick Fighter",text:"Findet Winkel über Dexterity und Will.",gross:"stamina",klein:"will",last:"health",mueh:"medium",profil:{torment:18.4,stamina:17.6,will:15.1,health:14.9,power:12.4,intelligence:7.4,spirit:7.4,dexterity:6.7}}
    ],
    4:[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"dexterity",last:"will",mueh:"medium",profil:{torment:26.4,health:15.7,dexterity:12.4,power:12.2,stamina:12.2,will:10.5,intelligence:5.3,spirit:5.3}},
      {id:"trickfighter",label:"Trick Fighter",text:"Findet Winkel über Dexterity und Will.",gross:"dexterity",klein:"will",last:"health",mueh:"medium",profil:{torment:19,health:16.3,will:15.4,dexterity:13,power:12.7,stamina:12.7,intelligence:5.5,spirit:5.5}},
      {id:"ironguard",label:"Iron Guard",text:"Bleibt im Chaos stehen und frisst Druck.",gross:"stamina",klein:"health",last:"torment",mueh:"high",profil:{torment:20.4,stamina:18.9,health:16.7,power:13.7,will:11.7,intelligence:8,spirit:8,dexterity:2.8}}
    ],
    5:[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"dexterity",last:"will",mueh:"medium",profil:{torment:26.4,health:15.7,dexterity:12.4,power:12.2,stamina:12.2,will:10.5,intelligence:5.3,spirit:5.3}},
      {id:"trickfighter",label:"Trick Fighter",text:"Findet Winkel über Dexterity und Will.",gross:"dexterity",klein:"will",last:"health",mueh:"medium",profil:{torment:19,health:16.3,will:15.4,dexterity:13,power:12.7,stamina:12.7,intelligence:5.5,spirit:5.5}},
      {id:"ironguard",label:"Iron Guard",text:"Bleibt im Chaos stehen und frisst Druck.",gross:"health",klein:"stamina",last:"torment",mueh:"high",profil:{health:23.4,torment:18.2,stamina:17.4,power:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"chaosdriver",label:"Chaos Driver",text:"Erzwingt Tempo über Torment und Power.",gross:"torment",klein:"intelligence",last:"stamina",mueh:"high",profil:{torment:23.3,power:15.5,stamina:15.5,will:13.2,health:11.3,intelligence:8.7,spirit:8.7,dexterity:3.9}}
    ],
    6:[
      {id:"frontliner",label:"Frontliner",text:"Nimmt Druck auf und stabilisiert den Einstieg.",gross:"health",klein:"power",last:"stamina",mueh:"high",profil:{health:23.4,torment:18.2,power:17.4,stamina:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"finisher",label:"Finisher",text:"Schliesst Fights über Torment-Spitzen ab.",gross:"torment",klein:"dexterity",last:"will",mueh:"medium",profil:{torment:26.4,health:15.7,dexterity:12.4,power:12.2,stamina:12.2,will:10.5,intelligence:5.3,spirit:5.3}},
      {id:"trickfighter",label:"Trick Fighter",text:"Findet Winkel über Dexterity und Will.",gross:"dexterity",klein:"will",last:"health",mueh:"medium",profil:{torment:19,health:16.3,will:15.4,dexterity:13,power:12.7,stamina:12.7,intelligence:5.5,spirit:5.5}},
      {id:"ironguard",label:"Iron Guard",text:"Bleibt im Chaos stehen und frisst Druck.",gross:"health",klein:"stamina",last:"torment",mueh:"high",profil:{health:23.4,torment:18.2,stamina:17.4,power:12.2,will:10.4,dexterity:7.9,intelligence:5.3,spirit:5.3}},
      {id:"chaosdriver",label:"Chaos Driver",text:"Erzwingt Tempo über Torment und Power.",gross:"torment",klein:"power",last:"stamina",mueh:"high",profil:{torment:26.4,power:17.4,health:15.5,stamina:12.1,will:10.4,dexterity:7.8,intelligence:5.2,spirit:5.2}},
      {id:"lasthit",label:"Last Hit",text:"Braucht Nerven für den finalen Zugriff.",gross:"intelligence",klein:"spirit",last:"dexterity",mueh:"medium",profil:{torment:17.9,stamina:17.4,will:14.9,health:13.8,power:12.1,intelligence:9.5,spirit:9.5,dexterity:5.1}}
    ]
  };
  const BATTLEFIELD_SLOTS_JE_K={
    2:[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"spirit",klein:"charisma",last:"torment",mueh:"medium",profil:{charisma:22.1,intelligence:17.6,spirit:17.6,awareness:11,health:8.8,torment:8.6,power:5.6,determination:4.4,stamina:4.4}}
    ],
    3:[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"fieldcontrol",label:"Field Control",text:"Kontrolliert Raum über Intelligence und Spirit — erobert schneller als der Durchschnitt und drängt Fortschritt an eigenen Punkten zurück.",gross:"intelligence",klein:"spirit",last:"power",mueh:"low",profil:{intelligence:21.4,spirit:19.4,charisma:17.3,torment:10.4,power:8.7,awareness:8.7,health:7,determination:3.5,stamina:3.5}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"charisma",klein:"spirit",last:"torment",mueh:"medium",profil:{charisma:24.8,spirit:14.2,awareness:12.3,intelligence:12.3,torment:10.2,health:9.8,power:6.9,determination:4.8,stamina:4.8}}
    ],
    4:[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"fieldcontrol",label:"Field Control",text:"Kontrolliert Raum über Intelligence und Spirit — erobert schneller als der Durchschnitt und drängt Fortschritt an eigenen Punkten zurück.",gross:"intelligence",klein:"spirit",last:"power",mueh:"low",profil:{intelligence:21.4,spirit:19.4,charisma:17.3,torment:10.4,power:8.7,awareness:8.7,health:7,determination:3.5,stamina:3.5}},
      {id:"commander",label:"Commander",text:"Fuehrt grosse Situationen über Charisma und Intelligence — geht selbst auf die Punkte und erobert schneller als der Durchschnitt.",gross:"charisma",klein:"intelligence",last:"health",mueh:"low",profil:{charisma:25.4,intelligence:19.4,spirit:13.7,torment:10.3,power:8.6,awareness:8.6,health:6.9,determination:3.5,stamina:3.5}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"awareness",klein:"spirit",last:"torment",mueh:"medium",profil:{charisma:19.4,spirit:16.5,awareness:13.7,torment:11.8,health:10.9,intelligence:8.8,power:8.3,determination:5.3,stamina:5.3}}
    ],
    5:[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"fieldcontrol",label:"Field Control",text:"Kontrolliert Raum über Intelligence und Spirit — erobert schneller als der Durchschnitt und drängt Fortschritt an eigenen Punkten zurück.",gross:"intelligence",klein:"spirit",last:"power",mueh:"low",profil:{intelligence:21.4,spirit:19.4,charisma:17.3,torment:10.4,power:8.7,awareness:8.7,health:7,determination:3.5,stamina:3.5}},
      {id:"commander",label:"Commander",text:"Fuehrt grosse Situationen über Charisma und Intelligence — geht selbst auf die Punkte und erobert schneller als der Durchschnitt.",gross:"charisma",klein:"intelligence",last:"health",mueh:"low",profil:{charisma:25.4,intelligence:19.4,spirit:13.7,torment:10.3,power:8.6,awareness:8.6,health:6.9,determination:3.5,stamina:3.5}},
      {id:"disruptor",label:"Disruptor",text:"Stoert gegnerische Plaene mit Torment und Awareness — baut gegnerischen Eroberungsfortschritt auch an umkämpften Punkten ab.",gross:"torment",klein:"awareness",last:"health",mueh:"medium",profil:{charisma:17.7,torment:17.3,intelligence:14.2,spirit:14.2,awareness:13.4,power:8.9,health:7.1,determination:3.6,stamina:3.6}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"health",klein:"spirit",last:"torment",mueh:"medium",profil:{charisma:21.7,spirit:18.3,health:11.8,intelligence:10.7,awareness:10.3,power:9.4,torment:6.6,determination:5.7,stamina:5.7}}
    ],
    6:[
      {id:"siegecore",label:"Siege Core",text:"Drueckt Fronten mit Power und Torment — erobert gegnerische und neutrale Punkte am schnellsten.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{charisma:17.9,torment:15.4,power:14.4,intelligence:14.4,spirit:14.4,awareness:9,health:7.2,determination:3.7,stamina:3.7}},
      {id:"fieldcontrol",label:"Field Control",text:"Kontrolliert Raum über Intelligence und Spirit — erobert schneller als der Durchschnitt und drängt Fortschritt an eigenen Punkten zurück.",gross:"intelligence",klein:"spirit",last:"power",mueh:"low",profil:{intelligence:21.4,spirit:19.4,charisma:17.3,torment:10.4,power:8.7,awareness:8.7,health:7,determination:3.5,stamina:3.5}},
      {id:"commander",label:"Commander",text:"Fuehrt grosse Situationen über Charisma und Intelligence — geht selbst auf die Punkte und erobert schneller als der Durchschnitt.",gross:"charisma",klein:"intelligence",last:"health",mueh:"low",profil:{charisma:25.4,intelligence:19.4,spirit:13.7,torment:10.3,power:8.6,awareness:8.6,health:6.9,determination:3.5,stamina:3.5}},
      {id:"spotter",label:"Spotter",text:"Liest Lücken über Awareness und Intelligence — rotiert zu unbewachten Punkten und nimmt neutrale Punkte besonders schnell.",gross:"awareness",klein:"intelligence",last:"power",mueh:"low",profil:{intelligence:19.4,charisma:17.8,awareness:14.4,spirit:14.3,torment:10.7,power:9,health:7.2,determination:3.6,stamina:3.6}},
      {id:"disruptor",label:"Disruptor",text:"Stoert gegnerische Plaene mit Torment und Awareness — baut gegnerischen Eroberungsfortschritt auch an umkämpften Punkten ab.",gross:"torment",klein:"awareness",last:"health",mueh:"medium",profil:{charisma:17.7,torment:17.3,intelligence:14.2,spirit:14.2,awareness:13.4,power:8.9,health:7.1,determination:3.6,stamina:3.6}},
      {id:"moraleanchor",label:"Morale Anchor",text:"Haelt Linien über Spirit und Charisma zusammen — drängt gegnerischen Eroberungsfortschritt an eigenen Punkten am stärksten zurück.",gross:"health",klein:"spirit",last:"torment",mueh:"medium",profil:{charisma:23.9,spirit:20.1,health:12.6,power:10.4,torment:7.8,intelligence:7.2,determination:6.1,stamina:6.1,awareness:5.9}}
    ]
  };
  // >>> ENDE GENERIERT: arena-daten
  // PP_MATRIX_JE_DISC — die GESPERRTE Eignungsmatrix fuer die Pp-Pflichtpruefung, CLAUDE.md
  // woertlich: "die Pp-Pflichtpruefung laeuft ausdruecklich gegen die Matrix, nicht gegen den
  // Override" (Abschnitt "Die Eignungsmatrix ist gesperrt"). Bis zum 14.11. war BASIS_JE_DISC
  // dafuer NICHT immer die richtige Quelle, weil Footballs Override (`spiel-eignung-
  // overrides.ts`) BASIS_JE_DISC.football von der Matrix abweichen liess (s. Git-Historie
  // dieser Zeile, Task #196/25.10.) — football war die einzige Disziplin, deren Zeile in
  // BASIS_JE_DISC nicht bit-identisch zur Matrix war. Chris hat diesen Football-Override am
  // 14.11. zurueckgenommen ("football muss zu unserem system mit der matrix zurückkehren",
  // docs/design/football-matrix-rueckkehr-14-11.md): `spielEignungOverrides.football` existiert
  // nicht mehr, `resolveDisciplineWeightProfile("football")` liefert jetzt dieselbe Matrix wie
  // `officialDisciplineWeightMatrix.football`, und BASIS_JE_DISC.football (s. oben, generiert)
  // ist seitdem wieder bit-identisch zur Matrix — wie bei den anderen achtzehn Disziplinen, die
  // `messe-arena-einfluss.mjs`/`einflussVon()` je abnehmen (Mini-DM bleibt die einzige
  // verbleibende Ausnahme, misst aber ueber ihr eigenes Werkzeug, scripts/
  // miss-mini-dm-ffa-abnahme.mjs, nicht hier). Diese Zeile ist deshalb jetzt ein reiner Alias,
  // bewusst AUSSERHALB des GENERIERT-Markers (direkt danach), damit der naechste Lauf von
  // scripts/generiere-arena-daten.ts sie nicht wieder verschluckt — genau das ist zuvor
  // passiert, als sie noch INNERHALB des Markers stand.
  const PP_MATRIX_JE_DISC=BASIS_JE_DISC;
  // Reihe und Befehl je Slot — die Inszenierung, nicht die Regel. Das Spiel kennt keine
  // Reihen; dass ein Breaker vorprescht und ein Skirmisher flankiert, ist eine Entscheidung
  // dieses Entwurfs. Fuer die 18 noch nicht gebauten Disziplinen greift die Ersatzregel
  // darunter: je zwei Slots eine Reihe, Befehl "mitlinie". Das ist ein Platzhalter und
  // wird beim Bau der jeweiligen Disziplin ersetzt.
  // pos ist die AUFSTELLUNGSREIHENFOLGE, und sie muss hier stehen: der Erzeuger gibt die
  // Slots in der Reihenfolge der Quelle aus (vanguard, skirmisher, shotcaller, holdline,
  // …), die Formation im Kampf setzt die Kaempfer aber nach Position innerhalb der Reihe.
  // Ohne diese Ordnung tauschen holdline und skirmisher die Plaetze — gemessen: dieselbe
  // Siegquote, aber eine andere Ergebnisverteilung ueber 24 Kaempfe.
  const SLOT_ZUSATZ={
    vanguard:{reihe:0,ord:"mitlinie",pos:0},   holdline:{reihe:0,ord:"mitlinie",pos:1},
    breaker:{reihe:1,ord:"verfolgen",pos:2},   skirmisher:{reihe:1,ord:"flanke",pos:3},
    shotcaller:{reihe:2,ord:"mitlinie",pos:4}, rallypoint:{reihe:2,ord:"mitlinie",pos:5},
    blockstart:{reihe:0,ord:"mitlinie",pos:0}, acceleration:{reihe:0,ord:"mitlinie",pos:1},
    topspeed:{reihe:1,ord:"verfolgen",pos:2},  lanecontrol:{reihe:1,ord:"flanke",pos:3},
    // BATTLEFIELD — nachgetragen, weil die Ersatzregel die Aufstellung VERKEHRT HERUM
    // aufbaute. Ohne Eintrag hier faellt `slotReihe` auf floor(Listenplatz/2) zurueck, und
    // die Battlefield-Liste steht in der Reihenfolge commander, spotter, siegecore,
    // moraleanchor. Damit stand der Commander ("fuehrt grosse Situationen ueber Charisma
    // und Intelligence") in der VORDERSTEN Linie und der Siege Core ("drueckt Fronten mit
    // Power und Torment") dahinter — nach den eigenen Slot-Texten genau falsch herum.
    //
    // Nachgemessen (12 Spiele je Disziplin, nach der Eignungsreparatur) war Battlefield
    // die einzige Arena-Disziplin, in der die Eignung MIT der Reihennummer steigt:
    //
    //   Disziplin      r(Eignung, Reihe)   r(Reihe, Wert)
    //   battlefield          +0,252            -0,310
    //   mini-dm              -0,542            -0,386
    //   tdm                  -0,454            -0,049
    //
    // Bei mini-dm und tdm stehen die Besten vorn (negatives Vorzeichen), bei Battlefield
    // hinten — und die hintere Reihe bewirkt gemessen weniger (-0,310). Battlefield ist
    // zugleich die schwaechste der vier (rho 0,469). Das passt zusammen: wer hinten steht,
    // wird von der Zielwahl "naechster" kaum gefunden und kommt nicht zum Zug.
    //
    // Die Reihen folgen jetzt den Slot-Texten, und `pos` folgt den Reihen: der beste
    // Spieler bekommt den vordersten Slot, wie im TDM (vanguard pos 0, reihe 0).
    siegecore:{reihe:0,ord:"mitlinie",pos:0},   moraleanchor:{reihe:0,ord:"mitlinie",pos:1},
    spotter:{reihe:1,ord:"flanke",pos:2},       commander:{reihe:2,ord:"mitlinie",pos:3},
    // FIELD CONTROL UND DISRUPTOR (27.10., Battlefield spielt jetzt bis 6 je Seite, s.
    // BATTLEFIELD_SLOTS_JE_K): bisher fielen sie lautlos weg (jeSeite 4). Reihe/pos sind nur
    // die STARTAUFSTELLUNG — in der Domination entscheidet danach die Punktwahl
    // (dominationZielWahl), nicht die Reihe, wohin jemand laeuft. `ord` gibt dort die
    // Neigung: "verfolgen"/"flanke" eher erobern, "decken"/"hinter" eher halten.
    fieldcontrol:{reihe:1,ord:"mitlinie",pos:4}, disruptor:{reihe:1,ord:"verfolgen",pos:5}
  };
  const SLOT_STELLE=(()=>{const o={};for(const d in SLOTS_JE_DISC)SLOTS_JE_DISC[d].forEach((s2,i)=>{o[s2.id]=i;});return o;})();
  const slotReihe=(id)=>SLOT_ZUSATZ[id]?SLOT_ZUSATZ[id].reihe:Math.min(2,Math.floor((SLOT_STELLE[id]||0)/2));
  const slotOrd=(id)=>SLOT_ZUSATZ[id]?SLOT_ZUSATZ[id].ord:"mitlinie";

  const SLOTVON=Object.fromEntries(Object.values(SLOTS_JE_DISC).flat().map(s2=>[s2.id,s2]));
  const SLOTS_SORT={};
  const slotsVon=(d)=>SLOTS_SORT[d]||(SLOTS_SORT[d]=(SLOTS_JE_DISC[d]||[]).slice()
    .map((s2,i)=>[s2,SLOT_ZUSATZ[s2.id]?SLOT_ZUSATZ[s2.id].pos:i])
    .sort((x,y)=>x[1]-y[1]).map(x=>x[0]));

  // BATTLEFIELD: DIE ROLLEN FUER GENAU k KOEPFE (27.10., Chris: „es kann bei 2 spielern ja
  // andere slots geben als bei 6 spielern"). null fuer jede andere Disziplin — dort bleibt
  // slotsVon(d) der einzige Weg, byte-identisch. Sortiert wie slotsVon (SLOT_ZUSATZ.pos), damit
  // der Reihum-Rueckfall ohne Aufstellung wie bisher dem Eignungsbesten den vordersten Slot gibt.
  // k=1 (nur in Messsonden denkbar) nimmt den ersten Slot der Zweier-Liste.
  const BF_SLOTS_SORT={};
  function bfSlotsFuer(d,k){
    if(d!=="battlefield"||typeof BATTLEFIELD_SLOTS_JE_K==="undefined")return null;
    const kk=Math.max(1,Math.min(6,Math.round(k||0)));
    if(BF_SLOTS_SORT[kk])return BF_SLOTS_SORT[kk];
    const roh=kk<2?BATTLEFIELD_SLOTS_JE_K[2].slice(0,kk):BATTLEFIELD_SLOTS_JE_K[kk];
    return (BF_SLOTS_SORT[kk]=roh.slice()
      .map((s2,i)=>[s2,SLOT_ZUSATZ[s2.id]?SLOT_ZUSATZ[s2.id].pos:i])
      .sort((x,y)=>x[1]-y[1]).map(x=>x[0]));
  }
  // Das k-Profil eines Slots, oder undefined (dann gilt SLOTVON wie bisher) — z.B. wenn eine
  // Aufstellung eine Rolle setzt, die es bei dieser Kopfzahl nicht gibt.
  const bfSlotDef=(kSlots,slId)=>(kSlots&&slId)?kSlots.find(s2=>s2.id===slId):undefined;

  // Gewichteter Attributschnitt — dieselbe Rechnung wie resolveWeightedAttributeScore.
  function gewichtet(a,profil){ let s2=0,w=0;
    for(const k in profil){const g=profil[k]||0; if(g>0&&a[k]!=null){s2+=g*a[k];w+=g;}}
    return w?s2/w:0; }

  // Der Slot-Aufschlag: wie viel besser (oder schlechter) die Attribute des Spielers im
  // Profil dieses Slots dastehen als im Grundprofil der Disziplin. Faktor 2,2 und die
  // Grenzen bei plus/minus 8,5 stammen aus SLOT_PROFILE_MODIFIER_SCALE im Spiel.
  // FOOTBALL-BALANCE-RUNDE (16.09., docs/design/football-balance-runde-nach-e3-15-09.md
  // Abschnitt 6 Punkt 2): moderate Reduktion des Slot-Aufschlags NUR fuer Football, weil die
  // Klemmung bei plus/minus 8,5 fuer Football seit PR #934 fast immer greift (die Attribute,
  // die jetzt "eng" speisen, sind zugleich die schwersten der Eignungsmatrix). Startwert 0,35,
  // gemessener robuster Bereich 0,15-0,5 (s. Dokument Abschnitt 3.2/4.2). Disziplin-uebergreifend
  // bewusst NICHT angefasst -- SLOT_PROFILE_MODIFIER_SCALE (Faktor 2,2, Klemmung 8,5) bleibt fuer
  // jede andere Disziplin exakt wie vorher.
  const FOOTBALL_SLOT_AUFSCHLAG_SKALA=0.35;
  // `slotDef` (optional, 27.10.): ein Eintrag aus BATTLEFIELD_SLOTS_JE_K — dieselbe Rolle hat
  // je Kadergroesse ein anderes Profil (der Ausgleichsslot traegt den Rest). Ohne `slotDef`
  // exakt das alte Verhalten (SLOTVON-Nachschlag).
  function slotAufschlag(p,slotId,d,slotDef){
    const s2=slotDef||SLOTVON[slotId]; if(!s2)return 0;
    const disz=d||(Object.keys(SLOTS_JE_DISC).find(k=>SLOTS_JE_DISC[k].some(x=>x.id===slotId)));
    const basis=BASIS_JE_DISC[disz]; if(!basis)return 0;
    let roh=(gewichtet(p.a,s2.profil)-gewichtet(p.a,basis))*2.2;
    if(disz==="football")roh*=FOOTBALL_SLOT_AUFSCHLAG_SKALA;
    return Math.max(-8.5,Math.min(8.5,Math.round(roh*10)/10));
  }
  // Vier Stufen, wie Chris sie wollte. Die Grenzen sind gesetzt, nicht gemessen —
  // sie teilen die Spanne von plus/minus 8,5 in perfekt, sehr gut, okay, passt nicht.
  function passung(m){
    if(m>=6)   return {k:"perfekt", t:"passt perfekt"};
    if(m>=2)   return {k:"gut",     t:"passt sehr gut"};
    if(m>=-2)  return {k:"okay",    t:"passt okay"};
    return       {k:"schlecht",t:"passt gar nicht"};
  }
  const besterFuer=(slotId,frei,d)=>frei.map(p=>({p,m:slotAufschlag(p,slotId,d)}))
    .sort((x,y)=>y.m-x.m)[0]||null;
  // TOP 3 STATT NUR DEM EINEN BESTEN (Chris, 03.11.: "hier kannst du immer die top 3 zeigen
  // nicht nur den besten sonst hat man ja keine auswahl"). SORTIERT NACH `abs`, NICHT NACH
  // `m` (Chris, zweiter Fund, direkt am Skirmisher-Beispiel: "bei skirmisher ist die
  // riehenfolge falsch"): `m` ist nur der Slot-Zuschlag, `abs` (Basis-Eignung + m) ist die
  // Zahl, die tatsaechlich daneben steht -- bei einem Spieler mit hoher Slot-Passung aber
  // niedriger Basis-Eignung konnte "1." so eine KLEINERE Zahl zeigen als "2.". Dieselbe
  // Eignungsluecke/Rueckfall wie am Renderort (CLAUDE.md: "p.d haelt nur tdm und spurt
  // vorberechnet") -- `abs` wird hier einmal mitgeliefert, damit render es nicht doppelt
  // rechnen muss.
  const bestenFuer=(slotId,frei,d,n=3)=>frei.map(p=>{
      const m=slotAufschlag(p,slotId,d);
      const abs=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+m;
      return {p,m,abs};
    }).sort((x,y)=>y.abs-x.abs).slice(0,n);
  // UMGEKEHRTE RICHTUNG: nicht "wer passt am besten auf DIESEN Slot" (besterFuer/bestenFuer
  // oben), sondern "welche Slots passen am besten zu DIESEM Spieler" -- fuer die Kader-Liste
  // (Chris, 03.11.: "die 3 staerksten Positionen der Spieler dargestellt ... unter dem
  // grossen wert fuer die Diszi"). Dieselbe slotAufschlag()-Grundlage wie oben.
  const topSlotsFuer=(p,d,n=3)=>slotsVon(d).map(rw=>({rw,m:slotAufschlag(p,rw.id,d)}))
    .sort((x,y)=>y.m-x.m).slice(0,n);
  // KUERZEL STATT VOLLEM SLOT-NAMEN (Chris: "fuer die Posis kannst du dann auch Abkuerzungen
  // verwenden"): zwei Woerter -> beide Anfangsbuchstaben ("Hold Line" -> HL, "Rally Point" ->
  // RP), ein Wort -> die ersten zwei Buchstaben ("Vanguard" -> VA, "Breaker" -> BR). Deckt alle
  // heutigen Slot-Label ab (SLOTS_JE_DISC), ohne Disziplin fuer Disziplin eine eigene Liste zu
  // pflegen -- wo zwei Kuerzel derselben Disziplin kollidieren, bleibt der volle Name im Tooltip.
  const slotKuerzel=(label)=>{
    const w=label.split(" ");
    return (w.length>=2?w[0][0]+w[1][0]:label.slice(0,2)).toUpperCase();
  };
  // Angeklickter Slot: danach sortiert die Spielerliste und zeigt das Plus/Minus.
  let slotFokus=null;

  const ROWS=[{k:"Front",d:"vorderste Linie"},{k:"Mitte",d:"stützt beide Seiten"},{k:"Backrow",d:"geschützt hinten"}];

  const mische=(p,rez)=>{let s=0,w=0;for(const[at,wt]of Object.entries(rez)){s+=(p.a[at]||0)*wt;w+=wt;}
    return Math.max(1,Math.min(99,Math.round(s/w)));};
  // ===================================================================================
  // TRAITS WIRKEN — und zwar dort, wo der Slot hinzeigt.
  //
  // Traits sind im Spiel nicht kosmetisch. Je Spieltag werden Mutator-Traits gezogen;
  // wer einen davon hat, tritt seit dem 29.09. mit JEDEM Attribut staerker an (MUTATOR
  // ORGANISCH, s. unten) — positiv wie negativ gelistete Traits gleich. Bis dahin waren es
  // SECHS Punkte auf den Disziplinwert (legacy-lineup-modifiers.ts: `hits * 6`, so gilt es im
  // Manager-Modus weiter). Die 18 + 18 Namen unten sind dieselben Listen, nicht meine Auswahl.
  const MUTATOR_POS=["Altruistic","Ambitious","Caring","Cool","Diligent","Disciplined",
    "Eloquent","Fair","FanFavorite","Fearless","FiredUp","Flexible","Healthy","Loyal",
    "Motivated","Relaxed","Resourceful","Sexy"];
  const MUTATOR_NEG=["Timid","Cheater","ColdBlooded","Cruel","Devious","Diva","Egomaniac",
    "FaintHearted","Feisty","Gambler","Lazy","Manipulative","Mercenary","Obsessive",
    "Paranoid","Renegade","Scandalous","Vindictive"];
  // (TRAIT_PUNKTE=6 — der flache +6-Weg — ist seit dem 29.09. durch MUTATOR_ORGANISCH ersetzt.)

  // Zwei gezogene Traits je Spieltag, wie im Spiel. Deterministisch aus der Saat, damit
  // dieselbe Aufstellung denselben Verlauf hat.
  let MUTATOREN=["Diligent","ColdBlooded"];
  // Einmal je Spieltag gezogen, nicht je Kampf — sonst zeigen Tafel und Arena Verschiedenes.
  // Seit 29.09. wie im Spiel "2 verschiedene aus 36" (zieheMutatorenWieSpiel, s. unten) statt
  // 1 positiv + 1 negativ — zwei positive oder zwei negative Traits konnte die Engine vorher
  // nie ziehen, die Produktion schon.
  function zieheMutatoren(saat){
    MUTATOREN=zieheMutatorenWieSpiel(saat);
  }
  // GRUNDZUSTAND: hat der Host den ECHTEN Spieltagswurf mitgegeben
  // (`window.__olyArenaKader.mutatoren`, s. "BRUECKE ZUR ECHTEN APP" — der produktive
  // Headless-Lauf tut das immer, lib/battle/arena-headless-runner.ts), gilt genau dieser, auch
  // ein leerer (= an diesem Spieltag trifft niemand). Nur ohne das Feld (Mockup, Artefakt,
  // Messskripte ohne Kader) zieht die Engine selbst, mit der festen Ladesaat wie bisher.
  function mutatorenGrundzustand(){
    if(kaderMutatoren)MUTATOREN=[...kaderMutatoren];
    else zieheMutatoren(20260823);
  }

  // Wie viel ein Spieler durch die gezogenen Traits gewinnt — NIE verliert. Chris am
  // 23.08.: "renegade ist n mutator wie jeder andere und bringt 6 score punkte und
  // 0,3 PPs das bleibt auch weiter so" — ENTSCHIEDEN, nicht mehr offen (siehe
  // docs/BATTLE_ARENA_UEBERGABE.md, Abschnitt A). `pos`/`neg` sind nur die THEMATISCHE
  // Einordnung des Traits (fuer die Einfaerbung "auf"/"ab" in der Anzeige) — ob ein Trait
  // in der "negativen" Namensliste steht, aendert nichts an seiner Wirkung: jeder Treffer
  // zaehlt +6, genau wie in legacy-lineup-modifiers.ts (`hits * 6`, ohne Vorzeichen). Hier
  // stand bis eben `(pos.length-neg.length)`, also ein STRAFPUNKT fuer einen "negativen"
  // Mutator-Treffer — im Widerspruch zum eigenen Kommentar direkt ueber MUTATOR_POS
  // ("positiv wie negativ") und zu Chris' Entscheidung. Gemeldet als Anzeigefehler in
  // der Battle-Arena-Vorschau, Ursache war aber die Zahl selbst, nicht nur die Anzeige.
  // SEIT 29.09. (MUTATOR ORGANISCH, s. unten) NUR NOCH ANZEIGE: welche Traits greifen und
  // wie viel Eignung das bringt. `netto` ist der tatsaechliche Eignungszuschlag des flachen
  // Attributbonus (h * jeTreffer), nicht mehr die alten +6 je Treffer. Verglichen wird wie in
  // mutatorTreffer() klein geschrieben, damit Anzeige und Wirkung nie auseinanderlaufen.
  function traitTreffer(p){
    const gezogen=new Set((MUTATOREN||[]).map(mutatorSchluessel).filter(Boolean));
    const pos=(p.tp||[]).filter(t=>gezogen.has(mutatorSchluessel(t)));
    const neg=(p.tn||[]).filter(t=>gezogen.has(mutatorSchluessel(t)));
    const h=mutatorTreffer(p);
    return {pos, neg, treffer:h, netto:MUTATOR_REGEL.art==="flach"?h*MUTATOR_REGEL.jeTreffer:0};
  }

  // ===================================================================================
  // MUTATOR ORGANISCH (29.09., docs/design/mutator-trait-organische-performance-konzept-29-09.md,
  // Abschnitt "Chris' Entscheidungen"/"Finale Umsetzung").
  //
  // Chris, woertlich: "ja genau das soll das ersetzen, deswegen soll der spieler quasi von
  // seinen stats 5-8% besser werden" / "vom Skillwert bzw jedem Attribut" / Manager-Modus
  // "nein". Der Mutator ist in der Simulation kein Nachschlag mehr, sondern ein EINGANG: ein
  // Spieler, dessen Traits den Spieltagswurf treffen, tritt mit JEDEM seiner zwoelf Attribute
  // etwas staerker an, und was er daraus macht (Punkte, Duelle, Laufzeit), entscheidet die
  // Simulation. Die flachen +6 Score/+0,3 PP entfallen dafuer fuer jede arena-aufgeloeste
  // Battle-Disziplin (lib/resolve/legacy-matchday-resolve-engine.ts) — sonst Doppelbuchung.
  //
  // FLACH, NICHT PROZENTUAL — entschieden an echten Kadern, nicht angenommen (Messwerte im
  // Konzeptdokument, Abschnitt "Finale Umsetzung"): prozentual bekaeme ein starker Spieler je
  // Disziplin im Mittel das 3,8-Fache an Eignungspunkten eines schwachen (6,5 % = 1,0 gegen
  // 3,9 Punkte, P10 gegen P90 der Live-Kader), der Bonus waere also genau dort am groessten,
  // wo er am wenigsten gebraucht wird ("nicht zu stark"). Die abgeloesten 0,3 PP waren
  // ausserdem fuer jeden Spieler gleich viel wert; ein flacher Attributbonus bleibt dem am
  // naechsten. Die Hoehe ist so gewaehlt, dass ein Treffer im Mittel ueber die 15
  // arena-aufgeloesten Disziplinen ungefaehr die abgeloesten 0,3 PP einbringt.
  //
  // DERSELBE EINGANG WIE DER PP-HEBEL, AUS PRINZIP: der Bonus faehrt ueber `gehoben()` (die
  // EINE Stelle, an der alle vier Chassis Rohattribute lesen) und ueber `eigMutator()` genau
  // dort in die Eignung, wo auch `eigHebung()` hineinfaehrt. Damit erreicht er exakt die
  // Kanaele, die `einflussVon()` misst — nicht mehr, nicht weniger —, und ein fuer alle zwoelf
  // Attribute gleicher Zuschlag verschiebt deren Anteile zueinander nicht. Die gesperrte
  // Eignungsmatrix wird nirgends beruehrt.
  //
  // Die Konstante spiegelt `BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER` in
  // lib/battle/battle-mutator-organisch.ts (Gleichheitstest: tests/battle-mutator-organisch.test.ts).
  const MUTATOR_ORGANISCH={art:"flach", jeTreffer:3.5};
  const MUTATOR_ATTRIBUTE=["power","health","stamina","intelligence","awareness","determination",
    "speed","dexterity","charisma","will","spirit","torment"];
  // Nur fuer Messungen umstellbar (window.__arena.mutatorRegel), im Spielbetrieb immer die
  // Konstante oben.
  let MUTATOR_REGEL={...MUTATOR_ORGANISCH};
  // MESSHEBEL wie ATTR_HEBUNG: zwingt fuer EINEN benannten Spieler eine Trefferzahl und
  // schaltet fuer alle anderen die Mutatoren ab (Gegenfaktus-Sonde, mutatorGegenfaktus()).
  // Im Spielbetrieb immer null.
  let MUTATOR_ZWANG=null;
  // Normalisierung wie `normalizeTraitKey` in legacy-lineup-modifiers.ts: getrimmt, klein.
  const mutatorSchluessel=(t)=>String(t==null?"":t).trim().toLowerCase();
  // Trefferzahl 0/1/2 — Spiegel von `countTraitHits()` (legacy-lineup-modifiers.ts): alle
  // positiven UND negativen Traits des Spielers, klein geschrieben, dedupliziert. Anders als
  // `traitTreffer()` oben, das exakt nach Schreibweise vergleicht und nur noch die Anzeige
  // (Trait-Chips) bedient.
  function mutatorTreffer(p){
    if(!p)return 0;
    if(MUTATOR_ZWANG)return MUTATOR_ZWANG.wer===p.n?(MUTATOR_ZWANG.treffer||0):0;
    const gezogen=new Set((MUTATOREN||[]).map(mutatorSchluessel).filter(Boolean));
    if(!gezogen.size)return 0;
    const eigene=new Set([...(p.tp||[]),...(p.tn||[])].map(mutatorSchluessel).filter(Boolean));
    let h=0; for(const t of eigene)if(gezogen.has(t))h++;
    return h;
  }
  // Hebt JEDES der zwoelf Attribute um den Tagesbonus. Kein Deckel bei 99/100: effektive
  // Attribute duerfen wie bei mitAufschlag() ueber 100 gehen (s. dort), die 1–99-Klemme der
  // Rezeptwerte in mische() bleibt die einzige Obergrenze.
  function mitMutator(a,h){
    if(!h)return a;
    const r=MUTATOR_REGEL, b={...a};
    for(const k of MUTATOR_ATTRIBUTE){
      const v=a[k]||0;
      b[k]=r.art==="prozent"?v*(1+r.jeTreffer*h):v+r.jeTreffer*h;
    }
    return b;
  }
  // Was der Tagesbonus an Eignung bringt — dieselbe gewichtete Summe, aus der die Eignung
  // selbst entsteht (gewichtet(), s. oben), einmal mit und einmal ohne Bonus. Beim flachen
  // Bonus ist das exakt `jeTreffer*h`.
  function eigMutator(p,d){
    const h=mutatorTreffer(p); if(!h)return 0;
    const W=BASIS_JE_DISC[d]||{};
    const ohne=hebungRoh(p);
    return gewichtet(mitMutator(ohne,h),W)-gewichtet(ohne,W);
  }
  // Ziehung wie im Spiel: ZWEI VERSCHIEDENE Traits aus dem gemeinsamen 36er-Pool
  // (rollMatchdayMutatorTraitsForSide), nicht 1 positiv + 1 negativ. Obere Bits des
  // Kongruenzgenerators wie in zieheFormkarten() (dort begruendet: die unteren Bits haben eine
  // winzige Periode).
  const MUTATOR_POOL=[...MUTATOR_POS,...MUTATOR_NEG];
  function zieheMutatorenWieSpiel(saat){
    let z=saat>>>0;
    const r=(n)=>{z=(Math.imul(z,1103515245)+12345)&0x7fffffff;return (z>>>16)%n;};
    const i=r(MUTATOR_POOL.length);
    const rest=MUTATOR_POOL.filter((_,j)=>j!==i);
    return [MUTATOR_POOL[i], rest[r(rest.length)]];
  }

  // WOHIN der Bonus geht. Nicht pauschal auf alles — sondern in die Kampfwerte, die von
  // den Fokus-Attributen DIESES Slots gespeist werden. Ein Vanguard schaut auf Power und
  // Health; die stecken in Angriff, Verteidigung und Leben, also landet sein Bonus dort.
  // Ein Breaker schaut auf Power und Stamina und bekommt ihn eher auf Angriff und
  // Ausdauer. Damit heisst "offensive Position" nicht nur, wo einer steht, sondern was
  // seine Eigenschaften bei ihm bewirken. Die Verteilung ist abgeleitet, nicht gesetzt:
  // sie kommt aus denselben Rezepten (REC), aus denen die Kampfwerte selbst entstehen.
  function traitVerteilung(slotId,dId){
    const sl=SLOTVON[slotId]; if(!sl)return null;
    const rec=rezeptVon(dId);
    const verteile=(attrs)=>{
      const roh={}; let summe=0;
      for(const k of KEYS){
        const w=attrs.reduce((a,attr)=>a+((rec[k]&&rec[k][attr])||0),0);
        if(w>0){roh[k]=w;summe+=w;}
      }
      if(!summe)return null;
      const anteil={}; for(const k in roh)anteil[k]=roh[k]/summe;
      return anteil;
    };
    const eng=verteile([sl.gross,sl.klein]);
    if(eng)return {anteil:eng, breit:false};
    // KEIN Kampfwert haengt an den Fokus-Attributen dieses Slots. Das ist kein
    // Sonderfall, sondern eine Luecke in der Wertekette: Charisma und Spirit tragen
    // zusammen 22 % zum TDM-Wert bei, speisen aber KEINEN der sechs Kampfwerte. Ein
    // Shotcaller oder Rally Point haette damit nichts, worauf sein Bonus gehen koennte.
    // Bis das geklaert ist, faellt die Verteilung auf das ganze Slot-Profil zurueck,
    // statt den Bonus verschwinden zu lassen — und sagt in der Anzeige, dass sie das tut.
    const breit=verteile(Object.keys(sl.profil));
    return breit?{anteil:breit, breit:true}:null;
  }

  // Punkte auf dem Disziplinwert in EFFEKTIVE ATTRIBUTE umrechnen.
  //
  // Vorher habe ich die Punkte direkt auf die Kampfwerte addiert. Das war ein Tausch
  // zwischen zwei verschiedenen Waehrungen: 8,5 Punkte auf dem Disziplinwert sind bei
  // Greenkraut (60,5) ein Sprung von 14 %, aber auf drei Kampfwerte verteilt ergaben sie
  // nur rund 4 % je Wert. Die Anzeige versprach eine grosse Verbesserung, im Kampf kam
  // ein Fuenftel davon an.
  //
  // Richtig ist der Umweg ueber die Attribute: um wie viel muessen die Fokus-Attribute
  // steigen, damit der DISZIPLINWERT um den Aufschlag steigt? Genau um diesen Faktor
  // werden sie gehoben, und die Kampfwerte entstehen danach ganz normal aus ihnen. Bei
  // Greenkraut im Vanguard heisst das power 94 -> 112,6 und health 83 -> 99,4, und daraus
  // fallen LP +13 %, ANG +16 %, VER +18 % — statt der +4 % von vorher.
  //
  // Effektive Attribute duerfen dabei ueber 100 gehen. Die Skala 0–100 gilt fuer das,
  // was ein Spieler MITBRINGT; was ein Slot daraus macht, ist eine andere Groesse.
  function mitAufschlag(a,punkte,attrs,dId){
    if(!punkte||!attrs||!attrs.length)return a;
    const W=BASIS_JE_DISC[dId]; if(!W)return a;
    const summeW=Object.values(W).reduce((x,y)=>x+y,0);
    const traegt=attrs.reduce((x,k)=>x+(W[k]||0)*(a[k]||0),0)/summeW;
    if(traegt<=0)return a;
    const f=1+punkte/traegt;
    const b={...a}; for(const k of attrs)b[k]=Math.max(0,(a[k]||0)*f);
    return b;
  }

  // Welche Attribute ein Aufschlag anfasst. Eng: die zwei Fokus-Attribute des Slots —
  // aber nur, wenn sie ueberhaupt einen Kampfwert speisen. Charisma und Spirit tun das
  // nicht; ein Shotcaller-Bonus wuerde dort spurlos versickern. Dann breit: alle
  // Attribute, die die Disziplin gewichtet.
  function betroffeneAttribute(slotId,dId,eng,slotDef){
    const W=BASIS_JE_DISC[dId]||{};
    const breit=Object.keys(W).filter(k=>W[k]>0);
    if(!eng)return breit;
    // FOOTBALL-BALANCE-RUNDE (16.09., docs/design/football-balance-runde-nach-e3-15-09.md
    // Abschnitt 6): seit PR #934 speist BASIS_JE_DISC.football aus DERSELBEN Quelle wie
    // Footballs Slot-Fokus-Attribute (spiel-eignung-overrides.ts) -- "eng" trifft deshalb
    // fast immer die zwei SCHWERSTEN Attribute der Eignungsmatrix (power/health: 22+18 von
    // 100 Punkten) und saettigt mitAufschlag()s Multiplikator strukturell (Nenner `traegt`
    // wird kuenstlich klein). Football faehrt deshalb IMMER "breit": alle neun Attribute, die
    // BASIS_JE_DISC.football ohnehin gewichtet, nicht nur die zwei Fokus-Attribute des Slots.
    // Bewusst football-spezifisch statt einer allgemeinen Regel ("eng ist bedeutungslos, wenn
    // Anzeige- und Spiel-Ordnung identisch sind") -- das Dokument selbst nennt beides
    // vertretbar und raet zur pragmatischeren, risikoaermeren Variante: Basketball/Hockey/
    // TDM nutzen weiterhin die gesperrte Matrix (eine andere Quelle als ihre Slot-Fokusse)
    // und sind von dieser Zeile unberuehrt, s. Isolationsnachweis
    // (node scripts/miss-alle-disziplinen.mjs 24, alle zwanzig, vor und nach dieser Runde).
    if(dId==="football")return breit;
    const sl=slotDef||SLOTVON[slotId]; if(!sl)return breit;
    // WELCHE REZEPTE HIER GEFRAGT SIND. Bis eben stand hier immer REC — die KAMPFrezepte.
    // Auf einer Bahn ist das die falsche Frage: dort speist kein Attribut einen Kampfwert,
    // sondern Antritt, Technik, Stehvermoegen. Solange nur TDM und Spurt existierten, fiel
    // es nicht auf; mit Takeshi's Castle brach es hart weg, weil dessen Kategorie in REC
    // gar nicht vorkommt. Jetzt fragt jede Disziplin ihre eigenen Rezepte.
    const rec=BAHN_ART[dId]?BAHN_ART[dId].rezept:rezeptVon(dId);
    if(!rec)return breit;
    const fokus=[sl.gross,sl.klein].filter(k=>W[k]>0);
    const speist=fokus.some(k=>Object.keys(rec).some(x=>rec[x]&&rec[x][k]));
    return speist?fokus:breit;
  }

  // Der fertige Aufschlag je Kampfwert.
  function traitAufschlag(p,slotId,dId){
    const tr=traitTreffer(p); if(!tr.netto)return {netto:0,teile:{},tr};
    const v=traitVerteilung(slotId,dId);
    if(!v)return {netto:tr.netto,teile:{},tr,breit:false};
    const teile={}; for(const k in v.anteil)teile[k]=tr.netto*v.anteil[k];
    return {netto:tr.netto,teile,tr,breit:v.breit};
  }

  // ===================================================================================
  // FORMKARTEN und INTENSITAET — beides gibt es im Spiel bereits.
  //
  // Formkarte: ein Wert aus [0, 2, 4, 8], gezogen je Spieltag, mit einer Farbe je Klasse
  // (legacy-lineup-modifiers.ts). Intensitaet: Schonen, Normal, Push mit -2,5 / 0 / +4
  // auf den Wert und 1 / 3 / 4 Grundermuedung (matchday-slot-roles.ts). Beide Zahlen
  // sind uebernommen, nicht gesetzt.
  const FORMWERTE=[0,2,4,8];
  const KLASSENFARBE={Berserker:"rot",Warlord:"rot",Tank:"rot",Sprinter:"gruen",Rogue:"gruen",
    Charger:"gruen",Mage:"blau",Overseer:"blau",Templar:"blau",Bard:"gelb",Hero:"gelb",
    Badass:"gelb",Tactician:"gelb"};
  const INTENSITAET={
    schonen:{label:"Schonen", wert:-2.5, mued:1, kappe:5},
    normal: {label:"Normal",  wert:0,    mued:3, kappe:8},
    push:   {label:"Push",    wert:4,    mued:4, kappe:11}
  };
  let STUFE="normal";
  let FORMKARTE={};
  function zieheFormkarten(saat){
    FORMKARTE={};
    let z=saat;
    // HOHE BITS, NICHT NIEDRIGE (Fable-Fund, Arena-Recherche). `z%n` nimmt die
    // UNTERSTEN Bits eines linearen Kongruenzgenerators — und deren Periode ist winzig:
    // bei FORMWERTE.length=4 haben die untersten zwei Bits Periode 4. Nachgerechnet
    // ergaben 24 verschiedene Saaten dadurch genau VIER verschiedene Kartensaetze, und
    // 1000 Saaten auch. Jede Messung dieses Projekts, die ueber die Saat variiert — Pp,
    // Rangtreue, Korridore —, lief damit auf vier Spielen, die sich sechsmal wiederholten,
    // statt auf 24 verschiedenen.
    //
    // `(z>>>16)` nimmt die oberen Bits, die die volle Periode haben. Mit derselben
    // Rechnung ergeben 24 Saaten jetzt 24 verschiedene Kartensaetze.
    //
    // DAS VERSCHIEBT ALLE EINGEMESSENEN ZAHLEN, und zwar zu Recht: die alten sind auf
    // einer viel zu kleinen Stichprobe entstanden. Die Basketball-Schranke
    // (0,836/0,804/87,3/101,8/82,3) gilt ab hier nicht mehr und wird neu gesetzt.
    const r=(n)=>{z=(Math.imul(z,1103515245)+12345)&0x7fffffff;return (z>>>16)%n;};
    for(const p of SQUAD)FORMKARTE[p.n]=FORMWERTE[r(FORMWERTE.length)];
    for(const o of OPP)FORMKARTE[o.n]=FORMWERTE[r(FORMWERTE.length)];
    // P4-MESSSCHALTER (nur Abnahmemessung, s. formModusMessung() in window.__arena): im Modus
    // "echt" zieht dieselbe Saat zusaetzlich ein Einsatzlisten-Szenario je Seite (FORM_MESS),
    // das Vorrang vor der Ersatzkarte hat. Grundlauf und Hebungslauf von einflussVon() sehen
    // damit in Lauf i dasselbe Szenario (gepaart). Im Spiel steht der Modus immer auf "ersatz",
    // FORM_MESS bleibt null — bit-identisch.
    FORM_MESS=FORM_MESS_MODUS==="echt"?zieheFormSzenarioEcht((saat^0x5bd1e995)>>>0,[SQUAD,OPP]):null;
  }
  const formVon=(n)=>FORMKARTE[n]||0;
  const stufenWert=()=>INTENSITAET[STUFE].wert;

  // ===================================================================================
  // ECHTE FORMKARTE UND INTENSITAET (P4, docs/design/formkarten-motor-p4-11-11.md).
  //
  // Bis hierher nahm JEDE Baufunktion `formVon(p.n)+stufenWert()` — die Ersatzkarte aus
  // zieheFormkarten() und die feste Stufe "normal". Was der Manager in der Einsatzliste
  // gespielt hat (Karten −8..+8, x2 bei Farbgleichheit, Schonen/Normal/Push), kam nie an.
  //
  // Die echte Wahl kommt jetzt ueber DASSELBE Rohr wie Slot und Haltung: den `place`-Eintrag
  // aus der Aufstellung (`{d, slot, form, intensitaet}`, gebaut von buildArenaAufstellung() in
  // lib/foundation/battle-arena/arena-aufstellung-adapter.ts — dieselbe Funktion fuer Vorlauf,
  // Pods und Arena-Anzeige). Sie greift nur, wenn
  //   - der Eintrag zur GERADE gebauten Disziplin gehoert (`e.d===d`), und
  //   - ein Zahlwert `form` gesetzt ist.
  // Welche Disziplinen den Wert bekommen, entscheidet allein die App-Seite
  // (FORMKARTEN_ECHT_DISCIPLINE_IDS in lib/battle/arena-resolved-disciplines.ts): nur
  // Disziplinen, die mit echten Karten ihre rho-/Pp-Abnahme bestanden haben. Fuer alle anderen
  // fehlt `form`, und breitPunkteVon() liefert Zeichen fuer Zeichen den alten Ausdruck
  // `formVon(p.n)+stufenWert()` — bit-identisch.
  //
  // FORM_MESS ist nur fuer die Abnahmemessung (disziplinProbe/einflussVon mit
  // `formModus:"echt"`): eine Map Name -> {form, int}, die Vorrang hat. Im Spiel immer null.
  let FORM_MESS=null;
  let FORM_MESS_MODUS="ersatz";
  // FORM_POD (18.11., Formkarten in ALLEN Disziplinen): Mini-DM-FFA liest seine Aufstellung NICHT
  // ueber das globale `place` (spieleMiniDmFfaEvent() reicht `platzJeTeam` direkt an die
  // Rollenwahl), die gespielte Karte kam dort deshalb nie an. Waehrend eines FFA-Events haelt
  // diese Map Name -> place-Eintrag fuer genau die Eintraege, die eine `form` tragen; sonst null.
  let FORM_POD=null;
  function formEchtVon(n,d){
    if(FORM_MESS&&FORM_MESS.has(n))return FORM_MESS.get(n);
    const ep=FORM_POD&&FORM_POD.get(n);
    if(ep&&ep.d===d)return {form:ep.form,int:INTENSITAET[ep.intensitaet]?ep.intensitaet:"normal"};
    const e=place[n];
    if(e&&e.d===d&&typeof e.form==="number"&&Number.isFinite(e.form))
      return {form:e.form,int:INTENSITAET[e.intensitaet]?e.intensitaet:"normal"};
    return null;
  }
  function breitPunkteVon(p,d){
    const e=formEchtVon(p.n,d);
    return e?e.form+INTENSITAET[e.int].wert:formVon(p.n)+stufenWert();
  }
  // MESS-SZENARIO "echt" (nur Abnahmemessung): je SEITE ein Kartenwert wie in der Einsatzliste
  // (legacy-lineup-modifiers.ts, calculateFormModifierForSide): Primaerkarte aus dem Kartenpool
  // eines Teams (positiv 0/2/4/8 oder negativ 0/−2/−4/−8, je zur Haelfte), mit p=0,5 eine
  // positive Zweitkarte, jede Karte mit p=0,25 farbgleich (x2); dazu je Seite eine Intensitaet
  // (gleichverteilt). Der Wert gilt fuer JEDEN Spieler der Seite gleich — genau wie
  // `formPerPlayer` in der Wertung. Bewusst die BREITE Variante (auch negative Karten, auch
  // Doppelkarten), nicht die KI-Gewohnheit (eine positive Karte): die Abnahme soll den
  // unguenstigen Fall sehen. Saat mit hohen Bits wie zieheFormkarten().
  function zieheFormSzenarioEcht(saat,seiten){
    let z=saat;
    const r=(n)=>{z=(Math.imul(z,1103515245)+12345)&0x7fffffff;return (z>>>16)%n;};
    const K=[0,2,4,8], STUFEN=["schonen","normal","push"];
    const karte=()=>K[r(4)]*(r(4)===0?2:1);
    const m=new Map();
    for(const kader of seiten){
      let form=karte()*(r(2)===0?1:-1);
      if(r(2)===0)form+=karte();
      const int=STUFEN[r(3)];
      for(const p of kader)m.set(p.n,{form,int});
    }
    return m;
  }

  // ===================================================================================
  // EINE GEWICHTUNG, NICHT ZWEI.
  //
  // Chris: "wir haben doch schon die eignung, die ein gewichteter wert ist — wieso gibt
  // es dann zusaetzlich noch unterschiedliche kampfkraft? das macht ja keinen sinn."
  //
  // Er hat recht, und es war der Konstruktionsfehler unter allen anderen. Die Eignung
  // gewichtet die zwoelf Attribute EINMAL (offizielle Disziplinmatrix). Meine
  // Kampfrezepte gewichteten dieselben zwoelf Attribute ein ZWEITES Mal, anders. Zwei
  // Gewichtungen derselben Sache muessen sich widersprechen, und sie taten es: Rustrow
  // und Baumkopf sind fast gleich bewertet (78 und 78,6), Rustrow hatte aber 45 % mehr
  // Kampfkraft. Gemessen schwankte die Kraft je Eignungspunkt zwischen 0,161 und 0,320.
  //
  // Die Rezepte bleiben — aber nur noch fuer die FORM. Sie sagen, WIE sich die Staerke
  // eines Spielers verteilt: Baumkopf zaeh, Greenkraut schlagkraeftig. WIE VIEL Staerke
  // er insgesamt hat, sagt allein die Eignung. Dafuer wird der Rohentwurf so skaliert,
  // dass die Kampfkraft proportional zur Eignung wird.
  //
  // Kampfkraft ist das Produkt aus Ueberlebenszeit und Schadensausstoss, also grob
  // LP mal ANG. Ein Faktor f auf beide hebt sie um f² — deshalb die Wurzel.
  const KRAFTMITTE=50;   // Eignung, bei der nichts skaliert wird
  function rohKraft(s){ return (s.LP*(1+s.VER/100))*(s.ANG/50); }
  function aufEignung(s,eig){
    const roh=rohKraft(s); if(roh<=0)return s;
    // Ziel: Kraft waechst linear mit der Eignung. Bei KRAFTMITTE bleibt alles wie es ist.
    const referenz=rohKraft({LP:75,VER:60,ANG:70});
    const ziel=referenz*(eig/KRAFTMITTE);

    // DIE VERTEIDIGUNG WIRD MITSKALIERT.
    //
    // Vorher fasste diese Funktion nur LP und ANG an und liess VER stehen. Damit wirkte
    // die Verteidigung als STEUER auf die beiden anderen: wer von Haus aus zaeh ist, hat
    // eine hohe rohKraft, braucht also einen kleineren Faktor — und bekommt am Ende
    // WENIGER Leben als ein weicher Spieler, dessen Werte hochskaliert werden mussten.
    //
    // Wie absurd das wird, zeigt ein Paar aus dem laufenden Spielstand: Lava Golem hat
    // Health 99 und Power 98 und kam auf 280 Leben; Seraph-11 hat Health 52 und kam auf
    // 403. Auch nach Verteidigung gerechnet blieb der Golem hinten (529 zu 581 effektive
    // Leben). Chris: "aber auch wenn Lava Golem langsam ist, er müsste ja super tanky
    // sein." Genau — und er war es nicht, weil ich die Form seiner Werte zerstoert habe.
    //
    // Jetzt wachsen alle drei Kampfwerte mit demselben Faktor. Die MENGE richtet sich
    // weiter nach der Eignung, die FORM bleibt die des Spielers: wer zaeh gebaut ist,
    // bleibt zaeh, wer hart zuschlaegt, schlaegt hart zu.
    //
    // Weil VER im Produkt steckt, laesst sich der Faktor nicht mehr geschlossen ausrechnen
    // (er stuende in einer Gleichung dritten Grades). Zwanzig Halbierungsschritte treffen
    // ihn auf sechs Stellen genau und kosten nichts — die Funktion laeuft zwoelfmal je
    // Kampfaufbau, nicht je Bild.
    const mit=(f)=>rohKraft({LP:s.LP*f,VER:s.VER*f,ANG:s.ANG*f});
    let lo=0.05,hi=8;
    for(let i=0;i<40;i++){const m=(lo+hi)/2; if(mit(m)<ziel)lo=m;else hi=m;}
    const f=(lo+hi)/2;
    const o={...s};
    o.LP =Math.max(1,s.LP *f);
    o.ANG=Math.max(1,s.ANG*f);
    o.VER=Math.max(0,s.VER*f);
    // TEMPO UND AUSDAUER WURDEN HIER TESTWEISE MITGENOMMEN — ZURUeCKGENOMMEN.
    //
    // aufEignung() normiert LP, ANG und VER auf die Eignung; TMP und AUS nicht. Ein
    // Attribut, das dort steht (im TDM: Speed 46, Dexterity 24, beide Matrixgewicht 0),
    // bekommt dadurch einen Gewinn ERSTER ORDNUNG in der einflussVon()-Messung. Testweise
    // wurden TMP und AUS mit in die Normierung genommen: die gemessene Abweichung fiel
    // von 152,4 auf 83,7 Pp, Speed und Dexterity lasen sauber 0 %.
    //
    // Am ECHTEN Kampf gemessen war das Ergebnis aber das Gegenteil von einer Reparatur.
    // Mit dem Heiler-Fix aus #654 gewinnt V-W TDM inzwischen 100 % — mit GESTREUTEN
    // Ergebnissen (6:0 neunmal, 6:2 fuenfmal, 6:1 viermal, Rest knapper). Mit der Kappung
    // wurden daraus 96 % Siegquote, aber 23 von 24 Kaempfen 6:0 — die Kappung nahm der
    // KI genau die Bewegungsfreiheit, mit der sie ueberhaupt an V-W herankommt, und
    // machte aus einem Sieg einen Blowout.
    //
    // Die Messung (einflussVon) zeigt weiterhin richtig, dass TMP/AUS ausserhalb der
    // Normierung liegen und Speed/Dexterity dort unbepreist Einfluss kaufen — das bleibt
    // ein echter struktureller Befund. Aber ihn am LIVE-KAMPF zu reparieren, verschlechtert
    // das Spiel; die 100-%-Quote nach dem Heiler-Fix ist der naechste offene Punkt, den
    // #654 schon benennt, und den man NICHT durch Anfassen von aufEignung() loest.
    return o;
  }

  // ===================================================================================
  // DAS ARENA-CHASSIS.
  //
  // Was das Bahn-Chassis fuer die Rennen ist, ist dies fuer die Kaempfe: ein Motor,
  // mehrere Disziplinen. TDM, Mini-DM, Fechten und Battlefield sind alle „zwei Gruppen
  // treffen aufeinander" — sie unterscheiden sich darin, WIE VIELE, WORAUS sich die
  // Kampfwerte speisen und was ueberhaupt zaehlt.
  //
  // Die fuenf Kampfwerte bleiben ueberall dieselben (ANG, VER, LP, TMP, AUS); was sie
  // speist, kommt aus der Matrix der jeweiligen Disziplin. Vorher hing das an einer
  // Kategorie ("power" oder "speed") — zwei Rezeptsaetze fuer zwanzig Disziplinen, und
  // eine neue Disziplin haette einfach den Satz einer anderen geerbt.
  //
  // Wer hier eine Disziplin eintraegt, bekommt sie fertig: Aufstellung aus den erzeugten
  // Slots, Motor fuer die Abnahmemessung, Reiter in der Oberflaeche.

  // ===================================================================================
  // WO DIE REZEPTE HERKOMMEN — Daten-Datei zuerst, Motor als Rueckfall.
  // (Plan: docs/design/battle-arena-multi-disziplin-plan.md, Abschnitt 1.2 Punkt 1.)
  //
  // Ein Rezept ist reine Datei-Ware: `{SUBSKILL:{attribut:prozent}}`. Es steht seit jeher
  // mitten in den vier Chassis-Tabellen (ARENA_ART, FELDSPIEL_ART, BUEHNE_ART, BAHN_ART),
  // und genau dort wird bei jeder Kalibrier-Runde editiert — mitten im Motorcode einer
  // 13.000-Zeilen-Datei. Deshalb gibt es jetzt public/mockups/battle-mode.rezepte.js:
  // eine Datei, die VOR dieser hier geladen wird und `window.__ARENA_REZEPTE` setzt.
  //
  // DIE REGEL IST EINZEILIG: Fuehrt die Daten-Datei die Disziplin, gilt die Daten-Datei;
  // sonst gilt das Rezept, das in der Chassis-Tabelle steht. Damit kann der Umzug
  // DISZIPLIN FUER DISZIPLIN gehen, statt in einem Rutsch zwanzig Rezepte zu verschieben
  // (und zwanzig Gelegenheiten zu schaffen, dabei eine Zahl zu verlieren). Heute ist nur
  // Basketball umgezogen; die uebrigen 19 laufen unveraendert ueber den Rueckfall.
  //
  // Der Fall "nirgends ein Rezept" ist ein FEHLER und wird laut. Still auf ein anderes
  // Rezept auszuweichen waere schlimmer als ein Abbruch: dann spielte eine Disziplin
  // heimlich mit fremden Gewichten weiter, und keine Messung wuerde es merken (derselbe
  // Grundsatz wie bei bahnSerie: "wer sich nicht anmeldet, wird nicht still durch Spurt
  // ersetzt").
  function rezeptAus(dId,inline){
    const ausDatei=(typeof window!=="undefined"&&window.__ARENA_REZEPTE)?window.__ARENA_REZEPTE[dId]:null;
    if(ausDatei)return ausDatei;
    if(inline)return inline;
    throw new Error("Kein Rezept fuer \""+dId+"\": weder in battle-mode.rezepte.js "
      +"(window.__ARENA_REZEPTE) noch inline im Motor. Wird battle-mode.rezepte.js VOR "
      +"battle-mode.engine.js geladen?");
  }
  // Zieht eine ganze Chassis-Tabelle nach. Wird einmal fuer alle vier aufgerufen, sobald
  // alle vier stehen (s. unten bei BAHN_ART) — vor der ersten Lesung eines Rezepts.
  function rezepteNachziehen(tabelle){
    for(const dId of Object.keys(tabelle))tabelle[dId].rezept=rezeptAus(dId,tabelle[dId].rezept);
  }

  const ARENA_ART={
    // MATRIX: power 28, health 20, stamina 14, spirit 12, charisma 10, determination 6,
    // intelligence 6, awareness 2, torment 2.
    //
    // REZEPT ABSICHTLICH UNVERAENDERT GELASSEN — nachgemessen, nicht vergessen. Mit dem
    // korrigierten Massstab (s. MOTOREN unten, "Anteil am Gesamtbeitrag") liest dieses
    // Rezept bei n=12 54,2 Pp; das ist der grosse Sprung dieser Runde, denn derselbe
    // Kampf las mit dem alten, kurzgeschlossenen Massstab ueber 150 Pp. Der Fehler lag
    // im Massstab, nicht im Rezept.
    //
    // Vier neue TDM-Rezepte wurden gebaut und gemessen, um die restlichen 54 Pp
    // wegzuarbeiten: ein voller Neubau (168 Pp — schlechter), eine gezielte Korrektur
    // der groessten Luecken aus der Messung (83 Pp — schlechter), und zwei ANG/VER-Sorten,
    // die sich nur in Nuancen unterschieden (114,5 und 58,9 Pp bei n=6 — ein Ausschlag,
    // der allein aus der Stichprobe kommen konnte). Bei doppeltem n bestaetigte sich genau
    // das: die bessere der beiden ANG/VER-Sorten lag bei n=12 bei 57,9 Pp — innerhalb der
    // Streuung von REC.power (54,2 Pp), nicht darunter. Jeder Umbauversuch war also
    // entweder schlechter oder ununterscheidbar vom Nichtstun.
    //
    // Der wahrscheinliche Grund steht schon bei Fechten und Battlefield unten: TMP und
    // AUS liegen ausserhalb der Eignungs-Normierung und haben Effekte erster Ordnung auf
    // den Kampf selbst, nicht nur auf die Gewichtung — und REC.power traegt in TMP/AUS
    // ausgerechnet die Attribute, die den Kampf am Laufen halten (speed/dexterity fuers
    // Tempo, stamina fuers Durchhalten), waehrend ANG/VER durch aufEignung() proportional
    // zur Eignung skalieren und daher wenig Spielraum fuer Feintuning lassen. TDM bleibt
    // damit die einzige der drei Zieldisziplinen ueber 15 Pp — offener Befund fuer eine
    // naechste Runde, die vermutlich am Chassis (aufEignung/TMP-AUS-Normierung) ansetzen
    // muesste statt an den Rezeptgewichten.
    //
    // NACHGEZOGEN, NICHTS GEAENDERT (Task #39, 02.10., docs/design/tdm-pp-rezeptrunde-
    // diagnose-02-10.md). n=48 war an der Laufzeit nicht erreichbar (~785s/Lauf, ~10,5h je
    // Saatstrom) — das fruehere Speicherleck ist fuer TDM mitbehoben (ea10d442). Best
    // erreichbare Messung (n=2/n=6, zwei Stroeme): 65,9/69,9/75,8 Pp, klar ueber der
    // Schranke und in der Richtung, die bei groesserem n eher waechst als schrumpft. rho
    // je Spiel 0,404 (n=24) bleibt die eigentlich bindende Verletzung (CLAUDE.md: rho vor
    // Pp) und haengt an der Zielwahl (Geometrie statt Bedrohung/Eignung), nicht am Rezept.
    //
    // PERSOENLICHKEITS-HANDWERK (P1, 07.10., s. persDefVon() oben): VORERST AUS. Mit
    // ["z","b"] (V9) bestand TDM die Kriterien A-E der Opus-Empfehlung vom 02.10. in beiden
    // Saatstroemen (rho je Spiel 0,324/0,247 -> 0,416/0,432, Star Rang 1 2 % -> 14-15 %), das
    // Pflichtkriterium F (Pp nicht mehr als 6 ueber Ist) ist aber NICHT gemessen: die
    // TDM-Pp-Messung (n=6, zwei Stroeme, vorher/nachher) kam auf der ueberlasteten Messmaschine
    // in 2,7 h nicht ins Ziel. Nach CLAUDE.md ist Pp eine Pflichtpruefung — ohne Zahl kein
    // Einbau. Battlefield hat F mit V9 deutlich verfehlt, die Richtung ist also nicht
    // selbstverstaendlich. Einschalten = ["z","b"] hier, sobald F gemessen ist (Dokument
    // arena-zielwahl-opus-empfehlung-02-10.md, Abschnitt 10).
    tdm:{ label:"TDM", jeSeite:6, rezept:REC.power, persHandwerk:[] },

    "mini-dm":{
      // MATRIX: torment 24, health 20, power 16, stamina 16, will 14, dexterity 10.
      //
      // SECHS Attribute, und keins davon ist Charisma, Intelligence oder Spirit. Das ist
      // die Ansage: hier fuehrt niemand, hier liest niemand — hier wird geschlagen und
      // eingesteckt. Vier gegen vier, kein Platz zum Ausweichen.
      //
      // Vor allem fehlt SPEED. Im TDM speist Speed mit 46 die Bewegung, obwohl die
      // TDM-Matrix ihn mit null bepreist — der Befund, der unten offen steht. Bei einer
      // neuen Disziplin diesen Fehler zu wiederholen waere mutwillig: das Tempo speist
      // sich hier aus Dexterity, Ausdauer und Torment, also aus dem, was die Matrix
      // wirklich fuehrt.
      label:"Mini-DM", jeSeite:4,
      // PERSOENLICHKEITS-HANDWERK (P1, 07.10.): NUR der Zusammenhalt (V5). Jede Variante, die
      // hier auch die Bindung vereinheitlicht, kostete die Team-Ergebnistreue 10-19
      // Prozentpunkte (Opus-Empfehlung 02.10., Abschnitt 2.3) — die geht vor einem hoeheren
      // Median (dort Abschnitt 7, Abbruchregel 3).
      persHandwerk:["z"],
      rezept:{ANG:{torment:46,power:34,dexterity:20},
              VER:{health:44,stamina:30,will:26},
              LP:{health:42,stamina:32,will:26},
              TMP:{dexterity:40,stamina:32,torment:28},
              AUS:{stamina:48,will:32,health:20}},
      // DER SCHLAGWECHSEL DES 4-TEAM-FFA (13.10., s. Kopfkommentar bei mdffaSchlagwechsel()).
      // Das ist das Format, das gespielt wird; `rezept` darueber speist nur noch das
      // 4-gegen-4 (MOTOREN["mini-dm"], Entwickler-Arena). KEINE eigene Gewichtung: welches
      // Attribut wie viel zaehlt, kommt allein aus BASIS_JE_DISC["mini-dm"] (Chris' Override,
      // lib/player-generator/spiel-eignung-overrides.ts). Hier steht nur, WIE eine Mechanik
      // gebaut ist — und `hebel`, wie stark sie auf die Wertung durchschlaegt, damit am Ende
      // jedes Attribut mit seinem Gewicht ankommt (Budget-Methode, Pp ≤ 25, zwei Saatstroeme).
      //
      // KALIBRIERT (13.10., scripts/miss-mini-dm-ffa-abnahme.mjs, kaderfest: zehn echte Kader,
      // 210 Vierergruppen x 6 Events, zwei Saatstroeme; die Sweep-Tabelle steht in der PR):
      //   kappa 0,3 -> 0,12  Der groesste Hebel. Je mehr das Profil statt der Eignung die
      //                      Grundkanaele treibt, desto mehr misst die Runde Begegnungen von
      //                      Profilen statt der Summe (Nachtkonzept 1.5, „Verlust 1"): rho je
      //                      Runde 0,745 (0,3) -> 0,805 (0,15) -> 0,82 (0,12), Pp 18 -> 9.
      //   kappaWege 0,4      Die WEGE (Finisher setzen/halten, Schwachstelle, Positionierung,
      //                      Buendnis) lesen das Profil staerker — dort soll man sehen, wer was
      //                      kann. Kostet gegen kappaWege = kappa rund 0,007 rho je Runde.
      //   spreizung 1 -> 3   Mehr Eignungssignal gegen den Wuerfel; ueber 3 flach (Klemmen).
      //   Intelligence       Schwachstelle + Positionierung HEBEN die Rangtreue (ohne beide:
      //                      0,771 statt 0,805 je Runde) — wer liest, wer wackelt, macht das FFA
      //                      gerechter, nicht lauter.
      //   Spirit             Das Buendnis kostet Rangtreue (es jagt den Fuehrenden, der meist
      //                      der Beste ist): ohne Buendnis 0,824, mit 0,812 je Runde. Deshalb
      //                      Grundchance 0,15 statt 0,30, und Zange/Deckung/Beute wachsen mit dem
      //                      Spirit der Verbuendeten — sonst laese Spirit im Pp nur ueber die
      //                      Eignung, nicht ueber die eigene Mechanik (gemessen: ohne Skalierung
      //                      Rohgewinn 1,26 gegen 1,24 ohne Buendnis, mit Skalierung 1,51).
      ffa:{
        takte:12, mitte:50, kappa:0.12, kappaWege:0.4, spreizung:3,
        stand:100, wucht:11, treffer:0.70, bruchpunkt:0.30, vergeltung:0.3, muedigkeit:0.04,
        nebenweg:0.6,
        finisher:{basis:0},
        schwachstelle:{basis:0.5, bonus:0.25},
        position:{basis:0.25},
        buendnis:{basis:0.15, dauer:2, zange:0.10, deckung:0.15, beute:1},
        ring:{ab:9, stufen:[5,9,14,20]},
        wertung:{finish:25, schaden:15, takt:2, ueberstanden:4},
        hebel:{stand:6.5, wucht:5, treffer:4, ausdauer:5, finisher:5, schwachstelle:3, position:3, buendnis:15}
      },
      // DAUER-REGEL "neu2" (01.12., docs/design/dauer-minidm-01-12.md): die Rollenrunden sind echte Live-Gefechte (rund 20 Takte, die Buehne zeigt sie im natuerlichen
      // Tempo) und ein FINALE der besten zwei Teams entscheidet Platz 1/2. Nur die Abweichungen von `ffa`; `finale` gilt zusaetzlich fuer das Finale. Rundenpunkte
      // 4-3-2-1 und Liga-Punkte 2-1-0-0 bleiben. Kampf-Zielwahl "alt" und Dauer-Regel "alt"/"neu" rechnen weiter mit `ffa` allein (bit-gleich, Fingerabdruck).
      ffaLang:{
        takte:30, stand:200, muedigkeit:0.02,
        ring:{ab:16, stufen:[6,11,17,24]},
        wertung:{finish:35, schaden:22, takt:2, ueberstanden:6},
        finale:{takte:28, stand:330, ring:{ab:18, stufen:[6,11,17,24]}}
      }
    },

    // FECHTEN AUSGEZOGEN, CHASSIS-WECHSEL AUF DIE BUeHNE (03.09., Recherche
    // docs/design/tennis-fechten-rollout-plan.md). Fechten ist real ein 1-gegen-1-
    // Gefecht, keine Fuenf-gegen-fuenf-Auseinandersetzung wie TDM/Mini-DM/Battlefield —
    // der Eintrag steht jetzt in BUEHNE_ART.fechten, mit einem ersten Sieben-Rollen-
    // Rezept aus derselben MATRIX (torment 25, dexterity 20, speed 16, awareness 15,
    // power 10, determination 6, health 4, intelligence 4). Entfernt statt nur
    // ergaenzt, damit istArena("fechten") nicht weiter true zurueckgibt und irgendwo
    // (Aufstellung, Rezept-Tools) falsch verzweigt — dieselbe Registrierungs-Warnung wie
    // bei Tennis, hier unkritischer, weil die BUEHNE_ART-Schleife ohnehin NACH der
    // ARENA_ART-Schleife registriert (s. MOTOREN unten), ein doppelter Eintrag also
    // schon vorher zugunsten der Buehne aufgeloest worden waere.

    battlefield:{
      // MATRIX: charisma 20, intelligence 16, spirit 16, torment 12, power 10,
      // awareness 10, health 8, determination 4, stamina 4.
      //
      // Die einzige Kampfdisziplin, in der Power nicht oben steht — sie steht mit 10 im
      // Mittelfeld, waehrend Charisma, Intelligence und Spirit zusammen die Haelfte des
      // Gewichts tragen. Das ist keine Schlaegerei, das ist ein GEFUEHRTES Gefecht: wer
      // die Lage liest und seine Leute zusammenhaelt, gewinnt.
      //
      // Deshalb speist Charisma hier den Angriff mit (ein Befehl richtet mehr aus als
      // ein Schlag), Spirit die Verteidigung, und das Tempo kommt aus Aufmerksamkeit und
      // Verstand statt aus den Beinen: man ist frueher da, weil man frueher weiss, wohin.
      // JESEITE 4 -> 6 (27.10.): die Saison schickt 2 bis 6 je Seite, und die Aufstellung
      // kennt je Kadergroesse eigene Rollen (BATTLEFIELD_SLOTS_JE_K). Mit 4 fielen Field
      // Control und Disruptor bei 5/6 gesetzten Spielern lautlos weg (dieselbe Fehlerklasse
      // wie Spurts F1, s. organisch-tdm-battlefield-ispy-27-10.md Abschnitt 4). Kleinere
      // Aufstellungen spielt build() weiter mit der gesetzten Zahl.
      label:"Battlefield", jeSeite:6,
      // PERSOENLICHKEITS-HANDWERK (P1, 07.10.): BEWUSST AUS — Abbruchregel 1 der Opus-Empfehlung
      // (Abschnitt 7: "Verfehlt eine Disziplin eines der Kriterien A-F -> nur dort
      // persHandwerk:[]"). Mit ["z","b"] (V9) bestand Battlefield A-E klar (rho je Spiel
      // 0,399/0,391 -> 0,583/0,616, Saison 0,31 -> 0,81/0,76), verfehlte aber F deutlich: Pp
      // (n=12, zwei Stroeme) 35,7/48,6 -> 62,8/85,4, erlaubt waren +6. Charisma (Matrix 20)
      // fiel dabei von rund 20 % auf rund 1 % gemessenen Einfluss — die Mechanik belohnt mit
      // V9 die Eignung zwar besser im Ergebnis, aber aus den falschen Attributen. Befund und
      // Zahlen: docs/design/arena-zielwahl-opus-empfehlung-02-10.md, Abschnitt 10.
      persHandwerk:[],
      // NACHGEZOGEN, WEIL DIE MESSUNG ES VERLANGT HAT. Erste Fassung stand bei 110 Pp,
      // und das Profil sagte genau, warum: Entschlossenheit und Ausdauer lasen 24,6 und
      // 24,4 % bei einem Matrixgewicht von je 4, waehrend Charisma (20), Intelligence
      // (16) und Spirit (16) zusammen auf 8 % kamen.
      //
      // Der Grund ist kein Zufall, sondern eine Eigenschaft des Modells: aufEignung()
      // normiert LP, ANG und VER auf die Eignung — TMP und AUS nicht. Wer ein Attribut
      // dorthin setzt, gibt ihm einen Bonus ERSTER ORDNUNG, voellig unabhaengig davon,
      // was die Matrix dazu sagt. Ich hatte ausgerechnet die beiden schwaechsten
      // Attribute der Matrix in die Ausdauer gesetzt.
      //
      // Jetzt tragen die schweren Attribute auch Tempo und Ausdauer: wer die Lage liest
      // und seine Leute zusammenhaelt, ist frueher da und haelt laenger durch. Ausdauer
      // und Entschlossenheit bleiben mit kleinem Anteil drin — die Matrix gibt ihnen 4,
      // nicht 0.
      rezept:{ANG:{torment:38,power:32,charisma:30},
              VER:{spirit:40,health:32,awareness:28},
              LP:{health:32,spirit:32,charisma:28,determination:8},
              TMP:{awareness:36,intelligence:34,charisma:30},
              AUS:{spirit:36,charisma:32,intelligence:24,stamina:8}}
    }
  };
  const istArena=(d)=>!!ARENA_ART[d];
  const rezeptVon=(dId)=>(ARENA_ART[dId]&&ARENA_ART[dId].rezept)||REC[(DISCS[dId]||{}).cat]||REC.power;
  const jeSeiteVon=(dId)=>
    (ARENA_ART[dId]&&ARENA_ART[dId].jeSeite)
    ||(typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[dId]&&FELDSPIEL_ART[dId].jeSeite)
    ||(typeof BUEHNE_ART!=="undefined"&&BUEHNE_ART[dId]&&BUEHNE_ART[dId].jeSeite)
    ||6;

  // ===================================================================================
  // BATTLEFIELD-DOMINATION: ein Kontrollpunkt-Sieg neben "alle Gegner liegen".
  //
  // Chris am 22.09., nach `docs/design/arena-mini-dm-tdm-battlefield-rollout-plan.md`
  // (Abschnitt 3.2/4.2, Option 3 "Objective-Layer fuer Battlefield" — dort ausdruecklich
  // nur als "Diskussionsgrundlage" eingestuft, "liegt ausserhalb dessen, was diese
  // Recherche vorwegnehmen soll"): "battlefield wolltest du ja nen domination modus bauen
  // den sehe ich noch nicht, aktuell normale kampfarena." Das hier ist die tatsaechliche
  // Umsetzung — AUSSCHLIESSLICH fuer Battlefield. TDM und Mini-DM bleiben reines
  // Deathmatch (ihre eigenen Matrix-Kommentare sagen das explizit, s. ARENA_ART oben);
  // `beitragVon`, die von allen drei geteilte Wertformel, wird an keiner Stelle angefasst.
  //
  // EIN KONTROLLPUNKT, in der Mitte des Kampfplatzes (MID, H/2) — derselbe Punkt, um den
  // sich beide Seiten laut bodenArena() ohnehin gruppieren (Steinring, Mittellinie).
  // Vorbild Unity FPSSample CapturePoint.cs (Recherche Abschnitt 3.2): pro Tick wird
  // ausgewertet, wie viele Kaempfer jeder Seite sich in seinem Radius befinden — keine
  // harte Meter-Zone wie Basketballs zonenTiefe, sondern eine fortlaufende Naehe-Pruefung
  // mit derselben dist()-Funktion, die der Kampf schon fuer Reichweite und Bindung
  // benutzt (chooseTarget/bindAn). "Battlefield hat Reihen, keine Meter-Zonen" (Recherche
  // Abschnitt 1.0) heisst hier: keine neue Positions-Einheit einfuehren, sondern denselben
  // Pixel-Abstand messen wie ueberall sonst im Motor.
  //
  // RADIUS 230 deckt bei den Battlefield-Spaltenabstaenden (homeFor: MID vor 140/300/460)
  // vor allem Reihe 0 ab — dort stehen seit dem Reihen-Fix vom 03.09. (SLOT_ZUSATZ.
  // battlefield) ausgerechnet Siege Core und Morale Anchor, die "Fronten druecken" bzw.
  // "Linien zusammenhalten". Spotter (Reihe 1) und Commander (Reihe 2) erreichen den
  // Punkt nur, wenn die Formation tatsaechlich vorruckt (Offensivzwang nach 4,5 s, Sudden
  // Death ab t=50, Endspiel) — folgerichtig: ein Fuehrungsoffizier haelt sich zurueck, bis
  // er gebraucht wird, genau wie sein Slot-Text es beschreibt.
  //
  // BESITZ WECHSELT NUR, WENN GENAU EINE SEITE PRAeSENT IST (dasselbe Unity-Vorbild:
  // Kontrollpunkte "kontern" sich gegenseitig, solange beide Seiten dort stehen — kein
  // Fortschritt in beide Richtungen zugleich). Steht niemand am Punkt, haelt er seinen
  // letzten Besitz statt auf neutral zurueckzufallen — ein verlassener Punkt bleibt erobert.
  //
  // PUNKTERATE UND SIEGLIMIT, fuer unser Tempo kalibriert, NICHT von Xonotics Standardwerten
  // (1 Punkt/5 s) uebernommen — die sind fuer 15-Minuten-Runden gedacht, ein Battlefield-
  // Kampf hier laeuft 60-95 Sekunden (s. t>95-Kampfende weiter unten). punkteZumSieg=150 bei
  // punkteJeSekunde=6 heisst: 25 Sekunden ununterbrochener Alleinbesitz reichen zum Sieg —
  // erreichbar INNERHALB EINES EINZELNEN SPIELS (CLAUDE.md: "das muss REALISTISCH innerhalb
  // von einem Spiel ablaufen"), aber nicht so schnell, dass die erste Beruehrung schon
  // entscheidet. Wird das Limit von keiner Seite erreicht, entscheidet nach Kampfende der
  // Punktestand (s. finish()/dominationSieger unten) — der zweite, in Abschnitt 3 der
  // Aufgabe verlangte Sieg-Weg.
  //
  // ROLLENBONUS, exklusiv fuer DIESE Punktwertung (Recherche Abschnitt 3.3: "ein
  // rollenspezifischer Bonus im Beitrag [waere] naeher an der Fiktion" — hier umgesetzt,
  // OHNE beitragVon anzufassen): Siege Core zaehlt beim EROBERN eines Punktes, der nicht
  // schon der eigenen Seite gehoert, 1,6-fach — "drueckt Fronten mit Power und Torment"
  // wird damit zum ersten Mal eine MECHANISCHE Eigenschaft, nicht nur ein Attributsprofil.
  // Ein Commander-Bonus beim HALTEN ist bewusst NICHT umgesetzt: er steht in Reihe 2
  // (MID∓460) und erreicht den Punkt kaum je, ohne die Formations-/Leinen-Logik zu aendern,
  // die sich alle drei Arena-Disziplinen teilen — als Folgevorschlag im PR vermerkt (z.B.
  // ein zweiter, rueckwaertiger Kontrollpunkt eigens fuer Reihe 2), nicht in dieser Runde
  // umgesetzt.
  //
  // ===================================================================================
  // NACHTRAG 27.10. (Task #198): DREI PUNKTE, JEDE ROLLE EROBERT, KEINE FESTE ZUTEILUNG.
  //
  // Chris am 27.10., woertlich: „bei battlefield und 2 spielern müssen alle agieren, auch der
  // commander und der spotter können und sollen ja felder einnehmen bzw es versuchen. Spieler
  // müssen auch rotieren und taktisch agieren, es soll keine fixe aufteilung sein wer an
  // welchem slot ist sonst gibt es ja absolut keine dynamik und es ist wie ein 1v1 DM an jedem
  // ort."
  //
  // BEFUND VORHER (gemessen/gelesen, nicht vermutet): EIN Punkt in der Mitte; niemand lief je
  // gezielt zu ihm — erreicht wurde er nur, weil Reihe 0 ohnehin dort steht. Commander (Reihe 2)
  // und Spotter (Reihe 1) hielt die Formationsleine (reihenAnker) hinten, s. Kommentar oben.
  // Und bei 2 gegen 2 setzte `endspiel` (live<=2) JEDEN Kaempfer ab Sekunde 0 in den
  // Offensivzwang (nearest(foes)) — ein reines Deathmatch, der Punkt war Kulisse.
  //
  // JETZT:
  //  - DREI ORTE nach K6 Abschnitt 4 (battlefield-domination-konzept-14-10.md): Nord, Mitte,
  //    Sued auf der Mittellinie, Radius 65, 2 Punkte/s je gehaltenem Ort (K6 Abschnitt 5:
  //    wer alle drei haelt, kommt auf dieselben 6/s wie der alte Einzelpunkt).
  //  - JEDE ROLLE ZAEHLT BEIM EROBERN MINDESTENS 1 (Standard), einige mehr — der thematische
  //    Zusatz liegt OBEN DRAUF, keine Rolle ist wirkungslos:
  //      erobern  Gewicht beim Nehmen eines gegnerischen Ortes (Standard 1)
  //      neutral  Gewicht beim Nehmen eines neutralen Ortes (Standard = erobern)
  //      halten   wie schnell eigene Alleinpraesenz an einem EIGENEN Ort gegnerischen
  //               Teilfortschritt zurueckdraengt (Standard 1; vorher blieb er ewig stehen)
  //      stoeren  wie schnell sie gegnerischen Teilfortschritt an einem UMKAEMPFTEN Ort
  //               abbaut (Standard 0 — nur der Disruptor)
  //  - DIE PUNKTWAHL IST DYNAMISCH (dominationZielWahl weiter unten): jeder Kaempfer waehlt
  //    alle 1,2-2,8 s (Bindung) und sofort nach jedem Besitzwechsel neu, nach Besitz, Bedrohung,
  //    Bedarf (wie viele Eigene schon dort sind/hinlaufen), Entfernung, Spielstand/Restzeit und
  //    seiner Taktik (Haltung + Befehl: offensiv/verfolgen/flanke nimmt lieber, defensiv/
  //    decken/hinter haelt lieber). Keine Rolle ist an einen Ort gebunden.
  //  - In der Domination ersetzt der Ort die Formation: Leine, Reihenanker, "hinter"/"decken"-
  //    Klammern und der Offensivzwang greifen bei Battlefield NICHT mehr (TDM/Mini-DM
  //    unveraendert). Gekaempft wird, wer am eigenen Zielort steht oder einem zu nahe kommt.
  //
  // Bewusst NICHT in dieser Runde (eigene Kalibrier-/Baurunde nach K6): Respawn, Ende des
  // Eliminationssiegs, laengere Spielzeit, Spielerwert aus Haltesekunden/Eroberungen.
  // `beitragVon`/wert() bleiben unangetastet; Battlefield ist weiter NICHT an die Wertung
  // angeschlossen.
  const ARENA_DOMINATION={
    battlefield:{
      orte:[{name:"Nord",fy:85/470},{name:"Mitte",fy:0.5},{name:"Süd",fy:385/470}],
      radius:65, kapZeit:5, punkteJeSekunde:2, punkteZumSieg:150,
      rolle:{
        siegecore:{erobern:1.6},
        fieldcontrol:{erobern:1.3,halten:1.3},
        commander:{erobern:1.25},
        spotter:{neutral:1.5},
        moraleanchor:{halten:1.6},
        disruptor:{stoeren:1}
      }
    }
  };
  const dominationVon=(d)=>ARENA_DOMINATION[d]||null;
  // Die vier Gewichte einer Rolle, mit Standard. JEDE Rolle (auch eine ohne Eintrag, auch
  // ein Slot null) erobert mit mindestens 1.
  function kpRolleVon(slot){
    const r=(KP&&KP.rolle&&slot&&KP.rolle[slot])||{};
    const erobern=Math.max(1,r.erobern??1);
    return {erobern, neutral:Math.max(1,r.neutral??erobern), halten:Math.max(1,r.halten??1), stoeren:r.stoeren??0};
  }

