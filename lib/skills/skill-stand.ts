/**
 * Was ein Spieler gelernt hat (Anzeige). Ein Baum mit drei Aesten (Chris 02.01.: aus mehreren Unterklassen kombinieren, der erste Skill
 * jedes Asts ist von Anfang an frei). Mitte: ein gezogener Pfad der Haupt-Unterklasse mit Ulti; links und rechts je eine weitere
 * Unterklasse, sonst weitere Pfade der eigenen. Gelost aus der Saat des Spiels und dem Alter BEIM SPIELSTART, steht damit fest.
 */
import { skillHash, type SkillBaumStempel } from "@/lib/resolve/skill-baum-regel";
import { AST_SKILLS } from "@/lib/skills/nebenpfad-daten";
import { SKILL_BAEUME, type SkillBaum, type SkillKnoten } from "@/lib/skills/skill-baum-daten";

export type SkillZustand = "gelernt" | "als-naechstes" | "offen";

export type SkillAst = {
  /** Unterklasse, aus der der Ast kommt. */
  quelle: string;
  /** Pfadname, wenn der Ast ein Pfad eines Baums ist. */
  pfad: string | null;
  /** Nur die Mitte (Haupt-Unterklasse) hat die Ulti. */
  haupt: boolean;
  knoten: SkillKnoten[];
  /** Gelernte Knoten von unten. */
  stufe: number;
};

export type SkillStand = {
  baum: SkillBaum;
  /** Reihenfolge wie im Bild: links, Mitte, rechts. */
  aeste: [SkillAst, SkillAst, SkillAst];
  /** Vorgewaehlter Ausbau je gelerntem aktivem Skill. */
  ausbauten: Record<string, number>;
};

/** Start nach Alter, nur fuer den mittleren Ast: bis 20 ein Skill, bis 23 zwei, bis 26 drei, ab 27 auch die Ulti. */
export function startStufe(alterBeimStart: number): number {
  if (alterBeimStart <= 20) return 1;
  if (alterBeimStart <= 23) return 2;
  if (alterBeimStart <= 26) return 3;
  return 4;
}

export function skillStandFuer(args: {
  stempel: SkillBaumStempel;
  playerId: string;
  unterklassen: readonly string[];
  /** Alter in der laufenden Saison; ohne Angabe zaehlt ein mittleres Alter. */
  alter: number | null;
  saison: number;
}): SkillStand | null {
  const baum = SKILL_BAEUME[args.unterklassen[0] ?? ""];
  if (!baum) return null;
  const los = (zweck: string, n: number) => skillHash(`${args.stempel.saat}:${args.playerId}:${zweck}`) % n;
  const alterStart = args.alter == null ? 24 : args.alter - Math.max(0, args.saison - args.stempel.abSaison);
  const erster = los("pfad", 3);
  const pfadAst = (i: number, haupt: boolean): SkillAst => {
    const pfad = baum.pfade[i % 3];
    return { quelle: baum.unterklasse, pfad: pfad.name, haupt, knoten: haupt ? [...pfad.knoten] : pfad.knoten.slice(0, 3), stufe: haupt ? startStufe(alterStart) : 1 };
  };
  const weitere: SkillAst[] = [...new Set(args.unterklassen.slice(1))]
    .filter((u) => u !== baum.unterklasse && AST_SKILLS[u])
    .slice(0, 2)
    .map((u) => ({
      quelle: u,
      pfad: null,
      haupt: false,
      knoten: AST_SKILLS[u].map(([name, text, bild]): SkillKnoten => ({ name, text, bild, art: "aktiv", dauer: 8, werte: [], sets: [], ausbauten: [] })),
      stufe: 1,
    }));
  const seiten = [...weitere, pfadAst(erster + 1, false), pfadAst(erster + 2, false)].slice(0, 2);
  const aeste: SkillStand["aeste"] = [seiten[0], pfadAst(erster, true), seiten[1]];

  const ausbauten: Record<string, number> = {};
  for (const ast of aeste) {
    for (const knoten of ast.knoten.slice(0, ast.stufe)) {
      if (knoten.ausbauten.length) ausbauten[knoten.name] = los(`ausbau:${knoten.name}`, knoten.ausbauten.length);
    }
  }
  return { baum, aeste, ausbauten };
}

export function astZustand(stand: SkillStand, ast: number, stufe: number): SkillZustand {
  if (stufe < stand.aeste[ast].stufe) return "gelernt";
  return stufe === stand.aeste[ast].stufe ? "als-naechstes" : "offen";
}

/** Die drei Sets, von der Assistentin vorgewaehlt. Kampf: Erkennung, je ein Skill aus der Mitte und einem Seitenast, dazu die Ulti. */
export function skillSets(stand: SkillStand): { kampf: SkillKnoten[]; tempo: SkillKnoten[]; kreativ: SkillKnoten[]; ulti: boolean } {
  const [links, mitte, rechts] = stand.aeste;
  const gelernt = (ast: SkillAst) => ast.knoten.slice(0, Math.min(3, ast.stufe));
  const alle = [mitte, links, rechts].flatMap(gelernt);
  const ulti = mitte.stufe > 3;
  const ausMitte = [...gelernt(mitte)].sort((a, b) => b.ausbauten.length - a.ausbauten.length)[0];
  const ausSeite = gelernt(links)[0] ?? gelernt(rechts)[0];
  return {
    kampf: [stand.baum.erkennung, ausMitte, ausSeite, ...(ulti ? [mitte.knoten[3]] : [])].filter(Boolean),
    tempo: alle.filter((s) => s.sets.includes("tempo")).slice(0, 2),
    kreativ: alle.filter((s) => s.sets.includes("kreativ")).slice(0, 2),
    ulti,
  };
}

export type SkillWahl = { quelle: string; moeglichkeiten: Array<{ name: string | null; imBaum: boolean }> };

/**
 * Was sich in den Baum setzen laesst (Chris 02.01.: jede Unterklasse hat drei Moeglichkeiten, alle frei mischbar). `name: null` = noch
 * nicht ausgearbeitet. Waehlen kommt spaeter; die Anzeige zeigt nur, was gerade drin ist.
 */
export function skillMoeglichkeiten(stand: SkillStand, unterklassen: readonly string[]): SkillWahl[] {
  const drin = (quelle: string, name: string) => stand.aeste.some((a) => a.quelle === quelle && (a.pfad ?? a.knoten[0].name) === name);
  return [...new Set(unterklassen)].slice(0, 3).map((quelle) => {
    const namen = SKILL_BAEUME[quelle] ? SKILL_BAEUME[quelle].pfade.map((p) => p.name) : AST_SKILLS[quelle] ? [AST_SKILLS[quelle][0][0]] : [];
    return { quelle, moeglichkeiten: [0, 1, 2].map((i) => ({ name: namen[i] ?? null, imBaum: namen[i] != null && drin(quelle, namen[i]) })) };
  });
}
