/**
 * AWARDS-TYPEN (29.11., docs/design/awards-historie-24-11.md Abschnitt 11/12; Bau: docs/design/awards-historie-bau-29-11.md).
 * Nur Typen, damit `olyDataTypes.ts` sie ohne Kreisimport liest.
 */

export type AwardsFarbe = "pow" | "spe" | "men" | "soc";

/** Regel-Stempel dieser Saison. `wirkung` = Moral und Werbewert aus der Vergabe der Vorsaison (nur wenn "an"). */
export type AwardsRegelStempel = {
  seasonId: string;
  regel: "an" | "aus";
  katalog: "v1";
  /** Spiegel der Notbremse `OLY_AWARDS=aus-sofort`. */
  notbremse?: boolean;
  /** "an" = die Awards der Vorsaison heben Moral und Werbewert (Konzept 11.4); "aus" = nur Ehrung. */
  wirkung: "an" | "aus";
  /** Moral und Werbewert aus der Vergabe der VORSAISON je Spieler (wirkt in dieser Saison). */
  wirkungVorsaison?: Record<string, AwardsWirkung>;
};

export type AwardsWirkung = { moral: number; werbewert: number; text: string };

/** Stufe: 1 = Gold, 2 = Silber, 3 = Bronze. */
export type AwardsStufe = 1 | 2 | 3;

export type AwardsZeile = {
  awardId: string;
  playerId: string;
  stufe: AwardsStufe;
  /** Zahl, auf der die Wertung beruht (PP-Summe, OVR-Zuwachs, Anzahl Tage ...). */
  wert: number;
  /** Eine Zeile Begruendung fuer Tooltip und Katalog. */
  text: string;
  /** Team des Spielers bei der Vergabe. */
  teamId: string | null;
  /** Nur beim All-Star-Team: die Farbe, in der er sitzt. */
  farbe?: AwardsFarbe;
};

export type AwardsVergabe = {
  seasonId: string;
  spieler: AwardsZeile[];
  /** Je Award die besten 25 als [Spieler, Wert], damit auch Platz 4 bis 25 über Jahre nachzuschlagen ist (22.12.). Fehlt in älteren Vergaben. */
  ranglisten?: Record<string, Array<[string, number]>>;
  /** Spieler des Spieltags: Tage als Tagesbester und als Teambester (Saison). */
  tage: Record<string, { tag: number; team: number }>;
  /** Rohes OVR (`Player.ovr`) aller gewerteten Spieler bei der Vergabe: Basis fuer den Most Improved Player der Folgesaison. */
  ovrRoh?: Record<string, number>;
  /** Moral/Werbewert je Spieler aus dieser Vergabe (mit Deckel). */
  wirkung: Record<string, AwardsWirkung>;
  gebuchtAm: string;
};
