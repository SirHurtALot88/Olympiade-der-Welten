/**
 * WUNSCHLISTE IM DRAFT (24.12.): der Stand je gemerktem Spieler, für Liste und Schlussbericht. Nur lesend; gebucht wird auf dem Server
 * (`lib/draft/draft-wunschlauf.ts`), die Gründe nach einem Halt kommen von dort.
 */
import type { LigaDraftWunschHalt, LigaDraftWunschSperre } from "@/lib/data/olyDataTypes";
import type { DraftKontext } from "./draft-kontext";
import { draftSperre, picksMitSonder } from "./draft-format";

export const WUNSCH_SPERRE_TEXT: Record<LigaDraftWunschSperre, string> = {
  zu_teuer: "zu teuer",
  reserve: "Reserve für Pflichtplätze",
  gehalt: "Gehalt zu hoch",
  abgesagt: "abgesagt",
  will_nicht: "will nicht",
  nicht_kaufbar: "nicht kaufbar",
};

export const WUNSCH_HALT_TEXT: Record<LigaDraftWunschHalt, string> = {
  angehalten: "Du hast angehalten.",
  liste_leer: "Deine Wunschliste ist leer: von ihr ist niemand mehr frei. Du bist dran und wählst selbst.",
  nichts_bezahlbar: "Von deiner Wunschliste ist gerade niemand bezahlbar. Du bist dran und wählst selbst.",
  kader_voll: "Dein Kader ist voll.",
  draft_ende: "Der Draft in Reihenfolge ist vorbei.",
  fehler: "Der Durchlauf ist mit einem Fehler stehen geblieben. Du kannst ihn neu starten.",
};

type Pick = DraftKontext["ansicht"]["verlauf"][number];

export type WunschZeile =
  | { playerId: string; art: "frei"; sperre: LigaDraftWunschSperre | null }
  | { playerId: string; art: "meiner"; eintrag: Pick }
  | { playerId: string; art: "weg"; eintrag: Pick }
  | { playerId: string; art: "vergeben" };

/** Zeilen in der Reihenfolge der Wunschliste. */
export function wunschZeilen(k: DraftKontext, reihenfolge: readonly string[]): WunschZeile[] {
  const a = k.ansicht;
  const mein = a.mein;
  const picks = new Map(picksMitSonder({ sonderPick: a.sonderPick, verlauf: a.verlauf }).map((e) => [e.playerId, e]));
  const kader = new Set(k.meinKader.map((s) => s.playerId));
  const gehalten = new Map((mein?.wunschliste.lauf?.uebersprungen ?? []).map((u) => [u.playerId, u.grund]));
  return reihenfolge.map((playerId): WunschZeile => {
    const pick = picks.get(playerId);
    if (pick) return { playerId, art: pick.teamId === mein?.teamId ? "meiner" : "weg", eintrag: pick };
    if (kader.has(playerId)) return { playerId, art: "vergeben" };
    const z = k.zeilenById.get(playerId);
    const jetzt = z && mein ? draftSperre(mein, z.item.marketValue ?? 0, z.gehaltEcht, k.verhandlung) : null;
    const sperre = mein?.abgesagt.includes(playerId)
      ? "abgesagt"
      : jetzt === "gehalt"
        ? "gehalt"
        : jetzt === "abloese"
          ? "zu_teuer"
          : (gehalten.get(playerId) ?? null);
    return { playerId, art: "frei", sperre };
  });
}

/** Setzt `id` an die Stelle von `ziel` (davor beim Hochziehen, dahinter beim Runterziehen). */
export function verschiebe(liste: readonly string[], id: string, ziel: string): string[] {
  const von = liste.indexOf(id);
  const nach = liste.indexOf(ziel);
  if (von < 0 || nach < 0 || von === nach) return [...liste];
  const neu = liste.filter((x) => x !== id);
  neu.splice(neu.indexOf(ziel) + (von < nach ? 1 : 0), 0, id);
  return neu;
}
