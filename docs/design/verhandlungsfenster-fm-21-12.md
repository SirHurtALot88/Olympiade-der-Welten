# Verhandlungsfenster auf Football-Manager-Tiefe (Mockup 21.12.)

Mockup: `public/mockups/verhandlungsfenster-fm-21-12.html` (eine Datei, kein Spielcode).
Aufruf: `#vorschlag #runde1 #spieler #rot #einigung`, `?still=1` ohne Leiste. Aufnahmen hier: `NN-szene-1920.png` / `-2560.png`.
Stil, Schriften, Kacheln und Hover-Technik stammen aus `verhandlungsmaske-19-12.html` (unverändert gelassen).

## Was zu sehen ist (drei Spalten, nichts scrollt)
- **Links „Spieler im Überblick“:** Porträt, Klasse in Klassenfarbe, Rasse, Alter, Klub; OVR als Spanne, PP mit Rang, Potenzial als Wort,
  Marktwert als Spanne; Vertrag beim alten Klub, Form, Moral (Gesicht + Zahl), Gesundheit; Einsätze, PP der letzten Saisons und
  letzten 8 Spieltage als Balken; vier beste Eignungen; Eigenschaften; Team-Fit, Kaderstärke und Kaderränge bei uns.
- **Mitte „Dein Angebot“:** 1 An den Klub (Ablöse, Zahlweise Sofort/1 bis 5 Raten mit „davon sofort“, Weiterverkaufsanteil,
  Einsatz-Bonus, Zeile „So sieht es der Klub“ nur in Worten, Wunsch, Vorliebe, Geduld). 2 An den Spieler (Gehalt, Laufzeit,
  Handgeld gesperrt, Kaderrolle mit Einsatzquote, seine eine Klausel, Gesamtkosten über die Laufzeit, Tendenz als Wort).
- **Rechts „Verlauf und Paket“:** Runden als Gesprächsfolge, Mitbieter-, Rivalen-, Wechselwunsch-Satz, Spieler-Gespräch;
  Paket gegen freie Kasse, Transferrahmen, Gehaltsrahmen, Gehaltssumme gegen zwei Linien, ein Satz dazu; Knöpfe.

## Szenen
1 Vorschlag · 2 Runde 1 mit Gegenangebot · 3 Klub einig, Spieler fordert Ausstiegsklausel (gewährt) · 4 Paket rot · 5 Einigung.
Szene 6 (eigenen Spieler verkaufen / Gebot erhalten) ist **nicht gebaut**.

## Baustein → echter Code
| Baustein | Datei |
|---|---|
| Gebot, Raten, „davon sofort“, Wunsch, Vorliebe-Satz, Sprüche, „Diese Saison“, Kasse-/Vorstand-Sätze | `app/foundation/spielerprofil/AngebotMachen.tsx` |
| Regler in 0,5er-Schritten, Geduld als 5 Punkte | `app/foundation/spielerprofil/VerhandlungRegler.tsx` |
| Raten-Rechnung, Rate dieser Saison | `lib/finance/abloese-raten.ts` |
| Wunsch, Abstand-Warnung nur in Worten, Sprüche | `lib/market/angebot-verhandlung.ts`, `angebot-verhandlung-text.ts` |
| Rolle, Klausel, Tendenz im Spieler-Gespräch | `SpielerGespraech.tsx` (Branch `claude/project-thread-wmpqe1`, hier nur nach Beschreibung) |
| Team-Fit, Kaderränge, Apron, Gesamtkosten, Handgeld | `app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx` |
| Stufenfarben 10/20/40/20/10 | `lib/foundation/stufen-farbe.ts` |
| Alterswort nur voll gescoutet | `lib/alter/alter-anzeige.ts`, `spielerprofil/AlterWorte.tsx` |

## Nur gespielt (Skript, nicht gerechnet)
Alle Sätze von Klub und Spieler, Geduld-Verlauf, Tendenz, Mitbieter. Alle Geldwerte, Ränge, PP, Einsätze, Form, Moral sind
Beispielwerte. Die Summen (Rate, Paket, „dem Klub so viel wert wie“, Forderung je Rolle) rechnet das Mockup grob selbst nach.
Echt sind Name, Klasse, Rasse, Eigenschaften, die vier besten Disziplinen und die Ausgangswerte Marktwert/Gehaltsforderung.

## Neu gegenüber dem Code
- Die ganze linke Spalte als kompakte Zusammenfassung im Fenster (Daten gibt es, die Zusammenstellung nicht).
- Verlauf der Runden als Gesprächsfolge (heute nur der letzte Spruch); ältere Runden als Einzeiler.
- Zeile „So sieht es der Klub“ (alle Wort-Urteile an einer Stelle) und „dem Klub so viel wert wie X C sofort“.
- Klub- und Spieler-Teil in EINEM Fenster; Paket als Balken statt Sätze; Marktwert-Spanne als Band am Regler.

## Offene Punkte für Chris / Opus
- **Schritt am Ablöse-Regler:** Mockup nutzt 0,5 C wie der Code. „5 % des Marktwerts“ würde bei fremden Spielern den
  verdeckten Marktwert verraten.
- **Linien:** Mockup zeigt 1,00 / 1,15 (Auftrag); `docs/regeln/ligageld.md` nennt für neue Spiele 1,15 / 1,35. Am Stempel lesen.
- **Rolle und Forderung:** Mockup: größere Rolle senkt die Forderung (−5 % Star bis +12 % Reserve). Richtung am Code prüfen.
- OVR und Eignungen fremder Spieler stehen als Spanne (Nebel). Erste Rate zählt im Mockup zur laufenden Saison.

## Vorschlag Bau-Scheiben (je ein PR)
1. Fenster-Gerüst: neue Komponente, drei Spalten, heutiges `AngebotMachen` unverändert in der Mitte.
2. Linke Spalte „Spieler im Überblick“ (nur lesen, Nebel-Regeln, Mehrspieler: aktives Team).
3. Klub-Block als Kacheln (Ablöse, Zahlweise, Weiterverkauf, Einsatz-Bonus) plus Zeile „So sieht es der Klub“.
4. Rechts „Paket gegen Budget“ als Balken, liest dieselbe Funktion wie die Buchung.
5. Verlauf der Runden (Rundenfolge im Angebot speichern und anzeigen, Lage-Sätze).
6. Spieler-Block ins selbe Fenster (Rolle, Klausel, Tendenz, Gesamtkosten).
7. Verkäufer-Seite (Gebot erhalten) in derselben Maske; danach altes Fenster entfernen, Abgleich gegen dieses Mockup.

## Stand Bau (21.12., Scheiben 1 und 2)
Gebaut: `VerhandlungsFenster.tsx` (Fenster über dem Profil, drei Spalten, Esc schließt) mit Einstieg `VerhandlungsStart` im Vertrag-Tab (ersetzt dort den kleinen Kasten, öffnet auf „Verhandeln“),
linke Spalte `VerhandlungUeberblick.tsx` (nur lesen, Nebel als Spanne, „Bei uns“ gegen das aktive Team) mit Rechnung `lib/market/verhandlung-ueberblick.ts`, CSS `verhandlungsfenster.css` (aus dem Mockup, Maße über `--u`).
Mitte: das heutige `AngebotMachen` unverändert (Klausel-PRs #2864/#2869/#2872 waren nicht auf main, daher kein Klub-/Spieler-Block). Rechts: Verlauf der eigenen Gebote als Zeilen; Paket steht noch im Angebot.
Team-Fit ist ein Wort aus der Zahl der Disziplinen, in denen er sicher unter unsere besten sechs käme (nicht die Fit-Zahl des Wechselwillens). Harness: `scripts/aufnahme-verhandlungsfenster.mjs`.
Offen: Scheiben 3 bis 7.
