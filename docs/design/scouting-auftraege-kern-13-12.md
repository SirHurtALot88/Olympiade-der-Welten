# Scouting-Aufträge, Kern (PR 1 von 4, 13.12.)

Konzept: `docs/design/scouting-auftraege-konzept-13-12.md`, Mockup `public/mockups/scouting-auftraege-13-12.html`.
Dieser Teil ist **nur die Rechenlogik**: Auftrag-Datenmodell, Sichtung je Spieltag, Kosten, Stempel. Es gibt noch keine Seite, keinen
Chefscout-Automaten und keine KI-Aufträge (je ein eigener PR).

## Was Chris am 13.12. entschieden hat (gilt vor dem Konzept)

- Scouting **kostet ein bisschen**, wird mit höherer Stufe des Scouting Office **günstiger**.
- **Ohne Office gibt es einen Gratis-Auftrag**, mit höherer Stufe mehr Aufträge.
- Andere Teams lassen sich per Schalter durchsuchen (Standard: nur freie Spieler).
- Der Suchbereich darf als Gerücht in die Liga-News (kommt mit PR 4).
- Chefscout bzw. KI ist Standard. Legt der Mensch selbst einen Auftrag an, **überschreibt er die KI**, danach füllt sie wieder.

## Die Zahlen je Office-Stufe (`lib/scouting/scout-auftrag-tabelle.ts`, die einzige Stelle)

| Office | Plätze | Neue Spieler je Auftrag und Spieltag | Gebühr je Spieltag und bezahltem Auftrag | je Saison (20 Spieltage) | Fund reift je Spieltag |
|---|---:|---:|---:|---:|---:|
| 0 (kein Gebäude) | 1 | 1 | – | – | 4 |
| 1 | 2 | 1 | 0,20 C | 4,0 C | 6 |
| 2 | 2 | 2 | 0,16 C | 3,2 C | 8 |
| 3 | 3 | 2 | 0,12 C | 2,4 C | 10 |
| 4 | 3 | 3 | 0,08 C | 1,6 C | 13 |
| 5 | 4 | 3 | 0,05 C | 1,0 C | 16 |

**Wie die Kosten funktionieren**

1. Der **erste laufende Auftrag eines Teams ist immer gratis**, auch ohne Office. Das ist der Auftrag, der in der Liste oben steht
   (nicht pausiert).
2. **Jeder weitere laufende Auftrag** kostet die Gebühr der Stufe, je Spieltag, vom Team-Konto. Je höher das Office, desto billiger
   (0,20 C auf Stufe 1, nur 0,05 C auf Stufe 5), und desto mehr Aufträge und Tempo bekommt man dafür.
3. Zum Vergleich: Unterhalt des Office 0,6 / 1,1 / 1,8 / 2,8 / 4,2 C je Saison. Ein voll ausgelasteter Spieler der Stufe 5 (drei bezahlte
   Aufträge) zahlt 3,0 C je Saison zusätzlich, auf Stufe 1 kostet der eine bezahlte Auftrag 4,0 C je Saison. Das ist „ein bisschen“ gegen
   eine Kasse von rund 50 C und Saisongehältern im Bereich dreistelliger C.
4. **Reicht die Kasse nicht**, ruhen die bezahlten Aufträge an diesem Spieltag (kein Minus, keine Strafe, der Vorstand wird nicht
   bemüht). Der gratis Auftrag läuft immer.
5. Ein **pausierter oder beendeter** Auftrag kostet nichts. Pausierte Aufträge belegen aber weiter einen Platz.
6. Gebucht wird beim Spieltagsabschluss direkt von `team.cash`, auf 0,1 C gerundet; der Rundungsrest (unter 0,1 C) geht in den nächsten
   Spieltag (`gebuehrRest`), über fünf Spieltage kostet es also genau fünfmal die Gebühr. Jede Buchung steht im Kontoauszug des Teams
   (Art `scouting_auftrag_spieltag`, Text „Scouting-Aufträge (n bezahlt)“). **Gezeigt = gebucht**: Anzeige und Buchung lesen
   `scoutAuftragStand(...).gebuehren`.

Die Preise sind ein Vorschlag am unteren Rand. Sie ändern sich an genau einer Stelle (`SCOUT_AUFTRAG_STUFEN`); die Messung über 32 KI-Teams
gehört zu PR 4, vorher gibt es keine KI-Aufträge.

## Ablauf je Spieltag (`fuehreScoutAuftraegeAus` in `lib/scouting/scout-auftraege.ts`)

Aufgerufen vom Spieltagsabschluss (seit PR 3 über `fuehreScoutAuftraegeMitChefscout` in `matchday-progress-service.ts`, nicht mehr über `advanceScoutIntelTick`, weil der Chefscout an der Server-Rechnung hängt), **auch wenn der Mensch nicht da ist**.
Idempotent je (Saison, Spieltag, Team) über `letzterSpieltag`.

1. **Wer läuft:** die ersten `plaetze` nicht pausierten Aufträge; der erste gratis, die übrigen zahlen (Kasse prüfen).
2. **Reifen:** Funde in der Fundliste gewinnen Sicherheit bis höchstens 50 und werden mit dem schärferen Bild neu bewertet
   (ein Fund kann dadurch „knapp daneben“ werden, nie umgekehrt).
3. **Suchfeld:** alle Spieler außerhalb des eigenen Kaders, die die **öffentlichen** Kriterien erfüllen: Achse, Klasse, Rasse, Marktwert,
   Gehalt (je Saison), frei oder auch andere Teams. Schon gesichtete und abgelehnte Spieler fehlen.
4. **Reihenfolge:** nach der vernebelten Sicht des Teams auf das Suchziel (`kiSichtAufSpieler`, dieselbe Sicht wie bei der KI), bei Gleichstand
   der niedrigere Marktwert, dann die Spieler-Id. Kein Zufall.
5. **Sichtung:** die ersten `tempo` Spieler bekommen mindestens 25 Sicherheit (eine Wissensstufe mehr, der Kurzbericht) in
   `scoutIntelByTeamId` mit der neuen Quelle `auftrag`. Wissen aus Wunschliste oder Beobachtung wird nie verkleinert.
6. **Fund oder nicht:** entscheidet der **gezeigte Bereich** (10 breit unbekannt, 5 breit beobachtet, exakt auf Stufe 5), nie der wahre Wert:
   obere Grenze auf oder über der Schwelle = **Fund**, höchstens 10 darunter = **knapp daneben**, sonst still verworfen. Ohne verdecktes Ziel
   ist jeder Treffer des Suchfelds ein Fund.
7. **Fundliste:** höchstens 10 Funde, beste Note oben (die Note ist das Mittel der Untergrenzen der gezeigten Bereiche, nie ein wahrer Wert);
   der elfte rutscht ins Archiv (Record bleibt, `parked`). „Knapp daneben“ höchstens 5.

**Suchbereich** (genau einer): Achse (ab 0 bis 100), Disziplin (solide ab 55 / stark ab 65 / Spitze ab 75), Klasse, Rasse, „offen“ (nur Filter).
**Stärken** (bis zu zwei): Achse, Disziplin, eines der zwölf Attribute. **Filter:** Marktwert von/bis, Gehalt bis, auch andere Teams.

**Noch nicht im Kern** (kommt mit der Seite, dem Chefscout oder weil Daten fehlen): die Bereiche „Bedarf“ und „Rolle“ (Rollen-Felder sind noch
nicht für alle Spieler gepflegt), die Stärken „Talent“, „Passt zum Team“ und „Günstig für sein Können“, die Vorrangsichtung neu ins Suchfeld
gekommener Spieler, die Inbox-Meldung und die Marke im Transfermarkt.

## Nebel und Mehrspieler

- Verdeckte Werte gibt es nur als Bereich (`sichtbarerBereich`), nie als „~Zahl“. Marktwert und Gehalt sind immer exakt.
- Die Vorschau `scoutSuchfeldGroesse` zählt nur öffentliche Kriterien; eine verdeckte Stärke ändert die Zahl nie (Test).
- Alles liegt **je Team** in `seasonState.scoutAuftraegeByTeamId[teamId]` (auch in `fremde-teams-schutz.ts` eingetragen, der Server liefert
  Aufträge nur dem Besitzer). Kein hartes Team, kein `teams[0]`. Kein Exklusivrecht: zwei Teams dürfen denselben Spieler finden.
- Der Mensch überschreibt die KI: `legeScoutAuftragAn` mit Quelle `mensch` verdrängt, wenn kein Platz frei ist, den jüngsten Auftrag von
  Chefscout oder KI. Aufträge des Menschen fasst die Automatik nie an.

## Stempel und Rückweg

- Stempel `seasonState.scoutAuftragRegel` (Wechselliste), Abfrage nur über `scoutAuftraegeAktivFuer(gameState)` bzw. `scoutAuftragRegelFuer`
  (`lib/resolve/scout-auftrag-regel.ts`). Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem ersten noch nicht gewerteten Spieltag nach
  dem Laden (der Lade-Stempel); gebuchte Spieltage bleiben „alt“. **Ohne Stempel gilt das alte Verhalten** (passive Scouts, keine Aufträge).
- **Rückweg `OLY_SCOUT_AUFTRAEGE=aus`** (nur Server: `docker-compose.yml`, `deploy/hetzner/.env`): ab dem nächsten gewerteten Spieltag
  laufen keine Aufträge mehr und die passiven Scouts gelten wieder. Angelegte Aufträge und Funde bleiben im Spielstand liegen.
  Eine Notbremse `aus-sofort` gibt es nicht, weil kein Geld und keine Wertung davon abhängen.
- Mit dem Stempel „neu“ entfallen die **passiven Scouts** (`passiveSlots` 0): an ihre Stelle treten die Aufträge. Die Wunschliste (bis zu 26
  aktive Plätze) bleibt unverändert und ist weiter der Weg, einen bestimmten Spieler **ganz** aufzudecken.
- Die Wertung (PP, Arena, rho, Fingerabdruck) bleibt unberührt.

## Tests

`tests/scout-auftraege-kern.test.ts` (27 Fälle: Stempel, Plätze, Überschreiben, Suchfeld, Sichtung, Bereich, Reifen, Fundliste, Saisonwechsel,
Kosten, Rundung, Kontoauszug, Spieltags-Tick, Mehrspieler), `tests/scout-auftrag-regel-stempel.test.ts` (Schalter, neues Spiel, laufender
Spielstand, Rückweg).

## Offen für die nächsten PRs

PR 2 Seite „Aufträge“ (Fundliste, Anlegen, Mockup-Abgleich) mit Schreibweg über `authorizeServerRoomWrite`; PR 3 Chefscout (Standard an),
Auto-Wunschliste, Inbox-Meldung, Marke im Transfermarkt; PR 4 KI-Aufträge, Gerüchte in den Liga-News, Messung über 32 Teams und drei Saisons.
Merken: Der Spielstand wächst mit den Records der Funde (Fundliste 10, knapp daneben 5, dazu das Archiv: höchstens so viele wie Sichtungen, auf Stufe 5
bis zu 60 je Auftrag und Saison) und den Listen `gesichtet` (Spieler-Ids, je Saison zurückgesetzt); bei den KI-Aufträgen die Größe im Auge behalten (Plan `spielstand-groesse`).
