/**
 * PERSOENLICHE FORDERUNG (28.12., Stempel `leistungsGehaltRegel`, Vertragspoker; Doku `docs/regeln/forderung-aufschlag.md`). Reine Rechnung und Nachschlagen.
 *
 * Chris 28.12.: "warum sollte es ueberhaupt pauschale Aufschlaege oder Abschlaege geben? Haengt das nicht sehr stark vom Spieler ab und der Position, in der er sich befindet?"
 * Der Marktpreis (Gehaltskurve) bleibt der Ausgangspunkt. Darauf wirken nur seine eigene Lage und sein Hebel, nie sein Platz im Kader:
 * Leistung gegen Erwartung, Bedeutung fuer den Klub (Abstand zum Ersatz), Alternativen am Markt, Einsaetze, auslaufender Vertrag. Alter und Potenzial stehen in
 * `alter-laufzeit.ts`, Ego, Talent, Interessenten und Moral schon in der Verhandlung (nichts doppelt). Berechnet am Saisonende, die Saison ueber fest.
 * `ausgleich` ist EINE kleine Korrektur fuer alle (hoechstens 2 %), damit die Gehaltssumme der Welt etwa gleich bleibt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { lageAusgleichAktivFuer } from "@/lib/resolve/lage-ausgleich";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";
import type { Pronomen } from "@/lib/text/pronomen";

export const LEISTUNGS_GEHALT = {
  /** Die Forderung weicht wegen der Lage hoechstens so weit vom Marktpreis ab (nach oben auch zusammen mit Alter und Laufzeit). */
  max: 0.3,
  /**
   * Leistung, Bedeutung und Alternativen messen gegen Spieler DERSELBEN PREISKLASSE (Zehntel nach Marktwert): der Mittlere liegt bei null,
   * niemand bekommt ohne eigenen Grund weniger. `je` = Spanne vom Schlechtesten zum Besten der Klasse.
   */
  leistung: { je: 0.3, min: -0.15, max: 0.15 },
  bedeutung: { je: 0.3, min: -0.15, max: 0.15 },
  /** Ueberdurchschnittlich viele zahlungsfaehige Klubs heben, erst ganz ohne einen sinkt die Forderung. */
  alternativen: { je: 0.1, keiner: -0.06, min: -0.06, max: 0.05 },
  /** Die eine Korrektur fuer alle, damit die Weltsumme etwa gleich bleibt, hoechstens so weit von 1. */
  ausgleichMax: 0.02,
  /** Kaum gespielt (unter diesem Anteil der Einsaetze eines Stammspielers): schwacher Hebel. */
  kaumGespielt: { quote: 0.25, abschlag: -0.05 },
  /** Der Vertrag laeuft mit dieser Saison aus: er kann gehen. */
  laeuftAus: 0.05,
  /** Ab diesem Betrag wird ein Grund genannt. */
  grundAb: 0.02,
  /** Wer so viel weniger verlangt, bekommt in jedem Fall seinen staerksten Grund genannt. */
  deutlichWeniger: 0.96,
} as const;

/** Je Spieler: [Klub beim Rechnen, Leistung, Bedeutung, Alternativen, Einsaetze (je in Prozent), 1 = aufstrebendes Talent]. */
export type LeistungsGehaltEintrag = [string, number, number, number, number, 0 | 1];

/** `ausgleich` gilt fuer die Welt, `ausgleichUnsere` (Regel `lageAusgleich`) fuer Spieler in unseren Kadern. */
export type LeistungsGehaltBuch = { saison: string; ausgleich: number; ausgleichUnsere?: number; je: Record<string, LeistungsGehaltEintrag> };

export type LagePunkt = { key: "leistung" | "bedeutung" | "alternativen" | "einsaetze" | "laeuftAus"; wert: number };

export type Lage = {
  /** Faktor auf die Forderung, samt Ausgleich. */
  faktor: number;
  /** Die persoenlichen Punkte, staerkste zuerst. */
  punkte: LagePunkt[];
  /** Aufstrebendes Talent, bei dem der Marktpreis als Untergrenze greift. */
  boden: boolean;
};

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * Die Lage eines Spielers: `klub` und `restSaisons` sind sein Stand heute. Wer den Klub gewechselt hat, nimmt Leistung und Alternativen mit,
 * Bedeutung und Einsaetze beim alten Klub zaehlen nicht mehr. Ein aufstrebendes Talent bekommt nie weniger als den Marktpreis.
 */
export function lageAus(eintrag: LeistungsGehaltEintrag, ausgleich: number, klub: string | null, restSaisons: number | null): Lage {
  const [alterKlub, leistung, bedeutung, alternativen, einsaetze, talent] = eintrag;
  const gleich = klub != null && klub === alterKlub;
  const punkte = (
    [
      { key: "leistung", wert: leistung / 100 },
      { key: "bedeutung", wert: gleich ? bedeutung / 100 : 0 },
      { key: "alternativen", wert: alternativen / 100 },
      { key: "einsaetze", wert: gleich ? einsaetze / 100 : 0 },
      { key: "laeuftAus", wert: klub != null && restSaisons != null && restSaisons <= 1 ? LEISTUNGS_GEHALT.laeuftAus : 0 },
    ] as LagePunkt[]
  )
    .filter((p) => p.wert !== 0)
    .sort((a, b) => Math.abs(b.wert) - Math.abs(a.wert));
  const summe = klemme(punkte.reduce((s, p) => s + p.wert, 0), -LEISTUNGS_GEHALT.max, LEISTUNGS_GEHALT.max);
  const roh = klemme((1 + summe) * ausgleich, 1 - LEISTUNGS_GEHALT.max, 1 + LEISTUNGS_GEHALT.max);
  return { faktor: Math.round((talent ? Math.max(1, roh) : roh) * 1000) / 1000, punkte, boden: Boolean(talent) && roh < 1 };
}

type Pr = Pick<Pronomen, "er" | "Er" | "ihn" | "sein">;

/** Nebensatz je Grund (Verb am Ende), erst der Fall "verlangt mehr", dann "gibt nach". */
const GRUENDE: Record<LagePunkt["key"], [(pr: Pr) => string, (pr: Pr) => string]> = {
  leistung: [(pr) => `${pr.er} besser gespielt hat als erwartet`, (pr) => `${pr.er} weniger gezeigt hat als erwartet`],
  bedeutung: [(pr) => `${pr.er} hier schwer zu ersetzen ist`, () => "hier gleichwertiger Ersatz bereitsteht"],
  alternativen: [() => "mehrere Klubs Interesse haben", (pr) => `kaum ein anderer Klub ${pr.ihn} bezahlen kann`],
  einsaetze: [(pr) => `${pr.er} viel gespielt hat`, (pr) => `${pr.er} kaum gespielt hat`],
  laeuftAus: [(pr) => `${pr.sein("")} Vertrag ausläuft`, (pr) => `${pr.sein("")} Vertrag ausläuft`],
};

const gezeigt = (betrag: number) => Math.round(betrag * 10);

/**
 * Die zwei bis drei staerksten Gruende in ganzen Saetzen, `null` ohne nennenswerte Gruende. Mit `forderung` (das angezeigte Gehalt samt
 * Faktor) auch `null`, wenn sich der Betrag durch die Lage auf eine Nachkommastelle nicht aendert: sonst hiesse es „verlangt mehr“ bei 3,0 auf 3,0.
 */
export function lageSatz(lage: Lage, pr: Pr, forderung?: number | null): string | null {
  const talentSatz = `Als junges Talent geht ${pr.er} nicht unter den Marktpreis.`;
  if (forderung != null && gezeigt(forderung) === gezeigt(forderung / lage.faktor)) return lage.boden ? talentSatz : null;
  let teile = lage.punkte.filter((p) => Math.abs(p.wert) >= LEISTUNGS_GEHALT.grundAb).slice(0, 3);
  if (lage.faktor < LEISTUNGS_GEHALT.deutlichWeniger && !lage.boden && !teile.some((p) => p.wert < 0)) teile = [...teile.slice(0, 2), ...lage.punkte.filter((p) => p.wert < 0).slice(0, 1)];
  if (teile.length === 0) return null;
  const reihe = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} und ${l.at(-1)}` : l[0]!);
  const hoch = teile.filter((p) => p.wert > 0).map((p) => GRUENDE[p.key][0](pr));
  const runter = teile.filter((p) => p.wert < 0).map((p) => GRUENDE[p.key][1](pr));
  const mehr = hoch.length ? `${pr.Er} verlangt mehr, weil ${reihe(hoch)}.` : "";
  const nach = lage.boden
    ? talentSatz
    : runter.length
      ? `${mehr ? `Allerdings gibt ${pr.er} auch nach` : `${pr.Er} gibt nach`}, weil ${reihe(runter)}.`
      : "";
  return [mehr, nach].filter(Boolean).join(" ");
}

type Stand = Pick<GameState, "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "schattenWelt">>;

const klubMerker = new WeakMap<object, Map<string, { klub: string; rest: number | null }>>();
const auslandMerker = new WeakMap<object, Map<string, { klub: string; e: number }>>();

/** Klub und Restlaufzeit heute (unsere Kader zuerst, sonst Auslandsklub). */
function standVon(gameState: Stand, playerId: string): { klub: string | null; rest: number | null; unsere?: boolean } {
  if (gameState.rosters) {
    let je = klubMerker.get(gameState.rosters);
    if (!je) klubMerker.set(gameState.rosters, (je = new Map(gameState.rosters.map((r) => [r.playerId, { klub: r.teamId, rest: r.contractLength ?? null }]))));
    const hier = je.get(playerId);
    if (hier) return { ...hier, unsere: true };
  }
  const welt = gameState.schattenWelt;
  if (welt) {
    let je = auslandMerker.get(welt);
    if (!je) auslandMerker.set(welt, (je = new Map(welt.teams.flatMap((t) => t.spieler.map((v) => [v.p, { klub: t.id, e: v.e }] as const)))));
    const dort = je.get(playerId);
    if (dort) {
      const saison = Number(/(\d+)$/.exec(gameState.season?.id ?? "")?.[1]);
      return { klub: dort.klub, rest: Number.isFinite(saison) ? dort.e - saison + 1 : null };
    }
  }
  return { klub: null, rest: null };
}

/** Die persoenliche Lage eines Spielers; `null` ohne Regel oder vor der ersten abgelaufenen Saison. */
export function leistungsGehaltLageFuer(gameState: Stand | null | undefined, playerId: string): Lage | null {
  const buch = gameState?.seasonState?.leistungsGehalt;
  if (!gameState || !buch?.je || !leistungsGehaltAktivFuer(gameState)) return null;
  const eintrag = buch.je[playerId];
  if (!eintrag) return null;
  const { klub, rest, unsere } = standVon(gameState, playerId);
  const ausgleich = unsere && buch.ausgleichUnsere != null && lageAusgleichAktivFuer(gameState) ? buch.ausgleichUnsere : buch.ausgleich;
  return lageAus(eintrag, ausgleich, klub, rest);
}

/**
 * Die Lage OHNE den eigenen Ausgleich unserer Klubs (`lageAusgleich`): nur fuer die +30-%-Grenze aus Lage und Alter und die
 * Star-Erkennung. Gemessen am gesenkten Faktor wuerde die Grenze den Altersaufschlag um genau denselben Betrag anheben, und bei
 * Laufzeit 3 bis 5 kaeme die Senkung nie an (29.12., Alara Silverlight: 12,11 vorher wie nachher).
 */
export function leistungsGehaltFaktorOhneUnsereFuer(gameState: Stand | null | undefined, playerId: string): number {
  const buch = gameState?.seasonState?.leistungsGehalt;
  const lage = leistungsGehaltLageFuer(gameState, playerId);
  if (!gameState || !buch || !lage) return 1;
  const { klub, rest } = standVon(gameState, playerId);
  return lageAus(buch.je[playerId]!, buch.ausgleich, klub, rest).faktor;
}

/** DER FAKTOR auf die Forderung eines neuen Vertrags; 1 ohne Regel. */
export function leistungsGehaltFaktorFuer(gameState: Stand | null | undefined, playerId: string): number {
  return leistungsGehaltLageFuer(gameState, playerId)?.faktor ?? 1;
}
