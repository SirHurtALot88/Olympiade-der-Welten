  // ============ SPEED-SCHACH „DIE UHR WIRD DER DRITTE SPIELER" (Stufe 1 + 2) ============
  // docs/design/speed-schach-nachtkonzept-03-10.md, Abschnitt 3.1-3.3, gebaut 04.10.
  //
  // STUFE 1 — DAS BLAETTCHEN FAELLT. Jeder Spieler bekommt eine echte Uhr (180 s), die aus
  // seinen EIGENEN Haenden laeuft: Sub-Skill TEMPO (speed 50 / dexterity 30 / awareness 20 —
  // nur Matrixattribute, die schon in WAGNIS/NERVEN/TECHNIK sitzen, kein neues Attribut).
  // Jeder Zug kostet 12 s (starker Zug) bzw. 17 s (schwacher Zug), mal
  // (1 + (50 − TEMPO)·0,022). Das ist die ENTKOPPELTE Uhr aus Tabelle 5.2: mit den alten
  // 8/20 s fiel nur, wer ohnehin auf Punkte verlor (0,1 % Flagg-Entscheid gegen den
  // Vorteil, "das erzaehlt nichts Neues") — erst 12/17 s mit dem staerkeren Tempo-Faktor
  // erzeugt den Botez-Hansen-Moment. Faellt genau einer der beiden auf 0, hat er das Brett
  // AUF ZEIT verloren, egal wie der Vorteil steht; fallen beide oder keiner, entscheidet
  // `vorteil` wie bisher (ein Remis bleibt ein Remis — KEIN Tiebreak, KEIN Armageddon:
  // Chris' Design-Leitlinie, Mannschaftskaempfe duerfen 3:3 enden).
  //
  // Stufe 1 ist rho-/Pp-NEUTRAL PER KONSTRUKTION: Erfolgschance, Punkte, rr()-Verbrauch und
  // damit u.summe (der Messwert von MOTOREN["speed-schach"].wert()) bleiben Zeichen fuer
  // Zeichen gleich — die Uhr liest die fertigen Zuege nur nach, wie schachUhrWert() es fuer
  // die Anzeige schon immer tat. Geaendert ist nur, WER das Brett gewinnt (`u.zeitSieg`,
  // gelesen ueber duellBrettSieg() an jeder Stelle, die bisher `vorteil>0` las).
  //
  // STUFE 2 — DIE TEMPO-ANSAGE (Chris' Manager-Hebel). Je Brett vorab "rechnen" (Zeit ×1,30,
  // Erfolgschance +4 pp), "normal" oder "blitzen" (Zeit ×0,72, −4 pp). Zeitnot wirkt ins
  // Rezept: wer einen Zug mit weniger als 30 s auf der Uhr beginnt, spielt ihn mit
  // 0,10·(1−NERVEN/100)·1,6 weniger Erfolgschance (will/determination daempfen); ist das
  // Blaettchen gefallen, bringen die RESTZUEGE 0 Punkte (woertlich Konzept 3.3: der Zug, mit
  // dem die Uhr auf 0 lief, ist gespielt und zaehlt noch; alle danach nicht — gemessen
  // gleichwertig zur strengeren Lesart, rho 0,899 gegen 0,895, Pp 12,1/11,0 gegen 11,8/11,4). Damit
  // aendert sich u.summe — Stufe 2 braucht ihre eigene Messrunde (s. stand-aller-
  // disziplinen.md, Nachtrag 04.10.).
  //
  // KI-VORGABE = DIE ZEITBUDGET-REGEL (Abschnitt 3.3), NICHT "schnelle Haende blitzen": die
  // rechnendste Ansage, deren ERWARTETE Uhrzeit (aus Erfolgschance und TEMPO, ohne Wurf) plus
  // 25 s Sicherheitsrand unter 180 s bleibt, sonst Blitzen. Die naive Regel trieb Pp in der
  // Sonde auf 21,6 (ein speed-Zuwachs kippte die KI in die flachere Ansage) — die KI-Vorgabe ist
  // Teil der Mechanik, nicht Beiwerk. Gilt fuer BEIDE Seiten gleich, solange die Aufstellung
  // keine Ansage traegt.
  const SCHACH_UHR_START=180, SCHACH_ZEITNOT_S=30;
  const SCHACH_ZUG_STARK_S=12, SCHACH_ZUG_SCHWACH_S=17;
  const SCHACH_TEMPO_K=0.022;
  const SCHACH_TEMPO_REZEPT={speed:50,dexterity:30,awareness:20};
  const SCHACH_ANSAGEN=["rechnen","normal","blitzen"];
  const SCHACH_ANSAGE={rechnen:{zeit:1.30,erfolg:0.04}, normal:{zeit:1,erfolg:0}, blitzen:{zeit:0.72,erfolg:-0.04}};
  const SCHACH_ZEITNOT_ABZUG=0.10, SCHACH_ZEITNOT_SKALA=1.6;
  const SCHACH_KI_RAND_S=25;
  // S-F1 -- REMIS ALS MANNSCHAFTSTAKTIK (Fable-Ideen Buehne-Duell 30.09., docs/design/
  // fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F1", Klasse B). Remis kam bisher nur ueber
  // den reinen Punktgleichstand vor (`vorteil===0`, 0,24 % aller Bretter, CLAUDE.md) -- real ist
  // Remis im Mannschaftskampf eine ECHTE ENTSCHEIDUNG: wer im Endspiel ausgeglichen steht UND
  // dessen Team den Kampf schon fuehrt, nimmt das Remis; wer zurueckliegt, spielt weiter. Zwei
  // Konstanten, dieselbe Kalibrier-Methode wie ueberall im Motor (gemessen, nicht geraten):
  //
  //   SCHACH_REMIS_AB_ZUG       "ab Zug 8" (Dokument woertlich) -- `art.rundenN` ist 10, das
  //                             Endspiel ist also nur das letzte Drittel der Partie.
  //   SCHACH_REMIS_SCHWELLE     "nahe ausgeglichen" -- kalibriert an der echten Verteilung von
  //                             |verlauf[7]| ueber 1800 Bretter (live-save-Kaderfamilie, 300
  //                             Spiele): 2,9 % aller Bretter liegen dort unter 10, 5,2 % unter
  //                             15, 6,4 % unter 20, 9,0 % unter 25. 20 trifft echte Endspiel-
  //                             Naehe (deutlich unter dem Median-Zugwert von ~60-90 Punkten),
  //                             ohne so breit zu greifen, dass jedes mittelknappe Brett
  //                             remisiert wuerde.
  //   SCHACH_REMIS_TEAM_TOLERANZ s.u.
  //
  // DIE MANNSCHAFTS-BEDINGUNG ("das Team dieses Bretts fuehrt oder gleichauf liegt"): ein Remis
  // braucht IMMER beide Seiten -- presst ein Team von hinten, nimmt es keinen Ausgleich an, egal
  // wie ausgeglichen die Stellung objektiv ist (das Dokument woertlich: "wer zurueckliegt,
  // spielt weiter"). Symmetrisch gelesen (keine Seite darf objektiv im Nachteil sein) heisst
  // das im Kern: unter den BEREITS ENTSCHIEDENEN anderen Brettern (voll enthuellt ODER von S-F2
  // als "vorzeitig entschieden" geflaggt) darf KEINE Seite klar zurueckliegen, s. stepBuehne()-
  // Kommentar unten fuer die volle Herleitung.
  //
  // EXAKTER GLEICHSTAND WAERE DIE REINSTE LESART, TRIFFT ABER PRAKTISCH NIE (gemessen, nicht
  // geraten, s. PR-Beschreibung): dieser Motor ist stark eignungsdominiert (derselbe Befund wie
  // Hockeys "58 % Rang 1", CLAUDE.md) -- das staerkere Team gewinnt meist MEHRERE Bretter
  // zusammenhaengend, ein exakter Teampunkte-Gleichstand unter den bereits entschiedenen
  // Brettern kam in der Kalibrierstichprobe nur in 2,5 % der remis-waehlbaren Faelle vor
  // (1 von 40 Stichproben, typischer Abstand sonst 2-5 Brettpunkte). `SCHACH_REMIS_TEAM_TOLERANZ`
  // ist das kleinste Zugestaendnis, das daraus wieder eine BEOBACHTBARE Mechanik macht, ohne die
  // Bedingung aufzuweichen: hoechstens EIN Brettpunkt Rueckstand zaehlt noch als "im Rennen", nicht
  // als "presst von hinten" -- bei nur sechs Brettern ist ein Rueckstand von 1 Punkt unter den
  // bisher entschiedenen Brettern (oft nur 1-2 von 6) noch keine klare Niederlageserie. Mit
  // Toleranz 1 stieg die gemessene Remisquote von 0,13 % auf 1,83 % aller Bretter (9,4 % aller
  // Spiele mit mindestens einem Remis-Brett, 500 Spiele) -- real genug, um sichtbar zu sein, ohne
  // jedes knappe Brett zu remisieren.
  const SCHACH_REMIS_AB_ZUG=8, SCHACH_REMIS_SCHWELLE=20, SCHACH_REMIS_TEAM_TOLERANZ=1;
  // Untergrenze 0,5: ein TEMPO ueber 72 wuerde die Zugzeit sonst unter die Haelfte druecken —
  // im Kader praktisch unerreichbar, nur ein Sicherheitsnetz gegen negative Zugzeiten.
  const schachTempoFaktor=(L)=>Math.max(0.5,1+(50-L.TEMPO)*SCHACH_TEMPO_K);
  const schachZugZeit=(L,stark,ansage)=>
    (stark?SCHACH_ZUG_STARK_S:SCHACH_ZUG_SCHWACH_S)*schachTempoFaktor(L)*((SCHACH_ANSAGE[ansage]||SCHACH_ANSAGE.normal).zeit);
  const schachAnsageErfolg=(L,ansage)=>Math.max(0.05,Math.min(0.94,
    buehneErfolgschance(L)+(SCHACH_ANSAGE[ansage]||SCHACH_ANSAGE.normal).erfolg));
  // Erwartete Gesamtzeit ueber alle Zuege — deterministisch, ohne rr(), ohne Zeitnot-Abzug
  // (die Regel plant mit dem Normalfall und haelt dafuer 25 s Rand).
  function schachErwarteteZeit(L,ansage,zuege){
    const p=schachAnsageErfolg(L,ansage);
    return zuege*(p*schachZugZeit(L,true,ansage)+(1-p)*schachZugZeit(L,false,ansage));
  }
  function schachKiAnsage(L,zuege){
    for(const a of ["rechnen","normal"])
      if(schachErwarteteZeit(L,a,zuege)+SCHACH_KI_RAND_S<SCHACH_UHR_START)return a;
    return "blitzen";
  }
