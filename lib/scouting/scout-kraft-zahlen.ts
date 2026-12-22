/**
 * SCOUT-KRAFT, DIE ZAHLEN (Chris, 22.12.; Regel `lib/resolve/scout-kraft.ts`, Rechnung `lib/scouting/scout-kraft.ts`, Doku `docs/regeln/scouting-kraft.md`).
 *
 * Alle Stellschrauben stehen NUR hier. 1 Punkt = 1 Prozent Wissen bei einem Spieler. @stellschraube
 */

/** Punkte je Spieltag nach Stufe des Scouting-Büros (0 bis 5). */
export const SCOUT_KRAFT_JE_STUFE: readonly number[] = [500, 600, 750, 900, 1100, 1300] as const;

/** Einmalig vor dem ersten Draft, für jedes Team gleich viel (Konzept 22.12.; keine Büro-Stufe, keine Gebühr). */
export const SCOUT_KRAFT_VOR_DRAFT = 8000;

/** So viele Suchprofile (Aufträge) laufen gleichzeitig; weniger Profile heißt tiefer. */
export const SCOUT_KRAFT_PROFILE_MAX = 3;

/** Anteil eines Profils an der Kraft (wenig / normal / viel); gleiche Anteile = gleichmäßig. */
export const SCOUT_KRAFT_ANTEIL = { wenig: 1, normal: 2, viel: 3 } as const;

/**
 * Der Regler tief/breit eines Profils (0 = tief, 1 = breit; Konzept 22.12.): `neuJeBreite` × Regler geht auf neue Spieler (bis `neuZiel`),
 * der Rest je zur Hälfte auf „halb“ (bis `halbZiel`) und „ganz“ (bis 100, Favoriten zuerst). Standard 2/3 ergibt 60/20/20.
 */
export const SCOUT_KRAFT_REGLER = { standard: 2 / 3, neuJeBreite: 0.9, neuZiel: 25, halbZiel: 50 } as const;

/**
 * Vergessen (Chris 22.12.: „spieler immer mehr bekannt … nach 20 seasons … alle halb oder genau“): Was über `boden` liegt (die Feinheiten),
 * verblasst nach `ruheSpieltage` ohne Kontakt um `schnell` Prozent je Spieltag, aber nur bis `boden`; dieses halbe Wissen bleibt.
 * Was darunter liegt, verliert je Saisonpause `pauseAbzug` Prozentpunkte.
 */
export const SCOUT_VERGESSEN = {
  ruheSpieltage: 10,
  schnell: 2,
  boden: 50,
  pauseAbzug: 3,
};

/** Die größten Namen der Welt kennt jeder ein Stück, ohne zu scouten und ohne zu vergessen (Chris, 22.12.: „weltstars kennt jeder zu 25-30%“). */
export const SCOUT_WELTSTARS = { anzahl: 50, prozent: 30 } as const;

/** So viel Prozent bringt ein Duell über jeden eingesetzten Gegner. */
export const SCOUT_DUELL_PROZENT = 15;


/** Das Ziel eines Profils: bis wohin es seine Passenden aufdeckt (Favoriten gehen immer bis 100). Fehlt = „ganz“. */
export const SCOUT_PROFIL_ZIEL = { halb: 50, ganz: 100 } as const;
export type ScoutProfilZiel = keyof typeof SCOUT_PROFIL_ZIEL;
