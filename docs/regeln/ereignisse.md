# Ereignis-Briefe (Stempel `ereignisse`)

Katalog und Mockup: `docs/design/ereignis-katalog-21-12.md`, `public/mockups/ereignis-katalog-21-12.html`.

## Chris, wörtlich

- 21.12.: Welt-Ereignisse sind rot im Postfach, „Weiter“ ist gesperrt, bis sie abgehandelt sind, die Leertaste springt zuerst hin.
- 22.12.: „Bei den Ereignissen würde ich trotzdem weiterhin dabei bleiben. Dass man die abhandelt. Also weiter sperrt weiterhin alle.“
- 22.12.: „ist freigegeben bitte ereignisse so bauen“
- 22.12.: „Moral -2 wirkt so lapidar gegen den Boost an Fans? Finde es sollte auch davon abhängen was für einen charkater der spieler hat und seiner wichtigkeit. Hohe wichtigkeit kann mehr bringen aber kostet den spieler mehr moral wenner keinen bock auf so events hat“

## Regeln

- **Nur neue Spiele**, Rückweg `OLY_EREIGNISSE=alt`. Abfrage nur `ereignisseAktivFuer(gameState)`.
- **Wertung und Spielerwerte bleiben unberührt.** Erlaubte Hebel: Kasse, Moral, Vorstandsvertrauen, Fans, Vormerken, Zusage.
- **Gezeigt = gebucht:** Was an einer Antwort steht, passiert genau so. Texte versprechen nichts, was keine Mechanik einlöst; Zahlen kommen aus dem Spielstand.
- **Geld wird genau einmal gebucht** und steht im Ereignisbuch; Kontoauszug und GuV lesen es von dort.
- **Takt:** je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief, höchstens ein neuer je Spieltag und zwei offene. Frist zwei Spieltage, dann gilt die Standardantwort.
- **Börsen-Briefe** (W01, W02) kommen nur zum Saisonstart mit dem echten Weltfaktor. Ein Einbruch mitten in der Saison (W05) bleibt gesperrt.
- **Welt-Briefe** sind Pflicht: keine Frist, „Weiter“ ist gesperrt, „Alle gelesen“ lässt sie aus. KI-Teams und delegierte Bereiche (`ereignisse`) antworten sofort und halten niemanden auf.
- **Gewöhnung statt Deckel:** dieselbe Geste wirkt beim zweiten Mal halb, ab dem dritten Mal ein Viertel.

## Charakter und Wichtigkeit

Trifft ein Brief einen bestimmten Spieler, hängen die Folgen an ihm (`lib/ereignisse/charakter.ts`).

- **Wichtigkeit:** das gegebene Rollen-Versprechen, sonst der Rang im Kader. Ergänzung (Ersatz, Reserve), Stammspieler (Stamm, Rotation), Star (Star, Schlüsselspieler).
- **Haltung:** je Anlass zählen bestimmte Wesenszüge als passend oder störend (`ANLAESSE`). Mehr passende als störende heißt „mag es“, umgekehrt „mag es nicht“, sonst neutral. Jede Vorlage nennt ihre Anlässe in `charakter` (leer, wenn sie keinen bestimmten Spieler trifft).
- **Fest im Brief:** die Zahlen und ein kurzer Grund werden beim Zustellen in den Brief geschrieben.
- **KI:** bei S16 und L18 wählt sie nach genau diesen Zahlen die beste Antwort (1 je Fan-Prozent, 0,5 je Moral-Punkt, 10 je Vertrauens-Punkt, −2 je C). Geld gibt sie nur ab 20 C Kasse aus, delegierte Manager nie.
- **Nula (Chris 22.12., wörtlich):** „P-S versucht auch immer Nula happy zu halten wenn es netscheidungen dafür gibt weil sie so wenig spielt soll sie wneigstens abseits vom platz happy sein“. Führt der Computer P-S (auch delegiert), nimmt er die Antwort mit der besten Wirkung auf Nulas Moral und verspricht keine Einsätze; delegierte Manager weiter nie mit Geld. Der Mensch entscheidet selbst. Unverkäuflichen Spielern wird bei S03 kein Wechsel angeboten (`lib/ereignisse/takt.ts`).
- Folgen für den ganzen Kader (T05 „Feiern lassen“, T06, T07, L12, W02) sind weiter für alle gleich.

### Moral und Nutzen je Spieler

Je Zelle: Ergänzung / Stammspieler / Star.

| Brief, Antwort | Moral: mag es | Moral: neutral | Moral: mag es nicht | Nutzen |
|---|---|---|---|---|
| L18 Spieler schicken (je Spieler) | +2 / +2 / +2 | −2 / −3 / −4 | −6 / −9 / −12 | Fans +1 / +2 / +2,5 % |
| S16 Öffentlich entschuldigen | +1 / +1 / +1 | −3 / −4 / −5 | −6 / −8 / −11 | Fans +2 / +3 / +4 % |
| S16 Intern rügen | −2 / −2 / −3 | −4 / −5 / −6 | −7 / −9 / −11 | Vertrauen +0,05 / +0,1 / +0,15 |
| S16 Decken (ohne Charakter) | +4 / +5 / +6 | +4 / +5 / +6 | +4 / +5 / +6 | Fans −1 / −2 / −3 % |
| S03 Vertrösten | −1 / −2 / −3 | −3 / −5 / −7 | −6 / −9 / −12 | keiner |
| S03 Wechsel anbieten | +3 / +4 / +5 | +1 / 0 / −2 | −4 / −6 / −9 | vorgemerkt, Fans −0,5 / −1 / −3 % |
| T05 Fokus halten (wer spricht) | +4 / +5 / +6 | +3 / +3 / +3 | −2 / −3 / −4 | keiner |

S03 „Einsätze zusagen“: Moral +5 sofort, gehalten +3, gebrochen −8 / −10 / −14.

Zum Vergleich L18: „Stand bezahlen“ bringt Fans +3 % für 0,5 C, „Absagen“ Fans −2 %. Zwei Stars bringen also bis zu +5 %, kosten bei zwei Unwilligen aber zusammen 24 Moral.

## Team-Ereignisse (`katalog-team.ts`, `takt-team.ts`)

Gebaut: T01, T02, T03, T05 bis T12, T15, T17 bis T20, T22, T23, T25 bis T30 (zweiter Teil in `katalog-team2.ts`, Abweichungen vom Katalog im Dateikopf). Nicht gebaut: T24 (hängt an S01) und die gelben T04, T13, T14, T16, T21, T31. Die Zahl der Briefe bleibt gleich, nur die Auswahl wird breiter. T11, T20 und T30 sind Berichte und ersetzen nur die ruhige Woche.

- **Vorrang:** dringende Anlässe (Kapitän fällt aus, Liebling verkauft, Vorstand, Kapitän in der Kritik, Stimmung im Keller) gehen vor, der Rest wechselt je Klub. „Eine ruhige Woche“ wartet bis zu zwei Spieltage auf einen echten Anlass.
- **Versprechen ohne Einsätze** (`wette`): Rang bis Spieltag 15 (gehalten Vertrauen +0,2, gebrochen −0,5) oder ein Neuzugang bis Spieltag X (gebrochen Fans −4 %).
- **KI:** wählt nach dem Charakter ihres Sportchefs (`gmGewichte`), zahlt erst ab 20 C Kasse. Delegierte Manager nie mit Geld, Versprechen oder Kapitänswechsel.
- **Ohne Antwort ist nie die beste Wahl** (22.12., Test in `tests/ereignisse-team.test.ts`): die Standardantwort hat immer eine bessere Antwort ohne Geld neben sich.
- **Ersatz versprochen (T18):** zählt nur ein Neuzugang, dessen „Stärke heute“ höchstens 5 Punkte unter dem Verkauften liegt.
- **Kapitänswechsel** aus einem Brief ist der echte Wechsel mit seinem Moralpreis, höchstens einer je Saison.

## Wo was liegt

`lib/ereignisse/` (Katalog, Takt, Anwenden, Ereignisbuch, Lesehelfer in `helfer.ts`), `lib/resolve/ereignisse.ts` (Stempel), `app/foundation/inbox-v2/EreignisBrief.tsx`, `app/api/ereignisse/antwort/route.ts`, Tests `tests/ereignisse*.test.ts`.

Neues Ereignis: eine Vorlage in `lib/ereignisse/katalog.ts`, dann in `takt.ts` in den Platz eintragen.
