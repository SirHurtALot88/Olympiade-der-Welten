/**
 * DIE TAFEL „VOR DEM ANPFIFF“ KOMMT NUR NOCH, WO SIE ETWAS AUFHÄLT ODER WARNT.
 *
 * VORGESCHICHTE: Chris meldete, die Infotafel komme nur am ersten Spieltag. Sie wurde auf „vor jedem Spieltag“ gestellt
 * (auch bei vollzähliger Liga). Am 18.12. hat Chris sie als überflüssig bezeichnet („der Screen ist überflüssig“): ist die ganze
 * Liga bereit, geht es nach der Abgabe direkt in die Arena, wo sofort die Duell-Aufstellung steht und die Arena dahinter lädt.
 *
 * Seit 25.12. („wofür soll der screen noch sein? wenn danach eh noch laden kommt“) bleibt die Tafel nur, solange ein MENSCH
 * fehlt (eigene Taktik offen oder ein Mitspieler). Fehlen nur KI-Aufstellungen, lädt der Vorraum. Die Ansage vor dem Spieltag,
 * der die Kaufphase schließt (s. kaufphasen-warnung.ts), steht in der Abgabe-Rückfrage der Einsatzliste und im Vorraum.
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
  menschFehlt: boolean;
}): boolean {
  return (
    input.mode === "real" &&
    !input.devMode &&
    !input.weggeklickt &&
    !input.spieltagGebucht &&
    input.disziplinenGelaufen === 0 &&
    input.menschFehlt
  );
}

const BASIS = {
  mode: "real" as const,
  devMode: false,
  weggeklickt: false,
  spieltagGebucht: false,
  disziplinenGelaufen: 0,
  menschFehlt: true,
};

describe("Tafel „Vor dem Anpfiff“", () => {
  it("entfällt allein mit abgegebener Taktik: „Arena starten“ führt direkt in den Vorraum (Chris 25.12.)", () => {
    expect(zeigeInfotafel({ ...BASIS, menschFehlt: false })).toBe(false);
  });

  it("bleibt, solange ein Mensch fehlt (eigene Taktik oder Mitspieler)", () => {
    expect(zeigeInfotafel(BASIS)).toBe(true);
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

  it("showPreMatchday verlangt einen fehlenden Menschen; die Kaufphasen-Ansage steht in der Aufstellung", () => {
    const block = arena.slice(arena.indexOf("const showPreMatchday ="), arena.indexOf("const showPreMatchday =") + 400);
    expect(block).toContain("preMatchdayNoetig");
    expect(arena).toContain("const preMatchdayNoetig = wartetAufMenschen || (arenaStartBlockedByLineups && !isBattleModeSave(gameState));");
    // Stellt nur noch die KI auf, startet die Arena nicht mit halbem Feld: der Vorraum bleibt im Ladezustand.
    expect(arena).toContain("battleArenaSpieltag && !kiStelltNochAuf");
    const vorraum = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaVorraum.tsx"), "utf8");
    expect(vorraum).toContain("kaufphasenAnsage(gameState, ownTeamId)");
    expect(vorraum).toContain("arena-vorstellung-kaufwarnung");
  });

  it("die Arena-Dateien (Host-Modul, Motor) laden schon beim Betreten der Arena, nicht erst nach dem Vorlauf", () => {
    const block = arena.slice(arena.indexOf("ladeBattleArenaHost().catch"), arena.indexOf("ladeBattleArenaHost().catch") + 300);
    expect(block).toContain("vorladeArenaDateien()");
    expect(arena).toContain('!(mode === "real" && !devMode)');
  });

  it("in der Battle Arena lädt kein Vorab-Download aller Teams (Porträts, Logos) neben der Arena", () => {
    const block = arena.slice(arena.indexOf("if (battleModusArena || !saveId"), arena.indexOf("if (battleModusArena || !saveId") + 200);
    expect(block).toContain("nativeTeams.length === 0");
  });

  it("die Arena zeigt die Aufstellung auch beim Laden: Vorstellung hat Vorrang vor dem Ladebild", () => {
    const block = host.slice(host.indexOf("const vorraumPhase"), host.indexOf("const vorraumPhase") + 420);
    expect(block.indexOf('"vorstellung"')).toBeLessThan(block.indexOf('"laden"', block.indexOf('? "vorstellung"')));
    expect(host).toContain("bereit={arenaGeladen}");
    expect(host).toContain("if (arenaGeladen) setVorstellungErledigt(true);");
  });

  it("„Zur Arena“ ist während des Ladens kein toter Klick: Klick und Enter werden vorgemerkt (Chris 19.12.)", () => {
    const vorraum = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaVorraum.tsx"), "utf8");
    expect(vorraum).toContain("setVorgemerkt(true)");
    expect(vorraum).toContain("vormerkStand");
    // der Knopf ist beim Laden nicht mehr `disabled`
    const knopf = vorraum.slice(vorraum.indexOf('data-testid="arena-vorstellung-start"'), vorraum.indexOf('data-testid="arena-vorstellung-start"') + 400);
    expect(knopf).not.toContain("disabled={!bereit}");
  });
});
