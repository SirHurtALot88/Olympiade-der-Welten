# Ein Verhandlungsfenster überall, mit Informationen und echter Laufzeit-Forderung (28.11.)

**Auftrag (Chris, 28.11.):**

- „bitte darauf achten dass ÜBERALL dann auch die gleichen vertragsverlängerung + vertragsangebot fenster genutzt werden -> das
  verlängern ist noch alt“
- „bei verlängerungen muss klar werden, wie die performance der spieler in der season bzw vergangenen seasons war … ABSOLUT keine
  informationen“
- „bei verlängerungen ist es zu einfach wenn der spieler 2 seasons unbedingt will … ne ich will mindestens 2 seasons oder raus … dann
  muss man schon einiges mehr bieten oder ihn zum aktuellen VK gehen lassen“

Dazu zwei Befunde im neuen Fenster: der Rohtext „Verhandlungs-Hinweis (noch ohne Übersetzung)“ und eine abgeschnittene Liste.

**Kurz:**

1. Es gibt nur noch EIN Verhandlungsfenster: den Verhandlungstisch des Transfermarkts (`app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx`).
   Jeder Verlängerungs-Einstieg öffnet ihn; der alte Dialog `ContractRenewalNegotiationModal` ist gelöscht (Code, 426 Zeilen CSS, Zustand,
   Vorschau-Funktionen der Shell).
2. Der Tisch hat eine vierte Spalte **Leistung**: PP je Saison (laufende und bis zu drei Vorsaisons), Einsätze, Schnitt, Rang in Liga und
   Kader, beste Disziplinen, OVR-Verlauf, Form, Moral (Gesicht), Verletzungen, Rang im Kader (beste 6). In der Geld-Spalte der Verlängerung:
   Marktwert, Abgang zum Verkaufswert (VK) und die Vertragswert-Einschätzung des Angebots.
3. Die Wunschlaufzeit ist eine **Forderung** mit Mindest- und Höchstlaufzeit: eine Saison darunter kostet 15–25 % Aufschlag, jede Saison
   darüber 4–8 %, mehr als eine Saison darunter lehnt er ab („will mindestens X Saisons oder geht“) — dann bietet das Fenster „X Saisons
   anbieten“ oder „Zum VK ziehen lassen“. KI und Mensch rechnen mit derselben Funktion. Stempel `wirtschaftsRegeln.laufzeitForderung`.
4. Jeder Hinweis-Code ist übersetzt; jede Spalte scrollt im Notfall selbst statt abzuschneiden.

---

## 1. Einstiege vorher / nachher

| Einstieg | Vorher | Nachher |
|---|---|---|
| Teams → Kader („Verlängern“, `FoundationTeamsNewLook`) | `openContractRenewalNegotiation` → alter Dialog | `openContractRenewalNegotiation` → Verhandlungstisch (Body-Ebene) |
| Teams → Verträge inkl. Auslauf-Center (`FoundationTeamsDetailPanel`, drei Knöpfe) | alter Dialog | Verhandlungstisch |
| Spieler-Drawer / Kurzprofil (`SpielerKurzprofilHost` → `baueVertragsAktionen`) | alter Dialog | Verhandlungstisch |
| Spielerseite, Reiter Vertrag (`SpielerprofilSeite`, `openRenewal`) | alter Dialog | Verhandlungstisch |
| Saisonfinale „Verträge“ (`FoundationSeasonFinalePanel` → `vertragVerlaengern`) | alter Dialog | Verhandlungstisch |
| Nachhol-Karte Vertragsentscheidung (`VertragsentscheidungNachholen`) | alter Dialog | Verhandlungstisch |
| Transfermarkt, Reiter „Verträge“ (`KaderAnsichten` → `onVerlaengern`) | Verhandlungstisch | Verhandlungstisch (unverändert, jetzt mit „Zum VK ziehen lassen“) |
| Transfermarkt-Kauf, Vergleich → Verhandeln | Verhandlungstisch | Verhandlungstisch (mit Leistungsspalte im Nebel) |
| Postfach / Ereignisse (Vertragsmeldungen) | Sprung in Teams → Verträge | unverändert Sprung, Verlängern dort = Verhandlungstisch |
| Finanzseite | nur Legende („Vertrag verlängern: GEHALT“), kein Knopf | unverändert |
| Freigeben (Saisonfinale, Nachhol-Karte) | `runContractRenewalAction("release")` | unverändert; der Weg kennt nur noch `release` |

Technik: `openContractRenewalNegotiation` (`lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx`) prüft nur noch Lese-Modus und
Steuerbarkeit des Teams (Mehrspieler: `canManageTeamId`) und setzt den Spieler; `FoundationShellRouterBody` legt dafür
`VerlaengerungsTischHost` (dynamisch geladen) → `VerhandlungsTisch modus="verl"`. Vorschau und Abschluss holt der Tisch selbst über
`/api/contracts/renewal` hinter `authorizeServerRoomWrite`; Phasen- und Raumsperren kommen als Blocker im Fenster zurück. Nach dem Abschluss:
Spielstand neu laden, Quittung mit der **unterschriebenen** Laufzeit und dem Gehalt aus dem Vertragsereignis des Servers (die Lehre aus „sie
hat angenommen aber man sieht es nicht“ bleibt), im Saisonende-Fenster die Saisonwechsel-Vorschau neu.

Übernommen aus dem alten Dialog (die Lehren seiner Tests gelten jetzt am Tisch): Laufzeiten über dem Moral-Limit gesperrt mit Tooltip „nicht
unterschreibbar“, „sein Wunsch“ nie auf einer gesperrten Laufzeit, der Abschluss-Knopf nennt die Laufzeit („3 Saisons unterschreiben“),
der Abschluss nutzt den Token der zuletzt gezeigten Vorschau, Ladezustand im `finally`, Verlängerung mitten in der Saison (ab Spieltag,
Gehalt groß je Saison und klein je Spieltag).

## 2. Informationen im Fenster (gezeigt = gebucht)

Rechenstelle `lib/contracts/verhandlungs-info.ts` (`baueVerhandlungsInfo`), vom Server in die Vorschau gelegt (`verhandlungsInfo` bei
`/api/contracts/renewal` und `/api/transfermarkt/buy`):

| Feld | Quelle |
|---|---|
| PP gesamt, Einsätze, Ø, beste Disziplinen der laufenden Saison | Punkte-Ledger `buildSeasonPointsLedger` (dieselben PP wie Bestenliste und Spielerprofil) |
| Rang nach PP in Liga und Kader | dieselben Summen, `buildSharedRankMap`, Liga = Liga des Teams |
| Vorsaisons (bis zu 3) | Saison-Schnappschüsse (`schnappschuesseFuerSpielerhistorie`, `resolveSnapshotPlayerPerformanceRow`) |
| OVR je Saison, Entwicklung | `ovrNormalized` der Bewertung (`buildPlayerRatingContractMap`, dieselbe Skala wie die Schnappschüsse) |
| Form, Moral | `baueFormMoralAnzeige`; Moral als Gesicht in Farbe plus Zahl (`BcMoralGesicht`) |
| Verletzungen | Verfügbarkeit (`injuryStatus`, „nicht einsetzbar bis Spieltag …“), Verletzungshistorie (Saison / gesamt) |
| Unter den besten 6 in X von 20 Disziplinen, OVR-Rang im Kader | `berechneSpielerRaenge` (Kaderstärke über die besten 6) |
| Marktwert, Abgang zum VK | `resolvePlayerEconomyContract`, `buildContractExitValue` (dieselbe Zahl, die am Vertragsende gebucht wird) |
| Vertragswert dieses Angebots | W nach Jahresplan gegen Abgang − Ersatzkosten (`vertragswert`, `ersatzKosten`, wie die KI-Verlängerung), nur mit Stempel `vertragsPlan` |
| Gehalt alt → Forderung | bestehend: „Heutiges Gehalt“ und „Forderung“ (groß je Saison, klein je Spieltag) |

**Scouting-Nebel** (Kauf fremder Spieler, `nebelStufeFuer`, auf dem Server vergröbert): PP, Einsätze, Ränge und Verletzungen sind öffentlich
(Bestenliste, Spielbericht); OVR in festen Stufen (unbekannt 10er, beobachtet 5er, gescoutet exakt); Form und Moral erst gescoutet;
„In deinem Kader“ (beste 6) erst ab „beobachtet“. Der eigene Kader ist immer gescoutet. Die Saisontabelle ist sortierbar, Rang 1 ist der beste.

Laufzeit der Rechnung: 35–80 ms je Vorschau am Live-Abbild (D-P, 11 Spieler).

## 3. Übersetzung und abgeschnittene Liste

- **Rohtext**: der Tisch zeigte `summary.warnings` der Verlängerung; darin standen Codes, die nur der alte Dialog übersetzte
  (`confirm_required_before_contract_write` bei jeder Vorschau, `renewal_only_allowed_at_contract_end`, `in_season_renewal_*`,
  `morale_contract_length_limited`, …) und deutsche Sätze des Wunschprofils („Volatile Persoenlichkeit …“), die als „unbekannter Code“
  durchfielen. Gemessen am Live-Abbild (300 Spieler × 3 Laufzeiten): 9 Codes/Sätze ohne Übersetzung. Jetzt: alle Codes stehen in
  `NEGOTIATION_SIGNAL_LABELS`, `phase_blocked:…` wird ein Satz, deutsche Sätze gehen unverändert durch (die drei Wunschprofil-Sätze haben
  Umlaute bekommen), reine Ablauf-Codes erscheinen gar nicht. Blocker laufen über dieselbe Funktion (`hinweisText`). Nachmessung: 0.
- **Abgeschnitten**: die Spalten des Tischs hatten `overflow: hidden` über das Fenster; mit Werbeklausel und Kaderrängen lief die Geld-Spalte
  unten aus dem Fenster. Jetzt scrollt jede Spalte im Notfall selbst (dünne Leiste), das Fenster ist 116 statt 104 Einheiten breit
  (vier Spalten), und die Kaderränge erscheinen nur noch beim Kauf (bei der Verlängerung ändert sich kein Rang — dort steht die Leistung).

## 4. Laufzeit-Forderung (Entscheidung des PM, Teil z)

`lib/contracts/laufzeit-forderung.ts` (rein), `lib/contracts/laufzeit-forderung-spielstand.ts` (Spielstand).

**Fenster.** Aus dem bestehenden Wunschprofil (`buildPlayerContractPreference`: kurz 1–2, mittel 2–4, lang 3–5, Ideallaufzeit) und der
**Festigkeit** = 0,6 × Marktwert-Perzentil unter allen Spielern mit Vertrag + 0,4 × Leistung im Marktwert-Bracket (`saleFactor` 0,8 → 0,
1,4 → 1):

| Festigkeit | Haltung | Mindest | Höchst |
|---|---|---|---|
| < 0,35 | flexibel | Wunschprofil − 1 | Wunschprofil + 1 |
| 0,35 bis < 0,70 | normal | Wunschprofil | Wunschprofil |
| ≥ 0,70 | fest (wertvoll und gut) | ≥ Wunsch − 1 | ≤ Wunsch + 1 |

**Forderung.** Aufschlag auf die Gehaltsforderung, nach allen bisherigen Faktoren (außerhalb der Klammer 0,5–1,45, damit er auch bei
ohnehin hoher Forderung voll greift):

| Angebot | Wirkung |
|---|---|
| im Fenster | kein Aufschlag — der Rabatt nach Wunschlaufzeit bleibt allein und unverändert |
| eine Saison unter Mindest | +15 % + 10 % × Festigkeit (15–25 %), Hinweis „kostet Aufschlag“ |
| je Saison über Höchst | +4 % + 4 % × Festigkeit (4–8 % je Saison) |
| zwei und mehr unter Mindest | Absage `reject_not_about_money` (kein Betrag rettet das), Chancen 0 / 0 / 100, Bedingung = Mindestlaufzeit |

Begründung der Größe: der alte Mismatch-Aufschlag des Wunschprofils war 6–7,5 % und ließ sich mit dem Geldregler überbieten; 15–25 % liegt
über dem Spielraum des Reglers (Absage ~0,85, Zusage ~1,0 der Forderung) — „einiges mehr bieten“. Der bestehende Laufzeitrabatt macht
kurze Verträge je Saison ohnehin teurer, der Aufschlag kommt obendrauf: am Live-Abbild kostet bei Calista (Fenster 2–4) eine Saison 9,32 C
statt 6,84 C für zwei (+36 %, davon 19,5 % Laufzeit-Forderung). Überlänge kostet weniger, weil mehr Sicherheit dem Spieler auch etwas bringt.

**Im Fenster** stehen die Grenzen an den Laufzeit-Knöpfen („nein“, „+20 %“), darunter ein Satz („Will mindestens 3 Saisons oder geht.“ /
„Besteht auf seiner Länge.“). Lehnt er ab: Antwort „Absage: zu kurz“ mit den Knöpfen **„3 Saisons anbieten“** und — bei der Verlängerung —
**„Zum VK ziehen lassen · x C“**: ist der Vertrag schon ausgelaufen (Saisonende-Fenster), gibt er ihn über den bestehenden Freigabe-Weg zum
Verkaufswert frei; läuft er noch, endet er zum Saisonende von selbst (Verkauf am Vertragsende zum VK), das Fenster schließt. Ein Laufzeit-Nein
ist kein Vertrauensbruch (es wird kein „schlechte Erfahrung“-Gedächtnis geschrieben).

**KI = Mensch.** Dieselbe Funktion an allen Stellen, an denen ein Vertrag entsteht:

| Stelle | Wirkung |
|---|---|
| Verhandlungsvorschau (`buildContractNegotiationPreview`, Feld `laufzeitFenster`) | Forderung und Verdikt für Kauf und Verlängerung, Mensch und KI |
| KI-Verlängerung (`buildPreviewRow`) | W wählt nur annehmbare Laufzeiten (`annehmbareLaufzeiten`), Gehalt mit Aufschlag; ohne Vertragsplan wird die alte Empfehlung auf die nächste annehmbare gehoben; lehnt er die mögliche Laufzeit ab (Moral, Kasse), geht er (`laufzeit_forderung_release`) |
| Vertragswert W (`angebotsGehaltFuer`, `laufenderVertragswert`) | Jahresgehalt je Laufzeit × `laufzeitForderungsFaktor` |
| KI-Kaufempfehlung (`recommendContractOfferForPlayer`, alle 6 Aufrufer) | W-Weg: nur annehmbare Laufzeiten, Gehalt mit Aufschlag (Kassengrenze darf bis Mindest − 1 überschritten werden, sonst bekäme sie ihn nie); alter Weg und Saison 1: nächste annehmbare Laufzeit |
| KI-Schnellkauf (`transfermarkt-local-service`, Fast-Batch) | Gehaltsfaktor × `laufzeitForderungsFaktor` |
| Draft-Festkonditionen (1 Jahr fest) | **ausgenommen** (Chris 21.11.: „im Draft wird immer 1 Jahr gepickt“) |

**Stempel.** `seasonState.wirtschaftsRegeln.laufzeitForderung` (`lib/resolve/wirtschafts-regeln.ts`, Abfrage `laufzeitForderungAktiv`):
neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (Altstempel ohne Feld = alt). Rückweg `OLY_LAUFZEIT_FORDERUNG=aus`
(neue Saisons), Notbremse `OLY_LAUFZEIT_FORDERUNG=aus-sofort` (auch gestempelte Saisons). Bestehende Verträge bleiben unverändert.

## 5. Messung

Wegwerf-SQLite, 32 KI-Teams von Anfang an, Basis mit `scripts/miss-teamfinanzen-saison.ts --stop-after spieltage` (Draft + 20 Spieltage
Saison 1), dann zwei Kopien mit `scripts/miss-laufzeit-forderung.ts`: „aus“ (`OLY_LAUFZEIT_FORDERUNG=aus`, Stempel alt) und „an“ (Saison 1
gestempelt wie ein neues Spiel). Weg wie im Spiel: Saisonabschluss → Saisonende-Kette (KI-Verlängerungen, Abgänge) → Saisonwechsel →
KI-Lauf im Transferfenster. Eine Saat (Basis `new-game-1795879135983-4u799b`).

| S1 → S2 | aus | **an** |
|---|---:|---:|
| Verlängerungen n / Laufzeit 1/2/3/4/5 % / Ø | 273 / 18,7 · 37,0 · 11,0 · 17,2 · 16,1 / 2,75 | 272 / 17,6 · 36,8 · 11,0 · 18,0 · 16,5 / 2,79 |
| Käufe im Fenster n / Laufzeit 1/2/3/4/5 % / Ø | 105 / 22,9 · 19,0 · 36,2 · 15,2 · 6,7 / 2,64 | 105 / 22,9 · 19,0 · 36,2 · 14,3 · 7,6 / 2,65 |
| Neue Verträge außerhalb des Fensters (nach der neuen Regel gemessen): Verl. unter / Kauf unter / Kauf über / **Kauf abgelehnt** | 8 / 5 / 9 / **3** | 5 / 5 / 9 / **0** |
| Abgänge (Verkauf geplant / Vertragswert / Moral / **Laufzeit-Forderung**) | 69 / 22 / 7 / – | 69 / 23 / 7 / **0** |
| Gehaltssumme Liga Ende S1 → nach dem Fenster | 1906,3 → 1878,2 | 1906,3 → **1892,0** |
| Gehalt der Verlängerungen (alt → neu) | 1503,8 → 1320,3 | 1498,9 → 1315,9 |
| Gehalt der Käufe | 557,3 | 575,5 |
| Kader-Minimum nach dem Fenster | 8 | 8 |

**Gehaltssumme: +0,74 % gegen „aus“** (1892,0 gegen 1878,2) — innerhalb ±3 %, keine Inflation. Die KI bietet kaum Laufzeiten außerhalb
des Fensters an, weil der Vertragswert ohnehin beim Wunschpaar des Spielers startet (Bau 25.11.); die Regel räumt die Ausreißer weg (3
abgelehnte Käufe → 0, 8 Verlängerungen unter Mindest → 5) und lässt die Laufzeitverteilung praktisch unverändert. Ablehnungen der KI: 0 — sie
fragt dieselbe Funktion und bietet nur, was er unterschreibt.

**Was die Regel für den Menschen bedeutet** (alle 378 Spieler mit Vertrag nach dem Fenster, Stand „an“):

| | |
|---|---|
| Haltung flexibel / normal / fest | 36 % / 58 % / 6 % |
| Mindestlaufzeit 1 / 2 / 3 / 4 | 41 % / 37 % / 20 % / 2 % |
| lehnt ab bei 1 / 2 / 3 / 4 / 5 Saisons | 21,7 % / 1,6 % / 0 / 0 / 0 |
| Aufschlag bei 1 / 2 / 3 / 4 / 5 Saisons | 37 % / 20 % / 19 % / 26 % / 49 % |

Jeder fünfte Spieler geht lieber, als nur ein Jahr zu unterschreiben; „mal eben ein Jahr verlängern“ kostet bei weiteren 37 % einen Aufschlag.

## 6. Abgleich mit dem Mockup und Aufnahmen

Vorlage: `public/mockups/transfermarkt-modern-18-11.html` (Demo „Verlängerung“). Aufnahmen der echten App (Dev-Server mit Auto-Export aus,
Kopie des Live-Abbilds `/tmp/abb/0e.sqlite`, Team D-P, laufende Saison 2 mit Stempel `laufzeitForderung: neu`;
`scripts/screenshot-verhandlungsfenster.ts`, unter `flock /tmp/oly-aufnahme.lock`), je 1920×1080 und 2560×1440 unter
`docs/design/verhandlungsfenster-28-11/`:

| Bild | Inhalt |
|---|---|
| `mockup-verl-*.png` | Mockup, Verlängerung |
| `verl-spielerprofil-*.png` | Verlängern von der Spielerseite (früher alter Dialog) |
| `verl-absage-*.png` | eine Saison unter seiner Mindestlaufzeit verhandelt: „Absage: zu kurz“, „X Saisons anbieten“, „Zum VK ziehen lassen“ |
| `verl-teams-*.png` | Verlängern aus Teams → Kader |
| `verl-transfermarkt-*.png` | Transfermarkt → Verträge (derselbe Tisch) |
| `verl-teams-*.png` | Teams → Kader → Kurzprofil (Drawer) → „Verlängern“ |

**Selbst angesehen** (alle zehn Bilder). Gemessen in jeder Aufnahme: kein Seitenscroll durch das Fenster (Fenster ist ein festes Overlay;
die Teams-Seite darunter scrollt wie bisher selbst, `scrollHeight` 2318 / 2343), kein Spalten-Überlauf (`scrollHeight − clientHeight` = 0
in allen vier Spalten), kein „noch ohne Übersetzung“ im Text. Korrekturschleife: (1) die Abschnittsköpfe standen kursiv in der
Überschriften-Schrift — jetzt Barlow, aufrecht, gesperrt wie im Mockup (Schriftregel: Labels in `--zahl`); (2) Laufzeit- und Form-Knöpfe
waren in der vierspaltigen Fassung gequetscht („sein Wunsch“ lief aus dem Knopf) — jetzt untereinander; (3) der Teams-Einstieg läuft über
das Kurzprofil (ein Klick in der Kaderliste öffnet zuerst den Drawer), dessen „Verlängern“ öffnet den Tisch.

**Keine Kauf-Aufnahme:** im Live-Abbild läuft Spieltag 2, das Transferfenster ist zu („Kauf zu“), der Kauf-Knopf gesperrt. Die
Leistungsspalte beim Kauf ist dieselbe Komponente (`LeistungsSpalte`), der Nebel wird auf dem Server gesetzt und in
`lib/contracts/verhandlungs-info.ts` geprüft; eine Aufnahme folgt beim nächsten offenen Fenster.

## 7. Tests und Prüfungen

- `tests/laufzeit-forderung.test.ts` (neu): Fenster je Festigkeit; Aufschlag 15–25 % / 4–8 %; Absage ab zwei Saisons darunter, auch mit
  doppeltem Geld; Forderung in der Verhandlung um genau den Aufschlag höher, im Fenster unverändert; KI = Mensch (Vertragswert-Gehalt trägt
  denselben Faktor wie die Verhandlung; die KI-Kaufempfehlung bietet nie eine abgelehnte Laufzeit, auch in Saison 1 und bei enger Kasse);
  Stempel, Rückweg `aus`, Altstempel = alt, Notbremse `aus-sofort`.
- `tests/verhandlungsfenster-ueberall.test.ts` (neu): alter Dialog gelöscht und nirgends referenziert (Code und CSS); Shell legt den
  `VerlaengerungsTischHost`; alle Einstiege laufen über `openContractRenewalNegotiation`; außer dem Tisch schreibt kein Client eine
  Verlängerung an `/api/contracts/renewal`; jeder Code des Verlängerungswegs ist übersetzt (37 Codes), deutsche Sätze gehen durch,
  Phasensperre wird ein Satz.
- Umgestellt auf den Tisch (die Zusagen des alten Dialogs gelten jetzt dort): `verlaengern-verhandelt-wie-der-kauf`,
  `verlaengerung-haengt-nicht`, `verlaengerung-laufzeit-sichtbar`, `verlaengerung-schreibt-echte-laufzeit`, `teams-liste-vertraege-velo-look`.
- `npx tsc --noEmit -p tsconfig.next.json` fehlerfrei; eslint auf den geänderten Dateien ohne Fehler; `scripts/lint-client-bundle-boundaries.ts`
  „Client bundle boundaries OK“ (kein `node:`-Import im Client-Bundle; der Tisch importiert die Info nur als Typ, die Laufzeit-Regel ist rein).
- Wertungs-Fingerabdruck (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`): **GESAMT `fe1dc086d68d`**
  unverändert, alle Nebensummen unverändert (die Arena ist nicht berührt).
- Lauf über alle betroffenen Testdateien (235 Dateien, 2385 Tests, alle, die einen der geänderten Module lesen): grün bis auf
  `arena-node-runner-paritaet` (23 Fälle): in dieser Umgebung fehlt die Chromium-Version, gegen die Playwright gebaut ist
  (`/opt/pw-browsers/chromium-1223` nicht vorhanden) — unabhängig von diesem Bau, die Arena ist nicht berührt und der Fingerabdruck gleich.

## 8. Drin / angepasst / fehlt

Abgleich mit dem Mockup `transfermarkt-modern-18-11.html`, Demo „Verlängerung“ (`mockup-verl-*` gegen `verl-*`):

| Mockup-Feature | Stand | Warum |
|---|---|---|
| Kopf „Vertragsverlängerung“ + Name, Schritte 1 Verhandeln / 2 Unterschreiben, Schließen | drin | |
| Figur auf Kulisse mit Klasse · Rasse | drin | |
| Großer OVR + Potenzial auf der Figur | angepasst | OVR steht je Saison in der Leistungstabelle mit Entwicklung; Potenzial ist eine verdeckte Größe (Nebel), die Erwartung steht unter „Erwartung“ |
| Form und Moral (Gesicht) | drin | in der Leistungsspalte unter „Zustand“, Moral als Gesicht + Zahl + Wort |
| „Was er will“: Forderung, Gehalt heute | drin | Forderung und heutiges Gehalt, groß je Saison, klein je Spieltag |
| „Warum er so reagiert“ | drin | jetzt ohne Rohtext |
| Erwartete PP je Einsatz (Disziplin) | angepasst | gebuchte PP je Saison, Ø je Einsatz und beste Disziplinen (gezeigt = gebucht statt Erwartung) |
| Angebot groß je Spieltag | angepasst | Gehaltsregel (Chris 18.11.): groß je Saison, klein je Spieltag |
| Regler 70–125 % der Forderung | drin | |
| Laufzeit mit „sein Wunsch“ | drin, erweitert | 1–5 (Mockup 1–4); Grenzen der Laufzeit-Forderung („nein“, „+20 %“), Moral-Sperre |
| Vertragsform mit Wunsch | drin | |
| Gehalt je Saison der Laufzeit (Säulen) | drin | dazu „Ausstieg kostet“ (25.11.) |
| Verhandlungschancen | drin | |
| „Forderung übernehmen“ | fehlt | gab es am Tisch schon vorher nicht; der Regler startet auf der Forderung, „Einschlagen“ übernimmt ein Gegenangebot |
| „Ohne Verlängerung … wird Free Agent“ | angepasst | „Abgang zum VK“ mit Betrag (Chris 22.11.: Vertragsende ist ein Verkauf) und „Zum VK ziehen lassen“ |
| Gehalt je Spieltag, Budget | drin | Gehalt des Teams je Saison und je Spieltag, Vorstands-Sperre als Blocker |
| Kassensturz am Fensterschluss, Apron-Leiste | fehlt | keine Datenquelle im Verlängerungsweg; Gehaltsbudget des Vorstands sperrt hart und steht als Satz da |
| Kaderstärke: Rang, wenn er geht | angepasst | „Unter den besten 6 in X von 20 Disziplinen“ und OVR-Rang im Kader (dieselbe Größe der Kaderstärke, ohne Spoiler der Ligaränge) |
| Leistungstabelle je Saison | neu (nicht im Mockup) | Chris' Auftrag „ABSOLUT keine informationen“ |
| Vertragswert-Einschätzung | neu | aus dem Vertragswert-Bau 25.11. |

**Offen:** eine zweite Saat für die Messung; die Kauf-Aufnahme bei offenem Transferfenster; die Festigkeit ist bewusst streng gewählt
(nur 6 % „fest“) — soll mehr Spielern ihre Länge wichtig sein, sinkt `FEST_AB` (0,70) in `lib/contracts/laufzeit-forderung.ts`.
