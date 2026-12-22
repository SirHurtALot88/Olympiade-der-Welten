# Regel `auslandLohn`: Lohn je Land im Ausland (22.12.)

**Chris 22.12. 12:33:** „wtf wir hatten doch gesagt die zahlen die selben gehälter und machen die selben verhandlungen wie der menschliche spieler?“
**Chris 22.12. 12:34:** „der lohn reglre sollte gerade in aurelien teurer sein! und in dem anderen land auch etwas teurer und den 2 schwachen dann günstiger - damit die teams dort überleben“
**Chris 22.12. 14:19 MEZ:** „zur not kannst du aurelien noch etwas mehr startbudget geben in L1 und L2 wenn es hilft? genauso mit dem 2. land?“
**Chris 22.12. 14:19 MEZ:** „die beiden top ligen würde ich erwarten dass die meisten teams ihre slots ordnetlich voll machen und inkl der 2 jugendpsieler im schnitt locker auf 16+ komme“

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

## Volle Kader (Nachrücken)

- Nach der Erstverteilung und am Ende jedes Fensters (Saisonwechsel und Saisonmitte, nach Handel und guten Freien) holt reihum jeder Klub unter seinem Zielkader den billigsten freien Spieler, den er bezahlen kann (`rueckeNach`, `schattenNachruecken`). Keine Rollen, Höchstkader bleibt 18.
- Aurelien und Solmara dürfen dabei mit der Gehaltssumme 15 % über den üblichen Rahmen (`LAND_BREITE_ZUSCHLAG`), Brumeval und Vesperia nicht. Startgeld und TV-Geld bleiben unverändert.
- Gemessen am 22.12. (nur Auslandswelt, unsere Liga steht still, ohne neue Jugendspieler), Kader im Schnitt, Liga 1: Start AUR 16,4 / SOL 16,5, nach Saison 1 16,4 / 16,1, nach Saison 2 15,8 / 15,9, ab Saison 3 16,3 bis 16,9. In Saison 2 ist kein freier Spieler mehr übrig; das Loch dort kommt von der Spielerzahl, nicht vom Geld.
- Bezahlbar in Saison 2: Gehalt zu festen Einnahmen AUR 86 %, SOL 83 %, kein Klub im Minus. Über 10 Saisons höchstens 2 Klubs gleichzeitig im Minus. Stärke Liga 1 zu uns beim Start unverändert (AUR 1,72, SOL 1,31).

## Messen

`OLY_GELD_DB=<Kopie eines Stands direkt nach dem Draft> npx tsx scripts/schatten/messe-geld-gebiet.ts --welt=neu --lohn=alt|neu [--tv-lohn=a,b,c,d]`, mit den Server-Schaltern in der Umgebung.
Gemessen am 22.12. (Stärke Liga 1 zu uns, alt → neu): AUR 1,72 → 1,72, SOL 1,26 → 1,31, BRU 0,92 → 0,90, VES 0,65 → 0,73; kein Klub unter 12.

## Noch nicht angeglichen

Laufzeit bei Neuverpflichtung in den Käufen (nur das Nachrücken nimmt die Wunschlaufzeit), Verhandlung mit Vertragslosen, Vertrag auflösen, Mindestkader im laufenden Spiel, Budgetregel des Vorstands.

**Kaufkredit im Übergangsfenster:** nichts zu bauen. Unter `saisonKredit` (#2992) nimmt auch unsere KI keinen eigenen Kaufkredit, nur den einen Saison-Kredit nach dem Kauffenster, und den gibt es dort fürs Ausland mit.
