/**
 * DIE Listenkarte der Kopfkacheln (Chris 22.12.: „nur ein offizielles Layout“). Eine Stelle fuer die drei Kader-Karten
 * Kaderstaerke, Marktwert und Gehalt: die erste Kopfzeile und die Kacheln fremder Teams bauen sie hier, nie selbst.
 * Nur Daten, kein React; gezeichnet wird mit `ListenKarte` (`components/foundation/broadcast/Kennzahl.tsx`).
 */

export type KennzahlZeile = {
  id: string;
  name: string;
  /** Sortier- und Balkenwert; `null` = nicht sichtbar (Nebel), landet unten. */
  wert: number | null;
  /** Wert für die Stufenfarbe, wenn er vom Balkenwert abweicht (Gehalt: C je OVR-Punkt, Balken = Gehalt). */
  stufenWert?: number | null;
  /** Gezeigte Zahl (schon formatiert). */
  text: string;
  verletzt?: boolean;
  /** V3: Name, Ursache und Restdauer als Hover-Text. */
  verletztText?: string;
};

export type KennzahlKarte = {
  titel: string;
  /** Summe bzw. Kennzahl rechts im Kopf. */
  summe?: string;
  zeilen: KennzahlZeile[];
  /** Vergleichsfeld „Liga“ (beste sechs je Kader der eigenen Liga, `ligaFeldJeKader`); ohne Feld neutral, nichts erfunden. */
  feld?: ReadonlyArray<number> | null;
  /** Kosten-Skala: kleiner Wert ist gut (Rang 1 = günstigster). */
  wenigerIstBesser?: boolean;
  /** Name der Liga im Schild und in der Hover-Karte, zum Beispiel „Liga 1“. */
  feldName?: string;
  /** Erklärzeile unten (z. B. Nebel). */
  fuss?: string;
};

export type KaderZeileRoh = Omit<KennzahlZeile, "text"> & { text?: string };

const de = (v: number, nk = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk });
const zeilenMit = (zeilen: ReadonlyArray<KaderZeileRoh>, nk: number): KennzahlZeile[] => zeilen.map((z) => ({ ...z, text: z.text ?? (z.wert != null ? de(z.wert, nk) : "?") }));

export function kaderstaerkeKarte(input: {
  zeilen: ReadonlyArray<KaderZeileRoh>;
  rang: number | null | undefined;
  feld: ReadonlyArray<number>;
  feldName: string;
  /** Bewertungen noch nicht da: sagen statt falsche Zahlen zeigen. */
  laedt?: boolean;
  /** Fremdes Team im Spannen-Spiel: je Spieler die Stärke-Spanne aus dem Scouting (`text`), Balken nach der Mitte. */
  spannen?: boolean;
}): KennzahlKarte {
  return {
    titel: input.spannen ? "Kaderstärke · Stärke je Spieler" : "Kaderstärke · Gesamtwert (OVR)",
    summe: input.rang != null ? `Rang ${input.rang}.` : undefined,
    feld: input.feld,
    feldName: input.feldName,
    zeilen: zeilenMit(input.zeilen, 0),
    fuss: input.spannen
      ? "Die Kaderstärke selbst ist das Mittel der besten 6 je Disziplin; hier die Stärke je Spieler als Spanne aus deinem Scouting."
      : input.laedt
      ? "Die Stärken werden geladen …"
      : "Die Kaderstärke selbst ist das Mittel der besten 6 je Disziplin; hier der Gesamtwert je Spieler.",
  };
}

export function marktwertKarte(input: { zeilen: ReadonlyArray<KaderZeileRoh>; summe: number; summeText?: string | null; feld: ReadonlyArray<number>; feldName: string }): KennzahlKarte {
  return {
    titel: "Marktwert je Spieler",
    summe: input.summeText ?? de(input.summe),
    feld: input.feld,
    feldName: input.feldName,
    zeilen: zeilenMit(input.zeilen, 1),
  };
}

/** Balken = Gehalt, Farbe = Gehalt je OVR-Punkt gegen die eigene Liga (`stufenWert`). */
export function gehaltsKarte(input: { zeilen: ReadonlyArray<KaderZeileRoh>; summe: number | null | undefined; feld?: ReadonlyArray<number> | null; feldName: string }): KennzahlKarte {
  const zeilenSumme = input.zeilen.reduce((s, z) => s + (z.wert ?? 0), 0);
  // Die Summe ist „schon gebucht plus Rest der Saison“; nach Verlängerung oder Transfer weicht sie von den Einzelgehältern ab.
  const abweichung =
    input.summe != null && Math.abs(input.summe - zeilenSumme) >= 0.05
      ? `Summe: schon gebuchte Gehälter plus Rest der Saison. Die Zeilen zeigen die heutigen Verträge (zusammen ${de(zeilenSumme)}).`
      : null;
  const balken = input.feld
    ? `Balken = Gehalt, Farbe = Gehalt im Verhältnis zur Leistung (C je OVR-Punkt) gegenüber allen Spielern in ${input.feldName}. Blau und Grün: günstig für die Leistung, Gelb: üblich, Orange und Rot: teuer.`
    : null;
  return {
    titel: "Gehalt je Spieler und Saison",
    summe: input.summe != null ? de(input.summe) : undefined,
    feld: input.feld,
    feldName: input.feldName,
    wenigerIstBesser: true,
    zeilen: zeilenMit(input.zeilen, 1),
    fuss: [abweichung, balken].filter(Boolean).join(" ") || undefined,
  };
}

/** Fremdes Team: Einzelgehälter bleiben im Nebel. */
export const GEHALT_IM_NEBEL: KennzahlKarte = {
  titel: "Gehalt je Spieler",
  zeilen: [],
  fuss: "Einzelgehälter fremder Teams bleiben im Scouting-Nebel. Sichtbar ist nur die Summe in 10er-Schritten.",
};
