/**
 * GESCHLECHTSRICHTIGE TEXTE RUND UM DIE BINDE (07.12., Chris: „Bitte auch darauf achten dass "SEIN/IHR" korrekt genutzt wird da wir einige
 * weibliche charaktere haben!“).
 *
 * Quelle ist `player.gender` (im Pool "m", "f", "n", vereinzelt "x"; Filter der App: männlich/weiblich/neutral). Bei neutral gibt es keine
 * Pronomen: der Satz nennt den Namen oder ist so gebaut, dass er ohne er/sie auskommt. Jeder Satz dieses Baus, der ueber einen Spieler
 * spricht, geht durch `nachGeschlecht` bzw. die Bausteine hier; der Test `tests/kapitaens-sprache.test.ts` prueft alle drei Formen.
 */
export type KapitaensGeschlecht = "m" | "f" | "n";

export function kapitaensGeschlecht(gender: string | null | undefined): KapitaensGeschlecht {
  const g = String(gender ?? "").trim().toLowerCase();
  if (["f", "w", "female", "weiblich", "frau"].includes(g)) return "f";
  if (["m", "male", "maennlich", "männlich", "mann"].includes(g)) return "m";
  return "n";
}

/** Waehlt die Fassung fuer das Geschlecht. */
export function nachGeschlecht<T>(g: KapitaensGeschlecht, formen: { m: T; f: T; n: T }): T {
  return formen[g];
}

type Person = { name: string; gender?: string | null };

/** „Kapitän“ / „Kapitänin“; neutral: „Kapitän“ als Amt (Binde), nie als Pronomen. */
export function kapitaensTitel(p: Person): string {
  return nachGeschlecht(kapitaensGeschlecht(p.gender), { m: "Kapitän", f: "Kapitänin", n: "Kapitän" });
}

/** Knopf der Wahl: „Vision zur Kapitänin machen“, „Runo zum Kapitän machen“, neutral „Nim die Binde geben“. */
export function kapitaensErnennenText(p: Person): string {
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: `${p.name} zum Kapitän machen`,
    f: `${p.name} zur Kapitänin machen`,
    n: `${p.name} die Binde geben`,
  });
}

/** „Vision ist Kapitänin“ / „Runo ist Kapitän“ / neutral „Nim trägt die Binde“. */
export function kapitaensIstText(p: Person): string {
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: `${p.name} ist Kapitän`,
    f: `${p.name} ist Kapitänin`,
    n: `${p.name} trägt die Binde`,
  });
}

/** Satz zum Vize: gibt die Haelfte der besten Wirkung dazu und traegt die Binde, wenn der Kapitaen ausfaellt. */
export function vizeSatz(vize: Person, kapitaen: Person, besteWirkung: string, wert: string): string {
  const gv = kapitaensGeschlecht(vize.gender);
  const halbe = nachGeschlecht(gv, {
    m: `gibt die Hälfte seiner besten Wirkung dazu`,
    f: `gibt die Hälfte ihrer besten Wirkung dazu`,
    n: `gibt die Hälfte der eigenen besten Wirkung dazu`,
  });
  const traegt = nachGeschlecht(gv, { m: "trägt er die Binde", f: "trägt sie die Binde", n: `trägt ${vize.name} die Binde` });
  return `${halbe}: ${besteWirkung} ${wert}. Fällt ${kapitaen.name} aus, ${traegt}.`;
}

/** „Vision steht selbst am Brett/auf dem Platz“; neutral mit Namen. */
export function aufDemPlatzSatz(p: Person, aufgestellt: boolean, anderswo?: string | null): string {
  if (aufgestellt) return `${p.name} steht selbst auf dem Platz: volle Wirkung.`;
  // Die Wirkung gilt je Disziplin: halb auch, wenn er heute in der anderen spielt.
  if (anderswo) return `${p.name} spielt heute in ${anderswo}, nicht hier: halbe Wirkung.`;
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: `${p.name} ist nicht aufgestellt: er wirkt von der Bank, halbe Wirkung.`,
    f: `${p.name} ist nicht aufgestellt: sie wirkt von der Bank, halbe Wirkung.`,
    n: `${p.name} ist nicht aufgestellt: Wirkung von der Bank, halb.`,
  });
}

/** Vertretung: „Flimmera trägt die Binde für die verletzte Vision.“ */
export function vertretungSatz(vize: Person, kapitaen: Person, grund: "verletzt" | "weg"): string {
  const gk = kapitaensGeschlecht(kapitaen.gender);
  const fuer =
    grund === "verletzt"
      ? nachGeschlecht(gk, { m: `für den verletzten ${kapitaen.name}`, f: `für die verletzte ${kapitaen.name}`, n: `für ${kapitaen.name} (verletzt)` })
      : nachGeschlecht(gk, { m: `für den abgewanderten ${kapitaen.name}`, f: `für die abgewanderte ${kapitaen.name}`, n: `für ${kapitaen.name} (nicht mehr im Kader)` });
  return `${vize.name} trägt die Binde ${fuer}, mit dem eigenen Profil.`;
}

/** Moral-Grund beim Spieler: „Rückhalt durch Kapitänin Vision“. */
export function bindeGrund(wirkung: string, traeger: Person): string {
  return `${wirkung} (${kapitaensTitel(traeger)} ${traeger.name})`;
}

/** Abgesetzt mitten in der Saison. */
export function abgesetztText(p: Person): string {
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: "Als Kapitän abgesetzt",
    f: "Als Kapitänin abgesetzt",
    n: "Binde abgenommen",
  });
}

/** Auto-Ernennung: „Vision wurde automatisch zur Kapitänin ernannt.“ */
export function autoErnanntText(p: Person): string {
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: `${p.name} wurde automatisch zum Kapitän ernannt`,
    f: `${p.name} wurde automatisch zur Kapitänin ernannt`,
    n: `${p.name} hat die Binde automatisch bekommen`,
  });
}

/** Wechsel-Folge fuer den Abgesetzten, mit Pronomen. */
export function abgesetztFolgeSatz(p: Person, punkte: number): string {
  const z = Math.abs(punkte).toLocaleString("de-DE");
  return nachGeschlecht(kapitaensGeschlecht(p.gender), {
    m: `${p.name} verliert ${z} Moral, weil er die Binde abgeben muss.`,
    f: `${p.name} verliert ${z} Moral, weil sie die Binde abgeben muss.`,
    n: `${p.name} verliert ${z} Moral durch die abgenommene Binde.`,
  });
}
