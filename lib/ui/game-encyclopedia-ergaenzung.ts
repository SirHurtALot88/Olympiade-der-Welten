import type { GameEncyclopediaEntry } from "@/lib/ui/game-encyclopedia";

/**
 * LEXIKON-ERGÄNZUNG (Tutorial T1, 20.12.): die Begriffe, die in Tabellenköpfen und Chips stehen, aber bisher keinen Hover hatten.
 *
 * Zwei Gruppen: die Attribut-Kürzel (POW und SPE stehen schon als Achsen im Haupteintrag „POW / SPE / MEN / SOC“, bewusst gleich) und die
 * Systembegriffe der Wirtschaft und des Kaders. Texte kurz, einfache Sprache, keine Zahl, die sich per Regel ändern kann (Zahlen stehen
 * dort, wo die Regel steht). Der Wächter `tests/tutorial-kuerzel-hover.test.ts` prüft, dass jedes Attribut-Kürzel aus
 * `lib/ui/attribut-kuerzel.ts` einen Eintrag trifft.
 */

type AttributEintrag = { id: string; term: string; name: string; achse: string; aliases: string[]; meaning: string; usage: string };

const ATTRIBUTE: readonly AttributEintrag[] = [
  { id: "attr-hea", term: "HEA", name: "Health", achse: "POW", aliases: ["hea", "health", "gesundheit"], meaning: "Wie robust der Körper ist. Wer viel Health hat, wird seltener verletzt und steckt Belastung besser weg.", usage: "Wichtig für Spieler, die viel spielen sollen." },
  { id: "attr-sta", term: "STA", name: "Stamina", achse: "POW", aliases: ["sta", "stamina", "ausdauer"], meaning: "Ausdauer: wie lange ein Spieler seine Leistung hält, bevor er müde wird.", usage: "Zählt vor allem in langen Disziplinen." },
  { id: "attr-det", term: "DET", name: "Determination", achse: "MEN", aliases: ["det", "determination", "entschlossenheit"], meaning: "Entschlossenheit: der Wille, auch in schwierigen Momenten durchzuziehen.", usage: "Hilft, wenn es eng wird." },
  { id: "attr-int", term: "INT", name: "Intelligence", achse: "MEN", aliases: ["int", "intelligence", "intelligenz"], meaning: "Intelligenz: Denken, Planen und Rätsel lösen.", usage: "Zählt in Denk- und Taktikdisziplinen." },
  { id: "attr-awa", term: "AWA", name: "Awareness", achse: "MEN", aliases: ["awa", "awareness", "aufmerksamkeit"], meaning: "Aufmerksamkeit: was um den Spieler herum passiert, rechtzeitig sehen und reagieren.", usage: "Hilft bei Gefahren, Gegnern und Lücken." },
  { id: "attr-dex", term: "DEX", name: "Dexterity", achse: "SPE", aliases: ["dex", "dexterity", "geschick"], meaning: "Geschick: feine, genaue Bewegungen mit Händen und Körper.", usage: "Zählt, wenn es auf Präzision ankommt." },
  { id: "attr-wil", term: "WIL", name: "Will", achse: "SOC", aliases: ["wil", "will", "willenskraft"], meaning: "Willenskraft: sich durchsetzen und nicht aufgeben, auch gegen Druck von außen.", usage: "Hilft im direkten Duell." },
  { id: "attr-cha", term: "CHA", name: "Charisma", achse: "SOC", aliases: ["cha", "charisma", "ausstrahlung"], meaning: "Ausstrahlung: wie stark ein Spieler Menschen für sich einnimmt, Fans wie Mitspieler.", usage: "Wirkt auch außerhalb der Arena, zum Beispiel auf Fans und Marketing." },
  { id: "attr-spi", term: "SPI", name: "Spirit", achse: "SOC", aliases: ["spi", "spirit", "teamgeist"], meaning: "Teamgeist: wie gut ein Spieler mit anderen zusammenarbeitet und sie mitzieht.", usage: "Wichtig, wo das Team gemeinsam gewinnt." },
  { id: "attr-trm", term: "TRM", name: "Torment", achse: "SOC", aliases: ["trm", "torment", "qual"], meaning: "Härte: Schmerz zufügen und aushalten, gegen andere und gegen sich selbst.", usage: "Zählt in den harten Kampfdisziplinen." },
  { id: "attr-hgt", term: "HGT", name: "Height", achse: "POW", aliases: ["hgt", "height", "körpergröße"], meaning: "Körpergröße. Sie gehört zum Spieler und kann in manchen Disziplinen helfen oder stören.", usage: "Wird nicht trainiert." },
];

function attributEintrag(a: AttributEintrag): GameEncyclopediaEntry {
  return {
    id: a.id,
    term: a.term,
    aliases: a.aliases,
    category: "Kader",
    short: `${a.name}: ${a.meaning}`,
    meaning: `${a.term} steht für ${a.name}, eines der zwölf Attribute. ${a.meaning}`,
    factors: [`gehört zur Achse ${a.achse}`, "Training und Alter verändern den Wert", "jede Disziplin gewichtet die zwölf Attribute anders"],
    usage: a.usage,
  };
}

export const GAME_ENCYCLOPEDIA_ERGAENZUNG: GameEncyclopediaEntry[] = [
  ...ATTRIBUTE.map(attributEintrag),
  {
    id: "apron",
    term: "Apron",
    aliases: ["apron", "gehaltslinie", "apron-linie"],
    category: "Finanzen",
    short: "Linie für die Gehaltssumme: wer weit darüber liegt, zahlt, wer darunter bleibt, bekommt etwas zurück.",
    meaning:
      "Der Apron ist eine Linie für die Gehaltssumme, abgeleitet vom Mittel der Liga. Am Saisonabschluss zahlt ein Team, das darüber liegt, einen Teil des Überschusses. Teams darunter bekommen einen gleichen Teil des Topfes.",
    factors: ["die erste Linie liegt beim Median der Liga mal einem Faktor", "über der zweiten Linie wird der Satz höher", "Gehälter von Entwicklungsspielern zählen nicht zur Basis"],
    usage: "Schau in Finanzen, auf welcher Seite du stehst, bevor du teure Spieler kaufst.",
  },
  {
    id: "handgeld",
    term: "Handgeld",
    aliases: ["handgeld", "unterschriftsgeld"],
    category: "Finanzen",
    short: "Einmalige Zahlung an einen Spieler bei der Unterschrift, zusätzlich zum Gehalt.",
    meaning:
      "Wer ohne Klub zu dir kommt, kostet keine Ablöse, verlangt dafür aber Handgeld und Gehalt. Je höher sein Marktwert, desto größer der Anteil: bei kleinen Werten etwa ein Zehntel, bei großen gut die Hälfte. Verlängerungen, Käufe mit Ablöse und der Startdraft kosten kein Handgeld.",
    factors: ["steigt mit dem Marktwert", "einmalig bei der Unterschrift aus der Kasse", "zählt über die Laufzeit zur Apron-Linie"],
    usage: "Rechne Handgeld plus Gehalt über die ganze Laufzeit und vergleiche es mit einer Ablöse.",
  },
  {
    id: "kredit",
    term: "Kredit",
    aliases: ["kredit", "kredite", "tilgung", "kreditrahmen"],
    category: "Finanzen",
    short: "Geliehenes Geld mit Zins und Laufzeit, von der Bank oder von einem anderen Team.",
    meaning:
      "Mit einem Kredit leihst du dir Geld und zahlst es mit Zinsen in Raten zurück. Der Zins hängt vom Finanzwert deines Teams und von der Laufzeit ab. Andere Teams leihen meist günstiger als die Bank. Wer nicht zahlen kann, rutscht in den Verzug. In neuen Spielen gibt es einen Leitzins zwischen 10 und 30 % (Start 20 %), der der Wirtschaft mit Verzögerung folgt. Die Bank rechnet um ihn herum, befreundete Teams gehen bis zu einem Viertel darunter, Verbündete bis zur Hälfte. Eine Kasse im Minus kostet das Doppelte davon als Strafzinsen, ein Kredit ist also billiger. Auf die Kasse über 20 C gibt es 1 bis 6 % Guthabenzins. Beides wird je Spieltag gebucht.",
    factors: ["Finanzwert und Vertrauen des Vorstands", "Laufzeit", "Bank oder Team als Geber", "Verzug kostet Strafe und Vertrauen"],
    usage: "Nimm einen Kredit nur für etwas, das sich rechnet. Tilgen kannst du jederzeit früher.",
    caveat: "Raten und Ausfallfolgen werden gerade überarbeitet; maßgeblich ist, was die Kreditseite zeigt.",
  },
  {
    id: "weltfaktor",
    term: "Weltfaktor",
    aliases: ["weltfaktor", "welt-faktor", "weltwirtschaft"],
    category: "Finanzen",
    short: "Wie gut oder schlecht es der Weltwirtschaft gerade geht; wirkt auf deine Einnahmen, nicht auf Spielerwerte.",
    meaning:
      "Die Welt hat gute und schlechte Jahre. Der Weltfaktor sagt, wie es gerade steht: 0,9 heißt etwa 10 % weniger Einnahmen. Sponsor und Marketing schwanken mit. Marktwerte und Gehälter ändern sich dadurch nicht, nur dein Bargeld.",
    factors: ["Ausblick auf die nächsten Jahre", "ab dem dritten Jahr nur Prognose"],
    usage: "Baue in schlechten Jahren eine Reserve auf und gib in guten nicht alles aus.",
  },
  {
    id: "alter",
    term: "Alter und Karriere",
    aliases: ["alter", "karrierephase", "verlaufstyp"],
    category: "Kader",
    short: "Junge Spieler wachsen, alte bauen ab. Wie schnell, ist bei jedem Spieler anders.",
    meaning:
      "Jeder Spieler hat ein Alter. Junge entwickeln sich schneller, ältere verlieren mit der Zeit. Der genaue Verlauf ist bei jedem anders und bleibt verdeckt, die Anzeige nennt nur die Regel. Mehr Wissen bekommst du durch Scouting.",
    factors: ["Entwicklung nach Alter und Potenzial", "Einsätze zählen mit", "Verlauf je Spieler verschieden"],
    usage: "Plane Käufe nach dem Alter: junge Talente für später, erfahrene Spieler für jetzt.",
  },
  {
    id: "beziehung",
    term: "Beziehungen",
    aliases: ["beziehung", "beziehungen", "zusammenhalt", "rivale", "freund"],
    category: "Kader",
    short: "Wer mit wem gut oder schlecht kann; wirkt als Zusammenhalt in der Aufstellung.",
    meaning:
      "Spieler mögen oder meiden einander. Das entsteht aus gemeinsamen Spielen, Duellen und Wesenszügen. In der Einsatzliste siehst du den Zusammenhalt der Aufstellung und was daraus folgt.",
    factors: ["gemeinsame Einsätze", "Kontakte in Disziplinen", "Wesenszüge"],
    usage: "Setze Spieler, die sich verstehen, zusammen, und trenne Rivalen.",
  },
  {
    id: "nebel",
    term: "Nebel",
    aliases: ["nebel", "scouting-nebel", "verdeckt", "schleier"],
    category: "Kader",
    short: "Was du nicht gescoutet hast, siehst du nur verschleiert, auch den Marktwert als Spanne.",
    meaning:
      "Von Spielern, die du nicht gescoutet hast, siehst du nur grobe Angaben. Sortieren und Filtern verraten nichts Verdecktes. Mit Scouting-Aufträgen und Berichten lichtet sich der Nebel.",
    factors: ["Scouting-Stufe", "Aufträge und Berichte", "Wissen verblasst mit den Saisons"],
    usage: "Lass die Scouts dort suchen, wo du kaufen willst.",
  },
  {
    id: "wesenszug",
    term: "Wesenszug",
    aliases: ["wesenszug", "wesenszuege", "trait", "traits"],
    category: "Kader",
    short: "Charaktereigenschaft eines Spielers, die sein Verhalten und manche Wirkungen prägt.",
    meaning:
      "Wesenszüge sind feste Eigenschaften wie Furchtlos oder Treu. Sie geben kleine Boni oder Mali, prägen Beziehungen und beeinflussen, wie ein Spieler auf Vertrag, Moral und Mitspieler reagiert.",
    factors: ["positive und negative Wesenszüge", "wirken auf Moral, Training und Beziehungen"],
    usage: "Lies die Wesenszüge vor einem Kauf, nicht nur die Zahlen.",
  },
  {
    id: "transferfenster",
    term: "Transferfenster",
    aliases: ["transferfenster", "fenster", "vormerken", "vormerkung"],
    category: "Finanzen",
    short: "Gewechselt wird zu zwei Zeitpunkten; verhandeln und zusagen geht auch dazwischen.",
    meaning:
      "Es gibt zwei Fenster, in der Saisonmitte und beim Saisonwechsel. Mit vereinslosen Spielern verhandelst du auch dazwischen: Ablöse und Gehalt stehen mit der Einigung fest, er kommt im nächsten Fenster. Verkäufe merkst du vor, gebucht wird im nächsten Fenster, ohne Abschlag.",
    factors: ["Saisonmitte", "Saisonwechsel", "Zusagen dazwischen"],
    usage: "Merke Wunschspieler früh vor, damit du im Fenster nicht in Eile bist.",
  },
  {
    id: "vertragsende",
    term: "Vertragsende",
    aliases: ["vertragsende", "ablösefrei", "auslaufen"],
    category: "Finanzen",
    short: "Läuft ein Vertrag aus, geht der Spieler ablösefrei, du bekommst dafür nichts.",
    meaning:
      "Wenn die Laufzeit endet, verlässt der Spieler dein Team und du bekommst nichts dafür, auch nicht beim ersten Vertrag aus dem Draft. In älteren Spielständen bringt nur dieser noch seinen Wert. Wer einen wertvollen Spieler nicht verlängert, verkauft ihn besser vorher. In neuen Spielen kannst du jeden Vertrag auch vorzeitig verlängern: die neue Laufzeit muss länger sein, unter dem heutigen Gehalt unterschreibt niemand, und junge oder ehrgeizige Spieler wollen mehr.",
    factors: ["Laufzeit 1 bis 5 Saisons", "vorzeitig verlängern geht bei neuen Spielen"],
    usage: "Schau im Vertrags-Reiter auf die letzte Saison deiner Stars.",
  },
  {
    id: "entwicklungsplatz",
    term: "Entwicklungsplätze",
    aliases: ["entwicklungsplatz", "entwicklungsplaetze", "entwicklungsspieler", "u23"],
    category: "Kader",
    short: "Zwei zusätzliche Kaderplätze für junge Spieler bis 23.",
    meaning:
      "Zum normalen Kader gibt es zwei Plätze für junge Talente bis 23. Wer dort steht, wird aus dem Kader abgeleitet. Ihr Gehalt zählt nicht zur Apron-Basis.",
    factors: ["junge Spieler bis 23 mit dem niedrigsten Marktwert", "Gehalt zählt nicht zum Apron"],
    usage: "Hole Talente früh, damit sie bis zu ihrem Potenzial wachsen.",
  },
  {
    id: "slots",
    term: "Slots",
    aliases: ["slots", "slot", "plätze"],
    category: "Spieltag",
    short: "Die Plätze, die du in einer Disziplin besetzt. Bei 5 oder 6 Slots zählt ein Sieg 3 Punkte.",
    meaning:
      "Jede Disziplin hat eine feste Zahl von Plätzen, bis zu sechs. In der Einsatzliste setzt du dort deine Spieler. Disziplinen mit 5 oder 6 Slots sind golden markiert und bringen für einen Sieg 3 statt 2 Punkte.",
    factors: ["Zahl der Slots je Disziplin", "Slotrolle je Platz", "5er und 6er golden markiert"],
    usage: "Besetze große Disziplinen mit Bedacht, dort sind die Punkte höher.",
  },
];
