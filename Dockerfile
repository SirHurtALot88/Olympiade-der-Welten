FROM node:22-bookworm-slim AS deps

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
# Beide Spieler sitzen in Deutschland. `Europe/Berlin` (statt einer festen
# +1/+2-Verschiebung) wechselt automatisch zwischen MEZ/MESZ.
ENV TZ=Europe/Berlin

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ tzdata \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS builder

# Build-Stempel für die Sidebar-Version-Badge (app/foundation/shell/FoundationSidebar.tsx
# via lib/app-version.ts). NEXT_PUBLIC_*-Vars müssen VOR `npm run build` als ENV gesetzt
# sein, damit Next.js sie ins Client-Bundle inlined. Werden die ARGs beim `docker build`
# nicht übergeben, bleiben sie leer und die UI zeigt den unmissverständlichen
# "v<version> · dev"-Fallback statt eines erfundenen Stempels.
ARG NEXT_PUBLIC_OLY_BUILD_SHA=""
ARG NEXT_PUBLIC_OLY_BUILD_DATE=""
ENV NEXT_PUBLIC_OLY_BUILD_SHA=$NEXT_PUBLIC_OLY_BUILD_SHA
ENV NEXT_PUBLIC_OLY_BUILD_DATE=$NEXT_PUBLIC_OLY_BUILD_DATE

# Wertungsskalen-Schalter fuer den Browser (lib/resolve/wertungs-skalen.ts), s. docker-compose.yml.
# Leer = Standard (neue Skala), das Verhalten aendert sich nur bei einem gesetzten Wert.
ARG NEXT_PUBLIC_OLY_PP_SKALA=""
ARG NEXT_PUBLIC_OLY_ERGEBNIS_SKALA=""
ARG NEXT_PUBLIC_OLY_PP_TAGESANKER=""
ARG NEXT_PUBLIC_OLY_HEIMAT_ARENA=""
ENV NEXT_PUBLIC_OLY_PP_SKALA=$NEXT_PUBLIC_OLY_PP_SKALA
ENV NEXT_PUBLIC_OLY_ERGEBNIS_SKALA=$NEXT_PUBLIC_OLY_ERGEBNIS_SKALA
ENV NEXT_PUBLIC_OLY_PP_TAGESANKER=$NEXT_PUBLIC_OLY_PP_TAGESANKER
ENV NEXT_PUBLIC_OLY_HEIMAT_ARENA=$NEXT_PUBLIC_OLY_HEIMAT_ARENA
# Climbing-Format (Canyon live, 18.11., lib/resolve/climbing-format.ts): leer = Canyon, "standard" = Rueckweg.
ARG NEXT_PUBLIC_OLY_CLIMBING_FORMAT=""
ENV NEXT_PUBLIC_OLY_CLIMBING_FORMAT=$NEXT_PUBLIC_OLY_CLIMBING_FORMAT
# Battlefield-Format (Fuenf Punkte live, 22.11., lib/resolve/battlefield-format.ts): leer = fuenf Punkte, "alt" = Rueckweg.
ARG NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT=""
ENV NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT=$NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT
# Hockey-Torwart-Regel (22.11., lib/resolve/hockey-torwart.ts): leer = neue Regel, "alt" = Rueckweg.
ARG NEXT_PUBLIC_OLY_HOCKEY_TORWART=""
ENV NEXT_PUBLIC_OLY_HOCKEY_TORWART=$NEXT_PUBLIC_OLY_HOCKEY_TORWART
# Basketball-Puste (22.11., lib/resolve/basketball-puste.ts): leer = neue Regel, "alt" = Rueckweg.
ARG NEXT_PUBLIC_OLY_BASKETBALL_PUSTE=""
ENV NEXT_PUBLIC_OLY_BASKETBALL_PUSTE=$NEXT_PUBLIC_OLY_BASKETBALL_PUSTE
# Basketball-Regel "defense" (28.11., lib/resolve/basketball-regel.ts): leer = Defense-Regel, "puste" = Rueckweg (neue Saisons),
# "puste-sofort" = Notbremse.
ARG NEXT_PUBLIC_OLY_BASKETBALL_REGEL=""
ENV NEXT_PUBLIC_OLY_BASKETBALL_REGEL=$NEXT_PUBLIC_OLY_BASKETBALL_REGEL
# Hockey-Rollen (28.11., lib/resolve/hockey-rollen.ts): Rueckweg/Notbremse auch im Browser (gezeigt = gebucht).
ARG NEXT_PUBLIC_OLY_HOCKEY_ROLLEN=""
ENV NEXT_PUBLIC_OLY_HOCKEY_ROLLEN=$NEXT_PUBLIC_OLY_HOCKEY_ROLLEN
# Hockey-Modus (29.11., lib/resolve/hockey-modus.ts): Feldspiel oder Shootout je Saison; Rueckweg/Notbremse auch im Browser.
ARG NEXT_PUBLIC_OLY_HOCKEY_MODUS=""
ENV NEXT_PUBLIC_OLY_HOCKEY_MODUS=$NEXT_PUBLIC_OLY_HOCKEY_MODUS
# Format-Varianten je Spiel (29.11., lib/resolve/format-varianten.ts): leer = Ziehung je Spiel; Rueckweg/Notbremse auch im Browser.
ARG NEXT_PUBLIC_OLY_FORMAT_VARIANTEN=""
ENV NEXT_PUBLIC_OLY_FORMAT_VARIANTEN=$NEXT_PUBLIC_OLY_FORMAT_VARIANTEN
ARG NEXT_PUBLIC_OLY_ZEITFAHREN_TYP=""
ENV NEXT_PUBLIC_OLY_ZEITFAHREN_TYP=$NEXT_PUBLIC_OLY_ZEITFAHREN_TYP
# Breaking-Format (22.11., lib/resolve/breaking-format.ts): leer = Tag-Team, "alt"/"gauntlet" = Rueckweg.
ARG NEXT_PUBLIC_OLY_BREAKING_FORMAT=""
ENV NEXT_PUBLIC_OLY_BREAKING_FORMAT=$NEXT_PUBLIC_OLY_BREAKING_FORMAT
# Wertung "Ein Mass" (28.11., lib/resolve/wertung-ein-mass.ts): leer = neue Regel, "alt" = Rueckweg; _AB "saison" = erst naechste Saison.
ARG NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS=""
ENV NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS=$NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS
ARG NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB=""
ENV NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB=$NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB
# Takeshi-Kurs (29.11., lib/resolve/takeshi-kurs.ts): leer = langer Kurs, "alt" = Rueckweg (neue Saisons), "aus-sofort" = Notbremse.
ARG NEXT_PUBLIC_OLY_TAKESHI_KURS=""
ENV NEXT_PUBLIC_OLY_TAKESHI_KURS=$NEXT_PUBLIC_OLY_TAKESHI_KURS
# Climbing-Route (30.11., lib/resolve/climbing-route.ts): leer = lange Route in drei Gebieten, "kurz" = Rueckweg (neue Saisons), "aus-sofort" = Notbremse.
ARG NEXT_PUBLIC_OLY_CLIMBING_ROUTE=""
ENV NEXT_PUBLIC_OLY_CLIMBING_ROUTE=$NEXT_PUBLIC_OLY_CLIMBING_ROUTE
# Wertungsmodus Team-Score / Solo-Duelle (28.11., lib/resolve/wertungs-modus.ts): leer = je Saison gewaehlt, "aus" = heutige Zuordnung.
ARG NEXT_PUBLIC_OLY_WERTUNGSMODUS=""
ENV NEXT_PUBLIC_OLY_WERTUNGSMODUS=$NEXT_PUBLIC_OLY_WERTUNGSMODUS
# Buehne mehr Inhalt (29.11., lib/resolve/buehne-inhalt.ts): leer = drei Bloecke, "alt" = Rueckweg, "aus-sofort" = Notbremse.
# Spielzeit-Regel (30.11., lib/resolve/spielzeit-regel.ts): leer = gekuerzte Spielzeit, "alt" = Rueckweg, "aus-sofort" = Notbremse.
ARG NEXT_PUBLIC_OLY_SPIELZEIT=""
ENV NEXT_PUBLIC_OLY_SPIELZEIT=$NEXT_PUBLIC_OLY_SPIELZEIT
ARG NEXT_PUBLIC_OLY_SHOWCASE_FORMAT=""
ENV NEXT_PUBLIC_OLY_SHOWCASE_FORMAT=$NEXT_PUBLIC_OLY_SHOWCASE_FORMAT
ARG NEXT_PUBLIC_OLY_WETTESSEN_FORMAT=""
ENV NEXT_PUBLIC_OLY_WETTESSEN_FORMAT=$NEXT_PUBLIC_OLY_WETTESSEN_FORMAT
ARG NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT=""
ENV NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT=$NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT
ARG NEXT_PUBLIC_OLY_DAUER_REGEL=""
ENV NEXT_PUBLIC_OLY_DAUER_REGEL=$NEXT_PUBLIC_OLY_DAUER_REGEL
# bahn-kontakt (lib/resolve/bahn-kontakt.ts): leer = neue Regel, "alt" = Rueckweg, "aus-sofort" = Notbremse (wirkt auch in der Anzeige, daher Build-Argument).
ARG NEXT_PUBLIC_OLY_BAHN_KONTAKT=""
ENV NEXT_PUBLIC_OLY_BAHN_KONTAKT=$NEXT_PUBLIC_OLY_BAHN_KONTAKT
# renn-rollen (lib/resolve/renn-rollen.ts): leer = neue Regel, "alt" = Rueckweg.
ARG NEXT_PUBLIC_OLY_RENN_ROLLEN=""
ENV NEXT_PUBLIC_OLY_RENN_ROLLEN=$NEXT_PUBLIC_OLY_RENN_ROLLEN

COPY . .
RUN npm run db:generate
# Server-Build ohne Typpruefung (29.11.): Ab etwa 23.11. brach `next build` auf dem Server im Schritt
# "Running TypeScript" mit `ERR_WORKER_OUT_OF_MEMORY` ab, der Server lief tagelang auf altem Code. Die
# Typpruefung laeuft vor jedem Merge in der CI (`npx tsc --noEmit`, Job test-and-smoke), main ist also
# geprueft; der Server muss sie nicht ein zweites Mal wiederholen. Gilt nur in dieser Bau-Stufe, nicht im laufenden Container (runner).
# Heap 6144 wie in der CI (30.12.): gebaut wird im GitHub-Workflow `oly-image.yml`, mit 3072 brach `npm run build` dort mit
# "JavaScript heap out of memory" ab und nichts kam mehr live.
ENV OLY_BUILD_OHNE_TYPPRUEFUNG=1
ENV NODE_OPTIONS=--max-old-space-size=6144
RUN npm run build
RUN mkdir -p /app/deploy/seed \
  && if [ -f /app/data/persistence/oly-app.sqlite ]; then cp /app/data/persistence/oly-app.sqlite /app/deploy/seed/oly-app.sqlite; fi

FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV OLY_APP_SQLITE_PATH=/app/data/persistence/oly-app.sqlite
# Beide Spieler sitzen in Deutschland. `Europe/Berlin` (statt einer festen
# +1/+2-Verschiebung) wechselt automatisch zwischen MEZ/MESZ.
ENV TZ=Europe/Berlin

# E1 (docs/design/battle-arena-auto-run-anbindung-plan-16-10.md Abschnitt 4.1, Fund F7/F8):
# fester Ablagepfad fuer die Playwright-Browser, damit Build-Layer und Laufzeit dieselbe
# Installation sehen. `OLY_ARENA_CHROMIUM_EXECUTABLE` ist absichtlich SCHON HIER deklariert
# (leer = kein Override) und wird an den Container durchgereicht -- `lib/battle/
# arena-headless-runner.ts` liest die Variable heute noch NICHT (das waere ein lib/-Umbau,
# bewusst NICHT Teil dieses PRs, s. PR-Beschreibung "Vorschlag fuer den naechsten Agenten").
# Ohne gesetzten Override faellt der Runner schon heute automatisch auf `channel: "chromium"`
# zurueck, weil sein hartkodierter Pfad `/opt/pw-browsers/chromium-1194/...` in diesem Image
# nicht existiert -- und Playwright loest "chromium" ueber genau `PLAYWRIGHT_BROWSERS_PATH`
# auf. Damit laeuft die Revision aus diesem Image (1223) ohne Codeaenderung, der ENV-Name ist
# nur fuer einen spaeteren expliziten Override vorbereitet.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
ENV OLY_ARENA_CHROMIUM_EXECUTABLE=""

# `git` MUSS mit ins Laufzeit-Image.
#
# GEFUNDEN IM SERVER-LOG, alle 180 Sekunden, seit dem ersten Tag:
#     [online-saves] Auto-Export-Fehler: Command failed: git add -- data/online-saves data/bug-reports
#     /bin/sh: 1: git: not found
#
# Der Auto-Export (`lib/persistence/online-save-auto-export.ts`) schreibt die Spielstaende brav nach
# `data/online-saves/` — und scheitert dann JEDES MAL beim Hochladen, weil das Laufzeit-Image kein
# git hat. Der Export meldete dabei Erfolg ("exportiert: 8 Save(s)"), der Push-Fehler stand eine
# Zeile darunter und wurde nie gelesen.
#
# Folge: ueber diesen Weg kam nie ein echter Spielstand ins Repo. In `data/online-saves/` lagen
# ueber die gesamte Historie nur Smoke- und Audit-Saves aus Testumgebungen, und keine
# Claude-Sitzung konnte einen Fehler am echten Stand nachstellen.
#
# Bewusst im runner-Stage und nicht nur im builder: gebraucht wird es zur LAUFZEIT.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ tzdata git \
  && rm -rf /var/lib/apt/lists/* \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 oly

# E1-NACHTRAG, GEMESSEN im neuen CI-Job `arena-image-chromium-probe` (erster echter
# `chromium.launch()`-Versuch, als User `oly`): der Lauf STUERZT AB --
# `chrome_crashpad_handler: --database is required` + `recvmsg: Connection reset by peer`,
# SIGTRAP direkt nach dem Start. `adduser --system` legt fuer `oly` BEWUSST kein Home-
# Verzeichnis an ("Not creating `/nonexistent`." im Build-Log) -- `docker run --user oly`
# setzt $HOME deshalb nicht automatisch auf einen beschreibbaren Pfad, und Chromiums
# Crashpad-Handler braucht $HOME, um seine Crash-Datenbank anzulegen, selbst mit
# `--disable-breakpad` (das schaltet nur den alten Breakpad-Mechanismus ab, nicht Crashpad).
# Ohne beschreibbares $HOME bricht der Start ab. Der Ablauf hier legt deshalb ein echtes,
# `oly`-eigenes Home-Verzeichnis an und setzt `$HOME` explizit.
RUN mkdir -p /home/oly && chown oly:nodejs /home/oly
ENV HOME=/home/oly

# E1 -- VOLLES Chromium fuer die Battle Arena (docs/design/
# battle-arena-auto-run-anbindung-plan-16-10.md Abschnitt 4, Fund F8). Ohne dieses Image hat
# der Server KEIN Chromium: `playwright` ist im Laufzeit-Image heute nur zufaellig vorhanden,
# weil `npm ci` ohne `--omit=dev` laeuft und `builder` das ganze `/app` inklusive
# `node_modules` kopiert (das transitive `@playwright/test`-devDependency bringt zwar das
# `playwright`-NPM-Paket mit, aber KEIN Browser-Binary -- das installiert ausschliesslich
# dieser Schritt).
#
# EIGENE, CACHEBARE SCHICHT, VOR `COPY --from=builder`: ein reiner App-Code-Commit (die
# weitaus haeufigste Deploy-Ursache) aendert an dieser Zeile nichts, Docker nutzt den
# Layer-Cache, und `auto-deploy.sh` muss die ~370 MB Chromium + ~200-350 MB Systempakete
# NICHT bei jedem Push neu herunterladen. Invalidiert wird die Schicht nur, wenn sich die
# Versionszeile selbst aendert (also bewusst, bei einem Playwright-Upgrade).
#
# VERSION MUSS der in package.json/package-lock.json entsprechen (PR 0 hat den
# CI-Waechter `tests/arena-chromium-revision-goldentest.test.ts` dafuer eingefuehrt; ein
# echter Versions-MISMATCH zwischen dieser Zeile und dem Lockfile wuerde der Goldentest aber
# nur LOKAL auffangen, wenn beide Revisionen vorhanden sind -- hier zaehlt vor allem die
# Disziplin, beide Stellen gemeinsam zu pflegen; `tests/dockerfile-playwright-pin.test.ts` faengt
# einen Versions-Mismatch zwischen dieser Zeile und dem Lockfile jetzt ab).
#
# `--no-shell`: Der Rueckfall in `ermittleChromiumLaunchOptions()`
# (`arena-headless-runner.ts:396-408`) erzwingt `channel: "chromium"`, also IMMER das volle
# Binary, nie die separate "Chromium Headless Shell" -- die waere hier also nur
# verschwendeter Platz (zusaetzlich ~260 MB, Plan 4.2).
#
# SANDBOX/NETZ, Opus-Auflage (Plan Abschnitt 9.5): dieser Schritt installiert Chromium nur,
# er AENDERT NICHTS an den Launch-Flags -- die stehen in
# `ARENA_NETZWERK_ABRIEGELUNG_ARGS`/`ermittleChromiumLaunchOptions()`
# (`lib/battle/arena-headless-runner.ts`, nicht Teil dieses PRs) und tragen weiterhin KEIN
# `--no-sandbox`. Chromiums eigene Sandbox bleibt also aktiv, Chromium laeuft spaeter als
# Nicht-Root-User `oly` (uid 1001, `USER oly` unten), und die einzige Navigation ist
# `file://` auf die im Image mitgelieferten Motor-Dateien -- kein Netzwerkzugriff dafuer
# noetig (`--proxy-server=direct://` + `--host-resolver-rules=MAP * 0.0.0.0` kappen jeden
# Versuch). Einzelheiten, inklusive der offenen Frage, ob Chromiums interne Sandbox innerhalb
# eines Docker-Containers ueberhaupt startet (das ist container-spezifisch und wurde in dieser
# Sitzung bewusst NICHT per echtem `chromium.launch()` getestet, um keinen lokalen
# Chromium-Lauf parallel zu einem anderen Agenten zu starten), stehen in der PR-Beschreibung.
# Der neue CI-Job `arena-image-chromium-probe` (.github/workflows/ci.yml) ist der erste
# echte Test davon.
RUN npx -y playwright@1.66.1 install --with-deps --no-shell chromium \
  && chmod -R a+rX "$PLAYWRIGHT_BROWSERS_PATH" \
  && rm -rf /var/lib/apt/lists/* /root/.npm

COPY --from=builder --chown=oly:nodejs /app ./

# `bug-reports` MUSS hier stehen, obwohl der Ordner ueber `data/bug-reports/README.md` ohnehin aus
# dem Repo mitkaeme. Docker legt ein neues Named Volume aus dem Image-Pfad an und uebernimmt dabei
# dessen Eigentuemer — gibt es den Pfad im Image NICHT, gehoert das Volume root, und die App laeuft
# als `oly` (uid 1001). Schreiben scheitert dann mit EACCES: die Flagge meldet "Senden
# fehlgeschlagen", der Server hat nichts, und nichts im Log sagt warum. Die Existenz des Ordners
# haenge damit an einer einzelnen README-Datei — wer die aufraeumt, kippt still den ganzen
# Melde-Weg. Hier steht sie explizit.
# `.cache/media-thumbs` steht aus GENAU DEM GRUND hier, den der Absatz darueber fuer
# `bug-reports` beschreibt — und es ist derselbe Fehler in seiner zweiten Auspraegung.
#
# GEMELDET VON CHRIS: „wenn ich teams seite aufrufe laden die spieler portraits furchtbar
# langsam."
#
# Dorthin schreibt `getVariantCachePath` (lib/media/serveMediaAsset.ts) die verkleinerten
# Portraits/Logos: `process.cwd()/.cache/media-thumbs/<art>/<id>-<variante>-<mtime>.webp`. Ohne
# Volume liegt dieser Ordner IM CONTAINER — und der Auto-Deploy baut bei jedem Push auf main einen
# neuen. Jeder Deploy warf also den kompletten Thumbnail-Bestand weg, und die naechste Teamseite
# musste jedes Portrait neu dekodieren und verkleinern, gedrosselt auf vier gleichzeitige Ladungen
# (`DEFAULT_MAX_CONCURRENT_PORTRAIT_LOADS`). Genau so fuehlt sich „furchtbar langsam" an.
#
# Der Ordner MUSS im Image existieren, sonst gehoert das frische Named Volume root und die App
# (uid 1001) bekommt EACCES beim Schreiben.
RUN mkdir -p /app/data/persistence /app/data/bug-reports /app/.cache/media-thumbs \
  && chmod +x /app/scripts/start-hosted.sh \
  && chown -R oly:nodejs /app/data /app/.next /app/deploy /app/.cache

USER oly

EXPOSE 3000

CMD ["./scripts/start-hosted.sh"]
