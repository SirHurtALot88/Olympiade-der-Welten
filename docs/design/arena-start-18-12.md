# Start-Stadion und Start-Fanbasis je Team (18.12., Teil A)

**Chris 18.12. 22:09/22:10:** Konzept gut; Black Panthers als Elite (beliebter), Royal Court mit viel Zusatzeinnahmen passt zur Story; „das kannst du auf jeden Fall so umsetzen“. Teil B (Sponsor-Schlüssel, Marketing, Fan Shop, KI-Grenzen) ist noch nicht freigegeben.

## Was gebaut ist

- `data/source/team-arena-start.json`: je Team `{teamId, steh, sitz, loge, fanbasis, liga, hinweis}`, 40 Einträge (Quelle: Team-Tabelle des Einnahmen-Konzepts, Blatt „Übersicht“, Spalten Stadion Steh/Sitz/Logen und Start-Fanbasis). `liga` ist die geplante Liga („Liga nachher“) und dient nur dem Wächter; die Liga im Spiel hängt weiter am Startbudget.
- `lib/arena/arena-start-tabelle.ts`: Laden, `arenaStartAusTabelle(teamId)`, `null` ohne Eintrag.
- `lib/arena/arena-stand.ts` (`neuerArenaStand`): Stempel „neu“ und kein Umstieg vom alten Gebäude → Plätze und Fanbasis aus der Tabelle, sonst wie bisher (`startStadionFuer`, `fanbasisStart`). `fan-modell.ts` ist unberührt.
- Stempel `seasonState.arenaStart` (`lib/resolve/arena-start.ts`), Version „neu“/„alt“, Schalter `OLY_ARENA_START` (leer = neu; `alt` = Formel; `aus-sofort`/`alt-sofort` wirken gleich). Eingehängt in neues Spiel (`neues-spiel-regelstand.ts`), Lade-Migration (`save-repository.ts`), Spieltagsbuchung (`legacy-matchday-result-apply-service.ts`) und `scripts/pruefe-saisonwechsel-stempel.ts`.

## Wann gilt es

Nur neue Spiele ab Saison 1. Der Arena-Stand entsteht einmal beim ersten Zugriff und steht dann im Spielstand. Ein laufender Spielstand hat seine Stadien schon; sein Stempel bleibt in der laufenden Saison „alt“ (`neuErstAbSaisonwechsel`), und ein gespeicherter Stand ändert sich nie. Im 32er-Spiel gelten die 32 vorhandenen Einträge.

## Werte (Kontrolle im Test)

M-M 9.500 Plätze / 7.400 Fans, G-G 10.500 / 8.400, B-P 11.000 / 10.000, R-C 6.500 (350 Logen, rund 5 %) / 7.800 (20.12.: R-C, S-C, B-B spielen in Liga 2, W-L, T-T, V-D in Liga 1, Stadien nach derselben Regel angepasst), H-T 7.000 / 2.500. Liga 1 mindestens 7.000 Plätze, Liga 2 nie größer als das kleinste Liga-1-Stadion.

## Nicht gebaut, nicht gemessen

Kein Messlauf (Chris-Regel 14.12.). Soll bei der Messung: Tickets Liga 1 im Mittel 12 bis 15 C, Liga 2 5 bis 7,5 C, Auslastung Liga 1 75 bis 90 %. Die Annahme „Alien Invasion = Hostile Takeover“ steht im Konzept; meint Chris ein anderes Team, ist es eine Zeile in der JSON.
