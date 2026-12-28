# Neue Karten einstellen: Übergabe für den Agenten (Stand 14.12.2026)

Ramona fotografiert die neuen Karten, Chris schickt die Fotos. Der Agent liefert **je Karte einen fertigen Block**:
Titel zum Einfügen, Cardmarket-Werte, Marktwert, Preisspanne, **Einstiegspreis** (der Preis, mit dem Chris direkt einstellt),
Marge und Gewinn, Cardmarket-Link und kurze Hinweise. So schnell wie möglich, kein Code, keine Erklärungen drumherum.

Ersetzt die Fassung vom 13.11.2026. Geändert seither: das „ab“ zählt nicht mehr im Marktwert (09.12.), die Rechnung kommt
aus LEC selbst (`/api/einstellen`), Cardmarket-Direktlinks für RA01–RA05.

## 1. Zugang zu LEC

- LEC: `https://leccards.duckdns.org`, hinter einem Login. Das **Passwort gibt Chris** im Chat; nie speichern, nie in Dateien,
  Commits oder Nachrichten schreiben, die Cookie-Datei nach der Arbeit löschen.
- Anmelden (Passwort über die Standardeingabe, nicht in die Befehlszeile):

  ```
  printf '{"password":"%s"}' "$LEC_PW" | curl -s -c lec.jar -H 'content-type: application/json' --data-binary @- https://leccards.duckdns.org/api/auth/login
  ```

- Die Schnittstelle **liest nur**, sie legt nichts an und ändert nichts.

## 2. Ablauf je Fotorunde

1. **Karten vom Foto erkennen:** Set-Code (z. B. `RA03-DE052`), Name **wie auf der Karte** (deutsch bei DE-Karten, englisch bei EN),
   Seltenheit, Auflage (`1st` = „1. Auflage“, sonst `Unlimited` oder `Limitiert`).
   - **Zustand:** immer `NM`, außer Chris sagt etwas anderes oder die Karte ist sichtbar abgenutzt (dann `EX`, `GD`, `LP`, `PL` oder `PO`
     vorschlagen und darauf hinweisen).
   - **Mehrere gleiche Karten** sind kein Pack. Ein Pack (`3x`) gibt es nur, wenn Chris es sagt.
   - **Seltenheit unsicher:** YGOPRODeck prüfen, `https://db.ygoprodeck.com/api/v7/cardinfo.php?name=<englischer Name>` → `card_sets`
     des Set-Codes. Die Holo-Art auf dem Foto bestimmt die Version (Ultra, Secret, Quarter Century …).
2. **Alle Karten einer Runde in EINER Abfrage** an LEC schicken (höchstens 60):

   ```
   curl -s -b lec.jar -H 'content-type: application/json' https://leccards.duckdns.org/api/einstellen -d '{"karten":[
     {"code":"RA03-DE052","seltenheit":"Secret Rare","name":"Wiedergeburt","auflage":"1st","zustand":"NM"},
     {"code":"BACH-DE051","seltenheit":"Super Rare","name":"Ultimative Fusion","pack":3}
   ]}'
   ```

   Felder: `code` und `seltenheit` Pflicht. Optional sind `name` (vom Foto, sonst der Name aus YGOPRODeck), `auflage` (Standard `1st`),
   `zustand` (Standard `NM`), `pack` (Standard 1), `ek` (Einkaufspreis je Verkaufseinheit, nur wenn Chris ihn nennt) und `cm`
   (von Chris abgelesene Cardmarket-Werte, siehe Abschnitt 5).
   Der erste Aufruf am Tag dauert einige Sekunden, weil LEC den Cardmarket-Katalog lädt.
3. **Antwort lesen** (je Karte):
   - `titel` (höchstens 80 Zeichen, schon gekürzt)
   - `preis.cm`: Trend, Ø 1, Ø 7, Ø 30 und „ab“
   - `preis.marktwert`
   - `preis.spanne` (min / opt)
   - `preis.einstieg`
   - `preis.marge`, `preis.gewinn`
   - `cardmarket.link`
   - `schonDa`: diesen Artikel gibt es schon
   - `artikelmerkmale`: Werte für die eBay-Artikelmerkmale (Spiel, Hersteller, Kartenname, Set, Kartennummer, Seltenheit, Sprache,
     Auflage, eBay-Zustand „Nicht graduiert“ plus Kartenzustand, Kartentyp, Attribut, Monstertyp, Stufe, ATK, DEF; Kartendaten englisch
     aus YGOPRODeck, `null` = unbekannt)
   - `steuer`: Topf (`19 %` Display-Ware ohne EK, `§ 25a` mit EK = privat gekauft) und was Chris dafür in Billbee einträgt
   - `hinweise`
4. **Ausgabe an Chris** im Format unten. Dann die nächste Runde.

## 3. Ausgabeformat (je Karte)

Zuerst der Titel im Codeblock, damit Chris ihn mit einem Tipp kopieren kann, darunter eine kompakte Tabelle und die Hinweise:

    Yu-Gi-Oh! RA03-DE266 Palladiumorakel Mahad 25th QCSCR NM 1st

| Trend | Ø 1 T | Ø 7 T | Ø 30 T | ab | Marktwert | Spanne | **Einstieg** | Marge | Gewinn |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 11,20 | 10,90 | 11,00 | 11,03 | 9,50 | 11,03 € | 27,24–32,05 € | **27,99 €** | 26 % | 6,20 € |

[Cardmarket](link) · Hinweise in einer Zeile (z. B. „Version prüfen“, „gibt es schon: Bestand erhöhen“, „Zustand GD angenommen“).

Merkmale: Set Rarity Collection 3 · Nr. RA03-DE266 · Quarter Century Secret Rare · Deutsch · 1. Auflage · Nicht graduiert, Near Mint oder besser · Topf 19 %

- Die Merkmalzeile nur bei neuen Angeboten (nicht bei `schonDa`). Fehlt ein Wert (`null`), weglassen statt raten.
- **Topf:** Display-Ware ohne EK = 19 %. Privat gekaufte Karten (z. B. die drei Dreireich-Riss) nur mit `ek` abfragen; dann steht § 25a
  da, und Chris trägt den EK in Billbee ein. Ab 2027 bestätigt Chris jeden Zugang zusätzlich auf der Steuerseite (Topf-Pflicht).

- **Einstieg** ist der Preis zum Einstellen. Spanne und Marge sind nur zur Einordnung.
- Gibt es den Artikel schon (`schonDa`): **kein neues Angebot**. Chris erhöht nur den Bestand am bestehenden Artikel. Titel und vorhandenen
  Bestand nennen.
- Mehrere Karten: Blöcke untereinander, am Ende eine Zeile mit Summe der Einstiegspreise.

## 4. Regeln für den Preis (so rechnet LEC, nicht ändern)

- **Marktwert** = Mittel aus Trend, Ø 1, Ø 7 und Ø 30 Tage (Cardmarket-Preisführer, NM), mal Zustandsfaktor und Packgröße.
  - **Das „ab“ zählt nicht** (seit 09.12.2026); es steht nur zur Info dabei.
  - Ist ein EK bekannt, zählt er doppelt mit.
  - **Zustandsfaktoren:** EX 85 %, GD 70 %, LP 60 %, PL 45 %, Poor 30 %.
- **Spanne** = Verkaufspreis für 25 % bis 33 % Deckungsbeitrag, mit Chris' echten Kostensätzen aus LEC (eBay-Gebühren, Porto,
  Verpackung).
  - Teure Karten deckelt der Markt: bis 5 € Marktwert kein Deckel, ab 40 € höchstens das 1,5-Fache, dazwischen gleitend.
- **EK der Rechnung:** angegebener EK; sonst Nachkauf zum Marktwert. **Ab 25 € Marktwert rechnet Chris mit EK 25 €** (teure Karten werden
  nicht nachgekauft).
- **Einstieg** = untere Hälfte der Spanne (ein Viertel über dem Minimum), **immer x,99 in 1-€-Schritten**, nie unter 4,99 €.
- **Kein Preisvorschlag und kein Verhandeln** beim Angebot („kein Basar“).

## 5. Wenn etwas nicht eindeutig ist

- **„Version nicht eindeutig“:** Cardmarket führt jede Seltenheit als eigenes Produkt. Dann:
  1. den Link geben,
  2. Chris bitten, auf der richtigen Version Trend, Ø 1, Ø 7 und Ø 30 abzulesen oder einen Screenshot zu schicken,
  3. dieselbe Karte erneut abfragen, mit `"cm":{"trend":11.2,"avg1":10.9,"avg7":11.0,"avg30":11.03,"ab":9.5}`. LEC rechnet dann daraus.
- **„Kein Cardmarket-Eintrag“:** Set-Code und Seltenheit vom Foto noch einmal prüfen (z. B. 25th-Neuauflage gegen Original,
  `LOB-DE` gegen `LOB-G`).
- **Name weicht ab:** Der Name vom Foto gilt für den Titel. Weicht er von YGOPRODeck ab, auf einen möglichen Tippfehler im Code hinweisen.
- **LEC nicht erreichbar:**
  - Titel und Kartendaten trotzdem liefern.
  - Den Preis mit dem Hinweis „Preis folgt“ nachreichen.
  - Nie einen Preis schätzen, ohne es zu sagen.

## 6. Nach dem Einstellen

- **Noch nicht aus LEC:** Kategorie, Versandprofil, Beschreibung und Fotos kommen aus Chris' Billbee-/eBay-Vorlage. Die Fotos von Ramona
  sind die Angebotsfotos. Ein fertiger eBay-Entwurf direkt aus
  LEC ist geprüft, aber noch nicht gebaut.

- Chris stellt über Billbee und eBay ein. Der neue Artikel kommt mit dem nächsten Billbee-Abgleich automatisch in LEC.
- Neue Karten aus Displays sind dort richtig eingeordnet, es ist nichts weiter zu tun. Die Anzeige bei eBay setzt die LEC-Automatik nachts.

## 6a. Entwürfe und Freigabe in LEC (seit 27.12.2026, ersetzt „Chris stellt manuell ein“)

- Chris legt die Fotos in seinen Dropbox-Ordner. Der Agent liest sie ab und legt je Karte einen **Entwurf** an: `POST /api/einstellen/entwuerfe`
  (der einzige Schreibweg des Agent-Zugangs) mit `{ entwuerfe: [{ code, seltenheit, name, auflage, zustand, pack, menge, ek?, unsicher: ["seltenheit"], quelle, fotoBase64, fotoMime }] }`,
  höchstens 20 je Aufruf, Foto vorher auf etwa 1600 Pixel verkleinern (höchstens 4 MB).
  **Foto immer aufrecht (Chris 28.12.):** Vor dem Hochladen jedes Foto ansehen; steht die Schrift seitlich oder auf dem Kopf, vorher drehen (Pillow `rotate`, nach `exif_transpose`), sodass der Kartenname waagerecht oben steht. Die Originale in Dropbox bleiben unverändert. Bei 3er-Pack-Fotos mit drei Karten untereinander liegen die Karten meist 90° gedreht (nach links drehen). Ein Foto in einem schon offenen Entwurf ersetzt man mit `fotoErsetzen: true` (nur das Foto, Titel, Preis und Seltenheit bleiben); Antwort `foto_ersetzt`. Namen immer deutsch mitschicken (`name`), sonst nimmt LEC den englischen. Titel, Preis, Merkmale und Steuertopf rechnet LEC selbst.
  **Unsicher erkannte Felder immer in `unsicher` nennen** (Version, Seltenheit, Zustand); sie werden auf der Seite markiert.
- Chris prüft auf **Sortiment > Karten einstellen**, ändert, lässt bei eBay prüfen (Gebührenanzeige, legt nichts an) und gibt frei. Erst „Ja, einstellen“ legt das Angebot an.
  Prüfen, Ändern und Einstellen gehen nur mit seiner Anmeldung, nie mit dem Agent-Token. Geändert nach dem Prüfen = neu prüfen.
- Kategorie, Versand-/Rückgabe-/Zahlungsrichtlinie, Ort, Beschreibung und Zustand kommen aus einem bestehenden aktiven Angebot (Vorlage, `GET /api/einstellen/vorlage`).
  Shop-Kategorie nach Titel wie `lib/ebay/shopKategorien.ts`. Es wird nie ein bestehendes Angebot verändert und nichts gelöscht (Entwürfe bleiben mit Status).
- Die Seite zeigt je Entwurf die Cardmarket-Werte mit Link und **alle anderen Versionen derselben Karte** (Seltenheit, V.1/V.2) mit Werten und Link; „Diese nehmen“ stellt Preis, Seltenheit und Titel um (`aktion: "version"`). Magic ist noch nicht dabei (erst Yu-Gi-Oh fertig testen).
- Gibt es die Karte schon (`schonDa`), warnt die Seite; ein neues Angebot geht nur mit ausdrücklichem „trotzdem“.
- Technik: `lib/einstellen/entwuerfe.ts`, `lib/ebay/einstellenEbay.ts`, Seite `app/einstellen` (eigener Bereich „Einstellen“ mit Unterreitern Yu-Gi-Oh! und Magic).

## 7. Verboten

- Kein Abruf von Cardmarket-Seiten am Cloudflare-Schutz vorbei. Die Zahlen kommen aus LEC (öffentlicher Preisführer) oder von Chris' Screenshots.
- Keine Preise aus eBay-Konkurrenzangeboten ableiten.
- Passwort, Cookie-Datei und persönliche Daten nie ins Repo oder in Dateien.

## Technik (für Entwickler)

- Schnittstelle: `apps/LEC/src/app/api/einstellen/route.ts`
- Rechnung: `apps/LEC/src/lib/einstellen/einstellen.ts`; Artikelmerkmale und Steuertopf: `apps/LEC/src/lib/einstellen/artikelmerkmale.ts`
- Katalog, 6 Stunden im Speicher: `apps/LEC/src/lib/einstellen/katalog.ts`
- Tests: `einstellen.test.ts`, `artikelmerkmale.test.ts`
- Die Preisspanne ist dieselbe Funktion wie im Sortiment (`computeMarketTargetRange`). Der Marktwert entspricht `marketValueOf`, die
  Cardmarket-Zuordnung kommt aus `resolveMarket` mit der Seltenheits-Zuordnung (`rarityMap.json`).
