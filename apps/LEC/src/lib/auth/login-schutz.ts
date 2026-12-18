import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Schutz des Logins: zeitsicherer Passwortvergleich und eine Drosselung
 * (hoechstens 5 Fehlversuche je 15 Minuten und Absender). Der Zaehler liegt im
 * Arbeitsspeicher des Servers (eine Instanz); ein Neustart setzt ihn zurueck.
 */
export const MAX_FEHLVERSUCHE = 5;
export const FENSTER_MS = 15 * 60 * 1000;
const MAX_EINTRAEGE = 5000;

/** Vergleicht zwei Texte in konstanter Zeit (gleiche Laenge durch SHA-256 erzwungen). */
export function passwortStimmt(eingabe: string, soll: string): boolean {
  const a = createHash("sha256").update(eingabe, "utf8").digest();
  const b = createHash("sha256").update(soll, "utf8").digest();
  return timingSafeEqual(a, b);
}

export interface Drossel {
  /** Sekunden bis zur naechsten erlaubten Anmeldung, 0 wenn erlaubt. */
  gesperrtFuerSekunden(schluessel: string, jetzt?: number): number;
  fehlversuch(schluessel: string, jetzt?: number): void;
  erfolg(schluessel: string): void;
}

export function erzeugeDrossel(max = MAX_FEHLVERSUCHE, fensterMs = FENSTER_MS): Drossel {
  const versuche = new Map<string, number[]>();
  const frisch = (schluessel: string, jetzt: number): number[] => {
    const liste = (versuche.get(schluessel) ?? []).filter((t) => jetzt - t < fensterMs);
    if (liste.length > 0) versuche.set(schluessel, liste);
    else versuche.delete(schluessel);
    return liste;
  };
  return {
    gesperrtFuerSekunden(schluessel, jetzt = Date.now()) {
      const liste = frisch(schluessel, jetzt);
      if (liste.length < max) return 0;
      return Math.max(1, Math.ceil((liste[0] + fensterMs - jetzt) / 1000));
    },
    fehlversuch(schluessel, jetzt = Date.now()) {
      const liste = frisch(schluessel, jetzt);
      liste.push(jetzt);
      versuche.set(schluessel, liste);
      if (versuche.size > MAX_EINTRAEGE) {
        for (const k of versuche.keys()) {
          if (frisch(k, jetzt).length === 0) versuche.delete(k);
          if (versuche.size <= MAX_EINTRAEGE) break;
        }
        if (versuche.size > MAX_EINTRAEGE) versuche.delete(versuche.keys().next().value as string);
      }
    },
    erfolg(schluessel) {
      versuche.delete(schluessel);
    },
  };
}

/** Absender aus dem Proxy-Kopf (Caddy setzt x-forwarded-for). */
export function absenderSchluessel(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  const erster = xff?.split(",")[0]?.trim();
  return erster || headers.get("x-real-ip") || "unbekannt";
}

export const loginDrossel: Drossel = erzeugeDrossel();
