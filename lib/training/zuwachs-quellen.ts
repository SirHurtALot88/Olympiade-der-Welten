/**
 * ZUWACHS NACH QUELLE (Chris, 21.12.): woher die Attributpunkte eines Spielers kommen. Reine Anzeige-Rechnung, schreibt nichts in den Spielstand
 * und ändert keine Wertung.
 *
 * Die Engine rechnet je Spieltag (`berechneSpieltagsZuwachs` + `fuehreTagZusammen`) drei Summen: Training T (>= 0), Leistung L (Einsätze in
 * Disziplinen, mit Vorzeichen) und Abbau A (>= 0). Hier wird T und A weiter zerlegt, ohne die Summe zu verändern:
 *
 *  - Training T = Grundbudget × Faktoren. Die Faktoren (Intensität, Wunsch, Vorliebe, Fokus, Team-Schwerpunkt; Trainingszentrum, Spezialtrakt,
 *    Akademie; Potenzial, Wesenszüge; Team-Ausrichtung) multiplizieren sich. Der Anteil JEDES Faktors am Mehr über dem nackten Grundbudget
 *    wird nach Logarithmen verteilt (ln f / ln Produkt): bei einem einzigen Faktor bekommt er alles, bei mehreren gerecht nach Größe. Faktoren
 *    unter 1 (z. B. ungeliebte Disziplin) ziehen entsprechend ab. Die Summe aller Teile ist wieder genau T.
 *  - Entfaltung (junge Spieler mit Luft zum Potenzial) kommt als eigener Posten aus `entfaltungTag`, nicht aus den Faktoren.
 *  - Abbau A = Altersabbau + übriger Abbau (Grundabbau, Marktwert-Druck, Belastung).
 *
 * Die Zerlegung gilt für die Prognose bis Saisonende (`prognostiziereSaisonEntwicklung`); für bereits gebuchte Spieltage gibt es im Verlauf nur
 * T / L / A, keine feinere Aufteilung.
 */

/** Alle Multiplikatoren, die in das Trainingsbudget eines Spieltags eingehen (1 = keine Wirkung). */
export type TrainingsFaktoren = {
  /** Intensität, Wunsch-Passung, Überlastung, Vorliebe, Fokus (alles, was im Spieltagsbudget vor den Gebäuden steckt). */
  budget: number;
  /** Basis-Routenbonus (Team-Schwerpunkt passt zur Route des Spielers), ohne Spezialtrakt. */
  routeBasis: number;
  /** Aufschlag des Spezialtrakts über dem Basis-Routenbonus. */
  spezialtrakt: number;
  /** Trainingszentrum (Stufe × Effizienz). */
  zentrum: number;
  /** Akademie (nur Low-Tier-Spieler). */
  akademie: number;
  /** Team-Ausrichtung (Entwicklungsneigung der Teamidentität). */
  team: number;
  /** Potenzial-Beschleuniger. */
  potenzial: number;
  /** Wesenszüge (Trait-Signal). */
  wesenszuege: number;
};

/** Was die Rechnung eines Spieltags über die Herkunft ihrer Zahlen weiß. */
export type TagesQuellen = {
  faktoren: TrainingsFaktoren;
  /** Anteil der Entfaltung (0..1) am Zuwachs des Tages vor der Saison-Kappe. */
  entfaltungAnteil: number;
  /** Anteil des Altersabbaus (0..1) am Abbau des Tages. */
  abbauAlterAnteil: number;
  /** Was die Obergrenze (Potenzial-Decke) an Profil-Attributen des Tages weggenommen hat (>= 0). */
  deckeVerlust: number;
  /**
   * Wachstumsformel: die Faktoren auf den Zuwachs dieses Tages (`alter` mit Lerntempo, Potenzialbremse) und, nur fuer die Anzeige der Rechnung (`wachstums-rechnung.ts`),
   * die Mengen Training und Grundentwicklung VOR den Faktoren.
   */
  formel?: { alter: number; potenzial: number; lerntempo?: number; ansehen?: number; jeSpiel?: true; roh?: { training: number; grund: number } };
};

/** Summen der Quellen über ein Fenster (alle in Attributpunkten). */
export type ZuwachsQuellen = {
  /** Einsätze in Disziplinen (Leistung, mit Vorzeichen). */
  einsaetze: number;
  /** Training selbst: Grundbudget, Intensität, Wunsch, Vorliebe, Fokus, Team-Schwerpunkt. */
  training: number;
  /** Einrichtung: Trainingszentrum, Spezialtrakt, Akademie. */
  einrichtung: number;
  /** Anlage: Potenzial und Wesenszüge. */
  anlage: number;
  /** Team-Ausrichtung. */
  team: number;
  /** Entfaltung junger Spieler. */
  entfaltung: number;
  /** Abbau durch Alter (>= 0, wirkt negativ). */
  abbauAlter: number;
  /** Übriger Abbau (>= 0, wirkt negativ). */
  abbauRest: number;
  /** Was die Potenzial-Decke zusätzlich weggenommen hat (nicht in der Summe). */
  deckeVerlust: number;
  /** Wachstumsformel (22.12.): die Faktoren Alter (mit Lerntempo) und Potenzial, die schon in Training, Leistung und Grundentwicklung stecken. */
  formel?: { alter: number; potenzial: number; lerntempo?: number; ansehen?: number; jeSpiel?: true };
};

export type QuelleId = "einsaetze" | "training" | "einrichtung" | "anlage" | "team" | "entfaltung" | "abbauAlter" | "abbauRest";

export type QuellenZeile = {
  id: QuelleId;
  label: string;
  /** Erklärung für den Hover. */
  erklaerung: string;
  /** Punkte mit Vorzeichen (Abbau negativ). */
  punkte: number;
  /** Anteil an allen Zuwächsen in Prozent (nur positive Quellen), sonst `null`. */
  prozent: number | null;
};

const LEER: ZuwachsQuellen = {
  einsaetze: 0,
  training: 0,
  einrichtung: 0,
  anlage: 0,
  team: 0,
  entfaltung: 0,
  abbauAlter: 0,
  abbauRest: 0,
  deckeVerlust: 0,
};

const IMMER_ZEIGEN = new Set<QuelleId>(["einsaetze", "training", "einrichtung"]);

export function leereQuellen(): ZuwachsQuellen {
  return { ...LEER };
}

function ln(faktor: number): number {
  return faktor > 0 && Number.isFinite(faktor) ? Math.log(faktor) : 0;
}

/**
 * Zerlegt Training und Abbau EINES Spieltags und addiert auf `summe`.
 * `t` = gebuchtes Training des Tages inklusive Entfaltung (Summe der Attribute), `l` = gebuchte Leistung (mit Vorzeichen), `a` = gebuchter Abbau.
 */
export function addiereTagesQuellen(summe: ZuwachsQuellen, tag: { t: number; l: number; a: number }, quellen: TagesQuellen): void {
  const f = quellen.faktoren;
  const entfaltung = Math.max(0, Math.min(1, quellen.entfaltungAnteil)) * tag.t;
  const trainingGesamt = tag.t - entfaltung;
  const lnBudget = ln(f.budget) + ln(f.routeBasis);
  const lnEinrichtung = ln(f.zentrum) + ln(f.spezialtrakt) + ln(f.akademie);
  const lnAnlage = ln(f.potenzial) + ln(f.wesenszuege);
  const lnTeam = ln(f.team);
  const lnGesamt = lnBudget + lnEinrichtung + lnAnlage + lnTeam;
  summe.entfaltung += entfaltung;
  if (Math.abs(lnGesamt) < 1e-9) {
    summe.training += trainingGesamt;
  } else {
    const produkt = Math.exp(lnGesamt);
    const mehr = trainingGesamt * (1 - 1 / produkt);
    summe.training += trainingGesamt - mehr + (mehr * lnBudget) / lnGesamt;
    summe.einrichtung += (mehr * lnEinrichtung) / lnGesamt;
    summe.anlage += (mehr * lnAnlage) / lnGesamt;
    summe.team += (mehr * lnTeam) / lnGesamt;
  }
  summe.einsaetze += tag.l;
  const alter = Math.max(0, Math.min(1, quellen.abbauAlterAnteil)) * tag.a;
  summe.abbauAlter += alter;
  summe.abbauRest += tag.a - alter;
  summe.deckeVerlust += Math.max(0, quellen.deckeVerlust);
  if (quellen.formel) summe.formel = { alter: quellen.formel.alter, potenzial: quellen.formel.potenzial, lerntempo: quellen.formel.lerntempo, ...(quellen.formel.ansehen ? { ansehen: quellen.formel.ansehen } : {}), ...(quellen.formel.jeSpiel ? { jeSpiel: true as const } : {}) };
}

function r2(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Netto der Quellen (Zuwächse minus Abbau), entspricht T + L − A der Prognose. */
export function quellenNetto(q: ZuwachsQuellen): number {
  return r2(q.einsaetze + q.training + q.einrichtung + q.anlage + q.team + q.entfaltung - q.abbauAlter - q.abbauRest);
}

const TEXTE: Record<QuelleId, { label: string; erklaerung: string }> = {
  einsaetze: {
    label: "Leistung in Disziplinen (gegen Erwartung)",
    erklaerung: "Spielt er unter Erwartung, kostet das Punkte; spielt er darüber, bringt es welche. Je Spieltag aus den echten Ergebnissen, für die Zukunft als Erwartung.",
  },
  training: {
    label: "Training selbst",
    erklaerung: "Grundbudget des Spieltags mit Intensität (Leicht, Mittel, Hart), Wunsch-Passung, Vorliebe für die Disziplin, Fokus und Schwerpunkt des Teams.",
  },
  einrichtung: {
    label: "Einrichtung",
    erklaerung: "Trainingszentrum, Spezialtrakt und Akademie legen auf das Training des Spielers einen Aufschlag. Gezeigt ist nur der Teil, den die Gebäude zusätzlich bringen.",
  },
  anlage: {
    label: "Anlage",
    erklaerung: "Der Potenzial-Beschleuniger (viel Luft nach oben, schnelleres Lernen) und die Wesenszüge des Spielers.",
  },
  team: {
    label: "Team-Ausrichtung",
    erklaerung: "Die Entwicklungslinie, die das Team durch Identität und Führung vorgibt.",
  },
  entfaltung: {
    label: "Entfaltung",
    erklaerung: "Junge Spieler mit Luft zum Potenzial wachsen zusätzlich von selbst; Hart bringt mehr als Mittel, Mittel mehr als Leicht.",
  },
  abbauAlter: {
    label: "Alter",
    erklaerung: "Der Körper baut mit dem Alter ab, je nach Verlaufstyp früher oder später.",
  },
  abbauRest: {
    label: "Übriger Abbau",
    erklaerung: "Grundabbau aller Attribute, Marktwert-Druck und Belastung.",
  },
};

const TEXTE_JE_SPIEL: Partial<Record<QuelleId, { label: string; erklaerung: string }>> = {
  einsaetze: {
    label: "Leistung (Spiel für Spiel)",
    erklaerung: "Je Einsatz (die ersten 15 der Saison zählen). Ein starkes Spiel (weit vorn, besser als erwartet) bringt viel, ein schwaches nur wenig.",
  },
};

/** Texte, wenn die Wachstumsformel gilt: Leistung nach MVS-Rang (nie negativ), statt Entfaltung eine kleine Grundentwicklung. */
const TEXTE_FORMEL: Partial<Record<QuelleId, { label: string; erklaerung: string }>> = {
  einsaetze: {
    label: "Leistung (Rang in seiner Klasse)",
    erklaerung: "Je Einsatz (die ersten 15 der Saison zählen). Wer im Market Value Score in seiner Marktwert-Klasse weit oben steht, bekommt mehr, wer unten steht, weniger.",
  },
  anlage: {
    label: "Anlage",
    erklaerung: "Die Wesenszüge des Spielers.",
  },
  entfaltung: {
    label: "Grundentwicklung",
    erklaerung: "Kleiner Zuwachs, den jeder Spieler von selbst bekommt, auch ohne Einsatz und ohne Team.",
  },
};

/**
 * Zeilen der Anzeige: zuerst die Quellen mit Zuwachs (nach Größe), dann negative Posten. Prozent = Anteil an der Summe aller positiven Quellen.
 * Einsätze, Training und Einrichtung stehen immer da (auch mit 0, dann sieht man: kein Gebäude, keine Einsätze); die übrigen Posten entfallen ohne Wirkung (|Punkte| < 0,005).
 */
export function quellenZeilen(q: ZuwachsQuellen): QuellenZeile[] {
  const roh: Array<[QuelleId, number]> = [
    ["einsaetze", q.einsaetze],
    ["training", q.training],
    ["einrichtung", q.einrichtung],
    ["anlage", q.anlage],
    ["team", q.team],
    ["entfaltung", q.entfaltung],
    ["abbauAlter", -q.abbauAlter],
    ["abbauRest", -q.abbauRest],
  ];
  const positivSumme = roh.reduce((s, [, p]) => s + Math.max(0, p), 0);
  return roh
    .filter(([id, p]) => IMMER_ZEIGEN.has(id) || Math.abs(p) >= 0.005)
    .map(([id, p]) => ({
      id,
      label: ((q.formel?.jeSpiel && TEXTE_JE_SPIEL[id]) || (q.formel && TEXTE_FORMEL[id]) || TEXTE[id]).label,
      erklaerung: ((q.formel?.jeSpiel && TEXTE_JE_SPIEL[id]) || (q.formel && TEXTE_FORMEL[id]) || TEXTE[id]).erklaerung,
      punkte: r2(p),
      prozent: p > 0 && positivSumme > 0 ? Math.round((p / positivSumme) * 1000) / 10 : null,
    }))
    .sort((a, b) => {
      if ((a.punkte >= 0) !== (b.punkte >= 0)) return a.punkte >= 0 ? -1 : 1;
      return Math.abs(b.punkte) - Math.abs(a.punkte);
    });
}

/** Ein schon gebuchter Spieltag so, wie ihn der Trainingsverlauf kennt (Summen über die Attribute, `a` und `t` >= 0, `l` mit Vorzeichen). */
export type GebuchterTag = { t: number; l: number; a: number };

/**
 * Quellen der schon gebuchten Spieltage (Chris, 21.12.: gebucht plus Prognose auf derselben Basis). Der Verlauf kennt je Tag nur T, L und A;
 * T und A werden hier mit den heutigen Faktoren (`referenz`, erster Prognose-Tag) aufgeteilt. Ohne Referenz (kein Training mehr bis Saisonende)
 * bleibt T beim Posten „Training selbst“. Einsätze und die Summen T, L, A sind exakt die gebuchten. Nur Anzeige.
 */
export function gebuchteQuellen(tage: readonly GebuchterTag[], referenz: TagesQuellen | null): ZuwachsQuellen {
  const summe = leereQuellen();
  const neutral: TagesQuellen = {
    faktoren: { budget: 1, routeBasis: 1, spezialtrakt: 1, zentrum: 1, akademie: 1, team: 1, potenzial: 1, wesenszuege: 1 },
    entfaltungAnteil: 0,
    abbauAlterAnteil: 0,
    deckeVerlust: 0,
  };
  const basis = referenz ?? neutral;
  for (const tag of tage) addiereTagesQuellen(summe, tag, { ...basis, deckeVerlust: 0 });
  summe.deckeVerlust = 0;
  return summe;
}

/** Summe zweier Quellen-Blöcke (gebucht plus Prognose = Saison). */
export function addiereQuellen(a: ZuwachsQuellen, b: ZuwachsQuellen): ZuwachsQuellen {
  return {
    einsaetze: a.einsaetze + b.einsaetze,
    training: a.training + b.training,
    einrichtung: a.einrichtung + b.einrichtung,
    anlage: a.anlage + b.anlage,
    team: a.team + b.team,
    entfaltung: a.entfaltung + b.entfaltung,
    abbauAlter: a.abbauAlter + b.abbauAlter,
    abbauRest: a.abbauRest + b.abbauRest,
    deckeVerlust: a.deckeVerlust + b.deckeVerlust,
    ...(b.formel || a.formel ? { formel: b.formel ?? a.formel } : {}),
  };
}

const VORZEICHEN: Record<QuelleId, (q: ZuwachsQuellen) => number> = {
  einsaetze: (q) => q.einsaetze,
  training: (q) => q.training,
  einrichtung: (q) => q.einrichtung,
  anlage: (q) => q.anlage,
  team: (q) => q.team,
  entfaltung: (q) => q.entfaltung,
  abbauAlter: (q) => -q.abbauAlter,
  abbauRest: (q) => -q.abbauRest,
};

export type QuellenZeileSaison = QuellenZeile & {
  /** Davon schon gebucht (mit Vorzeichen). */
  gebucht: number;
  /** Davon noch Prognose bis Saisonende (mit Vorzeichen). `punkte` = gebucht + prognose. */
  prognose: number;
};

/** Zeilen der Anzeige für die ganze Saison: Summe aus gebucht und Prognose, je Zeile mit beiden Teilen. */
export function quellenZeilenSaison(gebucht: ZuwachsQuellen, prognose: ZuwachsQuellen): QuellenZeileSaison[] {
  return quellenZeilen(addiereQuellen(gebucht, prognose)).map((zeile) => ({
    ...zeile,
    gebucht: r2(VORZEICHEN[zeile.id](gebucht)),
    prognose: r2(VORZEICHEN[zeile.id](prognose)),
  }));
}
