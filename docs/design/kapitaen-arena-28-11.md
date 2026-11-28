# Kapitän in der Arena (28.11.)

Anlass (Chris, 28.11., Speed-Schach gegen Dire Legion): „hier hatte ich conan captain gegeben! die form von D-L war im screen vorab mit
eingerechnet, der Captain nicht! conan hätte hier sicher höher gewinnen müssen“.

## Ursache

Der Arena-Motor (`public/mockups/battle-mode.engine.js`) kannte keinen Captain. Das C der Einsatzliste wirkte nur im Legacy-Pfad
(`captainMultiplier` 1,5 in `lib/lineups/legacy-score-engine.ts`); jede arena-gebuchte Disziplin (in Battle-Spielständen alle zwanzig) ersetzt das
Legacy-Ergebnis durch das Motor-Ergebnis (`arenaOverride`, `legacy-matchday-resolve-engine.ts`). Der Aufstellungs-Adapter reichte nur
`{d, slot, form, intensitaet}` durch.

## Regel

- Der Captain bekommt im Formkanal seines Aufstellungseintrags einen **Zuschlag = Faktor × Disziplin-Eignung** (`kapitaenZuschlag`,
  `lib/resolve/kapitaen-regel.ts`; Einbau in `arena-aufstellung-adapter.ts`). Der Motor behandelt ihn wie Formpunkte auf die Attribute der Rolle.
- **Stempel-Regel:** `seasonState.kapitaenRegel = { seasonId, regel: "an" | "aus" }`. Neues Spiel ab Saison 1 „an“, bestehender Spielstand
  „aus“ bis zum nächsten Saisonwechsel (Lade-Migration `stempleKapitaenNachLaden`, Saisonwechsel `kapitaenRegelFuerNeueSaison` in
  `preseason-workflow-service.ts`). Abfrage nur über `kapitaenArenaAktiv(gameState)`.
- **Rückweg:** `OLY_KAPITAEN_ARENA=aus` (neue Saisons „aus“), Notbremse `OLY_KAPITAEN_ARENA=aus-sofort` (wirkt auch mitten in der Saison). Nur Server
  (compose + `.env`).
- **Gezeigt = gebucht:** Vorstellungs-Tafel (`ArenaVorraum`, Chip „C +x“, Zelle `captainZuschlag`) und Einsatzliste (Marke „C +x“ am Platz) lesen
  dieselbe Funktion wie der Adapter. Die Vorlauf-Eingabe (`arena-eingabe-hash.ts`) enthält die Aufstellung samt `form`, ein Captain-Wechsel
  erzeugt also einen neuen Vorlauf.

## Kalibrierung: Beitrag ≈ ×1,5, nicht stärker

Ziel: Der Beitrag des Captains soll etwa das 1,5-fache betragen wie ohne Captain (Legacy: Score × 1,5).

Messwerkzeug `scripts/miss-kapitaen-arena.mjs` (Node-Motor, ohne Chromium): `disziplinProbe(d, { kapitaenFaktor })` gibt dem eignungsbesten Spieler
von SQUAD den Zuschlag Faktor × Eignung (Sondenhaken in der Engine, ohne die Option bit-identisch). Je Spiel derselbe Seed mit und ohne Zuschlag,
über die fünf echten Paarungen der Kaderfamilie (`kaderfamilie-live-save.json`), 10 Spiele je Paarung = 50 Spiele je Disziplin und Faktor.
Beitrag = `wert` des Captains im Teilnehmerfeld (bei Zeitdisziplinen Spurt/Climbing/Staffel ist `wert` die Zeit: Ziel dort ×0,667).

Messung mit Faktor 0 / 0,15 / 0,3 (Beitrag mit ÷ ohne):

| Disziplin | 0,15 | 0,3 | gewählter Faktor | Beitrag mit ÷ ohne bei gewähltem Faktor |
|---|---:|---:|---:|---:|
| basketball | 1,35 | 1,55 | 0,28 | 1,50 |
| football | 1,47 | 1,81 | 0,16 | 1,51 |
| breaking | 1,25 | 1,50 | 0,30 | 1,50 |
| i-spy | 1,25 | 1,40 | 0,35 | 1,47 |
| fechten | 1,20 | 1,38 | 0,35 | 1,44 |
| takeshis-castle | 1,21 | 1,34 | 0,35 | 1,38 |
| tdm | 1,16 | 1,30 | 0,35 | 1,35 |
| spurt (Zeit) | 0,73 | 0,49 | 0,19 | 0,65 (≈ ×1,53 schneller) |
| climbing (Zeit) | 0,68 | 0,46 | 0,16 | 0,71 (≈ ×1,40 schneller) |
| eiskunstlauf | 1,16 | 1,25 | 0,30 | 1,25 |
| tennis | 1,18 | 1,31 | 0,30 | 1,31 |
| speed-schach | 1,18 | 1,30 | 0,30 | 1,30 |
| wettessen | 1,14 | 1,25 | 0,30 | 1,25 |
| gewichtheben | 1,15 | 1,24 | 0,30 | 1,24 |
| hockey | 1,15 | 1,16 | 0,30 | 1,16 |
| showcase | 1,09 | 1,14 | 0,30 | 1,14 |
| mini-dm | 1,09 | 1,16 | 0,30 | 1,16 |
| battlefield | 1,13 | 1,19 | 0,30 | 1,19 |
| time-trial (Zeit) | 1,07 | 1,08 | 0,30 | 1,08 |
| staffel (Zeit) | 0,92 | 0,86 | 0,30 | 0,86 |

Der Faktor je Disziplin steht in `data/generated/kapitaen-arena-faktoren.json` (`standard` 0,3, `jeDisziplin` für die ersten neun Zeilen). Wo der
Motor schon bei kleinem Zuschlag sättigt (Attribute klemmen bei 99, Teamwirkung dominiert), bringt ein größerer Zuschlag nichts mehr; dort bleibt
der Faktor bei 0,3 und der Captain erreicht weniger als ×1,5, **nie mehr**. Die Zeilen mit ×1,1 bis ×1,3 sind Disziplinen, in denen der
Einzelbeitrag im Motor kaum steigen kann; ein stärkerer Zuschlag würde dort nur eine große Zahl anzeigen.

**rho je Spiel** (Spearman Eignung gegen Wert über alle Teilnehmer, Mittel über die 50 Spiele) mit Captain gegenüber ohne, beim gewählten Faktor:
in allen zwanzig Disziplinen gleich oder besser (größte Abweichung nach unten: spurt 0,895 → 0,894), z. B. basketball 0,817 → 0,823, football 0,838 → 0,858,
speed-schach 0,921 → 0,927, tdm 0,906 → 0,913, hockey 0,737 → 0,758. Die Mindestschranke 0,75 wird durch den Captain nicht unterschritten; wo eine Zahl
darunter liegt (hockey 0,737, mini-dm 0,21 und battlefield 0,56 im Duell-Probenpfad der Kaderfamilie), liegt sie schon ohne Captain dort.

Nicht gemessen: die Vierer-Pods (Mini-DM-FFA, Battlefield-Pod, Bahn-Pod) mit ihren eigenen Sonden; sie lesen denselben Formkanal
(`FORM_POD`/`formEchtVon`), der Zuschlag kommt dort an, die Stärke ist aber nur über die Duellproben der gleichen Chassis (mini-dm, battlefield,
staffel) abgeschätzt.

## Fingerabdruck

Unverändert: GESAMT `fe1dc086d68d` (75 Einträge), CLIMBING-STANDARD `164b3d846334`, BATTLEFIELD-ORTE3 `6413fbdc4641`. Die Messläufe haben keinen
Captain, der Sondenhaken in `disziplinProbe` greift nur mit `kapitaenFaktor`.
