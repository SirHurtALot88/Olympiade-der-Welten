/**
 * ERINNERUNGSFOTO (29.11., docs/design/saisonende-feier-bau-29-11.md): ein kleiner DATENSATZ, kein Bild.
 *
 * Gespeichert werden Figuren-Slugs, Plaetze auf der Buehne, Saison, Liga, Raenge und Punkte. Die Szene wird daraus jederzeit neu
 * gezeichnet (`app/foundation/saisonende-feier/FeierSzene.tsx`). Ob eine Figur schon eine PixelLab-Figur hat, entscheidet erst das
 * ZEICHNEN (aktueller Figuren-Index): ein altes Foto zeigt die Figur, sobald es sie gibt, bis dahin steht ein Portrait-Aufsteller
 * auf demselben Platz (Chris, 29.11.). Nur Typen, damit `olyDataTypes.ts` sie ohne Kreisimport liest.
 */

/** Ein Spieler im Bild. Name, PP und Einsaetze stehen mit drin, damit Bildunterschrift und Tooltip auch dann stimmen, wenn der Spieler gegangen ist. */
export type ErinnerungsFigur = {
  /** Figuren-Slug = Namensteil der Spieler-ID (`player-0001-umbros` -> `umbros`), Schluessel des Figuren-Index. */
  s: string;
  /** Spielername zum Zeitpunkt des Fotos. */
  n: string;
  /** Player Points der Saison (eine Nachkommastelle). */
  pp: number;
  /** Einsaetze der Saison. */
  e: number;
  /** Platz auf der Buehne in Kulissen-Pixeln: x ab Buehnenmitte, y = Fusslinie. */
  x: number;
  y: number;
  /** Reihe: 0 vorn, 1 hinten. */
  r: 0 | 1;
  /** Portrait-Stamm (`/portraits/<p>.jpg`), nur wenn er vom Slug abweicht. Fuer den Aufsteller. */
  p?: string;
};

export type ErinnerungsGruppe = {
  /** `Team.teamId`. */
  team: string;
  /** Kuerzel (`G-G`) und Name zum Zeitpunkt des Fotos, falls ein Team spaeter anders heisst. */
  code: string;
  name: string;
  /** Platz in der Liga und Punkte ZUM ZEITPUNKT der Feier. */
  rang: number;
  punkte: number;
  /** Groessenfaktor der Figuren dieser Gruppe. */
  k: number;
  figuren: ErinnerungsFigur[];
};

/** Requisit auf der Buehne. `bild` ist ein Pfad unter `public/sprites/` ohne Endung (`feier/pokal-liga1`, `awards/meister-gold`). */
export type ErinnerungsRequisit = { bild: string; x: number; y: number; b: number; sp?: 1 };

export type ErinnerungsFotoArt = "siegerehrung" | "mannschaftsfoto";

export type ErinnerungsFoto = {
  /** `foto__<saison>__liga1` | `__liga2` | `__team-<teamId>`. Schluessel der Idempotenz. */
  id: string;
  /** Format-Version des Datensatzes. */
  v: 1;
  /** Version der Aufstellungsregel, damit alte Fotos nach einer Regelaenderung gleich bleiben. */
  regel: "v1";
  saison: string;
  /** Laufende Nummer der Saison (1, 2, …) fuer Anzeige und Sortierung. */
  nr: number | null;
  art: ErinnerungsFotoArt;
  liga: number;
  buehne: "buehne-banner" | "buehne-liga2";
  gruppen: ErinnerungsGruppe[];
  requisiten: ErinnerungsRequisit[];
  /** Mannschaftsfoto eines Aufsteigers (Konfetti, Banner „Aufstieg"). */
  aufstieg?: true;
};

/** Eine Zeile der Endtabelle, wie die Aufstellung sie braucht. */
export type FeierTabellenZeile = {
  teamId: string;
  teamCode: string;
  teamName: string;
  /** 1 oder 2; `null` ohne Liga-Trennung (dann gibt es keine Siegerehrung je Liga). */
  liga: number | null;
  rank: number | null;
  points: number | null;
};

/** Ein Kaderspieler, wie die Aufstellung ihn braucht. */
export type FeierKaderSpieler = {
  playerId: string;
  name: string;
  /** Portrait-Datei ohne Endung, wenn bekannt. */
  portraitStamm: string | null;
  pp: number;
  einsaetze: number;
};
