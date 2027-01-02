/**
 * ROLLEN IM TIME TRIAL (02.01., Stempel `rennRollen`, docs/regeln/zeitfahren-rollen.md). EINE Quelle fuer Anzeige (Rollen-Bildschirm) und Uebergabe an den
 * Motor (arena-aufstellung-adapter): gezeigt = gerechnet. Fehlt eine Wahl, gilt `schlageRollenVor`; niemand muss klicken.
 */
import { rollenZeichen, type GrundtaktikDef, type RolleDef, type RollenWahlen } from "@/lib/rollen/rollen-plan";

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
  /** Vorhandene Charakterwerte (Persoenlichkeit) und der Trait "Egomaniac"; fehlen sie, gilt "unauffaellig". */
  wesen?: { agg: number; ner: number; ehr: number; ram: number; fue: number; egoman: boolean };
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

/** Grosses Ego (Trait Egomaniac oder Ehrgeiz ab 70): gut als Kapitaen, laesst andere arbeiten. */
export const zfEgo = (f: ZfFahrer): boolean => Boolean(f.wesen && (f.wesen.egoman || f.wesen.ehr >= 70));
/** Ungeduld (einen eigenen Wert gibt es nicht: Aggressivitaet ab 70 oder Nervenstaerke bis 35): faehrt den Helfern davon. */
export const zfUngeduld = (f: ZfFahrer): boolean => Boolean(f.wesen && (f.wesen.agg >= 70 || f.wesen.ner <= 35));

/** Kann dieser Fahrer gut vor `ziel` fahren (Tempo, Teamgeist, Durchhalten, Lust)? */
export function zfHelferKann(f: ZfFahrer, ziel: ZfFahrer): boolean {
  if (f.id === ziel.id || zfHelferZuSchwach(f, ziel)) return false;
  return rollenZeichen({ koennen: zfPassung(f, "helfer").ton, ungern: zfFolgtChance(f.teamgeist, f.profi) < 0.6 }) !== "runter";
}

/**
 * Vorschlag der Grundtaktik: steht immer, auch wenn niemand klickt (KI, Delegation, abwesende Manager). Keine Rolle mit rotem Dreieck, wenn es eine bessere gibt.
 * Kapitaen wird nur, wer stark genug und geduldig ist UND mindestens einen Helfer hat, der gut mithalten kann (grosses Ego zuerst). Sonst gibt es keinen Kapitaen
 * und der Staerkste faehrt als Ausreisser. Binde bzw. eigene Wahl des Managers bleiben immer Kapitaen.
 */
export function schlageRollenVor(fahrer: readonly ZfFahrer[], taktik: GrundtaktikId = "kapitaen", kapWunsch: string | null = null): Record<string, ZfPlanEintrag> {
  const aus: Record<string, ZfPlanEintrag> = {};
  if (fahrer.length === 0) return aus;
  const nachStaerke = [...fahrer].sort((a, b) => b.eignung - a.eignung || a.name.localeCompare(b.name));
  const k = fahrer.length;
  const zahl = taktik === "kapitaen" ? (k >= 5 ? 2 : 1) : taktik === "ausgeglichen" && k >= 4 ? 1 : 0;
  const fest = fahrer.find((f) => f.id === kapWunsch) ?? fahrer.find((f) => f.kapitaen);
  const traegt = (f: ZfFahrer) => f.eignung >= nachStaerke[0]!.eignung - KAP_ABSTAND;
  const kap = fest ?? (zahl > 0
    ? nachStaerke.filter((f) => traegt(f) && !zfUngeduld(f) && fahrer.some((h) => zfHelferKann(h, f))).sort((a, b) => Number(zfEgo(b)) - Number(zfEgo(a)) || b.eignung - a.eignung)[0]
    : undefined);
  if (kap) aus[kap.id] = { rolle: "kapitaen", fuer: null, gehtMit: null };
  const andere = nachStaerke.filter((f) => f.id !== kap?.id);
  const nachGeist = (liste: ZfFahrer[]) => [...liste].sort((a, b) => b.teamgeist - a.teamgeist || b.eignung - a.eignung || a.name.localeCompare(b.name));
  // Die Helfer: wer am meisten Teamgeist hat, moeglichst nicht die beste Waffe nach dem Kapitaen, und nur wer mithalten kann.
  if (kap) {
    const ohneZweiten = andere.slice(k >= 4 ? 1 : 0);
    const erste = nachGeist(ohneZweiten.filter((f) => zfHelferKann(f, kap)));
    const kandidaten = [...erste, ...nachGeist(andere.filter((f) => zfHelferKann(f, kap) && !erste.includes(f)))];
    for (const f of kandidaten.slice(0, zahl)) aus[f.id] = { rolle: "helfer", fuer: kap.id, gehtMit: null };
  } else if (taktik === "kapitaen") {
    aus[nachStaerke[0]!.id] = { rolle: "ausreisser", fuer: null, gehtMit: null };
  }
  const rest = andere.filter((f) => !aus[f.id]);
  const vergib = (rolle: string, wert: (f: ZfFahrer) => number, ab: number) => {
    const b = beste(rest.filter((f) => !aus[f.id]), wert);
    if (b && wert(b) >= ab) aus[b.id] = { rolle, fuer: null, gehtMit: null };
  };
  vergib("bergfahrer", (f) => zfSkillWert(f.attribute, "berg"), 45);
  vergib("sprinter", (f) => zfSkillWert(f.attribute, "sprint"), 45);
  if (taktik === "angriff") vergib("ausreisser", (f) => zfSkillWert(f.attribute, "ausdauer"), 35);
  for (const f of rest) if (!aus[f.id]) aus[f.id] = { rolle: "frei", fuer: null, gehtMit: null };
  // Wer uebrig ist und fuer den Bergfahrer mithalten kann, faehrt fuer ihn.
  const berg = fahrer.find((f) => aus[f.id]?.rolle === "bergfahrer");
  if (berg && taktik === "kapitaen") {
    const frei = nachGeist(rest.filter((f) => aus[f.id]!.rolle === "frei" && zfHelferKann(f, berg)))[0];
    if (frei) aus[frei.id] = { rolle: "helfer", fuer: berg.id, gehtMit: null };
  }
  // Letzte Probe: was rot waere, wird "Freie Fahrt" (gelb).
  for (const f of fahrer) {
    if (f.id === kap?.id || aus[f.id]!.rolle === "frei") continue;
    if (rollenZeichen(zfUrteil(f, aus[f.id]!.rolle, aus, fahrer)) === "runter") aus[f.id] = { rolle: "frei", fuer: null, gehtMit: null };
  }
  return aus;
}

/** Wahl des Managers ueber den Vorschlag; ungueltige Ziele fallen auf den Vorschlag zurueck. Hoechstens ein Kapitaen. */
export function loeseRollenPlan(
  fahrer: readonly ZfFahrer[],
  taktik: GrundtaktikId,
  wahlen: RollenWahlen | null | undefined,
): Record<string, ZfPlanEintrag> {
  const eigenerKap = fahrer.find((f) => wahlen?.[f.id]?.rolle === "kapitaen")?.id ?? null;
  const plan = schlageRollenVor(fahrer, taktik, eigenerKap);
  const ids = new Set(fahrer.map((f) => f.id));
  for (const f of fahrer) {
    const w = wahlen?.[f.id];
    if (w?.rolle && ZF_ROLLEN_IDS.has(w.rolle) && w.rolle !== plan[f.id]!.rolle) plan[f.id] = { ...plan[f.id]!, rolle: w.rolle, fuer: null };
    if (w?.gehtMit) plan[f.id] = { ...plan[f.id]!, gehtMit: w.gehtMit === "niemand" ? null : w.gehtMit };
  }
  if (eigenerKap) for (const f of fahrer) if (f.id !== eigenerKap && plan[f.id]!.rolle === "kapitaen") plan[f.id] = { ...plan[f.id]!, rolle: "frei" };
  const kapId = fahrer.find((f) => plan[f.id]!.rolle === "kapitaen")?.id ?? zfKapitaenId(fahrer);
  for (const f of fahrer) {
    const p = plan[f.id]!;
    if (p.rolle !== "helfer") { p.fuer = null; } else {
      const wunsch = wahlen?.[f.id]?.fuer;
      const vorschlag = p.fuer && p.fuer !== f.id && plan[p.fuer]?.rolle !== "helfer" ? p.fuer : null;
      p.fuer = wunsch && ids.has(wunsch) && wunsch !== f.id && plan[wunsch]!.rolle !== "helfer" ? wunsch : vorschlag ?? (kapId !== f.id ? kapId : null);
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
    // Der Motor rechnet Pflaster- UND Dirt-Angriffe mit demselben Wert (ROBUST, `ZF_RF_R6_SKILL.spez`); "Gespuer" (dirt) wirkt ueberall und ist keiner Rolle zugeordnet.
    case "spezialist": return urteil(zfSkillWert(f.attribute, "spez"));
    case "ausreisser": return urteil(zfSkillWert(f.attribute, "ausdauer"));
    case "helfer": return urteil(Math.round((f.teamgeist + zfSkillWert(f.attribute, "ausdauer")) / 2));
    case "kapitaen": return urteil(Math.round(f.eignung));
    default: return { text: "geht", ton: "mittel", wert: null };
  }
}

/** Ab diesem Eignungsabstand kommt ein Helfer im Rennen kaum vor seinen Schuetzling (Faustregel aus Proberennen 02.01.: 26 Punkte gar nicht, 5 Punkte gut). */
export const ZF_HELFER_ZU_SCHWACH = 15;

export function zfHelferZuSchwach(helfer: ZfFahrer, ziel: ZfFahrer | undefined): boolean {
  return Boolean(ziel) && ziel!.eignung - helfer.eignung > ZF_HELFER_ZU_SCHWACH;
}

/** Braucht das Team diese Rolle noch? +1 fehlt, -1 schon besetzt. Gezaehlt wird, was die ANDEREN tun. */
export function zfBedarf(id: string, rolle: string, plan: Record<string, ZfPlanEintrag>): -1 | 0 | 1 {
  if (rolle === "frei") return 0;
  const andere = Object.entries(plan).filter(([x]) => x !== id).map(([, p]) => p.rolle);
  const schon = andere.filter((r) => r === rolle).length;
  if (rolle === "kapitaen") return schon > 0 ? -1 : 1;
  if (rolle === "helfer") return schon >= 2 ? -1 : schon === 0 ? 1 : 0;
  return schon > 0 ? -1 : 0;
}

/** Koennen, Mögen und Bedarf fuer das eine Zeichen. */
export function zfUrteil(f: ZfFahrer, rolle: string, plan: Record<string, ZfPlanEintrag>, fahrer: readonly ZfFahrer[]) {
  const passung = zfPassung(f, rolle);
  const bedarf = zfBedarf(f.id, rolle, plan);
  if (rolle === "kapitaen") {
    // Ego hebt, Ungeduld senkt; ohne Helfer, der mithalten kann, ist Kapitaen die falsche Rolle.
    const keiner = !fahrer.some((h) => zfHelferKann(h, f));
    const koennen = keiner ? ("schlecht" as const) : zfEgo(f) && passung.ton === "mittel" ? ("gut" as const) : passung.ton;
    return { koennen, ungern: zfUngeduld(f), bedarf: keiner ? (0 as const) : bedarf, zuSchwach: false, keiner };
  }
  const ungern = rolle === "helfer" && zfFolgtChance(f.teamgeist, f.profi) < 0.6;
  // Ohne Kapitaen zaehlt fuer "schnell genug" der staerkste Mitspieler.
  const zielId = (plan[f.id]?.rolle === "helfer" ? plan[f.id]?.fuer : null)
    ?? fahrer.find((x) => x.id !== f.id && plan[x.id]?.rolle === "kapitaen")?.id
    ?? [...fahrer].filter((x) => x.id !== f.id).sort((a, b) => b.eignung - a.eignung || a.name.localeCompare(b.name))[0]?.id;
  const zuSchwach = rolle === "helfer" && zfHelferZuSchwach(f, fahrer.find((x) => x.id === zielId));
  const koennen = zuSchwach ? ("schlecht" as const) : passung.ton;
  return { koennen, ungern, bedarf: zuSchwach ? (0 as const) : bedarf, zuSchwach, keiner: false };
}

/** Die vier Balken der Karte, benannt wie die Rollen. Der Helfer-Balken folgt dem Zeichen der Rolle (Teamgeist, Durchhalten UND Tempo), ohne den Teambedarf. */
export function zfBalken(f: ZfFahrer, rolle: "bergfahrer" | "sprinter" | "spezialist" | "helfer", plan: Record<string, ZfPlanEintrag>, fahrer: readonly ZfFahrer[]): { wert: number; ton: "gut" | "mittel" | "schlecht" } {
  const roh = rolle === "helfer" ? Math.round((f.teamgeist + zfSkillWert(f.attribute, "ausdauer")) / 2) : zfPassung(f, rolle).wert ?? 0;
  if (rolle !== "helfer") return { wert: roh, ton: zfPassung(f, rolle).ton };
  const u = zfUrteil(f, "helfer", plan, fahrer);
  const z = rollenZeichen({ koennen: u.koennen, ungern: u.ungern });
  if (z === "hoch") return { wert: Math.max(55, roh), ton: "gut" };
  if (z === "gleich") return { wert: Math.min(54, Math.max(42, roh)), ton: "mittel" };
  return { wert: Math.min(38, roh), ton: "schlecht" };
}

/** Etappenpunkte je Feldgroesse (wie `ZF_RO_FELD` im Motor, ein Test haelt beide gleich). */
export const ZF_ETAPPENPUNKTE: Readonly<Record<number, readonly number[]>> = {
  4: [25, 15, 8, 3],
  6: [25, 17, 11, 7, 4, 1],
  8: [25, 18, 13, 9, 6, 4, 2, 1],
  10: [25, 18, 14, 11, 8, 6, 4, 2, 1, 0],
  12: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0],
};
