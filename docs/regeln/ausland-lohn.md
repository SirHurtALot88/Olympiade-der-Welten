# Regel `auslandLohn`: Lohn je Land im Ausland (22.12.)

**Chris 22.12. 12:33:** „wtf wir hatten doch gesagt die zahlen die selben gehälter und machen die selben verhandlungen wie der menschliche spieler?“
**Chris 22.12. 12:34:** „der lohn reglre sollte gerade in aurelien teurer sein! und in dem anderen land auch etwas teurer und den 2 schwachen dann günstiger - damit die teams dort überleben“

Die Zahlen unten sind eine Entscheidung des Koordinators nach dieser Vorgabe, keine Zahlen von Chris. Sie sind Stellschrauben.

## Was die Regel tut (Stempel `seasonState.auslandLohn`, Abfrage `auslandLohnAktivFuer`)

- **Gehalt** eines Auslandsvertrags = unsere normale Gehaltsforderung (`normale-forderung.ts`) mal Länderfaktor (`lib/schatten/lohn-land.ts`): Aurelien 1,20, Solmara 1,10, Brumeval 0,75, Vesperia 0,65. Die alte Formel `0,22 × MW`, die Geldkraft und der Lohnregler je Gebiet entfallen dort.
- **Gehalt steht bis Vertragsende** (kein halbes Nachziehen im Jahresabschluss).
- **Verlängerung** zur neuen Forderung und auf seine Wunschlaufzeit.
- **Der Spieler entscheidet mit:** Er sagt die Verlängerung ab und geht, wenn er seinem Klub deutlich voraus ist (ab 1,25 mal Schnitt der besten sechs, `LAND_ABSAGE_UEBER_KLUB`), anderswo mindestens 15 % mehr gezahlt wird (also nur Brumeval und Vesperia) und er nicht treu („loyal“) ist. Zum alten Klub kommt er im selben Fenster nicht zurück.
- **Handgeld** beim Verpflichten eines Vertragslosen wie bei uns (0/20/40/60 % des Jahresgehalts nach Marktklasse, Stempel `handgeldRegel`), sonst wie bisher das halbe Jahresgehalt.
- **TV-Geld** als Vielfaches unseres TV-Gelds: 4,5 / 2,8 / 0,75 / 0,5 (`AUSLAND_TV_LANDLOHN`).
- **Kein Bietaufschlag** zusätzlich zum Länderfaktor.
- **Erstverteilung:** je offenem Platz wird die mittlere Forderung im Pool zurückgelegt; Klubs, die sich 12 davon nicht leisten können, holen vorab 9 der billigsten Spieler. Mindestkader 12 (vorher 10).

Braucht `auslandGeld`. **Nur neue Spiele**; Rückweg `OLY_AUSLAND_LOHN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Messen

`OLY_GELD_DB=<Kopie eines Stands direkt nach dem Draft> npx tsx scripts/schatten/messe-geld-gebiet.ts --welt=neu --lohn=alt|neu [--tv-lohn=a,b,c,d]`, mit den Server-Schaltern in der Umgebung.
Gemessen am 22.12. (Stärke Liga 1 zu uns, alt → neu): AUR 1,72 → 1,72, SOL 1,26 → 1,31, BRU 0,92 → 0,90, VES 0,65 → 0,73; kein Klub unter 12.

## Noch nicht angeglichen

Laufzeit bei Neuverpflichtung, Verhandlung mit Vertragslosen, Vertrag auflösen, Mindestkader im laufenden Spiel, Budgetregel des Vorstands.

**Kaufkredit im Übergangsfenster:** nichts zu bauen. Unter `saisonKredit` (#2992) nimmt auch unsere KI keinen eigenen Kaufkredit, nur den einen Saison-Kredit nach dem Kauffenster, und den gibt es dort fürs Ausland mit.
