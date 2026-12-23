# Beziehungsnetz aller Spieler (23.12.)

Chris 23.12.: „Sonst haben wir jetzt zwar ein Beziehungssystem, aber gar keine Beziehung.“ und „Beziehungen müssen auch nicht ausgewogen sein. Die müssen nur Sinn machen.“

## Was drin ist

- 3.424 Paare aus dem Gesamtnetz, Quelle `netz` in `data/source/spieler-lore-beziehungen.json`, Grund wortgleich als `anlass`. Die 305 älteren Paare sind unverändert.
- Einbau und Korrekturen: `node scripts/lore-netz.mjs <netz.json> [netz-korrekturen.json]` (ersetzt alle `netz`-Paare, idempotent).
- Eigene Gefühle am Start: höchstens 5 je Figur, 3 Plätze bleiben für das Spiel frei. Ausnahme aus den älteren Paaren: King Calen (9, davon 8 gebucht) und Leona (6). Aus dem Netz musste nichts gestrichen werden.
- Eingehende Gefühle haben keine Grenze (King Calen wird von 28 Figuren deutlich gesehen).

## Wer bekommt es

| Spiel | ohne Schalter | `OLY_LORE_BEZIEHUNGEN=nachtragen` |
|---|---|---|
| neues Spiel | ja | ja |
| laufend, Saison 1 | nur ältere Quellen (wie bisher) | auch das Netz |
| laufend, ab Saison 2 | nichts | alles |

`nachtragen` ergänzt nur fehlende Einträge und überschreibt nichts; Gebuchtes bleibt auch nach dem Zurückstellen.

## Anzeige

Band „Vorgeschichte“ im Reiter Charakter: Beziehungen mit Grund, getrennt nach „X sieht“ und „So sehen andere X“; bei vielen „Alle … ansehen“. Der Reiter „Beziehungen“ (alte Regel) zeigt ebenfalls alle. Fremde, nicht voll gescoutete Spieler bleiben verdeckt. Die Gründe stehen nicht im Spielstand; die Akte lädt die Quelldatei erst beim Öffnen des Reiters.

## Messung (frisches Spiel, 2.984 Spieler, 40 Teams)

| | vorher | nachher |
|---|---|---|
| gerichtete Einträge | 555 | 6.383 |
| Spielstand (JSON / gepackt) | 13.960 / 1.959 KB | 14.317 / 2.019 KB |
| kalt laden (Median aus 7) | 586 ms | 627 ms |

Vergleich an einer Kopie des laufenden Spiels (40 Kader): Paare im selben Team 1 → 6, Teams mit mindestens einem Paar 1 → 6, gerichtete Beziehungen je Aufeinandertreffen zweier Kader (TDM, Rundfahrt) 0 → 0,5. KI-Käufe, Draft und Moral lesen die Spieler-Beziehungen nicht.
