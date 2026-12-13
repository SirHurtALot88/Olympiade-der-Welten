# Server-Betrieb

Bevor du hier etwas änderst, lies `docs/regeln/server-betrieb.md`. Wichtigste Verbote:
- Spielstand nur über `pull-repaired-save.sh` zurückspielen (WAL!), Kader nur über `kader-auffuellen.sh`, alte Spielstände nur über `alte-spielstaende-loeschen.sh` (ohne Schalter nur Bericht/Liste); Skripte haben Bericht / `--apply` / `--zurueck`.
- Keine Passwörter oder `.env` ins Repo; Befehle für Chris ohne `#`-Kommentar; bei „no space left“ zuerst `df -h /mnt/HC_Volume_106761772`.
