/**
 * Sprüche zur Herausforderung (kurz, trocken): je Anlass ein paar für die Ruhigen und die Wilden, eigene für David gegen
 * Goliath. `{n}` = Name des Geforderten; Namen bleiben ungebeugt, darum nur in Satzstellungen ohne Artikel.
 */
import type { HerausforderungAnlass } from "@/lib/data/olyDataTypes";

type Paar = { normal: readonly string[]; wild: readonly string[] };

const SPRUECHE: Record<HerausforderungAnlass, Paar> = {
  fehde: {
    normal: ["{n} und ich haben noch was offen.", "Heute klären wir das, {n}.", "Mit {n} bin ich nicht fertig."],
    wild: ["{n} rupfe ich persönlich.", "{n}, such dir schon mal eine Ausrede.", "Auf {n} habe ich lange gewartet."],
  },
  revanche: {
    normal: ["Beim letzten Mal hatte {n} Glück.", "Ich will eine zweite Runde gegen {n}.", "Das bleibt so nicht stehen, {n}."],
    wild: ["{n}, das Rückspiel gehört mir.", "Einmal passiert mir das. Höchstens.", "Ich habe {n} nichts vergessen."],
  },
  alterklub: {
    normal: ["Mein alter Klub soll sehen, was er hat gehen lassen.", "Gegen die alten Kollegen. Also gegen {n}.", "Ich kenne {n}. Das hilft."],
    wild: ["Die haben mich gehen lassen. {n} zahlt dafür.", "Heimspiel in fremder Halle. {n}, pass auf.", "Ich zeige denen, wen sie weggeschickt haben."],
  },
  zeitung: {
    normal: ["Ich habe gelesen, was {n} gesagt hat.", "{n} redet viel für jemanden mit so wenig Punkten.", "Das will ich {n} ins Gesicht erklären."],
    wild: ["{n} frisst heute die eigene Schlagzeile.", "Große Worte, {n}. Jetzt liefern.", "Morgen steht was anderes in der Zeitung."],
  },
  derby: {
    normal: ["Derby. Ich nehme {n}.", "Gegen die verliert man nicht, schon gar nicht gegen {n}.", "Die Stadt will das sehen."],
    wild: ["Derby heißt: {n} geht leer aus.", "Ich hole mir {n}. Die Kurve guckt zu.", "Ein Derby ohne Opfer gibt es nicht, {n}."],
  },
  lauf: {
    normal: ["Läuft gerade. Da traue ich mich an {n}.", "Im Moment passt alles, {n}.", "Jetzt oder nie, {n}."],
    wild: ["Mich hält gerade keiner auf, auch nicht {n}.", "{n}, schlechter Zeitpunkt für dich.", "Ich bin heiß. {n} wird es merken."],
  },
  nachbarn: {
    normal: ["{n} steht in der Liste direkt bei mir.", "Nur einer von uns rückt vor, {n}.", "Die Bestenliste ist zu eng für zwei."],
    wild: ["Runter von meinem Platz, {n}.", "{n} steht mir im Weg.", "Neben mir ist in der Liste kein Platz."],
  },
  krise: {
    normal: ["So wie zuletzt geht es nicht weiter. {n}, los.", "Ich brauche wieder ein Erfolgserlebnis.", "Gegen {n} finde ich zurück."],
    wild: ["Schluss mit dem Gejammer. Gebt mir {n}.", "Alle reden über meine Form. {n} wird dran glauben.", "Ich bin nicht weg. Frag {n} nach dem Spiel."],
  },
};

const DAVID: readonly string[] = [
  "Ich will den Großen.",
  "{n} ist auch nur aus Fleisch. Vermutlich.",
  "Alle haben Angst vor {n}. Ich nicht.",
  "Wer oben stehen will, fängt oben an.",
  "{n}? Genau den nehme ich.",
  "Verlieren kann ich nichts, {n} schon.",
];

export function herausforderungSpruch(input: { anlass: HerausforderungAnlass; david: boolean; wild: boolean; name: string; wurf: number }): string {
  // David hat seine eigenen Sätze, jede zweite Geschichte erzählt trotzdem den Anlass.
  const liste = input.david && input.wurf % 2 === 0 ? DAVID : SPRUECHE[input.anlass][input.wild ? "wild" : "normal"];
  return liste[(input.wurf >>> 1) % liste.length]!.replaceAll("{n}", input.name);
}

export const ANLASS_WORT: Record<HerausforderungAnlass, string> = {
  fehde: "Alte Fehde",
  revanche: "Revanche",
  alterklub: "Alter Klub",
  zeitung: "Wort in der Zeitung",
  derby: "Derby",
  lauf: "Heißer Lauf",
  nachbarn: "Bestenliste",
  krise: "Formkrise",
};

export const ANLASS_ERKLAERUNG: Record<HerausforderungAnlass, string> = {
  fehde: "Die beiden können sich nicht leiden.",
  revanche: "Beim letzten Duell lag der andere vorn.",
  alterklub: "Es geht gegen den früheren Verein.",
  zeitung: "Der andere hat sich in der Zeitung geäußert.",
  derby: "Derby gegen den Rivalen.",
  lauf: "Zuletzt lief es glänzend.",
  nachbarn: "Die beiden stehen in der Bestenliste dicht beieinander.",
  krise: "Zuletzt lief wenig.",
};

/** Der Grund in Stichworten, sichtbar im Kasten. */
export const ANLASS_KURZ: Record<HerausforderungAnlass, string> = {
  fehde: "alte Feindschaft",
  revanche: "offene Rechnung",
  alterklub: "gegen den alten Verein",
  zeitung: "Ärger über die Zeitung",
  derby: "Derby",
  lauf: "glänzend in Form",
  nachbarn: "dicht an dicht in der Bestenliste",
  krise: "raus aus dem Formtief",
};
