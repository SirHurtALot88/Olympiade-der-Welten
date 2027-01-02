# Klubgespräch (KM5, 27.12.)

Stempel `klubGespraech` (nur neue Spiele, gilt nur mit `klubGedaechtnis`), Rückweg `OLY_KLUB_GESPRAECH=alt`, Notbremse `alt-sofort`.
Kredite am Tisch: `klub-kredit.md`.
Vorgabe Chris (27.12.): Gefallen und Manager-Gedächtnis ja, Wette nein, Scouting-Wissen ist Verhandlungsware wie bei Civilization, kein Geschenk.

## Was auf den Tisch kann

- **Geld**: nur auf einer Seite; ein KI-Klub gibt nur, was über seinem Puffer liegt. Ein Gefallen wird nie zu Geld.
- **Bericht**: Scouting-Wissen über einen fremden Spieler, ab 15 % Vorsprung, je Spieler, Empfänger und Saison einmal.
- **Nicht abwerben** (gilt für beide, bis Saisonende), **Vorkaufsrecht** (bis Ende der nächsten Saison), **Nicht bieten** (diese Saison).
- **Gefallen** klein (deckt einen Bericht) oder groß (deckt eine Abmachung), zwei Saisons einlösbar, höchstens zwei offene je Richtung (der Gefallen aus einem Wortbruch kommt obendrauf).

## Preis und Obergrenze (Sichtung 27.12.)

- **Nicht abwerben** kostet den anderen: 2,5 C Grundpreis, je Spieler von mir, den er will (KI-Merkliste: interessiert 1,5 C + 8 % MW, Wunschziel 3 C + 15 % MW), plus 10 % des Marktwerts über seinem Kaderschnitt (fünf Beste).
- **Nicht bieten** kostet nach Interesse 2 bis 30 % des Marktwerts plus 1 C.
- Höchstens zwei laufende „Nicht abwerben“ je Klub und zwei „Nicht bieten“ je gebundenem Klub.

## Keine Geldmaschine (27.12.)

- **Geldbremse:** Wer Bargeld verlangt, dem zählt die Ware gedämpft. Jedes weitere C zählt `0,5^(G/X)`, G = in dieser Saison über Gespräche erhaltenes Geld (`klubHandel.gespraechsGeld`), X = `geldBremseWeite` 2,5 C. Geschlossen gerechnet, Aufteilen bringt nichts. Auch für die Anrufe der KI. Reiner Tausch bleibt.
- Jedes laufende Vorkaufsrecht desselben Gebers auf denselben Spieler bei einem anderen Klub halbiert den Wert für den nächsten.
- „Nicht bieten“: höchstens zwei, auch innerhalb eines Vorschlags.
- Gemessen (`scripts/miss-geldmaschine.ts`, neues 40er-Spiel): alles ausreizen an 39 Klubs bringt je Saison 13 C (60 Spieler bekannt) bis 15,5 C (Vollwissen), vorher 2110 bis 3578 C. Ein einzelnes Geschäft 1 bis 2 C.
- Geld steht im Kontoauszug und zählt im Vorstands-Topf (`klubZahlungen`: gezahlt wie ein Kauf, erhalten wie ein Verkauf).

## Antwort

KI-Klubs gewichten Geld, Gefallen und Berichte nach Manager-Charakter und antworten je Typ mit eigenen Sätzen (`KLUB_SAETZE`). Drei Stufen: Keine Chance, Fehlt noch etwas, Einverstanden.
Ein Nein kostet Geduld (1, keine Chance 2; 5 Punkte, befreundet 6, angespannt 4), leer heißt: bis nächste Woche zu. Ein Ja bucht erst beim Handschlag.
Zwischen zwei Menschen rechnet niemand: der Vorschlag geht an den anderen, er nimmt an oder lehnt ab. Unter Menschen ist Geld auf das 1,35-Fache des Werts begrenzt.

## Folgen und Bruch

- Verwaltet in `verwalteAngebote` (nach den Angebots-Vorgängen). KI-Gebote gegen eine Zusage werden nicht angelegt; nur Draufgänger und Hitzköpfe brechen bei einem Wunschziel manchmal.
- Menschen dürfen brechen, werden am Tisch vorher gewarnt. Bruch (Mensch und KI gleich): Zusage tot, Eintrag in der Akte, die Stimmung sinkt, Klubs, die das Opfer mögen, kühlen ab, und das Opfer hat beim Täter einen großen Gefallen gut (nicht zwischen zwei Menschen). Einen Menschen als Täter kostet es zusätzlich zwei Saisons 30 % Aufschlag am Gesprächstisch.
- Vorkaufsrecht: die Verkäufer-KI lässt ein fremdes Gebot eine Woche liegen.
- Gefallen verweigert: Eintrag beim Manager. Geht das Annehmen gar nicht mehr, verfällt der Anruf ohne Folgen und der Gefallen bleibt offen (Koordinator, 02.01.).

## Anrufe

KI-Klubs rufen nur menschliche, nicht delegierte Teams an: mindestens 3 Wochen Abstand, höchstens 6 je Saison, 2 Wochen gültig, nur mit Grund.

## Offen (bewusst nicht gebaut)

Verärgerung, wenn ein „Nicht bieten“ bekannt wird, Bündnis. Leihe, KI-Abmachungen und Freundschaftsspiel stehen in `klub-abmachungen.md`. Alle Zahlen sind ungemessene Startwerte (`KLUB_HANDEL_ZAHLEN`, `KLUB_ANRUF`).

## Code

`lib/klub/klub-gespraech.ts` (Server), `klub-handel-{lesen,bewertung,abschluss,folgen}.ts`, `app/api/klub/gespraech/`, `app/foundation/verhandlung/KlubGespraech.tsx`.

## Anzeige je Posten (S1, Chris 02.01.)

Jeder Posten zeigt **ganze Punkte** (grob 1 Punkt = 1 C), eine Farbe (grün, gelb) und einen kurzen Grund; nie Nachkommastellen, sonst
verrät der Bericht den Marktwert. Gilt sofort, auch in laufenden Spielen.

**Chris, 02.01.:** „bringt ihnen wenig und dann trotzdem 2 punkte??? die würd ich ganz raus lassen und eher 2-3 geben für nen spieler
an dem die wirklich doll interese haben weil dafür geht scouting ja schnell gneug das könnten sie selber dann ja auch machen“

- **Posten ohne Nutzen gibt es nicht** (nicht eingeklappt, nicht annehmbar). Bericht, Vorkaufsrecht und Nicht bieten nur zu Spielern,
  die der Empfänger will. Nur unter Menschen entscheidet der Mitspieler selbst.
- **Bericht an einen KI-Klub:** Wunschziel 3 Punkte, „interessiert“ 2, Spitze seines nächsten Gegners 1.
- Rechnung: `berichtNutzen` (`klub-handel-bewertung.ts`), Anzeige `klub-gespraech-punkte.ts`, `klub-wille.ts`.

### Regel `klubNutzen` (Stempel `seasonState.klubNutzen`, nur neue Spiele; Rückweg `OLY_KLUB_NUTZEN=alt`)

Die KI liest die Berichte aus Klubgesprächen bei der Formkarten-Wahl.

## Regel `klubPaket` (S2, Chris 02.01.; Stempel `seasonState.klubPaket`, nur neue Spiele; Rückweg `OLY_KLUB_PAKET=alt`)

- **Schützenhilfe:** am Tisch verspricht ein Klub, an einem der nächsten 6 Spieltage seine beste freie Pluskarte gegen den Rivalen des anderen
  zu legen (Rivalität, Feindschaft oder Tabellennachbar). Höchstens ein Versprechen je Klub und Spieltag. Die KI und eine delegierte
  Aufstellung legen die Karte selbst; ein Mensch bekommt am Spieltag eine Postfach-Warnung. Abgerechnet wird nach der Wertung: ohne Karte dieses
  Wertes auf der Seite mit dem Rivalen ist es ein Wortbruch. Code `lib/klub/klub-schuetzenhilfe.ts`.
- **Leihe im Paket:** liegt neben der Leihe noch etwas auf dem Tisch, fällt die Bargebühr weg und zählt als Wert in der Waage (Verleiher:
  Mindestgebühr, Ausleiher: Listenpreis). Gehaltsanteil 60 % und bis Saisonende bleiben fest. Eine Leihe allein kostet wie bisher.
- **Tausch** läuft über den Transfertisch (Knopf am Gespräch), Spieler liegen nicht im Paket.
- **Gefallen:** klein (1 Punkt) deckt Bericht, Vortritt („Nicht bieten“) oder Leihe; groß (3 Punkte) deckt Schützenhilfe, eine Rate später oder
  einen günstigen Kredit (0,3 Nachlass auf den Banksatz, ohne Charakterfrage). „Nicht abwerben“ und Vorkaufsrecht deckt ein Gefallen nicht mehr.
- Alle Zahlen ungemessene Startwerte.

**Grund an der Leihe (02.01.):** Der genannte Platz rechnet fremde Spieler nur mit dem eigenen Scouting-Wissen (Spannen-Mitte, „wohl“ bei Unsicherheit, sonst „Könnte helfen“; `lib/klub/klub-leihe-grund.ts`). Ob die Leihe angeboten wird, rechnet der Klub echt. Die Punkte richten sich nach der Leihgebühr (Hover).
