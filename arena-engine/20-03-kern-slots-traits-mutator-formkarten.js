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
  const MATRIX_SPEED_TDM={
    "tdm":{basis:{power:22,health:20,stamina:14,spirit:12,charisma:10,determination:6,intelligence:6,speed:6,awareness:2,torment:2},slots:[
        {id:"vanguard",label:"Vanguard",text:"Oeffnet Teamfights mit Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:27.4,health:23.4,stamina:11.8,spirit:10.1,charisma:8.4,determination:5.1,speed:5.1,intelligence:5.1,awareness:1.8,torment:1.8}},
        {id:"skirmisher",label:"Skirmisher",text:"Sucht schnelle Picks und haelt Tempo im Fight.",gross:"stamina",klein:"spirit",last:"health",mueh:"medium",profil:{stamina:19.4,power:19.2,health:17.5,spirit:15.4,charisma:8.8,determination:5.3,speed:5.3,intelligence:5.3,awareness:1.8,torment:1.8}},
        {id:"shotcaller",label:"Shotcaller",text:"Ordnet den Fight über Intelligence und Charisma.",gross:"charisma",klein:"intelligence",last:"power",mueh:"low",profil:{power:20.1,health:18.3,charisma:14.4,stamina:12.8,spirit:11,intelligence:8.7,determination:5.5,speed:5.5,awareness:1.9,torment:1.9}},
        {id:"holdline",label:"Hold Line",text:"Stabilisiert knappe Phasen mit Health und Determination.",gross:"health",klein:"determination",last:"stamina",mueh:"medium",profil:{health:25.4,power:19.5,stamina:12.4,spirit:10.7,charisma:8.9,determination:8.7,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"rallypoint",label:"Rally Point",text:"Hebt Team-Momentum über Spirit und Charisma.",gross:"spirit",klein:"charisma",last:"power",mueh:"low",profil:{power:19.4,health:17.7,spirit:17.3,charisma:13.4,stamina:12.4,determination:5.4,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"breaker",label:"Breaker",text:"Bricht Widerstand mit Power und Torment.",gross:"power",klein:"speed",last:"awareness",mueh:"high",profil:{power:26.4,health:17.8,stamina:15.2,speed:9.3,spirit:7.5,intelligence:6.2,determination:6,charisma:6,awareness:2.8,torment:2.8}}
    ]},
    "gewichtheben":{basis:{power:34,charisma:23,health:16,determination:12,will:7,dexterity:6,stamina:2},slots:[
        {id:"poweropener",label:"Power Opener",text:"Setzt die Basis über maximale Power.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:39.4,health:19.4,charisma:18.8,determination:9.9,will:5.8,dexterity:5,stamina:1.8}},
        {id:"safelift",label:"Safe Lift",text:"Sichert Punkte über Health und Determination.",gross:"health",klein:"determination",last:"power",mueh:"low",profil:{power:29.7,health:21.4,charisma:20.1,determination:15.4,will:6.2,dexterity:5.3,stamina:1.8}},
        {id:"pressurelift",label:"Pressure Lift",text:"Geht aggressiv in schwere Versuche.",gross:"charisma",klein:"power",last:"health",mueh:"high",profil:{power:37.4,charisma:28.4,health:12.6,determination:9.5,will:5.6,dexterity:4.8,stamina:1.7}},
        {id:"technicallift",label:"Technical Lift",text:"Belohnt saubere Ausfuehrung über Dexterity und Power.",gross:"dexterity",klein:"power",last:"power",mueh:"medium",profil:{power:33,charisma:22.3,health:15.6,determination:11.7,dexterity:8.7,will:6.8,stamina:2}},
        {id:"gripanchor",label:"Grip Anchor",text:"Haelt über Will und Determination, wenn es eng wird.",gross:"determination",klein:"will",last:"health",mueh:"medium",profil:{power:31.2,charisma:21.1,determination:15.4,health:14.7,will:10.1,dexterity:5.6,stamina:1.9}},
        {id:"finalattempt",label:"Final Attempt",text:"Lebt vom grossen Moment und Charisma.",gross:"charisma",klein:"will",last:"stamina",mueh:"medium",profil:{power:33.3,charisma:27.3,health:12.3,determination:10.2,will:7.5,dexterity:6.7,stamina:2.8}}
    ]}
  };
  const MATRIX_TDM_POWER={
    "tdm":{basis:{power:25,health:20,stamina:14,spirit:12,charisma:7,determination:6,intelligence:6,speed:6,awareness:2,torment:2},slots:[
        {id:"vanguard",label:"Vanguard",text:"Öffnet Teamfights mit Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:30.4,health:23.4,stamina:11.6,spirit:10,charisma:5.9,determination:5.1,speed:5.1,intelligence:5.1,awareness:1.8,torment:1.8}},
        {id:"skirmisher",label:"Skirmisher",text:"Sucht schnelle Picks und hält Tempo im Fight.",gross:"stamina",klein:"spirit",last:"health",mueh:"medium",profil:{power:21.9,stamina:19.4,health:17.5,spirit:15.4,charisma:6.2,determination:5.3,speed:5.3,intelligence:5.3,awareness:1.8,torment:1.8}},
        {id:"shotcaller",label:"Shotcaller",text:"Ordnet den Fight über Intelligence und Charisma.",gross:"charisma",klein:"intelligence",last:"power",mueh:"low",profil:{power:23.3,health:18.6,stamina:13.1,spirit:11.2,charisma:10.1,intelligence:8.7,determination:5.6,speed:5.6,awareness:1.9,torment:1.9}},
        {id:"holdline",label:"Hold Line",text:"Stabilisiert knappe Phasen mit Health und Determination.",gross:"health",klein:"determination",last:"stamina",mueh:"medium",profil:{health:25.4,power:22.1,stamina:12.4,spirit:10.7,determination:8.7,charisma:6.3,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"rallypoint",label:"Rally Point",text:"Hebt Team-Momentum über Spirit und Charisma.",gross:"spirit",klein:"charisma",last:"power",mueh:"low",profil:{power:22.3,health:17.9,spirit:17.3,stamina:12.5,charisma:10.1,determination:5.4,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"breaker",label:"Breaker",text:"Bricht Widerstand mit Power und Torment.",gross:"power",klein:"speed",last:"awareness",mueh:"high",profil:{power:30.1,health:17.2,stamina:15,speed:9.2,spirit:7.4,intelligence:6.2,determination:5.9,charisma:3.5,awareness:2.8,torment:2.8}}
    ]},
    "gewichtheben":{basis:{power:34,charisma:23,health:16,determination:12,will:7,dexterity:6,stamina:2},slots:[
        {id:"poweropener",label:"Power Opener",text:"Setzt die Basis über maximale Power.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:39.4,health:19.4,charisma:18.8,determination:9.9,will:5.8,dexterity:5,stamina:1.8}},
        {id:"safelift",label:"Safe Lift",text:"Sichert Punkte über Health und Determination.",gross:"health",klein:"determination",last:"power",mueh:"low",profil:{power:29.7,health:21.4,charisma:20.1,determination:15.4,will:6.2,dexterity:5.3,stamina:1.8}},
        {id:"pressurelift",label:"Pressure Lift",text:"Geht aggressiv in schwere Versuche.",gross:"charisma",klein:"power",last:"health",mueh:"high",profil:{power:37.4,charisma:28.4,health:12.6,determination:9.5,will:5.6,dexterity:4.8,stamina:1.7}},
        {id:"technicallift",label:"Technical Lift",text:"Belohnt saubere Ausführung über Dexterity und Power.",gross:"dexterity",klein:"power",last:"power",mueh:"medium",profil:{power:33,charisma:22.3,health:15.6,determination:11.7,dexterity:8.7,will:6.8,stamina:2}},
        {id:"gripanchor",label:"Grip Anchor",text:"Hält über Will und Determination, wenn es eng wird.",gross:"determination",klein:"will",last:"health",mueh:"medium",profil:{power:31.2,charisma:21.1,determination:15.4,health:14.7,will:10.1,dexterity:5.6,stamina:1.9}},
        {id:"finalattempt",label:"Final Attempt",text:"Lebt vom grossen Moment und Charisma.",gross:"charisma",klein:"will",last:"stamina",mueh:"medium",profil:{power:33.3,charisma:27.3,health:12.3,determination:10.2,will:7.5,dexterity:6.7,stamina:2.8}}
    ]},
    "showcase":{basis:{charisma:30,spirit:16,determination:14,intelligence:10,dexterity:9,power:8,speed:8,health:3,torment:2},slots:[
        {id:"stagelead",label:"Stage Lead",text:"Trägt die Show über Charisma.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:35.4,spirit:19.4,determination:11.6,intelligence:8.3,dexterity:7.5,power:6.7,speed:6.7,health:2.6,torment:1.8}},
        {id:"crowdhook",label:"Crowd Hook",text:"Holt Publikum über Charisma und Showcase-Power.",gross:"charisma",klein:"power",last:"intelligence",mueh:"low",profil:{charisma:35.4,spirit:13.6,determination:11.9,power:11.4,intelligence:8.6,dexterity:7.7,speed:6.9,health:2.7,torment:1.8}},
        {id:"styletech",label:"Style Tech",text:"Belohnt saubere Details über Determination und Dexterity.",gross:"determination",klein:"dexterity",last:"charisma",mueh:"medium",profil:{charisma:26.4,determination:19.4,spirit:14.1,dexterity:12.4,intelligence:8.9,power:7.1,speed:7.1,health:2.7,torment:1.9}},
        {id:"controlbeat",label:"Control Beat",text:"Führt Rhythmus über Intelligence.",gross:"intelligence",klein:"determination",last:"power",mueh:"low",profil:{charisma:26.8,determination:17.4,intelligence:14.4,spirit:14.3,dexterity:8.1,power:7.2,speed:7.2,health:2.8,torment:1.9}},
        {id:"bigmoment",label:"Big Moment",text:"Lebt von Charisma und Spirit im Spotlight.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:35.4,spirit:19.4,determination:11.6,intelligence:8.3,dexterity:7.5,power:6.7,speed:6.7,health:2.6,torment:1.8}},
        {id:"finale",label:"Finale",text:"Setzt den Schlussakzent über Spirit.",gross:"speed",klein:"spirit",last:"power",mueh:"medium",profil:{charisma:20.7,spirit:15.1,speed:13.4,determination:12,intelligence:11.5,dexterity:10.8,power:8.9,health:4.7,torment:2.9}}
    ]}
  };
  const MATRIX_MAX30={
    "tdm":{basis:{power:25,health:20,stamina:14,spirit:12,charisma:7,determination:6,intelligence:6,speed:6,awareness:2,torment:2},slots:[
        {id:"vanguard",label:"Vanguard",text:"Öffnet Teamfights mit Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:30.4,health:23.4,stamina:11.6,spirit:10,charisma:5.9,determination:5.1,speed:5.1,intelligence:5.1,awareness:1.8,torment:1.8}},
        {id:"skirmisher",label:"Skirmisher",text:"Sucht schnelle Picks und hält Tempo im Fight.",gross:"stamina",klein:"spirit",last:"health",mueh:"medium",profil:{power:21.9,stamina:19.4,health:17.5,spirit:15.4,charisma:6.2,determination:5.3,speed:5.3,intelligence:5.3,awareness:1.8,torment:1.8}},
        {id:"shotcaller",label:"Shotcaller",text:"Ordnet den Fight über Intelligence und Charisma.",gross:"charisma",klein:"intelligence",last:"power",mueh:"low",profil:{power:23.3,health:18.6,stamina:13.1,spirit:11.2,charisma:10.1,intelligence:8.7,determination:5.6,speed:5.6,awareness:1.9,torment:1.9}},
        {id:"holdline",label:"Hold Line",text:"Stabilisiert knappe Phasen mit Health und Determination.",gross:"health",klein:"determination",last:"stamina",mueh:"medium",profil:{health:25.4,power:22.1,stamina:12.4,spirit:10.7,determination:8.7,charisma:6.3,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"rallypoint",label:"Rally Point",text:"Hebt Team-Momentum über Spirit und Charisma.",gross:"spirit",klein:"charisma",last:"power",mueh:"low",profil:{power:22.3,health:17.9,spirit:17.3,stamina:12.5,charisma:10.1,determination:5.4,speed:5.4,intelligence:5.4,awareness:1.9,torment:1.9}},
        {id:"breaker",label:"Breaker",text:"Bricht Widerstand mit Power und Torment.",gross:"power",klein:"speed",last:"awareness",mueh:"high",profil:{power:30.1,health:17.2,stamina:15,speed:9.2,spirit:7.4,intelligence:6.2,determination:5.9,charisma:3.5,awareness:2.8,torment:2.8}}
    ]},
    "showcase":{basis:{charisma:30,spirit:16,determination:14,intelligence:10,dexterity:9,power:8,speed:8,health:3,torment:2},slots:[
        {id:"stagelead",label:"Stage Lead",text:"Trägt die Show über Charisma.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:35.4,spirit:19.4,determination:11.6,intelligence:8.3,dexterity:7.5,power:6.7,speed:6.7,health:2.6,torment:1.8}},
        {id:"crowdhook",label:"Crowd Hook",text:"Holt Publikum über Charisma und Showcase-Power.",gross:"charisma",klein:"power",last:"intelligence",mueh:"low",profil:{charisma:35.4,spirit:13.6,determination:11.9,power:11.4,intelligence:8.6,dexterity:7.7,speed:6.9,health:2.7,torment:1.8}},
        {id:"styletech",label:"Style Tech",text:"Belohnt saubere Details über Determination und Dexterity.",gross:"determination",klein:"dexterity",last:"charisma",mueh:"medium",profil:{charisma:26.4,determination:19.4,spirit:14.1,dexterity:12.4,intelligence:8.9,power:7.1,speed:7.1,health:2.7,torment:1.9}},
        {id:"controlbeat",label:"Control Beat",text:"Führt Rhythmus über Intelligence.",gross:"intelligence",klein:"determination",last:"power",mueh:"low",profil:{charisma:26.8,determination:17.4,intelligence:14.4,spirit:14.3,dexterity:8.1,power:7.2,speed:7.2,health:2.8,torment:1.9}},
        {id:"bigmoment",label:"Big Moment",text:"Lebt von Charisma und Spirit im Spotlight.",gross:"charisma",klein:"spirit",last:"determination",mueh:"medium",profil:{charisma:35.4,spirit:19.4,determination:11.6,intelligence:8.3,dexterity:7.5,power:6.7,speed:6.7,health:2.6,torment:1.8}},
        {id:"finale",label:"Finale",text:"Setzt den Schlussakzent über Spirit.",gross:"speed",klein:"spirit",last:"power",mueh:"medium",profil:{charisma:20.7,spirit:15.1,speed:13.4,determination:12,intelligence:11.5,dexterity:10.8,power:8.9,health:4.7,torment:2.9}}
    ]},
    "gewichtheben":{basis:{power:30,health:16,will:15,charisma:15,determination:12,stamina:6,dexterity:6},slots:[
        {id:"poweropener",label:"Power Opener",text:"Setzt die Basis über maximale Power.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{power:35.4,health:19.4,will:12.5,charisma:12.5,determination:10,stamina:5.1,dexterity:5.1}},
        {id:"safelift",label:"Safe Lift",text:"Sichert Punkte über Health und Determination.",gross:"health",klein:"determination",last:"power",mueh:"low",profil:{power:26.2,health:21.4,determination:15.4,will:13.2,charisma:13.2,stamina:5.3,dexterity:5.3}},
        {id:"pressurelift",label:"Pressure Lift",text:"Geht aggressiv in schwere Versuche.",gross:"charisma",klein:"power",last:"health",mueh:"high",profil:{power:33.4,charisma:20.4,health:13.4,will:12.6,determination:10.1,stamina:5.1,dexterity:5.1}},
        {id:"technicallift",label:"Technical Lift",text:"Belohnt saubere Ausführung über Dexterity und Power.",gross:"dexterity",klein:"power",last:"power",mueh:"medium",profil:{power:29.1,health:15.6,will:14.6,charisma:14.6,determination:11.7,dexterity:8.7,stamina:5.8}},
        {id:"gripanchor",label:"Grip Anchor",text:"Hält über Will und Determination, wenn es eng wird.",gross:"will",klein:"determination",last:"health",mueh:"medium",profil:{power:26.3,will:20.4,determination:15.4,health:14.1,charisma:13.2,stamina:5.3,dexterity:5.3}},
        {id:"finalattempt",label:"Final Attempt",text:"Lebt vom grossen Moment und Charisma.",gross:"stamina",klein:"charisma",last:"stamina",mueh:"medium",profil:{power:29.6,will:16.8,charisma:16.2,health:12.2,determination:9.4,stamina:9.3,dexterity:6.5}}
    ]},
    "climbing":{basis:{stamina:22,determination:16,power:12,dexterity:12,health:10,awareness:8,will:8,speed:6,spirit:6},slots:[
        {id:"routereader",label:"Route Reader",text:"Findet die Linie über Determination und Awareness.",gross:"determination",klein:"awareness",last:"stamina",mueh:"low",profil:{determination:21.4,stamina:19.4,awareness:11.4,power:10.6,dexterity:10.6,health:8.9,will:7.1,speed:5.4,spirit:5.4}},
        {id:"gripspecialist",label:"Grip Specialist",text:"Braucht Dexterity und Power für harte Züge.",gross:"dexterity",klein:"power",last:"health",mueh:"medium",profil:{stamina:19.4,dexterity:17.3,power:15.4,determination:14.1,health:8.9,awareness:7.1,will:7.1,speed:5.4,spirit:5.4}},
        {id:"paceclimber",label:"Pace Climber",text:"Hält Tempo über Stamina und Speed.",gross:"stamina",klein:"speed",last:"will",mueh:"medium",profil:{stamina:27.4,determination:14.2,power:10.7,dexterity:10.7,health:8.9,speed:8.7,awareness:7.1,will:7.1,spirit:5.4}},
        {id:"endurancewall",label:"Endurance Wall",text:"Klettert stabil über Stamina und Health.",gross:"stamina",klein:"health",last:"dexterity",mueh:"high",profil:{stamina:27.4,determination:13.9,health:13.4,power:10.4,dexterity:10.4,awareness:7,will:7,speed:5.3,spirit:5.3}},
        {id:"dynamicmove",label:"Dynamic Move",text:"Sucht explosive Züge über Speed und Dexterity.",gross:"dexterity",klein:"speed",last:"determination",mueh:"medium",profil:{stamina:20.3,dexterity:15.4,determination:14.8,power:11.1,health:9.3,speed:8.7,awareness:7.4,will:7.4,spirit:5.6}},
        {id:"summitpush",label:"Summit Push",text:"Zieht den Schluss über Determination und Will.",gross:"will",klein:"spirit",last:"stamina",mueh:"high",profil:{stamina:18.2,determination:17.7,power:13.8,will:12.3,health:10.7,spirit:9.1,awareness:7.9,dexterity:7.6,speed:2.8}}
    ]},
    "football":{basis:{spirit:19,torment:16,health:14,awareness:11,will:10,determination:8,power:6,stamina:6,speed:6,charisma:4},slots:[
        {id:"linepower",label:"Line Power",text:"Gewinnt Kontakt über Power und Health.",gross:"power",klein:"health",last:"stamina",mueh:"high",profil:{spirit:17.9,health:16.6,torment:15.1,awareness:10.4,will:9.4,power:8,determination:7.6,stamina:5.7,speed:5.7,charisma:3.8}},
        {id:"routeburst",label:"Route Burst",text:"Löst sich über Will und Charisma statt über reines Tempo.",gross:"will",klein:"charisma",last:"stamina",mueh:"medium",profil:{spirit:17.9,torment:15.1,will:13.3,health:13.2,awareness:10.4,determination:7.6,power:5.7,stamina:5.7,speed:5.7,charisma:5.3}},
        {id:"quarterback",label:"Quarterback",text:"Liest das Feld über Power und Determination — dieselben zwei Attribute, aus denen PASSGENAUIGKEIT überwiegend besteht (dazu, unterhalb der Slot-Fokusgrenze, Dexterity).",gross:"power",klein:"determination",last:"torment",mueh:"low",profil:{spirit:18,torment:15.1,health:13.2,determination:10.6,awareness:10.4,will:9.5,power:8,stamina:5.7,speed:5.7,charisma:3.8}},
        {id:"ballhawk",label:"Ball Hawk",text:"Greift Chancen über Torment und Awareness.",gross:"torment",klein:"awareness",last:"health",mueh:"medium",profil:{torment:20.1,spirit:17.2,awareness:13.6,health:12.7,will:9.1,determination:7.3,power:5.5,stamina:5.5,speed:5.5,charisma:3.7}},
        {id:"redzone",label:"Red Zone",text:"Braucht Power und Torment nahe der Linie.",gross:"power",klein:"torment",last:"health",mueh:"high",profil:{torment:18.6,spirit:17.8,health:13.2,awareness:10.4,will:9.4,power:8,determination:7.5,stamina:5.7,speed:5.7,charisma:3.8}},
        {id:"kickerpunter",label:"Kicker/Punter",text:"Hält die Feldstellung über Health und Stamina — seine Ausdauer entscheidet den Ausschlag bei Field Goal und Punt.",gross:"spirit",klein:"health",last:"torment",mueh:"low",profil:{spirit:25.2,health:15.1,torment:12.1,awareness:10.9,will:9.3,stamina:7.8,speed:7.8,determination:7.5,charisma:3.6,power:0.9}}
    ]},
    "wettessen":{basis:{health:22,stamina:22,will:18,determination:16,intelligence:8,charisma:8,torment:6},slots:[
        {id:"capacity",label:"Capacity",text:"Hat Grundvolumen über Health und Stamina.",gross:"health",klein:"stamina",last:"will",mueh:"high",profil:{health:27.4,stamina:25.4,will:15.1,determination:13.4,intelligence:6.8,charisma:6.8,torment:5.1}},
        {id:"pacecontrol",label:"Pace Control",text:"Teilt Kräfte über Stamina und Intelligence ein.",gross:"stamina",klein:"intelligence",last:"health",mueh:"medium",profil:{stamina:27.4,health:19.2,will:15.7,determination:14,intelligence:11.4,charisma:7,torment:5.3}},
        {id:"ironstomach",label:"Iron Stomach",text:"Hält Belastung über Health und Will.",gross:"health",klein:"will",last:"stamina",mueh:"high",profil:{health:27.4,will:21.4,stamina:18.7,determination:13.6,intelligence:6.9,charisma:6.9,torment:5.2}},
        {id:"tablefocus",label:"Table Focus",text:"Bleibt klar über Determination und Intelligence.",gross:"determination",klein:"intelligence",last:"health",mueh:"low",profil:{determination:21.4,health:19.4,stamina:19.4,will:15.9,intelligence:11.4,charisma:7.1,torment:5.4}},
        {id:"secondwind",label:"Second Wind",text:"Kommt über Will und Stamina zurück.",gross:"will",klein:"stamina",last:"health",mueh:"medium",profil:{stamina:25.4,will:23.4,health:18.7,determination:13.6,intelligence:6.9,charisma:6.9,torment:5.2}},
        {id:"finalbite",label:"Final Bite",text:"Zieht den Schluss über Determination und Torment.",gross:"charisma",klein:"determination",last:"will",mueh:"high",profil:{determination:20,health:20,will:16.5,stamina:15.7,charisma:13.4,torment:9.9,intelligence:4.6}}
    ]},
    "i-spy":{basis:{intelligence:18,torment:17,spirit:13,awareness:12,charisma:9,determination:8,speed:8,dexterity:8,will:5,health:2},slots:[
        {id:"observer",label:"Observer",text:"Sieht Details über Intelligence und Torment.",gross:"intelligence",klein:"torment",last:"health",mueh:"low",profil:{intelligence:23.4,torment:20.4,spirit:11.2,awareness:10.3,charisma:7.8,determination:6.9,speed:6.9,dexterity:6.9,will:4.4,health:1.8}},
        {id:"patternlock",label:"Pattern Lock",text:"Verkettet Hinweise über Intelligence und Spirit.",gross:"intelligence",klein:"spirit",last:"speed",mueh:"low",profil:{intelligence:23.4,spirit:16.4,torment:14.7,awareness:10.4,charisma:7.8,determination:7,speed:7,dexterity:7,will:4.4,health:1.8}},
        {id:"socialread",label:"Social Read",text:"Liest Verhalten über Torment und Charisma.",gross:"torment",klein:"charisma",last:"intelligence",mueh:"medium",profil:{torment:22.4,intelligence:15.8,charisma:12.4,spirit:11.4,awareness:10.5,determination:7.1,speed:7.1,dexterity:7.1,will:4.5,health:1.8}},
        {id:"logicchain",label:"Logic Chain",text:"Baut Lösungen über Intelligence und Will.",gross:"intelligence",klein:"will",last:"torment",mueh:"low",profil:{intelligence:23.4,torment:15.3,spirit:11.7,awareness:10.8,charisma:8.1,determination:7.2,speed:7.2,dexterity:7.2,will:7.2,health:1.9}},
        {id:"quietmove",label:"Quiet Move",text:"Bewegt sich unauffällig über Dexterity und Speed.",gross:"dexterity",klein:"speed",last:"awareness",mueh:"medium",profil:{intelligence:16.5,torment:15.6,spirit:11.9,dexterity:11.5,speed:11.4,awareness:11,charisma:8.3,determination:7.4,will:4.6,health:1.9}},
        {id:"reveal",label:"Reveal",text:"Setzt den Fund über Torment und Spirit um.",gross:"awareness",klein:"determination",last:"intelligence",mueh:"medium",profil:{awareness:18.9,spirit:15.4,torment:13.6,determination:12.5,charisma:9.6,speed:8.4,dexterity:8.3,intelligence:5.6,will:5,health:2.8}}
    ]},
    "tennis":{basis:{intelligence:22,spirit:18,awareness:13,stamina:12,dexterity:12,will:7,determination:6,speed:6,charisma:4},slots:[
        {id:"serve",label:"Serve",text:"Setzt Druck über Awareness und Spirit.",gross:"awareness",klein:"spirit",last:"stamina",mueh:"medium",profil:{spirit:21.4,intelligence:19.1,awareness:18.4,stamina:10.4,dexterity:10.4,will:6.1,determination:5.3,speed:5.3,charisma:3.6}},
        {id:"return",label:"Return",text:"Liest Aufschläge über Intelligence und Awareness.",gross:"intelligence",klein:"awareness",last:"dexterity",mueh:"low",profil:{intelligence:27.4,awareness:16.4,spirit:15.5,stamina:10.3,dexterity:10.3,will:6.1,determination:5.2,speed:5.2,charisma:3.5}},
        {id:"rallycontrol",label:"Rally Control",text:"Hält Ballwechsel über Intelligence und Stamina.",gross:"intelligence",klein:"stamina",last:"spirit",mueh:"medium",profil:{intelligence:27.4,spirit:15.5,stamina:15.4,awareness:11.2,dexterity:10.4,will:6.1,determination:5.2,speed:5.2,charisma:3.5}},
        {id:"netpressure",label:"Net Pressure",text:"Greift über Dexterity und Speed an.",gross:"dexterity",klein:"speed",last:"awareness",mueh:"medium",profil:{intelligence:19.8,dexterity:17.3,spirit:16.2,awareness:11.7,stamina:10.8,speed:8.7,will:6.4,determination:5.5,charisma:3.7}},
        {id:"matchiq",label:"Match IQ",text:"Gewinnt Muster über Intelligence und Determination.",gross:"intelligence",klein:"determination",last:"stamina",mueh:"low",profil:{intelligence:27.4,spirit:15.9,awareness:11.5,stamina:10.7,dexterity:10.7,determination:8.7,will:6.3,speed:5.4,charisma:3.6}},
        {id:"tiebreak",label:"Tiebreak Clutch",text:"Braucht Spirit und Awareness im Druckmoment.",gross:"spirit",klein:"will",last:"determination",mueh:"high",profil:{spirit:23.5,stamina:14.3,dexterity:12.9,will:11.1,intelligence:11,awareness:8.7,speed:6.3,determination:6.2,charisma:6.1}}
    ]}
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
  // MATRIX-STAND (30.12., nur neue Spiele): Umschlag `formatByDisciplineId.matrixStand="speed-tdm"|"tdm-power"|"max30"` legt MATRIX_SPEED_TDM, MATRIX_TDM_POWER bzw. MATRIX_MAX30 ueber die
  // Matrixzeilen und Slot-Rollen der getauschten Disziplinen; ohne Feld gelten die offiziellen Zeilen. Messhebel `window.__arena.matrixStand`.
  let MATRIX_STAND_HEBEL=null, matrixStandJetzt="alt";
  const MATRIX_ALT={};
  for(const d in MATRIX_MAX30)MATRIX_ALT[d]={basis:BASIS_JE_DISC[d],slots:SLOTS_JE_DISC[d]};
  function matrixStandAnwenden(){
    const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId;
    const stand=MATRIX_STAND_HEBEL||(f&&f.matrixStand)||"alt";
    if(stand===matrixStandJetzt)return;
    matrixStandJetzt=stand;
    const tausch=stand==="max30"?MATRIX_MAX30:stand==="tdm-power"?MATRIX_TDM_POWER:stand==="speed-tdm"?MATRIX_SPEED_TDM:null;
    const satz=Object.assign({},MATRIX_ALT,tausch);   // erst alles zurueck, dann den Stand darueber (nicht jeder Stand tauscht jede Disziplin)
    for(const d in satz){BASIS_JE_DISC[d]=satz[d].basis;SLOTS_JE_DISC[d]=satz[d].slots;delete SLOTS_SORT[d];satz[d].slots.forEach(s2=>{SLOTVON[s2.id]=s2;});}   // SLOTVON mit: sonst rechnet der Slot-Aufschlag noch mit den alten Profilen
  }
  matrixStandAnwenden();
  // Rezept je Matrix-Stand: unter "max30" gilt `rezeptMax30`, wo eine Art eines hat, sonst `rezept` wie bisher.
  const matrixRezept=(o)=>(matrixStandJetzt==="max30"&&o.rezeptMax30)||o.rezept;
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
  // Deutsche Wesenszug-Namen fuer die ANZEIGE (Spieltest 22.12.: "+Flexible +Lazy"). Kopie von lib/traits/trait-anzeige.ts (Gleichstand prueft
  // tests/trait-anzeige.test.ts); die Kennungen in p.tp/p.tn bleiben unveraendert, gerechnet wird nur mit ihnen.
  const TRAIT_DEUTSCH={
    Altruistic:"Selbstlos",Ambitious:"Ehrgeizig",Caring:"Fürsorglich",Cool:"Abgeklärt",Diligent:"Fleißig",Disciplined:"Diszipliniert",
    Eloquent:"Redegewandt",Fair:"Fair",FanFavorite:"Fanliebling",Fearless:"Furchtlos",FiredUp:"Feurig",Flexible:"Vielseitig",
    Healthy:"Robust",Loyal:"Treu",Motivated:"Motiviert",Relaxed:"Gelassen",Resourceful:"Findig",Sexy:"Sexy",
    Timid:"Schüchtern",Cheater:"Betrügerisch",ColdBlooded:"Kaltblütig",Cruel:"Grausam",Devious:"Hinterhältig",Diva:"Diva",
    Egomaniac:"Selbstverliebt",FaintHearted:"Feige",Feisty:"Rauflustig",Gambler:"Zocker",Lazy:"Faul",Manipulative:"Intrigant",
    Mercenary:"Käuflich",Obsessive:"Besessen",Paranoid:"Paranoid",Renegade:"Aufsässig",Scandalous:"Skandalnudel",Vindictive:"Rachsüchtig"};
  function traitDe(t){ return TRAIT_DEUTSCH[t]||t; }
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

