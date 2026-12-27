# Klubgespräch (KM5, 27.12.)

Stempel `klubGespraech` (nur neue Spiele, gilt nur mit `klubGedaechtnis`), Rückweg `OLY_KLUB_GESPRAECH=alt`, Notbremse `alt-sofort`.
Vorgabe Chris (27.12.): Gefallen und Manager-Gedächtnis ja, Wette nein, Scouting-Wissen ist Verhandlungsware wie bei Civilization, kein Geschenk.

## Was auf den Tisch kann

- **Geld**: nur auf einer Seite; ein KI-Klub gibt nur, was über seinem Puffer liegt. Ein Gefallen wird nie zu Geld.
- **Bericht**: Scouting-Wissen über einen fremden Spieler, ab 15 % Vorsprung, je Spieler, Empfänger und Saison einmal.
- **Nicht abwerben** (gilt für beide, bis Saisonende), **Vorkaufsrecht** (bis Ende der nächsten Saison), **Nicht bieten** (diese Saison).
- **Gefallen** klein (deckt einen Bericht) oder groß (deckt eine Abmachung), zwei Saisons einlösbar, höchstens zwei offene je Richtung.

## Antwort

KI-Klubs gewichten Geld, Gefallen und Berichte nach Manager-Charakter. Drei Stufen: Keine Chance, Fehlt noch etwas, Einverstanden.
Ein Nein kostet Geduld (1, keine Chance 2; 5 Punkte, befreundet 6, angespannt 4), leer heißt: bis nächste Woche zu. Ein Ja bucht erst beim Handschlag.
Zwischen zwei Menschen rechnet niemand: der Vorschlag geht an den anderen, er nimmt an oder lehnt ab. Unter Menschen ist Geld auf das 1,35-Fache des Werts begrenzt.

## Folgen und Bruch

- Verwaltet in `verwalteAngebote` (nach den Angebots-Vorgängen). KI-Gebote gegen eine Zusage werden nicht angelegt; nur Draufgänger und Hitzköpfe brechen bei einem Wunschziel manchmal.
- Menschen dürfen brechen, werden am Tisch vorher gewarnt. Bruch: Zusage tot, Eintrag in der Akte, Manager merkt ihn, Freunde des Opfers kühlen ab, KI verlangt zwei Saisons 30 % mehr.
- Vorkaufsrecht: die Verkäufer-KI lässt ein fremdes Gebot eine Woche liegen.
- Gefallen verweigert: Eintrag beim Manager.

## Anrufe

KI-Klubs rufen nur menschliche, nicht delegierte Teams an: mindestens 3 Wochen Abstand, höchstens 6 je Saison, 2 Wochen gültig, nur mit Grund.

## Offen (bewusst nicht gebaut)

Abmachungen zwischen zwei KI-Klubs, Verärgerung, wenn ein „Nicht bieten“ bekannt wird, Leihe, Rückkaufrecht, Kredit, Bündnis, Freundschaftsspiel. Alle Zahlen sind ungemessene Startwerte (`KLUB_HANDEL_ZAHLEN`, `KLUB_ANRUF`).

## Code

`lib/klub/klub-gespraech.ts` (Server), `klub-handel-{lesen,bewertung,abschluss,folgen}.ts`, `app/api/klub/gespraech/`, `app/foundation/verhandlung/KlubGespraech.tsx`.
