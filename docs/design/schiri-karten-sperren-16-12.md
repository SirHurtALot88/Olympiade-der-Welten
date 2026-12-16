# Karten und Sperren nach dem Spiel (16.12.)

Liga-Nachspiel der Schiri-Karten aus Zeitfahren und TDM. Chris, 16.12.: Rot = 1 Spieltag Sperre, 5 Gelbe = 1 Spieltag Sperre, Karten und Sperren in die historischen Spielerstats, keine Geldstrafen jetzt.

## Regeln
- **Karten:** Gelb (Verwarnung), Zeitstrafe, Rot (Platzverweis). Die Zeitstrafe zählt für die 5-Gelbe-Regel wie eine Gelbe (Annahme, Chris kann sie ändern: `GELBE_FUER_SPERRE` und `bucheKartenListe` in `lib/resolve/schiri-karten.ts`).
- **Sperre:** Rot sperrt den nächsten Spieltag. Die fünfte Gelbe sperrt den nächsten Spieltag, danach zählt es von null. Rot und fünfte Gelbe am selben Tag sind ein Spieltag, nicht zwei. Am letzten Spieltag der Saison gilt die Sperre am ersten Spieltag der nächsten Saison.
- **Offene Gelbe verfallen mit dem Saisonwechsel** (der Zähler gehört zur Saison).
- **Gesperrt = nicht einsetzbar wie verletzt** (Mensch, KI, Auto-Auffüllen, Wertung), aber nicht verletzt: Training läuft, die Akte sagt „Gesperrt“, nicht „Verletzt“. Kein Punktabzug, keine Geldstrafe.
- **Stempel:** gebucht wird nur an Spieltagen mit `schiriRegel` = neu (`schiriAktivFuer`), Rückweg `OLY_SCHIRI=alt`. Ohne Karten im Spielstand gibt es nie eine Sperre.

## Weg der Daten
Motor (Zeitfahren `61-14` über `zfSchiriKontakt`, TDM `82-05` über `tdmSchUrteilAnzeigen`) legt die gezeigten Karten in ein Log (Namen, Art, Vorfall). Die Einstiege `spieleBahnMitSupport` (90-03) und `spieleTdmGefechtMitBeziehungen` (82-02) hängen es als Nachlese `karten` ans Ergebnis, `seiten` und `boxscore` bleiben gleich (Fingerabdruck unverändert). Headless-Runner löst Namen zu Spieler-IDs (nicht eindeutig: Karte fällt weg) -> `runBattleModeArenaMatchday` -> Vorlauf (`arenaKartenByDisciplineId`) -> `DisciplineResolvePreview.karten` -> `bucheKartenNachSpieltag` in der Apply-Kette, direkt nach der Beziehungs-Buchung. Idempotent je Saison, Spieltag und Disziplin.

## Spielstand
`seasonState.kartenKonto`: je Spieler Karriere und je Saison (gelb, zeit, rot), offene Gelbe, Anzahl Sperren; dazu die offenen Sperren (werden nach dem Absitzen entfernt) und die gebuchten Schlüssel der laufenden Saison. Kompakt, kein Ereignisverlauf.

## Anzeige
- Spielerakte, Karriere-Seite: Tafel „Karten“ (Saison, Karriere, offene Gelbe, Hinweis „Nächster Spieltag gesperrt“), nur wenn der Spieler je eine Karte hatte.
- Rekordbuch: „Meiste Karten der Saison“, „Meiste Rote Karten der Karriere“.
- Einsatzliste: gesperrte Spieler stehen als „Gesperrt“ (Auswahlliste, Grund-Text, Validator-Meldung), nicht einsetzbar.
- Bilder: `/mnt/project-files/spielerakte-karten/` (Harness `scripts/aufnahme-profil-karten-16-12.mjs`, echter `TabKarriere` mit Beispieldaten).

## Nicht in diesem Schritt
Karten der übrigen 18 Disziplinen (Katalog `dreck-katalog-15-12.md`), Geldstrafen, Tabellenabzug bei Wiederholungstätern, Kommentar zur Sperre (die Inbox-Meldung steht in `inbox-pflicht-meldungen-16-12.md`), Einsatzliste-Hinweis im Kader-Kopf, Messung der Kartenzahl je Spiel (Chris: 1 bis 2 im Schnitt, nur nach seinem Ja messen).
