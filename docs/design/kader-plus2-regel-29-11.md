# Kadergröße +2 und +40 C Startkasse als Spielregel (29.11.)

Entscheidung Chris, 29.11., wörtlich: „ok dann mach +2 und +40 mio zum standard für alle teams das passt dann“. Ein Ausgleich des
laufenden Fehlbetrags (ca. 12 C je Team und Saison) ist **nicht** gewünscht. Grundlage ist die zweite Messung
`docs/design/kadergroesse-messung2-29-11.md`: +2 mit +40 C gewinnt (Kader Ø 13,6, keine Teams auf Minimum, große Spieltage 95 bis 97 %
voll besetzt, Verletzungen −1/3, rho je Spiel unverändert).

## 1. Die Regel „plus2“

| Größe | alt | plus2 |
|---|---:|---:|
| Pflichtkader (Minimum, nie gesperrt) | 8 | **10** |
| Team-Opt (Team-Matrix `data/source/team-identities.json`) | Opt | **Opt + 2** |
| Team-Minimum der Identität | Min | **Min + 2** |
| Maximum der Kadergröße | 14 | **16** |
| Liga-Draft: Runden / Picks je Team / Mindestkader | 16 / 14 / 8 | **18 / 16 / 10** |
| Startkasse je Team (nur `cash`, nicht `budget`) | 0 | **+40 C** |
| Auffüll-Regel | Kaderplan zielt auf Opt, Rahmen deckelt | der Vorstand gibt die Plätze bis zum neuen Opt frei, **nur aus Kasse über der Notrücklage**, Gehalt zum Platzpreis |

Unverändert: Rücklage nach Finanzwert, Vorstands-Quote über Opt, Gebäude und Verlängerungen, die GM-Senkung des Opt (höchstens −2).
**„Verkaufen ist immer erlaubt“** bleibt: die Regel verschiebt nur Minimum, Optimum und Maximum der Kaufplanung und die Sperre für
Käufe, es gibt keine Größenbremse auf Verkäufe. Mensch und KI rechnen gleich (`kaufRahmen`: Planer und harte Sperre lesen dieselbe Zahl).

## 2. Der Stempel

`seasonState.kaderRegel = { seasonId, version: "alt" | "plus2" | "plus4", startkasseGebucht? }` (`lib/resolve/kader-regel.ts`).
`plus4` gibt es nur für Messungen. Abfrage **nur** über `kaderRegelFuer(gameState)`, `kaderPlusFuer(gameState)` bzw. `pflichtKaderFuer(gameState)`;
keine Rechenstelle liest eine Prozess-Variable. Nur Battle-Spielstände (ein Manager-Spielstand bekommt nie einen Stempel).

| Fall | Wirkung |
|---|---|
| neues Spiel | Stempel `plus2` ab Saison 1 (`new-game-setup-service.ts`); die +40 C stecken im Aufschlag der Startbudget-Staffel (`startbudgetStaffel.kaderStartkasse`), `team.budget` bleibt die Basis; Identitäten werden vor dem ersten Draft verschoben |
| laufender Spielstand | rechnet die begonnene Saison **alt** zu Ende (Lade-Migration `stempleKaderRegel` schreibt „alt“, wenn der Stempel fehlt); zum Saisonwechsel (`preseason-workflow-service.ts`) gilt `plus2`, jedes Team bekommt **einmalig +40 C** in die Kasse (`bucheKaderRegelZumSaisonwechsel`), gespeicherte Strategieziele (`rosterMin/OptTarget`) rücken um dieselben 2 Plätze mit. Teams unter dem neuen Minimum kaufen im Fenster nach (Planer und Sperre kennen den Pflichtkader 10) |
| Rückweg `OLY_KADER_REGEL=alt` | neue Saisons wieder 8 / Opt / 14 ohne Zusatzkasse; gestempelte Saisons behalten ihre Regel |
| Notbremse `OLY_KADER_REGEL=aus-sofort` | jeder Rechenweg rechnet sofort „alt“ (`kaderRegelFuer` liefert „alt“, Identitäten und Teams verlieren `kaderPlus` beim nächsten Normalisieren); der Stempel bleibt stehen |
| Mess-Schalter `OLY_MESS_KADER_PLUS=0\|2\|4` | geht durch dieselbe Funktion (`kaderRegelSchalter`) und hat Vorrang vor `OLY_KADER_REGEL`; `OLY_MESS_KADER_AUFFUELLEN=0` schaltet nur das Auffüllen ab |

Der Schalter steht in `deploy/hetzner/docker-compose.yml` und `deploy/hetzner/.env.example`, **nur Server**: die Zahlen reisen im Spielstand
(Stempel, `kaderPlus` an Team und Identität), der Browser braucht die Variable nicht. Der Stempel hängt in den Ketten
`lib/persistence/save-repository.ts` und `lib/resolve/legacy-matchday-result-apply-service.ts` (je eine weitere schließende Klammer).

**Wo keine Spielstand-Abfrage möglich ist** (`deriveRosterTargets(team, identity)`, `getTeamPlayerMax`, `resolvePlannerRosterTargets` mit Team
und Identität in vielen KI-Diensten, 50+ Aufrufer): `Team.kaderPlus` und `TeamIdentity.kaderPlus` sind **abgeleitete Kopien** des Stempels. Sie
setzt `withNormalizedTeamIdentityOverrides` bei jedem Laden und Schreiben aus dem Stempel neu (und entfernt sie ohne Regel). Die Wahrheit ist
und bleibt der Stempel.

## 3. Was umgestellt wurde (gezeigt = gebucht)

| Stelle | Vorher | Jetzt |
|---|---|---|
| `lib/foundation/roster-limits.ts` | feste 8 / 14 (im Mess-Schalter prozessweit verschoben) | `deriveRosterTargets`, `getTeamPlayerMax`, `gameplayHardRosterMin`, `rosterMaxFuer` lesen `kaderPlus` von Team/Identität |
| Kader-, Team-, Team-Profil-Seite (`TeamModern`, `TeamProfil`), Transfermarkt (Kaderminimum, Kader-Max) | `deriveRosterTargets` / `rosterMinTarget` | dieselbe Funktion, jetzt mit Regel; `rosterLimit`/`rosterMinTarget`/`rosterOptTarget` schreibt `normalizeLegacyRosterTargets` aus ihr |
| `lib/finance/vorstand-budgetfreigabe.ts` | `VORSTAND_PFLICHT_KADER = 8` | `pflichtKaderFuer(gameState)`, `KaufRahmen.pflichtKader`, Auffüllen über `kaderFuelltBisOpt(gameState)` |
| Finanzseite (`FinanzenModern.tsx`), Verkaufstisch (`VerkaufsTisch.tsx`), Geld-Freigabe (`transfermarkt-geld-freigabe.ts`) | Text „Pflichtkader (8 Spieler)“, `Pflicht 8` | `pflichtKaderFuer(gameState)` bzw. `rahmen.pflichtKader` |
| KI-Kaufplanung (`ai-market-plan-apply-service.ts`, `-convergence-service.ts`, `ai-needs-picks-compare-service.ts`) | `GAMEPLAY_HARD_ROSTER_MIN`, `VORSTAND_PFLICHT_KADER` | `gameplayHardRosterMin(kaderPlusFuer(gameState))`, `rahmen.pflichtKader` |
| Organic-Squad (`weights.ts`, `draft-adapter.ts`, `types.ts`) | `ROSTER_MIN` / `ROSTER_MAX` | `rosterMinFuer(plus)` / `rosterMaxFuer(plus)`, Klammer um das Opt folgt der Regel (`OrganicIdentityInput.kaderPlus`) |
| Liga-Draft (`liga-draft-dienst.ts`, `-modell.ts`) | Konstanten 16 / 14 / 8 | `draft.regeln` aus `kaderGrenzenFuer(gameState)` (18 / 16 / 10), Maximum je Team aus der Regel |
| GM-Klammer (`team-general-managers.ts`) | 8 bis 14 | 8 + plus bis 14 + plus |
| Identitäten und Overrides (`team-identity-settings.ts`, `/api/team-settings/identity`, Shell) | Quelle unverschoben | Team-Opt/-Min der Quelle + Verschiebung; der Override-Vergleich (`buildTeamIdentityOverrideMap`) vergleicht gegen dieselbe verschobene Quelle |
| Texte (Draft-Fehler, Takt-Plan, Enzyklopädie) | „14 Spieler“, „8 Spielern“ | ohne feste Zahl bzw. „Pflichtkader (8, mit der Kader-Regel 10)“ |
| Startbudget-Staffel | Feld `messStartkasse` nur im Messlauf | Feld `kaderStartkasse`, aus der Regel des neuen Spiels |
| Messskript `scripts/miss-teamfinanzen-saison.ts` | Mess-Block verschiebt Teams, Profile und Kasse nachträglich | das Spiel trägt die Regel schon; der Block protokolliert nur noch |

`lib/foundation/kader-mess-verschiebung.ts` ist **ersetzt** (gelöscht); die Messung läuft über dieselbe Regel-Funktion, es gibt keine zweite Wahrheit.

## 4. Wertung (Arena-Engine) unberührt

Die Regel ändert nur Kadergrößen und Geld, nicht die Mechanik. `node scripts/pruefe-wertung-fingerabdruck.mjs --node` muss den GESAMT-Wert
des aktuellen main zeigen (Ergebnis in Abschnitt 6).

## 5. Tests

`tests/kader-regel.test.ts` (15 Tests): Stempel (neues Spiel, Manager-Spiel, Rückweg, Notbremse, Mess-Schalter, laufender Spielstand mit einmaliger
Buchung, zweiter Saisonwechsel, fremde Saison), Grenzen 10 / Opt + 2 / 16 und Liga-Draft 18 / 16 / 10, Startkasse +40 C nur auf der Kasse,
Auffüll-Regel (`kaderpflichtZuschlag`), `kaufRahmen.pflichtKader` gleich der Anzeige-Zahl. Der alte Mess-Test
`tests/kader-mess-verschiebung.test.ts` ist darin aufgegangen.

## 6. Kontrollmessung und Fingerabdruck

**Fingerabdruck:** `node scripts/pruefe-wertung-fingerabdruck.mjs --node` zeigt **GESAMT `14f05085891d` (93 Einträge)**, der Stand des aktuellen main. Die Wertung
ist nicht angefasst; die Schutzsummen `CLIMBING-STANDARD 164b3d846334`, `BATTLEFIELD-ORTE3 6413fbdc4641`, `BUEHNE-INHALT-ALT 35fd8a95e19f` stehen unverändert.

**Kontrollmessung (ein Saisonlauf, 32 KI-Teams ab Saison 1, Wegwerf-Kopie, Node-Runner, Regel aus dem Stempel statt aus der Variable):**
`scripts/miss-teamfinanzen-saison.ts --kader-messung --arena-modus quick-sim --seasons 1`, Laufzeit 645 s. Das neu angelegte Spiel trug
`kaderRegel: plus2` und +40 C Startkasse; das Skript meldete „Kader-Regel: plus2 (Verschiebung +2, Min 10, Max 16, Opt 11..16), Startkasse +40, bis Opt true“.

| Kennzahl | Ergebnis | Messung 2 (+2 / +40 C) |
|---|---:|---:|
| Kader nach dem Draft, Ø | **13,66** (Spanne 11 bis 16) | 13,6 |
| Teams auf dem Minimum 10 / darunter | **0 / 0** | 0 |
| Kasse nach dem Draft, Ø (min) | 60,1 C (28,1) | 59 C |
| große Spieltage voll besetzt | **96,4 %** (alle Spieltage 98,8 %) | 95 bis 97 % |
| Verletzungsfälle je Team und Saison | 3,1 | −1/3 gegen heute |
| fehlende Plätze je Team | 0,3 | |
| rho je Spiel (Liga, 640 Spiele, mit Form / ohne Form) | 0,746 / 0,770 | unverändert gegen heute |

Verteilung der Kadergrößen nach dem Draft: 11 (6 Teams), 12 (2), 13 (7), 14 (7), 15 (2), 16 (8). Drei Teams stiegen mit „AUSSTIEG nach
gescheitertem Kauf (`vorstand_transferbudget_nicht_freigegeben`)“ bei Opt − 1 aus; das ist die bekannte GM-Senkung des Opt, kein Team sitzt auf
dem Minimum. Nach der Saisonende-Kette steht der Kader-Ø bei 10,2: das ist der Verkaufsteil des Saisonwechsels (leerer Kader ist dort erlaubt, das
Fenster der nächsten Saison kauft nach), nicht Teil dieser Kontrolle.

## 7. Tests und Rest

- `npx tsc --noEmit -p tsconfig.next.json` sauber, `eslint` ohne Fehler auf den geänderten Dateien.
- Volle Suite: 1315 Dateien grün; rot waren neun Dateien, davon acht nur wegen fehlendem Chromium in dieser Umgebung (`browserType.launch: Executable
  doesn't exist`: `arena-node-runner-paritaet`, `arena-kulisse-motor`, `arena-node-chromium-mathe*`, `bahn-pod-e2e-real-chromium`,
  `mini-dm-ffa-*`, `bahn-climbing-gezeigt-gleich-gebucht`), die neunte (`liga-draft-seite.test.tsx`, Text „8 Spielern“) ist auf den neuen Text
  („Mindestkader“) umgestellt.
- Offen / Hinweis: ein laufender Server-Spielstand (heute Saison mit Stempel „alt“) bekommt die Regel mit dem nächsten Saisonwechsel; die
  Zusatzkasse von 40 C je Team wird dort einmalig gebucht. Die Ausgleichs-Frage (Fehlbetrag 12 C je Team und Saison) ist nach Chris' Entscheidung
  kein Auftrag.
