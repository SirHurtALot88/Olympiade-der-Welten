/** Schlagzeilen zum Ausgang einer Ansage (Panel auf der Startseite). `wer` = Klubname, `was` = Disziplin bzw. Spieler. */
export function ansageSchlagzeile(input: { art: "disziplin" | "spieler"; geklappt: boolean; wer: string; was: string; wurf: number }): { titel: string; text: string } {
  const { art, geklappt, wer, was, wurf } = input;
  const liste =
    art === "disziplin"
      ? geklappt
        ? [
            { titel: `${was} gehört ${wer}!`, text: "Erst angesagt, dann abgeräumt. Die Kurve singt noch auf dem Heimweg." },
            { titel: "Zwei Worte, ein Sieg", text: `${was} angesagt, ${was} gewonnen. So einfach kann das sein.` },
          ]
        : [
            { titel: "Große Klappe, nasse Füße", text: `${wer} wollte ${was} holen. Geholt hat es jemand anders.` },
            { titel: "Angesagt und ausgezählt", text: `${was} war angesagt. Gewonnen haben die anderen.` },
          ]
      : geklappt
        ? [
            { titel: `${was} liefert`, text: "Der Trainer hatte es vorher gewusst. Die Kurve jetzt auch." },
            { titel: "Wort gehalten", text: `Angekündigt war ${was}, gekommen ist auch ${was}.` },
          ]
        : [
            { titel: `${was}? Welcher ${was}?`, text: "Vom angekündigten Helden des Tages war wenig zu sehen." },
            { titel: "Falscher Held", text: `${wer} hatte ${was} angekündigt. Die Besten waren andere.` },
          ];
  return liste[wurf % liste.length]!;
}
