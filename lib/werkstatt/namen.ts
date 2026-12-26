/** Kein Name doppelt (Chris, 26.12.): auch nicht in ähnlicher Schreibweise oder gleichem Klang (Moosbert, Mosbert, Mosbärt). */
const FUELLWORT = new Set(["the", "der", "die", "das", "von", "van", "of", "de"]);
const buchstaben = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "");
const woerter = (s: string) => buchstaben(s).replace(/['’`´]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

export function namensKern(s: string): string {
  const w = woerter(s);
  const ohne = w.filter((x) => !FUELLWORT.has(x));
  return (ohne.length ? ohne : w).join("");
}

export const namensKlang = (s: string) =>
  namensKern(s).replace(/ph/g, "f").replace(/th/g, "t").replace(/ck|qu|c|q/g, "k").replace(/y|ie/g, "i").replace(/z/g, "s").replace(/w/g, "v").replace(/ae/g, "e").replace(/oe/g, "e").replace(/(.)\1+/g, "$1");

/** Zahl der Tippschritte; zwei vertauschte Nachbarn zählen als einer. */
export function namensAbstand(a: string, b: string): number {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) m[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i]![j] = Math.min(m[i - 1]![j]! + 1, m[i]![j - 1]! + 1, m[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i]![j] = Math.min(m[i]![j]!, m[i - 2]![j - 2]! + 1);
    }
  }
  return m[a.length]![b.length]!;
}

/** „gleich“ und „aehnlich“ sind vergeben, „verwandt“ (ein gemeinsames Wort) ist nur ein Hinweis. */
export function vergleicheNamen(a: string, b: string): "gleich" | "aehnlich" | "verwandt" | null {
  const x = namensKern(a);
  const y = namensKern(b);
  if (x === y) return "gleich";
  if (namensKlang(a) === namensKlang(b)) return "aehnlich";
  const kurz = Math.min(x.length, y.length);
  const erlaubt = kurz >= 9 ? 2 : kurz >= 5 ? 1 : 0;
  if (Math.abs(x.length - y.length) <= erlaubt && namensAbstand(x, y) <= erlaubt) return "aehnlich";
  const wb = new Set(woerter(b).filter((w) => w.length >= 4 && !FUELLWORT.has(w)));
  return woerter(a).some((w) => wb.has(w)) ? "verwandt" : null;
}

export function pruefeName(name: string, bestand: ReadonlyArray<{ name: string }>) {
  const vergeben: string[] = [];
  const verwandt: string[] = [];
  for (const p of bestand) {
    const s = vergleicheNamen(name, p.name);
    if (s === "gleich" || s === "aehnlich") vergeben.push(p.name);
    else if (s === "verwandt") verwandt.push(p.name);
  }
  return { vergeben, verwandt };
}
