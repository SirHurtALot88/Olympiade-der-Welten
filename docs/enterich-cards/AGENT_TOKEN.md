# LEC: Agenten-Token (nur lesen)

Damit Claude-Sitzungen LEC-Daten lesen können, ohne dass das Passwort im Chat weitergegeben wird.

**Erzeugen:** LEC, Einstellungen, Reiter „Meldungen“, Karte „Agenten-Zugang (nur lesen)“, „Neues Token erzeugen“. Das Token (`lecagent_…`) erscheint genau einmal.
Gespeichert wird nur der SHA-256-Hash (AppSetting `agentToken`). Neues Token ersetzt das alte, „Token widerrufen“ sperrt sofort.

**Eintragen:** als geheime Umgebungsvariable `LEC_AGENT_TOKEN` in der Cloud-Umgebung der Claude-Sitzungen (Umgebung bearbeiten, Geheimnisse), nie in den Chat oder ins Repo.

**Nutzen:** `curl -H "Authorization: Bearer $LEC_AGENT_TOKEN" https://leccards.duckdns.org/api/<pfad>`

**Grenzen:** nur GET/HEAD, nur unter `/api`; nie `/api/auth`, `/api/agent-token`, `/api/widget-schluessel`. Seiten (HTML) bleiben hinter dem Login.
Technik: Die Middleware (Edge) fragt intern `/api/agent-token/pruefen` ab, weil die Edge-Laufzeit die Datenbank nicht lesen kann.
