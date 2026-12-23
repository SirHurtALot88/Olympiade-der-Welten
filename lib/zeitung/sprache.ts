/**
 * Die deutschen Fallen der Zeitung an EINER Stelle (Abschnitt 9.5): Einzahl/Mehrzahl und Artikel je Klub, Geschlecht der
 * Spieler, Zahlwoerter, Disziplinen mit Artikel. Saetze werden fertig geschrieben, eingesetzt werden nur Namen und Zahlen.
 */
import type { Stueck, Text } from "@/lib/zeitung/typen";

type Wert = string | number | Stueck | Text;

/** Template fuer einen Satz mit anklickbaren Namen: satz`${k.Nom} ${k.v("gewinnt", "gewinnen")}.` */
export function satz(teile: TemplateStringsArray, ...werte: Wert[]): Text {
  const aus: Text = [];
  const dazu = (w: Wert) => {
    if (Array.isArray(w)) w.forEach(dazu);
    else if (typeof w === "object") aus.push(w);
    else {
      const s = String(w);
      if (!s) return;
      const letzte = aus[aus.length - 1];
      if (typeof letzte === "string") aus[aus.length - 1] = letzte + s;
      else aus.push(s);
    }
  };
  teile.forEach((t, i) => {
    dazu(t);
    if (i < werte.length) dazu(werte[i]!);
  });
  return aus;
}

export function klartext(t: Text): string {
  return t.map((s) => (typeof s === "string" ? s : s.name)).join("");
}

/** Aufzaehlung: "A", "A und B", "A, B und C". */
export function reihe(teile: Text[]): Text {
  const aus: Text = [];
  teile.forEach((t, i) => {
    if (i > 0) aus.push(i === teile.length - 1 ? " und " : ", ");
    aus.push(...t);
  });
  return aus;
}

type Gattung = "pl" | "m" | "f" | "n" | "ohne";

/** Klubnamen, bei denen die Regel "endet auf s = Mehrzahl" nicht stimmt. "ohne" = Einzahl ohne Artikel ("Well Done zahlt"). */
const GATTUNG: Record<string, Gattung> = {
  "Armageddon Aftermath": "ohne",
  "Catch of the Day": "ohne",
  "Cold Steel": "ohne",
  "Dire Legion": "f",
  "Hostile Takeover": "ohne",
  "Lost Kingdom": "n",
  "Last Ride": "ohne",
  "Mortal Sin": "ohne",
  "Natures Wrath": "ohne",
  "Pirate Crew": "f",
  "Project Suicide": "ohne",
  "Royal Court": "ohne",
  "The Chantry": "ohne",
  "The Giants": "ohne",
  "Vicious & Delicious": "ohne",
  "Well Done": "ohne",
  "Death Peaches": "pl",
  "Loaded Dice": "pl",
  "Side Effects": "pl",
};
/** Einige Namen ohne Artikel stehen trotzdem in der Mehrzahl. */
const MEHRZAHL_OHNE_ARTIKEL = new Set(["The Giants"]);

export type KlubSatz = {
  /** Nur der Name (anklickbar). */
  n: Text;
  /** Mit Artikel, mitten im Satz: "die Hell Raisers", "Well Done". */
  nom: Text;
  /** Mit Artikel am Satzanfang: "Die Hell Raisers". */
  Nom: Text;
  akk: Text;
  dat: Text;
  /** "bei den Hell Raisers", "beim Lost Kingdom", "bei Well Done". */
  bei: Text;
  Bei: Text;
  /** Verbform: erst Einzahl, dann Mehrzahl. */
  v: (einzahl: string, mehrzahl: string) => string;
};

export function klubSatz(id: string, name: string): KlubSatz {
  const n: Text = [{ art: "klub", id, name }];
  const g: Gattung = GATTUNG[name] ?? (name.endsWith("s") ? "pl" : "ohne");
  const mit = (artikel: string): Text => (artikel ? [`${artikel} `, ...n] : n);
  const artikel = g === "pl" || g === "f" ? "die" : g === "n" ? "das" : g === "m" ? "der" : "";
  const akk = g === "m" ? "den" : artikel;
  const dat = g === "pl" ? "den" : g === "f" ? "der" : g === "m" || g === "n" ? "dem" : "";
  const bei: Text = g === "n" || g === "m" ? ["beim ", ...n] : dat ? [`bei ${dat} `, ...n] : ["bei ", ...n];
  const mehrzahl = g === "pl" || MEHRZAHL_OHNE_ARTIKEL.has(name);
  return {
    n,
    nom: mit(artikel),
    Nom: mit(artikel ? artikel[0]!.toUpperCase() + artikel.slice(1) : ""),
    akk: mit(akk),
    dat: mit(dat),
    bei,
    Bei: [(bei[0] as string).replace(/^b/, "B"), ...bei.slice(1)],
    v: (einzahl, plural) => (mehrzahl ? plural : einzahl),
  };
}

const ZAHLWORT = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
export function zahlwort(n: number): string {
  return Number.isInteger(n) && n >= 0 && n < ZAHLWORT.length ? ZAHLWORT[n]! : zahl(n);
}
export function Zahlwort(n: number): string {
  const w = zahlwort(n);
  return w[0]!.toUpperCase() + w.slice(1);
}
export function zahl(n: number, stellen = 1): string {
  return n.toLocaleString("de-DE", { maximumFractionDigits: stellen });
}
export function komma(n: number, stellen: number): string {
  return n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}
export function punkte(n: number): string {
  return n === 1 ? "einen Punkt" : `${zahlwort(n)} Punkte`;
}
/** Dativ: "mit einem Punkt", "mit drei Punkten". */
/** Dativ: "nach einem Spieltag", "nach drei Spieltagen". */
export function spieltagen(n: number): string {
  return n === 1 ? "einem Spieltag" : `${zahlwort(n)} Spieltagen`;
}

export function mitPunkten(n: number): string {
  return n === 1 ? "einem Punkt" : `${zahlwort(n)} Punkten`;
}

/** Disziplinen mit Artikel: `das` ("das Time Trial") und `im` ("im Time Trial"). Kurze Name fuer Ergebniszeilen. */
const DISZIPLIN: Record<string, [das: string, im: string]> = {
  basketball: ["das Basketball", "im Basketball"],
  battlefield: ["das Battlefield", "im Battlefield"],
  breaking: ["das Breaking", "im Breaking"],
  climbing: ["das Climbing", "im Climbing"],
  eiskunstlauf: ["den Eiskunstlauf", "im Eiskunstlauf"],
  fechten: ["das Fechten", "im Fechten"],
  football: ["das Football", "im Football"],
  gewichtheben: ["das Gewichtheben", "im Gewichtheben"],
  hockey: ["das Hockey", "im Hockey"],
  "i-spy": ["I Spy", "in I Spy"],
  "mini-dm": ["das Mini-DM", "im Mini-DM"],
  showcase: ["das Showcase", "im Showcase"],
  "speed-schach": ["das Schach", "im Schach"],
  spurt: ["den Spurt", "im Spurt"],
  staffel: ["die Staffel", "in der Staffel"],
  "takeshis-castle": ["das Takeshi", "im Takeshi"],
  tdm: ["das TDM", "im TDM"],
  tennis: ["das Tennis", "im Tennis"],
  "time-trial": ["das Time Trial", "im Time Trial"],
  wettessen: ["das Wettessen", "im Wettessen"],
};
/** `das` steht im Akkusativ ("gewinnen das Time Trial", "gewinnen den Spurt"). */
export function disziplin(id: string, name: string): { das: string; im: string; name: string } {
  const d = DISZIPLIN[id];
  return { das: d?.[0] ?? name, im: d?.[1] ?? `in ${name}`, name: id === "eiskunstlauf" ? "Eiskunstlauf" : name };
}

export type SpielerSatz = {
  n: Text;
  /** "er"/"sie", sonst `null` (dann eine Fassung ohne Fuerwort bzw. den Namen nehmen). */
  er: "er" | "sie" | null;
  /** Fuerwort, notfalls der Name. */
  erOderName: Text;
  ErOderName: Text;
};

export function spielerSatz(id: string, name: string, gender: string | null | undefined): SpielerSatz {
  const n: Text = [{ art: "spieler", id, name }];
  const er = gender === "m" ? "er" : gender === "f" ? "sie" : null;
  return { n, er, erOderName: er ? [er] : n, ErOderName: er ? [er === "er" ? "Er" : "Sie"] : n };
}

/** Fester Streuwert aus Text (FNV-1a), damit dieselbe Ausgabe immer dieselben Fassungen zeigt. */
export function streu(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
