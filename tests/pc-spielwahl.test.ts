import { PassThrough, Writable } from "node:stream";

import { describe, expect, it } from "vitest";

import { frageMitCountdown, vorschlagFuer } from "@/lib/pc-abgleich/spielwahl";

const spiele = [
  { saveId: "web", zuletztGewaehlt: true },
  { saveId: "pc", zuletztGewaehlt: false },
];

function konsole() {
  const eingabe = new PassThrough();
  let text = "";
  const ausgabe = new Writable({
    write(stueck, _kodierung, fertig) {
      text += String(stueck);
      fertig();
    },
  });
  return { eingabe, ausgabe, gezeigt: () => text };
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("Welches Spiel? am PC", () => {
  it("nimmt den zuletzt am PC gespielten Stand, beim ersten Mal den der Website", () => {
    expect(vorschlagFuer(spiele, { amPc: "pc" })?.saveId).toBe("pc");
    expect(vorschlagFuer(spiele, {})?.saveId).toBe("web");
    expect(vorschlagFuer(spiele, { amPc: "geloescht" })?.saveId).toBe("web");
    expect(vorschlagFuer(spiele, { gewuenscht: "web", amPc: "pc" })?.saveId).toBe("web");
  });

  it("geht ohne Eingabe von selbst weiter", async () => {
    const k = konsole();
    await expect(frageMitCountdown({ frage: "Nummer", sekunden: 3, taktMs: 10, ...k })).resolves.toBe("");
    expect(k.gezeigt()).toContain("weiter in 1 s");
  });

  it("wartet nach einer Taste und nimmt die getippte Nummer", async () => {
    const k = konsole();
    let antwort: string | null = null;
    const laeuft = frageMitCountdown({ frage: "Nummer", sekunden: 3, taktMs: 20, ...k }).then((a) => (antwort = a));
    k.eingabe.write("2");
    await pause(150);
    expect(antwort).toBeNull();
    k.eingabe.write("\r");
    await laeuft;
    expect(antwort).toBe("2");
  });

  it("Enter nimmt sofort die Vorgabe", async () => {
    const k = konsole();
    const laeuft = frageMitCountdown({ frage: "Nummer", sekunden: 30, ...k });
    k.eingabe.write("\r");
    await expect(laeuft).resolves.toBe("");
  });
});
