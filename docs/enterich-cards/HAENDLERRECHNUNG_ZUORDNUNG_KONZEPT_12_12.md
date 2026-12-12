# Händlerrechnung als Bild → Bestandsanteil auf 19 % (Konzept 12.12.2026, zum Absegnen)

**Wunsch von Chris (09.12.2026):** Ab 2027 schickt Chris eine Händlerrechnung einfach als Bild in den Chat. Claude liest die Positionen, findet die Artikel in LEC und markiert den passenden Bestandsanteil als Topf 19 % (statt § 25a). Das ergibt eine genaue Abrechnung ohne Aufwand für Chris.

## Hintergrund

- Ab dem 01.01.2027 gilt: Ein Zugang aus einem Nachkauf eines bekannten Artikels landet in Topf § 25a (Kauf von privat über Cardmarket), außer Chris gibt ausdrücklich 19 % an.
- Händlerware hat Vorsteuer und gehört in Topf 19.
- Auf der Steuerseite lässt sich ein Zugangs-Los schon von Hand umstellen (`setzeTopf`, „Zugänge seit dem Stichtag“).

## Ablauf

1. Chris schickt die Rechnung als Bild (Foto oder Screenshot) hier in den Chat, gern mit einem Satz wie „Händlerrechnung, bitte 19 %“.
2. Claude liest Händler, Rechnungsdatum, Rechnungsnummer und je Position Bezeichnung, Set-Code (falls vorhanden), Menge und Einzelpreis.
3. **Zuordnung:**
   - Zuerst über den Set-Code (z. B. „RA03-DE137“), dann über Name und Seltenheit.
   - Gibt es keinen eindeutigen Treffer, fragt Claude nach („Meinst du X oder Y?“) und rät nicht.
4. **Welches Los:** Der jüngste Zugang dieses Artikels seit dem Rechnungsdatum mit passender Menge.
   - Ist der Zugang größer als die Rechnungsmenge (z. B. 5 Stück, davon 3 vom Händler), wird das Los geteilt: 3 Stück Topf 19, 2 Stück bleiben § 25a.
   - Ist der Zugang noch nicht da (Bestand noch nicht gebucht), wird eine **Vormerkung** angelegt, die beim nächsten Zugang greift.
5. **Vorschlagsliste statt Blindschreiben:**
   - Claude legt die Zuordnung als Vorschlag in LEC an.
   - Chris sieht auf der Steuerseite eine Karte „Händlerrechnung vom …: N Positionen“ und bestätigt mit einem Klick (oder korrigiert einzelne Zeilen).
   - Erst die Bestätigung stellt die Lose um.
6. **Protokoll je Rechnung:** Händler, Datum, Rechnungsnummer, Positionen, umgestellte Lose und wer wann bestätigt hat. Die Rechnungsbilder selbst werden **nicht** gespeichert, weder in LEC noch im Repo.

## Wie Claude in LEC schreiben darf (ohne Chris' Passwort)

- **Vorschlag:** ein eigener **Schlüssel nur für diese eine Aktion** („Rechnungs-Vorschläge anlegen“).
  - Chris erzeugt ihn einmal in den Einstellungen; das Muster gibt es schon beim Handy-Widget.
  - LEC speichert ihn nur als Prüfwert (Hash).
  - Der Schlüssel kann nur Vorschläge anlegen, nichts umstellen und nichts löschen. Umstellen passiert erst durch Chris' Klick.
- Der Schlüssel kommt **nie ins Repo und nie in den Chat**:
  - Chris hinterlegt ihn in der Claude-Umgebung als geschützten Zugang (Netzwerk-Geheimnis für den Host `leccards.duckdns.org`).
  - Die Umgebung hängt ihn an Claudes Anfragen an, Claude sieht den Wert selbst nicht.
- **Rückfall ohne Schlüssel:** Claude gibt die Zuordnung als Tabelle im Chat aus. Chris fügt sie auf der Steuerseite in ein Feld „Rechnung einfügen“ ein und bestätigt dort.

## Bauumfang nach Freigabe

- Tabelle `RechnungsVorschlag`: Kopf mit Händler, Datum, Nummer, Status, plus Positionen (Artikel, Menge, Preis, Los, Status).
- Route `POST /api/tax/rechnung-vorschlag`: nur mit dem Aktions-Schlüssel, legt einen Vorschlag an.
- Steuerseite:
  - Karte „Offene Händlerrechnungen“ mit Bestätigen und Korrigieren.
  - Die Bestätigung teilt die Lose oder stellt sie um, über dieselbe Funktion wie der Umschalter.
- Vormerkung für Zugänge, die noch nicht gebucht sind (dieselbe Mechanik wie beim Sonderfall „privat gekaufte neue Artikel“, Abschnitt 2a im Steuerkonzept, nur umgekehrt).
- Tests: Zuordnung, Los teilen, Vormerkung, Schlüssel darf nur Vorschläge anlegen.

## Entscheidungen für Chris

1. **Vorschlag mit Bestätigungs-Klick:** okay, oder soll Claude direkt umstellen dürfen?
2. **Aktions-Schlüssel** in der Claude-Umgebung hinterlegen, oder lieber der Rückfall mit Einfügen auf der Steuerseite?
