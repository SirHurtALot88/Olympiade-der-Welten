# Spieler-Beziehungen, Scheibe B4 für das TDM: Daten, Zielwahl, Bild (Bau, 15.12.)

Konzept `docs/design/beziehungen-15-12.md` (Abschnitt 5 Wirkung, Abschnitt 6 Anzeige), Buchung `beziehungen-b2-bau-15-12.md`. Hier: das **TDM (Format Respawn)** bekommt die Beziehungen in beide Richtungen. **Rein-Anzeige und Daten sind wertungsneutral; die Wirkung auf die Zielwahl steht hinter dem Stempel `seasonState.spielerBeziehungenRegel`** (Server-Standard aus, Rückweg `OLY_SPIELER_BEZIEHUNGEN=aus`, Notbremse `aus-sofort`). Keine Messläufe (Auftrag).

## 1. TDM liefert Begegnungen (Buchung, wie B2)

`tdmSchlagwechselRespawn` (82-02) führt eine Nachlese `TDM_BEGEGNUNGEN_LOG`: **ausgeschaltet** (Täter = der mit dem meisten Schaden an diesem Takt, Ziel = der Gefallene), **hilfe** (Heiler → Patient, Abfangen: Abfänger → Geschützter), **rettung** (Heilung bei Patient unter 30 % Leben). Nur **echte Nähe** (höchstens 88 Leinwandpunkte = 2,0 m, dieselbe Grenze wie Heilen und Abfangen) und **je Paar und Art höchstens einmal je Gefecht** (sonst wären Heiler und Patient nach zwei Spieltagen Freunde). Ein Fernschuss, der ausschaltet, zählt nicht. `spieleTdmGefechtMitBeziehungen` (eigener Einstieg, Muster `spieleBahnMitSupport`) hängt die Liste als Feld `begegnungen` an; `spieleTdmGefecht` und damit der Fingerabdruck bleiben unberührt. Headless-Runner und Node-Motor rufen den neuen Einstieg; `begegnungenAusProtokoll` (`lib/beziehungen/begegnungen.ts`, früher `…AusZeitfahrenProtokoll`, alter Name bleibt als Alias) kennt jetzt auch `ausgeschaltet` und `rettung`. Die Buchung (B2) prüft die Nähe ein zweites Mal.

**Einzelne Treffer buchen bewusst nichts:** es gibt rund 100 je Spiel, die Tabelle kennt für das TDM nur „Ausgeschaltet“ (klein, −2/0, weil der Gefallene zurückkommt) und „Hilfe/Rettung“. Rivalitäten wachsen im TDM deshalb langsam (etwa −2 je Spiel und Paar); schnell wachsen sie in den Disziplinen mit Rempler, Sturz, Foul. Zahlen der Tabelle sind weiter Vorschlag.

## 2. Beziehungen in die Zielwahl (nur hinter dem Stempel)

- **Brücke:** `buildArenaTeam` (`arena-kader-adapter.ts`) hängt `beziehungen` (Name → −1…+1) an den `ArenaSpieler`, **nur wenn** `spielerBeziehungenRegelAktivFuer(gameState)` gilt und der Spieler wirksame Beziehungen hat (Betrag ≥ 30, nur eindeutige Namen). `lib/beziehungen/arena-beziehungen.ts`: Stärke = (0,1 + 0,2 × (|Wert| − 30) / 30) / 0,3, also Rivale/Freund ab Wert 30 etwa 0,33, Erzfeind/Bund ab 60 gleich 1. Das Feld liegt in Eingabe-Hash und Replay-Ablage (gezeigt = gebucht).
- **Motor:** der Haken `kzwBeziehung(A,B)` (P8c) liest `A.beziehung[B.n]`. Zielwahl: `wk −= 0,3 · Beziehung` (vorher 0,2; ohne Daten wirkungslos, deshalb auf den Konzept-Deckel 0,3 gehoben): Rivale wird eher gewählt, Freund seltener. Unterstützung (Heilen, Abfangen): `+ lage.beziehungMax (0,3) · Beziehung` im Nutzen (vorher ohne Deckel eingesetzt, ohne Daten 0): Freund in Gefahr zieht Heiler und Schützer an, Rivale dämpft. **Ohne Daten rechnet der Motor Zeichen für Zeichen wie vorher** (Test, Fingerabdruck gleich Soll).
- Sonde `scripts/messe-tdm-beziehung-b4.mjs` (Node-Motor, 24 Spiele, **keine Messung**): Anteil der Treffer auf den Rivalen 19,8 % → 24,6 %, Abfangen für den Freund 0,83 → 1,33 je Spiel, Ausschaltungen 46,5 → 46,4 je Spiel (die Beziehung schiebt nur Neigungen). Test `tests/tdm-beziehung-b4.test.ts`.

## 3. Bild (nur Anzeige, Block `<hash-aus>` in 82-02)

- **Faden:** gestrichelte Linie zwischen den beiden Figuren, **hellblau `#4da3ff` für Freunde und Bund**, **rot für Rivalen und Erzfeinde**, läuft mit den Figuren mit; erscheint bei Heilen/Abfangen unter Freunden und bei Treffer/Ausschaltung unter Rivalen (nur was die Rechnung ohnehin tut, immer beide im Bild).
- **Einblender** über den Köpfen („FREUNDE Dark · Flarewing, wirft sich dazwischen“, „RIVALEN Murky · Steam, hat noch eine Rechnung offen“, „Rechnung beglichen“, „eilt zu Hilfe“), höchstens zwei zugleich, einmal je Paar und 9 s; wo oben die Anzeigetafeln stehen, kommt er unter die Figuren; dazu eine Ticker-Zeile.
- **Persönlichkeitswort** (`TDM_PERS_WORT`, höchstens eines je Figur und 7 s): Zielwechsel (Draufgänger „stürzt sich rein“, Duellant „fordert ihn heraus“, Opportunist „nutzt die Lücke“, Schleicher „schleicht heran“), Rückzug („flieht“, „taucht ab“, „holt Hilfe“, „gibt Boden auf“ …), Ausweichen, Abfangen („Beschützer: wirft sich dazwischen“, „Bollwerk: hält stand“), Heilen. Die Persönlichkeit ist `persOf[Name]`; das Wort erscheint auch ohne Beziehungsdaten.
- **Schwebetexte überlagern sich nicht mehr:** `70-01` staffelte nach 15 Punkten Zeilenhöhe bei 19-Punkt-Schrift und höchstens drei Zeilen; im TDM jetzt Zeilenhöhe 19, Toleranz 17, bis zu sieben Zeilen (andere Disziplinen unverändert).
- Sonde `tdmBezStand()` (Faden, Einblender, Schwebetexte, Einblender-Boxen). Aufnahme `scripts/aufnahme-tdm-beziehung-b4.mjs` (Rezept im Kopf): Beziehungen werden dem Kader von Hand gegeben (alle Mitspieler Freunde, Gegner Rivalen), der Lauf hält an, wenn die Sonde den gesuchten Einblender meldet, und wartet 0,45 s (der Einblender blendet in 8 % seiner Zeit ein; sofort eingefroren wäre er unsichtbar).

## 4. Grenzen / offen

- Im echten Spiel sind Beziehungen **dünn gesät** (nur Kiti und Kati starten als Bund, alles andere wächst aus Ereignissen); die Bilder zeigen deshalb einen künstlichen Kader mit dichten Beziehungen.
- Heiler-Familie: der Standardkader von Chris (D-P) hat keinen Heiler, Heil-Fäden erscheinen dort nicht.
- Treffer-Buchung im TDM, Wirkung in Mini-DM und Battlefield, Gewicht aus der Persönlichkeit und Moral/Stimmung (B7) fehlen weiter.
- Schlussmessung des TDM (rho > 0,80, Pp ≤ 25, Dauer) steht aus; die Beziehung verschiebt nur Neigungen, bei Stempel „aus“ ändert sich nichts.
