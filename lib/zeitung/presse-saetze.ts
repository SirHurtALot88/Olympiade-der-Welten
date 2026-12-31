/**
 * PRESSE: die Sätze zu „Er packt aus“ (28.12.), geschrieben wie ein Sportreporter. Jede Überschrift trägt den Vorwurf, jeder
 * Text nennt Klub und belegten Kern (`PresseFakt`), Zahlen bis zwölf als Wort, keine Bilanz-Formeln. Zitate klingen nach
 * jemandem, der sich ärgert. Der Schlusssatz nennt die echte Lage (Wechselwunsch, Vertragsende, Winterpause) oder entfällt.
 * Nie Moral, Potenzial, Summen, Verletzung oder Leiden; Fürwörter nur bei bekanntem Geschlecht. Brief und Zeitung lesen
 * dieselbe Funktion, die Fassung (`f.w`) steht am Blatt.
 */
import { rollenInfo, rollenNameFuer } from "@/lib/market/kaderrolle";
import type { PresseFakt } from "@/lib/morale/presse-kern";
import { klubSatz, zahlwort, Zahlwort } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

export type PresseNamen = { name: string; gender?: string | null; vergleich?: string | null; klub: { id: string; name: string } };

export type PresseSaetze = {
  /** Überschrift mit dem Vorwurf. */
  titel: string;
  /** Wörtlich, in Ich-Form, ohne Anführungszeichen und ohne Schlusspunkt. */
  zitat: string;
  /** Die belegten Tatsachen. */
  kern: string;
  /** Die echte Lage dahinter; leer, wenn die Daten keine hergeben. */
  folge: string;
};

const flach = (t: Text) => t.map((s) => (typeof s === "string" ? s : "name" in s ? s.name : "")).join("");
/** „einmal“, „viermal“, „14-mal“. */
const mal = (n: number) => (n === 0 ? "kein einziges Mal" : n === 1 ? "einmal" : n <= 12 ? `${zahlwort(n)}mal` : `${n}-mal`);
const spiele = (n: number) => (n === 1 ? "ein Spiel" : `${zahlwort(n)} Spiele`);
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function presseSaetze(f: PresseFakt, p: PresseNamen): PresseSaetze {
  const i = (((f.w ?? 0) % 3) + 3) % 3;
  const w = <T,>(liste: readonly [T, T, T]) => liste[i]!;
  const N = p.name;
  const V = p.vergleich ?? "ein anderer";
  const k = klubSatz(p.klub.id, p.klub.name);
  const Kn = flach(k.Nom), bei = flach(k.bei), Bei = flach(k.Bei);
  // Klub- und Spielername stehen nie direkt hintereinander, deshalb „N bekam von den X zugesagt“.
  const von = `von ${flach(k.dat)}`;
  const rolle = "rolle" in f && f.rolle ? rollenNameFuer(rollenInfo(f.rolle).name, p.gender) : null;
  const platz = rolle ? ("rolle" in f && f.rolle === "stamm" ? "einen Stammplatz" : `die Rolle ${rolle}`) : null;
  const titel = (zitat: string, zahl: string) => w([`${N}: „${zitat}“`, `„${zitat}“, sagt ${N}.`, zahl]);
  const folge = lage(f, N, bei, Bei, w);

  switch (f.k) {
    case "einsaetze": {
      const zitat = rolle
        ? w([`Man hat mir ${platz} versprochen. Davon sehe ich nichts`, `${rolle} sollte ich sein. Dass ich nicht lache`, `Von ${f.rolle === "stamm" ? "meinem Stammplatz" : "meiner Rolle"} redet hier keiner mehr`])
        : w([`${V} darf ständig ran, und ich schaue zu`, `Ich trainiere mich dumm und dämlich, und dann spielt ${V}`, `So langsam frage ich mich, wozu ich überhaupt antrete`]);
      const davor = rolle ? `${N} hatte ${von} ${platz} zugesagt bekommen. ` : "";
      return {
        titel: titel(zitat, `${V} durfte ${mal(f.ve)} ran, ${N} ${f.e === 0 ? mal(0) : `nur ${mal(f.e)}`}.`),
        zitat,
        kern:
          davor +
          w([
            `${Bei} durfte ${V} bisher ${mal(f.ve)} ran, ${N} ${f.e === 0 ? mal(0) : `nur ${mal(f.e)}`}.`,
            `${V} stand ${bei} in ${zahlwort(f.nach)} Spieltagen ${mal(f.ve)} auf dem Feld, ${N} ${mal(f.e)}.`,
            `${Kn} ${k.v("setzt", "setzen")} lieber auf ${V}: ${mal(f.ve)} im Einsatz, ${N} dagegen ${mal(f.e)}.`,
          ]),
        folge,
      };
    }
    case "gehalt": {
      const zitat =
        f.punkteRang === 1
          ? w([`Keiner holt hier mehr Punkte als ich, aber kassieren tun andere`, `Ich liefere die Punkte, und das Geld geht woanders hin`, `Niemand punktet mehr als ich. Und wer wird bezahlt? Die anderen`])
          : f.punkteRang
            ? w([`Ich gehöre zu den Besten hier und werde nicht so bezahlt`, `Beim Punkten bin ich vorne dabei, beim Geld nicht`, `Fragt mal nach, wer hier die Punkte holt. Und dann, wer kassiert`])
            : w([`${V} ist schwächer als ich und bekommt mehr. Wie soll ich das verstehen?`, `Mit mir kann man es ja machen, ${V} kassiert mehr`, `Ich soll die Leistung bringen, und ${V} bekommt das Geld`]);
      const dahinter = f.vergleichRang > f.rang;
      const punktet = f.punkteRang ? ` Dabei holt ${N} dort ${f.punkteRang === 1 ? "die meisten" : f.punkteRang === 2 ? "die zweitmeisten" : "die drittmeisten"} Punkte.` : "";
      const rang = dahinter ? ` In der Rangliste steht ${V} hinter ${N}.` : "";
      const verdienen =
        f.mehr === 1 ? `${Bei} verdient nur ${V} mehr als ${N}.` : `${Bei} verdienen ${zahlwort(f.mehr)} Mitspieler mehr als ${N}, darunter ${V}.`;
      return {
        titel: titel(zitat, f.mehr === 1 ? `${V} verdient mehr als ${N}.` : `${Zahlwort(f.mehr)} Mitspieler verdienen mehr als ${N}.`),
        zitat,
        kern: w([
          `${verdienen}${punktet || rang}`,
          `${punktet ? `${N} holt ${bei} ${f.punkteRang === 1 ? "die meisten" : "besonders viele"} Punkte, bezahlt werden andere besser.` : `${Bei} steht ${N} in der Rangliste vor ${V}, auf dem Gehaltszettel dahinter.`} ${f.mehr === 1 ? `Nur ${V} bekommt mehr.` : `${Zahlwort(f.mehr)} Mitspieler bekommen mehr, ${V} gehört dazu.`}`,
          `${Kn} ${k.v("zahlt", "zahlen")} ${V} mehr als ${N}.${punktet || rang}${f.mehr > 1 ? ` Und dabei bleibt es nicht: ${Zahlwort(f.mehr)} im Kader liegen darüber.` : ""}`,
        ]),
        folge,
      };
    }
    case "wort-einsaetze": {
      if (f.gehalten) return gehalten(N, von, `${rolle ? `${platz} und ` : ""}${spiele(f.soll)}`, i);
      const gespielt = f.ist === 0 ? "keines" : f.ist === 1 ? "eines" : zahlwort(f.ist);
      if (f.soll === 1) {
        const zitat = w([`Nicht einmal das eine Spiel habe ich bekommen`, `Ein einziges Spiel war zugesagt. Nicht mal das`, `Um ein Spiel ging es, und selbst das war zu viel verlangt`]);
        return {
          titel: titel(zitat, `Nicht einmal das eine zugesagte Spiel für ${N}.`),
          zitat,
          kern: w([
            `Ein einziges Spiel bekam ${N} ${von} bis Spieltag ${f.bis} zugesagt. Nicht einmal dazu kam es.`,
            `Bis Spieltag ${f.bis} sollte ${N} ${bei} wenigstens einmal ran. Es blieb beim Versprechen.`,
            `Für ${N} war ab Spieltag ${f.seit} ein Spiel versprochen, und zwar ${von}. Gekommen ist es nicht.`,
          ]),
          folge,
        };
      }
      const zitat = rolle
        ? w([`Man hat mir ${platz} versprochen. Davon sehe ich nichts`, `${rolle} sollte ich sein. Dass ich nicht lache`, `Von ${f.rolle === "stamm" ? "meinem Stammplatz" : "meiner Rolle"} redet hier keiner mehr`])
        : w([
            `${gross(spiele(f.soll))} hat man mir versprochen. ${f.ist === 0 ? "Ich saß jedes Mal draußen" : `Am Ende waren es gerade ${gespielt}`}`,
            `Erst große Worte, und dann darf ich zuschauen`,
            `Auf so ein Wort gebe ich nichts mehr. ${gross(spiele(f.soll))} waren versprochen`,
          ]);
      const dazu = rolle ? ` und ${platz}` : "";
      return {
        titel: titel(zitat, `${gross(spiele(f.soll))} versprochen, ${gespielt} bekommen: ${N} ist sauer.`),
        zitat,
        kern: w([
          `${gross(spiele(f.soll))}${dazu} bekam ${N} ${von} ab Spieltag ${f.seit} zugesagt. ${f.ist === 0 ? "Es wurde keines" : f.ist === 1 ? "Es wurde eines" : `Es wurden ${zahlwort(f.ist)}`}.`,
          `Bis Spieltag ${f.bis} sollte ${N} ${bei} ${mal(f.soll)} ran${rolle ? `, als ${rolle}` : ""}. Geworden ist es ${mal(f.ist)}.`,
          `${Bei} stand ${N} seit Spieltag ${f.seit} ${f.ist === 0 ? mal(0) : `nur ${mal(f.ist)}`} auf dem Feld. Zugesagt waren ${spiele(f.soll)}${dazu}.`,
        ]),
        folge,
      };
    }
    case "liste": {
      const zitat = w([`Ich stehe auf der Liste wie ein altes Möbelstück`, `Erst brauchen sie mich, dann bieten sie mich an`, `So geht man mit mir nicht um`]);
      return {
        titel: titel(zitat, `${N} steht ${bei} auf der Transferliste und wehrt sich.`),
        zitat,
        kern: w([
          `${Kn} ${k.v("hat", "haben")} ${N} auf die Transferliste gesetzt. Darüber geredet wurde nach Spieltag ${f.nach} offenbar nicht genug.`,
          `${N} ist ${bei} zum Verkauf ausgeschrieben und will das nicht schweigend hinnehmen.`,
          `${Bei} steht ${N} seit Kurzem zum Verkauf. In der Kabine sorgt das für Ärger.`,
        ]),
        folge,
      };
    }
    case "wort-vertrag": {
      if (f.gehalten) return gehalten(N, von, "ein Vertragsangebot", i);
      const zitat = w([`Man hat mir einen Vertrag versprochen. Ich warte immer noch`, `Über meine Zukunft wollte man reden. Gemeldet hat sich keiner`, `Wer mich halten will, legt mir etwas hin. Gekommen ist nichts`]);
      return {
        titel: titel(zitat, `${N} wartet ${bei} noch immer auf ein Angebot.`),
        zitat,
        kern: w([
          `${N} bekam ${von} ein Vertragsangebot bis Spieltag ${f.bis} zugesagt. Auf dem Tisch lag nie eines.`,
          `Bis Spieltag ${f.bis} sollte ${bei} über einen neuen Vertrag gesprochen werden. Die Frist verstrich ohne Angebot.`,
          `Seit Spieltag ${f.seit} stand ${N} ${bei} ein Angebot in Aussicht, spätestens an Spieltag ${f.bis}. Es kam nicht.`,
        ]),
        folge,
      };
    }
    case "wort-bau": {
      if (f.gehalten) return gehalten(N, von, `ein Trainingszentrum der Stufe ${zahlwort(f.stufe)}`, i);
      const zitat = w([`Man hat mir ein besseres Trainingszentrum versprochen. Wo ist es?`, `Ich trainiere noch immer wie vorher. Vom Ausbau ist nichts zu sehen`, `Auf den Ausbau warte ich bis heute`]);
      return {
        titel: titel(zitat, `${N} wartet ${bei} vergeblich auf den Ausbau.`),
        zitat,
        kern: w([
          `${N} bekam ${von} ein Trainingszentrum der Stufe ${zahlwort(f.stufe)} bis Spieltag ${f.bis} zugesagt. Fertig ist es nicht.`,
          `Bis Spieltag ${f.bis} sollte ${bei} das Trainingszentrum auf Stufe ${zahlwort(f.stufe)} stehen. Der Termin ist geplatzt.`,
          `${Bei} war ${N} der Ausbau auf Stufe ${zahlwort(f.stufe)} versprochen worden, spätestens an Spieltag ${f.bis}. Daraus wurde nichts.`,
        ]),
        folge,
      };
    }
  }
}

/** Die echte Lage hinter dem Vorwurf; ohne eine bleibt der Schlusssatz weg. */
function lage(f: PresseFakt, N: string, bei: string, Bei: string, w: <T>(liste: readonly [T, T, T]) => T): string {
  if (f.wunsch) return w([`Ein Wechselwunsch liegt ${bei} bereits auf dem Tisch.`, `${N} denkt längst an Abschied.`, `Den Wunsch nach einem Wechsel hat ${N} schon hinterlegt.`]);
  if (f.vertragEnde) return w([`Der Vertrag läuft zum Saisonende aus.`, `Zum Saisonende kann ${N} ablösefrei gehen.`, `${Bei} läuft der Vertrag von ${N} nur noch bis Saisonende.`]);
  if (f.winter) return w([`Bald ist Winterpause, und dann öffnet das Transferfenster.`, `Die Winterpause steht vor der Tür, und mit ihr das Transferfenster.`, `In der Winterpause darf wieder gewechselt werden.`]);
  return "";
}

/** Das seltene Lob nach gehaltenem Wort. */
function gehalten(N: string, von: string, zusage: string, i: number): PresseSaetze {
  const zitat = ["Man hat mir etwas versprochen, und genau so kam es", "Hier kann man sich auf ein Wort verlassen", "So muss das laufen. Gesagt, getan"][i]!;
  return {
    titel: [`${N}: „${zitat}“`, `„${zitat}“, sagt ${N}.`, `${N} lobt: Die Zusage wurde eingelöst.`][i]!,
    zitat,
    kern: `${N} hatte ${von} ${zusage} zugesagt bekommen, und so ist es gekommen.`,
    folge: "",
  };
}
