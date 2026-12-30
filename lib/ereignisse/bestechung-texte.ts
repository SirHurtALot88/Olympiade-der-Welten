/**
 * KABINENBRIEF NACH EINER BESTECHUNG als Bausteine (`bestechung-texte-daten.ts`): Einstieg, Anliegen (mit dem Betrag), Lage und Schluss
 * bzw. Rueckbezug, dazu je Antwort der Satz des Managers und die Reaktion danach. Nur Text: Antworten und Buchung stehen in
 * `katalog-bestechung.ts`. Ohne Zufall: gleiche Lage und gleiches Gedaechtnis geben denselben Brief.
 */
import {
  BESTECHUNG_ABSAETZE,
  BESTECHUNG_REAKTIONEN,
  BESTECHUNG_SAETZE,
  BESTECHUNG_SCHIRIS,
  type Bedingung,
  type BestechungsAbsatz,
  type BestechungsErg,
  type BestechungsMoral,
  type BestechungsTat,
  type BestechungsWirk,
} from "@/lib/ereignisse/bestechung-texte-daten";
import type { Stimme, TextHaltung } from "@/lib/text/stimmen";
import { textSaat, type TextGedaechtnis } from "@/lib/text/textbausteine";

export type BestechungsTextLage = {
  saat: string;
  name: string;
  stimme: Stimme;
  haltung: TextHaltung;
  moral: BestechungsMoral;
  erg: BestechungsErg;
  wirk: BestechungsWirk;
  /** Antwort beim vorigen Mal (derselbe Spieler, derselbe Manager). */
  letzte: BestechungsTat | null;
  /** Kurzkennung des Schiris ("ottokar"). */
  schiri: string;
  gegner: string;
  /** "beim Football" */
  beim: string;
  betrag: string;
  mitspieler: string | null;
  /** Mitten im Spiel bestochen: Absaetze, die "vor dem Spiel" sagen, passen dann nicht. */
  imSpiel: boolean;
};

/** Absaetze, die den Zeitpunkt "vor dem Spiel" behaupten. */
export const SAGT_VORHER = /vor dem Spiel|vorm Spiel|vor dem Anpfiff|Bevor es \{beim\} losging|Ich habe vorher bezahlt/i;

const drin = <T,>(bed: T | T[] | undefined, wert: T) => bed === undefined || (Array.isArray(bed) ? bed.includes(wert) : bed === wert);

function passt(b: Bedingung & { text: string }, l: BestechungsTextLage): boolean {
  const schiri = BESTECHUNG_SCHIRIS[l.schiri]!;
  return (
    drin(b.erg, l.erg) &&
    drin(b.wirk, l.wirk) &&
    drin(b.fall, l.letzte ? "wieder" : "erst") &&
    (b.letzte === undefined || (l.letzte !== null && b.letzte.includes(l.letzte))) &&
    !(l.letzte !== null && b.nichtLetzte?.includes(l.letzte)) &&
    drin(b.haltung, l.haltung) &&
    drin(b.moral, l.moral) &&
    (!b.sehend || !schiri.blind) &&
    (!b.mit || Boolean(l.mitspieler)) &&
    (!b.nurSchiri || b.nurSchiri === schiri.g) &&
    !(l.imSpiel && SAGT_VORHER.test(b.text))
  );
}

const FUERWORT = { m: { sEr: "er", sIhn: "ihn", sIhm: "ihm" }, f: { sEr: "sie", sIhn: "sie", sIhm: "ihr" }, n: { sEr: "es", sIhn: "es", sIhm: "ihm" } };

function fuelle(text: string, l: BestechungsTextLage): string {
  const s = BESTECHUNG_SCHIRIS[l.schiri]!;
  const w: Record<string, string | null> = { name: l.name, gegner: l.gegner, betrag: l.betrag, beim: l.beim, mitspieler: l.mitspieler, schiri: s.nom, schiriAkk: s.akk, schiriDat: s.dat, schiriKurz: s.kurz, ...FUERWORT[s.g] };
  const roh = text.replace(/\{(\w+)\}/g, (_, k: string) => w[k] ?? "");
  // Satzanfang gross (nur noetig, weil „die Blinde Berta“ einen Artikel hat).
  return roh.replace(/(^|[.?!:] |„)(die|der) Blinde/g, (_, v: string, a: string) => `${v}${a[0]!.toUpperCase()}${a.slice(1)} Blinde`);
}

/** Reihenfolge der Absaetze. „knapp“ (ohne Lage) nur fuer Leute, die wenig reden. */
const PLAENE: ReadonlyArray<{ id: string; folge: Array<"E" | "A" | "L" | "Z">; stand: string[]; stimmen?: Stimme[] }> = [
  { id: "klassisch", folge: ["E", "A", "L", "Z"], stand: ["offen", "gesagt"] },
  { id: "erst-die-Lage", folge: ["E", "L", "A", "Z"], stand: ["gesagt"] },
  { id: "knapp", folge: ["E", "A", "Z"], stand: ["gesagt"], stimmen: ["stiller", "hitzkopf"] },
];

/** Jedes Bild nur einmal je Brief, und nie Zettel und Anwesenheit gemischt. */
function vertraeglich(teile: BestechungsAbsatz[]): boolean {
  const bilder = teile.flatMap((t) => t.bild ?? []);
  return new Set(bilder).size === bilder.length && new Set(teile.map((t) => t.form).filter(Boolean)).size <= 1;
}

const gelesen = (g: TextGedaechtnis, id: string) => (g.oft[id] ? g.oft[id]! * 1000 + 200 / (1 + g.nr - (g.zuletzt[id] ?? 0)) : 0);
const genau = (b: Bedingung) => [b.erg, b.haltung, b.moral, b.letzte, b.fall].filter((x) => x !== undefined).length;
const rauschen = (s: string) => (textSaat(s) % 1000) / 1000;

export type BestechungsBriefText = {
  titel: string;
  absaetze: string[];
  antworten: Array<{ tat: BestechungsTat; satz?: string; reaktion?: { id: string; text: string } }>;
  /** Bausteine, die als gelesen zaehlen (ohne die Reaktionen). */
  ids: string[];
};

const ZETTEL_TREFFEN = ["Am Abend lauft ihr euch doch noch über den Weg. ", "Später wartet jemand neben deiner Tür. ", "Wenig später klopft es bei dir. "];

export function bestechungTexte(l: BestechungsTextLage, g: TextGedaechtnis): BestechungsBriefText | null {
  const saat = `${l.saat}|${l.name}`;
  const pool = BESTECHUNG_ABSAETZE.filter((b) => b.stimme === l.stimme && passt(b, l));
  const lageAbs = pool.filter((b) => b.art === "L");
  const enden = pool.filter((b) => b.art === (l.letzte ? "R" : "S"));
  let bester: { note: number; liste: BestechungsAbsatz[] } | null = null;
  for (const p of PLAENE.filter((x) => !x.stimmen || x.stimmen.includes(l.stimme))) {
    for (const E of pool.filter((b) => b.art === "E" && p.stand.includes(b.stand!))) {
      for (const A of pool.filter((b) => b.art === "A" && b.nach === E.stand)) {
        for (const Z of enden) {
          for (const L of p.folge.includes("L") ? lageAbs : [null]) {
            const teile = { E, A, L: L!, Z };
            const liste = p.folge.map((k) => teile[k]);
            if (!vertraeglich(liste)) continue;
            const note =
              Math.max(...liste.map((b) => gelesen(g, b.id))) +
              liste.reduce((s, b) => s + gelesen(g, b.id) - genau(b) * 0.15, 0) +
              rauschen(`${saat}|${p.id}|${liste.map((b) => b.id).join(",")}`) +
              (p.id === "knapp" ? 0.6 : 0);
            if (!bester || note < bester.note) bester = { note, liste };
          }
        }
      }
    }
  }
  if (!bester) return null;
  const nimm = <T extends Bedingung & { id: string }>(kandidaten: readonly T[], schluessel: string, bonus: (k: T) => number = () => 0): T | null =>
    kandidaten
      .map((k) => ({ k, n: gelesen(g, k.id) - genau(k) * 0.15 - bonus(k) + rauschen(`${saat}|${schluessel}|${k.id}`) }))
      .sort((a, b) => a.n - b.n)[0]?.k ?? null;

  const ids = bester.liste.map((b) => b.id);
  const zettel = bester.liste.some((b) => b.form === "zettel");
  const antworten = ([1, 2, 3, 4] as const).map((tat) => {
    const s = nimm(BESTECHUNG_SAETZE.filter((x) => x.tat === tat && passt(x, l)), "K");
    if (s) ids.push(s.id);
    const r = nimm(
      BESTECHUNG_REAKTIONEN.filter((x) => x.tat === tat && (x.stimme === l.stimme || x.stimme === "alle") && passt(x, l)),
      `R${tat}`,
      (x) => (x.stimme === "alle" ? 0 : 0.5),
    );
    // Wer nur geschrieben hat, steht noch nicht vor dir: die Reaktion braucht erst das Treffen.
    const vorweg = zettel ? ZETTEL_TREFFEN[textSaat(`${saat}|${r?.id}`) % ZETTEL_TREFFEN.length]! : "";
    return { tat, ...(s ? { satz: fuelle(s.text, l) } : {}), ...(r ? { reaktion: { id: r.id, text: vorweg + fuelle(r.text, l) } } : {}) };
  });

  return {
    titel: zettel ? `${l.name} hat dir geschrieben` : `${l.name} will dich sprechen`,
    absaetze: bester.liste.map((b) => fuelle(b.text, l)),
    antworten,
    ids,
  };
}
