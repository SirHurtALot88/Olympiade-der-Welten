# Kauf-Zusage: ein Knopf statt Vormerken (Stempel `kaufZusage`, 22.12.)

Chris, 22.12. (mit Bild vom Kauf-Fenster): „die 2 buttons sind eigentlich das selbe man merkt ja keine spieler vor, wenn ich verhandel und kaufe kommt er ja so oder so zur saisonmitte“

## Ablauf

- **Ein Knopf „Verhandeln“**, auch ohne offenes Fenster. Darunter steht, wann er kommt („Er kommt zur Saisonmitte, nach Spieltag 10.“).
- **Die Einigung ist verbindlich:** Ablöse, Gehalt je Saison, Laufzeit, Zahlungsplan, Werbeklausel und Handgeld stehen mit dem Abschluss fest. Im Fenster wird nicht neu verhandelt.
- **Geld ist reserviert:** Ablöse und Handgeld (Kasse), Ablöse (Transfertopf), Gehalt (Gehaltstopf) und der Kaderplatz sind bis zum Wechsel belegt. Niemand kann mehr zusagen, als er bezahlen darf.
- **Angebote an Klubs zahlen seit 22.12. schon bei der Einigung** (neue Spiele, `transfer-geld-sofort.md`); reserviert bleibt nur, was noch nicht geflossen ist.
- **Vergeben:** wer zugesagt hat, ist für andere Teams gesperrt (auch für die KI und die Schatten-Welt).
- **Fest vereinbarte Verkäufe zählen mit** (22.12.): angenommene Angebote (Klub hier oder im Ausland, ohne offenes Spielergespräch) und vorgemerkte Verkäufe an den Markt zählen beim Einigen als Geld, Gehaltsplatz und Kaderplatz, für Mensch und KI. Transferliste, Wunschpreis, offene Angebote, Vermittler-Auftrag und Auflösung ohne Käufer zählen nicht. Hängt der Kauf am Verkauf, sagt das Fenster es vorab.
- **Reihenfolge im Fenster:** erst die Verkäufe, dann die Käufe. Wartet eine Einigung auf ein angenommenes Angebot, wird sie nach den Angeboten gebucht. Kommt der Verkauf nicht zustande und fehlt das Geld, platzt der Kauf mit einer Postfach-Meldung.
- **Zurücknehmen** geht, solange er noch nicht gewechselt ist („Zusage zurücknehmen“).
- **Im Fenster** laufen Zusagen vor den unverbindlichen Vormerkungen. Scheitert der Wechsel (Kader voll, Geld nicht mehr da), steht der Grund im Transferprotokoll.
- **Spieler anderer Teams und im Ausland** liefen schon so (Angebot an den Klub, Gespräch, Vollzug im Fenster; `angebote.md`, `ausland-direktkauf.md`). Neu ist es für Vertragslose.
- **Unberührt:** Vertragslose dürfen weiter wahlweise sofort kommen (`vereinslos-sofort.md`); Vorverträge (`vorvertrag.md`).
- **Alte, unverbindliche Vormerkungen** werden wie bisher ausgeführt (Preis beim Wechsel).
- **KI:** merkt weiter unverbindlich vor (`ki-vormerken.md`). Eine verbindliche KI-Einigung würde Vertragslose früh vor Menschen wegsperren; das wäre eine eigene Balance-Frage.

## Technik

- Stempel `seasonState.kaufZusage` (`lib/resolve/kauf-zusage.ts`), neues Spiel und laufende Stände ab dem nächsten Spieltag; Rückweg `OLY_KAUF_ZUSAGE=alt`.
  Wirkt nur, wenn auch `transferImmer` gilt. Offene Zusagen werden auch nach einem Rückweg noch ausgeführt.
- Daten: `seasonState.kaufVormerkungen[].zusage`. Leselogik und Reservierungen in `lib/market/kauf-zusage.ts`; Ausführung in `kauf-vormerkung.ts`.
- Feste Verkäufe: `lib/market/feste-verkaeufe.ts` (`festeVerkaeufeFuer`, `standMitFestenVerkaeufen`, nur zum Prüfen, nie speichern). Genutzt vom Kaufweg (`fuerFenster`), von der Geld-Anzeige und von den Angeboten zwischen Teams bei geschlossenem Fenster.
- Konditionen kommen immer aus der Server-Vorschau (`/api/transfermarkt/buy-vormerken`, `aktion: "vormerken"` mit `vertrag`), nie aus dem Client.
