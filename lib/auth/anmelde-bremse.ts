import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIPv6 } from "node:net";

/**
 * Bremse fuer Fehlversuche bei der Anmeldung (22.12.): wachsende Pause statt dauerhafter Sperre.
 *
 * Gezaehlt wird je Konto und Herkunft, je Herkunft ueber alle Konten und je Konto ueber alle Herkuenfte.
 * Ein Geraet, das sich fuer ein Konto schon einmal erfolgreich angemeldet hat (signiertes Cookie), hat einen
 * eigenen Zaehler: fremde Fehlversuche sperren den Besitzer nie aus, auch nicht bei geteilter Herkunft.
 *
 * Die Zaehler liegen im Arbeitsspeicher (eine Server-Instanz); ein Neustart setzt sie zurueck.
 */
const ERSTE_PAUSE_MS = 5_000;
const HOECHSTE_PAUSE_MS = 5 * 60_000;
/** Der Zaehler je Konto trifft auch den Besitzer auf einem neuen Geraet, deshalb bleibt seine Pause kurz. */
const HOECHSTE_PAUSE_JE_KONTO_MS = 60_000;
const VERGESSEN_NACH_MS = 60 * 60_000;
const MAX_EINTRAEGE = 10_000;

export const FREIE_VERSUCHE = { kontoUndHerkunft: 5, herkunft: 15, konto: 40 } as const;

export type Anmeldeversuch = { konto: string; herkunft: string; geraet: string | null };

type Zaehler = { fehler: number; zuletzt: number };
type Regel = { schluessel: string; frei: number; hoechstens: number };

function regeln({ konto, herkunft, geraet }: Anmeldeversuch): Regel[] {
  if (geraet) {
    return [{ schluessel: `g:${konto}:${geraet}`, frei: FREIE_VERSUCHE.kontoUndHerkunft, hoechstens: HOECHSTE_PAUSE_MS }];
  }
  return [
    { schluessel: `kh:${konto}:${herkunft}`, frei: FREIE_VERSUCHE.kontoUndHerkunft, hoechstens: HOECHSTE_PAUSE_MS },
    { schluessel: `h:${herkunft}`, frei: FREIE_VERSUCHE.herkunft, hoechstens: HOECHSTE_PAUSE_MS },
    { schluessel: `k:${konto}`, frei: FREIE_VERSUCHE.konto, hoechstens: HOECHSTE_PAUSE_JE_KONTO_MS },
  ];
}

export function erzeugeAnmeldeBremse() {
  const zaehler = new Map<string, Zaehler>();

  const lese = (schluessel: string, jetzt: number): Zaehler | null => {
    const eintrag = zaehler.get(schluessel);
    if (!eintrag) return null;
    if (jetzt - eintrag.zuletzt < VERGESSEN_NACH_MS) return eintrag;
    zaehler.delete(schluessel);
    return null;
  };

  return {
    /** Sekunden bis zum naechsten erlaubten Versuch, 0 wenn sofort erlaubt. */
    wartezeitSekunden(versuch: Anmeldeversuch, jetzt = Date.now()): number {
      let rest = 0;
      for (const { schluessel, frei, hoechstens } of regeln(versuch)) {
        const eintrag = lese(schluessel, jetzt);
        if (!eintrag || eintrag.fehler < frei) continue;
        const pause = Math.min(hoechstens, ERSTE_PAUSE_MS * 2 ** (eintrag.fehler - frei));
        rest = Math.max(rest, eintrag.zuletzt + pause - jetzt);
      }
      return Math.ceil(rest / 1000);
    },
    fehlversuch(versuch: Anmeldeversuch, jetzt = Date.now()): void {
      for (const { schluessel } of regeln(versuch)) {
        const fehler = (lese(schluessel, jetzt)?.fehler ?? 0) + 1;
        // Neu einfuegen, damit die Reihenfolge der Map dem Alter entspricht (Verdraengung trifft den aeltesten).
        zaehler.delete(schluessel);
        zaehler.set(schluessel, { fehler, zuletzt: jetzt });
      }
      while (zaehler.size > MAX_EINTRAEGE) zaehler.delete(zaehler.keys().next().value as string);
    },
    /** Nur der eigene Zaehler faellt weg; die uebergreifenden laufen von selbst aus. */
    erfolg(versuch: Anmeldeversuch): void {
      zaehler.delete(regeln(versuch)[0].schluessel);
    },
  };
}

export const anmeldeBremse = erzeugeAnmeldeBremse();

/**
 * Herkunft aus dem Proxy-Kopf. Caddy steht davor und setzt `x-forwarded-for` auf die echte Adresse; gelesen wird der
 * letzte Eintrag (den hat der eigene Proxy geschrieben, nicht der Aufrufer). IPv6 zaehlt je /64-Netz.
 */
export function herkunftAus(headers: Headers): string {
  const roh = (headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "").replace(/^::ffff:(?=\d+\.)/i, "");
  if (!isIPv6(roh)) return roh.slice(0, 64) || "unbekannt";
  const [kopf, ende] = roh.split("::");
  const vorne = kopf ? kopf.split(":") : [];
  const hinten = ende ? ende.split(":") : [];
  const teile = ende === undefined ? vorne : [...vorne, ...Array(8 - vorne.length - hinten.length).fill("0"), ...hinten];
  return `${teile.slice(0, 4).map((teil) => parseInt(teil, 16).toString(16)).join(":")}::/64`;
}

export function geraetCookieName(konto: string): string {
  return `oly_geraet_${konto}`;
}

function signatur(konto: string, kennung: string, geheimnis: string): string {
  return createHmac("sha256", geheimnis).update(`geraet:${konto}:${kennung}`).digest("base64url");
}

export function neuesGeraetCookie(konto: string, geheimnis: string): string {
  const kennung = randomBytes(12).toString("base64url");
  return `${kennung}.${signatur(konto, kennung, geheimnis)}`;
}

/** Geraetekennung aus dem Cookie-Kopf, nur mit gueltiger Signatur fuer genau dieses Konto. */
export function bekanntesGeraet(cookieKopf: string | null, konto: string, geheimnis: string | null): string | null {
  if (!cookieKopf || !geheimnis) return null;
  const vorsatz = `${geraetCookieName(konto)}=`;
  const paar = cookieKopf.split(";").map((teil) => teil.trim()).find((teil) => teil.startsWith(vorsatz));
  if (!paar) return null;
  const [kennung, vorgelegt] = paar.slice(vorsatz.length).split(".");
  if (!kennung || !vorgelegt) return null;
  const erwartet = Buffer.from(signatur(konto, kennung, geheimnis));
  const bekommen = Buffer.from(vorgelegt);
  return erwartet.length === bekommen.length && timingSafeEqual(erwartet, bekommen) ? kennung : null;
}
