import { promisify } from "node:util";
import { gunzip } from "node:zlib";

const entpacke = promisify(gunzip);

/** Obergrenze fuers Entpacken: der groesste Spielstand liegt bei rund 30 MB. */
const HOECHSTENS_BYTES = 256 * 1024 * 1024;

/**
 * Liest den Koerper eines Speicher-Aufrufs, gepackt (`Content-Encoding: gzip`, siehe `packeSpielstandUpload`) oder wie frueher
 * als reines JSON. Gepackt und unlesbar wirft wie ein kaputtes JSON.
 */
export async function leseSpielstandUpload(request: Request): Promise<unknown> {
  if (request.headers.get("content-encoding")?.trim().toLowerCase() !== "gzip") return request.json();
  const gepackt = Buffer.from(await request.arrayBuffer());
  const roh = await entpacke(gepackt, { maxOutputLength: HOECHSTENS_BYTES });
  return JSON.parse(roh.toString("utf8"));
}
