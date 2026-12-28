/**
 * SPIELER-FORM + MORAL ALS KLEINER MODIFIKATOR AUF DIE ARENA-EIGNUNG (Prototyp, 17.11.,
 * docs/design/form-moral-17-11.md). STANDARD AUS.
 *
 * Chris am 17.11.: „können wir für die Spieler sowas wie Form + Moral mit in die Punkte
 * einfließen lassen?" Befund (Dokument oben): Moral ist gespeichert und fortgeschrieben, wirkt
 * aber nur im Legacy-PPS-Pfad (`legacy-score-engine.ts`); die Arena sieht sie nie. Eine
 * Spieler-Form gibt es nicht (`Player.form` steht überall auf 0, nie geschrieben).
 *
 * Diese Datei hält alles Reine an einem Ort, ohne schwere Importe (sie wird vom Arena-Adapter
 * gezogen, der auch im Browser-Bundle liegt):
 *
 *   1. `isFormMoralEnabled()`       der Schalter (Umgebungsvariable, Standard AUS)
 *   2. `calculateFormMoralSignal()` Form + Moral -> Prozent auf die Eignung, hart gedeckelt
 *   3. `advancePlayerForm()`        eine Form-Fortschreibung für EINEN Spieler und EINEN Spieltag
 *   4. `advancePlayerFormState()`   dieselbe, ligaweit aus dem Spielstand (Spieltagsabschluss)
 *   5. `buildFormMoralMultipliers()` Spieler-Id -> Multiplikator für ein Team (Arena-Adapter)
 *   6. `scaleArenaPlayerByMultiplier()` wendet den Multiplikator auf ein `ArenaSpieler`-Objekt an
 *
 * ALLES DETERMINISTISCH AUS DEM SPIELSTAND: keine Zufallsquelle, keine Uhr. Form entsteht aus den
 * bereits gebuchten `playerDisciplinePerformances` des Spieltags (Rang der Leistung gegen Rang der
 * Erwartung `baseValue`), Erschöpfung und Verletzung; Moral ist die gespeicherte
 * `playerMoraleState`-Zahl (die schon Einsatzzeit, Rolle, Training-Wunsch, Teamerfolg und
 * Kapitän enthält, s. `player-morale-service.ts`).
 *
 * WARUM AUF DIE ARENA-EIGNUNG UND NICHT IN DIE ENGINE: dieselbe Schicht wie Formkarten und
 * Intensität (Aufstellungs-/Kader-Adapter). Die Engine bleibt unangetastet; der Wertungs-
 * Fingerabdruck verschiebt sich nicht, solange der Schalter aus ist.
 */
import type { GameState, PlayerFormHistoryEntry, PlayerFormState, PlayerFormVerlaufEintrag, PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { wiedersehenZugaben, type WiedersehenZugabe } from "@/lib/klub/wiedersehen";
import { formRegelFuer } from "@/lib/resolve/form-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { schicksalFormZugaben } from "@/lib/schicksal/schicksal-kern";

/** Neutralpunkt beider Skalen (0..100): Form und Moral liegen im Mittel bei 50. */
export const FORM_MORAL_NEUTRAL = 50;

/**
 * Dosis = Prozent Eignung JE FORM-STUFE (PM-Vorschlag 1,5 %). Form läuft in Stufen -2..+2, wirkt also
 * höchstens +-2 x Dosis; die Moral trägt zusätzlich höchstens +-`MORAL_ANTEIL` x Dosis. Bei 1,5 %:
 * Form +-3 %, Moral +-1 %, zusammen +-4 %.
 */
export const FORM_MORAL_STANDARD_DOSIS_PCT = 1.0;
export const MORAL_ANTEIL = 2 / 3;
/** Form-Punkte (0..100-Skala) je Stufe: 50 -> Stufe 0, 65 -> +1, 80 -> +2. */
export const FORM_PUNKTE_JE_STUFE = 15;
/** Ab dieser Abweichung vom Neutralpunkt ist die Moral voll ausgeschöpft. */
export const MORAL_SAETTIGUNG = 20;
/** Höchste Dosis, die der Schalter zulässt (Sicherung gegen Tippfehler). */
export const FORM_MORAL_MAX_DOSIS_PCT = 4;

/**
 * MORAL UND FORM ZAEHLEN MEHR (26.12., Spur Menschen M10, Teil "staerke" der Regel `menschenRegel`; docs/regeln/menschen.md).
 * Chris: staerker NUR, wenn man beides selbst beeinflussen kann (Ansprache, Versprechen, Formwoche). Nur neue Spiele.
 * Nahe der Mitte eine gerade Linie, am Ende weich auslaufend (kein Deckel). Zahlen sind Vorschlaege und ungemessen.
 *   Form:  2,5 % je Stufe (15 Punkte) um 50, laeuft gegen 5,5 % aus.
 *   Moral: 1,2 % je 10 Punkte um 60 (Liga-Mittel knapp darueber), bei 40 Punkten Abstand knapp 4 %, laeuft gegen 4,5 % aus.
 */
export const FORM_MORAL_STAERKE_TEIL = "staerke";
export const FORM_MORAL_STAERKE_ZAHLEN = {
  form: { jeStufePct: 2.5, maxPct: 5.5 },
  moral: { nullpunkt: 60, jePunktPct: 0.12, maxPct: 4.5 },
} as const;

export function formMoralStaerkeAktiv(gameState: GameState | null | undefined): boolean {
  return menschenTeilAktiv(gameState, FORM_MORAL_STAERKE_TEIL);
}

/** `roh` nahe 0 unveraendert, gegen `max` weich auslaufend (nie erreicht). */
function weicherAnschlag(roh: number, max: number): number {
  return roh / (1 + (roh / max) ** 4) ** 0.25;
}

export type FormMoralSignal = {
  form: number;
  /** Anzeige-Stufe -2..+2 (ganzzahlig); `formStufeStetig` ist der ungerundete Wert. */
  formStufe: number;
  formStufeStetig: number;
  morale: number;
  formPct: number;
  moralePct: number;
  /** Summe, hart gedeckelt. */
  modifierPct: number;
  multiplier: number;
};


function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 3) {
  return Number(value.toFixed(digits));
}

function istZahl(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Im Browser-Bundle kann `process` fehlen; dann gilt der Standard (AUS). */
function lieseUmgebung(): Record<string, string | undefined> {
  return typeof process !== "undefined" && process.env ? process.env : {};
}

/**
 * Schalter. Seit 18.11. STANDARD AN (Fortschreibung UND Wirkung); `OLY_FORM_MORAL=0` schaltet ab.
 * Ohne die Variable (der Normalfall, auch in jedem Test) ist die Funktion `false` und jeder
 * Aufrufer verhält sich Zeichen für Zeichen wie vor dem 17.11.
 */
export function isFormMoralEnabled(env: Record<string, string | undefined> = lieseUmgebung()): boolean {
  const roh = (env.OLY_FORM_MORAL ?? "").trim().toLowerCase();
  // SCHARF (18.11.): Standard AN. Abschalten mit OLY_FORM_MORAL=0 (oder aus/off/false).
  return !(roh === "0" || roh === "aus" || roh === "off" || roh === "false");
}

/** Form (0..100) -> ungerundete Stufe -2..+2. */
export function formToStufeStetig(form: number | null | undefined): number {
  const f = istZahl(form) ? clamp(form, 0, 100) : FORM_MORAL_NEUTRAL;
  return clamp((f - FORM_MORAL_NEUTRAL) / FORM_PUNKTE_JE_STUFE, -2, 2);
}

/** Anzeige-Stufe: ▼▼ -2, ▼ -1, – 0, ▲ +1, ▲▲ +2 (ab +2 "heiß"). */
export function formToStufe(form: number | null | undefined): number {
  const stufe = Math.round(formToStufeStetig(form));
  return stufe === 0 ? 0 : stufe;
}

export const FORM_STUFEN_ANZEIGE: Record<number, string> = { [-2]: "▼▼", [-1]: "▼", 0: "–", 1: "▲", 2: "▲▲" };

/** Dosis aus `OLY_FORM_MORAL_DOSIS` (Prozent je Stufe, 0..4), sonst der Standard. */
export function resolveFormMoralDosisPct(env: Record<string, string | undefined> = lieseUmgebung()): number {
  const roh = Number(env.OLY_FORM_MORAL_DOSIS);
  return Number.isFinite(roh) && roh >= 0 ? clamp(roh, 0, FORM_MORAL_MAX_DOSIS_PCT) : FORM_MORAL_STANDARD_DOSIS_PCT;
}

/**
 * Form (0..100, 50 neutral) und Moral (0..100, 50 neutral) -> Prozent auf die Eignung.
 * Form wirkt STETIG (kein Stufensprung, sonst entstünden künstliche Rangbindungen): eine Stufe = 15
 * Form-Punkte = `dosisPct`. Moral sättigt bei +-20 Punkten und trägt höchstens `MORAL_ANTEIL x dosisPct`.
 * Fehlende Werte zählen neutral.
 *
 * `staerke` (Teil "staerke", `formMoralStaerkeAktiv`): die staerkere Kurve aus `FORM_MORAL_STAERKE_ZAHLEN`; die Dosis bleibt der
 * Regler (Standarddosis = genau diese Zahlen). Fehlende Moral zaehlt dort als deren Nullpunkt.
 */
export function calculateFormMoralSignal(input: {
  form?: number | null;
  morale?: number | null;
  dosisPct?: number;
  staerke?: boolean;
}): FormMoralSignal {
  const dosis = clamp(input.dosisPct ?? FORM_MORAL_STANDARD_DOSIS_PCT, 0, FORM_MORAL_MAX_DOSIS_PCT);
  const form = clamp(istZahl(input.form) ? input.form : FORM_MORAL_NEUTRAL, 0, 100);
  const neu = FORM_MORAL_STAERKE_ZAHLEN;
  const moralMitte = input.staerke ? neu.moral.nullpunkt : FORM_MORAL_NEUTRAL;
  const morale = clamp(istZahl(input.morale) ? input.morale : moralMitte, 0, 100);
  const stetig = formToStufeStetig(form);
  let formPct: number;
  let moralePct: number;
  let modifierPct: number;
  if (input.staerke) {
    const regler = dosis / FORM_MORAL_STANDARD_DOSIS_PCT;
    const stufeRoh = (form - FORM_MORAL_NEUTRAL) / FORM_PUNKTE_JE_STUFE;
    formPct = regler * weicherAnschlag(stufeRoh * neu.form.jeStufePct, neu.form.maxPct);
    moralePct = regler * weicherAnschlag((morale - moralMitte) * neu.moral.jePunktPct, neu.moral.maxPct);
    modifierPct = round(formPct + moralePct, 3);
  } else {
    formPct = stetig * dosis;
    moralePct = clamp((morale - FORM_MORAL_NEUTRAL) / MORAL_SAETTIGUNG, -1, 1) * MORAL_ANTEIL * dosis;
    const deckel = (2 + MORAL_ANTEIL) * dosis;
    modifierPct = round(clamp(formPct + moralePct, -deckel, deckel), 3);
  }
  return {
    form: round(form, 1),
    formStufe: formToStufe(form),
    formStufeStetig: round(stetig, 2),
    morale: round(morale, 1),
    formPct: round(formPct, 3),
    moralePct: round(moralePct, 3),
    modifierPct,
    multiplier: round(1 + modifierPct / 100, 5),
  };
}


/**
 * WIEDERSEHEN MIT DEM ALTEN KLUB (`lib/klub/wiedersehen.ts`): die Zugabe dieses Spieltags geht nur in die Prozente. Form, Moral
 * und Stufe im Ergebnis bleiben die gespeicherten Werte, damit keine Liste andere Zahlen zeigt. Fehlende Werte zaehlen neutral.
 */
export function formMoralSignalMitWiedersehen(
  input: Parameters<typeof calculateFormMoralSignal>[0],
  zugabe: WiedersehenZugabe | null | undefined,
): FormMoralSignal {
  const basis = calculateFormMoralSignal(input);
  if (!zugabe) return basis;
  const mit = calculateFormMoralSignal({ ...input, form: basis.form + zugabe.form, morale: basis.morale + zugabe.moral });
  return { ...basis, formPct: mit.formPct, moralePct: mit.moralePct, modifierPct: mit.modifierPct, multiplier: mit.multiplier };
}

/** Die Formpunkte eines Schicksalstags zaehlen wie die Zugabe des Wiedersehens: nur in die Prozente dieses Spieltags. */
export function mitSchicksalZugabe(zugabe: WiedersehenZugabe | null | undefined, form: number | undefined): WiedersehenZugabe | null | undefined {
  return form ? { form: (zugabe?.form ?? 0) + form, moral: zugabe?.moral ?? 0 } : zugabe;
}

// --- Fortschreibung --------------------------------------------------------------------------

/** Wie stark ein Einsatz die Form zieht (Anteil der Lücke zum Ziel). */
export const FORM_LERN_RATE = 0.3;
/** Rückfall zum Neutralpunkt je Spieltag ohne Einsatz. */
export const FORM_RUHE_RUECKFALL = 0.15;
/** Rang-Residuum (Leistung minus Erwartung, -1..+1), ab dem das Ziel voll ausschlägt. */
export const FORM_RESIDUUM_SAETTIGUNG = 0.22;
/** Erschöpfung ab diesem Wert drückt das Ziel; bei 100 um `FORM_ERSCHOEPFUNG_MAX`. */
export const FORM_ERSCHOEPFUNG_SCHWELLE = 60;
export const FORM_ERSCHOEPFUNG_MAX = 15;
export const FORM_VERLETZUNG_ABZUG = 10;
/** Laenge des gespeicherten Form-Verlaufs je Spieler (eine Saison hat 32 Spieltage). */
export const FORM_VERLAUF_MAX = 40;

/**
 * Saisonwechsel: Form zur Mitte zuruecksetzen (neue Saison, neues Blatt), Verlauf leeren; Einsatzzaehler
 * bleibt. Reine Funktion; ohne Liste kommt `undefined` zurueck (Feld bleibt dann weg).
 */
export function resetPlayerFormForNewSeason(zeilen: PlayerFormState[] | undefined): PlayerFormState[] | undefined {
  if (!zeilen) return undefined;
  return zeilen.map((z) => ({ ...z, form: FORM_MORAL_NEUTRAL, verlauf: [] }));
}

export type FormAdvanceInput = {
  /** Vorherige Form, fehlt -> Neutralpunkt. */
  form?: number | null;
  /** Hat der Spieler diesen Spieltag gespielt? */
  eingesetzt: boolean;
  /** Leistung minus Erwartung als Perzentil-Unterschied (-1..+1); nur bei Einsatz gesetzt. */
  residuum?: number | null;
  /** Erschöpfung nach dem Spieltag (0..100). */
  erschoepfung?: number | null;
  verletzt?: boolean;
};

/**
 * Ein Schritt der Form-Fortschreibung. Gespielt: die Form wandert um `FORM_LERN_RATE` auf ein Ziel
 * zu, das aus dem Rang-Residuum kommt (besser als erwartet -> Ziel über 50) und bei hoher
 * Erschöpfung gedrückt wird. Nicht gespielt: Rückfall zur Mitte (Rost und Erholung zugleich).
 * Verletzt: fester Abzug. Reine Funktion.
 */
export function advancePlayerForm(input: FormAdvanceInput): number {
  return advancePlayerFormDetail(input).form;
}

/** Wie `advancePlayerForm`, nennt zusaetzlich die Bremse (fuer Verlauf und Begruendung). */
export function advancePlayerFormDetail(input: FormAdvanceInput): {
  form: number;
  bremse: { art: "erschoepfung" | "verletzung"; punkte: number } | null;
} {
  let bremse: { art: "erschoepfung" | "verletzung"; punkte: number } | null = null;
  const vorher = clamp(istZahl(input.form) ? input.form : FORM_MORAL_NEUTRAL, 0, 100);
  let nachher: number;
  if (input.eingesetzt) {
    const residuum = clamp(istZahl(input.residuum) ? input.residuum : 0, -1, 1);
    let ziel = FORM_MORAL_NEUTRAL + FORM_MORAL_NEUTRAL * clamp(residuum / FORM_RESIDUUM_SAETTIGUNG, -1, 1);
    const erschoepfung = istZahl(input.erschoepfung) ? clamp(input.erschoepfung, 0, 100) : 0;
    if (erschoepfung > FORM_ERSCHOEPFUNG_SCHWELLE) {
      const abzug = ((erschoepfung - FORM_ERSCHOEPFUNG_SCHWELLE) / (100 - FORM_ERSCHOEPFUNG_SCHWELLE)) * FORM_ERSCHOEPFUNG_MAX;
      ziel -= abzug;
      bremse = { art: "erschoepfung", punkte: round(abzug, 1) };
    }
    nachher = vorher + FORM_LERN_RATE * (clamp(ziel, 0, 100) - vorher);
  } else {
    nachher = vorher + FORM_RUHE_RUECKFALL * (FORM_MORAL_NEUTRAL - vorher);
  }
  if (input.verletzt) {
    nachher -= FORM_VERLETZUNG_ABZUG;
    bremse = { art: "verletzung", punkte: FORM_VERLETZUNG_ABZUG };
  }
  return { form: round(clamp(nachher, 0, 100), 1), bremse };
}

/** Perzentil 0..1 je Eintrag (höher = besser), Bindungen mitteln. */
function perzentile(werte: number[]): number[] {
  const n = werte.length;
  if (n === 1) return [0.5];
  const sortiert = werte.map((wert, index) => ({ wert, index })).sort((a, b) => a.wert - b.wert);
  const ergebnis = new Array<number>(n);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && sortiert[j + 1].wert === sortiert[i].wert) j++;
    const mittel = (i + j) / 2 / (n - 1);
    for (let k = i; k <= j; k++) ergebnis[sortiert[k].index] = mittel;
    i = j + 1;
  }
  return ergebnis;
}

/**
 * Rang-Residuum je Spieler für EINEN Spieltag aus den gebuchten Leistungszeilen: je Disziplin das
 * Perzentil der tatsächlichen Leistung (`finalPlayerScore`) minus das Perzentil der Erwartung
 * (`baseValue`, die Eignung). Ein Spieler in zwei Disziplinen bekommt den Mittelwert. Disziplinen
 * mit weniger als drei Teilnehmern liefern kein Residuum (Rang aus zwei Werten ist Rauschen).
 */
export type MatchdayLeistungDetail = {
  residuum: number;
  /** Perzentile 0..100 der Disziplin mit dem groesseren Abstand. */
  leistungPerz: number;
  erwartungPerz: number;
  disziplinId: string;
};

export type LeistungDetailOptionen = {
  /**
   * Form-Regel v2 (28.11., lib/resolve/form-regel.ts): Leistung nicht gegen das Erwartungs-Perzentil, sondern gegen die Leistung, die
   * bei dieser Erwartung UEBLICH ist -- Regressionsgerade der Leistungs- auf die Erwartungs-Perzentile je Disziplin und Spieltag
   * (Steigung = Kovarianz / Varianz, auf 0..1 begrenzt), danach unter Nachbarn gleicher Erwartung zentriert (`korrigierteAbstaende`).
   * Ohne Korrektur liegt die Leistung eines Starken im Mittel unter seinem Erwartungs-Perzentil (Regression zur Mitte) und seine Form
   * sinkt, obwohl er wie ueblich gespielt hat. `erwartungPerz` ist dann Leistung minus Abstand (die erwartete LEISTUNG, 0..100),
   * damit Anzeige und Formbewegung genau zusammenpassen.
   */
  regressionsKorrektur?: boolean;
};

export function buildMatchdayLeistungDetails(
  performances: Array<{ playerId: string; disciplineId: string; baseValue: number; finalPlayerScore: number; formSystematisch?: number | null }>,
  optionen: LeistungDetailOptionen = {},
): Map<string, MatchdayLeistungDetail> {
  const jeDisziplin = new Map<string, typeof performances>();
  for (const zeile of performances) {
    const liste = jeDisziplin.get(zeile.disciplineId);
    if (liste) liste.push(zeile);
    else jeDisziplin.set(zeile.disciplineId, [zeile]);
  }
  const summen = new Map<string, { summe: number; anzahl: number; best: MatchdayLeistungDetail | null }>();
  for (const [disziplinId, zeilen] of jeDisziplin) {
    if (zeilen.length < 3) continue;
    const erwartung = perzentile(zeilen.map((z) => (istZahl(z.baseValue) ? z.baseValue : 0)));
    // Review-Befund 4 (Selbstverstaerkung): die Leistung wird OHNE den systematischen Form-Anteil
    // (Form-Multiplikator + flacher Kartenwert inkl. Farbtraeger/Form-Hebel) verglichen; der Tagesform-
    // Zufall (+-4) bleibt drin — er ist das, was die Form messen soll. Aeltere Zeilen: finalPlayerScore.
    const leistung = perzentile(
      zeilen.map((z) => (istZahl(z.finalPlayerScore) ? z.finalPlayerScore - (istZahl(z.formSystematisch) ? z.formSystematisch : 0) : 0)),
    );
    const abstaende = optionen.regressionsKorrektur
      ? korrigierteAbstaende(erwartung, leistung)
      : leistung.map((l, i) => l - erwartung[i]);
    zeilen.forEach((zeile, index) => {
      const eintrag = summen.get(zeile.playerId) ?? { summe: 0, anzahl: 0, best: null };
      const abstand = abstaende[index];
      eintrag.summe += abstand;
      eintrag.anzahl += 1;
      if (!eintrag.best || Math.abs(abstand) > Math.abs(eintrag.best.residuum)) {
        eintrag.best = {
          residuum: abstand,
          leistungPerz: Math.round(leistung[index] * 100),
          // v2: Erwartung = Leistung minus Abstand, damit Anzeige („Leistung 62 gegen erwartete 58") und Formbewegung genau
          // zusammenpassen. v1: das Erwartungs-Perzentil selbst (Zeichen fuer Zeichen wie vor dem 28.11.).
          erwartungPerz: Math.round((optionen.regressionsKorrektur ? clamp(leistung[index] - abstand, 0, 1) : erwartung[index]) * 100),
          disziplinId,
        };
      }
      summen.set(zeile.playerId, eintrag);
    });
  }
  return new Map(
    [...summen].map(([playerId, { summe, anzahl, best }]) => [
      playerId,
      { ...(best as MatchdayLeistungDetail), residuum: summe / anzahl },
    ]),
  );
}

/**
 * Erwartete Leistungs-Perzentile aus den Erwartungs-Perzentilen: Regressionsgerade `l = ml + b x (x - mx)` mit b = cov(x,l)/var(x),
 * begrenzt auf 0..1 (b = 1: keine Korrektur, b = 0: alle erwarten die Mitte). Ohne Streuung in x: keine Korrektur.
 */
export function erwarteteLeistung(erwartung: number[], leistung: number[]): number[] {
  const n = erwartung.length;
  if (n < 2) return [...erwartung];
  const mx = erwartung.reduce((a, b) => a + b, 0) / n;
  const ml = leistung.reduce((a, b) => a + b, 0) / n;
  let kov = 0;
  let varianz = 0;
  for (let i = 0; i < n; i++) {
    kov += (erwartung[i] - mx) * (leistung[i] - ml);
    varianz += (erwartung[i] - mx) ** 2;
  }
  if (varianz <= 0) return [...erwartung];
  const b = clamp(kov / varianz, 0, 1);
  return erwartung.map((x) => clamp(ml + b * (x - mx), 0, 1));
}

/**
 * Form-Regel v2: Abstand je Teilnehmer einer Disziplin an einem Spieltag, frei von Regression zur Mitte.
 *   1. Abstand zur ueblichen Leistung bei dieser Erwartung (`erwarteteLeistung`, Regressionsgerade).
 *   2. Auf der Skala, auf der die Form ihn liest (geteilt durch die Saettigung, begrenzt auf +-1), wird er um das Mittel der Nachbarn
 *      nach Erwartung (Fenster +-k, k = max(3, n/10)) zentriert. Grund: am Rand der Perzentile ist die Streuung schief (ein Starker
 *      kann kaum noch ueber, aber weit unter seine Erwartung fallen; die Begrenzung schneidet nur eine Seite ab). Ohne Schritt 2 lag
 *      das Form-Ziel am Abbild im untersten Erwartungs-Fuenftel bei 46, im obersten bei 56; mit Schritt 2 ueberall 49 bis 51.
 * Ergebnis in Residuum-Einheiten (-Saettigung..+Saettigung).
 */
export function korrigierteAbstaende(erwartung: number[], leistung: number[]): number[] {
  const n = erwartung.length;
  const ueblich = erwarteteLeistung(erwartung, leistung);
  const roh = leistung.map((l, i) => clamp((l - ueblich[i]) / FORM_RESIDUUM_SAETTIGUNG, -1, 1));
  const k = Math.max(3, Math.round(n / 10));
  const reihenfolge = erwartung.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x || a.i - b.i).map((o) => o.i);
  const ergebnis = new Array<number>(n);
  for (let pos = 0; pos < n; pos++) {
    const von = Math.max(0, pos - k);
    const bis = Math.min(n - 1, pos + k);
    let summe = 0;
    for (let q = von; q <= bis; q++) summe += roh[reihenfolge[q]];
    const i = reihenfolge[pos];
    ergebnis[i] = FORM_RESIDUUM_SAETTIGUNG * clamp(roh[i] - summe / (bis - von + 1), -1, 1);
  }
  return ergebnis;
}

export function buildMatchdayResiduals(
  performances: Array<{ playerId: string; disciplineId: string; baseValue: number; finalPlayerScore: number }>,
): Map<string, number> {
  return new Map([...buildMatchdayLeistungDetails(performances)].map(([id, d]) => [id, d.residuum]));
}

/**
 * Form-Fortschreibung ligaweit für den soeben abgerechneten Spieltag. Ruft man sie zweimal für
 * denselben Spieltag auf, bleibt die zweite Fassung stehen (`lastMatchdayId`), die Form wird nicht
 * doppelt gezogen. Reine Funktion über den Spielstand; liefert die neue Liste.
 */
/** FORM LENKEN (26.12., Teil „form“): Anteile in Punkten. l Lieblingsdisziplin, f frisch, p Pause, w Formwoche. */
export type FormSteuerung = { l?: number; f?: number; p?: number; w?: number };

/** Die Lenkung eines Spieltags (lib/morale/form-lenken.ts); `null` = nichts gelenkt. */
export type FormLenkung = (input: {
  playerId: string;
  teamId: string;
  vorher: number;
  /** Form nach dem normalen Schritt. */
  form: number;
  eingesetzt: boolean;
  verletzt: boolean;
  erschoepfung: number;
}) => { form: number; anteile: FormSteuerung } | null;

export function advancePlayerFormState(
  gameState: GameState,
  matchdayId: string,
  /** Nur fuer Nachfuehrung vergangener Spieltage (Skript): Verletzung/Erschoepfung von DAMALS statt dem heutigen Stand. */
  historisch?: { verletzt: Set<string>; erschoepfung: Map<string, number> },
  /**
   * REGEL E (Training je Spieltag, Chris 18.11.): Formabzug durch Trainings-Ueberlastung, Spieler-Id ->
   * Punkte (> 0). Kommt aus `ueberlastungsAbzuegeFuerSpieltag` (lib/training/spieltag-training.ts) und wird
   * NACH dem normalen Schritt abgezogen und im Verlauf als `u` gezeigt. Fehlt die Map: kein Abzug.
   */
  ueberlastung?: ReadonlyMap<string, number> | null,
  /** FORM LENKEN (26.12.): was der Manager selbst beeinflusst, ZUSAETZLICH zum Schritt und im Verlauf als `s`. Ohne: nichts. */
  lenkung?: FormLenkung | null,
): PlayerFormState[] {
  const seasonId = gameState.season.id;
  const vorhandene = new Map((gameState.playerFormState ?? []).map((zeile) => [zeile.playerId, zeile]));
  const ergebnisse = gameState.seasonState.matchdayResults ?? [];
  const ergebnisIds = new Set(
    ergebnisse.filter((e) => e.seasonId === seasonId && e.matchdayId === matchdayId).map((e) => e.id),
  );
  const leistungen = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((p) =>
    ergebnisIds.has(p.matchdayResultId),
  );
  // FORM-REGEL (28.11., lib/resolve/form-regel.ts): v2 = Regressions-Korrektur + Verletzungsabzug einmal je Verletzung.
  const v2 = formRegelFuer(gameState) === "v2";
  const details = buildMatchdayLeistungDetails(leistungen, { regressionsKorrektur: v2 });

  const eingesetzt = new Set(leistungen.map((p) => p.playerId));
  const verfuegbarkeit = new Map((gameState.seasonState.playerAvailabilityState ?? []).map((v) => [v.playerId, v]));
  const spielerFatigue = new Map(gameState.players.map((p) => [p.id, p.fatigue]));

  const ergebnis: PlayerFormState[] = [];
  const gesehen = new Set<string>();
  for (const roster of gameState.rosters) {
    if (gesehen.has(roster.playerId)) continue;
    gesehen.add(roster.playerId);
    const alt = vorhandene.get(roster.playerId);
    if (alt && alt.lastMatchdayId === matchdayId && alt.lastSeasonId === seasonId) {
      ergebnis.push(alt);
      continue;
    }
    const verf = verfuegbarkeit.get(roster.playerId);
    // v1: jeder Spieltag mit Status ungleich "healthy" (auch "recovering") kostet den Abzug. v2: nur "injured" zaehlt, und der Abzug
    // faellt nur am ERSTEN Spieltag einer Verletzung an (Vortag ohne Marke `w`/Verletzungsbremse); Folgetage laufen wie Ruhetage.
    const verletztV1 = historisch ? historisch.verletzt.has(roster.playerId) : verf != null && verf.injuryStatus !== "healthy";
    const gesperrtV2 = historisch ? historisch.verletzt.has(roster.playerId) : verf != null && verf.injuryStatus === "injured";
    const letzter = alt && alt.lastSeasonId === seasonId ? alt.verlauf?.[alt.verlauf.length - 1] : undefined;
    const vortagVerletzt = letzter?.w === 1 || letzter?.b?.a === "v";
    const verletzt = v2 ? gesperrtV2 && !vortagVerletzt : verletztV1;
    const detail = details.get(roster.playerId);
    const spielte = eingesetzt.has(roster.playerId);
    const erschoepfung = historisch ? historisch.erschoepfung.get(roster.playerId) ?? 0 : verf?.fatigue ?? spielerFatigue.get(roster.playerId) ?? 0;
    const { form: formOhneUeberlastung, bremse } = advancePlayerFormDetail({
      form: alt?.form,
      eingesetzt: spielte,
      residuum: detail?.residuum ?? 0,
      erschoepfung,
      verletzt,
    });
    const ueberlastungsAbzug = Math.max(0, ueberlastung?.get(roster.playerId) ?? 0);
    const formNachSchritt = ueberlastungsAbzug > 0 ? round(clamp(formOhneUeberlastung - ueberlastungsAbzug, 0, 100), 1) : formOhneUeberlastung;
    const gelenkt = lenkung?.({
      playerId: roster.playerId,
      teamId: roster.teamId,
      vorher: clamp(istZahl(alt?.form) ? alt.form : FORM_MORAL_NEUTRAL, 0, 100),
      form: formNachSchritt,
      eingesetzt: spielte,
      verletzt: v2 ? gesperrtV2 : verletztV1,
      erschoepfung,
    });
    const form = gelenkt?.form ?? formNachSchritt;
    // Verlauf: nur die laufende Saison (beim Saisonwechsel wird er geleert), hoechstens FORM_VERLAUF_MAX Eintraege,
    // KOMPAKT gespeichert (nur gesetzte Felder).
    const neueSaison = !alt || alt.lastSeasonId !== seasonId;
    const bisher = neueSaison ? [] : (alt?.verlauf ?? []);
    const eintrag: PlayerFormVerlaufEintrag = { m: matchdayId, f: form };
    if (spielte) eintrag.e = 1;
    if (spielte && detail) {
      eintrag.l = detail.leistungPerz;
      eintrag.x = detail.erwartungPerz;
      eintrag.d = detail.disziplinId;
    }
    if ((spielte || verletzt) && bremse) eintrag.b = { a: bremse.art === "verletzung" ? "v" : "e", p: bremse.punkte };
    if (ueberlastungsAbzug > 0) eintrag.u = ueberlastungsAbzug;
    if (gelenkt) eintrag.s = gelenkt.anteile;
    if (v2 && gesperrtV2) eintrag.w = 1;
    if (bisher.length === 0) eintrag.v = round(clamp(istZahl(alt?.form) ? alt.form : FORM_MORAL_NEUTRAL, 0, 100), 1);
    ergebnis.push({
      playerId: roster.playerId,
      teamId: roster.teamId,
      form,
      lastSeasonId: seasonId,
      lastMatchdayId: matchdayId,
      appearances: (alt?.appearances ?? 0) + (spielte ? 1 : 0),
      verlauf: [...bisher, eintrag].slice(-FORM_VERLAUF_MAX),
    });
  }
  return ergebnis;
}

// --- Wirkung auf die Arena-Eignung -----------------------------------------------------------

/**
 * Spieler-Id -> Signal für ein Team. Liest NUR gespeicherte Zahlen (`playerFormState`,
 * `playerMoraleState`), rechnet nichts neu und braucht keine schweren Dienste. Spieler ohne
 * gespeicherte Werte bekommen Multiplikator 1 und tauchen nicht in der Map auf.
 */
export function buildFormMoralMultipliers(
  gameState: GameState,
  teamId: string,
  dosisPct: number = resolveFormMoralDosisPct(),
): Map<string, FormMoralSignal> {
  const form = new Map((gameState.playerFormState ?? []).map((zeile) => [zeile.playerId, zeile.form]));
  const moral = new Map<string, number>();
  for (const zeile of (gameState.playerMoraleState ?? []) as PlayerMoraleState[]) {
    if (zeile.teamId === teamId) moral.set(zeile.playerId, zeile.morale);
  }
  const ergebnis = new Map<string, FormMoralSignal>();
  const staerke = formMoralStaerkeAktiv(gameState);
  const wiedersehen = wiedersehenZugaben(gameState, teamId);
  const schicksal = schicksalFormZugaben(gameState, teamId);
  for (const roster of gameState.rosters) {
    if (roster.teamId !== teamId) continue;
    const f = form.get(roster.playerId);
    const m = moral.get(roster.playerId);
    const zugabe = mitSchicksalZugabe(wiedersehen.get(roster.playerId), schicksal.get(roster.playerId));
    if (f == null && m == null && !zugabe) continue;
    ergebnis.set(roster.playerId, formMoralSignalMitWiedersehen({ form: f, morale: m, dosisPct, staerke }, zugabe));
  }
  return ergebnis;
}

/**
 * Wendet einen Multiplikator auf Eignungen UND Attribute eines Arena-Spielers an (Eignung ist die
 * gewichtete Summe der Attribute, beide müssen sich gemeinsam bewegen, sonst widersprechen sich
 * die Kanäle im Motor). Gedeckelt bei 100, unten bei 0. Multiplikator 1 gibt das Objekt
 * unverändert zurück (gleiche Referenz).
 */
export function scaleArenaPlayerByMultiplier<
  T extends { d: Record<string, number>; a: Record<string, number> },
>(spieler: T, multiplier: number): T {
  if (!istZahl(multiplier) || multiplier === 1) return spieler;
  const skaliere = (wert: number) => round(clamp(wert * multiplier, 0, 100), 2);
  return {
    ...spieler,
    d: Object.fromEntries(Object.entries(spieler.d).map(([k, v]) => [k, skaliere(v)])),
    a: Object.fromEntries(Object.entries(spieler.a).map(([k, v]) => [k, skaliere(v)])),
  };
}

/**
 * Spieler-Form als Multiplikator fuer die Legacy-Wertung (nur Form, die Moral wirkt dort schon ueber
 * `buildPlayerMoralePerformanceMap`). Leer/`null` ohne aktiven Schalter oder ohne gespeicherte Form.
 */
export function buildFormWirkungMap(
  gameState: GameState | null | undefined,
  playerIds: string[],
  regeln?: { formMoral: boolean; dosisPct: number } | null,
): Record<string, { multiplier: number; modifierPct: number }> | null {
  // `regeln` (aus dem Lineup-Kontext, Review-Befund 3) schlaegt die Umgebungsvariablen.
  const aktiv = regeln ? regeln.formMoral : isFormMoralEnabled();
  const dosisPct = regeln ? regeln.dosisPct : resolveFormMoralDosisPct();
  if (!gameState || !aktiv) return null;
  const form = new Map((gameState.playerFormState ?? []).map((z) => [z.playerId, z.form]));
  const ergebnis: Record<string, { multiplier: number; modifierPct: number }> = {};
  const staerke = formMoralStaerkeAktiv(gameState);
  const wiedersehen = new Map<string, WiedersehenZugabe>();
  const gefragt = new Set(playerIds);
  for (const teamId of new Set(gameState.rosters.filter((r) => gefragt.has(r.playerId)).map((r) => r.teamId))) {
    for (const [id, zugabe] of wiedersehenZugaben(gameState, teamId)) wiedersehen.set(id, zugabe);
  }
  for (const id of playerIds) {
    const zugabe = wiedersehen.get(id);
    const f = form.get(id);
    if (f == null && !zugabe) continue;
    const signal = formMoralSignalMitWiedersehen({ form: f, morale: null, dosisPct, staerke }, zugabe);
    // Moral fehlt -> neutral -> moralePct 0; nur die Form zaehlt.
    ergebnis[id] = { multiplier: round(1 + signal.formPct / 100, 5), modifierPct: signal.formPct };
  }
  return Object.keys(ergebnis).length > 0 ? ergebnis : null;
}

/** Kompakten Verlauf in die lesbare Form bringen (vorher aus dem Vor-Eintrag, Saison aus der Zeile). */
export function entpackeFormVerlauf(zeile: Pick<PlayerFormState, "verlauf" | "lastSeasonId"> | null | undefined): PlayerFormHistoryEntry[] {
  const liste = zeile?.verlauf ?? [];
  return liste.map((e, i) => ({
    seasonId: zeile!.lastSeasonId,
    matchdayId: e.m,
    form: e.f,
    vorher: i > 0 ? liste[i - 1].f : e.v ?? FORM_MORAL_NEUTRAL,
    eingesetzt: e.e === 1,
    leistungPerz: e.l ?? null,
    erwartungPerz: e.x ?? null,
    disziplinId: e.d ?? null,
    bremse: e.b ? { art: e.b.a === "v" ? ("verletzung" as const) : ("erschoepfung" as const), punkte: e.b.p } : null,
    ueberlastung: e.u ?? null,
    ansprache: e.g ?? null,
    gesperrt: e.w === 1,
    ...(e.s ? { steuerung: e.s } : {}),
  }));
}
