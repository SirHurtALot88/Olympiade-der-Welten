/**
 * WAS ER AM TISCH SAGT (28.12., Schritt 6b). Rein und klein: je Vertrags-Charakter eine eigene Art zu reden, dazu der Grund in der Ich-Form.
 * Die Gruende selbst kommen aus der Verlaengerung (Zwei Ja, Aufschlaege); hier wird nichts gerechnet und nichts erfunden. Keine Zahl ausser
 * seinem Gehalt, nie eine Schwelle, nie Karrierejahre, nie Potenzial.
 */
import type { SpielerTischAntwort } from "@/lib/contracts/spieler-tisch-kern";
import type { VertragsCharakter } from "@/lib/persoenlichkeit/vertrags-charakter";

export const tischGeld = (x: number) => `${x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} C`;

/** Gruende der Spielerseite (Zwei Ja, `lib/wechsel/zwei-ja.ts`) in seinen Worten. Waechter: `tests/spieler-tisch-ansicht.test.ts`. */
export const GRUND_IN_ICH_FORM: Record<string, string> = {
  "Das Gehalt stimmt.": "Beim Geld passt es.",
  "Das Gehalt liegt unter seinem Marktpreis.": "Woanders bekomme ich mehr.",
  "Er spielt hier regelmäßig.": "Ich spiele hier regelmäßig.",
  "Er sitzt hier zu oft draußen.": "Ich sitze mir hier zu oft den Hintern platt.",
  "Er will etwas Neues sehen.": "Ich will noch etwas anderes sehen.",
  "Er ist schon lange hier und will weiter.": "Ich bin schon lange hier. Zu lange vielleicht.",
  "Er fühlt sich wohl.": "Ich fühle mich hier wohl.",
  "Er ist unzufrieden.": "Mir geht es hier gerade nicht gut.",
  "Der Manager hält Wort.": "Du hältst, was du sagst.",
  "Der Manager hat Versprechen gebrochen.": "Du hast mir schon mal etwas versprochen und nicht gehalten.",
  "Der Klub hat Ansehen und spielt oben mit.": "Hier spielt man oben mit.",
  "Der Klub ist kleiner als sein Anspruch.": "Ich will höher hinaus, als dieser Klub gerade spielt.",
  "So ein kleiner Klub ist weit unter seinem Niveau.": "Seien wir ehrlich, dieser Klub ist zu klein für mich.",
  "Er hängt an diesem Klub.": "Ich hänge an diesem Klub.",
  "In der Kabine sitzen seine Freunde.": "In der Kabine sitzen meine Leute.",
  "Mit Leuten in der Kabine kommt er nicht aus.": "Mit ein paar Leuten in der Kabine komme ich nicht klar.",
  "Er will noch einmal für seinen Klub auflaufen.": "Das ist mein Klub.",
  "Das Trainingszentrum bringt ihn nicht weiter.": "Euer Trainingszentrum bringt mich nicht weiter.",
  "Dort kann er sich besser entwickeln.": "Ich komme hier voran.",
};

export function grundInIchForm(satz: string): string | null {
  const ohneLiga = satz.replace(" in der 2. Liga", "");
  const fest = GRUND_IN_ICH_FORM[ohneLiga];
  if (fest) return fest;
  if (satz.startsWith("Hier zieht ")) return "Hier zieht gerade einer an mir vorbei. Das will ich nicht sehen.";
  if (satz.includes("bekommt mehr als er")) return "Einer, der schwächer ist als ich, verdient mehr.";
  return null;
}

/** Aufschläge auf die Forderung (`forderung-aufschlag.ts`), in seinen Worten. */
export const AUFSCHLAG_IN_ICH_FORM: Record<string, string> = {
  ego: "Ich stehe im Rampenlicht, und das soll man auf dem Gehaltszettel sehen.",
  potenzial: "Da kommt noch einiges von mir.",
  interessenten: "Andere Vereine rufen auch an.",
  leistung: "Ich habe geliefert.",
  marketing: "Ich habe für euch geworben. Davon will ich etwas haben.",
};

type Ton = {
  eroeffnung: (v: string) => string;
  gegen: ((v: string) => string)[];
  zuWenig: ((v: string) => string)[];
  zuKurz: (v: string) => string;
  zusage: (v: string) => string;
  nein: string;
  geduld: string;
};

const TOENE: Record<VertragsCharakter, Ton> = {
  treu: {
    eroeffnung: (v) => `Ich bin gern hier. ${v} je Saison, und wir müssen nicht lange reden.`,
    gegen: [(v) => `Komm mir noch ein Stück entgegen. Bei ${v} unterschreibe ich.`, (v) => `Fast. ${v}, dann bin ich dabei.`],
    zuWenig: [(v) => `Das hatte ich nicht von euch erwartet. ${v} sollten es schon sein.`, (v) => `So wenig bin ich euch wert? Unter ${v} geht das nicht.`],
    zuKurz: () => "So kurz? Ich will wissen, wo ich in ein paar Saisons stehe. Gib mir mehr Saisons.",
    zusage: (v) => `${v}, abgemacht. Schön, dass ich bleibe.`,
    nein: "Es tut mir leid. Diesmal bleibe ich nicht.",
    geduld: "Lass gut sein. So möchte ich nicht weiterreden.",
  },
  soeldner: {
    eroeffnung: (v) => `Ganz einfach: ${v} je Saison. Alles darunter ist Gerede.`,
    gegen: [(v) => `Netter Versuch. ${v} stehen im Raum.`, (v) => `Leg drauf. ${v}, sonst schaue ich mich um.`],
    zuWenig: [(v) => `Hast du dich verzählt? ${v}, nicht weniger.`, (v) => `Für das Geld stehe ich nicht einmal auf. Ich koste ${v}.`],
    zuKurz: () => "So kurz mache ich das nicht. Mehr Saisons oder nichts.",
    zusage: (v) => `${v}. Jetzt reden wir dieselbe Sprache. Her mit dem Stift.`,
    nein: "Spar dir das Geld. Ich gehe.",
    geduld: "Genug gefeilscht. Heute nicht mehr.",
  },
  titeljaeger: {
    eroeffnung: (v) => `Ich will oben stehen. Und ich will ${v} je Saison, damit ich sehe, dass ihr das auch wollt.`,
    gegen: [(v) => `Wer Titel will, zahlt dafür. ${v}.`, (v) => `Zeig mir, dass du es ernst meinst. ${v}.`],
    zuWenig: [(v) => `So baut man keine Meistermannschaft. ${v}.`, (v) => `Mit dem Angebot spielt ihr um nichts. Ich will ${v}.`],
    zuKurz: () => "Ein Titel braucht Zeit. Ich will länger unterschreiben als das.",
    zusage: (v) => `${v}, ich bin dabei. Jetzt holen wir das Ding.`,
    nein: "Ich will gewinnen, und das sehe ich hier nicht.",
    geduld: "Ich habe Training. Wir sind fertig für heute.",
  },
  weltenbummler: {
    eroeffnung: (v) => `Draußen ist viel los. Wenn ich bleibe, dann für ${v} je Saison.`,
    gegen: [(v) => `Mein Koffer steht halb gepackt. ${v} packen ihn wieder aus.`, (v) => `Für ${v} bleibe ich noch eine Runde.`],
    zuWenig: [(v) => `Dafür lasse ich keine neue Stadt sausen. ${v}.`, (v) => `Nein, nein. Unter ${v} buche ich lieber den Flug.`],
    zuKurz: () => "So eine kurze Sache lohnt das Auspacken nicht. Ein paar Saisons mehr.",
    zusage: (v) => `Na gut, ${v}. Die Welt läuft mir nicht weg.`,
    nein: "Ich will weiter. Nimm es nicht persönlich.",
    geduld: "Das wird mir zu eng hier. Wir reden später.",
  },
  profi: {
    eroeffnung: (v) => `Ich habe mir das angeschaut. ${v} je Saison halte ich für fair.`,
    gegen: [(v) => `Das ist noch nicht ganz fair. ${v}.`, (v) => `Wir sind nah dran. Mit ${v} unterschreibe ich.`],
    zuWenig: [(v) => `Das liegt weit daneben. Mein Preis ist ${v}.`, (v) => `Darüber brauchen wir nicht zu reden. ${v}.`],
    zuKurz: () => "Die Laufzeit ist mir zu kurz. Ich brauche mehr Planungssicherheit.",
    zusage: (v) => `${v}, das ist fair. Ich unterschreibe.`,
    nein: "Ich habe lange überlegt. Ich verlängere nicht.",
    geduld: "So kommen wir heute nicht zusammen.",
  },
};

/** Der Grund spricht gegen den Klub; er wird angehaengt, ohne dem Satz davor zu widersprechen. */
const WENDUNGEN = ["Eins muss ich dazu sagen:", "Und ehrlich gesagt:", "Dazu kommt:", "Damit du es weißt:"];

/**
 * `nr` zaehlt die Saetze EINES Gespraechs (0 = Eroeffnung, dann die Runden): keine Wendung faellt darin zweimal, sind alle
 * gesagt, schweigt er zum Grund. Der Charakter verschiebt nur den Anfang, damit nicht jeder gleich klingt.
 */
const eins = (charakter: VertragsCharakter, grund: string | null, nr: number) =>
  grund && nr < WENDUNGEN.length ? `${WENDUNGEN[(Object.keys(TOENE).indexOf(charakter) + nr) % WENDUNGEN.length]} ${grund}` : null;

export function eroeffnungsSatz(charakter: VertragsCharakter, verlangt: number, grund: string | null): string {
  const v = tischGeld(verlangt);
  // „Gern hier“ und ein Grund dagegen gehoeren mit „aber“ in einen Satz. Alle Gruende beginnen mit einem kleinschreibbaren Wort.
  if (charakter === "treu" && grund) return `Ich bin gern hier, aber ${grund[0]!.toLowerCase()}${grund.slice(1)} Bei ${v} je Saison bleibe ich trotzdem.`;
  return [TOENE[charakter].eroeffnung(v), eins(charakter, grund, 0)].filter(Boolean).join(" ");
}

/** Seine Antwort auf eine Runde. `runde` waehlt nur zwischen zwei Formulierungen. */
export function antwortSatz(e: { charakter: VertragsCharakter; antwort: SpielerTischAntwort; verlangt: number; neinGrund?: "will_nicht" | "geduld" | null; grund: string | null; runde: number }): string {
  const t = TOENE[e.charakter];
  const v = tischGeld(e.verlangt);
  if (e.antwort === "zusage") return t.zusage(v);
  if (e.antwort === "nein") return e.neinGrund === "geduld" ? t.geduld : [t.nein, e.grund].filter(Boolean).join(" ");
  if (e.antwort === "zu_kurz") return t.zuKurz(v);
  const liste = e.antwort === "zu_wenig" ? t.zuWenig : t.gegen;
  return [liste[e.runde % liste.length]!(v), eins(e.charakter, e.grund, e.runde)].filter(Boolean).join(" ");
}

/** Die Saetze am Tisch sind in „er“ geschrieben; fuer Spielerinnen und Wesen werden nur die Fuerwoerter getauscht (Chris, 07.12.). */
export function inGeschlecht(satz: string, key: "m" | "f" | "n"): string {
  if (key === "m") return satz;
  const wort: Record<string, string> =
    key === "f"
      ? { er: "sie", ihn: "sie", ihm: "ihr", sein: "ihr", seine: "ihre", seinen: "ihren", seinem: "ihrem", seiner: "ihrer", seines: "ihres" }
      : { er: "es", ihn: "es" };
  return satz.replace(/(?<![\p{L}])(er|ihn|ihm|sein|seine|seinen|seinem|seiner|seines)(?![\p{L}])/giu, (treffer) => {
    const neu = wort[treffer.toLowerCase()];
    if (!neu) return treffer;
    return treffer[0] === treffer[0]!.toUpperCase() ? neu[0]!.toUpperCase() + neu.slice(1) : neu;
  });
}
