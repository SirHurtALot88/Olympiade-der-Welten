# Alle fertigen Regeln live einschalten (20.12.)

Auftrag (Chris, 20.12.): Auf dem Server soll immer der neueste Stand laufen, keine getrennten Fassungen. Auch halbfertige Disziplinen werden eingeschaltet, solange sie spielbar sind, zu Ende kommen und ein nicht unrealistisches Ergebnis liefern. Der Live-Spielstand darf dabei kaputtgehen, Chris fängt notfalls neu an. Keine großen Messläufe.

Weg ohne SSH: Standardwert in `deploy/hetzner/docker-compose.yml` (`${NAME:-wert}`), `auto-deploy.sh` rollt `main` aus. Eine nicht leere Zeile in `deploy/hetzner/.env` auf dem Server überstimmt den Standard (das ist der Rückweg). Wirkt bei neuen Spielen ab Saison 1, bei laufenden Spielständen ab dem nächsten Saisonwechsel.

## 1. Mit diesem PR an (Standard in compose geändert)

| Schalter | vorher | jetzt | Rückweg (in `.env`) | Notbremse | Beleg (Node, kurz) |
|---|---|---|---|---|---|
| `OLY_KAMPF_LEICHT` | leer (alt) | `neu` | `alt` | `aus-sofort` | TDM Respawn, 30 Spiele je Stand (Kaderfamilie aus dem Live-Abbild, 6 gegen 6): alle laufen zu Ende, 95 Takte (= 4:00), Ausschaltungen je Spiel 42 (alt) gegen 36 (neu, ohne K3) bzw. 45 (neu mit K3/T1a), Heimsiege 14 bzw. 16 von 30. |
| `OLY_FECHTEN_PLANKE` | `alt` | `neu` | `alt` | `aus-sofort` | `fechtenPlankeSonde`, 8 Gefechte 6 gegen 6: jedes Brett entschieden (Remis 0 bis 1 je Gefecht), 108 Wortgänge je Gefecht, Siege breit gestreut. |
| `OLY_SHOWCASE` (Doppelbühne) | `alt` | `neu` | `alt` | `alt-sofort` | `scripts/pruefe-showcase-doppel-s2.mjs --k=6 --saaten=0`: 6 Runden, Bühnenuhr 255 s (4:15), Abstände ohne Fehler, jeder Platz hat eine Aufgabe, Konsole leer, „alles grün“. |
| `OLY_JURY` | leer (alt) | `an` | `alt` | – | Auf `main` liest noch kein Motor den Stempel (reiner Stempel). Wirkt, sobald die Showcase-Jury (S4) gemergt ist. |

## 2. Schon an (unverändert)

`OLY_ZEITFAHREN_RUNDFAHRT=rundfahrt`, `OLY_STRECKEN_ABSCHNITTE=abschnitte`, `OLY_TDM_FORMAT=neu`, `OLY_SPIELER_BEZIEHUNGEN=neu`, `OLY_SCHIRI=an` (Einzelheiten `docs/design/einschalten-zeitfahren-tdm-15-12.md`).

## 3. Kommt mit eigenem PR (dort steht der Standard, nicht hier)

Diese Schalter stehen in den offenen PRs der jeweiligen Bau-Threads. Hier ändert dieser PR sie nicht, weil sonst derselbe Schlüssel doppelt in der compose-Datei stünde (YAML bricht bei doppeltem Schlüssel).

| Regel | PR | Stand |
|---|---|---|
| Große Staffel 20 (`OLY_STAFFEL_FORMAT=gross`) | #2638 | Standard in compose gesetzt, Auto-Merge, wartet auf CI. |
| Entwicklung `neu6` (`OLY_ENTWICKLUNG`, Vorgabe im Code) | #2636 | Auto-Merge, wartet auf CI. Rückweg `OLY_ENTWICKLUNG=neu5`. Steht auf dem Server `OLY_ENTWICKLUNG=neu2` in der `.env`, gewinnt diese Zeile: dann die Zeile löschen. |
| Takeshi-Pool (`OLY_TAKESHI_POOL=pool`) | #2631, #2637 (in #2650 gemergt) | Standard in compose gesetzt (`:-pool`, 20.12.). Rückweg `OLY_TAKESHI_POOL=alt`. Steht dort schon eine Zeile in der Server-`.env`, gewinnt sie. |
| Rundfahrt-Etappenprofil (`OLY_ZEITFAHREN_ETAPPEN_PROFIL`, Standard dort leer) | #2586 | Noch offen. Nach dem Merge ein Einzeiler `:-neu`. |
| TDM Puste, Rückzug, Puste-Balken (hinter `kampfLeicht`) | #2633, #2641 | Greifen automatisch, sobald gemergt (kampfLeicht ist jetzt an). |
| Showcase-Jury S4 | eigener PR | Greift automatisch (`OLY_JURY=an`). |

## 4. Nicht eingeschaltet (offene Gründe)

Alles mit Geld und Transfers (Ablöse, Gehalt, Verhandlung, Alter) bleibt bei den eigenen Bau-Threads. Die Messung (rho, Pp, Dauer, zwei Saatstämme) für TDM, Fechten-Planke und Doppelbühne bleibt aus, bis Chris sie freigibt.
