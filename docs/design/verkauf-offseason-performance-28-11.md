# Verkaufen nach dem Saisonabschluss und Verkaufs-Performance (Auftrag 0c, 28.11.)

Chris: „nach der season kann ich nach dem abschluss in der teams ansicht oder über den drawer keine spieler verkaufen … hohe prio“ und „verkäufe sind auch recht langsam“.

## 1. Wo die Sperre saß

Es gab genau **eine** Regel, die alle Wege fragen — Route, Teams-Ansicht (Kader-Tabelle), Spieler-Drawer, Verkaufs-Seite und Saisonabschluss-Liste:

- `lib/market/transfer-window-policy.ts`, `isTransferSellPhaseOpen`: mit dem gemeinsamen Transferfenster (Schalter `OLY_TRANSFERFENSTER_GEMEINSAM`, Standard AN, seit 18.11.) galt Verkaufen **nur** in `isEarlySeasonTransferSetup` (neue Saison vor Spieltag 1). Am Saisonende stand es auf „Verträge öffnen … Kaufen und Verkaufen gehen zusammen im Transferfenster der neuen Saison“ — das ist der Text aus Chris' Screenshot.
- Dieselbe Funktion speist `evaluateGamePhaseAction(…, "sell_players")` (`lib/foundation/game-phase-action-policy.ts`, Route `app/api/transfermarkt/sell/route.ts`: 409 `phase_blocked:sell_players:<phase>`), `isLocalTransferSellWindowOpen` im Dienst (`lib/market/transfermarkt-local-service.ts`, Grund `sell_only_in_transfer_window`) und `getTransferWindowStatus` (`canSell` im Markt-Feed, womit die Teams-Ansicht den Knopf ein-/ausschaltet).

Teams-Ansicht und Drawer hatten keinen eigenen Schreibweg: beide gehen über `POST /api/transfermarkt/sell` (Drawer: Vorschau und „Zum Verkauf“, dann der gemeinsame Dialog). „Freigeben“ im Saisonabschluss lief über `renew_contract`, das am Saisonende offen war — deshalb ging nur das.

## 2. Der Fix

**Regel (Chris 24.11., „Verkaufen ist immer erlaubt“):** Verkaufen ist offen

- in **jeder** Station der Saisonende-Kette (`season_completed` bis `next_season_ready`, abgeleitet über `isSeasonEndPhase`, damit eine neue Station nicht wieder vergessen wird),
- im Altstand-Aufbau `preseason_management`,
- im Saisonstart-Fenster (neue Saison vor Spieltag 1, gleichzeitig mit dem Kaufen; dort läuft auch der Draft).

Zu bleibt Verkaufen **mitten in der Saison** (nach Spieltag 1) — wie bisher, das war nicht Teil des Auftrags. Kaufen bleibt ausschließlich im Fenster der neuen Saison.

**Technische Sperre, die bleibt:** nur während die Saisonwechsel-Buchung läuft (`seasonTransition.status === "applying"`). Dann liefert die Route `sell_blocked:season_transition_running`, der Dienst `sell_blocked_season_transition_running`; Kader-Tabelle, Verkaufs-Dialog und Drawer nennen den Grund in Klartext („Der Saisonwechsel wird gerade gebucht — … wenige Sekunden“), ohne Sperre sofort wieder frei. Der Drawer zeigt außerdem jede Sperre (auch die Mitten-in-der-Saison-Sperre) als Zeile und im Tooltip des Knopfes, statt stumm auszugrauen.

**Kollisionen geprüft:**

- *Saisonabrechnung / Restgehalt:* der Buyout hängt am Fakt „Gehalt dieser Saison schon gebucht“ (`resolveElapsedContractSeasonsForBuyout`, `sponsorPayoutLogs`), nicht an der Phase — der Verkauf rechnet in jeder Station richtig. Das Restgehalt zahlt weiter der Verkäufer.
- *Vertragsfreigaben/-verlängerungen:* unverändert (`renew_contract`-Tor); „Freigeben“ und Verkauf sind getrennte Wege.
- *KI-Kaderplanung beim Saisonwechsel:* die KI verkauft über Systemquellen (`LOCAL_SYSTEM_SELL_SOURCES`), die das Fenster-Tor ohnehin umgehen — unberührt.
- *Vorstands-Quote:* greift beim Ausgeben (Freigabe), nicht beim Verkaufen; unverändert.
- *Mehrspieler:* die Route fragt weiter `authorizeServerRoomWrite` mit der serverseitig aufgelösten Besitzer-ID; Franky kann nicht für Chris' Team verkaufen (Wächter-Test).

Texte angepasst: Saisonabschluss-Liste (`FoundationSeasonFinalePanel.tsx`), `transfer-sell-view-labels.ts`, `game-flow-blocker-labels.ts`.

## 3. Performance

Messung am Live-Abbild (Kopie `/tmp/abb/0c.sqlite`, Spielstand in `season_completed`, Team Death Peaches, 32 Teams, ~3000 Spieler), `scripts/miss-verkauf-zeit.ts`, Node-Prozess warm (Sitzungs-Cache gefüllt), mehrere Verkäufe hintereinander.

**Zerlegung der Serverzeit eines Verkaufs (vorher, Median ~800 ms):**

| Schritt | ms |
|---|---:|
| Spielstand laden, **kalt** (nur erster Zugriff nach Serverstart / nach fremdem Schreiben) | 900–1500 |
| Laden warm (Sitzungs-Cache) | ~0 |
| Vorschau/Abwägung (Markt-Kontext gecacht; nach jedem Schreiben neu ~130–180) | 40–180 |
| davon Aufstellungs-Projektion nach dem Verkauf (nur Anzeige) | ~45 |
| Speichern gesamt (`createPersistedSaveRecord`) | ~650 |
| – Baselines normalisieren/prüfsummen | ~120–150 |
| – SQLite-Transaktion (Singletons stringify ~150, Aufbewahrung ~120, Spieler/Kollektionen ~100) | ~450 |

**Änderungen:**

1. **Aufbewahrung (`lib/persistence/save-retention.ts`)** las bei *jedem* Speichern die komplette `game_metadata` jedes Spielstands (Megabytes) und parste sie in JS, nur um fünf Felder zu lesen. Jetzt holt eine SQLite-JSON-Abfrage nur diese Felder (Fallback auf den alten Weg bei kaputtem JSON). Mikromessung: 120–165 ms → 44–55 ms je Speichern. Gilt für **alle** Schreibwege (Kauf, Vertrag, Spieltag).
2. **Ausführen ohne Aufstellungs-Projektion:** `executeLocalTransfermarktSell` rechnet seine interne Vorschau mit `ohneAufstellungsProjektion` (die Projektion ist reine Anzeige der Vorschau davor): ~45 ms.
3. **Client: nicht auf den Nachlauf warten** (`use-foundation-shell-router-body-scope.tsx`, `KaderAnsichten.tsx`). Die Antwort des Servers enthält schon Kasse und Kader; der verkaufte Spieler verschwindet sofort aus `gameState.rosters` (Teams-Ansicht, Drawer) bzw. aus der Kader-Tabelle, der Knopf ist sofort wieder frei, `loadSave`, Markt-Feed, Historie und Tabellen laden im Hintergrund nach. Vorher hielt der Knopf den Lade-Zustand, bis Spielstand **und** Markt-Feed komplett neu geladen waren.
4. **Idempotent gegen Doppelklick:** die Verkaufs-Seite schickte keinen `idempotencyKey` und prüfte nur den React-State `marketSellBusy`. Jetzt: Sperr-Ref im selben Frame, Schlüssel je Spieler bis zum Erfolg (auch Retry nach Netzfehler bucht nicht doppelt). Die Kader-Tabelle hatte den Schlüssel schon.

**Nachher** (gleiche Maschine, mehrere Läufe, Maschine zeitweise ausgelastet, daher Bandbreite): Ausführen ~550–750 ms statt 740–850 ms; der Aufruf bleibt damit unter einer Sekunde. Wahrgenommen kommt der Client-Teil dazu: der Nachlauf (ein voller `loadSave`, bei Chris' Spielstand mehrere hundert Millisekunden bis Sekunden) blockiert die Anzeige nicht mehr.

**Nicht angefasst (Folgeauftrag-Kandidaten):** die Baseline-Prüfsummen (`ensurePlayerBaselines`, ~120–150 ms je Speichern: die aus der Datenbank geladenen Baselines sind bei jedem Speichern neue Objekte, der Merk-Cache greift deshalb nicht) und das vollständige Neuschreiben von `season_states`/Spieler-Tabellen bei jedem Speichern. Beides sitzt im gemeinsamen Persistenz-Pfad und braucht eine eigene, sorgfältig gemessene Runde.

## 4. Wächter

`tests/verkauf-offseason-phasen.test.ts`: Verkaufsregel über alle Phasen (Saisonende-Kette, Off-Season, Saisonstart/Draft, Mitten-in-der-Saison, laufende Buchung, Schalter aus), Route als Mensch mit Mehrspieler-Besitz (Chris/Franky), Oberflächen-Gründe, KI-Systemquellen. `tests/transferfenster-gemeinsam.test.ts` nachgezogen (Saisonende verkauft jetzt).
