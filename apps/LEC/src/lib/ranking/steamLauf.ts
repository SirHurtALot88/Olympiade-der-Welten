/**
 * Game Ranking: Steam-Daten der Spiele im Ranking täglich auf dem Server auffrischen (Chris 08.12.2026: „der Game Forecast
 * aktualisiert sich, aber was ist mit Empfehlungen usw.? Da steht noch 5.12.“). Bisher ging das nur über den Knopf
 * „Alle Steam-Daten neu holen“ mit offener Seite. Jetzt holt der Server einmal am Tag Reviews, Preis, Rabatt, Metacritic
 * und Tags für jedes Spiel mit App-ID (ohne Archiv), ein Spiel alle 1,5 Sekunden, und schreibt sie wie der Knopf nach
 * spiele/<id>.steam. Werte, die nur der alte Import kannte (Spieler gestern, Besitzer), bleiben stehen. Den Stand zeigt die
 * Seite oben aus meta/steamstand.
 */
import type { PrismaClient } from "@prisma/client";
import { steamDaten, type SteamDaten } from "./steam";
import { getDoc, isPlainObject, listCollection, setDoc, updateDoc, type JsonObject } from "./store";

export const STEAM_STAND_PFAD = "meta/steamstand";
const TAKT_MS = 24 * 60 * 60 * 1000;
const PAUSE_MS = 1500;

/** Neue Steam-Daten über die alten legen, ohne Felder zu verlieren, die nur der alte Import kannte. */
export function steamZusammen(alt: unknown, neu: SteamDaten): JsonObject {
  const a = isPlainObject(alt) ? alt : {};
  const out: JsonObject = { ...(neu as unknown as JsonObject) };
  for (const k of ["spielerJetzt", "besitzer"] as const) if (out[k] == null && a[k] != null) out[k] = a[k];
  if (!neu.bild && a.bild) out.bild = a.bild;
  if (!neu.steamTags.length && Array.isArray(a.steamTags)) out.steamTags = a.steamTags;
  if (neu.deck === "unbekannt" && typeof a.deck === "string") out.deck = a.deck;
  return out;
}

export type PreisPunkt = [string, number];
export const PREIS_MAX = 150;

/** „47,99€“ oder „1.299,00 €“ in Cent; kostenlos = 0; unlesbar = null. */
export function preisInCent(text: unknown): number | null {
  if (typeof text !== "string") return null;
  if (/kostenlos|free/i.test(text)) return 0;
  const m = text.replace(/\./g, "").match(/(\d+)(?:,(\d{1,2}))?/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0")) : null;
}

/** Hängt den heutigen Preis an den Verlauf (ein Punkt je Tag, höchstens PREIS_MAX, ältester fällt weg). */
export function preisVerlaufNeu(alt: unknown, preis: unknown, jetzt = new Date()): PreisPunkt[] {
  const liste: PreisPunkt[] = Array.isArray(alt) ? (alt as unknown[]).filter((x): x is PreisPunkt => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "number") : [];
  const cent = preisInCent(preis);
  const tag = jetzt.toISOString().slice(0, 10);
  if (cent === null) return liste;
  const letzter = liste[liste.length - 1];
  if (letzter && letzter[0] === tag) liste[liste.length - 1] = [tag, cent];
  else liste.push([tag, cent]);
  return liste.slice(-PREIS_MAX);
}

let laeuft = false;

export async function steamListeAktualisieren(prisma: PrismaClient, warte = (ms: number) => new Promise((r) => setTimeout(r, ms))) {
  const spiele = await listCollection(prisma, "spiele", { limit: 5000 });
  let ok = 0,
    gesamt = 0;
  for (const d of spiele) {
    const st = d.data.steam;
    const appid = isPlainObject(st) ? Number(st.appid) : NaN;
    if (!Number.isInteger(appid) || appid <= 0 || d.data.archiv) continue;
    gesamt++;
    try {
      const neu = await steamDaten(appid);
      const patch: JsonObject = { steam: steamZusammen(st, neu), steamOffen: false, preisverlauf: preisVerlaufNeu(d.data.preisverlauf, neu.preis) as unknown as JsonObject[] };
      if ((!Array.isArray(d.data.tags) || !d.data.tags.length) && neu.steamTags.length) patch.tags = neu.steamTags.slice(0, 6);
      await updateDoc(prisma, `spiele/${d.id}`, patch);
      ok++;
    } catch {
      /* einzelnes Spiel nicht erreichbar: beim nächsten Lauf wieder */
    }
    await warte(PAUSE_MS);
  }
  await setDoc(prisma, STEAM_STAND_PFAD, { stand: new Date().toISOString(), ok, gesamt });
  return { ok, gesamt };
}

/** Aus rankingJobs: startet den Lauf im Hintergrund, wenn der letzte älter als 24 Stunden ist. */
export async function steamListeFaellig(prisma: PrismaClient, jetzt = new Date()): Promise<boolean> {
  if (laeuft) return false;
  const m = await getDoc(prisma, STEAM_STAND_PFAD);
  const stand = typeof m?.data.stand === "string" ? new Date(m.data.stand).getTime() : 0;
  if (jetzt.getTime() - stand < TAKT_MS) return false;
  laeuft = true;
  void steamListeAktualisieren(prisma)
    .catch(() => undefined)
    .finally(() => {
      laeuft = false;
    });
  return true;
}
