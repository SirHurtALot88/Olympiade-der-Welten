/**
 * VERLETZUNGS-TABELLE (V1, 21.12., Stempel `verletzungsFolgen`, Papier `/mnt/project-files/transferwelt/verletzung-folgeschaeden-20-12.md` Fassung 3, Abschnitte 3, 5 und 6).
 *
 * EINE WAHRHEIT FUER ALLE ZAHLEN der Einsatzverletzung. Keine Rechenstelle tippt eine Zahl selbst; alles, was spaeter hinzukommt (Schaden V4, Anfaelligkeit V6, Reha V7), liest hier.
 * Alle Werte sind Anfangswerte aus dem Rechenmodell (`mc2.py`/`mc4.py`), nicht am echten Spiel gemessen (Messung nur nach Chris' Ja). Keine harten Deckel: die Faktoren verschieben
 * Wahrscheinlichkeiten, sie schneiden nichts ab.
 *
 * `@stellschraube` Haeufigkeit (HAEUFIGKEIT_FAKTOR, GEFAHR_JE_EINSATZ), Schweregewichte (SCHWERE), Faktoren (FAKTOR_*).
 */

export type VerletzungsSchwere = "leicht" | "mittel" | "schwer" | "sehr_schwer";

export const SCHWEREN: readonly VerletzungsSchwere[] = ["leicht", "mittel", "schwer", "sehr_schwer"];

/** Deutsche Namen fuer Anzeige und Kommentar (ab V3 sichtbar). */
export const SCHWERE_NAME: Record<VerletzungsSchwere, string> = {
  leicht: "leicht",
  mittel: "mittel",
  schwer: "schwer",
  sehr_schwer: "sehr schwer",
};

export type SchwereZeile = {
  /** Ausfall in Spieltagen (einschliesslich), gleichverteilt gewuerfelt. */
  dauerMin: number;
  dauerMax: number;
  /** Anteil an den Einsatzverletzungen eines durchschnittlichen Spielers (Summe 1). */
  anteil: number;
  /** Ab V4: Wahrscheinlichkeit eines Attributschadens. Leicht schadet nie (Grenze zur Ausdauerverletzung). */
  pSchaden: number;
  /** Ab V4: Anteil des Primaerattributs, der verloren geht (Fassung 3: 8 / 21 / 42 %); das Zweitattribut verliert `ZWEITATTRIBUT_ANTEIL` davon. */
  anteilPrimaer: number;
  /** Ab V4: Erholungsdauer nach der Rueckkehr in Spieltagen (Reha-Gebaeude verkuerzt ab V7). */
  erholungSpieltage: number;
};

export const SCHWERE: Record<VerletzungsSchwere, SchwereZeile> = {
  leicht: { dauerMin: 1, dauerMax: 1, anteil: 0.4, pSchaden: 0, anteilPrimaer: 0, erholungSpieltage: 0 },
  mittel: { dauerMin: 2, dauerMax: 3, anteil: 0.33, pSchaden: 0.12, anteilPrimaer: 0.08, erholungSpieltage: 10 },
  schwer: { dauerMin: 4, dauerMax: 8, anteil: 0.2, pSchaden: 0.4, anteilPrimaer: 0.21, erholungSpieltage: 10 },
  sehr_schwer: { dauerMin: 9, dauerMax: 16, anteil: 0.07, pSchaden: 0.75, anteilPrimaer: 0.42, erholungSpieltage: 20 },
};

/** Ab V4: das Zweitattribut verliert die Haelfte des Primaerverlusts; die Haelfte des Verlusts kommt zurueck, die andere bleibt als Narbe; Streuung des Zufallsfaktors (Log-Normal). */
export const ZWEITATTRIBUT_ANTEIL = 0.5;
export const ERHOLBAR_ANTEIL = 0.5;
export const SCHADEN_STREUUNG = 0.4;

/** Wirkt die Schwere ab Moment als Ausscheiden (Beitrag danach 0), als halbe Leistung oder gar nicht? Ab V2 gelesen. */
export const NACH_DEM_MOMENT: Record<VerletzungsSchwere, number> = { leicht: 0.5, mittel: 0.5, schwer: 0, sehr_schwer: 0 };

export type GefahrStufe = "hoch" | "mittel" | "niedrig";

/** Einsatzverletzung je Einsatz, Grundwert vor dem Haeufigkeitsfaktor (Papier Abschnitt 3): 1,2 / 0,45 / 0,08 Prozent. */
export const GEFAHR_JE_EINSATZ: Record<GefahrStufe, number> = { hoch: 0.012, mittel: 0.0045, niedrig: 0.0008 };

/**
 * Faktor auf den Grundwert, GEEICHT AM ZIEL „55 Einsatzverletzungen je Saison in der Liga mit 40 Teams“ = 1,375 je Team und Saison (Papier Fassung 3, Chris 21.12.: Haeufigkeit nur etwas niedriger
 * als in Fassung 1, daneben bleibt die Ausdauerverletzung). Der Faktor 2 aus dem Papier war an der Einsatzmischung des Abbilds gerechnet (vier Spieltage, fuenfmal wiederholt); der echte
 * Spielplan hat 20 Spieltage mit allen 20 Disziplinen je zweimal und viele Hochrisiko-Plaetze (TDM, Mini-DM, Battlefield, Hockey, Takeshi), dort ergab der Faktor 2 rechnerisch 2,16 je Team
 * (86 in 40 Teams) statt 1,4. Die Eichung 1,3 ergibt 1,40 je Team (56 in 40 Teams) bei neutraler Erschoepfung; Test `tests/verletzungs-folgen-wurf.test.ts` haelt das fest.
 * Keine Messung am echten Spiel (nur nach Chris' Ja).
 */
export const HAEUFIGKEIT_FAKTOR = 1.3;

export const GEFAHR_STUFE_JE_DISZIPLIN: Record<string, GefahrStufe> = {
  tdm: "hoch",
  "mini-dm": "hoch",
  battlefield: "hoch",
  breaking: "hoch",
  football: "hoch",
  hockey: "hoch",
  fechten: "hoch",
  "takeshis-castle": "hoch",
  basketball: "mittel",
  spurt: "mittel",
  staffel: "mittel",
  "time-trial": "mittel",
  tennis: "mittel",
  gewichtheben: "mittel",
  climbing: "mittel",
  eiskunstlauf: "mittel",
  showcase: "niedrig",
  "speed-schach": "niedrig",
  "i-spy": "niedrig",
  wettessen: "niedrig",
};

/** Grundwahrscheinlichkeit (0 bis 1) einer Einsatzverletzung je Einsatz in dieser Disziplin; unbekannte Disziplin: 0 (nie wuerfeln, was wir nicht kennen). */
export function gefahrJeEinsatz(disziplinId: string | null | undefined): number {
  const stufe = disziplinId ? GEFAHR_STUFE_JE_DISZIPLIN[disziplinId] : undefined;
  return stufe ? GEFAHR_JE_EINSATZ[stufe] * HAEUFIGKEIT_FAKTOR : 0;
}

/** Ein durchschnittlicher Spieler: Gesundheit, Erschoepfung und Alter, bei denen alle Faktoren genau 1 sind (das Rechenmodell rechnet mit ihnen). */
export const NEUTRAL_GESUNDHEIT = 50;
export const NEUTRAL_ERSCHOEPFUNG = 50;
export const NEUTRAL_ALTER = 30;

/** Gesundheit: schwache Gesundheit macht „schwer“ und „sehr schwer“ wahrscheinlicher (Health 20 etwa x1,5, Health 80 etwa x0,7). */
export function faktorGesundheit(health: number | null | undefined): number {
  const h = typeof health === "number" && Number.isFinite(health) ? health : NEUTRAL_GESUNDHEIT;
  return Math.exp((NEUTRAL_GESUNDHEIT - h) / 80);
}

/** Erschoepfung (0 bis 100): erhoeht die Haeufigkeit von x0,7 (frisch) bis x1,3 (ganz leer); bei 50 genau 1. */
export function faktorErschoepfungHaeufigkeit(erschoepfung: number | null | undefined): number {
  const f = typeof erschoepfung === "number" && Number.isFinite(erschoepfung) ? Math.max(0, Math.min(100, erschoepfung)) : NEUTRAL_ERSCHOEPFUNG;
  return 0.7 + (0.6 * f) / 100;
}

/** Erschoepfung schiebt auch die Schwere nach oben: x0,85 (frisch) bis x1,15 (ganz leer) auf „schwer“ und „sehr schwer“. */
export function faktorErschoepfungSchwere(erschoepfung: number | null | undefined): number {
  const f = typeof erschoepfung === "number" && Number.isFinite(erschoepfung) ? Math.max(0, Math.min(100, erschoepfung)) : NEUTRAL_ERSCHOEPFUNG;
  return 0.85 + (0.3 * f) / 100;
}

/** Alter: bis 30 neutral, danach 3 % je Jahr mehr auf „schwer“ und „sehr schwer“ (kein Deckel). Ohne Alter (Regel aus, kein Lebenslauf): neutral. */
export function faktorAlter(alter: number | null | undefined): number {
  if (typeof alter !== "number" || !Number.isFinite(alter)) return 1;
  return 1 + 0.03 * Math.max(0, alter - NEUTRAL_ALTER);
}

/** Einsatz-Intensitaet der Disziplin-Seite: Pushen kostet Sicherheit, Schonen schuetzt. */
export function faktorIntensitaet(intensitaet: "conserve" | "normal" | "push" | null | undefined): number {
  return intensitaet === "push" ? 1.15 : intensitaet === "conserve" ? 0.85 : 1;
}

/** Der Moment der Verletzung (Anteil der Disziplin, 0 bis 1): Einsatzverletzung gleichmaessig ueber die Disziplin (ohne Anfang und Ende), Ausdauer eher spaet. */
export const MOMENT_EINSATZ = { von: 0.1, bis: 0.95 } as const;
export const MOMENT_AUSDAUER = { von: 0.2, spanne: 0.75 } as const;
