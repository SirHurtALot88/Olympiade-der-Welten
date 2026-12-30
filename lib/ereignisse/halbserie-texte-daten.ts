/**
 * Textvorrat für den Zeitungsbericht „Die Besten der Halbserie“ (nach Spieltag 10 und 20). Nur Daten.
 * Ein Brief = E, T, S, H (nur mit Helfer), K. Jeder Absatz steht für sich und passt zu jedem anderen.
 */
export type HalbserieAbsatz = {
  id: string;
  art: "E" | "T" | "S" | "H" | "K";
  text: string;
  /** Nur erste bzw. nur zweite Halbserie (1 = danach geht die Saison weiter, 2 = Saison vorbei). */
  halbserie?: 1 | 2;
  /** Tabellenlage des eigenen Klubs (nur in E und K). */
  lage?: ("oben" | "mitte" | "unten")[];
  /** Wie viele eigene Spieler geehrt sind (nur in E und K). */
  eigene?: ("keiner" | "einer" | "mehrere")[];
  /** Nur in S: Der beste Spieler ist aus dem eigenen Klub. */
  eigenerBeste?: boolean;
};

export const HALBSERIE_ABSAETZE: HalbserieAbsatz[] = [
  // E: Einstieg
  { id: "hs-E1", art: "E", text: "Zehn Spieltage sind ausgezählt, und die Redaktion hat dabei zwei Bleistifte und einen Praktikanten verschlissen. Hier steht, wer sich in dieser Halbserie das Lob verdient hat." },
  { id: "hs-E2", art: "E", text: "Zweimal im Jahr lobt diese Zeitung ausdrücklich. Den Rest der Zeit müssen sich die Helden der Liga mit unseren Schlagzeilen begnügen." },
  { id: "hs-E3", art: "E", text: "In den Kneipen wird seit Tagen gestritten, wer in dieser Halbserie am besten war. Wir haben nachgerechnet, damit wenigstens das Mobiliar heil bleibt." },
  { id: "hs-E4", art: "E", text: "Beschwerden über diese Liste nimmt die Redaktion gern entgegen. Der Kasten dafür hängt draußen am Zaun, gleich neben dem Hund." },
  { id: "hs-E5", art: "E", text: "Es wurde geschwitzt, geblutet und mindestens einmal gebissen. Nach zehn Spieltagen bleibt trotzdem nur die Frage, wer am meisten geleistet hat." },
  { id: "hs-E6", art: "E", text: "Diese Liste kennt keine Freunde und keine großen Namen. Sie kennt nur Leistungspunkte, und die lassen sich vom Tresen aus schlecht wegdiskutieren." },
  { id: "hs-E7", art: "E", text: "Wer in dieser Halbserie nur gut aussah, kann jetzt weiterblättern. Auf dieser Seite geht es um die, die auch etwas getan haben." },
  { id: "hs-E8", art: "E", text: "Die Redaktion hat jeden Spieltag dieser Halbserie noch einmal durchgesehen, auch die hässlichen. Übrig geblieben ist eine kurze Liste mit sehr guten Leuten." },
  { id: "hs-E9", art: "E", text: "Ehre, wem Ehre gebührt, und Druckerschwärze gleich dazu. Das sind die Besten der Halbserie, sauber gezählt und nur ein wenig verschmiert." },
  { id: "hs-E10", art: "E", text: "Ein Pokal liegt dieser Ausgabe nicht bei, dafür reicht unser Etat nicht. Eine Seite zum Ausschneiden und Übers-Bett-Hängen haben wir aber gerade noch hinbekommen." },
  { id: "hs-E11", art: "E", halbserie: 1, text: "Die halbe Saison ist vorbei, die andere Hälfte steht noch in den Startlöchern und dehnt sich. Zeit für eine Zwischenbilanz, bevor es wieder laut wird." },
  { id: "hs-E12", art: "E", halbserie: 1, text: "Halbzeit in der Liga. Wer jetzt auf dieser Seite steht, darf sich kurz freuen und muss danach dasselbe noch einmal machen." },
  { id: "hs-E13", art: "E", halbserie: 1, text: "Entschieden ist noch nichts, aber gezählt wird schon. Das sind die Namen, vor denen sich die Liga in der zweiten Hälfte in Acht nehmen sollte." },
  { id: "hs-E14", art: "E", halbserie: 2, text: "Die Saison ist aus, die Arenen werden ausgefegt, und niemand kann mehr etwas geradebiegen. Bleibt die Frage, wer auf den letzten zehn Spieltagen am besten war." },
  { id: "hs-E15", art: "E", halbserie: 2, text: "Im Endspurt zeigt sich, wer noch Luft hat und wer nur noch Ausreden. Hier stehen die, die in der zweiten Hälfte der Saison den Ton angegeben haben." },
  { id: "hs-E16", art: "E", lage: ["oben"], text: "Auf deinem Schreibtisch liegt die neue Ausgabe, und jemand hat die Seite mit der Bestenliste schon aufgeschlagen. Wer in der Tabelle oben steht, liest so etwas gleich viel lieber." },
  { id: "hs-E17", art: "E", lage: ["mitte"], text: "Zwischen dem Bericht über die Spitze und dem Spott über das Tabellenende ist für das Mittelfeld selten viel Platz. Auf dieser Seite schon: Hier zählt der Einzelne, nicht der Tabellenplatz." },
  { id: "hs-E18", art: "E", lage: ["unten"], text: "Auf der ersten Seite steht die Tabelle, und die liest du dieser Tage lieber schnell. Weiter hinten kommt die Bestenliste der Halbserie, und für die braucht man keinen guten Tabellenplatz." },
  { id: "hs-E19", art: "E", eigene: ["einer", "mehrere"], text: "In der Kabine wird die Zeitung heute herumgereicht, und zwar nicht wegen des Kreuzworträtsels. Die Bestenliste der Halbserie ist da, und jemand hat darin etwas dick unterstrichen." },
  { id: "hs-E20", art: "E", eigene: ["keiner"], text: "Die Zeitung mit der Bestenliste liegt in der Kabine, ordentlich zusammengefaltet und offenbar nur einmal gelesen. Besonders lange hat sich bei euch niemand damit aufgehalten." },

  // T: die Liste
  { id: "hs-T1", art: "T", text: "Nach Leistungspunkten ganz vorn dabei: {liste}. Wer gegen diese Namen antreten musste, hat es meistens noch am nächsten Morgen gemerkt." },
  { id: "hs-T2", art: "T", text: "Die meisten Leistungspunkte der Halbserie haben {liste} gesammelt. Alle anderen haben auch mitgemacht." },
  { id: "hs-T3", art: "T", text: "Auf die Ehrentafel kommen {liste}. Die Tafel ist aus Pappe, die Leistungspunkte dahinter sind echt." },
  { id: "hs-T4", art: "T", text: "{liste}: Diese Namen haben in der Halbserie die meisten Leistungspunkte geholt. Lernt sie auswendig oder geht ihnen aus dem Weg." },
  { id: "hs-T5", art: "T", text: "Wir haben alle Leistungspunkte zusammengezählt und dann sicherheitshalber noch einmal. Beide Male standen oben {liste}." },
  { id: "hs-T6", art: "T", text: "Glück hat man an einem Spieltag, vielleicht an zweien. {liste} waren über die ganze Halbserie besser als der Rest, und das steht so in den Leistungspunkten." },
  { id: "hs-T7", art: "T", text: "Den Applaus der Redaktion bekommen {liste}. Niemand sonst hat in dieser Halbserie so viele Leistungspunkte eingesammelt." },
  { id: "hs-T8", art: "T", text: "Wer Kinder hat, die nach Vorbildern fragen, kann ihnen nach Leistungspunkten diese Namen nennen: {liste}. Für das Benehmen übernimmt die Zeitung keine Haftung." },
  { id: "hs-T9", art: "T", text: "Vor der Konkurrenz lagen nach Leistungspunkten {liste}. Die Glückwünsche der Unterlegenen sind bei uns noch nicht eingetroffen." },
  { id: "hs-T10", art: "T", text: "Die Bestenliste der Halbserie liest sich so: {liste}. Gemessen wurde nach Leistungspunkten, nicht nach Lautstärke, sonst sähe sie anders aus." },

  // S: Platz eins
  { id: "hs-S1", art: "S", text: "Ganz oben steht {spieler} ({klub}) mit {punkte} Leistungspunkten. Mehr hat in dieser Halbserie niemand geschafft, und versucht haben es alle." },
  { id: "hs-S2", art: "S", text: "Platz eins geht an {spieler} von {klub}. Am Ende standen {punkte} Punkte auf dem Zettel, und der Zettel wurde dreimal geprüft." },
  { id: "hs-S3", art: "S", text: "{punkte} Leistungspunkte in einer Halbserie: Das ist der Bestwert der Liga, und er gehört {spieler} ({klub}). Die Redaktion zieht den Hut und behält ihn vorsichtshalber in der Hand." },
  { id: "hs-S4", art: "S", text: "Über den ersten Platz mussten wir nicht streiten. {spieler} ({klub}) kommt auf {punkte} Punkte, und dahinter beginnt das Gedränge." },
  { id: "hs-S5", art: "S", eigenerBeste: true, text: "Und ganz oben? {spieler}, {klub}, {punkte} Leistungspunkte. Jawohl, das ist euer Klub, ihr habt richtig gelesen." },
  { id: "hs-S6", art: "S", eigenerBeste: true, text: "Platz eins der ganzen Liga trägt eure Farben: {spieler} ({klub}) hat die Halbserie mit {punkte} Punkten gewonnen. Die Zeitung dürft ihr euch einrahmen, das Porto zahlt ihr selbst." },
  { id: "hs-S7", art: "S", eigenerBeste: true, text: "Niemand hat mehr Leistungspunkte geholt als {spieler} von {klub}, nämlich {punkte}. Bei euch in der Kabine dürfte es heute etwas lauter zugehen." },
  { id: "hs-S8", art: "S", eigenerBeste: true, text: "Die Konkurrenz hat sich gestreckt und gereckt, gereicht hat es nicht. Mit {punkte} Punkten steht {spieler} auf Platz eins, und {klub} hat den besten Namen der Halbserie im eigenen Haus." },
  { id: "hs-S9", art: "S", eigenerBeste: false, text: "Den ersten Platz holt sich {klub}: {spieler} kommt auf {punkte} Leistungspunkte. Ihr dürft höflich klatschen, die Zähne dürfen dabei zusammenbleiben." },
  { id: "hs-S10", art: "S", eigenerBeste: false, text: "Die Nummer eins spielt anderswo. {spieler} steht bei {klub} unter Vertrag und hat dort {punkte} Punkte gesammelt, mehr als jeder andere Name der Liga." },
  { id: "hs-S11", art: "S", eigenerBeste: false, text: "Wer nach Platz eins der Halbserie fragt, bekommt überall dieselbe Antwort: {spieler}, {klub}, {punkte} Leistungspunkte. Bei euch hört man das vermutlich nicht so gern." },
  { id: "hs-S12", art: "S", eigenerBeste: false, text: "An {spieler} kam in dieser Halbserie niemand vorbei. {punkte} Punkte stehen zu Buche, und gefeiert wird das bei {klub}, nicht bei euch." },

  // H: der beste Helfer
  { id: "hs-H1", art: "H", text: "Eine eigene Zeile gehört {helfer} ({helferKlub}). Niemand hat in dieser Halbserie öfter dafür gesorgt, dass andere gut aussehen." },
  { id: "hs-H2", art: "H", text: "Am meisten geholfen hat {helfer} von {helferKlub}. So etwas steht selten auf Plakaten, deshalb steht es hier." },
  { id: "hs-H3", art: "H", text: "Den Preis für die helfende Hand bekommt {helfer} ({helferKlub}). Der Preis ist ein warmer Händedruck, also ausnahmsweise passend." },
  { id: "hs-H4", art: "H", text: "Es gibt Leute, die nur an sich denken, und es gibt {helfer}. Kein anderer Name der Liga taucht so oft auf, wenn jemand Hilfe bekommen hat, und {helferKlub} profitiert davon." },
  { id: "hs-H5", art: "H", text: "Wer glänzt, wird gefeiert. Wer es möglich macht, bekommt immerhin diesen Absatz: {helfer} von {helferKlub} hat in der Halbserie am meisten für andere getan." },
  { id: "hs-H6", art: "H", text: "Bei {helferKlub} weiß man, zu wem man läuft, wenn es eng wird. {helfer} hat den Mitspielern so oft geholfen wie sonst niemand in der Liga." },
  { id: "hs-H7", art: "H", text: "Selbstlosigkeit ist in dieser Liga ungefähr so verbreitet wie saubere Trikots. {helfer} ({helferKlub}) hält dagegen und führt die Wertung der besten Helfer an." },
  { id: "hs-H8", art: "H", text: "Auch das haben wir gezählt: wer den eigenen Leuten am häufigsten geholfen hat. Vorn liegt {helfer}, und {helferKlub} sollte dafür mindestens ein Getränk ausgeben." },
  { id: "hs-H9", art: "H", text: "Ohne Hilfe gewinnt in dieser Liga niemand lange. Die meiste davon kam in der Halbserie von {helfer} ({helferKlub}), und verlangt wurde dafür unseres Wissens nichts." },
  { id: "hs-H10", art: "H", text: "Zum Schluss der Wertung ein Name für Kenner: {helfer}. Bei {helferKlub} macht niemand so viel Arbeit für andere, und im Rest der Liga auch nicht." },

  // K: Blick auf den eigenen Klub
  { id: "hs-K1", art: "K", eigene: ["keiner"], halbserie: 1, text: "Von euch steht diesmal niemand auf der Liste. Die zweite Halbserie fängt bei null an, und Papier haben wir noch genug." },
  { id: "hs-K2", art: "K", eigene: ["keiner"], halbserie: 1, text: "Euren Klub haben wir auf der Bestenliste gesucht, erst von oben, dann von unten. Gefunden haben wir ihn nicht. Bis zum Saisonende ist aber noch Zeit, sich hineinzudrängeln." },
  { id: "hs-K3", art: "K", eigene: ["keiner"], halbserie: 1, text: "Und ihr? Kein Name in der Wertung, kein Bild auf der Seite. Der Fotograf schaut in der zweiten Hälfte trotzdem noch einmal vorbei." },
  { id: "hs-K4", art: "K", eigene: ["keiner"], halbserie: 2, text: "Aus eurem Kader hat es diesmal niemand auf die Liste geschafft. Den Sommer über darf man das in Ruhe sacken lassen, danach wird neu gezählt." },
  { id: "hs-K5", art: "K", eigene: ["keiner"], halbserie: 2, text: "Euer Klub fehlt in dieser Aufstellung. Für diese Saison lässt sich daran nichts mehr drehen, für die nächste schon." },
  { id: "hs-K6", art: "K", eigene: ["keiner"], halbserie: 2, text: "Ihr habt die Saison ohne Eintrag in der letzten Bestenliste beendet. Es gibt Schlimmeres, zum Beispiel unsere Kantine." },
  { id: "hs-K7", art: "K", eigene: ["einer"], halbserie: 1, text: "Für euch steht {eigene} auf der Liste. Gebt darauf acht, denn ab jetzt weiß auch jeder Gegner, wen er zuerst im Blick behalten muss." },
  { id: "hs-K8", art: "K", eigene: ["einer"], halbserie: 1, text: "Euren Klub vertritt in dieser Wertung {eigene}. Ein Name ist ein guter Anfang, und die zweite Halbserie hat noch Platz für mehr." },
  { id: "hs-K9", art: "K", eigene: ["einer"], halbserie: 1, text: "{eigene} hat euch auf diese Seite gebracht. Der Rest eurer Kabine hat noch die zweite Hälfte der Saison, um neidisch zu werden und etwas dagegen zu tun." },
  { id: "hs-K10", art: "K", eigene: ["einer"], halbserie: 2, text: "Aus eurem Klub hat sich {eigene} einen Platz auf der letzten Liste der Saison verdient. Das darf man beim Abschlussfest ruhig zweimal erwähnen." },
  { id: "hs-K11", art: "K", eigene: ["einer"], halbserie: 2, text: "{eigene} steht für euch in der Wertung und nimmt diesen Eintrag mit in die Pause. Andere nehmen nur schmutzige Wäsche mit." },
  { id: "hs-K12", art: "K", eigene: ["einer"], halbserie: 2, text: "Ihr seid auf der Ehrentafel vertreten, und zwar durch {eigene}. Vielleicht wäre vor der neuen Saison ein Dankeschön fällig, am besten laut und vor Zeugen." },
  { id: "hs-K13", art: "K", eigene: ["mehrere"], halbserie: 1, text: "Aus eurem Klub stehen gleich {eigene} auf der Liste. Wenn das so weitergeht, brauchen wir für die nächste Ausgabe eine Seite mehr." },
  { id: "hs-K14", art: "K", eigene: ["mehrere"], halbserie: 1, text: "{eigene} haben euch auf diese Seite gebracht. Die Konkurrenz hat jetzt eine halbe Saison lang Zeit, sich etwas dagegen einfallen zu lassen." },
  { id: "hs-K15", art: "K", eigene: ["mehrere"], halbserie: 1, text: "Euer Klub ist mehrfach dabei: {eigene} gehören zu den Besten der Halbserie. Ruht euch nicht darauf aus, in der zweiten Hälfte wird wieder von vorn gezählt." },
  { id: "hs-K16", art: "K", eigene: ["mehrere"], halbserie: 2, text: "Ihr seid mit {eigene} vertreten. Für eine letzte Liste der Saison ist das ein Abschluss, den man sich in den Flur hängen kann." },
  { id: "hs-K17", art: "K", eigene: ["mehrere"], halbserie: 2, text: "{eigene} haben sich für euren Klub in die Wertung gespielt. Sorgt dafür, dass über den Sommer niemand auf dumme Gedanken kommt." },
  { id: "hs-K18", art: "K", eigene: ["mehrere"], halbserie: 2, text: "Mehr als ein Eintrag geht an euren Klub, denn {eigene} haben sich beim Zählen nicht übersehen lassen. So darf eine Saison zu Ende gehen." },
  { id: "hs-K19", art: "K", eigene: ["keiner"], lage: ["oben"], text: "Kurios: In der Tabelle steht ihr oben, auf dieser Liste gar nicht. Offenbar gewinnt bei euch die ganze Truppe und kein einzelner Name." },
  { id: "hs-K20", art: "K", eigene: ["keiner"], lage: ["mitte"], text: "Von euch ist niemand dabei. Mittelfeld in der Tabelle, kein Name in der Wertung: Unauffälliger kann man kaum Sport treiben." },
  { id: "hs-K21", art: "K", eigene: ["keiner"], lage: ["unten"], text: "Auf dieser Liste fehlt ihr, und in der Tabelle findet man euch am schnellsten von unten. Die Redaktion hat Mitleid, aber leider nur wenig Platz dafür." },
  { id: "hs-K22", art: "K", eigene: ["einer"], lage: ["oben"], text: "Dass ihr in der Tabelle oben steht, hat auch mit {eigene} zu tun. Wer daran zweifelt, darf die Liste gern noch einmal lesen." },
  { id: "hs-K23", art: "K", eigene: ["einer"], lage: ["mitte"], text: "{eigene} ragt bei euch heraus. Die Tabelle führt euren Klub im Mittelfeld, auf dieser Liste seid ihr trotzdem vertreten." },
  { id: "hs-K24", art: "K", eigene: ["einer"], lage: ["unten"], text: "Euer Tabellenplatz ist kein schöner Anblick, {eigene} auf dieser Liste schon. An einem Namen allein liegt es also nicht." },
  { id: "hs-K25", art: "K", eigene: ["mehrere"], lage: ["oben"], text: "Oben in der Tabelle und mit {eigene} auch noch mehrfach auf dieser Liste: Langsam wird es für die anderen Klubs unhöflich." },
  { id: "hs-K26", art: "K", eigene: ["mehrere"], lage: ["mitte"], text: "{eigene} gehören zu den Besten der Halbserie, euer Klub steht trotzdem nur im Mittelfeld. In der Redaktion rätselt man noch, wie ihr das hinbekommen habt." },
  { id: "hs-K27", art: "K", eigene: ["mehrere"], lage: ["unten"], text: "Mit {eigene} auf der Bestenliste und dem Klub im Tabellenkeller: Das muss man erst einmal schaffen. An fehlenden Könnern liegt es bei euch jedenfalls nicht." },
];

export const HALBSERIE_TITEL: { id: string; halbserie: 1 | 2; text: string }[] = [
  { id: "hs-Titel-1a", halbserie: 1, text: "Die Besten der ersten Halbserie" },
  { id: "hs-Titel-1b", halbserie: 1, text: "Bestenliste zur Halbzeit der Saison" },
  { id: "hs-Titel-1c", halbserie: 1, text: "Erste Halbserie: Wer bisher am meisten geleistet hat" },
  { id: "hs-Titel-1d", halbserie: 1, text: "Halbzeit in der Liga: Das sind die Besten" },
  { id: "hs-Titel-1e", halbserie: 1, text: "Ehrentafel der ersten Halbserie" },
  { id: "hs-Titel-2a", halbserie: 2, text: "Die Besten der zweiten Halbserie" },
  { id: "hs-Titel-2b", halbserie: 2, text: "Bestenliste zum Saisonende: die zweite Halbserie" },
  { id: "hs-Titel-2c", halbserie: 2, text: "Zweite Halbserie: Wer im Endspurt am meisten geleistet hat" },
  { id: "hs-Titel-2d", halbserie: 2, text: "Schlusspfiff: Das sind die Besten der zweiten Halbserie" },
  { id: "hs-Titel-2e", halbserie: 2, text: "Ehrentafel der zweiten Halbserie" },
];
