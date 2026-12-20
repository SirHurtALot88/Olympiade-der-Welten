/**
 * GEHALTSMARKT (Scheibe 1, 20.12.): ein Gehalt, das nicht am Marktwert hängt und trotzdem nicht aus dem Ruder läuft. Rein, ohne Spielstand.
 * Doku `docs/regeln/gehalts-markt.md`, Stempel `lib/resolve/gehalts-markt.ts`, Anbindung `gehalts-markt-spielstand.ts`.
 *
 * Chris 20.12.: „Es muss einen Markt geben und ein Marktverständnis: so viel ist ein Spitzenklub bereit zu zahlen, so viel ein kleiner. Bringt ein Spieler
 * schwache Leistung und fordert trotzdem viel, halten sich die Klubs zurück. Und die Spieler müssen mit der Zeit merken, dass abstruse Forderungen
 * niemanden finden. Aber sie sollen sich auch nicht unter Wert anbieten. Möglichst wie im Football Manager.“ Vier Regeln, alle ohne harte Deckel
 * (weiche Spannen ergeben sich aus den Faktoren selbst):
 *
 *  1. FORDERUNG des Spielers = Grundgehalt (Leistung, Ruf, weltweiter Lohnindex) × Wesen (Geldsinn) × Reiz des Klubs (Anspruch gegen Prestige)
 *     × Standzeit-Faktor (Lernen am Markt) × Schwung. Ein reicher Klub mit wenig Prestige zahlt dadurch etwa 10 bis 20 % mehr, ohne feste Regel.
 *  2. ZAHLUNGSBEREITSCHAFT je Klub: Leistungswert des Spielers × Bedarf × Geldkraft, nie über dem freien Gehaltsraum. Wer mehr fordert, wird nicht geholt.
 *  3. LERNEN AM MARKT: ein Freier, den niemand holt, senkt seinen Faktor Fenster für Fenster weich zur besten wirklichen Zahlungsbereitschaft;
 *     nie unter `GEHALTS_MARKT.untergrenze` des Grundgehalts (er verramscht sich nicht).
 *  4. SCHWUNG: wird ein Spieler schnell besser, steigt seine Erwartung; liegt sein Vertrag deutlich darunter, wird er unzufrieden.
 *
 * Alle Zahlen stehen in `GEHALTS_MARKT` (eine Stelle zum Drehen).
 */

export const GEHALTS_MARKT = {
  /** Wesen: Geldsinn 0 bis 1 (0,5 = neutral) ergibt −10 % bis +15 %. */
  wesenMin: -0.1,
  wesenMax: 0.15,
  /** Reiz des Klubs: je 1,0 Prestige-Lücke (Anspruch minus Prestige) zahlt der Spieler 50 % mehr, bei Überhang nur 33 % weniger. Gewicht je Geldsinn unten. */
  reizAufschlag: 0.5,
  reizRabatt: 0.33,
  /** Wer nur aufs Geld sieht, gibt auf Prestige weniger: Gewicht 1,2 (Geldsinn 0) bis 0,6 (Geldsinn 1). */
  prestigeGewichtMax: 1.2,
  prestigeGewichtMin: 0.6,
  /** Eine zweite Liga zählt für das Prestige nur zu diesem Anteil (Konzept 17.3). */
  zweiteLigaGewicht: 0.6,
  /** Aufschlag eines frisch Vertragslosen: Sockel + Geldsinn-Teil + Ablösefrei-Teil (der Spieler holt einen Teil der gesparten Ablöse über Gehalt zurück, mäßig). */
  freiSockel: 0.08,
  freiGeldsinn: 0.08,
  ablosefreiMax: 0.08,
  /** Ablösefrei-Teil wächst mit dem Marktwert von `ablosefreiAb` bis `ablosefreiVoll`. */
  ablosefreiAb: 20,
  ablosefreiVoll: 60,
  /** Lernen: je Fenster so viel vom Abstand zum Ziel; das Ziel liegt nie unter der Untergrenze (Anteil am Grundgehalt). */
  lernAnteil: 0.75,
  untergrenze: 0.9,
  /** Zahlungsbereitschaft über dem Leistungswert: bis +25 % bei vollem Bedarf, bis +15 % bei sehr voller Kasse (im Benchmark eingestellt, 20.12.). */
  zbBedarf: 0.25,
  zbKasse: 0.15,
  /** Haltewert: ein Klub zahlt für den EIGENEN wertvollen Spieler bis zu +80 % mehr Zahlungsbereitschaft (von Marktwert 20 bis 60, im Benchmark auf Frei-Anteil ≤ 4 % eingestellt), damit er nicht ablösefrei geht. Gewicht, keine Kappe. */
  halteMax: 0.8,
  halteAb: 20,
  halteVoll: 60,
  /** Wertvoll im Sinn der Halte-Regel: ab diesem Marktwert verkauft ein Klub im letzten Vertragsjahr lieber, als den Spieler ablösefrei zu verlieren. */
  wertvollAb: 30,
  /** Schwung: je Rating-Punkt Zuwachs über `schwungAb` in zwei Saisons 1,5 %, höchstens +15 %. */
  schwungAb: 3,
  schwungJePunkt: 0.015,
  schwungMax: 0.15,
  /** Unzufrieden, wenn das Gehalt unter diesem Anteil der heutigen Forderung liegt (Geldsinnige empfindlicher). */
  unzufriedenBei: 0.8,
  unzufriedenBeiGeldsinn: 0.88,
} as const;

const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Geldsinn 0 bis 1 aus Loyalität, Rampenlicht und Ehrgeiz (Persönlichkeitswerte 0 bis 100; fehlend = 50). */
export function geldSinnVon(p: Partial<Record<"EHR" | "LOY" | "RAM" | "TEA", number>>): number {
  const w = (x: number | undefined) => klemme((x ?? 50) / 100, 0, 1);
  return klemme(0.45 * (1 - w(p.LOY)) + 0.3 * w(p.RAM) + 0.25 * w(p.EHR), 0, 1);
}

/** Wesen-Aufschlag: Geldsinn 0,5 neutral, 0 gibt −10 %, 1 gibt +15 %. */
export function wesenAufschlagFuer(geldSinn: number): number {
  const g = klemme(geldSinn, 0, 1);
  return g < 0.5 ? GEHALTS_MARKT.wesenMin * (1 - 2 * g) : GEHALTS_MARKT.wesenMax * (2 * g - 1);
}

/** Prestige eines Klubs 0 bis 1 = Ruf (0 bis 1) × Stärke der Liga (0 bis 1), eine zweite Liga zählt zu 60 %. */
export function klubPrestigeFuer(ruf01: number, ligaStaerke01: number, zweiteLiga: boolean): number {
  return klemme(ruf01, 0, 1) * klemme(ligaStaerke01, 0, 1) * (zweiteLiga ? GEHALTS_MARKT.zweiteLigaGewicht : 1);
}

/** Reiz des Klubs: Anspruch des Spielers (0 bis 1, sein Rang in der Welt) gegen das Prestige des Klubs. Positiv = Aufschlag, negativ = Rabatt. */
export function klubReizFuer(anspruch01: number, prestige01: number, geldSinn: number): number {
  const luecke = klemme(anspruch01, 0, 1) - klemme(prestige01, 0, 1);
  const gewicht = GEHALTS_MARKT.prestigeGewichtMax - (GEHALTS_MARKT.prestigeGewichtMax - GEHALTS_MARKT.prestigeGewichtMin) * klemme(geldSinn, 0, 1);
  return gewicht * (luecke > 0 ? GEHALTS_MARKT.reizAufschlag : GEHALTS_MARKT.reizRabatt) * luecke;
}

/** Aufschlag eines frisch Vertragslosen (vor dem Lernen): Sockel + Geldsinn + Ablösefrei-Teil nach Marktwert. */
export function freiStartAufschlagFuer(marktwert: number, geldSinn: number): number {
  const t = klemme((marktwert - GEHALTS_MARKT.ablosefreiAb) / (GEHALTS_MARKT.ablosefreiVoll - GEHALTS_MARKT.ablosefreiAb), 0, 1);
  return GEHALTS_MARKT.freiSockel + GEHALTS_MARKT.freiGeldsinn * klemme(geldSinn, 0, 1) + GEHALTS_MARKT.ablosefreiMax * t;
}

/**
 * Wachstumsfaktor (Vorschlag aus `docs/design/entfaltung-einsatz-20-12.md`, 20.12.): wer schnell wächst und noch viel Luft nach oben hat, erwartet mehr.
 * Aus dem Entwicklungstyp (Wunder, Blitz, Schnell bis Langsam) und der Lücke zwischen Potenzial und Leistung, ohne Sprung (0,7 bis 1,3 je Lücke).
 */
const ENTWICKLUNG_WACHSTUM: Readonly<Record<string, number>> = { wunder: 1.4, blitz: 1.3, schnell: 1.15, normal: 1, spaet: 0.9, langsam: 0.8 };
export function wachstumsFaktorFuer(entwicklung: string | null | undefined, potenzialLuecke: number): number {
  const typ = ENTWICKLUNG_WACHSTUM[entwicklung ?? "normal"] ?? 1;
  return typ * klemme(0.7 + Math.max(0, potenzialLuecke) / 40, 0.7, 1.3);
}

/** Schwung: Rating-Zuwachs der letzten zwei Saisons, über `schwungAb` je Punkt 1,5 %, höchstens +15 %, mal Wachstumsfaktor (Standard 1). */
export function schwungAufschlagFuer(ratingZuwachs: number, wachstumsFaktor = 1): number {
  return klemme(Math.max(0, ratingZuwachs - GEHALTS_MARKT.schwungAb) * GEHALTS_MARKT.schwungJePunkt * wachstumsFaktor, 0, GEHALTS_MARKT.schwungMax);
}

export type ForderungMarktEingabe = {
  /** Grundgehalt des Spielers (Leistung, Ruf) schon mal weltweitem Lohnindex. */
  grundgehalt: number;
  geldSinn: number;
  anspruch01: number;
  prestige01: number;
  /** Standzeit-Faktor aus dem Lernen am Markt (1 = nichts gelernt; frisch Vertragslose starten bei 1 + Startaufschlag). */
  standFaktor?: number;
  ratingZuwachs?: number;
  /** Aus `wachstumsFaktorFuer`; fehlt = 1. */
  wachstumsFaktor?: number;
};

export type ForderungMarktErgebnis = {
  forderung: number;
  wesen: number;
  reiz: number;
  schwung: number;
  standFaktor: number;
};

/** REGEL 1: die Forderung dieses Spielers an diesen Klub. Kein harter Deckel; die Faktoren sind selbst begrenzt. */
export function forderungMarktFuer(e: ForderungMarktEingabe): ForderungMarktErgebnis {
  const wesen = wesenAufschlagFuer(e.geldSinn);
  const reiz = klubReizFuer(e.anspruch01, e.prestige01, e.geldSinn);
  const schwung = schwungAufschlagFuer(e.ratingZuwachs ?? 0, e.wachstumsFaktor ?? 1);
  const standFaktor = e.standFaktor ?? 1;
  return { forderung: e.grundgehalt * (1 + wesen) * (1 + reiz) * (1 + schwung) * standFaktor, wesen, reiz, schwung, standFaktor };
}

export type MarktgehaltSpanne = { unten: number; mitte: number; oben: number };

/**
 * MARKTGEHALT ALS SPANNE (Schritt 4 des Gehaltskonzepts, 20.12.): was ein neuer Vertrag dieses Spielers kosten kann. `mitte` ist das Marktgehalt (Grundgehalt aus Kurve und Lohnklassen), `unten` der
 * Treue (Wesen-Abschlag, `wesenMin`), `oben` der Gierige (`wesenMax`) bei einem Klub mit dem geringsten Prestige der Welt, dazu dessen Reiz-Aufschlag (ein Star bei einem kleinen Klub verlangt mehr; nie ein
 * Abschlag nach oben). Keine neue Zahl: alles aus den Regeln 1. Der laufende Vertrag bleibt fest; die Erwartung (Vertrag gegen Spanne) ist Schritt 5.
 */
export function marktgehaltSpanneFuer(e: { grundgehalt: number; anspruch01: number; kleinstesPrestige01: number }): MarktgehaltSpanne {
  const reizOben = Math.max(0, klubReizFuer(e.anspruch01, e.kleinstesPrestige01, 1));
  return {
    unten: e.grundgehalt * (1 + GEHALTS_MARKT.wesenMin),
    mitte: e.grundgehalt,
    oben: e.grundgehalt * (1 + GEHALTS_MARKT.wesenMax) * (1 + reizOben),
  };
}

/** Haltewert-Aufschlag auf die Zahlungsbereitschaft für den eigenen Spieler (0 bis `halteMax`, wächst mit dem Marktwert). */
export function halteAufschlagFuer(marktwert: number): number {
  return GEHALTS_MARKT.halteMax * klemme((marktwert - GEHALTS_MARKT.halteAb) / (GEHALTS_MARKT.halteVoll - GEHALTS_MARKT.halteAb), 0, 1);
}

export type ZahlungsbereitschaftEingabe = {
  /** Was der Spieler nach Leistung wert ist (Grundgehalt ohne Aufschläge). */
  leistungsGehalt: number;
  /** Bedarf des Klubs an diesem Spieler 0 bis 1 (Lücke im Kader, Aufwertung der Top 6). */
  bedarf01: number;
  /** Kasse über der Rücklage im Verhältnis zu den Einnahmen, 0 bis 1 (sehr voll = 1). */
  kasse01: number;
  /** Freier Gehaltsraum des Klubs (Budget minus Gehaltssumme). */
  raum: number;
  /** Nur für den eigenen Spieler bei der Verlängerung: `halteAufschlagFuer(marktwert)`; fehlt = 0. */
  halte?: number;
};

/** REGEL 2: bis zu welchem Gehalt dieser Klub diesen Spieler holen würde. Nie über dem freien Raum, nie hoch über dem Leistungswert. */
export function zahlungsbereitschaftFuer(e: ZahlungsbereitschaftEingabe): number {
  const nutzen = e.leistungsGehalt * (1 + GEHALTS_MARKT.zbBedarf * klemme(e.bedarf01, 0, 1) + GEHALTS_MARKT.zbKasse * klemme(e.kasse01, 0, 1) + (e.halte ?? 0));
  return Math.max(0, Math.min(e.raum, nutzen));
}

/**
 * REGEL 3: Lernen am Markt. `standFaktor` ist der heutige Faktor des Vertragslosen (≥ 1 nach Start), `besteZbVerhaeltnis` die beste wirkliche
 * Zahlungsbereitschaft aller Klubs im Verhältnis zu seinem Grundgehalt (null = niemand kann zahlen). Er senkt weich zum Ziel, nie darunter, nie unter die
 * Untergrenze. Er steigt hier nie (steigen lässt ihn nur der Schwung oder ein neuer Markt).
 */
export function lerneAmMarkt(standFaktor: number, besteZbVerhaeltnis: number | null): number {
  const ziel = Math.max(GEHALTS_MARKT.untergrenze, besteZbVerhaeltnis ?? GEHALTS_MARKT.untergrenze);
  if (standFaktor <= ziel) return standFaktor;
  return standFaktor - GEHALTS_MARKT.lernAnteil * (standFaktor - ziel);
}

/** REGEL 4: unzufrieden, wenn der Vertrag deutlich unter der heutigen Forderung liegt (Geldsinnige schon bei kleinerem Abstand). */
export function unzufriedenMitGehalt(gehalt: number, heutigeForderung: number, geldSinn: number): { luecke: number; unzufrieden: boolean } {
  if (!(heutigeForderung > 0) || !(gehalt >= 0)) return { luecke: 0, unzufrieden: false };
  const schwelle = GEHALTS_MARKT.unzufriedenBei + (GEHALTS_MARKT.unzufriedenBeiGeldsinn - GEHALTS_MARKT.unzufriedenBei) * klemme(geldSinn, 0, 1);
  return { luecke: 1 - gehalt / heutigeForderung, unzufrieden: gehalt < schwelle * heutigeForderung };
}
