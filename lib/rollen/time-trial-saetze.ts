/**
 * Der Satz auf der Fahrerkarte: erst der TYP (aus vorhandenen Charakterwerten, unabhaengig von der Rolle), dann wie es mit der gewaehlten Rolle zusammengeht.
 * Trocken, ohne Pronomen, nichts versprechen, was die Rechnung nicht macht. Je Fahrer und Rolle fest (Hash), nie gewuerfelt.
 */
import { zfEgo, zfHelferZuSchwach, zfFolgtChance, zfUngeduld, type ZfFahrer } from "@/lib/rollen/time-trial";

const TYP: Record<string, readonly string[]> = {
  ego: ["Einzelgänger: Gefahren wird für den eigenen Namen.", "Teamwagen und Funk sind nur Dekoration.", "Ein Sieg zählt nur, wenn niemand sonst drauf steht."],
  ungeduld: ["Lächelt erst, wenn die anderen keuchen.", "Warten ist etwas für Leute mit mehr Nerven.", "Der Antritt kommt meist vor dem Gedanken."],
  team: ["Nimmt den Wind persönlich, damit andere Ruhe haben.", "Fragt zuerst, wer Wasser braucht.", "Freut sich über fremde Siege, ehrlich."],
  wort: ["Redet im Feld, als wäre die Etappe schon gewonnen.", "Hat für jede Kurve eine Meinung.", "Gibt Kommandos, auch ungefragt."],
  ruhig: ["Fährt, als gäbe es keine Uhr.", "Große Worte kommen hier nicht vor.", "Macht die Arbeit und geht duschen."],
};

const ROLLE: Record<string, readonly string[]> = {
  kapitaen: ["Als Kapitän: sparen hinter den Helfern, dann ein Angriff.", "Als Kapitän: andere schwitzen, der Angriff bleibt Chefsache."],
  kapitaenAllein: ["Als Kapitän ohne Helfer: Wind im Gesicht, Angriff trotzdem.", "Als Kapitän ohne Helfer: alles selbst, auch der Wind."],
  helfer: ["Fährt vor {ziel} im Wind, solange die Puste reicht.", "Heute Windschutz für {ziel}."],
  bergfahrer: ["Als Bergfahrer: im Flachen Pause, am Anstieg Vollgas.", "Als Bergfahrer: die Rechnung kommt am Anstieg."],
  ausreisser: ["Als Ausreißer: früh weg und nicht umschauen.", "Als Ausreißer: allein vorn, genau richtig."],
  sprinter: ["Als Sprinter: Windschatten bis kurz vor Schluss, dann vorbei.", "Als Sprinter: lange brav, am Ende frech."],
  spezialist: ["Als Spezialist: Angriff, sobald der Boden schlecht wird.", "Als Spezialist: schlechte Wege, gute Laune."],
  frei: ["Freie Fahrt heißt: nach Laune.", "Ohne Auftrag, mit eigenem Plan."],
};

const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const waehle = (liste: readonly string[], schluessel: string) => liste[hash(schluessel) % liste.length]!;

export function zfTyp(f: ZfFahrer): keyof typeof TYP {
  if (zfEgo(f) && f.teamgeist < 40) return "ego";
  if (zfUngeduld(f)) return "ungeduld";
  if (f.teamgeist >= 70) return "team";
  if ((f.wesen?.fue ?? 0) >= 70 || (f.wesen?.ram ?? 0) >= 70) return "wort";
  return "ruhig";
}

/** `text`: Typ plus Rolle (hoechstens zwei Saetze). `rot`: kurzer Haken, sonst `null`. */
export function zfSatz(f: ZfFahrer, rolle: string, ziel: ZfFahrer | undefined, hatHelfer: boolean, keinerKann = false): { text: string; rot: string | null } {
  const schluessel = rolle === "kapitaen" && !hatHelfer ? "kapitaenAllein" : rolle;
  const typ = waehle(TYP[zfTyp(f)]!, f.id);
  const tut = waehle(ROLLE[schluessel] ?? ROLLE.frei!, `${f.id}:${schluessel}`).replace("{ziel}", ziel?.name ?? "den Kapitän");
  let rot: string | null = null;
  if (rolle === "kapitaen" && !hatHelfer && keinerKann) rot = "Kein Helfer hält mit.";
  else if (rolle === "kapitaen" && zfUngeduld(f)) rot = "Fährt den Helfern gern davon.";
  else if (rolle === "helfer") rot = zfHelferZuSchwach(f, ziel) ? `Zu langsam für ${ziel!.name}.` : zfFolgtChance(f.teamgeist, f.profi) < 0.4 ? "Hört aber selten." : "Kostet Puste und Plätze.";
  return { text: `${typ} ${tut}`, rot };
}
