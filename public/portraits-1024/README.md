# Große Porträts (1024 px)

Nur das große Porträt im Überblick des Spielerprofils lädt diese Fassung (`getGrossePortraetUrl` in `lib/data/mediaAssets.ts`, Komponente `GrossesPortraet` in `app/foundation/spielerprofil/SpielerKurzprofilTabs.tsx`). Überall sonst bleibt das 400er unter `public/portraits/`.

- Dateiname = Name der 400er-Datei, Endung `.webp` (`public/portraits/bubblegrim.jpg` -> `public/portraits-1024/bubblegrim.webp`).
- Quelle: Dropbox `Chris/Olympiade der Welten/Mark VI Cardgame/Spieler` (1024x1024), WebP Qualität 65, Seitenverhältnis bleibt erhalten (neun Porträts sind 683x1024).
- Fehlt eine Datei, fällt die Anzeige auf das 400er zurück.
