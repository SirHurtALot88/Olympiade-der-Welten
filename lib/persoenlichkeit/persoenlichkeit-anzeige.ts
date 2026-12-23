/**
 * PERSOENLICHKEIT IM SPIELERPROFIL, Anzeige-Kern (16.12., Konzept docs/design/persoenlichkeit-profil-16-12.md, Abschnitte 2 und 5; Scheibe A).
 *
 * REIN: was das Profil von einem Spieler ueber den Charakter zeigen darf. Chris 16.12.: Zahlen NUR bei Spielern des eigenen Teams, nie durch Scouting;
 * fremde Spieler zeigen je nach Wissen nur „unbekannt“, den Begriff oder Begriff mit Beiwort. Nie eine Schaetzzahl. Keine Wirkungssaetze.
 *
 *   Stufe 0  fremd, kaum bekannt (Aufdeckung unter 40 %)      „Charakter unbekannt“
 *   Stufe 1  fremd, beobachtet (ab 40 %)                       Begriff
 *   Stufe 2  fremd, voll gescoutet (100 %)                     Begriff und Beiwort
 *   Stufe 3  eigener Spieler (Team des aktiven Managers)       Begriff, Beiwort, neun Zahlen, Herleitung (Hover)
 *
 * Die Stufen 1 und 2 folgen der Aufdeckung (`revealConfidencePct`, dieselbe Quelle wie der Nebel der Attribute); der Anschluss an die Scout-Auftraege
 * (Wissen je Team) ist Scheibe B. Die Veraenderung (Praegung, +1/+2/-5) gibt es im Spielstand noch nicht (Bauschritt P6): `veraenderung` bleibt leer,
 * die Anzeige hat den Platz dafuer, erfindet aber nichts.
 */
import {
  persoenlichkeitVon,
  persoenlichkeitsHerleitung,
  type PersoenlichkeitsHerleitung,
  type PersoenlichkeitsSpieler,
  type PersoenlichkeitsWert,
  type PersoenlichkeitsWerte,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";

export type CharakterStufe = 0 | 1 | 2 | 3;

export type WertVeraenderung = { delta: number; anlass: string };

export type CharakterAnzeige = {
  stufe: CharakterStufe;
  /** `null` bei Stufe 0. */
  begriff: string | null;
  /** Ab Stufe 2. */
  beiwort: string | null;
  /** Nur Stufe 3. */
  werte: PersoenlichkeitsWerte | null;
  /** Nur Stufe 3: Aufteilung je Wert fuer den Hover. */
  herleitung: PersoenlichkeitsHerleitung | null;
  /** Nur Stufe 3: Veraenderung dieser Saison je Wert samt Anlass; heute immer leer (kommt mit der Praegung). */
  veraenderung: Partial<Record<PersoenlichkeitsWert, WertVeraenderung[]>>;
  /** Nur gesetzt, wenn die Anzeige die weibliche Form braucht (`begriffFuer`); `begriff` selbst bleibt der Name aus der Matrix. */
  gender?: string;
};

/** Aufdeckung (Prozent), ab der ein fremder Spieler als beobachtet gilt (wie `nebelBreite`) bzw. voll gescoutet ist. */
export const CHARAKTER_BEOBACHTET_AB = 40;
export const CHARAKTER_GESCOUTET_AB = 100;

/** Weibliche Form nur fuer die Anzeige; gerechnet und gespeichert wird immer der Name aus der Matrix. Was hier fehlt, gilt fuer beide. */
const WEIBLICH: Readonly<Record<string, string>> = {
  Perfektionist: "Perfektionistin",
  "Anführer": "Anführerin",
  Mannschaftsspieler: "Mannschaftsspielerin",
  "Söldner": "Söldnerin",
  Egomane: "Egomanin",
  "Nörgler": "Nörglerin",
  Unbeugsamer: "Unbeugsame",
  Hasardeur: "Hasardeurin",
  Sportsmann: "Sportsfrau",
  Zauderer: "Zauderin",
  "Einzelgänger": "Einzelgängerin",
  "Mitläufer": "Mitläuferin",
};

const istWeiblich = (gender: string | null | undefined) => ["f", "w", "female", "weiblich"].includes(String(gender ?? "").trim().toLowerCase());

export function begriffFuer(begriff: string, gender: string | null | undefined): string {
  return istWeiblich(gender) ? WEIBLICH[begriff] ?? begriff : begriff;
}

export function charakterStufe(eigen: boolean, aufdeckungProzent: number | null | undefined): CharakterStufe {
  if (eigen) return 3;
  const p = aufdeckungProzent ?? 0;
  if (p >= CHARAKTER_GESCOUTET_AB) return 2;
  if (p >= CHARAKTER_BEOBACHTET_AB) return 1;
  return 0;
}

export function charakterAnzeigeFuer(
  spieler: PersoenlichkeitsSpieler & { gender?: string | null },
  eigen: boolean,
  aufdeckungProzent: number | null | undefined,
): CharakterAnzeige {
  const stufe = charakterStufe(eigen, aufdeckungProzent);
  if (stufe === 0) return { stufe, begriff: null, beiwort: null, werte: null, herleitung: null, veraenderung: {} };
  const p = persoenlichkeitVon(spieler);
  return {
    stufe,
    begriff: p.begriff,
    beiwort: stufe >= 2 ? p.beiwort : null,
    werte: stufe === 3 ? p.werte : null,
    herleitung: stufe === 3 ? persoenlichkeitsHerleitung(spieler) : null,
    veraenderung: {},
    ...(istWeiblich(spieler.gender) ? { gender: "f" } : {}),
  };
}
