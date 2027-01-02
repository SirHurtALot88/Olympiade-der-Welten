export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Schnittstelle fuer den PC (`scripts/lokal/`). Kein Sitzungs-Cookie, sondern ein Schluessel je Geraet; `proxy.ts` laesst
 * diesen Pfad deshalb durch und die Pruefung steht HIER. Ohne `OLY_PC_ABGLEICH=an` gibt es ihn nicht (404).
 */
import { NextResponse } from "next/server";

import { anmeldeBremse, herkunftAus } from "@/lib/auth/anmelde-bremse";
import { getAuthUserConfig, verifyCredentials } from "@/lib/auth/config";
import { bilderListe, bildInhalt } from "@/lib/pc-abgleich/bilder";
import { erzeugeGeraeteSchluessel, pruefeGeraeteSchluessel } from "@/lib/pc-abgleich/geraete";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";
import { PaketFehler } from "@/lib/pc-abgleich/stand";
import {
  AbgleichFehler,
  ausleihen,
  herzschlag,
  katalogBestand,
  legeNebenstandAb,
  pruefePcBenutzer,
  spieleFuerPc,
  zurueckgeben,
  zurueckschreiben,
} from "@/lib/pc-abgleich/server-dienst";

/** Mehr laesst Next nicht durch (`proxyClientMaxBodySize`): darueber kaeme nur ein abgeschnittenes Paket an. */
const GROESSTES_PAKET = 64 * 1024 * 1024;

type Kontext = { params: Promise<{ aktion: string }> };

const nein = (status: number, code: string, meldung: string) => NextResponse.json({ code, meldung }, { status });
const text = (wert: unknown, laenge = 200) => (typeof wert === "string" ? wert.slice(0, laenge) : "");

async function anmelden(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const benutzer = text(body.benutzer);
  const konto = getAuthUserConfig(benutzer)?.username ?? "unbekannt";
  const versuch = { konto, herkunft: herkunftAus(request.headers), geraet: null };
  // Zwischen Pruefen und Zaehlen kein `await` (wie beim Website-Login).
  const warten = anmeldeBremse.wartezeitSekunden(versuch);
  if (warten > 0) return nein(429, "zu_viele_versuche", `Zu viele Fehlversuche. Bitte in ${warten} Sekunden erneut versuchen.`);
  const user = verifyCredentials(benutzer, typeof body.passwort === "string" ? body.passwort : "");
  if (!user) {
    anmeldeBremse.fehlversuch(versuch);
    return nein(401, "falsch", "Benutzername oder Passwort stimmt nicht.");
  }
  anmeldeBremse.erfolg(versuch);
  pruefePcBenutzer(user.username);
  return NextResponse.json({ benutzer: user.username, schluessel: erzeugeGeraeteSchluessel(user.username, text(body.geraet, 60) || "PC") });
}

async function behandle(request: Request, { params }: Kontext) {
  if (pcAbgleichRolle() !== "server") return nein(404, "aus", "Der PC-Abgleich ist auf diesem Server nicht eingeschaltet.");
  const { aktion } = await params;
  try {
    if (aktion === "anmelden" && request.method === "POST") return await anmelden(request);
    const wer = pruefeGeraeteSchluessel(request.headers.get("authorization"));
    if (!wer) return nein(401, "nicht_angemeldet", "Dieser PC ist nicht angemeldet.");
    const { benutzer } = wer;

    if (request.method === "GET") {
      if (aktion === "spiele") return NextResponse.json(spieleFuerPc(benutzer));
      if (aktion === "katalog") return NextResponse.json({ katalog: katalogBestand() });
      if (aktion === "bilder") return NextResponse.json({ bilder: bilderListe() });
      if (aktion === "bild") {
        const inhalt = bildInhalt(new URL(request.url).searchParams.get("datei") ?? "");
        if (!inhalt) return nein(404, "unbekannt", "Dieses Bild gibt es nicht.");
        return new NextResponse(new Uint8Array(inhalt), { headers: { "content-type": "image/jpeg", "cache-control": "no-store" } });
      }
      return nein(404, "unbekannt", "Unbekannte Anfrage.");
    }

    if (aktion === "zurueckschreiben" || aktion === "nebenstand") {
      if (Number(request.headers.get("content-length") ?? 0) > GROESSTES_PAKET) return nein(413, "zu_gross", "Das Paket ist zu groß.");
      const datei = Buffer.from(await request.arrayBuffer());
      if (datei.length > GROESSTES_PAKET) return nein(413, "zu_gross", "Das Paket ist zu groß.");
      const kopf = (name: string) => request.headers.get(`x-oly-${name}`) ?? "";
      const gemeinsam = { benutzer, datei, sha256: kopf("sha256"), schema: kopf("schema") };
      return NextResponse.json(
        aktion === "zurueckschreiben"
          ? await zurueckschreiben({ ...gemeinsam, ausleiheId: kopf("ausleihe"), basis: kopf("basis"), ziel: kopf("ziel") })
          : await legeNebenstandAb({ ...gemeinsam, saveId: kopf("spiel"), pruefsumme: kopf("ziel") }),
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (aktion === "herzschlag") return NextResponse.json(herzschlag({ benutzer, ausleiheId: text(body.ausleiheId), offen: body.offen === true }));
    if (aktion === "zurueckgeben") {
      zurueckgeben({ benutzer, ausleiheId: text(body.ausleiheId) });
      return NextResponse.json({ ok: true });
    }
    if (aktion === "ausleihen") {
      const { datei, ...antwort } = await ausleihen({
        benutzer,
        // Ohne den Windows-Namen: die Datenbank wandert in den oeffentlichen Zweig `live-save`.
        geraet: "PC",
        saveId: text(body.saveId),
        schema: text(body.schema),
        commit: text(body.commit),
        bekannt: text(body.bekannt) || undefined,
      });
      if (!datei) return NextResponse.json(antwort);
      return new NextResponse(new Uint8Array(datei), {
        headers: {
          "content-type": "application/gzip",
          "cache-control": "no-store",
          "x-oly-antwort": encodeURIComponent(JSON.stringify(antwort)),
          "x-oly-sha256": (await import("node:crypto")).createHash("sha256").update(datei).digest("hex"),
        },
      });
    }
    return nein(404, "unbekannt", "Unbekannte Anfrage.");
  } catch (fehler) {
    if (fehler instanceof AbgleichFehler) return nein(fehler.status, fehler.code, fehler.message);
    if (fehler instanceof PaketFehler && fehler.message !== "basis_veraltet") return nein(400, "paket", fehler.message);
    console.error(`[pc-abgleich] ${aktion} fehlgeschlagen`, fehler);
    const voll = /SQLITE_FULL|ENOSPC|disk is full/i.test(`${(fehler as { code?: string })?.code ?? ""} ${fehler instanceof Error ? fehler.message : ""}`);
    return nein(500, "fehler", voll ? "Auf dem Server ist der Speicher voll." : "Auf dem Server ist beim Abgleich etwas schiefgegangen.");
  }
}

export const GET = behandle;
export const POST = behandle;
