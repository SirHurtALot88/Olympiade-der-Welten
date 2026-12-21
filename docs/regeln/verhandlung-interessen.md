# Interessen der Gegenseite: Mitbieter, Rivale, Wechselwunsch (Scheibe S3, Stempel `verhandlungInteressen`, 21.12.)

Lesen: bei jeder Änderung an Angebotspreis, Verkäufer-KI, Kasten im Spielerprofil. Baut auf `verhandlung-geduld.md` und `verhandlung-spielraum.md` auf (setzt beide voraus).

**Chris, 21.12. (gekürzt):** Verhandlungen sind das, was am meisten Spaß macht (scouten, Talente ausbilden, alte Veteranen zu kleinen Teams holen). Sie müssen sich wie im Football Manager anfühlen, nicht simpel; es muss hin und her gehen, mit verschiedenen Startbedingungen.

## Regel (nur Käufe von einem KI-Team, wie S1/S2)

Der Verkäufer hat eigene Interessen. Sie ändern den **Richtpreis** (der Wunschvorschlag, die Schmerzgrenze und das Gegenangebot rechnen dann wie immer von ihm aus) und den **Spielraum**. Alles liegt in `lib/market/angebot-interessen.ts` (`INTERESSEN`, Vorschläge, ungemessen), der Preis läuft über `verkaeuferPreis(..., { kaeuferTeamId })` in `angebot-preis.ts` und dort durch die Ablöse (`abloeseKern`: Untergrenze und Deckel gelten weiter, Eingänge `nachfrage` und `wechselwunsch`).

| Interesse | Quelle (echt, kein Bluff) | Preis | Spielraum |
|---|---|---|---|
| **Mitbieter** | `seasonState.kiGebote` dieser Saison (Sieger des Wettstreits plus seine `mitbieter`) und offene Angebote anderer Teams für denselben Spieler; der Käufer selbst zählt nie | Nachfrage 1 + 6 % je Mitbieter, höchstens 4 Mitbieter, höchstens ×1,24 | je Mitbieter ×0,8, nicht unter ×0,4 |
| **Rivale** | Beziehungsblatt (`team-rivalries`): Wert des Verkäufers zum Käufer ≤ −4 (gleiche Schwelle wie bei den Kredit-Absagen); nur Sicht des Verkäufers | Nachfrage ×1,06, bei ≤ −5 ×1,08 | ×0,85 |
| **Wechselwunsch** | Moral des Spielers: „denkt an Wechsel“ (`considering_exit`) | Preisfaktor 0,85 | zählt wie Abgabedruck (+3 % Spielraum) |
| | Moral „will nicht verlängern“ (`refuses_extension`) | Preisfaktor 0,75 (die alte Konstante) | wie oben |
| **Ehrgeiz** (Veteran beim kleinen Klub) | Alter ab 31 und Kaderstärke des Klubs im unteren Drittel (Perzentil ≤ 0,35) | Preisfaktor 0,93 | unverändert |

Die Moral hat Vorrang vor dem Ehrgeiz. Fehler in der Moralrechnung zählen als „kein Wechselwunsch“, nie als Fehler im Preis. Die Faktoren stehen nie als Zahl auf dem Bildschirm.

## Wie es sich anfühlt (Anzeige)

- **Kasten** (`AngebotMachen.tsx`, Liste `spielerprofil-angebot-interessen`): leise Zeilen mit Farbstrich, ohne Zahl über zwei: „Ein anderer Klub fragt auch nach ihm.“ / „Zwei andere Klubs fragen nach ihm.“ / „Mehrere Klubs wollen ihn.“, „Verkauft wird ungern an einen alten Rivalen, das kostet extra.“ (stark: „Ausgerechnet an euch? …“), „Er ist unzufrieden und denkt an einen Wechsel.“, „Er will weg und nicht mehr verlängern.“, „Er will noch um etwas spielen, nicht im Tabellenkeller.“ Die Route `wunsch` liefert sie als `interessen`.
- **Antwort des Verkäufers:** beim Gegenangebot und beim letzten Angebot hängt er einen Verweis an, nur wenn es Mitbieter gibt („Wir haben ein besseres Angebot auf dem Tisch.“) bzw. der Käufer ein Rivale ist („Ausgerechnet ihr? Das kostet.“). Der Vorgang merkt `verhandlungMitbieter` und `verhandlungRivale` beim letzten Urteil.
- Die Moral eines fremden Spielers verrät nichts Geheimes, was der Preis nicht schon zeigt: der Wechselwunsch erscheint nur bei den zwei stärksten Stufen („denkt an Wechsel“, „will nicht verlängern“), Ehrgeiz kommt aus öffentlichen Zahlen (Alter, Klubstärke).

## Stempel

`seasonState.verhandlungInteressen`, **nur neue Spiele** (Marke `ursprung: "neu"`), setzt `verhandlungSpielraum` voraus. Rückweg `OLY_VERHANDLUNG_INTERESSEN=alt` (ab dem nächsten gewerteten Spieltag: Nachfrage und Wechselwunsch wieder neutral 1,00, kein Rivale, keine Zeilen und Verweise), Notbremse `alt-sofort`. Abfrage nur `verhandlungInteressenAktivFuer` bzw. `verhandlungInteressenAktiv` (`angebot-vorgang.ts`).

## Tests, Messung

`tests/verhandlung-interessen.test.ts` (Mitbieter nur echt, Rivale, Wechselwunsch, Ehrgeiz, Preis, Spielraum, Stempel, Verweise, Ton), `tests/verhandlung-interessen-stempel.test.ts`. **Keine Messläufe** (Mess-Regel); Zahlen sind Vorschläge. Messen später am Zähler (`verhandlungsZaehlerFuer`) und an Preisen mit/ohne Interessen.

## Nicht gebaut / Folge

- Tabellennachbarn als zweite Art Rivale (Konkurrenz um denselben Platz), Verbündete mit Freundschaftspreis (Beziehungswert ≥ 4).
- `kiGebote` entsteht nur zu den Fenstern (Saisonmitte, Saisonwechsel); davor zählen nur offene Angebote anderer Teams. Spieler ohne Gebot haben also meist keine Mitbieter, ein kleiner Teil (mit Gebot) bekommt den Aufschlag.
- Zähler zählt Mitbieter-Fälle nicht gesondert.
