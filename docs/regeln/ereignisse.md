# Ereignis-Briefe (Stempel `ereignisse`)

Katalog und Mockup: `docs/design/ereignis-katalog-21-12.md`, `public/mockups/ereignis-katalog-21-12.html`.

## Chris, wörtlich

- 21.12.: Welt-Ereignisse sind rot im Postfach, „Weiter“ ist gesperrt, bis sie abgehandelt sind, die Leertaste springt zuerst hin.
- 22.12.: „Bei den Ereignissen würde ich trotzdem weiterhin dabei bleiben. Dass man die abhandelt. Also weiter sperrt weiterhin alle.“
- 22.12.: „ist freigegeben bitte ereignisse so bauen“

## Regeln

- **Nur neue Spiele**, Rückweg `OLY_EREIGNISSE=alt`. Abfrage nur `ereignisseAktivFuer(gameState)`.
- **Wertung und Spielerwerte bleiben unberührt.** Erlaubte Hebel: Kasse, Moral, Vorstandsvertrauen, Fans, Vormerken, Zusage.
- **Gezeigt = gebucht:** Was an einer Antwort steht, passiert genau so. Texte versprechen nichts, was keine Mechanik einlöst; Zahlen kommen aus dem Spielstand.
- **Geld wird genau einmal gebucht** und steht im Ereignisbuch; Kontoauszug und GuV lesen es von dort.
- **Takt:** je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief, höchstens ein neuer je Spieltag und zwei offene. Frist zwei Spieltage, dann gilt die Standardantwort.
- **Börsen-Briefe** (W01, W02) kommen nur zum Saisonstart mit dem echten Weltfaktor. Ein Einbruch mitten in der Saison (W05) bleibt gesperrt.
- **Welt-Briefe** sind Pflicht: keine Frist, „Weiter“ ist gesperrt, „Alle gelesen“ lässt sie aus. KI-Teams und delegierte Bereiche (`ereignisse`) antworten sofort und halten niemanden auf.
- **Gewöhnung statt Deckel:** dieselbe Geste wirkt beim zweiten Mal halb, ab dem dritten Mal ein Viertel.

## Wo was liegt

`lib/ereignisse/` (Katalog, Takt, Anwenden, Ereignisbuch), `lib/resolve/ereignisse.ts` (Stempel), `app/foundation/inbox-v2/EreignisBrief.tsx`, `app/api/ereignisse/antwort/route.ts`, Tests `tests/ereignisse*.test.ts`.

Neues Ereignis: eine Vorlage in `lib/ereignisse/katalog.ts`, dann in `takt.ts` in den Platz eintragen.
