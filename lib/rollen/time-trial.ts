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

/**
 * Vorschlag der Grundtaktik: steht immer, auch wenn niemand klickt (KI, Delegation, abwesende Manager). Er setzt keine Rolle mit rotem Dreieck, wenn es eine bessere gibt:
 * Helfer wird nur, wer mit seinem Schuetzling mithalten kann. Bei "Alles fuer den Kapitaen" ist (ohne Binde) Kapitaen der Staerkste, fuer den wenigstens einer fahren kann.
 */
export function schlageRollenVor(fahrer: readonly ZfFahrer[], taktik: GrundtaktikId = "kapitaen", kapWunsch: string | null = null): Record<string, ZfPlanEintrag> {
  const aus: Record<string, ZfPlanEintrag> = {};
  if (fahrer.length === 0) return aus;
  const nachStaerke = [...fahrer].sort((a, b) => b.eignung - a.eignung || a.name.localeCompare(b.name));
  const hatHelferFuer = (k: ZfFahrer) => fahrer.some((f) => f.id !== k.id && !zfHelferZuSchwach(f, k));
  const fest = fahrer.find((f) => f.id === kapWunsch) ?? fahrer.find((f) => f.kapitaen);
  const kap = fest ?? (taktik === "kapitaen" ? nachStaerke.find(hatHelferFuer) : undefined) ?? nachStaerke[0]!;
  aus[kap.id] = { rolle: "kapitaen", fuer: null, gehtMit: null };
  const andere = nachStaerke.filter((f) => f.id !== kap.id);
  const kapTraegt = kap.eignung >= (andere[0]?.eignung ?? 0) - KAP_ABSTAND;
  const k = fahrer.length;
  let helfer = 0;
  if (kapTraegt && taktik === "kapitaen") helfer = k >= 5 ? 2 : 1;
  if (kapTraegt && taktik === "ausgeglichen" && k >= 4) helfer = 1;
  // Die Helfer: wer am meisten Teamgeist hat und nicht die beste Waffe nach dem Kapitaen ist - unter denen, die mithalten koennen.
  const nachGeist = (liste: ZfFahrer[]) => [...liste].sort((a, b) => b.teamgeist - a.teamgeist || b.eignung - a.eignung || a.name.localeCompare(b.name));
  const ohneZweiten = andere.slice(k >= 4 ? 1 : 0);
  const kann = (f: ZfFahrer) => rollenZeichen(zfUrteil(f, "helfer", { ...aus, [f.id]: { rolle: "helfer", fuer: kap.id, gehtMit: null } }, fahrer)) !== "runter";
  const erste = nachGeist(ohneZweiten.filter(kann));
  const kandidaten = [...erste, ...nachGeist(andere.filter((f) => kann(f) && !erste.includes(f)))];
  for (const f of kandidaten.slice(0, helfer)) aus[f.id] = { rolle: "helfer", fuer: kap.id, gehtMit: null };
  // Wer nach Teamgeist Helfer waere, dem Kapitaen aber nicht folgen kann, faehrt spaeter fuer den Bergfahrer (oder frei).
  const zuLangsam = nachGeist(ohneZweiten).slice(0, helfer).filter((f) => zfHelferZuSchwach(f, kap));
  const rest = andere.filter((f) => !aus[f.id]);
  const vergib = (rolle: string, wert: (f: ZfFahrer) => number, ab: number) => {
    const offen = rest.filter((f) => !aus[f.id] && !zuLangsam.includes(f));
    const b = beste(offen, wert);
    if (b && wert(b) >= ab) aus[b.id] = { rolle, fuer: null, gehtMit: null };
  };
  vergib("bergfahrer", (f) => zfSkillWert(f.attribute, "berg"), 45);
  vergib("sprinter", (f) => zfSkillWert(f.attribute, "sprint"), 45);
  if (taktik === "angriff") vergib("ausreisser", (f) => zfSkillWert(f.attribute, "ausdauer"), 35);
  for (const f of rest) if (!aus[f.id]) aus[f.id] = { rolle: "frei", fuer: null, gehtMit: null };
  const berg = fahrer.find((f) => aus[f.id]?.rolle === "bergfahrer");
  for (const f of zuLangsam) if (berg && !zfHelferZuSchwach(f, berg)) aus[f.id] = { rolle: "helfer", fuer: berg.id, gehtMit: null };
  // Letzte Probe: was rot waere, wird "Freie Fahrt" (gelb).
  for (const f of fahrer) {
    if (f.id === kap.id || aus[f.id]!.rolle === "frei") continue;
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
    case "spezialist": return urteil(Math.round((zfSkillWert(f.attribute, "spez") + zfSkillWert(f.attribute, "dirt")) / 2));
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
  const ungern = rolle === "helfer" && zfFolgtChance(f.teamgeist, f.profi) < 0.6;
  const zielId = plan[f.id]?.rolle === "helfer" ? plan[f.id]?.fuer : fahrer.find((x) => x.id !== f.id && plan[x.id]?.rolle === "kapitaen")?.id;
  const zuSchwach = rolle === "helfer" && zfHelferZuSchwach(f, fahrer.find((x) => x.id === zielId));
  const bedarf = zfBedarf(f.id, rolle, plan);
  const koennen = zuSchwach ? ("schlecht" as const) : passung.ton;
  return { koennen, ungern, bedarf: zuSchwach ? (0 as const) : bedarf, zuSchwach };
}

/** Ein kurzer Satz: was er aktiv tut. `rot` ist der Preis oder Haken. */
export function zfSatz(f: ZfFahrer, rolle: string, ziel: ZfFahrer | undefined, hatHelfer: boolean, keinerKann = false): { text: string; rot: string | null } {
  switch (rolle) {
    case "kapitaen": return { text: hatHelfer ? "Spart hinter seinen Helfern und greift einmal richtig an." : "Fährt selbst im Wind und greift einmal richtig an.", rot: !hatHelfer && keinerKann ? "Keiner kann gut für ihn fahren." : null };
    case "helfer": {
      const text = `Fährt vor ${ziel?.name ?? "dem Kapitän"} im Wind.`;
      if (zfHelferZuSchwach(f, ziel)) return { text, rot: "Zu langsam für ihn, kommt kaum nach vorn." };
      if (zfFolgtChance(f.teamgeist, f.profi) < 0.4) return { text, rot: "Hört aber selten." };
      return { text, rot: "Kostet Puste und Plätze." };
    }
    case "bergfahrer": return { text: "Spart im Flachen und greift am Anstieg an.", rot: null };
    case "ausreisser": return { text: "Fährt früh weg, wenn das Feld zögert.", rot: "Wird er gestellt, ist er leer." };
    case "sprinter": return { text: "Bleibt im Feld und zieht kurz vor dem Ziel an.", rot: null };
    case "spezialist": return { text: "Greift auf Pflaster und Dirt an.", rot: null };
    default: return { text: "Entscheidet selbst, was er tut.", rot: null };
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
