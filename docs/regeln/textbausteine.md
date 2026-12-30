# Textbausteine (Postfach, Arenabote und alles Weitere)

Chris, 30.12., wörtlich: „die sollen sich nicht immer gleich lesen“ und „es müssen viele verschiedene Bausteine sein. Die aber ineinander greifen
und dann doch wieder funktionieren.“ Und: „Dann könntest du auch ähnliche meldungne in der inbox immer ein wenig andes schreiben“.

- **Ganze, von Hand geschriebene Absätze**, keine Satzfetzen und keine Texte per KI zur Laufzeit. Jeder Baustein hat Bedingungen.
- **Eine Auswahl für alles:** `lib/text/textbausteine.ts` (`waehleText`, `mitGelesen`, `fuelleText`). Ungelesenes zuerst, dann das seltenste,
  dann das am längsten her. Kein Würfel: gleiche Lage und gleiches Gedächtnis geben denselben Text.
- **Gedächtnis** in `seasonState.textGedaechtnis[bereich]`: Postfach = Team-ID des Managers, andere Quellen nehmen einen eigenen Bereich.
  Gemerkt wird nur, was ein Mensch lesen kann. Keine Wertung liest es.
- **Stimmen** (`lib/text/stimmen.ts`): Hitzkopf, Rechner, Söldner, Treuer, Stiller, Star aus den Wesenszügen, dazu Haltung.
- **Antworten:** die Tat steht fest auf dem Knopf, der Satz dazu wechselt und verrät keine Folgen (`ereignisse.md`, „Vor der Wahl“).
  Die Reaktion des Spielers steht erst nach der Wahl da und gilt erst dann als gelesen.
- **Übergänge:** ein Baustein-Typ sagt genau eine Sache (z. B. Zahlen nur im Anliegen), damit jede Kombination passt. Jede neue Briefart
  bekommt einen Test, der alle Lagen durchrechnet (`tests/textbausteine.test.ts`).
- Gebaut: S91 „Spieler will reden“ (`lib/ereignisse/beschwerde-texte*.ts`), B01 Kabinenbrief nach Bestechung (`bestechung-texte*.ts`, `bestechung.md`), Marketing-Quittung (`lib/marketing/aktions-texte*.ts`).
  L24 „Die Besten der Halbserie“ (`halbserie-texte*.ts`), S36 „Hol meinen Freund“ (`freund-texte*.ts`) und häufige Kurzmeldungen
  (`lib/text/kurzmeldungen-daten.ts`): diese werden bei jedem Aufbau neu gebildet, die Meldungs-Kennung wählt die Fassung (kein Gedächtnis).
  Noch nur eine Fassung: Angebots- und Verhandlungstexte, Vertrags-, Kredit- und Vorstandsziel-Meldungen, Müdigkeits- und Scout-Funde-
  Meldungen, die übrigen Ereignis-Briefe (T32, L19, S37 und die seltenen).
