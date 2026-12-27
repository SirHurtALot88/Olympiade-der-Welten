# KI-Klubs lassen nicht locker (Paket K3 bzw. M14, Stempel `kiBeobachter`)

## Chris, wörtlich

- **27.12.:** „Ja, wichtig ist, Pirate Crew legt nach, weil ich Along abgelehnt habe. Das ist zum Beispiel gut, weil das so eine Dynamik zeigt, dass sie ihn wirklich haben wollen, selbst wenn ich das erste Angebot ablehne und nicht, ja, ich lehne es ab und dann kommt nie wieder was.“
- **27.12.** (Manager-Charakter): „an den GM zu binden ist sehr, sehr sinnvoll“, und ob man das an mehreren Stellen noch einbauen kann.

## Was passiert nach einer Absage

Gilt für Angebote von KI-Klubs (an Menschen und an KI). Festgehalten wird jede Absage in `seasonState.kiNachfassen`, entschieden wird beim nächsten Schritt: Spieltagsabschluss, Winterpausen-Woche oder Kalenderwoche.

| Ausgang | Was man sieht |
|---|---|
| mehr Geld | neues Angebot „X legt nach: …“, mit dem alten Gebot im Text |
| Tausch (nur an Menschen) | Geld plus ein eigener Spieler, derselbe Weg wie am Verhandlungstisch |
| später | „X gibt bei Y nicht auf“; im nächsten Abschnitt der Saison (vor oder nach dem Mittelfenster, Saisonende, neue Saison) entscheidet er neu, höchstens einmal |
| aufgegeben | „X zieht sich bei Y zurück“, der Spieler fällt von der Wunschliste, der Klub bietet sofort für den nächsten |

- Verkäufer sagt Nein, lässt die Verhandlung platzen oder antwortet nicht: volle Entscheidung.
- Steigt der Klub selbst aus (zu teuer, keine Kasse) oder ist er nach einem Streit gesperrt: nur „später“ oder „aufgegeben“.
- „Nicht zu haben“ bei einem KI-Verkäufer: aufgegeben.

## Wie hartnäckig

Der Wille (0,05 bis 0,95) setzt sich aus Gründen zusammen: steht der Spieler im Klub-Plan, wie weit oben, ist er der Star, schließt er eine Schwäche; dazu der Manager (Draufgänger und Hitzkopf mehr, Ruhiger und Sparer weniger, ein Hitzkopf gegen einen Rivalen noch mehr). Jeder frühere Versuch dämpft. Gewürfelt wird fest je Spielstand, Klub, Spieler und Versuch: gleiche Lage, gleiches Ergebnis, von außen nicht vorherzusehen. Zahlen in `NACHFASSEN` (`lib/market/ki-nachfassen.ts`), alle ungemessene Startwerte.

## Keine Geldschleife

- Seine **Obergrenze steht mit dem ersten Entscheid fest** und gilt die ganze Saison. Sie ist höchstens ein Viertel über dem, was er bei voller Kenntnis schon zahlen wollte, und nie mehr als das 2,2-Fache des Marktwerts.
- Ist er an der Grenze, ist mehr Geld keine Antwort mehr: er sagt ab.
- Kasse, Vorstands-Topf, Jahresrahmen und Kaderplatz prüft derselbe Weg wie bei jedem Angebot (`legeAngebotAn`).
- Höchstens zwei neue Angebote je menschlichem Verkäufer und Schritt.

## Lange gewollt

Steht ein Spieler seit mindestens drei Spieltagen auf der Wunschliste, bietet der Klub im nächsten offenen Zeitraum sicher (kein 80-%-Wurf) und zuerst für ihn (`planWunschFolge`).

## Stempel und Rückweg

`seasonState.kiBeobachter`, nur neue Spiele (`ursprung: "neu"`). Braucht Klub-Plan und KI-Käufer. Rückweg `OLY_KI_BEOBACHTER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiBeobachterAktivFuer`.

Mit der Regel entfällt in den KI-Geboten der alte Aufschlag „Nachlegen“ (`kaeufer-gebot.ts`): daraus entstand mit KI-Angeboten nie ein zweites Angebot.

## Deckel

Der ganze Preis eines Nachlegens (bar plus Tauschspieler) bleibt unter dem Kaufpreis eines frischen Schnäppchens und unter einer gültigen
Ausstiegsklausel; liegt er dann nicht über dem letzten Gebot, gibt der Klub auf.

## Offen

- Teil b: der umworbene Spieler reagiert beim Nachlegen (`ki-marktrunden.md`); eine höhere Vertragsforderung bringt er nicht mit.
- Andere Klubs, die vom Gebot hören und eine Stufe aufrücken, gehören zur Interesse-Liste und sind nicht Teil dieses Pakets.
- Die Marktrunden (`ki-marktrunden.md`) rufen je Runde `fuehreKiNachfassenAus` auf; der Aufruf ist idempotent, jede Absage wird nur einmal entschieden.
