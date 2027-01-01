/**
 * KÖRPERSTELLE FÜR DIE ANZEIGE (rein, Chris 01.01.: Körperbild im Verletzungsbrief). Der Spielstand kennt keine Körperstelle und kein Links/Rechts:
 * die Stelle wird aus Name und Art der Verletzung abgeleitet, paarige Stellen (Knie, Hand ...) werden auf beiden Seiten markiert.
 */
export type Koerperstelle =
  | "kopf" | "gesicht" | "auge" | "hals" | "schulter" | "arm" | "hand" | "brust" | "flanke" | "bauch" | "ruecken" | "huefte" | "becken_hinten"
  | "oberschenkel" | "oberschenkel_hinten" | "knie" | "schienbein" | "wade" | "achilles" | "knoechel" | "fuss" | "ganz";

/** Wort im Brief. */
export const STELLEN_NAME: Record<Koerperstelle, string> = {
  kopf: "Kopf", gesicht: "Gesicht", auge: "Augen", hals: "Hals", schulter: "Schulter", arm: "Arm", hand: "Hand", brust: "Brustkorb", flanke: "Seite",
  bauch: "Bauch", ruecken: "Rücken", huefte: "Hüfte und Leiste", becken_hinten: "Becken", oberschenkel: "Oberschenkel", oberschenkel_hinten: "Oberschenkel hinten",
  knie: "Knie", schienbein: "Schienbein", wade: "Wade", achilles: "Achillessehne", knoechel: "Knöchel", fuss: "Fuß", ganz: "ganzer Körper",
};

/** Auf welcher Ansicht die Stelle liegt. */
export const STELLE_HINTEN: ReadonlySet<Koerperstelle> = new Set<Koerperstelle>(["ruecken", "becken_hinten", "oberschenkel_hinten", "wade", "achilles"]);

/** Namen, die genauer sind als ihre Art; die erste passende Zeile gewinnt. */
const NACH_NAME: ReadonlyArray<readonly [RegExp, Koerperstelle]> = [
  [/Achilles/, "achilles"],
  [/Waden/, "wade"],
  [/Sitzbein|Kniesehne|Oberschenkelrückseite/, "oberschenkel_hinten"],
  [/Leiste(?!nbruch)|Hüft|Adduktor/, "huefte"],
  [/Becken|Kreuzbein/, "becken_hinten"],
  [/Oberschenkel/, "oberschenkel"],
  [/Kreuzband|Knie(?!sehne)|Meniskus|Innenband|Außenband|Patella/i, "knie"],
  [/Schienbein|Syndesmose/, "schienbein"],
  [/Knöchel|Sprunggelenk/, "knoechel"],
  [/Fuß|Zeh|Fersen/, "fuss"],
  [/Finger|Hand|Kahnbein/, "hand"],
  [/Oberarm|Bizeps/, "arm"],
  [/Schulter|Schlüsselbein|Rotatoren|Gelenklippe/, "schulter"],
  [/Halswirbel|Würgemale/, "hals"],
  [/Rücken|Wirbel|Bandscheibe|Hexenschuss|Querfortsatz|Niere/, "ruecken"],
  [/Augen|Auge|Netzhaut|Hornhaut|Sehnerv/, "auge"],
  [/Rippe|Brustbein|Lunge/, "brust"],
  [/Seite|Milz|Leber/, "flanke"],
  [/Magen|Bauch|Darm|Leistenbruch|Organ|Innere Blutung|Vergiftung|Überfressen|Sodbrennen|Schluckauf|Übelkeit/, "bauch"],
  [/Schädel|Hirn|Kopf|Trommelfell|Migräne|Schwindel|Koma/, "kopf"],
  [/Gliedmaßen|am ganzen Körper|Schürf|Verbr|Nerven|Gelenke|Dauerqual|Schnittwunden/, "ganz"],
];

const NACH_ART: Record<string, Koerperstelle | null> = {
  knieband: "knie", muskelriss: "oberschenkel", schulter: "schulter", ruecken: "ruecken", kopf: "kopf", rippen_organe: "brust", handsehne: "hand",
  auge: "auge", trauma: null, gesicht: "gesicht", folterfolge: "ganz", magen: "bauch", fuss: "fuss",
};

/** Seelische Verletzung: ruhige Darstellung ohne Körperbild. */
export function istSeelischeVerletzung(art: string | null | undefined): boolean {
  return art === "trauma";
}

/** `null`, wenn es keine Stelle gibt (seelisch, Erschöpfung ohne Ort, unbekannt). */
export function koerperstelleFuer(art: string | null | undefined, diagnose: string | null | undefined): Koerperstelle | null {
  if (istSeelischeVerletzung(art)) return null;
  if (diagnose && /Übermüdung|Kreislaufkollaps am Tisch/.test(diagnose)) return null;
  // Die Gesichts-Art bleibt im Gesicht, auch wenn der Name nach Kiefer, Stirnhöhle oder Ohr klingt; Augen-Namen gehören dort ebenfalls hin.
  if (art === "gesicht") return "gesicht";
  const treffer = diagnose ? NACH_NAME.find(([muster]) => muster.test(diagnose)) : undefined;
  return treffer ? treffer[1] : (art ? (NACH_ART[art] ?? null) : null);
}

export type Umriss = "mensch" | "tier" | "konstrukt";

export function umrissFuer(rasse: string | null | undefined): Umriss {
  if (rasse === "Construct") return "konstrukt";
  if (rasse === "Lizard" || rasse === "Dragon" || rasse === "Animal") return "tier";
  return "mensch";
}
