/**
 * Bildbeschreibungen fuer den Kern-Typ (Stempel `teamKern`). NUR SERVER (Dateizugriff): nur der Draft-Adapter darf das importieren,
 * nie ein Modul, das im Browser-Bundle landet.
 */
import fs from "node:fs";
import path from "node:path";

let bildCache: Map<string, string> | null | undefined;

/** Bildbeschreibung samt Schlagworten je Spieler; nur die Teams mit `bild` lesen sie. */
export function ladeKernBild(angabe?: string): Map<string, string> | null {
  if (bildCache !== undefined) return bildCache;
  const pfad = angabe ?? path.join(process.cwd(), "data/generated/spieler-optik.json");
  let karte: Map<string, string> | null = null;
  try {
    const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as Record<string, unknown>;
    const eintraege = (roh.spieler ?? roh.players ?? roh) as Record<string, { playerId?: unknown; wesenFrei?: unknown; hintergrund?: unknown; schlagworte?: unknown }>;
    karte = new Map();
    for (const [schluessel, e] of Object.entries(eintraege)) {
      const worte = Array.isArray(e.schlagworte) ? e.schlagworte.join(" ") : "";
      karte.set(String(e.playerId ?? schluessel), `${String(e.wesenFrei ?? "")} ${String(e.hintergrund ?? "")} ${worte}`.toLowerCase());
    }
  } catch {
    karte = null;
  }
  bildCache = karte;
  return karte;
}
