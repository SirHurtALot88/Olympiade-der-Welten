/**
 * NAME UND BILD EINER NEUEN FIGUR, die EINE austauschbare Stelle (22.12.; Chris' Entscheidung zu den Gesichtern steht aus).
 *
 * Reihenfolge: 1. Eintraege aus `data/source/nachwuchs-figuren.json` (gelieferte Figuren, der Reihe nach: Name, optional Bild unter `public/`, Rasse, Geschlecht),
 * 2. sonst ein Name aus den Listen hier und KEIN Bild (`portraitPfad` null: die App zeigt ihren normalen Platzhalter). Wer Bilder liefert, traegt sie nur in die
 * JSON-Datei ein; an der Rechnung aendert sich nichts.
 */
import GELIEFERT from "@/data/source/nachwuchs-figuren.json";

export type NachwuchsFigurEintrag = { name: string; portrait?: string | null; race?: string; gender?: "m" | "f" | "n" };

export type NachwuchsIdentitaet = { name: string; portraitPfad: string | null; race: string; gender: string };

type Stil = { m: string[]; f: string[]; nach: string[] };

const liste = (text: string) => text.split(" ");

const STILE: Record<"mensch" | "licht" | "dunkel" | "werk" | "wild" | "wasser", Stil> = {
  mensch: {
    m: liste("Anton Bruno Cedric Dario Emil Falk Gregor Hannes Ivo Jannis Kilian Leif Malte Nils Oskar Pepe Rasmus Silas Tammo Valentin Arne Bela Corvin Dominik Elias Fabio Gero Henrik"),
    f: liste("Ada Bea Carla Dora Elin Frieda Greta Hedda Ida Jule Kaja Lotte Mira Nele Ottilie Paula Runa Smilla Tessa Vera Alva Bille Cosima Dunja Enna Fenja Gesa Hanne"),
    nach: liste("Ackerfeld Brandstetter Dornbusch Eichholz Falkenrath Grimmel Haselbeck Iversen Jansen Kupfer Lindqvist Morgenroth Nordmann Ostermann Pfeffer Rabenau Steinbach Tannwald Uferlin Vogelsang Weidler Zinnow Ambross Bachmann Kesselring Lohmann Mertens Sattler"),
  },
  licht: {
    m: liste("Aelar Caelen Elandor Faerin Galadon Ilvar Lorien Mirael Nimrod Orelion Saelir Thalion Vaeril Aramil Celeborn Erevan Ivellios Laucian Quarion Soveliss Theren Varis"),
    f: liste("Aelin Caelia Elowen Faelis Galiana Ilyra Liriel Miriel Nimue Orelle Saelia Thessaly Vaeris Anastrianna Birel Enna Keyleth Lia Naivara Quelenna Shanairra Valanthe"),
    nach: liste("Abendstern Blattsang Goldlaub Morgentau Silberzweig Sternquell Mondschimmer Tauperle Windlied Hellquell Lichtsaum Federmoos Sonnenwacht Klarwasser Weisswald Regenbogen Nebelhain Glimmfeld Sommerwind Dornrose"),
  },
  dunkel: {
    m: liste("Azrak Bhaal Drokkar Gorm Grimnar Kazgor Krul Malvek Morrog Nazir Rhogar Skarn Thraz Ulgrim Vorn Zarek Dargan Ghorza Mordek Ruk Sothar Vharn"),
    f: liste("Azura Brakka Draka Gorza Grisha Kazra Lilith Malika Morgra Nyxa Ragna Shaza Thyra Ursa Vexa Zhara Drisinil Ilzra Mazga Rilva Sarka Yrsa"),
    nach: liste("Aschfang Blutdorn Eisenkiefer Finsterhorn Glutauge Hornschlag Knochenbrecher Nachtklaue Rauchschuppe Schattenzahn Schwefelmund Steinfaust Sturmrachen Dornschwinge Kohlenherz Rissklaue Grollstimme Feuerriss Gramschädel Krähenmahl"),
  },
  werk: {
    m: liste("Axon Bolt Cobalt Dynamo Flux Gauss Hex Ion Kilo Lumen Nexus Ohm Pixel Quartz Rotor Servo Tesla Vektor Watt Zenit Argon Piston"),
    f: liste("Alpha Beta Cyra Delta Echo Halo Iris Juno Kira Lyra Mira Nova Orbit Pulsa Quanta Rhea Sigma Tera Vega Xena Zeta Nyx"),
    nach: liste("Eins Sieben Neun X4 K2 V8 Mk3 Alpha Null Prime Zwo Delta Omega Delta-9 RS-1 Kern Takt Stahl Messing Chrom"),
  },
  wild: {
    m: liste("Bram Bruno Fang Grolf Hauk Huf Jorun Koda Mo Ruben Tatze Tor Wulf Ursus Rok Pranke Grimbart Nox Bork Ragnar Kater Flint"),
    f: liste("Asha Bella Fenja Hela Kira Luna Maja Nika Pia Rana Saga Tala Ursa Wilda Yara Zuri Ronja Flinka Minka Hulda Birka Nala"),
    nach: liste("Grauwolf Rotfell Eisenhuf Langzahn Dickpelz Scharfkralle Windläufer Waldschreck Honigtatze Bergbrüller Nachtpfote Sumpfschnauze Stachelrücken Schneeohr Steppenlauf Moosbart Federschopf Krallentritt Flussbiber Dachsgang"),
  },
  wasser: {
    m: liste("Aegir Caspian Delmar Finn Kai Marin Nereus Pelle Triton Ulf Ondin Riff Delfin Muschel Brackas Loris Tiko Mahi Kelpo Sander"),
    f: liste("Ondine Marina Nerida Coralie Delta Lira Meriel Naia Pearl Sirena Thalassa Undine Ama Bria Kaia Lagune Meriwa Nixe Oceana Selka"),
    nach: liste("Tiefenruf Gischtschweif Korallenlicht Wellensang Strömling Salzhauch Muschelgrund Perlfang Sturmflut Meeresfaden Riffwacht Algenbart Flutkamm Schaumherz Seetang Klippenschlag Ebbegold Tidenlauf Nebelbucht Sandgrund"),
  },
};

const STIL_JE_RASSE: Record<string, keyof typeof STILE> = {
  Human: "mensch",
  Dwarf: "mensch",
  Elf: "licht",
  Divine: "licht",
  Plant: "licht",
  Demon: "dunkel",
  Dragon: "dunkel",
  Lizard: "dunkel",
  Orc: "dunkel",
  Construct: "werk",
  Alien: "werk",
  Animal: "wild",
  Tauren: "wild",
  Aqua: "wasser",
};

export function geliefertFiguren(): NachwuchsFigurEintrag[] {
  return GELIEFERT as NachwuchsFigurEintrag[];
}

/**
 * Identitaet der Figur Nummer `nummer` (fortlaufend ueber alle Saisons, 0 zuerst). `race`/`gender` sind die Vorschlaege der Rechnung; ein gelieferter Eintrag darf sie
 * ueberschreiben. `belegt`: alle vergebenen Namen (klein geschrieben), der zurueckgegebene Name ist frei. Deterministisch ueber `rnd`.
 */
export function nachwuchsIdentitaet(input: {
  nummer: number;
  race: string;
  gender: string;
  rnd: () => number;
  belegt: Set<string>;
  geliefert?: NachwuchsFigurEintrag[];
}): NachwuchsIdentitaet {
  const eintrag = (input.geliefert ?? geliefertFiguren())[input.nummer];
  const race = eintrag?.race ?? input.race;
  const gender = eintrag?.gender ?? input.gender;
  if (eintrag && !input.belegt.has(eintrag.name.toLowerCase())) {
    return { name: eintrag.name, portraitPfad: eintrag.portrait ?? null, race, gender };
  }
  const stil = STILE[STIL_JE_RASSE[race] ?? "mensch"];
  const vornamen = gender === "f" ? stil.f : gender === "m" ? stil.m : [...stil.m, ...stil.f];
  const zieh = (l: string[]) => l[Math.min(l.length - 1, Math.floor(input.rnd() * l.length))]!;
  let name = `${zieh(vornamen)} ${zieh(stil.nach)}`;
  for (let versuch = 0; versuch < 40 && input.belegt.has(name.toLowerCase()); versuch += 1) name = `${zieh(vornamen)} ${zieh(stil.nach)}`;
  for (let zaehler = 2; input.belegt.has(name.toLowerCase()); zaehler += 1) name = `${name.replace(/ \d+$/, "")} ${zaehler}`;
  return { name, portraitPfad: null, race, gender };
}
