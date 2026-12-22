/**
 * WACHSTUMSKURVE (22.12., Stempel `wachstumsBremse`, Doku `docs/regeln/wachstums-bremse.md`). Rein, ohne Spielstand.
 * Chris 22.12.: "max target 5 staerke pro season fuer ausnahmetalente 4 sind stark 3 sind gut aber hinten raus muesste es auch mal wieder runter gehen" und
 * "dass der schnitt der reinen attribute nicht 80 irgendwann uebersteigt". Mass ist der ECHTE Schnitt der zwoelf Attribute (Datenbank-Skala), auch in gestreckten Spielen.
 *
 * Jeder Spieler hat eine Zielhoehe aus dem Grundschnitt der Datenbank, der Talentart und (nur Ausnahmetalente) dem Potenzial; sie bleibt unter `ende`; in der Buchung kommt der Schnitt damit nicht dauerhaft ueber 80. Vom Zuwachs aus Training und
 * Einsatz kommt der Anteil `q` aus dem Abstand zur Zielhoehe an: viel Training bringt anteilig mehr, nahe an der Zielhoehe wird es wenig. Darueber liegt eine weiche Grenze
 * beim Tempo je Saison (Talent und Zielhoehe: etwa 3 gut, 4 stark, 5 Ausnahme), kein Deckel. Der Altersabbau bleibt der von "neu8".
 */
export const WACHSTUMS_KURVE = {
  /** Zielhoehe = Grundschnitt x `faktor` x Talent + `aufstieg` x (`aufstiegBis` - Grundschnitt) fuer schwache Grundwerte, ab `weichAb` weich gegen `ende`. */
  ziel: { faktor: 1.14, aufstieg: 0.3, aufstiegBis: 60, weichAb: 78, ende: 81 },
  /** Ausnahmetalente: Potenzial ab `abPotenzial` hebt die Zielhoehe auf mindestens `ziel`. */
  ausnahme: { abPotenzial: 90, ziel: 79.5 },
  /** Ankommender Anteil: (Abstand zur Zielhoehe / `spanne`) hoch `form`, zwischen `rest` (kein Deckel) und `hoechstens`; ab `bisAlter` + 1 nur noch `rest`. */
  anteil: { spanne: 10, form: 1, hoechstens: 1.8, rest: 0.01, bisAlter: 29 },
  /**
   * Weiche Grenze des Tempos (Schnitt je Saison, Talentart obenauf): voll bei Zielhoehe ab `vollAb`, darunter anteilig bis `mindestens`; dazu der Anteil nach Alter [bis Alter, Anteil].
   * Nahe an der Zielhoehe hoechstens `jeAbstand` x Abstand (mindestens `nahMindestens`).
   * Frei bis `frei` x Tempo, dann ausgleitend auf (`frei` + `weite`) x Tempo; darueber bleibt `rest` vom Zuwachs.
   */
  tempo: { jeSaison: 4.5, frei: 0.85, weite: 0.25, rest: 0.02, vollAb: 78, mindestens: 0.7, jeAbstand: 0.8, nahMindestens: 0.3, alter: [[23, 1], [26, 0.8], [Infinity, 0.6]] as ReadonlyArray<readonly [number, number]> },
  /** Talentart: [Faktor auf die Zielhoehe, Faktor auf das Tempo]. */
  talent: { wunder: [1.04, 1.2], blitz: [1.02, 1.1], schnell: [1.01, 1.05], normal: [1, 1], langsam: [0.99, 0.85], stockend: [0.97, 0.7] } as Record<string, readonly [number, number]>,
};

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

/** DAS Mass der Kurve: der schlichte Schnitt der zwoelf Attribute (nicht der Gesamtwert aus `gesamtwertAusAttributen`, der liegt rund 8 Punkte darueber). */
export function reinerSchnitt(werte: Partial<Record<string, number>>): number {
  return ATTRIBUTE.reduce((s, a) => s + (werte[a] ?? 0), 0) / ATTRIBUTE.length;
}

const talentVon = (talent: string | null | undefined): readonly [number, number] => WACHSTUMS_KURVE.talent[talent ?? "normal"] ?? WACHSTUMS_KURVE.talent.normal!;

/** Die Hoehe, auf die ein Spieler zulaeuft (Schnitt der zwoelf Attribute, immer unter `ende`). */
export function zielSchnitt(grund: number, talent?: string | null, potenzial?: number | null): number {
  const { faktor, aufstieg, aufstiegBis, weichAb, ende } = WACHSTUMS_KURVE.ziel;
  const basis = grund * faktor * talentVon(talent)[0] + aufstieg * Math.max(0, aufstiegBis - grund);
  const roh = (potenzial ?? 0) >= WACHSTUMS_KURVE.ausnahme.abPotenzial ? Math.max(basis, WACHSTUMS_KURVE.ausnahme.ziel) : basis;
  return roh <= weichAb ? roh : weichAb + (ende - weichAb) * (1 - Math.exp(-(roh - weichAb) / (ende - weichAb)));
}

/** Was die Kurve einem Spieler fuer die Saison vorgibt. */
export type WachstumsZiel = {
  /** Ankommender Anteil am Zuwachs aus Training und Einsatz. */
  anteil: number;
  /** Weiche Tempogrenze als Netto der zwoelf Attribute je Saison (alte Skala). */
  tempo: number;
};

/**
 * Anteil und Tempo einer Saison. `schnitt` und `grund` sind ECHTE Schnitte (Datenbank-Skala). In gestreckten Spielen ist `skala` der Streckungsfaktor der Netto-Budgets und
 * `aufSpielSkala` die Abbildung echter Schnitt -> gespeicherter Schnitt; ohne Streckung fehlen beide Wirkungen (1 und Identitaet).
 */
export function wachstumsZiel(input: { schnitt: number; alter: number; grund: number; talent?: string | null; potenzial?: number | null; skala: number; aufSpielSkala?: (echt: number) => number }): WachstumsZiel {
  const { spanne, form, hoechstens, rest, bisAlter } = WACHSTUMS_KURVE.anteil;
  const ziel = zielSchnitt(input.grund, input.talent, input.potenzial);
  const abstand = ziel - input.schnitt;
  const anteil = input.alter > bisAlter ? rest : Math.max(rest, Math.min(hoechstens, Math.pow(Math.max(0, abstand) / spanne, form)));
  const { jeSaison, alter, vollAb, mindestens, jeAbstand, nahMindestens } = WACHSTUMS_KURVE.tempo;
  const nachAlter = (alter.find(([bis]) => input.alter <= bis) ?? alter.at(-1)!)[1];
  const nachHoehe = Math.max(mindestens, Math.min(1, ziel / vollAb));
  // Nahe an der Zielhoehe wird auch das Tempo klein, sonst traegt viel Zuwachs (Potenzial 99) glatt darueber hinaus.
  const schnittJeSaison = Math.min(jeSaison * nachAlter * nachHoehe * talentVon(input.talent)[1], Math.max(nahMindestens, jeAbstand * Math.max(0, abstand)));
  const zu = input.aufSpielSkala ?? ((x: number) => x);
  return { anteil, tempo: (12 * (zu(input.schnitt + schnittJeSaison) - zu(input.schnitt))) / input.skala };
}

/** Tagesfaktor aus dem bisherigen Netto der Saison. */
export function kurvenFaktor(nettoBisher: number, ziel: WachstumsZiel): number {
  const { frei, weite, rest } = WACHSTUMS_KURVE.tempo;
  const s = frei * ziel.tempo;
  return ziel.anteil * (nettoBisher <= s ? 1 : Math.max(rest, 1 - (nettoBisher - s) / (weite * ziel.tempo)));
}

/** Saisonsumme nach der Bremse, wenn ungebremst `netto` herauskaeme (dieselbe Kurve wie der Tagesfaktor, geschlossen gerechnet). */
export function kurvenWeich(netto: number, ziel: WachstumsZiel): number {
  const { frei, weite, rest } = WACHSTUMS_KURVE.tempo;
  const y = ziel.anteil * netto;
  const s = frei * ziel.tempo;
  if (y <= s) return y;
  const t = weite * ziel.tempo;
  const x = y - s;
  const knick = -t * Math.log(rest);
  return x <= knick ? s + t * (1 - Math.exp(-x / t)) : s + t * (1 - rest) + rest * (x - knick);
}
