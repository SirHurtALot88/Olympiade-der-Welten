# Die Cash Creators als Geldverleiher (Stempel `geldverleiher`, 22.12.)

## Chris' Vorgabe (22.12.)

> „Aber wieso kamen die Kredite von der Bank, wenn ich doch zum Beispiel sage, pass auf, die Cash-Creators, die wittern ja immer irgendwie eine Chance, Cash zu
> machen. Deswegen haben die ja mit vielen auch ganz gute Beziehungen. Jetzt haben wir ja noch keine Beziehung mit den Auslandsteams etabliert, aber sonst gibt
> doch einfach mal jedem Auslandsteam eine Beziehung von 3 zu den Cash-Creators, weil die bereit sind, trotzdem Geld zu verleihen. Die Cash-Creators brauchen auch
> irgendwie immer so einen extra Geldpuffer dafür, um Kredite zu vergeben, damit sie damit Geld machen und dann langfristig ihren Kader damit finanzieren können.
> Oder Gebäudeausbauten etc. Cash-Creator ist auch ein Team prädestiniert dafür, diesen Fanartikel-Shop zu bauen, extra Spieler zu holen, die hohe
> Marketing-Values haben, die Fans geil finden und so. Das muss deren Motto sein“

## Regel

**Günstigstes Angebot (alle KI-Klubs).** Der Saison-Kredit (`saison-kredit.md`) vergleicht Bank und Klubs und nimmt das billigste Angebot, das den ganzen Betrag
deckt. Ein KI-Geber darf danach selbst nicht ins Minus laufen. Ein Mensch ist nur Geldgeber, wenn er Kredit-Budget freigegeben hat. Reicht beim Aufstocken
weder der laufende Klubkredit noch ein Bankkredit, kommt eine zweite Rate vom günstigsten Geber.

**Cash Creators (nur wenn die KI sie führt).** Alle Grenzen sind Vielfache der festen Einnahmen (`lib/finance/geldverleiher.ts`, `GELDVERLEIHER`):

| Was | Wert |
|---|---|
| Zinsnachlass auf das normale Klubangebot | 1 Prozentpunkt |
| Zusammen verliehen höchstens | 2 × feste Einnahmen |
| Je Schuldner höchstens | 0,75 × feste Einnahmen |
| Verleih-Puffer über der normalen Reserve (schrumpft um das Verliehene) | 0,75 × feste Einnahmen |
| Beziehung zu jedem Auslandsklub | 3 |

- **Ausland:** Ist ihr Angebot billiger als die Bank, leiht der Auslandsklub bei ihnen (`schatten-kader-sicherung.ts`). Die Welt merkt sich den Geber
  (`SchattenKredit.geber`) und jede Zahlung (`darlehenBuchungen`); `verbucheKlubDarlehen` bucht dieselben Beträge bei uns (Kasse, `seasonState.klubDarlehen`,
  Kontoauszug). Verliehen wird nie mehr, als die eigene Vorschau bis Saisonende übrig lässt. Im Startfenster und im Draft leiht sie nicht ins Ausland.
- **Kein Horten:** Was über Puffer und Reserve liegt, fließt wie bei allen in Kader und Gebäude.
- **Fanshop:** 40 % statt 10 % des Gebäudegelds aus dem Überschuss, bis Stufe 5 statt 3, im Bauplan 30 Punkte Vorrang.
- **Spieler:** Beim Kaufen zählt die Vermarktbarkeit (wie auf der Marketing-Seite, `lib/ai/werbe-wahl.ts`) als Zu- oder Abschlag von bis zu 30 Punkten.

## Stempel und Rückweg

Nur neue Spiele (`stempleGeldverleiherNeuesSpiel`, `ursprung: "neu"`). `OLY_GELDVERLEIHER=alt` ab dem nächsten gewerteten Spieltag, `alt-sofort` sofort.

## Offen

- Im Startdraft und beim Bauen direkt nach dem Draft wirken Fanshop-Vorrang und Vermarktbarkeit noch nicht (`draft-adapter.ts`, `ki-draft-bau.ts` baut der
  Thread „KI-Klubs ihr Geld ausgeben lassen“ gerade um). Der Puffer kommt dort auf `kiGeldRuecklage`, sobald deren Änderung auf `main` ist.
