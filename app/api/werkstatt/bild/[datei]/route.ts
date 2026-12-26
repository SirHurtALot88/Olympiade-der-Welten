export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { readFile } from "node:fs/promises";

import { bildDateiPfad } from "@/lib/werkstatt/eigene";

/** Bilder selbst angelegter Figuren vom Server. Anmeldung prüft `proxy.ts`. */
export async function GET(_request: Request, { params }: { params: Promise<{ datei: string }> }) {
  const pfad = bildDateiPfad((await params).datei);
  if (!pfad) return new Response("Nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(await readFile(pfad)), {
    // Die Adresse trägt einen Stempel (?v=…), ein neues Bild hat eine neue Adresse.
    headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}
