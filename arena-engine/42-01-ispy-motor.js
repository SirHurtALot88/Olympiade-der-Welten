  // ================== SCHATZSUCHE: DER I-SPY-TICK-RECHNER (PR 1 + PR 2) ==================
  // I-Spy-Konzept (docs/design/i-spy-schatzsuche-konzept-21-09.md) Abschnitt 1, 1.4, 1.5,
  // 1.6, 2.1, 2.2, 3, 3.4 + Opus-Gegencheck (docs/design/i-spy-opus-gegencheck-21-09.md)
  // Abschnitt 2/3/3.6. PR 1 (Konzept 7.2) baute Grundmechanik + Rezept, OHNE
  // Sichtbarkeit/Reaktion zwischen den Seiten — der Reaktionswurf wurde trotzdem JEDEN
  // Tick gezogen und verworfen, damit dieser PR den rr()-Verbrauch nicht verschiebt
  // (Handbuch-Falle 17: bedingte rr()-Aufrufe verschieben die Zufallsfolge zwischen
  // Basis- und Hebungslauf von einflussVon() und erzeugen ein Pp-Messartefakt). PR 2
  // (dieser Block) nutzt genau diesen bereits gezogenen Wurf jetzt inhaltlich — der
  // rr()-Verbrauch je Seite je Tick bleibt dadurch EXAKT 1+3·Teilnehmer, unveraendert
  // gegen PR 1.
  //
  // WAS PR 2 AENDERT — UND WAS BEWUSST GLEICH BLEIBT (Konzept Abschnitt 3):
  //   S-c "Freude und Fluch" (3.1): Akte-Erfolg, Tresor-Erfolg, Tresor-Fehlschlag werden
  //     fuer die Gegenseite sichtbar — NICHT die Notiz (Stufe 1). Sichtbar heisst konkret:
  //     das Ereignis landet in `ispyEreignisse` und wirkt ERST im naechsten Tick auf die
  //     GEGNERISCHE Reaktionswahl (dieselbe Ein-Tick-Verzoegerung wie bei der Zielansage,
  //     "wirkt nicht sofort").
  //   R-2 "bestgeeignet" (3.2): Reaktionswahrscheinlichkeit 0,30 + Oe TEAMGEIST(Seite)*0,006,
  //     EIN rr()-Wurf JEDE Seite JEDEN Tick (s.o.). Bei Erfolg wird der Teilnehmer mit dem
  //     hoechsten Sub-Skill der Raetselart des salientesten sichtbaren Fundes zum Laeufer —
  //     ausser er hat im VORHERIGEN Tick selbst einen Tresor bearbeitet (deterministisch aus
  //     dem Vorher-Tick gelesen, kein Vorausblick auf diesen Tick noetig) oder er ist durch
  //     den Laeufer-Deckel gesperrt (s.u.).
  //   Laeufer-Deckel (3.3, Ende): ein Teilnehmer, der in Tick t Laeufer war, kann in Tick
  //     t+1 nicht nochmal Laeufer werden (`_letzteReaktionTick`) — Sperre EIN Tick, das
  //     Tick-Analogon zur 7-Sekunden-Sperre der Zielansage.
  //   K-D "Wettlauf mit Fortschritt" (3.3): die Truhe, zu der ein Laeufer geschickt wird,
  //     bekommt in DIESEM Tick eine Ausnahme von der sonst geltenden "ein Besuch pro Tick
  //     genuegt zur Sperre"-Regel (`belegt`, seit PR 1) — sie vertraegt ZWEI Versuche.
  //     Wer zuerst dran ist (NERVEN-Reihenfolge, unveraendert aus PR 1), versucht zuerst;
  //     scheitert er, bleibt die Truhe fuer den naechsten Interessenten (den Laeufer, wenn
  //     der noch nicht dran war, sonst einen ganz normal waehlenden Teamkollegen) mit dem
  //     Fortschrittsbonus aus PR 1 offen. Niemand verliert seinen Zug allein durch die
  //     Kollision — nur durch normales Scheitern, exakt wie ueberall sonst.
  //   ARCHITEKTUR-ENTSCHEIDUNG, EXPLIZIT DOKUMENTIERT: PR 1 hat aus gemessenen Gruenden
  //     ("EIGENE, VOLLSTAENDIG UNABHAENGIGE SCHATZSUCHE JE SEITE" weiter unten) JEDER Seite
  //     eine eigene Kopie des Raums gegeben, statt eines einzigen von beiden Seiten
  //     gemeinsam bespielten Pools — ein echter gemeinsamer Pool ohne Reaktionsmechanik
  //     mass rho auf 0,53 ab. Diese Entscheidung bleibt in PR 2 STEHEN: "dieselbe Truhe" in
  //     K-D ist deshalb NICHT ein einziges, geteiltes Objekt zwischen Heim und Gast,
  //     sondern die Truhe am SELBEN Fundort-Index auf dem eigenen (Spiegel-)Brett der
  //     reagierenden Seite. Was ZWISCHEN den Seiten laeuft, ist ausschliesslich
  //     INFORMATION (Sichtbarkeit + Wer wird Laeufer), nie das Truhen-Objekt selbst — genau
  //     das haelt den PR-1-Befund intakt, ohne den er reproduziert werden muesste. Die
  //     Kollisionsdynamik von K-D (Erster scheitert, Zweiter bekommt den Fortschrittsbonus)
  //     entsteht dadurch INNERHALB der reagierenden Seite: der Laeufer und ein normal
  //     waehlender Teamkollege koennen jetzt (nur fuer diese eine Truhe, nur in diesem
  //     Tick) aufeinandertreffen, wo `belegt` das in PR 1 fuer JEDE Truhe kategorisch
  //     ausschloss.
  //
  // Die Berechnung bleibt vorab-rechenbar wie in PR 1 (Konzept 3.4): `baueSchatzsuche()`
  // laeuft jetzt ueber die Ticks und behandelt beide Seiten je Tick verzahnt (statt wie
  // PR 1 jede Seite komplett fuer sich), weil eine Reaktion in Tick t+1 von einem
  // sichtbaren Ereignis aus Tick t der JEWEILS ANDEREN Seite abhaengt. `stepBuehne()`,
  // `wert()`, `disziplinProbe()` lesen weiterhin nur `u.runden[]`/`u.summe` — fuer sie
  // sieht das aus wie jede andere Buehnen-Disziplin, unveraendert.
  const ISPY_REAKTION_BASIS=0.30, ISPY_REAKTION_TEAMGEIST_K=0.006;

  // REAKTIONSKANAL-UMBAU (22.09., docs/design/i-spy-fable-reaktionskanal-22-09.md Abschnitt 6,
  // Chris' Entscheidung: "Hinweis mit echtem Vorteil", Ausloeser bleibt Tresor+Akten/S-c wie
  // oben, KEIN Filter auf Stufe 3). Der bisherige eigene Laeufer-Zweig (Spuerwurf gezogen und
  // VERWORFEN, Ziel ohne eigene Sichtpruefung erzwungen -- der Bestgeeignete bekam einen
  // geschenkten Zug, ausgeloest von fremder Hand) entfaellt ersatzlos. Der bestimmte Laeufer
  // macht jetzt denselben Zug wie jeder andere (eigener Spuerwurf, EV-Wahl unter allen
  // sichtbaren Truhen, F2) -- die EINZIGE Aenderung ist seine Sichtschwelle fuer die GENAU
  // eine gemeldete Zieltruhe (`zielIdx`), die um ISPY_HINWEIS_BONUS erhoeht ist: ein Hinweis
  // ("er wird alarmiert und findet sie wahrscheinlicher"), kein Freilos ("er bekommt sie
  // garantiert") -- er kann scheitern, und seine eigene EV-Wahl kann eine andere Truhe
  // bevorzugen, wenn die fuer ihn lohnender ist. `rr()`-Verbrauch je Teilnehmer je Tick bleibt
  // exakt 1 (Spueren) + 2 (Knacken), identisch zum alten Laeufer-Zweig (Handbuch-Falle 17).
  //
  // DOSIS GEMESSEN, NICHT GERATEN (Fable, Abschnitt 5.1, Auslöser Tresor+Akten wie hier):
  // Bonus 0 (nur K-D, kein Sichtvorteil) → +0,024 rho · 0,15 (GEWAEHLT) → +0,017 · 0,30 → +0,014
  // · 1,0 (volle Sicht, Opus woertlich) → +0,011 -- monoton fallend mit der Dosis. Der alte
  // Laeufer-Zweig (Zuteilung ohne Sichtwurf, auch zu Akten und nachgewachsenen Notizen) mass
  // 0,730 gegen 0,741 fuer 0,15. Nicht erneut fragen, wenn die Zahl in ein paar Wochen wieder
  // niedrig aussieht -- das IST die Obergrenze, die die Rangtreue bei diesem Ausloeser vertraegt.
  const ISPY_HINWEIS_BONUS=0.15;

  // TRESOR 45 STATT 60 (Kalibrierrunde 3, 27.10., Task #197 — Herleitung und Messung am
  // Kommentar "KALIBRIERRUNDE 3" bei BUEHNE_ART["i-spy"]): bringt die tatsaechlich verdiente
  // Punktmasse je Raetselart naeher an ISPY_ZIEL_ANTEIL (Mechanik hat keinen Tresor und lag
  // bei 19,4 statt 25,9 %). Wirkt auch auf ispyAktiveFundorte() (Blockwahl bei kleinen Kadern
  // misst die Punktmasse mit diesen Werten) — dort gemessen ebenfalls besser, s. ebenda.
  const ISPY_PUNKTWERT={1:10,2:25,3:45};
  const ISPY_RAETSEL_SUBSKILL={logik:"LOGIK",verhoer:"MENSCHENKENNTNIS",mechanik:"FINGERFERTIGKEIT"};
  // KURZ-BESCHRIFTUNG DESSELBEN SUB-SKILLS (28c/d, Task #129 Punkt 28, Chris 13.10.: "man
  // müsste erkennen welcher Main Skill benötigt wird") — reine Anzeige-Ableitung aus
  // ISPY_RAETSEL_SUBSKILL direkt darueber, auf Badge-Breite gekuerzt (die vollen Namen
  // MENSCHENKENNTNIS/FINGERFERTIGKEIT sprengen ein Fundort-Label). Dieselbe Quelle wie die
  // Erfolgsformel (ispyBesterWeg(), s. deren eigene Kommentare) liest -- kein zweites,
  // divergierendes Wort fuer denselben Sub-Skill. Genutzt von ispyFundortBadge() (Fundort,
  // 28c/d) UND ispySprechblase() (Spieler-Ikone, 28a) -- derselbe Text an beiden Stellen,
  // damit ein Zuschauer den Spieler am Fundort erkennt, auf den er zusteuert.
  const ISPY_SKILL_KUERZEL={LOGIK:"LOGIK",MENSCHENKENNTNIS:"MENSCH",FINGERFERTIGKEIT:"FINGER"};
  // SEIT 17.11. NUR NOCH MOTOR "alt" (window.__arena.ispyMotor("alt")): Knackformel, Fortschritt-
  // Schritt und Teilpunkte hier gelten fuer den alten Ein-Wurf-je-Tick-Motor. Der Standard ist der
  // Knack-Motor V2 (Balken, Ortswahl, Schubsen), s. ISPY_V2 weiter unten.
  // KNACKEN-FORMEL (Konzept 1.4): p = clamp(0,08; 0,95; 0,15 + K·0,011 − (Stufe−1)·0,22 +
  // Fortschritt). Bei K=30/60/85 liefert das fuer Stufe 1/2/3 exakt die im Konzept
  // nachgerechnete Tabelle (0,48/0,26/0,08 bzw. 0,95/0,86/0,645 vor Rundung).
  const ISPY_KNACK_BASIS=0.15, ISPY_KNACK_K=0.011, ISPY_KNACK_STUFE_ABZUG=0.22;
  const ISPY_KNACK_MIN=0.08, ISPY_KNACK_MAX=0.95;
  // FORTSCHRITT STATT TOTALVERLUST (1.4): ein Fehlversuch bringt nie den vollen Punktwert,
  // hinterlaesst aber +0,15 Knackchance an DERSELBEN Truhe (Deckel +0,30), seitenneutral —
  // der naechste, der kommt, profitiert, egal von welcher Seite (Chris' "kann ich
  // helfen"-Bild, Konzept 4.).
  const ISPY_FORTSCHRITT_SCHRITT=0.15, ISPY_FORTSCHRITT_DECKEL=0.30;
  // TEILPUNKTE (Konzept 1.4, dort als Reserve genannt: "wenn die Verlässlichkeit ohne sie
  // nicht reicht"). Genau dieser Fall, gemessen: mit reinem Alles-oder-nichts (10/25/60
  // gegen 0 bei Fehlschlag) lag rho je Spiel (Median ueber die Kader-Familie) bei 0,622 und
  // die Kader-Spannweite bei 0,331 — acht Ticks mit einer derart hohen Fallhoehe je Ereignis
  // sind zu wenige, um das Gluecksrauschen wegzumitteln (dieselbe Verlaesslichkeits-Logik,
  // mit der CLAUDE.md die Hockey-Lehre begruendet, nur eine Stufe weiter: hier hilft nicht
  // "mehr Ereignisse", sondern eine kleinere Fallhoehe je Ereignis). Ein kleiner
  // Teilpunkte-Sockel bei Fehlschlag ("Spur gesichert") daempft das, ohne den Erfolg selbst
  // (weiterhin voller Punktwert plus Truhe leer) oder die Erfolgschance zu aendern.
  //
  // KALIBRIERRUNDE 2 (22.09., PR-Beschreibung des Branches i-spy-kalibrierrunde-2-rho-22-09): 0,40 (Runde 1)
  // war der Optimalwert GEGEN DAS DAMALIGE SPUEREN-RAUSCHEN (s.u.) — sobald SPUERSINN
  // schaerfer stellt (ISPY_SIEHT2_K/ISPY_SIEHT3_K unten hochgesetzt), verschiebt sich das
  // Optimum spuerbar nach oben: eine erneute Abtastung (0,30–0,60, Schritt 0,05) UNTER DER
  // NEUEN SPUEREN-KALIBRIERUNG fand ihr flaches Optimum bei 0,50–0,55 (0,778 je Spiel bei
  // beiden, 0,55 mit der kleineren Kader-Spannweite: 0,127 gegen 0,144) — höhere Teilpunkte
  // daempfen die durch die schaerfere Tresor-Selektion zusaetzlich gestiegene Fallhoehen-
  // Varianz wieder ab, ohne den Erfolg selbst zu veraendern. 0,60 fiel leicht ab (0,774).
  const ISPY_TEILPUNKTE_ANTEIL=0.55;
  // SPUEREN (1.3): sieht(1)=1 immer, sieht(2)/sieht(3) wachsen mit SPUERSINN. EIN rr()-Wurf
  // je Teilnehmer je Tick entscheidet ueber ALLE drei Schwellen zugleich (fester
  // rr()-Verbrauch, unabhaengig vom Ausgang) — weil sieht(3) im ganzen Wertebereich unter
  // sieht(2) bleibt, impliziert "sieht Stufe 3" automatisch "sieht auch Stufe 2".
  //
  // KALIBRIERRUNDE 2 (22.09., PR-Beschreibung des Branches i-spy-kalibrierrunde-2-rho-22-09): DER GROESSTE
  // EINZELBEFUND DIESER RUNDE. Runde 1 liess SPUERSINN nur flach in die Sichtbarkeit
  // einlaufen (Basis 0,35/0,10, K 0,007/0,008) — ein schwacher UND ein starker SPUERSINN
  // sahen fast dieselbe Truhenauswahl, F2 (1.3, Erwartungswert-Wahl) hatte darauf kaum
  // Angriffsflaeche. Grid-Suche (miss-alle-disziplinen.mjs 24 i-spy, rho je Spiel/Median):
  // ISPY_SIEHT3_K allein 0,008(Basis)→0,704 · 0,010→0,719 · 0,012→0,751 · 0,014→0,749 —
  // schon EIN Parameter hob rho um +0,02. Kombiniert mit einer GESENKTEN Basis (ein
  // SPUERSINN-loser Spieler sieht Akten/Tresore kaum noch von selbst, ein starker sehr wohl)
  // ging es weiter: SIEHT2(0,25/0,009)+SIEHT3(0,02/0,011)→0,741 ·
  // SIEHT2(0,20/0,010)+SIEHT3(0,00/0,013)→0,771 (bestes Paar) ·
  // SIEHT2(0,15/0,011)+SIEHT3(0,00/0,013)→0,760 · SIEHT2(0,10/0,012)+SIEHT3(0,00/0,016)→0,764
  // — 0,20/0,010/0,00/0,013 lag in einer erneuten Feinabtastung um diesen Punkt (±0,002 auf K,
  // ±0,02 auf Basis) durchgehend vorn und wurde uebernommen. Mechanisch heisst das: ein
  // SPUERSINN-90-Spieler sieht Stufe 3 in 90 % statt vormals 82 % der Ticks, ein
  // SPUERSINN-20-Spieler in 26 % statt vormals 26 % (kaum veraendert) — die Sichtbarkeits-
  // KURVE wurde steiler, nicht bloss verschoben, exakt Chris' "ein guter Spieler kann
  // schneller einschaetzen, wo die staerkeren Truhen liegen" (Konzept-Kopfzitat).
  //
  // ZUSAMMEN MIT DER TEILPUNKTE-NACHFUEHRUNG OBEN (0,40→0,55): rho je Spiel (Median) 0,730
  // (Runde-1-Stand) → 0,778 — die groesste Einzelverbesserung dieser Runde, s. PR-Beschreibung
  // fuer die vollstaendige Grid-Tabelle (Layout/Nebenweg/Knack-Formel wurden ebenfalls
  // durchgemessen, blieben aber am Runde-1-Optimum: jede getestete Abweichung war gleich gut
  // oder schlechter).
  const ISPY_SIEHT2_BASIS=0.20, ISPY_SIEHT2_K=0.010, ISPY_SIEHT2_MAX=0.95;
  const ISPY_SIEHT3_BASIS=0.00, ISPY_SIEHT3_K=0.013, ISPY_SIEHT3_MAX=0.90;
  // NEBENWEG-ABWERTUNG (1.6, Chris' asymmetrischer Nachtrag 21.09.): Variante A ("weniger
  // Punkte") — der Primaerweg zahlt den vollen Punktwert, der Nebenweg nur 65 %. Variante B
  // (zusaetzlicher Chance-Abzug) bleibt bewusst ungesetzt, um die KNACK-Formel nicht doppelt
  // zu strafen — A allein bildet Chris' "die bringen dann nicht so viele Punkte" woertlich ab.
  const ISPY_NEBENWEG_PUNKTFAKTOR=0.65;
  // AUSDAUER (1.2: "Konzentrationsverlust ueber die Ticks, wie `ermued` heute") — dieselbe
  // Form wie die generische Rundenformel oben (`ermued=1-max(0,60-AUSDAUER)*K*Fortschritt`).
  // K und der Boden sind hoeher/tiefer als die generische Rundenformel (0,0035/0,4), weil
  // AUSDAUER sonst kaum eigenes Pp-Gewicht bekommt (Spirit/Health haben in den drei
  // Raetselart-Sub-Skills sonst keinen Kanal) — s. Budget-Kalibrierung oben.
  const ISPY_AUSDAUER_K=0.0200, ISPY_AUSDAUER_BODEN=0.40;
  // NACHFUELLEN (2.2), ART-EIGEN (Opus-Gegencheck 2, 22.09., Abschnitt 3 — "die
  // Nachfuellfolge hebelt die Kalibrierung aus"): eine geknackte Truhe ist einen Tick leer,
  // dann liegt an derselben Position eine neue Truhe DERSELBEN ART mit der naechsten Stufe
  // aus einer festen Folge — "die Folge steht im Raum, nicht im Wuerfel" (kein zusaetzlicher
  // rr()-Verbrauch, wie bisher).
  //
  // BEFUND, DER DIESEN UMBAU AUSLOEST: bis hierher (PR 1-4 + Kalibrierrunde 22.09.) war die
  // Folge EINE einzige, positionsindizierte Liste (`ISPY_NACHFUELL_FOLGE=[2,1,3,2,1,2]`,
  // `folgePos=idx%6`) — artblind. Alle zwoelf Positionen liefen dieselbe geteilte Folge nur
  // phasenverschoben ab, sodass JEDE Position, unabhaengig von ihrer Raetselart, irgendwann
  // Stufe 3 zog. Der Logik-Tresor (idx 2) stand zufaellig auf einer Phase, die ihn sofort
  // wieder zu einem Tresor machte; der Verhoer-Tresor (idx 7) auf einer, die ihn zu einer
  // 10-Punkte-Notiz machte. Ergebnis: die kalibrierte Punktmassen-Verteilung (1.5: Logik
  // 37,6 %/Verhoer 36,5 %/Mechanik 25,9 %) galt nur im Startzustand (Tick 0, dort ohnehin
  // durch das Layout auf 41,9/35,5/22,6 % fixiert, s. Kommentar bei `fundorte` oben) und
  // driftete bis Tick 7 auf 39,8/28,1/32,1 % (Gegencheck 2, Abschnitt 3.1) — tatsaechlich
  // VERGEBEN wurden ueber ein ganzes Spiel 44,7/32,0/23,3 % gegen den Anspruch.
  //
  // FIX: jede Raetselart bekommt IHRE EIGENE Folge (`ISPY_NACHFUELL_FOLGE_BY_ART`), an ihre
  // eigenen Positionen gebunden — eine Logik-Position bleibt ueber jeden Nachfuell-Zyklus
  // eine Logik-Position (der Fundort-`art`-Wert aendert sich beim Nachfuellen nie, nur die
  // Stufe). Jede Folge ist so gewaehlt, dass ihr LANGZEIT-MITTELWERT je Position die
  // kalibrierte Punktmasse-Verteilung ab Tick 1 innerhalb von ±3 Pp haelt (nachgemessen mit
  // `window.__arena.ispyNachfuellSonde`, s.u. bei `baueSchatzsuche`):
  //     Logik    5 Positionen x Oe 23,33 Pkt = 116,7
  //     Verhoer  3 Positionen x Oe 36,67 Pkt = 110,0
  //     Mechanik 4 Positionen x Oe 20,00 Pkt =  80,0
  //     -> 38,0 / 35,9 / 26,1 % im Langzeitmittel (Anspruch 37,6/36,5/25,9, alle drei < 1 Pp
  //     Abweichung). Mechanik zieht — wie im Ausgangslayout, das dort ohnehin keinen Tresor
  //     hat, s. `fundorte`-Kommentar oben — NIE Stufe 3; nur Logik und Verhoer behalten je
  //     eine Tresorphase in ihrer Folge, die ABWECHSLUNG bleibt also erhalten (unterschied-
  //     liche Stufen rotieren weiter), nur die Punktmasse ist jetzt an die Art gebunden statt
  //     an den rohen Positions-Index.
  //
  // TICK 0 BLEIBT UNVERAENDERT bei 41,9/35,5/22,6 % — das ist der feste Startzustand aus dem
  // `fundorte`-Array (Gegencheck 1, Abschnitt 3.4/T5, dort ausdruecklich als beste unter den
  // Spiegelsymmetrie-Zwaengen erreichbare Naeherung an 37,6/36,5/25,9 dokumentiert, 4,3 Pp
  // Abweichung "kostet 1,2 Pp Papier"). Dieser Umbau aendert daran nichts — er repariert nur
  // die DRIFT ab Tick 1, die vorher on top kam.
  //
  // FRUEHER UEBERGANG (nachgemessen mit der Sonde, s.u.): jede Folge startet je Block/
  // Singleton GENAU an dem Eintrag, der der URSPRUENGLICHEN Stufe dieser Position entspricht
  // (`ISPY_NACHFUELL_START`) — NICHT, weil die Position dorthin "zurueckkehrt" (das waere die
  // im Gegencheck gemessene, rho-neutrale "positionstreue" Reparatur, Abschnitt 3.3, die
  // bewusst NICHT gewaehlt wurde), sondern als reine STARTBEDINGUNG: die ERSTE Truhe, die
  // eine Gruppe nach ihrem allerersten Knacken zieht, liegt damit nah an ihrem alten Wert,
  // und erst ab dem ZWEITEN Nachfuellen dieser Gruppe rotiert die Folge weiter durch die
  // anderen Stufen. Ohne diesen Kniff (erste Fassung, Startphasen gleichmaessig ueber die
  // Folge verteilt statt am Ursprungswert verankert) gab es einen sichtbaren Einbruch in den
  // Ticks 1-2 (Logik bis 32,4 %, Mechanik bis 29,5 % bei n=200) — weil die schnell
  // nachfuellenden Stufe-1-Positionen (hohe Knackchance) zufaellig alle auf denselben
  // niedrigen Folge-Eintrag fielen, bevor die langsameren Tresor-Positionen ueberhaupt einmal
  // nachgezogen hatten. Mit der Verankerung bleiben alle acht Ticks (0-7) innerhalb ±3 Pp um
  // 37,6/36,5/25,9 (s. PR-Beschreibung fuer die volle Tick-Tabelle).
  //
  // SPIEGELPAAR-SYMMETRIE (Gegencheck 2, Abschnitt 3.2): der Startpunkt in der Folge
  // (`ISPY_NACHFUELL_START`) haengt an der BLOCKZUGEHOERIGKEIT, nicht mehr am rohen Index —
  // beide Haelften eines Spiegelpaars (z.B. idx 0 und idx 4, `ISPY_BLOECKE` unten) bekommen
  // denselben Startpunkt und ziehen deshalb Zug fuer Zug IMMER dieselbe Stufe zur selben Zeit
  // (vorher lief idx 0 auf Phase 0, idx 4 auf Phase 4 derselben Folge — vier von fuenf
  // Spiegelpaaren liefen dadurch asymmetrisch nach). Nur zwischen verschiedenen BLOECKEN
  // derselben Art bleibt die Phase verschoben (das war schon das Ziel des alten Kommentars:
  // "damit nicht alle Truhen synchron dieselbe Stufe nachziehen").
  const ISPY_NACHFUELL_FOLGE_LOGIK=[1,2,1,3,1,2];
  const ISPY_NACHFUELL_FOLGE_VERHOER=[2,3,2,2,3,2];
  const ISPY_NACHFUELL_FOLGE_MECHANIK=[2,1,2,2,1,2];
  const ISPY_NACHFUELL_FOLGE_BY_ART={logik:ISPY_NACHFUELL_FOLGE_LOGIK,
    verhoer:ISPY_NACHFUELL_FOLGE_VERHOER, mechanik:ISPY_NACHFUELL_FOLGE_MECHANIK};
  // Startphase je Fundort-BLOCK (nicht je Position): beide Haelften eines Spiegelpaars
  // teilen sich einen Eintrag (0/4, 1/3, 6/8, 5/9, 10/11), die beiden Mittelachsen-Tresore
  // (idx 2/7, `ISPY_MITTE_IDX` unten) stehen fuer sich allein. Werte sind Indizes in die
  // jeweils art-eigene Folge oben, je EINER pro Block/Singleton — gewaehlt, damit der ERSTE
  // Folge-Eintrag jeder Gruppe ihrer URSPRUENGLICHEN Stufe entspricht (s. Kommentar
  // "FRUEHER UEBERGANG" oben): Logik-Block{0,4} war Stufe 1 -> Start 0 (FOLGE[0]=1),
  // Logik-Block{1,3} war Stufe 2 -> Start 1 (FOLGE[1]=2), Logik-Singleton{2} war Stufe 3 ->
  // Start 2 (FOLGE[2]=3); Verhoer-Block{6,8} war Stufe 2 -> Start 0, Verhoer-Singleton{7}
  // war Stufe 3 -> Start 1; Mechanik-Block{5,9} war Stufe 1 -> Start 0, Mechanik-Block{10,11}
  // war Stufe 2 -> Start 1.
  const ISPY_NACHFUELL_START={0:0,4:0, 1:1,3:1, 2:3, 6:0,8:0, 7:1, 5:1,9:1, 10:0,11:0};

  // GEWICHTETER SPAWN-ORT-RANDOMIZER, REIN VISUELL (Chris 22.09.: "vor allem auch mit
  // assets verschiedenen maps unterschiedlichen orten fuer die assets wo sie spawnen —
  // gewichteter randomizer"; Bauauftrag mit "Nachbesserung" nach dem Opus-Gegencheck 2
  // (docs/design/i-spy-opus-gegencheck-2-22-09.md, Abschnitt 5), der die LITERALE Fassung
  // (eine gewuerfelte Zuordnung, WELCHER Fundort-INHALT an welcher Position liegt) klar
  // verworfen hat: rho 0,730->0,680 (5/5 Paarungen schlechter), Budget-Pp 10,8->27,8,
  // Spiegeltest 53,5:46,5->66,5:33,5. URSACHE (Gegencheck 2, Abschnitt 5.3): die Position
  // ist in dieser Mechanik NICHT neutral — sie bestimmt ueber `idx` (ISPY_NACHFUELL_START/
  // ISPY_BLOECKE/ISPY_MITTE_IDX oben) die Nachfuellphase UND den `naeher`-Tie-Break
  // (":14993" ff., `t.x`). Jede Variante, die dem WUERFEL erlaubt, diese `idx`-gebundenen
  // Groessen zu verschieben, verschiebt zwangslaeufig mit — genau das hat der Gegencheck
  // gemessen.
  //
  // NACHBESSERUNG HIER: der Randomizer aendert AUSSCHLIESSLICH, WO ein Fundort GEZEICHNET
  // wird (Bildschirmkoordinate fuer Moebel/Lauf-/Suchziel in bodenSchatzsuche()/
  // stepSchatzsuche()) — NIE, welcher `idx` welche Raetselart/Stufe/Nebenweg/Block/
  // Nachfuellfolge traegt (die art.fundorte-Eintraege selbst UND `truhe.x` aus
  // ispyBaueRaum(), das der `naeher`-Tie-Break liest, bleiben BYTE-IDENTISCH zu vorher).
  // Vier Kartenlayouts (Isometrien des Einheitsquadrats — Drehung erhaelt automatisch die
  // Abstaende, also KEINE Ueberlappungs-Gefahr, ohne von Hand zwoelf neue Koordinaten zu
  // entwerfen), gewichtet gezogen: Standard bleibt die haeufigste ("Wiedererkennbarkeit vor
  // Abwechslung", Fundorte-Kommentar oben zur Nebenweg-Paarung), die drei anderen liefern
  // sichtbar unterschiedliche "maps".
  //
  // FEHLVERSUCH, EHRLICH DOKUMENTIERT (erste Fassung dieser PR, per Sicht-QA gefunden, NICHT
  // nur behauptet): eine erste Fassung nahm die zwei ACHSENSPIEGELUNGEN (x'=1-x / y'=1-y)
  // statt Drehungen. `fundorte` oben ist aber selbst schon LINKS-RECHTS spiegelsymmetrisch
  // gebaut (die fuenf ISPY_BLOECKE-Paare + SPIEGELSYMMETRIE-Pflicht, Fundorte-Kommentar oben)
  // — jedes Element hat an seiner gespiegelten X-Position ein Element MIT IDENTISCHER
  // Art/Stufe. Die Spiegelung x'=1-x vertauschte damit nur zwei optisch UNUNTERSCHEIDBARE
  // Moebelstuecke miteinander — eine Sicht-QA-Serie (mehrere Saaten) zeigte buchstaeblich
  // dasselbe Bild wie "standard". Nur y'=1-y aenderte sichtbar etwas (die Y-Baender sind NICHT
  // symmetrisch: oben liegt ausschliesslich Logik, unten Verhoer/Mechanik) — von vier
  // nominellen Varianten waren de facto nur ZWEI Bilder unterscheidbar. FIX: echte 90°-
  // Drehungen um die Quadratmitte statt Achsenspiegelungen — eine Drehung vertauscht x- UND
  // y-Rolle und bricht die Links-Rechts-Symmetrie garantiert, weil sie kein Element auf einen
  // Zwilling MIT GLEICHEN X- UND Y-Nachbarn abbildet. Per Sicht-QA (vier Saaten, je eine
  // Drehstufe) nachgewiesen: alle vier Kartenlayouts sind jetzt sichtbar verschieden.
  //
  // KEIN rr()-VERBRAUCH (Handbuch-Falle 17 im STRENGEREN Sinn: nicht nur FESTER Verbrauch,
  // sondern GAR KEINER): die Wahl haengt NUR am aktuellen `seed`-Wert VOR jedem Wurf dieses
  // Spiels (reines Lesen, kein rr()-Aufruf, der `seed` veraendern wuerde) — jeder folgende
  // rr()-Zug (Reaktionswurf, Spuerwurf, Wettbewerb um Fundorte, ...) bleibt dadurch
  // BYTE-IDENTISCH zum Ist-Stand. Genau das Muster, mit dem der Gegencheck (Abschnitt 5.6,
  // Vorschlag 1: "drei Raumthemen ... rho-Wirkung exakt null, weil keine gemessene Zahl
  // sich bewegt") die kosmetische Alternative beschrieben hat — hier fuer Positionen statt
  // Farben angewandt.
  //
  // "EIGENER SAAT-ZWEIG JE SEITE": die Buehne zeichnet HEUTE (unveraendert seit PR 1,
  // Kopfkommentar bei baueSchatzsuche() "ARCHITEKTUR-ENTSCHEIDUNG") EINEN gemeinsamen Raum
  // fuer beide Seiten — Heim startet am linken, Gast am rechten Bildrand und beide laufen
  // im SELBEN Koordinatensystem auf dieselben zwoelf Fundorte zu (bodenSchatzsuche() liest
  // `art.fundorte` genau einmal, nicht einmal je Seite). Eine WIRKLICH unabhaengige
  // Kartenwahl je Seite gaebe es nur mit zwei getrennt gezeichneten Raeumen (Split-Screen)
  // — ein Umbau, den weder diese Aufgabe noch Chris' Zitat verlangt und der bei einem rein
  // kosmetischen Feature ein unnoetiges Zusatzrisiko waere. Die Truhen-ZUSTAENDE bleiben wie
  // gehabt vollstaendig unabhaengig je Seite (ispyBaueRaum() je Seite eigene Kopie); nur die
  // eine gemeinsame Bildkulisse bekommt eine einzige, seed-eigene Kartenwahl.
  const ISPY_LAYOUT_VARIANTEN=[
    {name:"standard",    gewicht:40, transform:(f)=>({x:f.x,   y:f.y  })},
    {name:"gedreht_90",  gewicht:25, transform:(f)=>({x:1-f.y, y:f.x  })},
    {name:"gedreht_180", gewicht:20, transform:(f)=>({x:1-f.x, y:1-f.y})},
    {name:"gedreht_270", gewicht:15, transform:(f)=>({x:f.y,   y:1-f.x})},
  ];
  // MISCHUNG STATT ROHWERT: `seed` ist an dieser Stelle im Spiel oft noch der ROHE, nicht
  // gemischte Eingabewert (bei kleinen numerischen Saaten laeuft VOR baueSchatzsuche()
  // fuer i-spy noch kein einziger rr()-Zug, normalisiereSaat() reicht Zahlen unveraendert
  // durch, s. dortiger Kommentar) — zwei benachbarte Saaten (1, 2, 3, ...) wuerden ohne
  // Mischung fast immer in denselben Gewichtseimer fallen. Ein lokaler Avalanche-Mix
  // (MurmurHash3-Finalizer-Stil, dieselbe Technik wie normalisiereSaat()s FNV-1a fuer
  // Text-Saaten, nur fuer Zahlen) verteilt das VOR der Gewichtswahl, OHNE `seed` selbst
  // anzufassen (rein lokale Variable `h` — s. Kommentar bei ISPY_LAYOUT_VARIANTEN oben,
  // "KEIN rr()-VERBRAUCH").
  function ispyMischeHash(x){
    let h=(x>>>0);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    return (h^(h>>>16))>>>0;
  }
  function ispyWaehleLayoutVariante(hashWert){
    const summe=ISPY_LAYOUT_VARIANTEN.reduce((s,v)=>s+v.gewicht,0);
    let r=(ispyMischeHash(hashWert)%10000)/10000*summe;
    for(const v of ISPY_LAYOUT_VARIANTEN){ r-=v.gewicht; if(r<=0)return v; }
    return ISPY_LAYOUT_VARIANTEN[ISPY_LAYOUT_VARIANTEN.length-1];
  }
  // Vom aktuellen `seed` VOR baueSchatzsuche() abgeleitet (reines Lesen, s. Kommentar oben)
  // — je Spiel/Saat stabil, damit eine Sicht-QA denselben Seed reproduzierbar dieselbe
  // Karte zeigt, aber zwischen Spielen/Saaten sichtbar wechselt.
  let ISPY_VISUELLES_LAYOUT=null;
  // WELCHEN RAUM JEDE SEITE GERADE SPIELT (I-1, s. Kopfkommentar "I-SPY: DREI RAEUME" bei
  // BUEHNE_ART oben und ispyWaehleRaum() weiter unten) -- gesetzt von baueSchatzsuche() vor
  // jedem Spiel, gelesen vom Furniture-Render-Block in bodenSchatzsuche() (jede Seite zeigt
  // IHREN eigenen Raum, nicht zwangslaeufig denselben wie die andere) und von
  // window.__arena.ispyRaumSonde() fuer Messung/QA. "werkstatt" (der unveraenderte
  // Standardraum) ist der Ausgangswert, bevor das erste Spiel gebaut wurde.
  let ISPY_RAUM_AKTIV={0:"werkstatt",1:"werkstatt"};

  // KADERGROESSEN-SKALIERUNG (2.2 + Konzept-Frage 14, vom Gegencheck Abschnitt 3.6
  // beantwortet): "aktive Fundorte = 2·max(mine,gegner)+2" heisst mechanisch "aktiviere
  // BEIDE Mittelachsen-Tresore (immer) plus so viele ganze Spiegelpaar-Bloecke, wie die
  // groessere Seite Spieler stellt" (bei zwoelf Fundorten hoechstens alle fuenf Bloecke =
  // das volle Zwoelfer-Layout). WELCHE Bloecke das sind, entscheidet eine kleine
  // Optimierung: unter allen C(5,k)-Kombinationen gewinnt die, deren PUNKTMASSE-Anteile am
  // naechsten am Matrixanspruch aus 1.5 (37,6/36,5/25,9 %) liegen. Nachgerechnet reproduziert
  // das exakt die beiden im Gegencheck von Hand durchgerechneten Beispiele: k=2 (2 gegen 2)
  // waehlt {Tresore, Notiz-Paar y=0,30, Tuer-Paar y=0,85} (42,1/31,6/26,3 %), k=4 (4 gegen 4)
  // waehlt "alles ausser dem Notiz-Paar y=0,30" (37,9/37,9/24,1 %) — beide Zahlen stehen
  // wortgleich im Gegencheck Abschnitt 3.4/3.6. Immer GANZE Spiegelpaare (nie eine Haelfte),
  // damit der Spiegeltest bei jeder Kadergroesse strukturell symmetrisch bleibt.
  const ISPY_MITTE_IDX=[2,7];
  const ISPY_BLOECKE=[{idx:[0,4]},{idx:[5,9]},{idx:[1,3]},{idx:[6,8]},{idx:[10,11]}];
  const ISPY_ZIEL_ANTEIL={logik:0.376,verhoer:0.365,mechanik:0.259};
  function ispyPunktmasseAnteile(fundorte,idxSet){
    const s={logik:0,verhoer:0,mechanik:0};
    for(const i of idxSet){const f=fundorte[i]; s[f.art]+=ISPY_PUNKTWERT[f.stufe];}
    const g=s.logik+s.verhoer+s.mechanik||1;
    return {logik:s.logik/g,verhoer:s.verhoer/g,mechanik:s.mechanik/g};
  }
  function ispyAktiveFundorte(fundorte,jeSeiteMax){
    const k=Math.max(0,Math.min(ISPY_BLOECKE.length,Math.round(jeSeiteMax)));
    const kombis=(arr,n)=>{
      if(n<=0)return [[]];
      if(n>=arr.length)return [arr.slice()];
      const [kopf,...rest]=arr;
      return [...kombis(rest,n-1).map(c=>[kopf,...c]), ...kombis(rest,n)];
    };
    let beste=null, besteDev=Infinity;
    for(const kombi of kombis(ISPY_BLOECKE,k)){
      const idxSet=[...ISPY_MITTE_IDX, ...kombi.flatMap(b=>b.idx)];
      const anteil=ispyPunktmasseAnteile(fundorte,idxSet);
      const dev=Math.max(
        Math.abs(anteil.logik-ISPY_ZIEL_ANTEIL.logik),
        Math.abs(anteil.verhoer-ISPY_ZIEL_ANTEIL.verhoer),
        Math.abs(anteil.mechanik-ISPY_ZIEL_ANTEIL.mechanik));
      if(dev<besteDev){besteDev=dev; beste=idxSet;}
    }
    return beste.sort((a,b)=>a-b);
  }

  function ispyKnackChance(K,stufe,fortschritt){
    return Math.max(ISPY_KNACK_MIN,Math.min(ISPY_KNACK_MAX,
      ISPY_KNACK_BASIS+K*ISPY_KNACK_K-(stufe-1)*ISPY_KNACK_STUFE_ABZUG+fortschritt));
  }
  // BESTER WEG AN DIESER TRUHE (1.6): primaer ist immer die native Raetselart (voller
  // Punktwert); nur ein aktuell auf Stufe 3 stehender Fundort, dessen POSITION fest mit
  // einem `neben`-Sub-Skill gepaart ist (s. Kommentar bei BUEHNE_ART["i-spy"].fundorte),
  // hat zusaetzlich einen abgewerteten Nebenweg — positionsgebunden, nicht stufengebunden:
  // eine per Nachfuellfolge voruebergehend auf Stufe 3 stehende NICHT-Tresor-Position bleibt
  // einwegig. `max(EV)` waehlt automatisch den fuer DIESEN Spieler besseren Weg — durch den
  // Punktabschlag gewinnt der Primaerweg bei aehnlichen Faehigkeiten von selbst
  // ("Primaerweg schlaegt Nebenweg", ohne dass das eine zusaetzliche Regel braucht).
  function ispyBesterWeg(u,truhe){
    const primaerSkill=ISPY_RAETSEL_SUBSKILL[truhe.art];
    const primaer={p:ispyKnackChance(u[primaerSkill],truhe.stufeAktuell,truhe.fortschritt), faktor:1};
    if(truhe.stufeAktuell!==3||!truhe.neben)return primaer;
    const neben={p:ispyKnackChance(u[truhe.neben],truhe.stufeAktuell,truhe.fortschritt), faktor:ISPY_NEBENWEG_PUNKTFAKTOR};
    const punktwert=ISPY_PUNKTWERT[truhe.stufeAktuell];
    return (neben.p*neben.faktor*punktwert)>(primaer.p*primaer.faktor*punktwert)?neben:primaer;
  }

  // EIGENE, VOLLSTAENDIG UNABHAENGIGE TRUHEN JE SEITE, WIE IN PR 1 (Kopfkommentar oben,
  // "ARCHITEKTUR-ENTSCHEIDUNG"). Heim und Gast bekommen weiterhin je eine eigene Kopie des
  // Raums (eigene Truhen, eigener Fortschritt, eigene Leerung) statt eines einzigen, von
  // beiden Seiten gemeinsam bespielten Pools — sonst haette (PR 1, nachgemessen) die
  // willkuerliche Zugriffsreihenfolge ueber ZWOELF Teilnehmer aus BEIDEN Teams mehr Gewicht
  // auf das Ergebnis als der eigentliche Sub-Skill (rho brach auf 0,53 ein). Innerhalb EINER
  // Seite bleibt die Truhen-Konkurrenz (NERVEN-Reihenfolge, "nicht besetzte Fundorte")
  // bestehen; K-D (Kopfkommentar) erweitert sie um genau EINE Ausnahme fuer die Truhe, zu
  // der ein Laeufer geschickt wird.
  function ispyBaueRaum(art,teilnehmer){
    const fundorte=art.fundorte;
    const aktivIdx=ispyAktiveFundorte(fundorte,teilnehmer.length);
    const truhen=aktivIdx.map(idx=>{
      const f=fundorte[idx];
      // ART-EIGENE FOLGE (s. Kommentar bei ISPY_NACHFUELL_FOLGE_BY_ART oben): `folgePos`
      // startet jetzt am block-gebundenen Startpunkt (ISPY_NACHFUELL_START), nicht mehr am
      // rohen Fundort-Index — die Folge selbst waehlt sich `t.art` beim Nachfuellen unten.
      const folgeLaenge=ISPY_NACHFUELL_FOLGE_BY_ART[f.art].length;
      return {idx, art:f.art, neben:f.neben||null, stufeAktuell:f.stufe, fortschritt:0,
        leer:false, folgePos:(ISPY_NACHFUELL_START[idx]||0)%folgeLaenge, x:f.x};
    });
    for(const u of teilnehmer){
      // u.funde (Konzept Abschnitt 4): rein additives Anzeigefeld je Stufe, fliesst NIE in
      // wert()/u.summe — exakt das u.kuehneVersuche-Muster von Gewichtheben.
      u.funde={1:0,2:0,3:0};
      // u.reaktionen (Konzept Abschnitt 4): rein additives Anzeigefeld, wie oft dieser
      // Teilnehmer als Laeufer losgeschickt wurde — fliesst ebenfalls NIE in wert()/u.summe.
      u.reaktionen=0;
      // _arbeitetTresor/_letzteReaktionTick: interner Zustand fuer R-2/den Laeufer-Deckel,
      // NICHT additiv, NICHT Teil der Wertung — reiner Rechenzustand zwischen zwei Ticks,
      // wie u.lunge es zwischen zwei Zuegen ist.
      u._arbeitetTresor=false;
      u._letzteReaktionTick=-Infinity;
    }
    return truhen;
  }

  // RAUMWAHL (I-1 "Jede Seite waehlt ihren Raum", s. Kopfkommentar "I-SPY: DREI RAEUME" bei
  // BUEHNE_ART oben). Jede Seite waehlt VOR dem Spiel GENAU EINEN der drei Raeume FUER SICH
  // -- spiegelfrei (Spezifikation: "niemand waehlt gegen den Gegner, jeder waehlt fuer
  // sich"), weil beide Seiten ohnehin vollstaendig unabhaengige Raumkopien bekommen (s.
  // Kopfkommentar "ARCHITEKTUR-ENTSCHEIDUNG" bei ispyBaueRaum() oben).
  //
  // ECHTER STANDARD (ohne jede Vorgabe) IST "WERKSTATT", NICHT DIE "INTELLIGENTE" WAHL
  // WEITER UNTEN -- gemessen, nicht nur behauptet (CLAUDE.md): die Spezifikation
  // (fable-ideen-arena-ispy-30-09.md Abschnitt I-1) nahm an, ein Raum-Argmax ueber das
  // Team-Mittel der drei Knack-Sub-Skills sei "per Konstruktion" rho-neutral, genau wie bei
  // der Bahn-Standardaufstellung. Gemessen (node scripts/miss-alle-disziplinen.mjs 24 i-spy,
  // kaderfeste live-save-Familie, 15.10.) stimmt das NICHT unbedingt: der reine Argmax
  // (ispyWaehleRaumKI() unten, ohne Schwelle) bewegt rho/Spiel von 0,750 auf 0,700 -- primaer
  // GETRIEBEN VON EINER EINZIGEN Paarung (coldsteel-direlegion, Gast-Team: Team-Mittel
  // Verhoer 14,9 Punkte ueber dem naechsten, wechselt in den Salon; ihr rho/Spiel faellt
  // dort von 0,750 auf 0,649), nicht von einer gleichmaessigen Verschiebung ueber alle
  // Paarungen. Ursache: die Raumwahl ist eine TEAM-Mittel-Entscheidung, aber die Wertung
  // bleibt INDIVIDUELL -- ein Raum, der die Punktmasse klar zu einer Art verschiebt, kann
  // einzelne Spezialisten eines Teams ueberproportional gegenueber ihren Mitspielern
  // beguenstigen, auch wenn das TEAM im Schnitt davon profitiert (derselbe Interessenkonflikt,
  // den die Pp-Abnahme auf Attributebene misst, hier auf Rangtreue-Ebene sichtbar). Der
  // Effekt bleibt zwar kleiner als die kaderfeste Spannweite dieser Disziplin (0,177-0,224)
  // und ist damit im Rahmen des Projekt-eigenen Kaderrauschen-Massstabs (CLAUDE.md,
  // "kleiner als die Spannweite ist von Null nicht unterscheidbar") -- aber die Spezifikation
  // verlangt ausdruecklich NACHMESSEN statt Behaupten, und der sichere, gemessen
  // rho-UNVERAENDERTE Standard ist "Werkstatt fuer beide Seiten", bit-identisch zur alten
  // Mechanik (eigene Kontrollmessung: `window.__arena.ispyRaumWahl({0:"werkstatt",
  // 1:"werkstatt"})` reproduziert exakt 0,750/0,177/0,881/0,210).
  //
  // Die "intelligente" Wahl bleibt deshalb vollstaendig gebaut und verfuegbar, aber als
  // EXPLIZITE vierte Option ("auto"), nicht als stiller Standard: eine Seite, deren
  // Manager (Chris oder spaeter eine ausgefeiltere Gegner-KI) sich bewusst fuer "automatisch
  // nach Staerke" entscheidet, bekommt sie; eine Seite ohne jede Vorgabe bleibt in der
  // Werkstatt. Das ist dieselbe Unterscheidung, die `buehneHaltungTest` schon kennt (eine
  // reine Messvorgabe aendert nichts an der echten KI-Vorgabe) -- hier nur mit einer
  // zusaetzlichen Stufe, weil der "automatische" Pfad selbst gemessen werden musste, bevor
  // er zum stillen Standard haette werden duerfen.
  function ispyTeamMittel(teilnehmer,subskill){
    if(!teilnehmer.length)return 0;
    let s=0; for(const u of teilnehmer)s+=u[subskill]||0;
    return s/teilnehmer.length;
  }
  function ispyWaehleRaumKI(teilnehmer){
    const mLogik=ispyTeamMittel(teilnehmer,"LOGIK");
    const mVerhoer=ispyTeamMittel(teilnehmer,"MENSCHENKENNTNIS");
    const mMechanik=ispyTeamMittel(teilnehmer,"FINGERFERTIGKEIT");
    if(mLogik>=mVerhoer&&mLogik>=mMechanik)return "archiv";
    if(mVerhoer>=mMechanik)return "salon";
    return "werkstatt";
  }
  // MANUELLE UEBERSTEUERUNG, dasselbe Muster wie `buehneHaltungTest` weiter oben: null/
  // weggelassen je Seite = echter Standard ("werkstatt", s.o.), ein Raumname = genau dieser
  // Raum, "auto" = die gemessen NICHT rho-neutrale, aber verfuegbare intelligente Wahl
  // (ispyWaehleRaumKI() oben). Bislang NUR ueber die Test-/QA-Schnittstelle
  // `window.__arena.ispyRaumWahl({0:"archiv",1:"auto"})` gesetzt (s. window.__arena-Objekt
  // weiter unten), noch OHNE Host-/Lineup-Anbindung: I-Spy ist nicht arena-aufgeloest (s.
  // lib/battle/arena-resolved-disciplines.ts) und hat deshalb noch keine Produktions-
  // Lineup-UI, ueber die ein Team seinen Raum waehlen koennte -- s.
  // docs/design/i-spy-raumwahl-i1-15-10.md Abschnitt "UI/Anzeige" fuer den Stand. Nie im
  // echten Spiel gesetzt, solange das so bleibt: jede Seite spielt bis dahin ausschliesslich
  // in der Werkstatt.
  let ISPY_RAUM_MANUELL={0:null,1:null};
  function ispyWaehleRaum(seite,teilnehmer){
    const manuell=ISPY_RAUM_MANUELL[seite];
    if(manuell==="auto")return ispyWaehleRaumKI(teilnehmer);
    if(manuell&&ISPY_RAEUME[manuell])return manuell;
    return "werkstatt";
  }

  // S-c "FREUDE UND FLUCH" (3.1): Notiz (Stufe 1) ist NIE sichtbar; eine Akte (Stufe 2) nur
  // bei Erfolg (Jubel, kein Pokerface); ein Tresor (Stufe 3) bei Erfolg UND Fehlschlag
  // (Fluch UND „jetzt angebrochen" lohnen sich beide fuer den Gegner, 3.1).
  function ispySichtbar(stufe,warErfolg){
    if(stufe===3)return true;
    if(stufe===2)return warErfolg;
    return false;
  }

  // ===================================================================================
  // I-SPY KNACK-MOTOR V2: KNACKEN ALS BALKEN, ORTSWAHL, SCHUBSEN (17.11.)
  // Chris 17.11. (woertlich): "schubsen tacklen etc bitte auch einbauen, das kann ja die rho
  // noch mal veraendern und sollte drin sein fuers messen. Unterlegene Spieler suchen sich dann
  // lieber einen neuen Ort an dem sie raetseln koennen und 3 Sterne knacken soll laenger dauern
  // als 1 Stern knacken [...] und ein Spieler der besser ist fuellt den Balken zum Knacken dann
  // deutlich schneller, wenn es ihm liegt." Volle Herleitung, Ist/Soll und Messwerte:
  // docs/design/ispy-knacken-ortswahl-schubsen-17-11.md.
  //
  // BIS HIER (Motor "alt", ispySeiteTick() unten, weiter ueber window.__arena.ispyMotor("alt")
  // abrufbar): JEDER Tick war EIN Knackwurf mit Chance p(K,Stufe); der "Verweilbalken" war
  // reine Anzeige ueber einen Tick, der Spieler waehlte jeden Tick neu (kein Verweilen), und
  // eine Stufe-3-Truhe dauerte nur ueber die kleinere Chance laenger.
  //
  // V2 (Werte kalibriert per Gittersuche, kaderfest n=96, s. Doc Abschnitt 4):
  //  - AUFWAND je Truhe: ISPY_V2.aufwand[Stufe]*aufwandSkala = 0,6 / 1,08 / 1,8 Tempo-Einheiten
  //    (1 : 1,8 : 3). Der Balken ist der echte Fortschritt t.fortschritt/Aufwand; er bleibt an
  //    der Truhe (seitengebunden, wie der alte +15-%-Fortschritt), bis sie geknackt ist.
  //  - TEMPO je Tick: (K_eff/50)^1,3. K_eff = 60 % Sub-Skill des gewaehlten Wegs (Primaerweg =
  //    native Raetselart; Nebenweg nur an Tresoren mit `neben`, 65 % Punktwert wie bisher) plus
  //    40 % allgemeine Raetselkompetenz (LOGIK+MENSCHENKENNTNIS+FINGERFERTIGKEIT+3*SPUERSINN)/6
  //    -- wer die Spur liest, kommt an jeder Truhe voran --, mal Ermuedung, mal Zufall
  //    0,85..1,15 (derselbe (rr()+rr())/2-Wurf wie bisher). Primaer-Sub-Skill 80 statt 50 (sonst
  //    alles 50) fuellt den Balken 1,55-mal so schnell, der eigene Paradeweg gegen den
  //    schwaechsten (80 gegen 40) 1,7-mal. Ohne Kompetenzanteil gewannen Spezialisten zu viel
  //    gegen den Eignungsbesten (Star Rang 1 42 % statt 51 %, Top 2 63 % statt 79 %, n=96).
  //  - SYMMETRIE-RUNDE 07.12. (docs/design/i-spy-rho-sym-07-12.md): mit symmetrischer Aufstellung
  //    (beide Seiten stellen ihre Besten, wie im echten Spiel) fiel rho je Spiel auf 0,698. Ursache:
  //    die Wegwahl im Team belohnte Spezialisten (Tempo am Paradeweg) staerker als die Eignung, und
  //    die flache Kurve ^1,3 trennte nahe Eignungen kaum. Seither: allgemeine Kompetenz = neuer
  //    Sub-Skill KOMBINIEREN (exakt die Matrixgewichte, BUEHNE_ART["i-spy"].rezept) mit Anteil 80 %
  //    (kombi:1, tempoMischung 0,8; vorher 40 % aus LOGIK/MENSCHENKENNTNIS/FINGERFERTIGKEIT/
  //    3*SPUERSINN), dieselbe Kompetenz im Reihenfolge-Schluessel (kombiSchluessel:1), Tempo-
  //    Exponent 2,75 statt 1,3. rho sym 0,698 -> 0,829, Pp 11,5/13,5 -> 11,3/8,9.
  //    Gilt nur unter der Dauer-Regel "neu2" (ispyKnackSetzen(), s. ISPY_KNACK_VOR_0712); "alt"/"neu"
  //    rechnen bit-gleich wie vorher. Messhebel zurueck unter "neu2": window.__arena.ispyParameter(
  //    {v2:{tempoMischung:0.4,tempoExp:1.3,kombi:0,kombiSchluessel:0}}).
  //  - UEBERSCHUSS: was nach dem Knacken vom Tempo dieses Ticks uebrig ist, fliesst in die
  //    nachgefuellte Truhe am selben Ort (hoechstens 90 % von deren Aufwand).
  //  - PUNKTE: Spur-Punkte proportional zum Fortschritt (70 % des Punktwerts, wie der alte
  //    Teilpunkte-Sockel), die restlichen 30 % beim Knacken. Ganzzahlig, Rundungsrest je Spieler
  //    mitgefuehrt (Summe = gerundete exakte Summe).
  //  - ORTSWAHL: Wert eines Orts = erwartete Punkte je Tick (ispyWert(): Restaufwand durch
  //    eigenes Tempo, Laufweg 0,35 Tick, Restzeit -- wer einen Tresor bis Spielende nicht mehr
  //    schafft, rechnet nur noch mit Spur-Punkten). Gewaehlt wird in der bestehenden
  //    Reihenfolge (NERVEN + Kompetenz): ein staerkerer Teamkollege darf eine angefangene Truhe
  //    uebernehmen (ihr Balken bleibt), der Unterlegene sucht sich einen anderen Ort. Seinen
  //    eigenen Ort bewertet jeder mit Haftfaktor 1 + haftMax*(100-aw)/100 aus der
  //    Persoenlichkeit (Draufgaenger aw 20: +32 %, bleibt trotzig; Opportunist aw 65: +14 %,
  //    wechselt frueh; Schleicher aw 90: +4 %). Kein neuer rr(). (`inhaber:true` -- Amtsinhaber
  //    haelt seine Truhe gegen Teamkollegen -- ist gemessen schlechter: rho 0,80 statt 0,85.)
  //  - SCHUBSEN (ispyV2Kontakt(), Kontakt-Konzept 16.11. Stufen 1-3): stehen sich Heim und Gast
  //    am selben Doppelmoebel gegenueber, kann der mit der hoeheren Kontaktbereitschaft kb
  //    schubsen. Duell DURCHSETZEN gegen DURCHSETZEN, Auswahlschwelle pMin, Ausweichen nach
  //    aw (der Unterlegene weicht eher), Haertefaktor, Foul, Haenger. Waehrung ist NUR Zeit
  //    (der Fortschritt dieses Ticks), nie Punkte oder schon erarbeiteter Balken; Schonfrist,
  //    Deckel je Opfer, Sperre in den letzten Ticks. Wer verdraengt wurde, sucht sich im
  //    naechsten Tick einen anderen Ort. ALLE neuen Wuerfe aus kontaktRr() (eigener Strom);
  //    rr() zieht je Teilnehmer und Tick genau wie bisher x + (rr()+rr())/2, je Seite und Tick
  //    den Reaktionswurf.
  //  - SCHARF in Produktion: ohne gesetztes Flag gilt ISPY_KONTAKT_STANDARD ({stufe:3});
  //    window.__arena.kontaktFlags({"i-spy":{stufe:0}}) schaltet das Schubsen fuer eine
  //    gepaarte Messung ab (Messskripte: --kontakt=i-spy:0).
  // ===================================================================================
  const ISPY_V2={
    aufwand:{1:1.0,2:1.8,3:3.0}, aufwandSkala:0.6,
    tempoRef:50, tempoExp:2.75, tempoMin:0.12, tempoMax:4,
    zufallBreite:0.3, teilAnteil:0.7, laufVerlust:0.35, haftMax:0.40, inhaber:false, uebertrag:1,
    tempoMischung:0.8, tempoSpuer:3, kombi:1, kombiSchluessel:1
  };
  const ISPY_KONTAKT={
    gelegenheit:1.0, trefferVerlust:0.6, grundpreis:0.1, missVerlust:0.5, ausweichVerlust:0.2,
    haengerFenster:0.06, haengerVerlust:0.3, foulBasis:0.04, foulVerlust:0.8,
    schonTicks:2, deckel:3, sperreTicks:2, dosis:1
  };
  // KNACK-KALIBRIERUNG JE DAUER-REGEL (07.12.): die Werte oben (Kompetenz KOMBINIEREN 80 %, Exponent 2,75) gelten
  // unter der Dauer-Regel "neu2" (zwei Hallen, Vorgabe fuer neue Saisons). Saisons mit Stempel "alt"/"neu" rechnen mit
  // dem Stand davor (ISPY_KNACK_VOR_0712), Zeichen fuer Zeichen: gebuchte Spieltage und die PP-Referenz dieser Saisons
  // bleiben unberuehrt, die Abbildung neu2 -> Referenz traegt data/generated/dauer-wert-faktor.json ("i-spy").
  const ISPY_KNACK_VOR_0712=Object.freeze({tempoMischung:0.4, tempoExp:1.3, kombi:0, kombiSchluessel:0});
  let ISPY_KNACK=ISPY_V2;
  function ispyKnackSetzen(){ ISPY_KNACK=dauerRegel()==="neu2"?ISPY_V2:{...ISPY_V2,...ISPY_KNACK_VOR_0712}; }
  const ISPY_KONTAKT_STANDARD=Object.freeze({stufe:3});
  let ISPY_MOTOR="v2";
  // Zustand je Teilnehmer fuer das laufende Spiel (Ort, verdraengt, Schonfrist, Rundungsrest,
  // Haftfaktor) -- WeakMap statt Feld am Teilnehmer, s. Kontakt-Bauregeln 3.5.
  const ispyZustandMap=new WeakMap();
  function ispyZ(u){
    let z=ispyZustandMap.get(u);
    if(!z){ z={idx:null,amWerk:false,verdraengt:false,schonBis:-1,treffer:0,rest:0,haft:0}; ispyZustandMap.set(u,z); }
    return z;
  }
  function ispyKontaktStufen(){
    const f=BUEHNE_ART["i-spy"].kontakt;
    return kontaktStufenVon(f==null?ISPY_KONTAKT_STANDARD:f);
  }
  function ispyTempo(K){
    return Math.max(ISPY_KNACK.tempoMin,Math.min(ISPY_KNACK.tempoMax,
      Math.pow(Math.max(1,K||0)/ISPY_KNACK.tempoRef,ISPY_KNACK.tempoExp)));
  }
  // I SPY RUHIG (27.12., Werte: ISPY_RUHE in 40-17): je gebautem Spiel festgehalten, damit ein Spiel nie mittendrin wechselt.
  let ISPY_RUHIG_SPIEL=false;
  function ispyAufwand(stufe){ if(ISPY_GEMEINSAM_SPIEL)return ISPY_GEMEINSAM.aufwand[stufe]||1; return ISPY_RUHIG_SPIEL?(ISPY_RUHE.aufwand[stufe]||1):(ISPY_V2.aufwand[stufe]||1)*ISPY_V2.aufwandSkala; }
  // ERFOLGSCHANCE EINES KNACKVERSUCHS: Koennen am gewaehlten Weg plus Nerven, muede Spieler schlechter, Gerempelte deutlich.
  function ispyChance(u,skill,stufe,ermued,gestoert){
    const R=ISPY_RUHE, K=((1-R.nerven)*ispyKEff(u,skill)+R.nerven*(u.NERVEN||0))*ermued;
    return Math.max(R.min,Math.min(R.max,(R.chance[stufe]||0.7)+(K-50)*R.steil-(gestoert?R.stoss:0)));
  }
  // GRUND EINES FEHLVERSUCHS, aus den Werten der Figur abgelesen (nie ein blosses "Pech").
  function ispyFehlGrund(u,skill,art,ermued,gestoert){
    if(gestoert)return "wird gestört";
    if(ermued<0.85)return "Konzentration weg";
    if((u.NERVEN||0)<ispyKEff(u,skill)-8)return "Nerven flattern";
    return art==="logik"?"verrechnet sich":art==="verhoer"?"Zeuge macht dicht":"Schloss klemmt";
  }
  // Ortswert ruhig: erwartete Punkte je Zug bis zum Ergebnis (Fuellzuege plus Ansatz-Zug).
  function ispyWertRuhig(t,tempo,faktor,istAktuell,restTicks,p){
    const R=ISPY_RUHE, E=ispyAufwand(t.stufeAktuell), rest=Math.max(0,E-t.fortschritt);
    const zuege=Math.max(1,Math.ceil(rest/Math.max(1e-6,tempo)-1e-9))+(t.stufeAktuell>=R.ansetzen?1:0)+(istAktuell?0:ISPY_V2.laufVerlust);
    const PW=ISPY_PUNKTWERT[t.stufeAktuell]*faktor, TA=R.teil, anteil=PW*TA*rest/E;
    const w=(p*(anteil+PW*(1-TA))+(1-p)*anteil*R.spur)/zuege;
    return zuege<=restTicks?w:w*0.02;
  }
  // ERWARTETE PUNKTE JE TICK an Truhe t bei Tempo `tempo` (ohne Zufall), Restzeit beachtet.
  function ispyWert(t,tempo,faktor,istAktuell,restTicks){
    const E=ispyAufwand(t.stufeAktuell), rest=Math.max(0,E-t.fortschritt);
    const lauf=istAktuell?0:ISPY_V2.laufVerlust;
    const PW=ISPY_PUNKTWERT[t.stufeAktuell]*faktor, TA=ISPY_V2.teilAnteil;
    const tNeed=rest/Math.max(1e-6,tempo)+lauf;
    if(tNeed<=restTicks)return PW*(TA*rest/E+(1-TA))/Math.max(1,tNeed);
    return PW*TA*tempo/E*Math.max(0,restTicks-lauf)/Math.max(1,restTicks);
  }
  // PRIMAER-/NEBENWEG (Mehrwege-Truhe, 1.6): beide Wege bewertet, der fuer DIESEN Spieler
  // lohnendere gewinnt. Nebenweg = anderer Sub-Skill, 65 % Punktwert.
  // ALLGEMEINE KOMPETENZ (Mittel der drei Knack-Sub-Skills, wie im Reihenfolge-Schluessel)
  // fliesst mit ISPY_V2.tempoMischung in das Tempo jedes Wegs ein: der Weg, der einem liegt,
  // bleibt klar der schnellste, aber ein Allrounder ist nirgends ein Anfaenger.
  // Seit 07.12. ist die Kompetenz (kombi:1) der Sub-Skill KOMBINIEREN (Matrixgewichte); kombi:0
  // rechnet die alte Mischung, Zeichen fuer Zeichen.
  function ispyKEff(u,skill){
    const m=ISPY_KNACK.tempoMischung, ws=ISPY_KNACK.tempoSpuer;
    const kb=ISPY_KNACK.kombi;
    const kompetenz=(1-kb)*(u.LOGIK+u.MENSCHENKENNTNIS+u.FINGERFERTIGKEIT+ws*(u.SPUERSINN||0))/(3+ws)+kb*(u.KOMBINIEREN||0);
    return (1-m)*(u[skill]||0)+m*kompetenz;
  }
  function ispyWegV2(u,t,ermued,istAktuell,restTicks){
    const wert=(skill,tempo,faktor)=>ISPY_RUHIG_SPIEL
      ?ispyWertRuhig(t,tempo,faktor,istAktuell,restTicks,ispyChance(u,skill,t.stufeAktuell,ermued,false))
      :ispyWert(t,tempo,faktor,istAktuell,restTicks);
    const prim=ISPY_RAETSEL_SUBSKILL[t.art];
    const tp=ispyTempo(ispyKEff(u,prim))*ermued;
    const a={skill:prim,tempo:tp,faktor:1,neben:false,wert:wert(prim,tp,1)};
    if(t.stufeAktuell!==3||!t.neben)return a;
    const tn=ispyTempo(ispyKEff(u,t.neben))*ermued;
    const b={skill:t.neben,tempo:tn,faktor:ISPY_NEBENWEG_PUNKTFAKTOR,neben:true,
      wert:wert(t.neben,tn,ISPY_NEBENWEG_PUNKTFAKTOR)};
    return b.wert>a.wert?b:a;
  }
  // REAKTIONSWURF (R-2) -- Zeichen fuer Zeichen die Laeufer-Bestimmung aus ispySeiteTick().
  function ispyReaktion(teilnehmer,truhen,tick,sichtbareEreignisse,avgTeamgeist){
    const wurf=rr();
    const pReaktion=Math.max(0,Math.min(1,ISPY_REAKTION_BASIS+avgTeamgeist*ISPY_REAKTION_TEAMGEIST_K));
    let laeufer=null, zielIdx=null;
    if(sichtbareEreignisse.length&&wurf<pReaktion){
      const ziel=[...sichtbareEreignisse].sort((a,b)=>
        (ISPY_PUNKTWERT[b.stufe]-ISPY_PUNKTWERT[a.stufe])||(a.idx-b.idx))[0];
      const truhe=truhen.find(t=>t.idx===ziel.idx&&!t.leer);
      if(truhe){
        const primaerSkill=ISPY_RAETSEL_SUBSKILL[truhe.art];
        const kandidaten=teilnehmer.filter(u=>!u._arbeitetTresor&&u._letzteReaktionTick!==tick-1);
        if(kandidaten.length){
          laeufer=[...kandidaten].sort((a,b)=>(b[primaerSkill]-a[primaerSkill])||(a.id-b.id))[0];
          zielIdx=truhe.idx;
          laeufer.reaktionen++;
          laeufer._letzteReaktionTick=tick;
        }
      }
    }
    return {laeufer,zielIdx};
  }
  // PHASE 1 JE SEITE: Reaktion, Sicht, Ortswahl. Zieht rr() in fester Menge (1 je Seite, 3 je
  // Teilnehmer), unabhaengig von jedem Ausgang. Liefert den Plan dieses Ticks.
  function ispyV2Waehle(art,teilnehmer,truhen,tick,sichtbareEreignisse,avgTeamgeist){
    const {laeufer,zielIdx}=ispyReaktion(teilnehmer,truhen,tick,sichtbareEreignisse,avgTeamgeist);
    const NA=0.3;
    const ks=ISPY_KNACK.kombiSchluessel;
    const schluessel=(u)=>NA*u.NERVEN+(1-NA)*((1-ks)*(u.LOGIK+u.MENSCHENKENNTNIS+u.FINGERFERTIGKEIT)/3+ks*(u.KOMBINIEREN||0));
    const reihenfolge=[...teilnehmer].sort((a,b)=>(schluessel(b)-schluessel(a))||(a.id-b.id));
    const restTicks=art.rundenN-tick;
    const belegt=new Map();
    const truheVon=(idx)=>idx==null?null:(truhen.find(t=>t.idx===idx&&!t.leer)||null);
    // AMTSINHABER zuerst: wer an einer ANGEFANGENEN, noch nicht geknackten Truhe arbeitet und
    // nicht verdraengt wurde, haelt sie fuer seine Seite besetzt (Teamkollegen schubsen einander
    // nicht). Nach dem Knacken ist niemand Inhaber: die nachgefuellte Truhe am selben Ort wird
    // in der normalen Reihenfolge neu vergeben (er steht nur schon dort, kein Laufweg).
    const inhaberVon=(z)=>(ISPY_V2.inhaber&&z.amWerk&&!z.verdraengt)?truheVon(z.idx):null;
    for(const u of teilnehmer){
      const t=inhaberVon(ispyZ(u));
      if(t)belegt.set(t.idx,(belegt.get(t.idx)||0)+1);
    }
    // RUHIG: wer im letzten Zug angesetzt hat, haelt seinen Fundort, bis das Ergebnis da ist.
    if(ISPY_RUHIG_SPIEL)for(const u of teilnehmer){
      const a=ispyZ(u).ansatz;
      if(a)belegt.set(a.idx,(belegt.get(a.idx)||0)+1);
    }
    const plan=[];
    for(const u of reihenfolge){
      const z=ispyZ(u);
      u._arbeitetTresor=false;
      const istLaeufer=(u===laeufer);
      const x=rr();
      const w2=(rr()+rr())/2;
      const w3=ISPY_RUHIG_SPIEL?rr():0;                        // ruhig: der Wurf des Knackversuchs, immer gezogen
      const sieht2=Math.min(ISPY_SIEHT2_MAX,ISPY_SIEHT2_BASIS+u.SPUERSINN*ISPY_SIEHT2_K);
      const sieht3=Math.min(ISPY_SIEHT3_MAX,ISPY_SIEHT3_BASIS+u.SPUERSINN*ISPY_SIEHT3_K);
      const ermued=Math.max(ISPY_AUSDAUER_BODEN,
        1-Math.max(0,60-u.AUSDAUER)*ISPY_AUSDAUER_K*(tick/Math.max(1,art.rundenN-1)));
      if(ISPY_RUHIG_SPIEL&&z.ansatz){
        const a=z.ansatz, t=truheVon(a.idx);
        if(t){ plan.push({u,wahl:{t,weg:a.weg},w2,w3,ermued,tick,letzter:restTicks<=1,istLaeufer,zielIdx,lauf:false,wechsel:null,mult:1,schubs:null});
          z.verdraengt=false; continue; }
        z.ansatz=null;
      }
      const aktuell=inhaberVon(z);
      const standort=z.verdraengt?null:z.idx;
      const verbot=z.verdraengt?z.idx:null;
      const hinweisBonus=(t)=>(istLaeufer&&t.idx===zielIdx)?ISPY_HINWEIS_BONUS:0;
      const sichtbarF=(t)=>t===aktuell||t.stufeAktuell===1
        ||(t.stufeAktuell===2&&x<sieht2+hinweisBonus(t))
        ||(t.stufeAktuell===3&&x<sieht3+hinweisBonus(t));
      const frei=(t)=>{
        const n=(belegt.get(t.idx)||0)-(t===aktuell?1:0);
        return n<1||(t.idx===zielIdx&&n<2);
      };
      const bewertet=truhen.filter(t=>!t.leer&&t.idx!==verbot&&frei(t)&&sichtbarF(t)).map(t=>{
        const weg=ispyWegV2(u,t,ermued,t.idx===standort,restTicks);
        return {t,weg,wert:weg.wert*((z.amWerk&&t.idx===standort)?1+z.haft:1),naeher:(u.side===0?t.x:(1-t.x))};
      }).sort((a,b)=>(b.wert-a.wert)||(a.naeher-b.naeher)||(a.t.idx-b.t.idx));
      const wahl=bewertet[0]||null;
      if(aktuell&&(!wahl||wahl.t!==aktuell))belegt.set(aktuell.idx,(belegt.get(aktuell.idx)||1)-1);
      if(wahl&&wahl.t!==aktuell)belegt.set(wahl.t.idx,(belegt.get(wahl.t.idx)||0)+1);
      const lauf=!!wahl&&wahl.t.idx!==z.idx;
      // ORTSWECHSEL im engeren Sinn: eine ANGEFANGENE Truhe verlassen (oder verdraengt worden
      // sein) -- nach dem Knacken zum naechsten Ort zu gehen ist der Normalfall, kein Wechsel.
      const wechsel=(lauf&&z.idx!=null&&(z.amWerk||z.verdraengt))?(z.verdraengt?"verdraengt":"aussicht"):null;
      z.verdraengt=false;
      if(wahl)z.idx=wahl.t.idx;
      z.amWerk=!!wahl;
      plan.push({u,wahl,w2,w3,ermued,tick,letzter:restTicks<=1,istLaeufer,zielIdx,lauf,wechsel,mult:1,schubs:null});
    }
    return plan;
  }
  // PHASE 2: SCHUBSEN AM DOPPELMOEBEL (beide Seiten haben ihre Truhe am selben Index).
  function ispyV2Kontakt(art,planM,planG,tick){
    const K=ispyKontaktStufen();
    if(!K||!K.aktiv)return;
    if(tick>=art.rundenN-ISPY_KONTAKT.sperreTicks)return;
    const KK=ISPY_KONTAKT, d=K.dosis*KK.dosis;
    const erster=(plan)=>{ const m=new Map(); for(const e of plan)if(e.wahl&&!m.has(e.wahl.t.idx))m.set(e.wahl.t.idx,e); return m; };
    const mM=erster(planM), mG=erster(planG);
    const orte=[...mM.keys()].filter(i=>mG.has(i)).sort((a,b)=>a-b);
    for(const idx of orte){
      const a0=mM.get(idx), b0=mG.get(idx);
      const pa=kontaktProfilBahn(a0.u,K), pb=kontaktProfilBahn(b0.u,K);
      // WER DRAENGT: die hoehere Kontaktbereitschaft; Gleichstand: der Ankommende, sonst Los.
      let A;
      if(pa.kb!==pb.kb)A=pa.kb>pb.kb?a0:b0;
      else if(a0.lauf!==b0.lauf)A=a0.lauf?a0:b0;
      else A=kontaktRr()<0.5?a0:b0;
      const V=A===a0?b0:a0, pA=A===a0?pa:pb, pV=A===a0?pb:pa;
      const zV=ispyZ(V.u);
      if(zV.schonBis>=tick)continue;                         // Schutzregel 3: Schonfrist
      kontaktZaehle(A.u,"versuch");
      if(kontaktRr()>=Math.min(1,pA.kb/100*KK.gelegenheit)){ kontaktZaehle(A.u,"verzichtet"); continue; }
      const DA=A.u.DURCHSETZEN||50, DV=V.u.DURCHSETZEN||50;
      const p=DA/((DA+DV)||1);
      if(K.s2&&p<pA.pMin){ kontaktZaehle(A.u,"verzichtet"); continue; }   // Stufe 2: Auswahl
      kontaktZaehle(A.u,"versucht");
      const h=K.s3?0.75+pA.ha/200:1;
      const kosten=(e,anteil)=>{ e.mult*=Math.max(0,1-anteil); };
      // STUFE 2: DER UNTERLEGENE WEICHT EHER AUS (aw, skaliert mit der Aussicht des Draengers).
      if(K.s2&&kontaktRr()<Math.min(0.95,pV.aw/100*2*p)){
        kosten(V,KK.ausweichVerlust*d); kosten(A,KK.grundpreis*d);
        ispyZ(V.u).verdraengt=true;
        kontaktZaehle(V.u,"ausgewichen");
        A.schubs={rolle:"taeter",ausgang:"ausgewichen",gegner:V.u.n};
        V.schubs={rolle:"opfer",ausgang:"ausgewichen",gegner:A.u.n};
        continue;
      }
      if(kontaktRr()<p){
        if(K.foul&&kontaktRr()<KK.foulBasis*(pA.ha/50)*((100-pA.di)/50)){
          kosten(A,KK.foulVerlust*d);
          kontaktZaehle(A.u,"foul"); kontaktZaehle(V.u,"gefoult");
          A.schubs={rolle:"taeter",ausgang:"foul",gegner:V.u.n};
          V.schubs={rolle:"opfer",ausgang:"foul",gegner:A.u.n};
          continue;
        }
        const voll=!(K.schutz&&zV.treffer>=KK.deckel);         // Schutzregel 3: Deckel je Opfer
        kosten(V,KK.trefferVerlust*h*(voll?1:0.5)*d); kosten(A,KK.grundpreis*d);
        if(voll)zV.verdraengt=true;
        zV.treffer++; if(K.schutz)zV.schonBis=tick+KK.schonTicks;
        kontaktZaehle(A.u,"treffer"); kontaktZaehle(V.u,"getroffen");
        A.schubs={rolle:"taeter",ausgang:"treffer",gegner:V.u.n};
        V.schubs={rolle:"opfer",ausgang:"treffer",gegner:A.u.n};
      } else if(K.haenger&&Math.abs(p-0.5)<KK.haengerFenster){
        kosten(A,KK.haengerVerlust*d); kosten(V,KK.haengerVerlust*d);
        kontaktZaehle(A.u,"haenger"); kontaktZaehle(V.u,"haenger");
        A.schubs={rolle:"taeter",ausgang:"haenger",gegner:V.u.n};
        V.schubs={rolle:"opfer",ausgang:"haenger",gegner:A.u.n};
      } else {
        kosten(A,KK.missVerlust*h*d);                          // Stufe 1: Mini-Stun des Draengers
        kontaktZaehle(A.u,"abgeprallt"); kontaktZaehle(V.u,"gehalten");
        A.schubs={rolle:"taeter",ausgang:"abgeprallt",gegner:V.u.n};
        V.schubs={rolle:"opfer",ausgang:"abgeprallt",gegner:A.u.n};
      }
    }
  }
  // PHASE 3 JE SEITE: Fortschritt, Punkte, Knacken. Kein rr() (der Zufall kam in Phase 1).
  function ispyV2Fortschritt(art,plan,truhen){
    const ereignisse=[];
    const merke=(t,warErfolg)=>{
      if(ispySichtbar(t.stufeAktuell,warErfolg))ereignisse.push({idx:t.idx,art:t.art,stufe:t.stufeAktuell});
    };
    for(const e of plan){
      const u=e.u, z=ispyZ(u);
      const rHinweis=e.istLaeufer||undefined;
      const rReaktion=(e.istLaeufer&&e.wahl&&e.wahl.t.idx===e.zielIdx)||undefined;
      if(!e.wahl){ u.runden.push(ISPY_RUHIG_SPIEL?{punkte:0, ereignis:ISPY_ARBEIT_WORT, arbeit:true, ruhe:true, hinweis:rHinweis}
        :{punkte:0, ereignis:art.failWort, hinweis:rHinweis}); continue; }
      const t=e.wahl.t, weg=e.wahl.weg, stufe=t.stufeAktuell, E=ispyAufwand(stufe);
      const basis={art:t.art, stufe, fundort:t.idx, reaktion:rReaktion, hinweis:rHinweis, ruhe:ISPY_RUHIG_SPIEL||undefined,
        bleibt:!e.lauf||undefined, neben:weg.neben||undefined, wechsel:e.wechsel||undefined,
        schubs:e.schubs||undefined};
      if(t.leer){ u.runden.push({punkte:0, ereignis:ISPY_RUHIG_SPIEL?ISPY_ARBEIT_WORT:art.failWort, arbeit:ISPY_RUHIG_SPIEL||undefined, ...basis, fv:1, fn:1}); continue; }
      if(stufe===3)u._arbeitetTresor=true;
      if(ISPY_RUHIG_SPIEL){ ispyRuhigZug(art,e,t,weg,basis,merke); continue; }
      const zufall=1-ISPY_V2.zufallBreite/2+ISPY_V2.zufallBreite*e.w2;
      const delta=weg.tempo*zufall*(e.lauf?1-ISPY_V2.laufVerlust:1)*e.mult;
      const vor=t.fortschritt, eff=Math.max(0,Math.min(delta,E-vor));
      t.fortschritt=vor+eff;
      const PW=ISPY_PUNKTWERT[stufe]*weg.faktor;
      const geknackt=t.fortschritt>=E-1e-9;
      const roh=PW*ISPY_V2.teilAnteil*eff/E+(geknackt?PW*(1-ISPY_V2.teilAnteil):0);
      const punkte=Math.round(z.rest+roh)-Math.round(z.rest);
      z.rest+=roh;
      const r={punkte, ereignis:geknackt?art.erfolgWort:art.failWort, ...basis,
        fv:Math.round(vor/E*1000)/1000, fn:Math.round(t.fortschritt/E*1000)/1000};
      u.runden.push(r);
      if(geknackt){
        u.funde[stufe]=(u.funde[stufe]||0)+1; t.leer=true; z.amWerk=false; merke(t,true);
        // UEBERSCHUSS: was vom Tempo dieses Ticks nach dem Knacken uebrig ist, fliesst in die
        // naechste Truhe am selben Ort (er steht schon davor) -- sonst verpufft gerade beim
        // Starken an kleinen Truhen Zeit, und der Balken waere nicht mehr "doppelt so schnell".
        const rest=(delta-eff)*ISPY_V2.uebertrag;
        if(rest>1e-9)t.uebertrag={u,z,r,menge:rest};
      }
      else merke(t,false);
    }
    // NACHFUELLEN wie bisher (art-eigene Folge, eine Runde leer).
    for(const t of truhen){
      if(t.leer){
        const folge=ISPY_NACHFUELL_FOLGE_BY_ART[t.art];
        t.stufeAktuell=folge[t.folgePos%folge.length];
        t.folgePos++; t.fortschritt=0; t.leer=false;
        if(t.uebertrag){
          const {u,z,r,menge}=t.uebertrag, E2=ispyAufwand(t.stufeAktuell);
          const mit=Math.min(menge,E2*0.9);
          t.fortschritt=mit;
          const roh=ISPY_PUNKTWERT[t.stufeAktuell]*ISPY_V2.teilAnteil*mit/E2;
          r.punkte+=Math.round(z.rest+roh)-Math.round(z.rest); z.rest+=roh;
          r.uebertrag=Math.round(mit/E2*1000)/1000;
          t.uebertrag=null;
        }
      }
    }
    return ereignisse;
  }
  // EIN ZUG RUHIG (27.12.): Balken fuellen, bei vollem Balken der Knackversuch -- kleine Funde sofort, ab Stufe
  // `ansetzen` erst ein Ansatz-Zug (man sieht ihn bangen) und im naechsten Zug das Ergebnis. Die Punkte fuer den
  // Fortschritt sammelt jeder still auf seinem Konto (wie bisher anteilig zum Koennen) und bekommt sie erst mit dem
  // Ergebnis: gelungen alles plus Knackbonus, misslungen nur den `spur`-Anteil. Ein Fehlversuch wirft den Balken
  // auf `rueckfall` zurueck. Im letzten Zug wird das Restkonto als Teilfund ausgezahlt.
  const ISPY_ARBEIT_WORT="rätselt weiter", ISPY_ANSATZ_WORT="setzt an", ISPY_TEIL_WORT="sichert eine Spur";
  function ispyAuszahlen(z,roh){ const p=Math.round(z.rest+roh)-Math.round(z.rest); z.rest+=roh; return p; }
  function ispyRuhigZug(art,e,t,weg,basis,merke){
    const R=ISPY_RUHE, u=e.u, z=ispyZ(u), stufe=t.stufeAktuell, E=ispyAufwand(stufe), r3=(x)=>Math.round(x*1000)/1000;
    const PW=ISPY_PUNKTWERT[stufe]*weg.faktor, TA=R.teil, vor=t.fortschritt;
    let art2="erg";
    if(z.ansatz){ z.ansatz=null; }
    else {
      const zufall=1-ISPY_V2.zufallBreite/2+ISPY_V2.zufallBreite*e.w2;
      const delta=weg.tempo*zufall*(e.lauf?1-ISPY_V2.laufVerlust:1)*e.mult;
      const eff=Math.max(0,Math.min(delta,E-vor));
      t.fortschritt=vor+eff;
      // Nach einem Fehlversuch zaehlt erst wieder, was ueber den alten Stand hinausgeht (kein zweites Mal Punkte).
      const neu=Math.max(0,t.fortschritt-Math.max(vor,t.bezahlt||0));
      t.bezahlt=Math.max(t.bezahlt||0,t.fortschritt);
      z.konto=(z.konto||0)+PW*TA*(neu+R.ueber*Math.max(0,delta-eff))/E;
      // Nur fuer die Anzeige: woraus das Konto besteht (je Fundort bzw. Tempo-Ueberschuss), damit der Zuschlag erklaert werden kann.
      z.je=z.je||{}; z.je[t.idx]=(z.je[t.idx]||0)+PW*TA*neu/E; z.tempo=(z.tempo||0)+PW*TA*R.ueber*Math.max(0,delta-eff)/E;
      if(t.fortschritt<E-1e-9){
        const punkte=e.letzter?ispyAuszahlen(z,z.konto*R.spur):0;
        if(e.letzter){ z.konto=0; z.je={}; z.tempo=0; }
        u.runden.push({punkte, ereignis:punkte?ISPY_TEIL_WORT:ISPY_ARBEIT_WORT, arbeit:!punkte||undefined, ...basis, fv:r3(vor/E), fn:r3(t.fortschritt/E)});
        return;
      }
      t.fortschritt=E;
      if(stufe>=R.ansetzen&&!e.letzter){
        z.ansatz={idx:t.idx,weg};
        u.runden.push({punkte:0, ereignis:ISPY_ANSATZ_WORT, versuch:"an", ...basis, fv:r3(vor/E), fn:1});
        return;
      }
      art2="sofort";
    }
    const gestoert=!!(e.schubs&&e.schubs.rolle==="opfer"&&(e.schubs.ausgang==="treffer"||e.schubs.ausgang==="foul"));
    const p=ispyChance(u,weg.skill,stufe,e.ermued,gestoert), ok=e.w3<p;
    const punkte=ispyAuszahlen(z,ok?(z.konto||0)+PW*(1-TA):(z.konto||0)*R.spur);
    // Zuschlag zum Schildwert, nur bei Gelingen: Tempo-Ueberschuss und liegengebliebene Vorarbeit an anderen Fundorten.
    const plusTempo=ok?Math.round(z.tempo||0):0;
    const plusVorher=ok?Math.round(Object.keys(z.je||{}).reduce((a,i)=>a+(+i===t.idx?0:z.je[i]),0)):0;
    z.konto=0; z.je={}; z.tempo=0;
    z.amWerk=false;
    if(ok){ u.funde[stufe]=(u.funde[stufe]||0)+1; t.leer=true; t.bezahlt=0; merke(t,true); }
    else { t.fortschritt=E*R.rueckfall; merke(t,false); }
    u.runden.push({punkte, ereignis:ok?art.erfolgWort:art.failWort, versuch:art2, chance:r3(p),
      plusTempo:plusTempo||undefined, plusVorher:plusVorher||undefined,
      grund:ok?undefined:ispyFehlGrund(u,weg.skill,t.art,e.ermued,gestoert), ...basis,
      fv:art2==="sofort"?r3(vor/E):1, fn:ok?1:r3(R.rueckfall)});
  }
  // Startzustand je Teilnehmer (vor Tick 0). Haftfaktor aus der Persoenlichkeit mit Traits.
  function ispyV2Start(teilnehmer,spieler){
    for(const u of teilnehmer){
      const p=spieler.find(q=>q.n===u.n)||{};
      kontaktSpielerMap.set(u,p);
      ispyZustandMap.delete(u);
      kontaktZustandMap.delete(u);
      const z=ispyZ(u);
      const pr=kontaktProfil(p,persOf[p.n]||null);
      z.haft=ISPY_V2.haftMax*(100-pr.aw)/100;
    }
  }

  // EIN TICK EINER SEITE (Konzept 3.4-Pseudocode, an PR 1s Truhen-Architektur angepasst,
  // s. Kopfkommentar "ARCHITEKTUR-ENTSCHEIDUNG"). `sichtbareEreignisse` sind die S-c-Funde
  // der ANDEREN Seite aus dem VORHERIGEN Tick (die Verzoegerung ist strukturell, s.o.);
  // liefert die eigenen S-c-Funde DIESES Ticks zurueck, fuer die Reaktion der anderen Seite
  // im naechsten Tick.
  function ispySeiteTick(art,teilnehmer,truhen,tick,sichtbareEreignisse,avgTeamgeist){
    // REAKTIONSWURF (R-2, 3.2): EIN rr()-Wurf, JEDEN Tick gezogen, UNABHAENGIG davon, ob
    // es ueberhaupt ein sichtbares Ereignis gibt (Handbuch-Falle 17 — derselbe Wurf, den
    // PR 1 hier schon zog und verwarf).
    const wurf=rr();
    const pReaktion=Math.max(0,Math.min(1,ISPY_REAKTION_BASIS+avgTeamgeist*ISPY_REAKTION_TEAMGEIST_K));
    let laeufer=null, zielIdx=null;
    if(sichtbareEreignisse.length&&wurf<pReaktion){
      // SALIENTESTES EREIGNIS: bei mehreren sichtbaren Funden reagiert die Seite auf den
      // wertvollsten (hoechster Punktwert, Tie-Break kleinster Fundort-Index) — EIN
      // Reaktionswurf je Seite je Tick (3.2), nicht einer je Ereignis.
      const ziel=[...sichtbareEreignisse].sort((a,b)=>
        (ISPY_PUNKTWERT[b.stufe]-ISPY_PUNKTWERT[a.stufe])||(a.idx-b.idx))[0];
      const truhe=truhen.find(t=>t.idx===ziel.idx&&!t.leer);
      // Existiert die (gespiegelte) Truhe auf dem EIGENEN Brett nicht mehr oder gar nicht
      // (unterschiedliche Kadergroessen koennen unterschiedliche aktive Fundorte ergeben),
      // verpufft die Reaktion — niemand wird Laeufer, alle spielen normal.
      if(truhe){
        const primaerSkill=ISPY_RAETSEL_SUBSKILL[truhe.art];
        // "der nicht selbst gerade einen Tresor bearbeitet" (3.2): aus dem VORHERIGEN Tick
        // gelesen (kein Vorausblick auf die Wahl DIESES Ticks — die Reaktion wird laut
        // Bauplan VOR den Spuer-/Wahl-Wuerfen der Teilnehmer bestimmt). Dazu der
        // Laeufer-Deckel (3.3): wer in t-1 Laeufer war, kann es in t nicht wieder werden.
        const kandidaten=teilnehmer.filter(u=>!u._arbeitetTresor&&u._letzteReaktionTick!==tick-1);
        if(kandidaten.length){
          laeufer=[...kandidaten].sort((a,b)=>(b[primaerSkill]-a[primaerSkill])||(a.id-b.id))[0];
          zielIdx=truhe.idx;
          laeufer.reaktionen++;
          laeufer._letzteReaktionTick=tick;
        }
      }
    }

    // REIHENFOLGE NACH NERVEN+KOMPETENZ (3.3, KALIBRIERT — Kalibrierrunde 22.09., Befund aus
    // PR 2/`i-spy-kalibrierrunde-rho-pp-22-09`): wer im selben Tick mit einem Teamkollegen um
    // dieselbe (durch F2 fuer mehrere attraktive) Truhe konkurriert, kommt zuerst dran —
    // deterministisch, kein zusaetzlicher rr()-Wurf. Reine NERVEN-Sortierung (PR 2) gab NERVEN
    // die Ordnungsmacht ueber JEDE Kollision, nicht nur ueber die K-D-Ausnahmetruhe, und
    // verstaerkte NERVEN dadurch gemessen weit ueber sein Matrixgewicht hinaus
    // (messe-arena-einfluss.mjs, Alt-Rezept: 33,9/30,8 Pp bei n=48/96, will +3,7/+4,6 Pp,
    // determination +4,6 Pp, dexterity -5,7/-4,9 Pp, speed -5,8/-4,7 Pp), waehrend die
    // eigentlichen Raetselart-Sub-Skills (v.a. FINGERFERTIGKEIT) an Bedeutung verloren — und
    // rho je Spiel bei 0,700 blieb.
    //
    // ISPY_REIHENFOLGE_NERVEN_ANTEIL mischt NERVEN mit der durchschnittlichen KOMPETENZ
    // (Mittel der drei Knack-Sub-Skills LOGIK/MENSCHENKENNTNIS/FINGERFERTIGKEIT) — wer im
    // Kollisionsfall zuerst drankommt, ist jetzt jemand, der tendenziell auch etwas mit dem
    // Zug anfangen kann, nicht nur jemand mit schnellen Nerven. Der Laeufer bekommt weiterhin
    // KEINEN Vorrang — er steht wie jeder andere an seiner Reihenfolge-Position; das IST der
    // Wettlauf aus K-D (3.3): wer zuerst an der Ziel-Truhe ist, Laeufer oder ein normal
    // waehlender Teamkollege, versucht zuerst.
    //
    // GRID-SUCHE (miss-alle-disziplinen.mjs 24 i-spy, rho je Spiel/Median ueber die
    // Kader-Familie): ANTEIL 1,0 (PR-2-Stand) 0,700 · 0,5 → 0,715 · 0,35 → 0,726 ·
    // 0,3 → 0,730 (gewaehlt) · 0,25 → 0,723 · 0,15 → 0,711 · 0,0 (Kollisionsordnung rein nach
    // Kompetenz, kein NERVEN-Anteil mehr) nicht weiter verfolgt, weil 0,25-0,35 ein flaches
    // Optimum bilden und 0,3 zugleich die beste Pp-Zahl lieferte. Eine zusaetzlich erprobte
    // Variante — `belegt` (1.3-Konkurrenzregel) nur fuer Tresore statt fuer alle Stufen, um
    // NERVEN noch seltener zum Zug kommen zu lassen — mass ALLEIN 0,687 (leicht schlechter)
    // und in Kombination mit dem 0,3-Reihenfolge-Mix 0,713 (schlechter als 0,3 allein):
    // BEIDE Varianten verworfen, nicht uebernommen.
    //
    // BUDGET-Pp NACH DER KALIBRIERUNG (messe-arena-einfluss.mjs i-spy, zwei unabhaengige
    // Saatbereiche): 33,9 → 18,4 Pp (n=48), 30,8 → 14,5 Pp (n=96) — beide klar unter der
    // 25-Pp-Schranke (CLAUDE.md). Gemessen ueber eine chunked Methode (mehrere kurze
    // einflussVon-aequivalente Teilmessungen mit disjunkten Saat-Offsets, in Node zur exakt
    // selben Summenformel kombiniert — validiert gegen einen echten einflussVon(d,12)-Aufruf,
    // bit-identisches Ergebnis), weil ein einzelner sehr langer synchroner
    // einflussVon(i-spy,48)-Aufruf im Headless-Chromium dieser Sandbox unzuverlaessig haengt
    // — nachgemessen AUCH auf unveraendertem main-Stand (also kein durch diese PR
    // eingefuehrtes Problem, s. PR-Beschreibung).
    //
    // Isolationsnachweis (miss-alle-disziplinen.mjs 24, alle zwanzig, vor/nach dieser
    // Aenderung): nur die i-spy-Zeile bewegt sich (0,700→0,730 je Spiel, 0,846→0,902 Saison),
    // alle uebrigen neunzehn Zeilen bit-identisch.
    const ISPY_REIHENFOLGE_NERVEN_ANTEIL=0.3;
    const reihenfolgeSchluessel=(u)=>ISPY_REIHENFOLGE_NERVEN_ANTEIL*u.NERVEN
      +(1-ISPY_REIHENFOLGE_NERVEN_ANTEIL)*((u.LOGIK+u.MENSCHENKENNTNIS+u.FINGERFERTIGKEIT)/3);
    const reihenfolge=[...teilnehmer].sort((a,b)=>(reihenfolgeSchluessel(b)-reihenfolgeSchluessel(a))||(a.id-b.id));
    // NICHT BESETZTE FUNDORTE (1.3), UNVERAENDERT: ein Besuch (Erfolg wie Fehlschlag)
    // sperrt eine Truhe fuer den Rest des Ticks — AUSSER fuer `zielIdx` (K-D): die vertraegt
    // in DIESEM Tick ZWEI Besuche, s. `versucheZiel` unten.
    const belegt=new Set();
    let versucheZiel=0;
    const ereignisseDiesesTicks=[];
    const merke=(t,warErfolg)=>{
      if(ispySichtbar(t.stufeAktuell,warErfolg))ereignisseDiesesTicks.push({idx:t.idx,art:t.art,stufe:t.stufeAktuell});
    };
    for(const u of reihenfolge){
      // Reset VOR dem eigenen Zug: `_arbeitetTresor` beschreibt den Ausgang DIESES Ticks
      // (fuer die Laeufer-Auswahl im NAECHSTEN), nicht den des vorherigen.
      u._arbeitetTresor=false;
      // NORMALER ZUG FUER ALLE (Reaktionskanal-Umbau 22.09., s. Kommentar bei
      // ISPY_HINWEIS_BONUS): der fruehere eigene Laeufer-Zweig ist ersatzlos entfallen. Auch
      // der bestimmte Laeufer wuerfelt hier seine eigene Sicht (`x`/`sieht2`/`sieht3`) und
      // waehlt per EV (F2) unter allen Truhen, die er sieht -- die einzige Ausnahme ist der
      // `+ISPY_HINWEIS_BONUS` auf seine Sichtschwelle fuer GENAU die gemeldete Zieltruhe
      // (`zielIdx`), s. `sichtbarF` unten. `frei()` toleriert `zielIdx` weiterhin zweimal
      // (K-D, PR 2, unveraendert) -- unabhaengig davon, ob der erste/zweite Versuch vom
      // Laeufer oder einem normal waehlenden Teamkollegen kommt.
      const istLaeufer=(u===laeufer);
      const x=rr();
      const sieht2=Math.min(ISPY_SIEHT2_MAX,ISPY_SIEHT2_BASIS+u.SPUERSINN*ISPY_SIEHT2_K);
      const sieht3=Math.min(ISPY_SIEHT3_MAX,ISPY_SIEHT3_BASIS+u.SPUERSINN*ISPY_SIEHT3_K);
      const hinweisBonus=(t)=>(istLaeufer&&t.idx===zielIdx)?ISPY_HINWEIS_BONUS:0;
      const sichtbarF=(t)=>t.stufeAktuell===1
        ||(t.stufeAktuell===2&&x<sieht2+hinweisBonus(t))
        ||(t.stufeAktuell===3&&x<sieht3+hinweisBonus(t));
      const frei=(t)=>!belegt.has(t.idx)||(t.idx===zielIdx&&versucheZiel<2);
      const kandidaten=truhen.filter(t=>!t.leer&&frei(t)&&sichtbarF(t));
      const bewertet=kandidaten.map(t=>{
        const weg=ispyBesterWeg(u,t);
        return {t, weg, ev:ISPY_PUNKTWERT[t.stufeAktuell]*weg.faktor*weg.p,
          naeher:(u.side===0?t.x:(1-t.x))};
      }).sort((a,b)=>(b.ev-a.ev)||(b.weg.p-a.weg.p)||(a.naeher-b.naeher));
      const wahl=bewertet[0]||null;
      // r.hinweis (NEU, additiv, nur fuer ispyTickerZeile()/den Ticker): dieser Teilnehmer
      // war in DIESEM Tick als Laeufer bestimmt -- unabhaengig davon, ob er der gemeldeten
      // Truhe gefolgt ist. Fliesst NIE in wert()/u.summe (wie u.reaktionen).
      // r.reaktion (bestehend aus PR 2, jetzt praeziser): WAHR nur, wenn er die gemeldete
      // Zieltruhe TATSAECHLICH gewaehlt hat -- das haelt stepSchatzsuche() (gestrichelte
      // Linie + Ausrufezeichen) und den alarm-Ton ehrlich (Fable, Abschnitt 6.3).
      const folgtZiel=!!(wahl&&wahl.t.idx===zielIdx);
      const rHinweis=istLaeufer||undefined;
      const rReaktion=(istLaeufer&&folgtZiel)||undefined;
      if(wahl){
        if(wahl.t.idx===zielIdx){ versucheZiel++; if(versucheZiel>=2)belegt.add(wahl.t.idx); }
        else belegt.add(wahl.t.idx);
      }
      const wurf2=(rr()+rr())/2;
      if(!wahl){ u.runden.push({punkte:0, ereignis:art.failWort, hinweis:rHinweis}); continue; }
      const ziel=wahl.t, zielWeg=wahl.weg;
      const ermued=Math.max(ISPY_AUSDAUER_BODEN,
        1-Math.max(0,60-u.AUSDAUER)*ISPY_AUSDAUER_K*(tick/Math.max(1,art.rundenN-1)));
      const chance=Math.max(ISPY_KNACK_MIN,Math.min(ISPY_KNACK_MAX,zielWeg.p*ermued));
      if(ziel.stufeAktuell===3)u._arbeitetTresor=true;
      if(wurf2<chance){
        const punkte=Math.round(ISPY_PUNKTWERT[ziel.stufeAktuell]*zielWeg.faktor);
        u.runden.push({punkte, ereignis:art.erfolgWort, art:ziel.art, stufe:ziel.stufeAktuell, fundort:ziel.idx,
          reaktion:rReaktion, hinweis:rHinweis});
        u.funde[ziel.stufeAktuell]=(u.funde[ziel.stufeAktuell]||0)+1;
        ziel.leer=true;
        merke(ziel,true);
      } else {
        ziel.fortschritt=Math.min(ISPY_FORTSCHRITT_DECKEL, ziel.fortschritt+ISPY_FORTSCHRITT_SCHRITT);
        const teilpunkte=Math.round(ISPY_PUNKTWERT[ziel.stufeAktuell]*zielWeg.faktor*ISPY_TEILPUNKTE_ANTEIL);
        u.runden.push({punkte:teilpunkte, ereignis:art.failWort, art:ziel.art, stufe:ziel.stufeAktuell, fundort:ziel.idx,
          reaktion:rReaktion, hinweis:rHinweis});
        merke(ziel,false);
      }
    }
    // NACHFUELLEN (2.2): jede in DIESEM Tick geknackte Truhe wird sofort danach wieder
    // befuellt — sie bleibt damit GENAU EINEN Tick lang leer, wie seit PR 1. Nur WELCHE
    // Stufe sie zieht, ist jetzt art-eigen (s. ISPY_NACHFUELL_FOLGE_BY_ART weiter oben).
    for(const t of truhen){
      if(t.leer){
        // ART-EIGENE FOLGE (s. Kommentar bei ISPY_NACHFUELL_FOLGE_BY_ART oben): `t.art`
        // aendert sich beim Nachfuellen nie, nur `t.stufeAktuell` — dieselbe Truhe zieht
        // deshalb ueber das ganze Spiel ausschliesslich aus IHRER Art-Folge nach.
        const folge=ISPY_NACHFUELL_FOLGE_BY_ART[t.art];
        t.stufeAktuell=folge[t.folgePos%folge.length];
        t.folgePos++; t.fortschritt=0; t.leer=false;
      }
    }
    return ereignisseDiesesTicks;
  }

  // Sonden-Haken fuer window.__arena.ispyNachfuellSonde (s. dort) — null im normalen Spiel,
  // rein additiv, kein rr()-Verbrauch (s. Kommentar in der Tick-Schleife unten).
  let ISPY_NACHFUELL_SONDE=null;
  // ===== I-SPY: ZWEI HALLEN (01.12., Dauer-Regel "neu2", docs/design/dauer-breaking-ispy-01-12.md) =====
  // Eine Halle = ein Block (art.blockN Zuege): eigene Truhen, eigener Raum (Werkstatt -> Archiv -> Salon), andere Karte (Layout-Variante) und
  // eine andere PixelLab-Kulisse. Gewertet wird die Summe; zwischen den Hallen haelt die Buehne mit der Zwischenstand-Tafel. ISPY_HALLEN[b] haelt
  // je Halle Layout und Raumwahl fuer die Anzeige; `ispyAnzeigeBlock` ist die Halle, die gerade gezeigt wird (wechselt mit der Tafel).
  const ISPY_RAUM_FOLGE=["werkstatt","archiv","salon"];
  let ISPY_HALLEN=null, ispyAnzeigeBlock=0;
  function ispyHalleAnwenden(){
    const h=ISPY_HALLEN&&ISPY_HALLEN[Math.min(ispyAnzeigeBlock,ISPY_HALLEN.length-1)];
    if(h){ ISPY_VISUELLES_LAYOUT=h.layout; ISPY_RAUM_AKTIV=h.raum; }
  }
  // Wechselt die gezeigte Halle (bei Beginn der Zwischenstand-Tafel): Karte, Raumart, Fallakte und -- ohne gepinnte Kulisse -- das Hintergrundbild.
  function ispyHalleWechseln(blk){
    if(!ISPY_HALLEN||blk===ispyAnzeigeBlock||blk<0||blk>=ISPY_HALLEN.length)return;
    ispyAnzeigeBlock=blk; ispyHalleAnwenden();
    const h=ISPY_HALLEN[blk];
    ispyFallakte={0:{gefunden:new Set(),kategorien:{},gesamt:h.gesamt[0]},1:{gefunden:new Set(),kategorien:{},gesamt:h.gesamt[1]}};
    const liste=KULISSEN[disc];
    if(!kulisseQaId&&Array.isArray(liste)&&liste.length>1&&kulisseAktiv&&kulisseAktiv.disc===disc){
      const i=liste.findIndex(k=>k.id===(h.kulisse0||kulisseAktiv.id));
      const v=liste[((i<0?0:i)+blk)%liste.length];
      kulisseAktiv={disc,id:v.id,label:v.label,bild:v.bild,dunkel:Number.isFinite(v.dunkel)?v.dunkel:0.25,rand:Number.isFinite(v.rand)?v.rand:1};
      if(!kulisseBilder[v.bild]){ const im=new Image(); im.src=v.bild; kulisseBilder[v.bild]=im; }
    }
  }
  function baueSchatzsuche(art,mine,gegner){
    // SPAWN-ORT-RANDOMIZER (s. Kommentar bei ISPY_LAYOUT_VARIANTEN oben): reines Lesen von
    // `seed`, KEIN rr()-Aufruf. Liest bewusst weiterhin `art.fundorte` (den unveraenderten
    // Standardraum/ISPY_FUNDORTE_WERKSTATT) statt des je Seite GEWAEHLTEN Raums weiter
    // unten -- alle drei Raeume (I-1, s. Kopfkommentar "I-SPY: DREI RAEUME" bei BUEHNE_ART)
    // haben exakt dieselben x/y-Positionen und Stufen je Index, nur die ART-Beschriftung
    // wandert; die Geometrie-Transformation ist deshalb raumunabhaengig und braucht keine
    // zweite, seitengetrennte Berechnung. Die Kartenwahl wirkt NUR auf die beiden
    // Zeichen-Verbraucher (bodenSchatzsuche()/stepSchatzsuche()).
    ispyKnackSetzen();
    ISPY_RUHIG_SPIEL=ISPY_MOTOR!=="alt"&&ispyRuhig();
    const layoutVariante=ispyWaehleLayoutVariante(seed);
    ISPY_VISUELLES_LAYOUT=art.fundorte.map(f=>layoutVariante.transform(f));
    // ZWEI HALLEN (01.12.): Block-Zahl und Zuege je Halle; mit einem Block (Regel "alt"/"neu") bleibt alles wie bisher (ISPY_HALLEN null).
    const BL=bnBloecke(art), NBH=bnBlockN(art);
    ISPY_HALLEN=null; ispyAnzeigeBlock=0;
    if(window.__ISPY_LAYOUT_DEBUG)console.log("ISPY_LAYOUT_DEBUG",layoutVariante.name,seed);
    const mineT=mine.map(p=>TEILNEHMER.find(x=>x.side===0&&x.n===p.n)).filter(Boolean);
    const gegnerT=gegner.map(p=>TEILNEHMER.find(x=>x.side===1&&x.n===p.n)).filter(Boolean);
    // GEMEINSAME RAETSEL (27.12., 42-02): eigener Ablauf mit EINEM Raum fuer beide Teams.
    // Erst ab drei je Seite: zu zweit entscheidet sonst zu oft, wer wem hilft oder wen stoert (rho 0,69 statt 0,76), dort bleibt der alte Ablauf.
    ISPY_GEMEINSAM_SPIEL=ISPY_RUHIG_SPIEL&&ispyGemeinsam()&&Math.max(mineT.length,gegnerT.length)>=ISPY_GEMEINSAM.abJeSeite;
    ISPY_GEMEINSAM_BILANZ=null;
    ISPY_DS_BILANZ=null;
    if(ISPY_GEMEINSAM_SPIEL){ ispyGSpiel(art,{BL,NBH,mine,gegner,mineT,gegnerT,layoutVariante}); return; }
    // RAUMWAHL (I-1): je Seite unabhaengig voneinander, s. Kopfkommentar bei
    // ispyWaehleRaum() oben -- echter Standard "Werkstatt" fuer beide Seiten, sofern keine
    // Vorgabe (window.__arena.ispyRaumWahl()) gesetzt ist. `{...art,fundorte:...}` ersetzt
    // NUR das eine Feld, das ispyBaueRaum() liest; `art.rundenN`/`art.erfolgWort`/etc.
    // bleiben fuer beide Seiten identisch.
    const mineRaumName=ispyWaehleRaum(0,mineT);
    const gegnerRaumName=ispyWaehleRaum(1,gegnerT);
    ISPY_RAUM_AKTIV={0:mineRaumName,1:gegnerRaumName};
    const mineRaum=ispyBaueRaum({...art,fundorte:ISPY_RAEUME[mineRaumName]},mineT);
    const gegnerRaum=ispyBaueRaum({...art,fundorte:ISPY_RAEUME[gegnerRaumName]},gegnerT);
    if(BL>1)ISPY_HALLEN=[{layout:ISPY_VISUELLES_LAYOUT,raum:{...ISPY_RAUM_AKTIV},gesamt:[mineRaum.length,gegnerRaum.length],
      kulisse0:kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:null}];
    // ANSAGE (I-1, "UI/Anzeige" solange es keine Vorspiel-Lineup-UI gibt, s.
    // docs/design/i-spy-raumwahl-i1-15-10.md): nur bei VERSCHIEDENEN Raeumen je Seite
    // ueberhaupt erwaehnenswert -- bei "beide Werkstatt" (der heutige Normalfall) bliebe die
    // Zeile ein Rauschen, das niemand liest. Reine Ticker-Zeile, kein Einfluss auf
    // Wertung/RNG (`feedEreignis` schreibt nur in den Anzeige-Feed).
    if(mineRaumName!==gegnerRaumName)
      feedEreignis(0,"Raumwahl: wir im "+ISPY_RAUM_NAMEN[mineRaumName]+", der Gegner im "+ISPY_RAUM_NAMEN[gegnerRaumName]+".");
    // FALLAKTE ZURUECKGESETZT (I-5, Task #42): reines Anlegen eines leeren Anzeige-
    // Zustands je Seite, `.gesamt` liest nur `.length` der schon gebauten Raeume (kein
    // zusaetzlicher rr()-Verbrauch, kein neuer Zufallszug) -- s. Kommentar bei
    // `ispyFallakte` oben fuer die Begruendung, warum das folgenlos fuer jede gemessene
    // Zahl bleibt.
    ispyFallakte={
      0:{gefunden:new Set(), kategorien:{}, gesamt:mineRaum.length},
      1:{gefunden:new Set(), kategorien:{}, gesamt:gegnerRaum.length}
    };
    const avg=(arr,feld)=>arr.length?arr.reduce((s,u)=>s+u[feld],0)/arr.length:0;
    const mineTeamgeist=avg(mineT,"TEAMGEIST"), gegnerTeamgeist=avg(gegnerT,"TEAMGEIST");
    // VERZAHNTE TICK-SCHLEIFE (Konzept 3.4, Kopfkommentar "ARCHITEKTUR-ENTSCHEIDUNG"): anders
    // als PR 1 (komplett sequenziell je Seite ueber ALLE Ticks) laeuft dieser PR jetzt Tick
    // fuer Tick ueber BEIDE Seiten, weil eine Reaktion in Tick t+1 von den S-c-Funden der
    // JEWEILS ANDEREN Seite aus Tick t abhaengt. `sichtbarFuerMine`/`sichtbarFuerGegner`
    // halten IMMER die Funde des VORHERIGEN Ticks — nie die dieses Ticks (sonst bekaeme die
    // zuerst verarbeitete Seite eine kuerzere Verzoegerung als die zweite, ein Symmetrie-
    // Bruch, den der Spiegeltest sofort zeigen wuerde). Reihenfolge INNERHALB eines Ticks
    // bleibt Mine-dann-Gegner (PR 1, gegengemessen: `messe-arena-einfluss.mjs`/
    // `miss-arena-buehne-spiegel.mjs`, s. PR-1-Kommentar-Historie) — das aendert an der
    // Verzoegerung nichts, weil beide Seiten ausschliesslich aus dem VORHERIGEN Tick lesen.
    let sichtbarFuerMine=[], sichtbarFuerGegner=[];
    // KNACK-MOTOR V2 (17.11., s. Kopfkommentar bei ISPY_V2): Waehlen beider Seiten, dann
    // Schubsen am Doppelmoebel, dann Fortschritt -- weiterhin aus dem VORHERIGEN Tick reagiert.
    if(ISPY_MOTOR!=="alt"){
      // Eine Halle = ein Durchlauf von NBH Zuegen mit eigenem Raum (Block-lokal: Ermuedung, Truhen, Balken, Kontakt-Schonfristen). Bei einem Block
      // ist `artH===art`, `halle===0` und der Ablauf Zeichen fuer Zeichen der bisherige.
      const artH=BL>1?{...art,rundenN:NBH}:art;
      for(let halle=0;halle<BL;halle++){
        let raumM=mineRaum, raumG=gegnerRaum;
        if(halle>0){
          const funde=new Map(); for(const u of mineT.concat(gegnerT))funde.set(u,{f:{...u.funde},r:u.reaktionen});
          // Naechster Raum der Folge je Seite, andere Karte (Layout-Variante) als in der vorigen Halle.
          const rn=[0,1].map(sd=>ISPY_RAUM_FOLGE[(ISPY_RAUM_FOLGE.indexOf(ISPY_HALLEN[0].raum[sd])+halle)%ISPY_RAUM_FOLGE.length]);
          let lv=ispyWaehleLayoutVariante(seed+halle*7919), vers=0;
          while(lv.name===layoutVariante.name&&vers<8){ vers++; lv=ispyWaehleLayoutVariante(seed+halle*7919+vers*104729); }
          raumM=ispyBaueRaum({...art,fundorte:ISPY_RAEUME[rn[0]]},mineT);
          raumG=ispyBaueRaum({...art,fundorte:ISPY_RAEUME[rn[1]]},gegnerT);
          for(const [u,v] of funde){ u.funde={1:u.funde[1]+v.f[1],2:u.funde[2]+v.f[2],3:u.funde[3]+v.f[3]}; u.reaktionen+=v.r; }
          ISPY_HALLEN.push({layout:art.fundorte.map(f=>lv.transform(f)),raum:{0:rn[0],1:rn[1]},gesamt:[raumM.length,raumG.length],kulisse0:ISPY_HALLEN[0].kulisse0});
          sichtbarFuerMine=[]; sichtbarFuerGegner=[];
        }
        ispyV2Start(mineT,mine); ispyV2Start(gegnerT,gegner);
        for(let tick=0;tick<artH.rundenN;tick++){
          if(ISPY_NACHFUELL_SONDE)ISPY_NACHFUELL_SONDE(tick,raumM,raumG);
          const planM=ispyV2Waehle(artH,mineT,raumM,tick,sichtbarFuerMine,mineTeamgeist);
          const planG=ispyV2Waehle(artH,gegnerT,raumG,tick,sichtbarFuerGegner,gegnerTeamgeist);
          ispyV2Kontakt(artH,planM,planG,tick);
          const eigeneFuerGegner=ispyV2Fortschritt(artH,planM,raumM);
          const eigeneFuerMine=ispyV2Fortschritt(artH,planG,raumG);
          sichtbarFuerMine=eigeneFuerMine;
          sichtbarFuerGegner=eigeneFuerGegner;
        }
      }
      return;
    }
    for(let tick=0;tick<art.rundenN;tick++){
      // NACHFUELLFOLGE-SONDE (window.__arena.ispyNachfuellSonde, s.u.): reiner Lesehaken,
      // ruehrt kein rr() und kein Gameplay an — nur wenn ISPY_NACHFUELL_SONDE gesetzt ist
      // (die Sonde selbst schaltet ihn danach wieder ab), meldet er die STANDING-Punktmasse
      // BEIDER Raeume VOR der Verarbeitung dieses Ticks (Tick 0 = Startzustand aus `fundorte`,
      // wie in Gegencheck 2 Abschnitt 3.1 gemessen).
      if(ISPY_NACHFUELL_SONDE)ISPY_NACHFUELL_SONDE(tick,mineRaum,gegnerRaum);
      const eigeneFuerGegner=ispySeiteTick(art,mineT,mineRaum,tick,sichtbarFuerMine,mineTeamgeist);
      const eigeneFuerMine=ispySeiteTick(art,gegnerT,gegnerRaum,tick,sichtbarFuerGegner,gegnerTeamgeist);
      sichtbarFuerMine=eigeneFuerMine;
      sichtbarFuerGegner=eigeneFuerGegner;
    }
  }

  // TICKER-FEINSCHLIFF (PR 4, Konzept Abschnitt 4 + 5.4/7.2 "Ticker-Feinschliff"): baut die
  // Textmuster aus dem Konzept ("Cassandra untersucht den Tresor (Logik, Stufe 3) —
  // entdeckt den Hinweis! +60", "Vorrak scheitert am Zahlenschloss ... (+15% für den
  // Nächsten)", "Ralazar übernimmt, was angebrochen war") aus GENAU den Feldern, die
  // baueSchatzsuche() (PR 1/2) je Runde schon liefert (r.art/r.stufe/r.ereignis/r.punkte/
  // r.reaktion) -- reine Textbausteine, `r.ereignis` selbst bleibt UNVERAENDERT
  // erfolgWort/failWort (WERTUNG_AUFTRITT zaehlt darueber, s. Kommentar beim Showcase-Zweig
  // direkt unterhalb dieser Funktion), genau das ACT-ZIERDE-Prinzip von Showcase.
  //
  // BEWUSST NICHT GEBAUT: eine Namensnennung "X hat vorgearbeitet, Y übernimmt" (das
  // konkrete Beispiel im Konzept). Das würde verlangen, sich ueber Ticks hinweg zu merken,
  // WER zuletzt an genau dieser Truhe gescheitert ist, und diesen Zustand in
  // baueSchatzsuche() -- dem Gameplay-Tick-Rechner selbst, nicht einer step*()-Funktion --
  // neu einzufuehren. Fuer eine PR, deren ganze Abnahme "bit-identisch, keine Beruehrung
  // der Gameplay-Funktion" lautet, ist das Risiko groesser als der Politur-Gewinn eines
  // Namens in einer Ticker-Zeile. Die Reaktion/Fortschritt-Uebernahme wird stattdessen ganz
  // ohne neuen Zustand erzaehlt: `r.reaktion` (PR 2, bereits vorhanden) markiert einen
  // Laeufer, der auf ein SICHTBARES gegnerisches Ereignis reagiert -- "uebernimmt"/"eilt
  // herbei" ist deshalb wahr, auch ohne den Vorgaenger beim Namen zu nennen.
  function ispyTickerZeile(u,r){
    const ereignis=r.ereignis;
    if(r.gemeinsam&&r.art==null)return ispyGTickerZeile(u,r);
    // HINWEIS OHNE FOLGE (NEU, additiv, Reaktionskanal-Umbau 22.09., Fable Abschnitt 6.3):
    // `r.hinweis` markiert jeden Teilnehmer, der in diesem Tick als Laeufer bestimmt war;
    // `r.reaktion` (bestehend) ist nur dann WAHR, wenn er der gemeldeten Truhe auch wirklich
    // gefolgt ist. Wer bestimmt wurde, aber etwas anderes tut (oder gar nichts mehr findet),
    // bekommt hier eine eigene, ehrliche Zeile statt einer Linie zu einer Truhe, zu der er
    // nicht geht -- Chris' "kann es verhauen", eine Stufe frueher als am Schloss.
    if(r.art==null){
      // KEIN ZIEL DIESEN TICK (baueSchatzsuche(): "punkte:0, ereignis:art.failWort" ohne
      // fundort/art/stufe, wenn keine Truhe frei/sichtbar war) — es gibt nichts zu
      // beschreiben ausser dem Fehlschlagwort selbst.
      if(r.hinweis)return u.n+" hört den Jubel drüben — findet aber nichts mehr rechtzeitig ("+ereignis+").";
      return u.n+" — "+ereignis+" (kein Fund in Sicht).";
    }
    const artLabel=ISPY_ART_LABEL[r.art]||r.art;
    const stufe=r.stufe||1;
    const erfolg=ereignis===BUEHNE_ART["i-spy"].erfolgWort;
    const hinweisOhneFolge=r.hinweis&&!r.reaktion;
    if(r.gemeinsam)return ispyGTickerZeile(u,r);
    if(r.ruhe){
      const am=ISPY_STUFE_AN[stufe]||"am Fund", was=" ("+artLabel+", Stufe "+stufe+(r.neben?", Nebenweg":"")+")";
      const gestoert=r.schubs&&r.schubs.rolle==="opfer"&&(r.schubs.ausgang==="treffer"||r.schubs.ausgang==="foul")?" (gerade von "+r.schubs.gegner+" geschubst)":"";
      const plus=r.punkte?" +"+r.punkte:"";
      if(r.versuch==="an")return u.n+" setzt "+am+" an"+was+" … gelingt es?";
      if(erfolg)return u.n+" knackt "+(ISPY_STUFE_AKK[stufe]||"den Fund")+was+" — "+ereignis+"!"+plus
        +(ispyZuschlagText(r)?" ("+ispyZuschlagText(r)+")":"");
      if(r.versuch)return u.n+" scheitert "+am+was+": "+(r.grund||ereignis)+(r.grund==="wird gestört"?gestoert:"")+"."+(r.punkte?" Spur +"+r.punkte:"");
      return u.n+(r.punkte?" sichert noch eine Spur "+am+was+"."+plus:" rätselt weiter.");
    }
    // KNACK-MOTOR V2 (17.11.): Balkenstand statt "scheitert", dazu Ortswechsel und Schubser.
    if(r.fv!=null){
      const S=r.schubs, g=S&&S.gegner;
      const schubsText=!S?"":S.rolle==="taeter"
        ?({treffer:" — schubst "+g+" weg",ausgewichen:" — drängt "+g+" ab",abgeprallt:" — prallt an "+g+" ab",
          haenger:" — Gerangel mit "+g,foul:" — Foul an "+g+", Zeitstrafe"}[S.ausgang]||"")
        :({treffer:" — wird von "+g+" weggeschubst und sucht sich einen neuen Ort",
          ausgewichen:" — weicht "+g+" aus und sucht sich einen neuen Ort",abgeprallt:" — hält gegen "+g+" stand",
          haenger:" — Gerangel mit "+g,foul:" — "+g+" foult, keine Zeit verloren"}[S.ausgang]||"");
      const ort=r.wechsel==="verdraengt"?u.n+" weicht aus und "
        :r.wechsel==="aussicht"?u.n+" sucht sich einen besseren Ort und "
        :r.reaktion?u.n+" eilt herbei und ":u.n+" ";
      const pz=(x)=>Math.round(x*100)+" %";
      if(erfolg)return ort+"knackt "+(ISPY_STUFE_AKK[stufe]||"den Fund")+" ("+artLabel+", Stufe "+stufe+(r.neben?", Nebenweg":"")
        +") — "+ereignis+"!"+schubsText+" +"+r.punkte;
      return ort+"arbeitet "+(ISPY_STUFE_AN[stufe]||"am Fund")+" ("+artLabel+", Stufe "+stufe+(r.neben?", Nebenweg":"")
        +"): "+pz(r.fv)+" → "+pz(r.fn)+schubsText+". +"+r.punkte;
    }
    if(erfolg){
      const praefix=r.reaktion?u.n+" eilt herbei und untersucht "
        :hinweisOhneFolge?u.n+" hört den Jubel drüben, bleibt aber bei der eigenen Aufgabe und untersucht "
        :u.n+" untersucht ";
      return praefix+(ISPY_STUFE_AKK[stufe]||"den Fund")+" ("+artLabel+", Stufe "+stufe+") — "
        +ereignis+"! +"+r.punkte;
    }
    // FEHLSCHLAG: der Fortschrittsbonus (ISPY_FORTSCHRITT_SCHRITT=0,15) gilt je Versuch,
    // unabhaengig vom Deckel (ISPY_FORTSCHRITT_DECKEL) -- "+15%" ist deshalb immer richtig,
    // s. Kommentar bei den Konstanten oben. ISPY_STUFE_AN traegt die Praeposition schon
    // mit ("am Tresor" ist "an dem Tresor", nicht "an" + "dem Tresor" zusammengesetzt).
    const praefix=r.reaktion?u.n+" eilt herbei, scheitert aber "
      :hinweisOhneFolge?u.n+" hört den Jubel drüben, bleibt aber bei der eigenen Aufgabe — scheitert "
      :u.n+" scheitert ";
    return praefix+(ISPY_STUFE_AN[stufe]||"am Fund")+" ("+artLabel+", Stufe "+stufe+") — "
      +ereignis+"; jetzt (weiter) angebrochen (+15% für den Nächsten). +"+r.punkte;
  }
  // RUHIG: "Fund 25 · Tempo +11" -- leer, wenn nichts ueber den Fund hinaus gutgeschrieben wurde.
  function ispyZuschlagText(r){
    const t=r.plusTempo||0, v=r.plusVorher||0, fund=Math.max(0,r.punkte-t-v);
    // Weniger als der Schildwert heisst: ein Teil wurde schon frueher als Teilpunkte gutgeschrieben.
    const rest=fund<(r.stufe?ispyPunkte(r.stufe):0)*0.9;
    if(!t&&!v)return rest&&r.punkte?"Rest vom Fund":"";
    return (rest?"Rest ":"Fund ")+fund+(t?" · Tempo +"+t:"")+(v?" · Vorarbeit +"+v:"");
  }
  const ISPY_ART_LABEL={logik:"Logik",verhoer:"Verhör",mechanik:"Mechanik"};
  const ISPY_STUFE_AKK={1:"die Notiz",2:"die Akte",3:"den Tresor"};
  const ISPY_STUFE_AN={1:"an der Notiz",2:"an der Akte",3:"am Tresor"};

  // ================== I-5 "DIE FALLAKTE" (Task #42, Klasse A — reine Anzeige) ==================
  // docs/design/fable-ideen-arena-ispy-30-09.md, Abschnitt "I-5 · Die Fallakte": "Jede Truhe
  // traegt einen kleinen Hinweistext (Cluedo-Kategorien: Wer / Wo / Womit, je Art einer), und
  // die HUD-Leiste zeigt je Seite eine Fallakte '7 von 12 Hinweisen', die sich mit jedem Fund
  // fuellt; am Ende blendet der Ticker [...] ein -- rein narrativ, aus den geknackten Arten
  // zusammengesetzt, ohne einen Punkt zu aendern." Alle drei Funktionen hier LESEN nur bereits
  // enthuellte `r.art`/`r.fundort`/`r.ereignis` (dieselben Felder, die ispyTickerZeile() direkt
  // oberhalb schon liest) und SCHREIBEN ausschliesslich in `ispyFallakte` (s. dort) -- nie in
  // u.summe, u.runden, oder irgendein von wert()/rr() gelesenes Feld. Aufrufstelle: der
  // BB().schatzsuche-Zweig der Enthuellungs-Warteschlange in stepBuehne() (s. dort).
  const ISPY_FALLAKTE_KATEGORIE={logik:"Womit",verhoer:"Wer",mechanik:"Wo"};
  // Vermerkt einen ENTHUELLTEN Fund (nicht den rohen Gameplay-Tick -- der ist laengst in
  // baueSchatzsuche() gelaufen) in der Fallakte der jeweiligen Seite. Jeder Fundort zaehlt
  // nur EINMAL (Nachfuellung kann denselben `idx` im Lauf des Spiels mehrfach knacken lassen,
  // "7 von 12" zaehlt Hinweise, nicht Ereignisse) -- der ERSTE enthuellte Fund einer Kategorie
  // setzt ihren Hinweistext, ein spaeterer erfolgreicher Fund derselben Kategorie aendert ihn
  // nicht mehr (die Fallakte "entscheidet" sich fuer den ersten Hinweis, wie eine echte Akte).
  function ispyFallakteVermerken(side,r){
    const fa=ispyFallakte[side];
    if(!fa||r.fundort==null||r.art==null)return;
    if(fa.gefunden.has(r.fundort))return;
    fa.gefunden.add(r.fundort);
    const kategorie=ISPY_FALLAKTE_KATEGORIE[r.art];
    if(kategorie&&!fa.kategorien[kategorie]){
      const f=BUEHNE_ART["i-spy"].fundorte[r.fundort];
      fa.kategorien[kategorie]=(f&&f.hinweis)||null;
    }
  }
  // "7 von 12 Hinweisen" -- Zaehlertext fuer den Ticker-Anhang an jedem enthuellten Fund.
  function ispyFallakteStand(side){
    const fa=ispyFallakte[side];
    return fa?fa.gefunden.size+" von "+fa.gesamt+" Hinweisen":null;
  }
  // "Team X loest den Fall: der Gaertner, im Salon, mit dem Kerzenleuchter" -- am Ende
  // zusammengesetzt aus den bis dahin gefuellten Kategorien; eine noch offene Kategorie
  // bleibt "???" (die Akte ist dann unvollstaendig, kein Fehler, keine Sonderbehandlung).
  function ispyFallakteSatz(side){
    const fa=ispyFallakte[side];
    if(!fa)return null;
    return ["Wer","Wo","Womit"].map(k=>fa.kategorien[k]||"???").join(", ");
  }

  // ===================================================================================
  // SONDEN I-SPY (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenIspy()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenIspy(){ return {
    // RAUMWAHL I-SPY (I-1, s. ispyWaehleRaum()/ISPY_RAUM_MANUELL weiter oben), dasselbe
    // Muster wie buehneHaltungTest direkt darueber: {0:"archiv",1:null} usw.; null/weggelassen
    // = echter Standard ("werkstatt"), ein Raumname (ISPY_RAEUME) = genau dieser Raum,
    // "auto" = die gemessen NICHT rho-neutrale intelligente Wahl (s. Kommentar bei
    // ispyWaehleRaumKI). Alles andere faellt still auf den Standard zurueck. Ohne Argument
    // nur lesen. Kein echtes Spiel ruft das auf (noch keine Host-/Lineup-Anbindung, s.
    // Kommentar bei ISPY_RAUM_MANUELL).
    ispyRaumWahl:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const s of [0,1])if(s in neu)
          ISPY_RAUM_MANUELL[s]=(neu[s]==="auto"||(neu[s]&&ISPY_RAEUME[neu[s]]))?neu[s]:null;
      return {...ISPY_RAUM_MANUELL};
    },
    // REIN LESENDE SONDE: welchen Raum jede Seite im zuletzt gebauten Spiel tatsaechlich
    // bekommen hat (KI-Wahl ODER Messvorgabe, s. ISPY_RAUM_AKTIV/baueSchatzsuche()).
    ispyRaumSonde:()=>({...ISPY_RAUM_AKTIV}),
    // KNACK-MOTOR V2 (17.11., s. ISPY_V2): Mess-/Vergleichsschalter. ispyMotor("alt") rechnet
    // I-Spy wie bis 17.11. (ein Knackwurf je Tick), ispyMotor("v2") ist der Standard.
    // ispyParameter({v2:{...},kontakt:{...}}) ueberschreibt Kalibrierwerte fuer eine Messung;
    // ohne Argument nur lesen. Kein echtes Spiel ruft eins von beiden auf.
    ispyMotor:(neu)=>{ if(neu==="alt"||neu==="v2")ISPY_MOTOR=neu; return ISPY_MOTOR; },
    ispyParameter:(neu)=>{
      if(neu&&typeof neu==="object"){
        if(neu.v2)for(const k of Object.keys(neu.v2))if(k in ISPY_V2)
          ISPY_V2[k]=typeof ISPY_V2[k]==="object"?{...ISPY_V2[k],...neu.v2[k]}:neu.v2[k];
        if(neu.kontakt)for(const k of Object.keys(neu.kontakt))if(k in ISPY_KONTAKT)ISPY_KONTAKT[k]=neu.kontakt[k];
        if(neu.ruhe)for(const k of Object.keys(neu.ruhe))if(k in ISPY_RUHE)ISPY_RUHE[k]=neu.ruhe[k];
        if(neu.gemeinsam)for(const k of Object.keys(neu.gemeinsam))if(k in ISPY_GEMEINSAM)ISPY_GEMEINSAM[k]=neu.gemeinsam[k];
      }
      return {v2:JSON.parse(JSON.stringify(ISPY_V2)),kontakt:{...ISPY_KONTAKT},ruhe:JSON.parse(JSON.stringify(ISPY_RUHE)),gemeinsam:{...ISPY_GEMEINSAM}};
    },
    // I SPY RUHIG (27.12.): Messhebel true/false, null = Stempel des Kaders.
    ispyRuhe:(an)=>{ if(an===true||an===false||an===null)ISPY_RUHE_EXPLIZIT=an; return ispyRuhig(); },
    // I SPY GEMEINSAM (27.12.): Messhebel true/false, null = Stempel des Kaders. Bilanz des letzten Spiels (Klaus, zu zweit ...).
    ispyGemeinsam:(an)=>{ if(an===true||an===false||an===null)ISPY_GEMEINSAM_EXPLIZIT=an; return ispyGemeinsam(); },
    ispyGemeinsamStand:()=>ISPY_GEMEINSAM_BILANZ?JSON.parse(JSON.stringify(ISPY_GEMEINSAM_BILANZ)):null,
    // Stoeren, Duell, Beschuetzen (42-03): Messschalter (true/false, null = wie der Umschlag) und Bilanz des letzten Spiels.
    ispyDirtySport:(an,werte)=>{ if(an===true||an===false||an===null)ISPY_DS_EXPLIZIT=an; if(werte!==undefined)ISPY_DS_PROBE=werte; return ispyDsAn(); },
    ispyDirtySportStand:()=>ISPY_DS_BILANZ?JSON.parse(JSON.stringify(ISPY_DS_BILANZ)):null,
    // I-SPY-SONDE (PR 2, Bauplan 7.2/PR-0-Vorschlag "schatzsuchProbe()"): rein lesend, wie
    // spieleBuehneAuftritt() direkt darueber, aber zusaetzlich mit den additiven Feldern
    // u.funde/u.reaktionen (die NIE in wert()/u.summe einfliessen, s. Kommentar bei
    // ispyBaueRaum) — fuer die Korridor-Abnahme aus dem Konzept (6.4: sichtbare Ereignisse,
    // Reaktionen je Seite je Spiel) ohne eigenes miss-i-spy-korridor.mjs bauen zu muessen.
    ispyProbe:(saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART["i-spy"])return null;
      const M=MOTOREN["i-spy"]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const teiln=TEILNEHMER.map(u=>({n:u.n,side:u.side,summe:u.summe||0,
        funde:{...u.funde}, reaktionen:u.reaktionen||0,
        // KNACK-MOTOR V2 (17.11.): Eignung, Sub-Skills und Kontakt-Zaehler fuer die Diagnose
        // (Knackdauer je Stufe/Sub-Skill, Ortswechsel, Schubsen) -- rein lesend.
        eig:u.eig, skills:{LOGIK:u.LOGIK,MENSCHENKENNTNIS:u.MENSCHENKENNTNIS,FINGERFERTIGKEIT:u.FINGERFERTIGKEIT,
          SPUERSINN:u.SPUERSINN,NERVEN:u.NERVEN,DURCHSETZEN:u.DURCHSETZEN,AUSDAUER:u.AUSDAUER},
        kontakt:kontaktZaehlerVon(u), pers:(kontaktProfil(kontaktSpielerMap.get(u)||{},persOf[u.n]||null)||{}).pers||null,
        haft:Math.round(ispyZ(u).haft*1000)/1000,
        // "runden" nur die additiven Anzeigefelder, keine internen _-Felder.
        runden:u.runden.map(r=>({punkte:r.punkte,ereignis:r.ereignis,art:r.art||null,
          stufe:r.stufe||null,fundort:r.fundort??null,reaktion:!!r.reaktion,hinweis:!!r.hinweis,
          fv:r.fv??null,fn:r.fn??null,bleibt:!!r.bleibt,wechsel:r.wechsel||null,neben:!!r.neben,
          versuch:r.versuch||null,plusTempo:r.plusTempo||0,plusVorher:r.plusVorher||0,grund:r.grund||null,chance:r.chance??null,arbeit:!!r.arbeit,
          schubs:r.schubs?{...r.schubs}:null,
          // Gemeinsame Raetsel (Regel ispyGemeinsam), sonst null.
          hilft:r.hilft||null,zeichen:r.zeichen||null,kommtWegen:r.kommtWegen||null,geloest:r.geloest||null}))}));
      M.zurueck(g);
      return {disziplin:"i-spy", teilnehmer:teiln};
    },
    // NACHFUELLFOLGE-SONDE (Opus-Gegencheck 2, 22.09., Abschnitt 3.1 als Vorlage): reine
    // Diagnose-Sonde nach demselben Prinzip wie showcaseActProbe direkt oberhalb — kein
    // Rendering, kein eigener rr()-Verbrauch (der einzige Wurf-Verbrauch ist der ganz normale
    // Spielverlauf selbst: M.bau() faehrt I-Spy synchron durch, s. bauBuehne()/
    // baueSchatzsuche() oben). Sie haengt sich ueber ISPY_NACHFUELL_SONDE (s. dort) in die
    // Tick-Schleife von baueSchatzsuche() und liest bei jedem Tick die STANDING-Punktmasse
    // beider Raeume (Heim UND Gast, je eigene Kopie), BEVOR dieser Tick verarbeitet wird —
    // Tick 0 ist damit exakt der Startzustand aus `fundorte`. n Spiele (Default 24, wie
    // miss-alle-disziplinen.mjs), Default-Kader (SQUAD/OPP), Mittel ueber beide Seiten und
    // alle Spiele je Tick. Rueckgabe: ein Eintrag je Tick mit den drei Anteilen in Prozent —
    // direkt vergleichbar mit der Tabelle in Gegencheck 2 Abschnitt 3.1 (Ziel: Tick 1-7
    // innerhalb ±3 Pp um 37,6/36,5/25,9; Tick 0 haengt am fixen Startlayout, s. Kommentar bei
    // ISPY_NACHFUELL_FOLGE_BY_ART, und bleibt bei den layoutbedingten 41,9/35,5/22,6).
    ispyNachfuellSonde:(n)=>{
      const M=MOTOREN["i-spy"];
      if(!M)return null;
      const art=BUEHNE_ART["i-spy"];
      const ticks=art.rundenN;
      const summen=Array.from({length:ticks},()=>({logik:0,verhoer:0,mechanik:0,n:0}));
      const anteil=(raum)=>{
        const s={logik:0,verhoer:0,mechanik:0};
        for(const t of raum){ if(t.leer)continue; s[t.art]+=ISPY_PUNKTWERT[t.stufeAktuell]; }
        const g=s.logik+s.verhoer+s.mechanik||1;
        return {logik:s.logik/g, verhoer:s.verhoer/g, mechanik:s.mechanik/g};
      };
      ISPY_NACHFUELL_SONDE=(tick,mineRaum,gegnerRaum)=>{
        if(tick<0||tick>=ticks)return;
        for(const raum of [mineRaum,gegnerRaum]){
          const a=anteil(raum);
          summen[tick].logik+=a.logik; summen[tick].verhoer+=a.verhoer;
          summen[tick].mechanik+=a.mechanik; summen[tick].n++;
        }
      };
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      const anzahl=Math.max(1,Math.floor(Number(n)||24));
      try{
        for(let i=0;i<anzahl;i++){ zieheFormkarten(20260823+i*104729); M.bau(1337+i*7919); }
      } finally {
        ISPY_NACHFUELL_SONDE=null; M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      return summen.map((s,tick)=>({tick,
        logik:Math.round((s.n?s.logik/s.n:0)*1000)/10,
        verhoer:Math.round((s.n?s.verhoer/s.n:0)*1000)/10,
        mechanik:Math.round((s.n?s.mechanik/s.n:0)*1000)/10}));
    },
  }; }

