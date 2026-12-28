# LEC: schnelle Prüfung (Stand 28.12.2026)

Chris, 28.12.2026: „Das kann nicht sein, dass es so lange dauert … Du musst eine Mini-Prüfung bauen für solche Cases.“
„LEC ist separat davon. Wir machen hier unser eigenes Ding. Ja, wir teilen uns den Server, aber es hat nichts mit dem anderen zu tun.“

## Ablauf für jede LEC-Änderung

1. **Mini-Prüfung lokal:** `bash apps/LEC/scripts/schnell-pruefen.sh` (Typen + nur die Tests, die von den geänderten Dateien
   abhängen, ca. 25 s). Mit `--voll`: alle Tests + Build.
2. **PR nur mit LEC-Dateien** (`apps/LEC/**`, `docs/enterich-cards/**`). Gemischte PRs (LEC + Olympiade, auch Deploy-Dateien)
   macht die LEC-CI absichtlich rot: dann trennen.
3. Entwurf anlegen, sofort auf „bereit“ und Auto-Merge setzen (`…/ccr/ready_for_review`, `…/ccr/auto_merge`), nicht pollen.

## Was die CI macht

- `.github/workflows/lec-ci.yml`: EIN Job `test-and-smoke` (der Pflicht-Check): Typen, alle Vitest-Tests, echter Build,
  Rauchtest über alle Seiten. Kein zweiter Lauf beim Wechsel auf „bereit“.
- `ci.yml` (Olympiade) startet bei reinen LEC-Änderungen gar nicht, weder im PR noch auf `main`.
- Deploy: `lec-image.yml` baut das Image, `deploy/hetzner/auto-deploy.sh` (alle 5 Minuten) zieht es. **Wächter:** meldet
  `/api/health` nach 90 s nicht ok, geht lec-app sofort auf das vorige Image zurück (Log `/var/log/oly-deploy.log`, „WAECHTER“).

## Grenze

Alle Workflows des Kontos teilen sich 20 Runner-Plätze. Die Olympiade belegt sie zeitweise mit 50+ Jobs. Ein LEC-Job wartet
also weiter, bis ein Platz frei ist, aber nur noch einmal statt dreimal hintereinander.
