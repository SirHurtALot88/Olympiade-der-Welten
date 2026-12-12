# Steckbrief: Mehrspieler

## Ziel
Bis zu drei Menschen (Chris, Franky, Ramona mit `ramona_local`) spielen **gleichzeitig** (Discord), nicht abwechselnd per Brief. Jede neue Seite und Mechanik funktioniert für mehrere Menschen und ist delegierbar.

## Bibel-Leitplanken
- „Mehrspieler“: gleichzeitig spielen; Pause, wenn alle aufhören; Mensch-gegen-Mensch-Duelle mit Derby-Aufmachung, Trash-Talk und Kommentar; Partie des anderen mitschauen.
- „Mehrspieler“, Technik: Menschen-Partien zuerst, KI-Partien im Hintergrund auf dem Server, nie länger als 2 Minuten; Konferenzschaltung zur gleichen Spielminute; danach in jede Begegnung springen.
- „Manager, Eingriffe, KI“: Die KI nutzt alles wie der Mensch.

## Chris-Entscheidungen
- 18.11.: „wichtig ist auch, dass ALL das weiterhin im Multiplayer möglich ist, wenn ich Franky als Spieler noch hinzufüge und ggf. Ramona auch mal mitmachen möchte.“ Pflicht für jede Seite und Mechanik.
- 12.12.: Kein Brief-Modus. Hören beide auf, ist Pause; Chris spielt dann höchstens allein weiter. Direktes Duell gegen Franky mit Derby-Aufmachung, Kommentatoren gehen darauf ein.
- 09.12.: Reihenfolge am Spieltag: Partien der Menschen zuerst vorab simulieren; alle übrigen Begegnungen rechnet der Server im Hintergrund, **harte Vorgabe: keine 20 Minuten, Ziel höchstens 2 Minuten** (am Server zu messen).
- 09.12.: „In ein Topspiel reinspringen“ = mit derselben Saat neu abspielen. Live-Eingriffe als Eingaben mit Zeitstempel speichern und serverseitig nachrechnen.
- Delegation je Bereich in drei Stufen: Voll selbst (Chris, Franky), Halbautomatik (Ramona), Voll KI; die KI füllt nur, was der Mensch nicht gesetzt hat.

## Stand
Delegation (`isBereichDelegiert`), Besitzprüfung und Schreibwege stehen. Chromium-Pfad der Server-Arena (`lib/battle/arena-chromium-*`) soll durch den Node-Pfad (`--node`) ersetzt werden: **offen**. Konferenzschaltung und Duell-Aufmachung: **nicht gebaut**. Rechenzeit je Begegnung auf dem Server (3,7 GB RAM): **ungemessen**.

## Offene Aufgaben
1. Rechenzeit je KI-Begegnung messen; Node-Pfad statt Chromium.
2. Konferenzschaltung in der Live-Tabelle (Stand der anderen Begegnungen zur gleichen Minute).
3. Derby- und Duell-Aufmachung mit Trash-Talk (mit `kommentar-stimmen.md`).
4. Lückenliste aus `docs/design/mehrspieler-delegation-18-11.md` abarbeiten.

## Wichtige Dateien und Regeln
- `docs/regeln/arbeitsweise.md` (Abschnitt Mehrspieler), `docs/design/mehrspieler-delegation-18-11.md`
- `lib/foundation/team-delegation.ts`, `canOwnerManageTeam`, `authorizeServerRoomWrite`, `resolveAuthoritativeWriteOwnerId`, `isOnlineSaveMode()`
- `docs/regeln/server-betrieb.md`

## Was ein Agent hier NIE tun darf
- Hart „Chris“, `user_local`, „erstes menschliches Team“ oder `teams[0]` annehmen; `=== "online_4v4"` abfragen.
- Einen Schreibweg ohne `authorizeServerRoomWrite` und frisches Lesen vom Server bauen.
- Zustände (Merkliste, Scouting, Fog of War, Vorstands-Freigabe, Trainingsplan, Formkarten-Plan) gemeinsam statt je Team führen.
- Einen Spieltag auf einen abwesenden Menschen mit delegiertem Bereich warten lassen.
- Ramonas Passwort oder `deploy/hetzner/.env` ins Repo legen.
