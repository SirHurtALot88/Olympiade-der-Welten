import { createHash, randomUUID } from "node:crypto";

/** Je Serverstart neu: nach einem Deploy kann dieselbe Spielstand-Kennung eine andere Antwort bedeuten. */
const serverStart = randomUUID();

/** ETag aus allem, wovon die Antwort abhängt (Spielstand-Stand, Anfrage, Besitzer). Gegenstück im Browser: `kennung-abruf.ts`. */
export function antwortKennung(teile: Array<string | number | null | undefined>): string {
  return `"${createHash("sha1").update(JSON.stringify([serverStart, ...teile])).digest("base64url")}"`;
}

/** `true`, wenn der Browser genau diese Antwort schon hat. Ein Proxy darf den ETag beim Komprimieren schwach machen (`W/`). */
export function browserHatAntwort(request: Request, etag: string): boolean {
  return request.headers.get("if-none-match")?.replace(/^W\//, "") === etag;
}
