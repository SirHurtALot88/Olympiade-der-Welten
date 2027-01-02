/**
 * ROLLEN IM TIME TRIAL (02.01., Stempel `rennRollen`, docs/regeln/zeitfahren-rollen.md). EINE Quelle fuer Anzeige (Rollen-Bildschirm) und Uebergabe an den
 * Motor (arena-aufstellung-adapter): gezeigt = gerechnet. Fehlt eine Wahl, gilt `schlageRollenVor`; niemand muss klicken.
 */
import type { GrundtaktikDef, RolleDef, RollenWahlen } from "@/lib/rollen/rollen-plan";

export const ZF_ROLLEN: readonly RolleDef[] = [
  { id: "kapitaen", name: "Kapitän", zeichen: "♛", farbe: "#f0c04a", tut: "Spart hinter seinen Helfern und greift einmal richtig an.", bringt: "Viele Punkte ganz vorn.", kostet: "Ohne Helfer wenig Vorteil.", passt: "überall im Feld" },
  { id: "helfer", name: "Helfer", zeichen: "🛡", farbe: "#5fd6a0", tut: "Fährt vor einem Mitspieler im Wind.", bringt: "Der andere spart Puste und greift später an.", kostet: "Eigene Puste, Zeit und Plätze.", passt: "stark im Flachen, am Berg kaum", brauchtZiel: true },
  { id: "bergfahrer", name: "Bergfahrer", zeichen: "▲", farbe: "#f0746a", tut: "Spart im Flachen und greift am Anstieg an.", bringt: "Hängt am Berg andere ab.", kostet: "Greift im Flachen fast nie an.", passt: "Berg" },
  { id: "ausreisser", name: "Ausreißer", zeichen: "»", farbe: "#ff9a4d", tut: "Fährt früh allein weg.", bringt: "Großer Vorsprung, wenn das Feld zögert.", kostet: "Allein im Wind; wird er gestellt, ist er leer.", passt: "unruhiges Feld" },
  { id: "sprinter", name: "Sprinter", zeichen: "⚡", farbe: "#8fe07a", tut: "Bleibt ruhig im Feld und zieht kurz vor dem Ziel an.", bringt: "Überholt am Ende viele.", kostet: "Greift vorher nicht an; am Berg schnell abgehängt.", passt: "flaches Ziel" },
  { id: "spezialist", name: "Spezialist", zeichen: "◆", farbe: "#c9a4ff", tut: "Nutzt Pflaster und Dirt zum Angriff.", bringt: "Schneller, wo andere wackeln.", kostet: "Sonst kein Vorteil.", passt: "Pflaster, Dirt" },
  { id: "frei", name: "Freie Fahrt", zeichen: "○", farbe: "#9aa6bd", tut: "Entscheidet selbst.", bringt: "Passt immer zum Charakter.", kostet: "Du weißt nicht, was kommt.", passt: "überall" },
];

export const ZF_ROLLEN_IDS: ReadonlySet<string> = new Set(ZF_ROLLEN.map((r) => r.id));

export const ZF_GRUNDTAKTIKEN: readonly GrundtaktikDef[] = [
  { id: "kapitaen", name: "Alles für den Kapitän", tut: "Die nächststarken Fahrer helfen dem Kapitän.", bringt: "Der Kapitän greift frischer an.", kostet: "Die Helfer verlieren Plätze." },
  { id: "ausgeglichen", name: "Ausgeglichen", tut: "Ein Helfer für den Kapitän, der Rest fährt nach seiner Stärke.", bringt: "Mehrere Wege zu Punkten.", kostet: "Der Kapitän hat weniger Schutz." },
  { id: "angriff", name: "Auf Angriff", tut: "Keine Helfer, jeder greift dort an, wo er stark ist.", bringt: "Viele Angriffe.", kostet: "Keiner spart für den anderen." },
];

export type GrundtaktikId = "kapitaen" | "ausgeglichen" | "angriff";

export const istGrundtaktik = (wert: unknown): wert is GrundtaktikId => ZF_GRUNDTAKTIKEN.some((g) => g.id === wert);

/** Die Sub-Skills der Rundfahrt: dieselbe Mischung wie `BAHN_ART["time-trial"].rezept` im Motor (ein Test haelt beide gleich). */
export const ZF_SKILL_REZEPT = {
  berg: { speed: 32, stamina: 26, intelligence: 24, dexterity: 18 },
  sprint: { speed: 40, power: 28, dexterity: 24, awareness: 8 },
  dirt: { dexterity: 58, awareness: 42 },
  spez: { awareness: 30, dexterity: 26, stamina: 24, intelligence: 20 },
  ausdauer: { stamina: 10, intelligence: 26, awareness: 32, dexterity: 24, torment: 8 },
} as const;

export type ZfSkill = keyof typeof ZF_SKILL_REZEPT;

export function zfSkillWert(attribute: Partial<Record<string, number | null>>, skill: ZfSkill): number {
  let summe = 0;
  for (const [a, w] of Object.entries(ZF_SKILL_REZEPT[skill])) summe += ((attribute[a] ?? 0) * (w as number)) / 100;
  return Math.round(summe);
}

export type ZfFahrer = {
  id: string;
  name: string;
  /** Eignung fuer das Time Trial (Vorschlag, Kapitaen). */
  eignung: number;
  attribute: Partial<Record<string, number | null>>;
  teamgeist: number;
  profi: number;
  kapitaen?: boolean;
};

export type ZfPlanEintrag = { rolle: string; fuer: string | null; gehtMit: string | null };

const beste = <T,>(liste: T[], wert: (t: T) => number): T | undefined =>
  [...liste].sort((a, b) => wert(b) - wert(a))[0];

/** Der Renn-Kapitaen: wer die Binde traegt, sonst der Beste fuer die Strecke (bei Gleichstand nach Name, damit es stabil ist). */
export function zfKapitaenId(fahrer: readonly ZfFahrer[]): string | null {
  const binde = fahrer.find((f) => f.kapitaen);
  if (binde) return binde.id;
  return [...fahrer].sort((a, b) => b.eignung - a.eignung || a.name.localeCompare(b.name))[0]?.id ?? null;
}

/** Abstand, ab dem der Kapitaen zu schwach fuer Helfer ist (wie `ZF_RO.kapAbstand` im Motor). */
const KAP_ABSTAND = 15;

/** Vorschlag der Grundtaktik: steht immer, auch wenn niemand klickt (KI, Delegation, abwesende Manager). */
export function schlageRollenVor(fahrer: readonly ZfFahrer[], taktik: GrundtaktikId = "kapitaen"): Record<string, ZfPlanEintrag> {
  const aus: Record<string, ZfPlanEintrag> = {};
  if (fahrer.length === 0) return aus;
  const kapId = zfKapitaenId(fahrer)!;
  const kap = fahrer.find((f) => f.id === kapId)!;
  aus[kapId] = { rolle: "kapitaen", fuer: null, gehtMit: null };
  const andere = fahrer.filter((f) => f.id !== kapId).sort((a, b) => b.eignung - a.eignung || a.name.localeCompare(b.name));
  const staerksterAnderer = andere[0]?.eignung ?? 0;
  const kapTraegt = kap.eignung >= staerksterAnderer - KAP_ABSTAND;
  const k = fahrer.length;
  let helfer = 0;
  if (kapTraegt && taktik === "kapitaen") helfer = k >= 5 ? 2 : 1;
  if (kapTraegt && taktik === "ausgeglichen" && k >= 4) helfer = 1;
  // Die Helfer: wer am meisten Teamgeist hat und nicht die beste Waffe nach dem Kapitaen ist
  const kandidaten = [...andere.slice(k >= 4 ? 1 : 0)].sort((a, b) => b.teamgeist - a.teamgeist || b.eignung - a.eignung || a.name.localeCompare(b.name));
  for (const f of kandidaten.slice(0, helfer)) aus[f.id] = { rolle: "helfer", fuer: kapId, gehtMit: null };
  const rest = andere.filter((f) => !aus[f.id]);
  const vergib = (rolle: string, wert: (f: ZfFahrer) => number, ab: number) => {
    const offen = rest.filter((f) => !aus[f.id]);
    const b = beste(offen, wert);
    if (b && wert(b) >= ab) aus[b.id] = { rolle, fuer: null, gehtMit: null };
  };
  vergib("bergfahrer", (f) => zfSkillWert(f.attribute, "berg"), 45);
  vergib("sprinter", (f) => zfSkillWert(f.attribute, "sprint"), 45);
  if (taktik === "angriff") vergib("ausreisser", (f) => zfSkillWert(f.attribute, "ausdauer"), 35);
  for (const f of rest) if (!aus[f.id]) aus[f.id] = { rolle: "frei", fuer: null, gehtMit: null };
  return aus;
}

/** Wahl des Managers ueber den Vorschlag; ungueltige Ziele fallen auf den Vorschlag zurueck. Hoechstens ein Kapitaen. */
export function loeseRollenPlan(
  fahrer: readonly ZfFahrer[],
  taktik: GrundtaktikId,
  wahlen: RollenWahlen | null | undefined,
): Record<string, ZfPlanEintrag> {
  const plan = schlageRollenVor(fahrer, taktik);
  const ids = new Set(fahrer.map((f) => f.id));
  const eigenerKap = fahrer.find((f) => wahlen?.[f.id]?.rolle === "kapitaen")?.id ?? null;
  for (const f of fahrer) {
    const w = wahlen?.[f.id];
    if (w?.rolle && ZF_ROLLEN_IDS.has(w.rolle)) plan[f.id] = { ...plan[f.id]!, rolle: w.rolle, fuer: null };
    if (w?.gehtMit) plan[f.id] = { ...plan[f.id]!, gehtMit: w.gehtMit === "niemand" ? null : w.gehtMit };
  }
  if (eigenerKap) for (const f of fahrer) if (f.id !== eigenerKap && plan[f.id]!.rolle === "kapitaen") plan[f.id] = { ...plan[f.id]!, rolle: "frei" };
  const kapId = fahrer.find((f) => plan[f.id]!.rolle === "kapitaen")?.id ?? zfKapitaenId(fahrer);
  for (const f of fahrer) {
    const p = plan[f.id]!;
    if (p.rolle !== "helfer") { p.fuer = null; } else {
      const wunsch = wahlen?.[f.id]?.fuer;
      p.fuer = wunsch && ids.has(wunsch) && wunsch !== f.id && plan[wunsch]!.rolle !== "helfer" ? wunsch : kapId !== f.id ? kapId : null;
    }
    if (p.gehtMit && p.gehtMit !== "gegner" && (!ids.has(p.gehtMit) || p.gehtMit === f.id)) p.gehtMit = null;
  }
  return plan;
}

/** Dieselbe Kurve wie `chaFolgtChance` im Motor (arena-engine/20-06): wie oft ein Helfer wirklich fuer andere faehrt. Alle anderen Rollen dienen ihm selbst und werden immer angenommen. */
export function zfFolgtChance(teamgeist: number, profi: number): number {
  return 1 / (1 + Math.exp(-(1.3 + (teamgeist - 50) / 14 + (profi - 50) / 28)));
}

export function zfMitmachWort(chance: number): { text: string; ton: "gut" | "mittel" | "schlecht" } {
  if (chance >= 0.9) return { text: "Ja, sofort", ton: "gut" };
  if (chance >= 0.8) return { text: "Ja, fast immer", ton: "gut" };
  if (chance >= 0.6) return { text: "Ja, meistens", ton: "gut" };
  if (chance >= 0.4) return { text: "Mal so, mal so", ton: "mittel" };
  return { text: "Hört selten", ton: "schlecht" };
}

export type ZfPassung = { text: "passt sehr" | "passt" | "geht" | "passt kaum" | "hört selten"; ton: "gut" | "mittel" | "schlecht"; wert: number | null };

/** Wie gut eine Rolle zu einem Fahrer passt (aus denselben Werten, die der Motor liest). */
export function zfPassung(f: ZfFahrer, rolle: string): ZfPassung {
  const urteil = (wert: number): ZfPassung =>
    wert >= 68 ? { text: "passt sehr", ton: "gut", wert } : wert >= 55 ? { text: "passt", ton: "gut", wert } : wert >= 42 ? { text: "geht", ton: "mittel", wert } : { text: "passt kaum", ton: "schlecht", wert };
  if (rolle === "helfer" && zfFolgtChance(f.teamgeist, f.profi) < 0.4) return { text: "hört selten", ton: "schlecht", wert: null };
  switch (rolle) {
    case "bergfahrer": return urteil(zfSkillWert(f.attribute, "berg"));
    case "sprinter": return urteil(zfSkillWert(f.attribute, "sprint"));
    case "spezialist": return urteil(Math.round((zfSkillWert(f.attribute, "spez") + zfSkillWert(f.attribute, "dirt")) / 2));
    case "ausreisser": return urteil(zfSkillWert(f.attribute, "ausdauer"));
    case "helfer": return urteil(Math.round((f.teamgeist + zfSkillWert(f.attribute, "ausdauer")) / 2));
    case "kapitaen": return urteil(Math.round(f.eignung));
    default: return { text: "geht", ton: "mittel", wert: null };
  }
}

/** Ein Satz, warum die Rolle hier sitzt. */
export function zfWarum(f: ZfFahrer, rolle: string, fahrer: readonly ZfFahrer[]): string {
  const platz = (wert: (x: ZfFahrer) => number) => 1 + fahrer.filter((x) => wert(x) > wert(f)).length;
  const berg = zfSkillWert(f.attribute, "berg");
  const sprint = zfSkillWert(f.attribute, "sprint");
  const nr = (n: number) => (n === 1 ? "am stärksten" : `der ${n}. im Team`);
  switch (rolle) {
    case "kapitaen": return f.kapitaen ? "Trägt die Binde" : `Auf dieser Strecke ${nr(platz((x) => x.eignung))}`;
    case "helfer": return `Teamgeist ${Math.round(f.teamgeist)}, ${f.teamgeist >= 60 ? "arbeitet gern für andere" : "arbeitet eher für sich"}`;
    case "bergfahrer": return `Berg ${berg}: ${nr(platz((x) => zfSkillWert(x.attribute, "berg")))}`;
    case "sprinter": return `Sprint ${sprint}: ${nr(platz((x) => zfSkillWert(x.attribute, "sprint")))}`;
    case "ausreisser": return `Durchhalten ${zfSkillWert(f.attribute, "ausdauer")}, fährt gern vorn weg`;
    case "spezialist": return `Dirt ${zfSkillWert(f.attribute, "dirt")}, sicher auf schlechtem Boden`;
    default: return "Keine Rolle passt klar besser, er fährt nach eigenem Kopf";
  }
}

/** Der Plan in einem Satz. */
export function zfPlanSatz(rolle: string, zielName: string | null): string {
  switch (rolle) {
    case "kapitaen": return "Hinter den Helfern sparen, einmal richtig angreifen";
    case "helfer": return zielName ? `Vor ${zielName} im Wind fahren` : "Vor dem Kapitän im Wind fahren";
    case "bergfahrer": return "Im Flachen sparen, am Anstieg angreifen";
    case "ausreisser": return "Früh wegfahren, wenn das Feld zögert";
    case "sprinter": return "Im Feld bleiben, am Ende anziehen";
    case "spezialist": return "Auf Pflaster und Dirt angreifen";
    default: return "Fährt, wie es ihm passt";
  }
}

/** Etappenpunkte je Feldgroesse (wie `ZF_RO_FELD` im Motor, ein Test haelt beide gleich). */
export const ZF_ETAPPENPUNKTE: Readonly<Record<number, readonly number[]>> = {
  4: [25, 15, 8, 3],
  6: [25, 17, 11, 7, 4, 1],
  8: [25, 18, 13, 9, 6, 4, 2, 1],
  10: [25, 18, 14, 11, 8, 6, 4, 2, 1, 0],
  12: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0],
};
