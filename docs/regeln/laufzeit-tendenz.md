# Laufzeit als Tendenz (20.12.)

**Chris, 20.12.:** Früher gab es eine harte Grenze („man braucht mindestens einen Fit von 3 oder 5, um überhaupt 2 Jahre zu haben“). Das soll es nicht mehr geben. Der Spieler hat eine **Tendenz** zur Laufzeit, die man „in Anführungszeichen überschreiben“ kann, wenn man ihm mehr bietet oder ein cooles Team hat. **Front- und Backloaded bleiben.**

## Befund vorher (Prüfung 20.12.)

Eine Kopplung Fit gegen erlaubte Laufzeit gab es auf main nicht mehr. Der einzige harte Schnitt war die **Laufzeit-Forderung** (28.11., `lib/contracts/laufzeit-forderung.ts`): zwei oder mehr Saisons unter der Mindestlaufzeit = Ablehnung, „kein Geld rettet das“. Seit der Handgeld-Regel (H1) wollen Stars und Superstars mindestens 3 Jahre, also lehnten sie jeden 1-Jahres-Vertrag ab. Der Fit wirkte nur über den Wechselwillen und die Forderung bei negativem Fit.

## Regel (Stempel `laufzeitTendenz`)

Rechnung rein in `lib/contracts/laufzeit-tendenz.ts`, Fenster in `laufzeit-forderung.ts`, Spielstand-Anschluss in `laufzeit-forderung-spielstand.ts` (`laufzeitFensterFuer(..., { teamId })`). Mensch und KI rufen dieselbe Funktion.

- **Keine harte Ablehnung durch die Laufzeit mehr.** Jede Saison unter der Mindestlaufzeit kostet denselben Aufschlag (15 bis 25 %, je nach Festigkeit), die Saisons zählen zusammen: 2 Saisons darunter +30 bis +50 %, 3 Saisons +45 bis +75 %. Wer mehr bietet, überstimmt die Tendenz mit Geld. Zu lang kostet wie bisher +4 bis +8 % je Saison über dem Höchstwert.
- **Anziehung (−1 bis +1)** = 60 % Team-Fit + 40 % Teamruf. Fit 5 ist neutral (etwa die Mitte der Liga), Fit 20 = +1, Fit −10 = −1. Teamruf ist der Sponsor-Ruf (`rufFuer`, 0 bis 100, im Saisonstempel eingefroren), 50 neutral, 80 = +1, 20 = −1. Mercenaries sind von der Fit-Wirkung ausgenommen. Bei Verlängerungen zählt der Fit zum restlichen Kader.
  - **Aufschlag-Faktor** = 1 − 0,5 × Anziehung (0,5 bis 1,5) auf beide Aufschläge. Stetig, keine Klippe.
  - Ab **+0,5**: Mindestlaufzeit eine Saison tiefer („bei so einem Team unterschreibe ich auch kürzer“).
  - Ab **−0,5**: Wunsch- und Höchstlaufzeit eine Saison tiefer („an so ein Umfeld binde ich mich nicht lang“).
- **Die KI behält ihre alte Grenze** (`kiBietetLaufzeit`): höchstens eine Saison unter der Mindestlaufzeit, damit sie nicht ohne Not +30 % und mehr zahlt. Das Fenster selbst hängt auch bei der KI an Fit und Teamruf. Für den Menschen gibt es diese Grenze nicht.
- **Draft-Festkonditionen** (1 Jahr fest) bleiben ausgenommen. Das **Moral-Limit** bei Verlängerungen ist eine eigene Sperre und bleibt.
- Anzeige: Verhandlungstisch und Vorschau lesen `laufzeitForderungSatz` (kein „oder geht“ mehr, dafür der Preis und ein Grund, z. B. „Ein Team nach seinem Geschmack: Er unterschreibt auch kürzer.“).

## Stempel und Rückweg

- Unterstempel `seasonState.laufzeitTendenz` (`lib/resolve/laufzeit-tendenz.ts`), Abfrage nur `laufzeitTendenzAktivFuer(gameState)`: wahr nur, wenn `verhandlungNeuFuer` wahr **und** dieser Stempel `neu` ist (und die Laufzeit-Forderung selbst gilt).
- Server-Schalter `OLY_LAUFZEIT_TENDENZ`: leer, `neu`, `an` = **neu (Standard seit 20.12.)**; `alt`, `aus`, `0`, `alt-sofort` = Rückweg (harte Ablehnung wie vorher). Notbremse über alle: `OLY_VERHANDLUNG=alt-sofort`.
- Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten gewerteten Spieltag. Kein Wertungsbezug (Arena unberührt, Fingerabdruck unverändert, keine Messläufe).
- Dieselbe PR räumt die doppelten Schlüssel in `deploy/hetzner/docker-compose.yml` auf (`OLY_HANDGELD`, `OLY_KAEUFER_GEBOT`, `OLY_FORDERUNG_AUFSCHLAG`, `OLY_VERLAENGERUNG_LEISTUNG` standen je zweimal, der spätere galt): die älteren Zeilen sind weg, die Werte bleiben.

## Tabelle am Abbild (20.12., nur Rechnung)

`npx tsx scripts/laufzeit-tendenz-tabelle.ts --abbild /tmp/abbild.sqlite --team W-D --team G-G` (40er-Spiel, 760 freie Spieler der Klassen Star und Superstar):

| Team | Ø Fit | Ø Anziehung | alt: 1 Jahr abgelehnt | alt: 2 Jahre abgelehnt | neu: Ø Aufschlag 1 Jahr | neu: Ø Aufschlag 2 Jahre | Mindest tiefer | Wunsch tiefer |
|---|---|---|---|---|---|---|---|---|
| Well Done | 2.9 | 0.18 | 61 % | 11 % | 30 % | 13 % | 12 % | 0 % |
| Golden Gladiators | 1.6 | 0.15 | 61 % | 11 % | 29 % | 12 % | 20 % | 0 % |
| Cash Creators | 8.3 | 0.24 | 61 % | 11 % | 27 % | 11 % | 24 % | 1 % |
| Dire Legion | -2.8 | -0.23 | 61 % | 11 % | 31 % | 13 % | 6 % | 46 % |
| Zero Heroes | 5.8 | 0.16 | 61 % | 11 % | 32 % | 14 % | 7 % | 0 % |

Lesart: Früher lehnten 61 % der Stars einen 1-Jahres-Vertrag ganz ab (11 % auch 2 Jahre), bei jedem Team gleich. Jetzt unterschreiben sie gegen Aufschlag. Fit und Teamruf verschieben das Bild leicht: ein Team wie Dire Legion (schlechter Fit) lässt bei 46 % der Stars die Wunschlaufzeit sinken, Cash Creators senkt bei 24 % die Mindestlaufzeit.

## Offen

- Ob die Stufen (Aufschlag-Hebel 0,5, Schwelle 0,5, Gewicht Fit 60 %) so passen, zeigt erst Chris' Spiel; alle Zahlen stehen in `LAUFZEIT_TENDENZ` (eine Tabelle) und lassen sich ohne Umbau drehen. Es gab keinen Messlauf (Mess-Regel).
