  // <hash-aus> TAKESHI-KARTEIBLATT (Iso-Bau Scheibe 1, 18.12.): reine Daten, kein rr(), keine Rechnung beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DAS KARTEIBLATT DES HINDERNIS-POOLS (O01 bis O12) ====================
  // Quelle: docs/design/takeshi-hindernis-pool-15-12.md Abschnitt 4 (Zahlen sind Entwurf, erst in der Messung festgezogen), Plan
  // docs/design/takeshi-iso-bau-18-12.md. NUR DATEN: dieses Modul rechnet nichts, zeichnet nichts und ist an keine Wertung gehaengt
  // (Stempel `takeshiPool` kommt erst mit der Mechanik-Scheibe). Der Wertungs-Fingerabdruck ruehrt sich dadurch nicht.
  //
  // werte   = Anteil des Hindernisses in Prozent (Summe 100), nur Attribute, die Takeshi in der gesperrten Matrix zaehlt
  //           (Power und Spirit sind 0 und kommen nie vor).
  // spanneMin/spanneMax = Zeit in Sekunden zwischen bestem und schlechtestem fairem Durchgang (der Hebel der Werte).
  // rueckfallAllein = was gilt, wenn kein Helfer in Naehe ist (jedes Hindernis ist auch allein loesbar, nur langsamer).
  const TK_FAMILIEN=Object.freeze({
    takt:Object.freeze({id:"takt",name:"Takt",frage:"Wann gehe ich?",farbe:"#e0a13a"}),
    kopf:Object.freeze({id:"kopf",name:"Kopf",frage:"Welchen Weg, welche Lösung?",farbe:"#58b2d8"}),
    wille:Object.freeze({id:"wille",name:"Wille",frage:"Halte ich durch, wähle ich den harten Weg?",farbe:"#d9654f"}),
    leute:Object.freeze({id:"leute",name:"Leute",frage:"Wer hilft, wer sabotiert, wer wird überzeugt?",farbe:"#7cc26a"})
  });
  const TK_HINDERNISSE=Object.freeze([
    Object.freeze({id:"O01",name:"Fegearm",familie:"takt",werte:Object.freeze({awareness:25,determination:25,intelligence:20,dexterity:15,will:15}),spanneMin:2,spanneMax:10,
      rueckfallAllein:"Immer allein lösbar: der Keil warnt, wer wartet, kommt durch.",
      text:"Schwerer Balken auf Nabe, Umlauf 3,6 s, roter Keil als Vorwarnung. Wer rennt, wird gefegt (+8 s, -12 Nerven)."}),
    Object.freeze({id:"O02",name:"Kanone",familie:"takt",werte:Object.freeze({will:35,awareness:25,determination:15,speed:15,dexterity:10}),spanneMin:1,spanneMax:8,
      rueckfallAllein:"Allein ausweichen: den wandernden Ring sehen, keine Deckung hinter einem Vordermann.",
      text:"Der Zielring wandert auf den Führenden und rastet nach 1,5 s ein. Einschlag +7 s, -15 Nerven; nur in der zweiten Streckenhälfte."}),
    Object.freeze({id:"O03",name:"Gabelung",familie:"kopf",werte:Object.freeze({intelligence:30,will:20,determination:20,dexterity:10,awareness:10,stamina:5,health:5}),spanneMin:4,spanneMax:14,
      rueckfallAllein:"Immer allein: jeder wählt seinen Weg selbst, Wissen kommt aus den Fehlern der Vorgänger.",
      text:"Wegweiser, dahinter drei gleich lange Wege: wackelnde Brücke, Türenwand, Schlammpfad. Wer fällt, fängt von vorn an und darf den Weg nicht mehr wechseln."}),
    Object.freeze({id:"O04",name:"Mauer mit Räuberleiter",familie:"leute",werte:Object.freeze({charisma:30,will:20,dexterity:15,determination:15,stamina:10,health:10}),spanneMin:3,spanneMax:15,
      rueckfallAllein:"Allein 9 s (drei Anläufe); mit Räuberleiter 3 s, am Seil 4 s, aber immer nur einer.",
      text:"Burgmauer 2,6 m mit Zinnen und Kletterseil. Ein Helfer macht die Leiter und bekommt einen Helferpunkt; wer eine Leiter umstößt, bekommt Gelb."}),
    Object.freeze({id:"O05",name:"Schlammgrube",familie:"wille",werte:Object.freeze({determination:40,will:25,stamina:20,health:15}),spanneMin:4,spanneMax:13,
      rueckfallAllein:"Immer allein: wer stehen bleibt, versinkt; die Spur eines Vorläufers spart 1 s.",
      text:"Knietiefer Schlamm über 12 m, Zugseile am Rand, tiefe Spuren der Vorläufer. Nur Zeit und Ausdauer, kein Raus."}),
    Object.freeze({id:"O06",name:"Rätseltor",familie:"kopf",werte:Object.freeze({intelligence:45,will:25,awareness:15,charisma:15}),spanneMin:3,spanneMax:13,
      rueckfallAllein:"Ohne Zuflüsterer selbst tüfteln (die lange Zeit); falsche Kombination = 2 s Sperre.",
      text:"Steintor mit vier drehbaren Symbolscheiben und einer Hinweistafel. Ein Mitläufer in Hörweite kann die Lösung zuflüstern."}),
    Object.freeze({id:"O07",name:"Torwächter",familie:"leute",werte:Object.freeze({charisma:55,awareness:15,intelligence:15,will:15}),spanneMin:2,spanneMax:10,
      rueckfallAllein:"Ohne Bluff-Helfer selbst überzeugen (Gunst); wer frech ist, bekommt einen Hieb (3 s zurück).",
      text:"Ein Wächter am Tor mit Sanduhr, die Zuschauer jubeln oder buhen. Ein Bluff lenkt ihn ab, der Hintermann schlüpft durch."}),
    Object.freeze({id:"O08",name:"Leuchtpfad",familie:"kopf",werte:Object.freeze({awareness:30,intelligence:30,will:25,determination:10,dexterity:5}),spanneMin:3,spanneMax:10,
      rueckfallAllein:"Immer allein: die Reihenfolge merken; wer hinten steht, sieht die Fehler der Vorderen.",
      text:"Nebelfeld mit Steinplatten, eine Reihe leuchtet nacheinander auf. Falsche Platte = Funkenfeuer (+5 s, -10 Nerven)."}),
    Object.freeze({id:"O09",name:"Dornenhecke",familie:"wille",werte:Object.freeze({torment:55,will:25,health:10,determination:10}),spanneMin:3,spanneMax:11,
      rueckfallAllein:"Immer allein: durchbrechen (4 s, tut weh) oder über den Seitenpfad umgehen (11 s).",
      text:"Dichte Dornenhecke quer, ein langer Umweg am Seitenpfad. Durchbrechen hinterlässt eine Lücke für die Verfolger (-10 Nerven)."}),
    Object.freeze({id:"O10",name:"Balken-Wippe",familie:"takt",werte:Object.freeze({dexterity:30,will:25,determination:20,speed:15,awareness:10}),spanneMin:2,spanneMax:8,
      rueckfallAllein:"Immer allein: warten, bis der Balken frei ist; Sturz kostet 5 s Klettern.",
      text:"Ein Balken über der Grube auf einem Gegengewicht, kippt, wenn zwei gleichzeitig drauf stehen."}),
    Object.freeze({id:"O11",name:"Gegenlauf-Band",familie:"wille",werte:Object.freeze({determination:30,stamina:30,speed:20,will:20}),spanneMin:3,spanneMax:10,
      rueckfallAllein:"Allein gegen das Band (Ermüdung bis zu 3 s); ein Helfer am Rand zieht und spart 1 s.",
      text:"Ein breites Förderband läuft 14 m gegen die Laufrichtung, Zahnräder am Rand. Auf dem Band kann man sich rempeln."}),
    Object.freeze({id:"O12",name:"Fallgitter-Kurbel",familie:"leute",werte:Object.freeze({charisma:30,determination:25,will:15,torment:15,health:10,stamina:5}),spanneMin:2,spanneMax:11,
      rueckfallAllein:"Allein hält der Handhebel das Gitter nur 3 s offen, man muss ducken (langsamer).",
      text:"Ein Fallgitter bleibt nur offen, solange jemand kurbelt. Der Kurbler verliert Zeit, bekommt aber einen Helferpunkt."})
  ]);
  // </hash-aus>
