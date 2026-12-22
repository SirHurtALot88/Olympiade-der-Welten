# Transferliste und Spalte „Schnäppchen“ (Scheibe TL1, 19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 8b (Chris 18.12.), Bau-Reihenfolge Abschnitt 18 (Punkt 18). Gerüst: `docs/regeln/verhandlung.md`. Baut auf dem Richtpreis `abloeseFuer` (`docs/regeln/abloese-modell.md`) auf.

## Was es ist

- **Jedes Team kann jederzeit eigene Spieler auf die Transferliste setzen** und wieder herunternehmen, kostenlos, ohne Fenster. **Menschen ohne Grenze** (22.12.: auch ein Umbruch muss gehen), KI-Teams höchstens 3. **Kein Sofortverkauf:** verkauft wird weiter nach der festen Regel (Vormerken, Ausführung im Fenster; Chris 18.12.).
- **Chris, 22.12., wörtlich:** „und es muss im spielerprofil nud team ansicht die möglichkeit geben jemanden auf TL zu setzen, entwedermit einer MW vorstellung was man haben will oder ohne“.
- **Knopf und Marke** (`app/foundation/transferliste/`): „Auf die Transferliste“ bzw. „Liste ändern“ im Spielerprofil (Kopf, Reiter Vertrag, Kurzprofil), in der Team-Ansicht (Kader-Karten, Liste, Verträge) und im Transfermarkt unter „Mein Kader“. Ein gemeinsames Fenster setzt, ändert den Preis oder nimmt herunter. Gelistete tragen die Marke „Zu verkaufen · 12,0 C“ (ohne Preis „Zu verkaufen“). Zur Abgrenzung: Transferliste heißt „zu verkaufen“, nicht „Vertrag läuft aus“.
- **Transfermarkt:** Die gelisteten Spieler **fremder** Teams stehen als Zeilen in der Marktsuche (Tag „Liste · Kürzel“, Hover mit Team, Datum, Grund). Neuer **Filter „Transferliste“** (neben „★ Merkliste“) und neue **Spalte „Schnäppchen“** hinter der Ablöse, sortierbar, günstigstes zuerst.
- **Schnäppchen = Richtpreis ÷ Marktwert** (`abloeseFuer`, `lib/market/transferliste-markt.ts`). Unter 1,00 ist der Spieler günstiger als sein Marktwert (grün ab 0,85 und darunter), über 1,05 rot. Darunter steht der Richtpreis in C, alle Faktoren im Hover (Bracket, Vertrag, Nachfrage, Wechselwunsch). Freie Spieler kosten den Marktwert und zeigen einen Strich. **Marktwert: eigene Spieler exakt, Fremde mit neuem Marktwert als Spanne** (Chris, 21.12.), nichts Verdecktes wird verraten.

## Wunschpreis (freiwillig, nur Menschen)

`seasonState.transferliste[].wunschpreis` (C, auf 0,1 gerundet; leer = „Preis offen“). Er gilt nur, solange der Spieler gelistet ist.

- **Ausgeschriebener Preis** = Wunschpreis, sonst Richtpreis (`ausgeschriebenerPreis`, `transferliste-markt.ts`). Markt, Schnäppchen-Spalte und Verkäuferpreis (`verkaeuferPreis`) zeigen und rechnen denselben.
- **KI-Bieter** (`berechneKaeuferGebote`) rechnen mit ihm: zu hoch schreckt ab, niedrig lockt an; ohne Preis nach eigener Schätzung.
- **KI als Verkäufer** nimmt ein Gebot auf oder über dem ausgeschriebenen Preis an (`antwortDerVerkaeuferKi`). Ein Mensch entscheidet selbst.
- Unter Scouting-Nebel bleibt der Wunschpreis exakt sichtbar (er ist eine Ansage des Besitzers und verrät den Marktwert nicht).

## Ausland

Ein Mensch kann einem Auslandsklub nicht direkt anbieten. Gelistete Spieler bekommen deshalb Angebote über die vorhandenen Auslandsangebote (`lib/schatten/auslands-transferliste.ts`, nur mit `auslandsAngebote` „neu“):

- An jedem Spieltagsabschluss bis zum Fenster zur Saisonmitte, höchstens ein Angebot je Spieler und Saison; Annehmen oder Ablehnen im Postfach wie bisher.
- Ohne die Deckel gegen das Ausbluten (nur beste 35 %, 1 Verkauf und 2 Angebote je Team, Liga- und Volumengrenze). Kasse, Kader und Passung des Klubs gelten weiter.
- Wunschpreis: bis zum 1,15-fachen seiner Schätzung zahlt der Klub ihn, bis zum 1,5-fachen bietet er nur seine Schätzung, darüber gar nichts.
- Derselbe Klubpreis gilt für den Spielervermittler (`docs/regeln/spielervermittler.md`).
- Nur Menschen-Listen; die KI-Liste öffnet keinen zusätzlichen Auslandsweg.

## KI trägt ein (nie beim Klick)

Im **Spieltagsabschluss** (`lib/season/matchday-progress-service.ts`, `fuehreKiTransferlisteAus`) rechnet jedes **KI-gesteuerte** Team seine Wunschliste neu (`kiListenKandidaten`, gerechnet, nie gewürfelt), höchstens 3:

1. **Überzählige** über dem Wunschkader (`playerOpt`), die schwächsten (niedrigster Marktwert) außerhalb des Kerns (beste 6 nach Marktwert).
2. **Letztes Vertragsjahr** (Rest höchstens 1 Saison), nicht im Kern, wertvollste zuerst, **höchstens 2 Plätze** (Startwert `TRANSFERLISTE_MAX_LETZTES_JAHR`).

Nie so viele, dass der Kader unter den Mindestkader fiele. **Menschen-Teams** (auch mit delegiertem Bereich) pflegt ihre Liste selbst; die KI fasst sie nicht an. Menschen-Einträge bleiben bei jedem Lauf stehen. Offen für spätere Scheiben: knappe Kasse und öffentlicher Wechselwunsch als Gründe, Abgabedruck-Abschlag auf den Preis (KB1b, Modell N12: „Abgabedruck nur für Überzählige“, Liste allein senkt den Preis nicht).

## Schalter, Stempel, Mehrspieler

- Stempel `seasonState.transferlisteRegel` (`lib/resolve/transferliste-regel.ts`), Rückweg `OLY_TRANSFERLISTE=alt`. **Wirksam nur, wenn der Oberschalter `verhandlungNeuFuer` UND dieser Stempel „neu“ sind** (Unterstempel-Regel V0). Standard heute: Oberschalter `alt`, also nirgends sichtbar; Notbremse `OLY_VERHANDLUNG=alt-sofort`. Zum Ansehen auf dem Server `OLY_VERHANDLUNG=neu`.
- Die Liste selbst steht im Spielstand: `seasonState.transferliste` (je `teamId` getrennt, Eintrag mit Kader-Id, Spieltag „seit“, Quelle `mensch`/`ki`, Grund). Ein Eintrag, dessen Spieler nicht mehr auf diesem Kaderplatz steht (Verkauf, Wechsel), zählt still nicht mehr.
- **Mehrspieler:** aktives Team aus `activeManagerTeamId`; Schreibweg `/api/transfermarkt/transferliste` nur über `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`, frisch vom Server.

## Wo es steht

- Kern (rein): `lib/market/transferliste.ts` (setzen, entfernen, Wunschpreis, KI höchstens 3, KI-Wunschliste, `kiTransferlisteAbschluss`). Markt-Daten: `lib/market/transferliste-markt.ts` (`gelisteteMarktSpieler`, `eigeneTransferliste`). KI-Dienst: `lib/market/transferliste-ki-service.ts`.
- Feed: `listLocalTransfermarktFreeAgents` hängt mit `mitTransferliste` (Abfrage `transferliste=1`) die Zeilen fremder Teams an die Marktliste; nie in den KI-Vorschauen, der Basis-Cache bleibt unberührt.
- Oberfläche: `app/foundation/transfermarkt-modern/` (`SchnaeppchenZelle.tsx`, `tm-team.ts` = Spalte „Team“, Chip und Spalte in `TransfermarktModern.tsx`, Kasten in `KaderAnsichten.tsx`; Knopf, Marke und Fenster in `app/foundation/transferliste/`, Texte in `lib/foundation/transferliste-anzeige.ts`). Die Spalte „Schnäppchen“ gibt es nur, wenn der Feed gelistete Spieler liefert; ohne aktive Regel sieht die Tabelle aus wie vorher.
  **Stand 20.12. (Chris):** Die Marktliste hat die Spalte **Team** (Teamname bei Gelisteten, „vereinslos“ sonst; sortierbar, Chip „vereinslos“ filtert). Daneben steht „Schnäppchen“ (Richtpreis ÷ Marktwert). **Stand 20.12. (Chris, 19.12.):** Die Spalte „Ablöse“ heißt jetzt **„Zu zahlen“** und zeigt die Ablöseforderung (`forderungAnzeige`): Gelistete = Richtpreis (darunter „MW …“), Vereinslose = „ablösefrei“ (Stempel `vereinslosAbloese`, 20.12.: kein Verein, keine Ablöse, nur Handgeld; im Draft und mit Rückweg `OLY_VEREINSLOS_ABLOESE=alt` der Marktwert; Gezeigt = gebucht, Feld `kaufpreis`). Wo der Stempel `handgeldRegel` gilt, steht darunter „+ n Handgeld“ (Feldfeld `handgeldRichtwert` im Feed, gleiche Rechenstelle `handgeldFuerKauf` wie der Kaufweg, bei heutigem Gehalt); „zu teuer“ und Sortierung lesen Ablöse + Handgeld bzw. die Forderung. Keine neue Preislogik. Auslands-Spieler stehen im Markt nicht (sie gelten als vergeben), deshalb gibt es dort noch kein Team mit Kontinent.
- **Restlaufzeit (Chris, 20.12.):** In der Spalte „Team“ steht unter dem Teamnamen „bis Ende S3“ (letztes Vertragsjahr amber, Hover mit „noch n Saisons“), bei Vereinslosen „○ kein Vertrag“. Die Kurzansicht rechts hat die Kachel „Vertrag“ („S3“, „bis Ende Saison 3“, „läuft aus“). Eine Stelle: `vertragAnzeige` in `tm-team.ts`, Endsaison aus `endSaisonNummer` (`TransferlisteMarktInfo.vertragBisSaison`). Nur Anzeige, keine Regel.
- Tests: `tests/transferliste.test.ts`, `tests/transferliste-regel-stempel.test.ts`.

## Befund am Abbild (Spieltag 9, Modellzahl, keine Messung)

Fast jedes KI-Team steht genau auf dem Wunschkader, deshalb trägt in der Praxis das letzte Vertragsjahr die Liste (etwa 2 je Team). Die Schnäppchen-Zahlen liegen dort bei 0,24 bis 0,57 (Median 0,35): sie erben den **P1a-Richtpreis**, der ein kurzes Restjahr stark senkt (Vertrag 0,35 bis 0,55). Das Schnellmodell (N12) hält diesen Abschlag für zu groß (flacher Vertragsfaktor, Ablöse ÷ MW 0,76 statt 0,4). Mit P1b folgt die Spalte automatisch der neuen Kurve; hier wurde bewusst nichts daran gedreht.
