/**
 * Was ein Spieler gelernt hat (Anzeige). Gelost aus der Saat des Spiels und dem Alter BEIM SPIELSTART, steht damit fest.
 * Lernen, Umskillen und Ausbauten aendern kommen spaeter und legen dann eigene Eintraege in den Spielstand.
 */
import { skillHash, type SkillBaumStempel } from "@/lib/resolve/skill-baum-regel";
import { NEBENPFAD_SKILLS } from "@/lib/skills/nebenpfad-daten";
import { SKILL_BAEUME, type SkillBaum, type SkillKnoten } from "@/lib/skills/skill-baum-daten";

export type SkillZustand = "gelernt" | "als-naechstes" | "offen" | "ruht";

export type SkillStand = {
  baum: SkillBaum;
  hauptPfad: 0 | 1 | 2;
  /** Gelernte Knoten je Pfad (0 bis 4). */
  stufen: [number, number, number];
  neben: { unterklasse: string; knoten: SkillKnoten[]; stufe: number };
  /** Vorgewaehlter Ausbau je gelerntem aktivem Skill. */
  ausbauten: Record<string, number>;
};

/** Start nach Alter (Konzept): bis 20 ein Skill, bis 23 zwei, bis 26 drei, ab 27 auch die Ulti. */
export function startStufe(alterBeimStart: number): number {
  if (alterBeimStart <= 20) return 1;
  if (alterBeimStart <= 23) return 2;
  if (alterBeimStart <= 26) return 3;
  return 4;
}

function nebenKnoten(unterklasse: string): SkillKnoten[] {
  return (NEBENPFAD_SKILLS[unterklasse] ?? []).map(([name, text, bild]) => ({ name, text, bild, art: "aktiv", dauer: 8, werte: [], sets: [], ausbauten: [] }));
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
  const hauptPfad = los("pfad", 3) as 0 | 1 | 2;
  const alterStart = args.alter == null ? 24 : args.alter - Math.max(0, args.saison - args.stempel.abSaison);
  const stufen: [number, number, number] = [0, 0, 0];
  stufen[hauptPfad] = startStufe(alterStart);

  const weitere = args.unterklassen.slice(1).filter((u) => u !== baum.unterklasse && NEBENPFAD_SKILLS[u]);
  const neben = weitere.length
    ? (() => {
        const unterklasse = weitere[los("neben", weitere.length)];
        return { unterklasse, knoten: nebenKnoten(unterklasse), stufe: 0 };
      })()
    : (() => {
        // Nur eine Unterklasse: zweiter Pfad aus ihr (Konzept).
        const pfad = baum.pfade[(hauptPfad + 1 + los("neben", 2)) % 3];
        return { unterklasse: pfad.name, knoten: pfad.knoten.slice(0, 2), stufe: 0 };
      })();

  const ausbauten: Record<string, number> = {};
  for (const knoten of baum.pfade[hauptPfad].knoten.slice(0, stufen[hauptPfad])) {
    if (knoten.ausbauten.length) ausbauten[knoten.name] = los(`ausbau:${knoten.name}`, knoten.ausbauten.length);
  }
  return { baum, hauptPfad, stufen, neben, ausbauten };
}

export function pfadZustand(stand: SkillStand, pfad: number, stufe: number): SkillZustand {
  if (pfad !== stand.hauptPfad) return stufe < stand.stufen[pfad] ? "ruht" : "offen";
  if (stufe < stand.stufen[pfad]) return "gelernt";
  return stufe === stand.stufen[pfad] ? "als-naechstes" : "offen";
}

export function nebenZustand(stand: SkillStand, stufe: number): SkillZustand {
  if (stufe < stand.neben.stufe) return "gelernt";
  return stufe === stand.neben.stufe ? "als-naechstes" : "offen";
}

/** Die drei Sets, von der Assistentin vorgewaehlt. Kampf: Erkennung, zwei Skills, Ulti. Tempo und Kreativ: hoechstens zwei passende. */
export function skillSets(stand: SkillStand): { kampf: SkillKnoten[]; tempo: SkillKnoten[]; kreativ: SkillKnoten[]; ulti: boolean } {
  const haupt = stand.baum.pfade[stand.hauptPfad].knoten;
  const stufe = stand.stufen[stand.hauptPfad];
  const gelernt = [...haupt.slice(0, Math.min(3, stufe)), ...stand.neben.knoten.slice(0, stand.neben.stufe)];
  const ulti = stufe > 3;
  const aktivZuerst = [...gelernt].sort((a, b) => b.ausbauten.length - a.ausbauten.length);
  return {
    kampf: [stand.baum.erkennung, ...aktivZuerst.slice(0, 2), ...(ulti ? [haupt[3]] : [])],
    tempo: gelernt.filter((s) => s.sets.includes("tempo")).slice(0, 2),
    kreativ: gelernt.filter((s) => s.sets.includes("kreativ")).slice(0, 2),
    ulti,
  };
}
