  // ============ I-SPY: DREI RAEUME (I-1 "Jede Seite waehlt ihren Raum", Fable-Ideen
  // 30.09., docs/design/fable-ideen-arena-ispy-30-09.md Abschnitt 6/I-1, aufgegriffen
  // docs/design/i-spy-fable-empfehlung-02-10.md Abschnitt 8, gebaut 15.10. nach Chris'
  // Sammel-Freigabe "ja ueberall D, bau weiter") ====================================
  //
  // WAS. Drei benannte Raeume -- Archiv, Werkstatt, Salon --, alle mit denselben zwoelf
  // Fundort-POSITIONEN (x/y) und derselben STUFENMULTIMENGE (vier Stufe-1, sechs Stufe-2,
  // zwei Stufe-3 je Raum -- "dieselbe Stufenmultimenge" aus der Spezifikation), aber mit
  // verschobener ART-PUNKTMASSE: nur WELCHE Raetselart an einer Position liegt, wandert,
  // nie wie viele Fundorte es gibt oder was sie wert sind. Kein neues Attribut, kein neues
  // Rezept -- exakt der Spezifikations-Satz "Keins neu. Die Raumwahl verschiebt die
  // Verteilung der bestehenden Sub-Skills, nicht ihre Formeln."
  //
  // WERKSTATT ist unveraendert die bisherige, einzige Fundort-Liste (ISPY_FUNDORTE_
  // WERKSTATT ist BYTE-IDENTISCH zu `fundorte` vor dieser Aenderung) -- das haelt die
  // bereits gemessene Baseline (rho/Spiel 0,750, Pp 16,6/12,8, Kopfkommentar beim
  // `rezept` oben) unveraendert fuer jedes Team, das (ueber die KI-Standardwahl, s.u.)
  // in dieser Konfiguration landet; nichts an der bestehenden Abnahme wird rueckwirkend
  // veraendert.
  //
  // ARCHIV und SALON entstehen aus WERKSTATT durch Verschieben der BEIDEN STUFE-1-BLOECKE
  // (je ein Spiegelpaar à 10+10 Punkte, ISPY_PUNKTWERT[1]=10) -- NIE die Stufe-2/3-Bloecke
  // oder die beiden Mehrwege-Tresore (Mittelachse, `neben`-Paarung positionsgebunden, s.
  // Kommentar bei `fundorte` unten): Logik (Bloecke 0/4) und Mechanik (Bloecke 5/9) sind
  // die einzigen Arten mit einem SOLCHEN kleinen, verschiebbaren Block; Verhoer haelt nur
  // einen groesseren Stufe-2-Block (50 Punkte) und waere mit ihm allein zu grob verschoben
  // worden (16 statt ~8 Pp) -- deshalb wandert in jedem Raum ein KLEINER (20-Punkte-)Block,
  // nie der grosse. Jede Verschiebung bleibt dadurch symmetrisch (Spiegelpaare behalten
  // dieselbe Art auf beiden Haelften, SPIEGELSYMMETRIE bleibt gewahrt) und von aehnlicher
  // Groesse (~6,5 Pp Art-Punktmasse je Block, 20 von 310 Gesamtpunkten) -- naeher an der
  // in der Spezifikation genannten Groessenordnung ("±8 Pp... bedeutet grob ±3 Pp auf
  // Attributebene") als an einem Vielfachen davon. Ergebnis (volles Feld, zwoelf aktive
  // Fundorte, aus ispyPunktmasseAnteile()/ISPY_PUNKTWERT nachgerechnet): Archiv Logik
  // 48,4 % / Verhoer 35,5 % / Mechanik 16,1 % -- Werkstatt (unveraendert) Logik 41,9 % /
  // Verhoer 35,5 % / Mechanik 22,6 % -- Salon Logik 35,5 % / Verhoer 48,4 % / Mechanik
  // 16,1 %. Mechanik ist in KEINEM Raum die groesste Art fuer sich (das waere ein viel
  // groesserer Eingriff, s.o. "nie der grosse Block"), aber in Werkstatt klar am
  // hoechsten VERGLICHEN MIT den beiden anderen Raeumen (22,6 % gegen 16,1 % dort) --
  // genau das vergleicht die KI-Standardwahl unten (ispyWaehleRaumKI(), relativer
  // Vergleich der drei Team-Mittel, nicht ein absolutes "ist Mechanik hier die groesste
  // Art"). Alle drei Arten bleiben in jedem Raum mit positiver Masse vertreten (keine auf
  // Null) -- Spezifikations-Pflicht "alle drei Arten bleiben in jedem Raum, nur die
  // Gewichte wandern".
  //
  // PP-ABNAHME (CLAUDE.md, "die Eignungsmatrix ist gesperrt"): gemessen, nicht nur
  // behauptet -- `node scripts/messe-arena-einfluss.mjs i-spy 24` nach dem Bau, zwei
  // unabhaengige Saatstroeme, s. docs/design/i-spy-raumwahl-i1-15-10.md fuer die Zahlen.
  function ispyRaumAbgeleitet(basis,ueberschreibungen){
    return basis.map((f,idx)=>ueberschreibungen[idx]?{...f,art:ueberschreibungen[idx]}:f);
  }
  const ISPY_FUNDORTE_WERKSTATT=[
    {x:0.12,y:0.30,art:"logik",   stufe:1, hinweis:"mit dem Seil"},
    {x:0.30,y:0.18,art:"logik",   stufe:2, hinweis:"mit dem Kerzenleuchter"},
    {x:0.50,y:0.12,art:"logik",   stufe:3, neben:"FINGERFERTIGKEIT", hinweis:"mit der Pistole"},
    {x:0.70,y:0.18,art:"logik",   stufe:2, hinweis:"mit dem Dolch"},
    {x:0.88,y:0.30,art:"logik",   stufe:1, hinweis:"mit dem Rohr"},
    {x:0.20,y:0.62,art:"mechanik",stufe:1, hinweis:"im Weinkeller"},
    {x:0.38,y:0.80,art:"verhoer", stufe:2, hinweis:"die Köchin"},
    {x:0.50,y:0.55,art:"verhoer", stufe:3, neben:"LOGIK", hinweis:"der Gärtner"},
    {x:0.62,y:0.80,art:"verhoer", stufe:2, hinweis:"der Butler"},
    {x:0.80,y:0.62,art:"mechanik",stufe:1, hinweis:"auf der Terrasse"},
    {x:0.08,y:0.85,art:"mechanik",stufe:2,bild:"tuer", hinweis:"im Salon"},
    {x:0.92,y:0.85,art:"mechanik",stufe:2,bild:"tuer", hinweis:"in der Bibliothek"}
  ];
  // ARCHIV: der Mechanik-Block (Positionen 5/9, Stufe 1) wird zu Logik -- Logik gewinnt
  // einen kleinen Block, Mechanik verliert ihn, Verhoer bleibt unberuehrt.
  const ISPY_FUNDORTE_ARCHIV=ispyRaumAbgeleitet(ISPY_FUNDORTE_WERKSTATT,{5:"logik",9:"logik"});
  // SALON: derselbe Mechanik-Block UND der Logik-Block (Positionen 0/4, Stufe 1) werden
  // zu Verhoer -- Verhoer gewinnt beide kleinen Bloecke, Logik und Mechanik verlieren je
  // einen.
  const ISPY_FUNDORTE_SALON=ispyRaumAbgeleitet(ISPY_FUNDORTE_WERKSTATT,
    {0:"verhoer",4:"verhoer",5:"verhoer",9:"verhoer"});
  const ISPY_RAEUME={archiv:ISPY_FUNDORTE_ARCHIV, werkstatt:ISPY_FUNDORTE_WERKSTATT, salon:ISPY_FUNDORTE_SALON};
  const ISPY_RAUM_NAMEN={archiv:"Archiv", werkstatt:"Werkstatt", salon:"Salon"};

