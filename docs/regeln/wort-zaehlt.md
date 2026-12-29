# Das Wort zählt (28.12., Stempel `wortZaehlt`)

Chris, 28.12.: „wenn ein Spieler wirklich schlechter wird mit der Zeit, aber der als Starspieler verpflichtet wurde, dann muss er auch akzeptieren, wenn seine Rolle nicht mehr so stark ist, ohne krass Moral zu verlieren. Dann kann er von sich aus auch auf einen Trainer zukommen und sagen, ey, ich spiele nicht mehr so viel, ist das denn richtig so? Und dann muss man einfach konsequent sagen, ja, du bist halt einfach schlechter geworden [...] aber kann natürlich auch sagen, ja, nee, du bist weiterhin für mich ein Starspieler, aber dann wäre er wahrscheinlich unzufrieden.“

Nur neu angelegte Spiele, Rückweg `OLY_WORT_ZAEHLT=alt`. Logik `lib/morale/wort-zaehlt.ts`, für Mensch und KI gleich.

- **Jeder Vertrag trägt eine Rolle.** Ohne ausdrückliche Vereinbarung kommt sie aus dem Kaderrang (`vertrag: true`); ein neues Vertragsende setzt sie neu. Reine Vertragsrollen zählen nicht fürs Vorstandsziel „Zusagen gehalten“ und bekommen erst ab Stammspieler eine Marke in der Einsatzliste.
- **Kein Gemecker am Anfang.** Die Moral leidet erst, wenn er 2 Einsätze hinter dem anteiligen Soll liegt.
- **Sperre und Verletzung brechen kein Wort.** Solange er fehlt, gibt es keine Einsatz-Forderung; verpasste Spieltage senken das Soll.
- **Schwächer geworden:** Stärke (Mittel der zwölf Attribute, wie im Profil) mindestens 2 Punkte und 5 % unter dem Stand der Zusage, und der Kaderrang trägt die Rolle nicht mehr. Ohne Antwort kostet eine verfehlte Forderung höchstens 3. Liegt er 2 Einsätze zurück, fragt er selbst (Brief S90). Die Rolle ist frei wählbar, von der zugesagten abwärts. Passend (Empfehlung, Standard und KI) Moral −1; je Stufe tiefer −4 (Bescheidene halb); höher +2 je Stufe, höchstens +3, dafür volle Erwartung. Im Start-Kalender führt die Karte ins Postfach.
- **Abgang:** `transferHistory[].abgang` = wort, spielzeit, stimmung, vertragsende, geld, sportlich oder angebot.

Alle Zahlen sind Vorschläge und ungemessen.
