/**
 * NAMEN DER NACHFOLGER JE VOLK (28.12., Teil `nachfolger`, Doku `docs/regeln/karriere-ende.md`).
 *
 * Der Zusatz haengt immer am STAMMNAMEN (Name der ersten Generation), nie am Zusatz des Vorgaengers. Die Variante
 * ist je Stammspieler einmal gezogen (`variante` 0/1). Rein, ohne Zufall und ohne Spielstand.
 */

export const NAMEN_HOECHSTLAENGE = 24;

type Geschlecht = "m" | "f" | null;

type Variante = {
  /** Name der zweiten Generation; `null` = fuer diesen Stamm nicht bildbar (Geschlecht, mehrere Woerter). */
  zweite: (stamm: string, g: Geschlecht) => string | null;
  /** Ab der dritten Generation: die Zaehlform dieser Variante bzw. des Volkes; fehlt = Stamm plus roemische Zahl. */
  weitere?: (stamm: string, g: Geschlecht, gen: number) => string | null;
};

const ROEMISCH: ReadonlyArray<[number, string]> = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];

export function roemisch(zahl: number): string {
  let rest = zahl;
  let aus = "";
  for (const [wert, zeichen] of ROEMISCH) {
    while (rest >= wert) {
      aus += zeichen;
      rest -= wert;
    }
  }
  return aus;
}

function ausRoemisch(wort: string): number | null {
  if (!/^[IVX]+$/.test(wort)) return null;
  for (let n = 1; n <= 39; n += 1) if (roemisch(n) === wort) return n;
  return null;
}

const mehrereWoerter = (stamm: string) => /\s/.test(stamm);
const art = (g: Geschlecht) => (g === "m" ? "der" : g === "f" ? "die" : null);
const roem = (stamm: string, gen: number) => `${stamm} ${roemisch(gen)}`;

const fest = (zusatz: string): Variante => ({ zweite: (s) => `${s} ${zusatz}` });
const vorn = (praefix: string): Variante => ({ zweite: (s) => (mehrereWoerter(s) ? null : `${praefix}-${s}`) });
const von = (titel: string): Variante => ({ zweite: (s) => `${titel} von ${s}` });
const beiname = (wort: string): Variante => ({ zweite: (s, g) => (art(g) ? `${s} ${art(g)} ${wort}` : null) });
/** „der/die Dritte“ ab der dritten Generation, ab der vierten roemisch. */
const dritte = (s: string, g: Geschlecht, gen: number) => (gen === 3 && art(g) ? `${s} ${art(g)} Dritte` : null);

const VARIANTEN: Readonly<Record<string, readonly [Variante, Variante]>> = {
  Human: [fest("Jr."), beiname("Jüngere")],
  Divine: [fest("II"), beiname("Erneuerte")],
  Demon: [fest("II"), von("Brut")],
  Construct: [
    { zweite: (s) => `${s} Mk II`, weitere: (s, _g, gen) => `${s} Mk ${roemisch(gen)}` },
    { zweite: (s) => `${s} 2.0`, weitere: (s, _g, gen) => `${s} ${gen}.0` },
  ],
  Elf: [
    { zweite: (s, g) => (g === "f" ? `Erbin von ${s}` : g === "m" ? `Erbe von ${s}` : null) },
    { ...beiname("Zweite"), weitere: dritte },
  ],
  Plant: [
    von("Ableger"),
    { zweite: (s) => `${s} Zweitblüte`, weitere: (s, _g, gen) => (gen === 3 ? `${s} Drittblüte` : null) },
  ],
  Animal: [vorn("Jung"), fest("Jr.")],
  Orc: [vorn("Jung"), von("Blut")],
  Tauren: [
    { zweite: (s) => `${s} Zweithorn`, weitere: (s, _g, gen) => (gen === 3 ? `${s} Dritthorn` : null) },
    { ...vorn("Jung"), weitere: (s, _g, gen) => (gen === 3 ? `${s} Dritthorn` : null) },
  ],
  Dwarf: [
    { ...vorn("Jung"), weitere: dritte },
    { ...beiname("Zweite"), weitere: dritte },
  ],
  Gnom: [
    { ...vorn("Klein"), weitere: (s, _g, gen) => `${s} Version ${gen}` },
    { zweite: (s) => `${s} Version 2`, weitere: (s, _g, gen) => `${s} Version ${gen}` },
  ],
  Goblin: [
    { zweite: (s) => `${s} Nr. 2`, weitere: (s, _g, gen) => `${s} Nr. ${gen}` },
    { zweite: (s) => `${s} Junior`, weitere: (s, _g, gen) => `${s} Nr. ${gen}` },
  ],
  Aqua: [
    { zweite: (s) => `${s} Zweite Welle`, weitere: (s, _g, gen) => (gen === 3 ? `${s} Dritte Welle` : null) },
    { ...fest("II"), weitere: (s, _g, gen) => (gen === 3 ? `${s} Dritte Welle` : null) },
  ],
  Lizard: [fest("Frischschuppe"), beiname("Jüngere")],
  Dragon: [{ zweite: (s) => `Jungdrache ${s}` }, fest("II")],
  Alien: [
    { zweite: (s) => `${s}-2`, weitere: (s, _g, gen) => `${s}-${gen}` },
    { zweite: (s) => `${s} Zweitform`, weitere: (s, _g, gen) => (gen === 3 ? `${s} Drittform` : null) },
  ],
  Mutant: [
    { zweite: (s) => `${s} Beta`, weitere: (s, _g, gen) => (gen === 3 ? `${s} Gamma` : null) },
    { ...fest("II"), weitere: (s, _g, gen) => (gen === 3 ? `${s} Gamma` : null) },
  ],
  Voidborn: [von("Echo"), fest("II")],
};

const STANDARD: readonly [Variante, Variante] = [fest("II"), fest("Jr.")];

/** Rang, Beruf und Ritterschlag muss man sich verdienen; Herrschertitel (King, Lady, Graf ...) erben. */
const VERDIENTE_TITEL = /^(?:(?:General|Captain|Cpt|Lt|Sgt|Pvt|Col|Maj|Officer|Admiral|Warchief|Chief|Dr|Prof|Professor|Sir|Ser|Master|Mayor)\.?\s+)+/i;

/** Verdiente Titel und Beinamen mit „the“ fallen weg; bleibt nichts uebrig, bleibt der ganze Name. */
export function stammOhneTitel(name: string): string {
  const ohne = name.trim().replace(VERDIENTE_TITEL, "").replace(/\s+(?:of\s+)?the\s+.*$/, "").trim();
  return ohne || name.trim();
}

/** Steht schon eine Nummer am Ende, zaehlt sie weiter („Skye EX30“ zu „Skye EX31“, „Galor V“ zu „Galor VI“). */
function weiterGezaehlt(stamm: string, schritte: number): string | null {
  const roemischTreffer = /^(.*[\s-])([IVX]+)$/.exec(stamm);
  if (roemischTreffer && roemischTreffer[2] !== "X") {
    const n = ausRoemisch(roemischTreffer[2]!);
    if (n != null) return `${roemischTreffer[1]}${roemisch(n + schritte)}`;
  }
  const zahl = /^(.*?)(\d+)$/.exec(stamm);
  if (zahl) return `${zahl[1]}${Number(zahl[2]) + schritte}`;
  return null;
}

function geschlechtVon(gender: string | null | undefined): Geschlecht {
  return gender === "m" || gender === "f" ? gender : null;
}

export type NachfolgerNameEingabe = {
  /** Name der ersten Generation. */
  stammName: string;
  race: string | null | undefined;
  gender: string | null | undefined;
  /** Generation des Nachfolgers, ab 2. */
  generation: number;
  variante: 0 | 1;
  /** Schon vergebene Namen (lebende Spieler, Ehemalige, Werkstatt-Figuren). */
  vergeben: (name: string) => boolean;
};

export function nachfolgerName(e: NachfolgerNameEingabe): string {
  const g = geschlechtVon(e.gender);
  let stamm = stammOhneTitel(e.stammName);
  let gen = Math.max(2, e.generation);
  const junior = /\s+(?:Jr|Sr)\.?$/i.exec(stamm);
  if (junior) {
    // Ein „Jr.“ im Stamm zaehlt schon als eigene Generation.
    stamm = stamm.slice(0, junior.index);
    gen += 1;
  }
  const paar = stamm.includes("&");
  const varianten = VARIANTEN[e.race ?? ""] ?? STANDARD;
  const reihenfolge = e.variante === 0 ? [varianten[0], varianten[1]] : [varianten[1], varianten[0]];

  const kandidaten: string[] = [];
  const nummer = weiterGezaehlt(stamm, gen - 1);
  if (nummer) kandidaten.push(nummer);
  else if (!paar) {
    if (gen === 2) {
      for (const v of reihenfolge) {
        const name = v.zweite(stamm, g);
        if (name) kandidaten.push(name);
      }
    } else {
      // Die Variante des Vorgaengers zaehlt weiter; hat sie keine Zaehlform, die roemische Zahl.
      const bildbar = reihenfolge.find((v) => v.zweite(stamm, g) != null) ?? reihenfolge[0]!;
      const name = bildbar.weitere?.(stamm, g, gen);
      if (name) kandidaten.push(name);
    }
  }
  kandidaten.push(roem(stamm, gen));

  const frei = kandidaten.filter((n) => !e.vergeben(n));
  const passend = frei.find((n) => n.length <= NAMEN_HOECHSTLAENGE);
  if (passend) return passend;
  if (frei.length > 0) return [...frei].sort((a, b) => a.length - b.length)[0]!;
  for (let n = gen + 1; ; n += 1) {
    const name = nummer ? weiterGezaehlt(stamm, n - 1)! : roem(stamm, n);
    if (!e.vergeben(name)) return name;
  }
}
