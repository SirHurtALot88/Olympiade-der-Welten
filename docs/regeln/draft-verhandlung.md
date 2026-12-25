# Verhandlung beim Draft-Pick (Stempel `draftVerhandlung`, `OLY_DRAFT_VERHANDLUNG`)

## Chris, 24.12. (wörtlich)

> „wieso steht da draft vertrag 2 seasons etc? dachte iwr verhandeln die verträge? ich konnte aber gar nicht verhandeln nur picken zu irgendwelchen konditionen die mir nicht bekannt sind???“

> „ja aber das ist doch kein verhandeln! ich meine richtig verhandeln mit allem wie wir verträge verlängern etc???? hä“

Löst für den eigenen Pick die Regel „Kein Feilschen, keine Absage“ aus `draft-laufzeit.md` ab. KI-Teams und Auto-Pick bleiben unverändert.

## Regel

- Jeder eigene Pick (Zeile, rechte Spalte, Kopfknopf, Profil, auch im Nachzug) öffnet den Verhandlungstisch, dasselbe Fenster wie beim Kaufen und Verlängern.
- **Verhandelbar:** Gehalt, Laufzeit 1 bis 5, Vertragsform, Werbeklausel; seit dem 24.12. auch Rolle, Ausstiegsklausel und Einsatzprämie (`vertrags-punkte.md`). Gegenangebot und Absage wie überall.
- **Fest:** die Ablöse (Draft-Preis = Marktwert). Kein Handgeld der Marktklasse („keine Ablöse, kein Handgeld“ gilt auch umgekehrt).
- **Extra-Handgeld** (Stempel `handgeldAufschlag`): freiwillig, derselbe Regler wie beim Kauf Vertragsloser, zählt für die Zusage wie ein Gehaltsplus, fällig bei der Unterschrift. Es darf die Kassen-Reserve der Pflichtplätze nicht anbrechen.
- **Ausgangsforderung:** Draft-Gehalt × Längenfaktor (`draftLaufzeitFaktor`), dazu nur Vertragsform und ein früherer Vertrauensbruch. Schwellen und Wechselwille sind die der gemeinsamen Rechnung (`contract-negotiation-preview.ts`).
- **Abbruch:** zweimal zu niedrig (`DRAFT_ZU_NIEDRIG_BIS_ABBRUCH`), oder sofort bei „am Geld liegt es nicht“ und Rückzieher. Der Mensch bleibt am Zug; der Spieler ist für ihn bis zu seinem nächsten Zug gesperrt, andere Teams dürfen ihn holen.
- Nach einem Abbruch schlägt der GM diesen Spieler bis zum nächsten eigenen Zug nicht mehr vor.
- Fenster zu vor der Einigung kostet nichts. Der Draft wartet währenddessen.
- **Pflichtkader:** die Kassen-Reserve für die Pflichtplätze gilt weiter, Abgesagte zählen dabei nicht als billigste Möglichkeit. Auto-Pick füllt notfalls ohne Verhandlung.
- Vor dem Gespräch zeigt das Brett beim Gehalt nur einen Richtwert; gesperrt wird dort nur nach Ablöse, den Gehaltsrahmen prüft der Tisch.
- Gezeigt = gebucht: `/api/transfermarkt/buy` rechnet Vorschau und Buchung mit `draftVerhandlung`; `/api/draft` lehnt `pick` mit `draft_nur_mit_verhandlung` ab.

## Stempel und Rückweg

- Gilt, wo `draftLaufzeit` mit `ursprung: "neu"` steht: neue Spiele und laufende Drafts solcher Spiele ab dem nächsten Laden. Gebuchte Picks behalten ihren Vertrag.
- Rückweg `OLY_DRAFT_VERHANDLUNG=alt` (auch `aus`, `-sofort`): wirkt beim nächsten Laden, der Pick läuft wieder zu Festkonditionen.
