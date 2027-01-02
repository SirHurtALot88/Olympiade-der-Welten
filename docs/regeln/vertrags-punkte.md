# Vertragspunkte: Rolle und Klauseln an jedem Verhandlungstisch

**Chris, 24.12. (wörtlich):** „nein sofort umbauen das soll ja drin sein, das soll wie normale verhandlungen alles beinhalten warum hast du das dort nicht?“ und „wtf rolle und klauseln etc muss auch beim verlängern drin sein!!“

## Die eine Liste

`lib/contracts/vertrags-punkte.ts`, `VERTRAGS_PUNKTE`: Gehalt, Laufzeit, Vertragsform, Werbeklausel, Handgeld, Rolle, Ausstiegsklausel, Einsatzprämie. Kauf, Draft, Verlängern und Vertragslose bieten dieselben Punkte an. Gerechnet und gebucht wird für alle Tische in `lib/contracts/vertrags-punkte-rechnung.ts` (`rechneVertragsPunkte`, `wendeVertragsPunkteAn`), angezeigt von `VertragsPunkteFeld.tsx`. Keine eigenen Zahlen: Rolle aus `kaderrolle.ts`, Klausel und Prämie aus `spieler-klauseln.ts`/`klauseln.ts` wie beim Kauf. Siegbonus gibt es je Spieler am Tisch nicht (nur die teamweite Siegprämie im Büro). Am Spieler-Tisch ist die Höhe der Ausstiegsklausel frei in den Stufen des Servers wählbar (Regler, 1,3- bis 2-fach), darunter stehen die Gehälter je Saison mit Summe (dieselbe Verteilung wie bei der Unterschrift, `verteileJahresgehalt`).

## Die vier Wege (`VERTRAGS_WEGE`)

Was ein Tisch nicht anbietet, steht dort mit Grund: Kauf vom Klub ohne wählbare Werbeklausel (Werbung läuft in neuen Spielen teamweit) und ohne Handgeld (es gibt eine Ablöse), Verlängerung ohne Handgeld. Test `tests/vertrags-punkte.test.ts` prüft alle vier Wege gegen die Liste.

## Verlängern, Vertragslose, Kauf vom Klub

- Stempel `vertragsPunkte`, Rückweg `OLY_VERTRAGS_PUNKTE=alt`. **Anbieten** kann man in allen Spielen; **eigene Forderungen** des Spielers (Klausel, Prämie) gibt es nur mit `verhandlungSpielraum` und `verhandlungKlauseln` (`tisch-vertragspunkte.ts`).
- Wirkung: Ein Rollenversprechen zählt für die Moral und eine Ausstiegsklausel zieht (KI) auch in alten Spielen, die diese Stempel nie hatten (`rollenZusageWirkt`, `ausstiegWirktOhneKlauselStempel`). Neue Spiele mit Rückweg auf den alten Stempeln bleiben beim Rückweg.
- **Verlängern:** vorgewählt ist, was heute gilt (Rolle, Klausel, laufende Prämie). Die neue Vereinbarung **ersetzt** die alte, nie zwei: abgewählt heißt gestrichen, die alte Prämie ist erledigt. Verlängern ohne Tisch (KI, Schnellweg) lässt alles, wie es ist.
- **Vertragslose:** auch als Zusage für das nächste Fenster; die Punkte stehen in `KaufZusageKonditionen.punkte` und werden mit der Ankunft gebucht. Erwartete Rolle: Stärke-Rang im Kader (mindestens 12), Egomanen eine Stufe höher.
- **Kauf vom Klub:** Rolle und verlangte Klausel/Prämie wie bisher im Spielergespräch. Was er nicht verlangt, kann man dort **von sich aus anbieten** (`freiwillig`), das senkt seine Forderung.
- KI-Käufe und KI-Verlängerungen vereinbaren weiter nichts Neues.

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
