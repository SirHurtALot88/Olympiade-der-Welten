import { createHmac, timingSafeEqual } from "node:crypto";

/** Schluessel fuer Bildlinks in Meldungen: das Betriebssystem laedt das Bild ohne Login, deshalb signierter Link statt Cookie. */
function schluessel(): string | null {
  const s = process.env.LEC_AUTH_SECRET;
  return s && s.length > 0 ? s : null;
}

function signatur(id: string, key: string): string {
  return createHmac("sha256", key).update(`push-bild:${id}`).digest("hex").slice(0, 32);
}

/** Relativer Bildlink fuer eine Meldung (nur Artikel-Id, kein Preis, kein Name), null ohne Schluessel. */
export function pushBildPfad(articleId: string, imageVersion?: string | null): string | null {
  const key = schluessel();
  if (!key) return null;
  const v = imageVersion ? `&v=${encodeURIComponent(imageVersion)}` : "";
  return `/api/push-bild/${encodeURIComponent(articleId)}?t=${signatur(articleId, key)}${v}`;
}

export function pushBildGueltig(articleId: string, t: string | null): boolean {
  const key = schluessel();
  if (!key || !t) return false;
  const a = Buffer.from(signatur(articleId, key));
  const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}
