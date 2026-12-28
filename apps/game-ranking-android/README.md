# Game Ranking · Android-App mit Widgets

Chris 06.12.2026: statt KWGT eine eigene App mit zwei Startbildschirm-Widgets im Look des Mockups
„Game Ranking Widgets (S25 Ultra)“, ohne eigene Top 3:

- **Halbe Seite:** oben die 3 zuletzt erschienenen Wishlist-Spiele („vor X Tagen“), darunter die nächsten Releases (Datumsblock, Online-Koop, „in X Tagen“). Key-Deals gibt es nur noch auf der Website (Reiter Angebote).
- **Ganze Seite:** dasselbe mit Covern, mehr Zeilen und „Game Ranking öffnen“.
- Zeilen passen sich der Widget-Höhe an. Release antippen → Steam-Seite, beim Deal Name/Cover → Steam-Seite und Preis (halbe Seite auch Rabatt) → Key-Angebot,
  `⋯` → Menü (Steam/Key, im Game Ranking öffnen über `…/game-ranking#app=<appid>`, 7 Tage ausblenden),
  „Stand“ antippen → sofort aktualisieren, sonst alle 30 Minuten (WorkManager).

Daten: `GET /api/ranking/widget?t=<Widget-Schlüssel>`, Ausblenden: `POST /api/ranking/widget/ausblenden?t=…`
(Server `apps/LEC/src/lib/ranking/widget.ts`). Den Schlüssel erzeugt Chris im Game Ranking unter „Handy & Widget“;
„In der App einrichten“ öffnet `gameranking://einrichten?u=<Link>` (nur für game-rankings.duckdns.org).

## Bauen

- Lokal: `./gradlew assembleDebug`, Tests und Widget-Vorschau: `./gradlew testDebugUnitTest`
  (Bilder unter `app/build/vorschau/`, echte Cover über `GR_COVER_DIR`).
- GitHub: `.github/workflows/game-ranking-android.yml`. PR: Tests plus Artefakt `widget-vorschau`.
  `main`: signierte APK als Download im Release `game-ranking-app`
  (`https://github.com/SirHurtALot88/Olympiade-der-Welten/releases/download/game-ranking-app/GameRanking.apk`).
- Signatur: Secret `GR_KEYSTORE_B64` (PKCS12-Keystore als Base64, Alias `gameranking`; Passwort über
  `GR_KEYSTORE_PASSWORD`, sonst `gameranking`). Fehlt das Secret, signiert ein Wegwerf-Schlüssel (jeder Build anders, Update nur nach Deinstallation).
  Der Schlüssel liegt nie im Repo; geht er verloren, muss die App einmal deinstalliert und neu installiert werden.
