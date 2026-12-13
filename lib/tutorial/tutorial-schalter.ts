/**
 * NOTBREMSE DES TUTORIALS (Server): `OLY_TUTORIAL=aus` laesst das Overlay und das „?“ nicht laden. Reine Anzeige, keine Spielregel,
 * deshalb kein Spielstand-Stempel (Stempel-Regel gilt fuer Regeln, die etwas rechnen). Leer = an. Gelesen wird zur Laufzeit ueber
 * `GET /api/team-settings/tutorial`, damit kein `NEXT_PUBLIC_*`-Build-Argument noetig ist.
 */
const AUS_WOERTER = new Set(["aus", "0", "false", "nein", "off"]);

export function tutorialAktivAusEnv(wert: string | undefined | null = process.env.OLY_TUTORIAL): boolean {
  const w = (wert ?? "").trim().toLowerCase();
  return !AUS_WOERTER.has(w);
}
