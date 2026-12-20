/**
 * POSTFACH MIT TASTEN (Chris, 20.12.): ↑/↓ (oder K/J) zur vorigen/nächsten Meldung, Enter öffnet das Ziel der Meldung,
 * U schaltet gelesen/ungelesen. Reine Entscheidung, damit sie testbar ist. Nur Anzeige und Bedienung, keine Wertung.
 *
 * Schutz: Tippen in Feldern, Strg/Alt/Meta-Kombinationen und offene Dialoge lassen die Tasten in Ruhe. Die Leertaste gehört dem
 * Spieltag-Takt (Pflicht-Meldungen) und wird hier nie belegt. Entscheidungen (annehmen, ablehnen) gibt es nie per Taste.
 */
import { naechsteAuswahl } from "@/app/foundation/shared/klickregel";

export type PostfachTaste = { art: "auswahl"; id: string } | { art: "oeffne" } | { art: "ungelesen" } | null;

export interface PostfachTastenEingabe {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  /** Ziel des Ereignisses: Tag, editierbar, echter Knopf/Link (die Meldungszeile selbst zählt nicht als Knopf). */
  targetTag?: string | null;
  targetEditierbar?: boolean;
  targetIstKnopf?: boolean;
  dialogOffen?: boolean;
}

export function entscheidePostfachTaste(e: PostfachTastenEingabe, ids: readonly string[], gewaehlt: string | null): PostfachTaste {
  if (e.ctrlKey || e.altKey || e.metaKey || e.dialogOffen) return null;
  const tag = (e.targetTag ?? "").toLowerCase();
  if (e.targetEditierbar || tag === "input" || tag === "textarea" || tag === "select") return null;
  const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (taste === "ArrowDown" || taste === "ArrowUp" || ((taste === "j" || taste === "k") && !e.shiftKey)) {
    const runter = taste === "ArrowDown" || taste === "j";
    const id = naechsteAuswahl(ids, gewaehlt, runter ? 1 : -1);
    return id ? { art: "auswahl", id } : null;
  }
  // Enter auf einem fokussierten Knopf oder Link tut dessen eigene Sache (z. B. „Annehmen“), nie das Ziel der gewählten Meldung.
  if (taste === "Enter" && gewaehlt && !e.repeat && !e.targetIstKnopf && tag !== "a") return { art: "oeffne" };
  if (taste === "u" && gewaehlt && !e.shiftKey) return { art: "ungelesen" };
  return null;
}
