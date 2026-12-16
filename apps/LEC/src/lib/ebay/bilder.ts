import { mkdir, rename, writeFile, access } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { ebayImageUrl } from "../images/ebayStore";
import type { Zuordnung } from "./angeboteAbgleich";

/**
 * Eigene Kartenbilder direkt aus den eBay-Angeboten (Chris, 16.12.2026).
 *
 * Der Abgleich (GetMyeBaySelling) liefert je Angebot die Bild-URL. Hier wird sie dem zugeordneten Artikel als Bild abgelegt, im selben
 * Ordner und unter demselben Dateinamen wie beim bisherigen Bilderlauf (`<artikelId>.jpg`), so dass die Anzeige nichts davon merkt.
 * Eigene eBay-Fotos haben Vorrang vor YGOPRODeck-Bildern; ein eBay-Foto wird nur ersetzt, wenn sich die Bildkennung ändert.
 * Geladen wird nur, was fehlt oder sich geändert hat. Bei eBay wird nichts verändert, nichts gelöscht.
 */

const HEADERS = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" };

/** Bildkennung aus einer eBay-Bild-URL (`…/images/g/<guid>/s-l140.jpg`); sonst die URL ohne Größenangabe. */
export function bildKennung(url: string): { guid: string; ladeUrl: string } | null {
  const u = url.trim().replace(/^http:/, "https:");
  if (!/^https:\/\//.test(u)) return null;
  const m = /\/images\/g\/([^/]+)\//.exec(u);
  if (m) return { guid: m[1], ladeUrl: ebayImageUrl(m[1]) };
  // Neues Format `…/00/s/<…>/$_1.JPG`: Größe auf 500 px anheben, Kennung ist der Pfad.
  const pfad = /ebayimg\.com\/(.+?)(?:\?.*)?$/.exec(u)?.[1];
  if (!pfad) return null;
  return { guid: pfad.replace(/\/s-l\d+\.\w+$/, ""), ladeUrl: u.replace(/s-l\d+(\.\w+)$/, "s-l500$1") };
}

export interface BilderErgebnis {
  geladen: number;
  unveraendert: number;
  fehler: { articleId: string; fehler: string }[];
}

async function vorhanden(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function ladeEbayBilder(
  prisma: PrismaClient,
  zuordnungen: readonly Zuordnung[],
  imageDir: string,
  fetchFn: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<BilderErgebnis> {
  const jobs = zuordnungen.flatMap((z) => {
    const k = z.listing.bildUrl ? bildKennung(z.listing.bildUrl) : null;
    return k ? [{ articleId: z.articleId, ...k }] : [];
  });
  const ergebnis: BilderErgebnis = { geladen: 0, unveraendert: 0, fehler: [] };
  if (jobs.length === 0) return ergebnis;
  await mkdir(imageDir, { recursive: true });
  const aktuell = new Map(
    (await prisma.article.findMany({ where: { id: { in: jobs.map((j) => j.articleId) } }, select: { id: true, imageGuid: true, imageFile: true, imageMatchedBy: true } })).map((a) => [a.id, a]),
  );
  let next = 0;
  const arbeiter = Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const art = aktuell.get(job.articleId);
      if (!art) continue;
      const datei = `${job.articleId}.jpg`;
      const pfad = path.join(imageDir, datei);
      if (art.imageGuid === job.guid && art.imageFile === datei && art.imageMatchedBy !== "set_code" && (await vorhanden(pfad))) {
        ergebnis.unveraendert++;
        continue;
      }
      try {
        const res = await fetchFn(job.ladeUrl, { headers: HEADERS });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const typ = res.headers.get("content-type") ?? "";
        if (!typ.startsWith("image/")) throw new Error(`kein Bild (${typ || "ohne Typ"})`);
        const buf = Buffer.from(await res.arrayBuffer());
        const tmp = `${pfad}.tmp`;
        await writeFile(tmp, buf);
        await rename(tmp, pfad);
        await prisma.article.update({ where: { id: job.articleId }, data: { imageGuid: job.guid, imageFile: datei, imageMatchedBy: "item_id", imageFetchedAt: now } });
        ergebnis.geladen++;
      } catch (e) {
        ergebnis.fehler.push({ articleId: job.articleId, fehler: e instanceof Error ? e.message : String(e) });
      }
    }
  });
  await Promise.all(arbeiter);
  return ergebnis;
}
