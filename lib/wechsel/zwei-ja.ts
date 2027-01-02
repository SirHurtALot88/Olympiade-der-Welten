/**
 * ZWEI JA (28.12., Konzept „Lebendige Welt“, Schritt 3, Doku `docs/regeln/zwei-ja.md`).
 *
 * Chris 28.12.: Ein Wechsel braucht zwei Ja, eins vom Spieler, eins vom Klub. Ein Star darf ablösefrei gehen, obwohl das Angebot fair ist,
 * und er sagt warum. Ein Topstar geht fast nie zu einem Abstiegsklub der 2. Liga.
 *
 * REIN: Fakten rein, Urteil raus. Jeder Grund bekommt -3 bis +3 Balken (dafür oder dagegen), der Charakter macht einzelne Balken schwerer.
 * Die Waage ist die Summe aus Balken mal Gewicht. Klar = Ja oder Nein, sonst „knapp“ (kein Versprechen). Fehlt ein Wert (z. B. im
 * Ausland), fällt der Grund weg, er wird nie geraten. Nichts wird gespeichert.
 */
import type { PersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

export const ZWEI_JA_ZAHLEN = {
  /** Ab dieser Waage klar Ja bzw. klar Nein; dazwischen knapp. */
  jaAb: 0.75,
  neinBis: -2.5,
  /** Ein Balken zählt als Grund, ab diesem Betrag (mal Gewicht). */
  nennenAb: 0.9,
  /** Topstar (Niveau-Rang in der Liga) gegen Klub am unteren Ende: fast immer Nein. */
  /** Bleiben ist der Normalfall: so viel Vorschuss hat der heutige Klub bei der Verlängerung. */
  gewohnheit: 1.5,
  star: { niveauAb: 0.9, klubBis: 0.3, gewicht: 3, milde: 2 / 3 },
  /** So viele Spieltage ohne Klub machen ihn um 1 Waage-Punkt nachgiebiger (höchstens `maxNachlass`). */
  ohneKlub: { spieltageJePunkt: 2, maxNachlass: 6, grund: 1 },
  /** Klub unter seinem Mindestkader: so viel nachsichtiger (und nie „nein“). */
  lueckeNachlass: 3,
  karten: { noGoManieren: 7, noGoScore: 2.5, rauBisManieren: 3, verblassen: 0.6 },
} as const;

export type ZweiJaAntwort = "ja" | "nein" | "knapp";

export type SpielerGrundId = "geld" | "einsaetze" | "rang" | "ansehen" | "entwicklung" | "bindung" | "freunde" | "neues" | "stimmung" | "wort" | "heimat" | "ohne_klub";
export type KlubGrundId = "bedarf" | "preis" | "alter" | "charakter" | "umfeld" | "karten" | "luecke";
export type GrundId = SpielerGrundId | KlubGrundId;

export type Grund = {
  id: GrundId;
  /** -3 (spricht klar dagegen) bis +3 (klar dafür). */
  balken: number;
  gewicht: number;
  satz: string;
};

export type ZweiJaUrteil = {
  antwort: ZweiJaAntwort;
  waage: number;
  gruende: Grund[];
  /** Die zwei bis drei stärksten Gründe (stärkste zuerst). */
  staerkste: Grund[];
  satz: string;
  /** Schwerer Minuspunkt des Klubs (Kartensammler bei Klub mit Manieren). Für Menschen nur Warnung. */
  noGo: boolean;
};

const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const runde = (x: number) => Math.round(x * 100) / 100;

/** Gewicht aus einem Charakterwert 1..100: 50 = 1, Extrem ±0,6. */
const schwer = (wert: number, staerke = 0.6) => runde(klemme(1 + ((wert - 50) / 50) * staerke, 0.4, 1.6));

export type SpielerFakten = {
  /** "wechsel" = neuer Klub fragt, "bleiben" = Verlängerung beim heutigen. */
  modus: "wechsel" | "bleiben";
  wesen: PersoenlichkeitsWerte;
  alter: number | null;
  /** Gebotenes Gehalt je Saison; Marktgehalt = was er wert ist; `gehaltJetzt` nur bei Wechsel mit Vertrag. */
  gehaltNeu: number | null;
  gehaltMarkt: number | null;
  gehaltJetzt?: number | null;
  /** Anteil der Spieltage mit Einsatz beim heutigen Klub (0..1), null = unbekannt. */
  einsatzAnteil?: number | null;
  /** Klar schwächer als der Mann vor ihm: draußen sitzen ist dann kein Grund zum Ärger (Konzept „Wer selbst schuld ist“). */
  bankVerdient?: boolean;
  /** Rang nach Stärke im Kader (1 = bester) und Kadergröße. */
  rangNeu?: number | null;
  rangJetzt?: number | null;
  /** Schwächerer Mitspieler spielt oder verdient mehr (nur heutiger Klub). */
  ueberholtVon?: string | null;
  /** Ansehen des Klubs und Niveau des Spielers als Rang 0 (unten) bis 1 (oben). */
  ansehenNeu?: number | null;
  ansehenJetzt?: number | null;
  niveau?: number | null;
  ligaNeu?: "liga1" | "liga2" | null;
  heimatklub?: boolean;
  karriereende?: boolean;
  /** Teil `herz`: zieht ihn das Herz hierher (Heimkehr bzw. Bleiben beim Herzensklub)? `null`/fehlt = Regel aus. */
  herz?: boolean | null;
  /** Teil `herz`: will nach mehreren Saisons weiter. */
  weltenbummler?: boolean;
  /** Gebuchte Spieltage ohne Klub; `null` = hat einen Klub. */
  ohneKlubSeit?: number | null;
  trainingNeu?: number | null;
  trainingJetzt?: number | null;
  bindungNeu?: number | null;
  bindungJetzt?: number | null;
  /** Freunde minus Rivalen im Kader, neu und jetzt. */
  freundeNeu?: number | null;
  /** „Tochter“ usw., wenn im neuen Kader Familie wartet. */
  familieNeu?: string | null;
  freundeJetzt?: number | null;
  saisonsAmOrt?: number | null;
  moral?: number | null;
  /** Wort des Managers -3 (bricht es) bis +3 (hält es); Daten aus „Versprechen und Rollen“, sonst null. */
  wort?: number | null;
};

export type KlubFakten = {
  /** -3 (überflüssig) bis +3 (genau diese Stärke fehlt). */
  bedarf: number | null;
  /** Ablöse plus Gehalt gegen die freie Kasse (1 = alles). */
  preisAnteil: number | null;
  alter: number | null;
  laufzeit: number | null;
  harmonie: number | null;
  manieren: number | null;
  wesen: PersoenlichkeitsWerte;
  freunde: number | null;
  rivalen: number | null;
  /** Bindung aus früherer Zeit (-100..100), null = nie da. */
  frueher: number | null;
  /** Karten gewichtet und verblasst (`kartenScore`), null = keine Akte. */
  karten: number | null;
  /** Kader unter Mindestgröße. */
  luecke: boolean;
};

/** Karten verblassen: gelb 0,2, Zeitstrafe 0,5, rot 1,0; je Saison zurück mal 0,6. `alterSaisons` 0 = laufende. */
export function kartenScore(saisons: ReadonlyArray<{ alterSaisons: number; gelb: number; zeit: number; rot: number }>): number {
  return runde(
    saisons.reduce((s, z) => s + (z.gelb * 0.2 + z.zeit * 0.5 + z.rot) * ZWEI_JA_ZAHLEN.karten.verblassen ** Math.max(0, z.alterSaisons), 0),
  );
}

function geldBalken(neu: number, markt: number, jetzt: number | null | undefined): number {
  const r = neu / markt;
  let b = r >= 1.3 ? 3 : r >= 1.15 ? 2 : r >= 1.02 ? 1 : r >= 0.95 ? 0 : r >= 0.85 ? -1 : r >= 0.7 ? -2 : -3;
  if (jetzt != null && jetzt > 0 && neu < jetzt * 0.98) b -= 1;
  return klemme(b, -3, 3);
}

/** Die besten 6 eines Klubs spielen. */
const einsatzScore = (rang: number) => (rang <= 3 ? 3 : rang <= 6 ? 2 : rang <= 8 ? 0 : rang <= 10 ? -1.5 : -3);

function ohne(a: number | null | undefined): a is null | undefined {
  return a == null || !Number.isFinite(a);
}

export function spielerGruende(f: SpielerFakten): Grund[] {
  const g: Grund[] = [];
  const w = f.wesen;
  const jung = f.alter != null && f.alter <= 23;
  const bleiben = f.modus === "bleiben";
  const heim = f.herz ?? Boolean(f.heimatklub && f.karriereende);
  const add = (id: GrundId, balken: number, gewicht: number, plus: string, minus: string) => {
    const b = klemme(Math.round(balken * 2) / 2, -3, 3);
    if (b !== 0) g.push({ id, balken: b, gewicht: runde(gewicht), satz: b > 0 ? plus : minus });
  };

  if (!ohne(f.gehaltNeu) && !ohne(f.gehaltMarkt) && f.gehaltMarkt > 0) {
    const geld = geldBalken(f.gehaltNeu!, f.gehaltMarkt, bleiben ? null : f.gehaltJetzt);
    // Wer heimkommt, verzichtet: bis zum vollen Verzicht (25 %) ist das Gehalt kein Gegengrund.
    const verzichtet = f.herz === true && f.gehaltNeu! >= f.gehaltMarkt * 0.74;
    add("geld", verzichtet ? Math.max(0, geld) : geld, schwer(100 - w.LOY) * 1.2, "Das Gehalt stimmt.", "Das Gehalt liegt unter seinem Marktpreis.");
  }
  if (!ohne(f.rangNeu)) {
    const roh = einsatzScore(f.rangNeu!);
    // Verlängerung: die wirklichen Einsätze zählen mehr als die Rangliste.
    const basis0 = bleiben && !ohne(f.einsatzAnteil) ? (f.einsatzAnteil! >= 0.5 ? 2 : f.einsatzAnteil! >= 0.2 ? 0 : -2) : roh;
    const basis = f.bankVerdient ? Math.max(basis0, bleiben ? 0 : -1) : basis0;
    const jetzt = !bleiben && !ohne(f.rangJetzt) ? einsatzScore(f.rangJetzt!) : null;
    const b = jetzt == null ? basis : (basis - jetzt) / 2 + basis / 2;
    add(
      "einsaetze",
      b,
      (jung ? 1.3 : 1) * schwer(w.EHR, 0.4),
      bleiben ? "Er spielt hier regelmäßig." : "Dort bekommt er Einsätze.",
      bleiben ? "Er sitzt hier zu oft draußen." : "Dort sitzt er meist draußen.",
    );
  }
  if (f.ueberholtVon) {
    add("rang", bleiben ? -2 : 1.5, schwer(w.RAM, 0.5), `Hier zieht ${f.ueberholtVon} an ihm vorbei, das will er ändern.`, `${f.ueberholtVon} bekommt mehr als er, obwohl er stärker ist.`);
  }
  if (!ohne(f.ansehenNeu) && !ohne(f.niveau)) {
    // Ganz aufgehoben nur bei Heimkehr zum Karriereende oder langer Vereinslosigkeit; eines der beiden allein mildert nur.
    const ausnahme = heim || (f.ohneKlubSeit ?? 0) >= 2 * ZWEI_JA_ZAHLEN.ohneKlub.spieltageJePunkt;
    const abstand = f.ansehenNeu! - f.niveau!;
    const liga = f.ligaNeu === "liga2" ? " in der 2. Liga" : "";
    const milde = !ausnahme && (f.heimatklub || f.karriereende) ? ZWEI_JA_ZAHLEN.star.milde : 1;
    const stern = f.niveau! >= ZWEI_JA_ZAHLEN.star.niveauAb && f.ansehenNeu! <= ZWEI_JA_ZAHLEN.star.klubBis;
    if (stern && !ausnahme) {
      g.push({ id: "ansehen", balken: -3 * milde, gewicht: ZWEI_JA_ZAHLEN.star.gewicht, satz: `So ein kleiner Klub${liga} ist weit unter seinem Niveau.` });
    } else {
      // Normale Spieler stört ein kleiner Klub nicht; nur Überragende messen sich am Ansehen.
      const roh = abstand >= 0.15 ? 2 : abstand >= -0.15 ? 0 : f.niveau! < 0.6 ? 0 : abstand >= -0.35 ? -1.5 : -3;
      const balken = ausnahme ? Math.max(0, roh) : roh < 0 ? roh * milde : roh;
      // Beim Wechsel zählt auch der Schritt nach oben oder unten.
      const schritt = !bleiben && !ohne(f.ansehenJetzt) ? klemme((f.ansehenNeu! - f.ansehenJetzt!) * 4, -2, 2) : 0;
      add("ansehen", balken + (ausnahme ? Math.max(0, schritt) : schritt < 0 ? schritt * milde : schritt), schwer(w.EHR), "Der Klub hat Ansehen und spielt oben mit.", `Der Klub${liga} ist kleiner als sein Anspruch.`);
    }
  }
  if (jung && !ohne(f.trainingNeu)) {
    const jetzt = !bleiben && !ohne(f.trainingJetzt) ? f.trainingJetzt! : 2;
    add("entwicklung", (f.trainingNeu! - jetzt) / 1.5, schwer(w.PRO, 0.4) * 1.2, "Dort kann er sich besser entwickeln.", "Das Trainingszentrum bringt ihn nicht weiter.");
  }
  const bindung = (f.bindungNeu ?? 0) - (bleiben ? 0 : (f.bindungJetzt ?? 0));
  if (f.bindungNeu != null || f.bindungJetzt != null) {
    add("bindung", bindung / 25, schwer(w.LOY, 0.8), bleiben ? "Er hängt an diesem Klub." : "Mit diesem Klub verbindet ihn viel.", "Sein heutiger Klub liegt ihm am Herzen.");
  }
  if (!ohne(f.freundeNeu)) {
    const b = bleiben ? f.freundeNeu! : f.freundeNeu! - (f.freundeJetzt ?? 0);
    add("freunde", b, schwer(w.TEA, 0.5), f.familieNeu ? `Familie: ${f.familieNeu} ist dort.` : bleiben ? "In der Kabine sitzen seine Freunde." : "Dort spielen Freunde von ihm.", bleiben ? "Mit Leuten in der Kabine kommt er nicht aus." : "Dort wartet Ärger in der Kabine.");
  }
  if (((w.LOY ?? 50) <= 44 || f.weltenbummler) && (f.saisonsAmOrt ?? 0) >= 3) {
    const drang = f.weltenbummler ? 2.5 : 1.5;
    add("neues", bleiben ? -drang : drang, f.weltenbummler ? Math.max(1.2, schwer(100 - w.LOY)) : schwer(100 - w.LOY), "Er will etwas Neues sehen.", "Er ist schon lange hier und will weiter.");
  }
  if (!ohne(f.moral)) {
    const b = f.moral! < 35 ? 2.5 : f.moral! < 45 ? 1.5 : f.moral! >= 70 ? -1 : 0;
    // Unzufriedene wollen weg; Zufriedene bleiben lieber.
    add("stimmung", bleiben ? -b : b, 1, bleiben ? "Er fühlt sich wohl." : "Er will weg, die Stimmung ist schlecht.", bleiben ? "Er ist unzufrieden." : "Er ist zufrieden, wo er ist.");
  }
  if (!ohne(f.wort)) {
    add("wort", f.wort!, schwer(w.EHR, 0.4), "Der Manager hält Wort.", "Der Manager hat Versprechen gebrochen.");
  }
  // Kein Wort zu Karrierejahren: der Satz verrät nichts über das Ende.
  if (heim) add("heimat", 3, 1.2, "Er will noch einmal für seinen Klub auflaufen.", "");
  if (f.ohneKlubSeit != null) {
    const n = klemme(1 + f.ohneKlubSeit / ZWEI_JA_ZAHLEN.ohneKlub.spieltageJePunkt, ZWEI_JA_ZAHLEN.ohneKlub.grund, ZWEI_JA_ZAHLEN.ohneKlub.maxNachlass);
    g.push({ id: "ohne_klub", balken: klemme(n, 0, 3), gewicht: n / klemme(n, 0, 3), satz: "Er hat keinen Klub und will spielen." });
  }
  return g;
}

export function klubGruende(f: KlubFakten): { gruende: Grund[]; noGo: boolean } {
  const g: Grund[] = [];
  let noGo = false;
  const w = f.wesen;
  const add = (id: GrundId, balken: number, gewicht: number, satz: string) => {
    const b = klemme(Math.round(balken * 2) / 2, -3, 3);
    if (b !== 0) g.push({ id, balken: b, gewicht: runde(gewicht), satz });
  };
  if (!ohne(f.bedarf)) add("bedarf", f.bedarf!, 1.3, f.bedarf! > 0 ? "Genau diese Stärke fehlt im Kader." : "Der Kader braucht ihn nicht.");
  if (!ohne(f.preisAnteil)) {
    const a = f.preisAnteil!;
    // Ob die Kasse reicht, prüfen Kauf und Vorstand hart; hier ist der Preis nur ein Grund von vielen.
    add("preis", a <= 0.15 ? 2 : a <= 0.3 ? 1 : a <= 0.55 ? 0 : -1.5, 1.2, a <= 0.3 ? "Der Preis passt in die Kasse." : "Der Preis frisst die Kasse.");
  }
  if (!ohne(f.alter)) {
    const jahre = f.laufzeit ?? 1;
    // Ein Nein aus dem Alter allein erst, wenn die Bindung wirklich lang ist (4 Saisons und mehr).
    const b = f.alter! <= 24 ? 1 : f.alter! <= 29 ? 0.5 : f.alter! <= 31 ? (jahre >= 3 ? -1 : 0) : jahre >= 4 ? -2.5 : jahre === 3 ? -1.5 : -0.5;
    add("alter", b, 1, b > 0 ? "Er hat noch Zeit vor sich." : "In den Vertragsjahren lässt er nach.");
  }
  const harmonie = f.harmonie ?? 5;
  const schwierig = (w.AGG - 50) / 25 + (50 - w.TEA) / 25;
  if (harmonie >= 6 && schwierig >= 1.2) add("charakter", -klemme(schwierig, 1, 2.5), 0.8 + (harmonie - 6) * 0.15, "Er ist in der Kabine schwierig.");
  else if (w.TEA >= 63) add("charakter", 1, 1, "Er passt gut in die Kabine.");
  const freunde = f.freunde ?? 0;
  const rivalen = f.rivalen ?? 0;
  const umfeld = freunde - rivalen + (f.frueher != null ? f.frueher / 30 : 0);
  if (umfeld !== 0) add("umfeld", umfeld, 1, umfeld > 0 ? (f.frueher != null && f.frueher > 0 ? "Er kennt den Klub von früher." : "Er hat Freunde im Kader.") : "Im Kader sitzt ein Rivale.");
  if (!ohne(f.karten) && f.karten! > 0) {
    const man = f.manieren ?? 5;
    const k = ZWEI_JA_ZAHLEN.karten;
    if (man > k.rauBisManieren && f.karten! >= k.noGoScore && man >= k.noGoManieren) {
      noGo = true;
      g.push({ id: "karten", balken: -3, gewicht: 2, satz: "Zu viele Karten für einen Klub mit Manieren." });
    } else if (man > k.rauBisManieren && f.karten! >= 1) {
      add("karten", -klemme(f.karten! / 1.5, 0.5, 2), (man - k.rauBisManieren) / 4, "Seine Kartenakte stört.");
    }
  }
  if (f.luecke) add("luecke", 3, 1, "Dem Kader fehlen Spieler.");
  return { gruende: g, noGo };
}

/** Nimmt aus Gründen die zwei bis drei stärksten, fair nach beiden Seiten. */
function staerksteGruende(gruende: Grund[], antwort: ZweiJaAntwort): Grund[] {
  const wert = (g: Grund) => Math.abs(g.balken * g.gewicht);
  const sortiert = [...gruende].filter((g) => wert(g) >= ZWEI_JA_ZAHLEN.nennenAb).sort((a, b) => wert(b) - wert(a) || a.id.localeCompare(b.id));
  const dafuer = sortiert.filter((g) => g.balken > 0);
  const dagegen = sortiert.filter((g) => g.balken < 0);
  if (antwort === "ja") return [...dafuer.slice(0, 2), ...dagegen.slice(0, 1)];
  if (antwort === "nein") return [...dagegen.slice(0, 2), ...dafuer.slice(0, 1)];
  return [...dagegen.slice(0, 2), ...dafuer.slice(0, 1)].sort((a, b) => wert(b) - wert(a));
}

export function urteil(gruende: Grund[], optionen: { nachlass?: number; nieNein?: boolean; noGo?: boolean } = {}): ZweiJaUrteil {
  const waage = runde(gruende.reduce((s, g) => s + g.balken * g.gewicht, 0) + (optionen.nachlass ?? 0));
  let antwort: ZweiJaAntwort = waage >= ZWEI_JA_ZAHLEN.jaAb ? "ja" : waage <= ZWEI_JA_ZAHLEN.neinBis ? "nein" : "knapp";
  if (antwort === "nein" && optionen.nieNein) antwort = "knapp";
  const staerkste = staerksteGruende(gruende, antwort);
  const kopf = antwort === "ja" ? "Ja." : antwort === "nein" ? "Nein." : "Knapp.";
  return { antwort, waage, gruende, staerkste, noGo: Boolean(optionen.noGo), satz: [kopf, ...staerkste.map((g) => g.satz)].join(" ") };
}

export function spielerUrteil(f: SpielerFakten): ZweiJaUrteil {
  return urteil(spielerGruende(f), { nachlass: f.modus === "bleiben" ? ZWEI_JA_ZAHLEN.gewohnheit : 0 });
}

export function klubUrteil(f: KlubFakten): ZweiJaUrteil {
  const { gruende, noGo } = klubGruende(f);
  return urteil(gruende, { nachlass: f.luecke ? ZWEI_JA_ZAHLEN.lueckeNachlass : 0, nieNein: f.luecke, noGo });
}

/**
 * Macht aus „knapp“ eine Entscheidung: derselbe Spieler, derselbe Klub, dieselbe Saison ergeben immer dieselbe Antwort (kein Würfeln
 * bei jedem Klick), aber der Mensch kann sie nicht vorher ausrechnen. Je näher an Ja, desto eher Ja.
 */
export function entscheideKnapp(u: ZweiJaUrteil, saat: string): boolean {
  if (u.antwort !== "knapp") return u.antwort === "ja";
  let h = 2166136261;
  for (let i = 0; i < saat.length; i++) h = Math.imul(h ^ saat.charCodeAt(i), 16777619);
  const wurf = ((h >>> 0) % 1000) / 1000;
  const chance = (u.waage - ZWEI_JA_ZAHLEN.neinBis) / (ZWEI_JA_ZAHLEN.jaAb - ZWEI_JA_ZAHLEN.neinBis);
  return wurf < klemme(chance, 0.1, 0.9);
}
