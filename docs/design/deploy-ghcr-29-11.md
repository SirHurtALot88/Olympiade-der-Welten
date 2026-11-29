# Deploy: Image aus GHCR statt Build auf dem Server (29.11.)

## Warum

Der Hetzner-Server hat 3,7 GB RAM, 2 Kerne und 4 GB Swap. Chris: mehr als 4 GB soll er nicht nutzen, größere Server sind zu teuer.
`next build` scheiterte dort seit 23.11. mit `ERR_WORKER_OUT_OF_MEMORY`; der Server lief tagelang auf altem Code. Deshalb baut jetzt
GitHub Actions das Image und der Server zieht es nur noch.

## Ablauf

1. Push auf `main` startet `.github/workflows/oly-image.yml` (auch per `workflow_dispatch`). Der Workflow baut das `Dockerfile`
   (Typprüfung bleibt aus, `OLY_BUILD_OHNE_TYPPRUEFUNG=1` — `npx tsc --noEmit` läuft ohnehin im CI-Job `test-and-smoke`, ein zweites Mal
   würde nur Minuten kosten) und schiebt `ghcr.io/sirhurtalot88/olympiade-der-welten/oly-app` mit den Tags `main` und `sha-<voller commit>`.
   Cache: `type=gha`. Läufe werden nie abgebrochen (`concurrency` ohne `cancel-in-progress`), damit jeder Commit sein sha-Tag bekommt.
2. Weiche: ändert ein Push nur Kartenschmiede/LEC (`scripts/ci-nur-kartenschmiede.sh`), wird nicht gebaut; das aktuelle `main`-Image
   bekommt in Sekunden das zusätzliche Tag `sha-<commit>` (`docker buildx imagetools create`). Scheitert das, wird normal gebaut.
3. `deploy/hetzner/auto-deploy.sh` (Cron alle 5 Minuten) merged wie bisher `--ff-only`, dann `docker compose pull oly-app` mit
   `OLY_IMAGE_TAG=sha-<REMOTE>` (`timeout 240`, kein Lauf blockiert länger) und `up -d oly-app`. Danach wird `main` lokal auf dasselbe
   Image getaggt (ein späteres `compose up -d` von Hand ersetzt nichts), alte `sha-`-Images werden entfernt, `docker image prune -f` läuft.
   Nie Volumes.
4. Ist das Image noch nicht in GHCR (CI baut noch), ist das **kein Fehlversuch**: Stand-Datei bleibt, der nächste Cron-Lauf probiert
   es erneut (`/var/lib/oly-deploy/oly-app-warte` merkt den Beginn). Nach 20 Minuten ohne Image zählt es als Fehler (`oly-app-fehlversuch`,
   nächster Versuch nach einer Stunde, Log-Zeile nennt den Workflow). LEC-Builds laufen weiter lokal, aber höchstens einmal je Stand
   (`/var/lib/oly-deploy/lec-app-gebaut`).
5. `server-wartung.sh neu-bauen` (Workflow „Server-Wartung“) macht dasselbe: Pull des sha-Tags für den Server-HEAD, Start, Stand-Datei.

## Rückfall: lokal bauen

In `deploy/hetzner/.env` die Zeile `OLY_DEPLOY_LOKAL_BAUEN=1` eintragen. Dann baut `auto-deploy.sh` (und `neu-bauen`) wieder mit
`compose build --pull oly-app` — der `build:`-Block in `docker-compose.yml` bleibt dafür erhalten. Achtung: bei 3,7 GB RAM scheitert das
vermutlich wieder, es ist nur der Notweg (z. B. GHCR oder GitHub Actions down).

## Rückweg-Schalter und Repository-Variablen

Die `NEXT_PUBLIC_*`-Schalter werden beim Build ins Browser-Bundle gebrannt. Da jetzt GitHub baut, kommen sie aus **Repository-Variablen**
(GitHub > Settings > Secrets and variables > Actions > **Variables**), leer oder nicht angelegt = Standard. Eine Änderung wirkt erst mit dem
nächsten Image-Lauf (Actions > „oly-app-Image“ > Run workflow). Die Server-Variante (`OLY_…` in `deploy/hetzner/.env`) gilt weiter für den Server-Code;
Server und Browser müssen denselben Wert haben, also **beide** setzen.

| Repository-Variable | Build-Arg |
|---|---|
| `OLY_PP_SKALA` | `NEXT_PUBLIC_OLY_PP_SKALA` |
| `OLY_ERGEBNIS_SKALA` | `NEXT_PUBLIC_OLY_ERGEBNIS_SKALA` |
| `OLY_PP_TAGESANKER` | `NEXT_PUBLIC_OLY_PP_TAGESANKER` |
| `OLY_CLIMBING_FORMAT` | `NEXT_PUBLIC_OLY_CLIMBING_FORMAT` |
| `OLY_BATTLEFIELD_FORMAT` | `NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT` |
| `OLY_HOCKEY_TORWART` | `NEXT_PUBLIC_OLY_HOCKEY_TORWART` |
| `OLY_BASKETBALL_PUSTE` | `NEXT_PUBLIC_OLY_BASKETBALL_PUSTE` |
| `OLY_BASKETBALL_REGEL` | `NEXT_PUBLIC_OLY_BASKETBALL_REGEL` |
| `OLY_BREAKING_FORMAT` | `NEXT_PUBLIC_OLY_BREAKING_FORMAT` |
| `OLY_WERTUNG_EIN_MASS` | `NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS` |
| `OLY_WERTUNG_EIN_MASS_AB` | `NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB` |
| `OLY_WERTUNGSMODUS` | `NEXT_PUBLIC_OLY_WERTUNGSMODUS` |

Zusätzlich setzt der Workflow `NEXT_PUBLIC_OLY_BUILD_SHA` (Commit) und `NEXT_PUBLIC_OLY_BUILD_DATE`. Der Test in
`tests/server-wartung-deploy-retry.test.ts` wird rot, wenn die Compose-Datei ein neues `NEXT_PUBLIC_OLY_*`-Arg bekommt, das der Workflow nicht kennt.
Wer ein neues Arg anlegt, trägt es also in Dockerfile, Compose **und** `oly-image.yml` ein.

## Sichtbarkeit des Pakets und Geheimnisse

Ein neues GHCR-Paket ist zunächst **privat**. Empfehlung: einmal auf **public** stellen — das Repo ist öffentlich, das Image enthält nur Repo-Inhalt.
Geprüft am 29.11.:

- `.dockerignore` schließt `.env*` aus (nur `.env.reference.example` kommt hinein); `deploy/hetzner/.env` ist ohnehin nicht versioniert.
- Passwörter/Geheimnisse (`OLY_AUTH_SECRET`, `OLY_USER_*_PASSWORD`) werden nur zur Laufzeit per Compose-Environment gesetzt, nicht im Build.
  Die Build-Args sind `NEXT_PUBLIC_*` (Schalter, Commit, Datum) und ohnehin im Browser sichtbar.
- Die Spielstand-Kopie im Dockerfile (`/app/data/persistence/oly-app.sqlite` nach `deploy/seed`) ist im CI-Checkout nicht vorhanden (keine `*.sqlite`
  im Git), der Schritt kopiert dann nichts. Die Spielstände auf dem Server liegen im Volume `oly-data`, nie im Image.
- `COPY . .` bringt alles Versionierte mit, darunter `data/online-saves/*.json.gz` (Test-/Smoke-Saves, bereits öffentlich im Repo).

Falls Chris das Paket trotzdem privat lassen will: auf dem Server einmal `docker login ghcr.io` mit einem Personal Access Token (classic, nur
Scope `read:packages`) — der Token liegt dann in `/root/.docker/config.json`, nie im Repo.

## Einmalige Einrichtung (Chris)

1. PR mergen. Der erste Lauf von „oly-app-Image“ auf `main` baut das Paket (ohne Cache etwa 10–15 Minuten). Alternativ in GitHub unter Actions
   „oly-app-Image“ > Run workflow.
2. Paket öffentlich stellen: GitHub > Profil/Repo > Packages > `olympiade-der-welten/oly-app` > Package settings > Change visibility > Public.
3. Optional: Repository-Variablen aus der Tabelle anlegen, falls ein Rückweg-Schalter gerade gesetzt ist (heute leer = Standard).
4. Auf dem Server nichts umbauen: der nächste Cron-Lauf von `auto-deploy.sh` zieht das Image. Prüfen mit

```sh
tail -f /var/log/oly-deploy.log
```

Bis das Paket public ist, scheitert `pull` mit `denied`/`unauthorized` und das Log zeigt „noch nicht in GHCR“; nach 20 Minuten steht ein Fehler da.
Zwischenzeitlich kann `OLY_DEPLOY_LOKAL_BAUEN=1` den alten Weg erzwingen.

## Offene Risiken

- Pull-Fehler wegen privatem Paket sehen aus wie „Image fehlt“ (Exit 2); die 20-Minuten-Meldung nennt den Workflow, nicht die Sichtbarkeit.
- Images sind groß (Chromium, mehrere hundert MB): der erste Pull braucht Platz auf dem Volume; alte `sha-`-Images werden nach jedem Deploy entfernt.
- GHA-Cache (10 GB je Repo) kann verdrängt werden; dann dauert ein Lauf länger, bleibt aber korrekt.
- Der Image-Build auf einem GitHub-Runner (7 GB RAM) nutzt denselben Heap (`--max-old-space-size=3072`) wie bisher; bei einem OOM dort wäre der Heap im Dockerfile zu erhöhen.
