# Transfermarkt: Geld & Freigabe sichtbar und verschiebbar (28.11., Auftrag 0g, aa, ab)

Anlass (Chris): 45,9 C Cash, aber kein Kauf möglich; Ursache war die Aufteilung Transfer-/Gehaltstopf, im Transfermarkt nicht sichtbar.

## Was gebaut ist
- **Tafel „Geld & Freigabe“** (`app/foundation/transfermarkt-modern/GeldFreigabeTafel.tsx`): Kasse, Transfertopf frei/gesamt, Gehaltstopf frei/gesamt (groß je Saison, klein je Spieltag), Vorstandsquote, Regler „Transfer ↔ Gehalt“ (0,5er-Schritte), Knopf „Budget angleichen“, Kauf-Vorschau des Ziels (gewählter Spieler, sonst teuerster Wunsch auf der Merkliste).
- **Eine Rechenstelle:** `lib/market/transfermarkt-geld-freigabe.ts` liest `kaufRahmen` und prüft mit `pruefeKaufGegenRahmen` (aus `pruefeKaufGegenVorstandFreigabe` herausgelöst, Kaufweg und Anzeige rufen dieselbe Funktion). Der Angleich-Plan wird mit `setzeUmschichtung` trocken geprüft und danach über den bestehenden Schreibweg `POST /api/finance/vorstand` (`umschichten`, hinter `authorizeServerRoomWrite`) geschrieben. Team = `activeManagerTeamId`.
- Plan legt Überziehungen nach (ein Topf, der schon über Budget liegt, zeigt „frei 0“ und verdeckt das Defizit) und sagt ehrlich, wenn Verschieben nicht hilft (Kasse leer, beide Töpfe zu klein, Gehalt → Transfer nur im Transferfenster).
- **Kaufdialog** (Verhandlungstisch): Sperre nach Topf mit Klartext und „Budget angleichen“; Vorstandsgründe doppeln nicht mit der Blockerliste.
- **Klartext statt Schlüssel:** `lib/market/transfermarkt-gruende.ts` (`marktGrundText`) und neue Einträge in `parse-room-write-context.ts`; Verkaufs- und Kaufdialog nutzen sie, nie ein roher Schlüssel.
- **Filter „bezahlbar“** = Topf-Logik (Ablöse Transfertopf, Gehalt Gehaltstopf).
- **Gender-Filter** (männlich/weiblich/neutral, in der Filterzeile; im Draft über das Panel) und **Wertfelder mit Komma** (`ZahlFeld`: Rohtext bleibt, Pfeil und ± in 0,5er-Schritten; gilt für Marktwert, Gehalt, Value).
- „10 → 10Minimum 8“: fehlender Abstand der Nebenzahl behoben; der Platzhalter „Vorstand-Freigabe folgt mit Finanzen V2“ entfällt (Daten kommen jetzt aus dem Spielstand).
- Verkaufserlös-Quote im Verkaufsreiter bewusst nicht aus dem Client gerechnet (gemeinsames Fenster = 100 % frei, Server-Schalter).

## Abgleich (Aufnahmen aus der echten App, Kopie des Live-Abbilds `/tmp/abb/0g.sqlite`, Team D-P)
Bilder: `docs/design/transfermarkt-geld-freigabe-28-11/app-{1-markt,2-auswahl,3-filter}-{1920,2560}.png`; Skript `scripts/screenshot-transfermarkt-geld-freigabe.ts`. Kein Seitenscroll bei 1920×1080 und 2560×1440.
Drin: alle Punkte oben. Angepasst: Knopf „Budget angleichen“ ist im geschlossenen Fenster grau und nennt den Grund. Kein Mockup existiert für die Erweiterung; Stil der Tafel folgt dem bestehenden Markt-Mockup (Tokens, Stapel, Vorstandskarten).

Tests: `tests/transfermarkt-geld-freigabe.test.ts`.
