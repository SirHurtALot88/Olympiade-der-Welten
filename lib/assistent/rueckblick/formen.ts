/**
 * WIE SIE ES SAGT (27.12.): die Stimme der Assistentin. Trocken und warm, mit Meinung, nie werbend. Je Punktart mindestens
 * sechs Formen mit verschiedenem Satzbau; innerhalb einer Erzählung kommt keine zweimal. PP stehen höchstens im Hinweis
 * beim Darüberfahren. Nur Text: welche Fakten erzählt werden, entscheidet `rueckblick.ts`.
 */
import type { RueckblickStueck } from "./typen";

type Stueck = RueckblickStueck;
export type Form<F> = (f: F) => Stueck[];

export function s(texte: TemplateStringsArray, ...werte: Array<Stueck | Stueck[] | number>): Stueck[] {
  const aus: Stueck[] = [];
  texte.forEach((t, i) => {
    if (t) aus.push(t);
    const w = werte[i];
    if (w === undefined || w === "") return;
    if (Array.isArray(w)) aus.push(...w);
    else aus.push(typeof w === "number" ? String(w) : w);
  });
  return aus;
}

export function hash(schluessel: string): number {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619);
  return h >>> 0;
}

const WOERTER = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
export const wort = (n: number) => WOERTER[n] ?? String(n);
export const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const und = (teile: Stueck[]): Stueck[] =>
  teile.flatMap((t, i) => (i === 0 ? [t] : i === teile.length - 1 ? [" und ", t] : [", ", t]));

/** „fast doppelt so viel wie gedacht“: das Verhältnis Leistung zu Erwartung in Worten. */
export function mehrAls(quote: number): string {
  if (quote >= 2.15) return "mehr als doppelt so viel wie gedacht";
  if (quote >= 1.8) return "fast doppelt so viel wie gedacht";
  if (quote >= 1.45) return "gut die Hälfte mehr als gedacht";
  if (quote >= 1.3) return "ein Drittel mehr als gedacht";
  return "spürbar mehr als gedacht";
}
export function wenigerAls(quote: number): string {
  if (quote <= 0.5) return "nicht einmal die Hälfte dessen, was drin war";
  if (quote <= 0.67) return "ein gutes Drittel weniger als gedacht";
  if (quote <= 0.76) return "ein Viertel weniger als gedacht";
  return "spürbar weniger als gedacht";
}

export type Person = {
  wer: Stueck;
  quote: number;
  platz: number;
  erwarteterPlatz: number;
  feld: number;
  /** Disziplin, in der die Person vorn mitmischt (mindestens zwei Einsätze im vorderen Viertel). */
  buehne: string | null;
  /** Bestes Einzelergebnis im vorderen Viertel, als Beleg ohne Bühne. */
  bestes: { platz: number; feld: number; disziplin: string } | null;
  /** Die Wendung „x mehr/weniger als gedacht“ darf je Erzählung nur einmal fallen. */
  quoteFrei: boolean;
  preis: string | null;
  kaderRang: number;
  kaderGroesse: number;
  ligaRang: number;
  anteil: number;
  mehrAlsZwei: [Stueck, Stueck] | null;
};

const rangWort = (rang: number) => (rang === 1 ? "die beste Kraft im Kader" : rang === 2 ? "die Nummer zwei im Kader" : rang === 3 ? "die Nummer drei im Kader" : `Nummer ${rang} im Kader`);
/** Plätze nur, wenn sie im vorderen Viertel liegen oder der Sprung sehr groß ist. */
const plaetzeBesser = (f: Person) => f.erwarteterPlatz - f.platz >= 10 && (f.platz <= f.feld / 4 || f.erwarteterPlatz - f.platz >= f.feld * 0.3);
const plaetzeSchlechter = (f: Person) => f.platz - f.erwarteterPlatz >= Math.max(10, f.feld * 0.15);
/** Womit man ein „besser“ belegt: Bühne, Plätze oder, einmal je Erzählung, das Verhältnis. */
const beleg = (f: Person): Stueck[] =>
  f.buehne
    ? [`vor allem im ${f.buehne} geht da richtig was`]
    : plaetzeBesser(f)
      ? [`im Schnitt Platz ${f.platz}, erwartet war ${f.erwarteterPlatz}`]
      : f.quoteFrei
        ? [`da kommt ${mehrAls(f.quote)}`]
        : ["und das passiert Woche für Woche"];

export const GLUECKSGRIFF: Form<Person>[] = [
  (f) => s`${f.wer} ist euer Glücksgriff: ${f.preis!} gekostet und heute ${rangWort(f.kaderRang)}, ${beleg(f)}.`,
  (f) => s`Den Preis darf man zweimal lesen: ${f.preis!} für ${f.wer}. Heute ${rangWort(f.kaderRang)}, ${beleg(f)}.`,
  (f) => s`Wer hat ${f.wer} für ${f.preis!} eigentlich durchgewinkt? Heute ${rangWort(f.kaderRang)}: ${beleg(f)}.`,
  (f) => s`Für ${f.preis!} habt ihr ${f.wer} bekommen und ${rangWort(f.kaderRang)} dazu. Das war kein Kauf, das war ein Fund.`,
  (f) => s`Bei ${f.wer} stimmt alles. Bezahlt ${f.preis!}, inzwischen ${rangWort(f.kaderRang)}, ${beleg(f)}.`,
  (f) => s`${f.preis!} waren für ${f.wer} geradezu unverschämt wenig: ${rangWort(f.kaderRang)}, ${beleg(f)}.`,
];

const bestes = (f: Person) => `Platz ${f.bestes!.platz} von ${f.bestes!.feld} im ${f.bestes!.disziplin}`;
/** Jede Form braucht einen Beleg: Bühne, Plätze oder das beste Ergebnis (ohne einen davon gibt es den Punkt nicht). */
const womit = (f: Person) => (plaetzeBesser(f) ? `im Schnitt Platz ${f.platz} statt ${f.erwarteterPlatz}` : `bestes Ergebnis ${bestes(f)}`);
export const hatBeleg = (f: Person) => f.buehne != null || f.bestes != null || plaetzeBesser(f);

export const BESSER: Form<Person>[] = [
  (f) => (f.buehne ? s`${f.wer} räumt vor allem im ${f.buehne} ab. Gern weiter so.` : s`${f.wer} liegt über Plan: ${womit(f)}.`),
  (f) => (f.buehne ? s`Im ${f.buehne} ist mit ${f.wer} inzwischen zu rechnen, das hatte ich nicht auf dem Zettel.` : s`Ich hatte ${f.wer} kleiner eingeschätzt, ${womit(f)}.`),
  (f) => (f.buehne ? s`Wenn ${f.buehne} ansteht, würde ich ${f.wer} zuerst aufstellen.` : s`Von ${f.wer} kommt mehr als eingeplant, ${womit(f)}.`),
  (f) => (f.buehne ? s`Und dann ist da ${f.wer}, ohne großes Aufsehen stark im ${f.buehne}.` : s`Und dann ist da ${f.wer}, ohne großes Aufsehen: ${womit(f)}.`),
  (f) => (f.buehne ? s`Das ${f.buehne} gehört neuerdings ${f.wer}.` : s`Damit war nicht zu rechnen bei ${f.wer}: ${womit(f)}.`),
  (f) => (f.buehne ? s`Ein Lob ist fällig: ${f.wer} liefert im ${f.buehne} ab.` : s`Ein Lob ist fällig für ${f.wer}: ${womit(f)}.`),
];

const zuwenig = (f: Person) => (f.quoteFrei ? wenigerAls(f.quote) : "deutlich unter dem, was drin ist");
export const SCHULDET: Form<Person>[] = [
  (f) => (plaetzeSchlechter(f) ? s`${f.wer} landet im Schnitt auf Platz ${f.platz}, eingeplant war eher Platz ${f.erwarteterPlatz}. Da muss mehr kommen.` : s`Bei ${f.wer} hakt es: ${zuwenig(f)}.`),
  (f) => (f.preis ? s`Für ${f.preis} hatte ich von ${f.wer} mehr erwartet.` : s`Von ${f.wer} hatte ich mehr erwartet, bisher ist das ${zuwenig(f)}.`),
  (f) => s`Ich sage es ungern, aber ${f.wer} steckt in einem Loch.`,
  (f) => (plaetzeSchlechter(f) ? s`Auf dem Papier Platz ${f.erwarteterPlatz}, in Wahrheit Platz ${f.platz}: ${f.wer} bleibt etwas schuldig.` : s`${f.wer} bleibt etwas schuldig.`),
  (f) => s`Ein ernstes Wort mit ${f.wer} wäre fällig.`,
  (f) => (f.kaderRang <= Math.ceil(f.kaderGroesse / 2) ? s`${f.wer} punktet noch ordentlich, könnte aber deutlich mehr.` : s`${f.wer} sucht noch die Form, und das seit Wochen.`),
];

const ORDNUNG = ["", "", "zweite", "dritte", "vierte", "fünfte", "sechste", "siebte", "achte", "neunte", "zehnte", "elfte", "zwölfte"];
const jederWievielte = (anteil: number) => `rund jeder ${ORDNUNG[Math.min(12, Math.max(2, Math.round(100 / Math.max(1, anteil))))]} Punkt von euch`;

export const TRAEGT: Form<Person>[] = [
  (f) => (f.ligaRang > 0 && f.ligaRang <= 10 ? s`${f.wer} trägt euch. In der ganzen Liga ${f.ligaRang === 1 ? "war niemand besser" : f.ligaRang === 2 ? "war nur eine Person besser" : `waren nur ${wort(f.ligaRang - 1)} besser`}.` : s`${f.wer} trägt euch: an diesem Namen hängt ${jederWievielte(f.anteil)}.`),
  (f) => s`Ohne ${f.wer} sähe das anders aus, denn ${jederWievielte(f.anteil)} hängt an diesem Namen.`,
  (f) => (f.mehrAlsZwei ? s`${f.wer} holt mehr als ${f.mehrAlsZwei[0]} und ${f.mehrAlsZwei[1]} zusammen.` : s`Vorneweg marschiert ${f.wer}: ${jederWievielte(f.anteil)} geht auf dieses Konto.`),
  (f) => (f.buehne ? s`Wenn es zählt, ist es meistens ${f.wer}, vor allem im ${f.buehne}.` : s`Wenn es zählt, ist es meistens ${f.wer}.`),
  (f) => s`Euer Motor heißt ${f.wer}. Gut, dass der läuft.`,
  (f) => s`An ${f.wer} führt bei euch nichts vorbei: ${jederWievielte(f.anteil)} hängt an diesem Namen.`,
];

export const BESTER_KAUF: Form<Person>[] = [
  (f) => s`Bester Einkauf: ${f.wer} für ${f.preis!}, heute ${rangWort(f.kaderRang)}.`,
  (f) => s`${f.preis!} für ${f.wer} haben sich gerechnet, inzwischen ${rangWort(f.kaderRang)}.`,
  (f) => s`Bei ${f.wer} habt ihr gut hingesehen: nur ${f.preis!} und jetzt ${rangWort(f.kaderRang)}.`,
  (f) => s`${gross(rangWort(f.kaderRang))} für ${f.preis!}: den Zuschlag für ${f.wer} würde ich sofort wieder geben.`,
  (f) => s`Manche Käufe erklären sich von selbst. ${f.wer}, ${f.preis!}, ${rangWort(f.kaderRang)}.`,
  (f) => s`${f.wer} war jeden Credit wert, und es waren nur ${f.preis!}.`,
];

export const TEUER_STILL: Form<Person>[] = [
  (f) => s`${f.wer} war euer teuerster Kauf (${f.preis!}) und ist im Kader nur Nummer ${f.kaderRang}. Das muss besser werden.`,
  (f) => s`${f.preis!} für ${f.wer}, und ${wort(f.kaderRang - 1)} im Kader sind besser. Autsch.`,
  (f) => s`Beim teuersten Einkauf wird es unangenehm: ${f.wer} steht intern auf Platz ${f.kaderRang}.`,
  (f) => s`Ich rechne noch, ob ${f.wer} die ${f.preis!} wert war. Nummer ${f.kaderRang} im Kader spricht nicht dafür.`,
  (f) => s`Viel Geld, wenig Lärm: ${f.wer} hat ${f.preis!} gekostet und läuft als Nummer ${f.kaderRang} mit.`,
  (f) => s`Von ${f.wer} habt ihr euch für ${f.preis!} wohl mehr versprochen als Nummer ${f.kaderRang} im Kader.`,
];

export const GLANZ: Form<{ wer: Stueck; platz: number; feld: number; disziplin: string; spieltag: number }>[] = [
  (f) => s`Mein Moment: ${f.wer} am Spieltag ${f.spieltag} im ${f.disziplin} auf Platz ${f.platz} von ${f.feld}. Das hatte niemand auf dem Zettel.`,
  (f) => s`Am Spieltag ${f.spieltag} hat ${f.wer} im ${f.disziplin} ein ganzes Feld vorgeführt, Platz ${f.platz} von ${f.feld}.`,
  (f) => s`${f.wer}, ${f.disziplin}, Platz ${f.platz} von ${f.feld}. Ich habe zweimal nachgesehen.`,
  (f) => s`Ausgerechnet ${f.wer} wurde im ${f.disziplin} ${f.platz}. von ${f.feld}. Schön, so etwas.`,
  (f) => s`Falls ihr es verpasst habt: ${f.wer} ist am Spieltag ${f.spieltag} im ${f.disziplin} auf Platz ${f.platz} gestürmt.`,
  (f) => s`Die größte Überraschung lieferte ${f.wer} mit Platz ${f.platz} von ${f.feld} im ${f.disziplin}.`,
];

export const AUSFALL: Form<{ wer: Stueck; mit: string; ohne: string; tage: number }>[] = [
  (f) => s`Ohne ${f.wer} ging wenig: ${f.ohne} Punkte je Spieltag statt ${f.mit}.`,
  (f) => s`Der Ausfall von ${f.wer} hat richtig wehgetan. Mit dabei ${f.mit} Punkte je Spieltag, ohne nur ${f.ohne}.`,
  (f) => s`Man hat gemerkt, wer fehlt: seit ${f.wer} draußen war, kamen ${f.ohne} statt ${f.mit} Punkte je Spieltag.`,
  (f) => s`${gross(wort(f.tage))} Spieltage ohne ${f.wer}, und der Schnitt sackte von ${f.mit} auf ${f.ohne} Punkte.`,
  (f) => s`Die Verletzung von ${f.wer} kam teuer: ${f.ohne} Punkte im Schnitt, sonst waren es ${f.mit}.`,
  (f) => s`Ich habe nachgezählt: mit ${f.wer} ${f.mit} Punkte je Spieltag, ohne ${f.ohne}. Gute Besserung nachträglich.`,
];

export type Spitze = { bis: number; neu: Stueck; rueckstand: string; spiel: Stueck[] | null };
/** Nur mit Ursache (`spiel`): dass die Spitze weg ist, sagt schon der Bogen. Klubnamen nie als Satzgegenstand. */
export const SPITZE_VERLOREN: Form<Spitze>[] = [
  (f) => s`Die Führung ging an dem Spieltag weg, an dem ${f.spiel!}. Bis Spieltag ${f.bis} war sie eure.`,
  (f) => s`Es kippte nach Spieltag ${f.bis}, an dem Tag, an dem ${f.spiel!}. Ganz oben steht seitdem: ${f.neu}.`,
  (f) => s`Der Tag, an dem ${f.spiel!}, hat euch die Führung gekostet. Vorn steht jetzt: ${f.neu}.`,
  (f) => s`Bitter im Rückblick: Ausgerechnet als ${f.spiel!}, habt ihr die Tabellenführung verloren.`,
  (f) => s`Kaum hattet ihr Pech, war die Spitze weg: an dem Tag, an dem ${f.spiel!}.`,
  (f) => s`Spieltag ${f.bis} war euer letzter ganz oben, danach kam der Tag, an dem ${f.spiel!}.`,
];

export const SPITZE_HAELT: Form<{ seit: number; vorsprung: string }>[] = [
  (f) => s`Seit Spieltag ${f.seit} kommt an euch keiner vorbei, ${f.vorsprung}.`,
  (f) => s`Ihr sitzt seit Spieltag ${f.seit} oben und macht keine Anstalten aufzustehen. ${gross(f.vorsprung)}.`,
  (f) => s`Die Tabellenführung gehört euch seit Spieltag ${f.seit}, ${f.vorsprung}.`,
  (f) => s`Oben seit Spieltag ${f.seit}, ${f.vorsprung}. Gemütlich ist das nicht.`,
  (f) => s`Wer euch einholen will, hat seit Spieltag ${f.seit} kein Glück. ${gross(f.vorsprung)}.`,
  (f) => s`Seit Spieltag ${f.seit} die Nummer eins, ${f.vorsprung}. Ich genieße das.`,
];

export type Sprung = { nr: number; von: number; auf: number; spiel: Stueck[] | null };
export const WENDE: Form<Sprung>[] = [
  (f) => s`Spieltag ${f.nr} war der Schalter: von Platz ${f.von} auf ${f.auf}${f.spiel ? s`, weil ${f.spiel}` : ""}.`,
  (f) => s`Ab Spieltag ${f.nr} lief es: von Platz ${f.von} auf ${f.auf}${f.spiel ? s`, als ${f.spiel}` : ""}.`,
  (f) => s`Wenn ich einen Tag aussuchen müsste, dann Spieltag ${f.nr} mit dem Satz von Platz ${f.von} auf ${f.auf}.`,
  (f) => s`Von ${f.von} auf ${f.auf} an einem einzigen Spieltag, dem ${f.nr}. Da habt ihr Ernst gemacht.`,
  (f) => s`Der Ruck kam am Spieltag ${f.nr}${f.spiel ? s`, als ${f.spiel}` : ""}.`,
  (f) => s`Spieltag ${f.nr} hat die Tabelle für euch umgeschrieben, Platz ${f.auf} statt ${f.von}.`,
];
export const ABSTURZ: Form<Sprung>[] = [
  (f) => s`Spieltag ${f.nr} hat wehgetan: von Platz ${f.von} auf ${f.auf}${f.spiel ? s`, weil ${f.spiel}` : ""}.`,
  (f) => s`Seit Spieltag ${f.nr} hängt es. An dem Tag ging es von ${f.von} auf ${f.auf} hinunter.`,
  (f) => s`Von ${f.von} auf ${f.auf} an einem Nachmittag. Den ${f.nr}. Spieltag streiche ich aus dem Kalender.`,
  (f) => s`Der Knick kam am Spieltag ${f.nr}${f.spiel ? s`, als ${f.spiel}` : ""}.`,
  (f) => s`Spieltag ${f.nr} hat euch auf Platz ${f.auf} durchgereicht. Vorher wart ihr ${f.von}.`,
  (f) => s`Ein Tag zum Vergessen war Spieltag ${f.nr}, Platz ${f.auf} statt ${f.von}.`,
];

export const SERIE: Form<{ n: number; von: number; bis: number }>[] = [
  (f) => s`${gross(wort(f.n))} Duelle am Stück ungeschlagen, von Spieltag ${f.von} bis ${f.bis}. Das war eine schöne Zeit.`,
  (f) => s`Zwischen Spieltag ${f.von} und ${f.bis} hat euch ${wort(f.n)} Duelle lang niemand geschlagen.`,
  (f) => s`Ihr hattet einen Lauf: ${wort(f.n)} Duelle ohne Niederlage.`,
  (f) => s`Von Spieltag ${f.von} an wollte ${wort(f.n)} Duelle lang keiner gegen euch gewinnen.`,
  (f) => s`${gross(wort(f.n))} Mal in Folge nicht verloren. So darf es wieder werden.`,
  (f) => s`Die beste Phase lag zwischen Spieltag ${f.von} und ${f.bis}, ${wort(f.n)} Duelle ohne Pleite.`,
];
export const DURST: Form<{ n: number; von: number; bis: number }>[] = [
  (f) => s`${gross(wort(f.n))} Duelle ohne Sieg, von Spieltag ${f.von} bis ${f.bis}. Darüber reden wir nicht gern.`,
  (f) => s`Zwischen Spieltag ${f.von} und ${f.bis} ging ${wort(f.n)} Duelle lang gar nichts.`,
  (f) => s`Es gab eine Durststrecke: ${wort(f.n)} Duelle am Stück ohne Sieg.`,
  (f) => s`Ab Spieltag ${f.von} habt ihr ${wort(f.n)} Duelle lang auf einen Sieg gewartet.`,
  (f) => s`${gross(wort(f.n))} Mal in Folge nicht gewonnen. Das zieht sich durch die Tabelle.`,
  (f) => s`Die zähe Phase lag zwischen Spieltag ${f.von} und ${f.bis}, ${wort(f.n)} Duelle ohne Sieg.`,
];

export type Derby = { gegner: Stueck; stand: string; spieltag: number; zusatz: Stueck[] };
export const DERBY_SIEG: Form<Derby>[] = [
  (f) => s`Das Derby gegen ${f.gegner} gehört euch, ${f.stand}. ${f.zusatz}`,
  (f) => s`Spieltag ${f.spieltag}, Derby gegen ${f.gegner}, ${f.stand} für euch. So geht das. ${f.zusatz}`,
  (f) => s`Derbysieg gegen ${f.gegner} mit ${f.stand}. Dafür steht man auf. ${f.zusatz}`,
  (f) => s`Am Spieltag ${f.spieltag} habt ihr ${f.gegner} im Derby ${f.stand} geschlagen. ${f.zusatz}`,
  (f) => s`${f.stand} im Derby gegen ${f.gegner}. Das darf man ruhig noch einmal erwähnen. ${f.zusatz}`,
  (f) => s`Gegen ${f.gegner}, wo es um mehr als Punkte geht, stand es am Ende ${f.stand} für euch. ${f.zusatz}`,
];
export const DERBY_PLEITE: Form<Derby>[] = [
  (f) => s`Das Derby gegen ${f.gegner} ging ${f.stand} verloren. ${f.zusatz}`,
  (f) => s`Über den Spieltag ${f.spieltag} reden wir leise: ${f.stand} im Derby gegen ${f.gegner}. ${f.zusatz}`,
  (f) => s`Im Derby gegen ${f.gegner} war nichts zu holen, ${f.stand}. ${f.zusatz}`,
  (f) => s`Ein Derby zum Wegschauen, ${f.stand} gegen ${f.gegner}. ${f.zusatz}`,
  (f) => s`${f.stand} gegen ${f.gegner}, und das im Derby. Das sitzt. ${f.zusatz}`,
  (f) => s`Ausgerechnet gegen ${f.gegner} setzte es ein ${f.stand}. ${f.zusatz}`,
];
export const DERBY_REMIS: Form<Derby>[] = [
  (f) => s`Im Derby gegen ${f.gegner} gab es keinen Sieger, ${f.stand}. ${f.zusatz}`,
  (f) => s`${f.stand} gegen ${f.gegner}: das Derby wird ein anderes Mal entschieden. ${f.zusatz}`,
  (f) => s`Nichts geschenkt habt ihr euch im Derby gegen ${f.gegner}, ${f.stand}. ${f.zusatz}`,
  (f) => s`Das Derby gegen ${f.gegner} blieb offen, ${f.stand}. ${f.zusatz}`,
  (f) => s`Spieltag ${f.spieltag}, Derby gegen ${f.gegner}: ${f.stand}, also alles wie vorher. ${f.zusatz}`,
  (f) => s`Unentschieden gegen ${f.gegner}, ${f.stand}. Im Derby fühlt sich das wie nichts an. ${f.zusatz}`,
];
/** `a`, `b`: „3:2 gewonnen gegen …“ als fertige Stücke. */
export const ZWEI_DERBYS: Form<{ a: Stueck[]; b: Stueck[]; siege: number; zusatz: Stueck[] }>[] = [
  (f) => s`Zwei Derbys: ${f.a} und ${f.b}. ${f.zusatz}`,
  (f) => s`Eure Derbys: ${f.a}, dazu ${f.b}. ${f.siege === 2 ? "Zweimal gejubelt." : f.siege === 0 ? "Zum Vergessen." : "Halb und halb."} ${f.zusatz}`,
  (f) => s`Derbyzeit hieß ${f.a} und ${f.b}. ${f.zusatz}`,
  (f) => s`In den Derbys stand es so: ${f.a}; ${f.b}. ${f.zusatz}`,
  (f) => s`${f.siege === 2 ? "Die Derbys liegen euch" : f.siege === 0 ? "Die Derbys liegen euch nicht" : "Bei den Derbys gab es Licht und Schatten"}: ${f.a} und ${f.b}. ${f.zusatz}`,
  (f) => s`Zweimal ging es um die Ehre: ${f.a}, ${f.b}. ${f.zusatz}`,
];

export const DUELL: Form<{ gegner: Stueck; sieg: boolean; spieltag: number; stand: string; spitze: boolean }>[] = [
  (f) => (f.sieg ? s`${f.spitze ? "Die Spitze" : "Den direkten Nachbarn"} habt ihr geknackt: ${f.stand} gegen ${f.gegner}.` : s`Gegen ${f.gegner}, ${f.spitze ? "ganz oben in der Tabelle" : "direkt neben euch"}, gab es ein ${f.stand}. Das fehlt jetzt.`),
  (f) => (f.sieg ? s`Der Sieg gegen ${f.gegner} am Spieltag ${f.spieltag} war doppelt so viel wert.` : s`Das Duell mit ${f.gegner} am Spieltag ${f.spieltag} hättet ihr gebraucht, es wurde ein ${f.stand}.`),
  (f) => (f.sieg ? s`${f.stand} gegen ${f.gegner}, und das war keiner von den leichten.` : s`Bei ${f.gegner} war nichts zu holen, ${f.stand}.`),
  (f) => (f.sieg ? s`Am Spieltag ${f.spieltag} habt ihr ${f.gegner} die Punkte weggenommen.` : s`Die Punkte, die ihr wolltet, blieben am Spieltag ${f.spieltag} bei ${f.gegner}.`),
  (f) => (f.sieg ? s`Als es gegen ${f.gegner} drauf ankam, wart ihr da: ${f.stand}.` : s`Als es gegen ${f.gegner} drauf ankam, stand es am Ende ${f.stand}.`),
  (f) => (f.sieg ? s`Ein Ausrufezeichen war das ${f.stand} gegen ${f.gegner}.` : s`Ein Dämpfer war das ${f.stand} gegen ${f.gegner}.`),
];

export const BAUSTELLE: Form<{ liste: string[]; duelle: number }>[] = [
  (f) => s`${und(f.liste)}: ${wort(f.duelle)} Duelle, kein einziger Punkt. Da würde ich anfangen.`,
  (f) => s`In ${und(f.liste)} holt ihr nichts, null aus ${wort(f.duelle)}.`,
  (f) => s`Meine Sorgenliste ist kurz und klar: ${und(f.liste)}. Von ${wort(f.duelle)} Duellen ging keines gut.`,
  (f) => s`${und(f.liste)} könnt ihr im Moment abschenken, so bitter das klingt.`,
  (f) => s`Wenn ${und(f.liste)} im Spielplan steht, wird es teuer: ${wort(f.duelle)} Duelle ohne Ertrag.`,
  (f) => s`Ein Loch im Kader heißt ${und(f.liste)}. ${gross(wort(f.duelle))} Versuche, kein Punkt.`,
];
export const BANK: Form<{ liste: string[]; duelle: number }>[] = [
  (f) => s`${und(f.liste)}: ${wort(f.duelle)} Duelle, ${wort(f.duelle)} Siege. Eine Bank.`,
  (f) => s`In ${und(f.liste)} macht euch keiner etwas vor.`,
  (f) => s`Auf ${und(f.liste)} könnt ihr euch verlassen, ${wort(f.duelle)} von ${wort(f.duelle)}.`,
  (f) => s`Kommt ${und(f.liste)}, könnt ihr die Punkte fast schon eintragen.`,
  (f) => s`Makellos in ${und(f.liste)}, und ich meine wirklich makellos.`,
  (f) => s`Eure Hausmarke ist ${und(f.liste)} mit ${wort(f.duelle)} Siegen aus ${wort(f.duelle)}.`,
];

export type Kaufbilanz = {
  teuerster: Stueck;
  preis: string;
  urteil: "lohnt" | "geht" | "nicht" | "offen";
  bester: Stueck | null;
  buehne: string | null;
  schwaechster: Stueck | null;
};
const URTEIL: Record<Kaufbilanz["urteil"], string> = {
  lohnt: "und das Geld ist gut angelegt",
  geht: "und bisher geht das in Ordnung",
  nicht: "und dafür kommt bisher zu wenig",
  offen: "für ein Urteil fehlen noch Einsätze",
};
const rest = (f: Kaufbilanz): Stueck[] => {
  const gut = f.bester ? s`Am besten eingeschlagen hat ${f.bester}${f.buehne ? ` (${f.buehne})` : ""}` : [];
  const schwach = f.schwaechster ? (f.bester ? s`, am wenigsten kam von ${f.schwaechster}` : s`Am wenigsten kam von ${f.schwaechster}`) : [];
  return gut.length || schwach.length ? [" ", ...gut, ...schwach, "."] : [];
};
export const KAUFBILANZ: Form<Kaufbilanz>[] = [
  (f) => s`Teuerster Einkauf: ${f.teuerster} für ${f.preis}, ${URTEIL[f.urteil]}.${rest(f)}`,
  (f) => s`Am tiefsten habt ihr für ${f.teuerster} in die Kasse gegriffen (${f.preis}), ${URTEIL[f.urteil]}.${rest(f)}`,
  (f) => s`${f.preis} für ${f.teuerster} war euer größter Scheck, ${URTEIL[f.urteil]}.${rest(f)}`,
  (f) => s`Beim Einkaufen führt ${f.teuerster} die Rechnung an: ${f.preis}, ${URTEIL[f.urteil]}.${rest(f)}`,
  (f) => s`Das meiste Geld ging an ${f.teuerster}: ${f.preis}, ${URTEIL[f.urteil]}.${rest(f)}`,
  (f) => s`Für ${f.teuerster} habt ihr ${f.preis} hingelegt, ${URTEIL[f.urteil]}.${rest(f)}`,
];

export const VERSPRECHEN: Form<{ wer: Stueck; offen: number; bis: number; haltbar: boolean }>[] = [
  (f) => (f.haltbar ? s`Vergesst ${f.wer} nicht: versprochen sind noch ${wort(f.offen)} Einsätze bis Spieltag ${f.bis}.` : s`Das Versprechen an ${f.wer} ist kaum noch zu halten.`),
  (f) => (f.haltbar ? s`${f.wer} zählt mit, und ihr seid noch ${wort(f.offen)} Einsätze schuldig.` : s`${f.wer} wird merken, dass aus eurem Wort nichts wird.`),
  (f) => s`Offene Rechnung: ${f.wer} wartet auf ${wort(f.offen)} Einsätze bis Spieltag ${f.bis}.`,
  (f) => s`Ihr habt ${f.wer} etwas zugesagt. Bis Spieltag ${f.bis} fehlen ${wort(f.offen)} Einsätze.`,
  (f) => s`Ein Wort ist ein Wort, und bei ${f.wer} stehen noch ${wort(f.offen)} Einsätze aus.`,
  (f) => s`Bevor ich es vergesse: ${f.wer}, ${wort(f.offen)} Einsätze, bis Spieltag ${f.bis}.`,
];

export type Bogen = { platz: number; von: number; nr: number; tage: number; oben: string; unten: string; liga: string; gesicht: Stueck | null; bis: number; neu: Stueck };
export const BOGEN = {
  spitzeWeg: [
    (f: Bogen) => s`Bis Spieltag ${f.bis} war es eure Liga, jetzt steht vorn: ${f.neu}. Zum Zurückholen ${f.oben}.`,
    (f: Bogen) => s`Erst vorneweg, dann überholt. Jetzt jagt ihr ${f.neu}. Zum Aufholen ${f.oben}.`,
    (f: Bogen) => s`Die Saison war eure, dann kam die Sache mit ${f.neu}. Noch ist nichts verloren: bis ganz nach vorn ${f.oben}.`,
    (f: Bogen) => s`Ihr habt die Spitze gekostet und wieder abgegeben. Bis zu ${f.neu} ${f.oben}.`,
    (f: Bogen) => s`Oben war es schön, jetzt ist es Platz ${f.platz}. Bis zu ${f.neu} ${f.oben}.`,
    (f: Bogen) => s`Aus Gejagten wurden Jäger. Das Ziel heißt ${f.neu}, und bis dahin ${f.oben}.`,
  ],
  fuehrt: [
    (f: Bogen) => s`Ihr seid die, die alle schlagen wollen. Platz 1${f.liga}, ${f.unten}.`,
    (f: Bogen) => s`So darf eine Saison aussehen: ihr vorn, die anderen hinterher, ${f.unten}.`,
    (f: Bogen) => s`Von Platz ${f.von} an die Spitze, und dort werdet ihr gerade ungern weggehen. ${gross(f.unten)}.`,
    (f: Bogen) => s`Platz 1${f.liga}. Jetzt geht es nur noch darum, das zu behalten, ${f.unten}.`,
    (f: Bogen) => s`Ich habe wenig zu meckern: ihr führt${f.liga}, ${f.unten}.`,
    (f: Bogen) => s`Die Tabelle führt ihr an. Bequem zurücklehnen würde ich mich nicht, ${f.unten}.`,
  ],
  hoch: [
    (f: Bogen) => s`Angefangen auf Platz ${f.von}, jetzt ${f.platz}: ihr habt euch in diese Saison hineingebissen, und nach oben ${f.oben}.`,
    (f: Bogen) => s`Der Start war nichts Besonderes, seitdem geht es aufwärts. Platz ${f.platz}, und ${f.oben}.`,
    (f: Bogen) => s`Ihr seid die Aufholjagd der Liga, von ${f.von} auf ${f.platz}. Nach oben ${f.oben}.`,
    (f: Bogen) => s`Es läuft, und zwar immer besser. ${gross(f.oben)}.`,
    (f: Bogen) => s`Von Platz ${f.von} nach vorn gearbeitet. Jetzt wird es ernst, ${f.oben}.`,
    (f: Bogen) => s`Aus Platz ${f.von} wurde Platz ${f.platz}, und satt seht ihr nicht aus. ${gross(f.oben)}.`,
  ],
  runter: [
    (f: Bogen) => s`Stark angefangen, seitdem geht es bergab${f.gesicht ? s`, und ${f.gesicht} steht dafür` : ""}. Platz ${f.platz} ist zu wenig.`,
    (f: Bogen) => s`Am Anfang Platz ${f.von}, heute ${f.platz}. ${f.gesicht ? s`Es liegt nicht nur an ${f.gesicht}, aber auch. ` : ""}Zeit, gegenzusteuern.`,
    (f: Bogen) => s`Die Saison rutscht euch gerade weg: von ${f.von} auf ${f.platz}${f.gesicht ? s`, mit ${f.gesicht} als Sorgenkind` : ""}.`,
    (f: Bogen) => s`Vom Schwung des Anfangs ist wenig übrig. ${f.gesicht ? s`${f.gesicht} sucht ihn noch. ` : ""}Nach unten ${f.unten}.`,
    (f: Bogen) => s`Ihr wart schon weiter oben, nämlich auf Platz ${f.von}. ${f.gesicht ? s`Dass ${f.gesicht} hängt, hilft nicht. ` : ""}Jetzt heißt es Platz ${f.platz}.`,
    (f: Bogen) => s`Kein schöner Verlauf, von ${f.von} hinunter auf ${f.platz}, und ${f.unten}.`,
  ],
  unten: [
    (f: Bogen) => s`Platz ${f.platz}${f.liga}, da gibt es nichts schönzureden. Die gute Nachricht: ${f.oben}.`,
    (f: Bogen) => s`Ihr steckt hinten fest. Nach oben ${f.oben}, und da fangen wir an.`,
    (f: Bogen) => s`Es ist eine zähe Saison, Platz ${f.platz}. Aufgeben ist trotzdem verboten, ${f.oben}.`,
    (f: Bogen) => s`Bisher will wenig gelingen. ${gross(f.oben)}, mehr ist es nicht.`,
    (f: Bogen) => s`Tabellenkeller. Ich habe schon Schöneres berichtet, aber ${f.oben}.`,
    (f: Bogen) => s`Von ganz hinten sieht alles weit aus. Ist es nicht: ${f.oben}.`,
  ],
  vorn: [
    (f: Bogen) => s`Platz ${f.platz}${f.liga}, ihr klopft oben an: ${f.oben}.`,
    (f: Bogen) => s`Ganz dicht dran. Platz ${f.platz}, und ${f.oben}.`,
    (f: Bogen) => s`Das ist eine gute Saison, und sie kann eine sehr gute werden: ${f.oben}.`,
    (f: Bogen) => s`Ihr spielt oben mit, ${f.unten}. Nach vorn ${f.oben}.`,
    (f: Bogen) => s`Vom Titel trennt euch wenig. ${gross(f.oben)}.`,
    (f: Bogen) => s`Platz ${f.platz}, und vorn ist noch alles drin: ${f.oben}.`,
  ],
  mitte: [
    (f: Bogen) => s`Platz ${f.platz}${f.liga}, nicht Fisch, nicht Fleisch. Nach oben ${f.oben}.`,
    (f: Bogen) => s`Eine ruhige Saison bisher, vielleicht zu ruhig. ${gross(f.oben)}.`,
    (f: Bogen) => s`Ihr schwimmt im Mittelfeld. ${gross(f.oben)}, ${f.unten}.`,
    (f: Bogen) => s`Weder Sorgen noch Sekt: Platz ${f.platz}, und ${f.oben}.`,
    (f: Bogen) => s`Solide, sagt man dazu. Wer mehr will, dem sage ich: ${f.oben}.`,
    (f: Bogen) => s`Seit ${wort(f.tage)} Spieltagen haltet ihr euch in der Mitte. ${gross(f.unten)}.`,
  ],
} satisfies Record<string, Form<Bogen>[]>;

/** „Seit dem letzten Mal“: nur Ereignisse, keine Leistungsurteile. */
export type SeitBogen = { tage: number; siege: number; vor: number | null; jetzt: number | null };
const tageWort = (n: number) => (n === 0 ? "Kein neuer Spieltag" : n === 1 ? "Ein Spieltag" : `${gross(wort(n))} Spieltage`);
const siegWort = (n: number) => (n === 0 ? "kein Disziplinsieg" : n === 1 ? "ein Disziplinsieg" : `${wort(n)} Disziplinsiege`);
const wohin = (f: SeitBogen) =>
  f.jetzt == null ? "die Tabelle ist noch offen" : f.vor == null ? `ihr steht auf Platz ${f.jetzt}` : f.vor === f.jetzt ? `ihr haltet Platz ${f.jetzt}` : `ihr seid von Platz ${f.vor} auf Platz ${f.jetzt} ${f.jetzt < f.vor ? "geklettert" : "gerutscht"}`;
export const SEIT_BOGEN: Form<SeitBogen>[] = [
  (f) => s`${tageWort(f.tage)}, ${siegWort(f.siege)}, und ${wohin(f)}.`,
  (f) => s`Kurz gesagt: ${tageWort(f.tage)}, ${siegWort(f.siege)}, ${wohin(f)}.`,
  (f) => s`Das Neueste: ${tageWort(f.tage)}, ${siegWort(f.siege)}, und ${wohin(f)}.`,
  (f) => s`${tageWort(f.tage)} weiter, ${siegWort(f.siege)}, und ${wohin(f)}.`,
  (f) => s`Seitdem: ${tageWort(f.tage)}, ${siegWort(f.siege)}, ${wohin(f)}.`,
  (f) => s`${tageWort(f.tage)} und ${siegWort(f.siege)} später: ${wohin(f)}.`,
];
type SeitSpiele = { remis: number; pleiten: number; schoenster: Stueck[] | null; schlimmster: Stueck[] | null };
const dazu = (f: SeitSpiele) => {
  const teile = [
    f.pleiten ? (f.pleiten === 1 ? "eine Niederlage" : `${wort(f.pleiten)} Niederlagen`) : null,
    f.remis ? (f.remis === 1 ? "ein Unentschieden" : `${wort(f.remis)} Unentschieden`) : null,
  ].filter(Boolean);
  return teile.length ? ` Außerdem ${teile.join(" und ")}.` : "";
};
const paare = (f: SeitSpiele, gut: string, schlecht: string): Stueck[] => [
  ...(f.schoenster ? s`${gut}: ${f.schoenster}` : []),
  ...(f.schlimmster ? s`${f.schoenster ? `, ${schlecht}` : gross(schlecht)}: ${f.schlimmster}` : []),
  f.schoenster || f.schlimmster ? "." : "",
];
export const SEIT_ERGEBNISSE: Form<SeitSpiele>[] = [
  (f) => s`${paare(f, "Am schönsten", "am bittersten")}${dazu(f)}`,
  (f) => s`${paare(f, "Glanzstück", "Tiefpunkt")}${dazu(f)}`,
  (f) => s`${paare(f, "Obenauf", "ganz unten")}${dazu(f)}`,
  (f) => s`${paare(f, "Zum Einrahmen", "zum Vergessen")}${dazu(f)}`,
  (f) => s`${paare(f, "Das Beste", "das Bitterste")}${dazu(f)}`,
  (f) => s`${paare(f, "Stark", "schwach")}${dazu(f)}`,
];
