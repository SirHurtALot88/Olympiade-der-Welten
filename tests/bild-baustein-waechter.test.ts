/**
 * BILD-BAUSTEIN-WÄCHTER (Chris, 19.12.: "hier fehlen öfters mal die Bilder", "Logo fehlt", Fehlerklasse 5 in docs/design/fehlerklassen-19-12.md).
 * 1. Spielerporträts und Teamlogos werden nie als rohes <img> ohne Ersatz gezeichnet, sondern über `OptimizedMediaImage`,
 *    `GrossesPortraet` oder `PlayerPortrait` (Kürzel-Ersatz). Altlasten je Datei in scripts/bild-baustein-altlasten.json, die Zahl darf nur sinken.
 * 2. Die Rechenstellen für Logo- und Porträt-Adressen gibt es nur in lib/data/mediaAssets.ts (eine zweite Kopie ließ die 8 neuen Teams ohne Wappen).
 * 3. Jedes Team des Standardspiels hat eine Logo-Datei, und die Rechenstelle findet sie auch ohne `logoPath` im Spielstand.
 * Von Hand: node scripts/bild-baustein-waechter.mjs (--altlasten-schreiben nur, wenn eine Altlast bewusst bleibt; im PR nennen).
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-ignore reines JS-Modul ohne Typen
import { pruefeAlles, pruefeBilder, pruefeKopien, zaehleJeDatei } from "../scripts/lib/bild-baustein.mjs";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { kleinesTeamLogoDateiname } from "@/lib/data/team-logo-klein";

type Fund = { datei: string; zeile: number; quelle?: string; name?: string };

describe("Bild-Baustein-Wächter: die Prüfung selbst", () => {
  const bilder = (q: string) => (pruefeBilder("x.tsx", q) as Fund[]).length;
  it("rohes <img> mit Porträt- oder Logo-Quelle ist ein Fund", () => {
    expect(bilder(`export const A = () => <img src={team.logoSrc} alt="" />;`)).toBe(1);
    expect(bilder(`export const A = () => <img src={portrait.thumbSrc} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />;`)).toBe(1);
    expect(bilder(`export const A = ({ portrait }) => { const src = portrait.src; return <img src={src} alt="" />; };`)).toBe(1);
  });
  it("Bilder ohne Spieler-/Logo-Bezug und Bausteine sind kein Fund", () => {
    expect(bilder(`export const A = () => <img src={disziplinIcon} alt="" />;`)).toBe(0);
    expect(bilder(`export const A = () => <OptimizedMediaImage src={logo.src} alt="" className="" />;`)).toBe(0);
    expect(bilder(`export const A = () => <img src={logo.src} alt="" onError={() => setFehler(true)} />;`)).toBe(0);
  });
  it("eine zweite Kopie der Logo-Rechenstelle ist ein Fund, in mediaAssets.ts nicht", () => {
    const kopie = `function getTeamLogoModel(team) { return { src: team.logoPath }; }`;
    expect((pruefeKopien("lib/foo.ts", kopie) as Fund[]).map((f) => f.name)).toEqual(["getTeamLogoModel"]);
    expect(pruefeKopien("lib/data/mediaAssets.ts", kopie)).toEqual([]);
  });
});

describe("Bild-Baustein-Wächter: alle Seiten im Quelltext", () => {
  const { bilder, kopien } = pruefeAlles(process.cwd()) as { bilder: Fund[]; kopien: Fund[] };
  const alt = (JSON.parse(readFileSync("scripts/bild-baustein-altlasten.json", "utf8")) as { dateien: Record<string, number> }).dateien;

  it("kein neues rohes <img> für Spielerporträt oder Teamlogo", () => {
    const jetzt = zaehleJeDatei(bilder) as Record<string, number>;
    const neu = Object.entries(jetzt).filter(([datei, n]) => n > (alt[datei] ?? 0));
    const text = neu.map(([datei, n]) => `  ${datei}: ${n} statt ${alt[datei] ?? 0}`).join("\n");
    expect(
      neu,
      `Neue rohe Spieler-/Logo-Bilder (Regel: scripts/lib/bild-baustein.mjs):\n${text}\n` +
        `Nimm OptimizedMediaImage (Kürzel-Ersatz) oder GrossesPortraet (großes Porträt, 1024er) statt <img>.`,
    ).toEqual([]);
  });

  it("behobene Altlasten: Liste darf nur schrumpfen (nur Hinweis)", () => {
    const jetzt = zaehleJeDatei(bilder) as Record<string, number>;
    const besser = Object.entries(alt).filter(([datei, n]) => (jetzt[datei] ?? 0) < n);
    if (besser.length) console.log(`${besser.length} Dateien haben weniger rohe Bilder, bitte scripts/bild-baustein-altlasten.json neu schreiben.`);
    expect(besser.length).toBeGreaterThanOrEqual(0);
  });

  it("Logo- und Porträt-Adressen werden nur in lib/data/mediaAssets.ts berechnet", () => {
    expect(kopien.map((k) => `${k.datei}:${k.zeile} ${k.name}`)).toEqual([]);
  });
});

describe("Bild-Baustein-Wächter: Teamlogos des Standardspiels", () => {
  const teams = JSON.parse(readFileSync("data/source/teams.json", "utf8")) as Array<{ teamId: string; name: string }>;

  it("jedes Team hat eine Logo-Datei unter public/team-logos", () => {
    const ohne = teams.filter((t) => !existsSync(`public/team-logos/${t.teamId}.jpg`)).map((t) => t.teamId);
    expect(ohne).toEqual([]);
  });

  it("die Rechenstelle liefert auch ohne logoPath im Spielstand die statische Datei (die 8 neuen Teams haben keinen logoPath)", () => {
    const quelle = (teamId: string, name: string, variant?: "full") => getTeamLogoModel({ teamId, name, logoPath: null }, { variant }).src;
    const ohne = teams
      .filter((t) => quelle(t.teamId, t.name) !== `/team-logos/klein/${t.teamId}.webp` || quelle(t.teamId, t.name, "full") !== `/team-logos/${t.teamId}.jpg`)
      .map((t) => t.teamId);
    expect(ohne).toEqual([]);
  });

  it("jedes Wappen hat seine kleine Fassung (npm run team-logos:index)", () => {
    const dateien = JSON.parse(readFileSync("data/generated/team-logo-files.json", "utf8")) as string[];
    const ohne = dateien.filter((d) => !existsSync(`public/team-logos/klein/${kleinesTeamLogoDateiname(d)}`));
    expect(ohne).toEqual([]);
  });
});
