/**
 * KERN-TYP IM KI-DRAFT (23.12., Stempel `teamKern`, Regel `docs/regeln/ki-draft-story.md`). Laeuft auch im Browser-Bundle (ueber die
 * KI-Sichtung), darum ohne Dateizugriff: die Bildbeschreibungen reicht nur der Draft herein (`team-kern-bild.ts`, nur Server).
 *
 *  1. Passung: Nebenarten und Fueller werden begrenzt; ohne das zaehlte bei harten Klubs jede Nebenart wie der Kern (P-C: Wayfarer wie
 *     Pirate, beides am Anschlag 6). Der Kern (`lib/foundation/team-kern.ts`) bekommt einen Zuschlag, voll nur auf den drei teuersten
 *     Plaetzen, halb bis Platz 8, danach keinen (Staffel in `utility.ts`).
 *  2. Signature-Spieler: die drei teuersten Verpflichtungen eines Teams sollen zum Kern passen. Weich (Zu- und Abschlag auf den Kaufnutzen),
 *     kein Verbot: ist nichts Passendes bezahlbar, wird trotzdem gekauft.
 */
import { kernStufe, teamKernVon, type KernStufe } from "@/lib/foundation/team-kern";
import { getTeamRaceFit, getTeamSubclassFitSum } from "@/lib/market/team-fit-matrix";
import type { Player } from "@/lib/data/olyDataTypes";

/** Passung wie im Draft ueblich -4..6; Kern darf bis hierhin darueber hinaus. */
export const KERN_PASSUNG_MAX = 8;
const KERN_PASSUNG_BODEN = 4;
const KERN_PASSUNG_PLUS = 3;
/** Obergrenzen fuer Nebenarten und Fueller (nur Teams, die sie nennen). */
const NEBEN_MAX = 4;
const FUELLER_MAX = 2.5;

/** Kaufnutzen-Zuschlag auf den drei teuersten Plaetzen (1 Punkt Passung = 12 Nutzen). */
export const SIGNATUR = { kern: 20, zweit: 0, hoherFit: -5, sonst: -25, falscheRasse: -50 } as const;
/** Ab dieser Matrix-Summe (Rasse + Unterklassen) gilt ein Spieler ohne Kernmerkmal als klar passend. */
const HOHER_FIT_AB = 8;

/** Bildbeschreibung je Spieler-ID; nur der Draft hat sie (sonst zaehlt fuer die Teams mit `bild` allein die Unterklasse). */
export type KernBild = ReadonlyMap<string, string> | null | undefined;

export function kernStufeImDraft(teamId: string, player: Player, bild?: KernBild): KernStufe {
  return kernStufe(
    teamId,
    { race: player.race, subclasses: player.subclasses, traitsPositive: player.traitsPositive, traitsNegative: player.traitsNegative },
    teamKernVon(teamId)?.bild ? bild?.get(player.id) : undefined,
  );
}

/** Grund-Passung mit den Grenzen fuer Nebenarten und Fueller. `wert` = Passung aus Team-Geschichte, wie bisher. */
export function kernDeckel(teamId: string, player: Player, wert: number | undefined, bild?: KernBild): number | undefined {
  if (!teamKernVon(teamId) || wert == null) return wert;
  const stufe = kernStufeImDraft(teamId, player, bild);
  if (stufe === "neben") return Math.min(NEBEN_MAX, wert);
  if (stufe === "fueller") return Math.min(FUELLER_MAX, wert);
  return wert;
}

/** Zusatz an Passungspunkten fuer den Kern (zweiter Kern halb, sonst 0). Der Draft staffelt ihn nach Kaderplatz. */
export function kernPlus(teamId: string, player: Player, wert: number | undefined, bild?: KernBild): number {
  if (!teamKernVon(teamId)) return 0;
  const stufe = kernStufeImDraft(teamId, player, bild);
  if (stufe !== "kern" && stufe !== "zweit") return 0;
  const voll = Math.min(KERN_PASSUNG_MAX, Math.max(KERN_PASSUNG_BODEN, (wert ?? 0) + KERN_PASSUNG_PLUS));
  return Math.max(0, voll - (wert ?? 0)) * (stufe === "kern" ? 1 : 0.5);
}

/** Zuschlag bzw. Abschlag, falls dieser Kandidat einer der drei teuersten im Kader wuerde. */
export function signaturWert(teamId: string, player: Player, bild?: KernBild): number | undefined {
  if (!teamKernVon(teamId)) return undefined;
  const stufe = kernStufeImDraft(teamId, player, bild);
  if (stufe === "kern") return SIGNATUR.kern;
  if (stufe === "zweit") return SIGNATUR.zweit;
  const rasse = getTeamRaceFit({ teamId, race: player.race }) ?? 0;
  if (rasse < 0) return SIGNATUR.falscheRasse;
  const unter = getTeamSubclassFitSum({ teamId, subclasses: player.subclasses ?? [] }) ?? 0;
  return rasse + unter >= HOHER_FIT_AB ? SIGNATUR.hoherFit : SIGNATUR.sonst;
}
