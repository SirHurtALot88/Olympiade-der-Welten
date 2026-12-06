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

