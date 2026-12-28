/**
 * PRESSE: die Sätze zu „Er packt aus“ (28.12.). Jede Überschrift trägt den Vorwurf selbst, jeder Text nennt den belegten Kern
 * (`PresseFakt`). Nie Moral, Potenzial, Summen, Verletzung oder Leiden, und kein Fürwort. Client-tauglich (nur Strings), Brief
 * und Zeitung lesen dieselbe Funktion. Drei Fassungen je Kern: 0 Zitat vorn, 1 Zitat mit Nachsatz, 2 Zahl vorn.
 */
import { rollenInfo, rollenNameFuer } from "@/lib/market/kaderrolle";
import type { PresseFakt } from "@/lib/morale/presse-kern";

export type PresseNamen = { name: string; gender?: string | null; vergleich?: string | null };

export type PresseSaetze = {
  /** Überschrift mit dem Vorwurf. */
  titel: string;
  /** Wörtlich, in Ich-Form, ohne Anführungszeichen. */
  zitat: string;
  /** Die belegten Tatsachen. */
  kern: string;
  /** Was daraus folgt oder droht. */
  folge: string;
};

const mal = (n: number) => (n === 1 ? "einen Einsatz" : `${n} Einsätze`);
const einsaetze = (n: number) => (n === 1 ? "1 Einsatz" : `${n} Einsätze`);
const stand = (n: number) => (n === 0 ? "keinen Einsatz" : mal(n));

export function presseSaetze(f: PresseFakt, p: PresseNamen, wahl: number): PresseSaetze {
  const i = ((wahl % 3) + 3) % 3;
  const w = <T,>(liste: readonly [T, T, T]) => liste[i]!;
  const N = p.name;
  const V = p.vergleich ?? "ein anderer";
  const rolle = "rolle" in f && f.rolle ? rollenNameFuer(rollenInfo(f.rolle).name, p.gender) : null;
  const platz = rolle ? (f.k !== "gehalt" && "rolle" in f && f.rolle === "stamm" ? "ein Stammplatz" : `die Rolle ${rolle}`) : null;
  const quote = (zitat: string, zahl: string): string => w([`${N}: „${zitat}“`, `„${zitat}“, sagt ${N}.`, zahl]);
  const ende = "vertragEnde" in f && f.vertragEnde;

  switch (f.k) {
    case "einsaetze": {
      const zitat = rolle
        ? w([`Mir wurde ${platz!.startsWith("ein ") ? "ein Stammplatz" : platz} zugesagt`, `Die Rolle ${rolle} steht nur auf dem Papier`, `Von der zugesagten Rolle sehe ich nichts`])
        : w([`${V} spielt öfter als ich`, `Ich komme zu selten dran`, `Die Aufstellung geht an mir vorbei`]);
      return {
        titel: quote(zitat, `${einsaetze(f.e)} nach ${f.nach} Spieltagen: ${N} klagt an`),
        zitat,
        kern: `${rolle ? `Zugesagt war die Rolle ${rolle}. ` : ""}Nach ${f.nach} Spieltagen ${w([
          `zählt ${N} ${einsaetze(f.e)}, ${V} kommt auf ${f.ve}.`,
          `hat ${N} ${stand(f.e)} bekommen, ${V} dagegen ${einsaetze(f.ve)}.`,
          `liegt ${V} mit ${f.ve === 1 ? "1 Einsatz" : `${f.ve} Einsätzen`} vor ${N} mit ${f.e}.`,
        ])}`,
        folge: ende
          ? w([`Der Vertrag läuft am Saisonende aus.`, `Zum Saisonende läuft das Papier aus, und dann ist ${N} frei.`, `Viel Zeit bleibt nicht: Der Vertrag endet mit der Saison.`])
          : w([`Bleibt die Aufstellung so, ist es nicht die letzte Wortmeldung.`, `Nimmt der Trainer ${V} weiter den Vorzug, wird der Ton kaum freundlicher.`, `Ändert sich an den Einsätzen nichts, bleibt das Thema auf dem Tisch.`]),
      };
    }
    case "gehalt": {
      const woran = f.punkteRang === 1 ? "Ich bringe die meisten Punkte" : f.punkteRang ? "Ich gehöre zu den besten drei Punktesammlern" : null;
      const zitat = woran
        ? w([`${woran}, aber andere verdienen mehr`, `${V} bekommt mehr als ich, und das bei meinen Punkten`, `Die Punkte hole ich, das Geld bekommen andere`])
        : w([`${V} steht hinter mir und verdient mehr`, `Beim Geld stimmt die Reihenfolge nicht`, `Ich bin stärker als ${V} und bekomme weniger`]);
      const mehrere = f.mehr === 1 ? "eine Person im Kader verdient mehr" : `${f.mehr} im Kader verdienen mehr`;
      return {
        titel: quote(zitat, `Gehaltsstreit: ${f.mehr === 1 ? "Eine Person verdient" : `${f.mehr} verdienen`} mehr als ${N}`),
        zitat,
        kern: woran
          ? w([
              `${N} liegt nach ${f.nach} Spieltagen in der Punktewertung des Teams auf Platz ${f.punkteRang}, aber ${mehrere}.`,
              `In der Punkteliste des Teams steht ${N} auf Platz ${f.punkteRang}, beim Gehalt nicht: ${mehrere}, ${V} eingeschlossen.`,
              `Nach ${f.nach} Spieltagen Platz ${f.punkteRang} bei den Punkten im Team, doch ${mehrere}.`,
            ])
          : w([
              `${N} ist die Nummer ${f.rang} im Kader, ${V} die Nummer ${f.vergleichRang} und verdient trotzdem mehr.`,
              `Gemessen an der Stärke liegt ${V} auf Platz ${f.vergleichRang}, ${N} auf Platz ${f.rang}. Bezahlt wird andersherum.`,
              `Im Kader rangiert ${N} vor ${V}, auf der Gehaltsliste nicht. Insgesamt: ${mehrere}.`,
            ]),
        folge: ende
          ? w([`Der Vertrag läuft am Saisonende aus, und das macht die Forderung ernst.`, `Zum Saisonende endet der Vertrag. Andere Klubs werden rechnen.`, `Bis Saisonende ist Zeit, danach ist ${N} frei.`])
          : w([`Über Geld wird jetzt offen geredet, und das hört die ganze Kabine.`, `Solche Vergleiche machen schnell die Runde unter den Mitspielern.`, `Gehen die Gespräche so weiter, dürften sich andere mit eigenen Zahlen melden.`]),
      };
    }
    case "wort-einsaetze": {
      if (f.gehalten) {
        return gehalten(N, `${rolle ? `die Rolle ${rolle}, ` : ""}${einsaetze(f.soll)} bis Spieltag ${f.bis}`, `die Bilanz lautet ${f.ist}`, i);
      }
      const zitat = rolle
        ? w([`Mir wurde ${platz} versprochen`, `${rolle} sollte ich sein, davon ist nichts zu sehen`, `Das Wort über ${platz} war nichts wert`])
        : w([f.soll === 1 ? `Mir wurde ein Einsatz versprochen` : `Mir wurden ${f.soll} Einsätze versprochen`, `Versprochen: ${einsaetze(f.soll)}. Bekommen habe ich ${f.ist}`, `Auf die zugesagten Einsätze habe ich umsonst gewartet`]);
      return {
        titel: quote(zitat, `Versprochen ${einsaetze(f.soll)}, geworden ${f.ist}: ${N} klagt an`),
        zitat,
        kern: w([
          `Zugesagt hatte der Klub ${N} ${rolle ? `die Rolle ${rolle} mit ` : ""}${mal(f.soll)} von Spieltag ${f.seit} bis ${f.bis}. Bilanz: ${f.ist}.`,
          `Von Spieltag ${f.seit} bis ${f.bis} sollten es für ${N} ${einsaetze(f.soll)} sein${rolle ? `, dazu die Rolle ${rolle}` : ""}. Die Bilanz: ${f.ist}.`,
          `${rolle ? `Die Rolle ${rolle}, ` : ""}${einsaetze(f.soll)} bis Spieltag ${f.bis}: So lautete das Wort an ${N}. Die Bilanz am Ende: ${f.ist}.`,
        ]),
        folge: w([`Wer einmal wortbrüchig war, muss beim nächsten Gespräch mehr bieten.`, `Auf das nächste Versprechen wird ${N} kaum noch bauen.`, `Beim nächsten Versprechen wird man in der Kabine genauer hinhören.`]),
      };
    }
    case "wort-vertrag": {
      if (f.gehalten) return gehalten(N, `ein Vertragsangebot bis Spieltag ${f.bis}`, "es kam", i);
      const zitat = w([`Ein Angebot war zugesagt, gekommen ist keines`, `Man wollte mit mir verlängern, passiert ist nichts`, `Ich warte noch immer auf das versprochene Angebot`]);
      return {
        titel: quote(zitat, `Kein Angebot bis Spieltag ${f.bis}: ${N} klagt an`),
        zitat,
        kern: w([
          `Der Klub hatte ${N} bis Spieltag ${f.bis} ein Vertragsangebot zugesagt. Vorgelegt wurde keines.`,
          `Das Gespräch über den neuen Vertrag sollte bis Spieltag ${f.bis} stattfinden. Es fand nicht statt.`,
          `Seit Spieltag ${f.seit} stand die Zusage für ein Angebot, Frist Spieltag ${f.bis}. Sie verstrich.`,
        ]),
        folge: w([`Ohne Angebot droht nach der Saison der ablösefreie Abschied.`, `Läuft der Vertrag aus, kann ${N} ohne Ablöse gehen.`, `Andere Klubs werden genau hinsehen, wenn der Vertrag ausläuft.`]),
      };
    }
    case "wort-bau": {
      if (f.gehalten) return gehalten(N, `das Trainingszentrum auf Stufe ${f.stufe}`, "es steht", i);
      const zitat = w([`Das versprochene Trainingszentrum steht nicht`, `Mir wurde ein besseres Trainingszentrum zugesagt`, `Auf den Ausbau warte ich bis heute`]);
      return {
        titel: quote(zitat, `Kein Ausbau bis Spieltag ${f.bis}: ${N} klagt an`),
        zitat,
        kern: w([
          `Zugesagt war ${N} ein Trainingszentrum auf Stufe ${f.stufe} bis Spieltag ${f.bis}. Fertig ist es nicht.`,
          `Stufe ${f.stufe} beim Trainingszentrum, fällig an Spieltag ${f.bis}: Das war das Wort, und es wurde nicht gehalten.`,
          `Der Klub versprach den Ausbau auf Stufe ${f.stufe}. Der Termin ist verstrichen.`,
        ]),
        folge: w([`Wer mit dem Trainingszentrum lockt, muss jetzt liefern.`, `Ein geplatzter Termin macht den nächsten schwerer zu glauben.`, `Wird nicht bald gebaut, dürfte das Vertrauen weiter leiden.`]),
      };
    }
  }
}

/** Das seltene Lob nach gehaltenem Wort: auch hier steht in der Überschrift, was zugesagt war. */
function gehalten(N: string, zusage: string, ergebnis: string, i: number): PresseSaetze {
  const zitat = ["Versprochen und gehalten", "Hier gilt, was gesagt wird", "Auf diesen Klub kann man bauen"][i]!;
  return {
    titel: [`${N}: „${zitat}“`, `„${zitat}“, sagt ${N}.`, `Zusage eingelöst: ${N} lobt den Klub`][i]!,
    zitat,
    kern: `Die Zusage lautete: ${zusage}, und ${ergebnis}.`,
    folge: ["Solche Sätze liest man selten.", "Das macht das nächste Gespräch leichter.", "Andere im Kader dürften genau hingehört haben."][i]!,
  };
}
