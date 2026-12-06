  // ===================================================================================
  // EINGRIFF (d) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3d).
  //
  // DAS PROBLEM. Mit 28,9 Feldwuerfen je Spiel auf zwoelf Spieler nimmt jeder 2,4 Wuerfe.
  // Auf 2,4 Versuchen ist keine Rangfolge messbar, egal wie steil (a)-(c) sind: zwei
  // Spieler mit 60 % und 40 % erwarteter Quote unterscheiden sich auf drei Wuerfen in
  // ueber einem Drittel der Faelle gar nicht. Das ist die Rauschgrenze, an der alle
  // anderen Eingriffe haengen.
  //
  // WAS NICHT FUNKTIONIERT HAT, durchgemessen statt vermutet:
  //   * `zuegeJeSeite` ist fuer Basketball WIRKUNGSLOS — der Live-Motor liest es nirgends
  //     (es steuert nur den Vorab-Durchlauf von Football/Hockey/Tennis und zwei UI-Texte).
  //   * Schussuhr 8 -> 6 s:            FGA 29,1 -> 29,0. Nichts.
  //   * Schussuhr 8 -> 5 s:            FGA 28,7. Nichts.
  //   * Geduld-Abbau 4 -> 1,5 -> 1,0 s: bit-identisch, die Schwelle bindet gar nicht.
  //   * Schussuhr 8 -> 3 s:            FGA 36,5, rho 0,774 — wirkt, aber nur, weil fast
  //     jeder Angriff in einen ERZWUNGENEN Wurf laeuft (`erzwingen` ueberspringt die
  //     Shot-Selection komplett). Das erkauft Volumen mit schlechterer Wurfauswahl.
  // Grund: bei ~3,75 s mittlerer Possession-Laenge bindet eine 8-Sekunden-Uhr praktisch
  // nie. Die Zahl der Ballbesitze haengt an der Spielzeit, nicht an der Uhr.
  //
  // WAS FUNKTIONIERT (n=30, 6v6, gegen den Stand nach (a)-(c)):
  //   120 s: FGA 29,1  Punkte 34,9  rho 0,718
  //   180 s: FGA 43,7  Punkte 52,3  rho 0,785  Rollenprobe V -11,1 Pp / -21,8 %
  // Das ist der Zielkorridor (>=45 FGA) und zugleich der einzige Weg dorthin, der die
  // Wurfauswahl nicht verzerrt.
  //
  // ==> BEWUSSTE ERLEBNIS-ENTSCHEIDUNG, DIE CHRIS GEHOERT. Diese eine Konstante ist die
  // einzige Aenderung dieser Runde, die das Zuschauen selbst veraendert: bei
  // ZEIT_DEHNUNG.basketball=2 werden aus ~4 Minuten Zuschauzeit ~6. Sie steht bewusst
  // als EINE Zeile da, damit ein `180` -> `120` sie vollstaendig zuruecknimmt (alles
  // andere in dieser Runde bleibt dann bestehen; es kostet nur rho 0,785 -> 0,718).
  // Die Richtung entspricht Chris' eigener, zweimal nachjustierter Vorgabe
  // (25.08.: 45->90; 29.08.: nochmal laenger) — die Groesse braucht seine Zustimmung.
  // VIERTEL-STRUKTUR (Chris' Folgeauftrag nach der Spieldauer-Verlaengerung, 01.09.,
  // korrigiert 01.09.: "hatten wir nicht gesagt ein Viertel dauert 1:30 Minute?"):
  // echtes Basketball laeuft in 4 Vierteln, nicht in 2 Halbzeiten oder einem durchgehenden
  // Block — s. docs/BATTLE_ARENA_UEBERGABE.md, "keine erfundene Struktur, wo ein reales
  // Vorbild existiert". Chris hatte zwischen 2x3min und 4x1,5min gewaehlt — 4x1,5min, NICHT
  // 4 Viertel aus dem BESTEHENDEN 180s-Budget herausgeschnitten (das war der Fehler dieser
  // Runde: SPIELDAUER_BASKETBALL blieb bei 180, macht 4x45s statt 4x90s). Jetzt richtig:
  // die Spieldauer selbst ist das Produkt aus Viertelzahl und Viertellaenge, keine zweite,
  // unabhaengige Zahl — 4 Viertel zu je 90s macht 360s Gesamt-Spielzeit. Bei
  // ZEIT_DEHNUNG.basketball=1 (06.09. auf 1 zurueckgenommen, s. ZEIT_DEHNUNG-Tabelle weiter
  // unten fuer die Herleitung) sind das 90 reale Sekunden = 1,5 Minuten je Viertel, wie von
  // Chris vorgegeben — vorher (Faktor 2) waren es 3 Minuten je Viertel/12 Minuten Gesamt.
  const VIERTEL_ANZAHL_BASKETBALL=4;
  const VIERTEL_DAUER_BASKETBALL=90;
  const SPIELDAUER_BASKETBALL=VIERTEL_ANZAHL_BASKETBALL*VIERTEL_DAUER_BASKETBALL; // 360s (4x1:30)
  // Sichtbare Unterbrechung zwischen den Vierteln — bewusst KEINE eigene Standphase mit
  // Formation/Animation wie beim Freiwurf (FW_*): die Uhr steht ohnehin schon (s.
  // stepBasketballLive), hier reicht ein kurzer, im Feed lesbarer Break, waehrend die
  // Spieler sanft auslaufen (bewegeSpielerLive, dasselbe Muster wie nach Spielende).
  // PLATZHALTER-Dauer wie ueberall in diesem Entwurf, in Simulationssekunden, seit dem
  // ZEIT_DEHNUNG-Wechsel auf 1 (06.09., s. ZEIT_DEHNUNG-Tabelle weiter unten) 1:1 auch die
  // reale Sekundenzahl. BEWUSST NICHT angehoben, obwohl das naheliegend gewirkt haette, um
  // Overlay/Buzzer (06.09., Chris' Fund "da fehlt der Pausenbuzzer") mehr Zeit zu geben —
  // nachgemessen zieht eine laengere Simulationspause hier rho winzig, aber messbar (0,772
  // -> 0,771, s. Kommentar bei FELDSPIEL_ART.basketball.live), weil die zusaetzlichen
  // Leerlauf-Ticks denselben deterministischen Zufallsstrom weiterschieben. Die sichtbare
  // Dauer von Overlay/Buzzer laeuft deshalb ueber eine eigene, rein kosmetische Echtzeit-Uhr
  // (vpSichtbarBis, s. starteViertelpause/updateHudFeldspiel), nicht ueber diese Zahl.
  const VIERTELPAUSE_DAUER_BASKETBALL=1.0;
  const SCHUSSUHR_BASKETBALL=8;     // erzwingt einen Abschluss, sonst dribbelt ein Angriff endlos
  // Die Geduld-Abbauzeit, bis hierher ein Literal 4 mitten in `schwelle`. Nur benannt,
  // NICHT geaendert — durchgemessen (s. Eingriff (d) unten) bindet sie gar nicht: 1,0 s
  // und 1,5 s liefern bit-identische Ergebnisse, weil `technikGate` bei normalen Werten
  // ohnehin ueber der Schwelle liegt, lange bevor sie abgebaut ist.
  const SCHWELLE_ABBAU=4;
  const KORB_NAH_RADIUS=94;         // Abstand zum Korb, ab dem ein Nahwurf moeglich ist
  const DUNK_RADIUS=42;             // Fable-Fund (Wurfmechanik-Runde, 25.08.): ganz nah dran ist in echtem
  // Basketball praktisch automatisch — bisher gab es diese Stufe gar nicht, ein Korbleger
  // aus 90px und ein Dunk aus 20px liefen durch dieselbe "nah"-Formel. Eigene, engere
  // Reichweite dafuer (s. GEO_BONUS/schussSkillFuer unten fuer den Erfolgs-Bonus).
  // DREIER_RADIUS MUSS den gezeichneten Bogen treffen (bodenFeldspiel: ctx.arc(korbX,H/2,
  // H*0.24,...)) — stand vorher bei 145 (freihaendig gewaehlt, nie gegen die Zeichnung
  // geprueft). Der Bogen liegt bei H*0.24 = 470*0.24 = 112.8px. Nachgemessen (nicht
  // vermutet): bei 145 zaehlte jeder Wurf zwischen 94 und 145px als Dreier, obwohl der
  // gezeichnete Bogen schon bei 112.8px endet — ein Wurf von z.B. 100px (innerhalb des
  // sichtbaren Bogens) gab also 3 Punkte fuer einen sichtbar Zweier-Wurf. Direkt aus H
  // abgeleitet waere schoener, aber H existiert an dieser Stelle im Skript noch nicht
  // (const H=cv.width... erst im ARENA-Setup viel weiter unten, TDZ) — deshalb der
  // ausgerechnete Literalwert, mit Herleitung im Kommentar statt eines zweiten
  // "145-PLATZHALTER"-Raetsels.
  const DREIER_RADIUS=112.8;        // = H*0.24 bei H=470 (cv.height, s. ARENA-Setup) — ab hier ein Dreier
  // BENCHMARK-RUNDE 17.11.: 170 -> 140. Seit der FIBA-Feldmetrik (SPACING-MODUL) ist ein
  // Logik-px 1/16,7 m; 170 waren 10,2 m — ein ungezwungener Wurf von fast der Mittellinie. 140 =
  // 8,4 m ("tiefer Dreier"), die Slots liegen mit 117-130 sicher darunter. Gemessen (Node-Motor,
  // 12 Spiele): Dreieranteil 46 % statt 67 % bei 170, FGA 113 statt 127 je Spiel.
  const FERN_RADIUS_MAX=140;        // aeusserste Distanz fuer einen UNGEZWUNGENEN Dreier (deckt die
  // Fluegel-/Eckenslots ab, s. SLOTS: radius bis 150) — jenseits davon wird nur per
  // Schussuhr-Zwang abgeschlossen (entscheideBallaktion, erzwingen-Zweig).
  // WURF_BONUS/GEO_BONUS-Historie: bis zu dieser Runde trug der Distanzunterschied
  // zwischen einem Korbleger und einem Distanzschuetzen ALLEIN ein flacher, fuer jeden
  // Spieler gleicher Bonus/Malus je Wurftyp (0,20/0,03/-0,06/-0,14 additiv auf dieselbe
  // TECHNIK+TEAMGEIST-Formel fuer jeden Wurf) — zwei Spieler mit identischem TECHNIK/
  // TEAMGEIST trafen aus jeder Distanz IDENTISCH oft, ein reiner Werfer und ein reiner
  // Korbleger waren in der Simulation ununterscheidbar (Chris' Wunsch: "starke Werfer
  // dann aus dem Main-Attribut abgeleitet werden"). GROESSE DER ALTEN STUFEN durchgemessen
  // (messe-arena-einfluss.mjs basketball 48), mit einem wichtigen Vorbehalt: JEDE
  // nicht-null Belegung (0,06/0,01/-0,02/-0,06 genauso wie 0,34/0,05/-0,10/-0,18) hob die
  // Pp-Abweichung in jener Session auf etwa 50-65, unabhaengig von der Spannweite —
  // waehrend der Bonus komplett auf 0 die Abweichung bei ~31 hielt. Wahrscheinlichste
  // Ursache (s. damaliger Bericht): einflussVon() vergleicht Basis- und Hebungslauf ueber
  // DENSELBEN Seed und DIESELBE Anzahl rr()-Aufrufe pro Tick — jeder neue bedingte
  // rr()-Aufruf (Foul-/Freiwurf-Wuerfel) verschiebt die Zufallsfolge, sobald er in Basis-
  // und Hebungslauf zu unterschiedlichen Zeitpunkten faellt — ein Messartefakt der
  // Methode, keine belegte Schieflage. Diese Runde (Wurf-Skill-Aufspaltung, s. rezept:
  // SCHUSS_NAH/SCHUSS_FERN oben) ersetzt TECHNIK in technikMake durch schussSkillFuer
  // (echten, je Spieler unterschiedlichen Skill statt eines fuer alle gleichen Werts).
  // GEO_BONUS selbst BEWUSST auf denselben Zahlen wie die alte WURF_BONUS-Tabelle
  // belassen, nicht verkleinert: ein erster Versuch mit einer zehnmal kleineren Spanne
  // (0,08/0,02/-0,02/-0,05) hob die Abweichung auf 51-56 Pp — wieder genau das alte
  // 50-65-Pp-Plateau von oben. Ursache vermutlich: ein kleinerer Fern-Malus schiebt mehr
  // TEAMGEIST-starke Spieler naeher an den 0,92-Deckel in technikMake, wo schussSkillFuer
  // kaum noch etwas bewirken kann (Saettigung) — derselbe Mechanismus wie beim verworfenen
  // Assist-Bonus oben. Die alte, groessere Spanne haelt den Fern-Malus tief genug, dass der
  // Deckel seltener erreicht wird und schussSkillFuer tatsaechlich durchschlaegt.
  // BASIS-KALIBRIERUNG (Balance-Runde, 26.08., s. Bericht): die Zahlen oben (0,20/0,03/
  // -0,06/-0,14) stammen aus der Zeit VOR der Wurf-Skill-Aufspaltung und waren nie gegen
  // reale FG%-Referenzwerte kalibriert — durchgemessen lag ein Spieler mit SCHUSS-Wert 50
  // (Skalenmitte) bei 92,5 % 2P / 83,8 % 3P (NBA-Referenz: Career-Bestwerte 3P ~42-45 %,
  // 2P-Finisher ~65-76 %). Ursache: BASE(0,16)+TEAMGEIST-Koeffizient(0,0060) allein liegen
  // bei durchschnittlichem TEAMGEIST (~52) schon bei ~0,55, der 0,92-Deckel war fuer jeden
  // guten Schuetzen in Reichweite. Neu kalibriert (BASE -0,02 statt 0,16, schussSkillFuer-
  // Koeffizient 0,0022 statt 0,0050, TEAMGEIST-Koeffizient 0,0030 statt 0,0060 — Verhaeltnis
  // der beiden bewusst nahe am alten 0,833 gehalten, jetzt 0,733, um die relative Gewichtung
  // nicht zu verschieben) plus GEO_BONUS unten NEU verteilt (nicht mehr nur unten links
  // sitzend, sondern selbst der Haupt-Hebel, der Dunk deutlich vom Rest abhebt: Dunk faengt
  // die Deckel-Naehe fast immer ab, waehrend Fern absichtlich kaum noch positiven Ausschlag
  // hat, weil sein Koeffizienten-Beitrag allein schon reicht). Gemessen (400+ Spiele, s.
  // Bericht): durchschnittlich(<60) 2P ~50 %/3P ~35 %, gut(60-84) 2P ~61-62 %/3P ~38-41 %,
  // Dunk separat ~88 % (nicht 100 %). Bedraengnis-Effekt (bedraengnisGate/kontestFaktor/
  // doppelMalus, s. dort) UNVERAENDERT gelassen — Verifikation zeigt ihn weiterhin fallend
  // (tier-isoliert "nah", kein Fastbreak: offen ~44 % -> stark bedraengt ~15 %).
  const GEO_BONUS={dunk:0.70, nah:0.20, mit:0.09, fern:0.075};
  // SCHUSS_NAH deckt dunk+nah ab (Korblegen/Post-Game/Kraft am Ring), SCHUSS_FERN deckt
  // mit+fern ab (Distanztechnik/Touch) — genau die zwei Distanzgruppen, die
  // klassifiziereWurfdistanz() unterscheidet. Bewusst KEIN speed hier drin: schnelle
  // Spieler bekommen ihren Vorteil schon ueber Fastbreaks/mehr Abstand zum Verteidiger
  // (weniger bedraengnisMake, s. entscheideBallaktion) — ein direkter Speed-Bonus auf die
  // Trefferchance selbst waere Doppel-Zaehlung desselben Attributs.
  const schussSkillFuer=(u,tier)=>(tier==="dunk"||tier==="nah")?u.SCHUSS_NAH:u.SCHUSS_FERN;

  // ===================================================================================
  // NBA2K-MODELL, EINGRIFF (b) — docs/design/battle-mode-nba2k-modell-plan.md §3b.
  //
  // (b1) KONTEST AUF DEN PAAR-ABSTAND. Konstanten, angewandt in entscheideBallaktion.
  // KONTEST_PIVOT ist KEIN gesetzter Wert, sondern eine MESSUNG: der mittlere
  // schussSkillFuer ueber 1074 genommene Feldwuerfe des eingefrorenen Vorher-Stands
  // (40 Spiele, window.__arena.basketballProbe). Genau dieser Wert macht die neue Formel
  // mittelwerttreu gegen die alte — Herleitung an der Aufrufstelle.
  const KONTEST_PIVOT=57.3;   // GEMESSEN (40 Spiele, n=1074 Wuerfe)
  const KONTEST_K=0.006;      // UNVERAENDERT gegenueber der alten Formel. Durchgemessen:
  // 0,011 (also fast doppelte Kontest-Wirkung) verbessert die Rollenprobe V nur von
  // -3,5 auf -3,9 Pp und verschlechtert die Punkt-Unterdrueckung (-30,3 -> -25,4 %). Der
  // begrenzende Faktor ist NICHT die Staerke des Kontests, sondern eine Auswahlwirkung:
  // gegen einen starken Decker gibt der Ballfuehrer haeufiger ab (kickOutChance), die
  // genommenen Wuerfe sind also die leichteren. Genau dieselbe Selektionsverzerrung, die
  // der Bedraengnis-Bugfix vom 26.08. an anderer Stelle schon einmal aufgedeckt hat.
  const KONTEST_MIN=0.55, KONTEST_MAX=1.45;  // GESETZT, weiter als die alten 0,70/1,30
  //
  // (b2) LOGISTISCHE STEILHEIT — AUFGESTEILT WIRD NUR DIE SKILL-ABWEICHUNG.
  //
  // ERSTER ANLAUF WAR FALSCH GEBAUT, und der Fehler ist lehrreich genug, um ihn hier
  // stehen zu lassen: er verankerte die Logistik am gemessenen FG%-MITTEL JE
  // DISTANZSTUFE und steilte den GESAMTEN Ausdruck auf —
  //   technikMake = sigma( logit(M_tier) + STEIL*(roh - M_tier) ).
  // Damit wurde auch `bedraengnisMake` (Spanne 0 bis 0,72) zwoelffach verstaerkt, obwohl
  // dieser Term am 26.08. gegen echte NBA-Werte kalibriert wurde und genau so bleiben
  // soll. Nachgemessen (60 Spiele): dunk fiel von 92,3 auf 80,1 %, nah stieg von 43,9 auf
  // 55,4 % — ein bedraengter Dunk (roh ~0,24) landete rechnerisch bei 0,3 % statt 24 %.
  // Der Mittelwert war je Stufe verankert, aber nicht je SITUATION, und die Situationen
  // sind innerhalb einer Stufe weit auseinander.
  //
  // RICHTIG IST DER ANKER JE SITUATION. Zerlegt wird der bestehende Ausdruck in
  //   skillTeil = schussSkillFuer*0,0022 + TEAMGEIST*0,0030      (was der SPIELER kann)
  //   lage      = roh - skillTeil                                 (BASE + GEO_BONUS
  //                                                                - Bedraengnis + Fastbreak)
  // und aufgesteilt wird ausschliesslich die Abweichung des Spielers vom Ligamittel:
  //
  //   mitte       = lage + SKILL_MITTEL      // dieselbe Lage, aber mit Durchschnitts-Skill
  //   technikMake = sigma( logit(mitte) + STEIL_MAKE * (skillTeil - SKILL_MITTEL) )
  //
  // VIER EIGENSCHAFTEN, alle nachrechenbar:
  //   1. Ein Spieler mit durchschnittlichem Skill trifft in JEDER Lage exakt so oft wie
  //      bisher (skillTeil = SKILL_MITTEL -> technikMake = mitte). Die Mittelwerttreue
  //      gilt damit je Situation, nicht nur je Distanzstufe — die deutlich staerkere
  //      Zusicherung, und die, die die 26.08.-Kalibrierung wirklich schuetzt.
  //   2. GEO_BONUS, bedraengnisGate/kontestFaktor/doppelMalus und der Fastbreak-Bonus
  //      behalten ihre kalibrierte Groesse. Sie verschieben den Anker, sie werden nicht
  //      selbst gestreckt.
  //   3. Die Ableitung nach dem Skill ist STEIL_MAKE*p*(1-p) statt 1 — bei p=0,44 also
  //      x2,96, bei p=0,92 nur noch x0,88. Die Kurve steilt dort auf, wo Platz ist, und
  //      saettigt am Rand von selbst. Eine Konstante erledigt beides.
  //   4. Der harte 0,92-Deckel entfaellt. Die in dieser Datei mehrfach dokumentierte
  //      Saettigungsfalle (Attributzuwaechse zahlen sich am Deckel nicht mehr aus,
  //      Attribute ohne Deckelberuehrung vergroessern relativ ihren Anteil — s. der
  //      verworfene Assist-Bonus im GEO_BONUS-Kommentar oben) verschwindet damit
  //      strukturell: sigma hat keinen Knick, nur asymptotische Saettigung.
  //
  // SKILL_MITTEL ist ein MESSWERT, keine gesetzte Zahl: 0,0022*57,3 + 0,0030*55,2, also
  // der mit Wurfversuchen gewichtete Mittelwert von schussSkillFuer und TEAMGEIST ueber
  // 1074 Feldwuerfe des eingefrorenen Vorher-Stands (40 Spiele, basketballProbe).
  const SKILL_MITTEL=0.2917;  // GEMESSEN (40 Spiele, n=1074 Wuerfe)
  const STEIL_MAKE=12;        // GESETZT, gegen 8 durchgemessen (s. Bericht/PR-Tabelle)
  const MAKE_MIN=0.02, MAKE_MAX=0.97;
  // JENSEN-KORREKTUR, je Distanzstufe, in Logit-Einheiten.
  //
  // Punkt 1 oben haelt den Mittelwert fuer den DURCHSCHNITTLICHEN Spieler exakt. Der
  // Mittelwert ueber die ganze STREUUNG der Spieler wandert trotzdem, und zwar
  // systematisch: sigma ist unterhalb von 0,5 konvex und oberhalb konkav, also hebt
  // jede Aufsteilung die niedrigen Quoten und senkt die hohen (Jensensche Ungleichung).
  // Nachgemessen (60 Spiele, nur (a)+(b)): dunk -4,9 Pp, nah -2,4, mit +8,8, fern +7,3.
  //
  // Das ist kein Fehler der Konstruktion, sondern ihr Preis — und er ist mit EINER
  // gemessenen Konstante je Stufe exakt bezahlbar: logit(Soll) - logit(Ist). Die Werte
  // unten sind gegen den VOLLSTAENDIGEN Umbau ((a) bis (e)) gemessen, bewusst erst am
  // Ende — eine fruehere Korrektur haette zweimal gefittet werden muessen, weil (d) die
  // Wurfmischung noch einmal verschiebt.
  //
  // ZWEI Durchgaenge waren noetig, nicht einer: der erste (dunk +0,304 / nah -0,404 /
  // mit -0,551 / fern -0,267) brachte drei der vier Stufen auf +-1,8 Pp, liess `fern`
  // aber bei +4,9 Pp stehen — die Korrektur veraendert selbst wieder die Wurfauswahl
  // (wer haeufiger trifft, wirft anders), also ist ein Restfehler zu erwarten. Der zweite
  // Durchgang addiert nur den gemessenen Rest. Beide Durchgaenge sind Messungen, keine
  // Handjustage; der Endstand steht im Bericht.
  const MAKE_KORREKTUR={dunk:0.491, nah:-0.473, mit:-0.624, fern:-0.474}; // GEMESSEN
  const logistisch=(z)=>1/(1+Math.exp(-z));
  const logitVon=(p)=>Math.log(p/(1-p));

  // ===================================================================================
  // KURVE-STRUKTUR — Chris, woertlich: "ja jede diszi braucht eine eigene success kurve!"
  //
  // Bis hierher war die komplette Erfolgsformel (BASE -0,02, GEO_BONUS, SKILL_MITTEL,
  // STEIL_MAKE, MAKE_KORREKTUR, UND welche Sub-Skills ueberhaupt in den Skill-Term
  // eingehen) in genau dieser Funktion hartcodiert und wurde von JEDER Feldspiel-
  // Disziplin mit `live`-Block unveraendert geerbt — obwohl sie ausschliesslich gegen
  // 1074 echte NBA-Feldwuerfe kalibriert ist (s. Kommentare oben, b1/b2). Hockey lief
  // bis zu dieser Runde durch exakt dieselbe Kurve wie Basketball (dokumentiert als
  // offener Punkt seit battle-mode.rezepte.js:437-440 und Design-Frage C1 in
  // docs/design/hockey-mechanik-angleichen.md).
  //
  // `kurve` macht die Erfolgsformel zu DATEN je Disziplin (FELDSPIEL_ART[d].kurve) statt
  // zu einem zweiten Funktionsklon: `steilerMake`/`skillTeilFuer`/`lageBasisFuer` lesen
  // `FB().kurve || KURVE_BASKETBALL`. Eine Disziplin OHNE eigenen `kurve`-Block faehrt
  // damit unveraendert die Basketball-Kurve weiter — der heutige, unangetastete Stand.
  // Nichts bewegt sich fuer sie, das ist die Rueckfall-Garantie, nicht ein Nebeneffekt.
  //
  // FELDER:
  //   base        BASE der Erfolgsformel (Basketball: -0,02)
  //   geoBonus    {dunk,nah,mit,fern} — Distanzstufen-Bonus/Malus auf `lage`
  //   radien      {dunk,nah,mit,fern} — nur Dokumentation/Sonden-Konsistenz: die
  //               tatsaechliche Stufen-Zuordnung bleibt in klassifiziereWurfdistanz()
  //               (dort haengt sie an istHockey(), nicht an FB().kurve), radien hier
  //               MUSS mit den dortigen Konstanten uebereinstimmen.
  //   skillMittel MESSWERT (gewichtetes Mittel der eigenen skillTerme ueber den echten
  //               Kader) — NIEMALS handgesetzt, s. Hockey-Block unten fuer die Herleitung.
  //   steil       STEIL_MAKE-Aequivalent, gegen die reale Trefferquote der Disziplin
  //               gefittet (Basketball p~0,44, Hockey p~0,09 — sehr unterschiedliche
  //               Ableitung STEIL*p*(1-p), s. Kommentar oben bei (b2)).
  //   korrektur   {dunk,nah,mit,fern} — MAKE_KORREKTUR-Aequivalent, ZULETZT gefittet,
  //               NACHDEM steil/skillMittel stehen (Fehler vom 26.08. laut Motor-
  //               kommentar: zweimal fitten, wenn die Reihenfolge nicht stimmt).
  //   skillTerme  [{feld,koeff},...] — welche Sub-Skills mit welchem Koeffizienten in
  //               den Skill-Term eingehen. "SCHUSS_TIER" ist ein Sonderfeld-Name (kein
  //               echtes u.-Attribut): skillTeilFuer() ersetzt ihn durch
  //               schussSkillFuer(u,tier), also SCHUSS_NAH bei dunk/nah, sonst
  //               SCHUSS_FERN — jeder andere feld-Name liest u[feld] direkt.
  const KURVE_BASKETBALL={
    base:-0.02,
    geoBonus:GEO_BONUS,
    radien:{dunk:DUNK_RADIUS, nah:KORB_NAH_RADIUS, mit:DREIER_RADIUS, fern:FERN_RADIUS_MAX},
    skillMittel:SKILL_MITTEL,
    steil:STEIL_MAKE,
    korrektur:MAKE_KORREKTUR,
    skillTerme:[{feld:"SCHUSS_TIER",koeff:0.0022},{feld:"TEAMGEIST",koeff:0.0030}]
  };
  // Skill-Term aus der Kurve der GERADE LAUFENDEN Disziplin (Daten, kein Code je
  // Disziplin) — s. KURVE_BASKETBALL-Kommentar oben fuer die Feldbedeutung.
  const skillTeilFuer=(u,tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    let s=0;
    for(const t of kurve.skillTerme)
      s+=(t.feld==="SCHUSS_TIER"?schussSkillFuer(u,tier):(u[t.feld]||0))*t.koeff;
    return s;
  };
  // BASE+GEO_BONUS der GERADE LAUFENDEN Disziplin, ohne Bedraengnis/Fastbreak/Passqualitaet
  // (die bleiben situativ am Aufrufort, s. entscheideBallaktion).
  const lageBasisFuer=(tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    return kurve.base+(kurve.geoBonus[tier]||0);
  };
  const steilerMake=(lage,skillTeil,tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    const mitte=Math.max(MAKE_MIN,Math.min(MAKE_MAX,lage+kurve.skillMittel));
    return Math.max(MAKE_MIN,Math.min(MAKE_MAX,
      logistisch(logitVon(mitte)+kurve.steil*(skillTeil-kurve.skillMittel)
                 +((kurve.korrektur&&kurve.korrektur[tier])||0))));
  };
  // Klassifiziert eine Wurfdistanz in eine der vier Stufen. `erzwingen` haengt den oberen
  // Deckel (FERN_RADIUS_MAX) aus: ein per Schussuhr erzwungener Verzweiflungswurf aus
  // Halbfeld-Distanz ist geometrisch trotzdem ein Dreier, kein "kein Wurf".
  // `querL` (optional, Benchmark Basketball 17.11.): Querablage zur Korbachse in Logik-px. Die
  // gezeichnete FIBA-Dreierlinie laeuft in den Ecken GERADE (6,6 m statt 6,75 m vom Ring, s.
  // FELDSPIEL_ART.basketball.feld.eckeDreierY) — wer dort hinter der Linie steht, wirft einen
  // Dreier, auch wenn sein Abstand knapp unter DREIER_RADIUS liegt. Gezeigt = gebucht.
  function klassifiziereWurfdistanz(zumKorb,erzwingen,querL){
    // EISHOCKEY HAT EIGENE SCHUSSWEITEN, s. HK_RADIUS_* — Basketballs Staffel endet bei
    // 170 px, die blaue Linie liegt bei 295. Ohne diese Weiche gibt jeder Verteidiger,
    // der auf seinem Slot steht, `null` zurueck: kein Schuss, nie, ausser die Schussuhr
    // zwingt ihn. Der Schuss von der blauen Linie — im echten Eishockey die zweithaeufigste
    // Schussart — kam im Spiel damit ueberhaupt nicht vor.
    if(istHockey()){
      if(zumKorb<HK_RADIUS_ABSTAUBER)return "dunk";
      if(zumKorb<HK_RADIUS_SLOT)return "nah";
      if(zumKorb<HK_RADIUS_HOCHSLOT)return "mit";
      if(erzwingen||zumKorb<HK_RADIUS_MAX)return "fern";
      return null;
    }
    if(zumKorb<DUNK_RADIUS)return "dunk";
    if(zumKorb<KORB_NAH_RADIUS)return "nah";
    if(zumKorb<DREIER_RADIUS){
      const fa=feldArtLive();
      if(querL!=null&&fa&&fa.feld&&fa.feld.eckeDreierY&&Math.abs(querL)>=fa.feld.eckeDreierY)return "fern";
      return "mit";
    }
    if(erzwingen||zumKorb<FERN_RADIUS_MAX)return "fern";
    return null; // ausserhalb jeder Reichweite fuer einen ungezwungenen Wurf
  }
  const STEAL_TRAUBE=0.06;         // Abzug auf die Ballsicherheit je Decker ueber den ersten hinaus (nur in Unterzahl wirksam)
  const STEAL_REICHWEITE=45;        // wie nah ein Decker sein muss, um es auf einen Steal ankommen zu lassen
  // BASKETBALL-STEAL-KALIBRIERUNG (02.10., Fable-Recherche
  // docs/design/basketball-finalisierung-recherche-fable.md Abschnitt 4.1): NBA-Referenz ist
  // ~14 Ballverluste je 100 Ballbesitze, davon ~55% Steals (Rest Fehlpaesse u.ae.) — gemessen
  // lieferte der Motor vor dieser Runde 30-37 Ballverluste bei 84-87% Steal-Anteil, weil JEDER
  // Decker JEDEN Tick gegen eine feste 2,0-Sekunden-Abklingzeit auf 45 px Reichweite wuerfelt.
  // Eine reine Konstantenfamilie fuer Basketball, ueber dieselbe `feldspielDisc==="basketball"`-
  // Weiche wie ueberall sonst im Motor (z.B. BK_DRIBBEL_*) — KEIN neuer rr()-Aufruf, KEINE neue
  // Mechanik, Hockeys Stockcheck laeuft ueber denselben Code weiterhin mit STEAL_REICHWEITE/
  // STEAL_TRAUBE und der festen 2,0-Sekunden-Abklingzeit unveraendert. Basketball bekommt:
  // (a) eine kuerzere Reichweite (weniger Gelegenheiten je Zug), (b) eine laengere Abklingzeit
  // (seltenere Versuche je Decker), (c) einen Skalar auf `proVersuch` (haelt die Rangfolge der
  // Formel — AUFBAU/ABWEHR/TEAMGEIST/TRAUBE — unveraendert, senkt nur die absolute Hoehe, damit
  // die Matrixgewichte ihr Verhaeltnis zueinander behalten, s. messe-arena-einfluss.mjs).
  const BK_STEAL_REICHWEITE=22;      // runter von STEAL_REICHWEITE 45
  const BK_STEAL_CD=5.5;             // hoch von den festen 2,0 s
  const BK_STEAL_SKALA=0.22;         // Faktor auf proVersuch, NACH der 1-basis^(1/3)-Formel
  // EIGENE FEHLPAESSE (Rest-Turnover-Anteil, s. passeAb/eigenerFehler): derselbe Zweig wie fuer
  // Hockey, aber mit hoeherer Rate — real stammt gut die Haelfte aller Ballverluste NICHT aus
  // einem Steal (schlechter Pass, Travel, Schrittfehler, 24-Sekunden-Verstoss — alles, was der
  // Motor bisher nicht einzeln modelliert und hier zusammen in den Fehlpass-Zweig faellt). Basis
  // UND Deckel um denselben Faktor angehoben, damit sich an der AUFBAU-Abhaengigkeit nichts
  // dreht (ein Spielmacher mit AUFBAU 85 bleibt relativ sicherer als einer mit AUFBAU 30).
  const BK_FEHLPASS_SKALA=0.85;
  // PASS-INTERCEPTION (s. passeAb/PASSLINIE_RADIUS unten): Messung waehrend dieser Runde
  // zeigte, dass der weit groessere Teil der "Steals" im Basketball-Boxscore ueberhaupt
  // nicht aus versucheSteal() stammt, sondern aus genau dieser Passlinien-Abfangchance —
  // mit BK_STEAL_SKALA=0 (versucheSteal komplett stumm) blieben 17,8 von 18,7 Steals je
  // Spiel stehen. Dieselbe Konstantenfamilie wie oben, nur fuer den zweiten, tatsaechlich
  // dominanten Kanal: `BK_PASSLINIE_SKALA` sitzt NACH der bestehenden Formel (Form bleibt,
  // nur die Hoehe sinkt), `BK_PASSLINIE_RADIUS` ersetzt PASSLINIE_RADIUS nur fuer
  // Basketball. Hockey (passeAb wird von beiden Disziplinen aufgerufen) behaelt die alte
  // Formel und PASSLINIE_RADIUS unveraendert.
  const BK_PASSLINIE_RADIUS=38;      // runter von PASSLINIE_RADIUS 55
  const BK_PASSLINIE_SKALA=0.25;     // Faktor auf die Abfangchance, NACH der bestehenden Formel
  const GREIF_REICHWEITE=40;        // wie nah jemand an einem freien Ball sein muss, um ihn zu greifen
  const LAUF_ZUM_BALL_RADIUS=260;   // ab wann jemand seinen Posten verlaesst, um einen freien Ball zu holen
  const BEDRAENGT_RADIUS=30;        // Deckerabstand, innerhalb dessen ein Wurf-Malus greift
  const HILFE_RADIUS=90;            // ab wann ein NICHT zustaendiger Verteidiger als Doppel-Helfer in Frage kommt (s. bewegeSpielerLive)
  // B1 -- GRAVITY-ASSIST, STUFE 1 (docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 3,
  // "der Schuetze ohne Ball hat einen Wert"). NUR Buchhaltung (Klasse W, K3-Bauform): kein
  // neuer Wurf, keine neue Bewegung, nutzt ausschliesslich Deckerabstaende, die der Motor im
  // Wurfmoment ohnehin kennt. SCHUSS_FERN = intelligence50/awareness22/spirit16/dexterity12
  // (s. battle-mode.rezepte.js) -- bewusst die drei laut Pp-Sonde unterbelichteten Attribute
  // (Spirit 17,8% statt Ziel 22, Awareness 9,1% statt Ziel 14). Schwelle 55 = spuerbar ueber
  // dem Rezept-Mittel (ein "respektierter" Distanzschuetze, kein Durchschnittswerfer).
  const GRAVITY_SCHUSS_FERN_SCHWELLE=55;
  // GEWICHT PLATZHALTER, MESSPFLICHT (Auftrag): je gewertetem Feldkorb EIN Gravity-Assist
  // moeglich. 0.5 haelt den Posten klein neben Assist (1.0)/Rebound (1.2) in feldspielWert.
  const GRAVITY_ASSIST_GEWICHT=0.5;
  // FOKUS-DOPPELN (Chris, 29.08.: „ich kann zb einen spieler der gegner selektieren und
  // der wird dann mehr von help defense gedoppelt"). Die Hilfsverteidigung existierte
  // bereits (s. bewegeSpielerLive, HILFE_RADIUS oben) — neu ist ausschliesslich eine
  // GEWICHTUNG ihrer Tore, wenn der Ballfuehrer der vom Nutzer gewaehlte Spieler ist
  // (fsLive.fokusZiel). Bewusst ein Bias, keine Sperre: der Fokussierte darf weiter
  // alles tun, es kommt nur oefter und frueher ein zweiter Mann.
  //
  // WICHTIGSTE NEBENBEDINGUNG: ohne gesetzten Fokus (fsLive.fokusZiel===null) muss JEDER
  // dieser Faktoren wirkungslos sein UND die Zahl der rr()-Wuerfe unveraendert bleiben —
  // sonst verschoebe sich die in PR #682 eingestellte Pp-Balance. Deshalb steht der
  // Wuerfel unten weiterhin an genau derselben Stelle, nur sein Schwellwert aendert sich.
  // Nachgewiesen, nicht behauptet: ohne Fokus liefert die Engine ueber 60 volle Spiele
  // (Saaten 1337 + i*7919) bit-identische Ereignisprotokolle wie der Stand vor dieser
  // Aenderung.
  //
  // Signalfarbe der Fokus-Markierung (Feld-Ring, Kopf-Pfeil, HUD-Zeile, Kaderleiste) —
  // EINE Konstante, damit Canvas und CSS nicht auseinanderlaufen koennen; das Gegenstueck
  // in battle-mode.css heisst --fokus.
  const FOKUS_FARBE="#ffb02e";
  const FOKUS_RADIUS_MUL=2.2;       // PLATZHALTER: Helfer-Suchradius 90 -> 198px
  const FOKUS_BEDRAENGT_MUL=2.6;    // PLATZHALTER: der Erstverteidiger muss weniger dicht dran sein (30 -> 78px), damit Hilfe ueberhaupt anlaeuft
  const FOKUS_CHANCE_MUL=3.2;       // PLATZHALTER: Hilfe-Chance je Gelegenheit, gedeckelt auf 0,95
  const FOKUS_FENSTER=2.2;          // PLATZHALTER: Dauer des Hilfe-Fensters (statt 1,0s)
  const FOKUS_CD=0.5;               // PLATZHALTER: Sperre gegen Neuwuerfeln (statt 1,2s)
  // Der Helfer muss auch ANKOMMEN. Nachgemessen (fokus-mess.mjs, erste Fassung): mit dem
  // urspruenglichen 1,15x-Anlauftempo und einem 1,7-fachen Suchradius startete der Helfer
  // oft so weit weg, dass das Hilfe-Fenster ablief, bevor er nah genug stand, um
  // ueberhaupt als zweiter Mann zu zaehlen (BEDRAENGT_RADIUS, s. entscheideBallaktion) —
  // die gemessene Doppel-Dichte am markierten Spieler stieg nur von 5,1 auf 7,0 %. Nur im
  // Fokus-Fall und nur solange das Fenster laeuft; ohne Fokus bleibt es beim unveraenderten
  // 1,15x, das jeder Verteidiger ohnehin traegt.
  const FOKUS_ANLAUF_MUL=1.35;      // PLATZHALTER: Tempo des Helfers im Fokus-Hilfe-Fenster
  // Greifradius fuer den Klick AUF DAS FELD (s. verdrahteFokusAuswahl): grosszuegiger als
  // der gezeichnete Team-Ring (r=20), weil die Figuren waehrend des Spiels laufen — wer
  // knapp danebenklickt, soll trotzdem den gemeinten Spieler bekommen. Ein Klick weiter
  // draussen trifft niemanden und laesst den Fokus stehen, statt ihn versehentlich zu
  // loeschen.
  const FOKUS_GREIF_RADIUS=30;

  // ===================================================================================
  // FOKUS-DOPPELN, VORGABE OHNE KLICK (06.09., Anschluss an die Recherche in
  // docs/design/basketball-doppeln-taktik-pause-recherche-06-09.md, PR #834). Der
  // wichtigste Fund dort: die Mechanik selbst (oben) und ihre Bedienung (unten,
  // fokusUmschalten) sind seit PR #685 fertig UND kalibriert — es fehlte nur die
  // Anbindung an die Spiele, die wirklich zaehlen (spieleFeldspiel(), s. dort und
  // arena-headless-runner.ts), weil dort nie irgendjemand fokusZiel setzte.
  //
  // CHRIS' ZUSATZ (heute, woertlich): "Basketball recommend ist ok ai soll das aber
  // nicht immer nur nutzen gibt ja sonst ne Luecke in der defense" — der Default darf
  // also NICHT bedingungslos immer den staerksten Gegner doppeln. Zwei Fragen, zwei
  // Antworten:
  //
  // 1) KOSTET EIN DOPPEL SCHON ETWAS? Ja, strukturell, schon vor dieser Aenderung: der
  //    Helfer, der zum Ballfuehrer ruckt, bleibt Manndecker seines EIGENEN Mannes
  //    (`u.deckt` unveraendert, s. bewegeSpielerLive/DOPPELN-Kommentar dort), laeuft ihn
  //    aber fuer die Dauer des Hilfe-Fensters nicht mehr an — dessen deckerAbstand
  //    steigt ganz ueber dieselbe dist()-Messung, die entscheideBallaktion ohnehin schon
  //    fuer JEDEN Wurf liest (BEDRAENGT_RADIUS/bedraengnisGate). Es gibt also bereits
  //    eine echte Luecke: kein zweites System noetig, nur eine Vorgabe, die diese Luecke
  //    ERNST NIMMT statt sie zu ignorieren (Punkt 2).
  //
  // 2) WANN LOHNT SICH DER TAUSCH? Nur, wenn der freigegebene Mann deutlich schwaecher
  //    ist als der gedoppelte — sonst tauscht man einen gefaehrlichen Gegner gegen einen
  //    fast ebenso gefaehrlichen, offenen. Schwelle direkt aus CLAUDE.md uebernommen,
  //    nicht neu erfunden: "Paare mit mindestens 15 Eignungspunkten Abstand werden zu
  //    99% richtig geordnet" — unterhalb von 15 Punkten ist der Abstand nicht
  //    verlaesslich genug, um zu wissen, wer tatsaechlich der gefaehrlichere von beiden
  //    ist; ein Doppel dort ist eine Wette, kein Vorteil. `berechneFokusAuto()` doppelt
  //    deshalb nur, wenn der beste Feldspieler des Gegners den zweitbesten um mindestens
  //    diesen Abstand schlaegt (oder gar keinen zweiten Feldspieler auf dem Feld hat).
  const FOKUS_EIG_MARGIN_MIN=15;
  // Bestimmt fuer BEIDE Seiten unabhaengig, welchen gegnerischen Feldspieler ihre
  // Hilfsverteidigung automatisch bevorzugt doppeln soll — aufgerufen einmal beim
  // Spielaufbau (initFeldspielLive) und erneut bei jedem Viertelwechsel
  // (starteViertelpause), s. Chris' eigene Vorgabe aus der Recherche: "neu bestimmt bei
  // jedem Viertelwechsel", nicht einmalig zu Spielbeginn (ein Rotationswechsel oder ein
  // Foulausstieg soll den Fokus mitnehmen). Wuerfelt nichts (kein rr()-Aufruf) — der
  // historisch gemessene Rho-Schaden eines vorgezogenen zuordneDeckung(true) an genau
  // diesen drei Zeitpunkten (s. starteViertelpause-Kommentar) betraf die Zufallskette
  // der Bewegungssimulation, die hier unberuehrt bleibt.
  //
  // NUR BASKETBALL: `naechsterAngriff`/`starteViertelpause` sind geteilter Feldspiel-
  // Code (die Viertel-/Perioden-Struktur gilt fuer jede Disziplin mit `LIVE().perioden`),
  // das Doppel-Ziel selbst ist aber weiterhin ein rein Basketball-eigenes System (s.
  // Kommentar bei FOKUS_FARBE oben) — andere Feldspiel-Disziplinen bleiben unangetastet.
  function berechneFokusAuto(){
    if(feldspielDisc!=="basketball"||!fsLive)return;
    for(let seite=0;seite<2;seite++){
      const gegner=FSTEAM[1-seite].filter(u=>!u.torwart&&aufDemEis(u));
      const sortiert=gegner.slice().sort((a,b)=>(b.eig||0)-(a.eig||0));
      const top=sortiert[0], naechster=sortiert[1];
      fsLive.fokusZielAuto[seite]=(top&&(!naechster||(top.eig-naechster.eig)>=FOKUS_EIG_MARGIN_MIN))
        ?top.id:null;
    }
  }
  // Der WIRKSAME Fokus, den die Hilfsverteidigung der Seite `seite` gerade verfolgt.
  // Seite 0 (die Seite, die in der Arena "man selbst" ist, s. fokusUmschalten/"nur
  // Gegner sind waehlbar") bevorzugt eine manuelle Wahl, SOBALD je geklickt wurde
  // (fsLive.fokusManuell) — danach ist es "sein" Fokus, nicht mehr die Vorgabe, exakt
  // das Verhalten, das die Recherche fuer das PERS-System an anderer Stelle beschreibt
  // ("man stellt nur ein, was einen wirklich stoert, der Rest bleibt Charakter"). Seite 1
  // hat keine eigene Bedienseite (nur EIN Betrachterstandpunkt in der Arena) und laeuft
  // deshalb immer auf der Vorgabe — das ist genau das, was jedes reine KI-vs-KI-Spiel
  // eines Spieltags braucht (arena-headless-runner.ts, keine Seite hat dort je geklickt).
  function effektiverFokus(seite){
    if(!fsLive)return null;
    if(seite===0)return fsLive.fokusManuell?fsLive.fokusZiel:fsLive.fokusZielAuto[0];
    return fsLive.fokusZielAuto[1];
  }

  // ===================================================================================
  // TAKTIK-KARTE: gemeinsame Infrastruktur fuer alle Feldspiel-Disziplinen (Basketball
  // P4, kuenftig Hockey T4 und Football P2 "Spielplan" — docs/design/fable-ideen-
  // feldspiel-30-09.md 2.2, "Eine Taktik-Karte, drei Optionssaetze"). DISZIPLIN-
  // GENERISCH: liest nur `FB().taktik.schalter` (leer/undefined ausserhalb Basketball in
  // dieser Runde -> no-op, exakt das Muster, mit dem berechneFokusAuto schon heute jede
  // Nicht-Basketball-Disziplin unberuehrt laesst). Eine Disziplin, die spaeter einen
  // eigenen `taktik`-Block bekommt, braucht KEINE Aenderung an diesen drei Funktionen.
  //
  // Aufgerufen an denselben zwei Zeitpunkten wie berechneFokusAuto (Spielaufbau,
  // initFeldspielLive; jeder Viertel-/Periodenwechsel, starteViertelpause) — derselbe
  // Rhythmus, falls eine kuenftige Mechanik "neu bestimmt bei jedem Viertelwechsel"
  // braucht, wie Chris es fuer den Fokus vorgegeben hat.
  //
  // STAND 15.10.: reines Fundament (Klasse A). `berechneTaktikAuto` schreibt nur in
  // `fsLive.taktikAuto`/`taktikManuell` — Felder, die AUSSERHALB dieser drei Funktionen
  // nirgends gelesen werden (nachgewiesen: Suche nach `taktikAuto`/`taktikManuell`/
  // `effektiverTaktik` im Rest der Datei liefert ausser hier nur die Initialisierung in
  // initFeldspielLive und die beiden Aufrufstellen). Kein rr()-Aufruf, keine Bewegung,
  // keine Wertformel betroffen — bit-identisch per Konstruktion, wie Task #31s
  // "Drei Momente" (PR #1108) und wie in docs/design/feldspiel-taktik-karte-
  // fundament-15-10.md Abschnitt 2 gemessen.
  function berechneTaktikAuto(){
    if(!fsLive)return;
    const art=FB();
    if(!art||!art.taktik||!art.taktik.schalter||!art.taktik.schalter.length)return;
    for(let seite=0;seite<2;seite++){
      const eigen=FSTEAM[seite].filter(u=>!u.torwart&&aufDemEis(u));
      const gegner=FSTEAM[1-seite].filter(u=>!u.torwart&&aufDemEis(u));
      const kontext={seite, liegtZurueck:typeof liegtZurueck==="function"?liegtZurueck(seite):false};
      const auto={};
      for(const schalter of art.taktik.schalter){
        let stufe=schalter.standard;
        if(typeof schalter.vorgabe==="function"){
          try{ stufe=schalter.vorgabe(eigen,gegner,kontext)||schalter.standard; }
          catch(e){ stufe=schalter.standard; }
        }
        auto[schalter.id]=stufe;
      }
      fsLive.taktikAuto[seite]=auto;
    }
  }
  // Der WIRKSAME Schalterstand: eine manuelle Wahl (fsLive.taktikManuell[seite], noch
  // von keiner UI gesetzt in dieser Runde, s. Fundament-Dokument Abschnitt 4) geht vor
  // der automatischen Vorgabe — exakt die effektiverFokus-Reihenfolge.
  function effektiverTaktik(seite,schalterId){
    if(!fsLive)return null;
    const manuell=fsLive.taktikManuell&&fsLive.taktikManuell[seite];
    if(manuell&&manuell[schalterId]!=null)return manuell[schalterId];
    const auto=fsLive.taktikAuto&&fsLive.taktikAuto[seite];
    return (auto&&auto[schalterId])||null;
  }
  // Manuelle Uebersteuerung (Manager-Wahl oder, bis die UI steht, die Mess-Sonde ueber
  // `--taktik=<id>:<stufe>`, s. Fundament-Dokument Abschnitt 4). Setzt NUR das Datenfeld
  // — ohne eine lesende Mechanik (s. oben) ist ein Aufruf dieser Funktion heute wirkungs-
  // los auf die Simulation, aber bereits das richtige Scharnier fuer beides.
  function setzeTaktik(seite,schalterId,stufeId){
    if(!fsLive)return;
    if(!fsLive.taktikManuell)fsLive.taktikManuell=[{},{}];
    if(!fsLive.taktikManuell[seite])fsLive.taktikManuell[seite]={};
    fsLive.taktikManuell[seite][schalterId]=stufeId;
  }

  // ===================================================================================
  // BEWEGUNGS-DYNAMIK (Chris, 30.08., woertlich): "Momentan gibt's quasi immer nur eine
  // Manndeckung und keine verschiedenen Bewegungen. Agile Spieler sollten zum Beispiel
  // das nutzen koennen, dass sie schneller sind und dann schneller zum anderen Korb
  // kommen, falls sie dann den Pass kriegen, um den Dunk zu machen. Und schlechte
  // Verteidiger koennten sie vielleicht aus den Augen verlieren oder haben nicht die
  // Power, um starke Angreifer zu verteidigen."
  //
  // Zwei Mechaniken, beide bewusst ALS AUFSATZ auf das Vorhandene gebaut, nicht als
  // zweites System daneben:
  //
  //   1. AUSBRUCH — das Fastbreak-Fenster (startFastbreak, seit der Dynamik-Runde da)
  //      bekommt einen benannten Spieler. Bisher sprinteten pauschal "die ersten beiden
  //      im Array" mit (PLATZHALTER, reine Aufstellungsreihenfolge, s. bewegeSpielerLive),
  //      und niemand lief ueberhaupt an den gegnerischen Korb — der Ballfuehrer trug den
  //      Ball selbst hoch. Jetzt loest sich der SCHNELLSTE Spieler des Teams vom Feld,
  //      laeuft direkt an den Ring, ist bevorzugtes Passziel und zieht mit dem Ball ohne
  //      Aufbauspiel durch. Wer nicht schneller ist als der schnellste Gegner, bricht
  //      auch nicht aus — der Vorsprung ist RELATIV, nicht absolut.
  //
  //   2. MISMATCH — die Manndeckung (zuordneDeckung) war bis hierher attributblind in
  //      der ZUORDNUNG (naechster freier Angreifer) und kannte nur EINEN Attributkanal
  //      (reevDeckung ueber ABWEHR). Jetzt traegt jeder Verteidiger zwei Abstaende zu
  //      SEINEM Mann mit sich, und beide wirken ausschliesslich ueber Bewegung: Tempo-
  //      Vorsprung, Laufziel, Abstand. Die Erfolgsformel-Zone (technikMake/technikGate/
  //      GEO_BONUS/bedraengnisGate/bedraengnisMake/kontestFaktor/0,92-Deckel) ist
  //      unangetastet — die schwaechere Kontest-Wirkung entsteht allein daraus, dass ein
  //      ueberforderter Verteidiger WEITER WEG steht, gemessen von derselben dist(), die
  //      entscheideBallaktion ohnehin schon liest.
  //
  // WELCHE ATTRIBUTE — aus den fertigen Basketball-Rezepten (s. rezept: oben), nicht
  // geraten. Es gibt in dieser Disziplin genau EINEN Verteidigungswert, ABWEHR
  // (torment 26 / speed 24 / awareness 20 / intelligence 12 / dexterity 10 / charisma 8);
  // "Antizipation" und "Haerte im Zweikampf" stecken beide schon darin, ein zweiter,
  // separat gebauter Verteidigungswert waere eine Doppelzaehlung derselben Attribute.
  // Ihm gegenueber stehen zwei Angreiferwerte:
  //   * "verliert ihn aus den Augen"  -> LAUFTEMPO (speed 52/stamina 32/dexterity 16)
  //     zusammen mit AUFBAU (charisma 36/dexterity 26/intelligence 14/awareness 12/
  //     speed 8/spirit 4) — Antritt plus Ballbehandlung, das, womit ein Angreifer sich
  //     tatsaechlich loest.
  //   * "nicht die Power, ihn zu verteidigen" -> SCHUSS_NAH (power 34/spirit 30/
  //     stamina 16/awareness 12/dexterity 6/torment 2) — der einzige Rezeptwert der
  //     Disziplin, den power anfuehrt, und zugleich genau der Spielertyp, gegen den
  //     Koerperlichkeit am Ring zaehlt.
  // Alle Zahlen unten sind PLATZHALTER.
  const AUSBRUCH_VORSPRUNG_MIN=6;   // LAUFTEMPO-Vorsprung vor dem SCHNELLSTEN Gegner, ab dem ein Ausbruch ueberhaupt zur Debatte steht
  const AUSBRUCH_CHANCE_BASIS=0.15; // Chance genau an der Schwelle
  const AUSBRUCH_CHANCE_K=0.022;    // Zuwachs je weiterem Punkt Vorsprung
  const AUSBRUCH_CHANCE_MAX=0.85;   // nie Gewissheit — ein Ausbruch bleibt eine Gelegenheit, kein Automatismus
  const AUSBRUCH_FENSTER=3;         // Sekunden, dieselbe Dauer wie das Fastbreak-Fenster selbst (s. startFastbreak)
  const AUSBRUCH_TEMPO_MUL=1.55;    // Lauftempo des Ausbrechers; der uebrige Fastbreak bleibt beim bekannten 1,3x
  const AUSBRUCH_PASS_MUL=2;        // Passgewicht, solange sein Fenster laeuft — knapp unter dem bestehenden Roll-Bonus (3, s. offensterMitspieler), s. BALANCE unten
  const AUSBRUCH_PASS_ABSCHLAG=0.55;// wie stark der Ausbrecher MIT Ball seine eigene Passbereitschaft drosselt (er zieht durch, statt aufzubauen)
  const AUSBRUCH_SUCHT_PASS_MUL=0.2;// derselbe Gedanke eine Stufe frueher: er laesst eine Wurfgelegenheit im Ausbruch kaum noch fuer ein Zuspiel liegen
  // BALANCE DIESER DREI ZAHLEN — durchgemessen, nicht gewaehlt (messe-arena-einfluss.mjs
  // basketball 48, jeweils gegen den eingefrorenen Stand von origin/main mit 31,6 Pp):
  //   PASS_MUL 3 / ABSCHLAG 0,25 / SUCHT_PASS 0 (= harte Sperre)   37,7 Pp
  //   PASS_MUL 2 / ABSCHLAG 0,55 / SUCHT_PASS 0,2 (gewaehlt)       32,6 Pp
  // Der Unterschied sitzt genau da, wo die Kommentare in dieser Datei ihn immer wieder
  // verorten: in der Pass-LOTTERIE (offensterMitspieler) und in der Passbereitschaft, also
  // darin, WER den Ball bekommt — nicht in einem Erfolgswert. Die schaerfere Fassung nahm
  // dem Spielmacher-Kanal (AUFBAU/charisma) zu viel weg; die gewaehlte laesst den Ausbruch
  // sichtbar (Fastbreak-Wuerfe und Dunks steigen weiterhin deutlich, s. Commit-Text) und
  // liest speed mit 10,3 % bei Matrixvorgabe 10 — genauer als der Ausgangsstand mit 8,7 %.
  // MISMATCH_SPANNE — der Attributabstand, ab dem ein Mismatch VOLL zaehlt. Erster
  // Anlauf normierte auf 100 (also "0 bis maximal moeglicher Abstand"); nachgemessen war
  // das praktisch wirkungslos: in einer echten Paarung liegen die Rezeptwerte zweier
  // Spieler selten mehr als 10-25 Punkte auseinander, der Faktor blieb damit unter 0,25
  // und der Mann wurde in 0,6 % der Ticks verloren — nicht sichtbar, also keine Mechanik.
  // 40 Punkte Abstand sind ein GROSSER Unterschied (etwa der zwischen einem Spezialisten
  // und einem Mitlaeufer) und stehen jetzt fuer die volle Wirkung; darueber wird gedeckelt.
  const MISMATCH_SPANNE=40;
  const VERLIEREN_CD=1.3;           // Sekunden Sperre gegen staendiges Neuwuerfeln, Muster wie hilfeCd
  const VERLIEREN_FENSTER=0.6;      // so lange laeuft der Verteidiger noch zur LETZTEN gesehenen Position seines Mannes
  const VERLIEREN_K=0.70;           // Chance je Gelegenheit, linear im Beweglichkeits-Abstand
  const VERLIEREN_MAX=0.30;         // Deckel: auch der hoffnungslos unterlegene Verteidiger verliert ihn nicht bei jeder Gelegenheit
  const MISMATCH_TEMPO_ABZUG=0.22;  // wie viel vom 1,15x-Deckungsvorsprung der Beweglichkeits-Abstand hoechstens frisst
  const MISMATCH_TEMPO_MIN=0.95;    // Untergrenze: er faellt nicht hinter seinen Mann zurueck, er holt ihn nur nicht mehr ein
  const MISMATCH_WUCHT_SAG=0.45;     // wie stark der Wucht-Abstand den ohnehin vorhandenen Rueckzug (`sag`) aufweitet

  // ASSIST-FENSTER (Playmaker-Runde, s. passChance/frischerPassVon unten): wie lange nach
  // einem Zuspiel ein Abschluss noch als vom Passgeber vorbereitet gilt. Vorher gab es gar
  // kein Zeitfenster, sondern ein ENTSCHEIDUNGS-Fenster von genau eins: `frischerPassVon`
  // wurde bei der naechsten Ballaktion des Empfaengers gelesen UND sofort geleert — wer den
  // Ball annahm, einmal andribbelte und ERST DANN warf, brachte seinem Passgeber nie einen
  // Assist ein. Da `reevBall` nach der Annahme 0,25s betraegt und danach 0,4-1,2s je
  // Entscheidung, deckt 1,6s zuverlaessig die Annahme plus eine Zwischen-Entscheidung ab —
  // und bleibt zugleich innerhalb dessen, was real als Assist gilt (Abschluss unmittelbar
  // aus dem Zuspiel, ein bis zwei Dribblings). Laenger waere kein Assist mehr, sondern nur
  // noch "hat den Ball irgendwann mal beruehrt".
  const ASSIST_FENSTER=1.6;         // Sekunden Spielzeit, s. frischerPassBis
  // GIVE-AND-GO-SCHNEIDEN (Option B, docs/design/basketball-tempo-passing-diagnose-14-10.md
  // Abschnitt 6, 18.10.): "zu wenig Passspiel" einzeln geprueft (Abschnitt 3.2) fand jede
  // naheliegende Stellschraube bereits gebaut/gemessen/verworfen (passChance-Mittel,
  // Zonen-Anker, Schussuhr) — Option B ist der einzige dort NICHT versuchte Hebel: nach
  // einem erfolgreichen Zuspiel schneidet der Passgeber kurz zum Korb, statt sofort in
  // seinen Slot zurueckzulaufen. Exakt dasselbe Bewegungsziel wie das bestehende Roll-
  // Fenster (u.rollBis, s. bewegeSpielerLive) — bewusst ein ZWEITES Feld (u.cutBis) statt
  // desselben, weil der Ausloeser ein anderes Ereignis ist (abgeschlossener Pass statt
  // abgeschlossener Screen) und beide Fenster unabhaengig voneinander laufen/ablaufen
  // muessen (ein Spieler kann z.B. kurz nach einem Zuspiel noch zum Screen gerufen werden).
  // Dauer identisch zum bestehenden Roll-Fenster uebernommen (1,5s, s. "u.rollBis=fsT+1.5"
  // weiter unten) statt einer neuen Zahl — dieselbe Groessenordnung wie die anderen
  // Bewegungsfenster dieser Datei (Screen 1,2s, Ausbruch AUSBRUCH_FENSTER=3s). PLATZHALTER,
  // noch nicht gegen Alternativen durchgemessen (s. Bericht).
  const GIVE_AND_GO_CUT_DAUER=1.5;
  // Passgewicht-Bonus fuer den Schneider, solange sein Fenster laeuft — sonst ist das
  // Schneiden reine Optik ohne Wirkung auf das Passspiel, das die Beschwerde eigentlich
  // meint (s. offensterMitspieler unten). Identisch zum bestehenden Roll-Bonus (3), weil es
  // dieselbe Belohnungsfigur ist: "wer sich gerade frei in den Korbraum bewegt hat, ist eine
  // naheliegende Anspielstation".
  const GIVE_AND_GO_PASS_MUL=3;
  // Dribbel-Animation (Fables Animations-Runde, 25.08.): der gehaltene Ball sass bisher
  // auf fester Handhoehe (traeger.y+18, s. fsBall dort) — kein Auf-und-Ab, keine
  // Dribbel-Bewegung zu sehen. Kurze Recherche zum ueblichen Muster (gamedev.net/
  // GDC-Devlogs zu Footstep-/Bounce-Sync, 25.08.): der Standardweg ist NICHT ein
  // Wanduhr-Timer fuer den Sound, sondern ein Phasenwert aus derselben Formel, die auch
  // die Bewegung zeichnet — der Ton feuert exakt dort, wo die Y-Kurve von fallend auf
  // steigend dreht (Bodenkontakt). Genau das macht BK_DRIBBEL unten: EIN sin-Bogen pro
  // Periode, ueber denselben `dt` wie die restliche Simulation fortgeschrieben — damit
  // bleibt der Bodenkontakt-Frame exakt, egal ob bei 1x oder 4x Tempo (stepSim laeuft bei
  // hoeherem Tempo nur OEFTER mit demselben festen dt, s. loop()/ZEIT_DEHNUNG oben, nicht
  // mit groesserem dt) — ein Wanduhr-Timer wuerde bei 4x dagegen sofort auseinanderlaufen.
  const BK_DRIBBEL_PERIODE=0.5;     // Sekunden je Bodenkontakt — ~2 Dribbel/s, echtes Tempo
  const BK_DRIBBEL_AMPLITUDE=13;    // px, wie tief der Ball Richtung Boden eintaucht
  // Muss exakt den gezeichneten Ring treffen (bodenFeldspiel, korbX dort: 0,076/0,924) —
  // vorher stand hier 0,90/0,10, ein Opus-Review-Fund: jeder Wurf landete ~20px NEBEN
  // dem Ring, und genau dort blieb ein Fehlwurf als freier Ball liegen.
  //
  // KORB-ABSTAND ZUR GRUNDLINIE (Chris' Fund, 29.08., nachgemessen von Fable 03.09.): mit
  // 0,115/0,885 haengte der Korb 0,055*W (~68px) hinter der Grundlinie (grundX bei
  // 0,06/0,94) — fast am Freiwurfkreis. Die erste Korrektur (0,915/0,085) blieb noch
  // 0,025*W (~31px) zurueck; Fables Pixelmessung am echten Sprite (nicht nur der
  // Ring-Mitte, sondern der gezeichneten Brett-Ruecckante) zeigte dort weiterhin eine
  // 11px-Luecke zum Spielfeldrand UND keinen verbindenden Staender — der Korb wirkte,
  // als schwebe er frei im Feld statt an einer Wand zu haengen. 0,016*W (~21px, also
  // nochmal 11px naeher) schliesst die Luecke; der Staender unten (bodenFeldspiel)
  // schliesst den Rest optisch.
  // KORB_NAH_RADIUS/DREIER_RADIUS haengen relativ an korbX, nicht an einer absoluten
  // Position — die Verschiebung aendert nur die Optik, keine Distanz-Klassifizierung.
  // WO DAS ZIEL STEHT. Basketball haengt den Korb an die Grundlinie (W*0.924/0.076);
  // im Eishockey steht das Tor bewusst weiter im Feld, weil HINTER dem Tor gespielt wird
  // — das ist keine Kosmetik, sondern der Grund, warum ein Eishockeyfeld anders aussieht
  // als ein Basketballfeld. Real liegt die Torlinie 3,7 m von der Bande, also rund 4,5 %
  // der Feldlaenge; auf unserem Canvas sind das die 10 % unten, weil die Bande selbst
  // schon bei 4,5 % sitzt. Alles andere (Schussdistanz, Ballflug, gezeichnete Torlinie)
  // liest diese eine Funktion — getrennte Literale waren beim Basketballkorb schon
  // einmal die Ursache dafuer, dass der Wurf das gezeichnete Ziel verfehlte.
  // BASKETBALL-KORBLAGE (Benchmark-Runde 17.11., s. FELDSPIEL_ART.basketball.feld): der Ring
  // bleibt bei W*0,076 / W*0,924 (0,5 m vor der Grundlinie). FIBA saehe 1,575 m vor — die
  // PixelLab-Korbanlage (public/sprites/basketball/korb_*_hinten/vorne.png, Fable 17.11.) traegt
  // ihr Brett aber direkt am Mast, 35 px vor dem Sockel: bei 1,575 m stuende der Sockel 40 px im
  // Spielfeld. Alle LINIEN sind deshalb relativ zum RING FIBA-genau (Freiwurflinie 4,225 m vor
  // dem Ring, Dreier 6,75 m, No-Charge 1,25 m), nur der Abstand Ring-Grundlinie ist verkuerzt.
  // Als eigene Zeile, damit eine spaetere Anlage mit langem Ausleger ihn auf 1,575 m setzen kann.
  const BK_KORB_X_ANTEIL=0.076;
  // Zeichenmassstab der Korb-PNGs: 1,0 = Ring 59 px ueber dem Boden = 3,05 m bei ~19,5 px/m
  // Figurenhoehe (eine 1,95-m-Figur ist ~38 px hoch); freie Ringoeffnung 16 px, Ball 12 px.
  // Fables Vorschlag 1,25 (Ring 74 px, Ball 18 px) wirkt lesbarer, ist aber ~3,8 m hoch.
  const BK_KORB_SKALA=1.0;
  // FIBA-MASSE IN PX (Benchmark Basketball 17.11.) — Zeichnung (bodenFeldspiel,
  // zeichneKorbAnlage, scripts/baue-basketball-assets.py) und Freiwurf-Aufstellung lesen nur
  // diese Tabelle. Literale fuer die Leinwand 1240x470 (W/H existieren hier noch nicht, TDZ —
  // dieselbe Begruendung wie bei DREIER_RADIUS): laengs 1240*0,88/28 = 38,971 px/m, quer
  // 350/15 = 23,333 px/m. Hoehen im Figurenmassstab 19,5 px/m.
  const BK_FIBA=(()=>{
    const mx=1240*0.88/28, my=350/15, mz=19.5, ringVonGrund=(BK_KORB_X_ANTEIL-0.06)*1240;
    return {mx, my, mz, ringVonGrund,
      zoneTiefe:ringVonGrund+4.225*mx, zoneHalb:2.45*my,
      kreisRx:1.8*mx, kreisRy:1.8*my,
      noChargeRx:1.25*mx, noChargeRy:1.25*my,
      dreierRx:6.75*mx, dreierRy:6.75*my,
      eckeY:6.6*my, eckeLaengeX:Math.sqrt(6.75*6.75-6.6*6.6)*mx,
      // Rueckfall-Zeichnung (Primitive, falls die PNGs fehlen): Brett 0,375 m hinter dem Ring.
      brettVonGrund:ringVonGrund-0.375*mx, brettHalb:0.9*my,
      ringZ:59*BK_KORB_SKALA, brettUntenZ:56, brettObenZ:77,
      ringRx:10.5, ringRy:5, netzTiefe:15, ballD:12,
      staenderHinterGrund:0.65*mx, staenderZ:3.35*mz};
  })();
  // ANZEIGE-ZUSTAND DER KORBANLAGE (rein kosmetisch, nie von der Wertung gelesen): was der Ball
  // NACH dem Wurf sichtbar tut — durchs Netz fallen (Treffer) oder vom Ring abprallen (Fehlwurf).
  // Eigene Anzeige-Uhr, damit die Animation auch in Freiwurf-/Viertelpausen-Phasen weiterlaeuft,
  // in denen fsT steht.
  let bkNachlauf=null, bkAnzeigeUhr=0;
  // Ballhoehe ueber dem Boden (px) entlang eines Wurfs: aus Handhoehe (26) auf Ringhoehe, mit
  // Scheitel `scheitel` — so endet jeder Wurf GENAU im gezeichneten Ring, nicht auf dem Boden-
  // punkt darunter (Chris: "es muss dafuer gesorgt werden dass ein treffer auch im korb landet").
  const bkBogenZ=(phase,scheitel)=>26+(BK_FIBA.ringZ-26)*phase+Math.sin(phase*Math.PI)*scheitel;
  const korbXVon=(side)=>feldspielDisc==="hockey"
    ?(side===0?W*0.90:W*0.10)
    :feldspielDisc==="basketball"
    ?(side===0?W*(1-BK_KORB_X_ANTEIL):W*BK_KORB_X_ANTEIL)
    :(side===0?W*0.924:W*0.076);

  // ===================================================================================
  // SPACING-MODUL — Positionstreue fuer die Ballsportarten (17.11., Chris: "spieler brauchen
  // mehr positionstreue und nicht alle nur dem puck/ball hinterher, niemand steht mal separat
  // und ist frei fuer einen pass etc — da brauchen wir nen generellen fix").
  // Doku: docs/design/spacing-modul-17-11.md. Erste Anwendung: Basketball. Hockey/Football
  // schliessen an, indem sie in FELDSPIEL_ART[d] einen `feld`- und/oder `spacing`-Block
  // eintragen — ohne Block liefern alle Funktionen hier das alte Verhalten (Massstab 1,
  // keine Jaeger-Auswahl, kein Mitspielerabstand), zeichengleich.
  //
  // Vier Bausteine:
  //   1. FELD-METRIK   feldLogikDist/feldVersatz: die Spiellogik rechnet in "Logik-px", das
  //                    Feld ist massstabsgetreu gezeichnet; die Skala verbindet beides, damit
  //                    Dreierlinie, Slots und Wurfdistanz GENAU auf den gezeichneten Linien
  //                    liegen (gezeigt = gebucht).
  //   2. JAEGER        spacingJaeger: einem freien Ball laufen je Team nur die `jaegerJeSeite`
  //                    Naechsten nach; alle anderen bleiben in ihrer Rolle (Slot/Deckung).
  //   3. MITSPIELER-   spacingMitspielerZiel: ein Laufziel im Angriff ohne Ball haelt
  //      ABSTAND       `mitspielerMin` Logik-px zu jedem Mitspieler — Anspielstationen entstehen,
  //                    weil niemand neben dem anderen parkt.
  //   4. RUECKLAUF     spacingRuecklauf: wer beim Fehlwurf nicht jagt, sichert nach hinten ab.
  // Heimatpositionen/Rollen je Slot liefern weiter SLOTS/SLOTS_HOCKEY/SLOTS_FOOTBALL
  // (zuordneSlots) — das Modul legt sie nur in den echten Feldmassstab.
  // ===================================================================================
  const feldArtLive=()=>(typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[feldspielDisc])||null;
  const feldSkala=()=>{ const a=feldArtLive(); return a&&a.feld?a.feld.skala:null; };
  const spacingVon=()=>{ const a=feldArtLive(); return a&&a.spacing?a.spacing:null; };
  // Abstand in Logik-px (ohne Feld-Block: gewoehnlicher Bildschirmabstand).
  function feldLogikDist(a,b){
    const s=feldSkala();
    return s?Math.hypot((a.x-b.x)/s.x,(a.y-b.y)/s.y):Math.hypot(a.x-b.x,a.y-b.y);
  }
  // Versatz in Logik-px -> Bildschirm-px.
  function feldVersatz(dxL,dyL){
    const s=feldSkala();
    return s?{x:dxL*s.x,y:dyL*s.y}:{x:dxL,y:dyL};
  }
  // FELD-GRENZE: Laufziel auf das gezeichnete Feld begrenzen (ohne `feld.grenze`: unveraendert).
  function feldGrenze(zx,zy){
    const a=feldArtLive(), g=a&&a.feld&&a.feld.grenze; if(!g)return null;
    return {x:Math.max(W*g.laengs[0]+g.rand,Math.min(W*g.laengs[1]-g.rand,zx)),
            y:Math.max(H/2-g.querHalb+g.rand,Math.min(H/2+g.querHalb-g.rand,zy))};
  }
  // Querablage zur Korbachse in Logik-px (fuer die Ecken-Dreier-Regel).
  function feldLogikDy(p){ const s=feldSkala(); return (p.y-H/2)/(s?s.y:1); }
  // Laufgeschwindigkeit im Feldmassstab: ein groesseres, echtes Feld braucht ein hoeheres
  // Bildschirmtempo, damit Ballbesitze nicht laenger werden (gleiche Zahl Ereignisse je Spiel).
  const feldTempoSkala=()=>{ const a=feldArtLive(); return a&&a.feld&&a.feld.tempo?a.feld.tempo:1; };
  // JAEGER: je Team die `jaegerJeSeite` Naechsten zum freien Ball (Logik-Abstand, innerhalb
  // `jaegerRadius`), Torhueter und Strafbank ausgenommen. null = Modul aus (alte Regel).
  function spacingJaeger(ball){
    const sp=spacingVon(); if(!sp||!ball)return null;
    const menge=new Set();
    for(const team of FSTEAM){
      const kand=team.filter(u=>!stehtImTor(u)&&aufDemEis(u))
        .map(u=>({u,d:feldLogikDist(u,ball)})).filter(e=>e.d<sp.jaegerRadius)
        .sort((a,b)=>a.d-b.d).slice(0,sp.jaegerJeSeite);
      for(const e of kand)menge.add(e.u);
    }
    // Liegt der Ball ausserhalb jedes Jaeger-Radius, geht wenigstens der Naechste insgesamt
    // hin — sonst bliebe er liegen.
    if(!menge.size){
      let best=null,bd=Infinity;
      for(const team of FSTEAM)for(const u of team){
        if(stehtImTor(u)||!aufDemEis(u))continue;
        const d=feldLogikDist(u,ball); if(d<bd){bd=d;best=u;}
      }
      if(best)menge.add(best);
    }
    return menge;
  }
  // MITSPIELER-ABSTAND: schiebt ein Laufziel (zx,zy) aus dem `mitspielerMin`-Kreis jedes
  // Mitspielers (aktuelle Position) heraus, in Logik-Koordinaten, dann zurueck in px.
  function spacingMitspielerZiel(u,zx,zy){
    const sp=spacingVon(); if(!sp||!sp.mitspielerMin)return {x:zx,y:zy};
    const s=feldSkala()||{x:1,y:1};
    let px=0, py=0;
    for(const m of FSTEAM[u.side]){
      if(m===u||stehtImTor(m)||!aufDemEis(m))continue;
      const dx=(zx-m.x)/s.x, dy=(zy-m.y)/s.y, d=Math.hypot(dx,dy)||0.01;
      if(d<sp.mitspielerMin){ const f=(sp.mitspielerMin-d)/d; px+=dx*f; py+=dy*f; }
    }
    let rx=zx+px*s.x*sp.mitspielerStaerke, ry=zy+py*s.y*sp.mitspielerStaerke;
    // Keine eigene Begrenzung hier: das Spielfeld haelt die FELD-GRENZE (feldGrenze, Parameter
    // FELDSPIEL_ART.basketball.feld.grenze) am Ende der Zielrechnung fuer JEDES Laufziel. Die
    // Ziel-Begrenzung aus dem Review-Fix #1562 (nur Spacing-Ziele, 12 px Rand) ist beim Zusammen-
    // fuehren mit Runde 2 entfallen: allein liess sie 4 792 von 3,27 Mio. Proben ausserhalb
    // (Laufweg-/Abstossungsziele), s. docs/design/benchmark-basketball-17-11.md Abschnitt 7.9.
    return {x:rx, y:ry};
  }
  // RUECKLAUF: Laufziel eines Nicht-Jaegers der werfenden Seite Richtung Mittellinie ziehen.
  function spacingRuecklauf(zx){
    const sp=spacingVon(); if(!sp||!sp.ruecklauf)return zx;
    return zx+(W/2-zx)*sp.ruecklauf;
  }
