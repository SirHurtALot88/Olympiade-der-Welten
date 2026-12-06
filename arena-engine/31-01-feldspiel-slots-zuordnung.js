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

