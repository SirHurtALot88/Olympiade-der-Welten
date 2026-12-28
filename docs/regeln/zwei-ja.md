# Zwei Ja: jeder Wechsel und jede Verlängerung braucht Spieler und Klub (Chris, 28.12.)

Konzept: „Lebendige Welt“, Schritt 3. Code: `lib/wechsel/zwei-ja.ts` (reine Rechnung), `lib/wechsel/zwei-ja-spielstand.ts` (Anschluss).
Teil `zwei-ja` im Stempel `seasonState.menschenRegel`, nur neue Spiele; Rückweg `OLY_MENSCHEN_AUS=zwei-ja` (oder `OLY_MENSCHEN=alt`).

- Je Grund 0 bis 3 Balken dafür oder dagegen, mit Charakter gewichtet. Ergebnis Ja, Nein oder knapp; die 2 bis 3 stärksten Gründe als Satz.
  Balken und Sätze werden bei Bedarf gerechnet, nichts davon steht im Spielstand.
- **Knapp** wird fest gezogen (Spieler, Klub, Saison): kein Neuwürfeln durch neu Klicken.
- **Kein Ja nötig** im Startdraft (auch im Rückweg `OLY_LIGA_DRAFT_MODUS=block`), bei Festkonditionen, bei einer schon getroffenen Einigung (Zusage, vereinbartes Angebot).
- **Spieler:** Geld, Einsätze, Rang im Kader, Ansehen (Top-Spieler gehen nicht zu schwachen Zweitligisten; ganz aufgehoben nur bei Heimkehr zum
  Karriereende (Heimatklub UND ab 32) oder langer Vereinslosigkeit; Heimatklub oder Karriereende allein mildern nur), Entwicklung, Bindung, Freunde, Neues, Stimmung, Heimat, ohne Klub.
- **Klub:** Bedarf, Preis, Alter mal Laufzeit, Charakter, Umfeld (Freunde, Rivalen, früher da), Kartenakte, Lücke im Kader.
  Beim eigenen Spieler (Verlängerung) zählen Bedarf und Preis nicht, die rechnet die Verlängerung selbst.
- **Menschen** sperrt die Klubseite nie. Spielerseite sperrt auch Menschen und sagt warum.
- **No-Go** (Kartenakte bei Klub mit Manieren): KI holt ihn nicht; ein Mensch darf, wird vorher gewarnt, und die Kabine fremdelt
  (-12 Beziehung mit jedem Mitspieler, verblasst).
- **Markt darf nicht einfrieren:** Vertragslose werden mit der Zeit nachgiebiger, Klubs mit Kaderlücke sagen nie nein.
- **Noch offen:** Wechsel zwischen zwei Auslandsklubs, der abgegebene Spieler beim KI-Tausch, Forderungen und Gespräche.
- **Wort des Managers:** gehaltene gegen gebrochene Zusagen (samt Abgängen wegen Wortbruchs)
  verrechnet, zwischen −1,5 und +1; diese Saison zählt voll, die vorige halb, ältere nicht mehr. Die Kabinen-Merkliste zählt nie (kein Wort).
- Probe am Spielstand: `OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/probe-zwei-ja.ts`.
