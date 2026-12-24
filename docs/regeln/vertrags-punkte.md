# Vertragspunkte: Rolle und Klauseln an jedem Verhandlungstisch

**Chris, 24.12. (wörtlich):** „nein sofort umbauen das soll ja drin sein, das soll wie normale verhandlungen alles beinhalten warum hast du das dort nicht?“ und „wtf rolle und klauseln etc muss auch beim verlängern drin sein!!“

## Die eine Liste

`lib/contracts/vertrags-punkte.ts`, `VERTRAGS_PUNKTE`: Gehalt, Laufzeit, Vertragsform, Werbeklausel, Handgeld, Rolle, Ausstiegsklausel, Einsatzprämie. Kauf, Draft, Verlängern und Vertragslose sollen dieselben Punkte anbieten. Gerechnet und gebucht wird für alle Tische in `lib/contracts/vertrags-punkte-rechnung.ts` (`rechneVertragsPunkte`, `wendeVertragsPunkteAn`), angezeigt von `VertragsPunkteFeld.tsx`. Keine eigenen Zahlen: Rolle aus `kaderrolle.ts`, Klausel und Prämie aus `spieler-klauseln.ts`/`klauseln.ts` wie beim Kauf. Siegbonus gibt es je Spieler am Tisch nicht (nur die teamweite Siegprämie im Büro).

Stand: **Draft fertig**. Verlängern, Vertragslose und freiwillige Klauseln beim Kauf sind der zweite Schritt.

## Draft (Stempel `vertragsPunkte`)

- Gilt, wo `draftLaufzeit.ursprung = "neu"` (auch im laufenden Draft), solange der Draft nicht fertig ist; Rückweg `OLY_VERTRAGS_PUNKTE=alt`.
- Rolle braucht `verhandlungSpieler`, Klausel und Prämie brauchen `verhandlungSpielraum` und `verhandlungKlauseln`.
- Vorgewählt ist seine Forderung (erwartete Rolle, Verlangtes gewährt), „Forderung annehmen“ bleibt ein Klick.
- Erwartete Rolle im Draft (`draft-vertragspunkte.ts`): Rang nach Preis im **erwarteten vollen Kader** dieses Teams (Verpflichtete plus je freiem Platz bis 14 das, was die Kasse erwarten lässt: lineare Preisleiter), nicht gegen die paar schon Gedrafteten; Egomanen eine Stufe höher.
- Es gibt keinen abgebenden Verein: eine Ausstiegsklausel verlangt niemand, man kann sie anbieten. Eine Einsatzprämie verlangt, wer sie auch beim Kauf verlangt.
- Faktor auf seine Forderung in den Grenzen des Rollen-Faktors beim Kauf (0,85 bis 1,6).
- Gebucht: `rollenVersprechen` und `promisedRole`, `ausstiegsKlausel` (bis zum Vertragsende), Einsatzprämie als `klauselVertraege`.
- Wunschliste und KI picken wie bisher, ohne Zusagen. Schon gemachte Picks bleiben unverändert (keine Zusage = nicht vereinbart).
- **Stammspieler-Hinweis** (`gehaltsNachlass`): solange der Pflichtkader nicht steht, misst er am Draft-Tisch gegen denselben erwarteten vollen Kader (je Preisplatz die typische Stärke).
