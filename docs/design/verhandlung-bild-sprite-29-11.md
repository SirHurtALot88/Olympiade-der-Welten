# Verhandlungsfenster: Bild UND Sprite, neues Verkaufsfenster (29.11.)

Chris, 29.11.: „Bitte bei den Verhandlungen der Spieler immer das BILD UND den Sprite zeigen, also auch auf dem TM: Kauf, Verkauf, Verlängerung.“

## Bild und Figur

Ein Baustein, überall derselbe: `app/foundation/shared/SpielerBildUndFigur.tsx` (Porträt + `PlayerPixelSprite`, Standbild Süd, Größe über `hoehe`).
Fehlt das Bild, stehen Initialen; fehlt die Figur, ein gestrichelter Rahmen „Keine Figur“. Beides sind keine verdeckten Werte, der Scouting-Nebel bleibt unberührt. Es werden keine Figuren oder Animationen bestellt.

| Fenster | Einstieg | Status |
|---|---|---|
| Verhandlungstisch Kauf | Transfermarkt, Markt-Liste | drin (vorher Figur ODER Bild) |
| Verhandlungstisch Verlängerung | Transfermarkt-Verträge, Team-Seite, Teams-Seite, Spielerprofil (alle über `VerlaengerungsTischHost`) | drin |
| Verkaufsfenster (neu) | Team-Seite „Verkaufen“, Spielerprofil, Peek-„Verkaufen“ | drin |
| Verkaufs-Einschätzung (Peek-Drawer) | Kader | drin |
| Verkauf im Transfermarkt-Reiter „Mein Kader“ | Transfermarkt | drin (Bildkopf) |

Der Prop `figurUrl` des Tischs ist entfallen; die Figur kommt über `playerId`.

## Verkaufsfenster nach Mockup (Zusatzauftrag)

`VerkaufsTisch.tsx` + `VerkaufsTischHost.tsx`: Fenster über der Seite (`.schleier`/`.dlg` wie der Verhandlungstisch), vier Spalten (Spieler und Vertrag heute, Leistung und Zustand, Verkauf jetzt, Was der Verkauf bedeutet), Einheit C. Schreibweg unverändert (`confirmTransfermarktSell`, `/api/transfermarkt/sell`). Die Shell mountet es statt der alten Drilldown-Seite.

- drin: Ablöse, Restgehalt zahlt der Verkäufer, Netto, „Davon ausgebbar (Vorstand X %)“ (echte Quote `resolveVorstandFreigabe` × `verkaufserloeseFreiAnteil`; im gemeinsamen Fenster steht ehrlich „Verkaufserlös zu 100 % frei“), Gehalt zurück in den Gehaltstopf, Kader danach (Pflicht 8), Kasse danach, Leistung/Zustand/Kader aus `baueVerhandlungsInfo`, Board-Warnung mit Bestätigung, keine Kadergrößen-Bremse.
- angepasst: statt dreier Abnehmer-Angebote steht EIN Angebot „Markt · Sofortverkauf“. Die Engine kennt keine Kaufangebote einzelner Teams; sie zu erfinden wäre ein Mockup-Fehler. „Offene Einsatzplätze“ entfällt (keine Datenquelle im Fenster), dafür der Satz zur Nachkauf-Regel.
- offen: die alte Datei `transfermarkt-v2/FoundationMarketSellShellHost.tsx` ist nicht mehr gemountet, bleibt aber, weil acht bestehende Tests ihren Quelltext lesen. Entfernen samt Testumbau ist ein eigener Folgeauftrag.

## Verhandlungstisch: Punkte 2 bis 5

2. Chancen-Balken: Überschrift „Verhandlungschancen“, Legende Zusage / Nachforderung / Absage mit Prozent, nichts mehr im Balken abgeschnitten.
3. Team-Fit erscheint nur, wo es eine Quelle gibt (Kauf-Liste oder Aufschlüsselung), sonst entfällt der „–“-Platzhalter; „Warum er so reagiert“ entfällt ohne Inhalt; die Vorstands-Meldung nennt den freien Betrag („Frei: 4,2 C“).
4. Wunschlaufzeit = `laufzeit.wunsch` des Laufzeit-Fensters, nach dem auch „braucht mindestens“ entscheidet (vorher rohe Vorliebe, die unter der Mindestlaufzeit liegen konnte). Etikett „Moral“ heißt jetzt „zu lang“, der Tooltip erklärt „wegen seiner Moral höchstens X Saisons“.
5. Leerflächen: siehe Bericht.

## Tests

`tests/verhandlung-bild-sprite.test.tsx`: Baustein mit/ohne Figur und Bild, Tisch Kauf und Verlängerung, Verkaufsfenster mit/ohne Figur (Einheit C, Restgehalt, Ausgebbar, Gehaltstopf), Chancen-Beschriftung, Quelltext-Wächter.

## Sichtprüfung in der echten App (29.11.)

Aufnahmen aus der laufenden App: Dev-Server lokal (`OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`) gegen eine KOPIE des lokalen Spielstands,
Spielstand „Oly New Game Custom 19.11.2026, 13:40“ (Team Nunchuck Ninjas, Saison 1 vor Spieltag 1, gemeinsames Transferfenster: Kauf und
Verkauf offen). Kein Login nötig (lokal ohne Benutzer), nichts auf dem Server, nichts gebucht (nur Vorschauen). Skript:
`scripts/screenshot-verhandlung-bild-sprite-29-11.ts` (unter `flock /tmp/oly-aufnahme.lock`, ein Browser).

Spieler: **mit Figur** Veza-Null (Kader) / Kelektros (Markt), **ohne Figur** Ciri Eisblatt (Kader) / Captain Crowe (Markt).

| Ansicht | 1920×1080 | 1710×1112 | 2560×1440 |
|---|---|---|---|
| Kauf-Tisch, Transfermarkt (Vorschau geladen) | `app-kauf-mit-1920.png`, `app-kauf-ohne-1920.png` | je `-1710` | je `-2560` |
| Verlängerung, Transfermarkt · Verträge | `app-verl-tm-mit-1920.png`, `app-verl-tm-ohne-1920.png` | je `-1710` | – |
| Verlängerung, Team-Seite · Verträge | `app-verl-team-mit-1920.png`, `app-verl-team-ohne-1920.png` | je `-1710` | – |
| Verkaufsfenster, Team-Seite · Kader-Karte | `app-verk-team-mit-1920.png`, `app-verk-team-ohne-1920.png` | je `-1710` | je `-2560` |
| Verkauf, Transfermarkt · Verkauf („Mein Kader“) | `app-verk-tm-mit-1920.png`, `app-verk-tm-ohne-1920.png` | je `-1710` | – |
| Verkaufs-Einschätzung (Kurzprofil → Verkaufen) | `app-peek-mit-1920.png`, `app-peek-ohne-1920.png` | je `-1710` | – |

Gemessen in jeder Aufnahme: kein Seitenscroll, kein Fenster höher als der Bildschirm, keine Spalte mit Überlauf, Porträt und Figur
(bzw. „Keine Figur“) sichtbar.

Bildpaare: `paar-verkaufen-1920.jpg` (Mockup `mockups-28-11/team-05-fenster-verkaufen-1920.jpg` | App) und
`paar-verlaengerung-1920.jpg` (Mockup `verhandlungsfenster-28-11/mockup-verl-1920.png` | App).

### Gefunden und korrigiert

1. **Verkaufs-Einschätzung erschien nirgends.** Die Shell übergab `marketSellPeekSubject`/`Preview`/`Busy`/`Error` nicht an den
   Router-Körper; „Verkaufen“ im Kurzprofil und im Spielerprofil lud die Vorschau, zeigte aber nichts. Dazu war die Team-Seite
   ausgenommen (Rest aus der alten Teams-Ansicht, die den Drawer selbst einhängte). Beides behoben.
2. **Team-Seite sperrte Verkaufen und Verlängern im offenen Fenster** („öffnet erst am Season-End“), während der Transfermarkt im
   selben Zustand „Verkauf offen“ zeigte und die Verlängerung öffnete. Die Knöpfe fragen jetzt denselben Phasen-Riegel wie der Server
   (`evaluateGamePhaseAction` für `sell_players`/`renew_contract`); Nur-Ansicht sperrt weiter.
3. **Einheit C:** die Verkaufs-Einschätzung zeigte „36,4 Mio“; jetzt `betragC` („36,4 C“, Aufschlag mit Vorzeichen).
4. **Leerfläche rechts in der Verlängerung** (Mockup: „Kaderstärke: Rang, wenn er geht“): neu „Kaderränge, wenn er geht“ im Tisch
   (Transfermarkt und alle anderen Einstiege über `VerlaengerungsTischHost`), ebenso im Verkaufsfenster. Eine Rechnung:
   `lib/market/abgang-kaderraenge.ts` (dieselbe wie der Reiter „Verkauf“: beste 6, Verletzte zählen nicht, Rang gegen die eigene Liga).
5. **Doppelte Zeilen im Verkaufsfenster:** „Unter den besten 6“ und „OVR-Rang im Kader“ standen links und in der Leistungsspalte;
   links entfernt. Der Board-Satz „… geschützter Core-Spieler …“ stand zweimal (Hinweis und Board-Reaktion); jetzt einmal.
6. **Eignungszeile im Tisch-Kopf brach um** („≈ 4,5“ / „PP“ allein in der zweiten Zeile); Text läuft jetzt über die volle Breite.
7. Aufnahme-Fallstrick (kein App-Fehler): die Maus auf der Icon-Schiene klappt das Menü auf und verdeckte die Fenster; das Skript
   parkt die Maus unten rechts.

### Abgleich mit den Mockups

**Verkaufen** (`paar-verkaufen-1920.jpg`)

| Mockup-Element | Stand |
|---|---|
| Fenster über der Seite, Kopf „Verkauf“ + Name, Schritte, × | drin |
| Bild des Spielers in der Kulisse | drin, **angepasst**: Porträt UND Figur (Chris 29.11.), Kulisse der besten Disziplin |
| Vertrag heute: Gehalt je Saison groß / je Spieltag klein, Restlaufzeit, Marktwert, aktueller VK | drin |
| Was er dem Kader bedeutet (Einsatzplätze, unter den besten 6), „Im Depth Chart ansehen“ | **angepasst**: „Unter den besten 6“/„OVR-Rang“ stehen einmal in der Leistungsspalte; Einsatzplätze und Depth-Chart-Link **fehlen** (keine Datenquelle im Fenster) |
| Leistung je Saison, Zustand (Form, Moral, Verletzung), Im Kader | drin (Form/Moral im Beispiel „–“/„?“: Saison 1 vor dem ersten Spieltag) |
| Beste Disziplinen (Chips), Potenzial, Liga-Rang OVR | **fehlt** (LeistungsSpalte zeigt sie nicht; Folgeauftrag) |
| Verkauf jetzt: Ablöse groß, ± zum Marktwert | drin |
| Drei Angebote einzelner Teams, „Nachverhandeln“ | **angepasst**: ein Angebot „Markt · Sofortverkauf“ mit Faktor — die Engine kennt keine Teamangebote, erfinden wäre falsch |
| Was der Verkauf bedeutet: Ablöse, Restgehalt, Netto, Davon ausgebbar (Vorstand %), Gehalt frei zu 100 %, Kader danach (Pflicht 8) | drin, dazu „Kasse danach“ |
| Offene Einsatzplätze | **angepasst**: ersetzt durch „Kaderränge, wenn er geht“ (echte Daten) |
| Satz „Verkaufen ist immer erlaubt …“ | drin |
| Board-Warnung mit Bestätigung | drin (im Mockup nicht gezeigt, Pflicht aus dem Schreibweg) |

**Verlängerung** (`paar-verlaengerung-1920.jpg`)

| Mockup-Element | Stand |
|---|---|
| Kopf „Vertragsverlängerung“ + Name, Schritte | drin |
| Bild in der Kulisse, Gesamt/Potenzial, Form, Moral | **angepasst**: Porträt UND Figur; Gesamt/Potenzial/Form/Moral stehen in der Leistungsspalte |
| Was er will: Forderung je Spieltag, Gehalt heute | drin, **angepasst**: groß je Saison, klein je Spieltag (Gehaltsregel) |
| Warum er so reagiert | drin, nur mit Inhalt |
| Dein Angebot mit Regler, Laufzeit 1–5 mit „sein Wunsch“, Vertragsform | drin |
| Gehalt je Saison der Laufzeit (Balken) | drin, dazu „Ausstieg kostet“ |
| Verhandlungschancen | drin, beschriftet (Zusage/Nachforderung/Absage) |
| Ohne Verlängerung (Free-Agent-Hinweis) | drin (Abgang zum VK, Vertragswert) |
| Gehalt je Spieltag Budget, Kassensturz, Apron-Balken | **angepasst**: Gehalt des Teams je Saison/je Spieltag; Apron-Balken **fehlt** (Geldlage steht auf der Finanzseite) |
| Kaderstärke: Rang, wenn er geht | drin (neu, s. oben) |
| Hockey · erwartete PP je Einsatz | **fehlt** in der Verlängerung (nur im Kauf als Eignungszeile) |

### Offen

- Die alte, nicht mehr gemountete `transfermarkt-v2/FoundationMarketSellShellHost.tsx` bleibt: acht Tests lesen ihren Quelltext
  (`kader-verkaufs-drawer`, `verkaufswert-nennt-den-saison-mw`, `verkauf-springt-zum-dialog`, `verkaufssperre-nennt-den-echten-grund`,
  `transfermarkt-sell-preview-outside-window`, `foundation-performance-architecture`, `foundation-market-sell-shell-host`,
  `laeuft-aus-eine-regel`) und prüfen Inhalte, die das neue Fenster anders oder nicht zeigt (Board-Bilanz `TransferSellBoardBalance`,
  „Saison-MW“-Beschriftung, Sprung zum Dialog). Ein sauberer Umbau heißt: je Wächter entscheiden, ob das neue Fenster das Verhalten
  übernimmt; eigener Auftrag. `VerkaufsTischHost` nutzt noch den Props-Typ aus dieser Datei.
- Kauf-Tisch bei gesperrtem Kauf: „Kasse danach“ zeigt die Kasse heute (die Vorschau liefert bei Sperre kein `cashAfter` nach Abzug).
- Verkaufs-Einschätzung ist noch im alten (blauen) Stil; Server-Texte darin schreiben „8.2M“ statt C (Board-Begründungen aus dem
  AI-Sell-Preview-Service).
- Verhandlungstisch Kauf/Verlängerung: in der Mitte unter den Chancen bleibt Luft (Fensterhöhe fest); im Mockup ebenso.
