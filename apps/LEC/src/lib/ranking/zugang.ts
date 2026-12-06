/**
 * Game Ranking: geheimer Link für Claude (Chris 05.12.2026, „mach das mit dem link dann erstelle ich ihn“).
 *
 * Chris erzeugt im Reiter „Dein Profil“ einen Link mit Zufallsschlüssel und gibt ihn Claude im Chat.
 * Über diesen Link darf Claude
 *   - die Rangliste lesen (Spiele mit Chris' Werten, Feedback, Vormerkungen, Profilnotizen) und
 *   - NUR Claude-eigene Felder schreiben (Vorschläge, Scout-Report, Merkmale, Steam-Daten).
 * Chris' Werte, Finished-Bonus, Kommentare, Feedback, Archiv und Koop bleiben für den Link tabu.
 * Chris kann den Link jederzeit neu erzeugen (alter wird ungültig) oder abschalten.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { isPlainObject, type Json, type JsonObject, type StoredDoc } from "./store";

export const ZUGANG_PFAD = "meta/zugang";
/** Eigener Lese-Schlüssel nur für das Handy-Widget (Chris 06.12.2026), getrennt vom Claude-Link. */
export const WIDGET_ZUGANG_PFAD = "meta/widget-zugang";
export const MAX_UPDATES = 500;

/** Felder, die der Claude-Link schreiben darf. Alles andere wird verworfen. */
export const CLAUDE_FELDER = ["claude", "report", "merkmale", "steam", "steamOffen", "claudeQuelle", "subStart", "scoutWunsch", "chatNotizen"] as const;

export function neuerToken(): string {
  return randomBytes(24).toString("hex");
}

/** Vergleich in konstanter Zeit; zu kurze Schlüssel gelten nie. */
export function tokenGleich(erwartet: unknown, gegeben: unknown): boolean {
  if (typeof erwartet !== "string" || typeof gegeben !== "string") return false;
  if (erwartet.length < 32 || gegeben.length !== erwartet.length) return false;
  return timingSafeEqual(Buffer.from(erwartet, "utf8"), Buffer.from(gegeben, "utf8"));
}

const wertVon = (c: Json | undefined, k: string): Json | undefined => {
  if (!isPlainObject(c)) return undefined;
  const e = c[k];
  return isPlainObject(e) ? e.wert : undefined;
};

/**
 * Baut aus einem Update des Claude-Links den erlaubten Patch.
 * Kommt ein neuer Vorschlag (claude), wird die Vormerkung erledigt. Chris' Entscheidungen („übernommen“, „angepasst“ …)
 * werden nur für Kategorien zurückgesetzt, in denen sich Claudes Wert wirklich ändert (Chris 06.12.: Texte verbessern
 * darf seine Entscheidungen nicht löschen). Ohne bekannten Stand (aktuell fehlt) gilt jede Kategorie als geändert.
 */
export function claudePatch(update: unknown, aktuell?: JsonObject | null): JsonObject | null {
  if (!isPlainObject(update)) return null;
  const patch: JsonObject = {};
  for (const f of CLAUDE_FELDER) if (f in update) patch[f] = update[f] as Json;
  if (isPlainObject(patch.claude)) {
    const neu = patch.claude;
    const ent: JsonObject = {};
    for (const k of ["p", "w", "g", "x"]) {
      if (!(k in neu)) continue;
      if (!aktuell || wertVon(aktuell.claude, k) !== wertVon(neu, k)) ent[k] = null;
    }
    if (Object.keys(ent).length) patch.ent = ent;
    if (!("scoutWunsch" in update)) patch.scoutWunsch = false;
  }
  return Object.keys(patch).length ? patch : null;
}

/** Was der Link pro Spiel zeigt: genug zum Scouten und Kalibrieren, ohne Protokoll und Interna. */
export function exportSpiel(d: StoredDoc): JsonObject {
  const g = d.data;
  const s = isPlainObject(g.steam) ? g.steam : null;
  return {
    id: d.id,
    name: g.name ?? d.id,
    genre: g.genre ?? null,
    sub: g.subStart ?? null,
    tags: Array.isArray(g.tags) ? g.tags : [],
    merkmale: Array.isArray(g.merkmale) ? g.merkmale : [],
    chris: isPlainObject(g.chris) ? g.chris : {},
    finished: g.finished ?? null,
    kommentar: g.kommentar ?? "",
    feedback: g.feedback ?? "",
    koop: g.koop ?? null,
    archiv: !!g.archiv,
    scoutWunsch: !!g.scoutWunsch,
    hatVorschlag: isPlainObject(g.claude),
    claude: isPlainObject(g.claude) ? g.claude : null,
    report: isPlainObject(g.report) ? g.report : null,
    ent: isPlainObject(g.ent) ? g.ent : {},
    chatNotizen: Array.isArray(g.chatNotizen) ? g.chatNotizen : [],
    steam: s ? { appid: s.appid ?? null, positiv: s.positiv ?? null, negativ: s.negativ ?? null, stand: s.stand ?? null } : null,
  };
}
