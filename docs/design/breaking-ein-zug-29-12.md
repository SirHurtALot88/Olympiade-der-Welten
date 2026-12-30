# Breaking: ein Zug nach dem anderen (29.12.)

Chris: „Breaking, wo das immer noch so schneller Ablauf war mit Hauen“. Ziel: ein Neuling erkennt nach 10 Sekunden, wer dran ist, was versucht wird,
wie viel der andere noch aushält und wer führt. Nur Darstellung, Takt und Kamera; Rechnung und Ergebnis unverändert.

## Vorher (gefilmt am Spielstand-Abbild, Testarena)
1. Ein Schlag alle 0,35 s (655 je Kampf), die Zahlen „−5 −7 −7“ stapeln sich (durchgehend, z. B. 0:11 bis 0:14).
2. Nicht erkennbar, wer austeilt: beide Schilder gleich, „▶ STRICK 7/10 · KI“ in 11 px (0:41).
3. Der Wechsel-Kasten liegt 2,6 s quer über der Aktion, während schon geschlagen wird (0:11, 0:42).
4. Starre Totale: die zwei Aktiven sind klein, Bank und Werkzeugtisch so laut wie der Kampf.
5. Bis zum ersten Bruch nur „0 : 0 ausgeglichen“, kein Zeichen, wer vorn liegt oder wer am Ende ist.

## Jetzt
- Eine Phase (ein Peiniger, eine Waffe, 6 bis 10 Anschläge) ist EINE Aktion: Ansage „A quält B · Gerät“ und Ausholen (0,75 s), ein Schlag,
  Summe groß am Opfer, „hält stand“ / „bricht ein“ / „gebrochen“, kurze Pause. Takt 1,5 s, die ersten vier Züge 2,6 s, nach einem Bruch +1,2 s.
  Ein Kampf läuft 3:00 statt knapp 4 Minuten.
- Lebensbalken groß unter dem Paar, verlorenes Stück läuft sichtbar ab, Zustandswort frisch / angeschlagen / am Ende, am Ende zittert die Figur.
- Kamera nah auf das Paar, Raum und Bank dunkler, Ruck beim Aufprall; beim Wechsel kurz weiter.
- Tafel: solange gleich viele gebrochen sind, steht dort die Restkraft beider Teams.
- Ticker: eine Zeile je Phase statt je Anschlag.

## Technik
- Takt und Gruppierung: `arena-engine/43-01` (`ttPhaseGroesse`, `ttTakt`, `ttTaktDauer`), Messfenster `83-02`. Anzeige: `46-11`.
- Fingerabdruck: nur die 6 `spiele breaking`-Zeilen ändern sich, weil jeder Eintrag die Anzeigezeit `zeigeT` trägt. Ohne dieses Feld sind die
  Protokolle für die Saaten 1, 7, 42 identisch.
- Nicht angefasst: das alte Gauntlet-Format (nicht Standard) behält seinen Takt.

## Bausteine für andere Disziplinen
- Viele gerechnete Kleinschritte zu einer gezeigten Aktion bündeln (Gruppe im selben Tick enthüllen, `buehneAkt` je Gruppe).
- Ansatz vor der Enthüllung aus der Warteschlange lesen (Ansage ohne Ergebnis).
- Ansage-Karte „A tut X mit B“, Balken mit nachlaufendem Verluststück und Zustandswort, Nahaufnahme mit Schleier über Raum und Bank.
