  // ===================================================================================
  // SPURT — ein Rennen, kein Kampf.
  //
  // Die sechs Kampfwerte (Leben, Angriff, Verteidigung ...) beschreiben eine Schlacht.
  // Fuer einen Huerdenlauf sagen sie nichts. Also sechs eigene Renn-Werte, aus DENSELBEN
  // zwoelf Attributen.
  //
  // Diese Rezepte sind meine Erfindung — anders als die Slot-Profile, die ich abgeschrieben
  // habe. Damit sie trotzdem nicht neben dem Spiel stehen, sind sie an die offiziellen
  // Spurt-Gewichte gebunden: legt man die sechs Rezepte uebereinander, muss dasselbe
  // Attributgewicht herauskommen wie in der Disziplinmatrix. Nachgerechnet weicht die
  // Summe um 1,3 Prozentpunkte ab (Speed 18,5 statt 18, Ausdauer 3,3 statt 4). Ein erster
  // Entwurf lag bei 23 Punkten — der haette eine zweite Wahrheit gebaut.
  // ===================================================================================
  // SPURT RECHNET NICHT MIT ANGRIFF, VERTEIDIGUNG UND LEBEN.
  //
  // Chris: "dort hat man ja nicht klassisch atk def lp, weil es ja Racing ist."
  // Richtig — und deshalb hat der Spurt SIEBEN eigene Werte, gezogen aus denselben zwoelf
  // Attributen wie alles andere. Kein Wert wird aus dem Kampf uebernommen.
  //
  // Der Ersatz fuer LEBEN ist die KRAFTRESERVE: sie geht nicht durch Schlaege verloren,
  // sondern durch Tempo. Wer schneller laeuft, als er kann, ist frueher leer — und wer
  // leer ist, faellt zurueck und kommt nicht mehr heran. Das ist die Waehrung des Rennens.
  //
  // Der Ersatz fuer VERTEIDIGUNG ist ROBUSTHEIT gegen Rempler und WENDIGKEIT, um ihnen
  // auszuweichen. Der Ersatz fuer ANGRIFF ist WUCHT — man raeumt jemanden von der Bahn,
  // statt ihn zu toeten.
  // ===================================================================================
  // ===================================================================================
  // DAS BAHN-CHASSIS.
  //
  // Fuenf der zwanzig Disziplinen sind im Kern dieselbe Sache: von einem Start zu einem
  // Ziel kommen, unterwegs stehen Hindernisse im Weg, und die Kraft reicht nicht fuer
  // alles. Spurt, Staffel, Time-Trial, Climbing, Takeshi's Castle. Sie fuenfmal zu
  // programmieren hiesse, denselben Fehler fuenfmal einbauen zu koennen.
  //
  // Also einmal Motor, fuenfmal Konfiguration. Was sich unterscheidet, steht hier; was
  // gleich ist, steht unten in bauSpurt/stepSpurt.
  //
  // DIE SIEBEN ROLLEN sind in allen fuenf dieselben — nur ihr Name und woraus sie sich
  // speisen, wechselt:
  //
  //   ANTRITT     wie schnell er in Fahrt kommt
  //   ENDTEMPO    was er ueber die Distanz haelt
  //   TECHNIK     ob er ein Hindernis SAUBER nimmt
  //   WENDIGKEIT  ob er die Spur wechselt, ausweicht, vorbeikommt
  //   STEHEN      wie viel bis zum Ziel uebrig bleibt
  //   WUCHT       ob er ein Hindernis mit Gewalt nimmt, wenn die Technik misslingt
  //   ROBUST      was er einsteckt, ohne liegenzubleiben
  //
  // Beim Klettern heisst ANTRITT „Zug" und WUCHT „Kraftzug", bei der Staffel heisst
  // TECHNIK „Wechsel" und WUCHT „Zug an der Spitze", bei Takeshi heisst TECHNIK „Falle
  // lesen". Dieselbe Mechanik, andere Sprache — und vor allem: andere Zutaten.
  //
  // DIE ZUTATEN KOMMEN AUS DER MATRIX. Chris' Grundsatz gilt hier zwanzigmal: „immer
  // ueber die Diszi-Gewichtungen gehen, um zu schauen, was die Leute antreibt." Jedes
  // Rezept unten benutzt nur Attribute, die die eigene Matrix ueberhaupt bepreist, und
  // gewichtet sie in deren Richtung. Ob das aufgeht, sagt nicht die Absicht, sondern
  //   node scripts/messe-arena-einfluss.mjs <disziplin> 12
  // ===================================================================================
  // FORMAT-FUNDAMENT (08.11., docs/design/spurt-format-die-hatz-08-11.md): dasselbe Muster
  // wie BUEHNE_FLAGS oben (s. dort) — ein Schalter fuer ein ZWEITES Format EINER Disziplin,
  // der NUR ueber window.__arena.bahnFlags({...}) (Messskripte) oder, fuer den Headless-
  // Runner, window.__olyBahnFlags VOR dem Laden gesetzt wird. Die echte App setzt beides
  // nie, deshalb bleibt `spurtFormat` immer "klassisch" und bauSpurt()/stepSpurt() laufen
  // bit-identisch zu vorher (s. scripts/pruefe-wertung-fingerabdruck.mjs, GESAMT-Hash
  // unveraendert). "hatz" baut das Wellen-Ausscheidungsformat (baueHatz(), stepSpurtHatz()
  // -- beide nahe stepSpurt() unten), "hyrox" das Stationen-Format (baueHyroxStationen(),
  // stepSpurtHyrox(), s. docs/design/spurt-format-hyrox-stationen-08-11.md). Bewusst NUR
  // fuer Spurt (einziger heute vorhandener Schluessel) -- ein weiteres Format ergaenzt
  // hier einen weiteren Wert, keinen weiteren Schalter. Die GROSSE Entscheidung "wie
  // waehlt das Spiel das Format" (Saisonkalender/Hash/Liga-Einstellung, Hatz-Design-
  // Dokument Abschnitt 6) ist ausdruecklich NICHT Teil dieses Schalters -- er ist nur der
  // Mess-/Vorschau-Zugriff, den noch niemand hatte.
  // `hyroxAnsicht` (Hallenrunde-PR, Design-Dokument 7.1): "bahn"|"halle". Standard "halle"
  // seit Stufe 2 (die Hallengeometrie existiert jetzt) -- "bahn" bleibt nur fuer Vorher-/
  // Nachher-Screenshots erreichbar (window.__arena.bahnFlags/window.__olyBahnFlags).
  // `spurtFormatExplizit`: true, sobald jemand das Format AUSDRUECKLICH setzt (startFlags/
  // window.__arena.bahnFlags). Nur ohne ausdruecklichen Wunsch greift im echten Spiel die
  // Formatwahl per Saat (spurtFormatWaehlen(), 16.11.).
  // `climbingFormat` (Climbing-Canyon-Bau 18.11., docs/design/climbing-canyon-bau-18-11.md): "canyon"
  // (die neue Wand mit drei Wegen, Engstelle, Rangeln und Seilschaften, s. baueCanyon()/
  // stepClimbingCanyon()) oder "standard" (die alte Wand bis 18.11.). LIVE SEIT 18.11. (Chris: "Ja, Canyon
  // soll live gehen", docs/design/climbing-canyon-live-18-11.md): Vorgabe ist "canyon". Das echte Spiel
  // reicht das gebuchte Format des Spieltags im Kader-Umschlag herein (`formatByDisciplineId.climbing`,
  // gesetzt von Host, Chromium- und Node-Runner aus demselben Saison-Stempel, lib/resolve/climbing-format.ts)
  // -- ein schon gewerteter Spieltag mit dem alten Format bleibt so auch in der Wiedergabe "standard".
  // "mauersturm" (30.12., 64-11): nur die Rechnung, im Spiel nur ueber den Kader-Umschlag, sobald die Buehne gebaut ist.
  // `climbingFormatExplizit`: true, sobald jemand das Format AUSDRUECKLICH setzt (startFlags/bahnFlags);
  // dann gilt es vor dem Umschlag (Messskripte, Fingerabdruck, Format-Chips der Testansicht).
  const BAHN_FLAGS={spurtFormat:"klassisch", hyroxAnsicht:"halle", spurtFormatExplizit:false, climbingFormat:"canyon", climbingFormatExplizit:false};
  try{
    const startFlags=window.__olyBahnFlags;
    if(startFlags&&typeof startFlags==="object"&&typeof startFlags.spurtFormat==="string"){
      BAHN_FLAGS.spurtFormat=startFlags.spurtFormat; BAHN_FLAGS.spurtFormatExplizit=true;
    }
    if(startFlags&&typeof startFlags==="object"&&(startFlags.hyroxAnsicht==="bahn"||startFlags.hyroxAnsicht==="halle"))
      BAHN_FLAGS.hyroxAnsicht=startFlags.hyroxAnsicht;
    if(startFlags&&typeof startFlags==="object"&&(startFlags.climbingFormat==="standard"||startFlags.climbingFormat==="canyon"||startFlags.climbingFormat==="mauersturm"))
      { BAHN_FLAGS.climbingFormat=startFlags.climbingFormat; BAHN_FLAGS.climbingFormatExplizit=true; }
    // CLIMBING-WERTUNG (01.01., 64-11 msWertungNeu): Messhebel "alt"/"neu"; ohne ihn entscheidet der Kader-Umschlag.
    if(startFlags&&typeof startFlags==="object"&&(startFlags.climbingWertung==="alt"||startFlags.climbingWertung==="neu"))BAHN_FLAGS.climbingWertung=startFlags.climbingWertung;
  }catch(e){}
  const BAHN_ART={
