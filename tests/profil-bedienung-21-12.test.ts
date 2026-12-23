import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

import { tooltipGroesse, tooltipLage } from "@/lib/foundation/tooltip-im-bild";

const fenster = { breite: 1920, hoehe: 1080 };
const rahmen = (left: number, top: number, b = 60, h = 24) => ({ left, top, right: left + b, bottom: top + h });

describe("Tooltips bleiben im Bild (Chris 21.12.)", () => {
  it("klappt unten am Rand nach oben", () => {
    expect(tooltipLage(rahmen(900, 1050), "Ein kurzer Hinweis", fenster).vertikal).toBe("oben");
    expect(tooltipLage(rahmen(900, 400), "Ein kurzer Hinweis", fenster).vertikal).toBe("unten");
  });
  it("richtet sich an den seitlichen Rändern nach innen aus", () => {
    expect(tooltipLage(rahmen(2, 300, 20), "Ein längerer Hinweistext, der breit wird und mehrere Zeilen braucht", fenster).horizontal).toBe("start");
    expect(tooltipLage(rahmen(1900, 300, 18), "Ein längerer Hinweistext, der breit wird und mehrere Zeilen braucht", fenster).horizontal).toBe("ende");
    expect(tooltipLage(rahmen(900, 300), "Hinweis", fenster).horizontal).toBe("mitte");
  });
  it("schätzt längere Texte höher", () => {
    expect(tooltipGroesse("x".repeat(200)).hoehe).toBeGreaterThan(tooltipGroesse("x").hoehe);
    expect(tooltipGroesse("x".repeat(400)).breite).toBeLessThanOrEqual(260);
  });
  it("die Shell hängt den Baustein ein, das CSS kennt die Lagen", () => {
    expect(readFileSync("app/foundation/shell/FoundationShell.tsx", "utf8")).toContain("useTooltipImBild()");
    const css = readFileSync("components/foundation/broadcast/broadcast.css", "utf8");
    for (const lage of ['data-tip-v="oben"', 'data-tip-h="start"', 'data-tip-h="ende"']) expect(css).toContain(lage);
  });
});

describe("Spielerprofil: Bedienung (Chris 21.12.)", () => {
  const netz = readFileSync("app/foundation/spielerprofil/start/StartSaeulen.tsx", "utf8");
  const seite = readFileSync("app/foundation/spielerprofil/SpielerprofilSeite.tsx", "utf8");

  it("Disziplinen: Netz ist Standard, keine Hinweise neben BALKEN/NETZ", () => {
    expect(netz).toContain('useState<NetzAnsicht>("netz")');
    expect(netz).not.toMatch(/<SkalaSchild/);
    expect(netz).not.toContain("sps-mitte");
  });
  it("Kopfzeile in allen Reitern gleich: keine Skala-Wahl, keine Vergleichswahl, kein Zustand (Chris 23.12.)", () => {
    expect(seite).not.toContain("Absolut");
    expect(seite).not.toContain('data-testid="spielerprofil-skala"');
    expect(seite).not.toContain("spielerprofil-vergleich-wahl");
    expect(seite).not.toContain('data-testid="spielerprofil-zustand"');
    expect(seite).toContain("KlubSprung.Provider");
  });
  it("maximales Potenzial nur ohne Vergleich und nur bei voll aufgedeckten Obergrenzen", () => {
    const netzQuelle = readFileSync("app/foundation/spielerprofil/start/StartNetz.tsx", "utf8");
    expect(netzQuelle).toContain("!gegnerSeite ? maxEignungJeDisziplin");
    const modul = readFileSync("lib/foundation/disziplin-max-potenzial.ts", "utf8");
    expect(modul).toContain("!zeile.ceilingRevealed");
  });
  it("Zurück führt ins Herkunfts-Menü: neuer History-Eintrag, außer beim Blättern im Profil", () => {
    const shell = readFileSync("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx", "utf8");
    expect(shell).toContain('push: options?.push ?? (activeView as string) !== "playerProfile"');
  });
  it("Entwicklung zeigt Stufenfarben, der Verkaufswert (VK) steht nirgends mehr in der Akte (vkWeg, #2907)", () => {
    expect(readFileSync("app/foundation/spielerprofil/entwicklung/AttributTabelle.tsx", "utf8")).toContain("AttributWert");
    expect(readFileSync("app/foundation/spielerprofil/TabVertrag.tsx", "utf8")).not.toContain("VerkaufswertMitVeraenderung");
    expect(readFileSync("app/foundation/spielerprofil/SpielerKurzprofilTabs.tsx", "utf8")).not.toContain("VerkaufswertMitVeraenderung");
  });
  it("Spielerliste: nur der Name öffnet das Profil, die Zeile wählt", () => {
    const liste = readFileSync("app/foundation/spieler-modern/SpielerModern.tsx", "utf8");
    expect(liste).toContain("<NamenLink");
    expect(liste).toContain("onClick={() => setGewaehlt(z.id)}");
  });
});
