# Gebäude und Arena-Ausbau im neuen Stil (Fable, 30.11.)

Auftrag Chris, 30.11.: die Gebäude-Seite als klickbares Mockup im Stil vom 17./18.11., mit den Arena-Ausbauten (Steh, Sitz, Loge) und der
Zahlung aus dem Investitionstopf mit harter Vorstands-Freigabe. Entwurf: kein App-Code angefasst, nichts committet, 0 PixelLab-Generationen.

## Ansehen

| Was | Datei |
|---|---|
| Mockup, klickbar | `public/mockups/gebaeude-modern-30-11.html` |
| Bilder | `docs/design/gebaeude-modern-30-11/01` bis `04` |

Adresse: `?z=normal|knapp|spar|ki`, `?sel=<gebäude-id>|steh|sitz|loge`, `?plan=1` (Arena-Ausbau vorgewählt), `?still=1`.

| Bild | Zustand |
|---|---|
| `01-gebaeude-ausbau-1920.png` | Normalfall: Recovery Center gewählt, Ausbau auf Stufe 3 |
| `02-arena-ausbau-freigabe-knapp-1920.png` | Quote 70 %: Arena-Ausbau geplant (2 × Steh, 1 × Sitz), teure Gebäude rot |
| `03-sparauflage-1710.png` | Sparauflage bei 1710×1112: Ausbau gesperrt, Grund und Ausweg im Blatt |
| `04-gebaeude-2560.png` | 2560×1440 |

Geprüft bei 1920×1080, 2560×1440 und 1710×1112: kein Seitenscroll, kein Überlauf, keine Konsolenfehler.

### Echt und erfunden

| Echt | Erfunden |
|---|---|
| Sieben Gebäude mit Wirkung, Ausbaukosten und Unterhalt je Stufe (`facility-catalog.ts`) | Kasse, Topf-Beträge, Vertrauen |
| Arena: Grundarena 3.000 + 1.000, Schritte, Obergrenzen 15.000 / 10.000 / 1.200, Staffelpreise, Unterhalt je Schritt, Ticketpreise, Liga-1-Faktor 4/3 (`arena-modell.ts`) | Zustand, Effizienz, Wartungskosten, Rückbau-Erstattung |
| Regeln der Freigabe: Investitionstopf, Sparauflage ohne Gebäude, Ausweg „Alles auf eine Karte“ (`pruefeGebaeudeGegenVorstandFreigabe`) | Fanbasis, Stimmung, Auslastung, Beliebtheit |

## Aufbau

- **Kopf:** Team (umschaltbar für Manager mit mehreren Teams), wer die Gebäude steuert (selbst oder an die KI delegiert), sechs Kennzahlen.
  Der **Investitionstopf frei** steht dort als eigene Kachel mit der Quote des Vorstands.
- **Gebäude (links oben):** sortierbare Liste mit Stufen-Balken, Wirkung jetzt und danach, Kosten der nächsten Stufe, Unterhalt, Einnahmen,
  Zustand und Plan. Filter nach Zustand, Umschalter Liste/Karten. Kosten, die der Vorstand nicht freigibt, stehen rot.
- **Arena (links unten):** Schema der Arena, je Platzart ein Balken bis zur Obergrenze, „bringt ca.“, Kosten des Plans und ein Zähler für die
  Schritte. Rechts Fanbasis, Stimmung, Beliebtheit, Dauerkarten und der Sprung zu „Finanzen · Arena & Fans“.
- **Blatt (rechts):** für das gewählte Gebäude drei Reiter (Ausbau, Wartung, Rückbau). Im Ausbau die Stufenleiter 1 bis 5 mit Wirkung, Preis
  und Unterhalt; ein Klick auf eine Stufe setzt den Plan. Darunter Vorher/Nachher, die **Vorstands-Freigabe** als Balken (ausgegeben, dieser
  Ausbau, nicht freigegeben) und das Investitions-Radar. Unten ein Knopf in zwei Stufen: erst prüfen, dann bestätigen. Für die Arena zeigt
  dasselbe Blatt die Summe aller geplanten Schritte.

Das alte Gebäude „Arena Upgrade“ taucht nicht mehr auf: unter der Arena-Regel zahlt und kostet es nichts und ist nicht ausbaubar; an seine
Stelle tritt der Arena-Block.

## Funktionen heute → Platz im Mockup

| Funktion heute (Quelle) | Platz im Mockup |
|---|---|
| Kopf mit Team, Steuerung, Saison (`FacilitiesV2NewLook.tsx`) | Kopf links |
| Kennzahlen Cash, Einnahmen, Unterhalt, Netto, Regeneration, Trainings-XP | Kacheln im Kopf |
| Kennzahlen Scouting, Analytics, Beliebtheit | Wirkung in der Zeile des Gebäudes; Beliebtheit im Arena-Block |
| Klick auf „Netto“ sortiert nach Netto | jede Spalte sortierbar |
| Zustands-Ampel als Filter (gut, Warnung, Risiko, nicht gebaut) | Filter-Chips mit Anzahl |
| Ansicht Karten / Liste | Umschalter rechts im Kopf der Karte |
| Gebäudekarte: Stufe, Zustand, Effizienz, Unterhalt, Netto, Wirkung | Zeile der Liste bzw. Karte |
| „Dein Plan“ mit Zielstufe | Spalte „Plan“, Umriss im Stufen-Balken, Klick in der Stufenleiter |
| Investitions-Radar „Nächstes bestes Upgrade“ mit Sprung | drei Kacheln im Blatt, Klick wählt das Gebäude |
| Kosten-Kurven Ausbau und Unterhalt | Stufenleiter mit Preis und Unterhalt je Stufe (Zahl statt Kurve) |
| Aktionsleiste: Konsequenz-Vorschau, Upgrade, Wartung, Downgrade | Reiter und Vorher/Nachher im Blatt, Knopf unten |
| Dialog in zwei Stufen: Vorschau mit Bestätigungs-Token, dann bestätigen | Knopf „prüfen“, danach „bestätigen“ |
| Vorschau: Kosten, Erstattung, Unterhalt und Einnahmen vorher/nachher, Kasse danach, Warnungen, Sperrgründe | Kacheln im Blatt, Meldung in Rot mit Klartext |
| Wartung: Zustand und Effizienz vorher/nachher, Kosten, Kasse danach | Reiter „Wartung“ |
| Specialist Wing: Variante wählen, danach nicht wechselbar | Auswahlfeld im Reiter „Ausbau“, Knopf gesperrt bis zur Wahl |
| Sperre der Verwaltung mit Grund (`managementLocked`) | Meldung im Blatt, Knopf gesperrt (wie Zustand „an KI delegiert“) |
| Sprung zu Training und Teams | Knöpfe im Kopf, Schiene |
| Liga-Übersicht der Gebäude (`facilities-overview-v2`): Portfolio, Budget, Ausbau-Fortschritt | Kennzahlen im Kopf und Zähler „5 von 7 gebaut · Ausbaustufen 10 von 35“ |
| Arena-Ausbau von Hand: Steh +1.000, Sitz +1.000, Loge +100, Obergrenzen (`arena-ausbau.ts`, heute in `ArenaAnsicht.tsx` auf der Finanzseite) | Arena-Block mit Zählern, Blatt „Ausbau planen“ |
| „kostet / bringt ca.“ je Schritt | je Platzart und als Summe im Blatt, dazu „rechnet sich nach“ |
| Harte Vorstands-Freigabe für Bau und Ausbau, Sparauflage, „Alles auf eine Karte“ | Kachel im Kopf, Balken im Blatt, rote Preise, Sperrgrund mit Ausweg |
| Dauerkarten, Ereignisse je Heimspiel | bleiben auf der Finanzseite; hier nur Anzeige und Sprung |
| Delegation des Bereichs „Gebäude“ an die KI | Angabe im Kopf, Hinweis im Blatt mit Sprung zu den Einstellungen |

## Offene Fragen an Chris

1. **Wo wohnt der Arena-Ausbau?** Heute auf der Finanzseite (Reiter „Arena & Fans“). Gezeichnet ist er zusätzlich hier, mit demselben
   Schreibweg. Soll er an beiden Stellen stehen oder nur noch bei den Gebäuden?
2. **Wartung und Vorstand.** Die Freigabe prüft heute nur Bau und Ausbau. Soll Wartung frei aus der Kasse bleiben (so gezeichnet) oder
   ebenfalls gegen den Investitionstopf laufen?
3. **Rückbau.** Die Erstattung landet in der Kasse. Soll sie wie ein Verkaufserlös der Quote unterliegen? Für die Arena gibt es heute keinen Rückbau.
4. **Kosten-Kurven.** Ersetzt durch die Stufenleiter mit Zahlen. Reicht das, oder willst du die Kurve zurück?
5. **Mehrere Stufen auf einmal.** Der Plan erlaubt „bis Stufe 5“. Heute baut ein Klick genau eine Stufe. Soll der Knopf den ganzen Plan in
   einem Zug buchen oder weiter Stufe für Stufe?
6. **Namen.** Recovery Center, Scouting Office, Analytics Room, Fan Shop, Academy, Specialist Wing sind englisch. Eindeutschen?
7. **Fremde Teams.** Die heutige Übersicht zeigt nur das eigene Team. Soll ein Liga-Vergleich der Gebäude dazu (Rang 1 = am besten ausgebaut),
   im Scouting-Nebel vergröbert?
