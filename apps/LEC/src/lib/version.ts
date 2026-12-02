/**
 * Welche Version läuft, und seit wann (Chris, 02.12.2026: „damit ich weiß, was die aktuelle ist und WANN die aktuellen Daten auf dem Server angekommen sind“).
 * `LEC_COMMIT` und `LEC_BUILT_AT` setzt auto-deploy.sh beim Bauen des Images; ohne sie (lokal, ältere Builds) bleibt nur der Start des Servers.
 */
export interface AppVersion {
  /** Kurzer Commit (7 Zeichen) des gebauten Stands, null wenn unbekannt. */
  commit: string | null;
  /** Wann das Image gebaut wurde (ISO), null wenn unbekannt. */
  builtAt: string | null;
  /** Wann der Server zuletzt gestartet ist (ISO): ab dann läuft dieser Stand. */
  startedAt: string;
}

export function shortCommit(raw: string | undefined | null): string | null {
  const c = (raw ?? "").trim();
  return /^[0-9a-f]{7,40}$/i.test(c) ? c.slice(0, 7).toLowerCase() : null;
}

export function validIso(raw: string | undefined | null): string | null {
  const t = (raw ?? "").trim();
  return t && !Number.isNaN(Date.parse(t)) ? new Date(t).toISOString() : null;
}

export function getVersion(now: number = Date.now(), uptimeSec: number = process.uptime()): AppVersion {
  return {
    commit: shortCommit(process.env.LEC_COMMIT),
    builtAt: validIso(process.env.LEC_BUILT_AT),
    startedAt: new Date(now - uptimeSec * 1000).toISOString(),
  };
}
