export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { sammlungFoto } from "@/lib/kartenschmiede/sammlung";

/** Das Foto einer Mini. Die Seite hängt `?v=<stand>` an, deshalb darf der Browser es lange behalten. */
export async function GET(_request: Request, kontext: { params: Promise<{ id: string }> }) {
  const zugriff = await kartenZugriff();
  if (!zugriff) return NextResponse.json({ ok: false, error: "nicht_eingeloggt" }, { status: 401 });
  // Die Sammlung zeigt, welche Gegner-Minis es gibt und wo sie vorkommen: nur Spielleitung
  if (zugriff.rolle === "spieler") return NextResponse.json({ ok: false, error: "nur_spielleitung" }, { status: 403 });
  const { id } = await kontext.params;
  const foto = sammlungFoto(zugriff.sammlung, id);
  if (!foto) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(foto.daten), { headers: { "Content-Type": foto.typ, "Cache-Control": "private, max-age=31536000, immutable" } });
}
