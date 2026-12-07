/**
 * FORM-PRUEFUNG FUER DEN GANZ-BLOB-PUT (Stabilitaets-Durchlauf 07.12., docs/design/stabilitaet-07-12.md, Befund B1).
 *
 * `PUT /api/singleplayer-state` las `body.gameState.players.map(...)` ohne Pruefung: ein unvollstaendiger Koerper (z. B. `{}`)
 * endete in einem 500 und einer Auto-Fehlermeldung („Cannot read properties of undefined (reading 'map')“). Ein Koerper ohne
 * die Grundlisten ist kein Spielstand; die Route antwortet dann mit 400 und schreibt nichts.
 */
export function istSpielstandKoerper(wert: unknown): boolean {
  if (!wert || typeof wert !== "object" || Array.isArray(wert)) return false;
  const g = wert as Record<string, unknown>;
  const objekt = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
  return (
    Array.isArray(g.players) &&
    Array.isArray(g.teams) &&
    Array.isArray(g.rosters) &&
    objekt(g.season) &&
    objekt(g.seasonState) &&
    objekt(g.matchdayState)
  );
}
