/**
 * Baum je Unterklasse (Konzept 31.12., `docs/regeln/skill-baum.md`). Bisher ist nur der Druid aufgeteilt; fuer alle anderen Unterklassen
 * sagt der Reiter „kommt spaeter“. Alle Zahlen sind Vorschlaege aus dem Konzept, noch nicht gemessen, und wirken noch nicht im Spiel.
 */
export type SkillSet = "tempo" | "kreativ";
export type SkillAusbau = { bild: string; name: string; text: string };
export type SkillArt = "erkennung" | "aktiv" | "passiv" | "ulti";
export type SkillKnoten = {
  name: string;
  text: string;
  werte: ReadonlyArray<readonly [string, string]>;
  art: SkillArt;
  /** Spieltage Lernen bei 50 Intelligenz. */
  dauer: number;
  /** Bild im Sammelbild; ohne Angabe der Name. */
  bild?: string;
  /** Sets neben „Kampf“. */
  sets: ReadonlyArray<SkillSet>;
  ausbauten: ReadonlyArray<SkillAusbau>;
};
export type SkillPfad = { name: string; ziel: string; farbe: string; knoten: readonly [SkillKnoten, SkillKnoten, SkillKnoten, SkillKnoten] };
export type SkillBaum = { unterklasse: string; erkennung: SkillKnoten; pfade: readonly [SkillPfad, SkillPfad, SkillPfad]; hintergrund: string };

const T: SkillSet = "tempo";
const C: SkillSet = "kreativ";

function k(name: string, art: SkillArt, text: string, werte: Array<[string, string]>, sets: SkillSet[] = [], ausbauten: Array<[string, string, string]> = []): SkillKnoten {
  return { name, art, text, werte, sets, dauer: art === "ulti" ? 18 : art === "erkennung" ? 0 : 8, ausbauten: ausbauten.map(([bild, n, t]) => ({ bild, name: n, text: t })) };
}

const DRUID: SkillBaum = {
  unterklasse: "Druid",
  hintergrund: "/skills/baum-druid.webp",
  erkennung: k("Wurzeln", "erkennung", "Wurzeln halten einen Gegner fest und heilen gleichzeitig einen Nachbarn.", [["Dauer", "2 Sekunden"], ["Danach", "10 Sekunden Schutz"], ["Preis", "ein halber Schlag"]]),
  pfade: [
    {
      name: "Heilbaum",
      ziel: "hält alle am Leben",
      farbe: "#ffd35c",
      knoten: [
        k("Sonnenblüte", "aktiv", "Eine Blume wächst aus dem Boden und heilt alle, die nahe bei ihr stehen.", [["Dauer", "8 Sekunden"], ["Umkreis", "4 Meter"], ["Preis", "ein halber Schlag"]], [C], [["breit", "Blütenmeer", "Der Umkreis wird 6 Meter groß, dafür heilt sie schwächer."], ["lang", "Tiefe Wurzeln", "Sie blüht 12 statt 8 Sekunden, dafür nur 3 Meter weit."]]),
        k("Frühling", "passiv", "Alles, was er heilt, heilt auch den Nachbarn ein wenig.", [["Nachbar bekommt", "ein Viertel der Heilung"], ["Preis", "schlägt etwas schwächer"]]),
        k("Heilkräuter", "aktiv", "Heilt einen Mitspieler neben ihm sofort.", [["Reichweite", "4 Meter"], ["Preis", "ein halber Schlag"]], [T], [["zwei", "Zwei Bündel", "Heilt zwei Mitspieler, jeden nur halb so viel."], ["gift", "Bitterkraut", "Löst auch Gift und Bluten, heilt dafür etwas weniger."]]),
        k("Weltenbaum", "ulti", "Ein großer Baum wächst aus dem Boden. Das ganze Team darunter wird geheilt.", [["Dauer", "8 Sekunden"], ["Umkreis", "8 Meter"], ["Preis", "zwei Schläge, einmal je Kampf"]]),
      ],
    },
    {
      name: "Ranken",
      ziel: "hält Gegner fest",
      farbe: "#c79bff",
      knoten: [
        k("Krähenschwarm", "aktiv", "Krähen stürzen sich auf einen Gegner. Er sieht kaum etwas und trifft schlechter.", [["Dauer", "6 Sekunden"], ["Reichweite", "10 Meter"], ["Preis", "ein halber Schlag"]], [C], [["zwei", "Zwei Schwärme", "Trifft zwei Gegner, aber nur 3 Sekunden lang."], ["stark", "Nebelkrähen", "Der Gegner trifft noch schlechter, dafür nur 4 Sekunden."]]),
        k("Ranken", "aktiv", "Ranken wachsen aus dem Boden und halten einen Gegner fest.", [["Dauer", "2,5 Sekunden"], ["Danach", "10 Sekunden Schutz"], ["Preis", "ein halber Schlag"]], [], [["breit", "Rankenfeld", "Bremst alle im Umkreis von 3 Metern, statt einen festzuhalten."], ["gift", "Dornranken", "Macht dazu Schaden, hält aber nur 1,5 Sekunden."]]),
        k("Erdverbunden", "passiv", "Steht er still, heilt er sich langsam.", [["Beginnt nach", "2 Sekunden Stillstand"], ["Preis", "schlägt etwas schwächer"]], [T]),
        k("Dornenwald", "ulti", "Riesige Dornen brechen aus dem Boden und halten mehrere Gegner fest.", [["Dauer", "2,5 Sekunden"], ["Trifft", "bis zu 3 Gegner"], ["Preis", "zwei Schläge, einmal je Kampf"]]),
      ],
    },
    {
      name: "Wildheit",
      ziel: "greift selbst an",
      farbe: "#ff9560",
      knoten: [
        k("Sporenwolke", "aktiv", "Giftige Sporen hängen in der Luft und schaden jedem Gegner darin.", [["Dauer", "6 Sekunden"], ["Umkreis", "3 Meter"], ["Preis", "ein ganzer Schlag"]], [], [["wandern", "Wanderwolke", "Die Wolke zieht auf die Gegner zu, schadet aber weniger."], ["stark", "Dichte Sporen", "Doppelt so giftig, dafür nur 3 Sekunden."]]),
        k("Dornenhaut", "passiv", "Wer ihn schlägt, verletzt sich selbst.", [["Zurück gehen", "15 Prozent des Schadens"], ["Preis", "schlägt etwas schwächer"]]),
        k("Rindenhaut", "aktiv", "Ein Mitspieler bekommt eine dicke Schicht aus Rinde.", [["Dauer", "6 Sekunden"], ["Hält aus", "einen starken Schlag"], ["Preis", "ein halber Schlag"]], [], [["schild", "Alte Eiche", "Hält mehr aus, dafür nur 4 Sekunden."], ["zwei", "Zwei Bäume", "Schützt zwei Mitspieler, jeden nur halb."]]),
        k("Verwandlung", "ulti", "Wird zum Untier, mit mehr Leben und mehr Wucht.", [["Dauer", "10 Sekunden"], ["In der Zeit", "keine anderen Skills"], ["Preis", "zwei Schläge, einmal je Kampf"]]),
      ],
    },
  ],
};

export const SKILL_BAEUME: Record<string, SkillBaum> = { Druid: DRUID };
