/**
 * DIE TAFEL „VOR DEM ANPFIFF“ KOMMT NUR NOCH, WO SIE ETWAS AUFHÄLT ODER WARNT.
 *
 * VORGESCHICHTE: Chris meldete, die Infotafel komme nur am ersten Spieltag. Sie wurde auf „vor jedem Spieltag“ gestellt
 * (auch bei vollzähliger Liga). Am 18.12. hat Chris sie als überflüssig bezeichnet („der Screen ist überflüssig“): ist die ganze
 * Liga bereit, geht es nach der Abgabe direkt in die Arena, wo sofort die Duell-Aufstellung steht und die Arena dahinter lädt.
 *
 * Die Tafel bleibt (a) solange Teams noch nicht bereit sind (Warten auf die Liga, Taktik öffnen) und (b) vor dem Spieltag,
 * der die Kaufphase schließt (Ansage vor einer unumkehrbaren Handlung, s. kaufphasen-warnung.ts).
 *
 * Der Test prüft die REGEL, nicht das Markup.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Die Bedingung aus `DisciplineStageArena.tsx` als reine Funktion nachgebaut. Bewusst hier und
 * nicht im Produktivcode: die Arena ist eine große Client-Komponente, und diese fünf Flags sind
 * genau das, worauf es ankommt. Ändert sich die Regel dort, muss sie hier mitwandern — das ist der
 * Sinn des Falls.
 */
function zeigeInfotafel(input: {
  mode: "real" | "random";
  devMode: boolean;
  weggeklickt: boolean;
  spieltagGebucht: boolean;
  disziplinenGelaufen: number;
  ligaNichtBereit: boolean;
  kaufphaseSchliesst: boolean;
}): boolean {
  return (
    input.mode === "real" &&
    !input.devMode &&
    !input.weggeklickt &&
    !input.spieltagGebucht &&
    input.disziplinenGelaufen === 0 &&
    (input.ligaNichtBereit || input.kaufphaseSchliesst)
  );
}

const BASIS = {
  mode: "real" as const,
  devMode: false,
  weggeklickt: false,
  spieltagGebucht: false,
  disziplinenGelaufen: 0,
  ligaNichtBereit: true,
  kaufphaseSchliesst: false,
};

describe("Tafel „Vor dem Anpfiff“", () => {
  it("entfällt, wenn die ganze Liga bereit ist: nach der Abgabe geht es direkt in die Arena (Chris 18.12.)", () => {
    expect(zeigeInfotafel({ ...BASIS, ligaNichtBereit: false })).toBe(false);
  });

  it("bleibt, solange Teams nicht bereit sind (Warten auf die Liga)", () => {
    expect(zeigeInfotafel(BASIS)).toBe(true);
  });

  it("bleibt vor dem Spieltag, der die Kaufphase schließt, auch bei bereiter Liga", () => {
    expect(zeigeInfotafel({ ...BASIS, ligaNichtBereit: false, kaufphaseSchliesst: true })).toBe(true);
  });

  it("verschwindet, sobald der Spieltag gebucht ist", () => {
    expect(zeigeInfotafel({ ...BASIS, spieltagGebucht: true })).toBe(false);
  });

  it("verschwindet, sobald eine Disziplin gelaufen ist", () => {
    expect(zeigeInfotafel({ ...BASIS, disziplinenGelaufen: 1 })).toBe(false);
  });

  it("bleibt weg, wenn sie weggeklickt wurde — sonst landet man beim Zurückwechseln wieder darauf", () => {
    expect(zeigeInfotafel({ ...BASIS, weggeklickt: true })).toBe(false);
  });

  it("stört den Dev-/Test-Modus nicht", () => {
    expect(zeigeInfotafel({ ...BASIS, devMode: true })).toBe(false);
    expect(zeigeInfotafel({ ...BASIS, mode: "random" })).toBe(false);
  });
});

describe("Quelltext-Wächter: der Produktivcode folgt derselben Regel", () => {
  const arena = readFileSync(join(process.cwd(), "app/foundation/discipline-stage/DisciplineStageArena.tsx"), "utf8");
  const host = readFileSync(join(process.cwd(), "app/foundation/battle-arena/FoundationBattleArenaHost.tsx"), "utf8");

  it("showPreMatchday verlangt eine blockierte Liga oder die Kaufphasen-Ansage", () => {
    const block = arena.slice(arena.indexOf("const showPreMatchday ="), arena.indexOf("const showPreMatchday =") + 400);
    expect(block).toContain("preMatchdayNoetig");
    expect(arena).toContain("const preMatchdayNoetig = arenaStartBlockedByLineups || kaufphaseSchliesstMitDiesemSpieltag != null;");
  });

  it("die Arena zeigt die Aufstellung auch beim Laden: Vorstellung hat Vorrang vor dem Ladebild", () => {
    const block = host.slice(host.indexOf("const vorraumPhase"), host.indexOf("const vorraumPhase") + 420);
    expect(block.indexOf('"vorstellung"')).toBeLessThan(block.indexOf('"laden"', block.indexOf('? "vorstellung"')));
    expect(host).toContain("bereit={arenaGeladen}");
    expect(host).toContain("if (arenaGeladen) setVorstellungErledigt(true);");
  });
});
