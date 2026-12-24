/**
 * „Welches Spiel?“ am PC (`scripts/lokal/abgleich.ts`): ohne Eingabe geht es nach wenigen Sekunden von selbst weiter, damit das
 * Spiel per Doppelklick startet. Jede Taste haelt den Countdown an, danach wartet die Frage wie gewohnt.
 */
import readline from "node:readline";

/** Vorgabe fuer Enter und Countdown: ausdruecklich gewuenscht, sonst zuletzt an diesem PC, sonst zuletzt auf der Website gewaehlt. */
export function vorschlagFuer<T extends { saveId: string; zuletztGewaehlt: boolean }>(spiele: T[], wahl: { gewuenscht?: string; amPc?: string }): T | undefined {
  return spiele.find((s) => s.saveId === wahl.gewuenscht) ?? spiele.find((s) => s.saveId === wahl.amPc) ?? spiele.find((s) => s.zuletztGewaehlt) ?? spiele[0];
}

export function frageMitCountdown(optionen: {
  frage: string;
  sekunden: number;
  eingabe?: NodeJS.ReadableStream;
  ausgabe?: NodeJS.WritableStream;
  taktMs?: number;
}): Promise<string> {
  const { frage, sekunden, eingabe = process.stdin, ausgabe = process.stdout, taktMs = 1000 } = optionen;
  return new Promise((fertig) => {
    const zeile = readline.createInterface({ input: eingabe, output: ausgabe, terminal: true });
    const mitRest = (rest: number) => `${frage} (weiter in ${rest} s, eine Taste hält an): `;
    let rest = sekunden;
    let uhr: ReturnType<typeof setInterval> | undefined;
    const schluss = (antwort: string) => {
      angehalten();
      zeile.close();
      fertig(antwort.trim());
    };
    function angehalten() {
      if (!uhr) return;
      clearInterval(uhr);
      uhr = undefined;
      eingabe.removeListener("keypress", beiTaste);
    }
    function beiTaste() {
      angehalten();
      zeile.setPrompt(`${frage}: `);
      // `true` behaelt, was schon getippt ist.
      zeile.prompt(true);
    }
    zeile.question(mitRest(rest), schluss);
    eingabe.on("keypress", beiTaste);
    uhr = setInterval(() => {
      rest -= 1;
      if (rest > 0) {
        zeile.setPrompt(mitRest(rest));
        zeile.prompt(true);
        return;
      }
      ausgabe.write("\n");
      schluss("");
    }, taktMs);
  });
}
