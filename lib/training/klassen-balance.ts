/**
 * KLASSEN-AUSGLEICH (29.12., Stempel `klassenAusgleich`, Doku `docs/regeln/klassen-ausgleich.md`). Reine Rechnung.
 *
 * Chris, 28.12.: „ich hatte selber ja immer geguckt ... was ist die erstbeste, die zweitbeste und die drittbeste Klasse. Und dann ...
 * wenn der Abstand sehr hoch ist von Klasse 1 zu Klasse 2, dass die dann ja auf jeden Fall nicht Klasse 2 werden ... Aber Leute, die
 * Klasse 1, 2 und 3 super nah beieinander haben, die kriegen dann eine von den Unterbesetzten.“ Ziel: alle Klassen etwa gleich besetzt,
 * Hero und Badass zählen zusammen.
 *
 * Die Klassengewichte bleiben unangetastet. Damit „erstbeste Klasse“ überhaupt fair ist (sonst wären 621 von 3.000 Berserker und 37 Tactician),
 * bekommt jede Klasse einen Zuschlag, so nachgestellt, dass die reine Rangfolge alle gleich besetzen würde (`kalibriereZuschlaege`).
 * Gewechselt wird trotzdem nur, wessen Werte sich seit Erhalt der jetzigen Klasse wirklich verschoben haben (Anker = die zwölf Werte von damals).
 */
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import {
  CLASS_PROGRESSION_WEIGHTS,
  PROGRESSION_ATTRIBUTE_ORDER,
  PROGRESSION_CLASS_ORDER,
  type ProgressionClassName,
} from "@/lib/training/class-progression-config";

/** Stellschrauben, geeicht an den fünf Saisonständen (scripts/klassen/nachweis.ts). Einheit: Klassenpunkte. */
export const KLASSEN_AUSGLEICH_ZAHLEN = {
  /** Abstand Klasse 1 zu Klasse 2, ab dem jemand „klar“ in Klasse 1 liegt. */
  klar: 14,
  /** Bis zu diesem Abstand zur besten Klasse gilt eine Klasse als „nah“ (Kandidat für den Ausgleich). */
  nah: 10,
  /** Mindestverschiebung (neue minus alte Klasse, gegenüber dem Anker) für einen klaren Wechsel. */
  schubKlar: 12,
  /** Mindestverschiebung für einen knappen Wechsel in eine unterbesetzte Klasse. */
  schubKnapp: 6,
  /** Toleranz um 1/12, innerhalb der nicht mehr ausgeglichen wird. */
  toleranz: 0.05,
};

export type KlassenWerte = readonly number[];
export type KlassenGruppe = ProgressionClassName | "HeroBadass";

export const klassenGruppe = (k: ProgressionClassName): KlassenGruppe => (k === "Hero" || k === "Badass" ? "HeroBadass" : k);

const GEWICHTE: number[][] = PROGRESSION_CLASS_ORDER.map((k) => PROGRESSION_ATTRIBUTE_ORDER.map((a) => CLASS_PROGRESSION_WEIGHTS[k][a]));
const ANZAHL_GRUPPEN = new Set(PROGRESSION_CLASS_ORDER.map(klassenGruppe)).size;

/** Die zwölf Werte in fester Reihenfolge; `null`, wenn auch nur einer fehlt. */
export function werteVektor(attribute: Partial<Record<PlayerGeneratorAttributeName, number | null>> | null | undefined): number[] | null {
  if (!attribute) return null;
  const aus: number[] = [];
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const w = attribute[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    aus.push(Math.round(w * 10) / 10);
  }
  return aus;
}

export function rohPunkte(werte: KlassenWerte): number[] {
  return GEWICHTE.map((g) => g.reduce((s, gewicht, i) => s + gewicht * werte[i]!, 0));
}

const platz = (k: ProgressionClassName) => PROGRESSION_CLASS_ORDER.indexOf(k);

function besteIndex(punkte: number[], zuschlag: number[]): number {
  let best = 0;
  for (let i = 1; i < punkte.length; i++) if (punkte[i]! + zuschlag[i]! > punkte[best]! + zuschlag[best]!) best = i;
  return best;
}

/** Zielzahl je Klasse (Hero und Badass teilen sich eine Gruppe). */
function zielJeKlasse(n: number): number[] {
  return PROGRESSION_CLASS_ORDER.map((k) => (n / ANZAHL_GRUPPEN) * (klassenGruppe(k) === "HeroBadass" ? 0.5 : 1));
}

/** Zuschläge je Klasse, mit denen die reine Rangfolge alle Klassen gleich besetzen würde. Deterministisch. */
export function kalibriereZuschlaege(alle: readonly KlassenWerte[], runden = 500): number[] {
  const zuschlag = PROGRESSION_CLASS_ORDER.map(() => 0);
  if (alle.length === 0) return zuschlag;
  const punkte = alle.map(rohPunkte);
  const ziel = zielJeKlasse(alle.length);
  let schritt = 8;
  for (let r = 0; r < runden; r++) {
    const zahl = PROGRESSION_CLASS_ORDER.map(() => 0);
    for (const p of punkte) zahl[besteIndex(p, zuschlag)]!++;
    for (let i = 0; i < zuschlag.length; i++) zuschlag[i]! -= (schritt * (zahl[i]! - ziel[i]!)) / ziel[i]!;
    schritt *= 0.993;
  }
  return zuschlag;
}

export type KlassenRang = { klasse: ProgressionClassName; punkte: number };

export function rangfolge(werte: KlassenWerte, zuschlag: readonly number[]): KlassenRang[] {
  return rohPunkte(werte)
    .map((p, i) => ({ klasse: PROGRESSION_CLASS_ORDER[i]!, punkte: p + (zuschlag[i] ?? 0) }))
    .sort((a, b) => b.punkte - a.punkte || platz(a.klasse) - platz(b.klasse));
}

/** Wie weit sich die Werte seit dem Anker von `von` nach `nach` verschoben haben (Zuschläge kürzen sich heraus). */
export function verschiebung(werte: KlassenWerte, anker: KlassenWerte, von: ProgressionClassName, nach: ProgressionClassName): number {
  const jetzt = rohPunkte(werte);
  const damals = rohPunkte(anker);
  return jetzt[platz(nach)]! - jetzt[platz(von)]! - (damals[platz(nach)]! - damals[platz(von)]!);
}

/** Die Eigenschaften, die den Wechsel tragen (größter Zuwachs seit dem Anker, gewichtet nach dem, was `nach` mehr zählt als `von`). */
export function treiber(werte: KlassenWerte, anker: KlassenWerte, von: ProgressionClassName, nach: ProgressionClassName, n = 2): { attribut: PlayerGeneratorAttributeName; von: number; nach: number }[] {
  return PROGRESSION_ATTRIBUTE_ORDER.map((attribut, i) => ({
    attribut,
    von: anker[i]!,
    nach: werte[i]!,
    beitrag: (GEWICHTE[platz(nach)]![i]! - GEWICHTE[platz(von)]![i]!) * (werte[i]! - anker[i]!),
  }))
    .filter((e) => e.beitrag > 0)
    .sort((a, b) => b.beitrag - a.beitrag)
    .slice(0, n)
    .map(({ attribut, von, nach }) => ({ attribut, von, nach }));
}

export type KlassenSpieler = {
  id: string;
  klasse: ProgressionClassName;
  werte: KlassenWerte;
  anker: KlassenWerte;
  /** Hat in der Vorsaison gewechselt: bleibt diesmal (kein Hin und Her). */
  gesperrt?: boolean;
};

export type KlassenWechsel = { id: string; von: ProgressionClassName; nach: ProgressionClassName; art: "klar" | "ausgleich" };

export type KlassenLage = "klar" | "eng";

export function ausgleicheKlassen(spieler: readonly KlassenSpieler[], zahlen = KLASSEN_AUSGLEICH_ZAHLEN): { wechsel: KlassenWechsel[]; zuschlag: number[] } {
  const zuschlag = kalibriereZuschlaege(spieler.map((s) => s.werte));
  const klasse = new Map(spieler.map((s) => [s.id, s.klasse] as const));
  const wechsel: KlassenWechsel[] = [];
  const raenge = new Map(spieler.map((s) => [s.id, rangfolge(s.werte, zuschlag)] as const));
  const bewegt = new Set<string>();
  const zahl = new Map<KlassenGruppe, number>();
  for (const k of PROGRESSION_CLASS_ORDER) zahl.set(klassenGruppe(k), 0);
  for (const s of spieler) zahl.set(klassenGruppe(s.klasse), zahl.get(klassenGruppe(s.klasse))! + 1);

  const wechsle = (s: KlassenSpieler, nach: ProgressionClassName, art: KlassenWechsel["art"]) => {
    const von = klasse.get(s.id)!;
    klasse.set(s.id, nach);
    zahl.set(klassenGruppe(von), zahl.get(klassenGruppe(von))! - 1);
    zahl.set(klassenGruppe(nach), zahl.get(klassenGruppe(nach))! + 1);
    bewegt.add(s.id);
    wechsel.push({ id: s.id, von, nach, art });
  };

  // 1. Klare Fälle: die Werte sind deutlich in eine andere Klasse gewandert.
  for (const s of spieler) {
    if (s.gesperrt) continue;
    const [eins, zwei] = raenge.get(s.id)!;
    if (eins!.klasse === s.klasse || eins!.punkte - zwei!.punkte < zahlen.klar) continue;
    if (verschiebung(s.werte, s.anker, s.klasse, eins!.klasse) >= zahlen.schubKlar) wechsle(s, eins!.klasse, "klar");
  }

  // 2. Knappe Fälle, deren Werte sich wirklich verschoben haben: sie wechseln, solange beide Klassen im Rahmen bleiben oder der Wechsel den Ausgleich verbessert.
  const soll = spieler.length / ANZAHL_GRUPPEN;
  const unten = soll * (1 - zahlen.toleranz);
  const oben = soll * (1 + zahlen.toleranz);
  const kandidaten = spieler.flatMap((s) => {
    if (s.gesperrt || bewegt.has(s.id)) return [];
    const r = raenge.get(s.id)!;
    if (r[0]!.klasse === s.klasse && r[0]!.punkte - r[1]!.punkte >= zahlen.klar) return [];
    return r
      .slice(0, 3)
      .filter((e) => klassenGruppe(e.klasse) !== klassenGruppe(s.klasse) && r[0]!.punkte - e.punkte <= zahlen.nah)
      .flatMap((e) => {
        const schub = verschiebung(s.werte, s.anker, s.klasse, e.klasse);
        return schub >= zahlen.schubKnapp ? [{ s, nach: e.klasse, wert: schub - (r[0]!.punkte - e.punkte) }] : [];
      });
  });
  kandidaten.sort((a, b) => b.wert - a.wert || a.s.id.localeCompare(b.s.id));
  for (let nochmal = true; nochmal; ) {
    nochmal = false;
    for (const k of kandidaten) {
      if (bewegt.has(k.s.id)) continue;
      const von = zahl.get(klassenGruppe(k.s.klasse))!;
      const nach = zahl.get(klassenGruppe(k.nach))!;
      const bleibtImRahmen = nach + 1 <= oben && von - 1 >= unten;
      const gleichtAus = von - nach >= 2 && (nach < unten || von > oben);
      if (!bleibtImRahmen && !gleichtAus) continue;
      wechsle(k.s, k.nach, "ausgleich");
      nochmal = true;
    }
  }
  return { wechsel, zuschlag };
}

/** Startstand der Welt (2.984 Spieler): Zuschläge und Besetzung, für Figuren, die vor einem Spielstand entstehen (Werkstatt). */
export const STANDARD_ZUSCHLAEGE: readonly number[] = [-22.4, 3.3, 12.9, 0.8, -1.4, 12.3, 2.7, -3.5, 11.7, -31.7, -12.2, -1.5, 22.1];
export const STANDARD_BESETZUNG: Record<ProgressionClassName, number> = {
  Berserker: 241, Warlord: 248, Tank: 257, Sprinter: 239, Rogue: 267, Charger: 230, Mage: 251, Overseer: 264, Templar: 229, Bard: 255, Hero: 130, Badass: 120, Tactician: 253,
};

export function besetzungVon(klassen: Iterable<ProgressionClassName>): Record<ProgressionClassName, number> {
  const aus = Object.fromEntries(PROGRESSION_CLASS_ORDER.map((k) => [k, 0])) as Record<ProgressionClassName, number>;
  for (const k of klassen) aus[k]++;
  return aus;
}

/** Klasse für eine neue Figur (Wiedergeburt, Nachfolger, Werkstatt): beste Klasse; bei engem Rennen die am schwächsten besetzte der drei besten. */
export function klasseFuerNeueFigur(
  attribute: Partial<Record<PlayerGeneratorAttributeName, number | null>>,
  besetzung: Record<ProgressionClassName, number> = STANDARD_BESETZUNG,
  zuschlag: readonly number[] = STANDARD_ZUSCHLAEGE,
  zahlen = KLASSEN_AUSGLEICH_ZAHLEN,
): ProgressionClassName {
  const werte = werteVektor(attribute);
  if (!werte) return "Hero";
  const r = rangfolge(werte, zuschlag);
  const nah = r.slice(0, 3).filter((e) => r[0]!.punkte - e.punkte <= zahlen.nah);
  const gruppe = (k: ProgressionClassName) => (klassenGruppe(k) === "HeroBadass" ? besetzung.Hero + besetzung.Badass : besetzung[k]);
  return [...nah].sort((a, b) => gruppe(a.klasse) - gruppe(b.klasse))[0]!.klasse;
}

/** Bleibt eine Klasse nach geänderten Werten vertretbar (nah an der besten)? */
export function klasseBleibtNah(attribute: Partial<Record<PlayerGeneratorAttributeName, number | null>>, klasse: ProgressionClassName, zahlen = KLASSEN_AUSGLEICH_ZAHLEN): boolean {
  const werte = werteVektor(attribute);
  if (!werte) return true;
  const r = rangfolge(werte, STANDARD_ZUSCHLAEGE);
  return r[0]!.punkte - r.find((e) => e.klasse === klasse)!.punkte <= zahlen.nah;
}
