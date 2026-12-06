  // ===================================================================================
  // DAS BUeHNE-CHASSIS.
  //
  // Fuenf Disziplinen sind weder Rennen noch Kampf: Gewichtheben, Showcase,
  // Eiskunstlauf, Breaking, Wettessen. Niemand tritt gegeneinander an, niemand laeuft
  // eine Strecke — jeder tritt EINZELN auf, in mehreren Durchgaengen, und wird bewertet.
  //
  // Sieben Rollen, wie bei Bahn und Arena — aber sie messen nicht Tempo oder Kampfkraft,
  // sondern eine AUFTRITTSBEWERTUNG:
  //
  //   GRUNDLAGE      der verlaessliche Kern jedes Durchgangs
  //   SPITZENMOMENT  was ein gelungener grosser Versuch zusaetzlich bringt
  //   TECHNIK        wie oft der grosse Versuch gelingt
  //   PUBLIKUM       ein Bonus, der immer kommt, ohne Risiko
  //   NERVEN         traegt zur Gelingchance bei, unter Wettkampfdruck
  //   AUSDAUER       wie wenig die spaeten Durchgaenge gegenueber den fruehen abfallen
  //   WAGNIS         wie gross der Bonus ausfaellt, wenn der Versuch gelingt — und seit
  //                  26.09. im generischen Auftritt-Block auch, wie OFT er misslingt
  //                  (echter Trade-off, s. BUEHNE_WAGNIS_RISIKO vor bauBuehne())
  //
  // WIE EIN DURCHGANG BEWERTET WIRD — eine Formel fuer alle fuenf, die Zutaten kommen
  // aus der jeweiligen Matrix:
  //
  //   Basis    = 20 + GRUNDLAGE * 0,7, gedaempft durch Ermuedung (niedrige AUSDAUER
  //              kostet in spaeten Durchgaengen)
  //   Erfolg   = TECHNIK und NERVEN entscheiden, ob der Durchgang gelingt; WAGNIS ueber 50
  //              senkt die Chance, darunter hebt es sie (generischer Block, seit 26.09.)
  //   Gelingt  = Basis + SPITZENMOMENT-Bonus, skaliert mit WAGNIS
  //   Misslingt= Basis * failAbzug — bei Gewichtheben hart (0: ein verpatzter Versuch
  //              zaehlt nichts), bei den anderen weich (ein Patzer kostet, wirft aber
  //              nicht auf null)
  //   Publikum = PUBLIKUM-Bonus kommt immer oben drauf, ohne Risiko
  //
  // Die Ergebniszahl ist die Summe aller Durchgaenge — direkt verwendbar als wert() fuer
  // die Abnahmemessung, groesser ist besser, keine Platzierung noetig.
  // RUNDENDAUER: darauf gezielt, dass ein Auftritt insgesamt rund 60 Sekunden dauert
  // (Chris: "am besten so bauen, dass die Runde immer so ungefaehr 60 Sekunden dauert").
  // Ein Auftritt enthuellt rundenN * jeSeite * 2 Durchgaenge, also rundenDauer =
  // 60 / (rundenN * jeSeite * 2). Sicher, weil rein kosmetisch: jeder Durchgang wird
  // beim Aufbau vollstaendig durchgerechnet (siehe bauBuehne), die Rundendauer steuert
  // nur, wie schnell das Ergebnis ENTHUELLT wird — sie aendert nichts an der Punktzahl
  // und nichts an der Pp-Messung.
  // ===================================================================================
  // DAS FELDSPIEL-CHASSIS.
  //
  // Vierter Motor, Chris' eigener Vorschlag: Hockey, Basketball, Football und Tennis
  // sind alle eine BALLWECHSEL-SCHLEIFE — kein Rennen, kein Kampf mit Skills, kein
  // Auftritt in Durchgaengen, sondern BALLBESITZ, der zwischen zwei Teams wechselt.
  // Genau das unterscheidet es von Buehne: dort tritt jeder fuer sich an, hier haengt
  // das Ergebnis eines Zugs vom GEGNER ab (Abwehr kann den Zug beenden).
  //
  // Sieben Rollen, dieselbe Sprache wie Bahn und Buehne, aber fuer Ballbesitz:
  //
  //   AUFBAU       bringt den Ball in Abschlussposition, ohne ihn zu verlieren
  //   ABSCHLUSS    die Wurf-/Schuss-Mechanik selbst
  //   TECHNIK      wie oft der Abschluss gelingt
  //   ZWEITCHANCE  wer den verpassten Abschluss aufsammelt — Rebound, nicht Sturz
  //   ABWEHR       vom VERTEIDIGENDEN Team: kann den Zug per Steal/Block beenden
  //   TEAMGEIST    ein risikofreier Bonus — Assists, Chemie (spirit fuehrt drei der
  //                vier Matrizen, das ist die Rolle dafuer)
  //   AUSDAUER     wie sehr spaete Ballwechsel gegenueber fruehen abfallen
  //
  // EIN ZUG: das Team am Ball schickt reihum einen Spieler; AUFBAU des Ballfuehrers
  // gegen ABWEHR des staerksten Verteidigers entscheidet, ob der Zug ueberhaupt zum
  // Abschluss kommt (sonst: Steal, Ballbesitz wechselt sofort). Kommt er durch,
  // entscheiden TECHNIK und TEAMGEIST ueber Erfolg; bei Erfolg Punkte (der schwerere
  // Wurftyp bringt mehr, gewichtet nach WAGNIS-Analogon in ABSCHLUSS selbst). Bei
  // Misslingen entscheidet ZWEITCHANCE gegen die ABWEHR des Gegners, wer den Ball
  // bekommt — eigenes Team (zweiter Versuch) oder der Gegner (Ballbesitzwechsel).
  //
  // Wie bei Buehne wird die ganze Partie beim Aufbau durchgerechnet und dann ueber die
  // Zeit enthuellt — sicher fuer die Pp-Messung, weil die Enthuellungsgeschwindigkeit
  // nichts am Ergebnis aendert.
  const FELDSPIEL_ART={
