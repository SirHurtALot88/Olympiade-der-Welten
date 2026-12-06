# LEC Widget (Android)

Eigene kleine App mit einem echten Startbildschirm-Widget für Lord Enterich Cards (Chris, 06.12.2026: statt KWGT).
Reines Java ohne Fremdbibliotheken (APK ~32 KB), minSdk 26, liest nur `/api/widget` mit dem Widget-Schlüssel.

- **Widget** (`LecWidget`, `Darstellung`): Stil wie `docs/enterich-cards/mockups/widget-06-12.html`, frei ziehbar.
  Schrift und Bildhöhen wachsen mit der Größe; bei wenig Platz weichen zuerst Top-Seller, dann Tagesbalken, dann die Renner-Liste.
  Jeder Kasten öffnet LEC an der passenden Stelle (Monat → `/forecast`, Tage und Versand → `/bestellungen`, Tabelle → `/cockpit`,
  Renner → `/einkauf`, Top-Seller → `/sortiment`); jede Renner- und Top-Seller-Zeile öffnet ihren Artikel
  (`/sortiment?artikel=…`, dort „Bei Cardmarket prüfen“); „Stand“ oben rechts lädt sofort neu.
- **Abruf** alle 15 Minuten über den JobScheduler (Android-Minimum), nach Neustart neu eingeplant.
- **Einrichtung** (`EinrichtenActivity`): Adresse + Schlüssel, oder direkt aus LEC über
  `lecwidget://einrichten?u=<LEC-Adresse>&k=<Schlüssel>` (Einstellungen > Handy-Widget > „An die App übergeben“).
  Eine eingefügte Widget-Adresse (`…/api/widget?k=…`) wird zerlegt.

## Bauen

Android-SDK (Plattform 35, Build-Tools) und Java 17+:

```
cd apps/LEC/android
echo "sdk.dir=/opt/android-sdk" > local.properties
./gradlew assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../public/lec-widget.apk
```

LEC liefert die Datei öffentlich unter `/lec-widget.apk` aus (keine Geheimnisse darin; der Schlüssel wird erst in der App eingetragen).
Bei jeder Änderung `versionCode` in `app/build.gradle` erhöhen, sonst installiert Android das Update nicht.

**Signatur:** Updates installieren sich nur mit demselben Signaturschlüssel. Schlüsseldatei und Passwörter gehören nie ins Repo;
`signing.properties` (gitignored) zeigt auf die Datei:

```
storeFile=/pfad/lec-widget.p12
storePassword=…
keyAlias=lecwidget
keyPassword=…
```

Fehlt der Schlüssel, muss Chris die App vor dem Update einmal deinstallieren (Widget danach neu auf den Startbildschirm legen).

## Probebilder ohne Handy

Robolectric zeichnet das Widget in mehreren Größen nach `app/build/widget-proben/*.png`:

```
./gradlew testReleaseUnitTest
./gradlew testReleaseUnitTest -Dwidget.json=/tmp/antwort.json
```

Mit `-Dwidget.json` eine echte `/api/widget`-Antwort zeichnen (Datei nie committen). Ohne Maven-Zugriff:
`-Drobolectric.dir=/pfad` mit den `android-all-instrumented-*.jar`.
