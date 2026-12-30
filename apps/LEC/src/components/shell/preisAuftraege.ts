"use client";

import { useSyncExternalStore } from "react";

/**
 * Preise im Hintergrund setzen (Chris 29.12.2026: „verbessere die Performance vom Übertragen von Preisen“). Jede eBay-Abfrage braucht gut 1 s,
 * ein Preis also 2 bis 3 s. Der Klick wird deshalb sofort angenommen: der Auftrag läuft hier weiter, auch wenn das Artikel-Fenster schon zu ist,
 * und Chris kann gleich die nächste Karte bearbeiten. Die Leiste unten rechts (`PreisLeiste`) zeigt laufende Aufträge und jeden Fehler mit Grund,
 * bis er weggeklickt wird; ein bestätigter Preis bleibt kurz mit „gesetzt“ stehen. Nur im Browser, je Tab.
 */

export type AuftragZustand = "laeuft" | "ok" | "fehler";

export interface PreisAuftrag {
  id: number;
  articleId: string;
  name: string;
  preis: number;
  zustand: AuftragZustand;
  /** Zwischenstand („Prüfe bei eBay …“) oder Ergebnis/Fehlergrund. */
  text?: string;
}

/** So lange bleibt ein bestätigter Preis in der Leiste stehen. */
export const OK_STEHEN_MS = 6000;

let auftraege: PreisAuftrag[] = [];
let naechsteId = 1;
const hoerer = new Set<() => void>();
const melden = () => hoerer.forEach((h) => h());

function aendern(id: number, teil: Partial<PreisAuftrag>) {
  auftraege = auftraege.map((a) => (a.id === id ? { ...a, ...teil } : a));
  melden();
}

export function entferneAuftrag(id: number) {
  auftraege = auftraege.filter((a) => a.id !== id);
  melden();
}

export const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** So oft fragt LEC nach einem Fehler beim Server nach (erst nach 1,5 s, dann alle 5 s, zusammen gut 3 Minuten). */
export const PRUEF_VERSUCHE = 40;

export type SetzErgebnis = { ok: true; text: string; hinweise?: string[] } | { ok: false; text: string };

/**
 * Preis bei eBay setzen über `POST /api/article-price/[id]`. Kommt eine Antwort ohne Meldung von LEC (502/503/504 vom Server davor, z. B. beim
 * Neustart) oder gar keine, sieht die Funktion bei eBay nach, ob der Preis trotzdem steht (bis zu viermal, PR 3755).
 */
export async function setzePreisBeiEbay(
  articleId: string,
  preis: number,
  zwischen?: (text: string) => void,
  warte: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  nochmal = true,
): Promise<SetzErgebnis> {
  const url = `/api/article-price/${encodeURIComponent(articleId)}`;
  let status = 0;
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ price: preis }) });
    status = res.status;
    const b = (await res.json().catch(() => ({}))) as { message?: string; hinweise?: string[] };
    if (res.ok) return { ok: true, text: `Bei eBay gesetzt: ${eur(preis)}${b.hinweise?.length ? ` · ${b.hinweise.join(" · ")}` : ""}`, hinweise: b.hinweise };
    if (b.message) return { ok: false, text: b.message };
  } catch {
    status = 0;
  }
  const grund = status ? `Server antwortet mit Fehler ${status}` : "Keine Verbindung zum Server";
  zwischen?.("Prüfe bei eBay …");
  // Bis zu gut 3 Minuten warten (Chris 30.12.2026: viele 502 auf einmal beim Neustart durch ein Update): solange LEC nicht antwortet, läuft
  // vermutlich gerade ein Neustart. Danach bei eBay nachsehen und, falls nötig, selbst neu senden.
  for (let i = 0; i < PRUEF_VERSUCHE; i++) {
    await warte(i === 0 ? 1500 : 5000);
    if (i === 2) zwischen?.("LEC antwortet gerade nicht (Neustart?), warte und sende dann …");
    try {
      const r = await fetch(url, { cache: "no-store" });
      const b = (await r.json().catch(() => null)) as { preis?: number | null } | null;
      if (r.ok && b && typeof b.preis === "number") {
        if (Math.abs(b.preis - preis) < 0.005) {
          // Preis steht bei eBay; LEC einmal still nachziehen (setzt dieselbe Zahl noch einmal, ändert nichts).
          void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ price: preis }) }).catch(() => undefined);
          return { ok: true, text: `Bei eBay gesetzt: ${eur(preis)} · nach Serverfehler bei eBay geprüft` };
        }
        // Sicher nicht gesetzt (eBay zeigt den alten Preis): einmal selbst neu senden, statt Chris noch einmal klicken zu lassen (Chris 30.12.2026).
        if (nochmal) {
          zwischen?.("Nicht angekommen, sende noch einmal …");
          const zweiter = await setzePreisBeiEbay(articleId, preis, zwischen, warte, false);
          if (zweiter.ok) return { ok: true, text: `${zweiter.text} · beim zweiten Senden` };
          return zweiter;
        }
        return { ok: false, text: `NICHT gesetzt (${grund}), auch nicht beim zweiten Senden. Bei eBay steht weiter ${eur(b.preis)}. Bitte später noch einmal.` };
      }
    } catch {
      // Server noch nicht wieder da: nächster Versuch.
    }
  }
  return { ok: false, text: `Unklar (${grund}), der Preis bei eBay ließ sich nicht prüfen. Bitte im Artikel nachsehen.` };
}

/** Auftrag annehmen und im Hintergrund ausführen; das Ergebnis kommt zusätzlich als Promise zurück (für die Zeile, die ihn ausgelöst hat). */
export function starteAuftrag(articleId: string, name: string, preis: number, setze: typeof setzePreisBeiEbay = setzePreisBeiEbay): Promise<SetzErgebnis> {
  const id = naechsteId++;
  // Ein älterer Auftrag für denselben Artikel (z. B. ein alter Fehler) wird ersetzt.
  auftraege = [...auftraege.filter((a) => a.articleId !== articleId || a.zustand === "laeuft"), { id, articleId, name, preis, zustand: "laeuft" }];
  melden();
  return setze(articleId, preis, (text) => aendern(id, { text })).then(
    (r) => {
      aendern(id, { zustand: r.ok ? "ok" : "fehler", text: r.text });
      if (r.ok) setTimeout(() => entferneAuftrag(id), OK_STEHEN_MS);
      return r;
    },
    (e: unknown) => {
      const text = e instanceof Error ? e.message : "Preis nicht gesetzt.";
      aendern(id, { zustand: "fehler", text });
      return { ok: false, text } as SetzErgebnis;
    },
  );
}

export function alleAuftraege(): PreisAuftrag[] {
  return auftraege;
}

const abonniere = (h: () => void) => {
  hoerer.add(h);
  return () => hoerer.delete(h);
};
const leer: PreisAuftrag[] = [];

export function usePreisAuftraege(): PreisAuftrag[] {
  return useSyncExternalStore(abonniere, alleAuftraege, () => leer);
}

/** Jüngster Auftrag eines Artikels (für das Artikel-Fenster beim erneuten Öffnen). */
export function usePreisAuftrag(articleId: string): PreisAuftrag | null {
  const alle = usePreisAuftraege();
  for (let i = alle.length - 1; i >= 0; i--) if (alle[i].articleId === articleId) return alle[i];
  return null;
}

/** Nur für Tests. */
export function auftraegeLeeren() {
  auftraege = [];
  melden();
}
