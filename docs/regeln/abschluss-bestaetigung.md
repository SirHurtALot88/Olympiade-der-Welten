# Abschluss-Bestätigung bei Transfers (Stempel `abschlussBestaetigung`)

**Chris, 22.12., wörtlich:** „es muss so sein wie im Fußballmanager, dass man verhandelt, man einigt sich und dann kommt so eine Message, Spieler XY
hat zugestimmt, wie auch immer. Hier nochmal sein kleines Spielerprofil … Das ist der Spieler und der kommt jetzt in dein Team. Bitte akzeptieren oder
abbrechen. Und das ist so die letzte Möglichkeit zu sagen, … nee, mache ich doch nicht. Oder, ja, ist okay, akzeptieren und dann wird der Transfer
auch wirklich durchgeführt.“

## Regel

- Sind Klub und Spieler einig, ist der Transfer **noch nicht fest**. Der Mensch bekommt „X hat zugestimmt“ mit kleinem Spielerprofil (Bild, Klasse,
  Rasse, Alter, OVR, Stärke, PPs, POW/SPE/MEN/SOC in den Profilfarben und auf derselben Skala wie die Stärke und das Disziplin-Netz mit acht Ecken; Chris 22.12.: „sollten hier nicht eher pow spe
  men soc stehne? + OVR PPs in unserem farbschema und rechts vllt noch mal das kleine netz“. Fremde Spieler nur als Spanne, OVR verdeckt), Ablöse samt Raten, Handgeld, Gehalt, Vertrag bis, Kasse und Kader
  danach und dem Zeitpunkt des Wechsels. **„Akzeptieren“** macht fest, **„Abbrechen“** kostet nichts und hat keine Verstimmung.
- **Gebucht** wird wie bisher: im offenen Fenster sofort, sonst beim nächsten Fenster.
- Ohne Antwort **verfällt** es am nächsten Fensterende (Saisonmitte bzw. Saisonwechsel) mit einer Zeile im Verlauf; bis dahin ist das Geld reserviert.
- **Wer bestätigt:** der Käufer immer; der Verkäufer nur, wenn der Käufer seine Gegenforderung angenommen hat. Bei Anfrage, Liste und Vermittler ist
  das „Annehmen“ des Verkäufers schon die letzte Frage, die Angebotskarte zeigt dann Profil und Folgen.
- KI-Teams und Teams mit Transfers = KI bestätigen selbst; ein Spieltag wartet nie.
- Drei Arten: Angebot zwischen Teams, Einigung mit einem Vertragslosen (`kaufVormerkungen` mit `zusage`), Vorvertrag. Auslandsangebote für eigene
  Spieler sind mit dem „Annehmen“ fest (Karte zeigt das Profil).

## Stellen

- Stempel: `lib/resolve/abschluss-bestaetigung.ts` (`abschlussBestaetigungAktivFuer`), **nur neue Spiele**, Rückweg `OLY_ABSCHLUSS_BESTAETIGUNG=alt`,
  Notbremse `alt-sofort`.
- Kern (rein, browser-tauglich): `lib/market/abschluss-bestaetigung.ts` (offene Bestätigungen, bestätigen, abbrechen, Verfall), `abschluss-profil.ts`.
- Server: `abschluss-ansicht.ts`, `abschluss-ausfuehrung.ts`, Route `/api/transfermarkt/abschluss`.
- Oberfläche: `app/foundation/abschluss/` (Karte), Verhandlungstisch, Spielerprofil, Postfach (`lib/foundation/inbox-abschluss.ts`, ungelesen rot und
  Pflicht, gelesen gelb unter „Handeln“).
