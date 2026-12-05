# Skripte und Messwerkzeuge

Bevor du hier etwas änderst, lies `docs/regeln/abnahme-arena.md`, `docs/regeln/arbeitsweise.md`. Wichtigste Verbote:
- `pruefe-wertung-fingerabdruck.mjs` hat `--soll-pruefen` und `--soll-schreiben` (Soll: `data/generated/wertung-fingerabdruck-soll.json`); sonst bleibt das Skript unverändert, die Wertung wird nicht angefasst.
- Messwerkzeuge für die Abnahme: `miss-alle-disziplinen.mjs`, `messe-arena-einfluss.mjs`, `pruefe-rangtreue-schranke.mjs`; neue CI-Jobs brauchen die Weiche (`arbeitsweise.md`).
