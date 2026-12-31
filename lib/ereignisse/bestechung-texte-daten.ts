/**
 * VORRAT DER KABINENBRIEFE NACH EINER BESTECHUNG (31.12., Schritt 3). Von Hand geschriebene, von Chris freigegebene Absaetze
 * (Probe vom 30.12.). Zusammengesetzt wird in `bestechung-texte.ts`. Kein Text wird zur Laufzeit erzeugt.
 *
 * Bedingungen (fehlt eine, passt der Absatz immer): erg "s" Sieg / "n" Niederlage / "u" Unentschieden; wirk "g" gewirkt / "v" verpufft /
 * "a" aufgeflogen; fall "erst" / "wieder"; letzte = Antwort beim vorigen Mal (1 gezahlt+gelobt, 2 gezahlt+verboten, 3 nicht gezahlt,
 * 4 nicht gezahlt+bestraft); haltung; moral; form "da" / "zettel"; sehend = nur bei Schiris, die sehen; mit = braucht einen Mitspieler.
 */
/* eslint-disable */
import type { Stimme, TextHaltung } from "@/lib/text/stimmen";

export type BestechungsTat = 1 | 2 | 3 | 4;
export type BestechungsErg = "s" | "n" | "u";
export type BestechungsWirk = "g" | "v" | "a";
export type BestechungsMoral = "gut" | "mittel" | "schlecht";
type Oder<T> = T | T[];
export type Bedingung = {
  erg?: Oder<BestechungsErg>;
  wirk?: Oder<BestechungsWirk>;
  fall?: "erst" | "wieder";
  letzte?: BestechungsTat[];
  nichtLetzte?: BestechungsTat[];
  haltung?: Oder<TextHaltung>;
  moral?: Oder<BestechungsMoral>;
  stand?: "offen" | "gesagt";
  nach?: "offen" | "gesagt";
  form?: "da" | "zettel";
  sehend?: boolean;
  mit?: boolean;
  nurSchiri?: "m" | "f" | "n";
  bild?: string[];
};
export type BestechungsAbsatz = Bedingung & { id: string; stimme: Stimme; art: "E" | "A" | "L" | "S" | "R"; text: string };
export type BestechungsSatz = Bedingung & { id: string; tat: BestechungsTat; text: string };
export type BestechungsReaktion = Bedingung & { id: string; stimme: Stimme | "alle"; tat: BestechungsTat; text: string };
export type BestechungsSchiriName = { nom: string; akk: string; dat: string; kurz: string; g: "m" | "f" | "n"; blind: boolean };

const GV: BestechungsWirk[] = ["g", "v"];
const NS: TextHaltung[] = ["einsichtig", "normal"], STOLZ: TextHaltung[] = ["normal", "stur"];
const P: BestechungsAbsatz[] = [];
const satz = (stimme: Stimme) => (id: string, art: BestechungsAbsatz["art"], text: string, bed: Bedingung = {}) => void P.push({ id: `bs-${stimme}-${id}`, stimme, art, text, ...bed });

/* Arten: E = Einstieg, stand "offen" (noch nichts gesagt) oder "gesagt" (Bestechung ist auf dem Tisch).
 *        A = Anliegen mit dem Betrag, nach "offen" (gesteht UND verlangt) oder nach "gesagt" (verlangt nur noch).
 *        L = Lage (Ausgang des Spiels und des Handels). S = Schluss beim ersten Mal. R = Rückbezug, ersetzt den Schluss. */

/* ================= HITZKOPF: laut, kurz, sofort beim Punkt ================= */
{
  const b = satz("hitzkopf");
  b("E1", "E", `{name} kommt ohne Anklopfen herein und bleibt mitten im Büro stehen. „Ich sag’s dir lieber selbst, bevor es ein anderer tut.“`, { stand: "offen", wirk: GV });
  b("E2", "E", `Vor deinem Büro wird es laut, dann steht {name} in der Tür, noch verdreckt vom Spiel. „Hast du eine Minute? Gut. Wird dir nicht gefallen.“`, { stand: "offen", wirk: GV, bild: ["tuer"] });
  b("E3", "E", `„Ich habe {schiriAkk} gekauft. Vor dem Spiel, von meinem eigenen Geld, und ich würde es sofort wieder tun.“ {name} sagt das so laut, dass man es bis auf den Gang hört.`, { stand: "gesagt", wirk: GV, haltung: STOLZ, bild: ["eigenesGeld"] });
  b("E4", "E", `{name} wirft die Tür hinter sich zu. „Bevor es {beim} losging, hat {schiri} von mir einen Beutel bekommen. Da war Geld drin. So, jetzt weißt du es.“`, { stand: "gesagt", wirk: GV, bild: ["tuer"] });
  b("E5", "E", `„Einer musste ja was tun.“ {name} läuft vor deinem Tisch auf und ab. „Also bin ich vor dem Spiel zu {schiriDat} und habe bezahlt. War ganz allein meine Idee.“`, { stand: "gesagt", wirk: GV, bild: ["zusehen", "tisch"] });
  b("E6", "E", `„Ja, schon wieder. Und ja, mit Geld.“ {name} verschränkt die Arme. „{schiri} hat vor dem Spiel kassiert. Spar dir den Blick.“`, { stand: "gesagt", wirk: GV, fall: "wieder" });
  b("E7", "E", `„Fang gar nicht erst an.“ {name} redet los, bevor du etwas sagen kannst. „Ja, das mit dem Schiri war ich. Und jetzt hörst du mir zu.“`, { stand: "gesagt", wirk: ["a"] });
  b("E8", "E", `Du hast {name} noch nicht einmal rufen lassen, da fliegt schon die Tür auf. „Alle glotzen mich an, als hätte ich wen umgebracht. Ich habe den Schiri bezahlt, na und?“`, { stand: "gesagt", wirk: ["a"], haltung: STOLZ, bild: ["tuer", "na und"] });

  b("A1", "A", `„{schiri} hat heute Geld von mir bekommen. {betrag}, selbst bezahlt, damit {sEr} bei uns nicht jede Kleinigkeit abpfeift. Das will ich wiederhaben.“`, { nach: "offen", bild: ["kleinigkeit"] });
  b("A2", "A", `„Ich habe {schiriDat} {betrag} in die Hand gedrückt, damit wir {beim} nicht verpfiffen werden. Von meinem Geld. Du gibst mir das zurück, und dann ist die Sache durch.“`, { nach: "offen", bild: ["eigenesGeld"] });
  b("A3", "A", `„Ich war vor dem Spiel bei {schiriDat} und habe {betrag} dagelassen. Das war für die Mannschaft. Also zahlt das auch die Mannschaft und nicht ich.“`, { nach: "offen" });
  b("A4", "A", `„{betrag} hat mich das gekostet. Die hole ich mir jetzt bei dir, und zwar heute noch.“`, { nach: "gesagt", bild: ["heute"] });
  b("A5", "A", `„Weißt du, was ich dafür hingelegt habe? {betrag}. Ich bin doch nicht die Bank von diesem Klub. Gib mir das zurück.“`, { nach: "gesagt" });
  b("A6", "A", `„Ich bettle nicht. Es waren {betrag}, und der Klub hat eine Kasse. Mach sie auf.“`, { nach: "gesagt" });

  b("L1", "L", `„Hast du mitgekriegt, was {schiriKurz} gepfiffen hat? Uns hat {sEr} laufen lassen, und beim Gegner war jede Kleinigkeit einen Pfiff wert. Ohne mich verlieren wir das Ding.“`, { erg: "s", wirk: "g", haltung: STOLZ, bild: ["kleinigkeit", "ohneMich"] });
  b("L2", "L", `„Wir haben gewonnen, oder? Dann frag dich mal, warum {schiriKurz} uns die ganze Zeit in Ruhe gelassen hat. Vom lieben Bitten kam das nicht.“`, { erg: "s", wirk: "g" });
  b("L3", "L", `„Ja, wir haben verloren. Aber an {schiriKurz} lag es nicht, {sEr} hat geliefert. Ich habe meinen Teil getan. Frag die anderen, wo ihrer war.“`, { erg: "n", wirk: "g", haltung: STOLZ });
  b("L4", "L", `„Dass wir trotzdem verlieren, konnte ich nicht riechen. {schiriKurz} hat uns geholfen, wo es ging. Mich wurmt das genauso wie dich.“`, { erg: "n", wirk: "g" });
  b("L5", "L", `„{schiriKurz} hat eingesteckt und dann gepfiffen, als hätten wir nie geredet. Den Halunken knöpfe ich mir noch vor“, knurrt {name}. „Gewonnen haben wir trotzdem, also tu nicht so, als wäre die Welt untergegangen.“`, { erg: "s", wirk: "v", nurSchiri: "m" });
  b("L6", "L", `„Und weißt du, was mich richtig wütend macht? {schiriKurz} hat das Geld genommen und keinen Finger dafür gerührt. Den Sieg haben wir uns selbst geholt, mit Blut und Dreck.“`, { erg: "s", wirk: "v", bild: ["finger"] });
  b("L7", "L", `„Erst nimmt {schiriKurz} mein Geld, dann pfeift {sEr}, als wäre nichts gewesen. Und verloren haben wir auch noch. Glaub mir, ich bin heute schon genug bestraft.“`, { erg: "n", wirk: "v", bild: ["heute", "strafe"] });
  b("L8", "L", `„{schiriKurz} hat mich vor allen Leuten hingehängt. Soll {sEr}. Gewonnen haben wir trotzdem, und den Sieg nimmt uns keiner mehr weg.“`, { erg: "s", wirk: "a" });
  b("L9", "L", `„Ja, {schiriKurz} hat gepetzt, und ja, wir haben verloren. Meinst du, das weiß ich nicht? Trotzdem habe ich etwas versucht und nicht bloß zugesehen.“`, { erg: "n", wirk: "a", bild: ["zusehen"] });

  b("S1", "S", `„Also. Krieg ich es oder nicht?“`);
  b("S2", "S", `„Und erzähl mir nicht, dass du eine Nacht darüber schlafen musst. Ich will jetzt was hören.“`);
  b("S3", "S", `{name} wird auf einmal leiser. „Kann sein, dass das dumm war. Aber mir ist nichts Besseres eingefallen.“`, { haltung: "einsichtig" });
  b("S4", "S", `„Wir zwei sind in letzter Zeit keine Freunde, geschenkt. Aber das hier schuldest du mir.“`, { moral: "schlecht" });
  b("S5", "S", `„Du hast bisher zu mir gehalten. Deshalb kriegst du es von mir direkt und nicht hintenrum.“`, { moral: "gut", wirk: GV });
  b("S6", "S", `{name} stützt sich auf deinen Tisch und wartet. Ohne eine Antwort verlässt heute keiner diesen Raum.`, { haltung: STOLZ, bild: ["tisch", "heute"] });

  b("R1", "R", `„Letztes Mal hast du gezahlt und gesagt, das war gut so. Also tu jetzt nicht überrascht. Gleiche Sache, gleiche Antwort.“`, { letzte: [1] });
  b("R2", "R", `„Beim letzten Mal hast du mich dafür gelobt. Was glaubst du denn, warum ich es wieder gemacht habe? Jetzt steh auch dazu.“`, { letzte: [1], bild: ["glaubst"] });
  b("R3", "R", `„Ich weiß, was du letztes Mal gesagt hast. Nie wieder. Ich wollte mich auch dran halten. Aber dann stehst du da draußen und merkst, dass es schiefgeht, und dann ist dir das egal.“`, { letzte: [2] });
  b("R4", "R", `„Letztes Mal hast du mich auf den Kosten sitzen lassen. Das habe ich geschluckt. Noch mal schlucke ich das nicht.“`, { letzte: [3] });
  b("R5", "R", `„Nach dem letzten Mal wollte ich es sein lassen, du hast ja keinen Finger für mich krumm gemacht. Aber ich kann nicht zusehen, wenn uns einer das Spiel kaputt pfeift. Also gib dir diesmal einen Ruck.“`, { letzte: [3], bild: ["zusehen", "finger"] });
  b("R6", "R", `„Und bevor du wieder mit einer Strafe kommst wie beim letzten Mal: Die hat mich nicht aufgehalten, das siehst du ja. Red diesmal wenigstens vernünftig mit mir.“`, { letzte: [4], bild: ["strafe"] });
  b("L10", "L", `„Das Geld ist weg, der Sieg ist weg, und {schiriKurz} lacht sich ins Fäustchen. Such dir aus, worüber ich mich zuerst aufregen soll.“`, { erg: "n", wirk: "v" });
  b("L11", "L", `„Hätte {schiriKurz} den Mund gehalten, würden jetzt alle feiern. Wir haben nämlich gewonnen, falls das noch jemanden interessiert.“`, { erg: "s", wirk: "a" });
  b("L12", "L", `„{schiriKurz} zeigt mit dem Finger auf mich, und verloren haben wir obendrein. Glaubst du, mir macht das Spaß?“`, { erg: "n", wirk: "a", bild: ["finger", "glaubst"] });
  b("R7", "R", `„Ja, du hast es mir letztes Mal verboten, und ja, ich hab’s trotzdem gemacht. Schrei mich an, wenn du willst. Aber danach reden wir über das Geld.“`, { letzte: [2] });
  b("R8", "R", `„Beim letzten Mal hast du mir eine Strafe aufgebrummt, und ich habe sie hingenommen. Versuch das nicht noch mal.“`, { letzte: [4], haltung: STOLZ, bild: ["strafe"] });
}

/* ================= RECHNER: ruhig, höflich, denkt in Einsatz und Ertrag ================= */
{
  const b = satz("rechner");
  b("E1", "E", `{name} bittet um ein Gespräch unter vier Augen und schließt die Tür, bevor das erste Wort fällt. „Es geht um eine Ausgabe. Ich möchte, dass du sie kennst.“`, { stand: "offen", wirk: GV });
  b("E2", "E", `Der Gang ist schon leer, als {name} sich dir gegenübersetzt. „Ich lege dir jetzt alles offen. Unterbrich mich bitte erst am Ende.“`, { stand: "offen", wirk: GV });
  b("E3", "E", `„Ich habe vor dem Spiel {schiriAkk} bezahlt.“ {name} sagt es so ruhig, als ginge es um den Trainingsplan. „Privat und ohne Auftrag. Wenn du jemandem Vorwürfe machen willst, dann mir.“`, { stand: "gesagt", wirk: GV });
  b("E4", "E", `„Vor jedem Spiel sehe ich mir an, wer pfeift. Heute war es {schiri}, und ich hielt es für klug, {beim} nichts dem Zufall zu überlassen. Also habe ich bezahlt.“`, { stand: "gesagt", wirk: GV });
  b("E5", "E", `{name} hat sich vorbereitet, das merkst du nach dem ersten Satz. „{schiri} hat heute Geld von mir genommen. Du hast davon nichts gewusst, und wenn dich jemand fragt, kann das auch so bleiben.“`, { stand: "gesagt", wirk: GV });
  b("E6", "E", `„Es ist wieder passiert, und es war wieder Absicht.“ {name} setzt sich, ohne zu fragen. „{schiri} hat vor dem Spiel Geld von mir bekommen.“`, { stand: "gesagt", wirk: GV, fall: "wieder" });
  b("E7", "E", `{name} kommt, bevor du jemanden schicken kannst. „Du hast gehört, dass ich den Schiri bezahlt habe. Es stimmt. Den Rest solltest du von mir erfahren.“`, { stand: "gesagt", wirk: ["a"] });
  b("E8", "E", `„Leugnen wäre Zeitverschwendung.“ {name} legt die Hände auf den Tisch und sieht dich offen an. „Das Geld für den Schiri kam von mir. Lass uns über die Folgen reden.“`, { stand: "gesagt", wirk: ["a"] });

  b("A1", "A", `„Ich habe {schiriDat} vor dem Spiel {betrag} gegeben, damit wir {beim} die engen Entscheidungen bekommen. Das Geld kam von mir. Gedacht war es für den Klub, also bitte ich den Klub, es zu erstatten.“`, { nach: "offen" });
  b("A2", "A", `„{schiri} war käuflich, und ich hatte {betrag} übrig. Mehr Überlegung steckt nicht dahinter. Auf Dauer will ich die Spiele des Klubs aber nicht aus meinem Lohn bezahlen, deshalb hätte ich das Geld gern zurück.“`, { nach: "offen" });
  b("A3", "A", `„{betrag} sind heute von mir an {schiriAkk} gegangen. Der Zweck dürfte dir klar sein. Ich hätte die Summe gern zurück, am liebsten ohne Beleg.“`, { nach: "offen" });
  b("A4", "A", `„Es waren {betrag}. Über den Preis habe ich nicht verhandelt, dafür war keine Zeit. Ich bitte dich, mir das zu erstatten.“`, { nach: "gesagt" });
  b("A5", "A", `„Mein Einsatz lag bei {betrag}. Ich habe ihn für den Klub vorgestreckt, und wer etwas vorstreckt, rechnet damit, es wiederzusehen.“`, { nach: "gesagt" });
  b("A6", "A", `„Zur Summe: {betrag}. Die Klubkasse kann das verkraften, ich spüre es deutlich. Es wäre angemessen, wenn du das ausgleichst.“`, { nach: "gesagt" });

  b("L1", "L", `„{schiriKurz} hat im Zweifel für uns entschieden, und wir haben {gegner} geschlagen. Ob es ohne das Geld gereicht hätte, weiß niemand. Ich wollte es nicht herausfinden müssen.“`, { erg: "s", wirk: "g" });
  b("L2", "L", `„Rechne selbst nach, was dir ein Sieg gegen {gegner} wert ist. {schiriKurz} hat gehalten, was abgemacht war. Gemessen daran war der Preis niedrig.“`, { erg: "s", wirk: "g", haltung: STOLZ, bild: ["preis"] });
  b("L3", "L", `„{schiriKurz} hat sich an die Abmachung gehalten. Verloren haben wir gegen {gegner}, weil wir schlechter gespielt haben. Daran ändert auch Geld nichts.“`, { erg: "n", wirk: "g" });
  b("L4", "L", `„Die Pfiffe hatten wir auf unserer Seite, {schiriKurz} war verlässlich. Für einen Sieg hat das nicht gereicht. Ohne das Geld wäre es vermutlich deutlicher ausgegangen.“`, { erg: "n", wirk: "g" });
  b("L5", "L", `„Damit du kein falsches Bild bekommst: {schiriKurz} hat das Geld behalten und ganz normal gepfiffen. Den Sieg haben wir uns ohne fremde Hilfe geholt. Ich will dir hier keinen Erfolg verkaufen, den es nicht gab.“`, { erg: "s", wirk: "v" });
  b("L6", "L", `„Die Wirkung war null. {schiriKurz} hat kassiert und gepfiffen wie an jedem anderen Tag, und verloren haben wir auch. Ich habe mich in {sIhm} getäuscht, und das kommt selten vor.“`, { erg: "n", wirk: "v" });
  b("L7", "L", `„Dass {schiriKurz} es öffentlich macht, hielt ich für unwahrscheinlich. Das war ein Irrtum. Den Sieg gegen {gegner} haben wir trotzdem, das sollte in der Aufregung nicht untergehen.“`, { erg: "s", wirk: "a" });
  b("L8", "L", `„Verloren und erwischt, schlechter konnte es nicht ausgehen. {schiriKurz} habe ich falsch eingeschätzt. Ich beschönige das nicht, aber ich wollte dem Klub nützen.“`, { erg: "n", wirk: "a" });

  b("S1", "S", `„Gut finden musst du das nicht. Ich brauche nur eine Entscheidung, wer es bezahlt.“`);
  b("S2", "S", `„Überleg dir, was du mir antwortest. Ich richte mich danach, auch in Zukunft.“`);
  b("S3", "S", `„Wenn du sagst, dass das der falsche Weg war, höre ich mir das an. Ganz sicher bin ich mir selbst nicht mehr.“`, { haltung: "einsichtig" });
  b("S4", "S", `„Moralische Bedenken kannst du dir sparen. Ich hatte keine.“`, { haltung: "stur" });
  b("S5", "S", `„Ich weiß, dass du gerade nicht viel von mir hältst. Das eine hat mit dem anderen aber nichts zu tun.“`, { moral: "schlecht" });
  b("S6", "S", `„Ich hätte das auch für mich behalten können. Dass ich es nicht tue, liegt daran, wie du bisher mit mir umgegangen bist.“`, { moral: "gut", wirk: GV });

  b("R1", "R", `„Beim letzten Mal hast du gezahlt und mich gelobt. Daraus habe ich geschlossen, dass du es wieder so willst. Falls ich mich geirrt habe, sag es jetzt.“`, { letzte: [1] });
  b("R2", "R", `„Nach deinem Lob vom letzten Mal hielt ich die Sache für abgesprochen. Wenn sie das ist, sollten wir künftig vorher über das Geld reden.“`, { letzte: [1] });
  b("R3", "R", `„Du hattest es mir beim letzten Mal untersagt. Ich habe es abgewogen und mich über dein Verbot hinweggesetzt. Das war ein Wortbruch, und ich nenne ihn auch so.“`, { letzte: [2] });
  b("R4", "R", `„Letztes Mal bin ich auf den Kosten geblieben. Ich habe es trotzdem noch einmal getan, weil ich es für nötig hielt. Wie lange ich mir das leiste, hängt auch von dir ab.“`, { letzte: [3] });
  b("R5", "R", `„Beim letzten Mal hast du abgelehnt, ohne nach meinen Gründen zu fragen. Diesmal bitte ich dich, wenigstens darüber nachzudenken.“`, { letzte: [3] });
  b("R6", "R", `„Die Strafe vom letzten Mal habe ich nicht vergessen, ich hatte sie sogar einkalkuliert. Trotzdem wäre es mir lieber, wir fänden heute eine andere Lösung.“`, { letzte: [4] });
  b("L9", "L", `„Gewonnen haben wir, gelohnt hat sich das Geld trotzdem nicht. {schiriKurz} hat gepfiffen, als hätte es unser Gespräch nie gegeben. Nüchtern betrachtet habe ich es zum Fenster hinausgeworfen.“`, { erg: "s", wirk: "v" });
  b("L10", "L", `„{schiriKurz} hat mein Geld behalten und uns nichts dafür gegeben. Gegen {gegner} haben wir verloren. Das ist kein schönes Ergebnis, und ich tue nicht so, als wäre es eins.“`, { erg: "n", wirk: "v" });
  b("L11", "L", `„{schiriKurz} hat beschlossen, es allen zu erzählen. Das schadet meinem Namen und vermutlich auch deinem. Der Sieg steht trotzdem in der Tabelle.“`, { erg: "s", wirk: "a" });
  b("L12", "L", `„Mit einer Niederlage hatte ich gerechnet, und auch damit, dass {schiriKurz} reden könnte. Dass beides am selben Tag kommt, war nicht vorgesehen.“`, { erg: "n", wirk: "a" });
  b("R7", "R", `„Es gab ein Verbot von dir, seit dem letzten Mal. Ich habe es nicht vergessen, ich hielt es für dieses Spiel nur für falsch. Dass ich es dir selbst sage, soll dir zeigen, dass ich nichts verstecke.“`, { letzte: [2], wirk: GV });
  b("R8", "R", `„Beim letzten Mal hast du mich bestraft, und ich habe das hingenommen. Ich bitte dich, diesmal auch zu sehen, warum ich es getan habe.“`, { letzte: [4] });
}

/* ================= SÖLDNER: Geschäft ist Geschäft, trocken, ohne Scham ================= */
{
  const b = satz("soeldner");
  b("E1", "E", `{name} lässt sich in den Stuhl vor deinem Tisch fallen. „Wir zwei haben noch was abzurechnen.“`, { stand: "offen", wirk: GV });
  b("E2", "E", `„Keine Sorge, ich will nicht über meinen Vertrag reden.“ {name} schiebt die Tür zu. „Noch nicht. Heute geht es um etwas, das ich für dich ausgelegt habe.“`, { stand: "offen", wirk: GV, bild: ["ausgelegt", "vertrag"] });
  b("E3", "E", `„Ich habe {schiriAkk} gekauft. Reg dich nicht auf, das macht die halbe Liga.“ {name} zuckt mit den Schultern. „Die andere Hälfte gibt es bloß nicht zu.“`, { stand: "gesagt", wirk: GV });
  b("E4", "E", `„Eine kleine Abmachung am Rande. {schiri} bekommt Geld, und dafür haben wir {beim} unsere Ruhe. Ich hab’s ausgelegt, du warst gerade nicht zu finden.“`, { stand: "gesagt", wirk: GV, bild: ["ausgelegt"] });
  b("E5", "E", `{name} redet nicht lange herum. „{schiri} hat einen Preis, wie jeder andere auch. Ich hab ihn vor dem Spiel gezahlt.“`, { stand: "gesagt", wirk: GV, bild: ["preis"] });
  b("E6", "E", `„Dasselbe Geschäft wie letztes Mal.“ {name} klopft im Vorbeigehen an den Türrahmen und kommt herein. „{schiri} hat Geld bekommen, und zwar meins.“`, { stand: "gesagt", wirk: GV, fall: "wieder", bild: ["geschaeft"] });
  b("E7", "E", `{name} wirkt nicht besonders zerknirscht. „Ja, ich hab den Schiri bezahlt. Ja, dumm gelaufen. Kommen wir zum geschäftlichen Teil.“`, { stand: "gesagt", wirk: ["a"] });
  b("E8", "E", `„Dass ich den Schiri gekauft habe, weißt du ja schon. Weiß ja inzwischen jeder.“ {name} setzt sich. „Über den Rest hat noch keiner mit mir geredet, also mache ich das.“`, { stand: "gesagt", wirk: ["a"] });

  b("A1", "A", `„{betrag} für {schiriAkk}, gezahlt vor dem Spiel, bar auf die Hand. Das war Arbeit für den Klub, und umsonst arbeite ich nicht. Ich will das Geld zurück.“`, { nach: "offen" });
  b("A2", "A", `„Ich habe heute {schiriAkk} bezahlt, damit {sEr} {beim} ein bisschen großzügig pfeift. Kostenpunkt {betrag}. Das geht auf den Klub, nicht auf mich.“`, { nach: "offen" });
  b("A3", "A", `„Vor dem Spiel habe ich {schiriDat} etwas zugesteckt. {betrag}, falls du es genau wissen willst. Das solltest du, denn die will ich von dir zurück.“`, { nach: "offen" });
  b("A4", "A", `„Es waren {betrag}. Gib sie mir bar oder schlag sie auf den Lohn, mir ist beides recht.“`, { nach: "gesagt" });
  b("A5", "A", `„Gekostet hat es {betrag}. Ich spiele für Geld, das weißt du. Dass ich welches mitbringe, steht nicht in meinem Vertrag. Also her damit.“`, { nach: "gesagt", bild: ["vertrag"] });
  b("A6", "A", `„Mir fehlen jetzt {betrag}. Mancher würde dir das mit Liebe zum Verein erklären. Ich sage dir einfach, dass ich mein Geld wiederhaben will.“`, { nach: "gesagt" });

  b("L1", "L", `„Das Geld war gut angelegt. {schiriKurz} hat gepfiffen wie bestellt, und wir haben gewonnen. Ein Sieg bringt dem Klub mehr ein, als ich gezahlt habe.“`, { erg: "s", wirk: "g" });
  b("L2", "L", `„Frag mal {gegner}, was die von {schiriKurz} halten. Die sind bedient, und wir haben den Sieg. Genau dafür war das Geld da.“`, { erg: "s", wirk: "g" });
  b("L3", "L", `„{schiriKurz} hat geliefert. Dass wir trotzdem verlieren, war nicht abgemacht. Aber das kannst du mir nicht vom Geld abziehen.“`, { erg: "n", wirk: "g" });
  b("L4", "L", `„Gekauft habe ich faire Pfiffe, einen Sieg hatte {schiriKurz} nicht im Angebot. Verloren haben wir von ganz allein.“`, { erg: "n", wirk: "g" });
  b("L5", "L", `„Unter uns: {schiriKurz} hat mich ausgenommen. Hat kassiert und nichts dafür getan. Gewonnen haben wir auch so, also ist hoffentlich keiner schlecht gelaunt.“`, { erg: "s", wirk: "v", bild: ["laune"] });
  b("L6", "L", `„Reingefallen, ich geb’s zu. {schiriKurz} hat kassiert und nichts dafür getan, und verloren haben wir auch. Aber wenn der Gewinn uns allen gehört hätte, dann bitte auch der Verlust.“`, { erg: "n", wirk: "v" });
  b("L7", "L", `„{schiriKurz} wollte wohl lieber Beifall als Geld und hat es ausgeplaudert. Berufsrisiko. Den Sieg hat hier trotzdem jeder gern mitgenommen.“`, { erg: "s", wirk: "a" });
  b("L8", "L", `„{schiriKurz} konnte den Mund nicht halten, und verloren haben wir auch. Viel mehr kann an einem Tag nicht schiefgehen. Mein Ruf ist hin, und den ersetzt mir niemand.“`, { erg: "n", wirk: "a" });

  b("S1", "S", `„Überleg’s dir, aber nicht zu lang. Schulden machen mir schlechte Laune, vor allem die von anderen Leuten.“`, { bild: ["laune"] });
  b("S2", "S", `„Zahl, und du hörst davon nie wieder ein Wort.“`, { wirk: GV });
  b("S3", "S", `„Wenn dir die Art nicht passt, sag es. Ich kann auch sauber arbeiten. Kostet bei mir dasselbe.“`, { haltung: NS });
  b("S4", "S", `„Bei anderen Klubs fragt da keiner nach. Nur damit du das weißt.“`, { haltung: STOLZ });
  b("S5", "S", `„Warm geworden sind wir zwei nie. Macht nichts, Geld nehme ich auch von Leuten, die mich nicht leiden können.“`, { moral: "schlecht" });
  b("S6", "S", `„Du warst bei Geld immer anständig zu mir. Darauf baue ich gerade.“`, { moral: "gut" });

  b("R1", "R", `„Letztes Mal hast du gezahlt und mich gelobt. Für mich war das ein Auftrag bis auf Widerruf.“`, { letzte: [1] });
  b("R2", "R", `„Dein Lob vom letzten Mal war nett, das Geld war netter. Machen wir es wieder so.“`, { letzte: [1] });
  b("R3", "R", `„Du hast letztes Mal gezahlt und gesagt, dass Schluss ist. Gehört hab ich’s. Aber gezahlt hast du eben auch, und so was bleibt hängen.“`, { letzte: [2] });
  b("R4", "R", `„Letztes Mal bin ich auf den Kosten sitzen geblieben. Das passiert mir mit demselben Klub ungern noch einmal.“`, { letzte: [3] });
  b("R5", "R", `„Beim letzten Mal kam von dir nichts als ein Nein. Ich bin nicht nachtragend, ich führe nur Buch.“`, { letzte: [3] });
  b("R6", "R", `„Beim letzten Mal gab es statt Geld eine Strafe. Ich hab sie hingenommen und den Mund gehalten. Dafür erwarte ich heute ein bisschen Entgegenkommen.“`, { letzte: [4] });
  b("L9", "L", `„{schiriKurz} hat mein Geld, und ich hab nichts dafür bekommen. Immerhin haben wir gewonnen. Sonst wäre ich jetzt schwer zu ertragen.“`, { erg: "s", wirk: "v" });
  b("L10", "L", `„Das einzige gute Geschäft hat heute {schiriKurz} gemacht. Ich hab gezahlt und nichts bekommen, und wir haben verloren.“`, { erg: "n", wirk: "v", bild: ["geschaeft"] });
  b("L11", "L", `„Ich hab schon schlechtere Partner gehabt als {schiriKurz}, aber nicht viele. Posaunt alles heraus. Gewonnen haben wir trotzdem, also tu nicht so, als hätte es nur geschadet.“`, { erg: "s", wirk: "a" });
  b("L12", "L", `„Hätte ich gewusst, dass {schiriKurz} nicht schweigen kann und wir am Ende verlieren, hätte ich mein Geld behalten. Hinterher ist man immer schlauer.“`, { erg: "n", wirk: "a" });
  b("R7", "R", `„Du hast mir letztes Mal gesagt, ich soll die Finger davon lassen. Ich hab’s versucht. Aber es fällt mir schwer, wenn ein Problem mit Geld zu lösen ist.“`, { letzte: [2] });
  b("R8", "R", `„Über die Strafe vom letzten Mal hab ich mich nicht beschwert. Über eine zweite würde ich mich beschweren, nur damit du es vorher weißt.“`, { letzte: [4], haltung: STOLZ });
}

/* ================= TREUER: für den Klub, mit schlechtem Gewissen ================= */
{
  const b = satz("treuer");
  b("E1", "E", `{name} klopft, kommt herein und bleibt dann doch gleich hinter der Tür stehen. „Ich muss dir etwas sagen, und es fällt mir nicht leicht.“`, { stand: "offen", wirk: GV });
  b("E2", "E", `Die anderen sind schon weg, als {name} noch einmal zurückkommt. „Hast du kurz Zeit? Ich schlafe sonst heute Nacht nicht.“`, { stand: "offen", wirk: GV });
  b("E3", "E", `„Ich habe etwas gemacht, was man nicht macht. Ich habe {schiriAkk} bezahlt, damit wir {beim} eine Chance haben.“ {name} schaut dabei auf den Boden.`, { stand: "gesagt", wirk: GV, fall: "erst", haltung: NS });
  b("E4", "E", `„Ich hatte Angst, dass wir untergehen. Da bin ich vor dem Spiel zu {schiriDat} gegangen und habe Geld dagelassen. Niemand hat mich darum gebeten, das sollst du wissen.“`, { stand: "gesagt", wirk: GV, bild: ["angst"] });
  b("E5", "E", `„{mitspieler} weiß nichts davon und die anderen auch nicht.“ {name} spricht leise. „Aber dir kann ich es nicht verschweigen. Ich habe {schiriAkk} bestochen.“`, { stand: "gesagt", wirk: GV, mit: true, bild: ["andereWissenNicht"] });
  b("E6", "E", `„Ich wollte nicht noch einmal mit so etwas vor dir stehen.“ {name} setzt sich und steht gleich wieder auf. „Ich habe wieder bezahlt. {schiriAkk}, kurz vor dem Spiel.“`, { stand: "gesagt", wirk: GV, fall: "wieder" });
  b("E7", "E", `„Es tut mir leid, dass du das mit dem Schiri so erfahren hast.“ {name} sieht aus, als wäre der Weg zu dir sehr lang gewesen. „Ich hätte gleich zu dir kommen müssen.“`, { stand: "gesagt", wirk: ["a"], bild: ["leid"] });
  b("E8", "E", `{name} hat vor deinem Büro gewartet, bis du kommst. „Es stimmt, was sie erzählen. Ich habe den Schiri bezahlt. Von den anderen hat keiner etwas gewusst.“`, { stand: "gesagt", wirk: ["a"], bild: ["andereWissenNicht"] });

  b("A1", "A", `„Ich habe {schiriDat} vor dem Spiel Geld gegeben. {betrag}, alles aus eigener Tasche. Ich habe es für uns getan, aber jetzt fehlt es mir. Kann der Klub mir das zurückgeben?“`, { nach: "offen" });
  b("A2", "A", `„Vor dem Spiel war ich bei {schiriDat} und habe {betrag} dagelassen, damit wir {beim} nicht benachteiligt werden. Das war mein Erspartes. Ich frage ungern, aber ich hätte es gern wieder.“`, { nach: "offen", bild: ["ungern"] });
  b("A3", "A", `„{schiri} hat von mir {betrag} bekommen. Als ich gezahlt habe, dachte ich nur an die Mannschaft. Jetzt muss ich dich bitten, mir das Geld wiederzugeben, und das ist mir peinlich.“`, { nach: "offen" });
  b("A4", "A", `„Es waren {betrag}. Ich habe lange überlegt, ob ich dich überhaupt bitten soll, mir das zurückzugeben. Aber es war ja für den Klub.“`, { nach: "gesagt", bild: ["fuerKlub"] });
  b("A5", "A", `„Gekostet hat es mich {betrag}. Wenn die Klubkasse das übernehmen könnte, würde mir ein Stein vom Herzen fallen.“`, { nach: "gesagt" });
  b("A6", "A", `„{betrag}, so viel war es. Ich will daran nichts verdienen. Ich möchte nur nicht, dass es ganz an mir hängen bleibt.“`, { nach: "gesagt" });

  b("L1", "L", `„Nach dem Sieg haben alle gejubelt, und ich habe mitgejubelt. Dabei wusste ich, warum {schiriKurz} so freundlich zu uns war. Richtig freuen konnte ich mich nicht.“`, { erg: "s", wirk: "g" });
  b("L2", "L", `„{schiriKurz} hat uns geholfen, das hat man gemerkt. Und die Mannschaft hat diesen Sieg so gebraucht. Ich würde lügen, wenn ich sage, dass ich nur ein schlechtes Gewissen habe.“`, { erg: "s", wirk: "g" });
  b("L3", "L", `„Gereicht hat es am Ende nicht. {schiriKurz} war auf unserer Seite, und wir haben trotzdem verloren. Ich hätte uns so gern mehr geholfen.“`, { erg: "n", wirk: "g" });
  b("L4", "L", `„{schiriKurz} hat bei uns oft beide Augen zugedrückt, und verloren haben wir trotzdem. In der Kabine wollten sie mich trösten. Die ahnen ja nicht, warum ich so still war.“`, { erg: "n", wirk: "g", sehend: true, bild: ["kabine", "andereWissenNicht"] });
  b("L5", "L", `„{schiriKurz} hat das Geld genommen und dann gepfiffen wie sonst auch. Gewonnen haben wir ganz allein. Ich kam mir ziemlich dumm vor, und trotzdem habe ich mich selten so gefreut.“`, { erg: "s", wirk: "v" });
  b("L6", "L", `„Gebracht hat es uns nichts. {schiriKurz} hat gepfiffen wie sonst auch, und wir haben verloren. Ich habe danach in der Kabine kein Wort herausbekommen.“`, { erg: "n", wirk: "v", bild: ["kabine"] });
  b("L7", "L", `„Gewonnen hat die Mannschaft. Und jetzt reden alle nur noch über {schiriKurz} und mich. Den anderen gegenüber ist das ungerecht.“`, { erg: "s", wirk: "a" });
  b("L8", "L", `„Verloren haben wir auch noch, und seit {schiriKurz} geredet hat, heißt es überall, dieser Klub betrügt. Dabei war das nur ich.“`, { erg: "n", wirk: "a" });

  b("S1", "S", `„Sag mir, was du denkst. Auch wenn es wehtut.“`);
  b("S2", "S", `„Wenn du böse auf mich bist, verstehe ich das. Ich bin es ja selbst.“`, { haltung: "einsichtig" });
  b("S3", "S", `„Ich bin gern hier, das weißt du. Gerade deshalb soll zwischen uns nichts Ungesagtes stehen.“`, { moral: "gut", wirk: GV });
  b("S4", "S", `„Zwischen uns war zuletzt nicht alles gut. Ich hoffe, du hörst mir trotzdem zu.“`, { moral: "schlecht" });
  b("S5", "S", `„Du kannst mich dafür ausschimpfen. Für diesen Klub würde ich noch ganz andere Dinge tun.“`, { haltung: STOLZ, bild: ["fuerKlub"] });
  b("S6", "S", `{name} wartet, ohne dich zu drängen, und dreht einen alten Vereinsschal in den Händen.`);

  b("R1", "R", `„Beim letzten Mal hast du gesagt, ich hätte das Richtige getan. Daran habe ich mich festgehalten, als ich wieder vor der Frage stand. Sag mir, dass ich dich nicht falsch verstanden habe.“`, { letzte: [1] });
  b("R2", "R", `„Ich denke oft daran, wie du mich beim letzten Mal gelobt hast. Ich wollte dich nicht enttäuschen, deshalb habe ich es wieder getan.“`, { letzte: [1] });
  b("R3", "R", `„Du hast mir beim letzten Mal das Geld gegeben und gesagt, dass damit Schluss sein muss. Ich habe mich nicht daran gehalten. Das ist für mich das Schlimmste an der Sache.“`, { letzte: [2] });
  b("R4", "R", `„Das Geld vom letzten Mal habe ich nie wiedergesehen, und ich habe es dir nicht vorgeworfen. Aber noch einmal schaffe ich das nicht allein.“`, { letzte: [3] });
  b("R5", "R", `„Beim letzten Mal hast du Nein gesagt, und das hat mir länger zu schaffen gemacht, als ich zugeben wollte. Ich bitte dich, es dir heute noch einmal zu überlegen.“`, { letzte: [3] });
  b("R6", "R", `„Die Strafe vom letzten Mal war verdient, das habe ich mir oft genug gesagt. Und dann hatte ich wieder Angst um uns. Besser kann ich es dir nicht erklären.“`, { letzte: [4], bild: ["angst"], haltung: NS });
  b("R7", "R", `„Du hast mich beim letzten Mal bestraft, und das hat wehgetan. Aber ich habe es für uns getan und nicht für mich. Vielleicht siehst du das heute auch.“`, { letzte: [4], bild: ["fuerKlub"] });
  b("L9", "L", `„Wir hätten {schiriKurz} gar nicht gebraucht. Geholfen hat {sEr} uns nicht, und gewonnen haben wir trotzdem. Ich hätte der Mannschaft mehr zutrauen müssen.“`, { erg: "s", wirk: "v" });
  b("L10", "L", `„{schiriKurz} hat nichts für uns getan, und wir haben verloren. Vielleicht geschieht mir das recht. Nur die Mannschaft kann nichts dafür.“`, { erg: "n", wirk: "v" });
  b("L11", "L", `„Wir haben gewonnen, und trotzdem mag keiner feiern. Seit {schiriKurz} alles erzählt hat, ist es in der Kabine ganz still. Das habe ich ihnen kaputt gemacht.“`, { erg: "s", wirk: "a" });
  b("L12", "L", `„Eine Niederlage hätten wir zusammen weggesteckt. Aber dass {schiriKurz} meinen Namen genannt hat und jetzt alle schief auf unser Wappen schauen, das lässt mich nicht los.“`, { erg: "n", wirk: "a" });
  b("R8", "R", `„Du hattest mir beim letzten Mal gesagt, dass ich das nicht wieder tun darf. Ich weiß noch jedes Wort. Und dann dachte ich, sonst gehen wir unter.“`, { letzte: [2], bild: ["angst"] });
}

/* ================= STILLER: wenige Worte, manchmal nur ein Zettel ================= */
{
  const b = satz("stiller");
  b("E1", "E", `Unter deiner Tür liegt ein gefalteter Zettel. Die Schrift ist klein und ordentlich, und unterschrieben ist er mit {name}.`, { stand: "offen", form: "zettel", wirk: GV });
  b("E2", "E", `{name} steht schon eine Weile vor deinem Büro, als du es bemerkst. Das Hereinkommen dauert noch einmal so lange.`, { stand: "offen", form: "da", wirk: GV });
  b("E3", "E", `„Ich hab {schiriAkk} bezahlt. Vor dem Spiel.“ Danach sagt {name} so lange nichts, dass du schon glaubst, das sei alles gewesen.`, { stand: "gesagt", form: "da", wirk: GV, bild: ["alles"] });
  b("E4", "E", `Auf deinem Tisch liegt ein Zettel von {name}. „Ich kann so was nicht gut sagen, deshalb schreibe ich es auf. Ich habe {schiriDat} vor dem Spiel Geld gegeben.“`, { stand: "gesagt", form: "zettel", wirk: GV });
  b("E5", "E", `{name} wartet, bis der Letzte die Kabine verlassen hat, und setzt sich dann neben dich. „Ich hab {schiriDat} Geld gegeben. Damit es {beim} gut für uns läuft.“`, { stand: "gesagt", form: "da", wirk: GV });
  b("E6", "E", `Die Nachricht von {name} ist kurz. „Ich habe es wieder getan. {schiriAkk} bezahlt, vor dem Spiel. Ich will nicht, dass du es von anderen hörst.“`, { stand: "gesagt", form: "zettel", wirk: GV, fall: "wieder" });
  b("E7", "E", `{name} sitzt auf der Bank im Gang und steht auf, als du kommst. „Du weißt es schon. Das mit dem Schiri.“`, { stand: "gesagt", form: "da", wirk: ["a"] });
  b("E8", "E", `Zwischen deinen Unterlagen steckt ein Zettel, unterschrieben von {name}. „Es stimmt, was alle sagen. Ich habe den Schiri bezahlt. Vor deiner Tür war ich schon zweimal.“`, { stand: "gesagt", form: "zettel", wirk: ["a"] });

  b("A1", "A", `„Ich habe {schiriAkk} bezahlt. {betrag}. Das war mein eigenes Geld. Ich hätte es gern zurück.“`, { nach: "offen" });
  b("A2", "A", `„{schiri} hat vor dem Spiel Geld von mir bekommen, damit es {beim} gut für uns läuft. Es waren {betrag}. Kannst du mir das wiedergeben?“`, { nach: "offen" });
  b("A3", "A", `„{betrag}. So viel habe ich {schiriDat} gegeben, vor dem Spiel. Ich weiß, wie das klingt. Zurück brauche ich es trotzdem.“`, { nach: "offen" });
  b("A4", "A", `„Es waren {betrag}. Die hätte ich gern wieder.“`, { nach: "gesagt" });
  b("A5", "A", `„{betrag} fehlen mir jetzt. Du musst nichts dazu sagen. Nur, ob ich sie wiederkriege.“`, { nach: "gesagt" });
  b("A6", "A", `„Ich bitte nicht gern um Geld. Aber {betrag} sind für mich viel. Kann der Klub mir das zurückgeben?“`, { nach: "gesagt" });

  b("L1", "L", `„{schiriKurz} war gut zu uns. Gewonnen haben wir auch. Den anderen hab ich nicht gesagt, warum.“`, { erg: "s", wirk: "g" });
  b("L2", "L", `„Beim Jubeln stand ich hinten. Ich wusste ja, was {schiriKurz} von mir bekommen hat.“`, { erg: "s", wirk: "g" });
  b("L3", "L", `„{schiriKurz} hat sich dran gehalten. Verloren haben wir trotzdem. Vielleicht hätte ich lieber besser spielen sollen.“`, { erg: "n", wirk: "g" });
  b("L4", "L", `„An {schiriKurz} lag es nicht, dass wir verloren haben. Das ist es ja. Es hat funktioniert und trotzdem nicht gereicht.“`, { erg: "n", wirk: "g" });
  b("L5", "L", `„{schiriKurz} hat nichts dafür getan. Gebraucht haben wir es auch nicht. Wir haben ja gewonnen.“`, { erg: "s", wirk: "v" });
  b("L6", "L", `„Gebracht hat es nichts. {schiriKurz} hat gepfiffen wie immer. Und dann haben wir verloren.“`, { erg: "n", wirk: "v" });
  b("L7", "L", `„{schiriKurz} hat es allen gesagt. Seitdem redet keiner mehr davon, dass wir gewonnen haben.“`, { erg: "s", wirk: "a" });
  b("L8", "L", `„Wir haben verloren. Und wegen {schiriKurz} weiß jetzt jeder, was ich gemacht hab. Ich dachte, ich tue was Gutes.“`, { erg: "n", wirk: "a" });

  b("S1", "S", `„Das war alles.“`, { bild: ["alles"] });
  b("S2", "S", `Ganz unten steht noch ein Satz, erst durchgestrichen und dann doch wieder hingeschrieben: „Sei bitte nicht böse.“`, { form: "zettel", haltung: NS });
  b("S3", "S", `„Du wirst schimpfen. Schimpf ruhig. Ich würde es trotzdem wieder so machen.“`, { haltung: "stur" });
  b("S4", "S", `{name} sucht noch nach einem Satz. „War falsch, oder?“`, { form: "da", haltung: "einsichtig" });
  b("S5", "S", `„Dir sage ich es. Sonst keinem.“`, { moral: ["gut", "mittel"], wirk: GV });
  b("S6", "S", `„Ich weiß, wir kommen nicht gut miteinander aus. Verschweigen wollte ich es dir trotzdem nicht.“`, { moral: "schlecht", wirk: GV });
  b("S7", "S", `Dann schaut {name} dich an und wartet. Man hört nur die Lüftung.`, { form: "da" });

  b("R1", "R", `„Letztes Mal hast du gesagt, das war gut. So was hat lange keiner zu mir gesagt. Da hab ich es wieder gemacht.“`, { letzte: [1] });
  b("R2", "R", `„Du warst letztes Mal zufrieden mit mir. Ich hoffe, du bist es wieder.“`, { letzte: [1] });
  b("R3", "R", `„Du hattest gesagt, ich soll das lassen. Ich weiß es noch genau. Es tut mir leid.“`, { letzte: [2], haltung: NS });
  b("R4", "R", `„Du hattest gesagt, ich soll das lassen. Ich hab es nicht gelassen. Das wollte ich dir selbst sagen.“`, { letzte: [2] });
  b("R5", "R", `„Letztes Mal hast du mir nichts gegeben. Ich hab danach nichts mehr dazu gesagt. Vielleicht hätte ich das sollen.“`, { letzte: [3] });
  b("R6", "R", `„An die Strafe vom letzten Mal denke ich oft. Ich hab’s trotzdem wieder gemacht und weiß nicht genau, warum.“`, { letzte: [4] });
  b("L9", "L", `„Wir hätten auch so gewonnen. {schiriKurz} hat ja nichts gemacht. Das Geld ist trotzdem weg.“`, { erg: "s", wirk: "v" });
  b("L10", "L", `„Verloren haben wir. {schiriKurz} hat mein Geld genommen und nicht mal genickt.“`, { erg: "n", wirk: "v" });
  b("L11", "L", `„Gewonnen haben wir. Gefreut hat sich keiner, wegen mir. {schiriKurz} hat meinen Namen gesagt.“`, { erg: "s", wirk: "a" });
  b("L12", "L", `„Jetzt kennt jeder meinen Namen, wegen {schiriKurz}. Und verloren haben wir auch. In der Kabine hat sich niemand neben mich gesetzt.“`, { erg: "n", wirk: "a" });
  b("R7", "R", `„Du hast mich letztes Mal bestraft. Das war in Ordnung. Ich wollte trotzdem, dass du es wieder von mir erfährst.“`, { letzte: [4], wirk: GV });
  b("R8", "R", `„Letztes Mal hab ich es am Ende selbst bezahlt. Das ging. Diesmal geht es nicht.“`, { letzte: [3] });
}

/* ================= STAR: große Geste, verletzlicher Stolz ================= */
{
  const b = satz("star");
  b("E1", "E", `{name} betritt dein Büro wie eine Bühne und sieht sich um, wer alles zuhört. „Nur du? Schade. Dann eben im kleinen Kreis.“`, { stand: "offen", wirk: GV });
  b("E2", "E", `„Solche Dinge bespreche ich nur mit dem Kopf des Klubs.“ {name} setzt sich in deinen Stuhl, weil er der bequemere ist.`, { stand: "offen", wirk: GV });
  b("E3", "E", `„Du darfst mir danken. Ich habe {schiriDat} vor dem Spiel ein Geschenk gemacht, und zwar in Geld.“ {name} lässt den Satz ein bisschen wirken.`, { stand: "gesagt", wirk: GV, haltung: STOLZ });
  b("E4", "E", `„Ich warte nicht ab, was {schiriDat} so einfällt. Ich habe vorher bezahlt.“ {name} betrachtet dabei das eigene Spiegelbild in deiner Vitrine.`, { stand: "gesagt", wirk: GV });
  b("E5", "E", `„Weißt du, was mir oft fehlt? Ein Schiri, der weiß, wen er vor sich hat. Also habe ich {schiriAkk} {beim} daran erinnert. Mit Geld, das versteht jeder.“`, { stand: "gesagt", wirk: GV });
  b("E6", "E", `„Und wieder musste ich mich um alles selbst kümmern, auch um {schiriAkk}.“ {name} seufzt. „So etwas regelt man mit Geld, und es war wieder meins.“`, { stand: "gesagt", wirk: GV, fall: "wieder" });
  b("E7", "E", `„Hast du gehört, was sie da draußen über mich reden?“ {name} wirkt fast geschmeichelt. „Es stimmt sogar. Ich habe den Schiri bezahlt.“`, { stand: "gesagt", wirk: ["a"] });
  b("E8", "E", `{name} ist durch den Hintereingang gekommen und macht die Tür sehr leise zu. „Ja, der Schiri hat Geld von mir bekommen, und ja, jeder weiß es. Können wir das schnell hinter uns bringen?“`, { stand: "gesagt", wirk: ["a"] });

  b("A1", "A", `„Ich habe {schiriAkk} gekauft, damit {beim} niemand meinen Auftritt zerpfeift. {betrag} hat das gekostet. Du erwartest doch nicht im Ernst, dass ich so etwas selbst bezahle.“`, { nach: "offen" });
  b("A2", "A", `„{schiri} ist seit heute um {betrag} reicher, und zwar durch mich. Der Klub hatte etwas davon, dass ich mich kümmere. Dann soll er mir das auch ersetzen.“`, { nach: "offen", wirk: "g" });
  b("A3", "A", `„Ein großer Name kostet Geld, ein kleiner Schiri offenbar auch. {schiri} hat {betrag} von mir bekommen, ohne dass ich lange überlegt habe. Jetzt bist du dran, ich will es zurück.“`, { nach: "offen" });
  b("A4", "A", `„{betrag}, falls du dich das gerade fragst. Ich rede ungern über Geld. Gib es mir einfach zurück, dann reden wir nicht mehr darüber.“`, { nach: "gesagt" });
  b("A5", "A", `„Ich habe {betrag} für diesen Klub hingelegt, einfach so, an einem Nachmittag. Such mir jemanden, der das sonst noch tut. Und dann gib mir das Geld zurück.“`, { nach: "gesagt" });
  b("A6", "A", `„Es ging um {betrag}. Ich gebe mein Geld gern aus, aber für schöne Dinge. Schiris sind Sache des Klubs, also übernimm das bitte.“`, { nach: "gesagt" });

  b("L1", "L", `„Alle reden über den Sieg gegen {gegner}. Kein Mensch redet davon, wer {schiriKurz} auf unsere Seite geholt hat. Du könntest wenigstens so tun, als hättest du es gemerkt.“`, { erg: "s", wirk: "g" });
  b("L2", "L", `„{schiriKurz} hat mich spielen lassen, und wenn man mich lässt, gewinnt dieser Klub. Das hast du heute gesehen.“`, { erg: "s", wirk: "g", haltung: STOLZ });
  b("L3", "L", `„{schiriKurz} hat alles getan, was man für Geld bekommt. Verloren haben wir trotzdem. Frag {mitspieler}, woran es lag. An mir bestimmt nicht.“`, { erg: "n", wirk: "g", mit: true, haltung: STOLZ });
  b("L4", "L", `„Mit {schiriKurz} auf unserer Seite, und wir verlieren trotzdem. So viel Mühe, und dann schaut am Ende jeder auf {gegner}. Ich finde das ungerecht.“`, { erg: "n", wirk: "g" });
  b("L5", "L", `„{schiriKurz} hat mein Geld genommen und mich behandelt wie irgendwen. Unverschämt. Gewonnen haben wir, weil wir gut waren, und ich war besonders gut.“`, { erg: "s", wirk: "v" });
  b("L6", "L", `„{schiriKurz} nimmt mein Geld und pfeift, als würde {sEr} mich nicht kennen. Dann verlieren wir auch noch. Wenn hier jemand Mitleid verdient hat, dann ich.“`, { erg: "n", wirk: "v" });
  b("L7", "L", `„{schiriKurz} musste sich unbedingt wichtigmachen und alles ausplaudern. Gewonnen haben wir trotzdem, und meinen Namen kennt heute wirklich jeder. Es gibt Schlimmeres.“`, { erg: "s", wirk: "a", haltung: STOLZ });
  b("L8", "L", `„Den Sieg haben wir, und trotzdem starren alle nur mich an. {schiriKurz} hat dafür gesorgt. So wollte ich nicht berühmt werden.“`, { erg: "s", wirk: "a" });
  b("L9", "L", `„{schiriKurz} hat mich vor allen Leuten vorgeführt, und dann haben wir auch noch verloren. Das sind zwei Demütigungen an einem Tag. Mach bitte keine dritte daraus.“`, { erg: "n", wirk: "a" });

  b("S1", "S", `„Eine Rede musst du nicht halten. Ein Ja genügt.“`);
  b("S2", "S", `Einen Augenblick lang wirkt {name} gar nicht mehr so groß. „Das war unter meiner Würde, oder? Sag schon.“`, { haltung: "einsichtig" });
  b("S3", "S", `„Wir beide verstehen uns doch. Das war schon immer das Angenehme an dir.“`, { moral: "gut" });
  b("S4", "S", `„Du behandelst mich seit Wochen, als wäre ich irgendwer. Hier kannst du etwas gutmachen.“`, { moral: "schlecht", bild: ["irgendwer"] });
  b("S5", "S", `„Und bitte keine Predigt. Regeln sind für Leute, die sie brauchen.“`, { haltung: "stur" });
  b("S6", "S", `{name} lehnt sich zurück und sieht dich an, als wäre die Antwort längst klar.`);

  b("R1", "R", `„Beim letzten Mal hast du bezahlt und mich gelobt, wie es sich gehört. Das hat mir gefallen. Bleib dabei.“`, { letzte: [1] });
  b("R2", "R", `„Dein Lob vom letzten Mal klingt mir noch in den Ohren. Ich dachte, ich gebe dir Gelegenheit, es zu wiederholen.“`, { letzte: [1] });
  b("R3", "R", `„Ja, du hattest es mir verboten. Ich habe es trotzdem getan, weil ich beim Zusehen nicht klein beigeben kann.“`, { letzte: [2], haltung: STOLZ });
  b("R4", "R", `„Du hattest es mir verboten, ich weiß. Ich wollte mich auch daran halten. Aber wenn es darauf ankommt, kann ich nicht stillsitzen.“`, { letzte: [2] });
  b("R5", "R", `„Beim letzten Mal hast du mich weggeschickt, als wollte ich betteln. Ich habe das niemandem erzählt, aus Höflichkeit. Ewig bin ich nicht höflich.“`, { letzte: [3] });
  b("R6", "R", `„Du hast mich beim letzten Mal bestraft. Mich. Ich nehme an, das hast du inzwischen bereut.“`, { letzte: [4] });
  b("L10", "L", `„Gewonnen haben wir ohne {schiriKurz}. Da nimmt {sEr} mein Geld, und es passiert nichts, als hätte ich es in einen Brunnen geworfen.“`, { erg: "s", wirk: "v" });
  b("L11", "L", `„Wir haben verloren, und {schiriKurz} hat mein Geld, ohne einen Finger dafür zu rühren. Erzähl das bitte keinem, es passt nicht zu mir.“`, { erg: "n", wirk: "v" });
  b("L12", "L", `„Wir verlieren, und dann spricht jeder nur über {schiriKurz} und mein Geld. Kein Wort darüber, wie gut ich war.“`, { erg: "n", wirk: "a", haltung: STOLZ });
  b("R7", "R", `„Nach der Strafe vom letzten Mal habe ich mich gefragt, ob dieser Klub mich verdient hat. Sag jetzt also nichts Falsches.“`, { letzte: [4] });
  b("R8", "R", `„Letztes Mal war es dir egal, wie viel mich das gekostet hat. Ich habe darüber hinweggesehen. Daran solltest du dich nicht gewöhnen.“`, { letzte: [3] });
}

/* ===== UNENTSCHIEDEN: je Stimme gewirkt, verpufft, aufgeflogen ===== */
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("hitzkopf")(`L${13 + i}`, "L", [
  `„Unentschieden. {schiriKurz} hat für uns gepfiffen, und wir kriegen den Deckel trotzdem nicht drauf. Ohne mich hätten wir das Ding verloren, das kannst du mir glauben.“`,
  `„{schiriKurz} hat kassiert und nichts dafür getan. Unentschieden, mehr war nicht drin, und das haben wir uns ganz allein erkämpft. Ich könnte kotzen.“`,
  `„Unentschieden, und dann reißt {schiriKurz} auch noch das Maul auf. Jetzt glotzen alle. Sollen sie, ich habe wenigstens was getan.“`
][i], { erg: "u", wirk: w });
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("rechner")(`L${13 + i}`, "L", [
  `„{schiriKurz} hat sich an die Abmachung gehalten, am Ende stand es trotzdem unentschieden. Ohne das Geld hätten wir nach meiner Rechnung verloren. Beweisen kann ich das nicht.“`,
  `„{schiriKurz} hat kassiert und gepfiffen wie an jedem anderen Tag. Das Unentschieden gehört der Mannschaft allein. Mein Geld hat daran keinen Anteil.“`,
  `„Ein Unentschieden, und {schiriKurz} hat geredet. Der Ertrag ist klein und der Schaden groß. Diese Rechnung ging nicht auf.“`
][i], { erg: "u", wirk: w });
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("soeldner")(`L${13 + i}`, "L", [
  `„{schiriKurz} hat gepfiffen wie abgemacht, herausgekommen ist ein Unentschieden. Halbe Ware also. Bezahlt habe ich aber den ganzen Preis.“`,
  `„Unentschieden, und {schiriKurz} hat keinen Handschlag dafür getan. Mein Geld ist trotzdem in einer fremden Tasche verschwunden.“`,
  `„Erst nur ein Unentschieden, dann plaudert {schiriKurz} alles aus. Schlechter Partner, schlechtes Geschäft. Sowas passiert.“`
][i], { erg: "u", wirk: w });
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("treuer")(`L${13 + i}`, "L", [
  `„{schiriKurz} war auf unserer Seite, und mehr als ein Unentschieden ist nicht daraus geworden. Ich hätte euch so gern den Sieg gebracht.“`,
  `„Am Ende stand es unentschieden, und {schiriKurz} hatte nichts damit zu tun. Die Mannschaft hat sich das selbst erarbeitet. Daran hätte ich vorher glauben sollen.“`,
  `„Ein Unentschieden, und seit {schiriKurz} geredet hat, spricht keiner mehr darüber, wie die anderen gekämpft haben. Das tut mir für sie am meisten leid.“`
][i], { erg: "u", wirk: w });
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("stiller")(`L${13 + i}`, "L", [
  `„{schiriKurz} hat sich dran gehalten. Unentschieden. Ich weiß nicht, ob das jetzt etwas gebracht hat.“`,
  `„{schiriKurz} hat nichts gemacht. Unentschieden haben wir allein geschafft. Das Geld ist trotzdem weg.“`,
  `„Es war unentschieden. Dann hat {schiriKurz} meinen Namen gesagt. Seitdem schauen alle.“`
][i], { erg: "u", wirk: w });
for (const [i, w] of (["g", "v", "a"] as const).entries()) satz("star")(`L${13 + i}`, "L", [
  `„{schiriKurz} hat mich glänzen lassen, und trotzdem steht da nur ein Unentschieden. Allein kann eben auch ich nicht alles richten.“`,
  `„{schiriKurz} nimmt mein Geld, und am Ende ist es ein Unentschieden, das sich nur diese Mannschaft verdient hat. Mich hat {sEr} nicht einmal angesehen.“`,
  `„Unentschieden, und dann erzählt {schiriKurz} alles herum. Jetzt redet jeder über mich, und zwar anders, als ich es mir gewünscht habe.“`
][i], { erg: "u", wirk: w });

export const BESTECHUNG_ABSAETZE: readonly BestechungsAbsatz[] = P;

/* ================= ANTWORTEN: vier Taten, mehrere Fassungen. Kein Wort über Folgen. ================= */
export const BESTECHUNG_TATEN = {
  1: { kostet: true, label: ["Zahlen und loben"] },
  2: { kostet: true, label: ["Zahlen und verbieten"] },
  3: { kostet: false, label: ["Nicht zahlen"] },
  4: { kostet: false, label: ["Nicht zahlen und bestrafen"] },
};
export const BESTECHUNG_SAETZE: BestechungsSatz[] = [
  { id: "K1a", tat: 1, text: "„Hier ist dein Geld. Gut gemacht.“" },
  { id: "K1b", tat: 1, text: "„Das war mutig. Der Klub übernimmt das.“" },
  { id: "K1c", tat: 1, text: "„Du hast uns geholfen. Natürlich bekommst du das zurück.“", wirk: "g", erg: "s" },
  { id: "K1d", tat: 1, text: "„Du hast alles versucht. Dafür sollst du nicht auch noch zahlen.“", erg: "n" },
  { id: "K1e", tat: 1, text: "„Erwischt werden kann jeder. Der Gedanke war richtig, hier ist dein Geld.“", wirk: "a" },
  { id: "K1f", tat: 1, text: "„Leute wie dich brauche ich hier. Du bekommst alles wieder.“" },
  { id: "K1g", tat: 1, text: "„Dafür hat ein Klub eine Kasse. Ich bin froh, dass du mitdenkst.“" },
  { id: "K1h", tat: 1, text: "„Wie beim letzten Mal: Du hilfst uns, und ich zahle.“", letzte: [1] },
  { id: "K2a", tat: 2, text: "„Du bekommst dein Geld. Und dann ist Schluss damit.“" },
  { id: "K2b", tat: 2, text: "„Der Klub zahlt. Aber bei uns wird kein Schiri mehr gekauft.“" },
  { id: "K2c", tat: 2, text: "„Nimm das Geld und versprich mir, dass das nicht noch einmal vorkommt.“" },
  { id: "K2d", tat: 2, text: "„Solche Siege will ich nicht. Hier ist dein Geld, und jetzt lass das.“", erg: "s", wirk: "g" },
  { id: "K2e", tat: 2, text: "„Ich habe es dir schon einmal verboten. Nimm das Geld, und diesmal hältst du dich daran.“", letzte: [2] },
  { id: "K2f", tat: 2, text: "„Ich lasse dich damit nicht allein. Aber mach das nie wieder.“" },
  { id: "K2g", tat: 2, text: "„Beim letzten Mal habe ich dich gelobt. Das war falsch. Hier ist dein Geld, und ab jetzt lässt du es.“", letzte: [1] },
  { id: "K3a", tat: 3, text: "„Deine Idee, dein Geld.“" },
  { id: "K3b", tat: 3, text: "„Ich habe dich nicht darum gebeten. Das zahlst du selbst.“" },
  { id: "K3c", tat: 3, text: "„Dafür gibt der Klub kein Geld aus.“" },
  { id: "K3d", tat: 3, text: "„Nein. Mehr habe ich dazu nicht zu sagen.“" },
  { id: "K3e", tat: 3, text: "„Jeder da draußen weiß davon. Wenn ich das bezahle, hänge ich mit drin. Nein.“", wirk: "a" },
  { id: "K3f", tat: 3, text: "„Meine Antwort ist dieselbe wie beim letzten Mal. Nein.“", letzte: [3] },
  { id: "K3g", tat: 3, text: "„Das hättest du mich vorher fragen müssen. Jetzt trägst du es selbst.“" },
  { id: "K4a", tat: 4, text: "„Kein Geld. Und dafür bekommst du eine Strafe.“" },
  { id: "K4b", tat: 4, text: "„Wer hier Schiris kauft, wird bestraft. Auch du.“" },
  { id: "K4c", tat: 4, text: "„Das Geld ist weg, und eine Strafe kommt noch dazu.“" },
  { id: "K4d", tat: 4, text: "„Der Sieg ändert nichts. Du zahlst selbst und wirst bestraft.“", erg: "s" },
  { id: "K4e", tat: 4, text: "„Du hast den Klub blamiert. Kein Geld, und eine Strafe dazu.“", wirk: "a" },
  { id: "K4f", tat: 4, text: "„Einmal hat wohl nicht gereicht. Kein Geld, und die nächste Strafe.“", letzte: [4] },
  { id: "K4g", tat: 4, text: "„So gewinnt man bei mir keine Spiele. Du zahlst selbst, und bestraft wirst du auch.“" },
];

BESTECHUNG_SAETZE.push(
  { id: "K1i", tat: 1, text: "„Setz dich. Du sollst für den Klub nicht draufzahlen.“" },
  { id: "K1j", tat: 1, text: "„Geht in Ordnung. Ich weiß, warum du es getan hast.“" },
  { id: "K2h", tat: 2, text: "„Ich zahle, weil ich dich nicht hängen lasse. Gutheißen werde ich das nie.“" },
  { id: "K2i", tat: 2, text: "„Hier. Und beim nächsten Mal kommst du vorher zu mir, nicht zum Schiri.“" },
  { id: "K3h", tat: 3, text: "„Du hast allein entschieden. Dann trägst du es auch allein.“" },
  { id: "K3i", tat: 3, text: "„Für so etwas mache ich die Kasse nicht auf.“" },
  { id: "K4h", tat: 4, text: "„Mein Geld bekommst du nicht, und ungestraft kommst du auch nicht davon.“" },
  { id: "K4i", tat: 4, text: "„Du hast über meinen Kopf hinweg gehandelt. Das hat jetzt ein Nachspiel.“" },
);

/* ================= REAKTIONEN: erst nach der Wahl. Stimme "alle" = passt zu jeder Stimme. ================= */
const Rk: BestechungsReaktion[] = [];
const re = (id: string, stimme: Stimme | "alle", tat: BestechungsTat, text: string, bed: Bedingung = {}) => void Rk.push({ id: `bs-${id}`, stimme, tat, text, ...bed });
re("h1a", "hitzkopf", 1, `{name} schlägt mit der flachen Hand auf den Tisch und grinst. „Siehst du, geht doch.“`);
re("h1b", "hitzkopf", 1, `„Endlich mal jemand, der das kapiert!“ {name} ist schon halb aus der Tür. „Nächstes Mal brauche ich nicht zu fragen, ja?“`, { nichtLetzte: [1] });
re("h2a", "hitzkopf", 2, `„Nie wieder, ja, ja.“ {name} nimmt das Geld und schaut weg. „Ich hab’s verstanden. Gefallen muss es mir nicht.“`, { haltung: NS });
re("h2b", "hitzkopf", 2, `„Erst zahlen und dann verbieten. Entscheide dich mal.“ {name} steckt das Geld ein und geht ohne Gruß.`, { haltung: "stur" });
re("h3a", "hitzkopf", 3, `„Ich hole uns den Sieg, und du lässt mich die Rechnung zahlen?“ Die Tür knallt so laut, dass draußen jemand flucht.`, { erg: "s", wirk: "g" });
re("h3b", "hitzkopf", 3, `„Ich halte für euch den Kopf hin, und du drehst mir den Rücken zu. Das merke ich mir.“`);
re("h3c", "hitzkopf", 3, `{name} tritt gegen den Stuhl und stellt ihn dann wieder hin. „Gut. Mein Geld, mein Fehler. Sauer bin ich trotzdem.“`, { haltung: "einsichtig" });
re("h4a", "hitzkopf", 4, `{name} ballt die Fäuste und sagt lange nichts. „Ist angekommen. Aber erwarte nicht, dass ich mich dafür bedanke.“`, { haltung: NS });
re("h4b", "hitzkopf", 4, `„Mich bestrafen? Weil ich was tue und die anderen nicht?“ {name} lacht kurz und böse. „Dann mach. Ich weiß, was ich getan habe.“`, { haltung: "stur" });
re("r1a", "rechner", 1, `„Gut. Dann weiß ich, woran ich bin.“ {name} steckt das Geld ein und macht sich im Gehen eine Notiz.`);
re("r1b", "rechner", 1, `{name} erlaubt sich ein kurzes Lächeln. „Eine vernünftige Entscheidung. Ich halte weiter die Ohren offen.“`);
re("r2a", "rechner", 2, `„Verstanden. Ich hätte es anders entschieden, aber das ist deine Aufgabe.“ {name} gibt dir die Hand und geht.`, { haltung: NS });
re("r2b", "rechner", 2, `{name} zieht eine Augenbraue hoch. „Du bezahlst es und willst es trotzdem nie wieder sehen. Das passt nicht zusammen, aber bitte.“`, { haltung: "stur" });
re("r3a", "rechner", 3, `„Dann habe ich heute etwas über dich gelernt, und billig war es nicht.“ {name} steht auf, rückt den Stuhl gerade und geht.`, { nichtLetzte: [3, 4] });
re("r3b", "rechner", 3, `„Du nimmst den Sieg und lässt mir die Kosten. Das merke ich mir genauer, als dir lieb ist.“`, { erg: "s" });
re("r3c", "rechner", 3, `„Ich kann es nachvollziehen“, sagt {name}, und es klingt sehr höflich und sehr kalt. „Freuen kann ich mich darüber nicht.“`, { haltung: "einsichtig" });
re("r4a", "rechner", 4, `„Ich habe mit vielem gerechnet, damit nicht.“ {name} braucht einen Moment. „Gut. Die Grenze ist deutlich.“`, { haltung: NS, nichtLetzte: [4] });
re("r4b", "rechner", 4, `„Eine Strafe ändert nichts daran, dass ich recht hatte.“ {name} sieht dich lange an. „Sie ändert nur, was ich dir in Zukunft erzähle.“`, { haltung: "stur" });
re("s1a", "soeldner", 1, `{name} zählt nach, nickt und steckt das Geld weg. „Mit dir kann man arbeiten.“`);
re("s1b", "soeldner", 1, `„So mag ich das. Wenn wieder was anliegt, kümmere ich mich.“ {name} pfeift auf dem Weg nach draußen.`);
re("s2a", "soeldner", 2, `„Dein Geld, deine Regeln.“ {name} streicht den Betrag ein und wirkt ein wenig enttäuscht. „Dann eben sauber.“`, { haltung: NS });
re("s2b", "soeldner", 2, `„Verbieten kannst du viel.“ {name} nimmt das Geld trotzdem. „Solange du dabei zahlst, höre ich es mir gern an.“`, { haltung: "stur" });
re("s3a", "soeldner", 3, `„Dann weiß ich jetzt, was mein Einsatz hier wert ist.“ {name} steht auf. „Nichts.“`, { nichtLetzte: [3, 4] });
re("s3b", "soeldner", 3, `„Den Sieg nimmst du mit, die Rechnung lässt du mir.“ Zum Abschied bekommst du von {name} nicht einmal ein Nicken.`, { erg: "s" });
re("s3c", "soeldner", 3, `„Eigenes Risiko also. Dagegen kann ich nicht mal was sagen.“ Geflucht wird trotzdem, den ganzen Gang hinunter.`, { haltung: "einsichtig" });
re("s4a", "soeldner", 4, `{name} rechnet im Kopf kurz mit und verzieht das Gesicht. „Teurer Tag. Gut, bei dir lohnt sich das nicht. Ich lasse es.“`, { haltung: NS });
re("s4b", "soeldner", 4, `„Eine Strafe. Dafür.“ {name} schüttelt den Kopf. „Andere würden sich für so jemanden bedanken. Vielleicht frage ich mal herum.“`, { haltung: "stur" });
re("t1a", "treuer", 1, `„Danke. Ehrlich, danke.“ {name} atmet auf. „Für den Klub mache ich das jederzeit wieder.“`);
re("t1b", "treuer", 1, `„Und ich dachte, du wirfst mich hinaus.“ {name} strahlt vor Erleichterung. „Danke, dass du das so siehst.“`, { nichtLetzte: [1] });
re("t2a", "treuer", 2, `{name} nimmt das Geld und schluckt. „Du hast recht. Ich verspreche es dir.“`, { haltung: NS });
re("t2b", "treuer", 2, `„Ich habe dich gehört, und danke für das Geld. Aber wenn der Klub in Not ist, kann ich dir nichts versprechen.“`, { haltung: "stur" });
re("t3a", "treuer", 3, `„Ich habe das für euch getan.“ {name} sagt es zweimal, beim zweiten Mal lauter. „Und du lässt mich damit allein.“`);
re("t3b", "treuer", 3, `„Deswegen haben wir gewonnen. Und bezahlen soll es nur einer.“ So bitter klingt {name} selten.`, { erg: "s", wirk: "g" });
re("t3c", "treuer", 3, `„Dann ist das wohl mein Lehrgeld.“ {name} versucht zu lächeln, und es gelingt nicht.`, { haltung: "einsichtig" });
re("t4a", "treuer", 4, `{name} braucht lange für eine Antwort. „Ich habe gedacht, du stehst hinter mir“, heißt es schließlich. „Es kommt nicht wieder vor.“`, { haltung: NS, nichtLetzte: [3, 4] });
re("t4b", "treuer", 4, `„Bestraf mich ruhig. Ich weiß, für wen ich es getan habe, und das redest du mir nicht aus.“ {name} geht, ohne die Tür zu schließen.`, { haltung: "stur" });
re("l1a", "stiller", 1, `{name} schaut dich an, als wäre das Lob mehr wert als das Geld.`);
re("l1b", "stiller", 1, `„Wirklich?“ {name} bleibt noch kurz stehen. „Gut. Dann weiß ich das jetzt.“`, { nichtLetzte: [1] });
re("l2a", "stiller", 2, `{name} nickt. „Nicht noch mal. Ist gut.“ Das Geld verschwindet ungezählt in der Tasche.`, { haltung: NS });
re("l2b", "stiller", 2, `{name} nimmt das Geld und sagt nichts zu dem Verbot. Das Schweigen ist lang genug, dass es dir auffällt.`, { haltung: "stur" });
re("l3a", "stiller", 3, `{name} nickt langsam. „Ich hab’s für uns gemacht“, kommt dann noch, schon vom Gang her.`);
re("l3b", "stiller", 3, `„Aber wir haben doch gewonnen.“ {name} wartet noch einen Moment, ob von dir etwas kommt. Dann ist der Platz leer.`, { erg: "s" });
re("l3c", "stiller", 3, `„Hab ich mir gedacht.“ Mehr sagt {name} nicht, und das Schweigen danach ist unangenehmer als jeder Streit.`, { haltung: "einsichtig" });
re("l4a", "stiller", 4, `„Eine Strafe.“ {name} spricht das Wort aus, als wäre es neu. Dann fällt die Tür leise zu.`, { haltung: NS, nichtLetzte: [4] });
re("l4b", "stiller", 4, `„Dann sag ich dir beim nächsten Mal eben nichts mehr.“ {name} sagt es ganz ruhig.`, { haltung: "stur" });
re("x1a", "star", 1, `„Na also. Geschmack hast du.“ {name} nimmt das Lob entgegen wie einen Pokal und das Geld nebenbei.`);
re("x1b", "star", 1, `{name} verbeugt sich leicht. „Endlich jemand, der weiß, was er an mir hat.“`, { nichtLetzte: [1] });
re("x2a", "star", 2, `„Verboten, soso.“ {name} schmollt einen Moment und steckt das Geld ein. „Gut. Dir zuliebe spiele ich eben anständig.“`, { haltung: NS });
re("x2b", "star", 2, `„Du zahlst und verbietest es im selben Satz. Merk dir wenigstens, wer hier etwas für den Klub gewagt hat.“ {name} nimmt das Geld und verspricht nichts.`, { haltung: "stur" });
re("x3a", "star", 3, `„Ohne mich hättest du diesen Sieg nicht, und du feilschst mit mir um Kleingeld.“ {name} geht hocherhobenen Hauptes und knallt mit der Tür.`, { erg: "s", wirk: "g" });
re("x3b", "star", 3, `„Das wird dir noch leidtun.“ {name} sagt es ganz leise, und leise ist hier kein gutes Zeichen.`);
re("x3c", "star", 3, `{name} will etwas sagen und winkt dann ab. „Behalt dein Geld. Ich werde es überleben, auch wenn ich es dir übel nehme.“`, { haltung: "einsichtig" });
re("x4a", "star", 4, `„Vor den anderen sagst du das aber nicht.“ Auf einmal klingt {name} unsicher. „Ich habe verstanden. Ich lasse es.“`, { haltung: NS });
re("x4b", "star", 4, `„Du bestrafst mich. Und morgen weiß es die ganze Kabine.“ {name} sagt es sehr leise und ist den Rest des Abends für niemanden zu sprechen.`, { haltung: "stur" });
re("a1a", "alle", 1, `Damit hat {name} offenbar nicht gerechnet. Das Geld ist schnell verstaut, das Lob wirkt länger nach.`, { fall: "erst", moral: ["mittel", "schlecht"] });
re("a1b", "alle", 1, `Diesmal wirkt {name} kaum noch überrascht. Das Geld verschwindet, und auf das Lob folgt ein zufriedenes Nicken.`, { letzte: [1] });
re("a1c", "alle", 1, `„Dann bleibt es also dabei.“ {name} steckt das Geld ein, als wäre das längst vereinbart gewesen.`, { letzte: [1], haltung: STOLZ });
re("a2a", "alle", 2, `Das Geld ist schnell eingesteckt, das Verbot braucht etwas länger. „In Ordnung“, sagt {name} schließlich.`, { haltung: NS });
re("a2b", "alle", 2, `„Ein bisschen freuen hättest du dich können.“ {name} nimmt das Geld und nickt dann doch. „Ich lasse es bleiben.“`, { haltung: NS });
re("a2c", "alle", 2, `„Und wenn es das nächste Mal wieder eng wird?“ Auf eine Antwort wartet {name} nicht, das Geld ist schon weg.`, { haltung: "stur" });
re("a2d", "alle", 2, `{name} nimmt das Geld und hört beim Rest nur noch halb zu.`, { haltung: "stur" });
re("a3a", "alle", 3, `„Frag dich mal, wo wir heute ohne mich stünden.“ {name} wartet nicht ab, ob du es tust.`, { wirk: "g", erg: "s", haltung: STOLZ });
re("a3b", "alle", 3, `„Ich wollte uns wenigstens eine Chance verschaffen. Und dir fällt dazu nur ein Nein ein.“ {name} geht, bevor du noch etwas sagen kannst.`, { erg: "n" });
re("a3c", "alle", 3, `„Schon klar. Hätte es geklappt, würdest du anders reden.“ {name} geht und lässt die Tür offen stehen.`, { wirk: ["v", "a"] });
re("a3d", "alle", 3, `„Wieder nichts.“ {name} sieht an dir vorbei. „Dann hätte ich mir den Weg zu dir sparen können.“`, { letzte: [3, 4] });
re("a4a", "alle", 4, `„Du meinst das ernst.“ {name} sieht dich an und wartet, ob du es zurücknimmst. „Gut. Dann war es das letzte Mal.“`, { haltung: NS });
re("a4b", "alle", 4, `{name} steht auf und bleibt noch einmal stehen. „Das vergesse ich dir nicht. Aber ich mache es auch nicht wieder.“`, { haltung: NS });
re("a4c", "alle", 4, `„Bestrafen kannst du mich. Überzeugt hast du mich nicht.“ {name} ist aus der Tür, bevor du etwas erwidern kannst.`, { haltung: "stur" });
re("a4d", "alle", 4, `{name} hört sich die Strafe an, ohne eine Miene zu verziehen. „Sonst noch was?“`, { haltung: "stur" });
re("a2e", "alle", 2, `{name} wiegt das Geld kurz in der Hand. „Gut. Es bleibt bei diesem einen Mal.“`, { haltung: NS, nichtLetzte: [2] });
re("a2f", "alle", 2, `„Ich hab’s gehört.“ {name} bleibt noch stehen, als käme da mehr, und geht dann.`, { haltung: NS });
re("a4e", "alle", 4, `Eine Weile ist es still. Dann sagt {name}: „In Ordnung. Ich habe es mir selbst eingebrockt.“`, { haltung: ["einsichtig"] });
re("a4f", "alle", 4, `„So ist das also.“ {name} nickt knapp, ohne dich anzusehen. „Dann weiß ich, wo die Grenze ist.“`, { haltung: "normal" });
re("a4g", "alle", 4, `{name} lässt dich ausreden. „Bist du fertig?“ Die Antwort wird nicht abgewartet.`, { haltung: "stur" });
re("a3e", "alle", 3, `„Nicht einmal verloren haben wir, und trotzdem bleibe ich auf den Kosten sitzen.“ {name} steht auf und geht.`, { erg: "u" });
re("a3f", "alle", 3, `{name} hört das Nein, schweigt eine Weile und fragt dann: „Und wenn wir ohne das Geld verloren hätten?“`, { erg: "u", wirk: "g" });
export const BESTECHUNG_REAKTIONEN: readonly BestechungsReaktion[] = Rk;

/* ================= SCHIRIS (lib/resolve/schiri-kern.ts) mit Faellen, Kurzname, Geschlecht ================= */
const S = (nom: string, akk: string, dat: string, kurz: string, g: "m" | "f" | "n", blind = false): BestechungsSchiriName => ({ nom, akk, dat, kurz, g, blind });
export const BESTECHUNG_SCHIRIS: Record<string, BestechungsSchiriName> = {
  grimmald: S("Grimmald der Strenge", "Grimmald den Strengen", "Grimmald dem Strengen", "Grimmald", "m"),
  rostig: S("Hauptmann Rostig", "Hauptmann Rostig", "Hauptmann Rostig", "Rostig", "m"),
  berta: S("Blinde Berta", "die Blinde Berta", "der Blinden Berta", "Berta", "f", true),
  lemmer: S("Gevatter Lemmer", "Gevatter Lemmer", "Gevatter Lemmer", "Lemmer", "m"),
  ottokar: S("Schmierfink Ottokar", "Schmierfink Ottokar", "Schmierfink Ottokar", "Ottokar", "m"),
  rubel: S("Madame Rubel", "Madame Rubel", "Madame Rubel", "Madame Rubel", "f"),
  halm: S("Pfeifen-Halm", "Pfeifen-Halm", "Pfeifen-Halm", "Halm", "m"),
  okto: S("Okto Binde", "Okto Binde", "Okto Binde", "Okto Binde", "m", true),
  brando: S("Brando Bizeps", "Brando Bizeps", "Brando Bizeps", "Brando", "m"),
};
BESTECHUNG_SCHIRIS.berta!.nom = "die Blinde Berta";
const FUERWORT = { m: { sEr: "er", sIhn: "ihn", sIhm: "ihm" }, f: { sEr: "sie", sIhn: "sie", sIhm: "ihr" }, n: { sEr: "es", sIhn: "es", sIhm: "ihm" } };
