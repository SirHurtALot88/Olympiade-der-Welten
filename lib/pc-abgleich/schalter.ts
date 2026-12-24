/**
 * PC-ABGLEICH (24.12., `docs/regeln/pc-abgleich.md`): Chris spielt am PC, der Spielstand wandert hin und zurueck.
 *
 * `OLY_PC_ABGLEICH`: leer oder alles andere = aus (Standard, die App verhaelt sich wie vorher), `an` = dieser Server
 * verleiht Spielstaende, `pc` = das lokale Spiel am PC (setzt `scripts/lokal/start.mjs`).
 */
export type PcAbgleichRolle = "aus" | "server" | "pc";

export function pcAbgleichRolle(env: NodeJS.ProcessEnv = process.env): PcAbgleichRolle {
  const wert = env.OLY_PC_ABGLEICH?.trim().toLowerCase();
  return wert === "an" ? "server" : wert === "pc" ? "pc" : "aus";
}

/** Commit, auf dem dieser Prozess gebaut wurde (leer bei lokalem Bau ohne Stempel). */
export function eigenerCommit(env: NodeJS.ProcessEnv = process.env): string {
  return env.NEXT_PUBLIC_OLY_BUILD_SHA?.trim() ?? "";
}

/** Gleicher Stand, auch wenn eine Seite nur den kurzen Stempel kennt. Ohne Angabe ist nichts feststellbar. */
export function commitsPassen(a: string, b: string): boolean {
  if (!a || !b) return true;
  return a.startsWith(b) || b.startsWith(a);
}

const NICHT_AN_DEN_PC = /^(NEXT_PUBLIC_)?OLY_(AUTH|USER|PC_ABGLEICH|AUTO_EXPORT|BUG_REPORT|API_LOGIN|BUILD|APP_SQLITE|MEDIA|IMAGE|PRUEFER)|PASSWORD|SECRET|TOKEN|API_KEY|_KEY$|_URL$|_PATH$|_ROOT$|_DIR$|NTFY/;

/** Regel-Schalter dieses Servers: das Spiel am PC soll nach denselben Regeln rechnen. Nie Zugangsdaten oder Pfade. */
export function regelSchalter(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter(
      (eintrag): eintrag is [string, string] =>
        /^(NEXT_PUBLIC_)?OLY_[A-Z0-9_]+$/.test(eintrag[0]) &&
        !NICHT_AN_DEN_PC.test(eintrag[0]) &&
        !!eintrag[1] &&
        !eintrag[1].startsWith("/"),
    ),
  );
}
