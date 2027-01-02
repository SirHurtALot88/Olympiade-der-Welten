/**
 * Wachstums-Hinweise im Morgenbericht (Chris 02.01.2027: „Hinweise für die Zukunft, wenn etwas richtig gut läuft“; gemessen wird am
 * Jahresziel, ein höherer Monatswert ist nur ein Wunsch). Vier Auslöser, jeder einzeln abschaltbar, jeder meldet sich nur bei echtem Anlass:
 *
 *  1. Monatskurs: am 10. und 20. die Hochrechnung fürs Monatsende gegen den Monatsanteil des Jahresziels. Der Anteil folgt den
 *     üblichen schwachen und starken Monaten (Saisonindex der eigenen Monatsumsätze); gemeldet wird unter 90 % oder über dem Anteil.
 *  2. Set läuft gut: neues Set in den ersten 5 Wochen deutlich über den bisherigen Sets, oder der Display-Einsatz ist schon wieder drin.
 *  3. Schnelldreher: leer und im Tempo von mindestens 2 Stück im Monat verkauft, mit Gewinn → beim Nachkauf eine größere Menge.
 *  4. Vor Erscheinen: 10 bis 7 Tage vor einem bestätigten Termin die Display-Anzahl nach Set-Art.
 *  5. Bremse (Chris 02.01.2027: erst expandieren, bei Bedarf drosseln, am Jahresende soll Gewinn bleiben): Einkauf der letzten drei
 *     vollen Monate über der Quote vom Umsatz, oder der erwartete Jahresgewinn nach USt (Forecast-Modell) unter der Grenze.
 *
 * Reine Rechnung ohne Datenbank; Laden in `load.ts`. LEC kauft nichts und ändert keine Preise, es sind nur Empfehlungen.
 * Wer schon gemeldet wurde, meldet sich erst nach der Pause wieder (Merker `hinweisShown` im Zustand des Berichts).
 */
import type { MorningEntry } from "./morning";

export type HinweisArt = "monatskurs" | "setLaeuft" | "schnelldreher" | "vorErscheinen" | "bremse";

export interface HinweisSettings {
  /** Jahresziel in € Umsatz; null = das Umsatzziel des Jahres aus dem Forecast (eine Quelle, dort pflegen). */
  jahresZiel: number | null;
  /** Bremse: erwarteter Jahresgewinn nach USt darunter (Voreinstellung 0 €, einstellbar). */
  gewinnGrenze: number;
  /** Grenze je Jahr („JJJJ“ → €), geht vor `gewinnGrenze`; nur als gespeicherte Einstellung, nie im Code. */
  gewinnGrenzen: Record<string, number>;
  /** Bremse: Einkauf in Prozent vom Umsatz der letzten drei vollen Monate darüber. */
  einkaufQuoteMax: number;
  an: Record<HinweisArt, boolean>;
}

export const DEFAULT_HINWEISE: HinweisSettings = {
  jahresZiel: null,
  gewinnGrenze: 0,
  gewinnGrenzen: {},
  einkaufQuoteMax: 50,
  an: { monatskurs: true, setLaeuft: true, schnelldreher: true, vorErscheinen: true, bremse: true },
};

export const HINWEIS_LABEL: Record<HinweisArt, string> = {
  monatskurs: "Kurs aufs Jahresziel (am 10. und 20., mit schwachen und starken Monaten)",
  setLaeuft: "Neues Set läuft deutlich besser als üblich",
  schnelldreher: "Karte schnell ausverkauft: größere Menge nachkaufen",
  vorErscheinen: "Display-Anzahl 7 bis 10 Tage vor Erscheinen",
  bremse: "Bremse: Einkauf läuft davon oder erwarteter Jahresgewinn zu tief",
};

export const WACHSTUM_REGELN = {
  /** Tage im Monat, an denen der Kurs geprüft wird. */
  kursTage: [10, 20],
  /** Unter diesem Anteil des Monatsanteils heißt es „unter Kurs“. */
  kursWarnAnteil: 0.9,
  /** Set: frühestens ab so vielen Tagen online (vorher ist es Zufall) … */
  setAbTagen: 7,
  /** … bis höchstens so vielen Tagen (Woche 1 bis 5). */
  setBisTagen: 35,
  /** Hochgerechneter 4-Wochen-Umsatz mindestens so viel mal der Median der älteren Sets … */
  setFaktor: 1.5,
  /** … und mindestens so viel Euro. */
  setMinUmsatz: 100,
  /** Einsatz schon wieder drin: nur melden, wenn das binnen so vieler Tage nach dem Einstellen geschah und das Set so lange online ist. */
  setBezahltBisTagen: 60,
  /** Vergleichssets: mit vollem 4-Wochen-Fenster und mindestens so vielen Artikeln. */
  setVergleichMinArtikel: 5,
  /** Schnelldreher: mindestens so viele Stück je Monat (Tempo an Tagen mit Bestand). */
  schnellTempo: 2,
  /** Höchstens so viele Schnelldreher je Bericht (die mit dem größten Tempo). */
  schnellMax: 3,
  /** Vor Erscheinen: so viele Tage vorher (von … bis). */
  vorVon: 10,
  vorBis: 7,
  /** Pausen je Hinweis in Tagen. */
  pause: { set: 60, schnell: 30, display: 30, bremse: 14 } as const,
};

/** Kurs: Hochrechnung des laufenden Monats (aus `hochrechnung`/`monatsende` der Forecast-Seite). */
export interface KursEingabe {
  monat: string;
  mitte: number;
  tief: number;
  hoch: number;
  istBisHeute: number;
  /** Saisonfaktor des Monats (Mittel 1), aus `saisonIndex`; 1 = ohne Saison. */
  saison: number;
}

/** Set: Auszug aus der Set-Auswertung. */
export interface SetEingabe {
  set: string;
  tageOnline: number | null;
  artikel: number;
  umsatz: number;
  umsatz4: number;
  voll4: boolean;
  tageBisBezahlt: number | null;
  einsatz: number | null;
}

/** Schnelldreher: Auszug aus dem Einkauf-Radar („jetzt nachbestellen“). */
export interface SchnellEingabe {
  id: string;
  name: string;
  setCode: string | null;
  stock: number;
  tempoMonat: number;
  stueck90: number;
  unitProfit: number | null;
  menge: number;
}

/** Vor Erscheinen: Termin aus dem Set-Kalender. */
export interface TerminEingabe {
  id: string;
  name: string;
  datum: string;
  art: "core" | "sonder" | "premium" | "deckbuild" | "magic" | "pokemon";
  status: string;
}

/** Bremse: aus dem Forecast-Modell (gespeichertes Szenario, Ist-Monate aus „eBay Verkäufe“). */
export interface BremseEingabe {
  jahr: number;
  /** Erwarteter Gewinn nach USt im laufenden Jahr (Ist plus Plan). */
  gewinnErwartet: number;
  /** Die letzten vollen Ist-Monate des Jahres (höchstens drei), Umsatz und Wareneinkauf. */
  istMonate: { monat: string; U: number; WE: number }[];
}

export interface WachstumEingabe {
  settings: HinweisSettings;
  /** Umsatzziel des Jahres aus dem Forecast; gilt, solange in den Einstellungen keins steht. */
  jahresZielForecast?: number | null;
  bremse?: BremseEingabe | null;
  kurs?: KursEingabe | null;
  sets?: SetEingabe[];
  schnell?: SchnellEingabe[];
  termine?: TerminEingabe[];
  /** Schlüssel → Tag, an dem der Hinweis zuletzt im Bericht stand (leer = Live-Ansicht ohne Pausen). */
  shown: Record<string, string>;
  /** Tage seit dem letzten Bericht (Nachholtage), einschließlich heute. */
  days: string[];
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const monatName = (m: string) => MONATE[Number(m.slice(5, 7)) - 1] ?? m;
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const frei = (shown: Record<string, string>, key: string, today: string, pause: number) => !shown[key] || daysBetween(shown[key], today) >= pause;

/** Monatsanteil des Jahresziels: Ziel/12 × Saisonfaktor des Monats (schwache Monate weniger, starke mehr). */
export const monatsAnteil = (jahresZiel: number, saison: number) => (jahresZiel / 12) * (Number.isFinite(saison) && saison > 0 ? saison : 1);

/** Kurs am 10. und 20.: nur unter 90 % des Monatsanteils (mit Lücke und Hebel) oder schon darüber (dann gute Nachricht). */
export function kursEintrag(k: KursEingabe, jahresZiel: number, days: string[]): MorningEntry | null {
  const tag = days.find((d) => d.slice(0, 7) === k.monat && WACHSTUM_REGELN.kursTage.includes(Number(d.slice(8, 10))));
  if (!tag || jahresZiel <= 0) return null;
  const ziel = monatsAnteil(jahresZiel, k.saison);
  const key = `wachstum:kurs:${k.monat}:${tag.slice(8, 10)}`;
  const basis = `Spanne ${eur(k.tief)} bis ${eur(k.hoch)}, bisher ${eur(k.istBisHeute)}. Anteil dieses Monats am Jahresziel ${eur(jahresZiel)}: ${eur(ziel)}`;
  if (k.mitte >= ziel) {
    return { kind: "wachstum", key, title: `${monatName(k.monat)} auf Kurs: Hochrechnung ${eur(k.mitte)}, Monatsanteil ${eur(ziel)}`, detail: `${basis}. Was gerade läuft, steht im Einkauf-Radar; jetzt nachlegen zahlt sich im nächsten Monat aus.`, href: "/forecast" };
  }
  if (k.mitte >= ziel * WACHSTUM_REGELN.kursWarnAnteil) return null;
  return {
    kind: "wachstum",
    key,
    title: `${monatName(k.monat)} unter Kurs: Hochrechnung ${eur(k.mitte)}, Monatsanteil ${eur(ziel)} (fehlen ca. ${eur(ziel - k.mitte)})`,
    detail: `${basis}. Hebel für die nächsten Wochen: Renner und „Gefragt und fehlt“ im Einkauf-Radar nachkaufen, fertige Entwürfe einstellen. Einkauf wirkt zu etwa der Hälfte schon im ersten Monat.`,
    href: "/einkauf",
  };
}

/** Neues Set deutlich über den älteren Sets (hochgerechnete 4 Wochen) oder Einsatz schon wieder drin. */
export function setEintraege(sets: SetEingabe[], shown: Record<string, string>, today: string): MorningEntry[] {
  const R = WACHSTUM_REGELN;
  const vergleich = median(sets.filter((s) => s.voll4 && s.artikel >= R.setVergleichMinArtikel && s.umsatz4 > 0).map((s) => s.umsatz4));
  const out: MorningEntry[] = [];
  for (const s of sets) {
    const t = s.tageOnline;
    if (t === null) continue;
    const key = `wachstum:set:${s.set}`;
    if (!frei(shown, key, today, R.pause.set)) continue;
    const bezahlt = s.tageBisBezahlt !== null && s.einsatz !== null && s.tageBisBezahlt <= R.setBezahltBisTagen && t <= R.setBezahltBisTagen;
    const hoch4 = !s.voll4 && t >= R.setAbTagen && t <= R.setBisTagen ? (s.umsatz4 * 28) / t : null;
    const schnell = hoch4 !== null && vergleich !== null && hoch4 >= R.setFaktor * vergleich && hoch4 >= R.setMinUmsatz;
    if (!bezahlt && !schnell) continue;
    const grund = schnell
      ? `nach ${t} Tagen ${eur(s.umsatz4)}, aufs Tempo von 4 Wochen ca. ${eur(hoch4!)} (üblich bei deinen Sets ${eur(vergleich!)})`
      : `Display-Einsatz (${eur(s.einsatz!)}) nach ${s.tageBisBezahlt} Tagen wieder drin, bisher ${eur(s.umsatz)} Umsatz`;
    out.push({
      kind: "wachstum",
      key,
      title: `${s.set} läuft gut: ${schnell ? "deutlich über deinen bisherigen Sets" : "Display schon bezahlt"}`,
      detail: `${grund}. Empfehlung: 2 bis 4 Displays nachlegen oder die Top-Karten einzeln nachkaufen, solange der Preis hält.`,
      href: "/einkauf/sets",
    });
  }
  return out;
}

/** Schnelldreher aus dem Einkauf-Radar: leer, Tempo ≥ 2 je Monat, mit Gewinn; Empfehlung einer größeren Menge. */
export function schnellEintraege(rows: SchnellEingabe[], shown: Record<string, string>, today: string): MorningEntry[] {
  const R = WACHSTUM_REGELN;
  return rows
    .filter((r) => r.stock <= 0 && r.tempoMonat >= R.schnellTempo && (r.unitProfit ?? 0) > 0)
    .filter((r) => frei(shown, `wachstum:schnell:${r.id}`, today, R.pause.schnell))
    .sort((a, b) => b.tempoMonat - a.tempoMonat || a.name.localeCompare(b.name, "de"))
    .slice(0, R.schnellMax)
    .map((r) => {
      const menge = Math.max(3, r.menge, Math.ceil(r.tempoMonat * 2));
      return {
        kind: "wachstum" as const,
        key: `wachstum:schnell:${r.id}`,
        title: `Schnelldreher leer: ${r.name}${r.setCode ? ` (${r.setCode})` : ""}`,
        detail: `Etwa ${String(Math.round(r.tempoMonat * 10) / 10).replace(".", ",")} Stück im Monat, ${r.stueck90} in 90 Tagen, ca. ${String((r.unitProfit ?? 0).toFixed(2)).replace(".", ",")} € Gewinn je Stück. Empfehlung: beim Nachkauf ${menge} Stück (zwei Monate Vorrat).`,
        href: `/einkauf`,
      };
    });
}

/** Vor Erscheinen (bestätigte Termine): Display-Anzahl nach Set-Art, aus den eigenen Ergebnissen seit 2025. */
export function terminEintraege(termine: TerminEingabe[], shown: Record<string, string>, today: string, days: string[]): MorningEntry[] {
  const R = WACHSTUM_REGELN;
  const out: MorningEntry[] = [];
  for (const t of termine) {
    if (t.status !== "bestaetigt" || !t.datum || t.art === "magic" || t.art === "pokemon") continue;
    const fenster = days.some((d) => {
      const vor = daysBetween(d, t.datum);
      return vor <= R.vorVon && vor >= R.vorBis;
    });
    const key = `wachstum:display:${t.id}`;
    if (!fenster || !frei(shown, key, today, R.pause.display)) continue;
    const rat =
      t.art === "sonder"
        ? "Sondersets (Rarity Collection, Maze, Battles of Legend) waren bei dir im Plus: 6 bis 8 Displays."
        : "Normale Sets lagen bei dir meist um null: 4 Displays, nachlegen erst, wenn Woche 1 gut läuft.";
    out.push({ kind: "wachstum", key, title: `${t.name} erscheint am ${dm(t.datum)}: Displays bestellen`, detail: `${rat} Ergebnis je Set steht unter Einkauf > Sets.`, href: "/einkauf/sets", until: addDays(t.datum, 1) });
  }
  return out;
}

/** Bremse: Einkaufsquote der letzten drei vollen Monate oder erwarteter Jahresgewinn; je Art höchstens alle 14 Tage. */
/** Gewinngrenze eines Jahres: eigener Wert je Jahr, sonst die allgemeine Grenze. */
export const gewinnGrenzeFuer = (st: HinweisSettings, jahr: number): number => st.gewinnGrenzen[String(jahr)] ?? st.gewinnGrenze;

export function bremseEintraege(b: BremseEingabe, st: HinweisSettings, shown: Record<string, string>, today: string): MorningEntry[] {
  const out: MorningEntry[] = [];
  const P = WACHSTUM_REGELN.pause.bremse;
  const U = b.istMonate.reduce((x, m) => x + m.U, 0);
  const WE = b.istMonate.reduce((x, m) => x + m.WE, 0);
  const quote = U > 0 ? (WE / U) * 100 : null;
  const kQ = `wachstum:bremse:einkauf:${b.jahr}`;
  if (b.istMonate.length >= 2 && quote !== null && quote > st.einkaufQuoteMax && frei(shown, kQ, today, P)) {
    out.push({
      kind: "wachstum",
      key: kQ,
      title: `Bremse: Einkauf ${Math.round(quote)} % vom Umsatz (Grenze ${st.einkaufQuoteMax} %)`,
      detail: `Letzte ${b.istMonate.length} vollen Monate: ${eur(WE)} Einkauf bei ${eur(U)} Umsatz. Prüfen, ob die Ware schon läuft (Einkauf > Sets, Display-Ergebnis), bevor du weiter zukaufst. Pokémon und Magic bringen je Euro Einkauf deutlich weniger Umsatz als Yu-Gi-Oh.`,
      href: "/forecast",
    });
  }
  const kG = `wachstum:bremse:gewinn:${b.jahr}`;
  const grenze = gewinnGrenzeFuer(st, b.jahr);
  if (b.gewinnErwartet < grenze && frei(shown, kG, today, P)) {
    out.push({
      kind: "wachstum",
      key: kG,
      title: `Bremse: erwarteter Gewinn ${b.jahr} nach USt ${eur(b.gewinnErwartet)} (Grenze ${eur(grenze)})`,
      detail: "Laut Forecast (Ist plus Plan). Gekaufte Ware zählt in der EÜR sofort als Kosten, sie liegt aber noch im Lager. Einkauf nicht unter das normale Maß senken, sonst fehlt später der Umsatz; zuerst bei Pokémon, Magic und normalen Sets sparen.",
      href: "/forecast",
    });
  }
  return out;
}

export function wachstumEintraege(e: WachstumEingabe, today: string): MorningEntry[] {
  const a = e.settings.an;
  return [
    ...(a.monatskurs && e.kurs ? [kursEintrag(e.kurs, e.settings.jahresZiel ?? e.jahresZielForecast ?? 0, e.days)].filter((x): x is MorningEntry => x !== null) : []),
    ...(a.setLaeuft ? setEintraege(e.sets ?? [], e.shown, today) : []),
    ...(a.schnelldreher ? schnellEintraege(e.schnell ?? [], e.shown, today) : []),
    ...(a.vorErscheinen ? terminEintraege(e.termine ?? [], e.shown, today, e.days) : []),
    ...(a.bremse && e.bremse ? bremseEintraege(e.bremse, e.settings, e.shown, today) : []),
  ];
}

/** Einstellungen aus dem gespeicherten JSON; fehlt etwas, gilt die Voreinstellung (alles an, Jahresziel aus dem Forecast). */
export function cleanHinweise(raw: unknown): HinweisSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const z = Number(r.jahresZiel);
  const g = Number(r.gewinnGrenze);
  const q = Number(r.einkaufQuoteMax);
  const gewinnGrenzen: Record<string, number> = {};
  if (r.gewinnGrenzen && typeof r.gewinnGrenzen === "object") {
    for (const [j, v] of Object.entries(r.gewinnGrenzen as Record<string, unknown>)) {
      const n = Number(v);
      if (/^\d{4}$/.test(j) && v !== null && v !== "" && Number.isFinite(n) && Math.abs(n) <= 10_000_000) gewinnGrenzen[j] = Math.round(n);
    }
  }
  const anRaw = r.an && typeof r.an === "object" ? (r.an as Record<string, unknown>) : {};
  const an = { ...DEFAULT_HINWEISE.an };
  for (const k of Object.keys(an) as HinweisArt[]) if (typeof anRaw[k] === "boolean") an[k] = anRaw[k] as boolean;
  return {
    jahresZiel: r.jahresZiel !== null && r.jahresZiel !== undefined && r.jahresZiel !== "" && Number.isFinite(z) && z > 0 && z <= 10_000_000 ? Math.round(z) : null,
    gewinnGrenze: r.gewinnGrenze !== undefined && r.gewinnGrenze !== null && r.gewinnGrenze !== "" && Number.isFinite(g) && Math.abs(g) <= 10_000_000 ? Math.round(g) : DEFAULT_HINWEISE.gewinnGrenze,
    gewinnGrenzen,
    einkaufQuoteMax: Number.isFinite(q) && q > 0 && q <= 200 ? Math.round(q) : DEFAULT_HINWEISE.einkaufQuoteMax,
    an,
  };
}
