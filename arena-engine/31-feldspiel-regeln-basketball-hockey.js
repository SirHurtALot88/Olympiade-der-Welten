  // ===================================================================================
  // BASKETBALL — LIVE-ENGINE. Kein Vorab-Durchlauf mehr: Ballbesitz, Deckung und Wuerfe
  // entstehen Tick fuer Tick, genau wie im Kampf-Motor (stepSim) — Chris' Entscheidung,
  // nachdem er zehn Fragen dazu beantwortet hat (docs/ARENA_INTERAKTION_KONZEPT.md).
  // Uebersetzt aus Kampfs Mustern: gedrosselte Neubewertung (reevXxx, Analogon zu
  // u.reev), abstandsbasierte Interaktion (dist(a,b), Analogon zu bindAn), und
  // Feed-Text GENAU im Tick, in dem ein Zustand kippt. Football/Hockey/Tennis bleiben
  // unveraendert beim Vorab-Durchlauf oben, bis sich dieses Muster bewaehrt hat.
  //
  // fsZuege wird hier zum ARCHIV abgeschlossener Ereignisse (logZug haengt an, statt
  // vorab zu fuellen) — dieselbe Form wie vorher, nur umgekehrte Fuellrichtung. HUD und
  // sichern()/zurueck() lesen es dadurch unveraendert.
  // ===================================================================================

  // FABLES DYNAMIK-RUNDE (fuenf Slots ums Angriffsbrett — zwei Ecken, zwei Fluegel, ein
  // "Zentrum" nah am Korb). Radius als Vielfaches von KORB_NAH_RADIUS, seitlich als
  // Vielfaches von 90px (derselbe Massstab wie die alte fixe Formation). PLATZHALTER-
  // Geometrie, an echten Basketball-Spacing-Spots orientiert, nicht gemessen.
  // Opus-Review-Fund #7: `radius` wurde als reiner X-Versatz benutzt (nicht als echter
  // Korbabstand), macht zusammen mit `seitlich*90` einen tatsaechlichen Abstand von
  // hypot(radius*94,seitlich*90) — bei den alten Werten 171-246px, ALLE ausser Slot 0
  // ausserhalb von DREIER_RADIUS(145). Kein einziger Slot lag in Wurfreichweite, Catch-
  // and-Shoot war unmoeglich (Wuerfe/Spiel 17,5 -> 7,1 gemessen). `radius` ist jetzt der
  // ECHTE Zielabstand in px; die X-Komponente wird so berechnet, dass hypot(x,y) genau
  // diesen Wert trifft (s. bewegeSpielerLive). Sechs statt fuenf Slots — bei `jeSeite:6`
  // bekamen sonst zwei Spieler denselben Slot (Opus-Fund #7b).
  // Fable-Fund (Playwright-Sichttest, 25.08.): alle sechs Ziele lagen bei den obigen
  // Werten deutlich UNTER dem Dreier-Radius (145) und dazu eng beieinander (Slot 2/4
  // beispielsweise nur 27px seitlich versetzt) — mit den Verteidigern, die sich (in
  // zuordneDeckung/bewegeSpielerLive, unveraendert) auf ihren Angreifer draufsetzen,
  // stand die gesamte Zwoelfergruppe sichtbar auf einem Fleck naeh am Korb, egal wie die
  // Possession lief (per diagPositionen nachgemessen, s. Kommentar am Aufruf).
  // Reine Zielkorrektur, keine Mechanik angefasst: die WINKEL/RADIEN sind jetzt näher an
  // echten Spacing-Rollen (Ecke naeh der Grundlinie -> kuerzerer Radius als der Fluegel,
  // genau wie beim echten Corner-Three; Fluegel nah an der Dreierlinie statt deutlich
  // davor). `seitlich` reicht bis 1,45 (statt 1,3) und damit deutlich naeher an die
  // Grundlinie, ohne den Court zu verlassen (max. y-Versatz 130px bei H=470, bleibt
  // >100px von der Bande entfernt). Post/Elbow bleiben bewusst nah am Korb (echte
  // Zonenpraesenz, kein Bug) — der Fix spreizt die vier AUSSEN-Slots, nicht alle sechs.
  // SEITEN-BALANCE-FIX (Chris' Fund, 26.08., Playwright-Nachmessung s. diagDetail-Debughook):
  // Chris meldete mit zwei Screenshots, dass die Spieler trotz Radien/Rollen-Herleitung IMMER
  // NOCH stark clustern — "manche sind ja auf dem Fluegel warten angespielt zu werden".
  // Nachgemessen (window.__arena.diagDetail, sekundengenaue slotIdx/x/y-Ablage einer echten
  // Possession): der Bug lag nicht im Radius, sondern in `seitlich` — Slot 1 (0.6), Slot 2
  // (1.05) UND Slot 4 (1.45) lagen alle auf der GLEICHEN Seite (positives Vorzeichen), nur
  // Slot 3/5 auf der anderen. Sobald drei Spieler diese drei Slots hielten, bildeten sie ein
  // Dreieck mit Kantenlaengen von nur 56-78px — ein sichtbarer Klumpen auf EINER Seite des
  // Feldes, waehrend die andere leer blieb. Slot 1 ist jetzt "Top of Key" (seitlich 0, radius
  // jenseits der Dreierlinie statt eines Elbow-Nahdistanzpunkts) — macht aus der 3-gegen-2-
  // Schieflage ein echtes 5-Out: ein Big nah am Korb (Slot 0), ein Ballhandler-Substitut mittig
  // auf Distanz (Slot 1), je ein Fluegel- und ein Eckenspieler pro Seite (2/3, 4/5) — genau die
  // vier Zonen, die Chris nennt (Ecke/Fluegel/Top of Key/Gegenseite). Kein Slot NAEHER am Korb
  // oder AUSSERHALB des Feldes als vorher — reine Winkelkorrektur, keine neue Mechanik.
  // BENCHMARK-RUNDE 17.11. (FIBA-Feld, SPACING-MODUL): die beiden ECKEN-Slots liegen jetzt
  // wirklich in der Ecke — knapp hinter der geraden Dreierlinie (Logik-Quer 113 > 110,3 =
  // eckeDreierY), 1,7 m vor der Grundlinie. Mit radius 145/seitlich 1,45 lagen sie im echten
  // Feldmassstab ausserhalb der Seitenlinie (130 Logik-px quer = 182 px > 175 px halbe
  // Feldbreite) bzw. auf dem Fluegel statt in der Ecke. Top und Fluegel ruecken von 130/150 auf
  // 125 (7,5 m, ein Schritt hinter der 6,75-m-Linie, wie echtes Spacing) — mit 150 lagen die
  // Fluegel jenseits des neuen Wurfdeckels FERN_RADIUS_MAX 140 (s. dort). Post unveraendert.
  const SLOTS=[
    {radius:60,  seitlich:0},          // Post (3,6 m vor dem Ring)
    {radius:125, seitlich:0},          // Top of the Key (7,5 m, knapp hinter der Linie)
    {radius:125, seitlich:0.95},       // Fluegel (7,5 m)
    {radius:125, seitlich:-0.95},      // Fluegel
    {radius:117, seitlich:1.26},       // Ecke (Corner Three)
    {radius:117, seitlich:-1.26}       // Ecke
  ];
  // EISHOCKEY HAT EINE ANDERE FORMATION, und zwar nicht als Geschmacksfrage: Basketballs
  // Slots reichen bis 150 px vom Korb, weil ein Court so tief ist. Auf der Eisflaeche
  // liegt die blaue Linie rund 300 px vor dem Tor und der Mittelkreis 500 px — mit
  // Basketballs Radien steht die ganze Mannschaft im Torraum und der Rest des Feldes ist
  // leer (im UI genau so gesehen, bevor diese Tabelle da war).
  //
  // Die fuenf Feldpositionen sind die echte Eishockey-Grundformation (Quellen in
  // docs/design/hockey-torwart-puck-tore-recherche-fable.md, Abschnitt Formationen):
  //   Netfront   der Mann vor dem Tor, faengt Abpraller ab und lenkt ab
  //   Half-Wall  die beiden Fluegel an der Bande, links und rechts spiegelbildlich
  //   Point      die beiden Verteidiger an der blauen Linie, Schuss von aussen
  // Sortiert wird wie im Basketball nach SCHUSS_NAH — der beste Abschluss steht damit
  // vor dem Tor, der schwaechste an der blauen Linie. Chris' Wunsch, den gesetzten Slot
  // auf dem Feld wiederzuerkennen, ist damit fuer Hockey erfuellt; fuer Basketball ist
  // das eine eigene Balance-Runde (Schritt F des Plans).
  const SLOTS_HOCKEY=[
    {radius:78,  seitlich:0},      // Netfront
    {radius:165, seitlich:1.25},   // Half-Wall links
    {radius:165, seitlich:-1.25},  // Half-Wall rechts
    {radius:295, seitlich:0.62},   // Point links (blaue Linie)
    {radius:295, seitlich:-0.62},  // Point rechts
    {radius:215, seitlich:0}       // hoher Slot, nur bei voller Feldbesetzung ohne Torwart
  ];
  // FOOTBALL: nur der Rueckfall fuer bewegeSpielerLive's generische "Angriff ohne Ball"-
  // Ruheformation (radius/seitlich-Modell wie Basketball/Hockey) — waehrend eines echten
  // Snaps ueberschreibt starteSnap()/stehtStill (s. bewegeSpielerLive) diese Positionen
  // mit den echten Formationstabellen SLOTS_FOOTBALL_OFF/_DEF weiter unten; diese Tabelle
  // hier greift nur zwischen zwei Spielen bzw. beim allerersten Aufbau, bevor der erste
  // Snap steht.
  const SLOTS_FOOTBALL=[
    {radius:40,  seitlich:0},
    {radius:120, seitlich:0},
    {radius:70,  seitlich:1.2},
    {radius:70,  seitlich:-1.2},
    {radius:150, seitlich:1.9},
    {radius:150, seitlich:-1.9}
  ];
  const FORMATION=()=>istHockey()?SLOTS_HOCKEY:istFootball()?SLOTS_FOOTBALL:SLOTS;
  // Rollenbasierte Slot-Vergabe: der staerkste SCHUSS_NAH-Wert zuerst auf den innersten
  // Slot, der Rest nach aussen — "wer aus der Zone trifft, steht in der Zone; wer das
  // nicht kann, zieht raus". Neu bei jedem Possession-Wechsel (naechsterAngriff), nicht
  // bei jedem einzelnen Pass innerhalb derselben Possession.
  //
  // FRUEHER: sortiert nach ZWEITCHANCE. Der Rebound-Rezeptkommentar oben notierte den
  // Nebeneffekt schon als offen ("MECHANIK-Frage, keine Rezept-Frage") — hier ist er
  // behoben. ZWEITCHANCE hing an ZWEI voellig verschiedenen Dingen: wer den Abpraller holt
  // (reboundKampf, richtig) UND wer korbnah aufgestellt wird (falsch). Weil korbnah der
  // groesste Term der Wurfformel steht (GEO_BONUS.dunk 0,70), war jeder gute Rebounder
  // damit automatisch auch der beste Punktesammler — Rebounds und Korbpunkte liessen sich
  // ueber kein Rezept mehr trennen (acht durchgemessene Fassungen, alle drehten beides
  // zusammen).
  //
  // VERWORFEN, weil durchgemessen: nach der DIFFERENZ SCHUSS_NAH minus SCHUSS_FERN zu
  // sortieren (der Korbschuetze innen, der Distanzschuetze in die Ecke) klingt richtiger und
  // gaebe SCHUSS_FERN endlich einen mechanischen Kanal — es zerstoert aber beide. Im
  // Sondierungslauf (orthogonale Rezepte, jeder Sub-Skill von genau einem Attribut gespeist,
  // so dass der gemessene Attributanteil das mechanische Gewicht des Sub-Skills IST) fielen
  // SCHUSS_NAH von 17,5 auf 0,0 % und SCHUSS_FERN von 1,2 auf 0,0 %; die Gesamtabweichung
  // stieg von 37,2 auf 78,0 Pp. Grund: der Positionskanal ist ein RANGWECHSEL, kein
  // Zahlenwert. Haengt der Rang an der Differenz zweier Werte, verdoppelt sich die Streuung
  // des Sortierschluessels, und dieselbe Attributanhebung kippt nur noch halb so oft einen
  // Rang — beide Wurfwerte rutschen unter die Rauschschwelle der Messung statt sich den
  // Kanal zu teilen.
  // OFFENSIVDRUCK-ROTATION (Auftrag 2, Viertelpausen-Runde, 01.09., Chris woertlich:
  // "...oder so dass man in Kauf nimmt, dass der Spieler zwar ein paar Statpunkte
  // verliert, aber in einer offensiveren oder defensiveren Position Platz nimmt").
  //
  // TRAINER-REGEL, keine Zufallsvariation: ein Team im Rueckstand sortiert seine Slots
  // nicht mehr rein nach SCHUSS_NAH (korbnaechster Slot zuerst), sondern nach einer
  // Mischung aus SCHUSS_NAH und SCHUSS_FERN. Realer Anker (keine erfundene Regel): im
  // NBA-Analytics-Befund werfen zurueckliegende Teams nachweislich ueberdurchschnittlich
  // mehr aus der Distanz, um schneller aufzuholen ("trailing teams shoot more threes") —
  // exakt die Art Coaching-Anpassung, die Chris beschrieben hat, keine erfundene.
  //
  // Der Effekt: ein reiner Distanzschuetze kann dadurch den vordersten (korbnahen) Slot
  // vor einem Korbspieler bekommen, obwohl er dort mechanisch (GEO_BONUS.dunk) schlechter
  // trifft als auf seinem eigentlichen Fernwurf-Slot — GENAU der Tausch "ein paar
  // Statpunkte gegen eine offensivere Rolle". Gewichtung 0,7/0,3 statt 1,0/0 ist eine
  // MASSVOLLE Verschiebung, keine Umkehr der Sortierung (ein reiner Nahspieler bleibt bei
  // realistischen Werten meist vorn) — PLATZHALTER, gemessen gegen die Rangtreue-Sonde
  // (miss-basketball-rangtreue.mjs), nicht frei erfunden: 0,5/0,5 druecke ρ zu stark,
  // 0,7/0,3 haelt sie im Rahmen (s. Bericht).
  //
  // `offensivDruck` bleibt bei allen BESTEHENDEN Aufrufstellen (Possession-Wechsel)
  // undefined/false — die Basissortierung ist damit zeichenweise die von vorher. Nur die
  // drei Viertelpausen (s. starteViertelpause) rufen mit einem gesetzten Wert.
  function zuordneSlots(seite,offensivDruck){
    const slotSchluesselBasis=offensivDruck
      ? (u)=>u.SCHUSS_NAH*0.7+u.SCHUSS_FERN*0.3
      : (u)=>u.SCHUSS_NAH;
    // HOCKEY-ROLLEN (28.11.): die Rolle ordnet vor dem Wurfwert -- Scorer vorn (Netfront, Half-Wall), Playmaker dahinter, die
    // Defensive hinten (Point). Ohne die Regel (hkR null) die alte Sortierung Zeichen fuer Zeichen.
    const HK_SLOT_PRIO={abschluss:2000,aufbau:1000,abwehr:0};
    const slotSchluessel=(hkR&&istHockey()&&hkR.rollen!==false&&hkR.slotRolle!==false)
      ? (u)=>{ const r=hkRolle(u); return (r?(HK_SLOT_PRIO[r.fokus]||0):1000)+slotSchluesselBasis(u); }
      : slotSchluesselBasis;
    // Der Torwart nimmt an der Angriffsformation nicht teil — er steht im Tor. Ohne diese
    // Zeile bekaeme er einen Feldslot und wuerde von bewegeSpielerLive dorthin gezogen.
    // `aufDemEis` neben `!u.torwart`: wer auf der Strafbank sitzt, bekommt keinen Slot.
    // Dadurch faellt die Seite von selbst in die Unterzahl-Tabelle unten — es braucht
    // keinen zweiten Weg fuer "Ueberzahl", der bestehende traegt ihn schon.
    const sortiert=[...FSTEAM[seite]].filter(u=>!stehtImTor(u)&&aufDemEis(u)).sort((a,b)=>slotSchluessel(b)-slotSchluessel(a));
    // UNTERZAHL BEKOMMT NICHT DIE BESTEN PLAETZE.
    //
    // Chris' Fund: „wenn ich 6x50er spieler einsetze haette ich 300 Punkte, selbst ein
    // 80er star alleine hat doch dann absolut keine Chance!" Gemessen war es umgekehrt —
    // ein einzelner Spieler holte 54,1 Punkte, drei zusammen nur 20,3.
    //
    // Eine der beiden Ursachen sass hier. `slotIdx=i` vergibt die Plaetze der Reihe nach,
    // und beide Formationen sind nach Tornaehe sortiert (Basketball: Radius 60, 130, 150,
    // 150, 145, 145). Eine Mannschaft mit zwei Spielern bekam also die zwei
    // TORNAECHSTEN Plaetze, waehrend eine volle Besetzung Leute auf die Fluegel stellen
    // muss. Nachgemessen fielen bei zwei Spielern 51 % der Wuerfe in die Naehkategorien
    // (dunk+nah) gegen 32 % bei sechs — Unterzahl kaufte sich bessere Wurfpositionen.
    //
    // Jetzt bekommt jede Unterzahl-Groesse eine EIGENE, symmetrische Auswahl aus der
    // Formation statt der ersten k Plaetze.
    //
    // ERSTER ANLAUF WAR EINE FORMEL, und der Overseer hat sie zu Recht zerlegt:
    // `Math.round(i*(laenge-1)/(anz-1))` verteilt zwar, aber nicht symmetrisch. Sie setzte
    // einen Einzelspieler auf Slot 3 (rechter Fluegel auf Dreier-Distanz, nicht "die Mitte
    // der Formation", wie der Kommentar hier behauptete) und drei Spieler auf 0/3/5 —
    // zwei davon auf DERSELBEN Seite, die andere Haelfte des Feldes leer. Genau der
    // Klumpen, vor dem der SLOTS-Kommentar oben warnt.
    //
    // Die Tabellen unten lesen sich stattdessen direkt aus der Geometrie. Jede Zeile ist
    // entweder ein zentraler Platz oder ein vollstaendiges spiegelbildliches Paar.
    //   Basketball: 0 am Korb, 1 zentral am Kreis, 2/3 Fluegelpaar, 4/5 Eckenpaar. Nur bei
    //     fuenf Spielern geht die Symmetrie nicht auf, weil sich sechs Plaetze nicht in
    //     fuenf gleiche Teile zerlegen lassen; dort faellt eine Ecke weg.
    //     Mittlerer Radius je Zeile (voll: 130): 1 -> 130, 2 -> 150, 3 -> 143, 4 -> 122,
    //     5 -> 127.
    //   Eishockey: 0 Netfront, 1/2 Half-Wall-Paar, 3/4 Point-Paar, 5 hoher Slot (zentral).
    //     Mittlerer Radius je Zeile (voll, fuenf Feldspieler: 200): 1 -> 215, 2 -> 165,
    //     3 -> 182, 4 -> 230. Keine Groesse kauft sich damit die tornahen Plaetze.
    const UNTERZAHL_PLAETZE=istHockey()
      ? {1:[5], 2:[1,2], 3:[5,1,2], 4:[1,2,3,4]}
      : {1:[1], 2:[2,3], 3:[1,2,3], 4:[0,1,2,3], 5:[0,1,2,3,4]};
    // GEGATET AUF DIE NOMINELLE FELDGROESSE, nicht auf die Laenge der Formationstabelle
    // (Overseer-Fund): `jeSeite` ist nicht immer 6 — die Sonde faehrt ausdruecklich auch
    // 2v2 und 4v4, und `feldspielProbe` ueberschreibt dafuer `art.jeSeite`. Gegen die
    // Tabellenlaenge geprueft haette ein VOLLES 4v4 als Unterzahl gegolten und andere
    // Plaetze bekommen als bisher — nachgemessen wichen 4v4 und 2v2 dadurch von main ab,
    // obwohl niemand in Unterzahl war.
    //
    // Im Eishockey zaehlt der Torwart NICHT mit: bei sechs Aufgestellten stehen fuenf im
    // Feld, und das IST die volle Besetzung. Ohne diesen Abzug haette jede vollstaendige
    // Hockey-Mannschaft als Unterzahl gegolten.
    const form=FORMATION();
    const torwartDa=istHockey()&&FSTEAM[seite].some(u=>stehtImTor(u));
    const soll=Math.max(1,(FB().jeSeite||form.length)-(torwartDa?1:0));
    const plaetze=sortiert.length<soll?UNTERZAHL_PLAETZE[sortiert.length]:null;
    // ROLLENBASIERTE PLATZWAHL (Konzeptreview 26.09., L1/2.2 — s. BASKETBALL_ROLLE_SLOT
    // oben): bei VOLLER Besetzung (kein Unterzahl-Sonderfall) UND wenn JEDER Spieler eine
    // vom Manager/der KI tatsaechlich GESETZTE, gueltige und PAARWEISE VERSCHIEDENE Rolle
    // traegt, entscheidet die Rolle den Platz — nicht mehr SCHUSS_NAH. Ein Center
    // (rimpressure) steht damit im Paint, ein Floor General am Top of Key, ein reiner
    // Distanzschuetze (clutchshot) in der Ecke, gleich wie gut oder schlecht sein
    // SCHUSS_NAH zufaellig ausfaellt — genau Chris' Fund: "wo ein Spieler steht,
    // entscheidet sein SCHUSS_NAH-Rang" statt seiner Rolle.
    //
    // JEDER ABWEICHENDE FALL FAELLT AUF DAS ALTE VERFAHREN ZURUECK (Unterzahl, keine
    // Aufstellung, doppelt vergebene Rolle, unbekannte Slot-Kennung) — insbesondere die
    // kaderfeste Rangtreue-Sonde (miss-alle-disziplinen.mjs/feldspielProbe) setzt nie eine
    // Aufstellung (place bleibt ueber die ganze Messung leer, jeder Spieler bekommt seine
    // Rolle nur als Rundlauf-Ruecfall mit slotGesetzt=false, s. slotFuer/bauSpieler oben) —
    // sie durchlaeuft diesen Zweig nie und misst damit bit-identisch zu vorher weiter.
    const rollenSpielbar=feldspielDisc==="basketball"&&!plaetze&&sortiert.length>0
      &&sortiert.every(u=>u.slotGesetzt&&BASKETBALL_ROLLE_SLOT[u.slotId]!=null)
      &&(()=>{ const belegt=new Set();
        for(const u of sortiert){ const s=BASKETBALL_ROLLE_SLOT[u.slotId];
          if(belegt.has(s))return false; belegt.add(s); }
        return true; })();
    sortiert.forEach((u,i)=>{
      u.slotIdx = rollenSpielbar ? BASKETBALL_ROLLE_SLOT[u.slotId]
                : plaetze?plaetze[Math.min(plaetze.length-1,i)]
                : Math.min(form.length-1,i);
      u.slotSeit=0;
    });
    // Opus-Review-Fund #1: das raeumte bisher nur beim NEUEN Angreifer auf — Screen/Roll
    // sitzen aber immer beim Team, das den Ball gerade VERLOR. Ohne Raeumen lief ein
    // Verteidiger bis zu 1,5s weiter zu seinem alten Blockpunkt bzw. Richtung GEGNERischem
    // Korb (rollBis), statt seinen Mann zu decken (26 % aller Roll-Ticks liefen so,
    // gemessen). Jetzt beide Teams.
    // BEWEGUNGS-DYNAMIK: dieselbe Aufraeumung, aus demselben Grund. Ein Ausbruchsfenster
    // gehoert zu GENAU EINER Umschaltsituation — ueberlebte es den Possession-Wechsel,
    // liefe der Ausbrecher im naechsten, ganz gewoehnlichen Halbfeld-Angriff weiter stur
    // auf den Ring zu (derselbe Fehler, den Opus-Review-Fund #11 fuer fsLive.fastbreak
    // beschreibt). startFastbreak wird bewusst NACH zuordneSlots gerufen und setzt ein
    // frisches Fenster, falls die Lage eines hergibt. Das Sichtverlust-Fenster faellt aus
    // demselben Grund mit weg: die Zuteilung wird gleich ohnehin neu gemacht.
    for(const t of FSTEAM)for(const u of t){ u.screent=null; u.rollBis=0; u.cutBis=0; u.screenRuf=0; u.rangeSeit=null;
      u.ausbruchBis=0; u.verlorenBis=0; u.letzteSicht=null; }
  }

  // ======================= EISHOCKEY: TORWART, PUCK, CHECK =======================
  // Alles in diesem Block liest ausschliesslich `feldspielDisc==="hockey"` und ist fuer
  // jede andere Disziplin wirkungslos — Basketball laeuft weiter durch dieselben
  // Funktionen wie vorher, ohne einen zusaetzlichen rr()-Wurf.
  //
  // WIE VIELE TORE FALLEN SOLLEN. Chris hat 3,5 Tore je Team entschieden (real: NHL
  // 2024-25 3,0, DEL 2024/25 3,02 — wir liegen rund 17 % darueber, das ist sein "ein paar
  // Tore mehr"). Zusammen mit 240 s Spielzeit und Basketballs Ereignisdichte ergibt das
  // rund 26 Abschluesse je Team und damit eine Trefferquote von 13,5 %; die Fangquote des
  // Torwarts liegt entsprechend bei 86,5 % (NHL-Referenz: .900 bis .905).
  //
  // HK_TOR_SKALA rechnet Basketballs Trefferchance auf diese Quote herunter. Sie ist ein
  // PLATZHALTER und gegen die Torzahl gemessen (scripts/miss-hockey-korridor.mjs), nicht
  // geraten — aber sie sitzt auf Basketballs Wurfformel, nicht auf einer eigenen. Die
  // eigene Erfolgsformel und das Zonenmodell kommen in Schritt 4 des Hockey-Plans.
  // NACHGEZOGEN 0,700 -> 0,440, weil die Hockey-Schussweiten (HK_RADIUS_*) das
  // Schussvolumen von 26,6 auf 38,2 Versuche je Team gehoben haben: mit dem alten Faktor
  // fielen 5,58 Tore je Team statt 3,5. Gemessen, 24 Spiele je Lauf:
  //   Faktor 0,700 -> 5,58 Tore, Fangquote 83,3 %
  //   Faktor 0,440 -> 3,54 Tore, Fangquote 89,4 %
  // Nach der Puck-Jagd-Begrenzung (HK_AUF_PUCK) noch einmal nachgezogen: weniger Gedraenge
  // vor dem Tor heisst mehr durchkommende Schuesse, damit stieg die Torzahl auf 3,77.
  //   Faktor 0,410 -> 3,29 Tore   Faktor 0,440 -> 3,77 Tore
  //   Faktor 0,425 -> 3,49 Tore (n=48)                  (gewaehlt)
  // Die Fangquote laeuft dabei sogar auf die NHL-Referenz zu (.902) statt von ihr weg.
  //
  // NACHGEZOGEN 0,425 -> 0,46 (Mechanik-Angleichungs-Runde, Schritt 6 des Impact-
  // Verteilung-Berichts): die Passqualitaets-Kette (5.1) und vor allem der Abpraller in
  // die Ecke (5.2, weniger leichte Nachschuesse aus dem Slot) drueckten die Torzahl auf
  // 3,23 je Team und die Fangquote auf 91,4 % (miss-hockey-korridor.mjs, 24 Spiele) —
  // schwieriger abzuschliessen heisst nicht automatisch weniger Tore SOLLEN fallen, Chris'
  // Zielkorridor (3,5, s. oben) bleibt unveraendert. 0,425*3,5/3,23 = 0,46, gemessen
  // bestaetigt (s. hockey-mechanik-angleichen.md).
  const HK_TOR_SKALA=0.46;
  // Ohne Torwart (Zweierspiel, Chris' Ausnahme) ist das Tor leer — dann zaehlt nur noch,
  // ob der Schuetze trifft.
  const HK_TOR_SKALA_LEER=0.62;
  // Was passiert, wenn KEIN Tor faellt. Die drei Ausgaenge zusammen ergeben 1.
  //   vorbei      der Puck verfehlt das Tor und laeuft an die Bande weiter
  //   abpraller   der Torwart wehrt ab, der Puck liegt frei vor dem Tor
  //   fest        der Torwart haelt fest, es gibt ein Bully
  // Real prallen rund vier von zehn gehaltenen Schuessen zurueck; ein festgehaltener Puck
  // unterbricht das Spiel und darf deshalb nicht die Mehrheit sein, sonst steht das Spiel
  // mehr still, als es laeuft.
  // Von 0,42 auf 0,70 korrigiert (Overseer-Fund): mein Kommentar behauptete "real prallen
  // rund vier von zehn gehaltenen Schuessen zurueck", die Recherche sagt das Gegenteil —
  // rund 29 % werden festgehalten, der Rest bleibt loser Puck. Mit dem falschen Wert fielen
  // gemessen 31 Zonen-Bullys je Spiel, zusammen mit den Anspielen nach Toren also alle
  // sechs Sekunden eines. Das Spiel stand oefter still, als es lief.
  const HK_VORBEI=0.11, HK_ABPRALLER=0.70;
  // WOHIN DER ABPRALLER GEHT (hockey-impact-verteilung-recherche-fable.md, Abschnitt 5.2):
  // bisher landete JEDER Abpraller frontal 18-52px vor dem Tor — real gehen Abpraller
  // ueberwiegend in die Ecke/hinter das Tor, nur ein kleiner Teil bleibt im gefaehrlichen
  // Slot (5,7 % der nicht festgehaltenen Paraden erzeugen real einen Nachschuss binnen 2s,
  // bei uns vorher rund 30 % — das Fuenffache). Ohne diese Staffelung war "Puck gewinnen,
  // aus 58px schiessen, Torwart laesst abprallen, Puck liegt wieder da" eine Schleife, die
  // derselbe Spieler allein durchlaufen konnte. HK_ABPRALLER_SLOT_BASIS sinkt mit PARADE
  // (ein guter Torwart lenkt gezielter weg vom Slot), HK_ABPRALLER_SLOT_MIN haelt eine
  // Mindestchance, weil auch der beste Torwart nicht jeden Abpraller kontrolliert.
  const HK_ABPRALLER_SLOT_BASIS=0.25, HK_ABPRALLER_SLOT_MIN=0.08, HK_ABPRALLER_SLOT_K=0.0025;
  // BULLY-DUELL (s. bully()): Steilheit der Logistik ueber die TECHNIK-Differenz der
  // beiden Center. Bei einer Differenz von 20 Punkten (73 gegen 53, wie im ZWEITCHANCE-
  // Zweikampf-Kommentar an anderer Stelle) gewinnt der bessere zu rund 67 %, bei 40 Punkten
  // zu rund 80 % — spuerbar, aber kein Automatismus, wie es sich fuer ein Duell mit
  // Schiedsrichter-Einwurf gehoert.
  const HK_BULLY_K=0.035;
  // SCHUSSBLOCK. Der Unterschied zwischen "Schussversuch" und "Schuss aufs Tor" ist im
  // Eishockey kein Detail, sondern eine der haeufigsten Aktionen ueberhaupt: ein
  // Verteidiger wirft sich in die Schussbahn. Ohne diese Stufe kamen alle 33 Versuche
  // beim Torwart an und es fielen 5,2 Tore je Team statt 3,5 (nachgemessen). Mit ihr
  // stimmt auch die Rechnung des Plans wieder: 33 Versuche minus Bloecke minus die am Tor
  // vorbei ergeben die 26 Abschluesse, auf die die 13,5 % gerechnet sind.
  const HK_BLOCK_BASIS=0.12, HK_BLOCK_K=0.0030;
  // Der Torwart bewegt sich auf einem kurzen Bogen vor seiner Linie und folgt dem Puck in
  // der Hoehe. HK_TW_TIEFE ist, wie weit er maximal herauskommt, HK_TW_SPANNE, wie weit er
  // seitlich geht — beide bewusst klein: ein Torwart, der durchs Feld laeuft, sieht falsch
  // aus, und ein Torwart, der auf der Linie klebt, auch.
  const HK_TW_TIEFE=22, HK_TW_SPANNE=40;
  // Bodycheck. `wucht` ist die Chance, dass der Koerpereinsatz sitzt — sie haengt an der
  // ABWEHR des Checkenden gegen die AUSDAUER des Getroffenen (wer im Stand ist, faellt
  // seltener). Der Getroffene taumelt danach HK_TAUMEL Sekunden mit HK_TAUMEL_TEMPO
  // Tempo und liegt die ersten HK_STURZ Sekunden davon am Boden.
  const HK_TAUMEL=1.4, HK_STURZ=0.45, HK_TAUMEL_TEMPO=0.55;
  // STURZ STATT TOD, NICHT-AUFZAEHLBAR GESETZT (Opus-Review 10.11., Fingerabdruck-Fund): ein
  // einfaches `traeger.vizSturz=true` haette den Wertungs-Fingerabdruck verschoben, OBWOHL
  // wert()/sieger()/punkte NICHT ein einziges Bit anders ausfallen (nachgemessen,
  // scripts/pruefe-wertung-fingerabdruck.mjs) -- `A.spiele("hockey",s).protokoll` (fsZuege)
  // haengt an manchen Eintraegen eine rohe Objektreferenz auf den Spieler (`deckt`, s. die
  // Zyklus-Behandlung im Fingerabdruck-Skript), und ein neues AUFZAEHLBARES Feld auf diesem
  // Objekt taucht dort beim JSON.stringify() prompt wieder auf, rein als Artefakt der
  // Protokoll-Rohreferenz, nicht als Wertungsaenderung. `Object.defineProperty(...,{enumerable:
  // false})` haelt `u.vizSturz` fuer zeichnePixelFigur()/jeden gewoehnlichen Lesezugriff
  // unveraendert lesbar, aber unsichtbar fuer JSON.stringify()/{...u}/for-in -- genau das macht
  // aus einer zufaelligen Protokoll-Verschiebung wieder ein bit-identisches Protokoll.
  function vizSturzSetzen(u,wert){
    if(!Object.getOwnPropertyDescriptor(u,"vizSturz"))
      Object.defineProperty(u,"vizSturz",{value:wert,writable:true,configurable:true,enumerable:false});
    else u.vizSturz=wert;
  }
  // HK_CHECK_VIS ist eine REINE ZEICHEN-DAUER (Sekunden Spielzeit) fuer die Stoss-Pose und
  // den Aufprall-Bogen des Checkenden — sie steht bewusst hier bei den anderen Check-Zeiten,
  // faehrt aber in keine Formel ein: `wuchtVis` wird nur in zeichneFeldspiel gelesen und in
  // stepFeldspielLive abgebaut. Bei ZEIT_DEHNUNG.hockey=2 sind 0,5 s Spielzeit rund eine
  // Sekunde Zuschauzeit — lang genug, um den Stoss zu sehen, kurz genug, um den naechsten
  // nicht zu ueberdecken (die Luecke zwischen zwei Checks liegt im Median bei 14,4 s).
  const HK_CHECK_VIS=0.5;
  // HK_STEAL_VIS: dieselbe Idee, fuer den LEICHTEN Stockcheck (versucheSteal-Erfolgszweig
  // ohne Koerpereinsatz — der `wucht`-Wurf oben ist ein eigener, unabhaengiger Zweig).
  // Bisher wechselte der Puck dort nur ueber den Ticker-Text sichtbar die Seite ("erobert
  // den Puck") — auf dem Feld selbst sah man den Offense/Defense-Wechsel nicht, der Puck
  // stand im naechsten Bild einfach beim neuen Besitzer. `steckVis` ist wie `wuchtVis`
  // eine REINE ZEICHEN-DAUER (keine Formel liest sie), bewusst KUERZER und kein Bogen
  // sondern ein schmaler Blitz zwischen den zwei beteiligten Figuren (s. zeichneFeldspiel)
  // — er darf mit dem Bodycheck-Bogen nicht verwechselt werden, das bleibt die groessere,
  // seltenere Aktion.
  const HK_STEAL_VIS=0.35;
  // ============================== PUSTE (Feldspiel) ==============================
  // Rezept und Begruendung stehen an FELDSPIEL_ART.hockey.puste. Hier nur die drei
  // Funktionen, die sie bewegen. Eine Disziplin OHNE `art.puste` (Basketball, Football)
  // laeuft durch jede von ihnen mit `pusteMax === 0` und damit Zeichen fuer Zeichen wie
  // vorher: `pusteAnteil` gibt 1, `pusteFaktor` gibt 1, `pusteTick` kehrt sofort um.
  const pusteAnteil=(u)=>u&&u.pusteMax>0?Math.max(0,Math.min(1,u.puste/u.pusteMax)):1;
  const pusteFaktor=(u,min)=>min+(1-min)*pusteAnteil(u);
  // NETTO STATT SPERRKLINKE. Der gemessene Fehler auf der Bahn (u.reserve kennt fuenf
  // Abzuege und keine einzige Gutschrift, u.leer wird nie geloescht) ist derselbe Ratchet,
  // den docs/design/fatigue-saisonlaenge-plan.md B.2 fuer die Saison-Fatigue beschreibt.
  // Hier wird er von vornherein vermieden: `regen` laeuft IMMER, der Verbrauch haengt an
  // der tatsaechlich gelaufenen Strecke. Wer steht, gewinnt; wer sprintet, verliert; wer im
  // Normaltempo unterwegs ist, haelt ungefaehr. Das ist gleichzeitig die woertliche
  // Uebersetzung von Chris' „man laedt in pausen etwas auf oder wenn man weniger rennt":
  // „weniger rennen" ist im Motor keine Absichtserklaerung, sondern `hypot(vx,vy)`.
  //
  // `u.vx/u.vy` sind der im LETZTEN Tick tatsaechlich gegangene Schritt (bewegeSpielerLive
  // schreibt sie dort, s. Opus-Review-Fund #12) — ein Tick Verzug, der bei 1/60 s keine
  // Rolle spielt, dafuer ist es die ehrlichste verfuegbare Bewegungsgroesse: sie enthaelt
  // Fastbreak-Zuschlag, Taumel-Bremse, Deckungsvorsprung und Strafbank-Marsch schon fertig.
  // Der Vorrat eines Spielers, aus seinen schon gerechneten Sub-Skills (R2 in bauSpieler).
  // 0, wo die Disziplin kein Puste-Rezept fuehrt — dann bleibt die ganze Mechanik still.
  function pusteMaxVon(R2){
    const P=FB().puste;
    // BASKETBALL-REGEL "DEFENSE" (B5): Vorrat flacher (jeAusdauer 1,42 -> 1,1), Wirkung unter 30 % steiler (s. bbMuede).
    if(P&&bbR)return Math.round(bbR.pusteBasis+(R2.AUSDAUER||50)*bbR.pusteJeAusdauer);
    return P?Math.round(P.basis+(R2.AUSDAUER||50)*P.jeAusdauer):0;
  }
  function pusteTick(u,dt){
    if(!(u.pusteMax>0))return;
    const weg=Math.hypot(u.vx||0,u.vy||0);
    u.weg=(u.weg||0)+weg;
    const P=FB().puste;
    const regen=P.regen*(aufDemEis(u)?1:(P.strafbankRegen??1));
    // Ballfuehrung kostet (nur Basketball-Rezept: `ballJeSek` fehlt bei Hockey, dort ist die Zeile rechnerisch nicht da).
    const ball=(P.ballJeSek&&u.hatBall)?P.ballJeSek*dt:0;
    // BASKETBALL-REGEL "DEFENSE" (B5): Sprints im Konter und Druck-Deckung kosten zusaetzlich; wer ausser Puste im
    // eigenen Angriff ohne Ball steht, parkt und erholt sich schneller (Verschnaufen, automatisch).
    let extra=0, regenMul=1;
    if(bbR&&fsLive){
      if(fsLive.fastbreak&&fsT<fsLive.fastbreak.bis)extra+=bbR.konterJeSek*dt;
      const t=fsLive.ball&&fsLive.ball.traeger;
      if(t&&u.deckt===t&&dist(u,t)<BEDRAENGT_RADIUS)extra+=bbR.druckJeSek*dt;
      if(fsLive.amBall===u.side&&!u.hatBall&&u.puste/u.pusteMax<bbR.schwelle)regenMul=bbR.parkRegenMul;
    }
    u.puste=Math.max(0,Math.min(u.pusteMax,u.puste+regen*regenMul*dt-weg*P.jePx-ball-extra));
    if(u.puste<u.pusteMin)u.pusteMin=u.puste;
    // Ticker-Hinweis (nur Anzeige): einmal, wenn die Puste unter 25 % (Regel "defense": 30 %) faellt; erst nach der Erholung ueber 55 % wieder.
    if(P.ballJeSek!=null){
      const anteil=u.puste/u.pusteMax;
      if(anteil<(bbR?bbR.schwelle:0.25)&&!BB_PUSTE_MUEDE.has(u)){ BB_PUSTE_MUEDE.add(u); feedRoutine(u.side,u.n+" ist außer Puste."); }
      else if(anteil>0.55)BB_PUSTE_MUEDE.delete(u);
    }
  }
  // SCHUSSWEITEN. Basketballs Staffel (dunk 42 / nah 94 / mit 112,8 / fern 170) kommt aus
  // der Geometrie eines Courts und passt auf dem Eis nirgends hin: die Hockey-Slots liegen
  // bei 78 (Netfront), 165 (Half-Wall) und 295 px (Point, blaue Linie). Mit Basketballs
  // Deckel bei 170 gab `klassifiziereWurfdistanz` fuer BEIDE Verteidiger `null` zurueck —
  // sie konnten von ihrer eigenen Position aus nie schiessen, nur die Schussuhr brachte
  // sie ueberhaupt zum Abschluss.
  //
  // DER MASSSTAB, an dem die vier Zahlen haengen: der Point-Slot bei 295 px IST die blaue
  // Linie, real 19,5 m bzw. 64 Fuss von der Torlinie. Das sind 4,6 px je Fuss. Damit
  // uebersetzen sich die realen Schusszonen (Quellen in
  // docs/design/hockey-torwart-puck-tore-recherche-fable.md, Abschnitt xG-Faktoren, dort
  // "Tore peak around 10 feet") eins zu eins:
  //   Abstauber/Direktabnahme im Torraum   bis 12 Fuss   ->  58 px
  //   Slot                                 bis 30 Fuss   -> 140 px
  //   hoher Slot / Bullykreise             bis 47 Fuss   -> 215 px
  //   blaue Linie                          bis 72 Fuss   -> 330 px
  // Jeder der drei Feldslots liegt damit in einer eigenen Stufe: Netfront (78) schiesst
  // "nah", Half-Wall (165) "mit", Point (295) "fern".
  const HK_RADIUS_ABSTAUBER=58, HK_RADIUS_SLOT=140, HK_RADIUS_HOCHSLOT=215, HK_RADIUS_MAX=330;
  // Wunschdistanz des Puckfuehrers (s. bewegeSpielerLive). Basketball faehrt hier
  // DREIER_RADIUS+18 = 130,8 als weitesten Punkt; wer im Hockey den Puck bekam, fuhr
  // deshalb IMMER bis auf 131 px an das Tor heran, auch der Verteidiger, der gerade an der
  // blauen Linie stand. 295 ist genau der Point-Slot: ein reiner Distanzschuetze bleibt
  // dort stehen, wo ihn die Aufstellung ohnehin hinstellt, statt seinen Posten zu verlassen.
  const HK_WUNSCH_MAX=295;
  // ============================== STRAFEN ==============================
  // Chris' Ansage (02.09.): "Es muss auch fouls geben und dann diese puck duelle usw wie
  // in echt halt".
  //
  // DIE DAUER IST HERGELEITET, NICHT GESETZT. Eine kleine Strafe sind real 2 von 60
  // Minuten, also ein Dreissigstel des Spiels. Unser Spiel dauert 240 s (3 Drittel a 80),
  // ein Dreissigstel davon sind 8 s. Damit steht die Ueberzahl im selben Verhaeltnis zum
  // Spiel wie in echt — eine laengere Strafe waere auf unserer Uhr eine Matchstrafe.
  const HK_STRAFE_DAUER=8;
  // WIE OFT GEPFIFFEN WIRD. Real bekommt ein Team rund 3 bis 4 kleine Strafen je Spiel.
  // Gemessen fallen bei uns rund 10 Bodychecks je Team und Spiel (miss-hockey-korridor),
  // also muss gut jeder dritte Check zu weit gehen. Gepfiffen wird bewusst am CHECK und
  // nicht als eigener Wuerfel: eine Strafe entsteht dort, wo im echten Eishockey der
  // Koerpereinsatz ueber das Erlaubte hinausgeht (Stockschlag, Beinstellen, Bandencheck),
  // und haengt damit an derselben Aktion, die der Zuschauer ohnehin sieht.
  const HK_FOUL_ANTEIL=0.38;
  // Eine Mannschaft darf nie unter drei Feldspieler fallen — real ist bei drei Schluss,
  // eine weitere Strafe laeuft erst an, wenn der erste zurueckkommt. Bei kleinen
  // Besetzungen (Zweierspiel) greift dieselbe Schranke und verhindert eine leere Seite.
  const HK_STRAFE_MIN_FELD=3;
  // BANDENDUELL. `HK_BANDE_NAH` ist der Abstand zur Bande, ab dem ein loser Puck als
  // Bandenpuck gilt — 46 px sind auf unserem Massstab (4,6 px je Fuss, s. HK_RADIUS_*)
  // genau 10 Fuss, also die Breite, in der ein Spieler den Puck noch gegen die Bande
  // druecken kann. Die Dauer ist bewusst mehr als das Doppelte eines gewoehnlichen
  // Gerangels: ein Bandenzweikampf dauert real mehrere Sekunden, und genau darin liegt
  // sein Wert fuers Spiel — er haelt die Kamera an einer Stelle fest, an der zwei Spieler
  // gegeneinander arbeiten, statt den Puck in einer halben Sekunde weiterzuschieben.
  const HK_BANDE_NAH=46, HK_BANDENDUELL_DAUER=1.3, HK_DUELL_TAUMEL=0.7;
  // Wo die Strafbank steht: ueber der Bande (RINK().o = 44), links und rechts der
  // Mittellinie, je Seite eine. Der Spieler faehrt sichtbar dorthin und wartet.
  function strafbankZiel(u){
    const k=RINK(), zwei=u.side===0?-1:1;
    return {x:MID+zwei*72+(u.id%2?0:20), y:k.o-22};
  }
  // Steht er auf dem Eis? Die eine Frage, die alle Zuteilungen stellen muessen — genau
  // wie `!u.torwart`. Ausserhalb von Hockey ist `strafeBis` immer 0 und die Antwort immer
  // ja, ohne einen zusaetzlichen Wuerfel oder Zweig.
  function aufDemEis(u){ return !(u.strafeBis>fsT); }
  // SICHERHEITSNETZ GEGEN DEN EINGEFRORENEN PUCK. Wer einen freien Puck holt, entscheidet
  // LAUF_ZUM_BALL_RADIUS (260 px): naeher dran, dann laeuft er hin. Liegt der Puck weiter
  // weg als das von JEDEM Spieler, laeuft niemand — und das Spiel steht, bis die Uhr
  // ablaeuft. Gemessen ist das kein theoretischer Fall: ein Anspielpunkt tief in der Zone
  // liess in einem von drei Spielen die Ballwechsel von 87 auf 11 einbrechen, ohne dass
  // eine Zeile Fehler geloggt wurde. Der jeweils naechste Feldspieler jeder Seite holt den
  // Puck deshalb IMMER, egal wie weit er liegt. Bei jedem gewoehnlichen losen Puck ist
  // dieser Spieler ohnehin schon innerhalb des Radius — die Regel aendert dort nichts.
  //
  // NUR HOCKEY, und das ist gemessen und nicht vorsichtshalber: mit der Regel fuer ALLE
  // Feldspiele fiel Basketballs Rangtreue von 0,836/0,804 auf 0,825/0,800 und die Punkte
  // je Spiel von 87,3 auf 87,8. Der Court ist klein genug, dass praktisch immer jemand
  // innerhalb von 260 px steht — die seltenen Faelle, in denen nicht, sind dort ein Teil
  // der eingemessenen Balance. Auf der viermal so langen Eisflaeche ist es ein Fehler.
  // Basketball bekommt dieselbe Absicherung in seiner eigenen Runde, mit eigener Messung.
  //
  // Fuer Hockey ersetzt diese Liste den Radius ganz (s. HK_AUF_PUCK darunter), statt ihn
  // nur zu ergaenzen: der Radius ist auf dem Eis kein sinnvolles Kriterium mehr.
  // ================== HOCKEY: DEFENSIVE WALL BLEIBT HINTEN (Auftrag x Teil 2, PROTOTYP 28.11.) ==================
  // Chris (27.11.): "wenn man eine defensive wall als slot hat sollte der spieler dann nicht eher hinten bleiben decken
  // und versuchen zu tacklen und an den ball zu kommen?" Heute gibt der Slot nur Attribut-Aufschlaege; gelaufen wird wie
  // jeder andere Feldspieler (Angriff: Formationsplatz vor dem GEGNERISCHEN Tor; Abwehr: Manndeckung). PROTOTYP hinter dem
  // Messhebel window.__arena.hockeyWall(true): im Standard AUS, Fingerabdruck unveraendert. Konzept und Messung:
  // docs/design/duelle-nacheinander-hockey2v2-28-11.md Abschnitt 3.
  //   - eigene Scheibe: haelt die eigene Haelfte (Absicherung), seitlich leicht zum Puck versetzt;
  //   - gegnerische Scheibe in der eigenen Haelfte: geht auf den Traeger (Check/Stockcheck ueber die vorhandene
  //     Steal-Logik), sonst steht er im Slot vor dem eigenen Tor zwischen Traeger und Tor;
  //   - freie Scheibe: jagt sie nur in der eigenen Haelfte.
  let HK_WALL_AN=false;
  const HK_WALL={halteTiefe:0.40, slotTiefe:62, angriffZone:0.50, seitZumPuck:0.35, tempoAttacke:1.15};
  function hkWallZiel(u,ballSeite,eigenerKorbX,konter){
    const k=RINK(), laenge=k.r-k.l, rein=eigenerKorbX>MID?-1:1;
    const tiefeVomTor=(p)=>(p.x-eigenerKorbX)*rein; // 0 am eigenen Tor, waechst ins Feld
    const frei=fsLive.ball.frei, traeger=fsLive.ball.traeger;
    const puck=traeger||frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||{x:MID,y:H/2};
    if(frei){
      if(tiefeVomTor(frei)<laenge*HK_WALL.angriffZone&&naechsteZumFreienPuck(u.side,HK_AUF_PUCK).includes(u))return null;
    } else if(konter){
      return null; // Konter: zurueck wie jeder Verteidiger (der bisherige Zweig laeuft ohnehin zum eigenen Tor)
    }
    if(ballSeite===u.side&&!frei){
      return {x:eigenerKorbX+rein*laenge*HK_WALL.halteTiefe,y:H/2+(puck.y-H/2)*HK_WALL.seitZumPuck};
    }
    if(traeger&&traeger.side!==u.side&&tiefeVomTor(traeger)<laenge*HK_WALL.angriffZone){
      return {x:traeger.x,y:traeger.y,tempo:HK_WALL.tempoAttacke};
    }
    const gefahr=traeger&&traeger.side!==u.side?traeger:puck;
    return {x:eigenerKorbX+rein*HK_WALL.slotTiefe,y:H/2+(gefahr.y-H/2)*HK_WALL.seitZumPuck};
  }
  function naechsteZumFreienPuck(seite,wieviele){
    const f=fsLive&&fsLive.ball?fsLive.ball.frei:null;
    if(!f)return [];
    return FSTEAM[seite].filter(u=>!stehtImTor(u)&&aufDemEis(u)&&!u.down)
      .sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,wieviele);
  }
  // WIE VIELE GEHEN AUF DEN PUCK. Im Bild war die Eisflaeche zur Haelfte leer, waehrend
  // sich beide Mannschaften in einem Bullykreis stapelten — sechs Figuren uebereinander.
  // Ursache: LAUF_ZUM_BALL_RADIUS schickt JEDEN Spieler innerhalb von 260 px auf einen
  // freien Puck, und bei rund 70 losen Pucks je Spiel ist fast immer einer in Reichweite.
  // Die Mannschaft verbringt damit mehr Zeit im Rudel als auf ihren Positionen.
  //
  // Im echten Eishockey holen ein bis zwei Spieler den Puck, der Rest haelt seine Position
  // und bietet sich an — genau darauf beruht die Formation ueberhaupt. HK_AUF_PUCK=2 ist
  // die kleinste Zahl, die einen echten Zweikampf zulaesst (einer allein waere ein
  // Selbstbedienungsladen). Der jeweils naechste Spieler ist immer dabei, auch wenn der
  // Puck weiter als LAUF_ZUM_BALL_RADIUS liegt — das ist zugleich das Sicherheitsnetz
  // gegen den eingefrorenen Puck (s. unten).
  const HK_AUF_PUCK=2;
  // Offensivdruck-Rotation (s. zuordneSlots): war bisher ein lokaler Ausdruck im
  // Possession-Wechsel. Strafe und Rueckkehr stellen ebenfalls neu auf und brauchen
  // dieselbe Regel — eine Kopie waere die zweite Stelle, die beim naechsten Anfassen
  // vergessen wird.
  const liegtZurueck=(seite)=>fsPunkte[seite]<fsPunkte[1-seite];
  const feldStaerke=(seite)=>FSTEAM[seite].filter(u=>!stehtImTor(u)&&aufDemEis(u)).length;
  // Strafe verhaengen. Gibt true zurueck, wenn wirklich gepfiffen wurde.
  function verhaengeStrafe(taeter,opfer,grund){
    if(feldStaerke(taeter.side)<=HK_STRAFE_MIN_FELD)return false;
    taeter.strafeBis=fsT+HK_STRAFE_DAUER;
    taeter.strafminuten+=2; taeter.fouls++;
    if(taeter.hatBall){ taeter.hatBall=false; fsLive.ball.traeger=null; }
    taeter.deckt=null;
    // TON (Assets 80->100, TON_KATALOG.hockey.pfiff): genau hier wird "wirklich gepfiffen"
    // (s. Funktionskommentar oben) — reine Praesentation, kein rr()-Aufruf.
    sfx("hockey","pfiff");
    feedEreignis(opfer.side,taeter.n+" muss auf die Strafbank — "+grund+".");
    schwebe({x:0,y:0,txt:"STRAFE!",life:1.2,crit:true,_def:true,_spieler:taeter.id});
    logZug(opfer.side,"strafe",{verteidiger:taeter,spieler:opfer});
    // Der Schiri zeigt die Strafe an (17.11., reine Anzeige: fsSchiri wird nirgends gelesen, das rr() oder Ergebnisse speist).
    schiriPfeift(opfer,taeter,{still:true});
    // Beide Seiten neu aufstellen: die bestrafte Seite hat einen Mann weniger (die
    // Unterzahl-Tabelle in zuordneSlots greift dadurch von selbst), die andere einen
    // Gegenspieler weniger zu decken.
    // Mit liegtZurueck wie beim regulaeren Possession-Wechsel (s. dort), damit die
    // Offensivdruck-Rotation durch eine Strafe nicht stillschweigend zurueckfaellt.
    zuordneSlots(0,liegtZurueck(0)); zuordneSlots(1,liegtZurueck(1)); zuordneDeckung(true);
    return true;
  }
  // ============ ENDPHASE: TORWART RAUS / FUEHRUNGS-RIEGEL (Konzeptreview T1) ============
  // docs/design/hockey-opus-konzeptreview-26-09.md, Abschnitt "T1 — Die Endphase", von Chris
  // woertlich bestaetigt: "Torwart kann in der Endphase rauskommen, wenn es knapp ist". Der
  // Vorschlag im Review nennt drei Bedingungen zusammen: letztes Drittel, Restzeit innerhalb
  // `tEndAnteil` der Spieldauer, Rueckstand 1 oder 2 Tore — s. `FB().endphase`-Kommentar oben.
  //
  // KEIN SIEBTER SPIELER. Ein Hockey-Spieltag stellt sechs Spieler inklusive Torwart
  // (`engine.js` DISZIPLIN_INFO.hockey `size:6`) — es gibt keine Bank fuer einen echten
  // sechsten Feldspieler (H3 aus hockey-opus-review-nhl.md ist deshalb laut Konzeptreview
  // Abschnitt 4 NICHT baubar). Der "sechste Feldspieler" hier ist der Torwart SELBST: er
  // verlaesst das Tor und spielt mit seinen eigenen (vermutlich feldspielschwachen) Werten
  // weiter, ueber genau dieselbe `zuordneSlots`-Zuteilung wie jeder andere Feldspieler.
  //
  // Reine Zustandsablesung, KEIN rr()-Aufruf: liefert die ZURUECKLIEGENDE Seite (0/1) oder
  // null. `FB().endphase` ist der Torwaechter — ohne dieses Feld (jede Disziplin ausser
  // Hockey) verlaesst die Funktion sofort die erste Zeile, ohne FSTEAM/fsPunkte zu lesen.
  function hockeyEndphaseSeite(){
    const cfg=FB().endphase;
    if(!istHockey()||!cfg||!fsLive)return null;
    const L=LIVE();
    if(!L||fsLive.viertel<L.perioden)return null; // nur im LETZTEN Drittel
    const dauer=L.perioden*L.periodenDauer;
    if(fsT<dauer-dauer*cfg.tEndAnteil)return null;
    for(const seite of [0,1]){
      const rueckstand=fsPunkte[1-seite]-fsPunkte[seite];
      if(rueckstand>=cfg.ruckstandMin&&rueckstand<=cfg.ruckstandMax)return seite;
    }
    return null;
  }
  // FUEHRT DEN WECHSEL AUS — nur beim UEBERGANG. Jeden Tick aufgerufen (billig: eine
  // Handvoll Vergleiche in hockeyEndphaseSeite, kein rr()), aendert aber nur etwas, wenn
  // sich die zurueckliegende Seite gegenueber dem vorigen Tick unterscheidet. Ein Torwart
  // faehrt also GENAU EINMAL zur Bank — und, faellt der Rueckstand wieder aus dem 1-2-Tore-
  // Fenster (Ausgleich oder ein weiteres Gegentor ins leere Tor), GENAU EINMAL zurueck.
  function aktualisiereHockeyEndphase(){
    if(!FB().endphase)return;
    const seite=hockeyEndphaseSeite();
    if(seite===fsLive.hockeyEndphase)return;
    if(fsLive.hockeyEndphase!=null){
      const alt=torwartRoh(fsLive.hockeyEndphase);
      if(alt&&alt.imTor===false){
        alt.imTor=true;
        feedEreignis(fsLive.hockeyEndphase,alt.n+" kommt zurück ins Tor.");
      }
    }
    fsLive.hockeyEndphase=seite;
    if(seite!=null){
      const tw=torwartRoh(seite);
      if(tw&&tw.imTor!==false){
        tw.imTor=false;
        // H4 (Bauplan Abschnitt 5): "im Ticker einmal '... nimmt den Torwart raus' als
        // big" -- bisher lief diese Zeile ohne big-Flag, obwohl es laut Bauplan "der
        // dramatischste Moment [ist], den Hockey jetzt hat". Nur das dritte Argument
        // aendert sich (kein neuer Text, kein neuer Zweig).
        feed(seite,"Torwart raus! "+tw.n+" spielt jetzt als sechster Feldspieler.",true,undefined,"torwartRaus");
        schwebe({x:0,y:0,txt:"TORWART RAUS",life:1.6,crit:true,_spieler:tw.id});
      }
    }
    // Beide Seiten neu aufstellen — dieselbe Bauform wie bei einer Strafe (verhaengeStrafe
    // oben): ein echtes, seltenes Ereignis, keine laufende Neuzuteilung wie bei
    // starteViertelpause (dort gemessen schaedlich, s. Kommentar dort — der Unterschied:
    // DORT folgt gleich danach ohnehin ballUebernehmen(), HIER nicht).
    zuordneSlots(0,liegtZurueck(0)); zuordneSlots(1,liegtZurueck(1)); zuordneDeckung(true);
  }
  // OB `u` GERADE IN DER EIGENEN HAELFTE RIEGELN MUSS ("Klaeren an die Bande statt
  // Konter"): nur die FUEHRENDE Seite, nur waehrend die Endphase laeuft, nur mit dem Puck
  // in der EIGENEN Haelfte. In der gegnerischen Haelfte (z.B. nach einem Abpraller oder
  // einem missglueckten Wechsel des Gegners) gilt die Sperre nicht — ein Spieler, der den
  // Puck schon vorne hat, darf weiter aufs (moeglicherweise leere) gegnerische Tor ziehen;
  // das ist die dramatische Pointe der Endphase, kein Bug.
  function hockeyRiegelKlaert(u){
    if(!istHockey()||!FB().endphase||fsLive.hockeyEndphase==null)return false;
    if(u.side!==1-fsLive.hockeyEndphase)return false; // nur die FUEHRENDE Seite
    return u.side===0 ? u.x<MID : u.x>MID; // eigene Haelfte
  }
  // LOSER PUCK ALS WETTLAUF, NICHT ALS STANDPLATZ (Chris woertlich, 02.09.: "Das muss
  // dann auf jeden fall angepasst und gefixt werden das kann nicht nur positionssache
  // sein").
  //
  // ZUERST DER BEFUND, DER DIE VERMUTUNG WIDERLEGT — und er steht hier, weil sonst der
  // naechste dieselbe Runde noch einmal dreht. Die Vermutung war: der Zweikampf um den
  // losen Puck traegt rund 40 % der Impact-Masse und haengt daran, wer im Moment der
  // Aufloesung schon in GREIF_REICHWEITE steht, also an der Aufstellung. Nachgemessen ist
  // das FALSCH (scripts/miss-losen-puck-quelle.mjs, 40 Spiele je Lauf):
  //
  //   Bezug                                       ZWEITCHANCE   SCHUSS_NAH (= Slot)
  //   alter Stand                                    r 0,943        r 0,626
  //   Slot-Reihenfolge komplett UMGEDREHT             r 0,950        r 0,605
  //
  // Der zweite Lauf ist der entscheidende: dort bekommt der SCHLECHTESTE SCHUSS_NAH den
  // Netfront-Slot und der beste die blaue Linie. Waere der lose Puck Positionssache,
  // muesste die Rangliste kippen. Sie kippt nicht — Greenkraut faellt von 17,5 auf 15,0
  // Pucks je Spiel, Draco (13,5 -> 13,6) und Lava Golem (13,0 -> 13,2) bewegen sich gar
  // nicht, und kein einziger Rang tauscht. Der lose Puck haengt praktisch vollstaendig an
  // ZWEITCHANCE.
  //
  // WAS WIRKLICH KLEMMT, ist damit eine Etage tiefer und gehoert ins Rezept, nicht in
  // diese Mechanik: ZWEITCHANCE ist einer der vier ausdruecklich UNKALIBRIERTEN
  // Platzhalter-Sub-Skills (s. battle-mode.rezepte.js, Hockey-Block), traegt aber allein
  // rund 47 % der Impact-Masse. Lava Golem ist nach Eignung der achtbeste Hockeyspieler
  // des Kaders und hat den HOECHSTEN ZWEITCHANCE-Wert — er landet dadurch auf Impact-Rang
  // 3. Solange ein einzelner Sub-Skill fast die halbe Wertung traegt und die Eignung ihn
  // nur mit einem Elftel gewichtet, KANN die Rangtreue nicht stimmen. Das ist Schritt 4
  // des Hockey-Plans (eigenes Sub-Skill-Set), nicht diese Runde.
  //
  // WARUM DIE UMSTELLUNG TROTZDEM BLEIBT. Sie aendert die Zahl nicht (gemessen), aber sie
  // raeumt drei Sachverhalte auf, die vorher schlicht falsch modelliert waren: der
  // Kandidatenkreis ist jetzt, wer den Puck im Laufzeitfenster ERREICHEN kann statt wer
  // zufaellig danebensteht, ein Gestuerzter laeuft nicht mehr mit, und der Torwart
  // startet keinen Wettlauf quer ueber das Eis. Auf ihr setzen die Puck-Zweikaempfe auf.
  //
  // Die Laufzeit rechnet mit derselben Tempoformel wie die Bewegung selbst (s.
  // bewegeSpielerLive: 230 px/s plus 0,70 je LAUFTEMPO-Punkt ueber 50), inklusive
  // Taumel-Bremse nach einem Bodycheck. Wer frueher da ist, behaelt seinen Vorteil — er
  // geht als exponentiell fallendes Gewicht ein, nicht als Ja/Nein.
  //
  // PUCK_LAUF_FENSTER ist bewusst laenger als die Ringphase (0,40-0,55s): auch wer erst
  // kurz nach der Aufloesung ankaeme, ist im Gerangel noch ein Faktor. TAU unter dem
  // Fenster haelt den Ankunftsvorteil scharf — bei 0,45s Laufweg bleiben 28 % Gewicht.
  const PUCK_LAUF_FENSTER=0.70, PUCK_ANKUNFT_TAU=0.35;
  // Torwart-Bewertung, s. feldspielWert. Alle drei PLATZHALTER, gegen die Rangtreue
  // gemessen: HK_TW_REF ist die gemessene Fangquote unserer Liga, HK_TW_BASIS der
  // gemessene Mittelwert der Feldspieler-Impacts, HK_TW_GSAA_K die Spreizung je Tor
  // ueber oder unter dem Durchschnitt.
  // HK_TW_GSAA_K von 3,0 auf 2,0 (Overseer-Fund): GSAA streut je Spiel mit rund 1,8
  // Toren. Mit Gewicht 3 streute der Torwart-Impact damit um 5,4, waehrend Feldspieler um
  // 3,46 streuen — der Torwart wurde in der Einzelspiel-Rangfolge zum lautesten Posten.
  // 3,46/1,8 = 1,9; 2,0 gleicht die Streuung an, ohne den Mittelwert zu verschieben.
  // HK_TW_BASIS ist der GEMESSENE Mittelwert der Feldspieler-Impacts und muss nach JEDER
  // Aenderung der Wertformel nachgezogen werden — sonst faellt der Torwart aus der
  // Rangfolge, ohne dass sich an ihm etwas geaendert haette. Genau das ist beim Einbau von
  // Steals und Schussvolumen passiert: die Feldspieler stiegen von 3,8 auf 8,5, der Torwart
  // blieb bei 3,8 und rutschte von Rang 5 auf Rang 9.
  // HK_TW_BASIS nachgezogen 8,5 -> 7,0: das Gewicht der gewonnenen Pucks ist von 0,5
  // auf 0,2 gefallen (s. feldspielWert), und damit der gemessene Mittelwert der
  // Feldspieler-Impacts von 9,40 auf 6,98. Genau das verlangt der Kommentar unten —
  // wer die Wertformel anfasst, muss diese Zahl nachrechnen, sonst faellt der Torwart
  // aus der Rangfolge, ohne dass sich an ihm etwas geaendert haette.
  //
  // BEIDE NACHGEZOGEN (Mechanik-Angleichungs-Runde, Schritt 6): checks*0,4 ist raus,
  // Vorlagen sind jetzt A1/A2-gewichtet (assists1*2+assists2*1.5 statt assists*2) und die
  // Fangquote ist durch die Passqualitaets-Kette/den Abpraller-in-die-Ecke von 84,4 % auf
  // 90,7 % gestiegen (miss-hockey-korridor.mjs, 24 Spiele, nach der HK_TOR_SKALA-
  // Nachziehung). HK_TW_REF MUSS dieser eigenen Liga folgen — sonst sieht JEDER Torwart
  // im Schnitt besser aus als er ist (GSAA misst gegen einen zu niedrigen Massstab), genau
  // das hob den gemessenen Torwart-Mittelwert auf 11,77 gegen 7,16 bei den Feldspielern.
  // Mit REF=0,907 pendelt sich GSAA im Mittel wieder um 0 ein; HK_TW_BASIS auf den neu
  // gemessenen Feldspieler-Mittelwert gezogen.
  //
  // BEIDE ERNEUT NACHGEZOGEN (Opus-Review docs/design/hockey-opus-review-nhl.md Abschnitt 2,
  // 04.09.): seit der letzten Nachziehung oben sind mehrere Runden durch die Wertformel
  // gelaufen (u.a. K3 — Tore halb als xG gebucht, s. feldspielWert unten — und die
  // Passqualitaets-/Abpraller-Kette), ohne dass HK_TW_REF/HK_TW_BASIS mitgezogen wurden —
  // genau der Fehlerzustand, vor dem der Kommentar oben warnt. Frisch gemessen
  // (scripts/miss-hockey-torwart-konstanten.mjs, 24 Spiele je Kader):
  //   Einzelkader (SQUAD/OPP):      BASIS 7,85   REF 0,891
  //   Kader-Familie (5 echte Paarungen aus data/generated/kaderfamilie-live-save.json,
  //   die fuer die CI-Schranke massgebliche Zahl, gepoolt ueber alle 1200 Feldspieler-
  //   Zeilen bzw. 8426/1245 saves/gegentore): BASIS 9,13   REF 0,871
  // HK_TW_BASIS auf den gepoolten Kader-Familie-Mittelwert gezogen, HK_TW_REF auf die
  // gepoolte Kader-Familie-Fangquote. HK_TW_GSAA_K unveraendert gelassen (das Review hat ihn
  // nicht als Problem benannt und die Streuungsrechnung des Kommentars oben haengt nicht an
  // REF/BASIS). Wirkung gemessen (miss-alle-disziplinen.mjs, kaderfest, n=24): Hockey alle 12
  // Teilnehmer rho je Spiel 0,618 [0,247] -> 0,669 [0,181], Feldspieler-only BIT-IDENTISCH
  // (0,719 [0,182]) — die gesamte Bewegung sitzt nachweislich in den zwei Torwart-Zeilen,
  // kein neuer rr()-Wurf. Basketball/Football/Gewichtheben ebenfalls bit-identisch
  // gegengeprueft. Bericht: docs/design/hockey-torwart-konstanten-nachgezogen.md.
  const HK_TW_REF=0.871, HK_TW_BASIS=9.13, HK_TW_GSAA_K=2.0;

  // ============================== BASKETBALL-PUSTE (22.11.) ==============================
  // Arbeitsliste 21.11., Welle 4: „Basketball: Puste; Maru-Fall ST7 (fast null Beteiligung) pruefen.“ Das Feldspiel-Chassis
  // fuehrt die Puste seit dem Hockey-Bau (FELDSPIEL_ART.hockey.puste: Vorrat aus AUSDAUER, Netto-Modell, Leiste unter den
  // Fuessen); Basketball hatte kein Rezept, sein AUSDAUER-Sub-Skill (stamina 48, spirit 22, torment 18, speed 12) war
  // „mechanisch tot“ (battle-mode.rezepte.js). Hier bekommt er seinen Kanal:
  //   * Vorrat = basis + AUSDAUER x jeAusdauer; Verbrauch je gelaufenem Pixel (`jePx`) UND je Sekunde mit dem Ball (`ballJeSek`:
  //     wer viel den Ball fuehrt, wird muede -- der Stern zuerst); Regeneration `regen` je Sekunde, `pause` = Anteil des
  //     Vorrats, der zwischen den Vierteln zurueckkommt.
  //   * Wirkung: Tempo (`tempoMin`), Rebound-Gerangel (`zweikampfMin`), die Pass-Lotterie (`passMin`: ein erschoepfter
  //     Spieler wird seltener angespielt -- die Ballverteilung flacht ab, der Stern klebt nicht am Ball) und die
  //     Wurfquote (`wurfMin`, nur Faktor auf die Trefferchance, kein Wurf mehr oder weniger).
  //   * Alles ist `pusteMax>0`-gegatet: ohne Rezept (alte Regel) bleibt jede Zeile rechnerisch nicht vorhanden.
  // Rueckweg: OLY_BASKETBALL_PUSTE=alt (Stempel, lib/resolve/basketball-puste.ts), Messhebel `basketballPuste("alt"|obj|null)`.
  // Zahlen KALIBRIERT (docs/design/basketball-puste-22-11.md Abschnitt 3): in Basketball laeuft jeder Spieler fast dauernd (rund 78000 px
  // je Spiel, Stern wie Rollenspieler), `jePx` allein unterscheidet also kaum -- die Streuung kommt aus dem Vorrat (AUSDAUER) und aus der
  // Ballfuehrung. Ziel: tiefster Stand im Mittel um die Haelfte, Stern 45-55 %, ein Fuenftel der Spieler unter 30 %.
  const BB_PUSTE_KONSTANTE={an:true, basis:20, jeAusdauer:1.42, regen:0.34, jePx:0.0028, ballJeSek:1.0, pause:0.28,
    strafbankRegen:1, tempoMin:0.90, wuchtMin:1, zweikampfMin:0.82, passMin:0.70, passBoden:0.5, wurfMin:0.94,
    checkGeben:0, checkNehmen:0, kontrastSkala:40, kontrastGewicht:0.5};
  let BB_PUSTE={...BB_PUSTE_KONSTANTE};
  let BB_PUSTE_EXPLIZIT=false;
  const BB_PUSTE_MUEDE=new WeakSet();
  function bbPusteAn(){
    if(BB_PUSTE_EXPLIZIT)return BB_PUSTE.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketball;
    return f==="alt"?false:BB_PUSTE.an;
  }

  // ===================================================================================
  // BASKETBALL-REGEL "DEFENSE" (28.11., Konzept docs/design/basketball-konzept-28-11.md, Bau und Messung
  // docs/design/basketball-bau-28-11.md). Chris am 27.11.: „defense passiert quasi nix bzw wird nicht getrackt?",
  // „Lune ist n star mit >80 aber ist auch help defense ... defensiv ne menace ... offensiv nicht jeden 3er von
  // sonstwo", „ausdauer soll sich noch bisschen mehr auswirken ... fast break ... anfälliger für TOs".
  //
  // EIN STEMPEL FUER DAS GANZE PAKET (Stufen 1 bis 3 des Konzepts), alles hinter `bbR` (gesetzt je Spiel in
  // bauFeldspiel, null = heutige Regel "puste" Zeichen fuer Zeichen):
  //   B2 xStop      der Decker bekommt bei JEDEM gestoerten Wurf gutgeschrieben, um wie viel er die Trefferchance
  //                 gesenkt hat (Chance-Abzug x Punkte), egal ob der Wurf faellt -- viele leise Gutschriften wie die
  //                 halbe Erwartungs-Buchung der Koerbe. Dazu Offensivfoul gezogen und abgefaelschter Pass.
  //   B3 Rollen     FELDSPIEL_ROLLEN[disziplin][slot]: Fokus, Verhalten, Wurfprofil. Help Defense ist freier
  //                 Verteidiger mit einem eigenen Antizipations-Rezept (gleiche Attribute, kein neues Matrixgewicht),
  //                 Rim Pressure schuetzt den Ring, Perimeter stoert Dreier; Dreier ausserhalb der Rolle nur offen und
  //                 mit Abschlag.
  //   B4 Ballverl.  Steal am Mann staerker, Schrittfehler/Ball im Aus unter Druck, Offensivfoul (Help Defense).
  //   B5 Puste      "ausser Puste" unter 30 %: Ballsicherheit, Deckung und Rueckweg leiden, Konter gegen muede Teams.
  // Rueckweg: Stempel `seasonState.basketballRegel` (lib/resolve/basketball-regel.ts), Schalter OLY_BASKETBALL_REGEL=puste;
  // der Motor liest das Format aus dem Kader-Umschlag (`formatByDisciplineId.basketball`: "alt" = alte Puste-Regel,
  // "neu" = Puste-Regel vom 22.11. ohne Defense, "defense" oder fehlend = diese Regel). Messhebel `basketballRegel()`.
  // ===================================================================================
  const BB_REGEL_KONSTANTE={an:true,
    // B2 -- leise Abwehr-Werte. `xStop` ist das Gewicht der erwarteten verhinderten Punkte im Spielerwert.
    xStop:1.2, xStopRel:0, abgefaelscht:0.04, abfRadius:0.55, offFoulWert:1.5, xAnteil:0.5,
    // B3 -- Rollen. Antizipation (Help Defense): Awareness 40, Spirit 30, Intelligenz 20, Speed 10.
    antiz:{awareness:40,spirit:30,intelligence:20,speed:10},
    hilfeRadiusMul:1.55, hilfeLoesenMul:1.7, hilfeFenster:1.3, hilfeCd:0.9, hilfeK:0.011, hilfeMin:0.10, hilfeMax:0.78,
    hilfeAbwehrMix:0.5, helferK:0.008, hilfePasslinie:1.4, hilfeSteal:true, hilfeRing:true, rollen:true, kontestAntiz:0.3, antizVersatz:12.3,
    ringRadius:46, ringMalus:0.10, ringBlockPlus:0.10,
    perimeterFern:1.15, perimeterSteal:1.15, clutchKontest:0.92,
    dreierOffenPx:44, dreierAbschlag:0.07,
    // B6 -- Wurfquoten (Mittelweg NBA/FIBA), Aufschlag auf die Grundlage der Wurfart.
    lage:{dunk:0, nah:0, mit:0.05, fern:0.02},
    // B4 -- Ballverluste.
    stealSkala:0.30, schrittBasis:0.0055, schrittAufbauK:0.018, schrittDruckPx:40,
    offFoulBasis:0.16, offFoulK:0.006, offFoulRadius:36,
    // B5 -- Puste.
    pusteBasis:34, pusteJeAusdauer:1.1, schwelle:0.30, toMul:1.5, kontestMul:0.80, rueckwegMul:0.85,
    konterJeSek:0.12, druckJeSek:0.15, parkRegenMul:1.7, konterDauer:4.5, konterAusbruchPlus:0.10,
    fastbreakTempo:8
  };
  let BB_REGEL={...BB_REGEL_KONSTANTE,antiz:{...BB_REGEL_KONSTANTE.antiz},lage:{...BB_REGEL_KONSTANTE.lage}};
  let BB_REGEL_EXPLIZIT=false;
  // Die Regel DIESES Spiels (null = heutige Regel). Gesetzt in bauFeldspiel, bevor die Spieler gebaut werden.
  let bbR=null;
  function bbRegelAn(){
    if(!bbPusteAn())return false;  // ohne Puste-Regel (Rueckweg "alt") gibt es auch keine Defense-Regel
    if(BB_REGEL_EXPLIZIT)return BB_REGEL.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketball;
    return (f==="alt"||f==="neu"||f==="puste")?false:BB_REGEL.an;
  }
  // GEMEINSAME ROLLENTABELLE DER FELDSPIELE (docs/design/rollen-wirkung-hockey-28-11.md Abschnitt 4). Gelesen wird
  // heute nur der Basketball-Teil; Hockey steht als Daten daneben (Fokus je Slot), damit der Hockey-Bau dieselbe
  // Tabelle fuellt statt eine zweite zu bauen. `dreier`: "frei" (Schuetze) | "offen" (nur offen oder gegen die Uhr);
  // `abschlag`: Dreier ausserhalb des Rollenprofils mit Quotenabschlag.
  const FELDSPIEL_ROLLEN={
    basketball:{
      floorgeneral:{fokus:"aufbau",   dreier:"frei",  primaer:"AUFBAU",       neben:"TECHNIK"},
      rimpressure: {fokus:"abwehr",   dreier:"offen", abschlag:true, ring:true, primaer:"ABWEHR+ZWEITCHANCE", neben:"SCHUSS_NAH"},
      perimeter:   {fokus:"abschluss",dreier:"frei",  eng:true,  primaer:"ABWEHR", neben:"LAUFTEMPO"},
      helpdefense: {fokus:"abwehr",   dreier:"offen", abschlag:true, hilfe:true, primaer:"ANTIZIPATION", neben:"ABWEHR"},
      clutchshot:  {fokus:"abschluss",dreier:"frei",  sparen:true, primaer:"SCHUSS_FERN", neben:"ABSCHLUSS"},
      fastbreak:   {fokus:"abschluss",dreier:"offen", konter:true, primaer:"LAUFTEMPO", neben:"AUFBAU"}
    },
    // HOCKEY-ROLLEN (28.11., docs/design/hockey-rollen-bau-28-11.md): gelesen ueber hkRolle() nur mit der Regel "rollen".
    // `marke`: Rollen-Zeichen an der Figur und im Boxscore (O = Scorer, P = Playmaker, D = Defensive, T = Torwart).
    // Der Slot "transition" heisst im Motor so (SLOTS_JE_DISC.hockey), nicht "transitionrunner".
    hockey:{
      slotfinisher:{fokus:"abschluss",marke:"O",primaer:"ABSCHLUSS+SCHUSS_NAH",neben:"SCHUSS_FERN"},
      powerforward:{fokus:"abschluss",marke:"O",primaer:"SCHUSS_NAH+ZWEITCHANCE",neben:"ABSCHLUSS"},
      playmaker:{fokus:"aufbau",marke:"P",primaer:"AUFBAU",neben:"TECHNIK"},
      transition:{fokus:"aufbau",marke:"P",primaer:"LAUFTEMPO+AUFBAU",neben:"AUSDAUER"},
      defensivewall:{fokus:"abwehr",marke:"D",primaer:"KOERPER",neben:"ABWEHR"},
      goaltender:{fokus:"tor",marke:"T",primaer:"PARADE",neben:"EIGNUNG"}
    }
  };
  const bbRolle=(u)=>(bbR&&bbR.rollen!==false&&u&&u.slotId&&FELDSPIEL_ROLLEN.basketball[u.slotId])||null;
  // ZAEHLER OHNE SPIELERFELD (Fingerabdruck: ein neues Feld am Spielerobjekt landet im Protokoll). Je Spieler die
  // Defense-Summen, je Ereignis (Objekt in fsZuege) die Zusatzangaben fuer den Boxscore -- die Anzeige liest die
  // Ereignisse bis fsZeiger (gezeigt = gebucht, auch beim Vor- und Zurueckspulen).
  let BB_DEF=new WeakMap(), BB_EVT=new WeakMap(), BB_TEAM=null;
  const bbDef=(u)=>{ let d=BB_DEF.get(u); if(!d){ d={xstop:0,offFoulGez:0,abgefaelscht:0,antiz:0,xsteal:0,xblock:0,xto:0}; BB_DEF.set(u,d); } return d; };
  const bbMuede=(u)=>!!(bbR&&u&&u.pusteMax>0&&u.puste/u.pusteMax<bbR.schwelle);
  // Wirksame Abwehr einer Rolle: die Help Defense liest im Hilfe-Einsatz ihre Antizipation (Primaerweg) neben ABWEHR.
  const bbAbwehrHilfe=(v)=>{ const r=bbRolle(v); if(!r||!r.hilfe)return v.ABWEHR; const a=bbDef(v).antiz||v.ABWEHR;
    return (1-bbR.hilfeAbwehrMix)*v.ABWEHR+bbR.hilfeAbwehrMix*a; };
  // Der Stoer-Kontext des naechsten Wurfs (entscheideBallaktion -> wirf -> Flug). Einmal gelesen, dann geleert.
  let bbWurfKtx=null;
  // Wurfquote nach Wurfart (B6) und Abschlag fuer den Dreier ausserhalb des Rollenprofils (B3). Ohne Regel 0.
  function bbLageZusatz(u,tier){
    if(!bbR||!tier)return 0;
    let z=bbR.lage[tier]||0;
    const r=bbRolle(u);
    if(r&&r.abschlag&&tier==="fern")z-=bbR.dreierAbschlag;
    return z;
  }
  // Ein Ballverlust, nach dem der Gegner per Einwurf angreift (kein Konter): Schrittfehler/Ball im Aus.
  function bbEigenerFehler(u,decker){
    u.verluste++;
    u.hatBall=false; fsLive.ball.traeger=null; u.frischerPassVon=null;
    const art=(decker&&dist(u,decker)<BEDRAENGT_RADIUS)?"schritt":"aus";
    const evt=logZug(u.side,"turnover",{spieler:u});
    BB_EVT.set(evt,{toArt:art});
    feed(u.side,u.n+(art==="schritt"?" macht unter Druck einen Schrittfehler — Ballverlust.":" tritt ins Aus — Ballverlust.")
      +(bbMuede(u)?" (außer Puste)":""));
    if(!stumm)schwebe({x:0,y:0,txt:art==="schritt"?"SCHRITTE!":"AUS!",life:1.0,crit:true,_spieler:u.id});
    naechsterAngriff(1-u.side);
  }
  // OFFENSIVFOUL (B4, Markenzeichen der Help Defense): ein Helfer steht am Zug zum Korb vor dem Ballfuehrer
  // (naeher am Korb, innerhalb `offFoulRadius`). Chance aus Antizipation gegen TECHNIK des Angreifers.
  function bbOffensivfoul(u,decker){
    const korb={x:korbXVon(u.side),y:H/2}, dU=dist(u,korb);
    let helfer=null;
    for(const v of FSTEAM[1-u.side]){
      const r=bbRolle(v);
      if(!r||!r.hilfe||v===decker)continue;
      if(dist(u,v)<bbR.offFoulRadius&&dist(v,korb)<dU&&(!helfer||bbDef(v).antiz>bbDef(helfer).antiz))helfer=v;
    }
    if(!helfer)return false;
    const p=Math.max(0.03,Math.min(0.40,bbR.offFoulBasis+((bbDef(helfer).antiz||helfer.ABWEHR)-u.TECHNIK)*bbR.offFoulK))
      *(bbMuede(u)?bbR.toMul:1);
    bbDef(u).xto+=p;  // Erwartungs-Buchung (B2), kein rr()
    if(rr()>=p)return false;
    u.verluste++; u.fouls++; bbDef(helfer).offFoulGez++;
    u.hatBall=false; fsLive.ball.traeger=null; u.frischerPassVon=null;
    helfer.lunge=0.4;
    const evt=logZug(helfer.side,"turnover",{spieler:u});
    BB_EVT.set(evt,{toArt:"offensivfoul",gezogen:helfer});
    feed(helfer.side,helfer.n+" steht und zieht das Offensivfoul von "+u.n+"!",true,undefined,"offensivfoul");
    if(!stumm)schwebe({x:0,y:0,txt:"OFFENSIVFOUL!",life:1.3,crit:true,_def:true,_spieler:helfer.id});
    schiriPfeift(u,helfer);
    naechsterAngriff(helfer.side);
    return true;
  }
  // Der Chance-Abzug eines Wurfs durch die Stoerer (ohne Stoerung minus mit), optional NETTO gegen einen Liga-Mittel-
  // Verteidiger am selben Abstand (`xStopRel` = Anteil, der abgezogen wird): dann zaehlt vor allem, WIE GUT einer stoert,
  // und weniger, wie oft sein Mann wirft. Rein rechnerisch, kein rr().
  function bbAbzugNetto(k,lage,skillTeil,tier){
    const ohne=steilerMake(lage+k.make,skillTeil,tier), mit=steilerMake(lage,skillTeil,tier);
    const abzug=Math.max(0,ohne-mit);
    const lam=bbR.xStopRel||0;
    if(!(lam>0))return abzug;
    const mittel=Math.max(0,ohne-steilerMake(lage+k.make-k.makeMittel,skillTeil,tier));
    return abzug-lam*mittel;
  }
  // Ein Wurf ist aufgeloest (Treffer, Fehlwurf, Block): Stoerung fuer den Boxscore am Ereignis festhalten und, mit der
  // Regel, die xStop-Gutschrift verbuchen (Chance-Abzug x Punkte, nach Stoer-Anteil verteilt).
  function bbWurfBuchen(flug,evt,treffer){
    if(feldspielDisc!=="basketball"||!evt||!flug)return;
    const info={fern:!!flug.fern,tier:flug.tier||null,offen:!(flug.deckerAbstandBeiWurf!=null&&flug.deckerAbstandBeiWurf<BEDRAENGT_RADIUS)&&!flug.gedoppeltBeiWurf,treffer:!!treffer,primaer:flug.blockKandidat||null,xs:null,
      konterMuede:!!flug.bbKonterMuede};
    const x=flug.bbX;
    if(bbR&&x&&x.make>0&&x.abzug!==0){
      info.xs=[];
      let bester=null, besterW=0;
      for(const [wer,teil] of [[x.decker,x.teilDecker],[x.helfer,x.teilHelfer],[x.ring,x.teilRing]]){
        if(!wer||!(teil>0))continue;
        const w=x.abzug*flug.punkte*teil/x.make;
        bbDef(wer).xstop+=w; info.xs.push([wer,w]);
        if(teil>besterW){ bester=wer; besterW=teil; }
      }
      if(bester)info.primaer=bester;  // Regel "defense": der Hauptstoerer (groesster Anteil) bekommt Stop und Gegner-FG%
    }
    BB_EVT.set(evt,info);
  }
  // DIE DEFENSE-ZAHLEN DES BOXSCORES, aus den Ereignissen bis fsZeiger (spoilerfrei, gezeigt = gebucht).
  function bbDefBisher(){
    const neuT=()=>({fb:0,nachTo:0,konterMuede:0,to:0,toArt:{},gest:0,stops:0,p3V:0,p3T:0,oreb:0,dreb:0,tierV:{},tierT:{},p3OffenV:0,p3OffenT:0,p3GestV:0,p3GestT:0});
    const sp=new Map(), team=[neuT(),neuT()];
    const s=(u)=>{ if(!sp.has(u.id))sp.set(u.id,{gest:0,stops:0,dfgV:0,dfgT:0,oreb:0,dreb:0,p3V:0,p3T:0,offFoulGez:0,xstop:0});
      return sp.get(u.id); };
    let ausTo=-1;  // die Seite, die gerade einen Ballbesitz nach gegnerischem Ballverlust spielt
    for(const e of fsZuege.slice(0,fsZeiger)){
      const info=BB_EVT.get(e)||null;
      if(e.art==="treffer"&&!e.freiwurf){
        if(e.imFastbreakBeiWurf)team[e.seite].fb+=e.punkte;
        if(info&&info.konterMuede)team[e.seite].konterMuede+=e.punkte;
        if(ausTo===e.seite)team[e.seite].nachTo+=e.punkte;
        ausTo=-1;
      } else if(e.art==="treffer"&&e.freiwurf&&ausTo===e.seite)team[e.seite].nachTo+=e.punkte;
      if(e.art==="rebound"){
        const r=e.rebounder||e.spieler;
        if(e.offensiv){ s(r).oreb++; team[r.side].oreb++; }
        else { s(r).dreb++; team[r.side].dreb++; if(ausTo!==r.side)ausTo=-1; }
      }
      if(e.art==="steal"||e.art==="turnover"){
        const verlierer=e.spieler; team[verlierer.side].to++;
        const art=(info&&info.toArt)||(e.art==="steal"?"abgefangen":"fehlpass");
        team[verlierer.side].toArt[art]=(team[verlierer.side].toArt[art]||0)+1;
        if(info&&info.gezogen)s(info.gezogen).offFoulGez++;
        ausTo=1-verlierer.side;
      }
      if(info&&(e.art==="treffer"||e.art==="fehlwurf"||e.art==="block")&&e.spieler){
        const seite=e.spieler.side;
        if(info.fern){ s(e.spieler).p3V++; team[seite].p3V++; if(info.treffer){ s(e.spieler).p3T++; team[seite].p3T++; }
          const k=info.offen?"p3Offen":"p3Gest"; team[seite][k+"V"]++; if(info.treffer)team[seite][k+"T"]++; }
        const ti=info.tier||"?"; team[seite].tierV[ti]=(team[seite].tierV[ti]||0)+1; if(info.treffer)team[seite].tierT[ti]=(team[seite].tierT[ti]||0)+1;
        if(info.primaer){
          const d=s(info.primaer); d.gest++; d.dfgV++; team[info.primaer.side].gest++;
          if(info.treffer)d.dfgT++; else { d.stops++; team[info.primaer.side].stops++; }
        }
        if(info.xs)for(const [wer,w] of info.xs)s(wer).xstop+=w;
      }
    }
    return {spieler:sp,team};
  }
  // Wirksame Deckungsstaerke am Mann (B2/B3): Athletik (ABWEHR) plus Antizipation (`kontestAntiz` Anteil) -- Deckung liest
  // damit auch Awareness/Spirit/Intelligenz, die Attribute, die heute unter ihrem Matrixgewicht liegen.
  const bbDeckAbwehr=(v)=>{ const a=bbDef(v).antiz; return a?(1-bbR.kontestAntiz)*v.ABWEHR+bbR.kontestAntiz*(a-bbR.antizVersatz):v.ABWEHR; };
  const BB_TO_WORT={abgefangen:"abgefangen",amMann:"am Mann",fehlpass:"Fehlpass",schritt:"Schritte",aus:"Aus",offensivfoul:"Offensivfoul"};
  function bbNeuesSpiel(){
    bbR=(feldspielDisc==="basketball"&&bbRegelAn())?BB_REGEL:null;
    BB_DEF=new WeakMap(); BB_EVT=new WeakMap();
    BB_TEAM={konterPkt:[0,0], nachToPkt:[0,0], toArt:[{},{}], letzterTo:[-99,-99], konter:[0,0]};
  }
  // TORWART-REGEL (22.11., docs/design/hockey-torwart-22-11.md): zwei Aenderungen an dem, was ein Torwart halten
  // kann, beide nur ueber Attribute, die die Matrix schon gewichtet.
  //   gueteEig   Nebenweg ueber die Eignung. PARADE (awareness/will/determination/health/dexterity) hat auf der
  //              Kader-Familie praktisch keinen Bezug zur Hockey-Eignung (Korrelation -0,05): ein Torwart mit
  //              Power 80 und Gesundheit 80 war laut Matrix ein Top-Mann und hielt trotzdem Durchschnitt. Seine
  //              Parade-Guete ist jetzt ein Mix aus PARADE (Primaerweg) und der auf die PARADE-Skala gelegten
  //              Eignung `eig` (gueteMitte/eigMitte/eigSteil rechnen die Eignungsskala auf die PARADE-Skala um).
  //   dauer*     Puste unter Dauerfeuer: jeder Schuss, der den Torwart erreicht, kostet `dauerKosten` Puste
  //              (der vorhandene Puste-Vorrat aus AUSDAUER, HUD-Leiste unter den Fuessen), die Erholung laeuft
  //              ueber die bestehende Regeneration; die Guete sinkt um `dauerMax` bei leerer Puste.
  // `an:false` ist das alte Verhalten Zeichen fuer Zeichen (PARADE pur, kein Puste-Abzug).
  // Rueckweg im Spiel: OLY_HOCKEY_TORWART=alt (Stempel, s. lib/resolve/hockey-torwart.ts).
  const HK_TW_REGEL_KONSTANTE={an:true, gueteEig:0.6, gueteMitte:65, eigMitte:56, eigSteil:0.6, dauerKosten:4, dauerMax:12, xgAnteil:0.5, skalaMul:0.92, steil:0.022, f0:0.73, fMin:0.40, fMax:1.15, ref:0.866, basis:9.23};
  let HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE};
  // Ist die neue Regel fuer DIESES Spiel an? Ausdruecklich gesetzt (Messhebel `hockeyTorwart()`) gilt das; sonst das gebuchte
  // Format des Spieltags aus dem Kader-Umschlag (`formatByDisciplineId.hockey`, lib/resolve/hockey-torwart.ts) -- ein mit der
  // alten Regel gebuchter Spieltag bleibt in der Wiedergabe "alt" (gezeigt = gebucht).
  // Summe der tatsaechlichen Torwahrscheinlichkeiten je Torwart (WeakMap statt Feld am Spieler: ein neues Feld am Spielerobjekt
  // landet im Protokoll und verschoebe den Wertungs-Fingerabdruck auch bei unveraendertem Spielverlauf).
  const HK_XG_AKT=new WeakMap();
  const HK_TW_MUEDE=new WeakSet();
  let HK_TW_EXPLIZIT=false;
  function hkTwAn(){
    if(HK_TW_EXPLIZIT)return HK_TW_REGEL.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.hockey;
    return f==="alt"?false:HK_TW_REGEL.an;
  }
  function torwartGuete(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn())return tw.PARADE;
    let g=tw.PARADE;
    if(R.gueteEig>0){
      // HOCKEY KUERZER (05.12.): mit `hkK.twGueteEig` liest der Nebenweg dieselbe Eignung wie die stetige Torwart-Basis (HK_TW_EIG).
      const eg=hkK&&hkK.twGueteEig?HK_TW_EIG.get(tw):null;
      const e=Math.max(20,Math.min(95,R.gueteMitte+((eg!=null?eg:(tw.eig||0))-R.eigMitte)*R.eigSteil));
      g=(1-R.gueteEig)*g+R.gueteEig*e;
    }
    if(R.dauerMax>0&&tw.pusteMax>0)g-=R.dauerMax*(1-pusteAnteil(tw));
    return g;
  }
  // Der Faktor auf die Torwahrscheinlichkeit eines Schusses, der den Torwart erreicht. Alt: PARADE 20 -> 1,00, PARADE 95 -> 0,55
  // (Steigung 0,006 je Punkt). Neu: dieselbe Mitte (Guete 65 -> f0 0,73), aber steilere Steigung, sodass der Unterschied zwischen
  // einem guten und einem schwachen Torwart gegen das Schussrauschen eines Spiels sichtbar wird.
  function torwartFaktor(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn())return 1-Math.max(0,Math.min(0.45,(tw.PARADE-20)*0.0060));
    return Math.max(R.fMin,Math.min(R.fMax,R.f0-(torwartGuete(tw)-R.gueteMitte)*R.steil));
  }
  // Nachziehung der Torzahl: HK_TOR_SKALA haelt die Torzahl, und die neue Torwart-Regel (Dauerfeuer, steilere Guete) verschiebt die
  // mittlere Fangquote leicht; `skalaMul` zieht sie auf dieselbe Torzahl zurueck. Alt: 1.
  function torSkalaMul(){ return hkTwAn()?HK_TW_REGEL.skalaMul:1; }
  function torwartSchussBelastung(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn()||!(R.dauerKosten>0)||!(tw.pusteMax>0))return;
    tw.puste=Math.max(0,tw.puste-R.dauerKosten);
    if(tw.puste<tw.pusteMin)tw.pusteMin=tw.puste;
    // Ticker-Hinweis (nur Anzeige, kein rr()): einmal, wenn die Puste unter 30 % faellt; erst nach der Erholung ueber 60 % wieder.
    const anteil=pusteAnteil(tw);
    if(anteil<0.3&&!HK_TW_MUEDE.has(tw)){ HK_TW_MUEDE.add(tw); feed(tw.side,tw.n+" steht unter Dauerfeuer — die Puste geht aus."); }
    else if(anteil>0.6)HK_TW_MUEDE.delete(tw);
  }

  // ===================================================================================
  // HOCKEY-ROLLEN (28.11., Konzept docs/design/rollen-wirkung-hockey-28-11.md, Bau und Messung
  // docs/design/hockey-rollen-bau-28-11.md). Chris am 28.11.: „ab 3 spielern pro team soll es ja eh einen torwart geben ...
  // aber bei 2 spielern müsste es ja einen offensiven und einen defensiven geben und spieler sollen sich immer ihrer rollen
  // entsprechend verhalten wie beim basketball mit help defense etc ... wenn ich nen >80er spieler habe ob ich den als scorer
  // playmaker oder defensive menace einsetze muss sich ja auswirken“; danach: „bau das, alles mit deinen Empfehlungen“.
  //
  // EIN STEMPEL FUER DAS PAKET (seasonState.hockeyRollen, lib/resolve/hockey-rollen.ts), alles hinter `hkR` (gesetzt je Spiel
  // in bauFeldspiel; null = Regel vom 22.11. Zeichen fuer Zeichen, keine neuen rr()-Aufrufe, keine neuen Felder am Spieler):
  //   Stufe 1 WERTUNG   xGV -- verhinderte erwartete Tore: bei JEDEM Schuss bekommt der Verteidiger gutgeschrieben, um wie
  //                     viel er die Torchance gesenkt hat (Stoerung am Mann, Doppeln, Schusslinie, Block-Chance), egal ob der
  //                     Schuss faellt (Gegenstueck zum xStop im Basketball, dieselbe leise Bauform wie K3). Vorlagen halb als
  //                     ERWARTETE Vorlage (xG des Folgeschusses), Steals und Blocks halb als Erwartung, Check mit Puckgewinn.
  //   Stufe 2 VERHALTEN Rollen ueber FELDSPIEL_ROLLEN.hockey: Defensive bleibt zwischen Puck und eigenem Tor (torseitig am
  //                     Mann, in der Schusslinie), hilft am Puckfuehrer vor dem eigenen Tor (Help Defense), geht mit eigener
  //                     Scheibe nur bis an die blaue Linie (2 gegen 2: haelt die eigene Haelfte), schiesst nur frei; Scorer
  //                     steht vorn und schiesst frueh; Playmaker sucht den Pass, Anspiele gehen eher zum Scorer.
  //   Stufe 3 FELDGROESSEN Torwart ab 3 je Seite (bestimmeTorwaerter, unveraendert); 2 gegen 2 genau ein Offensiver und ein
  //                     Defensiver (gesetzter Slot, sonst die hoehere Abwehr-Guete).
  // Primaer-/Nebenweg (CLAUDE.md „mehrere Wege zum Erfolg“): die Defensive liest KOERPER (Health/Power/Torment -- die zwei
  // schwersten Matrix-Attribute) als Primaerweg fuer Block, Schusslinie und Check, ABWEHR (Speed/Health/Will) als Nebenweg.
  // Kein neues Matrixgewicht: KOERPER ist ein zweites Rezept auf denselben Attributen (wie die Antizipation im Basketball).
  // Rueckweg: OLY_HOCKEY_ROLLEN=alt (neue Saisons), Notbremse alt-sofort; der Motor liest das Format aus dem Kader-Umschlag
  // (`formatByDisciplineId.hockey`: "alt" = alte Torwart-Regel, "neu" = Torwart-Regel ohne Rollen, "rollen" oder fehlend =
  // diese Regel). Messhebel `hockeyRollen()`.
  // ===================================================================================
  const HK_ROLLEN_KONSTANTE={an:true,
    // Stufe 1 -- Wertung (gemessen, docs/design/hockey-rollen-bau-28-11.md Abschnitt 2). `xgv`: Gewicht eines verhinderten
    // erwarteten Tors im Spielerwert. Erwartungs-Buchung GANZ (Anteil 1): Vorlagen als erwartete Vorlage, Steals und Blocks als
    // Chance je Versuch; Check (mit Puckgewinn) als Chance je Zweikampf, Gewicht `checkWert`. Jeder dieser Schritte senkt das
    // Muenzwurf-Rauschen eines Spiels (dieselbe Bauform wie K3 bei den Toren) und hob die Rangtreue je Spiel messbar.
    xgv:8, xgvLeer:2.5, xaAnteil:1, xStealAnteil:1, blockXAnteil:1, checkWert:1.0,
    koerper:{health:50,power:35,torment:15}, koerperMix:0.5, koerperVersatz:0,
    // Schusslinie: ein Verteidiger nahe der Linie Schuetze-Tor (und davor) senkt die Torchance und wird Block-Kandidat.
    linieBreite:20, linieMalus:0.12, linieBlockMul:0.8, linieAbwehrK:0.01,
    // Stufe 2 -- Verhalten (rollen:false = nur Stufe 1, dBewegung/slotRolle einzeln abschaltbar -- fuer die Messung).
    rollen:true, dBewegung:true, slotRolle:true,
    // Defensive: Point (mit Torwart) bzw. hoher Slot 130 px vor dem gegnerischen Tor (2 gegen 2, sie ist auch zweiter Angreifer),
    // nie vor der Scheibe (mindestens `dNachlauf` dahinter), torseitig am Mann (30 % des Wegs zum eigenen Tor), Help Defense im
    // Radius 200 px vor dem eigenen Tor; schiesst nur frei (Abstand zum Decker ueber `dOffenPx`), sonst Schwelle +`dSchwelle` und
    // Pass-Neigung +`dPass`. 2 gegen 2 (`...2`): ohne Torwart-Rueckhalt ist sie zugleich zweiter Angreifer und schiesst eher.
    // `xgvLeer`: ohne Torwart zaehlen verhinderte Tore 2,5-fach (letzter Mann vor dem leeren Tor) -- damit haelt die Defensive
    // im 2 gegen 2 die Rollen-Paritaet (gemessen, Abschnitt 3 der Bau-Doku).
    dPointRadius:300, dHalteTiefe:0.40, dSlotTiefe:70, dZone:0.45, dSeitZumPuck:0.35, dTempo:1.15,
    dSagAnteil:0.30, dHilfeRadius:200, dPoint2:130, dNachlauf:30, dSchwelle:0.12, dPass:0.25, dSchwelle2:-0.08, dPass2:0, dOffenPx:60,
    // Scorer schiesst frueher, Playmaker passt oefter. Anspiel-Gewicht je Rolle (passRolle) neutral: eine Bevorzugung des Scorers
    // kostete Rangtreue (gemessen) -- die Rolle wirkt ueber das eigene Verhalten, nicht ueber das der Mitspieler.
    sSchwelle:0.06, pPass:0.12, passRolle:{abschluss:1,aufbau:1,abwehr:1},
    // Torwart: Basis je Feldspielerzahl (der Feldspieler-Wert waechst mit weniger Koepfen; s. HK_TW_REF-Kommentar), aus der
    // Regression Feldspieler-Wert gegen Eignung an der mittleren Torwart-Eignung gemessen. Gegentore ganz als Erwartung.
    // 3 je Seite (zwei Feldspieler) 21 -> 30 in der Pp-Runde 29.11.: die flachere Defensive hebt dort den Feldspieler-Mittelwert
    // (20 -> 23); neu regressiert, rho 3 je Seite 0,702 (21) / 0,778 (27) / 0,804 (30), n=96.
    twBasis:9.23, twBasisJe:{2:30,3:17.5,4:12.5,5:10}, twXgAnteil:1,
    // Pp-Runde 29.11. (Bau-Doku Abschnitt 4): die Defensive je Feldspielerzahl (nur mit Torwart). Mit zwei oder drei
    // Feldspielern (3 bzw. 4 gegen 4) steht sie flacher (Point 125 bzw. 150 px statt 300) und schiesst eher -- sie fehlte dort
    // vorn (Rollen-Paritaet 3 je Seite -25,9 %, 4 je Seite -12,7 %); mit vier 200, mit fuenf (6 gegen 6) 240 px. Gemessen n=96:
    // 3 je Seite rho 0,742 -> 0,767 (Paritaet -8,3 %; 100 px: -5,4 % aber rho 0,724), 4 je Seite 0,72 -> 0,81, 6 je Seite 0,77.
    dJe:{2:{dSchwelle:-0.05,dPass:0,dPointRadius:125},3:{dSchwelle:-0.05,dPass:0,dPointRadius:150},4:{dPointRadius:200},5:{dPointRadius:240}},
    // REZEPT DER REGEL (Pp-Runde 29.11.): vier Teilwerte anders gemischt als unter der Regel vom 22.11. (battle-mode.rezepte.js
    // bleibt fuer "alt"/"neu" bit-gleich). Die Rollen-Regel bucht Abwehr (xGV, Check, Steal), Vorlagen und Torwart-Gegentore
    // als Erwartung und verschob damit das Gewicht zu awareness/dexterity/will (ABWEHR will 24, TECHNIK awareness 39/dexterity
    // 25, PARADE awareness 30) und weg von stamina/speed/power: Pp gepoolt 34,2/44,9. Gemischt wird nur innerhalb der Hockey-
    // Matrix (kein neues Attribut, Matrix unangetastet): weniger will/awareness/dexterity, mehr stamina/speed; power aus
    // TECHNIK/AUFBAU heraus (ein erster Kandidat mit mehr power schoss power auf +7). Sondiert mit
    // scripts/sondiere-hockey-subskill-einfluss.mjs (Teilwert-Einfluss) und je zwei Stroemen n=24, abgenommen gepoolt n=3x48.
    // Stufen (Bau-Doku Abschnitt 4): C2 (awareness/dexterity/determination ganz heraus) traf Pool 1 mit 15,9, ueberkorrigierte aber
    // Pool 2 (26,5: health +5,6, awareness -4,6); C5 (halb zurueck) schoss ueber (health +13, awareness +7) -- die Messung reagiert
    // rund dreimal so stark wie das lineare Teilwert-Modell. Dies ist C6, ein Drittel des Wegs von C2 zu C5.
    rezept:{
      TECHNIK:{awareness:33,determination:28,dexterity:17,speed:11,stamina:11},
      PARADE:{health:45,awareness:28,dexterity:8,will:5,speed:5,stamina:9},
      ABWEHR:{speed:28,health:20,will:10,determination:8,power:10,torment:10,stamina:14},
      AUFBAU:{spirit:30,stamina:28,speed:24,health:12,awareness:6}
    }
  };
  const hkRollenKopie=(r)=>({...r,koerper:{...r.koerper},passRolle:{...r.passRolle},twBasisJe:{...r.twBasisJe},rezept:JSON.parse(JSON.stringify(r.rezept||{})),dJe:JSON.parse(JSON.stringify(r.dJe||{}))});
  let HK_ROLLEN=hkRollenKopie(HK_ROLLEN_KONSTANTE);
  // HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): das Paket der Spielzeit-Regel "kurz" fuer das Hockey-Feldspiel
  // (`SPIELZEIT_KONSTANTE.kurz.hk`), je Spiel in bauFeldspiel gesetzt; null = alte Spielzeit, Rollen-alt, Torwart-alt, Shootout.
  let hkK=null;
  // Eignung je Spieler fuer die stetige Torwart-Basis (`hkK.twEig`), je Spiel neu (hkNeuesSpiel).
  let HK_TW_EIG=new WeakMap();
  // ZWEIKAMPF-SCHAERFE: die Teilwerte des Spiels um `mitte` gespreizt (Faktor `schaerfe`, weich begrenzt ueber `knie`), ausser `ohne`.
  function hkSchaerfen(R2){
    const f=hkK.schaerfe, m=hkK.mitte, kn=hkK.knie||0, ohne=hkK.ohne||[], nur=hkK.nur||null;
    for(const k in R2){
      if(ohne.indexOf(k)>=0||(nur&&nur.indexOf(k)<0)||typeof R2[k]!=="number")continue;
      const d=R2[k]-m;
      const v=kn>0?m+kn*Math.tanh(f*d/kn):m+f*d;
      R2[k]=Math.max(hkK.unten!=null?hkK.unten:1,Math.min(hkK.oben!=null?hkK.oben:99,Math.round(v)));
    }
  }
  let HK_ROLLEN_EXPLIZIT=false;
  // Die Regel DIESES Spiels (null = Regel vom 22.11.). Gesetzt in bauFeldspiel, bevor die Spieler gebaut werden.
  let hkR=null;
  function hkRollenAn(){
    if(!hkTwAn())return false;  // ohne Torwart-Regel (Rueckweg "alt") gibt es auch keine Rollen-Regel
    if(HK_ROLLEN_EXPLIZIT)return HK_ROLLEN.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.hockey;
    return (f==="alt"||f==="neu")?false:HK_ROLLEN.an;
  }
  // ZAEHLER OHNE SPIELERFELD (Fingerabdruck): Abwehr-/Aufbau-Summen je Spieler, Rolle je Spieler.
  let HK_DEF=new WeakMap(), HK_ROLLE=new WeakMap();
  const hkDef=(u)=>{ let d=HK_DEF.get(u); if(!d){ d={xgv:0,xa1:0,xa2:0,xsteal:0,xblock:0,xcheck:0,koerper:0,gest:0,linie:0}; HK_DEF.set(u,d); } return d; };
  // Die ROLLE eines Spielers (Eintrag aus FELDSPIEL_ROLLEN.hockey) -- auch fuer die Anzeige; das Verhalten liest hkRolle().
  const hkRolleRoh=(u)=>(hkR&&u&&!u.torwart&&HK_ROLLE.get(u))||null;
  const hkRolle=(u)=>(hkR&&hkR.rollen!==false&&hkRolleRoh(u))||null;
  const hkIstD=(u)=>{ const r=hkRolle(u); return !!(r&&r.fokus==="abwehr"); };
  // Abwehr-Guete: ABWEHR (Nebenweg) und KOERPER (Primaerweg) gemischt -- entscheidet im 2 gegen 2, wer defensiv spielt, und
  // ist die Abwehr-Staerke der Defensive bei Block, Schusslinie und Check.
  const hkAbwehrGuete=(u)=>{ const k=(HK_DEF.get(u)||{}).koerper; if(!hkR||!k)return u.ABWEHR;
    return (1-hkR.koerperMix)*u.ABWEHR+hkR.koerperMix*(k-hkR.koerperVersatz); };
  const hkAbwehrWert=(v)=>hkIstD(v)?hkAbwehrGuete(v):v.ABWEHR;
  // Eine Verhaltens-Konstante der Defensive je Feldspielerzahl (`dJe`, nur mit Torwart; ohne Eintrag die allgemeine).
  const hkDJeWert=(u,name)=>{ const o=hkR.dJe&&torwartVon(u.side)?hkR.dJe[FSTEAM[u.side].filter(v=>!v.torwart).length]:null;
    return o&&o[name]!=null?o[name]:hkR[name]; };
  // Basis des Torwarts je Feldgroesse: der Feldspieler-Mittelwert waechst mit weniger Feldspielern (mehr Scheibenkontakte je
  // Kopf), die Basis muss mitwachsen -- sonst steht der Torwart bei 3 oder 4 je Seite strukturell hinten.
  const hkTwBasis=(tw)=>{ const f=(FSTEAM[tw.side]||[]).length-1;
    // HOCKEY KUERZER (01.12.): eigene Basis je Feldgroesse unter der Spielzeit-Regel "kurz" (`hkK.twBasisJe`), sonst die der Rollen-Regel.
    // HOCKEY KUERZER (05.12.): STETIGE TORWART-BASIS. Die Basis ist der Feldspieler-Wert, den er bei seiner Eignung erwarten liesse (Gerade
    // B + s x (Eignung - ref) je Feldgroesse, `hkK.twEig`), statt einer Konstanten: wer ins Tor rueckt, springt nicht mehr auf einen festen Wert.
    const te=hkK&&hkK.twEig, ge=te&&te.je?te.je[f]:null;
    if(ge){ const e=HK_TW_EIG.get(tw); if(e!=null)return ge[0]+ge[1]*(e-te.ref); }
    const bk=hkK&&hkK.twBasisJe?hkK.twBasisJe[f]:null; if(bk!=null)return bk;
    const b=hkR.twBasisJe[f]; return b!=null?b:hkR.twBasis; };
  // Der Stoer-Kontext des naechsten Schusses (entscheideBallaktion -> wirf -> hockeySchussAusgang). Einmal gelesen, dann geleert.
  let hkWurfKtx=null;
  // Farben der Rollen-Marke (Anzeige): Scorer rot, Playmaker gold, Defensive blau, Torwart hellgrau.
  const HK_ROLLEN_FARBE={abschluss:"#f08a5d",aufbau:"#f2c94c",abwehr:"#6fb8f0",tor:"#d5dbe4"};
  let HK_DIAG_POS_Z=new WeakMap();
  const HK_DIAG_POS={get:(u)=>{ const z=HK_DIAG_POS_Z.get(u); return z&&z.n>0?z.d/z.n:0; }};
  function hkNeuesSpiel(){
    hkR=(feldspielDisc==="hockey"&&hkRollenAn())?HK_ROLLEN:null;
    HK_DEF=new WeakMap(); HK_ROLLE=new WeakMap(); hkWurfKtx=null; HK_DIAG_POS_Z=new WeakMap(); HK_TW_EIG=new WeakMap();
  }
  // ROLLEN VERGEBEN (nach bestimmeTorwaerter): je Feldspieler die Rolle seines Slots. Ein Feldspieler auf dem Torwart-Slot
  // (Rundlauf ohne Aufstellung: der Torwart ist dann der beste PARADE-Wert, nicht der Slot) bekommt die Rolle, deren Slot der
  // tatsaechliche Torwart traegt, sonst die des Scorers. 2 gegen 2 (kein Torwart): genau ein Offensiver und ein Defensiver --
  // haben beide denselben Fokus, spielt der mit der hoeheren Abwehr-Guete defensiv (bei Gleichstand der erste der Aufstellung).
  function hkRollenVergeben(){
    const R=FELDSPIEL_ROLLEN.hockey;
    for(const team of FSTEAM){
      const tw=team.find(u=>u.torwart)||null;
      const feld=team.filter(u=>!u.torwart);
      for(const u of feld){
        let slot=u.slotId;
        if(slot&&TORWART_SLOTS.has(slot))slot=(tw&&tw.slotId&&!TORWART_SLOTS.has(tw.slotId))?tw.slotId:null;
        let r=slot&&R[slot];
        if(!r||r.fokus==="tor")r=R.slotfinisher;
        HK_ROLLE.set(u,r);
      }
      if(!tw&&feld.length===2){
        const [a,b]=feld, dA=HK_ROLLE.get(a).fokus==="abwehr", dB=HK_ROLLE.get(b).fokus==="abwehr";
        if(dA===dB){
          const d=hkAbwehrGuete(b)>hkAbwehrGuete(a)?b:a, o=d===a?b:a;
          HK_ROLLE.set(d,R.defensivewall);
          if(HK_ROLLE.get(o).fokus==="abwehr")HK_ROLLE.set(o,R.powerforward);
        }
      }
    }
  }
  // SCHUSSLINIE: der Verteidiger, der der Linie Schuetze-Tor am naechsten steht (innerhalb `linieBreite`, vor dem Tor und
  // nicht hinter dem Schuetzen), ausser dem Decker selbst. Liefert {v, malus} oder null. Rein rechnerisch, kein rr().
  function hkSchusslinie(u,decker){
    const tor={x:korbXVon(u.side),y:H/2}, dU=dist(u,tor);
    let best=null, bestD=Infinity;
    for(const v of FSTEAM[1-u.side]){
      if(v===decker||stehtImTor(v)||!aufDemEis(v)||v.down)continue;
      if(dist(v,tor)>=dU-8)continue;
      const d=distZuLinie(v,u,tor);
      if(d<hkR.linieBreite&&d<bestD){ best=v; bestD=d; }
    }
    if(!best)return null;
    const malus=hkR.linieMalus*(1-0.5*bestD/hkR.linieBreite)
      *Math.max(0.6,Math.min(1.4,1+(hkAbwehrWert(best)-ABWEHR_MITTEL)*hkR.linieAbwehrK));
    return {v:best,malus};
  }
  // Der Helfer beim Doppeln (zweiter Verteidiger im BEDRAENGT_RADIUS): der mit der hoechsten Abwehr.
  function hkHelfer(naheVerteidiger,decker){
    let h=null; for(const v of naheVerteidiger)if(v!==decker&&(!h||hkAbwehrWert(v)>hkAbwehrWert(h)))h=v; return h;
  }
  // DIE xGV-GUTSCHRIFT eines Schusses (in hockeySchussAusgang, wenn die Lage des Tors feststeht): Chance-Abzug in Torchance
  // umgerechnet (dieselbe Skala wie pTor, mit der Guete des Torwarts), nach Stoeranteil verteilt.
  function hkXgvBuchen(ktx,schuetze){
    if(!ktx||!(ktx.abzug>0)||!(ktx.make>0))return;
    const tw=torwartVon(1-schuetze.side);
    // Ohne Torwart (2 gegen 2) ist der Verteidiger der letzte Mann vor dem leeren Tor: seine verhinderten Tore zaehlen
    // `xgvLeer`-fach (Konzept Abschnitt 3.1: „seine verhinderten Tore sind hier besonders viel wert“).
    const skala=(tw?HK_TOR_SKALA*torSkalaMul()*torwartFaktor(tw):HK_TOR_SKALA_LEER*hkR.xgvLeer)*(1-HK_VORBEI);
    for(const [wer,teil] of [[ktx.decker,ktx.teilDecker],[ktx.helfer,ktx.teilHelfer],[ktx.linie,ktx.teilLinie]]){
      if(!wer||!(teil>0))continue;
      const w=ktx.abzug*skala*teil/ktx.make;
      hkDef(wer).xgv+=w;
      if(wer===ktx.linie)hkDef(wer).linie++; else hkDef(wer).gest++;
    }
  }
  // DIE DEFENSIVE: wohin sie laeuft (null = der gewoehnliche Weg). Ersetzt den Prototyp hkWallZiel (28.11.) mit Torwart-
  // Unterscheidung und Help Defense.
  //   eigene Scheibe   mit Torwart an der gegnerischen blauen Linie (Point), ohne Torwart (2 gegen 2) in der eigenen Haelfte;
  //   gegnerische      torseitig an ihrem Mann (zwischen Mann und eigenem Tor, `dSagAnteil` des Wegs) -- damit steht sie in
  //   Scheibe          der Schusslinie; kommt der Puckfuehrer naeher als `dHilfeRadius` ans eigene Tor und ist sein Decker
  //                    geschlagen (weiter weg als BEDRAENGT_RADIUS*1,5 oder nicht torseitig), geht sie auf ihn (Help Defense);
  //   freie Scheibe    jagt sie nur in der eigenen Zone (und nur als eine der zwei Naechsten), sonst haelt sie ihren Platz;
  //   Konter           wie jeder Verteidiger zurueck (null).
  function hkDZiel(u,ballSeite,eigenerKorbX,konter){
    const R=hkR, k=RINK(), laenge=k.r-k.l, rein=eigenerKorbX>MID?-1:1;
    const tor={x:eigenerKorbX,y:H/2};
    const tiefe=(p)=>(p.x-eigenerKorbX)*rein;
    const frei=fsLive.ball.frei, traeger=fsLive.ball.traeger;
    const puck=traeger||frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||{x:MID,y:H/2};
    if(frei&&tiefe(frei)<laenge*R.dZone&&naechsteZumFreienPuck(u.side,HK_AUF_PUCK).includes(u))return null;
    if(!frei&&konter)return null;
    if(ballSeite===u.side&&(!traeger||traeger.side===u.side)){
      let radius=torwartVon(u.side)?hkDJeWert(u,"dPointRadius"):R.dPoint2;
      if(!(radius>0))return null;  // dPoint2 0: im 2 gegen 2 greift die Defensive mit eigener Scheibe wie jeder Feldspieler an
      const gTorX=korbXVon(u.side), rG=gTorX>MID?-1:1;
      // NIE VOR DER SCHEIBE (2 gegen 2): die Defensive folgt dem Angriff mit `dNachlauf` Abstand hinter dem Puck (Sichtpruefung 28.11.: im 2
      // gegen 2 stand sie sonst schon im hohen Slot, waehrend der Offensive die Scheibe noch durch die neutrale Zone trug).
      // Nur ohne Torwart (2 gegen 2): mit Torwart steht der Point ohnehin hinter dem Angriff, und der Nachlauf kostete dort
      // gemessen Rangtreue (6 je Seite 0,776 -> 0,746, n=96).
      if(R.dNachlauf>0&&!torwartVon(u.side))radius=Math.max(radius,(puck.x-gTorX)*rG+R.dNachlauf);
      return {x:gTorX+rG*radius,y:H/2+(puck.y-H/2)*R.dSeitZumPuck};
    }
    if(traeger&&traeger.side!==u.side){
      const nah=dist(traeger,tor)<R.dHilfeRadius;
      if(nah&&u.deckt===traeger)return {x:traeger.x,y:traeger.y,tempo:R.dTempo};
      if(nah){
        const pd=FSTEAM[u.side].find(v=>v!==u&&v.deckt===traeger);
        const geschlagen=!pd||dist(pd,traeger)>BEDRAENGT_RADIUS*1.5||dist(pd,tor)>dist(traeger,tor);
        if(geschlagen)return {x:traeger.x,y:traeger.y,tempo:R.dTempo};
      }
      const mann=u.deckt||traeger;
      return {x:mann.x+(tor.x-mann.x)*R.dSagAnteil,y:mann.y+(tor.y-mann.y)*R.dSagAnteil};
    }
    return {x:eigenerKorbX+rein*R.dSlotTiefe,y:H/2+(puck.y-H/2)*R.dSeitZumPuck};
  }
