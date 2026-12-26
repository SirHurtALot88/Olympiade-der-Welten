# Marketing-Aktionen mit Folgen (Stempel `marketingAktionen`, 26.12.)

Vorlage (von Chris freigegeben): „Alle vier Spieltage wählst du eine Aktion. Jede bringt etwas und kostet woanders. Manche gibt es nur nach einem Anlass.“ Keine verstellbaren Ticketpreise. KI-Klubs nach denselben Regeln.

## Regeln

- **Abschnitte:** Spieltage 1-4, 5-8, 9-12, 13-16, 17-20 (Ende = min(Saisonlänge, k×4)). Je Abschnitt und Klub höchstens eine Aktion. Sie wirkt sofort und ist dann fest. Nichtstun ist erlaubt, sperrt „Weiter“ nie, die Wahl verfällt am Abschnittsende.
- **Stempel: nur neue Spiele** (ab Spieltag 1, Marke `ursprung`); laufende Spielstände bleiben unverändert. Chris 26.12. zur Etappe 1 des Gesamtkonzepts: „Nein, nur in neuen Spielen“, vom Koordinator auf die Aktionen übertragen. Rückweg `OLY_MARKETING_AKTIONEN=alt`, Notbremse `alt-sofort`. Schon Gewähltes bleibt und wird immer ausgeglichen. Nur mit aktivem Marketing; Fans wirken nur mit aktiver Arena.
- **Buchung:** ein Eintrag je Wahl im Ereignisbuch (`seasonState.ereignisBuch`, Kennung `<saison>:ma:<block>:<team>`, Bericht/Nachtrag, zählt nicht im Brief-Takt), gebucht mit `bucheFolgen`. Kasse, Kontoauszug, GuV, Moral (verblasst wie bei Briefen), Vertrauen und Postfach kommen von dort. Funktioniert auch ohne die Regel `ereignisse`.
- **Kosten sind weniger Einnahmen:** nie gesperrt, auch bei leerer Kasse.
- **KI** wählt beim Spieltagsabschluss und gleich nach der ersten Wahl eines Menschen, deterministisch (Spielstand, Saison, Team, Abschnitt): Kasse unter 10 C nur Geld-Aktionen, sonst Mischung nach dem Charakter des Sportchefs. „Gesicht“ nur mit einem Spieler, der den Termin nicht ablehnt.
- **Delegation** Bereich `marketing` („Marketing-Aktionen“): die KI wählt, nie etwas, das Geld kostet (auch nicht später beim Gehalt: kein Gesicht, kein Sondertrikot). Halbautomatik = KI. Wählt der Mensch vorher selbst, gilt seine Wahl.
- **Hinweis:** nicht sperrende Meldung im Postfach, solange nicht gewählt ist.

Code: `lib/marketing/marketing-aktionen*.ts`, `lib/resolve/marketing-aktionen.ts`, `app/foundation/marketing/AktionAnsicht.tsx`, `POST /api/marketing` (`aktion: "marketing_aktion"`).

## Die sechs Aktionen (Geld für Liga 2; Liga 1 ×1,75)

| Aktion | Nutzen | Preis | Wann |
|---|---|---|---|
| Gesicht der Stadt (eigener Spieler) | 0,5 C + 25 % seines Werbegelds je Saison (der Anteil ohne ×1,75); Fans +1 / +2 / +2,5 % (Ergänzung / Stamm / Star) | seine Moral wie bei Ereignis L18: mag es +2; neutral −2/−3/−4; mag es nicht −6/−9/−12. Außerdem fordert er beim nächsten Vertrag 5 % mehr Gehalt | immer |
| Familientag | Fans +2 %, Kader Moral +1,5 | 0,8 C | immer |
| Sponsorenabend | 1,6 C | Kader Moral −2 | immer |
| Schulbesuch | Fans +1,5 %, Vorstandsvertrauen +0,1 | Kader Moral −1 | immer |
| Sondertrikot | 2,5 C | Der Spieler fordert bei einem neuen Vertrag mit diesem Klub 10 % mehr Gehalt, bis zum ersten Spieltag der nächsten Saison | ein eigener Spieler lag im vorigen oder laufenden Abschnitt in einem Einsatz mindestens 3,5 PP über der Erwartung (gemessen: 3 bis 8 von 40 Klubs je Abschnitt) |
| Fest vor dem Derby | Fans +3 %, Kader Moral +3 | 1,2 C | im Abschnitt steht noch ein Derby-Heimspiel an (dieselbe Erkennung wie die Arena) |

Gesicht: derselbe Spieler erneut in der Saison bringt Geld und Fans halb, ab dem dritten Mal ein Viertel.

Anzeige: Die Kader-Aktionen zeigen je einen anderen eigenen Spieler mit einem Satz nach Wesenszügen (`marketing-aktionen-gesichter.ts`); daran hängt keine Wirkung.

Der Gehaltsaufschlag (Gesicht 5 %, Trikot 10 %, mehrere addieren sich) steckt in `lib/contracts/forderung-aufschlag.ts` (Zeile „Bekannter Name“), unabhängig von den Unterstempeln V4 und L2; Vorschau und Buchung der Verlängerung rufen dieselbe Funktion.

## Werbetopf: Geld wird nur umverteilt

Die Seite zeigt „Stand jetzt“, was jeder Klub der eigenen Liga beim Ausgleich zahlt oder bekommt (`werbetopfJeLiga`, dieselbe Rechnung wie der Ausgleich).

Beim Buchen des letzten Spieltags eines Abschnitts wird je Liga die Netto-Summe aller Aktions-Beträge dieses Abschnitts gleichmäßig auf alle Klubs der Liga verteilt („Ausgleich Werbetopf“, Rest an den letzten Klub). Damit bleibt die Geldregel (`geld-rest.md`) unberührt.

Papierrechnung, Liga mit 20 Klubs (Liga 2): 10 Sponsorenabende (+16,0 C), 4 Familientage (−3,2 C), 1 Sondertrikot (+2,5 C) = netto +15,3 C in den Kassen. Jeder der 20 Klubs zahlt 0,77 C (der letzte den Rest). Summe aus Aktionen und Ausgleich: 0. Wer einen Sponsorenabend macht, hat also netto +0,83 C; wer nichts wählt, −0,77 C; wer den Familientag macht, −1,57 C und bekommt dafür Fans und Moral.

Hinweis: Wer nichts tut, zahlt trotzdem seinen Anteil, wenn andere Geld holen. Der Anteil je Klub lag auf dem Probestand (Spieltag 13) bei rund 0,65 C (Liga 2) und 2 C (Liga 1).
