/**
 * KERN-TYP IM KI-DRAFT (23.12., Stempel `teamKern`, Regel `docs/regeln/ki-draft-story.md`). Nur Server (liest die Bildbeschreibungen).
 *
 *  1. Passung: Nebenarten und Fueller werden begrenzt; ohne das zaehlte bei harten Klubs jede Nebenart wie der Kern (P-C: Wayfarer wie
 *     Pirate, beides am Anschlag 6). Der Kern (`lib/foundation/team-kern.ts`) bekommt einen Zuschlag, voll nur auf den drei teuersten
 *     Plaetzen, halb bis Platz 8, danach keinen (Staffel in `utility.ts`).
 *  2. Signature-Spieler: die drei teuersten Verpflichtungen eines Teams sollen zum Kern passen. Weich (Zu- und Abschlag auf den Kaufnutzen),
 *     kein Verbot: ist nichts Passendes bezahlbar, wird trotzdem gekauft.
 */
import fs from "node:fs";
import path from "node:path";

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

let bildCache: Map<string, string> | null | undefined;

/** Bildbeschreibung samt Schlagworten je Spieler; nur die Teams mit `bild` lesen sie. */
export function ladeKernBild(pfad = path.join(process.cwd(), "data/generated/spieler-optik.json")): Map<string, string> | null {
  if (bildCache !== undefined) return bildCache;
  let karte: Map<string, string> | null = null;
  try {
    const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as Record<string, unknown>;
    const eintraege = (roh.spieler ?? roh.players ?? roh) as Record<string, { wesenFrei?: unknown; hintergrund?: unknown; schlagworte?: unknown }>;
    karte = new Map();
    for (const [schluessel, e] of Object.entries(eintraege)) {
      const id = String((e as { playerId?: unknown }).playerId ?? schluessel);
      const worte = Array.isArray(e.schlagworte) ? e.schlagworte.join(" ") : "";
      karte.set(id, `${String(e.wesenFrei ?? "")} ${String(e.hintergrund ?? "")} ${worte}`.toLowerCase());
    }
  } catch {
    karte = null;
  }
  bildCache = karte;
  return karte;
}

export function kernStufeImDraft(teamId: string, player: Player): KernStufe {
  const bild = teamKernVon(teamId)?.bild ? ladeKernBild()?.get(player.id) : undefined;
  return kernStufe(
    teamId,
    { race: player.race, subclasses: player.subclasses, traitsPositive: player.traitsPositive, traitsNegative: player.traitsNegative },
    bild,
  );
}

/** Grund-Passung mit den Grenzen fuer Nebenarten und Fueller. `wert` = Passung aus Team-Geschichte, wie bisher. */
export function kernDeckel(teamId: string, player: Player, wert: number | undefined): number | undefined {
  if (!teamKernVon(teamId) || wert == null) return wert;
  const stufe = kernStufeImDraft(teamId, player);
  if (stufe === "neben") return Math.min(NEBEN_MAX, wert);
  if (stufe === "fueller") return Math.min(FUELLER_MAX, wert);
  return wert;
}

/** Zusatz an Passungspunkten fuer den Kern (zweiter Kern halb, sonst 0). Der Draft staffelt ihn nach Kaderplatz. */
export function kernPlus(teamId: string, player: Player, wert: number | undefined): number {
  if (!teamKernVon(teamId)) return 0;
  const stufe = kernStufeImDraft(teamId, player);
  if (stufe !== "kern" && stufe !== "zweit") return 0;
  const voll = Math.min(KERN_PASSUNG_MAX, Math.max(KERN_PASSUNG_BODEN, (wert ?? 0) + KERN_PASSUNG_PLUS));
  return Math.max(0, voll - (wert ?? 0)) * (stufe === "kern" ? 1 : 0.5);
}

/** Zuschlag bzw. Abschlag, falls dieser Kandidat einer der drei teuersten im Kader wuerde. */
export function signaturWert(teamId: string, player: Player): number | undefined {
  if (!teamKernVon(teamId)) return undefined;
  const stufe = kernStufeImDraft(teamId, player);
  if (stufe === "kern") return SIGNATUR.kern;
  if (stufe === "zweit") return SIGNATUR.zweit;
  const rasse = getTeamRaceFit({ teamId, race: player.race }) ?? 0;
  if (rasse < 0) return SIGNATUR.falscheRasse;
  const unter = getTeamSubclassFitSum({ teamId, subclasses: player.subclasses ?? [] }) ?? 0;
  return rasse + unter >= HOHER_FIT_AB ? SIGNATUR.hoherFit : SIGNATUR.sonst;
}
